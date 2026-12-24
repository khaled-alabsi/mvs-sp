// The rooms of the theatre: the lone mask, the great stage from behind, the wardrobe, the empty hall, the paint shop, the
// snowy square and the under stage. Each gives its group, its views ([eye, aim, fov] by how far the view has run), its
// light and an `update` of one moment. Every room lies round its own middle, the camera towards +z.
import * as THREE from "three";
import {buildFlock, buildMask, buildMotes, buildShafts, buildWeight, buildWheel, curtainGeometry, facing, held, iron, PAIRS, velvet} from "./masks-hang.js";
import {buildCat, buildGlove, buildLamp, buildMoth} from "./masks-guests.js";
import {addShell, FORMS, hash, Parts, STEP, triangulate} from "./masks-shape.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const view = (eye, aim, fov = 40, more = {}) => ({eye: V(...eye), aim: V(...aim), fov, ...more});
const mesh = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => {
  const one = new THREE.Mesh(geometry, material);
  one.position.set(...at);
  one.rotation.set(...turn);
  one.castShadow = one.receiveShadow = true;
  return one;
};

// boards of a stage floor: long planks, each its own tone, worn in the middle
function boards(base, seam, repeat, roughness = 0.55) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024}), pen = canvas.getContext("2d");
  pen.fillStyle = base;
  pen.fillRect(0, 0, 1024, 1024);
  for (let col = 0; col < 12; col += 1) {
    for (let at = -hash(col) * 700; at < 1024; at += 380 + hash(col + at) * 420) {
      pen.fillStyle = hash(col * 31 + at) > 0.5 ? `rgba(255,214,160,${hash(at) * 0.16})` : `rgba(10,4,2,${hash(at + 1) * 0.3})`;
      pen.fillRect(col * 85.4, at, 85.4, 420);
      pen.fillStyle = seam;
      pen.fillRect(col * 85.4, at, 85.4, 3);
    }
    pen.fillStyle = seam;
    pen.fillRect(col * 85.4, 0, 3, 1024);
  }
  for (let n = 0; n < 7000; n += 1) { pen.fillStyle = n % 2 ? "rgba(0,0,0,0.18)" : "rgba(255,230,200,0.08)"; pen.fillRect(hash(n) * 1024, hash(n + 0.3) * 1024, 1.5, 4 + hash(n + 0.6) * 40); }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({map, roughness, metalness: 0.08});
}
const floorOf = (material, size = 120, y = 0) => {
  const floor = mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material, [0, y, 0]);
  floor.castShadow = false;
  return floor;
};
const room = (parts) => {
  const group = new THREE.Group();
  group.add(...parts);
  return group;
};

// ---------- the lone mask: the trick itself ----------
export function buildAlone({looks}) {
  const hero = buildMask(looks, "oval", "lacquer", "hi");
  hero.position.set(0, 3, 0);
  hero.scale.setScalar(1.6);
  const thread = mesh(new THREE.CylinderGeometry(0.012, 0.012, 40, 6).translate(0, 20, 0), new THREE.MeshStandardMaterial({color: 0xb8b4c0, metalness: 0.8, roughness: 0.3}), [0, 4.62, 0]);
  const shafts = buildShafts([{at: [-7, 14, 3], to: [0.4, 1, -0.5], wide: 2.4, colour: 0xfff0d8, shine: 0.22}]);
  const dust = buildMotes(700, [14, 9, 9], {size: 0.02});
  const group = room([hero, thread, shafts, dust, floorOf(boards("#3c2418", "#120804", 14, 0.42))]);
  const solo = (u) => view([1.1 - u * 1.6, 3.0 + u * 0.25, 7.4 - u * 1.3], [0, 2.95, 0], 32);
  return {
    group, backdrop: [0, 0, -30],
    views: {solo, final: () => view([0, 3.05, 6.4], [0, 3, 0], 32)},
    look: {sky: [0x14101e, 0x3a2c44, 0x241418], fog: 0x241c2c, density: 0.012, hemi: [0x8a80b0, 0x4a1c22, 0.55], key: [0xfff2e0, 3.4, [-8, 2.2, 7]], rim: [0x46ffc0, 0.7, [9, 6, -5]]},
    update(ctx) {
      // at the end it stands still and front, then its wire turns it round: empty
      const yaw = ctx.end === null ? ctx.t * 0.82 : Math.PI * smooth(1.15, 2.7, ctx.end);
      hero.rotation.y = yaw;
      hero.position.y = 3 + (ctx.end === null ? Math.sin(ctx.t * 1.1) * 0.04 : 0);
      shafts.userData.update(ctx.t);
      dust.userData.update(ctx.t);
    },
  };
}

// ---------- the great stage from behind: rows, towers, rings, up to where the light ends ----------
export function buildGreatStage({looks}) {
  const metal = iron();
  const rope = new THREE.MeshStandardMaterial({color: 0x8a7458, roughness: 0.9});
  const near = buildFlock(looks, 120, {grade: "mid", wires: 1100, shadows: true});
  const far = buildFlock(looks, 260, {grade: "low", wires: 2400});
  const list = [];
  // five rows of two heights
  for (let row = 0; row < 5; row += 1) {
    for (let col = -7; col <= 7; col += 1) {
      for (let level = 0; level < 2; level += 1) {
        const x = col * 2.4 + (row % 2) * 1.2, y = 2.4 + level * 3.1 + (row % 2) * 0.35, z = -3 - row * 4;
        list.push({x, y, z, kind: Math.abs(col + row * 3 + level * 5), size: 0.82, own: 0, row, level, close: row < 2});
      }
    }
  }
  // two towers of rings at the sides
  for (const side of [-1, 1]) {
    for (let floor = 0; floor < 14; floor += 1) {
      for (let n = 0; n < 9; n += 1) {
        const a = n / 9 * Math.PI * 2 + floor * 0.35;
        list.push({x: side * 21 + Math.sin(a) * 2.6, y: 2 + floor * 2.3, z: -9 + Math.cos(a) * 2.6, kind: floor, size: 0.8, own: a});
      }
    }
  }
  // three rings hung over the middle
  for (let ring = 0; ring < 3; ring += 1) {
    for (let n = 0; n < 22; n += 1) {
      const a = n / 22 * Math.PI * 2, r = 7 - ring * 0.8;
      list.push({x: Math.sin(a) * r, y: 11 + ring * 3.4, z: -13 + Math.cos(a) * r, kind: n + ring, size: 0.8, own: a, close: ring === 0});
    }
  }
  // and on up, until the light ends
  for (let n = 0; n < 900; n += 1) {
    const x = (hash(n) - 0.5) * 64, y = 15 + hash(n + 1) ** 0.8 * 42, z = -3 - hash(n + 2) * 27;
    if (Math.hypot(x, z + 13) < 9 && y < 24) continue;
    list.push({x, y, z, kind: n, size: 0.75, own: 0});
  }
  const peek = buildMask(looks, "oval", "wood", "hi");
  const carver = buildMask(looks, "oval", "carver", "hi");
  const cracked = buildMask(looks, "moon", "lacquer", "hi");
  const thread = new THREE.CylinderGeometry(0.014, 0.014, 40, 5).translate(0, 20, 0);
  for (const [one, at, size] of [[peek, [0, 4, 4], 1.5], [carver, [-9, 3, 1.2], 1.6], [cracked, [9, 3.3, 1], 1.5]]) {
    one.position.set(...at);
    one.scale.setScalar(size);
    one.add(mesh(thread, rope, [0, 0.99, 0.2]));
  }
  const wheels = [[-24, 8, -16, 6, 0.3], [24, 11, -18, 7, -0.3], [-18, 20, -24, 4.5, -0.5], [15, 22, -26, 5, 0.45]].map(([x, y, z, r, turn]) => {
    const wheel = buildWheel(r, metal);
    wheel.position.set(x, y, z);
    wheel.rotation.y = -x * 0.012;
    return {wheel, rate: turn, r};
  });
  const rider = buildWheel(4.6, metal);
  rider.position.set(-15, 6, -1);
  rider.rotation.y = 0.5;
  const weights = Array.from({length: 8}, (_, n) => {
    const weight = buildWeight(metal, rope);
    weight.position.set((n % 2 ? 1 : -1) * (18.4 + (n % 4) * 1.6), 3, -3 - n * 2.6);
    return weight;
  });
  const shafts = buildShafts([
    {at: [-13, 26, -2], to: [-2, 0, -10], wide: 4, colour: 0xfff0d8, shine: 0.16},
    {at: [14, 26, -12], to: [5, 0, -14], wide: 3.6, colour: 0x58ffc0, shine: 0.14},
    {at: [0, 40, -24], to: [0, 4, -18], wide: 5, colour: 0x9a6aff, shine: 0.16},
  ]);
  const dust = buildMotes(2600, [44, 26, 34], {size: 0.035, shine: 0.5});
  dust.position.z = -10;
  const group = room([near.group, far.group, peek, carver, cracked, rider, shafts, dust, floorOf(boards("#4a2a1a", "#140a06", 12)), ...wheels.map((item) => item.wheel), ...weights]);
  const views = {
    follow: (u) => view([-9 + u * 13, 2.6, 0.4], [-8 + u * 13, 2.45, -3], 46),
    wide: (u) => view([-2 + u * 4, 3.5 + u * 2, 17 - u * 3], [0, 8, -12], 50),
    up: (u) => view([1.3, 1.1 + u * 1.5, -8.6], [0.2, 30, -12.4], 66, {roll: u * 0.35}),
    ring: (u) => view([0, 11.5, -13], [Math.sin(u * 1.7 - 0.5) * 7, 11.2, -13 - Math.cos(u * 1.7 - 0.5) * 7], 58),
    through: (u, ctx) => view([Math.sin(u * 1.4) * 0.14, 4.2, 4 + (ctx.isTall ? 1.5 : 0.92) - u * 0.14], [Math.sin(u * 2) * 1.4, 3.9, -12], 66, {lamp: 1.2}),
    wheel: (u, ctx) => {
      const a = 0.6 + ctx.angle * 0.07, x = -15 + Math.cos(a) * 4.9, y = 6 + Math.sin(a) * 4.9;
      return view([x + 0.6, y + 1.1, 2.6 - x * 0.02], [-2 + u * 3, 4, -10], 58, {roll: Math.sin(a) * 0.12});
    },
    lacquer: (u) => view([8.1 + u * 1.3, 3.75 - u * 0.3, 4.1 - u * 0.5], [9 + u * 0.15, 3.4, 1], 32),
    carver: (u) => view([-8.55 - u * 0.5, 2.75 - u * 0.2, 5.3 - u * 0.9], [-9, 2.45, 1.2], 30, {lamp: 3.7}),
    stare: (u) => view([0, 4.2, 10.5 - u * 0.8], [0, 4.6, -8], 46),
  };
  return {
    group, views, backdrop: [0, 0, -30], stare: "stare", calm: ["wide", "follow", "carver", "lacquer", "through", "up", "ring", "wheel"],
    look: {sky: [0x181228, 0x4a3450, 0x2c1418], fog: 0x34243c, density: 0.014, hemi: [0x9a90c8, 0x6a1c24, 0.8], key: [0xfff0dc, 2.9, [-14, 6, 12]], rim: [0x4cffc2, 1.7, [16, 9, -6]]},
    update(ctx) {
      near.begin();
      far.begin();
      const lens = {wire: 50, eye: ctx.eye};
      for (const item of list) {
        let [yaw, pitch] = facing(ctx, item.x, item.y, item.z, item.own);
        // the row the eye goes along shows its insides and holds them there
        if (ctx.view === "follow" && item.row === 0) [yaw, pitch] = held(ctx, item.x, item.y, item.z, Math.PI);
        const jump = ctx.beat * 0.09;
        (item.close ? near : far).put(item.kind, item.x, item.y - jump, item.z, yaw, pitch, 0, item.size, lens);
      }
      near.end();
      far.end();
      peek.visible = ctx.view === "through";
      peek.rotation.set(0, Math.PI, Math.sin(ctx.t * 0.8) * 0.02);
      const [cy] = held(ctx, -9, 3, 1.2, Math.PI + Math.sin(ctx.t * 0.7) * 0.22);
      carver.rotation.set(0, cy, 0);
      const [ly, lp] = held(ctx, 9, 3.3, 1, -0.35 + Math.sin(ctx.t * 0.5) * 0.2);
      cracked.rotation.set(lp, ly, 0);
      for (const {wheel, rate} of wheels) wheel.userData.turns.rotation.z = ctx.angle * rate;
      rider.userData.turns.rotation.z = ctx.angle * 0.07;
      weights.forEach((weight, n) => { weight.position.y = 2.6 + (n % 3) * 1.6 + (ctx.notches % 8) * (n % 2 ? 0.35 : -0.25) + 2 - ctx.beat * 0.25; });
      shafts.userData.update(ctx.t);
      dust.userData.update(ctx.t);
    },
  };
}

// ---------- the wardrobe: racks of hooks, a lamp that swings, a glove, a moth ----------
export function buildWardrobe({looks}) {
  const metal = iron();
  const wood = looks.woodInner;
  const flock = buildFlock(looks, 30, {grade: "mid", shadows: true});
  const list = [], parts = [];
  const hooks = new THREE.TorusGeometry(0.13, 0.028, 8, 20, Math.PI * 1.4);
  [[-5.2, 0], [-9.6, 1]].forEach(([z, back]) => {
    for (const y of [3.5, 5.9]) {
      parts.push(mesh(new THREE.CylinderGeometry(0.09, 0.09, 32, 12).rotateZ(Math.PI / 2), metal, [0, y, z]));
      for (let col = -8; col <= 8; col += 1) {
        const x = col * 1.85 + back * 0.9;
        parts.push(mesh(hooks, metal, [x, y - 0.14, z]));
        list.push({x, y: y - 1.2, z, kind: Math.abs(col * 2 + back * 5 + (y > 4 ? 7 : 0)), size: 0.84, own: (col % 2) * 0});
      }
    }
    for (const x of [-16, 16]) parts.push(mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.9, 12), wood, [x, 2.95, z]));
  });
  // chests and hat boxes under the racks
  for (let n = 0; n < 11; n += 1) {
    const x = -15 + n * 3 + hash(n) * 0.8, high = 0.5 + hash(n + 1) * 0.6;
    parts.push(n % 3 ? mesh(new THREE.CylinderGeometry(0.6 + hash(n) * 0.3, 0.6 + hash(n) * 0.3, high, 32), n % 2 ? looks.wood : velvet(), [x, high / 2, -7.4])
      : mesh(new THREE.BoxGeometry(1.9, high, 1.2), looks.wood, [x, high / 2, -7.6], [0, hash(n) - 0.5, 0]));
  }
  const lamp = buildLamp(metal);
  lamp.position.set(-3.4, 14, -3.2);
  const lampLight = new THREE.PointLight(0xffd090, 40, 22, 1.6);
  const glove = buildGlove(metal);
  glove.position.set(4.6, 3.34, -4.1);
  glove.rotation.y = 0.62;
  const moth = buildMoth();
  const shafts = buildShafts([{at: [9, 15, -2], to: [1, 0, -7], wide: 2.6, colour: 0xb08cff, shine: 0.2}]);
  const dust = buildMotes(1100, [24, 11, 14], {size: 0.025});
  dust.position.z = -4;
  const group = room([flock.group, lamp, lampLight, glove, moth, shafts, dust, floorOf(boards("#54321e", "#180c06", 12)), ...parts]);
  // the mask the moth comes out of, how it is turned for that, and where its left eye then is
  const home = list.find((item) => Math.abs(item.x) < 0.1 && item.y > 4 && item.z > -6);
  const HOME_TURN = 0.12;
  const eyeHole = V(-0.27, 0.18, 0.27).multiplyScalar(home.size).applyAxisAngle(V(0, 1, 0), HOME_TURN).add(V(home.x, home.y, home.z));
  const views = {
    along: (u) => view([-8 + u * 11, 3.1, 1.2], [-5.6 + u * 11, 3.6, -5.2], 44),
    glove: (u) => view([6.0 - u * 0.5, 2.5, 0.2 - u * 0.4], [4.5, 2.36, -4.1], 37, {lamp: 3.2}),
    lamp: (u) => view([-8 + u * 1.8, 1.3, 2.4 - u * 0.6], [-2.6, 4.8, -5], 52),
    // close on the eye while the moth comes through it, then back as it grows
    moth: (u) => {
      const back = smooth(0.4, 0.75, u);
      return view([home.x + mix(0.25, 1.1, back), home.y + 0.3, home.z + mix(1.95, 3.6, back)],
        [mix(eyeHole.x, home.x - 0.25, back), mix(eyeHole.y, home.y + 0.3, back), home.z], 30, {lamp: mix(1.2, 1.8, back)});
    },
    stare: (u) => view([0, 3.4, 6.4 - u * 0.6], [0, 4.1, -6], 44),
  };
  return {
    group, views, backdrop: [0, 0, -15], stare: "stare", calm: ["along", "glove", "moth", "lamp"],
    look: {sky: [0x1a1220, 0x4c2c30, 0x301a12], fog: 0x362026, density: 0.016, hemi: [0xb0a0d8, 0x6a2818, 0.75], key: [0xffe4c0, 2.5, [-10, 5, 9]], rim: [0x8a5cff, 2.0, [12, 8, -2]]},
    update(ctx) {
      flock.begin();
      for (const item of list) {
        let [yaw, pitch] = facing(ctx, item.x, item.y, item.z, item.own);
        if (ctx.view === "moth" && item === home) [yaw, pitch] = held(ctx, item.x, item.y, item.z, HOME_TURN);
        flock.put(item.kind, item.x, item.y - ctx.beat * 0.05, item.z, yaw, pitch, 0, item.size, {eye: ctx.eye});
      }
      flock.end();
      lamp.userData.update(ctx.t);
      lampLight.position.set(-3.4 + Math.sin(Math.sin(ctx.t * 1.9) * 0.16) * 9, 4.4, -3.2);
      glove.userData.update(ctx.t);
      // one guest a view at most
      glove.visible = ctx.view === "glove";
      lamp.visible = ctx.view === "lamp";
      // close on the moth it is dark, or the gold beside it glares
      lampLight.intensity = lamp.visible ? 30 : ctx.view === "moth" ? 0 : 6;
      // the moth: small and with its wings up it comes from behind the face through the left eye hole, then it opens them,
      // grows and flies off to the upper left, so it never crosses the other eye
      moth.visible = ctx.view === "moth" && ctx.u > 0.05;
      const through = smooth(0.08, 0.42, ctx.u), away = smooth(0.42, 1, ctx.u), open = smooth(0.4, 0.52, ctx.u);
      moth.scale.setScalar(0.1 + smooth(0.42, 0.8, ctx.u) * 0.23);
      // it starts on the line of sight behind the hole, so it is seen in the hole before it is out
      moth.position.copy(eyeHole).sub(ctx.eye).normalize().multiplyScalar(mix(0.45, -0.17, through)).add(eyeHole);
      moth.position.x += -0.72 * away + Math.sin(ctx.t * 5.3) * 0.06 * open;
      moth.position.y += 0.62 * away + Math.sin(ctx.t * 7.1) * 0.05 * open;
      moth.position.z += 0.8 * away;
      moth.rotation.set(-1.05 * open, 0.35 * away, 0.3 * away);
      const beat = ctx.t * 21;
      moth.userData.pose(mix(1.0 + Math.sin(beat * 0.6) * 0.1,0.15 + Math.sin(beat) * 0.95, open), mix(0.25, -Math.cos(beat), open));
      shafts.userData.update(ctx.t);
      dust.userData.update(ctx.t);
    },
  };
}

// ---------- the empty hall: rows of red seats and a mask on every one; a white cat ----------
export function buildHall({looks}) {
  const red = velvet();
  const brass = new THREE.MeshStandardMaterial({color: 0xc89a4a, metalness: 0.9, roughness: 0.28});
  const flock = buildFlock(looks, 30, {grade: "mid", shadows: true});
  const far = buildFlock(looks, 30, {grade: "low"});
  const seats = [];
  for (let row = 0; row < 15; row += 1) for (let col = -11; col <= 11; col += 1) {
    if (col === 0) continue;
    seats.push({x: col * 1.34 + Math.sign(col) * 0.35, y: row * 0.42, z: -row * 2.1 + Math.abs(col) ** 2 * 0.022, row, col});
  }
  // the parts of a seat: a back with a round top, a cushion, two arms with brass ends
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.5, 0);
  backShape.lineTo(-0.52, 0.78);
  backShape.quadraticCurveTo(-0.5, 1.12, 0, 1.14);
  backShape.quadraticCurveTo(0.5, 1.12, 0.52, 0.78);
  backShape.lineTo(0.5, 0);
  const pieces = [
    [new THREE.ExtrudeGeometry(backShape, {depth: 0.1, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 4, curveSegments: 16}).translate(0, 0.42, -0.34), red],
    [new THREE.SphereGeometry(0.62, 24, 14).scale(0.86, 0.25, 0.72).translate(0, 0.56, 0.08), red],
    [new THREE.CapsuleGeometry(0.07, 0.72, 4, 10).rotateX(Math.PI / 2).translate(-0.6, 0.86, 0), looks.wood],
    [new THREE.CapsuleGeometry(0.07, 0.72, 4, 10).rotateX(Math.PI / 2).translate(0.6, 0.86, 0), looks.wood],
    [new THREE.SphereGeometry(0.09, 12, 8).translate(-0.6, 0.86, 0.45), brass],
    [new THREE.SphereGeometry(0.09, 12, 8).translate(0.6, 0.86, 0.45), brass],
    [new THREE.CylinderGeometry(0.09, 0.2, 0.55, 12).translate(0, 0.27, -0.1), brass],
  ];
  const object = new THREE.Object3D();
  const parts = pieces.map(([geometry, material]) => {
    const instanced = new THREE.InstancedMesh(geometry, material, seats.length);
    seats.forEach((seat, n) => { object.position.set(seat.x, seat.y, seat.z); object.updateMatrix(); instanced.setMatrixAt(n, object.matrix); });
    instanced.castShadow = instanced.receiveShadow = true;
    instanced.frustumCulled = false;
    return instanced;
  });
  // the stepped floor under the rows
  for (let row = 0; row < 15; row += 1) parts.push(mesh(new THREE.BoxGeometry(40, 0.42, 2.1), looks.wood, [0, row * 0.42 - 0.21, -row * 2.1]));
  // balconies with their lamps
  const bulb = new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 1.8, 0.9)});
  for (const side of [-1, 1]) for (let tier = 0; tier < 3; tier += 1) {
    const curve = new THREE.CatmullRomCurve3([V(side * 14, 3.4 + tier * 3.4, 10), V(side * 18, 4.8 + tier * 3.4, -6), V(side * 19, 7 + tier * 3.4, -20), V(side * 16, 9 + tier * 3.4, -31)]);
    parts.push(mesh(new THREE.TubeGeometry(curve, 60, 0.6, 12), red), mesh(new THREE.TubeGeometry(curve, 60, 0.12, 8), brass, [-side * 0.4, 0.62, 0]));
    for (let k = 0; k < 9; k += 1) { const at = curve.getPointAt(k / 8.4); parts.push(mesh(new THREE.SphereGeometry(0.2, 12, 8), bulb, [at.x - side * 0.7, at.y + 0.5, at.z])); }
  }
  const catSeat = seats.find((seat) => seat.row === 0 && seat.col === -3);
  const cat = buildCat();
  cat.position.set(catSeat.x, catSeat.y + 0.68, catSeat.z + 0.2);
  cat.scale.setScalar(0.68);
  const shafts = buildShafts([{at: [10, 24, 6], to: [-2, 0, -10], wide: 4.5, colour: 0xfff0d8, shine: 0.14}, {at: [-13, 22, -8], to: [2, 3, -16], wide: 3.5, colour: 0x66ffd0, shine: 0.1}]);
  const dust = buildMotes(2200, [34, 18, 34], {size: 0.035});
  dust.position.z = -10;
  const group = room([flock.group, far.group, cat, shafts, dust, floorOf(boards("#3a1c18", "#140806", 10), 120, -0.4), ...parts]);
  const views = {
    aisle: (u) => view([0, 3.0 + u * 1.6, 7.4 - u * 6], [0, 2.4 + u * 1.6, -12], 46),
    along: (u) => view([-9 + u * 8, 2.3, 3.4], [-4.5 + u * 8, 1.7, -3], 42),
    cat: (u) => view([catSeat.x + 2.0 - u * 0.7, 2.35, 3.8 - u * 0.5], [catSeat.x + 0.2, 1.75, 0], 32),
    balcony: (u) => view([12 - u * 2, 11, 6 - u * 2], [-4, 1.5, -13], 48),
    stare: (u) => view([0, 7.4, 13 - u * 1.2], [0, 3.6, -12], 46),
  };
  return {
    group, views, backdrop: [0, 5.6, -34], stare: "stare", calm: ["aisle", "cat", "along", "balcony"],
    look: {sky: [0x1c1024, 0x50202c, 0x2a0c10], fog: 0x34141e, density: 0.014, hemi: [0xc0a8d0, 0x7a1420, 0.85], key: [0xfff0dc, 2.6, [9, 10, 12]], rim: [0x50ffc8, 1.6, [-14, 9, -10]]},
    update(ctx) {
      flock.begin();
      far.begin();
      for (const seat of seats) {
        if (seat === catSeat && ctx.view === "cat") continue;
        const y = seat.y + 2.02, z = seat.z - 0.22;
        const [yaw, pitch] = facing(ctx, seat.x, y, z);
        (seat.row < 4 ? flock : far).put(seat.row * 5 + seat.col * 3 + 40, seat.x, y - ctx.beat * 0.05, z, yaw, pitch, 0, 0.46, {eye: ctx.eye});
      }
      flock.end();
      far.end();
      cat.visible = ctx.view === "cat";
      cat.userData.update(ctx.t, ctx);
      shafts.userData.update(ctx.t);
      dust.userData.update(ctx.t);
    },
  };
}

// ---------- the paint shop: white forms not yet cut ----------
export function buildPaintShop({looks}) {
  const metal = iron();
  // a form with no holes yet
  const blank = (() => {
    const form = {...FORMS.oval, eye: {x: 0.27, y: 0.18, rx: 1e-5, ry: 1e-5, tilt: 0}};
    const parts = new Parts();
    addShell(parts, form, triangulate(form, STEP.mid));
    return parts.geometry();
  })();
  const chalk = new THREE.MeshPhysicalMaterial({color: 0xf0ece4, roughness: 0.72});
  const rows = [];
  const parts = [];
  for (const [z, high] of [[-3.2, 1.5], [-6.8, 1.9], [-10.4, 2.3]]) {
    parts.push(mesh(new THREE.BoxGeometry(27, 0.18, 1.7), looks.wood, [0, high, z]));
    for (let x = -13; x <= 13; x += 5.2) parts.push(mesh(new THREE.CylinderGeometry(0.11, 0.08, high, 10), looks.wood, [x, high / 2, z + 0.6]), mesh(new THREE.CylinderGeometry(0.11, 0.08, high, 10), looks.wood, [x, high / 2, z - 0.6]));
    for (let n = 0; n < 17; n += 1) {
      const x = -12.4 + n * 1.55 + hash(n + z) * 0.25;
      if (n % 5 === 2) {
        // a pot of paint with two brushes in it
        const paint = new THREE.MeshPhysicalMaterial({color: [0x8a1420, 0x14806a, 0x5a2aa0, 0xd8a020, 0x1c2a6a][(n + Math.round(-z)) % 5], roughness: 0.15, clearcoat: 1});
        parts.push(mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.6, 24, 1, true), metal, [x, high + 0.39, z]), mesh(new THREE.CircleGeometry(0.33, 24).rotateX(-Math.PI / 2), paint, [x, high + 0.62, z]),
          mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 28).rotateX(Math.PI / 2), paint, [x, high + 0.69, z]));
        for (const lean of [-0.3, 0.42]) {
          const brush = new THREE.Group();
          brush.add(mesh(new THREE.CylinderGeometry(0.028, 0.045, 1.1, 8), looks.wood, [0, 0.55, 0]), mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 10), metal, [0, 1.14, 0]), mesh(new THREE.ConeGeometry(0.075, 0.3, 10), paint, [0, 1.35, 0]));
          brush.position.set(x, high + 0.3, z);
          brush.rotation.z = lean;
          parts.push(brush);
        }
      } else {
        rows.push({x, y: high + 0.82, z, own: (hash(n * 3 + z) - 0.5) * 0.3});
      }
    }
  }
  const forms = new THREE.InstancedMesh(blank, [chalk, chalk, chalk], rows.length);
  forms.castShadow = forms.receiveShadow = true;
  forms.frustumCulled = false;
  const hung = buildFlock(looks, 6, {grade: "mid", wires: 40, pairs: PAIRS.slice(0, 7)});
  // splashes of paint on the floor
  for (let n = 0; n < 60; n += 1) {
    const paint = new THREE.MeshStandardMaterial({color: [0x8a1420, 0x14806a, 0x5a2aa0, 0xd8a020, 0xe8e4dc][n % 5], roughness: 0.3});
    const splash = mesh(new THREE.CircleGeometry(0.08 + hash(n) ** 2 * 0.45, 9), paint, [(hash(n + 1) - 0.5) * 24, 0.01 + n * 0.0001, 3 - hash(n + 2) * 14], [-Math.PI / 2, 0, hash(n)]);
    splash.scale.y = 0.45 + hash(n + 3) * 0.6;
    splash.castShadow = false;
    parts.push(splash);
  }
  const shafts = buildShafts([-9, 1, 11].map((x) => ({at: [x + 5, 16, -12], to: [x - 3, 0, -2], wide: 2.4, colour: 0xb8d0ff, shine: 0.14})));
  const dust = buildMotes(1600, [28, 12, 18], {size: 0.03, colour: 0xe8f0ff});
  dust.position.z = -4;
  const object = new THREE.Object3D();
  object.rotation.order = "YXZ";
  const group = room([forms, hung.group, shafts, dust, floorOf(boards("#8a7c72", "#3a302c", 12, 0.7)), ...parts]);
  const views = {
    along: (u) => view([-9 + u * 10, 3.4, 2.2], [-6.4 + u * 10, 2.2, -5], 42),
    pots: (u) => view([2.6 - u * 1.2, 3.1, 0.8 - u * 0.4], [0.2, 2.1, -3.4], 36),
    wide: (u) => view([8 - u * 5, 6.4, 8 - u * 2], [-1, 2.6, -8], 46),
    stare: (u) => view([0, 3.6, 6 - u * 0.6], [0, 3.2, -7], 44),
  };
  return {
    group, views, backdrop: [0, 1.4, -17], stare: "stare", calm: ["along", "pots", "wide"],
    look: {sky: [0x2a2c48, 0x7880a8, 0x4a4050], fog: 0x585a78, density: 0.012, hemi: [0xd0dcff, 0x5a3c40, 1.0], key: [0xe4ecff, 2.6, [12, 9, 6]], rim: [0xff5a50, 1.3, [-12, 4, -4]]},
    update(ctx) {
      rows.forEach((item, n) => {
        const [yaw, pitch] = facing(ctx, item.x, item.y, item.z, item.own);
        object.position.set(item.x, item.y - ctx.beat * 0.04, item.z);
        object.rotation.set(pitch - 0.1, yaw, 0);
        object.scale.setScalar(0.72);
        object.updateMatrix();
        forms.setMatrixAt(n, object.matrix);
      });
      forms.instanceMatrix.needsUpdate = true;
      hung.begin();
      for (let n = 0; n < 17; n += 1) {
        const x = -12 + n * 1.5, y = 5.0 + (n % 3) * 0.35, z = -12.6;
        const [yaw, pitch] = facing(ctx, x, y, z);
        hung.put(n, x, y, z, yaw, pitch, 0, 0.6, {wire: 14, eye: ctx.eye});
      }
      hung.end();
      shafts.userData.update(ctx.t);
      dust.userData.update(ctx.t);
    },
  };
}

// the theatre's own stage front round the wall of masks, so that in the open air it reads as a stage and never as a house:
// two gilded pillars, a wide arch over them, a row of lamps along both, a red curtain drawn to each side, snow on top
function buildStageFront(snow) {
  const gilt = new THREE.MeshStandardMaterial({color: 0xc89a48, metalness: 0.9, roughness: 0.34, emissive: 0x2a1a04});
  const cloth = velvet();
  const lamp = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 2.4, 1.1), fog: false});
  const bulb = new THREE.SphereGeometry(0.3, 12, 8);
  const front = new THREE.Group();
  const half = 17.4, top = 15.2, rise = 4.6;
  const arch = new THREE.QuadraticBezierCurve3(V(-half, top, 0.6), V(0, top + rise * 2, 0.6), V(half, top, 0.6));
  front.add(mesh(new THREE.TubeGeometry(arch, 80, 0.62, 16), gilt), mesh(new THREE.TubeGeometry(arch, 80, 0.3, 10), snow, [0, 0.62, -0.1]),
    mesh(new THREE.BoxGeometry(half * 2, 0.5, 0.6), gilt, [0, top, 0.3]));
  // the field under the arch
  const gable = new THREE.Shape().moveTo(-half, top).quadraticCurveTo(0, top + rise * 2, half, top);
  front.add(mesh(new THREE.ShapeGeometry(gable, 48), cloth, [0, 0, 0.1]));
  for (const side of [-1, 1]) {
    front.add(mesh(new THREE.CylinderGeometry(0.75, 0.95, top, 20), gilt, [side * half, top / 2, 0.6]), mesh(new THREE.SphereGeometry(1.15, 20, 14), gilt, [side * half, top + 0.7, 0.6]),
      mesh(curtainGeometry(4.6, top - 0.6, 4, side), cloth, [side * (half - 3), 0, 0.9]),
      mesh(new THREE.TorusGeometry(1.2, 0.22, 10, 24), gilt, [side * (half - 3.2), 5, 1.2]));
    for (let y = 1.2; y < top; y += 1.45) front.add(mesh(bulb, lamp, [side * half, y, 1.55]));
  }
  for (let n = 1; n < 24; n += 1) {
    const at = arch.getPoint(n / 24);
    front.add(mesh(bulb, lamp, [at.x, at.y, 1.35]));
  }
  front.position.set(0, -0.1, -43.6);
  return front;
}

// ---------- the snowy square: a pole, and one mask on it ----------
export function buildSquare({looks}) {
  const metal = iron();
  const snow = new THREE.MeshStandardMaterial({color: 0xdfe6f4, roughness: 0.82});
  const ground = new THREE.PlaneGeometry(120, 120, 240, 240).rotateX(-Math.PI / 2);
  const spot = ground.attributes.position;
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n), z = spot.getZ(n), r = Math.hypot(x, z);
    spot.setY(n, Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2) * 0.16 + Math.sin(z * 0.43 + x * 0.11) * 0.12 + Math.sin(x * 1.7 + z * 1.1) * 0.025 + 0.55 * Math.exp(-((r - 1.1) ** 2)) + smooth(10, 24, r) * 0.5 - 0.1);
  }
  ground.computeVertexNormals();
  const floor = mesh(ground, snow);
  floor.castShadow = false;
  const pole = mesh(new THREE.CylinderGeometry(0.09, 0.17, 5.6, 16), looks.wood, [0, 2.8, 0]);
  const collar = mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 24).rotateX(Math.PI / 2), metal, [0, 5.4, 0]);
  const hero = buildMask(looks, "long", "lacquer", "hi");
  hero.scale.setScalar(1.05);
  const parts = [floor, pole, collar, hero];
  // the houses round the square: steep and leaning, a few windows lit
  const wall = new THREE.MeshStandardMaterial({color: 0x3c3a5c, roughness: 0.85});
  const lit = new THREE.MeshBasicMaterial({color: new THREE.Color(1.7, 1.05, 0.45)});
  const blind = new THREE.MeshStandardMaterial({color: 0x14142a, roughness: 0.4});
  for (let n = 0; n < 16; n += 1) {
    const side = n < 8 ? -1 : 1, k = n % 8;
    const x = side * (12 + k * 1.7 + hash(n) * 2), z = 4 - k * 4.6 - hash(n + 1) * 2;
    const wide = 4 + hash(n + 2) * 2.4, high = 5 + hash(n + 3) * 5, peak = high + 2 + hash(n + 4) * 2.5, tip = (hash(n + 5) - 0.5) * wide * 0.4;
    const shape = new THREE.Shape([[-wide / 2, 0], [wide / 2, 0], [wide / 2 - 0.2, high], [tip, peak], [-wide / 2 + 0.2, high]].map(([a, b]) => new THREE.Vector2(a, b)));
    const house = new THREE.Group();
    house.add(mesh(new THREE.ExtrudeGeometry(shape, {depth: 3, bevelEnabled: false}).translate(0, 0, -3), wall));
    for (const [a, b] of [[[-wide / 2 - 0.2, high - 0.2], [tip, peak + 0.15]], [[tip, peak + 0.15], [wide / 2 + 0.2, high - 0.2]]]) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      house.add(mesh(new THREE.CapsuleGeometry(0.22, long, 4, 10), snow, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -1.4], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2]));
    }
    for (let floorNo = 0; floorNo < Math.floor(high / 2.2); floorNo += 1) for (const col of [-1, 1]) {
      house.add(mesh(new THREE.PlaneGeometry(0.62, 1.05), hash(n * 7 + floorNo * 3 + col) > 0.74 ? lit : blind, [col * wide * 0.22, 1.5 + floorNo * 2.2, 0.02]));
    }
    house.position.set(x, -0.1, z);
    house.rotation.y = -side * (0.9 + hash(n + 6) * 0.3);
    parts.push(house);
  }
  parts.push(buildStageFront(snow));
  const moon = mesh(new THREE.SphereGeometry(3.4, 40, 30), new THREE.MeshBasicMaterial({color: new THREE.Color(1.1, 1.16, 1.3), fog: false}), [-26, 30, -70]);
  const flakes = buildMotes(5200, [44, 18, 40], {size: 0.05, colour: 0xf0f4ff, fall: 1.1, shine: 0.85});
  const shafts = buildShafts([{at: [-6, 20, 5], to: [0.5, 0, -0.5], wide: 3.2, colour: 0xd8e4ff, shine: 0.14}]);
  const group = room([...parts, moon, flakes, shafts]);
  const views = {
    far: (u) => view([5 - u * 1.8, 3.2, 9.6 - u * 2], [0, 5.4, 0], 40),
    top: (u) => view([2 - u * 1.2, 7, 4.4 - u * 0.5], [0, 6.8, 0], 36),
    low: (u) => view([1.1 - u * 0.4, 2.6, 3.8 - u * 0.4], [0, 6.4, -0.3], 52),
    stare: (u) => view([-1.8, 3.6, 12 - u * 1.2], [0, 5.4, 0], 44),
  };
  return {
    group, views, backdrop: [0, 0, -44], stare: "stare", calm: ["far", "low", "top"],
    look: {sky: [0x121434, 0x4a4a88, 0x6a6a9a], fog: 0x3c3e70, density: 0.012, hemi: [0x9ab0ff, 0x3a2c50, 0.85], key: [0xdce8ff, 2.3, [-12, 14, 9]], rim: [0xff6a48, 1.2, [14, 3, -6]]},
    update(ctx) {
      // on the pole it turns only a third of a turn to each side, so its face is always to be seen
      let [yaw, pitch] = facing(ctx, 0, 6.9, 0);
      yaw = mix(Math.sin(ctx.angle) * 0.6 + Math.atan2(ctx.eye.x, ctx.eye.z), yaw, ctx.still);
      // it rests on the tip of the pole, its chin clear of it, whichever way it is turned
      hero.position.set(Math.sin(yaw) * 0.1, 6.86 - ctx.beat * 0.04, Math.cos(yaw) * 0.1);
      hero.rotation.set(pitch, yaw, 0);
      flakes.userData.update(ctx.still > 0.5 ? ctx.stillFrom : ctx.t);
      shafts.userData.update(ctx.t);
    },
  };
}

// ---------- the under stage: great wheels, a turning floor that carries masks, light through the traps ----------
export function buildUnder({looks}) {
  const metal = iron();
  const flock = buildFlock(looks, 30, {grade: "mid", shadows: true});
  const parts = [];
  // wheels that mesh: each turns against its neighbour
  const wheels = [[-9.5, 4.6, -11, 4.2, 1], [-2.6, 8.2, -11.6, 3.3, -1.27], [3.6, 5.4, -11, 3.4, 1.24], [10.6, 7.4, -12, 3.8, -1.1], [-14, 11, -15, 3, -1.4], [7, 12.4, -16, 4.8, 0.9]].map(([x, y, z, r, rate]) => {
    const wheel = buildWheel(r, metal);
    wheel.position.set(x, y, z);
    parts.push(wheel);
    return {wheel, rate};
  });
  for (const x of [-16, -6, 6, 16]) parts.push(mesh(new THREE.BoxGeometry(0.8, 15, 0.8), looks.wood, [x, 7.5, -14]), mesh(new THREE.BoxGeometry(0.9, 0.9, 24), looks.wood, [x, 15.4, -4]));
  // the turning floor
  const table = new THREE.Group();
  table.add(mesh(new THREE.CylinderGeometry(6.4, 6.4, 0.5, 96), boards("#5a3822", "#160a04", 2)), mesh(new THREE.TorusGeometry(6.4, 0.2, 10, 120).rotateX(Math.PI / 2), metal, [0, 0.25, 0]));
  for (let n = 0; n < 56; n += 1) { const a = n / 56 * Math.PI * 2; table.add(mesh(new THREE.BoxGeometry(0.34, 0.45, 0.6), metal, [Math.sin(a) * 6.75, 0, Math.cos(a) * 6.75], [0, a, 0])); }
  for (let n = 0; n < 23; n += 1) {
    const a = n / 23 * Math.PI * 2;
    table.add(mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.7, 8), metal, [Math.sin(a) * 5.4, 1.1, Math.cos(a) * 5.4]));
  }
  table.position.set(0, 0.55, -4.5);
  parts.push(table);
  const rope = new THREE.MeshStandardMaterial({color: 0x8a7458, roughness: 0.9});
  const weights = [-11.5, -5.5, 5, 12].map((x, n) => { const weight = buildWeight(metal, rope); weight.position.set(x, 4, -8 - (n % 2) * 2); parts.push(weight); return weight; });
  // the cracks of light between the boards overhead
  const slit = new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, 1.15, 0.7)});
  for (let n = 0; n < 15; n += 1) parts.push(mesh(new THREE.PlaneGeometry(0.12 + hash(n) * 0.14, 9 + hash(n + 1) * 9).rotateX(Math.PI / 2), slit, [-21 + n * 3 + hash(n + 2), 16, -5]));
  const shafts = buildShafts([{at: [-7, 16, -2], to: [-4, 0, -5], wide: 2.6, colour: 0xffd8a0, shine: 0.26}, {at: [5, 16, -7], to: [3, 0, -6], wide: 2.4, colour: 0xffc890, shine: 0.2}, {at: [13, 16, -3], to: [8, 0, -9], wide: 2, colour: 0xa070ff, shine: 0.24}]);
  const dust = buildMotes(1800, [30, 16, 20], {size: 0.03});
  dust.position.z = -6;
  const group = room([flock.group, shafts, dust, floorOf(boards("#2e201c", "#0e0806", 14)), ...parts]);
  const views = {
    ride: (u, ctx) => {
      const a = ctx.angle * 0.14 - 0.3;
      return view([Math.sin(a) * 8.6, 3.9 - u * 0.4, -4.5 + Math.cos(a) * 8.6], [Math.sin(a + 0.8) * 1.5, 2.6, -5.5], 52, {lamp: 4});
    },
    wheels: (u) => view([-9 + u * 6, 2.4, 5.6], [-4 + u * 3, 6.4, -11], 48),
    traps: (u) => view([2 - u * 2.5, 1.5, 5], [-0.5, 8.5, -9], 58),
    stare: (u) => view([0, 5.6, 9.4 - u * 0.8], [0, 3.2, -6], 46),
  };
  return {
    group, views, backdrop: [0, 0.5, -21], stare: "stare", calm: ["wheels", "ride", "traps"],
    look: {sky: [0x14121c, 0x3a2c38, 0x241410], fog: 0x2e2226, density: 0.015, hemi: [0xd8b8a0, 0x5a2418, 0.75], key: [0xffdcae, 3.0, [-11, 7, 8]], rim: [0xffb070, 1.5, [12, 4, -3]]},
    update(ctx) {
      for (const {wheel, rate} of wheels) wheel.userData.turns.rotation.z = ctx.angle * rate;
      const carried = ctx.angle * 0.14;
      table.rotation.y = carried;
      flock.begin();
      for (let n = 0; n < 23; n += 1) {
        const a = n / 23 * Math.PI * 2 + carried, x = Math.sin(a) * 5.4, y = 2.75, z = -4.5 + Math.cos(a) * 5.4;
        const [yaw, pitch] = facing(ctx, x, y, z);
        flock.put(n, x, y - ctx.beat * 0.06, z, yaw, pitch, 0, 0.72, {eye: ctx.eye});
      }
      flock.end();
      weights.forEach((weight, n) => { weight.position.y = 3 + n % 2 * 2 + ((ctx.notches + n * 2) % 8) * 0.45 - ctx.beat * 0.2; });
      shafts.userData.update(ctx.t);
      dust.userData.update(ctx.t);
    },
  };
}
