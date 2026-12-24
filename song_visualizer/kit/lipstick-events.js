// The three great events of the effect `lipstick`, each 13 seconds: the rule books fold into a black winged thing of paper, the pink gum is
// blown bigger than the hall and bursts, and the lipstick paints a white city that turns over into a street of wet oil under neon.
// Each is `{group, update(v, s) -> {sky, camera: [pos, look], tip, spin, scale, star}}`, `v` its own seconds.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {canvas} from "./lipstick-light.js";
import {buildStroke, newTip} from "./lipstick-stroke.js";
import {clamp, mix, smooth} from "./song.js";
import {V, dense} from "./lipstick-rooms.js";

export const EVENT_LONG = 13;
const UP = V(0, 1, 0);
const mixV = (a, b, k) => V(...a).lerp(V(...b), k);

// the camera goes through `keys` [[second, pos, look]], cutting where two keys share a second
function cameraAt(keys, v) {
  let number = keys.findLastIndex((key) => key[0] <= v);
  number = Math.max(0, number);
  const [from, to] = [keys[number], keys[number + 1]];
  if (!to) return [V(...from[1]), V(...from[2])];
  const k = smooth(0, 1, (v - from[0]) / (to[0] - from[0] || 1));
  return [mixV(from[1], to[1], k), mixV(from[2], to[2], k)];
}

const alongTip = (curve, share, tip, up) => {
  const u = clamp(share, 0, 0.999);
  curve.getPointAt(u, tip.spot);
  curve.getTangentAt(u, tip.way);
  tip.up.copy(up ?? UP);
  return tip;
};

// ---- the books ----
export function buildBooksEvent({scene, kit, random, shell, pile, isTall}) {
  const span = isTall ? 0.62 : 1;                                              // the narrow picture holds shorter wings whole
  const {M, group, mesh} = kit;
  const one = new THREE.Group();
  scene.add(one);
  one.add(shell({floor: "lilac", ground: "#d9d4f0", stripe: "#cdc8ea"}));
  const wall = kit.bookWall(56, 25);
  wall.position.z = -16.6;
  one.add(wall);
  const columns = [-27, 27].map((x) => {
    const column = kit.pillar(27);
    column.position.set(x, 0, -6);
    one.add(column);
    return column;
  });

  // in the narrow picture, books lie in piles on the floor under the storm
  if (isTall) {
    [[-18, -9], [-12, -2], [-7, -11], [-3, 2], [2, -6], [8, -11], [12, 0], [18, -7], [-9, 8], [6, 7], [-16, 6], [16, 9], [0, 13]].forEach(([x, z], n) => {
      const books = pile(n);
      books.position.set(x, 0, z);
      books.rotation.y = random() * 3;
      books.scale.setScalar(1.15);
      one.add(books);
    });
  }

  const PAGES = 9000;
  const page = new THREE.PlaneGeometry(1.15, 1.55, 4, 1);
  const at = page.attributes.position;
  for (let n = 0; n < at.count; n += 1) at.setZ(n, at.getX(n) ** 2 * 0.45);
  page.computeVertexNormals();
  const pages = new THREE.InstancedMesh(page, new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.55, clearcoat: 0.35, side: THREE.DoubleSide, iridescence: 0.35}), PAGES);
  pages.frustumCulled = false;
  pages.castShadow = true;
  one.add(pages);
  const seeds = Array.from({length: PAGES}, (_, n) => ({x: (random() - 0.5) * 54, y: 1 + random() * 23, a: random() * 6.28, r: 3 + random() ** 0.6 * 21, h: random(), go: random(),
    s: random(), c: random(), side: n % 2 ? 1 : -1, body: random() < 0.19, spin: random() * 6}));
  // what a page that is not in a wing becomes: [share of them up to, name, its size there]
  const PARTS = [[0.3, "body", 1.2], [0.45, "neck", 0.8], [0.66, "head", 0.72], [0.75, "beak", 0.55], [0.84, "eye", 0.42], [1, "tail", 0.95]];
  for (const p of seeds) if (p.body) [, p.part, p.size] = PARTS.find(([to]) => p.h < to);
  // the bird's place for a page: it looks to the right, so that head, beak and eye stand against the wall
  const neck = new THREE.QuadraticBezierCurve3(V(0, 17.5, -4), V(-0.2, 25.6, -3), V(3.8, 25.2, -1.8));
  const placeInBird = (p) => {
    const t = p.c * 2 - 1;
    const round = Math.sqrt(Math.max(0, 1 - t * t));
    const [cos, sin] = [Math.cos(p.a), Math.sin(p.a)];
    if (p.part === "body") return [cos * round * 3.1, 14.6 + t * 5.4, -5 + sin * round * 2.6];
    if (p.part === "neck") {
      const at = neck.getPoint(p.s);
      const r = 1.6 - p.s * 0.55;
      return [at.x + cos * r, at.y + sin * r * 0.45, at.z + sin * r];
    }
    if (p.part === "head") return [4.9 + cos * round * 2.3, 25.4 + t * 2.1, -1.6 + sin * round * 1.7];
    if (p.part === "beak") {
      const isUpper = p.c < 0.6;
      const u = p.s * (isUpper ? 1 : 0.78);
      const r = (1 - u) * (isUpper ? 0.85 : 0.5);
      return [6.8 + u * 5.6, 25.4 - u * (isUpper ? 0.9 : 1.9) - (isUpper ? 0 : 0.9) + cos * r, -1.2 + sin * r * 0.6];
    }
    if (p.part === "eye") {
      const r = Math.sqrt(p.c) * 0.95;
      return [5.6 + cos * r, 26.0 + sin * r, 0.55 + (r < 0.45 ? 0.3 : 0)];
    }
    const feather = Math.floor(p.c * 5) - 2;
    const lean = feather * 0.25;
    const far = p.s * (10.5 - Math.abs(feather) * 0.8);
    return [Math.sin(lean) * far + (p.go - 0.5) * 0.9, 10 - Math.cos(lean) * far, -5 - Math.abs(feather) * 0.4];
  };
  const BOOKS = 220;
  const flying = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 2.6, 1.7), M.soft(0xffffff, {sheen: 0.3}), BOOKS);
  flying.frustumCulled = false;
  flying.castShadow = true;
  one.add(flying);
  const bookSeeds = Array.from({length: BOOKS}, () => [(random() - 0.5) * 50, 2 + random() * 22, (random() - 0.5) * 22, 4 + random() * 13, 6 + random() * 26, random() * 6, random()]);
  const bookColours = [0xe9a6b4, 0x9fc8b8, 0x9db4e0, 0xf1d592, 0xc3ade0];

  // the needle's way through the storm
  const way = new THREE.CatmullRomCurve3([V(-30, 4, 6), V(-12, 20, -6), V(8, 6, -10), V(18, 16, 4), V(-2, 25, 6), V(-18, 11, -8), V(2, 4, 8), V(15, 22, -8), V(-6, 18, 4), V(0, 16, -6)]);
  const thread = new THREE.Mesh(new THREE.TubeGeometry(way, 600, 0.2, 10, false), M.ink);
  thread.castShadow = true;
  one.add(thread);
  const SEGMENT = thread.geometry.index.count / 600;

  // broken marble: uneven shards with sharp faces, long ones and flat ones
  const shards = Array.from({length: 7}, () => {
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    const at = geometry.attributes.position;
    const [a, b, c] = [random() * 7, random() * 7, random() * 7];
    for (let n = 0; n < at.count; n += 1) {
      const p = V(at.getX(n), at.getY(n), at.getZ(n));
      p.multiplyScalar(1 + 0.55 * Math.sin(p.x * 2.7 + a) * Math.sin(p.y * 3.1 + b) + 0.3 * Math.sin(p.z * 5 + c));
      if (p.y > 0.45) p.y = 0.45 + p.x * 0.2;                                 // a clean break across
      at.setXYZ(n, p.x * 1.5, p.y * 0.62, p.z * 0.85);
    }
    geometry.computeVertexNormals();
    return geometry;
  });
  const broken = M.marble.clone();
  broken.flatShading = true;
  broken.roughness = 0.55;
  const veined = M.rose.clone();
  veined.flatShading = true;
  // and broken lengths of fluted column, their ends snapped off unevenly
  const drum = new THREE.CylinderGeometry(1, 1.04, 2.4, 40, 3);
  for (let n = 0; n < drum.attributes.position.count; n += 1) {
    const p = V(0, 0, 0).fromBufferAttribute(drum.attributes.position, n);
    const a = Math.atan2(p.z, p.x);
    const flute = 1 - 0.13 * Math.abs(Math.sin(a * 8));
    drum.attributes.position.setXYZ(n, p.x * flute, p.y + (Math.abs(p.y) > 1.1 ? 0.45 * Math.sin(a * 3 + p.y) + 0.25 * Math.sin(a * 7) : 0), p.z * flute);
  }
  drum.computeVertexNormals();
  const chunks = Array.from({length: 62}, (_, n) => {
    const chunk = mesh(n % 4 === 0 ? drum : shards[n % 7], n % 4 === 0 ? M.marble : n % 3 ? veined : broken, null, one);
    chunk.scale.setScalar(n % 4 === 0 ? 0.8 + random() * 0.8 : 0.25 + random() ** 2 * 1.1);
    chunk.userData = {x: (n % 2 ? 1 : -1) * (8 + random() * 22), z: -12 + random() * 20, when: 7.4 + random() * 4.6, spin: random() * 6};
    return chunk;
  });

  const stand = new THREE.Object3D();
  const colour = new THREE.Color();
  const white = new THREE.Color(0xfbf8f2);
  const black = new THREE.Color(0x0b0712);
  const violet = new THREE.Color(0x6a2a9a);
  const petrol = new THREE.Color(0x125a6a);
  const pale = new THREE.Color(0xcabfe0);
  const gold = new THREE.Color(0xf2b838);
  const tip = newTip();
  const sight = new THREE.Line3();
  const nearest = new THREE.Vector3();

  return {group: one, update(v, s) {
    const flap = Math.sin(v * Math.PI * 2 / 1.624);
    const sewn = smooth(2.6, 6.4, v);
    const fold = smooth(4.9, 7.0, v);
    // the needle and the camera come first, so that no page stands in the lens
    const run = smooth(2.0, 6.3, v);
    alongTip(way, run, tip);
    if (v < 2) { tip.spot.set(-30, 4, 6); tip.way.set(1, 0.6, -0.4).normalize(); }
    if (v > 6.3) tip.spot.lerp(V(19, 8, 6), smooth(6.3, 7.4, v));
    let camera = cameraAt([[0, [-9, 8, 22], [-3, 12, -14]], [2.6, [0, 13, 33], [0, 13, -10]]], v);
    if (v >= 2.6 && v < 5.6) camera = [tip.spot.clone().addScaledVector(tip.way, -10).add(V(4, 4, 17)), tip.spot.clone().addScaledVector(tip.way, -2)];
    if (v >= 5.6) camera = cameraAt([[5.6, [0, 15, 47], [0, 15, -6]], [9.2, [0, 8, 37], [0, 17, -6]], [9.2, [17, 24, 26], [5, 22, -3]], [10.8, [21, 27, 21], [6, 23, -3]], [10.8, [-13, 4, 30], [0, 17, -6]], [13, [8, 6, 34], [0, 16, -6]]], v);
    for (let n = 0; n < PAGES; n += 1) {
      const p = seeds[n];
      const out = smooth(0.35 + p.go * 1.9, 1.25 + p.go * 1.9, v);
      // in the storm each page goes round the middle of the hall
      const a = p.a + v * (1.1 + (1 - p.r / 25) * 1.7);
      let x = Math.cos(a) * p.r * 1.05;
      let y = 2 + p.h * 26 + Math.sin(a * 2 + p.spin) * 2;
      let z = -3 + Math.sin(a) * p.r * 0.62;
      x = mix(p.x, x, out);
      y = mix(p.y, y, out);
      z = mix(-15.6, z, out);
      const k = smooth(0, 1, fold * 1.7 - p.go * 0.7);
      let [wx, wy, wz] = [0, 0, 0];
      if (p.body) [wx, wy, wz] = placeInBird(p);
      else {
        // feathers in rows: each row lies over the one below, with scalloped ends
        const q = p.s;
        const lift = flap * 0.62 - 0.05;
        const row = Math.floor(p.c * 4);
        const inRow = p.c * 4 - row;
        const feather = Math.abs(Math.sin((q * (9 + row * 2) + row * 0.37) * Math.PI));
        const chord = 12 - q * 7.8;
        const down = (row + inRow * (0.55 + 0.55 * feather)) / 4 * chord * (row === 3 ? 1.25 : 1);
        wx = p.side * (1.6 + q * 25 * span * Math.cos(lift * q));
        wy = 19.5 + Math.sin(q * 2.6) * 4.5 + Math.sin(lift * (0.4 + q)) * q * 14 - down;
        wz = -5 + Math.cos(lift) * q * 1.5 + (1 - Math.cos(lift)) * q * 12 - row * 0.75 + inRow * 0.9;
      }
      stand.position.set(mix(x, wx, k), Math.max(0.1, mix(y, wy, k) + s.kick * 0.5 * (1 - k)), mix(z, wz, k));
      stand.rotation.set(mix(v * 3 * (p.h - 0.5) * 2 + p.spin, 0.12 + p.c * 0.25, k) * out, mix(a, p.side * 0.12, k) * out, mix(p.spin + v * 2, p.side * (0.6 - p.s * 1.3) * (p.body ? 0 : 1), k) * out);
      // the pages keep ruffling in the finished wing
      stand.rotation.x += Math.sin(v * 9 + p.spin * 4) * (p.body && p.part !== "tail" ? 0.08 : 0.35) * k;
      stand.rotation.y += (p.go - 0.5) * 0.9 * k;
      if (p.body) stand.rotation.z = mix(stand.rotation.z, p.part === "tail" ? (Math.floor(p.c * 5) - 2) * 0.25 : p.spin, k);
      let inLens = clamp((stand.position.distanceTo(camera[0]) - 8) / 6);
      if (v >= 2.6 && v < 5.6) {
        // nor between the lens and the lipstick
        sight.set(camera[0], tip.spot).closestPointToPoint(stand.position, true, nearest);
        inLens *= clamp((stand.position.distanceTo(nearest) - 3.5) / 2.5);
      }
      stand.scale.setScalar(out > 0.001 ? mix(1, p.body ? p.size : 1.25 - p.s * 0.3, k) * Math.max(0.001, inLens) : 0.001);
      stand.updateMatrix();
      pages.setMatrixAt(n, stand.matrix);
      const inked = smooth(0, 1, sewn * 2 - p.go);
      // each row of feathers has its own black, with pale and violet leaves between
      const row = p.body ? 0 : Math.floor(p.c * 4);
      let tint = p.h > 0.94 ? pale : p.h > 0.8 || (!p.body && p.c * 4 - row > 0.82) ? (row % 2 ? petrol : violet) : black;
      // a pale beak and a white eye with a black middle, so that the head is read at once
      if (p.part === "body" || p.part === "neck") tint = p.go > 0.8 ? violet : black;
      else if (p.part === "head") tint = p.go > 0.5 ? violet : black;
      else if (p.part === "beak") tint = gold;
      else if (p.part === "eye") tint = Math.sqrt(p.c) * 0.95 < 0.45 ? black : white;
      else if (p.part === "tail") tint = [petrol, violet, black][(Math.floor(p.c * 5) + 1) % 3];
      colour.copy(white).lerp(tint, inked);
      pages.setColorAt(n, colour);
    }
    pages.instanceMatrix.needsUpdate = true;
    pages.instanceColor.needsUpdate = true;
    pages.material.iridescence = 0.3 + smooth(6, 8, v) * 0.45;
    wall.visible = v < 0.55;
    bookSeeds.forEach(([x, y, , vx, vz, spin, c], n) => {
      const past = Math.max(0, v - 0.55);
      const fall = y + vx * 0.3 * past - 6.5 * past * past;
      stand.position.set(x + Math.sign(x) * vx * past * 0.55, Math.max(0.6, fall), -15 + Math.min(30, vz * past * 0.75));
      stand.rotation.set(fall > 0.6 ? spin + past * 5 : Math.PI / 2, spin, fall > 0.6 ? past * 4 * c : 0.2);
      stand.scale.setScalar(v < 0.55 ? 0.001 : 1);
      stand.updateMatrix();
      flying.setMatrixAt(n, stand.matrix);
      flying.setColorAt(n, colour.setHex(bookColours[n % 5]));
    });
    flying.instanceMatrix.needsUpdate = true;
    flying.instanceColor.needsUpdate = true;
    thread.visible = v > 2.0 && v < 7.4;
    thread.geometry.setDrawRange(0, Math.floor(run * 600) * SEGMENT);
    chunks.forEach((chunk) => {
      const {x, z, when, spin} = chunk.userData;
      const past = v - when;
      chunk.visible = past > 0;
      chunk.position.set(x, Math.max(0.6, 27 - 14 * past * past), z);
      chunk.rotation.set(spin + Math.min(past, 1.4) * 4, spin * 2, 0);
    });
    columns.forEach((column, n) => { column.rotation.z = (n ? -1 : 1) * smooth(8, 12, v) * 0.09 + (v > 7.6 ? s.kick * 0.02 : 0); });

    return {sky: 0xd9d4f0, camera, tip, spin: v * 9, scale: 1, star: v > 0.6 && v < 7.6, lean: 0};
  }};
}

// ---- the gum ----
export function buildGumEvent({scene, kit, random, shell, isTall}) {
  const {M, mesh, ball} = kit;
  const one = new THREE.Group();
  scene.add(one);
  one.add(shell({floor: "rose", ground: "#e4eef4", stripe: "#d6e6f0"}));
  // things of the hall that the bubble takes in
  const things = [];
  const take = (thing, x, z) => {
    thing.updateMatrix();
    one.add(thing);
    thing.matrixAutoUpdate = false;
    things.push({thing, x, z, turn: thing.rotation.y, seed: random() * 6});
  };
  for (const [x, z] of [[-19, -9], [18, -11], [-25, 6]]) take(kit.pillar(24), x, z);
  for (const [x, z] of [[-10, -12], [11, -6]]) {
    const cake = kit.cake(3, 3.4, 2.1);
    cake.position.set(x, 0, z);
    take(cake, x, z);
  }
  const wall = kit.bookWall(16, 15);
  wall.position.set(0, 0, -16.4);
  take(wall, 0, -16.4);
  const side = kit.bookWall(12, 11);
  side.position.set(25, 0, -4);
  side.rotation.y = -1.1;
  take(side, 25, -4);

  // the marble boot, seen from its side, its toe to the left: a black sole and high heel, the upper, the laces in gold eyelets
  const shoe = new THREE.Group();
  const cut = (shape, depth, material, bevel) => mesh(new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 40}), material, [0, 0, -depth / 2], shoe);
  const upper = new THREE.Shape();
  upper.moveTo(-5.6, 0.75);
  upper.bezierCurveTo(-6.4, 1.6, -5.6, 2.6, -4.2, 2.7);              // the toe
  upper.bezierCurveTo(-2.4, 2.9, -0.9, 3.7, -0.3, 5.2);              // over the instep
  upper.bezierCurveTo(0.25, 6.6, 0.15, 8.6, -0.1, 10.4);             // the front of the shaft
  upper.quadraticCurveTo(2.2, 9.8, 4.5, 10.6);                       // the open top
  upper.bezierCurveTo(4.1, 8.6, 3.5, 6.8, 4.1, 5.2);                 // the back of the leg, in at the ankle
  upper.bezierCurveTo(4.9, 4.2, 5.1, 3.4, 4.7, 2.95);                // round the heel
  upper.lineTo(2.6, 2.85);
  upper.bezierCurveTo(0.8, 2.6, -0.8, 0.8, -2.8, 0.7);               // under the arch
  upper.closePath();
  const skinShoe = M.glaze(0xf4ece4, {roughness: 0.3, map: M.marble.map});
  const black = M.glaze(0x14101a, {roughness: 0.18});
  cut(upper, 2.3, skinShoe, 0.35);
  const sole = new THREE.Shape();
  sole.moveTo(-5.9, 0.75);
  sole.quadraticCurveTo(-6.1, 0.1, -4.8, 0);
  sole.lineTo(-2.7, 0);
  sole.bezierCurveTo(-0.6, 0.15, 0.9, 2.1, 2.7, 2.3);
  sole.lineTo(5, 2.4);
  sole.lineTo(4.95, 2.95);
  sole.lineTo(2.6, 2.85);
  sole.bezierCurveTo(0.8, 2.6, -0.8, 0.8, -2.8, 0.7);
  sole.closePath();
  cut(sole, 2.75, black, 0.14);
  const heel = new THREE.Shape([[2.9, 2.35], [5, 2.45], [4.7, 0.9], [4.75, 0], [3.95, 0], [3.95, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)));
  cut(heel, 1.3, black, 0.14);
  const face = 2.3 / 2 + 0.38;
  // the open front of the shaft, its tongue, eyelets on both sides of it, and the lace crossing from one to the other
  const tongue = new THREE.Shape([[0.15, 5], [1.15, 5.2], [1.3, 10.1], [0.25, 10.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  mesh(new THREE.ShapeGeometry(tongue), M.soft(0xe89ab0), [0, 0, face + 0.02], shoe);
  const holes = Array.from({length: 6}, (_, n) => [V(0.12 + Math.sin(n * 0.5) * 0.08, 5.3 + n * 0.9, face + 0.08), V(1.45, 5.55 + n * 0.9, face + 0.08)]);
  holes.forEach(([a, b], n) => {
    for (const spot of [a, b]) mesh(new THREE.TorusGeometry(0.2, 0.075, 10, 24), M.gold, spot.toArray(), shoe);
    if (n) for (const [from, to] of [[holes[n - 1][0], b], [holes[n - 1][1], a]]) {
      shoe.add(kit.tube([from, from.clone().lerp(to, 0.5).add(V(0, 0, 0.22)), to], 0.085, black, 16));
    }
  });
  // the bow with two loose ends
  for (const side of [-1, 1]) {
    const knot = V(0.8, 10.1, face + 0.2);
    shoe.add(kit.tube([knot, knot.clone().add(V(side * 1.2, 0.7, 0.2)), knot.clone().add(V(side * 1.5, -0.1, 0.25)), knot], 0.1, black, 40),
      kit.tube([knot, knot.clone().add(V(side * 0.7, -0.8, 0.35)), knot.clone().add(V(side * 1.15, -2, 0.2))], 0.09, black, 24));
  }
  // a gold rim round the top and a seam round the toe cap and the heel
  shoe.add(kit.tube([V(-0.1, 10.45, face - 0.2), V(2.2, 9.85, face), V(4.45, 10.6, face - 0.2)], 0.17, M.gold, 30),
    kit.tube([V(-3.9, 0.85, face), V(-3.5, 1.9, face), V(-4.1, 2.7, face - 0.2)], 0.07, M.gold, 20),
    kit.tube([V(3, 2.95, face), V(2.9, 4.1, face), V(4.4, 5, face - 0.1)], 0.07, M.gold, 20));
  one.add(shoe);

  const gum = new THREE.MeshPhysicalMaterial({color: 0xf0609a, roughness: 0.28, clearcoat: 1, sheen: 0.6, sheenColor: new THREE.Color(0xffc0d8), emissive: 0x3a0818});
  ball(1, gum, [-3.6, 0.3, 0.4], one, [2.6, 0.55, 1.8]);
  const strands = [[-0.7, 0.3], [0.2, -0.5], [0.8, 0.6], [-0.1, 0.1]].map(([dx, dz]) => {
    const strand = mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 24, true), gum, null, one);
    strand.userData = {dx, dz, rest: strand.geometry.attributes.position.array.slice()};
    return strand;
  });

  // the bubble: clear in its middle, deep pink at its rim, with two soft shines
  const skin = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.FrontSide, uniforms: {clock: {value: 0}},
    vertexShader: `uniform float clock; varying vec3 n; varying vec3 away; varying vec3 at;
      void main() { at = position; vec3 p = position * (1.0 + 0.02 * sin(position.x * 7.0 + clock * 5.0) * sin(position.y * 6.0 - clock * 4.0));
        vec4 v = modelViewMatrix * vec4(p, 1.0); n = normalize(normalMatrix * normal); away = -v.xyz; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float clock; varying vec3 n; varying vec3 away; varying vec3 at;
      void main() { vec3 N = normalize(n); float face = abs(dot(N, normalize(away))); float rim = pow(1.0 - face, 1.7);
        float shine = pow(max(dot(N, normalize(vec3(-0.5, 0.65, 0.57))), 0.0), 60.0) + 0.5 * pow(max(dot(N, normalize(vec3(0.7, -0.2, 0.68))), 0.0), 40.0);
        float film = sin(at.y * 9.0 + sin(at.x * 5.0 + clock) * 2.0) * 0.5 + 0.5;
        vec3 c = mix(vec3(0.95, 0.42, 0.65), vec3(0.72, 0.1, 0.42), rim) + vec3(0.12, 0.05, 0.16) * film + vec3(shine);
        gl_FragColor = vec4(c, clamp(0.16 + rim * 0.8 + shine + film * 0.05, 0.0, 0.95)); }`});
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 72), skin);
  bubble.renderOrder = 4;
  one.add(bubble);
  // one stroke on the bubble, built on a ball of radius 1 and grown with it
  const R = 19;
  const writing = buildStroke(Array.from({length: 22}, (_, n) => {
    const a = -0.85 + n / 21 * 1.7;
    const b = 0.14 + Math.sin(n / 21 * Math.PI * 4) * 0.22;
    return V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(R * 1.025);
  }), {normal: (spot) => spot, wide: 2.6, thick: 0.35, seed: 4});
  writing.renderOrder = 5;
  one.add(writing);

  // a strand of gum: thick where it sticks, hair-thin in its sag
  const strandMesh = (from, to, sag, thick) => {
    const curve = new THREE.QuadraticBezierCurve3(from, from.clone().lerp(to, 0.5).add(V(0, -sag * 2, 0)), to);
    const geometry = new THREE.TubeGeometry(curve, 40, 1, 7, false);
    const at = geometry.attributes.position;
    for (let n = 0; n < at.count; n += 1) {
      const u = Math.floor(n / 8) / 40;
      const centre = curve.getPointAt(u);
      const by = thick * (0.16 + 1.6 * Math.abs(2 * u - 1) ** 4 + 0.35 * Math.max(0, Math.sin(u * 23 + thick * 90)) ** 6);
      at.setXYZ(n, centre.x + (at.getX(n) - centre.x) * by, centre.y + (at.getY(n) - centre.y) * by, centre.z + (at.getZ(n) - centre.z) * by);
    }
    geometry.computeVertexNormals();
    return mesh(geometry, gum, null, one);
  };
  // the flying shreds, soft and curling
  const threads = Array.from({length: 260}, () => {
    const [a, b] = [random() * 6.28, Math.acos(random() * 1.7 - 0.7)];
    const dir = V(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a));
    const sideways = V(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const long = 1.5 + random() * 3.5;
    const thread = strandMesh(sideways.clone().multiplyScalar(long), sideways.clone().multiplyScalar(-long), random() * 1.4, 0.05 + random() * 0.09);
    thread.userData = {dir, speed: 0.7 + random() * 0.6, spin: random() * 6};
    return thread;
  });
  // and the web it leaves: long sagging strands from thing to thing, over the whole hall
  const tops = [[-19, 22, -9], [18, 22, -11], [-25, 22, 6], [-10, 6.5, -12], [11, 6.5, -6], [-6, 15, -15], [7, 13, -15], [25, 11, -4], [-30, 30, -10], [30, 28, 4], [0, 34, -16], [-14, 0.3, 8], [15, 0.3, 6], [3, 0.3, -8], [-28, 12, -17], [28, 18, -17]];
  const web = Array.from({length: 74}, () => {
    const from = V(...tops[Math.floor(random() * tops.length)]);
    const to = V(...tops[Math.floor(random() * tops.length)]);
    if (from.distanceTo(to) < 6) to.add(V((random() - 0.5) * 30, random() * 12, random() * 6));
    const strand = strandMesh(from, to, 1.5 + random() * 6, 0.07 + random() * 0.14);
    const hang = from.clone().lerp(to, 0.5);
    const along = new THREE.QuadraticBezierCurve3(from, hang.setY(hang.y - 8), to).getPoints(24);
    strand.userData = {when: random() * 0.7, high: (from.y + to.y) / 2, along};
    return strand;
  });
  // lumps that hang and drip on the things
  const lump = new THREE.SphereGeometry(1, 32, 24);
  for (let n = 0; n < lump.attributes.position.count; n += 1) {
    const p = V(0, 0, 0).fromBufferAttribute(lump.attributes.position, n);
    p.multiplyScalar(1 + 0.3 * Math.sin(p.x * 5 + 1) * Math.sin(p.y * 4) * Math.sin(p.z * 6 + 2));
    if (p.y < -0.4) p.y -= Math.max(0, Math.sin(p.x * 9) * Math.sin(p.z * 8)) * 2.6;
    lump.attributes.position.setXYZ(n, p.x, p.y, p.z);
  }
  lump.computeVertexNormals();
  const rags = Array.from({length: 24}, (_, n) => {
    const rag = mesh(lump, gum, null, one);
    const about = tops[n % 8];
    rag.userData = {x: about[0] + (random() - 0.5) * 2.5, y: about[1] * (0.55 + random() * 0.45), z: about[2] + 1 + random() * 1.5, size: 0.35 + random() * 0.8, when: random() * 0.5};
    return rag;
  });

  const tip = newTip();
  const bent = new THREE.Matrix4();
  const BURST = 9.4;
  return {group: one, update(v, s) {
    const pull = smooth(0.4, 2.8, v);
    shoe.position.set(0, pull * 6.5 + Math.sin(v * 6) * 0.1, 0);
    shoe.rotation.z = -pull * 0.16;
    const gone = smooth(3.0, 4.6, v);
    shoe.position.x = gone * -18;
    shoe.position.z = gone * 8;
    shoe.visible = v < 11.2;                                                   // the close look at the far corner is past it
    for (const strand of strands) {
      const {dx, dz, rest} = strand.userData;
      strand.visible = v > 0.4 && v < 3.6;
      // from the puddle to the ball of the foot, which rises as the boot tips on its heel
      const from = V(-3.6 + dx, 0.5, 0.4 + dz);
      const to = V(-3.6 + dx * 1.4, shoe.position.y + 0.6, dz);
      const at = strand.geometry.attributes.position;
      for (let n = 0; n < at.count; n += 1) {
        const k = rest[n * 3 + 1] + 0.5;
        const thin = (0.14 + 1.1 * Math.abs(2 * k - 1) ** 3) * (1 - gone * 0.7) * (1 - Math.abs(dx) * 0.5);
        at.setXYZ(n, mix(from.x, to.x, k) + rest[n * 3] * thin + Math.sin(k * Math.PI) * Math.sin(v * 7 + dx * 9) * 0.3, mix(from.y, to.y, k) - Math.sin(k * Math.PI) * dz, mix(from.z, to.z, k) + rest[n * 3 + 2] * thin);
      }
      at.needsUpdate = true;
      strand.geometry.computeVertexNormals();
    }
    // the bubble grows in pushes, one a beat
    const beats = (v - 2.9) / 0.406;
    const pushed = (Math.floor(beats) + smooth(0, 0.6, beats % 1)) * 0.406 + 2.9;
    const grown = smooth(2.9, 8.2, pushed);
    const radius = v < 2.9 ? 0.001 : mix(1.2, R, grown ** 1.25) + (v > 8.2 ? Math.sin(v * 17) * 0.2 : 0);
    bubble.visible = v > 2.9 && v < BURST;
    bubble.position.set(0, radius * 0.93 + 0.4, -1);
    bubble.scale.setScalar(radius);
    skin.uniforms.clock.value = v;
    writing.position.copy(bubble.position);
    writing.scale.setScalar(radius / R);
    const share = clamp((v - 8.1) / 1.25);
    writing.draw(v < BURST ? share : 0);
    // what the bubble holds is bent out of its shape, and stays bent
    const bend = smooth(4.2, BURST, v) - smooth(BURST, BURST + 0.6, v) * 0.45;
    for (const {thing, x, z, turn, seed} of things) {
      const lean = Math.sign(x || 1) * bend;
      thing.position.set(x * (1 - bend * 0.14), bend * (1.4 + Math.sin(seed)) * 2.2, z * (1 - bend * 0.1));
      thing.rotation.set(Math.sin(seed * 2) * bend * 0.16, turn + bend * Math.sin(seed) * 0.4, lean * 0.2);
      thing.scale.set(1 + bend * 0.16, 1 - bend * 0.14 + Math.sin(v * 8 + seed) * 0.02 * bend, 1);
      thing.updateMatrix();
      thing.matrix.multiply(bent.makeShear(0, 0, lean * 0.3, 0, 0, 0));
      thing.matrixWorldNeedsUpdate = true;
    }
    const past = Math.max(0, v - BURST);
    const centre = V(0, R * 0.93 + 0.4, -1);
    for (const thread of threads) {
      const {dir, speed, spin} = thread.userData;
      thread.visible = past > 0;
      const out = R * (0.55 + (1 - Math.exp(-past * 3 * speed)) * 0.75);
      thread.position.copy(centre).addScaledVector(dir, out);
      thread.position.y = Math.max(1, thread.position.y - past * past * 2.1 * speed);
      thread.rotation.set(spin * 0.2 + past * 0.5, spin, past * 0.6 * (speed - 1));
      thread.visible = past > 0 && past < 2.6;
      thread.scale.setScalar(clamp(2.6 - past));
    }
    for (const strand of web) {
      const {when, high} = strand.userData;
      const age = past - 0.35 - when;
      strand.visible = age > 0;
      // it settles and sways
      strand.position.set(Math.sin(v * 2 + when * 9) * 0.25, Math.exp(-Math.max(0, age) * 2.5) * high * 0.5, 0);
    }
    for (const rag of rags) {
      const {x, y, z, size, when} = rag.userData;
      const age = past - when;
      rag.visible = age > 0;
      rag.position.set(x, Math.max(0.3, y - age * 0.8), z);
      rag.scale.set(size, size * (0.6 + Math.min(1.5, age) * 0.35), size * 0.7);
    }

    writing.tipAt(share, tip);
    tip.spot.multiplyScalar(radius / R).add(writing.position);
    if (v < 8.1) {
      tip.spot.set(mix(15, -15, clamp((v - 4) / 4)), 13 + Math.sin(v * 2) * 2, 17);
      tip.spot.lerp(V(9, 4, 8), 1 - smooth(3.4, 4.6, v));
      tip.up.set(0, 0.6, 0.8).normalize();
      tip.way.set(-1, 0, 0);
    }
    if (v > BURST) tip.spot.lerp(V(-16, 24, 8), smooth(BURST, BURST + 1, v));
    let camera = cameraAt([[0, [-4, 6, 27], [-0.8, 5.5, 0]], [2.9, [-1, 10, 31], [-0.8, 8.5, 0]], [2.9, [2, 6, 18], [0, 6, 0]],[6.4, [0, 17, 37], [0, 15, -3]], [8.1, [0, 17, 39], [0, 16, -3]]], v);
    if (v >= 8.1 && v < BURST) camera = [tip.spot.clone().add(V(6, 1, 17)), tip.spot.clone().add(V(0, -1, 0))];
    if (v >= BURST) camera = cameraAt([[BURST, [0, 17, 39], [0, 16, -3]], [11.2, [3, 14, 36], [0, 13, -3]], [11.2, [-17, 9, 9], [-12, 9, -10]], [13, [-6, 7, 8], [-10, 8, -10]]], v);
    // no strand lies across the lens (the narrow picture stands further back)
    const eye = isTall ? camera[1].clone().lerp(camera[0], 1.3) : camera[0];
    for (const strand of web) if (strand.userData.along.some((p) => p.distanceTo(eye) < 8)) strand.visible = false;
    return {sky: 0xf2dfe8, camera, tip, spin: 0, scale: 1, star: v > 3.6 && v < BURST + 1.2, lean: v < 8.1 ? 0 : -0.6};
  }};
}

// ---- the city ----
export function buildCityEvent({scene, kit, random}) {
  const {M, group, mesh, ball} = kit;
  const one = new THREE.Group();
  scene.add(one);
  // laid stones in rings, each its own length and shade
  const PAVED = 80;
  const map = canvas(2048, 2048, (pen) => {
    const per = 1024 / PAVED;
    pen.fillStyle = "#96848a";
    pen.fillRect(0, 0, 2048, 2048);
    for (let r = 0.6; r < PAVED; r += 1.15) {
      for (let a = random(); a < 6.28 + 0.01;) {
        const long = Math.min(6.28 - a + 0.02, (1.1 + random() * 1.5) / r);
        const shade = random();
        pen.strokeStyle = `rgb(${200 + shade * 40},${186 + shade * 40},${180 + shade * 38})`;
        pen.lineWidth = per * (0.92 + random() * 0.1);
        pen.beginPath();
        pen.arc(1024, 1024, r * per, a + 0.07 / r, a + long - 0.07 / r);
        pen.stroke();
        a += long;
      }
    }
  });
  const ground = new THREE.MeshPhysicalMaterial({color: 0xf2e9e6, map, roughness: 0.55, clearcoat: 0.25, envMapIntensity: 0.55});
  mesh(new THREE.CircleGeometry(PAVED, 128).rotateX(-Math.PI / 2), ground, null, one);
  const outer = new THREE.MeshStandardMaterial({color: 0xbcaab0, roughness: 0.9});
  mesh(new THREE.CircleGeometry(190, 96).rotateX(-Math.PI / 2), outer, [0, -0.06, 0], one);
  // the lipstick's ride, round and across the city
  const ride = new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, n) => {
    const a = n * 0.55;
    const r = 34 - n * 0.68 + Math.sin(n * 1.9) * 4;
    return V(Math.cos(a) * r, 0, Math.sin(a) * r * 0.85);
  }));
  const samples = ride.getSpacedPoints(300);

  // the city's own paints, since they turn dark with the evening
  const white = M.glaze(0xf8f5f2, {roughness: 0.3});
  const roofs = [M.pink, M.mint, M.blue, M.butter, M.lilac, M.white].map((paint) => paint.clone());
  const dayColours = [white, ...roofs].map((paint) => paint.color.clone());
  const duskColours = [0x4a3c96, 0x8a2478, 0x1a6a78, 0x2a3c9a, 0x8a5a30, 0x5a2a9a, 0x5a4aa8].map((c) => new THREE.Color(c));
  const stonework = M.glaze(0xc9a8a4, {roughness: 0.5});
  const glass = M.glaze(0x36486e, {roughness: 0.08, emissive: 0xffc060, emissiveIntensity: 0});
  const globe = new THREE.MeshStandardMaterial({color: 0xfff4d8, emissive: 0xffd080, emissiveIntensity: 0.15, roughness: 0.2});

  // the parts of one house, gathered by paint and made one piece each
  const gather = () => {
    const lists = new Map();
    const add = (paint, geometry, x = 0, y = 0, z = 0, turn = 0, tilt = 0) => {
      const part = geometry.index ? geometry.toNonIndexed() : geometry;
      if (tilt) part.rotateZ(tilt);
      part.rotateY(turn).translate(x, y, z);
      if (!lists.has(paint)) lists.set(paint, []);
      lists.get(paint).push(part);
    };
    const build = () => {
      const thing = new THREE.Group();
      for (const [paint, list] of lists) mesh(mergeGeometries(list), paint, null, thing);
      return thing;
    };
    return {add, build};
  };
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const turnedShape = (profile, round) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), round);
  // a window in a wall that looks along `turn`, its middle at (x, y, z): frame, glass, a sill and a bar
  const window_ = (add, x, y, z, turn, wide = 0.42, high = 0.62) => {
    const out = (d) => [x + Math.sin(turn) * d, z + Math.cos(turn) * d];
    for (const [paint, sx, sy, sz, dy, d] of [[stonework, wide + 0.16, high + 0.16, 0.08, 0, 0.01], [glass, wide, high, 0.08, 0, 0.04], [white, 0.05, high, 0.04, 0, 0.09],
      [stonework, wide + 0.3, 0.1, 0.2, -high / 2 - 0.1, 0.08]]) {
      const [px, pz] = out(d);
      add(paint, box(sx, sy, sz), px, y + dy, pz, turn);
    }
  };

  const houses = [];
  const house = (kind, w, h, roof) => {
    const {add, build} = gather();
    if (kind === 0) {                                                       // a round tower with a dome and a gallery
      add(white, turnedShape([[0, 0], [w, 0], [w * 0.9, h], [w * 1.14, h + 0.16], [w * 1.14, h + 0.34], [0, h + 0.34]], 28));
      add(roof, turnedShape([[w * 0.98, h + 0.3], [w * 1.04, h + 0.3 + w * 0.55], [w * 0.56, h + 0.3 + w * 1.15], [0.1, h + 0.3 + w * 1.4], [0.07, h + w * 2.2], [0, h + w * 2.2]], 28));
      for (let y = 0.85, row = 0; y < h - 0.4; y += 1.25, row += 1) {
        const r = w * (1 - 0.1 * y / h);
        for (let n = 0; n < 6; n += 1) {
          const a = n / 6 * 6.28 + row * 0.5;
          window_(add, Math.sin(a) * r, y, Math.cos(a) * r, a, 0.34, 0.56);
        }
      }
      const ledge = Math.min(h - 0.5, 2.6);
      add(stonework, turnedShape([[0, ledge - 0.14], [w * 1.34, ledge - 0.04], [w * 1.34, ledge + 0.06], [0, ledge + 0.06]], 28));
      add(stonework, new THREE.TorusGeometry(w * 1.3, 0.045, 6, 40).rotateX(Math.PI / 2), 0, ledge + 0.48);
      for (let n = 0; n < 18; n += 1) add(stonework, box(0.05, 0.45, 0.05), Math.sin(n / 18 * 6.28) * w * 1.3, ledge + 0.26, Math.cos(n / 18 * 6.28) * w * 1.3);
    } else if (kind === 1) {                                                // a gabled house with a balcony, an outer stair and a chimney
      const shape = new THREE.Shape([[-w, 0], [w, 0], [w, h * 0.68], [0, h], [-w, h * 0.68]].map(([x, y]) => new THREE.Vector2(x, y)));
      add(white, new THREE.ExtrudeGeometry(shape, {depth: w * 1.8, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1}), 0, 0, -w * 0.9);
      for (const side of [-1, 1]) add(roof, box(Math.hypot(w, h * 0.32) + 0.3, 0.18, w * 2.15), side * w * 0.53, h * 0.855, 0, 0, -side * Math.atan2(h * 0.32, w));
      add(stonework, box(0.34, 1.1, 0.34), -w * 0.5, h * 0.93, -w * 0.3);
      add(roof, box(0.48, 0.16, 0.48), -w * 0.5, h * 0.93 + 0.6, -w * 0.3);
      const front = w * 0.97;
      for (let y = 0.8; y < h * 0.68 - 0.3; y += 1.1) {
        for (const x of [-0.45, 0.45]) window_(add, x * w * 1.1, y, front, 0);
        for (const side of [-1, 1]) window_(add, side * (w + 0.07), y, 0, side * Math.PI / 2);
      }
      const high = Math.min(1.45, h * 0.45);
      add(stonework, box(w * 1.1, 0.12, 0.7), w * 0.45, high, front + 0.3);
      add(stonework, box(w * 1.1, 0.07, 0.07), w * 0.45, high + 0.46, front + 0.62);
      for (let n = 0; n <= 6; n += 1) add(stonework, box(0.05, 0.45, 0.05), -w * 0.1 + n * w * 1.1 / 6, high + 0.25, front + 0.62);
      for (let n = 0; n < 7; n += 1) add(stonework, box(w * 0.14, high * (n + 1) / 7, 0.55), -w * 1.03 + n * w * 0.14, high * (n + 1) / 14, front + 0.34);
    } else {                                                                // a hall with arched windows under a half ball, on round steps
      for (let n = 0; n < 3; n += 1) add(stonework, turnedShape([[0, n * 0.16], [w * 1.75 - n * 0.14, n * 0.16], [w * 1.75 - n * 0.14, n * 0.16 + 0.16], [0, n * 0.16 + 0.16]], 32));
      add(white, turnedShape([[0, 0.45], [w * 1.3, 0.45], [w * 1.3, h * 0.62], [w * 1.46, h * 0.66], [w * 1.2, h * 0.7], [0, h * 0.7]], 32));
      add(roof, new THREE.SphereGeometry(w * 1.18, 32, 16, 0, 6.29, 0, Math.PI / 2).scale(1, 0.9, 1), 0, h * 0.7);
      add(stonework, turnedShape([[0.34, 0], [0.34, 0.45], [0, 0.6]], 12), 0, h * 0.7 + w * 1.02);
      for (let n = 0; n < 8; n += 1) {
        const a = n / 8 * 6.28;
        const tall = Math.max(0.5, h * 0.62 - 1.3);
        window_(add, Math.sin(a) * w * 1.3, 0.75 + tall / 2, Math.cos(a) * w * 1.3, a, 0.36, tall);
        add(glass, new THREE.CircleGeometry(0.18, 16, 0, Math.PI), Math.sin(a) * (w * 1.3 + 0.09), 0.75 + tall, Math.cos(a) * (w * 1.3 + 0.09), a);
      }
    }
    return build();
  };
  const placed = [];
  for (let tries = 0; tries < 2600 && houses.length < 170; tries += 1) {
    const [a, r] = [random() * 6.28, 4 + Math.sqrt(random()) * 44];
    const spot = V(Math.cos(a) * r, 0, Math.sin(a) * r * 0.85);
    const w = 0.75 + random() * 0.65;
    let [near, at] = [99, 0];
    let street_ = spot;
    samples.forEach((p, n) => { const d = p.distanceTo(spot); if (d < near) [near, at, street_] = [d, n / 300, p]; });
    if (near < w * 1.5 + 2.2 || placed.some(([p, q]) => p.distanceTo(spot) < (q + w) * 1.5)) continue;
    placed.push([spot, w]);
    const thing = house(Math.floor(random() * 3), w, 2.4 + random() ** 2 * 5, roofs[Math.floor(random() * roofs.length)]);
    thing.position.copy(spot);
    thing.rotation.y = Math.atan2(street_.x - spot.x, street_.z - spot.z);      // its front to the street
    one.add(thing);
    houses.push({thing, at, seed: random() * 6});
  }

  // kerbs, lamps and trees along the streets, and trees wherever room is left
  const furniture = [];
  const set = (thing, spot, at) => {
    thing.position.copy(spot);
    one.add(thing);
    furniture.push({thing, at, seed: random() * 6});
  };
  const lampPost = () => {
    const {add, build} = gather();
    add(stonework, turnedShape([[0, 0], [0.26, 0], [0.2, 0.18], [0.07, 0.3], [0.055, 2.3], [0.13, 2.36], [0, 2.4]], 10));
    add(globe, new THREE.SphereGeometry(0.25, 14, 10), 0, 2.62);
    add(stonework, turnedShape([[0.2, 0], [0.04, 0.16], [0, 0.26]], 10), 0, 2.82);
    return build();
  };
  const lump = new THREE.IcosahedronGeometry(1, 3);
  for (let n = 0; n < lump.attributes.position.count; n += 1) {
    const p = V(0, 0, 0).fromBufferAttribute(lump.attributes.position, n);
    p.multiplyScalar(1 + 0.16 * Math.sin(p.x * 7) * Math.sin(p.y * 6 + 1) * Math.sin(p.z * 8));
    lump.attributes.position.setXYZ(n, p.x, p.y, p.z);
  }
  lump.computeVertexNormals();
  const leaves = [0x6faa84, 0x8abc76, 0x5a9a90].map((c) => new THREE.MeshStandardMaterial({color: c, roughness: 0.75, flatShading: true}));
  const trunk = new THREE.MeshStandardMaterial({color: 0x8a6a62, roughness: 0.8});
  const tree = (size, paint) => {
    const thing = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.1, 8), trunk, [0, 0.55, 0], thing);
    for (const [x, y, z, r] of [[0, 1.55, 0, 0.72], [0.32, 1.25, 0.12, 0.46], [-0.3, 1.3, -0.1, 0.5]]) mesh(lump, paint, [x, y, z], thing).scale.setScalar(r);
    thing.scale.setScalar(size);
    thing.userData.size = size;
    return thing;
  };
  for (const side of [-1, 1]) {
    const edge = samples.map((p, n) => {
      const way = samples[Math.min(300, n + 1)].clone().sub(samples[Math.max(0, n - 1)]).normalize();
      return p.clone().addScaledVector(V(-way.z, 0, way.x), side * 1.65).setY(0.06);
    });
    one.add(kit.tube(edge.filter((_, n) => !(n % 3)), 0.13, stonework, 500));
    for (let n = side > 0 ? 3 : 8; n < 300; n += 9) {
      const way = samples[n + 1].clone().sub(samples[n]).normalize();
      const spot = samples[n].clone().addScaledVector(V(-way.z, 0, way.x), side * 2.1);
      if (n % 2) set(lampPost(), spot, n / 300);
      else set(tree(0.75, leaves[n % 3]), spot, n / 300);
    }
  }
  for (let tries = 0; tries < 900 && furniture.length < 190; tries += 1) {
    const [a, r] = [random() * 6.28, Math.sqrt(random()) * 50];
    const spot = V(Math.cos(a) * r, 0, Math.sin(a) * r * 0.85);
    let [near, at] = [99, 0];
    samples.forEach((p, n) => { const d = p.distanceTo(spot); if (d < near) [near, at] = [d, n / 300]; });
    if (near < 3 || placed.some(([p, q]) => p.distanceTo(spot) < q * 1.8 + 0.9)) continue;
    placed.push([spot, 0.5]);
    set(tree(0.7 + random() * 0.7, leaves[tries % 3]), spot, at);
  }
  // a ring of hills of roofs far off, so that the city has no bare edge
  for (let n = 0; n < 90; n += 1) {
    const a = n / 90 * 6.28;
    const thing = house(n % 3, 2.4 + random() * 2, 4 + random() * 9, roofs[n % 6]);
    thing.position.set(Math.cos(a) * (62 + random() * 16), 0, Math.sin(a) * (58 + random() * 14));
    one.add(thing);
  }
  const street = buildStroke(samples.filter((_, n) => !(n % 3)).map((p) => p.clone()), {normal: () => UP, wide: 2.6, thick: 0.22, seed: 2});
  one.add(street);
  const river = buildStroke([V(-60, 0.05, 14), V(-34, 0.05, 6), V(-16, 0.05, 17), V(4, 0.05, 9), V(20, 0.05, 22), V(44, 0.05, 12), V(70, 0.05, 20)], {normal: () => UP, wide: 5, thick: 0.12, seed: 9});
  one.add(river);
  const moon = ball(5, new THREE.MeshStandardMaterial({color: 0xfdf6e8, emissive: 0x8a7a66, roughness: 0.9}), [17, 29, -45], one);
  const halo = buildStroke(Array.from({length: 30}, (_, n) => {
    const a = 2 + n / 29 * 6.6;
    return V(17 + Math.cos(a) * 7.2, 29 + Math.sin(a) * 7.2, -44);
  }), {wide: 1.9, thick: 0.3, seed: 3, isRibbon: true});
  const sky = buildStroke([V(-62, 8, -38), V(-40, 30, -48), V(-14, 26, -54), V(6, 42, -56), V(30, 36, -52), V(62, 18, -40)], {wide: 8.5, thick: 0.5, seed: 5, isRibbon: true});
  one.add(halo, sky);

  // the neon: signs in three colours, and their long reflections in the wet road
  const night = new THREE.Group();
  one.add(night);
  const colours = [0x20e8ff, 0xff2aa8, 0xffd030, 0x8a50ff];
  const neon = colours.map((c) => new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(1.15)}));
  const soft = document.createElement("canvas");
  Object.assign(soft, {width: 64, height: 256});
  const pen = soft.getContext("2d");
  for (let y = 0; y < 256; y += 4) {
    const fade = pen.createLinearGradient(0, 0, 64, 0);
    const bright = Math.sin(y / 256 * Math.PI) * (0.55 + 0.45 * random());
    for (const [at, a] of [[0, 0], [0.5, bright], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${a})`);
    pen.fillStyle = fade;
    pen.fillRect(random() * 10 - 5, y, 64, 3);
  }
  const smear = new THREE.CanvasTexture(soft);
  const streak = colours.map((c) => new THREE.MeshBasicMaterial({color: c, map: smear, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending}));
  houses.forEach(({thing}, n) => {
    if (n % 2) return;
    const p = thing.position;
    const k = (n / 2) % 4;
    mesh(new THREE.TorusGeometry(1.05 + (n % 3) * 0.2, 0.09, 8, 40, n % 3 ? Math.PI * 2 : Math.PI), neon[k], [p.x, 1.5 + (n % 5) * 0.45, p.z], night).rotation.y = Math.atan2(-p.x, -p.z);
  });
  // arches of neon over the road, and their long light lying in the wet of it
  for (let n = 4; n < 296; n += 6) {
    const [p, q] = [samples[n], samples[n + 3]];
    const way = q.clone().sub(p).normalize();
    const k = Math.floor(n / 6) % 4;
    mesh(new THREE.TorusGeometry(2.5, 0.11, 8, 48, Math.PI), neon[k], [p.x, 0.3, p.z], night).rotation.y = Math.atan2(way.x, way.z);
    for (const side of [-1, 1]) {
      const spot = p.clone().addScaledVector(V(-way.z, 0, way.x), side * 1.2);
      const lying = mesh(new THREE.PlaneGeometry(1.1, 4.6), streak[(k + (side > 0 ? 1 : 0)) % 4], [spot.x, 0.45, spot.z], night);
      lying.rotation.set(-Math.PI / 2, 0, Math.atan2(way.x, way.z));
      lying.castShadow = false;
    }
  }

  const tip = newTip();
  const day = new THREE.Color(0xbcd4f4);
  const dusk = new THREE.Color(0x5a34b0);
  const colour = new THREE.Color();
  return {group: one, update(v, s) {
    // part of the ride is done when we come in, so that the city stands there
    const run = mix(0.13, 1, clamp(v / 7.7));
    street.draw(run + Math.max(0, v - 7.7) * 0.2);
    river.draw(smooth(2.5, 5, v));
    halo.draw(smooth(7.0, 8.1, v));
    sky.draw(smooth(8.2, 9.8, v));
    moon.visible = v > 5.5;
    moon.position.y = 29 - (1 - smooth(5.5, 7, v)) * 12;
    halo.visible = halo.visible && v > 7;
    const turned = smooth(9.9, 10.6, v);
    night.visible = v > 10.1;
    night.scale.y = 1 + s.kick * 0.1;
    ground.color.setHex(0xf2e9e6).lerp(new THREE.Color(0x6a4cc0), turned);
    ground.roughness = mix(0.55, 0.14, turned);
    colour.copy(day).lerp(dusk, turned);
    [white, ...roofs].forEach((paint, n) => paint.color.copy(dayColours[n]).lerp(duskColours[n], turned));
    stonework.color.setHex(0xc9a8a4).lerp(new THREE.Color(0x4a3470), turned);
    outer.color.setHex(0xbcaab0).lerp(new THREE.Color(0x1c1040), turned);
    leaves.forEach((paint, n) => paint.color.setHex([0x6faa84, 0x8abc76, 0x5a9a90][n]).lerp(new THREE.Color([0x1c4a60, 0x2a3c70, 0x241c5a][n]), turned));
    glass.emissiveIntensity =smooth(10.2, 10.6, v) * 0.95;
    globe.emissiveIntensity = 0.15 + turned * 0.95;
    for (const list of [houses, furniture]) {
      for (const {thing, at, seed} of list) {
        // the paint runs ahead of the ride, until the whole town stands
        const past = (run - at) * 7.2 + 0.45 + smooth(2, 4.6, v) * 6.5;
        const up = past <= 0 ? 0 : 1 - Math.exp(-past * 5) * Math.cos(past * 9);
        thing.visible = up > 0.01;
        const size = thing.userData.size ?? 1;
        thing.scale.set(size, size * up * (1 + (seed > 3 ? s.kick : s.snare) * 0.09), size);
      }
    }
    alongTip(ride, run, tip);
    if (v > 6.9) tip.spot.lerp(V(17 + Math.cos(2 + clamp((v - 7) / 1.1) * 6.6) * 7.2, 29 + Math.sin(2 + clamp((v - 7) / 1.1) * 6.6) * 7.2, -42), smooth(6.9, 7.2, v));
    if (v > 8.1) {
      const spot = V(0, 0, 0);
      sky.tipAt(smooth(8.2, 9.8, v), {spot, way: tip.way, up: tip.up});
      tip.spot.lerp(spot, smooth(8.0, 8.4, v));
    }
    if (v > 6.9) tip.up.set(0, 0.35, 0.94);
    else tip.up.copy(UP);
    const here = ride.getPointAt(clamp(run, 0, 0.999));
    const before = ride.getPointAt(clamp(run - 0.045, 0, 0.999));
    let camera = cameraAt([[0, [14, 13, -4], [37, 2, 8]], [2.2, [9, 18, 2], [31, 2, 14]]], v);
    if (v >= 2.2 && v < 4.4) camera = [before.clone().add(V(0, 9, 0)).addScaledVector(before.clone().setY(0).normalize(), 9), here.clone().add(V(0, 4, 0))];
    if (v >= 4.4) camera = cameraAt([[4.4, [4, 54, 50], [0, 0, -4]], [6.9, [-10, 34, 56], [0, 8, -12]], [8.1, [0, 18, 50], [6, 22, -36]], [9.8, [0, 14, 56], [0, 22, -40]]], v);
    if (v >= 10) {
      // down into the wet street
      const at = clamp(0.3 + (v - 10) * 0.035, 0, 0.99);
      const spot = ride.getPointAt(at);
      const ahead = ride.getPointAt(clamp(at + 0.045, 0, 0.999));
      camera = [spot.add(V(0, mix(13, 9.5, smooth(10, 13, v)), 0)), ahead.clone().add(V(0, 1.6, 0))];
      tip.spot.copy(ahead).add(V(0, 0.2, 0));
      tip.way.copy(ahead).sub(spot).setY(0).normalize();
      tip.up.copy(UP);
    }
    return {sky: colour.getHex(), camera, tip, spin: 0, scale: 1.7, star: v > 0.4, lean: v > 6.9 && v < 10 ? -0.4 : -0.7, night: turned};
  }};
}
