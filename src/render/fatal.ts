/**
 * Last-resort screens so the game never fails silently to a black page: an error panel with a Reload
 * button (pull-to-refresh is disabled in-game, so the page needs its own way out), and WebGL
 * context-loss recovery.
 */

let shown = false;

export function showFatal(title: string, detail: string, autoReloadMs = 0) {
  if (shown) return;
  shown = true;
  const el = document.createElement('div');
  el.id = 'fatal';
  el.setAttribute('role', 'alert');
  el.style.cssText =
    'position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
    'gap:14px;padding:24px;background:#0b0c10;color:#f4f4f4;font:16px system-ui,sans-serif;text-align:center;';
  const h = document.createElement('div');
  h.textContent = title;
  h.style.cssText = 'font-size:22px;font-weight:700;color:#ffd447;';
  const p = document.createElement('div');
  p.textContent = detail;
  p.style.cssText = 'max-width:90vw;color:#9aa0ad;font-size:13px;word-break:break-word;user-select:text;-webkit-user-select:text;';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Reload';
  b.style.cssText =
    'min-height:48px;min-width:160px;font-size:20px;font-weight:700;border:none;border-radius:10px;background:#ffd447;color:#14161c;';
  b.addEventListener('click', () => location.reload());
  el.append(h, p, b);
  document.body.append(el);
  if (autoReloadMs > 0) window.setTimeout(() => location.reload(), autoReloadMs);
}

function describe(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  return String(err);
}

/** Shows any uncaught error on screen instead of leaving a frozen or black canvas. */
export function installErrorScreen() {
  window.addEventListener('error', (e) => {
    // Ignore resource load errors (they have no `error`), which the service worker handles.
    if (!e.error && !e.message) return;
    showFatal('Something went wrong', describe(e.error ?? e.message));
  });
  window.addEventListener('unhandledrejection', (e) => showFatal('Something went wrong', describe(e.reason)));
}

/**
 * WebGL can be lost when the GPU is reset (rotation, low memory, backgrounding). Phaser can't rebuild our
 * baked textures, so the cleanest recovery is a reload once the browser hands the GPU back.
 */
export function watchContextLoss(canvas: HTMLCanvasElement) {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // tells the browser we want the context restored
    window.setTimeout(() => {
      if (!shown) showFatal('Graphics were reset', 'Your browser reset the graphics. Tap Reload to continue.');
    }, 2500);
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
}

/**
 * True when a usable WebGL context can be created. Chromium can hand back a context that's already lost
 * after GPU crashes (and keeps doing so until the browser restarts); Phaser throws on that, so check first
 * and fall back to the Canvas renderer.
 */
export function webglUsable(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl') ?? c.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl || gl.isContextLost()) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // free the test context right away
    return true;
  } catch {
    return false;
  }
}
