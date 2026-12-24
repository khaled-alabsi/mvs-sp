// What every part of `bell` shares: soft noise, the hour of the day as light and as what steel mirrors, and the rings of sound that run over all.
import * as THREE from "three";

export const MOST_RINGS = 8;

export const GLSL_NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.13 + 3.1) * 0.3 + noise(p * 4.41 + 7.7) * 0.15; }`;

// `top`: the sky overhead, `band`: the sky at the horizon, `key`: the sun or the moon, `from`: where it stands, `ground`: what the land gives
// back from below, `ring`: the colour of the sound in that light, `cloud`: how much of it, `stars`
export const HOURS = {
  dawn: {top: 0x4d6f9c, band: 0xffc4a2, key: 0xffd2a4, ground: 0x4a4a42, ring: 0xffe2c4, mist: 0xc9b8b4, power: 1.5, cloud: 0.5, stars: 0, from: [0.75, 0.2, 0.55]},
  gold: {top: 0x47749c, band: 0xffd792, key: 0xffd994, ground: 0x4d5636, ring: 0xfff0c0, mist: 0xe0cfa2, power: 1.75, cloud: 0.55, stars: 0, from: [-0.7, 0.32, 0.6]},
  snow: {top: 0x2f69ad, band: 0xcfe4f4, key: 0xfff1dc, ground: 0x9fb2c6, ring: 0xd6f0ff, mist: 0xd5e2ee, power: 1.7, cloud: 0.35, stars: 0, from: [0.62, 0.46, 0.6]},
  desert: {top: 0x3d6a9a, band: 0xffbf84, key: 0xffc27e, ground: 0xa5683a, ring: 0xffd2a0, mist: 0xf0b98a, power: 1.8, cloud: 0.2, stars: 0, from: [-0.8, 0.24, 0.45]},
  autumn: {top: 0x5b7690, band: 0xf3cfa0, key: 0xffcf8c, ground: 0x6a4524, ring: 0xffe0a8, mist: 0xd8bf9c, power: 1.55, cloud: 0.6, stars: 0, from: [0.7, 0.3, 0.55]},
  ice: {top: 0x2b5a86, band: 0xf6b6c0, key: 0xffd0c4, ground: 0x4e7c92, ring: 0xbff4f4, mist: 0xc9ccdc, power: 1.55, cloud: 0.45, stars: 0.1, from: [-0.65, 0.22, 0.65]},
  night: {top: 0x14244c, band: 0x5f86b4, key: 0xcfe0ff, ground: 0x2a3a52, ring: 0x9fd0ff, mist: 0x6a86aa, power: 1.35, cloud: 0.4, stars: 1, from: [0.55, 0.55, 0.6]},
  storm: {top: 0x33475c, band: 0xd8a878, key: 0xffc890, ground: 0x4a4238, ring: 0xffd8a0, mist: 0xa89a8c, power: 1.7, cloud: 1, stars: 0, from: [0.8, 0.22, 0.5]},
};

const colour = () => ({value: new THREE.Color()});

export const buildLight = () => ({
  uTime: {value: 0}, uTop: colour(), uBand: colour(), uKey: colour(), uGroundCol: colour(), uRing: colour(), uMist: colour(), uFrom: {value: new THREE.Vector3()},
  uCloud: {value: 0.5}, uStars: {value: 0}, uHaze: {value: 1}, uFlash: {value: 0}, uFlashAt: {value: new THREE.Vector3()}, uFlashCol: colour(),
  // each ring: the place it left, its age in seconds (below 0: none), its strength
  uRings: {value: Array.from({length: MOST_RINGS}, () => new THREE.Vector4(0, 0, -1, 0))}, uRingSpeed: {value: 34},
});

const other = new THREE.Color(), way = new THREE.Vector3();
/** Sets the light to an hour, or to a place between two of them. */
export function setHour(light, one, two = one, share = 0) {
  const from = HOURS[one], to = HOURS[two];
  for (const [name, key] of [["uTop", "top"], ["uBand", "band"], ["uKey", "key"], ["uGroundCol", "ground"], ["uRing", "ring"], ["uMist", "mist"]]) light[name].value.set(from[key]).lerp(other.set(to[key]), share);
  light.uKey.value.multiplyScalar(from.power + (to.power - from.power) * share);
  light.uCloud.value = from.cloud + (to.cloud - from.cloud) * share;
  light.uStars.value = from.stars + (to.stars - from.stars) * share;
  light.uFrom.value.set(...from.from).lerp(way.set(...to.from), share).normalize();
}

export const GLSL_LIGHT = `
  uniform float uTime, uCloud, uStars, uHaze, uFlash, uRingSpeed; uniform vec3 uTop, uBand, uKey, uGroundCol, uRing, uMist, uFrom, uFlashAt, uFlashCol; uniform vec4 uRings[${MOST_RINGS}];
  // the sky without its clouds, and the land as a soft floor: what a rough surface receives from the way d
  vec3 airOf(vec3 d) {
    float sun = max(dot(d, uFrom), 0.0), low = pow(max(dot(normalize(d.xz + 1e-5), normalize(uFrom.xz)), 0.0), 2.0);
    vec3 sky = mix(uBand * (0.62 + 0.5 * low), uTop, pow(clamp(d.y, 0.0, 1.0), 0.55)) + uKey * (pow(sun, 7.0) * 0.16);
    return mix(sky, uGroundCol * (0.25 + 0.3 * dot(uKey, vec3(0.33))), smoothstep(0.03, -0.12, d.y));
  }
  // the whole surrounding, sharp or soft: what polished steel shows
  vec3 aroundOf(vec3 d, float rough) {
    vec3 c = airOf(d); float sun = max(dot(d, uFrom), 0.0);
    if (d.y > -0.05 && rough < 0.75) { vec2 p = d.xz / (d.y + 0.16) * 0.9; float puff = fbm(vec3(p + uTime * 0.012, 4.0)); c = mix(c, mix(uTop, uBand, 0.7) * 1.15 + uKey * 0.12, smoothstep(0.68 - uCloud * 0.32, 0.95 - uCloud * 0.25, puff) * 0.6 * (1.0 - rough) * smoothstep(-0.02, 0.12, d.y)); }
    // the dark line of the far hills, by which an eye reads a mirror
    c *= 1.0 - 0.45 * (1.0 - rough) * smoothstep(0.1 + rough * 0.2, 0.0, abs(d.y - 0.01 + 0.05 * (noise(vec3(normalize(d.xz + 1e-5) * 3.0, 2.0)) - 0.5)));
    return c + uKey * (pow(sun, mix(420.0, 14.0, sqrt(rough))) * mix(4.0, 0.35, sqrt(rough)));
  }
  vec3 hazed(vec3 c, vec3 at) { vec3 d = at - cameraPosition; float far = length(d); return mix(c, mix(airOf(normalize(vec3(d.x, max(d.y, 0.02 * far), d.z))), uMist * (0.35 + 0.25 * dot(uKey, vec3(0.33))), 0.45), (1.0 - exp(-pow(max(far - 40.0, 0.0) * 0.0021, 1.25))) * uHaze); }
  // what the rings of sound lift at a place of the ground: they run out, grow wide and weak
  float ringLift(vec2 p) {
    float sum = 0.0;
    for (int n = 0; n < ${MOST_RINGS}; n++) { vec4 one = uRings[n]; if (one.z < 0.0) continue; float r = distance(p, one.xy), at = one.z * uRingSpeed, wide = 3.0 + one.z * 1.6, w = (r - at) / wide; sum += one.w * exp(-w * w) * cos(w * 3.4) / (1.0 + one.z * 0.55); }
    return sum;
  }
  vec3 lit(vec3 albedo, vec3 n, vec3 at, float shadow) {
    vec3 toFlash = uFlashAt - at; float far = dot(toFlash, toFlash);
    vec3 light = uKey * max(dot(n, uFrom), 0.0) * 1.15 * shadow + airOf(normalize(n + vec3(0.0, 0.35, 0.0))) * 0.62 + uGroundCol * max(-n.y, 0.0) * 0.4 + uFlashCol * uFlash * (max(dot(n, normalize(toFlash)), 0.0) * 0.85 + 0.15) * 2200.0 / (600.0 + far);
    return albedo * light;
  }`;
