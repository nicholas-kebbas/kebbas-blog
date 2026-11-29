import * as THREE from 'three';

type Surface = 'stone' | 'paving' | 'slate' | 'timber' | 'plaster' | 'rock';
type Maps = { color: THREE.Texture; normal: THREE.Texture; arm: THREE.Texture };

export interface AlexandriaMaterials {
  materials: Record<string, THREE.MeshStandardMaterial>;
  /** Nonempty only when a local asset failed; the host should disclose reduced detail. */
  fallbackAssets: string[];
  dispose(): void;
}

// Physical footprint of each photograph, in meters. Geometry receives world-scale
// UVs from the scene builder; repeating the texture again would double the scale.
const TILE_METERS: Record<Surface, number> = {
  stone: 4, paving: 2.4, slate: 3, timber: 2, plaster: 1, rock: 2.4,
};

/** Self-hosted, CC0 photogrammetry. See docs/alexandria-materials.json. */
export async function createAlexandriaMaterials(signal: AbortSignal): Promise<AlexandriaMaterials> {
  const textures = new Set<THREE.Texture>();
  const ownedMaterials = new Set<THREE.MeshStandardMaterial>();
  const fallbackAssets: string[] = [];
  const bitmaps = new Set<ImageBitmap>();
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    ownedMaterials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
    bitmaps.forEach(bitmap => bitmap.close()); bitmaps.clear();
    ownedMaterials.clear(); textures.clear();
  };
  const configure = (texture: THREE.Texture, color = false) => {
    texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    texture.anisotropy = 8;
    texture.channel = 0;
    textures.add(texture);
    return texture;
  };

  // A deterministic, original material keeps a failed image from breaking walking.
  // It is deliberately simple and is reported to the host, never mistaken for a
  // successful high-detail load. The next entry retries the local photographs.
  function fallback(surface: Surface): Maps {
    const size = 128;
    const color = new Uint8Array(size * size * 4);
    const normal = new Uint8Array(size * size * 4);
    const arm = new Uint8Array(size * size * 4);
    let seed = 9137;
    const base = surface === 'timber' ? [103, 86, 68] : surface === 'slate' ? [103, 108, 111] : [178, 174, 162];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const grain = (seed / 4294967296 - .5) * 22;
      const mortar = (surface === 'stone' || surface === 'paving') && (y % 32 < 2 || (x + (Math.floor(y / 32) % 2) * 32) % 64 < 2);
      const i = (y * size + x) * 4;
      color.set([...base.map((value) => Math.max(0, value + grain - (mortar ? 35 : 0))), 255], i);
      normal.set([128, 128, 255, 255], i);
      arm.set([mortar ? 150 : 245, 220, 0, 255], i);
    }
    const data = (pixels: Uint8Array, srgb = false) => {
      const texture = new THREE.DataTexture(pixels, size, size);
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return configure(texture, srgb);
    };
    return { color: data(color, true), normal: data(normal), arm: data(arm) };
  }

  async function loadMap(url: string) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`Texture request failed: ${response.status}`);
    const bitmap = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    if (signal.aborted) { bitmap.close(); signal.throwIfAborted(); }
    bitmaps.add(bitmap);
    const texture = new THREE.Texture(bitmap);
    texture.flipY = false;
    texture.needsUpdate = true;
    return texture;
  }
  async function loadSurface(surface: Surface): Promise<Maps> {
    const kinds = ['color', 'normal', 'arm'] as const;
    const outcomes = await Promise.allSettled(kinds.map((kind) => loadMap(`/images/alexandria-materials/${surface}-${kind}.jpg`)));
    if (outcomes.some((outcome) => outcome.status === 'rejected')) {
      outcomes.forEach((outcome) => { if (outcome.status === 'fulfilled') outcome.value.dispose(); });
      signal.throwIfAborted();
      fallbackAssets.push(surface);
      console.warn(`[Alexandria] ${surface} photographs unavailable; using a temporary procedural material.`);
      return fallback(surface);
    }
    const values = outcomes.map((outcome) => (outcome as PromiseFulfilledResult<THREE.Texture>).value);
    return { color: configure(values[0], true), normal: configure(values[1]), arm: configure(values[2]) };
  }

  try {
    const surfaces = Object.keys(TILE_METERS) as Surface[];
    signal.throwIfAborted();
    // Await all owned loads before cleanup, including image decodes that finish
    // just after cancellation, so no late bitmap can escape disposal.
    const outcomes = await Promise.allSettled(surfaces.map(loadSurface));
    const failure = outcomes.find(result => result.status === 'rejected');
    if (failure?.status === 'rejected') throw failure.reason;
    signal.throwIfAborted();
    const packs = outcomes.map(result => (result as PromiseFulfilledResult<Maps>).value);
    const maps = Object.fromEntries(surfaces.map((surface, index) => [surface, packs[index]])) as Record<Surface, Maps>;
    function standard(name: string, color: string, parameters: THREE.MeshStandardMaterialParameters = {}, surface?: Surface) {
      const map = surface ? maps[surface] : undefined;
      const material = new THREE.MeshStandardMaterial({
        name: `Alexandria / ${name}`, color, roughness: .9, metalness: 0,
        ...(map ? {
          map: map.color, normalMap: map.normal,
          // Poly Haven's packed ARM uses R=AO, G=roughness, B=metalness.
          // Masonry, slate, wood and plaster are dielectrics; no metal map needed.
          roughnessMap: map.arm, aoMap: map.arm, aoMapIntensity: .58,
          normalScale: new THREE.Vector2(.65, .65),
        } : {}),
        ...parameters,
      });
      material.userData.tileMeters = surface ? TILE_METERS[surface] : 1;
      material.userData.textureSurface = surface ?? null;
      ownedMaterials.add(material);
      return material;
    }
    const materials = {
      stone: standard('weathered limestone', '#e5e1d2', { roughness: .94 }, 'stone'),
      paleStone: standard('pale weathered masonry', '#fff7e7', { roughness: .88, normalScale: new THREE.Vector2(.42, .42) }, 'stone'),
      trim: standard('dressed stone cornices', '#c8c5b9', { roughness: .81, normalScale: new THREE.Vector2(.22, .22) }, 'plaster'),
      darkStone: standard('damp lower stonework', '#8e918b', { roughness: .74 }, 'stone'),
      paving: standard('rain-darkened cobbles', '#bcc2c4', { roughness: .72, normalScale: new THREE.Vector2(.9, .9), aoMapIntensity: .75 }, 'paving'),
      slate: standard('blue-grey roof slate', '#7b8b9b', { roughness: .78 }, 'slate'),
      redRoof: standard('oxidized red roof slate', '#bd8678', { roughness: .84 }, 'slate'),
      plaster: standard('lime plaster', '#e6e4e0', { roughness: .97, normalScale: new THREE.Vector2(.34, .34) }, 'plaster'),
      timber: standard('old oak framing', '#b5a28c', { roughness: .9, normalScale: new THREE.Vector2(.5, .5) }, 'timber'),
      gold: standard('aged gilt details', '#c2a35b', { metalness: .87, roughness: .38 }),
      brass: standard('weathered lantern brass', '#897448', { metalness: .82, roughness: .49 }),
      foliage: standard('deep green foliage', '#2e4937', { roughness: .95 }),
      leafLight: standard('green leaf highlights', '#4a6141', { roughness: .9 }),
      rock: standard('cliff stone', '#9caaa4', { roughness: .94, normalScale: new THREE.Vector2(.95, .95) }, 'rock'),
      dark: standard('blackened iron', '#242b30', { metalness: .64, roughness: .65 }),
      window: standard('cool recessed glass', '#34485b', { metalness: .3, roughness: .25 }),
      windowDim: standard('warm interior glass', '#bd9266', { emissive: '#ffae58', emissiveIntensity: 1.8, roughness: .42 }),
      banner: standard('weathered plum banners', '#6a344c', { roughness: 1, side: THREE.DoubleSide }),
    };
    return { materials, fallbackAssets, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
