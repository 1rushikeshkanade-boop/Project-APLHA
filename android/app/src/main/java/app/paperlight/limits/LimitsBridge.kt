package app.paperlight.limits

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject

/** window.PLLimits: lets the limits screen in web/limits.js read and change the limits. */
class LimitsBridge(private val activity: Activity) {
    private val store = LimitStore(activity)

    @JavascriptInterface
    fun state(): String {
        val canSeeUsage = LimitsService.canSeeUsage(activity)
        val usage = if (canSeeUsage) UsageToday(activity).apply { refresh() } else null
        return JSONObject()
            .put("agreed", store.agreed)
            .put("usage", canSeeUsage)
            .put("overlay", Settings.canDrawOverlays(activity))
            .put("apps", JSONArray(SocialApps.names.filterKeys(::installed).map { (app, name) ->
                JSONObject()
                    .put("app", app)
                    .put("name", name)
                    .put("minutes", store.minutes(app))
                    .put("usedMinutes", (usage?.usedMs(app) ?: 0) / 60_000)
            }))
            .toString()
    }

    @JavascriptInterface fun agree(agreed: Boolean) {
        store.agreed = agreed
        update()
    }

    @JavascriptInterface fun setMinutes(app: String, minutes: Int) {
        if (app !in SocialApps.names) return
        store.setMinutes(app, minutes)
        update()
    }

    @JavascriptInterface fun openUsageAccess() {
        // Not every phone can open Paperlight's own switch; the list of all apps always works.
        if (!open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, thisApp()))) open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
    }

    @JavascriptInterface fun openOverlayAccess() { open(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, thisApp())) }

    /** Paperlight's App info, which has "Allow restricted settings" and the battery setting. */
    @JavascriptInterface fun openAppInfo() { open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, thisApp())) }

    private fun update() = activity.runOnUiThread { LimitsService.update(activity) }

    private fun thisApp() = Uri.fromParts("package", activity.packageName, null)

    private fun open(intent: Intent) = try {
        activity.startActivity(intent)
        true
    } catch (e: ActivityNotFoundException) {
        false
    }

    private fun installed(app: String) = try {
        activity.packageManager.getPackageInfo(app, 0)
        true
    } catch (e: PackageManager.NameNotFoundException) {
        false
    }
}
