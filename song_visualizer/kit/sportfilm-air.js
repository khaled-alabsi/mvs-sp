// The air of a sport film, before the athlete and the place: dust that flies past in the light, fog, flying sand with embers, and the white of a lamp.
import * as THREE from "three";
import {buildSheet, VIEW_GLSL} from "./sportfilm-view.js";

const TRAVEL = {none: 0, along: 1, across: 2};

export function buildAir(viewUniforms) {
  const uniforms = {...viewUniforms, now: {value: 0}, travel: {value: 0}, way: {value: 0}, haste: {value: 0}, horizon: {value: 0.5}, vanish: {value: 0.5}, dust: {value: 0}, fog: {value: 0}, sand: {value: 0},
                    beat: {value: 0}, flash: {value: 0}, warm: {value: new THREE.Color(1, 0.5, 0.17)}, cool: {value: new THREE.Color(0.16, 0.22, 0.31)}};
  const sheet = buildSheet(uniforms, `uniform float now, way, haste, horizon, vanish, dust, fog, sand, beat, flash; uniform int travel; uniform vec3 warm, cool; varying vec2 vAt; ${VIEW_GLSL}
    // One layer of grains: at most one in a cell, drawn as a stroke along the way it flies
    float grains(vec2 cell, float least, float seed, vec2 thin) {
      vec2 at = floor(cell), inside = fract(cell);
      float own = chance(at + seed);
      vec2 middle = vec2(0.25) + 0.5 * vec2(chance(at + seed + 3.7), chance(at + seed + 9.1));
      vec2 away = (inside - middle) / thin;
      return step(least, own) * exp(-dot(away, away) * 4.0) * (0.35 + 0.65 * chance(at + seed + 5.3));
    }
    void main() {
      vec2 p = findPlace(vAt, 1.45);
      vec3 colour = vec3(0.0); float cover = 0.0;

      // 1. Fog: two veils that pass each other, thickest near the ground
      if (fog > 0.0) {
        float veil = billow(vec2(p.x * 2.6 - now * 0.05, p.y * 3.4)) * 0.6 + billow(vec2(p.x * 1.3 + now * 0.08, p.y * 2.1 + 7.0)) * 0.6;
        float thick = clamp(fog * smoothstep(0.32, 0.85, veil) * (0.75 + 0.5 * smoothstep(0.7, 0.1, p.y)), 0.0, 0.9);
        colour = cool * thick; cover = thick;
      }
      // 2. Sand: long torn streaks that lie over everything and let the light through
      if (sand > 0.0) {
        vec2 blown = vec2(p.x * 1.7 + now * 2.3, p.y * 9.0 + sin(p.x * 5.0 + now * 1.7) * 0.5);
        float streak = billow(blown) * 0.65 + billow(blown * vec2(2.1, 2.6) + vec2(now * 2.2, 3.0)) * 0.45;
        float thick = clamp(sand * smoothstep(0.44, 0.85, streak), 0.0, 0.85);
        colour = mix(colour, warm * (0.55 + 0.6 * beat) * thick, thick) + warm * thick * 0.12; cover = cover + thick * (1.0 - cover);
      }
      // 3. Grains of dust that catch the light, in three depths
      if (dust > 0.0) {
        float sum = 0.0;
        for (int layer = 0; layer < 3; layer++) {
          float deep = float(layer);
          if (travel == 1) {
            vec2 away = (p - vec2(vanish, horizon)) * vec2(SHAPE, 1.0);
            float far = length(away);
            vec2 cell = vec2(atan(away.y, away.x) / 6.28318 * (70.0 + deep * 46.0), log(max(far, 0.001)) * (5.0 + deep * 2.0) - way * (3.0 + deep));
            sum += grains(cell, 0.8, deep * 13.0, vec2(0.12, 0.2 + haste * 1.4)) * smoothstep(0.06, 0.5, far);
          } else {
            float quick = travel == 2 ? way * (3.0 + deep * 2.4) : now * (0.12 + deep * 0.07);
            vec2 cell = vec2(p.x * (9.0 + deep * 5.0) + quick, p.y * (15.0 + deep * 9.0) - now * 0.2 + sin(p.x * 7.0 + now) * 0.15);
            sum += grains(cell, 0.82, deep * 17.0, travel == 2 ? vec2(0.2 + haste * 1.6, 0.08) : vec2(0.07, 0.11));
          }
        }
        colour += warm * sum * dust * (0.5 + 1.1 * beat);
      }
      // 4. The lamp that blinds the lens for a moment
      colour += (warm * 0.7 + 0.3) * flash * (0.25 + 1.2 * exp(-length((p - vec2(vanish, horizon)) * vec2(SHAPE, 1.0)) * 2.4));
      gl_FragColor = vec4(colour, cover);
    }`, 3);
  sheet.show = ({t, travel = "none", way = 0, haste = 0, horizon = 0.5, vanish = 0.5, dust = 0, fog = 0, sand = 0, beat = 0, flash = 0}) => {
    Object.entries({now: t, travel: TRAVEL[travel], way, haste, horizon, vanish, dust, fog, sand, beat, flash}).forEach(([name, value]) => { uniforms[name].value = value; });
  };

  return sheet;
}
