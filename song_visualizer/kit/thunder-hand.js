// A colossal hand of old bronze. Its surface is carved once from a field of bones, flesh, tendons and creases (surface nets over a distance
// field), then moved by the bones of a real hand: a forearm, a palm, three joints in each finger and in the thumb. The left hand is the right one
// mirrored. Model space: the wrist at 0, fingers along +y, the palm looks to +z, the thumb of the right hand to +x.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

const VOXEL = 0.0135;                // the step of the grid the surface is carved on, in hand lengths of about 2
const BLOCK = 8;                     // voxels in one side of a block that is skipped when no surface is near
const FOREARM = 4.3;                 // how far the forearm reaches down from the wrist
const BOUNDS = {min: [-0.85, -FOREARM - 0.1, -0.75], max: [1.3, 2.2, 0.75]};
const DEGREE = Math.PI / 180;

// Each finger: its knuckle, the angle it stands at at rest (positive towards the thumb), the length and thickness of its three parts
const FINGERS = [
  {at: [0.325, 0.99, 0], lean: 10, long: [0.45, 0.29, 0.235], thick: [0.122, 0.105, 0.094, 0.082]},
  {at: [0.085, 1.05, 0], lean: 1.5, long: [0.5, 0.32, 0.245], thick: [0.123, 0.107, 0.096, 0.084]},
  {at: [-0.165, 1.0, 0], lean: -7, long: [0.465, 0.305, 0.235], thick: [0.117, 0.101, 0.091, 0.08]},
  {at: [-0.395, 0.89, 0], lean: -18, long: [0.36, 0.235, 0.21], thick: [0.104, 0.089, 0.08, 0.071]},
];
const THUMB = {at: [0.27, 0.2, 0.05], ways: [[0.72, 0.68, 0.13], [0.48, 0.87, 0.1], [0.4, 0.91, 0.09]], long: [0.52, 0.37, 0.3], thick: [0.2, 0.135, 0.12, 0.096]};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const along = (a, way, far) => [a[0] + way[0] * far, a[1] + way[1] * far, a[2] + way[2] * far];
const unit = (a) => { const long = Math.hypot(...a); return [a[0] / long, a[1] / long, a[2] / long]; };

// The joints of the fingers and the thumb at rest
const CHAINS = [...FINGERS.map((finger) => {
  const way = [Math.sin(finger.lean * DEGREE), Math.cos(finger.lean * DEGREE), 0];
  const joints = [finger.at];
  for (const long of finger.long) joints.push(along(joints.at(-1), way, long));
  return {joints, ways: [way, way, way], thick: finger.thick, long: finger.long};
}), (() => {
  const joints = [THUMB.at];
  const ways = THUMB.ways.map(unit);
  ways.forEach((way, number) => joints.push(along(joints.at(-1), way, THUMB.long[number])));
  return {joints, ways, thick: THUMB.thick, long: THUMB.long};
})()];

// A cone with round ends between two points: how far a place is from its surface. `flat` presses it thinner from front to back
function buildCone(a, b, r1, r2, flat = 1) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = (b[2] - a[2]) * flat;
  const l2 = bx * bx + by * by + bz * bz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const fz = 1 / flat;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = (z - a[2]) * flat;
    const dot = px * bx + py * by + pz * bz;
    const c = dot - l2;
    const qx = px * l2 - bx * dot, qy = py * l2 - by * dot, qz = pz * l2 - bz * dot;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = dot * dot * l2;
    const z2 = c * c * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    let d;
    if (Math.sign(c) * a2 * z2 > k) d = Math.sqrt(x2 + z2) * il2 - r2;
    else if (Math.sign(dot) * a2 * y2 < k) d = Math.sqrt(x2 + y2) * il2 - r1;
    else d = (Math.sqrt(x2 * a2 * il2) + dot * rr) * il2 - r1;
    return d * (flat > 1 ? fz + (1 - fz) * 0.35 : 1);
  };
}
const blend = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
// How far a place is from a line of points, seen from the front
function readLine(list, x, y) {
  let best = 9;
  for (let number = 0; number < list.length - 1; number += 1) {
    const [ax, ay] = list[number];
    const bx = list[number + 1][0] - ax, by = list[number + 1][1] - ay;
    const share = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by));
    best = Math.min(best, Math.hypot(x - ax - bx * share, y - ay - by * share));
  }
  return best;
}
const groove = (away, wide) => (away > wide * 3 ? 0 : Math.exp(-((away / wide) ** 2)));

const PALM_LINES = [
  [[0.44, 0.72], [0.27, 0.62], [0.17, 0.46], [0.14, 0.28], [0.15, 0.08]],          // round the ball of the thumb
  [[0.44, 0.73], [0.2, 0.7], [-0.02, 0.62], [-0.3, 0.5]],                          // across the middle
  [[0.24, 0.88], [0.04, 0.8], [-0.2, 0.78], [-0.5, 0.7]],                          // under the fingers
  [[0.02, 0.12], [-0.03, 0.34], [0.0, 0.62]],
];
const TENDONS = FINGERS.map((finger, number) => [[(1.5 - number) * 0.075, -0.25], [(1.5 - number) * 0.13, 0.35], [finger.at[0], finger.at[1] - 0.02]]);
const THUMB_TENDON = [[0.16, -0.12], [CHAINS[4].joints[1][0] - 0.04, CHAINS[4].joints[1][1] + 0.02], [CHAINS[4].joints[2][0] - 0.02, CHAINS[4].joints[2][1]]];
const VEINS = [[[-0.14, -0.9], [-0.05, -0.35], [0.08, 0.1], [0.0, 0.34], [0.14, 0.62], [0.2, 0.88]], [[0.0, 0.34], [-0.17, 0.55], [-0.27, 0.82]], [[0.3, -0.6], [0.24, -0.1], [0.34, 0.25], [0.46, 0.5]]];

// The whole hand as a distance field: the parts, each only asked near its own box
function buildField() {
  const fingers = CHAINS.map((chain, number) => {
    const {joints, thick, ways} = chain;
    const isThumb = number === 4;
    const partList = [0, 1, 2].map((part) => buildCone(joints[part], part === 2 ? along(joints[3], ways[2], -thick[3] * 0.9) : joints[part + 1], isThumb && part === 0 ? 0.17 : thick[part], thick[part + 1]));
    // the swelling of the two upper joints, and the soft pads inside each part
    const knobs = [1, 2].map((part) => buildCone(along(joints[part], ways[part], -0.02), along(joints[part], ways[part], 0.022), thick[part] * 1.045, thick[part] * 1.03, 1.0));
    const front = isThumb ? unit([-0.55, 0.05, 0.83]) : [0, 0, 1];
    const pads = [0, 1, 2].map((part) => {
      const from = along(along(joints[part], ways[part], chain.long[part] * 0.28), front, thick[part] * 0.22);
      const to = along(along(joints[part], ways[part], chain.long[part] * (part === 2 ? 0.6 : 0.68)), front, thick[part] * 0.24);
      return buildCone(from, to, thick[part] * 0.84, thick[part + 1] * 0.86);
    });
    const box = joints.reduce(([low, high], joint) => [low.map((value, axis) => Math.min(value, joint[axis] - 0.3)), high.map((value, axis) => Math.max(value, joint[axis] + 0.3))], [[9, 9, 9], [-9, -9, -9]]);

    return {box, front, chain, read: (x, y, z) => {
      let d = 9;
      for (const part of partList) d = blend(d, part(x, y, z), 0.035);
      for (const knob of knobs) d = blend(d, knob(x, y, z), 0.045);
      for (const pad of pads) d = blend(d, pad(x, y, z), 0.04);
      // creases: deep on the inside of each joint, three fine folds over each joint's back
      for (let joint = 1; joint <= 2; joint += 1) {
        const [jx, jy, jz] = joints[joint];
        const way = ways[joint];
        const far = (x - jx) * way[0] + (y - jy) * way[1] + (z - jz) * way[2];
        if (Math.abs(far) > 0.12) continue;
        const inner = (x - jx) * front[0] + (y - jy) * front[1] + (z - jz) * front[2];
        const wave = Math.sin((x * 37 + z * 29)) * 0.006;
        if (inner > 0.02) d += 0.017 * groove(far + wave - 0.008, 0.012) + 0.01 * groove(far + wave + 0.028, 0.01);
        else d += 0.01 * (groove(far + wave, 0.009) + groove(far - wave - 0.034, 0.008) * 0.8 + groove(far + wave + 0.033, 0.008) * 0.7) * smooth(-0.02, -0.07, inner);
      }
      return d;
    }};
  });

  const meta = FINGERS.map((finger, number) => buildCone([(1.5 - number) * 0.13, 0.12, -0.015], [finger.at[0], finger.at[1] - 0.015, -0.012], 0.17, finger.thick[0] * 1.02, 1.3));
  const knuckles = FINGERS.map((finger) => buildCone([finger.at[0], finger.at[1] - 0.05, -0.045], [finger.at[0], finger.at[1] + 0.035, -0.035], finger.thick[0] * 0.93, finger.thick[0] * 0.86));
  const thenar = buildCone([0.2, 0.17, 0.09], [0.47, 0.54, 0.09], 0.2, 0.13, 1.15);
  const outer = buildCone([-0.25, 0.13, 0.05], [-0.415, 0.74, 0.035], 0.17, 0.11, 1.1);
  const heel = buildCone([-0.2, 0.07, 0.03], [0.22, 0.08, 0.04], 0.17, 0.18, 1.25);
  const web = buildCone(CHAINS[4].joints[1], [0.33, 0.93, -0.01], 0.085, 0.07, 1.6);
  const pad = buildCone([-0.33, 0.87, 0.05], [0.28, 0.99, 0.05], 0.085, 0.085, 1.2);
  const arm = [
    buildCone([0, 0.16, -0.01], [0.01, -0.42, -0.01], 0.34, 0.33, 1.42),
    buildCone([0.01, -0.42, -0.01], [0.03, -1.9, 0], 0.33, 0.5, 1.22),
    buildCone([0.03, -1.9, 0], [0.01, -3.0, 0], 0.5, 0.57, 1.12),
    buildCone([0.01, -3.0, 0], [0, -FOREARM, 0], 0.57, 0.5, 1.1),
  ];
  const wristKnob = buildCone([-0.29, -0.2, -0.1], [-0.3, -0.09, -0.105], 0.085, 0.075);
  const muscles = [buildCone([0.17, -1.1, 0.14], [0.27, -2.7, 0.14], 0.17, 0.3), buildCone([-0.14, -1.3, 0.12], [-0.2, -2.9, 0.1], 0.16, 0.28), buildCone([0.12, -1.6, -0.14], [0.02, -3.1, -0.1], 0.2, 0.33)];

  const readPalm = (x, y, z) => {
    let d = 9;
    if (y < 0.55) {
      for (const part of arm) d = blend(d, part(x, y, z), 0.09);
      d = blend(d, wristKnob(x, y, z), 0.06);
      for (const muscle of muscles) d = blend(d, muscle(x, y, z), 0.2);
    }
    if (y > -0.45 && y < 1.4) {
      let body = 9;
      for (const part of meta) body = blend(body, part(x, y, z), 0.07);
      for (const part of knuckles) body = blend(body, part(x, y, z), 0.05);
      body = blend(body, heel(x, y, z), 0.1);
      body = blend(body, thenar(x, y, z), 0.085);
      body = blend(body, outer(x, y, z), 0.09);
      body = blend(body, web(x, y, z), 0.07);
      body = blend(body, pad(x, y, z), 0.07);
      d = blend(d, body, 0.12);
    }
    // the hollow of the palm, its lines, the tendons and veins on the back, the folds of the wrist
    if (z > 0) {
      const hollow = Math.hypot((x - 0.01) / 0.27, (y - 0.56) / 0.31);
      if (hollow < 1) d += 0.05 * (1 - hollow * hollow) ** 2 * smooth(0.0, 0.1, z);
      if (y > -0.05 && y < 1) for (const line of PALM_LINES) d += 0.0085 * groove(readLine(line, x, y), 0.012) * smooth(0.02, 0.08, z);
      d += 0.004 * groove(y + 0.06 - x * x * 0.3, 0.011) * smooth(0.1, 0.18, z) * smooth(0.3, 0.12, Math.abs(x));
    } else if (y > -1.1) {
      const back = smooth(-0.02, -0.09, z);
      for (const line of TENDONS) {
        const fade = smooth(-0.2, 0.25, y) * smooth(line[2][1] + 0.05, line[2][1] - 0.18, y);
        if (fade > 0) d -= 0.013 * groove(readLine(line, x, y), 0.038) * fade * back;
      }
      d -= 0.012 * groove(readLine(THUMB_TENDON, x, y), 0.035) * back;
      for (const line of VEINS) d -= 0.0055 * groove(readLine(line, x + Math.sin(y * 17) * 0.012, y), 0.026) * back;
    }
    return d;
  };

  // The nearest of the palm and one finger, the two grown into each other; the fingers never grow into one another
  return {fingers, readPalm, read(x, y, z) {
    const palm = readPalm(x, y, z);
    let d = palm;
    for (let number = 0; number < 5; number += 1) {
      const {box, read} = fingers[number];
      if (x < box[0][0] || x > box[1][0] || y < box[0][1] || y > box[1][1] || z < box[0][2] || z > box[1][2]) continue;
      d = Math.min(d, blend(palm, read(x, y, z), number === 4 ? 0.1 : 0.055));
    }
    return d;
  }};
}

// The surface where the field is 0, as points and triangles (surface nets)
function carve(field) {
  const size = [0, 1, 2].map((axis) => Math.ceil((BOUNDS.max[axis] - BOUNDS.min[axis]) / VOXEL) + 1);
  const [nx, ny, nz] = size;
  const values = new Float32Array(nx * ny * nz).fill(9);
  const half = (BLOCK * VOXEL) / 2;
  for (let bz = 0; bz < nz; bz += BLOCK) for (let by = 0; by < ny; by += BLOCK) for (let bx = 0; bx < nx; bx += BLOCK) {
    const centre = [bx, by, bz].map((from, axis) => BOUNDS.min[axis] + from * VOXEL + half);
    const off = field.read(...centre);
    const isNear = Math.abs(off) < half * 1.732 * 1.5 + 0.03;
    for (let z = bz; z < Math.min(bz + BLOCK, nz); z += 1) for (let y = by; y < Math.min(by + BLOCK, ny); y += 1) {
      const row = nx * (y + ny * z);
      for (let x = bx; x < Math.min(bx + BLOCK, nx); x += 1) values[row + x] = isNear ? field.read(BOUNDS.min[0] + x * VOXEL, BOUNDS.min[1] + y * VOXEL, BOUNDS.min[2] + z * VOXEL) : Math.sign(off) * 9;
    }
  }
  const cellPoint = new Int32Array(nx * ny * nz).fill(-1);
  const pointList = [];
  const corner = new Float32Array(8);
  const step = [1, nx, nx * ny];
  for (let z = 0; z < nz - 1; z += 1) for (let y = 0; y < ny - 1; y += 1) for (let x = 0; x < nx - 1; x += 1) {
    const at = x + nx * (y + ny * z);
    let inside = 0;
    for (let number = 0; number < 8; number += 1) {
      corner[number] = values[at + (number & 1) + ((number >> 1) & 1) * nx + ((number >> 2) & 1) * nx * ny];
      if (corner[number] < 0) inside += 1;
    }
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, count = 0;
    for (let first = 0; first < 8; first += 1) for (const bit of [1, 2, 4]) {
      if (first & bit) continue;
      const a = corner[first], b = corner[first | bit];
      if ((a < 0) === (b < 0)) continue;
      const share = a / (a - b);
      sx += (first & 1) + (bit === 1 ? share : 0);
      sy += ((first >> 1) & 1) + (bit === 2 ? share : 0);
      sz += ((first >> 2) & 1) + (bit === 4 ? share : 0);
      count += 1;
    }
    cellPoint[at] = pointList.length / 3;
    pointList.push(BOUNDS.min[0] + (x + sx / count) * VOXEL, BOUNDS.min[1] + (y + sy / count) * VOXEL, BOUNDS.min[2] + (z + sz / count) * VOXEL);
  }
  const indexList = [];
  for (let z = 1; z < nz - 1; z += 1) for (let y = 1; y < ny - 1; y += 1) for (let x = 1; x < nx - 1; x += 1) {
    const at = x + nx * (y + ny * z);
    const own = values[at] < 0;
    for (let axis = 0; axis < 3; axis += 1) {
      if ((values[at + step[axis]] < 0) === own) continue;
      const u = step[(axis + 1) % 3], v = step[(axis + 2) % 3];
      const quad = [cellPoint[at - u - v], cellPoint[at - v], cellPoint[at], cellPoint[at - u]];
      if (quad.includes(-1)) continue;
      if (!own) quad.reverse();
      indexList.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
    }
  }

  return {positions: new Float32Array(pointList), indices: new Uint32Array(indexList)};
}

// Which bones move each point. Bones: 0 forearm, 1 palm, then three for each finger and the thumb
function weigh(field, x, y, z) {
  const forearm = smooth(0.16, -0.32, y);
  let best = -1, bestAway = 9, far = 0;
  const palm = field.readPalm(x, y, z);
  for (let number = 0; number < 5; number += 1) {
    const {box, read, chain} = field.fingers[number];
    if (x < box[0][0] || x > box[1][0] || y < box[0][1] || y > box[1][1] || z < box[0][2] || z > box[1][2]) continue;
    const away = read(x, y, z);
    if (away < bestAway) {
      const off = sub([x, y, z], chain.joints[0]);
      [best, bestAway, far] = [number, away, off[0] * chain.ways[0][0] + off[1] * chain.ways[0][1] + off[2] * chain.ways[0][2]];
    }
  }
  const share = [];
  let finger = 0;
  if (best >= 0) {
    const isThumb = best === 4;
    finger = smooth(isThumb ? 0.02 : -0.12, isThumb ? 0.5 : 0.14, far) * smooth(isThumb ? 0.2 : 0.09, isThumb ? -0.04 : 0.0, bestAway - Math.max(palm, 0));
    const {long} = field.fingers[best].chain;
    const second = smooth(long[0] - 0.075, long[0] + 0.075, far);
    const third = smooth(long[0] + long[1] - 0.06, long[0] + long[1] + 0.06, far);
    share.push([2 + best * 3, finger * (1 - second)], [3 + best * 3, finger * second * (1 - third)], [4 + best * 3, finger * second * third]);
  }
  share.push([0, (1 - finger) * forearm], [1, (1 - finger) * (1 - forearm)]);

  return share.sort((one, two) => two[1] - one[1]).slice(0, 4);
}

// The shape of one hand with what the material needs: the way each point looks, how deep it lies in a fold, how much it stands out,
// how much light reaches it, and its bones
function buildGeometry() {
  const field = buildField();
  const {positions, indices} = carve(field);
  const count = positions.length / 3;
  const normals = new Float32Array(count * 3), shape = new Float32Array(count * 3);
  const skinIndex = new Uint8Array(count * 4), skinWeight = new Float32Array(count * 4);
  const E = 0.006, R = 0.035;
  for (let number = 0; number < count; number += 1) {
    const x = positions[number * 3], y = positions[number * 3 + 1], z = positions[number * 3 + 2];
    const gx = field.read(x + E, y, z) - field.read(x - E, y, z);
    const gy = field.read(x, y + E, z) - field.read(x, y - E, z);
    const gz = field.read(x, y, z + E) - field.read(x, y, z - E);
    const long = Math.hypot(gx, gy, gz) || 1;
    const nx = gx / long, ny = gy / long, nz = gz / long;
    normals.set([nx, ny, nz], number * 3);
    const bend = (field.read(x + R, y + R, z + R) + field.read(x + R, y - R, z - R) + field.read(x - R, y + R, z - R) + field.read(x - R, y - R, z + R)) / 4 / R;
    const open = clamp(field.read(x + nx * 0.06, y + ny * 0.06, z + nz * 0.06) / 0.06) * 0.6 + clamp(field.read(x + nx * 0.2, y + ny * 0.2, z + nz * 0.2) / 0.2) * 0.4;
    shape.set([clamp(-bend * 2.4), clamp((bend - 0.24) * 1.8), open], number * 3);
    weigh(field, x, y, z).forEach(([bone, weight], place) => {
      skinIndex[number * 4 + place] = bone;
      skinWeight[number * 4 + place] = weight;
    });
    const sum = skinWeight[number * 4] + skinWeight[number * 4 + 1] + skinWeight[number * 4 + 2] + skinWeight[number * 4 + 3] || 1;
    for (let place = 0; place < 4; place += 1) skinWeight[number * 4 + place] /= sum;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("rest", new THREE.BufferAttribute(positions.slice(), 3));
  geometry.setAttribute("shape", new THREE.BufferAttribute(shape, 3));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  return geometry;
}

// A nail: a shallow curved shield that lies in the back of the last part of a finger
function buildNail(chain, number) {
  const isThumb = number === 4;
  const way = new THREE.Vector3(...chain.ways[2]);
  const front = new THREE.Vector3(...(isThumb ? unit([-0.55, 0.05, 0.83]) : [0, 0, 1]));
  front.addScaledVector(way, -front.dot(way)).normalize();
  const side = new THREE.Vector3().crossVectors(way, front).normalize();
  const long = chain.long[2], base = chain.thick[2], tip = chain.thick[3];
  const COLS = 20, ROWS = 26;
  const positions = [], rest = [], shape = [], indices = [];
  const origin = new THREE.Vector3(...chain.joints[2]);
  const spot = new THREE.Vector3();
  for (let row = 0; row <= ROWS; row += 1) {
    const v = row / ROWS;
    for (let col = 0; col <= COLS; col += 1) {
      const u = col / COLS * 2 - 1;
      const round = (1 - Math.abs(u) ** 2.6) ** 0.5;
      const at = mix(long * (0.42 + 0.1 * u * u), long * (0.97 - 0.13 * u * u), v);
      const radius = mix(base, tip, clamp(at / long)) * (at > long - tip ? Math.sqrt(Math.max(0.05, 1 - ((at - long + tip) / (tip * 1.06)) ** 2)) : 1);
      const turn = u * 0.92;
      const edge = Math.min(1, Math.min(v, 1 - v) * 9) * Math.min(1, round * 1.6);
      const out = radius * (0.95 + 0.11 * edge) + Math.sin(u * 14) * 0.0012;
      spot.copy(origin).addScaledVector(way, at).addScaledVector(front, -Math.cos(turn) * out).addScaledVector(side, Math.sin(turn) * out);
      positions.push(spot.x, spot.y, spot.z);
      rest.push(spot.x, spot.y, spot.z);
      shape.push(edge < 0.55 ? 0.75 : 0, edge >= 0.55 ? 0.45 + 0.4 * v : 0, edge < 0.55 ? 0.55 : 1);
    }
  }
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) {
    const a = row * (COLS + 1) + col;
    indices.push(a, a + 1, a + COLS + 2, a, a + COLS + 2, a + COLS + 1);
  }
  const bone = 4 + number * 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("rest", new THREE.Float32BufferAttribute(rest, 3));
  geometry.setAttribute("shape", new THREE.Float32BufferAttribute(shape, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(positions.flatMap((_, place) => (place % 3 ? [] : [bone, 0, 0, 0])), 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(positions.flatMap((_, place) => (place % 3 ? [] : [1, 0, 0, 0])), 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // the normals must look away from the finger
  const normal = geometry.attributes.normal;
  const middle = (COLS + 1) * (ROWS >> 1) + (COLS >> 1);
  if (new THREE.Vector3().fromBufferAttribute(normal, middle).dot(front) > 0) {
    for (let place = 0; place < indices.length; place += 3) [indices[place + 1], indices[place + 2]] = [indices[place + 2], indices[place + 1]];
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
  }

  return geometry;
}

function mirrored(source) {
  const geometry = source.clone();
  for (const name of ["position", "normal"]) {
    const list = geometry.attributes[name].array;
    for (let place = 0; place < list.length; place += 3) list[place] *= -1;
  }
  const index = geometry.index.array;
  for (let place = 0; place < index.length; place += 3) [index[place + 1], index[place + 2]] = [index[place + 2], index[place + 1]];

  return geometry;
}

// The foundry's mark, cast into the back of the right wrist
function buildMark() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 160});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 512, 160);
  pen.strokeStyle = "#fff";
  pen.lineWidth = 9;
  pen.strokeRect(14, 14, 484, 132);
  pen.fillStyle = "#fff";
  pen.font = "bold 84px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 256, 84);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;

  return texture;
}

// Old bronze: brown metal, green patina in the folds and in the streaks the rain left, bright where things rub it
function buildBronze(uniforms) {
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 1, roughness: 0.4});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest, shape; varying vec3 vRest, vShape, vUp;")
      .replace("#include <skinning_vertex>", "#include <skinning_vertex>\nvRest = rest; vShape = shape;")
      .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\nvUp = normalize(mat3(modelMatrix) * objectNormal);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vRest, vShape, vUp;
      uniform float size, scar, marked, snow, wet; uniform sampler2D mark; uniform vec3 glowColour; uniform float glow;
      float hash3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float fbm3(vec3 p) { return noise3(p) * 0.55 + noise3(p * 2.13) * 0.29 + noise3(p * 4.41) * 0.16; }
      float scarLine() {
        vec2 a = vec2(0.27, 0.42), b = vec2(-0.2, 0.83), p = vRest.xy; p.x += (noise3(vRest * 21.0) - 0.5) * 0.035;
        float s = clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0);
        return scar * smoothstep(0.024 * (0.4 + sin(s * 3.14)), 0.0, length(p - a - (b - a) * s)) * step(vRest.z, -0.02);
      }
      float markAt() {
        if (marked < 0.5 || vRest.z > -0.05) return -1.0;
        vec2 uv = vec2((0.2 - vRest.x) / 0.42, (vRest.y + 0.5) / 0.132);
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return -1.0;
        return texture2D(mark, uv).r;
      }`)
      .replace("#include <map_fragment>", `
        float fine = fbm3(vRest * 34.0);
        float blotch = fbm3(vRest * vec3(3.1, 1.9, 3.1));
        float streak = fbm3(vRest * vec3(19.0, 2.1, 19.0));
        float large = fbm3(vRest * vec3(1.7, 1.2, 1.7) + 7.0);
        float patina = smoothstep(0.22, 0.85, vShape.x * 0.75 + (1.0 - vShape.z) * 0.5+ (streak - 0.56) * 1.6 + (blotch - 0.55) * 1.2 + (large - 0.52) * 2.2 + (fine - 0.5) * 0.7 - vShape.y * 1.5);
        float rub = clamp(vShape.y * (0.7 + fine) + smoothstep(0.66, 0.82, blotch) * 0.25, 0.0, 1.0) * (1.0 - patina);
        vec3 metal = mix(vec3(0.085, 0.066, 0.045), vec3(0.25, 0.18, 0.095), smoothstep(0.3, 0.75, blotch));
        metal = mix(metal, vec3(0.82, 0.64, 0.36), rub);
        vec3 green = mix(vec3(0.035, 0.11, 0.095), vec3(0.14, 0.34, 0.29), smoothstep(0.35, 0.7, fbm3(vRest * 11.0)));
        vec3 bronze = mix(metal, green, patina * 0.88);
        float wound = scarLine();
        bronze = mix(bronze, vec3(0.8, 0.55, 0.3), wound);
        float letter = markAt();
        if (letter >= 0.0) bronze = mix(vec3(0.07, 0.045, 0.028), vec3(0.95, 0.72, 0.4), letter);
        // snow and frost lie on what looks up, while the hand is still cold
        float frost = snow * smoothstep(0.35, 0.8, vUp.y + (fine - 0.5) * 0.9 + (blotch - 0.5) * 0.5);
        bronze = mix(bronze, vec3(0.55, 0.66, 0.8), frost);
        diffuseColor.rgb = bronze * mix(0.3, 1.0, clamp(vShape.z * 1.15, 0.0, 1.0));
      `)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(mix(mix(0.52, 0.32, rub), 0.82, patina) + (fine - 0.5) * 0.2 + frost * 0.4 - wet * 0.12, 0.24, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(1.0, 0.25, patina) * (1.0 - frost);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float height = (fbm3(vRest * 13.0) - 0.5) * 0.006+ (noise3(vRest * 75.0) - 0.5) * 0.0009+ (letter >= 0.0 ? letter * 0.012 : 0.0) + wound * 0.012;
          height *= size;
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px);
          float det = dot(px, r1) * faceDirection;
          vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += glowColour * glow * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * (0.35 + 0.65 * vShape.z);`);
  };

  return material;
}

const CURL = [86, 102, 68];          // degrees each joint of a finger closes at curl 1
const scratch = {q: new THREE.Quaternion(), r: new THREE.Quaternion(), v: new THREE.Vector3(), m: new THREE.Matrix4()};
const Z = new THREE.Vector3(0, 0, 1);

// Both hands. Each has `pose(state)` with where its wrist is, where the fingers point, where the palm looks, where the elbow lies, and the
// fingers: curl of each of the four, how far they spread, the thumb across the palm and its curl
export function buildHands(size) {
  const geometry = buildGeometry();
  const nails = [0, 1, 2, 3, 4].map((number) => buildNail(CHAINS[number], number));
  const mark = buildMark();

  return ["right", "left"].map((which) => {
    const flip = which === "right" ? 1 : -1;
    const turn = (way) => new THREE.Vector3(way[0] * flip, way[1], way[2]);
    const uniforms = {size: {value: size}, scar: {value: which === "left" ? 1 : 0}, marked: {value: which === "right" ? 1 : 0}, mark: {value: mark}, snow: {value: 0}, wet: {value: 0},
                      glowColour: {value: new THREE.Color(0x6fa8ff)}, glow: {value: 0}};
    const material = buildBronze(uniforms);
    const group = new THREE.Group();
    const boneList = Array.from({length: 17}, () => new THREE.Bone());
    const [forearm, palm] = boneList;
    group.add(forearm, palm);
    CHAINS.forEach((chain, number) => {
      let parent = palm;
      let from = [0, 0, 0];
      for (let part = 0; part < 3; part += 1) {
        const bone = boneList[2 + number * 3 + part];
        bone.position.copy(turn(sub(chain.joints[part], from)));
        parent.add(bone);
        parent = bone;
        from = chain.joints[part];
      }
    });
    group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(boneList);
    const meshList = [geometry, ...nails].map((shape) => {
      const mesh = new THREE.SkinnedMesh(flip > 0 ? shape : mirrored(shape), material);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    });
    group.scale.setScalar(size);

    // How a joint bends: round the axis that takes its way towards `front`
    const axis = (way, front) => turn(way).cross(turn(front)).normalize();
    const fingerAxis = CHAINS.slice(0, 4).map((chain) => axis(chain.ways[0], [0, 0, 1]));
    const thumbAxis = CHAINS[4].ways.map((way) => axis(way, [-0.75, -0.05, 0.66]));
    const opposeAxis = axis(CHAINS[4].ways[0], [-0.55, -0.15, 0.82]);
    // `plunge` how steeply the forearm goes down, for a hand that stands low over the ice
    const pose = ({wrist, fingers, palm: face, elbow, curl, spread, thumb, hook = [0, 0, 0, 0], plunge}) => {
      group.position.copy(wrist);
      // the frame of the palm: fingers up, palm to the front
      const y = scratch.v.copy(fingers).normalize().clone();
      const z = face.clone().addScaledVector(y, -face.dot(y)).normalize();
      const x = new THREE.Vector3().crossVectors(y, z);
      palm.quaternion.setFromRotationMatrix(scratch.m.makeBasis(x, y, z));
      // the forearm comes from the elbow, and the wrist never bends further than a wrist can
      const down = elbow.clone().sub(wrist).normalize();
      const straight = y.clone().negate();
      const bend = straight.angleTo(down);
      const most = 52 * DEGREE;
      if (bend > most) down.copy(straight).applyQuaternion(scratch.q.identity().slerp(scratch.r.setFromUnitVectors(straight, down), most / bend));
      // and it always reaches into the ground, so no arm ever ends in the air
      const steep = -Math.min(0.97, plunge ?? (wrist.y + 9) / (FOREARM * size));
      if (down.y > steep) {
        const flat = Math.sqrt((1 - steep * steep) / Math.max(1e-6, down.x * down.x + down.z * down.z));
        down.set(down.x * flat, steep, down.z * flat);
      }
      forearm.quaternion.setFromUnitVectors(straight, down).multiply(palm.quaternion);
      CHAINS.slice(0, 4).forEach((chain, number) => {
        const [first, second, third] = [0, 1, 2].map((part) => boneList[2 + number * 3 + part]);
        const closed = curl[number];
        first.quaternion.setFromAxisAngle(Z, -flip * FINGERS[number].lean * DEGREE * (spread - 1)).multiply(scratch.q.setFromAxisAngle(fingerAxis[number], closed * CURL[0] * DEGREE));
        second.quaternion.setFromAxisAngle(fingerAxis[number], clamp(closed + hook[number], -0.05, 1) * CURL[1] * DEGREE);
        third.quaternion.setFromAxisAngle(fingerAxis[number], clamp(closed * 1.05 + hook[number] - 0.02, -0.08, 1) * CURL[2] * DEGREE);
      });
      const [cross, closed] = thumb;
      boneList[14].quaternion.setFromAxisAngle(opposeAxis, cross * 42 * DEGREE).multiply(scratch.q.setFromAxisAngle(thumbAxis[0], closed * 14 * DEGREE));
      boneList[15].quaternion.setFromAxisAngle(thumbAxis[1], closed * 48 * DEGREE);
      boneList[16].quaternion.setFromAxisAngle(thumbAxis[2], closed * 66 * DEGREE);
      group.updateMatrixWorld(true);
    };
    // The place in the world of a fingertip (0 to 3, 4 the thumb), or of a point of the palm
    const readTip = (number, into) => {
      const chain = CHAINS[number];
      return into.copy(turn(chain.ways[2])).multiplyScalar(chain.long[2] * 0.96).applyMatrix4(boneList[4 + number * 3].matrixWorld);
    };
    const readPalm = (spot, into) => into.set(spot.x * flip, spot.y, spot.z).applyMatrix4(palm.matrixWorld);
    const readArm = (far, into) => into.set(0, -far, 0).applyMatrix4(forearm.matrixWorld);

    return {group, uniforms, pose, readTip, readPalm, readArm, meshList};
  });
}
