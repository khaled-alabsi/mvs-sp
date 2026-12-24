// The one night of `dawn`: a dome whose colours run by the second from the last stars to the first sun, with drawn
// clouds, a thin moon and a sun that comes over the edge.
import * as THREE from "three";
import {V} from "./campervan-stuff.js";
import {clamp, mix, smooth} from "./song.js";

// second, top, middle, low, clouds, the lamp of the sky (moon or sun) and its strength, light from all round, haze
const HOURS = [
  {t: 0, top: 0x141c58, mid: 0x26408c, low: 0x4a6cb4, cloud: 0x5a58a8, key: 0x9ab4ff, power: 1.5, sky: 0x7088d8, earth: 0x483858, haze: 0x3c5496, stars: 1},
  {t: 40, top: 0x14305e, mid: 0x1c6480, low: 0x5cb0b0, cloud: 0x3c6c98, key: 0xa8d0ff, power: 1.6, sky: 0x70a8c8, earth: 0x484458, haze: 0x3c7490, stars: 0.75},
  {t: 72, top: 0x2a2070, mid: 0x6040a0, low: 0xb878c0, cloud: 0x8c4c9c, key: 0xc8b0ff, power: 1.7, sky: 0x9c84d8, earth: 0x584058, haze: 0x70509c, stars: 0.45},
  {t: 104, top: 0x383090, mid: 0x9c4c9c, low: 0xf08898, cloud: 0xc05888, key: 0xffa8b0, power: 1.9, sky: 0xb088d0, earth: 0x684450, haze: 0x9c5c98, stars: 0.22},
  {t: 136, top: 0x4858a8, mid: 0xd87098, low: 0xffb088, cloud: 0xf07c84, key: 0xffa078, power: 2.3, sky: 0xc0a0d8, earth: 0x785048, haze: 0xc87c90, stars: 0.05},
  {t: 162, top: 0x5878b8, mid: 0xf09478, low: 0xffcc70, cloud: 0xffa060, key: 0xffc070, power: 2.9, sky: 0xc8b8d8, earth: 0x886040, haze: 0xe8a478, stars: 0},
  {t: 180, top: 0x6c9cd0, mid: 0xf8b880, low: 0xffdc88, cloud: 0xffc078, key: 0xffd488, power: 3.1, sky: 0xd0d0e8, earth: 0x907048, haze: 0xf0c088, stars: 0},
];
const KEYS = ["top", "mid", "low", "cloud", "key", "sky", "earth", "haze"];
export function hourAt(t) {
  let n = 0;
  while (n + 2 < HOURS.length && HOURS[n + 1].t <= t) n += 1;
  const one = HOURS[n], two = HOURS[n + 1], share = clamp((t - one.t) / (two.t - one.t));
  const hour = {power: mix(one.power, two.power, share), stars: mix(one.stars, two.stars, share)};
  for (const key of KEYS) hour[key] = new THREE.Color(one[key]).lerp(new THREE.Color(two[key]), share);
  return hour;
}
// where the sun stands: under the edge all night, up over it at the end; it comes from the +x, -z quarter
export const SUN_BEARING = V(0.55, 0, -0.83).normalize();
export const sunWay = (t) => V(SUN_BEARING.x, mix(-0.12, 0.085, smooth(128, 176, t)), SUN_BEARING.z).normalize();

export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, low: {value: new THREE.Color()}, cloud: {value: new THREE.Color()},
    haze: {value: new THREE.Color()}, way: {value: V(0, 0, 1)}, stars: {value: 1}, time: {value: 0}, sunSize: {value: 0.035}, glow: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 d0; void main() { d0 = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, mid, low, cloud, haze, way; uniform float stars, time, sunSize, glow; varying vec3 d0;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p) { float sum = 0.0, size = 0.5; for (int n = 0; n < 5; n++) { sum += size * noise(p); p = p * 2.03 + 11.7; size *= 0.5; } return sum; }
      void main() {
        vec3 d = normalize(d0);
        float h = d.y;
        float near = max(0.0, dot(d, way));
        float side = max(0.0, dot(normalize(d.xz + 1e-5), normalize(way.xz)));
        vec3 colour = mix(low, mid, smoothstep(0.0, 0.2, h));
        colour = mix(colour, top, smoothstep(0.16, 0.65, h));
        // the side of the sun is warmer before it is seen
        colour = mix(colour, low * 1.12, pow(side, 3.0) * (1.0 - smoothstep(0.0, 0.3, h)) * 0.55);
        // drawn clouds: long bands low down, broken heaps higher up, their under sides catching the light
        vec2 q = d.xz / (abs(h) + 0.16);
        float body = fbm(q * vec2(0.7, 1.9) + vec2(time * 0.012, 0.0) + fbm(q * 1.6) * 0.9);
        float thick = smoothstep(0.47, 0.72, body) * smoothstep(0.005, 0.08, h);
        float rim = smoothstep(0.47, 0.56, body) - smoothstep(0.56, 0.72, body);
        vec3 puff = mix(cloud * 0.72, cloud * 1.15, smoothstep(0.75, 0.5, body)) + low * rim * (0.25 + 0.6 * pow(side, 2.0));
        colour = mix(colour, puff, thick * 0.9);
        float fine = fbm(q * 4.5 - vec2(time * 0.03, 0.0));
        colour += (fine - 0.5) * 0.07 * smoothstep(0.02, 0.2, h);
        if (stars > 0.0) {
          vec3 cell = d * 210.0;
          vec3 id = floor(cell), at = fract(cell) - 0.5;
          float seed = hash(id.xy + id.z * 17.3);
          float lit = step(0.985, seed) * smoothstep(0.45, 0.1, length(at));
          colour += vec3(0.85, 0.9, 1.0) * lit * stars * (1.0 - thick) * smoothstep(0.03, 0.25, h) * (0.8 + 0.5 * sin(time * 3.0 + seed * 90.0));
        }
        colour += vec3(1.0, 0.55, 0.3) * (pow(near, 8.0) * 0.16 + pow(near, 80.0) * 0.3) * (1.0 + glow) * smoothstep(-0.1, 0.03, way.y + 0.06);
        float disc = smoothstep(cos(sunSize), cos(sunSize * 0.9), near);
        colour = mix(colour, mix(vec3(1.0, 0.52, 0.16), vec3(1.0, 0.86, 0.42), smoothstep(cos(sunSize), 1.0, near)) * (1.0 + 0.3 * fbm(d.xy * 90.0 + time * 0.3)), disc * (1.0 - thick * 0.5));
        // no hard edge at the foot of the sky: it runs into the haze of the town
        colour = mix(haze, colour, smoothstep(-0.02, 0.09, h));
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), material);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  // the thin moon, low enough to be in the picture
  const moon = new THREE.Mesh(new THREE.ShapeGeometry((() => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 9, -1.9, 1.9, false);
    shape.absarc(-4.6, 0, 8.6, 1.42, -1.42, true);
    return shape;
  })(), 40), new THREE.MeshBasicMaterial({color: 0xffecc8, transparent: true, fog: false, depthWrite: false}));
  moon.renderOrder = -9;
  return {dome, moon, uniforms,
    set(t, hour, eye) {
      for (const key of ["top", "mid", "low", "cloud", "haze"]) uniforms[key].value.copy(hour[key]);
      uniforms.stars.value = hour.stars;
      uniforms.time.value = t;
      uniforms.way.value.copy(sunWay(t));
      dome.position.copy(eye);
      moon.position.set(-190, 150 - t * 0.55, -420).add(eye);
      moon.lookAt(eye);
      moon.material.opacity = 1 - smooth(100, 150, t);
    }};
}
