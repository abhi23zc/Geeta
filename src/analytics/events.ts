import { posthog } from '@/config/posthog';

type EntryPoint = 'manual' | 'navigation' | 'home' | 'today' | 'widget' | 'notification' | 'alarm' | 'onboarding' | 'offline' | 'unknown';
type Visit = { entry_point?: EntryPoint; attempt_id?: string };
type Audio = Visit & { content_type: 'gita' | 'daily_shloka' | 'music'; content_id: string };
type Outcome = 'succeeded' | 'failed' | 'cancelled' | 'pending' | 'skipped';
type AudioAction = 'requested' | 'started' | 'paused' | 'resumed' | 'completed' | 'failed' | 'skipped';
type PauseAction = 'started' | 'paused' | 'resumed' | 'completed' | 'exited';
type Episode = Visit & { duration_seconds?: number };

type Events = {
  feature_opened: { feature: string; entry_point: EntryPoint };
  feedback_opened: { entry_point: 'settings' };
  play_store_rating_link_tapped: { entry_point: 'settings' };
  store_review_requested: { trigger: 'alarm_routine' | 'music' | 'jaap' | 'quiz' };
  control_used: { area: string; control: string };
  language_changed: { language: string };
  onboarding_started: { replay: boolean };
  onboarding_step_viewed: { step: string };
  onboarding_step_completed: { step: string };
  onboarding_completed: { onboarding_path: 'alarm_permissions' | 'set_up_later' | 'ready' };
  video_guide_opened: { guide_id: 'home' | 'quiz' | 'jaap'; source: 'auto' | 'manual' };
  video_guide_skipped: { guide_id: 'home' | 'quiz' | 'jaap'; watch_seconds: number; percent: number };
  video_guide_completed: { guide_id: 'home' | 'quiz' | 'jaap'; duration_seconds: number };
  permission_reviewed: { permission: string; outcome: 'ready' | 'not_ready' | 'requested'; entry_point: 'onboarding' | 'manual' };
  alarm_setup_attempted: { entry_point: EntryPoint };
  alarm_setup_failed: { entry_point: EntryPoint; reason_code: 'not_ready' | 'save_failed' | 'schedule_failed' };
  alarm_configured: { awakening_mode?: string; recurrence_day_count: number; entry_point?: EntryPoint };
  alarm_wake_shown: { test_alarm: boolean };
  alarm_wake_action: { action: 'snooze' | 'start_day'; outcome: Outcome };
  notification_opened: { feature: string };
  notification_preference_changed: { enabled: boolean };
  task_changed: { action: 'created' | 'edited' | 'completed' | 'reopened' | 'removed'; reminder_enabled?: boolean };
  shloka_viewed: Audio;
  shloka_tab_changed: Audio & { tab: 'shloka' | 'meaning' | 'padartha' };
  shloka_practice_completed: Audio;
  shloka_practice_failed: Audio;
  content_saved: { content_type: 'gita' | 'daily_shloka' | 'reel' | 'music' | 'quiz'; content_id: string; saved: boolean };
  content_share_requested: { content_type: 'gita' | 'daily_shloka' | 'reel'; content_id: string };
  content_share_failed: { content_type: 'gita' | 'daily_shloka' | 'reel'; content_id: string };
  saved_content_replayed: { content_id: string };
  reel_category_changed: { category: string };
  reel_viewed: { content_id: string; category: string };
  reel_played: { content_id: string; attempt_id: string; category: string };
  reel_watch_milestone: { content_id: string; attempt_id: string; percentage: 25 | 50 | 75 };
  reel_playback_ended: { content_id: string; attempt_id: string; outcome: 'completed' | 'left' | 'failed' };
  music_playlist_play_requested: { content_id: string; shuffle: boolean };
  music_download: { action: 'requested' | 'completed' | 'cancelled' | 'failed' | 'removed'; content_id: string };
  music_download_preference_changed: { wifi_only: boolean };
  breathing_started: Episode;
  breathing_skipped: Episode;
  breathing_exited: Episode;
  breathing_completed: Episode & { round_count: number };
  jaap_session_started: Episode;
  jaap_session_control: Episode & { action: 'paused' | 'resumed' | 'discarded' };
  jaap_session_completed: Episode & { active_minutes: number; chant_count: number };
  jaap_preference_changed: { preference: 'mala' | 'mantra' | 'target' | 'reminder' };
  quiz_content_delivery: { result: 'downloaded' | 'fallback' };
  quiz_account_sync_failed: Record<string, never>;
  quiz_started: Visit & { question_count: number; quiz_mode: string };
  quiz_answer_submitted: Visit & { is_correct: boolean; question_difficulty: string; question_index: number; quiz_mode: string };
  quiz_completed: Visit & { correct_answer_count: number; question_count: number; quiz_mode: string };
  quiz_round_action: Visit & { action: 'resumed' | 'discarded'; quiz_mode: string };
  quiz_option_changed: { option: 'mode' | 'topic' | 'difficulty' | 'count' | 'history_filter'; value: string | number };
  horoscope_sign_selected: { sign: string; via: 'grid' | 'pin' };
  horoscope_period_changed: { sign: string; period: 'daily' | 'weekly' | 'monthly' };
  horoscope_shared: { sign: string; period: 'daily' | 'weekly' | 'monthly' };
  subscription_action: { action: 'paywall' | 'purchase' | 'restore' | 'manage' | 'refresh'; outcome: Outcome | 'requested' };
} & Record<`shloka_audio_${AudioAction}` | `music_audio_${AudioAction}`, Audio>
  & Record<`one_minute_pause_${PauseAction}`, Episode>;

export function track<K extends keyof Events>(event: K, properties: Events[K]) {
  try {
    posthog?.capture(event, { ...properties, app_environment: __DEV__ ? 'development' : 'production' });
  } catch {
    // Product behavior must be independent from analytics delivery.
  }
}

export function trackScreen(screen: string) {
  try {
    posthog?.screen(screen, { app_environment: __DEV__ ? 'development' : 'production' });
  } catch {
    // Routing must remain available when analytics fails.
  }
}

export function analyticsAttemptId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function trackControl(area: string, control: string) {
  track('control_used', { area, control });
}
