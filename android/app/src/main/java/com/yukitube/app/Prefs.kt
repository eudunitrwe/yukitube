package com.yukitube.app

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/** Small settings and the list of what was played lately (the seeds of the
 *  recommendations, like on the desktop). */
object Prefs {
    private lateinit var sp: SharedPreferences

    fun init(ctx: Context) {
        sp = ctx.getSharedPreferences("yukitube", Context.MODE_PRIVATE)
    }

    var skin: String
        get() = sp.getString("skin", "retrowave") ?: "retrowave"
        set(v) = sp.edit().putString("skin", v).apply()

    /** The logo's switch: false = music only, true = YouTube's home feed. */
    var feedMode: Boolean
        get() = sp.getBoolean("feed_mode", false)
        set(v) = sp.edit().putBoolean("feed_mode", v).apply()

    /** What the feed shows: "" all of it, "shorts" or "live". */
    var feedKind: String
        get() = sp.getString("feed_kind", "") ?: ""
        set(v) = sp.edit().putString("feed_kind", v).apply()

    /** The video quality picked in video mode ("best", "auto", "hd720"…).
     *  The best by default — once also for those who had Auto before 0.6.15
     *  (it was the default then). */
    var quality: String
        get() {
            if (!sp.getBoolean("quality_best", false)) {
                sp.edit().putBoolean("quality_best", true).putString("quality", "best").apply()
            }
            return sp.getString("quality", "best") ?: "best"
        }
        set(v) = sp.edit().putString("quality", v).apply()

    var lastUpdateCheck: Long
        get() = sp.getLong("update_check", 0)
        set(v) = sp.edit().putLong("update_check", v).apply()

    /** The songs played lately, newest first. */
    fun recent(): List<Item> {
        val a = try { JSONArray(sp.getString("recent", "[]")) } catch (e: Exception) { JSONArray() }
        return (0 until a.length()).mapNotNull { Item.from(a.optJSONObject(it)) }
    }

    fun played(it: Item) {
        if (it.id.isEmpty()) return
        val list = listOf(it) + recent().filter { x -> x.id != it.id }
        val a = JSONArray()
        list.take(30).forEach { x ->
            a.put(JSONObject().put("id", x.id).put("title", x.title).put("channel", x.channel))
        }
        sp.edit().putString("recent", a.toString()).apply()
    }
}
