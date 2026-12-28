package app.paperlight.limits

import android.accessibilityservice.AccessibilityService
import android.app.KeyguardManager
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import app.paperlight.MainActivity
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Times the apps that have a limit, counts reels, and closes them when a limit is reached.
 *
 * Android sends events only from the apps that have a limit (see [listen]). An event starts a check that runs
 * once a second until those apps have left the screen.
 */
class LimitsService : AccessibilityService() {
    private lateinit var store: LimitStore
    private lateinit var overlay: LimitsOverlay
    private val handler = Handler(Looper.getMainLooper())
    private val reels = ReelTracker()

    private var checking = false
    private var lastCheck = 0L
    private var emptyChecks = 0
    private var reelsOnScreen = false
    private var leaving = false

    private val settingsChanged = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (key == null || key == "agreed" || key == "countReels" || key == "reelLimit" || key.startsWith("minutes:")) {
            listen()
        }
    }

    override fun onServiceConnected() {
        store = LimitStore(this)
        overlay = LimitsOverlay(this)
        store.onChange(settingsChanged)
        listen()
        running = true
    }

    override fun onDestroy() {
        running = false
        handler.removeCallbacksAndMessages(null)
        if (::store.isInitialized) {
            store.removeOnChange(settingsChanged)
            overlay.hideAll()
        }
        super.onDestroy()
    }

    override fun onInterrupt() = Unit

    private fun watched(): Set<String> {
        if (!store.agreed) return emptySet()
        val limited = SocialApps.names.keys.filter { store.minutes(it) > 0 }.toSet()
        return if (store.countReels) limited + SocialApps.INSTAGRAM else limited
    }

    /** Asks Android for events from the watched apps only. An empty list would mean every app. */
    private fun listen() {
        serviceInfo = serviceInfo?.apply {
            packageNames = watched().ifEmpty { setOf(packageName) }.toTypedArray()
        } ?: return
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        val app = event.packageName?.toString() ?: return
        if (app !in watched()) return
        if (!checking) {
            checking = true
            emptyChecks = 0
            lastCheck = SystemClock.elapsedRealtime()
            handler.post(check)
        }
        if (app == SocialApps.INSTAGRAM && store.countReels && event.eventType == AccessibilityEvent.TYPE_VIEW_SCROLLED) {
            onScroll(event)
        }
    }

    // ---- The once-a-second check

    private val check = object : Runnable {
        override fun run() {
            val now = SystemClock.elapsedRealtime()
            val passed = (now - lastCheck).coerceAtMost(2 * CHECK_MS)
            lastCheck = now
            val onScreen = appsOnScreen().filter { it.key in watched() }
            if (onScreen.isEmpty()) {
                reelsVisible(false)
                // An app that is still opening isn't listed yet, and may send no more events once it is.
                if (++emptyChecks < 5) handler.postDelayed(this, CHECK_MS) else checking = false
                return
            }
            emptyChecks = 0
            for (app in onScreen.keys.filter { store.minutes(it) > 0 }) {
                if (!store.timeUsedUp(app)) store.addUsedMs(app, passed)
                if (store.timeUsedUp(app)) {
                    closeApp(app)
                    break
                }
            }
            reelsVisible(store.countReels && onScreen[SocialApps.INSTAGRAM]?.let(::findReels) != null)
            handler.postDelayed(this, CHECK_MS)
        }
    }

    /** The apps the user can see now, which can be two in split screen. Only names are read here. */
    private fun appsOnScreen(): Map<String, AccessibilityNodeInfo> {
        if (!getSystemService(PowerManager::class.java).isInteractive) return emptyMap()
        if (getSystemService(KeyguardManager::class.java).isKeyguardLocked) return emptyMap()
        return windows
            .filter { it.type == AccessibilityWindowInfo.TYPE_APPLICATION && !it.isInPictureInPictureMode }
            .mapNotNull { it.root }
            .associateBy { it.packageName?.toString().orEmpty() }
    }

    private fun findReels(instagram: AccessibilityNodeInfo): AccessibilityNodeInfo? =
        instagram.findAccessibilityNodeInfosByViewId(SocialApps.REELS_VIEW).firstOrNull { it.isVisibleToUser }

    // ---- Reels

    private fun reelsVisible(visible: Boolean) {
        val now = SystemClock.elapsedRealtime()
        if (!visible) {
            reelsOnScreen = false
            reels.hidden(now)
            overlay.hideBubble()
            return
        }
        if (leaving) return
        if (!reelsOnScreen) {
            // Opening reels again after the limit.
            if (store.reelsUsedUp) return stopReels()
            reelsOnScreen = true
            count(reels.shown(now))
        }
        overlay.showBubble(store.reels, store.reelLimit)
    }

    private var movedPx = 0
    private var knowsDistance = false
    private var pageHeight = 0
    private var firstPage = -1
    private var lastPage = -1

    private fun onScroll(event: AccessibilityEvent) {
        val list = event.source ?: return
        // Some pagers scroll through an unnamed list directly inside the named view.
        val name = list.viewIdResourceName ?: list.parent?.viewIdResourceName?.let { "in $it" } ?: "unnamed"
        store.noteScrolledView("${event.className} $name")
        if (name.removePrefix("in ") != SocialApps.REELS_VIEW || leaving) return
        reelsVisible(true)
        if (!reelsOnScreen) return
        pageHeight = Rect().also(list::getBoundsInScreen).height()
        if (event.scrollDeltaY != -1 && event.scrollDeltaY != 0) {
            movedPx += event.scrollDeltaY
            knowsDistance = true
        }
        firstPage = event.fromIndex
        lastPage = event.toIndex
        handler.removeCallbacks(settle)
        handler.removeCallbacks(settleAnyway)
        // At rest on one page the count can change at once; mid-swipe, wait for the scroll to end.
        if (firstPage >= 0 && firstPage == lastPage) settle(firstPage) else handler.postDelayed(settle, SETTLE_MS)
    }

    private fun pagesMoved(): Float? = if (knowsDistance && pageHeight > 0) movedPx.toFloat() / pageHeight else null

    /** Scrolling paused. If that is between two reels, a finger is probably holding the page, so wait longer. */
    private val settle = Runnable {
        val moved = pagesMoved()
        if (moved != null && abs(moved - moved.roundToInt()) > 0.15f) handler.postDelayed(settleAnyway, HELD_MS)
        else settle(null)
    }

    private val settleAnyway = Runnable { settle(null) }

    private fun settle(page: Int?) {
        val moved = pagesMoved()
        movedPx = 0
        knowsDistance = false
        if (!reelsOnScreen) return
        count(reels.settled(page ?: firstPage.takeIf { it >= 0 && moved == null }, moved))
        if (reelsOnScreen) overlay.showBubble(store.reels, store.reelLimit)
    }

    private fun count(new: Int) {
        if (new == 0) return
        store.lastReelAt = System.currentTimeMillis()
        if (store.reelsUsedUp) return stopReels()
        val left = if (store.reelLimit > 0) store.reelLimit - store.reels else Int.MAX_VALUE
        store.addReels(minOf(new, left))
        if (new > left) stopReels()
    }

    /** Steps back out of reels, or out of Instagram if reels are still there after that. */
    fun stopReels() {
        reelsOnScreen = false
        overlay.hideBubble()
        leaving = true
        performGlobalAction(GLOBAL_ACTION_BACK)
        handler.postDelayed({
            if (appsOnScreen()[SocialApps.INSTAGRAM]?.let(::findReels) != null) performGlobalAction(GLOBAL_ACTION_HOME)
            handler.postDelayed({ leaving = false }, LEAVE_MS)
        }, LEAVE_MS)
        if (store.reelsUsedUp) {
            val message =
                if (store.reelsStopped) "You stopped reels for today, after ${store.reels}."
                else "You have watched ${store.reels} reels, your limit for today."
            overlay.showStop("Reels are done for today", message)
        }
    }

    fun stopReelsForToday() {
        store.reelsStopped = true
        stopReels()
    }

    // ---- App time

    private fun closeApp(app: String) {
        performGlobalAction(GLOBAL_ACTION_HOME)
        overlay.showStop(
            "${SocialApps.names[app]} is done for today",
            "You have used your ${formatMinutes(store.minutes(app))} for today. It opens again after midnight."
        )
    }

    fun openPaperlight() = startActivity(
        Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    )

    companion object {
        private const val CHECK_MS = 1000L
        private const val SETTLE_MS = 350L
        private const val HELD_MS = 1500L
        private const val LEAVE_MS = 700L

        /** Whether Android currently has the service switched on and connected. */
        @Volatile var running = false
            private set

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
