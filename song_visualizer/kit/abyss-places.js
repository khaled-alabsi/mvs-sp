// Two places of the deep, each with its own colour and shape: a drowned city round a great well, its windows an equalizer, and a living
// whale so large that one eye of it fills the picture, with lights along its flank that are an equalizer too.
import * as THREE from "three";
import {mergeGeometries, mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {fbm, loft, noise, paintGrime, paintTexture, readKeys} from "./abyss-common.js";
import {lightEdges, rockShape} from "./abyss-world.js";
import {clamp, smooth} from "./song.js";

export const CITY = -193;                 // the height of its paving
const WELL = 9.5;                         // half the width of the well the diver sinks through

const add = (parent, geometry, material, spot, turn) => {
  const mesh = new THREE.Mesh(geometry, material);
  if (spot) mesh.position.set(...spot);
  if (turn) mesh.rotation.set(...turn);
  parent.add(mesh);
  return mesh;
};

export function buildCity(random) {
  const group = new THREE.Group();
  const masonry = paintTexture(512, 512, (pen, w, h) => {
    paintGrime(pen, w, h, "#9a9488", [["#3a362e", 260, 8, 0.45], ["#d8d0b8", 160, 6, 0.4], ["#4a7a5a", 120, 18, 0.45], ["#8a4a3a", 60, 12, 0.35]], random);
    pen.strokeStyle = "rgba(24,20,16,0.75)";          // courses of dressed stone
    pen.lineWidth = 3;
    for (let row = 0; row < 16; row += 1) {
      pen.beginPath(); pen.moveTo(0, row * 32); pen.lineTo(w, row * 32); pen.stroke();
      for (let x = (row % 2) * 32; x < w; x += 64) { pen.beginPath(); pen.moveTo(x, row * 32); pen.lineTo(x, row * 32 + 32); pen.stroke(); }
    }
  }, {repeat: [3, 3]});
  const stone = lightEdges(new THREE.MeshStandardMaterial({map: masonry, bumpMap: masonry, bumpScale: 4, roughness: 0.8, color: 0xc0c8b8, side: THREE.DoubleSide}), 0.3, 0.7);
  const gold = lightEdges(new THREE.MeshStandardMaterial({color: 0xb08a4a, roughness: 0.42, metalness: 0.75, map: masonry, bumpMap: masonry, bumpScale: 3, side: THREE.DoubleSide}), 0.5, 0.6);

  // The paving, open over the well
  const paving = new THREE.RingGeometry(WELL, 62, 90, 14).rotateX(-Math.PI / 2);
  const spots = paving.attributes.position;
  const uv = paving.attributes.uv;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, z] = [spots.getX(index), spots.getZ(index)];
    spots.setY(index, (noise(x * 0.4, z * 0.4) - 0.5) * 0.8 - smooth(44, 62, Math.hypot(x, z)) * 9);
    uv.setXY(index, x / 16, z / 16);
  }
  paving.computeVertexNormals();
  add(group, paving, stone);
  add(group, new THREE.CylinderGeometry(WELL, WELL * 0.85, 14, 80, 6, true), stone, [0, -7, 0]);
  add(group, new THREE.TorusGeometry(WELL, 0.45, 10, 90), gold, [0, 0.3, 0], [Math.PI / 2, 0, 0]);
  add(group, new THREE.TorusGeometry(17.5, 0.3, 8, 120), gold, [0, 0.3, 0], [Math.PI / 2, 0, 0]);

  // A column: fluted, with a base and a head; a broken one ends in a jagged stump
  const column = (high, wide, isBroken, seed) => {
    const shaft = loft((v, angle) => {
      const flute = 1 - Math.abs(Math.sin(angle * 8)) * 0.1;
      const foot = v < 0.05 ? 1.35 : v > 0.94 && !isBroken ? 1.4 : 1;
      const jag = isBroken && v > 0.9 ? (fbm(Math.cos(angle) * 3, Math.sin(angle) * 3, seed) - 0.5) * 2.2 : 0;
      const shut = v > 0.995 ? 0.15 : 1;
      return [Math.cos(angle) * wide * flute * foot * shut, v * high + jag, -Math.sin(angle) * wide * flute * foot * shut];
    }, 40, 48);
    return shaft;
  };
  for (let number = 0; number < 18; number += 1) {                           // round the well
    const round = number / 18 * Math.PI * 2;
    const isBroken = random() < 0.55;
    const high = isBroken ? 2 + random() * 6 : 10;
    add(group, column(high, 0.62, isBroken, number), stone, [Math.cos(round) * 13.5, 0, Math.sin(round) * 13.5], [(random() - 0.5) * 0.08, random() * 6, (random() - 0.5) * 0.08]);
  }
  for (let number = 0; number < 16; number += 1) {                           // drums that have fallen
    const [round, far] = [random() * 6.28, 11 + random() * 30];
    add(group, column(1.2 + random() * 1.6, 0.65, false, number), stone, [Math.cos(round) * far, 0.55, Math.sin(round) * far], [Math.PI / 2, 0, random() * 6.28]);
  }
  // Arches: two piers and a half ring
  for (const [round, far, wide] of [[4.1, 22, 4.2], [5.3, 24, 3.6], [2.4, 26, 5], [0.7, 23, 3.4]]) {
    const arch = new THREE.Group();
    arch.position.set(Math.cos(round) * far, 0, Math.sin(round) * far);
    arch.rotation.y = -round + Math.PI / 2;
    for (const half of [-1, 1]) add(arch, column(8, 0.85, false, 3), stone, [half * wide, 0, 0]);
    add(arch, new THREE.TorusGeometry(wide, 0.9, 8, 40, Math.PI), stone, [0, 8, 0]);
    add(arch, new THREE.TorusGeometry(wide - 0.95, 0.16, 8, 40, Math.PI), gold, [0, 8, 0]);
    group.add(arch);
  }
  // Two halls with broken domes on rings of columns
  for (const [round, far, size] of [[4.7, 33, 9], [1.4, 38, 7]]) {
    const hall = new THREE.Group();
    hall.position.set(Math.cos(round) * far, 0, Math.sin(round) * far);
    for (let number = 0; number < 14; number += 1) add(hall, column(7, 0.6, false, 5), stone, [Math.cos(number / 14 * 6.28) * size, 0, Math.sin(number / 14 * 6.28) * size]);
    add(hall, new THREE.TorusGeometry(size, 0.8, 8, 60), stone, [0, 7.3, 0], [Math.PI / 2, 0, 0]);
    add(hall, loft((v, angle) => {
      const up = v * 1.35;
      const jag = v > 0.8 ? (fbm(Math.cos(angle) * 2, Math.sin(angle) * 2, size) - 0.5) * size * 0.7 : 0;
      return [Math.cos(angle) * Math.cos(up) * size, 7.4 + Math.sin(up) * size * 0.85 + jag, -Math.sin(angle) * Math.cos(up) * size];
    }, 20, 56), gold);
    group.add(hall);
  }
  // Round towers with rows of arched windows. Each tower listens to a band; its windows light from the foot up as the band grows
  const TOWERS = 26;
  const ROWS = 7;
  const AROUND = 8;
  const arch = new THREE.Shape();
  arch.moveTo(-0.5, 0);
  arch.lineTo(-0.5, 0.9);
  arch.absarc(0, 0.9, 0.5, Math.PI, 0, true);
  arch.lineTo(0.5, 0);
  arch.lineTo(-0.5, 0);
  const windows = new THREE.InstancedMesh(new THREE.ShapeGeometry(arch, 10), new THREE.MeshBasicMaterial({side: THREE.DoubleSide, toneMapped: true}), TOWERS * ROWS * AROUND);
  const stand = new THREE.Object3D();
  const towers = Array.from({length: TOWERS}, (_, number) => {
    const round = number / TOWERS * Math.PI * 2 + random() * 0.12;
    const far = 27 + (number % 3) * 8 + random() * 5;
    const wide = 1.8 + random() * 1.7;
    const high = 9 + random() * 17;
    const [x, z] = [Math.cos(round) * far, Math.sin(round) * far];
    add(group, loft((v, angle) => {
      const ledge = 1 + (Math.abs((v * ROWS) % 1 - 0.95) < 0.06 ? 0.16 : 0);
      const jag = v > 0.9 ? (fbm(Math.cos(angle) * 2, Math.sin(angle) * 2, number) - 0.45) * 5 : 0;
      return [Math.cos(angle) * wide * ledge * (1 - v * 0.14), v * high + jag, -Math.sin(angle) * wide * ledge * (1 - v * 0.14)];
    }, 36, 40), stone, [x, 0, z]);
    for (let row = 0; row < ROWS; row += 1) {
      for (let side = 0; side < AROUND; side += 1) {
        const angle = side / AROUND * Math.PI * 2;
        const at = (row + 0.25) / ROWS * high * 0.92;
        const out = wide * (1 - at / high * 0.14) * 1.02;
        stand.position.set(x + Math.cos(angle) * out, at, z + Math.sin(angle) * out);
        stand.rotation.set(0, -angle + Math.PI / 2, 0);
        stand.scale.set(wide * 0.26, high / ROWS * 0.36, 1);
        stand.updateMatrix();
        windows.setMatrixAt((number * ROWS + row) * AROUND + side, stand.matrix);
      }
    }
    return {round, share: 1 - Math.abs(number / (TOWERS / 2) - 1)};
  });
  windows.frustumCulled = false;
  group.add(windows);
  // Rubble and growth
  const rubble = new THREE.InstancedMesh(rockShape(11, 2), stone, 240);
  for (let index = 0; index < 240; index += 1) {
    const [round, far] = [random() * 6.28, WELL + 1 + random() ** 1.5 * 40];
    stand.position.set(Math.cos(round) * far, 0.2, Math.sin(round) * far);
    stand.rotation.set(random() * 3, random() * 6, random() * 3);
    stand.scale.setScalar(0.2 + random() ** 3 * 1.6);
    stand.updateMatrix();
    rubble.setMatrixAt(index, stand.matrix);
  }
  rubble.frustumCulled = false;
  group.add(rubble);
  group.position.y = CITY;

  const colour = new THREE.Color();
  return {group,
    // `levelAt(share)` is how loud the band at a share of the range is
    show(t, levelAt, beat) {
      towers.forEach((tower, number) => {
        const level = clamp(levelAt(0.03 + tower.share * 0.86));
        for (let row = 0; row < ROWS; row += 1) {
          const lit = smooth(0, 0.14, level * 1.25 - row / ROWS);
          colour.setHSL(0.09 + row / ROWS * 0.06 + (number % 5 === 0 ? 0.36 : 0), 0.95, 0.55).multiplyScalar(0.03 + lit * (1.3 + beat * 1.2));
          for (let side = 0; side < AROUND; side += 1) windows.setColorAt((number * ROWS + row) * AROUND + side, colour);
        }
      });
      windows.instanceColor.needsUpdate = true;
    },
  };
}

// Along the whale from the snout back: [z, half width, height of the back, depth of the belly]
const WHALE = [[34, 0.3, 0.5, 0.5], [32, 3.4, 2.6, 2.6], [27, 6.4, 5, 5.4], [19, 9, 7.6, 8.6], [8, 11, 10, 11.5], [-4, 10.8, 10.6, 12], [-18, 9, 9.4, 9.4], [-32, 6, 6.4, 6], [-46, 3, 3.6, 3], [-56, 1.4, 1.8, 1.4], [-60, 0.4, 0.5, 0.4]];
const whaleAt = (z, column) => readKeys([...WHALE].reverse(), z, column);
const EYE_Z = 12;
const EYE_Y = -2.2;
const EYE_BIG = 3.4;

export function buildGreatWhale(random) {
  const group = new THREE.Group();
  // Its eyes look out from both sides
  const eyeAt = (half) => {
    const sin = EYE_Y / whaleAt(EYE_Z, 3);
    return new THREE.Vector3(half * Math.sqrt(1 - sin * sin) * whaleAt(EYE_Z, 1), EYE_Y, EYE_Z);
  };
  const hide = paintTexture(1024, 1024, (pen, w, h) => {
    paintGrime(pen, w, h, "#46586c", [["#121a26", 700, 13, 0.5], ["#a8bccc", 420, 7, 0.45], ["#2a4a52", 200, 34, 0.35], ["#dce6ea", 700, 2.4, 0.55]], random);
    pen.lineCap = "round";
    for (let number = 0; number < 130; number += 1) {          // old scars
      const [x, y, turn, long] = [random() * w, random() * h, random() * 6.28, 14 + random() * 80];
      pen.strokeStyle = random() < 0.6 ? "rgba(200,215,222,0.6)" : "rgba(8,12,20,0.7)";
      pen.lineWidth = 1 + random() * 2.5;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + Math.cos(turn) * long / 2 + 8, y + Math.sin(turn) * long / 2 - 8, x + Math.cos(turn) * long, y + Math.sin(turn) * long);
      pen.stroke();
    }
  }, {repeat: [3, 4]});
  const pores = paintTexture(512, 512, (pen, w, h) => {
    paintGrime(pen, w, h, "#808080", [["#f0f0f0", 1600, 4, 0.6], ["#101010", 1200, 4, 0.6]], random);
    pen.strokeStyle = "rgba(0,0,0,0.6)";
    pen.lineWidth = 2;
    for (let number = 0; number < 260; number += 1) {
      const [x, y] = [random() * w, random() * h];
      pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + 20, y + (random() - 0.5) * 16, x + 40, y + (random() - 0.5) * 10); pen.stroke();
    }
  }, {isColour: false, repeat: [9, 12]});
  const skin = new THREE.MeshPhysicalMaterial({map: hide, bumpMap: pores, bumpScale: 6, roughness: 0.55, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.6, emissive: 0x03070e, side: THREE.DoubleSide});
  const eyes = [eyeAt(1), eyeAt(-1)];
  const point = new THREE.Vector3();
  const body = loft((v, angle) => {
    const z = 34 - v * 94;
    const [wide, up, down] = [whaleAt(z, 1), whaleAt(z, 2), whaleAt(z, 3)];
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    point.set(cos * wide, sin * (sin > 0 ? up : down), z);
    let grow = 1 + (fbm(cos * 4, z * 0.22, sin * 4) - 0.5) * 0.07;
    // Folds round each eye, deepest close to it
    const near = Math.min(point.distanceTo(eyes[0]), point.distanceTo(eyes[1]));
    grow -= Math.exp(-(((near - EYE_BIG) / 1.5) ** 2)) * 0.02;
    grow += Math.sin(near * 3.4 + fbm(z * 0.6, angle * 4) * 3) * 0.017 * smooth(EYE_BIG * 3, EYE_BIG * 1.2, near);
    grow += Math.exp(-(((near - EYE_BIG * 1.25) / 0.55) ** 2)) * 0.05;
    // The line of the mouth, and the pleats of the throat
    grow -= Math.exp(-(((sin + 0.46 - (z - 14) * 0.006) / 0.025) ** 2)) * 0.06 * smooth(-6, 2, z);
    if (sin < -0.55) grow -= Math.pow(Math.abs(Math.sin(angle * 34)), 0.35) * -0.028 * smooth(-30, -16, z) * smooth(34, 24, z);
    return [point.x * grow, point.y * grow, z];
  }, 420, 260);
  add(group, body, skin);

  // Each eye: a wet ball with a ringed iris, and lids that close now and then
  const iris = paintTexture(512, 512, (pen, w, h) => {
    pen.fillStyle = "#141c24";
    pen.fillRect(0, 0, w, h);
    const ring = pen.createRadialGradient(256, 256, 36, 256, 256, 165);
    for (const [at, tint] of [[0, "#ffd070"], [0.28, "#c8701c"], [0.6, "#2a8a80"], [0.86, "#103a44"], [1, "#05080c"]]) ring.addColorStop(at, tint);
    pen.fillStyle = ring;
    pen.beginPath(); pen.arc(256, 256, 165, 0, 6.29); pen.fill();
    for (let line = 0; line < 420; line += 1) {
      const [a, r] = [random() * 6.29, 50 + random() * 40];
      pen.strokeStyle = random() < 0.5 ? "rgba(255,226,150,0.45)" : "rgba(10,20,20,0.5)";
      pen.lineWidth = 1 + random() * 2;
      pen.beginPath(); pen.moveTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); pen.lineTo(256 + Math.cos(a) * (r + 25 + random() * 60), 256 + Math.sin(a) * (r + 25 + random() * 60)); pen.stroke();
    }
    pen.fillStyle = "#010203";
    pen.beginPath(); pen.ellipse(256, 256, 78, 52, 0, 0, 6.29); pen.fill();
  });
  // The picture is laid flat on the front of the ball
  const ballShape = new THREE.SphereGeometry(EYE_BIG, 64, 48);
  const ballSpots = ballShape.attributes.position;
  for (let index = 0; index < ballSpots.count; index += 1) {
    const front = ballSpots.getZ(index) > 0;
    ballShape.attributes.uv.setXY(index, front ? 0.5 + ballSpots.getX(index) / EYE_BIG * 0.5 : 0, front ? 0.5 + ballSpots.getY(index) / EYE_BIG * 0.5 : 0);
  }
  const wet = new THREE.MeshPhysicalMaterial({map: iris, emissiveMap: iris, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.06, clearcoat: 1, envMapIntensity: 1.3});
  const lidShape = (half) => loft((v, angle) => {                // a thick lid over the upper or lower part of the ball
    const round = (v - 0.5) * 2.5;
    const open = angle / (Math.PI * 2);
    const up = 0.55 + open * 1.0;
    const out = EYE_BIG * (1.04 + Math.sin(open * Math.PI) * 0.12 + noise(v * 30, open * 8) * 0.04);
    return [Math.sin(round) * Math.cos(up) * out, half * Math.sin(up) * out, Math.cos(round) * Math.cos(up) * out];
  }, 40, 20, {closed: false});
  const lids = [];
  for (const half of [1, -1]) {
    const holder = new THREE.Group();
    holder.position.copy(eyeAt(half)).multiplyScalar(1);
    holder.position.x -= half * EYE_BIG * 0.52;
    holder.rotation.y = half * Math.PI / 2;
    const ball = add(holder, ballShape, wet);
    const upper = add(holder, lidShape(1), skin);
    const lower = add(holder, lidShape(-1), skin);
    // Thick rings of skin round the ball, so it sits deep in its socket
    add(holder, new THREE.TorusGeometry(EYE_BIG * 0.98, 0.85, 20, 72), skin, [0, 0, EYE_BIG * 0.44]).scale.set(1.04, 0.86, 1);
    add(holder, new THREE.TorusGeometry(EYE_BIG * 1.38, 0.55, 14, 80), skin, [0, 0, EYE_BIG * 0.3]).scale.set(1.1, 0.84, 1);
    lids.push({upper, lower, ball});
    group.add(holder);
  }
  // Barnacles in clusters on the snout, the chin and behind the eyes
  const barnacle = mergeGeometries([new THREE.CylinderGeometry(0.16, 0.34, 0.3, 9, 1, true), new THREE.TorusGeometry(0.16, 0.05, 6, 9).rotateX(Math.PI / 2).translate(0, 0.15, 0)]);
  const shells = new THREE.InstancedMesh(barnacle, new THREE.MeshStandardMaterial({color: 0xbfc4b8, roughness: 0.75, side: THREE.DoubleSide}), 700);
  const stand = new THREE.Object3D();
  const out = new THREE.Vector3();
  let clusterZ = 0;
  let clusterAngle = 0;
  for (let index = 0; index < 700; index += 1) {
    if (index % 35 === 0) [clusterZ, clusterAngle] = [-20 + random() * 50, random() * 6.28];
    const z = clusterZ + (random() - 0.5) * 3;
    const angle = clusterAngle + (random() - 0.5) * 0.3;
    const sin = Math.sin(angle);
    stand.position.set(Math.cos(angle) * whaleAt(z, 1), sin * whaleAt(z, sin > 0 ? 2 : 3), z);
    const tooNear = stand.position.distanceTo(eyes[0]) < EYE_BIG * 2 || stand.position.distanceTo(eyes[1]) < EYE_BIG * 2;
    stand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out.set(Math.cos(angle), sin, 0.12).normalize());
    stand.scale.setScalar(tooNear ? 0 : 0.3 + random() * random() * 1.4);
    stand.updateMatrix();
    shells.setMatrixAt(index, stand.matrix);
  }
  group.add(shells);
  // Fins
  const fin = (stationList, thick) => loft((v, angle) => {
    const at = v * (stationList.length - 1);
    const low = Math.min(stationList.length - 2, Math.floor(at));
    const [o, front, back] = [0, 1, 2].map((column) => stationList[low][column] + (stationList[low + 1][column] - stationList[low][column]) * (at - low));
    const share = (Math.cos(angle) + 1) / 2;
    return [o, Math.sin(angle) * thick * (1 - v * 0.8), back + (front - back) * share];
  }, 30, 24);
  const flippers = [1, -1].map((half) => {
    const holder = new THREE.Group();
    holder.position.set(half * 8, -8, -1);
    const mesh = add(holder, fin([[0, 3, -3.4], [8, 1.4, -4], [17, -4, -8], [23, -10, -11]], 1), skin);
    mesh.scale.x = half;
    group.add(holder);
    return {holder, half};
  });
  const tail = new THREE.Group();
  tail.position.z = -58;
  for (const half of [1, -1]) add(tail, fin([[0, 3, -2], [6, 1, -5], [12, -4, -9], [17, -10, -11]], 0.8), skin).scale.x = half;
  group.add(tail);
  // Lights along each flank, an equalizer from the head to the tail
  const BANDS = 40;
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial(), BANDS * 2 * 3);
  group.add(lamps);
  group.traverse((part) => { part.frustumCulled = false; });
  const colour = new THREE.Color();

  return {group, eyeAt,
    // `levelAt(share)` is how loud the band at a share of the range is; `look` where the eyes turn to, in the world
    show(t, {levelAt, beat, look}) {
      tail.rotation.x = Math.sin(t * 0.8) * 0.22;
      for (const {holder, half} of flippers) holder.rotation.z = -half * (0.55 + Math.sin(t * 0.7) * 0.14);
      const blink = Math.exp(-((((t + 1.3) % 6.5) - 3) ** 2) * 40);
      group.updateMatrixWorld(true);
      for (const {upper, lower, ball} of lids) {
        upper.rotation.x = blink * 0.6;
        lower.rotation.x = -blink * 0.45;
        const aim = ball.parent.worldToLocal(point.copy(look)).normalize();
        ball.rotation.set(clamp(-aim.y, -0.3, 0.3), clamp(aim.x, -0.35, 0.35), 0);
      }
      for (let band = 0; band < BANDS; band += 1) {
        const level = clamp(levelAt(0.03 + band / BANDS * 0.86));
        const z = 24 - band * 1.75;
        for (let row = 0; row < 3; row += 1) {
          const lit = smooth(0, 0.16, level * 1.2 - row / 3);
          colour.setHSL(0.48 + band / BANDS * 0.32, 0.95, 0.56).multiplyScalar(0.05 + lit * (1.6 + beat));
          for (const [number, half] of [[0, 1], [1, -1]]) {
            const angle = -0.62 + row * 0.085;
            stand.position.set(half * Math.cos(angle) * whaleAt(z, 1) * 1.035, Math.sin(angle) * whaleAt(z, 3) * 1.035, z);
            stand.scale.setScalar(0.45 + lit * 0.55);
            stand.rotation.set(0, 0, 0);
            stand.updateMatrix();
            const index = (band * 3 + row) * 2 + number;
            lamps.setMatrixAt(index, stand.matrix);
            lamps.setColorAt(index, colour);
          }
        }
      }
      lamps.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = true;
    },
  };
}
