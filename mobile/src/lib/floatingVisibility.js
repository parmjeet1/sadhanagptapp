// Tiny store: while a full window (Marks window, a student's scheme) is open, the floating circles are hidden.
// Mirrors web utils/hideFloatingIcons.js. hideFloatingIcons() returns a release function.
let openWindows = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l(openWindows > 0));

export const hideFloatingIcons = () => {
  openWindows += 1;
  emit();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    openWindows = Math.max(0, openWindows - 1);
    emit();
  };
};

export const isFloatingHidden = () => openWindows > 0;

export const subscribeFloatingHidden = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
