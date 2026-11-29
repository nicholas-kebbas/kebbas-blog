import * as THREE from 'three';
import type { CityKit } from './city-kit';

/** Alexandria's intact castle, interpreted from the original opening and
 * Bahamut cinematics. The town-facing composition is authored, not a recovered
 * route. Alexander's summoned wings/body are deliberately not part of it.
 * Source frames and interpretation limits: docs/ffix-worlds/cities-urban.md. */
export function buildAlexandriaCastle(k: CityKit) {
  k.material('alex-castle-stone', 'stone', '#e0c6b4', { roughness: .86 });
  k.material('alex-castle-trim', 'stone', '#f0d8b9', { roughness: .8 });
  k.material('alex-castle-band', 'stone', '#b5716e', { roughness: .85 });
  k.material('alex-castle-roof', 'slate', '#4c6578', { roughness: .64 });
  k.material('alex-castle-window', 'dark', '#34404a', { roughness: .9 });
  for (const [name, color] of [['alex-crystal-light', '#cbdce2'], ['alex-crystal-blue', '#839eae']] as const) {
    k.material(name, 'stone', color, { map: null, normalMap: null, aoMap: null,
      roughnessMap: null, roughness: .26, metalness: .22 });
  }
  const z = -88;
  // A separate low-walled precinct, not Lindblum's cliff pedestal. Its lower
  // facade is naturally hidden by the intervening town from the walking route.
  k.box('alex-castle-stone', 0, 11, z, 47, 22, 25);
  k.box('alex-castle-stone', 0, 25, z - 3, 28, 28, 20);
  for (const y of [16, 22, 32, 38]) k.box('alex-castle-trim', 0, y, z + 7.2, 29, .65, 1.2);
  for (const x of [-19, -13, -6, 6, 13, 19]) {
    k.box('alex-castle-trim', x, 17, z + 13, .75, 27, 1.4);
    k.cone('alex-castle-roof', x, 32, z + 13, 1, 3.8);
  }

  function tower(x: number, zz: number, height: number, radius: number, roofHeight: number) {
    k.cylinder('alex-castle-stone', x, height / 2, zz, radius, height, radius * .94);
    for (const y of [height * .35, height * .63, height - 5.2]) {
      k.cylinder('alex-castle-trim', x, y, zz, radius * 1.035, .55);
    }
    // The overhanging circular gallery and corbels are the castle's defining
    // tower profile; avoid substituting generic thin fairy-tale spires.
    const gallery = [new THREE.Vector2(radius * .94, 0), new THREE.Vector2(radius * 1.02, .45),
      new THREE.Vector2(radius * 1.27, 1.8), new THREE.Vector2(radius * 1.3, 2.15),
      new THREE.Vector2(radius * 1.3, 3.3), new THREE.Vector2(radius * 1.34, 3.55)];
    k.add(new THREE.LatheGeometry(gallery, 32), 'alex-castle-trim', x, height - 3.3, zz);
    k.cylinder('alex-castle-band', x, height - .95, zz, radius * 1.305, .95);
    k.cylinder('alex-castle-trim', x, height + .25, zz, radius * 1.36, .4);
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10, dx = Math.sin(a), dz = Math.cos(a);
      k.beam('alex-castle-trim', [x + dx * radius * .94, height - 4, zz + dz * radius * .94],
        [x + dx * radius * 1.27, height - 1.5, zz + dz * radius * 1.27], .28, .35);
      if (i % 2 === 0) {
        k.box('alex-castle-window', x + dx * radius * .965, height - 6.6, zz + dz * radius * .965,
          .55, 2.25, .08, a);
      }
    }
    const roof = [new THREE.Vector2(radius * 1.39, 0), new THREE.Vector2(radius * 1.17, .45),
      new THREE.Vector2(radius * .78, roofHeight * .34), new THREE.Vector2(radius * .43, roofHeight * .7),
      new THREE.Vector2(.08, roofHeight)];
    k.add(new THREE.LatheGeometry(roof, 32), 'alex-castle-roof', x, height + .48, zz);
    k.cylinder('alex-castle-trim', x, height + roofHeight + .95, zz, .095, 1.25);
  }
  tower(-9.4, z, 44, 4, 8.3);
  tower(9.4, z, 44, 4, 8.3);
  tower(-19, z + 9, 33, 3.2, 5.5);
  tower(19, z + 9, 33, 3.2, 5.5);
  tower(-5.3, z + 12, 31, 2, 4.5);
  tower(5.3, z + 12, 31, 2, 4.5);
  for (const x of [-4.6, 0, 4.6]) {
    k.window(x, 32, z + 7.72, 1.5, 4, 0, false);
    k.arch('alex-castle-trim', x, 31.7, z + 7.88, 2, 4.6, .4);
  }
  k.roof('alex-castle-roof', 0, 38.4, z - 2, 12, 3.5, 17);

  // An upright faceted crystal blade. Cinematic frames show a pointed tip,
  // not a golden hilt/crossguard perched above the crystal.
  const lower = [[-3.4, 31, 0], [0, 31, 1.15], [3.4, 31, 0], [0, 31, -1.15]];
  const shoulder = [[-2.15, 68, 0], [0, 68, .8], [2.15, 68, 0], [0, 68, -.8]];
  const tip = [0, 80, 0];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const positions = [...lower[i], ...lower[j], ...shoulder[j],
      ...lower[i], ...shoulder[j], ...shoulder[i], ...shoulder[i], ...shoulder[j], ...tip];
    const face = new THREE.BufferGeometry();
    face.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    face.computeVertexNormals();
    k.add(face, i % 2 ? 'alex-crystal-blue' : 'alex-crystal-light', 0, 0, z - 6);
  }
}
