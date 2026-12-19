package expo.modules.morningalarm

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.LocalDate

class HoroscopeWidgetPolicyTest {
  @Test
  fun forecastDateRollsOverAtMidnightInIndia() {
    val previous = Instant.parse("2026-12-12T18:29:59Z")
    val midnight = Instant.parse("2026-12-12T18:30:00Z")

    assertEquals(LocalDate.of(2026, 12, 12), HoroscopeWidgetPolicy.today(previous))
    assertEquals(LocalDate.of(2026, 12, 13), HoroscopeWidgetPolicy.today(midnight))
    assertNull(HoroscopeWidgetPolicy.date("2026-02-29"))
  }

  @Test
  fun onlyMatchingCurrentOrOlderReadingsCanBeDisplayed() {
    val today = LocalDate.of(2026, 12, 13)
    assertTrue(HoroscopeWidgetPolicy.canDisplay("aries", "aries", today.minusDays(1), today))
    assertFalse(HoroscopeWidgetPolicy.canDisplay("aries", "taurus", today, today))
    assertFalse(HoroscopeWidgetPolicy.canDisplay("aries", "aries", today.plusDays(1), today))
    assertFalse(HoroscopeWidgetPolicy.canDisplay("", "", today, today))
  }

  @Test
  fun freshLocalizedReadingsSkipBackgroundFetch() {
    val today = LocalDate.of(2026, 12, 13)
    assertFalse(HoroscopeWidgetPolicy.needsFetch(today, today, hasTranslation = true, proxyConfigured = true))
    assertTrue(HoroscopeWidgetPolicy.needsFetch(today, today, hasTranslation = false, proxyConfigured = true))
    assertFalse(HoroscopeWidgetPolicy.needsFetch(today, today, hasTranslation = false, proxyConfigured = false))
    assertTrue(HoroscopeWidgetPolicy.needsFetch(today.minusDays(1), today, hasTranslation = true, proxyConfigured = true))
  }
}
