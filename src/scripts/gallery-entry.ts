import { getGalleryScenes } from "../lib/scenes";

const enter = document.querySelector<HTMLButtonElement>("[data-world-enter]")!;
const scenes = getGalleryScenes(document.body.dataset.gallery);
const lastIndex = scenes.length - 1;
const root = document.documentElement;
const listeners = new AbortController();
let loading = false;

function selectedScene(progress = Number(root.dataset.scrollProgress || 0)) {
  return Math.max(0, Math.min(lastIndex, Math.round(progress * lastIndex)));
}
function updateEntryLabel(progress?: number) {
  const scene = scenes[selectedScene(progress)];
  enter.querySelector("[data-world-enter-label]")!.textContent = scene.image ? `Step into ${scene.name}` : "Enter this world";
  enter.querySelector("[data-world-enter-detail]")!.textContent = scene.image ? "Explore in first person" : "A little escape";
}
window.addEventListener("observatory:scroll", ((event: CustomEvent<{ progress: number }>) => updateEntryLabel(event.detail.progress)) as EventListener, { signal: listeners.signal });
enter.addEventListener("click", async () => {
  if (loading) return;
  const index = selectedScene();
  const scene = scenes[index];
  if (!scene.image) {
    window.dispatchEvent(new CustomEvent("world:open", { detail: { sceneIndex: index } }));
    return;
  }
  loading = true;
  enter.setAttribute("aria-busy", "true");
  try {
    const { openAlexandria } = await import("./alexandria-explorer");
    if (!listeners.signal.aborted) await openAlexandria(enter, scene.id, index);
  } catch {
    enter.querySelector("[data-world-enter-detail]")!.textContent = "Couldn’t open. Tap to try again.";
  } finally {
    loading = false;
    enter.removeAttribute("aria-busy");
  }
}, { signal: listeners.signal });
document.addEventListener("astro:before-swap", () => listeners.abort(), { once: true, signal: listeners.signal });
updateEntryLabel();
if (typeof HTMLDialogElement !== "undefined" && typeof HTMLDialogElement.prototype.showModal === "function") enter.hidden = false;
