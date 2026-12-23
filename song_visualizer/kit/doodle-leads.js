// The two who dance through the whole song: he is a bean with two left shoes, one much too big; she is a teapot on springs. She leads, he
// stumbles, and in the last chorus his stumble is the best move of all. A figure stands at (0, 0) on the ground, about 300 high, y down.
import {round} from "./doodle-pen.js";
import {clamp, mix, smooth} from "./song.js";

// 1. The poses and moves. Hands are [x, y] from the body's middle, feet [x, lift, turn of the shoe]
const STAND = {x: 0, y: 0, tilt: 0, sx: 1, sy: 1, turn: 1, rot: 0, lh: [-108, 34], rh: [108, 34], lf: [-48, 0, 0], rf: [46, 0, 0], eyes: "dot", mouth: "smile", steam: 0};
const key = (changes) => ({...STAND, ...changes});
const flip = (one) => ({...one, x: -one.x, tilt: -one.tilt, lh: [-one.rh[0], one.rh[1]], rh: [-one.lh[0], one.lh[1]], lf: [-one.rf[0], one.rf[1], -one.rf[2]], rf: [-one.lf[0], one.lf[1], -one.lf[2]]});

const stepOut = key({x: -38, tilt: -0.12, lf: [-92, 0, -0.1], rf: [10, 26, 0.35], lh: [-118, -28], rh: [72, -58], eyes: "happy"});
const stepIn = key({x: -14, y: 8, sy: 0.96, lf: [-50, 0, 0], rf: [40, 0, 0]});
const point = key({x: 22, tilt: 0.2, lf: [-70, 0, -0.2], rf: [66, 0, 0], rh: [118, -138], lh: [-58, 42], mouth: "grin"});
const pointLow = key({x: -20, tilt: -0.17, y: 14, sy: 0.93, lf: [-70, 0, -0.2], rf: [66, 0, 0], rh: [-52, 66], lh: [-66, 40]});
const twistA = key({x: 16, tilt: 0.24, y: 20, sy: 0.9, lf: [-40, 0, 0.3], rf: [52, 0, 0.3], lh: [-122, -8], rh: [52, 8], eyes: "happy"});
const crouch = key({y: 42, sy: 0.78, sx: 1.16, lf: [-66, 0, -0.1], rf: [66, 0, 0.1], lh: [-96, 58], rh: [96, 58], mouth: "wavy"});
const leap = key({y: -104, sy: 1.14, sx: 0.9, lf: [-72, 74, -0.5], rf: [78, 88, 0.6], lh: [-100, -132], rh: [100, -132], mouth: "o", eyes: "happy"});
const kickUp = key({x: -30, tilt: -0.3, lf: [-52, 0, 0], rf: [138, 116, -0.9], lh: [-126, -66], rh: [66, -84], mouth: "grin"});
const kickSet = key({x: 6, y: 18, sy: 0.92, rf: [20, 30, 0.6], lh: [-86, 4], rh: [86, 4]});
const spinA = key({turn: 1, lh: [-132, -26], rh: [132, -26], lf: [-18, 0, 0], rf: [34, 40, 0.4], mouth: "grin"});
const spinEdge = key({turn: 0.12, sy: 1.08, y: -18, lh: [-44, -80], rh: [44, -80], lf: [-10, 0, 0], rf: [14, 46, 0]});
const spinBack = key({turn: -1, lh: [-132, -26], rh: [132, -26], lf: [-18, 0, 0], rf: [34, 40, 0.4], mouth: "o"});
const clapUp = key({x: -18, tilt: -0.14, lh: [-12, -142], rh: [10, -142], lf: [-70, 0, -0.2], rf: [30, 0, 0], eyes: "happy", mouth: "grin"});
const clapDown = key({y: 24, sy: 0.88, sx: 1.08, lh: [-84, 52], rh: [84, 52], lf: [-70, 0, -0.2], rf: [30, 0, 0]});
const lunge = key({x: 56, y: 36, tilt: 0.3, sy: 0.92, lf: [-106, 0, -0.3], rf: [84, 0, 0.1], lh: [-134, -20], rh: [128, -46], mouth: "tongue"});
const wiggle = key({x: 26, sx: 1.12, sy: 0.92, tilt: -0.22, lh: [-56, 44], rh: [56, 44], eyes: "closed", mouth: "o", steam: 1});
const flail = key({x: 40, y: -12, tilt: 0.62, lh: [-60, -138], rh: [132, 46], lf: [-30, 0, 0.1], rf: [116, 72, 0.9], eyes: "wide", mouth: "o"});
const flailBack = key({x: -36, y: 6, tilt: -0.56, lh: [-134, 40], rh: [58, -140], lf: [-112, 66, -0.9], rf: [34, 0, -0.1], eyes: "dizzy", mouth: "wavy"});
const toe = key({x: -34, y: -30, tilt: -0.22, rf: [34, 104, -0.6], lf: [-40, 0, 0], rh: [40, 74], lh: [-112, -74], eyes: "wide", mouth: "o", steam: 1});
const millA = key({lh: [-40, -146], rh: [122, 58], tilt: -0.1, lf: [-76, 0, -0.1], rf: [74, 0, 0.1]});
const shimmy = key({y: 30, sy: 0.88, tilt: 0.14, lh: [-124, -44], rh: [124, -4], lf: [-72, 0, -0.1], rf: [72, 0, 0.1], eyes: "closed", mouth: "grin"});
const wheel = (rot) => key({rot, y: -70, lh: [-138, -72], rh: [138, -72], lf: [-98, 40, -0.4], rf: [98, 40, 0.4], eyes: "happy", mouth: "grin", sy: 1.05});
const hug = key({x: 34, tilt: 0.13, rh: [132, -16], lh: [40, 30], eyes: "closed", mouth: "smile", lf: [-34, 0, 0], rf: [46, 0, 0]});

export const MOVES = [
  {name: "step", keys: [stepOut, stepIn, flip(stepOut), flip(stepIn)]},
  {name: "point", keys: [point, pointLow]},
  {name: "twist", keys: [twistA, flip(twistA)]},
  {name: "jump", keys: [crouch, leap]},
  {name: "kick", keys: [kickSet, kickUp, kickSet, flip(kickUp)]},
  {name: "spin", keys: [spinA, spinEdge, spinBack, spinEdge]},
  {name: "clap", keys: [clapUp, clapDown, flip(clapUp), clapDown]},
  {name: "slide", keys: [lunge, stepIn, flip(lunge), flip(stepIn)]},
  {name: "wiggle", keys: [wiggle, flip(wiggle)]},
  {name: "stumble", keys: [flail, flailBack, flail, crouch]},
  {name: "toe", keys: [toe, stepIn, flip(toe), flip(stepIn)]},
  {name: "mill", keys: [millA, clapUp, flip(millA), clapDown]},
  {name: "shimmy", keys: [shimmy, flip(shimmy)]},
  {name: "cartwheel", keys: [wheel(0), wheel(Math.PI / 2), wheel(Math.PI), wheel(Math.PI * 1.5)]},
  {name: "hug", keys: [hug]},
];
export const MOVE = Object.fromEntries(MOVES.map(({name}, number) => [name, number]));

const mixPair = (one, two, share) => one.map((value, place) => mix(value, two[place], share));

// The pose at a beat (its number and the share of it that has passed): squashed where it lands, stretched in the air
export function readPose(beat, move) {
  const {keys} = MOVES[move];
  const number = Math.floor(beat);
  const share = beat - number;
  const at = (place) => keys[((place % keys.length) + keys.length) % keys.length];
  const [one, two] = [at(number), at(number + 1)];
  const eased = smooth(0.18, 0.96, share);
  const made = {};
  for (const name of ["x", "y", "tilt", "sx", "sy", "turn", "steam"]) made[name] = mix(one[name], two[name], eased);
  for (const name of ["lh", "rh", "lf", "rf"]) made[name] = mixPair(one[name], two[name], eased);
  made.rot = one.rot + (((two.rot - one.rot + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * eased;
  made.eyes = eased < 0.5 ? one.eyes : two.eyes;
  made.mouth = eased < 0.5 ? one.mouth : two.mouth;
  const impact = Math.exp(-share * 8);
  made.sy *= 1 - 0.15 * impact;
  made.sx *= 1 + 0.12 * impact;
  made.y += 14 * impact;

  return made;
}

// 2. The parts both share
function drawFace(pen, x, y, gap, {eyes, mouth}, ink, lashes) {
  for (const side of [-1, 1]) {
    const at = x + side * gap;
    if (eyes === "happy") pen.line([[at - 11, y + 4], [at, y - 8], [at + 11, y + 4]], {colour: ink, width: 6, pool: false});
    else if (eyes === "closed") pen.line([[at - 11, y - 2], [at, y + 5], [at + 11, y - 2]], {colour: ink, width: 6, pool: false});
    else if (eyes === "dizzy") pen.line(Array.from({length: 18}, (_, number) => [at + Math.cos(number * 0.75) * number * 0.75, y + Math.sin(number * 0.75) * number * 0.75]), {colour: ink, width: 3.5, over: 0});
    else if (eyes === "wide") {
      pen.line(round(at, y, 14, 16, {seed: side + 3, lumps: 0.05}), {colour: ink, width: 4.5});
      pen.dot(at + 2, y + 2, 5, ink);
    } else pen.dot(at, y, 8, ink);
    if (lashes && eyes !== "dizzy") for (const lean of [0.5, 1.05]) pen.line([[at + side * 8, y - 8], [at + side * (8 + Math.sin(lean) * 15), y - 8 - Math.cos(lean) * 15]], {colour: ink, width: 3.5, over: 0.4});
  }
  const low = y + 30;
  if (mouth === "o") pen.line(round(x + 3, low + 4, 10, 13, {seed: 5}), {colour: ink, width: 5});
  else if (mouth === "grin") {
    pen.fill([[x - 24, low - 4], [x, low + 1], [x + 25, low - 5], [x + 14, low + 19], [x - 9, low + 20]], "#7a2233", {shift: 1});
    pen.line([[x - 26, low - 5], [x, low + 1], [x + 27, low - 6], [x + 15, low + 19], [x - 8, low + 21], [x - 24, low - 3]], {colour: ink, width: 5});
  } else if (mouth === "wavy") pen.line([[x - 20, low + 4], [x - 9, low - 3], [x + 2, low + 6], [x + 13, low - 2], [x + 22, low + 4]], {colour: ink, width: 5});
  else if (mouth === "tongue") {
    pen.line([[x - 20, low - 2], [x - 3, low + 10], [x + 20, low - 3]], {colour: ink, width: 5});
    pen.fill([[x + 1, low + 7], [x + 14, low + 4], [x + 13, low + 20], [x + 5, low + 21]], "#ef6f86", {shift: 0});
    pen.line([[x + 1, low + 8], [x + 4, low + 20], [x + 12, low + 21], [x + 15, low + 3]], {colour: ink, width: 4});
  } else pen.line([[x - 18, low - 2], [x - 2, low + 9], [x + 19, low - 4]], {colour: ink, width: 5});
}

// A noodle of an arm and a mitten
function drawArm(pen, from, to, side, ink, skin) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(dx, dy) || 1;
  const bend = Math.max(12, 120 - long) * 0.55 + 10;
  const elbow = [(from[0] + to[0]) / 2 + (-dy / long) * bend * -side, (from[1] + to[1]) / 2 + (dx / long) * bend * -side];
  pen.line([from, elbow, to], {colour: ink, width: 7});
  const way = Math.atan2(to[1] - elbow[1], to[0] - elbow[0]);
  const at = (along, across) => [to[0] + Math.cos(way) * along - Math.sin(way) * across, to[1] + Math.sin(way) * along + Math.cos(way) * across];
  const mitten = [at(-3, -10), at(12, -15), at(26, -9), at(27, 4), at(16, 14), at(-2, 10)];
  pen.fill(mitten, skin, {shift: 2});
  pen.line([at(-3, -10), at(12, -15), at(26, -9), at(27, 4), at(16, 14), at(-2, 10), at(-4, 2)], {colour: ink, width: 5});
  pen.line([at(7, -13), at(9, -27), at(17, -25), at(17, -13)], {colour: ink, width: 4.5});        // the thumb
  pen.line([at(27, -3), at(15, -2)], {colour: ink, width: 3.5, over: 0.3});
}

// A left shoe, its toe to the right; `size` 1 is small
function drawShoe(pen, x, y, size, angle, ink, fill) {
  const at = ([px, py]) => [x + (px * Math.cos(angle) - py * Math.sin(angle)) * size, y + (px * Math.sin(angle) + py * Math.cos(angle)) * size];
  const outline = [[-21, -26], [-27, -8], [-24, 7], [-5, 10], [22, 9], [45, 8], [57, -4], [52, -19], [35, -23], [19, -16], [6, -19], [2, -28]].map(at);
  pen.fill(outline, fill, {shift: 4});
  pen.line([...outline, outline[0]], {colour: ink, width: 6});
  pen.line([[-25, 0], [-2, 2], [26, 2], [55, -2]].map(at), {colour: ink, width: 4});           // the sole
  pen.line([[36, -22], [32, -11], [34, -1]].map(at), {colour: ink, width: 3.5});               // the toe cap
  for (const lace of [4, 15]) {
    pen.line([[lace - 4, -22], [lace + 6, -12]].map(at), {colour: ink, width: 3, over: 0.8});
    pen.line([[lace + 6, -22], [lace - 3, -12]].map(at), {colour: ink, width: 3, over: 0.8});
  }
}

// 3. He: a bean with three hairs and two left shoes
function drawBean(pen, pose, look) {
  const {ink, heFill, heShoe} = look;
  const cx = pose.x;
  const cy = -178 + pose.y;
  const turnBy = (px, py) => [cx + px * Math.cos(pose.tilt) * pose.sx - py * Math.sin(pose.tilt) * pose.sy, cy + px * Math.sin(pose.tilt) * pose.sx + py * Math.cos(pose.tilt) * pose.sy];

  for (const [foot, hipX, size] of [[pose.lf, -26, 0.95], [pose.rf, 24, 1.9]]) {
    const ankle = [foot[0], -foot[1] - 30 * Math.min(1.4, size)];
    const hip = turnBy(hipX, 76);
    const knee = [(hip[0] + ankle[0]) / 2 + hipX * 0.9, (hip[1] + ankle[1]) / 2 - 4];
    pen.line([hip, knee, ankle], {colour: ink, width: 7});
    drawShoe(pen, foot[0], -foot[1] - 10 * size, size, foot[2], ink, heShoe);
  }
  const bean = Array.from({length: 17}, (_, number) => {
    const angle = -1.7 + (number / 15) * Math.PI * 2;
    const dent = 1 - 0.19 * Math.exp(-((Math.atan2(Math.sin(angle - 2.9), Math.cos(angle - 2.9))) ** 2) * 3);
    return turnBy(Math.cos(angle) * 68 * dent + Math.sin(angle * 2) * 4, Math.sin(angle) * 92 + (number > 15 ? 4 : 0));
  });
  drawArm(pen, turnBy(-60, 6), [cx + pose.lh[0], cy + pose.lh[1]], -1, ink, heFill);
  pen.fill(bean, heFill);
  pen.hatch([turnBy(-55, 26), turnBy(-25, 62), turnBy(14, 86), turnBy(-30, 84), turnBy(-58, 56)], {gap: 11, colour: ink, width: 2.5});
  pen.line(bean, {colour: ink, width: 7.5});
  const [fx, fy] = turnBy(13, -36);
  drawFace(pen, fx, fy, 19, pose, ink, false);
  for (const [lean, tall] of [[-0.6, 26], [0.05, 38], [0.7, 30]]) {
    const root = turnBy(6 + lean * 9, -91);
    const tip = turnBy(6 + lean * 34 + 6, -91 - tall);
    pen.line([root, [(root[0] + tip[0]) / 2 - 5, (root[1] + tip[1]) / 2], tip], {colour: ink, width: 4.5});
  }
  drawArm(pen, turnBy(62, 4), [cx + pose.rh[0], cy + pose.rh[1]], 1, ink, heFill);
}

// 4. She: a teapot with lashes, on two springs
function drawSpring(pen, from, to, ink) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / long, dy / long];
  const turns = 5;
  const spotList = Array.from({length: turns * 8 + 1}, (_, number) => {
    const share = number / (turns * 8);
    const round_ = share * turns * Math.PI * 2;
    const ahead = share * long - Math.sin(round_) * 7;
    const aside = (1 - Math.cos(round_)) * 17 - 17;
    return [from[0] + ux * ahead - uy * aside, from[1] + uy * ahead + ux * aside];
  });
  pen.line(spotList, {colour: ink, width: 5, over: 0.4});
}

function drawTeapot(pen, pose, look) {
  const {ink, sheFill, sheShoe} = look;
  const cx = pose.x;
  const cy = -184 + pose.y;
  const turnBy = (px, py) => [cx + px * Math.cos(pose.tilt) * pose.sx - py * Math.sin(pose.tilt) * pose.sy, cy + px * Math.sin(pose.tilt) * pose.sx + py * Math.cos(pose.tilt) * pose.sy];
  const all = (list) => list.map(([px, py]) => turnBy(px, py));

  for (const [foot, hipX] of [[pose.lf, -30], [pose.rf, 30]]) {
    const ankle = [foot[0], -foot[1] - 22];
    drawSpring(pen, turnBy(hipX, 62), ankle, ink);
    const at = ([px, py]) => [foot[0] + px * Math.cos(foot[2]) - py * Math.sin(foot[2]), -foot[1] - 10 + px * Math.sin(foot[2]) + py * Math.cos(foot[2])];
    const slipper = [[-20, -10], [-21, 5], [2, 10], [28, 9], [33, -2], [19, -9], [2, -4]].map(at);
    pen.fill(slipper, sheShoe, {shift: 3});
    pen.line([...slipper, slipper[0]], {colour: ink, width: 5});
    pen.line([[2, -5], [-9, -17], [-10, -4], [2, -6], [13, -18], [15, -5], [3, -5]].map(at), {colour: ink, width: 3.5});      // its bow
  }
  drawArm(pen, turnBy(-72, 14), [cx + pose.lh[0], cy + pose.lh[1]], -1, ink, sheFill);
  // The handle, the spout, the round belly and the lid
  pen.line(all([[-70, -34], [-112, -44], [-124, -8], [-108, 24], [-74, 30]]), {colour: ink, width: 16});
  pen.line(all([[-70, -34], [-110, -43], [-122, -8], [-106, 23], [-74, 30]]), {colour: sheFill, width: 8, over: 0, pool: false});
  const spout = all([[66, 10], [94, -2], [108, -34], [124, -52], [138, -48], [124, -28], [110, 12], [76, 36]]);
  pen.fill(spout, sheFill);
  pen.line(spout, {colour: ink, width: 6});
  const belly = all(round(0, 0, 84, 68, {seed: 8, lumps: 0.025, count: 15}));
  pen.fill(belly, sheFill);
  pen.hatch(all([[40, -50], [74, -18], [78, 18], [52, 48], [68, 6], [58, -24]]), {gap: 10, colour: ink, width: 2.5});
  pen.line(belly, {colour: ink, width: 7.5});
  const lid = all([[-44, -62], [-28, -83], [2, -91], [32, -83], [46, -61]]);
  pen.fill(lid, sheShoe, {shift: 3});
  pen.line(lid, {colour: ink, width: 6});
  pen.line(all([[-55, -57], [-18, -65], [22, -65], [56, -57]]), {colour: ink, width: 6.5});
  const knob = all(round(2, -103, 13, 12, {seed: 12}));
  pen.fill(knob, sheShoe, {shift: 2});
  pen.line(knob, {colour: ink, width: 5});
  const [fx, fy] = turnBy(5, -20);
  drawFace(pen, fx, fy, 23, pose, ink, true);
  for (const side of [-1, 1]) for (const step of [0, 1, 2]) pen.line(all([[side * 46 + step * 9 - 11, 14], [side * 46 + step * 9 - 4, 2]]), {colour: sheShoe, width: 4, over: 0.3});
  if (pose.steam > 0.3) {
    const [sx, sy] = turnBy(134, -60);
    pen.line([[sx, sy], [sx + 16, sy - 20], [sx + 2, sy - 38], [sx + 22, sy - 56], [sx + 12, sy - 76]], {colour: ink, width: 4});
    pen.line(round(sx + 30, sy - 92, 15, 12, {seed: 2, lumps: 0.2}), {colour: ink, width: 4});
  }
  drawArm(pen, turnBy(70, 22), [cx + pose.rh[0], cy + pose.rh[1]], 1, ink, sheFill);
}

// One of the two, standing at (x, y) in the context's measure, `size` times as large
export function drawLead(pen, who, pose, {x, y, size = 1, look, mirror = 1}) {
  const context = pen.context;
  context.save();
  context.translate(x, y);
  context.scale(size * mirror, size);
  if (pose.rot) {
    context.translate(pose.x, -175 + pose.y);
    context.rotate(pose.rot);
    context.translate(-pose.x, 175 - pose.y);
  }
  const turn = Math.sign(pose.turn) * Math.max(0.12, Math.abs(pose.turn));
  context.translate(pose.x, 0);
  context.scale(turn, 1);
  context.translate(-pose.x, 0);
  if (who === "he") drawBean(pen, pose, look);
  else drawTeapot(pen, pose, look);
  context.restore();
}

// Which move each does in a block of eight beats. She leads: he does hers a little wrong, until the end, where his stumble wins
export function chooseMoves(block, {isLast = false, isCalm = false} = {}) {
  if (isCalm) return [MOVE.hug, MOVE.hug];
  const calm = [MOVE.step, MOVE.clap, MOVE.twist, MOVE.shimmy, MOVE.point, MOVE.wiggle];
  const wild = [MOVE.jump, MOVE.kick, MOVE.spin, MOVE.slide, MOVE.mill, MOVE.point, MOVE.twist];
  const list = isLast ? wild : block % 2 ? wild : calm;
  const hers = list[Math.floor(Math.abs(Math.sin(block * 12.9898) * 43758.5453) % 1 * list.length)];
  if (isLast) return [block % 3 === 2 ? MOVE.spin : MOVE.cartwheel, block % 2 ? hers : MOVE.clap];
  const his = block % 3 === 0 ? MOVE.stumble : block % 5 === 4 ? MOVE.toe : hers;

  return [his, his === MOVE.toe ? MOVE.toe : hers];
}

export const landShare = (beat) => clamp(Math.exp(-(beat - Math.floor(beat)) * 7));
