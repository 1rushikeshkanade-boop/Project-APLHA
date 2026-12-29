package app.paperlight.limits

import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import app.paperlight.R

/** Covers the whole screen when an app's time is used up. */
class StopScreen(private val service: LimitsService) {
    private val windows = service.getSystemService(WindowManager::class.java)
    private var view: View? = null
    val showing get() = view != null

    private fun dp(value: Int) = (value * service.resources.displayMetrics.density).toInt()

    fun show(title: String, message: String) {
        if (showing) return
        val content = LinearLayout(service).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(INK)
            setPadding(dp(32), dp(48), dp(32), dp(48))
            addView(text(title, 30f, Color.WHITE).apply { typeface = Typeface.SERIF })
            addView(text(message, 17f, MUTED).apply { setPadding(0, dp(12), 0, dp(28)) })
            addView(button(service.getString(R.string.stop_read), TEAL) { hide(); service.openPaperlight() })
            addView(button(service.getString(R.string.stop_close), Color.TRANSPARENT) { service.goHome(); hide() })
        }
        val place = LayoutParams(
            LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT,
            LayoutParams.TYPE_APPLICATION_OVERLAY,
            LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_LAYOUT_IN_SCREEN or LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.OPAQUE
        ).apply {
            layoutInDisplayCutoutMode =
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                else LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        windows.addView(content, place)
        view = content
    }

    fun hide() {
        view?.let(windows::removeView)
        view = null
    }

    private fun text(value: String, size: Float, color: Int) = TextView(service).apply {
        text = value
        textSize = size
        setTextColor(color)
    }

    private fun button(label: String, color: Int, action: () -> Unit) = Button(service).apply {
        text = label
        textSize = 16f
        isAllCaps = false
        setTextColor(Color.WHITE)
        stateListAnimator = null
        minHeight = dp(52)
        background = GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(12).toFloat()
        }
        setOnClickListener { action() }
    }

    private companion object {
        val INK = Color.rgb(0x11, 0x12, 0x14)
        val TEAL = Color.rgb(0x0a, 0x7d, 0x86)
        val MUTED = Color.rgb(0xc4, 0xc8, 0xcd)
    }
}
