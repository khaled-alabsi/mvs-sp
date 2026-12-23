// The light every silk thing of the effect `silk` stands in: one set of uniforms for all shaders, the noise they use, and the warm room
// that satin and glass mirror. A place writes its colours here once a frame.
import * as THREE from "three";

export const NOISE = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), f.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float cloud(vec2 p) { return soft(p) * 0.55 + soft(p * 2.13 + 7.0) * 0.3 + soft(p * 4.7 + 3.0) * 0.15; }`;

// What a shiny thing sees in a direction: sky above, floor below, a tall warm window on the key's side and a cool one behind
export const ROOM = `
  uniform vec3 keyDir, keyColour, rimDir, rimColour, fillColour, skyColour, groundColour, fogColour;
  uniform float fogThick;
  vec3 roomSeen(vec3 way, float wide) {
    vec3 seen = mix(groundColour, skyColour, smoothstep(-0.6, 0.7, way.y));
    seen += keyColour * pow(max(dot(way, keyDir), 0.0), 18.0 / wide) * 0.8;
    seen += rimColour * pow(max(dot(way, rimDir), 0.0), 12.0 / wide) * 0.6;
    seen += fillColour * smoothstep(0.55, 0.0, abs(way.y - 0.12)) * (0.5 + 0.5 * sin(atan(way.x, way.z) * 3.0 + 1.0)) * 0.35;
    return seen;
  }
  vec3 fogged(vec3 colour, float far) { return mix(colour, fogColour, 1.0 - exp(-far * fogThick)); }`;

export function buildLight() {
  const colour = () => ({value: new THREE.Color()});
  return {
    keyDir: {value: new THREE.Vector3(-0.5, 0.6, 0.6).normalize()}, keyColour: colour(),
    rimDir: {value: new THREE.Vector3(0.6, 0.2, -0.8).normalize()}, rimColour: colour(),
    fillColour: colour(), skyColour: colour(), groundColour: colour(), fogColour: colour(), fogThick: {value: 0},
  };
}

// `look`: {keyDir, key, keyPower, rimDir, rim, rimPower, fill, sky, ground, fog, fogThick}; colours as numbers
export function setLight(light, look) {
  light.keyDir.value.set(...look.keyDir).normalize();
  light.rimDir.value.set(...look.rimDir).normalize();
  light.keyColour.value.set(look.key).multiplyScalar(look.keyPower);
  light.rimColour.value.set(look.rim).multiplyScalar(look.rimPower);
  light.fillColour.value.set(look.fill);
  light.skyColour.value.set(look.sky);
  light.groundColour.value.set(look.ground);
  light.fogColour.value.set(look.fog);
  light.fogThick.value = look.fogThick;
}
