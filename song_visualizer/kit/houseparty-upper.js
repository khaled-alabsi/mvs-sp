// The upper floors of `houseparty`: the stair hall, the grandmother's parlour where her hat dances with the umbrella, the
// bath with its duck, the room with the loudspeakers at the window, the dining room, the dog's room, and the attic.
import * as THREE from "three";
import {ball, box, buildPiece, cylinder, drape, lathe, plane, ring, tube} from "./houseparty-shapes.js";
import {WOOD, addBooks, addBottle, addChair, addJar, addLeaves, addPicture, addPlate, addPot, addRug, addShelf, addTable, addWindow, buildCup, buildSpeaker} from "./houseparty-furniture.js";
import {buildCat, buildDog, buildPigeon} from "./houseparty-creatures.js";
import {addStairs, thing} from "./houseparty-lower.js";

function hangLamp(room, x, z, drop, tint) {
  const lamp = thing(room, (piece) => {
    piece.add("metal", tube([[0, 0, 0], [0.01, -drop * 0.5, 0], [0, -drop, 0]], 0.008), 0x333333);
    piece.add("shade", lathe([[0.05, 0], [0.13, -0.04], [0.24, -0.13], [0.28, -0.22]], 28), tint, [0, -drop, 0]);
    piece.add("brass", ring(0.28, 0.011), 0xd6b25c, [0, -drop - 0.22, 0], [Math.PI / 2, 0, 0]);
    piece.add("glow", ball(0.05, 12, 8), 0xffe6b0, [0, -drop - 0.12, 0]);
  }, [x, 3, z]);
  room.move((m) => { lamp.rotation.z = m.on * Math.sin(m.beats * Math.PI + room.index) * 0.12; });
}

// ---------- the stair hall, one floor of it ----------
export function buildStairHall(room) {
  const level = room.row;
  thing(room, (piece) => {
    addStairs(piece, room.random);
    addWindow(piece, [level % 2 ? -1.15 : -1.3, 2.25, -3], 0.55, 0.7, null, 0xc8b898);
    piece.add("wood", box(3.95, 0.09, 0.05, 0.015), 0x6a4128, [0, 1.15, -2.95]);
    piece.add("matte", box(3.95, 1.1, 0.014, 0.004), [0x567a70, 0x8a5a48, 0x5a6a8a][level % 3], [0, 0.55, -2.99]);
    if (level === 1) {      // a pram that has seen three children
      piece.add("cloth", ball(0.27, 20, 10).scale(1.4, 0.8, 0.9), 0x2d3150, [1.3, 0.62, -0.95]);
      piece.add("cloth", ball(0.24, 18, 9).scale(0.9, 1, 0.92), 0x444a70, [1.05, 0.78, -0.95]);
      for (const x of [1.05, 1.55]) for (const z of [-1.2, -0.7]) piece.add("metal", ring(0.14, 0.018), 0xc8c8cc, [x, 0.16, z]);
      piece.add("metal", tube([[1.6, 0.6, -0.95], [1.82, 0.95, -0.95], [1.8, 1.05, -0.95]], 0.018), 0xc8c8cc);
    } else {
      addPot(piece, [1.55, 0, -0.95], 0.17, level === 2 ? 0x3d6f9e : 0xb4603c);
      addLeaves(piece, room.random, 18, 0.35, 0.7, 0x3f7a3c, [1.55, 0.3, -0.95]);
      addPicture(piece, room.random, [1.25, 1.95, -3], 0.55, 0.42);
    }
  });
  // a ball comes down the stairs, a step on each beat
  const bounce = thing(room, (piece) => {
    piece.add("enamel", ball(0.12, 20, 14), 0xd83a30);
    piece.add("enamel", ring(0.121, 0.012), 0xf4e8d0);
  }, [0, 0.3, -2.2]);
  room.move((m) => {
    const step = 12 - ((m.beatIndex + level * 4) % 13);
    const from = -1.45 + step * 0.215, to = -1.45 + Math.max(0, step - 1) * 0.215, high = (n) => ((n + 1) * 2.9) / 14 + 0.145;
    const share = m.on ? m.phase : 0;
    bounce.position.set(from + (to - from) * share, high(step) + (high(Math.max(0, step - 1)) - high(step)) * share + Math.sin(Math.PI * share) * 0.28, -2.2);
    bounce.rotation.z = m.on * m.beats * 2;
  });
  hangLamp(room, 0.45, -1.3, 0.5, [0xf0d090, 0xd0e0f0, 0xf0c0a0][level % 3]);
  return {wall: "plaster", wallTint: [0xd8c8a0, 0xc8a890, 0xa8b8c8][level % 3], floor: "checks", floorTint: 0xc8b8a0, lamp: [0.3, 2.2, -1], light: 0xffd8a0, party: [0xffd040, 0x40e0ff, 0xff60c0][level % 3]};
}

// ---------- the grandmother's parlour: the clock, her hat dancing with her umbrella, the cat asleep on the sofa ----------
export function buildParlour(room) {
  thing(room, (piece) => {
    // a long clock
    piece.add("wood", box(0.46, 1.9, 0.3, 0.03), 0x6a3a22, [-1.55, 0.95, -2.8]);
    piece.add("wood", box(0.56, 0.5, 0.36, 0.05), 0x7a4628, [-1.55, 2.1, -2.78]);
    piece.add("wood", cylinder(0.28, 0.28, 0.34, 20, false), 0x7a4628, [-1.55, 2.34, -2.79], [Math.PI / 2, 0, 0]);
    piece.add("ceramic", cylinder(0.19, 0.19, 0.02, 32), 0xf4ecd8, [-1.55, 2.13, -2.585], [Math.PI / 2, 0, 0]);
    piece.add("brass", ring(0.19, 0.018), 0xd6b25c, [-1.55, 2.13, -2.575]);
    for (let n = 0; n < 12; n += 1) piece.add("metal", box(0.009, 0.026, 0.004, 0.001), 0x222222, [-1.55 + Math.sin(n / 12 * 6.283) * 0.155, 2.13 + Math.cos(n / 12 * 6.283) * 0.155, -2.57], [0, 0, -n / 12 * 6.283]);
    piece.add("glass", plane(0.24, 1.0), 0xbfd8e8, [-1.55, 1.1, -2.64]);
    piece.add("matte", plane(0.26, 1.02), 0x2a1a10, [-1.55, 1.1, -2.648]);
    // a sofa with a high back
    const rose = 0xa84a62;
    piece.add("cloth", box(1.7, 0.3, 0.72, 0.1), rose, [0.55, 0.34, -2.5]);
    piece.add("cloth", box(1.7, 0.66, 0.26, 0.13), rose, [0.55, 0.78, -2.82]);
    for (const x of [-0.34, 1.44]) {
      piece.add("cloth", box(0.24, 0.48, 0.76, 0.1), rose, [x, 0.48, -2.5]);
      piece.add("cloth", cylinder(0.13, 0.13, 0.76, 18), rose, [x, 0.73, -2.5], [Math.PI / 2, 0, 0]);
      for (const z of [-2.82, -2.2]) piece.add("wood", lathe([[0.02, 0], [0.05, 0.05], [0.035, 0.18]], 10), WOOD.dark, [x, 0, z]);
    }
    for (const x of [0.13, 0.97]) piece.add("cloth", box(0.8, 0.14, 0.62, 0.065), 0xc0607a, [x, 0.53, -2.46]);
    piece.add("cloth", box(0.4, 0.36, 0.14, 0.07), 0xe7b84a, [-0.02, 0.76, -2.64], [-0.2, 0.2, 0.1]);
    for (const [x, y, w, h] of [[0.1, 1.75, 0.6, 0.45], [0.95, 1.95, 0.42, 0.55], [1.55, 1.6, 0.34, 0.26]]) addPicture(piece, room.random, [x, y, -3], w, h);
    // a lace cloth, a tea table and the hat stand
    addTable(piece, [1.45, 0, -1.3], 0.55, 0.55, 0.62, 0x6a3a22);
    piece.add("cloth", lathe([[0.001, 0.008], [0.3, 0.006], [0.4, -0.09], [0.42, -0.15]], 30), 0xf4f0e4, [1.45, 0.655, -1.3]);
    piece.add("enamel", lathe([[0.001, 0], [0.09, 0.008], [0.13, 0.08], [0.09, 0.15], [0.03, 0.17], [0.001, 0.19]], 24), 0x6a9ab8, [1.38, 0.665, -1.33]);
    piece.add("enamel", tube([[0.1, 0.05, 0], [0.18, 0.1, 0], [0.2, 0.17, 0]], 0.018), 0x6a9ab8, [1.38, 0.665, -1.33]);
    piece.add("wood", lathe([[0.001, 0], [0.2, 0.01], [0.04, 0.08], [0.028, 1.6], [0.05, 1.66], [0.001, 1.7]], 14), WOOD.dark, [-1.45, 0, -1.2]);
    for (let n = 0; n < 4; n += 1) piece.add("brass", tube([[0, 1.45, 0], [Math.cos(n * 1.571) * 0.1, 1.48, Math.sin(n * 1.571) * 0.1], [Math.cos(n * 1.571) * 0.17, 1.6, Math.sin(n * 1.571) * 0.17]], 0.012), 0xd6b25c, [-1.45, 0, -1.2]);
    addRug(piece, [0, 0, -1.25], 2.4, 1.35, 0x8a2f3a, 0xd9b878);
  });
  const pendulum = thing(room, (piece) => {
    piece.add("brass", cylinder(0.008, 0.008, 0.62, 6), 0xd6b25c, [0, -0.31, 0]);
    piece.add("brass", cylinder(0.085, 0.085, 0.024, 24), 0xe0bc60, [0, -0.66, 0], [Math.PI / 2, 0, 0]);
  }, [-1.55, 1.7, -2.62]);
  const hands = [[0.11, 0.012], [0.15, 0.008]].map(([long, wide]) => thing(room, (piece) => piece.add("metal", box(wide, long, 0.005, 0.002), 0x1a1a1a, [0, long / 2 - 0.02, 0]), [-1.55, 2.13, -2.56]));
  // the hat, with its flower, and the umbrella: two dancers
  const hat = thing(room, (piece) => {
    piece.add("cloth", lathe([[0.001, 0.17], [0.12, 0.165], [0.16, 0.12], [0.17, 0.02], [0.3, 0.0], [0.31, 0.018], [0.175, 0.035]], 32), 0x3d6f6e);
    piece.add("cloth", ring(0.172, 0.022), 0xc0453a, [0, 0.045, 0], [Math.PI / 2, 0, 0]);
    for (let n = 0; n < 6; n += 1) piece.add("cloth", ball(0.04, 10, 8), 0xf0a0b0, [0.14 + Math.cos(n * 1.047) * 0.045, 0.09 + Math.sin(n * 1.047) * 0.045, 0.11]);
    piece.add("brass", ball(0.03, 10, 8), 0xe7b84a, [0.14, 0.09, 0.14]);
    piece.add("leaf", tube([[-0.13, 0.05, 0.05], [-0.24, 0.3, 0], [-0.4, 0.38, -0.02]], 0.014, 6, 14), 0xf4ead0);
    for (let n = 0; n < 16; n += 1) piece.add("leaf", tube([[0, 0, 0], [-0.03, -0.03, (n % 2 ? 1 : -1) * 0.05]], 0.004, 4, 3), 0xf4ead0, [-0.18 - n * 0.013, 0.2 + Math.sin(n / 16 * 2.6) * 0.18, -0.01]);
  }, [-0.55, 1.05, -1.05]);
  const umbrella = thing(room, (piece) => {
    piece.add("wood", cylinder(0.015, 0.015, 1.05, 8), WOOD.dark, [0, 0.55, 0]);
    piece.add("wood", ring(0.07, 0.022, Math.PI, 8, 18), WOOD.warm, [0.07, 0.04, 0], [0, 0, Math.PI]);
    piece.add("cloth", lathe([[0.02, 0], [0.085, 0.12], [0.1, 0.38], [0.055, 0.66], [0.012, 0.78]], 8), 0x8a3a8a, [0, 0.25, 0]);
    piece.add("cloth", ring(0.092, 0.016), 0xe7b84a, [0, 0.55, 0], [Math.PI / 2, 0, 0]);
    piece.add("brass", new THREE.ConeGeometry(0.014, 0.08, 8), 0xd6b25c, [0, 1.1, 0]);
  }, [0.15, 0, -1.05]);
  room.move((m) => {
    pendulum.rotation.z = m.on * Math.sin(m.beats * Math.PI) * 0.19;
    hands[0].rotation.z = -m.clock * 0.02;
    hands[1].rotation.z = -m.clock * 0.24;
    // they circle each other, one turn in eight beats; the umbrella hops on its crook, the hat swings over it
    const turn = (m.beatIndex + THREE.MathUtils.smoothstep(m.phase, 0, 0.6)) * (Math.PI / 4) * m.on;
    const hop = m.on * Math.sin(Math.PI * m.phase);
    umbrella.position.set(-0.15 + Math.cos(turn) * 0.42, 0.07 + hop * 0.22, -1.1 + Math.sin(turn) * 0.3);
    umbrella.rotation.z = m.on * (m.beatIndex % 2 ? 0.22 : -0.22) * hop + 0.05;
    umbrella.rotation.y = turn * 2;
    hat.position.set(-0.15 - Math.cos(turn) * 0.42, 0.03 + m.on * Math.sin(Math.PI * ((m.phase + 0.5) % 1)) * 0.55, -1.1 - Math.sin(turn) * 0.3);
    if (!m.on) hat.position.set(-1.45, 1.66, -1.2);
    if (!m.on) umbrella.position.set(-1.1, 0.07, -1.15);
    hat.rotation.z = m.on * Math.sin(m.beats * Math.PI) * 0.3;
    hat.rotation.y = -turn;
  });
  const cat = buildCat(room.materials, room.index, room.random);
  cat.group.position.set(0.85, 0.6, -2.4);
  cat.group.scale.setScalar(1.25);
  cat.group.userData.guest = "cat";
  room.piece(cat.group);
  room.move((m) => cat.chest.scale.setScalar(1 + Math.sin(m.clock * 1.7) * 0.045));
  hangLamp(room, 0.15, -1.5, 0.3, 0xf0b0b8);
  return {wall: "stripes", wallTint: 0x8fbcae, floor: "wood", floorTint: 0xb88060, lamp: [0.25, 2.3, -1.2], light: 0xffc8a8, party: 0xff80a0};
}

// ---------- the bath: a tub on lion feet, a duck on the water, foam, the shower that drips ----------
export function buildBath(room) {
  thing(room, (piece) => {
    const white = 0xf4f6f4;
    piece.add("enamel", lathe([[0.001, 0.03], [0.34, 0.035], [0.44, 0.14], [0.49, 0.52], [0.53, 0.55], [0.53, 0.59], [0.47, 0.585], [0.43, 0.5], [0.001, 0.5]], 40), white, [-0.15, 0.2, -1.7], [0, 0, 0], [1.9, 1, 1]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) piece.add("brass", tube([[0, 0.3, 0], [sx * 0.06, 0.16, sz * 0.05], [sx * 0.03, 0.03, sz * 0.02], [sx * 0.09, 0.025, sz * 0.06]], 0.035, 8, 14), 0xd6b25c, [-0.15 + sx * 0.6, 0, -1.7 + sz * 0.3]);
    piece.add("glow", new THREE.CircleGeometry(0.45, 40), 0x2a6a80, [-0.15, 0.718, -1.7], [-Math.PI / 2, 0, 0], [1.85, 0.97, 1]);
    piece.add("brass", tube([[0.85, 0.5, -1.7], [0.85, 2.1, -1.75], [0.7, 2.3, -1.75], [0.45, 2.22, -1.75]], 0.022, 8, 24), 0xc9a24e);
    piece.add("brass", lathe([[0.001, 0.08], [0.04, 0.07], [0.13, 0.01], [0.001, 0]], 20), 0xc9a24e, [0.45, 2.13, -1.75]);
    addShelf(piece, [-1.25, 1.65, -3], 0.9, WOOD.light, 0.22);
    for (let n = 0; n < 4; n += 1) addBottle(piece, room.random, [-1.55 + n * 0.2, 1.67, -2.87]);
    piece.add("brass", ring(0.38, 0.035, Math.PI * 2, 10, 40), 0xd6b25c, [0.6, 1.9, -2.96], [0, 0, 0], [0.8, 1.1, 1]);
    piece.add("metal", new THREE.CircleGeometry(0.37, 40), 0xd8ecf4, [0.6, 1.9, -2.97], [0, 0, 0], [0.8, 1.1, 1]);
    piece.add("brass", cylinder(0.014, 0.014, 0.7, 8), 0xc9a24e, [1.6, 1.45, -2.92], [0, 0, Math.PI / 2]);
    piece.add("cloth", drape(0.5, 0.75, 3, 0.04, 0), 0xf0a058, [1.6, 1.45, -2.88]);
    piece.add("wood", box(0.45, 0.42, 0.4, 0.03), 0xc8a070, [1.55, 0.21, -1.0]);
    for (let n = 0; n < 3; n += 1) piece.add("cloth", box(0.4, 0.075, 0.34, 0.035), [0x6ac0c0, 0xf4f0e0, 0xf0a058][n], [1.55, 0.46 + n * 0.076, -1.0], [0, n * 0.15, 0]);
    addRug(piece, [-0.2, 0, -0.75], 1.3, 0.6, 0x3a8a9a, 0xe8f0e8);
    addWindow(piece, [-0.25, 2.2, -3], 0.6, 0.6, null);
  });
  const foam = [];
  for (let n = 0; n < 4; n += 1) {
    foam.push(thing(room, (piece) => {
      for (let k = 0; k < 14; k += 1) piece.add("matte", ball(0.035 + room.random() * 0.055, 10, 8), 0xfdfdff, [(room.random() - 0.5) * 0.3, room.random() * 0.05, (room.random() - 0.5) * 0.22]);
    }, [[-0.8, 0.4, -0.35, 0.55][n], 0.74, [-1.7, -1.55, -1.92, -1.75][n]]));
  }
  const duck = thing(room, (piece) => {
    const yellow = 0xf6c620;
    piece.add("ceramic", ball(0.15, 24, 16), yellow, [0, 0.09, 0], [0, 0, 0], [1.3, 0.85, 1]);
    piece.add("ceramic", new THREE.ConeGeometry(0.08, 0.17, 14), yellow, [-0.19, 0.15, 0], [0, 0, 0.9]);
    piece.add("ceramic", ball(0.095, 20, 14), yellow, [0.11, 0.25, 0]);
    piece.add("ceramic", ball(0.045, 14, 10), 0xf07a20, [0.21, 0.23, 0], [0, 0, 0], [1.2, 0.45, 1]);
    for (const side of [-1, 1]) {
      piece.add("enamel", ball(0.015, 8, 6), 0x101010, [0.17, 0.28, side * 0.055]);
      piece.add("ceramic", ball(0.08, 16, 10), 0xe8b010, [-0.02, 0.11, side * 0.115], [0, 0, 0.25], [1.25, 0.6, 0.35]);
    }
  }, [0, 0.72, -1.55]);
  const bubbles = [0, 1, 2, 3, 4, 5, 6, 7].map(() => thing(room, (piece) => piece.add("glass", ball(0.06, 16, 12), 0xdff8ff), [0, 1, -1.6]));
  room.move((m) => {
    const bob = m.on * Math.sin(Math.PI * m.phase);
    duck.position.set(-0.15 + Math.sin(m.beats * Math.PI / 8) * 0.45, 0.7 + bob * 0.13, -1.55);
    duck.rotation.z = m.on * (m.beatIndex % 2 ? 0.3 : -0.3) * bob;
    duck.rotation.y = Math.cos(m.beats * Math.PI / 8) > 0 ? -0.2 : Math.PI + 0.2;
    foam.forEach((one, n) => { one.position.y = 0.73 + m.on * m.kick * (n % 2 ? 0.09 : 0.05); one.scale.y = 1 + m.on * m.band(n / 4) * 0.7; });
    bubbles.forEach((one, n) => {
      const age = ((m.beats + n * 1.7) % 6) / 6;
      one.position.set(-0.9 + (n * 0.39) % 1.6 + Math.sin(m.beats + n) * 0.08, 0.8 + age * 1.5, -1.6 + Math.cos(n * 2.3) * 0.3);
      one.scale.setScalar(m.on * (0.3 + age) * Math.min(1, (1 - age) * 6) + 0.001);
    });
  });
  hangLamp(room, 1.15, -1.2, 0.25, 0xa0e8e0);
  return {wall: "tiles", wallTint: 0x74c4c4, floor: "checks", floorTint: 0x90d0d0, lamp: [0.1, 2.5, -1.0], light: 0x90f0f0, party: 0x20e0d0};
}

// ---------- the first room of the party: one stack of loudspeakers at the open window ----------
export function buildSpeakers(room) {
  const cones = [];
  const stack = (x, z, high, turn) => {
    const one = buildSpeaker(room.materials, room.index, high);
    one.group.position.set(x, 0, z);
    one.group.rotation.y = turn;
    room.piece(one.group);
    cones.push(...one.cones);
    return one.group;
  };
  const left = stack(-1.2, -1.35, 1.35, 0.2), right = stack(1.25, -1.45, 1.35, -0.2);
  const top = buildSpeaker(room.materials, room.index, 0.75);
  top.group.position.set(-1.2, 1.35, -1.35);
  top.group.rotation.y = 0.2;
  room.piece(top.group);
  cones.push(...top.cones);
  const deck = thing(room, (piece) => {
    addTable(piece, [0.05, 0, -1.9], 1.15, 0.6, 0.72, 0x7a4a2a);
    piece.add("wood", box(0.62, 0.1, 0.46, 0.025), 0x9a5a30, [0.0, 0.8, -1.9]);
    piece.add("metal", cylinder(0.035, 0.035, 0.05, 12), 0xc8c8cc, [0.24, 0.88, -2.05]);
    piece.add("metal", tube([[0.24, 0.9, -2.05], [0.24, 0.9, -1.9], [0.12, 0.875, -1.8]], 0.009), 0xc8c8cc);
    for (let n = 0; n < 9; n += 1) piece.add("cloth", box(0.022, 0.3, 0.3, 0.004), [0xc0453a, 0x3d6f9e, 0xe7b84a, 0x2a2a30, 0x8a4a8a][n % 5], [0.43 + n * 0.03, 0.16, -1.9], [0, 0, n === 8 ? 0.25 : 0]);
  });
  const record = thing(room, (piece) => {
    piece.add("enamel", cylinder(0.2, 0.2, 0.012, 40), 0x151518);
    piece.add("cloth", cylinder(0.07, 0.07, 0.015, 24), 0xc0453a);
    piece.add("cloth", box(0.03, 0.016, 0.06, 0.004), 0xf4ead0, [0, 0.001, 0.035]);
    for (const r of [0.11, 0.15, 0.18]) piece.add("metal", ring(r, 0.0016, Math.PI * 2, 4, 48), 0x555560, [0, 0.008, 0], [Math.PI / 2, 0, 0]);
  }, [-0.04, 0.858, -1.9]);
  thing(room, (piece) => {
    addWindow(piece, [0.05, 1.9, -3], 1.3, 1.1, 0xe05a3a);
    for (const [x, y] of [[-1.45, 2.3], [1.4, 1.9]]) addPicture(piece, room.random, [x, y, -3], 0.6, 0.45);
    addShelf(piece, [1.45, 2.5, -3], 0.8, WOOD.warm, 0.22);
    addBooks(piece, room.random, [1.1, 2.52, -2.89], 0.7);
    piece.add("metal", tube([[-1.2, 0.04, -1.55], [-0.6, 0.02, -2.2], [0.1, 0.02, -1.6], [1.25, 0.04, -1.65]], 0.014, 6, 40), 0x222222);
    addRug(piece, [0, 0, -1.0], 2.4, 1.2, 0xc8502a, 0xe8c060);
    addChair(piece, [1.45, 0, -0.55], -2.2, 0x8a6040);
    for (let n = 0; n < 2; n += 1) addBottle(piece, room.random, [-0.6 + n * 0.14, 0.02, -0.55], 0x6fae5a);
  });
  // a garland of lamps that light with the bands
  const bulbs = Array.from({length: 17}, (_, n) => thing(room, (piece) => piece.add("glow", ball(0.045, 10, 8), [0xff5040, 0xffd040, 0x40e080, 0x40b0ff, 0xff60c0][n % 5]),
    [-1.88 + n * 0.235, 2.86 - Math.abs(Math.sin(n / 16 * Math.PI * 3)) * 0.18, -0.35]));
  thing(room, (piece) => piece.add("metal", tube(Array.from({length: 17}, (_, n) => [-1.88 + n * 0.235, 2.91 - Math.abs(Math.sin(n / 16 * Math.PI * 3)) * 0.18, -0.35]), 0.007, 5, 64), 0x222222));
  room.move((m) => {
    cones.forEach((cone) => { cone.scale.set(1 + m.kick * 0.09, 1 + m.kick * 0.09, 1 + m.kick * 3.2); });
    for (const [one, side] of [[left, -1], [right, 1]]) {
      one.position.y = m.on * m.kick * 0.08;
      one.rotation.z = m.on * side * m.kick * 0.04;
    }
    top.group.position.y = 1.35 + m.on * m.kick * 0.2;
    top.group.rotation.z = m.on * (m.beatIndex % 2 ? 1 : -1) * m.kick * 0.09;
    record.rotation.y = -m.clock * 3.5;
    deck.position.y = m.on * m.snare * 0.02;
    bulbs.forEach((one, n) => one.scale.setScalar(0.55 + m.band((n % 16) / 16) * 1.1 * m.on));
  });
  hangLamp(room, -0.3, -1.3, 0.25, 0xf09860);
  return {wall: "fans", wallTint: 0xd86a50, floor: "wood", floorTint: 0xc09070, lamp: [0.05, 2.35, -0.9], light: 0xff8860, party: 0xff3060};
}

// ---------- the dining room: forks and spoons that drum, plates that jump, a chandelier that swings ----------
export function buildDining(room) {
  thing(room, (piece) => {
    addTable(piece, [0, 0, -1.55], 2.3, 0.95, 0.76, 0x7a4426);
    piece.add("cloth", box(2.36, 0.025, 1.0, 0.01), 0xf4efe2, [0, 0.8, -1.55]);
    piece.add("cloth", drape(2.36, 0.34, 13, 0.035, 0), 0xf4efe2, [0, 0.8, -1.045]);
    for (const [x, turn] of [[-1.5, Math.PI / 2], [1.5, -Math.PI / 2]]) addChair(piece, [x, 0, -1.55], turn, 0x6a3a22);
    for (const x of [-0.55, 0.55]) addChair(piece, [x, 0, -2.3], 0, 0x6a3a22);
    // a sideboard with plates on end and a bowl of fruit
    piece.add("wood", box(1.8, 0.9, 0.4, 0.04), 0x6a3a22, [0.85, 0.45, -2.78]);
    for (const x of [0.4, 1.3]) {
      piece.add("wood", box(0.75, 0.6, 0.025, 0.02), 0x8a5030, [x, 0.45, -2.57]);
      piece.add("brass", ball(0.025, 10, 8), 0xd6b25c, [x - 0.25, 0.5, -2.54]);
    }
    piece.add("ceramic", lathe([[0.001, 0.02], [0.08, 0.02], [0.24, 0.13], [0.26, 0.15], [0.22, 0.13], [0.001, 0.06]], 28), 0x35618f, [0.85, 0.9, -2.72]);
    for (let n = 0; n < 8; n += 1) piece.add("enamel", ball(0.07, 14, 10), [0xc0303a, 0xe88a20, 0x8ab030, 0xe8c830][n % 4], [0.85 + Math.cos(n * 0.8) * (n > 5 ? 0.04 : 0.13), 1.02 + (n > 5 ? 0.08 : 0), -2.72 + Math.sin(n * 0.8) * 0.09]);
    addPicture(piece, room.random, [-0.9, 1.85, -3], 0.95, 0.65);
    addPicture(piece, room.random, [0.85, 2.0, -3], 0.55, 0.42);
    addRug(piece, [0, 0, -1.35], 3.0, 1.6, 0x2f4a6a, 0xc8a870);
  });
  const settings = [-0.82, -0.28, 0.28, 0.82].map((x, n) => {
    const plate = thing(room, (piece) => addPlate(piece, [0, 0, 0], 0xf4efe2, 0.14), [x, 0.813, -1.38]);
    const tools = [-1, 1].map((side) => thing(room, (piece) => {
      piece.add("metal", box(0.022, 0.012, 0.22, 0.005), 0xe0e0e8, [0, 0.008, 0.05]);
      if (side < 0) for (let k = -1.5; k <= 1.5; k += 1) piece.add("metal", box(0.007, 0.008, 0.085, 0.002), 0xe0e0e8, [k * 0.012, 0.008, -0.095]);
      else piece.add("metal", ball(0.034, 12, 8), 0xe0e0e8, [0, 0.012, -0.09], [0, 0, 0], [1, 0.3, 1.5]);
      if (side < 0) piece.add("metal", box(0.047, 0.008, 0.02, 0.003), 0xe0e0e8, [0, 0.008, -0.055]);
    }, [x + side * 0.19, 0.815, -1.38]));
    const glass = thing(room, (piece) => {
      piece.add("glass", lathe([[0.001, 0.004], [0.05, 0], [0.012, 0.012], [0.01, 0.1], [0.052, 0.14], [0.05, 0.22]], 18), 0xeaffff);
      piece.add("ceramic", lathe([[0.001, 0.11], [0.04, 0.14], [0.042, 0.17], [0.001, 0.17]], 14), [0x8a1f3a, 0xe8a020][n % 2]);
    }, [x + 0.2, 0.813, -1.7]);
    return {plate, tools, glass, n};
  });
  room.move((m) => settings.forEach(({plate, tools, glass, n}) => {
    const mine = (m.beatIndex + n) % 2 === 0;
    const up = m.on * Math.sin(Math.PI * Math.min(1, m.phase * 1.5));
    // fork and spoon stand on their handles and strike the table by turns
    tools.forEach((tool, k) => {
      const rise = m.on * ((k + m.beatIndex) % 2 ? up : m.hat);
      tool.rotation.x = rise * 1.25;
      tool.position.y = 0.815 + rise * 0.14;
    });
    plate.position.y = 0.813 + (mine ? up * 0.16 : 0);
    plate.rotation.x = mine ? up * 0.45 : 0;
    glass.position.y = 0.813 + m.on * m.snare * 0.11;
  }));
  const chandelier = thing(room, (piece) => {
    piece.add("brass", cylinder(0.012, 0.012, 0.45, 8), 0xd6b25c, [0, -0.22, 0]);
    piece.add("brass", lathe([[0.001, -0.62], [0.04, -0.58], [0.09, -0.52], [0.03, -0.44], [0.06, -0.36], [0.001, -0.3]], 16), 0xd6b25c);
    for (let n = 0; n < 6; n += 1) {
      const c = Math.cos(n * 1.047), s = Math.sin(n * 1.047);
      piece.add("brass", tube([[c * 0.06, -0.52, s * 0.06], [c * 0.28, -0.66, s * 0.28], [c * 0.46, -0.52, s * 0.46]], 0.014, 6, 16), 0xd6b25c);
      piece.add("brass", cylinder(0.045, 0.03, 0.02, 12), 0xd6b25c, [c * 0.46, -0.51, s * 0.46]);
      piece.add("ceramic", cylinder(0.018, 0.018, 0.11, 10), 0xf4efe2, [c * 0.46, -0.45, s * 0.46]);
      piece.add("glow", ball(0.028, 10, 8), 0xffd080, [c * 0.46, -0.36, s * 0.46], [0, 0, 0], [0.8, 1.5, 0.8]);
      for (let k = 0; k < 3; k += 1) piece.add("glass", new THREE.OctahedronGeometry(0.03), 0xdff4ff, [c * (0.2 + k * 0.1), -0.7 + Math.abs(k - 1) * 0.04, s * (0.2 + k * 0.1)], [0, 0, 0], [0.7, 1.5, 0.7]);
    }
  }, [0, 3, -1.55]);
  room.move((m) => {
    chandelier.rotation.z = m.on * Math.sin(m.beats * Math.PI / 2) * (0.22 + m.kick * 0.06);
    chandelier.rotation.y = m.on * m.beats * 0.3;
  });
  return {wall: "stripes", wallTint: 0xb04450, floor: "wood", floorTint: 0xa87850, lamp: [0, 2.2, -1.2], light: 0xffb878, party: 0xff5040};
}

// ---------- the dog's room: the vacuum cleaner plays its hose like a trumpet; the dog sings on the balcony ----------
export function buildBalcony(room) {
  thing(room, (piece) => {
    // the balcony: a stone slab out of the front and an iron rail of curls
    piece.add("plaster", box(2.3, 0.12, 0.95, 0.03), 0xd8c8a8, [0.35, -0.065, 0.48]);
    for (const x of [-0.6, 1.3]) piece.add("plaster", tube([[x, -0.5, 0.02], [x, -0.36, 0.25], [x, -0.13, 0.6]], 0.06, 8, 12), 0xd8c8a8);
    piece.add("metal", box(2.3, 0.045, 0.06, 0.015), 0x2a3430, [0.35, 0.5, 0.92]);
    for (const x of [-0.78, 1.48]) piece.add("metal", box(0.06, 0.045, 0.9, 0.015), 0x2a3430, [x, 0.5, 0.48]);
    for (let n = 0; n < 12; n += 1) {
      const x = -0.72 + n * 0.195;
      piece.add("metal", cylinder(0.012, 0.012, 0.5, 6), 0x2a3430, [x, 0.25, 0.91]);
      if (n % 2) piece.add("metal", ring(0.065, 0.008), 0x2a3430, [x, 0.3, 0.91]);
    }
    addPot(piece, [-0.5, 0, 0.66], 0.1);
    addLeaves(piece, room.random, 12, 0.2, 0.24, 0xc0453a, [-0.5, 0.17, 0.66]);
    addPot(piece, [1.25, 0, 0.66], 0.1, 0x3d6f9e);
    addLeaves(piece, room.random, 12, 0.2, 0.3, 0x4f8c3c, [1.25, 0.17, 0.66]);
  });
  const dog = buildDog(room.materials, room.index, room.random);
  dog.group.scale.setScalar(1.15);
  dog.group.position.set(0.35, 0, 0.52);
  room.piece(dog.group);
  room.move((m) => {
    const sing = m.on * (0.45 + 0.55 * Math.sin(Math.PI * m.phase));
    // it sings over its shoulder, so its long muzzle is seen from the side, up in the air
    dog.head.rotation.order = "YXZ";
    dog.head.rotation.y = 1.15;
    dog.head.rotation.x = 0.2 + sing * 0.6 * (0.6 + m.loud * 0.6);
    dog.head.rotation.z = m.on * Math.sin(m.beats * Math.PI / 2) * 0.2;
    dog.tail.rotation.y = m.on * Math.sin(m.beats * Math.PI * 2) * 0.7;
    dog.group.scale.set(1.15, 1.15 * (1 + m.on * m.kick * 0.05), 1.15);
  });
  // the vacuum cleaner: a red tub on wheels, its hose raised to a golden bell
  const vacuum = thing(room, (piece) => {
    piece.add("enamel", ball(0.3, 28, 18), 0xc8342c, [0, 0.3, 0], [0, 0, 0], [1.25, 0.85, 1]);
    piece.add("metal", ring(0.29, 0.03), 0xc8c8cc, [0, 0.3, 0], [Math.PI / 2, 0, 0], [1.25, 1, 1]);
    for (const x of [-0.24, 0.24]) piece.add("matte", cylinder(0.09, 0.09, 0.07, 18), 0x222222, [x, 0.09, 0.22], [Math.PI / 2, 0, 0]);
    for (const x of [-0.24, 0.24]) piece.add("matte", cylinder(0.09, 0.09, 0.07, 18), 0x222222, [x, 0.09, -0.22], [Math.PI / 2, 0, 0]);
  }, [-1.15, 0, -1.55]);
  const hose = thing(room, (piece) => {
    const way = [[0, 0, 0], [0.45, 0.3, 0.05], [0.28, 0.75, 0.15], [0.62, 1.05, 0.25], [0.95, 0.98, 0.35]];
    const curve = new THREE.CatmullRomCurve3(way.map((p) => new THREE.Vector3(...p)));
    piece.add("matte", tube(way, 0.045, 10, 60), 0x44444c);
    for (let n = 1; n < 30; n += 1) {
      const at = curve.getPointAt(n / 30), along = curve.getTangentAt(n / 30);
      const rib = ring(0.048, 0.01, Math.PI * 2, 5, 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), along));
      piece.add("matte", rib, 0x6a6a74, [at.x, at.y, at.z]);
    }
    piece.add("brass", lathe([[0.045, 0], [0.06, 0.1], [0.1, 0.17], [0.19, 0.22], [0.2, 0.235]], 28), 0xe0bc60, [0.95, 0.98, 0.35], [0, 0, -Math.PI / 2 - 0.3]);
  }, [-1.05, 0.45, -1.55]);
  const notes = [0, 1, 2, 3, 4].map((n) => thing(room, (piece) => piece.add("brass", ring(0.11, 0.014, Math.PI * 2, 6, 28), [0xffe080, 0xff90b0, 0x90e0ff][n % 3], [0, 0, 0], [0, Math.PI / 2, 0]), [0, 1.4, -1.2]));
  room.move((m) => {
    const blow = m.on * Math.sin(Math.PI * m.phase);
    hose.rotation.z = blow * 0.22 * (m.beatIndex % 2 ? 1 : 0.4);
    hose.scale.setScalar(1 + m.on * m.snare * 0.08);
    vacuum.position.y = m.on * m.kick * 0.07;
    vacuum.scale.set(1 + m.on * blow * 0.08, 1 - m.on * blow * 0.08, 1 + m.on * blow * 0.08);
    notes.forEach((one, n) => {
      const age = ((m.beats + n * 0.8) % 4) / 4;
      one.position.set(0.1 + age * 1.5, 1.42 + age * 0.5 + Math.sin(age * 9 + n) * 0.08, -1.2);
      one.scale.setScalar(m.on * (0.4 + age * 1.6) * Math.min(1, (1 - age) * 3) + 0.001);
    });
  });
  thing(room, (piece) => {
    addWindow(piece, [0.9, 1.75, -3], 0.9, 1.1, 0x4a7a5a);
    piece.add("cloth", box(1.3, 0.34, 1.0, 0.1), 0x3d6f9e, [-1.05, 0.25, -2.45]);
    piece.add("cloth", box(1.26, 0.15, 0.96, 0.07), 0xf0e2c0, [-1.05, 0.48, -2.45]);
    piece.add("cloth", box(0.34, 0.14, 0.7, 0.07), 0xf4f0e8, [-1.5, 0.6, -2.45]);
    piece.add("wood", box(0.08, 0.95, 1.06, 0.03), WOOD.dark, [-1.76, 0.48, -2.45]);
    addShelf(piece, [-0.9, 1.75, -3], 1.2, WOOD.warm, 0.24);
    addBooks(piece, room.random, [-1.45, 1.77, -2.88], 1.1);
    addPicture(piece, room.random, [-0.85, 2.4, -3], 0.55, 0.4);
    piece.add("wood", ball(0.25, 24, 16), 0xc89050, [1.55, 0.25, -1.2]);
    piece.add("leaf", ring(0.251, 0.01), 0xc0453a, [1.55, 0.25, -1.2], [0.4, 0.3, 0]);
    addRug(piece, [0.1, 0, -1.1], 2.2, 1.1, 0xd0a030, 0x6a4a7a);
  });
  hangLamp(room, 0.3, -1.4, 0.35, 0xf8e070);
  return {wall: "sprigs", wallTint: 0xe8d468, floor: "wood", floorTint: 0xc89868, lamp: [0.2, 2.3, -1.0], light: 0xffe080, party: 0xffc020};
}

// ---------- the attic ----------
export function addRoofInside(piece) {
  // the rafters of the roof over an attic room
  for (const x of [-1.9, 0, 1.9]) piece.add("wood", box(0.11, 0.11, 2.95, 0.02), 0x6a4428, [x, 2.9, -1.52]);
  piece.add("wood", box(3.95, 0.12, 0.12, 0.02), 0x6a4428, [0, 2.86, -2.9]);
  for (const sx of [-1, 1]) piece.add("wood", tube([[sx * 1.93, 1.9, -2.93], [sx * 1.2, 2.84, -2.93]], 0.055, 8, 2), 0x6a4428);
}

export function buildWashing(room) {
  thing(room, (piece) => {
    addRoofInside(piece);
    addWindow(piece, [0, 1.6, -3], 0.7, 0.7, null, 0xc8a878);
    for (const z of [-2.3, -1.1]) piece.add("metal", tube([[-1.98, 2.15, z], [0, 2.02, z], [1.98, 2.15, z]], 0.008, 5, 30), 0xe8e0d0);
    piece.add("wood", box(0.8, 0.5, 0.5, 0.04), 0x8a6038, [-1.45, 0.25, -2.6]);
    piece.add("metal", lathe([[0.001, 0], [0.34, 0.01], [0.42, 0.3], [0.45, 0.32], [0.39, 0.3], [0.001, 0.04]], 24), 0x9ab0b8, [1.35, 0, -0.9]);
    for (let n = 0; n < 5; n += 1) piece.add("cloth", ball(0.16, 10, 8), [0xf0e2c0, 0x3d6f9e, 0xc0453a][n % 3], [1.35 + Math.cos(n * 1.3) * 0.16, 0.3, -0.9 + Math.sin(n * 1.3) * 0.14], [0, n, 0.3], [1.3, 0.55, 0.9]);
  });
  const washes = [[-1.45, -1.1, 0xf4f0e8, 0.62, 0.8], [-0.72, -1.1, 0xc0453a, 0.5, 0.62], [0.05, -1.1, 0x3d6f9e, 0.66, 0.95], [0.82, -1.1, 0xe7b84a, 0.46, 0.55],
    [-1.0, -2.3, 0x6ac0a0, 0.8, 0.9], [0.9, -2.3, 0xe090b0, 0.9, 0.75]].map(([x, z, tint, wide, high]) =>
    thing(room, (piece) => {
      piece.add("cloth", drape(wide, high, 3, 0.05, 0), tint);
      for (const sx of [-0.4, 0.4]) piece.add("wood", box(0.025, 0.08, 0.035, 0.006), WOOD.light, [sx * wide, 0.01, 0]);
    }, [x, 2.04 + Math.abs(x) * 0.065, z]));
  room.move((m) => washes.forEach((one, n) => {
    one.rotation.x = m.on * Math.sin(m.beats * Math.PI + n * 0.9) * (0.28 + m.snare * 0.2);
    one.rotation.z = m.on * Math.sin(m.beats * Math.PI / 2 + n) * 0.07;
    one.scale.y = 1 + m.on * m.band(n / 6) * 0.12;
  }));
  hangLamp(room, 1.2, -1.7, 0.25, 0xf0e0b0);
  return {wall: "plaster", wallTint: 0xc8b090, floor: "wood", floorTint: 0x9a7858, lamp: [0.2, 2.45, -1.6], light: 0xf0e0c0, party: 0xc0a0ff};
}

export function buildTrunks(room) {
  thing(room, (piece) => {
    addRoofInside(piece);
    for (const [x, y, z, w, h, turn, tint] of [[-1.25, 0.25, -2.45, 1.0, 0.5, 0.1, 0x8a5030], [-1.2, 0.68, -2.45, 0.75, 0.34, -0.15, 0x3d6f6e], [1.35, 0.2, -2.3, 0.8, 0.4, -0.3, 0x6a3a5a]]) {
      piece.add("cloth", box(w, h, 0.55, 0.05), tint, [x, y, z], [0, turn, 0]);
      for (const sx of [-0.32, 0.32]) piece.add("brass", box(0.06, h + 0.014, 0.565, 0.015), 0xc9a24e, [x + sx * w * Math.cos(turn), y, z - sx * w * Math.sin(turn)], [0, turn, 0]);
    }
    addPicture(piece, room.random, [1.1, 1.3, -3], 0.7, 0.55);
    piece.add("wood", lathe([[0.001, 0], [0.22, 0.01], [0.03, 0.06], [0.022, 1.3]], 12), WOOD.dark, [1.5, 0, -1.4]);
    piece.add("shade", lathe([[0.12, 1.52], [0.26, 1.2]], 24), 0xf0c070, [1.5, 0, -1.4]);
    addRug(piece, [0, 0, -1.3], 2.2, 1.2, 0x6a4a7a, 0xd8b878);
  });
  // a drum kit made of hat boxes, a pan and a lid
  const drums = [[-0.55, 0.0, -1.55, 0.3, 0.4, 0xc0453a], [0.05, 0.0, -1.75, 0.36, 0.55, 0x3d6f9e], [0.65, 0.0, -1.5, 0.26, 0.34, 0xe7b84a]].map(([x, y, z, r, h, tint]) =>
    thing(room, (piece) => {
      piece.add("cloth", cylinder(r, r, h, 28), tint, [0, h / 2 + 0.06, 0]);
      piece.add("cloth", cylinder(r * 1.04, r * 1.04, 0.07, 28), 0xf4ead0, [0, h + 0.07, 0]);
      for (const at of [0.1, h]) piece.add("brass", ring(r * 1.02, 0.014), 0xd6b25c, [0, at, 0], [Math.PI / 2, 0, 0]);
    }, [x, y, z]));
  const cymbals = [[-1.0, 1.0, -1.3], [0.5, 1.15, -2.0]].map(([x, y, z]) => {
    thing(room, (piece) => piece.add("metal", cylinder(0.012, 0.012, y, 8), 0x888888, [0, y / 2, 0]), [x, 0, z]);
    return thing(room, (piece) => piece.add("brass", lathe([[0.001, 0.05], [0.07, 0.035], [0.3, 0], [0.3, 0.008], [0.001, 0.062]], 30), 0xe0bc60), [x, y, z]);
  });
  const sticks = [0, 1].map((n) => thing(room, (piece) => {
    piece.add("wood", cylinder(0.014, 0.022, 0.62, 8), WOOD.light, [0, 0.31, 0]);
    piece.add("wood", ball(0.035, 10, 8), WOOD.light, [0, 0.63, 0]);
  }, [n ? 0.45 : -0.32, n ? 0.43 : 0.5, -1.4]));
  room.move((m) => {
    drums.forEach((drum, n) => { const hit = n === 1 ? m.kick : m.snare; drum.scale.set(1 + m.on * hit * 0.12, 1 - m.on * hit * 0.16, 1 + m.on * hit * 0.12); });
    cymbals.forEach((one, n) => { one.rotation.z = m.on * Math.sin(m.t * 26 + n) * m.hat * 0.35; one.rotation.x = m.on * m.hat * 0.2; });
    sticks.forEach((stick, n) => {
      const mine = m.beatIndex % 2 === n;
      // each stands with its end on the rim of an outer drum and strikes the one in the middle
      stick.rotation.z = (n ? 1 : -1) * (m.on ? (mine ? 0.95 - Math.sin(Math.PI * m.phase) * 0.8 : 0.3 + 0.2 * m.hat) : 0.12);
    });
  });
  return {wall: "plaster", wallTint: 0xb8a0b8, floor: "wood", floorTint: 0x9a7050, lamp: [0.3, 2.3, -1.2], light: 0xe8b0ff, party: 0xb050ff};
}

// ---------- the attic room with the piano ----------
export function buildPiano(room) {
  thing(room, (piece) => {
    addRoofInside(piece);
    piece.add("wood", box(1.85, 0.7, 0.42, 0.04), 0x4a2416, [-0.1, 1.15, -2.62]);
    piece.add("wood", box(1.95, 0.08, 0.5, 0.025), 0x5a2e1c, [-0.1, 1.54, -2.6]);
    piece.add("wood", box(1.95, 0.1, 0.72, 0.025), 0x5a2e1c, [-0.1, 0.72, -2.45]);
    for (const x of [-1.0, 0.8]) piece.add("wood", lathe([[0.035, 0], [0.06, 0.1], [0.045, 0.35], [0.07, 0.68]], 14), 0x4a2416, [x, 0, -2.17]);
    piece.add("wood", box(1.85, 0.68, 0.1, 0.02), 0x3a1c10, [-0.1, 0.34, -2.78]);
    for (const x of [-0.55, 0.35]) piece.add("brass", tube([[0, 0, 0], [0.02, 0.06, 0.12], [0.02, 0.15, 0.14]], 0.012), 0xd6b25c, [x, 1.2, -2.4]);
    for (const x of [-0.55, 0.35]) piece.add("glow", ball(0.03, 8, 6), 0xffc860, [x + 0.02, 1.4, -2.26], [0, 0, 0], [0.8, 1.5, 0.8]);
    addPot(piece, [0.55, 1.58, -2.6], 0.09);
    addLeaves(piece, room.random, 10, 0.2, 0.26, 0x4f8c3c, [0.55, 1.73, -2.6]);
    addShelf(piece, [1.4, 2.0, -3], 0.8, WOOD.warm, 0.22);
    addBooks(piece, room.random, [1.05, 2.02, -2.89], 0.7);
    addPicture(piece, room.random, [-1.4, 2.05, -3], 0.5, 0.4);
    addChair(piece, [1.4, 0, -1.3], -2.4, 0x8a5a30);
    addRug(piece, [0, 0, -1.2], 2.4, 1.15, 0x3a6a5a, 0xe0c878);
  });
  const keys = Array.from({length: 24}, (_, n) => thing(room, (piece) => {
    piece.add("ceramic", box(0.068, 0.04, 0.26, 0.008), 0xf6f0dc);
    if (![2, 6].includes(n % 7)) piece.add("enamel", box(0.04, 0.045, 0.15, 0.006), 0x141014, [0.037, 0.036, -0.055]);
  }, [-0.95 + n * 0.0735, 0.8, -2.22]));
  room.move((m) => keys.forEach((key, n) => {
    const played = (n * 5 + m.beatIndex * 7) % 24 < 3 || (n * 3 + m.beatIndex * 11) % 24 < 2;
    const down = m.on * (played ? Math.sin(Math.PI * Math.min(1, m.phase * 1.4)) : 0);
    key.position.y = 0.8 - down * 0.032;
    key.rotation.x = down * 0.12;
  }));
  const metronome = thing(room, (piece) => {
    piece.add("wood", lathe([[0.001, 0], [0.11, 0.005], [0.025, 0.28], [0.001, 0.29]], 4), 0x6a3a22, [0, 0, 0], [0, Math.PI / 4, 0]);
  }, [-0.7, 1.58, -2.6]);
  const arm = thing(room, (piece) => {
    piece.add("metal", box(0.01, 0.28, 0.006, 0.002), 0xe0e0e0, [0, 0.14, 0]);
    piece.add("brass", box(0.04, 0.035, 0.014, 0.006), 0xd6b25c, [0, 0.2, 0]);
  }, [-0.7, 1.64, -2.52]);
  room.move((m) => { arm.rotation.z = m.on * Math.cos(m.beats * Math.PI) * 0.55; metronome.position.y = 1.58; });
  hangLamp(room, 0.3, -1.5, 0.3, 0x98d8b0);
  return {wall: "stripes", wallTint: 0x7aa890, floor: "wood", floorTint: 0xa87858, lamp: [0, 2.35, -1.3], light: 0xd0f0c0, party: 0x50ffb0};
}

export function buildPigeons(room) {
  thing(room, (piece) => {
    addRoofInside(piece);
    // the loft: a wall of nesting boxes and two perches
    for (let row = 0; row < 3; row += 1) piece.add("wood", box(2.5, 0.05, 0.42, 0.01), 0xa87a48, [-0.6, 0.35 + row * 0.55, -2.78]);
    for (let col = 0; col < 6; col += 1) piece.add("wood", box(0.04, 1.6, 0.4, 0.008), 0x8a6038, [-1.83 + col * 0.49, 0.8, -2.79]);
    for (let n = 0; n < 180; n += 1) piece.add("matte", cylinder(0.005, 0.005, 0.09 + room.random() * 0.1, 3), 0xd8b860, [-1.7 + room.random() * 3.5, 0.008 + room.random() * 0.03, -2.4 + room.random() * 1.9], [Math.PI / 2, 0, room.random() * 6.3]);
    piece.add("wood", cylinder(0.03, 0.03, 1.5, 10), 0x8a6038, [1.15, 1.45, -1.9], [0, 0, Math.PI / 2]);
    for (const x of [0.45, 1.85]) piece.add("wood", cylinder(0.025, 0.025, 1.45, 8), 0x8a6038, [x, 0.72, -1.9]);
    piece.add("matte", lathe([[0.001, 0], [0.22, 0.01], [0.25, 0.14], [0.21, 0.12], [0.001, 0.03]], 18), 0xb4603c, [0.3, 0, -0.95]);
    piece.add("cloth", box(0.6, 0.45, 0.45, 0.15), 0xc8a870, [1.45, 0.22, -2.55]);
    addWindow(piece, [1.1, 2.2, -3], 0.55, 0.55, null, 0xc8a878);
  });
  const places = [[1.15 - 0.4, 1.48, -1.9, 0.3], [1.15 + 0.25, 1.48, -1.9, -0.5], [-1.1, 0.375, -2.6, 0.2], [-0.1, 0.925, -2.6, -0.3], [-0.6, 0, -0.9, 0.9], [0.75, 0, -1.15, -0.8]];
  const birds = places.map(([x, y, z, turn], n) => {
    const one = buildPigeon(room.materials, room.index, room.random, [0x8d97a8, 0xe8e4dc, 0x9a7a6a][n % 3]);
    one.group.scale.setScalar(n > 3 ? 2.1 : 1.6);
    room.piece(one.group);
    one.group.position.set(x, y, z);
    one.group.rotation.y = turn;
    one.group.userData.guest = "pigeons";
    return {...one, y, n};
  });
  room.move((m) => birds.forEach(({group, head, wings, y, n}) => {
    const mine = (m.beatIndex + n) % 4 === 0;
    const flap = m.on * (mine ? Math.sin(Math.PI * m.phase) : 0);
    // head forward and back on each beat, and by turns a flap and a hop
    head.position.z = 0.105 + m.on * (m.phase < 0.5 ? m.phase : 1 - m.phase) * 0.07;
    head.position.y = 0.245 - m.on * m.kick * 0.03;
    group.position.y = y + flap * 0.14;
    wings.forEach((wing, k) => { wing.rotation.z = (k ? 1 : -1) * flap * (0.8 + Math.sin(m.phase * 25) * 0.6); });
  }));
  hangLamp(room, 0.1, -1.3, 0.25, 0xa8c8f0);
  return {wall: "plaster", wallTint: 0x8ca0c0, floor: "wood", floorTint: 0x8a6848, lamp: [0.2, 2.4, -1.1], light: 0xa8c8ff, party: 0x4880ff};
}
