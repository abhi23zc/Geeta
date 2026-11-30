package expo.modules.morningalarm

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapRegionDecoder
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.util.LruCache
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.NumberFormat
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.util.Locale

class MyJaapWidget : PracticeWidgetProvider("jaap")
class MyGrowthTreeWidget : PracticeWidgetProvider("growth")

abstract class PracticeWidgetProvider(private val kind: String) : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    PracticeWidgets.render(context, manager, ids, kind)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    onUpdate(context, manager, intArrayOf(id))
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      Intent.ACTION_DATE_CHANGED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED,
      Intent.ACTION_MY_PACKAGE_REPLACED -> PracticeWidgets.refresh(context, kind)
    }
  }
}

internal object PracticeWidgets {
  private val tiles = LruCache<Int, Bitmap>(5)
  private val materials = listOf("rudraksha", "tulsi", "sandalwood", "crystal")

  private fun prefs(context: Context) = context.getSharedPreferences("practice-widgets-v1", Context.MODE_PRIVATE)

  @Synchronized
  fun publish(context: Context, kind: String, json: String) {
    if (kind != "jaap" && kind != "growth") return
    val prefs = prefs(context)
    if (prefs.getString(kind, null) == json) return
    prefs.edit().putString(kind, json).apply()
    refresh(context, kind)
  }

  fun refresh(context: Context, kind: String) {
    val manager = AppWidgetManager.getInstance(context)
    val receiver = if (kind == "jaap") MyJaapWidget::class.java else MyGrowthTreeWidget::class.java
    render(context, manager, manager.getAppWidgetIds(ComponentName(context, receiver)), kind)
  }

  @Synchronized
  fun render(context: Context, manager: AppWidgetManager, ids: IntArray, kind: String) {
    if (ids.isEmpty()) return
    val snapshot = prefs(context).getString(kind, null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    val lang = snapshot?.optString("language")
    val strings = if (lang == null) context else context.createConfigurationContext(
      Configuration(context.resources.configuration).apply {
        setLocale(if (lang == "hi") Locale.forLanguageTag("hi-IN") else Locale.ENGLISH)
      },
    )
    val number = NumberFormat.getIntegerInstance(if (lang == "hi" || lang == "hinglish") Locale.forLanguageTag("en-IN") else Locale.ENGLISH)
    val zone = runCatching { ZoneId.of(snapshot?.optString("timezone") ?: "") }.getOrElse { ZoneId.systemDefault() }
    val today = LocalDate.now(zone)
    val savedDate = runCatching { LocalDate.parse(snapshot?.optString("date") ?: "") }.getOrNull()
    val current = savedDate == today
    val jaap = kind == "jaap"
    val hasJaap = jaap && snapshot?.optBoolean("setup") == true
    val resume = hasJaap && snapshot?.optBoolean("resume") == true
    val route = when {
      resume -> "geeta:///jaap/practice?widget=resume"
      jaap -> "geeta:///jaap"
      else -> "geeta:///progress"
    }
    val action = strings.getString(when {
      resume -> R.string.widget_resume_jaap
      hasJaap -> R.string.widget_start_jaap
      jaap -> R.string.widget_setup_jaap
      else -> R.string.widget_open_growth
    })
    val title = strings.getString(if (jaap) R.string.widget_my_jaap else R.string.widget_my_growth)
    val stage = snapshot?.optInt("level")?.coerceIn(0, 30) ?: 0
    val material = materials.indexOf(snapshot?.optString("material")).coerceAtLeast(0)
    val art = tile(context, jaap, if (jaap) material else stage)
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
      this.action = Intent.ACTION_VIEW
      data = Uri.parse(route)
    }

    for (id in ids) {
      val tap = launch?.let { PendingIntent.getActivity(context, id, it, PendingIntent.FLAG_IMMUTABLE) }
      fun layout(wide: Boolean): RemoteViews {
        val views = RemoteViews(context.packageName, if (wide) R.layout.practice_widget_wide else R.layout.practice_widget_compact)
        views.setTextViewText(R.id.practice_widget_title, title)
        views.setTextViewText(R.id.practice_widget_action, action)
        if (art != null) views.setImageViewBitmap(R.id.practice_widget_art, art)
        if (tap != null) views.setOnClickPendingIntent(R.id.practice_widget_card, tap)
        if (jaap) {
          val target = snapshot?.optInt("target", 108)?.coerceAtLeast(1) ?: 108
          val count = if (current) snapshot?.optInt("count")?.coerceAtLeast(0) ?: 0 else 0
          views.setTextViewText(R.id.practice_widget_primary, if (hasJaap) snapshot?.optString("mantra") else strings.getString(R.string.widget_choose_mantra))
          views.setTextViewText(R.id.practice_widget_secondary, if (hasJaap)
            strings.getString(R.string.widget_chant_count, number.format(count), number.format(target)) else "")
          views.setViewVisibility(R.id.practice_widget_meter, if (hasJaap) View.VISIBLE else View.GONE)
          views.setViewVisibility(R.id.practice_widget_secondary, if (hasJaap) View.VISIBLE else View.GONE)
          views.setProgressBar(R.id.practice_widget_meter, target, count.coerceAtMost(target), false)
        } else {
          val streak = snapshot?.optInt("streak") ?: 0
          val goals = if (current) snapshot?.optInt("goals")?.coerceIn(0, 2) ?: 0 else 0
          val detail = when {
            snapshot == null -> strings.getString(R.string.widget_open_for_progress)
            !current -> strings.getString(R.string.widget_open_to_refresh)
            else -> strings.getString(R.string.widget_growth_stats, number.format(streak), number.format(goals))
          }
          val level = if (wide && snapshot != null) {
            strings.getString(R.string.widget_tree_cycle_level, number.format(snapshot.optInt("cycle", 1)), number.format(stage))
          } else strings.getString(R.string.widget_tree_level, number.format(stage))
          views.setTextViewText(R.id.practice_widget_primary, level)
          views.setTextViewText(R.id.practice_widget_secondary, detail)
          views.setViewVisibility(R.id.practice_widget_secondary, View.VISIBLE)
          views.setProgressBar(R.id.practice_widget_meter, 2, goals, false)
          views.setViewVisibility(R.id.practice_widget_meter, if (current) View.VISIBLE else View.GONE)
          if (wide && savedDate != null) {
            val week = snapshot?.optJSONArray("week")
            val offset = ChronoUnit.DAYS.between(savedDate, today)
            val bits = (0..6).map { index ->
              val savedIndex = index + offset
              savedIndex in 0..6 && week?.optBoolean(savedIndex.toInt()) == true
            }
            val markers = SpannableStringBuilder()
            for (done in bits) {
              val start = markers.length
              markers.append(if (done) "●" else "○").append("  ")
              markers.setSpan(ForegroundColorSpan(if (done) 0xff4b713d.toInt() else 0xffc8ae96.toInt()), start, start + 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            views.setViewVisibility(R.id.practice_widget_week, View.VISIBLE)
            views.setTextViewText(R.id.practice_widget_week, markers)
            views.setContentDescription(R.id.practice_widget_week, strings.getString(R.string.widget_week_summary, bits.count { it }))
          }
        }
        return views
      }
      val views = if (Build.VERSION.SDK_INT >= 31) {
        RemoteViews(mapOf(SizeF(110f, 110f) to layout(false), SizeF(245f, 110f) to layout(true)))
      } else {
        layout(manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) >= 245)
      }
      manager.updateAppWidget(id, views)
    }
  }

  @Suppress("DEPRECATION")
  private fun tile(context: Context, jaap: Boolean, index: Int): Bitmap? {
    val key = if (jaap) index + 31 else index
    tiles.get(key)?.let { return it }
    val tileWidth = if (jaap) 120 else 128
    val tileHeight = if (jaap) 92 else 104
    val columns = if (jaap) 4 else 8
    val left = (index % columns) * tileWidth
    val top = (index / columns) * tileHeight
    val resource = if (jaap) R.drawable.widget_mala_tiles else R.drawable.widget_tree_tiles
    return runCatching {
      context.resources.openRawResource(resource).use { input ->
        val decoder = BitmapRegionDecoder.newInstance(input, false) ?: return null
        try {
          decoder.decodeRegion(Rect(left, top, left + tileWidth, top + tileHeight), null)
            ?.also { tiles.put(key, it) }
        } finally {
          decoder.recycle()
        }
      }
    }.getOrNull()
  }
}
