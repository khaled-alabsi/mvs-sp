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
  calm: {strip: 0xffc66a, above: 0x8d8a7c, cloud: 0x4a4b52, dust: 0xc98f4e, mist: 0xb9ae9c, glow: 0xd8a6ff, key: 0xffd08a, power: 1.25, ground: 1, cover: 0.55, from: [-0.8, 0.22, -0.55]},
  front: {strip: 0xe88a4e, above: 0x3f4757, cloud: 0x23262f, dust: 0xb5714a, mist: 0x8c93a8, glow: 0xa88cff, key: 0xffb070, power: 1.1, ground: 0.8, cover: 0.9, from: [0.85, 0.2, -0.5]},
  hail: {strip: 0x9fe0d2, above: 0x2e4a52, cloud: 0x1e2c33, dust: 0x9a8f86, mist: 0xa9cbd0, glow: 0x6ff0e0, key: 0xbdf5e4, power: 0.95, ground: 0.75, cover: 1, from: [-0.7, 0.3, 0.6]},
  rose: {strip: 0xff8f86, above: 0x54415f, cloud: 0x2b2338, dust: 0xd07a6c, mist: 0xb59ac4, glow: 0xff9ad8, key: 0xffa58e, power: 1.2, ground: 0.85, cover: 0.8, from: [0.75, 0.16, 0.6]},
  night: {strip: 0x4f8fd8, above: 0x16233f, cloud: 0x10162a, dust: 0x8d7f92, mist: 0x7f9fd6, glow: 0x7ab8ff, key: 0x9cc4ff, power: 0.9, ground: 0.6, cover: 0.85, from: [-0.6, 0.42, -0.65]},
  red: {strip: 0xff5a2c, above: 0x4a2230, cloud: 0x24141e, dust: 0xd3603a, mist: 0xc58a86, glow: 0xffb060, key: 0xff8a52, power: 1.3, ground: 0.8, cover: 0.85, from: [0.8, 0.14, -0.6]},
  morning: {strip: 0xffe9b8, above: 0x86b9d8, cloud: 0xd9cfc6, dust: 0xe0b98a, mist: 0xe8eef0, glow: 0xffffff, key: 0xffe2a8, power: 1.5, ground: 1.15, cover: 0.25, from: [-0.7, 0.35, -0.6]},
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
  vec3 hazed(vec3 colour, vec3 at) { vec3 d = at - cameraPosition; float far = length(d); return mix(colour, airOf(d) * 0.8, (1.0 - exp(-pow(max(far - 40.0, 0.0) * 0.0021, 1.25))) * uHaze); }
  // what lies on the ground is lit by the low sun, the sky and the lightning in the storm
  vec3 lit(vec3 albedo, vec3 n, vec3 at, float shadow) {
    vec3 toFlash = uFlashAt - at; float far = dot(toFlash, toFlash);
    vec3 light = uKeyCol * max(dot(n, uKeyDir), 0.0) * 1.6 * shadow + mix(uCloud * 0.5, uAbove * 0.8 + uStrip * 0.22, n.y * 0.5 + 0.5) * 1.25 + uGlow * uFlash * (max(dot(n, normalize(toFlash)), 0.0) * 0.8 + 0.2) * 2600.0 / (900.0 + far);
    return albedo * light * uGround;
  }`;
