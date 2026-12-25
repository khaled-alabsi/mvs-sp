// One dive without a cut through mountains cut into slabs, for any song that strikes. Every slab is another stone, turns on its own and jerks aside at each kick, and the ore
// in it plays the song. In the loudest stretches, in an order picked by chance: the slabs slide like cards over the glow between them, the ore melts and runs down over the
// stone, or a strike runs through all of it as a ring. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the stone's own colour, the ore
const HOURS = [
  [[0.014, 0.005, 0.020], [1, 0.90, 0.78], [0.12, 0.42, 0.46], [1, 0.44, 0.04]],
  [[0.002, 0.014, 0.022], [0.84, 0.95, 1], [0.50, 0.22, 0.10], [0.12, 1, 0.62]],
  [[0.020, 0.008, 0.003], [0.88, 0.92, 1], [0.62, 0.20, 0.08], [0.10, 0.66, 1]],
  [[0.004, 0.016, 0.008], [1, 0.95, 0.84], [0.46, 0.16, 0.56], [0.92, 0.90, 0.10]],
  [[0.008, 0.004, 0.026], [0.92, 1, 0.95], [0.10, 0.48, 0.24], [0.42, 0.34, 1]],
];

const STONE = `
float seedOf(float number) { return floor(number + 0.5) * 4.7; }
vec3 wayOf(float seed) { return normalize(vec3(sin(seed * 1.3 + 0.4), 1.3 * cos(seed * 0.9), sin(seed * 2.1 + 1.0))); }
vec3 turnAbout(vec3 x, vec3 way, float angle) { float c = cos(angle), d = sin(angle); return x * c + cross(way, x) * d + way * dot(way, x) * (1.0 - c); }
// The slab a place lies in: xyz the place as the turned slab sees it, w its number and, behind the point, how high in it
vec4 slabAt(vec3 on, float seed) {
  vec3 way = wayOf(seed);
  float tall = dot(on, way) * 4.6 + 0.55 * soft(on * 1.2 + seed), high = tall + 0.30 * sin(tall * 2.3 + seed), slab = floor(high), who = chance(slab * 3.7 + seed) - 0.5;
  float angle = who * (0.35 * sin(time * 0.35 + slab) + 0.16 * beat * beat) + slid * 1.5 * sin(time * 0.9 + slab * 1.7);
  return vec4(turnAbout(on, way, angle), high);
}
// How a slab is broken at its rim: steps with hard edges, 0 to 1
float brokenAt(vec3 q, float slab) {
  float field = soft(q * 1.9 + slab * 7.3) * 0.72 + soft(q * 5.0 + slab * 3.1) * 0.28, step_ = field * 7.0;
  return (floor(step_) + smoothstep(0.70, 1.0, fract(step_))) / 7.0;
}
// The ring a strike sends through the stone, in a body that stands at height 0 on its axis
float ringAt(vec3 on, float seed, float number) {
  float far = length(on - wayOf(seed) * 0.9), front = fract(time * 0.62 + number * 0.23) * 3.6;
  float behind = front - far + 0.10 * (soft(on * 7.0 + seed) - 0.5);
  return struck * (exp(-pow(behind * 15.0, 2.0)) + 0.35 * step(0.0, behind) * exp(-behind * 5.0));
}

float relief(vec3 on, float number) {
  float seed = seedOf(number);
  vec4 slab = slabAt(on, seed);
  float which = floor(slab.w), in_ = slab.w - which, joint = smoothstep(0.10 + 0.10 * slid, 0.02, min(in_, 1.0 - in_));
  float broken = brokenAt(slab.xyz, which), grain = soft(slab.xyz * 17.0 + which) * 0.005 + soft(slab.xyz * 41.0) * 0.002;
  float chisel = 0.004 * abs(sin(in_ * 14.0 + 4.0 * soft(slab.xyz * 3.0)));
  float deep = 0.026 * chance(which * 8.3 + seed), crumbled = 0.012 * smoothstep(0.58, 0.40, soft(slab.xyz * 8.0 + which)) * smoothstep(0.35, 0.10, min(in_, 1.0 - in_));
  return clamp(0.002 + deep + 0.075 * max(broken - 0.40, 0.0) + grain + chisel + crumbled + 0.030 * joint - 0.014 * ringAt(on, seed, number), 0.001, 0.060);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.030 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  vec4 slab = slabAt(on, seed);
  vec3 q = slab.xyz;
  float which = floor(slab.w), in_ = slab.w - which, name = chance(which * 5.3 + seed * 1.7), shine = max(dot(r, sun), 0.0), note = bands[int(mod(which * 11.0 + number * 5.0 + 900.0, 62.0))];
  // The nearer a stone, the finer the grain one sees in it
  float close_ = smoothstep(0.5, 1.6, reach), grain = mix(soft(q * 38.0) * 0.5 + soft(q * 14.0 + which) * 0.5, soft(q * 110.0) * 0.45 + soft(q * 260.0) * 0.30 + soft(q * 31.0 + which) * 0.25, close_), joint = smoothstep(0.13 + 0.10 * slid, 0.02, min(in_, 1.0 - in_));

  // Four stones: black basalt, stone in bands like wood, marble with clouds, glass of a volcano
  float bent = in_ * 9.0 + 5.0 * soft(q * 2.2 + which * 3.0), band_ = 0.5 + 0.5 * sin(bent * 2.0), cloud = soft(q * 3.0 + 2.0 * soft(q * 1.7 + which));
  vec3 basalt = vec3(0.055, 0.058, 0.066) * (0.4 + 1.2 * grain), banded = mix(tints[2] * 0.30, vec3(0.30, 0.28, 0.25), band_ * band_) * (0.5 + 0.8 * grain);
  vec3 marble = mix(vec3(0.34, 0.33, 0.34), tints[2] * 0.22, smoothstep(0.35, 0.65, cloud)) * (0.7 + 0.5 * grain), glass_ = vec3(0.012) + tints[2] * 0.05 * cloud;
  vec3 body = name < 0.30 ? basalt : name < 0.60 ? banded : name < 0.80 ? marble : glass_;
  float gloss = name < 0.30 ? 0.10 : name < 0.60 ? 0.20 : name < 0.80 ? 0.35 : 1.0;
  vec3 colour = body * (tints[1] * 1.9 * s.key + 0.28 * s.open_);
  colour += (sky(r) * 5.0 + tints[1] * (0.5 * pow(shine, 9.0) + 1.6 * pow(shine, 60.0)) * s.key) * gloss * (0.25 + 0.75 * away) * s.open_ * calm;
  colour += mix(tints[2], filmOf(0.4 * name + 0.5 * away), 0.4) * 0.22 * pow(away, 2.6) * s.open_ * (0.4 + gloss);

  // Ore: veins that branch, metal at their rim and light in the middle, each slab with its note; and grains that glint
  float vein = abs(soft(q * 2.7 + which * 5.0 + 0.7 * soft(q * 6.0)) - 0.5), twig = abs(soft(q * 7.0 + which * 2.0) - 0.5), rich = smoothstep(0.42, 0.60, soft(q * 1.4 + which * 9.0));
  float ore = max(smoothstep(0.055, 0.010, vein), 0.6 * smoothstep(0.030, 0.006, twig)) * rich * mix(0.4, 1.0, s.fine), core = smoothstep(0.020, 0.0, vein) * rich;
  vec3 metal = mix(tints[3], vec3(1.0, 0.86, 0.60), 0.35);
  colour = mix(colour, metal * (0.10 * s.key + 0.7 * pow(shine, 5.0) * s.key + 0.03 * s.open_) * (0.5 + grain), ore * 0.85);
  float hot = min(note * note * 1.5 + 0.22 * s.wave + 0.12 * bass, 1.3);
  colour += tints[3] * (0.65 * core + 0.18 * ore) * hot * calm + metal * smoothstep(0.84, 0.95, soft(q * 230.0)) * 0.6 * pow(shine, 5.0) * s.fine * s.fine * smoothstep(0.7, 0.2, reach);

  // The joints: dark, with glow far in, wide open when the slabs slide
  float breath = soft(on * 5.0 + vec3(0.0, time * 0.5, seed));
  colour *= 1.0 - 0.85 * joint;
  colour += tints[3] * joint * joint * (0.05 + 0.30 * smoothstep(0.45, 0.75, breath) * (0.3 + s.wave) + slid * (0.25 + 0.75 * beat) * (0.4 + breath)) * calm;

  // Molten ore: it runs down over the stone in ropes with a dark skin
  vec3 slant = turnAbout(on, vec3(0.577), 0.7 + seed), curve_ = slant + 0.22 * vec3(sin(slant.y * 4.0 + seed), 0.0, sin(slant.y * 3.1 + slant.x * 2.0)), down_ = curve_ * vec3(4.6, 1.3, 4.6) + vec3(0.0, time * 0.45, seed);
  float run = soft(down_) * 0.62 + soft(down_ * 2.3 + 5.0) * 0.38, wet = molten * smoothstep(0.515, 0.545, run), rope = abs(soft(curve_ * vec3(13.0, 4.0, 13.0) + 2.0 * soft(on * 6.0) + vec3(0.0, time * 0.9, 0.0)) - 0.5), hot_ = smoothstep(0.13, 0.01, rope);
  colour = mix(colour, vec3(0.010) + tints[3] * tints[3] * (0.10 + 0.75 * hot_) + mix(tints[3], vec3(1.0, 0.92, 0.75), 0.5) * pow(hot_, 3.0) * (0.20 + 0.45 * beat), wet * mix(0.8, 1.0, calm));
  colour += tints[3] * molten * exp(-pow((run - 0.515) * 42.0, 2.0)) * 0.30 * calm;

  // The strike: a thin ring of light, dust behind it, all ore on its way burns
  float ring = ringAt(on, seed, number), dust = soft(on * 12.0 + time * 0.4);
  colour += ring * (mix(tints[1], tints[3], 0.45) * (0.30 + 1.1 * dust * dust) + tints[3] * ore * 1.4) * (0.6 + 0.5 * beat) * calm;

  vec3 far_ = (tints[0] * 1.5 + tints[2] * 0.08 * (0.25 + 0.75 * s.key) + tints[3] * 0.030 * beat) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  // Stones smaller than a point of the picture: ore runs in glowing veins through dark rock
  colour = veined(s, colour, tints[3] * 0.8 * calm, mix(tints[3], vec3(1.0, 0.86, 0.60), 0.35) * 0.6 * calm, 8.0);
  colour *= 1.7;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.3) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildStonelayers(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "b0"], hours: HOURS, numbers: ["slid", "molten", "struck"], glsl: STONE,
    steer: ({over}) => ({slid: over[0], molten: over[1], struck: over[2]}),
  });
}
