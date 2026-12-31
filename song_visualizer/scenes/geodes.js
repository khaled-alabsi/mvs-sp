// One dive without a cut between rocks that burst, for any song that breaks out of the ground. Rough black stone is split open; round every hole run bands of agate, and
// inside stand crystals with light in them that play their own notes. In the loudest stretches, in an order picked by chance: the stone bursts wider, the crystals grow
// and burn, or the bands of agate run. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the agate, the light in the crystals
const HOURS = [
  [[0.020, 0.007, 0.002], [0.80, 0.92, 1], [0.02, 0.42, 0.50], [0.10, 0.85, 1]],
  [[0.002, 0.016, 0.020], [1, 0.90, 0.72], [0.50, 0.10, 0.62], [0.72, 0.24, 1]],
  [[0.012, 0.003, 0.024], [0.95, 0.95, 1], [0.06, 0.46, 0.20], [0.30, 1, 0.35]],
  [[0.003, 0.012, 0.026], [1, 0.94, 0.80], [0.62, 0.30, 0.02], [1, 0.62, 0.08]],
  [[0.004, 0.018, 0.010], [0.88, 0.92, 1], [0.10, 0.14, 0.66], [1, 0.10, 0.42]],
];

const ROCK = `
float seedOf(float number) { return floor(number + 0.5) * 6.1; }
float room_(vec3 way) { return pow(max(way.y * 0.5 + 0.5, 0.0), 3.0); }
// How far a place lies inside a split: under 0 whole stone, 0 to 1 bands of agate, over 1 crystals
float splitAt(vec3 on, float seed) {
  float field = soft(on * 1.9 + seed) * 0.62 + soft(on * 4.3 + seed + 7.0) * 0.28 + soft(on * 10.0 + seed) * 0.10;
  return (field - 0.505 + 0.085 * burst + 0.012 * bass) * 11.0;
}
// The crystal a place belongs to. x: how far from its joint, y: its name, z: how far from its middle; face: the way its facet looks
vec3 crystalAt(vec3 on, float seed, out vec3 face) {
  vec3 p = on * 7.5 + seed, cell = floor(p - 0.5), nearest = vec3(1.0);
  float one = 9.0, two = 9.0, name = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = cell + vec3(float(i - (i / 2) * 2), float((i / 2) - (i / 4) * 2), float(i / 4));
    float a = chance2(c.xy + c.z * 17.3), b = chance2(c.yz + c.x * 11.7 + 5.0), d = chance2(c.zx + c.y * 13.1 + 9.0);
    vec3 away = p - c - 0.5 - (vec3(a, b, d) - 0.5) * 0.7;
    float far = dot(away, away);
    if (far < one) { two = one; one = far; name = a; nearest = away; } else if (far < two) two = far;
  }
  vec3 leans = vec3(chance(name * 31.0), chance(name * 57.0), chance(name * 83.0)) - 0.5;
  face = normalize(floor(normalize(nearest) * 2.1 + leans + 0.5) + leans * 0.8 + 1e-3);
  return vec3(sqrt(two) - sqrt(one), name, sqrt(one));
}

float relief(vec3 on, float number) {
  float seed = seedOf(number), split = splitAt(on, seed);
  float stone = 0.004 + 0.016 * soft(on * 5.0 + seed) + 0.010 * soft(on * 13.0 + seed) + 0.005 * soft(on * 29.0);
  float ledge = 0.022 + 0.016 * clamp(split, 0.0, 1.0) + 0.0016 * sin(split * 40.0);
  float dug = mix(stone, ledge, smoothstep(-0.04, 0.06, split));
  if (split > 0.85) {
    vec3 face, crystal = crystalAt(on, seed, face);
    // A pyramid with flat sides: the way to the middle, measured along its facet
    float high = clamp(1.0 - crystal.z * 1.5, 0.0, 1.0) * (0.55 + 0.45 * chance(crystal.y * 57.0));
    dug = mix(dug, 0.060 - (0.030 + 0.026 * grown) * high, smoothstep(0.85, 1.10, split));
  }
  return clamp(dug, 0.001, 0.062);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.028 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n), face;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number), split = splitAt(on, seed);
  vec3 crystal = crystalAt(on, seed, face);
  float shine = max(dot(r, sun), 0.0), hole = smoothstep(0.85, 1.05, split), bands_ = smoothstep(-0.03, 0.04, split) * (1.0 - hole);

  // Stone: black and rough, with grains that glint and a cold skin of light where one looks along it
  float grain = soft(on * 26.0 + seed) * 0.5 + soft(on * 61.0) * 0.5, rust = smoothstep(0.52, 0.72, soft(on * 3.1 + seed * 1.3));
  vec3 stone = mix(vec3(0.050, 0.048, 0.055), tints[2] * 0.20 + 0.02, rust * 0.55) * (0.35 + 1.3 * grain);
  vec3 colour = stone * (tints[1] * 1.7 * s.key + (tints[0] * 7.0 + 0.05) * s.open_) + tints[1] * 0.35 * pow(shine, 12.0) * smoothstep(0.55, 0.8, grain) * s.key * s.fine * calm;
  // The light of the holes falls on the stone round them
  colour += tints[3] * 0.10 * exp(min(split, 0.0) * 5.5) * (1.0 - bands_ - hole) * (0.35 + 0.9 * beat) * calm;

  // Agate: bands as thin as paper, some clear, some milky, each with a colour of its own; light goes through them from the hole
  float run_ = split * 9.0 + 0.8 * soft(on * 6.0 + seed) - running * time * 2.6, line = floor(run_), in_ = fract(run_), name = chance(line * 13.7 + seed);
  float edge = smoothstep(0.0, 0.12, in_) * smoothstep(1.0, 0.86, in_), thin = 0.75 + 0.25 * sin(run_ * 25.0);
  vec3 tone = mix(mix(tints[2], filmOf(name * 0.5 + 0.08 * seed), 0.35), vec3(0.72, 0.70, 0.66), step(0.72, name) * 0.75) * mix(0.10, 0.85, chance(line * 5.1 + 2.0));
  vec3 agate = tone * (tints[1] * 1.0 * s.key + 0.10 * s.open_) * mix(0.35, 1.0, edge) * thin + tints[1] * (0.6 * pow(shine, 50.0) * s.key + 0.03 * room_(r));
  float struck = bands[int(mod(line * 7.0 + 900.0, 62.0))];
  agate += tone * tints[3] * (0.10 + 0.9 * struck * struck + 0.7 * s.wave + running * (0.5 + 0.8 * beat) * step(0.5, name)) * edge * 0.9 * calm;
  colour = mix(colour, agate, bands_);

  // Crystals: clear, dark at their joints, each with a light in its foot; every facet throws another light back
  vec3 bent = normalize(s.n + face * 0.75), rf = reflect(s.rd, bent);
  float note = bands[int(mod(crystal.y * 977.0, 62.0))], tip = clamp(1.0 - crystal.z * 1.5, 0.0, 1.0), flash = pow(max(dot(rf, sun), 0.0), 18.0), side = 0.5 + 0.5 * dot(face, vec3(0.5, 0.7, 0.4));
  vec3 inside = mix(tints[3], filmOf(crystal.y * 0.4 + 0.3 * side + 0.04 * time), 0.16);
  float lit = 0.12 + 1.15 * note * note + 0.45 * s.wave + grown * (0.35 + 0.7 * beat);
  // One looks into the crystal: threads of light and veils stand deep below the facets, each facet shows them from another side
  float veil = soft((on + face * 0.13) * 16.0 + seed), thread_ = smoothstep(0.06, 0.0, abs(soft((on + face * 0.21) * 9.0 + seed + 4.0) - 0.5));
  vec3 glass = inside * lit * (0.015 + 1.7 * pow(side, 4.0) * veil * veil * 2.0 + 0.9 * thread_ * s.fine) * smoothstep(0.0, 0.10, crystal.x) * (0.25 + 1.1 * tip) + sky(rf) * 1.6 * s.open_;
  glass += tints[1] * (0.95 * flash * s.key + 0.12 * pow(1.0 - max(dot(bent, -s.rd), 0.0), 4.0) * s.open_) * calm + inside * 0.8 * pow(tip, 7.0) * (0.15 + 0.8 * beat * s.wave) * calm;
  colour = mix(colour, glass * mix(0.55, 1.0, calm), hole);

  vec3 far_ = (tints[0] * 1.7 + stone * 0.35 * s.key + tints[3] * (0.018 + 0.05 * beat) * clamp(split + 0.4, 0.0, 1.0)) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  // Stones smaller than a point of the picture: veins of crystal light run through black rock, from one colour of the stone into the other
  colour = veined(s, colour, mix(tints[3], tints[2] * 1.5, smoothstep(0.40, 0.68, soft(s.rd * 3.0 + vec3(5.0, time * 0.05, 0.0)))) * 0.5 * calm, tints[1] * 0.6 * calm, 13.0);
  colour *= 2.2;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.35) * (0.0036 / (miss + 0.03) + 0.07 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export const findRockLook = (circle) => ({
  worlds: CIRCLES[circle], hours: HOURS, numbers: ["burst", "grown", "running"], glsl: ROCK,
  steer: ({over}) => ({burst: over[0], grown: over[1], running: over[2]}),
});

export function buildGeodes(parts) {
  return buildFoldScene({...parts, study: null}, findRockLook(parts.study ?? "c24"));
}
