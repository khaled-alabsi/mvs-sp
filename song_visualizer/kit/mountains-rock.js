// A giant of rock: one surface built by the body (feet, shins, knees, thighs, hips, waist, the cliff of a chest, two ridges of shoulders, arms with
// elbows, fists with fingers of stone, a sharp peak between the shoulders), broken into slabs, and a skeleton that bends it from a sleeping range
// to a standing giant. Heights are in units of a hundred metres: a standing giant is about 43, a pine 0.25.
import * as THREE from "three";
import {clamp, mix} from "./song.js";

// Where each bone turns in the standing shape, and which bone carries it
const BONES = [[0, 0, 0, -1], [0, 13.5, 0, 0], [0, 19, 0, 1], [0, 30, 0, 2], [-13.5, 27, -0.5, 2], [-17, 18.5, 0, 4], [13.5, 27, -0.5, 2], [17, 18.5, 0, 6],
  [-5.5, 13.5, 0, 1], [-8.8, 7.5, 1.2, 8], [5.5, 13.5, 0, 1], [8.8, 7.5, 1.2, 10], [-19.9, 7.3, 2.9, 5], [19.9, 7.3, 2.9, 7]];     // the last two: fingers

// The masses: from, to, radius at each end, how flat from front to back, the bone that carries them, and how rough they may be (1 as rough as a cliff)
const MASSES = [
  [[-3.6, 13.6, 0], [3.6, 13.6, 0], 4.4, 4.4, 0.8, 1, 0.8],                  // the hips
  [[0, 13, 0], [0, 19.5, 0], 4.6, 4.7, 0.74, 1, 0.7],                        // the waist
  [[0, 20.5, -0.6], [0, 26, -0.3], 5.6, 8, 0.6, 2, 1],                       // the chest, one cliff
  [[-7.2, 24.6, 0.6], [7.2, 24.6, 0.6], 4.2, 4.2, 0.62, 2, 0.8],
  [[0, 28, -0.5], [0, 32.5, 0], 3.3, 2.9, 0.85, 3, 0.7],                     // the neck
  [[0, 33, 0], [0, 36, -0.2], 3.3, 2.7, 0.85, 3, 0.3],                       // where a head would be
  [[0, 35.5, -0.4], [0.9, 44, -1.2], 2.5, 0.1, 0.8, 3, 0.35],                // and ends in a sharp peak
  [[-1.9, 37.5, 0.7], [-0.8, 37.5, 0.7], 0.95, 0.95, 1, 3, 0.1],             // a shelf under the tip, for a hut
];
for (const side of [-1, 1]) {
  const [upper, fore, thigh, shin, fingers] = side < 0 ? [4, 5, 8, 9, 12] : [6, 7, 10, 11, 13];
  const at = (x, y, z) => [side * x, y, z];
  MASSES.push(
    [at(3, 28.2, -1), at(13.8, 27.6, -0.5), 4.3, 4.4, 0.8, 2, 0.75],         // a shoulder, a long ridge
    [at(8.5, 29.5, -2), at(10, 34.5, -3.2), 2.3, 0.2, 0.75, 2, 0.6], [at(13.5, 29.5, -1.5), at(16.5, 32.8, -2.6), 2.2, 0.2, 0.75, 2, 0.6],
    [at(14.6, 26.5, -0.5), at(17.8, 19.5, -0.2), 3.9, 2.6, 0.9, upper, 0.6],  // upper arm
    [at(18.2, 19, -0.9), at(19.6, 17.4, -2.2), 3.7, 2.4, 1, fore, 0.45],      // the elbow
    [at(18, 17.5, 0.2), at(19.7, 10.5, 2), 2.5, 3.5, 0.9, fore, 0.55],        // forearm, heavier toward the hand
    [at(19.8, 9.6, 2.3), at(20, 7.4, 2.8), 3.3, 3.1, 0.68, fore, 0.3],        // the palm, a slab
    [at(17.7, 9, 3.8), at(16.7, 5.4, 5.2), 1.25, 0.85, 1, fingers, 0.14],     // the thumb
    [at(5.4, 13.4, 0), at(8.6, 8, 1), 4.7, 3.5, 0.9, thigh, 0.65],            // thigh
    [at(8.9, 7.8, 2.2), at(9, 6.6, 2.8), 3.5, 3.1, 1, shin, 0.5],             // the knee
    [at(8.8, 6.6, 1), at(10.6, 0.5, 0.4), 3.2, 3.7, 0.9, shin, 0.65],         // shin
    [at(10.8, 0.2, 0.5), at(11.8, -0.2, 6.4), 3.6, 2.5, 1, shin, 0.45],       // the foot
    [at(11, -5, 1), at(11, 0, 1), 4.6, 3.8, 1, shin, 0.8],
  );
  for (const [offset, reach] of [[-2.5, 3.6], [-0.85, 2.6], [0.85, 2.7], [2.5, 3.5]]) {    // four fingers
    MASSES.push([at(19.9 + offset * 0.85, 7.4, 2.9), at(20 + offset * 1.12, reach, 3.6), 0.92, 0.62, 1, fingers, 0.1]);
  }
}
const BOUNDS = {low: [-30, -7, -13], high: [30, 46, 15]};
// An arm bends at the shoulder alone. Where a hand comes near a thigh or the waist the surface is parted, or it would be drawn out into spikes
const isArm = (number) => (number >= 4 && number <= 7) || number >= 12;
const isLower = (number) => number === 0 || number === 1 || (number >= 8 && number <= 11);

const chance = (x, y, z) => {
  let value = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  value = Math.imul(value ^ (value >>> 13), 1103515245);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
};
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); fz *= fz * (3 - 2 * fz);
  const a = mix(mix(chance(ix, iy, iz), chance(ix + 1, iy, iz), fx), mix(chance(ix, iy + 1, iz), chance(ix + 1, iy + 1, iz), fx), fy);
  const b = mix(mix(chance(ix, iy, iz + 1), chance(ix + 1, iy, iz + 1), fx), mix(chance(ix, iy + 1, iz + 1), chance(ix + 1, iy + 1, iz + 1), fx), fy);
  return mix(a, b, fz);
}
// Sharp crests and narrow gullies, 0 to 1
export function ridged(x, y, z, octaves) {
  let sum = 0, weight = 0.55, most = 0, carry = 1;
  for (let octave = 0; octave < octaves; octave += 1) {
    let value = 1 - Math.abs(noise3(x, y, z) * 2 - 1);
    value *= value;
    sum += value * weight * carry;
    most += weight;
    carry = clamp(value * 1.8, 0.25, 1);
    x = x * 2.07 + 11.3; y = y * 2.07 + 5.1; z = z * 2.07 + 7.7;
    weight *= 0.52;
  }
  return sum / most;
}
// The number of the broken block a place lies in: every block stands out or back by its own, so the rock has flat faces and hard edges
function block(x, y, z) {
  const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5), iz = Math.floor(z - 0.5);
  let best = 1e9, own = 0;
  for (let c = 0; c < 8; c += 1) {
    const a = ix + (c & 1), b = iy + ((c >> 1) & 1), d = iz + (c >> 2);
    const dx = a + 0.15 + 0.7 * chance(a, b, d) - x, dy = b + 0.15 + 0.7 * chance(b, d, a) - y, dz = d + 0.15 + 0.7 * chance(d, a, b) - z;
    const far = dx * dx + dy * dy + dz * dz;
    if (far < best) { best = far; own = chance(a + 57, b + 113, d + 7); }
  }
  return own - 0.5;
}

// How far a place is from one mass: a rounded cone, pressed flat from front to back
function massDistance(x, y, z, {from, along, long2, r1, r2, flat}) {
  const px = x - from[0], py = y - from[1];
  const pz = (z - from[2]) / flat;
  const share = clamp((px * along[0] + py * along[1] + pz * along[2]) / long2);
  const dx = px - along[0] * share, dy = py - along[1] * share, dz = pz - along[2] * share;
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - mix(r1, r2, share)) * Math.min(1, flat);
}
const massList = MASSES.map(([from, to, r1, r2, flat, bone, rough]) => {
  const along = [to[0] - from[0], to[1] - from[1], (to[2] - from[2]) / flat];
  return {from, along, long2: along[0] ** 2 + along[1] ** 2 + along[2] ** 2, r1, r2, flat, bone, rough};
});
const soft = (a, b, k) => {
  const share = clamp(0.5 + (b - a) / (2 * k));
  return mix(b, a, share) - k * share * (1 - share);
};
// The shape without its crags, and how rough it may be there
let roughHere = 1;
function smoothShape(x, y, z) {
  let near = 1e9, least = 1e9;
  for (const mass of massList) {
    const own = massDistance(x, y, z, mass);
    if (own < least) { least = own; roughHere = mass.rough; }
    near = soft(near, own, mass.rough < 0.2 ? 0.35 : 1.3);
  }
  return near;
}
// With crags: buttresses, standing slabs, broken blocks, ledges
function cragShape(x, y, z, seed, fine) {
  const base = smoothShape(x, y, z);
  if (base > 4 || base < -4) return base;
  const rough = roughHere;
  const bent = noise3(x * 0.11 + seed, y * 0.11, z * 0.11) * 4;
  let value = base - (ridged(x * 0.2 + seed * 3.1 + bent * 0.3, y * 0.08, z * 0.2 + bent * 0.3, 2) - 0.42) * 2.1 * rough;
  value -= block(x * 0.36 + seed + bent * 0.2, y * 0.26 + x * 0.07, z * 0.36) * 1.5 * rough;
  if (fine > 1) value -= block(x * 0.95, y * 0.7 + z * 0.2 + seed, z * 0.95) * 0.55 * Math.min(1, rough * 1.6);
  if (fine > 2) value -= (noise3(x * 2.1, y * 2.1, z * 2.1) - 0.5) * 0.22 * rough;
  const layer = (y * 0.55 + x * 0.08 + bent * 0.5) % 1;
  const ledge = Math.abs(layer < 0 ? layer + 1 : layer);
  return value - ((ledge < 0.8 ? ledge / 0.8 : 1 - (ledge - 0.8) / 0.2) - 0.5) * 0.3 * rough;
}

// The surface of a shape on a grid of cubes: one corner for every cube the surface passes, four joined round every edge it crosses
function mesh(seed, cube, fine) {
  const size = [0, 1, 2].map((axis) => Math.ceil((BOUNDS.high[axis] - BOUNDS.low[axis]) / cube) + 1);
  const [wide, high, deep] = size;
  const field = new Float32Array(wide * high * deep);
  const at = (i, j, k) => i + wide * (j + high * k);
  // first coarse, so the crags are only worked out near the surface
  for (let k = 0; k < deep; k += 4) for (let j = 0; j < high; j += 4) for (let i = 0; i < wide; i += 4) {
    const coarse = smoothShape(BOUNDS.low[0] + (i + 2) * cube, BOUNDS.low[1] + (j + 2) * cube, BOUNDS.low[2] + (k + 2) * cube);
    const isFar = Math.abs(coarse) > 4 + cube * 4;
    for (let c = k; c < Math.min(k + 4, deep); c += 1) for (let b = j; b < Math.min(j + 4, high); b += 1) for (let a = i; a < Math.min(i + 4, wide); a += 1) {
      const isRim = a === 0 || b === 0 || c === 0 || a === wide - 1 || b === high - 1 || c === deep - 1;
      field[at(a, b, c)] = isRim ? 1 : isFar ? coarse : cragShape(BOUNDS.low[0] + a * cube, BOUNDS.low[1] + b * cube, BOUNDS.low[2] + c * cube, seed, fine);
    }
  }
  const corner = new Int32Array(wide * high * deep).fill(-1);
  const points = [];
  const value = new Float64Array(8);
  for (let k = 0; k < deep - 1; k += 1) for (let j = 0; j < high - 1; j += 1) for (let i = 0; i < wide - 1; i += 1) {
    let inside = 0;
    for (let c = 0; c < 8; c += 1) {
      value[c] = field[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
      if (value[c] < 0) inside += 1;
    }
    if (!inside || inside === 8) continue;
    let x = 0, y = 0, z = 0, count = 0;
    for (let c = 0; c < 8; c += 1) for (const bit of [1, 2, 4]) {
      const other = c | bit;
      if (other === c || (value[c] < 0) === (value[other] < 0)) continue;
      const share = value[c] / (value[c] - value[other]);
      x += (c & 1) + (bit === 1 ? share : 0);
      y += ((c >> 1) & 1) + (bit === 2 ? share : 0);
      z += (c >> 2) + (bit === 4 ? share : 0);
      count += 1;
    }
    corner[at(i, j, k)] = points.length / 3;
    points.push(BOUNDS.low[0] + (i + x / count) * cube, BOUNDS.low[1] + (j + y / count) * cube, BOUNDS.low[2] + (k + z / count) * cube);
  }
  const faces = [];
  const step = [1, wide, wide * high];
  for (let k = 1; k < deep - 1; k += 1) for (let j = 1; j < high - 1; j += 1) for (let i = 1; i < wide - 1; i += 1) {
    const here = at(i, j, k);
    for (let axis = 0; axis < 3; axis += 1) {
      const isIn = field[here] < 0;
      if (isIn === (field[here + step[axis]] < 0)) continue;
      const u = step[(axis + 1) % 3], v = step[(axis + 2) % 3];
      const a = corner[here - u - v], b = corner[here - v], c = corner[here], d = corner[here - u];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (isIn) faces.push(a, b, c, a, c, d);
      else faces.push(a, c, b, a, d, c);
    }
  }
  return {points, faces};
}

// The crags leave crumbs of rock that touch nothing and would hang in the air: only pieces with a fair share of all faces stay
function wholeOnly(faces, count) {
  const up = Int32Array.from({length: count}, (_, index) => index);
  const find = (index) => {
    while (up[index] !== index) index = up[index] = up[up[index]];
    return index;
  };
  for (let place = 0; place < faces.length; place += 3) {
    up[find(faces[place])] = find(faces[place + 2]);
    up[find(faces[place + 1])] = find(faces[place + 2]);
  }
  const size = new Map();
  for (let place = 0; place < faces.length; place += 3) {
    const piece = find(faces[place]);
    size.set(piece, (size.get(piece) ?? 0) + 3);
  }
  return faces.filter((_, place) => size.get(find(faces[place - (place % 3)])) > faces.length * 0.04);
}

export function buildGiantShape(seed, cube = 0.34) {
  const {points, faces} = mesh(seed, cube, cube < 0.4 ? 3 : cube < 0.6 ? 2 : 1);
  const count = points.length / 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  const open = new Float32Array(count);                // how much of the sky a point sees: dark in the gullies
  const bone = new Uint16Array(count * 4);
  const weight = new Float32Array(count * 4);
  const share = new Float64Array(BONES.length);
  const distance = new Float64Array(massList.length);
  for (let index = 0; index < count; index += 1) {
    const x = points[index * 3], y = points[index * 3 + 1], z = points[index * 3 + 2];
    const nx = normal.getX(index), ny = normal.getY(index), nz = normal.getZ(index);
    const near = cragShape(x + nx * 0.7, y + ny * 0.7, z + nz * 0.7, seed, 2) / 0.7;
    const far = cragShape(x + nx * 2.8, y + ny * 2.8, z + nz * 2.8, seed, 1) / 2.8;
    open[index] = clamp(0.12 + 0.45 * clamp(near) + 0.55 * clamp(far));
    let least = 1e9;
    for (let number = 0; number < massList.length; number += 1) {
      distance[number] = massDistance(x, y, z, massList[number]);
      least = Math.min(least, distance[number]);
    }
    share.fill(0);
    for (let number = 0; number < massList.length; number += 1) share[massList[number].bone] += Math.exp(-(distance[number] - least) / 0.9);
    const leads = share.indexOf(Math.max(...share));
    for (let number = 0; number < BONES.length; number += 1) if (isArm(leads) ? isLower(number) : isLower(leads) && isArm(number)) share[number] = 0;
    const best = [...share.keys()].sort((a, b) => share[b] - share[a]).slice(0, 4);
    const sum = best.reduce((total, place) => total + share[place], 0);
    best.forEach((place, slot) => {
      bone[index * 4 + slot] = place;
      weight[index * 4 + slot] = share[place] / sum;
    });
  }
  const leading = (place) => bone[faces[place] * 4];
  const parted = faces.filter((_, place) => {
    const first = place - (place % 3);
    const own = [leading(first), leading(first + 1), leading(first + 2)];
    return !(own.some(isArm) && own.some(isLower));
  });
  geometry.setIndex(wholeOnly(parted, count));
  geometry.setAttribute("aOpen", new THREE.BufferAttribute(open, 1));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(bone, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4));
  return geometry;
}

// The one mountain the giants step into: one closed body from the ground to a single sharp point, with buttresses running down it and two
// lower shoulders that remember the two who stepped in from the sides. No hole goes through it anywhere. It takes the rock material.
export function buildMassif(material, {high = 135, wide = 108} = {}) {
  const rings = 170, around = 320;
  const points = [], open = [], faces = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = ring / rings;                      // 0 at the point, 1 at the foot
    for (let step = 0; step < around; step += 1) {
      const turn = step / around * Math.PI * 2;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const rib = ridged(cos * 2.3 + 9, share * 1.3, sin * 2.3 + 4, 3);
      const radius = wide * share * (0.62 + 0.62 * rib) * (1 + (noise3(cos * 7 + 3, share * 9, sin * 7) - 0.5) * 0.22);
      let x = cos * radius, z = sin * radius * 0.8;
      let y = high * (1 - share) ** 1.55 - 3 * share;
      for (const side of [-1, 1]) y += 30 * Math.exp(-((x - side * 40) ** 2 + z * z) / 260);      // the two shoulders
      const crag = ridged(x * 0.075 + 31, y * 0.05, z * 0.075 + 17, 4) - 0.45;
      const slab = block(x * 0.13 + 5, y * 0.1, z * 0.13 + 2);
      const near = Math.min(1, share * 9);           // the point itself stays sharp
      const out = (crag * 13 + slab * 5) * near;
      x += cos * out;
      z += sin * out;
      y += (slab * 3 + crag * 4) * near;
      points.push(x, y, z);
      open.push(clamp(0.55 + crag * 1.3 + slab * 0.5));
    }
  }
  for (let ring = 0; ring < rings; ring += 1) for (let step = 0; step < around; step += 1) {
    const a = ring * around + step, b = ring * around + (step + 1) % around;
    faces.push(a, b, a + around, b, b + around, a + around);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute("aOpen", new THREE.BufferAttribute(new Float32Array(open), 1));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

const stage = (low, high, value) => {
  const share = clamp((value - low) / (high - low));
  return share * share * (3 - 2 * share);
};

export function buildGiant(geometry, material) {
  const skin = new THREE.SkinnedMesh(geometry, material);
  skin.frustumCulled = false;
  skin.castShadow = skin.receiveShadow = true;
  const bones = BONES.map(() => new THREE.Bone());
  BONES.forEach(([x, y, z, carrier], number) => {
    const [px, py, pz] = carrier < 0 ? [0, 0, 0] : BONES[carrier];
    bones[number].position.set(x - px, y - py, z - pz);
    (carrier < 0 ? skin : bones[carrier]).add(bones[number]);
  });
  skin.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(bones));
  const group = new THREE.Group();
  group.add(skin);
  const [root, hips, chest, head, upperL, foreL, upperR, foreR, thighL, shinL, thighR, shinR, fingersL, fingersR] = bones;
  const matrixList = bones.map(() => new THREE.Matrix4());
  const part = new THREE.Vector3();

  // `up` 0 asleep to 1 standing, `lift` 0 arms down to 1 arms over the head with the hands open, `kneel` bends the knees, `reach` how far the
  // left and the right arm are laid over a neighbour's shoulders (else it hangs, the fist beside the hip), `stride` sets one foot before the
  // other and both wider
  // The order of the rising, as somebody gets up from one knee: the right foot is planted while the left knee stays on the ground, the back
  // comes up and the arms leave the ground, and only then the hips and the left leg
  function pose(up, {lift = 0, kneel = 0, reach = [0, 0], breath = 0, nod = 0, sway = 0, stride = 0} = {}) {
    const right = stage(-0.02, 0.2, up), left = stage(0.06, 0.24, up), first = stage(0.06, 0.3, up), arm = stage(0.1, 0.4, up);
    const hip = stage(0.48, 0.8, up), back = stage(0.22, 0.62, up), peak = stage(0.7, 1, up);
    const bend = 0.55 * kneel;
    root.position.y = mix(-10.5, -5.5, (right + left) / 2) + 5.5 * hip - 14 * (1 - Math.cos(bend));
    root.scale.set(mix(1.12, 1, hip), 1, mix(1.1, 1, hip));
    // thigh and shin as they are until the hips come up: the left one on its knee, the right one with its foot under it
    for (const [thigh, shin, step, knee, shinBent, ahead] of [[thighL, shinL, left, 0.15, 1.5, -0.42], [thighR, shinR, right, -1.35, 1.45, 0.24]]) {
      const side = thigh === thighL ? -1 : 1;
      thigh.rotation.set(mix(mix(1.5, knee, step), 0, hip) - bend + ahead * stride, 0, side * mix(0.22, 0.09, hip) + side * (bend * 0.3 + stride * 0.13));        // feet apart
      shin.rotation.set(mix(mix(0.05, shinBent, step), 0, hip) + bend * 2 + Math.abs(ahead) * stride * 0.6, 0, 0);
    }
    hips.position.y = 13.5 + breath * 0.25;
    chest.rotation.set(mix(mix(1.45, 0.72, first), -0.08, back) + lift * 0.2, sway * 0.1, sway * 0.04);                      // the chest out
    head.rotation.set(mix(mix(-0.5, 0.28, hip), 0, peak) + nod * 0.07 - lift * 0.12, 0, mix(0.14, 0, peak));
    for (const [upper, fore, fingers, side, over] of [[upperL, foreL, fingersL, -1, reach[0]], [upperR, foreR, fingersR, 1, reach[1]]]) {
      // hanging: the elbow bent forward, so that the fist stops beside the hip and the arm is never a third leg; over a neighbour: nearly level
      // and drawn back to where the neighbour stands; in the sky: straight up
      // the arm goes out to the neighbour only once the giant is nearly up, or two level arms make a bridge of the rising one
      const laidOver = over * stage(0.66, 0.94, up);
      const want = (hang, laid, high) => mix(mix(hang, laid, laidOver), high, lift);
      // on one knee the elbows are drawn up further, so that the fists are clear of the ground; with a foot set forward they hang more open
      const elbow = -1.2 - 0.75 * (1 - hip) + 0.55 * stride;
      upper.rotation.set(mix(mix(-0.55, -0.45, hip), want(0, 0, -0.16), arm), want(0, side * 0.33, 0) * arm, side * (mix(0.45, want(0.27 + 0.14 * stride, 1.32, 1.75), arm) + breath * 0.02));
      fore.rotation.set(mix(-0.2, want(elbow, -0.15, -0.12), arm), 0, side * mix(0.1, want(-0.08, -0.12, 1.3), arm));
      // a fist: the fingers drawn into the palm and thick; open only to hold the sky
      fingers.scale.set(mix(0.72, 1, lift), mix(0.2, 1, lift), mix(1.8, 1, lift));
    }
  }
  // Where the points of the surface are now. Call after the group and the pose are set
  function update() {
    group.updateMatrixWorld(true);
    bones.forEach((bone, number) => matrixList[number].multiplyMatrices(bone.matrixWorld, skin.skeleton.boneInverses[number]));
  }
  const {position, normal, skinIndex, skinWeight} = geometry.attributes;
  function placeOf(index, into, out = null) {
    into.set(0, 0, 0);
    out?.set(0, 0, 0);
    for (let slot = 0; slot < 4; slot += 1) {
      const share = skinWeight.getComponent(index, slot);
      if (share < 0.02) continue;
      const matrix = matrixList[skinIndex.getComponent(index, slot)];
      into.addScaledVector(part.fromBufferAttribute(position, index).applyMatrix4(matrix), share);
      out?.addScaledVector(part.fromBufferAttribute(normal, index).transformDirection(matrix), share);
    }
    out?.normalize();
    return into;
  }
  // Where a point of the standing shape is now, carried by one bone
  const placeAt = (bone, x, y, z, into) => into.set(x, y, z).applyMatrix4(matrixList[bone]);

  return {group, pose, update, placeOf, placeAt, geometry};
}
