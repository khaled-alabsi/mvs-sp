// How a sheep of the effect `sheep` moves. A pose says where the body, neck, head and the four soles are in the world;
// `solve` turns it into the 19 bones. Jumpers and walkers plant each hoof on one spot for as long as it stands there, so
// no hoof slides. Every pose is a function of the time alone.
import * as THREE from "three";
import {BONE, BONE_COUNT, REST} from "./sheep-body.js";
import {clamp, mix, smooth} from "./song.js";

export const STAND = 0.62;                                     // the body's middle over the ground
const LEGS = [{hip: REST.hips[0], half: 0.232, ahead: 0.02}, {hip: REST.hips[1], half: 0.232, ahead: 0.02},
  {hip: REST.hips[2], half: 0.25, ahead: -0.055}, {hip: REST.hips[3], half: 0.25, ahead: -0.055}];

export function buildPose() {
  return {at: new THREE.Vector3(), heading: 0, size: 1, y: STAND, pitch: 0, roll: 0, yaw: 0, squash: 0,
    neck: 0, neckYaw: 0, head: 0, headYaw: 0, headRoll: 0, ears: 0, earFlap: 0, earSize: 1, tail: 0, jaw: 0, shake: 0, ground: 0,
    // `knee`: where the leg's joint lies when the pose says so (folded under a lying sheep), else the leg finds it
    feet: Array.from({length: 4}, () => ({spot: new THREE.Vector3(), tip: 0, stands: false, knee: null}))};
}

export const buildBones = () => Array.from({length: BONE_COUNT}, () => new THREE.Matrix4());

const V = () => new THREE.Vector3();
const hip = V(), fetlock = V(), knee = V(), way = V(), forward = V(), side = V(), up = V(), xAxis = V(), yAxis = V(), zAxis = V();
const rootTurn = new THREE.Quaternion(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), one = new THREE.Matrix4();
const scale = V(), place = V();
const UP = new THREE.Vector3(0, 1, 0);

const child = (parent, x, y, z, rx, ry, rz, out) => {
  one.makeRotationFromEuler(euler.set(rx, ry, rz, "YXZ")).setPosition(x, y, z);
  return out.multiplyMatrices(parent, one);
};

// a bone from `from` to `to` that points its -y along the way
function span(from, to, long, size, out) {
  yAxis.subVectors(from, to);
  const length = yAxis.length();
  yAxis.multiplyScalar(1 / (length || 1));
  xAxis.copy(side).addScaledVector(yAxis, -side.dot(yAxis)).normalize();
  zAxis.crossVectors(xAxis, yAxis);
  out.makeBasis(xAxis.multiplyScalar(size), yAxis.multiplyScalar(length / long), zAxis.multiplyScalar(size)).setPosition(from);
}

// where the body's matrix puts a point of the body
export function bodyMatrix(pose, out = new THREE.Matrix4()) {
  rootTurn.setFromAxisAngle(UP, pose.heading);
  out.compose(place.copy(pose.at), rootTurn, scale.setScalar(pose.size));
  one.makeRotationFromEuler(euler.set(pose.pitch, pose.yaw, pose.roll, "YXZ")).setPosition(0, pose.y, 0);
  out.multiply(one);
  const wide = 1 + pose.squash * 0.5;
  return out.scale(scale.set(wide, 1 - pose.squash, wide));
}

export function solve(pose, bones) {
  const body = bodyMatrix(pose, bones[BONE.body]);
  forward.set(0, 0, 1).applyQuaternion(rootTurn);
  side.set(1, 0, 0).applyQuaternion(rootTurn);
  const rise = REST.neckPitch + pose.neck;
  child(body, ...REST.neck, rise, pose.neckYaw, 0, bones[BONE.neck]);
  child(bones[BONE.neck], 0, 0, REST.neckLong, REST.headPitch + pose.head - rise, pose.headYaw, pose.headRoll, bones[BONE.head]);
  const head = bones[BONE.head];
  child(head, ...REST.jaw, pose.jaw, 0, 0, bones[BONE.jaw]);
  for (const [bone, hand, at] of [[BONE.earL, 1, REST.ears[0]], [BONE.earR, -1, REST.ears[1]]]) {
    child(head, ...at, 0, hand * (0.28 + pose.ears * 0.4), hand * (0.04 - pose.ears * 0.5 + pose.earFlap), bones[bone]);
    bones[bone].scale(scale.setScalar(pose.earSize));
  }
  child(body, ...REST.tail, pose.tail, 0, 0, bones[BONE.tail]);
  for (let n = 0; n < 4; n += 1) {
    const leg = LEGS[n], foot = pose.feet[n], isHind = n > 1;
    hip.set(...leg.hip).applyMatrix4(body);
    // the hoof tips forward about its sole when the leg is off the ground
    up.copy(UP).multiplyScalar(Math.cos(foot.tip)).addScaledVector(forward, Math.sin(foot.tip));
    fetlock.copy(foot.spot).addScaledVector(up, REST.foot * pose.size);
    way.subVectors(fetlock, hip);
    const far = way.length() || 1e-3;
    const half = Math.max(leg.half * pose.size, far / 1.985);
    way.multiplyScalar(1 / far);
    // the fore knee bends forward, the hind hock backward
    yAxis.copy(forward).addScaledVector(way, -forward.dot(way));
    if (yAxis.lengthSq() < 1e-4) yAxis.copy(UP).addScaledVector(way, -way.y);
    knee.copy(hip).addScaledVector(way, far / 2).addScaledVector(yAxis.normalize(), (isHind ? -1 : 1) * Math.sqrt(Math.max(0, half * half - far * far / 4)));
    const first = BONE.legs + n * 3;
    if (foot.knee) knee.copy(foot.knee);
    span(hip, knee, 0.25, pose.size, bones[first]);
    span(knee, fetlock, 0.25, pose.size, bones[first + 1]);
    yAxis.copy(up);
    xAxis.copy(side).addScaledVector(yAxis, -side.dot(yAxis)).normalize();
    zAxis.crossVectors(xAxis, yAxis);
    bones[first + 2].makeBasis(xAxis.multiplyScalar(pose.size), yAxis.multiplyScalar(pose.size), zAxis.multiplyScalar(pose.size)).setPosition(fetlock);
  }
  return bones;
}

// The spot on the ground under a hip, for a sheep that stands at `at` turned to `heading`
export function spotUnder(n, at, heading, size, out) {
  const [x, , z] = REST.hips[n];
  const c = Math.cos(heading), s = Math.sin(heading);
  const sx = x * 1.04 * size, sz = (z + LEGS[n].ahead) * size;
  return out.set(at.x + c * sx + s * sz, at.y, at.z - s * sx + c * sz);
}

// ---------- footfalls ----------
// `stances` of one leg: {on, off, spot}, in order of time. Between two the hoof swings; a long swing is a jump
function footAt(stances, t, out) {
  let low = 0, high = stances.length - 1;
  while (low < high) { const half = (low + high + 1) >> 1; if (stances[half].on <= t) low = half; else high = half - 1; }
  const here = stances[low];
  if (t <= here.off || low === stances.length - 1 || t < here.on) { out.spot.copy(here.spot); out.tip = 0; out.stands = true; return null; }
  const next = stances[low + 1];
  const u = (t - here.off) / (next.on - here.off);
  const far = here.spot.distanceTo(next.spot);
  out.spot.lerpVectors(here.spot, next.spot, u * u * (3 - 2 * u));
  out.spot.y += Math.sin(Math.PI * u) * Math.min(0.13, far * 0.3);
  out.tip = Math.sin(Math.PI * u) * Math.min(1, far * 2.5) * 0.9;
  out.stands = false;
  return {u, here, next};
}

// Footfalls of a gait along `path(t) -> {x, z, heading}` from `from` to `to`, `period` a stride
function paceOf(leg, path, from, to, period, duty, offset, size, list) {
  for (let k = Math.floor(from / period) - 1; k * period < to; k += 1) {
    const on = (k + offset) * period, off = on + duty * period;
    if (off < from || on > to) continue;
    const here = path(on + duty * period / 2);
    list.push({on, off, spot: spotUnder(leg, here, here.heading, size, V())});
  }
}

const GALLOP = [0.52, 0.62, 0, 0.1], WALK = [0.25, 0.75, 0, 0.5];

// ---------- the jumper ----------
/**
 * One jump over the fence at z = 0, towards +z. plan: {lane, fromX, toX, top, style, size, seed, run, out}.
 * Time `u` counts from the moment over the fence.
 */
export function buildJump({lane, fromX = lane, toX = lane, top, style = "clear", size = 1, seed = 0, run = 3.4, out = 3.6}) {
  const over = {clear: 0.52, high: 0.86, bump: 0.34, flip: 0.86, thrown: 1.05, scramble: 0.36}[style];
  const apex = Math.max(top + over * size + 0.08, 1.02);
  const air = clamp(2 * Math.sqrt(2 * (apex - 0.66) / 9.8), 0.62, 1.35);
  const speed = clamp(2.6 - (top - 1) * 0.25, 1.5, 2.7);
  const flat = clamp(2 + (top - 0.6) * 1.3, 2, 5);             // the higher the fence, the flatter the top of the flight
  const half = air / 2;
  const landed = half + 0.3, slow = 1.0;
  // the way: straight and fast to the fence, then slower and off to the side
  const along = (u) => {
    if (u <= landed) return speed * u;
    const d = Math.min(u - landed, slow);
    return speed * landed + speed * d - speed * 0.55 * d * d / (2 * slow) + speed * 0.45 * Math.max(0, u - landed - slow);
  };
  const across = (u) => lane + (fromX - lane) * smooth(-half - 0.35, -half - 2.4, u) + (toX - lane) * smooth(landed + 0.2, landed + 2.6, u);
  const path = (u) => {
    const x = across(u), z = along(u);
    return {x, y: 0, z, heading: Math.atan2(across(u + 0.05) - across(u - 0.05), along(u + 0.05) - along(u - 0.05))};
  };
  const stances = [0, 1, 2, 3].map((leg) => {
    const list = [];
    const isHind = leg > 1, late = leg % 2 * 0.015;
    paceOf(leg, path, -run, -half - 0.27, 0.34, 0.3, GALLOP[leg], size, list);
    while (list.length && list.at(-1).off > -half - 0.27) list.pop();
    const add = (on, off, mid) => { const here = path(mid); list.push({on, off, spot: spotUnder(leg, here, here.heading, size, V())}); };
    // push off: the fore hooves first, then both hind ones; land: fore first
    if (isHind) add(-half - 0.13 + late, -half + 0.015 + late, -half - 0.06);
    else add(-half - 0.22 + late, -half - 0.09 + late, -half - 0.155);
    if (isHind) add(half + 0.12 + late, half + 0.27 + late, half + 0.19);
    else add(half - 0.01 + late, half + 0.13 + late, half + 0.06);
    const after = [];
    paceOf(leg, path, half + 0.34, out, 0.36, 0.34, GALLOP[leg], size, after);
    for (const step of after) if (step.on > list.at(-1).off + 0.05) list.push(step);
    return list;
  });
  const flips = style === "flip";

  const pose = (u, p) => {
    const here = path(u);
    p.at.set(here.x, 0, here.z);
    p.heading = here.heading;
    p.size = size;
    const inAir = u > -half && u < half;
    const share = u / half;
    // ---- the body ----
    const stride = u < -half - 0.2 ? smooth(-half - 0.2, -half - 0.5, u) : smooth(half + 0.4, half + 0.6, u);
    p.y = STAND + Math.sin(u / 0.34 * Math.PI * 2) * 0.035 * stride;
    p.pitch = Math.sin(u / 0.34 * Math.PI * 2 + 1.6) * 0.07 * stride;
    p.roll = 0; p.yaw = 0; p.squash = 0; p.shake = 0;
    const crouch = smooth(-half - 0.3, -half - 0.1, u) * (1 - smooth(-half - 0.09, -half, u));
    p.y += -0.12 * crouch + 0.04 * smooth(-half - 0.09, -half, u) * (u < -half ? 1 : 0);
    p.squash = 0.07 * crouch;
    p.pitch += -0.38 * smooth(-half - 0.14, -half, u) * (u < -half ? 1 : 0) + 0.08 * crouch;
    if (inAir) {
      p.y = apex - (apex - 0.66) * Math.abs(share) ** flat;
      p.pitch = share < 0 ? -0.38 - 0.2 * Math.sin((share + 1) * Math.PI) + 0.38 * smooth(-0.8, 0, share) : 0.55 * smooth(0, 0.85, share);
      p.squash = -0.07 * Math.sin((share + 1) / 2 * Math.PI);
      if (flips) p.pitch += Math.PI * 2 * smooth(-0.8, 0.8, share);
      if (style === "thrown") { p.roll = Math.sin(share * 1.5) * 1.15; p.yaw = 0.5 * Math.sin(share * 2.2 + seed); }
      if (style === "bump") p.pitch += 0.22 * Math.sin(clamp(u / 0.3) * Math.PI * 3) * Math.exp(-Math.max(u, 0) * 6);
      if (style === "scramble") p.roll = Math.sin(u * 26) * 0.13 * (1 - Math.abs(share));
    }
    // ---- landing and the shake after it ----
    const land = u > half - 0.02 ? Math.sin(clamp((u - half) / 0.34) * Math.PI) : 0;
    if (u >= half) {
      p.y = 0.66 - 0.13 * land + (STAND - 0.66) * smooth(half, half + 0.35, u) + (p.y - STAND);
      p.pitch += 0.55 * (1 - smooth(half, half + 0.26, u));
      p.squash = 0.12 * land;
    }
    const shaking = smooth(half + 0.42, half + 0.55, u) * (1 - smooth(half + 0.85, half + 1.05, u));
    p.roll += Math.sin(u * 36 + seed) * 0.15 * shaking;
    p.yaw += Math.sin(u * 36 + seed + 1) * 0.07 * shaking;
    p.shake = shaking;
    // ---- neck, head, ears ----
    p.neck = 0.12 * stride + Math.sin(u / 0.34 * Math.PI * 2) * 0.05 * stride - 0.25 * crouch;
    p.head = 0; p.headYaw = 0; p.headRoll = Math.sin(u * 36 + seed + 2) * 0.3 * shaking; p.neckYaw = 0;
    if (inAir) { p.neck = 0.18 - 0.3 * Math.max(0, share); p.head = -0.24 - 0.2 * share; }
    p.neck += 0.3 * land;
    p.ears = inAir ? 0.5 + share * 0.3 : 0.15 * stride;
    p.earFlap = (inAir ? 0.55 * smooth(-0.2, 1, share) : 0) - 0.4 * land + Math.sin(u * 36 + seed) * 0.5 * shaking + Math.sin(u / 0.34 * Math.PI * 2 + 1) * 0.14 * stride;
    p.tail = Math.sin(u * 14 + seed) * 0.25 + (inAir ? -0.5 : 0);
    p.jaw = inAir && style === "thrown" ? 0.45 : 0;
    // ---- the hooves ----
    const body = bodyMatrix(p, flight);
    for (let n = 0; n < 4; n += 1) {
      const foot = p.feet[n];
      const swing = footAt(stances[n], u, foot);
      if (!swing || swing.next.on - swing.here.off < 0.3 || swing.here.off > 0 || swing.next.on < 0) continue;
      // in the flight the legs follow the body: fore legs folded and then reaching, hind legs stretched and then drawn up
      const [x, y, z] = REST.hips[n], s = swing.u;
      if (n < 2) {
        const reach = smooth(0.55, 0.92, s);
        tuck.set(x, y - mix(0.23 + (n % 2) * 0.03, 0.45, reach), z + mix(0.06, 0.3, reach));
        foot.tip = mix(-1.5, 0.35, reach);
      } else {
        const draw = smooth(0.22, 0.6, s), put = smooth(0.7, 0.95, s);
        tuck.set(x, y - mix(mix(0.36, 0.28, draw), 0.42, put), z + mix(mix(-0.36, -0.05, draw), 0.12, put));
        foot.tip = mix(mix(-1.1, -0.5, draw), 0, put);
      }
      tuck.applyMatrix4(body);
      const inside = smooth(0, 0.18, s) * (1 - smooth(0.86, 1, s));
      foot.spot.lerp(tuck, inside);
    }
    return p;
  };
  return {pose, path, half, apex, top, air, style, lane, run, out};
}
const flight = new THREE.Matrix4(), tuck = V();

// ---------- the walker ----------
// A sheep that walks or stands along `path(t) -> {x, z, heading}`; it steps only where the path moves
export function buildWalk(path, from, to, {size = 1, period = 0.9, gait = "walk"} = {}) {
  const stances = [0, 1, 2, 3].map((leg) => {
    const list = [];
    paceOf(leg, path, from, to, period, gait === "run" ? 0.3 : 0.62, (gait === "run" ? GALLOP : WALK)[leg], size, list);
    return list;
  });
  return (t, p) => {
    const here = path(t);
    p.at.set(here.x, here.y ?? 0, here.z);
    p.heading = here.heading;
    p.size = size;
    const moving = clamp(Math.hypot(path(t + 0.15).x - path(t - 0.15).x, path(t + 0.15).z - path(t - 0.15).z) * 6);
    p.y = STAND + Math.abs(Math.sin(t / period * Math.PI * 2)) * 0.018 * moving;
    p.pitch = 0; p.roll = Math.sin(t / period * Math.PI * 2) * 0.035 * moving; p.yaw = 0; p.squash = 0; p.shake = 0;
    p.neck = 0; p.neckYaw = 0; p.head = 0; p.headYaw = 0; p.headRoll = 0; p.ears = 0; p.earFlap = 0; p.tail = 0; p.jaw = 0;
    for (let n = 0; n < 4; n += 1) footAt(stances[n], t, p.feet[n]);
    return p;
  };
}

// The breath, the ears and the beat on top of a standing pose
export function breathe(p, t, seed, beat = 0) {
  p.squash += Math.sin(t * 2.3 + seed * 6) * 0.008 + beat * 0.035;
  p.y -= beat * 0.022;
  p.neck += Math.sin(t * 0.9 + seed * 11) * 0.05 + beat * 0.09;
  p.headYaw += Math.sin(t * 0.55 + seed * 17) * 0.22;
  p.earFlap += Math.max(0, Math.sin(t * 2.1 + seed * 31) - 0.92) * 6 - beat * 0.2;
  p.tail += Math.sin(t * 7 + seed * 5) * Math.max(0, Math.sin(t * 0.7 + seed * 3) - 0.7) * 1.2;
  return p;
}

// Standing on the spot, the soles under the hips
export function stand(p, x, z, heading, {size = 1, y = 0} = {}) {
  p.at.set(x, y, z);
  p.heading = heading; p.size = size;
  p.y = STAND; p.pitch = 0; p.roll = 0; p.yaw = 0; p.squash = 0; p.shake = 0;
  p.neck = 0; p.neckYaw = 0; p.head = 0; p.headYaw = 0; p.headRoll = 0; p.ears = 0; p.earFlap = 0; p.tail = 0; p.jaw = 0;
  p.earSize = 1; p.ground = 0;
  for (let n = 0; n < 4; n += 1) { spotUnder(n, p.at, heading, size, p.feet[n].spot); p.feet[n].tip = 0; p.feet[n].stands = true; p.feet[n].knee = null; }
  return p;
}

// Lying asleep, the legs drawn under, the chin on the grass. `dream` moves the legs as in a jump
export function lie(p, t, x, z, heading, {size = 1, seed = 0, dream = 0} = {}) {
  stand(p, x, z, heading, {size});
  p.y = 0.262 + Math.sin(t * 1.6 + seed * 9) * 0.008;
  p.squash = 0.05 + Math.sin(t * 1.6 + seed * 9) * 0.012;
  p.roll = (seed % 1 - 0.5) * 0.3;
  p.neck = 0.82; p.head = -0.42; p.neckYaw = (seed * 7 % 1 - 0.5) * 0.9; p.ears = 0.5; p.earFlap = -0.3;
  const c = Math.cos(heading), s = Math.sin(heading);
  for (let n = 0; n < 4; n += 1) {
    const [hx, , hz] = REST.hips[n], isHind = n > 1;
    const kick = dream * Math.max(0, Math.sin(t * 9 + (isHind ? 1.6 : 0) + n % 2 * 0.4));
    const lx = hx * 1.75 * size, lz = (hz + (isHind ? 0.14 : 0.16) + kick * (isHind ? -0.2 : 0.16)) * size;
    p.feet[n].spot.set(x + c * lx + s * lz, kick * 0.09, z - s * lx + c * lz);
    p.feet[n].tip = isHind ? 1.45 : -1.45;
    p.feet[n].stands = false;
  }
  return p;
}

// Lying on its chest as a sheep does: the forelegs folded out before it, knees on the grass, the hind legs beside the
// belly. `sunk` 0 is head up, 1 is chin down on the forelegs
export function rest(p, t, x, z, heading, {size = 1, sunk = 0} = {}) {
  stand(p, x, z, heading, {size});
  const breath = Math.sin(t * 1.6);
  p.y = 0.29 + breath * 0.006;
  p.pitch = -0.12;
  p.squash = 0.03 + breath * 0.012;
  p.neck = mix(-0.2, 0.86, sunk); p.head = mix(0.12, -0.3, sunk); p.ears = mix(-0.1, 0.25, sunk); p.earSize = 1.4;
  p.earFlap = Math.max(0, Math.sin(t * 2.3) - 0.93) * 5 * (1 - sunk * 0.6);
  p.jaw = Math.max(0, Math.sin(t * 8)) * 0.18 * (1 - sunk);
  const c = Math.cos(heading), s = Math.sin(heading);
  const put = (out, lx, y, lz) => out.set(x + (c * lx + s * lz) * size, y * size, z + (-s * lx + c * lz) * size);
  for (let n = 0; n < 4; n += 1) {
    const hand = n % 2 ? -1 : 1, foot = p.feet[n];
    foot.stands = false;
    foot.knee = new THREE.Vector3();
    if (n < 2) {
      put(foot.knee, hand * 0.15, 0.045, 0.6);
      put(foot.spot, hand * 0.12, 0.045, 0.37);
      foot.tip = -1.4;
    } else {
      put(foot.knee, hand * 0.27, 0.05, -0.04);
      put(foot.spot, hand * 0.29, 0.04, -0.34);
      foot.tip = 1.4;
    }
  }
  return p;
}

// Free in the air, stretched: `p.at` is the body's middle then
export function soar(p, {stretch = 1, seed = 0, t = 0} = {}) {
  p.y = 0;
  p.squash = -0.06 * stretch;
  p.shake = 0; p.neckYaw = 0; p.headYaw = 0; p.headRoll = 0;
  p.neck = 0.2; p.head = -0.3; p.ears = 0.7; p.earFlap = 0.4 + Math.sin(t * 11 + seed * 9) * 0.3; p.tail = -0.4; p.jaw = 0;
  const body = bodyMatrix(p, flight);
  for (let n = 0; n < 4; n += 1) {
    const [x, y, z] = REST.hips[n], isHind = n > 1, paddle = Math.sin(t * 9 + seed * 7 + n * 1.7) * 0.06 * (1 - stretch);
    p.feet[n].spot.set(x * 1.2, y - mix(0.24, 0.3, stretch), z + (isHind ? -1 : 1) * mix(0.04, 0.36, stretch) + paddle).applyMatrix4(body);
    p.feet[n].tip = isHind ? -1.1 : mix(-1.2, 0.5, stretch);
    p.feet[n].stands = false;
  }
  return p;
}
