// One dive without a cut through phantoms, for any song. The forms are no more than thin shells of light: one sees their edges and through them the next ones, and
// slices of light run over them that play the song. A phantom is there on one beat and nearly gone on the next. In the loudest stretches, in an order picked by
// chance: they grow solid and white, they tear into smoke, or slices of light stand in all of them. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the shells, their second colour
const HOURS = [
  [[0.004, 0.006, 0.018], [0.8, 0.95, 1], [0.35, 0.75, 1], [0.75, 0.35, 1]],
  [[0.003, 0.012, 0.010], [0.85, 1, 0.9], [0.3, 1, 0.65], [0.3, 0.6, 1]],
  [[0.014, 0.003, 0.012], [1, 0.8, 0.95], [1, 0.35, 0.65], [0.5, 0.45, 1]],
  [[0.012, 0.007, 0.003], [1, 0.92, 0.75], [1, 0.65, 0.3], [0.9, 0.25, 0.4]],
  [[0.008, 0.004, 0.020], [0.9, 0.85, 1], [0.65, 0.5, 1], [0.25, 0.9, 0.95]],
];

const SHELLS = `
// Only dug in, so that no form ever reaches the eye
float relief(vec3 on, float number) {
  float ripple = 0.5 + 0.5 * sin(on.y * 7.0 + on.x * 3.0 - time * 2.2 + number);
  return 0.018 * ripple + torn * 0.09 * soft(on * 6.0 - vec3(0.0, time * 1.2, number));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.2 + vec3(time * 0.04, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.25 + 3.8 * bank * bank) + (tints[2] * 0.05 + tints[3] * 0.05) * pow(bank, 3.0);
}

// The light of one shell where a look goes through it; seen: how squarely
vec3 shellAt(vec3 on, float number, float seen, float fine) {
  vec3 tone = mix(tints[2], tints[3], 0.5 + 0.5 * sin(number * 1.9));
  // Each phantom has its own turn: it stands on some beats and is a breath on others
  float there = 0.35 + 0.65 * smoothstep(0.35, 0.75, 0.5 + 0.5 * sin(number * 2.4 + time * 1.3)) + 0.8 * waveOn * exp(-pow((number - waveAt) * 0.9, 2.0)) + 0.5 * solid;
  float holes = mix(1.0, smoothstep(0.42, 0.60, soft(on * 5.0 - vec3(0.0, time * 0.9, number)) + 0.18 * (1.0 - seen)), torn);
  // Slices of light, one behind another, each with a band of the song
  float lane = on.y * 9.0 + on.x * 2.0 - time * 0.8 + number * 3.0, slice = floor(lane), play = bands[int(mod(slice * 7.0 + 640.0, 64.0))];
  float line = mix(0.12, smoothstep(0.10 + 0.05 * sliced, 0.0, abs(fract(lane) - 0.5)), fine) * (0.10 + 1.5 * play * play + 0.5 * sliced * (0.5 + 0.5 * beat));
  float edge = pow(1.0 - seen, 2.4);
  return holes * there * (tone * (0.95 * edge + 0.02) + mix(tone, vec3(1.0), 0.45) * (line * (0.4 + 0.6 * edge) + 0.35 * pow(1.0 - seen, 9.0)) + mix(tone, vec3(1.0), 0.7) * solid * 0.22 * (0.4 + 0.6 * seen));
}

vec3 matter(Spot s) {
  float reach = thick, e = length(s.p - eye) * 2.0 * lens / size.y, calm = mix(1.0, 0.55, smoothstep(0.6, 2.0, reach)), left = 1.0;
  vec3 colour = shellAt(own, level, s.seen, s.fine) * calm * mix(0.6, 1.0, s.fine);
  left = 1.0 - 0.75 * solid;
  // The look goes on through the shell to the ones behind it, up to four more
  float go = 0.02 * reach + 0.01, inside = -1.0, met = 0.0, t = length(s.p - eye);
  for (int i = 0; i < 70; i++) {
    float pixel = e * 1.5 + 1e-4, d = map(s.p + s.rd * go, pixel), side = d > 0.0 ? 1.0 : -1.0;
    if (side != inside && abs(d) < 0.02) {
      vec3 at = s.p + s.rd * go, on = own;
      float number = level, wide = thick, far = exp(-pow((t + go) * 0.5, 2.0));
      vec3 n = normalAt(at, max(0.005 * go, 6e-4), pixel);
      colour += shellAt(on, number, abs(dot(n, s.rd)), clamp(0.05 * wide / (e + go * 2.0 * lens / size.y) - 0.5, 0.0, 1.0)) * left * far * 0.8;
      left *= 0.72 * (1.0 - 0.7 * solid);
      inside = side;
      met += 1.0;
      if (met > 3.5) break;
    }
    go += clamp(abs(d) * 1.1, 0.004 + 0.004 * go, 0.4);
    if (t + go > 3.6) break;
  }
  colour += sky(s.rd) * left;
  return colour + tints[1] * max(dot(s.n, s.inward), 0.0) * pow(1.0 - s.seen, 2.0) * (0.10 + 0.3 * beat) * s.open_;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead);
  return colour + tints[1] * (0.0035 / (miss + 0.03) + 0.07 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat);
}
`;

export function buildGhostshells(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[18], hours: HOURS, numbers: ["solid", "torn", "sliced"], glsl: SHELLS,
    steer: ({over, beat}) => ({solid: over[0] * (0.35 + 0.65 * beat), torn: over[1], sliced: over[2]}),
  });
}
