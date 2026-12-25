// One dive without a cut through black cubes with neon in their edges, cubes in the gaps between cubes without end, for any song. Every face is an equalizer of small
// lamps that play the song, laser beams turn round the place the eye falls to, and each kick runs along the edges down to the smallest cube. In the loudest stretches,
// in an order picked by chance: a fan of lasers opens, the cubes grow teeth, or every face lights up. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the lasers, the edges, the lamps on the faces
const HOURS = [
  [[0.012, 0.002, 0.03], [0.25, 1, 0.55], [1, 0.1, 0.55], [0.15, 0.65, 1]],
  [[0.002, 0.008, 0.03], [1, 0.2, 0.35], [0.1, 0.75, 1], [1, 0.55, 0.1]],
  [[0.018, 0.004, 0.006], [0.3, 0.6, 1], [1, 0.4, 0.05], [1, 0.1, 0.3]],
  [[0.002, 0.014, 0.012], [1, 0.3, 1], [0.15, 1, 0.5], [0.2, 0.55, 1]],
  [[0.01, 0.003, 0.034], [0.2, 0.9, 1], [0.6, 0.2, 1], [1, 0.25, 0.75]],
];

const CUBES = `
float relief(vec3 on, float number) {
  // The seams between the lamps, and in the second event teeth that slide past each other
  vec3 a = abs(on);
  float cut = 0.0;
  if (teeth > 0.01) {
    float side = a.x > a.y ? (a.x > a.z ? on.y : on.x) : (a.y > a.z ? on.z : on.x), run = side * 3.0 + time * 0.35 * (mod(number + 0.5, 2.0) < 1.0 ? 1.0 : -1.0);
    cut += teeth * 0.16 *(abs(fract(run) - 0.5) * 2.0 - 0.5);
  }
  return cut;
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.8 + time * 0.03) * 0.6 + soft(rd * 4.8 + vec3(0.0, time * 0.05, 9.0)) * 0.4;
  return tints[0] * (0.25 + 2.2 * bank * bank);
}

// The two places on the face one looks at, and how close the nearest edge is: 1 on the edge
vec3 faceAt(vec3 on) {
  vec3 a = abs(on) / 0.8;
  vec2 place = a.x > a.y && a.x > a.z ? on.yz : a.y > a.z ? on.zx : on.xy;
  float edge = a.x > a.y ? (a.x > a.z ? max(a.y, a.z) : a.x) : (a.y > a.z ? max(a.x, a.z) : a.y);
  return vec3(place / 0.8, edge);
}

vec3 toneOf(float number) { return mix(tints[2], mix(tints[3], tints[1], 0.35), 0.5 + 0.5 * sin(number * 2.1)); }

vec3 matter(Spot s) {
  vec3 on = own, face = faceAt(on), r = reflect(s.rd, s.n), tone = toneOf(level);
  float number = level, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.5, 1.8, thick)), mirror = 0.07 + 0.93 * pow(away, 4.0);
  // Black lacquer
  vec3 colour = tints[0] * 0.8 * s.open_ + tone * 0.02 * s.key + sky(r) * 3.0 * mirror * s.open_;
  colour += mix(tone, vec3(1.0), 0.6) * pow(max(dot(r, sun), 0.0), 120.0) * smoothstep(0.0, 0.2, s.key) * 0.9 * calm;
  colour += tints[1] * (0.03 + 0.35 * mirror) * max(dot(s.n, s.inward), 0.0) * (0.35 + 0.8 * beat) * s.open_;

  // The lamps: eight columns on each face, as high as the song is loud there
  vec2 cell = (face.xy * 0.5 + 0.5) * vec2(8.0, 12.0);
  float column = floor(cell.x), row = floor(cell.y), play = bands[int(mod(column * 7.0 + number * 11.0 + 640.0, 64.0))];
  vec2 in_ = abs(fract(cell) - 0.5);
  float inside = smoothstep(0.9, 0.84, face.z), lamp = mix(0.45, smoothstep(0.42, 0.3, in_.x) * smoothstep(0.38, 0.26, in_.y), s.fine) * inside;
  float high_ = play * 13.0 * mix(1.0, 1.6, flood), lit = smoothstep(high_, high_ - 1.0, row + 0.5), peak = exp(-pow((row + 0.5 - high_) * 0.8, 2.0));
  vec3 hot = mix(tints[3], tints[2], clamp(row / 11.0, 0.0, 1.0));
  colour += hot * lamp * (0.012 + (0.34 + 0.9 * flood) * lit + 0.7 * peak * step(0.12, play)) * calm;

  // The edges: neon tubes that burn brighter where the kick is
  // On a cube close to the eye the tube is thinner, or it stands in the picture as a wide pale bar
  float slim = 0.05 * smoothstep(0.4, 1.8, thick), tube = smoothstep(0.93 + slim, 0.955 + slim, face.z), core = smoothstep(0.95 + slim * 0.8, 0.985 + slim * 0.3, face.z), near = smoothstep(0.72, 0.95, face.z);
  float burn = min(0.28 + 0.5 * mid + 1.6 * s.wave + 0.5 * flood, 1.5) * (1.0 - 0.45 * teeth);
  // The teeth stand out past the cube's own edge, where only their dark lacquer is
  tube *= smoothstep(1.05, 1.0, face.z);
  core *= smoothstep(1.03, 1.0, face.z);
  near *= smoothstep(1.2, 1.0, face.z);
  colour += (tone * tube * 1.2 + vec3(1.0) * core * mix(0.35, 0.08, smoothstep(0.4, 1.8, thick)) + tone * near * near * 0.12) * burn * calm;
  return mix(tone * 0.05, colour, 0.25 + 0.75 * smoothstep(0.0, 0.8, s.fine));
}

// Laser beams that turn round the place the eye falls to, told by the way round it, so that they are the same in every size
vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd);
  vec3 near = eye + rd * ahead, across = normalize(cross(eye, vec3(0.1, 1.0, 0.05))), up = normalize(cross(across, eye));
  float miss = length(near), free_ = t < 0.0 ? 1.0 : smoothstep(0.5, 1.0, t), round_ = atan(dot(near, up), dot(near, across));
  float smoke = 0.35 + 1.1 * soft(vec3(near.xy * 5.0, time * 0.3)), light = 0.0;
  for (int i = 0; i < 7; i++) {
    float k = float(i), on_ = i < 2 ? 0.35 + 0.8 * mid : fan, turning = k * 0.9 + time * (mod(k, 2.0) < 1.0 ? 0.22 : -0.17) + fan * (k - 3.0) * 0.35 * sin(time * 0.9);
    float off = abs(sin((round_ - turning) * 0.5)) * 2.0 * miss;
    light += on_ * (0.0016 / (off + 0.0014) * 0.5 + 0.003 / (off + 0.03));
  }
  colour += tints[1] * min(light, 1.8) * smoke * smoothstep(1.4, 0.1, miss) * mix(0.1, 1.0, free_) * (0.55 + 0.5 * beat);
  return colour + tints[1] * (0.003 / (miss + 0.03) + 0.05 * exp(-miss * 4.0)) * (0.5 + 0.8 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildNeoncubes(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[10], hours: HOURS, numbers: ["fan", "teeth", "flood"], glsl: CUBES,
    steer: ({over}) => ({fan: over[0], teeth: over[1], flood: over[2]}),
  });
}
