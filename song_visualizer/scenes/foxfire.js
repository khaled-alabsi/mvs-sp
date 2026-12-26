// One dive without a cut through a night wood of bent trunks without end, for any song. Mushrooms that glow stand on the bark, each lights up with its own note, and a
// net of fine living threads runs through the furrows and carries every kick on. In the loudest stretches, in an order picked by chance: the threads grow over all
// the wood, every cap blooms in rings of colour, or the furrows fill with embers. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the wood, the glow
const HOURS = [
  [[0.002, 0.008, 0.012], [0.75, 1, 0.9], [0.24, 0.14, 0.08], [0.10, 1, 0.55]],
  [[0.012, 0.003, 0.012], [1, 0.75, 0.9], [0.22, 0.13, 0.15], [0.20, 0.70, 1]],
  [[0.002, 0.010, 0.005], [1, 0.9, 0.6], [0.17, 0.16, 0.08], [1, 0.55, 0.08]],
  [[0.005, 0.004, 0.018], [0.85, 0.8, 1], [0.18, 0.13, 0.20], [0.95, 0.20, 0.75]],
  [[0.012, 0.006, 0.002], [0.8, 1, 0.8], [0.27, 0.15, 0.07], [0.55, 1, 0.15]],
];

const WOOD = `
const float ROUND = 28.0, OVER = 6.0;      // the net of cells the mushrooms stand in, round a trunk's ring and over it; OVER must be even, or the seam cuts caps through

// The cap a place belongs to: x how far from its middle (1 at its edge), y its name (0 to 1, under 0 where none stands), z the way round it
vec3 capAt(vec3 on, float number) {
  vec2 net = vec2(atan(on.y, on.x) / TURN * ROUND, atan(on.z, length(on.xy) - 1.3) / TURN * OVER);
  net.x += 0.5 * mod(floor(net.y), 2.0);
  vec2 cell = floor(net), in_ = fract(net) - 0.5;
  float name = chance2(vec2(mod(cell.x, ROUND), mod(cell.y, OVER)) + number * 5.3), wide = 0.20 + 0.24 * fract(name * 17.0);
  in_ += (0.46 - wide) * vec2(sin(name * 43.0), cos(name * 77.0));
  // They stand in groups, with bare bark between; asked at the cell's middle, so that no cap is cut through
  vec2 mid = (cell + 0.5 - vec2(0.5 * mod(cell.y, 2.0), 0.0)) * TURN / vec2(ROUND, OVER);
  vec3 middle = vec3(vec2(cos(mid.x), sin(mid.x)) * (1.3 + 0.32 * cos(mid.y)), 0.32 * sin(mid.y));
  float grown = step(0.50, soft(middle * 2.6 + number * 4.0) + 0.12 * fract(name * 7.0));
  return vec3(length(in_ * vec2(1.0, 0.9)) / wide, grown > 0.5 ? name : -1.0, atan(in_.y, in_.x));
}
// Furrows in the bark, long along the trunk: 1 on the ridge, 0 in the furrow
float barkAt(vec3 on, float number) {
  float round_ = atan(on.y, on.x), over_ = atan(on.z, length(on.xy) - 1.3);
  vec3 at = vec3(cos(round_) * 3.0, sin(round_) * 3.0, number * 3.0), side = vec3(cos(over_) * 3.4, sin(over_) * 3.4, 0.0);
  float bent = soft(at * 1.3 + side * 0.4), a = abs(soft(side * 1.9 + at * 0.45 + bent * 2.0) - 0.5), b = abs(soft(side * 4.2 + at * 1.0 + bent * 3.0) - 0.5);
  return smoothstep(0.0, 0.14, a) * 0.65 + smoothstep(0.0, 0.16, b) * 0.35;
}

// Only dug in, so that no form ever reaches the eye: the furrows lie deep, the caps stand above the bark
float relief(vec3 on, float number) {
  vec3 cap = capAt(on, number);
  float bark = 0.038 - 0.020 * barkAt(on, number), dome = sqrt(max(1.0 - cap.x * cap.x, 0.0));
  if (cap.y < 0.0) return bark;
  return mix(bark + 0.008 * smoothstep(1.35, 1.0, cap.x), 0.030 - 0.029 * dome, smoothstep(1.02, 0.97, cap.x));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.02) * 0.6 + soft(rd * 4.0 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.4 * bank * bank) + (tints[3] * 0.05 + tints[2] * 0.05) * pow(bank, 3.0);
}

// The net of threads: light runs along it, pushed on by the kick
float threadsAt(vec3 on, float number, float fine) {
  float a = soft(on * 6.5 + number * 3.0), b = soft(on * 14.0 - number * 2.0), c = soft(on * 31.0 + number);
  float run = pow(0.5 + 0.5 * sin(TURN * (a * 2.2 + b * 0.8 - time * 0.9)), 5.0);
  float net = smoothstep(0.030, 0.006, abs(a - 0.5)) + 0.75 * smoothstep(0.036, 0.008, abs(b - 0.5)) + 0.5 * fine * smoothstep(0.045, 0.012, abs(c - 0.5));
  return net * (0.10 + 0.9 * run);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.5, smoothstep(0.5, 2.0, reach));
  vec3 cap = capAt(on, number);
  float bark = barkAt(on, number), grain = soft(on * 26.0 + number * 7.0), moss = smoothstep(0.52, 0.72, soft(on * 3.4 + number * 6.0));
  float play = cap.y < 0.0 ? 0.0 : bands[int(floor(cap.y * 63.0))], strong = min(0.16 + 1.5 * play * play + 0.7 * s.wave + 0.35 * blooming * (0.4 + 0.6 * beat), 1.2);

  // Bark, wet in its furrows, with moss on its shoulders
  vec3 wood = mix(tints[2] * (0.35 + 0.9 * bark) * (0.55 + 0.7 * grain), mix(tints[2], tints[3], 0.35) * 0.55 * (0.4 + 0.9 * grain), 0.6 * moss * bark);
  vec3 colour = wood * (1.7 * s.key + 0.34 * s.open_) + wood * pow(away, 2.0) * 0.5 * s.open_;
  colour += tints[1] * pow(max(dot(reflect(s.rd, s.n), sun), 0.0), 26.0) * 0.16 * (1.0 - bark) * calm;

  // The threads, first in the furrows, then over everything
  float room = mix(1.0 - 0.75 * bark, 1.0, spreading), thread = threadsAt(on, number, s.fine) * room;
  vec3 tone = mix(tints[3], filmOf(0.13 * number + soft(on * 1.5) * 0.5), 0.35);
  colour += tone * thread * (0.35 + 0.55 * beat + 0.6 * s.wave + 1.0 * spreading) * calm * mix(0.45, 1.0, s.fine);

  // Embers in the furrows
  float coal = smoothstep(0.55, 0.15, bark) * (0.4 + 0.6 * soft(on * 9.0 - vec3(0.0, time * 0.7, 0.0)));
  colour += smouldering * (vec3(1.0, 0.26, 0.05) * coal * 1.5 + vec3(1.0, 0.7, 0.3) * pow(coal, 4.0) * 1.2) * (0.45 + 0.65 * beat) * calm;

  // A cap: pale flesh with light in it, darker rings, bright rim; its light falls on the bark round it
  if (cap.y >= 0.0) {
    float on_cap = smoothstep(1.02, 0.97, cap.x), dome = sqrt(max(1.0 - cap.x * cap.x, 0.0));
    vec3 light = mix(tints[3], filmOf(cap.y * 0.45 + 0.1 * number), 0.45);
    // Fine gills run out to the rim, and the crown carries small pale warts
    float gills = 0.5 + 0.5 * cos(cap.z * 34.0 + 2.0 * soft(on * 9.0)), rings = mix(0.72, 0.35 + 0.65 * gills, smoothstep(0.35, 0.80, cap.x));
    float spots = smoothstep(0.66, 0.72, soft(vec3(cos(cap.z), sin(cap.z), 0.0) * cap.x * 11.0 + cap.y * 30.0)) * smoothstep(0.85, 0.6, cap.x);
    vec3 flesh = light * (0.10 + 0.55 * s.key) * (0.5 + 0.5 * rings) + light * strong * (0.22 + 0.60 * pow(cap.x, 3.0) + 0.45 * rings * s.fine * (0.5 + play)) + mix(light, vec3(1.0), 0.6) * spots * (0.10 + 0.45 * strong) * s.fine;
    flesh += filmOf(cap.x * 0.8 - time * 0.45 + cap.y) * blooming * pow(0.5 + 0.5 * cos(cap.x * 13.0 - time * 8.0), 3.0) * 0.9;
    flesh += vec3(1.0) * pow(max(dot(reflect(s.rd, s.n), sun), 0.0), 60.0) * 0.35 * dome;
    // A cap close to the eye fills much of the picture: its light is held back there
    flesh *= calm * mix(1.0, 0.55, smoothstep(0.6, 1.6, reach));
    colour = mix(colour, min(flesh, vec3(mix(1.35, 0.42,smoothstep(0.3, 1.2, reach)))), on_cap);
    colour += light * strong * exp(-(cap.x - 1.0) * 3.2) * (1.0 - on_cap) * smoothstep(2.0, 1.3, cap.x) * 0.38 * (0.35 + 0.65 * grain) * calm;
  }
  colour += tints[1] * (0.03 + 0.4 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
  return veined(s, colour, tints[3] * 0.8 * calm, tints[1] * 0.7 * calm, 9.0);
}

// Spores that drift between the eye and the wood
float sporesAt(vec2 at, float t) {
  float light = 0.0;
  for (int i = 0; i < 3; i++) {
    float size_ = 5.0 + 4.0 * float(i);
    vec2 p = at * size_ + vec2(sin(time * 0.21 + float(i) * 2.0) * 1.4, -time * (0.22 + 0.10 * float(i))), cell = floor(p);
    float name = chance2(cell + float(i) * 31.0);
    vec2 in_ = fract(p) - 0.5 - 0.32 * vec2(sin(name * 50.0 + time * 0.7), cos(name * 90.0 + time * 0.5));
    light += step(0.80, name) * smoothstep(0.050, 0.0, length(in_)) * (0.4 + 0.6 * sin(time * 1.9 + name * 70.0));
  }
  return max(light, 0.0);
}
vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += mix(tints[3], tints[1], 0.4) * sporesAt(at, t) * (0.35 + 0.6 * high + 0.5 * blooming);
  return colour + tints[1] * (0.0040 / (miss + 0.03) + 0.08 * exp(-miss * 3.8)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildFoxfire(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[16], hours: HOURS, numbers: ["spreading", "blooming", "smouldering"], glsl: WOOD,
    steer: ({over}) => ({spreading: over[0], blooming: over[1], smouldering: over[2]}),
  });
}
