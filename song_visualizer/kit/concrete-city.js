// The city of raw concrete: a main street along z with one crossing at 0, towers no two alike, a long house of 64 columns of balconies
// across the far end whose planting is the equalizer, a square with a dry fountain, lamps that swing, and the heaving ground.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

const FLOOR_HIGH = 2.3;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Parts of one material, gathered and merged into one mesh
function buildBag(random) {
  const bags = {};
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  const add = (kind, geometry) => (bags[kind] ??= []).push(geometry.index ? geometry.toNonIndexed() : geometry);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  // A box of concrete whose corners are never quite true
  const box = (kind, wide, high, deep, x, y, z, {yaw = 0, tilt = 0, roll = 0, worn = 0.05} = {}) => {
    const geometry = unit.clone().scale(wide, high, deep);
    if (worn) {
      const places = geometry.attributes.position;
      const push = new Map();
      for (let number = 0; number < places.count; number += 1) {
        const key = `${Math.sign(places.getX(number))},${Math.sign(places.getY(number))},${Math.sign(places.getZ(number))}`;
        if (!push.has(key)) push.set(key, [random() * worn, random() * worn, random() * worn]);
        const [a, b, c] = push.get(key);
        places.setXYZ(number, places.getX(number) - Math.sign(places.getX(number)) * a, places.getY(number) - Math.sign(places.getY(number)) * b, places.getZ(number) - Math.sign(places.getZ(number)) * c);
      }
    }
    geometry.applyMatrix4(matrix.compose(V(x, y, z), turn.setFromEuler(euler.set(tilt, yaw, roll, "YXZ")), V(1, 1, 1)));
    add(kind, geometry);
  };
  const rod = (kind, from, to, thick) => {
    const way = to.clone().sub(from);
    const geometry = new THREE.CylinderGeometry(thick, thick, way.length(), 5);
    geometry.applyMatrix4(matrix.compose(from.clone().addScaledVector(way, 0.5), turn.setFromUnitVectors(V(0, 1, 0), way.normalize()), V(1, 1, 1)));
    add(kind, geometry);
  };
  const build = (materials) => {
    const group = new THREE.Group();
    for (const [kind, list] of Object.entries(bags)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), materials[kind]);
      mesh.castShadow = kind !== "glass" && kind !== "lit";
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  };
  return {add, box, rod, build};
}

// One tower round its own foot, its street front towards +x
// How deep a window sits behind the face of the wall
const NICHE = 0.55;

function buildTower(random, style, wide, deep, floors, materials, {isOnStilts = false, hasRoundStair = false} = {}) {
  const bag = buildBag(random);
  // A tower on stilts begins high over the street, on round legs
  const base = isOnStilts ? 5.6 : 0;
  const high = base + floors * FLOOR_HIGH;
  const faces = [[0, wide, deep], [Math.PI / 2, deep, wide], [Math.PI, wide, deep], [-Math.PI / 2, deep, wide]];
  const tone = ["wall", "wallWarm", "wallDark"][Math.floor(random() * 3)];
  const coreWide = wide - NICHE * 2, coreDeep = deep - NICHE * 2;
  bag.box(tone, coreWide - 0.1, high - base, coreDeep - 0.1, 0, (high + base) / 2, 0, {worn: 0});
  if (isOnStilts) {
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) {
      bag.add(tone, new THREE.CylinderGeometry(0.5, 0.62, base, 18).translate(x * (wide / 2 - 0.9), base / 2, z * (deep / 2 - 0.9)));
    }
    bag.box(tone, 2.6, base, 2.6, 0, base / 2, 0);
    bag.box(tone, wide + 0.3, 0.8, deep + 0.3, 0, base, 0);
  } else bag.box(tone, wide + 0.5, 0.8, deep + 0.5, 0, 0.4, 0);
  // The height of a window: tall between fins, low in a slab with ribbon windows
  const pane = style === 1 ? 1.75 : style === 0 ? 1.15 : 1.35;
  faces.forEach(([yaw, out, along], side) => {
    // `place`: a spot of this face by its way along it and its height, `lift` out from the glass
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const reach = out / 2 - NICHE;
    const place = (s, y, lift) => [cos * (reach + lift) - sin * s, y, -sin * (reach + lift) - cos * s];
    const count = Math.max(2, Math.floor((along - 1.2) / (style === 1 ? 1.5 : 2.2)));
    const step = (along - 1) / count;
    // Spandrels and piers stand out from the glass, so each window lies deep in its own shadow
    const spandrel = style === 1 ? 0.3 : NICHE;
    for (let floor = 0; floor <= floors; floor += 1) {
      const low = floor ? base + (floor - 1) * FLOOR_HIGH + 1.25 + pane / 2 : base;
      const top = floor < floors ? base + floor * FLOOR_HIGH + 1.25 - pane / 2 : high;
      bag.box(tone, spandrel, top - low, along - 0.04, ...place(0, (low + top) / 2, spandrel / 2), {yaw, worn: 0.015});
      if (style === 0 && floor) bag.box(tone, 0.2, 0.13, along + 0.1, ...place(0, low + 0.07, spandrel + 0.1), {yaw, worn: 0.01});
    }
    for (let column = 0; column <= count; column += 1) {
      const isEnd = column === 0 || column === count;
      const [width, depth] = isEnd ? [1.1, NICHE + 0.04] : style === 1 ? [0.28, NICHE + 0.35] : style === 0 ? [0.16, NICHE - 0.22] : [step * 0.34, NICHE - 0.03];
      const s = isEnd ? (column ? 1 : -1) * (along / 2 - 0.55) : -(along - 1) / 2 + step * column;
      bag.box(tone, depth, high - base, width, ...place(s, (high + base) / 2, depth / 2), {yaw, worn: 0.02});
    }
    for (let floor = 0; floor < floors; floor += 1) {
      const y = base + floor * FLOOR_HIGH + 1.25;
      bag.box("glass", 0.06, pane, along - 0.5, ...place(0, y, 0), {yaw, worn: 0});
      for (let column = 0; column < count; column += 1) {
        const s = -(along - 1) / 2 + step * (column + 0.5);
        const chance = random();
        // A lit room, a window closed with boards, or an iron frame left in the hole
        if (chance < 0.045) bag.box("lit", 0.05, pane * 0.94, step * 0.56, ...place(s, y, 0.05), {yaw, worn: 0});
        else if (chance < 0.09) bag.box(tone, 0.08, pane, step * 0.7, ...place(s, y, 0.12), {yaw, worn: 0.02});
        if (random() < 0.45) bag.box("iron", 0.05, pane, 0.06, ...place(s + (random() - 0.5) * step * 0.3, y, 0.07), {yaw, worn: 0});
        if (style === 2 && side === 0 && floor && (floor + column) % 2 === 0) {
          // Balconies: a slab, a parapet and its ends
          bag.box(tone, 1.3, 0.2, step * 0.94, ...place(s, y - 0.9, NICHE + 0.6), {yaw});
          bag.box(tone, 0.18, 0.85, step * 0.94, ...place(s, y - 0.42, NICHE + 1.17), {yaw});
          for (const end of [-1, 1]) bag.box(tone, 1.2, 0.6, 0.12, ...place(s + end * step * 0.43, y - 0.55, NICHE + 0.6), {yaw});
        }
      }
    }
  });
  if (style === 3) {
    // Rooms that hang out over the street, stacked out of true
    for (let number = 0; number < 4; number += 1) {
      const y = base + (2 + number * (floors / 4.4)) * FLOOR_HIGH;
      const z = (random() - 0.5) * (deep - 4);
      bag.box(tone, 2.6, FLOOR_HIGH * 1.5, 3.8, wide / 2 + 0.9, y, z);
      bag.box("glass", 0.08, FLOOR_HIGH * 0.9, 2.6, wide / 2 + 2.21, y, z, {worn: 0});
      for (const up of [-0.55, 0.55]) bag.box(tone, 0.45, 0.2, 3.1, wide / 2 + 2.35, y + up * FLOOR_HIGH, z, {worn: 0.02});
      bag.rod("iron", V(wide / 2 - 0.2, y - FLOOR_HIGH * 1.7, z), V(wide / 2 + 1.8, y - FLOOR_HIGH * 0.75, z), 0.13);
    }
  }
  if (hasRoundStair) {
    // A round stair tower beside the house: a drum of concrete, slit windows that climb round it, a wide cap
    const z = -deep / 2 - 1.5, x = wide / 2 - 2.4;
    bag.add(tone, new THREE.CylinderGeometry(1.9, 1.9, high + 2.4, 28).translate(x, (high + 2.4) / 2, z));
    bag.add(tone, new THREE.CylinderGeometry(2.4, 2.1, 0.8, 28).translate(x, high + 2.8, z));
    for (let number = 0; number * 0.9 + 2 < high; number += 1) {
      const turn = number * 0.62;
      bag.box("glass", 0.12, 1.1, 0.34, x + Math.cos(turn) * 1.88, 2 + number * 0.9, z - Math.sin(turn) * 1.88, {yaw: turn, worn: 0});
      bag.box(tone, 0.3, 0.12, 0.8, x + Math.cos(turn) * 1.95, 1.35 + number * 0.9, z - Math.sin(turn) * 1.95, {yaw: turn, worn: 0});
    }
  }
  // The roof: a parapet, a lift house, a tank on legs, thin masts, and irons that stick out where a corner is gone
  for (const [yaw, out, along] of faces) bag.box(tone, 0.35, 0.8, along, Math.cos(yaw) * (out / 2 - 0.25), high + 0.35, -Math.sin(yaw) * (out / 2 - 0.25), {yaw, worn: 0.1});
  bag.box(tone, wide * 0.36, 2.2 + random() * 2, deep * 0.32, (random() - 0.5) * wide * 0.3, high + 1.4, (random() - 0.5) * deep * 0.3);
  if (random() < 0.6) {
    const [x, z] = [(random() - 0.5) * wide * 0.4, (random() - 0.5) * deep * 0.4];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bag.rod("iron", V(x + a, high, z + b), V(x + a * 0.8, high + 2.4, z + b * 0.8), 0.08);
    bag.add(tone, new THREE.CylinderGeometry(1.4, 1.3, 1.9, 14).translate(x, high + 3.3, z));
  }
  for (let number = 0; number < 4; number += 1) {
    const from = V((random() - 0.5) * wide * 0.8, high, (random() - 0.5) * deep * 0.8);
    bag.rod("iron", from, from.clone().add(V((random() - 0.5) * 0.5, 1.5 + random() * 3.5, (random() - 0.5) * 0.5)), 0.05);
  }
  const corner = V(wide / 2 - 0.3, high * (0.3 + random() * 0.6), (random() < 0.5 ? -1 : 1) * (deep / 2 - 0.3));
  for (let number = 0; number < 6; number += 1) {
    const from = corner.clone().add(V(0, (random() - 0.5) * 1.6, 0));
    const elbow = from.clone().add(V(0.3 + random() * 0.5, (random() - 0.5) * 0.3, (random() - 0.5) * 0.5));
    bag.rod("rust", from, elbow, 0.045);
    bag.rod("rust", elbow, elbow.clone().add(V(random() * 0.3, -0.2 - random() * 0.7, (random() - 0.5) * 0.4)), 0.045);
  }
  // A stair that climbs the side in flights
  if (!hasRoundStair && (style === 2 || random() < 0.3)) {
    for (let floor = 0; floor < floors - 1; floor += 1) {
      const way = floor % 2 ? -1 : 1;
      const z = -deep / 2 - 0.75;
      bag.box(tone, wide * 0.5, 0.18, 1.1, 0, base + floor * FLOOR_HIGH + 1.25, z, {roll: way * Math.atan(FLOOR_HIGH / (wide * 0.5)) * 0.92});
      bag.box(tone, 1.2, 0.2, 1.2, way * wide * 0.28, base + (floor + 1) * FLOOR_HIGH + 0.1, z);
      bag.rod("iron", V(-way * wide * 0.25, base + floor * FLOOR_HIGH + 1.1, z - 0.55), V(way * wide * 0.25, base + (floor + 1) * FLOOR_HIGH + 1.1, z - 0.55), 0.04);
    }
  }
  return bag.build(materials);
}

// `keepClear`: [x, z, radius] of the places where the ground will open, so nothing lies on them
export function buildCity({stone, random, keepClear = []}) {
  const group = new THREE.Group();
  const shared = {
    // Pale and mid grey, never brown: the light of the day gives the colour
    wall: stone.make("wall", {tone: 0xf4f2ee, scale: 11, depth: 0.8, moss: 0.75, streaks: true}), wallWarm: stone.make("wall", {tone: 0xd6d0c6, scale: 13, depth: 0.8, moss: 0.75, streaks: true}),
    wallDark: stone.make("wall", {tone: 0xbabdc2, scale: 10, depth: 0.9, moss: 0.75, streaks: true}),
    glass: new THREE.MeshStandardMaterial({color: 0x32465c, roughness: 0.1, metalness: 0.9, envMapIntensity: 1.6}),
    lit: new THREE.MeshStandardMaterial({color: 0x20140a, emissive: 0xffa84a, emissiveIntensity: 1.1}),
    iron: new THREE.MeshStandardMaterial({color: 0x2e2a2a, roughness: 0.55, metalness: 0.7}),
    rust: new THREE.MeshStandardMaterial({color: 0x8a3c14, roughness: 0.8, metalness: 0.4}),
  };

  // 1. Towers on both sides. `towers` keeps where each stands, so plants can climb it and one can be pulled out
  const towers = [];
  let styleNumber = Math.floor(random() * 4);
  // One very tall tower on the right, past the crossing, its neighbours less than half as high: the one a root may take
  let tallTower = null;
  for (const side of [-1, 1]) {
    let z = 46;
    while (z > -86) {
      const deep = 8 + random() * 5, wide = 8 + random() * 5;
      let floors = 7 + Math.floor(random() * 10);
      const middle = z - deep / 2;
      const isTheTall = side > 0 && !tallTower && middle < -20;
      if (isTheTall) floors = 20;
      else if (side > 0 && middle < 2 && middle > -62) floors = 6 + (floors % 4);
      const isCross = middle + deep / 2 > -9 && middle - deep / 2 < 9;
      const isSquare = side < 0 && middle < -12 && middle > -42;
      if (!isCross && !isSquare) {
        const number = styleNumber++;
        // Every fifth stands on stilts, and some have a round stair tower at their side
        const isOnStilts = !isTheTall && number % 5 === 1, hasRoundStair = !isTheTall && number % 5 === 3;
        const tower = buildTower(buildRandomFrom(random), number % 4, wide, deep, floors, shared, {isOnStilts, hasRoundStair});
        const x = side * (13.6 + wide / 2 + random() * 1.5);
        tower.position.set(x, 0, middle);
        if (side > 0) tower.rotation.y = Math.PI;
        group.add(tower);
        towers.push({group: tower, side, x, z: middle, wide, deep, high: floors * FLOOR_HIGH + (isOnStilts ? 5.6 : 0), front: x - side * wide / 2});
        if (isTheTall) tallTower = towers.at(-1);
      }
      z -= deep + 2.2 + random() * 2.5;
      if (isCross) z = Math.min(z, -9.5);
    }
  }
  // A second, farther row closes the sky behind them
  for (let number = 0; number < 16; number += 1) {
    const side = number % 2 ? 1 : -1;
    const wide = 9 + random() * 8, deep = 8 + random() * 8, floors = 12 + Math.floor(random() * 14);
    const tower = buildTower(buildRandomFrom(random), number % 4, wide, deep, floors, shared);
    tower.position.set(side * (38 + random() * 30), 0, 50 - (number >> 1) * 22 - random() * 8);
    if (side > 0) tower.rotation.y = Math.PI;
    group.add(tower);
  }
  // Far off, blocks all round to the horizon, pale in the haze, so no flat band of bare land lies beside the towers
  const FAR = 260;
  const farRandom = buildRandomFrom(random);
  // Each face of a block is painted with its grid of windows, some of them lit
  const front = Object.assign(document.createElement("canvas"), {width: 128, height: 256});
  const pen = front.getContext("2d");
  pen.fillStyle = "#c9ccd0";
  pen.fillRect(0, 0, 128, 256);
  for (let row = 0; row < 15; row += 1) for (let column = 0; column < 7; column += 1) {
    pen.fillStyle = farRandom() < 0.05 ? "#d9a860" : farRandom() < 0.5 ? "#56647a" : "#465268";
    pen.fillRect(6 + column * 17.2, 8 + row * 16.4, 10, 9);
  }
  const facade = new THREE.CanvasTexture(front);
  facade.colorSpace = THREE.SRGBColorSpace;
  facade.anisotropy = 8;
  const farBlocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0x9a9ca2, map: facade, roughness: 0.9}), FAR);
  const farPlace = new THREE.Matrix4(), farTurn = new THREE.Quaternion();
  for (let number = 0; number < FAR; number += 1) {
    const isAhead = number % 3 === 0, side = number % 2 ? 1 : -1;
    const x = isAhead ? (farRandom() - 0.5) * 190 : side * (76 + farRandom() ** 1.3 * 190);
    const z = isAhead ? -150 - farRandom() * 130 : 120 - farRandom() * 380;
    const wide = 8 + farRandom() * 14, deep = 8 + farRandom() * 14, high = 14 + farRandom() ** 2 * 40;
    farBlocks.setMatrixAt(number, farPlace.compose(V(x, 0, z), farTurn, V(wide, high, deep)));
  }
  group.add(farBlocks);
  // Bridges over the street, high up
  const bridges = buildBag(random);
  // None near the tall tower, so no event has to take one away
  for (const [z, y] of [[-72, 17], [-60, 22], [27, 18]]) {
    bridges.box("wall", 29, 0.7, 3.2, 0, y, z);
    for (const edge of [-1.5, 1.5]) bridges.box("wall", 29, 1.2, 0.24, 0, y + 0.9, z + edge);
    for (let x = -13; x <= 13; x += 3.7) bridges.rod("iron", V(x, y + 1.4, z + 1.5), V(x + 1.2, y + 2.2, z + 1.5), 0.05);
    bridges.rod("iron", V(-14, y + 2.2, z + 1.5), V(14, y + 2.2, z + 1.5), 0.07);
  }
  // Walkways that hang between neighbours, away from the part of the street where a tower may be pulled out
  for (const side of [-1, 1]) {
    const row = towers.filter((tower) => tower.side === side);
    row.slice(1).forEach((tower, number) => {
      const before = row[number];
      const from = before.z - before.deep / 2, to = tower.z + tower.deep / 2;
      if (from - to > 9 || (from > -58 && to < -8) || random() < 0.25) return;
      const y = Math.min(before.high, tower.high) * (0.35 + random() * 0.4);
      const x = side * 17.5, long = from - to + 1.6, z = (from + to) / 2;
      bridges.box("wallDark", 2.4, 0.3, long, x, y, z);
      for (const edge of [-1.15, 1.15]) {
        bridges.box("wall", 0.14, 0.7, long, x + edge, y + 0.45, z);
        bridges.rod("iron", V(x + edge, y + 1.35, z - long / 2), V(x + edge, y + 1.35, z + long / 2), 0.05);
      }
      bridges.rod("rust", V(x - side * 1.2, y, z), V(x + side * 1.4, y - 2.6, z), 0.11);
    });
  }
  group.add(bridges.build(shared));

  // 2. The square: steps, and a dry fountain with cracked rings
  const square = buildBag(random);
  for (let step = 0; step < 3; step += 1) square.box("wallDark", 17 - step * 1.4, 0.3, 24 - step * 1.4, -23, 0.15 + step * 0.3, -27);
  square.add("wall", new THREE.LatheGeometry([[4.6, 0], [5, 0.7], [4.4, 1.1], [4, 0.5], [1.3, 0.35], [0.8, 1.5], [0.7, 2.8], [2, 3.2], [2.2, 3.6], [1.7, 3.55], [0.5, 3.3], [0.35, 4.6], [0.7, 5], [0, 5.2]].map(([r, y]) => new THREE.Vector2(r, y)), 34).translate(-23, 0.9, -27));
  for (let number = 0; number < 26; number += 1) {
    const size = 0.2 + random() ** 2 * 0.9;
    square.box("wallDark", size * 1.6, size, size, -23 + (random() - 0.5) * 14, 0.9 + size / 2, -27 + (random() - 0.5) * 20, {yaw: random() * 6, tilt: random() - 0.5, worn: size * 0.3});
  }
  group.add(square.build(shared));

  // 3. The long house across the end: 64 columns of balconies, their planting the equalizer
  const long = buildBag(random);
  const COLUMNS = 64, FLOORS = 13, STEP = 1.12;
  const HOUSE_Z = -104;
  long.box("wallDark", COLUMNS * STEP + 3, FLOORS * FLOOR_HIGH + 2, 8, 0, (FLOORS * FLOOR_HIGH + 2) / 2, HOUSE_Z - 4.6);
  for (let floor = 0; floor <= FLOORS; floor += 1) long.box("wall", COLUMNS * STEP + 3.4, 0.24, 1.7, 0, floor * FLOOR_HIGH + 1, HOUSE_Z, {worn: 0.02});
  for (let column = 0; column <= COLUMNS; column += 1) long.box("wall", 0.14, FLOORS * FLOOR_HIGH, column % 8 ? 1.2 : 2.2, (column - COLUMNS / 2) * STEP, FLOORS * FLOOR_HIGH / 2 + 1, HOUSE_Z, {worn: 0});
  for (let column = 0; column < COLUMNS; column += 1) for (let floor = 0; floor < FLOORS; floor += 1) {
    const x = (column + 0.5 - COLUMNS / 2) * STEP;
    long.box(random() < 0.04 ? "lit" : "glass", STEP * 0.66, 1.4, 0.1, x, floor * FLOOR_HIGH + 2.05, HOUSE_Z - 0.55, {worn: 0});
    long.box("wall", STEP * 0.86, 0.62, 0.14, x, floor * FLOOR_HIGH + 1.42, HOUSE_Z + 0.8, {worn: 0.03});
  }
  for (let number = 0; number < 12; number += 1) long.box("wallDark", 2 + random() * 3, 1.5 + random() * 3, 3, (random() - 0.5) * 68, FLOORS * FLOOR_HIGH + 2.6, HOUSE_Z - 4);
  const houseGroup = long.build(shared);
  group.add(houseGroup);

  // Its planting: in each column a plume of leaves on every floor up to the height of its band, and a flower on the highest
  const leafCard = buildClump(random);
  const green = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x0c1c02});
  const plumes = new THREE.InstancedMesh(leafCard, green, COLUMNS * FLOORS);
  const bloom = new THREE.InstancedMesh(buildBlossom(), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.0}), COLUMNS);
  const colour = new THREE.Color();
  const turns = Array.from({length: COLUMNS * FLOORS}, () => random() * 6);
  for (let number = 0; number < COLUMNS * FLOORS; number += 1) plumes.setColorAt(number, colour.setHSL(0.22 + random() * 0.09, 0.8, 0.22 + random() * 0.16));
  const HUES = [0.9, 0.06, 0.77, 0.13];
  for (let column = 0; column < COLUMNS; column += 1) bloom.setColorAt(column, colour.setHSL(HUES[Math.floor(column / 4) % 4], 0.95, 0.55));
  for (const mesh of [plumes, bloom]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), at = V(0, 0, 0), size = V(1, 1, 1);
  const showHouse = (levels, t, beat, glow) => {
    for (let column = 0; column < COLUMNS; column += 1) {
      const x = (column + 0.5 - COLUMNS / 2) * STEP;
      const reach = 0.6 + clamp(levels[column]) * (FLOORS - 0.6);
      for (let floor = 0; floor < FLOORS; floor += 1) {
        const number = column * FLOORS + floor;
        const fill = clamp(reach - floor);
        turn.setFromEuler(euler.set(0, Math.sin(turns[number]) * 0.6, Math.sin(t * 1.5 + turns[number]) * 0.08));
        plumes.setMatrixAt(number, matrix.compose(at.set(x, floor * FLOOR_HIGH + 1.6, HOUSE_Z + 0.95), turn, size.setScalar(fill * 1.25 + 1e-4)));
      }
      turn.setFromEuler(euler.set(0.25, 0, column * 1.3 + t * 0.2));
      bloom.setMatrixAt(column, matrix.compose(at.set(x, (reach - 0.5) * FLOOR_HIGH + 2.5, HOUSE_Z + 1.35), turn, size.setScalar(0.62 + beat * 0.2)));
    }
    plumes.instanceMatrix.needsUpdate = bloom.instanceMatrix.needsUpdate = true;
    bloom.material.emissiveIntensity = glow;
    bloom.material.emissive.setRGB(0.5, 0.1, 0.3);
  };

  // 4. The ground: asphalt that heaves, raised walks of slabs, worn paint
  const asphalt = stone.make("asphalt", {scale: 8, depth: 0.9, ground: true, rough: 0.8});
  const walk = stone.make("slab", {tone: 0xd9d4cc, scale: 5, ground: true});
  const paint = stone.make("slab", {tone: 0xfff4d8, scale: 3, ground: true});
  const floorGroup = new THREE.Group();
  group.add(floorGroup);
  const ground = (material, wide, deep, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep, Math.ceil(wide / 1.1), Math.ceil(deep / 1.1)).rotateX(-Math.PI / 2).translate(x, y, z), material);
    mesh.receiveShadow = true;
    floorGroup.add(mesh);
  };
  ground(asphalt, 130, 180, 0, 0, -30);
  // Beyond the streets the land goes on to the horizon, so no tower stands on the edge of a plate
  const land = new THREE.MeshStandardMaterial({color: 0x2e2e32, roughness: 1});
  for (const [wide, deep, x, z] of [[335, 650, -232.5, -75], [335, 650, 232.5, -75], [130, 280, 0, -260], [130, 190, 0, 155]]) {
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), land);
    flat.position.set(x, -0.05, z);
    flat.receiveShadow = true;
    floorGroup.add(flat);
  }
  for (const x of [-11, 11]) for (const [from, to] of [[-104, -7], [7, 60]]) {
    // Slab by slab, each a little out of level
    for (let z = from; z < to - 2; z += 4.2) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 4.05, 4, 1, 4), walk);
      slab.position.set(x, 0.02 + random() * 0.07, z + 2.1);
      slab.rotation.set((random() - 0.5) * 0.025, (random() - 0.5) * 0.012, (random() - 0.5) * 0.025);
      slab.receiveShadow = true;
      floorGroup.add(slab);
    }
  }
  for (const [from, to] of [[-13.5, -10], [10, 13.5]]) for (let x = -6.6; x < 7; x += 1.9) ground(paint, 0.95, to - from, x, 0.025, (from + to) / 2);
  for (let z = -100; z < 56; z += 7) if (Math.abs(z) > 17) ground(paint, 0.24, 3.2, 0, 0.022, z);

  // The street is broken already: heaved plates, lumps with their irons, and weeds in every split, most of it along the kerbs
  const litter = buildBag(random);
  const spotOnStreet = () => {
    for (;;) {
      const byKerb = random() < 0.55;
      const x = byKerb ? (random() < 0.5 ? -1 : 1) * (5.5 + random() * 3) : (random() - 0.5) * 17;
      const z = 48 - random() * 125;
      if (keepClear.every(([a, b, radius]) => Math.hypot(x - a, z - b) > radius)) return [x, z];
    }
  };
  for (let number = 0; number < 190; number += 1) {
    const [x, z] = spotOnStreet();
    const wide = 0.5 + random() ** 2 * 1.9;
    litter.box("wall", wide, 0.14 + random() * 0.16, wide * (0.5 + random() * 0.7), x, 0.04 + random() * 0.08, z, {yaw: random() * 6, tilt: (random() - 0.5) * 0.2, roll: (random() - 0.5) * 0.18, worn: wide * 0.16});
    if (random() < 0.12) litter.rod("rust", V(x, 0.2, z), V(x + (random() - 0.5) * 1.6, 0.5 + random() * 0.8, z + (random() - 0.5) * 1.6), 0.035);
    for (let crumb = 0; crumb < 3; crumb += 1) {
      const size = 0.08 + random() * 0.2;
      litter.box("wallWarm", size * 1.4, size, size, x + (random() - 0.5) * 2.4, size / 2, z + (random() - 0.5) * 2.4, {yaw: random() * 6, tilt: random() - 0.5, worn: size * 0.3});
    }
  }
  // Round each place that will break, where the eye comes near: broken plates and a thick growth of weeds, so no bare road lies before it
  const rings = keepClear.filter(([, , radius]) => radius > 4);
  const ringSpot = (number) => {
    const [x, z, radius] = rings[number % rings.length];
    const a = random() * Math.PI * 2, away = radius + 0.3 + random() ** 1.4 * 4.5;
    return [x + Math.cos(a) * away, z + Math.sin(a) * away];
  };
  for (let number = 0; number < rings.length * 9; number += 1) {
    const [x, z] = ringSpot(number);
    const wide = 0.7 + random() ** 2 * 1.6;
    litter.box("wall", wide, 0.18 + random() * 0.2, wide * (0.5 + random() * 0.6), x, 0.08 + random() * 0.1, z, {yaw: random() * 6, tilt: (random() - 0.5) * 0.34, roll: (random() - 0.5) * 0.3, worn: wide * 0.18});
    if (random() < 0.3) litter.rod("rust", V(x, 0.2, z), V(x + (random() - 0.5) * 1.4, 0.4 + random() * 0.9, z + (random() - 0.5) * 1.4), 0.035);
  }
  floorGroup.add(litter.build(shared));
  const WEEDS = 1500;
  const weeds = new THREE.InstancedMesh(buildClump(random, 18), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.65, side: THREE.DoubleSide}), WEEDS);
  const tint = new THREE.Color(), stand = new THREE.Matrix4(), round = new THREE.Quaternion();
  for (let number = 0; number < WEEDS; number += 1) {
    const [x, z] = number < 800 ? spotOnStreet() : ringSpot(number);
    round.setFromAxisAngle(V(0, 1, 0), random() * 6.3);
    weeds.setMatrixAt(number, stand.compose(V(x, 0.04, z), round, V(1, 1, 1).multiplyScalar(0.18 + random() ** 3 * 0.85)));
    weeds.setColorAt(number, tint.setHSL(0.17 + random() * 0.13, 0.45 + random() * 0.35, 0.16 + random() * 0.18));
  }
  weeds.castShadow = weeds.receiveShadow = true;
  floorGroup.add(weeds);

  // 5. Lamps that swing over the walks, and poles that lean
  const lampList = [];
  const poles = buildBag(random);
  // In a group of their own, so they can leave the frame when a great thing must be seen whole
  const streetLamps = new THREE.Group();
  group.add(streetLamps);
  const lampGlow = new THREE.MeshStandardMaterial({color: 0x201810, emissive: 0xffc070, emissiveIntensity: 2});
  for (let number = 0; number < 12; number += 1) {
    const side = number % 2 ? 1 : -1;
    const z = 34 - (number >> 1) * 19 + (number >> 1 > 1 ? -4 : 0);
    const x = side * 8.9;
    poles.rod("iron", V(x, 0, z), V(x + side * 0.15, 7.6, z), 0.13);
    poles.rod("iron", V(x + side * 0.15, 7.6, z), V(x - side * 1.9, 8.15, z), 0.07);
    const hang = new THREE.Group();
    hang.position.set(x - side * 1.9, 8.15, z);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.55, 14, 1, true), shared.iron);
    head.position.y = -0.75;
    head.material = shared.iron;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lampGlow);
    bulb.position.y = -1;
    const flex = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 5), shared.iron);
    flex.position.y = -0.28;
    hang.add(head, bulb, flex);
    streetLamps.add(hang);
    lampList.push({hang, phase: random() * 6});
  }
  streetLamps.add(poles.build(shared));

  group.show = (t, {levels, beat, sway, glow = 0}) => {
    showHouse(levels, t, beat, glow);
    for (const {hang, phase} of lampList) hang.rotation.set(Math.sin(t * 2.3 + phase) * (0.04 + sway * 0.22), 0, Math.sin(t * 1.9 + phase * 2) * (0.05 + sway * 0.3));
  };
  return {group, towers, tallTower, streetLamps, materials: shared, lampGlow,houseZ: HOUSE_Z, floor: floorGroup, house: [houseGroup, plumes, bloom]};
}

// A tower's own numbers, so one more window does not change every tower after it
function buildRandomFrom(random) {
  let state = Math.floor(random() * 2 ** 31) + 1;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

// A clump of leaves about 1 unit across
export function buildClump(random, count = 34) {
  const leaf = new THREE.PlaneGeometry(1, 1, 2, 4);
  const places = leaf.attributes.position;
  for (let number = 0; number < places.count; number += 1) {
    const x = places.getX(number), y = places.getY(number) + 0.5;
    places.setXYZ(number, x * Math.sin(Math.PI * clamp(y * 0.94 + 0.03)) * 0.55, y, Math.abs(x) * 0.25 - y * y * 0.3);
  }
  leaf.computeVertexNormals();
  const list = [];
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  for (let number = 0; number < count; number += 1) {
    turn.setFromEuler(euler.set((random() - 0.3) * 1.9, random() * 6.3, (random() - 0.5) * 1.2, "YXZ"));
    const length = 0.28 + random() * 0.34;
    list.push(leaf.clone().applyMatrix4(matrix.compose(V((random() - 0.5) * 0.45, (random() - 0.5) * 0.45, (random() - 0.5) * 0.35), turn, V(length * 0.75, length, length))));
  }
  return mergeGeometries(list);
}

// One open flower about 1 unit across, facing +z: two rings of cupped petals round a button
export function buildBlossom(detail = 6) {
  const petal = new THREE.PlaneGeometry(1, 1, detail, detail);
  const places = petal.attributes.position;
  for (let number = 0; number < places.count; number += 1) {
    const x = places.getX(number), y = places.getY(number) + 0.5;
    const half = Math.sin(Math.PI * clamp(y * 0.82 + 0.02)) ** 0.7 * 0.44;
    places.setXYZ(number, x * half * 2, y * 0.62, (x * x * 0.5 + y * y * 0.22) + Math.sin(x * 19) * 0.018 * y);
  }
  petal.computeVertexNormals();
  const list = [];
  for (const [count, size, lift, start] of [[6, 1, 0, 0], [5, 0.66, 0.08, 0.5]]) {
    for (let number = 0; number < count; number += 1) list.push(petal.clone().scale(size, size, size + lift * 3).rotateZ(((number + start) / count) * Math.PI * 2).translate(0, 0, lift));
  }
  const button = new THREE.SphereGeometry(0.11, 10, 8).translate(0, 0, 0.12);
  list.push(button.index ? button : button);
  return mergeGeometries(list.map((one) => (one.index ? one.toNonIndexed() : one)));
}
