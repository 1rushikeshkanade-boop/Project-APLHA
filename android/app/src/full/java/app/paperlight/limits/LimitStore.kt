package app.paperlight.limits

import android.content.Context
import android.content.SharedPreferences
import java.time.LocalDate

/** The user's limits and today's numbers. Today's numbers start again at midnight. */
class LimitStore(context: Context) {
    private val prefs: SharedPreferences = context.getSharedPreferences("limits", Context.MODE_PRIVATE)

    /** The user agreed, in Paperlight, to what the accessibility permission is used for. */
    var agreed: Boolean
        get() = prefs.getBoolean("agreed", false)
        set(value) = prefs.edit().putBoolean("agreed", value).apply()

    /** Reels a day; 0 means no limit. */
    var reelLimit: Int
        get() = prefs.getInt("reelLimit", 0)
        set(value) = prefs.edit().putInt("reelLimit", value.coerceIn(0, 9999)).apply()

    var countReels: Boolean
        get() = prefs.getBoolean("countReels", true)
        set(value) = prefs.edit().putBoolean("countReels", value).apply()

    /** Minutes a day for an app; 0 means no limit. */
    fun minutes(app: String) = prefs.getInt("minutes:$app", 0)
    fun setMinutes(app: String, minutes: Int) =
        prefs.edit().putInt("minutes:$app", minutes.coerceIn(0, 24 * 60)).apply()

    // ---- Today

    val reels: Int get() = today { getInt("today:reels", 0) }
    fun addReels(count: Int) = today { edit().putInt("today:reels", getInt("today:reels", 0) + count).apply() }

    /** The user chose to stop reels for the rest of the day. */
    var reelsStopped: Boolean
        get() = today { getBoolean("today:stopped", false) }
        set(value) = today { edit().putBoolean("today:stopped", value).apply() }

    val reelsUsedUp: Boolean get() = reelsStopped || (reelLimit in 1..reels)

    fun usedMs(app: String): Long = today { getLong("today:ms:$app", 0) }
    fun addUsedMs(app: String, ms: Long) =
        today { edit().putLong("today:ms:$app", getLong("today:ms:$app", 0) + ms).apply() }

    fun timeUsedUp(app: String) = minutes(app).let { it > 0 && usedMs(app) >= it * 60_000L }

    // ---- For checking that counting still works after an Instagram update

    var lastReelAt: Long
        get() = prefs.getLong("lastReelAt", 0)
        set(value) = prefs.edit().putLong("lastReelAt", value).apply()

    /** The names of the lists scrolled in Instagram, never their contents. */
    val scrolledViews: Set<String> get() = prefs.getStringSet("scrolledViews", emptySet()).orEmpty()
    fun noteScrolledView(name: String) {
        val known = scrolledViews
        if (name !in known && known.size < 30) prefs.edit().putStringSet("scrolledViews", known + name).apply()
    }

    fun onChange(listener: SharedPreferences.OnSharedPreferenceChangeListener) =
        prefs.registerOnSharedPreferenceChangeListener(listener)
    fun removeOnChange(listener: SharedPreferences.OnSharedPreferenceChangeListener) =
        prefs.unregisterOnSharedPreferenceChangeListener(listener)

    @Synchronized
    private fun <T> today(block: SharedPreferences.() -> T): T {
        val date = LocalDate.now().toString()
        if (prefs.getString("date", null) != date) {
            val edit = prefs.edit().putString("date", date)
            prefs.all.keys.filter { it.startsWith("today:") }.forEach(edit::remove)
            edit.apply()
        }
        return prefs.block()
    }
}
