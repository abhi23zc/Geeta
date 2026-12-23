export type WakeMood = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';

/** Device-local presentation; never use the configured recurring time as an occurrence. */
export function wakeMood(now: Date): WakeMood {
  const hour = now.getHours();
  if (hour >= 4 && hour < 6) return 'dawn';
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function wakeHeading(now: Date) {
  const mood = wakeMood(now);
  if (mood === 'dawn') return 'Sacred Dawn';
  if (mood === 'morning') return 'Morning Awakening';
  if (mood === 'afternoon') return 'Afternoon Pause';
  if (mood === 'evening') return 'Evening Reflection';
  return 'Peaceful Night';
}

export function showScheduledAlarm(now: number, scheduledAt?: number) {
  return typeof scheduledAt === 'number' && Number.isFinite(scheduledAt) && scheduledAt > 0 && now - scheduledAt >= 60_000;
}

export function formatWakeClock(now: Date) {
  const hour = now.getHours();
  return {
    time: `${String(hour % 12 || 12).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    meridiem: hour >= 12 ? 'PM' : 'AM',
  };
}
