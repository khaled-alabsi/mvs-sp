// How the hare of `firehare` moves. A pose is a small set of numbers (the spine, the head, the ears, where each paw is), so any two of
// them can be mixed; the legs are then bent to reach their paws. A paw that stands goes back exactly as fast as the hare goes on.
import * as THREE from "three";
import {BONE, BONE_COUNT, JOINT} from "./firehare-body.js";
import {mix, smooth} from "./song.js";

const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);

// a turn about a joint in the plane the legs swing in: [cos, sin, x, y]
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
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// two bones from `from` to `to`, the joint between them bent to the side `bend`
function solve(from, to, one, two, bend) {
  let dx = to[0] - from[0], dy = to[1] - from[1];
  let far = Math.hypot(dx, dy) || 0.001;
  const stretch = Math.min(1.12, Math.max(1, (far / (one + two)) * 1.002));
  const a = one * stretch, b = two * stretch;
  const reach = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.0005, far));
  dx *= reach / far; dy *= reach / far; far = reach;
  const angle = Math.atan2(dy, dx) + bend * Math.acos(Math.max(-1, Math.min(1, (a * a + far * far - b * b) / (2 * a * far))));
  return [[from[0] + Math.cos(angle) * a, from[1] + Math.sin(angle) * a], [from[0] + dx, from[1] + dy]];
}

const REST = [JOINT.fore, JOINT.fore, JOINT.hind, JOINT.hind];
const standing = () => ({y: 0, pitch: 0, flex: 0, neck: 0, head: 0, headTurn: 0, ears: -0.25, earTurn: [0, 0], tail: 0, twist: 0,
  paws: REST.map((joint) => ({x: joint.toe[0], y: joint.toe[1], fold: 0, down: true}))});

// how far one full bound goes at `speed` 0 to 1
export const strideOf = (speed) => mix(0.95, 3.5, speed);

// One paw at the step `u` of its bound: while it stands it goes back over `reach`, then swings forward above the ground
function swing(u, stance, long, middle, lift, fore) {
  const half = (long * stance) / 2;
  if (u < stance) {
    const share = u / stance;
    return {x: middle + half - long * u, y: 0.026, fold: fore ? -0.9 * smooth(0.6, 1, share) : -0.85 * smooth(0.25, 1, share), down: true};
  }
  const v = (u - stance) / (1 - stance), wide = long / 3.5;
  // the hind legs trail far behind through the long flight and are then thrown forward; the front ones fold under and reach out early
  const keys = fore ? [[0, middle - half, 0, -0.9], [0.2, middle - 0.42 * wide, 0.8, -2.1], [0.45, middle - 0.05 * wide, 1.15, -1.9], [0.72, middle + 0.52 * wide, 1.15, -0.3], [0.88, middle + 0.46 * wide, 0.6, 0.1], [1, middle + half, 0, 0]]
    : [[0, middle - half, 0, -0.85], [0.16, middle - 0.62 * wide, 0.75, -1.45], [0.36, middle - 0.68 * wide, 1.3, -1.7], [0.6, middle + 0.02, 0.55, -0.5], [0.82, middle + 0.5 * wide, 0.5, 0.15], [1, middle + half, 0, 0]];
  const [x, high, fold] = curve(keys, v);
  return {x, y: 0.026 + lift * high, fold, down: false};
}

// a smooth line through `keys` of [when, ...values]
function curve(keys, v) {
  const place = Math.min(keys.length - 2, keys.findLastIndex((key) => key[0] <= v));
  const four = [place - 1, place, place + 1, place + 2].map((n) => keys[Math.max(0, Math.min(keys.length - 1, n))]);
  const [before, one, two, after] = four, span = two[0] - one[0], s = (v - one[0]) / span, s2 = s * s, s3 = s2 * s;
  return one.slice(1).map((value, n) => {
    const from = ((two[n + 1] - before[n + 1]) / Math.max(two[0] - before[0], 1e-6)) * span, to = ((after[n + 1] - value) / Math.max(after[0] - one[0], 1e-6)) * span;
    return (2 * s3 - 3 * s2 + 1) * value + (s3 - 2 * s2 + s) * from + (-2 * s3 + 3 * s2) * two[n + 1] + (s3 - s2) * to;
  });
}

// The bound: the hind paws land side by side before the prints of the front ones, throw the long body into the air, the front paws catch it
// one after the other, and the back bends until the hind paws overtake them
export function bound(phase, speed) {
  const p = frac(phase), pose = standing();
  const wave = (at) => Math.cos((p - at) * TAU);
  const long = strideOf(speed), force = mix(0.45, 1, speed);
  const air = mix(0.05, 0.3, speed);
  // two flights: long and stretched after the hind legs push, short and gathered after the front ones
  const flightOne = Math.max(0, Math.sin(Math.PI * smooth(0.16, 0.56, p))), flightTwo = Math.max(0, Math.sin(Math.PI * Math.max(0, Math.min(1, (p - 0.7) / 0.32))));
  pose.y = air * (flightOne + 0.42 * flightTwo) - 0.075 * force * (1 - flightOne) * (1 - flightTwo) - 0.01;
  pose.pitch = force * (0.26 * Math.sin((p - 0.08) * TAU) + 0.03);
  pose.flex = force * (0.5 * wave(0.93) - 0.06);                       // the back bends when the paws meet and opens in the long flight
  pose.neck = force * (-0.2 * Math.sin((p - 0.1) * TAU) - 0.2);
  pose.head = -pose.pitch * 0.55 - pose.neck * 0.62 + 0.05;
  pose.ears = mix(-0.35, -0.78, speed) + 0.2 * force * Math.sin((p - 0.3) * TAU);
  pose.tail = 0.35 * force * wave(0.3);
  const starts = [0.5, 0.6, 0.93, 0.965];                                // fore left, fore right, hind left, hind right
  const lead = [-0.05, 0.05, -0.03, 0.04];
  pose.paws = starts.map((start, leg) => {
    const fore = leg < 2;
    const lift = mix(0.09, fore ? 0.2 : 0.17, speed);
    const at = swing(frac(p - start), fore ? mix(0.4, 0.16, speed) : mix(0.42, 0.19, speed), long, (fore ? 0.37 : mix(-0.1, -0.24, speed)) + lead[leg], lift, fore);
    // a paw in the air rises with the body, but never sinks with it into the ground; the higher it is, the more it goes along
    if (!at.down) at.y = Math.max(0.026, at.y + Math.max(0, pose.y) * 0.75 * smooth(0, 0.6, (at.y - 0.026) / lift));
    return at;
  });
  return pose;
}

export function sit() {
  const pose = standing();
  Object.assign(pose, {y: -0.12, pitch: 0.42, flex: 0.62, neck: 0.12, head: -0.52, ears: -0.12, tail: -0.2});
  pose.paws[0].x = 0.16; pose.paws[1].x = 0.2;
  pose.paws[2].x = -0.02; pose.paws[3].x = 0.0;
  return pose;
}

// upright on its hind legs, front paws hanging before the chest
export function upright() {
  const pose = standing();
  Object.assign(pose, {y: 0.02, pitch: 1.12, flex: 0.1, neck: 0.02, head: -1.06, ears: 0.1, tail: 0.5});
  pose.paws[0] = {x: 0.2, y: 0.72, fold: -1.5, down: false};
  pose.paws[1] = {x: 0.24, y: 0.66, fold: -1.35, down: false};
  pose.paws[2].x = -0.02; pose.paws[3].x = 0.03;
  return pose;
}

// the long leap over nothing: gathers, flies stretched, reaches down
export function leap(share) {
  const pose = standing(), out = smooth(0.02, 0.3, share), down = smooth(0.62, 1, share);
  Object.assign(pose, {pitch: mix(0.5 * out, -0.3, down), flex: mix(0.5, -0.38, out) + down * 0.35, neck: -0.12, head: -0.05 - 0.2 * out + down * 0.25, ears: mix(-0.4, -0.95, out) + down * 0.3});
  pose.paws = REST.map((joint, leg) => {
    const fore = leg < 2, off = leg % 2 ? 0.05 : -0.04;
    return fore ? {x: mix(joint.toe[0] - 0.05, 0.92, out) + off - down * 0.2, y: mix(0.1, 0.42, out) - down * 0.34, fold: mix(-1, 0.05, out), down: false}
      : {x: mix(0.1, -0.98, out) + off + down * 0.7, y: mix(0.03, 0.42, out) - down * 0.2, fold: mix(0, -1.5, out) + down * 1.3, down: false};
  });
  return pose;
}

export function mixPose(one, two, share) {
  if (share <= 0) return one;
  if (share >= 1) return two;
  const out = {};
  for (const [name, value] of Object.entries(one)) if (typeof value === "number") out[name] = mix(value, two[name], share);
  out.earTurn = one.earTurn.map((value, n) => mix(value, two.earTurn[n], share));
  out.paws = one.paws.map((paw, n) => ({x: mix(paw.x, two.paws[n].x, share), y: mix(paw.y, two.paws[n].y, share), fold: mix(paw.fold, two.paws[n].fold, share), down: paw.down && two.paws[n].down}));
  return out;
}

const matrix = new THREE.Matrix4(), move = new THREE.Matrix4(), back = new THREE.Matrix4(), turn = new THREE.Matrix4();
const flat = ([c, s, x, y], out) => out.set(c, -s, 0, x, s, c, 0, y, 0, 0, 1, 0, 0, 0, 0, 1);
// a turn out of the plane about a point of the resting body
const aside = (out, joint, z, euler) => out.multiply(move.makeTranslation(joint[0], joint[1], z)).multiply(turn.makeRotationFromEuler(euler)).multiply(back.makeTranslation(-joint[0], -joint[1], -z));
const euler = new THREE.Euler();

export const buildBones = () => Array.from({length: BONE_COUNT}, () => new THREE.Matrix4());

// Turns a pose into the matrices of the bones
export function setBones(pose, bones) {
  const body = chain([1, 0, 0, pose.y], turnAbout(JOINT.spine, pose.pitch));
  const loin = body;
  const hips = chain(loin, turnAbout(JOINT.back, pose.flex));
  const chest = chain(loin, turnAbout(JOINT.withers, -pose.flex * 0.6));
  const neck = chain(chest, turnAbout(JOINT.neck, pose.neck));
  const head = chain(neck, turnAbout(JOINT.poll, pose.head));
  flat(hips, bones[BONE.hips]); flat(loin, bones[BONE.loin]); flat(chest, bones[BONE.chest]);
  flat(neck, bones[BONE.neck]);
  aside(bones[BONE.neck], JOINT.neck, 0, euler.set(0, pose.headTurn * 0.4, 0));
  bones[BONE.head].copy(bones[BONE.neck]).multiply(flat(turnAbout(JOINT.poll, pose.head), matrix));
  aside(bones[BONE.head], JOINT.poll, 0, euler.set(pose.twist, pose.headTurn * 0.6, 0));
  flat(chain(hips, turnAbout(JOINT.tail, pose.tail)), bones[BONE.tail]);
  for (const [n, side] of [[0, -1], [1, 1]]) {
    const root = bones[BONE.ears + n * 2], tip = bones[BONE.ears + n * 2 + 1];
    root.copy(bones[BONE.head]);
    aside(root, JOINT.ear, side * 0.036, euler.set(side * (0.14 + 0.1 * Math.max(0, pose.ears + 0.6)), side * -0.35 + pose.earTurn[n], pose.ears * -1, "ZYX"));
    tip.copy(root);
    aside(tip, JOINT.earTip, side * 0.058, euler.set(0, 0, pose.ears * -0.35));
  }
  for (let leg = 0; leg < 4; leg += 1) {
    const fore = leg < 2, joint = REST[leg], paw = pose.paws[leg], parent = fore ? chest : hips, first = BONE.legs + leg * 3;
    const c = Math.cos(paw.fold), s = Math.sin(paw.fold);
    const [ax, ay] = [joint.low[0] - joint.toe[0], joint.low[1] - joint.toe[1]];
    const low = [paw.x + c * ax - s * ay, paw.y + s * ax + c * ay];
    let top = apply(parent, joint.top);
    const rest = length(joint.top, joint.mid) + length(joint.mid, joint.low);
    const over = Math.max(0, length(top, low) - rest * 0.97);               // the shoulder and the hip reach out with a long step
    const far = length(top, low);
    const slide = Math.min(over, fore ? 0.11 : 0.09);
    top = [top[0] + ((low[0] - top[0]) / far) * slide, top[1] + ((low[1] - top[1]) / far) * slide];
    const tucked = fore ? 1 : mix(0.62, 1, smooth(0.22, 0.56, far));         // a hind leg drawn up folds into the coat, so its knee never stands over the back
    const [middle, end] = solve(top, low, length(joint.top, joint.mid) * tucked, length(joint.mid, joint.low) * tucked, fore ? -1 : 1);
    flat(lay(joint.top, joint.mid, top, middle), bones[first]);
    flat(lay(joint.mid, joint.low, middle, end), bones[first + 1]);
    flat([c, s, end[0] - c * joint.low[0] + s * joint.low[1], end[1] - s * joint.low[0] - c * joint.low[1]], bones[first + 2]);
  }
  return bones;
}
