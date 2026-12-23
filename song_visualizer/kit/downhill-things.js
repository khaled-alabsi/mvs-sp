// What moves on the hill of the effect `downhill` besides the car: chickens, melons and hats that fly up, the guests, the geese, the cloud,
// the train, the boat and the haystack of the jump, the avalanche of everything loose with its arches, and the rivers, the sliding houses and
// the falling lakes of the tipping land.
import * as THREE from "three";
import {groundAt, HALF_ROAD} from "./downhill-course.js";
import {ball, bar, box, buildBin, can, lamp, lathe, loft, matte, metal, picture, ring, tube} from "./pinball-shapes.js";
import {clamp, mix, smooth} from "./song.js";

const make = (build) => {
  const bin = buildBin();
  build((geometry, material, spot) => bin.add(geometry, material, spot));
  return bin.finish(new THREE.Group());
};

// ---- what flies up on the snare ----
const chickenShape = () => {
  const bird = new THREE.Group();
  const white = matte(0xfbf3e4, {roughness: 0.8});
  const red = matte(0xd8262a);
  const yellow = matte(0xf2b01c);
  bird.add(make((add) => {
    add(ball(0.34, 18, 14), white, {sy: 0.85, sz: 1.2});
    add(ball(0.18, 14, 10), white, {y: 0.36, z: 0.34});
    add(can(0.001, 0.07, 0.18, 8), yellow, {y: 0.34, z: 0.56, rx: Math.PI / 2});
    for (const z of [0.27, 0.36, 0.44]) add(ball(0.06, 8, 6), red, {y: 0.55, z});
    add(ball(0.05, 8, 6), red, {y: 0.22, z: 0.47, sy: 1.5});
    for (const x of [-0.12, 0.12]) add(ball(0.028, 8, 6), matte(0x101014), {x, y: 0.41, z: 0.46});
    for (const turn of [-0.4, 0, 0.4]) add(ball(0.1, 8, 6), white, {x: turn * 0.35, y: 0.22, z: -0.42, sy: 2.2, sz: 0.6, rx: -0.7, rz: -turn});
    for (const x of [-0.12, 0.12]) { add(bar([x, -0.25, 0], [x, -0.48, 0.04], 0.022), yellow); add(bar([x, -0.48, 0.04], [x, -0.48, 0.18], 0.018), yellow); }
  }));
  bird.userData.wings = [-1, 1].map((half) => {
    const wing = make((add) => { for (let n = 0; n < 4; n += 1) add(ball(0.16, 10, 8), white, {x: half * (0.14 + n * 0.09), z: -n * 0.05, sy: 0.18, sz: 1 - n * 0.14}); });
    wing.position.set(half * 0.26, 0.08, 0);
    bird.add(wing);
    return wing;
  });
  return bird;
};
// a watermelon: one smooth long body, its dark stripes painted into the rind with ragged edges, and a curled stem
const melonShape = () => {
  const skin = new THREE.SphereGeometry(0.42, 72, 48).rotateX(Math.PI / 2);
  const spots = skin.attributes.position;
  const tints = [];
  const [pale, dark, colour] = [new THREE.Color(0x67b23c), new THREE.Color(0x1c4a1c), new THREE.Color()];
  for (let number = 0; number < spots.count; number += 1) {
    const [x, y, z] = [spots.getX(number), spots.getY(number), spots.getZ(number)];
    const wave = Math.sin(Math.atan2(y, x) * 9 + Math.sin(z * 34) * 0.7 + Math.sin(z * 71) * 0.35);
    colour.copy(pale).lerp(dark, THREE.MathUtils.smoothstep(wave, -0.15, 0.35));
    tints.push(colour.r, colour.g, colour.b);
  }
  skin.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
  const own = make((add) => add(tube([[0, 0, 0.52], [0.02, 0.07, 0.6], [0.08, 0.08, 0.62]], 0.022, {sides: 6}), matte(0x8a7a3a)));
  const body = new THREE.Mesh(skin, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.38}));
  body.scale.z = 1.25;
  body.castShadow = true;
  own.add(body);
  return own;
};
const hatShape = () => make((add) => {
  const straw = matte(0xe8c060, {roughness: 0.85});
  add(lathe([[0.001, 0.34], [0.2, 0.33], [0.27, 0.24], [0.28, 0.02], [0.52, 0], [0.55, 0.03], [0.001, 0.02]], 28), straw);
  add(ring(0.285, 0.04, 28, 8), matte(0x2a58b0), {y: 0.08, rx: Math.PI / 2});
  add(ball(0.08, 10, 8), matte(0xe8436a), {x: 0.28, y: 0.1});
});

export function buildFlyers(course, song) {
  const group = new THREE.Group();
  const hits = song.pickHits(song.snares, 0.7, 0.3).filter(({t}) => t > 1 && t < song.seconds - 8);
  const kinds = [chickenShape, melonShape, hatShape];
  const pool = kinds.map((shape) => Array.from({length: 4}, () => { const own = shape(); group.add(own); return own; }));
  group.show = (t) => {
    for (const list of pool) for (const own of list) own.visible = false;
    hits.forEach((hit, number) => {
      const age = t - hit.t;
      if (age < -0.02 || age > 1.7) return;
      const kind = number % 3;
      const own = pool[kind][Math.floor(number / 3) % 4];
      const half = number % 2 ? 1 : -1;
      const s = course.wayAt(hit.t) + 11 + (number % 4) * 2.5 + age * 4;
      const off = half * (3.9 + (number % 5) * 0.45 + age * 1.3);
      course.spot(s, off, 0.5 + age * (6.4 + hit.s * 2) - age * age * 4.6, own.position);
      own.visible = true;
      own.scale.setScalar(1.15);
      if (kind === 0) {
        own.rotation.set(Math.sin(age * 9) * 0.3, half * -1.2 + age * 2, Math.sin(age * 7) * 0.3);
        own.userData.wings.forEach((wing, side) => { wing.rotation.z = (side ? 1 : -1) * Math.sin(age * 34) * 1.1; });
      } else own.rotation.set(age * 6 + number, age * 2, age * 4 * half);
    });
  };
  return group;
}

// ---- guests: no face is drawn, hats and heads turned down ----
const goatShape = () => {
  const group = new THREE.Group();
  const coat = matte(0xf0e6d4, {roughness: 0.9});
  const dark = matte(0x6a4a34, {roughness: 0.9});
  const horn = matte(0xc8b088, {roughness: 0.5});
  const stone = matte(0xa89478, {roughness: 0.95, flatShading: true});
  group.add(make((add) => {
    for (let number = 0; number < 26; number += 1) add(new THREE.DodecahedronGeometry(0.34 + (number % 3) * 0.06, 0), stone, {x: ((number % 9) - 4) * 0.5, y: 0.25 + Math.floor(number / 9) * 0.45, z: (number % 2) * 0.08, rx: number, ry: number * 2});
    add(ball(0.45, 16, 12), coat, {y: 2.2, sx: 1.5, sz: 0.8});
    add(ball(0.3, 12, 10), dark, {x: -0.3, y: 2.35, sz: 1.3, sy: 0.9});
    for (const x of [-0.45, 0.4]) for (const z of [-0.2, 0.2]) add(bar([x, 2.0, z], [x + 0.03, 1.38, z], 0.07), coat);
    add(bar([-0.66, 2.4, 0], [-0.85, 2.65, 0], 0.07), coat);
  }));
  const neck = make((add) => {
    add(bar([0, 0, 0], [0.34, -0.5, 0], 0.13), coat);
    add(ball(0.19, 14, 10), coat, {x: 0.42, y: -0.62, sy: 0.85, sz: 0.85});
    add(ball(0.11, 10, 8), dark, {x: 0.54, y: -0.73, sx: 1.2});
    for (const z of [-0.1, 0.1]) {
      add(tube([[0.38, -0.46, z], [0.24, -0.26, z * 1.6], [0.04, -0.3, z * 2]], 0.035, {sides: 6}), horn);
      add(ball(0.08, 8, 6), coat, {x: 0.3, y: -0.6, z: z * 2.3, sx: 0.7, sy: 1.5, rx: z * 6});
    }
    add(can(0.001, 0.07, 0.24, 8), coat, {x: 0.48, y: -0.9, rz: Math.PI});
    const grass = matte(0x5a9a3a);
    for (let n = 0; n < 6; n += 1) add(bar([0.5, -0.78, (n - 3) * 0.02], [0.62 + n * 0.02, -1.0, (n - 3) * 0.07], 0.012, 4), grass);
  });
  neck.position.set(0.55, 2.4, 0);
  group.add(neck);
  group.userData.show = (t) => { neck.rotation.z = Math.sin(t * 5) * 0.08 - 0.05; };
  return group;
};

const bandShape = () => {
  const group = new THREE.Group();
  const brass = metal(0xf2c14a, 0.22, {emissive: 0x3a2400});
  const coats = [0xd8262a, 0x2a58b0, 0xd8262a, 0x1f7a58, 0x2a58b0];
  const players = coats.map((colour, number) => {
    const coat = matte(colour, {roughness: 0.6});
    const dark = matte(0x22222a, {roughness: 0.7});
    const player = make((add) => {
      for (const x of [-0.14, 0.14]) { add(bar([x, 0.05, 0], [x, 0.75, 0], 0.09), dark); add(ball(0.12, 8, 6), dark, {x, y: 0.06, z: 0.07, sy: 0.6, sz: 1.5}); }
      add(lathe([[0.001, 0.7], [0.3, 0.72], [0.26, 1.2], [0.34, 1.45], [0.14, 1.62], [0.001, 1.64]], 14), coat);
      for (let y = 0.95; y < 1.5; y += 0.17) add(ball(0.035, 6, 5), brass, {y, z: 0.3});
      add(ball(0.2, 14, 10), matte(0xc89070), {y: 1.82});
      add(can(0.19, 0.22, 0.3, 16), coat, {y: 2.05});
      add(ball(0.08, 8, 6), brass, {y: 2.26});
      for (const half of [-1, 1]) add(tube([[half * 0.3, 1.45, 0], [half * 0.42, 1.15, 0.2], [half * 0.16, 1.25, 0.42]], 0.07, {sides: 6}), coat);
      if (number % 2) { add(ball(0.34, 20, 14), matte(0xf4ead8), {y: 1.0, z: 0.55, sz: 0.55}); add(ring(0.34, 0.035, 28, 8), coat, {y: 1.0, z: 0.55}); }
      else {
        add(tube([[0, 1.55, 0.3], [0.05, 1.2, 0.55], [0.34, 1.05, 0.45], [0.42, 1.5, 0.3], [0.38, 1.95, 0.25]], 0.06, {sides: 8, steps: 30}), brass);
        add(lathe([[0.07, 0], [0.1, 0.2], [0.34, 0.42], [0.36, 0.43]], 20), brass.clone(), {x: 0.38, y: 1.92, z: 0.25});
      }
    });
    player.position.set((number - 2) * 0.9, 0, (number % 2) * 0.5);
    group.add(player);
    return player;
  });
  group.userData.show = (t, near) => {
    players.forEach((player, number) => {
      const jump = smooth(11 - number, 4, near) * smooth(-9, -3, near);      // they jump aside as the car comes
      player.position.set((number - 2) * 0.9 - jump * 0.3, jump * (0.7 + Math.abs(Math.sin(t * 7 + number)) * 0.3) + Math.abs(Math.sin(t * 8.7 + number)) * 0.06, (number % 2) * 0.5 - jump * 1.6);
      player.rotation.set(-jump * 0.5, 0, jump * (number % 2 ? 0.4 : -0.4));
    });
  };
  return group;
};

const snailShape = () => {
  const group = new THREE.Group();
  const skin = matte(0xc8d878, {roughness: 0.35});
  const shell = matte(0xc86a38, {roughness: 0.4});
  const line = matte(0x7a3418, {roughness: 0.5});
  group.add(make((add) => {
    add(loft([[-1.1, 0.06], [-0.6, 0.24], [0.2, 0.3], [0.75, 0.26], [0.95, 0.12]].map(([z, r]) => Array.from({length: 13}, (_, n) => { const a = (n / 12) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, r * 0.6 + Math.sin(a) * r * 0.6, z); }))), skin);
    add(bar([0, 0.25, 0.65], [0, 0.85, 0.95], 0.17, 12), skin);
    for (const x of [-0.12, 0.12]) { add(bar([x, 0.85, 0.95], [x * 2.6, 1.35, 1.1], 0.035), skin); add(ball(0.085, 10, 8), matte(0x1a2410), {x: x * 2.6, y: 1.38, z: 1.11}); }
    for (let number = 0; number < 6; number += 1) add(ring(0.55 - number * 0.085, 0.13 - number * 0.014, 36, 12), number % 2 ? line : shell, {x: number * 0.045, y: 0.85 - number * 0.02, z: -0.2 - number * 0.015, ry: Math.PI / 2});
  }));
  group.userData.show = (t) => { group.scale.set(1.2, 1.2 * (1 + Math.sin(t * 5) * 0.03), 1.2 * (1 + Math.sin(t * 5 + 2) * 0.05)); };
  return group;
};

const signShape = () => {
  const group = new THREE.Group();
  group.add(make((add) => {
    add(tube([[0, 0, 0], [0.06, 1.4, 0], [-0.05, 2.6, 0], [0.03, 3.5, 0]], 0.1, {sides: 10}), matte(0x7a5a3a));
    const paints = [0xf6c41a, 0xe8343a, 0x2a78d8, 0xf4ead8, 0x2aa86a];
    [[1.5, 0.3, 0.22], [2.0, 2.5, -0.18], [2.45, -1.2, 0.3], [2.9, 1.3, -0.35], [3.35, -2.4, 0.12]].forEach(([y, turn, tip], number) => {
      const board = new THREE.Shape([[-0.15, -0.17], [1.0, -0.17], [1.32, 0], [1.0, 0.17], [-0.15, 0.17]].map(([u, v]) => new THREE.Vector2(u, v)));
      add(new THREE.ExtrudeGeometry(board, {depth: 0.08, bevelEnabled: false}), matte(paints[number]), {y, ry: turn, rz: tip});
    });
    add(ball(0.15, 10, 8), matte(0x2a3448), {y: 3.55});
  }));
  return group;
};

export function buildGuests() {
  const group = new THREE.Group();
  const own = {goat: goatShape(), band: bandShape(), snail: snailShape(), sign: signShape()};
  for (const one of Object.values(own)) { one.visible = false; group.add(one); }
  group.own = own;
  return group;
}

// ---- the jump: geese, a cloud, a train, a boat with a sail, a haystack ----
export function buildLeap() {
  const group = new THREE.Group();
  const white = matte(0xf6f2ea, {roughness: 0.8});
  const grey = matte(0x8a8478, {roughness: 0.8});
  const black = matte(0x22242a, {roughness: 0.8});
  const orange = matte(0xf28a1c, {roughness: 0.5});
  const geese = Array.from({length: 17}, () => {
    const bird = new THREE.Group();
    bird.add(make((add) => {
      add(ball(0.3, 16, 12), grey, {sz: 1.9, sy: 0.85});
      add(ball(0.24, 12, 10), white, {y: -0.08, z: 0.05, sz: 1.8});
      add(tube([[0, 0.05, 0.45], [0, 0.2, 0.75], [0, 0.22, 1.05]], 0.085, {sides: 8}), black);
      add(ball(0.13, 12, 10), black, {y: 0.22, z: 1.1, sz: 1.3});
      add(ball(0.07, 8, 6), white, {x: 0.08, y: 0.2, z: 1.1});
      add(can(0.001, 0.055, 0.22, 8), orange, {y: 0.2, z: 1.34, rx: Math.PI / 2});
      add(can(0.001, 0.14, 0.35, 8), white, {z: -0.68, rx: -Math.PI / 2});
    }));
    bird.userData.wings = [-1, 1].map((half) => {
      const wing = make((add) => { for (let n = 0; n < 6; n += 1) add(ball(0.2, 10, 8), n > 3 ? black : grey, {x: half * (0.18 + n * 0.17), z: -n * 0.05, sy: 0.14, sz: 1.3 - n * 0.14}); });
      wing.position.x = half * 0.18;
      bird.add(wing);
      return wing;
    });
    group.add(bird);
    return bird;
  });
  const puff = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, emissive: 0x9ab0d0, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, depthWrite: false});
  const cloud = new THREE.Group();
  for (let number = 0; number < 46; number += 1) {
    const a = number * 2.4;
    const r = Math.sqrt(number / 46);
    const one = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + (number % 5) * 0.35, 3), puff);
    one.position.set(Math.cos(a) * r * 8, Math.sin(number * 1.7) * 1.3, Math.sin(a) * r * 6);
    cloud.add(one);
  }
  group.add(cloud);
  const train = make((add) => {
    const green = matte(0x1f6a58, {roughness: 0.4, metalness: 0.3});
    const red = matte(0xc8302a, {roughness: 0.4});
    const gold = metal(0xe0a838, 0.3);
    const dark = matte(0x22262e, {roughness: 0.6, metalness: 0.4});
    const pane = lamp(0xffdc8a, 1.1);
    for (let car = 0; car < 4; car += 1) {
      const z = car * 7.6 - 8;
      add(box(3.0, 2.5, 6.9, 0.55, 4), car % 2 ? red : green, {y: 2.3, z});
      add(can(1.55, 1.55, 6.8, 28), dark, {y: 3.3, z, rx: Math.PI / 2, sz: 0.52, sx: 0.96});
      for (let w = -2.3; w <= 2.4; w += 1.15) for (const x of [-1.51, 1.51]) { add(box(0.06, 0.8, 0.7, 0.02), pane, {x, y: 2.65, z: z + w}); add(box(0.1, 0.08, 0.86, 0.03), gold, {x, y: 2.16, z: z + w}); }
      for (const x of [-1.52, 1.52]) add(box(0.05, 0.14, 6.7, 0.02), gold, {x, y: 1.6, z});
      for (const w of [-2.4, -1.3, 1.3, 2.4]) for (const x of [-1.2, 1.2]) { add(can(0.55, 0.55, 0.3, 24), dark, {x, y: 0.56, z: z + w, rz: Math.PI / 2}); add(ball(0.14, 8, 6), gold, {x: x * 1.15, y: 0.56, z: z + w}); }
    }
    const front = -14.6;
    add(can(1.25, 1.25, 4.6, 32), dark, {y: 2.1, z: front, rx: Math.PI / 2});
    for (const w of [-1.8, -0.4, 1.0]) add(ring(1.27, 0.09, 40, 8), gold, {y: 2.1, z: front + w});
    add(lathe([[0.3, 0], [0.34, 0.8], [0.65, 1.35], [0.62, 1.5]], 24), dark, {y: 3.2, z: front - 1.4});
    add(ball(0.32, 14, 10), lamp(0xfff2c0, 1.8), {y: 2.1, z: front - 2.4});
    for (let n = 0; n < 9; n += 1) add(bar([(n - 4) * 0.34, 0.25, front - 3.0 + Math.abs(n - 4) * 0.18], [(n - 4) * 0.22, 1.2, front - 2.3], 0.06), red);
  });
  group.add(train);
  const boat = make((add) => {
    const hull = matte(0xd8b888, {roughness: 0.95, emissive: 0x2a1c0c});     // rough: a smooth deck mirrored a light as one white glare
    const wood = matte(0x8a5a32, {roughness: 0.6});
    add(loft([[-3.6, 1.1, 1.3], [-2, 1.7, 1.2], [0.5, 1.75, 1.15], [2.6, 1.2, 1.25], [4.0, 0.08, 1.6]].map(([z, w, high]) => [[w, high], [w * 0.72, 0.25], [0, 0.0], [-w * 0.72, 0.25], [-w, high], [0, high - 0.1], [w, high]].map(([x, y]) => new THREE.Vector3(x, y, z)))), hull);
    for (const x of [-1.72, 1.72]) add(tube([[x * 0.66, 1.34, -3.6], [x, 1.25, -1], [x * 0.95, 1.25, 1], [x * 0.66, 1.34, 2.8]], 0.09, {sides: 8}), wood);
    // two masts, one at each side, so the sail hangs free between them and gives way under the car
  });
  // each mast is its own, so it can snap when the car has landed
  const masts = [-1, 1].map((half) => {
    const mast = make((add) => {
      add(can(0.13, 0.18, 4.8, 10), matte(0x8a5a32, {roughness: 0.6}), {y: 2.4});
      add(ball(0.24, 10, 8), matte(0xd8262a), {y: 4.95});
      add(tube([[0, 4.8, 0], [-half * 0.4, 4.4, 1.2], [0, 1.0, 2.6]], 0.03, {sides: 5}), matte(0xf4ead0));
    });
    mast.position.set(half * 2.45, 0.8, 0);
    boat.add(mast);
    return {mast, half};
  });
  const sailShape = new THREE.PlaneGeometry(1, 1, 18, 14);
  const sailSpots = sailShape.attributes.position;
  const sailRest = sailSpots.array.slice();
  // broad red and cream stripes, so it reads as a sail from every side
  const stripes = [];
  for (let number = 0; number < sailSpots.count; number += 1) {
    const colour = new THREE.Color(Math.floor((sailRest[number * 3] + 0.5) * 5.999) % 2 ? 0xfff0d0 : 0xe0302a);
    stripes.push(colour.r, colour.g, colour.b);
  }
  sailShape.setAttribute("color", new THREE.Float32BufferAttribute(stripes, 3));
  const sail = new THREE.Mesh(sailShape, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x40201a, emissiveIntensity: 0.6}));
  // lanterns round the rail light the boat at night
  for (const [x, z] of [[-1.7, -1.5], [1.7, -1.5], [-1.65, 1.2], [1.65, 1.2], [0, 3.6], [0, -3.4]]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), lamp(0xffb040, 0.8));
    lantern.position.set(x, 1.75, z);
    boat.add(lantern);
  }
  sail.frustumCulled = false;
  sail.castShadow = true;
  boat.add(sail);
  const water = new THREE.Mesh(new THREE.CircleGeometry(9, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x1c6a9c, roughness: 0.75, metalness: 0}));
  water.position.y = 0.12;
  boat.add(water);
  group.add(boat);
  // the haystack: a loose heap of thousands of stalks over a dim core, every one of which flies when the car lands in it, with the dust
  const hay = new THREE.Group();
  group.add(hay);
  const core = new THREE.Mesh(new THREE.SphereGeometry(2.0, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), matte(0xa87c28, {roughness: 1}));
  core.scale.y = 1.25;
  hay.add(core);
  const STRAWS = 3200;
  const straws = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.03, 0.95, 4), matte(0xffffff, {roughness: 0.9}), STRAWS);
  const STRAW = [0xe8bc48, 0xd09a30, 0xf4d474, 0xb88428].map((colour) => new THREE.Color(colour));
  for (let number = 0; number < STRAWS; number += 1) straws.setColorAt(number, STRAW[(number * 7) % 4]);
  straws.frustumCulled = false;
  straws.castShadow = straws.receiveShadow = true;
  straws.userData.isLow = true;                              // loose stalks: the camera search asks the heap's core only
  hay.add(straws);
  const dustMap = picture(64, 64, (pen) => {
    const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "rgba(255,255,255,0.9)"); fade.addColorStop(1, "rgba(255,255,255,0)");
    pen.clearRect(0, 0, 64, 64); pen.fillStyle = fade; pen.fillRect(0, 0, 64, 64);
  });
  const motes = Array.from({length: 18}, () => {
    const mote = new THREE.Sprite(new THREE.SpriteMaterial({map: dustMap, color: 0xc8a060, transparent: true, depthWrite: false}));
    hay.add(mote);
    return mote;
  });
  const holder = new THREE.Object3D();
  const part = (number, seed) => Math.abs(Math.sin(number * seed) * 43758.5453) % 1;
  const throwAt = (age) => {
    const air = clamp(age, 0, 3);
    for (let number = 0; number < STRAWS; number += 1) {
      // its place in the heap: on a rounded dome, ragged, lying roughly along the surface with its ends sticking out
      const a = number * 2.39996;
      const v = part(number, 12.99) ** 1.3;
      const r = 2.35 * Math.sqrt(1 - v * v) * (0.86 + part(number, 4.7) * 0.28);
      const [x, y, z] = [Math.cos(a) * r, v * 2.7 + 0.08, Math.sin(a) * r];
      const out = 0.8 + part(number, 7.3) * 3.5;
      const rise = 1 + part(number, 9.1) * 5.5;
      const reach = air * out;
      // the lens watches from +x: the stalks fly up, along the road and away from it, so none is thrown between it and the car
      const aside = x * (1 - smooth(0, 0.5, air)) - smooth(0, 0.5, air) * Math.abs(x) - Math.abs(Math.cos(a)) * reach;
      holder.position.set(aside, Math.max(0.06, y + rise * air - 6 * air * air), z + Math.sin(a) * reach);
      holder.scale.setScalar(1 - smooth(0.5, 1.8, air) * 0.45);
      const tumble = Math.max(0, y + rise * air - 6 * air * air) > 0.06 ? air : 0;
      holder.rotation.set(Math.PI / 2 - v * 0.9 + (part(number, 3.1) - 0.5) * 1.3 + tumble * (number % 7), -a + (part(number, 5.9) - 0.5) * 2.2, tumble * (number % 5) * 2, "YXZ");
      holder.updateMatrix();
      straws.setMatrixAt(number, holder.matrix);
    }
    straws.instanceMatrix.needsUpdate = true;
    core.visible = age <= 0;
    motes.forEach((mote, number) => {
      const a = number * 2.39996;
      mote.visible = age > 0 && air < 1.6;
      mote.position.set(-Math.abs(Math.cos(a)) * (0.5 + air * (1.5 + (number % 4))),0.8 + (number % 5) * 0.45 + air * 1.4, Math.sin(a) * (0.5 + air * (1.5 + (number % 3))));
      mote.scale.setScalar(1.2 + air * 3);
      mote.material.opacity = 0.55 * smooth(0, 0.1, air) * smooth(1.6, 0.4, air);
    });
  };
  throwAt(-1);
  group.parts = {geese, cloud, train, boat, hay, masts, throwAt, sail: {mesh: sail, rest: sailRest}};
  group.visible = false;
  return group;
}

// the sail bellies out, and gives way where the car lands on it (`press` 0 to 1); its top is a roof the car bounces on
export function swingSail({mesh, rest}, t, press) {
  const spots = mesh.geometry.attributes.position;
  for (let number = 0; number < spots.count; number += 1) {
    const [u, v] = [rest[number * 3], rest[number * 3 + 1]];
    const belly = Math.cos(u * Math.PI) * Math.cos(v * Math.PI);
    spots.setXYZ(number, u * 4.6, 5.0 + v * 0.5 - belly * press * 1.6 + u * 0.3, v * 4.2 + belly * Math.sin(t * 4 + u * 5) * 0.15);
  }
  spots.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

// ---- the avalanche: thousands of loose things in one wave, and arches whose doors open for it ----
export function buildWave(random) {
  const group = new THREE.Group();
  const wood = matte(0x9a6232, {roughness: 0.6});
  const chair = make((add) => {
    add(box(0.9, 0.12, 0.9, 0.03), wood);
    for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) add(bar([x, 0, z], [x * 1.15, -0.8, z * 1.15], 0.06, 6), wood);
    for (const x of [-0.4, 0.4]) add(bar([x, 0, -0.4], [x, 1.0, -0.52], 0.065, 6), wood);
    for (const y of [0.55, 0.9]) add(box(0.9, 0.16, 0.07, 0.02), wood, {y, z: -0.48});
  });
  const barrel = make((add) => {
    add(lathe([[0.001, -0.6], [0.42, -0.6], [0.54, 0], [0.42, 0.6], [0.001, 0.6]], 16), matte(0xa86a34, {roughness: 0.6}));
    for (const y of [-0.42, 0, 0.42]) add(ring(y ? 0.49 : 0.545, 0.035, 24, 6), metal(0x6a6e78, 0.4), {y, rx: Math.PI / 2});
  });
  const tubShape = make((add) => {
    const enamel = matte(0x7ec4d8, {roughness: 0.35, side: THREE.DoubleSide});
    add(lathe([[0.001, -0.3], [0.5, -0.28], [0.68, 0.3], [0.74, 0.34], [0.64, 0.32], [0.46, -0.18], [0.001, -0.2]], 24), enamel, {sz: 1.7});
    for (const x of [-0.4, 0.4]) for (const z of [-0.6, 0.6]) add(ball(0.1, 8, 6), metal(0xd9a83c, 0.3), {x, y: -0.34, z});
  });
  const bell = make((add) => {
    const bronze = metal(0xd89a30, 0.25, {emissive: 0x2a1800});
    add(lathe([[0.001, 0.5], [0.22, 0.46], [0.3, 0.2], [0.34, -0.14], [0.55, -0.36], [0.5, -0.4], [0.001, -0.3]], 24), bronze);
    add(ring(0.11, 0.035, 14, 6), bronze, {y: 0.58});
    add(ball(0.12, 8, 6), matte(0x4a3010), {y: -0.42});
  });
  const orange = make((add) => add(new THREE.IcosahedronGeometry(0.34, 1), matte(0xff8c14, {roughness: 0.55})));
  const kinds = [[orange, 2600], [chair, 440], [barrel, 380], [tubShape, 180], [bell, 340]];
  const list = [];
  const meshes = kinds.map(([shape, count]) => {
    const own = shape.children.map(({geometry, material}) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.castShadow = count < 1000;
      mesh.frustumCulled = false;
      mesh.userData.isLow = count > 1000;                   // the oranges lie under the car: the camera's search leaves them out
      group.add(mesh);
      return mesh;
    });
    for (let number = 0; number < count; number += 1) {
      const back = random() ** 1.3 * 46 - 5;
      list.push({own, number, back, off: (random() - 0.5) * 2 * (4 + Math.min(9, Math.max(0, back) * 0.45)), fill: random() ** 0.6, spin: [random() * 6, random() * 6, random() * 6], rate: 2 + random() * 5,
                 size: count < 1000 ? 0.85 + random() * 0.4 : 0.75 + random() * 0.55});
    }
    return own;
  });
  // the arches: a house front that spans the road, two leaves that swing open as the car comes
  const arches = Array.from({length: 5}, (_, number) => {
    const arch = new THREE.Group();
    const wall = matte([0xf4b87a, 0x9ad0d8, 0xf0a090, 0xf2d8a0, 0xc890c0][number], {roughness: 0.85});
    const trim = matte(0xf6eedc, {roughness: 0.7});
    const roof = matte(0xc0492c, {roughness: 0.7});
    const glass = lamp(0xffd27a, 0.9);
    arch.add(make((add) => {
      for (const half of [-1, 1]) {
        add(box(3.4, 12, 2.4, 0.3), wall, {x: half * 7.6, y: 5});
        for (const y of [3, 6, 9]) { add(box(1.2, 1.6, 0.12, 0.05), glass, {x: half * 7.6, y, z: 1.24}); add(box(1.6, 0.18, 0.4, 0.06), trim, {x: half * 7.6, y: y - 0.95, z: 1.34}); }
        add(box(3.9, 0.35, 2.9, 0.1), trim, {x: half * 7.6, y: 11.1});
      }
      add(ring(5.9, 0.75, 40, 8, Math.PI), wall, {y: 7.4, sz: 1.3});
      add(ring(5.2, 0.16, 40, 8, Math.PI), trim, {y: 7.4, z: 1.0});
      for (const half of [-1, 1]) add(box(8.2, 0.3, 3.2, 0.1), roof, {x: half * 3.6, y: 14.2, rz: -half * 0.3});
    }));
    group.add(arch);
    return arch;
  });
  const holder = new THREE.Object3D();
  const here = {pos: new THREE.Vector3(), ahead: new THREE.Vector3(), side: new THREE.Vector3()};
  // `front`: where the car is, `much`: 0 to 1, `lift`: how high the car rides on it
  group.draw = (course, t, front, much, lift) => {
    for (const item of list) {
      const s = front - item.back + Math.sin(t * 2 + item.spin[0]) * 0.6;
      const crest = item.back > 0 ? Math.exp(-(((item.back - 1) / 24) ** 2)) : Math.max(0, 1 + item.back / 6);
      const high = lift * crest * (Math.abs(item.off) < 2.2 && item.back < 4 ? 0.78 : 0.95 + Math.abs(Math.sin(item.off * 0.4 + t * 3)) * 0.25);
      course.read(s, here);
      holder.position.copy(here.pos).addScaledVector(here.side, item.off);
      holder.position.y += Math.max(0, high * item.fill) + 0.25 + Math.abs(Math.sin(t * item.rate + item.spin[1])) * 0.55 * (item.back > 6 ? 1 : 0.25) + Math.max(0, groundAt(s, item.off));
      holder.rotation.set(item.spin[0] + t * item.rate, item.spin[1] + t, item.spin[2]);
      holder.scale.setScalar(item.size * much);
      holder.updateMatrix();
      for (const mesh of item.own) mesh.setMatrixAt(item.number, holder.matrix);
    }
    for (const own of meshes) for (const mesh of own) mesh.instanceMatrix.needsUpdate = true;
  };
  group.arches = arches;
  group.visible = false;
  return group;
}

// ---- the land tips up: rivers beside the road, houses that slide, lakes that pour over the edge ----
export function buildTip(random) {
  const group = new THREE.Group();
  const water = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {t: {value: 0}},
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t; varying vec2 at;
      void main() {
        float run = sin(at.y * 0.9 - t * 11.0 + sin(at.x * 9.0) * 2.0) * sin(at.y * 0.37 - t * 7.0 + at.x * 17.0);
        float foam = smoothstep(0.45, 0.9, run) + smoothstep(0.42, 0.5, abs(at.x - 0.5));
        gl_FragColor = vec4(mix(vec3(0.02, 0.22, 0.42), vec3(0.75, 0.9, 1.0), clamp(foam, 0.0, 1.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const rivers = [-1, 1].map((half) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(90 * 6), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(90 * 4), 2));
    geometry.setIndex(Array.from({length: 89}, (_, n) => [n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2]).flat());
    const mesh = new THREE.Mesh(geometry, water);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {half, mesh};
  });
  const roofs = [0xc0492c, 0x2a58b0, 0x8a3a6a, 0xd9822c];
  const walls = [0xf6ecd8, 0xf4b87a, 0x9ad0d8, 0xf0a090];
  const loose = Array.from({length: 22}, (_, number) => {
    const wall = matte(walls[number % 4], {roughness: 0.85});
    const roof = matte(roofs[(number + 1) % 4], {roughness: 0.7});
    const house = make((add) => {
      add(box(3.0, 2.6, 2.6, 0.22), wall, {y: 1.3});
      for (const half of [-1, 1]) add(box(2.25, 0.18, 3.2, 0.06), roof, {x: half * 0.9, y: 3.15, rz: -half * 0.62});
      add(box(0.7, 1.3, 0.14, 0.06), matte(0x6a3f26), {x: -0.6, y: 0.68, z: 1.34});
      for (const [x, y] of [[0.6, 1.7], [-0.6, 2.0]]) { add(box(0.7, 0.7, 0.12, 0.04), lamp(0xffdc8a, 0.85), {x, y, z: 1.33}); add(box(0.9, 0.12, 0.26, 0.04), roof, {x, y: y - 0.44, z: 1.38}); }
      add(box(0.4, 1.0, 0.4, 0.06), wall, {x: 0.8, y: 3.5});
    });
    group.add(house);
    return {house, half: number % 2 ? 1 : -1, ahead: -20 + number * 5.2 + random() * 3, off: 16 + random() * 10, pace: 4 + random() * 7, turn: random() * 6};
  });
  // the lakes and their falls are in downhill-falls.js
  // `age`: seconds since the land began to tip
  group.draw = (course, t, s, much, age) => {
    water.uniforms.t.value = t;
    for (const {half, mesh} of rivers) {
      const spots = mesh.geometry.attributes.position;
      const uvs = mesh.geometry.attributes.uv;
      for (let number = 0; number < 90; number += 1) {
        const at = s - 70 + number * 2.6;
        const middle = half * (8.2 + Math.sin(at * 0.11 + half) * 1.2);
        for (const edge of [0, 1]) {
          const off = middle + (edge - 0.5) * 4.6 * much;
          const point = course.spot(at, off, Math.max(groundAt(at, middle), -0.1) + 0.25);
          spots.setXYZ(number * 2 + edge, point.x, point.y, point.z);
          uvs.setXY(number * 2 + edge, edge, at);
        }
      }
      spots.needsUpdate = uvs.needsUpdate = true;
    }
    for (const item of loose) {
      const at = s + item.ahead + Math.sin(t * 0.7 + item.turn) * 2 + age * (item.pace - 4);
      const off = item.half * item.off;
      course.spot(at, off, groundAt(at, off) + 0.2 + Math.abs(Math.sin(t * item.pace + item.turn)) * 0.6, item.house.position);
      item.house.rotation.set(Math.sin(t * 2.3 + item.turn) * 0.25, item.turn + t * 0.4 * item.half, Math.sin(t * 3.1 + item.turn) * 0.2);
      item.house.scale.setScalar(much);
    }
  };
  group.visible = false;
  return group;
}
