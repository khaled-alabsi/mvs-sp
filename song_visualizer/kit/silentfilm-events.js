// The two extreme events that happen on the stage of the effect `silentfilm`. `collapse`: a wave of sound knocks the whole stage down like
// dominoes, front after front, up to the horizon; the camera runs with it; the moon breaks from its wire, rolls, and bursts into coloured
// glass. `horns`: horns as large as towers shoot up round the little stage, turn to the middle and blow, and all that stood flies at the
// camera as sails, leaves, paper birds and confetti. Each event places its own camera (`place`).
import * as THREE from "three";
import {buildHorn} from "./silentfilm-horn.js";
import {brush, canvas, cutout, painted, planks, plyEdge, rope, ropePaint, twoFaced} from "./silentfilm-paint.js";
import {clamp, mix, smooth} from "./song.js";

const HUES = [0xb0342c, 0xd8782a, 0xe8b020, 0x4a9a3a, 0x1a8a8a, 0x2a62b8, 0x5a3aa8, 0xb0389a, 0xe8506a, 0xf0a020, 0x30b890, 0x3aa0e8, 0xf060c0, 0xffd040];
const ROWS = 14;
const rowZ = (row) => 4.5 - row * 3.3 - row * row * 0.22;

// a camera move through `keys`: [second, eye, look, upright angle], eased from one to the next; two keys at one second are a cut
function glide(camera, keys, age, isTall) {
  let number = keys.findLastIndex(([at]) => at <= age);
  number = clamp(number, 0, keys.length - 1);
  const [from, to] = [keys[number], keys[Math.min(keys.length - 1, number + 1)]];
  const u = to[0] > from[0] ? smooth(from[0], to[0], age) * 0.6 + clamp((age - from[0]) / (to[0] - from[0])) * 0.4 : 0;
  const eye = new THREE.Vector3(...from[1]).lerp(new THREE.Vector3(...to[1]), u);
  const look = new THREE.Vector3(...from[2]).lerp(new THREE.Vector3(...to[2]), u);
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.fov = mix(from[3], to[3], u) * (isTall ? 1.5 : 1);
}

// the face of the great piece: a painted sunburst over striped hills, so nobody guesses what its back holds
function sunFront(random, colours) {
  const [sky, ray, disc, hill, other, frame] = colours;
  return canvas(1024, 1024, (pen) => {
    pen.fillStyle = sky; pen.fillRect(0, 0, 1024, 1024);
    pen.fillStyle = ray;
    for (let n = 0; n < 18; n += 1) {
      const a = Math.PI + n * Math.PI / 9;
      pen.beginPath(); pen.moveTo(512, 620); pen.arc(512, 620, 900, a, a + Math.PI / 18); pen.fill();
    }
    for (const [r, colour] of [[250, frame], [225, disc], [170, ray], [150, disc]]) { pen.fillStyle = colour; pen.beginPath(); pen.arc(512, 620, r, 0, 7); pen.fill(); }
    [[700, hill, 0], [780, other, 180], [870, hill, 60]].forEach(([y, colour, shift]) => {
      pen.fillStyle = colour; pen.beginPath(); pen.moveTo(0, 1024);
      for (let x = 0; x <= 1024; x += 16) pen.lineTo(x, y + Math.sin((x + shift) / 95) * 45);
      pen.lineTo(1024, 1024); pen.fill();
      pen.strokeStyle = frame; pen.lineWidth = 9; pen.beginPath();
      for (let x = 0; x <= 1024; x += 16) pen.lineTo(x, y + Math.sin((x + shift) / 95) * 45);
      pen.stroke();
    });
    brush(pen, random, {colour: 0x808080, count: 160, wide: 1024, high: 1024, long: 90, thick: 16, turn: 0.4, wild: 1, alpha: 0.1});
    pen.strokeStyle = frame; pen.lineWidth = 34; pen.strokeRect(34, 34, 956, 956);
    pen.fillStyle = disc; for (let n = 0; n < 15; n += 1) for (const [x, y] of [[34, 34 + n * 68], [990, 34 + n * 68], [34 + n * 68, 34]]) { pen.beginPath(); pen.arc(x, y, 11, 0, 7); pen.fill(); }
  });
}

// a painted night all round, so no view past the little theatre looks into black
function skyRound(random) {
  const map = canvas(2048, 1024, (pen) => {
    const fade = pen.createLinearGradient(0, 0, 0, 1024);
    for (const [at, colour] of [[0, "#4a62c8"], [0.3, "#8a7ae0"], [0.42, "#e08ac8"], [0.48, "#ffd0a0"], [0.56, "#8a5a78"], [1, "#4a2a40"]]) fade.addColorStop(at, colour);
    pen.fillStyle = fade; pen.fillRect(0, 0, 2048, 1024);
    brush(pen, random, {colour: 0xb8b0f0, count: 520, wide: 2048, high: 470, long: 90, thick: 22, turn: 0.2, wild: 1.4, alpha: 0.3});
    pen.fillStyle = "#fff4d8";
    for (let number = 0; number < 700; number += 1) { pen.beginPath(); pen.arc(random() * 2048, random() * 420, 0.7 + random() ** 3 * 2.4, 0, 7); pen.fill(); }
  });
  return new THREE.Mesh(new THREE.SphereGeometry(230, 48, 32), new THREE.MeshBasicMaterial({map, side: THREE.BackSide, depthWrite: false}));
}

export function buildCollapse(random, moonMap) {
  const group = new THREE.Group();
  group.add(skyRound(random));
  const edge = plyEdge(random);
  // a painted front of each kind, grey and in the colour of its row
  const front = (colour, grey) => painted(random, colour, {size: 256, turn: 1.4, extra: (pen, size) => {
    pen.fillStyle = grey ? "#d8d4cc" : "#ffe8a8";
    for (const y of [0.4, 0.66]) for (const x of [0.26, 0.5, 0.74]) { pen.beginPath(); pen.arc(x * size, y * size, 17, Math.PI, 0); pen.lineTo(x * size + 17, y * size + 34); pen.lineTo(x * size - 17, y * size + 34); pen.fill(); }
    pen.strokeStyle = "rgba(255,255,255,0.75)"; pen.lineWidth = 10; pen.strokeRect(6, 6, size - 12, size - 12);
  }});
  const paints = HUES.map((colour, row) => {
    const grey = new THREE.Color().setScalar(0.12 + (row % 5) * 0.12).getHex();
    return twoFaced(front(grey, true), front(colour, false), {roughness: 0.85, glow: 0.1 + row * 0.016});
  });
  const OUTLINES = [
    [[-1.3, 0], [1.3, 0], [1.3, 2.9], [0.45, 3.3], [0, 4.2], [-0.45, 3.3], [-1.3, 2.9]],                                   // a house
    [[-0.35, 0], [0.35, 0], [0.35, 0.7], [1.45, 0.6], [0.85, 1.5], [1.15, 1.55], [0.55, 2.5], [0.8, 2.55], [0, 4], [-0.8, 2.55], [-0.55, 2.5], [-1.15, 1.55], [-0.85, 1.5], [-1.45, 0.6], [-0.35, 0.7]],
    [[-1.6, 0], [1.6, 0], [1.75, 1.2], [1.2, 1.3], [1.3, 2.3], [0.5, 2.2], [0.2, 3], [-0.6, 2.6], [-0.8, 1.8], [-1.6, 1.6]],                                                             // a rock of cloud
    [[-0.9, 0], [0.9, 0], [0.75, 3.4], [1, 3.6], [0.7, 4.3], [0, 5], [-0.7, 4.3], [-1, 3.6], [-0.75, 3.4]],                  // a tower with a dome
  ];
  const shapes = OUTLINES.map((outline) => cutout(outline, paints[0], edge, {deep: 0.3}).geometry);
  const pieces = [];
  for (let row = 0; row < ROWS; row += 1) {
    const z = rowZ(row);
    const size = 0.75 + row * 0.17;
    const count = 13 + row;
    for (let n = 0; n < count; n += 1) {
      const x = (n - (count - 1) / 2) * 2.75 * size + (random() - 0.5) * size;
      if (row === 0 && Math.abs(x) < 2.5) continue;                 // the middle of the front row is the great piece's
      const own = new THREE.Mesh(shapes[(n + row * 2 + Math.floor(random() * 2)) % 4], [paints[row], edge]);
      own.castShadow = own.receiveShadow = row < 6;
      own.position.set(x, -0.02, z + (random() - 0.5) * 0.7);
      const tall = size * (0.8 + random() * 0.45);
      own.scale.set(size, tall, size);
      group.add(own);
      pieces.push({own, x, late: row * 0.62 + Math.abs(x) * 0.022 + random() * 0.1, twist: (random() - 0.5) * 0.7, side: (random() - 0.5) * 0.25});
    }
  }
  // the floor runs as far as the fronts do
  const boards = planks(random, {colour: 0x8a5a34});
  boards.repeat.set(14, 9);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 150).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: boards, roughness: 0.75}));
  ground.position.set(0, -0.14, -62);
  ground.receiveShadow = true;
  group.add(ground);
  // ropes and sandbags hanging among the rows
  const ropes = ropePaint();
  const sack = new THREE.MeshStandardMaterial({color: 0xb89058, roughness: 0.95});
  const bags = Array.from({length: 36}, (_, number) => {
    let [x, z, y] = [(random() - 0.5) * 56, -6 - (number / 36) * 52 - random() * 3, 5 + random() * 8];
    // none hangs between the lens and the moon at the end
    if (z > -36 && Math.abs(x + 1) < 11) x = -1 + Math.sign(x + 1) * (11 + random() * 9);
    const own = new THREE.Group();
    own.add(rope([0, 0, 0], [0, 40, 0], {thick: 0.07, material: ropes}));
    const bag = new THREE.Mesh(new THREE.LatheGeometry([[0.001, -1.2], [0.6, -1.05], [0.7, -0.45], [0.45, 0.1], [0.14, 0.4], [0.2, 0.55], [0.001, 0.6]].map(([a, b]) => new THREE.Vector2(a, b)), 18), sack);
    bag.castShadow = true;
    own.add(bag);
    own.position.set(x, y, z);
    group.add(own);
    return {own, y, number};
  });

  // the great piece in the middle: it tips towards the hall and turns as it goes, and on its back is painted the maker's name
  const great = new THREE.Group();
  const face = twoFaced(sunFront(random, ["#77736c", "#a8a49a", "#d8d4ca", "#4a4742", "#8c8880", "#26241f"]),
    sunFront(random, ["#1a3a8a", "#e8702a", "#ffd040", "#b02a40", "#1a8a6a", "#f4e0a0"]), {roughness: 0.8, glow: 0.08});
  great.add(cutout([[-2.6, 0], [2.6, 0], [2.6, 4.2], [1.4, 5], [0, 5.3], [-1.4, 5], [-2.6, 4.2]], face, edge, {deep: 0.3}));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4), new THREE.MeshStandardMaterial({roughness: 0.9, map: canvas(960, 800, (pen) => {
    pen.fillStyle = "#c89a62"; pen.fillRect(0, 0, 960, 800);
    brush(pen, random, {colour: 0xc89a62, count: 220, wide: 960, high: 800, long: 90, thick: 20, turn: 1.5, wild: 0.2, alpha: 0.4});
    pen.textAlign = "center"; pen.textBaseline = "middle";
    pen.font = "bold 190px Georgia";
    pen.lineWidth = 26; pen.strokeStyle = "#f4ecd8"; pen.strokeText("PJ ABSI", 480, 370);
    pen.fillStyle = "#a81a1a"; pen.fillText("PJ ABSI", 480, 370);
    pen.strokeStyle = "#1a3a6a"; pen.lineWidth = 16; pen.lineCap = "round";
    pen.beginPath(); pen.moveTo(150, 520); pen.quadraticCurveTo(480, 590, 820, 500); pen.stroke();
  })}));
  back.position.set(0, 2.4, -0.19);
  back.rotation.y = Math.PI;
  great.add(back);
  great.position.set(0, 0, 4.2);
  group.add(great);

  // the moon: whole until it bursts into coloured glass
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.8, 96, 60), new THREE.MeshStandardMaterial({map: moonMap, color: 0xb8b0a0, emissive: 0xfff0cc, emissiveMap: moonMap, emissiveIntensity: 0.12, bumpMap: moonMap, bumpScale: 3, roughness: 0.9}));
  moon.castShadow = true;
  group.add(moon);
  const SHARDS = 700;
  const shard = new THREE.TetrahedronGeometry(0.42);
  shard.scale(0.85, 1.75, 0.42);
  // long thin splinters, seen through, with hard glints
  const glass = new THREE.InstancedMesh(shard, new THREE.MeshPhysicalMaterial({roughness: 0.02, metalness: 0.15, clearcoat: 1, envMapIntensity: 5.5, specularIntensity: 1, emissive: 0x181818, flatShading: true, transparent: true, opacity: 0.62, side: THREE.DoubleSide}), SHARDS);
  const jewel = [0xff2a3a, 0xffb000, 0x20d0ff, 0x40ff80, 0xc040ff, 0xff60b0];
  for (let number = 0; number < SHARDS; number += 1) glass.setColorAt(number, new THREE.Color(jewel[number % 6]));
  glass.frustumCulled = false;
  group.add(glass);
  const flung = Array.from({length: SHARDS}, () => {
    const way = new THREE.Vector3(random() - 0.5, random() - 0.4, random() - 0.3).normalize();
    return {way, speed: 3 + random() * 11, size: 0.3 + random() ** 2 * 1.3, turn: random() * 7};
  });
  const holder = new THREE.Object3D();
  const BURST = 9.4;                       // seconds into the event
  const END = new THREE.Vector3(-2, 4.2, -30);
  const middle = new THREE.PointLight(0xffe8c0, 0, 30, 1.6);
  group.add(middle);

  // `age`: seconds since the event began; `long`: of the whole event. Gives how far the wave has run, for the colour
  group.show = (age, long, pulse) => {
    const pace = (long - 3.2) / (ROWS * 0.62);
    for (const {own, late, twist, side} of pieces) {
      const fall = Math.max(0, age - 1.3 - late * pace);
      const lean = Math.min(1.52, fall * fall * 3.2);
      const bounce = lean >= 1.52 ? Math.abs(Math.sin((fall - 0.69) * 11)) * Math.exp(-(fall - 0.69) * 4) * 0.22 : 0;
      own.rotation.set(-lean + bounce, twist * smooth(0, 0.7, fall), side * smooth(0, 0.7, fall));
      own.position.y = -0.02 + (lean === 0 ? pulse * 0.14 : 0);
    }
    for (const {own, y, number} of bags) {
      own.position.y = y + Math.sin(age * 2 + number) * 0.35 + pulse * 0.4;
      own.rotation.z = Math.sin(age * 1.7 + number * 3) * 0.06;
    }
    const tipped = Math.max(0, age - 0.9);
    great.rotation.set(Math.min(1.45, tipped * tipped * 0.9) * smooth(1.6, 2.4, age) * 0.35, Math.PI * smooth(0.3, 1.5, tipped), 0);
    great.position.set(0, age < 1 ? pulse * 0.14 : 0, 4.2);
    great.rotation.x = mix(great.rotation.x, 1.5, smooth(3.6, 4.8, age));
    // the moon drops from its wire, rolls after the wave, leaps up and bursts
    const roll = smooth(1.6, 8.2, age);
    const drop = Math.max(0, age - 1.6);
    const leap = smooth(8.4, BURST, age);
    moon.visible = age < BURST;
    moon.position.set(mix(5.4, END.x, roll), mix(Math.max(3 + Math.abs(Math.sin(drop * 3.1)) * 3.4 * Math.exp(-drop * 0.5), 9.6 - 9 * drop * drop), END.y, leap), mix(-9.5, END.z, roll));
    moon.rotation.set(roll * 11, age * 0.2, roll * 7);
    const since = age - BURST;
    glass.visible = since >= 0;
    middle.position.copy(END);
    middle.intensity = since >= 0 ? 140 * Math.exp(-since * 1.6) : 0;
    if (since >= 0) flung.forEach(({way, speed, size, turn}, number) => {
      const far = speed * (1 - Math.exp(-since * 1.1)) / 1.1;
      holder.position.set(END.x + way.x * (2.4 + far), Math.max(0.2, END.y + way.y * (2.4 + far) - 0.55 * since * since), END.z + way.z * (2.4 + far));
      holder.rotation.set(turn + since * speed * 0.3, turn * 2 + since * 3, since * 2);
      holder.scale.setScalar(size);
      holder.updateMatrix();
      glass.setMatrixAt(number, holder.matrix);
    });
    glass.instanceMatrix.needsUpdate = true;
    return age < 1.3 ? age * 3 : 4 + (age - 1.3) / (0.62 * pace) * 3.9;
  };

  // the camera: before the fronts, then low after the wave, then behind them among the ropes, and last close on the moon
  group.place = (age, long, camera, isTall) => {
    const back_ = isTall ? 3 : 0;
    glide(camera, [
      [0, [-4, 5.5, 23], [0, 4, -4], 42], [3.1, [-1.5, 4, 17 + back_], [0, 2.6, -6], 42],
      [3.1, [6.4, 2.5, 4], [0, 2.2, -16], 54], [4.6, [2, 2.6, -3], [-1, 2.4, -26], 56], [6, [-3.5, 4.2, -13], [1, 2, -36], 54],
      // high over the standing rows, looking back past the ropes at their bare backs and the wave that comes on
      [6, [20, 21, -55], [-3, 2, -26], 50], [7.7, [7, 16, -46], [-3, 2.5, -24], 50],
      [7.7, [7, 4.6, -15 + back_], [-1, 4, -28], 40], [BURST, [2.5, 4.6, -18.5 + back_], [-2, 4.2, -30], 40], [long, [-6, 5.6, -14 + back_], [-2, 3.6, -30], 46],
    ], age, isTall);
  };
  return group;
}

const RING = 6;
const BLOW = 3;

export function buildHorns(random, brass) {
  const group = new THREE.Group();
  // a half ring open to the hall, with sky between one horn and the next; the middle ones stand highest
  const towers = Array.from({length: RING}, (_, number) => {
    const a = Math.PI * (0.03 + (number / (RING - 1)) * 0.94);
    const own = new THREE.Group();
    const [x, z] = [-Math.cos(a) * 31, -2 - Math.sin(a) * 27];
    const size = 4.4 + (number % 2) * 0.5;
    const kind = ["gold", "silver", "pale", "copper", "gold", "pale"][number];
    const horn = buildHorn(random, {outer: brass[kind], inner: number === 2 || number === 5 ? brass.red : brass.inside, rim: brass.pale, petals: 8 + (number % 3) * 2, flare: 0.92});
    horn.scale.setScalar(size);
    const high = 7 + Math.sin(a) * 9 + (number % 2) * 2;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * size, 0.13 * size, 40, 20), brass.dark);
    stem.position.y = -20;
    stem.castShadow = true;
    own.add(horn, stem);
    group.add(own);
    return {own, horn, x, z, high, size, number};
  });
  // the rings of air that run out of each mouth
  const ringShape = new THREE.TorusGeometry(1, 0.028, 8, 96);
  const rings = towers.flatMap((tower) => Array.from({length: 3}, (_, n) => {
    const ring = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({color: new THREE.Color().setHSL(((tower.number * 0.17 + n * 0.3) % 1), 0.8, 0.72), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    group.add(ring);
    return {ring, tower, n};
  }));

  // what flies at the camera: sails, leaves, paper birds, and confetti behind them
  const flyers = (geometry, material, count, colour, setup) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    if (colour) for (let number = 0; number < count; number += 1) mesh.setColorAt(number, new THREE.Color(colour(number)));
    group.add(mesh);
    return {mesh, list: Array.from({length: count}, () => setup())};
  };
  const way = () => ({x: random() - 0.5, y: random() - 0.5, at: random(), rate: 0.2 + random() * 0.22, turn: random() * 7, size: 0.6 + random() * 0.8, far: random()});

  const sailShape = new THREE.PlaneGeometry(2.6, 2.2, 14, 8);
  const sailSpots = sailShape.attributes.position;
  for (let number = 0; number < sailSpots.count; number += 1) {
    const [x, y] = [sailSpots.getX(number), sailSpots.getY(number)];
    // a triangle of canvas that the wind has filled
    const narrow = 0.15 + 0.85 * (0.5 - y / 2.2);
    sailSpots.setXYZ(number, x * narrow, y, Math.cos(x * narrow / 2.6 * Math.PI) * Math.cos(y / 2.2 * Math.PI) * 0.75);
  }
  sailShape.computeVertexNormals();
  const sailMap = canvas(256, 256, (pen) => {
    pen.fillStyle = "#f2e8d0"; pen.fillRect(0, 0, 256, 256);
    pen.strokeStyle = "rgba(150,120,80,0.55)"; pen.lineWidth = 3;
    for (let x = 16; x < 256; x += 38) { pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, 256); pen.stroke(); }
    pen.fillStyle = "#b8342a"; pen.fillRect(0, 150, 256, 30); pen.fillRect(0, 196, 256, 12);
  });
  const sails = flyers(sailShape, new THREE.MeshStandardMaterial({map: sailMap, roughness: 0.85, side: THREE.DoubleSide, emissive: 0x302a20}), 34, null, way);

  const leafShape = new THREE.PlaneGeometry(0.7, 1.1, 4, 8);
  const leafMap = canvas(128, 200, (pen) => {
    pen.clearRect(0, 0, 128, 200);
    pen.fillStyle = "#fff"; pen.beginPath(); pen.moveTo(64, 4); pen.bezierCurveTo(140, 60, 130, 150, 64, 190); pen.bezierCurveTo(-2, 150, -12, 60, 64, 4); pen.fill();
    pen.strokeStyle = "#8a8a7a"; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(64, 8); pen.lineTo(64, 198); pen.stroke();
    for (let y = 46; y < 180; y += 30) { pen.lineWidth = 2; pen.beginPath(); pen.moveTo(64, y + 16); pen.lineTo(20, y - 12); pen.moveTo(64, y + 16); pen.lineTo(108, y - 12); pen.stroke(); }
  });
  const leafSpots = leafShape.attributes.position;
  for (let number = 0; number < leafSpots.count; number += 1) leafSpots.setZ(number, Math.abs(leafSpots.getX(number)) * 0.5 + Math.sin(leafSpots.getY(number) * 2.4) * 0.14);
  leafShape.computeVertexNormals();
  const GREENS = [0x6aa82a, 0xd8a820, 0xd8601a, 0x3a8a3a, 0xb82a20, 0xa8c838];
  const leaves = flyers(leafShape, new THREE.MeshStandardMaterial({map: leafMap, alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x141008}), 420, (n) => GREENS[n % GREENS.length], way);

  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.45, 0, 0, -0.3, 1.5, 0.08, -0.45, 0, 0, 0.45, 1.5, 0.08, -0.45, 0.55, 0.04, 0.2], 3));
  wing.computeVertexNormals();
  const paper = new THREE.MeshStandardMaterial({color: 0xf8f2e4, roughness: 0.75, side: THREE.DoubleSide, emissive: 0x4a443a, flatShading: true});
  const BIRDS = 64;
  const birds = [flyers(wing, paper, BIRDS, null, way), flyers(wing, paper, BIRDS, null, way)];
  const bodyShape = new THREE.ConeGeometry(0.17, 1.5, 4).rotateX(Math.PI / 2);
  const bodies = flyers(bodyShape, paper, BIRDS, null, way);

  const confetti = flyers(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshStandardMaterial({roughness: 0.6, side: THREE.DoubleSide, emissive: 0x202020}), 1500,
    (n) => (n % 5 === 0 ? 0xf4ecd8 : HUES[n % HUES.length]), () => ({x: (random() - 0.5) * 30, y: random() ** 1.5 * 8, z: -16 + random() * 22, speed: 0.5 + random(), turn: random() * 7}));
  // the hall round the little stage: a dark red carpet with gilt figures, as far as the eye goes
  const carpet = canvas(256, 256, (pen) => {
    pen.fillStyle = "#4a1420"; pen.fillRect(0, 0, 256, 256);
    pen.strokeStyle = "rgba(216,168,72,0.55)"; pen.lineWidth = 5;
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) { pen.beginPath(); pen.arc(x, y, 70, 0, 7); pen.stroke(); pen.beginPath(); pen.arc(x, y, 26, 0, 7); pen.stroke(); }
  }, {isRepeated: true});
  carpet.repeat.set(40, 40);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: carpet, roughness: 0.85}));
  ground.position.y = -3.3;
  ground.receiveShadow = true;
  group.add(ground, skyRound(random));
  const holder = new THREE.Object3D();
  const side = new THREE.Matrix4();
  const mirror = new THREE.Vector3(-1, 1, 1);

  // `age`: seconds since the event began; gives whether the horns have blown
  group.show = (age, long, t, beatPulse) => {
    for (const {own, horn, x, z, high, size, number} of towers) {
      const up = smooth(number * 0.14, 1.2 + number * 0.14, age);
      const over = Math.sin(clamp((age - 1.2 - number * 0.14) * 3, 0, Math.PI)) * 1.6;
      const down = smooth(long - 1, long, age);
      own.position.set(x, mix(-size * 2.8, high, up) + over - down * (high + size * 2.8), z);
      const inward = Math.atan2(-x, 4 - z);
      own.rotation.y = mix(inward + Math.PI, inward, smooth(1.5, 2.7, age));
      horn.rotation.x = mix(-0.9, 0.14, smooth(1.7, 2.9, age));
      horn.scale.setScalar(size * (1 + (age > BLOW ? beatPulse * 0.14 : -0.08 * smooth(BLOW - 0.8, BLOW, age))));
      own.updateMatrixWorld(true);
    }
    for (const {ring, tower, n} of rings) {
      const run = ((age - BLOW) * 0.85 + n / 3) % 1;
      ring.visible = age > BLOW + n * 0.39 && age < long - 1;
      const mouth = tower.horn.localToWorld(tower.horn.userData.mouth.clone());
      const toward = new THREE.Vector3(0, 6, 8).sub(mouth).normalize();
      ring.position.copy(mouth).addScaledVector(toward, 0.5 + run * 24);
      ring.lookAt(ring.position.clone().add(toward));
      ring.scale.setScalar(tower.size * (1 + run * 1.7));
      ring.material.opacity = (1 - run) ** 1.6 * 0.6;
    }
    for (const {mesh} of [sails, leaves, ...birds, bodies, confetti]) mesh.visible = age > BLOW;
    return age > BLOW;
  };

  // once the camera stands: everything comes out of the middle of the stage and past the lens
  const aim = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up_ = new THREE.Vector3();
  group.fly = (age, long, t, beatPulse, camera) => {
    const since = age - BLOW;
    if (since <= 0) return;
    const fading = smooth(long, long - 0.8, age);
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up_.setFromMatrixColumn(camera.matrixWorld, 1);
    const depth = camera.position.distanceTo(aim.set(0, 4, -4));
    // where a flyer stands `run` of its way from the middle of the stage to just past the lens
    const place = (one, run, into) => into.set(0, 4, -4).lerp(camera.position, run * 0.93)
      .addScaledVector(right, one.x * (6 + run * depth * 0.62) + Math.sin(t * 2 + one.turn) * 0.7)
      .addScaledVector(up_, one.y * (5 + run * depth * 0.4) + Math.sin(t * 3 + one.turn) * 0.5);
    const runOf = (one) => (since * one.rate + one.at) % 1;
    const shown = (one) => (since * one.rate + one.at >= 1 || one.at < since * 0.5 ? fading : 0) * smooth(0, 0.08, runOf(one)) * smooth(1, 0.9, runOf(one));
    for (const {mesh, list} of [sails, leaves]) {
      list.forEach((one, number) => {
        place(one, runOf(one), holder.position);
        holder.rotation.set(Math.sin(t * 2.3 + one.turn) * 0.9, t * (mesh === sails.mesh ? 0.5 : 2.4) + one.turn, Math.sin(t * 1.7 + one.turn * 2) * 1.1);
        holder.scale.setScalar(one.size * shown(one) * (mesh === sails.mesh ? 1.25 : 1) + 1e-4);
        holder.updateMatrix();
        mesh.setMatrixAt(number, holder.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    birds[0].list.forEach((one, number) => {
      const run = runOf(one);
      place(one, run, holder.position);
      place(one, run + 0.02, aim);
      holder.lookAt(aim);
      holder.rotateZ(Math.sin(t * 1.3 + one.turn) * 0.45);
      holder.scale.setScalar(one.size * 1.15 * shown(one) + 1e-4);
      holder.updateMatrix();
      bodies.mesh.setMatrixAt(number, holder.matrix);
      const flap = Math.sin(t * 12 + one.turn) * 0.8;
      for (const [hand, mesh] of [[1, birds[0].mesh], [-1, birds[1].mesh]]) {
        side.makeRotationZ(hand * flap);
        if (hand < 0) side.scale(mirror);
        mesh.setMatrixAt(number, holder.matrix.clone().multiply(side));
      }
    });
    for (const {mesh} of [...birds, bodies]) mesh.instanceMatrix.needsUpdate = true;
    confetti.list.forEach(({x, y, z, speed, turn}, number) => {
      const reach = 1 + speed * 2.6 * (1 - Math.exp(-since * 0.8));
      const a = Math.atan2(z + 3, x) + since * 0.22 * speed;
      const far = Math.hypot(x, z + 3) * reach * 0.55;
      holder.position.set(Math.cos(a) * far, Math.max(0.1, y + speed * 7 * (1 - Math.exp(-since * 1.1)) - since * 0.9 + Math.sin(t * 3 + turn) * 0.3), -3 + Math.sin(a) * far * 0.7);
      holder.rotation.set(turn + t * 4 * speed, turn * 2 + t * 3, turn * 3);
      holder.scale.setScalar((1 + beatPulse * 0.5) * fading + 1e-4);
      holder.updateMatrix();
      confetti.mesh.setMatrixAt(number, holder.matrix);
    });
    confetti.mesh.instanceMatrix.needsUpdate = true;
  };

  // the camera: up with the horns from below, out to see them all with the little stage, down among what flies, and across the ring
  group.place = (age, long, camera, isTall) => {
    const far = (x, y, z) => (isTall ? [x * 0.7, y * 1.3, z * 1.32] : [x, y, z]);
    glide(camera, [
      [0, far(-9, 1.8, 24), [2, 8, -16], 48], [3.2, far(-3, 3.5, 33), [0, 11, -16], 50],
      [3.2, far(10, 17, 74), [0, 9, -12], 35], [6.4, far(-12, 21, 68), [0, 8, -12], 35],
      [6.4, far(-7, 2.4, 19), [6, 9, -20], 56], [9.1, far(6, 3.4, 22), [-5, 10, -20], 56],
      [9.1, far(40, 24, 20), [-8, 7, -18], 46], [long, far(26, 12, 36), [-3, 8, -16], 46],
    ], age, false);
    if (isTall) camera.fov *= 1.45;
  };
  return group;
}
