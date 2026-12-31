// The flowers of Orchard of Paper Moons, each built in another way: a moonflower that untwists on a climbing vine into one round white sheet, a spider lily whose
// narrow petals curl back under long arching threads, an iris of three domed and three hanging petals, and the upright cup of a magnolia for the tree.
import {AIR, NOISE, THROUGH_POOL} from "./papermoon-hill.js";
import {buildPlants} from "./plant-sheets.js";

const MOONS = 7, HEARTS = 13, HEADS = 7, IRISES = 3;
const chanceOf = (number) => (number * 0.618) % 1;

const KIND_DICT = {
  // A vine that winds up a crooked old stick. Its buds are twisted like an umbrella and open into round sheets with a star of five rays
  moonflower: {
    sheets: (fine) => [{kind: 0, rows: 24, cols: 8}, {kind: 1, rows: 90, cols: 6}, ...Array.from({length: HEARTS}, (_, number) => ({kind: 2, number, own: chanceOf(number + 3), rows: fine ? 14 : 8, cols: fine ? 10 : 6})),
      ...Array.from({length: MOONS}, (_, number) => [{kind: 3, number, own: chanceOf(number), rows: fine ? 30 : 16, cols: fine ? 60 : 30}, {kind: 4, number, own: chanceOf(number), rows: 5, cols: 8}]).flat()],
    place: `
      vec3 stickAt(float s) { return vec3(0.045 * sin(s * 5.0 + aOwn.z * 20.0) * s, s, 0.040 * sin(s * 4.0 + aOwn.z * 33.0) * s); }
      vec3 vineAt(float s) { float turn = s * 21.0 + aOwn.z * 6.0; return stickAt(s) + vec3(cos(turn), 0.0, sin(turn)) * (0.030 + 0.008 * sin(s * 17.0)); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stickAt(u * 1.03) + vec3(cos(a), 0.0, sin(a)) * mix(0.022, 0.012, u) * (1.0 + 0.25 * sin(u * 30.0 + a * 2.0));
        if (kind < 1.5) return vineAt(u * grown) + vec3(cos(a), 0.4 * sin(a), sin(a)) * mix(0.0085, 0.0030, u);
        if (kind < 2.5) {
          // leaves shaped like a heart, on thin stalks round the vine
          float s = 0.06 + 0.88 * number / ${(HEARTS - 1).toFixed(1)}, ripe = smoothstep(s, s + 0.16, grown * 1.18), turn = number * 2.399 + aOwn.z * 9.0, big = (0.115 + 0.05 * own) * ripe * (1.0 - 0.35 * s);
          vec3 out_ = vec3(cos(turn), 0.0, -abs(sin(turn)) * 0.55 - 0.08), side = normalize(vec3(-out_.z, 0.0, out_.x)); out_ = normalize(out_); vec3 foot = vineAt(s) + out_ * 0.055 * ripe + vec3(0.0, 0.015, 0.0);
          float wide = 0.62 * pow(max(sin(3.14159 * pow(u, 0.62)), 0.0), 0.75), nod = 0.55 + 0.25 * own + 0.05 * sin(time * 0.9 + number); float back = -0.17 * smoothstep(0.30, 0.0, u) * smoothstep(0.15, 0.7, abs(v));
          vec3 way = normalize(out_ * cos(nod) - vec3(0.0, sin(nod), 0.0)), up_ = cross(side, way); return foot + (way * (u + back - 0.10 * u * u) + side * v * wide + up_ * (0.20 * abs(v) * wide - 0.22 * u * u + 0.03 * sin(v * 9.0 + u * 7.0) * u)) * big;
        }
        // the flowers, one side of the vine after the other. Each looks another way and has a size and a stage of its own: alike and all turned to the eye, they look like a heap of balls from afar
        float lot = fract(sin(number * 12.9 + aOwn.z * 78.2) * 437.5), late = lot > 0.72 ? 0.30 + 0.35 * fract(lot * 7.0) : 1.0;
        float share = number / ${(MOONS - 1).toFixed(1)}, s = 0.20 + 0.76 * share, ripe = min(clamp(open_ * 1.9 - share * 0.75 - own * 0.15, 0.0, 1.0), late), big = mix(0.112, 0.070, share) * (0.62 + 0.62 * fract(lot * 3.7)) * smoothstep(s, s + 0.14, grown * 1.14), row = mod(number, 2.0) * 2.0 - 1.0;
        vec3 face = normalize(vec3(row * (0.45 + 0.75 * fract(lot * 5.3)) + 0.3 * (own - 0.5), 0.12 + 1.05 * (fract(lot * 11.0) - 0.42) + 0.03 * sin(time * 0.8 + number), 1.0)), first = normalize(cross(vec3(0.0, 1.0, 0.0), face)), second = cross(face, first), foot = vineAt(s) + vec3(row * 0.035, 0.0, 0.035);
        if (kind > 3.5) { float polar = u * 3.14159; return foot + (face * (0.94 + 0.13 * (1.0 - cos(polar))) + (first * cos(a) + second * sin(a)) * 0.122 * sin(polar) * (1.0 + 0.10 * sin(a * 9.0))) * big * smoothstep(0.3, 0.8, ripe); }
        float w = clamp((u - 0.42) / 0.58, 0.0, 1.0), tube = clamp(u / 0.42, 0.0, 1.0), ray = pow(abs(cos(a * 2.5)), 6.0), wave = 0.030 * sin(a * 10.0 + own * 9.0) * w * w;
        // shut, the sheet lies in five folds round its axis and is twisted; open, it is a flat round moon whose rim bends back a little
        float shut = (0.105 + 0.11 * sin(3.14159 * min(w * 1.15, 1.0)) * (1.0 - 0.45 * w)) * (0.62 + 0.38 * abs(cos(a * 2.5))) * (1.0 - 0.75 * w * w * w), wide = 0.10 + (0.93 + 0.055 * ray - 0.02 * abs(sin(a * 2.5))) * pow(w, 0.80);
        float far = w > 0.0 ? mix(shut, wide, ripe) : mix(0.060, 0.10, tube * tube), along = tube * 0.95 + (w > 0.0 ? mix(w * 1.05, 0.16 * sqrt(w) - 0.13 * w * w + wave + 0.035 * ray * w, ripe) : 0.0), turn = a + (1.0 - ripe) * w * 3.2 + 0.12 * ripe * w;
        return foot + (face * along + (first * cos(turn) + second * sin(turn)) * far) * big;
      }`,
    paint: `
      float a = v * 3.14159;
      if (vPart.x < 0.5) own = mix(vec3(0.16, 0.14, 0.13), vec3(0.34, 0.32, 0.31), noise2(vec2(v * 7.0, u * 60.0))) * 0.8;
      else if (vPart.x < 1.5) { own = mix(vec3(0.13, 0.19, 0.10), vec3(0.20, 0.30, 0.14), u); gloss = 0.2; }
      else if (vPart.x < 2.5) {
        float vein = smoothstep(0.10, 0.0, abs(v)) + smoothstep(0.16, 0.02, abs(fract(u * 5.0 - abs(v) * 1.6) - 0.5)) * 0.6; own = mix(vec3(0.045, 0.13, 0.085), vec3(0.11, 0.25, 0.13), own_) * (1.0 + 0.55 * vein * near_) * (isBack ? 1.35 : 1.0); thin = 0.45; gloss = 0.35;
      } else if (vPart.x < 3.5) {
        float w = clamp((u - 0.42) / 0.58, 0.0, 1.0), ray = pow(abs(cos(a * 2.5)), 14.0 - 9.0 * w), vein = smoothstep(0.35, 0.05, abs(fract(v * 40.0) - 0.5)) * smoothstep(0.1, 0.5, w);
        vec3 white = mix(vec3(0.95, 0.95, 0.92), tone, 0.22); own = mix(white * (1.0 - 0.07 * vein * near_), mix(vec3(0.84, 0.90, 0.62), white, 0.35), ray * (0.75 - 0.35 * w)); own = mix(own, vec3(0.86, 0.90, 0.52), smoothstep(0.30, 0.0, w)); if (isBack || u < 0.42) own = mix(own, vec3(0.52, 0.64, 0.36), ray * 0.8 + 0.25 * step(u, 0.42));
        own = mix(own, tone, smoothstep(0.38, 0.98, w) * (0.92 - 0.50 * ray));          // the star stays pale, and the sheet between its rays goes over into the flower's own colour
        // fine dots in rings, larger and closer towards the middle
        float ring = w * 15.0, row_ = floor(ring); vec2 spot = vec2(fract(v * 17.0 + 0.5 * mod(row_, 2.0)) - 0.5, fract(ring) - 0.5) * vec2(0.62 + 0.75 * w, 1.0);
        own = mix(own, tone * vec3(0.50, 0.22, 0.45), smoothstep(0.30, 0.20, length(spot) + 0.20 * w) * smoothstep(0.10, 0.18, w) * smoothstep(0.80, 0.55, w) * (1.0 - 0.6 * ray) * near_ * 0.85);
        own = mix(own, vec3(0.20, 0.32, 0.15), smoothstep(0.16, 0.05, u));          // the green cup it grows from
        own *= 0.80; thin = 0.85; shine = own * inside * (0.16 + 0.75 * exp(-w * 4.0));
      } else { own = mix(vec3(0.95, 0.62, 0.16), vec3(0.98, 0.88, 0.48), noise2(vec2(v * 14.0, u * 18.0))); shine = own * inside * 0.45; }`},
  // A bare stem with a wheel of seven flowers. Six petals curl back until their tips meet the stem, and six threads arch upward out of each flower
  spider: {
    sheets: (fine) => [{kind: 0, rows: 14, cols: 7}, ...Array.from({length: 5}, (_, number) => ({kind: 1, number, own: chanceOf(number), rows: 12, cols: 2})),
      ...Array.from({length: HEADS}, (_, head) => [{kind: 5, number: head * 8, own: chanceOf(head), rows: 4, cols: 5}, ...Array.from({length: 6}, (__, petal) => [{kind: 2, number: head * 8 + petal, own: chanceOf(head * 7 + petal), rows: fine ? 22 : 12, cols: fine ? 6 : 3},
        {kind: 3, number: head * 8 + petal, own: chanceOf(head * 5 + petal), rows: fine ? 12 : 7, cols: 1}, {kind: 4, number: head * 8 + petal, own: chanceOf(head * 5 + petal), rows: 3, cols: 4}]).flat()]).flat()],
    place: `
      vec3 stemAt(float s) { float sway = 0.030 * sin(time * 0.6 + aOwn.z * 30.0) * s * s; return vec3((0.07 * sin(aOwn.z * 40.0) + sway) * s * s, s * 0.76 * grown, (0.07 * cos(aOwn.z * 23.0) + sway * 0.6) * s * s); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.013, 0.010, u);
        if (kind < 1.5) { float turn = number / 5.0 * 6.283 + own; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.18, 1.5 + own, u) * (0.34 + 0.14 * own) * grown; return out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * 0.011 * leafWidth(u, 0.1, 0.5) * 1.3; }
        float head = floor(number / 8.0 + 0.01), petal = number - head * 8.0, round_ = head / ${HEADS.toFixed(1)} * 6.283 + aOwn.z * 5.0, ripe = clamp(open_ * 1.5 - fract(head * 0.382) * 0.5, 0.0, 1.0), big = mix(0.09, 0.215, ripe);
        vec3 aside = vec3(cos(round_), 0.0, sin(round_)), top = stemAt(1.0), axis = normalize(aside * mix(0.30, 0.95, ripe) + vec3(0.0, mix(1.0, 0.42, ripe), 0.0)), foot = top + axis * 0.055;
        if (kind > 4.5) return mix(top, foot, u) + (normalize(cross(axis, vec3(0.0, 1.0, 0.01))) * cos(a) + axis.yzx * sin(a)) * 0.005 * (1.0 + 0.6 * u);
        vec3 first = normalize(cross(axis, vec3(0.0, 1.0, 0.01))), second = cross(axis, first); float angle = petal / 6.0 * 6.283 + 0.5236; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        if (kind < 2.5) {
          float lean = mix(0.04, 0.42 + 0.15 * own, ripe), bend = mix(0.05, 1.45 + 0.75 * own, ripe * ripe) * mix(1.0, 0.40 + 0.85 * u, ripe); vec2 at = arc(lean, bend, u) * mix(1.05, 1.45, own); float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t);
          float wide = 0.060 * leafWidth(u, 0.35, 0.40) * 1.45, ripple = 0.020 * sin(u * 34.0 + own * 9.0 + v * 1.2) * abs(v) * ripe * smoothstep(0.05, 0.3, u);
          return foot + (axis * at.x + way * at.y + side * v * wide + inner * (ripple + 0.35 * v * v * wide)) * big;
        }
        // the threads leave along the axis and rise in a wide arch, longer than the petals
        float reach = (1.55 + 0.35 * own) * mix(0.35, 1.0, ripe), s = kind < 3.5 ? u : 1.0; vec3 at = axis * reach * s * (1.0 - 0.12 * s) + way * 0.26 * s * ripe + vec3(0.0, 0.62 * s * s * ripe + 0.02 * sin(time * 1.3 + number) * s, 0.0);
        if (kind < 3.5) return foot + (at + side * v * mix(0.0065, 0.0030, u)) * big;
        float polar = u * 3.14159; return foot + (at + side * -cos(polar) * 0.075 + (way * cos(a) + vec3(0.0, 1.0, 0.0) * sin(a)) * sin(polar) * 0.022) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.17, 0.27, 0.13), vec3(0.24, 0.24, 0.12), u);
      else if (vPart.x < 1.5) { own = mix(vec3(0.06, 0.15, 0.09), vec3(0.13, 0.25, 0.13), u) * (1.0 + 0.4 * smoothstep(0.3, 0.0, abs(v))); thin = 0.2; }
      else if (vPart.x < 2.5) { float keel = smoothstep(0.22, 0.03, abs(v)); own = mix(tone, mix(tone, vec3(1.0, 0.97, 0.88), 0.75), smoothstep(0.35, 1.0, abs(v) * 0.6 + u * 0.5)) * (1.0 - 0.22 * keel); own *= 0.80; thin = 0.65; gloss = 0.4; shine = own * inside * (0.12 + 0.55 * exp(-u * 3.0)); }
      else if (vPart.x < 3.5) { own = mix(tone, vec3(1.0, 0.95, 0.80), 0.45); shine = own * inside * (0.20 + 0.35 * u); }
      else if (vPart.x < 4.5) { own = vec3(0.62, 0.34, 0.10); shine = vec3(1.0, 0.80, 0.42) * inside * 0.30; }
      else own = vec3(0.22, 0.30, 0.13);`},
  // Sword leaves in a fan, and three flowers: three petals stand up and close to a dome, three hang down and carry a golden beard
  iris: {
    sheets: (fine) => [{kind: 0, rows: 16, cols: 7}, ...Array.from({length: 7}, (_, number) => ({kind: 1, number, own: chanceOf(number), rows: 16, cols: 4})),
      ...Array.from({length: IRISES}, (_, bloom) => [{kind: 3, number: bloom * 12, own: 0, rows: 8, cols: 6}, ...Array.from({length: 9}, (__, petal) => ({kind: 2, number: bloom * 12 + petal, own: chanceOf(bloom * 11 + petal), rows: fine ? 24 : 12, cols: fine ? 18 : 8}))]).flat()],
    place: `
      vec3 stemAt(float s) { float sway = 0.020 * sin(time * 0.5 + aOwn.z * 30.0) * s * s; return vec3(0.05 * sin(s * 3.0 + aOwn.z * 9.0) * s + sway, s * 0.80 * grown, 0.04 * sin(s * 2.0) * s + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind < 0.5) return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.014, 0.010, u);
        if (kind < 1.5) {
          float fan = (number - 3.0) / 3.0; vec3 way = normalize(vec3(fan * 0.62, 1.0, 0.18 * (own - 0.5))); float long_ = (0.62 - 0.18 * abs(fan) + 0.12 * own) * grown, droop = 0.16 * u * u * u * fan;
          return vec3(fan * 0.045, 0.0, -0.02) + way * u * long_ + vec3(droop, -abs(droop) * 0.7, 0.0) + vec3(1.0, -fan * 0.5, 0.25) * v * 0.024 * leafWidth(u, 0.05, 0.42) * 1.1 + vec3(0.0, 0.0, 1.0) * 0.006 * (1.0 - v * v);
        }
        float bloom = floor(number / 12.0 + 0.01), petal = number - bloom * 12.0, side_ = bloom < 0.5 ? 0.0 : bloom < 1.5 ? 1.0 : -1.0, s = bloom < 0.5 ? 1.0 : bloom < 1.5 ? 0.72 : 0.50, ripe = clamp(open_ * 1.7 - bloom * 0.35, 0.0, 1.0), big = mix(0.062, 0.150 - 0.012 * bloom, ripe);
        vec3 hook = stemAt(s), foot = hook + vec3(side_ * 0.115, 0.075, 0.02) * abs(side_) * grown; if (kind > 2.5) { vec3 at = mix(hook, foot + vec3(0.0, 0.01, 0.0), u); at.x -= side_ * 0.03 * sin(u * 3.14159) * -1.0; return at + vec3(cos(a), 0.0, sin(a)) * mix(0.008, 0.017, smoothstep(0.3, 1.0, u)); }
        vec3 axis = normalize(vec3(side_ * 0.30, 1.0, 0.08)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); foot += axis * 0.012;
        // 0 to 2 hang, 3 to 5 stand, 6 to 8 are the short arches over the beard
        u = 1.0 - pow(1.0 - u, 1.7);          // more points near the tip, so that its edge is round
        float group = floor(petal / 3.0 + 0.01), one = petal - group * 3.0, angle = one * 2.0944 - 1.571 + (group > 0.5 && group < 1.5 ? 1.0472 : 0.0) + aOwn.z * 0.5; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        float lean, bend, long_, wide, cup, frill;
        if (group < 0.5) { lean = mix(0.10, 0.95, ripe); bend = mix(-0.10, 2.35 + 0.25 * own, ripe); long_ = 1.28; wide = 0.50 * (0.42 * exp(-pow((u - 0.12) * 5.0, 2.0)) + 1.55 * leafWidth(u, 1.35, 0.30)); cup = -0.34; frill = 0.085; }
        else if (group < 1.5) { lean = mix(0.12, 0.88, ripe); bend = mix(-0.20, -1.55, ripe); long_ = 1.12; wide = 0.50 * (0.30 * exp(-pow((u - 0.10) * 5.0, 2.0)) + 1.62 * leafWidth(u, 1.05, 0.30)); cup = 0.62; frill = 0.070; }
        else { lean = mix(0.08, 0.78, ripe); bend = mix(0.0, 0.42, ripe); long_ = 0.56; wide = 0.13 * leafWidth(u, 0.45, 0.22) * 1.3; cup = -0.8; frill = 0.05; }
        vec2 at = arc(lean, bend, u) * long_; float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t); wide *= mix(0.30, 1.0, ripe);
        float edge = pow(abs(v), 2.5) * smoothstep(0.15, 0.7, u) * ripe, ruffle = frill * edge * (sin(u * 17.0 + own * 20.0 + sign(v) * 1.3) + 0.45 * sin(u * 39.0 + own * 7.0 + v * 3.0)) + 0.035 * smoothstep(0.75, 1.0, u) * sin(v * 9.0 + own * 11.0) * ripe;
        return foot + (axis * at.x + way * at.y + side * v * wide + inner * (cup * v * v * wide + ruffle)) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.15, 0.26, 0.14), vec3(0.20, 0.31, 0.18), u);
      else if (vPart.x < 1.5) { own = mix(vec3(0.07, 0.17, 0.13), vec3(0.17, 0.31, 0.24), u * 0.6 + 0.4 * own_) * (0.88 + 0.16 * sin(v * 26.0) * near_); thin = 0.35; gloss = 0.15; }
      else if (vPart.x < 2.5) {
        float petal = mod(vNumber + 0.01, 12.0), stands = step(2.5, petal) * step(petal, 5.5), arch = step(5.5, petal), hangs = 1.0 - stands - arch;
        // veins that fork from the middle line to the edge
        float fork = fract(v * 6.5 * (1.15 - 0.55 * u) + sign(v) * u * 1.2 + 0.10 * noise2(vec2(u * 9.0, v * 6.0))), vein = smoothstep(0.24, 0.03, abs(fork - 0.5)) * smoothstep(0.98, 0.45, u);
        vec3 deep = tone0, pale = tone1; own = mix(deep, mix(deep, vec3(0.90, 0.86, 1.0), 0.38), smoothstep(0.55, 1.0, abs(v)) * 0.8 + 0.3 * u * 0.3); own = mix(own, mix(pale, vec3(1.0), 0.15) * (1.0 - 0.10 * u), stands); own = mix(own, mix(pale, vec3(1.0, 0.95, 0.80), 0.5), arch);
        own *= 1.0 - (0.42 * hangs + 0.16 * stands) * vein * near_;
        // a white throat with dark stripes, and the beard on its middle line
        float throat = hangs * smoothstep(0.44, 0.10, u + abs(v) * 0.16); own = mix(own, mix(vec3(0.97, 0.94, 0.86), deep * 0.55, vein * 0.85), throat);
        float hair = smoothstep(0.20, 0.09, abs(v) + 0.07 * noise2(vec2(v * 40.0, u * 60.0))) * smoothstep(0.52, 0.40, u) * smoothstep(0.02, 0.08, u) * hangs * (isBack ? 0.0 : 1.0); own = mix(own, mix(vec3(0.98, 0.62, 0.10), vec3(1.0, 0.86, 0.36), noise2(vec2(v * 60.0, u * 90.0))), hair);
        own *= 0.86; thin = 0.80; shine = own * inside * (0.10 + 0.42 * exp(-u * 2.6) + 0.45 * hair);
      } else { own = mix(vec3(0.17, 0.28, 0.15), vec3(0.42, 0.40, 0.30), smoothstep(0.45, 0.9, u)); }`},
  // The cup of a magnolia: nine thick petals like spoons, in three rings, that stand upright on a furry bud scale. `spotList` places one on each twig
  magnolia: {
    sheets: (fine) => [{kind: 0, rows: 6, cols: 8}, {kind: 2, rows: 8, cols: 8}, ...Array.from({length: 9}, (_, number) => ({kind: 1, number, own: chanceOf(number + 1), rows: fine ? 12 : 6, cols: fine ? 8 : 4}))],
    place: `
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, nod = 0.25 * (fract(aOwn.z * 17.0) - 0.5) + 0.03 * sin(time * 0.8 + aOwn.z * 40.0); vec3 axis = normalize(vec3(nod, 1.0, 0.20 * (fract(aOwn.z * 31.0) - 0.5))), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first);
        if (kind < 0.5) return axis * (u * 0.20 - 0.10) + (first * cos(a) + second * sin(a)) * 0.075 * sqrt(max(1.0 - u * u * 0.8, 0.0)) * smoothstep(-0.1, 0.3, u) * grown;
        if (kind > 1.5) return axis * (0.08 + u * 0.36) + (first * cos(a) + second * sin(a)) * 0.055 * sin(3.14159 * min(u * 0.85 + 0.15, 1.0)) * grown;
        u = 1.0 - pow(1.0 - u, 1.8);
        float ring = floor(number / 3.0 + 0.01) / 2.0, turn = number * 2.0944 + ring * 2.1 + own * 0.3, ripe = clamp(open_ * (1.35 + 0.0) - ring * 0.35 + (own - 0.5) * 0.15, 0.0, 1.0); vec3 way = first * cos(turn) + second * sin(turn), side = cross(axis, way);
        float lean = mix(0.62, mix(1.22, 0.62, ring), ripe), bend = mix(-1.18, mix(-1.05, -0.80, ring), ripe); vec2 at = arc(lean, bend, u) * mix(1.02, 0.90, ring) * mix(0.45, 1.0, grown); float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t);
        // the outer ones fall open over their tips
        float fall = (1.0 - ring) * ripe * 0.42 * smoothstep(0.45, 1.0, u) * own, wide = 0.37 * leafWidth(u, 0.62, 0.50) * 2.15 * mix(0.55, 1.0, grown);
        return axis * 0.05 + axis * at.x + way * (at.y + 0.03) + side * v * wide + inner * (v * v * wide * 0.62 + 0.02 * sin(v * 5.0 + own * 9.0) * u) + (way - axis * 0.9) * fall;
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.26, 0.24, 0.17), vec3(0.42, 0.41, 0.32), noise2(vec2(v * 40.0, u * 26.0)));
      else if (vPart.x < 1.5) {
        // cream inside, a flush of violet that climbs in fine lines from the foot of the outer side
        float line = mix(0.5, 0.5 + 0.5 * sin(v * 26.0 + 2.0 * noise2(vec2(v * 4.0, u * 3.0))), 0.12 + 0.55 * near_ * near_), flush = smoothstep(0.80 + 0.12 * line, 0.0, u) * (isBack ? 0.20 : 1.0); vec3 cream = vec3(0.98, 0.95, 0.88);
        own = mix(cream, tone, flush * (0.55 + 0.30 * line)) * (1.0 - 0.06 * line * near_); own *= 0.80; thin = 0.55; gloss = 0.25; shine = own * inside * (0.12 + 0.40 * exp(-u * 2.2));
        own *= mix(0.42, 1.0, smoothstep(0.0, 0.75, u)) * (isBack ? 0.72 : 1.0);          // deep in the cup and at its foot it is darker
      } else { own = mix(vec3(0.45, 0.52, 0.24), vec3(0.86, 0.70, 0.36), step(0.35, u) * noise2(vec2(v * 16.0, u * 22.0))); shine = own * inside * 0.45; }`},
};

// The light of the hill: blue from the sky, warm from the paper moons, and what of it goes through a thin petal
const HILL = {code: `${NOISE} ${AIR} ${THROUGH_POOL}`, order: -5, hide: "if (isInPool(vWorld) != (flip < 0.0)) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0); float high = 0.75 + 0.45 * smoothstep(0.5, 6.0, at.y); own *= 1.0 - 0.62 * dawn;                 // pale petals would burn out in the morning sun
  vec3 colour = lightIt(own * 1.25, up_, at, high) + lightIt(own, -up_, at, high) * thin * 0.7 + own * (skyLow * 0.30 + warmColour * 0.05 * glow) + shine;
  colour += gloss * mix(skyLow, warmColour, 0.35) * pow(max(dot(n, normalize(view + vec3(0.0, flip, 0.0))), 0.0), 34.0) * 0.55;`};

// `kind`: moonflower, spider, iris or magnolia. What `spotList` holds and what comes back stands at buildPlants
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, light, {...more, world: HILL});
// A flower turns its face, the local z, to the place (toX, toZ)
export const faceTo = (x, z, toX, toZ) => Math.atan2(-(toX - x), toZ - z);
