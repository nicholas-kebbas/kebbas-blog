import { CITY_SCENES } from '../lib/scenes';

const dialog = document.querySelector<HTMLDialogElement>('[data-alexandria-dialog]')!;
const view = dialog.querySelector<HTMLElement>('[data-alexandria-view]')!;
const loading = dialog.querySelector<HTMLElement>('[data-alexandria-loading]')!;
let runtime: { dispose: () => void } | undefined;
let request = 0;
let pending: AbortController | undefined;
let savedScroll = 0;
let savedScrollRange = 1;
let previousFocus: HTMLElement | null = null;
let restoreScroll = true;
let active = false;

// Keep WebGL and the scene out of the gallery's initial JavaScript download.
export async function openAlexandria(trigger: HTMLElement, cityId = 'alexandria', sceneIndex = 0) {
  if (dialog.open) return;
  const city = CITY_SCENES.find(scene => scene.id === cityId);
  if (!city) return;
  active = true;
  previousFocus = trigger;
  savedScroll = window.scrollY;
  savedScrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  restoreScroll = true;
  const picker = document.querySelector<HTMLDetailsElement>('[data-scene-picker]');
  if (picker) picker.open = false;
  document.documentElement.dataset.worldActive = '';
  window.dispatchEvent(new CustomEvent('observatory:explore', { detail: { sceneIndex } }));
  dialog.dataset.state = 'loading';
  dialog.dataset.city = cityId;
  dialog.querySelector('h2')!.textContent = city.name;
  dialog.querySelector('.alexandria-heading p')!.textContent = 'A little escape / FFIX';
  dialog.querySelector<HTMLElement>('.alexandria-entry')!.style.backgroundImage = `url(/images/${city.image}-ffix.webp)`;
  view.setAttribute('aria-label', `First-person view of ${city.name}`);
  dialog.querySelector('.alexandria-controls')!.setAttribute('aria-label', `Explore ${city.name}`);
  dialog.querySelector('[data-alexandria-location]')!.textContent = city.name;
  dialog.querySelector('[data-alexandria-note]')!.textContent = 'Take a moment. Look around.';
  loading.textContent = `Opening ${city.name}…`;
  pending = new AbortController();
  const signal = pending.signal;
  view.setAttribute('aria-busy', 'true');
  dialog.showModal();
  const current = ++request;
  try {
    const { createAlexandriaExperience } = await import('./alexandria-runtime');
    if (current !== request || !dialog.open) return;
    const experience = await createAlexandriaExperience(dialog, view, signal, cityId);
    if (current !== request || !dialog.open) { experience.dispose(); return; }
    runtime = experience;
  } catch (error) {
    if (current !== request || !dialog.open) return;
    dialog.dataset.state = 'error';
    loading.textContent = 'This 3D scene couldn’t open. Return to the gallery and try again in a browser with WebGL enabled.';
    console.error(`${city.name} preview could not start`, error);
  } finally {
    if (current === request) view.setAttribute('aria-busy', 'false');
  }
}

dialog.querySelector('[data-alexandria-exit]')!.addEventListener('click', () => dialog.close());
function cleanup() {
  if (!active) return;
  active = false;
  request++;
  pending?.abort();
  pending = undefined;
  runtime?.dispose();
  runtime = undefined;
  delete document.documentElement.dataset.worldActive;
  window.dispatchEvent(new CustomEvent('observatory:explore', { detail: { sceneIndex: null } }));
  if (restoreScroll) {
    // Phone rotation changes each gallery chapter's height. Restore the same
    // place in the gallery, rather than an old pixel offset in a different city.
    const range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: savedScroll * range / savedScrollRange, behavior: 'instant' });
  }
  previousFocus?.focus({ preventScroll: true });
}
dialog.addEventListener('close', cleanup);
window.addEventListener('hashchange', () => { if (dialog.open) { restoreScroll = false; dialog.close(); } });
function leaveDocument() {
  restoreScroll = false;
  if (dialog.open) dialog.close();
  cleanup();
}
window.addEventListener('pagehide', leaveDocument);
document.addEventListener('astro:before-swap', leaveDocument, { once: true });
