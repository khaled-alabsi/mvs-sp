// One dive without a cut through rings of rubber without end, painted in bent stripes that fool the eye, for any song. Lumps run round every ring and bounce on the kick,
// the stripes swell and narrow over them, and the edge of each stripe lights up with its own part of the song. In the loudest stretches, in an order picked by chance:
// the lumps jump high, the stripes screw round and light and dark change places, or only the edges burn as neon. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the pale stripes, the neon
const HOURS = [
  [[0.020, 0.002, 0.026], [1, 0.9, 0.6], [0.80, 0.86, 0.74], [0.75, 1, 0.05]],
  [[0.002, 0.012, 0.030], [1, 0.7, 0.5], [0.92, 0.80, 0.62], [1, 0.30, 0.04]],
  [[0.028, 0.006, 0.002], [0.6, 1, 1], [0.66, 0.86, 0.90], [0.04, 0.80, 1]],
  [[0.002, 0.018, 0.012], [1, 0.75, 1], [0.84, 0.76, 0.92], [0.70, 0.18, 1]],
  [[0.010, 0.004, 0.030], [0.8, 1, 0.7], [0.72, 0.92, 0.78], [0.10, 1, 0.45]],
];

const RUBBER = `
const float LUMPS = 9.0, LONG = 12.0, ROUND = 24.0;      // lumps round a ring; stripes over the tube and round the ring, ROUND a multiple of LONG

float roundOf(vec3 on) { return atan(on.y, on.x); }
float overOf(vec3 on) { return atan(on.z, length(on.xy) - 1.3); }
// The lumps that run round the ring: 1 on top of one, 0 between two
float lumpAt(vec3 on, float number) {
  float r = roundOf(on) * LUMPS - time * 1.1 + number * 2.0, o = overOf(on);
  return pow(0.5 + 0.5 * cos(r + 1.3 * sin(o + number)), 2.0) * (0.72 + 0.28 * cos(o * 2.0 + number));
}
float relief(vec3 on, float number) {
  float jump = 0.45 + 0.55 * beat, high_ = min(jump * (0.60 + 0.40 * bouncing), 1.0);
  return 0.058 - 0.055 * lumpAt(on, number) * high_ - 0.003 * bouncing * sin(overOf(on) * 6.0 + time * 9.0);
}
// Which stripe a place is in: the whole part names it, the rest says where in it
float stripeAt(vec3 on, float number) {
  float r = roundOf(on), o = overOf(on), lump = lumpAt(on, number), way = mod(number + 0.5, 2.0) < 1.0 ? 1.0 : -1.0;
  float bend = 1.10 * lump * sin(r * LUMPS - time * 1.1 + number * 2.0) + 0.55 * sin(r * 3.0 + o * 2.0 + time * 0.5 + number) + 0.35 * sin(o * 3.0 - time * 0.35);
  return way * o / TURN * LONG + r / TURN * ROUND + bend + time * (0.25 + 1.6 * twisting) * way;
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 3.8 + vec3(0.0, time * 0.04, 6.0)) * 0.4;
  return tints[0] * (0.3 + 3.6 * bank * bank) + tints[3] * 0.045 * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.22, smoothstep(0.35, 1.3, reach));
  float stripe = stripeAt(on, number), name = mod(floor(stripe), LONG), in_ = fract(stripe), soft_ = mix(0.40, 0.035, s.fine), lump = lumpAt(on, number);
  float pale = smoothstep(0.25 - soft_, 0.25 + soft_, abs(in_ - 0.5));
  // In the second event light and dark change places in waves
  float turned = twisting * smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(roundOf(on) * 2.0 - time * 3.0 + number * 1.7));
  pale = mix(pale, 1.0 - pale, turned);

  float play = bands[int(name * 5.0)], strong = min(0.10 + 1.6 * play * play + 0.6 * s.wave, 1.5);
  vec3 neon = mix(tints[3], filmOf(name / LONG * 0.5 + 0.13 * number + time * 0.02), 0.40), paint = mix(vec3(0.012), tints[2], pale);
  // Matte rubber: broad soft light, a dull shine, the hollows between the lumps dark
  float broad = pow(max(dot(reflect(s.rd, s.n), sun), 0.0), 9.0), hollow = mix(0.45, 1.0, smoothstep(0.0, 0.6, lump));
  vec3 colour = paint * (1.25 * s.key + 0.30 * s.open_) * hollow * mix(1.0, 0.62, smoothstep(0.35, 1.3, reach)) * (1.0 - 0.85 * burning) + (0.05 + 0.10 * broad) * s.key * (1.0 - pale) * vec3(0.8, 0.85, 1.0);
  // The pale stripes catch the neon of the dark ones beside them
  colour += paint * neon * (0.10 + 0.75 * strong) * (0.35 + 0.65 * lump) * calm * (1.0 - 0.7 * burning);

  // The edges of the stripes
  float edge = abs(abs(in_ - 0.5) - 0.25), line = smoothstep(0.050, 0.010, edge) * s.fine, halo = exp(-edge * 16.0) * mix(0.6, 1.0, s.fine);
  colour += neon * (line * (0.12 + 1.1 * strong) + halo * 0.22 * strong) * calm;
  colour += burning * (neon * (line * 1.4 + halo * 0.55) + vec3(1.0) * line * 0.35) * (0.45 + 0.75 * beat) * calm;

  // Light from the depth through the edge of the form
  colour += mix(tints[3], tints[1], 0.5) * pow(away, 3.5) * (0.12 + 0.30 * beat) * s.open_ * calm;
  colour += tints[1] * 0.12 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * mix(0.1, 1.0, pale) * calm;
  // Far rings too small for their stripes carry glowing veins on dark ground, or they stand there as grey sand
  return veined(s, colour, tints[3] * calm, tints[1] * calm, 8.0);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0040 / (miss + 0.03) + 0.07 * exp(-miss * 3.8)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildRubberwaves(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[19], hours: HOURS, numbers: ["bouncing", "twisting", "burning"], glsl: RUBBER,
    steer: ({over}) => ({bouncing: over[0], twisting: over[1], burning: over[2]}),
  });
}
