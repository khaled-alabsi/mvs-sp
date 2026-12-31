// The plants of Caravan of Stars: the queen of the night, whose sixty long petals open in the dark; the desert rose with its swollen foot; the aloe, a torch of hanging tubes; and the date
// palm with feathered leaves and hanging fruit.
import * as THREE from "three";
import {AIR, NOISE} from "./starcaravan-air.js";
import {THROUGH_LAKE} from "./starcaravan-land.js";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {buildRandom} from "./song.js";

const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();
const BOUGHS = 6, TUBES = 190;

const KIND_DICT = {
  // Flat arching stems with notched edges; from one of them a scaled tube bends out and holds the flower: thin golden rays bent back, broad white petals, a brush of threads, a pale star
  queen: {
    sheets: (fine) => [...rangeOf(9, (stem) => [{kind: 0, number: stem, own: chanceOf(stem), rows: fine ? 44 : 20, cols: fine ? 10 : 4}]), {kind: 1, number: 0, own: 0.5, rows: 26, cols: 14}, ...rangeOf(18, (scale_) => [{kind: 6, number: scale_, own: chanceOf(scale_), rows: 6, cols: 3}]),
      ...rangeOf(30, (ray) => [{kind: 2, number: ray, own: chanceOf(ray), rows: fine ? 22 : 10, cols: fine ? 6 : 3}]), ...rangeOf(30, (petal) => [{kind: 3, number: petal, own: chanceOf(petal), rows: fine ? 24 : 11, cols: fine ? 12 : 6}]),
      ...rangeOf(fine ? 110 : 44, (thread) => [{kind: 4, number: thread * (fine ? 1 : 2.5), own: chanceOf(thread), rows: 8, cols: 2}]), ...rangeOf(12, (arm) => [{kind: 5, number: arm, own: chanceOf(arm), rows: 7, cols: 3}])],
    place: `
      uniform float wind;
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, sway = wind * 0.02 * sin(time * 1.1 + aOwn.z * 30.0);
        if (kind < 0.5) { float turn = 3.6 + number * 0.70 + aOwn.z * 0.6, notch = pow(abs(sin(u * 22.0 + own * 6.0)), 0.6); vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.12 + 0.35 * own, 1.0 + 1.1 * own, u) * (0.85 + 0.45 * own) * grown; float wide = 0.075 * smoothstep(0.0, 0.12, u) * pow(1.0 - u, 0.30) * (0.72 + 0.34 * notch); return vec3(0.0, at.x, 0.0) + out_ * at.y + side * v * wide * grown + vec3(0.0, 0.03 * v * v * sin(u * 9.0), 0.0); }
        // the tube rises, bends forward and looks at the viewer
        vec2 way = arc(-0.10, 1.75, 1.0) * 0.52; vec3 top = vec3(sway, 0.36 + way.x, 0.06 + way.y) * grown, axis = normalize(vec3(0.0, cos(1.65), sin(1.65))), first = vec3(1.0, 0.0, 0.0), second = cross(axis, first); float late = open_, big = 0.50 * smoothstep(0.35, 1.0, grown);
        if (kind > 5.5 || (kind > 0.5 && kind < 1.5)) { float s = kind < 1.5 ? u : 0.10 + 0.85 * number / 18.0, bend = -0.10 + 1.75 * s; vec2 at = arc(-0.10, 1.75, s) * 0.52; vec3 heart = vec3(sway * s, 0.36 + at.x, 0.06 + at.y) * grown, ahead = vec3(0.0, cos(bend), sin(bend)), over = cross(ahead, first); float r = (0.034 + 0.030 * smoothstep(0.55, 1.0, s) + 0.012 * smoothstep(0.2, 0.0, s)) * grown; if (kind < 1.5) return heart + (first * cos(a) + over * sin(a)) * r; float turn = number * 2.39996; vec3 out_ = first * cos(turn) + over * sin(turn), side = cross(ahead, out_); return heart + out_ * (r + 0.045 * u * u) + ahead * 0.13 * u * grown + side * v * 0.014 * (1.0 - u); }
        if (kind < 2.5) { float turn = number * 2.39996 + 0.3 * own, rank = number / 30.0, lean = mix(0.10, 2.05 - 0.50 * rank, late), bend = mix(-0.12, 0.55 - 0.30 * own, late); vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(lean, bend, u) * (0.92 + 0.22 * own); return top + (axis * (at.x - 0.02) + out_ * (0.09 + at.y) + side * (v * 0.040 * leafWidth(u, 0.25, 0.55) * 1.4 + 0.05 * sin(u * 3.0 + own * 20.0) * u * late)) * big; }
        if (kind < 3.5) { float rank = number / 30.0, turn = number * 2.39996 + 1.0, lean = mix(0.06, mix(1.28, 0.62, rank), smoothstep(0.0, 1.0, late * 1.25 - 0.25 * rank)), bend = mix(-0.10, -0.42 + 0.25 * own, late); vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(lean, bend, u) * (0.86 - 0.12 * rank + 0.10 * own); float w = 0.155 * leafWidth(u, 0.42, 0.30) * 1.40, t = lean + bend * u; return top + (axis * at.x + out_ * (0.07 + at.y) + side * v * w + (axis * sin(t) - out_ * cos(t)) * (1.1 * v * v * w + 0.010 * sin(v * 7.0 + own * 9.0) * u)) * big; }
        if (kind < 4.5) { float rank = sqrt((number + 0.5) / 110.0), turn = number * 2.39996; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); float low = smoothstep(0.4, -0.8, sin(turn)), lean = 0.10 + 0.55 * rank; vec2 at = arc(lean, -0.45 + 0.5 * low, u) * (0.44 + 0.14 * own + 0.08 * low) * smoothstep(0.15, 0.7, late); return top + (axis * (0.04 + at.x) + out_ * (0.04 + 0.05 * rank + at.y) + side * v * mix(0.0045, 0.018, smoothstep(0.86, 0.93, u))) * big; }
        float turn = number / 12.0 * 6.28318; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_), heart = axis * (0.60 * smoothstep(0.2, 0.9, late)) - second * 0.10; vec2 at = arc(0.75 * late, 0.7, u) * 0.115; return top + (heart + axis * at.x + out_ * at.y + side * v * 0.011) * big * smoothstep(0.1, 0.4, late);
      }`,
    paint: `
      if (vPart.x < 0.5) { float rib = smoothstep(0.10, 0.02, abs(v)); own = mix(vec3(0.10, 0.22, 0.09), vec3(0.30, 0.42, 0.18), 0.5 * u + 0.4 * own_); own = mix(own, vec3(0.44, 0.52, 0.28), rib * 0.5); own = mix(own, vec3(0.46, 0.24, 0.20), smoothstep(0.85, 1.0, abs(v)) * 0.5); thin = 0.35; gloss = 0.5; }
      else if (vPart.x < 1.5 || vPart.x > 5.5) { own = mix(vec3(0.32, 0.38, 0.18), vec3(0.62, 0.38, 0.28), 0.6 * u + 0.4 * own_); thin = 0.4; }
      else if (vPart.x < 2.5) { own = mix(vec3(0.62, 0.36, 0.12), vec3(0.96, 0.78, 0.42), smoothstep(0.0, 0.6, u) * 0.7 + 0.3 * own_); thin = 0.9; shine = vec3(1.0, 0.72, 0.34) * (0.02 + 0.35 * vLevel) * vOpen; }
      else if (vPart.x < 3.5) { float vein = smoothstep(0.35, 0.05, abs(fract(v * 5.5) - 0.5)) * near_; own = mix(vec3(0.86, 0.90, 0.70), vec3(0.97, 0.97, 0.98), smoothstep(0.0, 0.35, u)) * (1.0 - 0.10 * vein); thin = 1.0; shine = mix(vec3(1.0, 0.92, 0.62), vec3(0.72, 0.84, 1.0), smoothstep(0.1, 0.7, u)) * (0.10 + 0.55 * vLevel) * vOpen * (0.4 + 0.6 * (1.0 - u)); }
      else if (vPart.x < 4.5) { own = mix(vec3(0.88, 0.92, 0.66), vec3(0.96, 0.82, 0.38), smoothstep(0.80, 0.92, u)); thin = 0.8; shine = vec3(1.0, 0.84, 0.42) * (0.05 + 0.3 * vLevel); }
      else { own = vec3(0.94, 0.95, 0.76); thin = 0.6; }`},
  // A grey foot swollen like a flask, short boughs, dark shining leaves at their ends, and wide flowers: five petals, white in the middle, deep rose at the edge
  rose: {
    sheets: (fine) => [{kind: 0, number: 0, own: 0.5, rows: fine ? 40 : 16, cols: fine ? 40 : 16}, ...rangeOf(BOUGHS, (bough) => [{kind: 1, number: bough * 100, own: chanceOf(bough), rows: fine ? 20 : 9, cols: fine ? 14 : 8}, ...rangeOf(9, (leaf) => [{kind: 2, number: bough * 100 + leaf, own: chanceOf(leaf * 3 + bough), rows: fine ? 14 : 7, cols: fine ? 8 : 4}]),
      ...rangeOf(3, (flower) => [...rangeOf(5, (petal) => [{kind: 3, number: bough * 100 + flower * 10 + petal, own: chanceOf(petal + flower * 5 + bough), rows: fine ? 18 : 8, cols: fine ? 16 : 7}]), {kind: 4, number: bough * 100 + flower * 10, own: 0.5, rows: 10, cols: 14}, ...(fine ? rangeOf(5, (thread) => [{kind: 5, number: bough * 100 + flower * 10 + thread, own: chanceOf(thread), rows: 8, cols: 1}]) : [])])])],
    place: `
      uniform float wind;
      vec3 boughAt(float bough, float s, out vec3 ahead) { float turn = bough * 2.39996 + aOwn.z * 6.0, tip = 0.30 + 0.62 * fract(bough * 0.618 + aOwn.z * 3.0), curl = -0.55 * tip; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)); vec2 at = arc(tip, curl, s) * (0.38 + 0.38 * fract(bough * 0.37 + aOwn.z)) * grown; float bend = tip + curl * s; ahead = vec3(0.0, cos(bend), 0.0) + out_ * sin(bend); return vec3(0.0, 0.26 * grown + at.x, 0.0) + out_ * (0.06 + at.y) + vec3(1.0, 0.0, 0.3) * wind * 0.010 * sin(time * 1.4 + bough + aOwn.z * 20.0) * s; }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) { float fold = 1.0 + 0.07 * sin(a * 3.0 + aOwn.z * 9.0) + 0.045 * sin(a * 7.0 + u * 6.0 + aOwn.z * 20.0) + 0.02 * sin(u * 40.0 + a * 2.0), r = mix(0.20, 0.31, smoothstep(0.0, 0.20, u)) * mix(1.0, 0.52, smoothstep(0.20, 0.95, u)) * fold, rise = 0.0;
          // the foot does not end under the arms: it rises into each of them, and closes in a low saddle between them
          for (int one = 0; one < ${BOUGHS}; one += 1) rise += exp(6.0 * (cos(a - float(one) * 2.39996 - aOwn.z * 6.0) - 1.0));
          r = (r + 0.050 * min(rise, 1.2) * smoothstep(0.45, 0.85, u)) * sqrt(max(1.0 - pow(u, 9.0), 0.0)); return vec3(cos(a) * r, -0.03 + 0.50 * u, sin(a) * r) * grown; }
        float bough = floor(number / 100.0 + 0.001), rest = number - bough * 100.0; vec3 ahead; if (kind < 1.5) { vec3 heart = boughAt(bough, u, ahead), across = normalize(cross(ahead, vec3(0.31, 0.2, 0.93))), over = cross(across, ahead); return heart + (across * cos(a) + over * sin(a)) * (mix(0.056, 0.030, u) + 0.075 * exp(-u * 4.5)) * (1.0 + 0.035 * sin(u * 23.0 + bough) + 0.05 * sin(a * 3.0 + bough * 2.0) * (1.0 - u)) * grown; }
        vec3 tip = boughAt(bough, 1.0, ahead), across = normalize(cross(ahead, vec3(0.31, 0.2, 0.93))), over = cross(across, ahead);
        if (kind < 2.5) { float turn = rest * 2.39996 + bough, s = 0.86 + 0.14 * rest / 9.0; vec3 foot = boughAt(bough, s, ahead), out_ = across * cos(turn) + over * sin(turn), side = normalize(cross(ahead, out_)); vec2 at = arc(0.75 + 0.45 * own, 0.6, u) * (0.19 + 0.06 * own) * grown; float t = 0.75 + 0.45 * own + 0.6 * u, w = 0.060 * leafWidth(u, 0.85, 0.28) * 1.7; return foot + ahead * at.x + out_ * at.y + side * v * w * grown + (ahead * sin(t) - out_ * cos(t)) * abs(v) * w * 0.45; }
        // the flower: a slim tube, five petals that overlap like a slow wheel, their edges in waves
        float flower = floor(rest / 10.0 + 0.001), one = rest - flower * 10.0, turn = flower * 2.1 + bough * 1.3 + aOwn.z * 5.0, late = clamp(open_ * 1.4 - 0.18 * flower - 0.10 * fract(bough * 0.618), 0.0, 1.0); vec3 aside = across * cos(turn) + over * sin(turn), axis = normalize(ahead * 0.75 + aside * 0.55 + vec3(0.0, 0.10, 0.38)), first = normalize(cross(axis, vec3(0.13, 0.9, 0.2))), second = cross(axis, first), top = tip + ahead * 0.04 + aside * 0.075 + axis * 0.10 * grown; float big = 0.158 * smoothstep(0.55, 1.0, grown) * (0.85 + 0.25 * fract(bough * 0.77 + flower * 0.31));
        if (kind < 3.5) { float round_ = one / 5.0 * 6.28318; vec3 out_ = first * cos(round_) + second * sin(round_), side = cross(axis, out_); float lean = mix(0.08, 1.02, late), bend = mix(-0.05, 0.62, late); vec2 at = arc(lean, bend, u); float w = 0.56 * leafWidth(u, 0.75, 0.24) * 1.40 * mix(0.35, 1.0, late), t = lean + bend * u; return top + (axis * at.x + out_ * (0.10 + at.y) + side * (v * w + 0.10 * u * late) + (axis * sin(t) - out_ * cos(t)) * (-0.12 * v * u + 0.045 * sin(v * 6.5 + own * 20.0) * u * u * late)) * big; }
        if (kind < 4.5) return top + (axis * mix(-0.80, 0.16, u) + (first * cos(a) + second * sin(a)) * mix(0.06, 0.21, smoothstep(0.3, 1.0, u))) * big; float round_ = one / 5.0 * 6.28318 + 0.6; vec3 out_ = first * cos(round_) + second * sin(round_); vec2 at = arc(0.12, 0.35, u) * 0.52; return top + (axis * at.x + out_ * (0.03 + at.y) + cross(axis, out_) * v * 0.012 * (1.0 - u)) * big * late;
      }`,
    paint: `
      if (vPart.x < 1.5) {
        // one bark for the foot and its arms, measured along and round in lengths, not in shares: a smooth grey skin with fine creases across, pale lines where it has grown too fast, and corky spots
        bool isArm = vPart.x > 0.5; float along = isArm ? 0.26 + 0.56 * u : 0.50 * u, wide = isArm ? 0.17 : 0.72, home = isArm ? floor(vNumber / 100.0 + 0.5) * 3.7 : 0.0, closing = smoothstep(0.7, 1.0, v); vec2 here = vec2(v * wide + home, along), there_ = vec2((v - 2.0) * wide + home, along);
        #define BARK(way) mix(noise2(here * way), noise2(there_ * way), closing)
        float cloud = BARK(vec2(7.0, 9.0)), crease = BARK(vec2(9.0, 74.0)), fine_ = BARK(vec2(30.0, 190.0)), line_ = 1.0 - smoothstep(0.0, 0.10, abs(BARK(vec2(26.0, 5.0)) - 0.5)), spot_ = 0.6 * smoothstep(0.66, 0.98, BARK(vec2(70.0, 110.0)) * 0.75 + 0.25 * BARK(vec2(210.0, 290.0)));
        float high = 0.0045 * crease * smoothstep(0.35, 0.7, cloud) + 0.0012 * fine_ * near_ + 0.0030 * spot_ - 0.0020 * line_; vec3 stepX = dFdx(vWorld), stepY = dFdy(vWorld), sideX = cross(stepY, n), sideY = cross(n, stepX); float turn_ = dot(stepX, sideX);
        n = normalize(abs(turn_) * n - 2.6 * sign(turn_) * (dFdx(high) * sideX + dFdy(high) * sideY)); own = mix(vec3(0.36, 0.33, 0.27), vec3(0.64, 0.58, 0.48), 0.60 * cloud + 0.25 * crease + 0.15 * fine_); own = mix(own, vec3(0.70, 0.66, 0.54), 0.45 * line_ * (1.0 - spot_)); own = mix(own, vec3(0.34, 0.26, 0.19), 0.55 * spot_);
        own = mix(own, vec3(0.40, 0.44, 0.28), 0.45 * smoothstep(0.45, 0.80, along)); own *= mix(0.60, 1.0, smoothstep(0.0, 0.14, along)) * (isArm ? mix(0.80, 1.0, smoothstep(0.0, 0.22, u)) : 1.0); gloss = 0.16; velvet = 0.0; }
      else if (vPart.x < 2.5) { float rib = smoothstep(0.09, 0.02, abs(v)); own = mix(vec3(0.07, 0.19, 0.07), vec3(0.20, 0.38, 0.14), 0.5 * u + 0.4 * own_); own = mix(own, vec3(0.54, 0.62, 0.36), rib * 0.6); thin = 0.4; gloss = 0.7; }
      else if (vPart.x < 3.5) { float edge = smoothstep(0.42, 0.98, u + 0.18 * v * v), vein = smoothstep(0.35, 0.08, abs(fract(v * 6.0) - 0.5)) * near_; own = mix(vec3(0.98, 0.90, 0.92), tone, edge); own *= 1.0 - 0.08 * vein; own = mix(own, vec3(0.98, 0.84, 0.44), smoothstep(0.22, 0.02, u) * 0.7); thin = 0.85; shine = mix(vec3(1.0, 0.72, 0.62), tone, edge) * (0.02 + 0.65 * vLevel); }
      else if (vPart.x < 4.5) { own = isBack ? mix(vec3(0.98, 0.80, 0.30), vec3(0.86, 0.36, 0.30), 1.0 - u) : mix(vec3(0.50, 0.54, 0.26), tone * 0.8, u); thin = 0.6; } else { own = vec3(0.92, 0.74, 0.62); thin = 0.6; }`},
  // Thick leaves with teeth in a wheel, a stem out of their middle, and round its upper half a torch of hanging tubes: the lowest open and golden, the highest still small red buds
  aloe: {
    sheets: (fine) => [...rangeOf(26, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: fine ? 40 : 16, cols: fine ? 12 : 6}]), {kind: 1, number: 0, own: 0.5, rows: 18, cols: 8}, ...rangeOf(fine ? TUBES : TUBES / 2, (tube) => [{kind: 2, number: tube * (fine ? 1 : 2), own: chanceOf(tube), rows: fine ? 12 : 6, cols: fine ? 10 : 6}, ...(fine ? [{kind: 3, number: tube, own: chanceOf(tube), rows: 4, cols: 2}] : [])])],
    place: `
      uniform float wind;
      vec3 stemAt(float s) { float sway = wind * (0.030 * sin(time * 1.1 + aOwn.z * 30.0) + 0.010 * sin(time * 2.7)) * s * s; return vec3(sway + 0.05 * s * s * (aOwn.z - 0.5), 0.10 + 0.95 * s, sway * 0.4) * grown; }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) { float rank = number / 26.0, turn = number * 2.39996 + aOwn.z * 6.0, lean = mix(1.28, 0.22, rank), bend = mix(-0.35, 0.45, rank) - 0.4 * own; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(lean, bend, u) * (0.52 - 0.10 * rank + 0.08 * own) * grown; float t = lean + bend * u, teeth = pow(abs(fract(u * 17.0) * 2.0 - 1.0), 3.0) * smoothstep(0.86, 1.0, abs(v)), w = 0.080 * pow(1.0 - u, 0.72) * (1.0 + 0.24 * teeth); vec3 up_ = vec3(0.0, sin(t), 0.0) - out_ * cos(t); return vec3(0.0, 0.02 + at.x, 0.0) + out_ * (0.03 + at.y) + side * v * w * grown + up_ * (v * v * 0.055 - 0.02) * (1.0 - u) * grown; }
        if (kind < 1.5) return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.022, 0.010, u);
        // open tubes hang close to the stem, the ones above them stand out, the buds at the top still look up
        float s = 0.46 + 0.54 * pow(number / ${TUBES.toFixed(1)}, 0.92), turn = number * 2.39996, ripe = clamp(open_ * 1.5 - (s - 0.46) * 1.7 + 0.15, 0.0, 1.0), top_ = smoothstep(0.80, 1.0, s); vec3 heart = stemAt(s), out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); float lean = mix(0.55, mix(1.9, 2.75, smoothstep(0.92, 0.46, s)), ripe * (1.0 - 0.6 * top_)), long_ = mix(0.115, 0.040, top_) * smoothstep(0.45, 0.95, grown); vec3 way = vec3(0.0, cos(lean), 0.0) + out_ * sin(lean), over = cross(side, way), foot = heart + out_ * (0.018 + 0.036 * (1.0 - top_)) + vec3(0.0, 0.012, 0.0);
        if (kind < 2.5) { float r = 0.0088 * mix(1.0, 0.60, top_) * (0.55 + 0.75 * sin(3.14159 * pow(u, 0.8) * 0.86)) * (1.0 + 0.45 * smoothstep(0.88, 1.0, u) * ripe) * smoothstep(0.45, 0.95, grown); return foot + way * long_ * u + (side * cos(a) + over * sin(a)) * r; }
        return foot + way * long_ * (1.0 + 0.26 * u * ripe) + side * (v * 0.0016 + 0.006 * sin(own * 30.0) * u) + over * 0.006 * cos(own * 30.0) * u;
      }`,
    paint: `
      if (vPart.x < 0.5) { float spot_ = smoothstep(0.62, 0.72, noise2(vec2(v * 6.0 + own_ * 20.0, u * 18.0))) * near_; own = mix(vec3(0.16, 0.30, 0.24), vec3(0.42, 0.54, 0.40), 0.5 * u + 0.35 * own_); own = mix(own, vec3(0.66, 0.74, 0.58), spot_ * 0.45); own = mix(own, vec3(0.72, 0.34, 0.20), max(smoothstep(0.88, 1.0, abs(v)) * 0.8, smoothstep(0.80, 1.0, u) * 0.6)); thin = 0.25; gloss = 0.4; }
      else if (vPart.x < 1.5) own = mix(vec3(0.34, 0.40, 0.22), vec3(0.56, 0.30, 0.20), u);
      else { float s = vNumber / ${TUBES.toFixed(1)}, late = clamp(vOpen * 1.25 - s * 1.25, 0.0, 1.0); own = mix(tone0 * (0.75 + 0.35 * u), tone1, late * smoothstep(0.0, 0.7, u) * 0.9 + 0.1 * own_); own = mix(own, vec3(0.44, 0.56, 0.24), smoothstep(0.86, 0.98, u) * (vPart.x < 2.5 ? 0.6 : 0.0)); if (vPart.x > 2.5) own = vec3(1.0, 0.76, 0.24); thin = 0.7; gloss = 0.25; float flame = smoothstep(0.16, 0.0, abs(s - vLevel * 1.15 + 0.05)); shine = mix(vec3(1.0, 0.62, 0.16), vec3(1.0, 0.22, 0.06), s) * lit * (0.05 + 0.32 * smoothstep(s - 0.1, s + 0.1, vLevel * 1.2) + 0.9 * flame * vLevel) * vOpen; }`},
};

export const OASIS = {code: `${NOISE} ${AIR} ${THROUGH_LAKE}`, order: -5, hide: "if (flip < 0.0 && !isInLake(vWorld)) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), eye = view * vec3(1.0, flip, 1.0); vec3 colour = lightIt(own, up_, at) + throughIt(own, up_, at) * thin + own * inside * 0.04 + shine;
  colour += gloss * sunColour * pow(max(dot(up_, normalize(eye + sunWay)), 0.0), 34.0) * 0.45; colour += own * vLevel * 0.22;`};

// `kind`: queen, rose or aloe. What `spotList` holds and what comes back stands at buildPlants
const TONE_DICT = {queen: [0xffffff, 0xffffff], rose: [0xd81e62, 0xf04c86], aloe: [0xe0341c, 0xf4a41e]};
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {tones: TONE_DICT[kind], ...more, world: OASIS});

// ---------- the date palm ----------
const LEAFLETS = 96;
// One leaf: a bowed rib and two rows of narrow leaflets that hang from it. The plant's `tone` says how far the leaf hangs down
const FROND = {
  sheets: () => [{kind: 0, number: 0, own: 0.5, rows: 18, cols: 2}, ...Array.from({length: LEAFLETS}, (_, number) => ({kind: 1, number, own: chanceOf(number), rows: 5, cols: 1}))],
  place: `
    uniform float wind;
    vec3 ribAt(float s, out vec3 ahead, out vec3 over) { float lean = mix(0.12, 1.75, aOwn.w), bend = mix(0.95, 1.05, aOwn.w), shake = wind * (0.05 * sin(time * 1.25 + aOwn.z * 40.0) + 0.018 * sin(time * 3.1 + aOwn.z * 90.0)) * s; vec2 at = arc(lean, bend, s); float t = lean + bend * s; ahead = normalize(vec3(sin(t), cos(t), shake * 1.4)); over = normalize(vec3(-cos(t), sin(t), 0.0)); return vec3(at.y, at.x, shake * s * 0.6) * grown; }
    vec3 findPlace(float u, float v) {
      vec3 ahead, over; if (aPart.x < 0.5) { vec3 rib = ribAt(u, ahead, over); return rib + cross(ahead, over) * v * mix(0.022, 0.003, u) + over * 0.010 * (1.0 - v * v); }
      float side_ = mod(position.z, 2.0) * 2.0 - 1.0, s = 0.13 + 0.87 * floor(position.z / 2.0) / ${(LEAFLETS / 2 - 1).toFixed(1)}, own = aPart.y; vec3 foot = ribAt(s, ahead, over), aside = cross(ahead, over) * side_; float long_ = 0.31 * pow(sin(3.14159 * mix(0.14, 0.93, s)), 0.6) * (0.88 + 0.24 * own), sink = 0.5 + 0.5 * aOwn.w; vec3 way = normalize(ahead * mix(0.55, 1.1, s) + aside * 0.95 + over * (0.40 - 0.2 * own)), across = normalize(cross(way, over)); float flutter = wind * 0.02 * sin(time * 4.0 + own * 40.0 + aOwn.z * 20.0) * u;
      return foot + (way * u + vec3(0.0, -0.42 * sink * u * u + flutter, 0.0)) * long_ * grown + across * v * 0.0135 * (1.0 - 0.85 * u * u) * grown;
    }`,
  paint: "if (vPart.x < 0.5) { own = mix(vec3(0.62, 0.50, 0.26), vec3(0.40, 0.46, 0.18), u); thin = 0.2; } else { own = mix(tone * 0.62, tone * 1.15, 0.6 * u + 0.4 * own_); own = mix(own, vec3(0.66, 0.54, 0.30), smoothstep(0.86, 1.0, vTone) * 0.8); thin = 0.75; gloss = 0.35; shine = vec3(0.5, 0.7, 1.0) * vLevel * 0.10; }",
};
// A bunch of dates: thirty golden threads that bow over and hang, with fruit on their lower half
const THREADS = 26;
const DATES = {
  sheets: () => [{kind: 0, number: 0, own: 0.5, rows: 10, cols: 4}, ...Array.from({length: THREADS}, (_, number) => [{kind: 1, number: number * 20, own: chanceOf(number), rows: 8, cols: 1}, ...Array.from({length: 7}, (_, fruit) => ({kind: 2, number: number * 20 + fruit, own: chanceOf(number * 7 + fruit), rows: 6, cols: 6}))]).flat()],
  place: `
    uniform float wind;
    vec3 threadAt(float thread, float s) { float turn = thread * 2.39996, wide = 0.10 + 0.24 * sqrt((thread + 0.5) / ${THREADS.toFixed(1)}), shake = wind * 0.02 * sin(time * 1.5 + aOwn.z * 30.0) * s; return vec3(0.34 + cos(turn) * wide * sin(min(s * 1.9, 1.57)) + shake, 0.10 - s * (0.58 + 0.16 * fract(thread * 0.37)) + 0.10 * s * (1.0 - s), sin(turn) * wide * sin(min(s * 1.9, 1.57))); }
    vec3 findPlace(float u, float v) {
      float a = v * 3.14159, number = position.z; if (aPart.x < 0.5) { vec2 at = arc(0.35, 1.9, u) * 0.42; return vec3(at.y, at.x - 0.12, 0.0) + vec3(0.0, sin(a), cos(a)) * 0.022; }
      float thread = floor(number / 20.0 + 0.001), one = number - thread * 20.0; if (aPart.x < 1.5) return threadAt(thread, u) + vec3(0.0, 0.0, v * 0.005);
      vec3 heart = threadAt(thread, 0.36 + 0.62 * one / 6.0); float turn = one * 2.4 + thread, r = 0.021 * sin(3.14159 * u); return heart + vec3(cos(turn), 0.0, sin(turn)) * 0.020 + vec3(cos(a) * r, 0.036 * cos(3.14159 * u) - 0.01, sin(a) * r);
    }`,
  paint: "if (vPart.x < 1.5) own = vec3(0.86, 0.60, 0.20); else { own = mix(tone0, tone1, own_); gloss = 0.8; shine = vec3(1.0, 0.55, 0.14) * lit * (0.03 + 0.8 * vLevel); }",
};

// A trunk with the ring of a fallen leaf at every hand's breadth, a crown of `leaves` and four bunches of fruit. `lean`: how far its head stands beside its foot
export function buildPalm(air, light, {x, y = 0, z, high = 16, lean = [1.5, 0], seed = 3, leaves = 34, long = 7.2, isFruiting = true}) {
  const random = buildRandom(seed), pointList = [], STEPS = 60;
  for (let step = 0; step <= STEPS; step += 1) { const s = step / STEPS; pointList.push({at: new THREE.Vector3(lean[0] * s ** 1.6 + 0.12 * Math.sin(s * 7 + seed), -0.8 + (high + 0.8) * s, lean[1] * s ** 1.6 + 0.12 * Math.sin(s * 5 + seed * 2)), thick: 0.48 + 0.34 * Math.exp(-s * 14) - 0.10 * s + 0.12 * Math.exp(-(((s - 0.97) / 0.05) ** 2)), born: 0}); }
  const top = pointList.at(-1).at, geometry = buildWoodGeometry([{pointList, level: 0, seed: random()}], {folds: 0.15, twist: 0});
  const wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, stand: {value: new THREE.Vector3(x, y, z)}, flip: {value: flip}, high: {value: high}}, side: THREE.DoubleSide,
      vertexShader: "uniform vec3 stand; uniform float flip, high; varying vec3 vWorld, vNormal_; varying float vUp; void main() { vec3 p = position; float ring = fract(p.y * 1.55); vec3 out_ = normalize(vec3(normal.x, 0.0, normal.z) + 1e-5); p += out_ * 0.10 * (1.0 - ring); vWorld = (p + stand) * vec3(1.0, flip, 1.0); vNormal_ = normal; vUp = position.y; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip, high; uniform vec3 stand; varying vec3 vWorld, vNormal_; varying float vUp;
        void main() {
          if (flip < 0.0 && !isInLake(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - there), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
          // the feet of the fallen leaves: broad scales in crossing rows, each with a dark lower edge and brown fibres
          float way = atan(n.z, n.x), row = floor(vUp * 1.55), part = fract(vUp * 1.55), across = way * 1.12 + 0.5 * mod(row, 2.0), cell = fract(across), own_ = hash2(vec2(row, floor(across))), scale_ = smoothstep(0.0, 0.16, part - 0.55 * pow(abs(cell - 0.5) * 2.0, 2.0) * 0.5), fibre = noise2(vec2(way * 26.0, vUp * 3.0)); vec3 own = mix(vec3(0.13, 0.08, 0.05), mix(vec3(0.38, 0.28, 0.19), vec3(0.60, 0.48, 0.34), own_ * 0.6 + 0.4 * fibre), scale_); own *= 0.75 + 0.35 * part; n = normalize(n + vec3(0.0, 0.45 * (0.5 - part), 0.0) + 0.25 * vec3(noise2(vec2(way * 9.0, vUp * 4.0)) - 0.5)); gl_FragColor = vec4(intoAir(lightIt(own, n, there), vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  const leafList = Array.from({length: leaves}, (_, number) => { const rank = (number + 0.5) / leaves; return {x: x + top.x, y: y + top.y - 0.35 * rank + 0.1, z: z + top.z, size: long * (0.72 + 0.34 * Math.sin(Math.PI * Math.min(1, rank * 1.2 + 0.1))) * (0.92 + 0.16 * random()), turn: number * 2.39996 + 0.3 * random(), way: -60, seed: random(), tone: rank ** 0.85}; });
  const crown = buildPlants(air, FROND, leafList, light, {isFine: false, tones: [0x4c7a34, 0x6c8e40], world: OASIS}), partList = [crown];
  if (isFruiting) partList.push(buildPlants(air, DATES, [0.4, 1.9, 3.5, 5.1].map((turn) => ({x: x + top.x, y: y + top.y - 0.4, z: z + top.z, size: 3.5 + 0.6 * random(), turn: turn + random() * 0.5, way: -60, seed: random(), tone: random()})), light, {isFine: false, tones: [0xb85a14, 0xe89a2c], world: OASIS}));

  return {meshList: [...wood, ...partList.flatMap(({meshList}) => meshList)], top: {x: x + top.x, y: y + top.y, z: z + top.z}, setLevel(level) { crown.setLevels(leafList.map(() => level)); partList[1]?.setLevels([0, 1, 2, 3].map((number) => level * (0.6 + 0.4 * ((number * 0.618) % 1)))); }};
}
