import * as THREE from 'three';
import type { CityKit, CityLayout } from './city-kit';
import type { WalkRect } from './first-person-navigation';

/** Compact, authored interpretations of shipped FFIX field-screen compositions.
 * The screenshots cited at each builder informed silhouettes and adjacencies;
 * unseen backs and meter dimensions are reconstructed, not extracted game data.
 * Every material and geometry is owned/disposed by CityKit. */
type P = [number, number, number];
const TAU = Math.PI * 2;
function tube(k:CityKit, mat:string, points:P[], radius:number, steps=24) {
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),steps,radius,7,false),mat,0,0,0);
}
function torus(k:CityKit,mat:string,x:number,y:number,z:number,r:number,thick:number,rotation=new THREE.Euler(),sx=1,sy=1) {
  k.add(new THREE.TorusGeometry(r,thick,6,36),mat,x,y,z,sx,sy,1,rotation);
}
function floor(k:CityKit,r:WalkRect,mat:string,y=0,thickness=.5) {
  k.box(mat,(r.minX+r.maxX)/2,y-thickness/2,(r.minZ+r.maxZ)/2,r.maxX-r.minX+.2,thickness,r.maxZ-r.minZ+.2);
}
function local(x:number,y:number,z:number,ry:number,p:P):P {
  const v=new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0,1,0),ry);
  return [x+v.x,y+v.y,z+v.z];
}
function flowerBed(k:CityKit,x:number,z:number,w:number,d:number,y=0) {
  k.sphere('ow-moss',x,y+.07,z,w/2,.35,d/2);
  for(let i=0;i<32;i++) {
    const a=i*2.39996,r=Math.sqrt((i+.5)/32),px=x+Math.cos(a)*r*w*.48,pz=z+Math.sin(a)*r*d*.48;
    const h=.25+(i%5)*.08;
    k.beam('foliage',[px,y+.1,pz],[px,y+h,pz],.025);
    for(let j=0;j<4;j++) k.add(new THREE.SphereGeometry(1,7,4),i%3?'ow-petal':'ow-lilac',px+Math.cos(j*TAU/4)*.055,y+h,pz+Math.sin(j*TAU/4)*.055,.06,.025,.045);
    k.add(new THREE.SphereGeometry(1,6,4),'gold',px,y+h+.015,pz,.025,.025,.025);
  }
}
function rootRail(k:CityKit,points:P[],mat='ow-bark') {
  tube(k,mat,points.map(p=>[p[0],p[1]+1,p[2]]),.11);
  for(const p of points) {
    tube(k,mat,[[p[0],p[1],p[2]],[p[0]+.08,p[1]+.55,p[2]-.08],[p[0],p[1]+1.03,p[2]]],.085,8);
  }
}
function slateCap(k:CityKit,x:number,y:number,z:number,r:number,h:number) {
  const profile=[new THREE.Vector2(r*1.2,0),new THREE.Vector2(r*.93,h*.15),new THREE.Vector2(r*.55,h*.45),new THREE.Vector2(r*.26,h*.8),new THREE.Vector2(.04,h)];
  k.add(new THREE.LatheGeometry(profile,36),'ow-shingle',x,y,z);
  for(let row=0;row<9;row++) {
    const yy=h*(row+.5)/9;
    const index=profile.findIndex((p,i)=>i>0&&p.y>=yy);
    const low=profile[index-1],high=profile[index];
    const t=(yy-low.y)/(high.y-low.y),rr=THREE.MathUtils.lerp(low.x,high.x,t)+.035;
    const slope=Math.atan2(high.y-low.y,low.x-high.x),count=Math.max(9,Math.ceil(TAU*rr/.38));
    for(let n=0;n<count;n++) {
      const a=(n+(row%2)*.5)*TAU/count;
      k.add(new THREE.BoxGeometry(TAU*rr/count*.94,.045,.57),n%4?'ow-shingle':'ow-shingle-light',x+Math.sin(a)*rr,y+yy,z+Math.cos(a)*rr,1,1,1,new THREE.Euler(slope,a,0,'YXZ'));
    }
  }
  k.sphere('gold',x,y+h+.12,z,.13);
}
function materials(k:CityKit) {
  k.material('ow-bark','timber','#67533d',{roughness:.92});
  k.material('ow-moss','rock','#52664b',{roughness:.96});
  k.material('ow-petal','plaster','#ded9ca',{roughness:.95});
  k.material('ow-lilac','plaster','#8176b2',{roughness:.9});
  k.material('ow-shingle','slate','#9fb6c5',{roughness:.5});
  k.material('ow-shingle-light','slate','#b2c8cc',{roughness:.55});
}

/** References: shipped field screens, not the earlier generic sunset painting.
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00526-Cleyras-Settlement.webp
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00524-Cleyras-Settlement-Phoenix-Pinion.webp
 * https://shrines.rpgclassics.com/psx/ffix/Pics/hidden.jpg
 * Compact slice: tree landing → flowered cathedral approach → raised threshold. */
function cleyra(k:CityKit):CityLayout {
  materials(k);
  k.material('cleyra-path','paving','#a99c71',{roughness:.94});
  k.material('cleyra-violet','slate','#7666b0',{roughness:.64});
  k.material('cleyra-gilt','trim','#b5a371',{roughness:.6,metalness:.25});
  k.material('cleyra-glass','window','#86bec2',{emissive:new THREE.Color('#507a78'),emissiveIntensity:.15});
  const walkable:WalkRect[]=[
    {minX:-2.6,maxX:2.6,minZ:10,maxZ:19},
    {minX:-4.4,maxX:4.4,minZ:-5.5,maxZ:11},
    {minX:-2.5,maxX:2.5,minZ:-10,maxZ:-5.5},
    {minX:-4,maxX:4,minZ:-13,maxZ:-9.7},
    {minX:-7.4,maxX:7.4,minZ:-1.4,maxZ:4.5},
    {minX:-7.4,maxX:7.4,minZ:9.4,maxZ:11},
  ];
  floor(k,walkable[0],'ow-bark',0,.7);
  floor(k,{minX:-7.4,maxX:7.4,minZ:-5.5,maxZ:11},'cleyra-path',0,1.2);
  for(let i=0;i<12;i++) {
    const z=-5.5-(i+.5)*.375,h=(i+1)*.1;
    k.box('ow-bark',0,h/2,z,5.3,h,.39);
    k.box('cleyra-path',0,h-.018,z-.04,5.18,.035,.3);
  }
  floor(k,walkable[3],'ow-bark',1.2,1.1);
  const heightAt=(_x:number,z:number)=>z<=-9.7?1.2:z<-5.5?Math.min(1.2,Math.ceil((-5.5-z)/.375)*.1):0;
  // Branches carry every terrace, including the bottom of the level approach.
  k.cylinder('ow-bark',1,-18,-15,8,38,5);
  for(const s of [-1,1]) {
    tube(k,'ow-bark',[[1,-12,-15],[s*6,-3,-4],[s*8,-1,7],[s*4,-2,20]],1.5);
    tube(k,'ow-bark',[[s*2,-10,-20],[s*5.3,-3,-18],[s*5.8,.3,-15],[s*7.4,-.1,-10]],1.15);
    tube(k,'ow-bark',[[s*2.5,-8,-15],[s*5,-2,-11],[s*7,-.5,-7]],.72);
    tube(k,'ow-bark',[[s*8,-2,-2],[s*12,9,-5],[s*13,22,-9],[s*8,32,-14]],1.7);
    tube(k,'ow-bark',[[s*13,12,-8],[s*8,18,-12],[s*2,21,-16]],.85);
    rootRail(k,[[s*2.8,0,19],[s*2.8,0,15],[s*2.8,0,11]]);
    rootRail(k,[[s*7.7,0,10.9],[s*8,0,6],[s*7.9,0,0],[s*7.7,0,-5.8]]);
    rootRail(k,[[s*2.7,0,-5.5],[s*2.7,.6,-7.7],[s*2.7,1.2,-10]]);
    rootRail(k,[[s*4.2,1.2,-9.9],[s*4.2,1.2,-11.4],[s*4.2,1.2,-13.1]]);
    for(let i=0;i<5;i++) k.sphere('foliage',s*(14-i*.9),17+i%3*3,-13+i*6,6.5,3.2,5.3);
    flowerBed(k,s*5.9,-3.5,2.5,3.5); flowerBed(k,s*5.9,7,2.5,4.1);
  }
  k.rail(-7.5,11,-2.9,11,0,'ow-bark'); k.rail(2.9,11,7.5,11,0,'ow-bark');
  // Broad botanical cathedral: curved body, flared violet roof and scrollwork.
  const cz=-20;
  k.cylinder('ow-bark',0,4.2,cz,6.6,6,6.2);
  k.cylinder('cleyra-gilt',0,1.3,cz,7,.35);
  for(let i=0;i<16;i++) {
    const a=i*TAU/16,x=Math.sin(a)*6.6,z=cz+Math.cos(a)*6.6;
    tube(k,'cleyra-gilt',[[x,1.2,z],[x*1.04,4,z-.1],[x*.9,7.5,cz+(z-cz)*.9]],.15);
    if(Math.abs(a)>0.3&&Math.abs(a-TAU)>.3) {
      k.box('cleyra-glass',x,4.9,z,1.15,3.7,.09,a);
      for(let n=0;n<4;n++) k.box('cleyra-gilt',x,3.4+n*.85,z+.03,1.25,.06,.13,a);
    }
  }
  const roof=[new THREE.Vector2(7.7,0),new THREE.Vector2(7.3,.55),new THREE.Vector2(5.6,1.4),new THREE.Vector2(4.4,3.4),new THREE.Vector2(2.5,5.1),new THREE.Vector2(.3,6.5)];
  k.add(new THREE.LatheGeometry(roof,56),'cleyra-violet',0,7.4,cz);
  // Raised golden oval roof bands follow its rounded slope.
  for(let i=0;i<14;i++) {
    const a=i*TAU/14;
    tube(k,'cleyra-gilt',[[Math.sin(a)*7.65,7.5,cz+Math.cos(a)*7.65],[Math.sin(a)*5.75,9.1,cz+Math.cos(a)*5.75],[Math.sin(a)*4.3,11,cz+Math.cos(a)*4.3],[Math.sin(a)*2.4,12.6,cz+Math.cos(a)*2.4]],.065);
    for(const [r,y] of [[6.3,8.8],[4.65,10.5]] as [number,number][]) torus(k,'cleyra-gilt',Math.sin(a)*r,y,cz+Math.cos(a)*r,.8,.045,new THREE.Euler(-.58,a,0),1,1.35);
  }
  k.arch('cleyra-gilt',0,1.2,-13.25,3.9,5.8,.6);
  k.door(0,1.2,-13.08,3.1,4.9);
  for(const s of [-1,1]) {
    tube(k,'cleyra-gilt',[[s*2.7,1.2,-13.5],[s*3.3,3.5,-13.4],[s*2.9,6.8,-13],[s*1.2,8.4,-13.5],[0,9.3,-14]],.19);
    torus(k,'cleyra-gilt',s*3.05,5.7,-12.82,.52,.12,new THREE.Euler(),1,.8);
    k.sphere('cleyra-gilt',s*3.05,5.7,-12.75,.16);
  }
  // Close blue-shingle pavilion and carved signpost: recognition at eye level.
  for(const [x,z,r] of [[-12,2,3.2],[12,-5,3.4]] as [number,number,number][]) {
    k.cylinder('ow-bark',x,2.8,z,r,5.6,r*.87); slateCap(k,x,5.4,z,r,3.9);
    k.door(x,0,z+r+.04,1.35,2.4);
    for(const s of [-1,1]) {
      k.window(x+s*1.7,2.2,z+r*.86,.55,1.4,0,false);
      k.sphere('ow-bark',x+s*1.7,2,z+r*.95,.5,.2,.3);
      flowerBed(k,x+s*1.7,z+r*.95,.8,.6,2);
    }
  }
  tube(k,'ow-bark',[[5.4,0,-2],[5.3,1.1,-2],[5.55,2.5,-2]],.13);
  k.box('timber',5.4,1.75,-1.9,1.45,.48,.12,-.1,-.16);
  k.box('timber',5.6,2.28,-1.9,1.2,.4,.12,.1,.12);
  for(let i=0;i<10;i++) {const x=4.9+(i%5)*.2; k.box('dark',x,1.75+(i>4?.5:0),-1.82,.035,.12,.018,0,i*.14);}
  return {spawn:{x:0,z:16,yaw:0,pitch:.08},walkable,heightAt,
    landmarks:[{id:'landing',name:'Tree landing',note:'Grown-wood rails and blue-shingle pavilions.',x:0,z:8},{id:'gardens',name:'Cathedral gardens',note:'White and violet flowers frame the patterned sanctuary.',x:1,z:-3},{id:'sanctuary',name:'Sanctuary threshold',note:'A broad violet roof and curling gold ornament.',x:0,z:-11}],
    sky:'#b8c3b2',fog:'#b9b69b',light:'#fff1cc',ambient:.77,weather:'none'};
}

/** References:
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01543-Black-Mage-Village-ATEs.webp
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01545-Black-Mage-Village-ATEs-Life-on-the-Run.webp
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01542-Black-Mage-Village-ATEs-Everyday-Life.webp
 * Compact slice: earthen entrance clearing → face-like hut → pond-side planks. */
function blackMageVillage(k:CityKit):CityLayout {
  materials(k);
  k.material('mage-earth','rock','#8c8171',{roughness:.99});
  k.material('mage-wall','plaster','#77796b',{roughness:.97});
  k.material('mage-thatch','timber','#9a7760',{roughness:1});
  k.material('mage-thatch-light','timber','#b68a70',{roughness:1});
  k.material('mage-shutter','timber','#d3aaa4',{roughness:.9});
  k.material('mage-red','plaster','#9b5044',{roughness:.9});
  const walkable:WalkRect[]=[
    {minX:-2.8,maxX:2.8,minZ:8,maxZ:17},
    {minX:-7,maxX:7,minZ:-1,maxZ:9},
    {minX:4.4,maxX:7.3,minZ:-12,maxZ:1.5},
    {minX:-.8,maxX:7.3,minZ:-15,maxZ:-11.8},
  ];
  k.box('ow-moss',0,-1,-5,72,1.6,75);
  floor(k,walkable[0],'mage-earth',0,.5); floor(k,walkable[1],'mage-earth',0,.5);
  // Individual warped-looking boards preserve the hand-built, close village scale.
  for(let z=-14.9;z<1.5;z+=.45) k.box('timber',5.85,-.13,z,3.1,.26,.42,Math.sin(z)*.013);
  for(let x=-.8;x<4.6;x+=.45) k.box('timber',x,-.13,-13.4,.42,.26,3.25,Math.sin(x)*.018);
  const hut=(x:number,z:number,r:number,h:number,face=false)=> {
    const profile=[new THREE.Vector2(r*.86,0),new THREE.Vector2(r,1),new THREE.Vector2(r*.98,h*.7),new THREE.Vector2(r*.82,h)];
    k.add(new THREE.LatheGeometry(profile,32),'mage-wall',x,0,z);
    const roof=[new THREE.Vector2(r*1.29,0),new THREE.Vector2(r*1.04,.55),new THREE.Vector2(r*.76,1.7),new THREE.Vector2(r*.42,2.8),new THREE.Vector2(.2,4.15)];
    k.add(new THREE.LatheGeometry(roof,40),'mage-thatch',x,h-.3,z);
    // Hundreds of short straw bundles, with deliberately uneven tips and lengths.
    for(let row=0;row<6;row++) for(let i=0;i<44;i++) {
      const a=(i+row*.43)*TAU/44,t=row/6,r1=r*(1.25-.94*t),r2=r*(1.12-.93*t);
      k.beam(i%4?'mage-thatch':'mage-thatch-light',[x+Math.sin(a)*r1,h-.25+t*3.9-(i%3)*.055,z+Math.cos(a)*r1],[x+Math.sin(a)*r2,h+.48+t*3.9,z+Math.cos(a)*r2],.065,.085);
    }
    for(let i=0;i<12;i++) {const a=i*TAU/12;k.beam('ow-bark',[x+Math.sin(a)*r,.08,z+Math.cos(a)*r],[x+Math.sin(a)*r*.84,h-.3,z+Math.cos(a)*r*.84],.1);}
    if(face) {
      for(const s of [-1,1]) {
        k.box('dark',x+s*.68,2.85,z+r*.95,.7,1.1,.1);
        k.box('mage-shutter',x+s*.68,2.85,z+r*.99,.55,1,.08);
        k.box('timber',x+s*.68,3.4,z+r*1.01,.78,.12,.14);
        k.box('timber',x+s*.68,2.31,z+r*1.01,.78,.12,.14);
        k.box('dark',x+s*.68,2.85,z+r*1.02,.035,1,.035);
      }
      tube(k,'mage-shutter',[[x-1.25,1.8,z+r*.93],[x-.7,1.57,z+r*1.02],[x+.2,1.5,z+r*1.04],[x+1.3,1.74,z+r*.92]],.14);
      k.box('timber',x,.05,z+r+.7,3.1,.1,1.5);
      k.box('timber',x,-.05,z+r+1.5,2.1,.1,.4);
    } else k.door(x,0,z+r+.03,1.3,2.15);
  };
  hut(0,-7.5,3.45,4.1,true); hut(-11,1,3.4,3.5); hut(12,-13,3.7,3.8);
  flowerBed(k,-3.3,-3.8,1.1,1.8);flowerBed(k,3.3,-3.8,1.1,1.8);
  // Small pole porches, crooked side fence and pond edge stay outside the route.
  for(const s of [-1,1]) k.beam('timber',[s*3.1,0,-3.6],[s*3.2,4,-3.8],.14);
  for(let z=0;z>-12;z-=2) {
    k.cylinder('ow-bark',7.65,.55,z,.075,1.1);
    k.beam('ow-bark',[7.65,.72,z],[7.65,.78,z-2],.07);
  }
  for(const s of [-1,1]) {
    for(let z=11;z<18;z+=2.1) {
      k.cylinder('ow-bark',s*3.25,.45,z,.095,.9);
      k.beam('ow-bark',[s*3.25,.6,z],[s*3.25,.66,z+1.8],.075);
    }
    for(let x=3.1;x<8;x+=1.8) {
      k.cylinder('ow-bark',s*x,.45,9.5,.08,.9);
      if(x<6.9) k.beam('ow-bark',[s*x,.55,9.5],[s*(x+1.7),.62,9.5],.07);
    }
  }
  k.water(12,-.3,-4,8.5,12,'#455d55');
  for(let i=0;i<13;i++) k.sphere('ow-moss',8.5+i%2*.2,-.12,-9+i*.8,.55,.3,.6);
  for(let i=0;i<25;i++) {
    const a=i*2.39996,r=24+i%5*2.4; k.tree(Math.cos(a)*r,-8+Math.sin(a)*r,13+i%5*2,i%3?'broad':'pine');
  }
  // The shop sign is a small original cat silhouette, not legible invented text.
  k.beam('timber',[-6.6,0,-2],[-6.6,3,-2],.12); k.beam('timber',[-6.6,2.8,-2],[-5.4,2.8,-2],.09);
  k.box('timber',-5.65,2.3,-2,1,.65,.14);
  k.sphere('dark',-5.65,2.29,-1.91,.24,.2,.035);
  for(const s of [-1,1]) k.cone('dark',-5.65+s*.16,2.52,-1.91,.1,.2);
  for(const x of [-5.75,-5.55]) k.sphere('gold',x,2.32,-1.86,.027);
  for(let i=0;i<18;i++) {
    const x=i%2?8.1+i%4*.35:-7.8-i%4*.3,z=2+(i%8)*.7;
    k.cylinder('ow-petal',x,.2,z,.035,.4); k.sphere('mage-red',x,.4,z,.19,.09,.19);
    for(let j=0;j<3;j++) k.sphere('ow-petal',x+Math.sin(j)*.09,.47,z+Math.cos(j)*.08,.025,.012,.025);
  }
  k.cylinder('ow-bark',-8.6,.42,5.8,.8,.84,.72);
  torus(k,'timber',-8.6,.85,5.8,.53,.025,new THREE.Euler(Math.PI/2,0,0));
  flowerBed(k,-7.8,-.6,1.3,3.2); flowerBed(k,3.7,-1.6,.8,2.2);
  return {spawn:{x:0,z:14.8,yaw:0,pitch:.02},walkable,
    landmarks:[{id:'clearing',name:'Village clearing',note:'Earth paths, rough fencing and low thatched homes.',x:0,z:5.5},{id:'hut',name:'The face-like hut',note:'Paired shutters and curved timber trim beneath ragged thatch.',x:0,z:-.1},{id:'pond',name:'Pond-side passage',note:'A narrow boardwalk bends between the huts and still water.',x:5.8,z:-10}],
    sky:'#94a99d',fog:'#8b9f91',light:'#f2e6d3',ambient:.76,weather:'none',water:true};
}

function books(k:CityKit,x:number,y:number,z:number,angle:number,w:number,h:number) {
  const at=(p:P)=>local(x,y,z,angle,p);
  k.box('library-wood',x,y+h/2,z,w,h,.5,angle);
  for(const s of [-1,1]) {const p=at([s*w/2,h/2,.4]);k.box('library-stone',...p,.25,h+.35,.95,angle);}
  for(let row=0;row<5;row++) {
    const yy=.16+row*h/5,p=at([0,yy,.58]); k.box('library-wood',...p,w,.13,1.15,angle);
    for(let i=0;i<Math.floor(w/.23);i++) {
      const bh=.5+(i*3+row)%5*.08,bp=at([-w/2+.16+i*.23,yy+.08+bh/2,.57]);
      const key=['book-sand','book-rust','book-olive','book-charcoal'][(i+row)%4];
      k.box(key,...bp,.17+(i%3)*.012,bh,.5,angle);
      if(i%3===0) {const band=at([-w/2+.16+i*.23,yy+bh*.75,.83]);k.box('library-gold',...band,.16,.025,.02,angle);}
    }
  }
}
/** References:
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01200-Daguerreo-Title-Screen.webp
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01201-Daguerreo-Capricorn-Stellazzio.webp
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01210-Daguerreo-Switches.webp
 * Compact slice: curved flame-lit bridge → circular relief platform. The gallery
 * and side lift chamber are bounded scenery, not invented miles of shelving. */
function daguerreo(k:CityKit):CityLayout {
  k.material('library-stone','stone','#827d70',{roughness:.9});
  k.material('library-dark','rock','#454b49',{roughness:.94,side:THREE.DoubleSide});
  k.material('library-wood','timber','#4d4134',{roughness:.9});
  k.material('library-gold','gold','#b8a06c',{roughness:.65,metalness:.15});
  for(const [name,color] of [['sand','#b5a182'],['rust','#765041'],['olive','#77715a'],['charcoal','#4b514f']] as const) k.material(`book-${name}`,'plaster',color,{roughness:.98});
  k.material('library-flame','windowDim','#ffcf7a',{emissive:new THREE.Color('#ffc477'),emissiveIntensity:1.05});
  for(const color of ['#ffd08a','#ffd49a']) k.material(`lamp-${color}`,'windowDim',color,{emissive:new THREE.Color(color),emissiveIntensity:.75});
  const walkable:WalkRect[]=[
    {minX:-1.4,maxX:1.4,minZ:12,maxZ:19},
    {minX:-2.5,maxX:.9,minZ:9,maxZ:13.5},
    {minX:-3.5,maxX:-.5,minZ:5,maxZ:10.5},
    {minX:-3.5,maxX:-.1,minZ:1,maxZ:6},
    {minX:-2.4,maxX:1.6,minZ:-3,maxZ:2.6},
    {minX:-2.5,maxX:2.5,minZ:-13,maxZ:-2},
    {minX:-4.8,maxX:4.8,minZ:-11,maxZ:-4},
  ];
  for(const r of walkable.slice(0,5)) floor(k,r,'library-stone',0,.75);
  k.cylinder('library-stone',0,-.5,-7.5,6.2,1);
  k.cylinder('trim',0,-1.1,-7.5,6.4,.25);
  k.cylinder('library-dark',0,-2,-7.5,5.8,2);
  k.water(0,-1.75,-6,64,70,'#223b4d');
  const bridge:P[]=[[0,0,19],[-.45,0,13],[-2,0,8],[-1.9,0,3],[-.2,0,-2.6]];
  for(const s of [-1,1]) {
    tube(k,'trim',bridge.slice(0,4).map(p=>[p[0]+s*2.4,.2,p[2]]),.12);
    for(let i=0;i<bridge.length-1;i++) {
      const [x,,z]=bridge[i],px=x+s*2.4;
      k.cylinder('library-dark',px,-1,z,.43,1.5);
      k.beam('library-stone',[x,-.65,z],[px,-.35,z],.45,.7);
      k.box('library-stone',px,.35,z,.65,1.2,.75);
      k.box('trim',px,1,z,.85,.13,.95);
      k.cylinder('library-dark',px,1.12,z,.29,.17,.34);
      k.sphere('library-flame',px,1.39,z,.14,.3,.14); k.cone('library-flame',px+.035,1.65,z,.12,.38);
      if(i===1||i===3) k.lantern(px,1.42,z,'#ffd08a');
    }
  }
  // Curved two-tier alcoves maintain the source rotunda silhouette.
  for(let i=0;i<19;i++) {
    const a=-Math.PI*.61+i*Math.PI*1.22/18,r=17.2,x=Math.sin(a)*r,z=-7.5-Math.cos(a)*r;
    if(Math.abs(a)<.22) continue;
    books(k,x,0,z,-a,3.05,5.6); books(k,x,6.8,z,-a,3.05,5.5);
    const p=local(x,0,z,-a,[-1.78,0,1]);
    k.cylinder('library-stone',p[0],6,p[2],.47,12);
    for(const yy of [.2,6.3,12]) k.cylinder('trim',p[0],yy,p[2],.62,.3);
    k.arch('library-stone',x,7,z,2.8,6,.65,-a);
    const railp=local(x,0,z,-a,[0,6.45,2.4]);
    k.box('library-stone',...railp,3.7,.5,3.6,-a);
    for(const lx of [-1.5,-.75,0,.75,1.5]) {const q=local(x,0,z,-a,[lx,7.1,4]);k.cylinder('trim',q[0],q[1],q[2],.055,1.05);}
    const cap=local(x,0,z,-a,[0,7.68,4]);k.box('library-gold',...cap,3.6,.09,.15,-a);
    if(i%3===0) {const lp=local(x,0,z,-a,[0,8.4,1]);k.lantern(...lp,'#ffd49a');}
  }
  // A vaulted lid avoids exterior sky leaking into the enclosed chamber.
  k.add(new THREE.SphereGeometry(25,40,18,0,TAU,0,Math.PI/2),'library-dark',0,5,-7.5,1,.62,1);
  for(let i=0;i<7;i++) {
    const a=i*Math.PI/6,ps:P[]=[];
    for(let j=0;j<=14;j++) {const t=j*Math.PI/14;ps.push([Math.cos(t)*24*Math.cos(a),5+Math.sin(t)*15,-7.5+Math.cos(t)*24*Math.sin(a)]);}
    tube(k,'library-stone',ps,.23);
  }
  // The relief is original serpent-like carving, retaining the vertical framed
  // panel's role without copying game artwork into a texture.
  k.box('library-dark',0,6.8,-23.2,7.5,13.6,1.1);
  k.arch('trim',0,.4,-22.52,6.4,12.5,.65);
  for(const s of [-1,1]) k.box('library-stone',s*3.8,7,-22.8,.8,14,1.2);
  k.box('trim',0,13.95,-22.8,8.7,.5,1.5);
  tube(k,'library-stone',[[0,1.1,-22.4],[-1.7,2.5,-22.4],[-1.9,4.4,-22.4],[1.4,6,-22.4],[1.7,8.4,-22.4],[.2,10.4,-22.4],[-.9,11.2,-22.4]],.3);
  k.sphere('library-stone',-.9,11.2,-22.3,.6,.32,.28);
  for(let i=0;i<15;i++) {
    const t=i/14,y=2+t*8,x=Math.sin(t*Math.PI*2.2)*1.7;
    k.beam('trim',[x,y,-22.24],[x+.45,y+.45,-22.22],.09,.06);
  }
  k.box('library-stone',0,.12,-14.5,8,.24,2.4);
  // Stone lift apparatus visible in the left side alcove.
  k.box('library-dark',-13,1.6,2,7,7,7);
  k.box('library-stone',-13,2.2,5.6,3.6,4.4,2.9);
  for(const s of [-1,1]) for(let i=0;i<6;i++) k.box('trim',-13+s*1.62,4.46,4.3+i*.44,.13,.07,.29);
  k.box('trim',-13,4.46,5.65,3.1,.07,.1);
  k.arch('trim',-9,0,2.2,2.4,5.3,.45);
  k.beam('timber',[-8.2,.1,4.8],[-7.7,3.9,4.6],.13);
  for(const x of [-13.6,-12.4]) k.beam('iron',[x,1.2,3.5],[x,1.6,4],.08);
  return {spawn:{x:0,z:17,yaw:0,pitch:.03},walkable,
    landmarks:[{id:'bridge',name:'Library bridge',note:'A curved stone approach above dark water.',x:-2,z:8},{id:'platform',name:'The relief platform',note:'A circular landing faces the tall carved panel and book-lined galleries.',x:0,z:-7},{id:'lift',name:'Water machinery',note:'A patterned stone lift block sits in the side chamber.',x:-3,z:-4.5}],
    sky:'#151c20',fog:'#35413f',light:'#d4d4bd',ambient:.72,weather:'none',indoor:true,water:true};
}

/** References:
 * https://shrines.rpgclassics.com/psx/ffix/Pics/branbal.jpg
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01303-Terra-Entrance.webp
 * https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01307-Terra.webp
 * Compact slice: lower pond-side path → gate-side overlook. Dark ribbed forms,
 * red/gray fitted paving and green portal replace the earlier ivory cottages. */
function branBal(k:CityKit):CityLayout {
  k.material('terra-dark','rock','#3c3c68',{roughness:.6});
  k.material('terra-purple','slate','#55567b',{roughness:.52,metalness:.16});
  k.material('terra-red','rock','#895d67',{roughness:.65});
  k.material('terra-pale','trim','#9caeb8',{roughness:.5,metalness:.1});
  k.material('terra-floor','paving','#88969f',{roughness:.56});
  k.material('terra-cyan','window','#92d2ec',{emissive:new THREE.Color('#5cb3e7'),emissiveIntensity:.85,roughness:.35});
  k.material('terra-green','window','#79cc82',{emissive:new THREE.Color('#67da83'),emissiveIntensity:.8,transparent:true,opacity:.9,side:THREE.DoubleSide});
  const walkable:WalkRect[]=[
    {minX:-9.5,maxX:8.5,minZ:7.5,maxZ:11.2},
    {minX:-10,maxX:-5.8,minZ:-12.5,maxZ:9},
    {minX:7.5,maxX:10.4,minZ:-8.5,maxZ:9},
    {minX:-10,maxX:-5.2,minZ:-15,maxZ:-11.5},
  ];
  // One connected settlement foundation encloses the water. The rectangular
  // water surface is masked by this elliptical aperture; no floating floor strips.
  const ground=new THREE.Shape();
  ground.moveTo(-22,-26);ground.lineTo(21,-25);ground.lineTo(23,-13);
  ground.lineTo(22,10);ground.lineTo(13,17);ground.lineTo(-13,16);ground.lineTo(-22,6);ground.closePath();
  const pond=new THREE.Path();pond.absellipse(1,-1.9,6.3,8.3,0,TAU,true,0);ground.holes.push(pond);
  const foundation=new THREE.ExtrudeGeometry(ground,{depth:4.5,bevelEnabled:false,curveSegments:48});foundation.rotateX(Math.PI/2);
  k.add(foundation,'terra-dark',0,-.035,0);
  for(const r of walkable) {
    floor(k,r,'terra-dark',0,2.4);
    // Irregular convex inlays break the path into mineral red/gray pieces.
    for(let z=r.minZ+.05;z<r.maxZ;z+=1.25) for(let x=r.minX+.05;x<r.maxX;x+=1.6) {
      const w=Math.min(1.5,r.maxX-x),d=Math.min(1.15,r.maxZ-z);
      if(w<.1||d<.1) continue;
      const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(w*.8,.04);shape.lineTo(w,d*.6);shape.lineTo(w*.65,d);shape.lineTo(.08,d*.86);shape.closePath();
      const g=new THREE.ExtrudeGeometry(shape,{depth:.065,bevelEnabled:true,bevelSize:.025,bevelThickness:.02,bevelSegments:1});g.rotateX(Math.PI/2);
      k.add((g),Math.floor(x*3+z*7)%3===0?'terra-red':'terra-floor',x,.035,z);
    }
  }
  // Enclosed luminous pool, not a river across an imagined whole town.
  k.water(1,-.28,-1.9,12.8,17,'#5eacd3');
  k.box('terra-cyan',1,-1.9,-1.9,12.6,.1,16.8);
  const bank:P[]=[];
  for(let i=0;i<=64;i++) {const a=i*TAU/64;bank.push([1+Math.sin(a)*6.2,.08,-1.9+Math.cos(a)*8.2]);}
  tube(k,'terra-purple',bank,.18,96);
  for(let i=0;i<34;i++) {
    const a=i*TAU/34,x=1+Math.sin(a)*6.05,z=-1.9+Math.cos(a)*8.05;
    k.sphere('terra-dark',x,-.12,z,.32,.2,.34);
    const dx=Math.sin(a),dz=Math.cos(a);
    tube(k,'terra-red',[[x-dx*.24,-.16,z-dz*.24],[x,.12,z],[x+dx*.18,.05,z+dz*.18]],.045,8);
  }
  // Dark, segmented eaves over deep maroon webs give Terra its alien anatomy.
  const ribFacade=(x:number,z:number,w:number,h:number)=> {
    k.sphere('terra-dark',x,h*.48,z,w*.56,h*.6,2.45);
    for(const side of [-1,1]) {
      tube(k,'terra-red',[[x+side*w*.5,-.4,z+2.5],[x+side*w*.55,h*.5,z+2.4],[x+side*w*.36,h,z+2.2]],.85);
      for(let n=0;n<7;n++) torus(k,'terra-purple',x+side*w*.51,.4+n*h/8,z+2.5,.8,.11,new THREE.Euler(Math.PI/2,0,0),1,1.1);
    }
    k.arch('terra-pale',x,0,z+2.58,w*.4,h*.72,.5);
    k.box('dark',x,h*.3,z+2.6,w*.38,h*.6,.08);
    for(let i=0;i<14;i++) {
      const t=i/13,xx=x+(t-.5)*(w+1.6),yy=h+.35+Math.sin(t*Math.PI)*.8;
      k.sphere('terra-purple',xx,yy,z+1.9,.68,.35,1.3);
      tube(k,'terra-pale',[[xx,yy-.1,z+3],[xx,yy-1.2,z+2.6],[xx+.2,yy-2.1,z+2.5]],.05,10);
    }
    for(let i=0;i<5;i++) tube(k,'terra-red',[[x-w*.45+i*w*.2,h*.55,z+2.7],[x-w*.35+i*w*.16,h*.88,z+2.9],[x-w*.25+i*w*.12,h+1,z+1]],.09);
  };
  ribFacade(5,-19,12,8); ribFacade(16.8,3,8,6.3); ribFacade(-15,-2,7.5,6);
  // Singular cyan stone glimpsed through the meeting-hall threshold.
  k.cylinder('terra-pale',5,.2,-15.5,2,.4);
  k.add(new THREE.ConeGeometry(1.4,3,6),'terra-cyan',5,3,-15.5,1,1,1,new THREE.Euler(Math.PI,0,.08));
  for(let i=0;i<9;i++) tube(k,'terra-cyan',[[5+Math.sin(i)*1.8,1.1,-15.5+Math.cos(i)*1.8],[5+Math.sin(i)*1.4,2,-15.5+Math.cos(i)*1.4],[5+Math.sin(i)*1.6,4.3,-15.5+Math.cos(i)*1.6]],.025,14);
  // Green gateway at the side of the pond walk: horned crown and inner ribs.
  const gx=-7.7,gz=-19;
  k.box('terra-dark',gx,-.35,gz,6,.7,5);
  for(const s of [-1,1]) {
    tube(k,'terra-purple',[[gx+s*2.6,0,gz],[gx+s*2.9,3,gz],[gx+s*2.7,6,gz-.3],[gx+s*1.4,8.4,gz-.5],[gx+s*.3,10,gz-.3]],.42);
    tube(k,'terra-red',[[gx+s*2.3,4.9,gz],[gx+s*4.2,5.6,gz-.4],[gx+s*4.6,8.2,gz-1.2]],.3);
    tube(k,'terra-pale',[[gx+s*2.4,4.8,gz+.2],[gx+s*1.1,7,gz+.2],[gx+s*.45,9.5,gz+.2]],.12);
    for(let i=0;i<7;i++) tube(k,'terra-pale',[[gx+s*.45,9.2-i*.46,gz+.2],[gx+s*(1.1+i*.2),7.6-i*.3,gz+.3],[gx+s*2.55,5.2+i*.08,gz+.1]],.05,10);
  }
  const gate=new THREE.Shape();gate.moveTo(-2.2,0);gate.lineTo(2.2,0);gate.bezierCurveTo(2.6,3.6,1.3,5.4,0,5.7);gate.bezierCurveTo(-1.3,5.4,-2.6,3.6,-2.2,0);
  k.add(new THREE.ShapeGeometry(gate,28),'terra-green',gx,0,gz+.3);
  for(let i=0;i<7;i++) torus(k,'terra-green',gx,2.7,gz+.35+i*.008,1+i*.16,.025,new THREE.Euler(),1,1.6);
  k.lantern(gx,2.1,gz+1.2,'#adf4bf');
  // Low sculpted boundary lips make the bounded route visually legible.
  tube(k,'terra-purple',[[-10.2,.35,11.4],[-10.5,.35,4],[-10.4,.35,-5],[-10.3,.35,-15]],.16);
  tube(k,'terra-purple',[[-10,.35,11.4],[-3,.35,11.4],[3,.35,11.4],[10.6,.35,11.3],[10.7,.35,1],[10.7,.35,-8.5]],.16);
  tube(k,'terra-purple',[[-10.1,.35,-15.2],[-7.7,.5,-15.3],[-5.1,.35,-15.2]],.16);
  tube(k,'terra-purple',[[7.4,.35,-8.7],[9,.48,-8.8],[10.6,.35,-8.7]],.16);
  for(let i=0;i<12;i++) {
    const a=i*TAU/12,x=Math.sin(a)*31,z=-8+Math.cos(a)*32;
    tube(k,'terra-dark',[[x,-12,z],[x*.85,4,z],[x*.8,18,z-2],[x*.95,31,z-4],[x*.85,49,z-9],[x*.7,75,z-15]],1.5+i%3*.4,36);
    tube(k,'terra-cyan',[[x*.9,2,z+.5],[x*.81,14,z-1.5],[x*.84,23,z-3]],.04);
  }
  return {spawn:{x:0,z:9.4,yaw:.35,pitch:.02},walkable,
    landmarks:[{id:'pond',name:'The luminous pond',note:'Cold cyan water lies within purple ribbed banks.',x:-7.6,z:3},{id:'gate',name:'The green gate',note:'Swept horns and pale ribs surround the brilliant green force field.',x:-7.7,z:-13.4},{id:'hall',name:'Meeting-hall glimpse',note:'A singular luminous stone beyond the opposite bank.',x:9,z:-6}],
    sky:'#263d69',fog:'#33517c',light:'#b2d6f1',ambient:.77,weather:'none',water:true};
}

export function buildOtherworldCity(id:string,k:CityKit):CityLayout|null {
  switch(id) {
    case 'cleyra': return cleyra(k);
    case 'black-mage-village': return blackMageVillage(k);
    case 'daguerreo': return daguerreo(k);
    case 'bran-bal': return branBal(k);
    default: return null;
  }
}
