// How the ram of `ram` moves: a pose says where body, neck, head and the four soles are, `solve` turns it into the bones. His way through a scene is
// a line z(t) worked out once; each hoof is put down where his hip will be over it and stays there until it is lifted, so no hoof slides.
import * as THREE from "three";
import {BONE, BONE_COUNT, REST} from "./ram-body.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), {sin, cos, max, min, floor, PI} = Math, TAU = PI * 2;
export const SIZE = 1.55;                                   // his back stands at 1.45 m, his horns' tops at about 1.75

export const buildBones = () => Array.from({length: BONE_COUNT}, () => new THREE.Matrix4());
export const buildPose = () => ({at: V(), heading: 0, size: SIZE, y: 0, pitch: 0, roll: 0, yaw: 0, neck: 0, neckYaw: 0, head: 0, headYaw: 0, headRoll: 0, ears: 0, earsUp: 0, tail: 0, jaw: 0, feet: Array.from({length: 4}, () => ({spot: V(), tip: 0}))});

const one = new THREE.Matrix4(), euler = new THREE.Euler(), rootTurn = new THREE.Quaternion(), scale = V(), hip = V(), knee = V(), ankle = V(), way = V(), forward = V(), side = V(), up = V(), xAxis = V(), yAxis = V(), zAxis = V();
const child = (parent, [x, y, z], rx, ry, rz, out) => out.multiplyMatrices(parent, one.makeRotationFromEuler(euler.set(rx, ry, rz, "YXZ")).setPosition(x, y, z));
function span(from, to, long, size, out) {
  yAxis.subVectors(from, to); const length = yAxis.length(); yAxis.multiplyScalar(1 / (length || 1));
  xAxis.copy(side).addScaledVector(yAxis, -side.dot(yAxis)).normalize(); zAxis.crossVectors(xAxis, yAxis);
  out.makeBasis(xAxis.multiplyScalar(size), yAxis.multiplyScalar(length / long), zAxis.multiplyScalar(size)).setPosition(from);
}
export function solve(pose, bones) {
  const {size} = pose, body = bones[BONE.body];
  rootTurn.setFromAxisAngle(UP, pose.heading);
  body.compose(pose.at, rootTurn, scale.setScalar(size)).multiply(one.makeRotationFromEuler(euler.set(pose.pitch, pose.yaw, pose.roll, "YXZ")).setPosition(0, REST.body + pose.y, 0));
  forward.set(0, 0, 1).applyQuaternion(rootTurn); side.set(1, 0, 0).applyQuaternion(rootTurn);
  const rise = REST.neckPitch + pose.neck;
  child(body, REST.neck, rise, pose.neckYaw, 0, bones[BONE.neck]);
  child(bones[BONE.neck], [0, 0, REST.neckLong], REST.headPitch + pose.head - rise, pose.headYaw, pose.headRoll, bones[BONE.head]).scale(scale.setScalar(1.3));
  child(bones[BONE.head], REST.jaw, pose.jaw, 0, 0, bones[BONE.jaw]);
  for (const [bone, hand, at] of [[BONE.earL, 1, REST.ears[0]], [BONE.earR, -1, REST.ears[1]]]) child(bones[BONE.head], at, 0, hand * (0.35 + pose.ears * 0.6), hand * (-0.38 - pose.ears * 0.4 + pose.earsUp), bones[bone]).scale(scale.setScalar(0.72));
  child(body, REST.tail, pose.tail, 0, 0, bones[BONE.tail]);
  for (let n = 0; n < 4; n += 1) {
    const foot = pose.feet[n], first = BONE.legs + n * 3;
    hip.set(...REST.hips[n]).applyMatrix4(body);
    up.copy(UP).multiplyScalar(cos(foot.tip)).addScaledVector(forward, sin(foot.tip));
    ankle.copy(foot.spot).addScaledVector(up, REST.foot * size);
    way.subVectors(ankle, hip); const far = way.length() || 1e-3, half = max(REST.half[n] * size, far / 1.985); way.multiplyScalar(1 / far);
    yAxis.copy(forward).addScaledVector(way, -forward.dot(way)); if (yAxis.lengthSq() < 1e-4) yAxis.copy(UP);
    knee.copy(hip).addScaledVector(way, far / 2).addScaledVector(yAxis.normalize(), (n > 1 ? -1 : 1) * Math.sqrt(max(0, half * half - (far * far) / 4)));
    span(hip, knee, 0.25, size, bones[first]); span(knee, ankle, 0.25, size, bones[first + 1]);
    yAxis.copy(up); xAxis.copy(side).addScaledVector(yAxis, -side.dot(yAxis)).normalize(); zAxis.crossVectors(xAxis, yAxis);
    bones[first + 2].makeBasis(xAxis.multiplyScalar(size), yAxis.multiplyScalar(size), zAxis.multiplyScalar(size)).setPosition(ankle);
  }
  return bones;
}

// ---------- the way of one ram ----------
const TICK = 1 / 120, WALK = [0.0, 0.5, 0.75, 0.25], GALLOP = [0.0, 0.12, 0.52, 0.64];
/**
 * The ram's way from `from` to `to` seconds. `speedAt(t)` in metres a second (below 0 he goes backwards), `z` where he is at `zeroAt`; `beat` the length of a beat;
 * `x` his line; `lift(t)` how far he is over the ground (a leap). Gives {z, speed, cycle, feet} at any moment.
 */
export function buildWay({from, to, speedAt, z = 0, zeroAt = from, beat, x = 0, size = SIZE, lift = () => 0}) {
  const count = Math.ceil((to - from) / TICK) + 2, place = new Float64Array(count), cycle = new Float64Array(count), gait = new Float64Array(count);
  let run = 0;
  for (let n = 0; n < count; n += 1) {
    const v = speedAt(from + n * TICK), fast = Math.abs(v); run += clamp(fast - run, -TICK * 9, TICK * 9);
    gait[n] = smooth(2.4, 4.4, run);
    if (n) { place[n] = place[n - 1] + v * TICK; cycle[n] = cycle[n - 1] + (TICK / beat) * mix(0.5, 1, smooth(1.8, 3.4, run)); }
  }
  const at = (list, t) => { const q = clamp((t - from) / TICK, 0, count - 1.001), n = floor(q); return list[n] + (list[n + 1] - list[n]) * (q - n); }, moved = z - at(place, zeroAt);
  const placeAt = (t) => at(place, t) + moved, timeOf = (c) => { let low = 0, high = count - 1; while (low < high) { const half = (low + high) >> 1; if (cycle[half] < c) low = half + 1; else high = half; } return from + low * TICK; };
  const spotOf = (leg, t) => { const [hx, , hz] = REST.hips[leg]; return V(x + hx * 1.05 * size, 0, placeAt(t) + (hz + REST.ahead[leg]) * size); };
  const footAt = (leg, t) => {
    const c = at(cycle, t), g = at(gait, t), shift = mix(WALK[leg], GALLOP[leg], g), duty = mix(0.66, 0.3, g), last = floor(c - shift) + shift, middle = (k) => timeOf(k + duty / 2), share = clamp((c - last - duty) / (1 - duty));
    const here = spotOf(leg, middle(last)), next = spotOf(leg, middle(last + 1)), far = here.distanceTo(next), s = share * share * (3 - 2 * share), spot = here.lerp(next, s);
    spot.y = sin(PI * share) * min(0.3, far * 0.22) + lift(t);
    return {spot, tip: sin(PI * share) * min(1, far * 1.6) * mix(0.7, 1.1, g) * (share < 0.6 ? 1 : 0.4), stands: share <= 0};
  };
  return {placeAt, speedAt, cycleAt: (t) => at(cycle, t), gaitAt: (t) => at(gait, t), footAt, lift, x};
}

// Puts the ram on his way at `t`: legs, the swing of his back, his head that leads
export function poseOnWay(pose, along, t, {low = 0} = {}) {
  const c = along.cycleAt(t), g = along.gaitAt(t), v = along.speedAt(t), moving = smooth(0.1, 0.9, Math.abs(v)), up = along.lift(t);
  pose.at.set(along.x, up, along.placeAt(t)); pose.heading = 0; pose.roll = 0.03 * sin(c * TAU) * moving * (1 - g); pose.yaw = 0.03 * sin(c * TAU + 1) * moving * (1 - g);
  pose.y = mix(0.012 * sin(c * TAU * 2) * moving, 0.045 * sin(c * TAU + 2.1), g) - 0.02 * low; pose.pitch = mix(0.012 * sin(c * TAU * 2 + 1) * moving, 0.13 * sin(c * TAU + 0.4), g);
  pose.neck = mix(0.05 * sin(c * TAU * 2) * moving, -0.16 * sin(c * TAU + 0.2) + 0.3, g) + 0.95 * low; pose.head = mix(-0.04 * sin(c * TAU * 2 + 0.6) * moving, 0.12 * sin(c * TAU), g) + 0.75 * low;
  pose.neckYaw = pose.headYaw = pose.headRoll = 0; pose.jaw = 0; pose.earsUp = 0; pose.ears = 0.25 * g + 0.75 * low; pose.tail = -0.2 - 0.9 * g + 0.1 * sin(c * TAU * 2);
  for (let leg = 0; leg < 4; leg += 1) { const {spot, tip} = along.footAt(leg, t); pose.feet[leg].spot.copy(spot); pose.feet[leg].tip = tip; }
  return pose;
}
export {V};
