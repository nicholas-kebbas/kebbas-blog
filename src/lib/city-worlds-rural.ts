import * as THREE from 'three';
import type { CityKit, CityLayout } from './city-kit';
import type { WalkRect } from './first-person-navigation';

// Screenshot-led, original geometry. These bounded passages are adaptations of
// the cited field screens, not a claim to reproduce unseen game geography.
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const rect = (minX: number, maxX: number, minZ: number, maxZ: number): WalkRect => ({ minX, maxX, minZ, maxZ });

function floor(k: CityKit, r: WalkRect, mat: string, y = 0, depth = 0.35) {
  k.box(mat, (r.minX + r.maxX) / 2, y - depth / 2, (r.minZ + r.maxZ) / 2, r.maxX - r.minX, depth, r.maxZ - r.minZ);
}
function tube(k: CityKit, mat: string, points: THREE.Vector3[], radius: number, segments = 32) {
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 8, false), mat, 0, 0, 0);
}
function ring(k: CityKit, mat: string, x: number, y: number, z: number, r: number, thickness: number, upright = false) {
  k.add(new THREE.TorusGeometry(r, thickness, 7, 40), mat, x, y, z, 1, 1, 1, new THREE.Euler(upright ? 0 : Math.PI / 2, 0, 0));
}
function curvedRoof(k: CityKit, mat: string, x: number, y: number, z: number, radius: number, height: number) {
  const profile = [[radius, 0], [radius * 1.04, height * 0.07], [radius * 0.91, height * 0.33], [radius * 0.72, height * 0.66], [radius * 0.31, height * 0.92], [0.03, height]];
  k.add(new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a, b)), 40), mat, x, y, z);
}
function chippedCourse(k: CityKit, mat: string, x: number, y: number, z: number, width: number, count: number, yaw = 0) {
  for (let i = 0; i < count; i++) {
    const local = -width / 2 + (i + 0.5) * width / count;
    k.box(mat, x + Math.cos(yaw) * local, y + Math.sin(i * 2.9) * 0.045, z - Math.sin(yaw) * local, width / count - 0.035, 0.36, 0.5, yaw, Math.sin(i * 3.2) * 0.025);
  }
}
function uprightOval(k: CityKit, mat: string, x: number, y: number, z: number, rx: number, ry: number, yaw = 0) {
  k.add(new THREE.TorusGeometry(1, 0.12, 7, 32), mat, x, y, z, rx, ry, 1, new THREE.Euler(0, yaw, 0));
}

/** Dali's rounded lane: https://fantasyanime.com/finalfantasy/ff9/screenshots/media/large/04%20-%20Toward%20Lindblum/ff9shot174.jpg
 * Mill edge: same gallery, ff9shot180.jpg. Route: https://shrines.rpgclassics.com/psx/ffix/dali.shtml */
function dali(k: CityKit): CityLayout {
  k.material('dali-wall', 'plaster', '#bebaa1', { roughness: 0.95 });
  k.material('dali-roof', 'slate', '#8c9589', { roughness: 0.9 });
  k.material('dali-grass', 'rock', '#657444', { roughness: 1 });
  k.material('dali-lane', 'paving', '#a7a998', { roughness: 0.88 });
  k.material('dali-cloth', 'plaster', '#ddd7b8', { roughness: 1 });
  const walkable = [rect(-2.8, 2.8, 10, 24), rect(-4.7, 2.8, 3, 11), rect(-4.7, 1, -8, 4), rect(-2.5, 5.5, -15, -7), rect(1, 7.5, -22, -14)];
  k.box('rock', 0, -3, -1, 46, 5.4, 70);
  k.box('dali-grass', 0, -0.2, -1, 44, 0.35, 66);
  walkable.forEach(r => floor(k, r, 'dali-lane'));
  // Closely packed rounded cottages, each with its entrance facing the lane.
  const cottages = [
    { x: 7.7, z: 17, r: 4.6, h: 5.3, a: -Math.PI / 2 },
    { x: -8.2, z: 14, r: 4.7, h: 4.9, a: Math.PI / 2 },
    { x: -10.2, z: -2, r: 4.8, h: 5.3, a: Math.PI / 2 },
    { x: 11.3, z: -5, r: 5.1, h: 4.5, a: -Math.PI / 2 },
    { x: 13.8, z: -21, r: 4.9, h: 5.2, a: -Math.PI / 2 },
  ];
  for (const { x, z, r, h, a } of cottages) {
    k.cylinder('stone', x, 0.5, z, r + 0.14, 1, r);
    k.cylinder('dali-wall', x, h / 2, z, r, h, r * 0.9);
    curvedRoof(k, 'dali-roof', x, h - 0.15, z, r + 0.5, r * 0.58);
    ring(k, 'trim', x, h - 0.1, z, r + 0.35, 0.16);
    const dx = Math.sin(a), dz = Math.cos(a);
    k.door(x + dx * (r + 0.08), 0, z + dz * (r + 0.08), 2, 3.4, a);
    uprightOval(k, 'timber', x + dx * (r + 0.12), 4.2, z + dz * (r + 0.12), 1.1, 0.56, a);
    k.box('timber', x + dx * (r + 0.15), 4.2, z + dz * (r + 0.15), 1.6, 0.6, 0.15, a);
    for (const s of [-1, 1]) {
      const angle = a + s * 0.65;
      k.window(x + Math.sin(angle) * (r - 0.03), 1.8, z + Math.cos(angle) * (r - 0.03), 0.85, 1.6, angle, false);
    }
    for (let course = 0; course < 2; course++) {
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        if (Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a))) < 0.35) continue;
        k.box('stone', x + Math.sin(angle) * r, 0.25 + course * 0.38, z + Math.cos(angle) * r, 1.2, 0.32, 0.22, angle);
      }
    }
    k.cylinder('stone', x + 1.3, h + 2, z - 1.2, 0.48, 2.2, 0.4);
    k.sphere('foliage', x - dx * 0.2 + Math.cos(a) * 3.8, 0.4, z + Math.sin(a) * 3.8, 1.25, 0.5, 0.7);
  }
  // The mill belongs to the lane's enclosure. It is not an isolated field tower.
  const mx = -5.1, mz = -20.5;
  k.cylinder('dali-wall', mx, 5.2, mz, 5.1, 10.4, 3.7);
  curvedRoof(k, 'dali-roof', mx, 10.2, mz, 4.2, 4.5);
  k.door(mx + 4.6, 0, mz + 1.7, 2.1, 3.8, Math.PI / 2 - 0.35);
  for (const y of [1.2, 6, 10]) ring(k, 'timber', mx, y, mz, 5.05 - y * 0.13, 0.15);
  const hub = V(mx, 10.7, mz + 4.4);
  k.sphere('iron', hub.x, hub.y, hub.z, 0.55, 0.55, 0.35);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 9 + i * Math.PI / 2, dx = Math.sin(a), dy = Math.cos(a);
    k.beam('timber', [hub.x, hub.y, hub.z], [hub.x + dx * 8, hub.y + dy * 8, hub.z], 0.24);
    k.box('dali-cloth', hub.x + dx * 5.8, hub.y + dy * 5.8, hub.z + 0.025, 1.55, 4.3, 0.06, 0, -a);
    for (let n = 0; n < 6; n++) {
      const t = 3.8 + n * 0.75;
      k.beam('timber', [hub.x + dx * t - dy * 0.85, hub.y + dy * t + dx * 0.85, hub.z + 0.08], [hub.x + dx * t + dy * 0.85, hub.y + dy * t - dx * 0.85, hub.z + 0.08], 0.065);
    }
  }
  // Rounded retaining walls and planted edges articulate the small bends.
  for (const [x, z, r] of [[5.8, 3.5, 2.3], [-7.4, 24, 2.2], [7.4, -28, 3.1]]) {
    k.cylinder('stone', x, 0.4, z, r, 0.8);
    k.cylinder('dali-grass', x, 0.82, z, r - 0.2, 0.05);
    k.sphere('foliage', x, 1.1, z, r * 0.9, 0.45, r * 0.7);
  }
  k.tree(7.5, 4, 14, 'broad');
  k.tree(-14, 5, 11, 'broad');
  k.box('stone', 4.25, 0.6, -22.65, 6.5, 1.2, 0.7);
  k.box('stone', 0, 0.55, 24.6, 6.2, 1.1, 0.7);
  k.lantern(3.3, 3.2, 17.8, '#e9be80');
  k.lantern(-4.9, 2.4, 1.5, '#e9be80');
  return { spawn: { x: 0, z: 21.5, yaw: 0.06, pitch: 0.04 }, walkable, sky: '#9cafb2', fog: '#b1b9a6', light: '#fff0cf', ambient: 1.2, weather: 'none', landmarks: [
    { id: 'dali-inn', name: 'The village lane', note: 'Rounded doorways and irregular stone paving wind between close-set homes.', x: 0, z: 16 },
    { id: 'dali-tree', name: 'Under the village tree', note: 'Grass grows into the little bends of the lane.', x: -1.5, z: 1 },
    { id: 'dali-mill', name: 'The windmill', note: 'The village mill rises directly above its narrow lane.', x: 3.5, z: -19 },
  ] };
}

/** Actual temple: https://www.rpgclassics.com/shrines/psx/ffix/Pics/Image2663.jpg
 * Lookout: https://www.rpgclassics.com/shrines/psx/ffix/Pics/Image2704.jpg
 * Route: https://shrines.rpgclassics.com/psx/ffix/lost.shtml */
function estoGaza(k: CityKit): CityLayout {
  k.material('esto-stone', 'stone', '#a9b4bf', { roughness: 0.73 });
  k.material('esto-snow', 'plaster', '#e0e7e8', { roughness: 0.96 });
  k.material('esto-roof', 'slate', '#8998a7', { roughness: 0.6 });
  k.material('esto-flame', 'windowDim', '#ffc05e', { emissive: new THREE.Color('#ffab42'), emissiveIntensity: 2.2 });
  const walkable = [rect(-8, 8, -2, 20), rect(-8, -5, -8, 1), rect(-13, -6, -7, -3), rect(-22, -16, -11, 1), rect(-24.8, -21.8, -8.2, -1.8), rect(-16.2, -13, -8.2, -1.8)];
  const heightAt = (x: number, z: number) => x <= -13 ? 2.4 : z >= -7 && z <= -3 ? clamp((-x - 6) / 7, 0, 1) * 2.4 : 0;
  floor(k, walkable[0], 'paving'); floor(k, walkable[1], 'paving');
  // The raised platform and the connecting flight deliberately keep elevation.
  for (let i = 0; i < 14; i++) {
    const top = (i + 1) / 14 * 2.4;
    k.box('esto-stone', -6.25 - i * 0.5, top / 2 - 0.15, -5, 0.5, top + 0.3, 4);
    k.box('esto-snow', -6.25 - i * 0.5, top + 0.018, -6.72, 0.48, 0.035, 0.45);
  }
  k.cylinder('esto-stone', -19, 1.8, -5, 7.15, 1.2);
  k.cylinder('paving', -19, 2.34, -5, 6.95, 0.12);
  // Semicircular, deep column-supported lookout as in the island-view screen.
  for (let i = 0; i < 22; i++) {
    const a = 0.38 + i / 21 * (Math.PI * 2 - 0.76);
    const x = -19 + Math.cos(a) * 6.85, z = -5 + Math.sin(a) * 6.85;
    k.cylinder('esto-stone', x, 2.95, z, 0.18, 1.1);
    k.box('esto-snow', x, 3.55, z, 0.48, 0.08, 0.48, -a);
    if (i < 21) {
      const b = 0.38 + (i + 1) / 21 * (Math.PI * 2 - 0.76);
      k.beam('esto-stone', [x, 3.49, z], [-19 + Math.cos(b) * 6.85, 3.49, -5 + Math.sin(b) * 6.85], 0.24);
    }
  }
  for (const [x, z] of [[-23, -8.5], [-23, -1.5], [-16, -8.5], [-16, -1.5]]) {
    k.cylinder('esto-stone', x, -11, z, 0.9, 25, 0.7);
    for (const y of [-20, -4, 0.8]) ring(k, 'trim', x, y, z, 1, 0.18);
  }
  k.water(-68, -26, -12, 190, 200, '#506d83');
  k.box('rock', 8, -14, 9, 30, 27, 40);
  // A curved low-domed temple, not the earlier invented alpine church.
  for (const [x, z, r, h] of [[0, -17, 9, 9.2], [-10.5, -14.5, 5, 7], [10.5, -14.5, 5, 7]]) {
    k.cylinder('esto-stone', x, h / 2, z, r, h);
    ring(k, 'trim', x, h, z, r + 0.1, 0.18);
    curvedRoof(k, 'esto-roof', x, h, z, r + 0.3, r * 0.42);
    for (let i = 0; i < 7; i++) {
      const a = -1.15 + i * 2.3 / 6;
      k.window(x + Math.sin(a) * (r + 0.04), 1, z + Math.cos(a) * (r + 0.04), 1.25, h - 2, a, false);
      const p = a + 0.14;
      k.cylinder('trim', x + Math.sin(p) * (r + 0.17), h / 2, z + Math.cos(p) * (r + 0.17), 0.17, h);
    }
  }
  k.door(0, 0, -7.85, 2.8, 6.3);
  k.window(0, 0.18, -7.8, 2.4, 5.8, 0, true);
  // Exterior cross-armed ornaments are kept still: their function is uncertain.
  for (const [x, z, y] of [[-10.5, -14.5, 9], [10.5, -14.5, 9], [18, -6, 7.3], [18, 4, 7.3]]) {
    k.cylinder('iron', x, y + 3.2, z, 0.13, 6.4);
    for (let n = 0; n < 4; n++) {
      const a = n * Math.PI / 2 + 0.45;
      k.beam('iron', [x, y + 5.6, z], [x + Math.sin(a) * 1.8, y + 5.6 + Math.cos(a) * 1.8, z], 0.24, 0.12);
    }
  }
  // Open colonnade to the right of the temple.
  for (let i = 0; i < 4; i++) {
    const z = -7 + i * 7;
    k.cylinder('esto-stone', 12, 3.5, z, 0.5, 7);
    ring(k, 'trim', 12, 0.35, z, 0.68, 0.15);
    ring(k, 'trim', 12, 6.8, z, 0.66, 0.15);
    if (i < 3) k.arch('esto-stone', 12, 4.2, z + 3.5, 6, 3.5, 0.8, Math.PI / 2);
  }
  k.box('esto-stone', 12, 7.9, 3.5, 1.1, 0.65, 29);
  k.box('esto-snow', 12, 8.27, 3.5, 1.3, 0.12, 29);
  const brazier = (x: number, z: number, base: number, h: number) => {
    k.cylinder('esto-stone', x, base + h / 2, z, 0.55, h, 0.42);
    ring(k, 'trim', x, base + h - 0.25, z, 0.75, 0.18);
    k.cylinder('iron', x, base + h + 0.13, z, 0.55, 0.45, 0.9);
    k.sphere('esto-flame', x, base + h + 0.65, z, 0.31, 0.7, 0.31);
    k.lantern(x, base + h + 0.55, z, '#ffbf66');
  };
  brazier(-25.45, -5, 2.4, 4.4); brazier(0, -17, 13, 4);
  k.box('esto-stone', 0, 0.5, 20.5, 17, 1, 0.7);
  for (let i = 0; i < 8; i++) {
    k.add(new THREE.IcosahedronGeometry(1, 1), 'esto-snow', 27 + i % 2 * 7, 10 + i * 3, -34 + i * 10, 13, 28, 13, new THREE.Euler(0, i * 0.7, 0));
    k.add(new THREE.IcosahedronGeometry(1, 0), 'esto-snow', -92 - i * 4, -13 + i % 3 * 3, -55 + i * 7, 7, 9 + i % 3 * 3, 5, new THREE.Euler(0, i, 0.25));
  }
  return { spawn: { x: 0, z: 17, yaw: 0, pitch: 0.08 }, walkable, heightAt, sky: '#9daec1', fog: '#a2b3c4', light: '#d9e9f6', ambient: 1.2, weather: 'snow', water: true, landmarks: [
    { id: 'esto-temple', name: 'Esto Gaza temple', note: 'A curved stone sanctuary with domes, tall recesses, and a burning brazier.', x: 0, z: 3 },
    { id: 'esto-steps', name: 'The terrace steps', note: 'A short flight leads outward from the temple.', x: -9.8, z: -5 },
    { id: 'esto-island', name: 'The Shimmering Island overlook', note: 'A column-supported balcony faces ice and open sea.', x: -21, z: -5 },
  ] };
}

/** Root approach: https://fantasyanime.com/finalfantasy/ff9/screenshots/media/large/15%20-%20Conde%20Pete/ff9shot632.jpg
 * Enclosed hall / shop: ff9shot633.jpg and ff9shot634.jpg in the same gallery. */
function condePetie(k: CityKit): CityLayout {
  k.material('conde-stone', 'stone', '#b9a576', { roughness: 0.94 });
  k.material('conde-carving', 'trim', '#9c8c62', { roughness: 0.96 });
  k.material('conde-root', 'timber', '#7d7951', { roughness: 1 });
  k.material('conde-dust', 'paving', '#b6a47c', { roughness: 1 });
  const heightAt = (_x: number, z: number) => clamp((24 - z) / 20, 0, 1) * 2.4;
  const walkable = [rect(-2.65, 2.65, 3.8, 24), rect(-2.65, 2.65, -8, 5), rect(-6.5, 6.5, -19, -7.7), rect(5, 11, -18, -11), rect(-10, -5, -14.5, -9.5)];
  // A broad root physically carries the rising worn path.
  tube(k, 'conde-root', [V(0, -4.9, 32), V(0, -4.54, 21), V(0, -2.62, 5), V(-2, -2.5, -20)], 4.5, 52);
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let i = 0; i <= 32; i++) {
    const z = 24 - i * 20.2 / 32;
    for (const x of [-2.7, 2.7]) { positions.push(x, heightAt(x, z), z); uvs.push(x / 3, z / 3); }
    if (i < 32) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
  k.add(geometry, 'conde-root', 0, 0.025, 0);
  walkable.slice(1).forEach(r => floor(k, r, 'conde-dust', 2.4));
  // Bark ridges hug the sides; the flatter worn crown stays navigable.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) tube(k, 'conde-root', [V(side * (3 + i * 0.3), -0.5 - i * 0.4, 27), V(side * (3.3 + i * 0.4), 1 - i * 0.3, 12), V(side * (5 + i), 0.7, -3), V(side * 14, 1, -12)], 0.18 + i * 0.04);
    tube(k, 'conde-root', [V(side * 1, -11, -10), V(side * 14, -3, -3), V(side * 31, -8, 0), V(side * 51, -23, -20)], 5.4, 48);
    k.box('conde-stone', side * 8, 6.7, -6.2, 10, 8.6, 3);
    k.box('conde-stone', side * 13.2, 6.6, -14.5, 1.3, 8.4, 18);
    tube(k, 'conde-root', [V(side * 15, -1, -4), V(side * 12.5, 5, -5.8), V(side * 10, 11.3, -6), V(side * 4, 13.3, -7)], 0.95);
    for (let course = 0; course < 18; course++) chippedCourse(k, 'conde-stone', side * 8, 2.65 + course * 0.45, -4.52, 9.8, 5);
    for (const z of [-11, -18]) {
      k.arch('conde-carving', side * 11.7, 2.4, z, 3.5, 4.2, 0.6, side * Math.PI / 2);
      k.lantern(side * 10.2, 4.8, z, '#f9cb80');
    }
  }
  k.arch('conde-carving', 0, 2.4, -4.45, 5.4, 6.4, 1.2);
  k.box('conde-stone', 0, 11.5, -6.2, 26, 5.8, 3);
  k.box('conde-stone', 0, 7.1, -23.2, 27, 9.4, 1.4);
  k.box('conde-stone', 0, 12, -14.5, 27, 1.4, 18);
  // Chunky carved triangular recesses establish the front's distinctive grammar.
  for (const [x, y, size] of [[-8, 8.3, 2.8], [6, 9.8, 3.7], [10.4, 5, 2], [-2, 11.8, 2.4]]) {
    const triangle = new THREE.Shape(); triangle.moveTo(-size / 2, 0); triangle.lineTo(0, size * 0.7); triangle.lineTo(size / 2, 0); triangle.closePath();
    k.add(new THREE.ShapeGeometry(triangle), 'darkStone', x, y, -4.48);
    k.beam('conde-carving', [x - size / 2, y, -4.35], [x, y + size * 0.7, -4.35], 0.24);
    k.beam('conde-carving', [x + size / 2, y, -4.35], [x, y + size * 0.7, -4.35], 0.24);
    k.box('conde-carving', x, y, -4.35, size, 0.25, 0.35);
  }
  // Upper masses are broken, root-braced stone: no pitched-roof village skyline.
  for (let i = 0; i < 9; i++) k.box('conde-stone', -11.5 + i * 2.8, 14.6 + Math.sin(i * 2.1) * 0.65, -7, 2.6, 2 + i % 3 * 0.6, 5, Math.sin(i) * 0.05);
  tube(k, 'conde-root', [V(-12, 14, -8), V(-3, 16, -11), V(8, 17, -14), V(20, 18.5, -13)], 1.8);
  // A small market corner and its real side stair stop outside the walking area.
  k.box('timber', 10.7, 3.1, -19.5, 4, 1.4, 2.2);
  k.box('timber', -10.6, 3.1, -16.8, 3.5, 1.4, 2);
  for (let i = 0; i < 7; i++) {
    k.sphere(i % 2 ? 'leafLight' : 'gold', 9.4 + i % 4 * 0.65, 3.95, -19.2 - Math.floor(i / 4) * 0.65, 0.25, 0.19, 0.25);
    k.box('conde-stone', -8.8, 2.55 + i * 0.21, -18 - i * 0.55, 4, 0.3 + i * 0.42, 0.55);
  }
  for (const x of [-6.8, 6.8]) tube(k, 'conde-root', [V(x, 2.4, -19), V(x * 1.2, 6.3, -18), V(x * 0.7, 10.5, -16), V(0, 11.7, -15)], 0.52);
  k.box('conde-stone', 0, 0.25, 24.5, 5.7, 0.5, 0.7);
  for (let i = 0; i < 7; i++) k.add(new THREE.IcosahedronGeometry(1, 1), 'rock', -48 + i * 17, -26, -62 - i % 2 * 22, 18, 24 + i % 3 * 6, 20);
  return { spawn: { x: 0, z: 21, yaw: 0, pitch: 0.12 }, walkable, heightAt, sky: '#a8c6d1', fog: '#b8c1b1', light: '#fff1c9', ambient: 1.15, weather: 'none', landmarks: [
    { id: 'conde-root', name: 'The giant-root approach', note: 'The settlement is carried between enormous weathered roots.', x: 0, z: 14 },
    { id: 'conde-entry', name: 'The carved entrance', note: 'Rough blocks, triangular carvings, and root braces enclose the doorway.', x: 0, z: 0 },
    { id: 'conde-hall', name: 'The market hall', note: 'A compact warm stone passage opens toward small market corners.', x: 3, z: -13 },
  ] };
}

/** Fountain: https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00749-Madain-Sari-Libra-Stellazzio.webp
 * Circular Eidolon enclosure: https://fantasyanime.com/finalfantasy/ff9/screenshots/media/large/16%20-%20Madain%20Sari/ff9shot679.jpg
 * Ruined tapered masses: same gallery, ff9shot675.jpg. */
function madainSari(k: CityKit): CityLayout {
  k.material('madain-stone', 'stone', '#b88c56', { roughness: 0.96 });
  k.material('madain-edge', 'trim', '#d1af75', { roughness: 0.92 });
  k.material('madain-floor', 'paving', '#b59867', { roughness: 0.9 });
  k.material('madain-mural', 'plaster', '#82755a', { roughness: 1 });
  k.material('madain-sand', 'rock', '#a78553', { roughness: 1 });
  const walkable = [rect(-8, -2.8, 8, 23), rect(2.8, 8, 8, 23), rect(-2.9, 2.9, 17.85, 23), rect(-2.9, 2.9, 8, 12.15), rect(-2.2, 2.2, -10, 8.5), rect(-4.8, 4.8, -18.7, -9.3)];
  k.box('rock', 0, -7, 2, 50, 13.5, 82);
  k.box('madain-sand', 0, -0.2, 2, 46, 0.35, 76);
  k.cylinder('madain-floor', 0, -0.2, 15, 11.5, 0.4);
  floor(k, walkable[4], 'madain-floor');
  k.cylinder('madain-floor', 0, -0.2, -14, 10.7, 0.4);
  // Broken circular fountain: its missing rim is part of the orientation cue.
  k.cylinder('madain-stone', 0, 0.3, 15, 2.45, 0.6);
  k.cylinder('darkStone', 0, 0.63, 15, 2.05, 0.08);
  k.cylinder('madain-edge', 0, 1.5, 15, 0.65, 2.3, 0.48);
  k.cone('madain-edge', 0, 3.4, 15, 0.7, 1.9);
  for (let i = 0; i < 15; i++) {
    const a = 0.55 + i / 15 * Math.PI * 1.65;
    const x = Math.sin(a) * 2.25, z = 15 + Math.cos(a) * 2.25;
    k.box('madain-edge', x, 0.95, z, 0.78, 0.85, 0.35, a);
    uprightOval(k, 'madain-stone', x + Math.sin(a) * 0.19, 0.95, z + Math.cos(a) * 0.19, 0.27, 0.3, a);
  }
  ring(k, 'madain-edge', 0, 2.5, 15, 0.57, 0.12);
  // Ruins retain the game's tapered/rounded masses and circular openings.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (12.5 + i % 2 * 1.5), z = 18 - i * 12, h = 7.2 + i * 1.1;
      k.cylinder('madain-stone', x, h / 2, z, 4.6, h, 3.4);
      k.cone('madain-stone', x - 0.8, h + 1.5, z - 0.6, 3.8, 4.5);
      k.box('madain-edge', x + side * 1.6, h + 0.5, z + 1, 2.4, 2.2, 3, side * 0.3, -side * 0.25);
      for (const y of [1.5, 3.5, 5.5]) ring(k, 'madain-edge', x, y, z, 4.6 - y * 0.15, 0.13);
      for (const y of [2.6, 5]) {
        const yaw = -side * Math.PI / 2, px = x - side * (4.6 - y * 0.15 + 0.07);
        k.add(new THREE.CircleGeometry(0.7, 28), 'darkStone', px, y, z, 1, 1, 1, new THREE.Euler(0, yaw, 0));
        uprightOval(k, 'madain-edge', px - side * 0.06, y, z, 0.8, 0.8, yaw);
      }
      for (let n = 0; n < 4; n++) k.box('madain-stone', side * (8.8 + n * 0.65), 0.35 + n % 2 * 0.25, z + 3.5 + n * 0.5, 0.9, 0.65, 1.2, n * 0.5, n * 0.08);
    }
    k.box('madain-stone', side * 3.1, 1.8, 1.5, 1.5, 3.6, 13.5);
    for (let i = 0; i < 8; i++) k.box('madain-edge', side * 3.1, 3.7 + Math.sin(i * 2.8) * 0.25, -4.4 + i * 1.6, 1.5, 0.6, 1.5, 0, Math.sin(i) * 0.12);
  }
  // Surrounding wall with an open southern entry; repeated cap heights are
  // intentionally broken rather than a complete, pristine circular monument.
  const r = 11.1, count = 35;
  for (let i = 0; i < count; i++) {
    const a = 0.29 + i / (count - 1) * (Math.PI * 2 - 0.58);
    const x = Math.sin(a) * r, z = -14 + Math.cos(a) * r, h = 8.7 + Math.sin(i * 1.9) * 0.8;
    k.box('madain-stone', x, h / 2, z, 2.05, h, 0.85, a);
    for (const y of [1.3, 4.8, 7.5]) k.box('madain-edge', x, y, z, 2.1, 0.16, 0.95, a);
    k.box('madain-edge', x, h + 0.17, z, 2, 0.6, 1, a, Math.sin(i) * 0.09);
    // Restrained original faded relief gestures, never source-image textures.
    if (i % 5 === 2) {
      const inward = (lx: number, y: number, lz = -0.48): [number, number, number] => [x + Math.cos(a) * lx + Math.sin(a) * lz, y, z - Math.sin(a) * lx + Math.cos(a) * lz];
      const p = inward(0, 4.8);
      k.sphere('madain-mural', p[0], p[1], p[2], 0.3, 0.65, 0.07);
      for (const s of [-1, 1]) {
        k.beam('madain-mural', inward(0, 4.7), inward(s * 0.8, 6.1), 0.09, 0.045);
        k.beam('madain-mural', inward(s * 0.8, 6.1), inward(s * 0.5, 3.8), 0.08, 0.04);
        k.beam('madain-mural', inward(0, 4.2), inward(s * 0.5, 2.7), 0.1, 0.04);
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3, x = Math.sin(a) * 6.4, z = -14 + Math.cos(a) * 6.4;
    k.cylinder('madain-stone', x, 2.8, z, 0.63, 5.6, 0.53);
    for (const y of [0.18, 1.6, 3.9, 5.5]) ring(k, 'madain-edge', x, y, z, 0.68, 0.13);
    k.cylinder('madain-edge', x, 5.62, z, 0.79, 0.23);
    for (let n = 0; n < 8; n++) {
      const b = n * Math.PI / 4;
      k.beam('madain-stone', [x, 5.75, z], [x + Math.sin(b) * 0.73, 5.75, z + Math.cos(b) * 0.73], 0.055, 0.035);
    }
  }
  // Flat engraved center remains walkable, keeping the ritual enclosure legible.
  for (const radius of [0.7, 1.3, 1.65]) ring(k, 'madain-mural', 0, 0.03, -14, radius, 0.025);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    k.beam('madain-mural', [Math.sin(a) * 0.7, 0.03, -14 + Math.cos(a) * 0.7], [Math.sin(a) * 1.65, 0.03, -14 + Math.cos(a) * 1.65], 0.035, 0.025);
  }
  k.box('madain-stone', 0, 0.55, 23.6, 17, 1.1, 0.8);
  return { spawn: { x: 0, z: 21, yaw: 0, pitch: 0.04 }, walkable, sky: '#b7b4bc', fog: '#c0ac8c', light: '#ffe1a7', ambient: 1.15, weather: 'dust', landmarks: [
    { id: 'madain-fountain', name: 'The broken fountain', note: 'A carved fountain anchors the village’s warm stone ruins.', x: 4, z: 17 },
    { id: 'madain-passage', name: 'The ruined passage', note: 'Eroded masonry narrows toward the ceremonial enclosure.', x: 0, z: 2 },
    { id: 'madain-wall', name: 'The Eidolon Wall', note: 'Six weathered columns stand inside the surrounding circular wall.', x: 0, z: -14 },
  ] };
}

export function buildRuralCity(id: string, k: CityKit): CityLayout | null {
  if (id === 'dali') return dali(k);
  if (id === 'esto-gaza') return estoGaza(k);
  if (id === 'conde-petie') return condePetie(k);
  if (id === 'madain-sari') return madainSari(k);
  return null;
}
