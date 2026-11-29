import * as THREE from 'three';
import type { CityKit, CityLayout } from './city-kit';

/** Original geometry interpreted from the game's rendered screens. Dimensions
 * and unseen backsides are adaptations; this is not a recovered game map.
 * Research: work/kebbas-redesign/2026-11-28/ffix-research/cities-urban.md.
 * Each city deliberately keeps one small, recognizable screen sequence. */
type Point = [number, number, number];
type Rect = CityLayout['walkable'][number];
const tau = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function curve(k: CityKit, mat: string, points: Point[], radius: number, segments = 28) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  k.add(new THREE.TubeGeometry(path, segments, radius, 6, false), mat, 0, 0, 0);
}

function ring(k: CityKit, mat: string, x: number, y: number, z: number, r: number, tube: number, rx = 0, ry = 0) {
  k.add(new THREE.TorusGeometry(r, tube, 6, 36), mat, x, y, z, 1, 1, 1, new THREE.Euler(rx, ry, 0));
}

function floor(k: CityKit, mat: string, r: Rect, y = 0) {
  k.box(mat, (r.minX + r.maxX) / 2, y - .25, (r.minZ + r.maxZ) / 2, r.maxX - r.minX, .5, r.maxZ - r.minZ);
}

/** Exposed floor-union edges, including open links between adjoining strips.
 * Parapets follow the same envelope as collision; no rail crosses a join. */
function perimeter(regions: Rect[]) {
  const edges: Array<[number, number, number, number]> = [];
  for (const r of regions) {
    for (const s of [
      { h: true, f: r.minZ, lo: r.minX, hi: r.maxX, low: true },
      { h: true, f: r.maxZ, lo: r.minX, hi: r.maxX, low: false },
      { h: false, f: r.minX, lo: r.minZ, hi: r.maxZ, low: true },
      { h: false, f: r.maxX, lo: r.minZ, hi: r.maxZ, low: false },
    ]) {
      let portions = [[s.lo, s.hi]];
      for (const other of regions) {
        const a = s.h ? other.minZ : other.minX, b = s.h ? other.maxZ : other.maxX;
        if (!(s.low ? a < s.f && b >= s.f : a <= s.f && b > s.f)) continue;
        const lo = s.h ? other.minX : other.minZ, hi = s.h ? other.maxX : other.maxZ;
        portions = portions.flatMap(([a, b]) => hi <= a || lo >= b ? [[a, b]] : [
          ...(lo > a ? [[a, Math.min(lo, b)]] : []),
          ...(hi < b ? [[Math.max(hi, a), b]] : []),
        ]);
      }
      for (const [a, b] of portions) edges.push(s.h ? [a, s.f, b, s.f] : [s.f, a, s.f, b]);
    }
  }
  return edges;
}

function parapet(k: CityKit, x1: number, z1: number, x2: number, z2: number, y1 = 0, y2 = y1, mat = 'stone') {
  k.beam(mat, [x1, y1 + .2, z1], [x2, y2 + .2, z2], .38, .4);
  k.beam('trim', [x1, y1 + 1.12, z1], [x2, y2 + 1.12, z2], .25, .42);
  const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / .75));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, y = y1 + (y2 - y1) * t;
    k.cylinder(mat, x, y + .66, z, .09, .88, .075);
    k.sphere(mat, x, y + .7, z, .14, .16, .14);
  }
}

function lampPost(k: CityKit, x: number, z: number, y = 0, color = '#ffd09a') {
  k.cylinder('darkStone', x, y + .12, z, .28, .24);
  k.cylinder('iron', x, y + 1.55, z, .065, 2.9, .04);
  for (const side of [-1, 1]) curve(k, 'iron', [[x, y + 2.5, z], [x + side * .35, y + 2.85, z], [x + side * .58, y + 2.65, z]], .035, 12);
  k.lantern(x, y + 3.1, z, color);
  ring(k, 'brass', x, y + 2.55, z, .2, .025);
}

function crate(k: CityKit, x: number, y: number, z: number, size = .7) {
  k.box('timber', x, y + size / 2, z, size, size, size);
  for (const dz of [-1, 1]) {
    for (const dx of [-.43, .43]) k.box('dark', x + size * dx, y + size / 2, z + dz * size * .51, size * .06, size, .035);
    k.beam('dark', [x - size * .45, y + .07, z + dz * size * .52], [x + size * .45, y + size - .07, z + dz * size * .52], .065);
  }
}

function pot(k: CityKit, x: number, y: number, z: number, size = .45, planted = true) {
  k.cylinder('redRoof', x, y + size * .53, z, size * .68, size, size);
  k.cylinder('dark', x, y + size + .015, z, size * .84, .03);
  ring(k, 'redRoof', x, y + size, z, size * .95, .055, Math.PI / 2);
  if (planted) for (let i = 0; i < 6; i++) {
    const a = i * tau / 6;
    k.sphere(i % 2 ? 'foliage' : 'leafLight', x + Math.cos(a) * size * .75, y + size * 1.45, z + Math.sin(a) * size * .75, size * .65, size * .7, size * .38);
  }
}

/** Swept roofs preserve the exaggerated bowed profile of the painted town,
 * while using the same mapped tile material as the rest of the PBR surfaces. */
function bowedRoof(k: CityKit, mat: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.bezierCurveTo(-w * .25, h * .05, -w * .33, h * .88, 0, h);
  s.bezierCurveTo(w * .33, h * .88, w * .25, h * .05, w / 2, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 18 });
  g.translate(0, 0, -d / 2);
  k.add(g, mat, x, y, z, 1, 1, 1, new THREE.Euler(0, yaw, 0));
}

function curvedHouse(k: CityKit, x: number, z: number, w: number, d: number, h: number, yaw = 0, wall = 'alex-plaster') {
  const point = (lx: number, ly: number, lz: number): Point => [x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, ly, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz];
  k.box(wall, x, h / 2, z, w, h, d, yaw);
  bowedRoof(k, 'alex-roof', x, h, z, w + .85, w * .46, d + .8, yaw);
  for (const ly of [.32, h * .54, h]) {
    const p = point(0, ly, d / 2 + .06); k.box('timber', ...p, w + .12, .12, .17, yaw);
  }
  for (const lx of [-w * .29, w * .29]) {
    const p = point(lx, h * .57, d / 2 + .18);
    // Projecting curved bays are a defining Alexandria street detail.
    k.cylinder(wall, p[0], p[1] + .85, p[2], .85, 1.9, .78);
    const win = point(lx, h * .57 + .12, d / 2 + 1.01);
    k.window(...win, .8, 1.55, yaw, false);
    bowedRoof(k, 'alex-roof', p[0], p[1] + 1.9, p[2], 1.95, .9, 1.55, yaw);
    const base = point(lx, h * .57 - .2, d / 2 + .2); k.sphere('trim', ...base, .9, .27, .9);
  }
  const door = point(0, 0, d / 2 + .025); k.door(...door, 1.25, 2.45, yaw);
  const chimney = point(w * .3, h + w * .39, -d * .22);
  k.box('stone', ...chimney, .65, 2.1, .65, yaw);
  k.box('trim', chimney[0], chimney[1] + 1.05, chimney[2], .83, .18, .83, yaw);
}

function alexandria(k: CityKit): CityLayout {
  // Main Street / ticket-square source screens (intact town, daylight):
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00030-Alexandria-Potion.webp
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00038-Alexandria-Phoenix-Pinion.webp
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00037-Alexandria-Ticketmaster.webp
  k.material('alex-plaster', 'plaster', '#d7c8a2', { roughness: .93 });
  k.material('alex-green', 'plaster', '#b1b99b', { roughness: .94 });
  k.material('alex-roof', 'redRoof', '#a74e32', { roughness: .83 });
  k.material('alex-road', 'paving', '#b6ac95', { roughness: .91 });
  k.material('alex-red', 'timber', '#953d32', { roughness: .8 });
  k.material('alex-cloth', 'plaster', '#d9c47f', { roughness: 1 });
  // The four square rectangles carve out the ticket kiosk, including its roof
  // supports. The alley ends at a visible closed door rather than castle access.
  const walkable: Rect[] = [
    { minX: -3.6, maxX: 3.6, minZ: 6, maxZ: 22 },
    { minX: -9, maxX: -2.1, minZ: -10, maxZ: 6 },
    { minX: 2.1, maxX: 9, minZ: -10, maxZ: 6 },
    { minX: -2.1, maxX: 2.1, minZ: -.2, maxZ: 6 },
    { minX: -2.1, maxX: 2.1, minZ: -10, maxZ: -4.6 },
    { minX: 5.5, maxX: 9, minZ: -17, maxZ: -10 },
  ];
  k.box('rock', 0, -3, 3, 45, 5.5, 60);
  k.box('alex-road', 0, -.18, -2, 18, .36, 16);
  floor(k, 'alex-road', walkable[0]); floor(k, 'alex-road', walkable[5]);
  // Fan-shaped cobble inlays are shallow stone seams, not floating obstacles.
  for (const [cx, cz] of [[0, 12], [-4.5, -1.8], [4.7, -5.4]]) {
    for (let r = 1.1; r <= 3.3; r += .55) ring(k, 'trim', cx, .008, cz, r, .018, Math.PI / 2);
  }
  for (const side of [-1, 1]) {
    curvedHouse(k, side * 7.45, 17.7, 7.9, 6, 6.3, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? 'alex-green' : 'alex-plaster');
    curvedHouse(k, side * 7.45, 9.9, 7.3, 6, 7.4, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    curvedHouse(k, side * 12.6, -.7, 10, 7.2, 7.1, side < 0 ? Math.PI / 2 : -Math.PI / 2, side > 0 ? 'alex-green' : 'alex-plaster');
    k.box('stone', side * 9.16, .25, -2, .32, .5, 16);
    for (const z of [10.3, 19.8]) pot(k, side * 4.08, 0, z, .37);
    lampPost(k, side * 9.28, 4.5);
    // Bunting and linen span the street above walking headroom.
    curve(k, 'timber', [[side * 4.5, 5.2, 8], [0, 4.65, 7.8], [-side * 4.5, 5.2, 8]], .018);
  }
  curvedHouse(k, -3.55, -13.5, 10.8, 7, 7.1);
  curvedHouse(k, 12.6, -13.5, 7, 7, 7.5, -Math.PI / 2);
  k.box('alex-green', 3.95, 3.4, -13.7, 3.1, 6.8, 7.4);
  bowedRoof(k, 'alex-roof', 3.95, 6.8, -13.7, 4, 2.5, 8);
  k.box('alex-plaster', 7.25, 3, -17.15, 3.5, 6, .3); k.door(7.25, 0, -16.96, 1.4, 2.5);
  k.box('stone', 0, .43, 22.18, 7.3, .86, .36);
  for (let i = 0; i < 11; i++) {
    const x = -4.1 + i * .82, y = 4.7 + .47 * Math.abs(x / 4.5);
    const tri = new THREE.Shape(); tri.moveTo(-.25, 0); tri.lineTo(.25, 0); tri.lineTo(0, -.52); tri.closePath();
    k.add(new THREE.ShapeGeometry(tri), i % 3 === 0 ? 'alex-red' : i % 3 === 1 ? 'alex-cloth' : 'banner', x, y, 8);
  }
  // Ticket kiosk: ornate red/yellow timber, scalloped canopy, golden upright
  // organ pipes. All geometry lies in the explicit central collision cutout.
  k.box('alex-red', 0, .8, -2.35, 2.6, 1.6, 2.25);
  k.box('gold', 0, 1.65, -1.14, 2.85, .16, .38);
  k.box('dark', 0, 2.1, -3.46, 2.4, .9, .08);
  for (const x of [-1.2, 1.2]) {
    k.cylinder('gold', x, 1.9, -1.3, .08, 3.8);
    k.sphere('gold', x, 3.85, -1.3, .16);
  }
  const canopy = [new THREE.Vector2(0, 1.3), new THREE.Vector2(.45, 1.15), new THREE.Vector2(1.1, .5), new THREE.Vector2(1.7, .05), new THREE.Vector2(1.65, 0)];
  k.add(new THREE.LatheGeometry(canopy, 40), 'alex-red', 0, 3.15, -2.35, 1, 1, .77);
  ring(k, 'gold', 0, 3.19, -2.35, 1.7, .07, Math.PI / 2);
  for (let i = 0; i < 11; i++) {
    const x = -1.15 + i * .23, h = 2.2 + 1.6 * (1 - Math.abs(x / 1.3));
    k.cylinder('brass', x, 1.5 + h / 2, -3.43, .075, h);
    k.cylinder('dark', x, 1.5 + h + .004, -3.43, .055, .008);
  }
  for (let i = 0; i < 5; i++) {
    const x = -1.04 + i * .52;
    k.box('alex-cloth', x, .86, -1.205, .33, .95, .025);
    k.box('gold', x, .31, -1.17, .39, .08, .05);
  }
  k.lantern(0, 2.6, -1.05, '#ffcf8a');
  // A modest market margin: props stay against walls, outside the floor union.
  for (let i = 0; i < 4; i++) { crate(k, -9.55, 0, -5.8 + i * .9, .65); pot(k, 9.55, 0, -6 + i, .36); }
  return {
    spawn: { x: 0, z: 19, yaw: 0, pitch: .025 }, walkable,
    sky: '#7facc2', fog: '#d8d0b5', light: '#fff0cf', ambient: 1.1, weather: 'none',
    landmarks: [
      { id: 'alexandria-main-street', name: 'Main Street', note: 'Bowed red roofs and projecting plaster bays crowd the patterned cobbles.', x: 0, z: 13 },
      { id: 'alexandria-ticket-square', name: 'The ticket square', note: 'Walk around the red-and-gold ticket kiosk, beneath the festival bunting.', x: 3.7, z: -1.5 },
      { id: 'alexandria-alley', name: 'The alley mouth', note: 'The close town passage ends here; the castle is a separate part of Alexandria.', x: 7.2, z: -13.5 },
    ],
  };
}

function lindblum(k: CityKit): CityLayout {
  // Intact Theater Avenue: clock hideout, curved high parapet, distant aircab.
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00237-Lindblum.webp
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00235-Lindblum-Theater-District.webp
  // Business/Industrial Districts are NOT joined into this walking route.
  k.material('lind-brick', 'stone', '#9a6651', { roughness: .87 });
  k.material('lind-road', 'paving', '#bd8b73', { roughness: .82 });
  k.material('lind-patina', 'slate', '#4e8c83', { metalness: .42, roughness: .53 });
  k.material('lind-pipe', 'brass', '#8e7659', { metalness: .68, roughness: .43 });
  k.material('lind-clock', 'plaster', '#d7c99d', { roughness: .73 });
  k.material('lind-aircab', 'gold', '#bc914a', { metalness: .4, roughness: .6 });
  k.material('lind-distance-wall', 'stone', '#82918c', { roughness: .93 });
  k.material('lind-distance-roof', 'slate', '#647d7b', { roughness: .72 });
  const edgeWidths = [7.3, 8.9, 10, 10.7, 10.9, 10.8, 10.1, 9.2, 8, 6.9];
  const walkable: Rect[] = edgeWidths.map((maxX, i) => ({ minX: i < 3 ? 3.5 : -6, maxX, minZ: i === 3 ? .7 : -6 + i * 2, maxZ: -4 + i * 2 }));
  walkable.push({ minX: 3.5, maxX: 10, minZ: 0, maxZ: .7 });
  walkable.push({ minX: -3, maxX: 3, minZ: 14, maxZ: 23 });
  const heightAt = (_x: number, z: number) => clamp((z - 14) / 6, 0, 1) * 1.5;
  for (const r of walkable.slice(0, -1)) floor(k, 'lind-road', r);
  // Ten shallow steps have visible risers; the eye follows their smooth ramp.
  for (let i = 0; i < 10; i++) k.box('lind-road', 0, (i + 1) * .075 - .3, 14.3 + i * .6, 6, (i + 1) * .15 + .6, .6);
  k.box('lind-road', 0, 1.25, 21.5, 6, .5, 3);
  for (const [a, b, c, d] of perimeter(walkable)) {
    if (a >= 3.5 && c >= 3.5 || b === 23 && d === 23 || b >= 14 && d >= 14) parapet(k, a, b, c, d, heightAt(a, b), heightAt(c, d), 'lind-brick');
  }
  // The steep backdrop is not a walkable street; tapering walls and heavy
  // structural bracing make the terrace's elevation visible from its edge.
  k.box('darkStone', 1.7, -10, 5, 18, 19.6, 16);
  for (let z = -3; z < 13; z += 4) {
    k.beam('lind-pipe', [9.8, -.4, z], [6.2, -8, z], .32);
    curve(k, 'lind-pipe', [[10.4, -1.5, z], [10.8, -3, z], [9.9, -6, z]], .22);
  }
  // Clock building front at z=0. Its thick curved body is outside the route.
  k.box('lind-brick', -2, 5, -5.7, 11, 10, 11.4);
  k.cylinder('lind-brick', -1.3, 5.2, -4.6, 4.45, 10.4, 3.85);
  bowedRoof(k, 'lind-patina', -1.3, 10, -4.7, 10.2, 3.5, 9);
  k.box('lind-brick', -1.3, 4.7, -.12, 4.4, 9.4, .6);
  k.box('trim', -1.3, 3.85, .18, 5.4, .34, .9);
  k.door(-1.3, 0, .23, 2.75, 3.55);
  k.arch('trim', -1.3, -.02, .26, 3.15, 3.9, .55);
  // Clock face, twelve markers, hands, bosses and a green curved hood.
  k.add(new THREE.CircleGeometry(1.53, 48), 'lind-clock', -1.3, 7.1, .23);
  ring(k, 'trim', -1.3, 7.1, .27, 1.64, .18);
  ring(k, 'lind-pipe', -1.3, 7.1, .46, 1.45, .035);
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    k.box('dark', -1.3 + Math.sin(a) * 1.2, 7.1 + Math.cos(a) * 1.2, .49, .07, i % 3 === 0 ? .22 : .13, .035, 0, -a);
  }
  k.beam('iron', [-1.3, 7.1, .52], [-1.3, 8.13, .52], .07, .04);
  k.beam('iron', [-1.3, 7.1, .54], [-2.02, 6.68, .54], .09, .04);
  k.sphere('brass', -1.3, 7.1, .57, .13, .13, .06);
  for (const side of [-1, 1]) {
    k.window(-1.3 + side * 2.1, 5.2, .06, .52, 2.45, 0, false);
    curve(k, 'trim', [[-1.3 + side * 3.6, 10.1, -.1], [-1.3 + side * 2.7, 10.3, .05], [-1.3 + side * 1.6, 11.4, 0], [-1.3, 11.8, 0]], .15);
    k.sphere('trim', -1.3 + side * .55, 10.65, .1, .22, .4, .17);
  }
  k.window(-1.3, 4.25, .3, .7, 1.05, 0, false);
  k.box('banner', 2.65, 8.7, -.32, .72, 5.8, .06);
  k.box('gold', 2.65, 11.65, -.3, .84, .14, .15);
  // Neighbour's wall closes the left side of the stairs and terrace. Arched
  // windows, weathered copper awnings and downpipes echo the inspected facade.
  k.box('lind-brick', -10, 5.5, 10, 8, 11, 26);
  for (let z = 1.3; z <= 21; z += 3.9) {
    k.window(-5.98, 5.2, z, 1.5, 3.8, Math.PI / 2, false);
    k.window(-5.98, .55, z, 1.1, 2.6, Math.PI / 2, false);
    k.box('lind-patina', -5.55, 4.15, z, 1.1, .15, 3.45, 0, -.14);
  }
  for (const z of [3, 11, 19]) {
    k.cylinder('lind-pipe', -5.6, 5.8, z, .16, 11.6);
    for (const y of [1, 4.2, 8.5]) k.cylinder('iron', -5.6, y, z, .21, .1);
  }
  for (const [x, z] of [[9.2, -2.3], [11.1, 5], [8.3, 11.1]]) lampPost(k, x, z, 0, '#ffe1b4');
  // Dense lower city: roof/pipe silhouettes, kept below the terrace view.
  for (let i = 0; i < 16; i++) {
    const x = 23 + (i % 4) * 8, z = -30 + Math.floor(i / 4) * 12, h = 14 + i % 5 * 3;
    k.house(x, z, 6.5, 8, h, { y: -23, wall: 'lind-brick', roof: 'lind-patina' });
    k.cylinder('lind-pipe', x + 2.7, -17 + h / 2, z - 2, .35, h + 7);
  }
  // Receding, cooler roof masses supply the layered elevation seen behind the
  // Theater Avenue parapet, without joining another district to this route.
  for (let i = 0; i < 10; i++) {
    const x = 14 + i * 6.1, z = -43 - i % 3 * 12, h = 19 + i % 4 * 2.5;
    k.box('lind-distance-wall', x, -22 + h / 2, z, 5.8, h, 7.2);
    bowedRoof(k, 'lind-distance-roof', x, -22 + h, z, 6.4, 3.3, 8);
    for (const y of [-9, -4]) k.box('trim', x, y, z + 3.64, 5.9, .16, .16);
    if (i % 3 === 1) {
      k.cylinder('lind-distance-wall', x + 1.2, -5.5, z - 2.3, 1.6, 17, 1.35);
      k.cone('lind-distance-roof', x + 1.2, 4.1, z - 2.3, 1.9, 3.1);
    }
  }
  // Stationary aircab: a separately suspended cabin and visible rigging make
  // this read as a vehicle. Its envelope clears the lower chimney silhouettes.
  const ax = 28, ay = 18.5, az = -40;
  k.sphere('lind-aircab', ax, ay, az, 4.2, 1.45, 1.35);
  for (const dx of [-2.5, 0, 2.5]) {
    const r = Math.sqrt(1 - (dx / 4.2) ** 2);
    k.add(new THREE.TorusGeometry(1, .025, 5, 32), 'lind-pipe', ax + dx, ay, az, r * 1.36, r * 1.46, 1, new THREE.Euler(0, Math.PI / 2, 0));
  }
  // Original fin shapes, kept modest to match the distant screenshot scale.
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(-1.4, 1.5); fin.lineTo(-1.8, -.9); fin.lineTo(.7, -.4); fin.closePath();
  k.add(new THREE.ShapeGeometry(fin), 'lind-patina', ax - 3.6, ay, az);
  k.box('lind-patina', ax - 3.8, ay, az, 1.8, .08, 3.4);
  k.box('lind-pipe', ax + .25, ay - 3.05, az, 2.3, .85, 1.18);
  k.box('lind-patina', ax + .25, ay - 2.53, az, 2.55, .16, 1.35);
  k.sphere('timber', ax + .25, ay - 3.53, az, 1.25, .32, .62);
  for (const dx of [-.72, 0, .72]) {
    k.box('dark', ax + .25 + dx, ay - 2.92, az + .603, .48, .42, .025);
    k.box('brass', ax + .25 + dx, ay - 2.92, az + .625, .025, .43, .025);
  }
  for (const side of [-1, 1]) for (const dx of [-1.65, 1.65]) {
    k.beam('iron', [ax + dx, ay - .75, az + side * 1.02], [ax + .25 + dx * .57, ay - 2.5, az + side * .58], .045);
  }
  return {
    spawn: { x: 0, z: 21.2, yaw: 0, pitch: -.025 }, walkable, heightAt,
    sky: '#78a8bf', fog: '#c4d7d5', light: '#ffe6c4', ambient: .95, weather: 'none',
    landmarks: [
      { id: 'lindblum-steps', name: 'Theater District steps', note: 'A short descent into the warm masonry of Theater Avenue.', x: 0, z: 16.5 },
      { id: 'lindblum-clock', name: 'Tantalus hideout', note: 'The great clock, paired door and green curved roof identify this facade.', x: -1.3, z: 4 },
      { id: 'lindblum-overlook', name: 'The high parapet', note: 'Look down into the mechanical city and across toward a distant aircab.', x: 8.8, z: 4 },
    ],
  };
}

function pointedFace(k: CityKit, mat: string, x: number, y: number, z: number, w: number, h: number) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * .6);
  s.quadraticCurveTo(w * .42, h * .85, 0, h); s.quadraticCurveTo(-w * .42, h * .85, -w / 2, h * .6); s.closePath();
  k.add(new THREE.ShapeGeometry(s, 22), mat, x, y, z);
}

function burmecia(k: CityKit): CityLayout {
  // First visit: damaged blue organic architecture, continuous rain. The giant
  // throne belongs to a later area and is intentionally absent from this court.
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00355-Burmecia-Cancer-Stellazzio.webp
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00360-Burmecia.webp
  k.material('burm-wall', 'stone', '#728b91', { roughness: .74 });
  k.material('burm-plaster', 'plaster', '#84978e', { roughness: .87 });
  k.material('burm-blue', 'slate', '#426a80', { roughness: .51 });
  k.material('burm-wet', 'paving', '#52666c', { roughness: .23, metalness: .08 });
  k.material('burm-trim', 'trim', '#9aafab', { roughness: .65 });
  k.material('burm-dark', 'dark', '#1b3439', { roughness: .6 });
  k.material('burm-puddle', 'burm-wet', '#334a52', { map: null, normalMap: null, roughnessMap: null, bumpMap: null, metalness: .5, roughness: .12, transparent: true, opacity: .66 });
  const walkable: Rect[] = [
    { minX: -3.4, maxX: 3.4, minZ: 6, maxZ: 19 },
    { minX: -4, maxX: 9, minZ: -5, maxZ: 6 },
    { minX: 4, maxX: 8, minZ: -13, maxZ: -5 },
  ];
  const heightAt = (x: number, z: number) => x >= 4 && x <= 8 && z < -5 ? clamp((-z - 5) / 8, 0, 1) * 3.2 : 0;
  k.box('rock', 0, -2.6, 3, 40, 4.8, 48);
  floor(k, 'burm-wet', walkable[0]); floor(k, 'burm-wet', walkable[1]);
  for (let i = 0; i < 16; i++) k.box('burm-wall', 6, (i + 1) * .1 - .3, -5.25 - i * .5, 4, (i + 1) * .2 + .6, .5);
  // Walls at the stair margins and a real closed door mark the scene endpoint.
  for (const x of [3.78, 8.22]) {
    k.beam('burm-trim', [x, .3, -4.8], [x, 3.5, -13], .38, .52);
    k.beam('burm-wall', [x, -.15, -4.8], [x, 3.05, -13], .7, .65);
  }
  k.box('burm-plaster', 2.5, 6, -14, 24, 12, 2);
  pointedFace(k, 'burm-dark', 6, 3.2, -12.96, 2.4, 3.9);
  k.door(6, 3.2, -12.93, 1.8, 3);
  curve(k, 'burm-blue', [[4.8, 3.2, -12.8], [4.75, 5.8, -12.8], [6, 7.1, -12.8], [7.25, 5.8, -12.8], [7.2, 3.2, -12.8]], .14);
  // Large blind arch and supporting sculptural column behind the rubble.
  k.arch('burm-blue', .25, 0, -12.85, 5.2, 8.5, .44);
  pointedFace(k, 'burm-dark', .25, 0, -12.97, 5.1, 8.4);
  k.box('burm-wall', .25, 1.5, -12.7, 4.9, 3, .45);
  k.cylinder('burm-trim', -3.15, 4.6, -9.2, .55, 9.2, .4);
  for (const y of [1, 6.4, 7.2]) k.cylinder('burm-blue', -3.15, y, -9.2, .77, .25);
  k.sphere('burm-blue', -3.15, 8.65, -9.2, .86, 1.3, .86);
  for (let i = 0; i < 7; i++) {
    const a = i * tau / 7;
    k.cone('burm-trim', -3.15 + Math.cos(a) * .75, 7.5, -9.2 + Math.sin(a) * .75, .28, .8);
  }
  // Left facade: a bowed organic mass, twin dark windows with twisted balcony
  // rails and branching relief. It reads as Burmecia rather than a cathedral.
  k.box('burm-plaster', -9, 5.7, -5.8, 9.8, 11.4, 9.4);
  k.sphere('burm-plaster', -9.3, 5.4, -1.6, 4.8, 6.4, 1.55);
  k.sphere('burm-blue', -8.5, 11.1, -5.8, 5.6, 2.3, 5.2);
  for (const x of [-10.8, -6.3]) {
    pointedFace(k, 'burm-dark', x, 5.2, .02, 2.2, 3.65);
    curve(k, 'burm-blue', [[x - 1.2, 5.2, .16], [x - 1.3, 7.4, .16], [x, 9, .16], [x + 1.3, 7.4, .16], [x + 1.2, 5.2, .16]], .16);
    k.box('burm-trim', x, 5.02, .4, 2.9, .2, 1.2);
    for (const flip of [-1, 1]) curve(k, 'burm-blue', [[x - 1.35, 5.3, 1], [x - .65, 5.8 + flip * .15, 1.1], [x + .65, 5.6 - flip * .15, 1.1], [x + 1.35, 5.9, 1]], .055);
    for (const dx of [-1.3, 0, 1.3]) k.beam('burm-blue', [x + dx, 5.1, .95], [x + dx * .83, 5.95, 1.05], .06);
  }
  pointedFace(k, 'burm-dark', -8.5, 0, .08, 3.3, 4.7);
  for (const side of [-1, 1]) for (let n = 0; n < 3; n++) {
    curve(k, n % 2 ? 'burm-blue' : 'burm-trim', [[-8.5 + side * (1.7 + n * .25), .2, .35], [-8.5 + side * (2.2 + n * .25), 2.4, .4], [-8.5 + side * 1.35, 4.1 + n * .32, .4], [-8.5, 4.9 + n * .28, .4]], .12);
  }
  // Fine blue ornament stays on walls, and is visibly chipped/discontinuous.
  for (let i = 0; i < 13; i++) {
    const x = -11.5 + i * .75;
    if (i % 4 === 0) continue;
    curve(k, 'burm-blue', [[x, 9.9, -.01], [x + .2, 10.3, .02], [x + .45, 9.9, .04]], .045, 8);
  }
  // Entrance is narrow, with bulging walls and rain-darkened rounded roofs.
  for (const side of [-1, 1]) {
    // Recessed backing and rounded wall lobes replace the former blank slabs.
    // The nearest ornament remains outside x=±3.4, the walking envelope.
    k.box('burm-plaster', side * 7, 4, 13, 6, 8, 14);
    for (const z of [9.2, 15.7]) {
      k.sphere('burm-plaster', side * 6.3, 3.8, z, 2.85, 4.55, 3.2);
      k.sphere('burm-blue', side * 6.55, 7.65, z, 3.02, 1.6, 3.55);
      for (const edge of [-1, 1]) {
        const zz = z + edge * 2.25;
        curve(k, 'burm-blue', [[side * 3.61, .18, zz], [side * 3.59, 1.7, zz - edge * .2], [side * 3.62, 3.2, zz - edge * .6], [side * 3.72, 5.2, z + edge * .8], [side * 4.1, 7, z]], .13);
        curve(k, 'burm-trim', [[side * 3.59, .22, zz - edge * .2], [side * 3.57, 2, zz - edge * .48], [side * 3.61, 3.5, zz - edge * 1.1]], .065);
      }
      for (const y of [1.25, 5.5]) {
        ring(k, 'burm-blue', side * 3.57, y, z, .43, .065, 0, Math.PI / 2);
        k.sphere('burm-trim', side * 3.62, y, z, .11, .19, .19);
      }
      // Discontinuous raised scrolls and a damaged cornice catch the rain light.
      for (let n = 0; n < 6; n++) {
        const pz = z - 2.3 + n * .86;
        if (n === 2) continue;
        curve(k, 'burm-blue', [[side * 3.65, 6.2, pz], [side * 3.68, 6.55, pz + .3], [side * 3.72, 6.2, pz + .6]], .07, 10);
      }
    }
    k.sphere('burm-blue', side * 6.8, 8.2, 13, 4, 2.8, 7.8);
    for (const z of [9, 15.5]) k.window(side * 3.36, 2.2, z, .8, 2.4, side < 0 ? Math.PI / 2 : -Math.PI / 2, false);
  }
  k.box('burm-plaster', 10.6, 4.8, .4, 3.2, 9.6, 11.4);
  k.box('burm-wall', 0, .4, 19.2, 6.8, .8, .4);
  // Continuous rubble against the left court edge explains its collision line.
  for (let i = 0; i < 34; i++) {
    const x = -4.65 - i % 4 * .9, z = -4.6 + Math.floor(i / 4) * 1.18;
    k.box(i % 3 ? 'burm-wall' : 'burm-blue', x, .3 + i % 3 * .27, z, .9 + i % 3 * .16, .6 + i % 4 * .23, .75, i * .57, i % 2 * .15);
  }
  curve(k, 'burm-blue', [[-7.7, 1, -2], [-6.8, 2.4, -2.1], [-5.5, 2.65, -2], [-4.5, 1.5, -2.3]], .45);
  // The wreck sits at the visible court mouth, rather than buried in a facade.
  // Its rightmost wheel/debris edge is x=-4.12, beyond the clear court floor.
  k.box('timber', -5.5, .72, 4.7, 1.8, .18, 2.1, .12, .24);
  for (let i = 0; i < 5; i++) k.box('timber', -6.2 + i * .34, 1.05 + i % 2 * .12, 3.9, .28, .5, .12, .12, -.12);
  ring(k, 'timber', -4.83, .7, 5.22, .62, .09);
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    k.beam('timber', [-4.83, .7, 5.22], [-4.83 + Math.sin(a) * .58, .7 + Math.cos(a) * .58, 5.22], .055);
  }
  k.sphere('iron', -4.83, .7, 5.3, .11, .11, .07);
  for (const z of [4.2, 5.1]) k.beam('timber', [-6, .7, z], [-4.45, .12, z + .38], .09);
  for (let i = 0; i < 9; i++) k.box(i % 2 ? 'burm-wall' : 'burm-blue', -4.55 - i % 3 * .5, .17 + i % 2 * .18, 3.6 + Math.floor(i / 3) * .72, .56, .34, .54, i * .43, .12);
  for (let i = 0; i < 10; i++) {
    const x = -12 + i * .7;
    curve(k, 'foliage', [[x, 12, -.5], [x + .3, 10.5, .2], [x -.1, 9.4, .35]], .032, 10);
    for (let n = 0; n < 4; n++) k.sphere('foliage', x + (n % 2 ? .18 : -.18), 11.8 - n * .6, .32, .2, .12, .08);
  }
  // Thin, irregular puddle silhouettes keep the cobbles visible and avoid the
  // pale rectangular planes of the first blockout. Their surface has no height.
  for (const [x, z, rx, rz] of [[.8, 1.5, 2, .85], [.1, 11, 1.35, .55], [-1.3, 7.4, .68, .35], [2.3, 4.5, .78, .43]]) {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 28; i++) {
      const a = i / 28 * tau, r = .86 + Math.sin(a * 3 + z) * .09 + Math.cos(a * 5) * .05;
      const px = Math.cos(a) * rx * r, pz = Math.sin(a) * rz * r;
      if (i === 0) shape.moveTo(px, pz); else shape.lineTo(px, pz);
    }
    shape.closePath();
    k.add(new THREE.ShapeGeometry(shape), 'burm-puddle', x, .018, z, 1, 1, 1, new THREE.Euler(-Math.PI / 2, 0, 0));
  }
  return {
    spawn: { x: 0, z: 16.4, yaw: 0, pitch: .02 }, walkable, heightAt,
    sky: '#46565e', fog: '#7b8c8b', light: '#bfced0', ambient: .72, weather: 'rain', water: true,
    landmarks: [
      { id: 'burmecia-entry', name: 'The city of rain', note: 'The first-visit street is already damaged, under a continuous blue-gray wash of rain.', x: 0, z: 12 },
      { id: 'burmecia-court', name: 'The ruined stair court', note: 'Twisting balcony rails, patterned walls and fallen ornament frame a clear route.', x: .5, z: .2 },
      { id: 'burmecia-stairs', name: 'The right-hand stair', note: 'The short stair reaches a closed door; the throne courtyard lies beyond other game areas.', x: 6, z: -10.5 },
    ],
  };
}

function treno(k: CityKit): CityLayout {
  // Night entrance and right-hand dock overlook. Docks stay below the route;
  // the game uses a ladder, not an invented grand staircase to its lower stalls.
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00439-Treno-Wishing-Well-Gemini-Stellazzio.webp
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00428-Treno-ATE-Pursuit-Ambition.webp
  // https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00443-Treno-Taurus-Stellazzio.webp
  k.material('treno-stone', 'stone', '#9d9689', { roughness: .82 });
  k.material('treno-road', 'paving', '#aca38d', { roughness: .72 });
  k.material('treno-roof', 'redRoof', '#663e3b', { roughness: .8 });
  k.material('treno-canvas', 'plaster', '#6c283c', { roughness: 1 });
  k.material('treno-wood', 'timber', '#685344', { roughness: .92 });
  k.material('treno-bronze', 'brass', '#857348', { metalness: .73, roughness: .4 });
  const widths = [4.8, 6.25, 7.1, 7.1, 7.1, 6.25, 4.8];
  const walkable: Rect[] = widths.map((w, i) => ({ minX: -w, maxX: w, minZ: -1 + i * 2, maxZ: 1 + i * 2 }));
  walkable.push({ minX: 7.1, maxX: 11, minZ: 3, maxZ: 5 });
  walkable.push({ minX: 11, maxX: 15, minZ: 1, maxZ: 8 });
  const heightAt = (x: number, _z: number) => -clamp((x - 7.1) / 3.9, 0, 1) * 1.2;
  for (const r of walkable.slice(0, 7)) floor(k, 'treno-road', r);
  for (let i = 0; i < 10; i++) {
    const h = -(i + 1) * .12;
    k.box('treno-stone', 7.1 + (i + .5) * .39, h - .25, 4, .39, .5, 2);
  }
  floor(k, 'treno-road', walkable[8], -1.2);
  // Segment edges approximate the screen's curved platform, with exactly the
  // same exposed boundaries in rendered parapets and collision geometry.
  for (const [a, b, c, d] of perimeter(walkable)) parapet(k, a, b, c, d, heightAt(a, b), heightAt(c, d), 'treno-stone');
  k.cylinder('treno-stone', 0, -5.5, 6, 6.3, 10.4, 7.1);
  for (const r of [2.1, 2.5, 4.1, 4.35]) ring(k, 'trim', 0, .01, 6, r, .025, Math.PI / 2);
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16;
    k.beam('trim', [Math.sin(a) * 2.55, .012, 6 + Math.cos(a) * 2.55], [Math.sin(a) * 4.05, .012, 6 + Math.cos(a) * 4.05], .027);
  }
  for (const [x, z] of [[-7.4, 3.5], [-5.1, 11.8], [6.55, 10.8], [15.3, 2]]) lampPost(k, x, z, heightAt(x, z), '#ffd08b');
  // Red-roofed rounded tower and narrow raised stone bridge frame the upper
  // city, rather than a large invented glass-domed palace.
  k.cylinder('treno-stone', -7.8, 4.1, -8.7, 3.3, 14.5, 2.8);
  for (const y of [.2, 4.6, 8.7]) k.cylinder('trim', -7.8, y, -8.7, 3.35 - y * .03, .22);
  k.cone('treno-roof', -7.8, 13.4, -8.7, 3.7, 5);
  k.cone('treno-bronze', -7.8, 16.4, -8.7, .35, 1.7);
  k.window(-7.8, 3.5, -5.43, .8, 2.9);
  k.window(-7.8, 7.5, -5.62, .7, 2.3);
  k.box('treno-stone', -1.6, 1.3, -7.4, 8.8, .65, 2.6);
  parapet(k, -5.8, -6.1, 2.8, -6.1, 1.65, 1.65, 'treno-stone');
  parapet(k, -5.8, -8.7, 2.8, -8.7, 1.65, 1.65, 'treno-stone');
  k.arch('treno-stone', -1.5, -5.5, -7.4, 6.2, 6.4, 2);
  k.cylinder('treno-stone', 6.5, 4.1, -11.5, 4.2, 15, 3.6);
  k.sphere('treno-roof', 6.5, 11.3, -11.5, 4.7, 2.6, 4.7);
  for (const x of [4.8, 7.9]) k.window(x, 4.9, -7.62, .62, 3.4);
  // The lower docks are a layered view from the parapet. Planks, piers and
  // modest cloth stalls visibly contrast with the upper masonry and gold lamps.
  k.water(8, -6.3, -1, 100, 105, '#142b43');
  for (let n = 0; n < 22; n++) {
    const x = 16.5 + n * .43;
    k.box('treno-wood', x, -4.5 + (n % 3 - 1) * .025, -2.5, .4, .2, 13.5 - n % 4 * .3, 0, n % 2 * .007);
  }
  for (const x of [16.8, 21, 25.2]) for (const z of [-8.3, 3.4]) {
    k.cylinder('treno-wood', x, -5.6, z, .16, 3.5, .13);
    k.cylinder('iron', x, -4.1, z, .19, .09);
  }
  k.box('treno-wood', 21.7, -3.6, -7.4, 6.4, 1.6, 1.4);
  for (const x of [18.4, 25]) k.cylinder('treno-wood', x, -2.8, -5.9, .08, 3.4);
  for (let stripe = 0; stripe < 10; stripe++) k.box(stripe % 4 === 0 ? 'gold' : 'treno-canvas', 18.6 + stripe * .65, -1.6, -7, .66, .07, 3.6, 0, -.05);
  k.box('treno-canvas', 21.6, -1.85, -5.18, 6.8, .5, .05);
  for (let i = 0; i < 9; i++) {
    crate(k, 18.2 + i % 3 * .8, -4.38, -2.3 + Math.floor(i / 3) * .85, .64);
    if (i < 5) pot(k, 19 + i * 1.05, -2.75, -6.8, .29, false);
  }
  k.lantern(18.6, -2.4, -5.7, '#e9a561'); k.lantern(24.7, -2.4, -5.7, '#e9a561');
  // A ladder below the landing is visible context, not an interactive descent.
  for (const z of [4.4, 5.3]) k.beam('treno-wood', [15.3, -1.5, z], [15.65, -4.4, z], .07);
  for (let i = 0; i < 9; i++) k.beam('treno-wood', [15.3 + i * .04, -1.6 - i * .32, 4.4], [15.3 + i * .04, -1.6 - i * .32, 5.3], .06);
  // Thick, shadowed masonry behind the entrance keeps the night skyline dense.
  for (let i = 0; i < 7; i++) {
    const x = -28 + i * 8, z = -26 - i % 3 * 4, h = 9 + i % 4 * 3;
    k.house(x, z, 6.5, 8, h, { y: -3, wall: 'treno-stone', roof: 'treno-roof' });
  }
  return {
    spawn: { x: 0, z: 10.8, yaw: -.3, pitch: .015 }, walkable, heightAt,
    sky: '#08152d', fog: '#21354b', light: '#a8b9de', ambient: .55, weather: 'none', water: true,
    landmarks: [
      { id: 'treno-circle', name: 'The upper terrace', note: 'Circular paving and ornate lamps above a city of dark blue water.', x: 0, z: 6 },
      { id: 'treno-tower', name: 'The tower walkway', note: 'A compact red-roofed stone tower frames the upper skyline.', x: -3, z: 1 },
      { id: 'treno-docks', name: 'The dock overlook', note: 'Rough planks and cloth stalls sit below the stone terrace; the ladder descent is outside this walk.', x: 13.2, z: 5 },
    ],
  };
}

export function buildUrbanCity(id: string, k: CityKit): CityLayout | null {
  switch (id) {
    case 'alexandria': return alexandria(k);
    case 'lindblum': return lindblum(k);
    case 'burmecia': return burmecia(k);
    case 'treno': return treno(k);
    default: return null;
  }
}
