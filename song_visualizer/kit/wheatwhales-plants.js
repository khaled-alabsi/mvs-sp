// The flowers of Whales Over the Wheat: a cornflower whose wheel is made of ragged funnels round a dark middle, a golden poppy whose four silk sheets unroll by day and shut at
// dusk (`light.shut`), and a vetch that winds up a stalk and hangs its small keeled blossoms out to one side.
import {buildPlants} from "./plant-sheets.js";
import {AIR, NOISE, THROUGH_FLOOR} from "./wheatwhales-land.js";

const HEADS = 3, CUPS = 3, SPIKES = 3;
const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();

const KIND_DICT = {
  // Grey green stems with narrow leaves. The bud is an egg of dark scales; out of it come ten funnels with teeth at their mouth, and thin dark tubes in the middle
  cornflower: {
    sheets: (fine) => [...rangeOf(HEADS, (head) => [{kind: 0, number: head * 100, own: chanceOf(head), rows: 16, cols: 6}, {kind: 4, number: head * 100, own: 0.5, rows: 14, cols: 16},
      ...rangeOf(10, (floret) => [{kind: 2, number: head * 100 + floret, own: chanceOf(head * 7 + floret), rows: fine ? 16 : 7, cols: fine ? 36 : 14}]),
      ...rangeOf(fine ? 9 : 5, (floret) => [{kind: 6, number: head * 100 + floret * (fine ? 1 : 1.8), own: chanceOf(head * 5 + floret), rows: fine ? 12 : 6, cols: fine ? 24 : 10}]),
      ...rangeOf(fine ? 30 : 14, (tube) => [{kind: 3, number: head * 100 + tube * (fine ? 1 : 2.1), own: chanceOf(tube * 3 + head), rows: 8, cols: 5}])]), ...rangeOf(16, (number) => [{kind: 1, number, own: chanceOf(number), rows: 12, cols: 4}])],
    place: `
      vec3 stemAt(float head, float s) {
        float lean = head < 0.5 ? 0.03 : head < 1.5 ? 0.20 : -0.22, high = head < 0.5 ? 0.90 : head < 1.5 ? 0.74 : 0.62, part_ = smoothstep(0.35, 1.0, s), sway = (0.026 * sin(time * 0.9 + head * 2.0 + aOwn.z * 30.0) + 0.010 * sin(time * 2.2 + head)) * s * s;
        return vec3(0.02 * sin(s * 5.0 + aOwn.z * 9.0) * s + lean * part_ + sway, s * high * grown, 0.04 * sin(s * 3.0 + aOwn.z * 20.0) * s + 0.06 * part_ * sin(head * 2.4) + sway * 0.5);
      }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if (kind > 0.5 && kind < 1.5) {
          // narrow leaves, long at the foot and short near the flower
          float s = 0.04 + 0.80 * number / 15.0, ripe = smoothstep(s, s + 0.2, grown * 1.12), turn = number * 2.399 + aOwn.z * 9.0, big = (0.34 - 0.22 * s) * (0.8 + 0.4 * own) * ripe; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.45 + 0.3 * own, 1.1, u);
          return stemAt(mod(number, 3.0), s) + (out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * 0.075 * leafWidth(u, 0.4, 0.7) * 1.7 + vec3(0.0, 0.03 * abs(v), 0.0) + side * 0.05 * sin(u * 5.0 + number)) * big;
        }
        float head = floor(number / 100.0 + 0.001), one = number - head * 100.0, ripe = clamp(open_ * 1.5 - head * 0.25, 0.0, 1.0), big = mix(0.080, 0.135 - 0.012 * head, ripe) * smoothstep(0.70, 1.0, grown);
        if (kind < 0.5) return stemAt(head, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.0080, 0.0050, u);
        vec3 top = stemAt(head, 1.0), axis = normalize(vec3((head < 0.5 ? 0.06 : head < 1.5 ? 0.42 : -0.42) + 0.04 * sin(time * 0.7 + head), 0.72, 0.70)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first);
        if (kind > 3.5 && kind < 4.5) { float wide = 0.29 * pow(sin(3.14159 * pow(u, 0.62) * 0.86), 0.8) + 0.012, scale = 0.018 * fract(u * 6.0 + 0.5 * step(0.0, sin(a * 6.0))); return top + (axis * (u * 0.62 - 0.50) + (first * cos(a) + second * sin(a)) * (wide + scale)) * big; }
        if (kind > 2.5 && kind < 3.5) {
          // the dark middle: slender tubes that lean out a little, each with a bent tip
          float rank = sqrt((one + 0.5) / 30.0), turn = one * 2.39996; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(0.12 + 0.50 * rank, 0.4 + 0.9 * u * rank, u) * (0.34 + 0.24 * own) * ripe; float thick = 0.016 + 0.014 * smoothstep(0.55, 0.8, u) * smoothstep(1.0, 0.9, u);
          return top + (axis * (0.06 + at.x) + out_ * (0.10 * rank + at.y) + (side * cos(a) + axis * sin(a) * 0.6 + out_ * sin(a) * 0.8) * thick) * big;
        }
        // a funnel: narrow at its foot, wide and torn into six long teeth at its mouth
        bool isInner = kind > 5.5; float angle = one / (isInner ? 9.0 : 10.0) * 6.283 + (own - 0.5) * 0.22 + (isInner ? 0.33 : 0.0), lean = mix(0.10, isInner ? 0.62 : 1.02 + 0.16 * own, ripe), bend = mix(0.0, isInner ? 0.45 : 0.42, ripe), long_ = (isInner ? 0.70 : 1.0) * mix(0.55, 1.0, ripe); vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        float tooth = abs(sin(a * 3.0 + 0.8)), run_ = u * (1.0 - 0.36 * pow(1.0 - tooth, 0.8) * smoothstep(0.50, 1.0, u)); vec2 at = arc(lean, bend, run_) * long_; float t = lean + bend * run_; vec3 inner = axis * sin(t) - way * cos(t), ahead = axis * cos(t) + way * sin(t);
        float mouth = 0.020 + 0.235 * pow(run_, 2.3) * ripe + 0.035 * run_, flare = 0.07 * smoothstep(0.75, 1.0, run_) * ripe; return top + (axis * (0.04 + at.x) + way * (0.07 + at.y) + (side * cos(a) * 1.15 + inner * sin(a) * 0.80) * (mouth + flare) + ahead * 0.03 * sin(a * 6.0 + own * 9.0) * u) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.26, 0.36, 0.24), vec3(0.42, 0.50, 0.38), u);
      else if (vPart.x < 1.5) { own = mix(vec3(0.24, 0.35, 0.22), vec3(0.45, 0.55, 0.42), 0.4 * u + 0.5 * own_) * (1.0 - 0.25 * smoothstep(0.12, 0.0, abs(v)) * near_); thin = 0.4; }
      else if (vPart.x > 3.5 && vPart.x < 4.5) { float row = u * 6.0 + 0.5 * step(0.0, sin(v * 18.85)), in_ = fract(row), rim = smoothstep(0.70, 0.92, in_); own = mix(mix(vec3(0.20, 0.32, 0.17), vec3(0.34, 0.45, 0.25), in_), vec3(0.10, 0.06, 0.09), rim * 0.85); own = mix(own, vec3(0.75, 0.72, 0.66), 0.35 * rim * step(0.5, fract(v * 40.0)) * near_); gloss = 0.15; }
      else if (vPart.x > 2.5 && vPart.x < 3.5) { own = mix(vec3(0.20, 0.06, 0.34), vec3(0.42, 0.14, 0.58), smoothstep(0.3, 0.7, u)); own = mix(own, vec3(0.93, 0.88, 0.95), smoothstep(0.94, 1.0, u) * 0.8); thin = 0.3; gloss = 0.2; }
      else { float line = smoothstep(0.30, 0.06, abs(fract(v * 12.0) - 0.5)); own = mix(tone * vec3(0.80, 0.55, 1.0) * 0.55, tone, smoothstep(0.10, 0.60, u)); own = mix(own, tone * 1.35 + 0.06, smoothstep(0.6, 1.0, u) * 0.6) * (1.0 - 0.20 * line * near_) * (isBack ? 0.86 : 1.0); thin = 0.85; }`},
  // Blue green feathered leaves, and on bare stalks a pointed bud with a cap. The cap slips off, four sheets of silk unroll and lie wide open; `shut` rolls them up again
  poppy: {
    sheets: (fine) => [...rangeOf(CUPS, (cup) => [{kind: 0, number: cup * 100, own: chanceOf(cup), rows: 16, cols: 6}, {kind: 3, number: cup * 100, own: 0.5, rows: 6, cols: 16}, {kind: 5, number: cup * 100, own: 0.5, rows: 10, cols: 10},
      ...rangeOf(4, (petal) => [{kind: 2, number: cup * 100 + petal, own: chanceOf(cup * 5 + petal), rows: fine ? 26 : 12, cols: fine ? 26 : 12}]), ...rangeOf(fine ? 22 : 10, (thread) => [{kind: 4, number: cup * 100 + thread * (fine ? 1 : 2.2), own: chanceOf(thread + cup), rows: 6, cols: 4}])]),
      ...rangeOf(13, (leaf) => [{kind: 1, number: leaf * 100, own: chanceOf(leaf), rows: 14, cols: 3}, ...rangeOf(36, (finger) => [{kind: 6, number: leaf * 100 + finger, own: chanceOf(leaf), rows: fine ? 5 : 3, cols: 2}])])],
    place: `
      uniform float shut;
      vec3 stalkAt(float cup, float s) { float lean = cup < 0.5 ? 0.04 : cup < 1.5 ? 0.27 : -0.25, high = cup < 0.5 ? 0.82 : cup < 1.5 ? 0.66 : 0.54, sway = (0.030 * sin(time * 0.8 + cup * 2.2 + aOwn.z * 30.0) + 0.012 * sin(time * 1.9 + cup)) * s * s; return vec3(lean * pow(s, 1.5) + 0.03 * sin(s * 5.0 + cup * 3.0) * s + sway, s * high * grown, 0.07 * sin(cup * 2.0 + aOwn.z * 9.0) * s + sway * 0.5); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
        if ((kind > 0.5 && kind < 1.5) || kind > 5.5) {
          // feathery leaves: a rib, eighteen narrow fingers along it, and on each finger a second one that forks off
          float leaf = floor(number / 100.0 + 0.001), finger = number - leaf * 100.0, isFork = step(17.5, finger); finger -= isFork * 18.0; float turn = leaf * 2.399 + aOwn.z * 9.0, much = fract(leaf * 0.381 + aOwn.z * 7.0), long_ = (0.24 + 0.30 * much) * grown, lean = 0.10 + 0.75 * fract(leaf * 0.724 + aOwn.z), bend = 0.5 + 0.9 * own, t = kind > 5.5 ? 0.30 + 0.70 * floor(finger * 0.5) / 8.0 : u;
          vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(lean, bend, t) * long_; vec3 rib = out_ * at.y + vec3(0.0, at.x, 0.0), along = vec3(0.0, cos(lean + bend * t), 0.0) + out_ * sin(lean + bend * t), over = cross(side, along); if (kind < 1.5) return rib + side * v * 0.0055 * (1.0 - 0.6 * u);
          float way = mod(finger, 2.0) < 0.5 ? 1.0 : -1.0, far = long_ * (0.36 - 0.22 * t * t) * (0.8 + 0.4 * fract(finger * 0.37 + own)), drift = 0.04 * sin(time * 0.9 + leaf + aOwn.z * 20.0); vec3 go = normalize(side * way * (1.0 - 0.45 * t) + along * 0.75 + over * (0.25 + drift)), foot = rib;
          if (isFork > 0.5) { foot += (go * 0.42 + over * 0.03) * far; go = normalize(go * 0.6 + side * way * (fract(finger * 0.61) < 0.5 ? 0.75 : -0.45) + along * 0.3); far *= 0.52; }
          vec3 across = normalize(cross(go, over)); return foot + (go * u + over * 0.10 * u * u) * far + across * v * 0.0042 * pow(max(1.0 - u, 0.0), 0.45);
        }
        float cup = floor(number / 100.0 + 0.001), one = number - cup * 100.0, came = clamp(open_ * 1.6 - cup * 0.3, 0.0, 1.0), ripe = came * (1.0 - shut * (0.90 + 0.10 * sin(cup * 5.0 + aOwn.z * 40.0))), big = mix(0.105, 0.20 - 0.018 * cup, came) * smoothstep(0.75, 1.0, grown);
        if (kind < 0.5) return stalkAt(cup, u) + vec3(cos(a), 0.0, sin(a)) * mix(0.0085, 0.0060, u);
        vec3 top = stalkAt(cup, 1.0), axis = normalize(vec3((cup < 0.5 ? 0.05 : cup < 1.5 ? 0.40 : -0.40) + 0.04 * sin(time * 0.6 + cup), 0.85, 0.60)), first = normalize(cross(axis, vec3(0.0, 0.0, 1.0))), second = cross(axis, first); vec3 round_ = first * cos(a) + second * sin(a);
        if (kind > 2.5 && kind < 3.5) return top + (axis * (0.05 * u - 0.06 + 0.03 * sin(u * 3.14159)) + round_ * (0.03 + 0.13 * pow(u, 0.6))) * big;       // the rosy plate the sheets stand on
        if (kind > 4.5) { float gone = smoothstep(0.02, 0.35, came), wide = 0.16 * pow(max(1.0 - u, 0.0), 0.7) * (1.0 - 0.75 * gone) * step(gone, 0.98); return top + (axis * (0.02 + u * 0.95 + gone * 0.9) + first * gone * 0.5 + round_ * wide) * big; }
        if (kind > 3.5) { float turn = one * 2.39996, rank = sqrt((one + 0.5) / 22.0); vec3 out_ = first * cos(turn) + second * sin(turn); vec2 at = arc(0.10 + 0.55 * rank, 0.3, u) * (0.30 + 0.12 * own); return top + (axis * at.x + out_ * (at.y + 0.03) + (round_ - axis * dot(round_, axis)) * mix(0.007, 0.022, smoothstep(0.35, 0.5, u))) * big * step(0.03, came); }
        // the sheets: two inside, two outside, wound round each other as a bud and flat like a bowl when they are open
        u = 1.0 - pow(1.0 - u, 1.5); float isOut = step(1.5, one), pair = mod(one, 2.0), wind = (1.0 - ripe) * (0.5 + 2.2 * u), angle = (pair * 2.0 + isOut) * 1.5708 + wind; vec3 way = first * cos(angle) + second * sin(angle), side = cross(axis, way);
        float lean = mix(0.06, 0.62 + 0.10 * own + 0.10 * isOut, ripe), bend = mix(0.0, 0.62 + 0.20 * own, ripe); vec2 at = arc(lean, bend, u) * 1.02; float t = lean + bend * u; vec3 inner = axis * sin(t) - way * cos(t);
        float wide = mix(0.17, 0.80, ripe) * (0.12 + 0.88 * smoothstep(0.0, 0.85, pow(u, 0.9))) * pow(max(1.0 - pow(u, 7.0), 0.0), 0.5), edge = smoothstep(0.4, 1.0, max(abs(v), u)), fold = (0.040 * sin(v * 9.0 + own * 20.0) * u + 0.022 * sin(v * 21.0 + u * 5.0 + own * 9.0) * edge) * ripe, rise_ = 0.18 * v * v * wide * ripe;
        vec3 roll = way * (1.0 - cos(v * 1.4 * (1.0 - ripe))) * -0.16; return top + (axis * at.x + way * (at.y + 0.02 + 0.02 * isOut) + side * v * wide + inner * (rise_ - 0.03 * isOut + fold) + roll * step(0.05, u)) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.30, 0.42, 0.34), vec3(0.50, 0.52, 0.34), u);
      else if (vPart.x < 1.5 || vPart.x > 5.5) { own = mix(vec3(0.20, 0.36, 0.28), vec3(0.42, 0.58, 0.46), 0.5 * u + 0.4 * own_); thin = 0.45; }
      else if (vPart.x < 2.5) { float ray = noise2(vec2(v * 26.0 * (0.4 + 0.6 * u), u * 2.0)) * 0.6 + 0.4 * noise2(vec2(v * 60.0, u * 3.0)), silk = 0.88 + 0.24 * ray * mix(0.4, 1.0, near_); own = mix(vec3(0.96, 0.36, 0.03), tone, smoothstep(0.08, 0.62, u + 0.10 * ray)) * silk; own = mix(own, tone * 1.15 + 0.05, smoothstep(0.85, 1.0, u) * 0.5); thin = 1.0; gloss = 0.35; }
      else if (vPart.x < 3.5) { own = mix(vec3(0.45, 0.50, 0.30), vec3(0.86, 0.42, 0.34), smoothstep(0.5, 1.0, u)); thin = 0.4; }
      else if (vPart.x < 4.5) { own = mix(vec3(0.98, 0.62, 0.08), vec3(1.0, 0.82, 0.24), smoothstep(0.35, 0.5, u)); thin = 0.4; }
      else { own = mix(vec3(0.40, 0.50, 0.32), vec3(0.62, 0.62, 0.38), u) * (0.92 + 0.14 * sin(v * 25.0)); thin = 0.5; }`},
  // A thin stem that winds up a dry stalk, leaves of many small leaflets that end in a curl, and long spikes on one side of which narrow blossoms hang: a sail, two wings, a keel
  vetch: {
    sheets: (fine) => [{kind: 0, rows: 60, cols: 5}, {kind: 6, rows: 10, cols: 5}, ...rangeOf(8, (leaf) => [{kind: 2, number: leaf * 100, own: chanceOf(leaf), rows: 26, cols: 3}, ...rangeOf(18, (leaflet) => [{kind: 1, number: leaf * 100 + leaflet, own: chanceOf(leaf * 3 + leaflet), rows: 5, cols: 4}])]),
      ...rangeOf(SPIKES, (spike) => [{kind: 5, number: spike * 100, own: chanceOf(spike), rows: 14, cols: 4}, ...rangeOf(16, (blossom) => [{kind: 3, number: spike * 100 + blossom, own: 0.0, rows: fine ? 12 : 6, cols: fine ? 10 : 5}, {kind: 3, number: spike * 100 + blossom, own: 1.0, rows: fine ? 8 : 5, cols: fine ? 8 : 4}, {kind: 4, number: spike * 100 + blossom, own: 0.5, rows: 6, cols: 7}])])],
    place: `
      vec3 straw(float s) { float sway = 0.016 * sin(time * 0.8 + aOwn.z * 30.0) * s * s; return vec3(0.03 * sin(s * 3.0 + aOwn.z * 9.0) * s + sway, s * 0.96, sway * 0.6); }
      vec3 vineAt(float s) { float turn = s * 21.0 + aOwn.z * 9.0; return straw(s) + vec3(cos(turn), 0.0, sin(turn)) * (0.022 + 0.05 * smoothstep(0.12, 0.0, s)); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, high = grown * 0.97; vec3 ring = vec3(cos(a), 0.0, sin(a));
        if (kind > 5.5) return straw(u) + ring * 0.010;
        if (kind < 0.5) return vineAt(u * high) + (ring + vec3(0.0, 0.6 * sin(a * 1.0), 0.0)) * mix(0.0065, 0.0035, u);
        float one = floor(number / 100.0 + 0.001), part_ = number - one * 100.0;
        if (kind < 2.5) {
          // a leaf: its rib runs out from the vine and ends in a curl that looks for a hold
          float s = 0.08 + 0.80 * one / 7.0, ripe = smoothstep(s, s + 0.16, grown * 1.08), turn = one * 2.6 + aOwn.z * 9.0, long_ = (0.30 - 0.08 * s) * ripe; vec3 out_ = normalize(vec3(cos(turn), 0.0, 0.7 * sin(turn) + 0.25)), side = vec3(-out_.z, 0.0, out_.x), foot = vineAt(s);
          float t = kind > 1.5 ? u * 1.35 : (0.10 + 0.88 * floor(part_ * 0.5) / 8.5), curl = max(t - 1.0, 0.0) * 26.0; vec3 rib = foot + (out_ * (min(t, 1.0) + 0.09 * sin(curl) * step(0.001, curl)) + vec3(0.0, 0.42 * min(t, 1.0) - 0.46 * min(t, 1.0) * min(t, 1.0) + 0.09 * (1.0 - cos(curl)) * step(0.001, curl), 0.0) + side * 0.02 * sin(t * 7.0 + one)) * long_;
          if (kind > 1.5) return rib + (side * cos(a) + vec3(0.0, sin(a), 0.0)) * 0.0030;
          float way = mod(part_, 2.0) < 0.5 ? 1.0 : -1.0, big = 0.085 * (1.0 - 0.35 * t) * ripe; vec3 go = normalize(side * way + out_ * 0.45 + vec3(0.0, 0.16 + 0.12 * sin(time * 1.1 + part_ + one), 0.0)), across = normalize(cross(go, vec3(0.0, 1.0, 0.0))); return rib + (go * u + across * v * 0.20 * leafWidth(u, 0.35, 0.40) * 1.5 + vec3(0.0, 0.10 * abs(v) * u, 0.0)) * big;
        }
        // a spike and its blossoms, the lowest open first
        float s = 0.52 + 0.17 * one, ripe = clamp(open_ * 1.6 - one * 0.3, 0.0, 1.0) * smoothstep(s - 0.04, s + 0.06, grown), turn = one * 2.3 + aOwn.z * 3.0; vec3 out_ = normalize(vec3(sin(turn) * 1.0 + 0.25, 0.0, 0.75)), side = vec3(-out_.z, 0.0, out_.x), foot = vineAt(s); float t = kind > 4.5 ? u : 0.36 + 0.62 * part_ / 15.0, long_ = mix(0.10, 0.50 - 0.04 * one, ripe);
        vec3 line = foot + (out_ * (0.75 * t - 0.12 * t * t) + vec3(0.0, 0.62 * t - 0.10 * t * t + 0.02 * sin(time + one), 0.0)) * long_; if (kind > 4.5) return line + ring * 0.0045;
        float late = clamp(ripe * 1.7 - part_ / 15.0 * 0.7, 0.0, 1.0), way = mod(part_, 3.0) - 1.0, big = mix(0.026, 0.074 - 0.022 * part_ / 15.0, late) * smoothstep(0.0, 0.15, ripe); vec3 hang = normalize(out_ * mix(0.6, 0.75, late) + side * (0.80 * way + 0.25 * sin(part_ * 5.0)) + vec3(0.0, mix(0.7, -0.62 + 0.05 * part_, late), 0.0)), over = normalize(cross(cross(hang, vec3(0.0, 1.0, 0.0)), hang)), across = cross(hang, over);
        if (kind > 3.5) { float wide = 0.13 * pow(max(1.0 - u, 0.0), 0.5); return line + (hang * (u * 0.55 - 0.05) + (across * cos(a) + over * sin(a)) * wide * smoothstep(0.0, 0.2, u + 0.15)) * big; }
        // own 0: the sail, which stands up at its end; own 1: both wings, laid over the keel like hands
        if (own < 0.5) { float lift = mix(0.1, 1.15, late) * smoothstep(0.45, 1.0, u); return line + (hang * (u * 1.10 - 0.22 * lift * u) + over * (0.12 + 0.62 * lift * u) + across * v * (0.13 + 0.26 * smoothstep(0.4, 0.9, u)) * pow(max(1.0 - pow(u, 6.0), 0.0), 0.5) - over * abs(v) * 0.16 * (1.0 - 0.8 * lift)) * big; }
        float sign_ = v < 0.0 ? -1.0 : 1.0, w = abs(v); return line + (hang * u * 0.98 + across * sign_ * (0.03 + 0.10 * w) + over * (0.08 - 0.34 * w * sin(3.14159 * min(u + 0.1, 1.0))) + across * sign_ * 0.10 * late * u) * big;
      }`,
    paint: `
      if (vPart.x > 5.5) { own = mix(vec3(0.42, 0.34, 0.14), vec3(0.78, 0.60, 0.26), u); }
      else if (vPart.x < 0.5) own = mix(vec3(0.24, 0.36, 0.15), vec3(0.38, 0.48, 0.22), u);
      else if (vPart.x < 1.5) { own = mix(vec3(0.17, 0.34, 0.14), vec3(0.34, 0.52, 0.24), own_) * (1.0 + 0.3 * smoothstep(0.10, 0.0, abs(v)) * near_); thin = 0.55; }
      else if (vPart.x < 2.5) own = vec3(0.34, 0.46, 0.20);
      else if (vPart.x < 3.5) { float late = mod(vNumber + 0.01, 100.0) / 15.0, line = smoothstep(0.26, 0.05, abs(fract(v * 5.0) - 0.5)); own = own_ < 0.5 ? mix(tone, tone * 1.25 + 0.08, u) * (1.0 - 0.34 * line * smoothstep(0.2, 0.8, u) * near_) : mix(tone * 1.5 + 0.22, tone, 0.35 + 0.4 * u); own = mix(own, tone * vec3(1.1, 0.7, 0.9), 0.4 * smoothstep(0.6, 1.0, late)); thin = 0.85; }
      else if (vPart.x < 4.5) { own = u < 0.0 ? tone : mix(vec3(0.44, 0.24, 0.36), tone * 1.3 + 0.12, smoothstep(0.1, 0.5, u)); thin = 0.4; }
      else own = mix(vec3(0.34, 0.44, 0.20), vec3(0.44, 0.36, 0.34), u);`},
};

// The light of the field: the sun stands before the eye, so it shines through every petal; under a whale it is gone
export const FIELD = {code: `${NOISE} ${AIR} ${THROUGH_FLOOR}`, order: -5, hide: "if (flip < 0.0 && !isInFloor(vWorld)) discard;", colour: `
  vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), sun = sunAt(at); vec3 colour = lightIt(own, up_, sun) + own * sun * thin * (0.22 + 0.85 * max(-dot(up_, sunWay), 0.0)) + own * inside * 0.10 + shine;
  colour += gloss * sun * pow(max(dot(n, normalize(view + sunWay * vec3(1.0, flip, 1.0))), 0.0), 30.0) * 0.45; colour += own * vLevel * 0.35;`};

// `kind`: cornflower, poppy or vetch. What `spotList` holds and what comes back stands at buildPlants. `light.shut`: how far the poppies have closed, from 0 to 1
const TONE_DICT = {cornflower: [0x1f3fe0, 0x3f74f4], poppy: [0xff9a08, 0xffc21c], vetch: [0x5a34cc, 0x8c48cc]};
export const buildFlowers = (air, kind, spotList, light, more = {}) => buildPlants(air, KIND_DICT[kind], spotList, {shut: {value: 0}, ...light}, {tones: TONE_DICT[kind], ...more, world: FIELD});
