// One dive without a cut through glass that was fire a moment ago, for any song that is born in heat. Black skin creeps and folds itself into ropes with a sheen of oil on
// them; under it the melt breathes with the bass, and it shows wherever the skin is thin. In the loudest stretches, in an order picked by chance: the skin tears open,
// feathers of glass stand up along the ropes, or blue flames run over everything. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the sheen, the melt
const HOURS = [
  [[0.004, 0.010, 0.030], [0.75, 0.88, 1], [0.10, 0.35, 1], [1, 0.26, 0.02]],
  [[0.016, 0.004, 0.028], [0.95, 0.80, 1], [0.62, 0.15, 1], [1, 0.45, 0.03]],
  [[0.002, 0.018, 0.020], [0.80, 1, 0.95], [0.05, 0.80, 0.62], [1, 0.14, 0.04]],
  [[0.020, 0.006, 0.004], [0.80, 0.90, 1], [0.05, 0.60, 0.95], [1, 0.62, 0.06]],
  [[0.008, 0.004, 0.034], [1, 0.90, 0.85], [0.95, 0.18, 0.55], [0.95, 0.20, 0.03]],
];

const LAVA = `
float seedOf(float number) { return floor(number + 0.5) * 5.7; }
// The ropes: x: where a place lies across them (whole numbers lie between two ropes), y: how thick the skin is there, z: how strongly it is folded
vec3 ropesAt(vec3 on, float seed) {
  vec3 q = on + vec3(0.0, 0.02 * time, 0.0);
  float slow = soft(q * 1.3 + seed), bend = soft(q * 2.7 + seed + 9.0), fine_ = soft(q * 7.0 + seed + 4.0);
  float across = slow * 13.0 + bend * 3.6 + fine_ * 0.7 - time * 0.16;
  return vec3(across, soft(on * 2.1 + seed + 20.0) * 0.7 + soft(on * 6.3 + seed + 2.0) * 0.3, smoothstep(0.30, 0.62, soft(on * 1.7 + seed + 31.0)));
}
float humpOf(float across) { return pow(abs(sin(across * TURN * 0.5)), 0.7); }

float relief(vec3 on, float number) {
  float seed = seedOf(number);
  vec3 rope = ropesAt(on, seed);
  float hump = humpOf(rope.x), small = humpOf(rope.x * 4.0 + 0.3), dug = 0.034 - (0.026 * hump + 0.0035 * small) * (0.25 + 0.75 * rope.z);
  float torn_ = smoothstep(0.50 - 0.10 * torn, 0.44 - 0.10 * torn, abs(rope.y - 0.5) * 2.0 + 0.44 - 0.20 * torn);
  // Feathers: thin blades across the ropes that stand up from their backs
  float blade = pow(abs(sin(rope.x * TURN * 0.5 + 0.4)), 6.0) * pow(0.5 + 0.5 * sin((on.x + on.y * 0.7 - on.z) * 46.0 + rope.x * 9.0), 3.0);
  dug += 0.016 * feathered * (1.0 - 1.9 * blade) + 0.020 * torn * torn_;
  return clamp(dug, 0.001, 0.062);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.040 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.42, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  vec3 rope = ropesAt(on, seed);
  float hump = humpOf(rope.x), small = humpOf(rope.x * 4.0 + 0.3), which = floor(rope.x + 0.5), shine = max(dot(r, sun), 0.0), room = pow(max(r.y * 0.5 + 0.5, 0.0), 2.0);
  float note = bands[int(mod(floor(rope.x) * 7.0 + 900.0, 62.0))];

  // Glass skin: black, with long soft lights along the ropes and oil on them that slides as the eye moves
  float ash = smoothstep(0.52, 0.78, soft(on * 3.3 + seed + 12.0)) * (0.5 + 0.5 * soft(on * 38.0));
  vec3 oil = mix(tints[2], filmOf(0.16 * rope.x + 0.8 * away + 0.10 * time), 0.38);
  vec3 colour = vec3(0.010) * (s.key + 0.3 * s.open_) + ash * vec3(0.055, 0.055, 0.060) * (s.key + 0.15 * s.open_);
  colour += oil * (0.62 * pow(away, 2.8) + 0.035 * room + 0.42 * pow(shine, 9.0) * s.key) * (0.10 + 0.90 * hump * hump) * (0.7 + 0.3 * small) * s.open_ * (1.0 - 0.75 * ash) * mix(1.0, 0.75, 1.0 - calm);
  colour += (sky(r) * 5.0 + tints[1] * (1.5 * pow(shine, 160.0) + 0.35 * pow(shine, 26.0)) * s.key) * (1.0 - 0.8 * ash) * (0.35 + 0.65 * away) * calm;

  // The melt: it glows out of the deepest line between two ropes, brighter where the skin is thin and where a rope's note sounds
  float line = 1.0 - hump, thin = smoothstep(0.66, 0.40, rope.y), run_ = soft(on * 8.0 + vec3(0.0, time * 0.5, seed));
  float glow = (pow(line, 5.0) * 1.7 + pow(1.0 - small, 7.0) * 0.30 * thin) * thin * (0.25 + 1.0 * run_);
  float heat = glow * (0.45 + 0.7 * bass + 1.5 * note * note + 0.8 * s.wave);
  // Torn skin: pools open along a wandering line, their crust floats in plates
  float gap = abs(rope.y - 0.5) * 2.0, wide = 0.13 * torn, pool = torn * smoothstep(wide, wide * 0.55, gap), hem = torn * exp(-max(gap - wide, 0.0) * 14.0);
  float crust = smoothstep(0.40, 0.58, soft(on * 11.0 + vec3(time * 0.25, seed, 0.0)) * 0.7 + 0.3 * run_);
  heat += pool * (0.10 + 0.85 * (1.0 - crust) * (0.4 + 0.9 * run_) * (0.6 + 0.6 * beat)) + hem * 0.16 * (0.5 + 0.7 * beat);
  colour *= 1.0 - 0.85 * pool;
  heat = min(heat, 1.35) * mix(0.35, 1.0, s.fine) * calm;
  colour += tints[3] * tints[3] * heat * 1.5 + mix(tints[3], vec3(1.0, 0.82, 0.45), 0.55) * pow(heat, 2.4) * 0.9;

  // Feathers catch light at their tips; blue flames lick up the backs of the ropes and die in threads
  float blade = pow(abs(sin(rope.x * TURN * 0.5 + 0.4)), 6.0) * pow(0.5 + 0.5 * sin((on.x + on.y * 0.7 - on.z) * 46.0 + rope.x * 9.0), 3.0);
  colour += feathered * blade * (oil * (0.55 + 1.2 * note * note) + tints[1] * 0.35 * s.key + tints[1] * 0.5 * beat * s.wave) * calm;
  float lick = soft(vec3(rope.x * 1.3, (on.x + on.y + on.z) * 3.0 - time * 1.9, seed)) * 0.65 + soft(on * 9.0 - vec3(0.0, time * 2.6, 0.0)) * 0.35;
  float flame = smoothstep(0.56, 0.86, lick + 0.08 * beat), thread_ = smoothstep(0.045, 0.0, abs(lick - 0.52));
  colour += aflame * (vec3(0.05, 0.28, 1.0) * flame * 1.1 + vec3(0.45, 0.75, 1.0) * pow(flame, 3.0) * 0.8 + vec3(0.30, 0.18, 1.0) * thread_ * 0.55) * (0.55 + 0.7 * beat) * calm;

  vec3 far_ = (tints[0] * 1.7 + oil * 0.05 * (0.3 + 0.7 * s.key) + tints[3] * 0.045 * (0.4 + beat) * thin) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  colour *= 1.5;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.25) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildRopelava(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c31"], hours: HOURS, numbers: ["torn", "feathered", "aflame"], glsl: LAVA,
    steer: ({over}) => ({torn: over[0], feathered: over[1], aflame: over[2]}),
  });
}
