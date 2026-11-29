import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WalkRect } from './first-person-navigation';
import { createBarkTextures, createLeafTexture } from './city-nature.ts';
import { createCityWater } from './city-water.ts';

export interface CityLayout {
  spawn: { x: number; z: number; yaw: number; pitch?: number };
  walkable: WalkRect[];
  landmarks: Array<{ id: string; name: string; note: string; x: number; z: number }>;
  sky: string; fog: string; light: string; ambient?: number;
  weather?: 'rain' | 'snow' | 'fireflies' | 'dust' | 'none';
  indoor?: boolean; water?: boolean;
  heightAt?: (x: number, z: number) => number;
}

/** Shared construction tools, not a shared town plan. City modules own their
 * compositions; the kit batches authored geometry and owns every added resource. */
export class CityKit {
  readonly group = new THREE.Group();
  readonly materials: Record<string, THREE.MeshStandardMaterial>;
  private parts = new Map<string, THREE.BufferGeometry[]>();
  private ownedMaterials = new Set<THREE.Material>();
  private ownedTextures = new Set<THREE.Texture>();
  private bark?: ReturnType<typeof createBarkTextures>;
  private animations: Array<(elapsed: number) => void> = [];
  private ownedObjects: Array<() => void> = [];
  private disposed = false;
  private lights = 0;
  constructor(base: Record<string, THREE.MeshStandardMaterial>) {
    this.materials = { ...base, iron: base.dark };
  }
  material(name: string, base: string, color: string, props: THREE.MeshStandardMaterialParameters = {}) {
    const material = (this.materials[base] ?? this.materials.stone).clone();
    material.color.set(color); material.setValues(props); material.name = name;
    if (/bark|root/.test(name) && base === 'timber') {
      this.bark ??= createBarkTextures();
      Object.values(this.bark).forEach(texture => this.ownedTextures.add(texture));
      material.map=this.bark.map; material.normalMap=this.bark.normalMap;
      material.aoMap=null; material.roughnessMap=null;
      material.normalScale.set(.8,.8); material.userData.tileMeters=2.6;
    }
    this.materials[name] = material; this.ownedMaterials.add(material);
    return material;
  }
  /** The input geometry is consumed. Never retain/reuse it after calling add. */
  add(geometry: THREE.BufferGeometry, mat: string, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rotation = new THREE.Euler(), projectUV = true) {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x,y,z), new THREE.Quaternion().setFromEuler(rotation), new THREE.Vector3(sx,sy,sz));
    let shape = geometry.index ? geometry.toNonIndexed() : geometry;
    if (shape !== geometry) geometry.dispose();
    shape.applyMatrix4(matrix);
    if (!shape.getAttribute('normal')) shape.computeVertexNormals();
    const p = shape.getAttribute('position'), n = shape.getAttribute('normal');
    const uv = new THREE.Float32BufferAttribute(new Float32Array(p.count*2),2);
    const footprint = Number(this.materials[mat]?.userData.tileMeters) || 2;
    for(let i=0;i<p.count;i++) {
      const nx=Math.abs(n.getX(i)), ny=Math.abs(n.getY(i)), nz=Math.abs(n.getZ(i));
      uv.setXY(i, (ny>nx && ny>nz ? p.getX(i) : nx>nz ? p.getZ(i) : p.getX(i))/footprint, (ny>nx && ny>nz ? p.getZ(i) : p.getY(i))/footprint);
    }
    if (projectUV || !shape.getAttribute('uv')) shape.setAttribute('uv',uv);
    for(const key of Object.keys(shape.attributes)) if(!['position','normal','uv'].includes(key)) shape.deleteAttribute(key);
    shape.clearGroups();
    const list=this.parts.get(mat) ?? []; list.push(shape); this.parts.set(mat,list);
  }
  box(mat:string,x:number,y:number,z:number,w:number,h:number,d:number,ry=0,rz=0) {
    this.add(new THREE.BoxGeometry(w,h,d),mat,x,y,z,1,1,1,new THREE.Euler(0,ry,rz));
  }
  cylinder(mat:string,x:number,y:number,z:number,r:number,h:number,topRadius=r) {
    this.add(new THREE.CylinderGeometry(topRadius,r,h,24),mat,x,y,z);
  }
  cone(mat:string,x:number,y:number,z:number,r:number,h:number) { this.add(new THREE.ConeGeometry(r,h,24),mat,x,y,z); }
  sphere(mat:string,x:number,y:number,z:number,rx:number,ry=rx,rz=rx) {
    if ((mat==='foliage'||mat==='leafLight') && rx>.4) {
      const key='leaf-sprays';
      if(!this.materials[key]) {
        const texture=createLeafTexture();this.ownedTextures.add(texture);
        this.material(key,'foliage','#c8d2ac',{map:texture,alphaTest:.45,side:THREE.DoubleSide,roughness:.92});
      }
      for(let i=0;i<54;i++) {
        const a=i*2.39996,yy=1-2*(i+.5)/54,r=Math.sqrt(1-yy*yy),scale=.38+(i%5)*.035;
        this.add(new THREE.PlaneGeometry(rx*scale*2,Math.max(ry,rx*.6)*scale*1.8),key,
          x+Math.cos(a)*r*rx*.8,y+yy*ry*.8,z+Math.sin(a)*r*rz*.8,1,1,1,
          new THREE.Euler(Math.sin(a)*.8,a,Math.cos(a)*.45),false);
      }
      return;
    }
    this.add(new THREE.SphereGeometry(1,20,14),mat,x,y,z,rx,ry,rz);
  }
  beam(mat:string,a:[number,number,number],b:[number,number,number],w:number,d=w) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),direction=end.clone().sub(start);
    const center=start.add(end).multiplyScalar(.5);
    this.add(new THREE.BoxGeometry(w,direction.length(),d),mat,center.x,center.y,center.z,1,1,1,new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize())));
  }
  private point(x:number,y:number,z:number,ry:number,lx:number,ly:number,lz:number) {
    return new THREE.Vector3(lx,ly,lz).applyAxisAngle(new THREE.Vector3(0,1,0),ry).add(new THREE.Vector3(x,y,z));
  }
  arch(mat:string,x:number,y:number,z:number,w:number,h:number,d=.5,ry=0) {
    const r=w/2, spring=Math.max(.1,h-r), width=Math.max(.16,w*.07);
    for(const side of [-1,1]) {
      const p=this.point(x,y,z,ry,side*(r+width/2),spring/2,0);
      this.box(mat,p.x,p.y,p.z,width,spring,d,ry);
      const foot=this.point(x,y,z,ry,side*(r+width/2),.14,0);
      this.box(mat,foot.x,foot.y,foot.z,width*1.5,.28,d*1.35,ry);
    }
    const shape=new THREE.Shape(); shape.absarc(0,spring,r+width,0,Math.PI,false); shape.lineTo(-r,spring); shape.absarc(0,spring,r,Math.PI,0,true); shape.closePath();
    const arch=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:1,curveSegments:20}); arch.translate(0,0,-d/2);
    this.add(arch,mat,x,y,z,1,1,1,new THREE.Euler(0,ry,0));
  }
  private archFace(w:number,h:number) {
    const r=w/2,spring=Math.max(.1,h-r),s=new THREE.Shape(); s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,spring);s.absarc(0,spring,r,0,Math.PI,false);s.closePath();return new THREE.ShapeGeometry(s,20);
  }
  window(x:number,y:number,z:number,w:number,h:number,ry=0,warm=true) {
    const at=(lx:number,ly:number,lz:number)=>this.point(x,y,z,ry,lx,ly,lz);
    this.add(this.archFace(w+.16,h+.1),'darkStone',x,y-.04,z,1,1,1,new THREE.Euler(0,ry,0));
    let p=at(0,.08,.025);this.add(this.archFace(w-.12,h-.16),warm?'windowDim':'window',p.x,p.y,p.z,1,1,1,new THREE.Euler(0,ry,0));
    this.arch('trim',x,y,z,w,h,.18,ry);
    p=at(0,-.04,.12);this.box('trim',p.x,p.y,p.z,w+.5,.16,.42,ry);
    p=at(0,h*.44,.06);this.box('timber',p.x,p.y,p.z,.045,h*.87,.05,ry);
    for(let ly=.4;ly<h-w/2;ly+=.45) {p=at(0,ly,.065);this.box('brass',p.x,p.y,p.z,w-.14,.027,.04,ry);}
  }
  door(x:number,y:number,z:number,w:number,h:number,ry=0) {
    this.add(this.archFace(w,h),'timber',x,y,z,1,1,1,new THREE.Euler(0,ry,0));
    this.arch('trim',x,y,z,w,h,.3,ry);
    const at=(lx:number,ly:number,lz:number)=>this.point(x,y,z,ry,lx,ly,lz);
    for(let lx=-w/2+.1;lx<w/2;lx+=.21) {const height=h-w/2+Math.sqrt(Math.max(0,(w/2)**2-lx**2));const p=at(lx,height/2,.02);this.box('dark',p.x,p.y,p.z,.014,height-.04,.02,ry);}
    for(const ly of [.4,h*.65]) {const p=at(0,ly,.04);this.box('iron',p.x,p.y,p.z,w*.88,.07,.06,ry);}
    const p=at(w*.24,1,.09);this.add(new THREE.TorusGeometry(.09,.025,6,16),'brass',p.x,p.y,p.z,1,1,1,new THREE.Euler(0,ry,0));
  }
  roof(mat:string,x:number,y:number,z:number,w:number,h:number,d:number,ry=0) {
    const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(0,h);s.lineTo(w/2,0);s.closePath();
    const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);this.add(g,mat,x,y,z,1,1,1,new THREE.Euler(0,ry,0));
    for(const sign of [-1,1]){const a=this.point(x,y,z,ry,sign*w/2,0,d/2+.03),b=this.point(x,y,z,ry,0,h,d/2+.03);this.beam('timber',a.toArray() as [number,number,number],b.toArray() as [number,number,number],.12);}
  }
  house(x:number,z:number,w:number,d:number,h:number,{wall='plaster',roof='slate',yaw=0,y=0}:{wall?:string;roof?:string;yaw?:number;y?:number}={}) {
    this.box(wall,x,y+h/2,z,w,h,d,yaw); this.roof(roof,x,y+h,z,w+.7,w*.45,d+.7,yaw);
    for(const lx of [-w*.28,w*.28]) {const p=this.point(x,y,z,yaw,lx,h*.53,d/2+.02);this.window(p.x,p.y,p.z,.75,1.6,yaw,false);}
    const p=this.point(x,y,z,yaw,0,0,d/2+.03);this.door(p.x,p.y,p.z,1.4,2.5,yaw);
  }
  rail(x1:number,z1:number,x2:number,z2:number,y=0,mat='iron') {
    const count=Math.max(1,Math.ceil(Math.hypot(x2-x1,z2-z1)/1.4));
    for(let i=0;i<=count;i++) {const t=i/count,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;this.cylinder(mat,x,y+.55,z,.055,1.1);this.sphere(mat,x,y+1.12,z,.08);}
    for(const h of [.45,1.06])this.beam(mat,[x1,y+h,z1],[x2,y+h,z2],.07);
  }
  lantern(x:number,y:number,z:number,color='#ffbc77') {
    const name=`lamp-${color}`; if(!this.materials[name])this.material(name,'windowDim',color,{emissive:new THREE.Color(color),emissiveIntensity:2.1});
    this.box(name,x,y,z,.25,.4,.25);
    for(const dx of [-.16,.16])for(const dz of [-.16,.16])this.box('brass',x+dx,y,z+dz,.035,.52,.035);
    this.box('brass',x,y-.28,z,.42,.06,.42);this.cone('brass',x,y+.36,z,.34,.25);this.sphere('gold',x,y+.51,z,.055);
    if(this.lights++<5){const light=new THREE.PointLight(color,14,11,2);light.position.set(x,y,z);this.group.add(light);}
  }
  tree(x:number,z:number,height:number,kind:'pine'|'broad'='broad') {
    this.cylinder('timber',x,height*.38,z,height*.026,height*.76,height*.012);
    if(kind==='pine') {for(let i=0;i<5;i++)this.cone(i%2?'leafLight':'foliage',x,height*(.43+i*.12),z,height*(.22-i*.033),height*.35);return;}
    for(let i=0;i<7;i++){const a=i*2.39996,r=height*.18,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,py=height*(.65+(i%3)*.11);this.beam('timber',[x,height*.45,z],[px,py,pz],height*.025);this.sphere(i%3?'foliage':'leafLight',px,py,pz,height*.22,height*.13,height*.2);}
  }
  water(x:number,y:number,z:number,w:number,d:number,color='#295163') {
    const water=createCityWater(x,y,z,w,d,color);this.group.add(water.mesh);
    this.animate(water.update);this.ownedObjects.push(water.dispose);
  }
  animate(fn:(elapsed:number)=>void){this.animations.push(fn);}
  finish() {
    for(const [key,parts] of this.parts){const merged=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());if(!merged)throw new Error(`Could not batch ${key}`);merged.computeBoundingSphere();const mat=this.materials[key]??this.materials.stone;const mesh=new THREE.Mesh(merged,mat);mesh.name=key;mesh.castShadow=!mat.transparent && mat.emissive.getHex()===0;mesh.receiveShadow=true;this.group.add(mesh);}
    this.parts.clear();return this.group;
  }
  update(elapsed:number){this.animations.forEach(fn=>fn(elapsed));}
  dispose(){if(this.disposed)return;this.disposed=true;this.parts.forEach(parts=>parts.forEach(g=>g.dispose()));this.parts.clear();this.ownedObjects.forEach(dispose=>dispose());this.ownedObjects=[];this.group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});this.ownedMaterials.forEach(m=>m.dispose());this.ownedMaterials.clear();this.ownedTextures.forEach(t=>t.dispose());this.ownedTextures.clear();this.animations=[];this.group.clear();}
}
