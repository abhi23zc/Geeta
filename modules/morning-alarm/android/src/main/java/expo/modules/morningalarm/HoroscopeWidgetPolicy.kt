package expo.modules.morningalarm

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

internal object HoroscopeWidgetPolicy {
  private val forecastZone = ZoneId.of("Asia/Kolkata")

  fun today(now: Instant = Instant.now()): LocalDate = now.atZone(forecastZone).toLocalDate()

  fun date(value: String): LocalDate? {
    if (value.length != 10) return null
    return runCatching { LocalDate.parse(value) }.getOrNull()
  }

  fun canDisplay(savedSign: String, readingSign: String, date: LocalDate, today: LocalDate): Boolean =
    savedSign.isNotEmpty() && savedSign == readingSign && !date.isAfter(today)

  fun needsFetch(date: LocalDate?, today: LocalDate, hasTranslation: Boolean, proxyConfigured: Boolean): Boolean =
    date != today || (proxyConfigured && !hasTranslation)
}
