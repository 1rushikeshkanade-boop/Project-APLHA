package app.paperlight.limits

import android.annotation.SuppressLint
import android.app.AppOpsManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import app.paperlight.MainActivity
import app.paperlight.R

/** Runs while any app has a limit. Checks every second which app is open, and closes it once its time is used up. */
class LimitsService : Service() {
    private lateinit var store: LimitStore
    private lateinit var usage: UsageToday
    private lateinit var stopScreen: StopScreen
    private val handler = Handler(Looper.getMainLooper())
    private var notificationText = ""

    private val screen = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            handler.removeCallbacks(check)
            if (intent.action == Intent.ACTION_SCREEN_ON) handler.post(check)
        }
    }

    override fun onCreate() {
        super.onCreate()
        store = LimitStore(this)
        usage = UsageToday(this)
        stopScreen = StopScreen(this)
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, getString(R.string.limits_channel), NotificationManager.IMPORTANCE_LOW)
        )
        ContextCompat.registerReceiver(
            this, screen,
            IntentFilter(Intent.ACTION_SCREEN_ON).apply { addAction(Intent.ACTION_SCREEN_OFF) },
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        notificationText = getString(R.string.limits_on)
        try {
            ServiceCompat.startForeground(
                this, NOTIFICATION, notification(notificationText),
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0
            )
        } catch (e: IllegalStateException) {
            // Android restarted the service but won't let it stay. It starts again when Paperlight is opened.
            stopSelf()
            return START_NOT_STICKY
        }
        handler.removeCallbacks(check)
        handler.post(check)
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        unregisterReceiver(screen)
        stopScreen.hide()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?) = null

    private val check = object : Runnable {
        override fun run() {
            val limits = store.limits
            if (limits.isEmpty() || !permitted(this@LimitsService)) {
                stopSelf()
                return
            }
            usage.refresh()
            val open = limits.filterKeys(usage::isOpen)
            open.entries.firstOrNull { (app, minutes) -> usage.usedMs(app) >= minutes * 60_000L }
                ?.let { (app, minutes) -> close(app, minutes) }
            tell(open.entries.firstOrNull()?.let { (app, minutes) ->
                val left = (minutes - usage.usedMs(app) / 60_000).coerceAtLeast(0)
                getString(R.string.limits_left, SocialApps.names[app], formatMinutes(left.toInt()))
            } ?: getString(R.string.limits_on))
            if (getSystemService(PowerManager::class.java).isInteractive) handler.postDelayed(this, 1000)
        }
    }

    private fun close(app: String, minutes: Int) {
        if (stopScreen.showing) return
        // Cover the app first: some phones ignore the request to go to the home screen.
        stopScreen.show(
            getString(R.string.stop_title, SocialApps.names[app]),
            getString(R.string.stop_message, formatMinutes(minutes))
        )
        goHome()
    }

    fun goHome() = startActivity(
        Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    )

    fun openPaperlight() = startActivity(
        Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    )

    /** Shows the time left in the notification that Android requires while the service runs. */
    @SuppressLint("MissingPermission", "NotificationPermission") // Without permission Android simply hides it.
    private fun tell(text: String) {
        if (text == notificationText) return
        notificationText = text
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION, notification(text))
    }

    private fun notification(text: String): Notification = NotificationCompat.Builder(this, CHANNEL)
        .setSmallIcon(R.drawable.ic_limits)
        .setContentTitle(text)
        .setOngoing(true)
        .setContentIntent(
            PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        )
        .build()

    companion object {
        private const val CHANNEL = "limits"
        private const val NOTIFICATION = 1

        /** Starts or stops the service to match the limits and permissions as they are now. */
        fun update(context: Context) {
            val intent = Intent(context, LimitsService::class.java)
            if (LimitStore(context).limits.isNotEmpty() && permitted(context)) {
                ContextCompat.startForegroundService(context, intent)
            } else {
                context.stopService(intent)
            }
        }

        fun permitted(context: Context) = canSeeUsage(context) && Settings.canDrawOverlays(context)

        fun canSeeUsage(context: Context): Boolean {
            val ops = context.getSystemService(AppOpsManager::class.java)
            val name = AppOpsManager.OPSTR_GET_USAGE_STATS
            @Suppress("DEPRECATION")
            val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                ops.unsafeCheckOpNoThrow(name, Process.myUid(), context.packageName)
            else ops.checkOpNoThrow(name, Process.myUid(), context.packageName)
            return mode == AppOpsManager.MODE_ALLOWED
        }

        fun formatMinutes(minutes: Int): String {
            val hours = minutes / 60
            val rest = minutes % 60
            return listOfNotNull(
                if (hours > 0) "$hours h" else null,
                if (rest > 0 || hours == 0) "$rest min" else null
            ).joinToString(" ")
        }
    }
}

/** Starts the limits again after the phone restarts or Paperlight is updated. */
class RestartReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = LimitsService.update(context)
}
