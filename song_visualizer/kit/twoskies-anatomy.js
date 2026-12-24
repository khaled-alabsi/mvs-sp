// The horse of the effect `twoskies`: its body as a distance field of muscles and bones, meshed once, and the skin's weights.
// x runs forward, y up, z to the side; metres; the withers stand 1.55 high.
import * as THREE from "three";

export const BONE = {hips: 0, chest: 1, neckLow: 2, neckHigh: 3, head: 4, tail: 5, legs: 6};    // each leg: upper, middle, cannon, hoof
export const LEG_ORDER = ["foreLeft", "foreRight", "hindLeft", "hindRight"];
export const BONE_COUNT = 22;

export const JOINT = {
  fore: {pivot: [0.44, 1.42], top: [0.64, 1.14], mid: [0.5, 0.93], low: [0.535, 0.5], fetlock: [0.545, 0.175], z: 0.15},
  hind: {pivot: [-0.56, 1.36], top: [-0.56, 1.28], mid: [-0.39, 0.96], low: [-0.745, 0.625], fetlock: [-0.675, 0.175], z: 0.165},
  neckLow: [0.56, 1.3], neckHigh: [0.86, 1.62], poll: [1.1, 1.9], tail: [-0.86, 1.42], spine: [0, 1.3],
};

const PART = {coat: 0, hoof: 1, eye: 2, muzzle: 3, ear: 4};

function buildPrimitives() {
  const list = [], cutList = [];
  // a cone with round ends from a to b; `flat` narrows it from side to side
  const cone = (bone, a, b, ra, rb, {k = 0.07, flat = 1, part = PART.coat} = {}) => list.push({a, b, ra, rb, k, flat, part, bone});
  const ball = (bone, at, radii, {k = 0.07, part = PART.coat} = {}) => list.push({at, radii, k, part, bone});
  const groove = (a, b, r, k = 0.035) => cutList.push({a, b, ra: r, rb: r, k, flat: 1});

  // trunk
  ball(BONE.hips, [-0.22, 1.195, 0], [0.45, 0.325, 0.285], {k: 0.12});
  ball(BONE.chest, [0.22, 1.155, 0], [0.45, 0.39, 0.275], {k: 0.12});
  for (const side of [-1, 1]) {                                                                                      // the muscles that stand out
    ball(BONE.chest, [0.67, 1.11, side * 0.14], [0.085, 0.1, 0.075], {k: 0.045});
    ball(BONE.chest, [0.46, 1.09, side * 0.2], [0.13, 0.17, 0.08], {k: 0.04});
    ball(BONE.hips, [-0.4, 1.02, side * 0.19], [0.11, 0.14, 0.08], {k: 0.04});
  }
  ball(BONE.chest, [0.55, 1.14, 0], [0.24, 0.3, 0.235], {k: 0.09});
  cone(BONE.chest, [0.44, 1.41, 0], [0.14, 1.35, 0], 0.13, 0.115, {flat: 0.75, k: 0.09});
  cone(BONE.hips, [0.14, 1.34, 0], [-0.5, 1.38, 0], 0.125, 0.165, {k: 0.1});
  ball(BONE.hips, [-0.6, 1.29, 0], [0.33, 0.255, 0.265], {k: 0.09});
  // neck: a deep blade with a crest
  cone(BONE.neckLow, [0.54, 1.27, 0], [0.86, 1.6, 0], 0.285, 0.183, {flat: 0.6, k: 0.1});
  cone(BONE.neckHigh, [0.86, 1.6, 0], [1.1, 1.86, 0], 0.183, 0.108, {flat: 0.62, k: 0.06});
  cone(BONE.neckLow, [0.42, 1.43, 0], [0.82, 1.73, 0], 0.085, 0.07, {flat: 0.6, k: 0.07});
  cone(BONE.neckHigh, [0.82, 1.73, 0], [1.08, 1.95, 0], 0.07, 0.05, {flat: 0.6, k: 0.04});
  // head: a long wedge with a round jaw, a straight nose and a small soft muzzle
  ball(BONE.head, [1.16, 1.87, 0], [0.115, 0.11, 0.1], {k: 0.05});
  cone(BONE.head, [1.2, 1.885, 0], [1.435, 1.565, 0], 0.08, 0.052, {flat: 0.88, k: 0.035});
  cone(BONE.head, [1.17, 1.8, 0], [1.27, 1.72, 0], 0.108, 0.07, {flat: 0.62, k: 0.035});
  cone(BONE.head, [1.23, 1.715, 0], [1.4, 1.505, 0], 0.05, 0.034, {flat: 0.75, k: 0.035});
  ball(BONE.head, [1.445, 1.535, 0], [0.07, 0.07, 0.062], {k: 0.04, part: PART.muzzle});
  ball(BONE.head, [1.405, 1.475, 0], [0.032, 0.028, 0.034], {k: 0.025, part: PART.muzzle});
  for (const side of [-1, 1]) {
    ball(BONE.head, [1.175, 1.775, side * 0.042], [0.095, 0.095, 0.045], {k: 0.025});
    ball(BONE.head, [1.475, 1.56, side * 0.038], [0.033, 0.036, 0.027], {k: 0.022, part: PART.muzzle});
    ball(BONE.head, [1.225, 1.858, side * 0.068], [0.045, 0.026, 0.03], {k: 0.02});
    ball(BONE.head, [1.237, 1.827, side * 0.081], [0.022, 0.019, 0.017], {k: 0.004, part: PART.eye});
    cone(BONE.head, [1.125, 1.935, side * 0.055], [1.135, 2.035, side * 0.082], 0.033, 0.03, {flat: 0.8, k: 0.02, part: PART.ear});
    cone(BONE.head, [1.135, 2.03, side * 0.081], [1.15, 2.13, side * 0.082], 0.03, 0.005, {flat: 0.75, k: 0.012, part: PART.ear});
    groove([1.51, 1.555, side * 0.06], [1.49, 1.58, side * 0.062], 0.012, 0.012);
    groove([1.33, 1.6, side * 0.085], [1.45, 1.49, side * 0.052], 0.006, 0.02);
    groove([1.14, 2.055, side * 0.108], [1.15, 2.1, side * 0.108], 0.02, 0.008);
  }
  cone(BONE.tail, [-0.83, 1.43, 0], [-0.99, 1.27, 0], 0.072, 0.042, {k: 0.05});

  LEG_ORDER.forEach((name, leg) => {
    const fore = leg < 2, side = leg % 2 ? 1 : -1, joint = fore ? JOINT.fore : JOINT.hind;
    const first = BONE.legs + leg * 4, z = side * joint.z;
    if (fore) {
      cone(BONE.chest, [0.44, 1.38, side * 0.13], [0.63, 1.1, side * 0.165], 0.095, 0.125, {flat: 0.72, k: 0.08});    // shoulder blade
      cone(first, [0.63, 1.11, side * 0.155], [0.49, 0.94, z], 0.115, 0.095, {flat: 0.85, k: 0.07});                 // upper arm
      cone(first + 1, [0.5, 0.95, z], [0.537, 0.52, z], 0.085, 0.043, {flat: 0.85, k: 0.04});
      cone(first + 1, [0.515, 0.93, z + side * 0.008], [0.54, 0.73, z], 0.082, 0.05, {flat: 0.85, k: 0.035});        // forearm muscle
      ball(first + 1, [0.54, 0.5, z], [0.053, 0.066, 0.049], {k: 0.022});                                            // knee
      cone(first + 2, [0.538, 0.48, z], [0.545, 0.19, z], 0.034, 0.031, {k: 0.015});
      cone(first + 2, [0.5, 0.46, z], [0.512, 0.2, z], 0.017, 0.018, {k: 0.018});                                    // tendon
    } else {
      ball(BONE.hips, [-0.6, 1.19, side * 0.14], [0.25, 0.3, 0.145], {k: 0.09});                                     // haunch
      cone(first, [-0.55, 1.25, side * 0.14], [-0.4, 0.98, side * 0.165], 0.18, 0.115, {flat: 0.75, k: 0.08});
      cone(first, [-0.79, 1.3, side * 0.1], [-0.76, 0.99, side * 0.13], 0.135, 0.085, {flat: 0.85, k: 0.08});        // buttock
      cone(first + 1, [-0.44, 0.99, z], [-0.73, 0.65, z], 0.112, 0.044, {flat: 0.72, k: 0.045});                    // gaskin
      cone(first + 1, [-0.72, 1.0, z], [-0.79, 0.66, z], 0.06, 0.022, {flat: 0.75, k: 0.045});                       // hamstring
      ball(first + 1, [-0.745, 0.625, z], [0.058, 0.066, 0.046], {k: 0.022});
      ball(first + 1, [-0.79, 0.665, z], [0.03, 0.035, 0.026], {k: 0.02});                                           // point of the hock
      cone(first + 2, [-0.74, 0.6, z], [-0.677, 0.19, z], 0.041, 0.033, {flat: 0.8, k: 0.018});
      cone(first + 2, [-0.775, 0.6, z], [-0.71, 0.2, z], 0.019, 0.018, {k: 0.018});
    }
    const [fx, fy] = joint.fetlock;
    ball(first + 2, [fx, fy, z], [0.046, 0.05, 0.043], {k: 0.018});
    cone(first + 3, [fx, fy - 0.012, z], [fx + 0.042, 0.085, z], 0.033, 0.038, {k: 0.012});
    cone(first + 3, [fx + 0.042, 0.085, z], [fx + 0.066, 0.022, z], 0.047, 0.07, {k: 0.008, part: PART.hoof});
  });
  return {list, cutList};
}

function coneDistance(p, x, y, z) {
  const [ax, ay, az] = p.a, [bx, by, bz] = p.b;
  const zz = p.flat === 1 ? z : az + (z - az) / p.flat;
  const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = zz - az;
  const share = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  const away = Math.hypot(px - dx * share, py - dy * share, pz - dz * share) - (p.ra + (p.rb - p.ra) * share);
  return away * Math.min(1, p.flat * 1.15);
}

function ballDistance(p, x, y, z) {
  const u = (x - p.at[0]) / p.radii[0], v = (y - p.at[1]) / p.radii[1], w = (z - p.at[2]) / p.radii[2];
  const k0 = Math.hypot(u, v, w);
  const k1 = Math.hypot(u / p.radii[0], v / p.radii[1], w / p.radii[2]);
  return k1 < 1e-6 ? -Math.min(...p.radii) : k0 * (k0 - 1) / k1;
}

const measure = (p, x, y, z) => (p.radii ? ballDistance(p, x, y, z) : coneDistance(p, x, y, z));

// each primitive's own ball, so that far ones are skipped
function bound(p) {
  const c = p.radii ? p.at : [0, 1, 2].map((n) => (p.a[n] + p.b[n]) / 2);
  const r = p.radii ? Math.max(...p.radii) : Math.hypot(...[0, 1, 2].map((n) => p.b[n] - p.a[n])) / 2 + Math.max(p.ra, p.rb);
  return Object.assign(p, {cx: c[0], cy: c[1], cz: c[2], cr: r});
}

function buildField() {
  const {list, cutList} = buildPrimitives();
  list.forEach(bound);
  cutList.forEach(bound);
  const field = (x, y, z) => {
    let value = 1;
    for (const p of list) {
      if (Math.hypot(x - p.cx, y - p.cy, z - p.cz) - p.cr > value + p.k) continue;
      const d = measure(p, x, y, z);
      const h = Math.max(p.k - Math.abs(value - d), 0) / p.k;
      value = Math.min(value, d) - h * h * p.k * 0.25;
    }
    for (const p of cutList) {
      if (Math.hypot(x - p.cx, y - p.cy, z - p.cz) - p.cr > p.k + 0.02 - value) continue;
      const d = -measure(p, x, y, z);
      const h = Math.max(p.k - Math.abs(value - d), 0) / p.k;
      value = Math.max(value, d) + h * h * p.k * 0.25;
    }
    return Math.max(value, 0.004 - y);    // the soles are flat
  };
  return {field, list};
}

// A mesh by surface nets: one vertex in each cell the skin passes through, pulled onto the skin
function mesh(field, cell) {
  const low = [-1.14, -0.02, -0.42], high = [1.58, 2.18, 0.42];
  const [nx, ny, nz] = [0, 1, 2].map((n) => Math.ceil((high[n] - low[n]) / cell) + 1);
  const values = new Float32Array(nx * ny * nz);
  // coarse first: cells far from the skin keep the coarse distance
  const STEP = 4, far = cell * STEP * 1.8;
  for (let k = 0; k < nz; k += STEP) for (let j = 0; j < ny; j += STEP) for (let i = 0; i < nx; i += STEP) {
    const d = field(low[0] + (i + 1.5) * cell, low[1] + (j + 1.5) * cell, low[2] + (k + 1.5) * cell);
    for (let c = k; c < Math.min(nz, k + STEP); c += 1) for (let b = j; b < Math.min(ny, j + STEP); b += 1) for (let a = i; a < Math.min(nx, i + STEP); a += 1) {
      values[a + nx * (b + ny * c)] = Math.abs(d) > far * 1.3 ? d : field(low[0] + a * cell, low[1] + b * cell, low[2] + c * cell);
    }
  }
  const index = new Int32Array(nx * ny * nz).fill(-1);
  const placeList = [], faceList = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    const v = corner.map(([a, b, c]) => values[i + a + nx * (j + b + ny * (k + c))]);
    const inside = v.filter((value) => value < 0).length;
    if (!inside || inside === 8) continue;
    let x = 0, y = 0, z = 0, count = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const share = v[a] / (v[a] - v[b]);
      x += corner[a][0] + (corner[b][0] - corner[a][0]) * share;
      y += corner[a][1] + (corner[b][1] - corner[a][1]) * share;
      z += corner[a][2] + (corner[b][2] - corner[a][2]) * share;
      count += 1;
    }
    index[i + nx * (j + ny * k)] = placeList.length / 3;
    placeList.push(low[0] + (i + x / count) * cell, low[1] + (j + y / count) * cell, low[2] + (k + z / count) * cell);
  }
  const at = (i, j, k) => index[i + nx * (j + ny * k)];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) faceList.push(a, c, b, a, d, c); else faceList.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const here = values[i + nx * (j + ny * k)] < 0;
    if (here !== values[i + 1 + nx * (j + ny * k)] < 0) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !here);
    if (here !== values[i + nx * (j + 1 + ny * k)] < 0) quad(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !here);
    if (here !== values[i + nx * (j + ny * (k + 1))] < 0) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !here);
  }
  return {placeList, faceList};
}

// points of each sole of a meshed skin, with the bones that carry them: what a check of the hooves measures
export function solesOf(geometry) {
  const {position, aBones, aWeights, aPart} = geometry.attributes;
  const legList = [[], [], [], []];
  for (let n = 0; n < position.count; n += 1) {
    if (aPart.getX(n) < 0.5 || position.getY(n) > 0.02) continue;
    const leg = Math.floor((aBones.getX(n) - BONE.legs) / 4);
    legList[leg]?.push({at: [position.getX(n), position.getY(n), position.getZ(n)], bones: [0, 1, 2, 3].map((k) => aBones.getComponent(n, k)),
      weights: [0, 1, 2, 3].map((k) => aWeights.getComponent(n, k))});
  }
  return legList;
}

// the skin of the horse as a geometry: place, normal, the four bones that carry each vertex, what it is and how much light reaches it
export function buildHorseGeometry(cell) {
  const {field, list} = buildField();
  const {placeList, faceList} = mesh(field, cell);
  const count = placeList.length / 3;
  const normal = new Float32Array(count * 3), bones = new Float32Array(count * 4), weights = new Float32Array(count * 4), extra = new Float32Array(count), parts = new Float32Array(count * 4);
  const nearest = new Float64Array(BONE_COUNT);
  const e = 0.004;
  for (let n = 0; n < count; n += 1) {
    let x = placeList[n * 3], y = placeList[n * 3 + 1], z = placeList[n * 3 + 2];
    let gx = 0, gy = 0, gz = 0;
    for (let step = 0; step < 2; step += 1) {
      const d = field(x, y, z);
      gx = field(x + e, y, z) - d; gy = field(x, y + e, z) - d; gz = field(x, y, z + e) - d;
      const long = Math.hypot(gx, gy, gz) || 1;
      gx /= long; gy /= long; gz /= long;
      const move = Math.max(-cell, Math.min(cell, d)) * 0.8;
      x -= gx * move; y -= gy * move; z -= gz * move;
    }
    placeList[n * 3] = x; placeList[n * 3 + 1] = y; placeList[n * 3 + 2] = z;
    normal.set([gx, gy, gz], n * 3);
    let shade = 1;
    for (const [reach, weight] of [[0.035, 0.35], [0.11, 0.4], [0.24, 0.25]]) {
      shade -= weight * (1 - Math.max(0, Math.min(1, field(x + gx * reach, y + gy * reach, z + gz * reach) / reach)));
    }
    nearest.fill(1);
    let part = 0, best = 1;
    for (const p of list) {
      if (Math.hypot(x - p.cx, y - p.cy, z - p.cz) - p.cr > 0.16) continue;
      const d = measure(p, x, y, z);
      if (d < nearest[p.bone]) nearest[p.bone] = d;
      if (d < best) { best = d; part = p.part; }
    }
    extra[n] = Math.max(0.15, shade);
    if (part) parts[n * 4 + part - 1] = 1;
    const least = Math.min(...nearest);
    const ranked = Array.from(nearest, (d, bone) => [Math.exp(-(d - least) / 0.028), bone]).sort((a, b) => b[0] - a[0]).slice(0, 4);
    const total = ranked.reduce((sum, [w]) => sum + w, 0);
    ranked.forEach(([w, bone], k) => { bones[n * 4 + k] = bone; weights[n * 4 + k] = w / total; });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("aBones", new THREE.BufferAttribute(bones, 4));
  geometry.setAttribute("aWeights", new THREE.BufferAttribute(weights, 4));
  geometry.setAttribute("aShade", new THREE.BufferAttribute(extra, 1));
  geometry.setAttribute("aPart", new THREE.BufferAttribute(parts, 4));    // hoof, eye, muzzle, ear
  geometry.setIndex(faceList);
  return geometry;
}
