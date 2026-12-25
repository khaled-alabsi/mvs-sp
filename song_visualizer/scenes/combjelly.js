// One dive without a cut between living bodies of clear jelly in black water, for any song. Rows of small combs run from the heart of each body to its rim, and
// rainbows of light beat along them, each row with its own band of the song. Through a body one sees the ones behind it. In the loudest stretches, in an order
// picked by chance: static crackles over all of them, rings of pressure run through the deep, or the bodies go black and only their combs burn. At the end one
// small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the jelly, its heart
const HOURS = [
  [[0.001, 0.007, 0.018], [0.7, 0.95, 1], [0.10, 0.45, 0.80], [1, 0.30, 0.55]],
  [[0.008, 0.002, 0.018], [1, 0.8, 1], [0.50, 0.16, 0.80], [0.20, 0.95, 0.80]],
  [[0.001, 0.012, 0.011], [0.85, 1, 0.9], [0.05, 0.60, 0.48], [1, 0.60, 0.15]],
  [[0.014, 0.003, 0.007], [1, 0.85, 0.7], [0.75, 0.14, 0.28], [0.30, 0.55, 1]],
  [[0.003, 0.004, 0.020], [0.85, 0.9, 1], [0.18, 0.24, 0.90], [1, 0.80, 0.25]],
];

const JELLY = `
const float ROWS = 16.0;

// Only dug in, so that no form ever reaches the eye: a groove under each row of combs, and the slow breath of the body
float relief(vec3 on, float number) {
  float wide = length(on.xy), row = fract(atan(on.y, on.x) / TURN * ROWS + 0.5) - 0.5, side = row * TURN * max(wide, 0.2) / ROWS;
  float breath = 0.5 + 0.5 * sin(wide * 3.0 - time * 1.6 + number * 1.7);
  return 0.020 * breath + 0.022 * exp(-pow(side / 0.09, 2.0)) * smoothstep(0.35, 0.8, wide) + 0.020 * pressed * (0.5 + 0.5 * sin(wide * 9.0 - time * 9.0));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.0 + vec3(time * 0.04, 2.0, 0.0)) * 0.4;
  float shaft = pow(soft(vec3(rd.xy * 5.0 / (abs(rd.z) + 0.4), time * 0.10)), 3.0);
  return tints[0] * (0.3 + 4.0 * bank * bank) + (tints[2] * 0.07 + tints[3] * 0.02) * pow(bank, 3.0) + tints[2] * 0.05 * shaft;
}

// Threads of static, that stand for a moment and jump elsewhere
float staticAt(vec3 on, float number) {
  float beat_ = floor(time * 15.0), thread = abs(soft(on * 5.0 + beat_ * 3.7 + number) + 0.5 * soft(on * 13.0 - beat_ * 5.1) - 0.75);
  return smoothstep(0.045, 0.0, thread) * step(0.45, chance(beat_ + number * 7.0));
}

// The light of one body where a look goes through it; seen: how squarely
vec3 bodyAt(vec3 on, float number, float seen, float fine, float wave) {
  float wide = length(on.xy), round_ = atan(on.y, on.x) / TURN, lane = round_ * ROWS + 0.5, row = mod(floor(lane) + ROWS, ROWS), side = (fract(lane) - 0.5) * TURN * max(wide, 0.2) / ROWS;
  float edge = pow(1.0 - seen, 2.2), alive = 1.0 - 0.85 * dark_;
  vec3 tone = mix(tints[2], tints[2].zxy, 0.18 * sin(number * 1.9));
  // Clear jelly: nearly nothing where one looks straight at it, light at its rim, fine canals in it
  float canal = smoothstep(0.05, 0.0, abs(soft(vec3(on.xy * 5.5, on.z * 3.0 + number * 5.0)) - 0.5)) * fine;
  vec3 light = tone * (0.05 + 1.0 * edge + 0.16 * canal) * alive;
  light += mix(tone, vec3(1.0), 0.5) * 0.45 * pow(1.0 - seen, 7.0) * mix(alive, 1.0, 0.3);
  // The heart: four folded leaves that swell with the kick
  float leaf = 0.34 + 0.30 * abs(cos(round_ * TURN * 2.0 + number)) + 0.05 * beat;
  light += tints[3] * exp(-pow((wide - leaf) * 9.0, 2.0)) * (0.35 + 0.9 * beat + 0.9 * wave) * alive + tints[3] * 0.18 * exp(-wide * wide * 5.0) * (0.4 + 0.9 * bass);
  // The combs: teeth across the row, the light runs over them from the heart to the rim
  float play = bands[int(mod(row * 11.0 + number * 5.0 + 640.0, 64.0))], run = 0.5 + 0.5 * sin(TURN * (wide * 1.3 - time * 0.75 + chance(row + number * 16.0)));
  float tooth = mix(0.5, smoothstep(0.15, 0.4, abs(fract(wide * 15.0) - 0.5)), fine), comb = smoothstep(0.075, 0.045, abs(side)) * smoothstep(0.55, 0.85, wide) * tooth;
  light += filmOf(wide * 0.55 - time * 0.22 + chance(row * 3.0 + number) * 0.3) * comb * (0.12 + pow(run, 5.0) * (0.35 + 2.3 * play * play) + 0.5 * dark_ * run + 0.5 * wave) * 1.25;
  // Rings of pressure
  light += mix(tone, tints[1], 0.6) * pressed * pow(0.5 + 0.5 * sin(wide * 9.0 - time * 9.0), 8.0) * (0.25 + 0.6 * beat);
  // Static
  return light + mix(tints[1], vec3(1.0), 0.5) * staticAt(on, number) * (0.05 * high + 1.1 * crackled) * mix(0.4, 1.0, fine);
}

vec3 matter(Spot s) {
  float reach = thick, e = length(s.p - eye) * 2.0 * lens / size.y, calm = mix(1.0, 0.5, smoothstep(0.6, 2.0, reach)), left = 0.78;
  vec3 colour = bodyAt(own, level, s.seen, s.fine, s.wave) * calm * mix(0.6, 1.0, s.fine);
  // The look goes on through the body to the ones behind it, up to four more walls
  float go = 0.02 * reach + 0.01, inside = -1.0, met = 0.0, t = length(s.p - eye);
  for (int i = 0; i < 70; i++) {
    float pixel = e * 1.5 + 1e-4, d = map(s.p + s.rd * go, pixel), side = d > 0.0 ? 1.0 : -1.0;
    if (side != inside && abs(d) < 0.02) {
      vec3 at = s.p + s.rd * go, on = own;
      float number = level, wide = thick, far = exp(-pow((t + go) * 0.5, 2.0));
      vec3 n = normalAt(at, max(0.005 * go, 6e-4), pixel);
      colour += bodyAt(on, number, abs(dot(n, s.rd)), clamp(0.05 * wide / (e + go * 2.0 * lens / size.y) - 0.5, 0.0, 1.0), waveOn * exp(-pow((number - waveAt) * 0.9, 2.0))) * left * far * 0.75;
      left *= 0.66;
      inside = side;
      met += 1.0;
      if (met > 3.5) break;
    }
    go += clamp(abs(d) * 1.1, 0.004 + 0.004 * go, 0.4);
    if (t + go > 3.6) break;
  }
  colour += sky(s.rd) * left;
  // A wet light on the skin
  return colour + tints[1] * pow(max(dot(reflect(s.rd, s.n), sun), 0.0), 40.0) * 0.5 * s.open_ + tints[1] * max(dot(s.n, s.inward), 0.0) * pow(1.0 - s.seen, 2.0) * (0.12 + 0.35 * beat) * s.open_;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead);
  return colour + tints[1] * (0.0035 / (miss + 0.03) + 0.07 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat);
}
`;

export function buildCombjelly(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[35], hours: HOURS, numbers: ["crackled", "pressed", "dark_"], glsl: JELLY,
    steer: ({over}) => ({crackled: over[0], pressed: over[1], dark_: over[2]}),
  });
}
