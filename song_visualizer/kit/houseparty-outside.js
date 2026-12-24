// What stands around the cut-open house of `houseparty`: the roof with its tiles and chimneys, the two strips of front
// whose 64 windows are the equalizer, the pipes and roots under the cellar, the street with the neighbours' houses, the
// town up the hill beyond the river, the sky and the moon on its thread.
import * as THREE from "three";
import {ball, box, buildPiece, cylinder, lathe, ring, tube} from "./houseparty-shapes.js";
import {addLeaves, addPot} from "./houseparty-furniture.js";
import {buildRandom, clamp, smooth} from "./song.js";

export const PLOT = 26;            // from one house number to the next
export const EAVES = 13, WIDE = 8.5;

// ---------- the roof: rows of clay tiles, each a little askew, three chimneys and two dormers ----------
export function buildRoof(materials, seed) {
  const random = buildRandom(seed + 5);
  const group = new THREE.Group();
  const piece = buildPiece(materials);
  const half = 10.9, tints = [0xb4533a, 0xa3452f, 0xc0654a, 0x8f3c2c, 0xb85c3c];
  for (let row = 0; row < 9; row += 1) {
    const y = EAVES + 0.2 + row * 0.27, z = 0.28 - row * 0.21;
    for (let n = 0; n < 52; n += 1) {
      const x = -half + (n + (row % 2) * 0.5) * (half / 26) + 0.2;
      piece.add("matte", box(half / 26 - 0.025, 0.055, 0.42, 0.022), tints[Math.floor(random() * tints.length)],
        [x, y + (random() - 0.5) * 0.02, z], [0.9 + (random() - 0.5) * 0.08, (random() - 0.5) * 0.06, (random() - 0.5) * 0.04]);
    }
  }
  piece.add("matte", cylinder(0.11, 0.11, half * 2, 10), 0x7a3426, [0, EAVES + 2.55, -1.64], [0, 0, Math.PI / 2]);
  piece.add("matte", box(half * 2, 0.1, 3.3, 0.02), 0x5a3426, [0, EAVES + 1.3, -2.65], [-0.9, 0, 0]);
  piece.add("metal", cylinder(0.1, 0.1, half * 2 + 0.2, 10, true), 0x7a8a8a, [0, EAVES + 0.09, 0.42], [0, 0, Math.PI / 2]);
  piece.add("plaster", box(half * 2, 0.16, 0.5, 0.04), 0xf0e0c0, [0, EAVES + 0.02, 0.1]);
  for (const x of [-4.3, 4.3]) {
    piece.add("plaster", box(1.3, 1.15, 0.9, 0.05), 0xe8c070, [x, EAVES + 1.0, -0.5]);
    piece.add("glow", box(0.62, 0.66, 0.02, 0.005), 0xffc870, [x, EAVES + 1.0, -0.04]);
    for (const [w, h, dx, dy] of [[0.74, 0.07, 0, 0.36], [0.74, 0.07, 0, -0.36], [0.07, 0.72, 0.34, 0], [0.07, 0.72, -0.34, 0], [0.05, 0.66, 0.06, 0]]) piece.add("wood", box(w, h, 0.07, 0.012), 0xf0e8d8, [x + dx, EAVES + 1.0 + dy, -0.02]);
    for (const side of [-1, 1]) piece.add("matte", box(0.95, 0.1, 1.15, 0.02), 0x8f3c2c, [x + side * 0.38, EAVES + 1.78, -0.5], [0, 0, -side * 0.6]);
  }
  group.add(piece.build());
  const chimneys = [-7.4, -0.9, 6.6].map((x, n) => {
    const one = buildPiece(materials);
    one.add("brick", box(0.82, 1.7 + (n % 2) * 0.4, 0.62, 0.03), 0xffffff, [0, 0.85, 0]);
    one.add("plaster", box(1.0, 0.16, 0.8, 0.04), 0xd8c8b0, [0, 1.78 + (n % 2) * 0.4, 0]);
    for (const sx of [-0.2, 0.2]) one.add("matte", cylinder(0.11, 0.14, 0.45, 14), 0xc0654a, [sx, 2.05 + (n % 2) * 0.4, 0]);
    const mesh = one.build();
    mesh.position.set(x, EAVES + 1.5, -1.6);
    group.add(mesh);
    const puffs = [0, 1, 2, 3].map(() => {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 2), new THREE.MeshBasicMaterial({color: 0xaab4d8, transparent: true, opacity: 0.2, depthWrite: false}));
      group.add(puff);
      return puff;
    });
    return {mesh, puffs, x, n};
  });
  return {group, chimneys, move(m) {
    chimneys.forEach(({mesh, puffs, x, n}) => {
      // each chimney stamps on its own beat and lets out a puff
      const mine = (m.beatIndex + n) % 3 === 0;
      const hop = m.on * (mine ? Math.sin(Math.PI * m.phase) : m.kick * 0.2);
      mesh.scale.set(1 + hop * 0.12, 1 - hop * 0.16 + Math.max(0, hop - 0.5) * 0.5, 1);
      mesh.position.y = EAVES + 1.5 + hop * 0.3;
      mesh.rotation.z = m.on * Math.sin(m.beats * Math.PI + n * 2) * 0.05;
      puffs.forEach((puff, k) => {
        const age = ((m.beats + k + n * 0.4) % 4) / 4;
        puff.position.set(x + age * age * 1.4 + Math.sin(k * 3 + age * 5) * 0.15, EAVES + 3.9 + age * 2.6, -1.6);
        puff.scale.setScalar(0.3 + age * 1.3);
        puff.material.opacity = 0.24 * Math.min(1, age * 6) * (1 - age);
      });
    });
  }};
}

// ---------- the two strips of front: 64 windows with shutters, one for each band of the song ----------
export function buildFronts(materials) {
  const group = new THREE.Group();
  const sides = [-1, 1].map((side) => {
    const one = new THREE.Group();
    const piece = buildPiece(materials);
    const x = side * (WIDE + 1.2);
    piece.add("plaster", box(2.4, 16.35, 3.2, 0.03), 0xe6b455, [x, 4.9, -1.6]);
    for (let row = 0; row <= 5; row += 1) piece.add("plaster", box(2.55, 0.2, 0.2, 0.05), 0xf4dca0, [x, -3.2 + row * 3.25, 0.04]);
    for (let n = 0; n < 26; n += 1) piece.add("plaster", box(0.34, 0.36, 0.09, 0.03), n % 2 ? 0xf0d490 : 0xd8a850, [x + side * 1.04, -3.0 + n * 0.62, 0.035]);
    piece.add("metal", cylinder(0.075, 0.075, 16.2, 10), 0x6a7a72, [side * (WIDE + 2.52), 4.9, 0.1]);
    for (let row = 0; row < 16; row += 1) for (let col = 0; col < 2; col += 1) {
      const px = x + (col - 0.5) * 1.05, py = -2.65 + row * 0.98;
      piece.add("plaster", box(0.66, 0.09, 0.2, 0.025), 0xfff0c8, [px, py - 0.37, 0.07]);
      piece.add("plaster", box(0.6, 0.08, 0.1, 0.025), 0xfff0c8, [px, py + 0.37, 0.04]);
      piece.add("matte", box(0.5, 0.66, 0.02, 0.004), 0x1a2038, [px, py, 0.008]);
    }
    one.add(piece.build());
    group.add(one);
    return one;
  });
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.44, 0.6), new THREE.MeshBasicMaterial({toneMapped: false}), 64);
  const bars = buildPiece(materials);
  // the upright ends at the rail, so no window shows a cross
  bars.add("wood", box(0.03, 0.38, 0.02, 0.004), 0xf4ead8, [0, -0.11, 0]);
  bars.add("wood", box(0.44, 0.03, 0.02, 0.004), 0xf4ead8, [0, 0.08, 0]);
  const barShape = bars.build().children[0];
  const barMesh = new THREE.InstancedMesh(barShape.geometry, materials.wood, 64);
  const flapPiece = buildPiece(materials);
  flapPiece.add("wood", box(0.22, 0.66, 0.035, 0.008), 0x3f7a5a, [0.11, 0, 0]);
  for (let n = 0; n < 6; n += 1) flapPiece.add("wood", box(0.17, 0.035, 0.02, 0.006), 0x57987a, [0.11, -0.24 + n * 0.096, 0.024], [0.5, 0, 0]);
  const flapShape = flapPiece.build().children[0];
  const flaps = new THREE.InstancedMesh(flapShape.geometry, materials.wood, 128);
  flaps.castShadow = true;
  group.add(panes, barMesh, flaps);
  panes.frustumCulled = barMesh.frustumCulled = flaps.frustumCulled = false;
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  return {group, sides, move(m, spread = 0) {
    sides.forEach((one, k) => { one.position.x = (k ? 1 : -1) * spread; });
    for (let n = 0; n < 64; n += 1) {
      // the low bands at the foot, the high ones under the roof, left and right in turn
      const row = Math.floor(n / 4), col = n % 4, side = col < 2 ? -1 : 1;
      const share = (row * 4 + (col % 2 ? 2 : 0) + (side > 0 ? 1 : 0)) / 63;
      const level = m.on * smooth(0.08, 0.66, m.band(share));
      const px = side * (WIDE + 1.2 + spread / 1) + ((col % 2) - 0.5) * 1.05, py = -2.65 + row * 0.98 + level * 0.14;
      dummy.position.set(px, py, 0.03);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      panes.setMatrixAt(n, dummy.matrix);
      colour.setHSL(0.02 + share * 0.62, 0.95, 0.03 + level * level * 0.7).multiplyScalar(1 + level * 0.8);
      panes.setColorAt(n, colour);
      dummy.position.z = 0.045;
      dummy.updateMatrix();
      barMesh.setMatrixAt(n, dummy.matrix);
      for (const hand of [0, 1]) {
        dummy.position.set(px + (hand ? 0.25 : -0.25), py, 0.08);
        // a shutter swings on its hinge as far as its band is loud
        dummy.rotation.set(0, hand ? -0.15 - (1 - level) * 2.6 : Math.PI + 0.15 + (1 - level) * 2.6, 0);
        dummy.updateMatrix();
        flaps.setMatrixAt(n * 2 + hand, dummy.matrix);
      }
    }
    for (const one of [panes, barMesh, flaps]) one.instanceMatrix.needsUpdate = true;
    panes.instanceColor.needsUpdate = true;
  }};
}

// ---------- what hangs under the house when it leaves the ground ----------
export function buildRoots(materials, seed) {
  const random = buildRandom(seed + 9);
  const piece = buildPiece(materials);
  piece.add("brick", box(21.6, 0.5, 3.2, 0.05), 0x9a8070, [0, -3.55, -1.6]);
  for (let n = 0; n < 34; n += 1) {
    const x = -10.4 + n * 0.63 + random() * 0.3, z = -0.2 - random() * 2.6, long = 1.2 + random() * 2.6;
    const way = [[x, -3.7, z], [x + (random() - 0.5) * 0.7, -3.7 - long * 0.45, z + (random() - 0.5) * 0.5], [x + (random() - 0.5) * 1.5, -3.7 - long, z + (random() - 0.5) * 0.8]];
    piece.add("wood", tube(way, 0.05 + random() * 0.05, 6, 12), 0x8a6a48);
    for (let k = 0; k < 3; k += 1) piece.add("wood", tube([way[1], [way[1][0] + (random() - 0.5), way[1][1] - 0.3 - random() * 0.5, way[1][2]], [way[1][0] + (random() - 0.5) * 1.4, way[1][1] - 0.7 - random(), way[1][2]]], 0.016, 4, 8), 0x7a5a3c);
    if (n % 2) piece.add("matte", new THREE.DodecahedronGeometry(0.16 + random() * 0.26, 0), 0x5a4434, [x, -3.85 - random() * 0.35, z], [random() * 6, random() * 6, 0]);
  }
  for (const [x, tint] of [[-6.2, 0x3a8a7a], [1.4, 0xc4764a], [7.1, 0x8a8a92]]) {
    piece.add("metal", tube([[x, -3.6, -0.5], [x, -4.9, -0.4], [x + 0.9, -5.3, -0.4], [x + 1.1, -6.3, -0.6]], 0.17, 12, 40), tint);
    piece.add("metal", ring(0.19, 0.05), 0x55555c, [x, -4.5, -0.43], [Math.PI / 2, 0, 0]);
    piece.add("metal", ring(0.19, 0.05), 0x55555c, [x + 1.1, -6.3, -0.6], [Math.PI / 2, 0, 0]);
  }
  const group = piece.build();
  group.visible = false;
  return group;
}

// ---------- a neighbour's house, seen from the street: plaster, windows, a shop below, a roof ----------
function buildNeighbour(materials, random, tint, high) {
  const piece = buildPiece(materials);
  piece.add("plaster", box(10.2, high, 3.4, 0.05), tint, [0, high / 2, -1.8]);
  piece.add("brick", box(10.3, 3.4, 3.5, 0.05), 0x8a6a5c, [0, -1.7, -1.82]);
  const floors = Math.floor((high - 3.4) / 2.9);
  for (let row = 0; row <= floors; row += 1) piece.add("plaster", box(10.4, 0.2, 0.3, 0.05), 0xf0e4cc, [0, 3.3 + row * 2.9 - 0.2, -0.02]);
  for (let row = 0; row < floors; row += 1) for (let col = 0; col < 3; col += 1) {
    const x = -2.9 + col * 2.9, y = 4.6 + row * 2.9, lit = random();
    piece.add("glow", box(1.05, 1.55, 0.02, 0.004), lit < 0.45 ? [0xffc060, 0xff9a50, 0xffe0a0][Math.floor(lit * 100) % 3] : 0x1c2848, [x, y, -0.09]);
    for (const [w, h, dx, dy] of [[1.3, 0.14, 0, 0.84], [1.36, 0.14, 0, -0.84], [0.12, 1.6, 0.6, 0], [0.12, 1.6, -0.6, 0], [0.07, 1.02, 0, -0.26], [1.1, 0.07, 0, 0.25]]) {
      piece.add("plaster", box(w, h, 0.2, 0.03), 0xf4ead4, [x + dx, y + dy, -0.04]);
    }
    if ((row + col) % 4 === 0) { addPot(piece, [x, y - 0.76, 0.12], 0.13); addLeaves(piece, random, 8, 0.3, 0.3, 0x4f8c3c, [x, y - 0.55, 0.12]); }
  }
  for (let col = 0; col < 2; col += 1) {
    const x = -2.4 + col * 4.8;
    piece.add("glow", box(3.2, 2.0, 0.02, 0.004), col % 2 ? 0x3a4a70 : 0xd8985a, [x, 1.35, -0.08]);
    for (let n = 0; n < 4; n += 1) piece.add("wood", box(0.1, 2.1, 0.12, 0.02), 0x3a5a4a, [x - 1.6 + n * 1.066, 1.35, -0.02]);
    piece.add("wood", box(3.4, 0.12, 0.14, 0.03), 0x3a5a4a, [x, 2.4, -0.02]);
    for (let n = 0; n < 12; n += 1) piece.add("cloth", box(0.29, 0.06, 0.9, 0.02), n % 2 ? 0xf0e4cc : [0xc0453a, 0x3d6f9e, 0x567a50, 0xe7a040][col], [x - 1.6 + n * 0.29, 2.66, 0.34], [0.4, 0, 0]);
  }
  for (let row = 0; row < 7; row += 1) piece.add("matte", box(10.5, 0.09, 0.5, 0.04), row % 2 ? 0x8f3c2c : 0xa3452f, [0, high + 0.12 + row * 0.27, 0.15 - row * 0.24], [0.85, 0, 0]);
  piece.add("matte", box(10.2, 0.1, 2.6, 0.02), 0x5a3426, [0, high + 0.95, -2.5], [-0.75, 0, 0]);
  for (const x of [-3, 2.6]) {
    piece.add("brick", box(0.75, 1.5, 0.6, 0.03), 0xffffff, [x, high + 2.3, -1.6]);
    piece.add("matte", cylinder(0.1, 0.13, 0.4, 10), 0xc0654a, [x, high + 3.2, -1.6]);
  }
  return piece.build();
}

export function buildStreet(materials, seed) {
  const random = buildRandom(seed + 21);
  const group = new THREE.Group();
  // two narrow houses on every lot; the lot one number to the right stands empty: there the house lands
  const tints = [0xc8785a, 0xf0e0c0, 0x9ab4a0, 0xd8a0a0, 0x8a9ac0, 0xe8c070, 0xa890b8, 0xb8c890];
  const highs = [12.4, 14.8, 11.2, 15.6, 13.2, 11.8, 14.2, 12.6];
  const houses = [-2, -1, 2, 3].flatMap((place) => [-5.35, 5.35].map((side) => place * PLOT + side)).map((x, order) => {
    const one = buildNeighbour(materials, random, tints[order], highs[order]);
    one.position.x = x;
    group.add(one);
    return {one, order};
  });
  const ground = buildPiece(materials);
  // the cut through the earth in front of the cellars, the yard behind, and cobbles along the foot of the cut
  ground.add("matte", box(420, 0.6, 164, 0), 0x4a382c, [13, -4.15, 60]);
  ground.add("matte", box(420, 0.3, 18, 0), 0x3a4434, [13, -0.45, -12.5]);
  for (let row = 0; row < 9; row += 1) for (let n = 0; n < 150; n += 1) {
    ground.add("matte", box(0.4, 0.16, 0.34, 0.07), [0x6a6464, 0x7a7070, 0x5a5458, 0x74665c][Math.floor(random() * 4)],
      [-26 + n * 0.52 + (row % 2) * 0.24 + (random() - 0.5) * 0.06, -3.84 + random() * 0.03, 1.2 + row * 0.44], [0, (random() - 0.5) * 0.25, 0]);
  }
  for (let n = 0; n < 260; n += 1) ground.add("matte", new THREE.DodecahedronGeometry(0.07 + random() * 0.16, 0), [0x5a4434, 0x7a6450, 0x3a2c20][n % 3], [-30 + random() * 90, -3.8, 0.2 + random() * 0.9], [random() * 6, random() * 6, 0]);
  for (let n = 0; n < 240; n += 1) addLeaves(ground, random, 3, 0.16, 0.2 + random() * 0.18, 0x4f8c3c, [-30 + random() * 90, -3.85, 0.1 + random() * 0.7]);
  for (const x of [-12.6, 12.6, 39, -39]) {
    ground.add("metal", lathe([[0.001, 0], [0.22, 0.02], [0.1, 0.25], [0.07, 3.5], [0.11, 3.6], [0.001, 3.62]], 12), 0x2a3a3a, [x, -3.85, 1.6]);
    ground.add("glow", ball(0.2, 16, 12), 0xffd080, [x, -0.02, 1.6], [0, 0, 0], [1, 1.25, 1]);
    ground.add("metal", new THREE.ConeGeometry(0.34, 0.26, 12), 0x2a3a3a, [x, 0.32, 1.6]);
  }
  group.add(ground.build());
  // the light of the party spills out of the rooms onto the cobbles, each pool with its own band
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying vec3 vColour;
      void main() { vUv = uv; vColour = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vColour;
      void main() { float soft = max(1.0 - length(vUv - 0.5) * 2.0, 0.0); gl_FragColor = vec4(vColour * soft * soft, 1.0); }`,
  }), 46);
  pools.frustumCulled = false;
  group.add(pools);
  const places = Array.from({length: 46}, (_, n) => ({x: -23 + (n % 23) * 2.1 + random() * 1.2, z: (n < 23 ? 2.2 : 6.5) + random() * 2.4, size: 2.6 + random() * 2.6, hue: (n * 0.13 + random() * 0.08) % 1}));
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  return {group, houses, glow(m, much, x) {
    places.forEach((place, n) => {
      const level = m.band(((n * 7) % 46) / 45);
      dummy.position.set(place.x + x, -3.66, place.z);
      dummy.scale.set(place.size * (1 + level * 0.3), 1, place.size * 0.8);
      dummy.updateMatrix();
      pools.setMatrixAt(n, dummy.matrix);
      pools.setColorAt(n, colour.setHSL(place.hue, 0.9, 0.5).multiplyScalar(much * (0.06 + level * 0.3 + m.beat * 0.07)));
    });
    pools.instanceMatrix.needsUpdate = true;
    pools.instanceColor.needsUpdate = true;
  }, move(u, t) {
    // `u`: seconds since the house landed, or null; the neighbours jump one after the other, as piano keys
    houses.forEach(({one, order}) => {
      // and they go on, one after the other, until the event is over
      const since = u === null ? -1 : u - order * 0.2;
      const share = since < 0 ? 0 : clamp((since % 1.6) / 0.8);
      one.position.y = Math.sin(Math.PI * share) * 7.5;
      one.scale.y = 1 - (share > 0 && share < 1 ? 0.12 * Math.cos(share * Math.PI * 2) : 0);
    });
  }};
}

// ---------- the town: rows of small houses up the hill beyond the river ----------
export function buildTown(seed) {
  const random = buildRandom(seed + 33);
  const shape = (() => {
    const walls = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
    const gable = new THREE.CylinderGeometry(0.01, 0.74, 0.55, 4, 1).rotateY(Math.PI / 4).translate(0, 1.27, 0).toNonIndexed();
    const all = new THREE.BufferGeometry();
    for (const name of ["position", "normal"]) {
      const list = new Float32Array(walls.attributes[name].array.length + gable.attributes[name].array.length);
      list.set(walls.attributes[name].array);
      list.set(gable.attributes[name].array, walls.attributes[name].array.length);
      all.setAttribute(name, new THREE.BufferAttribute(list, 3));
    }
    return all;
  })();
  const COUNT = 900;
  const uniforms = {reach: {value: 0}, time: {value: 0}, beat: {value: 0}, morning: {value: 0}, haze: {value: new THREE.Color(0x35508a)}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `uniform float reach, time, beat; varying vec3 vLocal, vNormal_, vColour, vAt; varying float vSeed, vWoken;
      void main() {
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec3 foot = instanceMatrix[3].xyz;
        float far = distance(foot.xz, vec2(0.0));
        vWoken = smoothstep(far - 4.0, far + 4.0, reach);
        vec4 at = instanceMatrix * vec4(position, 1.0);
        // once the sound has passed, the house swings and hops with it
        at.x += vWoken * sin(time * 8.9 + far * 0.2) * position.y * 0.55 * (0.3 + beat);
        at.y += vWoken * beat * 1.1;
        vLocal = position * size; vNormal_ = normalize(mat3(instanceMatrix) * (normal / (size * size)));
        vColour = instanceColor; vSeed = float(gl_InstanceID); vAt = at.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * at;
      }`,
    fragmentShader: `uniform vec3 haze; uniform float morning, time; varying vec3 vLocal, vNormal_, vColour, vAt; varying float vSeed, vWoken;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 n = normalize(vNormal_);
        float roof = step(0.25, n.y);
        float light = 0.34 + max(dot(n, normalize(vec3(-0.5, 0.6, 0.6))), 0.0) * 0.75;
        vec3 colour = mix(vColour, vec3(0.34, 0.11, 0.09) + vColour * 0.12, roof) * light * mix(vec3(0.55, 0.65, 1.0), vec3(1.25, 1.0, 0.8), morning);
        float across = abs(n.x) > 0.5 ? vLocal.z : vLocal.x;
        vec2 cell = vec2(across * 0.85, vLocal.y * 0.8);
        vec2 f = fract(cell);
        float pane = step(0.3, f.x) * step(f.x, 0.72) * step(0.25, f.y) * step(f.y, 0.75) * (1.0 - roof);
        float lit = step(chance(floor(cell) + vSeed), mix(0.2, 0.92, vWoken) * (1.0 - morning * 0.8));
        vec3 warm = mix(vec3(1.0, 0.68, 0.28), vec3(1.0, 0.45, 0.55), step(0.62, chance(vec2(vSeed, 3.0))) * vWoken);
        warm = mix(warm, vec3(0.4, 0.85, 1.0), step(0.8, chance(vec2(vSeed, 9.0))) * vWoken);
        colour = mix(colour, mix(vec3(0.03, 0.05, 0.12), warm * (1.0 + vWoken * 0.5), lit), pane);
        float away = length(vAt.xz);
        colour = mix(colour, haze, smoothstep(40.0, 190.0, away) * 0.72);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(shape, material, COUNT);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  const hill = (x, z) => -3.9 + Math.max(0, -z - 46) * 0.2 + Math.sin(x * 0.045) * 2.2 * smooth(46, 90, -z) + Math.sin(x * 0.11 + z * 0.07) * 1.1 * smooth(46, 70, -z);
  let count = 0;
  for (let row = 0; row < 26 && count < COUNT; row += 1) {
    // two rows of roofs on this side of the river, the rest up the far hill
    const z = row < 2 ? -22 - row * 6 : -47 - (row - 2) * 4.6;
    for (let x = -140; x < 150 && count < COUNT; x += 4.2 + random() * 3.4) {
      if (random() < 0.12) continue;
      dummy.position.set(x + random(), hill(x, z) - 0.3, z + (random() - 0.5) * 2.4);
      dummy.rotation.set(0, (random() - 0.5) * 0.6, 0);
      dummy.scale.set(2.2 + random() * 2.0, row < 2 ? 3.4 + random() * 3.2 : 2.6 + random() * 3.6, 2.2 + random() * 1.4);
      dummy.updateMatrix();
      mesh.setMatrixAt(count, dummy.matrix);
      mesh.setColorAt(count, colour.setHSL([0.09, 0.02, 0.58, 0.13, 0.95, 0.4][Math.floor(random() * 6)], 0.38, 0.42 + random() * 0.22));
      count += 1;
    }
  }
  mesh.count = count;
  mesh.frustumCulled = false;
  // the hill under them, and the river between
  const land = new THREE.PlaneGeometry(420, 200, 140, 80).rotateX(-Math.PI / 2).translate(10, 0, -121);
  const spot = land.attributes.position;
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n), z = spot.getZ(n);
    spot.setY(n, z > -34 ? -3.9 : z > -45 ? -5.4 : hill(x, z) - 0.35);
  }
  land.computeVertexNormals();
  const soil = new THREE.Mesh(land, new THREE.MeshStandardMaterial({color: 0x24402e, roughness: 1}));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 12).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform float time, reach, morning; varying vec3 vAt;
      void main() {
        float ripple = sin(vAt.x * 1.7 + sin(vAt.z * 2.3 + time * 1.4) * 2.0 + time * 2.0) * sin(vAt.z * 3.1 - time * 1.7);
        float column = fract(sin(floor(vAt.x * 0.45) * 91.7) * 4375.3);
        vec3 colour = mix(vec3(0.008, 0.02, 0.07), vec3(0.2, 0.17, 0.28), morning);
        colour += mix(vec3(1.0, 0.65, 0.3), vec3(1.0, 0.4, 0.7), step(0.6, column)) * smoothstep(0.7, 1.0, ripple) * step(0.72, column) * (0.12 + 0.5 * smoothstep(30.0, 50.0, reach));
        colour += vec3(0.04, 0.08, 0.18) * smoothstep(0.75, 1.0, ripple);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  water.position.set(10, -4.6, -39.5);
  const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, flatShading: true}), 700);
  for (let n = 0; n < 700; n += 1) {
    const x = -130 + random() * 280, z = n < 150 ? -14 - random() * 18 : -46 - random() * 110, r = 0.8 + random() * 1.3;
    dummy.position.set(x, (z > -34 ? -3.9 : hill(x, z) - 0.3) + r * 0.6, z);
    dummy.rotation.set(random() * 3, random() * 3, 0);
    dummy.scale.set(r, r * (0.8 + random() * 0.6), r);
    dummy.updateMatrix();
    trees.setMatrixAt(n, dummy.matrix);
    trees.setColorAt(n, colour.setHSL(0.3 + random() * 0.12, 0.35, 0.12 + random() * 0.1));
  }
  trees.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh, soil, water, trees);
  return {group, move(t, reach, beat, morning) {
    uniforms.time.value = t;
    uniforms.reach.value = reach;
    uniforms.beat.value = beat;
    uniforms.morning.value = morning;
    uniforms.haze.value.setHex(0x35508a).lerp(colour.setHex(0xe8a890), morning);
  }};
}

// ---------- the sky and the moon on its thread ----------
export function buildSky() {
  const uniforms = {morning: {value: 0}, party: {value: 0}, time: {value: 0}, quiet: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float morning, party, time, quiet; varying vec3 vDir;
      float chance(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float grain(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(chance(i), chance(i + vec3(1,0,0)), f.x), mix(chance(i + vec3(0,1,0)), chance(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(chance(i + vec3(0,0,1)), chance(i + vec3(1,0,1)), f.x), mix(chance(i + vec3(0,1,1)), chance(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 low = mix(vec3(0.3, 0.3, 0.55), vec3(0.62, 0.28, 0.55), party * 0.8);
        vec3 colour = mix(low, vec3(0.09, 0.19, 0.46), smoothstep(-0.02, 0.22, h));
        colour = mix(colour, vec3(0.03, 0.06, 0.22), smoothstep(0.2, 0.75, h));
        vec3 dawn = mix(vec3(1.0, 0.62, 0.42), vec3(0.45, 0.62, 0.85), smoothstep(-0.02, 0.45, h));
        colour = mix(colour, dawn, morning);
        float cloud = smoothstep(0.55, 0.82, grain(d * vec3(3.0, 11.0, 3.0) + time * 0.008) * 0.65 + grain(d * vec3(9.0, 26.0, 9.0)) * 0.35) * smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.3, 0.6, h));
        colour = mix(colour, mix(vec3(0.24, 0.26, 0.5) + vec3(0.2, 0.02, 0.1) * party, vec3(1.0, 0.75, 0.65), morning), cloud * 0.55);
        vec3 cell = d * 120.0;
        float spark = chance(floor(cell));
        colour += vec3(0.8, 0.88, 1.0) * step(0.982, spark) * smoothstep(0.36, 0.05, length(fract(cell) - 0.5)) * (0.5 + 0.5 * sin(time * 2.6 + spark * 900.0)) * smoothstep(0.05, 0.25, h) * (1.0 - morning) * (1.0 - cloud);
        colour *= 1.0 - quiet * 0.28;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), material);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  const face = new THREE.ShaderMaterial({
    uniforms: {glow: {value: 1}},
    vertexShader: "varying vec3 vAt, vNormal_; void main() { vAt = position; vNormal_ = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float glow; varying vec3 vAt, vNormal_;
      float chance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float grain(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(chance(i), chance(i + vec3(1,0,0)), f.x), mix(chance(i + vec3(0,1,0)), chance(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(chance(i + vec3(0,0,1)), chance(i + vec3(1,0,1)), f.x), mix(chance(i + vec3(0,1,1)), chance(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        float seas = smoothstep(0.45, 0.66, grain(vAt * 1.3 + 3.0) * 0.7 + grain(vAt * 3.1) * 0.3);
        float pits = grain(vAt * 6.0) - 0.5;
        float edge = pow(clamp(vNormal_.z, 0.0, 1.0), 0.45);
        gl_FragColor = vec4(vec3(0.97, 0.93, 0.8) * (0.86 - 0.3 * seas + 0.25 * pits) * (0.55 + 0.45 * edge) * glow, 1.0);
      }`,
  });
  const moon = new THREE.Group();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1.9, 40, 28), face);
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 80, 6).translate(0, 40, 0), new THREE.MeshBasicMaterial({color: 0xb8b0a0}));
  const knot = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 16), new THREE.MeshBasicMaterial({color: 0xb8b0a0}));
  moon.add(globe, thread, knot);
  return {dome, moon, move(t, {morning, party, quiet, at, stretch, swing}) {
    uniforms.time.value = t;
    uniforms.morning.value = morning;
    uniforms.party.value = party;
    uniforms.quiet.value = quiet;
    // the thread hangs from far above: the moon swings on it and pulls long when it holds the note
    const long = 40;
    moon.position.set(at.x + Math.sin(swing) * long, at.y + (1 - Math.cos(swing)) * long, at.z);
    moon.rotation.z = swing;
    globe.scale.set(1 - stretch * 0.22, 1 + stretch * 0.55, 1 - stretch * 0.22);
    globe.position.y = -stretch * 1.0;
    thread.position.y = 1.9 + stretch * 0.05;
    knot.position.y = 1.95 + stretch * 0.05;
    face.uniforms.glow.value = 1 - morning * 0.35;
    dome.position.set(at.x, 0, 0);
  }};
}
