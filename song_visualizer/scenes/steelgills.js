// One dive without a cut through a machine that breathes, for any song. Every ring is a turbine of dark steel whose fins open and close like gills, in the time of the
// song, and heat stands behind them; clamps with bolts hold them, and the steel shows the colours it takes in fire. In the loudest stretches, in an order picked
// by chance: the fins race round the rings, the steel gets so hot that it glows, or sparks fly out of every seam. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the steel, the heat
const HOURS = [
  [[0.002, 0.009, 0.014], [0.75, 0.9, 1], [0.24, 0.32, 0.40], [1, 0.26, 0.03]],
  [[0.014, 0.004, 0.003], [1, 0.8, 0.65], [0.40, 0.29, 0.25], [0.06, 0.70, 1]],
  [[0.003, 0.012, 0.007], [0.8, 1, 0.85], [0.24, 0.36, 0.30], [1, 0.08, 0.38]],
  [[0.009, 0.003, 0.017], [0.9, 0.8, 1], [0.31, 0.27, 0.42], [0.50, 1, 0.05]],
  [[0.011, 0.008, 0.002], [1, 0.92, 0.7], [0.38, 0.34, 0.25], [0.52, 0.18, 1]],
];

const STEEL = `
const float FINS = 96.0, HELD = 8.0;      // how many fins stand round a ring, and in how many parts clamps divide them

// The fin a place belongs to: x across it (-0.5 to 0.5), y its number round the ring, z the way round the tube, w how near a clamp is (0 at its middle)
vec4 finAt(vec3 on) {
  float round_ = atan(on.y, on.x) / TURN + 0.5, over_ = atan(on.z, length(on.xy) - 1.3) / TURN;
  float lane = round_ * FINS + 0.35 * sin(over_ * TURN), part = fract(round_ * HELD) - 0.5;
  return vec4(fract(lane) - 0.5, mod(floor(lane), FINS), over_, (0.5 - abs(part)) * FINS / HELD);
}
// How far a fin is open, 0 to 1: the whole ring breathes, a little later from fin to fin, and each fin moves with its own band
float openOf(float fin, float number) {
  float breath = 0.5 + 0.5 * sin(TURN * (time * 134.0 / 60.0 / 4.0 - number * 0.21)), race = pow(0.5 + 0.5 * sin(TURN * (fin / FINS * 5.0 - time * 2.2 + number * 0.3)), 2.0);
  float play = bands[int(mod(fin * 7.0 + number * 3.0 + 640.0, 64.0))];
  return clamp(0.08 + 0.62 * smoothstep(0.2, 0.9, breath) + 0.55 * play * play, 0.0, 1.0) * (1.0 - racing) + racing * race;
}

// Only dug in, so that no form ever reaches the eye: the gaps lie deep, a fin leans, a clamp stands above all
float relief(vec3 on, float number) {
  vec4 f = finAt(on);
  float open_ = openOf(f.y, number), gap = 0.06 + 0.30 * open_, held = smoothstep(0.75, 0.62, f.w), lean = (f.x + 0.5) * (0.4 + 0.6 * open_);
  float deep = smoothstep(0.5 - gap - 0.03, 0.5 - gap + 0.03, f.x + 0.5 - 0.25) * smoothstep(0.5, 0.44, abs(f.x));
  float bolt = smoothstep(0.30, 0.22, length(vec2((f.w - 0.32) * 1.5, (fract(f.z * 10.0) - 0.5) * 1.6)));
  return mix(0.016 + 0.014 * lean + 0.030 * deep, 0.006 - 0.006 * bolt, held);
}

// What steel mirrors: a dark hall with rows of lamps
vec3 hallAt(vec3 r) {
  float high_ = r.y * 0.5 + 0.5, rows = smoothstep(0.82, 0.97, sin(r.y * 13.0 + 1.0)) * smoothstep(0.2, 0.9, sin(atan(r.z, r.x) * 9.0) * 0.5 + 0.5);
  return tints[0] * 3.0 + tints[1] * (0.10 * high_ + 0.75 * rows) + tints[3] * 0.20 * smoothstep(0.3, -0.9, r.y);
}

vec3 sky(vec3 rd) {
  float smoke = soft(rd * 1.8 + vec3(0.0, -time * 0.05, 0.0)) * 0.6 + soft(rd * 4.6 + vec3(time * 0.04, -time * 0.10, 0.0)) * 0.4, breath = 0.6 + 0.4 * sin(TURN * time * 134.0 / 60.0 / 4.0);
  return tints[0] * (0.3 + 4.4 * smoke * smoke) + tints[3] * 0.10 * pow(smoke, 3.0) * breath;
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.5, 2.0, reach));
  vec4 f = finAt(on);
  float open_ = openOf(f.y, number), gap = 0.06 + 0.30 * open_, held = smoothstep(0.75, 0.62, f.w), play = bands[int(mod(f.y * 7.0 + number * 3.0 + 640.0, 64.0))];
  float deep = smoothstep(0.5 - gap - 0.03, 0.5 - gap + 0.03, f.x + 0.25) * smoothstep(0.5, 0.44, abs(f.x)) * (1.0 - held);
  float worn = soft(on * 5.0 + number * 3.0), brushed = soft(vec3(f.x * 3.0, f.z * 260.0, f.y)) * s.fine + 0.5 * (1.0 - s.fine);

  // Brushed steel: a mirror of the hall, drawn long across the fin, with the colours fire leaves on it
  vec3 r = reflect(s.rd, normalize(s.n + 0.10 * (brushed - 0.5)));
  float burnt = smoothstep(0.35, 0.75, worn + 0.25 * open_);
  vec3 steel = tints[2] * (0.55 + 0.45 * brushed) * (1.0 - 0.55 * smoothstep(0.55, 0.8, soft(on * 11.0 + number)));
  vec3 temper = mix(vec3(1.0), 0.25 + 1.5 * filmOf(worn * 1.1 + 0.25 * away + 0.12 * number), 0.75 * burnt);
  vec3 colour = steel * temper * (0.75 * s.key + 0.16 * s.open_);
  colour += hallAt(r) * steel * temper * (0.9 + 2.6 * pow(away, 3.0)) * (0.35 + 0.65 * s.open_) * 1.7;
  colour += tints[1] * pow(max(dot(r, sun), 0.0), 36.0) * (0.35 + 0.5 * brushed) * smoothstep(0.0, 0.2, s.key) * calm;

  // The clamps with their bolts, and a lamp in each that keeps the time
  float bolt = smoothstep(0.30, 0.24, length(vec2((f.w - 0.32) * 1.5, (fract(f.z * 10.0) - 0.5) * 1.6)));
  colour *= mix(1.0, 0.45 + 0.75 * bolt, held);
  colour += tints[3] * held * smoothstep(0.10, 0.02, abs(f.w - 0.02)) * (0.10 + 1.3 * beat + 0.8 * s.wave) * calm;

  // The heat behind the fins: it swells with the breath and flickers
  float flame = soft(vec3(on.xy * 6.0, on.z * 6.0 - time * 1.8) + number) * 0.65 + soft(vec3(on.xy * 15.0, on.z * 15.0 - time * 3.6)) * 0.35;
  float hot = deep * (0.22 + 0.55 * open_ + 0.8 * play * play + 0.35 * s.wave) * (0.35 + 1.1 * flame);
  // A grille stands before it, and the fire is dark where the flames part
  float bars_ = smoothstep(0.16, 0.24, abs(fract(f.z * 56.0) - 0.5)), vein = smoothstep(0.25, 0.75, flame);
  hot *= mix(0.55, bars_ * (0.25 + 1.1 * vein), s.fine);
  vec3 fire = tints[3] * hot + mix(tints[3], tints[1], 0.6) * pow(hot, 3.0) * 0.30;
  colour = colour * (1.0 - 0.9 * deep) + fire * calm * mix(0.30, 1.0, s.fine);
  colour += tints[3] * smoothstep(0.30, 0.0, abs(f.x - 0.25 + gap)) * (1.0 - deep) * (1.0 - held) * open_ * 0.14 * calm;

  // Steel that glows itself: dark red first where it is thin, then all of it, with scale that breaks off
  float scale_ = smoothstep(0.42, 0.55, soft(on * 8.0 + vec3(0.0, time * 0.25, number)));
  float glow = heated * (0.12 + 0.88 * scale_) * (0.35 + 0.35 * beat + 0.4 * flame);
  colour += (tints[3] * glow * 0.8 + tints[1] * pow(glow, 3.0) * 0.25) * calm * (1.0 - 0.4 * deep);

  // Sparks: short bright strokes that shoot round the tube out of the seams
  float lane = floor(f.z * 90.0), fast = fract(time * (0.9 + 0.8 * chance(lane)) + chance(lane + f.y * 0.0 + number * 9.0) - (f.y + f.x) / FINS * 6.0);
  float spark = pow(1.0 - fast, 14.0) * step(0.55, chance(lane * 3.0 + floor(time * 1.7) + number)) * smoothstep(0.5, 0.2, abs(fract(f.z * 90.0) - 0.5));
  colour += sparking * mix(tints[3], tints[1], 0.55) * spark * 2.6 * mix(0.35, 1.0, s.fine) * calm;
  colour += tints[1] * (0.03 + 0.35 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;

  // Far off, heat runs in glowing veins over dark steel
  return veined(s, colour, tints[3] * calm, tints[1] * calm, 9.0);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  // Smoke lies before what is far
  float smoke = soft(vec3(at * 1.6 + vec2(0.0, -time * 0.10), time * 0.05)) * 0.6 + soft(vec3(at * 4.0 + vec2(0.0, -time * 0.22), time * 0.08)) * 0.4;
  colour += tints[2] * 0.06 * smoothstep(0.45, 0.8, smoke) * smoothstep(0.4, 1.6, t < 0.0 ? 2.0 : t);
  return colour + tints[1] * (0.0040 / (miss + 0.03) + 0.08 * exp(-miss * 3.8)) * (0.4 + 1.0 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildSteelgills(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[28], hours: HOURS, numbers: ["racing", "heated", "sparking"], glsl: STEEL,
    steer: ({over}) => ({racing: over[0], heated: over[1], sparking: over[2]}),
  });
}
