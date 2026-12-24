// The white army: pawn, tower, bishop, horse and king of polished marble with gold rims, as high as churches. Each comes
// whole, broken (chunks that fly from a blow and a stump that stays) and as one shape for the rows far off. No sign on any.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {hash} from "./chess-mat.js";
import {buildBrokenTurned, buildTurned, fling, PAWN_SHAPE, rockGeometry} from "./chess-pawn.js";

const TAU = Math.PI * 2;
const SHAPES = {
  pawn: PAWN_SHAPE,
  rook: {profile: [[0, 0], [5.2, 0], [5.35, 0.8], [4.6, 1.6], [4.2, 2.2], [3.2, 3.4], [2.85, 8], [3.0, 13], [3.9, 14], [4.4, 14.6], [4.4, 17], [0, 17]],
    gold: [[5.34, 0.8], [3.2, 3.4], [4.42, 14.8]], cuts: [0, 4, 8.4, 12.2, 17], counts: [4, 4, 4, 4], stays: 2},
  bishop: {profile: [[0, 0], [4.4, 0], [4.5, 0.8], [3.8, 1.5], [3.6, 2.2], [2.2, 3.4], [1.5, 8], [1.3, 11.5], [2.8, 12.2], [2.8, 12.7], [1.6, 13.2], [2.4, 15], [2.5, 16.5], [1.9, 18.5], [0.8, 20], [0.35, 20.4], [0.85, 21], [0, 21.7]],
    gold: [[4.5, 0.8], [2.2, 3.4], [2.82, 12.45], [0.45, 20.35]], cuts: [0, 3.6, 8, 11.6, 16, 21.7], counts: [4, 4, 3, 3, 3], stays: 2},
  king: {profile: [[0, 0], [5, 0], [5.1, 0.9], [4.3, 1.7], [4.1, 2.4], [2.6, 3.8], [1.9, 9], [1.7, 14], [3.3, 14.9], [3.3, 15.5], [2.1, 16], [3.1, 20.5], [3.2, 21.3], [1.5, 22], [0.9, 22.8], [0, 23]],
    gold: [[5.1, 0.9], [2.6, 3.8], [3.33, 15.2], [3.15, 20.7]], cuts: [0, 4, 9.4, 14, 18.6, 23], counts: [4, 4, 4, 3, 3], stays: 1},
  knight: {profile: [[0, 0], [4.8, 0], [4.95, 0.8], [4.2, 1.6], [4.0, 2.3], [3.0, 3.2], [3.2, 4.2], [3.5, 5], [0, 5]],
    gold: [[4.95, 0.8], [3.52, 4.9]], cuts: [0, 2.6, 5], counts: [4, 4], stays: 1},
};
export const HEIGHT = {pawn: 14.2, rook: 19.4, bishop: 21.7, king: 27, knight: 19};
export const RADIUS = {pawn: 4.3, rook: 5.3, bishop: 4.5, king: 5.1, knight: 4.9};

// the tower's battlements: eight blocks round its top
const MERLONS = 8;
const merlonGeometry = () => {
  const block = new THREE.BoxGeometry(2.4, 2.4, 1.3, 1, 1, 1).translate(0, 0, 3.7), spot = block.attributes.position;
  for (let n = 0; n < spot.count; n += 1) if (spot.getZ(n) > 3.7) spot.setX(n, spot.getX(n) * 1.14);      // wider outside, as cut stone is
  block.computeVertexNormals();
  return block;
};
const merlonAt = (n) => ({angle: (n + 0.5) / MERLONS * TAU, y: 18.2});

// the horse's head, carved: its neck and its head as two outlines in the plane of its profile, so a blow can part them.
// The horse looks along +x.
const NECK = [[-2.9, 4.6], [3.0, 4.6], [3.1, 6.6], [2.2, 8.4], [1.4, 10.4], [1.7, 12.0], [-0.4, 14.6], [-3.2, 15.4], [-3.9, 13.0], [-3.9, 9.6], [-3.3, 6.8]];
const HEAD = [[1.7, 12.0], [3.0, 11.6], [5.4, 10.6], [6.6, 11.0], [6.8, 12.4], [5.6, 13.8], [3.4, 15.6], [1.8, 17.2], [1.2, 19.2], [0.3, 17.4], [-0.8, 18.8], [-1.6, 16.8], [-3.2, 15.4], [-0.4, 14.6]];
const carved = (outline, thick) => {
  const shape = new THREE.Shape();
  shape.moveTo(...outline[0]);
  shape.splineThru([...outline.slice(1), outline[0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const made = new THREE.ExtrudeGeometry(shape, {depth: thick, bevelEnabled: true, bevelSize: 0.55, bevelThickness: 0.9, bevelSegments: 5, curveSegments: 10});
  return made.translate(0, 0, -thick / 2);
};
const horseHead = (m) => {
  const head = new THREE.Group();
  const add = (parent, geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const neck = add(head, carved(NECK, 2.6), m.marble), skull = add(head, carved(HEAD, 1.9), m.marble);
  for (const side of [-1, 1]) {
    add(skull, new THREE.SphereGeometry(0.5, 20, 14), m.gold, [2.3, 14.4, side * 1.75]);                     // the eye
    add(skull, new THREE.TorusGeometry(0.72, 0.2, 8, 24), m.marble, [2.3, 14.4, side * 1.75]);
    add(skull, new THREE.TorusGeometry(0.42, 0.16, 8, 20), m.marble, [5.9, 12.3, side * 1.72]);              // the nostril
    add(skull, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[6.5, 11.3], [4.8, 11.5], [3.2, 12.4], [1.2, 14.0]].map(([x, y]) => new THREE.Vector3(x, y, side * 1.85))), 30, 0.14, 8), m.gold);
  }
  // the mane in carved locks down the back of the neck
  for (let n = 0; n < 8; n += 1) {
    const s = n / 7, x = -1.6 - Math.sin(s * 2.6) * 2.2 - s * 0.4, y = 17.0 - s * 10.4;
    add(neck, new THREE.TorusGeometry(1.1, 0.42, 8, 24, 2.6), m.marble, [x, y, 0], [0, 0, 1.4 + s * 0.9]).scale.z = 2.4;
  }
  return {head, parts: [neck, skull]};
};

const flameOfGold = (m) => {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.9, 0.2], [1.3, 1.0], [1.05, 1.9], [0.5, 2.8], [0.25, 3.4], [0, 4.0]].map(([r, y]) => new THREE.Vector2(r, y)), 32), m.gold);
  mesh.position.y = 23;
  mesh.castShadow = true;
  return mesh;
};

export const buildPiece = (m, type) => {
  const whole = buildTurned(m, SHAPES[type]);
  if (type === "rook") for (let n = 0; n < MERLONS; n += 1) {
    const block = new THREE.Mesh(merlonGeometry(), m.marble), at = merlonAt(n);
    block.position.y = at.y;
    block.rotation.y = at.angle;
    block.castShadow = true;
    whole.add(block);
  }
  if (type === "king") whole.add(flameOfGold(m));
  if (type === "knight") whole.add(horseHead(m).head);
  return whole;
};

// what sits on a turned body and flies off as its own chunk
const extras = (m, type, group) => {
  const list = [];
  const chunk = (object, middle, lift, n, rest, out) => {
    group.add(object);
    list.push({mesh: object, middle, seed: n * 7 + 3, rest, lift, out});
  };
  if (type === "rook") for (let n = 0; n < MERLONS; n += 1) {
    const at = merlonAt(n), out = new THREE.Vector3(Math.sin(at.angle), 0, Math.cos(at.angle));
    const block = new THREE.Mesh(rockGeometry(rockBall(1.5, n * 3 + 2)), m.broken);
    block.scale.set(1, 0.85, 0.6);
    block.rotation.y = at.angle;
    block.castShadow = true;
    const holder = new THREE.Group();
    holder.add(block);
    chunk(holder, new THREE.Vector3(out.x * 3.7, at.y, out.z * 3.7), 2, n, 0.7, out);
  }
  if (type === "king") {
    const holder = new THREE.Group(), flame = flameOfGold(m);
    flame.position.y = -2;
    holder.add(flame);
    chunk(holder, new THREE.Vector3(0, 25, 0), 3, 1, 1.2, new THREE.Vector3(0.3, 0, 0.9));
  }
  if (type === "knight") horseHead(m).parts.forEach((part, n) => {
    const holder = new THREE.Group(), middle = new THREE.Vector3(n ? 2.6 : -0.6, n ? 14 : 9, 0);
    part.position.sub(middle);
    holder.add(part);
    chunk(holder, middle, 1 + n, n + 11, 2.0, new THREE.Vector3(n ? 0.4 : -0.3, 0, n ? 0.8 : -0.8));
    // the raw stone where the neck tore off
    const torn = new THREE.Mesh(rockGeometry(rockBall(1.6, n)), m.broken);
    torn.position.set((n ? 1.0 : 0) - middle.x * 0.2, (n ? 12.6 : 5.4) - middle.y, 0);
    torn.scale.set(1.4, 0.7, 0.9);
    holder.add(torn);
  });
  return list;
};
// a lump of broken stone, as corners of its facets
export const rockBall = (size, seed) => {
  const ball = new THREE.IcosahedronGeometry(size, 1), spot = ball.attributes.position, list = [];
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n), y = spot.getY(n), z = spot.getZ(n), grow = 0.7 + hash(Math.round((x * 31 + y * 57 + z * 83) * 40) + seed) * 0.6;
    list.push([x * grow, y * grow, z * grow]);
  }
  return list;
};

export const buildBrokenPiece = (m, type, seed) => {
  const broken = buildBrokenTurned(m, SHAPES[type], seed), list = extras(m, type, broken.group);
  const set = (age, blow) => {
    broken.set(age, blow);
    fling(list, age, blow);
  };
  set(-1, new THREE.Vector3(1, 0, 0));
  return {group: broken.group, set};
};

// one shape of a whole piece, without its gold, for the rows that stand far off
export const farShape = (m, type) => {
  const whole = buildPiece(m, type), list = [];
  whole.updateMatrixWorld(true);
  whole.traverse((part) => {
    if (!part.isMesh || part.material !== m.marble) return;
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    list.push(geometry.applyMatrix4(part.matrixWorld));
  });
  return mergeGeometries(list);
};
