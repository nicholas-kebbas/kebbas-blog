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
/** Small modeled foliage and rock forms add close-range scale without large meshes. */
function clearOfRoute(walkable:WalkRect[],x:number,z:number,r:number) {
  return walkable.every(w=>x+r<w.minX||x-r>w.maxX||z+r<w.minZ||z-r>w.maxZ);
}
function stone(k:CityKit,mat:string,x:number,y:number,z:number,rx:number,ry:number,rz:number,seed=0) {
  const g=new THREE.IcosahedronGeometry(1,2),p=g.getAttribute('position');
  for(let i=0;i<p.count;i++) {const a=p.getX(i),b=p.getY(i),c=p.getZ(i),f=1+.09*Math.sin(a*8+b*6+c*9+seed);p.setXYZ(i,a*f,b*f,c*f);}
  g.computeVertexNormals();k.add(g,mat,x,y,z,rx,ry,rz,new THREE.Euler(.08*Math.sin(seed),seed,.06*Math.cos(seed)));
}
function leaf(k:CityKit,x:number,y:number,z:number,yaw:number,length:number,width:number,tilt:number,mat='ow-frond') {
  const vertices:number[]=[];
  const p=(i:number,side:number):P=>{const t=i/5;return [side*Math.sin(t*Math.PI)*width,.12*Math.sin(t*Math.PI)*length,t*length];};
  for(let i=0;i<5;i++) for(const side of [-1,1]) {const a=p(i,0),b=p(i,side),c=p(i+1,side),d=p(i+1,0);vertices.push(...a,...b,...c,...a,...c,...d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
  k.add(g,mat,x,y,z,1,1,1,new THREE.Euler(tilt,yaw,0,'YXZ'));
}
function fern(k:CityKit,x:number,z:number,r=1,y=0,seed=0) {
  for(let i=0;i<11;i++) {
    const a=i*2.39996+seed,l=r*(.7+(i%4)*.12),tip:P=[x+Math.sin(a)*l,y+.18+Math.cos(i)*.1,z+Math.cos(a)*l];
    k.beam('ow-frond',[x,y+.03,z],tip,.018);
    for(let j=1;j<5;j++) for(const side of [-1,1]) {
      const t=j/5,px=THREE.MathUtils.lerp(x,tip[0],t),pz=THREE.MathUtils.lerp(z,tip[2],t);
      leaf(k,px,y+.12,pz,a+side*.8,r*(.38-t*.16),r*.11,-.2);
    }
  }
}
function vine(k:CityKit,points:P[],seed=0) {
  tube(k,'ow-bark',points,.028,16);
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  for(let i=0;i<15;i++) {const p=curve.getPoint(i/15);leaf(k,p.x,p.y,p.z,i*2.4+seed,.28,.12,-.9+Math.sin(i)*.4);}
}
function ancientTrunk(k:CityKit,x:number,z:number,y:number,h:number,r:number,seed:number) {
  const g=new THREE.CylinderGeometry(r*.52,r,h,24,16),p=g.getAttribute('position');
  for(let i=0;i<p.count;i++) {const xx=p.getX(i),yy=p.getY(i),zz=p.getZ(i),u=(yy+h/2)/h,a=Math.atan2(xx,zz),f=1+.13*Math.sin(a*7+u+seed)+.04*Math.sin(a*13-u*5);p.setXYZ(i,xx*f+Math.sin(u*2+seed)*r*.3,yy,zz*f+u*u*r*.8);}
  g.computeVertexNormals();k.add(g,'ow-bark',x,y+h/2,z);
  for(let i=0;i<9;i++) {const a=i*TAU/9+seed;tube(k,'ow-bark',[[x+Math.sin(a)*r*1.4,y-.4,z+Math.cos(a)*r*1.4],[x+Math.sin(a)*r,y+h*.16,z+Math.cos(a)*r],[x+Math.sin(a)*r*.63,y+h*.48,z+Math.cos(a)*r*.63]],r*.13,18);}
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
  k.material('ow-frond','foliage','#728451',{roughness:.96,side:THREE.DoubleSide});
  k.material('ow-clay','plaster','#a18b6d',{roughness:.95});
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
  // Vast forked trunk and layered branches enclose the sanctuary in a living tree.
  // Secondary terraces stay in scenery: they do not imply an unverified route.
  for(const [x,z,r,h] of [[-20,-23,4.6,47],[20,-25,5.3,49],[-18,13,4,44],[19,11,4.5,46],[0,-38,7.5,61]] as number[][]) {
    ancientTrunk(k,x,z,-10,h,r,x*.4+z*.2);
    for(let j=0;j<5;j++) {
      const a=j*1.45+x*.1,ex=x+Math.sin(a)*8,ez=z+Math.cos(a)*8,yy=18+j*3.1;
      tube(k,'ow-bark',[[x,yy-7,z],[x+Math.sin(a)*4,yy-2,z+Math.cos(a)*4],[ex,yy,ez]],.6,18);
      k.sphere(j%2?'foliage':'leafLight',ex,yy+1,ez,6.8,3.3,6.3);
    }
  }
  for(const side of [-1,1]) {
    tube(k,'ow-bark',[[side*18,14,13],[side*12,19,7],[side*6,21,2],[0,22,-3]],.9);
    for(let j=0;j<7;j++) k.sphere(j%2?'foliage':'leafLight',side*(4+j*1.7),21+Math.sin(j)*2,10-j*5,5.1,2.1,4.6);
    for(let j=0;j<9;j++) {
      const x=side*(9.6+j%3*1.2),z=11-j*2.6;
      stone(k,'ow-moss',x,-.3,z,1.5,.7,1.2,j);
      fern(k,x,z,.75,.2,j);
      if(j%3===0) vine(k,[[x,3.4,z],[x-.3,2.3,z+.3],[x+.1,1.2,z+.5],[x-.1,.3,z+.6]],j);
    }
    // Trailing baskets soften the close timber rails, as in the field screens.
    for(const z of [13,17]) {
      const x=side*3.2;
      k.add(new THREE.LatheGeometry([new THREE.Vector2(.16,0),new THREE.Vector2(.3,.1),new THREE.Vector2(.36,.4)],12),'ow-bark',x,-.25,z);
      flowerBed(k,x,z,.7,.65,.17);
      vine(k,[[x,.2,z],[x+.14,-.4,z+.08],[x,-1.1,z+.2]],z);
    }
  }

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
  // Leaf-shaped tracery and layered sills give the sanctuary a crafted skin.
  for(const side of [-1,1]) {
    for(let j=0;j<5;j++) {
      const x=side*(2.8+j*.57),z=-13.7-j*.31;
      tube(k,'cleyra-gilt',[[x,2,z],[x+side*.22,3.2,z+.05],[x,4.4,z],[x-side*.22,3.2,z+.05],[x,2,z]],.045,16);
      k.sphere('cleyra-glass',x,3.2,z-.05,.14,.53,.06);
    }
    k.add(new THREE.LatheGeometry([new THREE.Vector2(.5,0),new THREE.Vector2(.68,.22),new THREE.Vector2(.43,.7),new THREE.Vector2(.6,.94)],18),'cleyra-gilt',side*5.1,1.2,-13.8);
    flowerBed(k,side*5.1,-13.8,1.5,1.3,2.12);
  }
  // Close blue-shingle pavilion and carved signpost: recognition at eye level.
  for(const [x,z,r] of [[-12,2,3.2],[12,-5,3.4]] as [number,number,number][]) {
    k.cylinder('ow-bark',x,2.8,z,r,5.6,r*.87); slateCap(k,x,5.4,z,r,3.9);
    k.door(x,0,z+r+.04,1.35,2.4);
    for(let j=0;j<16;j++) {const a=j*TAU/16;tube(k,'ow-bark',[[x+Math.sin(a)*r,.1,z+Math.cos(a)*r],[x+Math.sin(a)*r*.96,2.6,z+Math.cos(a)*r*.96],[x+Math.sin(a)*r*.86,5.45,z+Math.cos(a)*r*.86]],.055,10);}
    for(const yy of [.12,1.05,5.3]) torus(k,'ow-bark',x,yy,z,r*.99,.075,new THREE.Euler(Math.PI/2,0,0));
    for(const side of [-1,1]) vine(k,[[x+side*2.4,4.8,z+r*.74],[x+side*2.3,3.4,z+r*.85],[x+side*2.55,2.3,z+r*.8],[x+side*2.4,.5,z+r*.8]],x+side);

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
  // Small rope lashings and carved tread ends make the grown-wood passage
  // readable up close. The root rails retain their original open silhouette.
  for(const side of [-1,1]) {
    for(const z of [11,15,19]) {
      for(let row=0;row<5;row++) torus(k,'cleyra-gilt',side*2.8,.7+row*.045,z,.12,.018,new THREE.Euler(Math.PI/2,0,0));
      tube(k,'ow-bark',[[side*2.8,.92,z],[side*2.91,.8,z+.13],[side*2.9,.57,z+.12]],.025,8);
    }
    // Suspended garden lanterns are tucked beside the pavilions, away from the
    // sanctuary sightline and the walking path.
    const x=side*8.1,z=side<0?2:-4.6;
    tube(k,'ow-bark',[[x+side*1.4,4.5,z],[x+side*.8,5.05,z],[x,4.8,z],[x,4.25,z]],.075,16);
    for(let row=0;row<3;row++) torus(k,'cleyra-gilt',x+side*1.32,4.56+row*.06,z,.13,.02,new THREE.Euler(Math.PI/2,0,0));
    k.lantern(x,3.9,z,'#e8d4aa');
  }
  for(let i=0;i<12;i++) {
    const z=-5.5-(i+.5)*.375,y=(i+1)*.1;
    for(const side of [-1,1]) {
      k.box('ow-bark',side*2.44,y-.035,z,.06,.06,.29);
      k.box('cleyra-gilt',side*2.28,y+.006,z,.055,.012,.18);
    }
  }
  // The flat patterned path remains walkable: small inlaid leaves provide
  // craft at eye level when looking down without adding collision clutter.
  for(let i=0;i<14;i++) for(const side of [-1,1]) {
    const z=9.6-i*1.02,x=side*3.9;
    k.box('ow-bark',x,.012,z,.26,.015,.045,side*.6);
    k.box('cleyra-gilt',x+side*.09,.013,z-.1,.045,.015,.24,side*.6);
  }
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
    const wall=new THREE.LatheGeometry(profile,32),verts=wall.getAttribute('position');
    for(let i=0;i<verts.count;i++) {const px=verts.getX(i),py=verts.getY(i),pz=verts.getZ(i),a=Math.atan2(px,pz),f=1+.035*Math.sin(a*3+py)*Math.sin(a)**2;verts.setXYZ(i,px*f,py,pz*f);}
    wall.computeVertexNormals();k.add(wall,'mage-wall',x,0,z);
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
      for(let i=0;i<15;i++) {const px=x-1.4+i*.2;k.box('timber',px,.05+(i%3)*.008,z+r+.7,.185,.1,1.5+(i%4)*.03,0,.009*Math.sin(i));for(const dz of [-.58,.58]) k.add(new THREE.SphereGeometry(1,6,4),'iron',px,.11,z+r+.7+dz,.018,.008,.018);}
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
  // A continuous low woodland rise seals the bright horizon between trunks.
  // Its inner ring stays below every existing path; outer rings are scenery.
  const woodland:number[]=[],rings=[16,24,40,64],levels=[-.35,-.3,4.2,7.5];
  const terrainPoint=(ring:number,i:number):P=>{const a=i*TAU/64,r=rings[ring],h=levels[ring]+(ring>1?Math.sin(a*5)*.9+Math.cos(a*9)*.35:0);return [Math.sin(a)*r,h,-5+Math.cos(a)*r];};
  for(let ring=0;ring<3;ring++) for(let i=0;i<64;i++) {const a=terrainPoint(ring,i),b=terrainPoint(ring+1,i),c=terrainPoint(ring+1,i+1),d=terrainPoint(ring,i+1);woodland.push(...a,...b,...c,...a,...c,...d);}
  const terrain=new THREE.BufferGeometry();terrain.setAttribute('position',new THREE.Float32BufferAttribute(woodland,3));terrain.computeVertexNormals();k.add(terrain,'ow-moss',0,0,0);
  for(let i=0;i<30;i++) {const a=i*TAU/30;k.sphere(i%3?'foliage':'leafLight',Math.sin(a)*34,4.5+(i%3)*.4,-5+Math.cos(a)*34,5.3,3,5.1);}
  // The clearing is nested in dense banks and close timber, not an open lawn.
  // Additional hut backs suggest the screen's crowded village; they remain scenery.
  hut(-17,-12,3,3.2);hut(-8,-20,3.2,3.3);hut(3,-24,3.7,3.4);hut(19,9,3.1,3.1);
  for(let i=0;i<26;i++) {
    const a=i*TAU/26,x=Math.sin(a)*(15+i%3*1.6),z=-5+Math.cos(a)*(20+i%2*2);
    if(!clearOfRoute(walkable,x,z,3.3)) continue;
    k.tree(x,z,11+i%5*1.2,i%5===0?'pine':'broad');
    stone(k,'ow-moss',x,-.4,z,2.4,1.3,2.3,i*.7);
    for(let j=0;j<3;j++) {const xx=x+Math.sin(j*2.4)*1.6,zz=z+Math.cos(j*2.4)*1.6;if(clearOfRoute(walkable,xx,zz,1)) fern(k,xx,zz,.9,.1,i+j);}
  }
  for(const [x,z,r] of [[-10.5,11,2.8],[10.8,7,2.3],[-8.9,-5,1.6],[10.2,-9,1.5],[-3,-18,2.1]] as number[][]) {
    if(!clearOfRoute(walkable,x,z,r)) continue;
    stone(k,'ow-moss',x,-.5,z,r,.95,r*.8,x);
    for(let j=0;j<7;j++) {const a=j*2.4,xx=x+Math.sin(a)*r*.8,zz=z+Math.cos(a)*r*.7;if(clearOfRoute(walkable,xx,zz,.7)) fern(k,xx,zz,.65,.1,j);}
  }
  for(const side of [-1,1]) {
    vine(k,[[side*2.65,5,-4.6],[side*2.9,3.8,-4.2],[side*2.5,2.4,-4],[side*2.7,.4,-4]],side);
    k.box('timber',side*2.35,.45,-3.8,.7,.9,.7,.12*side);
    for(let j=0;j<4;j++) k.box('ow-bark',side*2.35,.15+j*.2,-3.42,.75,.045,.05);
    const x=side*3.55;
    k.add(new THREE.LatheGeometry([new THREE.Vector2(.15,0),new THREE.Vector2(.3,.13),new THREE.Vector2(.35,.43),new THREE.Vector2(.2,.65)],16),'ow-clay',x,0,-2.6);
    torus(k,'ow-clay',x,.65,-2.6,.2,.045,new THREE.Euler(Math.PI/2,0,0));
  }
  // Roots, leaf litter and rough cut edges are outside the navigable dirt strip.
  for(let i=0;i<42;i++) {
    const x=Math.sin(i*2.4)*(8+i%4*1.4),z=12-(i%17)*1.8;
    if(clearOfRoute(walkable,x,z,.5)) {leaf(k,x,.025,z,i,.3,.11,-.03,'ow-lilac');if(i%3===0) fern(k,x,z,.45,0,i);}
  }

  // The pond walk has visible bearer beams and handmade nail patterns; these
  // sit flush with the existing boards and do not change the route height.
  for(let i=0;i<34;i++) {
    const z=1.3-i*.46;
    for(const x of [4.65,7.02]) {
      k.add(new THREE.CylinderGeometry(.025,.025,.008,6),'iron',x,.005,z);
      if(i%6===0) k.box('ow-bark',x,-.32,z,.14,.34,.16);
    }
    if(i%6===0) k.box('ow-bark',5.85,-.34,z,3.45,.16,.17);
  }
  // Slender reeds grow in the far bank, leaving the source's small pond open.
  for(let i=0;i<22;i++) {
    const x=9.15+(i%4)*.38,z=-8.9+Math.floor(i/4)*.54,h=.5+(i%5)*.13;
    if(!clearOfRoute(walkable,x,z,.6)) continue;
    k.beam('ow-frond',[x,-.24,z],[x+.06,h,z+.04],.018);
    leaf(k,x,.12,z,i*2.4,h*.7,.07,-1.1);
    if(i%3===0) k.add(new THREE.CylinderGeometry(.035,.04,.18,6),'mage-thatch',x+.06,h-.03,z+.04);
  }
  for(const side of [-1,1]) {
    // Knotted porch ties and carved grain distinguish the face-like hut from
    // its low plaster neighbors without adding any visible answer labels.
    for(let row=0;row<5;row++) torus(k,'mage-thatch-light',side*3.15,3.67+row*.05,-3.75,.18,.018,new THREE.Euler(Math.PI/2,0,0));
    k.beam('ow-bark',[side*3.15,3.55,-3.75],[side*2.45,4.05,-4.35],.1);
    for(let i=0;i<7;i++) k.box('mage-thatch-light',side*.68+(i%2?.13:-.13),2.45+i*.13,-4.07,.015,.11,.012,0,.14*side);
  }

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
      if(i%3===0) {for(const ly of [.22,.74]) {const band=at([-w/2+.16+i*.23,yy+bh*ly,.83]);k.box('library-gold',...band,.16,.025,.02,angle);}}
      if(i%4===1) {const label=at([-w/2+.16+i*.23,yy+bh*.5,.834]);k.box('book-sand',...label,.1,.12,.015,angle);}
      if(i%6===0) {const top=at([-w/2+.16+i*.23,yy+.08+bh,.57]);k.box('book-sand',...top,.14,.015,.46,angle);}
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
  // Heavy curved masonry surrounds the shelves and continues down into the water.
  k.add(new THREE.CylinderGeometry(23,23,20,64,1,true,Math.PI*.3,Math.PI*1.4),'library-dark',0,8,-7.5);
  for(let row=0;row<10;row++) for(let j=0;j<35;j++) {
    const a=-Math.PI*.64+(j+(row%2)*.5)*Math.PI*1.28/35,r=21.9;
    k.box(row%3?'library-dark':'library-stone',Math.sin(a)*r,row*1.45-.9,-7.5-Math.cos(a)*r,2.25,1.39,1.05,-a);
  }
  // Buttressed platform and lower channels give the bridge a believable mass.
  for(let j=0;j<14;j++) {const a=j*TAU/14,x=Math.sin(a)*5.55,z=-7.5+Math.cos(a)*5.55;k.box('library-dark',x,-2.4,z,.75,3.7,1.35,a);k.box('library-stone',x,-.45,z,1.15,.3,1.7,a);}
  for(const s of [-1,1]) {
    k.box('library-dark',s*10,-2.7,-11,6,2.7,22);
    for(let z=-20;z<1;z+=3.2) {k.arch('library-stone',s*10,-2,z,2.4,2.1,.65);k.box('trim',s*10,.15,z,3.1,.25,.9);}
  }
  for(const r of [2.3,3.5,5.1]) torus(k,'library-gold',0,.012,-7.5,r,.014,new THREE.Euler(Math.PI/2,0,0));
  for(let i=0;i<24;i++) {const a=i*TAU/24;k.box('library-dark',Math.sin(a)*4.1,.013,-7.5+Math.cos(a)*4.1,.035,.018,1.1,a);}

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
    for(let f=0;f<8;f++) {const fa=f*TAU/8;k.cylinder('trim',p[0]+Math.sin(fa)*.43,6,p[2]+Math.cos(fa)*.43,.025,11.5);}
    const corbel=local(x,0,z,-a,[0,5.85,2.55]);
    k.box('library-dark',...corbel,2.6,.45,3,-a);
    for(const dx of [-1.25,1.25]) {const q=local(x,0,z,-a,[dx,5.35,2.7]);k.box('trim',...q,.35,.65,2.25,-a);}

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
  // Original shallow relief work: coiling anatomy, fin-like shapes and small
  // carved scales support the screen's serpent silhouette without a copied image.
  for(let i=0;i<36;i++) {
    const t=i/35,y=1.7+t*9.1,x=Math.sin(t*Math.PI*2.2)*1.55;
    k.add(new THREE.ConeGeometry(.15,.42,5),'trim',x+.34,y,-22.06,1,1,.35,new THREE.Euler(0,0,-.65+Math.sin(t*6)*.25));
    k.sphere('library-stone',x,y,-22.15,.22,.15,.08);
  }
  for(const side of [-1,1]) {
    tube(k,'trim',[[side*.8,6,-22.18],[side*2.7,7.2,-22.18],[side*3.1,9.7,-22.2],[side*1.2,8.8,-22.18]],.1,18);
    for(let i=0;i<5;i++) tube(k,'library-stone',[[side*1.2,6.4+i*.3,-22.12],[side*(2.9-i*.26),8.8-i*.25,-22.1]],.055,8);
    for(let i=0;i<9;i++) k.box('trim',side*3.28,1.5+i*1.23,-22.35,.24,.24,.12,0,Math.PI/4);
  }
  k.sphere('library-dark',-.96,11.27,-21.99,.055,.045,.035);
  // Stone-framed reading recesses and ladders remain outside the central route.
  for(const side of [-1,1]) {
    const x=side*9.3,z=-14.5;
    k.box('library-wood',x,.92,z,3,.16,1.6,.13*side);
    for(const dx of [-1.2,1.2]) for(const dz of [-.6,.6]) k.box('library-wood',x+dx,.45,z+dz,.12,.9,.12);
    for(let j=0;j<6;j++) {const yy=1.05+j*.105;k.box(j%2?'book-rust':'book-sand',x-.65,yy,z,.62,.09,.8,.08*j);}
    k.box('book-sand',x+.6,1.04,z,.72,.035,.6,.12,side*.12);
    k.box('library-wood',x+.6,.89,z,.82,.17,.68,.12,side*.12);
    const lx=side*12,lz=-18.3;
    k.beam('library-wood',[lx-.55,0,lz+1],[lx-.55,7,lz],.09);
    k.beam('library-wood',[lx+.55,0,lz+1],[lx+.55,7,lz],.09);
    for(let j=0;j<17;j++) {const y=.25+j*.39;k.beam('library-wood',[lx-.55,y,lz+1-y/7],[lx+.55,y,lz+1-y/7],.075);}
  }

  // Stone lift apparatus visible in the left side alcove.
  k.box('library-dark',-13,1.6,2,7,7,7);
  k.box('library-stone',-13,2.2,5.6,3.6,4.4,2.9);
  for(const s of [-1,1]) for(let i=0;i<6;i++) k.box('trim',-13+s*1.62,4.46,4.3+i*.44,.13,.07,.29);
  k.box('trim',-13,4.46,5.65,3.1,.07,.1);
  k.arch('trim',-9,0,2.2,2.4,5.3,.45);
  k.beam('timber',[-8.2,.1,4.8],[-7.7,3.9,4.6],.13);
  for(const x of [-13.6,-12.4]) k.beam('iron',[x,1.2,3.5],[x,1.6,4],.08);
  for(const r of [.45,.9,1.3]) torus(k,'library-dark',-13,4.51,5.6,r,.035,new THREE.Euler(Math.PI/2,0,0));
  for(let j=0;j<12;j++) {const a=j*TAU/12;k.box('library-gold',-13+Math.sin(a)*1.08,4.54,5.6+Math.cos(a)*1.08,.12,.025,.24,a);}
  for(const side of [-1,1]) {
    k.box('library-stone',-13+side*2.3,2.6,4.4,.6,5.2,1.2);
    for(let i=0;i<10;i++) k.box('library-dark',-13+side*2.3,.3+i*.49,5.04,.3,.12,.08);
    k.cylinder('iron',-13+side*2.3,2.7,4.7,.045,4.8);
  }
  k.box('library-stone',-8.7,1.7,3.4,.8,1.1,.6);
  k.beam('iron',[-8.7,1.7,3.8],[-8.4,2.5,4.1],.065);
  k.sphere('library-gold',-8.4,2.5,4.1,.12);

  // Narrow joints, chipped edge courses and inset studs give the curved bridge
  // scale without reducing its usable width or lifting the walking surface.
  for(let i=0;i<bridge.length-1;i++) {
    const a=bridge[i],b=bridge[i+1],length=Math.hypot(b[0]-a[0],b[2]-a[2]),yaw=Math.atan2(b[0]-a[0],b[2]-a[2]);
    const steps=Math.ceil(length/.9);
    for(let j=0;j<steps;j++) {
      const t=(j+.5)/steps,x=THREE.MathUtils.lerp(a[0],b[0],t),z=THREE.MathUtils.lerp(a[2],b[2],t);
      k.box('library-dark',x,.007,z,2.3,.012,.022,yaw);
      for(const side of [-1,1]) k.add(new THREE.CylinderGeometry(.042,.042,.014,8),'library-gold',
        x+Math.cos(yaw)*side*.96,.014,z-Math.sin(yaw)*side*.96);
    }
  }
  for(const side of [-1,1]) {
    // Paired hanging chains bring the vertical scale down toward the bridge.
    // They are tucked beside the original gallery, not across the visitor.
    const x=side*7.3,z=-5.5;
    const postX=x+side*.85;
    k.cylinder('library-stone',postX,1.9,z,.28,7.8,.22);
    for(const yy of [-1.6,3.1,5.65]) k.cylinder('library-gold',postX,yy,z,.32,.1);
    k.beam('library-gold',[postX,5.72,z],[x,5.72,z],.08);
    k.beam('library-gold',[postX,5.13,z],[x,5.72,z],.045);
    for(let link=0;link<12;link++) torus(k,'library-gold',x,5.7-link*.14,z,.085,.019,
      new THREE.Euler(0,link%2?Math.PI/2:0,0),.65,1);
    k.lantern(x,3.72,z,'#ffd08a');
    const bx=side*9.3+.6,bz=-14.5;
    // Two sloped page blocks and a dark gutter resolve the existing reading
    // desk's book at close range. Lines are abstract, never copied text.
    for(const pageSide of [-1,1]) {
      k.box('book-sand',bx+pageSide*.19,1.085,bz,.37,.024,.53,0,pageSide*.13);
      for(let line=0;line<7;line++) k.box('book-charcoal',bx+pageSide*.19,1.111,bz-.19+line*.06,
        .24-line%3*.025,.006,.008);
    }
    k.box('library-wood',bx,1.115,bz,.016,.012,.55);
  }
  // Fine concentric tooling and interrupted radial marks reinforce the central
  // platform's circular, water-worn character rather than adding furnishings.
  for(let i=0;i<36;i++) {
    const a=i*TAU/36;
    if(i%5===0) continue;
    k.box('library-gold',Math.sin(a)*4.65,.023,-7.5+Math.cos(a)*4.65,.035,.012,.16,a);
    const x=Math.sin(a)*6.16,z=-7.5+Math.cos(a)*6.16;
    k.box('library-dark',x,-.3,z,.025,.4,.08,a);
  }

  return {spawn:{x:0,z:17,yaw:0,pitch:.03},walkable,
    landmarks:[{id:'bridge',name:'Library bridge',note:'A curved stone approach above dark water.',x:-2,z:8},{id:'platform',name:'The relief platform',note:'A circular landing faces the tall carved panel and book-lined galleries.',x:0,z:-7},{id:'lift',name:'Water machinery',note:'A patterned stone lift block sits in the side chamber.',x:-3,z:-4.5}],
    sky:'#151c20',fog:'#35413f',light:'#d4d4bd',ambient:1.0,weather:'none',indoor:true,water:true};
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
  // Deep violet enclosing masses and nested vaults close the small settlement.
  // These are restrained inferred backfaces, not additional named game locations.
  for(const side of [-1,1]) {
    stone(k,'terra-dark',side*25,5,-6,7.5,15,21,side*2);
    stone(k,'terra-purple',side*23,-1,13,9,6,8,side*3);
    tube(k,'terra-red',[[side*21,-2,12],[side*22,6,4],[side*23,16,-6],[side*20,25,-20]],.85,32);
  }
  stone(k,'terra-dark',0,6,-34,26,18,7,2.1);
  for(let i=0;i<4;i++) {
    const z=-24+i*5;
    tube(k,'terra-purple',[[-23,1,z+12],[-22,14,z+6],[-13,21+i,z],[0,24+i,z-4],[13,22+i,z],[23,14,z+6],[24,1,z+12]],.55+i*.08,48);
    tube(k,'terra-red',[[-22,4,z+12],[-20,14,z+6],[-12,20+i,z],[0,22+i,z-4],[12,20+i,z],[22,14,z+6]],.12,44);
  }
  const mineralWindow=(x:number,y:number,z:number,w:number,h:number)=> {
    const shape=new THREE.Shape();shape.moveTo(0,-h/2);shape.bezierCurveTo(-w*.7,-h*.15,-w*.5,h*.3,0,h/2);shape.bezierCurveTo(w*.5,h*.3,w*.7,-h*.15,0,-h/2);
    k.add(new THREE.ShapeGeometry(shape,16),'terra-cyan',x,y,z,1,1,1);
    tube(k,'terra-pale',[[x,y-h/2,z+.04],[x-w*.44,y-h*.1,z+.04],[x-w*.3,y+h*.3,z+.04],[x,y+h/2,z+.04],[x+w*.3,y+h*.3,z+.04],[x+w*.44,y-h*.1,z+.04],[x,y-h/2,z+.04]],.065,24);
    k.beam('terra-purple',[x,y-h*.4,z+.08],[x,y+h*.4,z+.08],.045);
    for(const dy of [-.2,.2]) k.beam('terra-purple',[x-w*.34,y+dy*h,z+.08],[x+w*.34,y+dy*h,z+.08],.035);
  };
  // Dark, segmented eaves over deep maroon webs give Terra its alien anatomy.
  const ribFacade=(x:number,z:number,w:number,h:number)=> {
    k.sphere('terra-dark',x,h*.48,z,w*.56,h*.6,2.45);
    for(const side of [-1,1]) mineralWindow(x+side*w*.32,h*.46,z+2.1,.95,h*.27);
    // Short overlapping shell ribs and seams wrap around the actual body.
    for(let j=0;j<13;j++) {
      const a=-1.4+j*2.8/12,xx=Math.sin(a)*w*.55,zz=Math.cos(a)*2.45;
      tube(k,j%3?'terra-red':'terra-purple',[[x+xx*.83,.1,z+zz*.8],[x+xx,h*.28,z+zz],[x+xx*.9,h*.63,z+zz*.95],[x+xx*.6,h*.95,z+zz*.7]],.055+j%3*.015,16);
    }
    for(let j=0;j<9;j++) {torus(k,'terra-red',x,h*.32+j*.14,z,1.7,.055,new THREE.Euler(Math.PI/2,0,0),w*.19,1.3);}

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
  // Close bank grooves, pale joints, and tiny mineral seams add scale to the pool.
  for(let i=0;i<48;i++) {
    const a=i*TAU/48,x=1+Math.sin(a)*6.2,z=-1.9+Math.cos(a)*8.2;
    tube(k,'terra-red',[[x-Math.sin(a)*.3,-.6,z-Math.cos(a)*.3],[x,.06,z],[x+Math.sin(a)*.05,.12,z+Math.cos(a)*.05]],.028,8);
  }
  for(const [x,z] of [[-12,-13],[12,-12],[-12,9],[12,11]]) {
    for(let j=0;j<3;j++) k.add(new THREE.ConeGeometry(.08+j*.02,.28+j*.13,5),'terra-cyan',x+j*.17,.15+j*.04,z,1,1,1,new THREE.Euler(.14*j,0,.18*j));
    tube(k,'terra-pale',[[x-.5,.08,z-.1],[x,.14,z],[x+.6,.09,z+.1]],.045,10);
  }
  for(const side of [-1,1]) {
    for(let j=0;j<9;j++) {
      const z=-13+j*2.5,x=side<0?-11.15:11.7;
      tube(k,'terra-purple',[[x,-.1,z],[x+side*.5,.55,z+.2],[x+side*.9,.9,z+.3]],.16,9);
      tube(k,'terra-red',[[x,.02,z],[x+side*.4,.55,z+.2],[x+side*.7,.72,z+.25]],.04,8);
    }
  }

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
  // Fine pale sutures join the broad red/purple shell ribs. Their scale and
  // restrained glow make the alien construction legible from the pond walk.
  for(const [x,z,w,h] of [[5,-19,12,8],[16.8,3,8,6.3],[-15,-2,7.5,6]]) {
    for(const side of [-1,1]) {
      // Use the same centerline and radius as ribFacade's large side ribs.
      // A fixed facade Z would detach these seams from the curved shell.
      const rib=new THREE.CatmullRomCurve3([
        new THREE.Vector3(x+side*w*.5,-.4,z+2.5),
        new THREE.Vector3(x+side*w*.55,h*.5,z+2.4),
        new THREE.Vector3(x+side*w*.36,h,z+2.2),
      ]);
      for(let row=0;row<5;row++) {
        const t=(row+.75)/5,center=rib.getPointAt(t),tangent=rib.getTangentAt(t);
        const front=new THREE.Vector3(0,0,1).addScaledVector(tangent,-tangent.z).normalize();
        const around=new THREE.Vector3().crossVectors(tangent,front).normalize();
        // The parent tube has seven radial sides: inset into its facet faces,
        // rather than attaching to the circumscribed .85-radius circle.
        const seam=[-.34,0,.34].map(a=>center.clone().addScaledVector(front,Math.cos(a)*.78)
          .addScaledVector(around,Math.sin(a)*.78).toArray() as P);
        tube(k,'terra-pale',seam,.025,8);
        const bead=center.clone().addScaledVector(front,.83);
        k.add(new THREE.IcosahedronGeometry(.055,0),'terra-cyan',bead.x,bead.y,bead.z);
      }
    }
  }
  // Shallow mineral plates stay outside the walking rectangles, following the
  // existing pool bank rather than inventing a second luminous river.
  for(let i=0;i<28;i++) {
    const a=i*TAU/28,x=1+Math.sin(a)*6.62,z=-1.9+Math.cos(a)*8.62;
    if(!clearOfRoute(walkable,x,z,.36)) continue;
    k.add(new THREE.OctahedronGeometry(1,0),'terra-purple',x,.05,z,.34,.07,.22,new THREE.Euler(.07,a,.04));
    k.beam('terra-pale',[x-Math.cos(a)*.21,.12,z+Math.sin(a)*.21],[x+Math.cos(a)*.21,.12,z-Math.sin(a)*.21],.018);
  }
  // Nested crown segments and short connective veins enrich the green gateway
  // while its single green aperture remains the main focal shape.
  for(const side of [-1,1]) for(let i=0;i<9;i++) {
    const y=1+i*.49,x=gx+side*(2.53-.06*i);
    k.add(new THREE.OctahedronGeometry(1,0),'terra-pale',x,y,gz+.34,.1,.19,.06,new THREE.Euler(0,0,side*.3));
    tube(k,'terra-red',[[x,y,gz+.2],[x+side*.18,y+.13,gz+.13],[x+side*.28,y+.23,gz+.03]],.023,8);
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
