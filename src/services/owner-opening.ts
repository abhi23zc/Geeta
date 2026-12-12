import { DESTINATIONS, type OwnerPayload } from '../../shared/notifications.ts';
export type OpeningState = { handled: string[]; opens: OwnerPayload[]; destination: OwnerPayload['destination'] | null };
export function queueOwnerOpening<T extends OpeningState>(state: T, payload: OwnerPayload): T {
  const key = `${payload.campaignId}/${payload.deliveryId}`;
  if (state.handled.includes(key)) return state;
  return { ...state, handled: [...state.handled.slice(-499), key], opens: [...state.opens, payload], destination: payload.destination };
}
export function deferOwnerNavigation(onboardingComplete: boolean, alarmActive: boolean, foreground: boolean) { return !onboardingComplete || alarmActive || !foreground; }


export function reminderDestination(data: Record<string, unknown> | undefined) {
  const url = data?.url;
  if (typeof url !== 'string') return null;
  if (url === '/widgets') return data?.kind === 'widget-invitation' ? url : null;
  if (url === '/jaap') return data?.kind === 'jaap-reminder' ? url : null;
  return Object.values(DESTINATIONS).some(path => path === url) ? url : null;
}

export function createReminderTapQueue() {
  const seen = new Set<string>();
  const pending: { url: string; expoId?: string }[] = [];
  return {
    enqueue(id: string, url: string, expoId?: string) {
      if (seen.has(id)) return false;
      if (seen.size >= 200) {
        const oldest = seen.values().next().value;
        if (oldest !== undefined) seen.delete(oldest);
      }
      seen.add(id);
      pending.push({ url, expoId });
      return true;
    },
    drain(ready: boolean) {
      return ready ? pending.splice(0) : [];
    },
  };
}
