import * as THREE from 'three';

/** One inexpensive surface per pool: authored color, ripple normals, and a soft
 * procedural sky reflection. This does not render or claim to mirror the town. */
export function createCityWater(x: number, y: number, z: number, w: number, d: number, color = '#295163') {
  const tint = new THREE.Color(color);
  const geometry = new THREE.PlaneGeometry(w, d);
  const material = new THREE.ShaderMaterial({
    name: 'City water / soft reflected light',
    // The contact-shading pass must exclude water even though its interior is
    // opaque. Only the small boundary feather blends with the existing shore.
    transparent: true,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: { value: 0 },
      tint: { value: tint },
      extent: { value: new THREE.Vector2(w, d) },
      // Wide ocean surfaces get broad swells; small pools stay almost still.
      openness: { value: THREE.MathUtils.smoothstep(Math.min(w, d), 12, 100) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec3 tint;
      uniform vec2 extent;
      uniform float openness;
      varying vec3 vWorld;
      varying vec2 vUv;
      #include <fog_pars_fragment>

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 cell = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
          mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), f.x), f.y);
      }

      void main() {
        vec2 p = vWorld.xz;
        vec3 eye = cameraPosition - vWorld;
        float distanceToEye = length(eye);
        vec3 view = eye / max(distanceToEye, 0.001);

        // Analytic slopes avoid extra geometry, texture fetches, and the four
        // finite-difference noise evaluations needed by a height-field normal.
        float a = dot(p, vec2(0.71, 0.36)) + time * 0.43;
        float b = dot(p, vec2(1.37, -0.62)) - time * 0.31;
        float c = dot(p, vec2(3.83, 1.91)) + time * 0.67;
        float fine = 1.0 - smoothstep(12.0, 85.0, distanceToEye);
        vec2 slope = cos(a) * vec2(0.71, 0.36) * 0.026
          + cos(b) * vec2(1.37, -0.62) * 0.014
          + cos(c) * vec2(3.83, 1.91) * 0.004 * fine;
        slope *= mix(0.55, 1.0, openness);
        vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
        float facing = clamp(dot(normal, view), 0.0, 1.0);
        float fresnel = 0.028 + 0.972 * pow(1.0 - facing, 5.0);
        vec3 reflected = reflect(-view, normal);

        // Derive all illumination from the supplied linear tint. Dark library
        // water stays dark; Terra's bright cyan does not become a grey mirror.
        float luminance = dot(tint, vec3(0.2126, 0.7152, 0.0722));
        vec3 deep = tint * (0.58 + noise(p * 0.16) * 0.10);
        vec3 horizon = tint * 1.10 + vec3(0.10, 0.13, 0.15) * sqrt(luminance);
        vec3 zenith = tint * 0.50 + vec3(0.025, 0.043, 0.065) * sqrt(luminance);
        vec3 reflectedLight = mix(horizon, zenith, smoothstep(0.0, 0.78, reflected.y));
        vec2 cloudUv = reflected.xz / max(0.27, reflected.y + 0.40) * 2.3;
        float cloud = noise(cloudUv + vec2(time * 0.002, 4.1)) * 0.70
          + noise(cloudUv * 2.07 + vec2(13.1, -6.3)) * 0.30;
        reflectedLight += vec3(0.06, 0.065, 0.07) * sqrt(luminance)
          * smoothstep(0.40, 0.76, cloud);
        vec3 water = mix(deep, reflectedLight, fresnel * 0.82);

        // Broad, restrained light streaks rather than pin-sharp metallic dots.
        vec3 lightDirection = normalize(vec3(-0.48, 0.72, 0.50));
        float glint = pow(max(0.0, dot(reflected, lightDirection)), 85.0);
        water += mix(tint, vec3(luminance), 0.45) * glint * 0.45;
        water += tint * pow(max(0.0, sin(c)), 12.0) * fine * 0.018;

        // The exact rectangle is retained. A sub-meter edge avoids a hard
        // reflection seam where a pool ends beside irregular authored rocks.
        vec2 edgeMeters = min(vUv, 1.0 - vUv) * extent;
        float feather = min(0.65, min(extent.x, extent.y) * 0.065);
        float alpha = smoothstep(0.0, max(0.025, feather), min(edgeMeters.x, edgeMeters.y));
        gl_FragColor = vec4(water, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Water';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  let disposed = false;
  return {
    mesh,
    update(elapsed: number) {
      if (!disposed && Number.isFinite(elapsed)) material.uniforms.time.value = Math.max(0, elapsed);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
