// The first sets of `oldshoes`, all on the one table: the bare top under a lamp, the blanket hills with their brush
// trees, the cardboard street full of puddles, the sea of blue bags, the sand-paper desert. The shoes walk along z = 0
// from left to right; each set says how high the ground is there.
import * as THREE from "three";
import {V, lump, surface, tube} from "./oldshoes-stuff.js";
import {ball, box, brushTree, button, cloth, cottonCloud, cylinder, group, lathe, matchBox, ring, spool, tapeStrip, tin} from "./oldshoes-things.js";
import {brushDog, moth, penRocket, snail, windFish} from "./oldshoes-life.js";
import {clamp, mix, smooth} from "./song.js";

export const flat = () => 0;

// the sun is a lemon press, the moon a plate; both hang on a thread
export function lemonSun(stuff, parent, at, size) {
  const sun = group(parent, at);
  const face = group(sun);
  face.rotation.x = Math.PI / 2;
  stuff.part(face, lathe([[0.001, 0.1], [1.0, 0.1], [1.14, 0.26], [1.2, 0.24], [1.02, 0.0], [0.001, 0]]), "plastic", 0xf0a820);
  stuff.part(face, lathe([[0.62, 0.1], [0.5, 0.36], [0.3, 0.68], [0.08, 0.86], [0.001, 0.87]], 48), "plastic", 0xffc830);
  for (let n = 0; n < 10; n += 1) stuff.part(face, tube([[0.6, 0.14, 0], [0.34, 0.66, 0], [0.04, 0.88, 0]], 0.045, 6, 10), "plastic", 0xffd850, [0, 0, 0], [0, (n / 10) * Math.PI * 2, 0]);
  for (let n = 0; n < 16; n += 1) stuff.part(sun, box(0.55, 0.16, 0.07, 0.03), "kraft", 0xffc040, [Math.cos(n / 16 * 6.283) * 1.55, Math.sin(n / 16 * 6.283) * 1.55, -0.05], [0, 0, n / 16 * 6.283]);
  stuff.part(sun, cylinder(0.008, 0.008, 20, 4), "matte", 0xc8c0b0, [0, 11.2, 0]).castShadow = false;
  sun.scale.setScalar(size);
  return sun;
}

export function plateMoon(stuff, parent, at, size) {
  const moon = group(parent, at);
  const face = group(moon);
  face.rotation.x = Math.PI / 2;
  stuff.part(face, lathe([[0.001, 0.1], [0.8, 0.1], [1.0, 0.2], [1.3, 0.24], [1.29, 0.2], [0.98, 0.12], [0.78, 0.02], [0.001, 0.02]], 56), "plastic", 0xf4f0e4);
  for (const r of [1.14, 0.9]) stuff.part(face, ring(r, 0.018), "plastic", 0x3a5a98, [0, r > 1 ? 0.22 : 0.15, 0], [Math.PI / 2, 0, 0]);
  for (let n = 0; n < 6; n += 1) stuff.part(face, new THREE.CircleGeometry(0.07 + (n % 3) * 0.05, 16), "matte", 0xd8d4c8, [Math.cos(n * 2.2) * 0.45, 0.106, Math.sin(n * 2.2) * 0.45], [-Math.PI / 2, 0, 0]);
  stuff.part(moon, cylinder(0.008, 0.008, 20, 4), "matte", 0xc8c0b0, [0, 11.2, 0]).castShadow = false;
  moon.scale.setScalar(size);
  return moon;
}

// ---------- the bare table: what lies about when something is being made ----------
export function buildBench(stuff, random) {
  const set = new THREE.Group();
  tin(stuff, set, [-4.6, 0, -2.6], 0.8, 2.0, 0);
  tin(stuff, set, [-3.2, 0, -3.8], 0.65, 1.4, 2);
  spool(stuff, set, [4.2, 0, -2.8], 0.7, 1.5, 0xc83a30);
  spool(stuff, set, [5.3, 0, -1.6], 0.45, 0.95, 0x2a6a8a);
  matchBox(stuff, set, [2.6, 0, -4.2], [2.0, 0.7, 1.2], 0x3a6a4a, 0.4);
  matchBox(stuff, set, [2.9, 0.7, -4.2], [1.5, 0.55, 0.9], 0xb8862f, -0.2);
  const roll = group(set, [-6.0, 0, 0.6]);
  stuff.part(roll, ring(0.75, 0.27), "tape", 0xffffff, [0, 0.27, 0], [Math.PI / 2, 0, 0]);
  stuff.part(roll, cylinder(0.5, 0.5, 0.56, 32, true), "kraft", 0xc8a070, [0, 0.27, 0]);
  for (let n = 0; n < 26; n += 1) button(stuff, set, [-4.5 + random() * 10, 0.01, 1.8 + random() * 2.6], 0.13 + random() * 0.14, [0x8a2a3a, 0x2a5a7a, 0xd8a030, 0xe8e0cc, 0x3a6a3a][n % 5], [0, random() * 6, 0]);
  for (let n = 0; n < 7; n += 1) tapeStrip(stuff, set, [-7 + random() * 14, 0.005, -2 + random() * 6], 0.6 + random(), 0.3, random() * 3, 0, random);
  // what has rolled to the near edge of the table
  for (let n = 0; n < 34; n += 1) button(stuff, set, [-7 + random() * 14, 0.01, 4.2 + random() * 6], 0.12 + random() * 0.18, [0x8a2a3a, 0x2a5a7a, 0xd8a030, 0xe8e0cc, 0x3a6a3a][n % 5], [0, random() * 6, 0]);
  for (let n = 0; n < 6; n += 1) tapeStrip(stuff, set, [-5 + random() * 10, 0.006, 4.4 + random() * 5], 0.8 + random(), 0.34, random() * 3, 0, random);
  matchBox(stuff, set, [-4.4, 0, 5.6], [1.3, 0.4, 0.8], 0xc83a30, 0.7);
  spool(stuff, set, [4.6, 0, 6.4], 0.45, 0.9, 0x3a8a5a);
  // scissors left open
  const shears = group(set, [4.6, 0.06, 1.4]);
  shears.rotation.y = 0.5;
  for (const side of [-1, 1]) {
    stuff.part(shears, box(2.0, 0.07, 0.16, 0.03), "tin", 0xe8e8e8, [0.8, 0, 0], [0, side * 0.2, 0]).position.set(0.95 * Math.cos(side * 0.2), side * 0.04, -0.95 * Math.sin(side * 0.2));
    stuff.part(shears, ring(0.36, 0.1), "plastic", 0xc8452f, [-0.55, 0, side * 0.45], [Math.PI / 2, 0, 0]);
  }
  stuff.part(shears, cylinder(0.08, 0.08, 0.14), "tin", 0x888880);
  cottonCloud(stuff, set, random, [-3.5, 4.6, -4.5], 1.1);
  const bug = moth(stuff, set);
  return {group: set, ground: flat, move(m) {
    bug.group.position.set(-2 + Math.sin(m.st * 0.9) * 1.6, 2.9 + Math.sin(m.st * 2.3) * 0.3, -1.4 + Math.cos(m.st * 0.9) * 0.8);
    bug.group.rotation.y = -m.st * 0.9;
    bug.move(m);
  }, guest: bug.group};
}

// ---------- hills of an old blanket, trees of brushes, clouds of cotton wool, the sun a lemon press ----------
export function buildHills(stuff, random) {
  const set = new THREE.Group();
  const bumps = [[-9, -6, 4.2, 2.8], [-2.5, -8, 5.5, 4.2], [6, -6.5, 4.0, 3.0], [11.5, -5, 3.5, 2.4], [-13, -3, 3, 2.0], [2, -13, 7, 5.2], [-6, 5.6, 2.0, 0.55], [8, 5.2, 2.6, 0.8]];
  const high = (x, z) => {
    let y = 0.02 + Math.sin(x * 2.3 + z * 1.7) * 0.015;
    for (const [cx, cz, r, h] of bumps) { const d = Math.hypot(x - cx, (z - cz) * 1.15) / r; if (d < 1) y = Math.max(y, h * (1 - d * d) ** 1.5 + 0.02); }
    return y * (1 - smooth(1.4, 0.6, Math.abs(z)) * 0.0) + Math.sin(x * 5 + z * 3) * 0.02 * smooth(0.2, 1, y);
  };
  cloth(stuff, set, "wool", 0x9aa858, [-18, -16], [18, -1.3], high, 1.4);
  cloth(stuff, set, "wool", 0xc88858, [-18, 4.0], [18, 17], high, 1.4);
  // the path is a second blanket, flat, stitched down with thread
  cloth(stuff, set, "wool", 0xd8c090, [-18, -1.35], [18, 1.35], () => 0.015, 2.2);
  for (const z of [-1.25, 1.25]) for (let n = 0; n < 70; n += 1) stuff.part(set, box(0.26, 0.035, 0.05, 0.012), "matte", 0x8a2a20, [-17 + n * 0.5, 0.04, z + Math.sin(n) * 0.03]);
  const trees = [[-10.5, -3.2, 2.6, 0x3a7a4a], [-6.5, -2.4, 3.2, 0x2a6a5a], [-4.6, -4.2, 2.2, 0x6a9a3a], [1.5, -3.0, 2.8, 0xc87838], [3.6, -2.2, 1.9, 0x3a7a4a], [8.8, -2.8, 3.4, 0x6a9a3a], [12.5, -2.0, 2.4, 0xa84830], [-2.0, -2.0, 1.5, 0x8aa84a], [6.0, 3.2, 1.0, 0x3a7a4a], [-8.5, 3.0, 1.3, 0xc87838]]
    .map(([x, z, h, tint]) => brushTree(stuff, set, random, [x, high(x, z) - 0.02, z], h, tint));
  const clouds = [[-8, 5.6, -5, 1.2], [-1, 6.6, -7, 1.5], [6.5, 5.2, -4.5, 1.0], [12, 6.4, -6, 1.3]].map(([x, y, z, s]) => cottonCloud(stuff, set, random, [x, y, z], s));
  const sun = lemonSun(stuff, set, [3.6, 5.8, -6.5], 0.9);
  for (let n = 0; n < 30; n += 1) {
    const x = -14 + random() * 28, z = random() < 0.7 ? -1.7 - random() * 2 : 1.7 + random() * 2.2;
    const flower = group(set, [x, high(x, z), z]);
    stuff.part(flower, cylinder(0.02, 0.025, 0.4, 5), "matte", 0x4a7a3a, [0, 0.2, 0]);
    button(stuff, flower, [0, 0.42, 0], 0.13 + random() * 0.08, [0xd83a50, 0xf0c030, 0xe8e0d0, 0x4a7ac8, 0xe87830][n % 5], [0.7, random() * 6, 0]);
  }
  const rocket = penRocket(stuff, set);
  const slow = snail(stuff, set);
  slow.group.position.set(2.8, 0.03, 2.0);
  return {group: set, ground: () => 0.02, move(m) {
    clouds.forEach((cloud, n) => { cloud.position.y += 0; cloud.rotation.z = Math.sin(m.st * 1.3 + n * 2) * 0.05; cloud.scale.setScalar(1 + m.kick * 0.05); });
    trees.forEach((tree, n) => {
      const level = m.band((n * 0.093) % 1);
      tree.rotation.z = Math.sin(m.beats * Math.PI + n) * 0.07;
      tree.scale.set(1, 1 + level * 0.14, 1);
    });
    sun.rotation.z = Math.floor(m.beats) * 0.2;
    const way = ((m.st * 0.22) % 2) - 0.5;
    rocket.group.visible = way < 1;
    rocket.group.position.set(-12 + way * 22, 3.4 + Math.sin(way * 3) * 1.6, -4);
    rocket.group.rotation.z = Math.cos(way * 3) * 0.22;
    rocket.move(m);
    slow.group.position.x = 2.8 + ((m.st * 0.05) % 2);
    slow.move(m);
  }, guest: slow.group};
}

// ---------- a street of cardboard with puddles of foil, rain of glass beads, and the dog ----------
export function buildPuddles(stuff, random) {
  const set = new THREE.Group();
  cloth(stuff, set, "kraft", 0x8a8a98, [-18, -14], [18, 17], () => 0.004, 1.6);
  for (let n = 0; n < 24; n += 1) stuff.part(set, box(0.7, 0.012, 0.12, 0.004), "plastic", 0xe8e4d0, [-16 + n * 1.4, 0.012, -1.6]);
  const puddles = [[-4.6, 0.15, 1.25], [-0.4, -0.2, 1.5], [3.9, 0.25, 1.2], [-2.5, 2.8, 1.0], [6.5, -2.6, 1.6], [1.6, 3.3, 0.7]].map(([x, z, r]) => {
    const shape = surface(36, 2, (u, v) => { const a = u * Math.PI * 2, out = v * r * (1 + Math.sin(a * 3 + x) * 0.18 + Math.sin(a * 5) * 0.07); return V(Math.cos(a) * out, 0.022 - v * 0.012, -Math.sin(a) * out * 0.65); });
    stuff.part(set, shape, "foil", 0x5a7ab0, [x, 0, z]);
    const rings = [0, 1].map(() => stuff.part(set, ring(1, 0.018), "glass", 0xd8ecff, [x, 0.04, z], [Math.PI / 2, 0, 0]));
    return {x, z, r, rings};
  });
  // the houses: match boxes and cartons with lit windows cut into them
  for (let n = 0; n < 11; n += 1) {
    const w = 1.6 + random() * 1.2, h = 2.0 + random() * 3.2, x = -15 + n * 3 + random() * 0.6, z = -5 - random() * 2;
    const house = matchBox(stuff, set, [x, 0, z], [w, h, 1.6], [0xb8432e, 0x3a6a8a, 0xd8a030, 0x5a7a4a, 0x8a4a7a][n % 5], (random() - 0.5) * 0.25);
    for (let row = 0; row < Math.floor(h / 0.8); row += 1) for (let col = 0; col < 2; col += 1) {
      const lit = random() < 0.55;
      stuff.part(house, box(0.34, 0.42, 0.05, 0.01), lit ? "plastic" : "matte", lit ? 0xffd070 : 0x1c2438, [(col - 0.5) * w * 0.44, 0.55 + row * 0.75, 0.82]).material.emissive.setHex(lit ? 0x8a5a20 : 0x000000);
    }
    stuff.part(house, box(w * 1.1, 0.14, 1.8, 0.04), "tape", 0xffffff, [0, h + 0.07, 0]);
  }
  for (const x of [-8, -2, 5, 9.5]) {
    const lampPost = group(set, [x, 0, -2.7]);
    stuff.part(lampPost, cylinder(0.05, 0.08, 2.6, 8), "tin", 0x50606a, [0, 1.3, 0]);
    stuff.part(lampPost, ball(0.2), "plastic", 0xffe0a0, [0, 2.75, 0]).material.emissive.setHex(0xa07030);
    stuff.part(lampPost, new THREE.ConeGeometry(0.34, 0.22, 16), "tin", 0x405058, [0, 2.98, 0]);
  }
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), stuff.of("glass", 0xcfe4ff), 420);
  beads.frustumCulled = false;
  set.add(beads);
  const drops = Array.from({length: 420}, () => [-14 + random() * 28, random(), -5 + random() * 10, 0.8 + random() * 0.6]);
  cottonCloud(stuff, set, random, [-4, 6.2, -3], 1.3);
  cottonCloud(stuff, set, random, [3.5, 6.6, -4], 1.6);
  const dog = brushDog(stuff, set);
  const dummy = new THREE.Object3D();
  return {group: set, ground: flat, puddles, dog, move(m) {
    drops.forEach(([x, phase, z, speed], n) => {
      const fall = (phase + m.st * speed * 0.9) % 1;
      dummy.position.set(x - fall * 0.6, 6 * (1 - fall) + 0.05, z);
      dummy.scale.set(1, 2.2, 1);
      dummy.updateMatrix();
      beads.setMatrixAt(n, dummy.matrix);
    });
    beads.instanceMatrix.needsUpdate = true;
    puddles.forEach(({r, rings}, n) => rings.forEach((one, k) => {
      const age = (m.beats / 2 + k * 0.5 + n * 0.3) % 1;
      one.scale.set(age * r * 0.8 + 0.05, (age * r * 0.8 + 0.05) * 0.65, 1 - age);
    }));
    // the dog runs behind the two
    dog.group.position.set(m.walk - 4.6, 0, -0.3);
    dog.move(m.st * 11);
  }, guest: null};
}

// ---------- the sea of blue bags, a ferry made of a sardine tin, the moon a plate ----------
export function buildSea(stuff, random) {
  const set = new THREE.Group();
  const wave = (x, z, t) => -0.55 + Math.sin(x * 0.9 + t * 2.4) * 0.22 + Math.sin(z * 1.7 - t * 1.8 + x * 0.3) * 0.18 + Math.sin(x * 2.7 + z * 2.1) * 0.07;
  const seas = [[-18, -15, 18, 7, 0x1c5aa8]].map(([x0, z0, x1, z1, tint]) => {
    const shape = surface(150, 90, (u, v) => V(mix(x0, x1, u), 0, mix(z1, z0, v)));
    const mesh = stuff.part(set, shape, "bag", tint);
    mesh.frustumCulled = false;
    return mesh;
  });
  // waves of corrugated card standing in the water, in rows
  const crests = [-8, -5.5, -3.2, 3.0].map((z, row) => {
    const one = group(set, [0, 0, z]);
    for (let n = 0; n < 16; n += 1) {
      const shape = new THREE.Shape();
      shape.moveTo(-1.1, 0); shape.bezierCurveTo(-0.6, 0.15, -0.3, 1.0, 0.25, 0.92); shape.bezierCurveTo(0.6, 0.86, 0.62, 0.5, 0.4, 0.46); shape.bezierCurveTo(0.5, 0.64, 0.24, 0.72, 0.1, 0.55); shape.bezierCurveTo(-0.02, 0.36, 0.4, 0.04, 1.1, 0);
      const flat2 = new THREE.ExtrudeGeometry(shape, {depth: 0.08, bevelEnabled: false, curveSegments: 10});
      const tint = [0x3a78b8, 0x2a62a0, 0x5a98c8][(n + row) % 3];
      stuff.part(one, flat2, "kraft", tint, [-16 + n * 2.1 + (row % 2) * 1.0, -0.75, 0], [0, 0, 0], [1, 0.9 + random() * 0.5, 1]);
      for (let k = 0; k < 5; k += 1) stuff.part(one, ball(0.055, 8, 6), "cotton", 0xffffff, [-16 + n * 2.1 + (row % 2) + 0.05 + k * 0.11, -0.75 + (0.86 - k * 0.03) * (0.9 + 0.2), 0.08]);
    }
    return one;
  });
  // the ferry: an open sardine tin with a match box as its cabin and a straw as its funnel
  const ferry = group(set);
  const hull = new THREE.Shape();
  hull.absellipse(0, 0, 4.0, 1.4, 0, Math.PI * 2);
  const inside = new THREE.Path();
  inside.absellipse(0, 0, 3.8, 1.22, 0, Math.PI * 2);
  hull.holes.push(inside);
  stuff.part(ferry, new THREE.ExtrudeGeometry(hull, {depth: 0.62, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 40}).rotateX(-Math.PI / 2), "tin", 0xd8d8d0, [0, -0.62, 0]);
  stuff.part(ferry, new THREE.CircleGeometry(1, 48), "tin", 0xb8a868, [0, -0.02, 0], [-Math.PI / 2, 0, 0], [3.84, 1.25, 1]);
  stuff.part(ferry, ring(0.45, 0.09), "tin", 0xd8d8d0, [4.05, 0.15, 0], [1.1, 0, 0]);
  matchBox(stuff, ferry, [-3.15, 0, -0.35], [0.85, 0.8, 0.7], 0xc83a30, 0.1);
  stuff.part(ferry, cylinder(0.14, 0.14, 0.9, 16), "plastic", 0xf0c030, [-3.1, 1.2, -0.35]);
  const fish = windFish(stuff, set);
  const moon = plateMoon(stuff, set, [-5.5, 5.6, -8], 1.2);
  cottonCloud(stuff, set, random, [5, 5.4, -6], 1.2);
  for (let n = 0; n < 60; n += 1) stuff.part(set, ball(0.02 + random() * 0.03, 6, 4), "plastic", 0xf8f0d0, [-20 + random() * 40, 1.5 + random() * 8, -13]).material.emissive.setHex(0x8a8058);
  return {group: set, ground: () => 0, swim: true, ferry, move(m) {
    for (const mesh of seas) {
      const spot = mesh.geometry.attributes.position;
      for (let n = 0; n < spot.count; n += 1) spot.setY(n, wave(spot.getX(n), spot.getZ(n), m.st));
      spot.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    crests.forEach((one, row) => { one.position.x = Math.sin(m.st * 1.6 + row * 2) * 0.7; one.position.y = Math.sin(m.beats * Math.PI + row) * 0.13; });
    ferry.position.set(m.walk, Math.sin(m.st * 2.4) * 0.07, 0);
    ferry.rotation.z = Math.sin(m.st * 2.4 + 1) * 0.045;
    const hop = (m.st * 0.45) % 1;
    fish.group.position.set(5.5 - hop * 4 + m.walk * 0.6, -0.7 + Math.sin(hop * Math.PI) * 2.2, 2.3);
    fish.group.rotation.set(0, Math.PI, Math.cos(hop * Math.PI) * 0.7);
    fish.move(m);
    moon.rotation.z = Math.sin(m.st) * 0.1;
  }, guest: fish.group};
}

// ---------- the desert of sand paper ----------
export function buildDesert(stuff, random) {
  const set = new THREE.Group();
  const dunes = (x, z) => 0.01 + smooth(1.4, 3.4, Math.abs(z + 0.0)) * Math.max(0, Math.sin(x * 0.42 + z * 0.8) * 0.7 + Math.sin(x * 0.9 - z * 0.45) * 0.35) * (z < 0 ? smooth(-1.5, -6, z) * 2.2 + 0.4 : 0.35);
  cloth(stuff, set, "grit", 0xf0c890, [-18, -15], [18, 17], dunes, 1.3);
  // sheets of sand paper overlap and are taped where they meet
  for (const x of [-9, 0.8, 8.5]) tapeStrip(stuff, set, [x, 0.02, 0.2], 3.4, 0.42, Math.PI / 2 + 0.06, 0, random);
  // cacti of green wool balls with pins for thorns: round ones, one on the other
  for (const [x, z, s] of [[-8, -2.6, 1.0], [-3.2, -3.6, 1.4], [4.4, -2.4, 0.9], [9, -3.4, 1.3], [7, 3.0, 0.55], [-6, 3.2, 0.6]]) {
    const cactus = group(set, [x, dunes(x, z), z]);
    let y = 0;
    for (let n = 0; n < 3 - (s < 0.8 ? 1 : 0); n += 1) {
      const r = s * (0.6 - n * 0.14);
      stuff.part(cactus, lump(r, 0.05, random), "wool", 0x4a9a58, [Math.sin(n * 2.6) * r * 0.25, y + r * 0.9, 0]);
      for (let k = 0; k < 26; k += 1) {
        const a = k * 2.4, v = 1 - (k + 0.5) / 13, out = V(Math.cos(a) * Math.sqrt(1 - v * v), v, Math.sin(a) * Math.sqrt(1 - v * v));
        const pin = stuff.part(cactus, cylinder(0.006, 0.006, 0.2, 4), "tin", 0xe8e8e0, [Math.sin(n * 2.6) * r * 0.25 + out.x * r * 1.05, y + r * 0.9 + out.y * r * 1.05, out.z * r * 1.05]);
        pin.quaternion.setFromUnitVectors(V(0, 1, 0), out);
      }
      y += r * 1.6;
    }
    stuff.part(cactus, ball(s * 0.14), "plastic", 0xe83868, [Math.sin(2.6 * (s < 0.8 ? 1 : 2)) * 0.05, y + s * 0.1, 0]);
  }
  for (let n = 0; n < 50; n += 1) stuff.part(set, lump(0.07 + random() * 0.18, 0.2, random, 1), "grit", 0xa87848, [-15 + random() * 30, 0.05, random() < 0.6 ? -1.8 - random() * 5 : 1.8 + random() * 3]);
  const sun = lemonSun(stuff, set, [-4.5, 5.0, -7], 1.25);
  const dog = brushDog(stuff, set);
  const slow = snail(stuff, set);
  return {group: set, ground: flat, move(m) {
    sun.rotation.z = m.st * 0.5;
    sun.scale.setScalar(1.25 * (1 + m.kick * 0.08));
    dog.group.position.set(m.walk - 4.6, 0, -0.2);
    dog.move(m.st * 11);
    slow.group.position.set(2.4, 0.02, 2.1);
    slow.move(m);
  }, guest: slow.group};
}
