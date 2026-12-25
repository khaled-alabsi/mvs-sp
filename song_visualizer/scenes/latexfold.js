// One dive without a cut through folds of black rubber that are pulled long and come back, for any song. The rubber is dark as oil and mirrors long lamps, which play
// the song as bars of light that slide over it; each kick runs through all sizes as a dent. In the loudest stretches, in an order picked by chance: the rubber is
// pulled into long threads, it swells until its folds nearly close, or light comes through it from behind. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the lamps, the light that comes through
const HOURS = [
  [[0.018, 0.002, 0.012], [1, 0.25, 0.5], [1, 0.35, 0.65], [1, 0.05, 0.22]],
  [[0.002, 0.01, 0.022], [0.3, 0.8, 1], [0.45, 0.8, 1], [0.05, 0.3, 1]],
  [[0.016, 0.006, 0.002], [1, 0.6, 0.2], [1, 0.72, 0.4], [1, 0.28, 0.02]],
  [[0.003, 0.014, 0.008], [0.5, 1, 0.6], [0.6, 1, 0.75], [0.1, 0.9, 0.3]],
  [[0.01, 0.003, 0.028], [0.7, 0.4, 1], [0.75, 0.55, 1], [0.45, 0.08, 1]],
];

const RUBBER = `
float relief(vec3 on, float number) {
  // Wrinkles where the rubber is slack, long threads where it is pulled, a dent where the kick is now
  float slack = 0.010 * sin(on.z * 11.0 + 3.0 * soft(on * 2.0 + number * 3.0) * TURN), dent = 0.05 * waveOn * exp(-pow((number - waveAt) * 0.9, 2.0));
  float thread = pulled > 0.01 ? pulled * 0.085 * (pow(soft(vec3(on.xy * 7.0, on.z * 0.7 + number * 5.0 + time * 0.12)), 2.0) - 0.3) : 0.0;
  return slack * (1.0 - 0.8 * pulled) + dent - thread - 0.075 * swell;
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.025) * 0.65 + soft(rd * 4.2 + vec3(0.0, time * 0.04, 5.0)) * 0.35;
  return tints[0] * (0.2 + 2.4 * bank * bank);
}

// The dark studio the rubber mirrors: five long lamps side by side, each a band of the song, that turn slowly round it
vec3 lampsAt(vec3 r, float blur) {
  float slow = time * 0.05, across = atan(r.x * cos(slow) + r.z * sin(slow), r.y) / TURN * 5.0 + 0.5 * sin(time * 0.07), along = -r.x * sin(slow) + r.z * cos(slow), lamp = floor(across);
  float play = bands[int(mod(lamp * 9.0 + 640.0, 56.0)) + 4], in_ = abs(fract(across) - 0.5), half_ = 0.025 + 0.09 * play;
  float bar = smoothstep(half_ + blur, half_ - blur, in_) * smoothstep(0.85, 0.7, abs(along));
  return mix(tints[2], vec3(1.0), 0.3) * bar * (0.35 + 1.5 * play * play) * mix(vec3(1.0), tints[1], mod(lamp, 3.0) < 1.0 ? 0.8 : 0.0);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, away = 1.0 - s.seen, mirror = 0.06 + 0.94 * pow(away, 4.0), calm = mix(1.0, 0.6, smoothstep(0.6, 2.0, thick));
  // The rubber itself is nearly black; what one sees is what it mirrors, sharp in its skin and soft below it
  vec3 colour = tints[0] * 0.5 * s.open_ + tints[3] * 0.012 * (s.key + s.open_);
  colour += lampsAt(r, 0.012) * (0.22 + mirror) * (0.3 + 0.7 * s.open_) * calm * 2.2;
  colour += lampsAt(normalize(r + 0.6 * s.n), 0.3) * 0.05 * tints[2] * s.open_;
  colour += vec3(1.0, 0.97, 0.95) * pow(max(dot(r, sun), 0.0), 180.0) * smoothstep(0.0, 0.2, s.key) * 1.6 * calm;
  colour += sky(r) * 2.5 * mirror * s.open_;
  // An oil film, only where one looks along the skin
  colour += filmOf(0.6 * s.seen + 0.1 * number + 0.3 * soft(on * 1.7)) * pow(away, 3.0) * 0.28 * s.open_;
  colour += tints[1] * (0.04 + 0.3 * mirror) * max(dot(s.n, s.inward), 0.0) * s.open_ * (0.5 + 0.8 * bass);
  // The kick on its way, and the light that comes through where the rubber is thin
  colour += tints[1] * s.wave * (0.1 + pow(away, 2.0)) * 0.7 * calm;
  float thin = pow(soft(on * vec3(3.0, 3.0, 1.2) + vec3(number * 3.0, 0.0, time * 0.15)), 1.5);
  colour += (tints[3] * (0.25 + 1.3 * thin) + tints[1] * pow(thin, 4.0)) * lit * (0.55 + 0.6 * beat) * (0.35 + 0.65 * s.seen) * calm;
  // Forms as small as a few pixels would glitter with every lamp: they sink into the dark
  return mix(tints[0] * 1.5 + tints[2] * 0.03, colour, 0.12 + 0.88 * smoothstep(0.0, 0.8, s.fine));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0035 / (miss + 0.03) + 0.08 * exp(-miss * 3.5)) * (0.6 + 0.7 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildLatexfold(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[5], hours: HOURS, numbers: ["pulled", "swell", "lit"], glsl: RUBBER,
    steer: ({over, beat, woken}) => ({pulled: over[0], swell: over[1] * (0.75 + 0.25 * beat) + 0.08 * beat * woken, lit: over[2]}),
  });
}
