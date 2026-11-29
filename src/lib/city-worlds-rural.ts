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
// These small variations are authored construction detail, not sampled game
// assets. Shared corner positions keep the stone solid while softening edges.
function wornBlock(k: CityKit, mat: string, x: number, y: number, z: number, w: number, h: number, d: number, seed = 0, yaw = 0) {
  const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
    const n = Math.sin(px * 2.7 + py * 4.1 + pz * 3.3 + seed * 2.1);
    const bevel = 0.92 + n * 0.045;
    p.setXYZ(i, px * bevel, py * (0.97 + n * 0.025), pz * bevel);
  }
  g.computeVertexNormals(); k.add(g, mat, x, y, z, 1, 1, 1, new THREE.Euler(0, yaw, Math.sin(seed) * 0.025));
}
function gnarledRoot(k: CityKit, points: THREE.Vector3[], radii: number[], phase: number) {
  const curve = new THREE.CatmullRomCurve3(points), segments = 56, sides = 16;
  const g = new THREE.TubeGeometry(curve, segments, 1, sides, false), p = g.getAttribute('position');
  for (let row = 0; row <= segments; row++) {
    const t = row / segments, center = curve.getPointAt(t), sample = t * (radii.length - 1);
    const lower = Math.floor(sample), radius = THREE.MathUtils.lerp(radii[lower], radii[Math.min(lower + 1, radii.length - 1)], sample - lower);
    for (let col = 0; col <= sides; col++) {
      const i = row * (sides + 1) + col, a = col / sides * Math.PI * 2;
      const lobes = 1 + Math.sin(a * 5 + phase + t * 3) * 0.115 + Math.cos(a * 9 - t * 8) * 0.035;
      const knot = 1 + Math.pow(Math.max(0, Math.sin(t * 13 + phase)), 6) * 0.11;
      p.setXYZ(i, center.x + (p.getX(i) - center.x) * radius * lobes * knot,
        center.y + (p.getY(i) - center.y) * radius * lobes,
        center.z + (p.getZ(i) - center.z) * radius * lobes * knot);
    }
  }
  g.computeVertexNormals(); k.add(g, 'conde-root', 0, 0, 0);
}
function safeMargin(regions: WalkRect[], x: number, z: number, radius: number) {
  return regions.every(r => x + radius < r.minX || x - radius > r.maxX || z + radius < r.minZ || z - radius > r.maxZ);
}
function vessel(k: CityKit, mat: string, x: number, y: number, z: number, size = 0.5) {
  const profile = [[0.26, 0], [0.43, 0.12], [0.5, 0.52], [0.34, 0.79], [0.24, 0.86], [0.27, 0.94], [0.19, 0.94], [0.18, 0.82], [0.29, 0.74], [0.34, 0.2]];
  k.add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 20), mat, x, y, z, size, size, size);
}

/** A hollow, fractured wall, with asymmetric loss and no intact conical roof. */
function ruinedShell(k: CityKit, x: number, z: number, r: number, height: number, seed: number, facing: number) {
  const gap = 0.5 + (seed % 3) * 0.16, start = facing + gap / 2;
  const sweep = Math.PI * 2 - gap;
  const profile = [[r, 0], [r * 1.025, height * 0.16], [r * 0.9, height * 0.58], [r * 0.72, height],
    [r * 0.72 - 0.7, height], [r * 0.9 - 0.65, height * 0.58], [r * 1.025 - 0.75, height * 0.16], [r - 0.75, 0], [r, 0]];
  const top = (a: number) => {
    const fracture = Math.sin(a * 3 + seed) * 0.075 + Math.sin(a * 5 - seed * 0.6) * 0.035;
    const notch = Math.pow(Math.max(0, Math.cos(a - facing - 0.45)), 4) * 0.22;
    return height * (0.78 + fracture - notch);
  };
  const outerRadius = (v: number) => r * (v < 0.16 ? THREE.MathUtils.lerp(1, 1.025, v / 0.16)
    : v < 0.58 ? THREE.MathUtils.lerp(1.025, 0.9, (v - 0.16) / 0.42)
      : THREE.MathUtils.lerp(0.9, 0.72, (v - 0.58) / 0.42));
  const g = new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a, b)), 64, start, sweep);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), a = Math.atan2(px, pz), v = py / height;
    const wear = 1 + Math.sin(a * 13 + v * 4 + seed) * 0.023;
    p.setXYZ(i, px * wear + v * v * Math.sin(seed) * 0.65, v * top(a), pz * wear);
  }
  g.computeVertexNormals(); k.add(g, 'madain-stone', x, 0, z);
  // Interrupted courses follow the actual shell deformation. Fixed-height
  // bands would float away from the wall where its top is broken down.
  for (let row = 0; row < 7; row++) for (let i = 0; i < 26; i++) {
    const a = start + (i + 0.5) / 26 * sweep, v = 0.1 + row * 0.1, y = top(a) * v;
    if ((i + row * 3 + seed) % 7 === 0) continue;
    const wear = 1 + Math.sin(a * 13 + v * 4 + seed) * 0.023;
    const radius = outerRadius(v) * wear - 0.05;
    wornBlock(k, row % 3 ? 'madain-stone' : 'madain-edge', x + Math.sin(a) * radius + v * v * Math.sin(seed) * 0.65,
      y, z + Math.cos(a) * radius, radius * sweep / 26 * 0.86, 0.2 + (i % 3) * 0.035, 0.25, seed + i + row, a);
  }
}

/** Dali's rounded lane: https://fantasyanime.com/finalfantasy/ff9/screenshots/media/large/04%20-%20Toward%20Lindblum/ff9shot174.jpg
 * Mill edge: same gallery, ff9shot180.jpg. Route: https://shrines.rpgclassics.com/psx/ffix/dali.shtml */
function dali(k: CityKit): CityLayout {
  k.material('dali-wall', 'plaster', '#bebaa1', { roughness: 0.95 });
  k.material('dali-roof', 'slate', '#8c9589', { roughness: 0.9 });
  k.material('dali-grass', 'rock', '#657444', { roughness: 1 });
  k.material('dali-lane', 'paving', '#a7a998', { roughness: 0.88 });
  k.material('dali-cloth', 'plaster', '#ddd7b8', { roughness: 1 });
  k.material('dali-pot', 'plaster', '#a18d71', { roughness: 0.92 });
  k.material('dali-moss', 'rock', '#707a4e', { roughness: 1 });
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
  for (const [cottageIndex, { x, z, r, h, a }] of cottages.entries()) {
    k.cylinder('stone', x, 0.5, z, r + 0.14, 1, r);
    const wallProfile = [[r, 0], [r * 1.015, h * 0.2], [r * 0.98, h * 0.65], [r * 0.9, h]];
    k.add(new THREE.LatheGeometry(wallProfile.map(([r, y]) => new THREE.Vector2(r, y)), 40), 'dali-wall', x, 0, z);
    curvedRoof(k, 'dali-roof', x, h - 0.15, z, r + 0.5, r * 0.58);
    ring(k, 'trim', x, h - 0.1, z, r + 0.35, 0.16);
    const dx = Math.sin(a), dz = Math.cos(a);
    k.door(x + dx * (r + 0.08), 0, z + dz * (r + 0.08), 2, 3.4, a);
    uprightOval(k, 'timber', x + dx * (r + 0.12), 4.2, z + dz * (r + 0.12), 1.1, 0.56, a);
    k.box('timber', x + dx * (r + 0.15), 4.2, z + dz * (r + 0.15), 1.6, 0.6, 0.15, a);
    for (const s of [-1, 1]) {
      const angle = a + s * 0.65;
      const wx = x + Math.sin(angle) * (r - 0.03), wz = z + Math.cos(angle) * (r - 0.03);
      k.window(wx, 1.8, wz, 0.85, 1.6, angle, false);
      // Open, slatted shutters cast small shadows on the deep curved plaster.
      // Their uneven angles are construction detail, not a new facade type.
      for (const shutterSide of [-1, 1]) {
        const shutterYaw = angle + shutterSide * 0.48;
        const sx = wx + Math.cos(angle) * shutterSide * 0.66 + Math.sin(angle) * 0.09;
        const sz = wz - Math.sin(angle) * shutterSide * 0.66 + Math.cos(angle) * 0.09;
        for (let slat = 0; slat < 7; slat++) k.box('timber', sx, 1.96 + slat * 0.19, sz, 0.43, 0.15, 0.065, shutterYaw);
        for (const brace of [-0.17, 0.17]) k.box('darkStone', sx + Math.cos(shutterYaw) * brace, 2.53,
          sz - Math.sin(shutterYaw) * brace, 0.035, 1.4, 0.06, shutterYaw);
      }
      k.box('stone', wx + Math.sin(angle) * 0.2, 1.62, wz + Math.cos(angle) * 0.2, 1.42, 0.18, 0.62, angle);
    }
    for (let course = 0; course < 2; course++) {
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        if (Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a))) < 0.35) continue;
        k.box('stone', x + Math.sin(angle) * r, 0.25 + course * 0.38, z + Math.cos(angle) * r, 1.2, 0.32, 0.22, angle);
      }
    }
    k.cylinder('stone', x + 1.3, h + 2, z - 1.2, 0.48, 2.2, 0.4);
    ring(k, 'darkStone', x + 1.3, h + 3.05, z - 1.2, 0.45, 0.1);
    // The low roofs curve over substantial eaves. Overlapping slate courses and
    // sparse radial seams follow that curve rather than adding a generic gable.
    for (let course = 0; course < 6; course++) {
      const t = course / 6, rr = (r + 0.5) * (1 - Math.pow(t, 1.7) * 0.88);
      ring(k, course % 2 ? 'dali-roof' : 'darkStone', x, h + t * r * 0.58, z, rr, 0.045);
    }
    for (let n = 0; n < 12; n++) {
      const angle = n * Math.PI / 6 + cottageIndex * 0.11;
      tube(k, 'dali-roof', [V(x + Math.sin(angle) * (r + 0.48), h, z + Math.cos(angle) * (r + 0.48)),
        V(x + Math.sin(angle) * r * 0.8, h + r * 0.3, z + Math.cos(angle) * r * 0.8),
        V(x + Math.sin(angle) * r * 0.25, h + r * 0.54, z + Math.cos(angle) * r * 0.25)], 0.045, 12);
    }
    for (let n = 0; n < 11; n++) {
      const angle = a + 0.48 + n * 0.47, y = 0.5 + n % 3 * 0.65;
      wornBlock(k, n % 4 ? 'stone' : 'dali-moss', x + Math.sin(angle) * (r + 0.05), y, z + Math.cos(angle) * (r + 0.05),
        0.5 + n % 3 * 0.2, 0.3 + n % 2 * 0.18, 0.15, n + cottageIndex, angle);
    }
    const sideAngle = a + 0.47, potX = x + Math.sin(sideAngle) * (r + 0.7), potZ = z + Math.cos(sideAngle) * (r + 0.7);
    if (safeMargin(walkable, potX, potZ, 0.5)) {
      vessel(k, 'dali-pot', potX, 0, potZ, 0.85);
      vessel(k, 'dali-pot', potX + Math.cos(a) * 0.48, 0, potZ - Math.sin(a) * 0.48, 0.5);
    }
    // Individual lintel stones and a shallow worn threshold give the doors mass.
    for (let n = 0; n < 9; n++) {
      const arc = n / 8 * Math.PI, lx = Math.cos(arc) * 1.16, yy = 2.4 + Math.sin(arc) * 1.16;
      wornBlock(k, 'stone', x + dx * (r + 0.2) + Math.cos(a) * lx, yy, z + dz * (r + 0.2) - Math.sin(a) * lx, 0.4, 0.42, 0.3, n, a);
    }
    k.sphere('foliage', x - dx * 0.2 + Math.cos(a) * 3.8, 0.4, z + Math.sin(a) * 3.8, 1.25, 0.5, 0.7);
    // Short projecting brackets and round wooden signs sit high beside the
    // doorways. No legible name reveals the answer in the guessing mode.
    if (cottageIndex < 3) {
      const sx = x + dx * (r + 0.62) + Math.cos(a) * 1.48;
      const sz = z + dz * (r + 0.62) - Math.sin(a) * 1.48;
      k.beam('iron', [sx - dx * 0.65, 3.7, sz - dz * 0.65], [sx + dx * 0.42, 3.7, sz + dz * 0.42], 0.065);
      k.beam('iron', [sx - dx * 0.65, 3.26, sz - dz * 0.65], [sx + dx * 0.25, 3.7, sz + dz * 0.25], 0.045);
      k.add(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 24), 'timber', sx + dx * 0.22, 3.06, sz + dz * 0.22,
        1, 1, 1, new THREE.Euler(Math.PI / 2, a, 0, 'YXZ'));
      ring(k, 'iron', sx + dx * 0.22, 3.61, sz + dz * 0.22, 0.075, 0.02, true);
    }
  }
  // The mill belongs to the lane's enclosure. It is not an isolated field tower.
  const mx = -5.1, mz = -20.5;
  k.cylinder('dali-wall', mx, 5.2, mz, 5.1, 10.4, 3.7);
  curvedRoof(k, 'dali-roof', mx, 10.2, mz, 4.2, 4.5);
  k.door(mx + 4.6, 0, mz + 1.7, 2.1, 3.8, Math.PI / 2 - 0.35);
  for (const y of [1.2, 6, 10]) ring(k, 'timber', mx, y, mz, 5.05 - y * 0.13, 0.15);
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9, radius = 4.45;
    k.beam('timber', [mx + Math.sin(a) * 4.85, 1.2, mz + Math.cos(a) * 4.85],
      [mx + Math.sin(a) * radius, 6, mz + Math.cos(a) * radius], 0.1, 0.14);
    if (i % 3 === 0) k.window(mx + Math.sin(a) * 4.22, 7.1, mz + Math.cos(a) * 4.22, 0.62, 1.2, a, false);
  }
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
  // Broken lane margins grow into the grass, while every raised stone and plant
  // remains outside the existing walking rectangles.
  for (let i = 0; i < 90; i++) {
    const z = 23 - i * 0.52, side = i % 2 ? -1 : 1;
    const near = walkable.filter(r => z >= r.minZ && z <= r.maxZ);
    if (!near.length) continue;
    const x = side < 0 ? Math.min(...near.map(r => r.minX)) - 0.42 : Math.max(...near.map(r => r.maxX)) + 0.42;
    if (!safeMargin(walkable, x, z, 0.28)) continue;
    wornBlock(k, i % 5 ? 'stone' : 'dali-moss', x, 0.1 + i % 3 * 0.04, z, 0.45, 0.28, 0.5, i, i * 0.33);
    if (i % 3 === 0) for (let blade = 0; blade < 4; blade++) {
      const g = new THREE.ConeGeometry(0.035, 0.3 + blade * 0.035, 3);
      k.add(g, 'dali-grass', x + side * 0.23 + blade * 0.035, 0.19, z + Math.sin(blade) * 0.13,
        1, 1, 1, new THREE.Euler(0.1, blade, side * 0.18));
    }
  }
  // The mill's grain sacks and timber bin occupy its own foundation, off lane.
  for (let i = 0; i < 4; i++) {
    k.sphere('dali-cloth', -0.25 - i % 2 * 0.75, 0.43 + Math.floor(i / 2) * 0.24, -23.8 - i % 2 * 0.5, 0.38, 0.52, 0.32);
    ring(k, 'timber', -0.25 - i % 2 * 0.75, 0.88 + Math.floor(i / 2) * 0.24, -23.8 - i % 2 * 0.5, 0.16, 0.025);
  }
  for (let n = 0; n < 5; n++) k.box('timber', 9.25, 0.18 + n * 0.17, -12.8, 2.1, 0.13, 0.12);
  for (const x of [8.25, 10.25]) k.box('timber', x, 0.5, -12.8, 0.13, 1, 0.2);
  // Low secondary dwellings and trees close reverse views without inventing a
  // second traversable street beyond the screenshot's compact village lane.
  for (const [x, z, r, h] of [[-17, 26, 4.2, 4.1], [17, 28, 4.8, 4.4], [-18, -30, 4.4, 5.2], [18, -34, 5.1, 4.2]]) {
    wornBlock(k, 'rock', x, -3.2, z, r * 2.7, 6.3, r * 2.7, x + z, 0.12);
    wornBlock(k, 'dali-grass', x, -0.22, z, r * 2.5, 0.35, r * 2.5, x - z, 0.12);
    k.cylinder('dali-wall', x, h / 2, z, r, h, r * 0.92); curvedRoof(k, 'dali-roof', x, h, z, r + 0.4, 2.5);
  }
  k.tree(-23, -18, 14, 'broad'); k.tree(23, 9, 12, 'broad');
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
  k.material('esto-shadow', 'stone', '#708391', { roughness: 0.87 });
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
    for (let n = 0; n < 8; n++) {
      const a = n * Math.PI / 4;
      k.beam('esto-shadow', [x + Math.sin(a) * 0.85, -20, z + Math.cos(a) * 0.85],
        [x + Math.sin(a) * 0.72, 0.6, z + Math.cos(a) * 0.72], 0.06, 0.045);
    }
    k.cylinder('esto-stone', x, 0.85, z, 1.15, 0.55, 1.4);
  }
  k.water(-68, -26, -12, 190, 200, '#506d83');
  k.box('rock', 8, -14, 9, 30, 27, 40);
  // Layered cliff faces meet the terrace instead of presenting one cuboid face.
  for (let i = 0; i < 15; i++) {
    const z = -9 + i * 2.8;
    wornBlock(k, 'rock', -9.6 - Math.sin(i * 1.4) * 0.9, -14, z, 4.5, 24 + i % 4 * 0.5, 4.1, i, 0.14);
    if (z > 2 && z < 19) {
      wornBlock(k, 'esto-stone', -8.5, 0.5, z, 0.8, 1, 2.7, i);
      k.sphere('esto-snow', -8.5, 1.02, z, 0.45, 0.07, 1.4);
    }
  }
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
      for (const yy of [0.3, h - 0.25]) k.cylinder('trim', x + Math.sin(p) * (r + 0.17), yy, z + Math.cos(p) * (r + 0.17), 0.31, 0.24);
      const sillX = x + Math.sin(a) * (r + 0.3), sillZ = z + Math.cos(a) * (r + 0.3);
      k.box('esto-stone', sillX, 0.78, sillZ, 1.8, 0.3, 0.6, a);
      k.sphere('esto-snow', sillX, 0.98, sillZ, 0.82, 0.07, 0.34);
    }
    // Curved masonry bands, radial lead seams, and snow held on the sheltered
    // eaves preserve the low domes and repetitive tall-window composition.
    for (const yy of [0.45, h * 0.44, h - 0.4]) ring(k, 'esto-shadow', x, yy, z, r + 0.02, 0.045);
    for (let n = 0; n < 18; n++) {
      const a = n * Math.PI / 9;
      tube(k, 'esto-shadow', [V(x + Math.sin(a) * (r + 0.3), h + 0.04, z + Math.cos(a) * (r + 0.3)),
        V(x + Math.sin(a) * r * 0.75, h + r * 0.24, z + Math.cos(a) * r * 0.75),
        V(x + Math.sin(a) * r * 0.13, h + r * 0.41, z + Math.cos(a) * r * 0.13)], 0.045, 14);
      if (n % 3 !== 1) k.sphere('esto-snow', x + Math.sin(a) * (r + 0.24), h + 0.08, z + Math.cos(a) * (r + 0.24), 0.8, 0.1, 0.55);
      wornBlock(k, 'esto-stone', x + Math.sin(a) * (r + 0.09), 0.38, z + Math.cos(a) * (r + 0.09), r * 0.33, 0.65, 0.3, n, a);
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
    k.cylinder('esto-stone', 12, 6.5, z, 0.52, 0.45, 0.85);
    for (let n = 0; n < 10; n++) {
      const a = n * Math.PI / 5;
      k.beam('esto-shadow', [12 + Math.sin(a) * 0.51, 0.7, z + Math.cos(a) * 0.51], [12 + Math.sin(a) * 0.51, 6.2, z + Math.cos(a) * 0.51], 0.035);
    }
    if (i < 3) k.arch('esto-stone', 12, 4.2, z + 3.5, 6, 3.5, 0.8, Math.PI / 2);
  }
  k.box('esto-stone', 12, 7.9, 3.5, 1.1, 0.65, 29);
  k.box('esto-snow', 12, 8.27, 3.5, 1.3, 0.12, 29);
  for (let i = 0; i < 11; i++) {
    const z = -9 + i * 2.5;
    k.box('esto-stone', 11.35, 7.48, z, 0.42, 0.5, 0.6);
    k.sphere('esto-snow', 12.1, 8.35, z + 0.3, 0.66, 0.14, 1.1);
  }
  // Closely spaced cornice joints and tapering ice make the sheltered, snowy
  // colonnade read at walking height. Ice hangs off route, below the snow caps.
  for (let i = 0; i < 54; i++) {
    const z = -10.1 + i * 0.53, h = 0.22 + (i % 7) * 0.095;
    k.box('esto-shadow', 11.42, 7.92, z, 0.025, 0.43, 0.024);
    if (i % 3 !== 0) k.add(new THREE.ConeGeometry(0.035 + i % 3 * 0.012, h, 5), 'esto-snow', 11.4,
      7.59 - h / 2, z + 0.12, 1, 1, 1, new THREE.Euler(Math.PI, 0, 0));
  }
  for (let i = 0; i < 16; i++) {
    const a = 0.5 + i * (Math.PI * 2 - 1) / 15;
    const x = -19 + Math.cos(a) * 6.8, z = -5 + Math.sin(a) * 6.8;
    for (const side of [-1, 1]) k.beam('esto-shadow', [x - Math.sin(a) * side * 0.12, 2.55, z + Math.cos(a) * side * 0.12],
      [x - Math.sin(a) * side * 0.12, 3.36, z + Math.cos(a) * side * 0.12], 0.025);
    const h = 0.2 + i % 4 * 0.07;
    k.add(new THREE.ConeGeometry(0.04, h, 5), 'esto-snow', x + Math.cos(a) * 0.19, 3.44 - h / 2,
      z + Math.sin(a) * 0.19, 1, 1, 1, new THREE.Euler(Math.PI, 0, 0));
  }
  // Low side rails follow the actual stair rise, leaving its four-meter width.
  for (const z of [-7.3, -2.7]) {
    for (let i = 3; i < 8; i++) {
      const x = -6 - i, base = clamp(i / 7, 0, 1) * 2.4;
      k.cylinder('esto-stone', x, base + 0.5, z, 0.14, 1);
      k.cylinder('esto-snow', x, base + 1.03, z, 0.2, 0.07);
      if (i < 7) k.beam('esto-stone', [x, base + 0.94, z], [x - 1, (i + 1) / 7 * 2.4 + 0.94, z], 0.15);
    }
  }
  const brazier = (x: number, z: number, base: number, h: number) => {
    k.cylinder('esto-stone', x, base + h / 2, z, 0.55, h, 0.42);
    ring(k, 'trim', x, base + h - 0.25, z, 0.75, 0.18);
    k.cylinder('iron', x, base + h + 0.13, z, 0.55, 0.45, 0.9);
    k.sphere('esto-flame', x, base + h + 0.65, z, 0.31, 0.7, 0.31);
    for (let n = 0; n < 8; n++) {
      const a = n * Math.PI / 4;
      k.beam('iron', [x + Math.sin(a) * 0.45, base + h - 0.1, z + Math.cos(a) * 0.45],
        [x + Math.sin(a) * 0.82, base + h + 0.6, z + Math.cos(a) * 0.82], 0.09);
      if (n % 2 === 0) k.sphere('esto-flame', x + Math.sin(a) * 0.24, base + h + 0.72, z + Math.cos(a) * 0.24, 0.12, 0.45 + n * 0.025, 0.11);
    }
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
  k.material('conde-root-ridge', 'timber', '#918862', { roughness: 1 });
  k.material('conde-moss', 'rock', '#77754b', { roughness: 1 });
  k.material('conde-ochre', 'stone', '#9d865c', { roughness: 0.97 });
  k.material('conde-foundation', 'stone', '#716244', { roughness: 1 });
  k.material('conde-cloth', 'plaster', '#9b7955', { roughness: 1, side: THREE.DoubleSide });
  const heightAt = (_x: number, z: number) => clamp((24 - z) / 20, 0, 1) * 2.4;
  const walkable = [rect(-2.65, 2.65, 3.8, 24), rect(-2.65, 2.65, -9, 5), rect(-6.5, 6.5, -19, -8.6), rect(5, 11, -18, -11), rect(-10, -5, -14.5, -9.5)];
  // The approach is the broad flattened crown of one enormous, irregular root.
  // Its sides tuck directly beneath the existing rising path; it is not a thin
  // rectangle laid across a separate round tube.
  const rootPositions: number[] = [], rootIndices: number[] = [], rootRows = 70, rootSides = 28;
  for (let row = 0; row <= rootRows; row++) {
    const z = 32 - row / rootRows * 60, crown = heightAt(0, z) - 0.055;
    const width = 4.9 + Math.sin(z * 0.17) * 0.3 + Math.cos(z * 0.39) * 0.16;
    for (let n = 0; n <= rootSides; n++) {
      const a = n / rootSides * Math.PI * 2, up = Math.sin(a);
      const sideRidge = Math.sin(a * 7 + z * 0.12) * 0.065;
      const x = Math.cos(a) * width * (1 + sideRidge);
      const yy = up > 0 ? crown - 4.8 * (1 - Math.pow(up, 0.13)) : crown - 4.8 + up * (3.1 + Math.sin(z * 0.1) * 0.3);
      rootPositions.push(x, yy, z);
      if (row < rootRows && n < rootSides) {
        const i = row * (rootSides + 1) + n, next = i + rootSides + 1;
        rootIndices.push(i, next, i + 1, i + 1, next, next + 1);
      }
    }
  }
  const rootGeometry = new THREE.BufferGeometry(); rootGeometry.setAttribute('position', new THREE.Float32BufferAttribute(rootPositions, 3));
  rootGeometry.setIndex(rootIndices); rootGeometry.computeVertexNormals(); k.add(rootGeometry, 'conde-root', 0, 0, 0);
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
  // A continuous recessed foundation carries the hall and its closed market
  // margins. The separate walking surfaces remain unchanged above this slab.
  k.box('conde-foundation', 0, -2.805, -14.75, 29, 10.39, 19.5);
  // Solid corner returns sit behind the weathered face blocks: irregular
  // masonry edges must not open sightlines through the enclosed hall to sky.
  for (const side of [-1, 1]) k.box('conde-ochre', side * 12.9, 7.1, -22.7, 1.6, 10, 1.8);
  // Bark ridges hug the sides; the flatter worn crown stays navigable.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) tube(k, 'conde-root-ridge', [V(side * (3 + i * 0.3), -0.5 - i * 0.4, 27), V(side * (3.3 + i * 0.4), 1 - i * 0.3, 12), V(side * (5 + i), 0.7, -3), V(side * 14, 1, -12)], 0.09 + i * 0.025);
    gnarledRoot(k, [V(side * 2, -9, -10), V(side * 12, -3, -3), V(side * 27, -5, 1), V(side * 49, -21, -15)], [6.6, 5.9, 3.6, 1.5], side + 3);
    gnarledRoot(k, [V(side * 8, -8, -10), V(side * 8.5, 0, -6), V(side * 9.7, 3.5, -5.5), V(side * 15, 7, -8)], [4.7, 4.2, 2.4, 0.7], side * 2);
    gnarledRoot(k, [V(side * 15, -1, -4), V(side * 13, 5, -5.8), V(side * 10, 11.3, -6), V(side * 4, 13.3, -7)], [1.8, 1.25, 0.9, 0.22], side + 7);
    // Frontage is carried into the roots. Recessed blocks, deep projecting
    // courses, and asymmetrical shoulders replace the single hovering slab.
    wornBlock(k, 'conde-stone', side * 8, 6.5, -6.5, 10.2, 8.2, 3.8, side);
    wornBlock(k, 'conde-stone', side * 13.2, 6.6, -14.5, 1.5, 8.4, 18, side + 2);
    for (let course = 0; course < 12; course++) for (let n = 0; n < 5; n++) {
      const x = side * (3.85 + n * 2.08), z = -4.55 + Math.sin(n * 0.72 + course * 0.4) * 0.24;
      wornBlock(k, (n + course) % 8 === 0 ? 'conde-ochre' : 'conde-stone', x, 2.75 + course * 0.71, z,
        2.15 + (course % 3) * 0.1, 0.68, 0.72 + (n % 3) * 0.13, n + course * 2 + side);
    }
    for (const y of [3.4, 7.2, 11.1]) {
      chippedCourse(k, 'conde-carving', side * 8.1, y, -4.16, 10.6, 7);
      for (let i = 0; i < 5; i++) wornBlock(k, 'conde-moss', side * (4.1 + i * 2.1), y + 0.15, -4.06, 0.9, 0.08, 0.35, i + y);
    }
    for (const z of [-11, -18]) {
      k.arch('conde-carving', side * 11.7, 2.4, z, 3.5, 4.2, 0.6, side * Math.PI / 2);
      k.lantern(side * 10.2, 4.8, z, '#f9cb80');
    }
  }
  k.arch('conde-carving', 0, 2.4, -4.45, 5.4, 6.4, 1.2);
  for (let i = 0; i < 9; i++) {
    const x = -11.2 + i * 2.8, h = 2.3 + (i % 3) * 0.45;
    wornBlock(k, 'conde-stone', x, 11.55, -6.4, 3.15, h, 3.8 + Math.sin(i) * 0.5, i);
    wornBlock(k, 'conde-carving', x, 10.25, -4.28, 3.1, 0.42, 0.85, i + 0.5);
  }
  wornBlock(k, 'conde-stone', 0, 7.1, -23.2, 27, 9.4, 1.4, 8);
  // A vaulted root-backed ceiling gives the entry its compressed interior.
  for (let i = 0; i < 9; i++) {
    const x = -12 + i * 3, y = 10.4 + Math.sqrt(Math.max(0, 1 - (x / 14) ** 2)) * 2;
    wornBlock(k, 'conde-ochre', x, y, -14.5, 3.3, 1.5, 18, i + 20);
  }
  for (const z of [-7.5, -14, -21]) gnarledRoot(k, [V(-13, 5.5, z), V(-7.5, 10, z), V(0, 11.9, z), V(8, 9.8, z), V(13, 5.4, z)], [0.55, 0.7, 0.48, 0.55, 0.3], z);
  // Chunky carved triangular recesses establish the front's distinctive grammar.
  for (const [x, y, size] of [[-8, 8.3, 2.8], [6, 9.8, 3.7], [10.4, 5, 2], [-2, 11.8, 2.4]]) {
    const triangle = new THREE.Shape(); triangle.moveTo(-size / 2, 0); triangle.lineTo(0, size * 0.7); triangle.lineTo(size / 2, 0); triangle.closePath();
    k.add(new THREE.ShapeGeometry(triangle), 'darkStone', x, y, -4.48);
    k.beam('conde-carving', [x - size / 2, y, -4.35], [x, y + size * 0.7, -4.35], 0.24);
    k.beam('conde-carving', [x + size / 2, y, -4.35], [x, y + size * 0.7, -4.35], 0.24);
    k.box('conde-carving', x, y, -4.35, size, 0.25, 0.35);
  }
  // Upper masses are broken, root-braced stone: no pitched-roof village skyline.
  for (let i = 0; i < 9; i++) wornBlock(k, 'conde-stone', -11.5 + i * 2.8, 13.6 + Math.sin(i * 2.1) * 0.65, -7.6, 2.6, 1.4 + i % 3 * 0.6, 5, i + 3, Math.sin(i) * 0.05);
  gnarledRoot(k, [V(-16, 12, -9), V(-8, 15, -10), V(1, 15.6, -13), V(12, 16, -14), V(22, 18, -13)], [2.2, 2.0, 1.5, 0.9, 0.12], 4);
  for (const side of [-1, 1]) {
    // Deeper rounded recesses are off the hall route, revealing the wall's mass.
    for (const z of [-10.5, -17]) {
      k.door(side * 12.3, 2.4, z, 2.6, 4.1, -side * Math.PI / 2);
      k.arch('conde-carving', side * 12.15, 2.4, z, 3.2, 4.6, 0.5, -side * Math.PI / 2);
      for (let row = 0; row < 7; row++) wornBlock(k, 'conde-stone', side * 12.0, 2.8 + row * 0.62, z + 2.1, 0.8, 0.58, 1.1, row, 0);
    }
    for (let i = 0; i < 7; i++) {
      const x = side * (15 + i * 2.8), z = -3 - i * 1.8;
      tube(k, 'conde-root-ridge', [V(x, -0.8, z), V(x + side * 3, -4.2, z + 1), V(x + side * 8, -7 - i * 0.4, z - 2)], 0.12 + i * 0.018, 22);
    }
  }
  // A small market corner and its real side stair stop outside the walking area.
  k.box('timber', 10.7, 3.1, -19.5, 4, 1.4, 2.2);
  k.box('timber', -10.6, 3.1, -16.8, 3.5, 1.4, 2);
  for (let i = 0; i < 7; i++) {
    k.sphere(i % 2 ? 'leafLight' : 'gold', 9.4 + i % 4 * 0.65, 3.95, -19.2 - Math.floor(i / 4) * 0.65, 0.25, 0.19, 0.25);
    k.box('conde-stone', -8.8, 2.55 + i * 0.21, -18 - i * 0.55, 4, 0.3 + i * 0.42, 0.55);
  }
  // Shelving, baskets, and a sagging awning identify the tiny market recess.
  for (let row = 0; row < 3; row++) {
    k.box('timber', 10.6, 4.3 + row * 0.62, -22.2, 4.5, 0.12, 0.7);
    for (let n = 0; n < 6; n++) vessel(k, n % 2 ? 'conde-ochre' : 'conde-carving', 8.7 + n * 0.72, 4.36 + row * 0.62, -22.15, 0.5 + n % 3 * 0.1);
  }
  for (const x of [8.4, 12.8]) k.box('timber', x, 4.5, -19.8, 0.12, 4.2, 0.12);
  const awning = new THREE.PlaneGeometry(4.8, 3, 12, 6), ap = awning.getAttribute('position');
  for (let i = 0; i < ap.count; i++) ap.setZ(i, Math.sin((ap.getX(i) / 4.8 + 0.5) * Math.PI) * -0.3 + Math.cos(ap.getY(i) * 3) * 0.04);
  awning.computeVertexNormals(); k.add(awning, 'conde-cloth', 10.6, 6.6, -20.9, 1, 1, 1, new THREE.Euler(-Math.PI / 2, 0, 0));
  // Basket weave, counter joinery and the awning's tied fringe make this feel
  // like a working stall within the stone enclosure, without expanding it.
  for (const [bx, bz] of [[9.2, -20.3], [11.8, -20.4], [-11.5, -17.2]]) {
    const by = 3.82;
    k.cylinder('conde-ochre', bx, by + 0.24, bz, 0.4, 0.48, 0.52);
    for (let row = 0; row < 6; row++) ring(k, 'timber', bx, by + row * 0.075, bz, 0.4 + row * 0.02, 0.022);
    for (let rib = 0; rib < 18; rib++) {
      const a = rib * Math.PI / 9;
      k.beam('conde-carving', [bx + Math.sin(a) * 0.4, by, bz + Math.cos(a) * 0.4],
        [bx + Math.sin(a) * 0.51, by + 0.46, bz + Math.cos(a) * 0.51], 0.025);
    }
  }
  for (let i = 0; i < 19; i++) {
    const x = 8.33 + i * 0.25, sag = Math.sin((x - 8.2) / 4.8 * Math.PI) * -0.3;
    k.beam('conde-cloth', [x, 6.6 + sag, -19.39], [x, 6.36 + sag - i % 3 * 0.035, -19.35], 0.055, 0.035);
  }
  for (let i = 0; i < 11; i++) {
    const x = 8.84 + i * 0.36;
    k.box('conde-ochre', x, 3.07, -18.38, 0.018, 1.2, 0.024);
    for (const y of [2.62, 3.58]) k.box('iron', x, y, -18.36, 0.035, 0.035, 0.025);
  }
  for (const side of [-1, 1]) {
    const sx = side * 10.2;
    k.beam('iron', [sx, 7.2, -11], [sx, 5.35, -11], 0.035);
    k.beam('timber', [side * 12.2, 7.3, -11], [sx, 7.3, -11], 0.14);
    k.beam('timber', [side * 12.2, 6.45, -11], [sx, 7.3, -11], 0.09);
  }
  for (let i = 0; i < 12; i++) wornBlock(k, 'conde-carving', -5.8 + i * 1.05, 2.75, -19.5, 1.05, 0.7, 0.65, i);
  for (const x of [-6.8, 6.8]) tube(k, 'conde-root', [V(x, 2.4, -19), V(x * 1.2, 6.3, -18), V(x * 0.7, 10.5, -16), V(0, 11.7, -15)], 0.52);
  k.box('conde-stone', 0, 0.25, 24.5, 5.7, 0.5, 0.7);
  for (let i = 0; i < 11; i++) {
    const x = -68 + i * 14;
    wornBlock(k, 'rock', x, -29, -57 - i % 2 * 23, 19, 26 + i % 3 * 5, 22, i, i * 0.17);
    wornBlock(k, 'conde-moss', x - 2, -14 + i % 3 * 2, -57 - i % 2 * 23, 17, 3.5, 20, i);
  }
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
  k.material('madain-rust', 'stone', '#966a43', { roughness: 1 });
  k.material('madain-dark', 'rock', '#735d43', { roughness: 1 });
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
    wornBlock(k, 'madain-rust', x + Math.sin(a) * 0.08, 0.35, z + Math.cos(a) * 0.08, 0.63, 0.32, 0.48, i, a);
    if (i % 3 !== 1) wornBlock(k, 'madain-edge', x, 1.4 + Math.sin(i) * 0.045, z, 0.8, 0.2, 0.5, i + 4, a);
  }
  ring(k, 'madain-edge', 0, 2.5, 15, 0.57, 0.12);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    uprightOval(k, 'madain-rust', Math.sin(a) * 0.62, 1.8, 15 + Math.cos(a) * 0.62, 0.25, 0.5, a);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, r = 0.85 + i % 3 * 0.3;
    wornBlock(k, 'madain-stone', Math.sin(a) * r, 0.76, 15 + Math.cos(a) * r, 0.45 + i % 2 * 0.18, 0.18, 0.35, i, a);
  }
  // Ruins retain the game's tapered/rounded masses and circular openings.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (13.4 + i % 2 * 1.5), z = 18 - i * 12, h = 8.3 + i * 1.8 + side * 0.8, radius = 4.45 + i % 2 * 0.2;
      ruinedShell(k, x, z, radius, h, i + (side + 1) * 3, -side * Math.PI / 2);
      // Fallen upper masonry and the dark interior make the missing roof read
      // as a ruin. Each mass has its own missing side, height, lean, and rim.
      k.cylinder('madain-dark', x, 0.08, z, radius * 0.8, 0.16);
      for (let n = 0; n < 9; n++) {
        const a = n * 2.39 + i, rr = 1.1 + n % 3 * 0.8;
        wornBlock(k, n % 3 ? 'madain-stone' : 'madain-edge', x + Math.sin(a) * rr, 0.5 + n % 2 * 0.3, z + Math.cos(a) * rr,
          0.9 + n % 3 * 0.25, 0.65 + n % 2 * 0.4, 0.8, n + i, a);
      }
      for (const y of [2.6, 5]) {
        const yaw = -side * Math.PI / 2 + 0.65, rr = radius * (1.02 - 0.27 * Math.pow(y / h, 1.4));
        const px = x + Math.sin(yaw) * (rr + 0.06), pz = z + Math.cos(yaw) * (rr + 0.06);
        k.add(new THREE.CircleGeometry(0.7, 28), 'madain-dark', px, y, pz, 1, 1, 1, new THREE.Euler(0, yaw, 0));
        uprightOval(k, 'madain-edge', px + Math.sin(yaw) * 0.06, y, pz + Math.cos(yaw) * 0.06, 0.8, 0.8, yaw);
      }
      for (let n = 0; n < 4; n++) k.box('madain-stone', side * (8.8 + n * 0.65), 0.35 + n % 2 * 0.25, z + 3.5 + n * 0.5, 0.9, 0.65, 1.2, n * 0.5, n * 0.08);
      // Surviving curved stair fragments belong to the ruined footprint, not
      // an apparently accessible route beyond the collision boundary.
      for (let n = 0; n < 7; n++) {
        const a = side * (0.15 + n * 0.19), xx = x + Math.sin(a) * (radius + 0.7), zz = z + Math.cos(a) * (radius + 0.7);
        wornBlock(k, 'madain-stone', xx, 0.18 + n * 0.28, zz, 1.5, 0.35, 0.9, n + i, a);
      }
    }
    k.box('madain-stone', side * 3.1, 1.6, 1.5, 1.5, 3.2, 13.5);
    for (let i = 0; i < 10; i++) {
      const z = -4.4 + i * 1.28, h = 2.6 + Math.sin(i * 1.45 + side) * 0.65;
      wornBlock(k, 'madain-edge', side * 3.1, h + 0.3, z, 1.5, 0.6, 1.4, i + side);
      for (let n = 0; n < 3; n++) wornBlock(k, n % 2 ? 'madain-rust' : 'madain-stone', side * 2.48, 0.5 + n * 0.86, z, 0.22, 0.7, 1.22, i + n);
    }
  }
  // Surrounding wall with an open southern entry; repeated cap heights are
  // intentionally broken rather than a complete, pristine circular monument.
  const r = 11.1, count = 35;
  for (let i = 0; i < count; i++) {
    const a = 0.29 + i / (count - 1) * (Math.PI * 2 - 0.58);
    const entryClearance = i === 0 || i === count - 1 ? Math.sign(Math.sin(a)) * 0.45 : 0;
    const x = Math.sin(a) * r + entryClearance, z = -14 + Math.cos(a) * r, h = 8 + Math.sin(i * 0.61) * 1.2 + Math.sin(i * 1.9) * 0.5;
    wornBlock(k, 'madain-stone', x, h / 2, z, 2.16, h, 1.05, i, a);
    for (const y of [1.3, 4.8, 7.5]) if (y < h - 0.2) k.box('madain-edge', x, y, z, 2.1, 0.16, 1.12, a);
    if (i % 4 !== 1) wornBlock(k, 'madain-edge', x, h + 0.1, z, 2, 0.6, 1.2, i, a);
    for (let row = 0; row < 6; row++) {
      const yy = 0.55 + row * 1.07;
      if (yy >= h - 0.4 || (i + row) % 3) continue;
      wornBlock(k, 'madain-rust', x - Math.sin(a) * 0.55, yy, z - Math.cos(a) * 0.55, 0.68 + row % 2 * 0.33, 0.3, 0.075, i + row, a);
    }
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
    for (let n = 0; n < 9; n++) {
      const b = n * Math.PI * 2 / 9;
      k.beam('madain-rust', [x + Math.sin(b) * 0.57, 0.4, z + Math.cos(b) * 0.57], [x + Math.sin(b) * 0.5, 5.3, z + Math.cos(b) * 0.5], 0.035, 0.02);
      const bx = x + Math.sin(b) * 0.67, bz = z + Math.cos(b) * 0.67;
      if ((n + i) % 3 === 0 && safeMargin(walkable, bx, bz, 0.3)) wornBlock(k, 'madain-edge', bx, 0.25, bz, 0.4, 0.45, 0.35, n, b);
    }
    for (let n = 0; n < 8; n++) {
      const b = n * Math.PI / 4;
      k.beam('madain-stone', [x, 5.75, z], [x + Math.sin(b) * 0.73, 5.75, z + Math.cos(b) * 0.73], 0.055, 0.035);
    }
  }
  // Surrounding strata and lower collapsed buildings close the horizon without
  // introducing an intact house or a new named destination on this route.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = side * (25 + i % 3 * 5), z = 31 - i * 10;
      wornBlock(k, 'madain-rust', x, 1.3 + i % 3, z, 11, 9 + i % 4 * 3, 13, i * 0.8, side * 0.15);
      wornBlock(k, 'madain-edge', x - side * 2, 5.2 + i % 4 * 1.2, z + 1, 12, 1.5, 11, i);
      if (i % 2 === 0) ruinedShell(k, x - side * 2, z, 3.8, 8 + i % 3 * 2, i + 10, side * 0.7);
    }
    for (let i = 0; i < 16; i++) {
      const z = 22 - i * 2.1, x = side * (8.8 + Math.sin(i * 1.7) * 0.25);
      if (!safeMargin(walkable, x, z, 0.55)) continue;
      wornBlock(k, 'madain-edge', x, 0.18, z, 0.8, 0.3, 0.9, i, i * 0.52);
      if (i % 4 === 0) vessel(k, 'madain-rust', x + side * 0.55, 0, z, 0.65);
    }
  }
  // Broken bands and hairline cracks remain nearly flush with the safe floor.
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, rr = 7.8 + i % 3 * 0.5;
    tube(k, 'madain-rust', [V(Math.sin(a) * rr, 0.008, 15 + Math.cos(a) * rr),
      V(Math.sin(a + 0.06) * (rr - 0.7), 0.008, 15 + Math.cos(a + 0.06) * (rr - 0.7)),
      V(Math.sin(a + 0.03) * (rr - 1.25), 0.008, 15 + Math.cos(a + 0.03) * (rr - 1.25))], 0.012, 8);
  }
  // Flat engraved center remains walkable, keeping the ritual enclosure legible.
  for (const radius of [0.7, 1.3, 1.65]) ring(k, 'madain-mural', 0, 0.03, -14, radius, 0.025);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    k.beam('madain-mural', [Math.sin(a) * 0.7, 0.03, -14 + Math.cos(a) * 0.7], [Math.sin(a) * 1.65, 0.03, -14 + Math.cos(a) * 1.65], 0.035, 0.025);
  }
  // Interruptions in the radial stonework and shallow circular border reliefs
  // echo the ruined fountain's grammar. These are original abstract carvings;
  // they do not invent readable inscriptions or new Eidolon iconography.
  for (let i = 0; i < 30; i++) {
    const a = i * Math.PI / 15, inner = 2.15 + i % 3 * 0.1;
    if (i % 7 === 2) continue;
    k.beam('madain-rust', [Math.sin(a) * inner, 0.018, -14 + Math.cos(a) * inner],
      [Math.sin(a + 0.02) * 5.1, 0.018, -14 + Math.cos(a + 0.02) * 5.1], 0.02, 0.014);
    const x = Math.sin(a) * 10.52, z = -14 + Math.cos(a) * 10.52;
    if (!safeMargin(walkable, x, z, 0.65)) continue;
    uprightOval(k, 'madain-rust', x, 1.9 + i % 3 * 0.2, z, 0.38, 0.38, a);
    for (const side of [-1, 1]) k.box('madain-edge', x + Math.cos(a) * side * 0.48, 1.9 + i % 3 * 0.2,
      z - Math.sin(a) * side * 0.48, 0.16, 0.16, 0.05, a, Math.PI / 4);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 14; i++) {
    const z = -4.3 + i * 0.88, x = side * 2.48;
    // Surface-attached chips catch the light without narrowing the passage.
    k.box('madain-dark', x, 1.4 + Math.sin(i * 1.3) * 0.55, z, 0.028, 0.12 + i % 3 * 0.05, 0.4, 0, side * 0.22);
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
