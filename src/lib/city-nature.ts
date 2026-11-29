import * as THREE from 'three';

/** Original procedural atlases: no extracted game artwork or additional requests. */
export function createBarkTextures() {
  const size=256, pixels=new Uint8Array(size*size*4), normals=new Uint8Array(size*size*4);
  const relief=(x:number,y:number)=> {
    const bend=Math.sin(y*.041)*2.2+Math.sin(y*.12+x*.015)*.7;
    return Math.pow(Math.abs(Math.sin((x+bend)*.24)),.32)*.68+Math.sin(x*1.13+y*.48)*.055+Math.sin(x*.72-y*.87)*.025;
  };
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const i=(y*size+x)*4,h=relief(x,y),v=75+h*98;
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
