import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CityLayout } from './city-kit';

/** Small, location-specific motion layers. No invented creatures, magical
 * fireflies or perpetual snow. All resources belong to the active visit. */
export function createCityAtmosphere(id:string,layout:CityLayout) {
  const group=new THREE.Group();group.name='Local atmosphere';
  const disposals:Array<()=>void>=[],updates:Array<(time:number)=>void>=[];
  let disposed=false;
  const random=(n:number)=>{const s=Math.sin(n*127.1+91.7)*43758.5453;return s-Math.floor(s);};
  const bounds=layout.walkable.reduce((b,r)=>({minX:Math.min(b.minX,r.minX),maxX:Math.max(b.maxX,r.maxX),minZ:Math.min(b.minZ,r.minZ),maxZ:Math.max(b.maxZ,r.maxZ)}),{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity});

  if(layout.indoor||id==='madain-sari') {
    const count=100,positions=new Float32Array(count*3),seeds=new Float32Array(count);
    for(let i=0;i<count;i++) {
      positions.set([THREE.MathUtils.lerp(bounds.minX,bounds.maxX,random(i)),.5+random(i+140)*7,THREE.MathUtils.lerp(bounds.minZ,bounds.maxZ,random(i+350))],i*3);
      seeds[i]=random(i+930);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('seed',new THREE.BufferAttribute(seeds,1));
    const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},tint:{value:new THREE.Color(layout.indoor?'#b6ad87':'#d8c397')}},
      vertexShader:`attribute float seed;uniform float time;varying float fade;
        void main(){vec3 p=position;p.x+=sin(time*.12+seed*21.)*.35;p.y+=sin(time*.18+seed*13.)*.25;
          vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(45./max(1.,-mv.z),1.,3.);fade=(1.-smoothstep(8.,28.,-mv.z))*(.15+seed*.2);}`,
      fragmentShader:`uniform vec3 tint;varying float fade;void main(){float a=(1.-smoothstep(.12,.5,length(gl_PointCoord-.5)))*fade;gl_FragColor=vec4(tint,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    const dust=new THREE.Points(geometry,material);dust.frustumCulled=false;group.add(dust);
    updates.push(time=>{material.uniforms.time.value=time;});disposals.push(()=>{geometry.dispose();material.dispose();});
  }

  if(layout.weather==='rain') {
    // Splashes live on the actual walking surfaces, including stepped courts.
    const parts:THREE.BufferGeometry[]=[];
    for(let i=0;i<70;i++) {
      const region=layout.walkable[i%layout.walkable.length],x=THREE.MathUtils.lerp(region.minX+.25,region.maxX-.25,random(i+250)),z=THREE.MathUtils.lerp(region.minZ+.25,region.maxZ-.25,random(i+400));
      const y=layout.heightAt?.(x,z)??0,plane=new THREE.PlaneGeometry(.48,.48);plane.rotateX(-Math.PI/2);plane.translate(x,y+.035,z);
      plane.setAttribute('seed',new THREE.Float32BufferAttribute(Array(plane.attributes.position.count).fill(random(i+30)),1));parts.push(plane);
    }
    const geometry=mergeGeometries(parts,false)!;parts.forEach(g=>g.dispose());
    const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,uniforms:{time:{value:0}},
      vertexShader:'attribute float seed;varying vec2 vUv;varying float phase;uniform float time;void main(){vUv=uv;phase=fract(time*.85+seed*7.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 vUv;varying float phase;void main(){float r=length(vUv-.5);float ring=1.-smoothstep(.01,.035,abs(r-phase*.45));
        gl_FragColor=vec4(.42,.54,.59,ring*(1.-phase)*.2);}`,
    });
    const splashes=new THREE.Mesh(geometry,material);splashes.name='Rain rings on paving';group.add(splashes);
    updates.push(time=>{material.uniforms.time.value=time;});disposals.push(()=>{geometry.dispose();material.dispose();});

    // Low transparent billboards suggest rain haze. The fragment fades to zero
    // at every edge, with depth testing intact so walls still occlude it.
    const hazeGeometry=new THREE.InstancedBufferGeometry();
    const quad=new THREE.PlaneGeometry(1,1);hazeGeometry.index=quad.index?.clone()??null;
    hazeGeometry.setAttribute('position',quad.attributes.position.clone());hazeGeometry.setAttribute('uv',quad.attributes.uv.clone());quad.dispose();
    const centers=new Float32Array(8*3),sizes=new Float32Array(8*2);
    for(let i=0;i<8;i++){centers.set([(i%2?1:-1)*(7+random(i)*8),.9,-7-i*5],i*3);sizes.set([12+random(i+20)*8,2.2],i*2);}
    hazeGeometry.setAttribute('center',new THREE.InstancedBufferAttribute(centers,3));hazeGeometry.setAttribute('size',new THREE.InstancedBufferAttribute(sizes,2));hazeGeometry.instanceCount=8;
    const hazeMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},tint:{value:new THREE.Color(layout.fog)}},
      vertexShader:'attribute vec3 center;attribute vec2 size;uniform float time;varying vec2 vUv;varying float seed;void main(){vUv=uv;seed=center.z;vec4 mv=viewMatrix*vec4(center+vec3(sin(time*.1+seed)*.8,0.,0.),1.);mv.xy+=position.xy*size;gl_Position=projectionMatrix*mv;}',
      fragmentShader:`varying vec2 vUv;varying float seed;uniform float time;uniform vec3 tint;void main(){vec2 p=vUv-.5;float edge=exp(-dot(p*vec2(3.,4.),p*vec2(3.,4.)))*(1.-smoothstep(.34,.5,abs(p.x)))*(1.-smoothstep(.3,.5,abs(p.y)));
        float wisps=.6+.4*sin(vUv.x*17.+sin(vUv.y*11.+seed)+time*.2);gl_FragColor=vec4(tint,edge*wisps*.075);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    const haze=new THREE.Mesh(hazeGeometry,hazeMaterial);haze.frustumCulled=false;group.add(haze);
    updates.push(time=>{hazeMaterial.uniforms.time.value=time;});disposals.push(()=>{hazeGeometry.dispose();hazeMaterial.dispose();});
  }
  return {group,update(time:number){if(!disposed)updates.forEach(fn=>fn(Number.isFinite(time)?time:0));},dispose(){if(disposed)return;disposed=true;disposals.forEach(fn=>fn());group.removeFromParent();group.clear();}};
}
