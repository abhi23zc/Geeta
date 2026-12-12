const DAY = 86_400_000;
export const widgetReminderAt = (started: number) => started + 2 * DAY;
export const widgetSnoozeUntil = (now: number) => now + 7 * DAY;

export function shouldShowWidgetInvitation(
  state: { started: number; snoozeUntil?: number; dismissed?: boolean },
  now: number,
) {
  return !state.dismissed && now >= Math.max(widgetReminderAt(state.started), state.snoozeUntil ?? 0);
}

export function widgetNotificationAt(started: number, now: number) {
  const eligibleAt = widgetReminderAt(started);
  if (now >= eligibleAt + 7 * DAY) return null;
  return Math.max(eligibleAt, now + 1000);
}
