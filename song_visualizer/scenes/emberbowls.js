// One dive without a cut through burning bowls inside burning bowls, for any song. They are black coal with a net of glowing cracks that plays the song, embers crawl
// over them, and coloured smoke like perfume drifts behind; each kick blows into the embers down to the smallest bowl. In the loudest stretches, in an order picked
// by chance: the coal bursts wide open, flames lick over every rim, or the fire turns blue and violet. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the smoke, the second smoke
const HOURS = [
  [[0.020, 0.006, 0.003], [1, 0.7, 0.35], [0.55, 0.12, 0.35], [0.1, 0.35, 0.5]],
  [[0.014, 0.004, 0.018], [1, 0.6, 0.5], [0.25, 0.15, 0.7], [0.7, 0.25, 0.1]],
  [[0.004, 0.012, 0.014], [1, 0.8, 0.5], [0.05, 0.45, 0.4], [0.65, 0.15, 0.3]],
  [[0.016, 0.010, 0.002], [1, 0.75, 0.3], [0.5, 0.35, 0.05], [0.45, 0.1, 0.4]],
  [[0.018, 0.003, 0.010], [1, 0.65, 0.45], [0.65, 0.08, 0.2], [0.2, 0.2, 0.6]],
];

const COAL = `
// The cracks in the coal, 1 in the middle of one; wide: how far they stand open
float crackAt(vec3 on, float number, float wide) {
  vec3 p = on * 5.0 + number * 3.7;
  p += 0.5 * vec3(soft(p * 1.3), soft(p * 1.3 + 9.0), soft(p * 1.3 + 21.0));
  float one = abs(soft(p) - 0.5), two = abs(soft(p * 2.1 + 5.0) - 0.5);
  return max(smoothstep(0.05 + 0.10 * wide, 0.0, one), 0.75 * smoothstep(0.045 + 0.07 * wide, 0.0, two));
}

// Only dug in, so that no form ever reaches the eye
float relief(vec3 on, float number) {
  return 0.045 * (1.0 + 0.8 * bursting) * crackAt(on, number, bursting) + 0.022 * soft(on * 9.0 + number * 2.0);
}

// Smoke that drifts and folds, two colours in it
vec3 sky(vec3 rd) {
  vec3 p = rd * 1.8 + vec3(0.0, -time * 0.05, time * 0.02);
  p += 0.9 * vec3(soft(p * 1.4 + time * 0.03), soft(p * 1.4 + 7.0), soft(p * 1.4 + 13.0));
  float one = soft(p * 1.5), two = soft(p * 2.6 + 4.0), veil = pow(1.0 - abs(2.0 * soft(p * 2.2 + 11.0) - 1.0), 5.0);
  return tints[0] * (0.3 + 3.5 * one * one) + tints[2] * 0.15 * pow(one, 2.5) + tints[3] * 0.13 * pow(two, 3.0) + mix(tints[2], tints[1], 0.35) * veil * one * 0.10 * (0.7 + 0.8 * mid);
}

// The colour of a heat from 0 to 2: dark red, orange, nearly white; in the blue event violet to ice blue
vec3 fireOf(float heat) {
  vec3 warm = vec3(1.0, 0.16, 0.02) * smoothstep(0.0, 0.5, heat) + vec3(0.6, 0.45, 0.05) * smoothstep(0.4, 1.1, heat) + vec3(0.2, 0.4, 0.5) * smoothstep(1.0, 2.0, heat);
  vec3 cold = vec3(0.25, 0.06, 1.0) * smoothstep(0.0, 0.5, heat) + vec3(0.0, 0.5, 0.35) * smoothstep(0.4, 1.1, heat) + vec3(0.6, 0.4, 0.1) * smoothstep(1.0, 2.0, heat);
  return mix(warm, cold, blue);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.4, smoothstep(0.5, 2.0, reach));
  float crack = crackAt(on, number, bursting), place = soft(on * 2.2 + number * 5.0), grain = soft(on * 30.0 + number), ash = smoothstep(0.55, 0.8, soft(on * 3.4 + 8.0 + number));
  float play = bands[int(min(floor(place * 63.0), 63.0))];
  // Heat runs through the cracks in slow waves
  float glowing = 0.55 + 0.45 * sin(place * 24.0 - time * 1.6 + number), heat = crack * (0.35 + 0.35 * glowing + 1.7 * play * play + 0.7 * s.wave + 0.25 * bursting);

  vec3 coal = mix(vec3(0.030, 0.026, 0.028), vec3(0.30, 0.27, 0.26), 0.55 * ash) * (0.4 + 0.9 * grain);
  vec3 colour = coal * (0.9 * s.key + 0.16 * s.open_) + mix(tints[2], tints[3], place) * 0.10 * pow(away, 2.0) * s.open_;
  colour += fireOf(heat) * heat * (1.15 - 0.45 * bursting) * calm * mix(0.3, 1.0, s.fine);
  // Where the bowls are smaller than a point of the picture, their cracks would melt into dull grain: there the heat runs in veins of its own over dark coal
  float dust = 1.0 - s.fine, vein = crackAt(s.rd * 1.9 + vec3(0.0, -time * 0.012, 0.0), 2.0, 0.35 + bursting), throb = 0.5 + 0.5 * sin(soft(s.rd * 5.0) * 22.0 - time * 1.6);
  colour *= 1.0 - 0.62 * dust;
  colour += dust * calm * fireOf(vein * (0.35 + 0.6 * throb + 0.6 * s.wave)) * vein * (0.35 + 0.65 * throb + 0.5 * beat) * (0.45 + 0.55 * s.open_);
  // Warm light on the coal round the cracks, and embers that crawl over it
  colour += fireOf(0.45) * (0.012 + 0.05 * play + 0.07 * s.wave) * (1.0 - crack) * s.open_ * calm * (1.0 - 0.6 * dust);
  float ember = pow(soft(on * 34.0 + vec3(0.0, time * 0.8, number * 3.0)), 9.0) * smoothstep(0.45, 0.7, soft(on * 4.0 - vec3(0.0, time * 0.3, 0.0)));
  colour += fireOf(1.2) * ember * 5.0 * s.fine * calm * (0.6 + 0.8 * beat);
  // Flames that lick over the rims
  float tongue = soft(vec3(on.xy * 5.0, on.z * 5.0 - time * 1.6)) * 0.6 + soft(vec3(on.xy * 11.0, on.z * 11.0 - time * 3.0 + number)) * 0.4;
  float flame = smoothstep(0.30, 0.75, tongue + 0.45 * pow(away, 1.5) - 0.22) * pow(away, 1.2) * (0.06 + 0.12 * beat + 0.75 * burning_);
  colour += fireOf(0.3 + 1.4 * flame) * flame * 1.7 * calm * (0.4 + 0.6 * s.open_);
  colour += tints[1] * (0.05 + 0.6 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.35 + 0.6 * beat) * s.open_;
  return colour + tints[1] * pow(max(dot(r, sun), 0.0), 20.0) * 0.10 * smoothstep(0.0, 0.2, s.key) * calm;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[1], fireOf(1.0), 0.4) * (0.005 / (miss + 0.03) + 0.12 * exp(-miss * 3.5)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildEmberbowls(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[31], hours: HOURS, numbers: ["bursting", "burning_", "blue"], glsl: COAL,
    steer: ({over, beat}) => ({bursting: over[0] * (0.6 + 0.4 * beat), burning_: over[1] * (0.7 + 0.3 * beat), blue: over[2]}),
  });
}
