// The kitchen of `houseparty`: the dresser full of cups that hop and clap their handles on the hats, the broom that
// knocks on the ceiling on the beat, a pot whose lid rattles, a tap that drops.
import {ball, box, buildPiece, cylinder, drape, lathe, ring, tableCloth, tube} from "./houseparty-shapes.js";
import {WOOD, addBottle, addChair, addJar, addPicture, addPlate, addRug, addShelf, addTable, addWindow, buildCup, buildHangingLamp} from "./houseparty-furniture.js";

const CUPS = [[0xf6f1e6, 0x2f5f9e], [0x3d6f9e, 0xf2ead8], [0xf6f1e6, 0xb03a2e], [0xe7b84a, 0x7a3b22], [0x7fae8c, 0xf2ead8]];

export function buildKitchen(room) {
  const {materials, random, index} = room;
  // ---------- the dresser ----------
  const dresser = buildPiece(materials), X = -0.92, green = 0x8fb09a, cream = 0xe9ddc0;
  dresser.add("wood", box(1.72, 0.78, 0.56), green, [X, 0.47, -2.7]);
  dresser.add("wood", box(1.82, 0.06, 0.62, 0.022), WOOD.warm, [X, 0.89, -2.68]);
  for (const sx of [-1, 1]) {
    dresser.add("wood", box(0.1, 0.09, 0.1), green, [X + sx * 0.77, 0.045, -2.5]);
    dresser.add("wood", box(0.74, 0.46, 0.025, 0.012), cream, [X + sx * 0.41, 0.4, -2.41]);
    dresser.add("wood", box(0.56, 0.3, 0.014, 0.006), green, [X + sx * 0.41, 0.4, -2.394]);
    dresser.add("wood", box(0.76, 0.13, 0.025, 0.01), cream, [X + sx * 0.41, 0.75, -2.41]);
    for (const [kx, ky] of [[sx * 0.13, 0.42], [sx * 0.41, 0.75]]) dresser.add("brass", ball(0.024, 12, 8), 0xd6b25c, [X + kx, ky, -2.375]);
    dresser.add("wood", box(0.07, 1.6, 0.34, 0.02), green, [X + sx * 0.82, 1.72, -2.83]);
  }
  dresser.add("wood", box(1.62, 1.6, 0.025), 0x6f9180, [X, 1.72, -2.98]);
  for (const y of [1.28, 1.7, 2.12]) {
    dresser.add("wood", box(1.6, 0.035, 0.33, 0.01), cream, [X, y, -2.825]);
    dresser.add("wood", box(1.6, 0.022, 0.018, 0.007), green, [X, y + 0.05, -2.665]);
  }
  dresser.add("wood", box(1.84, 0.09, 0.42, 0.03), cream, [X, 2.56, -2.8]);
  dresser.add("wood", box(1.94, 0.045, 0.47, 0.018), green, [X, 2.63, -2.78]);
  for (let n = 0; n < 17; n += 1) dresser.add("cloth", drape(0.095, 0.09, 1, 0.008, 0), n % 2 ? 0xf2ead8 : 0xc0453a, [X - 0.76 + n * 0.095, 2.515, -2.6]);
  for (let n = 0; n < 5; n += 1) addPlate(dresser, [X - 0.6 + n * 0.3, 2.3, -2.93], 0xf4efe2, 0.13, [1.45, 0, 0]);
  for (let n = 0; n < 4; n += 1) addJar(dresser, random, [X - 0.55 + n * 0.34, 0.92, -2.78], [0xb4432e, 0xd9a83a, 0x6d8a3c, 0x7a2f4a][n], 0.07);
  // saucers under the cups' places
  const places = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const at = [X - 0.6 + col * 0.3, 1.2975 + row * 0.42, -2.79];
      places.push(at);
      addPlate(dresser, [at[0], at[1], at[2]], 0xf4efe2, 0.098);
    }
  }
  room.piece(dresser.build(index));
  const cups = places.map((at, n) => {
    const [tint, band] = CUPS[(n + Math.floor(n / 5) * 2) % CUPS.length];
    const cup = buildCup(materials, index, tint, band);
    cup.scale.setScalar(1.22);
    cup.position.set(at[0], at[1] + 0.022, at[2]);
    cup.userData.turn = n % 2 ? Math.PI : 0;
    room.piece(cup);
    return cup;
  });
  room.move((m) => {
    // on every hat one half of the cups hops and turns its handle to its neighbour's: they clap
    cups.forEach((cup, n) => {
      const col = n % 5, row = Math.floor(n / 5);
      const mine = (col + row + m.beatIndex) % 2 === 0;
      const hop = m.on * Math.sin(Math.PI * Math.min(1, m.phase * 1.6)) * (mine ? 0.13 : 0.035) * (0.5 + m.loud);
      const clap = m.on * m.hat;
      cup.position.y = cup.userData.home.y + Math.max(0, hop);
      cup.rotation.y = cup.userData.turn + Math.sin(m.t * 2.1 + n) * 0.35 * m.on;
      cup.rotation.z = (n % 2 ? 1 : -1) * (clap * 0.22 + (mine ? hop * 0.9 : 0));
      cup.scale.y = 1.22 * (1 - m.on * m.kick * 0.12);
    });
  });

  // ---------- the stove with its pipe ----------
  const stove = buildPiece(materials), SX = 1.38;
  stove.add("enamel", box(0.86, 0.66, 0.62, 0.04), 0xe8e2d0, [SX, 0.51, -2.66]);
  stove.add("metal", box(0.94, 0.045, 0.68, 0.015), 0x4a4a50, [SX, 0.865, -2.66]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) stove.add("metal", lathe([[0.02, 0], [0.04, 0.02], [0.022, 0.08], [0.05, 0.19]], 10), 0x333338, [SX + sx * 0.34, 0, -2.66 + sz * 0.23]);
  stove.add("enamel", box(0.44, 0.36, 0.03, 0.02), 0x3a6a8a, [SX - 0.13, 0.5, -2.34]);
  stove.add("enamel", box(0.22, 0.36, 0.03, 0.02), 0x3a6a8a, [SX + 0.27, 0.5, -2.34]);
  stove.add("brass", cylinder(0.012, 0.012, 0.84, 8), 0xd6b25c, [SX, 0.76, -2.3], [0, 0, Math.PI / 2]);
  stove.add("glow", box(0.14, 0.025, 0.004, 0.002), 0xff8a30, [SX + 0.27, 0.57, -2.322]);
  stove.add("metal", cylinder(0.075, 0.075, 1.5, 14), 0x55555c, [SX + 0.27, 1.62, -2.84]);
  stove.add("metal", ring(0.085, 0.016), 0x333338, [SX + 0.27, 1.5, -2.84], [Math.PI / 2, 0, 0]);
  stove.add("metal", ball(0.075, 12, 8), 0x55555c, [SX + 0.27, 2.37, -2.84]);
  stove.add("metal", cylinder(0.075, 0.075, 0.65, 14), 0x55555c, [SX + 0.27, 2.7, -2.84]);
  stove.add("enamel", lathe([[0.001, 0], [0.15, 0.01], [0.165, 0.04], [0.165, 0.22], [0.175, 0.23], [0.155, 0.225], [0.001, 0.21]], 28), 0xc0453a, [SX - 0.18, 0.887, -2.62]);
  for (const sx of [-1, 1]) stove.add("enamel", ring(0.045, 0.012, Math.PI), 0x2a2a30, [SX - 0.18 + sx * 0.165, 1.06, -2.62], [Math.PI / 2, 0, -sx * Math.PI / 2]);
  room.piece(stove.build(index));
  const lid = buildPiece(materials);
  lid.add("enamel", lathe([[0.001, 0.055], [0.08, 0.045], [0.17, 0.008], [0.172, 0]], 28), 0xc0453a);
  lid.add("metal", ball(0.028, 10, 8), 0x2a2a30, [0, 0.07, 0]);
  const lidGroup = lid.build(index);
  lidGroup.position.set(SX - 0.18, 1.12, -2.62);
  room.piece(lidGroup);
  const kettle = buildPiece(materials);
  kettle.add("enamel", lathe([[0.001, 0], [0.11, 0.008], [0.14, 0.08], [0.11, 0.17], [0.05, 0.195], [0.001, 0.2]], 28), 0x3a6a8a);
  kettle.add("enamel", tube([[0.11, 0.07, 0], [0.18, 0.11, 0], [0.21, 0.2, 0]], 0.022), 0x3a6a8a);
  kettle.add("wood", tube([[-0.08, 0.17, 0], [-0.06, 0.29, 0], [0.06, 0.29, 0], [0.08, 0.17, 0]], 0.012), WOOD.dark);
  const kettleGroup = kettle.build(index);
  kettleGroup.position.set(SX + 0.2, 0.887, -2.5);
  room.piece(kettleGroup);
  room.move((m) => {
    lidGroup.position.y = 1.12 + m.on * m.kick * 0.09;
    lidGroup.rotation.z = m.on * Math.sin(m.t * 37) * 0.28 * m.kick;
    kettleGroup.rotation.z = -m.on * m.snare * 0.16;
    kettleGroup.position.y = 0.887 + m.on * m.snare * 0.04;
  });

  // ---------- the window, the sink and the tap ----------
  const wall = buildPiece(materials);
  addWindow(wall, [0.43, 1.86, -3], 0.76, 0.92, null);
  wall.add("brass", cylinder(0.014, 0.014, 1.26, 10), 0xc9a24e, [0.43, 2.45, -2.86], [0, 0, Math.PI / 2]);
  // the two curtains, hung apart so they can breathe in the draught
  const curtains = [-1, 1].map((side) => {
    const one = buildPiece(materials);
    one.add("cloth", drape(0.33, 1.3, 4, 0.04, 0.45), 0xd8a64a);
    one.add("cloth", ring(0.057, 0.018), 0xd8b45a, [0, -0.81, 0], [Math.PI / 2, 0, 0]);
    const group = one.build(index);
    group.position.set(0.43 + side * 0.4, 2.44, -2.86);
    return room.piece(group);
  });
  room.move((m) => curtains.forEach((one, n) => {
    one.rotation.x = -Math.max(0, Math.sin(m.clock * 1.6 + n)) * 0.07;
    one.scale.z = 1 + Math.sin(m.clock * 1.6 + n) * 0.35;
  }));
  wall.add("enamel", lathe([[0.001, 0], [0.24, 0.006], [0.31, 0.13], [0.335, 0.14], [0.3, 0.135], [0.23, 0.03], [0.001, 0.025]], 28), 0xf4f1e8, [0.45, 0.78, -2.72], [0, 0, 0], [1.1, 1, 0.8]);
  for (const sx of [-1, 1]) wall.add("metal", tube([[0, 0, 0], [0, 0, 0.2], [0, -0.12, 0.02]], 0.014), 0x55555c, [0.45 + sx * 0.24, 0.78, -2.98]);
  wall.add("brass", tube([[0, 0, 0], [0, 0.1, 0.1], [0, 0.09, 0.22], [0, 0.03, 0.23]], 0.02), 0xc9a24e, [0.45, 1.05, -2.98]);
  wall.add("brass", ring(0.035, 0.009), 0xc9a24e, [0.45, 1.19, -2.9]);
  wall.add("wood", box(0.42, 0.74, 0.46), green, [0.45, 0.37, -2.73]);
  wall.add("cloth", drape(0.44, 0.72, 5, 0.03, 0), 0xc0453a, [0.45, 0.76, -2.46]);
  addShelf(wall, [1.4, 2.2, -3], 0.95, WOOD.warm, 0.2);
  for (let n = 0; n < 4; n += 1) addJar(wall, random, [1.1 + n * 0.21, 2.22, -2.9], [0xe6c98a, 0x8a5a2e, 0xc0453a, 0xf0e4c4][n], 0.07);
  // tiles behind stove and sink, edged by a wooden rail
  wall.add("tiles", box(4, 1.28, 0.012, 0), 0xdfeaf2, [0, 0.64, -2.992]);
  wall.add("wood", box(4, 0.05, 0.05, 0.015), WOOD.warm, [0, 1.3, -2.97]);
  addPicture(wall, random, [1.55, 1.72, -3], 0.4, 0.3);
  // on the left wall: a rail with a towel, on the right wall: ladles
  wall.add("wood", box(0.04, 0.08, 1.1), WOOD.dark, [-1.97, 1.72, -1.5]);
  wall.add("cloth", drape(0.4, 0.66, 3, 0.035, 0), 0xe6d8b8, [-1.92, 1.7, -1.75], [0, Math.PI / 2, 0]);
  wall.add("cloth", drape(0.34, 0.54, 3, 0.03, 0), 0x567a9a, [-1.91, 1.7, -1.22], [0, Math.PI / 2, 0]);
  wall.add("brass", cylinder(0.014, 0.014, 1.3, 8), 0xc9a24e, [1.9, 2.05, -1.55], [Math.PI / 2, 0, 0]);
  addShelf(wall, [-1.66, 2.2, -2.99], 0.4, WOOD.warm, 0.2);
  addBottle(wall, random, [-1.73, 2.22, -2.88]);
  addBottle(wall, random, [-1.56, 2.22, -2.9]);
  addRug(wall, [-0.1, 0, -1.0], 1.9, 1.0, 0x9c4a3a, 0xd9b878);
  room.piece(wall.build(index));
  const drop = buildPiece(materials);
  drop.add("ceramic", ball(0.016, 10, 8), 0xbfe4ff, [0, 0, 0], [0, 0, 0], [1, 1.5, 1]);
  const dropGroup = drop.build(index);
  room.piece(dropGroup);
  room.move((m) => {
    // in a whisper it is the one loud thing: it swells, hangs and falls slowly
    const fall = m.whisper !== null ? (m.whisper * 0.55) % 1 : m.phase;
    dropGroup.position.set(0.45, 1.06 - fall * fall * 0.23, -2.75);
    dropGroup.scale.setScalar(m.whisper !== null ? 0.6 + Math.min(1, fall * 2) * 1.2 : 1);
  });
  const pans = [0, 1, 2].map((n) => {
    const pan = buildPiece(materials);
    pan.add("metal", cylinder(0.008, 0.008, 0.26, 6), 0x444448, [0, -0.13, 0]);
    if (n === 1) {
      pan.add("metal", lathe([[0.001, 0], [0.06, 0.012], [0.075, 0.06]], 18), 0xb8b8bc, [0, -0.31, 0]);
    } else {
      const r = 0.15 - n * 0.025;
      pan.add("metal", lathe([[0.001, 0], [r * 0.9, 0], [r, 0.05], [r * 0.94, 0.052], [r * 0.84, 0.012], [0.001, 0.012]], 24), n ? 0xc4764a : 0x555560, [0, -0.26 - r, 0], [0, 0, Math.PI / 2]);
    }
    const group = pan.build(index);
    group.position.set(1.9, 2.04, -2 + n * 0.45);
    room.piece(group);
    return group;
  });
  room.move((m) => pans.forEach((pan, n) => { pan.rotation.x = m.on * Math.sin(m.beats * Math.PI + n * 1.3) * (0.14 + m.snare * 0.3); }));

  // ---------- the table ----------
  const table = buildPiece(materials), TX = 0.75, TZ = -1.05;
  addTable(table, [TX, 0, TZ], 0.78, 0.66);
  table.add("cloth", tableCloth(0.6, 0.36), 0xf0e2c0, [TX, 0.795, TZ], [0, 0, 0], [1, 1, 0.9]);
  table.add("cloth", ring(0.56, 0.009), 0xb0402e, [TX, 0.799, TZ], [Math.PI / 2, 0, 0], [1, 0.9, 1]);
  addPlate(table, [TX - 0.22, 0.8, TZ + 0.1], 0xf4efe2, 0.14);
  table.add("matte", ball(0.11, 20, 12), 0xb67a3a, [TX + 0.13, 0.86, TZ - 0.1], [0, 0.5, 0], [1.5, 0.75, 1]);
  for (let n = 0; n < 4; n += 1) table.add("matte", box(0.012, 0.012, 0.14, 0.004), 0xe8c88a, [TX + 0.05 + n * 0.05, 0.94 - Math.abs(n - 1.5) * 0.008, TZ - 0.1], [0, 0.9, 0]);
  addBottle(table, random, [TX + 0.3, 0.8, TZ + 0.12], 0x6fae5a);
  addJar(table, random, [TX - 0.02, 0.8, TZ + 0.2], 0x8a1f3a, 0.055);
  addChair(table, [TX - 0.82, 0, TZ + 0.05], Math.PI / 2 - 0.3);
  addChair(table, [TX + 0.84, 0, TZ - 0.1], -Math.PI / 2 + 0.4);
  room.piece(table.build(index));
  const tableCup = buildCup(materials, index, 0xf6f1e6, 0xb03a2e);
  tableCup.position.set(TX - 0.22, 0.82, TZ + 0.1);
  room.piece(tableCup);
  room.move((m) => {
    tableCup.position.y = 0.82 + m.on * Math.max(0, Math.sin(Math.PI * Math.min(1, m.phase * 1.8))) * 0.09;
    tableCup.rotation.y = m.beats * Math.PI * 0.5 * m.on;
    tableCup.rotation.z = 0;
    // it holds its saucer still and does not dare to clink
    if (m.whisper !== null) tableCup.position.y = 0.822 + Math.sin(m.whisper * 23) * 0.0025;
    // the last word of the night: it taps twice
    if (m.tap > 0) { tableCup.position.y = 0.82 + m.tap * 0.07; tableCup.rotation.z = m.tap * 0.12; }
  });

  // ---------- the broom ----------
  const broom = buildPiece(materials);
  broom.add("wood", cylinder(0.022, 0.024, 1.66, 12), WOOD.light, [0, 1.11, 0]);
  broom.add("wood", ball(0.03, 10, 8), WOOD.light, [0, 1.95, 0]);
  broom.add("wood", box(0.36, 0.09, 0.11, 0.03), WOOD.red, [0, 0.29, 0]);
  for (let n = 0; n < 110; n += 1) {
    const x = ((n % 22) - 10.5) * 0.0165, z = (Math.floor(n / 22) - 2) * 0.022;
    broom.add("matte", cylinder(0.006, 0.0035, 0.27, 4), n % 3 ? 0xd2a94e : 0xb08636, [x * 1.22, 0.125 + (random() - 0.5) * 0.015, z * 1.4], [z * 0.9 + (random() - 0.5) * 0.12, 0, x * 0.85]);
  }
  broom.add("metal", box(0.37, 0.016, 0.116, 0.004), 0xb04a3a, [0, 0.245, 0]);
  const broomGroup = broom.build(index);
  broomGroup.position.set(-0.05, 0, -1.55);
  room.piece(broomGroup);
  // the place on the ceiling it has knocked bare, and the dust that falls from it
  const mark = buildPiece(materials);
  for (let n = 0; n < 9; n += 1) mark.add("brick", cylinder(0.05 + random() * 0.06, 0.02, 0.012, 7), 0xa89888, [(random() - 0.5) * 0.24, 2.996, (random() - 0.5) * 0.18]);
  const markGroup = mark.build(index);
  markGroup.position.set(-0.05, 0, -1.55);
  room.piece(markGroup);
  const dust = buildPiece(materials);
  for (let n = 0; n < 16; n += 1) dust.add("matte", ball(0.008 + random() * 0.014, 6, 4), 0xd9cdb8, [(random() - 0.5) * 0.5, -random() * 0.25, (random() - 0.5) * 0.3]);
  const dustGroup = dust.build(index);
  room.piece(dustGroup);
  room.move((m) => {
    // it crouches on its bristles before the beat and is at the ceiling on it
    const up = m.on * (m.phase < 0.3 ? 1 - (m.phase / 0.3) ** 2 : m.phase > 0.66 ? ((m.phase - 0.66) / 0.34) ** 2 : 0);
    broomGroup.position.y = up * 1.0;
    broomGroup.rotation.z = 0.09 * (1 - up) * m.on + 0.05 * Math.sin(m.beats * Math.PI) * m.on;
    broomGroup.rotation.x = m.on ? 0 : -0.1;
    broomGroup.scale.set(1 + (1 - up) * m.kick * 0.1, 1 - m.on * Math.max(0, m.phase - 0.5) * (1 - up) * 0.12, 1);
    broomGroup.position.x = -0.05;
    if (m.whisper !== null) {
      // it looks round: it leans out slowly, waits, and leans back
      // (its own view begins 2.4 s into the second whisper)
      const look = Math.sin(Math.min(1, Math.max(0, m.whisper - 2.4) / 3.3) * Math.PI);
      broomGroup.position.y = 0.02;
      broomGroup.position.x = -0.05 - look * 0.3;
      broomGroup.rotation.z = look * 0.42 + Math.sin(m.whisper * 2.2) * 0.04;
    }
    const fall = m.phase;
    dustGroup.position.set(-0.05, 2.97 - fall * fall * 1.1, -1.55);
    dustGroup.scale.setScalar(m.on * (fall < 0.55 ? 0.5 + fall * 1.4 : Math.max(0.001, (0.8 - fall) * 5)));
  });

  const lamp = buildHangingLamp(materials, index, 0.42, 0xf2cf8a);
  lamp.position.set(0.55, 3, -1.45);
  room.piece(lamp);
  room.move((m) => { lamp.rotation.z = m.on * Math.sin(m.beats * Math.PI) * 0.1; lamp.rotation.x = m.on * m.kick * 0.05; });

  return {wall: "sprigs", wallTint: 0xf0c878, floor: "checks", floorTint: 0xe8c9a0, lamp: [0.45, 2.3, -1.3], light: 0xffb060, party: 0xff9a3c};
}
