package expo.modules.morningalarm

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object AlarmStore {
  private const val PREFS = "morning_ritual_alarm"
  private const val KEY_CONFIGURED = "configured"
  private const val KEY_RINGING = "ringing"
  private const val KEY_TRIGGERED_AT = "triggered_at"
  private const val KEY_SCHEDULED_AT = "scheduled_at"

  private fun prefs(context: Context) =
    context.createDeviceProtectedStorageContext()
      .getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun all(context: Context): List<AlarmConfig> {
    val raw = prefs(context).getString("alarms", null)
    if (raw == null) return listOfNotNull(legacy(context))
    val entries = JSONArray(raw)
    return (0 until entries.length()).map { index ->
      val entry = entries.getJSONObject(index)
      val days = entry.getJSONArray("weekdays")
      AlarmConfig(
        id = entry.getString("id"),
        hour = entry.getInt("hour"),
        minute = entry.getInt("minute"),
        weekdays = (0 until days.length()).map(days::getString).toSet(),
        enabled = entry.getBoolean("enabled"),
        toneKind = entry.getString("toneKind"),
        toneKey = entry.optString("toneKey").ifEmpty { null },
        gradualVolume = entry.getBoolean("gradualVolume"),
        vibration = entry.getBoolean("vibration"),
        revision = entry.getLong("revision"),
      )
    }
  }

  fun get(context: Context, id: String = AlarmConfig.ID) = all(context).find { it.id == id }
  fun activeId(context: Context) = prefs(context).getString("activeAlarmId", AlarmConfig.ID) ?: AlarmConfig.ID
  fun active(context: Context) = get(context, activeId(context))

  private fun legacy(context: Context): AlarmConfig? {
    val p = prefs(context)
    if (!p.getBoolean(KEY_CONFIGURED, false)) return null
    return AlarmConfig(
      hour = p.getInt("hour", 6),
      minute = p.getInt("minute", 30),
      weekdays = p.getStringSet("weekdays", emptySet())?.toSet() ?: emptySet(),
      enabled = p.getBoolean("enabled", false),
      toneKind = p.getString("tone_kind", "system") ?: "system",
      toneKey = p.getString("tone_key", null),
      gradualVolume = p.getBoolean("gradual_volume", true),
      vibration = p.getBoolean("vibration", true),
      revision = p.getLong("revision", 0L),
    )
  }

  private fun write(context: Context, alarms: List<AlarmConfig>) {
    val entries = JSONArray()
    alarms.forEach { alarm ->
      entries.put(JSONObject()
        .put("id", alarm.id).put("hour", alarm.hour).put("minute", alarm.minute)
        .put("weekdays", JSONArray(alarm.weekdays.toList())).put("enabled", alarm.enabled)
        .put("toneKind", alarm.toneKind).put("toneKey", alarm.toneKey ?: "")
        .put("gradualVolume", alarm.gradualVolume).put("vibration", alarm.vibration)
        .put("revision", alarm.revision))
    }
    check(prefs(context).edit().putString("alarms", entries.toString()).commit()) { "Could not save alarm settings" }
  }

  fun put(context: Context, config: AlarmConfig): AlarmConfig {
    val alarms = all(context)
    val next = config.copy(revision = (alarms.find { it.id == config.id }?.revision ?: 0L) + 1L)
    write(context, alarms.filterNot { it.id == next.id } + next)
    AlarmSnooze.cancel(context, next.id)
    AlarmQueue.remove(context, next.id)
    return next
  }

  fun remove(context: Context, id: String) {
    write(context, all(context).filterNot { it.id == id })
    AlarmSnooze.cancel(context, id)
    AlarmQueue.remove(context, id)
  }

  fun setEnabled(context: Context, enabled: Boolean): AlarmConfig? {
    val current = get(context) ?: return null
    return put(context, current.copy(enabled = enabled))
  }

  fun setRinging(context: Context, ringing: Boolean, triggeredAt: Long = 0L, scheduledAt: Long = 0L, id: String = activeId(context)) {
    prefs(context).edit()
      .putString("activeAlarmId", id)
      .putBoolean(KEY_RINGING, ringing)
      .putLong(KEY_TRIGGERED_AT, if (ringing) triggeredAt else 0L)
      .putLong(KEY_SCHEDULED_AT, if (ringing) scheduledAt else 0L)
      .apply()
  }

  fun isTest(context: Context) = prefs(context).getBoolean("test", false)
  fun setTest(context: Context, test: Boolean) { prefs(context).edit().putBoolean("test", test).apply() }

  fun isRinging(context: Context) = prefs(context).getBoolean(KEY_RINGING, false)
  fun triggeredAt(context: Context) = prefs(context).getLong(KEY_TRIGGERED_AT, 0L)
  fun scheduledAt(context: Context) = prefs(context).getLong(KEY_SCHEDULED_AT, 0L)
}
