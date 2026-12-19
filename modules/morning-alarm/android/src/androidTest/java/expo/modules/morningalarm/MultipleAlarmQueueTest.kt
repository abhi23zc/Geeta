package expo.modules.morningalarm

import android.content.Context
import android.content.ContextWrapper
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import java.util.UUID

class MultipleAlarmQueueTest {
  @Test fun legacyAlarmSurvivesAddingAndRemovingAnIndependentAlarm() {
    withIsolatedPreferences { context ->
      val legacy = context.getSharedPreferences("morning_ritual_alarm", Context.MODE_PRIVATE)
      assertTrue(legacy.edit().putBoolean("configured", true).putBoolean("enabled", true)
        .putStringSet("weekdays", setOf("mon")).putInt("hour", 7).putLong("revision", 4).commit())
      val existing = requireNotNull(AlarmStore.get(context))
      val second = AlarmStore.put(context, existing.copy(id = "backup", hour = 8))
      assertEquals(existing, AlarmStore.get(context))
      assertEquals(second, AlarmStore.get(context, "backup"))
      AlarmStore.remove(context, "backup")
      assertEquals(listOf(existing), AlarmStore.all(context))
      AlarmStore.remove(context, existing.id)
      assertTrue(AlarmStore.all(context).isEmpty())
    }
  }

  @Test fun simultaneousOccurrencesHaveDistinctSessionsAndEditsOnlyInvalidateTheirOwnQueueEntry() {
    withIsolatedPreferences { context ->
      val base = AlarmConfig(hour = 7, minute = 0, weekdays = setOf("mon"), enabled = true,
        gradualVolume = true, vibration = true, revision = 0)
      val first = AlarmStore.put(context, base.copy(id = "a"))
      val second = AlarmStore.put(context, base.copy(id = "b"))
      val at = 123_456L
      for (alarm in listOf(second, first)) AlarmQueue.put(context, AlarmQueue.Due(alarm.id, alarm.revision, at, at, false))
      assertEquals("a", AlarmQueue.next(context)?.id)
      assertNotEquals(AlarmPresentation.occurrenceId(first.id, at, false), AlarmPresentation.occurrenceId(second.id, at, false))
      AlarmStore.put(context, first.copy(minute = 15))
      assertEquals("b", AlarmQueue.next(context)?.id)
      AlarmStore.remove(context, second.id)
      assertNull(AlarmQueue.next(context))
    }
  }

  private fun withIsolatedPreferences(block: (Context) -> Unit) {
    val base = InstrumentationRegistry.getInstrumentation().targetContext.createDeviceProtectedStorageContext()
    val prefix = "multi-alarm-test-${UUID.randomUUID()}-"
    val names = mutableSetOf<String>()
    val context = object : ContextWrapper(base) {
      override fun createDeviceProtectedStorageContext(): Context = this
      override fun getSharedPreferences(name: String, mode: Int) =
        base.getSharedPreferences((prefix + name).also { names.add(it) }, mode)
    }
    try { block(context) } finally { names.forEach { base.deleteSharedPreferences(it) } }
  }
}
