// Two extreme events of the effect `pinball` and the calm flight (`multiball` is in pinball-vehicles.js). `tilt`: what lies loose slides and
// falls while the table is lifted. `launch`: a road into the sky, clouds, stars.
// Every place is a formula of the time, so any moment can be drawn alone.
import * as THREE from "three";
import {ball, bar, box, buildBin, can, gloss, lamp, lathe, letters, matte, metal, picture, ring, tube} from "./pinball-shapes.js";
import {buildDecks, buildPaints} from "./pinball-machines.js";
import {clamp, mix, smooth} from "./song.js";

export const GATE = -776;

const holder = new THREE.Object3D();
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

// What lies loose on the main street and slides when the table is lifted, and lanterns on wires that hang the way down really is
export function buildLoose(random) {
  buildPaints();
  const group = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial();
  const make = (parts) => { const bin = buildBin(); for (const [geometry, spot] of parts) bin.add(geometry, paint, spot); return bin.finish(new THREE.Group()).children[0].geometry; };
  const shapes = [
    make([[box(1.2, 1.2, 1.2, 0.1), {y: 0.6}], [box(1.3, 0.14, 1.3), {y: 0.3}], [box(1.3, 0.14, 1.3), {y: 0.95}]]),
    make([[lathe([[0.001, 0], [0.5, 0], [0.62, 0.7], [0.5, 1.4], [0.001, 1.4]], 18), {}], [ring(0.6, 0.05, 20, 6), {y: 0.45, rx: Math.PI / 2}], [ring(0.6, 0.05, 20, 6), {y: 0.95, rx: Math.PI / 2}]]),
    make([[box(2.4, 0.16, 0.8, 0.05), {y: 0.55}], [box(2.4, 0.6, 0.14, 0.05), {y: 1.0, z: -0.36}], [box(0.14, 0.55, 0.7), {x: -1, y: 0.28}], [box(0.14, 0.55, 0.7), {x: 1, y: 0.28}]]),
    make([[lathe([[0.3, 0], [0.24, 0.15], [0.24, 0.8], [0.3, 0.9], [0.2, 1.15], [0.001, 1.2]], 14), {}], [can(0.12, 0.12, 0.75, 10), {y: 0.55, rz: Math.PI / 2}]]),
    make([[can(0.55, 0.55, 0.12, 24), {y: 0.5, rz: Math.PI / 2}], [ring(0.45, 0.05, 24, 6), {y: 0.5, ry: Math.PI / 2}]]),
    make([[can(0.9, 1.0, 0.1, 6), {y: 2.2}], [bar([0, 0, 0], [0, 2.2, 0], 0.07), {}], [can(0.6, 0.6, 0.1, 16), {y: 1.1}]]),
  ];
  const colourList = [0xd89040, 0x2a8a90, 0xb83848, 0xf0c020, 0xffd060, 0xf0488c];
  const material = gloss(0xffffff, {roughness: 0.4, metalness: 0.2});
  const kinds = shapes.map((geometry, kind) => {
    const mesh = new THREE.InstancedMesh(geometry, material, 50);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    const items = Array.from({length: 50}, (_, number) => {
      mesh.setColorAt(number, new THREE.Color(colourList[(kind + (random() < 0.25 ? 1 : 0)) % 6]));
      const onRoad = random() < 0.35;
      return {x: (random() < 0.5 ? -1 : 1) * (onRoad ? 2.5 + random() * 4 : 7.6 + random() * 5), z: -545 - random() * 190, late: random() * 4.5, pull: 4 + random() * 7,
              turn: random() * 6.28, spin: (random() - 0.5) * 9, size: 0.8 + random() * 0.6, drift: (random() - 0.5) * 2.6};
    });
    group.add(mesh);
    return {mesh, items};
  });
  const lanterns = [];
  const wire = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, 0.5, 0), matte(0x202028), 120);
  const ribs = picture(256, 128, (pen) => {          // paper lanterns: bright in the middle, ribs, dark caps
    const glow = pen.createLinearGradient(0, 0, 0, 128);
    glow.addColorStop(0, "#222"); glow.addColorStop(0.18, "#666"); glow.addColorStop(0.55, "#fff"); glow.addColorStop(0.85, "#777"); glow.addColorStop(1, "#222");
    pen.fillStyle = glow; pen.fillRect(0, 0, 256, 128);
    pen.fillStyle = "rgba(0,0,0,0.45)";
    for (let x = 0; x < 256; x += 16) pen.fillRect(x, 0, 3, 128);
    for (let y = 30; y < 120; y += 18) pen.fillRect(0, y, 256, 2);
  });
  const lantern = new THREE.InstancedMesh(lathe([[0.001, -0.9], [0.24, -0.86], [0.52, -0.62], [0.7, -0.2], [0.72, 0.1], [0.6, 0.45], [0.3, 0.7], [0.14, 0.75], [0.14, 0.95]], 28), new THREE.MeshBasicMaterial({map: ribs}), 120);
  for (let number = 0; number < 40; number += 1) {
    for (const [column, x] of [-5.5, 0, 5.5].entries()) {
      lanterns.push({x, z: -512 - number * 6.6, phase: random() * 6, high: 9.6 - (x ? 0.3 : 0)});
      lantern.setColorAt(number * 3 + column, new THREE.Color([0xff4a58, 0xffb030, 0x30e8d8][(number + column) % 3]).multiplyScalar(1.35));
    }
  }
  const lines = buildBin();
  for (let number = 0; number < 40; number += 1) {
    const z = -512 - number * 6.6;
    lines.add(tube([[-10.6, 10.4, z], [0, 9.8, z], [10.6, 10.4, z]], 0.04, {sides: 5, steps: 16}), matte(0x202028));
    for (const x of [-10.6, 10.6]) lines.add(bar([x, 0, z], [x, 10.5, z], 0.14, 8), metal(0x2a4a58, 0.4));
  }
  lines.finish(group);
  wire.frustumCulled = lantern.frustumCulled = false;
  group.add(wire, lantern);
  const down = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  // `from` the start of the lifting or null, `lift` the table's angle, `car` leaves its way free
  group.show = (t, from, lift, car, eye) => {                   // `eye` is the camera: no lantern hangs in front of it
    for (const {mesh, items} of kinds) {
      items.forEach((item, number) => {
        const own = from === null ? 0 : Math.max(0, t - from - 0.7 - item.late * (1 - item.pull / 14));
        const way = 0.5 * item.pull * own * own;
        let x = item.x + item.drift * own;
        const z = item.z + way;
        const near = clamp(1 - (Math.abs(z - car.z) - 4) / 5);
        if (near > 0 && Math.abs(x - car.x) < 3.2) x = mix(x, car.x + (x >= car.x ? 3.2 : -3.2), near);
        holder.position.set(x, own > 0 ? Math.abs(Math.sin(way * 0.22 + item.turn)) * Math.min(3.5, own * 1.4) : 0, z);
        holder.rotation.set(item.spin * own * 0.6, item.turn + item.spin * own * 0.3, item.spin * own * 0.4);
        holder.scale.setScalar(item.size);
        holder.updateMatrix();
        mesh.setMatrixAt(number, z > car.z + 170 ? hidden : holder.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    lanterns.forEach((item, number) => {
      down.set(0, -Math.cos(lift), Math.sin(lift));
      const swing = Math.sin(t * 3.1 + item.phase) * (0.05 + Math.min(0.4, lift * 0.35));
      down.x += swing;
      down.z += Math.cos(t * 2.3 + item.phase) * 0.05;
      down.normalize();
      const long = 2.6;
      quaternion.setFromUnitVectors(up, down);
      holder.position.set(item.x, item.high, item.z);
      holder.quaternion.copy(quaternion);
      holder.scale.set(1, long, 1);
      holder.updateMatrix();
      wire.setMatrixAt(number, holder.matrix);
      holder.position.addScaledVector(down, long + 0.7);
      holder.quaternion.setFromUnitVectors(up, down.negate());
      holder.scale.setScalar(1);
      holder.updateMatrix();
      const isAtLens = holder.position.distanceTo(eye) < 8;
      lantern.setMatrixAt(number, isAtLens ? hidden : holder.matrix);
      if (isAtLens) wire.setMatrixAt(number, hidden);
    });
    wire.instanceMatrix.needsUpdate = lantern.instanceMatrix.needsUpdate = true;
  };
  return group;
}

const SKY_ROAD = [[0, 0.3, -512], [0, 1.5, -540], [0, 10, -575], [6, 30, -605], [26, 52, -610], [44, 72, -580], [40, 92, -540], [14, 108, -515], [-20, 122, -522], [-40, 136, -555],
                  [-32, 150, -600], [0, 162, -620], [30, 172, -605]];

function paintCloud() {
  return picture(256, 256, (pen) => {
    const chance = (number) => Math.abs(Math.sin(number * 91.7 + 3.1) * 4375.85) % 1;
    for (let number = 0; number < 420; number += 1) {     // a heap of puffs: large below, small and torn at the rim
      const across = (chance(number) - 0.5) * 2;
      const high = chance(number + 500) ** 1.4 * (1 - across * across) * 62;
      const radius = 4 + chance(number + 900) ** 2 * 26 * (1 - Math.abs(across) * 0.7);
      const [x, y] = [128 + across * 96, 148 - high + (chance(number + 1300) - 0.5) * 22];
      const soft = pen.createRadialGradient(x, y - radius * 0.35, 0, x, y, radius);
      soft.addColorStop(0, `rgba(255,255,255,${0.1 + chance(number + 1700) * 0.14})`); soft.addColorStop(0.75, "rgba(150,150,190,0.07)"); soft.addColorStop(1, "rgba(255,255,255,0)");
      pen.fillStyle = soft; pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  });
}

// The road into the sky. `shareAt(age)` says how far the car is, `hitList` the moments at which it passes a star
export function buildLaunch(random, hitList, shareAt) {
  buildPaints();
  const path = new THREE.CatmullRomCurve3(SKY_ROAD.map((spot) => new THREE.Vector3(...spot)), false, "centripetal");
  const group = new THREE.Group();
  const points = path.getSpacedPoints(220);
  group.add(buildDecks([points], 4.2, {hasPillars: false}));
  const dashes = new THREE.InstancedMesh(box(0.3, 0.06, 2.2, 0.02, 1), new THREE.MeshBasicMaterial(), 660);    // lit lines that run up into the sky
  for (let number = 0; number < 660; number += 1) {
    const share = Math.floor(number / 3) / 219.5;
    const spot = path.getPointAt(share);
    const way = path.getTangentAt(share);
    const off = (number % 3 - 1) * 2.7;
    holder.position.set(spot.x - way.z * off, spot.y + 0.06, spot.z + way.x * off);
    holder.lookAt(holder.position.clone().add(way));
    holder.scale.setScalar(1);
    holder.updateMatrix();
    dashes.setMatrixAt(number, holder.matrix);
    dashes.setColorAt(number, new THREE.Color().setHSL(0.95 - 0.5 * share, 0.9, 0.55).multiplyScalar(number % 3 === 1 ? 2 : 1.3));
  }
  dashes.frustumCulled = false;
  group.add(dashes);
  const under = new THREE.Mesh(tube(points.filter((_, number) => number % 3 === 0).map((point) => point.clone().setY(point.y - 1.2)), 0.45, {sides: 8, steps: 260}), lamp(0x30e8ff, 1.6));
  group.add(under);
  const shape = new THREE.Shape(Array.from({length: 10}, (_, number) => {
    const [at, far] = [number * Math.PI / 5 + Math.PI / 2, number % 2 ? 1.5 : 3.4];
    return new THREE.Vector2(Math.cos(at) * far, Math.sin(at) * far);
  }));
  const star = new THREE.ExtrudeGeometry(shape, {depth: 0.5, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.55, bevelSegments: 4}).translate(0, 0, -0.25);
  const gold = metal(0xffc848, 0.2, {emissive: 0xa86a10, emissiveIntensity: 0.9});
  const starList = hitList.map((age, number) => {
    const share = shareAt(age);
    const spot = path.getPointAt(share);
    const way = path.getTangentAt(share);
    const side = new THREE.Vector3(-way.z, 0, way.x).normalize().multiplyScalar(number % 2 ? 9.5 : -9.5);
    const own = new THREE.Group();
    const body = new THREE.Mesh(star, gold);
    const halo = new THREE.Mesh(ring(4.8, 0.2, 80, 8), new THREE.MeshBasicMaterial());
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), lamp(0xffd880, 2, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
    own.add(body, halo, wave);
    own.position.copy(spot).add(side).y += 2.5;
    own.lookAt(spot.clone().addScaledVector(way, -12));
    group.add(own);
    return {own, body, halo, wave, age, colour: new THREE.Color([0xff50a0, 0x40f0e0, 0xffc040][number % 3])};
  });
  const cloud = paintCloud();
  const clouds = [];
  for (let number = 0; number < 170; number += 1) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: cloud, color: number % 3 ? 0x8a80c8 : 0xc890b8, transparent: true, depthWrite: false, opacity: 0.5 + random() * 0.35}));
    const spot = new THREE.Vector3((random() - 0.5) * 260, 38 + random() * 22 + (random() < 0.25 ? random() * 60 : 0), -420 - random() * 300);
    if (points.some((point) => point.distanceTo(spot) < 16)) continue;
    const size = 14 + random() * 34;
    sprite.position.copy(spot);
    sprite.scale.set(size * 1.5, size * 0.8, 1);
    group.add(sprite);
    clouds.push({sprite, x: spot.x});
  }
  group.show = (age) => {
    group.visible = age !== null;
    if (age === null) return;
    for (const {sprite, x} of clouds) sprite.position.x = x + age * 1.5;
    for (const item of starList) {
      const since = age - item.age;
      const flash = since >= 0 ? Math.exp(-since * 3.5) : 0;
      item.body.rotation.z = age * 0.6 + flash * 2.5;
      item.body.scale.setScalar(1 + flash * Math.abs(Math.sin(since * 16)) * 0.3);
      item.halo.material.color.copy(item.colour).multiplyScalar(0.7 + flash * 5);
      item.wave.visible = since >= 0 && since < 0.8;
      item.wave.scale.setScalar(5 + since * 20);
      item.wave.material.opacity = clamp(1 - since / 0.8);
    }
  };
  group.path = path;
  return group;
}

// What floats beside the car in the calm flight: fries, coins and a jacket
export function buildFloats(random) {
  const group = new THREE.Group();
  const fries = new THREE.InstancedMesh(box(0.035, 0.3, 0.035, 0.008, 1), matte(0xf2bd3c, {emissive: 0x6a4208}), 46);
  const coins = new THREE.InstancedMesh(can(0.13, 0.13, 0.026, 24), metal(0xffcc55, 0.18, {emissive: 0x3a2400}), 40);
  const items = [fries, coins].map((mesh) => {
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, list: Array.from({length: mesh.count}, () => ({way: new THREE.Vector3(random() - 0.5, random() - 0.3, random() - 0.5).normalize().multiplyScalar(1.6 + random() * 4.5), turn: random() * 6, spin: (random() - 0.5) * 3}))};
  });
  const jacket = new THREE.Group();
  const denim = matte(0x3d68a8, {roughness: 0.95, side: THREE.DoubleSide, emissive: 0x0a1228});
  const cloth = new THREE.PlaneGeometry(1.15, 1.2, 24, 28);
  const flat = cloth.attributes.position.array.slice();
  const back = new THREE.Mesh(cloth, denim);
  jacket.add(back);
  for (const half of [-1, 1]) {
    jacket.add(new THREE.Mesh(tube([[half * 0.46, 0.45, 0], [half * 0.74, 0.34, 0.06], [half * 0.92, 0.05, 0], [half * 1.02, -0.26, 0.05]], 0.15, {sides: 12, steps: 30}), denim));
    jacket.add(new THREE.Mesh(ring(0.15, 0.035, 16, 6), matte(0x22406c)));
    jacket.children.at(-1).position.set(half * 1.02, -0.26, 0.05);
    jacket.children.at(-1).rotation.x = Math.PI / 2;
    jacket.add(new THREE.Mesh(box(0.3, 0.5, 0.05, 0.02), matte(0x2c5090)));       // lapel, pocket and buttons
    jacket.children.at(-1).position.set(half * 0.17, 0.3, 0.14);
    jacket.children.at(-1).rotation.z = -half * 0.45;
    jacket.add(new THREE.Mesh(box(0.3, 0.2, 0.05, 0.02), matte(0x2c5090)));
    jacket.children.at(-1).position.set(half * 0.3, -0.22, 0.13);
  }
  for (const y of [0.02, -0.18, -0.38]) {
    jacket.add(new THREE.Mesh(ball(0.035, 10, 8), metal(0xe0b050, 0.25)));
    jacket.children.at(-1).position.set(0, y, 0.12);
  }
  jacket.add(new THREE.Mesh(tube([[-0.24, 0.5, 0], [0, 0.66, -0.06], [0.24, 0.5, 0]], 0.08), matte(0x22406c)));
  group.add(jacket);
  group.show = (t, age, car, eye) => {
    group.visible = age !== null;
    if (age === null) return;
    const out = smooth(0, 3.5, age);
    for (const {mesh, list} of items) {
      list.forEach((item, number) => {
        holder.position.copy(car).addScaledVector(item.way, 0.25 + out * 0.75 + Math.sin(t * 0.7 + item.turn) * 0.06);
        holder.position.y += 0.8 + Math.sin(t * 1.3 + item.turn * 2) * 0.18;
        holder.rotation.set(item.turn + t * item.spin, t * item.spin * 0.7, item.turn * 2 + t * item.spin * 0.5);
        holder.scale.setScalar(1);
        holder.updateMatrix();
        mesh.setMatrixAt(number, holder.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    const spots = cloth.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const [x, y] = [flat[index * 3], flat[index * 3 + 1]];
      spots.setXYZ(index, x * (1 - 0.18 * Math.cos(y * 3)), y, Math.sin(x * 9 + t * 3) * 0.05 + Math.sin(y * 7 - t * 4) * 0.07 + x * x * 0.3);
    }
    spots.needsUpdate = true;
    cloth.computeVertexNormals();
    jacket.position.copy(car).add(holder.position.set(0.6 + out * 0.8, 2.2 + Math.sin(t * 0.9) * 0.25, -0.4 - out * 1.2));
    jacket.lookAt(eye);                                           // it drifts open, its front to whoever looks
    jacket.rotateZ(0.5 + Math.sin(t * 0.8) * 0.3);
    jacket.rotateY(Math.sin(t * 0.6) * 0.45);
  };
  return group;
}
