let visible = false;
const listeners = new Set<() => void>();
export const updateGateVisible = () => visible;
export const subscribeUpdateGate = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function setUpdateGateVisible(next: boolean) {
  if (visible === next) return;
  visible = next; listeners.forEach(fn => fn());
}
