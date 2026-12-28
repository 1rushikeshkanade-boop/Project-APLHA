package app.paperlight.today

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

class ReminderTimesTest {
    private val reminders = listOf("10:00", "12:00", "21:00").map { Reminder(LocalTime.parse(it), it, "") }
    private val today = LocalDate.parse("2026-12-29")

    private fun at(time: String, day: LocalDate = today) =
        day.atTime(LocalTime.parse(time)).atZone(ZoneId.of("Asia/Kolkata"))

    @Test fun `the next one today`() = assertEquals(at("12:00"), nextReminder(reminders, at("10:01"), null))

    @Test fun `one due right now is not set twice`() =
        assertEquals(at("12:00"), nextReminder(reminders, at("10:00"), null))

    @Test fun `after the last one comes tomorrow's first`() =
        assertEquals(at("10:00", today.plusDays(1)), nextReminder(reminders, at("22:00"), null))

    @Test fun `reaching the goal skips to tomorrow`() =
        assertEquals(at("10:00", today.plusDays(1)), nextReminder(reminders, at("10:01"), today))

    @Test fun `yesterday's goal does not silence today`() =
        assertEquals(at("10:00"), nextReminder(reminders, at("08:00"), today.minusDays(1)))

    @Test fun `no reminders, nothing due`() = assertNull(nextReminder(emptyList(), at("08:00"), null))

    @Test fun `a late alarm shows only the latest one passed`() {
        assertEquals("10:00", reminderToShow(reminders, at("10:00"), at("10:20"), null)?.title)
        assertEquals("12:00", reminderToShow(reminders, at("10:00"), at("12:30"), null)?.title)
    }

    @Test fun `nothing is shown after the goal is reached or before the time`() {
        assertNull(reminderToShow(reminders, at("10:00"), at("10:20"), today))
        assertNull(reminderToShow(reminders, at("12:00"), at("10:20"), null))
    }
}
