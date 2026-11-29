import { LAST_SCENE_INDEX, SCENES } from "../lib/scenes";
import { WORLD_ROUTES } from "../lib/worlds";
import { nearestRouteDistance, pointAtDistance, routeLength, stepAlongRoute } from "../lib/world-navigation";
import { openAlexandria } from './alexandria-explorer';

const dialog = document.querySelector<HTMLDialogElement>("[data-world-dialog]")!;
const enter = document.querySelector<HTMLButtonElement>("[data-world-enter]")!;
const viewport = dialog.querySelector<HTMLElement>("[data-world-viewport]")!;
const space = dialog.querySelector<HTMLElement>("[data-world-space]")!;
const painting = dialog.querySelector<HTMLImageElement>("[data-world-painting]")!;
const traveler = dialog.querySelector<HTMLElement>("[data-world-traveler]")!;
const destination = dialog.querySelector<HTMLElement>("[data-world-destination]")!;
const title = dialog.querySelector<HTMLElement>("[data-world-title]")!;
const note = dialog.querySelector<HTMLElement>("[data-world-note]")!;
const foundLabel = dialog.querySelector<HTMLElement>("[data-world-found]")!;
const beacons = dialog.querySelector<HTMLElement>("[data-world-beacons]")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const listeners = new AbortController();
const options = { signal: listeners.signal };
const root = document.documentElement;
const keys = new Set<string>();
const found = new Set<number>();
const beaconFractions = [.26, .58, .90];
let sceneIndex = 0;
let route = WORLD_ROUTES[SCENES[0].id];
let length = routeLength(route.points);
let distance = 0;
let target = 0;
let frame = 0;
let lastTime = 0;
let imageRequest = 0;
let canWalk = false;
let worldWidth = 1;
let worldHeight = 1;
let cameraX = 0;
let cameraY = 0;
let walkCycle = 0;
let savedScroll = 0;
let restoreScroll = true;
let previousFocus: HTMLElement | null = null;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const directionKeys = new Set(["arrowleft", "arrowright", "arrowup", "arrowdown", "w", "a", "s", "d"]);

function updateEntryLabel(progress: number) {
  const firstPerson = SCENES[Math.round(progress * LAST_SCENE_INDEX)]?.id === 'alexandria';
  enter.querySelector('[data-world-enter-label]')!.textContent = firstPerson ? 'Step into Alexandria' : 'Enter this world';
  enter.querySelector('[data-world-enter-detail]')!.textContent = firstPerson ? 'First-person preview' : 'A little escape';
}
window.addEventListener('observatory:scroll', ((event: CustomEvent<{ progress: number }>) => updateEntryLabel(event.detail.progress)) as EventListener, options);
updateEntryLabel(Number(root.dataset.scrollProgress || 0));

function tellGallery(index: number | null) {
  window.dispatchEvent(new CustomEvent("observatory:explore", { detail: { sceneIndex: index } }));
}
function schedule() {
  if (!frame && dialog.open && !document.hidden) frame = requestAnimationFrame(tick);
}
function stopWalking() {
  keys.clear();
  target = distance;
  lastTime = 0;
  destination.hidden = true;
  traveler.style.setProperty("--world-step", "0");
  cancelAnimationFrame(frame);
  frame = 0;
}
function fitWorld() {
  const rect = viewport.getBoundingClientRect();
  // The painting, path, and character always share one image-coordinate plane.
  worldWidth = Math.max(rect.width, rect.height * 1672 / 941);
  worldHeight = worldWidth * 941 / 1672;
  space.style.width = `${worldWidth}px`;
  space.style.height = `${worldHeight}px`;
  render(true);
}
function render(snap = false) {
  const pos = pointAtDistance(route.points, distance);
  const rect = viewport.getBoundingClientRect();
  const desiredX = clamp(rect.width * .52 - pos.x * worldWidth, rect.width - worldWidth, 0);
  const desiredY = clamp(rect.height * .60 - pos.y * worldHeight, rect.height - worldHeight, 0);
  const blend = snap || reduced.matches ? 1 : .16;
  cameraX += (desiredX - cameraX) * blend;
  cameraY += (desiredY - cameraY) * blend;
  space.style.transform = `translate(${cameraX}px, ${cameraY}px)`;
  traveler.style.left = `${pos.x * 100}%`;
  traveler.style.top = `${pos.y * 100}%`;
  const scale = clamp(worldWidth / 1672, .65, 1.25) * (.75 + pos.y * .4) * (route.travelerScale ?? 1);
  traveler.style.transform = `scale(${scale})`;
  // Public DOM state also gives keyboard users a concise location description.
  traveler.dataset.position = distance.toFixed(4);
  viewport.setAttribute("aria-label", `${SCENES[sceneIndex].name} walk, ${Math.round(distance / Math.max(length, .001) * 100)} percent along the path`);
  return Math.abs(desiredX - cameraX) + Math.abs(desiredY - cameraY) > .2;
}
function tick(time: number) {
  frame = 0;
  if (!dialog.open || document.hidden) return;
  const delta = lastTime ? Math.min((time - lastTime) / 1000, .05) : 1 / 60;
  lastTime = time;
  const forward = keys.has("d") || keys.has("w") || keys.has("arrowright") || keys.has("arrowup");
  const backward = keys.has("a") || keys.has("s") || keys.has("arrowleft") || keys.has("arrowdown");
  if (forward !== backward) target = forward ? length : 0;
  else if (keys.size) target = distance;
  const previous = distance;
  distance = stepAlongRoute(distance, target, delta, length / 14, length);
  const moving = Math.abs(distance - previous) > .000001;
  if (moving) {
    const pos = pointAtDistance(route.points, distance);
    traveler.style.setProperty("--traveler-facing", String(pos.tangentX * (distance > previous ? 1 : -1) >= 0 ? 1 : -1));
    walkCycle += Math.abs(distance - previous) * 300;
    traveler.style.setProperty("--world-step", reduced.matches ? "0" : String(Math.sin(walkCycle)));
  } else {
    traveler.style.setProperty("--world-step", "0");
    destination.hidden = true;
  }
  beaconFractions.forEach((fraction, index) => {
    if (found.has(index) || Math.abs(distance - fraction * length) > .012) return;
    found.add(index);
    beacons.children[index]?.setAttribute("data-found", "");
    note.textContent = route.discoveries[index];
    foundLabel.textContent = found.size === 3 ? "All three lights found. Stay a while, or try another world." : `${found.size} of 3 lights found`;
  });
  const cameraMoving = render();
  if (moving || cameraMoving) schedule();
  else lastTime = 0;
}
function goTo(next: number) {
  if (!canWalk) return;
  target = clamp(next, 0, length);
  const p = pointAtDistance(route.points, target);
  destination.style.left = `${p.x * 100}%`;
  destination.style.top = `${p.y * 100}%`;
  destination.hidden = false;
  schedule();
}
function prepareWorld(index: number) {
  stopWalking();
  sceneIndex = (index + SCENES.length) % SCENES.length;
  const scene = SCENES[sceneIndex];
  canWalk = !scene.image;
  viewport.setAttribute("aria-busy", String(!canWalk));
  dialog.querySelectorAll<HTMLButtonElement>("[data-world-step]").forEach(button => { button.disabled = !canWalk; });
  route = WORLD_ROUTES[scene.id];
  length = routeLength(route.points);
  distance = target = length * .08;
  found.clear();
  title.textContent = scene.name;
  note.textContent = route.note;
  foundLabel.textContent = scene.image ? "Opening this world…" : "Find the three lights along the path.";
  dialog.dataset.world = scene.id;
  dialog.style.setProperty("--world-accent", route.accent);
  tellGallery(sceneIndex);
  const path = route.points.map((p, i) => `${i ? "L" : "M"}${p.x * 1000} ${p.y * 562.5}`).join(" ");
  dialog.querySelectorAll("[data-world-route]").forEach(el => el.setAttribute("d", path));
  beacons.replaceChildren(...beaconFractions.map((fraction) => {
    const p = pointAtDistance(route.points, fraction * length);
    const beacon = document.createElement("span");
    beacon.className = "world-beacon";
    beacon.style.left = `${p.x * 100}%`;
    beacon.style.top = `${p.y * 100}%`;
    return beacon;
  }));
  const request = ++imageRequest;
  delete dialog.dataset.imageReady;
  painting.hidden = true;
  if (scene.image) {
    dialog.dataset.painted = "";
    const image = new Image();
    image.src = `/images/${scene.image}-ffix.webp`;
    image.decode().then(() => {
      if (request !== imageRequest || !dialog.open) return;
      painting.src = image.src;
      painting.hidden = false;
      dialog.dataset.imageReady = "";
      canWalk = true;
      viewport.setAttribute("aria-busy", "false");
      dialog.querySelectorAll<HTMLButtonElement>("[data-world-step]").forEach(button => { button.disabled = false; });
      foundLabel.textContent = "Find the three lights along the path.";
      fitWorld();
    }).catch(() => {
      if (request !== imageRequest || !dialog.open) return;
      viewport.setAttribute("aria-busy", "false");
      note.textContent = "This world couldn’t load. Try another, or return to the site.";
      foundLabel.textContent = "The rest of the gallery is still available.";
    });
  } else {
    delete dialog.dataset.painted;
    painting.removeAttribute("src");
  }
  fitWorld();
}
enter.addEventListener("click", () => {
  if (dialog.open) return;
  const selected = Math.round(Number(root.dataset.scrollProgress || 0) * LAST_SCENE_INDEX);
  if (SCENES[selected]?.id === 'alexandria') { openAlexandria(enter); return; }
  previousFocus = document.activeElement as HTMLElement | null;
  savedScroll = window.scrollY;
  restoreScroll = true;
  const index = Math.round(Number(root.dataset.scrollProgress || 0) * LAST_SCENE_INDEX);
  const picker = document.querySelector<HTMLDetailsElement>("[data-scene-picker]");
  if (picker) picker.open = false;
  root.dataset.worldActive = "";
  dialog.showModal();
  prepareWorld(index);
}, options);
dialog.querySelector("[data-world-exit]")!.addEventListener("click", () => dialog.close(), options);
dialog.querySelector("[data-world-next]")!.addEventListener("click", () => {
  if (SCENES[(sceneIndex + 1) % SCENES.length].id === 'alexandria') {
    dialog.addEventListener('close', () => openAlexandria(enter), { once: true });
    dialog.close();
  } else prepareWorld(sceneIndex + 1);
}, options);
dialog.addEventListener("close", () => {
  stopWalking();
  imageRequest++;
  delete root.dataset.worldActive;
  tellGallery(null);
  if (restoreScroll) window.scrollTo({ top: savedScroll, behavior: "instant" });
  previousFocus?.focus({ preventScroll: true });
}, options);
viewport.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || !dialog.open || !canWalk) return;
  const rect = space.getBoundingClientRect();
  keys.clear();
  goTo(nearestRouteDistance(route.points, { x: (event.clientX - rect.left) / worldWidth, y: (event.clientY - rect.top) / worldHeight }, 1672 / 941));
}, options);
dialog.addEventListener("keydown", (event) => {
  if (!canWalk || event.altKey || event.ctrlKey || event.metaKey || !directionKeys.has(event.key.toLowerCase())) return;
  event.preventDefault();
  const key = event.key.toLowerCase();
  const newPress = !keys.has(key);
  keys.add(key);
  // Even a very quick key tap moves a step before the first animation frame.
  if (newPress && keys.size === 1) {
    const forward = ["d", "w", "arrowright", "arrowup"].includes(key);
    distance = stepAlongRoute(distance, forward ? length : 0, 1 / 60, length / 14, length);
    render();
  }
  schedule();
}, options);
window.addEventListener("keyup", (event) => {
  if (!directionKeys.has(event.key.toLowerCase())) return;
  keys.delete(event.key.toLowerCase());
  if (dialog.open) { target = distance; schedule(); }
}, options);
dialog.querySelectorAll<HTMLButtonElement>("[data-world-step]").forEach((button) => {
  // Discrete steps make touch and assistive-technology activation equally usable.
  button.addEventListener("click", () => { keys.clear(); goTo(distance + Number(button.dataset.worldStep) * length * .16); }, options);
});
window.addEventListener("resize", () => { if (dialog.open) fitWorld(); }, options);
window.addEventListener("blur", stopWalking, options);
window.addEventListener("pointercancel", stopWalking, options);
document.addEventListener("visibilitychange", () => { if (document.hidden) stopWalking(); }, options);
window.addEventListener("pagehide", () => { if (dialog.open) dialog.close(); stopWalking(); }, options);
window.addEventListener("hashchange", () => { if (dialog.open) { restoreScroll = false; dialog.close(); } }, options);
reduced.addEventListener("change", () => { if (dialog.open) { traveler.style.setProperty("--world-step", "0"); render(true); } }, options);
document.addEventListener("astro:before-swap", () => { if (dialog.open) dialog.close(); stopWalking(); listeners.abort(); }, { once: true, ...options });
if (typeof dialog.showModal === "function") enter.hidden = false;
