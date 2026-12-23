// What the broken pieces become: a chandelier, a shoal of fish, a crown, a staircase, dancing shoes, butterflies. Each is a clean surface
// that the heart's own mirrors cover edge to edge, lying along it in rows, with a line of gold on its main edges. The same surfaces, baked
// once, make the riders of the carousel.
import * as THREE from "three";
import {ParametricGeometry} from "three/addons/geometries/ParametricGeometry.js";
import {MeshSurfaceSampler} from "three/addons/math/MeshSurfaceSampler.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildTileShape, TILE} from "./mirrorheart-heart.js";
import {clamp, mix} from "./song.js";

const TURN = Math.PI * 2;
const LINE = 0.085;                   // the thickness of a gold line
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const about = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(axis, angle);
const curve = (pointList) => new THREE.CatmullRomCurve3(pointList.map((p) => V(...p)));
// A value given at some places from 0 to 1, soft between them
const along = (keyList) => (s) => {
  const next = Math.max(1, keyList.findIndex((key) => key[0] >= s));
  const [a, va] = keyList[next - 1], [b, vb] = keyList[next] ?? keyList[next - 1];
  const share = clamp((s - a) / (b - a || 1));
  return mix(va, vb, share * share * (3 - 2 * share));
};

// Surfaces: each takes (u, v) from 0 to 1 and gives a point
const tube = (pointList, radius) => {
  const path = curve(pointList), frames = path.computeFrenetFrames(120, false);
  return (u, v, out) => {
    const step = Math.round(clamp(v) * 120), angle = u * TURN, far = typeof radius === "number" ? radius : radius(v);
    return out.copy(path.getPointAt(clamp(v))).addScaledVector(frames.normals[step], Math.cos(angle) * far).addScaledVector(frames.binormals[step], Math.sin(angle) * far);
  };
};
const lathe = (profile, at = [0, 0, 0]) => {
  const path = new THREE.CatmullRomCurve3(profile.map(([r, y]) => V(r, y)), false, "catmullrom", 0.2);
  return (u, v, out) => {
    const point = path.getPointAt(clamp(v)), angle = u * TURN;
    return out.set(at[0] + point.x * Math.cos(angle), at[1] + point.y, at[2] - point.x * Math.sin(angle));
  };
};
// Between two edges, both running from the same side
const sheet = (topList, bottomList, depth = 0) => {
  const top = curve(topList), bottom = curve(bottomList);
  return (u, v, out) => {
    const low = bottom.getPoint(clamp(u));
    out.copy(top.getPoint(clamp(u))).sub(low).multiplyScalar(v).add(low);
    out.z += depth * Math.sin(Math.PI * clamp(u)) * Math.sin(Math.PI * clamp(v));
    return out;
  };
};
const flat = (a, b, c, d) => (u, v, out) => out.set(mix(mix(a[0], b[0], u), mix(d[0], c[0], u), v), mix(mix(a[1], b[1], u), mix(d[1], c[1], u), v), mix(mix(a[2], b[2], u), mix(d[2], c[2], u), v));

// Mirrors on a surface: rows across it, cells along each row, each cell as large as `size` or nearly
function lay(surface, size) {
  const p = V(0, 0), q = V(0, 0);
  const lengthOf = (from, to, steps) => {
    let sum = 0;
    surface(...from, p);
    for (let step = 1; step <= steps; step += 1) {
      surface(mix(from[0], to[0], step / steps), mix(from[1], to[1], step / steps), q);
      sum += p.distanceTo(q);
      p.copy(q);
    }
    return sum;
  };
  const rows = Math.max(1, Math.round(Math.max(...[0.15, 0.5, 0.8].map((u) => lengthOf([u, 0], [u, 1], 14))) / size));
  const cellList = [];
  const matrix = new THREE.Matrix4(), a = V(0, 0), b = V(0, 0), normal = V(0, 0);
  for (let row = 0; row < rows; row += 1) {
    const v = (row + 0.5) / rows;
    const long = lengthOf([0, v], [1, v], 24);
    if (long < size * 0.35) continue;
    const cells = Math.max(1, Math.round(long / size));
    for (let cell = 0; cell < cells; cell += 1) {
      const u = (cell + 0.5) / cells;
      const place = surface(u, v, V(0, 0)).clone();
      a.copy(surface(u + 0.5 / cells, v, p)).sub(surface(u - 0.5 / cells, v, q));
      b.copy(surface(u, v + 0.5 / rows, p)).sub(surface(u, v - 0.5 / rows, q));
      const wide = a.length();
      a.normalize();
      b.addScaledVector(a, -a.dot(b));
      const high = b.length();
      if (wide < 0.03 || high < 0.03) continue;
      b.normalize();
      normal.crossVectors(a, b);
      cellList.push({place, turn: new THREE.Quaternion().setFromRotationMatrix(matrix.makeBasis(a, b, normal)), wide, high});
    }
  }
  return cellList;
}

// The plain things of a part: its body under the mirrors, its gold lines, and what is no mirror
const lineShape = (pointList, thick = LINE) => new THREE.TubeGeometry(curve(pointList), Math.max(8, pointList.length * 8), thick, 6, false);
const beadShape = (at, sx, sy = sx, sz = sx) => new THREE.SphereGeometry(1, 16, 12).scale(sx, sy, sz).translate(...at);
const baseShape = (surface) => new ParametricGeometry((u, v, out) => surface(u, v, out), 40, 26);
const GOLD = 0xe8ac48;

const still = (at = [0, 0, 0], turn = new THREE.Quaternion(), size = 1) => ({at: V(...at), turn, size});

function buildShoe() {
  const sole = along([[0, 1.35], [0.18, 1.22], [0.35, 0.78], [0.55, 0.18], [0.68, 0], [1, 0.1]]);
  const high = along([[0, 1.3], [0.15, 1.08], [0.36, 0.5], [0.55, 0.66], [0.68, 0.94], [0.86, 0.6], [1, 0.1]]);
  const wide = along([[0, 0.5], [0.2, 0.54], [0.45, 0.42], [0.68, 0.64], [0.86, 0.5], [1, 0.07]]);
  const x = (s) => -1.7 + 3.9 * s;
  const open = 0.55;                                            // the foot goes in from the heel to here
  const wall = (side) => (u, v, out) => { const s = clamp(u) * open; return out.set(x(s), sole(s) + v * high(s), side * wide(s) * (1 - 0.14 * v * v)); };
  const toe = (u, v, out) => { const s = mix(open, 1, clamp(u)), phi = (v - 0.5) * Math.PI; return out.set(x(s), sole(s) + high(s) * Math.cos(phi), wide(s) * Math.sin(phi)); };
  const back = (u, v, out) => { const phi = Math.PI / 2 + clamp(u) * Math.PI; return out.set(x(0) + 0.42 * Math.cos(phi), sole(0) + v * high(0), wide(0) * Math.sin(phi) * (1 - 0.14 * v * v)); };
  const heel = tube([[-1.72, 0.02, 0], [-1.7, 0.55, 0], [-1.6, 1.0, 0], [-1.45, 1.36, 0]], along([[0, 0.14], [0.55, 0.16], [1, 0.42]]));
  const stepList = Array.from({length: 13}, (_, number) => number / 12);
  const rim = (side) => stepList.map((u) => [x(u * open), sole(u * open) + high(u * open) + 0.02, side * wide(u * open) * 0.87]);
  const edge = (side) => stepList.map((s) => [x(s), sole(s) - 0.02, side * wide(s)]);
  const lineList = [lineShape(rim(1)), lineShape(rim(-1)), lineShape(edge(1), 0.11), lineShape(edge(-1), 0.11),
    lineShape(stepList.map((v) => { const phi = (v - 0.5) * Math.PI; return [x(open), sole(open) + high(open) * Math.cos(phi), wide(open) * Math.sin(phi) * 0.9]; })),
    lineShape(stepList.map((u) => { const phi = Math.PI / 2 + u * Math.PI; return [x(0) + 0.4 * Math.cos(phi), sole(0) + high(0), wide(0) * Math.sin(phi) * 0.86]; })),
    new THREE.CylinderGeometry(0.19, 0.19, 0.12, 14).translate(-1.72, 0.03, 0)];
  const under = new ParametricGeometry((u, v, out) => out.set(x(u), sole(u) - 0.05, (v - 0.5) * 2 * wide(u)), 30, 4);
  return {patches: [wall(1), wall(-1), toe, back, heel], lines: lineList, plain: [{geometry: under, colour: 0x3a1020}]};
}

// `isTall`: a tall picture has no room for the pair side by side, so one stands over the other, each larger
function buildShoes(isTall) {
  const shoe = buildShoe();
  return [-1, 1].map((side) => ({...shoe, tint: 0xc01848, move: (t, beat) => {
    // Step and heel: each shoe lifts on its own beat while the other stands, both seen from the side
    const phase = t * 1.958 + (side > 0 ? 0 : 1);
    const lift = Math.max(0, Math.sin(phase * Math.PI));
    const turn = about(X, 0.2).multiply(about(Y, 0.22 + Math.sin(t * 0.98) * 0.12 * side)).multiply(about(Z, -lift * 0.3));
    if (isTall) return still([side * 1.5 - 0.3, (side > 0 ? -4.8 : 1.4) + lift * 1.2, side * 0.3], turn, 2.3);
    return still([side * 3.8 - 0.4, -3 + lift * 1.6 + (side > 0 ? 0 : 1.6), side * 0.3], turn, 1.75);
  }}));
}

function buildChandelier() {
  const patches = [lathe([[0.05, -3.5], [0.5, -3.05], [0.22, -2.55], [1.3, -1.7], [1.05, -0.8], [0.34, -0.05], [0.75, 0.8], [0.3, 1.5], [0.24, 2.5], [0.65, 2.95], [0.12, 3.4]])];
  const lineList = [], plain = [];
  const armCount = 6;
  const endList = [];
  for (let arm = 0; arm < armCount; arm += 1) {
    const turn = (arm / armCount) * TURN + 0.26;
    const reach = (far, height) => [Math.cos(turn) * far, height, Math.sin(turn) * far];
    patches.push(tube([reach(0.7, -1.2), reach(2.3, -2.55), reach(4.0, -2.35), reach(5.1, -0.95)], 0.27));
    patches.push(lathe([[0.18, 0], [0.72, 0.22], [0.86, 0.55]], reach(5.1, -0.95)));
    lineList.push(lineShape([reach(0.8, -0.95), reach(2.3, -2.25), reach(4.0, -2.05), reach(5.0, -0.75)]), new THREE.TorusGeometry(0.87, 0.08, 6, 28).rotateX(Math.PI / 2).translate(...reach(5.1, -0.4)));
    // A candle with its flame
    plain.push({geometry: new THREE.CylinderGeometry(0.2, 0.2, 1.3, 12).translate(...reach(5.1, 0.2)), colour: 0xfff0d0});
    plain.push({geometry: new THREE.ConeGeometry(0.22, 0.7, 12).translate(...reach(5.1, 1.3)), glow: 0xffa030});
    plain.push({geometry: beadShape(reach(5.1, 1.0), 0.23), glow: 0xffc860});
    for (let drop = 0; drop < 2; drop += 1) plain.push({geometry: new THREE.OctahedronGeometry(0.3).scale(1, 1.8, 1).translate(...reach(5.1 - drop * 2.6, -2.05 - drop * 1.25)), colour: 0xa8e0ff});
    endList.push(reach(5.1, -0.95));
  }
  // Swags of beads from cup to cup
  endList.forEach((from, number) => {
    const to = endList[(number + 1) % armCount];
    for (let bead = 1; bead < 9; bead += 1) {
      const share = bead / 9;
      plain.push({geometry: beadShape([mix(from[0], to[0], share), mix(from[1], to[1], share) - Math.sin(share * Math.PI) * 1.3, mix(from[2], to[2], share)], 0.15), colour: 0xd0f0ff});
    }
  });
  plain.push({geometry: new THREE.OctahedronGeometry(0.55).scale(1, 1.5, 1).translate(0, -4.2, 0), colour: 0xa8e0ff});
  lineList.push(lineShape([[0, 3.3, 0], [0, 4.5, 0], [0, 5.6, 0]], 0.13));
  return [{patches, lines: lineList, plain, tint: 0xb06a10, move: (t, beat) => still([0, 0.4 - beat * 0.12, 0], about(Y, t * 0.2), 1.05)}];
}

function buildFish() {
  const radius = along([[0, 0.16], [0.14, 0.3], [0.45, 0.86], [0.7, 0.8], [0.9, 0.48], [1, 0.06]]);
  const x = (s) => -1.55 + 3.2 * s;
  const body = (u, v, out) => { const angle = v * TURN, far = radius(clamp(u)); return out.set(x(clamp(u)), Math.sin(angle) * far, Math.cos(angle) * far * 0.46); };
  const fin = (top, bottom) => [sheet(top, bottom), [...top, ...[...bottom].reverse()]];
  const finList = [fin([[-1.45, 0.14, 0], [-2.0, 0.7, 0], [-2.7, 1.12, 0]], [[-1.45, 0, 0], [-2.05, 0.06, 0], [-2.7, 1.12, 0]]),
                   fin([[-1.45, 0, 0], [-2.05, -0.06, 0], [-2.7, -1.12, 0]], [[-1.45, -0.14, 0], [-2.0, -0.7, 0], [-2.7, -1.12, 0]]),
                   fin([[-0.85, 1.42, 0], [-0.1, 1.5, 0], [0.55, 0.82, 0]], [[-0.55, 0.62, 0], [-0.05, 0.84, 0], [0.55, 0.82, 0]]),
                   fin([[-0.35, -0.72, 0], [0.05, -0.83, 0], [0.55, -0.74, 0]], [[-0.7, -1.3, 0], [-0.15, -1.25, 0], [0.55, -0.74, 0]])];
  const lineList = finList.map(([, outline]) => lineShape(outline));
  const plain = [];
  // The arc of the gill, the mouth, and on each side an eye in a ring of gold
  for (const side of [-1, 1]) {
    lineList.push(lineShape(Array.from({length: 9}, (_, number) => {
      const angle = (number / 8 - 0.5) * 2.3;
      const s = 0.7 - Math.cos(angle) * 0.07;
      return [x(s), Math.sin(angle) * radius(s), side * Math.cos(angle) * radius(s) * 0.5];
    })));
    lineList.push(lineShape([[1.66, -0.02, side * 0.02], [1.45, -0.17, side * 0.19], [1.22, -0.24, side * 0.27]], 0.055));
    lineList.push(new THREE.TorusGeometry(0.25, 0.065, 8, 24).translate(1.08, 0.2, side * 0.36));
    plain.push({geometry: beadShape([1.08, 0.2, side * 0.32], 0.23, 0.23, 0.1), colour: 0xffffff});
    plain.push({geometry: beadShape([1.12, 0.2, side * 0.41], 0.12, 0.12, 0.07), colour: 0x08060c});
  }
  const shape = {patches: [body, ...finList.map(([surface]) => surface)], lines: lineList, plain};
  const slotList = [[-4.3, 2.9, 0], [3.9, 3.4, -1], [0.3, 0.1, 1.4], [-3.9, -2.8, 0.4], [4.3, -2.4, -0.4]];
  return slotList.map(([sx, sy, sz], number) => ({...shape, tint: [0xe06a10, 0x109890, 0xc81858, 0x7030c0, 0xc89010][number], move: (t, beat) => {
    const drift = Math.sin(t * 0.55 + number * 1.3);
    const turn = about(Y, Math.sin(t * 2.6 + number) * 0.24).multiply(about(Z, Math.cos(t * 1.3 + number) * 0.1));
    return still([sx + drift * 0.9, sy + Math.sin(t * 1.1 + number) * 0.35, sz], turn, (number === 2 ? 1.45 : 1.15) + beat * 0.06);
  }}));
}

function buildStairs() {
  // A broad flight that climbs from left to right: every step its own riser, tread and side, a nosing of gold, and a rail on posts
  const COUNT = 8, GOING = 1.35, RISE = 0.85, DEEP = 1.5, LEFT = -GOING * COUNT / 2, LOW = -3.6;
  const patches = [], lineList = [];
  for (let step = 0; step < COUNT; step += 1) {
    const from = LEFT + step * GOING, to = from + GOING, top = LOW + (step + 1) * RISE;
    patches.push(flat([from, top - RISE, -DEEP], [from, top - RISE, DEEP], [from, top, DEEP], [from, top, -DEEP]));
    patches.push(flat([from, top, DEEP], [to, top, DEEP], [to, top, -DEEP], [from, top, -DEEP]));
    patches.push(flat([from, LOW, DEEP], [to, LOW, DEEP], [to, top, DEEP], [from, top, DEEP]));      // solid down to the ground: a stair, no bridge
    lineList.push(lineShape([[from, top, -DEEP], [from, top, 0], [from, top, DEEP]], 0.13), lineShape([[from, top, DEEP + 0.03], [(from + to) / 2, top, DEEP + 0.03], [to, top, DEEP + 0.03]]));
    // The step's outline on the near side: up the riser, along the tread
    lineList.push(lineShape([[from, top - RISE, DEEP + 0.05], [from, top - RISE / 2, DEEP + 0.05], [from, top, DEEP + 0.05]], 0.15), lineShape([[from, top, DEEP + 0.05], [from + GOING / 2, top, DEEP + 0.05], [to, top, DEEP + 0.05]], 0.15));
    lineList.push(new THREE.CylinderGeometry(0.09, 0.09, 1.9, 8).translate((from + to) / 2, top + 0.95, 0.15 - DEEP));
  }
  // One rail, on the far side, so nothing stands before the steps
  const rail = Array.from({length: COUNT}, (_, step) => [LEFT + (step + 0.5) * GOING, LOW + (step + 1) * RISE + 1.95, 0.15 - DEEP]);
  lineList.push(lineShape(rail, 0.17), beadShape(rail[0], 0.33), beadShape(rail[COUNT - 1], 0.33));
  lineList.push(lineShape([[LEFT, LOW, DEEP + 0.03], [0, LOW, DEEP + 0.03], [-LEFT, LOW, DEEP + 0.03]], 0.13));
  lineList.push(lineShape([[-LEFT, LOW, DEEP + 0.03], [-LEFT, LOW + COUNT * RISE / 2, DEEP + 0.03], [-LEFT, LOW + COUNT * RISE, DEEP + 0.03]], 0.13));
  return [{patches, lines: lineList, plain: [], tint: 0x981838, move: (t, beat) => still([0, beat * 0.25, 0], about(X, 0.06).multiply(about(Y, -0.5 + Math.sin(t * 0.4) * 0.12)), 1.02)}];
}

function buildCrown() {
  const flatten = (geometry) => { const plain = geometry.index ? geometry.toNonIndexed() : geometry; plain.deleteAttribute("uv"); return plain; };
  const joined = (list) => mergeGeometries(list.map(flatten));
  const list = [new THREE.CylinderGeometry(4.6, 4.3, 1.5, 64, 1, true), new THREE.TorusGeometry(4.3, 0.28, 8, 64).rotateX(Math.PI / 2).translate(0, -0.75, 0),
                new THREE.TorusGeometry(4.6, 0.22, 8, 64).rotateX(Math.PI / 2).translate(0, 0.75, 0)];
  const topList = [];
  for (let point = 0; point < 7; point += 1) {
    const turn = (point / 7) * TURN;
    list.push(new THREE.ConeGeometry(1.15, 3.6, 4).scale(1, 1, 0.35).rotateY(-turn + Math.PI / 2).translate(Math.cos(turn) * 4.5, 2.45, Math.sin(turn) * 4.5));
    topList.push(beadShape([Math.cos(turn) * 4.5, 4.75, Math.sin(turn) * 4.5], 0.55));
  }
  const posed = (high) => (t, beat) => still([0, -0.6 + beat * high, 0], about(Y, t * 0.55).multiply(about(Z, 0.07)));
  return [{scatter: joined(list), share: 0.84, size: 1.75, tint: 0xb87818, move: posed(0.35)},
          {scatter: joined(topList), share: 0.16, size: 1.75, tint: 0xc82050, move: posed(0.9)}];
}

function buildButterflies() {
  const mirrored = (list, side) => list.map(([x, y]) => [x * side, y, 0]);
  const foreTop = [[0.12, 0.35], [0.9, 1.8], [2.15, 2.45], [3.0, 2.0]], foreLow = [[0.12, 0.02], [1.35, 0.08], [2.45, 0.68], [3.0, 2.0]];
  const hindTop = [[0.12, -0.02], [1.3, -0.04], [2.15, -0.55], [1.95, -1.3]], hindLow = [[0.12, -0.42], [0.35, -1.45], [1.15, -2.1], [1.95, -1.3]];
  const wing = (side) => {
    const lineList = [foreTop, foreLow, hindTop, hindLow].map((list) => lineShape(mirrored(list, side), 0.1));
    for (const [x, y] of [[2.55, 1.95], [2.2, 1.2], [1.3, 1.45], [1.75, -0.9], [1.0, -1.55]]) lineList.push(lineShape([[side * 0.15, y > 0 ? 0.15 : -0.2, 0], [side * x * 0.55, y * 0.62, 0], [side * x, y, 0]], 0.055));
    const plain = [];
    for (const [x, y, far, colour] of [[2.3, 1.75, 0.3, 0xffffff], [1.3, -1.25, 0.34, 0xffe060]]) {
      plain.push({geometry: beadShape([side * x, y, 0], far, far, 0.11), colour});
      plain.push({geometry: beadShape([side * x, y, 0], far * 0.5, far * 0.5, 0.16), colour: 0x180828});
    }
    return {patches: [sheet(mirrored(foreTop, side), mirrored(foreLow, side)), sheet(mirrored(hindTop, side), mirrored(hindLow, side))], lines: lineList, plain};
  };
  const middle = {patches: [], lines: [-1, 1].flatMap((side) => [lineShape([[side * 0.1, 0.95, 0], [side * 0.6, 1.9, 0], [side * 1.15, 2.3, 0]], 0.06), beadShape([side * 1.15, 2.3, 0], 0.16)]),
                  plain: [{geometry: beadShape([0, -0.55, 0], 0.22, 1.15, 0.22), colour: 0x281030}, {geometry: beadShape([0, 0.45, 0], 0.27, 0.45, 0.27), colour: 0x3c1848},
                          {geometry: beadShape([0, 0.98, 0], 0.27), colour: 0x281030}]};
  const sides = [wing(1), wing(-1)];
  const slotList = [[0, 0.2, 1.2], [-6.0, 2.7, -0.6], [5.9, 2.5, -1], [-5.1, -3.1, 0.4], [5.3, -2.8, 0]];
  return slotList.flatMap(([sx, sy, sz], number) => {
    const tint = [0xe06a10, 0x1078c8, 0xc81878, 0x6828c8, 0x109878][number];
    const size = number === 0 ? 1.3 : 0.9;
    const pose = (t, beat, fold) => {
      const at = [sx + Math.sin(t * 0.7 + number * 2) * 0.6, sy + Math.sin(t * 2.3 + number) * 0.45, sz];
      const flap = fold * (0.15 + 0.6 * Math.max(0, Math.sin(t * 6.5 + number * 1.7)));
      const turn = about(Z, (number % 3 - 1) * 0.22 + Math.sin(t * 0.9 + number) * 0.1).multiply(about(Y, flap));
      return still(at, turn, size + beat * 0.05);
    };
    return [{...sides[0], tint, move: (t, beat) => pose(t, beat, -1)}, {...sides[1], tint, move: (t, beat) => pose(t, beat, 1)}, {...middle, tint, move: (t, beat) => pose(t, beat, 0)}];
  });
}

const facing = (normal) => new THREE.Quaternion().setFromUnitVectors(Z, normal);

// Spots on a surface by chance: the crown's mirrors sit so
function scatter(geometry, count, size, random) {
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).setRandomGenerator(random).build();
  return Array.from({length: count}, () => {
    const place = V(0, 0), normal = V(0, 0);
    sampler.sample(place, normal);
    return {place, turn: facing(normal.normalize()), wide: TILE * size, high: TILE * size, thick: size};
  });
}

// A shape already covered with mirror tiles, as one geometry, for things that are seen many times
export function bakeTiles(geometry, count, size, random) {
  const tile = buildTileShape(size, size * 0.25);
  const matrix = new THREE.Matrix4(), one = V(1, 1, 1);
  return mergeGeometries(scatter(geometry, count, 1, random).map(({place, turn}) => tile.clone().applyMatrix4(matrix.compose(place, turn, one))));
}

// The mirrors of all parts, no more than `most`, as small as that allows
function cover(partList, most, random) {
  if (partList[0].scatter) {
    return partList.map((part, number) => scatter(part.scatter, number === partList.length - 1 ? most - Math.round(most * partList[0].share) : Math.round(most * part.share), part.size, random));
  }
  const at = (size) => {
    const done = new Map();
    return partList.map((part) => {
      // Parts that share their surfaces share their mirrors; the size is counted in the world, so a small copy has smaller cells
      const scale = part.move(0, 0).size;
      const key = part.patches;
      if (!done.has(key)) done.set(key, part.patches.flatMap((surface) => lay(surface, size / scale)));
      return done.get(key);
    });
  };
  let low = 0.08, high = 2;
  for (let step = 0; step < 11; step += 1) {
    const half = (low + high) / 2;
    if (at(half).reduce((sum, list) => sum + list.length, 0) > most) low = half; else high = half;
  }
  return at(high).map((list) => list.map((cell) => ({...cell, thick: 0.9})));
}

const gilt = () => new THREE.MeshStandardMaterial({color: GOLD, metalness: 1, roughness: 0.28, emissive: 0x6a3800, transparent: true});
const coat = (colour) => new THREE.MeshStandardMaterial({color: colour, metalness: 0.55, roughness: 0.34, emissive: colour, emissiveIntensity: 0.28, transparent: true, side: THREE.DoubleSide});
const shine = (colour) => new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(1.5), transparent: true});

// `tileList`: the heart's mirrors. Each gets a spot of the shape, or none when the shape needs fewer
function buildForm(partList, tileList, random) {
  const cellLists = cover(partList, tileList.length, random);
  const spotList = cellLists.flatMap((list, part) => [...list].sort((one, two) => one.place.x - two.place.x || one.place.y - two.place.y).map((cell) => ({...cell, part})));
  // Mirrors that lie side by side on the heart fly to spots side by side: both are taken in order
  const order = tileList.map((tile, number) => number).sort((one, two) => {
    const a = tileList[one].home, b = tileList[two].home;
    return Math.round(a.x / 1.5) - Math.round(b.x / 1.5) || a.y - b.y;
  });
  const spotOf = new Array(tileList.length).fill(null);
  order.forEach((tile, rank) => {
    const spot = Math.floor((rank * spotList.length) / tileList.length);
    spotOf[tile] = {...spotList[spot], rank: spot, isSpare: rank > 0 && spot === Math.floor(((rank - 1) * spotList.length) / tileList.length)};
  });
  const body = new THREE.Group();
  const materialList = [];
  const paint = (material) => { materialList.push(material); return material; };
  const goldMaterial = paint(gilt());
  const groupList = partList.map((part) => {
    const group = new THREE.Group();
    const baseMaterial = paint(coat(part.tint));
    for (const surface of part.patches ?? []) group.add(new THREE.Mesh(baseShape(surface), baseMaterial));
    if (part.scatter) group.add(new THREE.Mesh(part.scatter, baseMaterial));
    for (const line of part.lines ?? []) group.add(new THREE.Mesh(line, goldMaterial));
    for (const item of part.plain ?? []) group.add(new THREE.Mesh(item.geometry, paint(item.glow ? shine(item.glow) : coat(item.colour))));
    body.add(group);
    return group;
  });
  const moveList = new Array(partList.length);
  const yawTurn = new THREE.Quaternion();
  // The mirrors fly in streams, so many, each along one way of its own
  const STREAMS = 7;
  const streamOf = (spot) => Math.min(STREAMS - 1, Math.floor((spot.rank / spotList.length) * STREAMS));
  // A stream lands on one part of the shape at a time, so its end is taken on the part most of its mirrors go to
  const endList = Array.from({length: STREAMS}, (_, id) => {
    const mine = tileList.map((tile, number) => number).filter((number) => streamOf(spotOf[number]) === id);
    const perPart = partList.map((part, index) => mine.filter((number) => spotOf[number].part === index));
    const most = perPart.reduce((best, list, index) => (list.length > perPart[best].length ? index : best), 0);
    const mean = (list, pick) => list.reduce((sum, number) => sum.add(pick(number)), V(0, 0, 0)).multiplyScalar(1 / Math.max(1, list.length));
    return {part: most, from: mean(mine, (number) => tileList[number].home), to: mean(perPart[most], (number) => spotOf[number].place)};
  });
  return {body, streams: STREAMS,
    // `yaw`: the angle round the chain the shape shows its good side to
    begin(t, beat, isThere = 1, yaw = 0) {
      yawTurn.setFromAxisAngle(Y, yaw);
      partList.forEach((part, number) => {
        const move = part.move(t, beat);
        move.at.applyQuaternion(yawTurn);
        move.turn.premultiply(yawTurn);
        moveList[number] = move;
        groupList[number].position.copy(move.at);
        groupList[number].quaternion.copy(move.turn);
        groupList[number].scale.setScalar(move.size);
      });
      for (const material of materialList) material.opacity = isThere;
      body.visible = isThere > 0.01;
    },
    // Which stream the mirror `number` flies in, and how late in it: they land in the order of their spots
    stream(number) {
      const spot = spotOf[number];
      const place = (spot.rank / spotList.length) * STREAMS;
      return {id: streamOf(spot), rank: place % 1};
    },
    // The middle of a stream where it leaves the heart (in the heart's own places) and where it lands
    ends(id, from, to) {
      const end = endList[id];
      const move = moveList[end.part];
      from.copy(end.from);
      to.copy(end.to).multiplyScalar(move.size).applyQuaternion(move.turn).add(move.at);
    },
    // Where on its way through the air a stream bends
    bend(id, out) {
      const angle = (id / STREAMS) * TURN + 0.4;
      return out.set(Math.sin(angle) * 9.5, Math.cos(angle * 2) * 3.2 + 1.5, Math.cos(angle) * 5).applyQuaternion(yawTurn);
    },
    read(number, t, place, turn, size) {
      const spot = spotOf[number];
      const move = moveList[spot.part];
      place.copy(spot.place).multiplyScalar(move.size).applyQuaternion(move.turn).add(move.at);
      turn.copy(spot.turn).premultiply(move.turn);
      if (spot.isSpare) size.set(0, 0, 0);
      else size.set((spot.wide * move.size * 0.94) / TILE, (spot.high * move.size * 0.92) / TILE, spot.thick);
    }};
}

export const FORM_NAMES = ["chandelier", "fish", "crown", "stairs", "shoes", "butterflies"];

export function buildForms(tileList, random, isTall = false) {
  const partDict = {chandelier: buildChandelier(), fish: buildFish(), crown: buildCrown(), stairs: buildStairs(), shoes: buildShoes(isTall), butterflies: buildButterflies()};
  return Object.fromEntries(Object.entries(partDict).map(([name, partList]) => [name, buildForm(partList, tileList, random)]));
}

// One rider of the carousel as ready geometries: its mirrors, its body, its gold, and its dark parts. `size`: the side of a mirror
function bakeRider(shape, size) {
  const tile = buildTileShape(1, 0.14);
  const matrix = new THREE.Matrix4();
  const bare = (geometry) => { const plain = geometry.index ? geometry.toNonIndexed() : geometry.clone(); plain.deleteAttribute("uv"); return plain; };
  const tiles = mergeGeometries(shape.patches.flatMap((surface) => lay(surface, size)).map(({place, turn, wide, high}) => tile.clone().applyMatrix4(matrix.compose(place, turn, V(wide * 0.93, high * 0.91, size * 0.8)))));
  const base = mergeGeometries(shape.patches.map((surface) => bare(baseShape(surface))));
  const gold = mergeGeometries(shape.lines.map(bare));
  const dark = shape.plain.length ? mergeGeometries(shape.plain.map((item) => bare(item.geometry))) : null;
  return {tiles, base, gold, dark};
}

export function buildRiders() {
  // The swan: a full body with a raised tail, a long S of a neck, a head with a bill, a wing on each side
  const body = tube([[-1.9, 0.75, 0], [-1.25, 0.2, 0], [0, -0.05, 0], [0.85, 0.05, 0], [1.35, 0.35, 0]], along([[0, 0.05], [0.25, 0.55], [0.55, 0.85], [0.8, 0.7], [1, 0.24]]));
  const neck = tube([[1.2, 0.2, 0], [1.75, 0.8, 0], [1.6, 1.55, 0], [1.15, 2.1, 0], [1.3, 2.65, 0], [1.75, 2.65, 0]], 0.22);
  const head = (u, v, out) => { const a = u * TURN, b = (v - 0.5) * Math.PI; return out.set(1.9 + Math.cos(b) * Math.cos(a) * 0.42, 2.58 + Math.sin(b) * 0.3, Math.cos(b) * Math.sin(a) * 0.3); };
  const wingTop = (side) => [[0.6, 0.4, side * 0.86], [-0.3, 1.0, side * 0.98], [-1.8, 1.3, side * 0.7]], wingLow = (side) => [[0.6, -0.05, side * 0.9], [-0.55, -0.1, side * 1.02], [-1.8, 1.3, side * 0.7]];
  const swan = {patches: [body, neck, head, sheet(wingTop(1), wingLow(1)), sheet(wingTop(-1), wingLow(-1))],
    lines: [-1, 1].flatMap((side) => [lineShape(wingTop(side), 0.09), lineShape(wingLow(side), 0.09), lineShape([[0.2, 0.2, side * 0.98], [-0.6, 0.45, side * 1.08], [-1.5, 1.05, side * 0.82]], 0.06)]),
    plain: [{geometry: new THREE.ConeGeometry(0.17, 0.75, 10).rotateZ(-Math.PI / 2 - 0.4).translate(2.5, 2.4, 0)}, ...[-1, 1].map((side) => ({geometry: beadShape([2.02, 2.68, side * 0.27], 0.08)}))]};
  // The moon: a crescent thick in the middle and pointed at both horns
  const arc = (v) => mix(0.62, TURN - 0.62, v);
  const thick = (v) => 0.03 + 0.66 * Math.sin(Math.PI * clamp(v)) ** 0.8;
  const moon = {patches: [(u, v, out) => { const a = arc(v), b = u * TURN, far = 1.45 + Math.cos(b) * thick(v); return out.set(Math.cos(a) * far, Math.sin(a) * far, Math.sin(b) * thick(v) * 0.55); }],
    lines: [-1, 1].map((side) => lineShape(Array.from({length: 25}, (_, number) => { const v = number / 24, far = 1.45 + side * thick(v); return [Math.cos(arc(v)) * far, Math.sin(arc(v)) * far, 0]; }), 0.09)),
    plain: []};
  return {swan: bakeRider(swan, 0.24), moon: bakeRider(moon, 0.26), shoe: bakeRider(buildShoe(), 0.22)};
}
