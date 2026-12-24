// How the horse of `twoskies` moves: each gait's steps, the joints that follow the hooves, and the poses of standing, drinking,
// leaping and floating. A hoof that stands moves back exactly as fast as the horse goes on, so none ever slides.
import {BONE, BONE_COUNT, JOINT} from "./twoskies-anatomy.js";

const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);
const lerp = (a, b, s) => a + (b - a) * s;

// `long`: the ground one full stride covers; `stance`: the share of it a hoof stands; offsets: fore left, fore right, hind left, hind right
export const GAITS = {
  walk: {long: 1.7, stance: 0.62, lift: 0.11, fold: 0.9, offsets: [0.25, 0.75, 0, 0.5]},
  trot: {long: 2.5, stance: 0.36, lift: 0.24, fold: 1.5, offsets: [0.5, 0, 0, 0.5]},
  gallop: {long: 4.8, stance: 0.23, lift: 0.4, fold: 1.9, offsets: [0.43, 0.57, 0, 0.12]},
};

// a turn about a joint in the plane the legs swing in: [cos, sin, x, y]
const still = () => [1, 0, 0, 0];
const turnAbout = (joint, angle) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c, s, joint[0] - c * joint[0] + s * joint[1], joint[1] - s * joint[0] - c * joint[1]];
};
const apply = (t, p) => [t[0] * p[0] - t[1] * p[1] + t[2], t[1] * p[0] + t[0] * p[1] + t[3]];
const chain = (a, b) => [a[0] * b[0] - a[1] * b[1], a[1] * b[0] + a[0] * b[1], a[0] * b[2] - a[1] * b[3] + a[2], a[1] * b[2] + a[0] * b[3] + a[3]];
// the turn that lays the resting bone from `a` to `b` onto `a2` towards `b2`
const lay = (a, b, a2, b2) => {
  const angle = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c, s, a2[0] - c * a[0] + s * a[1], a2[1] - s * a[0] - c * a[1]];
};

// two bones from `from` to `to`, the joint between them bent to the side `bend`
function solve(from, to, one, two, bend) {
  let dx = to[0] - from[0], dy = to[1] - from[1];
  let far = Math.hypot(dx, dy) || 0.001;
  const stretch = Math.min(1.22,Math.max(1, far / (one + two) * 1.002));
  const a = one * stretch, b = two * stretch;
  const reach = Math.max(Math.abs(a - b) + 0.02, Math.min(a + b - 0.001, far));
  dx *= reach / far; dy *= reach / far; far = reach;
  const angle = Math.atan2(dy, dx) + bend * Math.acos(Math.max(-1, Math.min(1, (a * a + far * far - b * b) / (2 * a * far))));
  const middle = [from[0] + Math.cos(angle) * a, from[1] + Math.sin(angle) * a];
  return [middle, [from[0] + dx, from[1] + dy]];
}
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// the front and the back edge of a hoof's sole, seen from the fetlock
const TOE = [0.134, -0.171], HEEL = [-0.004, -0.171];
const SOLE = 0.004;
const turnedX = ([x, y], angle) => Math.cos(angle) * x - Math.sin(angle) * y;
const turnedY = ([x, y], angle) => Math.sin(angle) * x + Math.cos(angle) * y;
// how high the fetlock must be so that no edge of the sole is under the ground
const restingOn = (angle) => SOLE - Math.min(turnedY(TOE, angle), turnedY(HEEL, angle));

// where one hoof is at the step `u` of its stride: how far before its middle the fetlock would be with a flat sole, how much farther
// the folded foot puts it, how high, and how the foot is folded. While it stands, its toe stays on one spot of the ground.
function step(gait, u, fore) {
  const {long, stance, lift, fold} = gait;
  const half = long * stance / 2;
  if (u < stance) {
    const share = u / stance;
    const angle = -0.95 * Math.pow(Math.max(0, share - 0.72) / 0.28, 2);
    return {x: half - long * u, over: TOE[0] - turnedX(TOE, angle), y: restingOn(angle), fold: angle, stands: true};
  }
  const v = (u - stance) / (1 - stance), v2 = v * v, v3 = v2 * v;
  const tangent = -long * (1 - stance);
  const x = (2 * v3 - 3 * v2 + 1) * -half + (v3 - 2 * v2 + v) * tangent + (-2 * v3 + 3 * v2) * half + (v3 - v2) * tangent;
  const rise = Math.pow(Math.sin(Math.PI * Math.pow(v, fore ? 0.8 : 0.9)), 1.1);
  const angle = -0.95 * (1 - v) * (1 - v) - fold * Math.sin(Math.PI * Math.min(1, v * 1.15)) * (fore ? 1 : 0.7);
  const carried = restingOn(0) + lift * rise * (fore ? 1.15 : 0.85);
  return {x, over: (TOE[0] - turnedX(TOE, -0.95)) * (1 - v) * (1 - v), y: Math.max(carried, restingOn(angle)), fold: angle, stands: false};
}

/**
 * The bones of one horse as turns [cos, sin, x, y].
 * state: {gait: "walk" | "trot" | "gallop" | "stand", phase, blend (a second gait and its share), head, neck (added turns), breath,
 *         leap: 0..1 a jump over its whole length, float: 0..1 no ground under it, rear}
 */
export function poseHorse(state, out) {
  const {gait = "stand", phase = 0, headTurn = 0, neck = 0, breath = 0, leap = -1, float = 0, turnOfHead = 0} = state;
  const run = GAITS[gait];
  out.stands ??= [false, false, false, false];    // which hooves carry weight now
  const cycle = frac(phase);
  let bob = 0, pitch = 0, flex = 0, nod = 0;
  if (gait === "walk") { bob = 0.022 * Math.cos(cycle * TAU * 2); nod = 0.09 * Math.sin(cycle * TAU * 2 + 0.6); pitch = 0.012 * Math.sin(cycle * TAU * 2); }
  if (gait === "trot") { bob = 0.05 * Math.cos(cycle * TAU * 2 + 0.9); nod = 0.03 * Math.sin(cycle * TAU * 2); }
  if (gait === "gallop") {
    bob = 0.075 * Math.cos((cycle - 0.87) * TAU) - 0.03;
    pitch = 0.085 * Math.sin((cycle - 0.02) * TAU);
    flex = 0.11 * Math.cos((cycle - 0.88) * TAU);
    nod = -0.16 * Math.sin((cycle - 0.12) * TAU);
  }
  // a leap: gathers, rises on its hind legs, tucks the fore legs, reaches down with them
  if (leap >= 0) pitch = leap < 0.25 ? lerp(0, 0.5, leap / 0.25) : lerp(0.5, -0.32, Math.min(1, (leap - 0.25) / 0.65));
  const body = chain([1, 0, 0, bob + breath * 0.008], turnAbout(JOINT.spine, pitch));
  const hips = chain(body, turnAbout(JOINT.spine, flex));
  const chest = chain(body, turnAbout(JOINT.spine, -flex * 0.45));
  out[BONE.hips] = hips;
  out[BONE.chest] = chest;
  const carried = gait === "gallop" ? -0.3 : gait === "trot" ? -0.04 : 0;
  const neckLow = chain(chest, turnAbout(JOINT.neckLow, carried + nod * 0.6 + neck * 0.66 - pitch * 0.4));
  const neckHigh = chain(neckLow, turnAbout(JOINT.neckHigh, nod * 0.25 + neck * 0.34));
  out[BONE.neckLow] = neckLow;
  out[BONE.neckHigh] = neckHigh;
  out[BONE.head] = chain(neckHigh, turnAbout(JOINT.poll, headTurn - carried * 0.55 - nod * 0.45 + turnOfHead));
  const speed = gait === "gallop" ? 1 : gait === "trot" ? 0.5 : 0.08;
  out[BONE.tail] = chain(hips, turnAbout(JOINT.tail, -0.75 * speed - 0.1 * Math.sin(cycle * TAU)));

  for (let leg = 0; leg < 4; leg += 1) {
    const fore = leg < 2, joint = fore ? JOINT.fore : JOINT.hind, parent = fore ? chest : hips;
    const [restX, restY] = joint.fetlock;
    let x = restX, y = restingOn(0), fold = 0, toe = restX + TOE[0], stands = leap < 0 && float === 0;
    if (run && leap < 0) {
      const u = frac(phase - run.offsets[leg]);
      const at = step(run, u, fore);
      const middle = restX + (gait === "gallop" ? (fore ? -0.02 : 0.16) : fore ? 0 : 0.06);
      x = middle + at.x + at.over;
      toe = middle + at.x + TOE[0];
      y = at.y;
      fold = at.fold;
      stands &&= at.stands;
      if (float > 0) { x = lerp(x, middle + at.x * 0.8, float); y += float * 0.12; }
    }
    out.stands[leg] = stands;
    // the ground under this hoof, which need not lie in the same plane as under the others
    if (state.footing) y += state.footing(toe, (leg % 2 ? 1 : -1) * joint.z);
    if (leap >= 0) {
      const gather = Math.sin(Math.PI * Math.min(1, leap / 0.3));
      const air = Math.min(1, Math.max(0, (leap - 0.15) / 0.3)), down = Math.min(1, Math.max(0, (leap - 0.6) / 0.35));
      const lead = leg % 2 ? 0.08 : -0.05;
      y = restY;
      if (fore) {
        x = restX + lerp(lerp(0, 0.3, air), 0.55, down) + lead;
        y = restY + lerp(lerp(0, 0.66, air), 0.05, down);
        fold = lerp(lerp(0, -2.0, air), 0, down);
      } else {
        x = restX + lerp(lerp(0.22 * gather, -0.55, air), 0.15, down) + lead;
        y = restY + lerp(lerp(0, 0.34, air), 0.18, down);
        fold = lerp(lerp(0, -1.2, air), -0.3, down);
      }
    }
    // the fetlock is found in the horse's frame, so the hoof stays on its place while the body rocks
    const pivot = apply(parent, joint.pivot);
    const swing = Math.atan2(y - pivot[1], x - pivot[0]) - Math.atan2(restY - joint.pivot[1], restX - joint.pivot[0]);
    const upper = chain(parent, turnAbout(joint.top, (fore ? 0.42 : 0.55) * swing - (fore ? pitch : pitch) * 0.3));
    const from = apply(upper, joint.mid);
    const [middle, end] = solve(from, [x, y], length(joint.mid, joint.low), length(joint.low, joint.fetlock), fore ? 1 : -1);
    const first = BONE.legs + leg * 4;
    out[first] = upper;
    out[first + 1] = lay(joint.mid, joint.low, from, middle);
    out[first + 2] = lay(joint.low, joint.fetlock, middle, end);
    const c = Math.cos(fold), s = Math.sin(fold);
    out[first + 3] = [c, s, end[0] - c * restX + s * restY, end[1] - s * restX - c * restY];
  }
  for (let k = 0; k < BONE_COUNT; k += 1) out[k] ??= still();
  return out;
}
