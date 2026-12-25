// One dive without a cut between bodies in hammered armour, for any song that holds a line. Plate lies over plate, black iron full of dents and scars with rivets at the hems;
// each kick strikes some of them, and the struck place glows and cools. In the loudest stretches, in an order picked by chance: blows run from plate to plate as a wave,
// the plates lift off what is below them, or a surf of light breaks over the iron. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the colour heat has left in the iron, the glow of a blow
const HOURS = [
  [[0.003, 0.012, 0.026], [0.85, 0.93, 1], [0.10, 0.28, 0.85], [1, 0.42, 0.05]],
  [[0.022, 0.006, 0.003], [1, 0.86, 0.68], [0.05, 0.55, 0.60], [0.25, 0.75, 1]],
  [[0.010, 0.003, 0.028], [0.92, 0.88, 1], [0.62, 0.10, 0.70], [1, 0.20, 0.10]],
  [[0.003, 0.018, 0.014], [0.90, 1, 0.94], [0.75, 0.42, 0.05], [0.40, 1, 0.35]],
  [[0.020, 0.004, 0.012], [1, 0.92, 0.84], [0.08, 0.20, 0.72], [1, 0.68, 0.12]],
];

const PLATES = `
float seedOf(float number) { return floor(number + 0.5) * 5.1; }
// The plate a place belongs to: rows round the body, each laid over the next, their free end drawn out to a blunt point.
// x: how far from the hem that lies over its neighbour (under 0 outside), y: its name, zw: a place on it, both from -1 to 1
vec4 plateAt(vec3 on, float seed) {
  vec3 n_ = normalize(on + 1e-4);
  vec2 p = vec2(atan(on.y, on.x) / TURN, 0.0);
  float ring = length(vec2(length(on.xy) - 1.3, on.z));
  p.y = ring < 0.5 ? atan(on.z, length(on.xy) - 1.3) / TURN : acos(clamp(n_.z, -1.0, 1.0)) / TURN * 1.6;
  p.y += 0.02 * sin(p.x * TURN * 3.0 + seed);
  vec2 many = vec2(22.0, 8.0), q = p * many;
  vec4 best = vec4(-1.0, 0.0, 0.0, 0.0);
  // The row that lies on top is asked first
  for (int i = 0; i < 3; i++) {
    float row = floor(q.y) + 1.0 - float(i), shift = 0.5 * mod(row, 2.0), place = floor(q.x + shift);
    vec2 in_ = vec2(q.x + shift - place - 0.5, q.y - row + 0.62);     // the plate reaches from its row's top down over the next one
    float half_ = 0.53 - 0.42 * pow(clamp(0.45 - in_.y, 0.0, 1.0), 2.6), hem = min(half_ - abs(in_.x), min(in_.y + 0.62, 1.10 - in_.y));
    float name = chance2(vec2(mod(place, many.x), mod(row, many.y)) + seed * 0.37 + 3.0);
    if (hem > 0.0) { best = vec4(hem, name, in_.x * 1.9, in_.y * 1.2 - 0.3); break; }
    best = vec4(hem, name, in_);
  }
  return best;
}
// A blow on a plate: at each kick on those whose turn it is, which changes slowly, and on all of them where the front of the wave stands
float hitAt(float name, float number) {
  float turn_ = pow(0.5 + 0.5 * sin(time * (0.5 + 0.5 * name) + name * 91.0), 6.0), front = exp(-pow((fract(name * 0.35 + number * 0.27 - time * 0.8) - 0.5) * 7.0, 2.0));
  return turn_ * beat * beat + blows * front;
}

float relief(vec3 on, float number) {
  float seed = seedOf(number);
  vec4 plate = plateAt(on, seed);
  if (plate.x <= 0.0) return 0.050;
  float hem = smoothstep(0.0, 0.05, plate.x), round_ = plate.z * plate.z * 0.012 + (plate.w + 0.4) * 0.010, lift = lifted * (0.004 + 0.022 * chance(plate.y * 57.0));
  // Dents of the hammer, deeper scars of blows, one rivet in each corner
  float dent = soft(on * 9.0 + seed) * 0.007 + soft(on * 21.0 + seed) * 0.003, scar = smoothstep(0.030, 0.0, abs(soft(on * 2.7 + plate.y * 9.0) - 0.5)) * 0.008;
  vec2 corner = abs(vec2(abs(plate.z) - 0.62, plate.w - 0.50));
  float rivet = smoothstep(0.17, 0.07, length(corner * vec2(1.0, 1.3)));
  float dug = 0.012 + round_ + dent + scar + (1.0 - hem) * 0.014 - rivet * 0.010 + 0.010 * hitAt(plate.y, number) * exp(-dot(plate.zw, plate.zw) * 5.0);
  return clamp(dug + lift * 0.4 + (1.0 - hem) * lift, 0.001, 0.060);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.030 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  vec4 plate = plateAt(on, seed);
  float below = smoothstep(0.012, -0.004, plate.x), name = plate.y, shine = max(dot(r, sun), 0.0), room = pow(max(r.y * 0.5 + 0.5, 0.0), 3.0), far = length(plate.zw);
  float hem = smoothstep(0.075, 0.015, plate.x) * (1.0 - below), note = bands[int(mod(name * 977.0, 62.0))];

  // Iron: black scale, worn bright at hems and dents, colours of old heat, rust in the hollows
  float rough = soft(on * 14.0 + seed) * 0.6 + soft(on * 47.0) * 0.4, worn = clamp(hem * 0.9 + smoothstep(0.56, 0.80, rough) * 0.7, 0.0, 1.0) * mix(0.4, 1.0, s.fine);
  float scratch = smoothstep(0.70, 0.95, soft(vec3(plate.z * 3.0 + name * 9.0, plate.w * 60.0, name * 20.0))) * s.fine, rust = smoothstep(0.50, 0.75, soft(on * 4.0 + seed * 1.7)) * (1.0 - worn);
  vec3 old = mix(tints[2], filmOf(0.9 * far + name * 0.5), 0.35) * smoothstep(0.25, 0.9, soft(on * 1.9 + seed) + 0.3 * chance(name * 13.0));
  vec3 body = mix(vec3(0.020, 0.021, 0.025), vec3(0.075, 0.026, 0.010), rust * 0.7) * (0.5 + rough);
  vec3 colour = body * (tints[1] * 1.7 * s.key + 0.25 * s.open_);
  // What iron mirrors: a dark hall with two long lamps in it
  float lamps = smoothstep(0.86, 0.97, sin(r.x * 5.0 + r.y * 7.0 + 1.0)) * smoothstep(-0.2, 0.5, r.y) + 0.6 * smoothstep(0.90, 0.98, sin(r.z * 6.0 - r.y * 4.0));
  vec3 mirror = sky(r) * 7.0 + tints[1] * (0.95 * pow(shine, 9.0) + 2.2 * pow(shine, 60.0)) * s.key + mix(tints[1], tints[2], 0.4) * (0.42 * lamps + 0.05 * room);
  colour += mirror * mix(old * 0.55 + 0.10, vec3(0.75, 0.74, 0.72), worn * 0.8) * (0.35 + 0.65 * away + 0.35 * scratch) * (1.0 - 0.7 * rust) * s.open_ * calm;
  colour += old * 0.42 * pow(away, 2.4) * s.open_;

  // A blow: white in its middle, a ring of heat that runs outward and cools
  vec2 struck = plate.zw - (vec2(chance(name * 17.0), chance(name * 29.0)) - 0.5) * 0.8;
  float off = length(struck) * (1.0 + 0.8 * (rough - 0.5)), hit = hitAt(name, number), scars = smoothstep(0.045, 0.0, abs(soft(on * 2.7 + name * 9.0) - 0.5));
  float heat = hit * (exp(-off * off * 16.0) * 1.2 + 0.40 * exp(-pow((off - 0.9 * (1.0 - hit)) * 9.0, 2.0))) + note * note * (0.75 * scars * exp(-off * 1.6) + 0.55 * exp(-off * off * 26.0));
  heat = min(heat, 1.3) * calm * mix(0.4, 1.0, s.fine);
  colour += tints[3] * tints[3] * heat * 0.9 + mix(tints[3], vec3(1.0, 0.92, 0.80), 0.55) * pow(heat, 2.8) * 0.9;

  // Under the plates lies the light they guard: a line at each hem, a field when they lift
  float under = soft(on * 6.0 + vec3(0.0, time * 0.6, seed));
  colour = mix(colour, tints[3] * (0.05 + 0.25 * s.wave + lifted * (0.45 + 0.9 * beat) * (0.3 + 1.2 * under)) * calm, below);
  colour += tints[3] * lifted * exp(-max(plate.x, 0.0) * 22.0) * (0.25 + 0.5 * beat) * (1.0 - below) * calm;

  // Surf of light: a crest that comes over the iron, breaks in foam at the hems and runs off
  float slope = on.x * 1.1 + on.y * 0.7 + on.z * 0.9 + 0.35 * soft(on * 2.4 + seed), wave_ = fract(slope * 0.45 + number * 0.31 - time * 0.42);
  float streak = soft(vec3(slope * 1.5, on.x * 13.0 - on.y * 9.0, on.z * 13.0 + seed)), crest = exp(-pow((wave_ - 0.30) * 6.5, 2.0)) * (0.10 + 1.5 * streak * streak), lace = abs(soft(on * 12.0 + vec3(0.0, time * 0.9, 0.0)) - 0.5) + 0.35 * abs(soft(on * 31.0 - vec3(time * 0.6, 0.0, 0.0)) - 0.5);
  float foam = smoothstep(0.060, 0.010, lace) * smoothstep(0.60, 0.30, wave_) * smoothstep(0.02, 0.30, wave_) * s.fine * s.fine;
  colour += surf * (mix(tints[3], tints[1], 0.4) * crest * 0.75 + tints[1] * foam * 0.55) * (0.6 + 0.6 * beat) * (1.0 - 0.6 * below) * calm;

  vec3 far_ = (tints[0] * 1.7 + tints[2] * 0.07 * (0.25 + 0.75 * s.key) + tints[3] * 0.030 * beat) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  // Plates smaller than a point of the picture: the glow of the forge runs in veins over black iron
  colour = veined(s, colour, tints[3] * 0.8 * calm, mix(tints[3], vec3(1.0, 0.92, 0.80), 0.55) * 0.6 * calm, 9.0);
  colour *= 1.7;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.3) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildShieldplates(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c14"], hours: HOURS, numbers: ["blows", "lifted", "surf"], glsl: PLATES,
    steer: ({over}) => ({blows: over[0], lifted: over[1], surf: over[2]}),
  });
}
