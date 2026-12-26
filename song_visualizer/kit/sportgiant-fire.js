// A wall of fire that is an equalizer: `TONGUES` flames side by side, each as high as its own part of the sound is loud.
import * as THREE from "three";
import {clamp} from "./song.js";

export const TONGUES = 24;
const LOW_SHARE = 0.02;       // the wall reads the sound from here ...
const HIGH_SHARE = 0.86;      // ... to here: the highest bands of a rapped song are nearly empty and would leave dead flames

const FIRE_GLSL = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float billow(vec2 p) { float sum = 0.0, part = 0.5; for (int i = 0; i < 5; i++) { sum += part * grain(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; part *= 0.5; } return sum; }`;

// The height of each flame at a moment, 0 to 1. The loud bass stands in the middle and the high sounds at both sides, so the giant's
// shoulders are framed by the flames that jump on the kick
export function readFlameHeights(song, t, heightList) {
  for (let place = 0; place < TONGUES; place += 1) {
    const fromMiddle = Math.abs(place - (TONGUES - 1) / 2) / ((TONGUES - 1) / 2);
    const sideStep = place % 2 ? 0.02 : 0;       // the two flames of a pair read neighbouring sounds, so the wall is no mirror
    const share = LOW_SHARE + (HIGH_SHARE - LOW_SHARE) * clamp(fromMiddle + sideStep);
    // a flame shoots up at once and sinks slowly: the highest of the last moments, each older one weaker
    let height = 0;
    for (let back = 0; back < 6; back += 1) height = Math.max(height, song.bandAt(Math.max(0, t - back * 0.045), share) * (1 - back * 0.14));
    heightList[place] = clamp(height);
  }

  return heightList;
}

// The wall stands as one sheet of light behind the giant. `width` and `height` are its size in the scene
export function buildFireWall(width, height) {
  const heightList = new Float32Array(TONGUES);
  const uniforms = {now: {value: 0}, heights: {value: heightList}, rage: {value: 0}, heat: {value: 1}, wide: {value: width / height}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, rage, heat, wide, heights[${TONGUES}]; varying vec2 vUv; ${FIRE_GLSL}
      // one flame: x from its own middle, counted in flame widths; y from the floor
      vec2 flame(float x, float y, float tall, float seed) {
        float rise = y / max(tall, 0.02);
        if (rise > 1.35) return vec2(0.0);
        float sway = (billow(vec2(seed * 9.1, y * 3.0 - now * 1.7)) - 0.5) * 1.5 * rise;
        float torn = billow(vec2((x + sway) * 1.9 + seed * 17.0, y * 6.5 - now * (3.4 + rage * 1.4)));
        float half_ = mix(0.78, 0.05, pow(clamp(rise, 0.0, 1.0), 0.85));
        float edge = abs(x + sway) + (torn - 0.47) * (0.55 + rise * 1.1);
        float body = smoothstep(half_, half_ * 0.45, edge) * smoothstep(1.22, 0.72, rise + (torn - 0.5) * 0.9);
        float core = smoothstep(half_ * 0.62, 0.0, edge + rise * 0.24) * smoothstep(0.85, 0.1, rise);
        return vec2(body, core);
      }
      void main() {
        float along = vUv.x * float(${TONGUES});
        float y = vUv.y;
        vec2 fire = vec2(0.0);
        // the flames beside this place reach over it too
        for (int step_ = -1; step_ <= 1; step_++) {
          int place = int(floor(along)) + step_;
          if (place < 0 || place >= ${TONGUES}) continue;
          float tall = 0.05 + heights[place] * (0.62 + rage * 0.26);
          vec2 one = flame(along - float(place) - 0.5, y, tall, float(place) + 1.0);
          fire = max(fire, one);
        }
        // a low bed of embers joins their feet
        float bed = smoothstep(0.075, 0.0, y - billow(vec2(vUv.x * wide * 14.0, y * 9.0 - now * 2.2)) * 0.07);
        fire = max(fire, vec2(bed * 0.8, bed * 0.45));
        vec3 colour = mix(vec3(0.42, 0.022, 0.004), vec3(1.05, 0.26, 0.016), smoothstep(0.05, 0.85, fire.x));
        colour = mix(colour, vec3(1.7, 0.92, 0.2), fire.y * 0.92);
        // the air above glows a little, with smoke in it
        float smoke = billow(vec2(vUv.x * wide * 2.6, y * 2.4 - now * 0.35));
        vec3 air = vec3(0.32, 0.05, 0.012) * smoke * smoothstep(1.0, 0.1, y) * (0.16 + rage * 0.42);
        float ends = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
        float much = fire.x * ends;
        gl_FragColor = vec4((colour * much + air * (1.0 - much) * ends) * heat, much * 0.92);
      }`,
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0), material);
  // `rage` 0 to 1: how wild the fire is; `heat` 0 puts it out
  wall.show = (song, t, rage, heat) => {
    readFlameHeights(song, t, heightList);
    uniforms.now.value = t;
    uniforms.rage.value = rage;
    uniforms.heat.value = heat;
  };

  return wall;
}
