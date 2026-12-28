package app.paperlight.limits

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import java.time.LocalDate
import java.time.ZoneId

/** How long each app was open today, from Android's own usage record. Needs usage access. */
class UsageToday(context: Context) {
    private val manager = context.getSystemService(UsageStatsManager::class.java)
    private var day: LocalDate? = null
    private var tally = UsageTally(0)
    private var readUpTo = 0L

    /** Reads what happened since the last call. A new day starts from zero. */
    fun refresh() {
        val today = LocalDate.now()
        if (today != day) {
            day = today
            val midnight = today.atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
            tally = UsageTally(midnight)
            // Start earlier, to know which app was already open at midnight.
            readUpTo = midnight - 6 * 60 * 60_000L
        }
        val events = manager.queryEvents(readUpTo, System.currentTimeMillis() + 1) ?: return
        val event = UsageEvents.Event()
        while (events.getNextEvent(event)) {
            val app = event.packageName.orEmpty()
            val screen = event.className.orEmpty()
            when (event.eventType) {
                // These have the values of Android 9's MOVE_TO_FOREGROUND and MOVE_TO_BACKGROUND.
                UsageEvents.Event.ACTIVITY_RESUMED -> tally.opened(app, screen, event.timeStamp)
                UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED ->
                    tally.closed(app, screen, event.timeStamp)
                UsageEvents.Event.SCREEN_NON_INTERACTIVE, UsageEvents.Event.DEVICE_SHUTDOWN ->
                    tally.allClosed(event.timeStamp)
            }
            readUpTo = maxOf(readUpTo, event.timeStamp)
        }
    }

    fun isOpen(app: String) = tally.isOpen(app)
    fun usedMs(app: String) = tally.usedMs(app, System.currentTimeMillis())
}
