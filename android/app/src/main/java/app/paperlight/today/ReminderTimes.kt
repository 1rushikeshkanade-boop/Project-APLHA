package app.paperlight.today

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

/** One daily reminder, as the Today page describes it. */
data class Reminder(val time: LocalTime, val title: String, val text: String)

/** The next time any of these is due, strictly after [now]. Nothing is due on [doneDay], when the goal is reached. */
fun nextReminder(reminders: List<Reminder>, now: ZonedDateTime, doneDay: LocalDate?): ZonedDateTime? =
    (0L..2L).asSequence()
        .map { now.toLocalDate().plusDays(it) }
        .filter { it != doneDay }
        .flatMap { day -> reminders.map { day.atTime(it.time).atZone(now.zone) } }
        .filter { it.isAfter(now) }
        .minOrNull()

/** The reminder to show at [now], for an alarm set for [due]. Android may be late, so this is the latest one passed. */
fun reminderToShow(
    reminders: List<Reminder>, due: ZonedDateTime, now: ZonedDateTime, doneDay: LocalDate?
): Reminder? {
    val today = now.toLocalDate()
    if (today == doneDay) return null
    return reminders
        .filter { today.atTime(it.time).atZone(now.zone).let { at -> !at.isBefore(due) && !at.isAfter(now) } }
        .maxByOrNull { it.time }
}
