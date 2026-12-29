// The world inside the mirror ball that hangs over the giant record: balls of mirrors on balls of mirrors, without end, in the light of the same living room. Each small
// mirror stands a little askew and catches another piece of the room; one in five is a lamp that glows at its own note.
import * as THREE from "three";
import {CIRCLES} from "./foldworld-circles.js";

// the depth, the light at the end, the lamp's light, the window's light
const HOURS = [
  [[0.016, 0.006, 0.010], [1.0, 0.85, 0.6], [1.45, 0.62, 0.16], [0.24, 0.42, 1.10]],
  [[0.016, 0.003, 0.012], [1.0, 0.75, 0.7], [1.50, 0.30, 0.50], [0.90, 0.72, 0.25]],
  [[0.004, 0.012, 0.012], [0.9, 1.0, 0.7], [0.18, 1.10, 0.60], [1.30, 0.70, 0.18]],
];

const MIRRORS = `
const float MANY = 6.0;            // so many mirrors from the middle of a side of a ball to its edge

vec3 flatAt(vec3 v, vec3 by) {
  vec3 a = abs(by), p = a.x > a.y && a.x > a.z ? vec3(v.yz / v.x, sign(by.x)) : a.y > a.z ? vec3(v.zx / v.y, 2.0 * sign(by.y)) : vec3(v.xy / v.z, 3.0 * sign(by.z));
  return vec3(atan(p.xy) / 0.7853982 * MANY, p.z);
}

float relief(vec3 on, float number) {
  vec2 in_ = abs(fract(flatAt(on, on).xy) - 0.5);
  return 0.020 * smoothstep(0.40, 0.48, max(in_.x, in_.y));
}

// The room as a mirror sees it: the round orange lamp on one side, the night window with its city lights on the other, and the soft light the balls throw at each other
vec3 roomAt(vec3 rd) {
  float lampOn = smoothstep(0.86, 0.97, dot(rd, normalize(vec3(-0.75, 0.35, 0.55)))), beside = pow(max(dot(rd, normalize(vec3(-0.75, 0.35, 0.55))), 0.0), 3.0);
  float window = smoothstep(0.25, 0.55, dot(rd, normalize(vec3(0.8, 0.1, 0.4)))), city = step(0.80, chance2(floor(vec2(atan(rd.x, rd.z), rd.y) * 26.0)));
  float bank = soft(rd * 2.3 + time * 0.04);
  return tints[0] * (0.6 + 2.4 * bank) + tints[2] * (1.7 * lampOn + 0.30 * beside) + tints[3] * window * (0.10 + 0.75 * city * smoothstep(0.25, -0.25, rd.y));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.3 + vec3(2.0, time * 0.04, 0.0)) * 0.4;
  // the spots of light that wander through the air of the room
  vec2 p = vec2(atan(rd.x, rd.z) * 5.0 + time * 0.22, rd.y * 7.0), cell = floor(p), in_ = abs(fract(p) - 0.5);
  float name = chance2(cell), spot = smoothstep(0.24, 0.12, max(in_.x, in_.y)) * step(0.70, name);
  return tints[0] * (0.5 + 3.4 * bank * bank) + mix(tints[2], tints[3], step(0.86, name)) * spot * (0.04 + 0.22 * bands[int(floor(name * 63.0))] + 0.10 * beat);
}

vec3 matter(Spot s) {
  vec3 on = own, at = flatAt(on, on);
  float number = level, away = 1.0 - s.seen;
  vec2 cell = floor(at.xy), in_ = abs(fract(at.xy) - 0.5);
  float name = chance2(cell + at.z * 17.0 + number * 5.3), glass = smoothstep(0.44, 0.40, max(in_.x, in_.y)), note = bands[int(floor(fract(name * 9.0) * 63.0))];
  vec3 askew = vec3(name, fract(name * 31.0), fract(name * 57.0)) - 0.5, r = reflect(s.rd, normalize(s.n + 0.34 * askew));
  vec3 mirror = roomAt(r) * (0.55 + 0.45 * s.open_) * (0.75 + 0.5 * fract(name * 13.0)) * mix(vec3(1.0), vec3(1.0, 0.93, 0.86), 0.5);
  mirror += tints[1] * pow(max(dot(r, sun), 0.0), 40.0) * (0.6 + 1.6 * beat) * smoothstep(0.0, 0.2, s.key + 0.1);
  // one in five is a lamp
  float lamp_ = step(0.80, fract(name * 5.0)), loud = min(0.06 + 1.7 * note * note + 0.9 * s.wave, 1.6);
  vec3 warm = mix(tints[2], tints[3], step(0.75, fract(name * 23.0)));
  mirror = mix(mirror, warm * loud * (0.55 + 0.45 * s.seen) + mirror * 0.35, lamp_);
  vec3 colour = mix(vec3(0.004), mirror, glass) + tints[1] * 0.10 * pow(away, 4.0);
  // far balls: only the light of all their mirrors together is left
  vec3 far_ = (tints[2] * 0.16 + tints[3] * 0.10) * (0.35 + 0.65 * s.open_) * (0.4 + 0.6 * s.seen + 0.8 * s.wave) + tints[0];
  colour = mix(far_, colour, smoothstep(0.10, 0.45, s.fine));
  colour = veined(s, colour, warm * 0.6, tints[1], 9.0);
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0030 / (miss + 0.03) + 0.06 * exp(-miss * 4.0)) * (0.4 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

// `circle`: a circle of kit/foldworld-circles.js; the eye looks up and to the side of the goal, into the ball before it
export function readMirrorWorld(renderer, circle = "30") {
  const {x: width, y: height} = renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const worlds = CIRCLES[circle].map((world, place) => ({...world, sideways: (isTall ? 0.10 : 0.24) + 0.03 * (place % 3), lift: 0.18 - 0.03 * (place % 2), lens: isTall ? 0.60 : 0.50}));

  return {worlds, hours: HOURS, pace: 6.5, hasWholeBodies: true, hasNoPlate: true, numbers: [], glsl: MIRRORS, steer: () => ({})};
}
