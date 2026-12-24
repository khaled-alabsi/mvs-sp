// What every part of `tornado` shares: soft noise, the light of the hour, and the storm as each of them sees it.
import * as THREE from "three";

export const GLSL_NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.13 + 3.1) * 0.3 + noise(p * 4.41 + 7.7) * 0.15; }`;

// The hours of the storm. `strip`: the bright band at the horizon, `cloud`: the storm's ceiling from below, `dust` and `mist`: the dancer's own
// colours at her foot and at her crown, `glow`: the light inside, `key`: the low light from the side
export const HOURS = {
  calm: {strip: 0xffd58c, above: 0x7d95a0, cloud: 0x4b5560, dust: 0xc99a5c, mist: 0xd8d4c8, glow: 0xd8a6ff, key: 0xffdca4, power: 1.15, ground: 0.95, cover: 0.55, from: [-0.8, 0.26, 0.45]},
  front: {strip: 0xe9a368, above: 0x3c5064, cloud: 0x222c38, dust: 0xb98556, mist: 0xb9c0c8, glow: 0x9d9cff, key: 0xffcf9c, power: 1.25, ground: 0.8, cover: 0.9, from: [0.85, 0.24, 0.45]},
  hail: {strip: 0xe4ecc0, above: 0x2f5560, cloud: 0x1c3038, dust: 0xa8865e, mist: 0xd3dcd8, glow: 0x7af5e2, key: 0xf4f2d0, power: 1.15, ground: 0.78, cover: 1, from: [-0.7, 0.34, 0.6]},
  rose: {strip: 0xffa98c, above: 0x46506e, cloud: 0x2b2f48, dust: 0xc98a62, mist: 0xe0cfd2, glow: 0xff9ad8, key: 0xffc4a0, power: 1.3, ground: 0.85, cover: 0.8, from: [0.75, 0.2, 0.6]},
  night: {strip: 0x86a9c9, above: 0x1a2742, cloud: 0x141b2e, dust: 0x9a7d5e, mist: 0xbcc8dc, glow: 0x86c4ff, key: 0xdbe6ff, power: 1.05, ground: 0.62, cover: 0.85, from: [-0.6, 0.45, 0.6]},
  red: {strip: 0xff7038, above: 0x2c3350, cloud: 0x1b1c30, dust: 0xb5744a, mist: 0xd9c3b4, glow: 0xffc070, key: 0xffb27a, power: 1.35, ground: 0.8, cover: 0.85, from: [0.8, 0.18, 0.5]},
  morning: {strip: 0xffe9b8, above: 0x86b9d8, cloud: 0xd9cfc6, dust: 0xe0b98a, mist: 0xe8eef0, glow: 0xffffff, key: 0xffe2a8, power: 1.35, ground: 0.85, cover: 0.25, from: [-0.7, 0.35, -0.6]},
};

const colour = () => ({value: new THREE.Color()});

export const buildLight = () => ({
  uTime: {value: 0}, uKick: {value: 0}, uStrip: colour(), uAbove: colour(), uCloud: colour(), uDust: colour(), uMist: colour(), uGlow: colour(), uKeyCol: colour(),
  uKeyDir: {value: new THREE.Vector3()}, uGround: {value: 1}, uCover: {value: 1}, uHaze: {value: 1},
  uFoot: {value: new THREE.Vector3()}, uTop: {value: new THREE.Vector3(0, 100, 0)}, uFlash: {value: 0}, uFlashAt: {value: new THREE.Vector3()}, uWind: {value: 1},
});

const other = new THREE.Color(), way = new THREE.Vector3();
/** Sets the light to an hour, or to a place between two of them. */
export function setHour(light, one, two = one, share = 0) {
  const from = HOURS[one], to = HOURS[two];
  for (const [name, key] of [["uStrip", "strip"], ["uAbove", "above"], ["uCloud", "cloud"], ["uDust", "dust"], ["uMist", "mist"], ["uGlow", "glow"], ["uKeyCol", "key"]]) light[name].value.set(from[key]).lerp(other.set(to[key]), share);
  const mixed = (key) => from[key] + (to[key] - from[key]) * share;
  // light is never as full of colour as the sky it comes from, or everything it falls on would share one hue
  light.uKeyCol.value.lerp(other.set(0xffffff), 0.35).multiplyScalar(mixed("power"));
  light.uDust.value.lerp(other.set(0xd8cdbd), 0.4);
  light.uGround.value = mixed("ground");
  light.uCover.value = mixed("cover");
  light.uKeyDir.value.set(...from.from).lerp(way.set(...to.from), share).normalize();
}

export const GLSL_LIGHT = `
  uniform float uTime, uKick, uGround, uCover, uHaze, uFlash, uWind; uniform vec3 uStrip, uAbove, uCloud, uDust, uMist, uGlow, uKeyCol, uKeyDir, uFoot, uTop, uFlashAt;
  // the air towards the horizon: the bright band, stronger on the side of the low sun
  vec3 airOf(vec3 d) { float sun = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(uKeyDir.x, 0.0, uKeyDir.z))), 0.0); return mix(mix(uAbove, uStrip, 0.32), uStrip, 0.2 + 0.8 * pow(sun, 2.0)); }
  vec3 hazed(vec3 colour, vec3 at) { vec3 d = at - cameraPosition; float far = length(d); return mix(colour, mix(airOf(d), uAbove, 0.35) * 0.72, (1.0 - exp(-pow(max(far - 60.0, 0.0) * 0.0014, 1.3))) * uHaze); }
  // what lies on the ground is lit by the low sun, the sky and the lightning in the storm
  vec3 lit(vec3 albedo, vec3 n, vec3 at, float shadow) {
    vec3 toFlash = uFlashAt - at; float far = dot(toFlash, toFlash);
    vec3 light = uKeyCol * max(dot(n, uKeyDir), 0.0) * 1.6 * shadow + mix(uCloud * 0.5, uAbove * 0.8 + uStrip * 0.22, n.y * 0.5 + 0.5) * 1.25 + uGlow * uFlash * (max(dot(n, normalize(toFlash)), 0.0) * 0.8 + 0.2) * 2600.0 / (900.0 + far);
    return albedo * light * uGround;
  }`;
