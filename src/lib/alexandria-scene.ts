import * as THREE from 'three';
import { createAlexandriaMaterials } from './alexandria-materials';
import { createAlexandriaArchitecture } from './alexandria-architecture';
import { createAlexandriaEnvironment } from './alexandria-environment';

export interface AlexandriaBounds { minX: number; maxX: number; minZ: number; maxZ: number }
export interface AlexandriaLandmark { id: string; name: string; x: number; z: number }

/** Original architecture with self-hosted CC0 surfaces, built only on entry. */
export async function createAlexandriaScene(signal: AbortSignal) {
  const surfaces = await createAlexandriaMaterials(signal);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#263a4e');
  scene.fog = new THREE.FogExp2('#454760', .0023);
  const cleanup: Array<() => void> = [() => surfaces.dispose()];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cleanup.reverse().forEach(fn => fn());
    scene.clear();
  };
  try {
    const architecture = createAlexandriaArchitecture(surfaces.materials);
    cleanup.push(() => architecture.dispose());
    const environment = createAlexandriaEnvironment(surfaces.materials);
    cleanup.push(() => environment.dispose());
    scene.add(architecture.group, environment.group);
    const skyFill = new THREE.HemisphereLight('#9aaed7', '#2d263d', .4);
    scene.add(skyFill);
    const moon = new THREE.DirectionalLight('#b6c9f1', 2.1);
    moon.position.set(-44, 74, 28);
    moon.target.position.set(0, 7, -30);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -68, right: 68, top: 85, bottom: -52, near: 1, far: 220 });
    moon.shadow.bias = -.0002;
    moon.shadow.normalBias = .08;
    moon.shadow.camera.updateProjectionMatrix();
    scene.add(moon, moon.target);
    cleanup.push(() => moon.shadow.dispose());
    const warmHorizon = new THREE.DirectionalLight('#efb37f', .25);
    warmHorizon.position.set(80, 25, -90);
    scene.add(warmHorizon);
    return {
      scene,
      spawn: { x: 0, z: 29, yaw: 0 },
      walkable: [
        { minX: -13, maxX: 13, minZ: 12, maxZ: 30 },
        { minX: -4, maxX: 4, minZ: -32, maxZ: 12.5 },
        { minX: -13, maxX: 13, minZ: -44, maxZ: -30 },
      ] satisfies AlexandriaBounds[],
      landmarks: [
        { id: 'court', name: 'The lantern court', x: 0, z: 24 },
        { id: 'bridge', name: 'The moonlit bridge', x: 0, z: -12 },
        { id: 'terrace', name: 'The castle terrace', x: 0, z: -38 },
      ] satisfies AlexandriaLandmark[],
      fallbackAssets: surfaces.fallbackAssets,
      update(elapsed: number, camera: THREE.Camera) { environment.update(elapsed, camera); },
      dispose,
    };
  } catch (error) { dispose(); throw error; }
}
