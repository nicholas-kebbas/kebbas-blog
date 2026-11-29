import * as THREE from 'three';
import type { CityKit, CityLayout } from './city-kit';
import { buildAlexandriaCastle } from './city-alexandria-castle.ts';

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

/** Small authored joinery details, merged through CityKit with the architecture.
 * They supply readable scale without new textures or production game assets. */
function barrel(k: CityKit, x: number, y: number, z: number, r = .35, h = .85, mat = 'timber') {
  const profile = [new THREE.Vector2(r * .83, 0), new THREE.Vector2(r, h * .3), new THREE.Vector2(r * 1.02, h * .55), new THREE.Vector2(r * .83, h)];
  k.add(new THREE.LatheGeometry(profile, 16), mat, x, y, z);
  k.cylinder(mat, x, y + h - .025, z, r * .82, .05);
  for (const yy of [.12, .47, .86]) ring(k, 'iron', x, y + h * yy, z, r * (yy > .8 ? .9 : 1.015), .025, Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12;
    k.beam('dark', [x + Math.cos(a) * r * .84, y + .04, z + Math.sin(a) * r * .84], [x + Math.cos(a) * r * .84, y + h - .04, z + Math.sin(a) * r * .84], .012);
  }
}

function masonryArch(k: CityKit, mat: string, x: number, y: number, z: number, r: number, depth: number, yaw = 0, count = 13) {
  for (let i = 0; i < count; i++) {
    const a = (i + .5) / count * Math.PI;
    const lx = Math.cos(a) * r, ly = Math.sin(a) * r;
    k.box(mat, x + lx * Math.cos(yaw), y + ly, z - lx * Math.sin(yaw), r * Math.PI / count * .86, .25 + r * .07, depth, yaw, a - Math.PI / 2);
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
  // Worn plinth, staggered exposed stone corners and darker infill replace the
  // blank ground-floor slab. Close shops echo Main Street's cloth, shutters,
  // baskets and irregular joinery, rather than inventing named businesses.
  const front = d / 2;
  for (let row = 0; row < 3; row++) for (let col = 0; col < Math.ceil(w / .85); col++) {
    const lx = -w / 2 + .4 + col * .85 + row % 2 * .16;
    if (lx > w / 2 - .18 || Math.abs(lx) < .85) continue;
    k.box(row % 2 ? 'alex-sandstone' : 'stone', ...point(lx, .12 + row * .23, front + .025), .76, .2, .075, yaw);
  }
  for (const side of [-1, 1]) {
    const lx = side * w * .31;
    k.box('timber', ...point(lx, 1.42, front + .065), 1.5, 1.75, .12, yaw);
    k.box('dark', ...point(lx, 1.45, front + .14), 1.25, 1.48, .045, yaw);
    for (let n = 0; n < 4; n++) k.box('alex-sunwood', ...point(lx - .49 + n * .326, 1.43, front + .18), .045, 1.44, .055, yaw);
    for (const yy of [.91, 1.65, 2.19]) k.box('alex-sunwood', ...point(lx, yy, front + .2), 1.4, .06, .07, yaw);
    for (const shutter of [-1, 1]) {
      const slx = lx + shutter * .91;
      k.box('alex-shutter', ...point(slx, 1.4, front + .12), .3, 1.7, .16, yaw + shutter * .09);
      for (let n = 0; n < 8; n++) k.box('timber', ...point(slx, .69 + n * .2, front + .23), .27, .035, .04, yaw);
    }
    k.box('alex-sandstone', ...point(lx, .52, front + .12), 1.75, .17, .28, yaw);
    k.box('timber', ...point(lx, 2.37, front + .1), 1.8, .14, .21, yaw);
    // Cloth projects only overhead; all floor props stay outside the route.
    for (let n = 0; n < 6; n++) {
      const ax = lx - .83 + n * .33;
      k.box(n % 2 ? 'alex-cloth' : 'alex-red', ...point(ax, 2.82, front + .35), .335, .035, .75, yaw);
      k.box(n % 2 ? 'alex-cloth' : 'alex-red', ...point(ax, 2.69, front + .71), .335, .23, .04, yaw);
    }
    for (const edge of [-.98, .98]) {
      k.beam('timber', point(lx + edge, 2.22, front + .08), point(lx + edge, 2.8, front + .71), .045);
    }
    // Curved bays have individual sill brackets and framed shutter hinges.
    for (const dx of [-.54, .54]) {
      k.beam('timber', point(lx + dx, h * .57 - .6, front + .08), point(lx + dx, h * .57 - .19, front + .74), .11);
    }
  }
  const signX = w * .12;
  curve(k, 'iron', [point(signX, 3.55, front + .03), point(signX, 3.69, front + .6), point(signX, 3.45, front + .72)], .035, 12);
  k.box('alex-sunwood', ...point(signX, 3.06, front + .65), .63, .62, .08, yaw, -.05);
  k.box('alex-cloth', ...point(signX, 3.08, front + .7), .5, .46, .025, yaw, -.05);
  for (const yy of [2.94, 3.07, 3.2]) k.box('alex-red', ...point(signX, yy, front + .72), yy === 3.07 ? .3 : .2, .025, .02, yaw);
  // Roof eaves, proud ridge caps, a dormer and staggered chimney courses make
  // the oversized painted silhouette legible from a moving eye-height view.
  for (const edge of [-1, 1]) {
    k.beam('timber', point(-w / 2 - .32, h + .035, edge * (d / 2 + .34)), point(w / 2 + .32, h + .035, edge * (d / 2 + .34)), .14);
  }
  k.beam('alex-sandstone', point(0, h + w * .46, -d / 2 - .24), point(0, h + w * .46, d / 2 + .24), .17);
  const dormer = point(-w * .12, h + .7, front * .65);
  k.box(wall, ...dormer, 1.15, 1.55, .9, yaw);
  k.window(...point(-w * .12, h + .18, front * .65 + .48), .57, .95, yaw, false);
  bowedRoof(k, 'alex-roof', dormer[0], h + 1.48, dormer[2], 1.5, .95, 1.3, yaw);
  for (let n = 0; n < 6; n++) {
    k.box(n % 2 ? 'alex-sandstone' : 'stone', chimney[0], chimney[1] - .7 + n * .29, chimney[2], .68, .07, .68, yaw);
  }
  // Small flower boxes, individual stalks and recessed leaded panes bring the
  // rounded bays down to a believable human scale. The boxes sit above every
  // walking eye line and remain part of the facade, not street obstructions.
  for (const side of [-1, 1]) {
    const lx = side * w * .29, by = h * .57 + .12;
    for (const dx of [-.2, .2]) k.beam('brass', point(lx + dx, by + .13, front + 1.045), point(lx + dx, by + 1.2, front + 1.045), .022);
    for (const yy of [.43, .83]) k.beam('brass', point(lx - .33, by + yy, front + 1.05), point(lx + .33, by + yy, front + 1.05), .024);
    k.box('alex-shutter', ...point(lx, by - .23, front + 1.01), 1.05, .36, .36, yaw);
    k.box('dark', ...point(lx, by - .035, front + 1.01), .91, .025, .25, yaw);
    for (const yy of [-.34, -.13]) k.box('alex-sunwood', ...point(lx, by + yy, front + 1.21), 1.09, .035, .045, yaw);
    for (let n = 0; n < 5; n++) {
      const px = lx - .4 + n * .2, py = by + .08 + n % 3 * .045;
      k.beam('foliage', point(px, by - .01, front + 1.04), point(px + .04, py + .22, front + 1.08), .014);
      for (const sign of [-1, 1]) k.add(new THREE.PlaneGeometry(.16, .075), 'leafLight', ...point(px + sign * .055, py, front + 1.08), 1, 1, 1, new THREE.Euler(.2, yaw, sign * .4));
      // Low-poly petals avoid hundreds of spherical details on mobile.
      for (let petal = 0; petal < 5; petal++) {
        const a = petal * tau / 5;
        k.add(new THREE.CircleGeometry(.038, 5), n % 2 ? 'alex-cloth' : 'alex-red', ...point(px + .04 + Math.cos(a) * .04, py + .22 + Math.sin(a) * .04, front + 1.1), 1, 1, 1, new THREE.Euler(0, yaw, 0));
      }
    }
  }
  // A short run of real eave tiles gives the silhouette thickness without
  // tessellating the entire roof. Their uneven overlaps catch low-angle light.
  for (let n = 0; n < Math.ceil(w / .38); n++) {
    const lx = -w / 2 + n * .38;
    k.box('alex-roof', ...point(lx, h + .08 + n % 3 * .015, front + .39), .355, .12, .2, yaw, (n % 3 - 1) * .018);
  }
  for (const side of [-1, 1]) {
    const px = side * (w / 2 - .18);
    k.beam('alex-shutter', point(px, .72, front + .085), point(px, h - .1, front + .085), .075);
    for (const yy of [1.2, 3.2, h - .4]) k.box('iron', ...point(px, yy, front + .15), .15, .07, .04, yaw);
  }
  // The corridor has an 85 cm facade margin. The square/rear facades touch
  // navigation directly, so their loose goods remain omitted from the floor.
  if (Math.abs(x) < 8 && yaw !== 0) {
    const p = point(w * .36, 0, front + .35);
    barrel(k, p[0], 0, p[2], .25, .66, 'alex-sunwood');
    const q = point(-w * .42, 0, front + .33);
    crate(k, q[0], 0, q[2], .47);
    k.box('alex-cloth', q[0], .52, q[2], .43, .09, .43, yaw);
  }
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
  k.material('alex-sandstone', 'stone', '#c5b597', { roughness: .92 });
  k.material('alex-sunwood', 'timber', '#a07b50', { roughness: .91 });
  k.material('alex-shutter', 'timber', '#637f71', { roughness: .86 });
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
  // Kiosk joins and decorative panels stay inside the carved central island.
  for (const side of [-1, 1]) {
    k.box('gold', side * 1.29, .25, -2.35, .06, .13, 2.1);
    k.box('gold', side * 1.29, 1.49, -2.35, .06, .13, 2.1);
    for (let n = 0; n < 4; n++) {
      const zz = -3.17 + n * .54;
      k.box('alex-cloth', side * 1.315, .87, zz, .025, .95, .35);
      k.sphere('gold', side * 1.34, .87, zz, .04, .12, .12);
    }
    for (const zz of [-3.35, -1.36]) k.box('gold', side * 1.28, .87, zz, .09, 1.6, .09);
    curve(k, 'gold', [[side * 1.18, 2.84, -1.25], [side * .8, 3.05, -1.25], [side * .55, 3.02, -1.25]], .045, 12);
  }
  for (let n = 0; n < 22; n++) {
    const a = n * tau / 22;
    k.sphere(n % 2 ? 'gold' : 'alex-red', Math.cos(a) * 1.64, 3.09, -2.35 + Math.sin(a) * 1.25, .12, .2, .1);
  }
  k.box('alex-cloth', -.7, 1.77, -1.2, .36, .035, .21, -.13);
  k.cylinder('brass', .65, 1.83, -1.2, .12, .17);
  k.lantern(0, 2.6, -1.05, '#ffcf8a');
  // A modest market margin: props stay against walls, outside the floor union.
  for (let i = 0; i < 4; i++) { crate(k, -9.55, 0, -5.8 + i * .9, .65); pot(k, 9.55, 0, -6 + i, .36); }
  // Original surrounding roof volumes close the former blank terrain edges.
  // These are atmospheric backsides, not claims about additional game routes.
  for (let n = 0; n < 9; n++) {
    const xx = -24 + n * 6, zz = -24 - n % 3 * 3.5, hh = 8.4 + n % 4 * 1.15;
    k.box(n % 3 ? 'alex-plaster' : 'alex-green', xx, hh / 2, zz, 6.8, hh, 8);
    bowedRoof(k, 'alex-roof', xx, hh, zz, 7.7, 3.3, 8.7, (n % 3 - 1) * .09);
    k.box('alex-sandstone', xx + 1.8, hh + 3, zz - 1.5, .75, 2.2, .7);
    k.window(xx - 1.5, hh - 2.6, zz + 4.03, .8, 1.7, 0, false);
    k.window(xx + 1.4, hh - 2.4, zz + 4.03, .65, 1.5, 0, false);
  }
  for (const side of [-1, 1]) {
    k.box('alex-green', side * 17.7, 4.4, 12, 7, 8.8, 23);
    bowedRoof(k, 'alex-roof', side * 17.7, 8.8, 12, 8.3, 3.4, 24);
    for (let n = 0; n < 5; n++) {
      const zz = -6.5 + n * .53;
      k.box('alex-sunwood', side * 9.52, .95, zz, .68, .08, .47);
      k.sphere(n % 2 ? 'leafLight' : 'foliage', side * 9.55, 1.2, zz, .21, .16, .23);
    }
  }
  // Drain covers and separate edge setts sit flush with the street; they add
  // close-range scale while the broad path and castle view remain clear.
  for (const side of [-1, 1]) for (const zz of [7.1, 12.9, 20.2]) {
    k.box('dark', side * 3.15, .008, zz, .55, .018, .94);
    for (let n = 0; n < 8; n++) k.box('iron', side * 3.15, .025, zz - .37 + n * .105, .52, .018, .032);
  }
  for (let n = 0; n < 35; n++) for (const side of [-1, 1]) {
    k.box(n % 4 ? 'alex-sandstone' : 'stone', side * 3.45, .008, 6.28 + n * .44, .22, .022, .4, (n % 3 - 1) * .025);
  }
  buildAlexandriaCastle(k);
  return {
    spawn: { x: 0, z: 19, yaw: 0, pitch: .27 }, walkable,
    sky: '#7facc2', fog: '#d8d0b5', light: '#fff0cf', ambient: 1.1, weather: 'none',
    landmarks: [
      { id: 'alexandria-main-street', name: 'Main Street', note: 'Above the red roofs, the castle’s paired towers frame Alexandria’s enormous crystal blade.', x: 0, z: 13 },
      { id: 'alexandria-ticket-square', name: 'The ticket square', note: 'Walk around the red-and-gold ticket kiosk, beneath the festival bunting.', x: 3.7, z: -1.5 },
      { id: 'alexandria-alley', name: 'The alley mouth', note: 'Red eaves lean over this narrow passage. A closed door marks the end of the walk.', x: 7.2, z: -13.5 },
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
  k.material('lind-dark-brick', 'stone', '#785746', { roughness: .94 });
  k.material('lind-cut-stone', 'stone', '#c0a386', { roughness: .83 });
  k.material('lind-wood', 'timber', '#6e4c3b', { roughness: .87 });
  k.material('lind-paper', 'plaster', '#b8a17f', { roughness: 1 });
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
  // The hideout reads as a deeply built, curved civic facade: stacked stone
  // bases, a double door, chunky voussoirs and weathered copper joinery.
  // Keep its final projection below z=.7, where the walking floor begins.
  for (const side of [-1, 1]) {
    const xx = -1.3 + side * 2.15;
    k.box('lind-cut-stone', xx, .24, .05, .75, .48, .8);
    k.box('lind-dark-brick', xx, 1.95, .01, .44, 3, .68);
    k.box('lind-cut-stone', xx, 3.52, .08, .69, .24, .74);
    for (let n = 0; n < 7; n++) k.box('lind-cut-stone', xx, .66 + n * .4, .37, .5, .065, .12);
    curve(k, 'lind-pipe', [[xx, 4.1, .43], [xx + side * .5, 4.8, .42], [xx + side * .52, 6.2, .4], [xx + side * .26, 8.6, .23]], .075, 22);
    for (const yy of [4.3, 6, 8.2]) k.box('iron', xx + side * .45, yy, .24, .28, .12, .35);
  }
  k.box('lind-wood', -1.3, 1.5, .53, .12, 2.8, .07);
  for (const side of [-1, 1]) for (const yy of [.68, 1.61, 2.45]) {
    k.box('iron', -1.3 + side * .65, yy, .55, .79, .075, .04);
    for (const dx of [-.3, .3]) k.sphere('lind-pipe', -1.3 + side * .65 + dx, yy, .586, .035, .035, .02);
  }
  masonryArch(k, 'lind-cut-stone', -1.3, 2.29, .45, 1.6, .25);
  for (const radius of [1.83, 1.95]) ring(k, 'lind-pipe', -1.3, 7.1, .38, radius, .04);
  for (let n = 0; n < 24; n++) {
    const a = tau * n / 24;
    k.sphere('lind-cut-stone', -1.3 + Math.sin(a) * 1.84, 7.1 + Math.cos(a) * 1.84, .44, .065, .065, .04);
  }
  for (const side of [-1, 1]) {
    const xx = -1.3 + side * 3.2;
    k.box('lind-dark-brick', xx, 3, -.16, .7, 5.7, .33);
    k.box('lind-cut-stone', xx, 5.95, -.08, 1.1, .32, .58);
    k.sphere('lind-cut-stone', xx, 6.27, -.04, .47, .38, .38);
    k.box('lind-cut-stone', xx, .38, -.02, 1.1, .32, .6);
  }
  for (let n = 0; n < 9; n++) {
    const xx = -5.5 + n * 1.02;
    k.box(n % 3 ? 'lind-brick' : 'lind-dark-brick', xx, 9.58, -.08, .9, .29, .45);
    k.beam('lind-wood', [xx, 9.45, -.05], [xx, 9.93, .28], .11);
  }
  // Roof seams follow its broad copper curve; chimney caps are deliberately
  // uneven and small, retaining the clock as the primary vertical landmark.
  for (let n = 0; n < 8; n++) {
    const zz = -8.5 + n * 1.05;
    curve(k, 'lind-pipe', [[-6.2, 10.05, zz], [-4.5, 11.12, zz], [-1.3, 13.46, zz], [1.9, 11.12, zz], [3.6, 10.05, zz]], .025, 20);
  }
  for (const [xx, zz, hh] of [[-4.9, -7.2, 2.7], [1.8, -7.5, 1.8]]) {
    k.cylinder('lind-pipe', xx, 11.8 + hh / 2, zz, .21, hh);
    k.cylinder('lind-patina', xx, 11.8 + hh, zz, .38, .16);
  }
  // Neighbour's wall closes the left side of the stairs and terrace. Arched
  // windows, weathered copper awnings and downpipes echo the inspected facade.
  k.box('lind-brick', -10, 5.5, 10, 8, 11, 26);
  for (let z = 1.3; z <= 21; z += 3.9) {
    k.window(-5.98, 5.2, z, 1.5, 3.8, Math.PI / 2, false);
    k.window(-5.98, .55, z, 1.1, 2.6, Math.PI / 2, false);
    k.box('lind-patina', -5.55, 4.15, z, 1.1, .15, 3.45, 0, -.14);
  }
  for (const z of [3, 11, 19]) {
    const pipeX = z < 14 ? -6.25 : -5.6;
    k.cylinder('lind-pipe', pipeX, 5.8, z, .16, 11.6);
    for (const y of [1, 4.2, 8.5]) k.cylinder('iron', pipeX, y, z, .21, .1);
  }
  // Close theater frontage: real thickness at window heads, sills and brick
  // piers. All new ground-level masonry ends at x=-6, the navigation boundary.
  for (let n = 0; n < 7; n++) {
    const zz = -.5 + n * 3.9;
    k.box('lind-dark-brick', -6.13, 5.2, zz, .25, 10.4, .58);
    for (let row = 0; row < 13; row++) {
      k.box(row % 3 ? 'lind-cut-stone' : 'lind-brick', -6.015, .35 + row * .77, zz, .025, .13, .62);
    }
    k.box('lind-cut-stone', -6.2, .3, zz, .4, .6, .93);
    k.box('lind-cut-stone', -6.07, 9.93, zz, .14, .34, .92);
  }
  for (let zz = 1.3; zz <= 21; zz += 3.9) {
    masonryArch(k, 'lind-cut-stone', -5.96, 8.24, zz, .89, .15, Math.PI / 2, 11);
    k.box('lind-cut-stone', -5.9, 5.08, zz, .22, .22, 1.9);
    for (const dz of [-.52, .52]) {
      k.beam('iron', [-5.8, .7, zz + dz], [-5.8, 2.85, zz + dz], .035);
    }
    for (const yy of [1.1, 2.05]) k.box('iron', -5.78, yy, zz, .04, .035, 1.12);
    for (let seam = 0; seam < 5; seam++) k.box('lind-pipe', -5.54, 4.25, zz - 1.43 + seam * .715, 1.09, .025, .025, 0, -.14);
    k.box('lind-patina', -6.05, 10.8, zz, .28, .23, 4.15);
  }
  // A narrow stone shelf and maintenance goods occupy the closed margin next
  // to the entrance stairs. The wide walking stair itself stays completely free.
  k.box('lind-dark-brick', -4.57, .75, 21.15, 2.84, 1.5, 3.8);
  k.box('lind-road', -4.57, 1.5, 21.15, 2.84, .12, 3.8);
  barrel(k, -4.35, 1.56, 22.1, .36, .9, 'lind-wood');
  crate(k, -5.1, 1.56, 21.1, .73);
  k.box('lind-wood', -5.55, 2.75, 20.1, .18, 2.1, 1.2);
  k.box('lind-paper', -5.44, 2.75, 20.1, .025, 1.84, .97);
  for (const yy of [2.2, 2.42, 3.25]) k.box('lind-dark-brick', -5.42, yy, 20.1, .02, .055, .64);
  // A pictorial poster's oval and linework add a theater cue without fabricated
  // game text, logos, or a new traversable destination.
  k.sphere('banner', -5.4, 2.87, 20.1, .035, .28, .24);
  for (let n = 0; n < 6; n++) {
    const zz = -.9 + n * 2.25;
    masonryArch(k, 'lind-cut-stone', 10.95, -6.9, zz, .95, .33, Math.PI / 2, 9);
    k.box('lind-dark-brick', 10.8, -5.9, zz, .28, 3.6, .14);
    k.box('lind-cut-stone', 11.05, -.45, zz, .7, .44, .7);
  }
  for (const [x, z] of [[9.2, -2.3], [11.1, 5], [8.3, 11.1]]) lampPost(k, x, z, 0, '#ffe1b4');
  // Dense lower city: roof/pipe silhouettes, kept below the terrace view.
  for (let i = 0; i < 16; i++) {
    const x = 23 + (i % 4) * 8, z = -30 + Math.floor(i / 4) * 12, h = 14 + i % 5 * 3;
    k.house(x, z, 6.5, 8, h, { y: -23, wall: 'lind-brick', roof: 'lind-patina' });
    k.cylinder('lind-pipe', x + 2.7, -17 + h / 2, z - 2, .35, h + 7);
    k.box('lind-dark-brick', x, -23 + h * .35, z + 4.05, 6.6, .28, .18);
    k.box('lind-patina', x, -23 + h - .22, z + 4.25, 7.1, .24, .65);
    for (const dx of [-1.8, 0, 1.8]) k.window(x + dx, -23 + h * .56, z + 4.07, .55, 1.5, 0, false);
    if (i % 3 === 0) k.beam('lind-pipe', [x - 2.7, -18, z + 4.3], [x - 2.7, -23 + h, z + 4.3], .13);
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
  // Exposed service fittings belong to the theater wall, not a transplanted
  // Industrial District. Flanges, valve spokes and vent slats give the broad
  // existing pipes a readable manufactured scale at the entrance and overlook.
  for (const zz of [3, 11, 19]) {
    const xx = zz < 14 ? -6.25 : -5.6;
    const at = (ly: number, lz: number): Point => [xx + .23, ly, zz + lz];
    ring(k, 'lind-pipe', xx + .31, 3.37, zz, .32, .055, 0, Math.PI / 2);
    for (let n = 0; n < 6; n++) {
      const a = n * tau / 6;
      k.beam('iron', at(3.37, 0), at(3.37 + Math.sin(a) * .29, Math.cos(a) * .29), .035);
    }
    k.box('iron', xx + .13, 3.37, zz, .42, .08, .08);
    for (const yy of [2.95, 5.85, 8.8]) {
      k.cylinder('lind-patina', xx, yy, zz, .24, .13);
      for (let n = 0; n < 6; n++) {
        const a = n * tau / 6;
        k.add(new THREE.CylinderGeometry(.028, .028, .16, 6), 'iron', xx + Math.cos(a) * .2, yy, zz + Math.sin(a) * .2);
      }
    }
  }
  k.box('lind-dark-brick', -5.95, 5.12, 19.1, .06, 1.5, 2.3);
  for (let n = 0; n < 8; n++) k.box('lind-patina', -5.85, 4.5 + n * .17, 19.1, .2, .08, 2.1, 0, -.15);
  // Layered supporting ribs under the terrace make its altitude legible when
  // looking down; nothing bridges into another district's navigable map.
  for (const zz of [-2, 3.7, 9.4]) {
    k.beam('lind-dark-brick', [11.25, -.75, zz], [17.5, -8.1, zz], .42);
    k.beam('lind-pipe', [11.25, -.75, zz], [15.8, -2.3, zz], .2);
    k.beam('lind-pipe', [15.8, -2.3, zz], [17.5, -8.1, zz], .19);
    for (let n = 0; n < 7; n++) k.box('iron', 11.3 + n * .72, -1 - n * .83, zz, .17, .17, .49);
  }
  for (const zz of [2.4, 8.9, 17.7]) {
    const yy = heightAt(-2.5, zz);
    k.box('dark', -2.5, yy + .01, zz, .68, .02, .45);
    for (let n = 0; n < 6; n++) k.box('lind-pipe', -2.77 + n * .108, yy + .027, zz, .028, .022, .4);
  }
  return {
    spawn: { x: 0, z: 21.2, yaw: 0, pitch: -.025 }, walkable, heightAt,
    sky: '#78a8bf', fog: '#c4d7d5', light: '#ffe6c4', ambient: .95, weather: 'none',
    landmarks: [
      { id: 'lindblum-steps', name: 'Theater District steps', note: 'A short descent into the warm masonry of Theater Avenue.', x: 0, z: 16.5 },
      { id: 'lindblum-clock', name: 'Tantalus hideout', note: 'A great clock watches over the paired timber doors and weathered green roof.', x: -1.3, z: 4 },
      { id: 'lindblum-overlook', name: 'The high parapet', note: 'Look down into the mechanical city and across toward a distant aircab.', x: 8.8, z: 4 },
    ],
  };
}

function pointedFace(k: CityKit, mat: string, x: number, y: number, z: number, w: number, h: number, yaw = 0) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * .6);
  s.quadraticCurveTo(w * .42, h * .85, 0, h); s.quadraticCurveTo(-w * .42, h * .85, -w / 2, h * .6); s.closePath();
  k.add(new THREE.ShapeGeometry(s, 22), mat, x, y, z, 1, 1, 1, new THREE.Euler(0, yaw, 0));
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
  k.material('burm-scar', 'stone', '#506d72', { roughness: .89 });
  k.material('burm-lichen', 'plaster', '#647e6b', { roughness: .96 });
  k.material('burm-broken', 'stone', '#94a49b', { roughness: .93 });
  k.material('burm-wood', 'timber', '#4a5752', { roughness: .93 });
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
  // Ragged upper courses and blue fragments break the straight blockout edge.
  // This is the already ruined, rain-soaked entry court, not the throne area.
  for (let n = 0; n < 17; n++) {
    const xx = -8.6 + n * 1.33, hh = .24 + n % 4 * .36;
    k.box(n % 3 ? 'burm-broken' : 'burm-blue', xx, 11.9 + hh / 2, -13.8, 1.25, hh, 1.2, n % 2 * .17, (n % 3 - 1) * .12);
    if (n % 3 === 1) k.add(new THREE.DodecahedronGeometry(.65, 0), 'burm-broken', xx - .35, 12.3 + hh, -13.6, 1, .7, .8);
  }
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
  for (const side of [-1, 1]) {
    curve(k, 'burm-blue', [[-3.15 + side * .43, .6, -9.2], [-3.15 + side * .75, 3.1, -9.2], [-3.15 + side * .36, 6.1, -9.2], [-3.15, 7.15, -9.2]], .09);
    curve(k, 'burm-trim', [[.25 + side * 2.9, .3, -12.5], [.25 + side * 3.13, 4.2, -12.55], [.25 + side * 2.3, 7.7, -12.6], [.25, 9.15, -12.6]], .14);
  }
  // Weathered masonry infill below the blind arch has staggered blocks and
  // broken ends, with a half-fallen lintel lying beyond the walking court.
  for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
    k.box((row + col) % 3 ? 'burm-wall' : 'burm-broken', -1.8 + col * .78 + row % 2 * .12, .31 + row * .61, -12.42, .7, .53, .15, 0, (col % 3 - 1) * .025);
  }
  k.box('burm-blue', -.45, .8, -7.8, 5.2, .68, 1.15, -.17, .16);
  for (let n = 0; n < 8; n++) {
    const xx = -3.35 + n * .74;
    k.add(new THREE.DodecahedronGeometry(.58, 0), n % 3 ? 'burm-broken' : 'burm-blue', xx, .34 + n % 2 * .18, -6.25 - n % 3 * .5, 1, .7, .8, new THREE.Euler(.3, n, .2));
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
    for (const z of [9, 15.5]) {
      // Tall, pinched organic recesses replace the generic shop windows. Their
      // relief is kept outside the ±3.4 walking envelope, even at eye height.
      const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      pointedFace(k, 'burm-dark', side * 3.445, 1.55, z, 1.15, 3.6, yaw);
      for (const edge of [-1, 1]) {
        curve(k, 'burm-blue', [[side * 3.46, 1.5, z + edge * .64], [side * 3.46, 3.9, z + edge * .62], [side * 3.46, 4.85, z + edge * .25], [side * 3.46, 5.22, z]], .055, 20);
        curve(k, 'burm-trim', [[side * 3.47, 1.5, z + edge * .79], [side * 3.47, 3.1, z + edge * .82], [side * 3.47, 4.1, z + edge * .72]], .04, 18);
      }
      k.box('burm-trim', side * 3.51, 1.5, z, .17, .14, 1.41);
      k.beam('burm-blue', [side * 3.43, 1.63, z - .24], [side * 3.43, 4.44, z + .1], .035);
      k.beam('burm-blue', [side * 3.43, 2.84, z - .51], [side * 3.43, 2.91, z + .49], .035);
      // Short broken segments and offset spandrel beads avoid perfect repeats.
      curve(k, 'burm-blue', [[side * 3.48, 5.51, z - .38], [side * 3.48, 5.8, z], [side * 3.48, 5.52, z + .29]], .065, 12);
      k.sphere('burm-broken', side * 3.53, 5.35, z, .06, .13, .13);
    }
    for (let n = 0; n < 11; n++) {
      const zz = 6.7 + n * 1.16, yy = 2.1 + n % 4 * 1.13;
      // Deliberately discontinuous thin cracks and lichen streaks cling to the
      // bulging base; no new collision props are scattered onto the street.
      curve(k, n % 3 ? 'burm-scar' : 'burm-lichen', [[side * 3.5, yy, zz], [side * 3.5, yy - .3, zz + .16], [side * 3.5, yy - .68, zz + .11], [side * 3.5, yy - .84, zz + .29]], .017 + n % 3 * .008, 9);
    }
    for (let n = 0; n < 9; n++) {
      const zz = 6.3 + n * 1.5;
      k.box(n % 3 ? 'burm-scar' : 'burm-wall', side * 3.65, .23 + n % 2 * .04, zz, .35, .43, 1.27, 0, side * .035);
    }
    // Broken urn shards lie in the facade margin, not the clear street floor.
    for (let n = 0; n < 4; n++) k.add(new THREE.DodecahedronGeometry(.2, 0), 'burm-blue', side * (3.88 + n % 2 * .21), .12, 17.9 + n * .22, .75, .6, 1);
  }
  k.box('burm-plaster', 10.6, 4.8, .4, 3.2, 9.6, 11.4);
  // The right court edge now has its own worn organic wall rhythm and deep
  // curved recesses; these face inward but end outside x=9.
  for (const z of [-3.4, .35, 4.1]) {
    pointedFace(k, 'burm-dark', 9.015, .4, z, 1.65, 5.7, -Math.PI / 2);
    for (const edge of [-1, 1]) {
      curve(k, 'burm-blue', [[9.12, .05, z + edge * 1], [9.1, 2.6, z + edge * 1.12], [9.1, 4.8, z + edge * .78], [9.1, 6.4, z]], .095, 20);
      curve(k, 'burm-trim', [[9.18, .14, z + edge * 1.34], [9.18, 2.3, z + edge * 1.3], [9.18, 4.3, z + edge * 1]], .06, 18);
    }
    k.sphere('burm-blue', 9.2, 7.6, z, .25, 1.1, 1.42);
    for (let n = 0; n < 5; n++) k.box('burm-broken', 9.13, .33 + n * .48, z, .15, .37, 1.43 - n * .12, 0, (n % 2 ? 1 : -1) * .04);
  }
  for (let n = 0; n < 10; n++) {
    const zz = -4.4 + n * 1.08;
    k.add(new THREE.DodecahedronGeometry(.52, 0), n % 2 ? 'burm-blue' : 'burm-broken', 9.64 + n % 3 * .21, .3, zz, .8, .64, 1.1);
  }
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
  // Split axle, iron straps and exposed end grain make the nearby cart read
  // as an abandoned object instead of a few disconnected rectangular boards.
  k.beam('burm-wood', [-6.3, .65, 4.1], [-4.45, .65, 4.9], .14);
  for (let n = 0; n < 5; n++) k.box('burm-wood', -5.53, .88 + n % 2 * .045, 3.91 + n * .37, 1.5, .085, .29, .12, .2);
  for (const xx of [-6.13, -5.09]) k.box('iron', xx, .91, 4.72, .055, .045, 1.77, .12, .2);
  curve(k, 'iron', [[-6.3, .4, 4.4], [-6.5, .66, 4.54], [-6.45, .8, 4.83]], .035, 9);
  for (let i = 0; i < 9; i++) k.box(i % 2 ? 'burm-wall' : 'burm-blue', -4.55 - i % 3 * .5, .17 + i % 2 * .18, 3.6 + Math.floor(i / 3) * .72, .56, .34, .54, i * .43, .12);
  for (let i = 0; i < 10; i++) {
    const x = -12 + i * .7;
    curve(k, 'foliage', [[x, 12, -.5], [x + .3, 10.5, .2], [x -.1, 9.4, .35]], .032, 10);
    for (let n = 0; n < 4; n++) k.sphere('foliage', x + (n % 2 ? .18 : -.18), 11.8 - n * .6, .32, .2, .12, .08);
  }
  // Compressed receding roof lobes and broken finials, deliberately in cool
  // low contrast. They add a city beyond the ruin without inventing a route.
  for (let n = 0; n < 7; n++) {
    const xx = -17 + n * 5.2, zz = -22 - n % 3 * 4, hh = 10 + n % 4 * 1.8;
    k.box('burm-scar', xx, hh / 2, zz, 5.4, hh, 7);
    k.sphere('burm-blue', xx, hh, zz, 3.3, 2.1 + n % 2, 4.2);
    curve(k, 'burm-wall', [[xx - 2.5, hh - 1, zz + 3.1], [xx - 1.8, hh + 1.7, zz + 3.2], [xx, hh + 2.8, zz + 3.2], [xx + 2.2, hh, zz + 3.2]], .13, 18);
    if (n % 2 === 0) k.cone('burm-broken', xx - .8, hh + 3, zz, .4, 2.2);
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
  // Remnants of leaded glass and small branching ribs retain the organic
  // blue facade language. Missing panes and snapped ends carry the damage
  // right to eye height, without adding rubble into the clear walking strip.
  for (const side of [-1, 1]) for (const zz of [9, 15.5]) {
    const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    for (let n = 0; n < 4; n++) {
      const z0 = zz - .39 + n * .25, y0 = 2.04 + n % 2 * .48;
      curve(k, 'burm-trim', [[side * 3.424, y0, z0], [side * 3.424, y0 + .55, z0 + .22], [side * 3.424, y0 + 1.05, z0 + .06]], .018, 6);
      if (n % 2) {
        const shard = new THREE.Shape(); shard.moveTo(-.08, 0); shard.lineTo(.13, .19); shard.lineTo(.03, .41); shard.closePath();
        k.add(new THREE.ShapeGeometry(shard), 'burm-blue', side * 3.426, y0 + .2, z0, 1, 1, 1, new THREE.Euler(0, yaw, 0));
      }
    }
    for (let n = 0; n < 4; n++) {
      const y0 = .5 + n * .18;
      curve(k, n % 2 ? 'burm-lichen' : 'burm-scar', [[side * 3.48, y0, zz - .6], [side * 3.48, y0 - .12, zz], [side * 3.48, y0 + .04, zz + .7]], .017, 8);
    }
  }
  // Water-dark seams, displaced edge stones and surviving engraved petals
  // keep the rain court from reading as an undifferentiated flat texture.
  for (const [cx, cz] of [[.8, 1.5], [.1, 11]]) {
    for (let n = 0; n < 14; n++) {
      const a = n * tau / 14;
      k.box(n % 4 ? 'burm-scar' : 'burm-trim', cx + Math.sin(a) * 1.65, .013, cz + Math.cos(a) * 1.65, .13, .021, .36, a);
    }
  }
  for (const side of [-1, 1]) for (let n = 0; n < 17; n++) {
    const zz = 6.2 + n * .74;
    k.box(n % 3 ? 'burm-scar' : 'burm-wall', side * 3.19, .009, zz, .22, .019, .63, (n % 3 - 1) * .05);
  }
  // Broken balcony drainage hangs behind the court rather than replacing its
  // sculptural architecture with a new cathedral or unverified statue.
  for (const xx of [-10.8, -6.3]) {
    for (let n = 0; n < 8; n++) {
      const a = n * Math.PI * .41;
      ring(k, 'burm-scar', xx - 1.3, 4.84 - n * .14, .51, .07, .014, 0, a);
    }
    k.box('burm-scar', xx, 4.84, .83, 2.81, .06, .15);
  }
  return {
    spawn: { x: 0, z: 16.4, yaw: 0, pitch: .02 }, walkable, heightAt,
    sky: '#46565e', fog: '#7b8c8b', light: '#bfced0', ambient: .72, weather: 'rain', water: true,
    landmarks: [
      { id: 'burmecia-entry', name: 'The city of rain', note: 'Rain gathers beneath blue ornament, broken windows and the bowed walls of the silent street.', x: 0, z: 12 },
      { id: 'burmecia-court', name: 'The ruined stair court', note: 'Twisting balcony rails, patterned walls and fallen ornament frame a clear route.', x: .5, z: .2 },
      { id: 'burmecia-stairs', name: 'The right-hand stair', note: 'Climb beside the fallen masonry to the closed door, then look back over the ruined court.', x: 6, z: -10.5 },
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
  k.material('treno-dark-stone', 'stone', '#626d70', { roughness: .9 });
  k.material('treno-cut-stone', 'trim', '#b5aa93', { roughness: .82 });
  k.material('treno-shutter', 'timber', '#35494c', { roughness: .87 });
  k.material('treno-stall-cloth', 'plaster', '#a18a5e', { roughness: 1 });
  k.material('treno-hull', 'timber', '#685344', { roughness: .92, side: THREE.DoubleSide });
  k.material('treno-hull-dark', 'timber', '#55483d', { roughness: .91, side: THREE.DoubleSide });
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
  // Flush inlaid fans enrich the open circular terrace without placing a
  // fountain or other obstacle where the navigation map promises clear floor.
  for (let n = 0; n < 40; n++) {
    const a = n * tau / 40;
    k.box(n % 3 ? 'treno-dark-stone' : 'treno-cut-stone', Math.sin(a) * 4.7, .008, 6 + Math.cos(a) * 4.7, .28, .018, .44, a);
  }
  for (const [a, b, c, d] of perimeter(walkable)) {
    const length = Math.hypot(c - a, d - b);
    // Carved rosettes occupy the parapet itself, below its handrail.
    if (length < .7) continue;
    const mx = (a + c) / 2, mz = (b + d) / 2, yy = heightAt(mx, mz);
    const yaw = Math.abs(c - a) > Math.abs(d - b) ? 0 : Math.PI / 2;
    ring(k, 'treno-bronze', mx, yy + .66, mz, .16, .02, 0, yaw);
    k.sphere('treno-cut-stone', mx, yy + .66, mz, .075, .075, .075);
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
  // Closely spaced stone courses, narrow ironwork and shaped eaves carry the
  // upper city's refinement. Darker lower bands keep the waterline grounded.
  for (let n = 0; n < 14; n++) {
    const yy = -1.8 + n * .74, rr = 3.32 - Math.max(yy, 0) * .032;
    for (let segment = 0; segment < 16; segment++) {
      if ((n + segment) % 5 === 0) continue;
      const a = (segment + n % 2 * .5) * tau / 16;
      k.box(n % 3 ? 'treno-stone' : 'treno-dark-stone', -7.8 + Math.sin(a) * rr, yy, -8.7 + Math.cos(a) * rr, .74, .055, .07, a);
    }
  }
  for (const yy of [3.5, 7.5]) {
    const zz = yy > 5 ? -5.59 : -5.4;
    for (const dx of [-.23, 0, .23]) k.box('iron', -7.8 + dx, yy + 1.05, zz, .025, 1.9, .04);
    for (const y2 of [.58, 1.25]) k.box('treno-bronze', -7.8, yy + y2, zz + .035, .61, .035, .035);
  }
  for (let n = 0; n < 18; n++) {
    const a = n * tau / 18;
    k.beam('treno-cut-stone', [-7.8 + Math.sin(a) * 2.8, 10.2, -8.7 + Math.cos(a) * 2.8], [-7.8 + Math.sin(a) * 3.45, 10.83, -8.7 + Math.cos(a) * 3.45], .13);
    k.sphere('treno-bronze', -7.8 + Math.sin(a) * 3.48, 10.96, -8.7 + Math.cos(a) * 3.48, .1, .14, .1);
  }
  for (let n = 0; n < 7; n++) k.cylinder('treno-roof', -7.8, 11.3 + n * .52, -8.7, 3.45 - n * .35, .055);
  masonryArch(k, 'treno-cut-stone', -1.5, -2.27, -6.32, 3.3, .3, 0, 17);
  for (const xx of [-5.65, 2.67]) {
    k.box('treno-dark-stone', xx, -2.1, -7.35, .64, 6.3, 3.1);
    k.box('treno-cut-stone', xx, .76, -7.35, 1.15, .3, 3.1);
  }
  // Authored adjacent frontages enclose the otherwise exposed terrace sides.
  // The details follow Treno's thick curved masonry, small warm arched windows
  // and maroon roofs; they are not labelled as unseen canonical interiors.
  const terraceHouse = (x: number, z: number, w: number, d: number, h: number, yaw: number) => {
    const p = (lx: number, ly: number, lz: number): Point => [x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, ly, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz];
    k.box('treno-stone', x, h / 2 - 2.7, z, w, h + 5.4, d, yaw);
    bowedRoof(k, 'treno-roof', x, h, z, w + .7, w * .32, d + .8, yaw);
    for (const yy of [-1, .4, 4.2, h - .25]) k.box(yy < 0 ? 'treno-dark-stone' : 'treno-cut-stone', ...p(0, yy, d / 2 + .045), w + .12, .16, .13, yaw);
    for (const lx of [-w * .3, 0, w * .3]) {
      for (const yy of [1.1, 5]) {
        k.window(...p(lx, yy, d / 2 + .055), .75, 2.2, yaw);
        masonryArch(k, 'treno-cut-stone', ...p(lx, yy + 1.73, d / 2 + .14), .49, .16, yaw, 9);
        for (const dx of [-.21, 0, .21]) k.beam('iron', p(lx + dx, yy + .12, d / 2 + .2), p(lx + dx, yy + 1.76, d / 2 + .2), .022);
        for (const side of [-1, 1]) {
          k.box('treno-shutter', ...p(lx + side * .6, yy + .94, d / 2 + .09), .3, 1.9, .12, yaw + side * .08);
          for (let n = 0; n < 6; n++) k.box('treno-wood', ...p(lx + side * .6, yy + .18 + n * .3, d / 2 + .17), .3, .035, .035, yaw);
        }
        k.box('treno-cut-stone', ...p(lx, yy - .09, d / 2 + .17), 1.1, .19, .31, yaw);
      }
      for (const yy of [.8, 3.8, 7.8]) k.box('treno-dark-stone', ...p(lx + w * .13, yy, d / 2 + .018), .43, .22, .035, yaw);
    }
    for (const side of [-1, 1]) {
      k.box('treno-cut-stone', ...p(side * (w / 2 - .15), h / 2, d / 2 + .055), .3, h, .18, yaw);
      for (let n = 0; n < 7; n++) k.box('treno-dark-stone', ...p(side * (w / 2 - .15), .7 + n * 1.15, d / 2 + .16), .39, .13, .06, yaw);
    }
    const chimney = p(w * .22, h + 1.4, -d / 2 + .9);
    k.box('treno-dark-stone', ...chimney, .9, 2.7, .9, yaw);
    k.box('treno-cut-stone', chimney[0], chimney[1] + 1.37, chimney[2], 1.15, .16, 1.15, yaw);
  };
  terraceHouse(-11.3, 5.3, 12.5, 6, 9.6, Math.PI / 2);
  terraceHouse(19.2, 11.7, 7.2, 6.2, 10.5, -Math.PI / 2);
  // Narrow wrought balcony on the left frontage stays beyond the terrace.
  k.box('treno-cut-stone', -7.98, 4.53, 4.9, .6, .2, 4.2);
  for (let n = 0; n < 10; n++) {
    const zz = 3 + n * .42;
    curve(k, 'iron', [[-7.71, 4.62, zz], [-7.63, 5.12, zz + .08], [-7.7, 5.55, zz]], .022, 12);
    if (n % 2 === 0) ring(k, 'treno-bronze', -7.67, 5.13, zz + .2, .17, .018, 0, Math.PI / 2);
  }
  k.beam('iron', [-7.7, 5.57, 2.9], [-7.7, 5.57, 7.1], .045);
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
  for (const zz of [-7.4, -2.1, 3.1]) {
    k.beam('treno-wood', [16.5, -4.84, zz], [25.55, -4.84, zz], .22);
    k.beam('treno-wood', [16.8, -5.82, zz], [20.5, -4.7, zz], .16);
    k.beam('treno-wood', [25.2, -5.82, zz], [21.7, -4.7, zz], .16);
  }
  // Uneven plank ends, pegheads and sagging mooring ropes establish human
  // scale at the dock. This lower stage remains a view, not a hidden walkway.
  for (let n = 0; n < 22; n++) for (const zz of [-7.5, 2.8]) {
    k.cylinder('iron', 16.5 + n * .43, -4.384 + (n % 3 - 1) * .025, zz, .025, .018);
  }
  for (const zz of [-8.3, 3.4]) {
    curve(k, 'treno-stall-cloth', [[16.8, -3.93, zz], [18.9, -4.23, zz], [21, -3.93, zz], [23.1, -4.23, zz], [25.2, -3.93, zz]], .035, 24);
    for (let n = 0; n < 4; n++) ring(k, 'treno-stall-cloth', 25.2, -4.12 + n * .06, zz, .2, .025, Math.PI / 2);
  }
  k.box('treno-wood', 21.7, -3.6, -7.4, 6.4, 1.6, 1.4);
  for (const x of [18.4, 25]) k.cylinder('treno-wood', x, -2.8, -5.9, .08, 3.4);
  for (let stripe = 0; stripe < 10; stripe++) k.box(stripe % 4 === 0 ? 'gold' : 'treno-canvas', 18.6 + stripe * .65, -1.6, -7, .66, .07, 3.6, 0, -.05);
  k.box('treno-canvas', 21.6, -1.85, -5.18, 6.8, .5, .05);
  for (let n = 0; n < 18; n++) {
    k.box('treno-wood', 18.62 + n * .35, -3.58, -6.675, .3, 1.5, .07);
    k.sphere('iron', 18.62 + n * .35, -3.08, -6.623, .028, .028, .02);
  }
  for (const xx of [18.4, 25]) {
    k.beam('treno-wood', [xx, -3, -5.9], [xx, -1.65, -7.7], .075);
    curve(k, 'treno-stall-cloth', [[xx, -1.55, -5.9], [xx + .4, -3.1, -5.1], [xx + .65, -4.4, -4.8]], .022, 12);
  }
  for (let n = 0; n < 8; n++) {
    const xx = 19 + n * .73;
    k.box('treno-stall-cloth', xx, -2.7, -7.1, .48, .09, .72, (n % 3 - 1) * .05);
    for (let fruit = 0; fruit < 3; fruit++) k.sphere(n % 2 ? 'redRoof' : 'treno-stall-cloth', xx - .15 + fruit * .15, -2.58, -6.98 + fruit % 2 * .2, .095, .075, .09);
  }
  for (let i = 0; i < 9; i++) {
    crate(k, 18.2 + i % 3 * .8, -4.38, -2.3 + Math.floor(i / 3) * .85, .64);
    if (i < 5) pot(k, 19 + i * 1.05, -2.75, -6.8, .29, false);
  }
  k.lantern(18.6, -2.4, -5.7, '#e9a561'); k.lantern(24.7, -2.4, -5.7, '#e9a561');
  barrel(k, 24.3, -4.38, 1.3, .4, 1.02, 'treno-wood');
  barrel(k, 23.3, -4.38, 2.1, .3, .73, 'treno-wood');
  // Moored shallow hull and rolled cloth are original supporting dock props;
  // no controllable boat or route across the dark water is implied.
  // An open, plank-built hull replaces the solid ellipsoid. Its dark bottom,
  // exposed curved ribs, narrow thwarts and gunwale read from the high landing.
  const hullLength = 7.4, hullSegments = 20;
  for (const side of [-1, 1]) {
    for (let course = 0; course < 4; course++) {
      const positions: number[] = [];
      const vertex = (n: number, upper: boolean): Point => {
        const t = n / hullSegments, u = (course + (upper ? 1 : 0)) / 4;
        const taper = Math.sin(t * Math.PI), width = (.3 + u * 1.02) * taper;
        return [29 + side * width, -6.23 + u * .6 + Math.pow(Math.abs(t * 2 - 1), 3) * .19, 1.1 + (t - .5) * hullLength];
      };
      for (let n = 0; n < hullSegments; n++) {
        const a = vertex(n, false), b = vertex(n + 1, false), c = vertex(n + 1, true), d = vertex(n, true);
        const face = side === 1 ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
        positions.push(...face.flat());
      }
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.computeVertexNormals();
      k.add(geometry, course % 2 ? 'treno-hull' : 'treno-hull-dark', 0, 0, 0);
    }
    const gunwale: Point[] = [];
    for (let n = 0; n <= 12; n++) {
      const t = n / 12;
      gunwale.push([29 + side * 1.32 * Math.sin(t * Math.PI), -5.61 + Math.pow(Math.abs(t * 2 - 1), 3) * .19, 1.1 + (t - .5) * hullLength]);
    }
    curve(k, 'treno-wood', gunwale, .055, 30);
  }
  k.box('dark', 29, -6.2, 1.1, .46, .06, 6.2);
  for (let n = 0; n < 7; n++) {
    const t = (n + 1) / 8, zz = 1.1 + (t - .5) * hullLength, width = 1.22 * Math.sin(t * Math.PI);
    curve(k, 'treno-cut-stone', [[29 - width, -5.69, zz], [28.63, -6.08, zz], [29, -6.17, zz], [29.37, -6.08, zz], [29 + width, -5.69, zz]], .022, 10);
    if (n % 2) k.box('treno-wood', 29, -5.69, zz, width * 1.9, .09, .25);
  }
  k.beam('treno-wood', [28.4, -5.55, -1.6], [29.5, -5.53, 3.6], .045);
  k.box('timber', 29.55, -5.53, 3.85, .2, .045, .62, .2);
  curve(k, 'treno-stall-cloth', [[25.2, -4.16, 3.4], [27.2, -5.25, 3.7], [29, -5.6, 3.8]], .025, 12);
  // A ladder below the landing is visible context, not an interactive descent.
  for (const z of [4.4, 5.3]) k.beam('treno-wood', [15.3, -1.5, z], [15.65, -4.4, z], .07);
  for (let i = 0; i < 9; i++) k.beam('treno-wood', [15.3 + i * .04, -1.6 - i * .32, 4.4], [15.3 + i * .04, -1.6 - i * .32, 5.3], .06);
  // Thick, shadowed masonry behind the entrance keeps the night skyline dense.
  for (let i = 0; i < 7; i++) {
    const x = -28 + i * 8, z = -26 - i % 3 * 4, h = 9 + i % 4 * 3;
    k.house(x, z, 6.5, 8, h, { y: -3, wall: 'treno-stone', roof: 'treno-roof' });
    for (const dx of [-1.9, 1.8]) k.window(x + dx, h - 5, z + 4.05, .55, 1.8);
    k.box('treno-cut-stone', x, h - 3.2, z + 4.05, 6.7, .2, .18);
    k.box('treno-dark-stone', x + 2, h - .2, z - 1.7, .8, 2.2, .8);
  }
  for (let n = 0; n < 6; n++) {
    const xx = 27 + n % 3 * 6.5, zz = -14 - Math.floor(n / 3) * 8.5, hh = 5.5 + n % 3 * 1.5;
    k.box('treno-dark-stone', xx, -5 + hh / 2, zz, 5.8, hh, 6.8);
    bowedRoof(k, 'treno-roof', xx, -5 + hh, zz, 6.7, 2.4, 7.4, (n % 3 - 1) * .07);
    k.window(xx - 1.2, -3, zz + 3.44, .57, 1.3);
    k.window(xx + 1.2, -3, zz + 3.44, .57, 1.3);
    k.box('treno-wood', xx, -3.2, zz + 3.65, 5.9, .14, .47);
  }
  // Lantern galleries and a suspended pulley give the dock a working scale,
  // while the route remains entirely on the upper terrace and its landing.
  k.beam('treno-wood', [25.2, -4.35, -1.4], [25.2, -.65, -1.4], .15);
  k.beam('treno-wood', [25.2, -.65, -1.4], [27, -.65, -1.4], .14);
  k.beam('treno-wood', [25.2, -1.8, -1.4], [26.35, -.65, -1.4], .09);
  ring(k, 'treno-bronze', 26.8, -.95, -1.4, .18, .045);
  curve(k, 'treno-stall-cloth', [[26.64, -.8, -1.38], [26.64, -2.1, -1.38], [26.7, -4.48, -1.38]], .018, 8);
  curve(k, 'iron', [[26.7, -4.44, -1.38], [26.7, -4.72, -1.38], [26.87, -4.78, -1.38], [26.96, -4.62, -1.38]], .025, 10);
  // Coiled cord and a folded net stay on the inaccessible lower boards.
  for (let n = 0; n < 6; n++) ring(k, 'treno-stall-cloth', 22.7, -4.36 + n * .018, .2, .22 + n * .035, .015, Math.PI / 2);
  for (let n = 0; n < 12; n++) {
    const t = n * .14;
    k.beam('treno-stall-cloth', [20.3 + t, -4.34, .5], [20.3 + t, -4.34, 2.1], .012);
    k.beam('treno-stall-cloth', [20.3, -4.33, .5 + t], [21.84, -4.33, .5 + t], .012);
  }
  // Short upper eave brackets and downspouts break the large neighboring
  // facades into crafted layers, retaining the subdued nighttime palette.
  for (const zz of [1, 4.4, 7.8, 11.2]) {
    k.beam('treno-bronze', [-8.21, 7.5, zz], [-8.21, 9.52, zz], .065);
    curve(k, 'treno-bronze', [[-8.2, 9.52, zz], [-7.91, 9.65, zz], [-7.85, 9.43, zz]], .045, 8);
    k.box('treno-cut-stone', -8.12, 9.27, zz, .28, .22, .28);
  }
  return {
    spawn: { x: 0, z: 10.8, yaw: -.3, pitch: .015 }, walkable, heightAt,
    sky: '#08152d', fog: '#21354b', light: '#a8b9de', ambient: .55, weather: 'none', water: true,
    landmarks: [
      { id: 'treno-circle', name: 'The upper terrace', note: 'Circular paving and ornate lamps above a city of dark blue water.', x: 0, z: 6 },
      { id: 'treno-tower', name: 'The tower walkway', note: 'A compact red-roofed stone tower frames the upper skyline.', x: -3, z: 1 },
      { id: 'treno-docks', name: 'The dock overlook', note: 'Look down over rough planks, hanging cloth and moored boats. The walk ends at this upper landing.', x: 13.2, z: 5 },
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
