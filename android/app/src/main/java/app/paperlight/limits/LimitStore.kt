package app.paperlight.limits

import android.content.Context
import androidx.core.content.edit

/** The limits the user set. Time used is not kept here; Android records it (see [UsageToday]). */
class LimitStore(context: Context) {
    private val prefs = context.getSharedPreferences("limits", Context.MODE_PRIVATE)

    /** The user agreed, in Paperlight, to it seeing how long apps were open. */
    var agreed: Boolean
        get() = prefs.getBoolean("agreed", false)
        set(value) = prefs.edit { putBoolean("agreed", value) }

    /** Minutes a day for an app; 0 means no limit. */
    fun minutes(app: String) = prefs.getInt("minutes:$app", 0)
    fun setMinutes(app: String, minutes: Int) =
        prefs.edit { putInt("minutes:$app", minutes.coerceIn(0, 24 * 60)) }

    /** The apps with a limit, and their minutes. */
    val limits: Map<String, Int>
        get() = if (agreed) SocialApps.names.keys.associateWith(::minutes).filterValues { it > 0 } else emptyMap()
}
