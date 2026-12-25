// One dive without a cut through rings of knitted wool without end, for any song that is warm and slow. Every ring is knitted stitch by stitch in a pattern of its own,
// a warm light stands inside it and comes out between the stitches, and columns of stitches light up with their part of the song. In the loudest stretches, in an order
// picked by chance: the wool loosens and sways like a tide, the lights inside all come on, or the patterns walk round the rings. At the end one small plate.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light inside, the ground of the wool, the pattern in it
const HOURS = [
  [[0.012, 0.010, 0.030], [1, 0.62, 0.22], [0.50, 0.12, 0.07], [0.86, 0.66, 0.40]],
  [[0.024, 0.008, 0.012], [1, 0.72, 0.35], [0.05, 0.20, 0.27], [0.85, 0.42, 0.14]],
  [[0.006, 0.016, 0.018], [1, 0.55, 0.25], [0.62, 0.36, 0.07], [0.12, 0.15, 0.30]],
  [[0.022, 0.010, 0.024], [1, 0.70, 0.40], [0.09, 0.22, 0.13], [0.82, 0.74, 0.58]],
  [[0.008, 0.012, 0.026], [1, 0.60, 0.30], [0.30, 0.10, 0.20], [0.78, 0.55, 0.20]],
];

const WOOL = `
const float COLUMNS = 26.0, ROWS = 144.0;                    // stitches over the tube and round the ring; ROWS a multiple of 24, for the patterns to close
float overOf(vec3 on) { return atan(on.z, length(on.xy) - 1.3); }
// The net of stitches: xy in the stitch (x from its middle), zw which one it is
vec4 stitchAt(vec3 on, float number) {
  float sway = 0.030 * loose * sin(atan(on.y, on.x) * 6.0 + time * 1.6 + number) * sin(overOf(on) * 2.0 + time * 0.9);
  vec2 net = vec2((overOf(on) + sway * 4.0) / TURN * COLUMNS, (atan(on.y, on.x) + sway) / TURN * ROWS);
  float column = floor(net.x), x = fract(net.x) - 0.5, y = net.y + 0.85 * abs(x) * 2.0;      // each stitch is a V: its two legs lean to each other
  return vec4(x, fract(y) - 0.5, mod(column, COLUMNS), mod(floor(y), ROWS));
}
// How high the yarn stands: two legs in each stitch, thick in their middle
float yarnAt(vec4 stitch) {
  float leg = (abs(stitch.x) - 0.25) / 0.27, along = stitch.y / 0.56;
  return sqrt(max(1.0 - leg * leg, 0.0)) * sqrt(max(1.0 - along * along * along * along, 0.0));
}
float relief(vec3 on, float number) {
  vec4 stitch = stitchAt(on, number);
  return 0.030 - 0.022 * yarnAt(stitch) - 0.006 * soft(on * 4.0 + number) * (1.0 + loose);
}

// The pattern, as people knit it: bands of zigzag, of diamonds, of small crosses, each ring in an order of its own; 1 where the second yarn is
float patternAt(float column, float row, float number) {
  float walk = floor(time * 4.0 * walking), y = mod(row + walk, ROWS), band = floor(y / 24.0), in_ = mod(y, 24.0), kind_ = mod(band + floor(number * 2.0) + 60.0, 3.0);
  float x = mod(column + 13.0, 13.0) - 6.0, near = abs(in_ - 12.0);
  if (kind_ < 0.5) return step(abs(near - abs(x)), 0.6) + step(abs(near - abs(x) - 4.0), 0.6);
  if (kind_ < 1.5) return step(near + abs(x), 5.5) * step(1.5, near + abs(x)) + step(8.5, near) * step(near, 9.5);
  return step(mod(in_ + column, 4.0), 0.5) * step(near, 9.0) + step(10.5, near) * step(near, 11.5);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.4 + time * 0.015) * 0.6 + soft(rd * 3.5 + vec3(time * 0.02, 5.0, 0.0)) * 0.4;
  return tints[0] * (0.5 + 4.6 * bank * bank) + tints[1] * 0.030 * pow(bank, 2.5);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.5, smoothstep(0.4, 1.6, reach));
  vec4 stitch = stitchAt(on, number);
  float yarn = mix(0.6, yarnAt(stitch), s.fine), second = clamp(patternAt(stitch.z, stitch.w, number), 0.0, 1.0);
  // Far off the pattern is half seen, so that it does not flicker
  second = mix(0.35, second, s.fine);
  float turn_ = mod(number + 0.5, 2.0) < 1.0 ? 1.0 : 0.0;
  vec3 ground = mix(tints[2], tints[3], turn_), other = mix(tints[3], tints[2], turn_), wool = mix(ground, other, second);

  // Yarn: twisted threads across each leg, fibres that stand off and catch the light at the edge
  float twist = 0.5 + 0.5 * cos(TURN * (stitch.y * 2.0 + abs(stitch.x) * 5.0)), fluff = soft(on * 90.0) * 0.6 + soft(on * 38.0 + number) * 0.4;
  wool *= mix(1.0, (0.70 + 0.35 * twist) * (0.62 + 0.75 * fluff), s.fine);
  float shade = mix(0.24, 1.0, smoothstep(0.0, 0.7, yarn)), wrap = max(dot(s.n, sun) * 0.7 + 0.3, 0.0);
  vec3 colour = wool * shade * (1.05 * s.key + 0.55 * wrap * wrap + 0.42 * s.open_);
  colour += mix(wool, vec3(1.0), 0.25) * pow(away, 2.2) * (0.20 + 0.45 * fluff) * s.open_ * shade;

  // The light inside comes out between the stitches and warms the yarn round them
  float play = bands[int(mod(floor(stitch.z * 2.4) + 640.0, 62.0))], breath = 0.5 + 0.5 * sin(time * 0.7 + number * 2.0);
  float strong = min(0.16 + 0.12 * breath + 1.4 * play * play + 0.5 * s.wave + 0.35 * beat * bass + 0.9 * lit * (0.6 + 0.4 * beat), 1.6), gap = 1.0 - smoothstep(0.0, 0.55, yarn);
  float through_ = 1.0 - smoothstep(0.10, 0.95, yarn);
  colour *= (0.86 - 0.70 * lit) * mix(1.0, 0.75, smoothstep(0.4, 1.6, reach));       // the lamp outside goes down as the lights inside come on
  colour += tints[1] * strong * ((1.05 + 2.4 * lit) * gap * gap * mix(0.35, 1.0, s.fine) + 0.16 * wool) * mix(1.0, 0.35, smoothstep(0.3, 1.2, reach));
  colour += tints[1] * lit * (0.55 + 0.45 * beat) * (0.35 + 0.9 * soft(on * 2.2 - vec3(0.0, 0.0, time * 0.6))) * (0.26 * wool + 7.0 * through_ * through_) * mix(1.0, 0.7, smoothstep(0.3, 1.2, reach));
  colour += tints[1] * wool * 0.6 * max(dot(s.n, s.inward), 0.0) * (0.35 + 0.65 * beat) * s.open_;
  // Light wool never burns out: the brighter a place, the more is held back
  return colour * 0.92 / (1.0 + 0.75 * max(colour.r, max(colour.g, colour.b)));
}

// Dust of wool that floats in the light
float dustAt(vec2 at) {
  float light = 0.0;
  for (int i = 0; i < 2; i++) {
    float size_ = 4.0 + 5.0 * float(i);
    vec2 p = at * size_ + vec2(time * (0.10 + 0.05 * float(i)), sin(time * 0.17 + float(i)) * 0.8 + time * 0.06), cell = floor(p);
    float name = chance2(cell + float(i) * 23.0);
    vec2 in_ = fract(p) - 0.5 - 0.3 * vec2(sin(name * 60.0 + time * 0.3), cos(name * 80.0 + time * 0.24));
    light += step(0.72, name) * smoothstep(0.075, 0.0, length(in_)) * (0.35 + 0.35 * sin(time + name * 50.0));
  }
  return max(light, 0.0);
}
vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * dustAt(at) * (0.22 + 0.3 * high);
  return colour + tints[1] * (0.0045 / (miss + 0.03) + 0.13 * exp(-miss * 3.0)) * (0.6 + 0.6 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildKnitrings(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? 3], hours: HOURS, numbers: ["loose", "lit", "walking"], glsl: WOOL,
    steer: ({over}) => ({loose: over[0], lit: over[1], walking: over[2]}),
  });
}
