package app.paperlight.today

import android.os.ParcelFileDescriptor
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.time.LocalDate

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
