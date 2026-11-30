package expo.modules.morningalarm

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.time.LocalDate

class DailyShlokaWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    DailyShlokaSnapshots.render(context, manager, ids)
  }

  override fun onAppWidgetOptionsChanged(
    context: Context,
    manager: AppWidgetManager,
    appWidgetId: Int,
    newOptions: Bundle,
  ) {
    onUpdate(context, manager, intArrayOf(appWidgetId))
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      Intent.ACTION_DATE_CHANGED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED,
      Intent.ACTION_MY_PACKAGE_REPLACED -> DailyShlokaSnapshots.refresh(context)
    }
  }
}

internal object DailyShlokaSnapshots {
  private const val WINDOW = "window"
  private const val READ_STARTED_AT = "readStartedAt"
  private const val DISPLAYED = "displayed"
  private const val HISTORY_LIMIT = 24
  private val teachingKey = Regex("[a-f0-9]{64}")

  private fun prefs(context: Context) =
    context.getSharedPreferences("daily-shloka-widget", Context.MODE_PRIVATE)

  @Synchronized
  fun publish(context: Context, json: String, readStartedAt: Long) {
    val prefs = prefs(context)
    val priorRead = prefs.getLong(READ_STARTED_AT, 0)
    if (readStartedAt < priorRead && priorRead <= System.currentTimeMillis()) return
    val changed = prefs.getString(WINDOW, null) != json
    val edit = prefs.edit().putLong(READ_STARTED_AT, readStartedAt)
    if (changed) edit.putString(WINDOW, json)
    edit.apply()
    if (changed) refresh(context)
  }

  @Synchronized
  fun read(context: Context, key: String): String? {
    if (!teachingKey.matches(key)) return null
    return history(context).firstOrNull { it.optString("key") == key }
      ?.optJSONObject("practice")?.toString()
  }

  fun refresh(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    val ids = manager.getAppWidgetIds(ComponentName(context, DailyShlokaWidget::class.java))
    if (ids.isNotEmpty()) render(context, manager, ids)
  }

  @Synchronized
  fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
    if (ids.isEmpty()) return
    val today = LocalDate.now().toString()
    val entry = entries(prefs(context).getString(WINDOW, null)).lastOrNull { it.optString("day") <= today }
    val practice = entry?.optJSONObject("practice")
    val key = practice?.let { remember(context, it) }
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?.apply {
        if (key != null) {
          action = Intent.ACTION_VIEW
          data = Uri.parse("geeta:///daily-shloka").buildUpon()
            .appendQueryParameter("teaching", key).build()
        }
      }

    for (id in ids) {
      val views = RemoteViews(context.packageName, R.layout.daily_shloka_widget)
      if (practice != null) {
        val options = manager.getAppWidgetOptions(id)
        val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)
        val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)
        val narrow = width in 1..279
        val roomy = height >= 225
        val chapter = practice.optInt("chapter")
        val verse = practice.optString("verse")
        val reference = if (chapter > 0 && practice.optString("kind", "gita") == "gita") {
          context.getString(R.string.daily_shloka_reference, chapter, verse)
        } else {
          practice.optString("referenceLabel")
        }
        views.setTextViewText(R.id.shloka_reference, reference)
        views.setTextViewText(R.id.shloka_verse, practice.optString("sanskrit"))
        views.setTextViewText(R.id.shloka_summary, entry.optString("summary"))
        views.setTextViewText(R.id.shloka_action, context.getString(R.string.daily_shloka_read))
        views.setViewVisibility(R.id.shloka_reference, if (reference.isBlank()) View.GONE else View.VISIBLE)
        views.setViewVisibility(R.id.shloka_summary, View.VISIBLE)

        views.setTextViewTextSize(R.id.shloka_verse, TypedValue.COMPLEX_UNIT_SP, if (narrow) 15f else 17f)
        views.setTextViewTextSize(R.id.shloka_summary, TypedValue.COMPLEX_UNIT_SP, if (narrow) 12f else 13f)
        views.setInt(R.id.shloka_verse, "setMaxLines", if (roomy) 8 else 4)
        views.setInt(R.id.shloka_summary, "setMaxLines", if (roomy) 5 else 3)
      }
      if (launch != null) {
        val tap = PendingIntent.getActivity(context, id, launch, PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(R.id.shloka_widget, tap)
      }
      manager.updateAppWidget(id, views)
    }
  }

  private fun remember(context: Context, practice: JSONObject): String {
    val key = MessageDigest.getInstance("SHA-256").digest(practice.toString().toByteArray())
      .joinToString("") { "%02x".format(it) }
    val history = history(context)
    if (history.firstOrNull()?.optString("key") != key) {
      val displayed = JSONArray().put(JSONObject().put("key", key).put("practice", practice))
      history.asSequence().filter { it.optString("key") != key }
        .take(HISTORY_LIMIT - 1).forEach { displayed.put(it) }
      prefs(context).edit().putString(DISPLAYED, displayed.toString()).apply()
    }
    return key
  }

  private fun history(context: Context) = entries(prefs(context).getString(DISPLAYED, null))

  private fun entries(json: String?): List<JSONObject> = if (json == null) emptyList() else {
    runCatching {
      val array = JSONArray(json)
      (0 until array.length()).mapNotNull { array.optJSONObject(it) }
    }.getOrDefault(emptyList())
  }
}
