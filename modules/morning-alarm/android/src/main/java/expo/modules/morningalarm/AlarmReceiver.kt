package expo.modules.morningalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    synchronized(AlarmScheduler) {
      AlarmLog.initialize(context)
      AlarmLog.event("receiver_fired")
      if (!AlarmCapabilities.ready(context)) return

      if (intent.action == AlarmQueue.DRAIN) {
        if (!AlarmQueue.busy(context)) AlarmQueue.next(context)?.let { start(context, it) }
        return
      }
      val at = intent.getLongExtra(AlarmScheduler.EXTRA_SCHEDULED_AT, -1L)
      if (at <= 0) return
      if (intent.getBooleanExtra("test", false)) {
        if (!AlarmQueue.busy(context)) launch(context, AlarmService.startIntent(context, at).putExtra("test", true))
        return
      }

      val id = intent.getStringExtra(AlarmScheduler.EXTRA_ID) ?: AlarmConfig.ID
      val config = AlarmStore.get(context, id) ?: return
      val revision = intent.getLongExtra(AlarmScheduler.EXTRA_REVISION, -1L)
      if (!config.enabled || config.revision != revision) return
      val snooze = intent.getBooleanExtra("snooze", false)
      if (snooze) {
        if (!AlarmSnooze.accepts(context, at, revision, id)) return
        if (AlarmQueue.containsSnooze(context, id, at)) return
        AlarmQueue.put(context, AlarmQueue.Due(id, revision, at, AlarmSnooze.pendingAt(context, id), true))
      } else {
        if (!AlarmScheduler.accepts(context, config, at)) return
        // Admit the entire time slot before choosing a wake session. Android can
        // deliver equal-time PendingIntents in either order.
        val due = AlarmStore.all(context).filter { it.enabled && AlarmScheduler.accepts(context, it, at) }
        for (alarm in due) {
          AlarmSnooze.cancel(context, alarm.id)
          AlarmQueue.put(context, AlarmQueue.Due(alarm.id, alarm.revision, at, at, false))
        }
        for (alarm in due) AlarmScheduler.scheduleNext(context, alarm, consumedAt = at)
      }
      if (!AlarmQueue.busy(context)) AlarmQueue.next(context)?.let { start(context, it) }
    }
  }

  private fun start(context: Context, due: AlarmQueue.Due) {
    launch(context, AlarmService.startIntent(context, due.at)
      .putExtra(AlarmScheduler.EXTRA_ID, due.id)
      .putExtra(AlarmScheduler.EXTRA_REVISION, due.revision)
      .putExtra("snooze", due.snooze))
  }

  private fun launch(context: Context, service: Intent) {
    runCatching {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(service)
      else context.startService(service)
    }.onFailure {
      AlarmLog.event("foreground_service_failed", it.javaClass.simpleName)
      AlarmQueue.arm(context)
    }
  }
}
