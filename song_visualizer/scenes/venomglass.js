// One dive without a cut between clear wet bodies in the colours that warn, for any song that is sweet and deadly. Patterns as on a frog from the rain forest wander over them,
// a second and a third one lie deeper in the glass, and venom glows in their lines and plays the song. In the loudest stretches, in an order picked by chance: the patterns
// run into each other, clouds of ink burst inside the glass, or the colour comes off and drips. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the colour that warns, the venom
const HOURS = [
  [[0.002, 0.016, 0.024], [0.94, 1, 0.96], [0.02, 0.16, 0.85], [0.95, 0.90, 0.04]],
  [[0.020, 0.003, 0.026], [1, 0.95, 0.90], [0.95, 0.50, 0.02], [0.10, 1, 0.85]],
  [[0.004, 0.020, 0.006], [0.94, 0.96, 1], [0.02, 0.62, 0.58], [1, 0.25, 0.75]],
  [[0.006, 0.004, 0.030], [1, 0.97, 0.88], [0.72, 0.86, 0.03], [0.50, 0.22, 1]],
  [[0.022, 0.009, 0.002], [0.88, 0.96, 1], [0.35, 0.06, 0.80], [0.55, 1, 0.12]],
];

const GLASS = `
float seedOf(float number) { return floor(number + 0.5) * 6.7; }
// The pattern: above 0 the colour that warns, below 0 the dark glass. Large slow patches decide whether it is spots, a maze or a net
float skinAt(vec3 on, float seed, float fine_) {
  vec3 bend = vec3(soft(on * 1.6 + seed), soft(on * 1.6 + seed + 5.0), soft(on * 1.6 + seed + 9.0)) - 0.5;
  vec3 w = on * vec3(1.0, 1.0 - 0.55 * dripped, 1.0) + bend * (1.3 + 1.5 * merged * (0.6 + 0.4 * sin(time * 0.8))) + vec3(0.02, 0.05 + 0.35 * dripped, 0.0) * time;
  w *= fine_;
  float maze = dot(sin(w), cos(w.yzx + 0.4 * merged * time)), kind_ = (soft(on * 0.9 + seed * 1.3 + 0.03 * time) - 0.5) * 3.4;
  return maze + kind_ + 0.25 * sin(time * 0.5 + seed);
}
// Beads of dew: one in some cells of a grid, by the nearest wall of the form; 0 where there is none
float dewAt(vec3 on, float seed) {
  vec3 p = on * 7.5 + vec3(0.0, dripped * time * 0.8, 0.0), cell = floor(p);
  float who = chance(dot(cell, vec3(7.1, 31.7, 61.3)) + seed);
  if (who > 0.30 + 0.25 * dripped) return 0.0;
  vec3 in_ = fract(p) - 0.5 - 0.35 * (vec3(chance(who * 91.0), chance(who * 57.0), chance(who * 23.0)) - 0.5);
  float size = 0.12 + 0.17 * chance(who * 37.0);
  return sqrt(max(1.0 - dot(in_, in_) / (size * size), 0.0)) * size / 7.5;
}

float relief(vec3 on, float number) {
  float seed = seedOf(number), skin = skinAt(on, seed, 9.0);
  float raised = smoothstep(-0.25, 0.25, skin), pebble = 0.0022 * abs(sin(on.x * 60.0 + 3.0 * soft(on * 9.0)) * sin(on.y * 60.0) * sin(on.z * 60.0));
  return clamp(0.034 - 0.013 * raised - 0.7 * dewAt(on, seed) - pebble - 0.006 * soft(on * 3.0 + time * 0.15), 0.001, 0.055);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.030 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  float shine = max(dot(r, sun), 0.0), room = pow(max(r.y * 0.5 + 0.5, 0.0), 3.0), dew = smoothstep(0.0, 0.006, dewAt(on, seed)), skin = skinAt(on, seed, 9.0);
  vec3 sweet = tints[2], sour = mix(tints[2].gbr, filmOf(0.3 * number + 0.4 * skin), 0.35);

  // Into the glass: the same life deeper in, each layer smaller, dimmer and moved a little with the look
  vec3 colour = vec3(0.0);
  float left_ = 1.0;
  for (int i = 1; i < 3; i++) {
    float f = float(i), deep = 0.09 * f;
    vec3 in_ = on * (1.0 - deep) + refract(s.rd, s.n, 0.72) * deep * 0.45;
    float lower = skinAt(in_, seed + f * 3.0, 9.0 + 5.0 * f), body = smoothstep(-0.10, 0.20, lower), line = smoothstep(0.16, 0.0, abs(lower + 0.05));
    float note = bands[int(mod(floor(soft(in_ * 1.6 + f * 7.0) * 40.0) * 3.0 + f * 17.0, 62.0))];
    colour += left_ * ((f < 1.5 ? sour : sweet) * body * (0.09 * s.key + 0.03 * s.open_) * tints[1] + tints[3] * line * (0.06 + 0.75 * note * note + 0.20 * s.wave) * calm);
    left_ *= 0.55 * (1.0 - 0.5 * body);
  }
  colour += tints[0] * 0.7 * s.open_;

  // Ink that bursts in the glass
  vec3 cloud_ = on * 2.4 - s.rd * 0.12 + seed;
  cloud_ += 0.9 * (vec3(soft(cloud_ * 1.7 + time * 0.25), soft(cloud_ * 1.7 + 5.0 - time * 0.2), soft(cloud_ * 1.7 + 9.0)) - 0.5);
  float ink = soft(cloud_ * 1.3) * 0.55 + soft(cloud_ * 3.1) * 0.30 + soft(cloud_ * 7.0) * 0.15, puff = inked * smoothstep(0.62 - 0.22 * beat, 0.74, ink + 0.10), rim = inked * exp(-pow((ink - 0.52) * 22.0, 2.0));
  colour = mix(colour, mix(sour, tints[3], ink) * (0.20 + 0.50 * s.key), puff * 0.8) + mix(tints[3], tints[1], 0.25) * rim * (0.30 + 0.7 * beat) * calm;

  // The skin itself: colour like lacquer with a dark hem, small dots in it, venom in the line
  float on_ = smoothstep(-0.02, 0.10, skin), hem = smoothstep(0.42, 0.10, abs(skin - 0.10)), dots = smoothstep(0.50, 0.75, skinAt(on, seed + 4.0, 31.0) * 0.6) * smoothstep(0.5, 0.9, skin) * s.fine;
  vec3 lacquer = mix(sweet, sweet.brg * 0.7, smoothstep(0.45, 0.75, soft(on * 1.2 + seed * 2.0)) * 0.7) * (0.75 + 0.5 * soft(on * 26.0));
  lacquer = mix(lacquer, vec3(0.010, 0.010, 0.016), max(dots * 0.9, smoothstep(0.34, 0.10, skin))) * tints[1] * (1.15 * s.key + 0.16 * s.open_);
  // What light goes through the edge of the lacquer
  lacquer += sweet * 0.35 * pow(away, 1.6) * s.open_ * smoothstep(0.2, 0.6, skin);
  colour = mix(colour, lacquer, on_ * mix(0.94, 0.75, merged));
  float beat_ = bands[int(mod(floor(soft(on * 1.8 + seed) * 50.0) * 7.0, 62.0))], hot = min(0.12 + 1.5 * beat_ * beat_ + 0.35 * s.wave + 0.5 * merged * beat, 1.3) * calm * mix(0.35, 1.0, s.fine);
  float line_ = exp(-pow((skin + 0.10) * 7.0, 2.0));
  colour += line_ * (tints[3] * tints[3] * hot + mix(tints[3], vec3(1.0), 0.35) * pow(hot, 2.8) * 0.5) + tints[3] * hem * (1.0 - on_) * 0.05 * hot;

  // The colour comes off: long drops with a bright head
  vec3 fall = on * vec3(11.0, 1.5, 11.0) + vec3(0.0, time * 0.9, seed);
  float drop_ = soft(fall) * 0.7 + soft(fall * vec3(2.1, 1.3, 2.1)) * 0.3, wet = dripped * smoothstep(0.55, 0.62, drop_), head = dripped * smoothstep(0.70, 0.80, drop_);
  colour = mix(colour, mix(sweet, tints[3], 0.35) * (0.9 * s.key + 0.2 * s.open_) * tints[1], wet * 0.8) + tints[3] * head * (0.35 + 0.7 * beat) * calm;

  // Wet all over, and a bead of dew burns the light together in itself
  vec3 mirror = sky(r) * 6.0 + tints[1] * (0.45 * pow(shine, 12.0) + 2.6 * pow(shine, 110.0)) * s.key + tints[1] * (0.10 * room + 0.30 * smoothstep(0.88, 0.97, sin(r.x * 5.0 + r.y * 7.0 + 1.0)) * smoothstep(-0.2, 0.5, r.y));
  colour += mirror * (0.08 + 0.80 * pow(away, 2.2) + 0.10 * dew) * s.open_ * calm + mix(sour, tints[3], 0.4) * 0.16 * pow(away, 3.0) * s.open_;
  colour += dew * mix(tints[1], tints[3], 0.5) * 0.35 * pow(max(dot(s.n, -sun), 0.0), 2.0);

  vec3 far_ = (tints[0] * 1.3 + tints[2] * 0.07 * (0.25 + 0.75 * s.key) + tints[3] * 0.025 * beat) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  colour *= 1.7;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.3) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildVenomglass(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c25"], hours: HOURS, numbers: ["merged", "inked", "dripped"], glsl: GLASS,
    steer: ({over}) => ({merged: over[0], inked: over[1], dripped: over[2]}),
  });
}
