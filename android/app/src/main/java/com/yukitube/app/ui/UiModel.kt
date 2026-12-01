package com.yukitube.app.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.yukitube.app.Engine
import com.yukitube.app.Item
import com.yukitube.app.Prefs
import com.yukitube.app.Updater
import com.yukitube.app.ytLink
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

sealed interface Load<out T> {
    data object Idle : Load<Nothing>
    data object Loading : Load<Nothing>
    data class Done<T>(val v: T) : Load<T>
    data class Failed(val msg: String) : Load<Nothing>
}

enum class Tab { HOME, SEARCH, LISTS, QUEUE, SETTINGS }

/** One of the account's playlists in the save menu; has: the video is in it. */
data class SaveOpt(val list: String, val title: String, val has: Boolean)

/** A short message for the screen (shown as a toast): a string resource and its argument. */
data class Note(val res: Int, val arg: String = "", val at: Long = System.nanoTime())

data class QueueData(val items: List<Item>, val index: Int, val list: String)

/** What the screen shows; it outlives the activity (the page plays on). */
class UiModel(private val engine: Engine) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    var tab by mutableStateOf(Tab.HOME)
    var videoMode by mutableStateOf(false)
    var fullScreen by mutableStateOf(false)
    var skin by mutableStateOf(skinOf(Prefs.skin))
    /** The logo's switch: music only, or all of YouTube (the home feed). */
    var feedMode by mutableStateOf(Prefs.feedMode)
    var quality by mutableStateOf(Prefs.quality)
    /** In the feed mode the player takes no room until a video is opened. */
    var feedCtl by mutableStateOf(false)
    /** The feed's chips: "" all of it, "shorts" or "live". */
    var feedKind by mutableStateOf(Prefs.feedKind.takeIf { it == "shorts" || it == "live" } ?: "")
    val playerShown: Boolean get() = !feedMode || feedCtl

    var recs by mutableStateOf<Load<List<Item>>>(Load.Idle)
    /** The feed scrolled down: its next videos are coming / there are no more. */
    var feedLoadingMore by mutableStateOf(false)
    var feedEnd by mutableStateOf(false)
    /** The token for the feed's next rows (YouTube's continuation). */
    private var feedNext = ""
    var query by mutableStateOf("")
    var results by mutableStateOf<Load<List<Item>>>(Load.Idle)
    var listsMine by mutableStateOf(false)
    var lists by mutableStateOf<Load<List<Item>>>(Load.Idle)
    var openedList by mutableStateOf<Item?>(null)
    var listItems by mutableStateOf<Load<List<Item>>>(Load.Idle)
    var queue by mutableStateOf<Load<QueueData>>(Load.Idle)

    /** The save menu: null while closed; the playlists of the video saveFor. */
    var saveMenu by mutableStateOf<Load<List<SaveOpt>>?>(null)
    var saveFor = ""
    /** Videos known (from the save menu) to be in one of the playlists. */
    var savedIds by mutableStateOf(setOf<String>())
    /** The history menu: null while closed; the account's watch history. */
    var historyMenu by mutableStateOf<Load<List<Item>>?>(null)
    var note by mutableStateOf<Note?>(null)

    var update by mutableStateOf<Updater.Info?>(null)
    var updateMsg by mutableStateOf("")
    var updateProgress by mutableStateOf(-1)
    var checking by mutableStateOf(false)

    private var searchJob: Job? = null
    private var recsGen = 0
    /** The last video seen playing: a new one in the feed mode is watched. */
    private var seenId = ""

    init {
        // However it was opened (a playlist, the queue, up next, a link).
        scope.launch {
            engine.state.collect { s ->
                if (s.id.isNotEmpty() && !s.paused && s.id != seenId) {
                    seenId = s.id
                    feedVideo()
                }
            }
        }
    }

    fun chooseSkin(s: Skin) {
        skin = s
        Prefs.skin = s.key
    }

    fun toggleFeed() {
        feedMode = !feedMode
        Prefs.feedMode = feedMode
        val st = engine.state.value
        seenId = st.id
        if (feedMode) {
            // Video mode, always. The video loaded is watched now, with its
            // player; without one, the player comes with the first video
            // opened (until then the feed has the whole screen).
            feedCtl = false
            videoMode = true
            if (st.id.isNotEmpty()) feedVideo()
        } else {
            // Music: only the sound.
            videoMode = false
        }
        tab = Tab.HOME
        recs = Load.Idle
        loadRecs()
    }

    /** In the YouTube feed mode a video opened is watched, not only heard. */
    fun feedVideo() {
        if (feedMode) { videoMode = true; feedCtl = true }
    }

    fun chooseQuality(q: String) {
        quality = q
        Prefs.quality = q
    }

    private fun err(e: Throwable) = (e.message ?: e.javaClass.simpleName)

    private fun failed(o: JSONObject): String? = o.optString("error").takeIf { it.isNotEmpty() }

    fun loadRecs() {
        if (recs is Load.Loading) return
        recs = Load.Loading
        val feed = feedMode
        val kind = feedKind
        val gen = ++recsGen
        feedLoadingMore = false
        feedEnd = false
        feedNext = ""
        scope.launch {
            var next = ""
            val got: Load<List<Item>> = try {
                val seeds = JSONArray().apply { Prefs.recent().take(6).forEach { put(it.id) } }
                if (feed) {
                    // YouTube's home feed (all of it, not only music).
                    val r = engine.request("feed", JSONObject().put("seeds", seeds).put("kind", kind)
                        .put("terms", feedTerms()), 45000)
                    val items = Item.list(r.optJSONArray("items"))
                    next = r.optString("next")
                    if (items.isEmpty() && failed(r) != null) Load.Failed(failed(r)!!) else Load.Done(items)
                } else {
                    val r = engine.request("recommend", JSONObject().put("seeds", seeds), 45000)
                    var items = Item.list(r.optJSONArray("items"))
                    if (items.isEmpty()) {
                        // Nothing heard yet and no Music tab in this region: music
                        // YouTube finds for "music", until there is something to go on.
                        val s = engine.request("search", "music mix")
                        items = Item.list(s.optJSONArray("items"))
                    }
                    if (items.isEmpty() && failed(r) != null) Load.Failed(failed(r)!!) else Load.Done(items)
                }
            } catch (e: Throwable) { Load.Failed(err(e)) }
            // After a switch of the logo meanwhile, this answer is for the other mode.
            if (gen == recsGen) { recs = got; feedNext = next }
        }
    }

    /** The feed was scrolled near its end: its next videos — YouTube's next
     *  rows, or what it suggests next to the last ones shown. */
    fun feedMore() {
        val shown = (recs as? Load.Done)?.v ?: return
        if (!feedMode || feedLoadingMore || feedEnd || shown.isEmpty()) return
        feedLoadingMore = true
        val gen = recsGen
        scope.launch {
            try {
                val v = JSONObject()
                    .put("token", feedNext)
                    .put("seeds", JSONArray().apply { shown.takeLast(3).forEach { put(it.id) } })
                    .put("seen", JSONArray().apply { shown.takeLast(300).forEach { put(it.id) } })
                    .put("kind", feedKind)
                    .put("terms", feedTerms())
                val r = engine.request("feedMore", v, 45000)
                if (gen != recsGen) return@launch
                val now = (recs as? Load.Done)?.v ?: return@launch
                val have = now.map { it.id }.toHashSet()
                val add = Item.list(r.optJSONArray("items")).filter { it.id.isNotEmpty() && have.add(it.id) }
                feedNext = r.optString("next")
                if (add.isEmpty()) feedEnd = true else recs = Load.Done(now + add)
            } catch (e: Throwable) {
                // nothing came: the next scroll asks again
            } finally {
                if (gen == recsGen) feedLoadingMore = false
            }
        }
    }

    /** The feed's chips: all of it, its Shorts, or what is live now. */
    fun chooseFeedKind(kind: String) {
        if (kind != feedKind) {
            feedKind = kind
            Prefs.feedKind = kind
        }
        recs = Load.Idle
        loadRecs()
    }

    /** What Shorts and Live are searched for: the channels (or, without
     *  one, the titles) played lately. */
    private fun feedTerms() = JSONArray().apply {
        Prefs.recent().take(10).map { it.channel.ifEmpty { it.title }.trim() }
            .filter { it.isNotEmpty() }.distinct().take(6).forEach { put(it) }
    }

    /** A YouTube link in [text] (typed, pasted or copied elsewhere) plays;
     *  false when there is none. */
    fun openLink(text: String?): Boolean {
        val l = ytLink(text) ?: return false
        feedVideo()
        engine.openLink(l)
        query = ""
        note = Note(com.yukitube.app.R.string.link_playing)
        return true
    }

    fun search(q: String) {
        val text = q.trim()
        if (text.isEmpty()) return
        if (openLink(text)) return
        searchJob?.cancel()
        results = Load.Loading
        searchJob = scope.launch {
            results = try {
                val r = engine.request("search", text)
                val items = Item.list(r.optJSONArray("items"))
                if (items.isEmpty() && failed(r) != null) Load.Failed(failed(r)!!) else Load.Done(items)
            } catch (e: Throwable) { Load.Failed(err(e)) }
        }
    }

    fun loadLists(mine: Boolean) {
        listsMine = mine
        openedList = null
        lists = Load.Loading
        scope.launch {
            lists = try {
                val v = JSONObject().put("kind", if (mine) "mine" else "suggested")
                if (!mine) {
                    v.put("seeds", JSONArray().apply {
                        Prefs.recent().take(10).forEach {
                            put(JSONObject().put("id", it.id).put("title", it.title).put("channel", it.channel))
                        }
                    })
                }
                val r = engine.request("playlists", v, 45000)
                val items = Item.list(r.optJSONArray("items"))
                if (items.isEmpty() && failed(r) != null) Load.Failed(failed(r)!!) else Load.Done(items)
            } catch (e: Throwable) { Load.Failed(err(e)) }
        }
    }

    fun openList(pl: Item) {
        openedList = pl
        listItems = Load.Loading
        scope.launch {
            listItems = try {
                val r = engine.request("playlistItems", JSONObject().put("list", pl.list).put("id", pl.id), 45000)
                val items = Item.list(r.optJSONArray("items"))
                if (items.isEmpty() && failed(r) != null) Load.Failed(failed(r)!!) else Load.Done(items)
            } catch (e: Throwable) { Load.Failed(err(e)) }
        }
    }

    fun openHistory() {
        historyMenu = Load.Loading
        scope.launch {
            val got: Load<List<Item>> = try {
                val r = engine.request("history", JSONObject(), 30000)
                val items = Item.list(r.optJSONArray("items")).filter { it.id.isNotEmpty() }
                if (items.isEmpty() && failed(r) != null) Load.Failed(failed(r)!!) else Load.Done(items)
            } catch (e: Throwable) { Load.Failed(err(e)) }
            if (historyMenu != null) historyMenu = got
        }
    }

    fun openSave(id: String) {
        if (id.isEmpty()) return
        saveFor = id
        saveMenu = Load.Loading
        scope.launch {
            val got: Load<List<SaveOpt>> = try {
                val r = engine.request("saveLists", JSONObject().put("id", id), 30000)
                val a = r.optJSONArray("items")
                val items = (0 until (a?.length() ?: 0)).mapNotNull { i ->
                    a!!.optJSONObject(i)?.let { o ->
                        SaveOpt(o.optString("list"), o.optString("title").ifEmpty { o.optString("list") }, o.optBoolean("has"))
                    }
                }.filter { it.list.isNotEmpty() }
                if (items.isEmpty() && failed(r) != null) Load.Failed(failed(r)!!) else Load.Done(items)
            } catch (e: Throwable) { Load.Failed(err(e)) }
            if (saveMenu != null && saveFor == id) {
                saveMenu = got
                if (got is Load.Done) mark(id, got.v.any { it.has })
            }
        }
    }

    private fun mark(id: String, saved: Boolean) {
        savedIds = if (saved) savedIds + id else savedIds - id
    }

    /** Adds the video to a playlist of the menu, or takes it out. */
    fun saveTo(opt: SaveOpt, add: Boolean) {
        val id = saveFor
        val before = (saveMenu as? Load.Done)?.v
        fun put(has: Boolean) {
            val now = (saveMenu as? Load.Done)?.v ?: return
            val v = now.map { if (it.list == opt.list) it.copy(has = has) else it }
            saveMenu = Load.Done(v)
            mark(id, v.any { it.has })
        }
        if (before != null) put(add)
        scope.launch {
            val e = try {
                failed(engine.request("saveTo", JSONObject().put("id", id).put("list", opt.list).put("add", add)
                    .put("title", opt.title), 30000))
            } catch (t: Throwable) { err(t) }
            note = if (e != null) {
                if (saveFor == id) put(!add)
                Note(com.yukitube.app.R.string.save_failed, e)
            } else Note(if (add) com.yukitube.app.R.string.save_added else com.yukitube.app.R.string.save_removed, opt.title)
        }
    }

    /** A new private playlist with the video in it. */
    fun saveNew(title: String) {
        val id = saveFor
        val name = title.trim()
        if (name.isEmpty() || id.isEmpty()) return
        saveMenu = null
        scope.launch {
            val e = try {
                failed(engine.request("saveTo", JSONObject().put("id", id).put("title", name), 30000))
            } catch (t: Throwable) { err(t) }
            if (e == null) mark(id, true)
            note = if (e != null) Note(com.yukitube.app.R.string.save_failed, e)
                   else Note(com.yukitube.app.R.string.save_added, name)
        }
    }

    fun loadQueue() {
        queue = Load.Loading
        scope.launch {
            queue = try {
                val r = engine.request("queue")
                val items = Item.list(r.optJSONArray("items"))
                if (items.isEmpty() && failed(r) != null) Load.Failed(failed(r)!!)
                else Load.Done(QueueData(items, r.optInt("index", -1), r.optString("list")))
            } catch (e: Throwable) { Load.Failed(err(e)) }
        }
    }

    fun checkUpdate(quiet: Boolean) {
        if (checking) return
        checking = true
        if (!quiet) updateMsg = ""
        scope.launch {
            try {
                update = Updater.check()
                if (update == null && !quiet) updateMsg = "up_to_date"
                Prefs.lastUpdateCheck = System.currentTimeMillis()
            } catch (e: Throwable) {
                if (!quiet) updateMsg = "!" + err(e)
            } finally {
                checking = false
            }
        }
    }

    fun installUpdate(ctx: android.content.Context) {
        val info = update ?: return
        if (updateProgress >= 0) return
        if (!Updater.canInstall(ctx)) { updateMsg = "perm"; return }
        updateProgress = 0
        updateMsg = ""
        scope.launch {
            try {
                val f = Updater.download(ctx, info) { updateProgress = it }
                Updater.install(ctx, f)
            } catch (e: Throwable) {
                updateMsg = "!" + err(e)
            } finally {
                updateProgress = -1
            }
        }
    }
}
