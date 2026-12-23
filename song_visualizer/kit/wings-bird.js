// A war machine that is a falcon: a flat long skull of black and polished plates, a heavy hooked beak with a bright cutting edge, a deep brow over
// an eye that burns and lights the plates round it, a neck of overlapping blades, a belly of armour bands with a furnace and a turbine showing
// through their seams, pistons at the wing roots, cables, long narrow wings like scythes, talons as large as the head, and the ends of the chains
// that held it. It looks to -z and its body is about 17 units long; spread, its wings span about 54.
import * as THREE from "three";
import {buildProfile} from "./metal.js";
import {NOISE, buildCopies, buildSteel} from "./wings-glsl.js";
import {buildRandom, clamp, mix} from "./song.js";

const SIDES = [-1, 1];
const SHOULDER = [1.45, 0.75, -2.1];
const BONES = [4.2, 6.8, 5.8];                    // upper arm, forearm, hand
const OPEN = [0.42, -0.42, 0.55];                 // how far each points back when the wing is open: the hand sweeps back like a scythe
const FOLDED = [1.45, -1.56, 1.66];               // and when it lies on the body, the wrist held close and the tips over the tail
const EYE = [0.74, 1.66, -6.72];
const BODY = [[-5.0, 0.95, 0.6, 0.66], [-4.0, 0.55, 1.12, 1.25], [-2.6, 0.15, 1.72, 1.9], [-1.0, -0.05, 1.9, 2.0], [0.8, 0.05, 1.62, 1.55], [2.6, 0.25, 1.1, 0.95],
              [4.2, 0.4, 0.74, 0.56], [5.6, 0.45, 0.5, 0.33], [6.4, 0.45, 0.15, 0.1]];          // z, middle height, half width, half height
const NECK = [[-6.0, 1.45, 0.56, 0.62], [-5.2, 1.15, 0.64, 0.74], [-4.2, 0.7, 0.92, 1.02], [-3.3, 0.4, 1.3, 1.4]];
const KEEL = 0.3;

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
  const surface = (share, angle, out = 0) => {
    const at = clamp(share);
    const [z, y] = middle.getPoint(at).toArray();
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const pinch = s < 0 ? 1 - keel * s * s : 1;
    return new THREE.Vector3(c * (wide.getPoint(at).y + out) * (s < 0 ? 1 - keel * 0.6 * -s : 1), y + s * (high.getPoint(at).y + out) / pinch ** 0.3, z);
  };
  const rows = (stationList.length - 1) * along;
  const positionList = [];
  const indexList = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let step = 0; step <= around; step += 1) positionList.push(...surface(row / rows, (step / around) * Math.PI * 2).toArray());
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
  geometry.userData = {surface};

  return geometry;
}

// A piece of a hull's skin from one share to another and from one angle to another, a little outside it: a band of armour
function buildPanel(surface, from, to, angleFrom, angleTo, out) {
  const positionList = [];
  const indexList = [];
  const [rows, steps] = [3, 10];
  for (let row = 0; row <= rows; row += 1) {
    for (let step = 0; step <= steps; step += 1) {
      const slant = Math.abs(step / steps - 0.5) * 0.045;
      positionList.push(...surface(mix(from, to, row / rows) + slant, mix(angleFrom, angleTo, step / steps), out + (row / rows) * 0.09).toArray());
    }
    if (row === rows) break;
    for (let step = 0; step < steps; step += 1) {
      const a = row * (steps + 1) + step;
      indexList.push(a, a + 1, a + steps + 1, a + 1, a + steps + 2, a + steps + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setIndex(indexList);
  const sharp = geometry.toNonIndexed();
  sharp.computeVertexNormals();

  return sharp;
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

// Blades that lie on a hull from the front to the back
function coverHull(hull, {rows, around, long, wide, from = 0, to = 0.94, angleFrom = 0, angleTo = Math.PI * 2, colourAt, random, lift = 0.06, jitter = 0.05}) {
  const {surface} = hull.userData;
  const list = [];
  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  for (let row = 0; row < rows; row += 1) {
    for (let step = 0; step < around; step += 1) {
      const share = mix(from, to, (row + random() * 0.25) / rows);
      const angle = mix(angleFrom, angleTo, (step + (row % 2) * 0.5 + (random() - 0.5) * 0.2) / around);
      const spot = surface(share, angle, 0.04);
      const back = surface(share + 0.04, angle).sub(surface(share - 0.04, angle)).normalize();
      const round = surface(share, angle + 0.06).sub(surface(share, angle - 0.06)).normalize();
      const out = new THREE.Vector3().crossVectors(round, back).normalize();
      if (out.dot(new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0)) < 0) out.negate();
      back.addScaledVector(out, lift + random() * jitter).normalize();
      const side = new THREE.Vector3().crossVectors(out, back).normalize();
      const up = new THREE.Vector3().crossVectors(back, side);
      euler.setFromRotationMatrix(matrix.makeBasis(side, up, back), "YXZ");
      const size = 0.85 + random() * 0.3;
      list.push({x: spot.x, y: spot.y, z: spot.z, w: wide * size, h: wide * size, d: long * size, rx: euler.x, ry: euler.y, rz: euler.z, colour: colourAt(row, step)});
    }
  }

  return list;
}

// A plate cut to a side view, [towards the front, up]; `taper` narrows it towards the front from one place to another
function buildSkull(pointList, wide, bevel, taper) {
  const geometry = buildProfile(pointList, wide, {bevel});
  if (taper) {
    const [from, to, least] = taper;
    const spot = geometry.attributes.position;
    for (let index = 0; index < spot.count; index += 1) spot.setX(index, spot.getX(index) * mix(1, least, clamp((-spot.getZ(index) - from) / (to - from))));
    geometry.computeVertexNormals();
  }

  return geometry;
}

// The fire inside: it boils, and it brightens with the bass
function buildFurnace(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} uniform float time, power; varying vec3 at;
      void main() {
        float boil = fbm3(at * vec3(2.2, 2.2, 1.4) + vec3(0.0, time * 1.7, -time * 2.3));
        float ribs = 0.55 + 0.45 * step(0.3, fract(at.z * 2.6));
        float hot = smoothstep(0.3, 0.75, boil);
        vec3 colour = mix(vec3(0.12, 0.012, 0.0), vec3(1.0, 0.24, 0.02), hot) + vec3(1.0, 0.75, 0.3) * pow(max(boil, 0.0), 6.0) * 5.0;
        gl_FragColor = vec4(colour * ribs * (0.45 + power * 2.3), 1.0);
      }`,
  });
}

// The flat link that carries the name
function buildNameTag() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#6f6a60";
  pen.fillRect(0, 0, 512, 256);
  const random = buildRandom(31);
  for (let number = 0; number < 2600; number += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(20,14,8,0.25)" : "rgba(255,230,180,0.12)";
    pen.fillRect(random() * 512, random() * 256, 1 + random() * 14, 1 + random() * 2);
  }
  pen.strokeStyle = "#221c14";
  pen.lineWidth = 10;
  pen.strokeRect(22, 22, 468, 212);
  pen.font = "900 92px 'Arial Black', Arial";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "#f2e4c0";
  pen.fillText("PJ ABSI", 258, 134);
  pen.fillStyle = "#15100a";
  pen.fillText("PJ ABSI", 253, 129);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({map, metalness: 0.55, roughness: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16});
  const edge = buildSteel(0x6a645a);

  return new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.95, 1.9), [face, face, edge, edge, edge, edge]);          // as thick as a link, so no chain crosses the name
}

export function buildBird() {
  const random = buildRandom(4117);
  const group = new THREE.Group();
  const black = buildSteel(0x14161b, {roughness: 0.26, metalness: 0.9, rim: 1.1});
  const dark = buildSteel(0x2a2e36, {roughness: 0.34});
  const bright = buildSteel(0xc2c8d2, {metalness: 0.96, roughness: 0.17, rim: 0.7});
  const gunmetal = buildSteel(0x555c69, {metalness: 0.92, roughness: 0.24});
  const horn = buildSteel(0x23262e, {metalness: 0.92, roughness: 0.2, rim: 1.2});
  const rubber = new THREE.MeshStandardMaterial({color: 0x0b0b0d, roughness: 0.55, metalness: 0.2});
  const plateMaterial = buildSteel(0xffffff, {side: THREE.DoubleSide, roughness: 0.27, metalness: 0.88, rim: 0.8});
  const feather = buildFeatherShape();
  const plate = buildFeatherShape({split: false, round: 0.6});
  const furnaceUniforms = {time: {value: 0}, power: {value: 0.5}};
  const furnace = buildFurnace(furnaceUniforms);
  const add = (parent, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const cable = (parent, pointList, thick, material = rubber) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pointList.map((point) => new THREE.Vector3(...point))), 40, thick, 8), material);
  const steelTone = (row, step) => tint((row + step) % 7 === 0 ? 0xb4bcc8 : row % 3 === 0 ? 0x5a6270 : 0x1c1f26, random, 0.12);

  // 1. The body: a dark frame under blades on the back; under it the fire, and bands of armour that leave seams
  const trunk = buildHull(BODY, {keel: KEEL});
  const {surface} = trunk.userData;
  add(group, trunk, dark);
  group.add(buildCopies(plate, plateMaterial, coverHull(trunk, {rows: 22, around: 17, long: 1.6, wide: 0.6, random, angleFrom: -0.12, angleTo: Math.PI + 0.12, lift: 0.09, jitter: 0.05, colourAt: steelTone}), {shadow: true}));
  add(group, buildPanel(surface, 0.05, 0.72, -Math.PI + 0.2, -0.2, 0.05), furnace);
  for (let band = 0; band < 7; band += 1) {
    const from = 0.04 + band * 0.099;
    for (const [one, two] of [[-Math.PI + 0.06, -Math.PI / 2 - 0.09], [-Math.PI / 2 + 0.09, -0.06]]) {
      add(group, buildPanel(surface, from, from + 0.064, one, two, 0.2), band % 2 ? gunmetal : black);
      const edge = Array.from({length: 7}, (_, number) => surface(from + Math.abs(number / 6 - 0.5) * 0.045, mix(one, two, number / 6), 0.22).toArray());
      cable(group, edge, 0.035, bright);
      for (const number of [1, 3, 5]) add(group, new THREE.SphereGeometry(0.07, 8, 6), bright, surface(from + 0.035, mix(one, two, number / 6), 0.28).toArray());
    }
  }
  for (const side of SIDES) {
    cable(group, [[side * 0.75, -0.6, -4.3], [side * 1.75, -1.45, -3], [side * 2.05, -1.15, -1.4], [side * 1.9, -0.7, 0.2], [side * 1.1, -0.9, 1.8]], 0.13);
    cable(group, [[side * 0.55, 0.05, -4.6], [side * 1.55, -0.55, -3.4], [side * 2.0, -0.1, -2], [side * 1.7, 0.05, 0.6], [side * 0.85, -0.1, 3.2]], 0.09);
    cable(group, [[side * 0.35, -1.0, -3.9], [side * 0.9, -2.35, -2.6], [side * 1.25, -2.2, -0.6], [side * 0.9, -1.5, 0.9]], 0.075, gunmetal);
  }
  for (let number = 0; number < 11; number += 1) {                    // a ridge of sharp blades along the back
    const at = surface(0.12 + number * 0.07, Math.PI / 2);
    add(group, plate, number % 2 ? bright : black, [0, at.y + 0.08, at.z], [-0.36, 0, Math.PI / 2]).scale.set(0.3, 0.9, 1.7 - number * 0.06);
  }
  // the turbine in the chest
  const turbine = new THREE.Group();
  turbine.position.set(0, -2.28, -2.0);
  turbine.rotation.x = Math.PI / 2 + 0.3;
  group.add(turbine);
  add(turbine, new THREE.TorusGeometry(0.86, 0.17, 10, 36), bright);
  add(turbine, new THREE.TorusGeometry(1.08, 0.09, 8, 36), black, [0, 0, -0.08]);
  add(turbine, new THREE.CircleGeometry(0.84, 32), furnace, [0, 0, -0.12], [Math.PI, 0, 0]);
  const rotor = new THREE.Group();
  turbine.add(rotor);
  for (let number = 0; number < 13; number += 1) {
    const turn = (number / 13) * Math.PI * 2;
    add(rotor, new THREE.BoxGeometry(0.7, 0.14, 0.05), gunmetal, [Math.cos(turn) * 0.46, Math.sin(turn) * 0.46, 0.02], [0.6, 0, turn + 0.3]);
  }
  add(rotor, new THREE.ConeGeometry(0.22, 0.34, 14).rotateX(Math.PI / 2), bright, [0, 0, 0.1]);

  // 2. The head on its neck of blades
  const neck = new THREE.Group();
  neck.position.set(0, 0.95, -4.6);
  group.add(neck);
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, -0.95, 4.6);
  neck.add(neckGroup);
  const throat = buildHull(NECK, {around: 18});
  add(neckGroup, throat, dark);
  neckGroup.add(buildCopies(plate, plateMaterial, coverHull(throat, {rows: 8, around: 14, long: 1.25, wide: 0.42, random, lift: 0.2, jitter: 0.07, to: 0.98, colourAt: (row) => tint(row % 2 ? 0x8a93a2 : 0x171a20, random, 0.1)}), {shadow: true}));
  add(neckGroup, buildPanel(throat.userData.surface, 0.1, 0.9, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45, 0.02), furnace);
  for (let number = 0; number < 5; number += 1) add(neckGroup, buildPanel(throat.userData.surface, 0.08 + number * 0.18, 0.2 + number * 0.18, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6, 0.12), black);
  const headGroup = new THREE.Group();
  neckGroup.add(headGroup);
  add(headGroup, buildSkull([[4.9, 0.95], [5.4, 2.0], [6.5, 2.22], [7.35, 2.08], [7.5, 1.45], [6.9, 1.05], [5.9, 0.82]], 1.16, 0.2), black);
  for (const [x, tall, long] of [[0, 2.24, 3.1], [-0.3, 2.16, 2.6], [0.3, 2.16, 2.6], [-0.56, 1.98, 2.1], [0.56, 1.98, 2.1]]) {       // long plates from brow to nape, their ends free
    add(headGroup, plate, x === 0 ? bright : gunmetal, [x, tall, -7.15], [-0.05, x * 0.14, -x * 0.7]).scale.set(x === 0 ? 0.26 : 0.34, 0.7, long);
  }
  const eyeGlow = new THREE.MeshBasicMaterial({color: new THREE.Color(5, 1.1, 0.08)});
  const eyeCore = new THREE.MeshBasicMaterial({color: new THREE.Color(6, 4.2, 1.6)});
  const eyeList = SIDES.map((side) => {
    add(headGroup, buildSkull([[5.3, 2.02], [6.7, 2.2], [7.75, 2.06], [7.85, 1.84], [6.95, 1.94], [5.9, 1.78], [4.6, 2.12]], 0.34, 0.09), black, [side * 0.74, 0.02, 0], [0, 0, -side * 0.34]);     // the deep brow
    add(headGroup, buildSkull([[5.2, 1.6], [6.0, 1.3], [7.05, 1.24], [7.3, 1.05], [6.2, 0.85], [5.1, 0.95]], 0.14, 0.05), gunmetal, [side * 0.68, 0, 0], [0, -side * 0.06, 0]);                        // the cheek plate
    add(headGroup, buildSkull([[4.4, 1.0], [5.5, 1.25], [6.5, 0.88], [5.4, 0.62], [4.3, 0.55]], 0.1, 0.03), bright, [side * 0.76, -0.04, 0]);
    const eye = new THREE.Group();
    eye.position.set(side * EYE[0], EYE[1], EYE[2]);
    eye.lookAt(side * 2.4, EYE[1] + 0.15, EYE[2] - 1.1);
    eye.position.set(side * EYE[0], EYE[1], EYE[2]);
    headGroup.add(eye);
    eye.rotation.set(0, side * 1.22, 0);
    const iris = add(eye, new THREE.SphereGeometry(0.29, 24, 16).scale(1.15, 0.86, 0.5), eyeGlow);
    add(iris, new THREE.SphereGeometry(0.11, 16, 12).scale(1.2, 1, 0.6), eyeCore, [0, 0, 0.11]);
    add(iris, new THREE.BoxGeometry(0.05, 0.46, 0.05), rubber, [0, 0, 0.19]);
    add(eye, new THREE.TorusGeometry(0.36, 0.085, 8, 30).scale(1.12, 0.86, 1), black, [0, 0, 0.03]);
    add(eye, new THREE.TorusGeometry(0.47, 0.035, 6, 30).scale(1.15, 0.84, 1), bright, [0, 0, -0.04]);
    const lamp = new THREE.PointLight(0xff5a08, 9, 4.5, 1.4);
    lamp.position.set(side * 1.35, EYE[1] - 0.05, EYE[2] - 0.25);
    headGroup.add(lamp);
    cable(headGroup, [[side * 0.55, 1.05, -6.7], [side * 0.8, 0.75, -5.9], [side * 0.72, 0.55, -4.9], [side * 0.9, 0.3, -3.8]], 0.075);
    cable(headGroup, [[side * 0.5, 0.85, -6.3], [side * 0.62, 0.45, -5.5], [side * 0.5, 0.2, -4.6], [side * 0.7, -0.3, -3.7]], 0.055, gunmetal);
    add(headGroup, new THREE.CylinderGeometry(0.2, 0.2, 0.18, 14).rotateZ(Math.PI / 2), bright, [side * 0.66, 1.18, -5.55]);
    return {iris, lamp};
  });
  // The beak: heavy, hooked, a tooth on its edge and a bright line along the cut
  add(headGroup, buildSkull([[7.15, 2.06], [8.1, 2.1], [8.95, 1.82], [9.38, 1.18], [9.32, 0.12], [8.98, 0.5], [8.72, 1.02], [8.3, 1.06], [8.14, 0.86], [7.92, 1.14], [7.2, 1.2]], 0.92, 0.2, [7.4, 9.4, 0.16]), horn);
  add(headGroup, buildSkull([[6.7, 1.06], [7.9, 1.0], [8.5, 0.9], [8.62, 0.6], [7.8, 0.45], [6.6, 0.55]], 0.66, 0.12, [7.0, 8.7, 0.25]), gunmetal);
  for (const side of SIDES) {
    cable(headGroup, [[side * 0.5, 1.22, -7.1], [side * 0.4, 1.13, -7.9], [side * 0.25, 1.05, -8.5], [side * 0.12, 0.9, -9.05], [0, 0.25, -9.3]], 0.04, bright);
    for (let number = 0; number < 3; number += 1) add(headGroup, new THREE.BoxGeometry(0.04, 0.07, 0.36), rubber, [side * (0.44 - number * 0.06), 1.72 - number * 0.1, -7.6 - number * 0.3], [0.25, 0, 0]);
  }

  // 3. The wings: a tapered bone under rows of blades, pistons at the root, and the long flight blades, each a band of the equalizer
  const boneShape = buildSweep([[0, 0, 0], [0, 0.02, 0.5], [0, 0, 1]], (share) => [0.5 - share * 0.22, 0.42 - share * 0.2], {around: 10, steps: 10, square: 0.7});
  const jointShape = new THREE.CylinderGeometry(0.46, 0.46, 0.42, 14);
  const rod = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const wingList = SIDES.map((side) => {
    const flightList = [];
    // [bone, share along it, length, width, the angle from straight back towards the tip, height over the wing, the share for the equalizer]
    for (let number = 0; number < 9; number += 1) flightList.push({bone: 0, at: (number + 0.3) / 9, long: 3.0 + number * 0.1, wide: 0.92, angle: -0.05 + number * 0.012, lift: -0.02, band: number / 48});
    for (let number = 0; number < 19; number += 1) flightList.push({bone: 1, at: (number + 0.3) / 19, long: 3.9 + Math.sin(number / 18 * Math.PI) * 0.3, wide: 0.8, angle: 0.05 + number * 0.014, lift: 0.0, band: (9 + number) / 48});
    for (let number = 0; number < 13; number += 1) {
      const share = number / 12;
      flightList.push({bone: 2, at: Math.min(1, share * 1.06), long: 4.4 + share ** 1.4 * 7.4, wide: 0.82 - share * 0.24, angle: 0.3 + share ** 1.1 * 1.05, lift: 0.02, band: (28 + number * 1.6) / 48});
    }
    const covertList = [];
    for (const [row, rows] of [[0, {long: 2.0, wide: 0.62, lift: 0.12, back: 0.0, count: [10, 19, 15]}], [1, {long: 1.4, wide: 0.5, lift: 0.24, back: -0.1, count: [12, 22, 17]}],
                               [2, {long: 0.95, wide: 0.4, lift: 0.34, back: -0.24, count: [14, 26, 20]}], [3, {long: 1.6, wide: 0.6, lift: -0.16, back: -0.05, count: [10, 18, 14]}],
                               [1, {long: 1.35, wide: 0.62, lift: 0.43, back: -0.56, count: [14, 24, 20]}], [3, {long: 1.35, wide: 0.62, lift: -0.4, back: -0.58, count: [14, 24, 20]}],
                               [2, {long: 0.95, wide: 0.55, lift: 0.3, back: -0.66, count: [14, 24, 20]}]]) {       // the last three close the front edge over the bones
      rows.count.forEach((count, bone) => {
        for (let number = 0; number < count; number += 1) {
          const at = (number + 0.2 + random() * 0.3) / count;
          covertList.push({bone, at, long: rows.long * (0.85 + random() * 0.3) * (bone === 2 ? 1 - at * 0.45 : 1), wide: rows.wide, angle: (bone === 2 ? at * 1.15 + 0.2 : 0.06) + (random() - 0.5) * 0.08, lift: rows.lift, back: rows.back, row});
        }
      });
    }
    const flightMaterial = buildSteel(0xffffff, {side: THREE.DoubleSide, roughness: 0.22, metalness: 0.92, rim: 0.85});
    const flight = buildCopies(feather, flightMaterial, flightList.map((_, number) => ({colour: tint(number % 3 === 0 ? 0x8d97a8 : 0x343b47, random, 0.1)})), {shadow: true});
    const coverts = buildCopies(plate, plateMaterial, covertList.map(({row, at}) => ({colour: tint(row === 2 && Math.floor(at * 9) % 4 === 0 ? 0xaab2c0 : [0x16191f, 0x2b303a, 0x454c59, 0x1e222a][row], random, 0.14)})), {shadow: true});
    flight.frustumCulled = coverts.frustumCulled = false;
    group.add(flight, coverts);
    const boneList = BONES.map(() => add(group, boneShape, gunmetal));
    const edgeList = BONES.map(() => add(group, boneShape, bright));
    const jointList = BONES.map(() => add(group, jointShape, bright));
    const pistonList = [{from: [side * 1.35, -0.75, -1.0], share: 0.72}, {from: [side * 1.0, 1.35, -3.7], share: 0.55}, {from: [side * 1.25, -0.2, -3.6], share: 0.9}].map(({from, share}) => {
      const sleeve = add(group, rod, black);
      const shaft = add(group, rod, bright);
      add(group, new THREE.SphereGeometry(0.28, 12, 10), gunmetal, from);
      const end = add(group, new THREE.SphereGeometry(0.24, 12, 10), gunmetal);
      return {from: new THREE.Vector3(...from), share, sleeve, shaft, end};
    });
    return {side, flightList, covertList, flight, coverts, boneList, edgeList, jointList, pistonList, joints: Array.from({length: 4}, () => new THREE.Vector3()), up: [0, 0, 0]};
  });

  // 4. The tail: a fan of long blades
  const tailCount = 14;
  const tailMaterial = buildSteel(0xffffff, {side: THREE.DoubleSide, roughness: 0.24, metalness: 0.9, rim: 0.9});
  const tail = buildCopies(feather, tailMaterial, Array.from({length: tailCount}, (_, number) => ({colour: tint(number % 2 ? 0x6b7484 : 0x262b35, random, 0.08)})), {shadow: true});
  const bars = buildCopies(plate, plateMaterial, Array.from({length: tailCount}, (_, number) => ({colour: tint(number % 3 ? 0x1a1d24 : 0xaab2c0, random)})), {shadow: true});
  tail.frustumCulled = bars.frustumCulled = false;
  group.add(tail, bars);

  // 5. The legs: armoured thighs, pistons, shins, and four toes with talons as long as the head
  const talonShape = buildSweep([[0, 0, 0], [0, -0.04, 0.34], [0, -0.3, 0.64], [0, -0.74, 0.74]], (share) => [0.15 * (1 - share) + 0.006, 0.2 * (1 - share) + 0.006], {around: 8, steps: 14, square: 0.75});
  const toeShape = buildSweep([[0, 0, 0], [0, 0.04, 0.5], [0, 0, 1]], (share) => [0.19 - share * 0.03, 0.21 - share * 0.04], {around: 8, steps: 6, square: 0.65});
  const thighShape = buildHull([[0, 0, 0.42, 0.42], [0.5, 0, 0.74, 0.74], [1.4, 0, 0.48, 0.48], [2.0, 0, 0.28, 0.28]], {around: 14});
  const legList = SIDES.map((side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 1.05, -1.35, 0.5);
    group.add(hip);
    add(hip, thighShape, dark);
    hip.add(buildCopies(plate, plateMaterial, coverHull(thighShape, {rows: 5, around: 11, long: 0.95, wide: 0.42, random, lift: 0.14, colourAt: (row) => tint(row % 2 ? 0x9aa2b0 : 0x1d2027, random)}), {shadow: true}));
    const knee = new THREE.Group();
    knee.position.set(0, 0, 2);
    hip.add(knee);
    add(knee, new THREE.CylinderGeometry(0.36, 0.36, 0.72, 14), bright, [0, 0, 0], [0, 0, Math.PI / 2]);
    add(knee, boneShape, gunmetal).scale.set(0.72, 0.72, 1.9);
    for (const off of [-0.3, 0.3]) {
      add(knee, new THREE.CylinderGeometry(0.11, 0.11, 0.9, 10), black, [off, -0.34, 0.62], [Math.PI / 2, 0, 0]);
      add(knee, new THREE.CylinderGeometry(0.065, 0.065, 1.7, 8), bright, [off, -0.34, 1.0], [Math.PI / 2, 0, 0]);
    }
    for (let ring = 0; ring < 5; ring += 1) add(knee, new THREE.BoxGeometry(0.62, 0.13, 0.28), black, [0, 0.3, 0.35 + ring * 0.3], [0.3, 0, 0]);
    const ankle = new THREE.Group();
    ankle.position.set(0, 0, 1.9);
    knee.add(ankle);
    add(ankle, new THREE.SphereGeometry(0.36, 14, 10), black);
    const foot = new THREE.Group();
    foot.scale.setScalar(1.6);
    ankle.add(foot);
    const toeList = [[-0.6, 1], [0, 1.14], [0.6, 1], [Math.PI, 0.86]].map(([turn, size]) => {
      const root = new THREE.Group();
      root.rotation.order = "YXZ";
      root.rotation.y = turn;
      foot.add(root);
      const first = new THREE.Group();
      const second = new THREE.Group();
      second.position.z = 0.7 * size;
      const claw = new THREE.Group();
      claw.position.z = 0.55 * size;
      root.add(first);
      first.add(second);
      second.add(claw);
      add(first, toeShape, gunmetal).scale.set(1, 1, 0.7 * size);
      add(second, toeShape, black).scale.set(0.85, 0.85, 0.55 * size);
      add(second, new THREE.CylinderGeometry(0.19, 0.19, 0.36, 10).rotateZ(Math.PI / 2), bright);
      add(claw, talonShape, horn).scale.setScalar(1.35 * size);
      cable(claw, [[0, -0.02, 0.05], [0, -0.14, 0.55 * size], [0, -0.62 * size, 0.92 * size]], 0.03, bright);
      return {first, second, claw};
    });
    return {side, hip, knee, ankle, toeList};
  });

  // 6. The broken chains, at both legs and at the wrists; the last link of each is torn open
  const linkShape = new THREE.TorusGeometry(0.36, 0.1, 8, 20).scale(0.66, 1, 1);
  const chainList = [{leg: 0, count: 14}, {leg: 1, count: 18}, {wing: 0, count: 12}, {wing: 1, count: 10}];
  const chainMaterial = buildSteel(0x6e665c, {metalness: 0.85, roughness: 0.45});
  const links = buildCopies(linkShape, chainMaterial, Array.from({length: chainList.reduce((sum, chain) => sum + chain.count, 0)}, () => ({})), {shadow: true});
  links.frustumCulled = false;
  group.add(links);
  const cuffList = legList.map(({knee}) => add(knee, new THREE.TorusGeometry(0.54, 0.19, 10, 24), chainMaterial, [0, 0, 1.25]));
  const wristList = SIDES.map(() => add(group, new THREE.TorusGeometry(0.54, 0.18, 8, 24), chainMaterial));
  const tag = buildNameTag();
  group.add(tag);

  const object = new THREE.Object3D();
  const [a, b, c, axis, normal, across] = Array.from({length: 6}, () => new THREE.Vector3());
  const way = (side, back, up, into) => into.set(side * Math.cos(up) * Math.cos(back), Math.sin(up), Math.cos(up) * Math.sin(back));

  function setFeather(mesh, number, root, direction, up, wide, long) {
    axis.copy(direction).normalize();
    normal.copy(up).addScaledVector(axis, -up.dot(axis)).normalize();
    across.crossVectors(normal, axis);
    object.matrix.makeBasis(across.multiplyScalar(wide), normal.multiplyScalar(wide), axis.multiplyScalar(long)).setPosition(root);
    mesh.setMatrixAt(number, object.matrix);
  }

  // `lift`: how high the upper arm, forearm and hand stand, in radians; `fold` 0 open to 1 closed; `fan` how far the flight blades spread
  function poseWing(wing, {lift, fold, fan, sweep, band, glow, time, shake, raised}) {
    const {side, joints, up} = wing;
    joints[0].set(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    for (let bone = 0; bone < 3; bone += 1) {
      const back = mix(OPEN[bone], FOLDED[bone], fold) + sweep * (0.4 + bone * 0.3);
      up[bone] = mix(lift[bone], [-0.12, -0.04, -0.1][bone], fold ** 0.7) + raised * [1, 0.8, 0.62][bone];       // `raised`: blown upward by the air of a fall
      joints[bone + 1].copy(way(side, back, up[bone], a)).multiplyScalar(BONES[bone]).add(joints[bone]);
      const from = joints[bone];
      for (const [mesh, ahead, thick] of [[wing.boneList[bone], 0, 0.82], [wing.edgeList[bone], -0.62, 0.2]]) {
        mesh.position.copy(from);
        mesh.position.z += ahead * (1 - bone * 0.22);
        mesh.lookAt(group.localToWorld(b.copy(joints[bone + 1]).setZ(joints[bone + 1].z + ahead * (0.8 - bone * 0.22))));
        mesh.scale.set(thick * (1 - bone * 0.16), thick * (1 - bone * 0.16) * (1 - fold * 0.3), BONES[bone]);
      }
      wing.jointList[bone].position.copy(joints[bone]);
      wing.jointList[bone].scale.setScalar(1 - bone * 0.22);
    }
    for (const {from, share, sleeve, shaft, end} of wing.pistonList) {
      a.copy(joints[0]).lerp(joints[1], share);
      a.y -= 0.25;
      end.position.copy(a);
      const long = a.distanceTo(from);
      group.localToWorld(b.copy(a));
      for (const [mesh, thick, part] of [[sleeve, 0.19, 0.56], [shaft, 0.095, 1]]) {
        mesh.position.copy(from);
        mesh.lookAt(b);
        mesh.scale.set(thick, thick, long * part);
      }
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
      const closed = mix(1, item.bone === 2 ? 0.8 : 0.66, fold);
      // folded, the blades cup the body: broader, and their upper face turned outwards
      setFeather(mesh, number, c, b, a.set(-side * Math.sin(elevation) + side * (0.02 + fold * 0.55), Math.cos(elevation), -0.05), item.wide * wideScale * (1 + fold * 0.25), item.long * lengthScale * closed);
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
      if (chain.leg !== undefined) group.worldToLocal(legList[chain.leg].knee.localToWorld(a.set(0, -0.5, 1.25)));
      else a.copy(wingList[chain.wing].joints[2]).y -= 0.5;
      for (let number = 0; number < chain.count; number += 1, index += 1) {
        const swing = Math.sin(time * 5.2 - number * 0.6 + which * 2) * flutter * Math.min(1, number / 4);
        b.set(hang.x + swing * 0.4, hang.y + swing * 0.5, hang.z).normalize();
        object.position.copy(a).addScaledVector(b, 0.26);
        object.quaternion.setFromUnitVectors(c.set(0, 1, 0), b);
        object.rotateY(number % 2 ? Math.PI / 2 : 0);
        object.scale.setScalar(number === chain.count - 1 ? 1.15 : 1);
        object.updateMatrix();
        links.setMatrixAt(index, object.matrix);
        if (which === 1 && number === 11) {                       // low on the chain, clear of the talons; it stays level in the world, so the name reads
          tag.position.copy(a).addScaledVector(b, 0.3);
          tag.quaternion.copy(group.quaternion).invert();
          tag.rotateY(0.15 * Math.sin(time * 2.1));
          tag.scale.setScalar(1.5);
        }
        a.addScaledVector(b, 0.53);
      }
    });
    links.instanceMatrix.needsUpdate = true;
  }

  return {group, wingList, cuffList,
    // Every part of one moment. `headYaw` and `headPitch` turn the head; `legs` 0 tucked back to 1 stretched down; `grip` closes the toes;
    // `bass` feeds the fire inside
    pose({lift = [0.1, 0.1, 0.05], fold = 0, fan = 1, sweep = 0, tailFan = 0.5, tailPitch = 0, headYaw = 0, headPitch = 0, legs = 0, grip = 0.4, band = null, glow = 1, eye = 1,
          time = 0, shake = 0, raised = 0, bass = 0.5, hang = {x: 0, y: -0.5, z: 0.85}, flutter = 0.25}) {
      neck.rotation.set(headPitch, headYaw, headYaw * -0.15, "YXZ");
      for (const {iris, lamp} of eyeList) {
        iris.scale.setScalar(0.8 + eye * 0.25);
        lamp.intensity = 9 * eye;
      }
      eyeGlow.color.setRGB(5 * eye, 1.1 * eye, 0.08 * eye);
      eyeCore.color.setRGB(6 * eye, 4.2 * eye, 1.6 * eye);
      furnaceUniforms.time.value = time;
      furnaceUniforms.power.value = bass * eye;
      rotor.rotation.z = time * 9;
      group.updateMatrixWorld(true);
      for (const wing of wingList) poseWing(wing, {lift, fold, fan, sweep, band, glow, time, shake, raised});
      wingList.forEach((wing, number) => wristList[number].position.copy(wing.joints[2]).y -= 0.12);
      for (let number = 0; number < tailCount; number += 1) {
        const share = number / (tailCount - 1) * 2 - 1;
        const turn = share * mix(0.09, 0.55, tailFan);
        const level = band ? band(Math.abs(share)) : 0;
        b.set(Math.sin(turn), Math.sin(tailPitch) - Math.abs(share) * 0.04, Math.cos(turn));
        c.set(share * 0.45, 0.5 - Math.abs(share) * 0.12 + (number % 2) * 0.03, 4.3);
        setFeather(tail, number, c, b, a.set(0, 1, 0), 1.05, (7.4 - share * share * 0.3) * (1 + level * 0.1));
        tail.glowList.setX(number, level ** 2 * glow * 0.7);
        c.y += 0.14;
        setFeather(bars, number, c, b, a, 0.9, 3.4);
      }
      tail.instanceMatrix.needsUpdate = tail.glowList.needsUpdate = bars.instanceMatrix.needsUpdate = true;
      for (const leg of legList) {
        leg.hip.rotation.set(mix(-0.12, 1.15, legs), leg.side * 0.12, 0);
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
    readHead(into) { return headGroup.localToWorld(into.set(0, 1.5, -7.0)); },
    readBeak(into) { return headGroup.localToWorld(into.set(0, 0.9, -9.2)); },
    readWing(side, share, into) {
      const {joints} = wingList[side < 0 ? 0 : 1];
      const place = clamp(share) * 3;
      const bone = Math.min(2, Math.floor(place));
      return group.localToWorld(into.copy(joints[bone]).lerp(joints[bone + 1], place - bone));
    },
  };
}
