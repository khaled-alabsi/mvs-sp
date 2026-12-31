// What lives on the paper of Ink River besides its flowers: a heron that the river writes and that flies away, and a row of bamboo in whose stalks the ink climbs with the
// pitches of the song. Both are built of bent sheets like the flowers (plant-sheets.js).
import * as THREE from "three";
import {PAPER} from "./inkpaper-flowers.js";
import {buildPlants} from "./plant-sheets.js";

const chanceOf = (number) => (number * 0.618) % 1;
const rangeOf = (count, build) => Array.from({length: count}, (_, number) => build(number)).flat();
const FEATHERS = 19, LEAVES = 16;

// The heron looks along its own x. Its wings beat in two joints, the outer one later than the inner one
const HERON = {
  sheets: () => [{kind: 0, rows: 16, cols: 12}, {kind: 1, rows: 26, cols: 8}, {kind: 2, rows: 14, cols: 8}, ...rangeOf(2, (side) => [{kind: 3, number: side, rows: 12, cols: 5}, {kind: 4, number: side * 100, rows: 26, cols: 8}, {kind: 6, number: side, rows: 10, cols: 2}]),
    ...rangeOf(2, (side) => rangeOf(FEATHERS, (feather) => [{kind: 5, number: side * 100 + feather, own: chanceOf(feather + side * 3), rows: 12, cols: 4}])), ...rangeOf(5, (feather) => [{kind: 7, number: feather, own: chanceOf(feather), rows: 8, cols: 4}])],
  place: `
    uniform vec4 flyAt, flyTurn;                     // where it is and how large; its heading, its lean, the beat of its wings, and how far they are spread
    vec3 tube(vec3 at, vec3 along, float a, float thick) { vec3 side = normalize(cross(along, vec3(0.0, 0.0, 1.0))); return at + (side * cos(a) + normalize(cross(side, along)) * sin(a)) * thick; }
    vec3 neckAt(float s) { vec3 a = vec3(0.15, 0.01, 0.0), b = vec3(0.36, -0.10, 0.0), c = vec3(0.16, 0.15, 0.0), d = vec3(0.40, 0.085, 0.0); return a * pow(1.0 - s, 3.0) + 3.0 * b * s * pow(1.0 - s, 2.0) + 3.0 * c * s * s * (1.0 - s) + d * s * s * s; }
    // a place on the bone of a wing: s from the shoulder to the tip
    vec3 boneAt(float s, float side_) {
      float beat_ = flyTurn.z, inner_ = 0.50 * sin(beat_) + 0.16, outer_ = 0.72 * sin(beat_ - 0.85) + 0.02, long_ = 0.98 * flyTurn.w, near = min(s, 0.42), far = max(s - 0.42, 0.0);
      return vec3(0.09 + 0.13 * near - 0.30 * far * far * 2.0 - 0.06 * far, 0.045 + (sin(inner_) * near + sin(outer_) * far) * long_, side_ * (0.045 + (cos(inner_) * near + cos(outer_) * far) * long_));
    }
    vec3 shape(float u, float v) {
      float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
      if (kind < 0.5) return tube(vec3(mix(-0.30, 0.19, u), 0.012 * sin(u * 3.0), 0.0), vec3(1.0, 0.0, 0.0), a, 0.078 * pow(max(sin(3.14159 * pow(u * 0.94 + 0.03, 0.85)), 0.0), 0.8));
      if (kind < 1.5) return tube(neckAt(u), neckAt(u + 0.02) - neckAt(u), a, mix(0.036, 0.017, smoothstep(0.0, 0.7, u)));
      if (kind < 2.5) return tube(vec3(0.385 + 0.27 * u, 0.087 - 0.018 * u * u, 0.0), vec3(1.0, 0.0, 0.0), a, u < 0.30 ? 0.029 * sqrt(max(sin(3.14159 * (u / 0.36 + 0.12)), 0.0)) : mix(0.0135, 0.0012, (u - 0.30) / 0.70));
      if (kind < 3.5) { float side_ = number * 2.0 - 1.0; return tube(vec3(mix(-0.20, -0.74, u), -0.035 - 0.03 * u + 0.010 * sin(time * 2.0 + u * 3.0), side_ * mix(0.028, 0.012, u)), vec3(-1.0, 0.0, 0.0), a, mix(0.013, 0.0055, smoothstep(0.0, 0.3, u)) * (1.0 + 0.7 * exp(-pow((u - 0.55) * 22.0, 2.0)))); }
      if (kind > 5.5 && kind < 6.5) { float side_ = number * 2.0 - 1.0; vec2 at = arc(1.9, 0.6 + 0.10 * sin(time * 2.4), u) * 0.20; return vec3(0.43 - at.y * 0.95, 0.105 - at.x * -0.10 - 0.05 * u * u, side_ * 0.010 + v * 0.0055 * (1.0 - u)); }
      if (kind > 6.5) { float fan = (number - 2.0) * 0.17; vec3 way = vec3(-cos(fan), -0.06, sin(fan)); return vec3(-0.25, 0.005, 0.0) + way * u * 0.17 + vec3(sin(fan), 0.0, cos(fan)) * v * 0.030 * leafWidth(u, 0.2, 0.25) * 1.3; }
      float side_ = number > 99.5 ? 1.0 : -1.0;
      if (kind < 4.5) { vec3 bone = boneAt(u * 0.93, side_); float chord = 0.150 * (1.0 - 0.72 * u * u), at = v * 0.5 + 0.5; return bone + vec3(-at * chord + 0.012, 0.022 * sin(3.14159 * at) * (1.0 - u) - 0.010 * at, 0.0); }
      // the long feathers: straight back near the body, more and more outward to the tip
      float feather = mod(number, 100.0), s = 0.10 + 0.90 * feather / ${(FEATHERS - 1).toFixed(1)}, out_ = smoothstep(0.35, 1.0, s), angle = mix(0.06, 1.18, out_ * out_) + 0.05 * (own - 0.5); vec3 bone = boneAt(s, side_), next = normalize(boneAt(min(s + 0.03, 1.0), side_) - boneAt(min(s + 0.03, 1.0) - 0.03, side_)), back = vec3(-1.0, -0.05, 0.0), way = normalize(back * cos(angle) + next * sin(angle)), side = normalize(next * cos(angle) - back * sin(angle));
      float long_ = mix(0.225, 0.330, sin(3.14159 * min(s, 0.8))) * (0.95 + 0.1 * own), lifts = -0.10 * cos(flyTurn.z - 1.2) * out_; return bone + way * u * long_ + side * v * 0.030 * leafWidth(u, 0.16, 0.24) * 1.35 + vec3(0.0, lifts * u * u * long_ * 1.4 + 0.004 * feather / 19.0, 0.0);
    }
    vec3 findPlace(float u, float v) {
      vec3 p = shape(u, v); p.y += 0.035 * -sin(flyTurn.z - 0.4); float lean = flyTurn.y, c = cos(lean), s = sin(lean); p.yz = mat2(c, s, -s, c) * p.yz; c = cos(flyTurn.x); s = sin(flyTurn.x); p.xz = mat2(c, s, -s, c) * p.xz;
      return p * flyAt.w + flyAt.xyz;
    }`,
  paint: `
    float edge_ = smoothstep(0.55, 0.98, abs(v));
    if (vPart.x < 0.5) own = vec3(0.10 + 0.55 * smoothstep(0.55, 0.85, noise2(vec2(u * 9.0, v * 7.0))) * near_ + 0.25 * smoothstep(0.7, 0.0, u));
    else if (vPart.x < 1.5) own = vec3(0.07 + 0.70 * smoothstep(0.10, 0.02, abs(abs(v) - 0.5 - 0.05 * sin(u * 20.0))) * smoothstep(0.30, 0.60, noise2(vec2(u * 30.0, 3.0))) + 0.18 * smoothstep(0.3, 0.0, u));
    else if (vPart.x < 2.5) own = vec3(u < 0.30 ? 0.12 + 1.1 * smoothstep(0.10, 0.02, abs(abs(v) - 0.42)) : 0.62 + 0.35 * u);
    else if (vPart.x < 3.5) own = vec3(0.85);
    else if (vPart.x < 4.5) { float row_ = fract((v * 0.5 + 0.5) * 3.0 + 0.10 * sin(u * 70.0)); own = vec3(0.12 + 0.42 * smoothstep(0.72, 0.98, row_) + 0.75 * smoothstep(-0.80, -1.0, v) + 0.25 * u); }
    else if (vPart.x < 5.5) { float feather = mod(vNumber + 0.01, 100.0), outer_ = smoothstep(5.0, 11.0, feather); own = vec3(mix(0.14, 0.72, outer_) + 0.75 * smoothstep(0.35, 1.0, u) * mix(0.55, 1.0, outer_) + 0.40 * edge_ * near_ + 0.35 * smoothstep(0.10, 0.0, abs(v)) * near_); own *= 0.82 + 0.36 * noise2(vec2(v * 6.0 + feather, u * 2.0)); shine = inside * u; }
    else if (vPart.x < 6.5) own = vec3(1.2);
    else own = vec3(0.30 + 0.5 * smoothstep(0.6, 1.0, u) + 0.3 * edge_);`,
};

// Returns {meshList, fly({x, y, z}, {size, heading, lean, beat, spread})}. With the size 0 it is not there
export function buildHeron(air) {
  const flyAt = {value: new THREE.Vector4(0, -900, 0, 0)}, flyTurn = {value: new THREE.Vector4(0, 0, 0, 1)};
  const {meshList} = buildPlants(air, HERON, [{x: 0, y: 0, z: 0, size: 1, turn: 0, way: -100, seed: 0.4, tone: 0}], {bloom: {value: 0}, lit: {value: 1}, flyAt, flyTurn}, {world: PAPER, tones: [0x000000, 0xffffff], growing: 1, opening: [1, 2]});

  return {meshList, fly({x, y, z}, {size, heading = 0, lean = 0, beat = 0, spread = 1}) {
    flyAt.value.set(x, y, z, size);
    flyTurn.value.set(heading, lean, beat, spread);
    for (const mesh of meshList) mesh.visible = size > 0;
  }};
}

// A stalk of bamboo with joints, thin twigs at its upper ones, and leaves like single strokes. The pitch of a stalk shows as the height to which the wet ink has climbed in it
const BAMBOO = {
  sheets: (fine) => [{kind: 0, rows: 72, cols: fine ? 10 : 6}, ...rangeOf(LEAVES, (number) => [{kind: 1, number, own: chanceOf(number + 1), rows: 10, cols: 4}]), ...rangeOf(4, (number) => [{kind: 2, number, rows: 6, cols: 4}])],
  place: `
    vec3 stalkAt(float s) { float sway = (0.016 * sin(time * 0.5 + aOwn.z * 9.0) + 0.030 * aLevel * sin(time * 5.0 + aOwn.z * 30.0)) * s * s; return vec3((0.10 * (aOwn.z - 0.5) + sway) * s * s, s * grown, 0.05 * sin(aOwn.z * 40.0) * s * s); }
    float twigFoot(float twig) { return 0.48 + 0.13 * twig + 0.03 * sin(aOwn.z * 50.0 + twig); }
    vec3 twigWay(float twig) { float turn = mod(twig, 2.0) * 3.14159 + 0.9 * (fract(aOwn.z * 13.0 + twig * 0.37) - 0.5); return normalize(vec3(cos(turn), 0.62, 0.45 * sin(turn + 0.6))); }
    vec3 findPlace(float u, float v) {
      float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159;
      if (kind < 0.5) { float joint = u * 9.0 + 0.3 * aOwn.z, ring = exp(-pow((fract(joint) - 0.5) * 26.0, 2.0)); return stalkAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.0150, 0.0065, u) * (1.0 + 0.32 * ring); }
      float twig = kind > 1.5 ? number : floor(number / 4.0 + 0.01), s = twigFoot(twig), ripe = smoothstep(s, s + 0.10, grown * 1.12); vec3 foot = stalkAt(s), way = twigWay(twig), tip = way * 0.13 * ripe;
      if (kind > 1.5) return foot + tip * u + (vec3(0.0, 1.0, 0.0) * cos(a) + vec3(0.0, 0.0, 1.0) * sin(a)) * 0.0025;
      float one = mod(number, 4.0), fan = (one - 1.5) * 0.55 + 0.3 * (own - 0.5), big = (0.095 + 0.065 * own) * ripe * open_; vec3 out_ = normalize(vec3(way.x * cos(fan), -0.35 - 0.55 * own + 0.12 * sin(time * 1.1 + number + aOwn.z * 20.0), way.z + sin(fan) * 0.7)), side = normalize(cross(out_, vec3(0.0, 0.35, 1.0)));
      return foot + tip * (0.55 + 0.15 * one) + out_ * u * big + side * v * 0.070 * leafWidth(u, 0.55, 1.15) * 2.4 * big - vec3(0.0, 0.22 * u * u * big, 0.0);
    }`,
  paint: `
    if (vPart.x < 0.5) {
      float joint = u * 9.0 + 0.3 * fract(vTone * 7.0), ring = smoothstep(0.05, 0.015, abs(fract(joint) - 0.5)), gap = smoothstep(0.045, 0.075, abs(fract(joint) - 0.5)), wet = smoothstep(0.02, -0.02, u - vLevel * 1.05), side_ = smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(v * 3.14159 + 0.8));
      own = vec3((0.16 + 0.24 * side_ + 0.95 * wet) * gap * (0.72 + 0.5 * noise2(vec2(v * 5.0, u * 14.0))) + 0.75 * ring); shine = vec3(wet);
    } else if (vPart.x < 1.5) own = vec3(mix(0.55, 1.15, own_) * (0.75 + 0.4 * noise2(vec2(v * 3.0 + own_ * 9.0, u * 3.0))) * mix(1.0, 0.70, u));
    else own = vec3(0.70);
    thin = -0.75 - 1.1 * shine.r;`,
};

// `stalkList`: [{x, y, z, size, turn, way, seed, tone}]. Returns {meshList, setLevels}
export const buildBamboo = (air, stalkList, light, more = {}) => buildPlants(air, BAMBOO, stalkList, light, {tones: [0x000000, 0xffffff], growing: 5, opening: [3, 7], ...more, world: PAPER});
