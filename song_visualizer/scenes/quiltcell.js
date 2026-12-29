// One dive without a cut through padded cells without end, for any song. Every wall is black leather quilted in diamonds, and it breathes: each cushion swells and
// sinks to its own sound, and cold light stands in the seams between them. One leaves a cell through a round air vent whose blades open to the song, and is in the next.
// In the loudest stretches, in an order picked by chance: all cushions swell at once until the seams close; the leather turns thin as paper, light stands behind it and
// something dark goes past on the other side; or the seams tear open and it burns in them. At the end one small plate with the name.
import * as THREE from "three";
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildGatedDive} from "../kit/foldworld-gates.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the light in the seams, the second light
const HOURS = [
  [[0.004, 0.010, 0.013], [0.85, 1.0, 0.92], [0.45, 1.0, 0.72], [1.0, 0.30, 0.12]],
  [[0.010, 0.012, 0.002], [0.98, 1.0, 0.72], [0.72, 1.0, 0.16], [1.0, 0.24, 0.55]],
  [[0.003, 0.007, 0.022], [0.80, 0.90, 1.0], [0.25, 0.55, 1.0], [1.0, 0.75, 0.20]],
  [[0.013, 0.009, 0.002], [1.0, 0.95, 0.72], [1.0, 0.72, 0.22], [0.60, 0.25, 1.0]],
  [[0.011, 0.003, 0.016], [1.0, 0.82, 0.96], [0.92, 0.28, 0.95], [0.45, 1.0, 0.45]],
];

const QUILT = `
const float MANY = 4.0;            // half so many diamonds along a side of a body; an even number, or the diamonds of two sides do not meet

// A place on a body told flat, on the side of the body that \`by\` lies on; third: which side
vec3 flatAt(vec3 v, vec3 by) {
  vec3 a = abs(by), p = a.x > a.y && a.x > a.z ? vec3(v.yz / v.x, sign(by.x)) : a.y > a.z ? vec3(v.zx / v.y, 2.0 * sign(by.y)) : vec3(v.xy / v.z, 3.0 * sign(by.z));
  return vec3(atan(p.xy) / 0.7853982 * MANY, p.z);
}
// The cushion over a place: where one is in it, from -0.5 to 0.5 along both of its seams, and its own number. The number comes from the middle of the cushion on the
// body, so that one which lies over an edge between two sides is one cushion
vec3 cushionAt(vec3 flat_, float number) {
  vec2 across = vec2(flat_.x + flat_.y, flat_.x - flat_.y) * 0.5, cell = floor(across), heart = cell + 0.5;
  vec2 to = tan(vec2(heart.x + heart.y, heart.x - heart.y) / MANY * 0.7853982);
  float side = abs(flat_.z), way = sign(flat_.z);
  vec3 out_ = normalize(way * (side < 1.5 ? vec3(1.0, to) : side < 2.5 ? vec3(to.y, 1.0, to.x) : vec3(to, 1.0)));
  vec3 stamp = floor(out_ * 40.0 + 0.5);
  return vec3(across - heart, chance2(stamp.xy + stamp.z * 31.0 + number * 5.3));
}
// How far a cushion is swollen now
float swellOf(float name) {
  float note = bands[int(floor(name * 63.0))];
  return clamp(0.30 + 0.16 * breath + 0.62 * note * (0.55 + 0.45 * beat) + 0.75 * held, 0.0, 1.15);
}
float pillowOf(vec2 in_) {
  vec2 c = cos(3.1415927 * clamp(in_, -0.5, 0.5));
  return pow(max(c.x * c.y, 0.0), 0.62);
}

// Only dug in: a swollen cushion stands as high as the smooth body, its seams lie deep, and folds run from the buttons into it
float relief(vec3 on, float number) {
  vec3 cushion = cushionAt(flatAt(on, on), number);
  float high_ = pillowOf(cushion.xy), swell = swellOf(cushion.z);
  vec2 corner = abs(cushion.xy) - 0.5;
  float button = length(corner), folds = sin(atan(corner.y, corner.x) * 14.0 + cushion.z * 20.0) * exp(-button * 7.0) * smoothstep(0.05, 0.12, button);
  float leather = 0.0035 * (soft(on * 34.0 + number * 3.0) - 0.5);
  return 0.052 - 0.050 * high_ * min(swell, 1.0) + 0.004 * folds * (1.1 - swell) + leather - 0.018 * smoothstep(0.085, 0.05, button) + 0.010 * torn * (1.0 - smoothstep(0.0, 0.35, high_));
}

// The mist that hangs in the cell; the leather and the steel throw it back
vec3 mistOf(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.3 + vec3(2.0, time * 0.04, 0.0)) * 0.4;
  return tints[0] * (0.4 + 4.8 * bank * bank) + tints[2] * 0.09 * pow(bank, 3.0);
}

// Behind all bodies stands the cell itself: a square shaft without end, padded on its four sides, that runs past on the way to the goal
vec3 sky(vec3 rd) {
  const float SIDE = 4.0;            // half so many diamonds across one side of the shaft; even, so that the four sides meet
  vec3 mist = mistOf(rd), ahead = normalize(-eye), right = normalize(turn[0] - ahead * dot(turn[0], ahead)), up = cross(ahead, right);
  vec3 to = vec3(dot(rd, right), dot(rd, up), dot(rd, ahead));
  vec2 a = abs(to.xy);
  float wide = max(max(a.x, a.y), 1e-4), deep = to.z / wide;                          // how far down the shaft one looks, in half widths of it
  float round_ = a.x > a.y ? (to.x > 0.0 ? 0.0 : 4.0) + to.y / to.x : (to.y > 0.0 ? 2.0 : 6.0) - to.x / to.y;
  vec2 at = vec2(round_ * SIDE, (deep + time * 0.32) * SIDE), across = vec2(at.x + at.y, at.x - at.y) * 0.5, cell = floor(across), heart = cell + 0.5, in_ = across - heart;
  float name = chance2(vec2(mod(heart.x + heart.y, 8.0 * SIDE), heart.x - heart.y) * 1.7 + 3.0), note = bands[int(floor(name * 63.0))], swell = swellOf(name), high_ = pillowOf(in_);
  float small = smoothstep(9.0, 3.0, deep), far_ = exp(-max(deep, 0.0) * 0.26);        // far down the cushions are finer than a point of the picture and melt into the mist
  vec3 light = mix(tints[2], tints[3], step(0.86, fract(name * 5.0)) * 0.9);

  // The slope of the cushion round the shaft and down it; its side towards the end of the shaft catches the light that stands there, its top the weak light one carries
  vec2 slope = vec2(pillowOf(in_ + vec2(0.05, 0.0)) - pillowOf(in_ - vec2(0.05, 0.0)), pillowOf(in_ + vec2(0.0, 0.05)) - pillowOf(in_ - vec2(0.0, 0.05))) * 10.0;
  float grain = soft(vec3(at * 5.0, name * 9.0)), corner = 1.0 - 0.75 * pow(min(a.x, a.y) / wide, 6.0);
  vec3 n = normalize(vec3(-0.5 * (slope.x + slope.y), -0.5 * (slope.x - slope.y), 2.6 - 1.2 * swell) + vec3(0.25 * (grain - 0.5)));
  vec3 come = vec3(a.x > a.y ? to.y * sign(to.x) : -to.x * sign(to.y), to.z, -wide), back = reflect(come, n);
  float lit = max(dot(n, vec3(0.0, 0.80, 0.60)), 0.0), gloss = pow(max(dot(back, normalize(vec3(0.15, 0.85, 0.50))), 0.0), 7.0), lamp_ = pow(max(dot(back, -come), 0.0), 10.0);
  vec3 wall = vec3(0.022, 0.025, 0.032) * (0.15 + 1.9 * lit * lit) * (0.6 + 0.8 * grain) * (0.15 + 0.85 * high_) + tints[2] * 0.025 * lit * high_;
  wall += (mix(tints[1], light, 0.5) * (gloss * 0.6 + gloss * gloss * gloss) * (0.17 + 0.16 * beat) + mix(tints[1], light, 0.3) * lamp_ * 0.12) * (0.5 + 0.7 * grain) * high_;

  // The same light in the seams as on the bodies, and the same three great moments
  vec2 side = 0.5 - abs(in_);
  float seam = min(side.x, side.y), loud = min(0.12 + 0.12 * hush_ + 1.4 * note * note, 1.5), shut = 1.0 - 0.85 * smoothstep(0.75, 1.0, swell) * held;
  float thread = exp(-seam * mix(30.0, 13.0, torn)), spill = exp(-seam * 6.0);
  wall += mix(light, mix(tints[3], tints[1], thread * 0.6), torn) * (thread * (0.05 + 0.50 * loud + 0.8 * torn) + spill * (0.01 + 0.08 * loud + 0.10 * torn)) * shut;
  if (sheer > 0.01) {
    float gone = time * 0.5, shade = smoothstep(0.50, 0.62, soft(vec3(at.x * 0.16 - gone, at.y * 0.16, time * 0.12)));
    vec3 behind = mix(tints[2], tints[1], 0.15 + 0.45 * high_) * (0.24 + 0.55 * note + 0.18 * beat) * (0.45 + 0.55 * high_) * (0.8 + 0.2 * grain) * (1.0 - 0.94 * shade);
    wall = mix(wall, behind, 0.9 * sheer);
  }
  float button = smoothstep(0.085, 0.060, length(side));
  wall = mix(wall, vec3(0.02) + tints[1] * (0.10 + 0.25 * gloss), button) * corner;

  vec3 end_ = mist + tints[2] * 0.10 * (0.5 + 0.8 * beat) * smoothstep(1.5, 9.0, deep);
  return mix(end_, wall * 1.6 + mist * 0.35, small * mix(0.35, 1.0, far_));
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, away = 1.0 - s.seen;
  vec3 at = flatAt(on, on), cushion = cushionAt(at, number);
  float name = cushion.z, note = bands[int(floor(name * 63.0))], swell = swellOf(name), high_ = pillowOf(cushion.xy);
  vec2 side = 0.5 - abs(cushion.xy);
  float seam = min(side.x, side.y), button = length(side);
  float loud = min(0.10 + 0.14 * hush_ + 1.5 * note * note + 0.5 * s.wave, 1.7);
  vec3 light = mix(tints[2], tints[3], step(0.86, fract(name * 5.0)) * 0.9);

  // The leather: nearly black, worn where it stands high, with one soft streak of light on each cushion
  float grain = soft(on * 46.0 + number * 7.0), worn = soft(on * 5.0 + number * 2.0), shine = max(dot(r, sun), 0.0);
  vec3 hide = mix(vec3(0.017, 0.019, 0.024), vec3(0.040, 0.044, 0.052), smoothstep(0.35, 0.85, worn) * high_);
  float lamp_ = pow(max(dot(r, -s.rd), 0.0), 7.0);         // the one who flies by carries a weak light, and each cushion throws it back from its top
  vec3 colour = hide * (0.30 + 3.0 * s.key + 1.1 * s.seen * s.seen) * (0.65 + 0.7 * grain) * (0.12 + 0.88 * high_) * (0.4 + 0.6 * s.open_);
  colour += mix(tints[1], light, 0.35) * (0.26 * pow(shine, 9.0) + 0.85 * pow(shine, 46.0)) * (0.5 + 0.5 * grain) * smoothstep(0.0, 0.25, s.key) * high_;
  colour += mix(light, tints[1], 0.5) * lamp_ * (0.05 + 0.10 * swell) * (0.4 + 0.6 * grain) * high_ * s.open_;
  colour += mistOf(r) * (0.10 + 1.1 * pow(away, 3.0)) * s.open_;
  colour += filmOf(0.5 * s.seen + 0.25 * worn + 0.15 * number) * (0.10 * pow(away, 3.0) + 0.05 * pow(shine, 6.0)) * s.open_ * high_;

  // The light in the seams: it stands deep between two cushions, and a swollen cushion closes it
  float shut = 1.0 - 0.85 * smoothstep(0.75, 1.0, swell) * held, thread = exp(-seam * mix(34.0, 16.0, torn)), spill = exp(-seam * 6.0) * (0.35 + 0.65 * s.seen);
  vec3 fire = mix(light, mix(tints[3], tints[1], thread * 0.6), torn);
  colour += fire * (thread * (0.04 + 0.85 * loud * loud + 1.3 * torn * (0.6 + 0.6 * soft(on * 9.0 + time * 0.8))) + spill * (0.015 + 0.17 * loud + 0.16 * torn)) * shut * (0.35 + 0.65 * s.open_);

  // The button where four cushions meet
  float metal = smoothstep(0.075, 0.055, button);
  colour = mix(colour, vec3(0.03) + tints[1] * (0.10 * s.key + 0.9 * pow(shine, 24.0) + 0.10 * s.seen * s.seen) + mistOf(r) * 0.9 + light * 0.12 * loud, metal);

  // Thin leather: a cold light stands behind the wall, its threads show, and something goes past on the other side
  if (sheer > 0.01) {
    vec2 wall = at.xy * 0.33 + at.z * 2.1;
    float drift = time * 0.42 + number * 2.0;
    float shade = smoothstep(0.50, 0.66, soft(vec3(wall.x * 1.1 - drift, wall.y * 0.55, number + time * 0.10))), edge = smoothstep(0.38, 0.66, soft(vec3(wall.x * 1.1 - drift + 0.25, wall.y * 0.55, number + time * 0.10)));
    float weave = 0.75 + 0.25 * soft(on * 70.0), lamp = (0.16 + 0.55 * note + 0.25 * beat) * weave * (0.45 + 0.55 * high_);
    vec3 behind = mix(tints[2], tints[1], 0.45) * lamp * (1.0 - 0.95 * shade) + tints[3] * 0.10 * (edge - shade);
    colour = mix(colour, behind * (0.45 + 0.55 * s.seen) * (0.4 + 0.6 * s.open_) + colour * 0.35, sheer * (1.0 - metal));
  }

  // Far bodies: only their seams are left
  vec3 far_ = light * (0.02 + 0.13 * loud) * (0.4 + 0.6 * s.open_) + tints[0];
  colour = mix(far_, colour, smoothstep(0.0, 0.7, s.fine));
  colour = veined(s, colour, light * 0.8, tints[1], 9.0);
  colour += tints[1] * (0.02 + 0.40 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
  colour *= 1.35;
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}

// The round air vent one flies through. Its blades stand in a ring round the way; each turns open as far as its own sound is loud, the deep ones at the foot, the high
// ones at the top, and light falls through the gap beside it
vec3 ventAhead(vec3 colour, vec2 at) {
  const float BLADES = 56.0;
  vec2 off = (at - gate.xy) / gate.z;
  float far = length(off), point = 2.0 / size.y / gate.z;
  if (gate.w > 1.5) return colour * (1.0 - smoothstep(0.80, 1.0, far));
  float in_ = (far - 1.0) / 0.80, round_ = atan(off.x, -off.y), turned = round_ / 6.2831853 * BLADES + in_ * 3.2 + time * 0.10;
  float place = floor(turned), across = fract(turned), up = abs(fract((place + 0.5) / BLADES + 0.5) - 0.5) * 2.0;
  float note = bands[int(min(up * 64.0, 63.0))], gap = 0.10 + 0.62 * min(note * 1.2, 1.0), soft_ = clamp(point * BLADES * 0.35, 0.03, 0.5);
  float lit = smoothstep(gap + soft_, gap - soft_, across), blade = clamp((across - gap) / (1.0 - gap), 0.0, 1.0);
  vec3 steel = (tints[0] * 1.5 + 0.012) + mix(tints[2], tints[1], 0.5) * (0.05 * blade + 0.55 * pow(blade, 9.0)) * (0.5 + 0.5 * beat);
  vec3 through = mix(tints[2], tints[1], 0.25 + 0.5 * exp(-in_ * 2.5)) * (0.35 + 1.5 * note) * (0.55 + 0.45 * (1.0 - in_));
  vec3 vent = mix(steel, through, lit);
  // Two rings of metal hold the blades
  float inner_ = exp(-pow((in_ - 0.03) * 34.0, 2.0)), rim = exp(-pow((in_ - 1.0) * 22.0, 2.0));
  vent = mix(vent, tints[1] * (0.35 + 0.75 * beat), inner_);
  vent = mix(vent, vec3(0.03) + tints[1] * 0.30 * pow(0.5 + 0.5 * cos(round_ - 2.4), 6.0), rim);
  float out_ = max(in_ - 1.0, 0.0), covered = smoothstep(1.05 + point, 1.05 - point, in_), here = smoothstep(0.006, 0.014, gate.z);
  vec3 beside = colour * (1.0 - 0.7 * exp(-out_ * 3.0)) + tints[2] * 0.10 * exp(-out_ * 2.2) * (0.4 + beat);
  return mix(colour, mix(beside, vent, covered), here);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * (0.0032 / (miss + 0.03) + 0.06 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
  return gate.w > 0.5 ? ventAhead(colour, at) : colour;
}
`;

// The eye looks up and to the side of the goal, into the body before it, and is close to it: with the goal in the middle half the picture is empty mist
const GAZE_LIST = [[-0.24, 0.16], [-0.26, 0.13], [-0.23, 0.17], [-0.26, 0.15], [-0.24, 0.13]];

// The cells in the order one flies through them
const WORLD_LIST = ["b0", "c16", "30", "21", "b4"];

// `parts.study` names one circle of kit/foldworld-circles.js to be seen alone, with no vent
export function buildQuiltcell(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const lookAt = (circle) => ({
    worlds: CIRCLES[circle].map((world, place) => ({...world, sideways: GAZE_LIST[place][0] - (isTall ? 0 : 0.10), lift: GAZE_LIST[place][1] - (isTall ? 0.06 : 0), lens: isTall ? 0.62 : 0.47})),
    hours: HOURS, pace: 2, hasWholeBodies: true, hasWallBehind: true, numbers: ["held", "sheer", "torn", "hush_", "breath"], glsl: QUILT,
    // one long breath takes eight seconds
    steer: ({t, over, woken}) => ({held: over[0], sheer: over[1], torn: over[2], hush_: 1 - woken, breath: Math.sin((t * Math.PI) / 4)}),
  });
  const alone = {...parts, study: null};
  return parts.study ? buildFoldScene(alone, lookAt(parts.study)) : buildGatedDive(alone, WORLD_LIST.map(lookAt));
}
