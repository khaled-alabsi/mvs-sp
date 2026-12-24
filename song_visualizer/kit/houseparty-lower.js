// The cellar and the ground floor of `houseparty`: bicycles, the preserving jars that hum (the second equalizer), the
// washing machine that walks on the bass, the workshop; the sewing machine as a drum, the entrance with its bell plate,
// the room full of plants with the goldfish, and the slippers that tap, past which a tortoise walks.
import * as THREE from "three";
import {ball, box, buildPiece, cylinder, drape, lathe, leafShape, plane, ring, tube} from "./houseparty-shapes.js";
import {WOOD, addBooks, addBottle, addChair, addJar, addLeaves, addPicture, addPot, addRug, addShelf, addTable, addWindow, buildHangingLamp} from "./houseparty-furniture.js";
import {buildFish, buildTortoise} from "./houseparty-creatures.js";

// a piece built by `fill`, put at `at`, and made one of the room's things
export function thing(room, fill, at = [0, 0, 0]) {
  const piece = buildPiece(room.materials);
  fill(piece);
  const group = piece.build(room.index);
  group.position.set(...at);
  return room.piece(group);
}

function hangLamp(room, x, z, drop, tint) {
  const lamp = buildHangingLamp(room.materials, room.index, drop, tint);
  lamp.position.set(x, 3, z);
  room.piece(lamp);
  room.move((m) => { lamp.rotation.z = m.on * Math.sin(m.beats * Math.PI + room.index) * 0.12; });
}

// ---------- the cellar: two bicycles on their stands, their wheels spinning ----------
export function buildBikes(room) {
  const wheel = (piece, tyre) => {
    piece.add("matte", ring(0.34, 0.032, Math.PI * 2, 10, 48), tyre);
    piece.add("metal", ring(0.305, 0.012, Math.PI * 2, 8, 48), 0xd0d0d4);
    piece.add("metal", cylinder(0.04, 0.04, 0.1, 10), 0x9a9a9a, [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let n = 0; n < 16; n += 1) piece.add("metal", cylinder(0.0035, 0.0035, 0.6, 4), 0xc8c8cc, [0, 0, (n % 2 ? 1 : -1) * 0.012], [0, 0, (n / 16) * Math.PI]);
    piece.add("glow", box(0.02, 0.07, 0.014, 0.004), 0xffa030, [0, 0.2, 0.02]);
  };
  const spinning = [];
  [[-0.75, -2.2, 0xc0392b, 0.12], [0.6, -1.35, 0x2a7a8a, -0.1]].forEach(([x, z, paint, turn], k) => {
    thing(room, (piece) => {
      const bar = (a, b) => piece.add("enamel", tube([a, b], 0.024, 8, 2), paint);
      bar([-0.55, 0.4, 0], [-0.08, 0.36, 0]); bar([-0.55, 0.4, 0], [-0.25, 0.85, 0]); bar([-0.08, 0.36, 0], [-0.28, 0.93, 0]);
      bar([-0.26, 0.86, 0], [0.34, 0.84, 0]); bar([-0.08, 0.36, 0], [0.34, 0.78, 0]); bar([0.36, 0.92, 0], [0.55, 0.4, 0]);
      piece.add("cloth", box(0.24, 0.06, 0.11, 0.028), 0x3a2a22, [-0.3, 0.97, 0]);
      piece.add("metal", tube([[0.36, 0.9, 0], [0.35, 1.04, 0], [0.45, 1.07, 0]], 0.016), 0xbbbbbb);
      piece.add("metal", cylinder(0.014, 0.014, 0.46, 8), 0xbbbbbb, [0.45, 1.07, 0], [Math.PI / 2, 0, 0]);
      for (const side of [-1, 1]) piece.add("matte", cylinder(0.022, 0.022, 0.11, 8), 0x222222, [0.45, 1.07, side * 0.22], [Math.PI / 2, 0, 0]);
      piece.add("brass", ball(0.04, 12, 8), 0xd6b25c, [0.43, 1.1, 0.1]);
      piece.add("metal", ring(0.09, 0.012), 0x888888, [-0.08, 0.36, 0.03]);
      for (const side of [-1, 1]) piece.add("metal", tube([[-0.55, 0.4, side * 0.05], [-0.68, 0.01, side * 0.14]], 0.012, 6, 2), 0x777777);
    }, [x, 0, z]).userData.turnY = turn;
    for (const sx of [-0.55, 0.55]) {
      const one = thing(room, (piece) => wheel(piece, 0x222226), [x + sx * Math.cos(turn), 0.405, z - sx * Math.sin(turn)]);
      spinning.push([one, k, turn]);
    }
  });
  room.move((m) => spinning.forEach(([one, k, turn]) => { one.rotation.set(0, turn, -m.on * (m.way * 3 + m.beats * (k ? 1.2 : 0.8))); }));
  thing(room, (piece) => {
    for (const y of [1.55, 2.15]) addShelf(piece, [-0.9, y, -3], 1.7, 0x8a6a48, 0.3);
    for (let n = 0; n < 6; n += 1) piece.add("matte", box(0.2 + room.random() * 0.1, 0.2 + room.random() * 0.15, 0.22, 0.02), [0xb08a5a, 0x8a6a48, 0x9a5a3a][n % 3], [-1.6 + n * 0.29, 1.7, -2.85]);
    for (let n = 0; n < 4; n += 1) addBottle(piece, room.random, [-1.5 + n * 0.14, 2.17, -2.85], 0x3a6a3a);
    piece.add("matte", ring(0.24, 0.05), 0x222226, [1.45, 1.9, -2.92]);
    piece.add("metal", cylinder(0.02, 0.02, 0.2, 8), 0x888888, [1.45, 2.14, -2.9], [Math.PI / 2, 0, 0]);
    piece.add("metal", tube([[0, 0, 0], [0.05, 0.7, 0.05], [0.0, 1.3, 0]], 0.025), 0x777777, [1.75, 0.02, -2.8]);
    for (let n = 0; n < 9; n += 1) piece.add("matte", ball(0.11 + room.random() * 0.06, 10, 8), 0xa8844a, [1.4 + (room.random() - 0.5) * 0.5, 0.09 + (n > 5 ? 0.14 : 0), -2.55 + (room.random() - 0.5) * 0.35], [0, 0, 0], [1, 0.75, 1]);
  });
  hangLamp(room, 0.3, -1.5, 0.45, 0xbfe0c8);
  return {wall: "brick", wallTint: 0xc0a898, floor: "tiles", floorTint: 0x8a7a68, lamp: [0.3, 2.2, -1.2], light: 0x9fd0b0, party: 0x40e8a0};
}

// ---------- the preserving jars: each row hums with its own band of the song ----------
export function buildJars(room) {
  const jars = [];
  const fruit = [0xc0303a, 0xe88a20, 0xe8c830, 0x70a030, 0x8a2a6a, 0xd85a30, 0x3a7a5a, 0xf0b040];
  thing(room, (piece) => {
    for (const y of [0.42, 1.06, 1.7, 2.34]) {
      piece.add("wood", box(3.5, 0.05, 0.4, 0.012), 0x9a7248, [0, y, -2.77]);
      for (const x of [-1.74, -0.58, 0.58, 1.74]) piece.add("wood", box(0.06, 0.64, 0.38, 0.012), 0x7a5434, [x, y - 0.32, -2.79]);
    }
  });
  for (let row = 0; row < 4; row += 1) for (let col = 0; col < 8; col += 1) {
    const place = col * 4 + row;
    const at = [-1.52 + col * 0.435 + (col % 2) * 0.012, 0.447 + row * 0.64, -2.72];
    const r = 0.12 + room.random() * 0.02;
    const jar = thing(room, (piece) => addJar(piece, room.random, [0, 0, 0], fruit[(col + row * 3) % fruit.length], r), at);
    const dim = new THREE.Color(fruit[(col + row * 3) % fruit.length]).multiplyScalar(0.75).getHex();
    const light = thing(room, (piece) => piece.add("glow", ball(r * 0.62, 10, 8), dim, [0, r * 0.95, r * 0.55], [0, 0, 0], [1, 1.25, 0.6]), at);
    jars.push({jar, light, share: place / 31});
  }
  room.move((m) => jars.forEach(({jar, light, share}, n) => {
    const level = m.on * Math.min(1, m.band(share) * 1.25);
    jar.position.y += level * level * 0.17;
    jar.rotation.z = Math.sin(m.t * 31 + n * 2) * level * 0.09;
    jar.scale.set(1 - level * 0.07, 1 + level * 0.16, 1 - level * 0.07);
    light.position.copy(jar.position);
    light.scale.setScalar(Math.max(0.001, level * level * 1.05));
  }));
  thing(room, (piece) => {
    for (const [x, z, r] of [[-1.55, -1.7, 0.3], [1.5, -1.5, 0.26]]) {
      piece.add("wood", lathe([[0.001, 0], [r * 0.8, 0.005], [r, r * 1.1], [r * 0.8, r * 2.2], [0.001, r * 2.2]], 24), 0x9a6a40, [x, 0, z]);
      for (const y of [0.25, 1.1, 1.95]) piece.add("metal", ring(r * (y === 1.1 ? 1.0 : 0.87), 0.012), 0x444448, [x, r * y, z], [Math.PI / 2, 0, 0]);
    }
    for (let n = 0; n < 14; n += 1) piece.add("matte", ball(0.07, 10, 8), 0xb8924a, [-1.55 + (room.random() - 0.5) * 0.36, 0.66 + (n > 9 ? 0.08 : 0), -1.7 + (room.random() - 0.5) * 0.36], [0, 0, 0], [1.2, 0.85, 1]);
  });
  hangLamp(room, -0.2, -1.4, 0.3, 0xe8b0c8);
  return {wall: "brick", wallTint: 0x9a8a9a, floor: "tiles", floorTint: 0x7a6a72, lamp: [0, 2.5, -1.4], light: 0xc890e0, party: 0xd050ff};
}

// ---------- the washing machine that walks ----------
export function buildWasher(room) {
  const machine = thing(room, (piece) => {
    piece.add("enamel", box(1.05, 1.15, 0.8, 0.09), 0xe8f0ea, [0, 0.67, 0]);
    piece.add("enamel", box(1.05, 0.2, 0.8, 0.05), 0x7ab0b8, [0, 1.34, 0]);
    piece.add("brass", ring(0.34, 0.045, Math.PI * 2, 10, 40), 0xd6b25c, [0, 0.65, 0.41]);
    for (let n = 0; n < 3; n += 1) piece.add("enamel", cylinder(0.055, 0.055, 0.05, 16), [0xc0453a, 0x2a2a30, 0x2a2a30][n], [-0.3 + n * 0.17, 1.34, 0.42], [Math.PI / 2, 0, 0]);
    piece.add("glow", box(0.16, 0.06, 0.01, 0.004), 0x80ffb0, [0.3, 1.34, 0.405]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) piece.add("metal", cylinder(0.05, 0.075, 0.1, 10), 0x333338, [sx * 0.42, 0.05, sz * 0.3]);
  }, [-0.35, 0, -1.75]);
  const drum = buildPiece(room.materials);
  drum.add("matte", new THREE.CircleGeometry(0.31, 36), 0x16283a, [0, 0, 0]);
  for (let n = 0; n < 9; n += 1) drum.add("cloth", ball(0.07 + (n % 3) * 0.022, 10, 8), [0xc0453a, 0xf0e2c0, 0x3d6f9e, 0xe7b84a, 0x567a50][n % 5], [Math.cos(n * 0.7) * 0.18, Math.sin(n * 0.7) * 0.18, 0.015], [0, 0, n], [1.6, 0.8, 0.5]);
  const inside = drum.build(room.index);
  const glass = buildPiece(room.materials);
  glass.add("glass", ball(0.31, 28, 18), 0xbfe8ff, [0, 0, 0], [0, 0, 0], [1, 1, 0.3]);
  const window = glass.build(room.index);
  inside.position.set(0, 0.65, 0.42);
  window.position.set(0, 0.65, 0.45);
  machine.add(inside, window);
  const basket = thing(room, (piece) => {
    piece.add("wood", lathe([[0.001, 0.02], [0.26, 0.02], [0.33, 0.34], [0.35, 0.36], [0.3, 0.34], [0.24, 0.05]], 20), 0xc89a5a);
    for (const y of [0.1, 0.18, 0.26]) piece.add("wood", ring(0.265 + y * 0.2, 0.012), 0x9a7038, [0, y, 0], [Math.PI / 2, 0, 0]);
    for (let n = 0; n < 6; n += 1) piece.add("cloth", ball(0.13, 10, 8), [0xf0e2c0, 0x3d6f9e, 0xc0453a][n % 3], [Math.cos(n) * 0.12, 0.33 + (n % 2) * 0.05, Math.sin(n) * 0.12], [0, n, 0.3], [1.3, 0.5, 0.9]);
  }, [1.15, 0, -1.1]);
  room.move((m) => {
    // it hops from foot to foot along the floor, one hop a beat, and comes back
    const step = (m.beats % 8) / 8, to = step < 0.5 ? step * 2 : 2 - step * 2;
    const hop = Math.sin(Math.PI * m.phase);
    machine.position.x = -0.55 + m.on * to * 0.8;
    machine.position.y = m.on * hop * (0.07 + m.bass * 0.16);
    machine.rotation.z = m.on * (m.beatIndex % 2 ? 1 : -1) * hop * 0.11;
    machine.scale.set(1 + m.on * m.kick * 0.05, 1 - m.on * m.kick * 0.07, 1);
    inside.rotation.z = m.on * m.beats * 2.4;
    basket.position.y = m.on * m.snare * 0.12;
    basket.rotation.z = m.on * m.snare * 0.12;
  });
  thing(room, (piece) => {
    piece.add("metal", tube([[-1.9, 1.9, -2.9], [-0.4, 1.9, -2.9], [0.1, 1.5, -2.85], [0.1, 0.8, -2.8]], 0.045, 10, 40), 0xc4764a);
    for (const x of [-1.6, -0.9]) piece.add("brass", ring(0.09, 0.016), 0xc0453a, [x, 1.9, -2.83]);
    for (const y of [1.45, 2.05]) addShelf(piece, [1.15, y, -3], 1.3, 0x8aa0a0, 0.26);
    for (let n = 0; n < 5; n += 1) piece.add("enamel", box(0.17, 0.26 + (n % 2) * 0.08, 0.14, 0.04), [0xc0453a, 0x3d6f9e, 0xe7b84a, 0x567a50, 0xe8e2d0][n], [0.65 + n * 0.24, 1.61 + (n % 2) * 0.04, -2.85]);
    for (let n = 0; n < 4; n += 1) piece.add("cloth", box(0.42, 0.07, 0.22, 0.03), [0xf0e2c0, 0x9ac0d0, 0xe0a0a0, 0xc0d0a0][n], [1.4, 2.1 + n * 0.072, -2.85]);
    piece.add("metal", box(0.42, 0.03, 0.01, 0.003), 0x666666, [-1.2, 2.55, -2.95]);
  });
  hangLamp(room, 0.7, -1.3, 0.35, 0x9ad0e8);
  return {wall: "tiles", wallTint: 0x9ac4cc, floor: "checks", floorTint: 0x9ab8c0, lamp: [0.4, 2.3, -1.1], light: 0x80c8ff, party: 0x30b0ff};
}

// ---------- the workshop: a boiler with a gauge, tools on the wall that swing ----------
export function buildWorkshop(room) {
  thing(room, (piece) => {
    piece.add("metal", lathe([[0.001, 0], [0.42, 0.01], [0.45, 0.1], [0.45, 1.6], [0.36, 1.78], [0.001, 1.85]], 28), 0xa85a3a, [1.25, 0.12, -2.45]);
    for (const y of [0.45, 1.3]) piece.add("metal", ring(0.455, 0.022), 0x6a3a2a, [1.25, y, -2.45], [Math.PI / 2, 0, 0]);
    piece.add("metal", cylinder(0.1, 0.1, 1.2, 14), 0x55555c, [1.25, 2.45, -2.45]);
    piece.add("ceramic", cylinder(0.13, 0.13, 0.05, 24), 0xf4efe2, [1.25, 1.35, -1.98], [Math.PI / 2, 0, 0]);
    piece.add("brass", ring(0.13, 0.018), 0xd6b25c, [1.25, 1.35, -1.955]);
    piece.add("glow", box(0.24, 0.16, 0.012, 0.02), 0xff6a20, [1.25, 0.55, -1.99]);
    for (let n = 0; n < 4; n += 1) piece.add("metal", box(0.018, 0.19, 0.02, 0.004), 0x333333, [1.16 + n * 0.06, 0.55, -1.975]);
    addTable(piece, [-0.75, 0, -2.6], 1.8, 0.7, 0.88, 0x9a7248);
    piece.add("metal", box(0.26, 0.14, 0.18, 0.03), 0x3a6a8a, [-1.4, 0.98, -2.55]);
    piece.add("metal", cylinder(0.014, 0.014, 0.3, 8), 0x999999, [-1.4, 1.0, -2.36], [0, 0, Math.PI / 2]);
    for (let n = 0; n < 5; n += 1) addJar(piece, room.random, [-0.85 + n * 0.19, 0.91, -2.75], [0x888888, 0xb89a5a, 0x6a6a72][n % 3], 0.065);
    piece.add("wood", box(1.9, 0.9, 0.04, 0.01), 0xc8a878, [-0.7, 1.9, -2.96]);
    addChair(piece, [-0.4, 0, -1.6], Math.PI + 0.5, 0x8a6040);
  });
  const tools = [0, 1, 2, 3, 4].map((n) => thing(room, (piece) => {
    piece.add("metal", cylinder(0.01, 0.01, 0.05, 6), 0x444444, [0, 0.02, 0]);
    if (n === 0) {          // a hand saw
      piece.add("wood", box(0.14, 0.13, 0.03, 0.02), WOOD.red, [0, -0.07, 0]);
      piece.add("metal", box(0.13, 0.46, 0.006, 0.002), 0xd8d8dc, [0, -0.36, 0]);
      for (let k = 0; k < 14; k += 1) piece.add("metal", new THREE.ConeGeometry(0.014, 0.03, 4), 0xd8d8dc, [-0.072, -0.15 - k * 0.031, 0], [0, 0, Math.PI / 2]);
    } else if (n === 1) {   // a hammer
      piece.add("wood", cylinder(0.018, 0.022, 0.4, 10), WOOD.light, [0, -0.2, 0]);
      piece.add("metal", box(0.2, 0.07, 0.07, 0.015), 0x777780, [0, -0.02, 0]);
    } else if (n === 2) {   // a coil of hose
      for (let k = 0; k < 3; k += 1) piece.add("matte", ring(0.15 - k * 0.012, 0.022), 0x3a7a3a, [k * 0.008, -0.18 - k * 0.008, k * 0.02]);
    } else if (n === 3) {   // a spanner
      piece.add("metal", box(0.04, 0.34, 0.016, 0.006), 0xb8b8c0, [0, -0.2, 0]);
      piece.add("metal", ring(0.045, 0.018, Math.PI * 1.5), 0xb8b8c0, [0, -0.4, 0], [0, 0, -Math.PI / 4]);
    } else {                // a watering can
      piece.add("metal", lathe([[0.001, 0], [0.11, 0.005], [0.11, 0.2], [0.001, 0.21]], 18), 0x8ab0a0, [0, -0.34, 0.11]);
      piece.add("metal", tube([[0.1, -0.28, 0.11], [0.22, -0.18, 0.11], [0.28, -0.1, 0.11]], 0.016), 0x8ab0a0);
      piece.add("metal", ring(0.085, 0.012, Math.PI), 0x8ab0a0, [0, -0.13, 0.11]);
    }
  }, [-1.5 + n * 0.4, 2.3, -2.9]));
  room.move((m) => tools.forEach((tool, n) => { tool.rotation.z = m.on * Math.sin(m.beats * Math.PI + n * 1.7) * (0.12 + m.snare * 0.35); }));
  hangLamp(room, -0.3, -1.6, 0.4, 0xf0c060);
  return {wall: "brick", wallTint: 0xd8b8a0, floor: "wood", floorTint: 0x9a7a60, lamp: [-0.1, 2.3, -1.4], light: 0xffb870, party: 0xff7030};
}

// ---------- the sewing machine as a drum ----------
export function buildSewing(room) {
  thing(room, (piece) => {
    addTable(piece, [-0.35, 0, -1.9], 1.45, 0.68, 0.74, 0x8a5530);
    piece.add("metal", box(0.5, 0.03, 0.34, 0.01), 0x222226, [-0.35, 0.3, -1.85]);
    piece.add("metal", ring(0.2, 0.022), 0x222226, [0.18, 0.42, -1.9], [0, Math.PI / 2, 0]);
    // the machine: bed, arm and head in black with a golden trim
    piece.add("enamel", box(0.72, 0.07, 0.24, 0.03), 0x20242c, [-0.35, 0.805, -1.9]);
    piece.add("enamel", tube([[-0.04, 0.83, -1.9], [-0.04, 1.12, -1.9], [-0.18, 1.2, -1.9], [-0.56, 1.18, -1.9]], 0.065, 12, 30), 0x20242c);
    piece.add("enamel", box(0.14, 0.24, 0.15, 0.06), 0x20242c, [-0.6, 1.12, -1.9]);
    for (const x of [-0.45, -0.32, -0.19]) piece.add("brass", ring(0.067, 0.006), 0xd6b25c, [x, 1.19, -1.9], [0, Math.PI / 2, 0]);
    piece.add("cloth", cylinder(0.045, 0.045, 0.09, 14), 0xc0453a, [-0.3, 1.31, -1.9]);
    addChair(piece, [-0.45, 0, -1.0], Math.PI + 0.25, 0xa86d3e);
  });
  const needle = thing(room, (piece) => {
    piece.add("metal", cylinder(0.012, 0.012, 0.2, 8), 0xe0e0e8);
    piece.add("metal", new THREE.ConeGeometry(0.008, 0.05, 6), 0xe0e0e8, [0, -0.12, 0], [Math.PI, 0, 0]);
  }, [-0.6, 1.0, -1.9]);
  const wheel = thing(room, (piece) => {
    piece.add("brass", ring(0.11, 0.022), 0xd6b25c, [0, 0, 0], [0, Math.PI / 2, 0]);
    for (let n = 0; n < 3; n += 1) piece.add("brass", cylinder(0.009, 0.009, 0.21, 6), 0xd6b25c, [0, 0, 0], [(n / 3) * Math.PI, 0, 0]);
  }, [0.07, 1.13, -1.9]);
  const cloth = thing(room, (piece) => {
    piece.add("cloth", plane(0.62, 0.3, 8, 4).rotateX(-Math.PI / 2), 0xe0607a, [0, 0, 0]);
    piece.add("cloth", drape(0.5, 0.55, 4, 0.05, 0), 0xe0607a, [-0.31, 0, 0], [0, Math.PI / 2, 0]);
  }, [-0.75, 0.845, -1.88]);
  const spools = [0, 1, 2, 3, 4, 5].map((n) => thing(room, (piece) => {
    piece.add("wood", cylinder(0.055, 0.055, 0.018, 16), WOOD.light, [0, 0.009, 0]);
    piece.add("cloth", cylinder(0.042, 0.042, 0.1, 16), [0xc0453a, 0x3d6f9e, 0xe7b84a, 0x567a50, 0x8a4a8a, 0xe0607a][n], [0, 0.068, 0]);
    piece.add("wood", cylinder(0.055, 0.055, 0.018, 16), WOOD.light, [0, 0.127, 0]);
  }, [0.62 + n * 0.19, 1.625, -2.86]));
  room.move((m) => {
    needle.position.y = 1.0 - m.on * m.hat * 0.07;
    wheel.rotation.x = m.on * m.beats * Math.PI;
    cloth.position.x = -0.75 - m.on * (m.beats % 4) * 0.06;
    cloth.position.y = 0.845 + m.on * m.kick * 0.04;
    spools.forEach((spool, n) => {
      const up = n % 2 === m.beatIndex % 2 ? m.on * Math.sin(Math.PI * m.phase) : 0;
      spool.position.y = 1.625 + up * 0.17;
      spool.rotation.y = up * Math.PI;
    });
  });
  thing(room, (piece) => {
    addShelf(piece, [1.1, 1.6, -3], 1.4, WOOD.warm, 0.26);
    for (let n = 0; n < 5; n += 1) piece.add("cloth", cylinder(0.085, 0.085, 0.52, 16), [0x3d6f9e, 0xe7b84a, 0x8a4a8a, 0x567a50, 0xc0453a][n], [1.45 + (n % 3) * 0.19 - (n > 2 ? -0.09 : 0), 0.09 + (n > 2 ? 0.16 : 0), -2.6], [Math.PI / 2, 0, 0]);
    // a tailor's bust on a turned foot
    piece.add("wood", lathe([[0.001, 0], [0.24, 0.01], [0.2, 0.05], [0.035, 0.1], [0.03, 0.9]], 18), WOOD.dark, [1.15, 0, -1.9]);
    piece.add("cloth", lathe([[0.001, 0.9], [0.17, 0.92], [0.13, 1.14], [0.21, 1.38], [0.19, 1.52], [0.06, 1.6], [0.001, 1.6]], 24), 0xd8c8a8, [1.15, 0, -1.9], [0, 0, 0], [1, 1, 0.7]);
    piece.add("brass", tube([[-0.14, 1.5, 0.11], [0, 1.2, 0.17], [0.16, 1.45, 0.1]], 0.008), 0xe7b84a, [1.15, 0, -1.9]);
    addWindow(piece, [-0.9, 1.95, -3], 0.8, 0.85, 0x6a9a8a);
    addRug(piece, [0, 0, -1.3], 2.2, 1.2, 0x567a50, 0xd9c890);
  });
  hangLamp(room, 0.45, -1.4, 0.35, 0xf0a8a0);
  return {wall: "stripes", wallTint: 0xe89a90, floor: "wood", floorTint: 0xc89a70, lamp: [0.2, 2.3, -1.2], light: 0xffa890, party: 0xff5080};
}

// ---------- the entrance: the foot of the stair, letter boxes, and the bell plate that says PJ ABSI among empty ones ----------
export function addStairs(piece, random, rise = 2.9) {
  const steps = 13, lift = rise / (steps + 1), slope = Math.atan2(lift, 0.215);
  for (let n = 0; n < steps; n += 1) {
    const x = -1.45 + n * 0.215, y = (n + 1) * lift;
    piece.add("wood", box(0.27, 0.05, 1.05, 0.015), 0xc08a54, [x, y, -2.45]);
    piece.add("cloth", box(0.275, 0.012, 0.5, 0.004), 0xa8343a, [x, y + 0.03, -2.45]);
    piece.add("wood", box(0.03, lift, 1.0, 0.004), 0x8a5a38, [x - 0.11, y - lift / 2, -2.45]);
    piece.add("wood", lathe([[0.018, 0], [0.028, 0.12], [0.014, 0.3], [0.026, 0.55], [0.018, 0.74]], 8), 0xd8c8a0, [x, y, -1.95]);
  }
  // the two strings that carry the steps
  for (const z of [-1.93, -2.95]) piece.add("wood", box(Math.hypot(steps * 0.215, steps * lift) + 0.1, 0.22, 0.05, 0.02), 0x6a4128, [-1.45 + 6 * 0.215, 7 * lift - 0.11, z], [0, 0, slope]);
  piece.add("wood", tube([[-1.55, 0.94, -1.95], [1.2, 0.94 + rise * 0.89, -1.95]], 0.035, 10, 2), WOOD.red);
  piece.add("wood", box(0.11, 1.05, 0.11, 0.03), WOOD.dark, [-1.62, 0.52, -1.95]);
  piece.add("brass", ball(0.075, 14, 10), 0xd6b25c, [-1.62, 1.1, -1.95]);
}

function paintPlate() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 512});
  const pen = canvas.getContext("2d");
  const shine = pen.createLinearGradient(0, 0, 256, 512);
  shine.addColorStop(0, "#e8cd84");
  shine.addColorStop(1, "#a88438");
  pen.fillStyle = shine;
  pen.fillRect(0, 0, 256, 512);
  for (let n = 0; n < 6; n += 1) {
    pen.fillStyle = "#f4ecd6";
    pen.fillRect(28, 34 + n * 78, 144, 52);
    pen.fillStyle = "#3a2a18";
    pen.beginPath();
    pen.arc(212, 60 + n * 78, 19, 0, 6.3);
    pen.fill();
    pen.fillStyle = "#d8c080";
    pen.beginPath();
    pen.arc(212, 60 + n * 78, 11, 0, 6.3);
    pen.fill();
  }
  pen.fillStyle = "#2a1c10";
  pen.font = "bold 31px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 100, 34 + 2 * 78 + 28);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function buildEntrance(room) {
  thing(room, (piece) => {
    addStairs(piece, room.random);
    // letter boxes, each with its flap and a knob
    for (let row = 0; row < 2; row += 1) for (let col = 0; col < 3; col += 1) {
      piece.add("metal", box(0.3, 0.22, 0.12, 0.02), 0x5a7a6a, [0.75 + col * 0.33, 1.95 + row * 0.25, -2.93]);
      piece.add("brass", box(0.19, 0.022, 0.012, 0.004), 0xd6b25c, [0.75 + col * 0.33, 2.0 + row * 0.25, -2.862]);
      piece.add("brass", ball(0.016, 8, 6), 0xd6b25c, [0.75 + col * 0.33, 1.91 + row * 0.25, -2.86]);
    }
    addPot(piece, [1.65, 0, -1.3], 0.15);
    addLeaves(piece, room.random, 16, 0.28, 0.5, 0x3f7a3c, [1.65, 0.27, -1.3]);
    addRug(piece, [0.7, 0, -0.6], 1.3, 0.62, 0x6a3a30, 0xc8a870);
  });
  // the bell plate on its post by the way in, lit by a small lamp over it
  const plate = thing(room, (piece) => {
    piece.add("wood", box(0.46, 1.62, 0.12, 0.03), WOOD.dark, [0, 0.81, 0]);
    piece.add("brass", box(0.4, 0.74, 0.03, 0.012), 0xd6b25c, [0, 1.17, 0.065]);
    piece.add("brass", lathe([[0.02, 0.07], [0.09, 0.02], [0.1, 0]], 18), 0xd6b25c, [0, 1.62, 0.07]);
    piece.add("glow", ball(0.028, 10, 8), 0xfff0c0, [0, 1.62, 0.09]);
  }, [1.35, 0, -0.45]);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.72), new THREE.MeshStandardMaterial({map: paintPlate(), roughness: 0.45, metalness: 0.2, emissive: 0x30240c}));
  face.position.set(0, 1.17, 0.083);
  plate.add(face);
  hangLamp(room, 0.4, -1.3, 0.3, 0xf0d8a0);
  return {wall: "tiles", wallTint: 0xd8c890, floor: "checks", floorTint: 0xd8c8a8, lamp: [0.8, 2.2, -0.9], light: 0xffd090, party: 0xffb840};
}

// ---------- the room full of plants, with the goldfish ----------
export function buildPlants(room) {
  thing(room, (piece) => {
    addWindow(piece, [0.1, 1.75, -3], 1.2, 1.3, null);
    addTable(piece, [-0.2, 0, -1.5], 0.7, 0.55, 0.78, 0x8a5530);
    for (const [y, x] of [[0.95, -1.35], [1.65, -1.35], [1.25, 1.35], [1.95, 1.35]]) addShelf(piece, [x, y, -3], 1.1, WOOD.light, 0.3);
    addChair(piece, [0.75, 0, -1.25], -Math.PI / 2 + 0.3, 0x567a50);
    addRug(piece, [0, 0, -1.2], 2.0, 1.1, 0x3d6f6e, 0xd9c890);
  });
  const greens = [];
  const plant = (at, r, count, spread, long, tint, pot) => {
    thing(room, (piece) => addPot(piece, [0, 0, 0], r, pot), at);
    greens.push(thing(room, (piece) => addLeaves(piece, room.random, count, spread, long, tint), [at[0], at[1] + r * 1.65, at[2]]));
  };
  plant([-1.55, 0, -2.3], 0.24, 30, 0.6, 1.25, 0x3f8c4c, 0xb4603c);
  plant([1.6, 0, -2.1], 0.22, 26, 0.55, 0.95, 0x6fa83c, 0x3d6f9e);
  plant([-1.65, 0, -1.0], 0.16, 18, 0.4, 0.55, 0x2f7a5c, 0xe0a050);
  [[-1.65, 0.97], [-1.15, 0.97], [-1.55, 1.67], [-1.05, 1.67], [1.05, 1.27], [1.6, 1.27], [1.2, 1.97], [1.7, 1.97]].forEach(([x, y], n) =>
    plant([x, y, -2.83], 0.09 + (n % 3) * 0.015, 13, 0.24 + (n % 2) * 0.1, 0.24 + (n % 3) * 0.08, [0x4f8c3c, 0x8ab83c, 0x2f7a5c, 0xa8507a][n % 4], [0xb4603c, 0x3d6f9e, 0xe8d8b8][n % 3]));
  room.move((m) => greens.forEach((green, n) => {
    green.rotation.z = m.on * Math.sin(m.beats * Math.PI + n) * 0.11;
    green.scale.y = 1 + m.on * m.band((n % 8) / 7) * 0.2;
  }));
  const bowl = thing(room, (piece) => {
    piece.add("glass", ball(0.27, 28, 20), 0xbfe8ff, [0, 0.25, 0]);
    piece.add("glass", ring(0.13, 0.014), 0xdff4ff, [0, 0.49, 0], [Math.PI / 2, 0, 0]);
    for (let n = 0; n < 40; n += 1) piece.add("matte", ball(0.02 + room.random() * 0.012, 7, 5), [0xc8b890, 0x8a7a60, 0xe8d8b0][n % 3], [(room.random() - 0.5) * 0.28, 0.035 + room.random() * 0.02, (room.random() - 0.5) * 0.28]);
    for (let n = 0; n < 5; n += 1) piece.add("leaf", leafShape(0.2, 0.035), 0x3f9a50, [-0.09 + n * 0.022, 0.05, -0.08 + (n % 2) * 0.03], [0, n, (n - 2) * 0.12]);
  }, [-0.2, 0.81, -1.5]);
  const fish = buildFish(room.materials, room.index);
  fish.group.userData.guest = "fish";
  room.piece(fish.group);
  room.move((m) => {
    // round the bowl once in eight beats, a flick on each beat
    const turn = (m.beats + 0.25 * Math.sin(Math.PI * 2 * m.phase)) * (Math.PI / 4);
    fish.group.position.set(bowl.userData.home.x + Math.cos(turn) * 0.13, 1.08 + Math.sin(turn * 2) * 0.03, -1.5 + Math.sin(turn) * 0.13);
    fish.group.rotation.y = -turn - Math.PI / 2;
    fish.tail.rotation.y = Math.sin(m.beats * Math.PI * 4) * 0.45;
  });
  hangLamp(room, 0.6, -1.4, 0.4, 0xb8e090);
  return {wall: "sprigs", wallTint: 0x9cc89a, floor: "wood", floorTint: 0xb89068, lamp: [0.3, 2.3, -1.2], light: 0xc8f0a0, party: 0x80ff70};
}

// ---------- the slippers that tap, and the tortoise ----------
function addSlipper(piece, tint) {
  piece.add("cloth", box(0.17, 0.04, 0.38, 0.02), 0x6a4a3a, [0, 0.022, 0]);
  piece.add("cloth", ball(0.095, 20, 12), tint, [0, 0.055, 0.075], [0, 0, 0], [0.95, 0.75, 1.3]);
  piece.add("cloth", ring(0.062, 0.022, Math.PI * 2, 8, 18), 0xf4ead0, [0, 0.085, 0.01], [Math.PI / 2 - 0.55, 0, 0]);
  piece.add("cloth", ball(0.038, 10, 8), 0xf4ead0, [0, 0.11, 0.165]);
}

export function buildShoes(room) {
  const pairs = [[-1.15, -1.0, 0xc0453a, 0.2], [-0.15, -1.7, 0x3d6f9e, -0.3], [0.85, -0.85, 0xe7b84a, 0.1]].map(([x, z, tint, turn], k) =>
    [-1, 1].map((side) => {
      const one = thing(room, (piece) => addSlipper(piece, tint), [x + side * 0.13, 0, z]);
      one.scale.setScalar(1.25);
      one.rotation.y = turn + side * 0.12;
      return {one, side, k};
    })).flat();
  room.move((m) => pairs.forEach(({one, side, k}) => {
    const mine = (m.beatIndex + k + (side > 0 ? 1 : 0)) % 2 === 0;
    // toe up round the heel, and down on the next half beat: a tap
    const up = m.on * (mine ? Math.abs(Math.sin(m.phase * Math.PI * 2)) * (1 - m.phase * 0.4) : 0);
    one.rotation.x = -up * 0.5;
    one.position.y = up * 0.095;
    if (m.whisper !== null) {
      // on tiptoe: heel up, one slipper after the other, a small careful step
      const step = Math.sin(m.whisper * 3.2 + k * 1.4 + (side > 0 ? Math.PI : 0));
      one.rotation.x = 0.3;
      one.position.y = 0.075 + Math.max(0, step) * 0.09;
      one.position.z += step * 0.08;
    }
  }));
  const tortoise = buildTortoise(room.materials, room.index, room.random);
  tortoise.group.userData.guest = "tortoise";
  room.piece(tortoise.group);
  room.move((m) => {
    const way = (m.clock * 0.03) % 3.2;
    tortoise.group.position.set(-1.5 + way, 0, -0.42);
    // in the first whisper it creeps past the slippers, the one that was quiet all along
    if (m.whisper !== null) tortoise.group.position.set(-0.75 + m.whisper * 0.09, 0, -0.85);
    tortoise.legs.forEach((leg, n) => {
      const swing = Math.sin(m.clock * 2 + (n === 1 || n === 2 ? Math.PI : 0));
      leg.rotation.z = swing * 0.25;
    });
    tortoise.head.rotation.z = m.on * Math.sin(m.beats * Math.PI * 2) * 0.16;
  });
  thing(room, (piece) => {
    for (const y of [0.3, 0.68]) piece.add("wood", box(1.6, 0.04, 0.38, 0.012), WOOD.warm, [-0.85, y, -2.75]);
    for (const x of [-1.66, -0.04]) piece.add("wood", box(0.05, 0.75, 0.38, 0.012), WOOD.dark, [x, 0.375, -2.75]);
    for (let n = 0; n < 8; n += 1) {
      const x = -1.5 + (n % 4) * 0.42, y = n < 4 ? 0.32 : 0.7, tint = [0x3a2a22, 0x8a3b28, 0x2d3150, 0xa86d3e][(n * 3) % 4];
      for (const side of [-1, 1]) {
        piece.add("enamel", ball(0.07, 14, 10), tint, [x + side * 0.075, y + 0.045, -2.68], [0, 0, 0], [0.85, 0.65, 1.6]);
        piece.add("enamel", cylinder(0.052, 0.058, 0.11 + (n % 3) * 0.05, 12), tint, [x + side * 0.075, y + 0.085 + (n % 3) * 0.025, -2.76]);
      }
    }
    // a coat rack with coats in folds, and an umbrella stand
    piece.add("wood", box(1.3, 0.1, 0.05, 0.015), WOOD.dark, [1.05, 1.95, -2.96]);
    for (let n = 0; n < 3; n += 1) {
      piece.add("brass", ball(0.035, 10, 8), 0xd6b25c, [0.6 + n * 0.45, 1.93, -2.88]);
      piece.add("cloth", drape(0.4, 0.95 + (n % 2) * 0.2, 3, 0.07, 0.2), [0x567a50, 0xc0453a, 0x3d5a8a][n], [0.6 + n * 0.45, 1.9, -2.85]);
    }
    addPicture(piece, room.random, [-0.9, 1.75, -3], 0.8, 0.5);
    addRug(piece, [0, 0, -1.2], 2.6, 1.25, 0x3d5a8a, 0xd8b878);
  });
  hangLamp(room, -0.2, -1.4, 0.35, 0xa8b8f0);
  return {wall: "fans", wallTint: 0x8c9ad8, floor: "wood", floorTint: 0xc09870, lamp: [0.1, 2.3, -1.1], light: 0xb0b8ff, party: 0x7060ff};
}
