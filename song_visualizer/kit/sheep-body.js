// The sheep of the effect `sheep`, built once: its fleece and head as surfaces of rounded forms, ears, eyes, legs, cloven
// hooves, the black one's bell, and thousands of curls of wool that stand on the fleece. Every point belongs to one bone, so
// one drawing call moves a whole flock. Metres; a sheep looks along +z, y is up, x is to its side.
import * as THREE from "three";
import {buildRandom} from "./song.js";

export const BONE = {body: 0, neck: 1, head: 2, earL: 3, earR: 4, tail: 5, jaw: 6, legs: 7};   // each leg: upper, lower, foot
export const BONE_COUNT = 19;
// what a point is made of; the shader paints by it
export const PART = {fleece: 0, face: 1, shin: 2, hoof: 3, eye: 4, ear: 5, brass: 6, leather: 7, tag: 8, straw: 9};

export const REST = {
  body: 0.62,                                                  // height of the body's middle when it stands
  hips: [[0.13, -0.07, 0.21], [-0.13, -0.07, 0.21], [0.13, -0.05, -0.22], [-0.13, -0.05, -0.22]],   // fore left, fore right, hind left, hind right
  foot: 0.085,                                                 // from the fetlock down to the sole
  neck: [0, 0.08, 0.32], neckLong: 0.25, neckPitch: -0.62,     // the neck's foot on the body, its length and rise
  headPitch: 0.42,
  ears: [[0.082, 0.045, -0.025], [-0.082, 0.045, -0.025]],
  tail: [0, 0.07, -0.41],
  jaw: [0, -0.052, 0.045],
  bell: [0, -0.135, 0.175],                                    // under the neck, in the neck's frame
};

// ---------- noise ----------
const fract = (value) => value - Math.floor(value);
const hash3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);

// 1 at the middle of a lump, falling to 0 in the furrows between lumps
function lumpAt(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let first = 9, second = 9;
  for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
    const cx = ix + dx, cy = iy + dy, cz = iz + dz;
    const far = Math.hypot(cx + hash3(cx, cy, cz) - x, cy + hash3(cy, cz, cx) - y, cz + hash3(cz, cx, cy) - z);
    if (far < first) { second = first; first = far; } else if (far < second) second = far;
  }
  return Math.min(1, (second - first) * 1.6);
}

// ---------- rounded forms joined smoothly ----------
const join = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
const ellipsoid = ([x, y, z], [cx, cy, cz], [rx, ry, rz]) => {
  const k0 = Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz);
  const k1 = Math.hypot((x - cx) / (rx * rx), (y - cy) / (ry * ry), (z - cz) / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
const cone = ([x, y, z], [ax, ay, az], [bx, by, bz], ra, rb) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const share = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(x - ax - dx * share, y - ay - dy * share, z - az - dz * share) - (ra + (rb - ra) * share);
};

const fleeceForm = (p) => {
  let d = ellipsoid(p, [0, 0.005, -0.01], [0.235, 0.232, 0.37]);
  d = join(d, ellipsoid(p, [0, -0.005, 0.19], [0.225, 0.24, 0.21]), 0.08);
  d = join(d, ellipsoid(p, [0, 0.03, -0.23], [0.23, 0.225, 0.2]), 0.07);
  for (const side of [-1, 1]) {
    d = join(d, ellipsoid(p, [side * 0.13, -0.05, 0.2], [0.12, 0.16, 0.13]), 0.05);
    d = join(d, ellipsoid(p, [side * 0.13, -0.02, -0.23], [0.12, 0.17, 0.15]), 0.05);
  }
  return join(d, ellipsoid(p, [0, 0.09, 0.3], [0.14, 0.15, 0.14]), 0.08);
};
const neckForm = (p) => join(cone(p, [0, -0.01, -0.02], [0, 0.012, 0.235], 0.14, 0.092), ellipsoid(p, [0, -0.045, 0.07], [0.1, 0.11, 0.13]), 0.06);
const tailForm = (p) => cone(p, [0, 0, 0.02], [0, -0.12, -0.035], 0.085, 0.06);
const headForm = (p) => {
  let d = ellipsoid(p, [0, 0.008, 0], [0.098, 0.096, 0.106]);
  d = join(d, cone(p, [0, -0.012, 0.045], [0, -0.052, 0.19], 0.072, 0.045), 0.04);
  d = join(d, cone(p, [0, 0.052, 0.03], [0, -0.012, 0.19], 0.052, 0.032), 0.03);
  for (const side of [-1, 1]) {
    d = join(d, ellipsoid(p, [side * 0.062, 0.028, 0.052], [0.036, 0.032, 0.042]), 0.022);
    d = join(d, ellipsoid(p, [side * 0.019, -0.04, 0.2], [0.028, 0.026, 0.027]), 0.014);
    // the hollow round the eye
    d = -join(-d, cone(p, [side * 0.094, 0.022, 0.074], [side * 0.13, 0.022, 0.1], 0.022, 0.035), 0.012);
  }
  return d;
};

// ---------- surfaces ----------
// Where a ray from `middle` along `way` leaves the form
function findSkin(form, middle, way) {
  let inside = 0, outside = 0.62;
  for (let out = 0.62; out > 0; out -= 0.012) {
    if (form([middle[0] + way.x * out, middle[1] + way.y * out, middle[2] + way.z * out]) < 0) { inside = out; outside = out + 0.012; break; }
  }
  for (let step = 0; step < 16; step += 1) {
    const half = (inside + outside) / 2;
    if (form([middle[0] + way.x * half, middle[1] + way.y * half, middle[2] + way.z * half]) < 0) inside = half; else outside = half;
  }
  return inside;
}
const normalOf = (form, [x, y, z], out) => out.set(form([x + 2e-3, y, z]) - form([x - 2e-3, y, z]), form([x, y + 2e-3, z]) - form([x, y - 2e-3, z]),
  form([x, y, z + 2e-3]) - form([x, y, z - 2e-3])).normalize();

// the ram of `ram` is made with the same tools
export {join, ellipsoid, cone, findSkin, normalOf, buildBag, buildSurface, buildLimb, buildEar};

// Collects the points of many parts into one shape
function buildBag() {
  const bag = {position: [], normal: [], bone: [], part: [], shade: [], flat: [], index: []};
  bag.add = (geometry, bone, part, {shade = 1, uv = false, matrix = null} = {}) => {
    if (matrix) geometry.applyMatrix4(matrix);
    const first = bag.bone.length, spot = geometry.attributes.position, normal = geometry.attributes.normal;
    for (let n = 0; n < spot.count; n += 1) {
      bag.position.push(spot.getX(n), spot.getY(n), spot.getZ(n));
      bag.normal.push(normal.getX(n), normal.getY(n), normal.getZ(n));
      bag.bone.push(bone);
      bag.part.push(part);
      bag.shade.push(typeof shade === "function" ? shade(n) : shade);
      bag.flat.push(uv ? geometry.attributes.uv.getX(n) : 0, uv ? geometry.attributes.uv.getY(n) : 0);
    }
    const index = geometry.index ? geometry.index.array : [...Array(spot.count).keys()];
    for (const one of index) bag.index.push(first + one);
  };
  bag.build = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(bag.position, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(bag.normal, 3));
    geometry.setAttribute("aBone", new THREE.Float32BufferAttribute(bag.bone, 1));
    geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(bag.part, 1));
    geometry.setAttribute("aShade", new THREE.Float32BufferAttribute(bag.shade, 1));
    geometry.setAttribute("aFlat", new THREE.Float32BufferAttribute(bag.flat, 2));
    geometry.setIndex(bag.index);
    return geometry;
  };
  return bag;
}

// A form as a closed surface; `lumps` raises knots of wool on it
function buildSurface(form, middle, detail, {lumps = 0, grain = 13, stretch = [1, 1, 1]} = {}) {
  const geometry = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.7));
  const spot = geometry.attributes.position;
  const way = new THREE.Vector3(), normal = new THREE.Vector3();
  const shadeList = [];
  for (let n = 0; n < spot.count; n += 1) {
    way.fromBufferAttribute(spot, n);
    way.set(way.x * stretch[0], way.y * stretch[1], way.z * stretch[2]).normalize();
    let far = findSkin(form, middle, way);
    const at = [middle[0] + way.x * far, middle[1] + way.y * far, middle[2] + way.z * far];
    let lump = 1;
    if (lumps) {
      lump = lumpAt(at[0] * grain, at[1] * grain, at[2] * grain) * 0.75 + lumpAt(at[0] * grain * 2.6 + 9, at[1] * grain * 2.6, at[2] * grain * 2.6) * 0.25;
      normalOf(form, at, normal);
      for (let k = 0; k < 3; k += 1) at[k] += normal.getComponent(k) * (lump - 0.55) * lumps;
    }
    shadeList.push(0.35 + 0.65 * Math.min(1, lump * 1.3));
    spot.setXYZ(n, at[0], at[1], at[2]);
  }
  geometry.computeVertexNormals();
  // the two seams of the ball it was made from take one normal
  const normals = geometry.attributes.normal, seen = new Map();
  for (let n = 0; n < spot.count; n += 1) {
    const key = `${spot.getX(n).toFixed(4)} ${spot.getY(n).toFixed(4)} ${spot.getZ(n).toFixed(4)}`;
    const other = seen.get(key);
    if (other === undefined) seen.set(key, n);
    else {
      normal.fromBufferAttribute(normals, n).add(way.fromBufferAttribute(normals, other)).normalize();
      normals.setXYZ(n, normal.x, normal.y, normal.z);
      normals.setXYZ(other, normal.x, normal.y, normal.z);
    }
  }
  return {geometry, shade: (n) => shadeList[n]};
}

// A round limb along -y, `rings` of [how far down, radius to the side, radius fore and aft, shift forward]
function buildLimb(rings, sides) {
  const position = [], index = [];
  for (const [down, wide, deep, ahead = 0] of rings) {
    for (let k = 0; k < sides; k += 1) {
      const turn = k / sides * Math.PI * 2;
      position.push(Math.cos(turn) * wide, -down, Math.sin(turn) * deep + ahead);
    }
  }
  for (let row = 0; row + 1 < rings.length; row += 1) for (let k = 0; k < sides; k += 1) {
    const a = row * sides + k, b = row * sides + (k + 1) % sides, c = a + sides, d = b + sides;
    index.push(a, b, c, b, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// One half of a cloven hoof, its sole at y = -REST.foot
function buildClaw(side, sides) {
  const geometry = buildLimb([[0.043, 0.012, 0.02, 0.008], [0.055, 0.017, 0.029, 0.012], [0.072, 0.019, 0.035, 0.019], [REST.foot - 0.001, 0.02, 0.04, 0.023], [REST.foot, 0.001, 0.002, 0.023]], sides);
  return geometry.translate(side * 0.019, 0, 0);
}

// A soft pointed ear along +x (mirrored for the other side): the outer side and the darker hollow inside
function buildEar(side, inner) {
  const geometry = new THREE.PlaneGeometry(1, 1, 16, 8);
  const spot = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let n = 0; n < spot.count; n += 1) {
    const along = uv.getX(n), across = uv.getY(n) - 0.5;
    const wide = 0.074 * Math.sin(Math.PI * Math.min(1, along * 0.86 + 0.09)) ** 0.8 * (1 - along ** 4 * 0.75);
    const cup = (across * across * 4) * 0.022 - 0.008;
    spot.setXYZ(n, side * along * 0.145, across * wide - along * along * 0.04, (inner ? cup : cup - 0.011 * Math.sin(Math.PI * Math.min(1, along * 1.05)) * (1 - across * across * 4)) + along * 0.01);
  }
  geometry.computeVertexNormals();
  if ((side < 0) === inner) return geometry;
  const index = geometry.index.array;
  for (let n = 0; n < index.length; n += 3) { const keep = index[n]; index[n] = index[n + 1]; index[n + 1] = keep; }
  geometry.computeVertexNormals();
  return geometry;
}

function buildBell(bag) {
  const [x, y, z] = REST.bell;
  const at = new THREE.Matrix4().makeTranslation(x, y, z);
  const shape = [[0.001, 0.004], [0.022, 0], [0.028, -0.016], [0.031, -0.045], [0.042, -0.068], [0.043, -0.074], [0.036, -0.074], [0.026, -0.052], [0.001, -0.03]];
  bag.add(new THREE.LatheGeometry(shape.map(([wide, high]) => new THREE.Vector2(wide, high)), 24), BONE.neck, PART.brass, {matrix: at});
  bag.add(new THREE.SphereGeometry(0.012, 10, 8), BONE.neck, PART.brass, {matrix: new THREE.Matrix4().makeTranslation(x, y - 0.072, z)});
  bag.add(new THREE.TorusGeometry(0.011, 0.0035, 8, 16), BONE.neck, PART.brass, {matrix: new THREE.Matrix4().makeTranslation(x, y + 0.012, z)});
  // the strap round the neck it hangs from
  const strap = new THREE.TorusGeometry(0.128, 0.011, 8, 48).scale(1, 1.1, 1);
  bag.add(strap, BONE.neck, PART.leather, {matrix: new THREE.Matrix4().compose(new THREE.Vector3(0, -0.008, 0.125), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.34, 0, 0)), new THREE.Vector3(1, 1, 1))});
  // the tag beside the bell, with the name pressed into it
  const tag = new THREE.CircleGeometry(0.037, 32);
  bag.add(tag, BONE.neck, PART.tag, {uv: true, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x + 0.064, y - 0.022, z + 0.012), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0.2, 0.06)), new THREE.Vector3(1, 1, 1))});
  bag.add(new THREE.TorusGeometry(0.037, 0.004, 8, 32), BONE.neck, PART.brass, {matrix: new THREE.Matrix4().compose(new THREE.Vector3(x + 0.064, y - 0.022, z + 0.011), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0.2, 0.06)), new THREE.Vector3(1, 1, 1))});
}

// ---------- the whole sheep ----------
// `detail` 1 for the near ones, under 1 for the flock
export function buildSheepShape(detail = 1) {
  const bag = buildBag();
  const fine = (count) => Math.max(8, Math.round(count * detail));
  const addSurface = (form, middle, count, bone, part, more = {}) => {
    const {geometry, shade} = buildSurface(form, middle, fine(count), more);
    bag.add(geometry, bone, part, {shade});
  };
  addSurface(fleeceForm, [0, 0, 0], 150, BONE.body, PART.fleece, {lumps: 0.038, grain: 14, stretch: [1, 1, 1.5]});
  addSurface(neckForm, [0, -0.01, 0.1], 72, BONE.neck, PART.fleece, {lumps: 0.03, grain: 17, stretch: [1, 1, 1.4]});
  addSurface(tailForm, [0, -0.06, -0.015], 36, BONE.tail, PART.fleece, {lumps: 0.025, grain: 20});
  addSurface(headForm, [0, -0.015, 0.055], 128, BONE.head, PART.face, {stretch: [1, 1, 1.6]});
  // the lower jaw, small and close under the muzzle
  bag.add(new THREE.SphereGeometry(1, fine(28), fine(18)).scale(0.032, 0.018, 0.068).translate(0, -0.018, 0.08), BONE.jaw, PART.face);
  for (const side of [-1, 1]) {
    bag.add(new THREE.SphereGeometry(0.0235, fine(32), fine(24)), BONE.head, PART.eye, {uv: true, matrix: new THREE.Matrix4().compose(new THREE.Vector3(side * 0.074, 0.022, 0.066),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(side, 0.04, 0.55).normalize()), new THREE.Vector3(1, 1, 1))});
    // the lids
    for (const [turn, open] of [[-0.62, 1.12], [2.62, 0.82]]) {
      const lid = new THREE.SphereGeometry(0.0262, fine(24), fine(10), 0, Math.PI * 2, 0, open);
      bag.add(lid, BONE.head, PART.face, {shade: 0.85, matrix: new THREE.Matrix4().compose(new THREE.Vector3(side * 0.073, 0.022, 0.065),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(turn < 0 ? -0.18 : Math.PI + 0.1, 0, side * (turn < 0 ? -0.22 : 0.2))), new THREE.Vector3(1, 1, 1))});
    }
    const ear = side > 0 ? BONE.earL : BONE.earR;
    bag.add(buildEar(side, false), ear, PART.ear, {uv: true, shade: 1});
    bag.add(buildEar(side, true), ear, PART.ear, {uv: true, shade: 0.5});
  }
  const sides = fine(16);
  for (let leg = 0; leg < 4; leg += 1) {
    const first = BONE.legs + leg * 3, isHind = leg > 1;
    // both segments are 0.25 long at rest; the pose stretches them to what it needs
    bag.add(buildLimb(isHind
      ? [[-0.03, 0.035, 0.05], [0.03, 0.062, 0.095], [0.12, 0.048, 0.072], [0.2, 0.031, 0.046], [0.25, 0.027, 0.039], [0.268, 0.014, 0.02]]
      : [[-0.03, 0.03, 0.04], [0.03, 0.05, 0.06], [0.12, 0.038, 0.046], [0.21, 0.028, 0.033], [0.25, 0.026, 0.031], [0.268, 0.013, 0.016]], sides), first, PART.shin, {shade: 0.8});
    bag.add(buildLimb([[-0.016, 0.012, 0.015], [0, 0.026, 0.033], [0.03, 0.022, 0.027], [0.09, 0.0165, 0.02], [0.18, 0.017, 0.021], [0.225, 0.022, 0.028], [0.25, 0.021, 0.027], [0.265, 0.008, 0.01]], sides), first + 1, PART.shin);
    bag.add(buildLimb([[-0.012, 0.009, 0.01], [0, 0.021, 0.027, -0.002], [0.02, 0.018, 0.022, 0.003], [0.045, 0.023, 0.027, 0.01]], sides), first + 2, PART.shin);
    for (const side of [-1, 1]) bag.add(buildClaw(side, sides), first + 2, PART.hoof);
  }
  buildBell(bag);
  return bag.build();
}

// ---------- the curls of wool ----------
// Each curl is a narrow ribbon wound round an axis that leaves the skin; the shader winds it. `count` curls, all alike in
// how they are made and different in size, turn and tone
export function buildCurls(count, {seed = 11, segments = 10, wide = 1, straw = 0} = {}) {
  const random = buildRandom(seed);
  const root = [], axis = [], wind = [], look = [], along = [], index = [];
  const way = new THREE.Vector3(), normal = new THREE.Vector3();
  const places = [
    {form: fleeceForm, middle: [0, 0, 0], bone: BONE.body, share: 0.73, size: 1, stretch: [1, 1, 1.5]},
    {form: neckForm, middle: [0, -0.01, 0.1], bone: BONE.neck, share: 0.16, size: 0.78, stretch: [1, 1, 1.4]},
    {form: tailForm, middle: [0, -0.06, -0.015], bone: BONE.tail, share: 0.05, size: 0.7, stretch: [1, 1, 1]},
    {form: headForm, middle: [0, -0.015, 0.055], bone: BONE.head, share: 0.06, size: 0.46, stretch: [1, 1, 1]},
  ];
  const addOne = (bone, at, out, {radius, length, tone, phase, width, isStraw = false}) => {
    const first = root.length / 3;
    for (let k = 0; k <= segments; k += 1) for (const side of [-1, 1]) {
      root.push(...at);
      axis.push(out.x, out.y, out.z);
      wind.push(radius, length, phase, width);
      look.push(bone, tone, isStraw ? 1 : 0);
      along.push(k / segments, side);
    }
    for (let k = 0; k < segments; k += 1) {
      const a = first + k * 2;
      index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  };
  for (const place of places) {
    for (let made = 0, tries = 0; made < Math.round(count * place.share) && tries < count * 8; tries += 1) {
      way.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
      if (way.lengthSq() > 1 || way.lengthSq() < 0.05) continue;
      way.set(way.x * place.stretch[0], way.y * place.stretch[1], way.z * place.stretch[2]).normalize();
      const far = findSkin(place.form, place.middle, way);
      const at = [place.middle[0] + way.x * far, place.middle[1] + way.y * far, place.middle[2] + way.z * far];
      // the face is bare: wool only on the crown and behind
      if (place.bone === BONE.head && (at[1] < 0.062 || at[2] > 0.035)) continue;
      normalOf(place.form, at, normal);
      for (let k = 0; k < 3; k += 1) at[k] -= normal.getComponent(k) * 0.008;
      const big = place.size * (0.75 + random() * 0.55);
      addOne(place.bone, at, normal, {radius: 0.0135 * big, length: (0.036 + random() * 0.022) * big, tone: random(), phase: random() * 6.283, width: 0.0064 * big * wide});
      made += 1;
    }
  }
  // blades of straw caught in the wool
  for (let n = 0; n < straw; n += 1) {
    way.set(random() * 2 - 1, random() * 1.4 - 0.4, random() * 2 - 1).normalize();
    const far = findSkin(fleeceForm, [0, 0, 0], way);
    const at = [way.x * far, way.y * far, way.z * far];
    normalOf(fleeceForm, at, normal);
    normal.x += random() - 0.5; normal.y += random() - 0.5; normal.z += random() - 0.5;
    addOne(BONE.body, at, normal.normalize(), {radius: 0.004, length: 0.06 + random() * 0.07, tone: random(), phase: random() * 6.283, width: 0.0022, isStraw: true});
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(root, 3));
  geometry.setAttribute("aAxis", new THREE.Float32BufferAttribute(axis, 3));
  geometry.setAttribute("aWind", new THREE.Float32BufferAttribute(wind, 4));
  geometry.setAttribute("aLook", new THREE.Float32BufferAttribute(look, 3));
  geometry.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 2));
  geometry.setIndex(index);
  return geometry;
}
