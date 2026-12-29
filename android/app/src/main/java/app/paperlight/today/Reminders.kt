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
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

/** The Today page's reminders. Only the next one is scheduled; showing it schedules the one after. */
class Reminders(private val context: Context) {
    private val prefs = context.getSharedPreferences("reminders", Context.MODE_PRIVATE)
    private val notifications = context.getSystemService(NotificationManager::class.java)
    private val alarms = context.getSystemService(AlarmManager::class.java)

    /** Replaces all reminders with the ones in [json]; see "How Today works" in the main README. */
    fun set(json: String) {
        val reminders = read(json) ?: return
        prefs.edit { putString("plan", json) }
        val today = LocalDate.now()
        val open = reminders.filter { it.doneDay != today }.map { it.tag }
        notifications.activeNotifications
            .filter { it.id == NOTIFICATION && it.tag.orEmpty() !in open }
            .forEach { notifications.cancel(it.tag, it.id) }
        schedule()
    }

    /** Schedules the next reminder. Needed again after a restart, an update or a change of the phone's clock. */
    fun schedule() {
        val next = nextReminder(saved() ?: return, ZonedDateTime.now())
        val main = alarm(0)
        val backup = alarm(1)
        if (next == null) {
            alarms.cancel(main)
            alarms.cancel(backup)
            return
        }
        val at = next.toInstant().toEpochMilli()
        prefs.edit { putLong("due", at) }
        if (exactAllowed()) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, main)
        else alarms.setWindow(AlarmManager.RTC_WAKEUP, at, WINDOW, main)
        // While the phone lies unused, Android holds back the window; it lets this one through within an hour.
        // It also survives the user taking exact alarms away, which removes the exact one.
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, backup)
    }

    private fun alarm(number: Int) = PendingIntent.getBroadcast(
        context, number, Intent(context, ReminderReceiver::class.java).setAction(ACTION_SHOW),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    fun exactAllowed() = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()

    /** An alarm went off. The second alarm for the same reminder finds nothing left to show. */
    fun showDue() {
        val due = Instant.ofEpochMilli(prefs.getLong("due", 0)).atZone(ZoneId.systemDefault())
        remindersToShow(saved() ?: return, due, ZonedDateTime.now()).forEach(::show)
        schedule()
    }

    @SuppressLint("MissingPermission", "NotificationPermission") // Without permission Android simply hides it.
    private fun show(reminder: Reminder) {
        createChannel()
        val open = Intent(context, MainActivity::class.java)
            .setAction(ACTION_OPEN_TODAY)
            .putExtra(EXTRA_ID, reminder.id)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        notifications.notify(
            reminder.tag.ifEmpty { null }, NOTIFICATION,
            NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder)
                .setContentTitle(reminder.title)
                .setContentText(reminder.text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(reminder.text))
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(openLater(reminder, open))
                .build()
        )
    }

    /** Its own number for each tag, or all notifications would open the reminder that was shown last. */
    private fun openLater(reminder: Reminder, open: Intent) = PendingIntent.getActivity(
        context, reminder.tag.hashCode(), open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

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

    private fun saved() = prefs.getString("plan", null)?.let(::read)

    private fun read(json: String): List<Reminder>? = try {
        val items = JSONObject(json).getJSONArray("items")
        List(items.length()) { i ->
            val item = items.getJSONObject(i)
            val days = item.optJSONArray("days")
            Reminder(
                time = LocalTime.parse(item.getString("time")),
                title = item.getString("title"),
                text = item.optString("text"),
                // The page counts from Sunday, 0; Java from Monday, 1, to Sunday, 7.
                days = if (days == null) DayOfWeek.entries.toSet()
                else List(days.length()) { DayOfWeek.of((days.getInt(it) + 6) % 7 + 1) }.toSet(),
                doneDay = item.optString("doneDay").takeIf { it.isNotEmpty() }?.let(LocalDate::parse),
                tag = item.optString("tag"),
                date = item.optString("date").takeIf { it.isNotEmpty() }?.let(LocalDate::parse),
                id = item.optString("id"),
            )
        }
    } catch (e: JSONException) {
        null
    } catch (e: DateTimeException) {
        null
    }

    companion object {
        const val ACTION_OPEN_TODAY = "app.paperlight.OPEN_TODAY"
        const val EXTRA_ID = "id"
        const val ACTION_SHOW = "app.paperlight.SHOW_REMINDER"
        private const val CHANNEL = "reminders"
        private const val NOTIFICATION = 2
        private const val WINDOW = 10 * 60_000L // The shortest Android allows.
    }
}

/** Shows the reminder that is due, and sets the alarm again after a restart, an update or a clock change. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val reminders = Reminders(context)
        if (intent.action == Reminders.ACTION_SHOW) reminders.showDue() else reminders.schedule()
    }
}
