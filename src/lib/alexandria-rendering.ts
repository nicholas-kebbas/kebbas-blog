import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { createAlexandriaPuddles } from './alexandria-puddles';

class SoftContactPass extends GTAOPass {
  override setSize(width: number, height: number) { super.setSize(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))); }
}

/** Restrained HDR light spill; the image-based light is prefiltered once per visit. */
export async function createAlexandriaRendering(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, signal: AbortSignal, options: { puddles?: boolean; environmentIntensity?: number } = {}) {
  const cleanup: Array<() => void> = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.environment = null;
    cleanup.reverse().forEach(fn => fn());
  };
  let environmentLoaded = false;
  try {
    try {
      const response = await fetch('/images/alexandria-materials/sky.hdr', { signal });
      if (!response.ok) throw new Error(`Sky request failed: ${response.status}`);
      const buffer = await response.arrayBuffer();
      signal.throwIfAborted();
      const hdr = new HDRLoader().createDataTexture(buffer);
      const pmrem = new THREE.PMREMGenerator(renderer);
      try {
        const lighting = pmrem.fromEquirectangular(hdr);
        cleanup.push(() => lighting.dispose());
        scene.environment = lighting.texture;
        scene.environmentIntensity = options.environmentIntensity ?? .32;
        environmentLoaded = true;
      } finally { hdr.dispose(); pmrem.dispose(); }
    } catch (error) {
      signal.throwIfAborted();
      console.warn('[Alexandria] Dusk reflections unavailable; using the scene lighting.', error);
    }
    if (options.puddles !== false) {
      const puddles = createAlexandriaPuddles();
      scene.add(puddles.mesh);
      cleanup.push(() => puddles.dispose());
    }
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, target);
    cleanup.push(() => composer.dispose());
    const base = new RenderPass(scene, camera);
    // Only solid geometry participates in contact shading. Clouds, mist, water
    // and alpha-cut leaves must never turn into solid depth silhouettes.
    const occluders = new THREE.Scene();
    scene.updateMatrixWorld(true);
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      if (!materials.every(m => m instanceof THREE.MeshStandardMaterial && !m.transparent && !m.alphaTest)) return;
      const copy = object.clone(false);
      copy.matrix.copy(object.matrixWorld);
      copy.matrixAutoUpdate = false;
      occluders.add(copy);
    });
    cleanup.push(() => { occluders.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose(); }); occluders.clear(); });
    const contacts = new SoftContactPass(occluders, camera, 1, 1);
    contacts.blendIntensity = .65;
    contacts.updateGtaoMaterial({ radius: 1.2, distanceExponent: 1.5, thickness: 1.1, scale: 1, samples: 8, distanceFallOff: 1 });
    contacts.updatePdMaterial({ radius: 3 });
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .19, .45, 1.25);
    const output = new OutputPass();
    for (const pass of [base, contacts, bloom, output]) { composer.addPass(pass); cleanup.push(() => pass.dispose()); }
    return {
      environmentLoaded,
      resize(width: number, height: number, pixelRatio: number) { composer.setPixelRatio(pixelRatio); composer.setSize(width, height); },
      render(dt: number) { composer.render(dt); },
      dispose,
    };
  } catch (error) { dispose(); throw error; }
}
