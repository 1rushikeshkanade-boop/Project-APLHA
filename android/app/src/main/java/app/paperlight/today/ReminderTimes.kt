package app.paperlight.today

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

/** One reminder, as the Today page describes it. It is skipped on [doneDay], when its task is done already. */
data class Reminder(
    val time: LocalTime,
    val title: String,
    val text: String,
    val days: Set<DayOfWeek> = DayOfWeek.entries.toSet(),
    val doneDay: LocalDate? = null,
    /** What it is about. A new reminder replaces the last one with the same tag. */
    val tag: String = "",
) {
    fun on(day: LocalDate, like: ZonedDateTime): ZonedDateTime? =
        if (day.dayOfWeek in days && day != doneDay) day.atTime(time).atZone(like.zone) else null
}

/** The next time any of these is due, strictly after [now]. */
fun nextReminder(reminders: List<Reminder>, now: ZonedDateTime): ZonedDateTime? =
    (0L..7L).asSequence() // Today again next week, for a weekly reminder whose time has passed.
        .flatMap { ahead -> reminders.mapNotNull { it.on(now.toLocalDate().plusDays(ahead), now) } }
        .filter { it.isAfter(now) }
        .minOrNull()

/** What to show at [now], for an alarm set for [due]. Android may be late, so this is the latest one of each tag. */
fun remindersToShow(reminders: List<Reminder>, due: ZonedDateTime, now: ZonedDateTime): List<Reminder> {
    val today = now.toLocalDate()
    return listOf(today.minusDays(1), today) // An alarm set just before midnight may come after it.
        .flatMap { day -> reminders.mapNotNull { reminder -> reminder.on(day, now)?.let { it to reminder } } }
        .filter { (at, _) -> !at.isBefore(due) && !at.isAfter(now) }
        .groupBy { (_, reminder) -> reminder.tag }
        .map { (_, passed) -> passed.maxBy { (at, _) -> at }.second }
}
