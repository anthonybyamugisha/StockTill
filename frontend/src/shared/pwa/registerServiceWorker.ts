export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;

  // Register immediately (not on `load`) so the service worker is active in
  // time for Chrome to consider the app installable on the first visit.
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // Registration failures must never break the app.
  });
}
