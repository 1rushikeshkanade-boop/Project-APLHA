package app.paperlight.today

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import app.paperlight.limits.LimitsService
import app.paperlight.limits.readUsage
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId

/** How long each app was open on each of the last days, for the Today page. Android keeps about a week of detail. */
class AppTimes(private val context: Context) {
    private val packages = context.packageManager

    fun days(count: Int): String {
        val access = LimitsService.canSeeUsage(context)
        val names = if (access) appNames() else emptyMap()
        val today = LocalDate.now()
        val days = if (access) List(count.coerceIn(1, 7)) { today.minusDays(it.toLong()) } else emptyList()
        return JSONObject()
            .put("access", access)
            .put("days", JSONArray(days.map { day -> JSONObject().put("day", day.toString()).put("apps", apps(day, names)) }))
            .toString()
    }

    private fun apps(day: LocalDate, names: Map<String, String>): JSONArray {
        val zone = ZoneId.systemDefault()
        val start = day.atStartOfDay(zone).toInstant().toEpochMilli()
        val end = minOf(day.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli(), System.currentTimeMillis())
        val tally = readUsage(context, start, end)
        return JSONArray(names
            .mapValues { (app, _) -> tally.usedMs(app, end) / 60_000 }
            .filterValues { it >= 1 }
            .map { (app, minutes) -> JSONObject().put("id", app).put("name", names[app]).put("min", minutes) })
    }

    /** Apps with an icon to open them, without Paperlight itself and the home screen. */
    private fun appNames(): Map<String, String> {
        val home = packages.resolveActivity(
            Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY
        )?.activityInfo?.packageName
        return packages.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
            .map { it.activityInfo.applicationInfo }
            .filter { it.packageName != home && it.packageName != context.packageName }
            .associate { it.packageName to it.loadLabel(packages).toString() }
    }
}
