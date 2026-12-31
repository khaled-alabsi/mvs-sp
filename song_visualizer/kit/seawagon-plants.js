// The plants of Slow Train Across the Water: hydrangeas, each head a ball of small flowers with four round petals; sweet peas that climb the posts of the wagons, each flower a sail, two wings
// and a keel; sea lavender, a mist of tiny paper cups on forked twigs; trailing green that hangs from the roofs; and the mangrove, which stands on arching roots in the sea.
import * as THREE from "three";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {AIR, NOISE} from "./seawagon-sea.js";
import {CARRY} from "./seawagon-train.js";
import {buildRandom} from "./song.js";

const HEADS = 5, PEAS = 15;
const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();

const KIND_DICT = {
  // Five stiff stalks with broad saw-edged leaves in pairs; on each a ball of small flowers that opens from its edge to its top and goes over from green to its colour
  hydrangea: {
    sheets: (fine) => [...rangeOf(HEADS, (head) => [{kind: 0, number: head * 200, own: chanceOf(head), rows: 10, cols: 5}, ...rangeOf(fine ? 90 : 64, (flower) => [{kind: 1, number: head * 200 + flower * (fine ? 1 : 90 / 64), own: chanceOf(flower * 3 + 0.2), rows: fine ? 5 : 2, cols: fine ? 24 : 12}]),
      ...rangeOf(fine ? 90 : 0, (eye) => [{kind: 3, number: head * 200 + eye, own: 0.5, rows: 2, cols: 4}])]), ...rangeOf(14, (leaf) => [{kind: 2, number: leaf, own: chanceOf(leaf + 0.4), rows: fine ? 30 : 9, cols: fine ? 12 : 4}])],
    place: `
      uniform float wind;
      vec3 stalkAt(float head, float s) { float turn = head * 2.39996 + aOwn.z * 9.0, out_ = head < 0.5 ? 0.04 : 0.30, high = (head < 0.5 ? 0.80 : 0.52 + 0.10 * fract(head * 0.618 + aOwn.z)) * grown, sway = wind * 0.022 * sin(time * 1.1 + aOwn.z * 30.0 + head * 1.4) * s * s; return vec3(cos(turn) * out_ * sin(s * 1.45) + sway, s * high, sin(turn) * out_ * sin(s * 1.45) + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 1.5 && kind < 2.5) {
          float head = mod(floor(number / 2.0), 5.0), s = 0.34 + 0.24 * floor(number / 10.0) + 0.20 * own, turn = head * 2.39996 + aOwn.z * 9.0 + (mod(number, 2.0) - 0.5) * 2.9 + own; vec3 foot = stalkAt(head, s), out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.80 + 0.4 * own, 0.75, u) * (0.34 + 0.10 * own) * grown; float saw = 1.0 - 0.10 * fract(u * 13.0) * smoothstep(0.7, 1.0, abs(v));
          return foot + vec3(0.0, at.x + 0.035 * abs(v) * sin(u * 3.14) * grown + 0.006 * sin(u * 34.0 - abs(v) * 7.0), 0.0) + out_ * at.y + side * v * 0.125 * grown * leafWidth(u, 0.62, 0.55) * 1.9 * saw;
        }
        float head = floor(number / 200.0 + 0.001), one = number - head * 200.0; if (kind < 0.5) return stalkAt(head, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.018, 0.012, u);
        vec3 top = stalkAt(head, 1.0), axis = normalize(top - stalkAt(head, 0.85) + vec3(0.0, 0.0001, 0.0)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); float ripe = clamp(open_ * 1.5 - 0.10 * head, 0.0, 1.0), rise = 1.0 - 2.0 * (one + 0.5) / 90.0 * 0.80, turn = one * 2.39996, wide = sqrt(max(1.0 - rise * rise, 0.0));
        vec3 way = normalize(axis * rise + (first * cos(turn) + second * sin(turn)) * wide), across = normalize(cross(way, axis + first * 0.017)), up_ = cross(across, way); float late = clamp(ripe * 1.6 - 0.6 * (0.5 + 0.5 * rise), 0.0, 1.0), big = (head < 0.5 ? 0.255 : 0.215) * smoothstep(0.5, 1.0, grown) * mix(0.55, 1.0, ripe), spin_ = own * 6.28;
        vec3 heart = top + axis * big * 0.55 + (way * (0.94 + 0.10 * own) - axis * 0.16 * rise) * big;
        if (kind > 2.5) return heart + (across * cos(a) + up_ * sin(a)) * 0.0055 * sin(u * 3.0) * big * 5.0 + way * (0.006 + 0.010 * u) * big * 5.0;
        float lobe = 0.24 + 0.76 * sqrt(abs(cos(2.0 * a))), r = u * lobe * mix(0.09, 0.305, late) * (0.88 + 0.24 * own) * big; return heart + (across * cos(a + spin_) + up_ * sin(a + spin_)) * r + way * (0.30 * r * u * mix(1.6, -0.35, late) + 0.03 * big * sin(a * 8.0) * u * u * late);
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.26, 0.20, 0.10), vec3(0.40, 0.52, 0.22), smoothstep(0.1, 0.7, u)); thin = 0.2; }
      else if (vPart.x < 1.5) {
        float petal = abs(cos(v * 6.28318)), vein = smoothstep(0.86, 1.0, abs(sin(v * 6.28318 * 4.0 + u))) * near_, ripe = smoothstep(0.15, 0.85, vOpen + 0.35 * (own_ - 0.5)); vec3 full = mix(tone, tone.brg * vec3(1.0, 0.86, 1.0), 0.16 * own_); full = mix(full, mix(vec3(0.42, 0.56, 1.0), vec3(1.0, 0.56, 0.80), vTone), 0.30 * fract(own_ * 7.0));
        own = mix(vec3(0.62, 0.80, 0.38), full, ripe); own = mix(own * 1.25 + 0.10, own, smoothstep(0.05, 0.55, u)); own *= (0.72 + 0.28 * petal) * (1.0 - 0.14 * vein); if (isBack) own *= 0.86; thin = 0.55; shine = tone * vLevel * 0.40;
      } else if (vPart.x < 2.5) { float rib = smoothstep(0.09, 0.02, abs(v)), vein = smoothstep(0.24, 0.06, abs(fract(u * 9.0 - abs(v) * 2.6) - 0.5)) * near_; own = mix(vec3(0.075, 0.205, 0.065), vec3(0.28, 0.46, 0.14), 0.55 * u + 0.35 * own_); own = mix(own, vec3(0.56, 0.70, 0.34), max(rib * 0.60, vein * 0.28)); if (isBack) own = mix(own, vec3(0.44, 0.56, 0.32), 0.5); thin = 0.5; gloss = 0.35; }
      else { own = mix(vec3(0.86, 0.90, 0.66), vec3(0.98, 0.94, 0.80), u); }`},
  // Three twining stems with leaves in pairs and curls that hold on. A flower: a wide wavy sail that leans back, two wings before it and a small keel between them
  sweetpea: {
    sheets: (fine) => [...rangeOf(3, (stem) => [{kind: 0, number: stem, own: chanceOf(stem), rows: 44, cols: 4}]), ...rangeOf(26, (leaf) => [{kind: 1, number: leaf, own: chanceOf(leaf), rows: fine ? 10 : 5, cols: fine ? 6 : 3}]), ...rangeOf(8, (curl) => [{kind: 2, number: curl, own: chanceOf(curl), rows: 36, cols: 3}]),
      ...rangeOf(PEAS, (stalk) => [{kind: 3, number: stalk * 10, own: chanceOf(stalk), rows: 8, cols: 3}, ...rangeOf(3, (pea) => [{kind: 4, number: stalk * 10 + pea, own: chanceOf(stalk * 3 + pea), rows: fine ? 14 : 6, cols: fine ? 22 : 9}, {kind: 5, number: stalk * 10 + pea, own: 0.0, rows: fine ? 9 : 4, cols: fine ? 9 : 4}, {kind: 5, number: stalk * 10 + pea, own: 1.0, rows: fine ? 9 : 4, cols: fine ? 9 : 4}, {kind: 6, number: stalk * 10 + pea, own: 0.5, rows: 6, cols: 5}, {kind: 7, number: stalk * 10 + pea, own: 0.5, rows: 4, cols: 8}])])],
    place: `
      uniform float wind;
      vec3 stemAt(float stem, float s) { float turn = s * (8.0 + stem) + stem * 2.1 + aOwn.z * 6.0, r = 0.050 + 0.020 * stem; return vec3(cos(turn) * r + 0.05 * (stem - 1.0) * s, s * (0.98 - 0.10 * stem) * grown, sin(turn) * r); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stemAt(number, u * grown) + vec3(cos(a), 0.0, sin(a)) * mix(0.0085, 0.0035, u);
        if (kind < 1.5) { float pair_ = floor(number / 2.0), stem = mod(pair_, 3.0), s = 0.05 + 0.90 * pair_ / 13.0, turn = pair_ * 2.39996 + aOwn.z * 5.0 + (mod(number, 2.0) - 0.5) * 1.5, here = smoothstep(s - 0.02, s + 0.10, grown); vec3 foot = stemAt(stem, s), out_ = normalize(vec3(cos(turn), 0.10, 0.45 + 0.65 * sin(turn))), side = normalize(cross(out_, vec3(0.0, 1.0, 0.0))), up_ = cross(side, out_); vec2 at = arc(1.15, 0.6, u) * (0.105 + 0.03 * own) * here; return foot + up_ * at.x + out_ * (at.y + 0.02 * here) + side * v * 0.042 * here * leafWidth(u, 0.55, 0.5) * 1.8 + up_ * 0.012 * abs(v) * here; }
        if (kind < 2.5) { float stem = mod(number, 3.0), s = 0.12 + 0.11 * number, turn = number * 2.39996 + 1.0, here = smoothstep(s, s + 0.15, grown); vec3 foot = stemAt(stem, s), out_ = normalize(vec3(cos(turn), 0.35, 0.5 + 0.5 * sin(turn))), side = normalize(cross(out_, vec3(0.0, 1.0, 0.0))), up_ = cross(side, out_); float r = 0.026 * (1.0 - u) * smoothstep(0.3, 0.6, u), way = u * 22.0; return foot + (out_ * (0.15 * u + sin(way) * r) + up_ * (0.03 * u + cos(way) * r) + side * 0.02 * u) * here + vec3(cos(a), sin(a), 0.0) * 0.0020 * here; }
        float stalk = floor(number / 10.0 + 0.001), pea = number - stalk * 10.0, s = 0.16 + 0.78 * stalk / ${PEAS.toFixed(1)}, turn = (fract(stalk * 0.618 + aOwn.z) - 0.5) * 2.3, here = smoothstep(s, s + 0.16, grown), sway = wind * 0.012 * sin(time * 1.5 + stalk * 2.0 + aOwn.z * 20.0); vec3 foot = stemAt(mod(stalk, 3.0), s), ahead = normalize(vec3(sin(turn) + sway * 6.0, 0.42, cos(turn)));
        if (kind < 3.5) return foot + ahead * 0.19 * u * here + vec3(0.0, -0.030 * u * u, 0.0) * here + vec3(cos(a), sin(a), 0.0) * 0.0032 * here;
        float ripe = clamp(open_ * 1.7 - 0.06 * stalk - 0.12 * pea, 0.0, 1.0), big = 0.105 * here * mix(0.45, 1.0, ripe) * (0.92 + 0.16 * fract(stalk * 0.37 + pea * 0.61)); vec3 seat = foot + ahead * (0.19 - 0.055 * pea) * here + vec3(0.0, -0.030 + 0.02 * pea, 0.0) * here; float look = turn + (pea - 1.0) * 1.05; vec3 out_ = normalize(vec3(sin(look), 0.10 + 0.05 * pea, cos(look))), side = normalize(cross(vec3(0.0, 1.0, 0.0), out_)), up_ = cross(out_, side); vec3 heart = seat + out_ * 0.030 * here;
        if (kind > 6.5) return heart + (out_ * (0.10 * u - 0.10) + (side * cos(a) + up_ * sin(a)) * 0.075 * sin(0.4 + 1.5 * u)) * big * 1.3;
        if (kind < 4.5) {
          // the sail stands behind the others, leans back at its top and has a wavy edge with a notch; shut, it lies folded forward over the wings
          float lean = mix(1.30, 0.10, ripe), bend = mix(0.55, -0.70, ripe), notch = 0.17 * exp(-v * v * 30.0) * smoothstep(0.70, 1.0, u) + 0.30 * v * v * v * v; vec2 at = arc(lean, bend, u * (1.0 - notch)) * 0.94; float wide = 0.80 * sqrt(smoothstep(-0.03, 0.62, u)) * (1.0 - 0.16 * u * u * u) * mix(0.45, 1.0, ripe), wave = 0.13 * ripe * sin(v * 8.0 + own * 6.0) * smoothstep(0.35, 1.0, max(abs(v), u)) ; return heart + (up_ * at.x * 1.02 + out_ * (at.y + wave - 0.20 * v * v * mix(-1.2, 1.0, ripe) * u) + side * v * wide) * big;
        }
        if (kind < 5.5) { float hand = own * 2.0 - 1.0, lean = mix(0.95, 0.62, ripe); vec2 at = arc(lean + 0.35, 0.45, u) * 0.56; return heart + (up_ * (at.x * 0.80 - 0.05 + v * 0.19 * leafWidth(u, 0.6, 0.35) * 1.6) + out_ * (at.y + 0.03) + side * hand * (0.030 + 0.13 * u * ripe + 0.09 * (1.0 - v * v) * sin(u * 3.1))) * big; }
        vec2 at = arc(1.0, -0.8, u) * 0.40; return heart + (up_ * (at.x * 0.8 - 0.06) + out_ * at.y + side * v * 0.085 * sin(u * 2.9 + 0.1) + up_ * 0.10 * abs(v) * sin(u * 3.0)) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.20, 0.34, 0.12), vec3(0.46, 0.62, 0.26), u); thin = 0.3; }
      else if (vPart.x < 1.5) { float rib = smoothstep(0.12, 0.03, abs(v)), vein = smoothstep(0.30, 0.08, abs(fract(u * 5.0 + abs(v) * 1.2) - 0.5)) * near_; own = mix(vec3(0.14, 0.30, 0.13), vec3(0.42, 0.58, 0.28), 0.5 * u + 0.4 * own_); own = mix(own, vec3(0.62, 0.74, 0.46), max(rib * 0.5, vein * 0.25)); thin = 0.65; }
      else if (vPart.x < 3.5) { own = vec3(0.44, 0.60, 0.26); thin = 0.4; }
      else if (vPart.x < 4.5) { float vein = smoothstep(0.80, 1.0, abs(sin(v * 17.0 / (0.35 + u)))) * near_, edge = smoothstep(0.55, 1.0, max(abs(v), u)); own = mix(mix(vec3(0.96, 0.94, 0.90), tone, 0.35), tone, smoothstep(0.08, 0.6, u)); own = mix(own, tone * 0.78 + vec3(0.05, 0.0, 0.10), edge * 0.45); own *= 1.0 - 0.16 * vein; own = mix(own, vec3(0.90, 0.92, 0.70), smoothstep(0.16, 0.0, u) * 0.8); thin = 0.95; shine = tone * vLevel * 0.45; }
      else if (vPart.x < 5.5) { own = mix(vec3(0.99, 0.96, 0.95), tone, 0.10 + 0.24 * u) * (1.0 - 0.10 * near_ * smoothstep(0.8, 1.0, abs(sin(v * 9.0 + u * 5.0)))); thin = 0.85; shine = tone * vLevel * 0.3; }
      else if (vPart.x < 6.5) { own = mix(vec3(0.86, 0.90, 0.66), vec3(0.98, 0.95, 0.92), u); thin = 0.6; }
      else { own = vec3(0.40, 0.56, 0.24); thin = 0.4; }`},
  // A rosette of spoon-shaped leaves; three stalks that fork into flat sprays, whose twigs carry tiny paper cups on their upper side in two rows
  lavender: {
    sheets: (fine) => [...rangeOf(9, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: fine ? 14 : 7, cols: fine ? 6 : 3}]), ...rangeOf(3, (stalk) => [{kind: 1, number: stalk, own: chanceOf(stalk), rows: 18, cols: 4}]), ...rangeOf(21, (twig) => [{kind: 2, number: twig, own: chanceOf(twig), rows: 12, cols: 3}, ...rangeOf(fine ? 16 : 7, (cup) => [{kind: 3, number: twig * 100 + cup * (fine ? 1 : 16 / 7), own: chanceOf(twig * 5 + cup), rows: fine ? 5 : 2, cols: fine ? 15 : 5}])])],
    place: `
      uniform float wind;
      vec3 stalkAt(float stalk, float s) { float turn = stalk * 2.1 + aOwn.z * 6.0, sway = wind * (0.045 * sin(time * 1.2 + aOwn.z * 30.0 + stalk) + 0.015 * sin(time * 3.1 + stalk * 2.0)) * s * s, high = (0.92 - 0.12 * stalk) * grown; return vec3(cos(turn) * 0.20 * s * s + sway, s * high, sin(turn) * 0.20 * s * s + sway * 0.5); }
      vec3 twigAt(float twig, float s) { float stalk = floor(twig / 7.0 + 0.001), one = twig - stalk * 7.0, from = 0.40 + 0.095 * one, turn = stalk * 2.1 + aOwn.z * 6.0 + 1.5708 + (mod(one, 2.0) - 0.5) * 0.9, hand = mod(one, 2.0) * 2.0 - 1.0, long_ = (0.40 - 0.040 * one) * smoothstep(from, from + 0.35, grown); vec3 foot = stalkAt(stalk, from), out_ = vec3(cos(turn), 0.0, sin(turn)) * hand; vec2 at = arc(0.65, 0.95, s) * long_; return foot + vec3(0.0, at.x, 0.0) + out_ * at.y; }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) { float turn = number * 2.39996 + aOwn.z * 5.0; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.70 + 0.5 * own, 0.65, u) * (0.27 + 0.10 * own) * grown; return vec3(0.0, 0.01 + at.x, 0.0) + out_ * at.y + side * v * 0.055 * grown * (0.22 + 1.1 * smoothstep(0.35, 0.75, u)) * sqrt(max(1.0 - pow(u, 7.0), 0.0)) + vec3(0.0, 0.020 * v * v * grown, 0.0); }
        if (kind < 1.5) return stalkAt(number, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.012, 0.005, u); if (kind < 2.5) return twigAt(number, u) + vec3(cos(a), sin(a), 0.0) * mix(0.0050, 0.0025, u);
        float twig = floor(number / 100.0 + 0.001), cup = number - twig * 100.0, s = 0.16 + 0.84 * (cup + 0.5) / 16.0, ripe = clamp(open_ * 1.9 - 0.9 * s, 0.0, 1.0), stalk = floor(twig / 7.0 + 0.001); vec3 at = twigAt(twig, s), run = normalize(twigAt(twig, s) - twigAt(twig, s - 0.05) + vec3(0.0, 0.00001, 0.0)), aside = normalize(cross(run, vec3(0.0, 1.0, 0.0)) + vec3(0.00001, 0.0, 0.0)), up_ = cross(aside, run), axis = normalize(up_ + aside * (mod(cup, 2.0) - 0.5) * 1.5 + run * 0.25), first = normalize(cross(axis, run)), second = cross(axis, first);
        float big = 0.040 * smoothstep(0.6, 1.0, grown) * (0.8 + 0.4 * own), lobe = 0.82 + 0.18 * cos(a * 5.0), wide = mix(0.24, 0.24 + 0.62 * u * lobe, ripe * smoothstep(0.3, 1.0, u)) * (0.55 + 0.45 * u); return at + (axis * u * (1.15 - 0.25 * ripe * u) + (first * cos(a) + second * sin(a)) * wide) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) { float rib = smoothstep(0.13, 0.03, abs(v)); own = mix(vec3(0.16, 0.30, 0.16), vec3(0.42, 0.55, 0.30), 0.5 * u + 0.4 * own_); own = mix(own, vec3(0.66, 0.52, 0.42), rib * 0.5 * (1.0 - u)); thin = 0.35; gloss = 0.3; }
      else if (vPart.x < 2.5) { own = mix(vec3(0.34, 0.44, 0.22), vec3(0.46, 0.50, 0.32), u); thin = 0.3; }
      else { vec3 violet = mix(tone, tone * 1.15 + 0.06, own_); own = mix(vec3(0.44, 0.50, 0.30), mix(vec3(0.90, 0.86, 0.95), violet, isBack ? 0.75 : 0.45 + 0.5 * vOpen), smoothstep(0.16, 0.50, u)); own = mix(own, vec3(0.95, 0.92, 0.98), smoothstep(0.90, 1.0, u) * 0.6); thin = 0.9; shine = tone * vLevel * 0.45; }`},
  // Six strands that hang over an edge, with small round leaves by turns and here and there a tiny white star. The plant hangs from its foot: it grows downward
  trail: {
    sheets: () => [...rangeOf(6, (strand) => [{kind: 0, number: strand, own: chanceOf(strand), rows: 14, cols: 3}, ...rangeOf(15, (leaf) => [{kind: 1, number: strand * 100 + leaf, own: chanceOf(strand * 7 + leaf), rows: 4, cols: 4}]), ...rangeOf(3, (star) => [{kind: 2, number: strand * 100 + star * 5 + 3, own: chanceOf(strand + star), rows: 2, cols: 10}])])],
    place: `
      uniform float wind;
      vec3 strandAt(float strand, float s) { float across = (strand - 2.5) * 0.20 + 0.10 * (fract(aOwn.z * 7.0 + strand * 0.37) - 0.5), long_ = (0.45 + 0.55 * fract(strand * 0.618 + aOwn.z * 3.0)) * grown, over = smoothstep(0.0, 0.22, s), sway = wind * 0.05 * sin(time * 1.3 + strand * 1.7 + aOwn.z * 25.0) * s * s; return vec3(across + 0.05 * sin(s * 7.0 + strand) + sway, 0.10 * sin(over * 3.14159) - max(s - 0.12, 0.0) * long_, 0.16 * over + 0.03 * sin(s * 5.0 + strand * 2.0) - sway * 0.4); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159; if (kind < 0.5) return strandAt(number, u) + vec3(cos(a), 0.0, sin(a)) * 0.006;
        float strand = floor(number / 100.0 + 0.001), one = number - strand * 100.0, s = 0.06 + 0.94 * one / 15.0, turn = one * 2.6 + strand; vec3 foot = strandAt(strand, s), out_ = normalize(vec3(cos(turn) * 0.9, 0.15, 0.55 + 0.45 * sin(turn))), side = normalize(cross(out_, vec3(0.0, 1.0, 0.0))), up_ = cross(side, out_); float here = grown * (0.75 + 0.5 * own) * (1.0 - 0.45 * s);
        if (kind > 1.5) return foot + out_ * 0.05 * here + (side * cos(a) + up_ * sin(a)) * u * 0.055 * (0.45 + 0.55 * abs(cos(a * 2.5))) * open_;
        vec2 at = arc(1.0, 0.7, u) * 0.105 * here; return foot + up_ * at.x + out_ * at.y + side * v * 0.055 * here * sqrt(max(1.0 - pow(2.0 * u - 1.0, 2.0), 0.0));
      }`,
    paint: `
      if (vPart.x < 0.5) { own = vec3(0.34, 0.40, 0.18); }
      else if (vPart.x < 1.5) { float rib = smoothstep(0.14, 0.03, abs(v)); own = mix(vec3(0.12, 0.28, 0.08), vec3(0.44, 0.60, 0.20), 0.35 * u + 0.6 * own_); own = mix(own, vec3(0.62, 0.74, 0.40), rib * 0.35); thin = 0.6; gloss = 0.2; }
      else { own = mix(vec3(0.98, 0.86, 0.40), vec3(0.98, 0.97, 0.95), smoothstep(0.15, 0.35, u)); thin = 0.6; shine = vec3(1.0, 0.95, 0.85) * vLevel * 0.3; }`},
};

// The light over the sea: the sky, the low sun that comes through every petal, and the lamps of the train
export const SHORE = {code: `${NOISE} ${AIR}`, order: -5, hide: "if (vWorld.y * flip < -0.02) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), eye = view * vec3(1.0, flip, 1.0); vec3 colour = lightIt(own, up_, at) + throughIt(own, up_, at) * thin + own * inside * 0.05 + shine;
  vec3 back = reflect(-eye, up_); colour += gloss * (sunColour * pow(max(dot(back, sunWay), 0.0), 30.0) * 0.45 + skyLow * 0.10 * pow(1.0 - max(dot(eye, up_), 0.0), 3.0)); colour += own * vLevel * 0.20;`};

const TONE_DICT = {hydrangea: [0x4a78f0, 0xf07ab0], sweetpea: [0x8a62ec, 0xff8fbe], lavender: [0x9a6cf0, 0xc48cf4], trail: [0xffffff, 0xffffff]};
// `carried`: {wagonAt, wagonTilt} of the train for plants that ride on it. What `spotList` holds and what comes back stands at buildPlants
export function buildFlowers(air, kind, spotList, light, {carried = null, ...more} = {}) {
  return buildPlants(carried ? {...air, ...carried} : air, KIND_DICT[kind], spotList, light, {tones: TONE_DICT[kind], ...more, world: SHORE, carry: carried ? CARRY : ""});
}

// ---------- the mangrove ----------
// A rosette at the end of a twig: thick shining leaves, two small pale flowers, and now and then a long green seedling that hangs down
const ROSETTE = {
  sheets: () => [...rangeOf(9, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: 7, cols: 4}]), ...rangeOf(3, (flower) => [{kind: 1, number: flower, own: chanceOf(flower), rows: 3, cols: 12}]), {kind: 2, number: 0, own: 0.5, rows: 9, cols: 6}],
  place: `
    uniform float wind;
    vec3 findPlace(float u, float v) {
      float own = aPart.y, number = position.z, a = v * 3.14159, shake = wind * 0.04 * sin(time * 1.6 + aOwn.z * 60.0);
      if (aPart.x > 1.5) { float has = step(0.62, fract(aOwn.z * 13.0)); return (vec3(shake * u, -0.10 - 1.35 * u, 0.0) + vec3(cos(a), 0.0, sin(a)) * 0.055 * sin(0.25 + 2.7 * u) * smoothstep(1.02, 0.9, u)) * open_ * has; }
      if (aPart.x > 0.5) { float turn = number * 2.1 + aOwn.z * 6.0; vec3 axis = normalize(vec3(cos(turn), 0.5, sin(turn))), first = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), second = cross(axis, first); return axis * (0.30 - 0.07 * u * u) + (first * cos(a) + second * sin(a)) * u * 0.17 * (0.25 + 0.75 * abs(cos(a * 2.0))) * open_; }
      float turn = number * 2.39996 + aOwn.z * 6.0, lean = 0.35 + 0.13 * number; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(lean, 0.35, u) * (0.70 + 0.22 * own) * grown; return vec3(shake, at.x, 0.0) + out_ * (0.03 + at.y) + side * v * 0.185 * grown * leafWidth(u, 0.55, 0.42) * 1.65 + vec3(0.0, 0.055 * abs(v) * grown, 0.0);
    }`,
  paint: `
    if (vPart.x < 0.5) { float rib = smoothstep(0.11, 0.03, abs(v)); own = mix(vec3(0.045, 0.165, 0.055), vec3(0.20, 0.41, 0.115), 0.35 * u + 0.45 * own_ + 0.2 * vTone); if (vNumber < 1.5) own = mix(own, vec3(0.52, 0.66, 0.20), 0.6); own = mix(own, vec3(0.60, 0.70, 0.30), rib * 0.55); if (isBack) own = mix(own, vec3(0.46, 0.54, 0.24), 0.55); thin = 0.45; gloss = 0.95; }
    else if (vPart.x < 1.5) { own = mix(vec3(0.95, 0.86, 0.46), vec3(0.98, 0.96, 0.84), smoothstep(0.1, 0.5, u)); thin = 0.6; shine = vec3(1.0, 0.92, 0.66) * vLevel * 0.6; }
    else { own = mix(vec3(0.42, 0.24, 0.10), vec3(0.36, 0.54, 0.18), smoothstep(0.02, 0.14, u)); own = mix(own, vec3(0.30, 0.22, 0.10), smoothstep(0.86, 1.0, u)); gloss = 0.4; }`,
};

function growMangrove(seed, {high, reach}) {
  const random = buildRandom(seed), V = (x, y, z) => new THREE.Vector3(x, y, z), boughList = [], tipList = [], heart = high * 0.34;
  const lean = V((random() - 0.5) * 0.5, 0, (random() - 0.5) * 0.4), trunk = Array.from({length: 17}, (_, number) => { const share = number / 16; return {at: V(lean.x * share * high * 0.6 + 0.25 * Math.sin(share * 5 + seed), heart + share * high * 0.36, lean.z * share * high * 0.6 + 0.25 * Math.cos(share * 4)), thick: 0.72 - 0.26 * share, born: 0.22 + 0.22 * share}; });
  boughList.push({pointList: trunk, level: 0, seed: random()});
  // the roots: they leave the trunk at different heights, swing out in an arch and go down into the water; some of them fork
  const addRoot = (from, round, wide, thick, born, level) => {
    // `reachOut`: near 1 the root slants all the way, higher it stands steep at its end; `drop`: how late it bends down; `swerve` turns it aside
    const rise = 0.15 + 0.60 * random(), reachOut = 1.05 + 0.45 * random(), drop = 1.35 + 0.75 * random(), swerve = (random() - 0.5) * 1.1, kink = 0.10 + 0.16 * random();
    const pointList = Array.from({length: 19}, (_, number) => { const s = number / 18, far = wide * (1 - (1 - s) ** reachOut), way = round + swerve * s, down = from.y + rise * Math.sin(s * 2.2) - (from.y + 1.6) * s ** drop; return {at: V(from.x + Math.cos(way) * far + kink * Math.sin(s * 7 + round * 3) * s, down, from.z + Math.sin(way) * far + kink * Math.cos(s * 6 + round * 5) * s), thick: thick * (1 - 0.45 * s), born: born + 0.20 * s}; });
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  for (let root = 0; root < 17; root += 1) {
    const share = random(), place = trunk[Math.floor(share * 8)], round = root * 2.39996 + random() * 0.9, main = addRoot(place.at.clone().add(V(0, -0.1, 0)), round, (0.16 + 0.62 * share + 0.16 * random()) * high * 0.56, 0.12 + 0.17 * random(), 0.02 + 0.14 * random(), 1);
    // most roots fork once, the long ones twice, each time to another side
    for (let fork = 0; fork < (share > 0.55 ? 2 : random() < 0.7 ? 1 : 0); fork += 1) { const from = main[6 + fork * 4 + Math.floor(random() * 3)]; addRoot(from.at.clone(), round + (fork ? -1 : 1) * (0.5 + 0.7 * random()), high * (0.07 + 0.14 * random()), from.thick * 0.72, from.born, 2); }
  }
  const grow = (from, way, long, thickAt, level, born, lift) => {
    const steps = [0, 18, 11, 6][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), turn = V(0, 0, 0);
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps; pointList.push({at: at.clone(), thick: thickAt(share), born: born + share * [0, 0.24, 0.16, 0.08][level]});
      turn.add(V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar([0, 0.40, 0.5, 0.5][level])).multiplyScalar(0.62); heading.add(turn); heading.y += lift; heading.normalize(); at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  for (let bough = 0; bough < 9; bough += 1) {
    const share = bough / 8, start = trunk[Math.round(6 + 10 * share)], round = bough * 2.39996 + 0.7, main = grow(start.at, V(Math.cos(round), 0.55 + 0.6 * share, Math.sin(round)), reach * (0.95 - 0.22 * share) * (0.85 + 0.3 * random()), (s) => 0.34 * (1 - 0.80 * s), 1, start.born, -0.004);
    for (let side = 0; side < 6; side += 1) {
      const place = main[5 + Math.round(side * 2.4)], next = main[Math.min(7 + Math.round(side * 2.4), 18)], along = next.at.clone().sub(place.at).normalize(); if (along.lengthSq() < 0.5) along.set(Math.cos(round), 0.3, Math.sin(round));
      const aside = V(-along.z, 0.45, along.x).multiplyScalar(side % 2 ? 0.9 : -0.9); aside.y = 0.45;
      const branch = grow(place.at, along.multiplyScalar(0.75).add(aside), reach * (0.40 - side * 0.022) * (0.8 + 0.4 * random()), (s) => Math.max(0.045, place.thick * 0.55) * (1 - 0.7 * s), 2, place.born, 0.03);
      for (let twig = 0; twig < 5; twig += 1) { const from = branch[3 + twig * 2 - (twig > 3 ? 1 : 0)], end = grow(from.at, V(random() - 0.5, 0.35 + 0.5 * random(), random() - 0.5), reach * (0.08 + 0.06 * random()), (s) => 0.035 * (1 - 0.6 * s), 3, from.born, 0.03); tipList.push(end[3], end[6]); }
    }
  }

  return {boughList, tipList};
}

// `treeList`: [{x, z, high, reach, seed}]; `grow`: the second at which they begin to grow and the seconds it takes
export function buildMangroves(air, light, treeList, {grow = [-20, 8]} = {}) {
  const meshList = [], spotList = [];
  for (const {x, z, high = 13, reach = 8, seed = 5} of treeList) {
    const {boughList, tipList} = growMangrove(seed, {high, reach}), random = buildRandom(seed + 2), geometry = buildWoodGeometry(boughList, {folds: 0.8, twist: 0.5});
    geometry.translate(x, 0, z);
    for (const flip of [1, -1]) {
      const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, bloom: light.bloom, flip: {value: flip}, grow: {value: new THREE.Vector2(...grow)}}, side: THREE.DoubleSide,
        vertexShader: "uniform float flip, bloom; uniform vec2 grow; attribute vec3 aOut; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore; void main() { float come = (bloom - grow.x) / grow.y - aMore.z; vWorld = position - aOut * (1.0 - smoothstep(0.0, 0.22, come)); if (come <= 0.0) vWorld = vec3(0.0, -900.0, 0.0); vWorld.y *= flip; vNormal_ = normal; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
        fragmentShader: `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld, vNormal_; varying vec4 vMore;
          void main() {
            vec3 at = vWorld * vec3(1.0, flip, 1.0); if (at.y < -0.02) discard; vec3 view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
            // grey bark with rings and pores; where the tide reaches, the roots are dark, wet and grown over with small shells
            vec2 q = vec2(abs(vMore.y - 0.5) * vMore.w, vMore.x); float ring = smoothstep(0.30, 0.05, abs(fract(q.y * 1.6 + 0.4 * noise2(q * 2.0)) - 0.5)), grain = noise2(q * vec2(14.0, 6.0)), low = smoothstep(2.6, 0.9, at.y + 0.6 * noise2(at.xz * 1.4)); vec3 own = mix(vec3(0.26, 0.19, 0.15), vec3(0.62, 0.52, 0.43), 0.55 * grain + 0.45 * noise2(q * vec2(3.0, 1.2))); own *= 1.0 - 0.28 * ring;
            own = mix(own, mix(vec3(0.075, 0.065, 0.055), vec3(0.20, 0.23, 0.10), noise2(q * 5.0)), low * 0.80); float shell = smoothstep(0.34, 0.20, length(fract(q * vec2(5.0, 4.0)) - 0.5)) * step(0.70, hash2(floor(q * vec2(5.0, 4.0)))) * low; own = mix(own, vec3(0.80, 0.76, 0.68), shell * 0.7); n = normalize(n + 0.35 * vec3(noise2(q * 6.0) - 0.5, 0.0, noise2(q * 6.0 + 5.0) - 0.5));
            vec3 colour = lightIt(own, n, at), back = reflect(-view, n); colour += low * smoothstep(1.2, 0.2, at.y) * (sunColour * pow(max(dot(back, sunWay), 0.0), 24.0) * 0.4 + skyLow * 0.07); gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
          }`}));
      mesh.frustumCulled = false;
      mesh.renderOrder = flip < 0 ? -5 : 0;
      meshList.push(mesh);
    }
    spotList.push(...tipList.map(({at, born}) => ({x: x + at.x, y: at.y, z: z + at.z, size: 1.0 + 0.45 * random(), turn: random() * 6.28, way: grow[0] + grow[1] * (born + 0.05) + 1.5 * random(), seed: random(), tone: random()})));
  }
  const leaves = buildPlants(air, ROSETTE, spotList, light, {isFine: false, tones: [0xffffff, 0xffffff], growing: 2.2, opening: [0.8, 3.2], world: SHORE});

  return {meshList: [...meshList, ...leaves.meshList], spotList, setLevels: leaves.setLevels};
}
