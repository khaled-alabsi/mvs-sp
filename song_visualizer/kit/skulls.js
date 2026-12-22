// Skulls with real forms: the shape is worked out as a distance field (brow, deep sockets, nose hole, cheek bones, hollow cheeks, a jaw of
// its own) and turned into a surface. Hollows are painted dark, so they stay deep in any light. Human skull, its jaw, and a horse's head.
import * as THREE from "three";
import {join, noise3} from "./bones.js";

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const length = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

// ------------------------------------------------------------------------------------------------ distances
function ell(x, y, z, cx, cy, cz, rx, ry, rz, turn = 0) {
  let [px, py, pz] = [x - cx, y - cy, z - cz];
  if (turn) [px, py] = [px * Math.cos(turn) - py * Math.sin(turn), px * Math.sin(turn) + py * Math.cos(turn)];
  const k0 = length(px / rx, py / ry, pz / rz);
  const k1 = length(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

// A rod from a to b that is `ra` thick at a and `rb` at b
function rod(x, y, z, a, b, ra, rb = ra) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const share = clamp01(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz));
  return length(x - a[0] - dx * share, y - a[1] - dy * share, z - a[2] - dz * share) - (ra + (rb - ra) * share);
}

const join2 = (a, b, soft) => {
  const h = clamp01(0.5 + (0.5 * (b - a)) / soft);
  return b + (a - b) * h - soft * h * (1 - h);
};
const carve = (a, b, soft) => -join2(-a, b, soft);       // `b` cut out of `a`

// ------------------------------------------------------------------------------------------------ from a field to a surface
function surface(field, low, high, cell) {
  const [nx, ny, nz] = [0, 1, 2].map((axis) => Math.ceil((high[axis] - low[axis]) / cell) + 1);
  const values = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += 1) for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) values[at(i, j, k)] = field(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell);
  const spots = [];
  const indexOf = new Int32Array(nx * ny * nz).fill(-1);
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const corner = new Float32Array(8);
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    let inside = 0;
    for (let c = 0; c < 8; c += 1) {
      corner[c] = values[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
      if (corner[c] < 0) inside += 1;
    }
    if (inside === 0 || inside === 8) continue;
    let [sx, sy, sz, count] = [0, 0, 0, 0];
    for (const [a, b] of EDGES) {
      if ((corner[a] < 0) === (corner[b] < 0)) continue;
      const share = corner[a] / (corner[a] - corner[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * share;
      sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * share;
      sz += (a >> 2) + ((b >> 2) - (a >> 2)) * share;
      count += 1;
    }
    indexOf[at(i, j, k)] = spots.length / 3;
    spots.push(low[0] + (i + sx / count) * cell, low[1] + (j + sy / count) * cell, low[2] + (k + sz / count) * cell);
  }
  const indices = [];
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const p = at(i, j, k);
    for (let axis = 0; axis < 3; axis += 1) {
      const isIn = values[p] < 0;
      if (isIn === (values[p + step[axis]] < 0)) continue;
      const [b, c] = [step[(axis + 1) % 3], step[(axis + 2) % 3]];
      const quad = [indexOf[p - b - c], indexOf[p - c], indexOf[p], indexOf[p - b]];
      if (quad.some((index) => index < 0)) continue;
      if (!isIn) quad.reverse();
      indices.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}

const BONE = new THREE.Color(0xc4b48a);
const DIRT = new THREE.Color(0x4e3a1e);
const HOLE = new THREE.Color(0x0a0604);

// Old bone: brown where the earth stayed, dark in every hollow. `hollow(x, y, z)`: 0 to 1, how deep inside a hole
function paint(geometry, field, reach, hollow = null) {
  const spots = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const data = new Float32Array(spots.count * 3);
  const colour = new THREE.Color();
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    let shut = 0;
    if (field) for (const share of [0.35, 0.75, 1.5]) {
      const far = reach * share;
      shut += Math.max(0, far - field(x + normals.getX(index) * far, y + normals.getY(index) * far, z + normals.getZ(index) * far)) / far;
    }
    const patch = clamp01((noise3(x * 34, y * 34, z * 34) - 0.42) * 3.2);
    const speck = clamp01((noise3(x * 150 + 3, y * 150, z * 150) - 0.6) * 5);
    colour.copy(BONE).lerp(DIRT, Math.min(1, patch * 0.75 + speck * 0.6 + shut * 0.45));
    colour.multiplyScalar(1 - clamp01(shut * 0.55));
    if (hollow) colour.lerp(HOLE, hollow(x, y, z));
    data.set([colour.r, colour.g, colour.b], index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));

  return geometry;
}

function tooth(x, y, z, wide, high, sides, pointDown, lean = 0) {
  const shape = new THREE.CylinderGeometry(pointDown ? wide : wide * 0.55, pointDown ? wide * 0.55 : wide, high, sides);
  shape.rotateX(lean).translate(x, y, z);
  return paint(shape, null, 0);
}

// ------------------------------------------------------------------------------------------------ the human skull
// Its origin is where the neck holds it, the face looks to +z. `detail`: 0 for the army, 1 for one seen close, 2 for a giant
function skullField(x, y, z) {
  const side = Math.abs(x);
  let d = ell(x, y, z, 0, 0.112, -0.008, 0.093, 0.085, 0.112);                             // the brain case
  d = join2(d, ell(x, y, z, 0, 0.118, 0.04, 0.078, 0.066, 0.068), 0.02);                     // forehead
  d = join2(d, ell(x, y, z, 0, 0.052, 0.062, 0.05, 0.05, 0.046), 0.018);                     // upper face
  d = join2(d, ell(x, y, z, 0, 0.026, 0.078, 0.04, 0.024, 0.038), 0.012);                    // where the teeth sit
  d = join2(d, rod(side, y, z, [0.004, 0.103, 0.108], [0.044, 0.112, 0.104], 0.012, 0.016), 0.008);      // brow ridge
  d = join2(d, rod(side, y, z, [0.044, 0.112, 0.104], [0.078, 0.092, 0.07], 0.016, 0.011), 0.008);
  d = join2(d, rod(side, y, z, [0.074, 0.093, 0.072], [0.07, 0.056, 0.082], 0.01, 0.015), 0.01);        // the outer rim of the eye
  d = join2(d, rod(side, y, z, [0.07, 0.056, 0.082], [0.034, 0.05, 0.096], 0.016, 0.009), 0.01);        // cheek bone under the eye
  d = join2(d, rod(side, y, z, [0.074, 0.055, 0.07], [0.098, 0.052, 0.012], 0.011, 0.007), 0.006);      // the arch to the ear
  d = carve(d, ell(side, y, z, 0.039, 0.078, 0.122, 0.03, 0.027, 0.058, 0.22), 0.007);       // eye sockets
  d = carve(d, ell(side, y, z, 0.116, 0.086, 0.04, 0.03, 0.04, 0.044), 0.014);               // temples
  d = carve(d, ell(side, y, z, 0.072, 0.018, 0.076, 0.028, 0.028, 0.05), 0.012);             // under the cheek bones
  d = carve(d, ell(side, y, z, 0.007, 0.046, 0.126, 0.0095, 0.021, 0.042, -0.38), 0.003);    // the nose hole
  d = carve(d, ell(x, y, z, 0, -0.006, 0.05, 0.028, 0.024, 0.052), 0.008);                   // the palate
  d = Math.max(d, 0.012 - y);                                                               // nothing below the teeth line
  d = carve(d, ell(x, y, z, 0, 0.008, -0.075, 0.1, 0.045, 0.07), 0.012);                     // the base behind
  return d + (noise3(x * 90, y * 90, z * 90) - 0.5) * 0.0022;
}

const skullHollow = (x, y, z) => {
  const side = Math.abs(x);
  const eye = clamp01(1 - (ell(side, y, z, 0.039, 0.078, 0.11, 0.028, 0.026, 0.05, 0.22) + 0.002) / 0.006) * clamp01((0.106 - z) / 0.018 + 0.25);
  const nose = clamp01(1 - ell(side, y, z, 0.007, 0.046, 0.12, 0.01, 0.022, 0.045, -0.38) / 0.004);
  return Math.max(eye, nose);
};

export function buildSkullShape(detail) {
  const cell = [0.0105, 0.0036, 0.0025][detail];
  const sides = [4, 8, 10][detail];
  const parts = [paint(surface(skullField, [-0.125, -0.005, -0.14], [0.125, 0.215, 0.145], cell), skullField, 0.02, skullHollow)];
  for (let number = 0; number < 12; number += 1) {
    const turn = ((number - 5.5) / 5.5) * 1.12;
    const isFang = number === 3 || number === 8;
    if (number === 9) continue;          // one is lost
    parts.push(tooth(Math.sin(turn) * 0.038, (isFang ? -0.002 : 0.003) + (noise3(number * 1.7, 8, 2) - 0.5) * 0.007, 0.077 + Math.cos(turn) * 0.037, (number > 3 && number < 8 ? 0.0041 : 0.0033) * (0.8 + noise3(number, 6, 4) * 0.4),
                     isFang ? 0.033 : 0.014 + noise3(number * 2.3, 2, 3) * 0.018, sides, false, (noise3(number, 3, 9) - 0.5) * 0.4));
  }
  parts.push(paint(new THREE.SphereGeometry(0.02, sides + 2, sides).translate(0, 0.012, -0.022), null, 0));

  return join(parts);
}

// The lower jaw, with its origin in the joint beside the ears
function jawField(x, y, z) {
  const side = Math.abs(x);
  let d = rod(side, y, z, [0.064, -0.058, 0.03], [0.04, -0.06, 0.082], 0.0095, 0.0105);
  d = join2(d, rod(side, y, z, [0.04, -0.06, 0.082], [0.012, -0.062, 0.104], 0.0105, 0.012), 0.008);
  d = join2(d, ell(x, y, z, 0, -0.066, 0.102, 0.024, 0.019, 0.015), 0.012);                   // chin
  d = join2(d, rod(side, y, z, [0.068, -0.058, 0.024], [0.079, -0.002, 0.0], 0.012, 0.0085), 0.012);      // up to the joint
  d = join2(d, rod(side, y, z, [0.07, -0.042, 0.03], [0.068, -0.005, 0.036], 0.011, 0.0045), 0.01);
  d = join2(d, ell(side, y, z, 0.066, -0.054, 0.026, 0.011, 0.02, 0.022), 0.01);              // the corner of the jaw
  return d + (noise3(x * 90 + 5, y * 90, z * 90) - 0.5) * 0.0022;
}

export function buildJawShape(detail) {
  const cell = [0.009, 0.0033, 0.0024][detail];
  const sides = [4, 8, 10][detail];
  const parts = [paint(surface(jawField, [-0.1, -0.095, -0.016], [0.1, 0.012, 0.128], cell), jawField, 0.014)];
  for (let number = 0; number < 12; number += 1) {
    const turn = ((number - 5.5) / 5.5) * 1.1;
    const isFang = number === 2 || number === 9;
    parts.push(tooth(Math.sin(turn) * 0.036, isFang ? -0.042 : -0.046, 0.068 + Math.cos(turn) * 0.035, 0.0037, isFang ? 0.027 : 0.018 + noise3(number, 5, 1) * 0.005, sides, true));
  }

  return join(parts);
}

// ------------------------------------------------------------------------------------------------ the horse's head
// Its origin is at the top of the neck, the nose points to +z and down
function horseField(x, y, z) {
  const side = Math.abs(x);
  let d = ell(x, y, z, 0, 0.0, 0.02, 0.115, 0.11, 0.15);
  d = join2(d, rod(x, y, z, [0, 0.015, 0.1], [0, -0.3, 0.39], 0.082, 0.04), 0.04);             // the long nose
  d = join2(d, ell(x, y, z, 0, -0.33, 0.42, 0.058, 0.05, 0.062), 0.028);                       // muzzle
  d = join2(d, rod(side, y, z, [0.085, 0.045, 0.02], [0.1, -0.045, 0.14], 0.03, 0.022), 0.016);           // rim over the eye
  d = join2(d, rod(side, y, z, [0.085, -0.06, 0.05], [0.036, -0.21, 0.27], 0.022, 0.008), 0.012);         // the ridge of the face
  d = carve(d, ell(side, y, z, 0.116, -0.012, 0.085, 0.052, 0.042, 0.048), 0.008);             // eye sockets
  d = carve(d, ell(side, y, z, 0.11, -0.13, 0.16, 0.052, 0.058, 0.11), 0.016);                 // hollow cheek
  d = carve(d, ell(side, y, z, 0.03, -0.29, 0.455, 0.018, 0.024, 0.05), 0.004);                // nostrils
  d = carve(d, rod(x, y, z, [0, -0.2, 0.19], [0, -0.45, 0.43], 0.035, 0.055), 0.01);           // the mouth under the nose
  return d + (noise3(x * 30, y * 30, z * 30) - 0.5) * 0.007;
}

const horseJawField = (x, y, z) => {
  const side = Math.abs(x);
  let d = rod(side, y, z, [0.075, -0.19, 0.03], [0.022, -0.41, 0.36], 0.024, 0.02);
  d = join2(d, rod(side, y, z, [0.075, -0.19, 0.03], [0.09, -0.02, -0.02], 0.028, 0.018), 0.02);
  d = join2(d, ell(side, y, z, 0.07, -0.18, 0.05, 0.016, 0.065, 0.075), 0.02);
  return join2(d, ell(x, y, z, 0, -0.41, 0.37, 0.035, 0.022, 0.03), 0.02) + (noise3(x * 30 + 2, y * 30, z * 30) - 0.5) * 0.006;
};

export function buildHorseHead() {
  const hollow = (x, y, z) => clamp01(1 - ell(Math.abs(x), y, z, 0.116, -0.012, 0.085, 0.05, 0.04, 0.046) / 0.012);
  const parts = [paint(surface(horseField, [-0.15, -0.43, -0.15], [0.15, 0.13, 0.52], 0.0085), horseField, 0.05, hollow),
                 paint(surface(horseJawField, [-0.13, -0.46, -0.06], [0.13, 0.01, 0.43], 0.0085), horseJawField, 0.04)];
  for (const half of [-1, 1]) {
    for (let number = 0; number < 8; number += 1) {
      const share = number / 7;
      parts.push(tooth(half * (0.04 - share * 0.012), -0.25 - share * 0.115, 0.22 + share * 0.17 + 0.012, 0.009, 0.034, 6, false, -0.72));
      parts.push(tooth(half * (0.042 - share * 0.018), -0.295 - share * 0.105, 0.19 + share * 0.17, 0.008, 0.03, 6, true, -0.62));
    }
    const ear = new THREE.ConeGeometry(0.03, 0.15, 7).rotateX(-0.35).rotateZ(-half * 0.3).translate(half * 0.078, 0.15, -0.03);
    parts.push(paint(ear, null, 0));
  }

  return join(parts);
}
