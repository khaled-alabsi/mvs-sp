// The panther's head: a long flat skull, wider than high, with a short square muzzle and a strong lower jaw on a hinge. Black iron carries the form
// in planes; over it run thin neon lines on small holders: brows, cheekbones and the nose bridge split in two at the tip. It faces +x.
import * as THREE from "three";
import {mergeGeometries, toCreasedNormals} from "three/addons/utils/BufferGeometryUtils.js";
import {buildTube, mergeTubes} from "./neonwire-glass.js";

// cross sections [x, top, bottom, half width]
const SKULL = [[-0.74, 0.36, -0.3, 0.52], [-0.44, 0.62, -0.46, 0.9], [0.0, 0.72, -0.48, 1.08], [0.42, 0.71, -0.42, 1.04], [0.76, 0.57, -0.34, 0.8], [1.05, 0.45, -0.3, 0.6],
  [1.45, 0.37, -0.28, 0.5], [1.7, 0.3, -0.25, 0.39], [1.8, 0.18, -0.17, 0.22]];
const JAW = [[-0.2, 0.06, -0.3, 0.6], [0.2, 0.04, -0.4, 0.72], [0.65, 0.02, -0.3, 0.5], [1.05, 0.02, -0.25, 0.36], [1.4, 0.02, -0.3, 0.31], [1.56, 0.0, -0.2, 0.17]];
const SQUARE = 0.72;                              // below 1 the sections grow square
const THIN = 0.026;

// the value of column `k` of the sections at `x`, smooth over them
const valueAt = (sections, x, k) => {
  let n = 0;
  while (n < sections.length - 2 && x > sections[n + 1][0]) n += 1;
  const a = sections[n], b = sections[n + 1], u = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  const slope = (i) => { const from = sections[Math.max(0, i - 1)], to = sections[Math.min(sections.length - 1, i + 1)]; return (to[k] - from[k]) / (to[0] - from[0]); };
  const long = b[0] - a[0], u2 = u * u, u3 = u2 * u;
  return a[k] * (2 * u3 - 3 * u2 + 1) + slope(n) * long * (u3 - 2 * u2 + u) + b[k] * (-2 * u3 + 3 * u2) + slope(n + 1) * long * (u3 - u2);
};
// a point of the skin at `x`, `turn` radians from the top towards +z, `out` above it
const skin = (sections, x, turn, out = 0) => {
  const c = Math.cos(turn), s = Math.sin(turn);
  const y = Math.sign(c) * Math.abs(c) ** SQUARE * Math.abs(valueAt(sections, x, c >= 0 ? 1 : 2));
  const z = Math.sign(s) * Math.abs(s) ** SQUARE * valueAt(sections, x, 3);
  return new THREE.Vector3(x, y + c * out, z + s * out);
};

function loftOf(sections) {
  const ROWS = 40, AROUND = 40, first = sections[0][0], last = sections.at(-1)[0];
  const points = [], faces = [];
  for (let row = 0; row <= ROWS; row += 1) for (let step = 0; step < AROUND; step += 1) points.push(...skin(sections, first + (last - first) * row / ROWS, step / AROUND * Math.PI * 2).toArray());
  for (let row = 0; row < ROWS; row += 1) for (let step = 0; step < AROUND; step += 1) {
    const a = row * AROUND + step, b = row * AROUND + (step + 1) % AROUND;
    faces.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
  }
  for (const [row, flip] of [[0, true], [ROWS, false]]) {
    const centre = points.length / 3;
    points.push(row ? last : first, 0, 0);
    for (let step = 0; step < AROUND; step += 1) {
      const a = row * AROUND + step, b = row * AROUND + (step + 1) % AROUND;
      faces.push(centre, flip ? a : b, flip ? b : a);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(faces);
  return toCreasedNormals(geometry, 0.6);
}

const almond = (wide, up, down) => {
  const shape = new THREE.Shape();
  shape.moveTo(-wide, 0);
  shape.quadraticCurveTo(-wide * 0.1, up * 2, wide, up * 0.15);
  shape.quadraticCurveTo(wide * 0.15, -down * 2, -wide, 0);
  return new THREE.ShapeGeometry(shape, 24);
};

// `face` the iron of the head, `glass` the neon of the body, `whiskerGlass` the one whisker that lives longest
export function buildHead({face, glass, whiskerGlass}) {
  const head = new THREE.Group(), jaw = new THREE.Group(), snarl = new THREE.Group();
  const plain = (color) => new THREE.MeshBasicMaterial({color});
  const black = plain(0x000002), metal = plain(0x35405c), pad = plain(0x141a30), red = plain(new THREE.Color(0.16, 0.012, 0.03)), ivory = plain(new THREE.Color(0.62, 0.68, 0.8));
  const put = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  // a neon line on the skin, held off it by small holders
  const lines = (parent, list, holders) => {
    put(parent, mergeTubes(list.map(([points, tint, along, radius = THIN]) => buildTube(points, radius, tint, {along}))), glass);
    if (holders.length) {
      put(parent, mergeGeometries(holders.map(([at, from]) => {
        const way = at.clone().sub(from), long = way.length();
        const part = new THREE.CylinderGeometry(0.022, 0.04, long, 6);
        part.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
        return part.translate((at.x + from.x) / 2, (at.y + from.y) / 2, (at.z + from.z) / 2);
      })), metal);
    }
  };
  put(head, loftOf(SKULL), face);
  put(jaw, loftOf(JAW), face);
  jaw.position.set(0.08, -0.31, 0);
  head.add(jaw);
  put(head, new THREE.CylinderGeometry(0.13, 0.13, 1.5, 12).rotateX(Math.PI / 2), face, 0.0, -0.33);        // the hinge

  const white = 0xffffff, neon = [], held = [];
  const along = (sections, list, out = 0.07) => list.map(([x, turn]) => skin(sections, x, turn, out));
  const hold = (sections, list) => { for (const [x, turn] of list) held.push([skin(sections, x, turn, 0.07), skin(sections, x, turn, -0.01)]); };
  // the nose bridge, split in two at the tip
  neon.push([along(SKULL, [[-0.3, 0], [0.2, 0], [0.55, 0], [0.9, 0], [1.3, 0]]), white, 0.9]);
  hold(SKULL, [[0.0, 0], [0.75, 0], [1.3, 0]]);
  for (const side of [1, -1]) {
    neon.push([along(SKULL, [[1.3, 0], [1.55, 0.3 * side], [1.74, 0.75 * side]]), white, 0.94]);
    // the cheekbone, wide under the eye and down to the muzzle
    const cheek = [[-0.45, 1.75], [0.0, 1.62], [0.42, 1.55], [0.72, 1.7], [1.0, 1.95]].map(([x, turn]) => [x, turn * side]);
    neon.push([along(SKULL, cheek), white, 0.84]);
    hold(SKULL, [cheek[0], cheek[2], cheek[4]]);
    const chin = [[0.1, 2.3], [0.55, 2.4], [1.05, 2.35], [1.45, 2.45]].map(([x, turn]) => [x, turn * side]);
    lines(jaw, [[along(JAW, chin, 0.05), white, 0.83, 0.018]], []);
  }

  // the eyes, narrow and slanted, under a heavy brow; their front faces ahead and a little aside, so that both are seen head-on
  const iris = plain(new THREE.Color(1.7, 0.95, 0.06)), gleam = plain(new THREE.Color(8, 7, 5));
  const eyes = [1, -1].map((side) => {
    const front = new THREE.Vector3(0.86, 0.12, 0.5 * side).normalize();
    const at = skin(SKULL, 0.79, 1.08 * side, 0.045);
    const socket = new THREE.Group();
    socket.position.copy(at);
    socket.lookAt(at.clone().add(front));                    // a group turns its +z to what it looks at
    socket.rotateZ(-0.3 * side);                             // the outer corner higher
    head.add(socket);
    const eye = new THREE.Group();
    socket.add(eye);
    put(eye, almond(0.27, 0.12, 0.085), black, 0, 0, 0);
    put(eye, almond(0.21, 0.085, 0.055), iris, 0, 0, 0.012);
    put(eye, new THREE.CircleGeometry(1, 20).scale(0.022, 0.072, 1), black, 0, 0.006, 0.02);
    put(eye, new THREE.CircleGeometry(0.018, 10), gleam, 0.05, 0.028, 0.026);
    // the brow overhangs the eye
    put(socket, new THREE.SphereGeometry(1, 20, 14).scale(0.33, 0.07, 0.11), face, 0, 0.135, -0.02);
    socket.updateMatrix();
    const on = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(socket.matrix);
    neon.push([[on(-0.34, 0.14, 0.05), on(-0.12, 0.2, 0.1), on(0.14, 0.2, 0.1), on(0.36, 0.15, 0.05)], 0xffc040, 1.0, 0.02]);
    return eye;
  });

  // ears small and round, set far apart and low at the sides
  for (const side of [1, -1]) {
    const ear = put(head, new THREE.SphereGeometry(1, 20, 14).scale(0.11, 0.24, 0.24), face, -0.38, 0.52, 0.9 * side);
    ear.rotation.x = 0.75 * side;
    ear.updateMatrix();
    const rim = Array.from({length: 9}, (_, n) => { const turn = -1.7 + n * 3.4 / 8; return new THREE.Vector3(0.1, Math.cos(turn) * 0.22, Math.sin(turn) * 0.21).applyMatrix4(ear.matrix); });
    neon.push([rim, white, 0.88, 0.018]);
  }
  lines(head, neon, held);

  // nose pad, the dark line of the mouth dropping at its corner, the lips' red inside
  // the nose a flat leather triangle, its point down, and from there the split line to the lips between two full whisker pads
  const leather = new THREE.Shape([new THREE.Vector2(-0.19, 0.09), new THREE.Vector2(0.19, 0.09), new THREE.Vector2(0.03, -0.1), new THREE.Vector2(-0.03, -0.1)]);
  put(head, new THREE.ExtrudeGeometry(leather, {depth: 0.05, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2}).rotateY(Math.PI / 2), pad, 1.8, 0.11, 0);
  put(head, new THREE.BoxGeometry(0.02, 0.17, 0.025), black, 1.85, -0.07, 0);
  for(const side of [1, -1]) {
    put(head, new THREE.SphereGeometry(1, 16, 12).scale(0.17, 0.14, 0.19), face, 1.66, -0.11, 0.17 * side);
    put(head, new THREE.SphereGeometry(1, 8, 6).scale(0.02, 0.018, 0.05), black, 1.875, 0.13, 0.1 * side).rotation.x = -0.5 * side;
    const lip = [[1.85, -0.16, 0], [1.8, -0.25, 0.2], [1.62, -0.27, 0.42], [1.3, -0.28, 0.54], [1.0, -0.3, 0.64], [0.75, -0.34, 0.77], [0.52, -0.45, 0.93]].map(([x, y, z]) => new THREE.Vector3(x, y, z * side));
    put(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 28, 0.032, 6), black);
  }
  put(head, new THREE.SphereGeometry(1, 16, 10).scale(0.7, 0.04, 0.34), red, 0.95, -0.27, 0);
  put(jaw, new THREE.SphereGeometry(1, 16, 10).scale(0.66, 0.07, 0.26), red, 0.8, 0.02, 0);

  // four long fangs and the small teeth between them
  const tooth = (parent, x, y, z, long, thick, down) => put(parent, new THREE.ConeGeometry(thick, long, 8).translate(0, long / 2, 0).rotateX(down ? Math.PI : 0), ivory, x, y, z);
  const fangs = [], small = [];
  for (const side of [1, -1]) {
    fangs.push(tooth(head, 1.55, -0.24, 0.33 * side, 0.5, 0.075, true), tooth(jaw, 1.38, -0.02, 0.24 * side, 0.36, 0.06, false));
  }
  for (const z of [-0.18, -0.06, 0.06, 0.18]) small.push(tooth(head, 1.68, -0.24, z, 0.12, 0.035, true), tooth(jaw, 1.5, 0.0, z, 0.09, 0.03, false));

  // the nose bridge wrinkles when it snarls
  for (const [n, x] of [0.98, 1.16, 1.34].entries()) {
    const fold = [[x - 0.1, -0.85], [x, -0.4], [x + 0.05, 0], [x, 0.4], [x - 0.1, 0.85]];
    put(snarl, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(along(SKULL, fold, 0.012)), 20, 0.035, 6), face);
    put(snarl, mergeTubes([buildTube(along(SKULL, fold.map(([at, turn]) => [at + 0.06, turn * 0.8]), 0.04), 0.012, white, {along: 0.9 + n * 0.01})]), glass);
  }
  head.add(snarl);

  // whiskers: thin ones of the neon, and one of its own that still flickers when every other tube is out
  const whiskers = [1, -1].flatMap((side) => [[0.02, 0.16], [-0.09, -0.04], [-0.18, -0.24]].map(([y, drop]) =>
    buildTube([[1.45, y, 0.52 * side], [1.62, y + 0.06, 1.05 * side], [1.38, y + drop * 0.6, 1.5 * side]], 0.009, 0xbfe8ff, {along: 0.93})));
  put(head, mergeTubes(whiskers), glass);
  const whisker = put(head, buildTube([[1.5, -0.05, 0.54], [1.8, 0.14, 1.15], [1.45, 0.06, 1.85]], 0.01, 0x8fb4d8), whiskerGlass);

  // a big cat's muzzle is short: all that lies before the eyes is drawn in
  const short = (x) => (x > 0.8 ? 0.8 + (x - 0.8) * 0.76 : x);
  head.traverse((part) => {
    if (!part.isMesh) return;
    const from = part.parent === jaw ? jaw.position.x : 0;
    if (part.position.x) part.position.x = short(part.position.x + from) - from;
    else {
      const place = part.geometry.attributes.position;
      for (let n = 0; n < place.count; n += 1) place.setX(n, short(place.getX(n) + from) - from);
    }
  });

  return {head, eyes, iris, whisker,
    // `open` the jaw in radians as the poses give it: up to 0.14 the mouth stays shut, above it the hinge opens and it bares its teeth
    set(open, lids) {
      const bite = Math.min(1, Math.max(0, (open - 0.14) / 0.4));
      jaw.rotation.z = -Math.max(0, open - 0.14) * 1.1;
      for (const fang of fangs) fang.scale.y = 0.22 + 0.78 * bite;
      for (const one of small) one.visible = bite > 0.2;
      snarl.visible = bite > 0.45;
      for (const eye of eyes) eye.scale.y = Math.max(0.06, lids);
    },
  };
}
