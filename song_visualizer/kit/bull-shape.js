// The porcelain bull's form, a Spanish fighting bull: round cones and ellipsoids melted into one skin, turned into triangles once, and bent by
// a skeleton. He looks along +x, stands on y = 0, is about 20 long and 14 high at the hump, which stands far above his narrow hips.
import * as THREE from "three";

export const CELL = 0.085;                      // of the grid the skin is found in: fine enough for tendons and plate seams
const LOW = new THREE.Vector3(-10.9, -0.2, -4.4);
const HIGH = new THREE.Vector3(12, 15.4, 4.4);

// The ways the eyes look out of the head, for the left one; the right one is its mirror
export const EYE_WAY = new THREE.Vector3(0.5, -0.04, 0.866).normalize();

// Every bone: its parent and where its joint stands in the standing pose
const SIDE = (name, parent, x, y, z) => [[`${name}L`, parent.endsWith("*") ? `${parent.slice(0, -1)}L` : parent, x, y, z],
                                         [`${name}R`, parent.endsWith("*") ? `${parent.slice(0, -1)}R` : parent, x, y, -z]];
export const BONES = [
  ["root", null, 0, 0, 0], ["hips", "root", -5.2, 9.2, 0], ["spine", "root", -1.6, 9.2, 0], ["chest", "root", 1.6, 9.0, 0],
  ["neck1", "chest", 4.0, 9.6, 0], ["neck2", "neck1", 6.1, 9.6, 0], ["head", "neck2", 7.9, 9.2, 0], ["jaw", "head", 8.5, 8.0, 0],
  ["tail1", "hips", -8.2, 10.1, 0], ["tail2", "tail1", -9.15, 9.1, 0], ["tail3", "tail2", -9.6, 7.2, 0], ["tail4", "tail3", -9.75, 5.2, 0],
  ...SIDE("fScap", "chest", 3.0, 9.6, 1.8), ...SIDE("fUp", "fScap*", 4.3, 7.0, 2.3), ...SIDE("fFore", "fUp*", 3.3, 5.0, 2.3),
  ...SIDE("fCan", "fFore*", 3.6, 2.7, 2.2), ...SIDE("fHoof", "fCan*", 3.6, 1.1, 2.2),
  ...SIDE("rThigh", "hips", -5.4, 8.8, 1.5), ...SIDE("rShin", "rThigh*", -4.4, 6.1, 1.95), ...SIDE("rCan", "rShin*", -6.9, 3.6, 1.9),
  ...SIDE("rHoof", "rCan*", -6.55, 1.15, 1.9),
];

// The primitives: round cones and ellipsoids, each on a bone. k: how wide it melts into the rest; a small k leaves a muscle standing out
function listParts() {
  const partList = [];
  // every part holds the same fields, whatever its kind: the builder is twice as slow over parts of differing make
  const add = (part) => partList.push(Object.assign({bone: "", a: null, b: null, ra: 0, rb: 0, c: null, r: null, lean: 0, half: null, round: 0,
    along: null, flat: null, across: null, long: 0, wide: 0, thick: 0, axis: null, k: 0, low: null, high: null, cos: 1, sin: 0}, part));
  const cone = (bone, a, b, ra, rb, k = 0.35) => add({bone, a: new THREE.Vector3(...a), b: new THREE.Vector3(...b), ra, rb, k});
  const ball = (bone, middle, radii, lean = 0, k = 0.5) => add({bone, c: new THREE.Vector3(...middle), r: new THREE.Vector3(...radii), lean, k});

  // a flat pointed leaf from `foot` to `tip`, its face turned towards `face`, `wide` and `thick` its half sizes
  const leaf = (bone, foot, tip, face, wide, thick, k) => {
    const [a, b] = [new THREE.Vector3(...foot), new THREE.Vector3(...tip)];
    const along = b.clone().sub(a);
    const long = along.length() / 2;
    along.normalize();
    const flat = new THREE.Vector3(...face).addScaledVector(along, -along.dot(new THREE.Vector3(...face))).normalize();
    add({bone, c: a.add(b).multiplyScalar(0.5), along, flat, across: new THREE.Vector3().crossVectors(flat, along), long, wide, thick, k});
  };

  // a ring round `axis`: a fold of glaze, `wide` to the middle of its round, `thick` the round itself
  const ring = (bone, middle, axis, wide, thick, k) => add({bone, c: new THREE.Vector3(...middle), axis: new THREE.Vector3(...axis).normalize(), wide, thick, k});

  // a block with rounded edges, leaning about z: `half` its flat half sizes, `round_` how far the edges are rounded off
  const box = (bone, middle, half, lean, round_, k) => add({bone, c: new THREE.Vector3(...middle), half: new THREE.Vector3(...half), round: round_, lean, k});

  // the trunk of a fighting bull: a deep chest, the great hump of neck and shoulder above all, a belly drawn up hard to
  // narrow hips, a lean rump
  ball("chest", [2.0, 8.0, 0], [3.6, 3.75, 2.6], 0, 0.8);
  ball("chest", [3.9, 7.7, 0], [2.3, 2.9, 2.3], -0.25, 0.8);
  ball("chest", [3.6, 5.9, 0], [1.4, 1.25, 1.15], -0.35, 0.8);                // the breastbone, firm between the legs
  ball("neck1", [3.6, 11.9, 0], [3.0, 2.35, 1.75], 0.12, 1.1);                // the hump
  ball("chest", [1.6, 11.0, 0], [3.0, 1.9, 1.85], 0.14, 1.0);
  ball("spine", [-1.5, 9.2, 0], [3.3, 1.85, 1.7], -0.16, 0.9);
  cone("spine", [0.6, 6.5, 0], [-4.0, 8.9, 0], 1.3, 0.55, 0.7);               // the belly line, drawn up to the flank
  cone("spine", [-5.4, 9.9, 0], [1.0, 10.6, 0], 0.95, 1.6, 0.8);              // the back, falling from the hump
  ball("hips", [-5.6, 9.45, 0], [1.9, 1.45, 1.35], 0, 0.6);
  cone("hips", [-5.2, 9.9, 0], [-7.9, 10.0, 0], 0.95, 0.5, 0.5);
  cone("hips", [-7.9, 10.0, 0], [-8.45, 10.1, 0], 0.42, 0.34, 0.4);
  // the neck: short and as thick as the hump is high, tight underneath
  cone("neck1", [3.2, 9.5, 0], [6.2, 9.7, 0], 3.0, 2.3, 0.8);
  cone("neck2", [6.0, 9.7, 0], [8.1, 9.25, 0], 2.3, 1.65, 0.6);
  ball("neck1", [5.1, 11.6, 0], [2.4, 1.6, 1.35], -0.3, 1.0);
  ball("neck2", [6.9, 10.85, 0], [1.6, 1.05, 1.15], -0.35, 0.6);
  cone("neck1", [4.4, 6.7, 0], [7.9, 8.0, 0], 0.95, 0.5, 0.8);
  // the head: short and broad, a wide flat forehead, a squared muzzle
  ball("head", [8.7, 9.2, 0], [1.4, 1.35, 1.9], -0.5, 0.45);
  cone("head", [9.05, 9.05, 0], [10.05, 7.55, 0], 1.25, 0.72, 0.3);
  ball("head", [10.3, 7.3, 0], [0.58, 0.52, 0.82], -0.75, 0.2);
  for (const z of [-1, 1]) {
    ball("head", [9.55, 9.4, z * 1.02], [0.7, 0.34, 0.6], -0.6, 0.18);        // the heavy brow
    ball("head", [8.8, 7.95, z * 0.78], [1.0, 0.95, 0.55], -0.55, 0.3);       // jaw muscle
    cone("head", [8.5, 9.65, z * 0.9], [8.4, 10.32, z * 1.95], 0.95, 0.86, 0.45);       // the bone the horn grows from,
    cone("head", [8.4, 10.32, z * 1.95], [8.53, 10.4, z * 2.42], 0.86, 0.68, 0.25);      // over the horn's bend and into it
    cone("head", [8.4, 9.05, z * 1.3], [8.15, 8.75, z * 1.95], 0.32, 0.18, 0.15);      // the ear's stalk
    leaf("head", [8.2, 8.8, z * 1.85], [6.75, 7.75, z * 3.6], [0.55, 0.25, z * 0.8], 0.56, 0.17, 0.1);          // the ear: a leaf below the horn, pointing out and back
    ring("head", [8.42, 10.34, z * 2.0], [0.22, 0.12, z * 0.97], 0.92, 0.14, 0.07);     // the glaze folds round the horn's root
    ring("head", [8.5, 10.39, z * 2.36], [0.36, 0.15, z * 0.92], 0.76, 0.12, 0.06);
    ball("head", [10.6, 7.15, z * 0.48], [0.32, 0.28, 0.3], 0, 0.12);         // rim of the nostril
  }
  cone("jaw", [8.5, 7.6, 0], [10.1, 6.6, 0], 0.66, 0.42, 0.22);

  for (const [s, z] of [["L", 1], ["R", -1]]) {
    // the great muscles of neck and shoulder
    ball("neck1", [4.9, 9.6, z * 1.95], [2.4, 1.15, 0.75], -0.3, 0.45);
    ball(`fScap${s}`, [2.9, 8.8, z * 2.0], [1.45, 2.8, 0.95], 0.42, 0.45);
    // a front leg as one flowing form: thick with muscle from the shoulder, drawn in at the knee, a hard short cannon with
    // its tendon behind, the fetlock and the pastern; everything melts into what is above it, so no step or collar is left
    ball(`fUp${s}`, [3.25, 6.75, z * 2.25], [1.35, 1.75, 0.82], 0.25, 0.4);
    cone(`fUp${s}`, [4.0, 7.0, z * 2.1], [3.35, 5.0, z * 2.25], 1.25, 0.95, 0.5);
    cone(`fFore${s}`, [3.3, 5.2, z * 2.25], [3.66, 2.7, z * 2.2], 1.08, 0.48, 0.45);
    ball(`fFore${s}`, [3.62, 4.25, z * 2.4], [0.78, 1.25, 0.6], 0.16, 0.35);
    ball(`fFore${s}`, [3.0, 4.6, z * 2.3], [0.55, 1.0, 0.5], -0.3, 0.45);
    box(`fCan${s}`, [3.66, 2.55, z * 2.2], [0.22, 0.24, 0.3], 0, 0.2, 0.3);           // the knee: flat and square, hardly wider
    cone(`fCan${s}`, [3.64, 2.5, z * 2.2], [3.56, 1.2, z * 2.2], 0.43, 0.4, 0.3);
    cone(`fCan${s}`, [3.25, 2.55, z * 2.2], [3.3, 1.25, z * 2.2], 0.2, 0.22, 0.3);
    ball(`fHoof${s}`, [3.52, 1.2, z * 2.2], [0.54, 0.46, 0.5], 0, 0.25);
    cone(`fHoof${s}`, [3.6, 1.1, z * 2.2], [3.96, 0.6, z * 2.2], 0.36, 0.46, 0.25);
    // a rear leg: a lean hard thigh, the gaskin drawn down to a sharp hock that points back, the great tendon to it
    ball(`rThigh${s}`, [-5.6, 8.05, z * 1.3], [1.75, 2.25, 0.95], -0.15, 0.5);
    ball(`rThigh${s}`, [-6.35, 7.6, z * 1.7], [0.9, 1.9, 0.68], -0.28, 0.3);
    ball(`rThigh${s}`, [-4.8, 7.35, z * 1.75], [0.85, 1.75, 0.64], 0.32, 0.3);
    cone(`rThigh${s}`, [-5.4, 8.5, z * 1.45], [-4.55, 6.1, z * 1.85], 1.2, 0.82, 0.5);
    cone(`rShin${s}`, [-4.55, 6.15, z * 1.9], [-6.8, 3.7, z * 1.9], 0.85, 0.42, 0.4);
    cone(`rShin${s}`, [-5.9, 5.7, z * 1.88], [-7.4, 3.95, z * 1.9], 0.42, 0.26, 0.35);
    ball(`rCan${s}`, [-6.95, 3.55, z * 1.9], [0.52, 0.62, 0.42], 0.35, 0.3);
    cone(`rCan${s}`, [-7.05, 3.65, z * 1.9], [-7.62, 4.1, z * 1.9], 0.32, 0.16, 0.22);     // the point of the hock
    cone(`rCan${s}`, [-6.9, 3.45, z * 1.9], [-6.6, 1.2, z * 1.9], 0.45, 0.36, 0.3);
    cone(`rCan${s}`, [-7.4, 3.7, z * 1.9], [-6.95, 1.35, z * 1.9], 0.22, 0.2, 0.3);
    ball(`rHoof${s}`, [-6.55, 1.2, z * 1.9], [0.5, 0.44, 0.47], 0, 0.25);
    cone(`rHoof${s}`, [-6.52, 1.05, z * 1.9], [-6.22, 0.58, z * 1.9], 0.34, 0.43, 0.25);
  }
  cone("tail1", [-8.2, 10.1, 0], [-9.15, 9.1, 0], 0.38, 0.27, 0.3);
  cone("tail2", [-9.15, 9.1, 0], [-9.6, 7.2, 0], 0.27, 0.21, 0.12);
  cone("tail3", [-9.6, 7.2, 0], [-9.75, 5.2, 0], 0.21, 0.18, 0.1);
  cone("tail4", [-9.75, 5.2, 0], [-9.7, 4.2, 0], 0.18, 0.14, 0.1);

  for (const part of partList) {
    if (part.half) part.r = part.half.clone().addScalar(part.round);
    if (part.a) {
      const most = Math.max(part.ra, part.rb);
      part.low = part.a.clone().min(part.b).addScalar(-most);
      part.high = part.a.clone().max(part.b).addScalar(most);
    } else if (part.along || part.axis) {
      const most = part.along ? Math.max(part.long, part.wide) : part.wide + part.thick;
      part.low = part.c.clone().addScalar(-most);
      part.high = part.c.clone().addScalar(most);
    } else {
      const most = part.half ? part.r.length() : Math.max(part.r.x, part.r.y, part.r.z);
      part.low = part.c.clone().addScalar(-most);
      part.high = part.c.clone().addScalar(most);
      part.cos = Math.cos(part.lean);
      part.sin = Math.sin(part.lean);
    }
  }

  return partList;
}

function measurePart(part, x, y, z) {
  if (part.a) {
    const {a, b} = part;
    const [bx, by, bz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    const share = Math.max(0, Math.min(1, ((x - a.x) * bx + (y - a.y) * by + (z - a.z) * bz) / (bx * bx + by * by + bz * bz)));
    return Math.hypot(x - a.x - bx * share, y - a.y - by * share, z - a.z - bz * share) - (part.ra + (part.rb - part.ra) * share);
  }
  const [dx, dy, dz] = [x - part.c.x, y - part.c.y, z - part.c.z];
  if (part.axis) {
    const {axis} = part;
    const high = dx * axis.x + dy * axis.y + dz * axis.z;
    return Math.hypot(Math.hypot(dx - axis.x * high, dy - axis.y * high, dz - axis.z * high) - part.wide, high) - part.thick;
  }
  if (part.along) {
    const {along, across, flat} = part;
    const s = (dx * along.x + dy * along.y + dz * along.z) / part.long;
    const wide = part.wide * (1 - 0.8 * Math.min(1, Math.max(0, s)) ** 1.5);    // drawn out to a point
    const u = (dx * across.x + dy * across.y + dz * across.z) / wide;
    const w = (dx * flat.x + dy * flat.y + dz * flat.z) / part.thick;
    const k0 = Math.hypot(s, u, w);
    const k1 = Math.hypot(s / part.long, u / wide, w / part.thick);
    return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -part.thick;
  }
  if (part.half) {
    const qx = Math.abs(dx * part.cos + dy * part.sin) - part.half.x;
    const qy = Math.abs(-dx * part.sin + dy * part.cos) - part.half.y;
    const qz = Math.abs(dz) - part.half.z;

    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - part.round;
  }
  const u = (dx * part.cos + dy * part.sin) / part.r.x;                      // turned back by the lean, about z
  const v = (-dx * part.sin + dy * part.cos) / part.r.y;
  const w = dz / part.r.z;
  const k0 = Math.hypot(u, v, w);
  const k1 = Math.hypot(u / part.r.x, v / part.r.y, w / part.r.z);
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(part.r.x, part.r.y, part.r.z);
}

// All the parts melted together, before anything is cut into them
function measureParts(partList, x, y, z) {
  let found = 1.2;
  for (const part of partList) {
    const {low, high, k} = part;
    const reach = k + 0.4;
    if (x < low.x - reach || x > high.x + reach || y < low.y - reach || y > high.y + reach || z < low.z - reach || z > high.z + reach) continue;
    const own = measurePart(part, x, y, z);
    const blend = Math.max(k - Math.abs(found - own), 0) / k;
    found = Math.min(found, own) - blend * blend * k * 0.25;
  }

  return found;
}

// Where a ray from inside the head leaves the skin: what hangs on the head is set there
function findSurface(from, way) {
  const partList = listParts();
  const spot = new THREE.Vector3(...from);
  for (let step = 0; step < 200 && measureParts(partList, spot.x, spot.y, spot.z) < 0; step += 1) spot.addScaledVector(way, 0.02);

  return spot;
}

export const EYE = findSurface([9.3, 8.75, 0], new THREE.Vector3(0.36, 0, 0.93).normalize());
export const NOSTRIL = findSurface([10.45, 7.05, 0.5], new THREE.Vector3(1, -0.05, 0).normalize());

// How far out the uncut skin lies round one eye, seen along the way the eye looks: (x, y) across the eye, the result along it
export function buildEyeGround(side, sink) {
  const partList = listParts();
  const way = new THREE.Vector3(EYE_WAY.x, EYE_WAY.y, side * EYE_WAY.z);
  const right = new THREE.Vector3(0, 1, 0).cross(way).normalize();
  const up = way.clone().cross(right);
  const middle = new THREE.Vector3(EYE.x, EYE.y, side * EYE.z).addScaledVector(way, -sink);
  const spot = new THREE.Vector3();
  return (x, y) => {
    let z = -0.7;
    for (; z < 0.7; z += 0.008) {
      spot.copy(middle).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(way, z);
      if (measureParts(partList, spot.x, spot.y, spot.z) > 0) break;
    }
    return z;
  };
}

// What is cut out of the skin: deep eye sockets and the nostrils
const CUTS = [-1, 1].flatMap((side) => [{x: EYE.x + EYE_WAY.x * 0.07, y: EYE.y, z: side * (EYE.z + EYE_WAY.z * 0.07), r: 0.33}, {x: NOSTRIL.x + 0.05, y: NOSTRIL.y, z: side * NOSTRIL.z, r: 0.22}]);

const MOUTH = {from: [9.05, 7.15], to: [11.3, 6.55]};
const clampTo = (value, low, high) => Math.min(high, Math.max(low, value));
const mouthHigh = (x) => MOUTH.from[1] + ((MOUTH.to[1] - MOUTH.from[1]) * (clampTo(x, MOUTH.from[0], MOUTH.to[0]) - MOUTH.from[0])) / (MOUTH.to[0] - MOUTH.from[0]);

function measureSkin(partList, x, y, z) {
  let found = measureParts(partList, x, y, z);
  for (const cut of CUTS) found = Math.max(found, cut.r - Math.hypot(x - cut.x, y - cut.y, z - cut.z));
  // the mouth: a slit between muzzle and lower jaw, so that it can open
  if (x > MOUTH.from[0] - 0.2 && y < 8 && Math.abs(z) < 1.2) found = Math.max(found, 0.055 - Math.hypot(x - clampTo(x, MOUTH.from[0], MOUTH.to[0]), y - mouthHigh(x)));
  // soft furrows that part the muscles of shoulder and haunch, open lines and never a ring, and the ribs under the glaze
  const furrow = (cx, cy, radius, deep) => {
    const away = Math.abs(Math.hypot(x - cx, (y - cy) * 0.8) - radius);
    if (away < 0.45 && Math.abs(z) > 1.2 && y > 5.6) found += deep * (1 - away / 0.45) ** 2 * Math.max(0, Math.min(1, (x - cx) * (cx > 0 ? -0.9 : 0.9) + 0.7));
  };
  furrow(3.0, 8.4, 2.1, 0.11);
  furrow(-5.6, 7.9, 2.2, 0.09);
  if (y < 10.4 && y > 7.0 && x > -1.6 && x < 0.9 && Math.abs(z) > 1.4) found += 0.045 * Math.max(0, Math.sin(x * 4.4 + y * 1.1)) ** 3;

  return found;
}

// The skin as triangles: one point in every cell of the grid that the surface passes, joined across every crossed edge (surface nets)
export function buildSkinShape() {
  const partList = listParts();
  const [nx, ny, nz] = [HIGH.x - LOW.x, HIGH.y - LOW.y, HIGH.z - LOW.z].map((size) => Math.ceil(size / CELL) + 1);
  const value = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k += 1) for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    value[i + nx * (j + ny * k)] = measureSkin(partList, LOW.x + i * CELL, LOW.y + j * CELL, LOW.z + k * CELL);
  }
  const placeList = [];
  const indexList = [];
  const cellPoint = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const EDGES = [];
  for (let a = 0; a < 8; a += 1) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit]);
  const corner = new Float32Array(8);
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    let inside = 0;
    for (let number = 0; number < 8; number += 1) {
      corner[number] = value[at(i + (number & 1), j + ((number >> 1) & 1), k + (number >> 2))];
      if (corner[number] < 0) inside += 1;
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
    cellPoint[at(i, j, k)] = placeList.length / 3;
    placeList.push(LOW.x + (i + sx / count) * CELL, LOW.y + (j + sy / count) * CELL, LOW.z + (k + sz / count) * CELL);
  }
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const here = value[at(i, j, k)] < 0;
    for (const [step, one, two] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) {
      if (here === (value[at(i + step[0], j + step[1], k + step[2])] < 0)) continue;
      const around = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => cellPoint[at(i - one[0] * u - two[0] * v, j - one[1] * u - two[1] * v, k - one[2] * u - two[2] * v)]);
      if (around.includes(-1)) continue;
      const [a, b, c, d] = here ? around : [...around].reverse();
      indexList.push(a, b, c, a, c, d);
    }
  }
  // Smooth normals and the bones that carry each point
  const count = placeList.length / 3;
  const normalList = new Float32Array(count * 3);
  const boneList = new Uint16Array(count * 4);
  const weightList = new Float32Array(count * 4);
  const thinList = new Float32Array(count);
  const openList = new Float32Array(count);      // how free a point lies: low in the hollows between muscles, bones and tendons
  const boneNumber = Object.fromEntries(BONES.map(([name], number) => [name, number]));
  const near = new Float32Array(BONES.length);
  const step = CELL * 0.6;
  for (let index = 0; index < count; index += 1) {
    const [x, y, z] = [placeList[index * 3], placeList[index * 3 + 1], placeList[index * 3 + 2]];
    const nxr = measureSkin(partList, x + step, y, z) - measureSkin(partList, x - step, y, z);
    const nyr = measureSkin(partList, x, y + step, z) - measureSkin(partList, x, y - step, z);
    const nzr = measureSkin(partList, x, y, z + step) - measureSkin(partList, x, y, z - step);
    const long = Math.hypot(nxr, nyr, nzr) || 1;
    normalList.set([nxr / long, nyr / long, nzr / long], index * 3);
    thinList[index] = Math.min(1, Math.max(0, measureSkin(partList, x - (nxr / long) * 0.8, y - (nyr / long) * 0.8, z - (nzr / long) * 0.8) + 0.75));
    const free = (away) => Math.max(0, measureSkin(partList, x + (nxr / long) * away, y + (nyr / long) * away, z + (nzr / long) * away)) / away;
    openList[index] = Math.min(1, free(0.22) * 0.55 + free(0.75) * 0.45);
    near.fill(1e3);
    for (const part of partList) {
      const {low, high} = part;
      if (x < low.x - 1 || x > high.x + 1 || y < low.y - 1 || y > high.y + 1 || z < low.z - 1 || z > high.z + 1) continue;
      const number = boneNumber[part.bone];
      near[number] = Math.min(near[number], measurePart(part, x, y, z));
    }
    const nearest = Math.min(...near);
    const best = [...near.keys()].filter((number) => near[number] < nearest + 1).sort((a, b) => near[a] - near[b]).slice(0, 4);
    const weights = best.map((number) => Math.exp(-(near[number] - nearest) / 0.2));
    const sum = weights.reduce((all, weight) => all + weight, 0) || 1;
    best.forEach((number, place) => { boneList[index * 4 + place] = number; weightList[index * 4 + place] = weights[place] / sum; });
    // below the slit of the mouth all belongs to the jaw, above it to the head, so the two part cleanly
    if (x > 8.8 && y < 7.8 && y > 5.4 && Math.abs(z) < 1.3) {
      const lower = y < mouthHigh(x) ? Math.min(1, (x - 8.8) / 1.3) : 0;
      boneList.set([boneNumber.jaw, boneNumber.head, 0, 0], index * 4);
      weightList.set([lower, 1 - lower, 0, 0], index * 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normalList, 3));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(boneList, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weightList, 4));
  geometry.setAttribute("aThin", new THREE.BufferAttribute(thinList, 1));
  geometry.setAttribute("aOpen", new THREE.BufferAttribute(openList, 1));
  geometry.setIndex(indexList);

  return geometry;
}
