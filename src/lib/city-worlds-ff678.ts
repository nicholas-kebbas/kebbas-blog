import * as THREE from 'three';
import type { CityKit, CityLayout } from './city-kit';

/** Original, deliberately small first-person interpretations of original-game
 * screens. These are not recovered maps or imported game assets. Sources and
 * version boundaries: docs/jrpg-atlas/ff678.md. */
type Point = [number, number, number];
type Rect = CityLayout['walkable'][number];
const tau = Math.PI * 2;

function floor(k: CityKit, mat: string, r: Rect) {
  k.box(mat, (r.minX+r.maxX)/2, -.2, (r.minZ+r.maxZ)/2, r.maxX-r.minX, .4, r.maxZ-r.minZ);
}
function tube(k: CityKit, mat: string, points: Point[], r: number, segments=18) {
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),segments,r,6,false),mat,0,0,0);
}
function ring(k: CityKit, mat: string, x:number,y:number,z:number,r:number,thickness:number,rx=0,ry=0) {
  k.add(new THREE.TorusGeometry(r,thickness,6,28),mat,x,y,z,1,1,1,new THREE.Euler(rx,ry,0));
}
function local(x:number,z:number,yaw:number,p:Point):Point {
  return [x+Math.cos(yaw)*p[0]+Math.sin(yaw)*p[2],p[1],z-Math.sin(yaw)*p[0]+Math.cos(yaw)*p[2]];
}
function barrel(k: CityKit, x:number,z:number,mat='timber',y=0) {
  k.cylinder(mat,x,y+.45,z,.4,.9,.36);
  for(const yy of [.12,.7]) ring(k,'iron',x,y+yy,z,.4,.035,Math.PI/2);
  k.cylinder(mat,x,y+.91,z,.36,.035);
}
function pole(k: CityKit, x:number,z:number,color:string,h=3.4) {
  k.cylinder('darkStone',x,.12,z,.24,.24);
  k.cylinder('iron',x,h/2,z,.06,h,.045);
  k.lantern(x,h,z,color);
}
function shutterWindow(k: CityKit,x:number,z:number,yaw:number,lx:number,y:number,front:number,wall:string,glass:string,w=1.1,h=1.4) {
  const p=(a:number,b:number,c:number)=>local(x,z,yaw,[a,b,c]);
  k.box('timber',...p(lx,y,front),w+.18,h+.2,.12,yaw);
  k.box(glass,...p(lx,y,front+.08),w,h,.035,yaw);
  for(const dx of [-w*.27,0,w*.27]) k.box(wall,...p(lx+dx,y,front+.12),.035,h,.035,yaw);
  for(const yy of [-h*.28,h*.28])k.box(wall,...p(lx,y+yy,front+.12),w,.04,.04,yaw);
}
function cliff(k:CityKit,x:number,z:number,w:number,h:number,d:number,mat:string,seed:number) {
  const g=new THREE.IcosahedronGeometry(1,2),p=g.getAttribute('position');
  for(let i=0;i<p.count;i++) {const yy=p.getY(i);p.setY(i,yy+(Math.sin(p.getX(i)*6+seed)+Math.cos(p.getZ(i)*5))* .06);}
  g.computeVertexNormals();k.add(g,mat,x,h*.45-1,z,w,h,d,new THREE.Euler(0,seed,0));
}

function narsheHouse(k:CityKit,x:number,z:number,yaw:number,w=6,d=5,h=5) {
  const p=(a:number,b:number,c:number)=>local(x,z,yaw,[a,b,c]);
  k.box('narshe-wall',x,h/2,z,w,h,d,yaw);
  k.box('narshe-stone',...p(0,.48,0),w+.1,.96,d+.1,yaw);
  for(const yy of [1.1,3,h-.15])k.box('narshe-wood',...p(0,yy,d/2+.025),w+.12,.16,.16,yaw);
  for(let xx=-w/2+.2;xx<w/2;xx+=1.25)k.box('narshe-wood',...p(xx,h/2,d/2+.07),.14,h,.13,yaw);
  for(const xx of [-w*.29,w*.29]) {
    shutterWindow(k,x,z,yaw,xx,3.85,d/2+.13,'narshe-wood','narshe-window',1.2,1.25);
    shutterWindow(k,x,z,yaw,xx,1.9,d/2+.13,'narshe-wood','narshe-window',1.05,1.05);
  }
  k.box('dark',...p(0,1.05,d/2+.11),1.15,2.1,.08,yaw);
  for(const xx of [-.63,.63])k.box('narshe-wood',...p(xx,1.2,d/2+.18),.12,2.4,.16,yaw);
  k.roof('narshe-roof',x,h,z,w+.9,w*.48,d+.9,yaw);
  // Thin irregular snow accumulation leaves the original blue tiled pitch visible.
  for(const side of [-1,1])for(let n=0;n<5;n++) {
    const xx=side*(w*.18+n*.055),yy=h+w*.48-Math.abs(xx)*.96;
    k.box('narshe-snow',...p(xx,yy+.1,-d*.3+n*d*.14),w*.16,.1,d*.27,yaw,side*.72);
  }
  k.box('narshe-snow',...p(0,h+w*.48+.09,0),.22,.18,d+.65,yaw);
  const ch=p(w*.29,h+2.1,-d*.18);
  k.box('narshe-stone',...ch,.7,2.5,.7,yaw);
  k.box('narshe-snow',ch[0],ch[1]+1.3,ch[2],.9,.16,.9,yaw);
  // Close-range joinery: recessed planks, iron straps and snow-loaded sills.
  for(let n=-2;n<=2;n++)k.box('narshe-wood',...p(n*.21,1.04,d/2+.16),.19,2.05,.055,yaw);
  for(const yy of [.48,1.56]) {
    k.box('iron',...p(0,yy,d/2+.22),1.05,.08,.035,yaw);
    for(const xx of [-.41,.41])k.box('narshe-brass',...p(xx,yy,d/2+.245),.055,.055,.025,yaw);
  }
  k.box('narshe-brass',...p(.32,1.03,d/2+.25),.08,.24,.07,yaw);
  for(const xx of [-w*.29,w*.29])for(const yy of [1.3,3.15]) {
    k.box('narshe-wood',...p(xx,yy,d/2+.2),1.4,.13,.42,yaw);
    k.box('narshe-snow',...p(xx,yy+.09,d/2+.2),1.3,.07,.36,yaw);
  }
  for(const xx of [-w/2+.15,w/2-.15]) {
    const a=p(xx,h+.03,d/2+.2),b=p(xx+(xx<0?.65:-.65),h-.75,d/2+.2);
    k.beam('narshe-wood',a,b,.12);
  }
  // Icicles hang beyond the eaves; they never enter the avenue's headroom.
  for(let n=0;n<9;n++) {
    const xx=-w*.48+n*w*.12,yy=h+w*.48-Math.abs(xx)*.96;
    k.add(new THREE.ConeGeometry(.055,.24+(n%3)*.11,5),'narshe-snow',...p(xx,yy-.15,d/2+.48),1,1,1,new THREE.Euler(Math.PI,yaw,0));
  }
  for(let yy=0;yy<3;yy++)k.box('narshe-wood',...p(w*.44,1.2+yy*.35,d/2+.19),.35,.05,.05,yaw);
}

function narshe(k:CityKit):CityLayout {
  k.material('narshe-wall','plaster','#7a7369',{roughness:.95});
  k.material('narshe-stone','stone','#586c70',{roughness:.95});
  k.material('narshe-rock','narshe-rock','#7b8c92',{roughness:.98});
  k.material('narshe-wood','timber','#765b3c',{roughness:.92});
  k.material('narshe-roof','slate','#496c79',{roughness:.88});
  k.material('narshe-snow','plaster','#e8f2f4',{roughness:1,emissive:new THREE.Color('#b8d0df'),emissiveIntensity:.045});
  k.material('narshe-road','paving','#777f7d',{roughness:.99});
  k.material('narshe-brass','brass','#a58a49',{metalness:.7,roughness:.55});
  k.material('narshe-window','windowDim','#edcb88',{emissive:new THREE.Color('#d8a658'),emissiveIntensity:.55});
  const walkable=[{minX:-3.3,maxX:3.3,minZ:-22,maxZ:20},{minX:-8.7,maxX:8.7,minZ:-7,maxZ:2}];
  k.box('narshe-stone',0,-2.1,0,48,3.7,62);
  for(const r of walkable)floor(k,'narshe-road',r);
  // The stone avenue cuts between packed snow banks; props stay outside its union.
  for(const side of [-1,1]) {
    for(const [z,len] of [[11.5,17],[-15,14]]) {
      k.box('narshe-stone',side*3.65,.13,z,.65,.26,len);
      k.box('narshe-snow',side*4.05,.2,z,.5,.38,len);
      k.box('narshe-snow',side*10.9,.01,z,13.2,.1,len);
    }
    narsheHouse(k,side*7.7,11.8,side<0?Math.PI/2:-Math.PI/2,7,6,5.3);
    narsheHouse(k,side*8,-15.3,side<0?Math.PI/2:-Math.PI/2,6.8,6.4,5.7);
    for(let n=0;n<5;n++) {
      const z=18-n*10;
      cliff(k,side*(17+(n%2)*2),z,6,11+(n%3)*2,6,'narshe-rock',n*.8+side);
    }
    pole(k,side*3.9,5,'#eccf8a',3.7);
    pole(k,side*4,-20.8,'#eccf8a',3.7);
  }
  // Elevated wooden escape crossing, visible above the main street, not a false route.
  k.box('narshe-wood',0,5.65,-9.6,21,.42,2.2);
  for(let x=-10;x<=10;x+=.55)k.box('narshe-wood',x,5.9,-9.6,.48,.11,2.32);
  for(const z of [-10.65,-8.55]) {
    k.beam('narshe-wood',[-10,6.85,z],[10,6.85,z],.15);
    for(let x=-10;x<=10;x+=1)k.box('narshe-wood',x,6.35,z,.12,1.4,.12);
    k.beam('narshe-wood',[-9,2,z],[-2.9,5.65,z],.25);
    k.beam('narshe-wood',[9,2,z],[2.9,5.65,z],.25);
  }
  // Snowbound mine portal and visibly closed grille at the end of the avenue.
  // Split cliff shoulders leave the portal visible; a single boulder here
  // would fill the apparent entrance from eye height.
  cliff(k,-8.9,-28.5,5.3,13,6,'narshe-rock',.8);
  cliff(k,8.9,-28.5,5.3,13,6,'narshe-rock',1.9);
  cliff(k,0,-38,11,17,5,'narshe-rock',.4);
  k.box('narshe-stone',0,8.7,-24.3,10,5.6,1.2);
  k.box('narshe-snow',0,11.55,-24.3,10.3,.22,1.6);
  k.box('dark',0,2.7,-24,4.8,5.4,.22);
  k.arch('narshe-stone',0,0,-23.8,4.9,5.6,.8);
  for(let x=-2;x<=2;x+=.4)k.box('iron',x,2.1,-23.55,.08,4.2,.1);
  k.box('narshe-snow',0,5.75,-23.8,5.8,.23,1.3);
  // Brass wheel/piston unit is inspired by the actual exterior machinery sprites.
  k.box('narshe-stone',-11,.275,-2.8,3.2,1.05,5.8);
  ring(k,'narshe-brass',-11,2.15,-1.2,1.27,.13);
  ring(k,'narshe-brass',-11,2.15,-1.17,.76,.08);
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    k.beam('narshe-brass',[-11,2.15,-1.15],[-11+Math.cos(a)*1.15,2.15+Math.sin(a)*1.15,-1.15],.085);
    k.box('narshe-brass',-11+Math.cos(a)*1.38,2.15+Math.sin(a)*1.38,-1.2,.23,.24,.28,0,a);
  }
  k.cylinder('narshe-brass',-10.2,1.05,-4.5,.58,1.65);
  tube(k,'narshe-brass',[[-10.2,1.8,-4.5],[-10.2,2.4,-3.8],[-11,2.4,-3],[-11,2.2,-1.2]],.17);
  // Face grate at street level is a flush inlay rather than a movement obstacle.
  for(let z=-21;z<20;z+=1.15)for(let x=-.7;x<=.7;x+=.23)k.box('iron',x,.012,z,.09,.025,.64);
  for(const p of [[9.7,-2],[9.7,0],[-10,.7]])barrel(k,p[0],p[1],'narshe-wood');
  // Machinery has readable bearing blocks, pressure fittings and a guarded
  // drive shaft. These are original mechanical details, not a new mine route.
  for(const z of [-4.8,-3.2]) {
    k.box('iron',-11.8,.78,z,.55,.8,.6);
    k.box('narshe-brass',-11.8,1.2,z,.76,.12,.72);
    for(const dx of [-.25,.25])k.cylinder('iron',-11.8+dx,1.31,z,.055,.12);
  }
  tube(k,'narshe-brass',[[-11.8,1.25,-4.8],[-11.8,1.25,-3],[-11,1.5,-2.1]],.14);
  ring(k,'iron',-10.2,1.24,-4.5,.62,.06,Math.PI/2);
  ring(k,'narshe-brass',-10.2,2.02,-4.5,.39,.07,Math.PI/2);
  k.cylinder('narshe-brass',-10.2,2.2,-4.5,.09,.38);
  for(const y of [1.2,3.35])k.box('iron',0,y,-23.49,4.4,.13,.1);
  for(const side of [-1,1])for(let n=0;n<5;n++) {
    const z=6.7+n*2.5,x=side*4.05;
    k.box('narshe-wood',x,.53,z,.15,.75,.15);
    k.box('narshe-snow',x,.94,z,.23,.09,.22);
    if(n<4)k.beam('narshe-wood',[x,.65,z],[x,.65,z+2.5],.1);
  }
  // Axle and ore-bin silhouette beside the square, outside its walkable union.
  k.box('narshe-stone',10.3,-.1,-5.2,2.5,.3,3.3);
  k.box('iron',10.3,.55,-5.2,1.65,.18,2.3);
  k.box('narshe-wood',10.3,1.08,-5.2,1.55,.95,2.1);
  for(const side of [-1,1])for(const dz of [-.72,.72]) {
    ring(k,'iron',10.3+side*.84,.42,-5.2+dz,.3,.065,0,Math.PI/2);
    k.box('iron',10.3+side*.8,1.08,-5.2+dz,.05,1,.11);
  }
  for(let n=0;n<7;n++)k.add(new THREE.IcosahedronGeometry(.3,0),'narshe-rock',9.85+(n%3)*.43,1.59+(n%2)*.12,-5.75+Math.floor(n/3)*.52,1,.7,1);
  // A warm workshop closes the side square, its floor footprint outside navigation.
  narsheHouse(k,0,26,Math.PI,10,7,6);
  return {spawn:{x:0,z:19.1,yaw:0,pitch:.22},walkable,sky:'#7e9ca8',fog:'#cedce3',light:'#dce8eb',ambient:1.15,weather:'none',landmarks:[
    {id:'crossing',name:'Overhead crossing',note:'A timber bridge spans the avenue between steep blue roofs.',x:0,z:-6},
    {id:'machinery',name:'Brass wheel',note:'Exposed gearing and a piston sit beside snow-dusted stonework.',x:-7.5,z:-2},
    {id:'portal',name:'Mountain portal',note:'A barred opening leads into the rock above the town.',x:0,z:-20},
  ]};
}

function metalShack(k:CityKit,x:number,z:number,w:number,d:number,h:number,yaw:number,raised=false) {
  const p=(a:number,b:number,c:number)=>local(x,z,yaw,[a,b,c]),base=raised?.85:0;
  k.box('mid-wall',...p(0,base+h/2,0),w,h,d,yaw);
  k.box('mid-wood',...p(0,base-.13,0),w+.2,.26,d+.25,yaw);
  // Individually ribbed metal panels and skewed patch plates, not medieval masonry.
  for(let xx=-w/2;xx<=w/2;xx+=.3)k.box('mid-steel',...p(xx,base+h/2,d/2+.06),.055,h,.1,yaw);
  for(let n=0;n<4;n++)k.box(n%2?'mid-rust':'mid-wall',...p(-w*.35+n*w*.22,base+h*.6+(n%2)*.4,d/2+.13),w*.22,h*.32,.045,yaw,(n%2-.5)*.08);
  k.box('mid-roof',...p(0,base+h+.14,0),w+.6,.2,d+.8,yaw,.035);
  for(let xx=-w/2-.2;xx<w/2+.3;xx+=.3)k.box('mid-steel',...p(xx,base+h+.26,0),.06,.08,d+.7,yaw);
  k.box('dark',...p(0,base+1.05,d/2+.21),1.15,2.1,.08,yaw);
  for(const xx of [-w*.3,w*.3])shutterWindow(k,x,z,yaw,xx,base+1.95,d/2+.22,'mid-wood','mid-glass',1,1.05);
  for(const xx of [-w/2,w/2])k.box('mid-wood',...p(xx,base+h/2,d/2+.3),.18,h+.2,.2,yaw);
  // Riveted patch edges, an electrical box and roof vent give the improvised
  // buildings a physical scale without introducing signage that gives it away.
  for(let n=0;n<4;n++)for(const dx of [-1,1])for(const dy of [-1,1]) {
    const xx=-w*.35+n*w*.22+dx*w*.095,yy=base+h*.6+(n%2)*.4+dy*h*.14;
    k.box('mid-steel',...p(xx,yy,d/2+.17),.055,.055,.025,yaw);
  }
  k.box('mid-steel',...p(w*.34,base+1.35,d/2+.24),.58,.8,.22,yaw);
  for(let i=0;i<4;i++)k.box('dark',...p(w*.34,base+1.1+i*.12,d/2+.36),.38,.035,.015,yaw);
  tube(k,'mid-rust',[p(w*.34,base+1.8,d/2+.32),p(w*.34,base+h-.4,d/2+.32),p(w*.43,base+h+.5,d/2+.32)],.035,10);
  const vent=p(-w*.28,base+h+.65,-d*.2);
  k.cylinder('mid-rust',vent[0],vent[1],vent[2],.26,1.1);
  k.cone('mid-steel',vent[0],vent[1]+.62,vent[2],.44,.2);
  for(const xx of [-.4,.4])for(const yy of [.5,1.5])k.box('iron',...p(xx,base+yy,d/2+.31),.1,.06,.025,yaw);
  if(raised) {
    k.box('mid-wood',...p(0,.72,d/2+.65),w+1,.24,1.4,yaw);
    for(let xx=-w/2;xx<=w/2;xx+=1.2)k.box('mid-wood',...p(xx,.43,d/2+1.15),.14,.86,.14,yaw);
    for(let i=0;i<4;i++)k.box('mid-wood',...p(0,.12+i*.17,d/2+2.35-i*.38),1.7,.24,.42,yaw);
    for(const xx of [-w/2,w/2]) {
      k.box('mid-wood',...p(xx,1.2,d/2+1.2),.12,1.1,.13,yaw);
      k.beam('mid-wood',p(xx,1.7,d/2+.1),p(xx,1.7,d/2+1.25),.13);
    }
  }
}

function midgar(k:CityKit):CityLayout {
  k.material('mid-wall','stone','#8e816b',{roughness:.92});
  k.material('mid-steel','dark','#6a7870',{metalness:.65,roughness:.64});
  k.material('mid-roof','slate','#384844',{metalness:.55,roughness:.73});
  k.material('mid-rust','stone','#87553a',{metalness:.3,roughness:.96});
  k.material('mid-wood','timber','#8b7659',{roughness:.96});
  k.material('mid-ground','paving','#6e6249',{roughness:1});
  k.material('mid-glass','windowDim','#b8ba6e',{emissive:new THREE.Color('#adba62'),emissiveIntensity:.4});
  k.material('mid-lime','windowDim','#bbdf72',{emissive:new THREE.Color('#a6e95c'),emissiveIntensity:1.6});
  k.material('mid-plate','darkStone','#222d2c',{metalness:.55,roughness:.84});
  const walkable=[{minX:-3.4,maxX:3.4,minZ:-7,maxZ:19},{minX:-9,maxX:9,minZ:-16,maxZ:-5}];
  k.box('mid-ground',0,-.25,1,36,.5,47);
  // Low street lamps keep corrugations and timber readable under the plate.
  pole(k,-4.05,11,'#d5e5a6',3.3);
  pole(k,4.05,6,'#d5e5a6',3.3);
  // Corrugated dwellings constrain the dusty passage without invisible props.
  for(const side of [-1,1]) {
    metalShack(k,side*7.2,11,7,6,4.5,side<0?Math.PI/2:-Math.PI/2);
    metalShack(k,side*7.2,1.3,6.6,6,5.4,side<0?Math.PI/2:-Math.PI/2);
    k.box('mid-steel',side*3.8,.7,18.3,.2,1.4,3);
    for(let n=0;n<3;n++)barrel(k,side*(4.2+n*.7),15.9,'mid-rust');
    pole(k,side*4,-4.2,'#c5ef79',3.8);
    pole(k,side*9.7,-13,'#c5ef79',3.5);
  }
  // Raised tavern-like facade: original 1997 wood porch and asymmetrical roof.
  metalShack(k,-3.2,-21,9.6,5.2,5.6,0,true);
  k.box('mid-wood',-3.2,6.8,-21.2,6.8,1,5.1);
  k.box('mid-roof',-3.2,7.5,-21.2,7.2,.2,5.5,0,-.07);
  // A nameless illuminated fascia retains the visual cue without giving the answer.
  k.box('mid-wood',-3.2,4.85,-18.11,5.2,1.2,.3);
  for(const y of [4.36,5.35])tube(k,'mid-lime',[[-5.55,y,-17.91],[-3.2,y+.15,-17.91],[-.85,y,-17.91]],.045);
  for(let n=0;n<7;n++)k.box('mid-glass',-5.3+n*.7,4.85,-17.93,.16,.45,.025,0,(n%2-.5)*.2);
  // The original town's industrial cylindrical shop form, beside the tavern.
  k.cylinder('mid-steel',10.2,3.8,-19.5,3.5,7.6,3.15);
  for(const yy of [1.3,3.5,6.9])ring(k,'mid-rust',10.2,yy,-19.5,3.52-.35*yy/7.6,.11,Math.PI/2);
  k.cone('mid-roof',10.2,8.25,-19.5,3.8,1.35);
  k.box('dark',10.2,1.55,-15.95,1.5,3.1,.12);
  k.box('mid-lime',10.2,4.15,-16.03,1.6,.28,.12);
  tube(k,'mid-rust',[[13.7,.2,-19.5],[14.1,4,-19.5],[13.8,8.5,-19.5],[10.2,9,-19.5]],.24);
  // Overhead plate reads as an oppressive ceiling. No sky or modern Remake skyline.
  k.box('mid-plate',0,30,-5,120,2,115);
  for(let x=-50;x<=50;x+=12) {
    k.box('mid-steel',x,28.6,-5,.8,1.5,110);
    for(let z=-48;z<40;z+=14)k.beam('mid-steel',[x,28.4,z],[x+12,28.4,z+14],.45);
  }
  for(let z=-45;z<=40;z+=14)k.box('mid-steel',0,28.5,z,115,1.3,.8);
  // Support pillar and its massive radiating braces are visible above low roofs.
  k.cylinder('mid-plate',-15,14,-31,3.7,28,3.1);
  for(const yy of [4,10,16,22,27])ring(k,'mid-steel',-15,yy,-31,3.9,.26,Math.PI/2);
  for(const [x,z]of [[-34,-40],[4,-40],[-32,-15],[2,-15]])k.beam('mid-steel',[-15,16,-31],[x,28,z],1.2,1.6);
  for(let y=1;y<26;y+=2)k.box('mid-rust',-11.2,y,-31,.22,.22,1.3);
  for(const x of [-11.2,-10.1])k.box('mid-steel',x,13,-31,.13,26,.13);
  // Service lines cross well above head height, retained below plate bracing.
  for(let n=0;n<4;n++)tube(k,'mid-steel',[[-11,7+n*.3,15],[-2,6.6+n*.3,8],[9,7.2+n*.3,-3]],.035,20);
  tube(k,'mid-rust',[[-12,1,-12],[-12,8,-12],[0,8.4,-12],[15,8,-12]],.28);
  // Workshop balcony and shallow dark louver panels reinforce its tank form.
  for(let i=-2;i<=2;i++) {
    const a=i*.28,r=3.5-.35*5.25/7.6+.055,px=10.2+Math.sin(a)*r,pz=-19.5+Math.cos(a)*r;
    k.box('dark',px,5.25,pz,.7,1.15,.08,a);
    for(let j=0;j<5;j++){const y=4.8+j*.22,r=3.5-.35*y/7.6+.08;k.box('mid-steel',10.2+Math.sin(a)*r,y,-19.5+Math.cos(a)*r,.67,.055,.12,a);}
  }
  for(const y of [1.3,3.5,6.9])for(let n=0;n<18;n++) {
    const a=n*tau/18;
    const r=3.5-.35*y/7.6+.13;
    k.box('mid-steel',10.2+Math.sin(a)*r,y,-19.5+Math.cos(a)*r,.11,.13,.08,a);
  }
  // Small service station reads at eye level from the open square.
  k.box('mid-steel',9.9,.65,-5.1,1.15,1.3,.65);
  k.box('dark',9.9,1.7,-4.73,.72,.72,.05);
  ring(k,'mid-rust',9.9,1.7,-4.68,.27,.045);
  k.beam('mid-lime',[9.9,1.7,-4.61],[10.03,1.85,-4.61],.035);
  tube(k,'mid-rust',[[9.65,.2,-4.7],[9.65,2.4,-4.7],[10.7,2.4,-4.7],[10.7,.4,-6]],.065,14);
  for(let i=0;i<3;i++) {
    k.box('mid-wood',-9.8-i*.43,.18,-8.3,.28,.36,2.5,0,.05);
    k.box('mid-steel',-9.9,.58+i*.23,-7.8,1.3,.15,.6,.13*i);
  }
  // Flush drain frames and dusty paving seams don't obstruct movement.
  for(const z of [-9,1,12]) {
    k.box('mid-steel',0,.014,z,1.5,.025,.8);
    for(let x=-.6;x<=.6;x+=.15)k.box('dark',x,.03,z,.075,.012,.65);
  }
  // Raised footings close all exit views with constructed barriers.
  k.box('mid-steel',0,1.3,21.5,10,2.6,.4);
  for(const side of [-1,1])k.box('mid-wall',side*11.3,2,-10.7,3,4,10);
  return {spawn:{x:0,z:8.8,yaw:0,pitch:.09},walkable,sky:'#172224',fog:'#35433c',light:'#c7ccb8',ambient:1.6,weather:'dust',indoor:true,landmarks:[
    {id:'porch',name:'Raised porch',note:'Patchwork timber and corrugated sheets sit below pale green lamps.',x:-2.6,z:-14.5},
    {id:'pillar',name:'Plate support',note:'A vast column braces the metal ceiling high above the street.',x:-6.8,z:-11.8},
    {id:'tank',name:'Cylindrical workshop',note:'Bands and exposed pipes wrap an industrial shop beside the square.',x:7,z:-13.8},
  ]};
}

function nauticalWindow(k:CityKit,x:number,y:number,z:number,r:number,yaw=0) {
  k.add(new THREE.CircleGeometry(r,28),'balamb-glass',x,y,z,1,1,1,new THREE.Euler(0,yaw,0));
  ring(k,'balamb-blue',x,y,z+.035,r,.11,0,yaw);
  ring(k,'balamb-white',x,y,z+.05,r+.15,.07,0,yaw);
  const p=(a:number,b:number,c:number)=>local(x,z,yaw,[a,b,c]);
  k.beam('balamb-white',p(-r,y,.08),p(r,y,.08),.045);
  k.beam('balamb-white',p(0,y-r,.08),p(0,y+r,.08),.045);
}
function balambVilla(k:CityKit,x:number,z:number,yaw:number,w:number) {
  const p=(a:number,b:number,c:number)=>local(x,z,yaw,[a,b,c]);
  k.box('balamb-white',x,2.65,z,w,5.3,6,yaw);
  k.roof('balamb-blue',x,5.3,z,w+.55,2.1,6.6,yaw);
  k.box('balamb-stone',...p(0,.25,0),w+.14,.5,6.15,yaw);
  for(const xx of [-w*.28,w*.28]) {
    k.window(...p(xx,2.8,3.06),1,1.8,yaw,false);
    for(const dx of [-.66,.66])k.box('balamb-blue',...p(xx+dx,3.6,3.18),.25,1.8,.12,yaw);
  }
  k.door(...p(0,0,3.07),1.45,2.6,yaw);
  k.box('balamb-blue',...p(0,2.98,3.5),2.1,.13,1.05,yaw);
  for(const xx of [-w*.42,w*.42])k.box('balamb-white',...p(xx,2.65,3.13),.2,5.3,.22,yaw);
  for(const xx of [-w*.28,w*.28]) {
    for(const dx of [-.66,.66])for(let n=0;n<8;n++)k.box('balamb-ceramic',...p(xx+dx,2.9+n*.19,3.26),.23,.045,.06,yaw);
    k.box('balamb-white',...p(xx,2.73,3.2),1.7,.16,.45,yaw);
    k.box('balamb-blue',...p(xx,2.49,3.28),1.25,.32,.4,yaw);
    for(let n=0;n<4;n++) {
      const q=p(xx-.45+n*.3,2.72,3.29);
      k.sphere('foliage',q[0],q[1],q[2],.2,.16,.19);
    }
  }
  for(const xx of [-w*.42,w*.42])k.beam('balamb-blue',p(xx,4.75,3.1),p(xx+(xx<0?.5:-.5),5.25,3.1),.09);
  for(let xx=-w*.45;xx<w*.46;xx+=.48)k.box('balamb-ceramic',...p(xx,5.26,3.2),.14,.2,.22,yaw);
}
function balamb(k:CityKit):CityLayout {
  k.material('balamb-white','plaster','#d9e2db',{roughness:.83});
  k.material('balamb-stone','paving','#9faeb4',{roughness:.88});
  k.material('balamb-blue','slate','#546e96',{roughness:.55});
  k.material('balamb-ceramic','paleStone','#c7d9df',{roughness:.38});
  k.material('balamb-glass','window','#5a88a5',{metalness:.25,roughness:.25});
  k.material('balamb-violet','plaster','#77739c',{roughness:.8});
  k.material('balamb-boat','timber','#607e92',{roughness:.73});
  const walkable=[{minX:-3.8,maxX:3.8,minZ:-12,maxZ:18},{minX:-16,maxX:10.5,minZ:-20,maxZ:-9},{minX:-27,maxX:-15,minZ:-16,maxZ:-11}];
  for(const r of walkable)floor(k,'balamb-stone',r);
  // Retaining quays, bright coping and violet pedestrian edging reproduce the
  // harbor palette. The sea is physically below every navigable ledge.
  k.box('balamb-white',0,-2,1,9,3.6,36);
  k.box('balamb-white',-2.75,-2,-14.5,27,3.6,12);
  k.box('balamb-white',-21,-1.3,-13.5,12,2.2,5);
  // Continuous coastal land supports the houses and hotel; otherwise the
  // broad water surface makes those buildings appear to float beside the quay.
  k.box('balamb-white',21,-2,0,33,3.6,70);
  k.box('balamb-stone',21,-.15,0,33,.3,70);
  k.box('balamb-white',6,-2,-29,28,3.6,18);
  k.box('balamb-stone',6,-.15,-29,28,.3,18);
  k.water(-10,-1.9,-28,115,95,'#397d91');
  for(const side of [-1,1]) {
    k.box('balamb-white',side*4.05,.1,3,.48,.2,30);
    k.box('balamb-violet',side*3.59,.012,3,.22,.024,29);
    for(let z=-7;z<17;z+=4)k.box('balamb-white',side*4.05,.13,z,.5,.06,.075);
  }
  // The pale avenue uses individual geometric inlays at shoe height, so the
  // approach retains a coastal civic character instead of a blank floor slab.
  for(let z=-8;z<18;z+=1.6) {
    k.box('balamb-white',0,.014,z,6.7,.018,.035);
    for(const side of [-1,1]) {
      k.box('balamb-violet',side*3.1,.022,z,.28,.02,.28,Math.PI/4);
      k.box('balamb-ceramic',side*2.8,.02,z+.8,.045,.018,1.5);
    }
  }
  for(const z of [6,-5]) {
    for(const r of [.6,1.1,1.65])ring(k,r===1.1?'balamb-violet':'balamb-ceramic',0,.03,z,r,.022,Math.PI/2);
    for(let i=0;i<8;i++) {
      const a=i*tau/8;
      k.box('balamb-blue',Math.sin(a)*.8,.03,z+Math.cos(a)*.8,.1,.018,.35,a);
    }
  }
  // The seawall is a visible boundary; no rail crosses the west pier connection.
  k.rail(-4.2,18,-4.2,-8.6,0,'balamb-blue');
  k.rail(-16.1,-20.25,10.7,-20.25,0,'balamb-blue');
  k.rail(-16.2,-9,-4.2,-9,0,'balamb-blue');
  k.rail(-16.2,-20,-16.2,-16.1,0,'balamb-blue');
  k.rail(-16.2,-10.9,-16.2,-9,0,'balamb-blue');
  k.rail(-27.25,-16,-27.25,-11,0,'balamb-blue');
  for(const zz of [-16.2,-10.8])k.rail(-27,zz,-16.2,zz,0,'balamb-blue');
  k.rail(10.7,-20,10.7,-9,0,'balamb-blue');
  for(let z=-6;z<18;z+=2.8) {
    ring(k,'balamb-violet',-4.2,.67,z,.2,.032,0,Math.PI/2);
    k.box('balamb-white',-4.2,.13,z,.4,.12,.4);
  }
  // Compact glazed hotel: curved facade, ocean-blue roof and circular ornaments.
  k.cylinder('balamb-white',4,4.4,-27.6,7,8.8);
  k.cylinder('balamb-blue',4,8.75,-27.6,7.35,.3);
  k.add(new THREE.SphereGeometry(1,40,18,0,tau,0,Math.PI/2),'balamb-blue',4,8.9,-27.6,7.4,4,7.4);
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    tube(k,'balamb-ceramic',[[4+Math.sin(a)*7.42,8.9,-27.6+Math.cos(a)*7.42],[4+Math.sin(a)*5.3,11.72,-27.6+Math.cos(a)*5.3],[4,12.93,-27.6]],.07,14);
  }
  k.cylinder('balamb-white',4,13,-27.6,1,.25);
  k.sphere('balamb-ceramic',4,13.4,-27.6,.55,.65,.55);
  // Seaward-facing arc of windows, radial pillars and shell-shaped surrounds.
  for(let i=-3;i<=3;i++) {
    const a=i*.32,xx=4+Math.sin(a)*7.05,zz=-27.6+Math.cos(a)*7.05;
    k.cylinder('balamb-ceramic',xx,4.3,zz,.22,8.6);
    const b=a+.15;
    const wx=4+Math.sin(b)*7.09,wz=-27.6+Math.cos(b)*7.09;
    nauticalWindow(k,wx,6.45,wz,.8,b);
  }
  // Door decoration conveys the ornate hotel without a readable nameplate.
  k.box('balamb-blue',4,1.55,-20.5,2.4,3.1,.18);
  for(const dx of [-.62,.62]) {
    k.box('brass',4+dx,1.5,-20.34,1.12,2.85,.06);
    ring(k,'balamb-blue',4+dx,1.95,-20.29,.3,.055);
    ring(k,'balamb-blue',4+dx,.85,-20.29,.18,.04);
  }
  ring(k,'brass',4,4.27,-20.35,1.1,.16);
  ring(k,'balamb-blue',4,4.27,-20.3,.81,.07);
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    k.beam('balamb-white',[4+Math.cos(a)*.44,4.27+Math.sin(a)*.44,-20.26],[4+Math.cos(a)*.74,4.27+Math.sin(a)*.74,-20.26],.055);
  }
  k.box('balamb-white',4,.12,-20.1,3.3,.24,.35);
  // Fan-shaped relief and curved braces over the entrance read at human
  // scale below the large roof. The original double-door ornament stays clear.
  for(let i=-4;i<=4;i++) {
    const a=i*.16;
    k.beam('balamb-ceramic',[4,3.3,-20.18],[4+Math.sin(a)*1.65,3.3+Math.cos(a)*.52,-20.12],.055);
  }
  for(const side of [-1,1]) {
    tube(k,'brass',[[4+side*1.35,2.7,-20.18],[4+side*1.6,3.2,-20.14],[4+side*1.1,3.64,-20.14]],.045,12);
    k.cylinder('balamb-white',4+side*2.3,.45,-20.9,.45,.9,.6);
    ring(k,'balamb-blue',4+side*2.3,.83,-20.9,.57,.045,Math.PI/2);
    k.sphere('foliage',4+side*2.3,1.05,-20.9,.5,.4,.5);
  }
  // Town edge, unlike the Garden academy, stays at domestic seaside scale.
  balambVilla(k,9.5,8,-Math.PI/2,7);
  balambVilla(k,9.5,-2,-Math.PI/2,6);
  balambVilla(k,0,23,Math.PI,10);
  for(const p of [[5.5,15],[5.5,1],[12,-12],[-17.7,-18.4]]) {
    k.cylinder('balamb-white',p[0],.4,p[1],.72,.8,.86);
    k.sphere('foliage',p[0],1,p[1],.65,.5,.65);
  }
  // Harbor bollards, mooring rope and a modest boat; no copied SeeD vessel.
  for(const z of [-18.4,-17]) {
    k.cylinder('iron',-16.7,.3,z,.18,.6);
    k.cylinder('iron',-16.7,.65,z,.3,.14);
  }
  k.sphere('balamb-boat',-22,-1.2,-21,2.1,.72,5.5);
  k.box('balamb-white',-22,-.65,-21,2.4,.15,7.4);
  k.box('balamb-blue',-22,.3,-21,1.8,1.8,2.2);
  k.box('balamb-white',-22,1.3,-21,2.2,.12,2.65);
  k.box('balamb-glass',-22,.65,-19.86,1.4,.7,.025);
  tube(k,'timber',[[-26,.25,-16.3],[-24,-.2,-18],[-22,-.5,-17.4]],.025);
  k.cylinder('iron',-22,2.1,-22,.045,3.7);
  for(const p of [[3.99,14],[3.99,3],[-12,-8.45],[11.2,-17.8]])pole(k,p[0],p[1],'#f7e4bd',3.2);
  // Hotel relief panels, scalloped upper surrounds and a continuous cornice
  // make the curved frontage legible from the harbor, with no added nameplate.
  for(let i=-5;i<=5;i++) {
    const a=i*.25,px=4+Math.sin(a)*7.13,pz=-27.6+Math.cos(a)*7.13;
    for(const y of [.7,3.55,8.1])k.box('balamb-ceramic',px,y,pz,1.25,.17,.14,a);
    if(Math.abs(i)>1) {
      k.box('balamb-blue',px,1.85,pz,1.1,1.65,.08,a);
      for(const dx of [-.38,.38]) {
        const q=local(px,pz,a,[dx,1.85,.1]);
        k.box('balamb-white',...q,.07,1.4,.1,a);
      }
      const q=local(px,pz,a,[0,1.85,.1]);k.box('balamb-white',...q,.85,.08,.1,a);
    }
    const crown=local(px,pz,a,[0,7.6,.1]);
    ring(k,'balamb-ceramic',crown[0],crown[1],crown[2],.24,.045,0,a);
  }
  // Timber quay fenders, tied rope coils, a winch and boat ribs add detail to
  // the short pier without putting obstacles inside its walking rectangle.
  for(const z of [-15.8,-11.2])for(const x of [-25.5,-22,-18.5]) {
    k.box('timber',x,-.8,z,.25,2.2,.22);
    for(const y of [-.3,-1.1])k.box('iron',x,y,z+.12,.29,.1,.04);
  }
  k.box('balamb-white',-21,-1.3,-16.65,12,2.2,1.5);
  k.box('balamb-stone',-21,-.1,-16.65,12,.2,1.5);
  for(const p of [[-26.8,-16.6],[-18.8,-16.6]]) {
    k.cylinder('balamb-blue',p[0],.15,p[1],.48,.3);
    k.cylinder('brass',p[0],.48,p[1],.22,.5);
    k.beam('iron',[p[0]-.5,.75,p[1]],[p[0]+.5,.75,p[1]],.07);
    for(let i=0;i<3;i++)ring(k,'timber',p[0]+.8,.04+i*.04,p[1],.24+i*.05,.024,Math.PI/2);
  }
  for(const side of [-1,1]) {
    tube(k,'balamb-white',[[-22+side*.5,-.55,-16.2],[-22+side*1.7,-.55,-18],[-22+side*1.85,-.55,-23.8],[-22+side*.6,-.55,-25.9]],.08,20);
    for(const z of [-18,-22.6,-24])k.box('balamb-blue',-22+side*.65,-.46,z,1.2,.09,.2);
  }
  return {spawn:{x:0,z:15,yaw:0,pitch:.015},walkable,sky:'#5685a6',fog:'#b7d3da',light:'#fff1d1',ambient:.85,weather:'none',water:true,landmarks:[
    {id:'round-building',name:'Seaside hotel',note:'Blue roof ribs and circular ornaments crown a white curved facade.',x:3.4,z:-17},
    {id:'quay',name:'Pale stone quay',note:'Violet edging and dark railings follow the harbor wall.',x:-9.5,z:-13},
    {id:'pier',name:'Mooring pier',note:'A short pier reaches toward a quiet blue-water anchorage.',x:-24,z:-13.5},
  ]};
}

export function buildFF678City(id:string,k:CityKit):CityLayout|null {
  switch(id) {case 'narshe':return narshe(k);case 'midgar':return midgar(k);case 'balamb':return balamb(k);default:return null;}
}
