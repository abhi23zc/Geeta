package expo.modules.morningalarm

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.concurrent.TimeUnit

class DailyHoroscopeWidget : AppWidgetProvider() {
  override fun onEnabled(context: Context) = HoroscopeWidgets.reconcile(context, immediate = true)

  override fun onDisabled(context: Context) = HoroscopeWidgets.cancel(context)

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    HoroscopeWidgets.render(context, manager, ids)
    HoroscopeWidgets.reconcile(context)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    HoroscopeWidgets.render(context, manager, intArrayOf(id))
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      Intent.ACTION_DATE_CHANGED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED,
      Intent.ACTION_MY_PACKAGE_REPLACED -> {
        HoroscopeWidgets.refresh(context)
        HoroscopeWidgets.reconcile(context, immediate = true)
      }
    }
  }
}

class HoroscopeWidgetWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    HoroscopeWidgets.fetchIfNeeded(applicationContext)
    return Result.success()
  }
}

internal object HoroscopeWidgets {
  private const val PERIODIC = "horoscope-widget-periodic"
  private const val IMMEDIATE = "horoscope-widget-immediate"
  private val network = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
  private val fetchLock = Any()

  private data class Reading(val json: JSONObject, val date: LocalDate) {
    val sign: String get() = json.optString("sign")
    val english: String get() = json.optString("horoscope")
    fun translation(language: String): String = json.optJSONObject("translations")?.optString(language).orEmpty().trim()
    fun hasTranslation(language: String) = language == "en" || translation(language).isNotEmpty()
  }

  private fun prefs(context: Context) = context.getSharedPreferences("horoscope-widget-v1", Context.MODE_PRIVATE)
  private fun config(context: Context) = parse(prefs(context).getString("config", null)) ?: JSONObject()
  private fun parse(raw: String?): JSONObject? = raw?.let { runCatching { JSONObject(it) }.getOrNull() }
  private fun ids(context: Context, manager: AppWidgetManager = AppWidgetManager.getInstance(context)) =
    manager.getAppWidgetIds(ComponentName(context, DailyHoroscopeWidget::class.java))

  private fun read(json: JSONObject?): Reading? {
    if (json == null || !json.optString("period").equals("daily", ignoreCase = true) ||
      json.optString("horoscope").isBlank()) return null
    val date = HoroscopeWidgetPolicy.date(json.optString("date")) ?: return null
    return Reading(json, date)
  }

  private fun storedReading(context: Context, sign: String, today: LocalDate): Reading? =
    read(parse(prefs(context).getString("reading", null)))?.takeIf {
      HoroscopeWidgetPolicy.canDisplay(sign, it.sign, it.date, today)
    }

  @Synchronized
  fun readForApp(context: Context, sign: String): String? =
    storedReading(context, sign, HoroscopeWidgetPolicy.today())?.json?.toString()

  @Synchronized
  fun publish(context: Context, configuration: String, reading: String?) {
    val next = parse(configuration) ?: return
    val previous = config(context)
    val sign = next.optString("sign", "")
    val signChanged = sign != previous.optString("sign", "")
    val fetchConfigChanged = signChanged || next.optString("language") != previous.optString("language") ||
      next.optString("proxyUrl") != previous.optString("proxyUrl")
    val configChanged = prefs(context).getString("config", null) != configuration
    if (configChanged) {
      val edit = prefs(context).edit().putString("config", configuration)
      if (signChanged) edit.remove("reading")
      edit.apply()
    }

    val snapshot = read(parse(reading))
    val readingChanged = snapshot != null && storeReading(context, snapshot, sign)
    if (configChanged || readingChanged) refresh(context)
    reconcile(context, immediate = fetchConfigChanged)
  }

  private fun storeReading(context: Context, next: Reading, sign: String): Boolean {
    val today = HoroscopeWidgetPolicy.today()
    if (!HoroscopeWidgetPolicy.canDisplay(sign, next.sign, next.date, today)) return false
    val previous = storedReading(context, sign, today)
    if (previous != null) {
      if (previous.date > next.date) return false
      if (previous.date == next.date && previous.json.optLong("fetchedAt") > next.json.optLong("fetchedAt")) return false
      if (previous.date == next.date && previous.english == next.english) {
        val translations = next.json.optJSONObject("translations") ?: JSONObject()
        for (language in listOf("hi", "hinglish")) {
          if (next.translation(language).isEmpty() && previous.hasTranslation(language)) {
            translations.put(language, previous.translation(language))
          }
        }
        next.json.put("translations", translations)
      }
      if (previous.json.toString() == next.json.toString()) return false
    }
    prefs(context).edit().putString("reading", next.json.toString()).apply()
    return true
  }

  @Synchronized
  fun reconcile(context: Context, immediate: Boolean = false) {
    if (ids(context).isEmpty()) return
    val configuration = config(context)
    if (configuration.optString("sign", "").isEmpty()) {
      cancel(context)
      return
    }
    val work = WorkManager.getInstance(context)
    work.enqueueUniquePeriodicWork(
      PERIODIC, ExistingPeriodicWorkPolicy.KEEP,
      PeriodicWorkRequestBuilder<HoroscopeWidgetWorker>(1, TimeUnit.HOURS)
        .setInitialDelay(1, TimeUnit.HOURS).setConstraints(network).build(),
    )
    if (immediate) {
      work.enqueueUniqueWork(
        IMMEDIATE, ExistingWorkPolicy.REPLACE,
        OneTimeWorkRequestBuilder<HoroscopeWidgetWorker>().setConstraints(network).build(),
      )
    }
  }

  @Synchronized
  fun cancel(context: Context) {
    val work = WorkManager.getInstance(context)
    work.cancelUniqueWork(PERIODIC)
    work.cancelUniqueWork(IMMEDIATE)
  }

  fun fetchIfNeeded(context: Context) = synchronized(fetchLock) {
    if (ids(context).isEmpty()) return@synchronized
    val configuration = config(context)
    val sign = configuration.optString("sign", "")
    val language = configuration.optString("language", "en")
    val proxy = configuration.optString("proxyUrl")
    if (!sign.matches(Regex("[a-z]+"))) return@synchronized
    val today = HoroscopeWidgetPolicy.today()
    refresh(context)
    val current = storedReading(context, sign, today)
    if (!HoroscopeWidgetPolicy.needsFetch(current?.date, today, current?.hasTranslation(language) == true, proxy.isNotEmpty())) {
      return@synchronized
    }
    val startedAt = System.currentTimeMillis()
    val proxyReading = request(proxy, sign, startedAt, proxy = true)
        ?.takeIf { HoroscopeWidgetPolicy.canDisplay(sign, it.sign, it.date, HoroscopeWidgetPolicy.today()) }
    val directReading = if (proxyReading == null && current?.date != today) {
      request(configuration.optString("directUrl"), sign, startedAt, proxy = false)
    } else null
    val next = proxyReading ?: directReading ?: return@synchronized
    synchronized(this) {
      if (ids(context).isNotEmpty() && configuration.toString() == config(context).toString() &&
        storeReading(context, next, sign)) refresh(context)
    }
  }

  private fun request(base: String, sign: String, startedAt: Long, proxy: Boolean): Reading? {
    if (Uri.parse(base).scheme != "https") return null
    return runCatching {
      val builder = Uri.parse(base.trimEnd('/')).buildUpon()
      if (proxy) builder.appendQueryParameter("period", "daily")
      else builder.appendEncodedPath("api/v1/get-horoscope/daily")
      val url = URL(builder.appendQueryParameter("sign", sign).build().toString())
      val connection = url.openConnection() as HttpURLConnection
      try {
        connection.connectTimeout = 8_000
        connection.readTimeout = if (proxy) 25_000 else 10_000
        connection.setRequestProperty("Accept", "application/json")
        if (connection.responseCode !in 200..299) return null
        val payload = connection.inputStream.bufferedReader().use { JSONObject(it.readText()) }
        val data = payload.optJSONObject("data") ?: return null
        data.put("sign", data.optString("sign").trim().lowercase(Locale.ROOT))
        data.put("fetchedAt", startedAt)
        read(data)
      } finally {
        connection.disconnect()
      }
    }.getOrNull()
  }

  fun refresh(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    render(context, manager, ids(context, manager))
  }

  private fun orbDrawable(sign: String): Int = when (sign) {
    "aries" -> R.drawable.horoscope_orb_aries
    "taurus" -> R.drawable.horoscope_orb_taurus
    "gemini" -> R.drawable.horoscope_orb_gemini
    "cancer" -> R.drawable.horoscope_orb_cancer
    "leo" -> R.drawable.horoscope_orb_leo
    "virgo" -> R.drawable.horoscope_orb_virgo
    "libra" -> R.drawable.horoscope_orb_libra
    "scorpio" -> R.drawable.horoscope_orb_scorpio
    "sagittarius" -> R.drawable.horoscope_orb_sagittarius
    "capricorn" -> R.drawable.horoscope_orb_capricorn
    "aquarius" -> R.drawable.horoscope_orb_aquarius
    "pisces" -> R.drawable.horoscope_orb_pisces
    else -> R.drawable.horoscope_orb_default
  }

  @Synchronized
  fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
    if (ids.isEmpty()) return
    val configuration = config(context)
    val copy = configuration.optJSONObject("copy")
    fun label(key: String, fallback: Int) = copy?.optString(key)?.takeIf(String::isNotBlank) ?: context.getString(fallback)
    val sign = configuration.optString("sign", "")
    val signName = configuration.optString("name", "").trim()
    val language = configuration.optString("language", "en")
    val today = HoroscopeWidgetPolicy.today()
    val reading = storedReading(context, sign, today)
    val locale = Locale.forLanguageTag(if (language == "hi") "hi-IN" else "en-IN")
    val date = reading?.date?.format(DateTimeFormatter.ofPattern("d MMM", locale)).orEmpty()
    val translated = reading?.translation(language).orEmpty()
    val status = buildList {
      if (reading != null && reading.date != today) add(label("last", R.string.horoscope_widget_last))
      if (reading != null && !reading.hasTranslation(language)) add(label("english", R.string.horoscope_widget_english))
    }.joinToString(" · ")
    val action = when {
      sign.isEmpty() -> label("choose", R.string.horoscope_widget_choose)
      reading == null -> label("load", R.string.horoscope_widget_load)
      else -> label("read", R.string.horoscope_widget_read)
    }
    val baseTitle = label("title", R.string.horoscope_widget_title)
    val headerTitle = if (signName.isNotEmpty()) "$signName · $baseTitle" else baseTitle
    val excerptText = if (reading != null) {
      translated.ifBlank { reading.english }
    } else {
      label("description", R.string.horoscope_widget_description)
    }
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
      this.action = Intent.ACTION_VIEW
      data = Uri.parse("geeta:///horoscope?widget=1")
    }
    val orb = orbDrawable(sign)
    for (id in ids) {
      val options = manager.getAppWidgetOptions(id)
      val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)
      val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)
      val lines = when {
        height >= 200 -> 5
        status.isNotEmpty() || width in 1..239 -> 2
        else -> 3
      }
      val views = RemoteViews(context.packageName, R.layout.horoscope_widget).apply {
        setImageViewResource(R.id.horoscope_widget_orb, orb)
        setTextViewText(R.id.horoscope_widget_title, headerTitle)
        setTextViewText(R.id.horoscope_widget_date, date)
        setTextViewText(R.id.horoscope_widget_status, status)
        setTextViewText(R.id.horoscope_widget_excerpt, excerptText)
        setTextViewText(R.id.horoscope_widget_action, action)
        setViewVisibility(R.id.horoscope_widget_date, if (date.isEmpty()) View.GONE else View.VISIBLE)
        setViewVisibility(R.id.horoscope_widget_status, if (status.isEmpty()) View.GONE else View.VISIBLE)
        setInt(R.id.horoscope_widget_excerpt, "setMaxLines", lines)
        if (launch != null) {
          setOnClickPendingIntent(R.id.horoscope_widget_root, PendingIntent.getActivity(context, id, launch, PendingIntent.FLAG_IMMUTABLE))
        }
      }
      manager.updateAppWidget(id, views)
    }
  }
}
