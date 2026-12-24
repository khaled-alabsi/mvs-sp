// The guests of `houseparty`: the dog that sings the second voice, seen from behind, a cat that sleeps through everything,
// pigeons, a goldfish that swims in time and a tortoise. Fur is thousands of short tufts laid on the body's forms.
import * as THREE from "three";
import {V, ball, box, buildPiece, cylinder, lathe, leafShape, ring, tube} from "./houseparty-shapes.js";

const tone = new THREE.Color();

// a form of the body with its fur: an ellipsoid at `at`, turned by `turn`, and tufts that lie towards `flow`
function addFurry(piece, random, at, radius, turn, tint, {tufts = 400, long = 0.05, flow = [0, -1, 0], stripes = 0, second = 0} = {}) {
  piece.add("matte", ball(1, 24, 16), tint, at, turn, radius);
  const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), way = V(...flow).normalize();
  const up = V(0, 1, 0);
  for (let n = 0; n < tufts; n += 1) {
    const y = 1 - ((n + 0.5) / tufts) * 2, r = Math.sqrt(1 - y * y), angle = n * 2.39996;
    const local = V(Math.cos(angle) * r * radius[0], y * radius[1], Math.sin(angle) * r * radius[2]);
    const out = V(local.x / radius[0] ** 2, local.y / radius[1] ** 2, local.z / radius[2] ** 2).normalize().applyQuaternion(spin);
    const spot = local.applyQuaternion(spin).add(V(...at));
    const lie = way.clone().addScaledVector(out, -way.dot(out)).normalize().addScaledVector(out, 0.55).normalize();
    tone.set(tint);
    if (second && Math.sin(spot.x * stripes + spot.z * stripes * 0.7 + Math.sin(spot.y * stripes * 0.6)) > 0.35) tone.set(second);
    tone.offsetHSL(0, 0, (random() - 0.5) * 0.09);
    const length = long * (0.6 + random() * 0.8);
    const tuft = new THREE.ConeGeometry(long * 0.16, length, 3, 1, true).translate(0, length * 0.42, 0);
    tuft.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, lie));
    piece.add("matte", tuft, tone.getHex(), [spot.x, spot.y, spot.z]);
  }
}

// the dog sits with its back to us and lifts its head to sing; {group, head, tail}
export function buildDog(materials, room, random) {
  const fur = 0xc98a45, cream = 0xead9b4, dark = 0x6e4424;
  const body = buildPiece(materials);
  for (const side of [-1, 1]) {
    addFurry(body, random, [side * 0.17, 0.17, -0.02], [0.14, 0.17, 0.22], [0.2, 0, side * 0.12], fur, {tufts: 380, long: 0.06});
    addFurry(body, random, [side * 0.2, 0.04, -0.2], [0.065, 0.045, 0.12], [0, side * 0.2, 0], cream, {tufts: 120, long: 0.025, flow: [0, 0, -1]});
    addFurry(body, random, [side * 0.09, 0.2, -0.24], [0.055, 0.24, 0.06], [0.08, 0, 0], cream, {tufts: 160, long: 0.035});
  }
  addFurry(body, random, [0, 0.34, -0.04], [0.21, 0.3, 0.19], [-0.28, 0, 0], fur, {tufts: 1100, long: 0.07});
  addFurry(body, random, [0, 0.56, -0.13], [0.13, 0.17, 0.12], [-0.3, 0, 0], fur, {tufts: 420, long: 0.065});
  body.add("cloth", ring(0.118, 0.022), 0xb3362c, [0, 0.64, -0.155], [Math.PI / 2 - 0.3, 0, 0]);
  body.add("brass", ball(0.028, 10, 8), 0xd6b25c, [0.1, 0.62, -0.08]);
  const group = body.build(room);
  const skull = buildPiece(materials);
  addFurry(skull, random, [0, 0.1, -0.01], [0.135, 0.125, 0.135], [0, 0, 0], fur, {tufts: 520, long: 0.04, flow: [0, -0.3, 1]});
  addFurry(skull, random, [0, 0.105, -0.17], [0.06, 0.05, 0.13], [0, 0, 0], cream, {tufts: 220, long: 0.016, flow: [0, -0.2, 1]});
  skull.add("enamel", ball(0.036, 12, 8), 0x1c1614, [0, 0.125, -0.305], [0, 0, 0], [1.2, 0.85, 0.9]);
  // the mouth is open: it sings
  addFurry(skull, random, [0, 0.03, -0.14], [0.045, 0.025, 0.11], [0.3, 0, 0], cream, {tufts: 120, long: 0.014, flow: [0, -0.2, 1]});
  skull.add("matte", box(0.055, 0.012, 0.13, 0.005), 0x5a2a28, [0, 0.055, -0.165], [0.15, 0, 0]);
  for (const side of [-1, 1]) {
    // long ears that hang, seen well from behind
    addFurry(skull, random, [side * 0.135, 0.04, 0.02], [0.045, 0.13, 0.075], [0.15, 0, side * 0.3], dark, {tufts: 260, long: 0.045});
    skull.add("enamel", ball(0.016, 8, 6), 0x1c1614, [side * 0.065, 0.15, -0.11]);
  }
  const head = skull.build(room);
  head.position.set(0, 0.62, -0.15);
  const wag = buildPiece(materials);
  for (let n = 0; n < 7; n += 1) addFurry(wag, random, [0, n * n * 0.006, n * 0.055], [0.05 - n * 0.003, 0.05 - n * 0.003, 0.055], [-n * 0.18, 0, 0], n > 4 ? cream : fur, {tufts: 110, long: 0.06, flow: [0, 0, 1]});
  const tail = wag.build(room);
  tail.position.set(0, 0.08, 0.13);
  group.add(head, tail);
  return {group, head, tail};
}

// a cat curled up asleep; {group, chest} - the chest rises as it breathes, nothing else ever moves
export function buildCat(materials, room, random) {
  const grey = 0x8f8a86, stripe = 0x4a4440, white = 0xece6da;
  const rest = buildPiece(materials);
  const coat = {stripes: 38, second: stripe, long: 0.035, flow: [1, -0.2, 0]};
  addFurry(rest, random, [0.19, 0.075, 0.06], [0.07, 0.055, 0.075], [0, 0, 0], grey, {...coat, tufts: 180});
  for (let n = 0; n < 12; n += 1) {
    const turn = -0.2 + n * 0.27;
    addFurry(rest, random, [Math.cos(turn) * 0.21, 0.035, Math.sin(turn) * 0.17], [0.045, 0.034, 0.045], [0, 0, 0], n > 9 ? white : grey, {...coat, tufts: 70, long: 0.03});
  }
  addFurry(rest, random, [0.19, 0.085, 0.13], [0.085, 0.07, 0.075], [0, 0, 0.25], grey, {...coat, tufts: 340, long: 0.022, stripes: 80, flow: [0, -1, -0.5]});
  addFurry(rest, random, [0.21, 0.052, 0.195], [0.04, 0.026, 0.03], [0, 0, 0], white, {tufts: 70, long: 0.012});
  rest.add("ceramic", ball(0.008, 6, 4), 0xd97a7a, [0.215, 0.066, 0.224]);
  for (const side of [-1, 1]) {
    rest.add("matte", new THREE.ConeGeometry(0.032, 0.062, 4), grey, [0.185 + side * 0.052, 0.158, 0.12], [0, 0, -side * 0.45]);
    rest.add("matte", new THREE.ConeGeometry(0.018, 0.04, 4), 0xd99a8a, [0.185 + side * 0.052, 0.152, 0.133], [0.1, 0, -side * 0.45]);
    // eyes shut: a soft dark line each
    rest.add("matte", ring(0.017, 0.0028, Math.PI), 0x2a221e, [0.19 + side * 0.036, 0.096 + side * 0.008, 0.202], [0, 0, Math.PI + 0.25]);
    for (let n = 0; n < 3; n += 1) rest.add("ceramic", tube([[0, 0, 0], [side * 0.05, 0.004 - n * 0.008, 0.01], [side * 0.095, -0.012 - n * 0.012, -0.005]], 0.0011, 3, 6), white, [0.21 + side * 0.022, 0.056, 0.218]);
  }
  const group = rest.build(room);
  const middle = buildPiece(materials);
  addFurry(middle, random, [0, 0, 0], [0.2, 0.11, 0.15], [0, 0, 0.05], grey, {...coat, tufts: 900});
  const chest = middle.build(room);
  chest.position.set(-0.02, 0.095, -0.01);
  group.add(chest);
  return {group, chest};
}

// a pigeon standing on y = 0, its head towards +z: {group, head, wings}
export function buildPigeon(materials, room, random, tint = 0x8d97a8) {
  const body = buildPiece(materials);
  body.add("matte", ball(0.09, 20, 14), tint, [0, 0.13, 0], [-0.35, 0, 0], [0.82, 0.85, 1.35]);
  body.add("matte", ball(0.07, 16, 12), 0xb7bfcc, [0, 0.125, 0.045], [0, 0, 0], [0.9, 0.95, 1]);
  body.add("metal", cylinder(0.032, 0.058, 0.09, 14), 0x5d8a78, [0, 0.19, 0.085], [0.45, 0, 0]);
  for (let n = 0; n < 7; n += 1) body.add("leaf", leafShape(0.14, 0.035).rotateX(-Math.PI / 2 - 0.12), n % 2 ? 0x565e6e : tint, [(n - 3) * 0.014, 0.115 - Math.abs(n - 3) * 0.003, -0.085], [0, (n - 3) * 0.09, 0]);
  for (const side of [-1, 1]) {
    body.add("ceramic", cylinder(0.006, 0.006, 0.07, 6), 0xd4645a, [side * 0.028, 0.038, 0.01]);
    for (let toe = -1; toe <= 1; toe += 1) body.add("ceramic", box(0.006, 0.006, 0.04, 0.002), 0xd4645a, [side * 0.028 + toe * 0.012, 0.004, 0.022], [0, toe * 0.5, 0]);
  }
  const group = body.build(room);
  const skull = buildPiece(materials);
  skull.add("matte", ball(0.038, 14, 10), 0x77829a, [0, 0, 0], [0, 0, 0], [0.95, 1, 1.05]);
  skull.add("enamel", new THREE.ConeGeometry(0.011, 0.04, 8), 0x3a3a40, [0, -0.006, 0.05], [Math.PI / 2 + 0.15, 0, 0]);
  skull.add("ceramic", ball(0.012, 8, 6), 0xe9e4da, [0, 0.008, 0.035], [0, 0, 0], [1.2, 0.7, 0.8]);
  for (const side of [-1, 1]) {
    skull.add("ceramic", ball(0.008, 8, 6), 0xe88a3a, [side * 0.031, 0.01, 0.016]);
    skull.add("enamel", ball(0.0045, 6, 4), 0x101010, [side * 0.037, 0.01, 0.019]);
  }
  const head = skull.build(room);
  head.position.set(0, 0.245, 0.105);
  const wings = [-1, 1].map((side) => {
    const piece = buildPiece(materials);
    for (let row = 0; row < 2; row += 1) for (let n = 0; n < 6; n += 1) {
      const feather = leafShape(0.11 + n * 0.012 - row * 0.04, 0.05).rotateX(-Math.PI / 2);
      piece.add("leaf", feather, row ? tint : n > 3 ? 0x444b5a : 0x6e788a, [side * (0.008 + row * 0.006), -n * 0.006 + row * 0.008, 0.02 - n * 0.014], [0, side * 0.05 * n, side * 1.35]);
    }
    const wing = piece.build(room);
    wing.position.set(side * 0.07, 0.165, 0.02);
    group.add(wing);
    return wing;
  });
  group.add(head);
  return {group, head, wings};
}

// a goldfish: {group, tail}; its head points to +x
export function buildFish(materials, room) {
  const body = buildPiece(materials);
  body.add("ceramic", ball(0.055, 20, 14), 0xf07a1a, [0, 0, 0], [0, 0, 0], [1.5, 1, 0.75]);
  body.add("ceramic", ball(0.04, 14, 10), 0xffb040, [0.03, -0.012, 0], [0, 0, 0], [1.3, 0.85, 0.85]);
  for (const side of [-1, 1]) {
    body.add("enamel", ball(0.011, 8, 6), 0x101010, [0.058, 0.014, side * 0.031]);
    body.add("leaf", leafShape(0.055, 0.03).rotateZ(2.3), 0xffa030, [0.02, -0.02, side * 0.038], [side * 0.6, 0, 0]);
  }
  body.add("leaf", leafShape(0.07, 0.05).rotateZ(0.8), 0xf58a20, [0.01, 0.035, 0]);
  const group = body.build(room);
  const fin = buildPiece(materials);
  for (const up of [-1, 0, 1]) fin.add("leaf", leafShape(0.12 - Math.abs(up) * 0.01, 0.055).rotateZ(Math.PI / 2 - up * 0.55), 0xff9a28, [0, up * 0.01, 0]);
  const tail = fin.build(room);
  tail.position.set(-0.075, 0, 0);
  group.add(tail);
  return {group, tail};
}

// a tortoise walking on y = 0, head to +x: {group, head, legs}
export function buildTortoise(materials, room, random) {
  const skin = 0x8a8a4a, shell = 0x7a5a2a;
  const body = buildPiece(materials);
  body.add("matte", lathe([[0.001, 0.17], [0.07, 0.162], [0.14, 0.12], [0.175, 0.07], [0.19, 0.055], [0.15, 0.04], [0.001, 0.035]], 28), shell, [0, 0.015, 0], [0, 0, 0], [1.2, 1, 1]);
  for (const [r, y, count] of [[0, 0.183, 1], [0.085, 0.155, 6], [0.145, 0.108, 11]]) for (let n = 0; n < count; n += 1) {
    const angle = (n / count) * Math.PI * 2 + r * 9;
    const tilt = r * 6.2;
    body.add("enamel", cylinder(0.028, 0.045, 0.022, 6), 0x9a7a34, [Math.cos(angle) * r * 1.2, y, Math.sin(angle) * r], [Math.sin(angle) * tilt, 0, -Math.cos(angle) * tilt]);
    body.add("enamel", cylinder(0.014, 0.022, 0.01, 6), 0x5a3a1a, [Math.cos(angle) * r * 1.2 * 1.03, y + 0.012, Math.sin(angle) * r * 1.03], [Math.sin(angle) * tilt, 0, -Math.cos(angle) * tilt]);
  }
  body.add("matte", ring(0.19, 0.014), 0x8a6a34, [0, 0.07, 0], [Math.PI / 2, 0, 0], [1.2, 1, 1]);
  const group = body.build(room);
  const skull = buildPiece(materials);
  skull.add("matte", tube([[0, 0, 0], [0.07, 0.01, 0], [0.11, 0.06, 0]], 0.028, 8, 10), skin);
  skull.add("matte", ball(0.042, 14, 10), skin, [0.125, 0.075, 0], [0, 0, 0], [1.25, 0.95, 0.95]);
  for (const side of [-1, 1]) skull.add("enamel", ball(0.008, 8, 6), 0x101010, [0.145, 0.09, side * 0.033]);
  const head = skull.build(room);
  head.position.set(0.2, 0.06, 0);
  const legs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([fore, side]) => {
    const piece = buildPiece(materials);
    piece.add("matte", cylinder(0.034, 0.042, 0.08, 10), skin, [0, -0.028, 0]);
    for (let toe = -1; toe <= 1; toe += 1) piece.add("ceramic", ball(0.009, 6, 4), 0xd9cda8, [0.035, -0.062, toe * 0.018]);
    const leg = piece.build(room);
    leg.position.set(fore * 0.15, 0.07, side * 0.14);
    group.add(leg);
    return leg;
  });
  group.add(head);
  return {group, head, legs};
}
