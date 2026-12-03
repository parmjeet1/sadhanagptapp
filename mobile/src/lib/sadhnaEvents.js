// Tiny in-app event bus (mobile port of web utils/sadhnaEvents.js, which used window events).
// The assistant launcher emits after a successful save; the student dashboard subscribes and refetches.
export const SADHNA_ACTIVITY_UPDATED = "sadhna:activity-updated";

const listeners = new Set();

export function onSadhnaActivityUpdated(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emitSadhnaActivityUpdated(detail) {
  listeners.forEach((fn) => {
    try {
      fn(detail);
    } catch (e) {
      /* ignore listener errors */
    }
  });
}
