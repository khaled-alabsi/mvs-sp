// One dive without a cut through a ruin of porcelain that was broken and mended with gold, for any song that breaks things. Black and ivory shards under a deep glaze, painted
// with patterns nobody can read; the gold in the joints carries the kick and the shards glow from inside with their notes. In the loudest stretches, in an order picked by
// chance: the shards come apart, the gold runs hot, or a second painting burns below the glaze. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the paint, the light inside the shards
const HOURS = [
  [[0.004, 0.012, 0.030], [1, 0.90, 0.72], [0.02, 0.14, 0.62], [0.10, 0.65, 1]],
  [[0.004, 0.020, 0.016], [1, 0.95, 0.80], [0.01, 0.34, 0.22], [0.15, 1, 0.55]],
  [[0.018, 0.005, 0.030], [0.90, 0.92, 1], [0.30, 0.04, 0.50], [0.75, 0.25, 1]],
  [[0.003, 0.018, 0.026], [1, 0.85, 0.65], [0.01, 0.30, 0.38], [1, 0.40, 0.05]],
  [[0.014, 0.010, 0.004], [0.90, 0.95, 1], [0.45, 0.16, 0.01], [0.05, 0.80, 0.85]],
];

const SHARDS = `
// The shard a place belongs to. x: how far from its joint (0 in the joint), y: its name, zw: a place on it in its own turned measure
vec4 shardAt(vec3 on, float seed) {
  vec3 bent = vec3(soft(on * 3.0 + seed), soft(on * 3.0 + seed + 8.0), soft(on * 3.0 + seed + 16.0)) - 0.5;
  vec3 p = on * 2.3 + bent * 0.35 + seed, cell = floor(p - 0.5), nearest = vec3(0.0);
  float one = 9.0, two = 9.0, name = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = cell + vec3(float(i - (i / 2) * 2), float((i / 2) - (i / 4) * 2), float(i / 4));
    float a = chance2(c.xy + c.z * 17.3), b = chance2(c.yz + c.x * 11.7 + 5.0), d = chance2(c.zx + c.y * 13.1 + 9.0);
    vec3 away = p - c - 0.5 - (vec3(a, b, d) - 0.5) * 0.62;
    float far = dot(away, away);
    if (far < one) { two = one; one = far; name = a; nearest = away; } else if (far < two) two = far;
  }
  float turn_ = name * TURN;
  vec2 flat_place = vec2(nearest.x * cos(turn_) + nearest.y * sin(turn_), nearest.z * cos(turn_) + (nearest.y * cos(turn_) - nearest.x * sin(turn_)) * 0.6);
  return vec4(sqrt(two) - sqrt(one), name, flat_place);
}
float seedOf(float number) { return floor(number + 0.5) * 4.7; }

float relief(vec3 on, float number) {
  vec4 shard = shardAt(on, seedOf(number));
  float wave_ = waveOn * exp(-pow((number - waveAt) * 0.9, 2.0)), gap = 0.030 + 0.12 * apart;
  float edge = smoothstep(gap, gap * 0.45, shard.x), tilt = 0.022 + (shard.z * 0.6 + shard.w * 0.4) * 0.012;
  float drop_ = apart * (0.012 + 0.030 * chance(shard.y * 91.0) * (0.7 + 0.3 * sin(time * 1.3 + shard.y * 40.0)));
  // The gold stands a little proud of the joint while the shards are whole, and lies deep when they part
  float gold = edge * mix(-0.010 - 0.004 * wave_, 0.030, smoothstep(0.0, 0.4, apart));
  return clamp(tilt + drop_ * (1.0 - edge) + gold, 0.001, 0.08);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.6 * bank * bank) + (tints[3] * 0.03 + vec3(0.06, 0.035, 0.008)) * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

// Painted lines of one hand: arcs, combs of strokes and rows of drops, another one on each shard
float paintingAt(vec2 p, float name) {
  float kind_ = floor(name * 5.0), far = length(p), a = atan(p.y, p.x), line;
  if (kind_ < 1.0) line = abs(fract(far * 7.0 + 0.10 * sin(a * 9.0)) - 0.5) - 0.12;
  else if (kind_ < 2.0) line = abs(fract((p.x + 0.16 * sin(p.y * 13.0)) * 7.5) - 0.5) - 0.11;
  else if (kind_ < 3.0) line = length(fract(p * 6.0 + vec2(0.0, 0.5 * mod(floor(p.x * 6.0), 2.0))) - 0.5) - 0.24;
  else if (kind_ < 4.0) line = abs(fract(far * 5.0 - a / TURN * 3.0) - 0.5) - 0.15;
  else line = abs(sin(p.x * 21.0) * sin(p.y * 21.0)) - 0.16;
  return smoothstep(0.03, -0.03, line);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  vec4 shard = shardAt(on, seed);
  float gap = 0.030 + 0.12 * apart, joint = smoothstep(gap, gap * 0.62, shard.x), name = shard.y, black = step(0.30, fract(name * 7.3));
  float shine = max(dot(r, sun), 0.0), room = pow(max(r.y * 0.5 + 0.5, 0.0), 3.0);

  // Porcelain: hair cracks in the glaze, brush strokes under it, a hard small light and a wide soft one on it
  float hair = smoothstep(0.018, 0.0, abs(soft(on * 15.0 + seed) - 0.5)) * 0.35 * s.fine, tone = 0.9 + 0.2 * soft(on * 6.0 + seed);
  float painting = paintingAt(shard.zw, fract(name * 3.7)) * smoothstep(gap, gap * 2.4, shard.x) * mix(0.3, 1.0, s.fine);
  // Soot and age lie over all of it, thickest beside the joints
  float soot = smoothstep(0.62, 0.30, soft(on * 2.2 + seed * 1.7) * 0.7 + 0.5 * smoothstep(0.0, 0.35, shard.x) * soft(on * 8.0 + seed));
  vec3 body = mix(vec3(0.44, 0.41, 0.35), vec3(0.008, 0.008, 0.012), black) * tone * (1.0 - hair);
  body = mix(body, mix(tints[2] * 0.70, tints[3] * 0.10 + vec3(0.13, 0.075, 0.015), black), painting * 0.90) * mix(1.0, 0.16, soot);
  vec3 colour = body * (1.30 * s.key + 0.06 * s.open_);
  float glaze = 0.05 + 0.75 * pow(away, 4.0);
  colour += (sky(r) * 7.0 + tints[1] * (1.6 * pow(shine, 220.0) + 0.45 * pow(shine, 24.0)) * s.key + mix(tints[3], tints[1], 0.5) * 0.45 * room) * glaze * s.open_ * mix(1.0, 1.7, black) * calm;
  colour += tints[1] * 0.55 * pow(shine, 90.0) * s.key * calm;

  // A shard glows from inside with its note
  float play = bands[int(mod(name * 977.0, 62.0))];
  colour += tints[3] * play * play * (0.42 + 0.5 * painting) * mix(0.55, 1.0, black) * calm;
  // The second painting burns below the glaze: rings and roots of light over all shards alike
  if (below > 0.01) {
    float net = abs(soft(on * 5.0 + seed + vec3(0.0, time * 0.25, 0.0)) - 0.5), rings = abs(fract(length(on) * 4.0 + soft(on * 2.6 + seed) * 2.6 - time * 0.5) - 0.5);
    float line = smoothstep(0.035, 0.0, net) + 0.8 * smoothstep(0.42, 0.50, rings);
    colour = colour * (1.0 - 0.72 * below) + below * (tints[3] * line * (0.55 + 0.7 * beat) + mix(tints[2], tints[3], 0.4) * 0.10 * tone) * calm;
  }

  // Gold in the joints, worn and uneven; it carries the last kick, and it melts
  float worn = soft(on * 40.0 + seed) * 0.6 + soft(on * 90.0) * 0.4;
  vec3 gold = vec3(1.0, 0.62, 0.18), metal = gold * (0.16 * s.key + 0.9 * pow(soft(r * 2.6 + 4.0), 3.0) + 0.45 * room) * (0.35 + 0.9 * worn) * s.open_ + vec3(1.0, 0.86, 0.55) * (1.6 * pow(shine, 26.0) * (0.3 + worn) + 0.25 * pow(away, 3.0)) * s.open_;
  metal += gold * (1.1 * s.wave + 0.30 * beat * beat) * calm;
  float run_ = soft(on * 5.0 + vec3(0.0, time * 0.9, seed));
  metal = mix(metal, mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.82, 0.38), smoothstep(0.35, 0.72, run_ + 0.2 * beat)) * (0.95 + 0.6 * beat), molten * 0.9);
  // Between parted shards it is dark, and deep down lies a thread of light
  metal = mix(metal, vec3(0.004) + mix(tints[3], gold, 0.3) * (exp(-shard.x * 55.0) * (0.9 + 0.9 * beat) + exp(-shard.x * 17.0) * 0.16), smoothstep(0.1, 0.6, apart));
  colour = mix(colour, metal, joint);
  // Hot gold lights the shards beside it
  colour += vec3(1.0, 0.36, 0.05) * molten * exp(-max(shard.x - gap, 0.0) * 11.0) * 0.38 * (1.0 - joint) * calm;

  vec3 far_ = (vec3(0.30, 0.19, 0.07) * (0.35 + 0.65 * s.key) + tints[0] * 1.5 + tints[3] * 0.05 * beat) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[1] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  colour *= 1.35;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[1], vec3(1.0, 0.66, 0.25), 0.5) * (0.0040 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildGoldcracks(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c5"], hours: HOURS, numbers: ["apart", "molten", "below"], glsl: SHARDS,
    steer: ({over}) => ({apart: over[0], molten: over[1], below: over[2]}),
  });
}
