// The porcelain bull's form: round cones and ellipsoids melted into one skin, turned into triangles once, and bent by a skeleton.
// He looks along +x, stands on y = 0 and is about 22 long and 13 high at the hump.
import * as THREE from "three";

export const CELL = 0.125;                      // of the grid the skin is found in
const LOW = new THREE.Vector3(-10.9, -0.2, -4);
const HIGH = new THREE.Vector3(12.6, 14.2, 4);

// Every bone: its parent and where its joint stands in the standing pose
const SIDE = (name, parent, x, y, z) => [[`${name}L`, parent.endsWith("*") ? `${parent.slice(0, -1)}L` : parent, x, y, z],
                                         [`${name}R`, parent.endsWith("*") ? `${parent.slice(0, -1)}R` : parent, x, y, -z]];
export const BONES = [
  ["root", null, 0, 0, 0], ["hips", "root", -5.2, 9.6, 0], ["spine", "root", -1.6, 9.4, 0], ["chest", "root", 1.6, 9.2, 0],
  ["neck1", "chest", 4.2, 9.9, 0], ["neck2", "neck1", 6.2, 10.0, 0], ["head", "neck2", 8.1, 10.2, 0], ["jaw", "head", 8.6, 9.0, 0],
  ["tail1", "hips", -8.2, 10.6, 0], ["tail2", "tail1", -9.2, 9.5, 0], ["tail3", "tail2", -9.65, 7.6, 0], ["tail4", "tail3", -9.8, 5.6, 0],
  ...SIDE("fScap", "chest", 3.2, 10.0, 1.7), ...SIDE("fUp", "fScap*", 4.4, 7.7, 2.15), ...SIDE("fFore", "fUp*", 3.3, 5.7, 2.15),
  ...SIDE("fCan", "fFore*", 3.6, 3.0, 2.05), ...SIDE("fHoof", "fCan*", 3.6, 1.1, 2.05),
  ...SIDE("rThigh", "hips", -5.5, 9.2, 1.55), ...SIDE("rShin", "rThigh*", -4.5, 6.4, 2.0), ...SIDE("rCan", "rShin*", -6.9, 3.9, 1.9),
  ...SIDE("rHoof", "rCan*", -6.55, 1.15, 1.9),
];

// The primitives: ["cone", bone, a, b, radius at a, radius at b, k] and ["ball", bone, middle, radii, lean, k]. k: how wide it melts into the rest
function listParts() {
  const partList = [];
  const cone = (bone, a, b, ra, rb, k = 0.35) => partList.push({bone, a: new THREE.Vector3(...a), b: new THREE.Vector3(...b), ra, rb, k});
  const ball = (bone, middle, radii, lean = 0, k = 0.5) => partList.push({bone, c: new THREE.Vector3(...middle), r: new THREE.Vector3(...radii), lean, k});

  // the trunk: deep chest, heavy hump, a belly that draws up to narrow hips
  ball("chest", [1.3, 8.7, 0], [3.7, 3.15, 2.65], 0, 0.8);
  ball("chest", [3.8, 8.0, 0], [2.2, 2.75, 2.25], -0.2, 0.8);
  ball("neck1", [4.9, 7.3, 0], [1.3, 1.8, 0.95], -0.5, 0.7);                 // brisket
  ball("chest", [2.6, 11.25, 0], [2.7, 1.75, 1.55], 0.12, 0.9);              // hump
  ball("spine", [-1.4, 8.6, 0], [3.5, 2.3, 2.25], 0.1, 0.9);
  cone("spine", [-5.6, 10.0, 0], [1.4, 10.4, 0], 1.45, 1.75, 0.8);
  ball("hips", [-5.4, 9.4, 0], [2.6, 1.95, 1.8], 0, 0.8);
  cone("hips", [-5.2, 10.3, 0], [-7.9, 10.3, 0], 1.35, 0.75, 0.6);
  cone("hips", [-7.9, 10.3, 0], [-8.5, 10.5, 0], 0.55, 0.4, 0.4);
  // the neck, thick, with a crest and a hanging fold of skin
  cone("neck1", [3.4, 9.7, 0], [6.6, 10.1, 0], 2.35, 1.55, 0.8);
  cone("neck2", [6.0, 10.1, 0], [8.4, 10.1, 0], 1.6, 1.12, 0.5);
  ball("neck1", [5.3, 11.0, 0], [2.1, 1.15, 1.05], 0.05, 0.7);
  cone("neck1", [5.1, 7.4, 0], [6.9, 8.4, 0], 0.55, 0.36, 0.55);
  cone("neck2", [6.9, 8.4, 0], [8.5, 8.9, 0], 0.36, 0.3, 0.4);
  // the head: broad forehead, straight face, blunt muzzle
  ball("head", [8.9, 10.0, 0], [1.35, 1.28, 1.3], -0.3, 0.45);
  cone("head", [9.0, 10.1, 0], [10.85, 8.15, 0], 1.02, 0.66, 0.3);
  ball("head", [11.0, 7.9, 0], [0.82, 0.62, 0.82], -0.75, 0.25);
  for (const z of [-1, 1]) {
    ball("head", [9.55, 10.28, z * 0.82], [0.6, 0.27, 0.45], -0.55, 0.22);   // brow
    ball("head", [9.0, 8.9, z * 0.58], [0.95, 0.85, 0.48], -0.5, 0.35);      // cheek
    cone("head", [8.5, 10.6, z * 1.15], [8.1, 10.55, z * 2.3], 0.22, 0.36, 0.2);        // ear
    cone("head", [8.1, 10.55, z * 2.3], [7.85, 10.35, z * 2.85], 0.36, 0.08, 0.15);
    ball("head", [11.45, 8.05, z * 0.42], [0.34, 0.3, 0.3], 0, 0.12);        // rim of the nostril
  }
  cone("jaw", [8.7, 8.7, 0], [10.7, 7.35, 0], 0.62, 0.42, 0.22);

  for (const [s, z] of [["L", 1], ["R", -1]]) {
    // a front leg: shoulder, upper arm, forearm, a real knee, a slim cannon, the pastern
    ball(`fScap${s}`, [3.3, 8.7, z * 1.95], [1.5, 2.5, 0.95], 0.45, 0.6);
    cone(`fUp${s}`, [4.35, 7.75, z * 2.05], [3.3, 5.75, z * 2.15], 1.12, 0.8, 0.45);
    cone(`fFore${s}`, [3.3, 5.8, z * 2.15], [3.6, 3.1, z * 2.05], 0.86, 0.4, 0.28);
    ball(`fFore${s}`, [3.25, 4.9, z * 2.15], [0.72, 1.3, 0.66], -0.1, 0.3);
    ball(`fCan${s}`, [3.68, 3.0, z * 2.05], [0.48, 0.5, 0.48], 0, 0.14);      // knee
    cone(`fCan${s}`, [3.6, 2.9, z * 2.05], [3.6, 1.25, z * 2.05], 0.37, 0.34, 0.14);
    ball(`fHoof${s}`, [3.6, 1.15, z * 2.05], [0.42, 0.42, 0.42], 0, 0.12);    // fetlock
    cone(`fHoof${s}`, [3.62, 1.1, z * 2.05], [3.92, 0.55, z * 2.05], 0.33, 0.42, 0.12);
    // a rear leg: round haunch, thigh, the hock sticking out behind with its tendon
    ball(`rThigh${s}`, [-5.55, 8.4, z * 1.45], [1.95, 2.35, 1.0], -0.15, 0.7);
    cone(`rThigh${s}`, [-5.5, 8.9, z * 1.55], [-4.55, 6.4, z * 1.95], 1.45, 0.92, 0.55);
    cone(`rShin${s}`, [-4.6, 6.4, z * 2.0], [-6.85, 4.0, z * 1.9], 0.98, 0.4, 0.35);
    ball(`rShin${s}`, [-5.6, 6.0, z * 1.95], [0.95, 1.15, 0.62], -0.7, 0.45);
    cone(`rShin${s}`, [-6.2, 6.6, z * 1.8], [-7.25, 4.15, z * 1.88], 0.42, 0.24, 0.3);       // tendon
    ball(`rCan${s}`, [-7.0, 3.9, z * 1.9], [0.5, 0.56, 0.42], 0.3, 0.16);     // hock
    cone(`rCan${s}`, [-6.9, 3.8, z * 1.9], [-6.55, 1.25, z * 1.9], 0.36, 0.3, 0.14);
    ball(`rHoof${s}`, [-6.55, 1.15, z * 1.9], [0.42, 0.42, 0.42], 0, 0.12);
    cone(`rHoof${s}`, [-6.55, 1.1, z * 1.9], [-6.2, 0.55, z * 1.9], 0.34, 0.43, 0.12);
  }
  cone("tail1", [-8.2, 10.6, 0], [-9.2, 9.5, 0], 0.38, 0.27, 0.3);
  cone("tail2", [-9.2, 9.5, 0], [-9.65, 7.6, 0], 0.27, 0.21, 0.12);
  cone("tail3", [-9.65, 7.6, 0], [-9.8, 5.6, 0], 0.21, 0.18, 0.1);
  cone("tail4", [-9.8, 5.6, 0], [-9.75, 4.6, 0], 0.18, 0.14, 0.1);

  for (const part of partList) {
    if (part.a) {
      const most = Math.max(part.ra, part.rb);
      part.low = part.a.clone().min(part.b).addScalar(-most);
      part.high = part.a.clone().max(part.b).addScalar(most);
    } else {
      const most = Math.max(part.r.x, part.r.y, part.r.z);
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
  const u = (dx * part.cos + dy * part.sin) / part.r.x;                      // turned back by the lean, about z
  const v = (-dx * part.sin + dy * part.cos) / part.r.y;
  const w = dz / part.r.z;
  const k0 = Math.hypot(u, v, w);
  const k1 = Math.hypot(u / part.r.x, v / part.r.y, w / part.r.z);
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(part.r.x, part.r.y, part.r.z);
}

// What is cut out of the skin: eye sockets, nostrils, the line of the mouth, and the split of each hoof
const CUTS = [...[-1, 1].flatMap((z) => [{x: 9.95, y: 9.72, z: z * 1.05, r: 0.34}, {x: 11.75, y: 8.02, z: z * 0.42, r: 0.23}])];

function measureSkin(partList, x, y, z) {
  let found = 1.2;
  for (const part of partList) {
    const {low, high, k} = part;
    const reach = k + 0.4;
    if (x < low.x - reach || x > high.x + reach || y < low.y - reach || y > high.y + reach || z < low.z - reach || z > high.z + reach) continue;
    const own = measurePart(part, x, y, z);
    const blend = Math.max(k - Math.abs(found - own), 0) / k;
    found = Math.min(found, own) - blend * blend * k * 0.25;
  }
  for (const cut of CUTS) found = Math.max(found, cut.r - Math.hypot(x - cut.x, y - cut.y, z - cut.z));
  // the creases of the loose skin at the throat, and two long furrows that part the muscles of shoulder and haunch
  if (x > 4.6 && x < 8.2 && y < 9.4) found += 0.026 * Math.sin((x * 1.6 + y * 0.6) * 5.2) * Math.min(1, (9.4 - y) * 1.2);
  const furrow = (cx, cy, radius, deep) => {
    const away = Math.abs(Math.hypot(x - cx, (y - cy) * 0.8) - radius);
    if (away < 0.3 && Math.abs(z) > 1.2 && y > 5.8) found += deep * (1 - away / 0.3) ** 2;
  };
  furrow(3.4, 8.4, 2.05, 0.1);
  furrow(-5.6, 8.3, 2.25, 0.09);
  if (y < 11 && y > 7.4 && x > -1 && x < 2.6 && Math.abs(z) > 1.5) found += 0.035 * Math.max(0, Math.sin(x * 4.4 + y * 1.1)) ** 3;        // ribs under the glaze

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
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normalList, 3));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(boneList, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weightList, 4));
  geometry.setAttribute("aThin", new THREE.BufferAttribute(thinList, 1));
  geometry.setIndex(indexList);

  return geometry;
}
