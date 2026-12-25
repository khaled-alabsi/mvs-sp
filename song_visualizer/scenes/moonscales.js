// One dive without a cut between scaled bodies that wind round each other without end, for any song, towards a cold moon. Every scale shimmers like oil, light sits
// in the seams between them and plays the song row by row, and each kick runs as a shiver over all bodies down to the smallest. In the loudest stretches, in an order
// picked by chance: the scales rise, the old skin turns to gold, or the markings on the bodies open like eyes. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the moon, the scales, the light in the seams
const HOURS = [
  [[0.004, 0.010, 0.022], [0.75, 0.88, 1], [0.05, 0.35, 0.3], [0.2, 1, 0.7]],
  [[0.014, 0.005, 0.020], [1, 0.85, 0.95], [0.3, 0.06, 0.35], [1, 0.3, 0.75]],
  [[0.016, 0.009, 0.003], [1, 0.88, 0.65], [0.4, 0.2, 0.05], [1, 0.5, 0.1]],
  [[0.003, 0.014, 0.012], [0.8, 1, 0.9], [0.08, 0.25, 0.4], [0.3, 0.75, 1]],
  [[0.018, 0.003, 0.008], [1, 0.8, 0.75], [0.35, 0.04, 0.08], [1, 0.25, 0.15]],
];

const SCALES = `
const float ROUND = 18.0;                  // scales round a body
// The scale at a place of a body: how far from its seam (0 at the seam, 0.5 in its middle), how far from its root to its tip, its row, its column
vec4 scaleAt(vec3 on) {
  vec2 p = vec2((atan(on.y, on.x) / TURN + 0.5) * ROUND, on.z * 4.6);
  vec2 q = vec2(p.x + p.y, p.x - p.y), cell = floor(q), in_ = q - cell;
  vec2 far = min(in_, 1.0 - in_);
  return vec4(min(far.x, far.y), 0.5 + 0.5 * (in_.x - in_.y), cell.x - cell.y, mod(cell.x + cell.y + 1.0, 2.0 * ROUND));
}
// The marking on a body, a row of dark rhombs; 1 in the middle of one
float markAt(vec3 on, float number) {
  float row = scaleAt(on).z, column = scaleAt(on).w;
  float along = abs(fract(row / 14.0 + chance(number)) - 0.5) * 2.0, round_ = abs(fract(column / ROUND) - 0.5) * 2.0;
  return smoothstep(0.75, 0.25, along * 0.75 + round_ * 0.75);
}

float relief(vec3 on, float number) {
  vec4 scale = scaleAt(on);
  float shiver = waveOn * exp(-pow((number - waveAt) * 0.9, 2.0)), up = 0.5 + 0.5 * sin(scale.z * 0.55 - time * 4.0 + number);
  float lift = 0.022 + 0.020 * shiver * up + 0.055 * rising * (0.4 + 0.6 * up);
  float dome = sqrt(clamp(scale.x * 2.0, 0.0, 1.0));
  return 0.030 * (1.0 - dome) + lift * (1.0 - scale.y * smoothstep(0.0, 0.10, scale.x));      // only dug in, so no scale ever reaches the eye
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.6 * bank * bank) + (tints[2] * 0.12 + tints[1] * 0.02) * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.5, 2.0, reach));
  vec4 scale = scaleAt(on);
  float mark = markAt(on, number), name = chance2(vec2(scale.z + number * 7.0, scale.w)), seam = smoothstep(0.09, 0.0, scale.x);
  vec3 film = filmOf(0.55 * s.seen + 0.25 * name + 0.13 * number + 0.2 * scale.y);
  vec3 skin = mix(tints[2] * (0.55 + 0.9 * name), tints[0] * 1.5 + tints[3] * 0.03, mark);
  // The old skin turns to gold, scale after scale
  float turned = golden * smoothstep(0.35, 0.65, golden * 1.3 - 0.35 * name - 0.25 * soft(on * 1.5 + number));
  skin = mix(skin, vec3(0.75, 0.38, 0.08) * (0.25 + 0.6 * name), turned);

  vec3 colour = skin * (1.15 * s.key + 0.14 * s.open_) * (1.0 - 0.7 * seam);
  colour += mix(film, vec3(1.0, 0.7, 0.3), 0.7 * turned) * (0.10 + 0.9 * pow(away, 2.5)) * (0.25 + 0.75 * s.key) * s.open_ * mix(0.6, 1.0, s.fine);
  // The moon on wet scales
  float glint = pow(max(dot(r, sun), 0.0), 60.0) * 1.3 + pow(max(dot(r, sun), 0.0), 9.0) * 0.16;
  colour += tints[1] * glint * smoothstep(0.0, 0.2, s.key) * (1.0 - seam) * (1.0 + 0.8 * turned) * calm;
  colour += tints[1] * (0.05 + 0.5 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.35 + 0.5 * beat) * s.open_;
  // The light in the seams: each row has a note of its own
  float play = bands[int(mod(scale.z * 3.0 + number * 11.0 + 640.0, 64.0))];
  colour += mix(tints[3], film, 0.25) * seam * (0.06 + 1.7 * play * play + 1.1 * s.wave) * calm * mix(0.4, 1.0, s.fine);
  // The markings open like eyes
  float pupil = smoothstep(0.92, 1.0, mark), iris = mark * (1.0 - pupil);
  colour += gazing * (mix(tints[3], vec3(1.0, 0.8, 0.3), 0.5) * iris * (0.35 + 0.7 * beat) * (0.5 + 0.5 * cos(mark * 30.0 - time * 3.0)) - colour * pupil * 0.85) * calm;
  return colour + tints[3] * s.wave * pow(away, 1.7) * 0.5 * calm;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  float moon = smoothstep(0.048, 0.044, miss) * (0.45 + 0.5 * soft((eye + rd * ahead) * 60.0 + 3.0) + 0.2 * soft((eye + rd * ahead) * 170.0));
  return colour + tints[1] * (0.9 * moon + 0.0035 / (miss + 0.03) + 0.08 * exp(-miss * 4.0)) * (0.6 + 0.6 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildMoonscales(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[33], hours: HOURS, numbers: ["rising", "golden", "gazing"], glsl: SCALES,
    steer: ({over, beat}) => ({rising: over[0] * (0.7 + 0.3 * beat), golden: over[1], gazing: over[2]}),
  });
}
