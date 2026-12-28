package app.paperlight.limits

import org.junit.Assert.assertEquals
import org.junit.Test

class ReelTrackerTest {
    private val tracker = ReelTracker()

    @Test fun `counts the first reel and each new one`() {
        assertEquals(1, tracker.shown(0))
        assertEquals(1, tracker.settled(1, 1f))
        assertEquals(1, tracker.settled(2, 1f))
    }

    @Test fun `does not count repeats, half swipes or going back`() {
        tracker.shown(0)
        tracker.settled(1, 1f)
        tracker.settled(2, 1f)
        assertEquals(0, tracker.settled(2, 0f))
        assertEquals(0, tracker.settled(1, -1f))
        assertEquals(0, tracker.settled(2, 1f))
        assertEquals(1, tracker.settled(3, 1f))
    }

    @Test fun `a first swipe that springs back is not a new reel`() {
        tracker.shown(0)
        assertEquals(0, tracker.settled(0, 0f))
        assertEquals(1, tracker.settled(1, 1f))
    }

    @Test fun `counts by distance when pages are not reported`() {
        tracker.shown(0)
        assertEquals(1, tracker.settled(null, 0.98f))
        assertEquals(0, tracker.settled(null, -1f))
        assertEquals(0, tracker.settled(null, 1.02f))
        assertEquals(1, tracker.settled(null, 1f))
        assertEquals(0, tracker.settled(null, 0.1f))
    }

    @Test fun `a scroll event that says nothing is not a reel`() {
        tracker.shown(0)
        assertEquals(0, tracker.settled(null, null))
        assertEquals(1, tracker.settled(1, null))
        assertEquals(0, tracker.settled(null, null))
    }

    @Test fun `a fast fling counts every reel passed`() {
        tracker.shown(0)
        tracker.settled(1, 1f)
        assertEquals(3, tracker.settled(4, 3f))
    }

    @Test fun `opening reels in the middle of a list counts one at a time`() {
        tracker.shown(0)
        assertEquals(1, tracker.settled(8, 1f))
        assertEquals(1, tracker.settled(9, 1f))
    }

    @Test fun `a refreshed list starts counting again`() {
        tracker.shown(0)
        for (page in 1..5) tracker.settled(page, 1f)
        assertEquals(1, tracker.settled(0, null))
        assertEquals(1, tracker.settled(1, 1f))
    }

    @Test fun `a short break does not count the same reel twice`() {
        tracker.shown(0)
        tracker.settled(1, 1f)
        tracker.hidden(1_000)
        assertEquals(0, tracker.shown(30_000))
        tracker.hidden(31_000)
        assertEquals(1, tracker.shown(10 * 60_000))
    }

    @Test fun `reels that flicker while they open are counted once`() {
        assertEquals(1, tracker.shown(0))
        tracker.hidden(300)
        assertEquals(0, tracker.shown(600))
        assertEquals(1, tracker.settled(1, 1f))
    }

    @Test fun `a pager that reports the old page mid swipe counts one reel`() {
        tracker.shown(0)
        assertEquals(0, tracker.settled(0, 0.73f))
        assertEquals(1, tracker.settled(1, 0.27f))
        tracker.hidden(1_000)
        assertEquals(1, tracker.shown(10 * 60_000))
        assertEquals(0, tracker.settled(7, 0.73f))
        assertEquals(1, tracker.settled(8, 0.27f))
    }
}
