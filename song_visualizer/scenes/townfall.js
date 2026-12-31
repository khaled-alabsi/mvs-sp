// One dive without a cut between floating towns at night, for any song. No body has an up or a down: small houses with slate roofs stand on every side of it, their streets run
// round it, and nobody is out. Each house burns its light to its own sound. A round tower opens ahead, and one falls down its yard past 64 windows into the next night.
// In the loudest stretches, in an order picked by chance: a wave of light runs from street to street over every town; all lamps go out and the streets themselves glow; or
// every house grows into a tower. At the end one small plate with the name.
import * as THREE from "three";
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildGatedDive} from "../kit/foldworld-gates.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the night, the light of the sky, the light in the haze, the light in the windows
const HOURS = [
  [[0.004, 0.009, 0.020], [0.72, 0.86, 1.0], [0.16, 0.42, 0.85], [1.0, 0.62, 0.22]],
  [[0.012, 0.005, 0.018], [0.95, 0.82, 1.0], [0.56, 0.24, 0.90], [1.0, 0.74, 0.30]],
  [[0.003, 0.014, 0.012], [0.80, 1.0, 0.92], [0.08, 0.66, 0.56], [1.0, 0.56, 0.26]],
  [[0.017, 0.004, 0.009], [1.0, 0.84, 0.84], [0.92, 0.16, 0.26], [0.55, 0.90, 1.0]],
  [[0.008, 0.011, 0.004], [0.94, 1.0, 0.80], [0.48, 0.70, 0.18], [1.0, 0.66, 0.40]],
];

const TOWN = `
const float MANY = 4.0;            // half so many plots along a side of a body
const float DEEP = 0.056;          // from the highest roof down to the street

// A place on a body told flat, on the side of the body that it lies on; third: which side
vec3 flatAt(vec3 v) {
  vec3 a = abs(v), p = a.x > a.y && a.x > a.z ? vec3(v.yz / v.x, sign(v.x)) : a.y > a.z ? vec3(v.zx / v.y, 2.0 * sign(v.y)) : vec3(v.xy / v.z, 3.0 * sign(v.z));
  return vec3(atan(p.xy) / 0.7853982 * MANY, p.z);
}
// The house on a plot: half its width and its depth, how high its walls are, and how it is turned
vec4 houseOf(float name) {
  float tall = 0.30 + 0.30 * fract(name * 17.3) + 0.30 * step(0.86, fract(name * 5.9));
  return vec4(0.24 + 0.12 * fract(name * 7.1), 0.24 + 0.13 * fract(name * 11.7), min(tall + 0.42 * towers, 0.86), step(0.5, fract(name * 3.3)));
}
// How high it stands over a place of its plot, 0 the street, 1 the highest there is. A gable roof over straight walls, and a chimney
float heightOf(vec2 in_, float name) {
  if (name < 0.10) return 0.05 * smoothstep(0.42, 0.36, max(abs(in_.x), abs(in_.y)));      // a square with no house
  vec4 house = houseOf(name);
  vec2 at = house.w > 0.5 ? in_.yx : in_;
  float inside = min(house.x - abs(at.x), house.y - abs(at.y)), wall = smoothstep(-0.045, 0.045, inside), ridge = 1.0 - abs(at.x) / house.x;
  float roof = house.z + 0.44 * (1.0 - 0.6 * towers) * max(ridge, 0.0) - 0.08;
  vec2 smoke = abs(at - vec2(0.5 * house.x, 0.5 * house.y)) - 0.045;
  roof = max(roof, (house.z + 0.25) * step(max(smoke.x, smoke.y), 0.0));
  return wall * min(roof, 1.0);
}
// 1 where a wall stands: on the narrow band in which the height rises from the street to the roof
float steepAt(vec2 in_, float name) {
  vec4 house = houseOf(name);
  vec2 at = abs(house.w > 0.5 ? in_.yx : in_);
  float inside = min(house.x - at.x, house.y - at.y);
  return smoothstep(0.050, 0.040, inside) * smoothstep(-0.050, -0.040, inside);
}
float plotName(vec3 flat_, float number) {
#ifdef VISITS
  // Round the house one dives into lies an open square
  if (abs(number - portOwn.w) < 0.5) {
    vec3 there = flatAt(portOwn.xyz);
    if (there.z == flat_.z && length(floor(flat_.xy) + 0.5 - there.xy) < 1.45) return 0.05;
  }
#endif
  return chance2(floor(flat_.xy) + flat_.z * 37.0 + number * 5.3);
}
float relief(vec3 on, float number) {
  vec3 flat_ = flatAt(on);
  return DEEP * (1.0 - heightOf(fract(flat_.xy) - 0.5, plotName(flat_, number)));
}
float noteOf(float name) { return bands[int(floor(fract(name * 23.7) * 63.0))]; }

// What the lights of a house show at a place of its wall; \`along\` runs beside the wall, \`high_\` up it, 0 to 1. First: a lit window; second: its light on the wall round it
vec2 windowsOf(float along, float high_, float name, float wave_) {
  vec4 house = houseOf(name);
  vec2 at = vec2(along * 9.0, high_ * 7.0), cell = floor(at), in_ = abs(fract(at) - 0.5) - vec2(0.24, 0.30);
  float here = chance2(cell + name * 91.0), note = noteOf(name + 0.13 * here), low = step(0.4, cell.y + 0.5) * step(at.y, house.z * 7.0 - 0.4);
  float on_ = clamp(step(0.42, here) * (0.16 + 1.7 * note * note) + wave_ * 1.3, 0.0, 1.9) * (1.0 - dark);
  float bars = 1.0 - 0.75 * smoothstep(0.05, 0.02, min(abs(fract(at.x) - 0.5), abs(fract(at.y) - 0.52)));
  return vec2(smoothstep(0.05, 0.0, max(in_.x, in_.y)) * bars, exp(-max(max(in_.x, in_.y), 0.0) * 7.0) * 0.16) * low * on_;
}

vec3 mistOf(vec3 rd) {
  float bank = soft(rd * 1.7 + time * 0.03) * 0.6 + soft(rd * 4.6 + vec3(2.0, time * 0.04, 0.0)) * 0.4;
  return tints[0] * (0.5 + 3.4 * bank * bank) + tints[2] * 0.09 * pow(bank, 3.0);
}

// The colour of a town at a place: \`high_\` its height there, \`steep\` 1 on a wall and 0 on a roof or a street, \`moon\` how much sky light falls on it
vec3 townOf(vec2 in_, float name, float high_, float steep, float along, float moon, float fine_, float wave_) {
  vec4 house = houseOf(name);
  vec2 at = house.w > 0.5 ? in_.yx : in_;
  vec3 warm = mix(tints[3], tints[1], 0.55 * step(0.84, fract(name * 41.0)));
  float isHouse = step(0.10, name), roofed = isHouse * smoothstep(0.10, 0.20, high_) * (1.0 - steep), street = 1.0 - smoothstep(0.04, 0.12, high_);
  // Slate in rows, wet; plaster that is dirty below; cobbles
  vec2 tile = vec2(at.y * 34.0 + 0.5 * mod(floor(at.x * 26.0), 2.0), at.x * 26.0);
  float slate = 0.55 + 0.45 * chance2(floor(tile) + name * 9.0), gap = smoothstep(0.02, 0.16, fract(tile.y)) * smoothstep(0.0, 0.08, abs(fract(tile.x) - 0.5));
  vec3 colour = (tints[0] * 1.6 + mix(tints[2], tints[1], 0.62) * 0.26 * moon) * mix(0.8, slate * (0.55 + 0.45 * gap), fine_) * (at.x > 0.0 ? 1.15 : 0.62);
  vec3 plaster = tints[0] * 1.4 + mix(tints[1], vec3(0.9, 0.8, 0.7), 0.4) * 0.15 * (0.35 + 0.65 * moon) * (0.6 + 0.5 * high_);
  vec2 lit = windowsOf(along, high_, name, wave_);
  plaster += warm * (lit.x * 1.5 + lit.y);
  // Light of the windows and of a lamp at each corner lies on the street
  float lamp = length(abs(in_) - 0.5), note = noteOf(name);
  // the light of a house ends softly where the next plot begins, or the plots would show as tiles
  float yard = smoothstep(0.5, 0.34, max(abs(in_.x), abs(in_.y)));
  vec2 stone = in_ * 30.0;
  stone.x += 0.5 * mod(floor(stone.y), 2.0);
  vec2 joint = abs(fract(stone) - 0.5);
  float cobble = mix(0.8, (0.6 + 0.6 * chance2(floor(stone) + name * 5.0)) * smoothstep(0.5, 0.36, max(joint.x, joint.y)), fine_);
  vec3 stones = tints[0] * 1.2 + (mix(tints[2], tints[1], 0.3) * 0.07 * moon + tints[3] * (1.0 - dark) * (0.05 + (0.34 * note * note + 0.5 * wave_) * yard + (0.30 + 0.30 * beat) * exp(-lamp * 9.0))) * cobble;
  stones += tints[3] * 2.6 * (1.0 - dark) * smoothstep(0.026, 0.012, lamp) * (0.45 + 0.8 * beat);
  // With all lamps out something glows up between the stones and runs along the streets
  float vein = pow(max(1.0 - cobble, 0.0), 1.5) + 0.12, run_ = 0.5 + 0.5 * sin(in_.x * 6.2831853 + in_.y * 6.2831853 + time * 4.0);
  stones += (tints[2] * 0.35 + tints[3] * 1.05) * dark * (0.25 + 1.0 * note * yard + 0.5 * beat) * vein * (0.35 + 0.65 * run_);
  colour = mix(colour, plaster, steep * isHouse);
  // A window in some roofs
  vec2 hatch = abs(at - vec2(-0.55 * house.x, 0.0)) - vec2(0.035, 0.05);
  colour += warm * roofed * step(0.55, fract(name * 61.0)) * smoothstep(0.012, 0.0, max(hatch.x, hatch.y)) * (0.3 + 1.4 * note + wave_) * (1.0 - dark);
  return mix(colour, stones, street);
}

// Behind all bodies stands a shaft without end whose wall is one town, and at its end the glow one falls to
vec3 sky(vec3 rd) {
  const float ROUND = 26.0, HIGH = 0.13;          // so many plots on one turn; how far the houses reach into the shaft
  vec3 mist = mistOf(rd), ahead = normalize(-eye), right = normalize(turn[0] - ahead * dot(turn[0], ahead)), up = cross(ahead, right);
  vec3 to = vec3(dot(rd, right), dot(rd, up), dot(rd, ahead));
  float wide_ = max(length(to.xy), 1e-4), deep = to.z / wide_, turn_ = (atan(to.y, to.x) / TURN + 0.5) * ROUND, far_ = exp(-max(deep, 0.0) * 0.24), small = smoothstep(8.0, 3.0, deep);
  // At the end of the shaft the open night: haze round its edge, dark in the middle, with stars
  vec2 out_ = to.xy / max(to.z, 1e-3), star = floor(out_ * 130.0), in_star = fract(out_ * 130.0) - 0.5;
  float open_ = smoothstep(3.0, 11.0, deep), shine = chance2(star + 7.0);
  vec3 end_ = mist * (1.0 - 0.5 * open_) + (tints[2] * 0.20 + tints[1] * 0.05) * (0.5 + 0.8 * beat) * smoothstep(1.5, 7.0, deep) * (1.0 - 0.80 * open_);
  end_ += tints[1] * open_ * step(0.90, shine) * smoothstep(0.30, 0.0, length(in_star)) * (0.4 + 1.6 * noteOf(shine));
  if (small < 0.01) return end_;
  // Down through the height of the houses until one of them is met
  float pass = time * 0.26, high_ = 0.0, met = 1.0, before = 1.0;
  vec2 at = vec2(0.0);
  for (int i = 0; i < 14; i++) {
    float level_ = 1.0 - float(i) / 13.0;
    at = vec2(turn_, (deep * (1.0 - HIGH * level_) + pass) * ROUND / TURN);
    high_ = heightOf(fract(at) - 0.5, chance2(vec2(mod(floor(at.x), ROUND), floor(at.y)) + 3.0));
    met = level_;
    if (high_ >= level_) break;
    before = level_;
  }
  // The meeting point lies between the last two steps: halve the way to it, or the roofs show stairs
  for (int i = 0; i < 5; i++) {
    float level_ = 0.5 * (met + before);
    vec2 there = vec2(turn_, (deep * (1.0 - HIGH * level_) + pass) * ROUND / TURN);
    float height_ = heightOf(fract(there) - 0.5, chance2(vec2(mod(floor(there.x), ROUND), floor(there.y)) + 3.0));
    if (height_ >= level_) { met = level_; at = there; high_ = height_; } else before = level_;
  }
  float name = chance2(vec2(mod(floor(at.x), ROUND), floor(at.y)) + 3.0), steep = steepAt(fract(at) - 0.5, name) * smoothstep(0.02, 0.06, met);
  float wave_ = lights * pow(max(sin(at.y * 0.5 - time * 5.0), 0.0), 6.0);
  vec3 wall = townOf(fract(at) - 0.5, name, mix(high_, met, steep), steep, at.x, 0.35 + 0.65 * soft(vec3(at * 0.2, 1.0)), smoothstep(2.4, 0.9, deep), wave_);
  return mix(end_, wall * 1.2 + mist * 0.35, small * mix(0.35, 1.0, far_));
}

vec3 matter(Spot s) {
  vec3 flat_ = flatAt(own);
  vec2 in_ = fract(flat_.xy) - 0.5;
  float name = plotName(flat_, level), high_ = heightOf(in_, name), away = 1.0 - s.seen, wave_ = lights * pow(max(sin(flat_.x * 0.7 + flat_.y * 0.5 + level * 2.0 - time * 5.0), 0.0), 6.0);
  vec4 house = houseOf(name);
  float steep = steepAt(in_, name);
  bool isSide = house.x - abs((house.w > 0.5 ? in_.yx : in_).x) < house.y - abs((house.w > 0.5 ? in_.yx : in_).y);
  float along = isSide == (house.w > 0.5) ? flat_.x : flat_.y;
  float moon = 0.18 + 0.85 * s.key + 0.35 * s.open_;
  vec3 colour = townOf(in_, name, high_, steep, along, moon, smoothstep(0.55, 0.95, s.fine), wave_);
  colour += tints[1] * 0.35 * pow(max(dot(reflect(s.rd, s.n), sun), 0.0), 30.0) * s.key * (1.0 - steep);
  vec3 far_ = tints[0] * 1.6 + mix(tints[2], tints[3], 0.6) * (0.04 + 0.24 * noteOf(name)) * (0.4 + 0.6 * s.open_);
  colour = mix(far_, colour, smoothstep(0.0, 0.6, s.fine));
  colour += tints[2] * (0.02 + 0.30 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
  colour *= 1.3;
  return colour / (1.0 + 0.22 * max(colour.r, max(colour.g, colour.b)));
}

// The round tower one falls through: from its rim of slate down its yard, with a ring of 64 windows, each lit by its own sound
vec3 towerAhead(vec3 colour, vec2 at) {
  vec2 off = (at - gate.xy) / gate.z;
  float far = length(off);
  if (gate.w > 1.5) return colour * (1.0 - 0.8 * smoothstep(0.80, 1.0, far));
  float in_ = (far - 1.0) / 0.42, here = smoothstep(0.006, 0.014, gate.z), round_ = atan(off.x, off.y) / TURN + 0.5;
  vec3 beside = colour * (1.0 - 0.7 * exp(-max(in_ - 1.0, 0.0) * 1.8));
  if (in_ > 1.06) return mix(colour, beside, here);
  float place = fract(round_ * 64.0), id = floor(round_ * 64.0), half_ = abs(id - 31.5) - 0.5, note = bands[int(clamp(half_ * 2.0, 0.0, 63.0))];
  // The yard wall between 0 and 0.62, seen from above; its roof beyond
  float up_ = in_ / 0.62, moon = 0.5 + 0.5 * dot(normalize(off), normalize(vec2(-0.6, 0.8)));
  vec3 wall = tints[0] * 1.5 + mix(tints[1], vec3(0.9, 0.8, 0.7), 0.4) * (0.05 + 0.10 * moon) * (0.7 + 0.5 * soft(vec3(off * 9.0, in_ * 6.0))) * (0.35 + 0.65 * up_);
  vec2 window_ = vec2(abs(place - 0.5) - 0.23, abs(up_ - 0.50) - 0.21);
  float arch = length(vec2(place - 0.5, max(up_ - 0.60, 0.0) * 1.5)) - 0.25, pane = max(window_.y, max(window_.x, arch)), bars = smoothstep(0.02, 0.05, min(abs(place - 0.5), abs(up_ - 0.46)));
  vec3 fire = mix(tints[3], tints[1], 0.6 * step(0.84, fract(id * 0.381966)));
  wall += fire * (0.10 + 1.5 * note * note + 0.12 * beat) * (smoothstep(0.03, -0.01, pane) * (0.3 + 0.7 * bars) * 1.3 + 0.22 * exp(-max(pane, 0.0) * 6.0));
  float row = (in_ - 0.62) / 0.38 * 7.0;
  vec2 tile = vec2(round_ * 160.0 + 0.5 * mod(floor(row), 2.0), row);
  vec3 slate = (tints[0] * 1.8 + mix(tints[2], tints[1], 0.62) * (0.08 + 0.30 * moon)) * (0.55 + 0.45 * chance2(floor(tile))) * smoothstep(0.0, 0.18, fract(tile.y));
  vec3 rim = mix(wall, slate, smoothstep(0.60, 0.63, in_)) + tints[1] * 0.35 * exp(-pow((in_ - 0.62) * 30.0, 2.0)) + tints[2] * 0.6 * exp(-pow(in_ * 14.0, 2.0)) * (0.3 + 0.7 * beat);
  return mix(colour, mix(rim, beside, smoothstep(0.98, 1.06, in_)), here);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * (0.0014 / (miss + 0.03) + 0.04 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
  return gate.w > 0.5 ? towerAhead(colour, at) : colour;
}
`;

const GAZE_LIST = [[-0.24, 0.16], [-0.26, 0.13], [-0.23, 0.17], [-0.26, 0.15], [-0.24, 0.13]];

// The nights in the order one falls through them
const WORLD_LIST = ["b0", "30", "c16", "21", "b4"];

export const findTownLook = (circle, isTall) => ({
  worlds: CIRCLES[circle].map((world, place) => ({...world, sideways: GAZE_LIST[place][0] - (isTall ? 0 : 0.10), lift: GAZE_LIST[place][1] - (isTall ? 0.06 : 0), lens: isTall ? 0.62 : 0.47})),
  hours: HOURS, pace: 2, hasWholeBodies: true, hasWallBehind: true, numbers: ["lights", "dark", "towers"], glsl: TOWN,
  steer: ({over}) => ({lights: over[0], dark: over[1], towers: over[2]}),
});

// `parts.study` names one circle of kit/foldworld-circles.js to be seen alone, with no gate
export function buildTownfall(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const lookAt = (circle) => findTownLook(circle, isTall);
  const alone = {...parts, study: null};
  return parts.study ? buildFoldScene(alone, lookAt(parts.study)) : buildGatedDive(alone, WORLD_LIST.map(lookAt));
}
