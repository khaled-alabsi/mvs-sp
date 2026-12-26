// A wall of fire that is an equalizer: `TONGUES` flames side by side, each as high as its own part of the sound is loud.
import * as THREE from "three";
import {clamp} from "./song.js";

export const TONGUES = 28;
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
      // How hot one flame is at a place, 0 to about 1.3. x from its own middle, counted in flame widths; y from the floor. The heat falls
      // softly to its sides and to its tip, and two moving veils of noise eat into it, the more the higher: so its tip is torn and never cut
      float flame(float x, float y, float tall, float seed, float speed) {
        float rise = y / tall;
        float lean = (billow(vec2(seed * 9.1, y * 2.6 - now * 1.3)) - 0.47) * 2.4 * min(rise, 1.4);
        vec2 at = vec2((x + lean) * 1.15 + seed * 17.0, y * 5.2 - now * speed);
        vec2 bend = vec2(billow(at * 1.3 + 4.1), billow(at * 1.3 + 9.7)) - 0.47;
        float veil = billow(at * vec2(1.9, 1.0) + bend * 1.7);
        float across = (x + lean) / mix(1.05, 0.5, clamp(rise, 0.0, 1.0));
        float shape = exp(-across * across * 5.2) * (1.3 - rise);
        float eaten = shape + (veil - 0.52) * (0.42 + 1.2 * min(rise, 1.0));
        // the last factor ends a flame before the place where the loop below stops looking for it
        return max(0.0, eaten) * smoothstep(1.5, 0.8, rise) * smoothstep(1.48, 0.95, abs(x));
      }
      // the colours a fire has by its heat: dark red, orange, yellow, nearly white
      vec3 colourOfHeat(float hot) {
        return vec3(1.5, 0.52, 0.1) * pow(vec3(min(hot, 0.98)), vec3(1.3, 2.3, 4.6));
      }
      void main() {
        float along = vUv.x * float(${TONGUES});
        float y = vUv.y;
        float front = 0.0, back_ = 0.0;
        // the flames beside this place reach over it too; behind them stands a second row, wider, slower and darker
        for (int step_ = -1; step_ <= 1; step_++) {
          int place = int(floor(along)) + step_;
          if (place >= 0 && place < ${TONGUES}) {
            float tall = 0.07 + heights[place] * (0.6 + rage * 0.26);
            front += pow(flame(along - float(place) - 0.5, y, tall, float(place) + 1.0, 3.6 + rage * 1.4), 1.25);
          }
          int far = int(floor(along * 0.5 + 0.25)) + step_;
          if (far >= 0 && far <= ${TONGUES / 2}) {
            float loud = max(heights[min(far * 2, ${TONGUES - 1})], heights[max(far * 2 - 1, 0)]);
            back_ += flame(along * 0.5 + 0.25 - float(far) - 0.5, y, 0.09 + loud * (0.72 + rage * 0.26), float(far) + 40.0, 2.3 + rage);
          }
        }
        // a low bed of embers joins their feet
        front += smoothstep(0.1, 0.0, y - billow(vec2(vUv.x * wide * 14.0, y * 9.0 - now * 2.2)) * 0.07) * 0.5;
        // the sheet has a top edge: every flame is gone before it
        front *= smoothstep(1.0, 0.8, y);
        back_ *= smoothstep(1.0, 0.75, y);
        // where the feet of all flames run together they would add up to one pale band
        front *= mix(0.62, 1.0, smoothstep(0.05, 0.38, y));
        vec3 colour = colourOfHeat(front) + colourOfHeat(back_ * 0.55) * vec3(0.5, 0.34, 0.3) * (1.0 - min(front, 1.0));
        // the air above glows a little, with smoke in it
        float smoke = billow(vec2(vUv.x * wide * 2.6, y * 2.4 - now * 0.35));
        vec3 air = vec3(0.3, 0.045, 0.01) * smoke * smoothstep(1.0, 0.1, y) * (0.16 + rage * 0.42);
        float ends = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
        float much = clamp(front + back_ * 0.5, 0.0, 1.0) * ends;
        gl_FragColor = vec4((colour + air * (1.0 - much)) * ends * heat, much * 0.9);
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
