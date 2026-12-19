package expo.modules.morningalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri

/** One durable retry per original occurrence; independent of recurring alarms. */
object AlarmSnooze {
  private const val REQUEST = 6121
  private fun prefs(c: Context, id: String) = c.createDeviceProtectedStorageContext().getSharedPreferences(if (id == AlarmConfig.ID) "alarm-snooze-v1" else "alarm-snooze-$id", Context.MODE_PRIVATE)
  fun available(c: Context): Boolean {
    val id = AlarmStore.activeId(c)
    return SnoozePolicy.available(AlarmStore.isRinging(c), AlarmStore.isTest(c), AlarmStore.scheduledAt(c), prefs(c, id).getLong("occurrence", -1))
  }

  fun pendingAt(c: Context, id: String): Long {
    val p = prefs(c, id)
    return if (p.getString("phase", null) == "pending") p.getLong("at", 0) else 0L
  }

  fun pendingAt(c: Context): Long {
    val ids = AlarmStore.all(c).map { it.id }.toMutableSet()
    ids.add(AlarmConfig.ID)
    return ids.map { pendingAt(c, it) }.filter { it > 0L }.minOrNull() ?: 0L
  }

  private fun intent(c: Context, id: String) =
    Intent(c, AlarmReceiver::class.java).setAction("morningalarm.SNOOZE").apply {
      if (id != AlarmConfig.ID) data = Uri.parse("geeta://alarm-snooze/$id")
    }

  private fun schedule(c: Context, id: String, occurrence: Long, revision: Long, at: Long) {
    val delivery = intent(c, id).putExtra("snooze", true).putExtra(AlarmScheduler.EXTRA_ID, id)
      .putExtra(AlarmScheduler.EXTRA_SCHEDULED_AT, occurrence).putExtra(AlarmScheduler.EXTRA_REVISION, revision)
    val operation = PendingIntent.getBroadcast(c, REQUEST, delivery, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val show = PendingIntent.getActivity(c, 6122, c.packageManager.getLaunchIntentForPackage(c.packageName) ?: Intent(c, AlarmActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    c.getSystemService(AlarmManager::class.java).setAlarmClock(AlarmManager.AlarmClockInfo(at, show), operation)
  }
  fun request(c: Context, id: String): Long = synchronized(AlarmScheduler) {
    require(AlarmPresentation.state(c)["sessionId"] == id && AlarmPresentation.state(c)["stage"] == "wake" && available(c)) { "Snooze unavailable" }
    require(AlarmCapabilities.ready(c)) { "Required alarm access missing" }
    val config = AlarmStore.active(c) ?: error("Alarm unavailable")
    val occurrence = AlarmStore.scheduledAt(c)
    check(AlarmService.canPauseForSnooze(occurrence)) { "Alarm service unavailable" }
    val at = System.currentTimeMillis() + 5 * 60_000L
    SnoozePolicy.commit(
      schedule = { schedule(c, config.id, occurrence, config.revision, at) },
      persist = { check(prefs(c, config.id).edit().putLong("occurrence", occurrence).putLong("revision", config.revision).putLong("at", at).putString("phase", "pending").commit()) },
      release = { AlarmPresentation.end(c, "snoozed", id) },
      rollback = { cancel(c, config.id) },
      stop = { AlarmService.pauseForSnooze(c, occurrence) },
    )
    AlarmActivity.finishVisible()
    runCatching { RitualWidgets.alarmChanged(c) }
    return at
  }
  fun isPending(c: Context, id: String, occurrence: Long, revision: Long): Boolean {
    val p = prefs(c, id)
    return pendingAt(c, id) > 0 && p.getLong("occurrence", -1) == occurrence && p.getLong("revision", -1) == revision
  }

  fun accepts(c: Context, occurrence: Long, revision: Long, id: String = AlarmConfig.ID): Boolean {
    val p = prefs(c, id)
    return SnoozePolicy.accepts(occurrence, revision, p.getLong("occurrence", -1), p.getLong("revision", -1), pendingAt(c, id), System.currentTimeMillis())
  }

  fun delivered(c: Context, id: String = AlarmConfig.ID) {
    check(prefs(c, id).edit().putString("phase", "delivered").commit())
    runCatching { RitualWidgets.alarmChanged(c) }
  }

  fun restore(c: Context, force: Boolean = false) = synchronized(AlarmScheduler) {
    for (config in AlarmStore.all(c)) {
      val p = prefs(c, config.id)
      val at = pendingAt(c, config.id)
      if (at == 0L) continue
      if (!config.enabled || config.revision != p.getLong("revision", -1)) {
        cancel(c, config.id)
        continue
      }
      val occurrence = p.getLong("occurrence", 0)
      val alreadyQueued = AlarmQueue.containsSnooze(c, config.id, occurrence)
      val exists = PendingIntent.getBroadcast(c, REQUEST, intent(c, config.id), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE) != null
      if (!alreadyQueued && (force || !exists) && AlarmCapabilities.ready(c)) schedule(c, config.id, occurrence, config.revision, maxOf(at, System.currentTimeMillis() + 1000))
    }
  }

  fun cancel(c: Context, id: String = AlarmConfig.ID) {
    val operation = PendingIntent.getBroadcast(c, REQUEST, intent(c, id), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
    operation?.let { c.getSystemService(AlarmManager::class.java).cancel(it); it.cancel() }
    val occurrence = prefs(c, id).getLong("occurrence", 0L)
    check(prefs(c, id).edit().clear().commit())
    if (occurrence > 0L && !(AlarmStore.isRinging(c) && AlarmStore.activeId(c) == id)) {
      runCatching { AlarmCycles.releaseSession(c, occurrence, id) }
    }
  }
}
