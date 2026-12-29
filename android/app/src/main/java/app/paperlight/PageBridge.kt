package app.paperlight

import android.webkit.JavascriptInterface
import app.paperlight.limits.LimitsBridge
import app.paperlight.today.AppTimes
import app.paperlight.today.Reminders

/** window.PLNative: what the Paperlight page can ask of the phone. Calls arrive on a background thread. */
class PageBridge(private val activity: MainActivity) {
    private val secrets = SecretStore(activity)
    private val reminders = Reminders(activity)

    @JavascriptInterface fun brightness(level: Float) = activity.runOnUiThread { activity.setBrightness(level) }

    /** The colours that the page shows behind the status bar and behind the navigation bar. */
    @JavascriptInterface fun bars(top: String, bottom: String) =
        activity.runOnUiThread { activity.setBarsColors(top, bottom) }

    @JavascriptInterface fun keepAwake(on: Boolean) = activity.runOnUiThread { activity.setKeepAwake(on) }

    @JavascriptInterface fun immersive(on: Boolean) = activity.runOnUiThread { activity.hideSystemBars(on) }

    @JavascriptInterface fun secretSet(name: String, value: String) = secrets.set(name, value)

    @JavascriptInterface fun secretGet(name: String): String = secrets.get(name)

    /** Reads the words in a photo of a book page, then calls plPhotoText(id, json) in the page. */
    @JavascriptInterface fun readPhoto(id: String, jpeg: String) = activity.readPhoto(id, jpeg)

    /** The page may offer downloads from the free libraries; see library/FreeLibraries. */
    @JavascriptInterface fun libraries(): Boolean = true

    // ---- For the Today page

    @JavascriptInterface fun setReminders(json: String) = reminders.set(json)

    @JavascriptInterface fun reminderState(): String = reminders.state()

    @JavascriptInterface fun askReminders() = activity.runOnUiThread { activity.askReminders() }

    /** Whether reminders may come at their exact time: "on", or "ask". */
    @JavascriptInterface fun exactState(): String = if (reminders.exactAllowed()) "on" else "ask"

    @JavascriptInterface fun askExact() = activity.runOnUiThread { activity.askExact() }

    @JavascriptInterface fun usageDays(count: Int): String = AppTimes(activity).days(count)

    @JavascriptInterface fun askUsage() = LimitsBridge(activity).openUsageAccess()
}
