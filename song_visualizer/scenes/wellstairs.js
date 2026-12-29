// One dive without a cut down a well of stairs without end, for any song. Round every body of black wet stone winds a staircase, water falls from step to step,
// and the lip of each step burns to its own sound. Round all of it winds a staircase that has no foot. A whirl of water opens ahead, one falls through its eye into the next well.
// In the loudest stretches, in an order picked by chance: the water pours over every step; all of it freezes to blue ice; or the steps light up one after the other and the
// light runs down the stairs. At the end one small plate with the name.
import * as THREE from "three";
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildGatedDive} from "../kit/foldworld-gates.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the light on the lips, the second light
const HOURS = [
  [[0.001, 0.008, 0.012], [0.82, 0.98, 1.0], [0.10, 0.78, 0.95], [1.0, 0.52, 0.14]],
  [[0.006, 0.003, 0.014], [0.90, 0.88, 1.0], [0.46, 0.34, 1.0], [0.20, 1.0, 0.80]],
  [[0.002, 0.009, 0.006], [0.86, 1.0, 0.92], [0.12, 0.95, 0.56], [0.95, 0.35, 0.80]],
  [[0.010, 0.005, 0.002], [1.0, 0.93, 0.78], [1.0, 0.56, 0.12], [0.15, 0.70, 1.0]],
  [[0.008, 0.002, 0.010], [1.0, 0.86, 0.98], [0.95, 0.22, 0.75], [0.30, 0.85, 1.0]],
];

const STAIRS = `
const float STEPS = 22.0;          // so many steps on one turn round a body
const float FLIGHTS = 2.0;         // so many flights wind round it beside each other
const float STAND = 0.36;          // the share of the way from one flight to the next that the front of the steps takes

// The staircase that winds round a body: the number of the step on its turn, the flight, how far below the lip of that step one is (0 to 1, then comes the next flight),
// and how far along the step
vec4 stairAt(vec3 on) {
  float round_ = atan(on.y, on.x) / TURN + 0.5, over_;
  if (kind == 1) over_ = on.z * 2.2;
  else if (kind == 3) { over_ = round_ * 20.0; round_ = atan(on.z, length(on.xy) - 1.3) / TURN + 0.5; }
  else if (kind == 4) over_ = length(on.xy) * 3.0;
  else over_ = asin(clamp(on.z / length(on), -1.0, 1.0)) / 1.5707963 * 4.0;
  // From one step to the next it goes down steeply, not in a jump, or a look along the wall meets holes there
  float turn_ = round_ * STEPS, place = floor(turn_), along = fract(turn_), wound = -over_ - (place + 0.5 + 0.5 * smoothstep(0.90, 1.0, along) - 0.5 * smoothstep(0.10, 0.0, along)) / STEPS * FLIGHTS;
  return vec4(place, floor(wound), fract(wound), along);
}

// Only dug in: the steps stand out as far as the smooth body, the wall between two flights lies back
float relief(vec3 on, float number) {
  vec4 stair = stairAt(on);
  float front = smoothstep(0.0, 0.10, stair.z) * smoothstep(STAND + 0.09, STAND, stair.z), joint = smoothstep(0.05, 0.0, min(stair.w, 1.0 - stair.w)) * front, run = soft(on * 17.0 + vec3(0.0, 0.0, time * 0.9));
  return 0.048 * (1.0 - front) + 0.006 * joint + (0.0014 + 0.0030 * pour) * run * (1.0 - frozen) + 0.005 * frozen * soft(on * 13.0) + 0.0020 * soft(on * 31.0);
}

vec3 mistOf(vec3 rd) {
  float bank = soft(rd * 1.8 + time * 0.04) * 0.6 + soft(rd * 4.7 + vec3(2.0, time * 0.05, 0.0)) * 0.4;
  return tints[0] * (0.5 + 4.6 * bank * bank) + tints[2] * 0.09 * pow(bank, 3.0);
}
// What the wet stone throws back: lamps along a wall far off, broken by ripples
vec3 wellOf(vec3 r) {
  float line = pow(0.5 + 0.5 * cos(r.z * 13.0 + atan(r.y, r.x)), 12.0) * smoothstep(1.0, 0.3, abs(r.z)), lamp_ = pow(0.5 + 0.5 * cos(atan(r.y, r.x) * 9.0 + r.z * 3.0), 4.0);
  return tints[0] * 1.0 + mix(tints[2], tints[1], 0.35) * line * lamp_ * 0.95 + tints[1] * 0.10 * smoothstep(0.2, 1.0, r.z);
}
// The light of a step: its own sound, and in the third great moment a light that runs from step to step
float lightOf(float name, float place) {
  float note = bands[int(floor(name * 63.0))];
  return 0.05 + 1.30 * note * note + 0.12 * beat + lit_up * 1.5 * pow(0.5 + 0.5 * cos(TURN * (place - time * 1.0)), 9.0);
}
// Ice: white in its cracks, deep blue where it is thick
vec3 iceOf(vec3 p, float seen, float light) {
  float crack = min(abs(soft(p * 2.2) - 0.5), abs(soft(p * 4.9 + 7.0) - 0.5)), thick_ = soft(p * 1.3 + 2.0);
  float deep_ = soft(p * 3.1 - 5.0), veil = pow(soft(p * vec3(1.2, 1.2, 5.0) + 4.0), 3.0);
  return vec3(0.03, 0.13, 0.22) * (0.25 + 1.3 * thick_ * deep_) + tints[2] * 0.22 * light * thick_ + vec3(0.62, 0.82, 0.95) * (0.16 * smoothstep(0.016, 0.0, crack) * smoothstep(0.35, 0.7, deep_) + 0.55 * veil + 0.30 * pow(1.0 - seen, 2.0));
}

// Behind all bodies stands the well: a staircase winds down its wall without end, water falls from step to step
vec3 sky(vec3 rd) {
  const float ROUND = 26.0;          // so many steps on one turn
  vec3 mist = mistOf(rd), ahead = normalize(-eye), right = normalize(turn[0] - ahead * dot(turn[0], ahead)), up = cross(ahead, right);
  vec3 to = vec3(dot(rd, right), dot(rd, up), dot(rd, ahead));
  float wide_ = max(length(to.xy), 1e-4), deep = to.z / wide_, round_ = atan(to.y, to.x) / TURN + 0.5, down = deep + time * 0.34;
  float small = smoothstep(8.5, 2.5, deep), far_ = exp(-max(deep, 0.0) * 0.28);
  // Which step one looks at: two flights wind round the well, and each step lies a little lower than the one before
  float place = floor(round_ * ROUND), along = fract(round_ * ROUND), wound = down * 1.15 - (place + 0.5) / ROUND * 2.0, flight = floor(wound), below = fract(wound);
  float name = chance2(vec2(mod(place, ROUND), flight * 1.0 + 40.0) + 3.0), count_ = place + flight * ROUND * 0.5, light = lightOf(name, count_ * 0.055);
  vec3 fire = mix(tints[2], tints[3], step(0.84, fract(name * 7.0)));
  vec3 p = vec3(to.xy / wide_, down);
  float stone = soft(p * vec3(7.0, 7.0, 9.0)) * 0.6 + soft(p * vec3(19.0, 19.0, 24.0)) * 0.4, joint = smoothstep(0.0, 0.05, along) * smoothstep(1.0, 0.95, along);
  // From above: the lip of the step, its front, the shadow under it, then the wall down to the next flight
  float front = smoothstep(0.0, 0.02, below) * smoothstep(0.20, 0.18, below), wall_ = smoothstep(0.20, 0.23, below), shade = 1.0 - 0.85 * exp(-(below - 0.20) * 9.0) * wall_;
  vec3 wall = vec3(0.020, 0.023, 0.028) * (0.4 + 1.1 * stone) * mix(1.5 * joint, 0.8 * shade, wall_);
  float lip = exp(-pow((below - 0.012) * 70.0, 2.0)) + 0.6 * exp(-below * 26.0) * front;
  wall += (fire * lip * 1.25 + tints[1] * 0.5 * exp(-pow((below - 0.012) * 130.0, 2.0))) * light * joint;
  wall += fire * light * (0.16 * front * exp(-below * 9.0) + 0.10 * wall_ * exp(-(below - 0.20) * 3.0)) * (0.5 + 0.8 * stone);
  // Water: a thin sheet on the wall, and threads that fall from each lip
  float thread = soft(vec3(round_ * TURN * 0.0 + p.xy * 34.0, below * 2.2 - time * 2.6)), sheet = smoothstep(0.58 - 0.34 * pour, 0.98 - 0.04 * pour, thread) * (1.0 - frozen);
  wall += mix(tints[1], fire, 0.45) * sheet * (0.07 + 0.30 * light + 0.40 * pour * (0.5 + 0.5 * beat)) * mix(0.8, shade * exp(-(below - 0.20) * mix(2.8, 0.8, pour)), wall_);
  wall += wellOf(reflect(to, normalize(vec3(-p.xy, 0.0) + 0.35 * vec3(thread - 0.5, stone - 0.5, thread - stone)))) * 0.14 * (0.4 + 0.6 * front) * shade;
  if (frozen > 0.01) {
    float hang = smoothstep(0.55, 0.0, (below - 0.18) / (0.15 + 0.65 * chance2(vec2(floor(round_ * ROUND * 5.0), flight)))) * wall_ * smoothstep(0.5, 0.2, abs(fract(round_ * ROUND * 5.0) - 0.5) + (below - 0.18) * 0.6);
    wall = mix(wall, iceOf(p * 3.0, 0.7, light) * (0.35 + 0.65 * front + 0.9 * hang) + fire * lip * light * 0.8, 0.85 * frozen);
  }
  vec3 end_ = mist + tints[2] * 0.13 * (0.5 + 0.8 * beat) * smoothstep(1.5, 8.0, deep);
  return mix(end_, wall * 1.4 + mist * 0.3, small * mix(0.32, 1.0, far_));
}

vec3 matter(Spot s) {
  vec3 on = own;
  vec4 stair = stairAt(on);
  // Where the count round the body begins anew, one is a turn further down; the steps are counted along the stairs, so that none has two names
  float number = level, away = 1.0 - s.seen, rest = stair.z, count_ = stair.x + stair.y * STEPS / FLIGHTS, flight = mod(stair.y, FLIGHTS);
  float name = chance2(vec2(count_ + 60.0, flight + number * 3.0 + 2.0)), light = lightOf(name, count_ * 0.055 + number * 0.3) + 0.35 * s.wave;
  vec3 fire = mix(tints[2], tints[3], step(0.84, fract(name * 7.0)));
  float riser = smoothstep(STAND + 0.03, STAND, rest), lip = 1.35 * exp(-pow((rest - 0.075) * 20.0, 2.0)) * smoothstep(0.0, 0.05, min(stair.w, 1.0 - stair.w)), stone = soft(on * 9.0 + number) * 0.55 + soft(on * 27.0) * 0.45;

  // Water stands on the treads and moves in small rings; it is the mirror, the stone below it is black
  vec3 ripple = vec3(soft(on * 11.0 + vec3(time * 0.7, 0.0, 0.0)), soft(on * 11.0 + vec3(0.0, time * 0.7, 5.0)), soft(on * 11.0 + vec3(9.0, 0.0, time * 0.7))) - 0.5;
  vec3 n = normalize(s.n + ripple * mix(0.30, 0.10, riser) * (1.0 - frozen)), r = reflect(s.rd, n);
  float shine = max(dot(r, sun), 0.0), skin = 0.10 + 0.90 * pow(1.0 - max(-dot(n, s.rd), 0.0), 3.0);
  // The wall lies in the shadow of the flight above it
  float shadow = 1.0 - 0.92 * exp(-max(rest - STAND, 0.0) * 5.5);
  vec3 colour = (vec3(0.050, 0.056, 0.066) + tints[2] * 0.020) * (0.25 + 1.2 * stone) * (0.30 + 2.6 * s.key + 0.9 * s.seen) * mix(0.55 * shadow, 1.0, riser);
  colour += wellOf(r) * skin * mix(0.9 * shadow, 1.5, riser) * (0.35 + 0.65 * s.open_) + tints[1] * (1.0 * pow(shine, 70.0) + 0.10 * pow(shine, 8.0)) * s.key;

  // The lip of each step burns, its light falls down the riser and lies on the water of the step below
  colour += (fire * 1.20 * lip + tints[1] * 0.45 * lip * lip * lip) * light * (0.45 + 0.55 * s.open_);
  colour += fire * light * (0.42 * riser * exp(-rest * 6.0) + 0.16 * exp(-max(1.0 - rest, 0.0) * 5.0) + 0.02) * (0.4 + 0.7 * stone);
  // Threads of water fall from each lip over the wall to the next flight
  float thread = soft(vec3((stair.x + stair.w) * 9.0, rest * 1.6 - time * 2.6, number)) * 0.55 + soft(vec3((stair.x + stair.w) * 23.0, rest * 2.2 - time * 3.4, number + 5.0)) * 0.45;
  float fall_ = smoothstep(0.60 - 0.30 * pour, 0.95 - 0.12 * pour, thread) * (1.0 - frozen) * exp(-rest * mix(3.0, 0.7, pour));
  colour += mix(tints[1], fire, 0.40) * fall_ * (0.06 + 0.32 * light + 0.38 * pour * (0.5 + 0.5 * beat)) * (0.4 + 0.6 * s.seen);
  if (frozen > 0.01) colour = mix(colour, iceOf(on * 4.0 + number, s.seen, light) * (0.35 + 0.65 * s.open_) * (0.6 + 1.2 * s.key) + fire * (lip * 0.9 + riser * 0.15) * light + tints[1] * pow(shine, 34.0) * 0.6 * s.key, 0.88 * frozen);

  vec3 far_ = tints[2] * (0.02 + 0.13 * light) * (0.4 + 0.6 * s.open_) + tints[0];
  colour = mix(far_, colour, smoothstep(0.0, 0.7, s.fine));
  colour = veined(s, colour, tints[2] * 0.8, tints[1], 9.0);
  colour += tints[1] * (0.02 + 0.32 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}

// The whirl one falls through: water that turns round an eye, faster and lower the closer it comes. Each of its threads shines as its own sound is loud, the deep ones inside
vec3 whirlAhead(vec3 colour, vec2 at) {
  vec2 off = (at - gate.xy) / gate.z;
  float far = length(off), point = 2.0 / size.y / gate.z;
  if (gate.w > 1.5) return colour * (1.0 - smoothstep(0.80, 1.0, far));
  float in_ = (far - 1.0) / 0.95, place = clamp(in_, 0.0, 0.999), round_ = atan(off.y, off.x), spun = round_ + 2.6 * log(max(far, 1.0)) - time * 0.9;
  vec2 way = vec2(cos(spun), sin(spun));
  // Threads of water: they lie along the turn, so they are fine across it and long round it
  float thread = soft(vec3(way * 2.2, place * 19.0)) * 0.6 + soft(vec3(way * 4.6, place * 43.0 + 5.0)) * 0.4, foam = smoothstep(0.60, 0.80, thread + 0.16 * exp(-place * 5.0));
  float note = bands[int(place * 60.0)], e = 0.02, slope = (soft(vec3(way * 2.2, (place + e) * 19.0)) - soft(vec3(way * 2.2, (place - e) * 19.0))) * 1.2 - 1.1 * exp(-place * 2.6);
  vec3 n = normalize(vec3(off / max(far, 1e-3) * slope, 1.0)), r = reflect(vec3(0.0, 0.0, -1.0), n);
  float shine = pow(max(dot(n, normalize(vec3(-0.50, 0.58, 0.64))), 0.0), 18.0);
  vec3 water = tints[0] * 1.4 + tints[2] * 0.05 + wellOf(r.xzy) * 0.45 + tints[1] * shine * 0.55;
  water += (mix(tints[2], tints[1], 0.35) * foam * 0.95 + tints[2] * pow(thread, 3.0) * 0.8) * (0.14 + 1.35 * note + 0.30 * beat);
  water *= 0.45 + 0.55 * smoothstep(-0.05, 0.35, place);
  float inner_ = exp(-pow((in_ - 0.015) * 46.0, 2.0));
  water += mix(tints[1], tints[2], 0.3) * inner_ * (0.35 + 0.8 * beat);
  // Its outer edge is torn, and melts into the well
  float edge = in_ + 0.10 * (soft(vec3(way * 3.0, 2.0)) - 0.5), covered = smoothstep(1.02, 0.86, edge), here = smoothstep(0.006, 0.014, gate.z), out_ = max(in_ - 1.0, 0.0);
  vec3 beside = colour * (1.0 - 0.65 * exp(-out_ * 3.0)) + tints[2] * 0.10 * exp(-out_ * 2.2) * (0.4 + beat);
  return mix(colour, mix(beside, water, covered), here);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * (0.0032 / (miss + 0.03) + 0.06 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
  return gate.w > 0.5 ? whirlAhead(colour, at) : colour;
}
`;

const GAZE_LIST = [[-0.24, 0.16], [-0.26, 0.13], [-0.23, 0.17], [-0.26, 0.15], [-0.24, 0.13]];

// The wells in the order one falls through them
const WORLD_LIST = ["30", "c16", "b4", "26", "21"];

// `parts.study` names one circle of kit/foldworld-circles.js to be seen alone, with no gate
export function buildWellstairs(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const lookAt = (circle) => ({
    worlds: CIRCLES[circle].map((world, place) => ({...world, sideways: GAZE_LIST[place][0] - (isTall ? 0 : 0.10), lift: GAZE_LIST[place][1] - (isTall ? 0.06 : 0), lens: isTall ? 0.62 : 0.47})),
    hours: HOURS, pace: 2, hasWholeBodies: true, hasWallBehind: true, numbers: ["pour", "frozen", "lit_up"], glsl: STAIRS,
    steer: ({over}) => ({pour: over[0], frozen: over[1], lit_up: over[2]}),
  });
  const alone = {...parts, study: null};
  return parts.study ? buildFoldScene(alone, lookAt(parts.study)) : buildGatedDive(alone, WORLD_LIST.map(lookAt));
}
