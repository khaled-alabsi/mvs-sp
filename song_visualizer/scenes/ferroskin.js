// One dive without a cut through rings of black magnetic liquid, for any song. The liquid stands up in rows of spikes where the song is loud and lies smooth as oil
// where it is still; small sparks sit on the tips, and each kick runs as a shudder down to the smallest ring. In the loudest stretches, in an order picked by
// chance: all rings bristle at once, the liquid turns to copper, or lightning crawls from tip to tip. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the lamps that the liquid mirrors, the sparks
const HOURS = [
  [[0.012, 0.006, 0.020], [1, 0.75, 0.6], [0.75, 0.2, 0.9], [0.3, 0.8, 1]],
  [[0.018, 0.007, 0.003], [1, 0.85, 0.6], [1, 0.4, 0.08], [1, 0.25, 0.4]],
  [[0.003, 0.012, 0.018], [0.7, 0.95, 1], [0.05, 0.6, 0.7], [1, 0.6, 0.2]],
  [[0.018, 0.003, 0.007], [1, 0.7, 0.7], [0.95, 0.08, 0.25], [0.9, 0.7, 1]],
  [[0.006, 0.010, 0.006], [0.9, 1, 0.75], [0.3, 0.75, 0.3], [0.7, 0.4, 1]],
];

const LIQUID = `
const float ROUND = 46.0, ACROSS = 14.0;   // spikes along a ring and round its tube
// The spike at a place of a ring: how far from its tip (0 at the tip, 1 at its edge), its place along the ring, its place round the tube, its own chance
vec4 spikeAt(vec3 on) {
  vec2 p = vec2((atan(on.y, on.x) / TURN + 0.5) * ROUND, (atan(on.z, length(on.xy) - 1.3) / TURN + 0.5) * ACROSS);
  p.x += 0.5 * mod(floor(p.y), 2.0);
  vec2 cell = floor(p), in_ = fract(p) - 0.5;
  cell.x = mod(cell.x, ROUND);
  return vec4(min(length(in_ * vec2(1.0, 1.05)) * 2.0, 1.0), cell.x / ROUND, cell.y / ACROSS, chance2(cell + 3.0));
}
// How far the liquid stands up there, 0 to 1: the bands of the song lie twice round the ring, and the magnet wanders
float standAt(vec4 spike, float number) {
  float place = abs(fract(spike.y * 2.0 + number * 0.27) * 2.0 - 1.0), play = bands[int(min(floor(place * 63.0), 63.0))];
  float magnet = 0.5 + 0.5 * cos(TURN * (spike.y - time * 0.06 - number * 0.31)) , side = 0.55 + 0.45 * cos(TURN * (spike.z + number * 0.4 + 0.05 * time));
  return clamp((0.10 + 1.25 * play) * (0.35 + 0.65 * magnet) * side + 0.35 * waveOn * exp(-pow((number - waveAt) * 0.9, 2.0)) + 0.8 * bristling, 0.0, 1.0);
}

// Only dug in: the tips stand where the smooth ring was, the liquid between them sinks
float relief(vec3 on, float number) {
  vec4 spike = spikeAt(on);
  float up = standAt(spike, number), tip = pow(1.0 - spike.x, 1.7);
  return 0.085 * up * (1.0 - tip) + 0.006 * (1.0 - up) * soft(on * 4.0 + vec3(0.0, time * 0.4, number));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.0 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.4 * bank * bank) + (tints[2] * 0.08 + tints[3] * 0.04) * pow(bank, 3.0);
}
// What stands round the rings and is seen only in the liquid: long soft lamps in two colours
vec3 roomAt(vec3 r) {
  float one = smoothstep(0.25, 0.75, r.y) * smoothstep(0.75, 0.15, abs(r.x + 0.3 * r.z)), two = smoothstep(0.35, 0.9, -r.x) * smoothstep(0.6, 0.1, abs(r.y - 0.1)), bars = smoothstep(0.35, 0.65, fract(r.z * 2.5 + 0.05 * time));
  return sky(r) * 2.2 + tints[2] * one * (0.35 + 0.65 * bars) * 1.1 + mix(tints[3], vec3(1.0), 0.3) * two * 0.5 + vec3(1.0, 0.95, 0.9) * pow(max(dot(r, sun), 0.0), 40.0) * 1.5;
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.5, 2.0, reach));
  vec4 spike = spikeAt(on);
  float up = standAt(spike, number), tip = pow(max(1.0 - spike.x, 0.0), 3.0), valley = smoothstep(0.55, 1.0, spike.x) * up;
  vec3 metal = mix(vec3(0.55, 0.55, 0.62), vec3(1.0, 0.45, 0.20), copper);
  float mirror = mix(0.16 + 0.84 * pow(away, 3.5), 0.75, 0.75 * copper);

  vec3 colour = roomAt(r) * metal * mirror * (0.30 + 0.70 * s.open_) * (1.0 - 0.75 * valley) * mix(0.55, 1.0, s.fine);
  colour += filmOf(0.7 * s.seen + 0.2 * number + 0.15 * up) * pow(away, 2.5) * 0.35 * s.open_ * (1.0 - copper);
  colour += mix(vec3(0.010, 0.010, 0.014), vec3(0.16, 0.05, 0.02), copper) * (s.key + 0.4 * s.open_);
  // Sparks on the tips, and lightning that jumps along the rows
  float spark = pow(tip, 2.0) * up * up * (0.5 + 0.5 * step(0.55, spike.w));
  colour += mix(tints[3], vec3(1.0), 0.35) * spark * (0.5 + 1.0 * beat) * 1.6 * calm * s.fine;
  if (sparking > 0.01) {
    float tick = floor(time * 11.0 + spike.w * 3.0), row = floor(spike.z * ACROSS + 0.5), lit = step(0.62, chance2(vec2(row + tick * 7.0, floor(spike.y * 9.0) + number * 13.0)));
    float jag = abs(fract(atan(on.z, length(on.xy) - 1.3) / TURN * ACROSS + 0.35 * (soft(on * 22.0 + tick) - 0.5)) - 0.5);
    colour += sparking * mix(tints[3], vec3(1.0), 0.4) * lit * (1.6 * smoothstep(0.07, 0.0, jag) + 0.25 * smoothstep(0.4, 0.0, jag)) * calm;
  }
  colour += tints[1] * (0.03 + 0.6 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
  return colour + mix(tints[2], tints[3], 0.4) * s.wave * pow(away, 1.6) * 0.7 * calm;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildFerroskin(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[26], hours: HOURS, numbers: ["bristling", "copper", "sparking"], glsl: LIQUID,
    steer: ({over, beat}) => ({bristling: over[0] * (0.5 + 0.5 * beat), copper: over[1], sparking: over[2] * (0.6 + 0.4 * beat)}),
  });
}
