import { UPDATES } from '../config/game';

/** Pure: may the "update ready" banner appear while these scenes are active? */
export function canShowUpdate(activeScenes: readonly string[]): boolean {
  return !activeScenes.some((k) => UPDATES.quietScenes.includes(k));
}

/**
 * Watches for a newly deployed version. The service worker installs and activates updates by itself;
 * this notices the switch (`controllerchange` while already controlled) and offers a refresh, so players
 * never need to clear site data to get the latest build. It also asks for updates periodically and when
 * the tab comes back to the foreground.
 */
export function installUpdateWatcher(reg: ServiceWorkerRegistration, activeScenes: () => string[]) {
  const sw = navigator.serviceWorker;
  let controlled = !!sw.controller;
  let pending = false;
  let shown = false;
  let timer = 0;

  const tryShow = () => {
    window.clearTimeout(timer);
    if (!pending || shown) return;
    if (!canShowUpdate(activeScenes())) {
      timer = window.setTimeout(tryShow, UPDATES.retryMs);
      return;
    }
    shown = true;
    showBanner(() => {
      shown = false;
      pending = false;
    });
  };

  sw.addEventListener('controllerchange', () => {
    // The very first install also fires this; only a change of an existing controller is an update.
    if (controlled) {
      pending = true;
      tryShow();
    }
    controlled = true;
  });

  const check = () => {
    reg.update().catch(() => {
      /* offline: try again later */
    });
  };
  window.setInterval(check, UPDATES.checkEveryMinutes * 60_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
}

function showBanner(onDismiss: () => void) {
  const bar = document.createElement('div');
  bar.id = 'update-banner';
  bar.setAttribute('role', 'status');
  bar.style.cssText =
    'position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;' +
    'display:flex;align-items:center;gap:10px;padding:6px 6px 6px 16px;border-radius:14px;background:#1d2029;' +
    'border:2px solid #ffd447;color:#f4f4f4;font:600 15px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.5);';
  const text = document.createElement('span');
  text.textContent = 'New version ready';
  const refresh = document.createElement('button');
  refresh.type = 'button';
  refresh.textContent = 'Refresh';
  refresh.style.cssText =
    'min-height:44px;padding:0 16px;border:none;border-radius:10px;background:#ffd447;color:#14161c;font:700 16px system-ui,sans-serif;';
  refresh.addEventListener('click', () => location.reload());
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Dismiss');
  close.style.cssText =
    'min-height:44px;min-width:44px;border:none;border-radius:10px;background:transparent;color:#9aa0ad;font:700 22px system-ui,sans-serif;';
  close.addEventListener('click', () => {
    bar.remove();
    onDismiss();
  });
  bar.append(text, refresh, close);
  document.body.append(bar);
}
