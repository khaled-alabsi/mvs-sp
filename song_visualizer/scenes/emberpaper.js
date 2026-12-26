// One dive without a cut through what a fire left, for any song of an end. Burnt paper lies in layers as thin as ash; along every edge crawl embers that play the song, and on
// the black leaves shines writing nobody can read. In the loudest stretches, in an order picked by chance: the leaves curl up, a front of fire eats new holes into all of
// them, or the ash rises. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the ash, the embers
const HOURS = [
  [[0.004, 0.012, 0.022], [0.80, 0.90, 1], [0.30, 0.36, 0.42], [1, 0.32, 0.03]],
  [[0.018, 0.004, 0.024], [1, 0.86, 0.80], [0.36, 0.28, 0.42], [0.20, 0.90, 1]],
  [[0.002, 0.018, 0.014], [0.90, 1, 0.92], [0.28, 0.38, 0.34], [1, 0.14, 0.10]],
  [[0.020, 0.008, 0.002], [0.85, 0.92, 1], [0.42, 0.36, 0.28], [0.45, 0.30, 1]],
  [[0.006, 0.006, 0.026], [1, 0.95, 0.85], [0.32, 0.32, 0.44], [0.70, 1, 0.12]],
];

const PAPER = `
float seedOf(float number) { return floor(number + 0.5) * 7.1; }
// How deep the fire has eaten: whole numbers are the leaves, what lies between two is the way from a leaf's burnt edge inward
float eatenAt(vec3 on, float seed) {
  float field = soft(on * 1.5 + seed) * 0.60 + soft(on * 3.4 + seed + 7.0) * 0.27 + soft(on * 9.0 + seed) * 0.10 + soft(on * 24.0 + seed) * 0.03;
  return field * 13.0 + 0.10 * time + eating * (1.1 * sin(time * 0.9 + on.x * 1.5) + 0.8 * soft(on * 5.0 + time * 0.3));
}

float relief(vec3 on, float number) {
  float seed = seedOf(number), eaten = eatenAt(on, seed), in_ = fract(eaten), leaf = floor(eaten);
  // Each leaf lies a step deeper than the one it was torn from; five steps, then the next stack begins behind a soft slope
  float stack = eaten / 5.0, step_ = (leaf - 5.0 * floor(stack)) * 0.0085 * smoothstep(5.0, 4.4, eaten - 5.0 * floor(stack));
  float curl = (0.004 + 0.018 * curled * (0.6 + 0.4 * sin(time * 1.3 + leaf * 2.0))) * exp(-in_ * 5.5), crumple = 0.006 * soft(on * 7.0 + leaf * 3.0) + 0.003 * abs(soft(on * 15.0 + leaf) - 0.5);
  return clamp(0.014 + step_ + crumple - curl * 0.62, 0.001, 0.058);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.030 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

// Writing: rows of small hooks and strokes, each sign another one; 1 on the ink
float inkAt(vec2 p, float name) {
  vec2 q = p * vec2(30.0, 15.0), cell = floor(q), in_ = fract(q) - 0.5;
  float who = chance2(cell + name * 7.0), turn_ = who * TURN;
  if (who > 0.82 || abs(mod(cell.y, 7.0) - 3.0) > 2.5) return 0.0;
  vec2 bent = in_ - 0.14 * vec2(cos(turn_), sin(turn_));
  float hook = abs(length(bent) - 0.22 - 0.08 * sin(atan(bent.y, bent.x) * 2.0 + turn_)), bar = max(abs(in_.x * cos(turn_) + in_.y * sin(turn_)), abs(in_.x * sin(turn_) - in_.y * cos(turn_)) - 0.36);
  float open_ = step(0.0, sin(atan(bent.y, bent.x) + turn_ * 3.0) + 0.45);
  return max(smoothstep(0.075, 0.030, hook) * open_, smoothstep(0.065, 0.030, bar) * step(0.45, chance(who * 77.0)));
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  float eaten = eatenAt(on, seed), in_ = fract(eaten), leaf = floor(eaten), name = chance(leaf * 13.7 + seed), shine = max(dot(r, sun), 0.0);

  // A leaf: pale ash in its middle, black where it burned, a silver bloom on the black, veins of crumpled paper
  float char_ = smoothstep(0.62 + 0.25 * name, 0.10, in_ + 0.16 * (soft(on * 12.0 + leaf) - 0.5)), vein = smoothstep(0.05, 0.0, abs(soft(on * 8.0 + leaf * 3.0) - 0.5)) * s.fine, grain = soft(on * 44.0) * 0.4 + soft(on * 19.0 + leaf) * 0.6;
  vec3 pale = tints[2] * (0.75 + 1.2 * grain) * mix(0.45, 1.15, name), black = vec3(0.010, 0.010, 0.013) * (0.5 + grain);
  vec3 body = mix(pale, black, char_) * (1.0 - 0.35 * vein);
  vec2 page = vec2(dot(on, normalize(vec3(cos(name * 9.0), sin(name * 9.0), 0.4))), dot(on, normalize(vec3(-0.3, cos(name * 5.0), sin(name * 5.0)))));
  float ink = inkAt(page, name) * smoothstep(0.12, 0.30, in_) * s.fine * step(0.25, chance(name * 31.0));
  vec3 bloom = mix(tints[1], filmOf(0.4 * name + 0.5 * away + 0.6 * in_), 0.45);
  vec3 colour = body * (1.25 * s.key + 0.20 * s.open_) * tints[1] + bloom * char_ * (0.10 * pow(shine, 5.0) * s.key + 0.16 * pow(away, 3.0) * s.open_) * (0.4 + 0.9 * grain);
  colour = mix(colour, mix(body * 0.10, bloom * (0.20 * s.key + 0.05 * s.open_), char_), ink * 0.85);

  // The step to the leaf below throws a thin shadow
  colour *= mix(0.35, 1.0, smoothstep(0.0, 0.10, 1.0 - in_));

  // Embers: a hair of light along the edge, thick where the draught finds it; it creeps, and each leaf's edge has its note
  float note = bands[int(mod(leaf * 7.0 + 900.0, 62.0))], draught = soft(on * 5.0 + vec3(0.0, time * 0.55, leaf)), spark = soft(on * 26.0 + vec3(time * 0.8, 0.0, leaf));
  float edge = exp(-in_ * mix(34.0, 14.0, draught)) * smoothstep(0.30, 0.62, draught + 0.25 * note + 0.16 * s.wave), hem = exp(-in_ * 7.0) * smoothstep(0.35, 0.75, draught);
  float heat = min(edge * (0.55 + 1.0 * spark) * (0.55 + 1.5 * note * note + 0.8 * s.wave + 0.5 * bass) * (1.0 + 1.1 * eating), 1.3) * calm * mix(0.35, 1.0, s.fine);
  colour += tints[3] * tints[3] * heat * 1.3 + mix(tints[3], vec3(1.0, 0.88, 0.70), 0.55) * pow(heat, 2.2) * 1.0 + tints[3] * hem * 0.055 * (0.5 + beat) * calm;
  // Under a curled leaf glows what burns below; where the front eats, the writing burns too
  colour += tints[3] * curled * exp(-(1.0 - in_) * 9.0) * (0.30 + 0.6 * beat) * (0.5 + draught) * calm;
  float front = exp(-pow((fract(eaten * 0.23 - time * 0.35) - 0.5) * 9.0, 2.0));
  colour += eating * (tints[3] * front * (0.10 + 0.55 * spark) + mix(tints[3], tints[1], 0.4) * ink * front * 1.2) * (0.6 + 0.6 * beat) * calm;

  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  // Leaves smaller than a point of the picture share one tone of dark ash, or their light and dark sides lie as grey sand between the veins
  colour = mix(tints[2] * 0.12 + tints[0], colour, smoothstep(0.15, 0.95, s.fine));
  colour = veined(s, colour, tints[3] * 0.7 * calm, mix(tints[3], tints[1], 0.5) * 0.5 * calm, 9.0);
  colour *= 1.7;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  // Flakes of ash that drift by at three distances; when the ash rises there are many more, and their hems glow
  vec3 far_ = normalize(-eye), side = normalize(cross(far_, vec3(0.13, 1.0, 0.07))), up_ = cross(side, far_);
  vec2 flat_ = vec2(dot(rd, side), dot(rd, up_)) / max(dot(rd, far_), 0.05);
  for (int i = 0; i < 4; i++) {
    float f = float(i), many = 5.0 + 4.0 * f, deep = 0.9 / (1.0 + f * 0.7);
    if (t > 0.0 && t < 0.25 + 0.20 * f) continue;
    vec2 p = flat_ * many + vec2(0.7 * sin(time * 0.3 + f), -time * (0.35 + 0.9 * risen) * (1.0 + 0.2 * f)) + f * 17.0, cell = floor(p);
    float who = chance2(cell + f * 31.0);
    if (who > 0.10 + 0.42 * risen) continue;
    vec2 in_ = fract(p) - 0.5 - 0.28 * vec2(sin(time * 0.8 + who * 90.0), cos(time * 0.6 + who * 50.0));
    float turn_ = time * (0.6 + who * 4.0) + who * 60.0, thin = 0.25 + 0.75 * abs(sin(time * 1.1 + who * 70.0));
    in_ = vec2(in_.x * cos(turn_) + in_.y * sin(turn_), (in_.y * cos(turn_) - in_.x * sin(turn_)) / thin);
    float shape = length(in_) * (1.0 + 0.9 * (soft(vec3(in_ * 9.0, who * 40.0)) - 0.5)), size = 0.05 + 0.09 * chance(who * 91.0), leaf = smoothstep(size, size * 0.8, shape), hem = smoothstep(size * 0.30, 0.0, abs(shape - size * 0.9)) * smoothstep(0.1, 0.9, sin(atan(in_.y, in_.x) + who * 80.0));
    colour = mix(colour, tints[2] * 0.10 * deep, leaf * 0.85) + tints[3] * hem * deep * (0.35 + 0.8 * beat) * (0.5 + 0.5 * sin(turn_ * 3.0));
  }
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.3) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildEmberpaper(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c6"], hours: HOURS, numbers: ["curled", "eating", "risen"], glsl: PAPER,
    steer: ({over}) => ({curled: over[0], eating: over[1], risen: over[2]}),
  });
}
