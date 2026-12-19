package expo.modules.morningalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class RescheduleReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    AlarmLog.initialize(context)
    AlarmLog.event("reschedule_receiver", intent.action ?: "unknown")
    synchronized(AlarmScheduler) {
      if (intent.action == Intent.ACTION_LOCKED_BOOT_COMPLETED) {
        AlarmStore.setRinging(context, false)
        AlarmStore.setTest(context, false)
        if (AlarmPresentation.state(context)["active"] == true) AlarmPresentation.end(context, "device-restarted")
      }
      runCatching { AlarmSnooze.restore(context, force = true) }.onFailure { AlarmLog.event("snooze_restore_failed", it.javaClass.simpleName) }
      for (config in AlarmStore.all(context)) runCatching { AlarmScheduler.scheduleNext(context, config, force = true) }
        .onFailure { AlarmLog.event("reschedule_failed", it.javaClass.simpleName) }
      AlarmQueue.arm(context)
    }
  }
}
