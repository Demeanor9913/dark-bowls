// Registers the service worker, and moves the page onto a new version once a
// deploy has been fetched. The page is reloaded only at a quiet moment: within
// a few seconds of opening (while the splash is barely gone), or the next time
// the app is brought back to the front.

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  const openedAt = Date.now();
  const hadWorker = navigator.serviceWorker.controller !== null;
  let reloading = false;

  const reload = () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The very first worker takes over a page that is already current.
    if (!hadWorker) return;
    if (Date.now() - openedAt < 8000) {
      reload();
      return;
    }
    const onReturn = () => {
      if (document.visibilityState === 'visible') reload();
    };
    document.addEventListener('visibilitychange', onReturn);
  });

  void navigator.serviceWorker
    .register(`${base}sw.js`, { scope: base })
    .then((registration) => {
      // A Home Screen app is resumed, not reopened, so look for a new version
      // each time it comes back to the front.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void registration.update().catch(() => undefined);
      });
    })
    .catch(() => undefined);
}
