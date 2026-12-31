// The plants of Two Lighthouses: sea holly, whose blue cones sit in stars of thorned steel leaves; foxglove, whose dotted bells open from below and light up from inside when a beam
// passes; and sea pink, a cushion of thin leaves with papery round heads on bare stalks.
import {AIR, NOISE} from "./cloudlamps-air.js";
import {THROUGH_FLOOR} from "./cloudlamps-land.js";
import {buildPlants} from "./plant-sheets.js";

const HEADS = 6, SPIKES = 3, BELLS = 24, BALLS = 9;
const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();

const KIND_DICT = {
  // One stem that forks into six; on each a cone of tiny flowers in a star of leaves whose lobes end in thorns. The whole plant turns from green to steel blue as it opens
  holly: {
    sheets: (fine) => [...rangeOf(HEADS, (head) => [{kind: 0, number: head * 100, own: chanceOf(head), rows: 16, cols: 6}, {kind: 2, number: head * 100, own: 0.5, rows: fine ? 22 : 10, cols: fine ? 24 : 10},
      ...rangeOf(10, (leaf) => [{kind: 1, number: head * 100 + leaf, own: chanceOf(leaf + head * 3), rows: fine ? 60 : 22, cols: fine ? 8 : 4}]),
      ...rangeOf(fine ? 110 : 26, (bud) => [{kind: 3, number: head * 100 + bud * 0.5, own: chanceOf(bud * 7 + 0.2), rows: 5, cols: 3}])]),
    ...rangeOf(7, (leaf) => [{kind: 4, number: leaf, own: chanceOf(leaf), rows: fine ? 44 : 18, cols: fine ? 12 : 6}])],
    place: `
      uniform float wind;
      vec3 stemAt(float head, float s) {
        float turn = head * 2.39996 + aOwn.z * 9.0, isMain = step(head, 0.5), out2 = (1.0 - isMain) * (0.20 + 0.10 * fract(head * 0.37 + aOwn.z)), high = (0.90 - 0.075 * head) * grown, split = smoothstep(0.30, 1.0, s), sway = wind * (0.016 * sin(time * 1.1 + aOwn.z * 30.0) + 0.008 * sin(time * 2.7 + head)) * s * s;
        return vec3(cos(turn) * out2 * split + sway * 1.4, s * high, sin(turn) * out2 * split + sway * 0.5);
      }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 3.5) {
          // the leaves at the foot: broad, folded, with a thorn at the end of each lobe
          float turn = number * 2.399 + aOwn.z * 5.0, saw = abs(fract(u * 4.0 + 0.15) - 0.5) * 2.0; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.55 + 0.5 * own, 0.9, u) * 0.42 * grown; return vec3(0.0, 0.02 + at.x, 0.0) + out_ * at.y + side * v * 0.15 * grown * leafWidth(u, 0.45, 0.5) * 1.6 * mix(0.52, 1.12, pow(saw, 1.6)) + vec3(0.0, 0.035 * abs(v) + 0.018 * sin(u * 25.0 + own * 9.0) * abs(v), 0.0) * grown;
        }
        float head = floor(number / 100.0 + 0.001), one = number - head * 100.0; if (kind < 0.5) return stemAt(head, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.013, 0.008, u) * (1.0 + 0.10 * cos(a * 5.0));
        vec3 top = stemAt(head, 1.0), axis = normalize(top - stemAt(head, 0.90) + vec3(0.0, 0.0001, 0.0)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); float big = 0.200 * (1.0 - 0.055 * head) * smoothstep(0.55, 1.0, grown), ripe = clamp(open_ * 1.4 - head * 0.07, 0.0, 1.0);
        if (kind < 1.5) {
          // the star: each leaf leaves the stem flat, bends up and carries three pairs of long thorns
          float turn = one * 0.62832 + (own - 0.5) * 0.25, u2 = u, lobes = pow(abs(fract(u2 * 3.6 + 0.10) - 0.5) * 2.0, 2.6) * smoothstep(0.96, 0.55, u2) * smoothstep(0.10, 0.26, u2), lean = mix(0.12, 1.36 + 0.14 * (own - 0.5), ripe), bend = mix(0.2, -0.42 + 0.30 * own, ripe); vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(lean, bend, u2) * mix(0.62, 1.20 + 0.22 * own, ripe); float t = lean + bend * u2; vec3 inner = axis * sin(t) - out_ * cos(t);
          return top + (axis * (at.x - 0.03) + out_ * (0.07 + at.y) + side * v * (0.062 * pow(max(1.0 - u2, 0.0), 0.65) * smoothstep(-0.10, 0.18, u2) + 0.17 * lobes) + inner * (0.42 * abs(v) * (0.06 + 0.20 * lobes) + 0.015 * sin(u2 * 14.0 + own * 9.0))) * big;
        }
        float tall = mix(0.62, 1.18, ripe);
        if (kind < 2.5) { float r = 0.33 * pow(max(sin(3.14159 * (0.10 + 0.90 * u)), 0.0), 0.62); return top + (axis * u * tall + (first * cos(a) + second * sin(a)) * r) * big; }
        // the small flowers: spikes that stand out of the cone in spirals
        float share = (one * 2.0 + 0.5) / 110.0, turn = one * 2.0 * 2.39996, up_ = 0.05 + 0.93 * share, r = 0.33 * pow(max(sin(3.14159 * (0.10 + 0.90 * up_)), 0.0), 0.62); vec3 out_ = first * cos(turn) + second * sin(turn), way = normalize(out_ * (1.15 - 0.95 * share) + axis * (0.25 + 1.2 * share * share)), side = cross(axis, out_), lift = cross(side, way);
        float long_ = mix(0.05, 0.19, smoothstep(share - 0.1, share + 0.25, ripe * 1.2)); return top + (axis * up_ * tall + out_ * r * 0.90 + way * u * long_ + (side * cos(a) + lift * sin(a)) * 0.024 * mix(1.0, 0.25 + 0.9 * smoothstep(0.55, 0.85, u) * (1.0 - u), smoothstep(0.1, 1.0, u))) * big;
      }`,
    paint: `
      vec3 steel = mix(vec3(0.34, 0.46, 0.46), tone, 0.25 + 0.75 * vOpen);
      if (vPart.x < 0.5) { own = mix(vec3(0.38, 0.46, 0.36), steel * 0.95, smoothstep(0.2, 0.9, u)); gloss = 0.35; }
      else if (vPart.x < 1.5) { float rib = smoothstep(0.16, 0.02, abs(v)), vein = smoothstep(0.35, 0.10, abs(fract((u + abs(v) * 0.10) * 9.0) - 0.5)) * near_; own = mix(steel * 0.78, steel * 1.18 + 0.05, u) * (0.88 + 0.24 * own_); own = mix(own, vec3(0.86, 0.91, 0.94), max(rib * 0.75, vein * 0.28)); own = mix(own, vec3(0.90, 0.92, 0.90), 0.5 * smoothstep(0.82, 1.0, abs(v))); thin = 0.35; gloss = 0.5; }
      else if (vPart.x < 2.5) own = tone * 0.42;
      else if (vPart.x < 3.5) { own = mix(tone * 0.62, mix(tone * 1.25, vec3(0.62, 0.74, 1.0), 0.45), smoothstep(0.3, 0.9, u)) * (0.85 + 0.3 * own_); thin = 0.5; gloss = 0.3; shine = mix(tone, vec3(0.5, 0.75, 1.0), 0.4) * smoothstep(0.5, 1.0, u) * (0.03 + 1.1 * vLevel) * vOpen; }
      else { float vein = smoothstep(0.30, 0.05, abs(fract(u * 7.0 + abs(v) * 1.2) - 0.5)) * near_, rib = smoothstep(0.09, 0.01, abs(v)); own = mix(vec3(0.24, 0.38, 0.34), vec3(0.42, 0.54, 0.50), u) * (0.85 + 0.3 * own_); own = mix(own, vec3(0.78, 0.84, 0.80), max(rib, 0.45 * vein)); thin = 0.3; gloss = 0.45; }`},
  // Tall spikes over a rosette of soft leaves. The bells hang to one side, the lowest open first; inside each is pale and strewn with dark dots
  foxglove: {
    sheets: (fine) => [...rangeOf(SPIKES, (spike) => [{kind: 0, number: spike * 100, own: chanceOf(spike), rows: 22, cols: 7},
      ...rangeOf(BELLS, (bell) => [{kind: 1, number: spike * 100 + bell, own: chanceOf(bell * 5 + spike), rows: fine ? 22 : 10, cols: fine ? 24 : 10}, {kind: 2, number: spike * 100 + bell, own: chanceOf(bell), rows: 5, cols: 10}])]),
    ...rangeOf(11, (leaf) => [{kind: 3, number: leaf, own: chanceOf(leaf), rows: fine ? 22 : 10, cols: fine ? 12 : 6}])],
    place: `
      uniform float wind;
      vec3 stalkAt(float spike, float s) { float turn = spike * 2.2 + aOwn.z * 9.0, high = (spike < 0.5 ? 1.0 : 0.80 - 0.12 * spike) * grown, out2 = spike < 0.5 ? 0.02 : 0.11, sway = wind * (0.026 * sin(time * 0.9 + aOwn.z * 30.0 + spike) + 0.010 * sin(time * 2.1 + spike * 3.0)) * s * s; return vec3(cos(turn) * out2 * (0.4 + 0.6 * s) + sway * 1.5, s * high, sin(turn) * out2 * (0.4 + 0.6 * s) + sway * 0.6); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 2.5) { float turn = number * 2.399 + aOwn.z * 5.0, low = number / 10.0; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.45 + 0.35 * own, 1.15, u) * (0.30 - 0.10 * low) * grown; return vec3(0.0, 0.01 + 0.20 * low * grown + at.x, 0.0) + out_ * at.y + side * v * 0.105 * grown * leafWidth(u, 0.55, 0.55) * 1.75 + vec3(0.0, 0.03 * abs(v) + 0.007 * sin(u * 30.0 + abs(v) * 6.0), 0.0) * grown; }
        float spike = floor(number / 100.0 + 0.001), one = number - spike * 100.0; if (kind < 0.5) return stalkAt(spike, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.0125, 0.0030, u);
        float share = one / 23.0, s = 0.36 + 0.62 * pow(share, 0.90), ripe = clamp(open_ * 2.0 - share * 1.15, 0.0, 1.0), big = mix(0.022, 0.118 * (1.0 - 0.42 * share), ripe) * smoothstep(0.5, 1.0, grown); vec3 foot = stalkAt(spike, s);
        // they hang towards the light, in three rows
        float turn = aOwn.z * 5.0 + 0.6 + (mod(one, 3.0) - 1.0) * 0.95 + 0.35 * (own - 0.5); vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), axis = normalize(out_ * mix(0.8, 0.86, ripe) + vec3(0.0, mix(0.5, -0.62 + 0.16 * sin(time * 1.2 + one + aOwn.z * 9.0) * wind * 0.5, ripe), 0.0)), side = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), up_ = cross(side, axis);
        if (kind > 1.5) { float lobe = pow(abs(cos(a * 2.5)), 0.8); return foot + out_ * 0.008 + (axis * (0.10 + 0.30 * u * lobe) + (side * cos(a) + up_ * sin(a)) * (0.06 + 0.24 * u)) * big; }
        // the bell: narrow at its foot, wide in its middle, with a rolled lip that is longest below
        float below = 0.5 - 0.5 * sin(a), lip = smoothstep(0.80, 1.0, u), r = mix(0.09, 0.30, smoothstep(0.02, 0.34, u)) + 0.06 * smoothstep(0.3, 0.8, u) + 0.17 * lip * lip * (0.6 + 0.8 * below) * ripe, wave = 1.0 + 0.10 * lip * sin(a * 5.0 + 1.5);
        return foot + out_ * 0.010 + (axis * (0.10 + u * (1.0 + 0.24 * below * lip) - 0.10 * lip * lip) + (side * cos(a) * 1.05 + up_ * sin(a) * 0.90) * r * wave) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.28, 0.42, 0.20), mix(vec3(0.42, 0.50, 0.28), tone, 0.25), u); thin = 0.2; }
      else if (vPart.x < 1.5) {
        float below = 0.5 - 0.5 * sin(v * 3.14159); bool isIn = dot(vNormal_, vNormal_) > 0.0 && (isBack == ${"true"}); vec2 seat = vec2(v * 7.0, u * 9.0), cell = floor(seat); float dot_ = smoothstep(0.34, 0.22, length(fract(seat) - 0.5 - 0.25 * (vec2(hash2(cell), hash2(cell + 7.0)) - 0.5))) * step(0.25, hash2(cell + 3.0)) * smoothstep(0.35, 0.75, below) * smoothstep(0.30, 0.45, u) * near_, vein = noise2(vec2(v * 16.0, u * 2.0));
        vec3 outer = mix(tone * 0.80 + 0.06, tone * 1.08 + 0.04, u) * (0.90 + 0.18 * vein), pale = mix(vec3(0.97, 0.90, 0.90), tone, 0.18); own = mix(outer, pale, smoothstep(0.30, 0.95, below) * smoothstep(0.55, 1.0, u) * 0.55); if (isIn) { own = mix(tone * 0.95 + 0.05, pale, smoothstep(0.15, 0.8, below)); own = mix(own, vec3(0.42, 0.05, 0.16), dot_ * 0.9); }
        thin = 1.0; gloss = 0.18; vec3 passing = beamsAt(vWorld * vec3(1.0, flip, 1.0)); shine = (mix(tone, vec3(1.0, 0.82, 0.62), 0.35) * (0.05 + 1.0 * vLevel) + own * passing * 1.5) * vOpen * (isIn ? 1.4 : 0.8) * (1.0 - 0.5 * u);
      }
      else if (vPart.x < 2.5) { own = vec3(0.34, 0.50, 0.24); thin = 0.5; }
      else { float vein = smoothstep(0.32, 0.06, abs(fract(u * 9.0 + abs(v) * 2.2) - 0.5)) * near_, rib = smoothstep(0.08, 0.01, abs(v)); own = mix(vec3(0.20, 0.36, 0.17), vec3(0.40, 0.54, 0.28), 0.5 * u + 0.4 * own_) * (1.0 - 0.18 * vein); own = mix(own, vec3(0.66, 0.74, 0.50), rib * 0.6); thin = 0.5; }`},
  // A round cushion of leaves as thin as grass. From it stand bare stalks, each with half a ball of papery five-lobed flowers over a brown collar
  pink: {
    sheets: (fine) => [...rangeOf(fine ? 130 : 50, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: 7, cols: 2}]), ...rangeOf(BALLS, (ball) => [{kind: 1, number: ball * 100, own: chanceOf(ball), rows: 14, cols: 5}, {kind: 3, number: ball * 100, own: 0.5, rows: 6, cols: 12},
      ...rangeOf(fine ? 30 : 16, (flower) => [{kind: 2, number: ball * 100 + flower, own: chanceOf(flower * 3 + ball + 0.4), rows: fine ? 9 : 4, cols: fine ? 26 : 11}])])],
    place: `
      uniform float wind;
      vec3 stalkAt(float ball, float s) { float turn = ball * 2.39996 + aOwn.z * 9.0, rank = sqrt((ball + 0.5) / 9.0), sway = wind * (0.045 * sin(time * 1.5 + ball * 1.3 + aOwn.z * 30.0) + 0.018 * sin(time * 3.3 + ball)) * s * s, high = (0.98 - 0.30 * rank * rank - 0.12 * fract(ball * 0.618)) * smoothstep(0.35, 1.0, grown); return vec3(cos(turn) * rank * (0.17 + 0.20 * s * s) + sway * 1.4, 0.10 + s * high, sin(turn) * rank * (0.17 + 0.20 * s * s) + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) { float turn = number * 2.39996, rank = sqrt(own), lean = 0.15 + 1.05 * rank; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(lean, 0.45, u) * (0.24 + 0.09 * fract(own * 7.0)) * smoothstep(0.0, 0.6, grown); return out_ * rank * 0.20 + vec3(0.0, at.x, 0.0) + out_ * at.y + side * v * 0.0075 * (1.0 - 0.8 * u); }
        float ball = floor(number / 100.0 + 0.001), one = number - ball * 100.0; if (kind < 1.5) return stalkAt(ball, u) + vec3(cos(a), 0.0, sin(a)) * 0.0062;
        vec3 top = stalkAt(ball, 1.0), axis = normalize(top - stalkAt(ball, 0.92) + vec3(0.0, 0.0001, 0.0)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); float ripe = clamp(open_ * 1.5 - 0.055 * ball, 0.0, 1.0), big = 0.118 * smoothstep(0.55, 1.0, grown);
        if (kind > 2.5) return top + (axis * (0.10 - 0.42 * u) + (first * cos(a) + second * sin(a)) * mix(0.42, 0.06, u) * (1.0 + 0.12 * cos(a * 7.0) * (1.0 - u))) * big;
        // a flower: a thin round sheet with five notched lobes, set on half a ball
        float share = (one + 0.5) / 30.0, turn = one * 2.39996, fall = acos(1.0 - 1.12 * share); vec3 way = axis * cos(fall) + (first * cos(turn) + second * sin(turn)) * sin(fall), across = normalize(cross(way, axis + first * 0.013)), up_ = cross(across, way); float out2 = mix(0.34, 0.60, ripe), late = clamp(ripe * 1.7 - own * 0.6, 0.0, 1.0), lobe = pow(abs(cos(a * 2.5)), 0.42), notch = 1.0 - 0.16 * smoothstep(0.35, 0.0, abs(sin(a * 2.5 + 1.5708))) * u, r = u * mix(0.10, 0.36, late) * (0.52 + 0.48 * lobe) * notch;
        return top + (axis * 0.06 + way * (out2 + mix(0.20, 0.10, late) * sqrt(u + 0.001) + 0.022 * sin(a * 10.0 + own * 20.0) * u * late) + (across * cos(a) + up_ * sin(a)) * r) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.16, 0.28, 0.14), vec3(0.42, 0.54, 0.30), u) * (0.8 + 0.4 * own_); thin = 0.4; }
      else if (vPart.x < 1.5) own = mix(vec3(0.40, 0.48, 0.28), vec3(0.58, 0.50, 0.36), u);
      else if (vPart.x < 2.5) { float line = smoothstep(0.24, 0.04, abs(fract(v * 7.5) - 0.5)) * near_; float lobe_ = pow(abs(cos(v * 7.85398)), 0.5);
        own = mix(tone * vec3(0.30, 0.16, 0.42), tone, smoothstep(0.10, 0.70, u * (0.45 + 0.55 * lobe_))) * (0.70 + 0.55 * own_); own = mix(own, vec3(1.0, 0.84, 0.90), 0.75 * smoothstep(0.80, 0.97, u)); own = mix(own, tone * vec3(0.45, 0.20, 0.50), line * 0.55 * smoothstep(0.95, 0.6, u)); own = mix(own, vec3(1.0, 0.86, 0.42), smoothstep(0.20, 0.12, u)); thin = 0.45; shine = own * (0.05 + 0.55 * vLevel) * vOpen; }
      else { own = mix(vec3(0.80, 0.68, 0.52), vec3(0.56, 0.42, 0.30), u) * (0.85 + 0.25 * noise2(vec2(v * 20.0, u * 4.0))); thin = 0.4; }`},
};

// The light on the cliffs: the sky, the sun or the moon, and both turning beams
export const SHORE = {code: `${NOISE} ${AIR} ${THROUGH_FLOOR}`, order: -5, hide: "if (flip < 0.0 && !isInFloor(vWorld)) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), eye = view * vec3(1.0, flip, 1.0); vec3 colour = lightIt(own, up_, at) + throughIt(own, up_, at) * thin + own * inside * 0.08 + shine;
  colour += gloss * sunColour * pow(max(dot(up_, normalize(eye + sunWay)), 0.0), 34.0) * 0.45; colour += own * vLevel * 0.30;`};

// `kind`: holly, foxglove or pink. What `spotList` holds and what comes back stands at buildPlants
const TONE_DICT = {holly: [0x5674a6, 0x7c90ba], foxglove: [0xd8488c, 0xb65ad0], pink: [0xe0348e, 0xff7a72]};
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {tones: TONE_DICT[kind], ...more, world: SHORE});
