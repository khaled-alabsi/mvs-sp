// One dive without a cut between bodies sewn from dark cloth, for any song that burns inside. Patches of silk and canvas, each with its own weave, are held by rough stitches; a storm
// of fire in a colour no fire has rages behind them and shines through the threads, and every patch has its note. In the loudest stretches, in an order picked by chance: patches
// burn through, the seams open and the threads hold them alone, or the cloth goes thin as light. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the cloth, the fire
const HOURS = [
  [[0.002, 0.010, 0.026], [0.80, 0.90, 1], [0.05, 0.11, 0.22], [1, 0.34, 0.04]],
  [[0.016, 0.003, 0.026], [0.92, 0.90, 1], [0.15, 0.06, 0.22], [0.10, 0.85, 1]],
  [[0.002, 0.018, 0.016], [0.86, 1, 0.95], [0.03, 0.15, 0.15], [1, 0.72, 0.06]],
  [[0.008, 0.006, 0.020], [1, 0.95, 0.86], [0.13, 0.13, 0.17], [0.40, 0.28, 1]],
  [[0.003, 0.014, 0.020], [0.84, 0.94, 1], [0.04, 0.13, 0.19], [0.60, 1, 0.16]],
];

const CLOTH = `
float seedOf(float number) { return floor(number + 0.5) * 8.3; }
// The patches: x how far to the seam, y and z the two names of the patch and its neighbour; middle_ and other_ are their centres
vec3 middle_, other_;
vec3 patchAt(vec3 on, float seed) {
  vec3 p = on * 4.4 + seed + 0.45 * (vec3(soft(on * 2.6 + seed), soft(on * 2.6 + seed + 5.0), soft(on * 2.6 + seed + 9.0)) - 0.5), base = floor(p - 0.5);
  float near_ = 9.0, next_ = 9.0, one = 0.0, two = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 cell = base + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1));
    float who = chance(dot(cell, vec3(7.1, 31.7, 61.3)));
    vec3 at = cell + 0.5 + 0.62 * (vec3(who, chance(who * 57.0), chance(who * 23.0)) - 0.5);
    float far = length(p - at);
    if (far < near_) { next_ = near_; two = one; other_ = middle_; near_ = far; one = who; middle_ = at; }
    else if (far < next_) { next_ = far; two = who; other_ = at; }
  }
  return vec3((next_ * next_ - near_ * near_) / max(2.0 * length(other_ - middle_), 0.2) / 4.4, one, two);
}
// How far a patch has burnt through: above 0 there is a hole
float holeAt(vec3 on, float who, float edge) {
  float field = soft(on * 9.0 + who * 40.0) * 0.45 + abs(soft(on * 19.0 + who * 9.0) - 0.5) * 0.75 + soft(on * 47.0) * 0.18;
  return burnt * step(0.38, chance(who * 71.0)) * (0.55 + 0.18 * sin(time * 0.7 + who * 30.0)) * smoothstep(0.0, 0.10, edge) - field * 0.72 - 0.05 * (1.0 - burnt);
}

float relief(vec3 on, float number) {
  vec3 patch_ = patchAt(on, seedOf(number));
  float wide = 0.004 + 0.018 * opened, pillow = 0.020 * exp(-max(patch_.x - wide, 0.0) * 38.0), gap = smoothstep(wide, wide * 0.3, patch_.x) * (0.010 + 0.022 * opened);
  float fold_ = 0.012 * abs(soft(on * vec3(4.0, 7.0, 4.0) + patch_.y * 30.0 + time * 0.10) - 0.5) + 0.004 * soft(on * 17.0 + patch_.y * 9.0);
  return clamp(0.003 + pillow + gap + fold_ + 0.030 * smoothstep(0.0, 0.06, holeAt(on, patch_.y, patch_.x)), 0.001, 0.058);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.030 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

// The storm: tongues of fire that rise and tear, 0 dark to 1 white hot
float stormAt(vec3 p, float seed) {
  vec3 q = p * vec3(5.0, 2.8, 5.0) + vec3(0.0, -time * 0.75, seed);
  q += 1.1 * (vec3(soft(q * 1.3 + 3.0), soft(q * 1.3 + 8.0), soft(q * 1.3 + 13.0)) - 0.5);
  float body = soft(q) * 0.55 + soft(q * 2.3 + vec3(0.0, -time * 0.5, 0.0)) * 0.30 + soft(q * 5.1 + vec3(0.0, -time * 1.1, 0.0)) * 0.15;
  float vein = 1.0 - abs(2.0 * soft(q * 1.8 + 21.0) - 1.0);
  return clamp(smoothstep(0.47, 0.76, body) * 0.80 + pow(vein, 9.0) * 0.50 * smoothstep(0.36, 0.62, body), 0.0, 1.0);
}
vec3 fireOf(float heat) {
  vec3 deep = mix(tints[3], tints[3].brg, 0.35);
  return deep * deep * 0.55 * smoothstep(0.02, 0.45, heat) + tints[3] * 1.0 * pow(heat, 2.0) + mix(tints[3], vec3(1.0), 0.65) * 1.1 * pow(heat, 5.0);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number), shine = max(dot(r, sun), 0.0);
  vec3 patch_ = patchAt(on, seed), out_ = normalize(on - 1.3 * normalize(vec3(on.xy + 0.0001, 0.0))), lean = normalize(other_ - middle_);
  float edge = patch_.x, who = patch_.y, note = bands[int(mod(floor(who * 997.0), 62.0))], silk = step(0.45, chance(who * 13.0));

  // The threads of this patch, laid along the body in its own direction
  vec3 a = normalize(cross(out_, normalize(vec3(sin(who * 50.0), cos(who * 70.0), sin(who * 90.0) + 0.01)) + 0.001)), b = cross(out_, a);
  float many = mix(95.0, 190.0, silk);
  vec2 yarn = vec2(dot(on, a), dot(on, b)) * many + 1.2 * (soft(on * 9.0) - 0.5), thread = abs(sin(yarn * 0.5));
  float over_ = step(0.0, sin(yarn.x * 0.5) * sin(yarn.y * 0.5)), weave = mix(thread.x, thread.y, over_), pore = smoothstep(0.55, 0.15, max(thread.x, thread.y)), near_ = s.fine;

  // The cloth in the outer light: canvas is dull, silk throws a long sheen across its threads
  vec3 dye = mix(tints[2], tints[2].brg, 0.45 * chance(who * 31.0)) * (0.16 + 0.85 * pow(chance(who * 17.0), 1.8));
  float worn = soft(on * 11.0 + who * 20.0), sheen = pow(max(1.0 - abs(dot(r - s.rd, normalize(a + 0.001))) * 0.7, 0.0), 6.0);
  vec3 cloth = dye * (0.55 + 0.75 * mix(0.65, weave, near_)) * (0.7 + 0.6 * worn) * (1.5 * s.key + 0.35 * s.open_) * tints[1];
  cloth += silk * mix(tints[1], filmOf(who + 0.4 * away), 0.55) * (0.05 * sheen + 0.22 * pow(shine, 12.0)) * s.key * mix(0.8, weave, near_) + mix(tints[1], dye * 6.0, 0.6) * 0.09 * pow(away, 3.0) * s.open_;

  // The storm behind it: two sheets of fire, one just under the cloth and one far inside
  vec3 bent = refract(s.rd, s.n, 0.9);
  float close_ = stormAt(on * 0.93 + bent * 0.05, seed), deep = stormAt(on * 0.70 + bent * 0.22, seed + 9.0), push = 0.45 + 1.0 * note * note + 0.35 * bass + 0.5 * s.wave;
  vec3 fire = fireOf(min(close_ * push, 1.15)) + 0.55 * fireOf(min(deep * push, 1.1));

  // What the cloth lets through: the pores of canvas, all of thin silk, more where it is worn
  float thin = mix(0.12, 0.42, silk) * (0.12 + 1.6 * pow(chance(who * 43.0), 1.6)) * (0.5 + 1.0 * worn) + 0.55 * sheer * (0.55 + 0.45 * sin(time * 0.8 + who * 20.0));
  float through = min(thin * mix(1.0, 0.35 + 1.6 * pore + 0.35 * (1.0 - weave), near_), 1.2);
  vec3 colour = cloth * mix(1.0, 0.45, min(thin, 1.0)) + fire * through * calm * 1.15;

  // The seam: the hem folds in dark, light stands in the slit, and rough thread goes over it stitch by stitch
  float wide = 0.004 + 0.018 * opened, slit = smoothstep(wide, wide * 0.45, edge), hem = smoothstep(0.030 + wide, wide, edge);
  colour *= 1.0 - 0.55 * hem * (1.0 - slit);
  colour = mix(colour, fire * (0.75 + 1.3 * opened) * calm + tints[3] * 0.10 * calm, slit * near_);
  colour += tints[3] * exp(-max(edge - wide, 0.0) * 90.0) * (1.0 - slit) * (0.05 + 0.30 * close_ * push) * (0.6 + 1.2 * opened) * calm;
  vec3 run = normalize(cross(lean, out_) + 0.001);
  float along = dot(on, run) * 30.0 + 0.8 * (chance(who + patch_.z) - 0.5), stitch = abs(fract(along + 0.25 * sign(who - patch_.z) * edge * 30.0) - 0.5), cord = smoothstep(0.16, 0.11, stitch) * smoothstep(0.026 + wide, 0.021 + wide, edge) * near_;
  float twist = 0.6 + 0.4 * sin(edge * 900.0 + stitch * 30.0), knot = smoothstep(0.17, 0.0, stitch);
  vec3 yarn_ = mix(tints[1], tints[2] * 3.0, 0.45) * 0.55;
  colour = mix(colour, yarn_ * twist * (0.35 + 0.65 * knot) * (1.2 * s.key + 0.25 * s.open_) + tints[3] * 0.30 * opened * close_, cord);

  // Holes the fire makes: black hem, a crawling line of embers, and the open storm in them
  float hole = holeAt(on, who, edge), char_ = smoothstep(-0.16, -0.02, hole) * burnt, open_ = smoothstep(0.0, 0.015, hole), ember = exp(-pow(hole * 34.0, 2.0)) * burnt;
  colour = mix(colour, vec3(0.008) + dye * 0.03, char_ * 0.9 * (1.0 - open_));
  colour = mix(colour, fire * 1.5 * calm, open_);
  colour += (tints[3] * 0.9 + vec3(0.35)) * ember * (0.4 + 0.9 * soft(on * 40.0 + time * 0.9)) * (0.6 + 0.7 * beat) * calm;

  vec3 far_ = (tints[0] * 1.0 + tints[2] * 0.22 * (0.2 + 0.8 * s.key) + tints[3] * 0.05 * (0.4 + beat) * close_) * (0.35 + 0.65 * s.open_);
  far_ = mix(sky(s.rd), far_, smoothstep(0.10, 0.50, s.fine));                    // the smallest rings melt into the mist, or they stand there as a wall of dots
  colour = mix(far_, colour, smoothstep(0.08, 0.8, s.fine));
  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  colour *= 1.7;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.3) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildFireseams(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c34"], hours: HOURS, numbers: ["burnt", "opened", "sheer"], glsl: CLOTH,
    steer: ({over}) => ({burnt: over[0], opened: over[1], sheer: over[2]}),
  });
}
