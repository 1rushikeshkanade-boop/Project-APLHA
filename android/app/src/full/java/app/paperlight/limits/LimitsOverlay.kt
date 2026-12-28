package app.paperlight.limits

import android.annotation.SuppressLint
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs

/** What Paperlight draws over other apps: the reel counter, its small menu, and the "done for today" card. */
class LimitsOverlay(private val service: LimitsService) {
    private val windows = service.getSystemService(WindowManager::class.java)
    private val density = service.resources.displayMetrics.density
    private fun dp(value: Int) = (value * density).toInt()

    private var bubble: TextView? = null
    private var menu: View? = null
    private var stop: View? = null

    private val bubblePlace = params(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, touchOutside = true).apply {
        gravity = Gravity.TOP or Gravity.START
        x = dp(12)
        y = dp(120)
    }

    fun showBubble(count: Int, limit: Int) {
        val view = bubble ?: makeBubble().also {
            bubble = it
            windows.addView(it, bubblePlace)
        }
        val text = if (limit > 0) "$count / $limit" else "$count"
        if (view.text.toString() == text) return
        view.text = text
        view.contentDescription = "$count reels today" + if (limit > 0) ", limit $limit" else ""
        val nearLimit = limit > 0 && count * 5 >= limit * 4
        view.background = pill(if (nearLimit) WARNING else INK)
    }

    fun hideBubble() {
        bubble?.let(windows::removeView)
        bubble = null
        hideMenu()
    }

    fun showStop(title: String, message: String) {
        if (stop != null) return
        val card = card(title, message).apply {
            addView(button("Read instead", TEAL) { hideStop(); service.openPaperlight() })
            addView(button("Close", Color.TRANSPARENT) { hideStop() })
        }
        stop = scrim(card, ::hideStop).also {
            windows.addView(it, params(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT, touchOutside = false))
        }
    }

    fun hideAll() {
        hideBubble()
        hideStop()
    }

    private fun hideStop() {
        stop?.let(windows::removeView)
        stop = null
    }

    private fun showMenu() {
        if (menu != null) return
        val card = card(bubble?.contentDescription?.toString().orEmpty(), null).apply {
            addView(button("Leave reels", TEAL) { service.stopReels() })
            addView(button("No more reels today", Color.TRANSPARENT) { service.stopReelsForToday() })
            addView(button("Keep watching", Color.TRANSPARENT) { hideMenu() })
        }
        menu = scrim(card, ::hideMenu).also {
            windows.addView(it, params(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT, touchOutside = false))
        }
    }

    private fun hideMenu() {
        menu?.let(windows::removeView)
        menu = null
    }

    // ---- Views

    private fun makeBubble() = TextView(service).apply {
        setTextColor(Color.WHITE)
        textSize = 15f
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        gravity = Gravity.CENTER
        minWidth = dp(48)
        minHeight = dp(48)
        setPadding(dp(14), 0, dp(14), 0)
        background = pill(INK)
        setOnClickListener { showMenu() }
        letDrag(this)
    }

    @SuppressLint("ClickableViewAccessibility") // A touch that isn't a drag becomes performClick().
    private fun letDrag(view: View) {
        val slop = ViewConfiguration.get(service).scaledTouchSlop
        var startX = 0f
        var startY = 0f
        var fromX = 0
        var fromY = 0
        var dragging = false
        view.setOnTouchListener { _, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    startX = event.rawX; startY = event.rawY
                    fromX = bubblePlace.x; fromY = bubblePlace.y
                    dragging = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - startX
                    val dy = event.rawY - startY
                    if (abs(dx) > slop || abs(dy) > slop) dragging = true
                    if (dragging) {
                        val screen = service.resources.displayMetrics
                        bubblePlace.x = (fromX + dx.toInt()).coerceIn(0, maxOf(0, screen.widthPixels - view.width))
                        bubblePlace.y = (fromY + dy.toInt()).coerceIn(0, maxOf(0, screen.heightPixels - view.height))
                        windows.updateViewLayout(view, bubblePlace)
                    }
                }
                MotionEvent.ACTION_UP -> if (!dragging) view.performClick()
            }
            true
        }
    }

    private fun card(title: String, message: String?) = LinearLayout(service).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(24), dp(24), dp(24), dp(12))
        background = pill(INK, 20)
        isClickable = true // Touches on the card must not reach the scrim, which closes it.
        addView(TextView(service).apply {
            text = title
            textSize = 24f
            typeface = Typeface.SERIF
            setTextColor(Color.WHITE)
        })
        if (message != null) addView(TextView(service).apply {
            text = message
            textSize = 16f
            setTextColor(MUTED)
            setPadding(0, dp(8), 0, 0)
        })
        addView(View(service), LinearLayout.LayoutParams.MATCH_PARENT, dp(16))
    }

    private fun button(label: String, color: Int, action: () -> Unit) = Button(service).apply {
        text = label
        textSize = 16f
        isAllCaps = false
        setTextColor(Color.WHITE)
        stateListAnimator = null
        minHeight = dp(48)
        background = pill(color, 12)
        setOnClickListener { action() }
    }

    private fun scrim(card: View, close: () -> Unit) = FrameLayout(service).apply {
        setBackgroundColor(Color.argb(170, 0, 0, 0))
        setOnClickListener { close() }
        val margin = dp(24)
        addView(card, FrameLayout.LayoutParams(
            minOf(service.resources.displayMetrics.widthPixels - 2 * margin, dp(380)),
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER
        ))
    }

    private fun pill(color: Int, corner: Int = 24) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(corner).toFloat()
    }

    private fun params(width: Int, height: Int, touchOutside: Boolean) = LayoutParams(
        width, height,
        LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_LAYOUT_IN_SCREEN or
            if (touchOutside) LayoutParams.FLAG_NOT_TOUCH_MODAL else 0,
        PixelFormat.TRANSLUCENT
    )

    private companion object {
        val INK = Color.rgb(0x11, 0x12, 0x14)
        val TEAL = Color.rgb(0x0a, 0x7d, 0x86)
        val WARNING = Color.rgb(0xb3, 0x45, 0x09)
        val MUTED = Color.rgb(0xc4, 0xc8, 0xcd)
    }
}
