export interface Scene {
  id: string;
  name: string;
  image?: string;
}

// Shared by the page, scroll controller, and procedural backdrop.
export const SCENES: readonly Scene[] = [
  { id: "top", name: "Chrome" },
  { id: "aurora", name: "Aurora" },
  { id: "tidal", name: "Tidal" },
  { id: "corona", name: "Corona" },
  { id: "afterglow", name: "Afterglow" },
  { id: "prism", name: "Prism" },
  { id: "nebula", name: "Nebula" },
  { id: "eclipse", name: "Eclipse" },
  { id: "flux", name: "Flux" },
  { id: "glacial", name: "Glacial" },
  { id: "alexandria", name: "Alexandria", image: "alexandria" },
  { id: "orbit", name: "Orbit" },
  { id: "bloom", name: "Bloom" },
  { id: "vortex", name: "Vortex" },
  { id: "zenith", name: "Zenith" },
  { id: "dali", name: "Dali", image: "dali" },
  { id: "lindblum", name: "Lindblum", image: "lindblum" },
  { id: "burmecia", name: "Burmecia", image: "burmecia" },
  { id: "treno", name: "Treno", image: "treno" },
  { id: "cleyra", name: "Cleyra", image: "cleyra" },
  { id: "conde-petie", name: "Conde Petie", image: "conde-petie" },
  { id: "black-mage-village", name: "Black Mage Village", image: "black-mage-village" },
  { id: "madain-sari", name: "Madain Sari", image: "madain-sari" },
  { id: "esto-gaza", name: "Esto Gaza", image: "esto-gaza" },
  { id: "daguerreo", name: "Daguerreo", image: "daguerreo" },
  { id: "bran-bal", name: "Bran Bal", image: "bran-bal" },
];

export const LAST_SCENE_INDEX = SCENES.length - 1;
export const LAST_PROCEDURAL_SCENE_INDEX = SCENES.findIndex((scene) => scene.id === "zenith");
export const IMAGE_SCENES = SCENES.flatMap((scene, index) => scene.image ? [{ ...scene, image: scene.image, index }] : []);
export type GalleryKind = "cities" | "futuristic";
export const CITY_SCENES = SCENES.filter((scene) => !!scene.image);
export const FUTURISTIC_SCENES = SCENES.filter((scene) => !scene.image);

/** Gallery indices are local; the original registry remains the shader's coordinate system. */
export function getGalleryScenes(kind?: string): readonly Scene[] {
  return kind === "futuristic" ? FUTURISTIC_SCENES : CITY_SCENES;
}

export function galleryIndexForHash(hash: string, scenes: readonly Scene[]): number {
  let id: string;
  try { id = decodeURIComponent(hash.replace(/^#/, "")); } catch { return -1; }
  if (id === "dunes") id = "alexandria";
  if (id === "top" && scenes[0]?.image) return 0;
  return scenes.findIndex((scene) => scene.id === id);
}

/** Preserve links to procedural scenes that previously lived on the homepage. */
export function legacyGalleryRedirect(hash: string, gallery?: string): string | null {
  if (gallery !== "cities") return null;
  const index = galleryIndexForHash(hash, FUTURISTIC_SCENES);
  // #top remains the top of either gallery, rather than changing experiences.
  return index > 0 ? `/futuristic/#${FUTURISTIC_SCENES[index].id}` : null;
}

/** Interpolate across the removed Alexandria stop without changing the original procedural palettes. */
export function proceduralProgressAt(position: number): number {
  const bounded = Math.max(0, Math.min(FUTURISTIC_SCENES.length - 1, position));
  const lower = Math.floor(bounded);
  const upper = Math.min(FUTURISTIC_SCENES.length - 1, lower + 1);
  const from = SCENES.indexOf(FUTURISTIC_SCENES[lower]);
  const to = SCENES.indexOf(FUTURISTIC_SCENES[upper]);
  return (from + (to - from) * (bounded - lower)) / LAST_SCENE_INDEX;
}

export function nearbyGalleryImageScenes(position: number, scenes: readonly Scene[]): number[] {
  return scenes.flatMap((scene, index) => scene.image && Math.abs(index - position) <= 1.2 ? [index] : []);
}

/** All city stops are adjacent: never expose a blank layer while the destination decodes. */
export function galleryImageLayersAt(position: number, ready: ReadonlySet<number>, scenes: readonly Scene[], fallback: number | null = null): Map<number, number> {
  const layers = new Map<number, number>();
  if (!scenes.length || !scenes.some((scene) => scene.image)) return layers;
  const bounded = Math.max(0, Math.min(scenes.length - 1, position));
  const lower = Math.floor(bounded);
  const upper = Math.min(scenes.length - 1, lower + 1);
  if (ready.has(lower)) {
    layers.set(lower, 1);
    const incoming = ease((bounded - lower - .1) / .8);
    if (upper !== lower && incoming > 0 && ready.has(upper)) layers.set(upper, incoming);
  } else if (ready.has(upper)) layers.set(upper, 1);
  else if (fallback !== null && ready.has(fallback)) layers.set(fallback, 1);
  return layers;
}
const imageRunStart = SCENES.findIndex((scene, index) => scene.image && SCENES.slice(index).every((item) => item.image));

const ease = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export function nearbyImageScenes(position: number): number[] {
  return IMAGE_SCENES.filter((scene) => Math.abs(scene.index - position) <= 1.2).map((scene) => scene.index);
}

/** Keep the outgoing painting opaque underneath its incoming neighbor. */
export function imageLayersAt(position: number, ready: ReadonlySet<number>, fallback: number | null = null): Map<number, number> {
  const layers = new Map<number, number>();
  if (position >= imageRunStart) {
    const lower = Math.min(LAST_SCENE_INDEX, Math.floor(position));
    const upper = Math.min(LAST_SCENE_INDEX, lower + 1);
    if (ready.has(lower)) {
      layers.set(lower, 1);
      const incoming = ease((position - lower - .1) / .8);
      if (upper !== lower && incoming > 0 && ready.has(upper)) layers.set(upper, incoming);
    } else if (ready.has(upper)) {
      layers.set(upper, 1);
    } else if (fallback !== null && ready.has(fallback)) {
      layers.set(fallback, 1);
    }
    return layers;
  }
  for (const scene of IMAGE_SCENES) {
    if (!ready.has(scene.index)) continue;
    const opacity = ease((position - (scene.index - .9)) / .8)
      * (1 - ease((position - (scene.index + .1)) / .8));
    if (opacity > 0) layers.set(scene.index, opacity);
  }
  return layers;
}
