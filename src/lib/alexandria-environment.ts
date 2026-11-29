import * as THREE from 'three';

/** Original, deterministic landscape around the walkable Alexandria causeway. */
export function createAlexandriaEnvironment(materials: Record<string, THREE.MeshStandardMaterial>) {
  const group = new THREE.Group(); group.name = 'Alexandria landscape';
  const geometries = new Set<THREE.BufferGeometry>();
  const ownedMaterials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const animated: THREE.ShaderMaterial[] = [];
  const billboards: THREE.Mesh[] = [];
  const ownGeometry = <T extends THREE.BufferGeometry>(g: T) => { geometries.add(g); return g; };
  const ownMaterial = <T extends THREE.Material>(m: T) => { ownedMaterials.add(m); return m; };
  const fallback = (name: string, color: string) => materials[name] ?? ownMaterial(new THREE.MeshStandardMaterial({ color, roughness: .97 }));
  const rock = fallback('rock', '#596367');
  const bark = materials.bark ?? materials.timber ?? ownMaterial(new THREE.MeshStandardMaterial({ color: '#433d35', roughness: 1 }));
  let seed = 184913;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const fract = (v: number) => v - Math.floor(v);
  const hash = (x: number, y: number, z: number) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
  const noise = (x: number, y: number, z: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const sx = fract(x), sy = fract(y), sz = fract(z);
    const u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy), w = sz * sz * (3 - 2 * sz);
    const mix = THREE.MathUtils.lerp;
    return mix(mix(mix(hash(ix, iy, iz), hash(ix + 1, iy, iz), u), mix(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), u), v), mix(mix(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), u), mix(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), u), v), w);
  };
  const fbm = (x: number, y: number, z: number) => noise(x, y, z) * .57 + noise(x * 2.13, y * 2.13, z * 2.13) * .28 + noise(x * 4.37, y * 4.37, z * 4.37) * .15;
  const staticParts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const queue = (g: THREE.BufferGeometry, m: THREE.Material) => { const parts = staticParts.get(m) ?? []; parts.push(g); staticParts.set(m, parts); };
  const object = new THREE.Object3D();
  const addMesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(ownGeometry(g), m); group.add(mesh); return mesh; };

  // Continuous, rounded strata; the silhouette is displaced at several scales.
  function cliff(cx: number, cz: number, rx: number, rz: number, top: number, bottom: number, phase: number, foundationTop = false) {
    const segments = 120, rows = 36; const p: number[] = [], uv: number[] = [], indices: number[] = [];
    for (let row = 0; row <= rows; row++) {
      const v = row / rows; const y = THREE.MathUtils.lerp(bottom, top, v);
      for (let col = 0; col <= segments; col++) {
        const angle = col / segments * Math.PI * 2;
        const radial = foundationTop ? 1 + Math.sin(angle * 3 + phase) * .02 + Math.sin(angle * 7 - phase) * .01 : .90 + Math.sin(angle * 3 + phase) * .09 + Math.sin(angle * 7 - phase) * .035;
        const ledge = .014 * Math.sin(v * 22 + phase) + .007 * Math.sin(v * 43);
        const n = fbm(Math.cos(angle) * 3.3 + phase, v * 6, Math.sin(angle) * 3.3) - .5;
        const taper = foundationTop ? .98 + .05 * Math.sin(v * Math.PI) : .92 + .14 * Math.sin(v * Math.PI) - .08 * v;
        const cosine = Math.cos(angle), sine = Math.sin(angle);
        // Rounded headland corners support complete building footprints while
        // leaving the central bridge gorge open.
        const dx = foundationTop ? Math.sign(cosine) * Math.abs(cosine) ** .55 : cosine;
        const dz = foundationTop ? Math.sign(sine) * Math.abs(sine) ** .55 : sine;
        const x = cx + dx * rx * (radial * taper + n * .095 + ledge);
        const z = cz + dz * rz * (radial * taper + n * .095 + ledge);
        const edge = row === rows ? (foundationTop ? .015 * Math.sin(angle * 7 + phase) : .6 * Math.sin(angle * 7 + phase) + .5 * Math.sin(angle * 11)) : Math.sin(angle * 4 + phase) * .7;
        p.push(x, y + edge, z); uv.push(angle * Math.max(rx, rz) / 6, y / 6);
        if (row < rows && col < segments) { const a = row * (segments + 1) + col, b = a + segments + 1; indices.push(a, b, a + 1, a + 1, b, b + 1); }
      }
    }
    // A displaced fan closes the upper ledge; no exposed hollow mountain tops.
    const center = p.length / 3; p.push(cx, foundationTop ? top : top - .18, cz); uv.push(0, 0);
    for (let col = 0; col < segments; col++) indices.push(center, rows * (segments + 1) + col + 1, rows * (segments + 1) + col);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(indices); g.computeVertexNormals(); queue(g, rock);
  }
  // Broad contiguous headlands meet the foundations just below y=0. Their
  // upper caps remain below the walking plane, including the side villages.
  cliff(0, -78, 52, 40, -.025, -61, 2.1, true);
  cliff(0, -43, 40, 20, -.025, -61, 4.6, true);
  cliff(0, 24, 40, 28, -.025, -59, 7.3, true);
  cliff(-49, -13, 21, 40, 6.5, -62, 1.1);
  cliff(51, -33, 22, 37, 2.5, -60, 5.7);
  cliff(-66, -90, 25, 38, 12, -60, 8.1);
  cliff(68, -92, 24, 38, 10, -60, 3.5);
  cliff(-60, 52, 33, 35, 8, -60, 10.7);
  cliff(60, 53, 33, 35, 6, -60, 4.3);

  const stoneGeometry = ownGeometry(new THREE.SphereGeometry(1, 16, 12));
  const stoneP = stoneGeometry.getAttribute('position');
  for (let i = 0; i < stoneP.count; i++) {
    const x = stoneP.getX(i), y = stoneP.getY(i), z = stoneP.getZ(i);
    const n = .88 + fbm(x * 2 + 20, y * 2 + 12, z * 2 + 8) * .24;
    stoneP.setXYZ(i, x * n, y * n, z * n);
  }
  stoneGeometry.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(stoneGeometry, rock, 105); rocks.name = 'Weathered gorge boulders';
  for (let i = 0; i < 105; i++) {
    const side = i % 2 ? -1 : 1; const z = -115 + random() * 175;
    object.position.set(side * (32 + random() * 24), -25 + random() * 25, z);
    object.scale.set(1.4 + random() * 4.6, .7 + random() * 2.6, 1.2 + random() * 3.2);
    object.rotation.set(random() * .45, random() * 6.28, random() * .3); object.updateMatrix(); rocks.setMatrixAt(i, object.matrix);
  }
  rocks.receiveShadow = true; group.add(rocks);

  // Layered hills recede into the same atmospheric palette as the scene fog.
  for (let layer = 0; layer < 3; layer++) {
    const radius = 170 + layer * 65; const p: number[] = [], idx: number[] = []; const count = 160;
    for (let i = 0; i <= count; i++) {
      const a = i / count * Math.PI * 2;
      const h = 7 + layer * 11 + Math.sin(a * 5 + layer) * 11 + Math.sin(a * 11 + .7) * 5 + Math.sin(a * 17) * 2;
      p.push(Math.cos(a) * radius, -65, Math.sin(a) * radius - 35, Math.cos(a) * radius, h, Math.sin(a) * radius - 35);
      if (i < count) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    addMesh(g, ownMaterial(new THREE.MeshBasicMaterial({ color: ['#243e49', '#304956', '#405365'][layer], side: THREE.DoubleSide })));
  }

  // An alpha-cut foliage atlas contains individually shaped leaves, not opaque blobs.
  const leafCanvas = document.createElement('canvas'); leafCanvas.width = leafCanvas.height = 128;
  const leafContext = leafCanvas.getContext('2d');
  if (leafContext) {
    for (let i = 0; i < 46; i++) {
      const x = 18 + random() * 92, y = 15 + random() * 95, a = random() * Math.PI;
      const r = 5 + random() * 11;
      leafContext.save(); leafContext.translate(x, y); leafContext.rotate(a);
      const shade = Math.floor(67 + random() * 49);
      leafContext.fillStyle = `rgb(${Math.floor(shade * .75)},${shade},${Math.floor(shade * .62)})`;
      leafContext.beginPath(); leafContext.moveTo(0, -r); leafContext.bezierCurveTo(r * .68, -r * .5, r * .68, r * .5, 0, r); leafContext.bezierCurveTo(-r * .68, r * .5, -r * .68, -r * .5, 0, -r); leafContext.fill();
      leafContext.strokeStyle = 'rgba(173,191,127,.3)'; leafContext.lineWidth = .65; leafContext.beginPath(); leafContext.moveTo(0, -r * .8); leafContext.lineTo(0, r * .8); leafContext.stroke(); leafContext.restore();
    }
  }
  const leafMap = new THREE.CanvasTexture(leafCanvas); leafMap.colorSpace = THREE.SRGBColorSpace; textures.add(leafMap);
  const leavesMaterial = ownMaterial(new THREE.MeshStandardMaterial({ map: leafMap, color: '#b3c9ad', alphaTest: .4, side: THREE.DoubleSide, roughness: 1, metalness: 0 }));
  const leaves = new THREE.InstancedMesh(ownGeometry(new THREE.PlaneGeometry(1, 1)), leavesMaterial, 1600);
  leaves.name = 'Leaf clusters and ivy';
  const branches = new THREE.InstancedMesh(ownGeometry(new THREE.CylinderGeometry(.5, 1, 1, 7)), bark, 144);
  const up = new THREE.Vector3(0, 1, 0); let leafIndex = 0, branchIndex = 0;
  function branch(a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    const delta = b.clone().sub(a); object.position.copy(a).add(b).multiplyScalar(.5); object.quaternion.setFromUnitVectors(up, delta.clone().normalize()); object.scale.set(radius, delta.length(), radius); object.updateMatrix(); branches.setMatrixAt(branchIndex++, object.matrix);
  }
  const treeSites = [
    [-27, 26, 0], [27, 28, 0], [-36, 11, 4], [37, -13, 2], [-42, -14, 6], [45, -40, 2],
    [-47, -54, 2], [49, -63, 4], [-63, -77, 10], [64, -84, 8], [-34, 49, 6], [35, 49, 4],
  ];
  for (const [x, z, y] of treeSites) {
    const height = 6.5 + random() * 5, radius = 3.4 + random() * 2;
    const base = new THREE.Vector3(x, y - .5, z), crown = new THREE.Vector3(x + .4, y + height * .75, z);
    branch(base, crown, .33 + random() * .18);
    for (let b = 0; b < 6; b++) {
      const angle = b / 6 * Math.PI * 2 + random() * .4;
      const end = new THREE.Vector3(x + Math.cos(angle) * radius * .7, y + height * (.7 + random() * .26), z + Math.sin(angle) * radius * .7);
      branch(new THREE.Vector3(x, y + height * .48, z), end, .11 + random() * .09);
    }
    for (let i = 0; i < 110; i++) {
      const theta = random() * Math.PI * 2, phi = Math.acos(2 * random() - 1), r = Math.cbrt(random());
      object.position.set(x + Math.cos(theta) * Math.sin(phi) * radius * r, y + height + Math.cos(phi) * radius * .66 * r, z + Math.sin(theta) * Math.sin(phi) * radius * r);
      object.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI); const s = 1.6 + random() * 1.6; object.scale.set(s, s, s); object.updateMatrix(); leaves.setMatrixAt(leafIndex++, object.matrix);
      leaves.setColorAt(leafIndex - 1, new THREE.Color().setHSL(.25 + random() * .035, .19 + random() * .12, .65 + random() * .2));
    }
  }
  // Ivy spills over the outside of the approach walls; it never masks the route.
  while (leafIndex < 1600) {
    const side = leafIndex % 2 ? -1 : 1, z = random() < .5 ? 13 + random() * 18 : -45 + random() * 13;
    object.position.set(side * (14.2 + random() * 1.2), -.5 - random() * 4, z); object.rotation.set(random() * .8, side * Math.PI / 2 + random() * .5, random() * 3);
    const s = .5 + random() * 1.1; object.scale.set(s, s, s); object.updateMatrix(); leaves.setMatrixAt(leafIndex++, object.matrix);
    leaves.setColorAt(leafIndex - 1, new THREE.Color('#abbc9f'));
  }
  branches.count = branchIndex; leaves.receiveShadow = true; branches.castShadow = true; group.add(leaves, branches);

  const glslNoise = `
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){v+=a*noise(p);p=r*p*2.03+17.;a*=.5;}return v;}
  `;
  const sky = ownMaterial(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 vWorld; void main(){vec4 world=modelMatrix*vec4(position,1.);vWorld=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}',
    fragmentShader: `${glslNoise}
      uniform float time; varying vec3 vWorld;
      float cloudDensity(vec2 p){
        vec2 warp=vec2(fbm(p*.46+vec2(19.,-7.)),fbm(p*.52+vec2(-3.,11.)));
        return fbm(p+warp*1.7)*.79+fbm(p*3.6+warp*.8)*.21;
      }
      void main(){
        vec3 d=normalize(vWorld-cameraPosition); float elevation=max(0.,d.y);
        vec3 color=mix(vec3(.075,.075,.16),vec3(.012,.026,.085),smoothstep(-.02,.82,d.y));
        float west=pow(max(0.,dot(normalize(vec3(-.65,.10,-1.)),d)),5.);
        float horizonGlow=exp(-pow((elevation-.085)*5.5,2.));
        color+=vec3(.16,.065,.08)*west*horizonGlow;
        vec2 p=d.xz/max(.20,d.y+.30)*2.15+vec2(time*.0016,0.);
        float density=cloudDensity(p);
        float cover=smoothstep(.405,.625,density);
        float nearLight=cloudDensity(p+vec2(-.10,-.07));
        float silver=clamp((density-nearLight)*14.+.22,0.,1.);
        float billow=fbm(p*7.2);
        vec3 shadow=vec3(.034,.046,.099);
        vec3 lit=mix(vec3(.18,.22,.35),vec3(.42,.235,.31),west*.8);
        vec3 cloud=mix(shadow,lit,silver*.75+billow*.15);
        float rim=pow(max(0.,1.-abs(density-.46)*15.),3.);
        cloud+=vec3(.16,.12,.19)*rim*west*.4;
        float altitudeMask=smoothstep(-.055,.10,d.y)*(1.-smoothstep(.72,1.,d.y));
        color=mix(color,cloud,cover*altitudeMask*.96);
        // Finer, high cirrus crosses behind the substantial lower cloud banks.
        vec2 cirrusP=d.xz/max(.35,d.y+.45)*4.;
        float cirrus=smoothstep(.57,.78,fbm(cirrusP*vec2(.6,2.7)+vec2(4.,time*.001)));
        color=mix(color,vec3(.14,.16,.28),cirrus*.21*(1.-cover)*smoothstep(.15,.5,d.y));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); animated.push(sky);
  const skyDome = addMesh(new THREE.SphereGeometry(460, 48, 24), sky); skyDome.renderOrder = -5;
  const starPositions: number[] = [];
  for (let i = 0; i < 280; i++) { const a = random() * Math.PI * 2, e = .27 + random() * 1.2; starPositions.push(Math.cos(a) * Math.cos(e) * 390, Math.sin(e) * 390, Math.sin(a) * Math.cos(e) * 390); }
  const starG = ownGeometry(new THREE.BufferGeometry()); starG.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  group.add(new THREE.Points(starG, ownMaterial(new THREE.PointsMaterial({ color: '#bdd0df', size: .29, sizeAttenuation: true, transparent: true, opacity: .4, depthWrite: false, fog: false }))));
  const moonMaterial = ownMaterial(new THREE.ShaderMaterial({
    fog: false, vertexShader: 'varying vec2 vUv;varying vec3 vN;void main(){vUv=uv;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${glslNoise} varying vec2 vUv; varying vec3 vN; void main(){float maria=fbm(vUv*19.);float shade=.42+.58*max(0.,dot(normalize(vN),normalize(vec3(-.3,.4,1.))));vec3 c=vec3(.66,.71,.74)*shade*(.73+maria*.27);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  const moon = addMesh(new THREE.SphereGeometry(4.2, 32, 20), moonMaterial); moon.position.set(-139, 109, -290);
  const halo = ownMaterial(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vUv;void main(){float d=length(vUv-.5)*2.;float a=exp(-d*d*12.)*.07;gl_FragColor=vec4(.5,.62,.75,a*(1.-smoothstep(.6,1.,d)));}' }));
  const moonHalo = addMesh(new THREE.PlaneGeometry(47, 47), halo); moonHalo.position.copy(moon.position); moonHalo.lookAt(0, 2, 20);

  const auroraMaterial = ownMaterial(new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { time: { value: 0 } },
    vertexShader: 'uniform float time;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.y+=sin(p.x*.026+time*.024)*5.+sin(p.x*.063)*2.;p.z+=sin(p.x*.021)*14.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `${glslNoise} uniform float time;varying vec2 vUv;
      void main(){
        float base=.22+sin(vUv.x*9.+time*.018)*.085+sin(vUv.x*22.)*.026;
        float above=vUv.y-base;
        float folds=.43+.57*noise(vec2(vUv.x*125.+sin(vUv.x*18.)*4.,time*.018));
        float rays=.35+.65*pow(.5+.5*sin(vUv.x*610.+sin(vUv.x*47.)*12.),2.);
        float height=.23+noise(vec2(vUv.x*13.,2.))* .24;
        float curtain=smoothstep(-.055,.055,above)*exp(-max(0.,above)*6.7)*(1.-smoothstep(height*.6,height,above));
        float baseGlow=exp(-pow(above*14.,2.))*.025;
        float sides=smoothstep(0.,.17,vUv.x)*(1.-smoothstep(.8,1.,vUv.x));
        vec3 c=mix(vec3(.09,.47,.29),vec3(.29,.12,.46),smoothstep(.035,.35,above));
        float a=(curtain*(.11+folds*.15)*rays+baseGlow)*sides;
        gl_FragColor=vec4(c,a);
      }`,
  })); animated.push(auroraMaterial);
  const aurora = addMesh(new THREE.PlaneGeometry(420, 110, 96, 16), auroraMaterial); aurora.position.set(-20, 162, -280); aurora.rotation.z = -.11;
  const aurora2 = new THREE.Mesh(aurora.geometry, auroraMaterial); aurora2.position.set(40, 195, -330); aurora2.rotation.z = .18; aurora2.scale.set(.84, .8, 1); group.add(aurora2);

  const waterMaterial = ownMaterial(new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 vWorld;void main(){vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${glslNoise} uniform float time; varying vec3 vWorld;
      float waves(vec2 p){return sin(p.x*.8+p.y*.4+time*.54)*.38+sin(p.x*1.8-p.y*.7-time*.31)*.13+fbm(p*1.5+vec2(time*.05))* .23;}
      void main(){vec2 p=vWorld.xz;float e=.13;vec3 n=normalize(vec3((waves(p-vec2(e,0))-waves(p+vec2(e,0)))*.27,1.,(waves(p-vec2(0,e))-waves(p+vec2(0,e)))*.27));vec3 view=normalize(cameraPosition-vWorld);float fresnel=.06+.94*pow(1.-max(0.,dot(n,view)),4.);vec3 reflected=reflect(-view,n);vec3 sky=mix(vec3(.22,.28,.32),vec3(.04,.10,.16),smoothstep(0.,.8,reflected.y));float glint=pow(max(0.,dot(reflected,normalize(vec3(-.4,.65,-.7)))),120.);vec3 water=vec3(.025,.095,.105)+noise(p*.3)*vec3(.01,.025,.026);vec3 c=mix(water,sky,fresnel*.8)+vec3(.58,.67,.72)*glint*.45;float ripple=pow(max(0.,sin(p.x*2.+p.y*1.1+time*.8)),19.)*.008;c+=ripple;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  })); animated.push(waterMaterial);
  const water = addMesh(new THREE.PlaneGeometry(360, 390, 1, 1), waterMaterial); water.rotation.x = -Math.PI / 2; water.position.set(0, -28.4, -15);

  const fallsMaterial = ownMaterial(new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: 'uniform float time;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.z+=sin(uv.y*15.-time*1.3+uv.x*8.)*.09*(1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `${glslNoise} uniform float time;varying vec2 vUv;void main(){float strands=noise(vec2(vUv.x*31.,vUv.y*2.+time*1.1));float streaks=fbm(vec2(vUv.x*19.,vUv.y*3.+time*.7));float edge=pow(max(0.,sin(vUv.x*3.14159)),.7);float veil=smoothstep(.12,.77,streaks*.75+strands*.45);float alpha=edge*(.12+veil*.42)*smoothstep(0.,.09,vUv.y)*(1.-smoothstep(.94,1.,vUv.y));vec3 c=mix(vec3(.30,.44,.49),vec3(.65,.76,.78),strands*.65+streaks*.35);gl_FragColor=vec4(c,alpha);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  })); animated.push(fallsMaterial);
  const fallPositions = [[-31, -17, 6.5, .8, 2.7], [32, -41, 2.5, -.65, 3.4], [-42, -77, 7, .65, 2.2]];
  for (const [x, z, top, angle, width] of fallPositions) {
    const height = top + 28; const fall = addMesh(new THREE.PlaneGeometry(width, height, 8, 40), fallsMaterial); fall.position.set(x, top - height / 2, z); fall.rotation.y = angle;
  }
  const mistMaterial = ownMaterial(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, tint: { value: new THREE.Color('#8ea6ae') } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${glslNoise} uniform float time;uniform vec3 tint;varying vec2 vUv;void main(){vec2 q=(vUv-.5)*2.;float shape=exp(-dot(q*vec2(1.,1.6),q*vec2(1.,1.6))*3.);float vapor=fbm(vUv*4.3+vec2(time*.011,-time*.006));float a=shape*smoothstep(.24,.76,vapor)*.18;gl_FragColor=vec4(tint,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  })); animated.push(mistMaterial);
  const mistLocations = [[-13,-20,-8,66,19], [17,-22,-38,75,18], [-20,-15,-68,68,20], [0,-18,44,85,19], [-50,-3,-94,60,16], [56,-10,-58,66,17]];
  for (const [x, y, z, width, height] of mistLocations) { const mist = addMesh(new THREE.PlaneGeometry(width, height), mistMaterial); mist.position.set(x,y,z); billboards.push(mist); }
  // Fine spray is an airy radial volume at the foot of each fall.
  for (const [x,z] of fallPositions) { const spray = addMesh(new THREE.PlaneGeometry(13,9), mistMaterial); spray.position.set(x,-26,z); billboards.push(spray); }

  for (const [material, parts] of staticParts) {
    const normalized = parts.map((g) => g.index ? g.toNonIndexed() : g);
    const count = normalized.reduce((sum,g) => sum + g.getAttribute('position').count,0);
    const p = new Float32Array(count*3), n = new Float32Array(count*3), uv = new Float32Array(count*2); let offset=0;
    for (const g of normalized) { p.set(g.getAttribute('position').array,offset*3);n.set(g.getAttribute('normal').array,offset*3);uv.set(g.getAttribute('uv').array,offset*2);offset+=g.getAttribute('position').count; }
    const merged=new THREE.BufferGeometry();merged.setAttribute('position',new THREE.BufferAttribute(p,3));merged.setAttribute('normal',new THREE.BufferAttribute(n,3));merged.setAttribute('uv',new THREE.BufferAttribute(uv,2));merged.computeBoundingSphere();
    const mesh=addMesh(merged,material);mesh.receiveShadow=true;mesh.name='Continuous weathered cliff strata';
    for(const g of new Set([...parts,...normalized]))g.dispose();
  }
  staticParts.clear();
  return {
    group,
    update(elapsed: number, camera: THREE.Camera) {
      for (const material of animated) material.uniforms.time.value = elapsed;
      for (const mist of billboards) mist.quaternion.copy(camera.quaternion);
    },
    dispose() {
      rocks.dispose(); leaves.dispose(); branches.dispose();
      geometries.forEach(g=>g.dispose()); ownedMaterials.forEach(m=>m.dispose()); textures.forEach(t=>t.dispose());
      group.clear(); geometries.clear(); ownedMaterials.clear(); textures.clear();
    },
  };
}
