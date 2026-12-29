// One dive without a cut through a cave of amber and black honey, for any song. Every body is a lump of amber with a light in it, and thick black honey runs over it. Where
// a sound is loud the honey draws back and the amber burns through, with bubbles and leaves shut in it since ever. The cave itself runs with the same honey. A great drop
// opens ahead, rings run over its skin, and one falls through its middle into the next part of the cave.
// In the loudest stretches, in an order picked by chance: the honey floods all, and only its shine is left; it melts away and all amber stands bare; or it is pulled into
// threads, and the light stands behind a net. At the end one small plate with the name.
import * as THREE from "three";
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildGatedDive} from "../kit/foldworld-gates.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the light in the amber, the second light. Amber is found in all of these colours. No hour is red or pink: wet and soft, that is flesh
const HOURS = [
  [[0.010, 0.005, 0.001], [1.0, 0.88, 0.62], [1.0, 0.42, 0.03], [1.0, 0.64, 0.10]],
  [[0.009, 0.006, 0.001], [1.0, 0.94, 0.66], [1.0, 0.58, 0.05], [0.90, 0.30, 0.02]],
  [[0.001, 0.006, 0.013], [0.90, 0.96, 1.0], [0.06, 0.42, 1.0], [0.10, 0.90, 0.80]],
  [[0.001, 0.009, 0.008], [0.90, 1.0, 0.90], [0.04, 0.80, 0.62], [1.0, 0.62, 0.10]],
  [[0.011, 0.005, 0.001], [1.0, 0.86, 0.58], [0.95, 0.34, 0.02], [1.0, 0.72, 0.16]],
];

const HONEY = `
float noteOf(float place) {
  float at = clamp(place, 0.0, 1.0) * 62.0;
  int low = int(floor(at));
  return mix(bands[low], bands[low + 1], fract(at));
}
// The same for a place on a body: eight sounds from deep to high that run into each other softly, or the honey's edge would be combed into fine lines
float softNoteOf(float place) {
  float at = clamp(place, 0.0, 1.0) * 6.98;
  int low = int(floor(at)) * 8;
  return mix(0.5 * (bands[low + 2] + bands[low + 5]), 0.5 * (bands[low + 10] + bands[low + 13]), smoothstep(0.0, 1.0, fract(at)));
}
// How thick the honey lies at a place: 0 the bare amber, 1 all covered. It runs down in long tongues; loud sounds drive it back
float coatOf(vec3 p, float number) {
  vec3 run = p * vec3(1.0, 1.0, 0.36) + vec3(number * 2.3, number * 1.1, time * 0.11);
  float tongue = soft(run) * 0.62 + soft(run * 2.3 + 4.0) * 0.38, field = soft(p * 0.8 + number * 5.0 + 9.0), note = softNoteOf((field - 0.15) * 1.4);
  float coat = smoothstep(0.40, 0.60, tongue + 0.30 * flood - 0.42 * clear - 0.30 * min(note, 1.0) + 0.17);
  if (strings > 0.01) {
    float ridge = min(abs(soft(run * 1.5 + 11.0) - 0.5), abs(soft(p * 1.9 + number + vec3(0.0, time * 0.08, 3.0)) - 0.5));
    coat = mix(coat, smoothstep(0.085, 0.030, ridge), strings);
  }
  return coat;
}

// Only dug in: the honey stands as high as the smooth body, the bare amber lies below it
float relief(vec3 on, float number) {
  float coat = coatOf(on * 3.4, number);
  return 0.046 * (1.0 - coat) + 0.006 * (1.0 - coat) * soft(on * 9.0 + number) + 0.004 * coat * soft(on * 6.0 - vec3(0.0, 0.0, time * 0.2));
}

// What the wet skin throws back: a few low fires in a dark cave
vec3 caveOf(vec3 r) {
  float fires = pow(max(soft(r * 3.1 + 2.0) - 0.42, 0.0) * 1.9, 2.0), slit = pow(0.5 + 0.5 * cos(atan(r.y, r.x) * 2.0 + r.z * 1.5 + 0.7), 30.0) * smoothstep(1.0, 0.2, abs(r.z));
  // In the flood long lamps burn up with each kick and run over the wet skin
  float lamps = flood * (0.25 + 1.1 * beat) * pow(0.5 + 0.5 * cos(r.z * 7.0 - time * 2.4 + 2.0 * soft(r * 2.0)), 18.0);
  return tints[0] * 0.8 + mix(tints[2], tints[1], 0.35) * (0.55 * fires + 0.75 * slit) * (1.0 + 1.3 * flood) + mix(tints[1], tints[2], 0.35) * lamps * 1.6 + tints[1] * 0.9 * pow(max(dot(r, sun), 0.0), 60.0);
}
vec3 mistOf(vec3 rd) {
  float bank = soft(rd * 1.7 + time * 0.03) * 0.6 + soft(rd * 4.5 + vec3(2.0, time * 0.04, 0.0)) * 0.4;
  return tints[0] * (0.5 + 4.6 * bank * bank) + tints[2] * 0.08 * pow(bank, 3.0);
}
// The amber: light from far inside, darker where it is deep, with bubbles and old leaves
vec3 amberOf(vec3 p, float seen, float note, float number) {
  float cloud = soft(p * 0.9 + number), deep = soft(p * 2.3 - 3.0 + number), vein = pow(1.0 - abs(2.0 * soft(p * 1.4 + 6.0) - 1.0), 9.0);
  vec3 cell = fract(p * 1.7 + 0.2) - 0.5, which = floor(p * 1.7 + 0.2);
  float name = chance2(which.xy + which.z * 17.0), far = length(cell - 0.3 * (vec3(name, fract(name * 7.0), fract(name * 13.0)) - 0.5)), wide_ = 0.05 + 0.13 * fract(name * 31.0);
  float bubble = step(0.45, name) * (smoothstep(wide_, wide_ - 0.03, far) * 0.35 + exp(-pow((far - wide_) * 36.0, 2.0)));
  vec3 warm = mix(tints[2], tints[3], smoothstep(0.52, 0.75, cloud) * 0.8), light = warm * (0.03 + 1.05 * smoothstep(0.30, 0.80, deep) * deep) * (0.35 + 0.65 * smoothstep(0.25, 0.60, cloud)) + mix(warm, tints[1], 0.55) * pow(deep, 5.0) * 1.2;
  light *= (0.45 + 1.7 * note + 0.35 * beat) * (0.35 + 0.65 * seen);
  light *= 1.0 - 0.75 * vein * step(0.4, cloud);
  return light + mix(warm, tints[1], 0.6) * bubble * (0.12 + 0.5 * note);
}

// Behind all bodies stands the cave: a round shaft that runs with the same honey, on the way to the goal
vec3 sky(vec3 rd) {
  vec3 mist = mistOf(rd), ahead = normalize(-eye), right = normalize(turn[0] - ahead * dot(turn[0], ahead)), up = cross(ahead, right);
  vec3 to = vec3(dot(rd, right), dot(rd, up), dot(rd, ahead));
  float wide_ = max(length(to.xy), 1e-4), deep = to.z / wide_, small = smoothstep(9.0, 2.5, deep), far_ = exp(-max(deep, 0.0) * 0.30);
  vec2 way = to.xy / wide_;
  vec3 p = vec3(way * 2.3, (deep + time * 0.20) * 1.5);
  float e = 0.05, coat = coatOf(p, 3.0), side = coatOf(p + vec3(-way.y, way.x, 0.0) * e, 3.0), below = coatOf(p + vec3(0.0, 0.0, e), 3.0);
  float swell = soft(p * 2.0 - vec3(0.0, 0.0, time * 0.2)), swell_side = soft((p + vec3(-way.y, way.x, 0.0) * e) * 2.0 - vec3(0.0, 0.0, time * 0.2)), swell_below = soft((p + vec3(0.0, 0.0, e)) * 2.0 - vec3(0.0, 0.0, time * 0.2));
  // How the skin of the honey leans, round the shaft and down it
  vec2 lean = vec2(side - coat + 0.7 * (swell_side - swell), below - coat + 0.7 * (swell_below - swell)) * 5.0;
  vec3 inward = -vec3(way, 0.0), n = normalize(inward - vec3(-way.y, way.x, 0.0) * lean.x - vec3(0.0, 0.0, 1.0) * lean.y), r = reflect(to, n);
  float seen = max(-dot(to, n), 0.0), note = softNoteOf((soft(p * 0.8 + 24.0) - 0.15) * 1.4), edge = coat * (1.0 - coat) * 4.0;
  vec3 honey = caveOf(r) * (0.20 + 0.9 * pow(1.0 - seen, 2.0)) + tints[1] * pow(max(r.z, 0.0), 9.0) * 0.30 * (0.6 + 0.4 * beat) + tints[0] * 0.5;
  vec3 wall = mix(amberOf(p * 1.5, 0.8, min(note, 1.2), 3.0) * 0.85, honey, smoothstep(0.35, 0.75, coat)) + mix(tints[2], tints[1], 0.2) * edge * (0.10 + 0.45 * note);
  vec3 end_ = mist + tints[2] * 0.14 * (0.5 + 0.8 * beat) * smoothstep(1.5, 8.0, deep);
  return mix(end_, wall + mist * 0.3, small * mix(0.30, 1.0, far_));
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, away = 1.0 - s.seen, coat = coatOf(on * 3.4, number), edge = coat * (1.0 - coat) * 4.0, note = softNoteOf((soft(on * 2.72 + number * 5.0 + 9.0) - 0.15) * 1.4) + 0.25 * s.wave;

  // Bare amber: the light comes from inside, and its polished skin shines
  vec3 amber = amberOf(on * 3.4 - s.rd * 0.5 * s.seen, s.seen, min(note, 1.3) + 0.38 * hush_ + 0.35 * clear, number);
  amber += caveOf(r) * (0.05 + 0.6 * pow(away, 4.0)) * s.open_ + mix(tints[2], tints[1], 0.4) * 0.10 * pow(away, 2.0);
  // Honey: black, thick and wet
  vec3 honey = tints[0] * 0.5 + tints[2] * 0.010 + caveOf(r) * (0.16 + 0.34 * flood + 0.95 * pow(away, 3.0)) * (0.35 + 0.65 * s.open_);
  honey += mix(tints[1], tints[2], 0.2) * (1.1 * pow(max(dot(r, sun), 0.0), 90.0) + 0.16 * pow(max(dot(r, sun), 0.0), 9.0)) * smoothstep(0.0, 0.25, s.key);
  honey += filmOf(0.5 * s.seen + 0.2 * coat) * 0.05 * pow(away, 2.0);
  vec3 colour = mix(amber, honey, smoothstep(0.35, 0.75, coat));
  // At its edge the honey is thin, and the light shines through it
  colour += mix(tints[2], tints[1], 0.25 * edge) * edge * (0.08 + 0.22 * hush_ + 0.55 * min(note, 1.2) + 0.15 * beat) * (0.4 + 0.6 * s.open_);

  vec3 far_ = tints[2] * (0.02 + 0.14 * note) * (0.4 + 0.6 * s.open_) + tints[0];
  colour = mix(far_, colour, smoothstep(0.0, 0.7, s.fine));
  colour = veined(s, colour, tints[2] * 0.8, tints[1], 9.0);
  colour += tints[1] * (0.02 + 0.30 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
  colour *= 1.25;
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}

// The drop one falls through: a thick ring of black honey round the way. Rings run over its skin from the inside out, each as high as its own sound is loud
vec3 dropAhead(vec3 colour, vec2 at) {
  vec2 off = (at - gate.xy) / gate.z;
  float far = length(off), point = 2.0 / size.y / gate.z;
  if (gate.w > 1.5) return colour * (1.0 - smoothstep(0.80, 1.0, far));
  float in_ = (far - 1.0) / 0.85, round_ = atan(off.y, off.x), place = clamp(in_, 0.0, 1.0), note = noteOf(place * 0.95);
  float phase = place * 9.0 - time * 0.7 + 0.18 * soft(vec3(off * 2.0, time * 0.2)), swell = 0.18 + 0.95 * min(note, 1.2);
  // The ring is round as a lip, and the small rings lie on it
  float lean = (place - 0.5) * 2.1 + swell * 0.85 * cos(phase * TURN);
  vec3 n = normalize(vec3(off / max(far, 1e-3) * lean, 1.0)), r = reflect(vec3(0.0, 0.0, -1.0), n);
  float lamps = pow(0.5 + 0.5 * cos(round_ * 3.0 - 0.8), 5.0), shine = pow(max(dot(n, normalize(vec3(-0.45, 0.62, 0.64))), 0.0), 26.0);
  vec3 skin = tints[0] * 0.6 + tints[1] * shine * 0.95 + caveOf(r.xzy) * 0.50 + mix(tints[2], tints[1], 0.3) * lamps * pow(abs(n.x * off.y - n.y * off.x) + abs(lean) * 0.35, 2.0) * 0.20;
  // Where the honey is thin, at both edges and between two rings, light comes through it
  float thin = exp(-place * 13.0) + exp(-(1.0 - place) * 15.0) * 0.6 + 0.55 * swell * pow(0.5 + 0.5 * sin(phase * TURN), 6.0);
  skin += mix(tints[2], tints[1], 0.35 * thin) * thin * (0.30 + 0.80 * note + 0.35 * beat);
  float out_ = max(in_ - 1.0, 0.0), covered = smoothstep(1.02 + point, 1.02 - point, in_), here = smoothstep(0.006, 0.014, gate.z);
  vec3 beside = colour * (1.0 - 0.75 * exp(-out_ * 3.0)) + tints[2] * 0.12 * exp(-out_ * 2.2) * (0.4 + beat);
  return mix(colour, mix(beside, skin, covered), here);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * (0.0032 / (miss + 0.03) + 0.06 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
  return gate.w > 0.5 ? dropAhead(colour, at) : colour;
}
`;

const GAZE_LIST = [[-0.24, 0.16], [-0.26, 0.13], [-0.23, 0.17], [-0.26, 0.15], [-0.24, 0.13]];

// The parts of the cave in the order one falls through them
const WORLD_LIST = ["15", "30", "21", "26", "b4"];

// `parts.study` names one circle of kit/foldworld-circles.js to be seen alone, with no gate
export function buildDarkamber(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const lookAt = (circle) => ({
    worlds: CIRCLES[circle].map((world, place) => ({...world, sideways: GAZE_LIST[place][0] - (isTall ? 0 : 0.10), lift: GAZE_LIST[place][1] - (isTall ? 0.06 : 0), lens: isTall ? 0.62 : 0.47})),
    hours: HOURS, pace: 2, hasWholeBodies: true, hasWallBehind: true, numbers: ["flood", "clear", "strings", "hush_"], glsl: HONEY,
    steer: ({over, woken}) => ({flood: over[0], clear: over[1], strings: over[2], hush_: 1 - woken}),
  });
  const alone = {...parts, study: null};
  return parts.study ? buildFoldScene(alone, lookAt(parts.study)) : buildGatedDive(alone, WORLD_LIST.map(lookAt));
}
