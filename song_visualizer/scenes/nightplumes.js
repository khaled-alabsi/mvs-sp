// One dive without a cut between bodies grown over with black feathers without end, for any song of the night. A feather has no colour of its own: where the light slides
// along its barbs it burns in green, violet or gold, and each carries one eye that opens with its note. In the loudest stretches, in an order picked by chance: all feathers
// rise and shiver, the eyes burn, or a wave of colour runs from feather to feather into the depth. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the moon, the first sheen, the second
const HOURS = [
  [[0.010, 0.004, 0.030], [0.80, 0.88, 1], [0.05, 0.80, 0.55], [0.45, 0.12, 1]],
  [[0.002, 0.014, 0.022], [1, 0.90, 0.70], [0.05, 0.45, 1], [1, 0.55, 0.05]],
  [[0.016, 0.003, 0.018], [0.85, 0.95, 1], [0.95, 0.10, 0.60], [0.05, 0.75, 1]],
  [[0.004, 0.012, 0.006], [1, 0.95, 0.75], [0.60, 0.90, 0.05], [0.02, 0.60, 0.70]],
  [[0.012, 0.007, 0.002], [0.85, 0.85, 1], [1, 0.42, 0.04], [0.30, 0.20, 1]],
];

const PLUMES = `
const float ROUND = 10.0;                  // feathers round a ring's tube, an even number
// The feather one sees at a place of a ring. x: across it, -1 to 1 at its edge; y: along it, 0 at the root to 1 at the tip; z: its row; w: its column
vec4 plumeAt(vec3 on) {
  float round_ = atan(on.y, on.x) / TURN + 0.5, tube = atan(on.z, length(on.xy) - 1.3) / TURN + 0.5, many = 40.0;
  vec2 p = vec2(tube * ROUND, round_ * many);
  vec4 best = vec4(2.0, 0.0, 0.0, 0.0);
  // The feathers of three rows lie over each other like tiles: the upper one that covers the place counts
  for (int i = 0; i < 3; i++) {
    float row = floor(p.y) - float(i), shift = 0.5 * mod(row, 2.0), column = floor(p.x - shift), x = (fract(p.x - shift) - 0.5) * 2.0, y = (p.y - row) / 2.75;
    float wide = 1.16 * sqrt(max(1.0 - pow(max(y * 1.7 - 0.7, 0.0), 2.0), 0.0));
    if (y < 1.0 && abs(x) < min(wide, 1.0)) { best = vec4(x / wide, y, mod(row + many, many), mod(column + ROUND, ROUND)); }
  }
  return best;
}
float nameOf(vec4 plume, float number) { return chance2(vec2(plume.z + floor(number + 0.5) * 7.0, plume.w + 3.0)); }

float relief(vec3 on, float number) {
  vec4 plume = plumeAt(on);
  if (plume.x > 1.5) return 0.05;
  float wave_ = waveOn * exp(-pow((number - waveAt) * 0.9, 2.0)), shiver = 0.5 + 0.5 * sin(plume.z * 0.8 - time * 5.0 + plume.w);
  float lift = 0.60 + 0.4 * (1.0 - rising) - 0.25 * wave_ * shiver - 0.35 * rising * shiver;           // tips stand up, roots lie deep
  float shaft = smoothstep(0.10, 0.03, abs(plume.x)) * smoothstep(1.0, 0.6, plume.y);
  return clamp(0.052 * lift * (1.0 - plume.y * 0.85) + 0.012 * plume.x * plume.x - 0.006 * shaft + 0.002 * sin((plume.y * 46.0 - abs(plume.x) * 15.0)), 0.001, 0.06);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + (tints[3] * 0.04 + tints[2] * 0.03) * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec4 plume = plumeAt(own);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), name = nameOf(plume, number);
  if (plume.x > 1.5) return tints[0] * 0.5 * s.open_;
  float side = abs(plume.x), barb = sin(plume.y * 92.0 - side * 30.0 + name * 6.0), strand = 0.55 + 0.45 * barb * s.fine;
  float shaft = smoothstep(0.075, 0.03, side) * smoothstep(1.0, 0.7, plume.y), split = smoothstep(0.90, 1.0, side) + smoothstep(0.55, 0.75, soft(vec3(plume.y * 9.0, plume.z, plume.w * 3.0 + name * 9.0))) * smoothstep(0.5, 1.0, side) * 0.6;

  // The barbs lie aslant, one half of the feather to each side: light runs over them as over hair
  vec3 along = normalize(vec3(-own.y, own.x, 0.0) + 1e-5), slant = normalize(along + cross(s.n, along) * sign(plume.x) * 0.9);
  vec3 halfway = normalize(sun - s.rd);
  float hair = sqrt(max(1.0 - pow(dot(slant, halfway), 2.0), 0.0)), gleam = pow(hair, 24.0), wide = pow(hair, 5.0);
  float turn_ = 0.55 * s.seen + 0.35 * plume.y + 0.22 * name + 0.06 * number + hue * 2.0;
  vec3 sheen = mix(tints[2], tints[3], 0.5 + 0.5 * sin(TURN * turn_));
  sheen = mix(sheen, filmOf(turn_ * 1.1 + 0.25 * side), 0.45);

  vec3 colour = vec3(0.012, 0.012, 0.016) * (1.0 + 2.0 * s.key) * strand;
  colour += sheen * strand * (0.75 * wide * (0.10 + 0.9 * s.key) + 0.16 * pow(away, 1.5)) * s.open_ * (1.0 - 0.8 * split) * mix(0.75, 1.0, calm);
  colour += tints[1] * gleam * s.key * 0.55 * strand * calm + vec3(0.16, 0.15, 0.14) * shaft * (0.5 * s.key + 0.2 * s.open_);

  // The eye near the tip: a dark pupil, a burning ring, a pale halo; it opens with its note
  vec2 e = vec2(plume.x * 0.60, (plume.y - 0.70) * 1.9);
  float play = bands[int(mod(name * 977.0, 62.0))], far = length(e), open_ = 0.16 + 0.14 * play + 0.14 * burning;
  float ring = exp(-pow((far - open_ * 1.25) * 17.0, 2.0)), halo = smoothstep(open_ * 2.4, open_ * 1.6, far), pupil = smoothstep(open_, open_ * 0.75, far);
  colour = mix(colour, colour * 0.4 + sheen.gbr * 0.16 * strand * (0.4 + s.key), halo * 0.85);
  colour += mix(tints[3], tints[1], 0.25) * ring * (0.10 + 1.5 * play * play + 0.55 * s.wave + burning * (0.9 + 0.7 * beat)) * strand * calm * mix(0.35, 1.0, s.fine);
  // In the pupil lies a drop of the other colour, darkest at its edge, with a wet light on it
  vec3 drop_ = mix(tints[3], tints[2], smoothstep(0.0, open_, far)) * (0.10 + 0.50 * play + 0.20 * beat) * smoothstep(open_, 0.0, far) + tints[1] * 0.7 * smoothstep(0.05, 0.02, length(e - vec2(0.05, 0.06))) * s.key;
  colour = mix(colour, tints[0] * 0.4 + drop_ * calm + tints[2] * 0.8 * burning * exp(-far * 14.0), pupil);

  // Colour that runs from feather to feather
  float front = fract((plume.z * 3.0 + plume.w * 4.0) / 40.0 + number * 0.31 - time * 0.45), lit = running * smoothstep(0.55, 1.0, front) * smoothstep(0.0, 0.03, 1.0 - front);
  colour += mix(tints[2], tints[3], fract(name * 3.0)) * lit * strand * (0.55 + 0.5 * beat) * (1.0 - 0.8 * split) * calm;

  vec3 far_ = (sheen * 0.10 + tints[0]) * (0.4 + 0.6 * s.open_) * (0.6 + 0.9 * s.key);
  colour = mix(far_, colour, mix(0.15, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[1] * 0.06 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  // Rings smaller than a point of the picture: the sheen of the feathers runs in glowing veins from one colour into the other
  colour = veined(s, colour, mix(tints[2], tints[3], smoothstep(0.35, 0.65, soft(s.rd * 3.0 + vec3(time * 0.05, 0.0, 2.0)))) * 0.8 * calm, tints[1] * 0.5 * calm, 10.0);
  colour *= 1.7;
  return colour / (1.0 + 0.40 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0040 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildNightplumes(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c4"], hours: HOURS, numbers: ["rising", "burning", "running"], glsl: PLUMES,
    steer: ({over}) => ({rising: over[0], burning: over[1], running: over[2]}),
  });
}
