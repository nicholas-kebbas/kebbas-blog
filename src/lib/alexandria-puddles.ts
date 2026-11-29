import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/** Small rain pools reflect the actual city, bounded to the existing stone floor. */
export function createAlexandriaPuddles() {
  const geometry = new THREE.PlaneGeometry(27, 76);
  const mirror = new Reflector(geometry, {
    textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: .003,
    shader: {
      name: 'Alexandria rain pools',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 vProjection;
        varying vec3 vWorld;
        void main() {
          vProjection = textureMatrix * vec4(position, 1.0);
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        varying vec4 vProjection;
        varying vec3 vWorld;
        float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p) {
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
        }
        void main() {
          vec2 p=vWorld.xz;
          bool court=abs(p.x)<12.7 && p.y>12.1 && p.y<29.7;
          bool bridge=abs(p.x)<3.72 && p.y>-31.7 && p.y<12.4;
          bool terrace=abs(p.x)<12.7 && p.y>-43.7 && p.y<-30.1;
          if(!(court || bridge || terrace)) discard;
          float n=noise(p*.53)*.7+noise(p*1.18)*.3;
          float mask=smoothstep(.61,.72,n);
          if(mask<.005) discard;
          vec2 reflected=vProjection.xy/vProjection.w;
          reflected+=vec2(sin(p.y*8.0),cos(p.x*7.0))*.00035;
          vec3 viewDir=normalize(cameraPosition-vWorld);
          float fresnel=.12+.55*pow(1.0-max(viewDir.y,0.0),3.0);
          vec3 reflectedLight=texture2D(tDiffuse,reflected).rgb;
          gl_FragColor=vec4(reflectedLight*.85,mask*fresnel);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  mirror.name = 'Rain pools on the stone floor';
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, .014, -7);
  const material = mirror.material as THREE.ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;
  return { mesh: mirror, dispose() { mirror.removeFromParent(); mirror.dispose(); geometry.dispose(); } };
}
