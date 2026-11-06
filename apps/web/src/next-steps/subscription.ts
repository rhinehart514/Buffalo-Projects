const NEXT_STEPS_EVENT = "bp:next-steps";
export function notifyNextStepsChanged(): void {
  window.dispatchEvent(new Event(NEXT_STEPS_EVENT));
}
export function subscribeNextStepsChanged(listener: () => void): () => void {
  window.addEventListener(NEXT_STEPS_EVENT, listener);
  return () => window.removeEventListener(NEXT_STEPS_EVENT, listener);
}
