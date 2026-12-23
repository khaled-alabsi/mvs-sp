// A mechanical falcon as large as an aeroplane: a slate back, a pale barred breast, a dark hood with a cheek stripe, a hooked beak, one glowing eye
// on each side, hundreds of steel feathers that each move, talons, and the ends of the chains that held it. It looks to -z and its body is about
// 16 units long; spread, its wings span about 44.
import * as THREE from "three";
import {buildCopies, buildSteel} from "./wings-glsl.js";
import {buildRandom, clamp, mix} from "./song.js";

const SIDES = [-1, 1];
const SHOULDER = [1.45, 0.75, -2.1];
const BONES = [3.8, 5.6, 4.4];                    // upper arm, forearm, hand
const OPEN = [0.5, -0.42, 0.3];                   // how far each points back when the wing is open
const FOLDED = [1.45, -1.56, 1.66];               // and when it lies on the body, the wrist held close and the tips over the tail
const EYE = [0.83, 1.78, -6.55];
const BODY = [[-5.0, 0.95, 0.62, 0.7], [-4.0, 0.55, 1.15, 1.3], [-2.6, 0.15, 1.75, 1.95], [-1.0, -0.05, 1.95, 2.05], [0.8, 0.05, 1.7, 1.65], [2.6, 0.25, 1.22, 1.05],
              [4.2, 0.4, 0.82, 0.62], [5.6, 0.45, 0.55, 0.36], [6.4, 0.45, 0.15, 0.1]];          // z, middle height, half width, half height
const HEAD = [[-7.3, 1.45, 0.3, 0.36], [-7.05, 1.52, 0.68, 0.68], [-6.5, 1.58, 0.95, 0.9], [-5.8, 1.5, 0.95, 0.94], [-5.1, 1.2, 0.8, 0.86], [-4.5, 0.85, 0.66, 0.74]];

const tint = (hex, random, much = 0.14) => new THREE.Color(hex).multiplyScalar(1 - much + random() * much * 2);

// One steel feather, 1 long (to +z) and 1 wide: a raised shaft, two vanes that are not alike, splits, and a point
export function buildFeatherShape({split = true, round = 0} = {}) {
  const stationList = [0, 0.05, 0.13, 0.24, 0.36, 0.48, 0.555, 0.57, 0.66, 0.735, 0.75, 0.84, 0.92, 0.97, 1];
  const wide = (share) => (share < 0.3 ? mix(0.22, 1, Math.sin((share / 0.3) * Math.PI / 2)) : mix(1 - ((share - 0.3) / 0.7) ** (2.4 + round * 3) * 0.96, 1, 0));
  const positionList = [];
  const indexList = [];
  for (const [half, reach] of [[-1, 0.36], [1, 0.64]]) {
    for (const up of [1, -1]) {
      const first = positionList.length / 3;
      for (const share of stationList) {
        const notch = split && ((half > 0 && (share === 0.57 || share === 0.75)) || (half < 0 && share === 0.75)) ? 0.55 : 1;
        const edge = half * reach * wide(share) * notch;
        const back = notch < 1 ? share - 0.05 : share;
        positionList.push(edge, up > 0 ? -0.008 : -0.014, back, half * 0.035, up > 0 ? 0.06 * (1 - share * 0.85) : -0.03, share);
        positionList.push(half * 0.001, up > 0 ? 0.11 * (1 - share * 0.9) : -0.045, share);
      }
      for (let number = 0; number < stationList.length - 1; number += 1) {
        for (const column of [0, 1]) {
          const a = first + number * 3 + column;
          const [b, c, d] = [a + 1, a + 3, a + 4];
          if (half * up > 0) indexList.push(a, c, b, b, c, d);
          else indexList.push(a, b, c, b, d, c);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();

  return geometry;
}

// A closed hull through cross-sections [z, middle height, half width, half height]
function buildHull(stationList, {around = 36, along = 6, keel = 0} = {}) {
  const curve = (column) => new THREE.SplineCurve(stationList.map((station) => new THREE.Vector2(station[0], station[column])));
  const [middle, wide, high] = [curve(1), curve(2), curve(3)];
  const rows = (stationList.length - 1) * along;
  const positionList = [];
  const indexList = [];
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows;
    const [z, y] = middle.getPoint(share).toArray();
    const [w, h] = [wide.getPoint(share).y, high.getPoint(share).y];
    for (let step = 0; step <= around; step += 1) {
      const angle = (step / around) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const pinch = s < 0 ? 1 - keel * s * s : 1;
      positionList.push(c * w * (s < 0 ? 1 - keel * 0.6 * -s : 1), y + s * h / pinch ** 0.3, z);
    }
    if (row === rows) break;
    for (let step = 0; step < around; step += 1) {
      const a = row * (around + 1) + step;
      indexList.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  geometry.userData = {middle, wide, high};

  return geometry;
}

// A horn-like body along a curve: at each share of the way its half width and half height; `square` sharpens its sides
export function buildSweep(pointList, radiusAt, {around = 20, steps = 28, square = 1} = {}) {
  const path = new THREE.CatmullRomCurve3(pointList.map((point) => new THREE.Vector3(...point)));
  const positionList = [];
  const indexList = [];
  const [side, up] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3()];
  for (let row = 0; row <= steps; row += 1) {
    const share = row / steps;
    const spot = path.getPoint(share);
    const way = path.getTangent(share);
    up.crossVectors(way, side).normalize();
    const [w, h] = radiusAt(share);
    for (let step = 0; step <= around; step += 1) {
      const angle = (step / around) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const x = Math.sign(c) * Math.abs(c) ** square * w;
      const y = Math.sign(s) * Math.abs(s) ** square * h;
      positionList.push(spot.x + x, spot.y + up.y * y, spot.z + up.z * y);
    }
    if (row === steps) break;
    for (let step = 0; step < around; step += 1) {
      const a = row * (around + 1) + step;
      indexList.push(a, a + around + 1, a + 1, a + 1, a + around + 1, a + around + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  if (geometry.attributes.normal.getY(Math.floor(around / 4)) * up.y < 0) {
    indexList.reverse();
    geometry.setIndex(indexList);
    geometry.computeVertexNormals();
  }

  return geometry;
}

// Plates that lie on a hull like feathers, from the front to the back
function coverHull(hull, {rows, around, long, wide, from = 0, to = 0.94, colourAt, random, lift = 0.06, jitter = 0.05}) {
  const {middle, wide: wideCurve, high} = hull.userData;
  const list = [];
  const surface = (share, angle) => {
    const [z, y] = middle.getPoint(clamp(share)).toArray();
    return new THREE.Vector3(Math.cos(angle) * wideCurve.getPoint(clamp(share)).y, y + Math.sin(angle) * high.getPoint(clamp(share)).y, z);
  };
  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  for (let row = 0; row < rows; row += 1) {
    for (let step = 0; step < around; step += 1) {
      const share = mix(from, to, (row + random() * 0.25) / rows);
      const angle = ((step + (row % 2) * 0.5 + (random() - 0.5) * 0.2) / around) * Math.PI * 2;
      const spot = surface(share, angle);
      const back = surface(share + 0.04, angle).sub(surface(share - 0.04, angle)).normalize();
      const round = surface(share, angle + 0.06).sub(surface(share, angle - 0.06)).normalize();
      const out = new THREE.Vector3().crossVectors(round, back).normalize();
      if (out.dot(new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0)) < 0) out.negate();
      spot.addScaledVector(out, 0.04);
      back.addScaledVector(out, lift + random() * jitter).normalize();
      const side = new THREE.Vector3().crossVectors(out, back).normalize();
      const up = new THREE.Vector3().crossVectors(back, side);
      euler.setFromRotationMatrix(matrix.makeBasis(side, up, back), "YXZ");
      const size = 0.85 + random() * 0.3;
      list.push({x: spot.x, y: spot.y, z: spot.z, w: wide * size, h: wide * size, d: long * size, rx: euler.x, ry: euler.y, rz: euler.z, colour: colourAt(spot, row, step, angle)});
    }
  }

  return list;
}

// The flat link that carries the name
function buildNameTag() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#7d6a45";
  pen.fillRect(0, 0, 512, 256);
  const random = buildRandom(31);
  for (let number = 0; number < 2600; number += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(20,14,8,0.25)" : "rgba(255,230,180,0.12)";
    pen.fillRect(random() * 512, random() * 256, 1 + random() * 14, 1 + random() * 2);
  }
  pen.strokeStyle = "#2a2012";
  pen.lineWidth = 10;
  pen.strokeRect(22, 22, 468, 212);
  pen.font = "900 92px 'Arial Black', Arial";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "#f2ddaa";
  pen.fillText("PJ ABSI", 258, 134);
  pen.fillStyle = "#1c140a";
  pen.fillText("PJ ABSI", 253, 129);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({map, metalness: 0.55, roughness: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16});
  const edge = buildSteel(0x8a744a);

  return new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 1.9), [face, face, edge, edge, edge, edge]);
}

export function buildBird() {
  const random = buildRandom(4117);
  const group = new THREE.Group();
  const steel = buildSteel(0xffffff);
  const dark = buildSteel(0x20242c, {roughness: 0.3});
  const bright = buildSteel(0xb9bdc4, {metalness: 0.95, roughness: 0.22});
  const brass = buildSteel(0xc8952f, {metalness: 0.9, roughness: 0.28});
  const horn = buildSteel(0x363b45, {metalness: 0.75, roughness: 0.2});
  const feather = buildFeatherShape();
  const plate = buildFeatherShape({split: false, round: 0.8});
  const add = (parent, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // 1. The body: a dark frame under plates, slate on the back, pale with dark bars below
  const trunk = buildHull(BODY, {keel: 0.3});
  add(group, trunk, dark);
  const plateMaterial = buildSteel(0xffffff, {side: THREE.DoubleSide, roughness: 0.36, metalness: 0.75, rim: 0.7});
  group.add(buildCopies(plate, plateMaterial, coverHull(trunk, {rows: 30, around: 30, long: 1.25, wide: 0.62, random, colourAt: (spot, row, step, angle) => {
    const low = Math.sin(angle);
    if (low < -0.25) return tint((row + (step % 2)) % 4 < 1 ? 0x2b313c : 0xcfc6b2, random);
    if (low < 0.15) return tint(0x8d929a, random);
    return tint(row % 5 === 2 ? 0x2a3444 : 0x4a5a73, random, 0.2);
  }}), {shadow: true}));
  for (let number = 0; number < 11; number += 1) {                    // a ridge of small blades along the back
    const z = -3.6 + number * 0.8;
    const y = trunk.userData.middle.getPoint(clamp((z + 5) / 11.4)).y + trunk.userData.high.getPoint(clamp((z + 5) / 11.4)).y;
    add(group, plate, bright, [0, y + 0.06, z], [-0.22, 0, Math.PI / 2 * 0]).scale.set(0.22, 1.4, 1.1);
  }

  // 2. The head on its neck
  const neck = new THREE.Group();
  neck.position.set(0, 0.95, -4.8);
  group.add(neck);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, -0.95, 4.8);
  neck.add(headGroup);
  const skull = buildHull(HEAD, {around: 30});
  add(headGroup, skull, dark);
  headGroup.add(buildCopies(plate, plateMaterial, coverHull(skull, {rows: 17, around: 26, long: 0.52, wide: 0.3, random, lift: 0.05, jitter: 0.03, to: 0.98, colourAt: (spot) => {
    const cheek = spot.y < 1.5 && spot.z > -6.55 && spot.z < -5.3;
    const stripe = spot.y < 1.75 && spot.z <= -6.45 && spot.z > -7.0;
    if (stripe) return tint(0x14171d, random);
    if (cheek || spot.y < 0.95) return tint(0xd8d0bc, random, 0.1);
    return tint(0x2c3648, random, 0.18);
  }}), {shadow: true}));
  // The hooked beak: brass at the root, dark towards the hook
  const thin = (w, h, power) => (share) => [w * (1 - share ** power) + 0.015, h * (1 - share ** power) + 0.015];
  add(headGroup, buildSweep([[0, 1.55, -7.0], [0, 1.57, -7.5], [0, 1.45, -7.98], [0, 1.1, -8.3], [0, 0.6, -8.22]], thin(0.42, 0.55, 1.7), {square: 0.8}), horn);
  add(headGroup, buildSweep([[0, 1.56, -6.9], [0, 1.6, -7.25], [0, 1.57, -7.55]], (share) => [0.5 - share * 0.12, 0.6 - share * 0.08], {square: 0.85, steps: 8}), brass);
  add(headGroup, buildSweep([[0, 1.0, -6.9], [0, 0.92, -7.45], [0, 0.9, -7.82]], thin(0.3, 0.24, 2.2), {square: 0.8}), brass);
  const eyeGlow = new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.25, 0.15)});
  const black = new THREE.MeshPhysicalMaterial({color: 0x020203, roughness: 0.05, clearcoat: 1});
  const eyeList = SIDES.map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * EYE[0], EYE[1], EYE[2]);
    eye.rotation.y = side * (Math.PI / 2 - 0.5) - (side > 0 ? 0 : 0);
    eye.rotation.y = -side * 1.12 + (side > 0 ? 0 : 0);
    eye.lookAt(side * 6, EYE[1] + 0.2, EYE[2] - 3);
    headGroup.add(eye);
    const iris = add(eye, new THREE.SphereGeometry(0.27, 24, 16).scale(1, 1, 0.55), eyeGlow);
    add(eye, new THREE.SphereGeometry(0.11, 16, 12).scale(1, 1.2, 0.6), black, [0, 0, 0.13]);
    add(eye, new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff}), [0.08, 0.09, 0.19]);
    add(eye, new THREE.TorusGeometry(0.31, 0.065, 8, 32), brass, [0, 0, 0.04]);
    add(headGroup, buildSweep([[side * 0.62, 2.0, -7.2], [side * 0.98, 2.14, -6.65], [side * 1.02, 2.02, -6.0], [side * 0.92, 1.85, -5.55]], (share) => [0.14 * Math.sin(share * Math.PI) + 0.03, 0.09 * (1 - share) + 0.03],
                               {square: 0.7, around: 10}), bright);                        // the frowning brow
    add(headGroup, new THREE.TorusGeometry(0.09, 0.035, 6, 14), black, [side * 0.44, 1.72, -7.33], [0, side * 1.2, 0]);
    return iris;
  });

  // 3. The wings: a tapered bone under rows of coverts, and the long flight feathers, each a band of the equalizer
  const boneShape = buildSweep([[0, 0, 0], [0, 0.02, 0.5], [0, 0, 1]], (share) => [0.5 - share * 0.22, 0.42 - share * 0.2], {around: 14, steps: 10});
  const jointShape = new THREE.CylinderGeometry(0.42, 0.42, 0.36, 18);
  const wingList = SIDES.map((side) => {
    const flightList = [];
    // [bone, share along it, length, width, the angle from straight back towards the tip, height over the wing, the share for the equalizer]
    for (let number = 0; number < 9; number += 1) flightList.push({bone: 0, at: (number + 0.3) / 9, long: 3.6 + number * 0.12, wide: 0.95, angle: -0.05 + number * 0.012, lift: -0.02, band: number / 46});
    for (let number = 0; number < 17; number += 1) flightList.push({bone: 1, at: (number + 0.3) / 17, long: 4.9 + Math.sin(number / 16 * Math.PI) * 0.5, wide: 0.92, angle: 0.05 + number * 0.014, lift: 0.0, band: (9 + number) / 46});
    for (let number = 0; number < 12; number += 1) {
      const share = number / 11;
      flightList.push({bone: 2, at: Math.min(1, share * 1.08), long: 5.6 + Math.sin(share * 2.5) * 4.4, wide: 0.98 - share * 0.22, angle: 0.3 + share ** 1.25 * 1.15, lift: 0.02, band: (26 + number * 1.7) / 46});
    }
    const covertList = [];
    for (const [row, rows] of [[0, {long: 2.5, wide: 0.72, lift: 0.12, back: 0.0, count: [10, 17, 13]}], [1, {long: 1.55, wide: 0.55, lift: 0.24, back: -0.1, count: [12, 20, 15]}],
                               [2, {long: 0.95, wide: 0.4, lift: 0.34, back: -0.24, count: [14, 24, 18]}], [3, {long: 2.0, wide: 0.66, lift: -0.16, back: -0.05, count: [10, 16, 12]}],
                               [1, {long: 1.5, wide: 0.7, lift: 0.43, back: -0.6, count: [14, 22, 18]}], [3, {long: 1.5, wide: 0.7, lift: -0.4, back: -0.62, count: [14, 22, 18]}],
                               [2, {long: 1.0, wide: 0.6, lift: 0.3, back: -0.72, count: [14, 22, 18]}]]) {       // these close the front edge over the bones
      rows.count.forEach((count, bone) => {
        for (let number = 0; number < count; number += 1) {
          const at = (number + 0.2 + random() * 0.3) / count;
          covertList.push({bone, at, long: rows.long * (0.85 + random() * 0.3) * (bone === 2 ? 1 - at * 0.35 : 1), wide: rows.wide, angle: (bone === 2 ? at * 1.2 + 0.2 : 0.06) + (random() - 0.5) * 0.08, lift: rows.lift, back: rows.back, row});
        }
      });
    }
    const flightMaterial = buildSteel(0xffffff, {side: THREE.DoubleSide, roughness: 0.3, metalness: 0.88, rim: 0.75});
    const flight = buildCopies(feather, flightMaterial, flightList.map((_, number) => ({colour: tint(number % 2 ? 0x5a6a84 : 0x3d4a62, random, 0.1)})), {shadow: true});
    const coverts = buildCopies(plate, plateMaterial, covertList.map(({row, at, bone}) => ({colour: tint(row === 3 ? (Math.floor(at * 14 + bone) % 3 ? 0xc9c1ae : 0x3a404c) : [0x3b4a66, 0x4d5f7e, 0x28324a][row], random, 0.16)})), {shadow: true});
    flight.frustumCulled = coverts.frustumCulled = false;
    group.add(flight, coverts);
    const boneList = BONES.map(() => add(group, boneShape, dark));
    const edgeList = BONES.map(() => add(group, boneShape, bright));
    const jointList = BONES.map(() => add(group, jointShape, brass));
    return {side, flightList, covertList, flight, coverts, boneList, edgeList, jointList, joints: Array.from({length: 4}, () => new THREE.Vector3()), up: [0, 0, 0]};
  });

  // 4. The tail: a fan of long blades
  const tailCount = 14;
  const tailMaterial = buildSteel(0xffffff, {side: THREE.DoubleSide, roughness: 0.3, rim: 0.8});
  const tail = buildCopies(feather, tailMaterial, Array.from({length: tailCount}, (_, number) => ({colour: tint(number % 2 ? 0x56647c : 0x3b4760, random, 0.08)})), {shadow: true});
  const bars = buildCopies(plate, plateMaterial, Array.from({length: tailCount}, () => ({colour: tint(0xcbc2ac, random)})), {shadow: true});
  tail.frustumCulled = bars.frustumCulled = false;
  group.add(tail, bars);

  // 5. The legs: armoured thighs, pistons, brass shins, four toes with talons
  const talonShape = buildSweep([[0, 0, 0], [0, -0.04, 0.3], [0, -0.24, 0.55], [0, -0.55, 0.66]], (share) => [0.14 * (1 - share) + 0.008, 0.17 * (1 - share) + 0.008], {around: 10, steps: 12});
  const toeShape = buildSweep([[0, 0, 0], [0, 0.04, 0.5], [0, 0, 1]], (share) => [0.17 + Math.sin(share * Math.PI) * -0.04, 0.19 - share * 0.04], {around: 10, steps: 6, square: 0.8});
  const thighShape = buildHull([[0, 0, 0.4, 0.4], [0.5, 0, 0.72, 0.72], [1.4, 0, 0.46, 0.46], [2.0, 0, 0.26, 0.26]], {around: 18});
  const legList = SIDES.map((side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.95, -1.15, 0.5);
    group.add(hip);
    add(hip, thighShape, dark);
    hip.add(buildCopies(plate, plateMaterial, coverHull(thighShape, {rows: 6, around: 14, long: 0.75, wide: 0.36, random, colourAt: (spot, row) => tint(row % 2 ? 0xbfb6a0 : 0x6d727c, random)}), {shadow: true}));
    const knee = new THREE.Group();
    knee.position.set(0, 0, 2);
    hip.add(knee);
    add(knee, new THREE.CylinderGeometry(0.32, 0.32, 0.62, 16), brass, [0, 0, 0], [0, 0, Math.PI / 2]);
    add(knee, boneShape, brass).scale.set(0.6, 0.6, 1.9);
    for (const off of [-0.25, 0.25]) add(knee, new THREE.CylinderGeometry(0.06, 0.06, 1.7, 8), bright, [off, -0.3, 0.95], [Math.PI / 2, 0, 0]);
    for (let ring = 0; ring < 5; ring += 1) add(knee, new THREE.BoxGeometry(0.5, 0.12, 0.26), dark, [0, 0.26, 0.35 + ring * 0.3], [0.25, 0, 0]);
    const ankle = new THREE.Group();
    ankle.position.set(0, 0, 1.9);
    knee.add(ankle);
    add(ankle, new THREE.SphereGeometry(0.3, 16, 12), dark);
    const toeList = [[-0.55, 1], [0, 1.12], [0.55, 1], [Math.PI, 0.8]].map(([turn, size]) => {
      const root = new THREE.Group();
      root.rotation.order = "YXZ";
      root.rotation.y = turn;
      ankle.add(root);
      const first = new THREE.Group();
      const second = new THREE.Group();
      second.position.z = 0.75 * size;
      const claw = new THREE.Group();
      claw.position.z = 0.6 * size;
      root.add(first);
      first.add(second);
      second.add(claw);
      add(first, toeShape, brass).scale.set(1, 1, 0.75 * size);
      add(second, toeShape, brass).scale.set(0.85, 0.85, 0.6 * size);
      add(second, new THREE.SphereGeometry(0.17, 10, 8), dark);
      add(claw, talonShape, horn).scale.setScalar(1.25 * size);
      return {first, second, claw};
    });
    return {side, hip, knee, ankle, toeList};
  });

  // 6. The broken chains, at both legs and at the wrists; the last link of each is torn open
  const linkShape = new THREE.TorusGeometry(0.34, 0.095, 8, 20).scale(0.66, 1, 1);
  const chainList = [{leg: 0, count: 9}, {leg: 1, count: 12}, {wing: 0, count: 7}, {wing: 1, count: 6}];
  const chainMaterial = buildSteel(0x8b8175, {metalness: 0.85, roughness: 0.45});
  const links = buildCopies(linkShape, chainMaterial, Array.from({length: chainList.reduce((sum, chain) => sum + chain.count, 0)}, () => ({})), {shadow: true});
  links.frustumCulled = false;
  group.add(links);
  const cuffList = legList.map(({knee}) => add(knee, new THREE.TorusGeometry(0.46, 0.17, 10, 24), chainMaterial, [0, 0, 1.25]));
  const wristList = SIDES.map(() => add(group, new THREE.TorusGeometry(0.5, 0.16, 8, 24), chainMaterial));
  const tag = buildNameTag();
  group.add(tag);

  const object = new THREE.Object3D();
  const [a, b, c, axis, normal, across] = Array.from({length: 6}, () => new THREE.Vector3());
  const basis = new THREE.Matrix4();
  const way = (side, back, up, into) => into.set(side * Math.cos(up) * Math.cos(back), Math.sin(up), Math.cos(up) * Math.sin(back));

  function setFeather(mesh, number, root, direction, up, wide, long) {
    axis.copy(direction).normalize();
    normal.copy(up).addScaledVector(axis, -up.dot(axis)).normalize();
    across.crossVectors(normal, axis);
    object.matrix.makeBasis(across.multiplyScalar(wide), normal.multiplyScalar(wide), axis.multiplyScalar(long)).setPosition(root);
    mesh.setMatrixAt(number, object.matrix);
  }

  // `lift`: how high the upper arm, forearm and hand stand, in radians; `fold` 0 open to 1 closed; `fan` how far the flight feathers spread
  function poseWing(wing, {lift, fold, fan, sweep, band, glow, time, shake, raised}) {
    const {side, joints, up} = wing;
    joints[0].set(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    for (let bone = 0; bone < 3; bone += 1) {
      const back = mix(OPEN[bone], FOLDED[bone], fold) + sweep * (0.4 + bone * 0.3);
      up[bone] = mix(lift[bone], [-0.12, -0.04, -0.1][bone], fold ** 0.7) + raised * [1, 0.8, 0.62][bone];       // `raised`: blown upward by the air of a fall
      joints[bone + 1].copy(way(side, back, up[bone], a)).multiplyScalar(BONES[bone]).add(joints[bone]);
      const from = joints[bone];
      for (const [mesh, ahead, thick] of [[wing.boneList[bone], 0, 0.82], [wing.edgeList[bone], -0.55, 0.13]]) {
        mesh.position.copy(from);
        mesh.position.z += ahead * (1 - bone * 0.22);
        mesh.lookAt(group.localToWorld(b.copy(joints[bone + 1]).setZ(joints[bone + 1].z + ahead * (0.8 - bone * 0.22))));
        mesh.scale.set(thick * (1 - bone * 0.16), thick * (1 - bone * 0.16) * (1 - fold * 0.3), BONES[bone]);
      }
      wing.jointList[bone].position.copy(joints[bone]);
      wing.jointList[bone].scale.setScalar(1 - bone * 0.22);
    }
    const along = (bone, at, into) => into.copy(joints[bone]).lerp(joints[bone + 1], at);
    const placeOne = (mesh, number, item, angleOpen, lengthScale, wideScale, heightAdd) => {
      const elevation = up[item.bone];
      normal.set(-side * Math.sin(elevation), Math.cos(elevation), 0);
      along(item.bone, item.at, c).addScaledVector(normal, item.lift + heightAdd);
      c.z += item.back ?? 0.1;
      const angle = mix(angleOpen, item.bone === 2 ? 0.02 + item.at * 0.05 : -0.06, fold);
      const rise = elevation * Math.sin(angle) * 0.9 + (shake ? Math.sin(time * 34 + number * 1.7) * shake * 0.25 : 0);
      b.set(side * Math.sin(angle) * Math.cos(rise), Math.sin(rise), Math.cos(angle) * Math.cos(rise));
      const closed = mix(1, item.bone === 2 ? 0.86 : 0.62, fold);
      // folded, the feathers cup the body: broader, and their upper face turned outwards
      setFeather(mesh, number, c, b, a.set(-side * Math.sin(elevation) + side * (0.02 + fold * 0.55), Math.cos(elevation), -0.05), item.wide * wideScale * (1 + fold * 0.25),item.long * lengthScale * closed);
    };
    wing.flightList.forEach((item, number) => {
      const level = band ? band(item.band) : 0;
      const outer = item.bone === 2 ? fan : 0.6 + fan * 0.4;
      placeOne(wing.flight, number, item, item.angle * outer, 1 + level * glow * 0.2, 1, number * 0.004);
      wing.flight.glowList.setX(number, level ** 2 * glow);
    });
    wing.covertList.forEach((item, number) => {
      placeOne(wing.coverts, number, item, item.angle * (item.bone === 2 ? fan : 1), 1, 1, number % 7 * 0.008);
      wing.coverts.glowList.setX(number, item.row === 0 && band ? band(clamp((item.bone + item.at) / 3)) ** 3 * glow * 0.3 : 0);
    });
    for (const mesh of [wing.flight, wing.coverts]) mesh.instanceMatrix.needsUpdate = mesh.glowList.needsUpdate = true;
  }

  // Each link hangs after the one before it, pulled down and, the faster the flight, back; they swing in the wind
  function poseChains({time, hang, flutter}) {
    let index = 0;
    group.updateMatrixWorld(true);
    chainList.forEach((chain, which) => {
      if (chain.leg !== undefined) group.worldToLocal(legList[chain.leg].knee.localToWorld(a.set(0, -0.42, 1.25)));
      else a.copy(wingList[chain.wing].joints[2]).y -= 0.45;
      for (let number = 0; number < chain.count; number += 1, index += 1) {
        const swing = Math.sin(time * 5.2 - number * 0.6 + which * 2) * flutter * Math.min(1, number / 4);
        b.set(hang.x + swing * 0.4, hang.y + swing * 0.5, hang.z).normalize();
        object.position.copy(a).addScaledVector(b, 0.24);
        object.quaternion.setFromUnitVectors(c.set(0, 1, 0), b);
        object.rotateY(number % 2 ? Math.PI / 2 : 0);
        object.scale.setScalar(number === chain.count - 1 ? 1.15 : 1);
        object.updateMatrix();
        links.setMatrixAt(index, object.matrix);
        if (which === 1 && number === 3) {                        // the tag stays level in the world, so the name reads
          tag.position.copy(a).addScaledVector(b, 0.3);
          tag.position.x += 0.35;
          tag.quaternion.copy(group.quaternion).invert();
          tag.rotateY(0.15 * Math.sin(time * 2.1));
          tag.scale.setScalar(1.3);
        }
        a.addScaledVector(b, 0.5);
      }
    });
    links.instanceMatrix.needsUpdate = true;
  }

  return {group, wingList, cuffList,
    // Every part of one moment. `headYaw` and `headPitch` turn the head; `legs` 0 tucked back to 1 stretched down; `grip` closes the toes
    pose({lift = [0.1, 0.1, 0.05], fold = 0, fan = 1, sweep = 0, tailFan = 0.5, tailPitch = 0, headYaw = 0, headPitch = 0, legs = 0, grip = 0.4, band = null, glow = 1, eye = 1,
          time = 0, shake = 0, raised = 0, hang ={x: 0, y: -0.5, z: 0.85}, flutter = 0.25}) {
      neck.rotation.set(headPitch, headYaw, headYaw * -0.15, "YXZ");
      for (const iris of eyeList) iris.scale.setScalar(0.75 + eye * 0.3);
      eyeGlow.color.setRGB(3.2 * eye, 1.25 * eye, 0.15 * eye);
      group.updateMatrixWorld(true);
      for (const wing of wingList) poseWing(wing, {lift, fold, fan, sweep, band, glow, time, shake, raised});
      wingList.forEach((wing, number) => wristList[number].position.copy(wing.joints[2]).y -= 0.12);
      for (let number = 0; number < tailCount; number += 1) {
        const share = number / (tailCount - 1) * 2 - 1;
        const turn = share * mix(0.09, 0.55, tailFan);
        const level = band ? band(Math.abs(share)) : 0;
        b.set(Math.sin(turn), Math.sin(tailPitch) - Math.abs(share) * 0.04, Math.cos(turn));
        c.set(share * 0.45, 0.5 - Math.abs(share) * 0.12 + (number % 2) * 0.03, 4.3);
        setFeather(tail, number, c, b, a.set(0, 1, 0), 1.25, (7 - share * share * 0.9) * (1 + level * 0.1));
        tail.glowList.setX(number, level ** 2 * glow * 0.7);
        c.y += 0.14;
        setFeather(bars, number, c, b, a, 1.0, 3.4);
      }
      tail.instanceMatrix.needsUpdate = tail.glowList.needsUpdate = bars.instanceMatrix.needsUpdate = true;
      for (const leg of legList) {
        leg.hip.rotation.set(mix(-0.12, 1.15, legs), leg.side * 0.1, 0);
        leg.knee.rotation.set(mix(0.25, -0.35, legs), 0, 0);
        leg.ankle.rotation.set(mix(0.2, -0.75, legs), 0, 0);
        for (const toe of leg.toeList) {
          toe.first.rotation.x = 0.1 + grip * 0.55;
          toe.second.rotation.x = 0.1 + grip * 0.7;
          toe.claw.rotation.x = 0.1 + grip * 0.5;
        }
      }
      poseChains({time, hang, flutter});
    },
    // Places in the world, for the camera and for what follows the bird
    readHead(into) { return headGroup.localToWorld(into.set(0, 1.45, -6.9)); },
    readBeak(into) { return headGroup.localToWorld(into.set(0, 1.0, -8.3)); },
    readWing(side, share, into) {
      const {joints} = wingList[side < 0 ? 0 : 1];
      const place = clamp(share) * 3;
      const bone = Math.min(2, Math.floor(place));
      return group.localToWorld(into.copy(joints[bone]).lerp(joints[bone + 1], place - bone));
    },
  };
}
