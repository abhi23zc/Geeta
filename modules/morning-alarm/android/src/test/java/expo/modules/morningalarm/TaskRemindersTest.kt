package expo.modules.morningalarm

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

class TaskRemindersTest {
  private val zone = ZoneId.of("Asia/Kolkata")
  private val today = LocalDate.of(2026, 12, 12)
  private val morning = today.atTime(8, 0).atZone(zone)
  private val reminder = TaskReminders.Task("task", "Daily task", 19 * 60, today, emptySet())

  @Test fun completedTodayStillSchedulesTomorrow() {
    val completed = reminder.copy(completions = setOf(today))
    assertEquals(today.plusDays(1).atTime(19, 0).atZone(zone).toInstant().toEpochMilli(), completed.next(morning))
  }

  @Test fun reopenedBeforeTimeRestoresToday() {
    assertEquals(today.atTime(19, 0).atZone(zone).toInstant().toEpochMilli(), reminder.next(morning))
  }

  @Test fun changingTimeZoneKeepsLocalReminderTime() {
    val relocated = morning.withZoneSameLocal(ZoneId.of("Europe/Berlin"))
    assertEquals(ZonedDateTime.of(today, java.time.LocalTime.of(19, 0), relocated.zone).toInstant().toEpochMilli(), reminder.next(relocated))
  }
}
