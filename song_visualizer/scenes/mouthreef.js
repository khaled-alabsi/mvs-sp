// One dive without a cut through a reef of strange living balls, for any song. Their skin is full of small ringed polyps that open and close with the song, each at
// its own note, and light sits deep in every one; each kick runs over the reef down to the smallest ball. In the loudest stretches, in an order picked by chance:
// all of them open wide and call, they close and only thin seams glow, or feelers of light grow out of their rims. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the skin, the light in the polyps
const HOURS = [
  [[0.004, 0.014, 0.018], [1, 0.8, 0.5], [0.05, 0.5, 0.5], [1, 0.45, 0.1]],
  [[0.016, 0.004, 0.02], [1, 0.6, 0.75], [0.5, 0.12, 0.6], [0.3, 1, 0.7]],
  [[0.018, 0.007, 0.003], [1, 0.75, 0.4], [0.7, 0.22, 0.08], [0.15, 0.8, 1]],
  [[0.004, 0.012, 0.005], [0.85, 1, 0.55], [0.2, 0.5, 0.1], [1, 0.2, 0.6]],
  [[0.006, 0.006, 0.026], [0.7, 0.75, 1], [0.15, 0.2, 0.8], [1, 0.75, 0.2]],
];

const REEF = `
// The polyp nearest to a place on a ball: how far its middle is (1 at its edge), the way round it, its own number, and how much room it has at the seams of the net
vec4 polypAt(vec3 on, float number) {
  vec3 a = abs(on), p = a.x > a.y && a.x > a.z ? vec3(on.yz / a.x, sign(on.x)) : a.y > a.z ? vec3(on.zx / a.y, 2.0 * sign(on.y)) : vec3(on.xy / a.z, 3.0 * sign(on.z));
  vec2 at = atan(p.xy) / 0.7853982;            // -1 to 1 on each of the six sides, all cells equally large
  float room = smoothstep(1.0, 0.9, max(abs(at.x), abs(at.y)));
  at = at * 3.5 + 0.5;
  at.x += 0.5 * mod(floor(at.y), 2.0);
  vec2 cell = floor(at), in_ = fract(at) - 0.5;
  float name = chance2(cell + p.z * 17.0 + number * 5.3);
  in_ += 0.16 * vec2(sin(name * 40.0), cos(name * 71.0));
  return vec4(length(in_) / 0.46, atan(in_.y, in_.x), name, room);
}
// How wide a polyp is open, 0 to 1: each has a note of its own
float openOf(float name) {
  float play = bands[int(floor(name * 63.0))];
  return clamp(0.12 + 0.95 * play * (1.0 - 0.9 * hush_) + 0.07 * sin(time * 1.7 + name * 50.0) + 0.75 * calling, 0.03, 1.0);
}

float relief(vec3 on, float number) {
  vec4 polyp = polypAt(on, number);
  float open_ = openOf(polyp.z), hole = 0.10 + 0.42 * open_, tall = polyp.w * (0.7 + 0.5 * polyp.z);
  float frill = 1.0 + 0.10 * sin(polyp.y * 9.0 + polyp.z * 20.0) * smoothstep(0.1, 0.5, polyp.x), r = polyp.x * frill;
  float rim = exp(-pow((r - hole - 0.17) * 6.5, 2.0)), deep = smoothstep(hole + 0.05, hole * 0.35, r);
  float lines = 0.10 * sin((r - hole) * 34.0) * smoothstep(hole, hole + 0.2, r) * smoothstep(1.0, 0.7, r);
  float high_ = (0.075 + 0.045 * open_) * rim - 0.13 * deep + 0.05 * lines;
  if (feelers > 0.01) high_ += feelers * 0.16 * pow(0.5 + 0.5 * cos(polyp.y * 7.0 + polyp.z * 30.0 + 0.8 * sin(time * 2.0 + polyp.z * 9.0)), 5.0) * exp(-pow((r - hole - 0.2) * 5.5, 2.0));
  return -0.36 * tall * high_ + 0.010 * (soft(on * 11.0 + number * 3.0) - 0.5);      // the kit counts what is taken away as more
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.7 + time * 0.03) * 0.6 + soft(rd * 4.6 + vec3(time * 0.04, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.8 * bank * bank) + (tints[2] * 0.10 + tints[3] * 0.05) * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.5, 2.0, reach));
  vec4 polyp = polypAt(on, number);
  float open_ = openOf(polyp.z), hole = 0.10 + 0.42 * open_, frill = 1.0 + 0.10 * sin(polyp.y * 9.0 + polyp.z * 20.0) * smoothstep(0.1, 0.5, polyp.x), away_ = polyp.x * frill;
  float deep = smoothstep(hole + 0.07, hole * 0.4, away_) * polyp.w, rim = exp(-pow((away_ - hole - 0.15) * 7.0, 2.0)) * polyp.w;
  float grain = soft(on * 26.0 + number * 7.0), patch_ = soft(on * 2.4 + number * 3.0);
  vec3 light = mix(tints[3], filmOf(0.3 * polyp.z + 0.1 * number), 0.28), skin = mix(tints[2], tints[3], 0.55 * smoothstep(0.45, 0.8, patch_)) * (0.35 + 0.65 * grain);

  vec3 colour = skin * (0.75 * s.key + 0.10 * s.open_) * mix(0.5, 1.0, s.fine) * (1.0 - 0.8 * deep);
  colour += skin * pow(away, 2.0) * 0.35 * s.open_ + filmOf(0.6 * s.seen + 0.2 * polyp.z + 0.1 * number) * pow(away, 3.0) * 0.45 * s.open_;
  colour += mix(tints[2], light, 0.6) * rim * (0.08 + 0.35 * s.key) * mix(0.4, 1.0, s.fine);
  // The light deep in each polyp, and the rings of light that climb out of it
  float play = bands[int(floor(polyp.z * 63.0))], strong = 0.25 + 1.9 * play * play + 1.0 * s.wave + 1.1 * calling;
  float rings = pow(0.5 + 0.5 * cos(away_ / max(hole, 0.05) * 12.0 + time * 5.0), 3.0);
  colour += light * deep * strong * (0.8 + 1.3 * rings * s.fine) * calm * mix(0.55, 1.0, s.fine);
  colour += light * rim * (0.25 * strong * open_ + 1.4 * hush_ * exp(-pow((away_ - hole) * 16.0, 2.0))) * calm;
  colour += feelers * mix(light, vec3(1.0), 0.25) * pow(0.5 + 0.5 * cos(polyp.y * 7.0 + polyp.z * 30.0 + 0.8 * sin(time * 2.0 + polyp.z * 9.0)), 8.0) * exp(-pow((away_ - hole - 0.2) * 5.5, 2.0)) * polyp.w * (0.5 + 0.8 * beat) * calm;
  // Wet skin
  colour += vec3(1.0, 0.95, 0.9) * (pow(max(dot(r, sun), 0.0), 90.0) * 0.9 + pow(max(dot(r, sun), 0.0), 14.0) * 0.08) * smoothstep(0.0, 0.2, s.key) * calm;
  colour += tints[1] * (0.05 + 0.4 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.25 + 0.5 * beat) * s.open_;
  colour += tints[2] * s.wave * pow(away, 1.6) * 0.6 * calm;
  return veined(s, colour, mix(tints[2], tints[3], smoothstep(0.35, 0.65, soft(s.rd * 3.0 + vec3(time * 0.05, 0.0, 2.0)))) * 0.8 * calm, tints[1] * 0.6 * calm, 9.0);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0035 / (miss + 0.03) + 0.07 * exp(-miss * 4.0)) * (0.5 + 0.8 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildMouthreef(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[2], hours: HOURS, numbers: ["calling", "hush_", "feelers"], glsl: REEF,
    steer: ({over, beat}) => ({calling: over[0] * (0.45 + 0.55 * beat), hush_: over[1], feelers: over[2]}),
  });
}
