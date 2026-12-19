package expo.modules.morningalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import org.json.JSONObject

/** Durable handoff from exact alarm broadcasts to the single wake/ritual session. */
internal object AlarmQueue {
  const val DRAIN = "expo.modules.morningalarm.DRAIN"
  data class Due(val id: String, val revision: Long, val at: Long, val deliveredAt: Long, val snooze: Boolean)

  private fun prefs(context: Context) = context.createDeviceProtectedStorageContext()
    .getSharedPreferences("morning-alarm-queue", Context.MODE_PRIVATE)

  fun put(context: Context, due: Due) {
    val previous = read(context, due.id)
    if (previous != null && previous.deliveredAt > due.deliveredAt) return
    val raw = JSONObject().put("revision", due.revision).put("at", due.at)
      .put("deliveredAt", due.deliveredAt).put("snooze", due.snooze)
    check(prefs(context).edit().putString(due.id, raw.toString()).commit())
  }

  private fun read(context: Context, id: String): Due? {
    val raw = prefs(context).getString(id, null) ?: return null
    val value = JSONObject(raw)
    return Due(id, value.getLong("revision"), value.getLong("at"), value.getLong("deliveredAt"), value.getBoolean("snooze"))
  }

  fun recover(context: Context, id: String, at: Long) = read(context, id)?.takeIf { it.at == at }

  fun containsSnooze(context: Context, id: String, at: Long) = read(context, id)?.let { it.snooze && it.at == at } == true

  fun remove(context: Context, id: String) {
    check(prefs(context).edit().remove(id).commit())
  }

  fun next(context: Context): Due? = prefs(context).all.keys.mapNotNull { id ->
    read(context, id)?.takeIf { due ->
      val config = AlarmStore.get(context, id)
      config?.enabled == true && config.revision == due.revision &&
        (!due.snooze || AlarmSnooze.isPending(context, id, due.at, due.revision))
    }
  }.minWithOrNull(compareBy({ it.deliveredAt }, { it.id }))

  fun busy(context: Context): Boolean = AlarmStore.isRinging(context) ||
    AlarmPresentation.state(context)["active"] == true

  fun arm(context: Context) = synchronized(AlarmScheduler) {
    if (busy(context) || next(context) == null || !AlarmCapabilities.ready(context)) return@synchronized
    val intent = Intent(context, AlarmReceiver::class.java).setAction(DRAIN)
    val operation = PendingIntent.getBroadcast(context, 6131, intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val showIntent = (context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent(context, AlarmActivity::class.java))
      .setAction(Intent.ACTION_VIEW).setData(Uri.parse("geeta:///alarm/list"))
    val show = PendingIntent.getActivity(context, 6132, showIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val manager = context.getSystemService(AlarmManager::class.java)
    runCatching {
      manager.setAlarmClock(AlarmManager.AlarmClockInfo(System.currentTimeMillis() + 1000, show), operation)
    }.onFailure { AlarmLog.event("queued_alarm_schedule_failed", it.javaClass.simpleName) }
  }
}
