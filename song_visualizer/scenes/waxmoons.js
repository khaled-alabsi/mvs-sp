// One dive without a cut between moons of dark wax without end, each lit from inside, for any song. Slow ropes of molten wax creep down over each moon, every rope has
// its own note and its drop glows with it, and the bass lets the light inside swell. In the loudest stretches, in an order picked by chance: all the wax runs, bands
// of colour turn through the moons like marble, or the skins grow thin and one sees the fire in them. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the wax, the fire in it
const HOURS = [
  [[0.002, 0.010, 0.020], [1, 0.8, 0.55], [0.020, 0.060, 0.095], [1, 0.36, 0.05]],
  [[0.014, 0.005, 0.003], [0.7, 0.95, 1], [0.085, 0.045, 0.028], [0.06, 0.75, 0.95]],
  [[0.003, 0.010, 0.012], [1, 0.95, 0.6], [0.050, 0.040, 0.105], [0.95, 0.78, 0.10]],
  [[0.010, 0.004, 0.018], [0.8, 1, 0.8], [0.055, 0.035, 0.085], [0.25, 1, 0.40]],
  [[0.002, 0.010, 0.008], [1, 0.7, 0.5], [0.018, 0.075, 0.060], [1, 0.16, 0.03]],
];

const WAX = `
// The ropes of one row: x how high the wax stands here, y the name of the rope, z how near its drop is
vec3 ropesAt(vec3 on, float count, float number) {
  vec3 r = normalize(on);
  float down = acos(clamp(r.y, -1.0, 1.0)), along = atan(r.z, r.x) / TURN * count, cell = floor(along);
  float name = chance2(vec2(mod(cell, count), number + count)), other = fract(name * 37.0), wide = mix(0.028, 0.075, other);
  // A rope creeps down, hangs, and sinks back into the wax before it starts again
  float way = fract(name * 13.0 + time * mix(0.012, 0.024, other)), end = mix(0.7, 2.75, smoothstep(0.0, 0.85, way) + 0.07 * running * sin(time * 2.0 + name * 40.0));
  float thick_ = wide * smoothstep(0.0, 0.10, way) * smoothstep(1.0, 0.88, way);
  float across = (along - cell - 0.5 + 0.12 * sin(down * 3.0 + name * 50.0)) / count * TURN * sin(down);
  float past = max(down - end, 0.0), swell = 1.0 + 0.75 * exp(-pow((down - end) * 5.0, 2.0)), far = length(vec2(across, past)) / max(thick_ * swell, 0.004);
  return vec3(sqrt(max(1.0 - far * far, 0.0)) * smoothstep(0.0, 0.10, way) * smoothstep(1.0, 0.88, way), name, exp(-pow((down - end) * 4.0, 2.0)));
}
vec3 waxAt(vec3 on, float number) {
  vec3 a = ropesAt(on, 17.0, number), b = ropesAt(on, 29.0, number + 3.0);
  return a.x > b.x ? a : b;
}
// Cracks in the crust: 1 in the middle of a crack
float crackAt(vec3 on, float number) {
  float bent = soft(on * 2.0 + number * 2.0);
  float a = abs(soft(on * 3.6 + bent * 1.6 + number * 5.0) - 0.5), b = abs(soft(on * 7.5 - bent * 2.0 + number) - 0.5);
  return max(smoothstep(0.045, 0.006, a), 0.6 * smoothstep(0.040, 0.006, b));
}

// Only dug in, so that no form ever reaches the eye
float relief(vec3 on, float number) {
  float swell = running * 0.012 * sin(acos(clamp(normalize(on).y, -1.0, 1.0)) * 14.0 - time * 5.0);
  float up = waxAt(on, number).x;
  return 0.040 - 0.030 * up - 0.008 * soft(on * 3.0 + number * 3.0) + 0.016 * crackAt(on, number) * (1.0 - up) + max(swell, -0.002);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.4 + time * 0.015) * 0.6 + soft(rd * 3.6 + vec3(0.0, time * 0.03, 4.0)) * 0.4;
  return tints[0] * (0.3 + 4.0 * bank * bank) + tints[2] * 0.07 * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.6, reach));
  vec3 rope = waxAt(on, number), r = normalize(on);
  float play = rope.x > 0.0 ? bands[int(floor(rope.y * 63.0))] : 0.0, down = acos(clamp(r.y, -1.0, 1.0));
  vec3 wax = tints[2], fire = tints[3];

  // Marble: bands of a second and third colour, bent as in stirred wax
  float bent = soft(on * 1.7 + vec3(0.0, time * 0.05, number * 3.0)), stir = 0.5 + 0.5 * sin(TURN * (bent * 3.2 + r.y * 0.8 - time * 0.12 * (0.3 + marbled)));
  wax = mix(wax, mix(filmOf(bent * 1.4 + 0.1 * number) * 0.45, fire * 0.4, stir), marbled * smoothstep(0.25, 0.75, stir) * 0.85 + 0.14 * smoothstep(0.7, 1.0, stir));

  // Wax takes the light in and gives it back softly, also on its dark side
  float wrap = max(dot(s.n, sun) * 0.6 + 0.4, 0.0), gloss = pow(max(dot(reflect(s.rd, s.n), sun), 0.0), 38.0);
  vec3 colour = wax * (0.30 * s.open_ + 1.5 * s.key + 0.35 * wrap * wrap) + (tints[1] * 0.4 + 0.1) * gloss * (0.4 + 0.6 * s.key) * mix(0.8, 0.35, smoothstep(0.4, 1.6, reach));

  // The fire inside: it swells with the bass, shows where the skin is thin (between the ropes, and where one looks straight in)
  float lick = soft(on * 2.4 - vec3(0.0, time * 0.45, number * 2.0)), heart = pow(s.seen, 1.6) * (0.25 + 0.75 * lick), skin = 1.0 - 0.75 * rope.x;
  float crack = crackAt(on, number) * (1.0 - smoothstep(0.0, 0.35, rope.x)), push = 0.16 + 0.55 * beat * (0.4 + 0.6 * bass) + 0.5 * s.wave;
  colour += fire * (0.22 * heart * skin + crack * (0.35 + 0.9 * lick) * 2.4) * push * calm + tints[1] * pow(crack, 4.0) * 1.1 * push * calm;
  float flame = smoothstep(0.42, 0.72, soft(on * 3.4 - vec3(0.0, time * 1.1, number)) * (0.75 + 0.35 * beat));
  colour += thinned * skin * pow(s.seen, 1.2) * (fire * (0.10 + 1.0 * flame) + tints[1] * 0.7 * pow(flame, 3.0)) * calm;

  // Each rope glows with its note, most in its drop
  float drop = rope.z * rope.x, glow = 0.05 + 1.5 * play * play + 0.5 * s.wave + 0.35 * running * beat;
  colour += mix(fire, tints[1], 0.35 * drop) * min(glow, 1.3) * (0.22 * rope.x + 0.95 * drop) * calm * mix(0.6, 1.0, s.fine);
  colour += fire * 0.10 * smoothstep(0.02, 0.3, rope.x) * (1.0 - smoothstep(0.3, 0.7, rope.x)) * s.fine;

  // Light from the depth through the edge
  colour += mix(fire, tints[1], 0.5) * pow(away, 3.0) * (0.20 + 0.35 * beat) * s.open_ * calm;
  return colour + tints[1] * 0.10 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0045 / (miss + 0.03) + 0.10 * exp(-miss * 3.4)) * (0.5 + 0.8 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildWaxmoons(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES.b4, hours: HOURS, numbers: ["running", "marbled", "thinned"], glsl: WAX,
    steer: ({over}) => ({running: over[0], marbled: over[1], thinned: over[2]}),
  });
}
