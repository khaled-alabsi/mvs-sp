// One dive without a cut between discs that stand behind discs, for any song. Each is an old dark screen: rings of small lamps round its middle play the song, warm
// static crawls between them, and circles of light run outward like an echo that fades. In the loudest stretches, in an order picked by chance: the echoes swell the
// discs themselves, static storms over all of them, or they glow from inside. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the lamps, the echoes
const HOURS = [
  [[0.022, 0.008, 0.004], [1, 0.75, 0.45], [1, 0.42, 0.08], [0.2, 0.85, 0.8]],
  [[0.004, 0.012, 0.016], [0.7, 1, 0.9], [0.2, 0.9, 0.7], [1, 0.35, 0.15]],
  [[0.016, 0.004, 0.02], [1, 0.65, 0.8], [1, 0.25, 0.4], [0.45, 0.5, 1]],
  [[0.01, 0.012, 0.003], [1, 0.95, 0.6], [0.75, 0.95, 0.2], [0.8, 0.3, 1]],
  [[0.02, 0.006, 0.008], [1, 0.8, 0.55], [1, 0.55, 0.15], [0.3, 0.6, 1]],
];

const SCREENS = `
// How far a place is from the middle of its disc, 0 to 1
float poleAt(vec3 on) { return min(length(on.xy) / 2.4, 1.0); }
// The echoes that run from the pole over the ball and fade on their way
float echoAt(float away, float number, float sharp) {
  float run = cos(TURN * (away * 5.0 - time * 0.5 + number * 0.37));
  return pow(0.5 + 0.5 * run, sharp) * exp(-away * 2.2);
}

float relief(vec3 on, float number) {
  float away = poleAt(on), wave = 0.010 * cos(away * TURN * 24.0);
  wave += echoing * 0.13 * (echoAt(away, number, 2.0) - 0.2);
  if (storm > 0.01) wave += storm * 0.05 * (soft(on * 14.0 + vec3(0.0, time * 3.0, number)) - 0.5);
  return wave;
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.2 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  // Far static: small lamps in rings round the place one falls to, that flicker in drifting clouds
  float ring = atan(length(cross(rd, normalize(eye))), dot(rd, normalize(eye))) * 60.0, row = floor(ring), many = floor(6.2831853 * abs(188.0 - row)) + 1.0;
  vec3 side = normalize(cross(normalize(eye), vec3(0.1, 1.0, 0.05))), up_ = cross(side, normalize(eye));
  float lane = (atan(dot(rd, up_), dot(rd, side)) / TURN + 0.5) * many, tick = time * 14.0, key_ = floor(lane) + row * 331.0;
  float noise = mix(chance2(vec2(key_, floor(tick))), chance2(vec2(key_, floor(tick) + 1.0)), fract(tick));
  float dot_ = smoothstep(0.4, 0.15, length(vec2(fract(lane) - 0.5, fract(ring) - 0.5)));
  return tints[0] * (0.3 + 4.5 * bank * bank) + (tints[2] * 0.07 + tints[3] * 0.05) * pow(bank, 3.0)
    + mix(tints[2], tints[1], 0.4) * dot_ * pow(noise, 5.0) * smoothstep(0.35, 0.75, bank) * (0.35 + 0.8 * high + 0.8 * storm);
}

vec3 toneOf(float number) { return mix(tints[2], tints[3], 0.5 + 0.5 * sin(number * 2.1)); }

vec3 matter(Spot s) {
  vec3 on = own, tone = toneOf(level), other = toneOf(level + 1.5), r = reflect(s.rd, s.n);
  float number = level, reach = thick, rim = pow(1.0 - s.seen, 3.0), calm = mix(1.0, 0.4, smoothstep(0.5, 2.0, reach));
  float away = poleAt(on), rows = away * 48.0, row = floor(rows), many = floor(6.2831853 * (row + 0.5)) + 1.0;
  float lane = (atan(on.y, on.x) / TURN + 0.5) * many, lamp = floor(lane);
  // Each lamp has a chance of its own, that changes 14 times a second and flows over
  float tick = time * 14.0, turn_ = floor(tick), key_ = lamp + row * 191.0 + number * 37.0;
  float noise = mix(chance2(vec2(key_, turn_)), chance2(vec2(key_, turn_ + 1.0)), smoothstep(0.0, 1.0, fract(tick)));
  vec2 cell = vec2(fract(lane) - 0.5, fract(rows) - 0.5);
  float dot_ = mix(0.35, smoothstep(0.42, 0.24, max(abs(cell.x), abs(cell.y))), s.fine);
  float play = bands[int(mod(row * 1.0 + number * 11.0 + 640.0, 64.0))], filled = step(chance(row + number) * 0.4 + fract(lamp / many + 0.02 * time * (mod(row, 2.0) * 2.0 - 1.0)), 0.15 + 1.3 * play);
  float still = pow(noise, mix(9.0, 3.2, storm)) * (0.45 + 0.45 * storm) * mix(1.0, soft(on * 3.0 + vec3(time * 0.4, 0.0, number)) * 1.6, 1.0 - storm);
  float echo_ = echoAt(away, number, 14.0) * (0.5 + 0.9 * beat + 1.5 * echoing);

  vec3 colour = tints[0] * 1.5 * s.open_ + mix(tints[2], vec3(1.0), 0.4) * 0.05 * s.key;
  float quiet = mix(0.3, 1.0, s.fine);           // the smallest discs sink into the dark, or they all read as noise
  colour += dot_ * calm * quiet * 1.35 * (tone * filled * (0.10 + 1.6 * play * play) + mix(tone, vec3(1.0, 0.9, 0.75), 0.45) * still * 0.7 + other * (echo_ + 1.3 * s.wave) * 0.9);
  // The dark glass before the lamps
  float window_ = smoothstep(0.45, 0.6, r.y) * smoothstep(0.95, 0.8, r.y) * smoothstep(0.5, 0.35, abs(r.x + 0.2));
  colour += (sky(r) * 2.5 + mix(tints[1], vec3(1.0), 0.4) * window_ * 0.5) * (0.06 + rim) * s.open_;
  colour += vec3(1.0, 0.95, 0.9) * pow(max(dot(r, sun), 0.0), 180.0) * smoothstep(0.0, 0.2, s.key) * 1.1 * calm;
  colour += tone * pow(rim, 1.4) * (0.25 + 0.5 * beat + 0.8 * lit) * s.open_ * calm;
  colour += tints[1] * (0.05 + 0.5 * rim) * max(dot(s.n, s.inward), 0.0) * (0.25 + 0.5 * beat) * s.open_;
  if (lit > 0.01) colour += lit * tone * (0.10 + 0.5 * pow(s.seen, 2.0) * pow(soft(on * 2.6 + vec3(0.0, time * 0.5, number)), 2.0) * 1.6) * calm * quiet;
  // Not in the disc's own tone: that changes from one small disc to the next and would speckle the veins
  return veined(s, colour, mix(tints[2], tints[3], smoothstep(0.35, 0.65, soft(s.rd * 3.0 + vec3(time * 0.05, 0.0, 2.0)))) * 0.75 * calm, tints[1] * 0.5 * calm, 9.0);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0035 / (miss + 0.03) + 0.06 * exp(-miss * 4.0)) * (0.5 + 0.8 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildDubdiscs(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[17], hours: HOURS, numbers: ["echoing", "storm", "lit"], glsl: SCREENS,
    steer: ({over, beat, woken}) => ({echoing: over[0] * (0.7 + 0.3 * beat) + 0.1 * beat * woken, storm: over[1], lit: over[2] * (0.6 + 0.4 * beat)}),
  });
}
