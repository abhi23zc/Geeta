package expo.modules.morningalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.format.DateFormat
import android.text.style.ForegroundColorSpan
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

class TodayIntentionsWidget : RitualWidgetProvider("intentions")
class NextMorningAlarmWidget : RitualWidgetProvider("alarm")
class OneMinutePauseWidget : RitualWidgetProvider("pause")
class DailyQuizWidget : RitualWidgetProvider("quiz")
class ContinueListeningWidget : RitualWidgetProvider("listening")

abstract class RitualWidgetProvider(private val kind: String) : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
    RitualWidgets.render(context, manager, ids, kind)

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
    onUpdate(context, manager, intArrayOf(id))

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      Intent.ACTION_DATE_CHANGED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED,
      Intent.ACTION_MY_PACKAGE_REPLACED, AlarmManager.ACTION_NEXT_ALARM_CLOCK_CHANGED ->
        RitualWidgets.refresh(context, kind)
    }
  }
}

internal object RitualWidgets {
  private val main = Handler(Looper.getMainLooper())
  private val pending = mutableMapOf<String, Runnable>()
  private val receivers = mapOf(
    "intentions" to TodayIntentionsWidget::class.java,
    "alarm" to NextMorningAlarmWidget::class.java,
    "pause" to OneMinutePauseWidget::class.java,
    "quiz" to DailyQuizWidget::class.java,
    "listening" to ContinueListeningWidget::class.java,
  )
  private val rows = intArrayOf(R.id.ritual_task_1, R.id.ritual_task_2, R.id.ritual_task_3)
  private const val ALARM_ROUTE = "geeta:///alarm/setup"
  private const val INTENTIONS_ROUTE = "geeta:///today"
  private const val PAUSE_ROUTE = "geeta:///one-minute-pause?start=1"
  private const val INTENTIONS = "intentions"
  private fun prefs(context: Context) = context.getSharedPreferences("daily-ritual-widgets", Context.MODE_PRIVATE)

  fun publishIntentions(context: Context, json: String) {
    if (prefs(context).getString(INTENTIONS, null) == json) return
    prefs(context).edit().putString(INTENTIONS, json).apply()
    requestRefresh(context, INTENTIONS)
  }

  fun publishActivity(context: Context, kind: String, json: String) {
    require(kind == "quiz" || kind == "listening")
    if (prefs(context).getString(kind, null) == json) return
    prefs(context).edit().putString(kind, json).apply()
    requestRefresh(context, kind)
  }

  @Synchronized
  fun requestRefresh(context: Context, vararg kinds: String) {
    val app = context.applicationContext
    for (kind in kinds) {
      val receiver = receivers[kind] ?: continue
      val manager = AppWidgetManager.getInstance(app)
      val ids = manager.getAppWidgetIds(ComponentName(app, receiver))
      if (ids.isEmpty()) continue
      pending.remove(kind)?.let { main.removeCallbacks(it) }
      val update = Runnable {
        synchronized(this) { pending.remove(kind) }
        render(app, manager, ids, kind)
      }
      pending[kind] = update
      // Let the alarm scheduler finish updating its status before reading it.
      main.postDelayed(update, 200)
    }
  }

  fun alarmChanged(context: Context) = requestRefresh(context, "alarm", INTENTIONS)

  fun refresh(context: Context, kind: String) {
    val receiver = receivers[kind] ?: return
    val manager = AppWidgetManager.getInstance(context)
    render(context, manager, manager.getAppWidgetIds(ComponentName(context, receiver)), kind)
  }

  private data class AlarmCard(val primary: String, val detail: String, val brief: String, val action: String)

  private fun readAlarm(context: Context, strings: Context, locale: Locale, now: Instant, zone: ZoneId): AlarmCard {
    val config = AlarmStore.get(context)
    fun missing(info: Int, action: Int): AlarmCard {
      val label = strings.getString(info)
      return AlarmCard(label, strings.getString(R.string.ritual_widget_alarm_missing_detail), label, strings.getString(action))
    }
    if (config?.enabled != true) return missing(R.string.ritual_widget_alarm_off, R.string.ritual_widget_set_alarm)
    if (!AlarmCapabilities.ready(context)) return missing(R.string.ritual_widget_alarm_access, R.string.ritual_widget_check_alarm)
    val scheduled = AlarmScheduler.confirmedWidgetTime(context, config)
    val snooze = AlarmSnooze.pendingAt(context).takeIf { it > now.toEpochMilli() }
    val target = listOfNotNull(scheduled, snooze).filter { it > now.toEpochMilli() }.minOrNull()
      ?: return missing(R.string.ritual_widget_alarm_unconfirmed, R.string.ritual_widget_check_alarm)
    val at = Instant.ofEpochMilli(target).atZone(zone)
    val currentDate = now.atZone(zone).toLocalDate()
    val day = when (at.toLocalDate()) {
      currentDate -> strings.getString(R.string.ritual_widget_today)
      currentDate.plusDays(1) -> strings.getString(R.string.ritual_widget_tomorrow)
      else -> at.format(DateTimeFormatter.ofPattern("EEE, d MMM", locale))
    }
    val time = at.format(timeFormat(context, locale))
    val tone = if (snooze == target) R.string.ritual_widget_snoozed else when (config.toneKey) {
      "gita" -> R.string.ritual_widget_tone_flute
      "shankh" -> R.string.ritual_widget_tone_shankh
      "pranayama" -> R.string.ritual_widget_tone_breath
      else -> R.string.ritual_widget_tone_default
    }
    return AlarmCard(time, strings.getString(R.string.ritual_widget_two_parts, day, strings.getString(tone)),
      "$day · $time", strings.getString(R.string.ritual_widget_edit_alarm))
  }

  fun render(context: Context, manager: AppWidgetManager, ids: IntArray, kind: String) {
    if (ids.isEmpty()) return
    val locale = AlarmStrings.locale(context)
    val strings = context.createConfigurationContext(Configuration(context.resources.configuration).apply { setLocale(locale) })
    val now = Instant.now()
    val zone = ZoneId.systemDefault()
    val currentDay = now.atZone(zone).toLocalDate()
    val intentions = if (kind == INTENTIONS) prefs(context).getString(INTENTIONS, null)?.let { raw ->
      runCatching {
        val entries = JSONArray(raw)
        (0 until entries.length()).asSequence().mapNotNull(entries::optJSONObject)
          .firstOrNull { it.optString("date") == currentDay.toString() }
      }.getOrNull()
    } else null
    val alarm by lazy { readAlarm(context, strings, locale, now, zone) }
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val activity = if (kind == "quiz" || kind == "listening") {
      val snapshot = runCatching { JSONObject(prefs(context).getString(kind, "{}") ?: "{}") }.getOrNull()
      ActivityWidgetCard.read(kind, strings, snapshot, currentDay, zone)
    } else null

    for (id in ids) {
      fun link(views: RemoteViews, viewId: Int, route: String) {
        if (launch == null) return
        val intent = Intent(launch).setAction(Intent.ACTION_VIEW).setData(Uri.parse(route))
        views.setOnClickPendingIntent(viewId, PendingIntent.getActivity(context, id, intent, PendingIntent.FLAG_IMMUTABLE))
      }
      fun intentionsLayout(taskLimit: Int, combined: Boolean = false): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.ritual_intentions_widget)
        views.setTextViewText(R.id.ritual_intentions_title, strings.getString(R.string.ritual_widget_intentions))
        val total = intentions?.optInt("total") ?: 0
        val done = intentions?.optInt("done") ?: 0
        val tasks = intentions?.optJSONArray("next")
        val summary = when {
          intentions == null -> strings.getString(R.string.ritual_widget_check_today)
          total == 0 -> strings.getString(R.string.ritual_widget_intentions_empty)
          else -> strings.getString(R.string.ritual_widget_intentions_count, done, total)
        }
        views.setTextViewText(R.id.ritual_intentions_summary, summary)
        views.setViewVisibility(R.id.ritual_intentions_meter, if (total > 0) View.VISIBLE else View.GONE)
        views.setProgressBar(R.id.ritual_intentions_meter, total.coerceAtLeast(1), done, false)
        link(views, R.id.ritual_intentions_card, INTENTIONS_ROUTE)
        for ((index, row) in rows.withIndex()) {
          val task = if (index < taskLimit) tasks?.optJSONObject(index) else null
          views.setViewVisibility(row, if (task == null) View.GONE else View.VISIBLE)
          if (task == null) continue
          val title = task.optString("title")
          val minutes = task.optInt("timeMinutes", -1)
          val time = if (minutes in 0..1439) java.time.LocalTime.of(minutes / 60, minutes % 60).format(timeFormat(context, locale)) else null
          val taskText = if (time == null) title else strings.getString(R.string.ritual_widget_two_parts, time, title)
          val formattedTask = SpannableStringBuilder("○  ").apply {
            setSpan(ForegroundColorSpan(0xffc25314.toInt()), 0, 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            append(taskText)
          }
          views.setTextViewText(row, formattedTask)
          link(views, row, Uri.parse(INTENTIONS_ROUTE).buildUpon().appendQueryParameter("intentionId", task.optString("id")).build().toString())
        }
        views.setViewVisibility(R.id.ritual_intentions_add, if (intentions != null && total == 0) View.VISIBLE else View.GONE)
        views.setTextViewText(R.id.ritual_intentions_add, strings.getString(R.string.ritual_widget_add_intention))
        link(views, R.id.ritual_intentions_add, "$INTENTIONS_ROUTE?addIntention=1")
        views.setViewVisibility(R.id.ritual_intentions_shortcuts, if (combined) View.VISIBLE else View.GONE)
        if (combined) {
          views.setTextViewText(R.id.ritual_intentions_alarm, strings.getString(R.string.ritual_widget_two_parts, "☀", alarm.brief))
          views.setTextViewText(R.id.ritual_intentions_pause, strings.getString(R.string.ritual_widget_pause_short))
          link(views, R.id.ritual_intentions_alarm, ALARM_ROUTE)
          link(views, R.id.ritual_intentions_pause, PAUSE_ROUTE)
        }
        return views
      }
      val views = when (kind) {
        "quiz", "listening" -> checkNotNull(activity).let { card ->
          card.views(context).also { link(it, R.id.activity_widget_card, card.route) }
        }
        INTENTIONS -> if (Build.VERSION.SDK_INT >= 31) RemoteViews(mapOf(
          SizeF(150f, 105f) to intentionsLayout(1),
          SizeF(150f, 140f) to intentionsLayout(2),
          SizeF(245f, 215f) to intentionsLayout(3, combined = true),
        )) else {
          val size = manager.getAppWidgetOptions(id)
          val height = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)
          val combined = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) >= 245 && height >= 215
          intentionsLayout(if (combined) 3 else if (height >= 140) 2 else 1, combined)
        }
        else -> RemoteViews(context.packageName, R.layout.ritual_quick_widget).apply {
          val isAlarm = kind == "alarm"
          setImageViewResource(R.id.ritual_widget_art, if (isAlarm) R.drawable.ritual_widget_alarm else R.drawable.ritual_widget_pause)
          setTextViewText(R.id.ritual_widget_title, strings.getString(if (isAlarm) R.string.ritual_widget_alarm else R.string.ritual_widget_pause))
          setTextViewText(R.id.ritual_widget_primary, if (isAlarm) alarm.primary else "1:00")
          setTextViewText(R.id.ritual_widget_detail, if (isAlarm) alarm.detail else strings.getString(R.string.ritual_widget_pause_detail))
          setTextViewText(R.id.ritual_widget_action, if (isAlarm) alarm.action else strings.getString(R.string.ritual_widget_pause_start))
          link(this, R.id.ritual_widget_card, if (isAlarm) ALARM_ROUTE else PAUSE_ROUTE)
        }
      }
      manager.updateAppWidget(id, views)
    }
  }

  private fun timeFormat(context: Context, locale: Locale) = DateTimeFormatter.ofPattern(
    if (DateFormat.is24HourFormat(context)) "HH:mm" else "h:mm a", locale,
  )
}
