package com.yukitube.app

import org.json.JSONArray
import org.json.JSONObject

/** A video, a song or a playlist, as the page bridge reports them. */
data class Item(
    val id: String,
    val title: String,
    val channel: String = "",
    val duration: String = "",
    val views: String = "",
    val list: String = "",
    val upNext: Boolean = false,
) {
    val thumb: String get() = if (id.isEmpty()) "" else "https://i.ytimg.com/vi/$id/mqdefault.jpg"
    /** 480 wide, for the feed's big cards (4:3 with bands: cropped to 16:9). */
    val thumbBig: String get() = if (id.isEmpty()) "" else "https://i.ytimg.com/vi/$id/hqdefault.jpg"

    companion object {
        fun from(o: JSONObject?): Item? {
            if (o == null) return null
            val id = o.optString("id")
            val list = o.optString("list")
            if (id.isEmpty() && list.isEmpty()) return null
            return Item(
                id = id,
                title = o.optString("title"),
                channel = o.optString("channel"),
                duration = o.optString("duration"),
                views = o.optString("views"),
                list = list,
                upNext = o.optBoolean("upNext"),
            )
        }

        fun list(a: JSONArray?): List<Item> =
            if (a == null) emptyList() else (0 until a.length()).mapNotNull { from(a.optJSONObject(it)) }
    }
}

/** What the player is doing (the bridge's "state" message). */
data class PlayerState(
    val id: String = "",
    val title: String = "",
    val channel: String = "",
    val art: String = "",
    val duration: Double = 0.0,
    val time: Double = 0.0,
    val paused: Boolean = true,
    val rate: Double = 1.0,
    val loop: Boolean = false,
    val ad: Boolean = false,
    val liked: Boolean? = null,
    val hasNext: Boolean = false,
    val loggedIn: Boolean? = null,
    val avatar: String = "",
    val next: Item? = null,
    val list: String = "",
    /** The video quality playing now ("hd720"…) and the ones the video has. */
    val quality: String = "",
    val qualities: List<String> = emptyList(),
    /** When this state was received (to move the time on between messages). */
    val at: Long = System.currentTimeMillis(),
) {
    val thumb: String
        get() = if (id.isEmpty()) "" else "https://i.ytimg.com/vi/$id/hqdefault.jpg"

    /** The position now, counting the time since the message while playing. */
    fun timeNow(): Double {
        if (paused || duration <= 0) return time
        return (time + (System.currentTimeMillis() - at) / 1000.0 * rate).coerceAtMost(duration)
    }

    companion object {
        fun from(o: JSONObject): PlayerState {
            val acc = o.optJSONObject("account")
            return PlayerState(
                id = o.optString("id"),
                // Without a video (YouTube's home page) the title is the page's.
                title = if (o.optString("id").isEmpty()) "" else o.optString("title"),
                channel = if (o.optString("id").isEmpty()) "" else o.optString("channel"),
                art = o.optString("art"),
                duration = o.optDouble("duration", 0.0).takeIf { !it.isNaN() } ?: 0.0,
                time = o.optDouble("time", 0.0).takeIf { !it.isNaN() } ?: 0.0,
                paused = o.optBoolean("paused", true),
                rate = o.optDouble("rate", 1.0).takeIf { !it.isNaN() } ?: 1.0,
                loop = o.optBoolean("loop"),
                ad = o.optBoolean("ad"),
                liked = if (o.isNull("liked") || !o.has("liked")) null else o.optBoolean("liked"),
                hasNext = o.optBoolean("hasNext"),
                loggedIn = if (acc == null || acc.isNull("loggedIn")) null else acc.optBoolean("loggedIn"),
                avatar = acc?.optString("avatar") ?: "",
                next = Item.from(o.optJSONObject("next")),
                list = o.optString("list"),
                quality = o.optString("quality"),
                qualities = o.optJSONArray("qualities")?.let { a -> (0 until a.length()).map { a.optString(it) } }
                    ?: emptyList(),
            )
        }
    }
}

/** YouTube's names for the video qualities, best first, as they are shown. */
val QUALITIES = listOf(
    "highres" to "4320p", "hd2880" to "2880p", "hd2160" to "2160p", "hd1440" to "1440p", "hd1080" to "1080p",
    "hd720" to "720p", "large" to "480p", "medium" to "360p", "small" to "240p", "tiny" to "144p",
)

/** For "best": the best a screen [px] pixels wide can show (the page takes
 *  the nearest lower quality a video has). */
fun qualityBest(px: Int): String = when {
    px <= 1920 -> "hd1080"
    px <= 2560 -> "hd1440"
    else -> "hd2160"
}

/** A YouTube link (video, Short, live, playlist) found in [text]. */
data class YtLink(val id: String, val t: Int, val list: String, val index: Int)

private val YT_URL = Regex("""(?:https?://)?(?:[\w-]+\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)/\S*""",
    RegexOption.IGNORE_CASE)
private val YT_ID = Regex("[A-Za-z0-9_-]{11}")

fun ytLink(text: String?): YtLink? {
    val m = YT_URL.find(text?.trim() ?: return null)?.value ?: return null
    val u = android.net.Uri.parse(if ("://" in m) m else "https://$m")
    val host = u.host?.lowercase() ?: return null
    val seg = u.pathSegments ?: emptyList()
    val q = { k: String -> try { u.getQueryParameter(k) } catch (e: Exception) { null } ?: "" }
    var id = when {
        host == "youtu.be" -> seg.firstOrNull() ?: ""
        u.path == "/watch" -> q("v")
        seg.size >= 2 && seg[0] in setOf("shorts", "live", "embed", "v", "e") -> seg[1]
        else -> ""
    }
    if (!YT_ID.matches(id)) id = ""
    val list = q("list").takeIf { Regex("[A-Za-z0-9_-]{2,64}").matches(it) } ?: ""
    if (id.isEmpty() && list.isEmpty()) return null
    // t=90, 90s, 1m30s, 1h2m3s; start=90 in embeds
    val raw = q("t").ifEmpty { q("start") }
    val tm = Regex("""(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?""").matchEntire(raw.trim())
    val t = if (raw.isNotEmpty() && tm != null) tm.groupValues.let {
        (it[1].toIntOrNull() ?: 0) * 3600 + (it[2].toIntOrNull() ?: 0) * 60 + (it[3].toIntOrNull() ?: 0)
    } else 0
    val index = ((q("index").toIntOrNull() ?: 0) - 1).coerceAtLeast(0)
    return YtLink(id, t, list, index)
}

/** For "auto": the quality that fits a picture [px] pixels wide. */
fun qualityFor(px: Int): String = when {
    px <= 256 -> "tiny"
    px <= 426 -> "small"
    px <= 640 -> "medium"
    px <= 854 -> "large"
    px <= 1280 -> "hd720"
    else -> "hd1080"
}

fun fmtTime(s: Double): String {
    val t = s.toLong().coerceAtLeast(0)
    val h = t / 3600
    val m = (t % 3600) / 60
    val sec = t % 60
    return if (h > 0) "%d:%02d:%02d".format(h, m, sec) else "%d:%02d".format(m, sec)
}
