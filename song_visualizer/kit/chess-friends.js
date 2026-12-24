// Who stands with her and who only looks on: a pawn of tins, a horse of motor parts and a tower of tyres that build
// themselves from scrap, an army of rust in the last chorus, a heap of tyres for the end, and the guests (a crow, a
// dandelion, a tin can, a far lamp).
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {hash} from "./chess-mat.js";
import {clamp, smooth} from "./song.js";

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const turned = (points, sides = 40) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const tube = (points, thick, parts = 30) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), parts, thick, 8);

// a thing built of parts: each flies in from the floor round it to its place
const builder = () => {
  const group = new THREE.Group(), body = new THREE.Group(), parts = [];
  group.add(body);
  const add = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    const n = parts.length;
    parts.push({mesh, at: V(...at), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), size: V(...size),
      from: V((hash(n * 3 + 1) - 0.5) * 26, 0.6, (hash(n * 3 + 2) - 0.5) * 26), wait: hash(n * 3 + 3) * 0.3 + Math.max(0, at[1]) * 0.09});
    return mesh;
  };
  const spin = new THREE.Quaternion();
  // `age` since it began to build; `beat` 1 on a beat and falling
  const set = (age, beat) => {
    group.visible = age >= 0;
    if (!group.visible) return;
    for (const {mesh, at, turn, size, from, wait} of parts) {
      const s = smooth(wait, wait + 0.9, age);
      mesh.position.lerpVectors(from, at, s);
      mesh.position.y += Math.sin(Math.PI * s) * 7;
      mesh.quaternion.copy(spin.setFromAxisAngle(V(0.5, 0.7, 0.5).normalize(), (1 - s) * 9)).multiply(turn);
      mesh.scale.copy(size);
    }
    const up = smooth(2.6, 3, age);
    body.position.y = beat * 1.1 * up;
    body.scale.set(1 + beat * 0.03, 1 - beat * 0.06 * up, 1 + beat * 0.03);
  };
  return {group, add, set};
};

const tinPawn = (m) => {
  const one = builder();
  const can = turned([[0, 0], [2.4, 0], [2.55, 0.2], [2.4, 0.4], [2.4, 1.5], [2.55, 1.7], [2.4, 1.9], [2.4, 3], [2.55, 3.2], [2.3, 3.4], [0, 3.4]]);
  one.add(can, m.paints[0], [0, 0, 0]);
  one.add(can, m.paints[1], [0.2, 3.4, 0], [0, 1, 0.05], [0.72, 0.9, 0.72]);
  one.add(can, m.paints[5], [-0.1, 6.4, 0.1], [0, 2, -0.06], [0.55, 0.8, 0.55]);
  one.add(new THREE.TorusGeometry(2.2, 0.32, 10, 40).rotateX(Math.PI / 2), m.brass, [0, 9.2, 0]);
  one.add(new THREE.SphereGeometry(1.9, 28, 18), m.steel, [0, 11.1, 0]);
  one.add(new THREE.TorusGeometry(1.95, 0.14, 8, 40), m.cableList[1], [0, 11.1, 0], [0.5, 0.3, 0]);
  one.add(tube([[0, 12.8, 0], [0.3, 13.6, 0], [1.1, 14, 0.2]], 0.2), m.iron, [0, 0, 0]);
  return one;
};
const motorHorse = (m) => {
  const one = builder();
  const gear = mergeGeometries([new THREE.CylinderGeometry(1.5, 1.5, 0.7, 24).rotateX(Math.PI / 2), ...Array.from({length: 12}, (_, n) => new THREE.BoxGeometry(0.55, 0.65, 0.7).translate(0, 1.7, 0).rotateZ(n / 12 * TAU))]);
  // engine block, its ribs and pipes; four legs of pistons; a neck of chain and a head of an old lamp housing
  one.add(new THREE.BoxGeometry(6.4, 3.4, 3.2, 4, 2, 2), m.iron, [0, 6.4, 0]);
  for (let n = 0; n < 7; n += 1) one.add(new THREE.BoxGeometry(0.28, 3.9, 3.7), m.rust, [-2.4 + n * 0.8, 6.4, 0]);
  for (const x of [-2.4, 2.4]) for (const z of [-1.7, 1.7]) {
    one.add(gear, m.rust, [x, 5.6, z]);
    one.add(tube([[x, 5.4, z], [x + (x > 0 ? 0.9 : -0.9), 3.2, z], [x, 0.3, z]], 0.45), m.steel, [0, 0, 0]);
    one.add(new THREE.CylinderGeometry(0.6, 0.85, 0.7, 16), m.iron, [x, 0.35, z]);
  }
  one.add(tube([[3, 7.4, 0], [4.6, 9.4, 0], [4.9, 11.6, 0]], 0.95), m.rubber, [0, 0, 0]);
  for (let n = 0; n < 5; n += 1) one.add(new THREE.TorusGeometry(1.15, 0.2, 8, 24).rotateX(Math.PI / 2), m.iron, [3.5 + n * 0.34, 8 + n * 0.82, 0], [0, 0, -0.5]);
  one.add(turned([[0, 0], [1.6, 0.1], [1.5, 1.2], [0.9, 2.8], [0.55, 3.7], [0, 3.8]]), m.paints[2], [4.3, 12.4, 0], [0, 0, -1.9]);
  for (const z of [-0.8, 0.8]) {
    one.add(new THREE.ConeGeometry(0.45, 1.8, 8), m.paints[2], [4.3, 14.1, z], [z * 0.3, 0, 0.3]);
    one.add(new THREE.SphereGeometry(0.4, 14, 10), m.brass, [5.5, 12.9, z * 1.5]);
  }
  for (let n = 0; n < 5; n += 1) one.add(tube([[-3.1, 7, (n - 2) * 0.3], [-4.6, 6.4 - n * 0.3, (n - 2) * 0.7], [-5, 3.6 - n * 0.2, (n - 2) * 1.0]], 0.14), m.cableList[n % 4], [0, 0, 0]);
  return one;
};
const tyreTower = (m) => {
  const one = builder();
  const tyre = mergeGeometries([new THREE.TorusGeometry(2.8, 1.15, 12, 36), ...Array.from({length: 18}, (_, n) => new THREE.BoxGeometry(0.55, 0.5, 2).translate(0, 3.9, 0).rotateZ(n / 18 * TAU))]).rotateX(Math.PI / 2);
  for (let n = 0; n < 5; n += 1) {
    one.add(tyre, m.rubber, [(hash(n) - 0.5) * 0.5, 1.2 + n * 2.3, (hash(n + 1) - 0.5) * 0.5], [0, n, 0], [1 - n * 0.04, 1, 1 - n * 0.04]);
    one.add(new THREE.CylinderGeometry(1.8, 1.8, 0.7, 28), m.paints[n % 2 ? 4 : 1], [0, 1.2 + n * 2.3, 0]);
  }
  for (let n = 0; n < 6; n += 1) {
    const a = n / 6 * TAU;
    one.add(new THREE.BoxGeometry(1.5, 2.2, 0.9), m.paints[2], [Math.sin(a) * 2.7, 13.6, Math.cos(a) * 2.7], [0, a, 0]);
  }
  one.add(new THREE.TorusGeometry(2.8, 0.35, 10, 40).rotateX(Math.PI / 2), m.iron, [0, 12.4, 0]);
  return one;
};
export const buildComrades = (m) => [tinPawn(m), motorHorse(m), tyreTower(m)];

// the army of rust: rows of pawns of old drums that drop in and hop on the beat
export const buildRustArmy = (m) => {
  const body = mergeGeometries([turned([[0, 0], [2.9, 0], [3, 0.5], [2.5, 0.9], [1.7, 2.6], [1.3, 6], [1.5, 7.2], [2.5, 7.7], [2.4, 8.3], [1.1, 8.7], [0, 8.7]]), new THREE.SphereGeometry(1.9, 24, 16).translate(0, 10.4, 0)]);
  const band = mergeGeometries([new THREE.TorusGeometry(2.6, 0.24, 8, 32).rotateX(Math.PI / 2).translate(0, 7.9, 0), new THREE.TorusGeometry(2.95, 0.24, 8, 32).rotateX(Math.PI / 2).translate(0, 0.5, 0)]);
  const group = new THREE.Group(), object = new THREE.Object3D();
  const meshes = [[body, m.rust], [band, m.paints[1]]].map(([geometry, material]) => {
    const mesh = new THREE.InstancedMesh(geometry, material, 40);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  // `spots`: where they stand; `age` since the first drops; `lift(n)`: the height of its square, or null when it would
  // stand before her
  const set = (age, beat, spots, lift) => {
    group.visible = age >= 0;
    if (!group.visible) return;
    for (let n = 0; n < 40; n += 1) {
      const spot = spots[n], k = age - hash(n) * 2.6, fall = clamp(k / 0.6), floor = spot ? lift(n) : null;
      object.position.set(spot?.x ?? 0, floor === null ? -60 : floor + (1 - fall * fall) * 24 +beat * 1.3 * (k > 1 ? 1 : 0) * (n % 2 ? 1 : 0.6), spot?.z ?? 0);
      object.rotation.set(0, hash(n + 1) * 6, fall < 1 ? (hash(n + 2) - 0.5) : 0);
      object.scale.setScalar(k > 0 && floor !== null ? 0.82 + hash(n + 3) * 0.3 : 0);
      object.updateMatrix();
      for (const mesh of meshes) mesh.setMatrixAt(n, object.matrix);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  };
  return {group, set};
};

// the heap she stands on at the end
export const HEAP_HIGH = 6.6;
export const buildHeap = (m) => {
  const group = new THREE.Group();
  const tyre = mergeGeometries([new THREE.TorusGeometry(3.2, 1.3, 12, 36), ...Array.from({length: 18}, (_, n) => new THREE.BoxGeometry(0.6, 0.55, 2.3).translate(0, 4.4, 0).rotateZ(n / 18 * TAU))]).rotateX(Math.PI / 2);
  const lay = (x, y, z, tilt = 0, turn = 0) => {
    const mesh = new THREE.Mesh(tyre, m.rubber);
    mesh.position.set(x, y, z);
    mesh.rotation.set(tilt, turn, tilt * 0.6);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (let n = 0; n < 7; n += 1) lay(Math.sin(n / 7 * TAU) * 6.4, 1.3 + hash(n) * 0.3, Math.cos(n / 7 * TAU) * 6.4, (hash(n + 1) - 0.5) * 0.2, n);
  for (let n = 0; n < 4; n += 1) lay(Math.sin(n / 4 * TAU + 0.5) * 3.6, 3.6, Math.cos(n / 4 * TAU + 0.5) * 3.6, (hash(n + 9) - 0.5) * 0.25, n * 2);
  lay(0, 5.6, 0);
  lay(10.5, 2.4, 3, 1.15, 0.9);
  return group;
};

// ---- the guests ----
const crow = () => {
  const bird = new THREE.Group();
  const black = new THREE.MeshPhysicalMaterial({color: 0x1a1a24, roughness: 0.32, clearcoat: 0.6, sheen: 1, sheenColor: 0x3a4a9a});
  const beak = new THREE.MeshStandardMaterial({color: 0x4a443c, roughness: 0.3, metalness: 0.3});
  const add = (parent, geometry, material, at, turn = [0, 0, 0], size = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at); mesh.rotation.set(...turn); mesh.scale.set(...size); mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  add(bird, new THREE.SphereGeometry(1, 28, 20), black, [0, 1.9, 0], [0, 0, 0.45], [1.7, 1.05, 0.95]);
  const head = new THREE.Group();
  head.position.set(1.35, 2.85, 0);
  bird.add(head);
  add(head, new THREE.SphereGeometry(0.66, 24, 18), black, [0.1, 0.2, 0]);
  add(head, new THREE.ConeGeometry(0.28, 1.15, 14), beak, [1.05, 0.14, 0], [0, 0, -1.72]);
  for (const z of [-0.52, 0.52]) add(head, new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({color: 0xd8c8a0}), [0.45, 0.36, z]);
  const feather = new THREE.SphereGeometry(1, 16, 10);
  for (let n = 0; n < 5; n += 1) add(bird, feather, black, [-1.9 - n * 0.12, 1.2 - n * 0.05, (n - 2) * 0.2], [0, (n - 2) * 0.12, 0.5], [1.25, 0.11, 0.2]);
  const wings = [-1, 1].map((side) => {
    const wing = new THREE.Group();
    wing.position.set(0.1, 2.35, side * 0.78);
    bird.add(wing);
    for (let n = 0; n < 6; n += 1) add(wing, feather, black, [-0.55 - n * 0.3, -n * 0.16, side * 0.06 * n], [0, 0, 0.42 + n * 0.03], [1.2 - n * 0.06, 0.16, 0.34]);
    return wing;
  });
  for (const z of [-0.35, 0.35]) add(bird, new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8), beak, [0.1, 0.55, z]);
  const set = (t) => {
    head.rotation.set(0, Math.sin(Math.floor(t * 1.7) * 2.3) * 0.8, Math.sin(Math.floor(t * 2.3) * 1.3) * 0.2);
    const flap = Math.max(0, Math.sin(t * 0.9)) ** 8;
    wings.forEach((wing, n) => { wing.rotation.x = (n ? -1 : 1) * flap * (0.5 + 0.7 * Math.sin(t * 17)); });
  };
  return {group: bird, set};
};
const dandelion = () => {
  const group = new THREE.Group(), head = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({color: 0x5a8a30, roughness: 0.7});
  const stem = new THREE.Mesh(tube([[0, -1, 0], [0.3, 1.8, 0], [-0.1, 3.6, 0.2]], 0.14), green);
  head.position.set(-0.1, 3.7, 0.2);
  group.add(stem, head);
  const petal = new THREE.SphereGeometry(1, 8, 6);
  const yellow = new THREE.MeshStandardMaterial({color: 0xffc818, roughness: 0.5, emissive: 0x3a2400});
  for (let n = 0; n < 90; n += 1) {
    const mesh = new THREE.Mesh(petal, yellow), a = n * 2.39996, lift = 0.15 + (n / 90) * 1.25;
    mesh.position.set(Math.cos(a) * Math.cos(lift) * 0.55, Math.sin(lift) * 0.5, Math.sin(a) * Math.cos(lift) * 0.55);
    mesh.scale.set(0.5, 0.05, 0.09);
    mesh.rotation.set(0, -a, lift * 0.8);
    head.add(mesh);
  }
  for (let n = 0; n < 5; n += 1) {
    const leaf = new THREE.Mesh(petal, green);
    leaf.position.set(Math.cos(n * 1.3) * 1.2, 0.3, Math.sin(n * 1.3) * 1.2);
    leaf.scale.set(1.5, 0.08, 0.36);
    leaf.rotation.set(0, -n * 1.3, 0.25);
    group.add(leaf);
  }
  return {group, set: (t) => { head.rotation.z = Math.sin(t * 2.1) * 0.12; }};
};
const tinCan = (m) => {
  const group = new THREE.Group(), can = new THREE.Group();
  const wall = new THREE.Mesh(turned([[0, 0], [1.25, 0], [1.36, 0.14], [1.26, 0.3], [1.26, 1.0], [1.34, 1.1], [1.26, 1.2], [1.26, 2.6], [1.36, 2.76], [1.22, 2.9], [0, 2.82]], 36).translate(0, -1.45, 0), m.steel);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(1.29, 1.29, 1.35, 36, 1, true), m.paints[1]);
  wall.castShadow = label.castShadow = true;
  can.add(wall, label);
  can.rotation.x = Math.PI / 2;
  group.add(can);
  return {group, set: (roll) => { can.rotation.y = -roll / 1.3; group.position.y = 1.3; }};
};
const lamp = () => {
  const group = new THREE.Group();
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 2.2, 0.8)}));
  const cage = new THREE.MeshStandardMaterial({color: 0x2a2420, metalness: 0.7, roughness: 0.4});
  group.add(glow);
  for (let n = 0; n < 3; n += 1) group.add(new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.16, 8, 30), cage).rotateY(n * 1.05));
  const hat = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.3, 16), cage);
  hat.position.y = 2.2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 18, 10), cage);
  pole.position.y = -10.5;
  group.add(hat, pole);
  return {group, set: (t) => { group.rotation.z = Math.sin(t * 1.3) * 0.05; }};
};
export const buildGuests = (m) => ({crow: crow(), dandelion: dandelion(), can: tinCan(m), lamp: lamp()});
