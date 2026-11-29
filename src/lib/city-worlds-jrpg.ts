import * as THREE from 'three';
import type { CityKit, CityLayout } from './city-kit';

/** Original, compact first-person interpretations of shipped game imagery.
 * Research and deliberate departures: docs/jrpg-atlas/spira-dragoon-zeal.md.
 * No extracted models, textures, music, or city-name signs. */
type P = [number, number, number];
type Rect = CityLayout['walkable'][number];
const TAU = Math.PI * 2;

function curve(k: CityKit, mat: string, points: P[], radius: number, steps = 24) {
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), steps, radius, 6, false), mat, 0, 0, 0);
}
function ring(k: CityKit, mat: string, x: number, y: number, z: number, r: number, thickness: number, horizontal = true, yaw = 0) {
  k.add(new THREE.TorusGeometry(r, thickness, 6, 48), mat, x, y, z, 1, 1, 1, new THREE.Euler(horizontal ? Math.PI / 2 : 0, yaw, 0));
}
function floor(k: CityKit, r: Rect, mat: string, thickness = .65) {
  k.box(mat, (r.minX + r.maxX) / 2, -thickness / 2, (r.minZ + r.maxZ) / 2, r.maxX - r.minX, thickness, r.maxZ - r.minZ);
}
/** Union perimeter, so visual barriers never close the join between two paths. */
function outline(regions: Rect[]) {
  const result: Array<[number, number, number, number]> = [];
  for (const r of regions) for (const edge of [
    { h: true, f: r.minZ, a: r.minX, b: r.maxX, low: true },
    { h: true, f: r.maxZ, a: r.minX, b: r.maxX, low: false },
    { h: false, f: r.minX, a: r.minZ, b: r.maxZ, low: true },
    { h: false, f: r.maxX, a: r.minZ, b: r.maxZ, low: false },
  ]) {
    let spans = [[edge.a, edge.b]];
    for (const other of regions) {
      const lo = edge.h ? other.minZ : other.minX, hi = edge.h ? other.maxZ : other.maxX;
      if (!(edge.low ? lo < edge.f && hi >= edge.f : lo <= edge.f && hi > edge.f)) continue;
      const a = edge.h ? other.minX : other.minZ, b = edge.h ? other.maxX : other.maxZ;
      spans = spans.flatMap(([x, y]) => b <= x || a >= y ? [[x, y]] : [
        ...(a > x ? [[x, Math.min(a, y)]] : []), ...(b < y ? [[Math.max(b, x), y]] : []),
      ]);
    }
    for (const [a, b] of spans) result.push(edge.h ? [a, edge.f, b, edge.f] : [edge.f, a, edge.f, b]);
  }
  return result;
}
function parapet(k: CityKit, edge: [number, number, number, number], material: string, y = 0) {
  const [x1, z1, x2, z2] = edge;
  k.beam(material, [x1, y + .12, z1], [x2, y + .12, z2], .26, .32);
  k.beam(material, [x1, y + 1, z1], [x2, y + 1, z2], .16, .24);
  const count = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.4);
  for (let i = 0; i <= count; i++) {
    const x = x1 + (x2 - x1) * i / count, z = z1 + (z2 - z1) * i / count;
    k.cylinder(material, x, y + .54, z, .065, .9);
    k.sphere(material, x, y + 1.07, z, .11);
  }
}
function column(k: CityKit, x: number, z: number, height: number, mat: string, y = 0, r = .32) {
  k.cylinder(mat, x, y + .13, z, r * 1.7, .26);
  k.cylinder(mat, x, y + height / 2, z, r, height);
  for (const yy of [.4, height - .25]) k.cylinder(mat, x, y + yy, z, r * 1.35, .15);
  k.box(mat, x, y + height, z, r * 3.1, .25, r * 3.1);
}
function lamp(k: CityKit, x: number, z: number, color = '#ffd49a') {
  k.cylinder('darkStone', x, .16, z, .25, .32);
  k.cylinder('brass', x, 1.6, z, .065, 3, .045);
  curve(k, 'brass', [[x, 2.6, z], [x + .3, 3.2, z], [x + .65, 3.1, z]], .04, 12);
  k.lantern(x + .65, 2.9, z, color);
}
function crate(k: CityKit, x: number, z: number, scale = 1) {
  k.box('timber', x, scale * .5, z, scale, scale, scale);
  for (const dz of [-.51, .51]) {
    for (const dx of [-.43, .43]) k.box('dark', x + dx * scale, scale * .5, z + dz * scale, .07, scale, .05);
    k.beam('brass', [x - scale * .45, .08, z + dz * scale], [x + scale * .45, scale - .08, z + dz * scale], .04);
  }
}
function pennant(k: CityKit, x: number, y: number, z: number, mat: string, yaw = 0) {
  k.cylinder('brass', x, y + 1.7, z, .045, 3.4);
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(1.25, -.35); shape.lineTo(0, -.8); shape.closePath();
  k.add(new THREE.ShapeGeometry(shape), mat, x, y + 3.2, z, 1, 1, 1, new THREE.Euler(0, yaw, 0));
}

function luca(k: CityKit): CityLayout {
  k.material('luca-ivory', 'paleStone', '#ded9c5', { roughness: .65 });
  k.material('luca-gilt', 'brass', '#ad8c46', { metalness: .45, roughness: .44 });
  k.material('luca-turquoise', 'trim', '#2e8290', { roughness: .56 });
  k.material('luca-paving', 'paving', '#b6b5a2', { roughness: .9 });
  k.material('luca-sail', 'banner', '#c8c399', { side: THREE.DoubleSide, roughness: .88 });
  k.material('luca-blue', 'banner', '#4d8eaa', { side: THREE.DoubleSide });
  k.material('luca-dome', 'window', '#64becb', { transparent: true, opacity: .44, depthWrite: false, roughness: .12, metalness: .15 });
  const walkable: Rect[] = [
    { minX: -7, maxX: 7, minZ: -9, maxZ: 28 },
    { minX: -21, maxX: 21, minZ: 14, maxZ: 21 },
    { minX: -11, maxX: 11, minZ: -9, maxZ: -2 },
  ];
  walkable.forEach(r => floor(k, r, 'luca-paving', 1.2));
  // The flat, enclosed harbor circuit is an authored viewpoint, not the five
  // game docks flattened into an asserted map. Water remains below its edge.
  k.water(0, -2, -6, 190, 190, '#1d7d95');
  for (const edge of outline(walkable)) parapet(k, edge, 'luca-ivory');
  for (let z = -7; z < 28; z += 2.4) for (const x of [-5.8, 5.8]) {
    k.box('luca-turquoise', x, .012, z, .3, .02, 1.5);
    k.box('luca-gilt', x, .027, z, .12, .012, .55);
  }
  for (const r of [1.2, 2, 2.8]) ring(k, r === 2 ? 'luca-turquoise' : 'luca-gilt', 0, .035, 17.5, r, .04);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    k.box('luca-turquoise', Math.sin(a) * 2.4, .026, 17.5 + Math.cos(a) * 2.4, .13, .02, .6, a);
  }
  for (const x of [-6.6, 6.6]) for (const z of [1, 10, 26]) lamp(k, x, z, '#d9ece0');
  // Stadium: layered bowl, radial white piers, metallic ribs, colored braziers.
  const cz = -37;
  const bowl = [new THREE.Vector2(13, -1.5), new THREE.Vector2(15.5, 0), new THREE.Vector2(16.5, 3), new THREE.Vector2(16, 7), new THREE.Vector2(14.4, 8.2), new THREE.Vector2(13.4, 7.8), new THREE.Vector2(12.6, 3)];
  k.add(new THREE.LatheGeometry(bowl, 72), 'luca-ivory', 0, 0, cz);
  for (const y of [.7, 2.3, 4.3, 6.4, 8.1]) ring(k, 'luca-gilt', 0, y, cz, 16 - Math.abs(4 - y) * .13, .17);
  k.add(new THREE.SphereGeometry(13.7, 48, 24, 0, TAU, 0, Math.PI / 2), 'luca-dome', 0, 7.4, cz, 1, .69, 1);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, points: P[] = [];
    for (let j = 0; j <= 8; j++) {
      const t = j / 8 * Math.PI / 2;
      points.push([Math.sin(a) * 13.9 * Math.cos(t), 7.5 + Math.sin(t) * 9.5, cz + Math.cos(a) * 13.9 * Math.cos(t)]);
    }
    curve(k, 'luca-gilt', points, .1);
    const x = Math.sin(a) * 15.8, z = cz + Math.cos(a) * 15.8;
    column(k, x, z, 4.2, 'luca-ivory', 2.2, .3);
  }
  const flames = ['#6fc5ff', '#b68aff', '#ffe1a0', '#86eeaa', '#ecc1ff', '#ffc385'];
  for (let i = 0; i < 6; i++) {
    const a = (i + .5) / 6 * TAU, sx = Math.sin(a), sz = Math.cos(a);
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 14, 5, cz + sz * 14), new THREE.Vector3(sx * 20, 4.5, cz + sz * 20), new THREE.Vector3(sx * 26, 7.2, cz + sz * 26)]);
    // A flared petal has a broad lower ribbon, a tapered tip and raised sides.
    const positions: number[] = [], width = (t: number) => 3.7 - t * 2.1;
    for (let j = 0; j < 16; j++) {
      const t0 = j / 16, t1 = (j + 1) / 16, p = path.getPoint(t0), q = path.getPoint(t1);
      const left = (v: THREE.Vector3, t: number): P => [v.x + sz * width(t), v.y, v.z - sx * width(t)];
      const right = (v: THREE.Vector3, t: number): P => [v.x - sz * width(t), v.y, v.z + sx * width(t)];
      positions.push(...left(p, t0), ...right(p, t0), ...right(q, t1), ...left(p, t0), ...right(q, t1), ...left(q, t1));
    }
    const ribbon = new THREE.BufferGeometry(); ribbon.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); ribbon.computeVertexNormals();
    k.add(ribbon, 'luca-ivory', 0, 0, 0);
    for (const side of [-1, 1]) curve(k, 'luca-gilt', Array.from({ length: 9 }, (_, j) => {
      const t = j / 8, p = path.getPoint(t); return [p.x + sz * width(t) * side, p.y + .15, p.z - sx * width(t) * side] as P;
    }), .15);
    const ex = sx * 26, ez = cz + sz * 26;
    k.cylinder('luca-ivory', ex, 1.8, ez, 1.8, 8.5, 1.2);
    k.cylinder('luca-gilt', ex, 7.2, ez, 1.7, .5, 2.1);
    k.material(`luca-flame-${i}`, 'windowDim', flames[i], { emissive: new THREE.Color(flames[i]), emissiveIntensity: 1.5, roughness: .5 });
    for (let j = 0; j < 3; j++) k.add(new THREE.ConeGeometry(.6 - j * .12, 2.3 - j * .35, 7), `luca-flame-${i}`, ex + (j - 1) * .38, 8.6 + j * .24, ez + Math.sin(j) * .25, 1, 1, 1, new THREE.Euler(0, j, (j - 1) * .12));
  }
  // Recessed stadium bays and stepped fascia give the large bowl a sense of
  // construction; the water globe and radial arms remain the dominant cues.
  for(let i=0;i<36;i++) {
    const a=i/36*TAU, sx=Math.sin(a), sz=Math.cos(a);
    k.box('luca-turquoise',sx*16.26,4.9,cz+sz*16.26,1.15,1.8,.1,a);
    for(const da of [-.043,.043]) {
      const b=a+da;
      column(k,Math.sin(b)*16.4,cz+Math.cos(b)*16.4,2.1,'luca-ivory',3.8,.09);
    }
    k.box('luca-gilt',sx*16.38,6.12,cz+sz*16.38,1.4,.12,.16,a);
  }
  for(const y of [7.1,7.45,7.8])ring(k,'luca-ivory',0,y,cz,15.6-(y-7.1)*.5,.09);
  // The suspended globe and its plinth remain distinct from the waterfront.
  k.cylinder('luca-gilt', 0, 17.3, cz, 1, 1, .7);
  k.sphere('luca-dome', 0, 18.5, cz, 1.1);
  for (const side of [-1, 1]) {
    const x = side * 15;
    k.cylinder('luca-ivory', x, 3.1, 6, 4.8, 6.2);
    k.add(new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2), 'luca-turquoise', x, 6.15, 6, 5, 2.5, 5);
    ring(k, 'luca-gilt', x, 6.2, 6, 5, .12);
    for (let j = 0; j < 8; j++) {
      const a = j / 8 * TAU;
      k.window(x + Math.sin(a) * 4.84, 2.2, 6 + Math.cos(a) * 4.84, .8, 1.8, a, false);
    }
    // Gilt-edged circular pavilions use repeated pilasters, shell-like roof
    // ridges and shallow turquoise panels instead of flat cylindrical walls.
    for(let j=0;j<12;j++) {
      const a=j/12*TAU,sx=Math.sin(a),sz=Math.cos(a);
      column(k,x+sx*4.91,6+sz*4.91,5.7,'luca-ivory',0,.13);
      k.box('luca-gilt',x+sx*4.95,1,6+sz*4.95,1.15,.12,.12,a);
      curve(k,'luca-gilt',[[x+sx*5.02,6.2,6+sz*5.02],[x+sx*3.9,7.7,6+sz*3.9],[x+sx*.2,8.68,6+sz*.2]],.065,14);
    }
    ring(k,'luca-ivory',x,5.8,6,4.98,.14);
    pennant(k, side * 10.8, 0, -7, side < 0 ? 'luca-blue' : 'luca-sail', side);
    for (const z of [14.5, 20.5]) {
      k.cylinder('timber', side * 21.45, -.2, z, .22, 2.2);
      ring(k, 'brass', side * 21.45, .65, z, .24, .05);
    }
    k.box('luca-ivory',side*22.5,-1.6,17.5,3.8,3.2,7.5);
    crate(k, side * 22.5, 14.5, 1.3);
    const boatX = side * 30, boatZ = 22;
    k.sphere('timber', boatX, -1.5, boatZ, 2, .65, 5);
    k.box('luca-ivory', boatX, -1, boatZ, 2.7, .18, 6);
    k.cylinder('timber', boatX, 3.6, boatZ, .09, 9);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.quadraticCurveTo(3, 3.4, .2, 7); sail.lineTo(0, 0);
    k.add(new THREE.ShapeGeometry(sail, 16), 'luca-sail', boatX, -.5, boatZ, side, 1, 1, new THREE.Euler(0, -.4, 0));
    curve(k, 'brass', [[boatX, 7.4, boatZ], [boatX + side * 2, 2, boatZ + 2], [boatX, -.7, boatZ + 3]], .025);
    for(const railSide of [-1,1]) {
      curve(k,'luca-gilt',[[boatX,-.85,boatZ-4.4],[boatX+railSide*1.75,-.85,boatZ-2.7],[boatX+railSide*1.75,-.85,boatZ+2.7],[boatX,-.85,boatZ+4.4]],.06,18);
      curve(k,'brass',[[boatX,7.6,boatZ],[boatX+railSide*1.6,-.8,boatZ-3.2]],.022,10);
    }
    for(let j=-2;j<=2;j++)k.box('timber',boatX,-.86,boatZ+j*1.15,2.4,.08,.2);
    // Portside benches, planters and stacked rope coils sit beyond the route.
    const benchX=side*8.2;
    k.box('luca-ivory',benchX,-1.6,24.5,2.9,3.2,3.4);
    k.box('luca-ivory',benchX,.5,24.5,1,.16,2.9);
    for(const z of [23.4,25.6])k.box('luca-turquoise',benchX,.22,z,.7,.44,.25);
    k.box('luca-turquoise',benchX+side*.36,.95,24.5,.16,.8,2.9);
    for(let j=0;j<3;j++)ring(k,'timber',side*22.5,.045+j*.035,18,.35+j*.045,.025);
    for(const z of [-.4,11.7]) {
      k.box('luca-ivory',side*8.3,-1.6,z,2.7,3.2,2.2);
      k.cylinder('luca-ivory',side*8.3,.48,z,.65,.96,.85);
      ring(k,'luca-gilt',side*8.3,.88,z,.8,.065);
      k.sphere('foliage',side*8.3,1.15,z,.65,.4,.6);
    }
  }
  // A flush fan-shaped paving border and gilded railing medallions add scale
  // at eye level while every crossing stays open.
  for(const side of [-1,1])for(let z=-6;z<=27;z+=3) {
    if((z>-2&&z<14)||z>21)ring(k,'luca-gilt',side*6.99,.63,z,.22,.035,false,Math.PI/2);
    for(const a of [-.55,0,.55])k.box('luca-ivory',side*5,.016,z+a,.8,.02,.035,side*.25);
  }
  return {
    spawn: { x: 0, z: 25, yaw: 0, pitch: .04 }, walkable,
    landmarks: [
      { id: 'stadium', name: 'Blitzball stadium', note: 'Ivory radial piers and colored braziers frame the offshore arena.', x: 0, z: -6 },
      { id: 'harbor', name: 'Harbor outlook', note: 'Moorings and curved sails establish the coastal setting.', x: -18, z: 17.5 },
      { id: 'mosaic', name: 'Harbor promenade', note: 'A compact authored circuit through maritime stonework and turquoise ornament.', x: 17.5, z: 17.5 },
    ], sky: '#6799b5', fog: '#c7d9d7', light: '#fff0ce', ambient: .85, water: true,
  };
}

function baleRoof(k: CityKit, x: number, y: number, z: number, r: number, height: number) {
  const profile = [new THREE.Vector2(r * 1.12, 0), new THREE.Vector2(r * .94, height * .15), new THREE.Vector2(r * .48, height * .56), new THREE.Vector2(r * .15, height * .9), new THREE.Vector2(.12, height)];
  k.add(new THREE.LatheGeometry(profile, 40), 'bale-tile', x, y, z);
  for (let i = 0; i < 7; i++) {
    const t = i / 7, radius = r * (1.1 - Math.pow(t, .8) * .97);
    ring(k, i % 2 ? 'bale-tile-light' : 'bale-tile', x, y + height * t, z, radius, .045);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    curve(k, 'bale-timber', profile.map(p => [x + Math.sin(a) * p.x, y + p.y + .05, z + Math.cos(a) * p.x] as P), .09);
  }
  k.cylinder('bale-timber', x, y + height + .3, z, .26, .65, .2);
  k.sphere('bale-bronze', x, y + height + .68, z, .3, .13, .3);
}
function baleHouse(k: CityKit, x: number, z: number, r: number, h: number) {
  k.cylinder('bale-plaster', x, h / 2, z, r, h);
  k.cylinder('bale-stone', x, .5, z, r + .1, 1);
  for (const y of [1.2, h * .56, h]) ring(k, 'bale-timber', x, y, z, r + .06, .12);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU, px = x + Math.sin(a) * (r + .06), pz = z + Math.cos(a) * (r + .06);
    k.box('bale-timber', px, h / 2, pz, .16, h, .14, a);
    if (i % 2 === 0) k.window(px, h * .6, pz, .72, 1.4, a, false);
  }
  baleRoof(k, x, h, z, r, r * .85);
  const a = Math.atan2(-x, 12 - z), px = x + Math.sin(a) * (r + .05), pz = z + Math.cos(a) * (r + .05);
  k.door(px, 0, pz, 1.3, 2.3, a);
  // Bay-by-bay timber braces and tiny cornice blocks follow each rounded wall.
  for(let i=0;i<10;i++) {
    const b=(i+.5)/10*TAU, half=.22;
    for(const sign of [-1,1])k.beam('bale-timber',
      [x+Math.sin(b-sign*half)*(r+.09),h*.58,z+Math.cos(b-sign*half)*(r+.09)],
      [x+Math.sin(b+sign*half)*(r+.09),h-.25,z+Math.cos(b+sign*half)*(r+.09)],.075);
    const qx=x+Math.sin(b)*(r+.1),qz=z+Math.cos(b)*(r+.1);
    k.box('bale-stone',qx,.92,qz,.68,.12,.16,b);
    k.box('bale-timber',qx,h-.1,qz,.2,.3,.45,b);
  }
  const tx=Math.cos(a),tz=-Math.sin(a);
  k.beam('bale-timber',[px-tx*.9,2.6,pz-tz*.9],[px+tx*.9,2.6,pz+tz*.9],.16,.5);
  for(const side of [-1,1]) {
    const bx=px+tx*side*.88,bz=pz+tz*side*.88;
    k.beam('bale-timber',[bx,1.9,bz],[bx+Math.sin(a)*.4,2.6,bz+Math.cos(a)*.4],.09);
  }
}
function bale(k: CityKit): CityLayout {
  k.material('bale-stone', 'stone', '#8f8c77', { roughness: .92 });
  k.material('bale-plaster', 'plaster', '#b9a684', { roughness: .96 });
  k.material('bale-timber', 'timber', '#514a36', { roughness: .88 });
  k.material('bale-tile', 'redRoof', '#8f6746', { roughness: .87 });
  k.material('bale-tile-light', 'redRoof', '#b58c60', { roughness: .9 });
  k.material('bale-bronze', 'brass', '#706f54', { metalness: .35, roughness: .65 });
  k.material('bale-castle', 'paleStone', '#d1ac91', { roughness: .8 });
  k.material('bale-castle-roof', 'redRoof', '#a36c51', { roughness: .73 });
  k.material('bale-leaves', 'foliage', '#be9a46', { roughness: .98 });
  const walkable: Rect[] = [
    { minX: -8, maxX: 8, minZ: 4, maxZ: 26 },
    { minX: -8, maxX: -3.3, minZ: -8, maxZ: 4.5 },
    { minX: 3.3, maxX: 8, minZ: -8, maxZ: 4.5 },
    { minX: -8, maxX: 8, minZ: -12, maxZ: -7 },
    { minX: -20, maxX: -7.5, minZ: -4, maxZ: .5 },
  ];
  walkable.forEach(r => floor(k, r, 'paving', .9));
  // Fountain exclusion prevents the visual landmark becoming a walk-through prop.
  k.cylinder('bale-stone', 0, .27, 0, 2.8, .54);
  ring(k, 'bale-stone', 0, .61, 0, 2.55, .22);
  k.water(0, .48, 0, 3.2, 3.2, '#467f79');
  k.cylinder('bale-stone', 0, 1.1, 0, .8, 1.8, .56);
  k.add(new THREE.LatheGeometry([new THREE.Vector2(.52, 0), new THREE.Vector2(1.45, .45), new THREE.Vector2(1.5, .7), new THREE.Vector2(1.3, .77)], 32), 'bale-stone', 0, 1.8, 0);
  k.sphere('bale-stone', 0, 2.7, 0, .47, .16, .47);
  k.material('bale-fountain-water', 'window', '#99c8bd', { transparent: true, opacity: .6, roughness: .16, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    curve(k, 'bale-fountain-water', [[Math.sin(a) * 1.36, 2.44, Math.cos(a) * 1.36], [Math.sin(a) * 1.65, 1.6, Math.cos(a) * 1.65], [Math.sin(a) * 1.9, .5, Math.cos(a) * 1.9]], .035, 14);
  }
  k.water(-14, -2.3, 1, 8, 92, '#246f70');
  k.water(0, -2.3, -20, 85, 9, '#246f70');
  for (const edge of outline(walkable)) {
    // Low iron railings on canal edges; the rest is defined by street curbs.
    const [x1, z1, x2, z2] = edge;
    if (Math.min(x1, x2) < -8 || (x1 === -8 && x2 === -8)) k.rail(x1, z1, x2, z2, 0, 'bale-bronze');
    else k.beam('bale-stone', [x1, -.02, z1], [x2, -.02, z2], .15, .25);
  }
  k.arch('bale-stone', -14, -4.25, -1.75, 7, 3.7, 4.7);
  for (const [x, z, r, h] of [[-12, 12, 3.5, 6.5], [13, 12, 4, 7], [13, -1, 3.8, 8], [-12, -12, 3.2, 7.2], [12, -16, 4, 6.4], [-6, -20, 3, 5.8], [6, -21, 2.8, 5.5], [14, 27, 3.8, 6], [-12, 28, 3, 6]] as number[][]) baleHouse(k, x, z, r, h);
  for (const [x, z] of [[-7.8, 21], [7.7, 17], [7.7, -5], [-7.8, -10], [-20.6, -3.5]] as number[][]) lamp(k, x, z);
  k.box('bale-stone',-20.6,-.5,-3.5,1.3,1,1.3);
  // Canvas market canopy and small craft at the canal supply street-level scale.
  k.material('bale-canopy', 'banner', '#65857a', { side: THREE.DoubleSide, roughness: .92 });
  k.box('bale-stone',10.7,-.6,24.5,5.6,1.2,7.9);
  for (const x of [9.3, 12]) for (const z of [21.5, 25]) k.cylinder('bale-timber', x, 1.4, z, .06, 2.8);
  k.box('bale-canopy', 10.7, 2.85, 23.2, 3.3, .08, 4.1, 0, -.08);
  k.box('timber', 10.7, .85, 23, 2.4, .12, 1);
  for (let i = 0; i < 7; i++) k.sphere('bale-tile-light', 9.8 + i * .26, 1.06, 23, .12);
  crate(k, 10, 26.3, .8);
  // Merchant detail stays behind the curb: cloth hems, trestles, baskets and
  // folded fabric rather than unrelated fantasy clutter on the walking route.
  for(const z of [21.5,25]) {
    k.box('bale-canopy',10.7,2.68,z,3.3,.32,.05);
    curve(k,'bale-timber',[[9.3,2.8,z],[10.7,2.7,z],[12,2.8,z]],.025,10);
  }
  for(const x of [9.8,11.6])for(const z of [22.6,23.4])k.box('bale-timber',x,.4,z,.1,.8,.1);
  for(let i=0;i<3;i++) {
    k.cylinder('bale-timber',11.7,.25,25.7+i*.58,.26,.5,.32);
    for(const y of [.1,.23,.38])ring(k,'bale-tile-light',11.7,y,25.7+i*.58,.28,.022);
    k.box(i%2?'bale-canopy':'bale-tile-light',9.8,1+i*.085,22.65,.8,.08,.5,.05*i);
  }
  // The canal wall has visible courses and buttresses beneath the bridge.
  for(const x of [-9.1,-18.9])for(let z=5;z<24;z+=2.2) {
    k.box('bale-stone',x,-1.2,z,.5,2.2,.42);
    for(let n=0;n<4;n++)k.box('bale-castle',x,-.4-n*.44,z,.53,.07,.45);
  }
  for(let i=0;i<16;i++) {
    const a=i/16*TAU;
    k.box('bale-plaster',Math.sin(a)*2.8,.3,Math.cos(a)*2.8,.25,.25,.12,a);
    k.box('bale-bronze',Math.sin(a)*1.38,2.35,Math.cos(a)*1.38,.07,.25,.08,a);
  }
  k.sphere('bale-timber', -14, -2.2, 10, 1.3, .45, 3.3);
  k.box('bale-stone', -14, -1.85, 10, 1.5, .12, 3.8);
  // Indels Castle sits beyond the low roofline, preserving the distant spire cue.
  k.box('bale-castle', 0, 4.5, -40, 16, 9, 11);
  k.box('bale-castle', 0, 10.5, -43, 7.5, 9, 7);
  k.arch('trim', 0, 0, -34.4, 3.7, 6, .7);
  k.door(0, 0, -34.3, 3, 5.6);
  for (const [x, z, r, h] of [[-8, -34, 1.65, 12], [8, -34, 1.65, 12], [-5, -44, 1.3, 18], [5, -44, 1.3, 18], [0, -43, 1.6, 22]] as number[][]) {
    k.cylinder('bale-castle', x, h / 2, z, r, h, r * .83);
    k.cone('bale-castle-roof', x, h + 2.1, z, r * 1.25, 4.2);
    k.cylinder('bale-bronze', x, h + 4.7, z, .05, 1.4);
    k.sphere('gold', x, h + 5.5, z, .14);
    for (const y of [h * .4, h * .7]) k.window(x, y, z + r, .52, 1.8, 0, false);
  }
  for (let i = -3; i <= 3; i++) k.window(i * 2, 6, -34.4, .75, 1.8, 0, false);
  // Repeated buttresses and stepped roofline keep Indels Castle identifiable
  // beyond the town instead of letting its central block read as a plain box.
  for(const x of [-7,-3.5,3.5,7]) {
    k.box('bale-castle',x,4.5,-34.35,.55,9.3,.8);
    k.box('bale-bronze',x,8.7,-34.2,.7,.16,.95);
    k.cone('bale-castle-roof',x,10.05,-34.35,.55,1.5);
  }
  for(let x=-7.5;x<=7.5;x+=1.25)k.box('bale-castle',x,9.45,-34.45,.64,.9,.75);
  for(const y of [2,8.8])k.box('bale-castle',0,y,-34.4,16.3,.22,.45);
  // Autumn foliage is small geometry, with no game texture or giant opaque crowns.
  for (const [x, z] of [[-22, 19], [22, 7], [-19, -22], [22, -25]] as number[][]) {
    k.cylinder('bale-timber', x, 3.5, z, .22, 7, .08);
    for (let i = 0; i < 24; i++) {
      const a = i * 2.39996, r = 1 + (i % 4) * .5, yy = 4.5 + (i % 5) * .65;
      k.beam('bale-timber', [x, 4.5, z], [x + Math.sin(a) * r, yy, z + Math.cos(a) * r], .035);
      k.add(new THREE.IcosahedronGeometry(.62, 0), 'bale-leaves', x + Math.sin(a) * r, yy, z + Math.cos(a) * r, 1, .5, 1);
    }
  }
  return {
    spawn: { x: 0, z: 23, yaw: 0, pitch: .02 }, walkable,
    landmarks: [
      { id: 'fountain', name: 'Fountain street', note: 'Curved timber roofs surround the tiered public fountain.', x: 0, z: 6 },
      { id: 'waterway', name: 'Canal bridge', note: 'Blue-green waterways and ironwork run beneath the town.', x: -17, z: -1.7 },
      { id: 'castle', name: 'Indels Castle outlook', note: 'The slender castle spires remain visible above the warm roofline.', x: 0, z: -9.5 },
    ], sky: '#b6a284', fog: '#d7c6a2', light: '#ffdda7', ambient: .8, water: true,
  };
}

function floatingIsland(k: CityKit, x: number, y: number, z: number, r: number, depth: number, seed: number) {
  const geometry = new THREE.CylinderGeometry(r, r * .29, depth, 14, 7), p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const xx = p.getX(i), yy = p.getY(i), zz = p.getZ(i), a = Math.atan2(xx, zz), t = (yy + depth / 2) / depth;
    // A fractured hanging rock mass, rather than a regular inverted cone. The
    // upper edge stays level where the grass and any authored floor sit.
    const f = 1 + .15 * Math.sin(a * 5 + seed) + .09 * Math.cos(yy * .53 + a * 3) + .13 * Math.sin(t * Math.PI * 3);
    p.setXYZ(i, xx * f + Math.sin(t * 4 + seed) * r * .09 * (1 - t), yy + Math.sin(a * 4 + seed) * depth * .035 * (1 - t), zz * f);
  }
  geometry.computeVertexNormals(); k.add(geometry, 'zeal-rock', x, y - depth / 2, z);
  k.cylinder('zeal-grass', x, y - .12, z, r * 1.02, .3);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + seed;
    k.add(new THREE.IcosahedronGeometry(1, 1), 'zeal-rock', x + Math.sin(a) * r * .82, y - 1.5, z + Math.cos(a) * r * .82, r * .35, 3, r * .3);
  }
}
/** An asymmetric, broad-topped mountain supports the whole palace foundation.
 * Ring widths create shelves and rock faces without an unmistakable cone. */
function zealMountain(k: CityKit, x: number, y: number, z: number) {
  const levels = [[0, 17], [2.5, 16], [6, 12.8], [8.5, 13.6], [12.5, 9.8], [15, 9.2], [18, 7.6]];
  const segments = 17, positions: number[] = [], indices: number[] = [];
  for (let row = 0; row < levels.length; row++) {
    const [height, radius] = levels[row], t = row / (levels.length - 1), offset = Math.sin(t * Math.PI) * 2.6;
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * TAU;
      const fracture = 1 + (1 - t * .85) * (.14 * Math.sin(a * 5 + row * .8) + .08 * Math.cos(a * 3 - row));
      positions.push(x + Math.sin(a) * radius * fracture + offset, y + height, z + Math.cos(a) * radius * fracture);
      if (row < levels.length - 1 && i < segments) {
        const v = row * (segments + 1) + i;
        indices.push(v, v + 1, v + segments + 1, v + 1, v + segments + 2, v + segments + 1);
      }
    }
  }
  const topCenter = positions.length / 3;
  positions.push(x, y + 18, z);
  const topStart = (levels.length - 1) * (segments + 1);
  for (let i = 0; i < segments; i++) indices.push(topCenter, topStart + i, topStart + i + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
  k.add(geometry, 'zeal-mountain', 0, 0, 0);
  for (const [dx, dy, dz, sx, sy, sz] of [[-11, 6, 2, 5, 7, 5], [10, 5, -1, 5, 6, 5], [-6, 11, 8, 3.5, 5, 3], [7, 10, 6, 4, 5, 4]] as number[][]) {
    k.add(new THREE.IcosahedronGeometry(1, 1), 'zeal-mountain', x + dx, y + dy, z + dz, sx, sy, sz, new THREE.Euler(.2, dx, .1));
  }
}
function zealSpire(k: CityKit, x: number, y: number, z: number, r: number, h: number) {
  k.cylinder('zeal-ivory', x, y + h / 2, z, r, h, r * .8);
  for (const t of [.1, .65, .95]) ring(k, 'zeal-gold', x, y + h * t, z, r + .08, .13);
  const profile = [new THREE.Vector2(r * 1.3, 0), new THREE.Vector2(r * 1.1, h * .13), new THREE.Vector2(r * .72, h * .22), new THREE.Vector2(.1, h * .39)];
  k.add(new THREE.LatheGeometry(profile, 24), 'zeal-roof', x, y + h, z);
  k.sphere('zeal-gold', x, y + h * 1.4, z, .15);
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.window(x + Math.sin(a) * r, y + h * .45, z + Math.cos(a) * r, r * .7, h * .32, a, false);
}
function zeal(k: CityKit): CityLayout {
  k.material('zeal-ivory', 'paleStone', '#d4c9bd', { roughness: .77 });
  k.material('zeal-gold', 'brass', '#b79756', { roughness: .48, metalness: .42 });
  k.material('zeal-inlay', 'paving', '#6276a0', { roughness: .5 });
  k.material('zeal-rock', 'rock', '#6d5b50', { roughness: .97 });
  k.material('zeal-mountain', 'rock', '#a0937a', { roughness: .95 });
  k.material('zeal-grass', 'foliage', '#54864d', { roughness: .99 });
  k.material('zeal-roof', 'slate', '#8a6d94', { roughness: .6 });
  k.material('zeal-waterfall', 'window', '#b7e1ec', { transparent: true, opacity: .63, depthWrite: false, roughness: .21, emissive: new THREE.Color('#71aabd'), emissiveIntensity: .12 });
  k.material('zeal-cloud', 'plaster', '#c3d8e6', { roughness: 1, transparent: true, opacity: .76, depthWrite: false });
  const walkable: Rect[] = [
    { minX: -8, maxX: 8, minZ: -9, maxZ: 23 },
    { minX: -16, maxX: 16, minZ: 7, maxZ: 13 },
  ];
  floatingIsland(k, 0, -1.1, 7, 24, 35, .4);
  walkable.forEach(r => floor(k, r, 'zeal-ivory', 1.2));
  outline(walkable).forEach(edge => parapet(k, edge, 'zeal-ivory'));
  for (const x of [-6.8, 6.8]) k.box('zeal-inlay', x, .015, 7, .28, .02, 30);
  for (let z = -7; z < 23; z += 3) {
    k.box('zeal-inlay', 0, .018, z, 8.5, .025, .12);
    for (const x of [-4.2, 4.2]) k.box('zeal-gold', x, .032, z, .22, .015, .22, Math.PI / 4);
  }
  for (const r of [1, 1.5, 2.2]) ring(k, r === 1.5 ? 'zeal-inlay' : 'zeal-gold', 0, .045, 17.5, r, .05);
  // Skyway motif: an inlaid, noninteractive arrival seal. No invented teleporter
  // claims or inaccessible route are presented as recovered game geography.
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU;
    k.box('zeal-inlay', Math.sin(a) * 1.7, .03, 17.5 + Math.cos(a) * 1.7, .2, .025, .6, a);
  }
  for (const side of [-1, 1]) {
    for (const z of [-7, 3, 20]) {
      column(k, side * 8.6, z, 4.2, 'zeal-ivory', 0, .3);
      k.sphere('zeal-gold', side * 8.6, 4.55, z, .21);
    }
    k.beam('zeal-gold', [side * 8.6, 4.3, -7], [side * 8.6, 4.3, 3], .17, .45);
    zealSpire(k, side * 20, 0, 18, 1.5, 7);
    for (const z of [-2, 16]) lamp(k, side * 8.7, z, '#b4d5ef');
  }
  // Open colonnade friezes and fine gold ribs frame the sky without closing
  // the palace view. These terrace details remain an authored interpretation.
  for(const side of [-1,1]) {
    const x=side*8.6;
    for(const z of [-7,3,20]) {
      k.box('zeal-ivory',x,-.65,z,1.4,1.3,1.4);
      for(const y of [.6,3.6])ring(k,'zeal-gold',x,y,z,.36,.045);
      for(let i=0;i<8;i++) {
        const a=i/8*TAU;
        k.box('zeal-gold',x+Math.sin(a)*.305,2.1,z+Math.cos(a)*.305,.035,2.7,.035,a);
      }
      k.box('zeal-inlay',x,4.32,z,.86,.12,.86);
    }
    for(let z=-6.5;z<3;z+=.8) {
      k.box('zeal-ivory',x,4.05,z,.38,.3,.18);
      k.box('zeal-inlay',x,4.34,z,.45,.07,.35);
    }
    // Low planted terraces give the foreground an inhabited, cultivated scale.
    for(const z of [-1,18]) {
      const gx=side*10.1;
      k.box('zeal-ivory',gx,-.6,z,3,1.4,4.4);
      k.box('zeal-grass',gx,.13,z,2.7,.08,4.1);
      for(const edge of [-1,1])k.box('zeal-gold',gx+edge*1.46,.2,z,.08,.16,4.4);
      for(let i=0;i<8;i++) {
        const px=gx-.85+(i%3)*.85,pz=z-1.5+Math.floor(i/3)*1.25;
        k.sphere('foliage',px,.42,pz,.35,.3,.35);
        for(let j=0;j<3;j++)k.add(new THREE.IcosahedronGeometry(.095,0),'zeal-roof',px+Math.sin(j*2.1)*.2,.65+(j%2)*.08,pz+Math.cos(j*2.1)*.2,1,.5,1);
      }
    }
    // Hanging rock fragments remain below the grassy edge, not false paths.
    for(let i=0;i<5;i++)k.add(new THREE.IcosahedronGeometry(1,0),'zeal-rock',side*(20+i*.8),-9-i*4,8+(i%2)*7,1.2,.7+i*.18,1.1);
  }
  for(const side of [-1,1])for(let z=-7;z<=22;z+=2.2) {
    const x=side*7.99;
    if(z<7||z>13)ring(k,'zeal-gold',x,.61,z,.2,.028,false,Math.PI/2);
    k.box('zeal-inlay',side*6.15,.027,z,.35,.02,.35,Math.PI/4);
  }
  // Main floating landmass, its mountain, and palace become the horizon anchor.
  floatingIsland(k, 0, 5, -74, 20, 31, 1.2);
  zealMountain(k, 0, 5, -75);
  k.cylinder('zeal-ivory', 0, 23.35, -75, 6.8, .7);
  k.box('zeal-ivory', 0, 26.6, -75, 9, 6, 7);
  k.box('zeal-gold', 0, 29.8, -75, 9.5, .4, 7.5);
  for (const [x, z, r, h] of [[0, -76, 1.8, 15], [-5, -72, 1.1, 9], [5, -72, 1.1, 9], [-4, -80, 1.2, 11], [4, -80, 1.2, 11]] as number[][]) zealSpire(k, x, 23.7, z, r, h);
  for (const x of [-2.6, 0, 2.6]) k.window(x, 25.3, -71.4, 1.2, 3, 0, false);
  for(const x of [-4.4,-1.45,1.45,4.4]) {
    column(k,x,-71.3,5.8,'zeal-ivory',23.6,.18);
    k.box('zeal-gold',x,28.7,-71.05,.65,.18,.3);
  }
  for(let x=-4.2;x<4.3;x+=.6)k.box('zeal-gold',x,29.25,-71.25,.13,.46,.22);
  k.arch('zeal-gold',0,25.1,-71.2,1.3,3.1,.12);
  // Islands and waterfalls are viewed across open air. They are intentionally
  // not joined by a fictional traversable network.
  for (const [x, y, z, r, depth, seed] of [[-24, 4, -48, 11, 18, 1], [22, 9, -44, 11, 21, 2], [-52, 13, -85, 10, 26, 3], [50, -4, 1, 11, 25, 4]] as number[][]) {
    floatingIsland(k, x, y, z, r, depth, seed);
    zealSpire(k, x, y, z, r * .11, r * .43);
    for (let j = 0; j < 3; j++) {
      const wx = x - Math.sign(x) * (r * .76 - j * .55), wz = z + r * .64;
      k.box('zeal-waterfall', wx, y - 27, wz, .7, 54, .12);
      curve(k, 'zeal-waterfall', [[wx, y - .1, wz - 1.4], [wx, y -.1, wz], [wx, y - 2, wz + .5], [wx + .2, y - 15, wz + .4]], .13, 16);
    }
    k.water(x, y + .02, z + r * .5, r * .65, r * .55, '#4dacc4');
  }
  for (let i = 0; i < 30; i++) {
    const a = i * 2.39996, r = 35 + (i % 4) * 22;
    k.sphere('zeal-cloud', Math.sin(a) * r, -35 - (i % 3) * 4, Math.cos(a) * r - 20, 15 + i % 5, 3.5, 12 + i % 4);
  }
  return {
    spawn: { x: 0, z: 21, yaw: 0, pitch: .13 }, walkable,
    landmarks: [
      { id: 'palace', name: 'Zeal Palace horizon', note: 'The palace stands on the mountain of the central floating island.', x: 0, z: -6 },
      { id: 'waterfall', name: 'Cloud-sea outlook', note: 'Waterfalls fall from grassy islands into the clouds below.', x: 13, z: 10 },
      { id: 'skyway', name: 'Skyway terrace', note: 'An authored first-person terrace inspired by the kingdom’s arrival and overworld imagery.', x: -13, z: 10 },
    ], sky: '#517fae', fog: '#cbdce9', light: '#f5e8ce', ambient: 1, water: true,
  };
}

export function buildOtherJRPGCity(id: string, k: CityKit): CityLayout | null {
  if (id === 'luca') return luca(k);
  if (id === 'bale') return bale(k);
  if (id === 'zeal') return zeal(k);
  return null;
}
