// One dive without a cut through endless folds of dark velvet that stand under electric tension, for any song. Sparks crawl over the pile and play the song, long arcs
// reach out of the depth, each kick runs through all sizes as a wave of light on the edges. In the loudest stretches, in an order picked by chance: a storm of
// arcs, all light goes out and only the charged edges are left, or the pile stands up in quills. At the end one small plate, the only place with the name.
import {buildFoldScene} from "../kit/foldworld-scene.js";

const FROM = [0.852399, -0.432612, 0.293704];
// Found by search/fold-search.mjs circle: only neighbours can grow into each other, the last into the first too
const WORLDS = [
  {grow: 1.52614, box: 1.13742, inner: 0.40108, outer: 0.83766, flat: 1, axis: [0.536827, -0.769996, 0.344851], angle: 0.53219, move: [0.93274, 0.658865, 0.760755], kind: 1, big: 0.61165,
   from: FROM, goal: [-0.540011, -0.198518, 0.058331], sideways: 0, lift: 0, lens: 1.05},
  {grow: 1.54283, box: 1.14491, inner: 0.40605, outer: 0.89297, flat: 1, axis: [0.538601, -0.745033, 0.39349], angle: 0.60602, move: [0.912357, 0.595996, 0.786404], kind: 1, big: 0.58064,
   from: FROM, goal: [-0.494716, -0.129204, 0.053593], sideways: 0.08, lift: 0.05, lens: 1.1},
  {grow: 1.51124, box: 1.07642, inner: 0.37203, outer: 0.89098, flat: 1, axis: [0.535334, -0.769166, 0.348999], angle: 0.49967, move: [0.925296, 0.653864, 0.761647], kind: 1, big: 0.56598,
   from: FROM, goal: [-0.456218, -0.182734, 0.014582], sideways: -0.08, lift: 0, lens: 1.05},
  {grow: 1.49296, box: 1.19356, inner: 0.48461, outer: 0.90029, flat: 1, axis: [0.550727, -0.712499, 0.434793], angle: 0.68, move: [0.932261, 0.677754, 0.768571], kind: 1, big: 0.49388,
   from: FROM, goal: [-0.64185, -0.108265, 0.162647], sideways: 0, lift: -0.06, lens: 1.1},
  {grow: 1.56379, box: 1.23814, inner: 0.46088, outer: 0.93318, flat: 1, axis: [0.583032, -0.694529, 0.421549], angle: 0.5061, move: [0.708281, 0.77501, 1.035732], kind: 1, big: 0.65076,
   from: FROM, goal: [-0.546301, -0.305256, -0.088241], sideways: 0.06, lift: 0.04, lens: 1.05},
];
// the depth, the arcs, the light on the velvet, the sparks on it
const HOURS = [
  [[0.012, 0.004, 0.035], [0.45, 0.55, 1], [0.5, 0.12, 0.75], [0.35, 0.75, 1]],
  [[0.02, 0.002, 0.012], [1, 0.35, 0.6], [0.75, 0.05, 0.16], [1, 0.6, 0.25]],
  [[0.002, 0.012, 0.022], [0.3, 1, 0.85], [0.05, 0.3, 0.45], [0.6, 1, 0.35]],
  [[0.015, 0.003, 0.03], [0.8, 0.4, 1], [0.65, 0.06, 0.45], [0.3, 0.9, 1]],
  [[0.004, 0.006, 0.03], [0.6, 0.75, 1], [0.12, 0.16, 0.75], [1, 0.4, 0.8]],
];

const VELVET = `
// Pleats, and in the third event the pile that stands up in quills
float relief(vec3 on, float number) {
  float pleat = 0.018 * sin(on.z * 7.0 + 2.2 * sin(on.x * 2.3 + number) + 1.3 * sin(on.y * 3.1));
  if (quills > 0.01) { float n = soft(on * 11.0 + number * 7.0); pleat -= 0.075 * quills * n * n * n; }
  return pleat;
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 2.1 + time * 0.03) * 0.65 + soft(rd * 5.3 + vec3(0.0, time * 0.05, 3.0)) * 0.35;
  return (tints[0] * (0.2 + 2.2 * bank * bank) + tints[2] * 0.05 * pow(bank, 4.0) * (1.0 + 3.0 * storm)) * (1.0 - 0.7 * dark);
}

// A spark's way: the line where a noise that never rests passes its middle, thin and bright, with a soft halo
float sparkAt(vec3 on, float number, float width) {
  float n = soft(on * 2.6 + vec3(number * 7.3, time * 0.35, 0.0)) + 0.3 * (soft(on * 9.0 + vec3(0.0, number * 3.1, time * 1.6)) - 0.5) + 0.12 * (soft(on * 27.0 - time * 2.3) - 0.5);
  float off = abs(n - 0.5);
  return width / (off + width) * smoothstep(0.16, 0.0, off);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, away = 1.0 - s.seen;
  // The pile: dark where one looks into it, light where one looks along it, brushed in broad strokes
  float brushed = soft(on * vec3(2.0, 2.0, 5.0) + number * 5.0), hair = mix(0.8, 0.55 + 0.9 * soft(on * 60.0), s.fine);
  vec3 cloth = mix(tints[2], tints[1] * 0.45, 0.3 + 0.3 * sin(number * 1.9));
  float along = pow(away, 1.7);
  vec3 colour = cloth * hair * (0.05 + 0.95 * along) * (s.key * (0.5 + 0.9 * brushed) + 0.3 * s.open_) * (1.0 - 0.9 * dark);
  colour += cloth * hair * 0.12 * s.open_ * (1.0 - 0.8 * dark) + cloth * cloth * 0.3 * s.key * (1.0 - dark);
  // The light of the arcs in the depth
  colour += (cloth * 0.6 + 0.05) * tints[1] * max(dot(s.n, s.inward) * 0.7 + 0.3, 0.0) * s.open_ * (0.25 + 0.5 * bass + 0.2 * storm + 0.3 * beat);

  // Sparks: each fold has a band of the song
  float play = bands[int(mod(number * 11.0 + floor(on.z * 1.5) * 5.0 + 640.0, 64.0))];
  float on_ = min(0.06 + 1.5 * play * play + 1.6 * s.wave + 1.1 * storm + 0.4 * dark, 1.7) * mix(1.0, 0.4, smoothstep(0.4, 1.6, thick));
  float spark = sparkAt(on, number, 0.006 + 0.004 * beat) * mix(0.25, 1.0, s.fine);
  vec3 hot = mix(tints[3], tints[1], 0.5 + 0.5 * sin(number * 2.3));
  colour += hot * spark * on_ * 1.5 + vec3(0.85, 0.9, 1.0) * pow(spark, 5.0) * on_ * 1.4;
  // Charged edges
  float edge = pow(away, 4.0) * s.open_ * clamp(0.45 / thick, 0.3, 1.0);
  colour += hot * edge * hair * (0.12 + 0.9 * s.wave + 0.5 * high + 1.5 * dark * (0.5 + 0.5 * beat) + 0.6 * quills);
  return colour;
}

// Arcs that reach from the goal outwards: their place is told by the way round the goal and the logarithm of the way off it, so they are the same in every size
vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd);
  vec3 near = eye + rd * ahead;
  float miss = length(near), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  vec3 across = normalize(cross(eye, vec3(0.1, 1.0, 0.05))), up = normalize(cross(across, eye));
  float round_ = atan(dot(near, up), dot(near, across)), far = log2(miss + 0.004);
  float power = 0.0, halo = 0.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i), beatOf = floor(time * 1.7 + k * 0.37), born = fract(time * 1.7 + k * 0.37);
    float angle = TURN * chance(k * 7.1 + beatOf * 3.7), bend = 0.9 * (soft(vec3(far * 1.3, k * 5.0 + beatOf, time * 1.1)) - 0.5) + 0.35 * (soft(vec3(far * 5.0, k * 9.0 + beatOf, time * 3.0)) - 0.5)
      + 0.14 * (soft(vec3(far * 17.0, k * 3.0, time * 6.0)) - 0.5);
    float off = abs(mod(round_ - angle - bend + 3.14159, TURN) - 3.14159) * miss;
    float lives = smoothstep(0.0, 0.12, born) * smoothstep(1.0, 0.35, born) * step(k, 0.5 + 4.0 * max(storm, 0.35 * high + 0.4 * mid));
    float reach = smoothstep(0.75, 0.3, miss);
    power += lives * reach * 0.0022 / (off + 0.0016);
    halo += lives * reach * 0.006 / (off + 0.03);
  }
  float strong = 0.35 + 0.8 * mid + 0.7 * storm;
  colour += (vec3(0.8, 0.88, 1.0) * min(power, 1.6) * 0.8 + tints[1] * (min(power, 2.0) * 0.7 + halo * 0.3)) * strong * mix(0.12, 1.0, free_);
  // The light of the goal, which is never reached
  colour += tints[1] * (0.0035 / (miss + 0.03) + 0.06 * exp(-miss * 4.0)) * (0.6 + 0.8 * beat) * mix(0.3, 1.0, free_);
  return colour;
}
`;

export function buildVoltvelvet(parts) {
  return buildFoldScene(parts, {
    worlds: WORLDS, hours: HOURS, numbers: ["storm", "dark", "quills"], glsl: VELVET,
    steer: ({over, beat, woken}) => ({storm: over[0], dark: over[1], quills: over[2] * (0.75 + 0.25 * beat) + 0.05 * beat * woken}),
  });
}
