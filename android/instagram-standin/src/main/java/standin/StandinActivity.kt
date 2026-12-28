package standin

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.KeyEvent
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.PagerSnapHelper
import androidx.recyclerview.widget.RecyclerView
import androidx.viewpager2.widget.ViewPager2
import com.instagram.android.R

/**
 * A feed, and reels shown one per page under the view name Instagram uses.
 * Extra "screen": "feed", "list" (reels in a snapping list) or "pager" (reels in a ViewPager2). Back returns to the feed.
 * Page Down and Page Up scroll one page, because swipes sent to a slow emulator often don't take.
 */
class StandinActivity : Activity() {
    private var reels = false
    private var scrollPage: (Int) -> Unit = {}

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        show(intent.getStringExtra("screen"))
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.getStringExtra("screen")?.let(::show)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() = if (reels) show("feed") else moveTaskToBack(true).let { }

    override fun onKeyDown(key: Int, event: KeyEvent): Boolean {
        val direction = when (key) {
            KeyEvent.KEYCODE_PAGE_DOWN -> 1
            KeyEvent.KEYCODE_PAGE_UP -> -1
            else -> return super.onKeyDown(key, event)
        }
        scrollPage(direction)
        return true
    }

    private fun show(screen: String?) {
        reels = screen == "list" || screen == "pager"
        setContentView(FrameLayout(this).apply {
            addView(when (screen) {
                "list" -> RecyclerView(context).apply {
                    id = R.id.clips_viewer_view_pager
                    layoutManager = LinearLayoutManager(context)
                    adapter = Pages("Reel", ViewGroup.LayoutParams.MATCH_PARENT)
                    PagerSnapHelper().attachToRecyclerView(this)
                    scrollPage = { smoothScrollBy(0, it * height) }
                }
                "pager" -> ViewPager2(context).apply {
                    id = R.id.clips_viewer_view_pager
                    orientation = ViewPager2.ORIENTATION_VERTICAL
                    adapter = Pages("Reel", ViewGroup.LayoutParams.MATCH_PARENT)
                    scrollPage = { currentItem += it }
                }
                else -> RecyclerView(context).apply {
                    id = R.id.feed
                    layoutManager = LinearLayoutManager(context)
                    adapter = Pages("Post", 900)
                    scrollPage = { smoothScrollBy(0, it * height) }
                }
            })
        })
    }

    private class Pages(val name: String, val pageHeight: Int) : RecyclerView.Adapter<RecyclerView.ViewHolder>() {
        override fun getItemCount() = 500
        override fun onCreateViewHolder(parent: ViewGroup, type: Int) =
            object : RecyclerView.ViewHolder(TextView(parent.context).apply {
                layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, pageHeight)
                gravity = Gravity.CENTER
                textSize = 40f
                setTextColor(Color.WHITE)
            }) {}
        override fun onBindViewHolder(holder: RecyclerView.ViewHolder, position: Int) {
            (holder.itemView as TextView).text = "$name $position"
            holder.itemView.setBackgroundColor(Color.HSVToColor(floatArrayOf(position * 47f % 360, .6f, .4f)))
        }
    }
}
