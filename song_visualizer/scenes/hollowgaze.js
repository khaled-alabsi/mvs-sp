// One dive without a cut over bodies of black soot, set with thousands of pale lenses, for any song. A ring of light burns in each lens at its own note and turns
// after the one who flies by. Come close, and the lens is clear: behind it lies a small lit room, and there is nobody in it. While the song is still, nearly all of
// them are dark. In the loudest stretches, in an order picked by chance: all of them stare at once, wide open; the soot turns to smoke and one sees the lit rooms
// hang in the bodies; or a storm of bars runs over them, as on a screen without a station. At the end one small plate with the name.
import * as THREE from "three";
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildGatedDive} from "../kit/foldworld-gates.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the light in the lenses, the second light
const HOURS = [
  [[0.003, 0.010, 0.016], [0.75, 0.95, 1.0], [0.35, 0.95, 0.85], [1.0, 0.22, 0.10]],
  [[0.014, 0.003, 0.012], [1.0, 0.75, 0.65], [1.0, 0.30, 0.42], [0.25, 0.65, 1.0]],
  [[0.006, 0.004, 0.022], [0.9, 0.85, 1.0], [0.62, 0.42, 1.0], [0.95, 0.85, 0.15]],
  [[0.004, 0.012, 0.005], [0.95, 1.0, 0.7], [0.70, 1.0, 0.18], [0.90, 0.12, 0.75]],
  [[0.016, 0.006, 0.002], [1.0, 0.85, 0.6], [1.0, 0.62, 0.14], [0.10, 0.80, 0.85]],
];

const GAZE = `
const float MANY = 3.0;            // so many lenses from the middle of a side of a body to its edge
const float WIDE = 0.36;          // a lens, measured in the width of its cell
const float DEEP = 1.25;           // how deep a room is, measured in the same way

// A place on a body told flat, on the side of the body that \`by\` lies on; third: which side
vec3 flatAt(vec3 v, vec3 by) {
  vec3 a = abs(by), p = a.x > a.y && a.x > a.z ? vec3(v.yz / v.x, sign(by.x)) : a.y > a.z ? vec3(v.zx / v.y, 2.0 * sign(by.y)) : vec3(v.xy / v.z, 3.0 * sign(by.z));
  return vec3(atan(p.xy) / 0.7853982 * MANY + 0.5, p.z);
}
// The lens nearest to a place: the middle of its cell, its own number, and how much room it has at the seams of the net
vec4 lensAt(vec3 flat_, float number) {
  float shift = 0.5 * mod(floor(flat_.y), 2.0);
  vec2 cell = floor(vec2(flat_.x + shift, flat_.y));
  float name = chance2(cell + flat_.z * 17.0 + number * 5.3);
  vec2 middle = cell + 0.5 - vec2(shift, 0.0) + 0.07 * vec2(sin(name * 40.0), cos(name * 71.0)), side = abs(flat_.xy - 0.5) / MANY;
  return vec4(middle, name, smoothstep(1.0, 0.93, max(side.x, side.y)));
}
float wideOf(vec4 lens_) { return WIDE * (0.62 + 0.38 * fract(lens_.z * 7.0)) * lens_.w; }

// Only dug in: the rims stand as high as the smooth body, the soot between them lies lower, the lenses swell a little out of their rims
float relief(vec3 on, float number) {
  vec3 at = flatAt(on, on);
  vec4 lens_ = lensAt(at, number);
  float wide = wideOf(lens_), far = length(at.xy - lens_.xy) / max(wide, 0.02);
  float rim = exp(-pow((far - 1.12) * 7.0, 2.0)) * lens_.w, ball = 1.0 - smoothstep(0.0, 1.05, far);
  float soot = 0.030 + 0.012 * (soft(on * 13.0 + number * 3.0) - 0.5) + 0.006 * (soft(on * 41.0) - 0.5);
  return mix(soot, 0.022 - 0.014 * ball, smoothstep(1.10, 1.0, far) * lens_.w) - 0.024 * rim;
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.1 + vec3(time * 0.04, 2.0, 0.0)) * 0.4;
  // Far off in the mist hang rings of light, half seen, that go out when one looks for them
  vec3 q = rd * 9.0 + 0.7 * sin(rd.yzx * 4.0 + time * 0.05), cell = floor(q), in_ = fract(q) - 0.5;
  float name = chance2(cell.xy + cell.z * 31.0), ring = exp(-pow((length(in_) - 0.20 - 0.08 * name) * 26.0, 2.0)) * step(0.62, name);
  return tints[0] * (0.4 + 4.8 * bank * bank) + tints[2] * 0.09 * pow(bank, 3.0) + mix(tints[2], tints[3], step(0.86, name)) * ring * smoothstep(0.35, 0.7, bank) * (0.05 + 0.22 * bands[int(floor(name * 63.0))]);
}

// What stands behind a lens: a round room, its wall in ribs, lit by one lamp ring on its last wall. in_: the place on the lens, 1 at its edge; go: how far the look
// moves sideways while it goes in by the lens's own width
vec3 roomAt(vec2 in_, vec2 go, vec3 light, vec3 other, float loud, float name) {
  float a = dot(go, go) + 1e-5, b = dot(in_, go), c = dot(in_, in_) - 1.0, meet = (-b + sqrt(max(b * b - a * c, 0.0))) / a, last = DEEP / WIDE * (0.7 + 0.6 * name);
  if (meet < last) {
    float rib = pow(0.5 + 0.5 * cos(meet * 9.0), 6.0), lit = exp(-(last - meet) * 1.1);
    return light * lit * (0.10 + 0.55 * loud) * (0.35 + 0.65 * rib) + other * 0.05 * exp(-meet * 2.0) * rib;
  }
  vec2 end = in_ + go * last;
  float far = length(end), lamp = exp(-pow((far - 0.55) * 9.0, 2.0));
  return light * (0.05 + 0.18 * loud) * (1.0 - 0.5 * far) + mix(light, vec3(1.0), 0.45) * lamp * (0.25 + 1.6 * loud);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.5, smoothstep(0.5, 2.0, reach));
  vec3 at = flatAt(on, on);
  vec4 lens_ = lensAt(at, number);
  float wide = max(wideOf(lens_), 0.02), name = lens_.z;
  vec2 in_ = (at.xy - lens_.xy) / wide;
  float far = length(in_), glass = smoothstep(1.03, 0.97, far) * lens_.w;

  // How the look runs over the lens, found one small step further on along the body
  vec3 along = s.rd + s.n * s.seen;
  map(s.p + along * 0.02 * reach, 0.002 * reach);
  vec2 go = level == number ? (flatAt(own, on).xy - at.xy) / 0.02 : vec2(0.0);
  own = on; level = number; thick = reach;
  go *= 0.16 / max(s.seen, 0.25);
  go /= max(1.0, length(go) / 2.2);

  float note = bands[int(floor(name * 63.0))], awake = mix(0.35 + 1.4 * step(0.80, fract(name * 13.0)), 1.0, 1.0 - hush_);
  float loud = min((0.10 + 0.16 * hush_ + 1.5 * note * note + 0.45 * s.wave) * awake + 0.9 * staring * (0.6 + 0.6 * beat), 1.6);
  if (storm > 0.01) {
    float row = floor(at.y * 9.0 + time * 7.0), bar = chance2(vec2(row, floor(time * 5.0) + lens_.x * 3.0));
    loud = mix(loud, 0.10 + 1.5 * bar * bar * (0.5 + 0.5 * high), storm);
  }
  vec3 light = mix(tints[2], tints[3], step(0.80, fract(name * 5.0)) * 0.9), other = mix(tints[3], tints[2], step(0.80, fract(name * 5.0)));

  // The soot: it swallows the light, and only its edge against the mist glows
  float grain = soft(on * 60.0 + number * 7.0), rim = exp(-pow((far - 1.12) * 8.0, 2.0)) * lens_.w, shine = max(dot(r, sun), 0.0);
  vec3 colour = vec3(0.010, 0.010, 0.013) * (0.5 + 1.6 * s.key) * (0.6 + 0.8 * grain) + sky(r) * (0.10 + 0.9 * pow(away, 3.0)) * s.open_;
  colour += filmOf(0.6 * s.seen + 0.18 * number + 0.2 * soft(on * 2.0)) * (0.12 * pow(away, 4.0) + 0.05 * s.key * pow(shine, 6.0)) * s.open_;
  // The glow ends before the seam of the cell, or the seams show as squares of light
  vec2 off = abs(at.xy - lens_.xy);
  float inside = smoothstep(0.43, 0.30, max(off.x, off.y));
  colour += light * exp(-max(far - 1.0, 0.0) * 3.2) * (0.02 + 0.16 * loud) * (0.4 + 0.6 * s.open_) * lens_.w * inside;
  // The rim: a ring of dark metal
  colour += rim * (filmOf(0.5 * s.seen + 0.3 * name + 0.1 * number) * (0.05 + 0.40 * s.key) + tints[1] * pow(shine, 40.0) * 0.8 + light * 0.22 * loud);
  // Smoke: the soot lets the rooms through
  if (smoky > 0.01) {
    vec3 haze = vec3(0.0);
    for (int i = 1; i <= 2; i++) {
      float f = float(i);
      vec3 deep = flatAt(on, on) + vec3(go * wide * 1.6 * f, 0.0);
      vec4 next = lensAt(deep, number + 9.0 * f);
      float ring = length(deep.xy - next.xy) / max(wideOf(next), 0.02), play = bands[int(floor(next.z * 63.0))];
      haze += mix(i == 1 ? tints[3] : tints[2], tints[1], 0.15) * (exp(-pow((ring - 0.8) * 5.0, 2.0)) + 0.18 * smoothstep(1.0, 0.0, ring)) * (0.12 + 1.1 * play * play) / f;
    }
    colour = mix(colour, colour * 0.6 + haze * (0.3 + 0.7 * s.seen), smoky);
  }

  // The lens. From afar it is milk with a ring of light that turns after the eye; close by it is clear, and the room behind it is empty
  float near = max(smoothstep(0.18, 0.55, reach) * s.fine, 0.0);
  vec2 turned = -go * 0.32 / max(1.0, length(go) * 0.32 / 0.38);
  float open_ = 0.30 + 0.16 * note + 0.22 * staring, look = length(in_ - turned);
  float ring = exp(-pow((look - open_) * mix(9.0, 6.0, staring), 2.0)), hole = smoothstep(open_, open_ * 0.55, look);
  // Fine threads run through the ring from its dark middle outwards, as in an iris: without them the lens looks like a loudspeaker
  float round_ = atan(in_.y - turned.y, in_.x - turned.x), thread = 0.5 + 0.25 * sin(round_ * 23.0 + name * 40.0 + look * 5.0) + 0.25 * sin(round_ * 37.0 - name * 90.0);
  ring *= mix(1.0, 0.25 + 1.15 * thread, smoothstep(0.1, 0.5, s.fine));
  vec3 milk = (tints[1] * 0.05 + light * 0.05) * (0.4 + 0.6 * s.open_) * (1.0 - 0.6 * far) + mix(light, vec3(1.0), 0.30 * loud) * ring * (0.10 + 1.7 * loud) * (1.0 - 0.8 * hole);
  vec3 room = roomAt(in_, go * 1.3, light, other, loud, name);
  vec3 lens3 = mix(milk, room + ring * light * 0.10 * loud, near * (1.0 - 0.75 * staring));
  lens3 = mix(lens3 * (1.0 - 0.5 * pow(away, 3.0)), sky(r) * 2.0, 0.10 + 0.6 * pow(away, 4.0)) + tints[1] * (pow(shine, 120.0) * 1.6 + pow(shine, 18.0) * 0.06) * smoothstep(0.0, 0.2, s.key);
  colour = mix(colour, lens3 * calm, glass);

  // Far bodies: only their lights are left
  vec3 far_ = light * (0.03 + 0.16 * loud) * (0.4 + 0.6 * s.open_) + tints[0];
  colour = mix(far_, colour, smoothstep(0.0, 0.7, s.fine));
  colour = veined(s, colour, light * 0.8, tints[1], 9.0);
  colour += tints[1] * (0.02 + 0.40 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_ * calm;
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}

// The great eye one flies through: its pupil is the way into the next world. Its iris plays the song, the deep sounds at the foot and the high ones at the top, and the
// light climbs from the pupil outwards as far as each sound is loud
vec3 eyeAhead(vec3 colour, vec2 at) {
  vec2 off = (at - gate.xy) / gate.z;
  float far = length(off), point = 2.0 / size.y / gate.z;
  if (gate.w > 1.5) return colour * (1.0 - smoothstep(0.84, 1.0, far));
  float round_ = atan(off.x, -off.y), in_ = (far - 1.0) / 0.95, note = bands[int(min(abs(round_) / 3.1415927 * 64.0, 63.0))];
  float bend = soft(vec3(off * 2.6, time * 0.15)), thread = 0.5 + 0.3 * sin(round_ * 71.0 + bend * 7.0 + in_ * 4.0) + 0.2 * sin(round_ * 137.0 - bend * 9.0 - in_ * 6.0);
  thread = mix(0.5, thread, smoothstep(0.05, 0.02, point));
  float high_ = 0.12 + 1.05 * note, lit = smoothstep(high_ + 0.10, high_ - 0.10, in_);
  vec3 iris = mix(tints[2], tints[3], 0.85 * smoothstep(0.42, 0.12, in_ + 0.2 * bend)) * (0.05 + thread * thread * (0.16 + 1.9 * lit * (0.4 + note)));
  iris += tints[1] * exp(-pow((in_ - 0.07) * 26.0, 2.0)) * (0.20 + 0.8 * beat);
  iris *= smoothstep(0.0, 0.06, in_) * smoothstep(1.02, 0.80, in_);
  float out_ = max(in_ - 1.0, 0.0), covered = smoothstep(1.0 + point, 1.0 - point, in_), here = smoothstep(0.006, 0.014, gate.z);
  vec3 beside = colour * (1.0 - 0.7 * exp(-out_ * 3.0)) + tints[2] * 0.10 * exp(-out_ * 2.2) * (0.4 + beat);
  return mix(colour, mix(beside, iris, covered), here);
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * (0.0032 / (miss + 0.03) + 0.06 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
  return gate.w > 0.5 ? eyeAhead(colour, at) : colour;
}
`;

// The eye looks up and to the side of the goal, into the body before it, and is close to it: with the goal in the middle half the picture is empty mist
const GAZE_LIST = [[-0.42, 0.24], [-0.45, 0.20], [-0.40, 0.26], [-0.44, 0.24], [-0.42, 0.20]];

// The worlds behind the great eyes, in the order one flies through them: a ball, a swarm of rings, the inside of a hollow, a tower of blocks, a chain of balls, a nest of balls
const WORLD_LIST = ["b4", "c27", "15", "c21", "21", "b6"];

// `parts.study` names one circle of kit/foldworld-circles.js to be seen alone, with no great eye
export function buildHollowgaze(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const lookAt = (circle) => ({
    worlds: CIRCLES[circle].map((world, place) => ({...world, sideways: GAZE_LIST[place][0] - (isTall ? 0 : 0.10), lift: GAZE_LIST[place][1] - (isTall ? 0.06 : 0), lens: isTall ? 0.62 : 0.47})),
    hours: HOURS, pace: 2, hasWholeBodies: true, numbers: ["staring", "smoky", "storm", "hush_"], glsl: GAZE,
    steer: ({over, woken}) => ({staring: over[0], smoky: over[1], storm: over[2], hush_: 1 - woken}),
  });
  const alone = {...parts, study: null};
  return parts.study ? buildFoldScene(alone, lookAt(parts.study)) : buildGatedDive(alone, WORLD_LIST.map(lookAt));
}
