// One dive without a cut between great seed heads that grow out of seed heads, for any song. Their seeds stand in the two crossing spirals of a sunflower and get
// smaller without end towards each pole; light like sap sits between them, runs along the spirals and plays the song. In the loudest stretches, in an order picked
// by chance: the seeds move apart and the inside glows, light shoots along every spiral, or all ripens from green to red and gold. At the end one small plate with
// the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the seeds, the sap
const HOURS = [
  [[0.006, 0.012, 0.005], [1, 0.92, 0.6], [0.30, 0.20, 0.08], [0.55, 1, 0.25]],
  [[0.014, 0.006, 0.012], [1, 0.75, 0.8], [0.06, 0.20, 0.16], [1, 0.35, 0.55]],
  [[0.004, 0.012, 0.016], [0.8, 1, 0.9], [0.34, 0.13, 0.05], [0.15, 0.95, 0.8]],
  [[0.012, 0.005, 0.016], [1, 0.85, 0.5], [0.20, 0.08, 0.32], [1, 0.62, 0.12]],
  [[0.008, 0.006, 0.020], [0.9, 0.85, 1], [0.36, 0.22, 0.05], [0.55, 0.4, 1]],
];

const SEEDS = `
// The seed at a place of a ball: its two places in the crossing spirals (whole numbers name the seed), and the size of the seeds there
vec3 spiralAt(vec3 on) {
  float side = max(length(on.xy), 1e-4), long_ = length(on);
  float round_ = atan(on.y, on.x) / TURN, deep = log((long_ + abs(on.z)) / side) * sign(on.z) / TURN;      // deep runs without end towards each pole
  return vec3(round_ * 21.0 + deep * 13.0, round_ * 13.0 - deep * 21.0, side / long_);
}
// A seed is long like a drop; 1 in its middle, 0 at its edge
float seedAt(vec2 in_) {
  vec2 v = in_ - 0.5;
  v = vec2(v.x * 0.72 + v.y * 0.72, v.y * 0.72 - v.x * 0.72);
  return clamp(1.0 - length(v * vec2(1.40, 1.85 + 0.7 * v.x)), 0.0, 1.0);
}

// Only dug in, so that no form ever reaches the eye; it grows smaller with the seeds
float relief(vec3 on, float number) {
  vec3 spiral = spiralAt(on);
  float seed = seedAt(fract(spiral.xy)), wave = 0.5 + 0.5 * sin(spiral.x * 0.45 - time * 1.8 + number);
  return spiral.z * (0.085 + 0.05 * opened) * (1.0 - pow(clamp(seed * (1.7 - 0.6 * opened), 0.0, 1.0), 0.6) * (0.75 + 0.25 * wave));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.3 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.4 * bank * bank) + (tints[3] * 0.05 + tints[2] * 0.12) * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.5, 2.0, reach));
  vec3 spiral = spiralAt(on);
  vec2 cell = floor(spiral.xy);
  float fine = clamp(s.fine * 1.6 - 1.4 * (1.0 - spiral.z), 0.0, 1.0);                     // the seeds at a pole are under a pixel
  float seed = mix(0.35, seedAt(fract(spiral.xy)), fine), name = chance2(cell + number * 3.0), gap = mix(0.35, smoothstep(0.16 + 0.12 * opened, 0.0, seed), fine);
  float grain = soft(vec3(spiral.xy * 6.0, number));

  vec3 ripe = mix(vec3(0.55, 0.06, 0.04), vec3(0.85, 0.42, 0.06), name), husk = mix(tints[2] * (0.6 + 0.9 * name), ripe, ripening * smoothstep(0.2, 0.8, ripening * 1.4 - 0.4 * name));
  vec3 colour = husk * (0.5 + 0.7 * grain) * (1.25 * s.key + 0.15 * s.open_) * (1.0 - 0.75 * gap);
  colour += mix(husk, tints[1], 0.4) * smoothstep(0.55, 0.9, seed) * (0.10 + 0.5 * s.key) * fine;
  colour += tints[1] * (pow(max(dot(r, sun), 0.0), 45.0) * 0.7 + pow(max(dot(r, sun), 0.0), 8.0) * 0.06) * smoothstep(0.0, 0.2, s.key) * calm;
  // The sap between the seeds: each spiral has a note of its own
  float arm = mod(cell.x, 21.0), other = mod(cell.y, 13.0);
  float play = bands[int(arm * 3.0)], cross_ = bands[int(other * 4.0) + 8];
  float run = pow(0.5 + 0.5 * cos(TURN * (spiral.y / 13.0 - time * 0.35 + arm * 0.13)), 6.0);
  vec3 sap = mix(tints[3], ripe * 1.6, 0.6 * ripening);
  colour += sap * gap * (0.07 + 1.5 * play * play + 0.6 * cross_ * cross_ + 1.0 * s.wave + 0.30 * opened * (0.6 + 0.4 * beat)) * calm * mix(0.45, 1.0, fine);
  // Light that shoots along the spirals and lifts single seeds out of the dark
  colour += mix(sap, vec3(1.0), 0.35) * run * (0.05 + 0.10 * mid + 0.42 * shooting * (0.5 + 0.5 * beat)) * (0.35 + 0.65 * seed) * calm;
  colour += sap * pow(away, 2.6) * (0.10 + 0.5 * s.wave) * s.open_ * calm;
  colour += tints[1] * (0.04 + 0.5 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.5 * beat) * s.open_;
  return colour;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[1], tints[3], 0.3) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 4.0)) * (0.5 + 0.8 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildSeedspirals(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[27], hours: HOURS, numbers: ["opened", "shooting", "ripening"], glsl: SEEDS,
    steer: ({over}) => ({opened: over[0], shooting: over[1], ripening: over[2]}),
  });
}
