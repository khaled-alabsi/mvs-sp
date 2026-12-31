// The plants of Grass in the Clocks: dandelions, whose yellow wheels shut and open again as balls of seeds; passion flowers, each a dial of banded threads with hands that turn in its
// middle; bindweed, whose striped funnels turn open like screws along a climbing vine; and the small flowers of the twelve gardens.
import * as THREE from "three";
import {AIR, NOISE, THROUGH_GLASS} from "./clockmeadow-air.js";
import {buildPlants} from "./plant-sheets.js";

const HEADS = 4, BLOSSOMS = 3;
const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();

const KIND_DICT = {
  // A flat star of toothed leaves; hollow stalks, each with a wheel of narrow rays that shuts and opens again as a ball. A plant with a `tone` under 0.4 stays yellow
  dandelion: {
    sheets: (fine) => [...rangeOf(10, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: fine ? 40 : 18, cols: fine ? 10 : 4}]), ...rangeOf(HEADS, (head) => [{kind: 1, number: head * 200, own: chanceOf(head), rows: 16, cols: 6}, {kind: 5, number: head * 200, own: 0.5, rows: 6, cols: 10},
      ...rangeOf(fine ? 120 : 48, (ray) => [{kind: 2, number: head * 200 + ray * (fine ? 1 : 2.5), own: chanceOf(ray * 3 + 0.3), rows: 5, cols: 2}]), ...rangeOf(12, (leaf) => [{kind: 6, number: head * 200 + leaf, own: chanceOf(leaf), rows: 5, cols: 2}]),
      ...rangeOf(fine ? 110 : 44, (seed) => [{kind: 3, number: head * 200 + seed * (fine ? 1 : 2.5), own: chanceOf(seed), rows: 3, cols: fine ? 14 : 8}, {kind: 4, number: head * 200 + seed * (fine ? 1 : 2.5), own: chanceOf(seed), rows: 2, cols: 1}])])],
    place: `
      uniform float wind;
      vec3 stalkAt(float head, float s) { float turn = head * 2.39996 + aOwn.z * 9.0, high = (0.92 - 0.13 * head) * grown, sway = wind * (0.040 * sin(time * 1.2 + aOwn.z * 30.0 + head) + 0.016 * sin(time * 2.9 + head * 2.0)) * s * s; return vec3(cos(turn) * (0.05 + 0.17 * sin(s * 1.5)) + sway * 1.5, s * high, sin(turn) * (0.05 + 0.17 * sin(s * 1.5)) + sway * 0.6); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) { float turn = number * 2.39996 + aOwn.z * 5.0, saw = fract(u * 5.0 + 0.1); vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.75 + 0.35 * own, 0.65, u) * (0.40 + 0.12 * own) * grown; return vec3(0.0, 0.02 + at.x, 0.0) + out_ * (at.y - 0.05 * abs(v) * (1.0 - saw) * grown) + side * v * 0.085 * grown * leafWidth(u, 0.5, 0.35) * 1.5 * mix(0.28, 1.15, pow(1.0 - saw, 0.8)) + vec3(0.0, 0.025 * abs(v), 0.0) * grown; }
        float head = floor(number / 200.0 + 0.001), one = number - head * 200.0; if (kind > 0.5 && kind < 1.5) return stalkAt(head, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.013, 0.009, u);
        vec3 top = stalkAt(head, 1.0), axis = normalize(top - stalkAt(head, 0.90) + vec3(0.0, 0.0001, 0.0)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); float phase = clamp(open_ * 1.12 - 0.04 * head, 0.0, 1.0) * mix(0.50, 1.0, step(0.4, aOwn.w)), yellow = smoothstep(0.0, 0.34, phase) * (1.0 - smoothstep(0.53, 0.62, phase)), ball = smoothstep(0.66, 0.98, phase), big = smoothstep(0.55, 1.0, grown);
        if (kind > 4.5 && kind < 5.5) return top + (axis * (0.012 - 0.050 * (1.0 - u)) + (first * cos(a) + second * sin(a)) * 0.034 * sin(1.5708 * u + 0.12) * mix(1.0, 0.6, ball)) * big;
        if (kind > 5.5) { float turn = one / 12.0 * 6.28318; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(mix(0.05, 1.9, max(yellow * 0.8, ball)), mix(0.2, 1.2, max(yellow, ball)), u) * 0.095; return top + (axis * (at.x - 0.02) + out_ * (0.030 + at.y) + side * v * 0.012 * (1.0 - 0.8 * u)) * big; }
        if (kind < 2.5) {
          // the rays: the outer ones lie flat, the inner ones still stand; shut, they are drawn into the green cup
          float share = (one + 0.5) / 120.0, rank = sqrt(share), turn = one * 2.39996; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); float lean = mix(0.04, 0.12 + 1.42 * rank, yellow), long_ = mix(0.055, 0.075 + 0.075 * rank, yellow) * (0.9 + 0.2 * own) * (1.0 - smoothstep(0.58, 0.68, phase)); vec2 at = arc(lean, 0.35 * yellow, u) * long_; return top + (axis * (0.010 + at.x) + out_ * (0.022 * rank + at.y) + side * v * 0.0088 * (0.6 + 0.6 * u) * smoothstep(1.02, 0.94, u) * mix(0.4, 1.0, yellow)) * big;
        }
        // the ball: seeds on all sides of a round, each with a thread and a small umbrella at its end
        float rise = 1.0 - 2.0 * (one + 0.5) / 110.0 * 0.93, turn = one * 2.39996, wide = sqrt(max(1.0 - rise * rise, 0.0)); vec3 way = axis * rise + (first * cos(turn) + second * sin(turn)) * wide, across = normalize(cross(way, axis + first * 0.017)), up_ = cross(across, way), heart = top + axis * 0.02 * big; float far = mix(0.03, 0.150, ball), open2 = smoothstep(0.35, 1.0, ball);
        if (kind > 3.5) return heart + (way * mix(0.020, far, u) + across * v * 0.0011) * big * step(0.001, ball);
        return heart + (way * (far + 0.020 * u * open2) + (across * cos(a) + up_ * sin(a)) * u * 0.043 * mix(0.15, 1.0, open2)) * big * step(0.001, ball);
      }`,
    paint: `
      if (vPart.x < 0.5) { float rib = smoothstep(0.12, 0.02, abs(v)); own = mix(vec3(0.16, 0.32, 0.08), vec3(0.42, 0.58, 0.20), 0.6 * u + 0.3 * own_); own = mix(own, vec3(0.72, 0.66, 0.46), rib * 0.6 * (1.0 - u)); thin = 0.5; }
      else if (vPart.x < 1.5) { own = mix(vec3(0.62, 0.40, 0.32), vec3(0.58, 0.68, 0.36), smoothstep(0.0, 0.6, u)); thin = 0.4; }
      else if (vPart.x < 2.5) { own = mix(vec3(0.95, 0.56, 0.03), vec3(1.0, 0.82, 0.10), smoothstep(0.1, 0.8, u)) * (0.90 + 0.18 * own_); thin = 0.8; shine = vec3(1.0, 0.66, 0.08) * (0.04 + 0.8 * vLevel); }
      else if (vPart.x < 3.5) { float ray = abs(fract(v * 9.0) - 0.5) * 2.0, wide_ = mix(0.50, 0.24, near_); if (ray > wide_ && u > 0.10) discard; own = vec3(0.74, 0.74, 0.72) * (0.75 + 0.4 * own_); thin = 0.45; shine = vec3(1.0, 0.92, 0.76) * 0.35 * vLevel; }
      else if (vPart.x < 4.5) { own = mix(vec3(0.34, 0.22, 0.10), vec3(0.88, 0.84, 0.72), smoothstep(0.1, 0.4, u)); thin = 0.6; }
      else { own = mix(vec3(0.28, 0.42, 0.14), vec3(0.52, 0.64, 0.28), u) * (0.85 + 0.3 * own_); thin = 0.4; }`},
  // Three stems with leaves of five fingers. A flower: ten pale petals, three rings of threads in bands of violet, white and blue, and over them five yellow bars and three dark hands
  passion: {
    sheets: (fine) => [...rangeOf(BLOSSOMS, (flower) => [{kind: 0, number: flower * 200, own: chanceOf(flower), rows: 20, cols: 6}, ...rangeOf(10, (petal) => [{kind: 1, number: flower * 200 + petal, own: chanceOf(petal), rows: fine ? 16 : 8, cols: fine ? 10 : 5}]),
      ...rangeOf(fine ? 150 : 72, (thread) => [{kind: 2, number: flower * 200 + thread * (fine ? 1 : 150 / 72), own: chanceOf(thread * 5 + 0.1), rows: fine ? 14 : 7, cols: 2}]), {kind: 3, number: flower * 200, own: 0.5, rows: 14, cols: 14},
      ...rangeOf(5, (bar) => [{kind: 4, number: flower * 200 + bar, own: chanceOf(bar), rows: 12, cols: 8}]), ...rangeOf(3, (hand) => [{kind: 5, number: flower * 200 + hand, own: chanceOf(hand), rows: 14, cols: 8}])]), ...rangeOf(9, (leaf) => [{kind: 6, number: leaf, own: chanceOf(leaf), rows: fine ? 18 : 10, cols: fine ? 40 : 20}]), ...rangeOf(3, (curl) => [{kind: 7, number: curl, own: chanceOf(curl), rows: 60, cols: 4}])],
    place: `
      uniform float wind;
      vec3 stemAt(float flower, float s) { float side = (flower - 1.0) * 0.36 + 0.10 * (aOwn.z - 0.5), high = (flower < 1.5 && flower > 0.5 ? 0.86 : flower < 0.5 ? 0.60 : 0.52) * grown, sway = wind * (0.016 * sin(time * 0.9 + aOwn.z * 30.0 + flower * 2.0) + 0.006 * sin(time * 2.3 + flower)) * s * s; return vec3(side * s * (1.5 - 0.5 * s) + sway * 1.5 + 0.03 * sin(s * 9.0 + flower), sin(s * 1.85) / sin(1.85) * high, 0.05 * flower - 0.05 + 0.13 * s * s + sway); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 6.5) { float from = mod(number, 3.0), s = 0.45 + 0.15 * own; vec3 foot = stemAt(from, s); float way = u * 26.0 * grown, r = 0.040 * (1.0 - u) * smoothstep(0.15, 0.4, u) + 0.004; return foot + vec3((number - 1.0) * 0.16 * u + cos(way) * r, 0.16 * u + sin(way) * r, 0.20 * u) * grown + vec3(cos(a), sin(a), 0.0) * 0.0032; }
        if (kind > 5.5) {
          // a leaf like a hand with five fingers, on a short stalk
          float from = mod(number, 3.0), s = 0.16 + 0.70 * number / 9.0, turn = number * 2.39996 + aOwn.z * 4.0; vec3 foot = stemAt(from, s), out_ = normalize(vec3(cos(turn), 0.25, sin(turn) * 0.8 + 0.35)), side = normalize(cross(out_, vec3(0.0, 1.0, 0.0))), up_ = cross(side, out_); float finger = abs(fract(v * 2.5) - 0.5) * 2.0, spread = v * 1.95, long_ = (0.075 + 0.125 * pow(1.0 - finger, 0.75)) * (1.0 - 0.22 * abs(v)) * smoothstep(0.05, 0.5, grown); vec3 heart = foot + out_ * 0.055 * grown; if (u < 0.12) return mix(foot, heart, u / 0.12) + up_ * v * 0.003; float r = (u - 0.12) / 0.88 * long_; return heart + (out_ * cos(spread) + side * sin(spread)) * r + up_ * (0.03 * r / 0.2 * cos(v * 15.7) - 0.9 * r * r);
        }
        float flower = floor(number / 200.0 + 0.001), one = number - flower * 200.0; if (kind < 0.5) return stemAt(flower, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.012, 0.007, u);
        vec3 top = stemAt(flower, 1.0), axis = normalize(vec3(0.16 * (flower - 1.0), 0.58, 1.0)), first = normalize(cross(vec3(0.0, 1.0, 0.0), axis)), second = cross(axis, first); float ripe = clamp(open_ * 1.5 - 0.25 * flower, 0.0, 1.0), big = 0.235 * smoothstep(0.6, 1.0, grown);
        if (kind < 1.5) { float turn = one / 10.0 * 6.28318 + 0.3, inner_ = mod(one, 2.0); vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); float lean = mix(0.12, 1.42 + 0.10 * inner_, ripe), bend = mix(0.25, 0.28, ripe); vec2 at = arc(lean, bend, u) * mix(0.70, 1.0, ripe); float t = lean + bend * u; return top + (axis * (at.x - 0.03 * inner_) + out_ * (0.10 + at.y) + side * v * 0.235 * leafWidth(u, 0.35, 0.40) * 1.55 + (axis * sin(t) - out_ * cos(t)) * 0.10 * v * v * (1.0 - 0.3 * u)) * big; }
        if (kind < 2.5) {
          // the threads: two long rings that lie on the petals, and a short one that stands
          float ring = one < 60.0 ? 0.0 : one < 110.0 ? 1.0 : 2.0, count = ring < 0.5 ? 60.0 : ring < 1.5 ? 50.0 : 40.0, turn = (one - (ring < 0.5 ? 0.0 : ring < 1.5 ? 60.0 : 110.0) + 0.5 * ring) / count * 6.28318; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); float late = clamp(ripe * 1.7 - 0.5, 0.0, 1.0), long_ = (ring < 0.5 ? 0.80 : ring < 1.5 ? 0.66 : 0.22) * (0.94 + 0.10 * own), lean = mix(0.10, ring < 0.5 ? 1.36 : ring < 1.5 ? 1.20 : 0.35, late); vec2 at = arc(lean, mix(0.0, ring > 1.5 ? 0.3 : 0.30, late), u) * long_; float wave = 0.018 * sin(u * 16.0 + own * 40.0) * smoothstep(0.45, 1.0, u);
          return top + (axis * (at.x + 0.05 + wave) + out_ * (0.12 - 0.02 * ring + at.y) + side * (v * 0.0105 * (1.0 - 0.45 * u) + wave * 0.8)) * big;
        }
        if (kind < 3.5) { float r = u < 0.55 ? 0.050 : mix(0.050, 0.095, sin((u - 0.55) / 0.45 * 3.14159)); return top + (axis * (0.04 + 0.44 * u) + (first * cos(a) + second * sin(a)) * r * (u > 0.98 ? 0.0 : 1.0)) * big * smoothstep(0.2, 0.6, ripe + 0.2); }
        float late = smoothstep(0.45, 0.95, ripe);
        if (kind < 4.5) { float turn = one / 5.0 * 6.28318 + 0.2; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_), heart = axis * mix(0.42, 0.25, late) + out_ * 0.24 * late; if (u < 0.35) { float s = u / 0.35; return top + (axis * 0.29 * (1.0 - s) + heart * s + out_ * 0.05 * (1.0 - s) + (side * cos(a) + axis * sin(a)) * 0.012) * big; } float s = (u - 0.35) / 0.65 * 2.0 - 1.0; return top + (heart + side * s * 0.125 + (out_ * cos(a) + axis * sin(a) * 0.55) * 0.042 * sqrt(max(1.0 - s * s, 0.0))) * big; }
        // the three hands: they go round slowly, as those of a clock
        float turn = one / 3.0 * 6.28318 + time * 0.35 + aOwn.z * 6.0; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(mix(0.2, 1.05, late), 0.75 * late, u) * 0.30; float club = 0.016 + 0.034 * smoothstep(0.72, 0.90, u) * smoothstep(1.02, 0.93, u); return top + (axis * (0.46 + at.x) + out_ * at.y + (side * cos(a) + cross(side, out_) * sin(a)) * club) * big * smoothstep(0.2, 0.6, ripe);
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.20, 0.34, 0.12), vec3(0.40, 0.54, 0.24), u); thin = 0.2; }
      else if (vPart.x < 1.5) { float line = smoothstep(0.30, 0.06, abs(fract(v * 4.0) - 0.5)) * near_; own = mix(vec3(0.94, 0.97, 0.86), mix(vec3(0.92, 0.90, 0.98), tone, 0.35), mod(vNumber, 2.0) * 0.8) * (0.90 + 0.10 * u); own = mix(own, own * vec3(0.80, 0.86, 0.74), line * 0.45); if (isBack && u > 0.2) own = mix(own, vec3(0.50, 0.66, 0.34), 0.45); thin = 0.8; }
      else if (vPart.x < 2.5) { float b = u; own = b < 0.30 ? vec3(0.20, 0.03, 0.22) : b < 0.46 ? vec3(0.96, 0.95, 0.98) : mix(tone, tone * 0.75 + vec3(0.10, 0.14, 0.30), smoothstep(0.5, 1.0, b)); own = mix(own, mix(vec3(0.20, 0.03, 0.22), vec3(0.96, 0.95, 0.98), smoothstep(0.27, 0.33, b)), smoothstep(0.46, 0.42, b)); thin = 0.5; shine = mix(tone, vec3(0.7, 0.8, 1.0), 0.4) * smoothstep(0.42, 1.0, u) * (0.05 + 1.2 * vLevel) * vOpen; }
      else if (vPart.x < 3.5) { own = mix(vec3(0.62, 0.74, 0.36), vec3(0.78, 0.86, 0.50), u); own = mix(own, vec3(0.30, 0.06, 0.20), 0.6 * step(0.62, noise2(vec2(v * 16.0, u * 22.0))) * step(u, 0.55)); gloss = 0.3; }
      else if (vPart.x < 4.5) { own = u < 0.35 ? vec3(0.66, 0.78, 0.40) : mix(vec3(0.86, 0.66, 0.10), vec3(1.0, 0.88, 0.34), noise2(vec2(v * 9.0, u * 30.0))); shine = vec3(1.0, 0.8, 0.2) * vLevel * 0.3; }
      else if (vPart.x < 5.5) { own = mix(vec3(0.40, 0.10, 0.28), vec3(0.22, 0.03, 0.12), u); gloss = 0.6; }
      else if (vPart.x < 6.5) { float finger = abs(fract(v * 2.5) - 0.5) * 2.0, rib = smoothstep(0.90, 1.0, 1.0 - finger); own = mix(vec3(0.10, 0.26, 0.09), vec3(0.30, 0.50, 0.18), 0.5 * u + 0.4 * own_); own = mix(own, vec3(0.58, 0.70, 0.36), rib * 0.55 * step(0.12, u)); own *= 1.0 - 0.15 * near_ * step(0.6, fract(u * 9.0 + finger)); thin = 0.5; gloss = 0.35; }
      else { own = vec3(0.46, 0.62, 0.24); thin = 0.4; }`},
  // One funnel on a short stalk with its bud leaf and two leaves like spear heads. It stands on a vine; `turn` is the way it looks
  bindweed: {
    sheets: (fine) => [{kind: 0, rows: 8, cols: 5}, {kind: 1, rows: fine ? 34 : 16, cols: fine ? 60 : 30}, ...rangeOf(5, (thread) => [{kind: 2, number: thread, own: chanceOf(thread), rows: 5, cols: 3}]), ...rangeOf(5, (cup) => [{kind: 3, number: cup, own: chanceOf(cup), rows: 6, cols: 4}]), ...rangeOf(2, (leaf) => [{kind: 4, number: leaf, own: chanceOf(leaf + 1), rows: fine ? 24 : 12, cols: fine ? 10 : 6}])],
    place: `
      uniform float wind;
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, sway = wind * 0.05 * sin(time * 1.4 + aOwn.z * 40.0); vec3 axis = normalize(vec3(0.10 + sway, 0.42 + 0.2 * (aOwn.z - 0.5), 1.0)), first = normalize(cross(vec3(0.0, 1.0, 0.0), axis)), second = cross(axis, first), top = vec3(0.0, 0.10, 0.22) * grown;
        if (kind < 0.5) return vec3(0.0, 0.10 * u * u, 0.22 * u) * grown + vec3(cos(a), sin(a), 0.0) * 0.016;
        if (kind > 3.5) { float turn = number * 2.7 + 2.4 + aOwn.z * 1.2; vec3 out_ = normalize(vec3(cos(turn) * 1.1, -0.18 + 0.3 * own, 0.55 + 0.35 * sin(turn))), side = normalize(cross(out_, vec3(0.0, 1.0, 0.0))), up_ = cross(side, out_); vec2 at = arc(1.35, 0.55, u) * 0.62 * grown; float wide = 0.44 * pow(1.0 - u, 0.8) * smoothstep(-0.10, 0.10, u); return out_ * (at.y - 0.18 * abs(v) * (1.0 - u) * (1.0 - u) * grown + 0.10 * grown) + up_ * (at.x * 0.5 + 0.09 * abs(v) * (1.0 - u) * grown) + side * v * wide * 0.62 * grown; }
        float ripe = open_, big = smoothstep(0.3, 1.0, grown); if (kind > 2.5) { float turn = number / 5.0 * 6.28318; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); return top + (axis * u * 0.20 + out_ * (0.040 + 0.050 * u - 0.03 * u * u) + side * v * 0.040 * (1.0 - u * u)) * big; }
        if (kind > 1.5) { float turn = number * 1.2566; return top + (axis * (0.05 + 0.52 * u) + (first * cos(turn) + second * sin(turn)) * 0.022 + (first * cos(a) + second * sin(a)) * (0.008 + 0.018 * smoothstep(0.75, 0.95, u))) * big * smoothstep(0.3, 0.6, ripe); }
        // the funnel: shut it is a narrow screw of five folds; it turns as it opens, until its wide edge lies almost flat
        float twist = a + (1.0 - ripe) * 4.6 * u + 0.25 * u, pleat = 1.0 + (1.0 - ripe) * 0.45 * cos(a * 5.0) * smoothstep(0.1, 0.5, u) + 0.035 * ripe * cos(a * 5.0) * u, shut = 0.050 + 0.055 * sin(u * 2.7), wide = 0.045 + 0.12 * u + 0.46 * pow(u, 3.4), r = mix(shut * (1.0 - 0.75 * smoothstep(0.7, 1.0, u)), wide, ripe) * pleat, far = mix(0.95 * u, 0.70 * u - 0.10 * pow(u, 5.0), ripe) + 0.020 * ripe * sin(a * 10.0 + aOwn.z * 9.0) * pow(u, 5.0); return top + (axis * far + (first * cos(twist) + second * sin(twist)) * r) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) { own = vec3(0.42, 0.54, 0.22); thin = 0.3; }
      else if (vPart.x < 1.5) { float star = pow(abs(cos(v * 3.14159 * 2.5)), 26.0 * u + 3.0), white = 1.0 - smoothstep(0.30, 0.62, u); vec3 petal = mix(tone * 0.90, tone * 1.10 + 0.04, u); own = mix(petal, vec3(0.99, 0.98, 0.96), max(white, star * 0.92 * smoothstep(1.02, 0.90, u))); if (isBack) own = mix(own, vec3(0.97, 0.95, 0.94), 0.30); own = mix(own, vec3(0.98, 0.86, 0.34), smoothstep(0.24, 0.05, u) * 0.8); thin = 1.0; gloss = 0.15; shine = mix(tone, vec3(1.0, 0.95, 0.85), 0.45) * (0.02 + 0.9 * vLevel) * vOpen; }
      else if (vPart.x < 2.5) { own = mix(vec3(0.96, 0.95, 0.86), vec3(0.98, 0.84, 0.36), smoothstep(0.7, 0.9, u)); }
      else if (vPart.x < 3.5) { own = mix(vec3(0.30, 0.46, 0.16), vec3(0.50, 0.62, 0.28), u); thin = 0.4; }
      else { float vein = smoothstep(0.32, 0.08, abs(fract(u * 6.0 + abs(v) * 1.6) - 0.5)) * near_, rib = smoothstep(0.10, 0.02, abs(v)); own = mix(vec3(0.14, 0.32, 0.10), vec3(0.40, 0.58, 0.22), 0.6 * u + 0.35 * own_) * (1.0 - 0.15 * vein); own = mix(own, vec3(0.68, 0.76, 0.46), rib * 0.5); thin = 0.6; }`},
  // A small meadow flower: five stalks, on each a wheel of twelve petals round a gold middle, and thin leaves
  garden: {
    sheets: () => [...rangeOf(5, (head) => [{kind: 0, number: head * 100, own: chanceOf(head), rows: 6, cols: 4}, {kind: 2, number: head * 100, own: 0.5, rows: 4, cols: 9}, ...rangeOf(12, (petal) => [{kind: 1, number: head * 100 + petal, own: chanceOf(petal * 3 + head), rows: 5, cols: 3}])]), ...rangeOf(12, (leaf) => [{kind: 3, number: leaf, own: chanceOf(leaf), rows: 6, cols: 2}])],
    place: `
      uniform float wind;
      vec3 stalkAt(float head, float s) { float turn = head * 2.39996 + aOwn.z * 9.0, rank = sqrt((head + 0.3) / 5.0), sway = wind * 0.06 * sin(time * 1.6 + head * 1.7 + aOwn.z * 30.0) * s * s; return vec3(cos(turn) * rank * 0.30 * s + sway * 1.4, s * (0.95 - 0.25 * rank * fract(head * 0.4)) * grown, sin(turn) * rank * 0.30 * s + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159; if (kind > 2.5) { float turn = number * 2.39996 + aOwn.z * 4.0; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.25 + 0.6 * own, 0.9, u) * (0.42 + 0.2 * own) * grown; return vec3(0.0, at.x, 0.0) + out_ * at.y + side * v * 0.022 * (1.0 - u * u); }
        float head = floor(number / 100.0 + 0.001), one = number - head * 100.0; if (kind < 0.5) return stalkAt(head, u) + vec3(cos(a), 0.0, sin(a)) * 0.010; vec3 top = stalkAt(head, 1.0), axis = normalize(vec3(top.x * 0.6, 1.0, top.z * 0.6 + 0.45)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); float big = 0.17 * smoothstep(0.55, 1.0, grown);
        if (kind > 1.5) return top + (axis * 0.24 * cos(u * 1.5) + (first * cos(a) + second * sin(a)) * 0.30 * sin(u * 1.5708)) * big; float turn = one / 12.0 * 6.28318 + own * 0.1; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(mix(0.1, 1.25 + 0.2 * own, open_), 0.35, u) * 1.0; return top + (axis * at.x + out_ * (0.18 + at.y) + side * v * 0.29 * leafWidth(u, 0.4, 0.25) * 1.35) * big;
      }`,
    paint: `
      if (vPart.x < 0.5 || vPart.x > 2.5) { own = mix(vec3(0.16, 0.30, 0.08), vec3(0.44, 0.58, 0.22), u) * (0.85 + 0.3 * own_); thin = 0.5; }
      else if (vPart.x < 1.5) { own = mix(tone * 0.75, tone * 1.05 + 0.03, u) * (0.90 + 0.18 * own_); thin = 0.9; shine = tone * vLevel * 0.5; }
      else own = mix(vec3(0.96, 0.72, 0.12), vec3(0.62, 0.34, 0.06), smoothstep(0.4, 1.0, u));`},
};

// The light in the meadow: the sky, and the low sun that comes through every petal
export const MEADOW = {code: `${NOISE} ${AIR} ${THROUGH_GLASS}`, order: -5, hide: "if (flip < 0.0 && !isInGlass(vWorld)) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), eye = view * vec3(1.0, flip, 1.0); vec3 colour = lightIt(own, up_, at) + throughIt(own, up_, at) * thin + own * inside * 0.05 + shine;
  colour += gloss * sunColour * pow(max(dot(up_, normalize(eye + sunWay)), 0.0), 34.0) * 0.45; colour += own * vLevel * 0.25;`};

// `kind`: dandelion, passion, bindweed or garden. What `spotList` holds and what comes back stands at buildPlants
const TONE_DICT = {dandelion: [0xffd020, 0xffe060], passion: [0x5a3cd0, 0x3a62e0], bindweed: [0x4c86f0, 0xf07ab4], garden: [0xf4f0ea, 0xf07ab4]};
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {tones: TONE_DICT[kind], ...more, world: MEADOW});

// ---------- a vine ----------
// A stem that climbs along `pointList` (THREE.Vector3). `set(share)`: how much of it has grown, 0 to 1. `lineAt(share)`: a place on it
export function buildVine(air, pointList, {thick = 0.09} = {}) {
  const line = new THREE.CatmullRomCurve3(pointList), geometry = new THREE.TubeGeometry(line, pointList.length * 9, 1, 7, false), grown = {value: 0};
  // the tube's own half width is one: the shader needs the middle line, so that the stem can be thin at its tip
  const middle = new Float32Array(geometry.attributes.position.count * 3), rows = pointList.length * 9;
  for (let row = 0; row <= rows; row += 1) { const at = line.getPointAt(row / rows); for (let side = 0; side <= 7; side += 1) middle.set([at.x, at.y, at.z], (row * 8 + side) * 3); }
  geometry.setAttribute("aMiddle", new THREE.BufferAttribute(middle, 3));
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, grown, flip: {value: flip}, thick: {value: thick}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip, grown, thick; attribute vec3 aMiddle; varying vec3 vWorld, vNormal_; varying vec2 vAt; void main() { float left = grown - uv.x; vWorld = aMiddle + (position - aMiddle) * thick * smoothstep(0.0, 0.10, left) * (1.0 - 0.5 * uv.x); if (left <= 0.0) vWorld = vec3(0.0, -900.0, 0.0); vWorld.y *= flip; vNormal_ = normal; vAt = uv; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_GLASS} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vAt; void main() { if (flip < 0.0 && !isInGlass(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), own = mix(vec3(0.24, 0.38, 0.12), vec3(0.52, 0.66, 0.26), vAt.x) * (0.85 + 0.3 * noise2(vec2(vAt.x * 200.0, vAt.y * 6.0))); gl_FragColor = vec4(intoAir(lightIt(own, normalize(vNormal_), at) + throughIt(own, normalize(vNormal_), at) * 0.3, vWorld), 1.0); }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, lineAt: (share) => line.getPointAt(share), set(share) { grown.value = share; for (const mesh of meshList) mesh.visible = share > 0.001; }};
}
