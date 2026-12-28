package app.paperlight.today

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.content.edit
import app.paperlight.MainActivity
import app.paperlight.R
import org.json.JSONException
import org.json.JSONObject
import java.time.DateTimeException
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

/**
 * The Today page's daily reminders. Only the next one has an alarm; showing it sets the one after.
 * Alarms are inexact, which needs no extra permission, so Android may show a reminder late, by up to an hour.
 */
class Reminders(private val context: Context) {
    private val prefs = context.getSharedPreferences("reminders", Context.MODE_PRIVATE)
    private val notifications = context.getSystemService(NotificationManager::class.java)

    /** Replaces all reminders with the ones in [json]; see "How Today works" in the main README. */
    fun set(json: String) {
        val plan = read(json) ?: return
        prefs.edit { putString("plan", json) }
        if (plan.reminders.isEmpty() || plan.doneDay == LocalDate.now()) notifications.cancel(NOTIFICATION)
        schedule()
    }

    /** Sets the alarm again. Needed after a restart, an update or a change of the phone's clock, which lose or shift it. */
    fun schedule() {
        val plan = read(prefs.getString("plan", null) ?: return) ?: return
        val alarms = context.getSystemService(AlarmManager::class.java)
        val alarm = PendingIntent.getBroadcast(
            context, 0, Intent(context, ReminderReceiver::class.java).setAction(ACTION_SHOW),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val next = nextReminder(plan.reminders, ZonedDateTime.now(), plan.doneDay)
        if (next == null) {
            alarms.cancel(alarm)
            return
        }
        val at = next.toInstant().toEpochMilli()
        prefs.edit { putLong("due", at) }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm)
    }

    /** The alarm went off. */
    fun showDue() {
        val plan = read(prefs.getString("plan", null) ?: return) ?: return
        val due = Instant.ofEpochMilli(prefs.getLong("due", 0)).atZone(ZoneId.systemDefault())
        reminderToShow(plan.reminders, due, ZonedDateTime.now(), plan.doneDay)?.let(::show)
        schedule()
    }

    @SuppressLint("MissingPermission", "NotificationPermission") // Without permission Android simply hides it.
    private fun show(reminder: Reminder) {
        createChannel()
        val open = Intent(context, MainActivity::class.java)
            .setAction(ACTION_OPEN_TODAY)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        notifications.notify(
            NOTIFICATION,
            NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder)
                .setContentTitle(reminder.title)
                .setContentText(reminder.text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(reminder.text))
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(context, 1, open, PendingIntent.FLAG_IMMUTABLE))
                .build()
        )
    }

    /** "on", "off" when only the phone's settings can turn them on, or "ask" when Android will still ask the user. */
    fun state(): String {
        createChannel()
        val channelOff =
            notifications.getNotificationChannel(CHANNEL)?.importance == NotificationManager.IMPORTANCE_NONE
        return when {
            notifications.areNotificationsEnabled() -> if (channelOff) "off" else "on"
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !permitted() && !asked -> "ask"
            else -> "off"
        }
    }

    /** Android's permission question was already shown. After a refusal it may not appear again. */
    var asked: Boolean
        get() = prefs.getBoolean("asked", false)
        set(value) = prefs.edit { putBoolean("asked", value) }

    private fun permitted() =
        ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED

    private fun createChannel() = notifications.createNotificationChannel(
        NotificationChannel(CHANNEL, context.getString(R.string.reminders_channel), NotificationManager.IMPORTANCE_DEFAULT)
    )

    private class Plan(val reminders: List<Reminder>, val doneDay: LocalDate?)

    private fun read(json: String): Plan? = try {
        val plan = JSONObject(json)
        val items = plan.getJSONArray("items")
        Plan(
            List(items.length()) { i ->
                val item = items.getJSONObject(i)
                Reminder(LocalTime.parse(item.getString("time")), item.getString("title"), item.optString("text"))
            },
            plan.optString("doneDay").takeIf { it.isNotEmpty() }?.let(LocalDate::parse)
        )
    } catch (e: JSONException) {
        null
    } catch (e: DateTimeException) {
        null
    }

    companion object {
        const val ACTION_OPEN_TODAY = "app.paperlight.OPEN_TODAY"
        const val ACTION_SHOW = "app.paperlight.SHOW_REMINDER"
        private const val CHANNEL = "reminders"
        private const val NOTIFICATION = 2
    }
}

/** Shows the reminder that is due, and sets the alarm again after a restart, an update or a clock change. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val reminders = Reminders(context)
        if (intent.action == Reminders.ACTION_SHOW) reminders.showDue() else reminders.schedule()
    }
}
