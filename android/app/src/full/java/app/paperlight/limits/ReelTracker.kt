package app.paperlight.limits

import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Decides when the user has moved on to a new reel, from the little that Android reports about scrolling.
 *
 * Reels are pages in a list. Usually Android gives the page number; when it doesn't, the distance scrolled
 * stands in for it. Going back to a reel already seen is not a new reel.
 */
class ReelTracker {
    private var page: Int? = null
    private var furthest = 0
    private var showing = false
    private var leftAt: Long? = null

    /** Reels came on screen. Returns how many new reels that is: 1, or 0 when returning after a short break. */
    fun shown(now: Long): Int {
        if (showing) return 0
        showing = true
        leftAt?.let { if (now - it < SAME_VISIT_MS) return 0 }
        page = null
        return 1
    }

    /** Reels left the screen. */
    fun hidden(now: Long) {
        if (!showing) return
        showing = false
        leftAt = now
    }

    /**
     * Scrolling came to rest.
     * @param reported the page number, if Android gave one
     * @param moved how many pages the list moved, down being positive, if Android gave a distance
     * @return how many new reels were reached
     */
    fun settled(reported: Int?, moved: Float?): Int {
        if (reported == null && moved == null) return 0 // Lists also send this when they first appear.
        val before = page
        if (before == null) {
            // The first reel was counted when it appeared, so only a completed swipe away from it is new.
            // A pager can report its old page number while the next one is still sliding in.
            val pages = when {
                reported == null -> moved!!.roundToInt()
                reported == 0 -> 0
                moved == null -> 1
                else -> (moved + 0.1f).toInt()
            }.coerceIn(0, MAX_JUMP)
            page = reported ?: pages
            furthest = page!!
            return pages
        }
        val now = reported ?: (before + (moved?.roundToInt() ?: 0)).coerceAtLeast(0)
        page = now
        if (now == 0 && before > 1 && (moved == null || abs(moved) < before - 0.5f)) {
            // Jumped to the top without scrolling there: Instagram loaded a fresh list.
            furthest = 0
            return 1
        }
        val new = (now - furthest).coerceIn(0, MAX_JUMP)
        furthest = maxOf(furthest, now)
        return new
    }

    private companion object {
        const val SAME_VISIT_MS = 2 * 60_000L
        const val MAX_JUMP = 5
    }
}
