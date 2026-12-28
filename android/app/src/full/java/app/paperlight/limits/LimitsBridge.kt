package app.paperlight.limits

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject

/** window.PLLimits: lets the limits screen in web/limits.js read and change the limits. */
class LimitsBridge(private val activity: Activity) {
    private val store = LimitStore(activity)

    @JavascriptInterface
    fun state(): String = JSONObject()
        .put("agreed", store.agreed)
        .put("on", LimitsService.running)
        .put("countReels", store.countReels)
        .put("reels", store.reels)
        .put("reelLimit", store.reelLimit)
        .put("reelsStopped", store.reelsStopped)
        .put("lastReelAt", store.lastReelAt)
        .put("apps", JSONArray(SocialApps.names.filterKeys(::installed).map { (app, name) ->
            JSONObject()
                .put("app", app)
                .put("name", name)
                .put("minutes", store.minutes(app))
                .put("usedMinutes", store.usedMs(app) / 60_000)
        }))
        .toString()

    @JavascriptInterface fun agree(agreed: Boolean) { store.agreed = agreed }

    @JavascriptInterface fun setCountReels(on: Boolean) { store.countReels = on }

    @JavascriptInterface fun setReelLimit(reels: Int) { store.reelLimit = reels }

    @JavascriptInterface fun setMinutes(app: String, minutes: Int) {
        if (app in SocialApps.names) store.setMinutes(app, minutes)
    }

    @JavascriptInterface fun allowReelsToday() { store.reelsStopped = false }

    /** The phone's accessibility settings, where the user switches the service on or off. */
    @JavascriptInterface fun openPermission() = open(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))

    /** Paperlight's App info, where Android 13 and later keep "Allow restricted settings". */
    @JavascriptInterface fun openAppInfo() =
        open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", activity.packageName, null)))

    /** Names of the Instagram lists that were scrolled, to repair counting after an Instagram update. */
    @JavascriptInterface
    fun report(): String {
        val instagram = try {
            activity.packageManager.getPackageInfo(SocialApps.INSTAGRAM, 0).versionName
        } catch (e: PackageManager.NameNotFoundException) {
            "not installed"
        }
        return "Paperlight reel counting report\n" +
            "Phone: ${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE}\n" +
            "Instagram: $instagram\nReels today: ${store.reels}\nLists scrolled:\n" +
            store.scrolledViews.sorted().joinToString("\n").ifEmpty { "none" }
    }

    @JavascriptInterface
    fun shareReport() = open(
        Intent.createChooser(
            Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, report()), null
        )
    )

    private fun open(intent: Intent) = activity.runOnUiThread {
        try {
            activity.startActivity(intent)
        } catch (e: ActivityNotFoundException) {
            // This phone has no such screen.
        }
    }

    private fun installed(app: String) = try {
        activity.packageManager.getPackageInfo(app, 0)
        true
    } catch (e: PackageManager.NameNotFoundException) {
        false
    }
}
