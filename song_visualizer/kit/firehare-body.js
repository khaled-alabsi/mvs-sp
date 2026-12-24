// The hare of the effect `firehare`: its body as a distance field of muscles and bones, meshed once, with the weights of its bones and
// the length of its coat. x runs forward, y up, z to the side; the back stands 0.8 high, the ears end at 1.4.
import * as THREE from "three";

export const BONE = {hips: 0, loin: 1, chest: 2, neck: 3, head: 4, tail: 5, ears: 6, legs: 10};    // each ear: root, tip; each leg: upper, lower, foot
export const BONE_COUNT = 22;
export const JOINT = {
  fore: {top: [0.33, 0.6], mid: [0.215, 0.41], low: [0.3, 0.115], toe: [0.375, 0.026], z: 0.082},
  hind: {top: [-0.4, 0.61], mid: [-0.2, 0.43], low: [-0.575, 0.235], toe: [-0.275, 0.026], z: 0.105},
  spine: [-0.08, 0.66], back: [-0.24, 0.68], withers: [0.18, 0.66], neck: [0.36, 0.64], poll: [0.56, 0.8], tail: [-0.6, 0.66], ear: [0.575, 0.9], earTip: [0.55, 1.13],
};
const PART = {coat: 0, eye: 1, nose: 2, ear: 3, pad: 4};

function buildPrimitives() {
  const list = [], cutList = [];
  // a cone with round ends from a to b; `flat` narrows it from side to side; `fur` is how long the coat is there
  const cone = (bone, a, b, ra, rb, {k = 0.05, flat = 1, part = PART.coat, fur = 0.05} = {}) => list.push({a, b, ra, rb, k, flat, part, bone, fur});
  const ball = (bone, at, radii, {k = 0.05, part = PART.coat, fur = 0.05} = {}) => list.push({at, radii, k, part, bone, fur});
  const hollow = (at, radii, k = 0.012) => cutList.push({at, radii, k, flat: 1});

  // a deep narrow chest, a belly drawn up, a strong round rump: a runner, never a ball
  ball(BONE.chest, [0.2, 0.535, 0], [0.24, 0.178, 0.122], {k: 0.07, fur: 0.055});
  ball(BONE.chest, [0.33, 0.55, 0], [0.13, 0.135, 0.105], {k: 0.05, fur: 0.06});
  cone(BONE.chest, [0.32, 0.655, 0], [0.02, 0.655, 0], 0.07, 0.085, {k: 0.06});
  cone(BONE.loin, [0.08, 0.6, 0], [-0.22, 0.635, 0], 0.115, 0.115, {flat: 0.92, k: 0.07, fur: 0.055});
  ball(BONE.hips, [-0.4, 0.615, 0], [0.225, 0.172, 0.135], {k: 0.07, fur: 0.055});
  ball(BONE.hips, [-0.52, 0.58, 0], [0.12, 0.13, 0.11], {k: 0.05, fur: 0.055});
  cone(BONE.neck, [0.33, 0.61, 0], [0.55, 0.77, 0], 0.098, 0.07, {flat: 0.86, k: 0.06, fur: 0.05});
  ball(BONE.tail, [-0.675, 0.665, 0], [0.062, 0.05, 0.04], {k: 0.02, fur: 0.075});

  // the head: a long wedge, big eyes high on its sides, split lip, long whiskered cheeks
  ball(BONE.head, [0.6, 0.835, 0], [0.09, 0.078, 0.066], {k: 0.04, fur: 0.024});
  cone(BONE.head, [0.63, 0.835, 0], [0.785, 0.765, 0], 0.064, 0.034, {flat: 0.84, k: 0.03, fur: 0.012});
  cone(BONE.head, [0.62, 0.79, 0], [0.75, 0.74, 0], 0.044, 0.024, {flat: 0.9, k: 0.03, fur: 0.018});
  for (const side of [-1, 1]) {
    ball(BONE.head, [0.77, 0.758, side * 0.016], [0.033, 0.024, 0.018], {k: 0.012, fur: 0.008});
    ball(BONE.head, [0.628, 0.8, side * 0.036], [0.052, 0.045, 0.028], {k: 0.025, fur: 0.026});
    ball(BONE.head, [0.657, 0.862, side * 0.05], [0.036, 0.022, 0.018], {k: 0.016, fur: 0.008});
    ball(BONE.head, [0.659, 0.84, side * 0.0555], [0.024, 0.022, 0.0155], {k: 0.003, part: PART.eye, fur: 0});
    const ear = BONE.ears + (side > 0 ? 2 : 0);
    // an ear is a leaf: narrow at its root, widest past the middle, cupped to the front
    cone(ear, [0.585, 0.88, side * 0.032], [0.57, 0.99, side * 0.046], 0.026, 0.032, {k: 0.016, part: PART.ear, fur: 0.014});
    ball(ear, [0.56, 1.09, side * 0.058], [0.022, 0.17, 0.045], {k: 0.018, part: PART.ear, fur: 0.012});
    ball(ear + 1, [0.544, 1.21, side * 0.066], [0.018, 0.175, 0.041], {k: 0.018, part: PART.ear, fur: 0.012});
    hollow([0.6, 1.13, side * 0.072], [0.036, 0.2, 0.029]);
  }
  ball(BONE.head, [0.806, 0.775, 0], [0.013, 0.012, 0.018], {k: 0.006, part: PART.nose, fur: 0});

  for (let leg = 0; leg < 4; leg += 1) {
    const fore = leg < 2, side = leg % 2 ? 1 : -1, joint = fore ? JOINT.fore : JOINT.hind, first = BONE.legs + leg * 3, z = side * joint.z;
    if (fore) {
      ball(BONE.chest, [0.3, 0.575, side * 0.075], [0.1, 0.13, 0.05], {k: 0.04, fur: 0.045});                  // shoulder
      cone(first, [0.31, 0.55, side * 0.082], [0.225, 0.42, z], 0.066, 0.044, {flat: 0.8, k: 0.04, fur: 0.035});
      cone(first + 1, [0.215, 0.42, z], [0.295, 0.13, z], 0.04, 0.023, {k: 0.022, fur: 0.02});
      cone(first + 2, [0.3, 0.12, z], [0.33, 0.045, z], 0.0225, 0.025, {k: 0.014, fur: 0.018});
      cone(first + 2, [0.325, 0.035, z], [0.37, 0.026, z], 0.027, 0.021, {k: 0.012, part: PART.pad, fur: 0.018});
    } else {
      ball(BONE.hips, [-0.37, 0.56, side * 0.09], [0.165, 0.16, 0.07], {k: 0.05, fur: 0.05});                   // the thigh that throws it
      cone(first, [-0.36, 0.56, side * 0.095], [-0.215, 0.44, z], 0.085, 0.052, {flat: 0.72, k: 0.05, fur: 0.045});
      cone(first + 1, [-0.215, 0.435, z], [-0.55, 0.25, z], 0.06, 0.028, {flat: 0.8, k: 0.035, fur: 0.03});
      ball(first + 1, [-0.575, 0.242, z], [0.028, 0.03, 0.023], {k: 0.016, fur: 0.02});
      cone(first + 2, [-0.575, 0.23, z], [-0.35, 0.046, z], 0.024, 0.027, {k: 0.014, fur: 0.02});
      cone(first + 2, [-0.35, 0.042, z], [-0.28, 0.028, z], 0.031, 0.024, {k: 0.012, part: PART.pad, fur: 0.02});
    }
  }
  return {list, cutList};
}

function coneDistance(p, x, y, z) {
  const [ax, ay, az] = p.a, [bx, by, bz] = p.b;
  const zz = p.flat === 1 ? z : az + (z - az) / p.flat;
  const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = zz - az;
  const share = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return (Math.hypot(px - dx * share, py - dy * share, pz - dz * share) - (p.ra + (p.rb - p.ra) * share)) * Math.min(1, p.flat * 1.15);
}

function ballDistance(p, x, y, z) {
  const u = (x - p.at[0]) / p.radii[0], v = (y - p.at[1]) / p.radii[1], w = (z - p.at[2]) / p.radii[2];
  const near = Math.hypot(u, v, w), slope = Math.hypot(u / p.radii[0], v / p.radii[1], w / p.radii[2]);
  return slope < 1e-6 ? -Math.min(...p.radii) : near * (near - 1) / slope;
}
const measure = (p, x, y, z) => (p.radii ? ballDistance(p, x, y, z) : coneDistance(p, x, y, z));

// each primitive's own ball, so that far ones are skipped
function bound(p) {
  const centre = p.radii ? p.at : [0, 1, 2].map((n) => (p.a[n] + p.b[n]) / 2);
  const reach = p.radii ? Math.max(...p.radii) : Math.hypot(...[0, 1, 2].map((n) => p.b[n] - p.a[n])) / 2 + Math.max(p.ra, p.rb);
  return Object.assign(p, {cx: centre[0], cy: centre[1], cz: centre[2], cr: reach});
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
    return value;
  };
  return {field, list};
}

// A mesh by surface nets: one vertex in each cell the skin passes through
function mesh(field, cell) {
  const low = [-0.78, -0.03, -0.21], high = [0.86, 1.42, 0.21];
  const [nx, ny, nz] = [0, 1, 2].map((n) => Math.ceil((high[n] - low[n]) / cell) + 1);
  const values = new Float32Array(nx * ny * nz);
  const STEP = 4, far = cell * STEP * 2.3;
  for (let k = 0; k < nz; k += STEP) for (let j = 0; j < ny; j += STEP) for (let i = 0; i < nx; i += STEP) {
    const d = field(low[0] + (i + 1.5) * cell, low[1] + (j + 1.5) * cell, low[2] + (k + 1.5) * cell);
    for (let c = k; c < Math.min(nz, k + STEP); c += 1) for (let b = j; b < Math.min(ny, j + STEP); b += 1) for (let a = i; a < Math.min(nx, i + STEP); a += 1) {
      values[a + nx * (b + ny * c)] = Math.abs(d) > far ? d : field(low[0] + a * cell, low[1] + b * cell, low[2] + c * cell);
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

// the skin as a geometry: place, normal, four bones and their weights, and `aCoat`: what it is, how much light reaches it, how long the coat is
export function buildHareGeometry(cell = 0.0105) {
  const {field, list} = buildField();
  const {placeList, faceList} = mesh(field, cell);
  const count = placeList.length / 3;
  const normal = new Float32Array(count * 3), bones = new Float32Array(count * 4), weights = new Float32Array(count * 4), coat = new Float32Array(count * 3);
  const nearest = new Float64Array(BONE_COUNT);
  const e = 0.0025;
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
    for (const [reach, weight] of [[0.02, 0.3], [0.06, 0.4], [0.14, 0.3]]) {
      shade -= weight * (1 - Math.max(0, Math.min(1, field(x + gx * reach, y + gy * reach, z + gz * reach) / reach)));
    }
    nearest.fill(1);
    let part = 0, best = 1, furSum = 0, furWeight = 0;
    for (const p of list) {
      if (Math.hypot(x - p.cx, y - p.cy, z - p.cz) - p.cr > 0.12) continue;
      const d = measure(p, x, y, z);
      if (d < nearest[p.bone]) nearest[p.bone] = d;
      if (d < best) { best = d; part = p.part; }
      const w = Math.exp(-Math.max(d, 0) / 0.012);
      furSum += p.fur * w; furWeight += w;
    }
    const least = Math.min(...nearest);
    const ranked = Array.from(nearest, (d, bone) => [Math.exp(-(d - least) / 0.02), bone]).sort((a, b) => b[0] - a[0]).slice(0, 4);
    const total = ranked.reduce((sum, [w]) => sum + w, 0);
    ranked.forEach(([w, bone], k) => { bones[n * 4 + k] = bone; weights[n * 4 + k] = w / total; });
    coat.set([part, Math.max(0.12, shade), part === PART.eye || part === PART.nose ? 0 : furSum / Math.max(furWeight, 1e-6)], n * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("aBones", new THREE.BufferAttribute(bones, 4));
  geometry.setAttribute("aWeights", new THREE.BufferAttribute(weights, 4));
  geometry.setAttribute("aCoat", new THREE.BufferAttribute(coat, 3));
  geometry.setIndex(faceList);
  return geometry;
}
