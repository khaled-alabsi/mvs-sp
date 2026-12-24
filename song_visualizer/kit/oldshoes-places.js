// The later sets of `oldshoes`: the street of tins and spools that is the equalizer, the shop window with its shining
// new shoes, the volcano that coughs confetti, the jungle of scarves, the iceberg of sugar, and home by the radiator.
import * as THREE from "three";
import {V, lump, surface, tube} from "./oldshoes-stuff.js";
import {ball, box, button, cloth, cottonCloud, cylinder, group, lathe, matchBox, ring, spool, tapeStrip, tin} from "./oldshoes-things.js";
import {moth, pegCrocodile, snail, windFish} from "./oldshoes-life.js";
import {plateMoon} from "./oldshoes-sets.js";
import {clamp, mix, smooth} from "./song.js";

// a comb held upright between two buttons: its teeth swing with the high sounds
function comb(stuff, parent, at, long, tint) {
  const one = group(parent, at);
  stuff.part(one, box(long, 0.3, 0.16, 0.07), "plastic", tint, [0, 1.75, 0]);
  const teeth = Array.from({length: 26}, (_, n) => {
    const tooth = group(one, [-long / 2 + 0.16 + n * (long - 0.32) / 25, 1.62, 0]);
    stuff.part(tooth, cylinder(0.045, 0.022, 1.25, 8), "plastic", tint, [0, -0.62, 0]);
    return tooth;
  });
  for (const x of [-long / 2, long / 2]) stuff.part(one, box(0.18, 1.85, 0.18, 0.06), "wood", 0xd8a060, [x, 0.92, 0]);
  return {move(m) { teeth.forEach((tooth, n) => { tooth.rotation.x = Math.sin(m.st * 9 + n * 0.7) * m.band(0.45 + n / 50) * 0.9; }); }};
}

// ---------- 64 houses of tins, spools and buttons, each as tall as its band ----------
export function buildCity(stuff, random) {
  const set = new THREE.Group();
  cloth(stuff, set, "kraft", 0xc8a070, [-18, -14], [18, 17], () => 0.004, 1.4);
  for (let n = 0; n < 60; n += 1) button(stuff, set, [-15 + n * 0.5, 0.005, -1.55], 0.13, n % 2 ? 0xe8e0cc : 0x2a2a34);
  const tints = [0xc83a30, 0xe8a030, 0x3a8a5a, 0x2a6aa8, 0x8a4a9a, 0xd86090];
  const houses = Array.from({length: 64}, (_, n) => {
    // four streets behind one another, sixteen houses in each; the low bands stand at the left
    const col = n % 16, row = Math.floor(n / 16);
    const x = -9.6 + col * 1.28 + (row % 2) * 0.62, z = -2.6 - row * 1.5;
    const holder = group(set, [x, 0, z]);
    const kind = (n * 7) % 3, tint = tints[(col + row * 2) % tints.length];
    const parts = [];
    for (let k = 0; k < 6; k += 1) {
      const floor = group(holder);
      if (kind === 0) tin(stuff, floor, [0, 0, 0], 0.46, 0.52, (col + k) % 6);
      else if (kind === 1) spool(stuff, floor, [0, 0, 0], 0.48, 0.52, tints[(col + k) % tints.length]);
      else for (let b = 0; b < 4; b += 1) button(stuff, floor, [Math.sin(b * 3 + k) * 0.05, b * 0.13, 0], 0.46 - b * 0.015, b % 2 ? tint : 0xf0e8d8, [0, b, 0]);
      parts.push(floor);
    }
    const top = group(holder);
    stuff.part(top, new THREE.ConeGeometry(0.5, 0.5, 20), "cloth", tint, [0, 0.25, 0]);
    stuff.part(top, ball(0.09), "plastic", 0xffd070, [0, 0.55, 0]).material.emissive.setHex(0x906020);
    return {parts, top, band: (col * 4 + row) / 63};
  });
  const combs = [comb(stuff, set, [-7.2, 0, 2.9], 3.6, 0x1a7a80), comb(stuff, set, [7.6, 0, 3.0], 3.2, 0xb8322a)];
  cottonCloud(stuff, set, random, [-6, 7.4, -9], 1.4);
  cottonCloud(stuff, set, random, [7, 7.8, -10], 1.7);
  const moon = plateMoon(stuff, set, [2, 7.4, -11], 1.0);
  const croc = pegCrocodile(stuff, set);
  return {group: set, ground: () => 0.02, move(m) {
    houses.forEach(({parts, top, band}) => {
      const tall = 0.6 + clamp(m.band(band) * 1.4) * 5.2;
      parts.forEach((floor, k) => {
        floor.visible = k < tall;
        floor.position.y = k * 0.53 * Math.min(1, tall - k + 0.0001) + (k < tall ? 0 : 0);
      });
      top.position.y = Math.min(6, tall) * 0.53;
    });
    combs.forEach((one) => one.move(m));
    moon.rotation.z = Math.sin(m.st * 0.8) * 0.12;
    croc.group.position.set(3.4 - ((m.st * 0.5) % 7), 0.02, 2.1);
    croc.group.rotation.y = Math.PI;
    croc.move(m);
  }, guest: croc.group};
}

// ---------- the shop window: the gang of new shoes on their shelf, who clap their lids ----------
function newShoe(stuff, parent, tint) {
  const one = group(parent);
  const sole = new THREE.Shape();
  sole.absellipse(0, 0, 0.72, 0.3, 0, Math.PI * 2);
  stuff.part(one, new THREE.ExtrudeGeometry(sole, {depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 28}).rotateX(-Math.PI / 2), "plastic", 0x14100c, [0, 0.03, 0]);
  stuff.part(one, ball(0.34, 32, 20), "plastic", tint, [0.26, 0.2, 0], [0, 0, 0], [1.3, 0.62, 0.82]);
  stuff.part(one, ball(0.34, 32, 20), "plastic", tint, [-0.3, 0.3, 0], [0, 0, 0], [1.1, 0.9, 0.82]);
  stuff.part(one, ring(0.2, 0.035), "plastic", 0xf0e8d8, [-0.36, 0.585, 0], [Math.PI / 2, 0, 0], [1.2, 0.85, 1]);
  stuff.part(one, new THREE.CircleGeometry(0.19, 28), "matte", 0x2a1810, [-0.36, 0.575, 0], [-Math.PI / 2, 0, 0], [1.2, 0.85, 1]);
  for (let n = 0; n < 3; n += 1) stuff.part(one, cylinder(0.014, 0.014, 0.28, 8), "tin", 0xf0d890, [0.02 + n * 0.11, 0.43 - n * 0.035, 0], [Math.PI / 2, 0, 0]);
  return one;
}

export function buildShop(stuff) {
  const set = new THREE.Group();
  cloth(stuff, set, "kraft", 0x7a7480, [-18, -10], [18, 17], () => 0.004, 1.5);
  // the window: a frame of corrugated card, a velvet back, two shelves
  const back = stuff.part(set, box(10.4, 6.6, 0.2, 0.05), "wool", 0x8a2a4a, [0, 3.3, -3.6]);
  for (const x of [-5.4, 5.4]) stuff.part(set, box(0.55, 7.0, 1.5, 0.12), "kraft", 0xd8b080, [x, 3.5, -3.0]);
  stuff.part(set, box(11.4, 0.65, 1.6, 0.12), "kraft", 0xd8b080, [0, 6.8, -3.0]);
  for (let n = 0; n < 22; n += 1) stuff.part(set, ball(0.13), "plastic", 0xffe0a0, [-5 + n * 0.475, 6.4, -2.3]).material.emissive.setHex(0xb08030);
  for (const y of [1.35, 3.6]) {
    stuff.part(set, box(10.2, 0.16, 1.4, 0.05), "wood", 0xf0d0a0, [0, y, -2.85]);
    tapeStrip(stuff, set, [-3, y + 0.09, -2.6], 2.2, 0.3, 0.05);
  }
  const tints = [0xb8202c, 0x14141c, 0xd8a028, 0x1a5ab0, 0xe8e4da, 0x1f7a50];
  const shoes = Array.from({length: 8}, (_, n) => {
    const holder = group(set, [-3.6 + (n % 4) * 2.4, n < 4 ? 1.43 : 3.68, -2.75]);
    const one = newShoe(stuff, holder, tints[n % 6]);
    one.rotation.y = n % 2 ? -2.4 : -0.7;
    one.scale.setScalar(1.45);
    // the lid of its box, which it claps
    const hinge = group(holder, [-0.95, 0.04, 0]);
    stuff.part(hinge, box(0.95, 0.09, 0.7, 0.025), "kraft", [0xf0d0a0, 0xe0a060, 0xf4e8d0][n % 3], [0, 0.05, 0.62]);
    return {holder, one, hinge, n, home: holder.position.y};
  });
  const stars = Array.from({length: 14}, (_, n) => {
    const star = group(set, [-4.4 + (n * 2.7) % 9, 1.9 + (n % 4) * 1.15, -2.1]);
    for (const turn of [0, 1.047, 2.094]) stuff.part(star, box(0.34, 0.03, 0.02, 0.008), "tin", 0xffffff, [0, 0, 0], [0, 0, turn]).material.emissive.setHex(0x909090);
    return star;
  });
  // the pavement before the window: paving of card, and what people have dropped there
  for (let row = 0; row < 7; row += 1) for (let col = 0; col < 12; col += 1) {
    stuff.part(set, box(1.36, 0.03, 1.16, 0.012), "kraft", [0x8a8478, 0x9a9284, 0x787470][(row * 5 + col * 3) % 3], [-8 + col * 1.44 + (row % 2) * 0.7, 0.004, 3.0 + row * 1.24]);
  }
  for (let n = 0; n < 26; n += 1) button(stuff, set, [-6 + ((n * 2.9) % 12), 0.03, 3.2 + ((n * 1.7) % 6)], 0.1 + (n % 4) * 0.04, [0x8a2a3a, 0x2a5a7a, 0xd8a030, 0xe8e0cc][n % 4], [0, n, 0]);
  for (let n = 0; n < 5; n += 1) tapeStrip(stuff, set, [-4 + n * 2.1, 0.028, 3.6 + (n % 3) * 1.3], 1.1, 0.3, n * 1.3);
  const glass = stuff.part(set, new THREE.PlaneGeometry(10.3, 6.4), "glass", 0xbfd8ff, [0, 3.3, -1.9]);
  glass.material = glass.material.clone();
  glass.material.opacity = 0.07;
  return {group: set, ground: flat0, window: true, back, move(m) {
    // on "throw them away" they clap, by turns, on every beat
    const shout = m.shout;
    shoes.forEach(({holder, one, hinge, n, home}) => {
      const mine = shout ?? (m.beatIndex % 2 === n % 2);
      const up = mine ? Math.sin(Math.PI * Math.min(1, m.phase * 1.7)) : 0;
      hinge.rotation.x = -up * 1.25;
      holder.position.y = home + up * 0.22;
      one.rotation.z = up * (n % 2 ? 0.25 : -0.25);
    });
    stars.forEach((star, n) => { star.scale.setScalar(0.15 + Math.max(0, Math.sin(m.st * 4 + n * 2.3)) * (0.5 + m.hat)); star.rotation.z = m.st * 2 + n; });
  }, guest: null};
}
const flat0 = () => 0;

// ---------- the volcano of crumpled kraft paper, that coughs confetti ----------
export function buildVolcano(stuff, random) {
  const set = new THREE.Group();
  cloth(stuff, set, "wool", 0x8a7060, [-18, -15], [18, 17], () => 0.006, 1.5);
  const cone = group(set, [0, 0, -5]);
  const shape = surface(96, 24, (u, v) => {
    const a = u * Math.PI * 2, r = mix(4.6, 0.9, v ** 0.8) * (1 + Math.sin(a * 9 + v * 4) * 0.05 + Math.sin(a * 23) * 0.025 + Math.sin(a * 5 + v * 31) * 0.03);
    return V(Math.cos(a) * r, v * 4.6 + Math.sin(a * 7 + v * 17) * 0.09 * (1 - v), -Math.sin(a) * r);
  });
  stuff.part(cone, shape, "kraft", 0x9a6848);
  stuff.part(cone, ring(0.92, 0.16), "kraft", 0x6a3828, [0, 4.62, 0], [Math.PI / 2, 0, 0]);
  stuff.part(cone, new THREE.CircleGeometry(0.9, 32), "plastic", 0xff7020, [0, 4.5, 0], [-Math.PI / 2, 0, 0]).material.emissive.setHex(0xc04808);
  for (let n = 0; n < 7; n += 1) {
    const a = 0.4 + n * 0.42;
    stuff.part(cone, tube(Array.from({length: 6}, (_, k) => { const v = 1 - k * 0.13, r = mix(4.6, 0.9, v ** 0.8) * 1.07; return [Math.cos(a + k * 0.04) * r, v * 4.6 + 0.05, -Math.sin(a + k * 0.04) * r]; }), 0.12 - n % 2 * 0.04, 8, 24), "cloth", [0xe84020, 0xf0a020][n % 2]);
  }
  tapeStrip(stuff, cone, [0.3, 2.0, 2.75], 2.4, 0.5, 0.1, 0.85);
  const count = 340;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.11), new THREE.MeshStandardMaterial({side: THREE.DoubleSide, roughness: 0.7}), count);
  const colour = new THREE.Color();
  const bits = Array.from({length: count}, (_, n) => {
    confetti.setColorAt(n, colour.setHex([0xff4060, 0xffc030, 0x40c0ff, 0x60e080, 0xe060ff, 0xffffff][n % 6]));
    return {a: random() * 6.283, out: 0.4 + random() * 3.2, up: 1.4 + random() * 2.6, late: random(), spin: random() * 12};
  });
  confetti.frustumCulled = false;
  set.add(confetti);
  const puffs = Array.from({length: 8}, (_, n) => stuff.part(set, lump(0.55, 0.2, random, 3), "cotton", 0xd8d0cc));
  for (let n = 0; n < 40; n += 1) stuff.part(set, lump(0.12 + random() * 0.3, 0.25, random, 1), "kraft", 0x7a5038, [-13 + random() * 26, 0.08, random() < 0.65 ? -1.9 - random() * 4 : 1.9 + random() * 2.5]);
  const dummy = new THREE.Object3D();
  const slow = snail(stuff, set);
  return {group: set, ground: flat0, move(m) {
    // it coughs every other bar
    const cough = (m.beats % 4) / 4;
    bits.forEach(({a, out, up, late, spin}, n) => {
      const age = (cough + late * 0.25) % 1;
      dummy.position.set(Math.cos(a) * out * age * 1.7, 4.7 + up * age * 3.4 - age * age * (up * 3.4 + 4.4), -5 + Math.sin(a) * out * age * 1.7);
      dummy.position.y = Math.max(0.03, dummy.position.y);
      dummy.rotation.set(spin * age * 2, spin * age, spin);
      dummy.scale.setScalar(age < 0.02 ? 0.001 : 1);
      dummy.updateMatrix();
      confetti.setMatrixAt(n, dummy.matrix);
    });
    confetti.instanceMatrix.needsUpdate = true;
    cone.scale.set(1 + m.kick * 0.05, 1 - m.kick * 0.03, 1 + m.kick * 0.05);
    puffs.forEach((puff, n) => {
      const age = (m.st * 0.3 + n / 8) % 1;
      puff.position.set(Math.sin(n * 2.4) * age * 1.6 + age * 1.5, 5.0 + age * 4.5, -5);
      puff.scale.setScalar(0.3 + age * 1.3);
    });
    slow.group.position.set(-3.2 + ((m.st * 0.06) % 2), 0.02, 2.0);
    slow.move(m);
  }, guest: slow.group};
}

// ---------- the jungle of scarves ----------
export function buildJungle(stuff, random) {
  const set = new THREE.Group();
  cloth(stuff, set, "wool", 0x6a8a50, [-18, -15], [18, 17], () => 0.006, 1.5);
  const tints = [0xc83a50, 0x3a8a6a, 0xd89030, 0x5a4a9a, 0x2a7a9a, 0x8aa838, 0xd86030];
  const scarves = Array.from({length: 40}, (_, n) => {
    const x = -13 + (n % 20) * 1.38 + random() * 0.6, z = (n < 28 ? -2.4 - random() * 4.5 : n < 34 ? -7.5 : 0) || 0;
    const front = n >= 34;
    const at = front ? [n % 2 ? 6.5 + random() * 3 : -6.5 - random() * 3, 0, 1.8 + random() * 1.4] : [x, 0, z];
    const high = front ? 4 + random() : 4.5 + random() * 3.5;
    const wide = 0.5 + random() * 0.5, tint = tints[n % tints.length], stripe = tints[(n + 3) % tints.length];
    const one = group(set, [at[0], high, at[2]]);
    const wave = (v) => V(Math.sin(v * 7 + n) * 0.25, -v * high, Math.sin(v * 5 + n * 2) * 0.2);
    for (let part = 0; part < 6; part += 1) {
      const band = surface(8, 8, (u, v) => { const share = (part + v) / 6, p = wave(share); p.x += (u - 0.5) * wide; p.z += Math.sin(u * 9) * 0.08; return p; });
      stuff.part(one, band, "wool", part % 2 ? stripe : tint);
    }
    for (let k = 0; k < 9; k += 1) stuff.part(one, cylinder(0.012, 0.02, 0.3, 5), "wool", tint, [wave(1).x - wide / 2 + k * wide / 8, -high - 0.08, wave(1).z]);
    return one;
  });
  stuff.part(set, tube([[-14, 6.4, -3.5], [-5, 5.6, -3], [3, 6.8, -3.8], [14, 6, -3]], 0.14, 8, 60), "cloth", 0x8a6a40);
  for (let n = 0; n < 26; n += 1) {
    const x = -13 + random() * 26, z = random() < 0.6 ? -1.8 - random() * 2 : 1.8 + random() * 2.4;
    for (let k = 0; k < 7; k += 1) stuff.part(set, box(0.8, 0.03, 0.2, 0.012), "wool", [0x4a9a50, 0x8ac050, 0x2a7a5a][(n + k) % 3], [x + Math.cos(k * 0.9) * 0.3, 0.25, z + Math.sin(k * 0.9) * 0.3], [0, -k * 0.9, 0.55]);
  }
  const croc = pegCrocodile(stuff, set);
  const bug = moth(stuff, set);
  return {group: set, ground: flat0, move(m) {
    scarves.forEach((one, n) => { one.rotation.z = Math.sin(m.beats * Math.PI / 2 + n * 0.8) * (0.06 + m.band((n % 16) / 16) * 0.16); });
    croc.group.position.set(m.walk - 4.4, 0.02, -0.3);
    croc.move(m);
    bug.group.position.set(2.5 + Math.sin(m.st * 1.1) * 1.5, 2.6 + Math.sin(m.st * 3) * 0.25, 0.9);
    bug.group.rotation.y = -m.st;
    bug.move(m);
  }, guest: bug.group};
}

// ---------- the iceberg of sugar in a sea of foil ----------
export function buildIceberg(stuff, random) {
  const set = new THREE.Group();
  const ice = (x, z) => -0.62 + Math.sin(x * 1.3) * 0.05 + Math.sin(z * 2.1 + x) * 0.05;
  cloth(stuff, set, "foil", 0x1c4a80, [-18, -15], [18, 17], ice, 1.2);
  const cube = box(0.62, 0.55, 0.62, 0.07);
  const count = 640;
  const sugar = new THREE.InstancedMesh(cube, new THREE.MeshStandardMaterial({color: 0x8c9cbc, roughness: 0.75, bumpMap: stuff.map.fuzz, bumpScale: 4, emissive: 0x0c1220, envMapIntensity: 0.3}), count);
  const dummy = new THREE.Object3D();
  let n = 0;
  const lay = (x, y, z, s = 1) => {
    if (n >= count) return;
    dummy.position.set(x + (random() - 0.5) * 0.08, y, z + (random() - 0.5) * 0.08);
    dummy.rotation.set((random() - 0.5) * 0.14, (random() - 0.5) * 0.5, (random() - 0.5) * 0.14);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    sugar.setMatrixAt(n, dummy.matrix);
    n += 1;
  };
  // the floe they walk on, and the peaks behind
  for (let x = -8.4; x <= 8.4; x += 0.64) for (let z = -1.3; z <= 1.4; z += 0.66) lay(x, -0.29, z);
  for (const [cx, cz, floors] of [[-5, -5, 7], [0.5, -6.5, 11], [6, -4.5, 6], [-10, -4, 4], [10.5, -6, 8]]) {
    for (let y = 0; y < floors; y += 1) {
      const r = (floors - y) * 0.27 + 0.2;
      for (let x = -r; x <= r; x += 0.63) for (let z = -r; z <= r; z += 0.63) if (x * x + z * z <= r * r && (Math.abs(x) > r - 0.8 || Math.abs(z) > r - 0.8 || y > floors - 3)) lay(cx + x, -0.4 + y * 0.54, cz + z);
    }
  }
  sugar.count = n;
  sugar.castShadow = sugar.receiveShadow = true;
  set.add(sugar);
  const moon = plateMoon(stuff, set, [-4.5, 6.2, -10], 1.1);
  cottonCloud(stuff, set, random, [6, 6.2, -8], 1.4);
  // a flag of silver tape on a match
  stuff.part(set, cylinder(0.035, 0.035, 1.6, 8), "wood", 0xf0d0a0, [0.5, 6.1, -6.5]);
  stuff.part(set, ball(0.09), "plastic", 0xc83028, [0.5, 6.95, -6.5], [0, 0, 0], [0.8, 1.2, 0.8]);
  const fish = windFish(stuff, set);
  return {group: set, ground: flat0, move(m) {
    const hop = (m.st * 0.4) % 1;
    fish.group.position.set(-6 + hop * 3.6 + m.walk * 0.5, -0.9 + Math.sin(hop * Math.PI) * 2.3, 2.6);
    fish.group.rotation.z = Math.cos(hop * Math.PI) * 0.8;
    fish.move(m);
    moon.rotation.z = Math.sin(m.st) * 0.14;
  }, guest: fish.group};
}

// ---------- home: a rug, a radiator, the lamp; here they lean on each other and steam ----------
export function buildHome(stuff, random) {
  const set = new THREE.Group();
  const rug = group(set, [0, 0, 0.2]);
  for (let k = 0; k < 16; k += 1) stuff.part(rug, ring(0.35 + k * 0.27, 0.14), "wool", [0xa83a3a, 0xd8a050, 0x3a6a7a, 0xe8d8b8][k % 4], [0, -0.07, 0], [Math.PI / 2, 0, 0], [1.25, 0.82, 1]);
  stuff.part(rug, new THREE.CircleGeometry(0.34, 40), "wool", 0xd8a050, [0, 0.012, 0], [-Math.PI / 2, 0, 0], [1.25, 0.82, 1]);
  const radiator = group(set, [0, 0, -3.1]);
  for (let n = 0; n < 11; n += 1) stuff.part(radiator, box(0.5, 2.9, 0.62, 0.24), "plastic", 0xe8e0cc, [-3.4 + n * 0.68, 1.75, 0]);
  for (const y of [0.55, 2.95]) stuff.part(radiator, cylinder(0.16, 0.16, 7.6, 16), "tin", 0xd8d0c0, [0, y, 0], [0, 0, Math.PI / 2]);
  for (const x of [-3.4, 3.4]) stuff.part(radiator, cylinder(0.11, 0.16, 0.45, 10), "tin", 0x9a9488, [x, 0.2, 0]);
  stuff.part(radiator, ring(0.24, 0.07), "plastic", 0xb83a30, [4.1, 2.95, 0.1]);
  stuff.part(set, box(18, 9, 0.3, 0.05), "kraft", 0xc89878, [0, 4.5, -4.6]);
  for (let n = 0; n < 60; n += 1) button(stuff, set, [-8.5 + (n % 15) * 1.2 + (Math.floor(n / 15) % 2) * 0.6, 3.9 + Math.floor(n / 15) * 1.1, -4.42], 0.12, [0x8a3a30, 0x3a5a6a, 0xc88830][n % 3], [Math.PI / 2, 0, 0]);
  tin(stuff, set, [-5.6, 0, -1.4], 0.55, 1.1, 3);
  spool(stuff, set, [5.4, 0, -1.2], 0.55, 1.1, 0x3a6a4a);
  const steam = Array.from({length: 12}, () => stuff.part(set, lump(0.2, 0.3, random, 2), "cotton", 0xf0ece8));
  const slow = snail(stuff, set);
  return {group: set, ground: () => 0.1, steam, move(m) {
    steam.forEach((puff, n) => {
      const age = (m.st * 0.28 + n / 12) % 1;
      puff.position.set((n % 2 ? 0.9 : -0.9) + Math.sin(age * 6 + n) * 0.25, 1.9 + age * 2.6, -0.5);
      puff.scale.setScalar(Math.sin(age * Math.PI) * 0.9 + 0.001);
      puff.castShadow = false;
    });
    slow.group.position.set(3.3, 0.1, 1.9);
    slow.group.rotation.y = Math.PI;
    slow.move(m);
  }, guest: slow.group};
}
