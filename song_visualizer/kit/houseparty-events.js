// The three times the house of `houseparty` does more than dance. `jump`: it leaves the ground and lands one house number
// further. `mix`: its rooms come out like drawers, fly, and build it anew as a wheel, a tower, a ship. `wave`: the sound
// goes out of its window as rings one can see and takes tiles, washing, pigeons and stars along.
import * as THREE from "three";
import {buildPiece, box, cylinder, leafShape, ball} from "./houseparty-shapes.js";
import {PLOT} from "./houseparty-outside.js";
import {PITCH_X, PITCH_Y} from "./houseparty-house.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

// ---------- jump: where the house is, u seconds after the start of an event of `long` seconds ----------
export function jumpAt(u, long) {
  const crouch = smooth(0, 1.6, u) * (1 - smooth(1.6, 2.1, u));
  const push = 1.9, land = long - 4;
  const share = clamp((u - push) / (land - push));
  // up fast, a long hang in slow time, down fast
  const high = share <= 0 || share >= 1 ? 0 : (1 - Math.pow(Math.abs(share * 2 - 1), 3.2)) * 12.5;
  const along = smooth(push + 0.4, land - 0.3, u) * PLOT;
  const after = u - land;
  return {y: high, x: along, squash: crouch * 0.11 + (after > 0 ? Math.exp(-after * 4) * Math.abs(Math.cos(after * 9)) * 0.12 : 0),
    tilt: Math.sin(share * Math.PI * 2) * 0.17,float: share > 0 && share < 1 ? Math.min(1, Math.sin(share * Math.PI) * 1.6) : 0,
    air: high > 0.2, landed: after > 0 ? after : null};
}

// the dust of the jump: it bursts out sideways along the street where the house leaves and where it lands
export function buildDust(seed) {
  const random = buildRandom(seed + 41);
  const material = new THREE.MeshStandardMaterial({color: 0xc8b098, roughness: 1, transparent: true, opacity: 0.5, depthWrite: false});
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), material, 220);
  mesh.frustumCulled = false;
  const puffs = Array.from({length: 220}, (_, n) => ({x: (random() - 0.5) * 22, side: random() - 0.5, speed: 2 + random() * 8, up: random() * 3, size: 0.25 + random() * 0.9, late: random() * 0.25, place: n % 2}));
  const dummy = new THREE.Object3D();
  mesh.draw = (u, long) => {
    const starts = [1.9, long - 4];
    puffs.forEach((puff, n) => {
      const age = (u - starts[puff.place] - puff.late) / 2.2;
      const alive = age > 0 && age < 1;
      const out = alive ? 1 - Math.exp(-age * 3) : 0;
      dummy.position.set(puff.place * PLOT + puff.x * (1 + out * 0.5) + puff.side * puff.speed * out, -3.6 + puff.up * out * 1.3, 0.6 + Math.abs(puff.side) * puff.speed * out);
      dummy.scale.setScalar(alive ? puff.size * (0.4 + out * 1.6) * (1 - age * age) + 0.001 : 0.001);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// ---------- mix: a place for each of the twenty rooms in every form ----------
const FORMS = {
  home: (col, row) => ({x: (col - 1.5) * PITCH_X, y: -3.125 + row * PITCH_Y, z: 0, turn: 0}),
  drawers: (col, row) => ({x: (col - 1.5) * (PITCH_X + 1.1), y: -3.4 + row * (PITCH_Y + 0.7), z: 1.5 + ((col * 3 + row * 5) % 7) * 1.1, turn: 0}),
  wheel: (col, row, index, turn) => {
    const inner = index >= 13;
    const angle = (inner ? (index - 13) / 7 : index / 13) * Math.PI * 2 + (inner ? -turn : turn);
    const r = inner ? 6.3 : 12;
    // high enough that no room of the wheel dips into the ground
    return {x: Math.cos(angle) * r, y: 11.3 + Math.sin(angle) * r - 1.5, z: inner ? 1.4 : 0, turn: angle - Math.PI / 2};
  },
  tower: (col, row, index) => {
    const floor = Math.floor(index / 2), side = index % 2 ? 1 : -1;
    return {x: side * 2.2 + Math.sin(floor * 0.8) * 1.1, y: -3.1 + floor * 3.3, z: 0, turn: 0};
  },
  // a hull of eight and six, a house of four on deck, and two as the mast's flags
  ship: (col, row, index) => {
    const rows = [[7, -1.6], [6, 1.75], [4, 5.1], [2, 8.45], [1, 11.8]];
    let left = index;
    for (const [count, y] of rows) {
      if (left < count) return {x: (left - (count - 1) / 2) * PITCH_X, y, z: 0, turn: 0};
      left -= count;
    }
    return {x: 0, y: 15, z: 0, turn: 0};
  },
};
// [the form, the second it is reached, the second it is left], as shares of the event
const PLAY = [["home", 0, 0.03], ["drawers", 0.12, 0.17], ["wheel", 0.28, 0.44], ["tower", 0.53, 0.63], ["ship", 0.72, 0.84], ["home", 0.95, 1]];

export function mixAt(share, col, row, beats) {
  const index = row * 4 + col;
  // each room goes a little after its neighbour, so they are never one block
  const late = ((index * 7) % 20) / 20 * 0.035;
  const place = (name) => FORMS[name](col, row, (index * 7 + 3) % 20, beats * 0.13);
  let from = PLAY[0], to = PLAY[0], u = 0;
  for (let n = 1; n < PLAY.length; n += 1) {
    const start = PLAY[n - 1][2] + late, end = PLAY[n][1] + late;
    if (share < start) break;
    from = PLAY[n - 1];
    to = PLAY[n];
    u = smooth(start, end, share);
  }
  if (from === to) return place(from[0]);
  const one = place(from[0]), two = place(to[0]);
  const arc = Math.sin(u * Math.PI);
  let turn = two.turn - one.turn;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  return {x: mix(one.x, two.x, u), y: mix(one.y, two.y, u), z: mix(one.z, two.z, u) + arc * (((index * 3) % 5) - 1) * 1.6, turn: one.turn + turn * u};
}

// ---------- wave: rings of sound, and what they take along ----------
export function buildWave(materials, seed, from) {
  const random = buildRandom(seed + 77);
  const group = new THREE.Group();
  const rings = Array.from({length: 9}, (_, n) => {
    const material = new THREE.ShaderMaterial({
      uniforms: {shine: {value: 0}, tint: {value: new THREE.Color([0xff5aa0, 0xffc040, 0x50d8ff][n % 3])}, time: {value: 0}},
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `uniform float time; varying vec3 vNormal_, vView; varying float vTurn;
        void main() {
          vTurn = atan(position.y, position.x);
          vec3 at = position * (1.0 + 0.035 * sin(vTurn * 19.0 + time * 9.0));
          vec4 seen = modelViewMatrix * vec4(at, 1.0);
          vNormal_ = normalMatrix * normal; vView = -seen.xyz;
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `uniform vec3 tint; uniform float shine; varying vec3 vNormal_, vView; varying float vTurn;
        void main() {
          float soft = pow(abs(dot(normalize(vNormal_), normalize(vView))), 1.6);
          gl_FragColor = vec4(tint * shine * soft * (0.75 + 0.25 * sin(vTurn * 7.0)), 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 10, 120), material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const shapes = [
    () => buildPiece(materials).add("matte", box(0.5, 0.07, 0.4, 0.02), 0xc0654a),
    () => buildPiece(materials).add("cloth", box(0.7, 0.75, 0.03, 0.01), 0x4d7fb0),
    () => buildPiece(materials).add("cloth", box(0.55, 0.6, 0.03, 0.01), 0xf4efe2),
    () => buildPiece(materials).add("matte", ball(0.2, 14, 10), 0x9aa4b8, [0, 0, 0], [0, 0, 0], [1.5, 0.9, 0.9]).add("matte", ball(0.11, 12, 8), 0x7a869c, [0.3, 0.14, 0])
      .add("leaf", leafShape(0.55, 0.22).rotateX(Math.PI / 2), 0x6e788a, [0, 0.05, 0.05]).add("leaf", leafShape(0.55, 0.22).rotateX(-Math.PI / 2), 0x6e788a, [0, 0.05, -0.05]),
    () => buildPiece(materials).add("glow", new THREE.OctahedronGeometry(0.16), 0xfff0b0, [0, 0, 0], [0, 0, 0], [0.55, 1.7, 0.55]).add("glow", new THREE.OctahedronGeometry(0.16), 0xfff0b0, [0, 0, 0], [0, 0, Math.PI / 2], [0.55, 1.3, 0.55]),
    () => buildPiece(materials).add("ceramic", cylinder(0.14, 0.11, 0.22, 16), 0xf4efe2),
  ];
  const sources = shapes.map((make) => make().build().children);
  const debris = Array.from({length: 190}, (_, n) => {
    const kind = n % shapes.length;
    const one = new THREE.Group();
    for (const mesh of sources[kind]) one.add(mesh.clone());
    group.add(one);
    const turn = random() * Math.PI * 2;
    return {one, kind, start: random() * 0.55, reach: 5 + random() * 17, turn, up: 1 + random() * 9, spin: [random() * 6 - 3, random() * 6 - 3, random() * 6 - 3], x: (random() - 0.5) * 17, seed: random()};
  });
  return {group,
    // `u` seconds into the event, `long` its length, `beats` the running beat count
    move(u, long, beats, kick) {
      rings.forEach((mesh, n) => {
        const age = ((beats / 2 + n / 9 * 4.5) % 4.5) / 4.5;
        const grown = smooth(0, 1.2, u) * (1 - smooth(long - 1.5, long, u));
        mesh.position.copy(from).add(new THREE.Vector3(age * 6, age * 4, age * 3));
        mesh.scale.setScalar(0.6 + age * age * 34 + age * 6);
        mesh.material.uniforms.shine.value = grown * Math.sin(Math.min(1, age * 1.15) * Math.PI) * (0.75 + kick * 0.7);
        mesh.material.uniforms.time.value = u;
      });
      debris.forEach(({one, kind, start, reach, turn, up, spin, x, seed: own}) => {
        const age = (u - 0.8 - start * long * 0.6) / (long * 0.6);
        one.visible = age > 0 && u < long - 0.2;
        if (!one.visible) return;
        const out = 1 - Math.exp(-age * 2.2);
        const home = smooth(long - 2.2, long - 0.3, u);
        const spot = new THREE.Vector3(x + Math.cos(turn) * out * reach, (kind === 4 ? 17 : 12) + out * up + Math.sin(age * 6 + own * 9) * 0.6, Math.sin(turn) * out * reach * 0.55 + 1);
        spot.lerp(new THREE.Vector3(x, 12.5, -0.5), home);
        one.position.copy(spot);
        one.rotation.set(spin[0] * age * 3, spin[1] * age * 3, spin[2] * age * 3);
        one.scale.setScalar(Math.min(1, age * 6) * (1 - home * 0.8));
      });
    }};
}
