// The plants of Old Carousel, Slow Stars: the climbing rose, whose bud unwinds in a spiral; the hollyhock, a tower of saucers that open from below; ivy with its round green flower heads; and
// a horse chestnut with leaves like hands and white candles.
import * as THREE from "three";
import {AIR, HIDE, NOISE, TURNED} from "./ivyhorses-air.js";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {buildRandom} from "./song.js";

const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();
const ROSES = 6, PETALS = 34, SAUCERS = 20, LEAVES = 40, HEADS = 5, FLORETS = 64;

const KIND_DICT = {
  // A shoot that climbs and winds; on short side stalks sit the flowers. Each bud is a roll of petals: they come loose one after the other and turn as they open
  rose: {
    sheets: (fine) => [{kind: 0, number: 0, own: 0.5, rows: 50, cols: 7}, ...rangeOf(16, (leaf) => rangeOf(5, (part) => [{kind: 1, number: leaf * 10 + part, own: chanceOf(leaf * 5 + part), rows: fine ? 12 : 6, cols: fine ? 6 : 2}])),
      ...rangeOf(ROSES, (rose) => [{kind: 3, number: rose * 100, own: chanceOf(rose), rows: 8, cols: 6}, ...rangeOf(5, (part) => [{kind: 4, number: rose * 100 + part, own: chanceOf(part), rows: 7, cols: 2}]), ...rangeOf(fine ? PETALS : 18, (petal) => [{kind: 2, number: rose * 100 + petal * (fine ? 1 : PETALS / 18), own: chanceOf(petal + rose), rows: fine ? 14 : 6, cols: fine ? 14 : 6}])])],
    place: `
      uniform float wind;
      vec3 shootAt(float s, out vec3 ahead) { float w = s * 5.2 + aOwn.z * 6.28; ahead = normalize(vec3(-sin(w) * 0.42, 1.0, cos(w) * 0.42)); return vec3(cos(w) * 0.075 + wind * 0.010 * sin(time * 1.3 + aOwn.z * 30.0 + s * 2.0) * s, s * 0.98, sin(w) * 0.075) * vec3(1.0, grown, 1.0); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159; vec3 ahead;
        if (kind < 0.5) { vec3 heart = shootAt(u, ahead), across = normalize(cross(ahead, vec3(0.2, 0.1, 0.95))), over = cross(across, ahead); return heart + (across * cos(a) + over * sin(a)) * mix(0.013, 0.005, u) * grown; }
        if (kind < 1.5) { float leaf = floor(number / 10.0 + 0.001), part = number - leaf * 10.0, s = 0.05 + 0.92 * leaf / 15.0, turn = leaf * 2.39996 + aOwn.z * 9.0; vec3 foot = shootAt(s, ahead), out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); float along = part < 0.5 ? 1.0 : part < 2.5 ? 0.66 : 0.32, hand = part < 0.5 ? 0.0 : mod(part, 2.0) * 2.0 - 1.0; vec3 way = normalize(out_ * mix(1.0, 0.35, abs(hand)) + side * hand * 0.95 + vec3(0.0, 0.10 - 0.35 * u, 0.0)), across = normalize(cross(vec3(0.0, 1.0, 0.0), way)); float w = 0.030 * pow(sin(3.14159 * pow(u, 0.80)), 0.75) * (1.0 + 0.10 * abs(sin(u * 40.0))); return foot + (out_ * 0.125 * along + vec3(0.0, 0.055 * along - 0.05 * along * along, 0.0) + way * 0.078 * u + across * v * w + vec3(0.0, 0.010 * abs(v), 0.0)) * smoothstep(s - 0.05, s + 0.25, grown); }
        float rose = floor(number / 100.0 + 0.001), one = number - rose * 100.0, s = 0.16 + 0.80 * (rose + 0.3 * fract(aOwn.z * 7.0 + rose * 0.37)) / ${ROSES.toFixed(1)}, turn = rose * 2.39996 + aOwn.z * 5.0; vec3 foot = shootAt(s, ahead), aside = vec3(cos(turn), 0.0, sin(turn)), axis = normalize(aside * 0.85 + vec3(0.0, 0.42, 0.0)), first = normalize(cross(axis, vec3(0.13, 0.9, 0.2))), second = cross(axis, first), top = foot + aside * 0.090 + vec3(0.0, 0.055, 0.0); float come_ = smoothstep(s - 0.1, s + 0.25, grown), late = clamp(open_ * 1.55 - 0.55 * fract(rose * 0.618 + aOwn.z), 0.0, 1.0), big = 0.105 * come_ * (0.85 + 0.3 * fract(rose * 0.77 + aOwn.z));
        if (kind > 2.5 && kind < 3.5) { vec3 heart = mix(foot, top, u) + vec3(0.0, -0.02 * sin(3.14159 * u), 0.0); return heart + (first * cos(a) + second * sin(a)) * 0.0045 * come_ + (first * cos(a) + second * sin(a)) * 0.016 * smoothstep(0.75, 0.95, u) * come_; }
        if (kind > 3.5) { float t = one / 5.0 * 6.28318; vec3 out_ = first * cos(t) + second * sin(t); vec2 at = arc(mix(0.15, 1.9, late), 0.8 * late, u) * 0.62; return top + (axis * (at.x - 0.12) + out_ * (0.12 + at.y) + cross(axis, out_) * v * 0.075 * (1.0 - u)) * big; }
        // the petal: rank 0 is the innermost. A closed one lies round the bud like a scroll; it lets go when its turn comes, the outer ones first
        float rank = (one + 0.5) / ${PETALS.toFixed(1)}, free = smoothstep(0.0, 0.55, late * 1.35 - (1.0 - rank) * 0.80), t = one * 2.39996 + (1.0 - late) * 2.6 * (1.0 - rank) + 0.5 * rose; vec3 out_ = first * cos(t) + second * sin(t), side = cross(axis, out_); float r = mix(0.05 + 0.24 * rank, 0.03 + 0.30 * rank, late), lean = mix(0.02 + 0.10 * rank, mix(0.10, 1.32, pow(rank, 1.15)), free), bend = mix(-0.32, mix(-0.20, 0.55, rank), free), long_ = mix(0.62, 1.02, rank) * mix(0.86, 1.0, free); vec2 at = arc(lean, bend, u) * long_; float tilt = lean + bend * u, w = mix(0.36, 0.60, rank) * pow(u + 0.02, 0.55) * pow(max(1.0 - pow(u, 4.0), 0.0), 0.42), wrap = v * mix(1.45, 0.72, free * rank); vec3 inner = axis * sin(tilt) - out_ * cos(tilt);
        return top + (axis * (at.x - 0.10) + (out_ * cos(wrap) + side * sin(wrap)) * (r + at.y) + side * v * w * mix(0.25, 0.92, free) + inner * (0.16 * v * v * w * (1.0 - free * 0.4) - free * rank * 0.13 * smoothstep(0.72, 1.0, u) * (0.5 + v * v)) + axis * 0.02 * sin(v * 5.0 + own * 20.0) * u * free) * big;
      }`,
    paint: `
      if (vPart.x < 0.5 || (vPart.x > 2.5 && vPart.x < 3.5)) { own = mix(vec3(0.30, 0.19, 0.11), vec3(0.30, 0.42, 0.15), u); }
      else if (vPart.x < 1.5) { float rib = smoothstep(0.09, 0.02, abs(v)), veins = smoothstep(0.30, 0.10, abs(fract(u * 7.0 - abs(v) * 1.5) - 0.5)) * near_; own = mix(vec3(0.075, 0.175, 0.065), vec3(0.22, 0.37, 0.13), 0.5 * own_ + 0.3 * u); own = mix(own, vec3(0.44, 0.52, 0.27), rib * 0.5 + veins * 0.18); own = mix(own, vec3(0.44, 0.16, 0.12), smoothstep(0.82, 1.0, abs(v)) * 0.35); thin = 0.55; gloss = 0.45; }
      else if (vPart.x < 2.5) { float one = vNumber - floor(vNumber / 100.0 + 0.001) * 100.0, rank = one / ${PETALS.toFixed(1)}, vein = smoothstep(0.30, 0.06, abs(fract(v * 6.0 + 0.4 * sin(u * 4.0)) - 0.5)) * near_; own = mix(tone * vec3(0.92, 0.70, 0.62), tone * 1.10 + 0.04, smoothstep(0.0, 0.85, u)); own = mix(own, vec3(0.99, 0.90, 0.70), smoothstep(0.30, 0.0, u) * 0.7); own = mix(own, own * 1.12 + 0.05, isBack ? 0.6 : 0.0); own *= (1.0 - 0.10 * vein) * mix(0.62, 1.0, smoothstep(0.10, 0.75, u)); thin = 0.95; shine = mix(vec3(1.0, 0.60, 0.34), tone, 0.4) * (0.02 + 0.60 * vLevel) * vOpen * (1.0 - 0.6 * rank) * (0.35 + 0.65 * u); }
      else { own = mix(vec3(0.20, 0.33, 0.13), vec3(0.38, 0.46, 0.20), u); thin = 0.5; }`},
  // One straight stem as tall as a person, wide leaves at its foot, and all along it saucers of five crumpled petals with a pale column: the lowest are open, the highest still green buds
  hollyhock: {
    sheets: (fine) => [{kind: 0, number: 0, own: 0.5, rows: 24, cols: 8}, ...rangeOf(9, (leaf) => [{kind: 1, number: leaf, own: chanceOf(leaf), rows: fine ? 12 : 6, cols: fine ? 44 : 20}]),
      ...rangeOf(SAUCERS, (flower) => [...rangeOf(5, (petal) => [{kind: 2, number: flower * 10 + petal, own: chanceOf(petal + flower * 5), rows: fine ? 14 : 7, cols: fine ? 14 : 6}]), {kind: 3, number: flower * 10, own: 0.5, rows: 8, cols: 8}, ...rangeOf(5, (part) => [{kind: 4, number: flower * 10 + part, own: chanceOf(part), rows: 5, cols: 3}])])],
    place: `
      uniform float wind;
      vec3 stemAt(float s) { float sway = wind * (0.026 * sin(time * 1.0 + aOwn.z * 30.0) + 0.008 * sin(time * 2.6)) * s * s; return vec3(sway + 0.05 * s * s * (aOwn.z - 0.5), s, sway * 0.4) * grown; }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.013, 0.005, u) * (1.0 + 0.1 * sin(u * 60.0));
        if (kind < 1.5) { float s = 0.03 + 0.045 * number, turn = number * 2.39996 + aOwn.z * 6.0; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); float long_ = mix(0.19, 0.08, number / 9.0), lobe = 0.72 + 0.28 * pow(abs(cos(a * 2.5)), 0.7), r = u * lobe * mix(0.115, 0.065, number / 9.0) * (1.0 - 0.75 * pow(max(-cos(a), 0.0), 8.0)); vec3 heart = stemAt(s) + (out_ * long_ + vec3(0.0, 0.045, 0.0)) * grown; return heart + (out_ * cos(a) * r + side * sin(a) * r + vec3(0.0, 0.028 * u * u * cos(a * 5.0) - 0.45 * max(cos(a), 0.0) * r + 0.012 * sin(u * 9.0), 0.0)) * grown; }
        float flower = floor(number / 10.0 + 0.001), one = number - flower * 10.0, rank = flower / ${SAUCERS.toFixed(1)}, s = 0.30 + 0.69 * pow(rank, 0.86), turn = flower * 2.39996 + aOwn.z * 4.0, late = clamp(open_ * 1.75 - rank * 1.05, 0.0, 1.0) * smoothstep(1.02, 0.80, rank), big = mix(0.088, 0.024, pow(rank, 1.5)) * smoothstep(s - 0.15, s + 0.1, grown); vec3 aside = vec3(cos(turn), 0.0, sin(turn)), axis = normalize(aside + vec3(0.0, 0.30, 0.0)), first = normalize(cross(axis, vec3(0.13, 0.9, 0.2))), second = cross(axis, first), top = stemAt(s) + aside * (0.016 + 0.020 * (1.0 - rank)) * grown; float t = one / 5.0 * 6.28318; vec3 out_ = first * cos(t) + second * sin(t), side = cross(axis, out_);
        if (kind < 2.5) { float lean = mix(0.02, 0.98, late), bend = mix(-0.25, 0.50, late); vec2 at = arc(lean, bend, u) * mix(0.55, 1.0, late); float tilt = lean + bend * u, w = 0.80 * pow(u + 0.01, 0.62) * pow(max(1.0 - pow(u, 5.0), 0.0), 0.36) * mix(0.22, 1.0, late); vec3 inner = axis * sin(tilt) - out_ * cos(tilt); return top + (axis * at.x + out_ * (0.05 + at.y) + side * (v * w + 0.14 * u * late) + inner * (0.10 * v * u + (0.045 * sin(v * 9.0 + own * 30.0) + 0.030 * sin(v * 21.0 + own * 9.0)) * u * u * late)) * big; }
        if (kind < 3.5) return top + (axis * 0.52 * u + (first * cos(a) + second * sin(a)) * mix(0.05, 0.085, smoothstep(0.3, 0.8, u)) * pow(max(1.0 - pow(u, 6.0), 0.0), 0.5)) * big * late;
        vec2 at = arc(mix(0.10, 1.10, late), mix(-0.6, 0.3, late), u) * 0.62; return top + (axis * (at.x - 0.10) + out_ * (0.16 * sin(3.14159 * min(u + 0.25, 1.0)) * (1.0 - late) + 0.06 + at.y) + side * v * 0.27 * (1.0 - u * u)) * big * 1.15;
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.22, 0.32, 0.14), vec3(0.40, 0.48, 0.22), u);
      else if (vPart.x < 1.5) { float vein = smoothstep(0.35, 0.10, abs(fract(v * 2.5 + 0.5) - 0.5) * 2.0 * u) * near_; own = mix(vec3(0.14, 0.26, 0.10), vec3(0.33, 0.45, 0.19), 0.5 * own_ + 0.4 * noise2(vec2(v * 9.0, u * 8.0))); own = mix(own, vec3(0.52, 0.58, 0.32), vein * 0.45); thin = 0.6; }
      else if (vPart.x < 2.5) { float flower = floor(vNumber / 10.0 + 0.001), rank = flower / ${SAUCERS.toFixed(1)}, vein = smoothstep(0.32, 0.06, abs(fract(v * 5.0 + 0.6 * v * u) - 0.5)) * smoothstep(0.98, 0.4, u) * (0.35 + 0.65 * near_); own = mix(tone * 0.92, tone * 1.18 + 0.06, smoothstep(0.2, 1.0, u)); own = mix(own, tone * vec3(0.42, 0.16, 0.24), smoothstep(0.42, 0.10, u) * 0.85); own = mix(own, tone * 0.62, vein * 0.40); own = mix(own, vec3(0.96, 0.92, 0.60), smoothstep(0.10, 0.0, u)); thin = 1.0; float wave_ = smoothstep(0.14, 0.0, abs(rank - vLevel * 1.05)); shine = tone * lit * (0.03 + 0.34 * vLevel + 0.9 * wave_ * vLevel) * vOpen; }
      else if (vPart.x < 3.5) { own = mix(vec3(0.86, 0.80, 0.42), vec3(1.0, 0.95, 0.72), noise2(vec2(v * 20.0, u * 24.0))); shine = vec3(1.0, 0.82, 0.42) * 0.4 * vLevel; }
      else { own = mix(vec3(0.30, 0.42, 0.18), vec3(0.50, 0.58, 0.30), u); thin = 0.6; }`},
  // A strand of ivy: leaves with five points, darker the older they are, with pale veins, and at its end balls of tiny green flowers. With a `tone` above a half it hangs instead of climbing
  ivy: {
    sheets: (fine) => [{kind: 0, number: 0, own: 0.5, rows: 30, cols: 5}, ...rangeOf(LEAVES, (leaf) => [{kind: 1, number: leaf, own: chanceOf(leaf), rows: fine ? 5 : 3, cols: fine ? 40 : 20}, {kind: 2, number: leaf, own: chanceOf(leaf), rows: 4, cols: 1}]),
      ...rangeOf(HEADS, (head) => [{kind: 3, number: head * 100, own: chanceOf(head), rows: 6, cols: 3}, ...rangeOf(fine ? 46 : 16, (thread) => [{kind: 4, number: head * 100 + thread * (fine ? 1 : 2.8), own: chanceOf(thread + head), rows: 6, cols: 3}])])],
    place: `
      uniform float wind;
      vec3 strandAt(float s) { float hang = step(0.5, aOwn.w), w = s * (3.0 + 2.0 * aOwn.z) + aOwn.z * 20.0; return vec3(0.05 * sin(w) + hang * wind * 0.05 * sin(time * 1.1 + aOwn.z * 30.0 + s * 2.0) * s, s * mix(1.0, -1.0, hang) * grown, 0.03 * cos(w * 1.3)); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, up_ = mix(1.0, -1.0, step(0.5, aOwn.w));
        if (kind < 0.5) return strandAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.009, 0.004, u);
        if (kind < 2.5) { float s = (number + 0.5) / ${LEAVES.toFixed(1)}, turn = number * 2.39996 + aOwn.z * 9.0, come_ = smoothstep(s - 0.03, s + 0.12, grown); vec3 foot = strandAt(s), out_ = normalize(vec3(cos(turn), 0.25, sin(turn) * 0.7 + 0.5)), heart = foot + out_ * (0.055 + 0.035 * own) * come_; if (kind > 1.5) return mix(foot, heart, u) + vec3(0.0, v * 0.0025, 0.0);
          // the leaf hangs with its tip down and turns its face outward
          vec3 down = normalize(vec3(0.35 * sin(turn * 3.0), -1.0, 0.35) + out_ * 0.2), side = normalize(cross(down, out_)), face = cross(side, down); float point = 0.60 + 0.40 * pow(0.5 + 0.5 * cos(a * 5.0), 1.6), r = u * point * mix(1.0, 0.72, smoothstep(0.6, 3.0, abs(a))) * (1.0 - 0.55 * smoothstep(2.75, 3.1416, abs(a))) * (0.075 + 0.035 * fract(own * 7.0)) * mix(1.0, 0.55, s) * come_; return heart + down * cos(a) * r + side * sin(a) * r + face * (0.30 * r * u * cos(a * 5.0) * 0.4 - 1.6 * r * r + 0.012 * sin(time * 1.7 + own * 40.0) * wind * u); }
        float head = floor(number / 100.0 + 0.001), one = number - head * 100.0, s = 0.42 + 0.56 * head / ${HEADS.toFixed(1)}, turn = head * 2.39996 + aOwn.z * 7.0; vec3 foot = strandAt(s), out_ = normalize(vec3(cos(turn), 0.5, sin(turn) * 0.6 + 0.7)), heart = foot + out_ * 0.15 * smoothstep(s, s + 0.2, grown) + vec3(0.0, 0.03, 0.0); if (kind < 3.5) return mix(foot, heart, u) + vec3(v * 0.004, 0.0, 0.0);
        float y = 1.0 - 2.0 * (one + 0.5) / 46.0, t = one * 2.39996; vec3 way = vec3(cos(t) * sqrt(1.0 - y * y), y, sin(t) * sqrt(1.0 - y * y)), across = normalize(cross(way, vec3(0.2, 0.9, 0.3))), over = cross(across, way); float r = mix(0.0016, 0.0095 * sin(3.14159 * clamp((u - 0.62) / 0.40, 0.0, 1.0)) + 0.0014, step(0.62, u)); return heart + (way * 0.050 * u * open_ + (across * cos(a) + over * sin(a)) * r) * smoothstep(0.0, 0.3, open_);
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.23, 0.16, 0.10), vec3(0.34, 0.36, 0.17), u);
      else if (vPart.x < 1.5) { float a = v * 3.14159, vein = smoothstep(0.075, 0.02, abs(fract(a * 5.0 / 6.28318 + 0.5) - 0.5) * u) * smoothstep(1.0, 0.7, u), net = smoothstep(0.12, 0.02, abs(noise2(vec2(a * 5.0, u * 6.0) + own_ * 20.0) - 0.5)) * near_; own = mix(vec3(0.045, 0.125, 0.055), vec3(0.23, 0.37, 0.12), smoothstep(8.0, 40.0, vNumber) * 0.75 + 0.25 * own_); own = mix(own, vec3(0.55, 0.64, 0.40), vein * 0.65 + net * 0.15); own = mix(own, vec3(0.36, 0.10, 0.08), step(0.80, own_) * smoothstep(0.5, 1.0, u) * 0.5); thin = 0.45; gloss = 0.75; shine = vec3(0.6, 0.9, 0.4) * vLevel * 0.05; }
      else if (vPart.x < 3.5) own = vec3(0.38, 0.40, 0.20);
      else { own = mix(vec3(0.42, 0.50, 0.24), mix(vec3(0.62, 0.70, 0.30), vec3(0.90, 0.84, 0.40), own_), smoothstep(0.55, 0.75, u)); thin = 0.4; shine = vec3(0.95, 0.95, 0.42) * lit * (0.02 + 0.55 * vLevel) * smoothstep(0.55, 0.8, u); }`},
  // A leaf of the horse chestnut: seven long leaflets that spread from one point like fingers
  hand: {
    sheets: (fine) => [{kind: 0, number: 0, own: 0.5, rows: 8, cols: 3}, ...rangeOf(7, (finger) => [{kind: 1, number: finger, own: chanceOf(finger), rows: fine ? 16 : 8, cols: fine ? 6 : 3}])],
    place: `
      uniform float wind;
      vec3 findPlace(float u, float v) {
        float shake = wind * 0.05 * sin(time * 1.4 + aOwn.z * 50.0), number = position.z, reach = 0.5 + 0.35 * aOwn.z; vec3 top = vec3(reach * 0.75, 0.28 + shake, 0.0) * grown; if (aPart.x < 0.5) { vec3 heart = top * vec3(u, sin(u * 1.57), u); return heart + vec3(0.0, 0.0, v * 0.014); }
        float turn = (number - 3.0) * 0.80, long_ = mix(0.78, 0.42, abs(number - 3.0) / 3.0) * (0.94 + 0.12 * aPart.y); vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(1.25 + 0.2 * aPart.y, 1.05, u) * long_ * grown; float w = 0.175 * long_ * pow(u + 0.01, 1.15) * pow(max(1.0 - u, 0.0), 0.36) * 2.3 * (1.0 + 0.05 * sin(u * 60.0)); return top + out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * w + vec3(0.0, 0.32 * abs(v) * w, 0.0);
      }`,
    paint: "if (vPart.x < 0.5) own = vec3(0.36, 0.40, 0.18); else { float rib = smoothstep(0.08, 0.02, abs(v)), veins = smoothstep(0.32, 0.08, abs(fract(u * 13.0 - abs(v) * 1.6) - 0.5)) * near_; own = mix(tone * 0.80, tone * 1.20, 0.5 * own_ + 0.4 * u); own *= 1.0 - 0.22 * veins; own = mix(own, vec3(0.56, 0.62, 0.32), rib * 0.6); thin = 0.85; gloss = 0.25; }"},
  // Its candle: a cone of white flowers with a yellow and a red spot each and long bent threads
  candle: {
    sheets: (fine) => [{kind: 0, number: 0, own: 0.5, rows: 10, cols: 5}, ...rangeOf(FLORETS, (flower) => [...rangeOf(5, (petal) => [{kind: 1, number: flower * 10 + petal, own: chanceOf(petal + flower), rows: fine ? 7 : 3, cols: fine ? 5 : 2}]), ...(fine ? rangeOf(4, (thread) => [{kind: 2, number: flower * 10 + thread, own: chanceOf(thread + flower), rows: 6, cols: 1}]) : [])])],
    place: `
      uniform float wind;
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, sway = wind * 0.02 * sin(time * 1.2 + aOwn.z * 40.0); if (kind < 0.5) return vec3(cos(a) * 0.016 + sway * u * u, u * grown, sin(a) * 0.016);
        float flower = floor(number / 10.0 + 0.001), one = number - flower * 10.0, rank = (flower + 0.5) / ${FLORETS.toFixed(1)}, s = 0.20 + 0.78 * rank, turn = flower * 2.39996, late = clamp(open_ * 1.6 - rank * 0.75, 0.0, 1.0); vec3 aside = vec3(cos(turn), 0.0, sin(turn)), axis = normalize(aside + vec3(0.0, 0.35 + 0.5 * rank, 0.0)), first = normalize(cross(axis, vec3(0.13, 0.9, 0.2))), second = cross(axis, first), top = vec3(sway * s * s, s * grown, 0.0) + aside * (0.022 + 0.175 * pow(sin(3.14159 * (0.16 + 0.82 * pow(rank, 0.92))), 0.85)) * (0.82 + 0.36 * fract(flower * 0.618)) * grown; float big = mix(0.125, 0.048, rank) * smoothstep(0.4, 1.0, grown);
        if (kind < 1.5) { float t = one / 5.0 * 6.28318 + 0.4; vec3 out_ = first * cos(t) + second * sin(t), side = cross(axis, out_); vec2 at = arc(mix(0.05, 0.75, late), mix(-0.7, 0.9, late), u); return top + (axis * at.x * 0.8 + out_ * (0.06 + at.y) + side * (v * 0.36 * pow(u + 0.02, 0.8) * pow(max(1.0 - u, 0.0), 0.3) * 1.4 + 0.06 * sin(u * 9.0 + own * 20.0))) * big; }
        float t = one * 1.4 + flower; vec3 out_ = first * cos(t) * 0.5 + second * sin(t) * 0.5; vec2 at = arc(0.3, 0.9, u) * 1.45 * late; return top + (axis * at.x + (out_ - vec3(0.0, 0.5, 0.0)) * at.y * 0.8 + side_(axis) * v * 0.020) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) own = vec3(0.44, 0.50, 0.26); else if (vPart.x < 1.5) { float flower = floor(vNumber / 10.0 + 0.001); own = mix(vec3(0.99, 0.97, 0.90), vec3(1.0, 0.98, 0.95), u); own = mix(own, mix(vec3(0.98, 0.80, 0.22), vec3(0.90, 0.22, 0.26), step(0.5, fract(flower * 0.618))), smoothstep(0.62, 0.30, u) * smoothstep(0.6, 0.2, abs(v)) * smoothstep(0.02, 0.2, u));
        // white on white is one flat sheet from afar: every flower is a little cream or rose, its throat lies in shade, and the lower ones stand in the shade of those above
        own *= mix(vec3(0.74, 0.70, 0.56), vec3(0.88, 0.74, 0.72), fract(flower * 0.382)) * mix(0.34, 1.0, smoothstep(0.05, 0.75, u)) * mix(0.72, 1.0, flower / ${FLORETS.toFixed(1)}) * (0.80 + 0.30 * own_); thin = 0.45; float s = flower / ${FLORETS.toFixed(1)}, flame = smoothstep(0.22, 0.0, abs(s - vLevel)); shine = vec3(1.0, 0.86, 0.60) * lit * (0.05 + 0.25 * vLevel + 0.7 * flame * vLevel) * vOpen; }
      else { own = mix(vec3(0.98, 0.95, 0.88), vec3(0.88, 0.44, 0.22), smoothstep(0.86, 0.94, u)); thin = 0.6; }`},
};
KIND_DICT.candle.place = `vec3 side_(vec3 axis) { return normalize(cross(axis, vec3(0.3, 0.2, 0.9))); } ${KIND_DICT.candle.place}`;

export const FAIR = {code: `${NOISE} ${AIR}`, order: -5, hide: HIDE, colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), eye = view * vec3(1.0, flip, 1.0); vec3 colour = lightIt(own, up_, at) + throughIt(own, up_, at) * thin + own * inside * 0.04 + shine;
  colour += gloss * sunColour * pow(max(dot(up_, normalize(eye + sunWay)), 0.0), 34.0) * 0.45 + gloss * vec3(1.0, 0.7, 0.4) * lamps * 0.16 * pow(max(up_.y, 0.0), 3.0); colour += own * vLevel * 0.22;`};

const TONE_DICT = {rose: [0xb0505c, 0xe4b09c], hollyhock: [0x6c1840, 0xe8b09c], ivy: [0x3c6c30, 0x3c6c30], hand: [0x3c6a24, 0x5c8a30], candle: [0xffffff, 0xffffff]};
// Plants with `isRiding` stand on the carousel and turn with it: their places are counted from its middle
const RIDE = `${TURNED} void carryAlong(inout vec3 place, inout vec3 n, float carrier) { place.xz = withCarousel(place.xz); n.xz = withCarousel(n.xz); }`;
export const buildFlowers = (air, kind, spotList, light, {isRiding = false, ...more} = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {tones: TONE_DICT[kind], ...more, carry: isRiding ? RIDE : "", world: FAIR});

// ---------- the horse chestnut ----------
// A short thick trunk, boughs that sink and rise again at their ends, hands of leaves in tiers and a candle on every outer twig
export function buildChestnut(air, light, {x, y, z, high = 24, seed = 5}) {
  const random = buildRandom(seed), boughList = [], tipList = [], up = new THREE.Vector3(0, 1, 0);
  const grow = (from, way, long, thick, level) => {
    const STEPS = 14, pointList = [], at = from.clone(), ahead = way.clone().normalize();
    for (let step = 0; step <= STEPS; step += 1) { const s = step / STEPS; pointList.push({at: at.clone(), thick: thick * (1 - 0.72 * s) + (level === 0 ? 0.9 * Math.exp(-s * 9) : 0), born: 0}); ahead.addScaledVector(up, level === 0 ? 0.05 : (s < 0.5 ? -0.035 : 0.085)).add(new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.5, random() - 0.5).multiplyScalar(level === 0 ? 0.10 : 0.20)).normalize(); at.addScaledVector(ahead, long / STEPS); }
    boughList.push({pointList, level, seed: random()});
    if (level >= 2) { tipList.push({at: pointList.at(-1).at, way: ahead.clone(), isEnd: true}); for (const step of [5, 8, 11]) tipList.push({at: pointList[step].at, way: new THREE.Vector3(random() - 0.5, 0.2, random() - 0.5), isEnd: false}); return; }
    const many = level === 0 ? 15 : 7;
    for (let one = 0; one < many; one += 1) { const s = level === 0 ? 0.30 + 0.70 * (one / (many - 1)) : 0.28 + 0.72 * (one / (many - 1)), {at: foot, thick: big} = pointList[Math.round(s * STEPS)], turn = one * 2.39996 + random() * 0.6, out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)); if (level === 0) grow(foot, out.multiplyScalar(1).addScaledVector(up, 0.25 + 0.9 * s * s), high * 0.44 * Math.sin(Math.PI * (0.22 + 0.62 * s)) + 1.5, big * 0.55, 1); else grow(foot, out.multiplyScalar(0.8).add(ahead.clone().multiplyScalar(0.6)), 2.6 + 1.6 * random(), Math.max(0.09, big * 0.55), 2); }
  };
  grow(new THREE.Vector3(0, -0.6, 0), new THREE.Vector3(0.04, 1, 0.02), high * 0.86, 1.15, 0);
  const geometry = buildWoodGeometry(boughList, {folds: 0.8, twist: 0.6}), wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, stand: {value: new THREE.Vector3(x, y, z)}, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: "uniform vec3 stand; uniform float flip; varying vec3 vWorld, vNormal_, vOwn; void main() { vOwn = position; vWorld = (position + stand) * vec3(1.0, flip, 1.0); vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld, vNormal_, vOwn; void main() { ${HIDE} vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_ + 1e-6), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at); if (dot(n, view) < 0.0) n = -n; float way = atan(n.z, n.x), plate = noise2(vec2(way * 5.0, vOwn.y * 1.1)), crack = smoothstep(0.10, 0.02, abs(noise2(vec2(way * 7.0 + 3.0, vOwn.y * 0.8)) - 0.5)); vec3 color = mix(vec3(0.22, 0.17, 0.13), vec3(0.45, 0.37, 0.29), 0.6 * plate + 0.4 * noise2(vec2(way * 30.0, vOwn.y * 6.0))) * (1.0 - 0.6 * crack); color = mix(color, vec3(0.24, 0.32, 0.13), smoothstep(0.55, 0.8, fbm2(vOwn.xy * 0.8)) * 0.5); gl_FragColor = vec4(intoAir(lightIt(color, n, at), vWorld), 1.0); }`}));
    mesh.frustumCulled = false; mesh.renderOrder = flip < 0 ? -5 : 0;
    return mesh;
  });
  const seat = (one, more) => ({x: x + one.at.x, y: y + one.at.y, z: z + one.at.z, way: -60, seed: random(), tone: random(), ...more});
  const leafList = tipList.flatMap((one) => Array.from({length: one.isEnd ? 5 : 2}, (_, number) => seat(one, {size: 1.55 + 0.75 * random(), turn: number * 1.35 + random() * 1.2}))), candleList = tipList.filter((one) => one.isEnd && random() < 0.62).map((one) => seat(one, {size: 2.0 + 0.7 * random(), turn: random() * 6.28, way: light.candlesFrom ?? -60}));
  const leaves = buildFlowers(air, "hand", leafList, {bloom: light.bloom, lit: light.lit}, {isFine: false}), candles = buildFlowers(air, "candle", candleList, {bloom: light.bloom, lit: light.lit}, {isFine: false, growing: 6, opening: [2, 11]});

  return {meshList: [...wood, ...leaves.meshList, ...candles.meshList], leaves: leafList.length, candleList, setLevels(find) { candles.setLevels(candleList.map(({seed: own}) => find(own))); }};
}
