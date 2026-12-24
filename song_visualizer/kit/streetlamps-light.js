// What every part of `streetlamps` shares: soft noise, the hour of the night, the two lamps' own light with its round pool on the ground, and up
// to eight further lights (signals, windows, a fair).
import * as THREE from "three";

export const MORE_LIGHTS = 8;

export const GLSL_NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.13 + 3.1) * 0.3 + noise(p * 4.41 + 7.7) * 0.15; }`;

// `top` and `band`: the sky, `moon`: the light from above, `glow`: the light the city throws into the haze, `stars`
export const HOURS = {
  late: {top: 0x0e1c4a, band: 0x3b4f8f, moon: 0x7f9be0, glow: 0x5a4a6a, stars: 0.7, clouds: 0.35},
  blue: {top: 0x10265c, band: 0x3f6aa8, moon: 0x8fb4ee, glow: 0x3f5f86, stars: 0.9, clouds: 0.25},
  violet: {top: 0x24175a, band: 0x8a4f96, moon: 0xa58fe6, glow: 0x7a4a72, stars: 0.6, clouds: 0.5},
  green: {top: 0x0d2f46, band: 0x3c8a86, moon: 0x7fd0c8, glow: 0x3f6f62, stars: 0.5, clouds: 0.45},
  early: {top: 0x2a4384, band: 0xe08a86, moon: 0xb6a6da, glow: 0xa87078, stars: 0.35, clouds: 0.55},
  dawn: {top: 0x5f86c4, band: 0xffc09a, moon: 0xffd6b4, glow: 0xe8a08a, stars: 0, clouds: 0.6},
};

const colour = () => ({value: new THREE.Color()}), four = (count) => ({value: Array.from({length: count}, () => new THREE.Vector4(0, -99, 0, 0))}), three = (count) => ({value: Array.from({length: count}, () => new THREE.Color())});
export const buildLight = () => ({uTime: {value: 0}, uTop: colour(), uBand: colour(), uMoon: colour(), uCity: colour(), uStars: {value: 0.6}, uClouds: {value: 0.3}, uDay: {value: 0}, uAllSky: {value: 0}, uSunAt: {value: new THREE.Vector3(0.995, 0.075, -0.05).normalize()},
  // the two lamps: place and strength, the way their light falls, colour; and the places where their feet stand
  uLamp: four(2), uDown: {value: [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0)]}, uLampCol: three(2), uFeet: four(4), uMore: four(MORE_LIGHTS), uMoreCol: three(MORE_LIGHTS), uHaze: {value: 1}});

const other = new THREE.Color();
export function setHour(light, one, two = one, share = 0) {
  const from = HOURS[one], to = HOURS[two];
  for (const [name, key] of [["uTop", "top"], ["uBand", "band"], ["uMoon", "moon"], ["uCity", "glow"]]) light[name].value.set(from[key]).lerp(other.set(to[key]), share);
  light.uStars.value = from.stars + (to.stars - from.stars) * share;
  light.uClouds.value = from.clouds + (to.clouds - from.clouds) * share;
  light.uDay.value = (one === "dawn" ? 1 - share : 0) + (two === "dawn" ? share : 0);
}

export const GLSL_LIGHT = `
  uniform float uTime, uStars, uClouds, uDay, uHaze, uAllSky; uniform vec3 uTop, uBand, uMoon, uCity, uSunAt; uniform vec4 uLamp[2], uFeet[4], uMore[${MORE_LIGHTS}]; uniform vec3 uDown[2], uLampCol[2], uMoreCol[${MORE_LIGHTS}];
  vec3 skyOf(vec3 d, float sharp) {
    d.y = mix(d.y, abs(d.y), uAllSky); float up = clamp(d.y, 0.0, 1.0), sun = max(dot(d, uSunAt), 0.0); vec3 c = mix(uBand, uTop, pow(up, 0.5)) + uCity * 0.35 * exp(-up * 7.0) + vec3(1.0, 0.5, 0.25) * uDay * (pow(sun, 5.0) * 0.45 + pow(sun, 300.0) * 3.0);
    if (sharp > 0.5) {
      vec2 p = d.xz / (up + 0.22); float puff = fbm(vec3(p * 1.4 + uTime * 0.01, 3.0)); c = mix(c, mix(uBand, uMoon, 0.35) * 0.95, smoothstep(0.78 - uClouds * 0.4, 1.02 - uClouds * 0.3, puff) * 0.75 * smoothstep(0.0, 0.14, d.y));
      vec3 q = d * 110.0, cell = floor(q); float star = hash(cell); c += vec3(0.85, 0.92, 1.0) * uStars * step(0.982, star) * smoothstep(0.42, 0.05, length(fract(q) - 0.5)) * (0.6 + 0.4 * sin(uTime * 3.0 + star * 900.0)) * smoothstep(0.02, 0.25, d.y) * 1.3 * (1.0 - smoothstep(0.5, 0.7, puff));
    }
    return c;
  }
  // how much of a lamp's light a place gets: a bright round pool under it with a soft edge, a little all round
  float poolOf(int k, vec3 at) { vec3 d = at - uLamp[k].xyz; float far = length(d), aim = dot(d / max(far, 0.01), uDown[k]); return uLamp[k].w * (smoothstep(0.5, 0.68, aim) + 0.13) * 34.0 / (9.0 + far * far); }
  vec3 lit(vec3 albedo, vec3 n, vec3 at, vec3 view, float rough, float shine) {
    vec3 air = skyOf(normalize(n + vec3(0.0, 0.5, 0.0)), 0.0); air = mix(vec3(0.92, 0.98, 1.1) * dot(air, vec3(0.3, 0.5, 0.2)), air, 0.28); vec3 sum = air * (0.62 + 0.3 * uDay) + uCity * 0.16 * (1.0 - n.y * 0.6) + uMoon * max(dot(n, normalize(vec3(0.35, 0.8, 0.5))), 0.0) * 0.34 + vec3(1.0, 0.62, 0.4) * uDay * max(dot(n, uSunAt), 0.0) * 0.9, spark = vec3(0.0); float both[2];
    for (int k = 0; k < 2; k++) { vec3 way = normalize(uLamp[k].xyz - at); both[k] = poolOf(k, at); sum += uLampCol[k] * both[k] * (max(dot(n, way), 0.0) * 0.85 + 0.15); spark += uLampCol[k] * both[k] * pow(max(dot(n, normalize(way + view)), 0.0), mix(160.0, 8.0, rough)); }
    // where both pools lie over each other all is gold
    sum += vec3(1.0, 0.7, 0.24) * min(both[0], both[1]) * 0.55;
    for (int k = 0; k < ${MORE_LIGHTS}; k++) { if (uMore[k].w <= 0.0) continue; vec3 d = uMore[k].xyz - at; float far = dot(d, d); vec3 way = normalize(d); sum += uMoreCol[k] * uMore[k].w * (max(dot(n, way), 0.0) * 0.8 + 0.2) * 12.0 / (4.0 + far); spark += uMoreCol[k] * uMore[k].w * pow(max(dot(n, normalize(way + view)), 0.0), mix(160.0, 8.0, rough)) * 12.0 / (6.0 + far); }
    return albedo * sum + spark * shine;
  }
  // the lights as a wet ground shows them: long smears towards the eye
  vec3 smears(vec3 at, vec3 n, vec3 view, float wet) {
    vec3 r = reflect(-view, n), sum = vec3(0.0); vec2 flat_ = normalize(r.xz + 1e-5);
    for (int k = 0; k < ${MORE_LIGHTS + 2}; k++) { vec4 one = k < 2 ? uLamp[k] : uMore[k - 2]; if (one.w <= 0.0) continue; vec3 c = k < 2 ? uLampCol[k] : uMoreCol[k - 2], d = one.xyz - at; float side = d.x * flat_.y - d.z * flat_.x, ahead = max(dot(d.xz, flat_), 0.0), rise = (d.y - r.y / max(length(r.xz), 0.02) * ahead) / (1.0 + 0.25 * ahead);
      sum += c * one.w * step(0.01, ahead) * exp(-side * side * 3.2) * exp(-rise * rise * 0.55) * (k < 2 ? 1.0 : 0.8); }
    return sum * wet;
  }
  vec3 hazed(vec3 c, vec3 at) { vec3 d = at - cameraPosition; float far = length(d); return mix(c, skyOf(normalize(vec3(d.x, max(d.y, 0.03 * far), d.z)), 0.0), (1.0 - exp(-pow(max(far - 18.0, 0.0) * 0.0062, 1.2))) * 0.74 * uHaze); }`;
