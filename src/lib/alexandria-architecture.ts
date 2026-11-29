import * as THREE from 'three';

/** A hand-built, human-scale stone city. Geometry is batched by material; the
 * caller owns the shared PBR materials and this module owns only geometry. */
export function createAlexandriaArchitecture(materials: Record<string, THREE.MeshStandardMaterial>) {
  const group = new THREE.Group();
  group.name = 'Alexandria masonry and architecture';
  const geometries = new Set<THREE.BufferGeometry>();
  const pieces = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const ownMaterials = new Set<THREE.Material>();
  const ownTextures = new Set<THREE.Texture>();
  const g = <T extends THREE.BufferGeometry>(geometry: T) => { geometries.add(geometry); return geometry; };
  const matrix = new THREE.Matrix4(); const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3(); const position = new THREE.Vector3();
  const localMaterials: Record<string, THREE.MeshStandardMaterial> = {};
  for (let i = 0; i < 4; i++) {
    const glass = materials.windowDim.clone(); glass.name = `Interior glass ${i}`;
    glass.emissiveIntensity *= [.32, .55, .8, 1][i]; glass.color.multiplyScalar(.78 + i * .06);
    localMaterials[`interior${i}`] = glass; ownMaterials.add(glass);
  }
  const m = (key: string) => localMaterials[key] ?? materials[key] ?? materials.stone;
  const up = new THREE.Vector3(0, 1, 0);
  const identity = new THREE.Euler();
  const unitBox = g(new THREE.BoxGeometry(1, 1, 1));
  const unitCylinder = g(new THREE.CylinderGeometry(1, 1, 1, 32));
  const unitCone = g(new THREE.ConeGeometry(1, 1, 32));
  const unitSphere = g(new THREE.SphereGeometry(1, 12, 8));
  let seed = 1219;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  function add(geometry: THREE.BufferGeometry, key: string, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rotation = identity) {
    quaternion.setFromEuler(rotation); position.set(x, y, z); scale.set(sx, sy, sz); matrix.compose(position, quaternion, scale);
    const copy = geometry.clone().applyMatrix4(matrix);
    const p = copy.getAttribute('position'); const n = copy.getAttribute('normal'); const uv = copy.getAttribute('uv');
    // World-projected coordinates avoid the huge stretched brick courses of the prototype.
    if (uv && n && !['window', 'windowDim', 'dark', 'gold', 'brass', 'banner'].includes(key)) {
      const repeat = Number(m(key).userData.tileMeters) || 3;
      for (let i = 0; i < p.count; i++) {
        const nx = Math.abs(n.getX(i)); const ny = Math.abs(n.getY(i)); const nz = Math.abs(n.getZ(i));
        if (ny > nx && ny > nz) uv.setXY(i, p.getX(i) / repeat, p.getZ(i) / repeat);
        else uv.setXY(i, (nx > nz ? p.getZ(i) : p.getX(i)) / repeat, p.getY(i) / repeat);
      }
    }
    const material = m(key); const list = pieces.get(material) ?? []; list.push(copy); pieces.set(material, list);
  }
  function box(key: string, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rz = 0) {
    add(unitBox, key, x, y, z, w, h, d, new THREE.Euler(0, ry, rz));
  }
  function cylinder(key: string, x: number, y: number, z: number, radius: number, height: number) { add(unitCylinder, key, x, y, z, radius, height, radius); }
  function cone(key: string, x: number, y: number, z: number, radius: number, height: number) { add(unitCone, key, x, y, z, radius, height, radius); }
  function sphere(key: string, x: number, y: number, z: number, radius: number) { add(unitSphere, key, x, y, z, radius, radius, radius); }
  function beam(key: string, a: THREE.Vector3, b: THREE.Vector3, width: number, depth = width) {
    const direction = b.clone().sub(a); const length = direction.length(); const q = new THREE.Quaternion().setFromUnitVectors(up, direction.normalize());
    const center = a.clone().add(b).multiplyScalar(.5);
    add(unitBox, key, center.x, center.y, center.z, width, length, depth, new THREE.Euler().setFromQuaternion(q));
  }
  function shapeArch(width: number, height: number) {
    const r = width / 2; const shape = new THREE.Shape();
    shape.moveTo(-r, 0); shape.lineTo(r, 0); shape.lineTo(r, height - r);
    shape.absarc(0, height - r, r, 0, Math.PI, false); shape.lineTo(-r, 0); shape.closePath(); return shape;
  }
  function chamferedBox(w: number, h: number, d: number, bevel = .025) {
    const shape = new THREE.Shape(); const b = Math.min(bevel, w * .15, h * .15, d * .15);
    shape.moveTo(-w / 2 + b, -h / 2); shape.lineTo(w / 2 - b, -h / 2); shape.lineTo(w / 2, -h / 2 + b);
    shape.lineTo(w / 2, h / 2 - b); shape.lineTo(w / 2 - b, h / 2); shape.lineTo(-w / 2 + b, h / 2);
    shape.lineTo(-w / 2, h / 2 - b); shape.lineTo(-w / 2, -h / 2 + b); shape.closePath();
    const geometry = g(new THREE.ExtrudeGeometry(shape, { depth: d - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 })); geometry.translate(0, 0, -d / 2 + b); return geometry;
  }
  const capStone = chamferedBox(.76, .19, .97, .025);
  const terraceCap = chamferedBox(.85, .2, 1.2, .03);
  const pilasterCap = chamferedBox(1.02, .22, 1.02, .04);
  const archCache = new Map<string, THREE.BufferGeometry>();
  function archGeometry(width: number, height: number) {
    const key = `${width}:${height}`;
    let geometry = archCache.get(key); if (!geometry) { geometry = g(new THREE.ShapeGeometry(shapeArch(width, height), 16)); archCache.set(key, geometry); } return geometry;
  }
  function frame(x: number, y: number, z: number, rotation: number) {
    return (lx: number, ly: number, lz: number) => new THREE.Vector3(lx, ly, lz).applyAxisAngle(up, rotation).add(new THREE.Vector3(x, y, z));
  }
  function localBox(point: ReturnType<typeof frame>, key: string, x: number, y: number, z: number, w: number, h: number, d: number, rotation: number, roll = 0) {
    const p = point(x, y, z); box(key, p.x, p.y, p.z, w, h, d, rotation, roll);
  }
  // Each window has a dark stone reveal, inset panes, a real raised arch surround,
  // separate mullions and leadwork. Only some panes are illuminated.
  function window(x: number, y: number, z: number, width: number, height: number, ry = 0, warm = false, ornate = false) {
    const point = frame(x, y, z, ry); const r = width / 2; const spring = height - r;
    add(archGeometry(width + .18, height + .1), 'darkStone', x, y - .04, z, 1, 1, 1, new THREE.Euler(0, ry, 0));
    const inset = point(0, .06, .018); add(archGeometry(width, height - .06), 'dark', inset.x, inset.y, inset.z, 1, 1, 1, new THREE.Euler(0, ry, 0));
    const pane = point(0, .12, .025); add(archGeometry(width - .2, height - .22), warm ? `interior${Math.floor(random() * 4)}` : 'window', pane.x, pane.y, pane.z, 1, 1, 1, new THREE.Euler(0, ry, 0));
    for (const sign of [-1, 1]) {
      localBox(point, 'paleStone', sign * (r + .12), spring / 2, .15, .18, spring, .3, ry);
      localBox(point, 'trim', sign * (r + .16), .14, .17, .29, .28, .38, ry);
      localBox(point, 'trim', sign * (r + .13), spring, .16, .29, .14, .38, ry);
    }
    const count = 12; const outer = r + .22;
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI + .012; const b = (i + 1) / count * Math.PI - .012;
      const shape = new THREE.Shape(); shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      shape.lineTo(Math.cos(a) * outer, Math.sin(a) * outer); shape.absarc(0, 0, outer, a, b, false);
      shape.lineTo(Math.cos(b) * r, Math.sin(b) * r); shape.absarc(0, 0, r, b, a, true); shape.closePath();
      const ring = g(new THREE.ExtrudeGeometry(shape, { depth: .2, bevelEnabled: false, curveSegments: 2 })); const p = point(0, spring, .065);
      add(ring, i % 3 === 0 ? 'trim' : 'paleStone', p.x, p.y, p.z, 1, 1, 1, new THREE.Euler(0, ry, 0));
    }
    localBox(point, 'trim', 0, -.08, .19, width + .58, .17, .52, ry);
    localBox(point, 'darkStone', 0, -.2, .12, width + .37, .08, .32, ry);
    localBox(point, 'timber', 0, height * .44, .052, .045, height * .86, .042, ry);
    for (let ly = .44; ly < height - .23; ly += .4) {
      const half = ly > spring ? Math.sqrt(Math.max(0, (r - .11) ** 2 - (ly - spring) ** 2)) : r - .1;
      if (half > .04) localBox(point, 'brass', 0, ly, .054, half * 2, .022, .025, ry);
    }
    if (ornate) {
      localBox(point, 'paleStone', 0, spring + r + .15, .19, .26, .4, .32, ry);
      const rosette = point(0, height + .22, .37); sphere('trim', rosette.x, rosette.y, rosette.z, .105);
    }
  }
  function door(x: number, z: number, width: number, height: number, ry = 0) {
    const point = frame(x, 0, z, ry); add(archGeometry(width + .22, height + .12), 'dark', x, 0, z, 1, 1, 1, new THREE.Euler(0, ry, 0));
    const p = point(0, .02, .04); add(archGeometry(width, height), 'timber', p.x, p.y, p.z, 1, 1, 1, new THREE.Euler(0, ry, 0));
    for (let lx = -width / 2 + .13; lx < width / 2; lx += .19) {
      const top = height - width / 2 + Math.sqrt(Math.max(0, (width / 2) ** 2 - lx * lx));
      localBox(point, 'dark', lx, top / 2, .065, .012, top - .04, .015, ry);
    }
    for (const y of [.55, height * .65]) { localBox(point, 'brass', 0, y, .09, width * .86, .075, .04, ry); for (const x of [-.35, .35]) { const p = point(x, y, .13); sphere('brass', p.x, p.y, p.z, .035); } }
    localBox(point, 'brass', width * .22, 1.05, .1, .07, .22, .1, ry);
    for (const sign of [-1, 1]) localBox(point, 'trim', sign * (width / 2 + .13), height * .44, .13, .23, height * .88, .4, ry);
    localBox(point, 'paleStone', 0, -.03, .18, width + .5, .14, .7, ry);
  }
  let lightCount = 0;
  function lantern(x: number, z: number, height = 3.2, lit = false) {
    cylinder('darkStone', x, .12, z, .25, .24); cylinder('brass', x, .33, z, .13, .4);
    cylinder('brass', x, height / 2, z, .042, height); cylinder('brass', x, height - .2, z, .09, .19);
    const y = height + .23; box('dark', x, y, z, .35, .55, .35);
    box('windowDim', x, y, z + .181, .27, .43, .018); box('windowDim', x, y, z - .181, .27, .43, .018);
    box('windowDim', x + .181, y, z, .018, .43, .27); box('windowDim', x - .181, y, z, .018, .43, .27);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box('brass', x + a * .17, y, z + b * .17, .035, .59, .035);
    box('brass', x, y - .3, z, .43, .055, .43); cone('brass', x, y + .4, z, .34, .25); sphere('gold', x, y + .56, z, .055);
    if (lit && lightCount++ < 5) { const light = new THREE.PointLight('#ffb66e', 19, 13, 2); light.position.set(x, y, z); group.add(light); }
  }
  function pennant(x: number, y: number, z: number, w: number, h: number, ry = 0) {
    const shape = new THREE.Shape(); shape.moveTo(-w / 2, h / 2); shape.lineTo(w / 2, h / 2); shape.lineTo(w / 2, -h / 2 + .35); shape.lineTo(0, -h / 2); shape.lineTo(-w / 2, -h / 2 + .35); shape.closePath();
    add(g(new THREE.ShapeGeometry(shape)), 'banner', x, y, z, 1, 1, 1, new THREE.Euler(0, ry, 0)); const p = frame(x, y, z, ry);
    localBox(p, 'brass', 0, h / 2 + .04, 0, w + .38, .055, .07, ry);
    localBox(p, 'gold', 0, 0, .018, .045, h * .62, .015, ry); localBox(p, 'gold', 0, h * .08, .021, w * .46, .045, .015, ry);
    for (const side of [-1, 1]) localBox(p, 'gold', side * (w / 2 - .07), .12, .018, .025, h - .5, .018, ry);
  }

  // Continuous level paving preserves the original collision/movement contract.
  box('paving', 0, -.31, 21, 27.5, .62, 19.5); box('paving', 0, -.37, -10, 9.3, .74, 44.8); box('paving', 0, -.31, -37, 27.5, .62, 16.1);
  for (const side of [-1, 1]) {
    box('darkStone', side * 12.95, .004, 21, .2, .012, 19.4); box('trim', side * 13.22, .018, 21, .24, .032, 19.4);
    box('darkStone', side * 3.91, .005, -10, .14, .012, 44.6); box('trim', side * 4.08, .012, -10, .13, .024, 44.6);
    box('darkStone', side * 12.95, .004, -37, .2, .012, 16); box('trim', side * 13.22, .018, -37, .24, .032, 16);
    for (const z of [12.2, 29.95]) box('darkStone', 0, .006, z, 26, .012, .14);
  }
  // Bridge spandrels have open, load-bearing arches rather than torus ornaments.
  const span = 10.85; const bridgeArch = new THREE.Shape();
  bridgeArch.moveTo(-span / 2, -.75); bridgeArch.lineTo(span / 2, -.75); bridgeArch.lineTo(span / 2, -11.5);
  bridgeArch.lineTo(4.6, -11.5); bridgeArch.lineTo(4.6, -7.1); bridgeArch.absarc(0, -7.1, 4.6, 0, Math.PI, false); bridgeArch.lineTo(-4.6, -11.5); bridgeArch.lineTo(-span / 2, -11.5); bridgeArch.closePath();
  const spandrel = g(new THREE.ExtrudeGeometry(bridgeArch, { depth: .83, bevelEnabled: false, curveSegments: 24 }));
  for (const side of [-1, 1]) {
    const x = side * 4.48;
    box('stone', x, .48, -10, .43, .96, 44.8); box('darkStone', x, -.12, -10, .58, .24, 44.8);
    box('trim', x, .85, -10, .5, .08, 44.8);
    for (let z = 12.15; z > -32.2; z -= .98) add(capStone, 'paleStone', x, 1.04, z);
    for (let z = 12; z >= -32.2; z -= 5.5) {
      box('stone', x, .58, z, .82, 1.16, .82); add(pilasterCap, 'paleStone', x, 1.24, z);
      box('trim', x + side * .23, .58, z, .12, .75, .48);
    }
    for (let i = 0; i < 4; i++) {
      const z = 6.45 - i * 10.85;
      add(spandrel, 'stone', x - .4, 0, z, 1, 1, 1, new THREE.Euler(0, Math.PI / 2, 0));
      for (let k = 0; k < 25; k++) {
        const a = (k + .5) / 25 * Math.PI; const pz = z + Math.cos(a) * 4.84; const py = -7.1 + Math.sin(a) * 4.84;
        add(unitBox, 'trim', x + side * .46, py, pz, .18, .47, .58, new THREE.Euler(Math.PI / 2 - a, 0, 0));
      }
      box('darkStone', x, -11.7, z - 5.42, 1.45, 15.7, 1.6); box('trim', x, -3, z - 5.42, 1.12, .45, 1.4);
      const wedge = g(new THREE.CylinderGeometry(.95, 1.2, 5, 4)); add(wedge, 'stone', x, -8.6, z - 5.42, 1, 1, 1, new THREE.Euler(0, Math.PI / 4, 0));
    }
    for (const z of [9.4, -3.8, -17, -30.2]) lantern(x, z, 2.55, side === -1 && z === 9.4 || side === 1 && z === -17);
    box('stone', side * 13.5, .5, -37.1, .52, 1, 16);
    for (let z = -29.8; z >= -44.5; z -= 1.2) add(terraceCap, 'paleStone', side * 13.5, 1.07, z);
    box('stone', side * 9.2, .5, -29.75, 8.1, 1, .52); box('paleStone', side * 9.2, 1.07, -29.75, 8.25, .19, .85);
    lantern(side * 13.6, 16.5, 3.3, side === 1); lantern(side * 13.6, 28.5, 3.3);
    lantern(side * 13.6, -40.5, 3.5, side === -1);
  }
  // Inlaid medallion: quiet material contrast, at paving height.
  add(g(new THREE.RingGeometry(1.88, 1.96, 64)), 'trim', 0, .012, 23, 1, 1, 1, new THREE.Euler(-Math.PI / 2, 0, 0));
  add(g(new THREE.RingGeometry(1.62, 1.65, 64)), 'brass', 0, .014, 23, 1, 1, 1, new THREE.Euler(-Math.PI / 2, 0, 0));
  for (let i = 0; i < 8; i++) box('trim', Math.sin(i * Math.PI / 4), .014, 23 + Math.cos(i * Math.PI / 4), .05, .018, .8, i * Math.PI / 4);

  function roof(width: number, rise: number, depth: number) {
    const shape = new THREE.Shape(); shape.moveTo(-width / 2, 0); shape.lineTo(width / 2, 0); shape.lineTo(0, rise); shape.closePath();
    const geometry = g(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 })); geometry.translate(0, 0, -depth / 2); return geometry;
  }
  function house(x: number, z: number, width: number, height: number, depth: number, ry: number, red = false, detail = true) {
    const p = frame(x, 0, z, ry); const b = (key: string, lx: number, ly: number, lz: number, w: number, h: number, d: number, rz = 0) => localBox(p, key, lx, ly, lz, w, h, d, ry, rz);
    const front = depth / 2; const rise = width * .62; const roofKey = red ? 'redRoof' : 'slate';
    b('plaster', 0, height / 2, 0, width, height, depth); b('stone', 0, .5, 0, width + .15, 1, depth + .15);
    b('darkStone', 0, .12, 0, width + .3, .24, depth + .3);
    b('timber', 0, height * .49, 0, width + .22, .24, depth + .22);
    b('plaster', 0, height * .75, 0, width + .13, height * .5, depth + .13);
    add(roof(width + .95, rise, depth + 1), roofKey, x, height, z, 1, 1, 1, new THREE.Euler(0, ry, 0));
    // The roof's front is a plaster gable, not a single enormous triangle of tiles.
    const gable = new THREE.Shape(); gable.moveTo(-width / 2 - .27, .03); gable.lineTo(width / 2 + .27, .03); gable.lineTo(0, rise - .14); gable.closePath();
    const face = p(0, height, front + .511); add(g(new THREE.ShapeGeometry(gable)), 'plaster', face.x, face.y, face.z, 1, 1, 1, new THREE.Euler(0, ry, 0));
    b('timber', 0, height + rise * .46, front + .54, .16, rise * .9, .12);
    b('timber', 0, height + .1, front + .54, width + .65, .18, .15);
    for (const sign of [-1, 1]) {
      beam('timber', p(sign * width * .44, height + .14, front + .54), p(0, height + rise - .15, front + .54), .12, .12);
      beam('timber', p(sign * width * .24, height + .14, front + .54), p(0, height + rise * .58, front + .54), .1, .12);
    }
    for (const sign of [-1, 1]) {
      b('timber', sign * (width / 2 - .12), height / 2, front + .1, .18, height, .19);
      b('timber', sign * (width / 2 - .12), height / 2, -front - .1, .18, height, .19);
      b('timber', sign * (width / 2 + .35), height + .03, 0, .18, .19, depth + 1.1);
      // Fascia and layered, slightly projecting slate courses.
      beam('timber', p(sign * (width / 2 + .46), height + .03, front + .56), p(0, height + rise + .12, front + .56), .14, .19);
      if (detail) for (let row = 0; row < 10; row++) {
        const t = row / 10; const lx = sign * (width / 2 + .46) * (1 - t); const ly = height + rise * t + .035;
        b(roofKey, lx, ly, 0, .095, .065, depth + 1.03);
      }
      b('brass', sign * (width / 2 + .49), height - .04, 0, .08, .1, depth + 1.08);
      b('brass', sign * (width / 2 + .14), height * .5, front + .28, .06, height, .07);
    }
    b('trim', 0, height + rise + .04, 0, .19, .16, depth + 1.15);
    for (const y of [1.1, height * .49, height - .17]) b('timber', 0, y, front + .12, width + .12, .13, .2);
    for (const lx of [-width * .25, 0, width * .25]) b('timber', lx, height * .54, front + .12, .13, height * .9, .17);
    for (const side of [-1, 1]) {
      beam('timber', p(side * width * .05, height * .5 + .15, front + .14), p(side * width * .45, height - .26, front + .14), .12, .16);
      beam('timber', p(side * width * .46, 1.2, front + .14), p(side * width * .28, height * .45, front + .14), .12, .16);
    }
    for (const y of [1.25, height * .54]) for (const lx of [-width * .29, width * .29]) {
      const v = p(lx, y, front + .115); window(v.x, v.y, v.z, Math.min(1.05, width * .16) * (y > 2 ? .9 : 1), Math.min(1.85, height * .25) * (y > 2 ? 1.06 : .9), ry, random() > .45);
      if (detail) for (const sign of [-1, 1]) { b('timber', lx + sign * .76, y + .74, front + .16, .25, 1.55, .065); for (let slat = 0; slat < 6; slat++) b('timber', lx + sign * .76, y + .16 + slat * .23, front + .22, .25, .035, .08); }
    }
    const entry = p(0, 0, front + .12); door(entry.x, entry.z, 1.22, 2.55, ry);
    const attic = p(0, height + .32, front + .54); window(attic.x, attic.y, attic.z, .76, 1.35, ry, false);
    // Gabled dormer faces the square on a side roof slope.
    if (detail) {
      const sign = 1; const dormer = p(sign * width * .28, height + rise * .4, -.6);
      box('stone', dormer.x, dormer.y, dormer.z, 1.25, 1.3, 1.4, ry);
      add(roof(1.6, .85, 1.6), roofKey, dormer.x, dormer.y + .65, dormer.z, 1, 1, 1, new THREE.Euler(0, ry, 0));
      const dw = p(sign * width * .28, height + rise * .4 - .45, .13); window(dw.x, dw.y, dw.z, .58, 1, ry, true);
    }
    const chimney = p(-width * .28, height + rise * .52, -depth * .27);
    box('stone', chimney.x, chimney.y, chimney.z, .8, 2.9, .9, ry); box('trim', chimney.x, chimney.y + 1.35, chimney.z, 1.05, .17, 1.15, ry);
    box('dark', chimney.x, chimney.y + 1.46, chimney.z, .7, .03, .8, ry);
    for (const a of [-.19, .19]) { const pot = p(-width * .28 + a, height + rise * .52 + 1.7, -depth * .27); cylinder('darkStone', pot.x, pot.y, pot.z, .13, .55); }
    if (detail) {
      for (let ly = 1.3; ly < height; ly += .53) for (const side of [-1, 1]) b('trim', side * (width / 2 - .13), ly, front + .12, ly % 1 > .5 ? .46 : .29, .23, .25);
      const hook = p(width * .14, 2.7, front + .25); const end = p(width * .14, 2.7, front + 1.15);
      beam('brass', hook, end, .045); b('timber', width * .14, 2.25, front + 1.12, .72, .66, .07); b('brass', width * .14, 2.25, front + 1.17, .3, .04, .02);
      const steps = p(0, .02, front + .58); box('stone', steps.x, steps.y, steps.z, 1.65, .08, .8, ry);
    }
  }
  house(-18.45, 17.3, 8.4, 8.4, 8, Math.PI / 2 + .025, true); house(-19, 28.5, 7.6, 7.2, 9.5, Math.PI / 2, false);
  house(18.8, 18.6, 8.9, 10.8, 8, -Math.PI / 2 - .035, false); house(19.1, 29.8, 7.8, 7.5, 8.7, -Math.PI / 2, true);
  house(-17.1, 6.5, 7.2, 8, 8, .4, false); house(17.8, 5.6, 8, 8.8, 8.6, -.4, true);
  house(-25, 34, 6.8, 10, 7, .9, false, false); house(25, 34, 7.5, 9, 8, -.8, true, false);
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) house(side * (22.5 + random() * 8), -48 - i * 8.4, 5.8 + random() * 2, 7 + random() * 4, 6 + random() * 1.5, side * -.5, i % 3 === 0, false);

  // Small working-city objects belong in the margins, beyond the walking area.
  function barrel(x: number, z: number, radius = .36, height = .91) {
    const profile = [new THREE.Vector2(radius * .86, 0), new THREE.Vector2(radius, height * .22), new THREE.Vector2(radius * 1.03, height * .5), new THREE.Vector2(radius, height * .78), new THREE.Vector2(radius * .86, height)];
    add(g(new THREE.LatheGeometry(profile, 16)), 'timber', x, .03, z);
    for (const y of [height * .15, height * .79]) cylinder('brass', x, y + .03, z, radius * 1.005, .047);
    cylinder('timber', x, height + .02, z, radius * .86, .035);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; box('dark', x + Math.cos(a) * radius * 1.025, height * .5, z + Math.sin(a) * radius * 1.025, .012, height * .85, .018, -a); }
  }
  for (const [x, z] of [[-14.1, 21], [-14.85, 21.5], [14.3, 24.5], [15, 24.85]]) barrel(x, z);
  box('timber', -14.5, .4, 23.7, .95, .8, .85, .12); box('timber', -14.55, 1.1, 23.7, .72, .6, .7, -.06);
  for (const y of [.13, .67]) for (const z of [23.24, 24.15]) box('darkStone', -14.5, y, z, 1, .065, .025, .12);
  const benchX = 14.25; box('timber', benchX, .53, 21.6, .65, .13, 2.1); box('timber', benchX + .29, 1.02, 21.6, .11, .8, 2.1);
  for (const z of [20.85, 22.35]) box('darkStone', benchX, .27, z, .54, .54, .2);
  for (const x of [-14, 14]) { cylinder('darkStone', x, .26, 15, .44, .52); cylinder('trim', x, .52, 15, .48, .1); cylinder('dark', x, .58, 15, .36, .018); }

  // Castle towers use smooth stone drums, tiered moldings and small corbels,
  // with sparse warm interiors rather than a luminous grid.
  function tower(x: number, z: number, radius: number, height: number, roofHeight: number, ornate = true) {
    const drum = g(new THREE.CylinderGeometry(radius * .97, radius, height, 32)); add(drum, 'stone', x, height / 2, z);
    cylinder('darkStone', x, .38, z, radius + .3, .76); cylinder('trim', x, .88, z, radius + .19, .18);
    for (const y of [height * .31, height * .62, height - 1.2]) {
      cylinder('trim', x, y, z, radius + .1, .16); cylinder('paleStone', x, y + .13, z, radius + .06, .09);
    }
    cylinder('trim', x, height - .55, z, radius + .28, .35); cylinder('paleStone', x, height - .18, z, radius + .43, .23);
    cylinder('stone', x, height + .08, z, radius + .38, .35);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2; const p = frame(x, 0, z, a);
      localBox(p, 'trim', 0, height - .92, radius + .08, .25, .7, .43, a);
      localBox(p, 'paleStone', 0, height - .56, radius + .23, .36, .15, .44, a);
    }
    const roof = g(new THREE.CylinderGeometry(.07, radius + .64, roofHeight, 32)); add(roof, 'slate', x, height + .27 + roofHeight / 2, z);
    for (let y = 0; y < roofHeight - .3; y += 1.15) { const r = (radius + .64) * (1 - y / roofHeight); cylinder('slate', x, height + .28 + y, z, r + .04, .085); }
    cylinder('brass', x, height + roofHeight + .85, z, .055, 1.2); sphere('gold', x, height + roofHeight + 1.45, z, .13);
    const floors = Math.max(1, Math.floor((height - 3) / 6.2));
    for (let floor = 0; floor < floors; floor++) for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + (floor % 2 ? .07 : 0); const r = radius * (1 - .03 * (4 + floor * 6) / height) + .012;
      window(x + Math.sin(a) * r, 3.5 + floor * 6.2, z + Math.cos(a) * r, Math.max(.7, radius * .25), 2.1 + radius * .12, a, (floor + i) % 5 === 1, ornate);
    }
    if (ornate) for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + Math.PI / 4; const px = x + Math.sin(a) * (radius + .25); const pz = z + Math.cos(a) * (radius + .25);
      box('trim', px, height * .29, pz, .42, height * .58, .65, a); cone('paleStone', px, height * .6, pz, .4, 1.2);
    }
  }
  // Flanking gatehouses leave the visual gate itself deeply shadowed.
  box('stone', -9.3, 6.75, -48.3, 10.3, 13.5, 5.5); box('stone', 9.3, 6.75, -48.3, 10.3, 13.5, 5.5);
  box('stone', 0, 11.5, -48.3, 8.5, 4.2, 5.5); box('darkStone', 0, .45, -49.8, 28, .9, 2.6);
  tower(-7.75, -47.5, 2.05, 14.2, 6.4); tower(7.75, -47.5, 2.05, 14.2, 6.4);
  add(archGeometry(7.4, 10.2), 'dark', 0, 0, -45.51);
  add(archGeometry(6.25, 9.65), 'timber', 0, 0, -45.48);
  const gateFrame = frame(0, 0, -45.4, 0);
  for (const side of [-1, 1]) {
    localBox(gateFrame, 'paleStone', side * 3.8, 3.45, .05, .48, 6.9, .58, 0);
    localBox(gateFrame, 'trim', side * 3.8, .3, .13, .7, .6, .8, 0);
  }
  for (let i = 0; i < 23; i++) {
    const a = (i + .5) / 23 * Math.PI; const p = gateFrame(Math.cos(a) * 3.83, 6.5 + Math.sin(a) * 3.83, .12);
    box('paleStone', p.x, p.y, p.z, .49, .52, .63, 0, a - Math.PI / 2);
  }
  for (let x = -2.8; x <= 2.8; x += .35) {
    const top = 6.45 + Math.sqrt(Math.max(0, 3.1 ** 2 - x * x)); box('dark', x, top / 2, -45.39, .038, top, .03);
    box('brass', x, top / 2, -45.34, .045, top, .09);
  }
  for (const y of [1.3, 3.7, 6.1]) box('brass', 0, y, -45.3, 6.05, .13, .12);
  for (const x of [-11.5, 11.5]) { pennant(x, 8, -45.5, 1.65, 4.8); window(x, 2.7, -45.52, 1.12, 2.9, 0, false, true); }
  for (let x = -14; x < 14.1; x += 1.65) { box('stone', x, 13.95, -45.7, .82, 1.15, 1.1); box('trim', x, 14.57, -45.7, .94, .13, 1.23); }
  box('trim', 0, 13.35, -45.65, 28.7, .26, .7); box('paleStone', 0, 13.56, -45.6, 29, .16, .83);
  // The gate light belongs to a visible lantern rather than a free-floating orb.
  lantern(-5.15, -45.14, 3.6, true); lantern(5.15, -45.14, 3.6, false);

  // Narrow roofs descend along the distant gorge, with no additional walk area.
  for (const [x, z, w, h, d, turn] of [
    [-37, -67, 5.1, 9, 7, .14], [-41, -77, 5.8, 12, 7, -.09], [-36, -57, 4.8, 7, 5.5, .22],
    [37, -61, 5.7, 10, 6, -.17], [42, -72, 5, 8.4, 7, .14], [38.5, -84, 6.2, 13, 7, -.1],
  ]) {
    box('stone', x, h / 2 - 3, z, w, h, d, turn);
    add(roof(w + .6, w * .69, d + .7), 'slate', x, h - 3, z, 1, 1, 1, new THREE.Euler(0, turn, 0));
    const p = frame(x, 0, z, turn);
    for (const lx of [-w * .23, w * .23]) { const v = p(lx, h - 5.6, d / 2 + .02); window(v.x, v.y, v.z, .6, 1.55, turn, false); }
    const chimney = p(w * .25, h - 1.7, -1); box('darkStone', chimney.x, chimney.y, chimney.z, .5, 2.3, .65, turn);
  }

  // Asymmetric connected halls keep the castle from reading as a stack of boxes.
  box('darkStone', 0, 2.7, -75, 72, 5.4, 36); box('stone', -3, 12, -75, 43, 24, 22);
  box('stone', 10, 23.5, -80, 24, 19, 17); box('stone', -13, 18, -85, 20, 28, 15);
  add(roof(45, 9.5, 25), 'slate', -3, 24, -75); add(roof(24.8, 10.4, 18), 'slate', 10, 33, -80);
  function castleGable(x: number, y: number, z: number, width: number, rise: number) {
    const shape = new THREE.Shape(); shape.moveTo(-width / 2, 0); shape.lineTo(width / 2, 0); shape.lineTo(0, rise); shape.closePath();
    add(g(new THREE.ShapeGeometry(shape)), 'stone', x, y, z);
    beam('paleStone', new THREE.Vector3(x - width / 2, y + .05, z + .1), new THREE.Vector3(x, y + rise, z + .1), .18, .25);
    beam('paleStone', new THREE.Vector3(x + width / 2, y + .05, z + .1), new THREE.Vector3(x, y + rise, z + .1), .18, .25);
    box('trim', x, y + .12, z + .12, width + .12, .24, .3);
    // Raised blind tracery physically interrupts the broad stone surface.
    for (const side of [-1, 1]) {
      const px = x + side * width * .22;
      box('trim', px, y + rise * .24, z + .1, .21, rise * .46, .27);
      cone('paleStone', px, y + rise * .51, z + .1, .19, .75);
    }
  }
  castleGable(-3, 24.04, -62.485, 44.1, 9.18);
  castleGable(10, 33.04, -70.985, 24.1, 10.04);
  for (const x of [7.9, 10, 12.1]) window(x, 35, -70.96, .95, x === 10 ? 4.5 : 3.55, 0, x === 7.9, true);
  for (const x of [-12, 7.1]) window(x, 25.1, -62.46, 1.05, 2.65, 0, false, true);
  // A projecting entrance porch creates another depth plane below the roof.
  box('stone', 2.4, 12.2, -63.15, 4.8, 12.2, 2.8);
  add(roof(5.5, 3.8, 3.3), 'slate', 2.4, 18.3, -63.15);
  castleGable(2.4, 18.32, -61.485, 4.9, 3.5);
  for (const x of [.95, 3.85]) window(x, 13.6, -61.73, .88, 3.15, 0, x < 2, true);
  for (const y of [5.2, 11.7, 18.3, 23.6]) { box('trim', -3, y, -63.9, 43.4, .23, .48); box('paleStone', -3, y + .19, -63.84, 43.65, .11, .58); }
  for (let x = -22; x <= 18; x += 5) {
    box('trim', x, 11.4, -63.7, .65, 22.8, 1.1); box('paleStone', x, 23.3, -63.6, .96, .45, 1.3);
    cone('paleStone', x, 24.2, -63.6, .48, 1.4);
    for (const y of [2.1, 8.7, 15.4]) window(x + 2.5, y, -63.91, 1.32, 3.6, 0, Math.floor(x + y) % 5 === 0, true);
  }
  // Projecting bays and angled buttresses give the facade physical depth.
  for (const x of [-19.5, -9.5, 5.5, 15.5]) {
    const side = x < 0 ? -1 : 1;
    beam('stone', new THREE.Vector3(x, 5.1, -61.8), new THREE.Vector3(x + side * 1.3, 17.6, -65), .8, 1.15);
    box('paleStone', x, 5.25, -61.8, 1.08, .35, 1.4);
    cone('paleStone', x, 18.2, -64.8, .48, 1.5);
  }
  box('stone', -14.5, 15.3, -62.3, 4, 12, 2.7); add(roof(4.7, 3, 3.3), 'slate', -14.5, 21.3, -62.3);
  for (const y of [10.3, 15.3]) for (const x of [-15.4, -13.6]) window(x, y, -60.93, .77, 2.7, 0, y > 12, true);
  // An arcaded gallery and a recessed stone crest above the entrance.
  for (const x of [-12.8, -10.8, 10.8, 12.8]) window(x, 10.1, -45.48, .71, 1.85, 0, false, true);
  const crest = new THREE.Shape(); crest.moveTo(-.72, .8); crest.lineTo(.72, .8); crest.lineTo(.58, -.18); crest.lineTo(0, -.8); crest.lineTo(-.58, -.18); crest.closePath();
  add(g(new THREE.ExtrudeGeometry(crest, { depth: .18, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 1 })), 'paleStone', 0, 12.1, -45.28);
  box('gold', 0, 12.1, -45.02, .055, 1.02, .035); box('gold', 0, 12.25, -45.02, .57, .05, .035);
  // Stepped stone ledges interrupt the otherwise uniform gatehouse silhouette.
  box('trim', -11.9, 5.1, -45.35, 4.2, .18, .55); box('trim', 11.9, 5.8, -45.35, 4.2, .18, .55);
  for (const x of [-12.8, -11.5, -10.2]) { box('trim', x, 4.8, -45.28, .23, .45, .5); }
  for (const x of [10.2, 11.5, 12.8]) { box('trim', x, 5.5, -45.28, .23, .45, .5); }
  // A traceried central rose window and a heraldic banner sit beneath the skyline.
  add(g(new THREE.CircleGeometry(2.3, 32)), 'dark', 0, 29, -62.45);
  add(g(new THREE.CircleGeometry(1.94, 32)), 'window', 0, 29, -62.42);
  add(g(new THREE.TorusGeometry(2.2, .23, 8, 48)), 'paleStone', 0, 29, -62.35);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; beam('paleStone', new THREE.Vector3(Math.cos(a) * .47, 29 + Math.sin(a) * .47, -62.3), new THREE.Vector3(Math.cos(a) * 2.05, 29 + Math.sin(a) * 2.05, -62.3), .07, .1); }
  add(g(new THREE.TorusGeometry(.52, .1, 6, 24)), 'paleStone', 0, 29, -62.28);
  pennant(-7.1, 20, -63.24, 2.7, 7.7);
  tower(-24, -67, 4.6, 25, 12.5); tower(23, -69, 4.3, 27, 13.8);
  tower(-15.7, -75, 3.7, 35.3, 14.3); tower(14, -78, 3.3, 39.2, 15.1);
  tower(-8, -86, 3.2, 44, 15); tower(8, -87, 3.3, 42, 14);
  tower(-32, -82, 3.5, 21, 9, false); tower(31, -82, 3.2, 23, 10, false);
  box('stone', -29, 10.7, -91, 12, 21.4, 17); add(roof(13, 10, 18), 'slate', -29, 21.4, -91);
  for (let x = -34; x < -23; x += 3) { box('trim', x, 11, -82.4, .52, 22, .65); cone('paleStone', x, 23, -82.4, .38, 1.6); }
  for (const x of [-32.5, -29, -25.5]) window(x, 13.1, -82.42, 1.1, 5, 0, false, true);
  cylinder('stone', -32.1, 20, -93, 1.9, 40); cone('slate', -32.1, 45.3, -93, 2.3, 11);
  cylinder('brass', -32.1, 51.5, -93, .055, 2.1); sphere('gold', -32.1, 52.6, -93, .12);
  cylinder('stone', 0, 34, -80, 6.3, 28); cylinder('trim', 0, 47.8, -80, 6.7, .55);
  cone('slate', 0, 52.9, -80, 7.1, 10); cylinder('paleStone', 0, 56.9, -80, 1.4, 2.4);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; window(Math.sin(a) * 6.32, 39.3, -80 + Math.cos(a) * 6.32, .95, 4, a, i % 4 === 0, true); }
  // The iconic sword is deliberately a stone monument, with a ridged blade,
  // beveled edge, decorated crossguard and wrapped grip.
  const bladeShape = new THREE.Shape(); bladeShape.moveTo(-1.2, 0); bladeShape.lineTo(1.2, 0); bladeShape.lineTo(1.05, 23); bladeShape.lineTo(0, 28); bladeShape.lineTo(-1.05, 23); bladeShape.closePath();
  const blade = g(new THREE.ExtrudeGeometry(bladeShape, { depth: .6, bevelEnabled: true, bevelSize: .18, bevelThickness: .18, bevelSegments: 1, steps: 1 })); add(blade, 'paleStone', 0, 55.3, -80);
  box('trim', 0, 66.7, -79.46, .11, 22, .16); box('gold', 0, 83.2, -79.7, 13.2, .85, 1.4);
  for (const side of [-1, 1]) { box('gold', side * 5.8, 82.6, -79.7, 2.9, .7, 1.35, 0, side * -.22); sphere('gold', side * 7, 82.3, -79.7, .54); }
  cylinder('brass', 0, 87, -79.7, .55, 6.2); for (let y = 84.1; y < 90.2; y += .45) cylinder('gold', 0, y, -79.7, .59, .1);
  sphere('gold', 0, 91, -79.7, 1.05); sphere('windowDim', 0, 91, -78.7, .23);

  // Batch opaque architecture once per shared material. Retain no construction
  // buffers, and retain shadow reception/casting across the entire model.
  for (const [material, parts] of pieces) {
    const flat = parts.map(part => part.index ? part.toNonIndexed() : part);
    const vertices = flat.reduce((count, part) => count + part.getAttribute('position').count, 0);
    const positions = new Float32Array(vertices * 3); const normals = new Float32Array(vertices * 3); const uvs = new Float32Array(vertices * 2);
    let offset = 0;
    for (const part of flat) {
      const p = part.getAttribute('position'); const n = part.getAttribute('normal'); const uv = part.getAttribute('uv');
      positions.set(p.array as Float32Array, offset * 3); if (n) normals.set(n.array as Float32Array, offset * 3); if (uv) uvs.set(uv.array as Float32Array, offset * 2); offset += p.count;
    }
    const merged = g(new THREE.BufferGeometry()); merged.setAttribute('position', new THREE.BufferAttribute(positions, 3)); merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3)); merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material); mesh.name = `Batched ${material.name || 'architecture'}`; mesh.castShadow = !['window', 'windowDim'].some(key => material === materials[key]); mesh.receiveShadow = true; group.add(mesh);
    for (const part of new Set([...parts, ...flat])) part.dispose();
  }
  pieces.clear();
  const retained = new Set<THREE.BufferGeometry>();
  group.traverse(object => { if (object instanceof THREE.Mesh) retained.add(object.geometry); });
  for (const geometry of geometries) if (!retained.has(geometry)) { geometry.dispose(); geometries.delete(geometry); }
  archCache.clear();
  return { group, dispose() { geometries.forEach(geometry => geometry.dispose()); ownMaterials.forEach(material => material.dispose()); ownTextures.forEach(texture => texture.dispose()); group.clear(); } };
}
