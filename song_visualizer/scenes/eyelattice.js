// One dive without a cut between balls whose skin is one great ornament, for any song. Each cell of the ornament is an eye: they sleep under lined lids, each opens
// with its own note, and every open eye turns to whoever flies past. In the loudest stretches, in an order picked by chance: all of them stare, a blink rolls over
// the whole world like a wave, or rings run out of the pupils as in a trance. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the lids, the eyes
const HOURS = [
  [[0.010, 0.003, 0.020], [1, 0.85, 0.5], [0.34, 0.10, 0.62], [1, 0.78, 0.10]],
  [[0.002, 0.013, 0.012], [1, 0.7, 0.75], [0.03, 0.42, 0.40], [1, 0.25, 0.40]],
  [[0.018, 0.004, 0.003], [0.8, 1, 0.95], [0.60, 0.10, 0.06], [0.20, 0.95, 0.85]],
  [[0.003, 0.006, 0.024], [1, 0.8, 0.6], [0.08, 0.17, 0.72], [1, 0.50, 0.12]],
  [[0.009, 0.011, 0.002], [0.95, 0.8, 1], [0.32, 0.40, 0.05], [0.75, 0.35, 1]],
];

const EYES = `
const float CELLS = 3.0;

// Where a place lies in the ornament: xy in cells, z the side of the ball it is on, w how much room there is at the seams of the net
vec4 netAt(vec3 on) {
  vec3 a = abs(on), p = a.x > a.y && a.x > a.z ? vec3(on.yz / a.x, sign(on.x)) : a.y > a.z ? vec3(on.zx / a.y, 2.0 * sign(on.y)) : vec3(on.xy / a.z, 3.0 * sign(on.z));
  vec2 at = atan(p.xy) / 0.7853982;
  float room = smoothstep(1.0, 0.93, max(abs(at.x), abs(at.y)));
  return vec4(at.x * CELLS, at.y * CELLS * 1.5, p.z, room);
}
// The eye a place belongs to: xy from its middle (-0.5 to 0.5), z its name
vec3 cellAt(vec4 net, float number) {
  vec2 at = net.xy + 0.5;
  at.x += 0.5 * mod(floor(at.y), 2.0);
  vec2 cell = floor(at);
  return vec3(fract(at) - 0.5, chance2(cell + net.z * 17.0 + number * 5.3));
}
// How wide an eye is open: each with its own note. Most sleep at first, and wake one after another over the first minute
float openOf(float name, float number) {
  float play = bands[int(floor(name * 63.0))], up = smoothstep(name * 58.0, name * 58.0 + 5.0, time + 9.0);
  float blink = smoothstep(0.10, 0.0, abs(fract(time * 0.13 + name * 7.0) - 0.5) * 2.0);
  float roll = rolling * smoothstep(0.35, 0.0, abs(fract(number * 0.33 + name * 0.12 - time * 0.9) - 0.5));
  return clamp(max((0.25 + 1.0 * play) * up * (1.0 - blink), staring) * (1.0 - roll), 0.0, 1.0);
}
// How high a place lies over the line of the lids, in parts of a wide open eye: under 0 within the opening
float lidAt(vec2 in_, float open_) {
  float bow = max(1.0 - pow(in_.x / 0.47, 2.0), 0.0);
  return abs(in_.y) - 0.36 * open_ * bow;
}

// Only dug in, so that no form ever reaches the eye
float relief(vec3 on, float number) {
  vec4 net = netAt(on);
  vec3 cell = cellAt(net, number);
  float open_ = openOf(cell.z, number), lid = lidAt(cell.xy, open_), dome = exp(-dot(cell.xy, cell.xy) * 9.0);
  float inside = smoothstep(0.02, -0.02, lid), rim = exp(-pow((lid - 0.035) * 30.0, 2.0)), lines = 0.5 + 0.5 * cos(lid * 75.0);
  return net.w * (0.034 - 0.020 * dome + 0.012 * inside * open_ - 0.010 * rim + 0.004 * lines * (1.0 - inside));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.04, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.6 * bank * bank) + (tints[2] * 0.10 + tints[3] * 0.03) * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.5, smoothstep(0.5, 2.0, reach)), e = length(s.p - eye) * 2.0 * lens / size.y;
  vec4 net = netAt(on);
  vec3 cell = cellAt(net, number);
  float name = cell.z, open_ = openOf(name, number), lid = lidAt(cell.xy, open_), inside = smoothstep(0.012, -0.012, lid) * net.w * smoothstep(0.03, 0.12, open_);
  float play = bands[int(floor(name * 63.0))], strong = 0.35 + 1.2 * play * play + 0.9 * s.wave + 0.7 * staring;

  // The way to the viewer, told in the ornament: a small step towards him along the skin
  vec3 along = -s.rd - s.n * dot(-s.rd, s.n);
  map(s.p + along * 0.02 * reach, e);
  vec2 gaze = netAt(own).xy - net.xy;
  gaze = dot(gaze, gaze) < 0.25 && dot(gaze, gaze) > 1e-9 ? normalize(gaze) * min(length(along), 1.0) * 0.17 : vec2(0.0);
  own = on;

  // The lids: skin with lines that follow the eye, as in an old print
  float lines = smoothstep(0.35, 0.65, 0.5 + 0.5 * cos(lid * 75.0 - time * 0.6)), grain = soft(on * 22.0 + number * 7.0);
  vec3 skin = mix(tints[2], tints[2].yzx, 0.35 * sin(name * 6.0 + number)) * (0.45 + 0.55 * grain), tone = mix(tints[3], filmOf(name * 0.4 + 0.12 * number), 0.35);
  vec3 lids = skin * (1.45 * s.key + 0.24 * s.open_) * mix(0.7, 0.35 + 0.65 * lines, s.fine) + skin * pow(away, 2.0) * 0.55 * s.open_;
  lids += tone * (1.0 - lines) * smoothstep(0.30, 0.0, lid) * (0.05 + 0.40 * strong * play) * s.fine * calm;
  lids += tone * exp(-pow(lid * 45.0, 2.0)) * (0.25 + 0.5 * strong) * calm * mix(0.4, 1.0, s.fine);

  // The eye: a pale ball, an iris with fibres, a pupil that is a slit in the light and grows with the kick
  vec2 q = cell.xy - gaze, far_ = vec2(q.x, q.y * 1.02);
  float r = length(far_) / 0.205, a = atan(far_.y, far_.x), spin = a + trance * (time * 1.6 + r * 3.0);
  float fibres = soft(vec3(cos(spin) * 7.0, sin(spin) * 7.0, r * 1.6 + name * 9.0)) * 0.6 + soft(vec3(cos(spin) * 17.0, sin(spin) * 17.0, r * 2.0)) * 0.4;
  float narrow = mix(0.20, 0.85, clamp(0.25 + 0.55 * beat * bass + 0.3 * (1.0 - s.key), 0.0, 1.0)) * (1.0 - 0.6 * staring);
  float hole = length(vec2(far_.x / (0.40 * narrow + 0.03), far_.y / 0.62)) / 0.205, pupil = smoothstep(1.08, 0.92, hole), iris = smoothstep(1.03, 0.95, r);
  vec3 ball = mix(vec3(0.75, 0.70, 0.66), tone, 0.25) * (0.62 * s.key + 0.20) * (1.0 - 0.5 * smoothstep(0.75, 1.8, r));
  ball += vec3(0.5, 0.05, 0.04) * smoothstep(0.03, 0.0, abs(soft(vec3(cell.xy * 14.0, name * 9.0)) - 0.5)) * 0.35 * smoothstep(1.0, 1.7, r) * s.fine;
  vec3 light = mix(tone, tints[1], 0.6 * smoothstep(0.75, 0.35, r)) * (0.25 + 1.5 * pow(fibres, 1.7)) * (0.55 + 1.1 * strong) * (0.55 + 0.45 * smoothstep(1.0, 0.8, r));
  light = mix(light, filmOf(r * 0.9 - time * 0.55) * (0.4 + 0.9 * pow(0.5 + 0.5 * cos(r * 16.0 - time * 9.0), 3.0)) * 1.25, trance * 0.85);
  ball = mix(ball, light * calm, iris) * (1.0 - 0.97 * pupil);
  // A wet light, and the shadow of the lid
  ball *= mix(0.45, 1.0, smoothstep(0.0, -0.09, lid));
  ball += vec3(1.0, 0.97, 0.92) * (smoothstep(0.040, 0.022, length(cell.xy - gaze * 0.6 - vec2(-0.055, 0.06))) * 0.9 + 0.35 * smoothstep(0.022, 0.012, length(cell.xy - gaze * 0.6 - vec2(0.06, -0.05)))) * s.fine;
  // A trance runs out of the eyes over the lids
  lids += trance * filmOf(length(cell.xy) * 1.4 - time * 0.55) * pow(0.5 + 0.5 * cos(length(cell.xy) * 30.0 - time * 9.0), 4.0) * 0.45 * calm * net.w * s.fine;
  vec3 colour = mix(lids, mix(tone * 0.25 * strong, ball, s.fine), inside);
  colour += tints[2] * s.wave * pow(away, 1.6) * 0.5 * calm;
  return colour + tints[1] * (0.04 + 0.45 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.55 * beat) * s.open_;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0035 / (miss + 0.03) + 0.07 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildEyelattice(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[20], hours: HOURS, numbers: ["staring", "rolling", "trance"], glsl: EYES,
    steer: ({over}) => ({staring: over[0], rolling: over[1], trance: over[2]}),
  });
}
