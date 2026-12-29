package app.paperlight.today

import android.app.NotificationManager
import android.content.Context
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import androidx.core.content.edit
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import app.paperlight.MainActivity
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit

/** What the Today page gets from a real phone. Needs instagram-standin installed. */
@RunWith(AndroidJUnit4::class)
class TodayOnPhoneTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext

    private fun shell(command: String) = ParcelFileDescriptor.AutoCloseInputStream(
        instrumentation.uiAutomation.executeShellCommand(command)
    ).use { it.readBytes().decodeToString() }

    @Test fun appTimes() {
        shell("appops set ${context.packageName} GET_USAGE_STATS deny")
        val refused = JSONObject(AppTimes(context).days(7))
        assertFalse(refused.getBoolean("access"))
        assertEquals(0, refused.getJSONArray("days").length())

        shell("appops set ${context.packageName} GET_USAGE_STATS allow")
        val before = minutes(AppTimes(context).days(7))
        shell("am start -W -n $STANDIN/standin.StandinActivity")
        SystemClock.sleep(125_000)
        val json = AppTimes(context).days(7)
        shell("input keyevent HOME")
        assertEquals(7, JSONObject(json).getJSONArray("days").length())
        assertTrue("from $before to ${minutes(json)}", minutes(json) - before in 1..4)
        val ids = apps(json).map { it.getString("id") }
        assertFalse(context.packageName in ids)
        assertFalse(ids.any { "launcher" in it })
        assertNotNull(apps(json).first { it.getString("id") == STANDIN }.getString("name"))
    }

    /** Water and a note show together, and each opens Paperlight with its own id. */
    @Test fun eachReminderOpensWithItsOwnId() {
        shell("pm grant ${context.packageName} android.permission.POST_NOTIFICATIONS")
        val now = LocalDateTime.now()
        val time = now.toLocalTime().truncatedTo(ChronoUnit.MINUTES)
        val ids = mapOf("water" to "water-1", "note" to "note/n1/$now \"quoted\"")
        val reminders = Reminders(context)
        val notifications = context.getSystemService(NotificationManager::class.java)
        notifications.cancelAll()
        reminders.set(JSONObject().put("items", JSONArray(ids.map { (tag, id) ->
            JSONObject().put("id", id).put("tag", tag).put("title", tag).put("time", time)
                .apply { if (tag == "note") put("date", now.toLocalDate()) }
        } + JSONObject().put("id", "x").put("tag", "later").put("title", "later").put("time", time)
            .put("date", now.toLocalDate().plusDays(1)))).toString())
        // As if the alarm had been set for this minute.
        context.getSharedPreferences("reminders", Context.MODE_PRIVATE).edit(commit = true) {
            putLong("due", now.toLocalDate().atTime(time).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli())
        }
        reminders.showDue()
        SystemClock.sleep(3_000)
        val shown = notifications.activeNotifications
            .filter { it.tag != null && it.tag != "ranker_group" } // Android's own summary of the others.
            .associateBy { it.tag }
        assertEquals(ids.keys, shown.keys)
        for ((tag, id) in ids) {
            val opened = instrumentation.addMonitor(MainActivity::class.java.name, null, false)
            shown.getValue(tag).notification.contentIntent.send()
            val activity = opened.waitForActivityWithTimeout(120_000)
            assertNotNull("$tag did not open Paperlight", activity)
            assertEquals(id, activity.intent.getStringExtra(Reminders.EXTRA_ID))
            instrumentation.runOnMainSync(activity::finish)
            instrumentation.removeMonitor(opened)
            SystemClock.sleep(5_000)
        }
        reminders.set("""{"items":[]}""")
        SystemClock.sleep(2_000)
        assertTrue(notifications.activeNotifications.none { it.tag in ids })
    }

    @Test fun reminderState() {
        val reminders = Reminders(context)
        val allowed = shell("dumpsys package ${context.packageName}")
            .contains(Regex("POST_NOTIFICATIONS: granted=true"))
        reminders.asked = false
        assertEquals(if (allowed) "on" else "ask", reminders.state())
        reminders.asked = true
        assertEquals(if (allowed) "on" else "off", reminders.state())
        reminders.asked = false
    }

    private fun apps(json: String): List<JSONObject> {
        val today = JSONObject(json).getJSONArray("days").getJSONObject(0)
        assertEquals(LocalDate.now().toString(), today.getString("day"))
        val apps = today.getJSONArray("apps")
        return List(apps.length(), apps::getJSONObject)
    }

    private fun minutes(json: String) =
        apps(json).firstOrNull { it.getString("id") == STANDIN }?.getInt("min") ?: 0

    private companion object {
        const val STANDIN = "com.instagram.android"
    }
}
