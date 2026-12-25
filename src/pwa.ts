/// <reference types="vite/client" />

export function registerServiceWorker(
  onUpdateReady: (applyUpdate: () => void) => void
): () => void {
  if (!import.meta.env.PROD || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return () => {};
  }

  let disposed = false;
  let reloading = false;
  let regRef: ServiceWorkerRegistration | null = null;

  const notifyWaiting = (worker: ServiceWorker) => {
    if (disposed) return;
    onUpdateReady(() => {
      if (reloading) return;
      reloading = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
  };

  const onControllerChange = () => {
    if (reloading) {
      window.location.reload();
    }
  };

  const checkForUpdate = () => {
    if (document.visibilityState === 'visible' && regRef) {
      regRef.update().catch(() => {
        // Ignore transient offline errors during background update check
      });
    }
  };

  navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
  document.addEventListener('visibilitychange', checkForUpdate);

  const intervalId = window.setInterval(checkForUpdate, 30 * 60 * 1000);

  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      if (disposed) return;
      regRef = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        notifyWaiting(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            notifyWaiting(installing);
          }
        });
      });
    })
    .catch(() => {
      // Ignore registration failures (e.g., unsupported context)
    });

  return () => {
    disposed = true;
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', checkForUpdate);
    navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  };
}
