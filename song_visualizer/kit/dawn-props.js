// The built things of `dawn` that stand near the eye: the old house under the terrace, the dark room whose window looks
// at its lamps, and a wet roof with pigeons.
import * as THREE from "three";
import {V, lump, mottle, paint, surface, tube} from "./campervan-stuff.js";
import {clamp, mix} from "./song.js";

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

const paintBrick = (repeat) => paint((pen, random, w, h) => {
  pen.fillStyle = "#c8b4a0";
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 24; row += 1) for (let col = -1; col < 9; col += 1) {
    pen.fillStyle = `hsl(${6 + random() * 20} ${34 + random() * 24}% ${34 + random() * 22}%)`;
    pen.fillRect(col * 64 + (row % 2) * 32 + 2, row * 21.33 + 2, 60, 18);
  }
}, {width: 512, height: 512, repeat});

// a window seen from the street: a lit or a sleeping room with its curtains, a lamp, a picture on the far wall
const paintRoom = (wall, curtain, lit, seed) => paint((pen, random, w, h) => {
  mottle(pen, random, w, h, wall, ["#000000", "#ffffff"], 40, 30, 0.08);
  pen.fillStyle = lit ? "#7a4a2a" : "#2a3050";
  pen.fillRect(w * 0.54, h * 0.2, w * 0.22, h * 0.2);
  if (lit) {
    pen.fillStyle = "#fff0c0";
    pen.beginPath();
    pen.moveTo(w * 0.34, h * 0.5);
    pen.lineTo(w * 0.52, h * 0.5);
    pen.lineTo(w * 0.57, h * 0.66);
    pen.lineTo(w * 0.29, h * 0.66);
    pen.fill();
  }
  pen.fillStyle = curtain;
  for (const side of [0, 1]) {
    pen.beginPath();
    const edge = (x) => (side ? w - x : x);
    pen.moveTo(edge(0), 0);
    pen.lineTo(edge(w * 0.46), 0);
    pen.quadraticCurveTo(edge(w * 0.34), h * 0.5, edge(w * 0.08), h * 0.66);
    pen.lineTo(edge(w * 0.18), h);
    pen.lineTo(edge(0), h);
    pen.fill();
  }
  pen.strokeStyle = "rgba(0,0,0,0.25)";
  pen.lineWidth = 4;
  for (let x = 8; x < w; x += 17) { pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x - (x < w / 2 ? 14 : -14), h * 0.3); pen.stroke(); }
}, {width: 192, height: 256, seed});

// the house under the terrace, from the cobbles (`ground`) up to just below the planks
export function buildHouse(stuff, random, ground) {
  const group = new THREE.Group();
  const add = (geometry, kind, tint, at, turn, size) => stuff.part(group, geometry, kind, tint, at, turn, size);
  const tall = -ground - 0.7;
  add(box(7, tall, 4.6), new THREE.MeshStandardMaterial({map: paintBrick([3, 5]), roughness: 0.85}), 0, [0, ground + tall / 2, 0]);
  // corner stones, a cornice under the roof and a ledge at each floor
  for (const x of [-3.5, 3.5]) for (const z of [-2.3, 2.3]) for (let n = 0; n * 0.42 < tall; n += 1) add(box(n % 2 ? 0.52 : 0.36, 0.34, n % 2 ? 0.36 : 0.52), "rock", 0xd8c4a8, [x, ground + 0.2 + n * 0.42, z]);
  for (const [y, h, over] of [[-0.85, 0.3, 0.5], [-1.08, 0.16, 0.26]]) add(box(7 + over, h, 4.6 + over), "rock", 0xe8d8c0, [0, y, 0]);
  for (let n = 0; n < 34; n += 1) add(box(0.1, 0.16, 5.02), "rock", 0xd8c4a8, [-3.4 + n * 0.206, -1.24, 0]);
  const rooms = [["#d89048", "#a02838", true], ["#c87858", "#e8c060", true], ["#d0a060", "#2a6a70", true], ["#2c3864", "#584878", false]].map(([wall, curtain, lit], n) => new THREE.MeshBasicMaterial({map: paintRoom(wall, curtain, lit, 5 + n), color: lit ? 0xe8e0d8 : 0xb0b8d0}));
  const blooms = [0xf06080, 0xf8b040, 0xe878c0, 0xfff0e0];
  const faces = [{turn: 0, out: 2.3, places: [-2.2, 0, 2.2]}, {turn: Math.PI, out: 2.3, places: [-2.2, 0, 2.2]}, {turn: Math.PI / 2, out: 3.5, places: [-1.05, 1.05]}, {turn: -Math.PI / 2, out: 3.5, places: [-1.05, 1.05]}];
  for (const {turn, out, places} of faces) {
    const face = new THREE.Group();
    face.rotation.y = turn;
    group.add(face);
    const on = (geometry, kind, tint, x, y, z, spin = [0, 0, 0]) => stuff.part(face, geometry, kind, tint, [x, y, out + z], spin);
    for (let y = -2.55; y > ground + 1; y -= 2.45) {
      on(box(places.length > 2 ? 7.1 : 4.7, 0.12, 0.14), "rock", 0xd8c4a8, 0, y - 1.12, 0.02);
      places.forEach((x, k) => {
        on(new THREE.PlaneGeometry(0.82, 1.24), rooms[Math.floor(random() * 4)], 0, x, y, 0.035);
        for (const side of [-1, 1]) on(box(0.08, 1.32, 0.12), "wood", 0xe8dcc8, x + side * 0.45, y, 0.06);
        on(box(0.98, 0.1, 0.12), "wood", 0xe8dcc8, x, y + 0.66, 0.06);
        on(box(0.05, 1.24, 0.06), "wood", 0xe8dcc8, x, y, 0.06);
        on(box(1.18, 0.18, 0.2), "rock", 0xe8d8c0, x, y + 0.81, 0.08);
        on(box(1.16, 0.12, 0.3), "rock", 0xe8d8c0, x, y - 0.71, 0.14);
        const shut = [0x2f7a70, 0x8a3a44, 0x3a5a90][(k + Math.round(-y)) % 3];
        for (const side of [-1, 1]) {
          const swing = side * (0.18 + random() * 0.3);
          on(box(0.4, 1.3, 0.05), "wood", shut, x + side * 0.72, y, 0.12, [0, swing, 0]);
          for (let s = -5; s <= 5; s += 1) on(box(0.3, 0.035, 0.03), "wood", 0xd8c8a8, x + side * 0.72, y + s * 0.11, 0.155, [0, swing, 0]);
        }
        if ((k + Math.round(-y * 2)) % 2 === 0) {
          on(box(0.98, 0.2, 0.26), "wood", 0xa8603c, x, y - 0.86, 0.26);
          for (let n = 0; n < 9; n += 1) {
            on(new THREE.SphereGeometry(0.09, 8, 6), "leaf", 0x3a7a44, x - 0.42 + n * 0.105, y - 0.72 + random() * 0.05, 0.28);
            on(new THREE.SphereGeometry(0.045, 8, 6), "plastic", blooms[Math.floor(random() * 4)], x - 0.42 + n * 0.105, y - 0.64 + random() * 0.09, 0.33);
          }
        }
      });
    }
  }
  // two drainpipes with their heads and clamps
  for (const [x, z] of [[3.3, 2.42], [-3.3, -2.42]]) {
    add(tube([V(x, -0.9, z), V(x, -1.5, z + Math.sign(z) * 0.06), V(x, ground + 0.6, z), V(x, ground + 0.15, z + Math.sign(z) * 0.35)], 0.085, 8, 60), "chrome", 0x5a7a80, [0, 0, 0]);
    add(box(0.28, 0.24, 0.24), "chrome", 0x5a7a80, [x, -1.0, z]);
    for (let y = -2; y > ground; y -= 2.2) add(new THREE.TorusGeometry(0.1, 0.028, 6, 16), "steel", 0x2a2630, [x, y, z], [Math.PI / 2, 0, 0]);
  }
  // ivy that climbs two corners
  const leaves = new THREE.InstancedMesh(new THREE.CircleGeometry(0.11, 5), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide}), 1500);
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), colour = new THREE.Color();
  for (let n = 0; n < 1500; n += 1) {
    const share = random(), front = n % 2 === 0;
    const y = ground + share * (tall - 1.2) * (front ? 0.96 : 0.7);
    const spread = (0.35 + 1.1 * (1 - share)) * random();
    const vine = Math.sin(share * 17) * 0.22;
    const spot = front ? V(-3.45 + spread + vine, y, 2.36 + random() * 0.08) : V(3.56 + random() * 0.08, y, 2.25 - spread + vine);
    euler.set((random() - 0.5) * 0.8, (front ? 0 : Math.PI / 2) + (random() - 0.5) * 0.8, random() * 6.3);
    leaves.setMatrixAt(n, at.compose(spot, turn.setFromEuler(euler), V(1, 1, 1).multiplyScalar(0.6 + random() * 0.7)));
    leaves.setColorAt(n, colour.set([0x2f6a3a, 0x4a8a3c, 0x6a8a30, 0x8a5a2c][Math.floor(random() ** 2 * 4)]));
  }
  group.add(leaves);
  return group;
}

// a dark room with its window open toward the terrace: it stands at +z, and the whole room is turned round the terrace
export function buildRoom(stuff) {
  const group = new THREE.Group();
  const add = (geometry, kind, tint, at, turn, size) => stuff.part(group, geometry, kind, tint, at, turn, size);
  const paper = paint((pen, random, w, h) => {
    mottle(pen, random, w, h, "#4a2c58", ["#2c1a40", "#6a3c68"], 160, 30, 0.3);
    pen.fillStyle = "#b08858";
    for (let y = 0; y < h; y += 42) for (let x = (y / 42) % 2 ? 21 : 0; x < w; x += 42) { pen.beginPath(); pen.moveTo(x, y - 8); pen.lineTo(x + 5, y); pen.lineTo(x, y + 8); pen.lineTo(x - 5, y); pen.fill(); }
  }, {width: 512, height: 512, repeat: [2, 2]});
  const wall = new THREE.MeshStandardMaterial({map: paper, emissive: 0xffffff, emissiveMap: paper, emissiveIntensity: 0.12, roughness: 0.9});
  const [left, right, foot, head, z] = [-1.2, 1.2, 1.12, 2.8, 7.5];
  for (const [w, h, x, y] of [[3.4, 6, left - 1.7, 2], [3.4, 6, right + 1.7, 2], [2.4, 3, 0, foot - 1.5], [2.4, 3, 0, head + 1.5]]) add(box(w, h, 0.2), wall, 0, [x, y, z]);
  for (const x of [left, right]) add(box(0.14, head - foot + 0.14, 0.34), "wood", 0x8a5a3c, [x, (foot + head) / 2, z]);
  add(box(2.6, 0.14, 0.34), "wood", 0x8a5a3c, [0, head, z]);
  add(box(2.9, 0.12, 0.6), "wood", 0xa8704a, [0, foot - 0.02, z + 0.18]);
  // the two casements, swung into the room
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.position.set(side * 1.18, (foot + head) / 2, z + 0.1);
    leaf.rotation.y = side * 1.25;
    group.add(leaf);
    for (const [w, h, x, y] of [[0.08, 1.6, 0.04, 0], [0.08, 1.6, 0.78, 0], [0.82, 0.08, 0.41, 0.78], [0.82, 0.08, 0.41, -0.78]]) stuff.part(leaf, box(w, h, 0.05), "wood", 0xd8c8b0, [-side * x, y, 0]);
    stuff.part(leaf, new THREE.SphereGeometry(0.035, 10, 8), "chrome", 0xd8a850, [-side * 0.76, -0.1, 0.05]);
  }
  // curtains drawn back, a rod, and what stands on the sill
  const cloth = new THREE.MeshStandardMaterial({color: 0x8a2440, emissive: 0x30081a, roughness: 0.95, side: THREE.DoubleSide});
  for (const side of [-1, 1]) add(surface(30, 16, (u, v) => {
    const waist = 1 - 0.55 * Math.exp(-((v - 0.66) ** 2) * 24);
    return V(side * (1.62 - u * 0.62 * waist), 3.0 - v * 2.3, z + 0.34 + Math.sin(u * 22) * 0.06);
  }), cloth, 0);
  for (const side of [-1, 1]) add(new THREE.TorusGeometry(0.17, 0.03, 8, 20), "chrome", 0xd8a850, [side * 1.45, 1.48, z + 0.34], [Math.PI / 2, 0, 0], [1.4, 0.6, 1]);
  add(new THREE.CylinderGeometry(0.03, 0.03, 3.6, 10), "chrome", 0xc89850, [0, 3.0, z + 0.34], [0, 0, Math.PI / 2]);
  add(new THREE.CylinderGeometry(0.05, 0.055, 0.26, 12), "plastic", 0xf0e0c0, [-0.86, foot + 0.18, z + 0.24]);
  const flame = add(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffc060).multiplyScalar(1.6)}), 0, [-0.86, foot + 0.37, z + 0.24], [0, 0, 0], [1, 1.8, 1]);
  add(new THREE.CylinderGeometry(0.13, 0.09, 0.2, 16), "leaf", 0x2f6a80, [0.86, foot + 0.14, z + 0.2]);
  for (let n = 0; n < 14; n += 1) add(new THREE.SphereGeometry(0.075, 8, 6), "leaf", n % 4 ? 0x3a7a4a : 0xf07890, [0.86 + Math.cos(n * 2.4) * 0.11, foot + 0.3 + (n % 5) * 0.035, z + 0.2 + Math.sin(n * 2.4) * 0.09]);
  for (const [n, tint] of [0x2a6a70, 0xc89048, 0x8a3a50].entries()) add(box(0.34 - n * 0.03, 0.055, 0.24), "plastic", tint, [-0.5, foot + 0.07 + n * 0.057, z + 0.22], [0, n * 0.25 - 0.2, 0]);
  return {group, update(t) { flame.scale.set(1 + Math.sin(t * 11) * 0.12, 1.8 + Math.sin(t * 7.3) * 0.3, 1); }};
}

// a wet roof of its own house near the terrace; its ridge runs toward the terrace, and pigeons sit on it
export function buildRoof(stuff, random, ground) {
  const group = new THREE.Group();
  group.position.set(11, -2.2, 10);
  group.rotation.y = Math.atan2(11, 10);
  const add = (geometry, kind, tint, at, turn, size) => stuff.part(group, geometry, kind, tint, at, turn, size);
  const [long, half, drop] = [7.6, 2.3, 1.55];
  const wet = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.2, metalness: 0.35, side: THREE.DoubleSide});
  // one tile is a half round laid down the slope; rows overlap
  const shape = new THREE.CylinderGeometry(0.13, 0.15, 0.42, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2);
  const across = Math.floor(long / 0.27), down = 8;
  const tiles = new THREE.InstancedMesh(shape, wet, across * down * 2);
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), colour = new THREE.Color();
  const slope = Math.atan2(drop, half);
  let n = 0;
  for (const side of [-1, 1]) for (let row = 0; row < down; row += 1) for (let col = 0; col < across; col += 1) {
    const share = (row + 0.5) / down;
    euler.set((random() - 0.5) * 0.05, 0, -side * (slope - 0.06));
    tiles.setMatrixAt(n, at.compose(V(side * share * half, -share * drop, -long / 2 + 0.14 + col * 0.27), turn.setFromEuler(euler), V(1, 1, 1)));
    tiles.setColorAt(n, colour.set([0x9a4432, 0xb05a38, 0x7a3434, 0x8a4a54, 0x6a6a3c][Math.floor(random() ** 1.4 * 5)]).offsetHSL(0, 0, (random() - 0.5) * 0.08));
    n += 1;
  }
  tiles.castShadow = tiles.receiveShadow = true;
  group.add(tiles);
  for (let z = -long / 2 + 0.2; z < long / 2; z += 0.4) add(new THREE.CylinderGeometry(0.15, 0.17, 0.44, 12), "leaf", 0x6a2c2c, [0, 0.03, z], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) {
    add(tube([V(side * (half + 0.1), -drop - 0.05, -long / 2), V(side * (half + 0.1), -drop - 0.12, long / 2)], 0.11, 10, 4), "chrome", 0x6a8a90, [0, 0, 0]);
    add(surface(1, 1, (u, v) => V(side * u * half, -u * drop - 0.14, mix(-long / 2, long / 2, v))), "matte", 0x4a2420, [0, 0, 0]);
  }
  add(box(0.7, 1.5, 0.55), new THREE.MeshStandardMaterial({map: paintBrick([1, 2]), roughness: 0.85}), 0, [-1.1, -0.2, -2.2]);
  add(box(0.86, 0.12, 0.7), "rock", 0xc8b4a0, [-1.1, 0.6, -2.2]);
  for (const x of [-1.27, -0.93]) add(new THREE.CylinderGeometry(0.09, 0.12, 0.34, 12), "leaf", 0xb0603c, [x, 0.82, -2.2]);
  const below = group.position.y - drop - 0.2 - ground;
  add(box(half * 1.8, below, long - 0.6), new THREE.MeshStandardMaterial({map: paintBrick([4, 4]), roughness: 0.85}), 0, [0, -drop - 0.2 - below / 2, 0]);
  const lit = new THREE.MeshBasicMaterial({color: 0xffb860});
  for (const side of [-1, 1]) for (let z = -2.4; z <= 2.4; z += 1.6) for (let y = -2.7; y > -below; y -= 2.3) {
    add(box(0.04, 0.9, 0.62), lit, 0, [side * (half * 0.9 + 0.01), y, z]);
    add(box(0.12, 0.1, 0.86), "rock", 0xe0d0b8, [side * (half * 0.9 + 0.03), y - 0.52, z]);
  }
  // the pigeons: along the ridge and on the gutter, grey with a green neck and rose feet
  const pigeons = [[0, 0.17, 2.1, 0.25], [0.02, 0.17, 1.1, -2.85], [-0.01, 0.17, 0.2, 2.9], [0, 0.17, -1.5, 0.3], [2.4, -1.44, 1.4, -1.2], [2.4, -1.45, 0.4, 1.9], [-2.4, -1.44, 2.0, 0.3], [-1.1, 1.0, -2.2, -0.4]].map(([x, y, z, facing]) => {
    const bird = new THREE.Group();
    bird.position.set(x, y, z);
    bird.rotation.y = facing;
    group.add(bird);
    const part = (geometry, kind, tint, spot, spin, size, parent = bird) => stuff.part(parent, geometry, kind, tint, spot, spin, size);
    const grey = [0xb0b4c8, 0xd0bcc0, 0x98a0c0, 0xece4dc][Math.floor(random() * 4)];
    part(lump(0.15, 0.008, random, 4), "cloth", grey, [0, 0.06, 0], [0, 0, 0.28], [1.45, 0.95, 0.95]);
    for (const side of [-1, 1]) {
      part(lump(0.12, 0.006, random, 3), "cloth", 0x586080, [-0.05, 0.08, side * 0.095], [0, 0, 0.22], [1.6, 0.62, 0.35]);
      for (const k of [0, 1]) part(box(0.035, 0.03, 0.012), "matte", 0x222434, [-0.1 - k * 0.07, 0.07 - k * 0.03, side * 0.14]);
      part(tube([V(0, -0.02, side * 0.05), V(0.015, -0.13, side * 0.055), V(0.07, -0.14, side * 0.055)], 0.012, 5, 6), "plastic", 0xd86070, [0, 0, 0]);
    }
    part(new THREE.ConeGeometry(0.08, 0.24, 8), "cloth", 0x4c5070, [-0.27, 0.0, 0], [0, 0, 1.9], [1, 1, 0.45]);
    const head = new THREE.Group();
    head.position.set(0.15, 0.17, 0);
    bird.add(head);
    part(new THREE.CylinderGeometry(0.052, 0.085, 0.14, 12), "chrome", 0x3a8a78, [0, 0, 0], [0, 0, -0.35], [1, 1, 1], head);
    part(new THREE.SphereGeometry(0.064, 16, 12), "cloth", grey, [0.035, 0.09, 0], [0, 0, 0], [1.1, 1, 1], head);
    part(new THREE.ConeGeometry(0.018, 0.07, 8), "plastic", 0xe0c0a0, [0.125, 0.08, 0], [0, 0, -1.75], [1, 1, 1], head);
    for (const side of [-1, 1]) part(new THREE.SphereGeometry(0.011, 8, 6), "matte", 0xf08030, [0.07, 0.11, side * 0.056], [0, 0, 0], [1, 1, 1], head);
    return {bird, head, y, phase: random() * 7};
  });
  return {group,
    // a spot given in the roof's own measures, in the world
    world(x, y, z) { group.updateMatrixWorld(); return group.localToWorld(V(x, y, z)); },
    update(t, {beat = 0}) {
      pigeons.forEach(({bird, head, y, phase}, k) => {
        const peck = clamp(Math.sin(t * 1.3 + phase) * 3 - 2);
        head.rotation.z = -peck * 0.9 + Math.sin(t * 2.6 + phase) * 0.08;
        head.position.x = 0.15 + beat * 0.035;
        bird.position.y = y + (k % 3 === 0 ? beat * 0.03 : 0);
      });
    }};
}
