import * as THREE from 'three';
import { createAlexandriaMaterials } from './alexandria-materials';
import { CityKit } from './city-kit';
import { buildUrbanCity } from './city-worlds-urban';
import { buildRuralCity } from './city-worlds-rural';
import { buildOtherworldCity } from './city-worlds-otherworld';
import { buildFF678City } from './city-worlds-ff678';
import { buildOtherJRPGCity } from './city-worlds-jrpg';
import { createCityAtmosphere } from './city-atmosphere';

/** One source-based vignette is constructed per visit. No 12-world preload. */
export async function createCityScene(id:string,signal:AbortSignal) {
  const surfaces=await createAlexandriaMaterials(signal);
  const kit=new CityKit(surfaces.materials),scene=new THREE.Scene();
  const owned:Array<()=>void>=[()=>surfaces.dispose(),()=>kit.dispose()];
  let disposed=false;
  const dispose=()=>{if(disposed)return;disposed=true;owned.reverse().forEach(fn=>fn());scene.clear();};
  try {
    const layout=buildUrbanCity(id,kit)??buildRuralCity(id,kit)??buildOtherworldCity(id,kit)??buildFF678City(id,kit)??buildOtherJRPGCity(id,kit);
    if(!layout)throw new Error(`Unknown city ${id}`);
    signal.throwIfAborted();
    scene.add(kit.finish());scene.background=new THREE.Color(layout.sky);
    const atmosphere=createCityAtmosphere(id,layout);scene.add(atmosphere.group);owned.push(()=>atmosphere.dispose());
    scene.fog=new THREE.FogExp2(layout.fog,layout.indoor ? .012 : .0045);
    scene.add(new THREE.HemisphereLight(layout.light,layout.indoor?'#282019':'#494638',layout.ambient??.8));
    const key=new THREE.DirectionalLight(layout.light,layout.indoor ? .7 : 2.6);
    key.position.set(-24,45,22);key.target.position.set(0,0,-8);key.castShadow=true;
    key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-50,right:50,top:55,bottom:-50,near:1,far:150});
    key.shadow.bias=-.0002;key.shadow.normalBias=.07;key.shadow.camera.updateProjectionMatrix();
    scene.add(key,key.target);owned.push(()=>key.shadow.dispose());
    const fill=new THREE.DirectionalLight(layout.fog,.4);fill.position.set(32,12,-35);scene.add(fill);
    if(!layout.indoor){
      const sky=new THREE.Mesh(new THREE.SphereGeometry(250,32,20),new THREE.ShaderMaterial({
        side:THREE.BackSide,depthWrite:false,
        uniforms:{zenith:{value:new THREE.Color(layout.sky)},horizon:{value:new THREE.Color(layout.fog)},clouds:{value:id==='bran-bal'?0:1},time:{value:0}},
        vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec3 v;uniform vec3 zenith;uniform vec3 horizon;uniform float clouds;uniform float time;
          float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
          float fbm(vec2 p){float r=0.,a=.5;for(int i=0;i<5;i++){r+=a*noise(p);p=mat2(.8,.6,-.6,.8)*p*2.03+17.;a*=.5;}return r;}
          void main(){vec3 d=normalize(v);float h=pow(clamp(d.y,0.,1.),.45);vec3 c=mix(horizon,zenith,h);
            vec2 p=d.xz/max(.2,d.y+.28)*2.5+vec2(time*.004,time*.001);
            float n=fbm(p+vec2(fbm(p*.5),fbm(p*.5+13.))*1.6);
            float density=smoothstep(.44,.7,n)*smoothstep(.01,.25,d.y)*clouds;
            float silver=clamp((n-fbm(p+vec2(.07,.035)))*4.+.5,0.,1.);
            c=mix(c,mix(horizon*.63,horizon*1.25,silver),density*.8);
            gl_FragColor=vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }));scene.add(sky);kit.animate(time=>{sky.material.uniforms.time.value=time;});owned.push(()=>{sky.geometry.dispose();sky.material.dispose();});
    }
    // Subdued distant terrain gives the bounded street a setting. These contours
    // are authored atmospheric context, never a navigable or surveyed game map.
    if(['alexandria','dali','lindblum','madain-sari','conde-petie'].includes(id)) {
      for(let layer=0;layer<3;layer++) {
        const radius=115+layer*32,points:number[]=[],indices:number[]=[];
        for(let i=0;i<=128;i++) {
          const a=i/128*Math.PI*2,h=3+Math.sin(a*5+layer)*6+Math.sin(a*11)*2+layer*4;
          points.push(Math.sin(a)*radius,-40,Math.cos(a)*radius,Math.sin(a)*radius,h,Math.cos(a)*radius);
          if(i<128)indices.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);
        }
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();
        const color=new THREE.Color(layout.fog).multiplyScalar(.45+layer*.15);
        const m=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});const hills=new THREE.Mesh(g,m);scene.add(hills);owned.push(()=>{g.dispose();m.dispose();});
      }
    }
    let rain:THREE.LineSegments|undefined;
    if(layout.weather==='rain'){
      const count=650,positions=new Float32Array(count*6),seeds=new Float32Array(count*3);
      for(let i=0;i<count;i++){seeds[i*3]=(i*.618033%1)*70-35;seeds[i*3+1]=(i*.381966%1)*30;seeds[i*3+2]=(i*.14159%1)*70-40;}
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
      rain=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:'#9ab7c5',transparent:true,opacity:.25,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);
      kit.animate(t=>{for(let i=0;i<count;i++){const x=seeds[i*3],y=30-((seeds[i*3+1]+t*11)%30),z=seeds[i*3+2];positions.set([x,y,z,x-.11,y-.65,z+.06],i*6);}geometry.attributes.position.needsUpdate=true;});
      owned.push(()=>{geometry.dispose();(rain!.material as THREE.Material).dispose();});
    }
    return {...layout,scene,fallbackAssets:surfaces.fallbackAssets,update(elapsed:number,_camera:THREE.Camera){kit.update(elapsed);atmosphere.update(elapsed);},dispose};
  } catch(error){dispose();throw error;}
}
