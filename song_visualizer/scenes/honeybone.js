// One dive without a cut through the inside of a bone as large as a land, for any song with a dark king in it. Smoked bone full of cells, in their walls smaller cells again;
// deep in each lies a light that plays its own note. In the loudest stretches, in an order picked by chance: light runs through the cells in waves, crowns of points
// stand up where the cells were, or the bone turns to opal. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the bone, the light in the cells
const HOURS = [
  [[0.003, 0.014, 0.022], [0.85, 0.95, 1], [0.30, 0.33, 0.27], [1, 0.52, 0.04]],
  [[0.016, 0.004, 0.026], [1, 0.90, 0.70], [0.25, 0.26, 0.34], [0.20, 1, 0.45]],
  [[0.002, 0.018, 0.014], [0.95, 0.88, 1], [0.32, 0.30, 0.20], [0.62, 0.22, 1]],
  [[0.018, 0.008, 0.003], [0.75, 0.92, 1], [0.24, 0.31, 0.30], [0.05, 0.75, 1]],
  [[0.006, 0.006, 0.026], [1, 0.95, 0.80], [0.31, 0.29, 0.25], [1, 0.16, 0.30]],
];

const BONE = `
// The cell a place belongs to. x: how far from its wall (0 in the wall), y: its name, z: how far from its middle
vec3 cellAt(vec3 on, float many, float seed) {
  vec3 p = on * many + seed, cell = floor(p - 0.5);
  float one = 9.0, two = 9.0, name = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = cell + vec3(float(i - (i / 2) * 2), float((i / 2) - (i / 4) * 2), float(i / 4));
    float a = chance2(c.xy + c.z * 17.3), b = chance2(c.yz + c.x * 11.7 + 5.0), d = chance2(c.zx + c.y * 13.1 + 9.0);
    vec3 away = p - c - 0.5 - (vec3(a, b, d) - 0.5) * 0.55;
    float far = dot(away, away);
    if (far < one) { two = one; one = far; name = a; } else if (far < two) two = far;
  }
  return vec3(sqrt(two) - sqrt(one), name, sqrt(one));
}
float seedOf(float number) { return floor(number + 0.5) * 5.3; }
vec3 bentAt(vec3 on, float seed) { return on + (vec3(soft(on * 2.6 + seed), soft(on * 2.6 + seed + 8.0), soft(on * 2.6 + seed + 16.0)) - 0.5) * 0.22; }
// How open a cell is: some are closed bone, the rest breathe with the bass
float openOf(float name) { return smoothstep(0.16, 0.30, name) * (0.82 + 0.18 * sin(time * 1.1 + name * 40.0)) * (0.80 + 0.20 * bass); }

float relief(vec3 on, float number) {
  float seed = seedOf(number);
  vec3 cell = cellAt(bentAt(on, seed), 4.2, seed);
  float wall = 0.13 + 0.05 * (1.0 - openOf(cell.y)), pit = smoothstep(wall, wall + 0.34, cell.x) * openOf(cell.y);
  float dug = 0.006 + 0.048 * pit + 0.007 * soft(on * 14.0 + seed);
  // A crown: all sinks but a point in the middle of each cell, higher the louder its note
  float point = smoothstep(0.42, 0.03, cell.z), high = 0.55 + 0.45 * chance(cell.y * 57.0);
  float spikes = 0.056 - 0.054 * pow(point, 1.5) * high;
  return clamp(mix(dug, spikes, crowned), 0.001, 0.058);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.030 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  vec3 place = bentAt(on, seed), cell = cellAt(place, 4.2, seed), small = cellAt(place + 0.03 * soft(on * 9.0), 19.0, seed + 3.0);
  float open = openOf(cell.y), wall = 0.13 + 0.05 * (1.0 - open), pit = smoothstep(wall, wall + 0.34, cell.x) * open * (1.0 - crowned), rim = smoothstep(wall + 0.16, wall, cell.x);
  float point = smoothstep(0.42, 0.03, cell.z) * crowned;

  // Smoked bone: small cells in its walls, stains along them, long thin growth lines, soot in the depth
  float pore = smoothstep(0.10, 0.34, small.x) * step(0.35, small.y) * s.fine * (1.0 - 0.7 * point), stain = soft(on * 3.4 + seed) * 0.65 + soft(on * 11.0 + seed) * 0.35;
  float lines = 0.86 + 0.14 * sin((cell.x * 60.0 + soft(on * 6.0) * 8.0)) * s.fine;
  float soot = smoothstep(0.68, 0.36, soft(on * 1.9 + seed * 1.3) * 0.7 + 0.3 * soft(on * 7.0 + seed));
  vec3 bone = tints[2] * (0.10 + 0.95 * stain * stain) * lines * mix(1.0, 0.10, pore) * mix(1.0, 0.03, smoothstep(0.0, 0.45, pit)) * mix(1.0, 0.22, soot);
  bone = mix(bone * mix(1.0, 0.25, crowned), tints[2] * 1.7, point * 0.85);
  float shine = max(dot(r, sun), 0.0);
  vec3 colour = bone * (tints[1] * 1.55 * s.key + (tints[0] * 6.0 + 0.05) * s.open_);
  colour += tints[1] * (0.22 * pow(shine, 30.0) + 0.05 * pow(shine, 6.0)) * s.key * (0.4 + 0.6 * rim) * calm + (tints[0] * 5.0 + tints[1] * 0.02) * pow(away, 3.0) * s.open_;

  // The light in a cell: brightest at its ground, it creeps up the walls, and it shines through the thin rim
  float note = bands[int(mod(cell.y * 977.0, 62.0))], other = fract(cell.y * 7.7);
  vec3 glow = mix(tints[3], filmOf(other + 0.05 * time), 0.22);
  float front = 0.5 + 0.5 * sin(on.x * 3.0 + on.y * 2.0 + on.z * 2.5 + number * 2.0 - time * 6.0), wash_ = washed * pow(front, 5.0);
  float lit = 0.15 + 1.25 * note * note + 0.55 * s.wave + 1.7 * wash_;
  // On its ground stands a comb of small cells: their walls stay dark before the light, and the light falls off towards the walls of the great cell
  float core = pow(smoothstep(0.62, 0.05, cell.z), 2.2), comb = mix(0.55, smoothstep(0.05, 0.22, small.x) * (0.35 + 0.9 * small.y), s.fine);
  colour += glow * lit * pit * (core * comb * 2.3 + core * core * 0.35) * calm;
  colour += glow * lit * rim * open * (1.0 - crowned) * smoothstep(0.0, 0.10, cell.x - wall * 0.6) * 0.10 * calm;
  colour += glow * (1.0 - pit) * pore * (0.05 + 0.40 * s.wave * beat + 0.55 * wash_ + 0.25 * note * note) * smoothstep(0.55, 0.15, small.z) * calm;
  // Crowns glow at their feet, the tips catch the kick
  colour += crowned * calm * (glow * (0.06 + 0.9 * note * note + 0.45 * s.wave) * (exp(-pow((cell.z - 0.40) * 11.0, 2.0)) * 0.8 + exp(-cell.x * 16.0) * 0.35) * (0.4 + 0.6 * pore) + tints[1] * pow(point, 9.0) * (0.15 + 0.7 * beat));

  // Opal: sheets of colour deep in the milk, that slide as the eye moves
  if (opal > 0.01) {
    float sheet = soft(on * 4.0 + seed + 0.6 * r) * 2.2 + 1.2 * s.seen + time * 0.13, flake = soft(on * 9.0 + r * 1.5 + seed);
    vec3 fire = filmOf(sheet) * smoothstep(0.42, 0.72, flake) + filmOf(sheet + 0.45) * 0.35 * smoothstep(0.60, 0.35, flake);
    vec3 milk = tints[0] * 5.0 + 0.030 * tints[1], stone = milk + fire * fire * (0.30 * s.key + 0.24 * s.open_ + 0.35 * s.wave) + tints[1] * 0.7 * pow(shine, 60.0) * s.key;
    colour = mix(colour, stone * mix(1.0, 0.5, pore) + glow * pit * lit * 0.6, opal * 0.88 * mix(0.6, 1.0, calm));
  }

  vec3 far_ = (tints[0] * 1.6 + tints[2] * 0.05 * s.key + tints[3] * (0.020 + 0.05 * beat)) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[3] * 0.06 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  // Bones smaller than a point of the picture: the honey runs in glowing threads over soot
  colour = veined(s, colour, tints[3] * 0.65 * calm, mix(tints[3], tints[1], 0.6) * 0.7 * calm, 12.0);
  colour *= 1.8;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.35) * (0.0036 / (miss + 0.03) + 0.07 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildHoneybone(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c9"], hours: HOURS, numbers: ["washed", "crowned", "opal"], glsl: BONE,
    steer: ({over}) => ({washed: over[0], crowned: over[1], opal: over[2]}),
  });
}
