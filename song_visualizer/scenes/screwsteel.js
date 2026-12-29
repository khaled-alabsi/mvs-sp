// One dive without a cut through a machine of screws without end, for any song. Every body is turned from steel and carries a screw thread; acid light lies at the foot of
// the thread and runs along it, cut into short pieces that each burn to their own sound. All of it hangs in a rifled barrel that turns past. A coil of steel wire opens
// ahead, one flies through its middle into the next part of the machine.
// In the loudest stretches, in an order picked by chance: the threads open wide and the light floods out; the steel glows from its edges and runs smooth; or the steel
// turns to chrome and rings of light race over it. At the end one small plate with the name.
import * as THREE from "three";
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildGatedDive} from "../kit/foldworld-gates.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the light in the thread, the second light
const HOURS = [
  [[0.005, 0.010, 0.004], [0.92, 1.0, 0.86], [0.45, 1.0, 0.10], [0.10, 0.75, 1.0]],
  [[0.012, 0.007, 0.002], [1.0, 0.93, 0.80], [1.0, 0.52, 0.06], [0.30, 1.0, 0.75]],
  [[0.002, 0.009, 0.014], [0.85, 0.97, 1.0], [0.10, 0.85, 1.0], [1.0, 0.30, 0.60]],
  [[0.012, 0.003, 0.010], [1.0, 0.88, 0.95], [1.0, 0.16, 0.56], [0.95, 0.90, 0.20]],
  [[0.007, 0.004, 0.017], [0.92, 0.88, 1.0], [0.50, 0.32, 1.0], [0.55, 1.0, 0.25]],
];

const STEEL = `
const float STARTS = 2.0;          // so many threads run beside each other on a body
const float PIECES = 14.0;         // so many pieces of light on one turn of a thread

// The thread under a place on a body: how far one is across the threads (a whole number at the foot of each), how far round the body (0 to 1), and how much of the
// place is the flat end of a screw, where no thread runs
vec3 threadAt(vec3 on) {
  float round_ = atan(on.y, on.x) / TURN + 0.5, flat_end = 0.0, over_;
  if (kind == 1) over_ = on.z * 2.6;
  else if (kind == 3) { over_ = round_ * 26.0; round_ = atan(on.z, length(on.xy) - 1.3) / TURN + 0.5; }
  else if (kind == 4) over_ = length(on.xy) * 4.0;
  else { float up = asin(clamp(on.z / length(on), -1.0, 1.0)) / 1.5707963; over_ = up * 6.0; flat_end = smoothstep(0.80, 0.83, abs(up)); }
  return vec3(over_ + round_ * STARTS, round_, flat_end);
}
// 0 at the foot of a thread, 1 on its crest
float crestOf(float across) {
  float far = abs(fract(across + 0.5) - 0.5) * 2.0;
  return smoothstep(mix(0.14, 0.42, wide), mix(0.62, 0.80, wide), far) * (1.0 - 0.75 * molten);
}

// Only dug in: the crest of a thread is as high as the smooth body
float relief(vec3 on, float number) {
  vec3 thread = threadAt(on);
  float deep_ = 1.0 - crestOf(thread.x), sag = molten * 0.020 * soft(on * 7.0 + vec3(0.0, 0.0, time * 0.5));
  // The end of a screw: turned in fine rings, with a hexagon sunk in its middle
  vec2 middle = on.xy * (on.z > 0.0 ? 1.0 : -1.0);
  float six = max(abs(middle.x), abs(middle.x * 0.5) + abs(middle.y) * 0.8660254), end_ = 0.055 * smoothstep(0.150, 0.135, six) + 0.003 * (0.5 + 0.5 * sin(length(middle) * 190.0));
  return mix(0.050 * deep_ + sag, end_, thread.z) + 0.0045 + 0.0012 * soft(on * 60.0);
}

// What the steel throws back: long lamps in a dark hall, seen round the axis of the dive
vec3 hallOf(vec3 r) {
  float round_ = atan(r.y, r.x), up = r.z;
  float lamp_ = pow(0.5 + 0.5 * cos(round_ * 3.0 + 0.6), 14.0) * smoothstep(0.95, 0.15, abs(up)), low = pow(0.5 + 0.5 * cos(round_ * 2.0 - 1.9 + up), 22.0);
  return tints[0] * 1.2 + mix(tints[1], tints[2], 0.25) * (0.55 * lamp_ + 0.22 * low) + tints[2] * 0.05 * smoothstep(-0.2, 1.0, up);
}
vec3 mistOf(vec3 rd) {
  float bank = soft(rd * 1.8 + time * 0.04) * 0.6 + soft(rd * 4.7 + vec3(2.0, time * 0.05, 0.0)) * 0.4;
  return tints[0] * (0.5 + 4.5 * bank * bank) + tints[2] * 0.08 * pow(bank, 3.0);
}
// The light of one piece of a thread
float pieceOf(vec2 cell, float along) {
  float name = chance2(cell * 1.7 + 5.0), note = bands[int(floor(name * 63.0))];
  return (0.05 + 1.35 * note * note + 0.12 * beat) * smoothstep(0.5, 0.36, abs(along - 0.5));
}

// Hot steel: black, dark red, orange, at last nearly white
vec3 glowOf(float heat) {
  float h = clamp(heat, 0.0, 1.1);
  return vec3(1.25, 0.10, 0.02) * smoothstep(0.22, 0.60, h) * h + vec3(0.35, 0.48, 0.04) * smoothstep(0.52, 0.86, h) + vec3(0.25, 0.42, 0.42) * smoothstep(0.80, 1.08, h);
}

// Behind all bodies stands the barrel: a round shaft with eight twisted grooves that turn past on the way to the goal
vec3 sky(vec3 rd) {
  vec3 mist = mistOf(rd), ahead = normalize(-eye), right = normalize(turn[0] - ahead * dot(turn[0], ahead)), up = cross(ahead, right);
  vec3 to = vec3(dot(rd, right), dot(rd, up), dot(rd, ahead));
  float wide_ = max(length(to.xy), 1e-4), deep = to.z / wide_, round_ = atan(to.y, to.x) / TURN + 0.5, down = deep + time * 0.55;
  float across = round_ * 8.0 + down * 0.85, far = abs(fract(across + 0.5) - 0.5) * 2.0, small = smoothstep(11.0, 3.5, deep), far_ = exp(-max(deep, 0.0) * 0.22);
  float land = smoothstep(mix(0.24, 0.50, wide), mix(0.40, 0.66, wide), far), slope = (smoothstep(0.20, 0.44, far) - smoothstep(0.44, 0.60, far)) * sign(fract(across + 0.5) - 0.5);
  // The steel of the barrel, turned in fine rings: a lamp in it is a long streak
  float ring_ = soft(vec3(down * 26.0, to.xy / wide_ * 0.8)), fine = soft(vec3(down * 90.0, 0.0, 2.0)) * smoothstep(5.0, 1.5, deep);
  float streak = pow(0.5 + 0.5 * cos(TURN * (round_ * 3.0) + slope * 2.2 + 0.8 * ring_ + down * 0.35), 5.0);
  vec3 wall = (vec3(0.020, 0.022, 0.026) + tints[1] * streak * (0.10 + 0.05 * beat)) * (0.55 + 0.5 * ring_ + 0.35 * fine) * mix(0.35, 1.0, land);
  // Light at the foot of the grooves, in pieces
  float line = floor(across + 0.5), run = down * 3.0, light = pieceOf(vec2(mod(line, 8.0) + 40.0, floor(run)), fract(run));
  vec3 fire = mix(tints[2], tints[3], step(0.80, chance2(vec2(floor(run), mod(line, 8.0)))));
  wall += (fire * exp(-far * mix(24.0, 11.0, wide)) * 1.3 + tints[1] * 0.5 * exp(-far * 60.0) + fire * 0.13 * exp(-far * 5.0)) * light * (1.0 + 0.8 * wide);
  // The edges of the grooves catch the lamps
  wall += tints[1] * 0.20 * exp(-pow((far - 0.42) * 26.0, 2.0)) * (0.25 + streak) * (0.6 + 0.4 * fine);
  wall = mix(wall, wall * 0.4 + glowOf(0.18 + 0.62 * soft(vec3(down * 2.2 - time * 0.5, to.xy / wide_ * 3.0)) + 0.35 * exp(-pow((far - 0.5) * 7.0, 2.0)) * (0.5 + 0.5 * beat)), molten);
  wall += (tints[1] * 0.5 + filmOf(0.3 * down) * 0.5) * chrome * 0.8 * pow(0.5 + 0.5 * cos(TURN * (down * 0.45 - time * 1.2)), 14.0) * mix(0.4, 1.0, land);
  vec3 end_ = mist + tints[2] * 0.12 * (0.5 + 0.8 * beat) * smoothstep(2.0, 10.0, deep);
  return mix(end_, wall + mist * 0.3, small * mix(0.35, 1.0, far_));
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n), thread = threadAt(on);
  float number = level, away = 1.0 - s.seen, crest = crestOf(thread.x), far = abs(fract(thread.x + 0.5) - 0.5) * 2.0;
  float rings = kind == 1 ? on.z * 60.0 : kind == 3 ? thread.x * 9.0 : thread.x * 14.0;

  // Turned steel: the tool has left fine rings, which draw each lamp out into a streak round the body
  float tool = soft(vec3(rings, thread.y * 5.0, number)), wear = soft(on * 6.0 + number * 3.0), shine = max(dot(r, sun), 0.0);
  float streak = pow(0.5 + 0.5 * cos(TURN * thread.y * 2.0 + dot(r, sun) * 3.0 + number + 0.9 * tool), 6.0);
  vec3 rough = normalize(r + 0.09 * (1.0 - 0.8 * chrome) * (vec3(tool, soft(on * 40.0), tool) - 0.5));
  vec3 colour = hallOf(rough) * (0.55 + 0.45 * wear) * (0.45 + 0.75 * tool) * (0.30 + 0.70 * crest) * s.open_;
  colour += mix(tints[1], vec3(1.0), 0.3) * (0.16 * streak * (0.3 + s.key) + 0.70 * pow(shine, 26.0) * s.key) * (0.4 + 0.6 * tool) * (0.25 + 0.75 * crest) * s.open_;
  colour += vec3(0.020, 0.022, 0.026) * (0.4 + 2.0 * s.key + s.seen);
  colour = mix(colour, colour * vec3(0.66, 0.74, 0.84) + filmOf(0.45 * s.seen + 0.3 * wear) * 0.03, smoothstep(0.35, 0.8, wear) * (1.0 - chrome));
  colour += tints[1] * 0.30 * exp(-pow((far - mix(0.60, 0.80, wide)) * 16.0, 2.0)) * (0.2 * s.seen + s.key + streak * 0.5) * (0.5 + 0.5 * tool) * (1.0 - thread.z) * s.open_;

  // The light at the foot of the thread, in pieces that each play their own sound; it falls on both sides of the thread
  // Where the count round the body begins anew, one is on the thread before; the number of a piece is counted along the thread, so that no piece is cut there
  float run = thread.y * PIECES + time * 0.55, line = floor(thread.x + 0.5);
  vec2 cell = vec2(mod(line, STARTS) + number * 7.0, floor(run) - line * PIECES / STARTS);
  float light = pieceOf(cell, fract(run)) * (1.0 + 0.8 * s.wave) + 0.10 * hush_;
  vec3 fire = mix(tints[2], tints[3], step(0.84, chance2(cell.yx + 3.0)));
  float foot = exp(-far * mix(20.0, 9.0, wide)), spill = exp(-far * 5.0);
  colour += (fire * foot * 1.15 + mix(fire, tints[1], 0.5) * foot * foot * 0.6) * light * (1.0 - thread.z) * (0.45 + 0.55 * s.open_) * (1.0 + 1.5 * wide);
  colour += fire * spill * light * 0.12 * (1.0 - thread.z);
  // In the hexagon at the end of a screw burns a lamp of its own
  vec2 middle = on.xy;
  float six = max(abs(middle.x), abs(middle.x * 0.5) + abs(middle.y) * 0.8660254), key_ = smoothstep(0.16, 0.05, six) * thread.z;
  colour += tints[3] * key_ * (0.10 + 0.9 * bass);

  // The steel glows from its edges and runs
  if (molten > 0.01) {
    float flow = soft(on * 2.4 - vec3(0.0, 0.0, time * 0.35)) * 0.65 + soft(on * 6.5 - vec3(0.0, time * 0.3, 0.0)) * 0.35, skin = soft(on * 17.0 + flow * 3.0);
    float heat = 0.12 + 0.75 * flow + 0.26 * smoothstep(0.5, 0.95, far) * (0.4 + 0.6 * beat) - 0.16 * smoothstep(0.50, 0.70, skin);
    colour = mix(colour, colour * 0.35 + glowOf(heat) * (0.45 + 0.55 * s.seen) * (0.6 + 0.4 * s.open_), molten);
  }
  // Chrome, over which rings of light race towards the goal
  if (chrome > 0.01) {
    float race = pow(0.5 + 0.5 * cos(TURN * (number + thread.x * 0.10 - time * 1.2)), 16.0);
    vec3 bright = hallOf(r) * 1.5 + filmOf(0.6 * s.seen + 0.1 * number) * 0.22 * (0.3 + away) + (tints[1] * 0.5 + fire * 0.6) * race;
    colour = mix(colour, bright * (0.35 + 0.65 * crest) * (0.3 + 0.7 * s.open_), 0.85 * chrome);
  }

  vec3 far_ = tints[2] * (0.02 + 0.16 * light) * (0.4 + 0.6 * s.open_) + tints[0];
  colour = mix(far_, colour, smoothstep(0.0, 0.7, s.fine));
  colour = veined(s, colour, tints[2] * 0.8, tints[1], 9.0);
  colour += tints[1] * (0.02 + 0.35 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
  colour *= 1.25;
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}

// The coil one flies through: three steel wires wound inwards round the way. Between the windings lies light in pieces, the deep sounds inside, the high ones outside
vec3 coilAhead(vec3 colour, vec2 at) {
  vec2 off = (at - gate.xy) / gate.z;
  float far = length(off), point = 2.0 / size.y / gate.z;
  if (gate.w > 1.5) return colour * (1.0 - smoothstep(0.80, 1.0, far));
  float in_ = (far - 1.0) / 0.95, round_ = atan(off.x, -off.y) / TURN, wound = in_ * 5.0 - round_ * 3.0 + time * 0.5, place = floor(wound), across = fract(wound) - 0.5;
  float wire = across / 0.34, body = 1.0 - smoothstep(1.0 - clamp(point * 14.0, 0.02, 0.5), 1.0, abs(wire)), bulge = sqrt(max(1.0 - wire * wire, 0.0));
  // The wire is round: the lamps lie along it as streaks, and the fine rings of the tool cross it
  float streak = pow(max(bulge * 0.86 - wire * 0.5, 0.0), 9.0), lower = pow(max(0.5 * bulge + wire * 0.86, 0.0), 7.0), lamps = 0.35 + 0.65 * pow(0.5 + 0.5 * cos(TURN * (round_ * 2.0 - 0.12)), 2.0);
  vec3 steel = vec3(0.016, 0.018, 0.022) + tints[1] * (0.75 * streak * lamps + 0.05 * bulge) + tints[2] * 0.30 * lower * (0.4 + beat);
  steel *= 0.75 + 0.25 * sin(round_ * TURN * 90.0) * smoothstep(0.006, 0.002, point);
  float piece = fract(round_ * 24.0 + 0.5), note = bands[int(clamp(in_, 0.0, 0.999) * 60.0)] , own_ = 0.45 + 0.55 * chance2(vec2(floor(round_ * 24.0 + 0.5), place));
  vec3 gap = mix(tints[2], tints[3], step(0.86, own_)) * (0.10 + 1.7 * note * own_ + 0.25 * beat) * smoothstep(0.5, 0.38, abs(piece - 0.5)) * smoothstep(0.30, 0.48, abs(across));
  vec3 coil = mix(gap + tints[0], steel, body);
  float inner_ = exp(-pow((in_ - 0.02) * 40.0, 2.0)), rim = exp(-pow((in_ - 1.0) * 26.0, 2.0));
  coil = mix(coil, tints[1] * (0.40 + 0.70 * beat), inner_);
  coil = mix(coil, vec3(0.03) + tints[1] * 0.45 * pow(0.5 + 0.5 * cos(TURN * round_ - 2.4), 6.0), rim);
  float out_ = max(in_ - 1.0, 0.0), covered = smoothstep(1.04 + point, 1.04 - point, in_), here = smoothstep(0.006, 0.014, gate.z);
  vec3 beside = colour * (1.0 - 0.7 * exp(-out_ * 3.0)) + tints[2] * 0.10 * exp(-out_ * 2.2) * (0.4 + beat);
  return mix(colour, mix(beside, coil, covered), here);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * (0.0032 / (miss + 0.03) + 0.06 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
  return gate.w > 0.5 ? coilAhead(colour, at) : colour;
}
`;

const GAZE_LIST = [[-0.24, 0.16], [-0.26, 0.13], [-0.23, 0.17], [-0.26, 0.15], [-0.24, 0.13]];

// The parts of the machine in the order one flies through them
const WORLD_LIST = ["b4", "26", "2", "c1", "30"];

// `parts.study` names one circle of kit/foldworld-circles.js to be seen alone, with no gate
export function buildScrewsteel(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const lookAt = (circle) => ({
    worlds: CIRCLES[circle].map((world, place) => ({...world, sideways: GAZE_LIST[place][0] - (isTall ? 0 : 0.10), lift: GAZE_LIST[place][1] - (isTall ? 0.06 : 0), lens: isTall ? 0.62 : 0.47})),
    hours: HOURS, pace: 2, hasWholeBodies: true, hasWallBehind: true, numbers: ["wide", "molten", "chrome", "hush_"], glsl: STEEL,
    steer: ({over, woken}) => ({wide: over[0], molten: over[1], chrome: over[2], hush_: 1 - woken}),
  });
  const alone = {...parts, study: null};
  return parts.study ? buildFoldScene(alone, lookAt(parts.study)) : buildGatedDive(alone, WORLD_LIST.map(lookAt));
}
