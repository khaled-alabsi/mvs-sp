// The three times the table-top world of `oldshoes` does more. `world`: the table's whole world rolls up into a ball of
// rags and the two run on it until it takes off. `bridge`: their laces become a rope bridge and every old thing comes
// over it. `storm`: a fan is switched on. Each is its own set and places the shoes and the eye itself.
import * as THREE from "three";
import {V, boil, lump, surface, tube} from "./oldshoes-stuff.js";
import {ball, box, brushTree, button, cottonCloud, cylinder, group, lathe, matchBox, ring, spool, tapeStrip, tin} from "./oldshoes-things.js";
import {brushDog, buttonBear, pegCrocodile, snail, windFish} from "./oldshoes-life.js";
import {hang} from "./oldshoes-shoe.js";
import {plateMoon} from "./oldshoes-sets.js";
import {clamp, mix, smooth} from "./song.js";

const R = 4.6;                                  // the ball of rags
const TINTS = [0x6a8a48, 0x2a6aa8, 0xb8743a, 0x8a4a7a, 0x3a8a7a, 0xc8a860, 0xa83a3a];

export function buildWorldEvent(stuff, random) {
  const set = new THREE.Group();
  const turning = group(set);
  // the rag ball: a patchwork, every patch its own colour, sewn along the seams
  const shape = lump(R, 0.025, random, 40);
  const spot = shape.attributes.position, colour = new THREE.Color(), list = new Float32Array(spot.count * 3);
  const centres = Array.from({length: 34}, (_, n) => { const y = 1 - (n + 0.5) / 17, r = Math.sqrt(1 - y * y); return V(Math.cos(n * 2.4) * r, y, Math.sin(n * 2.4) * r); });
  const at = V();
  for (let n = 0; n < spot.count; n += 1) {
    at.fromBufferAttribute(spot, n).normalize();
    let best = 0, near = -2, second = -2;
    centres.forEach((centre, k) => { const d = at.dot(centre); if (d > near) { second = near; near = d; best = k; } else if (d > second) second = d; });
    colour.setHex(TINTS[best % TINTS.length]);
    if (near - second < 0.004) colour.setHex(0x3a2a20);
    list.set([colour.r, colour.g, colour.b], n * 3);
  }
  shape.setAttribute("color", new THREE.BufferAttribute(list, 3));
  const rags = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({vertexColors: true, map: stuff.map.wool, bumpMap: stuff.map.fuzz, bumpScale: 3, roughness: 1}));
  stuff.map.wool.wrapS = stuff.map.wool.wrapT = THREE.RepeatWrapping;
  rags.castShadow = rags.receiveShadow = true;
  turning.add(rags);
  // what stood on the table: it slides together and ends up on the ball, clear of the band the two run on
  const things = Array.from({length: 58}, (_, n) => {
    const holder = group(set);
    const kind = n % 6, tint = TINTS[(n * 3) % TINTS.length];
    if (kind === 0) brushTree(stuff, holder, random, [0, 0, 0], 1.5 + random(), tint);
    else if (kind === 1) { const house = matchBox(stuff, holder, [0, 0, 0], [0.8, 0.7 + random(), 0.7], tint, random()); stuff.part(house, new THREE.ConeGeometry(0.62, 0.5, 4), "cloth", 0x9a3a2a, [0, 1.6 * 0.5 + 0.4, 0], [0, Math.PI / 4, 0]); }
    else if (kind === 2) tin(stuff, holder, [0, 0, 0], 0.36, 0.7 + random() * 0.5, n % 6);
    else if (kind === 3) spool(stuff, holder, [0, 0, 0], 0.36, 0.7, tint);
    else if (kind === 4) for (let k = 0; k < 5; k += 1) stuff.part(holder, lump(0.24, 0.2, random, 2), "cotton", 0xf4f2ee, [(k - 2) * 0.24, 0.7 + (k % 2) * 0.14, 0]);
    else for (let k = 0; k < 3; k += 1) stuff.part(holder, box(1.5, 0.07, 0.5, 0.025), "bag", 0x1c5aa8, [(k - 1) * 0.2, 0.05 + k * 0.05, k * 0.2 - 0.2], [0, k, 0]);
    const side = n % 2 ? 1 : -1, z = side * (0.45 + random() * 0.5), around = (n / 58) * Math.PI * 2 * 7;
    const flat = Math.sqrt(1 - z * z);
    const way = V(Math.cos(around) * flat, Math.sin(around) * flat, z);
    const from = V(-13 + random() * 26, 0, side * (2.2 + random() * 6));
    return {holder, way, from, late: random() * 0.5};
  });
  const puffs = Array.from({length: 26}, () => stuff.part(set, lump(0.7, 0.2, random, 2), "cotton", 0xd8d4d0));
  const ribbons = Array.from({length: 10}, (_, n) => stuff.part(set, surface(30, 1, (u, v) => V(-u * 6, Math.sin(u * 7 + n) * 0.6 * u, (v - 0.5) * 0.3)), "tape", 0xffffff));
  const up = V(0, 1, 0), quat = new THREE.Quaternion(), twist = new THREE.Quaternion();
  return {group: set, draw(u, long, m, shoes) {
    const gather = smooth(0.6, 4.2, u);
    const lift = smooth(long - 3.4, long, u);
    const centre = V(lift * 7, mix(-R, R, smooth(1.0, 3.8, u)) + lift * lift * 11, 0);
    // it turns faster and faster under their soles
    const spin = Math.max(0, u - 3.2) ** 1.7 * 0.55;
    turning.position.copy(centre);
    turning.rotation.z = spin;
    turning.scale.setScalar(0.15 + 0.85 * smooth(0.6, 4.0, u));
    turning.visible = u > 0.6;
    for (const {holder, way, from, late} of things) {
      const k = smooth(0.5 + late * 2, 2.6 + late * 2, u);
      const out = way.clone().applyAxisAngle(V(0, 0, 1), spin);
      const there = centre.clone().addScaledVector(out, R * turning.scale.x * 0.99);
      holder.position.copy(from).lerp(there, k);
      holder.position.y += Math.sin(k * Math.PI) * 3.5;
      quat.setFromUnitVectors(up, out);
      twist.identity().slerp(quat, k);
      holder.quaternion.copy(twist);
    }
    const top = centre.y + R * turning.scale.x * 1.012;
    shoes.forEach((shoe, n) => {
      const side = n ? -1 : 1;
      const run = m.beats * Math.PI * (u > 3.4 ? 2 : 1) + n * Math.PI;
      const hop = Math.abs(Math.sin(run));
      shoe.group.position.set(centre.x - 0.2 + n * 0.7, mix(0, top, smooth(1.4, 3.4, u)) + hop * 0.55, side * 1.15);
      shoe.group.rotation.set(0, side * 0.08, 0);
      shoe.pose({nod: Math.sin(run * 2) * 0.16 - lift * 0.15, squash: (1 - hop) * 0.09, talk: hop * 0.4, lace: (v, s) => V(-v * (1.6 + lift), 0.4 * v + Math.sin(v * 9 - m.st * 14 + s) * 0.25 * v, s * (0.2 + v * 0.3))});
    });
    puffs.forEach((puff, n) => {
      const age = (m.st * 0.9 + n / 26) % 1;
      puff.visible = lift > 0.02;
      puff.position.set(centre.x - R * 0.6 - age * 9 * lift, centre.y - R * 0.7 - age * 8 * lift, Math.sin(n * 7) * age * 2.5);
      puff.scale.setScalar(lift * (0.6 + age * 2.2) * (1 - age * 0.5));
    });
    ribbons.forEach((strip, n) => {
      strip.visible = lift > 0.02;
      strip.position.set(centre.x - R * 0.8, centre.y - R * 0.4 + (n - 5) * 0.55, Math.sin(n * 3) * 2);
      strip.rotation.set(Math.sin(m.st * 9 + n) * 0.6, 0, 0.55 + Math.sin(m.st * 7 + n * 2) * 0.12);
      strip.scale.x = lift * (1 + (n % 3) * 0.4);
    });
    const wide = mix(19, 17, smooth(1, 4, u)) + lift * 12;
    return {aim: V(centre.x * 0.7, mix(2, R * 1.72, smooth(1.5, 4, u)) + lift * 9, 0),yaw: 0.5 - u * 0.07, pitch: mix(0.5, 0.06, smooth(1, 4.5, u)) - lift * 0.1, wide, tall: wide * 0.72};
  }};
}

// ---------- the bridge of red lace ----------
export function buildBridgeEvent(stuff, random) {
  const set = new THREE.Group();
  const HIGH = 6.5, HALF = 12;
  const deck = (x) => HIGH - 2.1 * (1 - (x / HALF) ** 2);
  // two cushions of cloud to start and to land on
  for (const side of [-1, 1]) {
    for (let n = 0; n < 34; n += 1) stuff.part(set, lump(0.7 + random() * 0.8, 0.14, random, 3), "cotton", 0xf4f2ee, [side * (HALF + 0.6 + random() * 3.4), HIGH - 1.3 - random() * 1.1, -2.6 + random() * 5.2]);
    stuff.part(set, cylinder(0.008, 0.008, 30, 4), "matte", 0xc8c0b0, [side * (HALF + 2.5), HIGH + 14, -1]);
  }
  // far below, the table with its small town
  for (let n = 0; n < 90; n += 1) {
    const x = -20 + random() * 40, z = -12 + random() * 15, kind = n % 3;
    if (kind === 0) matchBox(stuff, set, [x, 0, z], [0.7 + random(), 0.6 + random() * 1.6, 0.8], TINTS[n % 7], random() * 2);
    else if (kind === 1) tin(stuff, set, [x, 0, z], 0.35, 0.7, n % 6);
    else brushTree(stuff, set, random, [x, 0, z], 1.4 + random(), TINTS[(n + 2) % 7]);
  }
  for (let n = 0; n < 4; n += 1) cottonCloud(stuff, set, random, [-9 + n * 6, HIGH + 3.5 + (n % 2), -9], 1.2);
  // the ropes: two along the deck and two for the hands, each drawn as far as it has flown
  const ropes = [[0, -1.6], [0, 1.6], [1.5, -1.75], [1.5, 1.75]].map(([lift, z]) => {
    const mesh = stuff.part(set, new THREE.BufferGeometry(), "lace", 0xffffff);
    mesh.material = mesh.material.clone();
    mesh.material.map = mesh.material.map.clone();
    mesh.material.map.repeat.set(40, 1);
    mesh.material.bumpMap = null;
    mesh.frustumCulled = false;
    return {mesh, lift, z};
  });
  const ties = Array.from({length: 2 * 25}, (_, n) => {
    const x = -HALF + (Math.floor(n / 2) + 0.5) * (2 * HALF / 25), z = n % 2 ? 1.68 : -1.68;
    const tie = stuff.part(set, cylinder(0.05, 0.05, 1.5, 8), "lace", 0xffffff, [x, deck(x) + 0.75, z]);
    const knot = stuff.part(set, ball(0.13), "lace", 0xffffff, [x, deck(x) + 1.5, z]);
    return {tie, knot, x};
  });
  const road = stuff.part(set, surface(200, 2, (u, v) => { const x = -HALF + u * HALF * 2; return V(x, deck(x) + 0.05 + Math.sin(u * 160) * 0.012, mix(1.45, -1.45, v)); }), "tape", 0xffffff);
  road.geometry.attributes.uv.array.forEach((value, n, all) => { if (n % 2 === 0) all[n] = value * 9; });
  const roll = group(set);
  stuff.part(roll, ring(0.62, 0.2), "tape", 0xffffff, [0, 0, 0], [0, 0, 0], [1, 1, 5]);
  stuff.part(roll, cylinder(0.42, 0.42, 2.9, 24, true), "kraft", 0xc8a070, [0, 0, 0], [Math.PI / 2, 0, 0]);
  // the parade
  const bear = buttonBear(stuff, set), dog = brushDog(stuff, set), croc = pegCrocodile(stuff, set), slow = snail(stuff, set), fish = windFish(stuff, set);
  const cans = [0, 1, 2].map((n) => tin(stuff, set, [0, 0, 0], 0.5, 0.9, n * 2));
  const reels = [0, 1].map((n) => spool(stuff, set, [0, 0, 0], 0.5, 0.9, TINTS[n]));
  const bags = [0, 1].map(() => stuff.part(set, lump(0.62, 0.3, random, 3), "bag", 0x2a7ac8));
  const walkers = [
    {one: bear.group, size: 1.25, move: (p, m) => bear.move(m.st * 8)}, {one: cans[0], hop: 0.7}, {one: dog.group, size: 0.9, move: (p, m) => dog.move(m.st * 11)}, {one: reels[0], roll: true},
    {one: croc.group, size: 1.2, move: (p, m) => croc.move(m)}, {one: cans[1], hop: 0.6}, {one: bags[0], hop: 0.9, up: 0.55}, {one: slow.group, size: 1.3, move: (p, m) => slow.move(m)}, {one: cans[2], hop: 0.7},
    {one: fish.group, up: 0.7, hop: 1.2, move: (p, m) => fish.move(m)}, {one: reels[1], hop: 0.5}, {one: bags[1], hop: 0.8, up: 0.55},
  ];
  return {group: set, draw(u, long, m, shoes) {
    const shot = smooth(0.5, 1.9, u);
    for (const {mesh, lift, z} of ropes) {
      const late = lift ? smooth(1.2, 2.8, u) : shot;
      const reach = Math.max(0.02, late);
      // it flies out in a whipping line and settles into the bridge's curve
      const settle = smooth(1.6, 3.2, u);
      const points = Array.from({length: 33}, (_, n) => {
        const x = -HALF + (n / 32) * HALF * 2 * reach;
        const whip = (1 - settle) * Math.sin(n * 0.7 - u * 18) * 0.8 * (n / 32);
        return V(x, mix(HIGH + 1.4, deck(x) + lift, settle) + whip, z + whip * 0.5);
      });
      mesh.geometry.dispose();
      mesh.geometry = tube(points, lift ? 0.11 : 0.14, 8, 96);
      mesh.visible = u > 0.5;
    }
    for (const {tie, knot, x} of ties) {
      const k = smooth(2.2, 2.6, u - (x + HALF) * 0.045);
      tie.visible = knot.visible = k > 0.01;
      tie.scale.set(1, Math.max(0.01, k), 1);
      tie.position.y = deck(x) + 0.75 * k;
      knot.position.y = deck(x) + 1.5 * k;
    }
    const laid = smooth(2.9, 5.0, u);
    road.geometry.setDrawRange(0, Math.floor(200 * laid) * 12);
    road.visible = laid > 0.01;
    const rollX = -HALF + laid * HALF * 2;
    roll.position.set(rollX, deck(rollX) + 0.82, 0);
    roll.rotation.z = -laid * 28;
    roll.visible = u > 2.8 && laid < 0.995;
    // the two go first, then everything after them
    const march = Math.max(0, u - 3.8) * 2.35;
    shoes.forEach((shoe, n) => {
      const x = Math.min(HALF + 2, -HALF - 1.6 + (n ? 0 : 2.4) + march);
      const run = m.beats * Math.PI * 1.5 + n * Math.PI, hop = u > 3.8 ? Math.abs(Math.sin(run)) : 0;
      shoe.group.position.set(x, (Math.abs(x) <= HALF ? deck(x) + 0.08 : HIGH - 0.2) + hop * 0.5, n ? -0.55 : 0.55);
      shoe.group.rotation.set(0, 0, Math.atan(Math.abs(x) <= HALF ? 4.2 * x / (HALF * HALF) : 0));
      shoe.pose({nod: Math.sin(run * 2) * 0.12, squash: (1 - hop) * 0.07 * (u > 3.8 ? 1 : 0), talk: hop * 0.3,
        lace: u < 3 ? (v, s) => V(v * 2.6 * shot, Math.sin(v * 8 - u * 16 + s) * 0.3 * v, s * (0.3 + v)) : hang(m.st * 6)});
    });
    walkers.forEach((walker, n) => {
      const x = -HALF - 4.4 - n * 1.75 + march;
      const on = Math.abs(x) <= HALF;
      const hop = walker.hop ? Math.abs(Math.sin(m.beats * Math.PI + n * 1.3)) * walker.hop : 0;
      walker.one.visible = u > 3.6 && x > -HALF - 3 && x < HALF + 3;
      walker.one.position.set(x, (on ? deck(x) + 0.08 : HIGH - 0.3) + (walker.up ?? 0) + hop, (n % 3 - 1) * 0.6 + boil(Math.floor(m.st * 12), n) * 0.05);
      walker.one.rotation.z = (walker.roll ? 0 : Math.atan(on ? 4.2 * x / (HALF * HALF) : 0)) + (walker.hop ? Math.sin(m.beats * Math.PI + n) * 0.18 : 0);
      walker.one.scale.setScalar(walker.size ?? 1);
      if (walker.move) walker.move(x, m);
    });
    // [from the second, aim, yaw, pitch, wide, tall]
    if (u < 3.0) return {aim: V(-HALF + 4 + u * 3.2, HIGH + 0.4, 0), yaw: -0.55, pitch: 0.16, wide: 15, tall: 9};
    if (u < 5.4) return {aim: V(rollX - 1, deck(rollX) + 1, 0), yaw: 0.85 - (u - 3) * 0.1, pitch: 0.2, wide: 14, tall: 9};
    if (u < long - 3.6) return {aim: V(-HALF + march - 2.5, deck(clamp(-HALF + march - 2.5, -HALF, HALF)) + 1, 0), yaw: 0.34 - (u - 5.4) * 0.09, pitch: 0.07, wide: 13, tall: 8};
    return {aim: V(-1, HIGH - 0.9, 0), yaw: -0.62 + (u - long + 3.6) * 0.07, pitch: 0.14, wide: 25, tall: 12};
  }};
}

// ---------- the fan ----------
export function buildStormEvent(stuff, random) {
  const set = new THREE.Group();
  // the fan at the left: a cage of hoops on a heavy foot, three broad blades of tin
  const fan = group(set, [-11, 0, -0.5]);
  stuff.part(fan, lathe([[0.001, 0], [1.9, 0], [1.75, 0.35], [0.5, 0.6], [0.34, 1.0], [0.3, 4.2], [0.001, 4.25]]), "plastic", 0x3a7a78);
  const head = group(fan, [0, 4.6, 0]);
  head.rotation.y = Math.PI / 2;
  stuff.part(head, ball(0.75), "plastic", 0x3a7a78, [0, 0, -0.55], [0, 0, 0], [1, 1, 1.25]);
  const blades = group(head, [0, 0, 0.25]);
  const petal = new THREE.Shape();
  petal.moveTo(0, 0.15); petal.bezierCurveTo(1.3, 0.25, 2.5, 1.1, 2.0, 1.85); petal.bezierCurveTo(1.2, 2.5, -0.1, 1.5, 0, 0.15);
  for (let n = 0; n < 3; n += 1) stuff.part(blades, new THREE.ShapeGeometry(petal, 20), "tin", 0xd8c890, [0, 0, 0], [0.25, 0, n * 2.094]);
  stuff.part(blades, ball(0.34), "tin", 0xc8a860);
  for (const [r, z] of [[2.6, -0.1], [2.75, 0.3], [2.6, 0.7], [1.9, 0.9], [1.0, 1.0]]) stuff.part(head, ring(r, 0.04), "tin", 0xe8e8e0, [0, 0, z]);
  for (let n = 0; n < 9; n += 1) {
    const a = (n / 9) * Math.PI * 2;
    stuff.part(head, tube([[0, 0, 1.05], [Math.cos(a + 0.3) * 1.5, Math.sin(a + 0.3) * 1.5, 0.98], [Math.cos(a + 0.7) * 2.75, Math.sin(a + 0.7) * 2.75, 0.3]], 0.03, 5, 16), "tin", 0xe8e8e0);
  }
  // everything light: each thing has its own place to fly from and its own loop
  const flyers = Array.from({length: 120}, (_, n) => {
    const holder = group(set);
    const kind = n % 6;
    if (kind === 0) for (let k = 0; k < 3; k += 1) stuff.part(holder, lump(0.36, 0.2, random, 2), "cotton", 0xf4f2ee, [(k - 1) * 0.38, (k % 2) * 0.18, 0]);
    else if (kind === 1) matchBox(stuff, holder, [0, 0, 0], [0.75, 0.3, 0.48], TINTS[n % 7]);
    else if (kind === 2) brushTree(stuff, holder, random, [0, 0, 0], 1.1, TINTS[n % 7]);
    else if (kind === 3) button(stuff, holder, [0, 0, 0], 0.3, TINTS[n % 7]);
    else if (kind === 4) stuff.part(holder, lump(0.34, 0.45, random, 2), "bag", 0x2a7ac8);
    else for (let k = 0; k < 5; k += 1) stuff.part(holder, ball(0.08, 8, 6), "glass", 0xcfe4ff, [boil(n, k), boil(n, k + 9), boil(n, k + 18)]);
    return {holder, from: V(-9 + random() * 24, random() < 0.6 ? 0 : 1.5 + random() * 6, -7 + random() * 11), late: random(), speed: 3.5 + random() * 6, loop: 0.4 + random() * 1.8, turn: [random() * 8 - 4, random() * 8 - 4, random() * 8 - 4], height: 1 + random() * 9};
  });
  // the post their lace is wound round
  const post = V(-1.5, 2.6, 0.5);
  spool(stuff, set, [post.x, 0, post.z], 0.9, post.y, 0xc83a30);
  const line = stuff.part(set, new THREE.BufferGeometry(), "lace", 0xffffff);
  line.frustumCulled = false;
  // the moon, whole and then in pieces
  const moonAt = V(6.5, 7.2, -1.2);
  const moon = plateMoon(stuff, set, [moonAt.x, moonAt.y, moonAt.z], 2.0);
  // six pieces, no two alike, broken from a point off the middle: each is bounded by jagged lines from there to the rim
  const heart = [0.75, 0.5];
  const rim = [0.0, 0.75, 2.2, 2.75, 3.9, 5.3, Math.PI * 2];
  const jag = (angle) => Array.from({length: 4}, (_, k) => {
    const share = (k + 1) / 5, x = Math.cos(angle) * 2.55, y = Math.sin(angle) * 2.55, off = boil(Math.round(angle * 100), k) * 0.42;
    return [mix(heart[0], x, share) - Math.sin(angle) * off, mix(heart[1], y, share) + Math.cos(angle) * off];
  });
  const shards = Array.from({length: rim.length - 1}, (_, n) => {
    const piece = group(set);
    const from = rim[n], to = rim[n + 1];
    const outline = [heart, ...jag(from), ...Array.from({length: 13}, (_, k) => { const a = mix(from, to, k / 12); return [Math.cos(a) * 2.55, Math.sin(a) * 2.55]; }), ...jag(to).reverse()];
    const flat = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    stuff.part(piece, new THREE.ExtrudeGeometry(flat, {depth: 0.2, bevelEnabled: false}), "plastic", 0xf4f0e4, [0, 0, -0.1]);
    stuff.part(piece, new THREE.TorusGeometry(2.25, 0.04, 6, 24, to - from - 0.08), "plastic", 0x3a5a98, [0, 0, 0.12], [0, 0, from + 0.04]);
    const angle = (from + to) / 2;
    return {piece, angle, out: V(Math.cos(angle), Math.sin(angle), boil(n, 3) * 1.6), far: 1.6 + random() * 2.2, spin: boil(n, 7) * 5};
  });
  const patches = Array.from({length: 7}, (_, n) => tapeStrip(stuff, set, [0, 0, 0], 2.6 + random(), 0.55, 0, Math.PI / 2, random));
  // the way the kite takes: [second, x, y, z]
  const way = [[0, 0.5, 0.0, 0.6], [1.4, 0.5, 0.2, 0.6], [2.6, 3.5, 6.0, 0.6], [3.5, 6.8, 8.6, 1.5], [4.3, 3.4, 10.4, 0.8], [5.0, 1.0, 7.6, 0.2], [5.7, 3.0, 5.4, 0.6], [6.4, 6.5, 7.2, -1.2], [7.2, 9.6, 8.2, -1.0],
    [8.4, 7.4, 4.8, 1.2], [9.6, 3.6, 6.6, 1.0], [13, 3.0, 6.0, 1.0]];
  const flight = new THREE.CatmullRomCurve3(way.map((p) => V(p[1], p[2], p[3])), false, "centripetal");
  const kite = (u) => {
    let n = 0;
    while (n < way.length - 2 && u > way[n + 1][0]) n += 1;
    const k = clamp((u - way[n][0]) / (way[n + 1][0] - way[n][0]));
    return flight.getPoint((n + k) / (way.length - 1));
  };
  return {group: set, draw(u, long, m, shoes) {
    const wind = smooth(0.5, 1.8, u);
    blades.rotation.z = smooth(0.2, 1.6, u) * u * 17;
    head.position.y = 4.6 + boil(Math.floor(m.st * 12), 1) * 0.1 * wind;
    for (const {holder, from, late, speed, loop, turn, height} of flyers) {
      const age = u - 0.7 - late * 2.4;
      if (age <= 0) {
        holder.position.copy(from);
        holder.rotation.set(0, turn[1], 0);
        continue;
      }
      const up = smooth(0, 1.4, age);
      const x = from.x + speed * Math.max(0, age - 0.3) * up;
      holder.position.set(((x + 13) % 34) - 13, mix(from.y, height + Math.sin(age * 4 + late * 9) * loop, up), from.z + Math.cos(age * 3 + late * 7) * loop * up);
      holder.rotation.set(turn[0] * age * up, turn[1] * age * up, turn[2] * age * up);
    }
    const at = kite(u), before = kite(Math.max(0, u - 0.12));
    const slope = clamp(Math.atan2(at.y - before.y, Math.abs(at.x - before.x) + 0.05), -1.1, 1.1);
    shoes.forEach((shoe, n) => {
      const lag = kite(Math.max(0, u - n * 0.34));
      shoe.group.position.set(lag.x - n * 1.7, lag.y, lag.z + (n ? -0.9 : 0.3));
      shoe.group.rotation.set(Math.sin(u * 9 + n) * 0.3 * wind, 0, slope * (at.x >= before.x ? 1 : -1) * 0.8);
      shoe.pose({nod: Math.sin(u * 7 + n) * 0.12, talk: 0.5 * wind + Math.sin(m.st * 22) * 0.2, lace: wind > 0.3 ? (v, s) => V(-v * 1.8, Math.sin(v * 9 - u * 20 + s) * 0.3 * v - 0.2 * v, s * (0.25 + 0.4 * v)) : hang(0)});
    });
    // the one lace that holds them
    const knot = V().copy(shoes[0].group.position).add(V(0.3, 1.2, 0));
    const middle = post.clone().lerp(knot, 0.5).add(V(Math.sin(u * 6) * 0.3, -0.9 * (1 - smooth(2, 4, u)) - 0.3, 0));
    line.geometry.dispose();
    line.geometry = tube([post, post.clone().lerp(middle, 0.6), middle, knot.clone().lerp(middle, 0.35), knot], 0.055, 8, 60);
    line.visible = u > 0.8;
    const broke = u - 6.4;
    moon.visible = broke < 0;
    moon.position.set(moonAt.x + Math.sin(u * 2.2) * 0.25 * wind, moonAt.y, moonAt.z);
    const mend = smooth(2.3, 3.8, broke);
    for (const {piece, out, far, spin, angle} of shards) {
      piece.visible = broke >= 0;
      const burst = (1 - Math.exp(-Math.max(0, broke) * 3)) * (1 - mend * 0.93);
      piece.position.copy(moonAt).add(V(Math.cos(angle) * 0.02, Math.sin(angle) * 0.02, 0)).addScaledVector(out, far * burst * 2);
      piece.position.y -= Math.max(0, broke - 0.4) ** 2 * 0.3 * (1 - mend);
      piece.rotation.set(spin * burst, spin * 0.6 * burst, spin * burst * 0.5);
    }
    patches.forEach((strip, n) => {
      const k = smooth(2.9, 3.6, broke - n * 0.13);
      const angle = (n / 7) * Math.PI * 2;
      strip.visible = k > 0.01;
      strip.position.set(moonAt.x + Math.cos(angle) * 1.1, moonAt.y + Math.sin(angle) * 1.1, moonAt.z + 0.2 + (1 - k) * 5 + n * 0.012);
      strip.rotation.set(Math.PI / 2, angle + Math.PI / 2 + boil(n, 2) * 0.5, 0, "XYZ");
      strip.scale.x = 0.2 + k * 0.8;
    });
    if (u < 2.2) return {aim: V(-4 + u * 1.3, 3, 0), yaw: 0.45, pitch: 0.16, wide: 17, tall: 13};
    if (u < 5.4) return {aim: V(mix(2, at.x, 0.7), mix(5, at.y, 0.7) + 0.7, 0), yaw: -0.25 + (u - 2.2) * 0.12, pitch: -0.05, wide: 14, tall: 9};
    if (broke < 2.0) return {aim: V(5.6, 7.2, 0), yaw: 0.12, pitch: 0.02, wide: 13, tall: 8.5};
    return {aim: V(2, 5.6, 0), yaw: -0.34 + (broke - 2) * 0.08, pitch: 0.12, wide: 21, tall: 14};
  }};
}
