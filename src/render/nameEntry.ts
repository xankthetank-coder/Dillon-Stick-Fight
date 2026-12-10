import { MAX_NAME_LENGTH, sanitizeName } from '../stats/highScores';

let open = false;

export function isNameEntryOpen(): boolean {
  return open;
}

/**
 * Shows the HTML name-entry panel (a real <input> so phone keyboards, autocorrect-off and paste work).
 * Resolves with the sanitized name on Save/Enter. Only one prompt can be open at a time.
 */
export function promptName(title: string, subtitle: string, initial: string): Promise<string> {
  const root = document.getElementById('overlay');
  if (!root || open) return Promise.resolve(sanitizeName(initial));
  open = true;
  root.innerHTML = '';
  const panel = el('div', 'panel');
  const h = el('label');
  h.textContent = title;
  h.setAttribute('for', 'dsg-name');
  const sub = el('div', 'sub');
  sub.textContent = subtitle;
  const input = el('input') as HTMLInputElement;
  input.id = 'dsg-name';
  input.type = 'text';
  input.maxLength = MAX_NAME_LENGTH;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'words');
  input.setAttribute('enterkeyhint', 'done');
  input.placeholder = 'Your name';
  input.value = initial.slice(0, MAX_NAME_LENGTH);
  const btn = el('button') as HTMLButtonElement;
  btn.type = 'button';
  btn.textContent = 'Save';
  panel.append(h, sub, input, btn);
  root.append(panel);
  root.classList.add('show');

  return new Promise((resolve) => {
    const done = () => {
      if (!open) return;
      open = false;
      input.blur();
      root.classList.remove('show');
      root.innerHTML = '';
      window.scrollTo(0, 0); // iOS can leave the page scrolled after the keyboard closes
      resolve(sanitizeName(input.value));
    };
    // Keep typing away from the game's keyboard handlers.
    const stop = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        done();
      }
    };
    input.addEventListener('keydown', stop);
    input.addEventListener('keyup', (e) => e.stopPropagation());
    btn.addEventListener('click', done);
    // Focus after the tap that opened us has finished, so mobile keyboards actually appear.
    window.setTimeout(() => {
      input.focus();
      input.select();
    }, 60);
  });
}

function el(tag: string, cls?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}
