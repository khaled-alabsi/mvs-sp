// The vehicles of the effect `pinball`: six kinds of our own (sedan, coupe, pickup, wagon, bus, truck) with glass, chrome, wheels and lamps.
// `multiball` pours them out of the far gate, and at the sides of the street pairs of them crash on beats, with dents and a list of the hits.
// `spill` is what slides off the lifted table and falls: vehicles, signs and sheets of water. Every place is a formula of the time.
import * as THREE from "three";
import {TessellateModifier} from "three/addons/modifiers/TessellateModifier.js";
import {ball, box, buildBin, can, gloss, lamp, lathe, matte, metal, picture, ring} from "./pinball-shapes.js";
import {BACK, FRONT, HALF_WIDE} from "./pinball-course.js";
import {GATE} from "./pinball-events.js";
import {clamp, mix, smooth} from "./song.js";

const holder = new THREE.Object3D();
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
const PAINTS = [0x1d46a8, 0x0f6b64, 0x5a2288, 0x1f6b35, 0xcfc8b4, 0x2c3142, 0xb8680c, 0xdca010, 0x2a7ab8];

// A body cut from its side view: points [z, y] of its top from the rear to the front, over a floor with round arches above the wheels
function hull(topList, width, {floor = 0.42, arches = [], arch = 0.56, bevel = 0.14} = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(topList[0][0], floor);
  for (const [z, y] of topList) shape.lineTo(z, y);
  shape.lineTo(topList.at(-1)[0], floor);
  for (const z of [...arches].sort((one, two) => two - one)) {
    shape.lineTo(z + arch, floor);
    shape.absarc(z, floor, arch, 0, Math.PI, false);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel * 0.6, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10})
    .translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
}

const KINDS = [
  {name: "sedan", long: 4.6, width: 1.95, axles: [-1.45, 1.45],
   lower: [[-2.3, 0.98], [-2.0, 1.1], [0.8, 1.12], [2.0, 0.94], [2.3, 0.72]],
   glass: [[-1.45, 1.05], [-0.98, 1.72], [0.3, 1.75], [1.02, 1.05]], roof: [[-1.06, 1.68], [-0.9, 1.84], [0.2, 1.87], [0.4, 1.68]]},
  {name: "coupe", long: 4.5, width: 1.98, axles: [-1.38, 1.45],
   lower: [[-2.25, 0.9], [-1.9, 1.06], [0.55, 1.06], [1.9, 0.9], [2.25, 0.64]],
   glass: [[-1.85, 1.0], [-0.6, 1.6], [0.1, 1.62], [0.78, 1.0]], roof: [[-0.85, 1.52], [-0.55, 1.68], [0.05, 1.7], [0.22, 1.54]]},
  {name: "pickup", long: 5.1, width: 2.05, axles: [-1.6, 1.62],
   lower: [[-2.55, 1.02], [-0.45, 1.04], [-0.4, 1.2], [1.35, 1.2], [2.4, 1.08], [2.55, 0.82]],
   glass: [[-0.3, 1.15], [-0.22, 1.98], [0.75, 2.0], [1.32, 1.15]], roof: [[-0.36, 1.92], [-0.28, 2.12], [0.72, 2.14], [0.9, 1.9]]},
  {name: "wagon", long: 4.8, width: 1.95, axles: [-1.5, 1.52],
   lower: [[-2.4, 0.98], [-2.3, 1.12], [0.85, 1.12], [2.1, 0.94], [2.4, 0.72]],
   glass: [[-2.26, 1.05], [-2.1, 1.82], [0.32, 1.84], [1.05, 1.05]], roof: [[-2.2, 1.76], [-2.05, 1.94], [0.2, 1.96], [0.45, 1.76]]},
  {name: "bus", long: 7.2, width: 2.4, axles: [-2.25, 2.3],
   lower: [[-3.6, 1.62], [3.45, 1.62], [3.6, 1.25]],
   glass: [[-3.52, 1.55], [-3.52, 2.55], [3.36, 2.55], [3.54, 1.55]], roof: [[-3.6, 2.48], [-3.4, 2.95], [3.1, 2.95], [3.45, 2.48]]},
  {name: "truck", long: 6.8, width: 2.35, axles: [-2.2, 2.25],
   lower: [[-3.4, 0.95], [1.3, 0.95], [1.38, 1.72], [3.0, 1.66], [3.4, 1.3]],
   glass: [[1.4, 1.65], [1.45, 2.5], [2.6, 2.52], [3.05, 1.65]], roof: [[1.3, 2.42], [1.42, 2.75], [2.55, 2.75], [2.82, 2.42]]},
];

// The five paints of a vehicle: what takes its colour, what is dark, chrome, head lamps, tail lamps
function buildShape(kind, random) {
  const paints = [0, 1, 2, 3, 4].map(() => new THREE.MeshBasicMaterial());
  const bins = paints.map(() => buildBin());
  const [body, dark, chrome, head, tail] = bins.map((bin, number) => (geometry, spot) => bin.add(geometry, paints[number], spot));
  const {name, long, width, axles} = KINDS[kind];
  const half = width / 2;
  body(hull(KINDS[kind].lower, width, {arches: axles}));
  dark(hull(KINDS[kind].glass, width - 0.22, {floor: 1.05, bevel: 0.06}));
  body(hull(KINDS[kind].roof, width - 0.16, {floor: KINDS[kind].roof[0][1], bevel: 0.08}));
  const [from, to] = [KINDS[kind].glass[1][0], KINDS[kind].glass[2][0]];
  const [low, high] = [KINDS[kind].glass[0][1], KINDS[kind].glass[1][1]];
  const pillars = name === "bus" ? 8 : 2;
  for (let number = 0; number <= pillars; number += 1) body(box(width - 0.14, high - low, 0.11, 0.03), {y: (low + high) / 2, z: mix(from, to, number / pillars)});
  dark(box(width - 0.35, 0.34, long - 0.7, 0.1), {y: 0.55});
  for (const x of [-half + 0.08, half - 0.08]) {
    for (const z of name === "truck" ? [...axles, axles[0] + 1.05] : axles) {
      dark(can(0.43, 0.43, 0.34, 22), {x, y: 0.43, z, rz: Math.PI / 2});
      dark(ring(0.36, 0.09, 24, 8), {x: x * 1.13, y: 0.43, z, ry: Math.PI / 2});
      chrome(can(0.23, 0.23, 0.1, 18), {x: x * 1.2, y: 0.43, z, rz: Math.PI / 2});
      chrome(ball(0.1, 10, 8), {x: x * 1.25, y: 0.43, z});
    }
    chrome(box(0.05, 0.07, long - 1.1, 0.02), {x: x * 1.09, y: 0.99});
  }
  for (const end of [-1, 1]) chrome(box(width + 0.12, 0.2, 0.22, 0.09), {y: 0.56, z: end * (long / 2 + 0.06)});
  const nose = KINDS[kind].lower.at(-1)[1];
  for (let number = -2; number <= 2; number += 1) chrome(box(0.08, 0.3, 0.08, 0.02), {x: number * 0.17, y: nose - 0.05, z: long / 2 + 0.08});
  for (const x of [-half + 0.34, half - 0.34]) {
    chrome(ring(0.17, 0.035, 20, 6), {x, y: nose, z: long / 2 + 0.1});
    head(ball(0.15, 12, 8), {x, y: nose, z: long / 2 + 0.05});
    tail(box(0.36, 0.17, 0.1, 0.04), {x, y: 0.86, z: -long / 2 - 0.08});
  }
  for (const x of [-half - 0.14, half + 0.14]) body(box(0.22, 0.16, 0.2, 0.06), {x, y: low + 0.18, z: KINDS[kind].glass[3][0] - 0.15});
  if (name === "pickup") {
    for (const x of [-half + 0.1, half - 0.1]) body(box(0.16, 0.45, 2.0, 0.05), {x, y: 1.2, z: -1.5});
    body(box(width, 0.45, 0.16, 0.05), {y: 1.2, z: -2.48});
    for (let number = 0; number < 4; number += 1) dark(box(0.7, 0.55, 0.7, 0.06), {x: number % 2 ? 0.42 : -0.42, y: 1.3 + random() * 0.15, z: -1.1 - Math.floor(number / 2) * 0.85, ry: random() - 0.5});
  }
  if (name === "wagon") {
    for (const x of [-0.7, 0.7]) chrome(box(0.07, 0.07, 2.2, 0.03), {x, y: 2.08, z: -0.9});
    body(box(1.2, 0.34, 0.8, 0.1), {y: 2.27, z: -1.3});
    dark(box(0.9, 0.3, 0.6, 0.08), {y: 2.25, z: -0.45, ry: 0.2});
  }
  if (name === "bus") {
    for (let z = -3.2; z <= 3.2; z += 0.8) head(box(width + 0.02, 0.07, 0.3, 0.02), {y: 2.66, z});
    for (const z of [-2, 0.2, 2.1]) { dark(box(1.1, 0.12, 0.9, 0.05), {y: 2.98, z}); chrome(box(0.8, 0.1, 0.6, 0.04), {y: 3.05, z}); }
    for (const x of [-0.85, 0.85]) chrome(box(0.08, 0.1, 6.2, 0.03), {x, y: 2.99, z: -0.1});
  }
  if (name === "truck") {
    for (let z = -3.2; z <= 0.8; z += 0.5) dark(box(width - 0.3, 0.06, 0.12, 0.02), {y: 3.32, z});
    for (const x of [-width / 2 + 0.08, width / 2 - 0.08]) for (const z of [-3.3, -1.2, 0.9]) tail(ball(0.09, 8, 6), {x, y: 3.34, z});
    for (let number = 0; number < 3; number += 1) dark(box(0.55, 0.3, 0.55, 0.06), {x: random() - 0.5, y: 3.45, z: -2.6 + number * 1.2, ry: random()});
    body(box(width, 2.3, 4.4, 0.16, 3), {y: 2.15, z: -1.2});
    for (let z = -3.1; z <= 0.8; z += 0.65) chrome(box(width + 0.05, 2.1, 0.06, 0.02), {y: 2.15, z});
    for (const x of [-0.8, 0, 0.8]) head(ball(0.08, 8, 6), {x, y: 2.82, z: 2.55});
  }
  const list = bins.map((bin) => bin.finish(new THREE.Group()).children[0].geometry);
  // the same body with a side pushed in: one with its left crumpled, one with its right
  const fine = new TessellateModifier(0.24, 6).modify(list[0]);
  const dented = [-1, 1].map((side) => {
    const own = fine.clone();
    const spots = own.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
      const near = clamp(1 - Math.hypot(z - long * 0.18, (y - 0.9) * 1.6) / 1.5);
      if (x * side > half * 0.35 && near > 0) spots.setXYZ(index, x - side * near * (0.46 + 0.14 * Math.sin(z * 11 + y * 17)), y + near * 0.09 * Math.sin(z * 13), z + near * 0.12 * Math.sin(y * 15));
    }
    own.computeVertexNormals();
    return own;
  });
  return {list, dented, long, width};
}

function buildGate() {
  const frame = buildBin();
  const teal = gloss(0x12808a);
  const brass = metal(0xe0a846, 0.22);
  const bulbs = [lamp(0xff4a90, 2.6), lamp(0xffc050, 2.6)];
  for (const x of [-15.5, 15.5]) frame.add(lathe([[2.6, 0], [2, 1], [1.6, 17], [2.4, 18], [1.2, 20], [0.001, 23]], 24), teal, {x});
  frame.add(ring(15.5, 0.8, 64, 10, Math.PI), brass, {y: 18, sy: 0.55});
  for (let number = 0; number <= 24; number += 1) {
    const at = (number / 24) * Math.PI;
    frame.add(ball(0.5, 10, 8), bulbs[number % 2], {x: Math.cos(at) * 15.5, y: 18 + Math.sin(at) * 8.5, z: 1});
  }
  const gate = frame.finish(new THREE.Group());
  const red = gloss(0xb8182c);
  const doorList = [-1, 1].map((half) => {
    const hinge = new THREE.Group();
    const leaf = buildBin();
    leaf.add(box(13.5, 16, 0.8, 0.3), red, {x: -half * 6.75, y: 8});
    for (let y = 2; y < 16; y += 3.4) leaf.add(box(12.6, 0.35, 1, 0.12), brass, {x: -half * 6.75, y});
    for (let y = 3.7; y < 15; y += 3.4) for (let x = 2; x < 13; x += 2.6) leaf.add(ball(0.3, 8, 6), brass, {x: -half * x, y, z: 0.45});
    leaf.finish(hinge);
    hinge.position.x = half * 14;
    gate.add(hinge);
    return {hinge, half};
  });
  gate.position.z = GATE;
  return {gate, doorList};
}

const vehiclePaints = () => [gloss(0xffffff, {roughness: 0.22, metalness: 0.45}), gloss(0x0c1220, {roughness: 0.08, metalness: 0.5}),
                             metal(0xdfe6f2, 0.16), lamp(0xffefc0, 1.5), lamp(0xff2410, 1.6)];

// `beats` are the times of the event's beats, `carZ` the red car's z at a time
export function buildMultiball(random, {beats, from, carZ}) {
  const group = new THREE.Group();
  const shapes = KINDS.map((_, kind) => buildShape(kind, random));
  const paints = vehiclePaints();
  // who drives: singles that weave down the middle, and pairs at the sides that meet on every second beat
  const items = [];
  for (let number = 0; number < 66; number += 1) {
    items.push({kind: number % 6, late: (number + random()) / 66, x: random() * 44, sway: (random() < 0.5 ? -1 : 1) * (1 + random() * 3), speed: 24 + random() * 16, pair: null, phase: random() * 6});
  }
  const hits = [];
  beats.filter((t, number) => number % 2 === 0 && t > from + 0.5).forEach((t, number) => {
    const side = number % 2 ? 1 : -1;
    const hit = {t, x: side * (7.4 + random() * 0.4), z: carZ(t) - [9, 20, 2, 27, 14][number % 5]};
    if (hit.z < GATE + 14) return;
    hits.push(hit);
    const speed = 30 + random() * 8;
    const way = hit.z - (GATE + 2);
    const own = (-speed + Math.sqrt(speed * speed + 12 * way)) / 6;     // how long before the hit it came through the gate
    for (const half of [-1, 1]) items.push({kind: Math.floor(random() * 6), pair: {hit, half, speed, own}, phase: random() * 6});
  });
  const meshes = KINDS.map((_, kind) => {
    const own = items.filter((item) => item.kind === kind);
    own.forEach((item, number) => { item.place = number; });
    const make = (geometry, paint) => {
      const mesh = new THREE.InstancedMesh(geometry, paint, Math.max(1, own.length));
      mesh.frustumCulled = false;
      mesh.userData.moves = true;
      mesh.castShadow = paint === paints[0];
      group.add(mesh);
      return mesh;
    };
    const parts = shapes[kind].list.map((geometry, part) => make(geometry, paints[part]));
    const bent = shapes[kind].dented.map((geometry) => make(geometry, paints[0]));
    own.forEach((item) => {
      const colour = new THREE.Color(PAINTS[Math.floor(random() * PAINTS.length)]);
      for (const mesh of [parts[0], ...bent]) mesh.setColorAt(item.place, colour);
    });
    return {parts, bent};
  });
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false,
    map: picture(128, 128, (pen) => {
      const soft = pen.createRadialGradient(64, 64, 10, 64, 64, 62);
      soft.addColorStop(0, "rgba(0,0,0,0.8)"); soft.addColorStop(1, "rgba(0,0,0,0)");
      pen.fillStyle = soft; pen.fillRect(0, 0, 128, 128);
    })}), items.length);
  shade.frustumCulled = false;
  group.add(shade);
  const {gate, doorList} = buildGate();

  // `start` is the start of the event or null; `car` the red car's place, which every vehicle leaves free
  group.show = (t, start, car) => {
    const age = start === null ? -1 : t - start;
    group.visible = age >= -0.2;
    const open = start === null ? 0 : smooth(0, 1.1, age);
    for (const {hinge, half} of doorList) hinge.rotation.y = -half * open * 1.9;
    if (!group.visible) return;
    items.forEach((item, number) => {
      let x;
      let z;
      let yaw = 0;
      let lean = 0;
      let lift = 0;
      let dent = 0;
      if (item.pair) {
        const {hit, half, speed, own} = item.pair;
        const before = hit.t - t;
        if (before > 0) {
          const o = own - before;
          z = o < 0 ? -9999 : GATE + 2 + speed * o + 3 * o * o;
          const gap = 1.12 + 1.4 * smooth(0, 1.1, before);
          x = hit.x + half * gap;
          yaw = -half * 0.16 * smooth(0.9, 0.1, before);
        } else {
          const after = -before;
          z = hit.z + 9 * after + 8 * (1 - Math.exp(-after * 3));
          x = hit.x + half * (1.12 + 0.55 * (1 - Math.exp(-after * 5)));
          yaw = half * 0.55 * (1 - Math.exp(-after * 3));
          lean = half * 0.2 * Math.exp(-after * 3) * Math.cos(after * 11);
          lift = 0.45 * Math.exp(-after * 3) * Math.abs(Math.sin(after * 9));
          dent = half;
        }
      } else {
        const o = age - item.late * 10.5 + 1.2;
        z = o < 0 ? -9999 : GATE + 2 + item.speed * o + 3 * o * o;
        const run = (item.x + item.sway * o) / 22;
        x = (Math.abs(((run % 2) + 2) % 2 - 1) * 2 - 1) * 3.6;
        const near = clamp(1 - (Math.abs(z - car.z) - 6) / 7);
        const side = x >= car.x ? 1 : -1;
        if (near > 0 && Math.abs(x - car.x) < 3.3) x = mix(x, car.x + side * 3.3, near);
        yaw = Math.cos(item.sway * o * 0.5) * 0.07;
        lean = Math.sin(o * 2.1 + item.phase) * 0.025;
      }
      const {parts, bent} = meshes[item.kind];
      const isThere = z > GATE && z < Math.min(car.z + 110, -470);
      const wrecked = dent !== 0;
      holder.position.set(x, lift + Math.abs(Math.sin(t * 13 + item.phase)) * 0.025, z);
      holder.rotation.set(0, yaw, lean);
      holder.scale.setScalar(1.12);
      holder.updateMatrix();
      const matrix = isThere ? holder.matrix : hidden;
      parts.forEach((mesh, part) => mesh.setMatrixAt(item.place, part === 0 && wrecked ? hidden : matrix));
      bent.forEach((mesh, which) => mesh.setMatrixAt(item.place, wrecked && (dent < 0 ? 1 : 0) === which ? matrix : hidden));
      holder.position.y = 0.05;
      holder.rotation.set(0, yaw, 0);
      holder.scale.set(shapes[item.kind].width * 1.6, 1, shapes[item.kind].long * 1.35);
      holder.updateMatrix();
      shade.setMatrixAt(number, isThere ? holder.matrix : hidden);
    });
    for (const {parts, bent} of meshes) for (const mesh of [...parts, ...bent]) mesh.instanceMatrix.needsUpdate = true;
    shade.instanceMatrix.needsUpdate = true;
  };
  return {group, gate, hits};
}

// What slides off the lifted table and falls, in the world's measure. `matrixAt(age)` is the table's matrix at that age of the event
export function buildSpill(random) {
  const group = new THREE.Group();
  const paints = vehiclePaints();
  const shapes = [0, 1, 2, 3, 5].map((kind) => buildShape(kind, random));
  const start = () => {
    const side = random() < 0.5 ? -1 : 1;
    return {side, x: side * (HALF_WIDE - 3 - random() * 16), z: -720 + random() * 420, go: 0.6 + random() * 7, turn: random() * 6.28, spin: (random() - 0.5) * 3};
  };
  const cars = shapes.map((shape) => {
    const own = Array.from({length: 18}, start);
    const parts = shape.list.map((geometry, part) => {
      const mesh = new THREE.InstancedMesh(geometry, paints[part], own.length);
      mesh.frustumCulled = false;
      mesh.userData.moves = true;
      group.add(mesh);
      return mesh;
    });
    own.forEach((_, number) => parts[0].setColorAt(number, new THREE.Color(PAINTS[Math.floor(random() * PAINTS.length)])));
    return {own, parts};
  });
  const board = buildBin();
  const face = new THREE.MeshBasicMaterial();
  board.add(box(5, 3.2, 0.3, 0.1), face, {y: 3});
  board.add(box(0.3, 1.6, 0.3), face, {x: -1.6, y: 0.8});
  board.add(box(0.3, 1.6, 0.3), face, {x: 1.6, y: 0.8});
  for (let x = -2.3; x <= 2.3; x += 0.66) for (const y of [1.55, 4.45]) board.add(ball(0.2, 8, 6), face, {x, y, z: 0.2});
  const signs = new THREE.InstancedMesh(board.finish(new THREE.Group()).children[0].geometry, new THREE.MeshStandardMaterial({roughness: 0.4, emissive: 0x402030}), 36);
  const signList = Array.from({length: 36}, start);
  signList.forEach((_, number) => signs.setColorAt(number, new THREE.Color([0xf2b41c, 0xe8346e, 0x1ab0a8, 0xf6e8c2, 0x5a8af0][number % 5])));
  const water = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    map: picture(64, 256, (pen) => {
      for (let number = 0; number < 260; number += 1) {
        const x = 6 + random() * 52;
        pen.fillStyle = `rgba(90,200,255,${0.08 + random() * 0.25 * (1 - Math.abs(x - 32) / 34)})`;
        pen.fillRect(x, random() * 230, 1 + random() * 2, 14 + random() * 50);
      }
    })}), 120);
  const waterList = Array.from({length: 120}, (_, number) => ({side: number % 2 ? 1 : -1, z: BACK + 80 + Math.floor(number / 24) * 130 + random() * 30, phase: random(), wide: 3 + random() * 6}));
  for (const mesh of [signs, water]) { mesh.frustumCulled = false; mesh.userData.moves = true; group.add(mesh); }
  const local = new THREE.Vector3();
  const moved = new THREE.Vector3();
  const release = new THREE.Vector3();
  const speed = new THREE.Vector3();

  // where an item of the list is: it slides over the table, leaves it at the side and falls
  const place = (item, age, matrixAt) => {
    const slid = age - item.go;
    const edge = Math.sqrt((HALF_WIDE + 3 - Math.abs(item.x)) / 5);
    const along = clamp(slid, 0, edge);
    local.set(item.x + item.side * 5 * along * along, 0.3, item.z + 7 * along * along);
    if (slid <= edge) return moved.copy(local).applyMatrix4(matrixAt(age));
    const at = matrixAt(item.go + edge);
    const fall = slid - edge;
    release.copy(local).applyMatrix4(at);
    speed.set(item.side * 10 * edge, 0, 14 * edge).transformDirection(at).multiplyScalar(Math.hypot(10 * edge, 14 * edge));
    return moved.copy(release).addScaledVector(speed, fall).setY(release.y + speed.y * fall - 14 * fall * fall);
  };

  group.show = (age, matrixAt) => {
    group.visible = age !== null;
    if (!group.visible) return;
    const now = matrixAt(age).clone();
    const tip = new THREE.Euler().setFromRotationMatrix(now).x;
    const put = (item, size, meshes, number) => {
      place(item, age, matrixAt);
      const slid = Math.max(0, age - item.go);
      holder.position.copy(moved);
      holder.rotation.set(tip + slid * item.spin * 0.5, item.turn + slid * item.spin, slid * item.spin * 0.7);
      holder.scale.setScalar(size);
      holder.updateMatrix();
      for (const mesh of meshes) mesh.setMatrixAt(number, moved.y > -71 ? holder.matrix : hidden);
    };
    for (const {own, parts} of cars) own.forEach((item, number) => put(item, 3.4, parts, number));
    signList.forEach((item, number) => put(item, 2.6, [signs], number));
    waterList.forEach((item, number) => {
      const phase = (age * 0.55 + item.phase) % 1;
      local.set(item.side * (HALF_WIDE + 2.5), 0.5, item.z).applyMatrix4(now);
      holder.position.set(local.x + item.side * phase * 9, local.y - 4 - phase * 55, local.z);
      holder.rotation.set(0, Math.PI / 2 * item.side + 0.3 * Math.sin(number), 0);
      const flow = smooth(0.4, 2, age);
      holder.scale.set(item.wide * (1 - phase * 0.5) * flow, (8 + phase * 26) * flow, 1);
      holder.updateMatrix();
      water.setMatrixAt(number, local.y > -60 ? holder.matrix : hidden);
    });
    for (const {parts} of cars) for (const mesh of parts) mesh.instanceMatrix.needsUpdate = true;
    signs.instanceMatrix.needsUpdate = water.instanceMatrix.needsUpdate = true;
  };
  return group;
}
