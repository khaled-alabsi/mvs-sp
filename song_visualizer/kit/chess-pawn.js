// A white piece of polished marble with gold rims, turned from a profile, and the same piece broken: rough chunks of the
// turned solid that fit each other exactly, since neighbours draw their shared break from the same numbers. From band
// `stays` upward the chunks fly from a blow and lie where they fall; below it they stay standing as a jagged stump.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {fbm, hash, noise} from "./chess-mat.js";

const TAU = Math.PI * 2;
// [radius, height] of the turned pawn
const PAWN = {
  profile: [[0, 0], [4.2, 0], [4.35, 0.35], [4.3, 0.9], [3.75, 1.15], [3.9, 1.55], [3.55, 2.0], [2.6, 2.5], [1.95, 3.6], [1.6, 5.2], [1.45, 7.0], [1.5, 8.2], [2.0, 8.6], [2.95, 8.95], [2.95, 9.4], [2.0, 9.7], [1.35, 10.05], [2.05, 10.6], [2.5, 11.4], [2.55, 12.0], [2.3, 12.9], [1.7, 13.6], [0.85, 14.05], [0, 14.2]],
  gold: [[4.34, 0.65], [3.9, 1.55], [2.98, 9.18], [1.4, 10.05]],
  cuts: [0, 3.0, 6.4, 8.8, 11.6, 14.2], counts: [4, 4, 3, 3, 3], stays: 2,
};
export const PAWN_HIGH = 14.2;

const lathe = (m, profile) => {
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 72), m.marble);
  body.castShadow = body.receiveShadow = true;
  return body;
};
const ring = (m, r, y, arc = TAU, from = 0) => {
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.17, 10, Math.max(8, Math.round(72 * arc / TAU)), arc).rotateZ(from).rotateX(Math.PI / 2), m.gold);
  rim.position.y = y;
  rim.castShadow = true;
  return rim;
};
export const buildTurned = (m, shape) => {
  const whole = new THREE.Group();
  whole.add(lathe(m, shape.profile), ...shape.gold.map(([r, y]) => ring(m, r, y)));
  return whole;
};
export const buildPawn = (m) => buildTurned(m, PAWN);

const radiusAt = (profile, h) => {
  for (let n = 1; n < profile.length; n += 1) {
    const [r0, y0] = profile[n - 1], [r1, y1] = profile[n];
    if (h <= y1 && y1 > y0) return r0 + (r1 - r0) * Math.max(0, (h - y0) / (y1 - y0));
  }
  return 0;
};

// flat stone facets need their picture laid from the side each facet faces, or it runs out into stripes
const boxUv = (position) => {
  const uv = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let n = 0; n < position.count; n += 3) {
    a.fromBufferAttribute(position, n);
    b.fromBufferAttribute(position, n + 1).sub(a);
    c.fromBufferAttribute(position, n + 2).sub(a);
    b.cross(c);
    const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z), axes = x > y && x > z ? [2, 1] : y > z ? [0, 2] : [0, 1];
    for (let k = 0; k < 3; k += 1) uv.push(position.array[(n + k) * 3 + axes[0]] / 7, position.array[(n + k) * 3 + axes[1]] / 7);
  }
  return new THREE.Float32BufferAttribute(uv, 2);
};
export const rockGeometry = (list) => {
  const made = new THREE.BufferGeometry();
  made.setAttribute("position", new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3));
  made.setAttribute("uv", boxUv(made.attributes.position));
  made.computeVertexNormals();
  return made;
};
const skinGeometry = (list) => {
  const made = new THREE.BufferGeometry();
  made.setAttribute("position", new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3));
  made.setAttribute("uv", new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(3)), 2));
  made.computeVertexNormals();
  return made;
};

// one chunk: its glazed skin outside, and its rough side, top and bottom breaks
const cell = (shape, k, j) => {
  const {profile, cuts, counts, stays} = shape, COLS = 14, ROWS = 6, skin = [], rough = [];
  const high = cuts.at(-1);
  // the height of break `k` at angle `a`; it comes back to itself after a full turn
  const cutAt = (k, a) => {
    if (k === 0 || k === cuts.length - 1) return cuts[k];
    const room = Math.min(cuts[k] - cuts[k - 1], cuts[k + 1] - cuts[k]);
    const at = (size, seed) => noise(Math.cos(a) * size + seed, Math.sin(a) * size + k * 17) - 0.5;
    let h = cuts[k] + Math.sin(a + k * 2.1) * room * 0.18 + at(2.2, 5) * room * 0.6 + at(6, 40) * room * 0.3;
    if (k === stays) h += Math.sin(a) * room * 0.45 + at(3.4, 80) * room * 0.7;      // the edge that stays: torn slantwise, in long points
    return h;
  };
  const sideAt = (j, h) => (j % counts[k]) / counts[k] * TAU + (j >= counts[k] ? TAU : 0) + k * 1.3 + (fbm(h * 0.55, k * 7 + (j % counts[k]) * 3, 64) - 0.5) * 1.3;
  const height = (a, v) => { const low = cutAt(k, a), top = cutAt(k + 1, a); return low + (top - low) * v; };
  const edge = (side, v) => {                                        // the angle and height of a point on a side edge
    let h = height(sideAt(side, cuts[k] + (cuts[k + 1] - cuts[k]) * v), v);
    const a = sideAt(side, h);
    h = height(a, v);
    return [a, h];
  };
  const surface = (u, v) => {
    const [a0, h0] = edge(j, v), [a1, h1] = edge(j + 1, v);
    const a = a0 + (a1 - a0) * u, h = u === 0 ? h0 : u === 1 ? h1 : height(a, v);
    return [a, h];
  };
  const point = (a, h, share) => {
    const inward = share < 1 && share > 0 ? (noise(share * 4 + k * 5, a * 3 + h * 0.9) - 0.5) * 1.5 * (1 - share) : 0;
    const r = radiusAt(profile, h) * share;
    return [Math.sin(a) * r, h + inward, Math.cos(a) * r, a / TAU * 2, h / high];
  };
  const grid = (into, cols, rows, at) => {
    for (let x = 0; x < cols; x += 1) for (let y = 0; y < rows; y += 1) {
      const p = [at(x / cols, y / rows), at((x + 1) / cols, y / rows), at((x + 1) / cols, (y + 1) / rows), at(x / cols, (y + 1) / rows)];
      into.push(p[0], p[1], p[2], p[0], p[2], p[3]);
    }
  };
  grid(skin, COLS, ROWS, (u, v) => point(...surface(u, v), 1));
  for (const side of [j, j + 1]) grid(rough, 4, ROWS, (share, v) => point(...edge(side, v), share));
  for (const v of [0, 1]) grid(rough, COLS, 4, (u, share) => point(...surface(u, v), share));
  const merged = mergeGeometries([skinGeometry(skin), rockGeometry(rough)], true);
  merged.computeBoundingBox();
  const middle = merged.boundingBox.getCenter(new THREE.Vector3());
  merged.translate(-middle.x, -middle.y, -middle.z);
  const size = merged.boundingBox.getSize(new THREE.Vector3());
  // the outline of its top break and of one side, for the crack that shows before it flies
  const out = (a, h) => { const p = point(a, h, 1); return new THREE.Vector3(p[0] * 1.012, p[1], p[2] * 1.012); };
  const crack = Array.from({length: COLS + 1}, (_, n) => out(...surface(n / COLS, 1)));
  const down = Array.from({length: ROWS + 1}, (_, n) => out(...edge(j, n / ROWS)));
  const middleAngle = (sideAt(j, cuts[k]) + sideAt(j + 1, cuts[k])) / 2;
  return {geometry: merged, middle, rest: Math.min(size.x, size.y, size.z) * 0.45, angle: middleAngle, span: [sideAt(j, cuts[k]), sideAt(j + 1, cuts[k])], lines: [crack, down]};
};

const FALL = 46;                                   // how fast things fall

// Throws `list` of {mesh, middle, seed, rest, lift, out} from a blow; `age` seconds after they came loose
export const fling = (list, age, blow) => {
  const t = Math.max(0, age), spin = new THREE.Vector3(), turn = new THREE.Quaternion();
  for (const {mesh, middle, seed, rest, lift, out} of list) {
    const speed = 5 + lift * 6 + hash(seed) * 9;
    const vx = blow.x * speed + out.x * (2 + hash(seed + 1) * 7), vz = blow.z * speed + out.z * (2 + hash(seed + 1) * 7);
    const vy = 2 + lift * 3 + hash(seed + 2) * 8;
    const lands = (vy + Math.sqrt(vy * vy + 2 * FALL * Math.max(0, middle.y - rest))) / FALL;
    const flying = Math.min(t, lands), slid = t > lands ? (1 - Math.exp(-(t - lands) * 4)) / 4 : 0;
    mesh.position.set(middle.x + vx * (flying + slid * 0.55), Math.max(rest, middle.y + vy * flying - FALL * flying * flying / 2), middle.z + vz * (flying + slid * 0.55));
    spin.set(hash(seed + 3) - 0.5, hash(seed + 4) - 0.5, hash(seed + 5) - 0.5).normalize();
    mesh.quaternion.copy(turn.setFromAxisAngle(spin, (3 + hash(seed + 6) * 8) * (flying + slid * 0.4)));
  }
};

export const buildBrokenTurned = (m, shape, seed = 0) => {
  const group = new THREE.Group(), stump = [], loose = [], cracks = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({color: 0x2a211c});
  const {counts, stays, cuts} = shape;
  for (let k = 0; k < counts.length; k += 1) for (let j = 0; j < counts[k]; j += 1) {
    const one = cell(shape, k, j), mesh = new THREE.Mesh(one.geometry, [m.marble, m.broken]);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.copy(one.middle);
    group.add(mesh);
    // the gold that was on this chunk goes with it
    for (const [r, y] of shape.gold) if (y >= cuts[k] && y < cuts[k + 1]) {
      const [a0, a1] = one.span, rim = ring(m, r, y, a1 - a0, Math.PI / 2 - a1);
      rim.position.sub(one.middle);
      mesh.add(rim);
    }
    const piece = {mesh, middle: one.middle, seed: seed * 101 + k * 11 + j, rest: one.rest, lift: k - stays, out: new THREE.Vector3(Math.sin(one.angle), 0, Math.cos(one.angle))};
    (k < stays ? stump : loose).push(piece);
    if (k >= stays) for (const line of one.lines) {
      if (k === counts.length - 1 && line === one.lines[0]) continue;
      cracks.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 40, 0.08, 5), dark));
    }
  }
  group.add(cracks);
  // `age`: seconds since the chunks came loose (below 0: cracked and still standing); `blow`: the way of the blow, a unit
  // vector on the floor
  const set = (age, blow) => {
    cracks.visible = age <= 0;
    fling(loose, age, blow);
    // the stump stands whole, shoved a little along the blow as one
    const give = (1 - Math.exp(-Math.max(0, age) * 7)) * 0.35;
    for (const {mesh, middle} of stump) mesh.position.copy(middle).addScaledVector(blow, give);
  };
  set(-1, new THREE.Vector3(1, 0, 0));
  return {group, set};
};
export const buildBrokenPawn = (m) => buildBrokenTurned(m, PAWN);
export const PAWN_SHAPE = PAWN;
