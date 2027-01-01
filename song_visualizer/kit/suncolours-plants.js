// The plants of Two Suns, One River: papyrus whose stalks carry balls of fine threads, a water hyacinth that floats on swollen stalks with a spike of lavender blossoms, and a
// bird of paradise whose orange crest stands up out of a long green beak, with a blue tongue.
import {buildPlants} from "./plant-sheets.js";
import {AIR, NOISE, THROUGH_FLOOR} from "./suncolours-land.js";

const STALKS = 5, LEAVES = 9, BLOSSOMS = 13, FANS = 7, BIRDS = 3;
const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();

const KIND_DICT = {
  // Stalks with three edges stand up out of the water. Each first carries a closed tuft; it opens into a ball of long threads with a brown grain at their ends
  papyrus: {
    // the mat of roots that all stalks of a plant grow out of, and the brown scales round the foot of each stalk
    sheets: (fine) => [{kind: 5, number: 0, own: 0.5, rows: fine ? 14 : 7, cols: fine ? 48 : 20}, ...rangeOf(STALKS, (stalk) => [{kind: 0, number: stalk * 100, own: chanceOf(stalk), rows: 16, cols: 6},
      ...rangeOf(5, (scale) => [{kind: 4, number: stalk * 100 + scale, own: chanceOf(stalk * 5 + scale + 0.7), rows: 9, cols: 5}]), {kind: 3, number: stalk * 100, own: 0.5, rows: 8, cols: 9},
      ...rangeOf(5, (leaf) => [{kind: 1, number: stalk * 100 + leaf, own: chanceOf(stalk * 3 + leaf), rows: 10, cols: 4}]),
      ...rangeOf(fine ? 96 : 34, (ray) => [{kind: 2, number: stalk * 100 + ray, own: chanceOf(ray * 5 + stalk + 0.3), rows: fine ? 14 : 8, cols: 2}])])],
    place: `
      uniform float wind;
      vec3 stalkAt(float stalk, float s) {
        float turn = stalk * 2.399 + aOwn.z * 9.0, high = (stalk < 0.5 ? 0.80 : 0.74 - 0.075 * stalk) * grown, lean = stalk < 0.5 ? 0.04 : 0.13 + 0.05 * fract(stalk * 0.618 + aOwn.z), sway = wind * (0.030 * sin(time * 0.7 + stalk * 1.7 + aOwn.z * 30.0) + 0.012 * sin(time * 1.7 + stalk * 3.0)) * s * s;
        return vec3(cos(turn) * (0.05 + lean * s * s) + sway, s * high, sin(turn) * (0.05 + lean * s * s) + sway * 0.4);
      }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, stalk = floor(number / 100.0 + 0.001), one = number - stalk * 100.0;
        if (kind > 4.5) { float far = u * 0.135 * (1.0 + 0.20 * sin(a * 3.0 + aOwn.z * 20.0) + 0.10 * sin(a * 7.0 + aOwn.z * 50.0) + 0.05 * sin(a * 17.0)); return vec3(cos(a) * far, (0.034 * (1.0 - u * u) * (1.0 + 0.35 * sin(a * 5.0 + u * 9.0) + 0.20 * sin(a * 13.0 - u * 17.0)) - 0.030 * u * u) * grown, sin(a) * far); }
        // a scale of the foot: it lies round its stalk below, and its dry point stands off
        if (kind > 3.5) { float turn = one * 1.2566 + stalk * 2.0, long_ = (0.10 + 0.10 * own) * grown; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); return stalkAt(stalk, u * long_) + out_ * (0.0175 - 0.003 * u + 0.030 * own * u * u * u) + side * v * 0.0150 * pow(max(1.0 - u, 0.0), 0.6) - out_ * v * v * 0.006; }
        // three edges
        if (kind < 0.5) return stalkAt(stalk, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.0150, 0.0070, u) * (1.0 + 0.22 * cos(a * 3.0));
        vec3 top = stalkAt(stalk, 1.0), axis = normalize(top - stalkAt(stalk, 0.92) + vec3(0.0, 0.001, 0.0)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); float ripe = clamp(open_ * 1.5 - stalk * 0.12, 0.0, 1.0), big = smoothstep(0.65, 1.0, grown) * (1.0 - 0.05 * stalk);
        if (kind > 2.5) return top + (axis * (u * 0.045 - 0.030) + (first * cos(a) + second * sin(a)) * (0.007 + 0.010 * sin(u * 3.14159))) * big;
        float turn = one * 2.39996 + stalk; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_);
        if (kind < 1.5) { turn = one * 1.2566 + stalk; out_ = first * cos(turn) + second * sin(turn); side = cross(axis, out_); vec2 at = arc(mix(0.15, 0.95, ripe), 0.7, u) * 0.115; return top + (axis * (at.x - 0.01) + out_ * at.y + side * v * 0.0125 * leafWidth(u, 0.15, 0.9) + axis * abs(v) * 0.006) * big; }
        // a thread: the outer ones hang over, the inner ones stand up
        float rank = sqrt(own), lean = mix(0.05 + 0.16 * rank, 1.36 * rank, ripe), long_ = mix(0.13, 0.225 + 0.045 * fract(own * 17.0), ripe), bend = mix(0.0, 0.35 + 0.95 * rank, ripe) + 0.10 * wind * sin(time * 1.3 + one * 0.7 + stalk); vec2 at = arc(lean, bend, u) * long_; float grain = smoothstep(0.86, 0.90, u) * smoothstep(1.0, 0.96, u), wide = (0.0009 + 0.0014 * grain) * (own * 7.0 - floor(own * 7.0) > 0.5 ? 1.0 : 1.2); vec3 flat_ = mod(one, 2.0) < 0.5 ? side : normalize(cross(side, axis * cos(lean + bend * u) + out_ * sin(lean + bend * u)));
        return top + (axis * at.x + out_ * at.y + side * 0.010 * sin(u * 4.0 + own * 30.0) * u + flat_ * v * wide) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.13, 0.27, 0.09), vec3(0.32, 0.50, 0.18), u) * (0.86 + 0.28 * pow(abs(cos(v * 4.712)), 2.0)); gloss = 0.35; thin = 0.25; }
      else if (vPart.x < 1.5) { own = mix(vec3(0.24, 0.40, 0.14), vec3(0.58, 0.42, 0.20), smoothstep(0.4, 1.0, u)); thin = 0.5; }
      else if (vPart.x < 2.5) { float grain = smoothstep(0.85, 0.89, u); own = mix(mix(vec3(0.30, 0.50, 0.14), vec3(0.62, 0.74, 0.26), smoothstep(0.0, 0.7, u)), mix(vec3(0.72, 0.44, 0.16), tone, 0.5), grain) * (0.8 + 0.4 * own_); thin = 0.9; shine = tone * grain * (0.05 + 1.6 * vLevel) * vOpen; }
      else if (vPart.x < 3.5) own = mix(vec3(0.40, 0.44, 0.18), vec3(0.50, 0.34, 0.16), u);
      else if (vPart.x < 4.5) { own = mix(vec3(0.11, 0.07, 0.05), vec3(0.42, 0.27, 0.13), u) * (0.75 + 0.5 * noise2(vec2(v * 9.0, u * 2.0 + vPart.y * 30.0))); thin = 0.3; }
      // wet roots matted together, darkest at the water
      else { vec2 on = vWorld.xz; own = mix(vec3(0.05, 0.035, 0.03), vec3(0.22, 0.15, 0.09), noise2(on * vec2(26.0, 9.0) + 4.0 * noise2(on * 3.0)) * (1.0 - 0.7 * u)); velvet = 0.0; gloss = 0.25; }
      // the foot of each stalk is wet and brown
      if (vPart.x < 0.5) own = mix(vec3(0.15, 0.11, 0.06), own, smoothstep(0.0, 0.22, u));`},
  // Round glossy leaves whose stalks are swollen like small floats. From the middle comes a spike; its six sheeted blossoms open from below, the upper sheet with a yellow eye
  hyacinth: {
    sheets: (fine) => [...rangeOf(LEAVES, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: 16, cols: fine ? 12 : 7}, {kind: 1, number: leaf, own: chanceOf(leaf), rows: fine ? 18 : 9, cols: fine ? 16 : 8}]), {kind: 5, rows: 14, cols: 7},
      ...rangeOf(BLOSSOMS, (blossom) => [...rangeOf(6, (petal) => [{kind: 2, number: blossom * 10 + petal, own: chanceOf(blossom * 3 + petal), rows: fine ? 16 : 7, cols: fine ? 12 : 6}]), ...rangeOf(fine ? 5 : 2, (thread) => [{kind: 4, number: blossom * 10 + thread, own: chanceOf(thread + blossom), rows: 6, cols: 3}])])],
    place: `
      vec3 spikeAt(float s) { float sway = (0.014 * sin(time * 0.9 + aOwn.z * 30.0) + 0.006 * sin(time * 2.0)) * s * s; return vec3(0.05 * sin(aOwn.z * 9.0) * s * s + sway, s * 0.96 * smoothstep(0.35, 1.0, grown), 0.04 * cos(aOwn.z * 7.0) * s * s + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 1.5) {
          float rank = number / 8.0, turn = number * 2.399 + aOwn.z * 9.0, ripe = smoothstep(0.5 - 0.5 * rank, 1.0 - 0.3 * rank, grown), lean = mix(0.10, 0.92, rank) + 0.10 * (own - 0.5), long_ = (0.44 - 0.10 * rank + 0.06 * own) * ripe, bob = 0.012 * sin(time * 0.8 + number); vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x);
          vec2 at = arc(lean, 0.25, kind < 0.5 ? u : 1.0) * long_; float t = lean + 0.25 * (kind < 0.5 ? u : 1.0); vec3 ahead = vec3(0.0, cos(t), 0.0) + out_ * sin(t), inner = vec3(0.0, sin(t), 0.0) - out_ * cos(t), foot = out_ * (0.03 + 0.06 * rank + at.y) + vec3(0.0, 0.015 + at.x + bob * (at.x + 0.1), 0.0);
          if (kind < 0.5) { float swell = 0.013 + 0.036 * exp(-pow((u - 0.34) / 0.20, 2.0)) * (0.7 + 0.5 * rank); return foot + (side * cos(a) + inner * sin(a)) * swell * mix(0.4, 1.0, ripe); }
          // the leaf: nearly a circle, a little like a spoon, its rim lifted
          float open2 = lean * 0.4 + 0.30, big = (0.215 + 0.035 * own) * ripe, round_ = pow(max(1.0 - pow(abs(2.0 * u - 0.92) / 1.08, 2.3), 0.0), 0.5); vec2 go = arc(0.0, -0.55, u); vec3 run_ = ahead * go.x - inner * go.y * -1.0; return foot + (run_ + side * v * 0.52 * round_ + inner * (0.20 * v * v * round_ + 0.018 * sin(v * 7.0 + u * 5.0 + own * 9.0) * u - open2 * 0.12 * u)) * big;
        }
        if (kind > 4.5) return spikeAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.017, 0.007, u);
        float blossom = floor(number / 10.0 + 0.001), one = number - blossom * 10.0, share = blossom / 12.0, s = 0.57 + 0.43 * share, ripe = clamp(open_ * 1.8 - share * 0.8, 0.0, 1.0), turn = blossom * 2.39996 + aOwn.z * 5.0, big = mix(0.055, 0.158 - 0.050 * share, ripe) * smoothstep(0.75, 1.0, grown);
        vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), axis = normalize(out_ + vec3(0.0, mix(1.4, 0.06 + 0.62 * share * share, ripe), 0.0)), up_ = normalize(cross(cross(axis, vec3(0.0, 1.0, 0.0)), axis)), across = cross(axis, up_), foot = spikeAt(s);
        if (kind > 3.5) { vec3 way = normalize(up_ * -0.35 + across * (one - 2.0) * 0.22 + axis * 0.8); return foot + (axis * 0.22 + way * u * (0.36 + 0.10 * own) + (across * cos(a) + up_ * sin(a)) * mix(0.008, 0.026, smoothstep(0.80, 0.90, u))) * big * step(0.2, ripe); }
        // six sheets round a short tube; the first of them stands up and is the broadest
        float angle = one * 1.0472 + 0.06 * sin(own * 30.0), isTop = step(one, 0.5), isOut = mod(one, 2.0), lean = mix(0.03, 1.12 + 0.10 * isOut, ripe), bend = mix(0.0, 0.30, ripe); vec3 way = up_ * cos(angle) + across * sin(angle), side = cross(axis, way); float w = 1.0 - pow(1.0 - u, 1.4); vec2 at = arc(lean * smoothstep(0.0, 0.28, w), bend, w) * (0.72 + 0.10 * isTop); float t = lean + bend * w; vec3 inner = axis * sin(t) - way * cos(t);
        float wide = (0.045 + (0.235 + 0.06 * isTop - 0.02 * isOut) * smoothstep(0.10, 0.62, w)) * pow(max(1.0 - pow(w, 4.5), 0.0), 0.55) * mix(0.45, 1.0, ripe), fold = (0.016 * sin(v * 6.0 + own * 20.0) + 0.012 * sin(w * 11.0 + v * 4.0 + own * 9.0)) * smoothstep(0.4, 1.0, max(abs(v), w)) * ripe;
        return foot + (axis * (0.05 + at.x) + way * (0.02 + at.y) + side * v * wide + inner * (0.22 * v * v * wide + fold - 0.012 * isOut)) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.34, 0.42, 0.20), vec3(0.30, 0.52, 0.18), u); own = mix(own, vec3(0.58, 0.70, 0.36), 0.6 * exp(-pow((u - 0.34) / 0.22, 2.0))); thin = 0.4; gloss = 0.5; }
      else if (vPart.x < 1.5) { float vein = smoothstep(0.30, 0.06, abs(fract(v * (5.0 + 3.0 * (1.0 - u))) - 0.5)); own = mix(vec3(0.10, 0.30, 0.10), vec3(0.26, 0.52, 0.17), 0.35 * u + 0.45 * own_) * (1.0 + 0.16 * vein * near_) * (isBack ? 1.15 : 1.0); own = mix(own, vec3(0.50, 0.66, 0.26), 0.5 * smoothstep(0.93, 1.0, abs(v))); thin = 0.55; gloss = 0.55; }
      else if (vPart.x < 2.5) {
        float vein = smoothstep(0.28, 0.05, abs(fract(v * 5.0) - 0.5)) * near_, isTop = step(mod(vNumber + 0.01, 10.0), 0.5), far = length(vec2(v * 0.85, (u - 0.46) * 2.4)); own = mix(tone * 0.72 + vec3(0.10, 0.02, 0.10), tone * 1.12 + 0.10, smoothstep(0.1, 0.8, u)) * (1.0 - 0.13 * vein);
        own = mix(own, vec3(0.20, 0.16, 0.74), isTop * smoothstep(0.80, 0.42, far) * (0.75 + 0.25 * vein)); own = mix(own, vec3(1.0, 0.76, 0.10), isTop * smoothstep(0.34, 0.24, far)); thin = 1.0; gloss = 0.15;
      }
      else if (vPart.x < 4.5) own = mix(tone * 0.8 + 0.15, vec3(0.88, 0.70, 0.30), smoothstep(0.80, 0.88, u));
      else { own = mix(vec3(0.28, 0.46, 0.18), vec3(0.50, 0.44, 0.50), smoothstep(0.4, 1.0, u)); thin = 0.3; }`},
  // A fan of leaves like oars. Between them stand stalks that bend at their end into a long beak; out of it rises, one sheet after the other, an orange crest with a blue tongue
  paradise: {
    sheets: (fine) => [...rangeOf(FANS, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: 14, cols: 6}, {kind: 1, number: leaf, own: chanceOf(leaf), rows: fine ? 30 : 14, cols: fine ? 16 : 8}]),
      ...rangeOf(BIRDS, (bird) => [{kind: 5, number: bird * 100, own: 0.5, rows: 16, cols: 7}, {kind: 3, number: bird * 100, own: 0.5, rows: fine ? 26 : 12, cols: fine ? 18 : 9},
        ...rangeOf(9, (sheet) => [{kind: 2, number: bird * 100 + sheet, own: chanceOf(bird * 3 + sheet), rows: fine ? 20 : 9, cols: fine ? 10 : 5}]), ...rangeOf(3, (tongue) => [{kind: 4, number: bird * 100 + tongue, own: chanceOf(tongue), rows: fine ? 22 : 10, cols: fine ? 10 : 5}])])],
    place: `
      uniform float wind;
      vec3 stemAt(float bird, float s) { float lean = bird < 0.5 ? -0.05 : bird < 1.5 ? 0.24 : -0.27, high = (bird < 0.5 ? 0.86 : bird < 1.5 ? 0.70 : 0.60) * grown, sway = wind * 0.016 * sin(time * 0.8 + bird * 2.0 + aOwn.z * 30.0) * s * s; return vec3(lean * pow(s, 1.4) + sway, s * high, 0.10 * s + 0.05 * sin(bird * 3.0) * s); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 1.5) {
          // the leaves stand in one plane, like a fan
          float rank = number / 6.0 * 2.0 - 1.0, ripe = smoothstep(0.35 * abs(rank), 0.6 + 0.4 * abs(rank), grown), lean = rank * 0.46, bend = rank * 0.42 + 0.12 * wind * sin(time * 0.6 + number * 1.3) * 0.3, stalk = (0.50 - 0.13 * abs(rank)) * ripe; vec3 across = normalize(vec3(1.0, 0.0, 0.28)), back = vec3(0.0, 0.0, -0.10 * (0.5 + own));
          vec2 at = arc(lean, bend * 0.4, kind < 0.5 ? u : 1.0) * stalk; float t = lean + bend * 0.4 * (kind < 0.5 ? u : 1.0); vec3 foot = across * (rank * 0.05 + at.y) + vec3(0.0, at.x, 0.0) + back * (kind < 0.5 ? u : 1.0);
          if (kind < 0.5) return foot + (vec3(cos(a), 0.0, sin(a))) * mix(0.016, 0.009, u);
          float twist = 0.65 * (own - 0.5) + rank * 0.3; vec2 go = arc(t, bend + 0.35 * sign(rank + 0.01), u) * (0.44 + 0.08 * own) * ripe; float now = t + (bend + 0.35 * sign(rank + 0.01)) * u; vec3 ahead = across * sin(now) + vec3(0.0, cos(now), 0.0), side0 = across * cos(now) - vec3(0.0, sin(now), 0.0), face = normalize(cross(ahead, side0)); vec3 side = side0 * cos(twist) + face * sin(twist), inner = normalize(cross(side, ahead));
          float wide = 0.088 * pow(sin(3.14159 * pow(clamp(u * 0.97 + 0.02, 0.0, 1.0), 0.80)), 0.62) * ripe; return foot + across * go.y + vec3(0.0, go.x, 0.0) + side * v * wide + inner * (abs(v) * wide * 0.42 + 0.004 * sin(u * 40.0 + own * 9.0) * abs(v));
        }
        float bird = floor(number / 100.0 + 0.001), one = number - bird * 100.0, ripe = clamp(open_ * 1.5 - bird * 0.22, 0.0, 1.0), big = 0.36 * (1.0 - 0.08 * bird) * smoothstep(0.55, 1.0, grown), way = bird < 0.5 ? 1.0 : bird < 1.5 ? 1.0 : -1.0; vec3 top = stemAt(bird, 1.0), ahead = normalize(vec3(way, 0.20 + 0.03 * sin(time * 0.7 + bird), 0.42)), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up_ = cross(side, ahead);
        if (kind > 4.5) { float turn = smoothstep(0.90, 1.0, u); return stemAt(bird, u) + (ahead * 0.015 + up_ * 0.004) * turn + vec3(cos(a), 0.0, sin(a)) * mix(0.0150, 0.0125, u); }
        if (kind > 2.5 && kind < 3.5) {
          // the beak: a keel that runs out into a long point, open along its upper edge
          float r = (0.062 * pow(max(1.0 - u, 0.0), 0.72) * smoothstep(-0.10, 0.16, u) + 0.0015), bow = -0.05 * sin(u * 3.14159); return top + (ahead * (u * 0.98 - 0.10) + up_ * (bow + 0.02) + (side * sin(a) * 0.62 - up_ * cos(a) * 1.05) * r * (1.0 + 0.25 * smoothstep(0.75, 1.0, abs(v)) * ripe)) * big;
        }
        // the crest: each sheet stands up out of the beak when its turn has come, the first ones farthest back
        if (kind < 2.5) {
          float late = clamp(ripe * 2.0 - one / 8.0 * 0.9, 0.0, 1.0), pair = floor(one / 3.0), which = mod(one, 3.0), from = 0.06 + 0.115 * pair, slope = mix(1.35, -0.42 + 0.36 * pair + 0.24 * (which - 1.0), late) + 0.03 * sin(time * 0.9 + one), out2 = (which - 1.0) * 0.30 + 0.10 * (own - 0.5); vec3 rise_ = normalize(up_ * cos(slope) + ahead * sin(slope) + side * out2), flat_ = normalize(cross(rise_, side * 0.9 + ahead * 0.35)), wide_ = normalize(cross(flat_, rise_));
          float long_ = (0.72 + 0.12 * own) * mix(0.15, 1.0, late), w = 0.084 * pow(u + 0.01, 0.42) * pow(max(1.0 - u, 0.0), 0.62) * 1.75; return top + (ahead * from + up_ * 0.03 + rise_ * u * long_ + ahead * 0.16 * u * u * (0.3 + pair * 0.3) + wide_ * v * w + flat_ * (abs(v) * w * 0.65 + 0.010 * sin(u * 9.0 + own * 9.0))) * big * step(0.02, late);
        }
        float late = clamp(ripe * 2.0 - 0.35 - 0.3 * one, 0.0, 1.0); vec3 rise_ = normalize(ahead * 0.92 + up_ * mix(0.10, 0.62 + 0.20 * one, late) + side * 0.10 * (one - 1.0)), flat_ = normalize(cross(rise_, side)); float barb = 0.018 + 0.070 * smoothstep(0.42, 0.56, u) * pow(max(1.0 - (u - 0.52) / 0.48, 0.0), 0.8) * step(0.42, u); return top + (ahead * (0.12 + 0.11 * one) + up_ * 0.035 + rise_ * u * 0.62 * mix(0.3, 1.0, late) + side * v * barb + flat_ * abs(v) * barb * 0.7) * big * step(0.02, late);
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.16, 0.30, 0.16), vec3(0.32, 0.48, 0.24), u); gloss = 0.3; }
      else if (vPart.x < 1.5) { float rib = smoothstep(0.075, 0.02, abs(v)), line = 0.5 + 0.5 * sin((u * 34.0 + abs(v) * 7.0) * 3.14159); own = mix(vec3(0.07, 0.25, 0.14), vec3(0.18, 0.42, 0.22), 0.4 * u + 0.4 * own_) * (1.0 - 0.12 * line * near_); own = mix(own, vec3(0.62, 0.52, 0.30), rib * 0.75); own = mix(own, vec3(0.52, 0.24, 0.16), 0.5 * smoothstep(0.95, 1.0, abs(v))); thin = 0.6; gloss = 0.35; }
      else if (vPart.x < 2.5) { float line = noise2(vec2(v * 9.0, u * 1.5)); float ridge = smoothstep(0.16, 0.0, abs(v)); own = mix(tone * vec3(0.42, 0.20, 0.16), tone, smoothstep(0.0, 0.55, u)) * (0.72 + 0.44 * line) * (1.0 - 0.34 * ridge * near_) * (0.86 + 0.22 * own_); own = mix(own, vec3(1.0, 0.70, 0.18), 0.5 * smoothstep(0.62, 1.0, u)); own = mix(own, vec3(0.98, 0.62, 0.20), 0.45 * smoothstep(0.70, 1.0, abs(v))); thin = 0.7; gloss = 0.3; }
      else if (vPart.x < 3.5) { float lip = smoothstep(0.62, 0.95, abs(v)); own = mix(vec3(0.20, 0.38, 0.24), vec3(0.42, 0.50, 0.32), 0.5 + 0.5 * noise2(vec2(v * 20.0, u * 3.0))); own = mix(own, vec3(0.80, 0.20, 0.20), lip * (0.95 - 0.35 * u)); own = mix(own, vec3(0.62, 0.34, 0.30), 0.6 * smoothstep(0.70, 1.0, u)); gloss = 0.45; thin = 0.2; }
      else if (vPart.x < 4.5) { own = mix(vec3(0.14, 0.16, 0.72), vec3(0.10, 0.22, 0.95), smoothstep(0.3, 0.7, u)); own = mix(own, vec3(0.70, 0.76, 1.0), 0.4 * smoothstep(0.12, 0.0, abs(v)) * smoothstep(0.4, 0.8, u)); thin = 0.5; gloss = 0.4; shine = vec3(0.02, 0.04, 0.22) * (0.5 + 3.0 * vLevel); }
      else { own = mix(vec3(0.20, 0.36, 0.20), vec3(0.42, 0.44, 0.28), smoothstep(0.6, 1.0, u)); gloss = 0.3; }`},
};

// The light of the river: both suns shine through every sheet, each in its own colour, and at night the water below lights them
export const RIVER = {code: `${NOISE} ${AIR} ${THROUGH_FLOOR}`, order: -5, hide: "if (flip < 0.0 && !isInFloor(vWorld)) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), eye = view * vec3(1.0, flip, 1.0); vec3 colour = lightIt(own, up_, at) + throughIt(own, up_, at) * thin + own * inside * 0.10 + shine;
  colour += gloss * (colA * pow(max(dot(up_, normalize(eye + wayA)), 0.0), 34.0) + colB * pow(max(dot(up_, normalize(eye + wayB)), 0.0), 34.0)) * 0.55; colour += own * vLevel * 0.35;`};

// `kind`: papyrus, hyacinth or paradise. What `spotList` holds and what comes back stands at buildPlants
const TONE_DICT = {papyrus: [0xffb04a, 0xffd88a], hyacinth: [0x6a70f4, 0x8e86f8], paradise: [0xff7208, 0xff9a1a]};
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {tones: TONE_DICT[kind], ...more, world: RIVER});
