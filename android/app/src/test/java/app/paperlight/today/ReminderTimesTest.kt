package app.paperlight.today

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

class ReminderTimesTest {
    private val today = LocalDate.parse("2026-12-29") // A Tuesday.
    private val water = listOf("10:00", "12:00", "21:00").map { reminder(it) }

    private fun reminder(time: String, tag: String = "water") = Reminder(LocalTime.parse(time), time, "", tag = tag)
    private fun at(time: String, day: LocalDate = today) =
        day.atTime(LocalTime.parse(time)).atZone(ZoneId.of("Asia/Kolkata"))
    private fun titles(reminders: List<Reminder>, due: String, now: String) =
        remindersToShow(reminders, at(due), at(now)).map { it.title }

    @Test fun `the next one today`() = assertEquals(at("12:00"), nextReminder(water, at("10:01")))

    @Test fun `one due right now is not set twice`() = assertEquals(at("12:00"), nextReminder(water, at("10:00")))

    @Test fun `after the last one comes tomorrow's first`() =
        assertEquals(at("10:00", today.plusDays(1)), nextReminder(water, at("22:00")))

    @Test fun `a finished task is quiet until tomorrow, others are not`() {
        val done = water.map { it.copy(doneDay = today) }
        assertEquals(at("10:00", today.plusDays(1)), nextReminder(done, at("08:00")))
        assertEquals(at("18:00"), nextReminder(done + reminder("18:00", "gym"), at("08:00")))
        assertEquals(at("10:00"), nextReminder(water.map { it.copy(doneDay = today.minusDays(1)) }, at("08:00")))
    }

    @Test fun `only on its days`() {
        val gym = reminder("18:00", "gym").copy(days = setOf(DayOfWeek.TUESDAY))
        assertEquals(at("18:00"), nextReminder(listOf(gym), at("08:00")))
        assertEquals(at("18:00", today.plusDays(7)), nextReminder(listOf(gym), at("19:00")))
        assertEquals(at("18:00", today.plusDays(7)), nextReminder(listOf(gym.copy(doneDay = today)), at("08:00")))
        assertEquals(at("18:00", today.plusDays(2)),
            nextReminder(listOf(gym.copy(days = setOf(DayOfWeek.THURSDAY))), at("08:00")))
    }

    @Test fun `no reminders or no days, nothing due`() {
        assertNull(nextReminder(emptyList(), at("08:00")))
        assertNull(nextReminder(water.map { it.copy(days = emptySet()) }, at("08:00")))
    }

    @Test fun `a late alarm shows only the latest one of each task`() {
        assertEquals(listOf("10:00"), titles(water, "10:00", "10:20"))
        assertEquals(listOf("12:00", "11:00"), titles(water + reminder("11:00", "gym"), "10:00", "12:30"))
    }

    @Test fun `nothing is shown before its time or once done`() {
        assertEquals(emptyList<String>(), titles(water, "12:00", "10:20"))
        assertEquals(emptyList<String>(), titles(water.map { it.copy(doneDay = today) }, "10:00", "10:20"))
    }

    @Test fun `one with a date comes on that day only, however far away`() {
        val note = reminder("16:40", "note").copy(date = today.plusDays(40))
        assertEquals(at("16:40", today.plusDays(40)), nextReminder(listOf(note), at("08:00")))
        assertEquals(at("21:00"), nextReminder(water + note, at("13:00")))
        assertNull(nextReminder(listOf(note.copy(date = today.minusDays(1))), at("08:00")))
        assertNull(nextReminder(listOf(note.copy(date = today)), at("16:40")))
        assertEquals(emptyList<String>(), titles(listOf(note), "16:40", "16:45"))
        assertEquals(emptyList<String>(), titles(listOf(note.copy(date = today.minusDays(3))), "16:40", "16:45"))
        assertEquals(listOf("16:40"), titles(listOf(note.copy(date = today)), "16:40", "16:45"))
    }

    @Test fun `an alarm from before midnight may come after it`() {
        val shown = remindersToShow(listOf(reminder("23:55")), at("23:55"), at("00:05", today.plusDays(1)))
        assertEquals(listOf("23:55"), shown.map { it.title })
    }
}
