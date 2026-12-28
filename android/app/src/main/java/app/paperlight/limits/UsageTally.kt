package app.paperlight.limits

/**
 * Adds up how long each app was open since [start], from Android's record of screens opening and closing.
 * Hearing the same event twice changes nothing.
 */
class UsageTally(private val start: Long) {
    private class App {
        val screens = mutableSetOf<String>()
        var openedAt = 0L
        var total = 0L
    }

    private val apps = mutableMapOf<String, App>()

    fun opened(app: String, screen: String, at: Long) {
        val entry = apps.getOrPut(app, ::App)
        if (entry.screens.isEmpty()) entry.openedAt = maxOf(at, start)
        entry.screens += screen
    }

    fun closed(app: String, screen: String, at: Long) {
        val entry = apps[app] ?: return
        if (entry.screens.remove(screen) && entry.screens.isEmpty()) entry.total += since(entry, at)
    }

    /** The phone's screen went off, or the phone shut down. */
    fun allClosed(at: Long) {
        for (entry in apps.values.filter { it.screens.isNotEmpty() }) {
            entry.screens.clear()
            entry.total += since(entry, at)
        }
    }

    fun isOpen(app: String) = apps[app]?.screens?.isNotEmpty() == true

    fun usedMs(app: String, now: Long): Long {
        val entry = apps[app] ?: return 0
        return entry.total + if (entry.screens.isEmpty()) 0 else since(entry, now)
    }

    private fun since(entry: App, at: Long) = (at - entry.openedAt).coerceAtLeast(0)
}
