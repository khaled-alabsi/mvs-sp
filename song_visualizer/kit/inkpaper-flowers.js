// The flowers of Ink River, drawn in ink on paper: a chrysanthemum of two hundred narrow petals that curl over each other, a peony like a bowl of torn silk, a narcissus of six
// petals behind a small cup, and the round blossom of the plum tree. `paint` says how much ink lies at a point (`own.r`); a line runs along every edge as a brush would set it.
import {AIR, NOISE} from "./inkpaper-land.js";
import {buildPlants} from "./plant-sheets.js";

const chanceOf = (number) => (number * 0.618) % 1;
const HEADS = [[150, 34], [62, 16], [40, 12]], CUPS = 3, SILK = [9, 15, 22];
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();

// A line along the edge of a sheet, thick and thin as the hand presses, and a dry one down its middle
const BRUSH = "float edge_ = smoothstep(0.98 - 0.26 * (0.35 + 0.65 * noise2(vec2(u * 3.0 + own_ * 9.0, own_ * 31.0))), 0.99, max(abs(v), smoothstep(0.80, 1.0, u) * 0.99));";

const KIND_DICT = {
  // One large head and two smaller ones. The petals stand in the order of a seed head: the inner ones bend over the middle, the outer ones hang and turn their tips up again
  chrysanthemum: {
    sheets: (fine) => [{kind: 0, rows: 14, cols: 6}, ...rangeOf(9, (number) => [{kind: 1, number, own: chanceOf(number + 2), rows: 16, cols: 10}]),
      ...HEADS.flatMap(([most, few], head) => [{kind: 3, number: head * 1000, rows: 6, cols: 6}, ...rangeOf(fine ? most : Math.round(most * 0.45) + few, (petal) => [{kind: 2, number: head * 1000 + petal, own: chanceOf(petal * 3 + head), rows: fine ? 14 : 8, cols: 4}])])],
    place: `
      vec3 stemAt(float s) { float sway = 0.018 * sin(time * 0.6 + aOwn.z * 30.0) * s * s; return vec3(0.07 * sin(s * 2.6 + aOwn.z * 9.0) * s + sway, s * 0.78 * grown, 0.05 * sin(s * 2.0 + aOwn.z * 20.0) * s + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.014, 0.009, u);
        if (kind < 1.5) {
          // leaves with five round lobes
          float s = 0.10 + 0.70 * number / 8.0, ripe = smoothstep(s, s + 0.2, grown * 1.15), turn = number * 2.399 + aOwn.z * 9.0, big = (0.21 - 0.09 * s) * (0.8 + 0.4 * own) * ripe; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x);
          float lobe = 0.60 + 0.40 * pow(abs(sin(u * 9.0 + 0.5)), 0.7), wide = 0.44 * leafWidth(u, 0.55, 0.42) * 1.5 * lobe, nod = 0.25 + 0.5 * own; vec2 at = arc(1.05 - nod * 0.4, 0.95, u);
          return stemAt(s) + (out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * wide + vec3(0.0, 1.0, 0.0) * (0.16 * abs(v) * wide + 0.03 * sin(v * 7.0 + u * 8.0) * u)) * big;
        }
        float head = floor(number / 1000.0 + 0.001), petal = number - head * 1000.0, count = head < 0.5 ? 150.0 : head < 1.5 ? 62.0 : 40.0, side_ = head < 0.5 ? 0.0 : head < 1.5 ? 1.0 : -1.0, s = head < 0.5 ? 1.0 : head < 1.5 ? 0.66 : 0.50;
        float ripe = clamp(open_ * 1.45 - head * 0.25, 0.0, 1.0), big = (head < 0.5 ? 0.230 : head < 1.5 ? 0.145 : 0.105) * mix(0.45, 1.0, ripe) * smoothstep(s - 0.1, s + 0.1, grown * 1.12);
        vec3 hook = stemAt(s), foot = hook + vec3(side_ * 0.20, 0.13, 0.06) * abs(side_) * grown; if (kind > 2.5) { vec3 at = mix(hook, foot, u); at.x += side_ * 0.04 * sin(u * 3.14159); return at + vec3(cos(a), 0.0, sin(a)) * mix(0.007, 0.030 * step(0.5, big * 9.0) + 0.012, smoothstep(0.75, 1.0, u)); }
        vec3 axis = normalize(vec3(side_ * 0.35 + 0.05 * sin(time * 0.7 + head), 0.80, 0.62)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first);
        float rank = sqrt((petal + 0.5) / count), angle = petal * 2.39996 + own * 0.35; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        // shut, all of them lie together as a ball; open, each rank leans out further than the one inside it
        u = 1.0 - pow(1.0 - u, 1.7); float out_ = smoothstep(0.25, 1.0, rank), lean = mix(0.75 * rank, mix(0.22, 1.62, rank * rank) + 0.18 * (own - 0.5), ripe), bend = mix(-1.5 * rank - 0.3, mix(-1.9, 0.75, out_) + 0.5 * (own - 0.5), ripe), long_ = mix(0.42, 1.02, pow(rank, 0.8)) * (0.86 + 0.26 * own);
        vec2 at = arc(lean, bend, u); float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t);
        // the tip rolls in, most of all on the outer ones
        float roll = smoothstep(0.55, 1.0, u) * ripe * (0.12 + 0.22 * out_ * own), wide = mix(0.058, 0.078, out_) * leafWidth(u, 0.28, 0.42) * 1.60, twist = (own - 0.5) * 1.1 * u * out_ * ripe;
        return foot + (axis * (at.x * long_ + 0.06 * (1.0 - rank)) + way * (at.y * long_ + 0.13 * rank) + (side * cos(twist) + inner * sin(twist)) * v * wide + inner * (roll + 0.75 * v * v * wide)) * big;
      }`,
    paint: `
      ${BRUSH}
      if (vPart.x < 0.5) own = vec3(0.55 + 0.35 * noise2(vec2(u * 30.0, v * 2.0)));
      else if (vPart.x < 1.5) { float vein = smoothstep(0.09, 0.0, abs(v)) + 0.8 * smoothstep(0.14, 0.02, abs(fract(u * 4.5 - abs(v) * 1.2) - 0.5)); own = vec3(mix(0.30, 0.72, own_) * (0.70 + 0.45 * noise2(vec2(u * 5.0 + own_ * 9.0, v * 3.0))) + 0.40 * vein * near_); }
      else if (vPart.x < 2.5) { float rib = smoothstep(0.30, 0.02, abs(v)) * smoothstep(0.95, 0.2, u) * 0.10 + smoothstep(0.12, 0.0, abs(abs(v) - 0.5)) * 0.10 * near_; own = vec3(0.02 + 0.58 * edge_ * (0.55 + 0.45 * near_) + rib + 0.55 * smoothstep(0.40, 0.0, u) + 0.10 * vTone * (1.0 - u)); shine = inside * smoothstep(0.35, 1.0, u); }
      else own = vec3(0.62);
      thin = vPart.x < 1.5 ? -0.9 : 0.45 + 0.75 * smoothstep(0.1, 0.9, u);`},
  // Broad petals in three ranks. Each edge is torn on its own, the inner ones are crumpled like silk
  peony: {
    sheets: (fine) => [{kind: 0, rows: 14, cols: 6}, ...rangeOf(15, (number) => [{kind: 1, number, own: chanceOf(number + 5), rows: 12, cols: 8}]), ...rangeOf(6, (number) => [{kind: 3, number, own: chanceOf(number), rows: 8, cols: 6}]), ...rangeOf(5, (number) => [{kind: 4, number, rows: 6, cols: 5}]),
      ...rangeOf(SILK[0] + SILK[1] + SILK[2], (number) => [{kind: 2, number, own: chanceOf(number * 2 + 1), rows: fine ? 20 : 9, cols: fine ? 26 : 10}])],
    place: `
      vec3 stemAt(float s) { float sway = 0.014 * sin(time * 0.5 + aOwn.z * 30.0) * s * s; return vec3(0.09 * sin(s * 2.2 + aOwn.z * 9.0) * s + sway, s * 0.62 * grown, 0.05 * sin(s * 2.0 + aOwn.z * 20.0) * s + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.016, 0.012, u);
        if (kind < 1.5) {
          // five leaf stalks, three pointed leaves on each
          float stalk = floor(number / 3.0 + 0.01), one = number - stalk * 3.0 - 1.0, s = 0.14 + 0.17 * stalk, ripe = smoothstep(s, s + 0.22, grown * 1.2), turn = stalk * 2.399 + aOwn.z * 9.0; vec3 out_ = vec3(cos(turn), 0.28, sin(turn)), knot = stemAt(s) + out_ * 0.17 * ripe;
          float way_ = turn + one * 0.85; vec3 way = vec3(cos(way_), 0.0, sin(way_)), side = vec3(-way.z, 0.0, way.x); vec2 at = arc(1.15 + 0.2 * own, 0.85, u); float wide = 0.30 * leafWidth(u, 0.75, 0.75) * 2.3, big = (0.27 - 0.03 * abs(one)) * (0.85 + 0.3 * own) * ripe;
          return knot + (way * at.y + vec3(0.0, at.x, 0.0) + side * v * wide + vec3(0.0, 0.22 * abs(v) * wide, 0.0)) * big;
        }
        if (kind > 3.5) { float s = 0.14 + 0.17 * number, ripe = smoothstep(s, s + 0.22, grown * 1.2), turn = number * 2.399 + aOwn.z * 9.0; return stemAt(s) + vec3(cos(turn), 0.28 + 0.25 * u * (1.0 - u), sin(turn)) * 0.17 * ripe * u + (vec3(-sin(turn), 0.0, cos(turn)) * cos(a) + vec3(0.0, 1.0, 0.0) * sin(a)) * 0.006; }
        float ripe = open_, big = 0.215 * mix(0.55, 1.0, ripe) * smoothstep(0.85, 1.0, grown); vec3 foot = stemAt(1.0), axis = normalize(vec3(0.12 * sin(aOwn.z * 50.0), 0.72, 0.70)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first);
        if (kind > 2.5) { float angle = number * 1.0472; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way); vec2 at = arc(1.2, -0.8 + 0.9 * ripe, u) * 0.55; return foot + (axis * (at.x - 0.05) + way * at.y + side * v * 0.17 * leafWidth(u, 0.4, 0.5) * 1.7) * big; }
        u = 1.0 - pow(1.0 - u, 1.7);
        float ring = number < 8.5 ? 0.0 : number < 23.5 ? 1.0 : 2.0, one = ring < 0.5 ? number : ring < 1.5 ? number - 9.0 : number - 24.0, count = ring < 0.5 ? 9.0 : ring < 1.5 ? 15.0 : 22.0, angle = one * (ring < 0.5 ? 0.698 : 2.39996) + ring * 0.9 + 0.3 * own;
        vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        float come = clamp(ripe * 1.5 - ring * 0.25, 0.0, 1.0), inner_ = ring * 0.5, deep = one / count, lean = mix(0.62 - 0.3 * inner_, mix(1.50, 0.35 + 0.65 * deep, inner_) - 0.12 * own, come), bend = mix(-1.35, mix(-0.95, -0.75 + 0.7 * own, inner_), come), long_ = mix(1.12, 0.62, inner_) * (0.88 + 0.24 * own);
        // the torn edge: every place of it ends at a height of its own
        float torn = 0.045 * sin(v * 4.0 + own * 31.0) + 0.030 * sin(v * 11.0 + own * 17.0) + 0.018 * sin(v * 23.0 + own * 11.0) - 0.30 * pow(abs(v), 3.5); long_ *= 1.0 + torn * smoothstep(0.45, 1.0, u) * mix(0.5, 1.0, come);
        vec2 at = arc(lean, bend, u) * long_; float t = lean + bend * u; vec3 inward = axis * sin(t) - way * cos(t); float wide = mix(0.60, 0.36, inner_) * pow(u + 0.003, 0.60) * (1.0 - 0.38 * pow(u, 5.0));          // the edge is as wide as the petal: it ends in the open
        float crumple = (0.028 + 0.040 * inner_) * smoothstep(0.25, 0.9, u) * come * (sin(v * 6.0 + own * 40.0) + 0.5 * sin(v * 13.0 + u * 5.0 + own * 13.0));
        return foot + (axis * (at.x + 0.03) + way * (at.y + 0.09 * (1.0 - 0.6 * inner_)) + side * v * wide + inward * (0.55 * v * v * wide + crumple)) * big;
      }`,
    paint: `
      ${BRUSH}
      if (vPart.x < 0.5) own = vec3(0.60 + 0.3 * noise2(vec2(u * 30.0, v * 2.0)));
      else if (vPart.x < 1.5) { float vein = smoothstep(0.07, 0.0, abs(v)) + 0.7 * smoothstep(0.12, 0.02, abs(fract(u * 5.0 - abs(v) * 1.8) - 0.5)) * smoothstep(1.0, 0.5, abs(v)); own = vec3(mix(0.35, 0.85, own_) * (0.65 + 0.5 * noise2(vec2(u * 4.0 + own_ * 9.0, v * 3.0))) + 0.35 * vein * near_); }
      else if (vPart.x < 2.5) {
        float thread = smoothstep(0.32, 0.05, abs(fract(v * 9.0 * (1.25 - 0.55 * u) + 0.25 * noise2(vec2(u * 6.0, own_ * 20.0))) - 0.5)) * near_, inner_ = step(8.5, vNumber) * 0.5 + step(23.5, vNumber) * 0.5;
        // a thin torn line, and the wash that gathers only at the foot of each petal
        float w = 1.0 - pow(1.0 - u, 1.7), rim_ = smoothstep(0.93 + 0.05 * noise2(vec2(v * 6.0, own_ * 40.0)), 1.0, max(abs(v) * smoothstep(0.1, 0.5, w), w));
        own = vec3(0.01 + 0.62 * rim_ * (0.6 + 0.4 * near_) + 0.09 * thread * (1.0 - 0.6 * u) + (0.42 + 0.30 * inner_) * exp(-w * 4.2) + 0.05 * smoothstep(0.7, 1.0, u) * noise2(vec2(v * 5.0, own_ * 30.0)) + 0.08 * vTone); shine = inside * smoothstep(0.45, 1.0, u);
      } else own = vec3(0.50 + 0.3 * edge_);
      thin = vPart.x < 1.5 ? -0.9 : 0.35 + 0.65 * noise2(vec2(v * 2.0 + own_ * 9.0, u * 3.0)) + 0.5 * exp(-u * 4.0);`},
  // Strap leaves and three stems. Six petals lie flat behind a small cup with a frilled rim
  narcissus: {
    sheets: (fine) => [...rangeOf(9, (number) => [{kind: 1, number, own: chanceOf(number + 1), rows: 16, cols: 4}]), ...rangeOf(CUPS, (stem) => [{kind: 0, number: stem * 10, own: chanceOf(stem), rows: 18, cols: 6}, {kind: 3, number: stem * 10, own: chanceOf(stem), rows: 10, cols: fine ? 96 : 36}, ...rangeOf(6, (petal) => [{kind: 2, number: stem * 10 + petal, own: chanceOf(stem * 7 + petal), rows: fine ? 16 : 9, cols: fine ? 12 : 6}]), ...rangeOf(6, (thread) => [{kind: 4, number: stem * 10 + thread, own: chanceOf(thread), rows: 4, cols: 4}])])],
    place: `
      vec3 footOf(float stem) { return vec3((stem - 1.0) * 0.05, 0.0, 0.03 * sin(stem * 4.0)); }
      vec3 stemAt(float stem, float s) { float high = (0.80 - 0.13 * stem) * grown, side_ = stem < 0.5 ? 0.10 : stem < 1.5 ? -0.20 : 0.30, sway = 0.020 * sin(time * 0.7 + stem * 2.0 + aOwn.z * 30.0) * s * s; vec3 at = footOf(stem) + vec3(side_ * s * s + sway, s * high, 0.05 * s * s); float nod = smoothstep(0.88, 1.0, s); return at + vec3(0.0, -0.030 * nod * nod, 0.055 * nod * nod) * grown; }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 0.5 && kind < 1.5) {
          float fan = (number - 4.0) / 4.0, long_ = (0.78 - 0.22 * abs(fan) + 0.10 * own) * grown; vec2 at = arc(0.12 + 0.35 * abs(fan), 0.5 + 0.9 * own * abs(fan), u) * long_; float turn = fan * 1.35 + 0.5 * (own - 0.5); vec3 out_ = vec3(sin(turn), 0.0, 0.5 * cos(turn) * (own - 0.4)), side = normalize(vec3(cos(turn), 0.0, -sin(turn)));
          return vec3(fan * 0.09, 0.0, 0.04 * (own - 0.5)) + out_ * at.y * 1.3 + vec3(0.0, at.x, 0.0) + side * v * 0.017 * leafWidth(u, 0.05, 0.30) * 1.1 + vec3(0.0, 0.0, 0.006 * v * v);
        }
        float stem = floor(number / 10.0 + 0.01), one = number - stem * 10.0; if (kind < 0.5) return stemAt(stem, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.011, 0.008, u) * (1.0 + 0.8 * smoothstep(0.93, 0.97, u) * smoothstep(1.0, 0.97, u));
        float ripe = clamp(open_ * 1.6 - stem * 0.3, 0.0, 1.0), big = 0.118 * mix(0.5, 1.0, ripe) * smoothstep(0.8, 1.0, grown); vec3 foot = stemAt(stem, 1.0), axis = normalize(vec3(stem < 0.5 ? 0.18 : stem < 1.5 ? -0.42 : 0.50, 0.10 + 0.12 * own, 1.0)), first = normalize(cross(vec3(0.0, 1.0, 0.0), axis)), second = cross(axis, first);
        if (kind < 2.5) {
          u = 1.0 - pow(1.0 - u, 1.6); float angle = one * 1.0472 + 0.26, back = mod(one, 2.0); vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way); float lean = mix(0.15, 1.42 + 0.10 * back, ripe), bend = mix(-0.2, 0.30 - 0.45 * own, ripe); vec2 at = arc(lean, bend, u) * (1.02 - 0.06 * back); float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t);
          float wide = mix(0.40, 0.34, back) * leafWidth(u, 0.42, 0.36) * 1.75; return foot + (axis * (at.x - 0.02 * back) + way * at.y + side * v * wide + inner * ((0.10 * sin(v * 3.0 + own * 9.0) + 0.05 * (1.0 - abs(v))) * u * smoothstep(1.0, 0.85, u) - 0.16 * v * v * wide)) * big;
        }
        if (kind < 3.5) { float frill = 0.035 * sin(a * 12.0 + own * 9.0) * smoothstep(0.6, 1.0, u) * ripe, far = mix(0.12, 0.33, smoothstep(0.0, 0.9, u)) * mix(0.6, 1.0, ripe) + 0.07 * smoothstep(0.75, 1.0, u) * ripe; return foot + (axis * (u * 0.36 + frill) + (first * cos(a) + second * sin(a)) * (far + frill * 0.6)) * big; }
        float angle = one * 1.0472; vec3 at = axis * mix(0.10, 0.30, u) + (first * cos(angle) + second * sin(angle)) * 0.07; return foot + (at + (first * cos(a) + second * sin(a)) * (0.012 + 0.020 * smoothstep(0.6, 0.8, u))) * big;
      }`,
    paint: `
      ${BRUSH}
      if (vPart.x < 0.5) own = vec3(0.42 + 0.25 * noise2(vec2(u * 26.0, v * 2.0)) + 0.35 * smoothstep(0.92, 0.96, u));
      else if (vPart.x < 1.5) own = vec3(mix(0.42, 0.88, own_) * (0.60 + 0.5 * noise2(vec2(v * 3.5 + own_ * 9.0, u * 2.2))) * mix(1.0, 0.62, smoothstep(0.4, 1.0, u)) + 0.20 * edge_);
      else if (vPart.x < 2.5) { float vein = smoothstep(0.30, 0.04, abs(fract(v * 3.5) - 0.5)) * near_ * smoothstep(0.95, 0.4, u); own = vec3(0.03 + 0.66 * edge_ * (0.6 + 0.4 * near_) + 0.10 * vein + 0.30 * exp(-u * 5.0) + 0.07 * vTone); shine = inside * smoothstep(0.5, 1.0, u); }
      else if (vPart.x < 3.5) { float fold = 0.5 + 0.5 * sin(v * 3.14159 * 12.0); own = vec3(0.24 + 0.20 * fold * u + 0.55 * smoothstep(0.88, 0.99, u) + (isBack ? 0.0 : 0.22 * (1.0 - u))); shine = inside; }
      else own = vec3(0.75);
      thin = vPart.x < 1.5 ? -0.9 : vPart.x < 2.5 ? 0.30 + 0.5 * exp(-u * 3.0) : 1.5;`},
  // A plum blossom on bare wood: five round petals like coins, a crown of long threads with dark heads. \`spotList\` sets each one on a bough
  plum: {
    sheets: (fine) => [{kind: 0, rows: 4, cols: 8}, ...rangeOf(5, (number) => [{kind: 1, number, own: chanceOf(number + 1), rows: fine ? 20 : 6, cols: fine ? 14 : 6}]), ...rangeOf(fine ? 14 : 7, (number) => [{kind: 2, number, own: chanceOf(number), rows: fine ? 6 : 3, cols: 1}, {kind: 3, number, own: chanceOf(number), rows: fine ? 6 : 3, cols: fine ? 8 : 4}])],
    place: `
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159; vec3 axis = normalize(vec3(0.9 * (fract(aOwn.z * 17.0) - 0.5), 0.9 * fract(aOwn.z * 31.0) - 0.25, 0.75)), first = normalize(cross(axis, vec3(0.01, 1.0, 0.0))), second = cross(axis, first);
        if (kind < 0.5) return axis * (u * 0.16) + (first * cos(a) + second * sin(a)) * 0.13 * sin(3.14159 * min(u * 0.75 + 0.1, 1.0)) * grown;
        float ripe = clamp(open_ * 1.2 - 0.2 * fract(aOwn.z * 7.0), 0.0, 1.0);
        if (kind < 1.5) {
          u = 1.0 - pow(1.0 - u, 2.0); float angle = number * 1.25664 + aOwn.z * 9.0; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way); float lean = mix(0.95, 1.30, ripe), bend = mix(-2.1, -0.55 + 0.5 * (own - 0.5), ripe); vec2 at = arc(lean, bend, u) * mix(0.62, 0.98, ripe) * mix(0.3, 1.0, grown); float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t);
          float wide = 0.52 * leafWidth(u, 0.62, 0.46) * 2.02 * mix(0.75, 1.0, ripe) * mix(0.3, 1.0, grown); return axis * (0.10 + at.x + 0.015 * mod(number, 2.0)) + way * at.y + side * v * wide + inner * (0.30 * v * v * wide + 0.03 * sin(v * 3.0 + own * 20.0) * u * smoothstep(1.0, 0.7, u));
        }
        float angle = number * 2.39996, far = 0.10 + 0.42 * own; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way), tip = axis * (0.66 - 0.22 * far) + way * far; if (kind < 2.5) return axis * 0.10 + mix(vec3(0.0), tip, u * ripe) + way * 0.06 * sin(u * 3.14159) + side * v * 0.010;
        float polar = u * 3.14159; return axis * 0.10 + tip * ripe + (axis * -cos(polar) + (first * cos(a) + second * sin(a)) * sin(polar)) * 0.034 * ripe;
      }`,
    paint: `
      if (vPart.x < 0.5) own = vec3(0.90);
      else if (vPart.x < 1.5) { float w = 1.0 - pow(1.0 - u, 2.0), rim_ = smoothstep(0.80, 0.97, max(abs(v) * smoothstep(0.05, 0.3, w), smoothstep(0.80, 1.0, w))); own = vec3(0.03 + 0.62 * rim_ * (0.55 + 0.45 * noise2(vec2(v * 4.0 + own_ * 9.0, w * 5.0))) + 0.34 * exp(-w * 4.5) + 0.08 * vTone); shine = inside * smoothstep(0.4, 1.0, w); }
      else own = vec3(vPart.x < 2.5 ? 0.60 : 0.95);
      thin = vPart.x < 1.5 ? 0.55 + 0.6 * exp(-u * 3.0) : 0.4;`},
};

// Ink on paper: a wash on the side away from the light, a darker line where a sheet turns from the eye, and gold on the edges once gold leaf falls
export const PAPER = {code: `${NOISE} ${AIR}`, order: -5, hide: "if (vWorld.y * flip < -0.03) discard;", colour: `
  vec3 up_ = n * vec3(1.0, flip, 1.0); float side_ = 0.5 + 0.5 * dot(up_, normalize(vec3(-0.45, 0.75, 0.50))), rim = pow(1.0 - abs(dot(n, view)), 4.0);
  vec3 colour = inked(own.r + 0.12 * (1.0 - side_) * (1.0 - side_) + 0.16 * rim, vec2(vWorld.x + vWorld.z * 0.7, vWorld.y + vWorld.z * 0.3) * 1.6);
  // \`thin\`: how much pigment the sheet has drunk. Above nothing it is the plant's own colour, below nothing the jade of leaves and stalks
  colour = dyed(colour, thin < 0.0 ? vec3(0.06, 0.52, 0.42) : tone, abs(thin) * (0.70 + 0.6 * noise2(vAt * vec2(2.5, 4.0) + own_ * 17.0)));
  colour = mix(colour, goldColour * (0.75 + 0.45 * side_), clamp(shine.r * gold, 0.0, 0.85));
  // the brush lifts before it reaches the wet paper: every plant runs out into mist at its foot
  colour = mix(airBase(), colour, smoothstep(0.02, 1.15, vWorld.y * flip + 0.55 * (noise2(vWorld.xz * 1.3) - 0.5)));`};

// `kind`: chrysanthemum, peony, narcissus or plum. What `spotList` holds and what comes back stands at buildPlants. `tones`: the two pigments between which its flowers lie, seen as far as `air.tint` says
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {tones: [0x000000, 0xffffff], ...more, world: PAPER});
