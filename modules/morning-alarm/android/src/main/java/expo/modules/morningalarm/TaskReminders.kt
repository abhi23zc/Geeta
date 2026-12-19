package expo.modules.morningalarm

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.AlarmManagerCompat
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

internal object TaskReminders {
  const val TAP = "expo.modules.morningalarm.TASK_REMINDER_TAP"
  private const val FIRE = "expo.modules.morningalarm.TASK_REMINDERS"
  private const val SCHEDULED_AT = "scheduled_at"
  private const val CHANNEL = "personal-tasks-v5"

  internal data class Task(
    val id: String,
    val title: String,
    val minutes: Int,
    val start: LocalDate?,
    val completions: Set<LocalDate>
  ) {
    fun at(date: LocalDate, zone: ZoneId): Long? =
      if (date in completions || start?.isAfter(date) == true) null
      else date.atTime(minutes / 60, minutes % 60).atZone(zone).toInstant().toEpochMilli()

    fun next(now: ZonedDateTime): Long {
      var date = now.toLocalDate()
      if (start?.isAfter(date) == true) date = start
      val after = now.toInstant().toEpochMilli()
      while (true) {
        val candidate = at(date, now.zone)
        if (candidate != null && candidate > after) return candidate
        date = date.plusDays(1)
      }
    }
  }

  private data class Snapshot(val tasks: List<Task>, val body: String)

  private fun parse(raw: String): Snapshot {
    val json = JSONObject(raw)
    require(json.getInt("version") == 1)
    val rows = json.getJSONArray("tasks")
    val tasks = (0 until rows.length()).map { index ->
      val row = rows.getJSONObject(index)
      val dates = row.getJSONArray("completedDates")
      Task(
        row.getString("id"),
        row.getString("title"),
        row.getInt("minutes").also { require(it in 0..1439) },
        row.optString("startDate").takeIf { it.isNotBlank() }?.let(LocalDate::parse),
        (0 until dates.length()).map { LocalDate.parse(dates.getString(it)) }.toSet()
      )
    }
    return Snapshot(tasks, json.getString("body"))
  }

  private fun prefs(context: Context) = context.getSharedPreferences("daily-task-reminders-v1", Context.MODE_PRIVATE)

  private fun operation(context: Context, at: Long, flags: Int): PendingIntent? =
    PendingIntent.getBroadcast(context, 0, Intent(context, TaskReminderReceiver::class.java)
      .setAction(FIRE).putExtra(SCHEDULED_AT, at), PendingIntent.FLAG_IMMUTABLE or flags)

  @Synchronized
  fun update(context: Context, raw: String) {
    val snapshot = parse(raw)
    val storage = prefs(context)
    if (storage.getString("snapshot", null) != raw) {
      check(storage.edit().putString("snapshot", raw).commit())
    }
    schedule(context, snapshot, preserveDue = true)
  }

  @Synchronized
  fun receive(context: Context, intent: Intent) {
    val storage = prefs(context)
    val snapshot = storage.getString("snapshot", null)?.let { runCatching { parse(it) }.getOrNull() } ?: return
    if (intent.action != FIRE) {
      schedule(context, snapshot, preserveDue = false)
      return
    }
    val at = intent.getLongExtra(SCHEDULED_AT, 0)
    if (at <= 0 || at != storage.getLong(SCHEDULED_AT, 0)) return

    val zone = ZoneId.systemDefault()
    val now = ZonedDateTime.now(zone)
    val day = now.toLocalDate()
    if (Instant.ofEpochMilli(at).atZone(zone).toLocalDate() == day && at <= now.toInstant().toEpochMilli()) {
      snapshot.tasks.filter { it.at(day, zone) == at }.forEach { task ->
        runCatching { present(context, task, snapshot.body, day) }
      }
    }
    schedule(context, snapshot, preserveDue = false)
  }

  private fun schedule(context: Context, snapshot: Snapshot, preserveDue: Boolean) {
    val storage = prefs(context)
    val manager = context.getSystemService(AlarmManager::class.java)
    val now = ZonedDateTime.now()
    val previous = storage.getLong(SCHEDULED_AT, 0)
    val dueToday = preserveDue && previous > 0 && previous <= now.toInstant().toEpochMilli() &&
      snapshot.tasks.any { it.at(now.toLocalDate(), now.zone) == previous } &&
      operation(context, previous, PendingIntent.FLAG_NO_CREATE) != null
    if (dueToday) return

    val next = snapshot.tasks.minOfOrNull { it.next(now) }
    if (next == null) {
      operation(context, 0, PendingIntent.FLAG_NO_CREATE)?.let { manager.cancel(it); it.cancel() }
      check(storage.edit().remove(SCHEDULED_AT).commit())
      return
    }
    if (preserveDue && next == previous && operation(context, next, PendingIntent.FLAG_NO_CREATE) != null) return
    val pending = requireNotNull(operation(context, next, PendingIntent.FLAG_UPDATE_CURRENT))
    check(storage.edit().putLong(SCHEDULED_AT, next).commit())
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms()) {
      try {
        AlarmManagerCompat.setExactAndAllowWhileIdle(manager, AlarmManager.RTC_WAKEUP, next, pending)
        return
      } catch (_: SecurityException) { /* Exact alarm access changed while scheduling. */ }
    }
    AlarmManagerCompat.setAndAllowWhileIdle(manager, AlarmManager.RTC_WAKEUP, next, pending)
  }

  private fun present(context: Context, task: Task, body: String, day: LocalDate) {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
    val tapId = Uri.Builder().scheme("aarambh-task").authority("reminder")
      .appendPath(task.id).appendPath(day.toString()).build().toString()
    intent.putExtra(TAP, tapId).setAction(tapId)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val pending = PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val notification = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.ic_alarm_notification)
      .setContentTitle(task.title)
      .setContentText(body)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setSound(Uri.parse("android.resource://${context.packageName}/raw/task_flute"))
      .setVibrate(longArrayOf(0, 2000))
      .setContentIntent(pending)
      .setAutoCancel(true)
      .build()
    manager.notify(tapId, 1, notification)
  }
}

class TaskReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    runCatching { TaskReminders.receive(context, intent) }
      .onFailure { android.util.Log.w("TaskReminders", "Could not restore the task reminder schedule", it) }
  }
}
