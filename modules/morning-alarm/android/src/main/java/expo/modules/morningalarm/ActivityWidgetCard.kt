package expo.modules.morningalarm

import android.content.Context
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

internal data class ActivityWidgetCard(
  val title: String,
  val headline: String,
  val detail: String,
  val action: String,
  val icon: Int,
  val route: String,
  val progress: Int? = null,
) {
  fun views(context: Context) = RemoteViews(context.packageName, R.layout.activity_widget).apply {
    setTextViewText(R.id.activity_widget_title, title)
    setTextViewText(R.id.activity_widget_headline, headline)
    setTextViewText(R.id.activity_widget_detail, detail)
    setTextViewText(R.id.activity_widget_action, action)
    setImageViewResource(R.id.activity_widget_icon, icon)
    setViewVisibility(R.id.activity_widget_meter, if (progress == null) View.GONE else View.VISIBLE)
    if (progress != null) setProgressBar(R.id.activity_widget_meter, 100, progress, false)
  }

  companion object {
    fun read(kind: String, strings: Context, snapshot: JSONObject?, today: LocalDate, zone: ZoneId): ActivityWidgetCard {
      fun label(id: Int) = strings.getString(id)
      if (kind == "quiz") {
        val phase = snapshot?.optString("phase").orEmpty()
        val startedAt = snapshot?.optLong("startedAt") ?: 0
        val resultDate = snapshot?.optString("resultDate").orEmpty().ifBlank {
          Instant.ofEpochMilli(startedAt).atZone(zone).toLocalDate().toString()
        }
        val resultsToday = phase == "results" && resultDate == today.toString()
        val unfinished = phase.isNotBlank() && phase != "results"
        val total = snapshot?.optInt("total")?.coerceAtLeast(1) ?: 1
        val question = (snapshot?.optInt("question") ?: 1).coerceIn(1, total)
        return ActivityWidgetCard(
          label(R.string.activity_quiz_title),
          label(when {
            unfinished -> R.string.activity_quiz_unfinished
            resultsToday -> R.string.activity_quiz_done
            else -> R.string.activity_quiz_ready
          }),
          when {
            unfinished -> strings.getString(R.string.activity_quiz_question, question, total)
            resultsToday -> label(R.string.activity_quiz_review)
            else -> label(R.string.activity_quiz_detail)
          },
          label(when {
            unfinished -> R.string.activity_quiz_resume
            resultsToday -> R.string.activity_quiz_results
            else -> R.string.activity_quiz_start
          }),
          R.drawable.activity_widget_quiz,
          "geeta:///quiz?widget=1",
          if (unfinished) (question - 1) * 100 / total else null,
        )
      }

      val trackId = snapshot?.optString("id").orEmpty()
      val trackTitle = snapshot?.optString("title").orEmpty()
      val hasTrack = trackId.isNotBlank() && trackTitle.isNotBlank()
      val library = Uri.parse("geeta:///library")
      return ActivityWidgetCard(
        label(R.string.activity_listening_title),
        if (hasTrack) trackTitle else label(R.string.activity_listening_empty),
        if (hasTrack) snapshot?.optString("artist").orEmpty().ifBlank { label(R.string.activity_listening_resume_detail) }
          else label(R.string.activity_listening_empty_detail),
        label(if (hasTrack) R.string.activity_listening_resume else R.string.activity_listening_browse),
        R.drawable.activity_widget_listening,
        (if (hasTrack) library.buildUpon().appendQueryParameter("listen", trackId).build() else library).toString(),
        if (hasTrack) snapshot?.optInt("progress")?.coerceIn(0, 100)?.takeIf { it > 0 } else null,
      )
    }
  }
}
