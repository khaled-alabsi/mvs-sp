// The daylight sky of `orbit`: deep blue to turquoise, peach and rose below, big soft clouds of gas lit from the sun's side, a warm
// sun and a pale ring. It is painted once into a cube and shown on a dome, where the light of each part and the paint of the solo lie on it.
import * as THREE from "three";

export const SUN = new THREE.Vector3(0.55, 0.52, -0.42).normalize();
export const PAINTS = 24;            // splashes of paint the sky can hold
const RADIUS = 700;

const NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { float sum = 0.0, part = 0.5; for (int i = 0; i < 6; i++) { sum += noise(p) * part; p = p * 2.07 + 11.3; part *= 0.52; } return sum; }`;

function bakeSky(renderer) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: {sun: {value: SUN}},
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 sun; varying vec3 way; ${NOISE}
      float gas(vec3 d) {
        vec3 warp = vec3(fbm(d * 1.7), fbm(d * 1.7 + 5.2), fbm(d * 1.7 + 9.4)) - 0.5;
        float big = fbm(d * vec3(2.0, 3.4, 2.0) + warp * 2.4);
        return smoothstep(0.47, 0.76, big);
      }
      void main() {
        vec3 d = normalize(way);
        float high = d.y;
        vec3 colour = mix(vec3(0.13, 0.5, 0.66), vec3(0.015, 0.1, 0.4), smoothstep(0.05, 0.75, high));
        colour = mix(colour, vec3(0.93, 0.5, 0.42), smoothstep(0.12, -0.3, high));
        colour = mix(colour, vec3(0.3, 0.2, 0.52), smoothstep(-0.3, -0.85, high));
        float near = max(dot(d, sun), 0.0);
        colour += vec3(1.0, 0.62, 0.34) * pow(near, 6.0) * 0.4;
        float thick = gas(d);
        float toSun = gas(normalize(d + sun * 0.09));
        float lit = clamp(0.62 + (thick - toSun) * 2.2, 0.0, 1.0);
        float hue = fbm(d * 1.3 + 31.0);
        vec3 bright = mix(vec3(1.05, 0.66, 0.52), vec3(1.02, 0.9, 0.72), smoothstep(0.35, 0.65, hue));
        vec3 shade = mix(vec3(0.42, 0.24, 0.55), vec3(0.14, 0.34, 0.6), smoothstep(0.4, 0.7, fbm(d * 2.2 + 4.0)));
        vec3 cloud = mix(shade, bright, lit * lit) + vec3(1.0, 0.7, 0.45) * pow(near, 12.0) * 0.5;
        colour = mix(colour, cloud, thick * 0.92);
        // A pale ring far behind everything: many thin bands round a tilted axis
        vec3 axis = normalize(vec3(0.34, 0.86, 0.38));
        float off = dot(d, axis) + 0.02;
        float band = smoothstep(0.038, 0.033, abs(off)) * (0.3 + 0.7 * smoothstep(0.3, 0.7, noise(vec3(off * 420.0, 0.0, 0.0)))) * smoothstep(0.003, 0.005, abs(off - 0.01));
        colour = mix(colour, vec3(1.0, 0.86, 0.76), band * 0.34 * (1.0 - thick * 0.75));
        float speck = step(0.9972, hash(floor(d * 260.0))) * smoothstep(0.25, 0.7, high) * (1.0 - thick);
        colour += vec3(0.7, 0.85, 1.0) * speck * 0.8;
        gl_FragColor = vec4(colour, thick);
      }`,
  });
  const target = new THREE.WebGLCubeRenderTarget(1024, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), material));
  new THREE.CubeCamera(0.1, 100, target).update(renderer, scene);
  material.dispose();
  return target.texture;
}

// The dome follows the camera. `tint` multiplies the sky, `warm` turns it to evening, `dim` is the narrowed light before a take-off.
// A splash of paint is (direction, the second it lands) and a colour; it stays.
export function buildSky(renderer) {
  const uniforms = {cube: {value: bakeSky(renderer)}, sun: {value: SUN}, tint: {value: new THREE.Color(1, 1, 1)}, warm: {value: 0}, dim: {value: 0}, now: {value: 0},
    flash: {value: 0}, splash: {value: Array.from({length: PAINTS}, () => new THREE.Vector4(0, 1, 0, 1e9))}, hue: {value: Array.from({length: PAINTS}, () => new THREE.Color())}};
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform samplerCube cube; uniform vec3 sun, tint; uniform float warm, dim, now, flash; uniform vec4 splash[${PAINTS}]; uniform vec3 hue[${PAINTS}];
      varying vec3 way; ${NOISE}
      void main() {
        vec3 d = normalize(way);
        vec4 sky = textureCube(cube, vec3(-d.x, d.y, d.z));
        vec3 colour = sky.rgb * tint;
        float grey = dot(colour, vec3(0.3, 0.55, 0.15));
        colour = mix(colour, grey * vec3(1.7, 0.86, 0.62) + vec3(0.09, 0.0, 0.05), warm * 0.62);
        float rough = fbm(d * 9.0);
        for (int i = 0; i < ${PAINTS}; i++) {
          float age = now - splash[i].w;
          if (age < 0.0) continue;
          float grow = 1.0 - exp(-age * 3.5);
          float away = acos(clamp(dot(d, splash[i].xyz), -1.0, 1.0)) + (rough - 0.5) * 0.34;
          float mask = smoothstep(0.34 * grow, 0.1 * grow, away);
          colour = mix(colour, hue[i] * (0.55 + sky.a * 0.8), mask * (0.2 + sky.a * 0.75));
        }
        float near = max(dot(d, sun), 0.0);
        colour += vec3(1.3, 1.0, 0.7) * smoothstep(0.99935, 0.99965, near) * 1.7 + vec3(1.0, 0.7, 0.4) * pow(near, 420.0) * 0.55 + vec3(1.0, 0.6, 0.4) * pow(near, 40.0) * 0.14;
        colour *= 1.0 - dim * (0.62 - 0.35 * near);
        colour += vec3(1.0, 0.9, 0.8) * flash * 0.25;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 48, 32), material);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.uniforms = uniforms;
  const mirrored = new THREE.Scene();
  mirrored.add(dome.clone());
  dome.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.02, 1, 1000).texture;

  return dome;
}
