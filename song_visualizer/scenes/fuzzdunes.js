// One dive without a cut through great folds of velvet powder that slide down each other without end, for any song. Every fold is made of fine grains in layers;
// the bass lets whole slopes break loose and run, and the strings of the guitars stand on them as glowing ridges. In the loudest stretches, in an order picked by
// chance: avalanches run over every fold, the ridges swing like strings, or lightning of colour goes through the layers. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the powder, the glow in the layers
const HOURS = [
  [[0.014, 0.004, 0.018], [1, 0.7, 0.55], [0.55, 0.06, 0.28], [1, 0.45, 0.12]],
  [[0.005, 0.008, 0.022], [0.8, 0.85, 1], [0.10, 0.16, 0.60], [0.95, 0.30, 0.65]],
  [[0.018, 0.007, 0.003], [1, 0.85, 0.55], [0.65, 0.20, 0.04], [0.25, 0.85, 0.75]],
  [[0.010, 0.003, 0.020], [1, 0.75, 0.95], [0.32, 0.06, 0.58], [1, 0.70, 0.20]],
  [[0.003, 0.014, 0.013], [0.85, 1, 0.85], [0.04, 0.40, 0.34], [1, 0.35, 0.25]],
];

const POWDER = `
// How the layers of a fold lie, bent by slow noise: whole numbers name a layer
float layerAt(vec3 on, float number) {
  float bent = soft(on * 1.8 + number * 3.0) * 1.6 + soft(on * 4.2 + vec3(0.0, time * 0.10, number)) * 0.5;
  return on.z * 5.5 + on.x * 2.2 + bent * 2.6;
}
// Slopes that run: 1 where the powder is on its way
float runAt(vec3 on, float number) {
  float front = soft(on * 1.7 + vec3(number, time * 0.35, 0.0)), lane = soft(vec3(on.xy * 7.0, on.z * 2.0 - time * 1.1));
  return smoothstep(0.62 - 0.30 * sliding - 0.08 * bass, 0.80 - 0.22 * sliding, front * 0.7 + lane * 0.3);
}

// Only dug in, so that no form ever reaches the eye
float relief(vec3 on, float number) {
  float layer = layerAt(on, number), in_ = fract(layer), play = bands[int(mod(floor(layer) * 5.0 + 640.0, 64.0))];
  float ridge = pow(in_, 3.0) * smoothstep(1.0, 0.93, in_), string = swinging * 0.35 * sin(on.x * 16.0 + time * 14.0 + floor(layer)) * ridge;
  return 0.050 * (1.0 - ridge * (0.55 + 0.45 * play) + string) + 0.030 * runAt(on, number) * soft(vec3(on.xy * 13.0, on.z * 8.0 - time * 2.4));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.0 + vec3(time * 0.04, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.2 * bank * bank) + (tints[2] * 0.10 + tints[3] * 0.04) * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.5, 2.0, reach));
  float layer = layerAt(on, number), in_ = fract(layer), name = chance(floor(layer) + number * 17.0), play = bands[int(mod(floor(layer) * 5.0 + 640.0, 64.0))], run = runAt(on, number);
  float grain = mix(0.55, chance2(floor(on.xy * 420.0) + floor(on.z * 420.0) * 3.0), s.fine), ridge = pow(in_, 3.0) * smoothstep(1.0, 0.95, in_);

  // Velvet: dark where one looks straight at it, light at its edges, with single grains that shine
  vec3 powder = mix(tints[2], tints[3] * 0.6, 0.55 * smoothstep(0.55, 0.95, name)) * (0.45 + 0.85 * grain);
  vec3 colour = powder * (0.85 * s.key + 0.12 * s.open_) + powder * pow(away, 1.6) * (0.9 + 0.6 * s.wave) * (0.35 + 0.65 * s.open_);
  colour += mix(tints[1], tints[3], 0.4) * pow(grain, 24.0) * s.fine * (0.25 + 1.6 * s.key) * (0.6 + 0.8 * high);
  // The glowing ridges, one string beside another
  colour += mix(tints[3], tints[1], 0.35 * play) * pow(ridge, 1.6) * (0.06 + 1.6 * play * play + 0.7 * s.wave + 0.35 * swinging * (0.5 + 0.5 * beat)) * calm * mix(0.4, 1.0, s.fine);
  // Powder that runs flies up as light dust
  colour += mix(powder, tints[1], 0.35) * run * (0.10 + 0.5 * pow(soft(vec3(on.xy * 13.0, on.z * 8.0 - time * 2.4)), 2.0)) * (0.5 + 0.7 * sliding + 0.4 * beat) * calm;
  // Colour that goes through layer after layer
  float through_ = exp(-pow((fract(layer * 0.06 - time * 0.45 + number * 0.2) - 0.5) * 9.0, 2.0));
  colour += firing * filmOf(layer * 0.05 + time * 0.1) * through_ * (0.25 + 0.75 * smoothstep(0.0, 0.8, in_)) * 0.55 * (0.6 + 0.4 * beat) * calm;
  return colour + tints[1] * (0.03 + 0.55 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0040 / (miss + 0.03) + 0.09 * exp(-miss * 3.8)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildFuzzdunes(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[14], hours: HOURS, numbers: ["sliding", "swinging", "firing"], glsl: POWDER,
    steer: ({over}) => ({sliding: over[0], swinging: over[1], firing: over[2]}),
  });
}
