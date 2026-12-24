// What lives in the world of `oldshoes`: the dog made of a scrubbing brush, the snail with a thimble, the crocodile of
// clothes pegs, the wind-up fish, the moth, the button bear and the rocket of a felt pen. All face +x and stand on y = 0.
import * as THREE from "three";
import {V, lump, tube} from "./oldshoes-stuff.js";
import {ball, box, button, cylinder, group, lathe, ring} from "./oldshoes-things.js";

export function brushDog(stuff, parent) {
  const dog = group(parent), body = group(dog);
  stuff.part(body, box(1.7, 0.42, 0.72, 0.2), "wood", 0xf0c080, [0, 0.98, 0]);
  const bristles = 300;
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.02, 0.42, 4), stuff.of("matte", 0xc8a060), bristles);
  const dummy = new THREE.Object3D();
  for (let n = 0; n < bristles; n += 1) {
    const col = n % 30, row = Math.floor(n / 30);
    dummy.position.set(-0.74 + col * 0.051, 0.6, -0.29 + row * 0.064);
    dummy.rotation.set((row - 4.5) * 0.05, 0, (col - 15) * 0.014 + Math.sin(n * 7) * 0.09);
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
  }
  mesh.castShadow = true;
  body.add(mesh);
  const head = group(body, [0.98, 1.3, 0]);
  stuff.part(head, box(0.62, 0.5, 0.56, 0.2), "wood", 0xe8b070);
  stuff.part(head, box(0.42, 0.28, 0.36, 0.13), "wood", 0xf4c890, [0.42, -0.08, 0]);
  stuff.part(head, ball(0.09), "plastic", 0x161210, [0.66, -0.02, 0]);
  for (const side of [-1, 1]) {
    button(stuff, head, [0.2, 0.08, side * 0.285], 0.1, 0x2a2a34, [side * Math.PI / 2, 0, 0]);
    stuff.part(head, box(0.2, 0.52, 0.07, 0.035), "wool", 0x9a5a30, [-0.1, 0.0, side * 0.34], [side * 0.25, 0, 0.2]);
  }
  const jaw = stuff.part(head, box(0.34, 0.08, 0.26, 0.04), "plastic", 0xc83c3c, [0.4, -0.27, 0]);
  const tail = group(body, [-0.86, 1.05, 0]);
  stuff.part(tail, tube([[0, 0, 0], [-0.25, 0.2, 0], [-0.32, 0.55, 0]], 0.05), "cloth", 0x8a6a4a);
  stuff.part(tail, lump(0.14, 0.2, () => 0.37), "cotton", 0xd8c8a8, [-0.32, 0.6, 0]);
  const legs = [[0.62, 0.25], [0.62, -0.25], [-0.62, 0.25], [-0.62, -0.25]].map(([x, z]) => {
    const leg = group(dog, [x, 0.62, z]);
    stuff.part(leg, cylinder(0.07, 0.06, 0.56, 10), "wood", 0xd8a060, [0, -0.28, 0]);
    stuff.part(leg, box(0.24, 0.12, 0.18, 0.05), "rubber", 0x9a8a78, [0.05, -0.56, 0]);
    return leg;
  });
  return {group: dog, move(run) {
    legs.forEach((leg, n) => { leg.rotation.z = Math.sin(run + (n === 1 || n === 2 ? Math.PI : 0)) * 0.6; });
    body.position.y = Math.abs(Math.sin(run)) * 0.16;
    tail.rotation.x = Math.sin(run * 2) * 0.6;
    jaw.position.y = -0.27 - Math.max(0, Math.sin(run * 2)) * 0.07;
  }};
}

export function snail(stuff, parent) {
  const one = group(parent);
  const foot = group(one);
  stuff.part(foot, tube([[-0.55, 0.07, 0], [0, 0.1, 0], [0.38, 0.12, 0], [0.52, 0.42, 0]], 0.11, 10, 30), "matte", 0xc8b070);
  stuff.part(foot, ball(0.14), "matte", 0xc8b070, [0.53, 0.45, 0]);
  for (const side of [-1, 1]) {
    stuff.part(foot, cylinder(0.014, 0.018, 0.26, 6), "matte", 0xc8b070, [0.57, 0.66, side * 0.07], [side * 0.3, 0, -0.2]);
    stuff.part(foot, ball(0.045), "plastic", 0x141010, [0.6, 0.79, side * 0.11]);
  }
  // its house is a thimble, pitted all over
  const thimble = group(one, [-0.14, 0.45, 0]);
  thimble.rotation.z = 0.55;
  stuff.part(thimble, lathe([[0.3, -0.3], [0.33, -0.27], [0.29, -0.23], [0.27, 0.16], [0.2, 0.29], [0.001, 0.32]]), "tin", 0xf0e8d0);
  for (let row = 0; row < 4; row += 1) for (let n = 0; n < 18; n += 1) {
    const a = (n + row * 0.5) / 18 * Math.PI * 2, r = 0.285 - row * 0.006;
    stuff.part(thimble, ball(0.022, 6, 4), "tin", 0x8a8470, [Math.cos(a) * r, -0.14 + row * 0.09, Math.sin(a) * r], [0, 0, 0], [1, 1, 1]);
  }
  return {group: one, move(m) { foot.scale.x = 1 + Math.sin(m.st * 3) * 0.1; thimble.rotation.z = 0.55 + Math.sin(m.st * 3 + 1) * 0.08; }};
}

export function pegCrocodile(stuff, parent) {
  const one = group(parent);
  const peg = (at, long, turn, tint = 0x8ab060) => {
    const pair = group(one, at);
    pair.rotation.set(...turn);
    for (const side of [-1, 1]) stuff.part(pair, box(long, 0.09, 0.12, 0.03), "wood", tint, [0, side * 0.055, 0], [0, 0, -side * 0.06]);
    stuff.part(pair, ring(0.07, 0.016), "tin", 0xc8c8c0, [0.05, 0, 0], [0, 0, 0]);
    return pair;
  };
  const spine = Array.from({length: 7}, (_, n) => peg([-n * 0.3, 0.32 - n * 0.012, 0], 0.62 - n * 0.03, [0, 0, 1.2]));
  for (const x of [0, -0.6, -1.4]) for (const side of [-1, 1]) peg([x, 0.12, side * 0.25], 0.36, [0, side * 0.9, -0.5]);
  const jaws = [-1, 1].map((side) => {
    const jaw = group(one, [0.22, 0.34, 0]);
    stuff.part(jaw, box(0.82, 0.11, 0.3, 0.04), "wood", 0x8ab060, [0.4, side * 0.06, 0]);
    for (let n = 0; n < 6; n += 1) for (const z of [-0.12, 0.12]) stuff.part(jaw, new THREE.ConeGeometry(0.03, 0.09, 6), "plastic", 0xf0ead8, [0.14 + n * 0.12, -side * 0.02, z], [side > 0 ? Math.PI : 0, 0, 0]);
    return {jaw, side};
  });
  for (const side of [-1, 1]) button(stuff, one, [0.28, 0.5, side * 0.14], 0.08, 0xe8c030);
  return {group: one, move(m) {
    const open = Math.max(0, Math.sin(m.phase * Math.PI * 2)) * 0.34;
    jaws.forEach(({jaw, side}) => { jaw.rotation.z = side * open * (side > 0 ? 1 : 0.4); });
    spine.forEach((pair, n) => { pair.position.z = Math.sin(m.st * 4 - n * 0.8) * 0.09; });
  }};
}

export function windFish(stuff, parent) {
  const one = group(parent), body = group(one);
  stuff.part(body, ball(0.5), "tin", 0xe86830, [0, 0, 0], [0, 0, 0], [1.4, 0.9, 0.55]);
  for (let n = 0; n < 6; n += 1) stuff.part(body, ring(0.4 - Math.abs(n - 2) * 0.035, 0.016), "tin", 0xf0c040, [-0.4 + n * 0.14, 0, 0], [0, Math.PI / 2, 0], [0.62, 1, 1]);
  for (const side of [-1, 1]) button(stuff, body, [0.45, 0.12, side * 0.24], 0.11, 0xf4f0e0, [side * Math.PI / 2, 0, 0]);
  const tail = group(body, [-0.66, 0, 0]);
  for (const up of [-1, 1]) stuff.part(tail, new THREE.ConeGeometry(0.2, 0.55, 3), "tin", 0xf0c040, [-0.18, up * 0.17, 0], [0, 0, up * -0.9 + Math.PI / 2], [1, 1, 0.25]);
  const key = group(body, [-0.05, 0.5, 0]);
  stuff.part(key, cylinder(0.025, 0.025, 0.22, 8), "tin", 0xb8b8b0);
  for (const side of [-1, 1]) stuff.part(key, ring(0.09, 0.028), "tin", 0xd8c070, [side * 0.1, 0.15, 0]);
  return {group: one, move(m) { tail.rotation.y = Math.sin(m.st * 14) * 0.5; key.rotation.y = m.st * 5; body.rotation.z = Math.sin(m.st * 3) * 0.12; }};
}

export function moth(stuff, parent) {
  const one = group(parent);
  stuff.part(one, lump(0.12, 0.1, () => 0.5), "wool", 0xc8b898, [0, 0, 0], [0, 0, 0], [2, 1, 1]);
  stuff.part(one, ball(0.1), "wool", 0xa89878, [0.25, 0.02, 0]);
  for (const side of [-1, 1]) {
    stuff.part(one, tube([[0.3, 0.08, side * 0.04], [0.45, 0.26, side * 0.12], [0.56, 0.3, side * 0.2]], 0.012, 5, 10), "matte", 0x5a4a38);
    button(stuff, one, [0.32, 0.05, side * 0.07], 0.035, 0x141010, [side * 1.2, 0, 0]);
  }
  const wings = [-1, 1].map((side) => {
    const wing = group(one, [0, 0.05, side * 0.08]);
    const shape = new THREE.Shape();
    shape.moveTo(0.14, 0); shape.bezierCurveTo(0.36, 0.52, 0.1, 0.82, -0.14, 0.68); shape.bezierCurveTo(-0.24, 0.5, -0.12, 0.42, -0.24, 0.36); shape.bezierCurveTo(-0.52, 0.34, -0.42, 0.04, -0.1, 0);
    const flat = new THREE.ShapeGeometry(shape, 14).rotateX(side * Math.PI / 2);
    stuff.part(wing, flat, "cloth", 0xd8c0a0);
    stuff.part(wing, new THREE.CircleGeometry(0.1, 20), "matte", 0x8a4a30, [0, 0.006, side * 0.42], [-Math.PI / 2, 0, 0]);
    stuff.part(wing, new THREE.CircleGeometry(0.045, 14), "matte", 0xe8d0a0, [0, 0.012, side * 0.42], [-Math.PI / 2, 0, 0]);
    return {wing, side};
  });
  return {group: one, move(m) { wings.forEach(({wing, side}) => { wing.rotation.x = -side * (0.25 + Math.abs(Math.sin(m.st * 17)) * 0.9); }); }};
}

// the one-eyed bear sewn from buttons and felt
export function buttonBear(stuff, parent) {
  const bear = group(parent), body = group(bear);
  const fur = 0xa86a38;
  stuff.part(body, lump(0.46, 0.08, () => 0.61), "wool", fur, [0, 0.78, 0], [0, 0, 0], [1, 1.2, 0.9]);
  const head = group(body, [0.08, 1.55, 0]);
  stuff.part(head, lump(0.34, 0.06, () => 0.23), "wool", fur);
  stuff.part(head, ball(0.16), "wool", 0xe8c898, [0.27, -0.07, 0], [0, 0, 0], [0.9, 0.75, 1]);
  stuff.part(head, ball(0.055), "plastic", 0x1a1210, [0.42, -0.03, 0]);
  button(stuff, head, [0.31, 0.09, 0.14], 0.085, 0x202838, [0, 0, -Math.PI / 2]);
  // where the other eye was: two stitches, sewn askew
  for (const turn of [0.9, -0.5]) stuff.part(head, box(0.02, 0.13, 0.02, 0.008), "matte", 0x2a1c10, [0.315, 0.09, -0.13], [turn, 0, 0]);
  for (const side of [-1, 1]) stuff.part(head, ball(0.14), "wool", fur, [-0.02, 0.3, side * 0.24], [0, 0, 0], [0.6, 1, 1]);
  const arms = [-1, 1].map((side) => {
    const arm = group(body, [0, 1.08, side * 0.42]);
    stuff.part(arm, ball(0.15), "wool", fur, [0.05, -0.28, side * 0.06], [side * 0.2, 0, 0], [1, 2.2, 1]);
    button(stuff, arm, [0, 0, side * 0.1], 0.1, side > 0 ? 0x3a7a9a : 0xc84040, [side * Math.PI / 2, 0, 0]);
    return {arm, side};
  });
  const legs = [-1, 1].map((side) => {
    const leg = group(bear, [0, 0.48, side * 0.22]);
    stuff.part(leg, ball(0.16), "wool", fur, [0.02, -0.24, 0], [0, 0, 0], [1, 1.5, 1]);
    stuff.part(leg, ball(0.14), "wool", 0x8a5028, [0.1, -0.41, 0], [0, 0, 0], [1.5, 0.5, 1]);
    return {leg, side};
  });
  return {group: bear, move(run) {
    legs.forEach(({leg, side}) => { leg.rotation.z = Math.sin(run) * 0.45 * side; });
    arms.forEach(({arm, side}) => { arm.rotation.z = -Math.sin(run) * 0.8 * side; });
    body.position.y = Math.abs(Math.cos(run)) * 0.12;
    head.rotation.x = Math.sin(run * 0.5) * 0.2;
  }};
}

// a rocket made of a felt pen with card fins; it flies along +x
export function penRocket(stuff, parent) {
  const one = group(parent);
  const lay = group(one);
  lay.rotation.z = -Math.PI / 2;
  stuff.part(lay, cylinder(0.24, 0.24, 1.7, 24), "plastic", 0x2a6ab8);
  stuff.part(lay, cylinder(0.245, 0.245, 0.9, 24, true), "kraft", 0xf0e0c0);
  stuff.part(lay, cylinder(0.15, 0.24, 0.24, 24), "plastic", 0xe8e8e0, [0, 0.97, 0]);
  stuff.part(lay, new THREE.ConeGeometry(0.13, 0.42, 16), "cloth", 0xc83a30, [0, 1.28, 0]);
  stuff.part(lay, cylinder(0.26, 0.26, 0.22, 24), "plastic", 0x1a4a8a, [0, -0.92, 0]);
  for (let n = 0; n < 3; n += 1) {
    const fin = group(lay, [0, -0.66, 0]);
    fin.rotation.y = n * 2.094;
    stuff.part(fin, box(0.4, 0.5, 0.035, 0.012), "kraft", 0xe07830, [0.4, -0.08, 0], [0, 0, -0.5]);
  }
  const flame = Array.from({length: 9}, () => stuff.part(one, lump(0.16, 0.25, () => 0.71, 2), "cotton", 0xf8c060));
  return {group: one, move(m) {
    flame.forEach((puff, n) => {
      const age = (m.st * 3 + n / 9) % 1;
      puff.position.set(-1.1 - age * 1.8, Math.sin(n * 5 + m.st * 9) * 0.14 * age, Math.cos(n * 7) * 0.14 * age);
      puff.scale.setScalar(0.5 + age * 1.2);
      puff.material = stuff.of("cotton", age < 0.2 ? 0xf8a030 : age < 0.45 ? 0xf8d890 : 0xd8d0c8);
    });
  }};
}
