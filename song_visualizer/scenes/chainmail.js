// One dive without a cut through a net of iron rings that never ends, for any song that marches. Every ring runs through four others, mud and frost sit on them, each has its
// note and glows with it, and behind the net lies something with threads of light. In the loudest stretches, in an order picked by chance: the net swings in great waves,
// fire runs from link to link, or all of it freezes white. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the colour in the iron, the glow
const HOURS = [
  [[0.004, 0.010, 0.026], [0.84, 0.93, 1], [0.12, 0.34, 0.70], [1, 0.36, 0.04]],
  [[0.002, 0.020, 0.016], [0.92, 1, 0.94], [0.10, 0.50, 0.42], [1, 0.62, 0.06]],
  [[0.020, 0.005, 0.024], [1, 0.90, 0.80], [0.50, 0.16, 0.62], [0.22, 0.95, 0.90]],
  [[0.018, 0.008, 0.002], [0.86, 0.92, 1], [0.62, 0.36, 0.10], [0.36, 0.38, 1]],
  [[0.006, 0.004, 0.024], [1, 0.95, 0.86], [0.22, 0.20, 0.75], [0.66, 1, 0.10]],
];

const MAIL = `
float seedOf(float number) { return floor(number + 0.5) * 6.3; }
// Where a place lies in the net: 38 rings round the body, 16 rows over it; the net gives way when it swings
vec2 netAt(vec3 on, float seed) {
  float ring = length(vec2(length(on.xy) - 1.3, on.z)), round_ = atan(on.y, on.x) / TURN, over_;
  over_ = ring < 0.55 ? atan(on.z, length(on.xy) - 1.3) / TURN : acos(clamp(normalize(on + 1e-4).z, -1.0, 1.0)) / TURN * 1.7;
  float give = 0.006 + 0.034 * swung;
  round_ += give * 0.5 * sin(over_ * TURN * 2.0 + time * 1.3 + seed);
  over_ += give * sin(round_ * TURN * 5.0 - time * 1.9 + seed) + 0.010 * sin(round_ * TURN * 3.0 + seed);
  return vec2(round_ * 38.0, over_ * 16.0);
}
// The ring on top at a place. x: its height, 0 in a hole; y: its name; z: the way round it; w: across the wire, -1 to 1, in a hole how far the next wire is
vec4 linkAt(vec2 net, float seed) {
  vec4 best = vec4(0.0, 0.0, 0.0, 9.0);
  for (int i = 0; i < 2; i++) {
    float row = floor(net.y) + float(i), side = mod(row, 2.0), place = floor(net.x - 0.5 * side + 0.5);
    float name = chance2(vec2(mod(place, 38.0), mod(row, 16.0)) + seed * 0.31 + 2.0);
    vec2 d = vec2(net.x - 0.5 * side - place, (net.y - row) * 0.55) - 0.012 * vec2(sin(time * 2.0 + name * 40.0), cos(time * 1.7 + name * 70.0));
    // Flat forged wire, wider where the rivet closes the ring
    float round_ = atan(d.y, d.x), knot = exp(-pow(length(d - 0.405 * vec2(cos(name * TURN), sin(name * TURN))) * 13.0, 2.0)), off = (length(d) - 0.405) / (0.056 + 0.030 * knot);
    if (abs(off) >= 1.0) { if (best.x <= 0.0) best.w = min(best.w, abs(off)); continue; }
    // A row leans left, the next one right: so each ring lies over its neighbour on one side and under it on the other
    float height = 0.48 + (side * 2.0 - 1.0) * d.x * 0.62 + 0.24 * (1.0 - pow(abs(off), 5.0)) - 0.10 + 0.16 * smoothstep(0.25, 0.6, knot);
    if (height > best.x) best = vec4(height, name, round_, off);
  }
  return best;
}
float frostAt(vec3 on, float seed) {
  float field = soft(on * 2.6 + seed + 4.0) * 0.6 + soft(on * 8.0 + seed) * 0.4;
  return clamp(smoothstep(0.56, 0.72, field) + frozen * smoothstep(-0.2, 0.5, field + frozen - 0.7), 0.0, 1.0);
}

float relief(vec3 on, float number) {
  float seed = seedOf(number);
  vec4 link = linkAt(netAt(on, seed), seed);
  float frost = frostAt(on, seed), mud = smoothstep(0.55, 0.75, soft(on * 3.3 + seed * 1.9)), skin = 0.004 * soft(on * 30.0) * (frost + mud) + 0.0035 * soft(on * 24.0 + seed);
  float filled = 0.30 * frozen * frost * (0.6 + 0.8 * soft(on * 11.0));
  return clamp(0.058 - 0.048 * max(link.x, max(filled, 0.12 * mud)) - skin, 0.002, 0.060);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.030 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  vec2 net = netAt(on, seed);
  vec4 link = linkAt(net, seed);
  float wire = step(0.001, link.x), name = link.y, shine = max(dot(r, sun), 0.0), frost = frostAt(on, seed), mud = smoothstep(0.52, 0.72, soft(on * 3.3 + seed * 1.9)) * (1.0 - frost);
  float grain = soft(on * 52.0) * 0.5 + soft(on * 21.0 + seed) * 0.5, note = bands[int(mod(name * 977.0, 62.0))];

  // Iron: black, worn bright where rings rub, colours on it as heat leaves them
  float worn = max(smoothstep(0.55, 0.95, link.x), 0.8 * smoothstep(0.60, 0.92, abs(link.w))) * (0.35 + 0.9 * grain);
  worn += 0.8 * smoothstep(0.68, 0.90, soft(vec3(link.z * 1.5 + name * 9.0, link.w * 5.0, name * 40.0))) * s.fine;
  vec3 heatFilm = mix(tints[2], filmOf(0.5 * name + 0.35 * sin(link.z) + 0.4 * away), 0.45);
  heatFilm = mix(vec3(dot(heatFilm, vec3(0.33))), heatFilm, 0.55);
  vec3 iron = mix(vec3(0.060, 0.063, 0.072), vec3(0.075, 0.032, 0.014), mud * 0.8) * (0.3 + 1.3 * grain) * (tints[1] * 2.0 * s.key + 0.25 * s.open_);
  vec3 mirror = sky(r) * 7.0 + tints[1] * (0.9 * pow(shine, 8.0) + 2.6 * pow(shine, 70.0)) * s.key + tints[1] * 0.10 * pow(max(r.y * 0.5 + 0.5, 0.0), 3.0);
  iron += mirror * mix(heatFilm * 0.22 + 0.07, vec3(0.80, 0.79, 0.76), min(worn * 0.6, 1.0)) * (0.40 + 0.60 * away) * (1.0 - 0.8 * mud) * s.open_ * calm;
  iron += heatFilm * 0.12 * pow(away, 2.2) * s.open_ * (1.0 - mud);

  // The glow of a ring: with its note, hottest on one side, dark scale crawling over it
  float turn_ = 0.5 + 0.5 * cos(link.z - time * 1.4 - name * 30.0), scale = smoothstep(0.35, 0.70, soft(on * 26.0 + vec3(0.0, time * 0.3, seed)));
  float fire = note * note * pow(turn_, 1.6) * step(0.45, chance(name * 53.0)) * 0.95;
  float run = fract((net.x * 0.5 + floor(net.y) * 3.0) / 38.0 + chance(name * 11.0) * 0.30 + number * 0.29 - time * 0.55), lit = exp(-run * 9.0) * smoothstep(0.0, 0.03, run);
  fire = min((fire + linked * lit * (0.9 + 0.6 * beat)) * (1.0 - 0.75 * frozen), 1.1) * mix(0.18, 1.0, scale) * (1.0 - 0.45 * min(link.w * link.w, 1.0)) * calm * mix(1.0, 0.55, smoothstep(0.8, 2.5, reach)) * mix(0.4, 1.0, s.fine);
  iron += tints[3] * tints[3] * fire * 1.1 + mix(tints[3], vec3(1.0, 0.92, 0.80), 0.5) * pow(fire, 2.6) * 0.9;

  // Behind the net: a dark ground with threads of light that branch and beat
  vec3 deep = on * 3.0 + vec3(0.0, 0.0, seed);
  float bed = soft(deep * 1.6 + vec3(time * 0.12, 0.0, 0.0)), thread = smoothstep(0.050, 0.0, abs(soft(deep * 2.1 + 0.5 * bed) - 0.5)), fine_ = smoothstep(0.040, 0.0, abs(soft(deep * 5.0 + bed) - 0.5));
  float pulse_ = 0.35 + 0.9 * pow(0.5 + 0.5 * sin(bed * 14.0 - time * 3.0), 4.0) + 0.7 * s.wave;
  vec3 ground = tints[0] * (0.8 + 2.4 * bed) + tints[3] * linked * bed * bed * 0.30 * (0.4 + beat) + tints[2] * 0.035 * bed + tints[3] * (0.34 * thread + 0.13 * fine_ + 0.05 * bed * bed) * pulse_ * (0.5 + 0.7 * bass) * calm;
  // A ring keeps the light from what lies close to it
  ground *= mix(0.12, 1.0, smoothstep(1.0, 4.0, link.w));
  vec3 colour = mix(ground, iron, wire);

  // Frost: needles in white, blue where it is deep; when all freezes, light stays caught under it
  float needle = abs(soft(on * vec3(40.0, 40.0, 13.0) + seed) - 0.5) + 0.5 * abs(soft(on * vec3(17.0, 60.0, 44.0)) - 0.5), rime = frost * max(smoothstep(0.30, 0.06, needle), 0.85 * frozen);
  vec3 white = mix(tints[1], filmOf(0.3 * bed + 0.5 * away), 0.25) * (0.95 * s.key + 0.16 * s.open_ + 0.35 * pow(shine, 6.0)) * mix(0.35, 1.0, wire);
  colour = mix(colour, white * (0.35 + 0.65 * grain) * (0.6 + 0.8 * smoothstep(0.35, 0.05, needle)), rime * mix(0.55, 0.92, frozen) * mix(0.4, 1.0, s.fine));
  float crack = smoothstep(0.014, 0.0, abs(soft(on * 4.2 + seed * 2.0) - 0.5));
  colour += frozen * frost * (tints[3] * crack * (0.35 + 0.9 * beat) + tints[2] * 0.10 * (1.0 - wire)) * calm;

  vec3 far_ = (tints[0] * 1.2 + tints[2] * 0.08 * (0.25 + 0.75 * s.key) + tints[3] * 0.030 * beat) * (0.35 + 0.65 * s.open_);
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

export function buildChainmail(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c22"], hours: HOURS, numbers: ["swung", "linked", "frozen"], glsl: MAIL,
    steer: ({over}) => ({swung: over[0], linked: over[1], frozen: over[2]}),
  });
}
