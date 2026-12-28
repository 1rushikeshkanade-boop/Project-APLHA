package app.paperlight.limits

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class UsageTallyTest {
    private val tally = UsageTally(start = 1_000)

    @Test fun `adds up separate visits`() {
        tally.opened("insta", "Feed", 2_000)
        tally.closed("insta", "Feed", 5_000)
        tally.opened("insta", "Feed", 10_000)
        tally.closed("insta", "Feed", 11_000)
        assertEquals(4_000, tally.usedMs("insta", 60_000))
        assertFalse(tally.isOpen("insta"))
    }

    @Test fun `counts the visit still going on`() {
        tally.opened("insta", "Feed", 2_000)
        assertTrue(tally.isOpen("insta"))
        assertEquals(3_000, tally.usedMs("insta", 5_000))
    }

    @Test fun `moving between screens of one app is one visit`() {
        tally.opened("insta", "Feed", 2_000)
        tally.closed("insta", "Feed", 3_000)
        tally.opened("insta", "Reels", 3_000)
        tally.closed("insta", "Feed", 3_500) // Android reports the old screen stopping later.
        assertTrue(tally.isOpen("insta"))
        assertEquals(4_000, tally.usedMs("insta", 6_000))
    }

    @Test fun `only time after midnight counts`() {
        tally.opened("insta", "Feed", 200)
        assertEquals(500, tally.usedMs("insta", 1_500))
        tally.closed("insta", "Feed", 2_000)
        assertEquals(1_000, tally.usedMs("insta", 9_000))
        tally.opened("x", "Home", 100)
        tally.closed("x", "Home", 900)
        assertEquals(0, tally.usedMs("x", 9_000))
    }

    @Test fun `time stops when the phone's screen goes off`() {
        tally.opened("insta", "Feed", 2_000)
        tally.allClosed(4_000)
        assertFalse(tally.isOpen("insta"))
        assertEquals(2_000, tally.usedMs("insta", 50_000))
    }

    @Test fun `hearing an event twice changes nothing`() {
        repeat(2) { tally.opened("insta", "Feed", 2_000) }
        repeat(2) { tally.closed("insta", "Feed", 5_000) }
        assertEquals(3_000, tally.usedMs("insta", 9_000))
    }

    @Test fun `apps open side by side both count`() {
        tally.opened("insta", "Feed", 2_000)
        tally.opened("youtube", "Player", 3_000)
        assertEquals(3_000, tally.usedMs("insta", 5_000))
        assertEquals(2_000, tally.usedMs("youtube", 5_000))
    }
}
