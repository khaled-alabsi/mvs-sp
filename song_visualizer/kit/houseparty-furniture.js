// The things that stand in many rooms of the effect `houseparty`: each function adds its parts to a piece, or builds the
// small piece that moves by itself. All sizes are metres; a thing stands on y = 0 of where it is put.
import * as THREE from "three";
import {ball, box, buildPiece, cylinder, drape, lathe, leafShape, plane, ring, tube} from "./houseparty-shapes.js";

export const WOOD = {dark: 0x6b4128, warm: 0xa86d3e, light: 0xd2a26a, red: 0x8a3b28};

export function addChair(piece, at, turn = 0, tint = WOOD.warm) {
  const [x, y, z] = at, c = Math.cos(turn), s = Math.sin(turn);
  const put = (name, shape, colour, [px, py, pz], own = [0, 0, 0]) =>
    piece.add(name, shape.rotateX(own[0]).rotateZ(own[2]).rotateY(own[1]), colour, [x + px * c + pz * s, y + py, z - px * s + pz * c], [0, turn, 0]);
  put("wood", box(0.46, 0.05, 0.44, 0.022), tint, [0, 0.47, 0]);
  for (const [lx, lz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) put("wood", cylinder(0.022, 0.017, 0.46, 10), tint, [lx, 0.23, lz], [lz * 0.25, 0, -lx * 0.25]);
  for (const lx of [-0.19, 0.19]) put("wood", cylinder(0.02, 0.022, 0.52, 10), tint, [lx, 0.74, -0.21], [-0.09, 0, 0]);
  put("wood", box(0.46, 0.09, 0.03, 0.014), tint, [0, 0.96, -0.235], [-0.09, 0, 0]);
  for (const lx of [-0.09, 0, 0.09]) put("wood", box(0.035, 0.42, 0.016, 0.007), tint, [lx, 0.71, -0.215], [-0.09, 0, 0]);
  put("cloth", box(0.4, 0.04, 0.38, 0.02), 0xa8443a, [0, 0.51, 0.01]);
}

export function addTable(piece, at, width, depth, high = 0.76, tint = WOOD.warm) {
  const [x, y, z] = at;
  piece.add("wood", box(width, 0.055, depth, 0.02), tint, [x, y + high, z]);
  piece.add("wood", box(width - 0.14, 0.11, depth - 0.14, 0.01), tint, [x, y + high - 0.08, z]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    piece.add("wood", lathe([[0.024, 0], [0.032, 0.06], [0.026, 0.12], [0.048, 0.45], [0.036, 0.6], [0.045, 0.72], [0.045, high - 0.04]], 12), tint,
      [x + sx * (width / 2 - 0.1), y, z + sz * (depth / 2 - 0.1)]);
  }
}

// a shelf board on two curved brackets
export function addShelf(piece, at, width, tint = WOOD.warm, depth = 0.24) {
  const [x, y, z] = at;
  piece.add("wood", box(width, 0.04, depth, 0.012), tint, [x, y, z + depth / 2]);
  for (const sx of [-1, 1]) piece.add("wood", tube([[0, -0.2, 0.01], [0, -0.14, 0.09], [0, -0.03, depth * 0.8]], 0.016), tint, [x + sx * (width / 2 - 0.12), y, z]);
}

const BOOKS = [0x8c2f2a, 0x2f5a6b, 0xb8862f, 0x4a5a3a, 0x6a3a62, 0xc9b59a, 0x2d3150, 0xa55a3a];

export function addBooks(piece, random, at, length) {
  const [x, y, z] = at;
  let run = 0;
  while (run < length - 0.05) {
    const wide = 0.028 + random() * 0.045, high = 0.19 + random() * 0.1, lean = random() < 0.1 ? 0.2 : 0;
    piece.add("cloth", box(wide, high, 0.17, 0.008), BOOKS[Math.floor(random() * BOOKS.length)], [x + run + wide / 2 + lean * high * 0.5, y + high / 2, z], [0, 0, -lean]);
    piece.add("brass", box(wide * 1.03, 0.012, 0.172, 0.002), 0xd6b25c, [x + run + wide / 2 + lean * high * 0.2, y + high * 0.76, z], [0, 0, -lean]);
    run += wide + 0.004 + lean * high;
  }
}

export function addBottle(piece, random, at, tint = null) {
  const [x, y, z] = at, high = 0.2 + random() * 0.12, r = 0.035 + random() * 0.025;
  piece.add("glass", lathe([[0.001, 0], [r, 0.004], [r, high * 0.62], [r * 0.34, high * 0.78], [r * 0.3, high], [0.001, high]], 14),
    tint ?? [0x6fae5a, 0xc98a3a, 0x7fb8c9, 0xd9d9c8][Math.floor(random() * 4)], [x, y, z]);
  piece.add("wood", cylinder(r * 0.34, r * 0.3, 0.03, 10), WOOD.light, [x, y + high + 0.012, z]);
}

export function addJar(piece, random, at, fill, r = 0.085) {
  const [x, y, z] = at, high = r * (2.2 + random() * 0.6);
  piece.add("ceramic", lathe([[0.001, 0.008], [r * 0.9, 0.012], [r * 0.92, high * 0.78], [r * 0.6, high * 0.84], [0.001, high * 0.84]], 16), fill, [x, y, z]);
  piece.add("glass", lathe([[0.001, 0], [r, 0.008], [r, high * 0.86], [r * 0.72, high * 0.94], [r * 0.72, high]], 16), 0xdfeee8, [x, y, z]);
  piece.add("cloth", tableClothSmall(r * 0.8), [0xc0453a, 0xe6d8b8, 0x567a50][Math.floor(random() * 3)], [x, y + high + 0.012, z]);
  piece.add("brass", ring(r * 0.76, 0.006), 0xd9c89a, [x, y + high - 0.012, z], [Math.PI / 2, 0, 0]);
}
const tableClothSmall = (r) => lathe([[0.001, 0.008], [r * 0.9, 0.004], [r * 1.15, -0.02], [r * 1.25, -0.045]], 14);

export function addPlate(piece, at, tint = 0xf4efe2, r = 0.13, turn = [0, 0, 0]) {
  piece.add("ceramic", lathe([[0.001, 0.008], [r * 0.6, 0.008], [r, 0.03], [r * 0.98, 0.036], [r * 0.6, 0.018], [0.001, 0.018]], 28), tint, at, turn);
  piece.add("ceramic", ring(r * 0.82, 0.004), 0x35618f, [at[0], at[1] + 0.028 * Math.cos(turn[0]), at[2] + 0.028 * Math.sin(turn[0])], [turn[0] + Math.PI / 2, 0, 0]);
}

// a painted landscape in a moulded frame, on a back wall
export function addPicture(piece, random, at, width, high) {
  const [x, y, z] = at;
  for (const [w, h, dx, dy] of [[width + 0.09, 0.055, 0, high / 2], [width + 0.09, 0.055, 0, -high / 2], [0.055, high, width / 2, 0], [0.055, high, -width / 2, 0]]) {
    piece.add("brass", box(w, h, 0.05, 0.022), 0xc9a24e, [x + dx, y + dy, z + 0.03]);
  }
  piece.add("matte", plane(width, high), [0x8fb0c4, 0xc9a98a, 0x9a8fb8][Math.floor(random() * 3)], [x, y, z + 0.012]);
  for (let n = 0; n < 3; n += 1) {
    const w = width * (0.35 + random() * 0.25), h = high * (0.18 + random() * 0.22);
    const hill = new THREE.CircleGeometry(1, 20, 0, Math.PI);
    piece.add("matte", hill, [0x46603a, 0x6a7a48, 0x8a6a40][n], [x - width / 2 + w / 2 + random() * (width - w), y - high / 2 + 0.005, z + 0.015 + n * 0.002], [0, 0, 0], [w / 2, h * 1.6, 1]);
  }
  piece.add("glow", new THREE.CircleGeometry(high * 0.07, 16), 0xf2d9a0, [x + width * 0.22, y + high * 0.22, z + 0.02]);
}

export function addRug(piece, at, width, depth, tint, second) {
  const [x, y, z] = at;
  piece.add("cloth", box(width, 0.018, depth, 0.008), tint, [x, y + 0.01, z]);
  for (const [share, colour, lift] of [[0.82, second, 0.021], [0.66, tint, 0.023], [0.3, second, 0.025]]) piece.add("cloth", box(width * share, 0.004, depth * share, 0.002), colour, [x, y + lift, z]);
  for (let n = 0; n < width / 0.07; n += 1) for (const side of [-1, 1]) {
    piece.add("cloth", box(0.012, 0.008, 0.09, 0.003), 0xe6d8b8, [x - width / 2 + 0.04 + n * 0.07, y + 0.006, z + side * (depth / 2 + 0.035)], [0, ((n * 7) % 5 - 2) * 0.08, 0]);
  }
}

// a window on a back wall: a dim night pane, a wooden frame with three uneven lights, a sill and two curtains
export function addWindow(piece, at, width, high, curtain, frame = 0xe8e0cc) {
  const [x, y, z] = at;
  piece.add("glow", plane(width, high), 0x22335c, [x, y, z + 0.012]);
  piece.add("glow", plane(width, high * 0.36), 0x3a4a7a, [x, y - high * 0.32, z + 0.014]);
  for (let n = 0; n < 7; n += 1) piece.add("glow", plane(0.02, 0.028), 0xffc870, [x - width * 0.42 + n * width * 0.14, y - high * (0.22 + ((n * 5) % 4) * 0.06), z + 0.017]);
  for (const [w, h, dx, dy] of [[width + 0.14, 0.08, 0, high / 2], [width + 0.14, 0.08, 0, -high / 2], [0.07, high, width / 2, 0], [0.07, high, -width / 2, 0], [0.04, high * 0.68, 0, -high * 0.16], [width, 0.045, 0, high * 0.18]]) {
    piece.add("wood", box(w, h, 0.07, 0.015), frame, [x + dx, y + dy, z + 0.045]);
  }
  piece.add("wood", box(width + 0.24, 0.05, 0.18, 0.015), frame, [x, y - high / 2 - 0.06, z + 0.09]);
  if (curtain === null) return;
  piece.add("brass", cylinder(0.014, 0.014, width + 0.5, 10), 0xc9a24e, [x, y + high / 2 + 0.13, z + 0.14], [0, 0, Math.PI / 2]);
  for (const side of [-1, 1]) {
    piece.add("cloth", drape(width * 0.44, high + 0.38, 4, 0.04, 0.45), curtain, [x + side * width * 0.52, y + high / 2 + 0.12, z + 0.14]);
    piece.add("cloth", ring(width * 0.075, 0.018), 0xd8b45a, [x + side * width * 0.52, y + high / 2 + 0.12 - (high + 0.38) * 0.62, z + 0.14], [Math.PI / 2, 0, 0]);
  }
}

// a lamp that hangs from the ceiling: its own piece, hung at its top, so it can swing
export function buildHangingLamp(materials, room, drop, tint) {
  const piece = buildPiece(materials);
  piece.add("metal", tube([[0, 0, 0], [0.01, -drop * 0.5, 0], [0, -drop, 0]], 0.008), 0x333333);
  piece.add("brass", cylinder(0.04, 0.06, 0.05, 14), 0xc9a24e, [0, -drop, 0]);
  piece.add("shade", lathe([[0.07, 0], [0.12, -0.03], [0.22, -0.11], [0.3, -0.2], [0.33, -0.24]], 32), tint, [0, -drop, 0]);
  piece.add("cloth", ring(0.33, 0.012), 0x8a3b28, [0, -drop - 0.24, 0], [Math.PI / 2, 0, 0]);
  for (let n = 0; n < 24; n += 1) piece.add("cloth", cylinder(0.006, 0.009, 0.06, 5), 0xd8b45a, [Math.cos(n / 24 * 6.283) * 0.33, -drop - 0.28, Math.sin(n / 24 * 6.283) * 0.33]);
  piece.add("glow", ball(0.055, 12, 8), 0xffe6b0, [0, -drop - 0.13, 0]);
  return piece.build(room);
}

export function addPot(piece, at, r, tint = 0xb4603c) {
  const [x, y, z] = at;
  piece.add("matte", lathe([[0.001, 0], [r * 0.72, 0.005], [r, r * 1.5], [r * 1.12, r * 1.52], [r * 1.12, r * 1.75], [r * 0.9, r * 1.72], [0.001, r * 1.66]], 20), tint, [x, y, z]);
  piece.add("matte", cylinder(r * 0.9, r * 0.9, 0.02, 16), 0x2c1c10, [x, y + r * 1.66, z]);
}

// a plant's green, its own piece so it can sway: stalks that arch outwards, each with its leaf
export function addLeaves(piece, random, count, spread, long, tint = 0x4f8c3c, at = [0, 0, 0]) {
  const [x, y, z] = at;
  const shade = new THREE.Color();
  for (let n = 0; n < count; n += 1) {
    const turn = n * 2.4 + random() * 0.5, out = spread * (0.3 + random() * 0.7), up = long * (0.45 + random() * 0.8);
    const tipX = Math.cos(turn) * out, tipZ = Math.sin(turn) * out;
    piece.add("leaf", tube([[0, 0, 0], [tipX * 0.3, up * 0.75, tipZ * 0.3], [tipX, up, tipZ]], 0.007, 5, 8), 0x3f6a2c, [x, y, z]);
    shade.set(tint).offsetHSL((random() - 0.5) * 0.06, 0, (random() - 0.5) * 0.12);
    const leaf = leafShape(long * (0.4 + random() * 0.25), long * (0.2 + random() * 0.1));
    leaf.rotateX(1.0 + random() * 0.8).rotateY(Math.PI / 2 - turn);
    piece.add("leaf", leaf, shade.getHex(), [x + tipX, y + up, z + tipZ]);
  }
}

// ---------- a cup with its handle, the saucer apart ----------
export function buildCup(materials, room, tint, band) {
  const piece = buildPiece(materials);
  piece.add("ceramic", lathe([[0.001, 0.004], [0.04, 0], [0.046, 0.008], [0.043, 0.02], [0.062, 0.055], [0.069, 0.11], [0.064, 0.112], [0.056, 0.06], [0.036, 0.025], [0.001, 0.022]], 24), tint);
  piece.add("ceramic", ring(0.0672, 0.0042, Math.PI * 2, 6, 28), band, [0, 0.092, 0], [Math.PI / 2, 0, 0]);
  piece.add("ceramic", ring(0.0645, 0.0032, Math.PI * 2, 6, 28), band, [0, 0.067, 0], [Math.PI / 2, 0, 0]);
  piece.add("ceramic", tube([[0.06, 0.095, 0], [0.108, 0.092, 0], [0.104, 0.048, 0], [0.052, 0.035, 0]], 0.009, 8, 20), tint);
  return piece.build(room);
}

// a speaker cabinet with two cones that push out on the kick: {group, cones}
export function buildSpeaker(materials, room, high) {
  const piece = buildPiece(materials);
  const wide = high * 0.56, deep = high * 0.42;
  piece.add("cloth", box(wide, high, deep, 0.045), 0x34302e, [0, high / 2, 0]);
  for (const sx of [-1, 1]) for (const sy of [0, 1]) piece.add("metal", ball(0.035, 10, 8), 0xc8c8c8, [sx * (wide / 2 - 0.035), sy * high + (sy ? -0.035 : 0.035), deep / 2 - 0.01]);
  piece.add("brass", box(wide * 0.3, 0.035, 0.012, 0.004), 0xd6b25c, [0, high * 0.04 + 0.03, deep / 2 + 0.005]);
  const cones = [];
  for (const [y, r] of [[high * 0.36, wide * 0.38], [high * 0.77, wide * 0.21]]) {
    piece.add("metal", ring(r * 1.04, r * 0.1), 0x9a9a9a, [0, y, deep / 2 + 0.01]);
    const cone = buildPiece(materials);
    cone.add("matte", lathe([[r * 0.98, 0.012], [r * 0.82, 0.03], [r * 0.3, -0.02], [0.001, -0.01]], 28), 0x1c1c20, [0, 0, 0], [Math.PI / 2, 0, 0]);
    cone.add("brass", ball(r * 0.26, 16, 10), 0xc99a4a, [0, 0, -0.012], [0, 0, 0], [1, 1, 0.55]);
    const mesh = cone.build(room);
    mesh.position.set(0, y, deep / 2 + 0.012);
    cones.push(mesh);
  }
  const group = piece.build(room);
  group.add(...cones);
  return {group, cones};
}
