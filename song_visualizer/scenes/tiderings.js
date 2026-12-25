// One dive without a cut through rings of black water without end, for any song. The water runs round each ring for ever; swells travel on it and break, foam trails behind
// them as lace, light stands in their thin crests, and grains of living light in the water flash with their own notes. In the loudest stretches, in an order picked by
// chance: great swells run over all rings, all the small life burns, or the water turns to still glass full of stars. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the water, the life in it
const HOURS = [
  [[0.018, 0.004, 0.026], [1, 0.85, 0.6], [0.004, 0.075, 0.095], [0.05, 1, 0.75]],
  [[0.020, 0.010, 0.002], [0.8, 0.9, 1], [0.010, 0.030, 0.120], [0.20, 0.45, 1]],
  [[0.022, 0.005, 0.008], [0.7, 1, 0.9], [0.003, 0.060, 0.090], [0.95, 0.75, 0.10]],
  [[0.006, 0.006, 0.028], [1, 0.8, 0.5], [0.006, 0.080, 0.050], [0.60, 1, 0.15]],
  [[0.016, 0.003, 0.022], [1, 0.9, 0.7], [0.004, 0.040, 0.100], [1, 0.45, 0.08]],
];

const WATER = `
float spinOf(float number) { return mod(number + 0.5, 2.0) < 1.0 ? 1.0 : -1.0; }
float overOf(vec3 on) { return atan(on.z, length(on.xy) - 1.3); }
// The place in the water itself, which runs round the ring
vec3 runAt(vec3 on, float number) {
  float a = -time * 0.14 * spinOf(number);
  return vec3(cos(a) * on.x - sin(a) * on.y, sin(a) * on.x + cos(a) * on.y, on.z);
}
// The swell: 1 on a crest that is steep before and long behind
float swellAt(vec3 on, float number) {
  float o = overOf(on), run = 5.0 * atan(on.y, on.x) - spinOf(number) * time * 1.35 + 1.1 * sin(o + number) + 0.5 * sin(2.0 * o + time * 0.4);
  run += 1.5 * (soft(on * 1.8 + number) - 0.5);
  float way = 0.5 + 0.5 * cos(run + 0.55 * spinOf(number) * sin(run));
  return way * way * (0.70 + 0.30 * cos(2.0 * atan(on.y, on.x) + number * 2.0 + time * 0.3));
}
// Only dug in, so that no form ever reaches the eye
float relief(vec3 on, float number) {
  vec3 q = runAt(on, number);
  float live = 1.0 - 0.93 * stilled, chop = soft(q * 5.0 + vec3(0.0, 0.0, time * 0.35)) * 0.65 + soft(q * 12.0 - vec3(0.0, time * 0.4, 0.0)) * 0.35;
  return 0.058 - live * (0.036 * swellAt(on, number) * (0.65 + 0.35 * surging) * (0.75 + 0.25 * beat) + 0.018 * chop);
}

float starsAt(vec3 r) {
  vec3 p = r * 34.0, cell = floor(p);
  float name = chance2(cell.xy + cell.z * 17.3);
  return step(0.90, name) * smoothstep(0.30, 0.0, length(fract(p) - 0.5)) * (0.5 + 0.5 * sin(time * 2.0 + name * 90.0));
}
vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.02) * 0.6 + soft(rd * 3.9 + vec3(time * 0.03, 1.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.6 * bank * bank) + (tints[3] * 0.05 + tints[2] * 0.2) * pow(bank, 3.0) + mix(tints[1], vec3(1.0), 0.5) * starsAt(rd) * 0.35;
}

float wallAt(vec3 p, float thin) { return smoothstep(thin, 0.0, abs(soft(p) - 0.5)); }

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.6, reach));
  // Ripples too fine for the form itself bend the light only
  vec3 q = runAt(on, number), fast = q * 13.0 + vec3(0.0, 0.0, time * 0.9), faster = q * 31.0 - vec3(time * 1.1, 0.0, 0.0);
  vec3 bumps = vec3(soft(fast), soft(fast + 5.0), soft(fast + 11.0)) - 0.5 + 0.7 * s.fine * (vec3(soft(faster), soft(faster + 5.0), soft(faster + 11.0)) - 0.5);
  vec3 n = normalize(s.n + bumps * 0.85 * (1.0 - 0.93 * stilled)), r = reflect(s.rd, n);
  away = 1.0 - max(dot(-s.rd, n), 0.0);
  vec3 life = mix(tints[3], filmOf(0.13 * number + 0.4 * soft(q)), 0.25);
  float swell = swellAt(on, number), crest = smoothstep(0.35, 0.95, swell), live = 1.0 - 0.95 * stilled;

  // Dark water: little of its own, much of what stands over it, most at a flat look
  float mirror = 0.05 + 0.95 * pow(away, 4.0), shine = max(dot(r, sun), 0.0);
  vec3 over_ = sky(r) * 2.4 + tints[1] * (1.5 * pow(shine, 120.0) + 0.22 * pow(shine, 10.0)) + tints[2] * 1.2 * smoothstep(-0.2, 0.9, r.y);
  vec3 colour = tints[2] * (0.35 * s.key + 0.45 * s.open_) + over_ * mix(mirror * 0.8 + 0.14, 0.62, stilled) * mix(1.0, s.open_, 0.7);
  // Light stands in the thin crests, seen through from behind
  float through_ = pow(max(dot(s.rd, sun) * 0.5 + 0.5, 0.0), 2.0) + 0.35;
  colour += (tints[2] * 2.2 + life * 0.30) * crest * (0.25 + 0.55 * through_ + 0.5 * beat) * live * s.open_ * mix(1.0, 0.6, smoothstep(0.4, 1.6, reach));

  // Foam: thick on the crest, behind it lace that tears into threads
  vec3 long_ = q + 0.10 * vec3(soft(q * 3.0), soft(q * 3.0 + 7.0), soft(q * 3.0 + 13.0));
  float torn = soft(q * 3.2 + vec3(0.0, 0.0, time * 0.15)), lace = wallAt(long_ * 9.0, 0.060) + 0.8 * wallAt(long_ * 19.0 + 3.0, 0.075) * mix(0.4, 1.0, s.fine) + 0.6 * wallAt(long_ * 43.0, 0.10) * s.fine;
  float cover = smoothstep(0.42, 0.95, 0.75 * swell + 0.55 * torn), foam = min(lace, 1.0) * cover + smoothstep(0.80, 1.05, swell * 0.85 + 0.35 * torn) * (0.35 + 0.65 * soft(q * 34.0));
  colour = mix(colour, mix(vec3(0.75, 0.85, 0.9), life, 0.30) * (0.95 * s.key + 0.20 * s.open_), min(foam, 1.0) * 0.85 * live);

  // The small life in the water: grains of light in clouds, each with its own band of the song
  vec3 net = q * 29.0, cell = floor(net);
  float name = chance2(cell.xy + cell.z * 31.7 + number * 3.0), play = bands[int(floor(name * 63.0))], strong = min(0.10 + 1.7 * play * play + 0.8 * s.wave + 0.9 * glowing * (0.4 + 0.6 * beat), 1.7);
  vec3 at = fract(net) - 0.5 - 0.28 * (vec3(fract(name * 17.0), fract(name * 31.0), fract(name * 53.0)) - 0.5) * 2.0;
  float cloud = smoothstep(0.42, 0.66, soft(q * 2.2 - vec3(time * 0.06, 0.0, number)) + 0.25 * glowing), grain = mix(0.10, smoothstep(0.10 + 0.26 * fract(name * 71.0), 0.02, length(at)) * 1.7, s.fine);
  colour += life * (grain * strong + 0.05 * (0.3 + bass + s.wave + glowing)) * cloud * calm * (1.0 - 0.6 * stilled);

  // Still glass holds stars and slow rings
  float still_ = smoothstep(0.96, 1.0, cos(14.0 * overOf(on) - time * 2.0 + number));
  colour += stilled * mix(tints[1], vec3(1.0), 0.4) * (starsAt(r) * 1.4 + 0.16 * still_ * (0.4 + 0.6 * beat)) * calm;

  colour += mix(life, tints[1], 0.5) * pow(away, 3.0) * (0.08 + 0.28 * beat) * s.open_ * calm;
  colour = colour * 1.3 + tints[1] * 0.10 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_;

  // Rings smaller than a point of the picture would melt into dull grain: there lies deep water with the net of light the sun draws on its ground
  float dust = 1.0 - s.fine;
  if (dust > 0.01) {
    vec3 drift = s.rd * 7.0 + 0.9 * vec3(soft(s.rd * 4.0 + time * 0.12), soft(s.rd * 4.0 + 7.0 - time * 0.10), 0.0);
    float web = pow(1.0 - 2.0 * abs(soft(drift + vec3(0.0, 0.0, time * 0.16)) - 0.5), 8.0) + 0.7 * pow(1.0 - 2.0 * abs(soft(drift * 1.9 + 4.0 - vec3(0.0, 0.0, time * 0.20)) - 0.5), 9.0);
    float slow = soft(s.rd * 2.4 - vec3(0.0, time * 0.07, 0.0));
    vec3 deep = tints[2] * (0.16 + 0.35 * slow) + (life * 0.55 + tints[2] * 1.1) * web * (0.25 + 0.9 * slow + 0.35 * beat + 0.8 * s.wave);
    colour = mix(colour, colour * 0.14 + deep * (0.45 + 0.55 * s.open_) * calm, dust);
  }
  return colour;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0040 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildTiderings(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? 36], hours: HOURS, numbers: ["surging", "glowing", "stilled"], glsl: WATER,
    steer: ({over}) => ({surging: over[0], glowing: over[1], stilled: over[2]}),
  });
}
