// The city of rules the giant boots stride through: dense grey offices with lit windows, streets with the small lights of cars,
// high walls with wire, watchtowers with searchlights, low clouds round the shafts, and dust and a ring of shaking lights at
// every step. What a sole comes down on breaks and stays broken: when each thing is hit is worked out once, at the start.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {burstDust, buildCards, buildPuffMap} from "./boots-dust.js";
import {clamp, smooth} from "./song.js";

const hash = (number) => { const value = Math.sin(number * 41.77 + 2.3) * 27644.437; return value - Math.floor(value); };
const PITCH = 30, STREET = 8;                                                 // from one street to the next, and a street's width
const HEIGHTS = [5, 7, 9, 12, 15];                                            // all below a giant boot's ankle
const FIELD = {x: 360, back: 170, ahead: 470};

const canvas = (wide, high) => Object.assign(document.createElement("canvas"), {width: wide, height: high});
const textureOf = (picture, colour = true) => {
  const map = new THREE.CanvasTexture(picture);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (colour) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};
// an office front, eight windows by eight: the wall with its windows, and what glows of it at night
const fronts = (seed) => {
  const wall = canvas(256, 256), lit = canvas(256, 256);
  const pen = wall.getContext("2d"), glow = lit.getContext("2d");
  pen.fillStyle = "#8b8e98"; pen.fillRect(0, 0, 256, 256);
  glow.fillStyle = "#000"; glow.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row += 1) {
    pen.fillStyle = "#70737d"; pen.fillRect(0, row * 32 + 28, 256, 4);
    for (let col = 0; col < 8; col += 1) {
      const chance = hash(seed + row * 8 + col), x = col * 32 + 8, y = row * 32 + 7;
      pen.fillStyle = "#22252f"; pen.fillRect(x, y, 18, 18);
      if (chance < 0.3) {
        const tone = chance < 0.05 ? "#9fd0ff" : chance < 0.19 ? "#ffd48a" : "#c9a86a";
        glow.fillStyle = pen.fillStyle = tone; glow.fillRect(x + 1, y + 1, 16, 16); pen.fillRect(x + 1, y + 1, 16, 16);
        glow.fillStyle = "#000"; glow.fillRect(x + 8, y, 2, 18);
      }
    }
  }
  return [textureOf(wall), textureOf(lit)];
};
// a block of offices 9 by 9 with a flat roof, a rim round it and a box for the lift
const blockShape = (high) => {
  const body = new THREE.BoxGeometry(9, high, 9).translate(0, high / 2, 0);
  const uv = body.attributes.uv, normal = body.attributes.normal;
  for (let n = 0; n < uv.count; n += 1) {
    if (Math.abs(normal.getY(n)) > 0.5) uv.setXY(n, 0.005, 0.005); else uv.setY(n, uv.getY(n) * high / 9);
  }
  const extras = [[9.4, 0.45, 0.4, 0, high + 0.2, 4.5], [9.4, 0.45, 0.4, 0, high + 0.2, -4.5], [0.4, 0.45, 9.4, 4.5, high + 0.2, 0], [0.4, 0.45, 9.4, -4.5, high + 0.2, 0], [2.4, 1.3, 3, 1.8, high + 0.65, -1.2], [1.2, 0.7, 1.2, -2.2, high + 0.35, 1.8]]
    .map(([w, h, d, x, y, z]) => {
      const box = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
      for (let n = 0; n < box.attributes.uv.count; n += 1) box.attributes.uv.setXY(n, 0.005, 0.005);
      return box;
    });
  return mergeGeometries([body, ...extras], false);
};
// a stretch of high wall, 22 long along x, with a coil of wire on top
const wallShapes = () => {
  const wall = mergeGeometries([new THREE.BoxGeometry(22, 5.4, 0.9).translate(0, 2.7, 0), new THREE.BoxGeometry(22.2, 0.35, 1.3).translate(0, 5.55, 0),
    ...Array.from({length: 7}, (_, n) => new THREE.BoxGeometry(0.7, 5.9, 1.4).translate(-10.5 + n * 3.5, 2.95, 0))], false);
  const coil = new THREE.CatmullRomCurve3(Array.from({length: 265}, (_, n) => new THREE.Vector3(-11 + n / 12, 6.35 + Math.sin(n * 0.79) * 0.55, Math.cos(n * 0.79) * 0.55)));
  return [wall, new THREE.TubeGeometry(coil, 530, 0.055, 4)];
};
// a watchtower: a tapering shaft, a lit cabin and a pointed roof
const towerShape = () => {
  const turned = (points, sides) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
  const dark = mergeGeometries([turned([[1.9, 0], [1.2, 1], [0.85, 14], [2.1, 14.6], [2.1, 15]], 12), turned([[2.4, 17.2], [2.0, 17.7], [0.2, 19.6], [0, 19.7]], 12),
    ...Array.from({length: 8}, (_, n) => new THREE.CylinderGeometry(0.11, 0.11, 2.2, 5).translate(Math.cos(n * 0.785) * 1.9, 16.1, Math.sin(n * 0.785) * 1.9))], false);
  return [dark, turned([[1.5, 15], [1.5, 17.2]], 12)];
};
// the ground of one city square: asphalt with its lane marks round a block's paving, and the lamps' orange pools
const groundMap = () => {
  const picture = canvas(512, 512), pen = picture.getContext("2d"), unit = 512 / PITCH, half = STREET / 2 * unit;
  pen.fillStyle = "#1d1f27"; pen.fillRect(0, 0, 512, 512);
  pen.fillStyle = "#4c4f5a"; pen.fillRect(half, half, 512 - 2 * half, 512 - 2 * half);
  pen.fillStyle = "#33363f"; pen.fillRect(half + 16, half + 16, 512 - 2 * half - 32, 512 - 2 * half - 32);
  pen.fillStyle = "#c9c3ac";
  for (let n = 0; n < 512; n += 46) { pen.fillRect(n, 0, 22, 3); pen.fillRect(n, 509, 22, 3); pen.fillRect(0, n, 3, 22); pen.fillRect(509, n, 3, 22); }
  for (const [x, y] of [[half, half], [512 - half, half], [half, 512 - half], [512 - half, 512 - half], [256, half], [half, 256]]) {
    const fade = pen.createRadialGradient(x, y, 2, x, y, 60);
    fade.addColorStop(0, "rgba(255,190,100,0.75)"); fade.addColorStop(1, "rgba(255,150,60,0)");
    pen.fillStyle = fade; pen.fillRect(x - 60, y - 60, 120, 120);
  }
  return textureOf(picture);
};

// `feet`: the boots' states by time; `falls`: the giant footfalls; `spot`: where the eye will stand in a street; `origin`:
// where the pair is when the city rises
export function buildCity({random, stateOf, from, to, falls, spot, origin}) {
  const group = new THREE.Group();
  const columns = [], rows = [];
  for (let i = Math.floor((-FIELD.x - spot.x) / PITCH); spot.x + i * PITCH < FIELD.x; i += 1) columns.push(i);
  for (let k = Math.floor((origin.z - FIELD.back - spot.z) / PITCH); spot.z + k * PITCH < origin.z + FIELD.ahead; k += 1) rows.push(k);
  const free = (x, z) => Math.hypot(x - origin.x, z - origin.z) > 13;          // the boots start on a small open square

  // ---------- what stands there ----------
  const blocks = [], walls = [], towers = [];
  for (const i of columns) {
    for (const k of rows) {
      const left = spot.x + i * PITCH, near = spot.z + k * PITCH;
      const walled = ((i % 3) + 3) % 3 === 0, crossWalled = ((k % 4) + 4) % 4 === 2;
      for (const [dx, dz] of [[9.5, 9.5], [20.5, 9.5], [9.5, 20.5], [20.5, 20.5]]) {
        const x = left + dx, z = near + dz;
        if (free(x, z)) blocks.push({x, z, kind: Math.floor(random() ** 1.3 * HEIGHTS.length), turn: Math.floor(random() * 4) * Math.PI / 2, tone: 0.55 + random() * 0.5});
      }
      if (walled && free(left + 4.3, near + 15)) walls.push({x: left + 4.3, z: near + 15, turn: Math.PI / 2, h: 6.4});
      if (crossWalled && free(left + 15, near + 4.3)) walls.push({x: left + 15, z: near + 4.3, turn: 0, h: 6.4});
      if ((walled && crossWalled) || (((i % 2) + 2) % 2 === 1 && ((k % 3) + 3) % 3 === 1)) if (free(left + 4.6, near + 4.6)) towers.push({x: left + 4.6, z: near + 4.6, h: 18, phase: random() * 6.283});
    }
  }
  for (const one of blocks) one.h = HEIGHTS[one.kind];

  // ---------- when a sole first comes down on each ----------
  const soles = [];
  for (let t = from; t < to + 1.5; t += 0.05) {
    for (const foot of [0, 1]) {
      const state = stateOf(foot, t);
      // at the start they stand on their open square; later they break what they land on at any size
      if ((state.size < 1.6 && t < from + 4) || state.y > 16) continue;
      soles.push({t, x: state.x, z: state.z, y: state.y, size: state.size, cos: Math.cos(state.yaw), sin: Math.sin(state.yaw)});
    }
  }
  const hitOf = (one, reach) => {
    for (const sole of soles) {
      if (sole.y > one.h) continue;
      const dx = one.x - sole.x, dz = one.z - sole.z, across = dx * sole.cos - dz * sole.sin, along = dx * sole.sin + dz * sole.cos;
      if (Math.abs(across) < 1.6 * sole.size + reach && along > -1.9 * sole.size - reach && along < 4.1 * sole.size + reach) return sole.t;
    }
    return Infinity;
  };
  for (const one of blocks) one.hit = hitOf(one, 3.2);
  for (const one of walls) one.hit = hitOf(one, 4);
  for (const one of towers) one.hit = hitOf(one, 1.5);

  const plain = new THREE.MeshStandardMaterial({color: 0x767b88, roughness: 0.78});
  const instanced = (geometry, material, list, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, list.length));
    mesh.count = list.length;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
    return mesh;
  };
  const setList = [];
  HEIGHTS.forEach((high, kind) => {
    const [map, lit] = fronts(kind * 97 + 5);
    const material = new THREE.MeshStandardMaterial({map, emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 0.72, metalness: 0.1});
    const list = blocks.filter((one) => one.kind === kind);
    const mesh = instanced(blockShape(high), material, list);
    const colour = new THREE.Color();
    list.forEach((one, n) => mesh.setColorAt(n, colour.setRGB(one.tone, one.tone, one.tone * 1.08)));
    setList.push({mesh, list, rise: high + 2});
  });
  const [wallShape, coilShape] = wallShapes();
  setList.push({mesh: instanced(wallShape, plain, walls), list: walls, rise: 8});
  setList.push({mesh: instanced(coilShape, new THREE.MeshStandardMaterial({color: 0xaab0bc, metalness: 0.9, roughness: 0.35}), walls, false), list: walls, rise: 8});
  const [shaft, cabin] = towerShape();
  setList.push({mesh: instanced(shaft, plain, towers), list: towers, rise: 21});
  setList.push({mesh: instanced(cabin, new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.8, 0.8)}), towers, false), list: towers, rise: 21});

  // ---------- the rubble of what was broken ----------
  const broken = [...blocks, ...walls, ...towers].filter((one) => one.hit < Infinity);
  const chunkShape = new THREE.BoxGeometry(2.4, 1.5, 1.9);
  const chunks = instanced(chunkShape, plain, broken.flatMap((one) => [0, 1, 2, 3, 4, 5].map((n) => ({...one, n}))));
  const bits = broken.flatMap((one) => [0, 1, 2, 3, 4, 5].map((n) => {
    const seed = one.x * 3.1 + one.z * 1.7 + n;
    return {x: one.x, z: one.z, hit: one.hit, turn: hash(seed) * 6.283, speed: 4 + hash(seed + 1) * 11, up: 6 + hash(seed + 2) * 12, size: 0.5 + hash(seed + 3) * 1.1, high: one.h * hash(seed + 4)};
  }));

  // ---------- the ground, the cars, the searchlights ----------
  const ground = groundMap();
  const wide = columns.length * PITCH, deep = rows.length * PITCH;
  ground.repeat.set(columns.length, rows.length);
  const paving = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: ground, emissiveMap: ground, emissive: 0x555555, roughness: 0.55, metalness: 0.15}));
  paving.position.set(spot.x + columns[0] * PITCH + wide / 2, 0.02, spot.z + rows[0] * PITCH + deep / 2);
  paving.receiveShadow = true;
  group.add(paving);

  const cars = Array.from({length: 1500}, (_, n) => {
    const along = n % 3 !== 0, way = hash(n + 9) < 0.5 ? -1 : 1;
    const line = (along ? spot.x + columns[Math.floor(hash(n + 3) * columns.length)] * PITCH : spot.z + rows[Math.floor(hash(n + 3) * rows.length)] * PITCH) + way * 1.5;
    return {along, way, line, start: hash(n + 4), speed: 7 + hash(n + 5) * 9};
  });
  const carMesh = instanced(new THREE.BoxGeometry(0.55, 0.4, 1.0), new THREE.MeshBasicMaterial(), cars, false);
  cars.forEach((car, n) => carMesh.setColorAt(n, new THREE.Color(car.way > 0 ? 0xfff0c8 : 0xff2a20).multiplyScalar(car.way > 0 ? 2.6 : 2.2)));

  const beam = new THREE.ConeGeometry(5.5, 90, 24, 1, true).rotateX(Math.PI).translate(0, 45, 0);
  const beams = instanced(beam, new THREE.MeshBasicMaterial({color: 0x9fbfff, transparent: true, opacity: 0.05,depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending}), towers, false);

  // ---------- the clouds, the dust and the ring of lights ----------
  const clouds = buildCards(buildPuffMap(1.2), 0x9a94d0, 70, {opacity: 0.42});
  const dust = buildCards(buildPuffMap(), 0x9c8e96, 3 * 46, {opacity: 0.55});
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 2.0, 0.6)}), 3 * 44);
  lamps.frustumCulled = false;
  group.add(clouds.mesh, dust.mesh, lamps);

  // the searchlights turn in another order of axes, so they have a holder of their own
  const one = new THREE.Object3D(), swung = new THREE.Object3D();
  // `rise` 0 to 1: the city comes up out of the floor; `middle`: where the pair is and how big; `eye`: the camera
  const update = (t, {rise, middle, camera}) => {
    const eye = camera.position;
    group.visible = rise > 0;
    if (!group.visible) return;
    for (const {mesh, list, rise: deepest} of setList) {
      list.forEach((item, n) => {
        const age = t - item.hit, fell = smooth(0, 0.32, age);
        one.position.set(item.x, -(1 - rise) * deepest, item.z);
        one.rotation.set(fell * (hash(item.x + n) - 0.5) * 0.34, item.turn ?? 0, fell * (hash(item.z + n) - 0.5) * 0.34);
        // nothing high stands right before the eye
        const before = Math.hypot(item.x - eye.x, item.z - eye.z) < 34 && eye.y > 3 && item.h > eye.y * 0.6;
        // and once the boots are small again, what stands in the line from the eye to them is lowered out of that line
        let low = 1;
        if (middle.size < 7) {
          const lineX = middle.x - eye.x, lineZ = middle.z - eye.z;
          const along = clamp(((item.x - eye.x) * lineX + (item.z - eye.z) * lineZ) / (lineX * lineX + lineZ * lineZ));
          if (along > 0 && along < 0.97 && Math.hypot(item.x - eye.x - lineX * along, item.z - eye.z - lineZ * along) < 12) low = clamp((eye.y * (1 - along) - 0.5) / item.h, 0.08, 1);
        }
        one.scale.set(1, before ? 0 : Math.min(low, 1 - fell * 0.84), 1);
        if (before) one.scale.setScalar(0);
        one.updateMatrix();
        mesh.setMatrixAt(n, one.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    bits.forEach((bit, n) => {
      const age = t - bit.hit;
      if (age < 0) one.scale.setScalar(0);
      else {
        const flight = Math.min(age, (bit.up + Math.sqrt(bit.up * bit.up + 56 * bit.high)) / 28);
        const out = bit.speed * flight * 0.7;
        one.position.set(bit.x + Math.cos(bit.turn) * (3 + out), Math.max(bit.size * 0.45, bit.high + bit.up * flight - 14 * flight * flight), bit.z + Math.sin(bit.turn) * (3 + out));
        one.rotation.set(bit.turn * 2 + flight * 5, bit.turn, flight * 4 + bit.up);
        // no piece flies right before the eye
        one.scale.setScalar(one.position.y > 3 && one.position.distanceTo(eye) < 45 ? 0 : bit.size);
      }
      one.updateMatrix();
      chunks.setMatrixAt(n, one.matrix);
    });
    chunks.instanceMatrix.needsUpdate = true;

    cars.forEach((car, n) => {
      const low = car.along ? spot.z + rows[0] * PITCH : spot.x + columns[0] * PITCH, long = car.along ? deep : wide;
      const at = low + (((car.start * long + t * car.speed * car.way) % long) + long) % long;
      const x = car.along ? car.line : at, z = car.along ? at : car.line;
      // no car drives under a standing sole
      const covered = Math.hypot(x - middle.x, z - middle.z - middle.size) < middle.size * 5.5;
      one.position.set(x, 0.3, z);
      one.rotation.set(0, car.along ? 0 : Math.PI / 2, 0);
      one.scale.setScalar(covered ? 0 : rise);
      one.updateMatrix();
      carMesh.setMatrixAt(n, one.matrix);
    });
    carMesh.instanceMatrix.needsUpdate = true;
    towers.forEach((tower, n) => {
      swung.position.set(tower.x, 16.4 - (1 - rise) * 21, tower.z);
      swung.rotation.set(0.62 + Math.sin(t * 0.9 + tower.phase * 2) * 0.3, tower.phase + t * 0.75 * (n % 2 ? 1 : -1), 0, "YXZ");
      swung.scale.setScalar(t < tower.hit && Math.hypot(tower.x - eye.x, tower.z - eye.z) > 45 ? rise : 0);
      swung.updateMatrix();
      beams.setMatrixAt(n, swung.matrix);
    });
    beams.instanceMatrix.needsUpdate = true;

    // low clouds round the shafts, turning slowly
    const size = middle.size;
    for (let n = 0; n < 70; n += 1) {
      const turn = hash(n + 20) * 6.283 + t * 0.09 * (n % 2 ? 1 : -1.3), far = size * (5 + hash(n + 21) * 12);
      const x = middle.x + Math.cos(turn) * far, z = middle.z + size + Math.sin(turn) * far;
      const big = size * (2.4 + hash(n + 22) * 3.4) * smooth(3, 6, size);
      clouds.set(n, x, size * (2.6 + hash(n + 23) * 1.4), z, Math.hypot(x - eye.x, z - eye.z) < big * 2 ? 0 : big, camera, hash(n + 24) * 0.5 - 0.25);
    }
    clouds.done();
    dust.material.opacity = eye.y < 3 ? 0.18 : 0.55;                          // thin for an eye that stands inside it
    const landed = falls.filter((fall) => fall.at <= t).slice(-3);
    for (let k = 0; k < 3; k += 1) {
      const hit = landed[k];
      burstDust(dust, k * 46, 46, hit, t, camera, k * 100 + Math.round((hit?.at ?? 0) * 10));
      const age = hit ? t - hit.at : 9;
      for (let n = 0; n < 44; n += 1) {
        one.rotation.set(0, 0, 0);
        if (age < 1.5) {
          const turn = n / 44 * 6.283, far = hit.size * (3.4 + age * 3.6), shake = Math.exp(-age * 2);
          one.position.set(hit.x + Math.cos(turn) * far + Math.sin(t * 47 + n * 3) * shake * 1.4, 1.2 + Math.abs(Math.sin(t * 31 + n * 5)) * shake * 4, hit.z + hit.size * 1.1 + Math.sin(turn) * far * 1.3 + Math.cos(t * 41 + n) * shake * 1.4);
          one.scale.setScalar(Math.hypot(one.position.x - eye.x, one.position.z - eye.z) > 7 ? (1 - age / 1.5) * (0.8 + 0.5 * Math.sin(t * 53 + n * 7)) * (0.5 + hit.size * 0.11) : 0);
        } else one.scale.setScalar(0);
        one.updateMatrix();
        lamps.setMatrixAt(k * 44 + n, one.matrix);
      }
    }
    dust.done();
    lamps.instanceMatrix.needsUpdate = true;
  };
  return {group, update, broken: broken.length, blocks: blocks.length};
}
