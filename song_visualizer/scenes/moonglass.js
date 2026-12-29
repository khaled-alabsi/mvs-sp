// One dive without a cut through a night of mirrors, for any song. Every body is black lacquer set all over with round old mirrors in silver frames, and in each mirror hangs
// a moon of its own: near or far, full or a thin blade, behind a cloud. Each moon burns to its own sound. A great mirror opens ahead, and one falls through its glass.
// In the loudest stretches, in an order picked by chance: a shadow crosses every moon and leaves a burning ring; all moons come so near that they fill their glass; or the
// glass turns to water and rings run over it. Far ahead hangs one more moon, which comes nearer through the whole song. At the end one small plate with the name.
import * as THREE from "three";
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildGatedDive} from "../kit/foldworld-gates.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the night, the moonlight, the light in the haze, the light of the strange moons
const HOURS = [
  [[0.003, 0.006, 0.018], [0.90, 0.95, 1.0], [0.22, 0.42, 1.0], [1.0, 0.66, 0.26]],
  [[0.002, 0.010, 0.013], [0.86, 1.0, 0.98], [0.08, 0.72, 0.78], [1.0, 0.46, 0.70]],
  [[0.009, 0.004, 0.017], [1.0, 0.93, 1.0], [0.55, 0.30, 1.0], [0.30, 1.0, 0.82]],
  [[0.010, 0.006, 0.003], [1.0, 0.95, 0.82], [0.95, 0.55, 0.18], [0.30, 0.62, 1.0]],
  [[0.003, 0.010, 0.007], [0.93, 1.0, 0.90], [0.26, 0.85, 0.48], [0.86, 0.50, 1.0]],
];

const MIRRORS = `
const float MANY = 2.7;            // so many large mirrors on the length of one
const float SMALLER = 2.8;         // the mirrors in the gaps are so much smaller
const float GLASS = 0.82;          // where the glass ends and the frame begins

struct Mirror { vec3 off; float far, name, tall; };      // \`tall\`: how high its frame stands, 1 for a large one

// Balls that stand in the room like the atoms of a crystal: where the skin of a body, itself a ball round \`heart\` with the radius \`reach_\`, cuts one, it leaves a true circle,
// large or small, with no seam. \`far\` is 1 on that circle. A ball that is hardly touched leaves no mirror
Mirror cutBall(vec3 p, vec3 at, float radius, float name, vec3 heart, float reach_) {
  float aside = (length(at - heart) - reach_) / radius, left_ = 1.0 - aside * aside;
  if (left_ < 0.42) return Mirror(vec3(0.0), 9.0, name, 1.0);
  vec3 out_ = normalize(at - heart), off = (p - at) / radius;
  off = (off - out_ * dot(off, out_)) / sqrt(left_);
  return Mirror(off, length(off), name, 1.0);
}
Mirror nearest(vec3 p, float seed, vec3 heart, float reach_) {
  vec3 one = floor(p) + 0.5, two = floor(p + 0.5);
  float nameOne = chance2(one.xy + one.z * 17.0 + seed), nameTwo = chance2(two.yz + two.x * 23.0 + seed + 61.0);
  Mirror first_ = cutBall(p, one, 0.33 + 0.10 * nameOne, nameOne, heart, reach_), second_ = cutBall(p, two, 0.33 + 0.10 * nameTwo, nameTwo, heart, reach_);
  if (first_.far < second_.far) return first_;
  return second_;
}
const mat3 ASKEW = mat3(0.80, 0.36, -0.48, -0.60, 0.48, -0.64, 0.0, 0.80, 0.60);
// All bodies here are balls: what stands on their skin is reckoned on the smooth ball, or the depth of the frame would bend the frame's own edge
Mirror mirrorAt(vec3 on, float number) {
  vec3 heart = vec3(number * 3.0), p = ASKEW * normalize(on) * MANY + heart;
  Mirror large = nearest(p, 0.0, heart, MANY);
  if (large.far < 1.12) return large;
  vec3 heartOf = heart * SMALLER + 0.37, q = p * SMALLER + 0.37, one = floor(q) + 0.5, two = floor(q + 0.5);
  float nameOne = chance2(one.xy + one.z * 17.0 + 200.0), nameTwo = chance2(two.yz + two.x * 23.0 + 261.0);
  // Two neighbours stand 0.866 apart: with their frames they stay under that together
  Mirror small_ = cutBall(q, one, 0.24 + 0.11 * nameOne, nameOne, heartOf, MANY * SMALLER), other = cutBall(q, two, 0.24 + 0.11 * nameTwo, nameTwo, heartOf, MANY * SMALLER);
  vec3 middle = one;
  if (other.far < small_.far) { small_ = other; middle = two; }
  // A small one stands only where it touches no large one
  middle = heart + normalize(middle - heartOf) * MANY;
  if (small_.far > 1.12 || fract(small_.name * 13.7) < 0.33 || nearest(middle, 0.0, heart, MANY).far < 1.55) return Mirror(vec3(0.0), 9.0, 0.0, 1.0);
  small_.tall = 0.36;
  small_.name = fract(small_.name * 7.3 + 0.11);
  return small_;
}

// The frame stands highest, the glass a little below it, the lacquer between them deepest
float relief(vec3 on, float number) {
  Mirror m = mirrorAt(on, number);
  float frame = smoothstep(GLASS - 0.10, GLASS + 0.06, m.far) * smoothstep(1.12, 0.92, m.far), outside = smoothstep(0.92, 1.12, m.far);
  return 0.030 - m.tall * (0.030 * frame + 0.009 * (1.0 - outside)) * (1.0 - 0.3 * frame) + 0.0016 * flood * (1.0 - outside) * (0.5 + 0.5 * sin(m.far * 34.0 - time * 7.0));
}

vec3 mistOf(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.3 + vec3(3.0, time * 0.04, 0.0)) * 0.4;
  return tints[0] * (0.4 + 2.6 * bank * bank) + tints[2] * 0.07 * pow(bank, 3.0);
}
// What polished things throw back: a sky with one broad light and a bright rim of the land
vec3 nightOf(vec3 r) {
  float high_ = r.z * 0.5 + 0.5, rim = exp(-pow(r.z * 5.0, 2.0));
  return tints[0] * 1.6 + mix(tints[2], tints[1], 0.45) * (0.07 * high_ + 0.30 * rim * (0.4 + 0.6 * soft(r * 5.0))) + tints[1] * 0.55 * pow(max(dot(r, sun), 0.0), 14.0);
}
float lightOf(float name) { float note = bands[int(floor(fract(name * 5.7) * 63.0))]; return 0.14 + 1.30 * note * note + 0.16 * beat; }

// A moon seen as a ball: \`at\` from -1 to 1 over its face, its seas and craters, and the edge of its night
vec3 moonFace(vec3 at, float far, float name, vec3 colour) {
  float deep_ = sqrt(max(0.0, 1.0 - far * far));
  vec3 skin = at * 1.25 + name * 40.0;
  float seas = smoothstep(0.42, 0.66, soft(skin * 1.7) * 0.65 + soft(skin * 4.1) * 0.35), rough = soft(skin * 9.0), pits = smoothstep(0.62, 0.78, soft(skin * 6.0)) - 0.7 * smoothstep(0.66, 0.84, soft(skin * 6.0 + 0.10));
  vec3 way = normalize(vec3(chance(name * 91.0) - 0.5, chance(name * 57.0) - 0.5, chance(name * 33.0) - 0.5) + 1e-3);
  float phase = mix(-0.45, 1.10, fract(name * 13.0)), day = smoothstep(-0.10, 0.22, dot(at, way) + deep_ * phase + 0.05 * (rough - 0.5));
  day = max(day, max(near_, 0.9 * eclipse));
  return colour * (0.96 - 0.52 * seas + 0.20 * (rough - 0.5) + 0.30 * pits) * (0.45 + 0.55 * deep_) * day + colour * 0.018;
}
// What one sees in a glass; \`off\`: from its middle, in its own radius. The moon wanders slowly through it
vec3 glassOf(vec3 off, float name, float light) {
  float kindOf = fract(name * 29.0), own_ = fract(name * 47.0), wide = mix(0.26, 0.74, own_ * own_);
  vec3 to = vec3(chance(name * 11.0), chance(name * 23.0), chance(name * 37.0)) - 0.5, slow = vec3(sin(time * 0.13 + name * 50.0), cos(time * 0.11 + name * 70.0), sin(time * 0.09 + name * 90.0));
  wide = mix(wide, 0.98, near_);
  vec3 at = off - (to * 0.62 + slow * 0.16) * (1.0 - near_) * (1.0 - 0.6 * wide);
  if (flood > 0.01) at += off * 0.09 * flood * sin(length(off) * 34.0 - time * 7.0);
  vec3 colour = mix(tints[1], tints[3], step(0.80, kindOf));
  float far = length(at) / wide, edge = smoothstep(1.0, 0.93, far);
  float cloud = smoothstep(0.50, 0.80, soft(off * vec3(1.3, 1.3, 4.0) + vec3(time * 0.05, name * 30.0, 0.0)) * 0.7 + soft(off * vec3(3.1, 3.1, 9.0) + name * 9.0) * 0.3) * (1.0 - 0.8 * near_);
  vec3 seen_ = tints[0] * 0.8 + tints[2] * (0.012 + 0.06 * light) + colour * light * (0.30 * exp(-max(far - 1.0, 0.0) * 3.2 * wide / 0.4));
  vec3 face = moonFace(at / wide, min(far, 1.0), name, colour) * (0.22 + 1.05 * light);
  // The shadow leaves a dark disc, dull copper at its edge, with a ring of fire that beats
  float ring = exp(-pow((far - 1.0) * 13.0, 2.0)) + 0.35 * exp(-abs(far - 1.0) * 5.0);
  face = mix(face, colour * vec3(0.20, 0.075, 0.035) * (0.05 + 0.9 * pow(min(far, 1.0), 7.0)), eclipse);
  seen_ = mix(seen_, face, edge) + colour * ring * eclipse * (0.35 + 1.25 * light);
  seen_ = mix(seen_, tints[2] * (0.03 + 0.22 * light) + tints[0], cloud * 0.72);
  // Old glass: its silver is gone in spots, most at the rim
  float blind = (1.0 - 0.9 * near_) * smoothstep(0.92, 1.12, soft(off * 9.0 + name * 60.0) + 0.30 * smoothstep(0.55, 0.85, length(off)));
  return mix(seen_, tints[0] * 0.8 + vec3(0.010, 0.009, 0.008), blind * 0.8);
}

// Behind all bodies stands a shaft whose wall is hung with mirrors, and at its end the one moon that comes nearer
vec3 sky(vec3 rd) {
  const float ROUND = 16.0;          // so many mirrors on one turn
  vec3 mist = mistOf(rd), ahead = normalize(-eye), right = normalize(turn[0] - ahead * dot(turn[0], ahead)), up = cross(ahead, right);
  vec3 to = vec3(dot(rd, right), dot(rd, up), dot(rd, ahead));
  float wide_ = max(length(to.xy), 1e-4), deep = to.z / wide_, round_ = atan(to.y, to.x) / TURN + 0.5, small = smoothstep(9.0, 3.0, deep), far_ = exp(-max(deep, 0.0) * 0.26);
  vec2 at = vec2(round_ * ROUND, (deep + time * 0.30) * ROUND / TURN * 1.12);
  float row = floor(at.y);
  at.x += 0.5 * mod(row, 2.0);
  vec2 cell = vec2(mod(floor(at.x), ROUND), row), off = fract(at) - 0.5;
  float name = chance2(cell + 9.0), radius = 0.36 + 0.10 * chance2(cell + 70.0), far = length(off) / radius, light = lightOf(name);
  vec3 r = reflect(to, normalize(vec3(-to.xy / wide_, 0.0) + 0.05 * (soft(vec3(at * 3.0, 1.0)) - 0.5)));
  vec3 wall = tints[0] * 0.9 + nightOf(r) * 0.10 * (0.5 + 0.8 * soft(vec3(at * 2.0, 4.0)));
  vec3 fire = mix(tints[1], tints[3], step(0.80, fract(name * 29.0)));
  wall += fire * light * 0.16 * exp(-max(far - 1.0, 0.0) * 5.0);
  float frame = smoothstep(GLASS - 0.03, GLASS + 0.02, far) * smoothstep(1.02, 0.98, far), bow = (far - 0.91) / 0.09;
  vec3 silver = nightOf(normalize(vec3(off / max(length(off), 1e-3) * bow, 0.6))) * vec3(0.95, 0.92, 0.86) * 1.3 + fire * light * 0.35 * smoothstep(0.3, -0.9, bow);
  if (far < 1.02) wall = mix(mix(glassOf(vec3(off / radius, 0.0), name, light) * 0.92 + nightOf(r) * 0.05, wall, smoothstep(0.98, 1.02, far)), silver, frame);
  // The moon at the end
  float size_ = 0.085 + 0.11 * time / 180.0, away_ = wide_ / max(to.z, 1e-3) / size_;
  vec3 end_ = mist + tints[2] * 0.14 * (0.5 + 0.8 * beat) * smoothstep(1.5, 8.0, deep) + tints[1] * 0.30 * exp(-max(away_ - 1.0, 0.0) * 1.5) * step(0.0, to.z);
  if (to.z > 0.0 && away_ < 1.05) end_ = mix(end_, moonFace(vec3(to.xy / max(to.z, 1e-3) / size_, 0.3), min(away_, 1.0), 0.452, tints[1]) * (0.75 + 0.35 * beat), smoothstep(1.05, 0.95, away_));
  return mix(end_, wall * 1.25 + mist * 0.3, small * mix(0.30, 1.0, far_));
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, away = 1.0 - s.seen;
  Mirror m = mirrorAt(on, number);
  float light = lightOf(m.name) + 0.35 * s.wave;
  vec3 fire = mix(tints[1], tints[3], step(0.80, fract(m.name * 29.0))), r = reflect(s.rd, s.n);
  float shine = max(dot(r, sun), 0.0), skin = 0.05 + 0.95 * pow(away, 4.0);

  // Black lacquer between the mirrors, with fine cracks; the light of each moon falls on it
  float crack = smoothstep(0.03, 0.0, abs(soft(on * 11.0 + number) - 0.5)) * smoothstep(0.4, 0.7, soft(on * 3.0));
  vec3 colour = tints[0] * 1.1 + vec3(0.012, 0.012, 0.015) * (0.3 + 1.6 * s.key) + nightOf(r) * (0.16 + skin) * (0.35 + 0.65 * s.open_) * (1.0 - 0.6 * crack) + tints[1] * pow(shine, 60.0) * s.key;
  colour += fire * light * 0.26 * exp(-max(m.far - 1.0, 0.0) * 7.0) * step(m.far, 8.0);
  if (m.far < 1.12) {
    float inside = smoothstep(GLASS + 0.02, GLASS - 0.02, m.far), frame = smoothstep(1.08, 1.02, m.far);
    // Old silver, dark in its hollows, warm where the moon beside it shines on it
    float worn = soft(on * 23.0 + 5.0) * 0.6 + soft(on * 61.0) * 0.4;
    vec3 silver = (nightOf(r) * 1.5 + tints[1] * (0.9 * pow(shine, 24.0) + 0.05)) * vec3(0.96, 0.93, 0.87) * (0.35 + 0.9 * worn) * (0.25 + 0.55 * s.key + 0.35 * s.open_);
    silver += fire * light * 0.55 * smoothstep(GLASS + 0.10, GLASS - 0.01, m.far);
    vec3 glass = glassOf(m.off, m.name, light) * (0.55 + 0.45 * s.seen) + nightOf(r) * skin * 0.8 + tints[1] * 1.1 * pow(shine, 120.0) * s.key;
    colour = mix(colour, mix(silver, glass, inside), frame);
  }
  vec3 far_ = tints[0] * 1.5 + mix(tints[2], fire, 0.5) * (0.03 + 0.16 * light) * (0.4 + 0.6 * s.open_);
  colour = mix(far_, colour, smoothstep(0.0, 0.7, s.fine));
  colour = veined(s, colour, tints[2] * 0.7, tints[1], 9.0);
  colour += tints[2] * (0.015 + 0.34 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
  colour *= 1.25;
  return colour / (1.0 + 0.22 * max(colour.r, max(colour.g, colour.b)));
}

// The great mirror one falls through: a heavy silver frame with 64 beads, each lit by its own sound. While it is small, light lies on its glass
vec3 mirrorAhead(vec3 colour, vec2 at) {
  vec2 off = (at - gate.xy) / gate.z;
  float far = length(off), point = 2.0 / size.y / gate.z;
  if (gate.w > 1.5) {
    float sheen = smoothstep(0.10, 0.0, abs(off.x + off.y * 0.7 - 0.35 + 0.25 * sin(time * 0.5))) + 0.6 * smoothstep(0.04, 0.0, abs(off.x + off.y * 0.7 - 0.10 + 0.25 * sin(time * 0.5)));
    return colour * (1.0 - 0.75 * smoothstep(0.86, 1.0, far)) + tints[1] * sheen * 0.10 * smoothstep(0.9, 0.15, gate.z);
  }
  float in_ = (far - 1.0) / 0.30, here = smoothstep(0.006, 0.014, gate.z), round_ = atan(off.x, off.y) / TURN + 0.5;
  vec3 beside = colour * (1.0 - 0.65 * exp(-max(in_ - 1.0, 0.0) * 1.6)) + tints[1] * 0.10 * exp(-max(in_ - 1.0, 0.0) * 1.3) * (0.4 + beat);
  if (in_ > 1.05) return mix(colour, beside, here);
  // Two round bars with a groove between them, in which the beads lie
  vec2 out_ = off / max(far, 1e-3);
  float bar = in_ < 0.24 ? (in_ - 0.12) / 0.12 : in_ > 0.72 ? (in_ - 0.86) / 0.14 : 0.0, isBar = max(step(in_, 0.24), step(0.72, in_));
  vec3 n = normalize(vec3(out_ * bar * 1.5, 1.0)), r = reflect(vec3(0.0, 0.0, -1.0), n);
  float worn = soft(vec3(out_ * 7.0, in_ * 3.0)) * 0.6 + soft(vec3(out_ * 31.0, in_ * 7.0)) * 0.4;
  vec3 silver = vec3(0.96, 0.93, 0.87) * (tints[0] * 2.0 + (nightOf(r.xzy) * 1.6 + mix(tints[2], tints[1], 0.6) * 0.75 * pow(max(dot(n, normalize(vec3(-0.5, 0.6, 0.62))), 0.0), 9.0)) * (0.35 + 0.9 * worn));
  float place = fract(round_ * 64.0), id = floor(round_ * 64.0), half_ = abs(id - 31.5) - 0.5, note = bands[int(clamp(half_ * 2.0, 0.0, 63.0))];
  vec2 bead = vec2((place - 0.5) * TURN / 64.0 * far, (in_ - 0.48) * 0.30) / 0.042;
  float ball = length(bead);
  vec3 fire = mix(tints[1], tints[3], step(0.80, fract(id * 0.381966)));
  vec3 groove = tints[0] * 0.8 + fire * (0.06 + 0.9 * note * note) * exp(-ball * 1.1);
  vec3 pearl = fire * (0.10 + 1.5 * note * note + 0.12 * beat) * (0.35 + 0.65 * sqrt(max(0.0, 1.0 - ball * ball))) + tints[1] * 0.5 * smoothstep(0.35, 0.0, length(bead - vec2(-0.3, 0.35)));
  groove = mix(groove, pearl, smoothstep(1.0 + 24.0 * point, 0.94, ball));
  vec3 rim = mix(groove, silver, isBar);
  rim += tints[1] * exp(-pow(in_ * 22.0, 2.0)) * (0.30 + 0.7 * beat);
  return mix(colour, mix(rim, beside, smoothstep(0.98, 1.05, in_)), here);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * (0.0016 / (miss + 0.03) + 0.04 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
  return gate.w > 0.5 ? mirrorAhead(colour, at) : colour;
}
`;

const GAZE_LIST = [[-0.24, 0.16], [-0.26, 0.13], [-0.23, 0.17], [-0.26, 0.15], [-0.24, 0.13]];

// The nights in the order one falls through them
const WORLD_LIST = ["b0", "2", "30", "b4", "21"];

// `parts.study` names one circle of kit/foldworld-circles.js to be seen alone, with no gate
export function buildMoonglass(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const lookAt = (circle) => ({
    worlds: CIRCLES[circle].map((world, place) => ({...world, sideways: GAZE_LIST[place][0] - (isTall ? 0 : 0.10), lift: GAZE_LIST[place][1] - (isTall ? 0.06 : 0), lens: isTall ? 0.62 : 0.47})),
    hours: HOURS, pace: 2, hasWholeBodies: true, hasWallBehind: true, numbers: ["eclipse", "near_", "flood"], glsl: MIRRORS,
    steer: ({over}) => ({eclipse: over[0], near_: over[1], flood: over[2]}),
  });
  const alone = {...parts, study: null};
  return parts.study ? buildFoldScene(alone, lookAt(parts.study)) : buildGatedDive(alone, WORLD_LIST.map(lookAt));
}
