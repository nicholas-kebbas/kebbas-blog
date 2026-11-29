import * as THREE from 'three';

/** Original procedural atlases: no extracted game artwork or additional requests. */
export function createBarkTextures() {
  const size=256, pixels=new Uint8Array(size*size*4), normals=new Uint8Array(size*size*4);
  const hash=(x:number,y:number)=>{const value=Math.sin(x*127.1+y*311.7)*43758.5453;return value-Math.floor(value);};
  const noise=(x:number,y:number)=>{
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix,iy),hash(ix+1,iy),u),THREE.MathUtils.lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v);
  };
  const relief=(x:number,y:number)=> {
    const bend=Math.sin(y*.031)*3.2+(noise(x*.025,y*.02)-.5)*11;
    const grain=noise((x+bend)*.17,y*.026),fissure=Math.pow(Math.abs(Math.sin((x+bend)*.19+grain*3.2)),.38);
    const plates=noise(x*.045,y*.07),fine=noise(x*.8,y*.45);
    return fissure*.42+grain*.24+plates*.18+fine*.08;
  };
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const i=(y*size+x)*4,h=relief(x,y),v=63+h*122;
    pixels.set([v,v*.89,v*.73,255],i);
    const n=new THREE.Vector3((relief(x-1,y)-relief(x+1,y))*1.9,(relief(x,y-1)-relief(x,y+1))*1.9,1).normalize();
    normals.set([(n.x*.5+.5)*255,(n.y*.5+.5)*255,(n.z*.5+.5)*255,255],i);
  }
  const make=(data:Uint8Array,srgb=false)=>{const t=new THREE.DataTexture(data,size,size);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;};
  return {map:make(pixels,true),normalMap:make(normals)};
}

export function createLeafTexture() {
  const size=128,pixels=new Uint8Array(size*size*4);
  let seed=912;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  // Individually tapered leaves with veins and gaps between each small spray.
  for(let leaf=0;leaf<34;leaf++) {
    const cx=14+random()*100,cy=14+random()*100,a=random()*Math.PI*2,l=6+random()*9,w=l*.38,shade=115+random()*95;
    for(let y=Math.max(0,Math.floor(cy-l));y<Math.min(size,cy+l);y++)for(let x=Math.max(0,Math.floor(cx-l));x<Math.min(size,cx+l);x++) {
      const dx=x-cx,dy=y-cy,u=dx*Math.cos(a)+dy*Math.sin(a),v=-dx*Math.sin(a)+dy*Math.cos(a);
      if(Math.abs(u)>l||Math.abs(v)>w*(1-Math.abs(u/l))**.6)continue;
      const i=(y*size+x)*4,vein=Math.abs(v)<.4?1.15:1;
      pixels.set([shade*.71*vein,shade*vein,shade*.54*vein,255],i);
    }
  }
  const texture=new THREE.DataTexture(pixels,size,size);texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.needsUpdate=true;return texture;
}

/** A sparse fir spray gives the conifers individual needles and open branch
 * edges instead of opaque stacked cones. Generated locally, no asset request. */
export function createNeedleTexture() {
  const size=128,pixels=new Uint8Array(size*size*4);
  const line=(ax:number,ay:number,bx:number,by:number,color:number[],width=1)=>{
    const steps=Math.ceil(Math.hypot(bx-ax,by-ay)*1.5);
    for(let i=0;i<=steps;i++) {
      const t=i/steps,x=Math.round(ax+(bx-ax)*t),y=Math.round(ay+(by-ay)*t);
      for(let dy=-width;dy<=width;dy++)for(let dx=-width;dx<=width;dx++) {
        const xx=x+dx,yy=y+dy;if(xx<0||xx>=size||yy<0||yy>=size)continue;
        pixels.set([...color,255],(yy*size+xx)*4);
      }
    }
  };
  line(64,120,64,12,[94,103,63]);
  for(let tier=0;tier<8;tier++)for(const side of [-1,1]) {
    const sy=113-tier*12,ex=64+side*(48-tier*4.6),ey=sy-25;
    line(64,sy,ex,ey,[92,112,69],0);
    for(let i=0;i<9;i++) {
      const t=(i+1)/10,x=64+(ex-64)*t,y=sy+(ey-sy)*t;
      const green=123+(i%3)*17;
      line(x,y,x-side*3,y-10,[green*.62,green,green*.69],0);
      line(x,y,x+side*8,y-3,[green*.72,green+8,green*.64],0);
    }
  }
  const texture=new THREE.DataTexture(pixels,size,size);texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.needsUpdate=true;
  return texture;
}
