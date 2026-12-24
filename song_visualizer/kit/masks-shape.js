// The body of a mask: a carved shell with real thickness, two true eye holes, an inside with the marks of the gouge,
// a leather band behind, and horns or a beak on some. All forms are our own.
//
// A mask's own frame: y from about -1 (chin) to 1 (brow), x to the side, the face looks along +z.
import * as THREE from "three";

export const THICK = 0.075;
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const at = (a, b) => hash(a * 57.3 + b * 131.9);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
};
const bell = (value, wide) => Math.exp(-((value / wide) ** 2));
const step01 = (low, high, value) => { const s = Math.min(1, Math.max(0, (value - low) / (high - low))); return s * s * (3 - 2 * s); };

const oval = (x, y, a, b, chin = 0) => {
  const wide = a * (1 - chin * Math.max(0, -y / b) ** 1.6);
  return (Math.hypot(x / wide, y / b) - 1) * Math.min(wide, b);
};
// the rounded dome of a face, `deep` high in the middle
const dome = (x, y, a, b, deep) => deep * Math.pow(Math.max(0.001, 1 - (x / a) ** 2 * 0.86 - (y / b) ** 2 * 0.8), 0.62);
// what a face has: brow, hollow round each eye, nose ridge, lips and chin
const features = (x, y, eye, more = 1) => {
  const brow = bell(y - (eye.y + 0.17 - x * x * 0.35), 0.075) * bell(Math.abs(x) - eye.x, 0.24) * 0.11;
  const socket = bell((Math.abs(x) - eye.x), 0.17) * bell(y - eye.y, 0.13) * -0.085;
  const along = step01(-0.3, -0.16, y) * (1 - step01(0.14, 0.42, y));
  const nose = bell(x, 0.075 + Math.max(0, 0.1 - y) * 0.09) * along * (0.11 + Math.max(0, 0.12 - y) * 0.3);
  const lips = bell(y + 0.48, 0.04) * bell(x, 0.19) * 0.06 + bell(y + 0.58, 0.04) * bell(x, 0.16) * 0.045 - bell(y + 0.53, 0.016) * bell(x, 0.2) * 0.04;
  const chin = bell(y + 0.8, 0.1) * bell(x, 0.17) * 0.05;
  const cheek = bell(Math.abs(x) - 0.33, 0.17) * bell(y + 0.14, 0.19) * 0.05;
  return (brow + socket + nose + lips + chin + cheek) * more;
};

// every form: its half sizes, its eyes, its outline (negative inside) and the height of its face
export const FORMS = {
  oval: {a: 0.69, b: 1, eye: {x: 0.27, y: 0.18, rx: 0.15, ry: 0.075, tilt: 0.1},
    outline(x, y) { return oval(x, y, this.a, this.b, 0.22); },
    high(x, y) { return dome(x, y, this.a, this.b, 0.4) + features(x, y, this.eye); }},
  long: {a: 0.5, b: 1.18, eye: {x: 0.2, y: 0.26, rx: 0.12, ry: 0.05, tilt: -0.14},
    outline(x, y) { return oval(x, y, this.a, this.b, 0.3); },
    high(x, y) {
      return dome(x, y, this.a, this.b, 0.34) + features(x, y * 0.9, {x: 0.2, y: 0.234}, 0.8) + bell(x, 0.04) * step01(-0.2, 0.1, y) * (1 - step01(0.7, 1.05, y)) * 0.07;
    }},
  moon: {a: 0.93, b: 0.93, eye: {x: 0.31, y: 0.16, rx: 0.115, ry: 0.105, tilt: 0},
    outline(x, y) { return Math.hypot(x, y) - 0.93; },
    high(x, y) {
      // a crescent ridge on one side, and a calm small face inside it
      const ring = Math.hypot(x - 0.16, y) - 0.66;
      return dome(x, y, 0.95, 0.95, 0.3) + features(x, y, this.eye, 0.55) + bell(ring, 0.05) * step01(0.05, -0.3, x) * 0.11;
    }},
  beak: {a: 0.68, b: 0.95, eye: {x: 0.3, y: 0.22, rx: 0.125, ry: 0.09, tilt: 0.24},
    outline(x, y) { return oval(x, y, this.a, this.b, 0.36); },
    high(x, y) {
      const run = step01(0.3, -0.52, y) * step01(-0.72, -0.54, y);
      return dome(x, y, this.a, this.b, 0.34) + features(x, y, this.eye, 0.5) + bell(x, 0.05 + 0.13 * run) * run * run * 0.62;
    }},
  horns: {a: 0.66, b: 0.92, horns: true, eye: {x: 0.27, y: 0.12, rx: 0.15, ry: 0.06, tilt: 0.34},
    outline(x, y) { return oval(x, y, this.a, this.b, 0.42); },
    high(x, y) { return dome(x, y, this.a, this.b, 0.36) + features(x, y, this.eye) + bell(x, 0.035) * step01(0.2, 0.5, y) * 0.06; }},
  planes: {a: 0.7, b: 1.05, flat: true, eye: {x: 0.27, y: 0.17, rx: 0.15, ry: 0.055, tilt: 0.2},
    outline(x, y) {
      const ax = Math.abs(x);
      return Math.max(ax - 0.7, y - 0.98 - (0.7 - ax) * 0.12, -y - 1.05 + ax * 0.9, (ax * 0.62 + y * 0.6 - 0.93) / 0.86);
    },
    high(x, y) {
      const ax = Math.abs(x);
      const face = Math.min(0.46 - ax * 0.34, 0.5 - ax * 0.2 - Math.abs(y - 0.1) * 0.22, 0.58 - ax * 0.62 - y * 0.12);
      return Math.max(0.02, face) + Math.max(0, 0.12 - ax * 0.9) * step01(-0.34, -0.2, y) * (1 - step01(0.3, 0.42, y)) * 1.4;
    }},
  five: {a: 0.66, b: 1.02, eye: {x: 0.26, y: 0.14, rx: 0.14, ry: 0.038, tilt: 0},
    outline(x, y) { return oval(x, y, this.a, this.b, 0.1); },
    high(x, y) {
      // a face in five lines: two brows, the nose, the mouth, the chin
      const brow = bell(y - (0.34 - (Math.abs(x) - 0.27) ** 2 * 1.4), 0.028) * step01(0.04, 0.1, Math.abs(x)) * (1 - step01(0.44, 0.52, Math.abs(x)));
      const nose = bell(x, 0.028) * step01(-0.3, -0.22, y) * (1 - step01(0.26, 0.36, y));
      const mouth = bell(y + 0.5, 0.026) * (1 - step01(0.17, 0.25, Math.abs(x)));
      const chin = bell(y + 0.73 - x * x * 1.6, 0.026) * (1 - step01(0.14, 0.22, Math.abs(x)));
      return dome(x, y, this.a, this.b, 0.33) + (brow + nose * 1.3 + mouth + chin) * 0.075;
    }},
};
export const FORM_NAMES = Object.keys(FORMS);

const eyeDistance = (eye, x, y, side) => {
  const dx = x - side * eye.x, dy = y - eye.y, angle = side * eye.tilt;
  const u = dx * Math.cos(angle) + dy * Math.sin(angle), v = -dx * Math.sin(angle) + dy * Math.cos(angle);
  return (Math.hypot(u / eye.rx, v / eye.ry) - 1) * Math.min(eye.rx, eye.ry);
};
export const distanceOf = (form, x, y) => Math.max(form.outline(x, y), -eyeDistance(form.eye, x, y, -1), -eyeDistance(form.eye, x, y, 1));

// the grid lines of one direction: even steps, and where a step is too coarse for an eye hole, five lines of the hole's own
function gridLines(half, step, eyes, radius) {
  const count = Math.ceil((half * 2) / step);
  const even = Array.from({length: count + 1}, (_, n) => -half + (n / count) * half * 2);
  if (step < radius * 0.7) return even;
  const own = eyes.flatMap((eye) => [-1.3, -0.65, 0, 0.65, 1.3].map((share) => eye + share * radius));
  const kept = even.filter((line, n) => n === 0 || n === count || own.every((other) => Math.abs(line - other) > step * 0.35));
  return [...kept, ...own].sort((one, two) => one - two);
}

// the flat triangles of a mask's face, cut cleanly at the outline and round the eyes
export function triangulate(form, step) {
  let xs = gridLines(form.a + 0.08, step, [-form.eye.x, form.eye.x], form.eye.rx);
  // a middle fineness gives the nose its own three lines, or it is lost between two of the grid
  if (step > 0.1 && step < 0.2) xs = [...xs.filter((line) => Math.abs(line) > 0.12), -0.09, 0, 0.09].sort((one, two) => one - two);
  const ys = gridLines(form.b + 0.08, step, [form.eye.y], form.eye.ry);
  const cols = xs.length - 1, rows = ys.length - 1;
  const spot = (i, j) => [xs[i], ys[j], distanceOf(form, xs[i], ys[j])];
  const list = [];
  const clip = (corners) => {
    const out = [];
    corners.forEach((one, k) => {
      const two = corners[(k + 1) % corners.length];
      if (one[2] <= 0) out.push(one);
      if ((one[2] <= 0) !== (two[2] <= 0)) {
        // the crossing is worked out from the same end for both neighbours, so their edges meet exactly
        const [from, to] = one[0] < two[0] || (one[0] === two[0] && one[1] < two[1]) ? [one, two] : [two, one];
        const share = from[2] / (from[2] - to[2]);
        out.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, 0]);
      }
    });
    for (let k = 1; k + 1 < out.length; k += 1) {
      const [p, q, r] = [out[0], out[k], out[k + 1]];
      if (Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])) > 1e-9) list.push([p, q, r]);
    }
  };
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const a = spot(i, j), b = spot(i + 1, j), c = spot(i + 1, j + 1), d = spot(i, j + 1);
    if ((i + j) % 2) { clip([a, b, c]); clip([a, c, d]); } else { clip([a, b, d]); clip([b, c, d]); }
  }
  return list;
}

// the marks the gouge left inside: rows of shallow scoops, never two alike
const gouge = (x, y) => {
  const u = x * 0.86 + y * 0.5 + noise(x * 3, y * 3) * 0.12, v = -x * 0.5 + y * 0.86;
  const row = Math.floor(u / 0.085), across = u / 0.085 - row;
  const along = v / 0.24 + hash(row) * 7, scoop = along - Math.floor(along);
  return Math.sin(across * Math.PI) * Math.sin(scoop * Math.PI) * 0.016 - 0.008;
};

const tidy = (x, y) => [x / 2.5 + 0.5, y / 2.5 + 0.5];

export class Parts {
  constructor() { this.groups = [[], [], []]; }        // outer, inner, leather
  add(group, spot, normal, uv) { this.groups[group].push(...spot, ...normal, ...uv); }
  // a ready geometry of three.js joins one of the groups
  take(group, geometry) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const {position, normal, uv} = flat.attributes;
    for (let n = 0; n < position.count; n += 1) this.add(group, [position.getX(n), position.getY(n), position.getZ(n)], [normal.getX(n), normal.getY(n), normal.getZ(n)], [uv.getX(n), uv.getY(n)]);
  }
  geometry() {
    const total = this.groups.reduce((sum, list) => sum + list.length / 8, 0);
    const data = new Float32Array(total * 8);
    const geometry = new THREE.BufferGeometry();
    let at = 0;
    this.groups.forEach((list, group) => {
      data.set(list, at * 8);
      geometry.addGroup(at, list.length / 8, group);
      at += list.length / 8;
    });
    const buffer = new THREE.InterleavedBuffer(data, 8);
    geometry.setAttribute("position", new THREE.InterleavedBufferAttribute(buffer, 3, 0));
    geometry.setAttribute("normal", new THREE.InterleavedBufferAttribute(buffer, 3, 3));
    geometry.setAttribute("uv", new THREE.InterleavedBufferAttribute(buffer, 2, 6));
    geometry.computeBoundingSphere();
    geometry.userData.isMask = true;          // the scene's own check looks for these
    return geometry;
  }
}

// one seamless skin round a solid given by `field` (negative inside), found in cubes `cell` wide: a vertex in every cube the
// skin crosses, joined across every edge of the grid that leaves the solid. Lit by the way the field rises.
export function meshField(field, low, high, cell) {
  const count = [0, 1, 2].map((k) => Math.ceil((high[k] - low[k]) / cell) + 1);
  const [nx, ny, nz] = count;
  const at = (i, j, k) => (k * ny + j) * nx + i;
  const values = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k += 1) for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) values[at(i, j, k)] = field(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell);
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [n & 1, (n >> 1) & 1, (n >> 2) & 1]);
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const spots = [], normals = [];
  const slope = (x, y, z) => {
    const e = cell * 0.4;
    const n = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)];
    const long = Math.hypot(...n) || 1;
    return n.map((part) => part / long);
  };
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    const value = corners.map(([a, b, c]) => values[at(i + a, j + b, k + c)]);
    const sum = [0, 0, 0];
    let crossed = 0;
    for (const [a, b] of edges) {
      if ((value[a] < 0) === (value[b] < 0)) continue;
      const share = value[a] / (value[a] - value[b]);
      for (let n = 0; n < 3; n += 1) sum[n] += corners[a][n] + (corners[b][n] - corners[a][n]) * share;
      crossed += 1;
    }
    if (!crossed) continue;
    const spot = [i, j, k].map((step, n) => low[n] + (step + sum[n] / crossed) * cell);
    vertexOf[at(i, j, k)] = spots.length / 3;
    spots.push(...spot);
    normals.push(...slope(...spot));
  }
  const faces = [];
  const outward = (a, b, c) => {
    const p = spots.slice(a * 3, a * 3 + 3), q = spots.slice(b * 3, b * 3 + 3), r = spots.slice(c * 3, c * 3 + 3);
    const u = q.map((part, n) => part - p[n]), v = r.map((part, n) => part - p[n]);
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return cross[0] * normals[a * 3] + cross[1] * normals[a * 3 + 1] + cross[2] * normals[a * 3 + 2] >= 0;
  };
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const here = values[at(i, j, k)] < 0;
    for (const [ahead, ringA, ringB] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) {
      if (here === values[at(i + ahead[0], j + ahead[1], k + ahead[2])] < 0) continue;
      const quad = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => vertexOf[at(i - a * ringA[0] - b * ringB[0], j - a * ringA[1] - b * ringB[1], k - a * ringA[2] - b * ringB[2])]);
      if (quad.some((index) => index < 0)) continue;
      for (const [a, b, c] of [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]]) faces.push(...(outward(a, b, c) ? [a, b, c] : [a, c, b]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(faces);
  return geometry;
}

// front, inside and the walls of every edge (the outline, the eyes, or a broken piece's own cracks)
export function addShell(parts, form, triangles, {marks = false, thick = THICK} = {}) {
  const front = (x, y) => form.high(x, y);
  const back = (x, y) => form.high(x, y) - thick + (marks ? gouge(x, y) : 0);
  const normalOf = (high, x, y, sign) => {
    const e = 0.006, dx = (high(x + e, y) - high(x - e, y)) / (2 * e), dy = (high(x, y + e) - high(x, y - e)) / (2 * e);
    const long = Math.hypot(dx, dy, 1);
    return [(-dx / long) * sign, (-dy / long) * sign, sign / long];
  };
  const edges = new Map();
  const key = (p) => `${Math.round(p[0] * 20000)},${Math.round(p[1] * 20000)}`;
  for (const triangle of triangles) {
    let flatNormal = null;
    if (form.flat) {
      const [p, q, r] = triangle.map(([x, y]) => new THREE.Vector3(x, y, front(x, y)));
      flatNormal = q.sub(p).cross(r.sub(p)).normalize().toArray();
    }
    for (const [x, y] of triangle) parts.add(0, [x, y, front(x, y)], flatNormal ?? normalOf(front, x, y, 1), tidy(x, y));
    for (const n of [0, 2, 1]) {
      const [x, y] = triangle[n];
      // seen from behind, x runs the other way; so does the picture on it
      parts.add(1, [x, y, back(x, y)], flatNormal ? [-flatNormal[0], -flatNormal[1], -flatNormal[2]] : normalOf(back, x, y, -1), tidy(-x, y));
    }
    for (let n = 0; n < 3; n += 1) {
      const a = triangle[n], b = triangle[(n + 1) % 3], ka = key(a), kb = key(b);
      const reverse = `${kb};${ka}`;
      if (edges.has(reverse)) edges.delete(reverse); else edges.set(`${ka};${kb}`, [a, b]);
    }
  }
  for (const [a, b] of edges.values()) {
    const dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy);
    if (long < 1e-6) continue;
    const flatWall = [dy / long, -dx / long, 0];
    // on the outline and round the eyes the wall is lit smoothly, by the way the edge itself turns; a break stays sharp
    const wallNormal = ([x, y]) => {
      if (Math.abs(distanceOf(form, x, y)) > 0.004) return flatWall;
      const e = 0.003, gx = distanceOf(form, x + e, y) - distanceOf(form, x - e, y), gy = distanceOf(form, x, y + e) - distanceOf(form, x, y - e);
      const size = Math.hypot(gx, gy) || 1;
      return [gx / size, gy / size, 0];
    };
    const af = [a[0], a[1], front(a[0], a[1])], bf = [b[0], b[1], front(b[0], b[1])];
    const ab = [a[0], a[1], back(a[0], a[1])], bb = [b[0], b[1], back(b[0], b[1])];
    // the picture runs on over the edge instead of being pulled into stripes through it
    for (const [spot, end, deep] of [[af, a, 0], [ab, a, 1], [bb, b, 1], [af, a, 0], [bb, b, 1], [bf, b, 0]]) {
      const normal = wallNormal(end), [u, v] = tidy(end[0], end[1]);
      parts.add(0, spot, normal, [u + normal[0] * deep * thick * 0.4, v + normal[1] * deep * thick * 0.4]);
    }
  }
  return [...edges.values()];
}

// a horn: a tapered, curved, ridged tube that grows out of the brow
function hornGeometry(side) {
  const curve = new THREE.CatmullRomCurve3([[0.3, 0.68, 0.06], [0.55, 0.98, 0.14], [0.62, 1.32, 0.1], [0.46, 1.58, -0.02]].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)));
  const long = 28, round = 10, geometry = new THREE.TubeGeometry(curve, long, 0.13, round);
  const spot = geometry.attributes.position, centre = new THREE.Vector3(), at = new THREE.Vector3();
  for (let n = 0; n < spot.count; n += 1) {
    const share = Math.floor(n / (round + 1)) / long;
    curve.getPointAt(share, centre);
    at.fromBufferAttribute(spot, n).sub(centre).multiplyScalar(Math.max(0.03, 1 - share) * (1 + 0.07 * Math.sin(share * 46) * (1 - share))).add(centre);
    spot.setXYZ(n, at.x, at.y, at.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// the band: a narrow leather strap from ear to ear behind the face, above the eyes, so the inside's own face stays clear
const BAND_HEIGHT = 0.48;
function bandGeometry(form) {
  const y = BAND_HEIGHT;
  let edge = form.a;
  while (edge > 0.2 && form.outline(edge - 0.02, y) > -0.04) edge -= 0.02;
  const z = form.high(edge, y) - THICK;
  const curve = new THREE.CatmullRomCurve3([[-edge, y, z], [-edge * 0.8, y - 0.02, z - 0.26], [0, y - 0.06, z - 0.42], [edge * 0.8, y - 0.02, z - 0.26], [edge, y, z]].map((p) => new THREE.Vector3(...p)));
  const long = 30, geometry = new THREE.TubeGeometry(curve, long, 0.02, 6);
  const spot = geometry.attributes.position, centre = new THREE.Vector3();
  for (let n = 0; n < spot.count; n += 1) {
    curve.getPointAt(Math.floor(n / 7) / long, centre);
    spot.setY(n, centre.y + (spot.getY(n) - centre.y) * 1.8);
  }
  geometry.computeVertexNormals();
  return [geometry, edge, z];
}

export const STEP = {hi: 0.02, mid: 0.055, low: 0.14, far: 0.24};

// the whole mask of one form, at one of four fineness grades
export function buildMaskGeometry(name, grade = "mid") {
  const form = FORMS[name], parts = new Parts();
  addShell(parts, form, triangulate(form, STEP[grade]), {marks: grade === "hi"});
  if (form.horns) for (const side of [-1, 1]) parts.take(0, hornGeometry(side));
  if (grade === "hi" || grade === "mid") {
    const [band, edge, z] = bandGeometry(form);
    parts.take(2, band);
    for (const side of [-1, 1]) parts.take(2, new THREE.SphereGeometry(0.035, 10, 8).translate(side * edge, BAND_HEIGHT, z - 0.02));
    // the ring the wire is tied to
    parts.take(2, new THREE.TorusGeometry(0.05, 0.012, 8, 16).translate(0, hangPoint(form), form.high(0, hangPoint(form) - 0.04) - 0.05));
  }
  return parts.geometry();
}

export const hangPoint = (form) => {
  let y = form.b;
  while (y > 0.2 && form.outline(0, y) > 0) y -= 0.01;
  return y + 0.02;
};
