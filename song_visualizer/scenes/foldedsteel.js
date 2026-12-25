// One dive without a cut between bodies of steel that was folded a thousand times, for any song with a promise in it. Every face shows its layers as waves of fine lines in
// silver and in the colours of old heat; one thin ribbon of light flies ahead of the eye through the whole song and lights the steel it passes. In the loudest stretches,
// in an order picked by chance: the lines flow like water, the steel glows as it comes from the fire, or the ribbon becomes many. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the colour of the heat in the steel, the ribbon
const HOURS = [
  [[0.003, 0.010, 0.024], [0.88, 0.94, 1], [0.04, 0.26, 0.95], [1, 0.05, 0.06]],
  [[0.012, 0.003, 0.024], [1, 0.95, 0.86], [0.46, 0.12, 0.95], [1, 0.08, 0.02]],
  [[0.002, 0.016, 0.018], [0.90, 1, 0.98], [0.02, 0.62, 0.66], [1, 0.04, 0.12]],
  [[0.016, 0.008, 0.003], [0.92, 0.94, 1], [0.90, 0.48, 0.04], [1, 0.06, 0.02]],
  [[0.004, 0.005, 0.028], [1, 0.96, 0.92], [0.10, 0.12, 0.90], [1, 0.10, 0.04]],
];

const STEEL = `
float seedOf(float number) { return floor(number + 0.5) * 6.7; }
// Where the ribbon runs: so far ahead of the eye, beside the way, in slow turns that never come the same way again
vec3 ribbonAt(float ahead, float number) {
  vec3 far_ = normalize(-eye), side = normalize(cross(far_, vec3(0.13, 1.0, 0.07))), up_ = cross(side, far_);
  float turn_ = ahead * 3.1 - time * 1.1 + number * 2.1, wide = (0.10 + 0.17 * ahead) * (0.7 + 0.3 * sin(time * 0.37 + ahead * 2.0 + number)) + 0.02 * beat * sin(ahead * 21.0 - time * 9.0);
  return eye + far_ * ahead + (side * cos(turn_) + up_ * sin(turn_) * 0.85) * wide;
}
// The layers: a height that falls and rises over the face; its whole numbers are the layers. The steel was twisted, cut and folded again, so the waves break at the weld lines
vec2 layersAt(vec3 on, float seed) {
  vec3 q = on;
  float weld = 0.0;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    vec3 way = normalize(vec3(sin(seed + f * 2.1), cos(seed * 1.3 + f * 1.7), sin(seed * 0.7 + f * 3.1) + 0.2));
    float cut_ = dot(q, way) - 0.16 * sin(f * 5.0 + seed);
    weld = max(weld, smoothstep(0.012, 0.0, abs(cut_)));
    q -= way * 2.0 * min(cut_, 0.0);                  // folded over like paper
    q += 0.11 * vec3(sin(q.y * 4.0 + seed), sin(q.z * 4.4 + f), sin(q.x * 3.7 + seed));
  }
  float height = q.x * 1.1 + q.y * 0.7 + soft(q * 2.1 + seed) * 1.9 + soft(q * 5.5 + seed) * 0.45 + flowing * (0.5 * sin(q.y * 3.0 - time * 1.7) + 0.35 * sin(q.z * 5.0 + time * 1.3));
  return vec2(height, weld);
}

float relief(vec3 on, float number) {
  float seed = seedOf(number);
  // Hollow ground faces with sharp ridges between them, shallow waves of the hammer
  float ridge = abs(sin(on.x * 4.1 + on.y * 2.3 + seed) * sin(on.y * 3.7 - on.z * 2.9 + seed * 1.7));
  float dug = 0.030 - 0.022 * pow(1.0 - ridge, 3.0) + 0.004 * soft(on * 8.0 + seed);
  dug += flowing * 0.010 * sin(layersAt(on, seed).x * 5.0);
  return clamp(dug, 0.001, 0.055);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.020 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  vec2 layer = layersAt(on, seed);
  float in_ = fract(layer.x * 5.0), which = floor(layer.x * 5.0), fine_ = 0.5 + 0.5 * sin(layer.x * 5.0 * TURN * 4.0);
  // Etched steel: every second layer is bright and smooth, the one between it is dark and rough
  float bright = smoothstep(0.40, 0.50, in_) * smoothstep(1.0, 0.90, in_), line = mix(0.45, mix(bright, fine_, 0.30), s.fine), hem = (smoothstep(0.10, 0.0, abs(in_ - 0.45)) + smoothstep(0.06, 0.0, 1.0 - in_)) * s.fine;
  vec3 r = reflect(s.rd, normalize(s.n + 0.05 * (line - 0.5) * vec3(1.0, -1.0, 0.6)));
  float shine = max(dot(r, sun), 0.0), room = pow(max(r.y * 0.5 + 0.5, 0.0), 2.0), lamps = smoothstep(0.80, 0.98, sin(r.x * 5.0 + r.y * 7.0 + 1.0)) * smoothstep(-0.3, 0.5, r.y) + 0.6 * smoothstep(0.85, 0.99, sin(r.z * 6.0 - r.y * 4.0));

  float warmth = smoothstep(0.30, 0.70, soft(on * 1.5 + seed + 0.05 * time));
  vec3 heat_ = mix(tints[2], filmOf(0.55 * warmth + 0.35 * away + 0.10 * number), 0.45), metal = mix(vec3(0.62, 0.64, 0.68), heat_, 0.30 + 0.60 * warmth);
  vec3 light = sky(r) * 7.0 + tints[1] * (0.65 * pow(shine, 7.0) + 2.0 * pow(shine, 70.0)) * s.key + mix(tints[1], tints[2], 0.35) * (0.50 * lamps + 0.07 * room);
  vec3 colour = metal * light * mix(0.13, 1.0, line) * (0.55 + 0.45 * away) * s.open_ * calm + metal * tints[1] * 0.11 * s.key * mix(0.25, 1.0, line);
  colour += heat_ * 0.38 * pow(away, 2.6) * s.open_;
  colour = mix(colour, vec3(0.006), layer.y * 0.75 * s.fine);

  // A layer sounds its note: the line itself glows, thin as a hair
  float note = bands[int(mod(which * 7.0 + 900.0, 62.0))];
  colour += mix(heat_, tints[1], 0.35) * hem * (1.5 * note * note + 0.5 * s.wave * beat) * calm;
  colour += heat_ * flowing * hem * (0.35 + 0.8 * beat) * calm;

  // The ribbon lights what it passes, red and near; the steel mirrors it as a long drop of light
  float near = 9.0, mirror = 0.0;
  for (int i = 0; i < 7; i++) {
    vec3 way = ribbonAt(0.10 + 0.13 * float(i), 0.0) - s.p;
    float d = length(way);
    near = min(near, d);
    mirror += pow(max(dot(r, way / d), 0.0), 90.0) / (1.0 + 9.0 * d);
  }
  colour += tints[3] * (0.75 * exp(-near * 9.0) * mix(0.35, 1.0, line) * (0.35 + 0.65 * max(dot(s.n, s.inward), 0.0)) + 0.55 * mirror * line) * (0.7 + 0.7 * beat) * calm;

  // From the fire: yellow where it is thick, red at the ridges, scale that flakes off in dark plates
  float scale_ = smoothstep(0.46, 0.60, soft(on * 6.5 + vec3(0.0, time * 0.10, seed)) + 0.18 * (line - 0.5)), pulse = 0.55 + 0.45 * soft(on * 3.0 + vec3(0.0, time * 0.7, 0.0)) + 0.35 * beat * s.wave;
  float hot = redhot * pulse * (1.0 - 0.80 * scale_) * mix(0.55, 1.0, line);
  colour = colour * (1.0 - 0.6 * redhot) + (vec3(1.0, 0.13, 0.02) * hot * 0.85 + vec3(1.0, 0.62, 0.18) * pow(hot, 3.0) * 0.75) * calm;

  vec3 far_ = (tints[0] * 1.7 + heat_ * 0.06 * (0.25 + 0.75 * s.key) + tints[3] * 0.020 * beat) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  // Steel smaller than a point of the picture: the colours of old heat run in veins over the dark
  colour = veined(s, colour, heat_ * 0.7 * calm, mix(heat_, tints[1], 0.5) * 0.6 * calm, 12.0);
  colour *= 1.6;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  // The ribbon, point by point along the way ahead; where many fly, each has its own turn
  for (int n = 0; n < 5; n++) {
    float part = n == 0 ? 1.0 : many_;
    if (part < 0.02) continue;
    float best = 9.0, where_ = 0.0;
    vec3 last = ribbonAt(0.05, float(n) * 1.3) - eye;
    for (int i = 1; i < 26; i++) {
      float ahead = 0.05 + 0.0013 * float(i * i) + 0.012 * float(i);
      vec3 next = ribbonAt(ahead, float(n) * 1.3) - eye;
      // How near the look passes this piece: both ends seen flat, as an angle
      vec2 a = vec2(dot(last, normalize(cross(rd, vec3(0.13, 1.0, 0.07)))), dot(last, normalize(cross(cross(rd, vec3(0.13, 1.0, 0.07)), rd)))) / max(dot(last, rd), 0.02);
      vec2 b = vec2(dot(next, normalize(cross(rd, vec3(0.13, 1.0, 0.07)))), dot(next, normalize(cross(cross(rd, vec3(0.13, 1.0, 0.07)), rd)))) / max(dot(next, rd), 0.02);
      vec2 way = b - a;
      float miss = length(a + way * clamp(-dot(a, way) / max(dot(way, way), 1e-7), 0.0, 1.0)), hidden = t < 0.0 || t > length(next) ? 0.0 : 0.25;
      if (miss + hidden < best) { best = miss + hidden; where_ = ahead; }
      last = next;
    }
    float thin = 0.0080 / (1.0 + 1.4 * where_), run_ = 0.6 + 0.4 * sin(where_ * 40.0 - time * 14.0) * beat, end_ = smoothstep(0.05, 0.16, where_) * smoothstep(1.24, 0.9, where_);
    vec3 tone = n == 0 ? tints[3] : mix(tints[3], filmOf(float(n) * 0.23), 0.5);
    colour += (tone * exp(-best * 38.0) * 0.30 + tone * thin * 0.9 / (best + thin) * 0.55 + vec3(1.0, 0.85, 0.75) * smoothstep(thin, thin * 0.3, best) * 0.8) * run_ * end_ * part * (0.7 + 0.6 * beat);
  }
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.5) * (0.0030 / (miss + 0.03) + 0.05 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildFoldedsteel(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c30"], hours: HOURS, numbers: ["flowing", "redhot", "many_"], glsl: STEEL,
    steer: ({over}) => ({flowing: over[0], redhot: over[1], many_: over[2]}),
  });
}
