// The plants of Glass Butterflies: a columbine whose nodding lamps carry five long spurs, a hibiscus of five wide silk sheets round one long column of pollen, a scabious with a
// pincushion in a ring of lace, and a ginkgo tree whose leaves are fans. The leaves of the tree can come loose and fly like the panes (`setFlight`).
import * as THREE from "three";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {buildRandom} from "./song.js";
import {AIR, NOISE, THROUGH_FLOOR} from "./windowmeadow-land.js";

const TAU = Math.PI * 2, LAMPS = 4, HIBISCUS = 3, PINS = 3;
const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();

const KIND_DICT = {
  // A thin stem that forks, and on each fork a lamp that hangs: five pointed outer petals like a star, five cups inside it, each drawn out backwards into a long hooked spur
  columbine: {
    sheets: (fine) => [{kind: 0, rows: 18, cols: 6}, ...rangeOf(9, (number) => [{kind: 1, number, own: chanceOf(number + 1), rows: 12, cols: 12}]),
      ...rangeOf(LAMPS, (lamp) => [{kind: 5, number: lamp * 12, own: chanceOf(lamp), rows: 14, cols: 5}, ...rangeOf(12, (strand) => [{kind: 4, number: lamp * 12 + strand, own: chanceOf(lamp * 3 + strand), rows: 12, cols: fine ? 6 : 4}]),
        ...rangeOf(5, (petal) => [{kind: 2, number: lamp * 12 + petal, own: chanceOf(lamp * 7 + petal), rows: fine ? 24 : 8, cols: fine ? 14 : 4}, {kind: 3, number: lamp * 12 + petal, own: chanceOf(lamp * 5 + petal), rows: fine ? 40 : 14, cols: fine ? 36 : 8}])])],
    place: `
      vec3 stemAt(float s) { float sway = 0.022 * sin(time * 0.7 + aOwn.z * 30.0) * s * s; return vec3(0.06 * sin(s * 4.0 + aOwn.z * 9.0) * s + sway, s * 0.88 * grown, 0.05 * sin(s * 3.0 + aOwn.z * 20.0) * s + sway * 0.6); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.0095, 0.0045, u);
        if (kind < 1.5) {
          // leaves of three round lobes, low on the stem
          float s = 0.03 + 0.42 * number / 8.0, ripe = smoothstep(s, s + 0.2, grown * 1.1), turn = number * 2.399 + aOwn.z * 9.0, big = (0.17 - 0.12 * s) * (0.8 + 0.4 * own) * ripe; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x), foot = stemAt(s) + out_ * 0.13 * ripe * (1.0 - s) + vec3(0.0, 0.05 * ripe, 0.0);
          float angle = v * 2.1, lobe = 0.62 + 0.38 * pow(abs(cos(angle * 1.45)), 0.5) + 0.05 * cos(angle * 9.0), far = u * lobe; return foot + (out_ * cos(angle) * far + side * sin(angle) * far + vec3(0.0, 1.0, 0.0) * (0.16 * u - 0.24 * u * u + 0.035 * sin(angle * 5.0) * u)) * big;
        }
        float lamp = floor(number / 12.0 + 0.01), petal = number - lamp * 12.0, s = lamp < 0.5 ? 1.0 : 0.88 - 0.17 * lamp, round_ = lamp * 2.4 + aOwn.z * 6.28, ripe = clamp(open_ * 1.6 - lamp * 0.2, 0.0, 1.0), big = mix(0.055, 0.108, ripe) * smoothstep(s - 0.1, s + 0.05, grown * 1.12) * (1.0 - 0.07 * lamp);
        // the fork leaves the stem, arches over and lets the lamp hang a little towards the eye
        vec3 aside = normalize(vec3(cos(round_), 0.0, 0.55 * sin(round_) + 0.45)), hook = stemAt(s), top = hook + aside * (0.10 + 0.05 * lamp) + vec3(0.0, 0.10, 0.0); float swing = 0.12 * sin(time * 1.1 + lamp * 2.0 + aOwn.z * 20.0);
        vec3 axis = normalize(vec3(aside.x * 0.35 + swing, -1.0 + 0.55 * ripe * (1.0 - 0.3 * lamp), 0.62)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0) + vec3(0.01))), second = cross(axis, first), foot = top - axis * 0.012;
        if (kind > 4.5) { float t = u; vec3 at = mix(mix(hook, hook + vec3(0.0, 0.11, 0.0) + aside * 0.03, t), mix(hook + vec3(0.0, 0.11, 0.0) + aside * 0.03, foot, t), t); return at + (first * cos(a) + second * sin(a)) * 0.0042 * grown; }
        if (kind > 3.5) {
          // the bundle of golden threads that hangs out of it
          float way = petal * 2.4, far = 0.24 * sqrt((petal + 0.5) / 12.0), knob = smoothstep(0.76, 0.84, u) * (1.0 - smoothstep(0.93, 1.0, u)); vec3 out_ = first * cos(way) + second * sin(way); return foot + (axis * (0.2 + u * (1.00 + 0.38 * own)) + out_ * far * (0.4 + u * u * 1.3) + (first * cos(a) + second * sin(a)) * (0.010 * (1.0 - smoothstep(0.96, 1.0, u)) + 0.036 * knob)) * big * ripe;
        }
        float angle = petal / 5.0 * 6.283 + (kind < 2.5 ? 0.628 : 0.0); vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        if (kind < 2.5) {
          u = 1.0 - pow(1.0 - u, 1.4); float lean = mix(0.12, 1.30 + 0.12 * own, ripe), bend = mix(-0.2, 0.42 * (own - 0.3), ripe); vec2 at = arc(lean, bend, u) * 1.55; float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t);
          float wide = 0.60 * leafWidth(u, 0.50, 0.85) * 1.55; return foot + (axis * (at.x - 0.30 * u) + way * (at.y + 0.10) + side * v * wide + inner * (0.40 * v * v * wide + 0.05 * sin(u * 9.0 + own * 9.0) * u - 0.05 * exp(-v * v * 20.0) * (1.0 - u))) * big;
        }
        // a cup that narrows into the spur: u from the mouth back to the hooked tip
        float mouth = 1.0 - smoothstep(0.0, 0.42, u), back_ = smoothstep(0.22, 1.0, u), wide = mix(0.030, 0.40, pow(mouth, 0.8)) * mix(0.6, 1.0, ripe) + 0.035 * smoothstep(0.95, 1.0, u); vec3 line = axis * (0.80 * (1.0 - smoothstep(0.0, 0.34, u)) - 1.85 * back_) + way * (0.42 * mouth + 0.30 + 0.34 * back_ * (0.6 + 0.4 * own) - 0.42 * pow(back_, 4.0));
        float lip = u < 0.10 ? 0.16 * (1.0 - u / 0.10) * cos(a) : 0.0; return foot + (line + (way * cos(a) + side * sin(a)) * wide + axis * lip) * big;
      }`,
    paint: `
      if (vPart.x < 0.5 || vPart.x > 4.5) own = mix(vec3(0.17, 0.27, 0.12), vec3(0.34, 0.24, 0.22), vPart.x > 4.5 ? 0.6 : u * 0.7);
      else if (vPart.x < 1.5) { float vein = smoothstep(0.14, 0.03, abs(fract(v * 4.5 + 0.5) - 0.5)); own = mix(vec3(0.13, 0.28, 0.17), vec3(0.27, 0.42, 0.28), own_) * (1.0 + 0.22 * vein * near_) * (isBack ? 1.25 : 1.0); thin = 0.5; gloss = 0.1; }
      else if (vPart.x < 2.5) { float vein = smoothstep(0.30, 0.05, abs(fract(v * 5.0) - 0.5)); own = mix(tone, tone * 0.62 + vec3(0.03, 0.02, 0.10), 0.45 * vein * near_ + 0.30 * smoothstep(0.5, 0.0, u)); own = mix(own, vec3(0.62, 0.72, 0.38), 0.55 * smoothstep(0.86, 1.0, u)); thin = 0.75; }
      else if (vPart.x < 3.5) { float rib = 0.5 + 0.5 * sin(v * 34.0); own = mix(vec3(0.70, 0.67, 0.58) * (0.90 + 0.10 * rib * near_), tone, smoothstep(0.06, 0.40, u + 0.05 * sin(v * 20.0))); own = mix(own, tone * 0.72, smoothstep(0.6, 1.0, u) * 0.6); own *= isBack ? 0.70 : 1.0; thin = 0.45; }
      else { own = mix(vec3(0.86, 0.84, 0.52), vec3(0.98, 0.72, 0.14), smoothstep(0.82, 0.90, u)); thin = 0.3; }`},
  // A shrub's twig with broad leaves. The bud is rolled up like an umbrella; five sheets unroll from it, each over the next, round a column with a cloud of pollen and five red dots
  hibiscus: {
    sheets: (fine) => [{kind: 0, rows: 16, cols: 7}, ...rangeOf(13, (number) => [{kind: 1, number, own: chanceOf(number + 2), rows: 14, cols: 8}]),
      ...rangeOf(HIBISCUS, (bloom) => [{kind: 5, number: bloom * 80, own: chanceOf(bloom), rows: 8, cols: 6}, {kind: 3, number: bloom * 80, own: chanceOf(bloom), rows: 12, cols: 7}, ...rangeOf(5, (petal) => [{kind: 2, number: bloom * 80 + petal, own: chanceOf(bloom * 7 + petal), rows: fine ? 26 : 12, cols: fine ? 22 : 10}, {kind: 6, number: bloom * 80 + petal, own: 0.3, rows: 4, cols: 5}]),
        ...rangeOf(fine ? 56 : 26, (pin) => [{kind: 4, number: bloom * 80 + pin, own: chanceOf(pin * 3 + bloom), rows: fine ? 5 : 3, cols: fine ? 7 : 4}])])],
    place: `
      vec3 stemAt(float s) { float sway = 0.014 * sin(time * 0.5 + aOwn.z * 30.0) * s * s; return vec3(0.10 * sin(s * 2.4 + aOwn.z * 9.0) * s + sway, s * 0.80 * grown, 0.06 * sin(s * 2.0 + aOwn.z * 20.0) * s + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.018, 0.009, u);
        if (kind < 1.5) {
          // broad leaves with a toothed edge
          float s = 0.06 + 0.88 * number / 12.0, ripe = smoothstep(s, s + 0.18, grown * 1.15), turn = number * 2.399 + aOwn.z * 9.0, big = (0.25 - 0.09 * s) * (0.8 + 0.4 * own) * ripe; vec3 out_ = normalize(vec3(cos(turn), 0.0, sin(turn) * 0.8 - 0.25)), side = vec3(-out_.z, 0.0, out_.x);
          float tooth = 1.0 + 0.10 * (fract(u * 9.0) - 0.5) * smoothstep(0.5, 1.0, abs(v)), wide = 0.78 * leafWidth(u, 0.45, 0.72) * tooth, nod = 0.3 + 0.5 * own + 0.04 * sin(time * 0.8 + number); vec2 at = arc(1.15 - nod * 0.3, 0.9, u); return stemAt(s) + out_ * 0.03 + (out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * wide + vec3(0.0, 1.0, 0.0) * (0.22 * abs(v) * wide + 0.02 * sin(v * 5.0 + u * 14.0))) * big;
        }
        float bloom = floor(number / 80.0 + 0.001), petal = number - bloom * 80.0, side_ = bloom < 0.5 ? 0.0 : bloom < 1.5 ? 1.0 : -1.0, s = bloom < 0.5 ? 1.0 : bloom < 1.5 ? 0.74 : 0.52, ripe = clamp(open_ * 1.6 - bloom * 0.3, 0.0, 1.0), big = mix(0.085, 0.235 - 0.02 * bloom, ripe) * smoothstep(s - 0.08, s + 0.06, grown * 1.12);
        vec3 hook = stemAt(s), foot = hook + vec3(side_ * 0.17, 0.10, 0.10) * grown, axis = normalize(vec3(side_ * 0.40 + 0.03 * sin(time * 0.6 + bloom), 0.42, 1.0)), first = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), second = cross(axis, first);
        if (kind > 4.5 && kind < 5.5) { vec3 at = mix(hook, foot, u); at.y += 0.02 * sin(u * 3.14159); return at + (first * cos(a) + second * sin(a)) * mix(0.007, 0.012, u); }
        if (kind > 5.5) { float angle = petal / 5.0 * 6.283 + 0.6; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way); vec2 at = arc(0.75, -0.7, u) * 0.34; return foot + (axis * (at.x * 0.7 - 0.26) + way * at.y + side * v * 0.13 * leafWidth(u, 0.2, 0.7) * 1.5) * big; }
        float reach = 1.10 * mix(0.35, 1.0, ripe), droop = 0.10;
        if (kind > 2.5 && kind < 3.5) return foot + (axis * u * reach + second * droop * u * u * -1.0 + (first * cos(a) + second * sin(a)) * mix(0.040, 0.022, u)) * big;
        if (kind > 3.5) {
          // the pollen stands off the column on fine hairs, and the last five are the larger red dots at its tip
          float count = 56.0, isTip = step(4.5, 5.0 - petal * 0.0) * step(petal, 4.5), t = isTip > 0.5 ? 1.0 : 0.42 + 0.54 * petal / count, way = petal * 2.39996, polar = u * 3.14159, far = isTip > 0.5 ? 0.10 : 0.105 + 0.03 * own, ball = isTip > 0.5 ? 0.026 : 0.0165; if (isTip > 0.5) way = petal * 1.2566;
          vec3 out_ = first * cos(way) + second * sin(way), here = axis * (t * reach + (isTip > 0.5 ? 0.07 : 0.02)) - second * droop * t * t + out_ * far * ripe; return foot + (here + (axis * cos(polar) + (first * cos(a) + second * sin(a)) * sin(polar)) * ball) * big * step(0.02, ripe);
        }
        // the sheets: broad at the top, in folds near the foot, wound round the column as a bud
        u = 1.0 - pow(1.0 - u, 1.5); float wind = (1.0 - ripe) * (0.6 + 2.6 * u), angle = petal / 5.0 * 6.283 + wind + 0.16 * ripe; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        float lean = mix(0.10, 0.72 + 0.10 * own, ripe), bend = mix(0.0, 1.05 + 0.25 * own, ripe); vec2 at = arc(lean, bend, u) * 1.12; float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t);
        float wide = mix(0.20, 0.56, ripe) * (0.30 + 0.70 * smoothstep(0.0, 0.66, u)) * pow(max(1.0 - pow(u, 6.0), 0.0), 0.5), edge = smoothstep(0.35, 1.0, max(abs(v), u)), ruffle = (0.045 * sin(v * 8.0 + u * 10.0 + own * 20.0) + 0.028 * sin(v * 17.0 - u * 8.0 + own * 9.0)) * edge * ripe;
        return foot + (axis * at.x + way * (at.y + 0.03) + side * v * wide + inner * (0.12 * v * v * wide - 0.30 * v * ripe * wide + ruffle)) * big;      // each sheet lies with one side over the next and with the other under the last
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.24, 0.21, 0.16), vec3(0.22, 0.30, 0.13), u);
      else if (vPart.x < 1.5) { float vein = smoothstep(0.08, 0.0, abs(v)) + 0.7 * smoothstep(0.14, 0.02, abs(fract(u * 6.0 - abs(v) * 1.7) - 0.5)); own = mix(vec3(0.045, 0.15, 0.055), vec3(0.11, 0.27, 0.09), own_) * (1.0 + 0.55 * vein * near_) * (isBack ? 1.4 : 1.0); thin = 0.50; gloss = 0.55; }
      else if (vPart.x < 2.5) {
        float fork = fract(v * 8.0 * (1.1 - 0.5 * u) + 0.12 * noise2(vec2(u * 9.0, v * 7.0))), vein = smoothstep(0.26, 0.04, abs(fork - 0.5)) * smoothstep(1.0, 0.35, u); vec3 eye_ = tone * vec3(0.55, 0.12, 0.30);
        own = mix(tone, mix(tone, vec3(1.0, 0.95, 0.86), 0.45), smoothstep(0.55, 1.0, u + 0.15 * abs(v))); own *= 1.0 - 0.20 * vein * near_; own = mix(own, eye_, smoothstep(0.42, 0.10, u + 0.06 * sin(v * 14.0))); own *= 0.86; thin = 0.90;
      }
      else if (vPart.x < 3.5) { own = mix(tone * 0.8, vec3(0.98, 0.86, 0.72), smoothstep(0.1, 0.6, u)); thin = 0.4; }
      else if (vPart.x < 4.5) { float petal = mod(vNumber + 0.01, 80.0); own = petal < 5.0 ? vec3(0.78, 0.10, 0.16) : mix(vec3(0.98, 0.74, 0.16), vec3(1.0, 0.88, 0.42), own_); thin = 0.3; }
      else own = mix(vec3(0.20, 0.32, 0.12), vec3(0.30, 0.42, 0.18), u);`},
  // Bare thin stalks, and on each a cushion of small buds with pins in it, inside a ring of ruffled lace
  scabious: {
    sheets: (fine) => [...rangeOf(PINS, (head) => [{kind: 0, number: head * 200, own: chanceOf(head), rows: 16, cols: 5}, {kind: 5, number: head * 200, own: 0.5, rows: 8, cols: 14}, ...rangeOf(fine ? 26 : 16, (floret) => [{kind: 2, number: head * 200 + floret * (fine ? 1 : 26 / 16), own: chanceOf(head * 7 + floret), rows: fine ? 10 : 6, cols: fine ? 12 : 6}]),
      ...rangeOf(fine ? 70 : 34, (pin) => [{kind: 3, number: head * 200 + pin * (fine ? 1 : 2), own: chanceOf(pin + head), rows: 5, cols: 4}])]), ...rangeOf(12, (number) => [{kind: 1, number, own: chanceOf(number), rows: 18, cols: 4}])],
    place: `
      vec3 stalkAt(float head, float s) { float lean = head < 0.5 ? 0.02 : head < 1.5 ? 0.17 : -0.19, high = head < 0.5 ? 0.90 : head < 1.5 ? 0.72 : 0.60, sway = (0.030 * sin(time * 0.8 + head * 2.0 + aOwn.z * 30.0) + 0.012 * sin(time * 2.1 + head)) * s * s; return vec3(lean * s * s + 0.02 * sin(s * 6.0 + head) + sway, s * high * grown, 0.05 * sin(head * 2.0 + aOwn.z * 9.0) * s + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 0.5 && kind < 1.5) {
          // feathered leaves at the foot
          float turn = number * 2.399 + aOwn.z * 9.0, long_ = (0.26 + 0.12 * own) * grown; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.45, 1.2 + 0.4 * own, u) * long_; float comb = 0.18 + 0.82 * pow(abs(sin(u * 22.0)), 1.6); return out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * 0.060 * comb * leafWidth(u, 0.4, 0.5) * 1.3 + vec3(0.0, 0.03 * abs(v) * comb, 0.0);
        }
        float head = floor(number / 200.0 + 0.001), one = number - head * 200.0, ripe = clamp(open_ * 1.5 - head * 0.25, 0.0, 1.0), big = mix(0.055, 0.135 - 0.012 * head, ripe) * smoothstep(0.75, 1.0, grown);
        if (kind < 0.5) return stalkAt(head, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.0070, 0.0045, u);
        vec3 top = stalkAt(head, 1.0), axis = normalize(vec3((head < 0.5 ? 0.05 : head < 1.5 ? 0.35 : -0.35) + 0.04 * sin(time * 0.7 + head), 0.80, 0.62)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first);
        if (kind > 4.5) { float polar = u * 1.75; return top + (axis * cos(polar) * 0.46 + (first * cos(a) + second * sin(a)) * sin(polar) * 0.50) * big; }
        if (kind > 2.5) {
          float rank = sqrt((one + 0.5) / 70.0), way = one * 2.39996, polar = rank * 1.45; vec3 out_ = first * cos(way) + second * sin(way), dir = axis * cos(polar) + out_ * sin(polar), base = axis * cos(polar) * 0.42 + out_ * sin(polar) * 0.46; vec3 p1 = normalize(cross(dir, vec3(0.31, 0.5, 0.2))), p2 = cross(dir, p1);
          float long_ = (0.16 + 0.16 * own) * ripe, thick = u < 0.55 ? 0.006 : 0.024 * sin((u - 0.55) / 0.45 * 3.14159); return top + (base + dir * u * long_ + (p1 * cos(a) + p2 * sin(a)) * thick) * big;
        }
        // the lace: florets with three wide lobes, the inner ring shorter than the outer one
        float inner_ = mod(floor(one + 0.5), 2.0), angle = one / 26.0 * 6.283 + own * 0.12; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way); float lean = mix(0.35, 1.28 - 0.32 * inner_, ripe), bend = mix(-0.8, 0.30 - 0.4 * inner_, ripe), long_ = mix(0.92, 0.66, inner_); vec2 at = arc(lean, bend, u) * long_; float t = lean + bend * u; vec3 nn = axis * sin(t) - way * cos(t);
        float lobe = 1.0 - (0.10 * (1.0 - abs(cos(v * 4.71))) + 0.16 * pow(abs(v), 3.0)) * smoothstep(0.4, 1.0, u), wide = 0.24 * (0.15 + 0.85 * smoothstep(0.05, 0.7, u)) * mix(0.4, 1.0, ripe), frill = 0.055 * sin(v * 11.0 + own * 20.0 + u * 4.0) * smoothstep(0.35, 1.0, u); return top + (axis * (0.05 + at.x * 1.0) + way * (0.40 + at.y * lobe) + side * v * wide + nn * frill) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.20, 0.32, 0.15), vec3(0.32, 0.38, 0.22), u);
      else if (vPart.x < 1.5) { own = mix(vec3(0.12, 0.25, 0.11), vec3(0.24, 0.38, 0.18), u); thin = 0.4; }
      else if (vPart.x < 2.5) { float vein = smoothstep(0.24, 0.04, abs(fract(v * 4.5) - 0.5)) * smoothstep(1.0, 0.3, u); own = mix(tone, vec3(0.97, 0.95, 1.0), 0.18 + 0.42 * smoothstep(0.5, 1.0, u)) * (1.0 - 0.16 * vein * near_); own *= 0.90; thin = 0.85; }
      else if (vPart.x < 3.5) { own = u < 0.55 ? mix(tone, vec3(0.92), 0.6) : mix(vec3(0.99, 0.97, 0.94), tone * 0.8, 0.25 * own_); thin = 0.4; }
      else { vec2 cell = vec2(v * 9.0, u * 7.0); float bud = smoothstep(0.55, 0.15, length(fract(cell) - 0.5)); own = mix(vec3(0.34, 0.46, 0.26), mix(tone, vec3(0.90, 0.96, 0.78), 0.55), bud); thin = 0.5; }`},
  // One leaf of the ginkgo: a fan on a thin stalk, split in its middle, with ribs that run out like rays. `flight` lets the leaves go, one after the other
  leaf: {
    sheets: (fine) => [{kind: 0, rows: 3, cols: 2}, {kind: 1, own: 0.5, rows: fine ? 7 : 4, cols: fine ? 18 : 10}],
    place: `
      uniform float flight;
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, a = v * 3.14159, seed = aOwn.z, gone = max(flight - seed * 3.2, 0.0), hang = 1.0 - smoothstep(0.0, 0.8, gone), flap = sin(time * (7.0 + 3.0 * seed) + seed * 60.0) * (1.0 - hang), nod = 0.16 * sin(time * 1.6 + seed * 50.0);
        vec3 stalk = vec3(0.10 * sin(seed * 40.0), -0.55, 0.12) * grown; vec3 p;
        if (kind < 0.5) p = stalk * u + vec3(v * 0.018, 0.0, 0.0);
        else {
          float angle = v * 1.12, split = smoothstep(0.10, 0.0, abs(v)) * 0.34, edge = 1.0 - split + 0.045 * sin(v * 23.0 + seed * 30.0) + 0.02 * sin(v * 51.0), far = pow(u, 0.85) * edge * mix(0.3, 1.0, open_); vec2 fan = vec2(sin(angle), cos(angle)) * far;
          // hanging, the fan falls forward from its stalk; flying, its two halves beat like wings
          vec3 down = normalize(vec3(0.10 * sin(seed * 70.0), -0.86 + 0.3 * nod, 0.50)), up_ = normalize(cross(vec3(1.0, 0.0, 0.0), down)); p = stalk * hang + vec3(1.0, 0.0, 0.0) * fan.x * mix(1.0, cos(flap * 1.1), 1.0 - hang) + down * fan.y + up_ * (abs(fan.x) * sin(flap * 1.1) * 0.9 + 0.12 * sin(angle * 3.0 + seed * 9.0) * u - 0.16 * u * u * hang);
        }
        // away over the meadow in wide curves
        float t = gone; vec3 fly = vec3(sin(seed * 50.0) * 1.6 + 1.1, 0.75 + 0.5 * sin(seed * 31.0), 0.9 * cos(seed * 43.0) + 0.5) * t * t * 0.42 / (1.0 + 0.16 * t) + vec3(sin(t * 1.7 + seed * 40.0), 0.5 * sin(t * 2.3 + seed * 20.0), cos(t * 1.4 + seed * 60.0)) * 0.7 * min(t, 1.0); float c = cos(aOwn.x), s = sin(aOwn.x); fly.xz = mat2(c, -s, s, c) * fly.xz; return p + fly / aSpot.w;
      }`,
    paint: `
      if (vPart.x < 0.5) own = vec3(0.42, 0.44, 0.16);
      else { float rib = 0.5 + 0.5 * sin(v * 62.0); own = mix(tone, tone * 1.18 + 0.03, u) * (1.0 - 0.16 * rib * near_); own = mix(own, vec3(0.86, 0.72, 0.18), 0.25 * smoothstep(0.7, 1.0, u)); thin = 0.95; gloss = 0.12; }`},
};

// The light of the meadow: the sun stands behind the plants, so it shines through every petal, in the colours of the window that stands in its way
const MEADOW = {code: `${NOISE} ${AIR} ${THROUGH_FLOOR}`, order: -5, hide: "if (flip < 0.0 && !isInFloor(vWorld)) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), sun = sunAt(at);
  // the stone of a window throws a hard dark bar. On a petal it would look like a fault, so the open sky fills it; the colours of the panes stay
  sun += sunColour * 0.62 * thrown * (1.0 - 0.80 * clouds) * smoothstep(0.30, 0.02, max(sun.r, max(sun.g, sun.b)));
  vec3 colour = lightIt(own, up_, sun) + own * sun * thin * (0.22 + 0.75 * max(-dot(up_, sunWay), 0.0)) + own * inside * 0.10 + shine;
  colour += gloss * sun * pow(max(dot(n, normalize(view + sunWay * vec3(1.0, flip, 1.0))), 0.0), 30.0) * 0.45; colour += own * vLevel * 0.35;`};

// `kind`: columbine, hibiscus, scabious or leaf. What `spotList` holds and what comes back stands at buildPlants
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {...more, world: MEADOW});

// ---------- the ginkgo ----------
// Straight and slender: one trunk, boughs that rise at a steep angle, and on all of them short knots, each with a tuft of leaves
function growGinkgo(seed, {high}) {
  const random = buildRandom(seed), boughList = [], tuftList = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grow = (from, way, long, thick, level, born, lift) => {
    const steps = [24, 20, 12][level], pointList = [], at = from.clone(), heading = way.clone().normalize();
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps; pointList.push({at: at.clone(), thick: thick * (1 - share * 0.86), born: born + share * [0.4, 0.4, 0.2][level]});
      heading.add(V((random() - 0.5) * 0.20, lift + (random() - 0.5) * 0.14, (random() - 0.5) * 0.20)).normalize(); at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  const setTufts = (pointList, count, from) => { for (let number = 0; number < count; number += 1) { const place = pointList[Math.min(pointList.length - 1, Math.round((from + (1 - from) * (number + random()) / count) * (pointList.length - 1)))]; tuftList.push({at: place.at, thick: place.thick, born: place.born}); } };
  const trunk = grow(V(0, -0.3, 0), V(0.05, 1, 0.02), high, 0.42, 0, 0, 0.02);
  setTufts(trunk, 10, 0.45);
  for (let bough = 0; bough < 15; bough += 1) {
    const share = bough / 14, start = trunk[Math.round(5 + share * 16)], round = bough * 2.39996 + random() * 0.5, main = grow(start.at, V(Math.cos(round), 0.42 + 0.5 * share, Math.sin(round)), high * (0.46 - 0.26 * share) * (0.85 + 0.3 * random()), Math.max(0.05, start.thick * 0.55), 1, start.born, 0.045);
    setTufts(main, 11, 0.22);
    for (let twig = 0; twig < 5; twig += 1) { const from = main[4 + twig * 3], out = round + (twig % 2 ? 1 : -1) * (0.6 + 0.6 * random()); setTufts(grow(from.at, V(Math.cos(out), 0.25 + 0.5 * random(), Math.sin(out)), high * (0.10 + 0.07 * random()), Math.max(0.018, from.thick * 0.5), 2, from.born, 0.03), 5, 0.2); }
  }
  for (let number = 0; number < 7; number += 1) {
    const round = number / 7 * TAU + random() * 0.5, pointList = [];
    for (let step = 0; step <= 10; step += 1) { const share = step / 10, bent = round + Math.sin(share * 3 + number) * 0.25, far = 0.2 + share * 1.5; pointList.push({at: V(Math.cos(bent) * far, 0.45 * (1 - share) ** 2.4 - 0.16 * share, Math.sin(bent) * far), thick: 0.22 * (1 - share) + 0.03, born: 0}); }
    boughList.push({pointList, level: 2, seed: random()});
  }

  return {boughList, tuftList};
}

// `opens`: [the moment the first leaf comes, how long it takes until the last one does]. `setFlight(seconds)`: how long ago the first leaf came loose. Returns {meshList, setLevels, setFlight, spotList}
export function buildGinkgo(air, light, {x, y = 0, z, turn = 0, high = 10, seed = 5, leaf = 0.40, opens = [0, 6], tones = [0x8fb030, 0xe0b428]}) {
  const {boughList, tuftList} = growGinkgo(seed, {high}), c = Math.cos(turn), s = Math.sin(turn), random = buildRandom(seed + 3), flight = {value: 0}, geometry = buildWoodGeometry(boughList);
  const spotList = tuftList.flatMap(({at, thick, born}) => Array.from({length: 4}, () => {
    const round = random() * TAU, off = thick + 0.10 + 0.10 * random(), ax = at.x + Math.cos(round) * off, az = at.z + Math.sin(round) * off;
    return {x: x + ax * c + az * s, y: y + at.y + 0.10 * (random() - 0.3), z: z - ax * s + az * c, size: leaf * (0.65 + 0.6 * random()), turn: Math.atan2(-Math.cos(round), Math.sin(round)) * 0.7 + (random() - 0.5) * 1.2 - turn, way: opens[0] + opens[1] * Math.min(1, born * 0.8 + 0.25 * random()), seed: random(), tone: random()};
  }));
  const wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, stand: {value: new THREE.Vector4(x, y, z, turn)}, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform vec4 stand; uniform float flip; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() { float c = cos(stand.w), s = sin(stand.w); vec3 p = position, n = normal; vWorld = stand.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vNormal_ = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); vWorld.y *= flip; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - there), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
          // grey bark in long soft furrows; both halves of the way round are alike, so no seam is seen
          vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w * 1.6, vMore.x); float bent = at.x + 0.4 * noise2(vec2(at.x * 1.4, at.y * 0.7)), furrow = pow(abs(sin(bent * 6.0)), 0.6) * 0.65 + 0.35 * noise2(at * vec2(9.0, 2.0)); vec3 own = mix(vec3(0.15, 0.125, 0.10), vec3(0.46, 0.41, 0.34), furrow);
          own = mix(own, vec3(0.22, 0.30, 0.12), smoothstep(0.55, 0.75, noise2(at * vec2(0.9, 0.7) + 3.0)) * smoothstep(5.0, 0.0, there.y) * 0.7); vec3 sun = sunAt(there); float edge = pow(1.0 - abs(dot(n, view)), 3.0);
          gl_FragColor = vec4(intoAir(lightIt(own, n, sun) + sun * own * edge * 0.6, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  const leaves = buildFlowers(air, "leaf", spotList, {...light, flight}, {isFine: true, tones, growing: 3, opening: [0.5, 3.5]});

  return {meshList: [...wood, ...leaves.meshList], setLevels: leaves.setLevels, setFlight(seconds) { flight.value = seconds; }, spotList};
}
