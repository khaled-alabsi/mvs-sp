// The world inside the soap bubble she breathes out: bubbles on bubbles without end. Colours run down each skin like oil, the tall windows of the hall stand bent in it,
// and in the heart of each something pale floats that glows at its own note.
import * as THREE from "three";
import {CIRCLES} from "./foldworld-circles.js";

// the depth, the light at the end, the light in the hearts, the second light
const HOURS = [
  [[0.004, 0.008, 0.022], [0.86, 0.94, 1.0], [0.30, 0.55, 1.20], [1.10, 0.52, 0.80]],
  [[0.016, 0.004, 0.014], [1.0, 0.86, 0.90], [1.25, 0.42, 0.62], [0.35, 0.80, 1.10]],
  [[0.012, 0.008, 0.004], [1.0, 0.95, 0.80], [1.30, 0.80, 0.36], [0.60, 0.42, 1.20]],
];

const BUBBLES = `
// The skin trembles: long slow waves, and short ones as loud as the song
float relief(vec3 on, float number) {
  float slow = soft(on * 2.2 + vec3(number, time * 0.35, 0.0)), quick = soft(on * 7.0 - vec3(0.0, number * 2.0, time * 1.1));
  return 0.012 + 0.020 * slow + 0.010 * quick * (0.3 + beat);
}

// The colours of a soap skin, thin to thick: straw, rose, violet, blue, sea green, each pale as in life
vec3 soapOf(float thick_) {
  vec3 waves = 0.5 + 0.5 * cos(TURN * (thick_ * vec3(0.90, 1.02, 1.18) + vec3(0.02, 0.24, 0.52)));
  return mix(vec3(dot(waves, vec3(0.33))), waves, 0.72) * 0.95 + 0.05;
}

// Two tall windows with crossbars, as a bubble throws them back
float windowsAt(vec3 r) {
  vec2 p = vec2(atan(r.x, r.z + 1e-5) * 1.7, r.y * 1.5), first = p - vec2(-1.15, 0.28), second = p - vec2(-0.35, 0.28);
  vec2 off = abs(first.x) < abs(second.x) ? first : second;
  float pane = smoothstep(0.30, 0.25, abs(off.x)) * smoothstep(0.62, 0.55, abs(off.y)), bars = smoothstep(0.012, 0.030, abs(off.x)) * smoothstep(0.012, 0.030, abs(fract(off.y * 2.4 + 0.5) - 0.5));
  return pane * bars;
}

vec3 airOf(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.1 + vec3(2.0, time * 0.05, 0.0)) * 0.4;
  float veil = pow(1.0 - abs(2.0 * soft(rd * 2.6 + vec3(0.0, time * 0.06, 5.0)) - 1.0), 12.0);
  return tints[0] * (0.7 + 6.0 * bank * bank) + tints[2] * 0.07 * veil * (0.4 + beat);
}
vec3 sky(vec3 rd) { return airOf(rd); }

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, away = 1.0 - s.seen, name = chance2(vec2(number * 3.7, 11.0)), note = bands[int(floor(fract(name * 7.0) * 63.0))];
  // The colours of the skin: thick below, thin above, stirred as it turns
  float stir = soft(on * 1.9 + vec3(time * 0.10, number * 2.0, time * 0.07)), fine = soft(on * 5.0 + stir * 3.0 - vec3(0.0, time * 0.16, 0.0));
  float thick_ = 1.1 * stir + 0.35 * fine - 0.45 * dot(normalize(on), turn[1]) + 0.25 * number + 0.5 * away;
  vec3 film = soapOf(thick_ * 1.25), colour = airOf(refract(s.rd, s.n, 0.94)) * 0.9;
  colour += film * (0.035 + 0.16 * away + 0.85 * pow(away, 3.2)) * mix(vec3(1.0), tints[1], 0.5) * (0.45 + 0.55 * s.open_) * (0.75 + 0.35 * beat);

  // What floats in its heart, seen through the skin: a pale body of folds that opens with its note. \`deep\`: where the look passes the middle of the bubble
  vec3 deep = on - s.rd * dot(on, s.rd);
  float far = length(deep), size_ = 0.34 + 0.26 * min(note, 1.0) + 0.05 * sin(time * 0.8 + number * 2.0), stirred = soft(deep * 3.0 + vec3(number * 3.0, time * 0.13, 1.0));
  float petals = soft(vec3(deep * 5.5 + stirred * 2.4 + number)), veins = pow(1.0 - abs(2.0 * petals - 1.0), 6.0), heart = smoothstep(size_ * (1.0 + 0.5 * stirred), size_ * 0.25, far);
  vec3 warm = mix(tints[2], tints[3], step(0.62, fract(name * 13.0)));
  colour += (warm * (0.10 + 0.55 * veins) + mix(warm, tints[1], 0.6) * veins * exp(-far * 7.0) * 1.4) * heart * (0.45 + 1.6 * note + 0.3 * beat);
  colour += warm * exp(-far * 3.4) * (0.05 + 0.30 * note);

  // The windows, once upright on the near side of the skin and once upside down on the far one, and the point of the sun
  colour += tints[1] * (0.75 * windowsAt(r) + 0.32 * windowsAt(vec3(-r.x, -r.y, r.z)) * s.seen) * (0.6 + 0.5 * beat);
  colour += tints[1] * (1.6 * pow(max(dot(r, sun), 0.0), 220.0) + 0.12 * pow(max(dot(r, sun), 0.0), 12.0));

  vec3 far_ = film * 0.10 + warm * (0.03 + 0.20 * note) + tints[0];
  colour = mix(far_, colour, smoothstep(0.0, 0.5, s.fine));
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0030 / (miss + 0.03) + 0.07 * exp(-miss * 4.0)) * (0.4 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

// `circle`: a circle of kit/foldworld-circles.js; the eye looks up and to the side of the goal, past the bubble before it
export function readBubbleWorld(renderer, circle = "b4") {
  const {x: width, y: height} = renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const worlds = CIRCLES[circle].map((world, place) => ({...world, sideways: (isTall ? 0.10 : 0.24) + 0.03 * (place % 3), lift: 0.18 - 0.03 * (place % 2), lens: isTall ? 0.60 : 0.50}));

  return {worlds, hours: HOURS, pace: 2.2, hasWholeBodies: true, hasNoPlate: true, numbers: [], glsl: BUBBLES, steer: () => ({})};
}
