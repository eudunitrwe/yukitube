package com.yukitube.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.ViewGroup
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withTimeout
import org.json.JSONObject
import org.mozilla.geckoview.AllowOrDeny
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSession.PermissionDelegate.ContentPermission
import org.mozilla.geckoview.GeckoSessionSettings
import org.mozilla.geckoview.GeckoView
import org.mozilla.geckoview.StorageController
import org.mozilla.geckoview.WebExtension
import org.mozilla.geckoview.WebExtensionController
import java.io.File
import java.util.concurrent.atomic.AtomicInteger

/**
 * The YouTube page that plays everything: Firefox's engine (GeckoView) in a
 * view the user does not see (only in video mode), with the desktop
 * extension's page bridge (agent-core.js) and uBlock Origin in it. Commands
 * go down and the bridge's messages come up through the built-in
 * extension's native messaging port.
 */
class Engine(private val app: Context) {

    private val main = Handler(Looper.getMainLooper())
    private val reqIds = AtomicInteger(1)
    private val pending = HashMap<String, CompletableDeferred<JSONObject>>()
    /** Commands sent before the bridge was there; sent when it says hello. */
    private val waiting = ArrayList<String>()

    private val _state = MutableStateFlow(PlayerState())
    val state: StateFlow<PlayerState> = _state

    /** The bridge is in the page and answers. */
    private val _ready = MutableStateFlow(false)
    val ready: StateFlow<Boolean> = _ready

    /** The Google sign-in page is showing. */
    private val _signingIn = MutableStateFlow(false)
    val signingIn: StateFlow<Boolean> = _signingIn

    private val runtime: GeckoRuntime by lazy {
        GeckoRuntime.create(
            app,
            GeckoRuntimeSettings.Builder()
                .consoleOutput(BuildConfig.DEBUG)
                .remoteDebuggingEnabled(false)
                .aboutConfigEnabled(false)
                .build(),
        )
    }
    private var session: GeckoSession? = null
    private var view: GeckoView? = null
    private var port: WebExtension.Port? = null
    private var lastId = ""
    private var serviceOn = false

    // ------------------------------------------------------------- the page

    /** Puts the page into the activity's holder (the activity decides where
     *  the holder is: behind the cover art, in video mode, full screen). */
    fun attach(holder: ViewGroup, activity: Context) {
        val s = session ?: create()
        view?.let { (it.parent as? ViewGroup)?.removeView(it); it.releaseSession() }
        val v = GeckoView(activity).apply {
            // A plain view: it can be clipped round and drawn under the UI.
            setViewBackend(GeckoView.BACKEND_TEXTURE_VIEW)
            setSession(s)
        }
        view = v
        holder.addView(v, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }

    fun detach(holder: ViewGroup) {
        val v = view ?: return
        if (v.parent !== holder) return
        holder.removeView(v)
        v.releaseSession()
        view = null
        // The page goes on playing without a view.
        session?.setActive(true)
    }

    private fun create(): GeckoSession {
        val s = GeckoSession(
            GeckoSessionSettings.Builder()
                // YouTube's desktop page: the bridge knows its player and its data.
                .userAgentOverride(DESKTOP_UA)
                .userAgentMode(GeckoSessionSettings.USER_AGENT_MODE_DESKTOP)
                .viewportMode(GeckoSessionSettings.VIEWPORT_MODE_MOBILE)
                .suspendMediaWhenInactive(false)
                .build(),
        )
        s.navigationDelegate = object : GeckoSession.NavigationDelegate {
            override fun onLoadRequest(session: GeckoSession, request: GeckoSession.NavigationDelegate.LoadRequest): GeckoResult<AllowOrDeny> {
                val ok = allowed(Uri.parse(request.uri))
                return GeckoResult.fromValue(if (ok) AllowOrDeny.ALLOW else AllowOrDeny.DENY)
            }

            override fun onNewSession(session: GeckoSession, uri: String): GeckoResult<GeckoSession>? {
                // No new windows: open it in this page if it is allowed.
                if (allowed(Uri.parse(uri))) session.loadUri(uri)
                return null
            }

            override fun onLocationChange(session: GeckoSession, url: String?, perms: MutableList<ContentPermission>, hasUserGesture: Boolean) {
                onLocation(url ?: return)
            }
        }
        s.permissionDelegate = object : GeckoSession.PermissionDelegate {
            override fun onContentPermissionRequest(session: GeckoSession, perm: ContentPermission): GeckoResult<Int> {
                // YouTube plays by itself (it is the player).
                val ok = perm.permission == GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_AUDIBLE ||
                    perm.permission == GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_INAUDIBLE ||
                    perm.permission == GeckoSession.PermissionDelegate.PERMISSION_MEDIA_KEY_SYSTEM_ACCESS
                return GeckoResult.fromValue(if (ok) ContentPermission.VALUE_ALLOW else ContentPermission.VALUE_DENY)
            }
        }
        s.contentDelegate = object : GeckoSession.ContentDelegate {
            override fun onCrash(session: GeckoSession) = restart()
            override fun onKill(session: GeckoSession) = restart()
        }
        s.open(runtime)
        s.setActive(true)
        session = s
        setUpExtensions(s)
        s.loadUri(HOME)
        return s
    }

    /** The page's process died: a new page, with what was playing. */
    private fun restart() {
        Log.w(TAG, "the page's process is gone; starting again")
        val resumeTo = _state.value.takeIf { it.id.isNotEmpty() }
        _ready.value = false
        port = null
        val old = session
        session = null
        view?.releaseSession()
        try { old?.close() } catch (e: Exception) {}
        val s = create()
        view?.setSession(s)
        if (resumeTo != null) {
            resume = resumeTo
            s.loadUri(resumeUrl())
        }
    }

    private fun setUpExtensions(s: GeckoSession) {
        val ctl = runtime.webExtensionController
        ctl.promptDelegate = object : WebExtensionController.PromptDelegate {
            // uBlock Origin, which YukiTube installs itself.
            override fun onInstallPromptRequest(
                ext: WebExtension, perms: Array<String>, origins: Array<String>, data: Array<String>,
            ): GeckoResult<WebExtension.PermissionPromptResponse> =
                GeckoResult.fromValue(WebExtension.PermissionPromptResponse(true, false, false))
        }
        ctl.ensureBuiltIn("resource://android/assets/ext/", EXT_ID).accept({ ext ->
            if (ext == null) return@accept
            s.webExtensionController.setMessageDelegate(ext, bridge, "yukitube")
        }, { e -> Log.e(TAG, "the bridge extension: $e") })
        ctl.list().accept({ list ->
            if (list?.any { it.id == UBLOCK_ID } == true) return@accept
            try {
                val f = File(app.filesDir, "ublock-origin.xpi")
                app.assets.open("ublock-origin.xpi").use { i -> f.outputStream().use { i.copyTo(it) } }
                ctl.install(Uri.fromFile(f).toString()).accept({ f.delete() }, { e -> Log.e(TAG, "uBlock Origin: $e") })
            } catch (e: Exception) {
                Log.e(TAG, "uBlock Origin: $e")
            }
        }, null)
    }

    private val bridge = object : WebExtension.MessageDelegate {
        override fun onConnect(p: WebExtension.Port) {
            port = p
            p.setDelegate(object : WebExtension.PortDelegate {
                override fun onPortMessage(message: Any, from: WebExtension.Port) {
                    if (from === port) (message as? JSONObject)?.let { onUp(it) }
                }

                override fun onDisconnect(from: WebExtension.Port) {
                    if (from === port) { port = null; _ready.value = false }
                }
            })
        }
    }

    private fun allowed(u: Uri): Boolean {
        val h = u.host ?: return u.scheme == "about" || u.scheme == "data" || u.scheme == "blob"
        if (u.scheme != "https" && u.scheme != "http") return false
        if (h == "youtube.com" || h.endsWith(".youtube.com")) return true
        // Google's sign-in and its country domains (accounts.google.ro…).
        if (_signingIn.value) return true
        return h.startsWith("accounts.google.") || h.endsWith(".google.com")
    }

    // ----------------------------------------------------------- the account

    /** What played before the sign-in page took the page: played again after. */
    private var resume: PlayerState? = null
    /** The sign-in has left YouTube (so coming back means it is done). */
    private var leftYouTube = false

    private fun resumeUrl(): String {
        val r = resume ?: return HOME
        resume = null
        if (r.id.isEmpty()) return HOME
        return "https://www.youtube.com/watch?v=" + Uri.encode(r.id) + "&t=" + r.timeNow().toInt() + "s" +
            (if (r.list.isNotEmpty()) "&list=" + Uri.encode(r.list) else "")
    }

    private fun onLocation(url: String) {
        if (!_signingIn.value) return
        val h = Uri.parse(url).host ?: return
        if (h != "www.youtube.com") { leftYouTube = true; return }
        if (!leftYouTube) return
        // Signed in: back to what was playing.
        _signingIn.value = false
        if (resume != null) main.postDelayed({ session?.loadUri(resumeUrl()) }, 1500)
    }

    fun signIn() {
        if (!_signingIn.value) resume = _state.value.takeIf { it.id.isNotEmpty() }
        leftYouTube = false
        _signingIn.value = true
        session?.loadUri(
            "https://accounts.google.com/ServiceLogin?service=youtube&hl=" + java.util.Locale.getDefault().language +
                "&continue=" + Uri.encode("https://www.youtube.com/signin?action_handle_signin=true&next=%2F"),
        )
    }

    fun cancelSignIn() {
        _signingIn.value = false
        session?.loadUri(resumeUrl())
    }

    fun signOut() {
        runtime.storageController.clearData(StorageController.ClearFlags.COOKIES).accept({
            main.post { session?.loadUri(HOME) }
        }, null)
        _state.value = PlayerState()
    }

    // ------------------------------------------------------------ messages

    private fun onUp(m: JSONObject) {
        when (m.optString("type")) {
            "hello" -> {
                _ready.value = true
                val q = synchronized(waiting) { ArrayList(waiting).also { waiting.clear() } }
                q.forEach { down(it) }
            }
            "state" -> m.optJSONObject("state")?.let { onState(PlayerState.from(it)) }
            "bye" -> _ready.value = false
            else -> {
                val id = m.optString("reqId")
                if (id.isNotEmpty()) synchronized(pending) { pending.remove(id) }?.complete(m)
            }
        }
    }

    private fun onState(s: PlayerState) {
        _ready.value = true
        _state.value = s
        if (s.id.isNotEmpty() && s.id != lastId && !s.ad && s.title.isNotEmpty()) {
            lastId = s.id
            Prefs.played(Item(s.id, s.title, s.channel))
        }
        if (s.id.isNotEmpty() && !s.paused && !serviceOn) {
            serviceOn = true
            try {
                ContextCompat.startForegroundService(app, Intent(app, PlaybackService::class.java))
            } catch (e: Exception) {
                // Android refuses a foreground service started from the background.
                serviceOn = false
                Log.w(TAG, "playback service: $e")
            }
        }
    }

    fun serviceStopped() { serviceOn = false }

    private fun down(json: String) {
        main.post {
            val p = port
            if (p == null) synchronized(waiting) { waiting.add(json) }
            else try { p.postMessage(JSONObject(json)) } catch (e: Exception) { Log.w(TAG, "down: $e") }
        }
    }

    /** A command for the player (play, pause, next, open…). */
    fun cmd(action: String, value: Any? = null) {
        val o = JSONObject().put("type", "cmd").put("action", action)
        if (value != null) o.put("value", value)
        val json = o.toString()
        if (_ready.value) down(json) else synchronized(waiting) {
            // Only the last of each kind: no pile of play/pause when it comes.
            waiting.removeAll { it.contains("\"action\":\"$action\"") }
            waiting.add(json)
        }
    }

    /** A command with an answer (search, recommend, playlists, queue…). */
    suspend fun request(action: String, value: Any? = null, timeoutMs: Long = 30000): JSONObject {
        val id = "a" + reqIds.getAndIncrement()
        val d = CompletableDeferred<JSONObject>()
        synchronized(pending) { pending[id] = d }
        val o = JSONObject().put("type", "cmd").put("action", action).put("reqId", id)
        if (value != null) o.put("value", value)
        val json = o.toString()
        if (_ready.value) down(json) else synchronized(waiting) { waiting.add(json) }
        try {
            return withTimeout(timeoutMs) { d.await() }
        } finally {
            synchronized(pending) { pending.remove(id) }
        }
    }

    fun play(it: Item) {
        if (it.list.isNotEmpty()) {
            cmd("openList", JSONObject().put("list", it.list).put("id", it.id))
        } else {
            cmd("open", JSONObject().put("id", it.id))
        }
        // Show it straight away; the page confirms in a moment.
        _state.value = _state.value.copy(id = it.id.ifEmpty { _state.value.id }, title = it.title, channel = it.channel,
            time = 0.0, duration = 0.0, paused = false, at = System.currentTimeMillis())
    }

    /** Plays a YouTube link pasted or shared to YukiTube. */
    fun openLink(l: YtLink) {
        if (l.list.isNotEmpty()) {
            val v = JSONObject().put("list", l.list).put("index", l.index)
            if (l.id.isNotEmpty()) v.put("id", l.id)
            cmd("openList", v)
        } else {
            cmd("open", JSONObject().put("id", l.id).apply { if (l.t > 0) put("t", l.t) })
        }
        if (l.id.isNotEmpty()) _state.value = _state.value.copy(id = l.id, title = "", channel = "", time = l.t.toDouble(),
            duration = 0.0, paused = false, at = System.currentTimeMillis())
    }

    fun playInList(list: String, it: Item, index: Int) {
        cmd("openList", JSONObject().put("list", list).put("id", it.id).put("index", index))
        _state.value = _state.value.copy(id = it.id, title = it.title, channel = it.channel, time = 0.0, duration = 0.0,
            paused = false, at = System.currentTimeMillis())
    }

    /** Optimistic local change, so the button reacts at once. */
    fun toggle() {
        cmd("toggle")
        val s = _state.value
        _state.value = s.copy(paused = !s.paused, time = s.timeNow(), at = System.currentTimeMillis())
    }

    fun seek(t: Double) {
        cmd("seek", t)
        _state.value = _state.value.copy(time = t, at = System.currentTimeMillis())
    }

    /** Quit: stop the page (the activity and the service end themselves). */
    fun stopAll() {
        cmd("pause")
    }

    companion object {
        const val TAG = "YukiTube"
        const val HOME = "https://www.youtube.com/"
        private const val EXT_ID = "yukitube-android@yukitube.local"
        private const val UBLOCK_ID = "uBlock0@raymondhill.net"
        // A desktop Firefox: YouTube's desktop page, and Google's sign-in
        // sees the Firefox engine it really is.
        private const val DESKTOP_UA = "Mozilla/5.0 (X11; Linux x86_64; rv:161.0) Gecko/20100101 Firefox/161.0"
    }
}
