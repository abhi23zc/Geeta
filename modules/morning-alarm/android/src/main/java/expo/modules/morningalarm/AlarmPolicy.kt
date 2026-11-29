package expo.modules.morningalarm

/** Pure policies shared with native unit tests; Android state stays in its owners. */
object AlarmPolicy {
  const val BREATHING_SESSION_SECONDS = 42
  const val LEGACY_BREATHING_SESSION_SECONDS = 70
  fun completedBreathing(elapsed: Int, lifecycle: String) = lifecycle == "complete" &&
    (elapsed == BREATHING_SESSION_SECONDS || elapsed == LEGACY_BREATHING_SESSION_SECONDS)
  fun reuseSchedule(force: Boolean, exists: Boolean, status: String?, revision: Long, expectedRevision: Long, at: Long, expectedAt: Long) =
    !force && exists && status == "scheduled" && revision == expectedRevision && at == expectedAt
  fun acceptsStop(expectedAt: Long, activeAt: Long) = activeAt > 0 && expectedAt == activeAt
  fun canSkipBreathing(stage: String?, ringing: Boolean) = stage == "breathe" && !ringing
  fun stageAllowed(current: String?, next: String, ringing: Boolean, breathingElapsed: Int, breathingLifecycle: String) =
    current != null && (current == next || (current == "wake" && next == "breathe" && !ringing) ||
      (current == "breathe" && next == "gita" && completedBreathing(breathingElapsed, breathingLifecycle) && !ringing))
  fun completedGita(readingAvailable: Boolean, readingConfirmed: Boolean, completionMs: Double, throughMs: Double) =
    (readingAvailable && readingConfirmed) || (completionMs.isFinite() && completionMs > 0 && throughMs.isFinite() && throughMs >= completionMs)
  fun useDownloadedTone(kind: String) = kind == "downloaded"
  fun matchesRewardSession(session: String, scheduledAt: Long, test: Boolean) =
    session.startsWith("legacy:") || session == "$scheduledAt:$test"
}
