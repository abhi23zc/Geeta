package expo.modules.morningalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.net.Uri
import java.time.DayOfWeek
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime

object AlarmScheduler {
  const val EXTRA_ID = "alarm_id"
  const val EXTRA_REVISION = "revision"
  const val EXTRA_SCHEDULED_AT = "scheduled_at"
  private const val REQUEST_ALARM = 6101
  private const val REQUEST_SHOW = 6102

  fun nextOccurrence(config: AlarmConfig, now: Instant, zone: ZoneId = ZoneId.systemDefault()): Instant? {
    if (!config.enabled || config.weekdays.isEmpty()) return null
    val localNow = now.atZone(zone)
    for (offset in 0..7) {
      val date = localNow.toLocalDate().plusDays(offset.toLong())
      if (dayId(date.dayOfWeek) !in config.weekdays) continue
      val candidate = ZonedDateTime.of(date, java.time.LocalTime.of(config.hour, config.minute), zone)
      if (candidate.toInstant().isAfter(now)) return candidate.toInstant()
    }
    return null
  }

  private fun prefs(context: Context, id: String) = context.createDeviceProtectedStorageContext()
    .getSharedPreferences(if (id == AlarmConfig.ID) "morning-alarm-schedule-v1" else "alarm-schedule-$id", Context.MODE_PRIVATE)

  @Synchronized fun status(context: Context, id: String = AlarmConfig.ID): Map<String, Any?> {
    val p = prefs(context, id)
    return mapOf("scheduleStatus" to p.getString("status", "unknown"),
      "scheduledAt" to p.getLong("at", 0L).toDouble(), "revision" to p.getLong("revision", -1L),
      "scheduleError" to p.getString("error", null))
  }

  @Synchronized fun confirmedWidgetTime(context: Context, config: AlarmConfig): Long? {
    val p = prefs(context, config.id)
    if (p.getString("status", null) != "scheduled" || p.getLong("revision", -1L) != config.revision) return null
    val operation = PendingIntent.getBroadcast(context, REQUEST_ALARM, operationIntent(context, config.id),
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
    return if (operation == null) null else p.getLong("at", 0L).takeIf { it > 0L }
  }

  @Synchronized fun scheduleNext(context: Context, config: AlarmConfig, force: Boolean = false, consumedAt: Long? = null): Long? {
    val at = nextOccurrence(config, Instant.now())?.toEpochMilli()
    if (!config.enabled || at == null) { cancel(context, id = config.id); return null }
    if (!AlarmCapabilities.ready(context)) { cancel(context, "needs-access", config.id); return null }
    val p = prefs(context, config.id)
    val operation = PendingIntent.getBroadcast(context, REQUEST_ALARM, operationIntent(context, config.id), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
    val previousAt = p.getLong("at", 0L)
    val now = System.currentTimeMillis()
    if (!force && consumedAt == null && operation != null && accepts(context, config, previousAt) &&
      previousAt in (now - 120_000L)..now) return previousAt
    if (AlarmPolicy.reuseSchedule(force, operation != null, p.getString("status", null), p.getLong("revision", -1L), config.revision, p.getLong("at", 0L), at)) return at
    cancel(context, "unknown", config.id)
    try {
      scheduleAt(context, config, at)
      check(p.edit().putString("status", "scheduled").putLong("at", at)
        .putLong("revision", config.revision).putLong("updatedAt", System.currentTimeMillis()).remove("error").commit())
      runCatching { RitualWidgets.alarmChanged(context) }
      return at
    } catch (error: Exception) {
      cancel(context, "failed", config.id)
      p.edit().putString("error", error.javaClass.simpleName).commit()
      AlarmLog.event("schedule_failed", error.javaClass.simpleName)
      return null
    }
  }

  private fun scheduleAt(context: Context, config: AlarmConfig, at: Long, test: Boolean = false) {
    val manager = context.getSystemService(AlarmManager::class.java)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) {
      throw SecurityException("Exact alarm access is required")
    }
    val operation = PendingIntent.getBroadcast(
      context,
      if (test) 6111 else REQUEST_ALARM,
      operationIntent(context, config.id)
        .putExtra("test", test)
        .putExtra(EXTRA_REVISION, config.revision)
        .putExtra(EXTRA_SCHEDULED_AT, at),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val show = PendingIntent.getActivity(
      context,
      if (test) 6112 else REQUEST_SHOW,
      (context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent(context, AlarmActivity::class.java))
        .setAction(Intent.ACTION_VIEW).setData(Uri.parse("geeta:///alarm/list")),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    AlarmLog.initialize(context)
    manager.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), operation)
    AlarmLog.event("scheduled", "at=$at test=$test")
  }

  @Synchronized fun scheduleTest(context: Context): Long {
    require(AlarmCapabilities.ready(context)) { "Required alarm access missing" }
    val at = System.currentTimeMillis() + 30_000L
    scheduleAt(context, AlarmConfig(hour = 0, minute = 0, weekdays = emptySet(), enabled = true, gradualVolume = false, vibration = true, revision = 0), at, test = true)
    return at
  }

  @Synchronized fun cancel(context: Context, status: String = "disabled", id: String = AlarmConfig.ID) {
    val operation = PendingIntent.getBroadcast(
      context,
      REQUEST_ALARM,
      operationIntent(context, id),
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
    )
    if (operation != null) {
      context.getSystemService(AlarmManager::class.java).cancel(operation)
      operation.cancel()
    }
    check(prefs(context, id).edit().putString("status", status).remove("at").remove("revision")
      .remove("error").putLong("updatedAt", System.currentTimeMillis()).commit())
    if (status != "unknown") runCatching { RitualWidgets.alarmChanged(context) }
  }

  private fun operationIntent(context: Context, id: String) =
    Intent(context, AlarmReceiver::class.java).putExtra(EXTRA_ID, id).apply {
      // Retain the legacy identity for the migrated alarm.
      if (id != AlarmConfig.ID) data = Uri.parse("geeta://alarm-clock/$id")
    }

  fun accepts(context: Context, config: AlarmConfig, at: Long): Boolean {
    val p = prefs(context, config.id)
    return at > 0 && p.getLong("at", 0L) == at && p.getLong("revision", -1L) == config.revision
  }

  fun upcoming(context: Context) = AlarmStore.all(context).mapNotNull { config ->
    if (!config.enabled) return@mapNotNull null
    val at = listOfNotNull(confirmedWidgetTime(context, config), AlarmSnooze.pendingAt(context, config.id))
      .filter { it > System.currentTimeMillis() }.minOrNull() ?: return@mapNotNull null
    config to at
  }.minWithOrNull(compareBy({ it.second }, { it.first.id }))

  fun canScheduleExact(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    return context.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()
  }

  private fun dayId(day: DayOfWeek) = when (day) {
    DayOfWeek.MONDAY -> "mon"
    DayOfWeek.TUESDAY -> "tue"
    DayOfWeek.WEDNESDAY -> "wed"
    DayOfWeek.THURSDAY -> "thu"
    DayOfWeek.FRIDAY -> "fri"
    DayOfWeek.SATURDAY -> "sat"
    DayOfWeek.SUNDAY -> "sun"
  }
}
