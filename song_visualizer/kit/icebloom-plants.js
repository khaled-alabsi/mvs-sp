// The flowers of Warm Hands, White Winter, each built in another way: snowdrops whose drops hang from an arched stem and part, a winter rose with five broad petals round a
// crown of golden threads, a silver thistle with a blue cone in a collar of barbed leaves, and the crinkled ribbons of the witch hazel, which unroll in the cold.
import {AIR, NOISE} from "./icebloom-winter.js";
import {buildPlants} from "./plant-sheets.js";

const DROPS = 5, ROSES = 3, THREADS = 46, CONES = 4, FLORETS = 124, BRACTS = 11;
const chanceOf = (number) => (number * 0.618) % 1;
const range = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();

const KIND_DICT = {
  // A clump of five. Three long petals close to a drop of glass; open, they stand off like wings and show a short cup with a golden mark
  snowdrop: {
    sheets: (fine) => [...range(7, (number) => ({kind: 1, number, own: chanceOf(number), rows: 12, cols: 4})),
      ...range(DROPS, (drop) => [{kind: 0, number: drop * 8, own: chanceOf(drop), rows: 26, cols: 7}, {kind: 4, number: drop * 8, own: chanceOf(drop), rows: 8, cols: 9}, {kind: 5, number: drop * 8, own: chanceOf(drop), rows: 8, cols: 2}, {kind: 6, number: drop * 8, own: chanceOf(drop), rows: 6, cols: 8},
        ...range(3, (petal) => [{kind: 2, number: drop * 8 + petal, own: chanceOf(drop), rows: fine ? 20 : 10, cols: fine ? 12 : 6}, {kind: 3, number: drop * 8 + petal, own: chanceOf(drop), rows: fine ? 12 : 6, cols: fine ? 8 : 4}])])],
    place: `
      vec3 awayOf(float drop) { float turn = drop * 2.399 + aOwn.z * 9.0; return vec3(cos(turn), 0.0, sin(turn)); }
      vec3 stemAt(float drop, float own, float s) {
        vec3 d = awayOf(drop); float high = (0.60 + 0.26 * own) * grown, w = min(s / 0.78, 1.0), sway = 0.012 * sin(time * 0.7 + drop * 2.0 + aOwn.z * 20.0) * s * s; vec3 at = d * (0.035 + 0.15 * w * w + sway) + vec3(0.0, high * w, 0.0);
        if (s > 0.78) { float round_ = (s - 0.78) / 0.22 * 2.55; at += d * 0.075 * (1.0 - cos(round_)) + vec3(0.0, 0.075 * sin(round_), 0.0); }
        return at;
      }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 0.5 && kind < 1.5) {
          float turn = number * 2.399 + aOwn.z * 5.0; vec3 d = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-d.z, 0.0, d.x); vec2 at = arc(0.10 + 0.16 * own, 0.7 + 0.8 * own, u) * (0.46 + 0.16 * own) * grown; float wide = 0.030 * leafWidth(u, 0.12, 0.30) * 1.2;
          return d * (at.y + 0.02 + 0.35 * v * v * wide) + vec3(0.0, at.x, 0.0) + side * v * wide;
        }
        float drop = floor(number / 8.0 + 0.01), petal = number - drop * 8.0; vec3 d = awayOf(drop);
        if (kind < 0.5) { u = u < 0.4 ? u * 1.95 : 0.78 + (u - 0.4) * 0.3667; vec3 at = stemAt(drop, own, u), next = stemAt(drop, own, u + 0.01), way = normalize(next - at + 1e-5), side = vec3(-d.z, 0.0, d.x), second = cross(way, side); return at + (side * cos(a) + second * sin(a)) * mix(0.0115, 0.0050, smoothstep(0.3, 1.0, u)); }
        if (kind > 4.5 && kind < 5.5) { vec3 side = vec3(-d.z, 0.0, d.x); vec2 at = arc(0.10, 0.9, u) * 0.15 * grown; return stemAt(drop, own, 0.77) + d * at.y + vec3(0.0, at.x, 0.0) + side * v * 0.014 * leafWidth(u, 0.15, 0.4) * 1.3; }
        float ripe = clamp(open_ * 1.5 - own * 0.5, 0.0, 1.0), big = 0.245 * mix(0.55, 1.0, ripe) * smoothstep(0.35, 0.8, grown), swing = 0.10 * sin(time * 0.9 + drop * 1.7 + aOwn.z * 30.0);
        vec3 axis = normalize(vec3(0.0, -1.0, 0.0) + d * (0.22 + swing)), first = normalize(cross(axis, vec3(-d.z, 0.02, d.x))), second = cross(axis, first), foot = stemAt(drop, own, 1.0);
        if (kind > 3.5 && kind < 4.5) return foot + (axis * u * 0.24 + (first * cos(a) + second * sin(a)) * 0.085 * sqrt(max(4.0 * u * (1.0 - u), 0.0)) * (0.85 + 0.3 * u)) * big;
        foot += axis * 0.20 * big; if (kind > 5.5) return foot + (axis * (0.08 + u * 0.38) + (first * cos(a) + second * sin(a)) * 0.055 * sin(3.14159 * min(u * 0.8 + 0.2, 1.0))) * big;
        u = 1.0 - pow(1.0 - u, 1.6); bool isInner = kind > 2.5; float angle = petal * 2.0944 + (isInner ? 1.0472 : 0.0); vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        float lean = isInner ? 0.30 : mix(0.34, 0.86, ripe), bend = isInner ? -0.30 : mix(-0.62, -0.28, ripe), long_ = isInner ? 0.56 : 1.0, wide = isInner ? 0.40 * leafWidth(u, 0.45, 0.20) * 1.10 : 0.66 * leafWidth(u, 0.75, 0.42);
        vec2 at = arc(lean, bend, u) * long_; float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t); if (isInner) at.x -= 0.075 * smoothstep(0.35, 0.0, abs(v)) * smoothstep(0.7, 1.0, u);
        return foot + (axis * at.x + way * (at.y + 0.02) + side * v * wide + inner * (v * v * wide * (isInner ? 0.55 : 0.46) + 0.010 * cos(v * 15.0) * smoothstep(0.1, 0.5, u))) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.16, 0.29, 0.22), vec3(0.32, 0.46, 0.36), u);
      else if (vPart.x < 1.5) { own = mix(vec3(0.10, 0.23, 0.21), vec3(0.24, 0.40, 0.36), u) * (1.0 + 0.35 * smoothstep(0.25, 0.0, abs(v))); thin = 0.3; rime_ = 0.75; }
      else if (vPart.x < 2.5) {
        // glass with long veins, white where it is thick
        float vein = smoothstep(0.42, 0.05, abs(fract(v * 6.0 + 0.5) - 0.5)) * near_, thick = smoothstep(0.55, 1.0, abs(v)) + smoothstep(0.80, 1.0, u); own = mix(mix(vec3(0.62, 0.77, 0.90), tone, 0.35), vec3(0.95, 0.98, 1.0), clamp(0.30 + 0.30 * vein + 0.6 * thick, 0.0, 1.0));
        thin = 0.95; gloss = 0.9; rime_ = 0.35; shine = mix(own, vec3(1.0, 0.80, 0.50), 0.55) * inside * (0.42 * exp(-u * 2.6) + 0.10);
      } else if (vPart.x < 3.5) {
        float mark = smoothstep(0.62, 0.70, u) * smoothstep(0.90, 0.84, u) * smoothstep(0.85, 0.55, abs(v)); own = mix(vec3(0.92, 0.95, 0.96), vec3(1.0, 0.66, 0.20), mark); thin = 0.8; gloss = 0.4; rime_ = 0.0; shine = mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.60, 0.18), mark) * inside * (0.40 + 0.75 * mark);
      } else if (vPart.x < 4.5) { own = mix(vec3(0.34, 0.54, 0.38), vec3(0.62, 0.76, 0.50), u); gloss = 0.5; rime_ = 0.3; shine = vec3(0.80, 0.80, 0.40) * inside * 0.10; }
      else if (vPart.x < 5.5) { own = vec3(0.50, 0.62, 0.52); thin = 0.6; }
      else { own = vec3(1.0, 0.72, 0.30); rime_ = 0.0; shine = own * inside * 1.3; }`},
  // The rose that flowers in the snow: five broad petals that lie over each other, a ring of small green cups, and a crown of threads
  winterrose: {
    sheets: (fine) => [...range(3, (leaf) => [{kind: 5, number: leaf * 8, own: chanceOf(leaf), rows: 8, cols: 6}, ...range(7, (finger) => ({kind: 1, number: leaf * 8 + finger, own: chanceOf(leaf), rows: 14, cols: 4}))]),
      ...range(ROSES, (rose) => [{kind: 0, number: rose * 64, own: chanceOf(rose), rows: 14, cols: 7}, {kind: 4, number: rose * 64, own: 0, rows: 4, cols: 72}, {kind: 6, number: rose * 64, own: 0, rows: 5, cols: 8},
        ...range(5, (petal) => ({kind: 2, number: rose * 64 + petal, own: chanceOf(rose * 5 + petal + 1), rows: fine ? 22 : 12, cols: fine ? 20 : 10})), ...range(THREADS, (thread) => ({kind: 3, number: rose * 64 + thread, own: chanceOf(thread * 3 + 1), rows: 8, cols: 1}))])],
    place: `
      vec3 stemAt(float rose, float s) { float aside = rose < 0.5 ? 0.02 : rose < 1.5 ? 0.24 : -0.23, high = rose < 0.5 ? 0.66 : rose < 1.5 ? 0.50 : 0.42, sway = 0.010 * sin(time * 0.6 + rose * 2.0 + aOwn.z * 30.0); return vec3((aside + sway) * s * (0.4 + 0.6 * s), high * sin(s * 1.45) * grown, 0.05 * s + 0.09 * s * s * s); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if ((kind > 0.5 && kind < 1.5) || (kind > 4.5 && kind < 5.5)) {
          // leaves like a hand with seven fingers
          float leaf = floor(number / 8.0 + 0.01), finger = number - leaf * 8.0 - 3.0, turn = leaf * 2.0944 + 0.5 + aOwn.z * 0.8; vec3 d = vec3(cos(turn), 0.0, sin(turn)), palm = (d * 0.25 + vec3(0.0, 0.26 + 0.06 * own, 0.0)) * grown;
          if (kind > 4.5) return palm * vec3(u, sin(u * 1.5708), u) + vec3(cos(a), 0.0, sin(a)) * 0.008;
          float spread = finger * 0.46, long_ = (0.30 - 0.028 * abs(finger)) * grown; vec3 side0 = vec3(-d.z, 0.0, d.x), way = d * cos(spread) + side0 * sin(spread), side = -d * sin(spread) + side0 * cos(spread); vec2 at = arc(1.25, 0.85, u) * long_;
          float saw = fract(u * 9.0), wide = 0.105 * leafWidth(u, 0.75, 0.62) * (1.0 + 0.16 * saw * step(0.9, abs(v))) * grown; return palm + way * at.y + vec3(0.0, at.x, 0.0) + side * v * wide + vec3(0.0, 0.32 * abs(v) * wide, 0.0);
        }
        float rose = floor(number / 64.0 + 0.01), one = number - rose * 64.0, turnTo_ = rose < 0.5 ? 0.0 : rose < 1.5 ? 0.42 : -0.45, ripe = clamp(open_ * 1.6 - rose * 0.3, 0.0, 1.0), big = mix(0.075, 0.205 - 0.022 * rose, ripe) * smoothstep(0.3, 0.8, grown); vec3 foot = stemAt(rose, 1.0), axis = normalize(vec3(turnTo_, 0.34, 1.0));
        if (kind < 0.5) { vec3 at = stemAt(rose, u); at += axis * 0.0 ; return at + vec3(cos(a), 0.25 * sin(a), sin(a)) * mix(0.014, 0.010, u); }
        vec3 first = normalize(cross(vec3(0.0, 1.0, 0.0), axis)), second = cross(axis, first); foot += axis * 0.02;
        if (kind > 5.5) return foot + (axis * u * 0.36 + (first * cos(a) + second * sin(a)) * 0.060 * (1.0 - 0.45 * u) * (1.0 + 0.25 * cos(a * 5.0))) * big;
        if (kind > 3.5) { float cup = abs(cos(a * 6.0)); return foot + (axis * (0.03 + u * (0.10 + 0.05 * cup)) + (first * cos(a) + second * sin(a)) * (0.105 + 0.060 * u + 0.055 * cup * u)) * big * smoothstep(0.2, 0.7, ripe); }
        if (kind > 2.5) {
          float share = sqrt((one + 0.5) / ${THREADS.toFixed(1)}), angle = one * 2.39996; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way); vec2 at = arc(mix(0.25, 1.12, share) * ripe, -0.35, u) * (0.40 + 0.10 * own) * mix(0.5, 1.0, ripe);
          float head = smoothstep(0.80, 0.86, u) * smoothstep(1.02, 0.96, u); return foot + (axis * (at.x + 0.05) + way * (at.y + 0.05 * share) + side * v * (0.0065 + 0.026 * head)) * big;
        }
        u = 1.0 - pow(1.0 - u, 1.8); float angle = one * 2.5133 + 0.3; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        float lean = mix(0.52, 1.36 + 0.10 * (own - 0.5), ripe), bend = mix(-1.20, -0.46 + 0.35 * (own - 0.5), ripe); vec2 at = arc(lean, bend, u); float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t); float wide = 1.18 * leafWidth(u, 0.62, 0.40) * mix(0.75, 1.0, ripe);
        float wave = (0.028 * sin(v * 5.0 + own * 11.0) + 0.018 * sin(v * 11.0 + own * 5.0)) * smoothstep(0.35, 1.0, u); return foot + (axis * (at.x + 0.012 * one) + way * at.y + side * v * wide + inner * (v * v * wide * 0.20 + wave)) * big;
      }`,
    paint: `
      if (vPart.x < 0.5 || (vPart.x > 4.5 && vPart.x < 5.5)) { own = mix(vec3(0.20, 0.27, 0.16), vec3(0.40, 0.26, 0.28), 0.5 * u); rime_ = 0.6; }
      else if (vPart.x < 1.5) { float vein = smoothstep(0.10, 0.0, abs(v)) + 0.5 * smoothstep(0.16, 0.02, abs(fract(u * 7.0 - abs(v) * 1.4) - 0.5)); own = mix(vec3(0.035, 0.11, 0.085), vec3(0.09, 0.20, 0.14), own_) * (1.0 + 0.7 * vein * near_); own = mix(own, vec3(0.70, 0.82, 0.90), 0.55 * smoothstep(0.75, 1.0, abs(v))); thin = 0.2; gloss = 0.5; rime_ = 0.45; }
      else if (vPart.x < 2.5) {
        // cream, a blush of plum at the rim and on the back, veins that fork, and fine dots round the middle
        float fork = fract(v * 7.0 * (1.1 - 0.5 * u) + 0.12 * noise2(vec2(u * 8.0, v * 6.0))), vein = smoothstep(0.22, 0.02, abs(fork - 0.5)) * smoothstep(0.05, 0.3, u) * near_, blush = smoothstep(0.45, 1.05, u * 0.75 + 0.42 * abs(v)) * 0.62 + (isBack ? 0.32 : 0.0);
        own = mix(vec3(0.86, 0.94, 1.0), tone, clamp(blush, 0.0, 0.85)) * (1.0 - 0.10 * vein); vec2 spot = vec2(v * 20.0 * (0.25 + u), u * 30.0), at_ = fract(spot) - 0.5; float one = hash2(floor(spot) + vNumber), dot_ = step(0.45, one) * smoothstep(0.24 * one + 0.05, 0.10 * one, length(at_ - 0.4 * (vec2(one, fract(one * 7.0)) - 0.5))) * smoothstep(0.62, 0.15, u) * near_; own = mix(own, tone * 0.45, dot_ * 0.7);
        own = mix(own, vec3(0.78, 0.86, 0.60), smoothstep(0.22, 0.0, u) * 0.7) * 0.88; thin = 0.60; gloss = 0.30; rime_ = 0.35 * smoothstep(0.55, 1.0, u * 0.8 + 0.4 * abs(v)); shine = own * vec3(0.86, 0.88, 1.0) * inside * (0.05 + 0.40 * exp(-u * 4.5));
      } else if (vPart.x < 3.5) { float head = smoothstep(0.78, 0.84, u); own = mix(vec3(0.90, 0.88, 0.70), vec3(1.0, 0.70, 0.22), head); thin = 0.4; rime_ = 0.0; shine = own * inside * mix(0.30, 0.85, head); }
      else if (vPart.x < 4.5) { own = mix(vec3(0.42, 0.56, 0.20), vec3(0.72, 0.80, 0.36), u); rime_ = 0.0; gloss = 0.6; shine = vec3(0.80, 0.85, 0.35) * inside * 0.30; }
      else { own = vec3(0.86, 0.80, 0.50); rime_ = 0.0; shine = own * inside * 0.5; }`},
  // A thistle of silver: a blue cone of small spikes, set by the golden angle, over a collar of long leaves with barbs
  thistle: {
    sheets: (fine) => [...range(5, (number) => ({kind: 1, number, own: chanceOf(number), rows: 40, cols: 4})), ...range(CONES, (cone) => [{kind: 0, number: cone * 128, own: chanceOf(cone), rows: 12, cols: 7}, {kind: 4, number: cone * 128, own: 0, rows: 10, cols: 12},
      ...range(fine ? FLORETS : FLORETS / 2, (floret) => ({kind: 2, number: cone * 128 + floret * (fine ? 1 : 2), own: chanceOf(floret), rows: 3, cols: 2})), ...range(BRACTS, (bract) => ({kind: 3, number: cone * 128 + bract, own: chanceOf(bract * 3 + cone), rows: fine ? 42 : 21, cols: 4}))])],
    place: `
      vec3 outOf(float cone) { float turn = cone * 2.0944 + aOwn.z * 6.0; return cone < 0.5 ? vec3(0.0) : vec3(cos(turn), 0.0, sin(turn)); }
      vec3 stemAt(float cone, float s) { float sway = 0.012 * sin(time * 0.55 + aOwn.z * 30.0) * s * s; if (cone < 0.5) return vec3(0.03 * sin(s * 3.0 + aOwn.z * 9.0) + sway, 0.82 * s * grown, sway); vec2 at = arc(0.95, -0.80, s) * (0.34 + 0.05 * cone) * grown; return vec3(0.02, 0.36 * grown, 0.0) + outOf(cone) * at.y + vec3(sway, at.x, 0.0); }
      // a leaf with barbs that point to its tip
      float barbed(float u, float v, float many) { float saw = fract(u * many); return leafWidth(u, 0.30, 0.75) * (0.62 + 1.55 * saw * saw * saw * pow(abs(v), 4.0) * smoothstep(0.04, 0.16, u)); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 0.5 && kind < 1.5) { float turn = number * 2.399 + aOwn.z * 7.0, s = number / 5.0; vec3 d = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-d.z, 0.0, d.x); vec2 at = arc(0.75, 0.55 + 0.5 * own, u) * (0.36 - 0.10 * s) * grown; float wide = 0.16 * barbed(u, v, 7.0) * grown; return vec3(0.0, 0.30 * s * grown, 0.0) + d * at.y + vec3(0.0, at.x + 0.5 * abs(v) * wide, 0.0) + side * v * wide; }
        float cone = floor(number / 128.0 + 0.01), one = number - cone * 128.0; if (kind < 0.5) return stemAt(cone, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.013, 0.009, u);
        float ripe = clamp(open_ * 1.5 - cone * 0.15, 0.0, 1.0), big = (cone < 0.5 ? 0.175 : 0.125) * mix(0.35, 1.0, ripe) * smoothstep(0.3, 0.8, grown); vec3 axis = normalize(vec3(0.0, 1.0, 0.0) + outOf(cone) * 0.40 + vec3(0.0, 0.0, 0.22)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first), foot = stemAt(cone, 1.0);
        if (kind > 3.5) { float polar = u * 3.14159; return foot + (axis * (0.40 - 0.40 * cos(polar)) + (first * cos(a) + second * sin(a)) * 0.265 * sin(polar)) * big; }
        if (kind < 2.5) {
          float t = (one + 0.5) / ${FLORETS.toFixed(1)}, up_ = 1.0 - 1.72 * t, round_ = sqrt(max(1.0 - up_ * up_, 0.0)), angle = one * 2.39996; vec3 way = first * cos(angle) + second * sin(angle), out_ = normalize(axis * up_ * 0.75 + way * round_), side = cross(axis, way), at = axis * (0.40 + 0.40 * up_) + way * 0.265 * round_;
          float long_ = 0.19 + 0.06 * own; return foot + (at + (out_ + axis * 0.45 * u) * u * long_ + side * v * 0.066 * (1.0 - u * u * 0.95) + out_ * 0.025 * (1.0 - v * v)) * big;
        }
        u = 1.0 - pow(1.0 - u, 1.25); float angle = one / ${BRACTS.toFixed(1)} * 6.28318 + own * 0.25; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way); float lean = mix(0.10, 1.30 + 0.20 * (own - 0.5), ripe), bend = mix(0.0, -0.55, ripe); vec2 at = arc(lean, bend, u) * (1.45 + 0.45 * own); float wide = 0.36 * barbed(u, v, 8.0), t = lean + bend * u;
        return foot + (axis * at.x + way * (at.y + 0.06) + side * v * wide + (axis * sin(t) - way * cos(t)) * (abs(v) * wide * 0.45)) * big;
      }`,
    paint: `
      float ridge = smoothstep(0.16, 0.02, abs(v));
      if (vPart.x < 0.5) own = mix(vec3(0.24, 0.34, 0.40), mix(tone, vec3(0.5, 0.6, 0.8), 0.5), u);
      else if (vPart.x < 1.5) { own = mix(vec3(0.16, 0.26, 0.30), vec3(0.40, 0.52, 0.58), 0.4 * own_ + 0.4 * u) * (1.0 + 0.7 * ridge); thin = 0.2; rime_ = 0.9; }
      else if (vPart.x < 2.5) { own = mix(tone0 * 0.55, mix(tone0, vec3(0.86, 0.92, 1.0), 0.70), smoothstep(0.1, 1.0, u)) * (0.80 + 0.35 * ridge); thin = 0.3; rime_ = 0.15; shine = mix(tone0, vec3(1.0, 0.70, 0.36), 0.75 * (1.0 - u)) * inside * (0.50 - 0.40 * u); }
      else if (vPart.x < 3.5) { float tooth = smoothstep(0.75, 1.0, abs(v)); own = mix(mix(tone, vec3(0.50, 0.74, 1.0), 0.25), vec3(0.94, 0.98, 1.0), clamp(0.45 * ridge + 0.75 * tooth + 0.15 * u, 0.0, 1.0)); thin = 0.55; gloss = 0.7; rime_ = 0.30; shine = mix(tone, vec3(1.0, 0.76, 0.46), 0.6) * inside * 0.45 * exp(-u * 4.5) + mix(tone0, tone, u) * inside * 0.30 * (1.0 - 0.6 * tooth); }
      else { own = tone0 * 0.5; rime_ = 0.0; shine = vec3(1.0, 0.62, 0.26) * inside * 0.95; }`},
  // Three flowers of the witch hazel on one bud: each has four long ribbons, rolled up like a watch spring until it opens. `spotList` places one on each knot of a twig
  hazel: {
    sheets: (fine) => range(3, (flower) => [{kind: 1, number: flower * 4, own: chanceOf(flower), rows: 5, cols: 7}, ...range(4, (ribbon) => ({kind: 0, number: flower * 4 + ribbon, own: chanceOf(flower * 4 + ribbon + 1), rows: fine ? 22 : 11, cols: 2}))]),
    place: `
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, flower = floor(number / 4.0 + 0.01), ribbon = number - flower * 4.0, q = aOwn.z * 40.0 + flower * 2.0944;
        vec3 axis = normalize(vec3(cos(q) * 0.9, 0.55 + 0.5 * fract(aOwn.z * 17.0), sin(q) * 0.9)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0) + axis.yzx * 0.1)), second = cross(axis, first);
        if (kind > 0.5) return (axis * u * 0.20 + (first * cos(a) + second * sin(a)) * 0.085 * sqrt(max(1.0 - pow(u - 0.35, 2.0) * 2.2, 0.0)) * smoothstep(0.0, 0.15, u + 0.05)) * grown;
        float ripe = clamp(open_ * 1.6 - fract(own + aOwn.z * 7.0) * 0.6, 0.0, 1.0), angle = ribbon * 1.5708 + aOwn.z * 9.0 + 0.5 * (own - 0.5), lean = mix(0.15, 0.75 + 0.55 * own, ripe), bend = mix(11.0, 0.9 * sin(own * 40.0) + 0.4, sqrt(ripe)); vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        vec2 at = arc(lean, bend, u) * mix(0.8, 1.05, own); float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t); float crinkle = 0.034 * sin(u * 23.0 + own * 30.0) * smoothstep(0.05, 0.25, u) * ripe, drift = 0.060 * sin(u * 8.0 + own * 17.0) * u * ripe, wide = 0.052 * (1.0 - 0.25 * u) * smoothstep(1.02, 0.94, u) * smoothstep(-0.05, 0.12, u);
        return (axis * (at.x + 0.14) + way * at.y + side * (v * wide + drift) + inner * (crinkle + 0.02 * sin(time * 1.1 + number + aOwn.z * 50.0) * u * u)) * grown;
      }`,
    paint: `
      if (vPart.x > 0.5) { own = mix(vec3(0.20, 0.09, 0.07), vec3(0.46, 0.16, 0.10), u); rime_ = 0.35; shine = vec3(1.0, 0.55, 0.20) * inside * 0.25 * u; }
      else { own = mix(mix(tone0, tone1, vTone), mix(tone, vec3(1.0, 0.88, 0.46), 0.6), smoothstep(0.0, 0.7, u)) * (1.0 - 0.18 * smoothstep(0.3, 0.0, abs(v))); thin = 0.85; gloss = 0.15; rime_ = 0.20; shine = own * mix(vec3(1.0), vec3(1.0, 0.72, 0.40), 0.5) * inside * (0.62 - 0.25 * u); }`},
};

// The light of the winter: blue from above, gold from the hearts, and hoarfrost that lies on what looks up. `rime_` says how much of it a part carries
const WINTER = {code: `${NOISE} ${AIR}`, order: -1, hide: "if (flip < 0.0 && vWorld.y > 0.0) discard; float rime_ = 0.5;", colour: `
  vec3 up_ = n * vec3(1.0, flip, 1.0); float grain = noise2(vec2(u * 46.0, v * 21.0 + vNumber * 3.7)), sugar = smoothstep(0.55, 0.95, 0.62 * grain + 0.34 * max(up_.y, 0.0) + 0.20 * abs(v)) * rime_; own = mix(own, vec3(0.86, 0.93, 1.0), sugar * 0.85) * (1.0 - 0.38 * sun) * mix(1.0, 0.46, smoothstep(0.12, 0.42, skyLow.g)); shine *= mix(1.0, 0.45, smoothstep(0.12, 0.42, skyLow.g));          // under a white sky pale petals would burn out
  vec3 colour = lightIt(own * 1.15, up_, vWorld) + lightIt(own, -up_, vWorld) * thin * 0.65 + own * (skyLow * 0.26 + mistColour * 0.06) + shine * glow; float edge = pow(1.0 - max(dot(n, view), 0.0), 2.6);
  colour += airAt(reflect(-view, n), 0.0) * gloss * (0.06 + 0.55 * edge) + mix(skyLow, warmColour, 0.30) * gloss * pow(max(dot(n, normalize(view + vec3(0.25, flip, 0.35))), 0.0), 48.0) * 0.8;
  colour += (skyLow * 1.6 + warmColour * glow * 0.4) * step(0.93, noise2(vec2(u * 90.0, v * 47.0 + vNumber))) * sugar * near_ * pow(0.5 + 0.5 * sin(time * 0.9 + grain * 70.0 + dot(cameraPosition.xz, vec2(1.7, 1.1))), 6.0);
  // fresh snow lies round every foot that stands on the ground (\`stands_\`)
  float piled = stands_ * smoothstep(0.46, 0.08, vFoot + 0.22 * (noise2(vWorld.xz * 6.0) - 0.5) + 0.10 * (grain - 0.5)); colour = mix(colour, lightIt(vec3(0.88, 0.93, 1.0), normalize(vec3(0.35 * up_.x, 1.0, 0.35 * up_.z)), vWorld) + vec3(0.10, 0.20, 0.34) * skyLow * 0.8, piled); velvet *= 1.0 - piled;`};

// `kind`: snowdrop, winterrose, thistle or hazel. What `spotList` holds and what comes back stands at buildPlants
export const buildWinterPlants = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {...more, world: {...WINTER, hide: `${WINTER.hide} const float stands_ = ${kind === "hazel" ? "0.0" : "1.0"};`}});
