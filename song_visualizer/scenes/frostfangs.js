// One dive without a cut between bodies of old ice, for any song that is cold outside and burns inside. One looks deep into the ice: white cracks, veils of air, and embers
// that breathe with the bass and flare with their notes. Ferns of frost grow over the ground. In the loudest stretches, in an order picked by chance: all embers wake,
// frost shoots over everything, or the ice breaks into plates. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the ice, the embers
const HOURS = [
  [[0.003, 0.010, 0.030], [0.80, 0.92, 1], [0.02, 0.22, 0.55], [1, 0.30, 0.03]],
  [[0.022, 0.003, 0.010], [1, 0.72, 0.62], [0.03, 0.26, 0.42], [1, 0.12, 0.05]],
  [[0.002, 0.018, 0.020], [0.85, 1, 0.95], [0.01, 0.34, 0.36], [1, 0.55, 0.05]],
  [[0.014, 0.005, 0.030], [0.90, 0.85, 1], [0.12, 0.12, 0.60], [1, 0.16, 0.30]],
  [[0.002, 0.014, 0.012], [0.75, 0.95, 1], [0.02, 0.30, 0.28], [0.75, 1, 0.10]],
];

const ICE = `
float seedOf(float number) { return floor(number + 0.5) * 4.9; }
// The plate a place belongs to. x: how far from its joint, y: its name, zw: a place on it in its own turned measure
vec4 plateAt(vec3 on, float many, float seed) {
  vec3 p = on * many + seed, cell = floor(p - 0.5), nearest = vec3(0.0);
  float one = 9.0, two = 9.0, name = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = cell + vec3(float(i - (i / 2) * 2), float((i / 2) - (i / 4) * 2), float(i / 4));
    float a = chance2(c.xy + c.z * 17.3), b = chance2(c.yz + c.x * 11.7 + 5.0), d = chance2(c.zx + c.y * 13.1 + 9.0);
    vec3 away = p - c - 0.5 - (vec3(a, b, d) - 0.5) * 0.66;
    float far = dot(away, away);
    if (far < one) { two = one; one = far; name = a; nearest = away; } else if (far < two) two = far;
  }
  float turn_ = name * TURN, c_ = cos(turn_), s_ = sin(turn_);
  return vec4(sqrt(two) - sqrt(one), name, nearest.x * c_ + nearest.y * s_, nearest.z * c_ + (nearest.y * c_ - nearest.x * s_) * 0.6);
}
// A growth of frost: three to five crooked stems that wind round their root, on each side twigs, on the twigs smaller ones. 1 on a needle; size: how far it has grown
float fernAt(vec2 p, float size, float name) {
  p += vec2(0.17 * (chance(name * 11.0) - 0.5), 0.05 * sin(p.x * 17.0 + name * 40.0));
  float far = length(p), a = atan(p.y, p.x) + (chance(name * 23.0) > 0.5 ? 1.0 : -1.0) * far * 4.2 + 0.30 * sin(far * 19.0 + name * 30.0), sixth = TURN / (3.0 + floor(chance(name * 71.0) * 2.99));
  a = abs(mod(a + sixth * 0.5, sixth) - sixth * 0.5);
  vec2 q = far * vec2(cos(a), sin(a));
  float stem = smoothstep(0.016, 0.004, q.y), reach_ = max(size - q.x, 0.0) * 0.62;
  float twig = abs(fract((q.x - q.y * 0.62) * 13.0) - 0.5), twigs = smoothstep(0.40, 0.47, twig) * step(q.y, reach_);
  float small = abs(fract((q.x + q.y * 1.3) * 34.0) - 0.5), smalls = smoothstep(0.30, 0.44, small) * smoothstep(0.24, 0.40, twig) * step(q.y, reach_ * 0.9);
  return max(max(stem, twigs), smalls * 0.6) * smoothstep(size, size * 0.86, far);
}
float grownAt(float name) { return 0.24 + 0.26 * chance(name * 37.0) + 0.05 * sin(time * 0.5 + name * 30.0) + 0.62 * frosted; }

float relief(vec3 on, float number) {
  float seed = seedOf(number);
  vec4 plate = plateAt(on, 2.6, seed);
  // Whole ice is hewn into tilted faces with sharp seams, like fangs; broken plates lift and part
  float gap = 0.016 + 0.10 * broken, tilt = 0.026 + (plate.z * 0.75 + plate.w * 0.45) * 0.034, edge = smoothstep(gap, gap * 0.4, plate.x);
  float lift = broken * (0.004 + 0.026 * chance(plate.y * 91.0) * (0.7 + 0.3 * sin(time * 1.4 + plate.y * 40.0)));
  return clamp(tilt + lift * (1.0 - edge) + edge * (0.007 + 0.026 * broken) + 0.004 * soft(on * 17.0 + seed), 0.001, 0.068);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[2] * 0.050 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  vec4 plate = plateAt(on, 2.6, seed);
  float gap = 0.016 + 0.10 * broken, joint = smoothstep(gap, gap * 0.5, plate.x), name = plate.y, shine = max(dot(r, sun), 0.0);
  float note = bands[int(mod(name * 977.0, 62.0))];

  // One looks into the ice: three depths, each a little pushed to the side by the face one looks through
  vec3 lean = vec3(chance(name * 31.0), chance(name * 57.0), chance(name * 83.0)) - 0.5, ice = vec3(0.0);
  float white = 0.0, fire = 0.0;
  for (int i = 0; i < 3; i++) {
    float deep = float(i) * 0.075 + 0.02;
    vec3 q = on * (1.0 - deep) + lean * deep * 2.2 + s.rd * deep * 0.35;
    float crack = abs(soft(q * (4.2 + 1.7 * float(i)) + seed + float(i) * 9.0) - 0.5), air = soft(q * 13.0 + seed + float(i) * 5.0);
    white += (smoothstep(0.022, 0.0, crack) * 0.8 + 0.20 * smoothstep(0.62, 0.85, air)) * (0.75 - 0.2 * float(i));
    float ember = soft(q * 2.9 + seed + float(i) * 3.0 + vec3(0.0, time * 0.10, 0.0));
    float coal = smoothstep(0.645 - 0.10 * woken - 0.02 * note, 0.90, ember);
    fire += coal * (0.15 + 0.40 * float(i)) * (0.25 + 1.5 * pow(soft(q * 15.0 + vec3(0.0, time * 0.7, 0.0)), 2.0));
  }
  float thinner = pow(away, 1.6);
  ice = tints[2] * (0.05 + 0.34 * s.key * s.key + 0.55 * thinner) * s.open_ + mix(tints[2], tints[1], 0.6) * white * (0.10 + 0.34 * s.key) * s.open_ * mix(0.3, 1.0, s.fine);
  // Embers: dark red at their hem, white hot at the heart, their light goes far through the ice
  float heat = min(fire * (0.40 + 0.6 * bass + 1.0 * note * note + 0.5 * s.wave + woken * (0.5 + 0.9 * beat)), 1.2);
  ice += (tints[3] * tints[3] * heat * 1.3 + mix(tints[3], vec3(1.0, 0.80, 0.5), 0.5) * pow(heat, 2.6) * 0.8) * calm * calm;

  // The ground: hard small light, the sky in it, frost in needles that catches every light
  vec3 colour = ice + (sky(r) * 5.0 + tints[1] * 0.02) * (0.06 + 0.8 * pow(away, 4.0)) * s.open_;
  colour += tints[1] * (1.5 * pow(shine, 240.0) + 0.22 * pow(shine, 22.0)) * s.key * calm;
  float fern = fernAt(plate.zw, grownAt(name) * 1.35, name) * smoothstep(gap, gap * 2.6, plate.x) * mix(0.35, 1.0, s.fine), rime = smoothstep(0.50, 0.80, soft(on * 5.0 + seed) * 0.6 + 0.4 * soft(on * 31.0)) * (0.25 + 0.75 * frosted);
  float spark = pow(chance2(floor(plate.zw * 160.0) + name * 50.0), 24.0) * s.fine;
  vec3 frost = mix(tints[1], tints[2] * 1.6, 0.35) * (0.62 * s.key + 0.14 * s.open_ + 0.55 * note * note + 0.45 * s.wave + spark * (0.5 + 2.0 * high) + frosted * 0.35 * beat);
  colour = mix(colour, frost, clamp(fern * 0.85 + rime * 0.35, 0.0, 0.92) * calm);
  // Seams: white with frost while the ice is whole; between plates that part one sees the fire below
  vec3 seam = mix(frost * 0.75, tints[3] * (0.25 + 1.1 * beat) * (0.6 + 0.8 * soft(on * 9.0 + vec3(0.0, time, 0.0))) * calm, smoothstep(0.1, 0.6, broken));
  colour = mix(colour, seam, joint * mix(0.55, 1.0, broken) * mix(0.4, 1.0, s.fine));
  colour += tints[3] * broken * exp(-max(plate.x - gap, 0.0) * 10.0) * 0.22 * (1.0 - joint) * (0.4 + 0.8 * beat) * calm;

  vec3 far_ = (tints[0] * 1.7 + tints[2] * 0.10 * (0.3 + 0.7 * s.key) + tints[3] * 0.030 * beat) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  colour *= 1.2;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.25) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildFrostfangs(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c16"], hours: HOURS, numbers: ["woken", "frosted", "broken"], glsl: ICE,
    steer: ({over}) => ({woken: over[0], frosted: over[1], broken: over[2]}),
  });
}
