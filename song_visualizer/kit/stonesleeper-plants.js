// The plants of The Mountain Turns in Its Sleep: gentians, deep blue trumpets that open and shut with the giant's breath; edelweiss, stars of white felt; pasque flowers, furry violet bells
// that become heads of silver hair; and the larch, whose soft needles turn golden.
import * as THREE from "three";
import {AIR, NOISE} from "./stonesleeper-air.js";
import {THROUGH_LAKE} from "./stonesleeper-land.js";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {buildRandom} from "./song.js";

const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();
const TRUMPETS = 3, STARS = 3, BELLS = 4;

const KIND_DICT = {
  // A cushion of pointed leaves flat on the ground, and three trumpets on short stems that look at the sky. Shut, a trumpet is a screw of five folds
  gentian: {
    sheets: (fine) => [...rangeOf(14, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: fine ? 16 : 8, cols: fine ? 8 : 4}]), ...rangeOf(TRUMPETS, (one) => [{kind: 1, number: one * 100, own: chanceOf(one), rows: 6, cols: 6}, {kind: 2, number: one * 100, own: chanceOf(one), rows: fine ? 40 : 18, cols: fine ? 80 : 40},
      ...rangeOf(5, (cup) => [{kind: 3, number: one * 100 + cup, own: chanceOf(cup), rows: 8, cols: 4}]), {kind: 4, number: one * 100, own: 0.5, rows: 10, cols: 10}])],
    place: `
      uniform float wind;
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) { float turn = number * 2.39996 + aOwn.z * 6.0, rank = number / 14.0; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(mix(1.35, 0.55, rank), 0.35, u) * (0.36 - 0.10 * rank) * grown; float wide = 0.075 * leafWidth(u, 0.45, 0.60) * 1.9; return vec3(0.0, 0.02 + at.x, 0.0) + out_ * at.y + side * v * wide * grown + vec3(0.0, 0.05 * abs(v) * wide * 8.0, 0.0) * grown; }
        float flower = floor(number / 100.0 + 0.001), one = number - flower * 100.0, turn0 = flower * 2.1 + aOwn.z * 6.0, sway = wind * 0.02 * sin(time * 1.3 + aOwn.z * 30.0 + flower); vec3 foot = vec3(cos(turn0), 0.0, sin(turn0)) * 0.10 * step(0.5, flower), axis = normalize(vec3(cos(turn0) * 0.30 * (0.3 + flower * 0.35) + sway, 1.0, sin(turn0) * 0.30 * (0.3 + flower * 0.35) + 0.20)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); float high = (0.20 + 0.07 * own) * grown;
        if (kind < 1.5) return foot + axis * high * u + (first * cos(a) + second * sin(a)) * 0.018; vec3 top = foot + axis * high; float big = 0.62 * smoothstep(0.35, 1.0, grown) * (0.90 + 0.2 * own);
        if (kind > 3.5) { float r = u < 0.8 ? 0.016 : 0.016 + 0.040 * sin((u - 0.8) / 0.2 * 2.6); return top + (axis * (0.10 + 0.62 * u) + (first * cos(a) + second * sin(a)) * r) * big; }
        if (kind > 2.5) { float turn = one / 5.0 * 6.28318; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); return top + (axis * (-0.02 + 0.36 * u) + out_ * (0.095 + 0.045 * u + 0.04 * u * u) + side * v * 0.055 * (1.0 - u * u)) * big; }
        // the trumpet: a long bell that widens slowly, five pointed lobes that fold back, and a small tooth between each two
        float ripe = open_, five = cos(a * 5.0), lobe = 0.5 + 0.5 * five, edge = smoothstep(0.70, 1.0, u), fold = 1.0 - 0.055 * (1.0 - lobe) * smoothstep(0.1, 0.6, u), twist = a + (1.0 - ripe) * 2.6 * u * u;
        float bell = 0.075 + 0.125 * smoothstep(0.0, 0.55, u) + 0.020 * u, tip = pow(lobe, 0.55) * (1.0 - 0.35 * pow(abs(sin(a * 2.5)), 6.0)), flare = edge * (0.10 + 0.27 * tip) * ripe, shut = mix(1.0, 0.16, smoothstep(0.55, 1.0, u)) * (1.0 + 0.18 * five * smoothstep(0.3, 0.8, u)); float r = mix(bell * 0.92 * shut, bell * fold + flare, ripe), rise = min(u, 0.80) * 0.95 + (u > 0.8 ? mix((u - 0.8) * 1.1, sin((u - 0.8) * 5.0 * 1.9) * 0.10 * (0.4 + 0.9 * tip) - 0.05 * tip * (u - 0.8) * 5.0, ripe) : 0.0);
        return top + (axis * rise + (first * cos(twist) + second * sin(twist)) * r) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) { float rib = smoothstep(0.10, 0.02, abs(v)), side_ = smoothstep(0.10, 0.03, abs(abs(v) - 0.5)) * near_; own = mix(vec3(0.09, 0.22, 0.06), vec3(0.32, 0.48, 0.16), 0.55 * u + 0.4 * own_); own = mix(own, vec3(0.58, 0.68, 0.36), max(rib, side_ * 0.4) * 0.5); thin = 0.35; gloss = 0.45; }
      else if (vPart.x < 1.5) { own = mix(vec3(0.24, 0.36, 0.14), vec3(0.34, 0.28, 0.30), u); thin = 0.2; }
      else if (vPart.x < 2.5) {
        // deep blue, darker along five stripes outside, pale and full of green dots in the throat
        float five = cos(v * 15.70796), stripe = smoothstep(0.55, 0.95, -five) * (1.0 - smoothstep(0.75, 0.95, u)); own = mix(tone * 0.55, tone * 1.05, smoothstep(0.15, 0.95, u)); own = mix(own, vec3(0.16, 0.24, 0.20), stripe * 0.75 * (isBack ? 0.3 : 1.0));
        if (isBack) { float dot_ = smoothstep(0.42, 0.20, length(fract(vec2(v * 24.0, u * 15.0 + 0.5 * mod(floor(v * 24.0), 2.0))) - 0.5)) * smoothstep(0.86, 0.70, u) * smoothstep(-0.2, 0.7, five); own = mix(own, vec3(0.62, 0.72, 0.80), smoothstep(0.72, 0.25, u) * 0.55); own = mix(own, vec3(0.12, 0.34, 0.16), dot_ * near_); }
        own *= 0.92 + 0.12 * noise2(vec2(v * 60.0, u * 6.0)); thin = 0.75; gloss = 0.18; shine = tone * (0.03 + 0.75 * vLevel) * smoothstep(0.3, 1.0, u) * vOpen;
      }
      else if (vPart.x < 3.5) { own = mix(vec3(0.20, 0.34, 0.12), vec3(0.34, 0.24, 0.30), u); thin = 0.3; }
      else own = mix(vec3(0.70, 0.78, 0.62), vec3(0.98, 0.96, 0.84), smoothstep(0.75, 0.85, u));`},
  // Three stems full of felt with narrow leaves; on each a star of uneven woolly leaves round seven small yellow heads
  edelweiss: {
    sheets: (fine) => [...rangeOf(12, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: 12, cols: 4}]), ...rangeOf(STARS, (star) => [{kind: 1, number: star * 100, own: chanceOf(star), rows: 12, cols: 6}, ...rangeOf(6, (leaf) => [{kind: 2, number: star * 100 + leaf, own: chanceOf(leaf * 3 + star), rows: 10, cols: 4}]),
      ...rangeOf(15, (ray) => [{kind: 3, number: star * 100 + ray, own: chanceOf(ray * 5 + star), rows: fine ? 22 : 9, cols: fine ? 10 : 4}]), ...rangeOf(7, (head) => [{kind: 4, number: star * 100 + head, own: chanceOf(head), rows: 10, cols: 12}]), ...(fine ? rangeOf(90, (hair) => [{kind: 5, number: star * 100 + hair, own: chanceOf(hair * 7), rows: 3, cols: 1}]) : [])])],
    place: `
      uniform float wind;
      vec3 stemAt(float star, float s) { float turn = star * 2.2 + aOwn.z * 7.0, sway = wind * (0.030 * sin(time * 1.1 + aOwn.z * 30.0 + star) + 0.010 * sin(time * 2.7 + star * 2.0)) * s * s; return vec3(cos(turn) * (0.05 + 0.16 * s) * (0.4 + 0.5 * star) + sway, s * (0.86 - 0.17 * star) * grown, sin(turn) * (0.05 + 0.16 * s) * (0.4 + 0.5 * star) + sway * 0.5 + 0.06 * s * s); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) { float turn = number * 2.39996 + aOwn.z * 5.0; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.75 + 0.4 * own, 0.7, u) * (0.30 + 0.12 * own) * grown; return vec3(0.0, at.x, 0.0) + out_ * at.y + side * v * 0.045 * leafWidth(u, 0.35, 0.45) * 1.6 * grown; }
        float star = floor(number / 100.0 + 0.001), one = number - star * 100.0; if (kind < 1.5) return stemAt(star, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.022, 0.016, u);
        if (kind < 2.5) { float s = 0.18 + 0.68 * one / 6.0, turn = one * 2.39996 + star; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.55, 1.0, u) * (0.24 - 0.12 * s) * grown; return stemAt(star, s) + vec3(0.0, at.x, 0.0) + out_ * at.y + side * v * 0.026 * (1.0 - u * u) * grown; }
        vec3 top = stemAt(star, 1.0), axis = normalize(vec3(0.10 * cos(star * 2.2 + aOwn.z * 7.0), 0.62, 0.78)), first = normalize(cross(vec3(0.0, 1.0, 0.0), axis)), second = cross(axis, first); float big = 0.235 * smoothstep(0.5, 1.0, grown) * (1.0 - 0.10 * star), late = clamp(open_ * 1.25 - 0.12 * star, 0.0, 1.0);
        if (kind < 3.5) {
          // the woolly rays: long and short ones by turns, thick, with a rounded edge; the outer row lies below the inner one
          float row = step(8.5, one), turn = (one - row * 9.0) / mix(9.0, 6.0, row) * 6.28318 + 0.35 * row + 0.22 * (own - 0.5) + star; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); float long_ = mix(0.80 + 0.36 * fract(own * 7.0), 0.52 + 0.16 * own, row); vec2 at = arc(mix(0.10, 1.38 - 0.28 * row + 0.12 * (own - 0.5), late), mix(0.3, 0.30 + 0.25 * own, late), u) * long_; float t = 1.3 + 0.3 * u, wide = 0.215 * leafWidth(u, 0.30, 0.42) * 1.45;
          return top + (axis * (at.x + 0.04 * row - 0.05 * v * v * wide * 6.0 + 0.012 * sin(u * 9.0 + own * 20.0)) + out_ * (0.10 + at.y) + side * v * wide) * big;
        }
        if (kind < 4.5) { float turn = one * 1.0472, far = one > 5.5 ? 0.0 : 0.185; vec3 heart = first * cos(turn) * far + second * sin(turn) * far + axis * (one > 5.5 ? 0.11 : 0.06); float r = 0.098 * sin(1.5708 * min(u * 1.15, 1.0)) * (1.0 + 0.10 * cos(a * 9.0) * step(0.5, u)); return top + (heart + axis * 0.085 * cos(u * 1.7) + (first * cos(a) + second * sin(a)) * r) * big * smoothstep(0.1, 0.5, late + 0.2); }
        float turn = one * 2.39996, far = 0.25 + 0.75 * fract(one * 0.381); vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); return top + (out_ * (far * late * 0.92 + 0.10 * u * sin(own * 40.0)) + axis * (0.05 + 0.10 * u - 0.10 * far) + side * (0.10 * u * cos(own * 50.0) + v * 0.0028)) * big * step(0.5, late);
      }`,
    paint: `
      float felt = near_ * (noise2(vec2(v * 22.0 + own_ * 40.0, u * 34.0)) * 0.6 + noise2(vec2(v * 60.0, u * 80.0 + own_ * 9.0)) * 0.4 - 0.5);
      if (vPart.x < 0.5) { own = mix(vec3(0.30, 0.38, 0.24), vec3(0.62, 0.67, 0.54), 0.4 * u + 0.4 * own_ + 0.4 * felt); thin = 0.3; }
      else if (vPart.x < 1.5) { own = mix(vec3(0.42, 0.46, 0.36), vec3(0.80, 0.82, 0.74), u + 0.5 * felt); thin = 0.2; }
      else if (vPart.x < 2.5) { own = mix(vec3(0.46, 0.52, 0.38), vec3(0.76, 0.79, 0.68), u + 0.5 * felt); thin = 0.4; }
      else if (vPart.x < 3.5) { float rib = smoothstep(0.16, 0.03, abs(v)) * near_; own = mix(vec3(0.70, 0.74, 0.58), vec3(0.96, 0.96, 0.92), smoothstep(0.02, 0.40, u)) * (0.94 + 0.34 * felt); own *= 1.0 - 0.10 * rib * (1.0 - u); if (isBack) own = mix(own, vec3(0.62, 0.67, 0.52), 0.35); own = mix(own, vec3(1.0, 0.99, 0.95), smoothstep(0.75, 1.0, abs(v)) * 0.5); thin = 0.55; shine = vec3(1.0, 0.95, 0.82) * vLevel * 0.45 * smoothstep(0.1, 0.8, u); }
      else if (vPart.x < 4.5) { float seat = noise2(vec2(v * 18.0 + own_ * 9.0, u * 14.0)); own = mix(vec3(0.62, 0.58, 0.36), mix(vec3(0.94, 0.78, 0.26), vec3(0.46, 0.34, 0.16), smoothstep(0.52, 0.72, seat)), smoothstep(0.75, 0.35, u)); }
      else { own = vec3(0.98, 0.98, 0.95); thin = 0.8; }`},
  // Feathered leaves and furry stems; a violet bell with six pointed petals round a golden middle. A plant whose \`tone\` is over 0.5 goes on to a round head of long silver hair
  pasque: {
    sheets: (fine) => [...rangeOf(9, (leaf) => [{kind: 0, number: leaf, own: chanceOf(leaf), rows: fine ? 30 : 14, cols: fine ? 14 : 8}]), ...rangeOf(BELLS, (bell) => [{kind: 1, number: bell * 200, own: chanceOf(bell), rows: 16, cols: 6}, ...rangeOf(12, (leaf) => [{kind: 2, number: bell * 200 + leaf, own: chanceOf(leaf), rows: 7, cols: 2}]),
      ...rangeOf(6, (petal) => [{kind: 3, number: bell * 200 + petal, own: chanceOf(petal), rows: fine ? 20 : 9, cols: fine ? 12 : 6}]), {kind: 4, number: bell * 200, own: 0.5, rows: 8, cols: 14}, ...rangeOf(fine ? 60 : 22, (thread) => [{kind: 5, number: bell * 200 + thread * (fine ? 1 : 60 / 22), own: chanceOf(thread), rows: 5, cols: 2}]),
      ...rangeOf(fine ? 96 : 40, (plume) => [{kind: 6, number: bell * 200 + plume * (fine ? 1 : 2.4), own: chanceOf(plume), rows: fine ? 12 : 7, cols: fine ? 6 : 2}]), ...(fine ? rangeOf(70, (hair) => [{kind: 7, number: bell * 200 + hair, own: chanceOf(hair * 3), rows: 2, cols: 1}]) : [])])],
    place: `
      uniform float wind;
      vec3 stemAt(float bell, float s) { float turn = bell * 1.75 + aOwn.z * 8.0, ripe = smoothstep(0.62, 0.9, open_) * step(0.5, aOwn.w), high = (0.80 - 0.11 * bell + 0.16 * ripe) * grown, sway = wind * (0.045 * sin(time * 1.15 + aOwn.z * 30.0 + bell) + 0.014 * sin(time * 2.8 + bell * 2.0)) * s * s, nod = (1.0 - ripe) * 0.20 * smoothstep(0.75, 1.0, s); return vec3(cos(turn) * (0.04 + 0.20 * s) + sway * 1.3, s * high - nod * 0.35 * grown, sin(turn) * (0.04 + 0.20 * s) + sway * 0.5 + nod * grown); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) { float turn = number * 2.39996 + aOwn.z * 5.0, teeth = abs(fract(u * 7.0) - 0.5) * 2.0; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.45 + 0.5 * own, 1.0, u) * (0.42 + 0.14 * own) * grown; float wide = 0.17 * sin(3.14159 * pow(u, 0.65)) * mix(1.0, 0.10, smoothstep(0.35, 0.60, teeth) * smoothstep(0.08, 0.20, abs(v))); return vec3(0.0, at.x + 0.10 * abs(v) * wide, 0.0) + out_ * (at.y + 0.30 * abs(v) * wide) + side * v * wide * grown; }
        float bell = floor(number / 200.0 + 0.001), one = number - bell * 200.0; if (kind < 1.5) return stemAt(bell, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.017, 0.012, u);
        vec3 top = stemAt(bell, 1.0), axis = normalize(top - stemAt(bell, 0.93) + vec3(0.0, 0.0001, 0.0)), first = normalize(cross(axis, vec3(1.0, 0.0, 0.017))), second = cross(axis, first); float late = clamp(open_ * 1.12 - 0.05 * bell, 0.0, 1.0), isOld = step(0.5, aOwn.w), wide_ = smoothstep(0.02, 0.42, late), gone = smoothstep(0.52, 0.62, late) * isOld, ball = smoothstep(0.58, 0.96, late) * isOld, big = 0.30 * smoothstep(0.5, 1.0, grown);
        if (kind < 2.5) { float turn = one / 12.0 * 6.28318; vec3 foot = stemAt(bell, 0.72), out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.35, 0.8, u) * 0.16 * grown; return foot + vec3(0.0, at.x, 0.0) + out_ * at.y + side * v * 0.011 * (1.0 - u); }
        if (kind < 3.5) { float inner_ = mod(one, 2.0), turn = one / 6.0 * 6.28318 + 0.1 * own; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); float lean = mix(0.22, 0.62, wide_), bend = mix(-0.35, 0.55, wide_); vec2 at = arc(lean, bend, u) * (1.0 - gone); float w = 0.36 * leafWidth(u, 0.36, 0.42) * 1.5, t = lean + bend * u; return top + (axis * (at.x - 0.03 * inner_ + 0.05 * u * u * u * wide_) + out_ * (0.10 + at.y) + side * v * w * (1.0 - gone) + (axis * sin(t) - out_ * cos(t)) * (0.16 * v * v * w * 2.6 + 0.012 * sin(v * 9.0 + u * 5.0) * u) * (1.0 - gone)) * big * (1.0 + 0.2 * wide_); }
        if (kind < 4.5) return top + (axis * (0.10 + 0.20 * cos(u * 1.7)) + (first * cos(a) + second * sin(a)) * 0.13 * sin(u * 1.5708)) * big;
        if (kind < 5.5) { float turn = one * 2.39996, rank = sqrt((one + 0.5) / 60.0); vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(0.15 + 0.95 * rank, 0.35, u) * (0.30 + 0.06 * own) * smoothstep(0.1, 0.4, late) * (1.0 - gone); return top + (axis * (0.06 + at.x) + out_ * (0.06 + 0.06 * rank + at.y) + side * v * mix(0.007, 0.030, smoothstep(0.80, 0.92, u)) * (1.0 - gone)) * big; }
        if (kind < 6.5) { float rise = 1.0 - 1.62 * (one + 0.5) / 96.0, turn = one * 2.39996, wide = sqrt(max(1.0 - rise * rise, 0.0)); vec3 way = axis * rise + (first * cos(turn) + second * sin(turn)) * wide, across = normalize(cross(way, axis + first * 0.017)), up_ = cross(across, way); float far = u * (0.85 + 0.35 * own) * ball, bent = u * u * (0.35 * sin(own * 30.0 + time * 0.9 * wind) * 0.8); return top + (axis * 0.10 + way * (0.05 + far) + up_ * bent * ball + across * (0.25 * u * u * cos(own * 50.0) * ball + v * 0.045 * (1.0 - 0.6 * u) * ball)) * big * step(0.001, ball); }
        float s = 0.10 + 0.88 * one / 70.0, turn = one * 2.39996; vec3 foot = stemAt(bell, s), out_ = vec3(cos(turn), 0.25, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); return foot + out_ * (0.010 + 0.050 * u) * grown + side * v * 0.0012;
      }`,
    paint: `
      if (vPart.x < 0.5) { own = mix(vec3(0.16, 0.28, 0.12), vec3(0.46, 0.56, 0.32), 0.5 * u + 0.4 * own_); own = mix(own, vec3(0.80, 0.84, 0.76), smoothstep(0.7, 1.0, abs(v)) * 0.35); thin = 0.5; }
      else if (vPart.x < 1.5) { own = mix(vec3(0.42, 0.34, 0.34), vec3(0.58, 0.62, 0.48), 1.0 - u); thin = 0.3; }
      else if (vPart.x < 2.5) { own = mix(vec3(0.40, 0.46, 0.32), vec3(0.78, 0.78, 0.72), u); thin = 0.7; }
      else if (vPart.x < 3.5) { float vein = smoothstep(0.30, 0.06, abs(fract(v * 4.5) - 0.5)) * near_, fur = noise2(vec2(v * 50.0, u * 9.0 + own_ * 30.0)); own = mix(tone * 0.72, tone * 1.10 + 0.03, u); own = mix(own, tone * 0.50, vein * 0.45); if (!isBack) own = mix(own, vec3(0.80, 0.76, 0.84), 0.22 + 0.30 * fur * near_); thin = 0.95; shine = tone * (0.03 + 0.8 * vLevel); }
      else if (vPart.x < 4.5) own = mix(vec3(0.62, 0.68, 0.28), vec3(0.40, 0.20, 0.34), smoothstep(0.35, 0.0, u));
      else if (vPart.x < 5.5) { own = mix(vec3(0.94, 0.88, 0.52), vec3(1.0, 0.74, 0.10), smoothstep(0.75, 0.88, u)); shine = vec3(1.0, 0.72, 0.16) * (0.06 + 0.5 * vLevel); }
      else if (vPart.x < 6.5) { if (abs(v) > 0.16 && fract(u * 17.0 + abs(v) * 1.6) > mix(0.60, 0.34, near_)) discard; own = mix(vec3(0.60, 0.46, 0.50), vec3(0.92, 0.92, 0.94), smoothstep(0.05, 0.4, u)) * (0.85 + 0.25 * own_); thin = 1.1; shine = vec3(1.0, 0.95, 0.90) * 0.6 * vLevel; }
      else { own = vec3(0.92, 0.92, 0.90); thin = 0.9; }`},
};

// The light on the alp. `gold` runs through every larch from the stage outwards
export const ALP = {code: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float gold;`, order: -5, hide: "if (flip < 0.0 && !isInLake(vWorld)) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), eye = view * vec3(1.0, flip, 1.0); vec3 colour = lightIt(own, up_, at) + throughIt(own, up_, at) * thin + own * inside * 0.04 + shine;
  colour += gloss * sunColour * sunOn(at) * pow(max(dot(up_, normalize(eye + sunWay)), 0.0), 34.0) * 0.45; colour += own * vLevel * 0.25;`};

// `kind`: gentian, edelweiss or pasque. What `spotList` holds and what comes back stands at buildPlants
const TONE_DICT = {gentian: [0x1c38d8, 0x3a4cf0], edelweiss: [0xffffff, 0xffffff], pasque: [0x8a4cc8, 0xa070e0]};
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {tones: TONE_DICT[kind], ...more, world: ALP});

// ---------- the larch ----------
// A tuft: soft short needles that spread from one bud like a small wheel; golden after the wave
const TUFT = {
  sheets: () => Array.from({length: 30}, (_, number) => ({kind: 1, number, own: chanceOf(number), rows: 4, cols: 1})),
  place: `
    uniform float wind;
    vec3 findPlace(float u, float v) {
      float own = aPart.y, turn = position.z * 2.39996, rank = sqrt((position.z + 0.5) / 30.0), shake = wind * (0.06 * sin(time * 2.3 + aOwn.z * 60.0) + 0.03 * sin(time * 4.1 + own * 40.0)); vec3 ahead = normalize(vec3(shake, 0.55, 0.8)), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up_ = cross(side, ahead), out_ = side * cos(turn) + up_ * sin(turn);
      float lean = mix(0.15, 1.45, rank) * mix(0.35, 1.0, open_); vec3 way = normalize(ahead * cos(lean) + out_ * sin(lean)), across = normalize(cross(way, vec3(0.31, 0.90, 0.17))); return (way * u * (0.80 + 0.30 * own) + ahead * 0.10 * u * u + across * v * 0.026 * (1.0 - 0.7 * u)) * grown;
    }`,
  paint: "float late = smoothstep(0.0, 2.6, gold - own_ * 0.5 - length(vWorld.xz) * 0.070 - 0.05 * abs(vWorld.y)); own = mix(tone * 0.70, tone * 1.15, u); own = mix(own, mix(vec3(0.86, 0.46, 0.06), vec3(1.0, 0.80, 0.24), u * 0.6 + 0.4 * own_), late); own = mix(own, vec3(0.90, 0.94, 0.99), smoothstep(0.55, 0.95, snow + 0.3 * up_y) * 0.7); thin = 0.9; shine = mix(vec3(0.30, 0.45, 0.15), vec3(1.0, 0.62, 0.14), late) * vLevel * 0.35; own *= 0.80 + 0.35 * own_;".replace("up_y", "(n.y - 0.6)"),
};

// A straight trunk; long thin boughs in loose layers that sink and lift their ends; hanging twigs full of tufts
function growLarch(seed, high) {
  const random = buildRandom(seed), boughList = [], tuftList = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grow = (from, way, long, thickAt, level, born, lift) => {
    const steps = [34, 20, 9][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), turn = V(0, 0, 0);
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps; pointList.push({at: at.clone(), thick: thickAt(share), born: born + share * [0.5, 0.3, 0.2][level]});
      turn.add(V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar([0.035, 0.16, 0.30][level])).multiplyScalar(0.70); heading.add(turn); heading.y += lift * (share - 0.35); heading.normalize(); at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level: Math.min(3, level ? level + 1 : 0), seed: random()});

    return pointList;
  };
  const trunk = grow(V(0, -0.6, 0), V(0.05, 1, 0.02), high * 1.03, (s) => high * (0.030 * (1 - s) ** 0.9 + 0.003 + 0.030 * Math.exp(-s * 20)), 0, 0, 0), BOUGHS = 58;
  for (let bough = 0; bough < BOUGHS; bough += 1) {
    const share = (bough + 0.5) / BOUGHS, start = trunk[Math.min(33, Math.round(5 + share * 28))], round = bough * 2.39996 + random() * 0.7, long = high * (0.33 * (1 - share) ** 0.75 + 0.035) * (0.75 + 0.5 * random());
    const main = grow(start.at, V(Math.cos(round), 0.12 - 0.35 * (1 - share), Math.sin(round)), long, (s) => Math.max(0.018, start.thick * 0.30 * (1 - 0.85 * s)), 1, start.born, 0.075);
    for (let spot = 5; spot <= 20; spot += 1) tuftList.push({at: main[spot].at, born: main[spot].born});
    for (let side = 0; side < 9; side += 1) {
      const place = main[4 + Math.round(side * 1.8)], next = main[Math.min(20, 5 + Math.round(side * 1.8))], along = next.at.clone().sub(place.at).normalize(), aside = V(-along.z, -0.25, along.x).multiplyScalar(side % 2 ? 1 : -1); aside.y = -0.28;
      const twig = grow(place.at, along.multiplyScalar(0.7).add(aside), long * (0.30 - 0.02 * side) * (0.7 + 0.6 * random()), (s) => 0.024 * (1 - 0.6 * s), 2, place.born, -0.02);
      for (const spot of [2, 3, 5, 6, 8, 9]) tuftList.push({at: twig[spot].at, born: twig[spot].born, isTip: spot === 9});
    }
  }

  return {boughList, tuftList};
}

export function buildLarch(air, light, {x, y = 0, z, high = 15, seed = 5, opens = [-40, 4]}) {
  const {boughList, tuftList} = growLarch(seed, high), random = buildRandom(seed + 4), geometry = buildWoodGeometry(boughList, {folds: 0.45, twist: 0.25}), size = high / 15;
  const wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, stand: {value: new THREE.Vector3(x, y, z)}, flip: {value: flip}, size: {value: size}}, side: THREE.DoubleSide,
      vertexShader: "uniform vec3 stand; uniform float flip; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore; void main() { vWorld = (position + stand) * vec3(1.0, flip, 1.0); vNormal_ = normal; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip, size; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() {
          if (flip < 0.0 && !isInLake(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - there), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
          // thick scales of grey and red bark, with pale green beards of lichen on the side of the weather
          vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w, vMore.x / size), bent = at + 0.25 * vec2(noise2(at * vec2(1.7, 1.4)), noise2(at * vec2(1.7, 1.4) + 9.0)), cell = vec2(bent.x * 2.4, bent.y * 1.9 + 0.5 * mod(floor(bent.x * 2.4), 2.0)), in_ = abs(fract(cell) - 0.5); float scale_ = smoothstep(0.50, 0.30, max(in_.x, in_.y)), own_ = hash2(floor(cell)), grain = noise2(at * vec2(16.0, 9.0)); vec3 own = mix(vec3(0.12, 0.07, 0.06), mix(vec3(0.36, 0.27, 0.23), vec3(0.54, 0.44, 0.38), own_), scale_ * (0.6 + 0.4 * grain)); own = mix(own, vec3(0.56, 0.62, 0.44), 0.55 * smoothstep(0.58, 0.76, noise2(at * vec2(1.6, 0.8) + 4.0) + 0.10 * grain));
          own = mix(own, vec3(0.88, 0.92, 0.98), smoothstep(0.35, 0.8, n.y) * smoothstep(0.35, 0.8, snow) * 0.9); n = normalize(n + 0.35 * vec3(noise2(at * 5.0) - 0.5, 0.0, noise2(at * 5.0 + 5.0) - 0.5)); float edge = pow(1.0 - abs(dot(n, view)), 3.0); gl_FragColor = vec4(intoAir(lightIt(own, n, there) + own * edge * 0.6 * skyLow, there), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  const needleList = tuftList.map(({at, born}) => ({x: x + at.x + (random() - 0.5) * 0.05, y: y + at.y + 0.02, z: z + at.z + (random() - 0.5) * 0.05, size: size * (0.34 + 0.16 * random()), turn: random() * 6.283, way: opens[0] + opens[1] * born, seed: random(), tone: random()}));
  const needles = buildPlants(air, TUFT, needleList, light, {isFine: false, tones: [0x5c8a34, 0x86ac4c], growing: 3, opening: [0.5, 3], world: ALP});

  return {meshList: [...wood, ...needles.meshList], spotList: needleList, setLevels: needles.setLevels, tuftList};
}
