// The fight with the machine and the beetle's own heavy work: the great claw, the stamp with its dust and dent, the thread
// that catches a leg, the things that break for good, and the coin it pushes, the heap it digs and the wheel it climbs.
// Every piece is placed from the seconds since its own moment, so any moment can be drawn alone.
import * as THREE from "three";
import {buildPuffs, buildWheel, coinMaterials, coinShape, hash, meshOf, turned} from "./beetle-machine.js";
import {gearShape} from "./beetle-halls.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const one = new THREE.Object3D();
const put = (mesh, n, x, y, z, scale = 1, turnX = 0, turnY = 0, turnZ = 0) => {
  one.position.set(x, y, z);
  one.rotation.set(turnX, turnY, turnZ);
  one.scale.setScalar(scale);
  one.updateMatrix();
  mesh.setMatrixAt(n, one.matrix);
};
const instances = (geometry, material, count, group, shadow = true) => {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
};
const chain = (metals, count, from = 0) => Array.from({length: count}, (_, n) => meshOf(new THREE.TorusGeometry(0.8, 0.22, 8, 16), metals.steel, [0, from + n * 1.25, 0], [0, n % 2 ? Math.PI / 2 : 0, 0]));

// ---------- the great claw: three jointed fingers wide enough to take the beetle whole ----------
export const buildClaw = (metals) => {
  const group = new THREE.Group();
  const fingers = [0, 1, 2, 3].map((n) => {
    const arm = new THREE.Group(), turn = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([V(1.2, 0, 0), V(5.6, -1.2, 0), V(7.6, -4.6, 0), V(7.2, -8, 0), V(5.4, -10.2, 0)]);
    turn.add(meshOf(new THREE.TubeGeometry(curve, 40, 0.62, 12), metals.steel), meshOf(new THREE.ConeGeometry(0.62, 2.2, 12).rotateZ(2.25), metals.gold, [4.6, -10.85, 0]),
      meshOf(new THREE.SphereGeometry(1.05, 20, 14), metals.gold, [7.55, -4.6, 0]), meshOf(new THREE.TorusGeometry(0.75, 0.22, 8, 20).rotateX(Math.PI / 2), metals.copper, [7.2, -8, 0]),
      meshOf(new THREE.SphereGeometry(0.95, 20, 14), metals.brass, [1.2, 0, 0]));
    arm.rotation.y = n * Math.PI / 2 + Math.PI / 4;
    arm.add(turn);
    group.add(arm);
    return turn;
  });
  group.add(meshOf(turned([[0, -1.2], [2.6, -0.9], [3, 0.8], [1.4, 2.4], [0.6, 3], [0, 3]], 32), metals.brass), meshOf(new THREE.TorusGeometry(2.8, 0.3, 10, 40).rotateX(Math.PI / 2), metals.gold), ...chain(metals, 34, 3.6));
  // `grip` 0 open, 1 shut
  return {group, set: (grip) => { for (const finger of fingers) finger.rotation.z = mix(0.34, -0.5, grip); }};
};

// ---------- the stamp, with the dust it raises and the dent it leaves ----------
const dentPicture = () => {
  const picture = Object.assign(document.createElement("canvas"), {width: 512, height: 512}), pen = picture.getContext("2d");
  const fade = pen.createRadialGradient(256, 256, 20, 256, 256, 215);
  fade.addColorStop(0, "rgba(16,8,0,0.85)"); fade.addColorStop(0.8, "rgba(28,14,0,0.6)"); fade.addColorStop(0.9, "rgba(255,224,150,0.85)"); fade.addColorStop(1, "rgba(0,0,0,0)");
  pen.fillStyle = fade; pen.beginPath(); pen.arc(256, 256, 215, 0, 7); pen.fill();
  pen.strokeStyle = "rgba(10,5,0,0.9)";
  for (let n = 0; n < 17; n += 1) {
    let a = n / 17 * 6.283 + hash(n), r = 190;
    pen.lineWidth = 7; pen.beginPath(); pen.moveTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
    for (let k = 0; k < 4; k += 1) { r += 16; a += (hash(n * 5 + k) - 0.5) * 0.22; pen.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); }
    pen.stroke();
  }
  const map = new THREE.CanvasTexture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
};
export const buildStamp = (metals) => {
  const head = new THREE.Group();
  head.add(meshOf(turned([[0, 0], [5.4, 0], [5.8, 0.9], [5.8, 2.6], [4.2, 3.6], [2.4, 4.6], [1.6, 8], [1.6, 40], [0, 40]], 48), metals.steel), meshOf(new THREE.TorusGeometry(5.7, 0.4, 10, 64).rotateX(Math.PI / 2), metals.gold, [0, 0.7, 0]),
    meshOf(new THREE.TorusGeometry(5.7, 0.3, 10, 64).rotateX(Math.PI / 2), metals.copper, [0, 2.4, 0]), ...[9, 15, 21].map((y) => meshOf(new THREE.TorusGeometry(1.7, 0.45, 10, 32).rotateX(Math.PI / 2), metals.brass, [0, y, 0])));
  const dentMaterial = new THREE.MeshBasicMaterial({map: dentPicture(), transparent: true, depthWrite: false});
  const dent = () => { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), dentMaterial); mesh.renderOrder = 1; return mesh; };
  return {head, dent};
};
export const buildDust = () => {
  const group = buildPuffs(0xc8a878, Array.from({length: 46}, () => [0, 0, 0, 1]), {opacity: 0.6});
  // `age`: seconds since the blow
  const set = (age, x, z, ring = 5.5) => {
    group.visible = age > 0 && age < 1.7;
    group.position.set(x, 0, z);
    group.userData.material.opacity = 0.65 * (1 - smooth(0.3, 1.7, age));
    group.children.forEach((sprite, n) => {
      const a = n / 46 * 6.283 + hash(n), far = ring + (1 - Math.exp(-age * 3)) * (3 + hash(n + 1) * 7);
      sprite.position.set(Math.cos(a) * far, 0.5 + age * hash(n + 2) * 3.4, Math.sin(a) * far);
      sprite.scale.setScalar(1.2 + age * (2 + hash(n + 3) * 2.4));
    });
  };
  return {group, set};
};

// ---------- the thread that catches a leg ----------
export const buildSnare = (metals) => {
  const group = new THREE.Group();
  const cord = new THREE.MeshStandardMaterial({color: 0xf6e8c8, roughness: 0.6, emissive: 0x8a7a50});
  const piece = () => { const mesh = meshOf(new THREE.CylinderGeometry(0.19, 0.19, 1, 8).translate(0, 0.5, 0), cord); group.add(mesh); return mesh; };
  const upper = piece(), lower = piece();
  const loops = [0, 1, 2].map(() => { const loop = meshOf(new THREE.TorusGeometry(0.34, 0.09, 8, 20), cord); group.add(loop); return loop; });
  // the spool it comes from, high at the side
  const spool = new THREE.Group(), drum = new THREE.Group();
  drum.add(meshOf(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 24).rotateX(Math.PI / 2), cord), ...[-1.4, 1.4].map((z) => meshOf(new THREE.CylinderGeometry(2.8, 2.8, 0.4, 32).rotateX(Math.PI / 2), metals.gold, [0, 0, z])),
    ...[0, 1, 2].map((n) => meshOf(new THREE.BoxGeometry(0.4, 5, 0.3), metals.brass, [0, 0, 1.7], [0, 0, n * 1.047])));
  spool.add(drum, ...chain(metals, 24, 2.6));
  group.add(spool);
  const span = (mesh, from, to) => {
    const way = to.clone().sub(from), long = way.length();
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(UP, way.normalize());
    mesh.scale.set(1, Math.max(long, 0.01), 1);
  };
  // `foot`: the caught foot; `top`: the spool; `age`: seconds since the bite; `bite`: where the jaws close
  const set = (t, foot, top, age, bite) => {
    spool.position.copy(top);
    drum.rotation.z = t * 2;
    if (age < 0) {
      span(upper, top, bite);
      span(lower, bite, foot);
    } else {
      const fly = 1 - Math.exp(-age * 4);
      span(upper, top, bite.clone().lerp(top, fly * 0.55).add(V(Math.sin(age * 13) * 2.4 * Math.exp(-age), 0, Math.cos(age * 11) * Math.exp(-age))));
      span(lower, foot, bite.clone().add(V(fly * 1.6, -fly * 4.4 + Math.sin(age * 15) * Math.exp(-age * 2), fly)));
    }
    loops.forEach((loop, n) => { loop.position.copy(foot).add(V(0, 0.3 + n * 0.25, 0)); loop.rotation.set(Math.PI / 2 + n * 0.3, n, 0); });
  };
  return {group, set};
};

// ---------- what breaks for good ----------
export const buildBrokenWheel = (metals) => {
  const group = new THREE.Group(), wheel = buildWheel(10, metals.copper);
  wheel.group.position.y = 11;
  const axle = meshOf(turned([[0, 0], [2.6, 0], [2.4, 1], [1, 2], [1, 11], [0, 11]], 20), metals.brass, [0, 0, -2.4]);
  const fallen = instances(new THREE.BoxGeometry(1.9, 1.9, 1.4), metals.copper, 16, group);
  const dust = buildDust();
  group.add(wheel.group, axle, dust.group);
  // `age` below 0: whole and turning
  const set = (t, age) => {
    wheel.set(age < 0 ? t * 1.5 : 1.5 * -age * 0.1, age > 0 ? 1 : 0, Math.max(0.01, age));
    const tip = smooth(0, 0.7, age);
    wheel.group.position.set(tip * 1.6, 11 - tip * 2.2, tip * 1.2);
    wheel.group.rotation.set(tip * 0.16, 0, -tip * 0.34 + Math.sin(age * 19) * 0.09 * Math.exp(-Math.max(0, age) * 2.4) * (age > 0 ? 1 : 0));
    fallen.visible = age > 0.2;
    for (let n = 0; n < 16; n += 1) {
      const a = clamp((age - hash(n) * 0.3) / 0.9), x = (hash(n + 1) - 0.5) * 22, z = 2 + hash(n + 2) * 8;
      put(fallen, n, x * a, mix(14 + hash(n + 3) * 6, 0.75, a * a), z * a, a > 0 ? 1 : 0, (1 - a) * 7 * hash(n + 4), hash(n + 5) * 3, (1 - a) * 5);
    }
    fallen.instanceMatrix.needsUpdate = true;
    dust.set(age - 0.75, 0, 4, 2);
  };
  return {group, set};
};
export const buildHangingRail = (metals) => {
  const group = new THREE.Group(), beam = new THREE.Group();
  // hinged at its left end; the right end's chain tears
  beam.position.set(-14, 15, 0);
  beam.add(...[-1.1, 1.1].map((z) => meshOf(new THREE.CylinderGeometry(0.42, 0.42, 28, 12).rotateZ(Math.PI / 2), metals.steel, [14, 0, z])),
    ...Array.from({length: 8}, (_, n) => meshOf(new THREE.BoxGeometry(0.7, 0.4, 3), metals.brass, [2 + n * 3.5, -0.3, 0])));
  const held = [-14, 14].map((x) => { const links = new THREE.Group(); links.position.set(x, 15.4, 0); links.add(...chain(metals, 28)); group.add(links); return links; });
  const coins = instances(coinShape(1.7, 0.45).rotateX(Math.PI / 2), coinMaterials(metals), 26, group);
  group.add(beam);
  const set = (t, age) => {
    const drop = age > 0 ? smooth(0, 0.55, age) * 0.47 + Math.sin(age * 9) * 0.07 * Math.exp(-age * 1.8) : 0;
    beam.rotation.z = -drop;
    held[1].position.y = 15.4 + (age > 0 ? smooth(0, 0.2, age) * 7 : 0);
    held[1].rotation.z = age > 0 ? Math.sin(age * 6) * 0.3 * Math.exp(-age) : 0;
    for (let n = 0; n < 26; n += 1) {
      const along = 1.5 + n;
      const leaves = age - 0.15 - (25 - n) * 0.05;
      if (age <= 0 || leaves <= 0) put(coins, n, -14 + Math.cos(drop) * along, 15 - Math.sin(drop) * along + 2.1, 0, 1, 0, 0, -t * 2 - n);
      else {
        const x = -14 + Math.cos(drop) * (along + leaves * 9), fall = 15 - Math.sin(drop) * along + 2.1 - leaves * leaves * 24;
        const down = fall <= 0.4;
        put(coins, n, down ? x * 0.7 + (hash(n) - 0.3) * 12 : x, down ? 0.3 + hash(n + 1) * 0.5 : fall, down ? (hash(n + 2) - 0.5) * 10 : (hash(n + 2) - 0.5) * leaves * 6, 1, down ? Math.PI / 2 : leaves * 8, n, 0);
      }
    }
    coins.instanceMatrix.needsUpdate = true;
  };
  return {group, set};
};
export const buildHopper = (metals) => {
  const group = new THREE.Group(), bin = new THREE.Group();
  bin.position.y = 14;
  bin.add(meshOf(new THREE.CylinderGeometry(5, 1.8, 8, 32, 1, true), metals.copper), meshOf(new THREE.TorusGeometry(5, 0.45, 10, 48).rotateX(Math.PI / 2), metals.gold, [0, 4, 0]),
    meshOf(new THREE.TorusGeometry(1.8, 0.35, 10, 32).rotateX(Math.PI / 2), metals.gold, [0, -4, 0]), ...chain(metals, 24, 5));
  const coins = instances(coinShape(0.95, 0.28, 18), coinMaterials(metals), 800, group);
  group.add(bin);
  const set = (t, age) => {
    bin.rotation.z = age > 0 ? -smooth(0, 0.5, age) * 0.75 + Math.sin(age * 8) * 0.12 * Math.exp(-age) : 0;
    const mouth = V(Math.sin(-bin.rotation.z) * -4, 14 - Math.cos(bin.rotation.z) * 4, 0);
    for (let n = 0; n < 800; n += 1) {
      const out = age - n * 0.0045;
      if (out <= 0) { put(coins, n, 0, -9, 0, 0); continue; }
      // its place in the heap under the mouth
      const rank = n / 800, far = Math.sqrt(hash(n)) * 8 * (0.35 + rank * 0.65), a = hash(n + 1) * 6.283;
      const rest = V(mouth.x - 3 + Math.cos(a) * far, 0.2 + Math.max(0, (1 - far / 8.5) * 4.6 * rank) + hash(n + 2) * 0.2, mouth.z + Math.sin(a) * far);
      const fall = clamp(out / 0.75);
      put(coins, n, mix(mouth.x, rest.x, fall), mix(mouth.y, rest.y, fall * fall), mix(mouth.z, rest.z, fall), 1, (1 - fall) * out * 14, a, (1 - fall) * 3);
    }
    coins.instanceMatrix.needsUpdate = true;
  };
  return {group, set};
};
// what lies about in the wrecked press hall
export const buildWreckage = (metals) => {
  const group = new THREE.Group();
  const teeth = instances(new THREE.BoxGeometry(2, 1.6, 1.6), metals.copper, 90, group);
  // real coins, with their face and rim, since the camera comes close to them
  const coins = instances(coinShape(1.1, 0.3, 24), coinMaterials(metals), 500, group);
  for (let n = 0; n < 90; n += 1) put(teeth, n, (hash(n) < 0.5 ? -1 : 1) * (8 + hash(n + 1) * 34), 0.7, hash(n + 2) * 190 - 40, 0.6 + hash(n + 3), hash(n + 4), hash(n + 5) * 6, hash(n + 6) * 0.5);
  for (let n = 0; n < 500; n += 1) put(coins, n, (hash(n + 7) < 0.5 ? -1 : 1) * (6 + hash(n + 8) ** 2 * 36), 0.2 + hash(n + 9) * 0.3, hash(n + 10) * 190 - 40, 1, (hash(n + 11) - 0.5) * 0.8, 0, (hash(n + 12) - 0.5) * 0.8);
  const fallen = [[-24, 6, 0.5], [27, 44, -0.8], [-30, 90, 1.1], [23, 128, 0.3]].map(([x, z, turn], n) => {
    const gear = meshOf(gearShape(7 + n % 2 * 2), n % 2 ? metals.brass : metals.copper, [x, 3.5, z - 10], [-1.15 + n * 0.1, turn, turn]);
    group.add(gear);
    return gear;
  });
  return {group, fallen};
};

// ---------- its own heavy work ----------
// a coin taller than itself, with our own star
export const buildBigCoin = (metals) => {
  const group = new THREE.Group(), coin = meshOf(coinShape(4.6, 1.3, 64).rotateZ(Math.PI / 2), coinMaterials(metals));
  group.add(coin, ...[-0.66, 0.66].map((x) => meshOf(new THREE.TorusGeometry(4.55, 0.24, 10, 80).rotateY(Math.PI / 2), metals.gold, [x, 0, 0])));
  return {group, roll: (angle) => { group.rotation.x = angle; }, radius: 4.6};
};
// a heap of coins to dig out of; `dug` 0 to 1 is how far it is through
export const HEAP = {radius: 8.5, high: 4.2};
export const heapHeight = (dx, dz) => HEAP.high * Math.max(0, 1 - (dx * dx + dz * dz) / HEAP.radius ** 2);
export const buildHeap = (metals) => {
  const group = new THREE.Group();
  const coins = instances(coinShape(0.9, 0.26, 16), coinMaterials(metals), 1100, group);
  const flung = instances(coinShape(0.9, 0.26, 16), coinMaterials(metals, true), 70, group);
  for (let n = 0; n < 1100; n += 1) {
    const far = Math.sqrt(hash(n)) * HEAP.radius, a = hash(n + 1) * 6.283;
    const x = Math.cos(a) * far, z = Math.sin(a) * far;
    put(coins, n, x, 0.15 + heapHeight(x, z) * (0.35 + hash(n + 2) * 0.65), z, 1, (hash(n + 3) - 0.5) * 1.3, a, (hash(n + 4) - 0.5) * 1.3);
  }
  // coins thrown back past it while its front legs dig; `digging` 0 to 1, `z`: where they start, from the heap's middle
  const set = (t, digging, z) => {
    flung.visible = digging > 0.05;
    for (let n = 0; n < 70; n += 1) {
      const life = (hash(n + 20) + t * 1.5) % 1, side = n % 2 ? 1 : -1;
      put(flung, n, side * (2.5 + life * (3 + hash(n + 21) * 8)), 1 + Math.sin(life * Math.PI) * (4 + hash(n + 22) * 6) - life, z - life * (6 + hash(n + 23) * 9), digging, life * 9, n, life * 7);
    }
    flung.instanceMatrix.needsUpdate = true;
  };
  return {group, set};
};
// a great wheel lying flat, its teeth round it: it climbs on, rides over and steps down
export const CLIMB = {radius: 10, high: 3.6};
export const buildClimbWheel = (metals) => {
  const group = new THREE.Group(), spin = new THREE.Group();
  spin.add(meshOf(gearShape(CLIMB.radius, CLIMB.high).rotateX(-Math.PI / 2), metals.copper, [0, CLIMB.high / 2, 0]), meshOf(new THREE.CylinderGeometry(CLIMB.radius * 0.95, CLIMB.radius * 0.95, 0.5, 64), metals.brass, [0, CLIMB.high - 0.3, 0]),
    ...[3, 5.5, 8].map((r) => meshOf(new THREE.TorusGeometry(r, 0.14, 8, 64).rotateX(Math.PI / 2), metals.gold, [0, CLIMB.high, 0])));
  group.add(spin);
  return {group, turn: (angle) => { spin.rotation.y = angle; }};
};

// ---------- coins that fly past the lens, in the flood ----------
export const buildFlyers = (metals) => {
  const group = new THREE.Group(), coins = instances(coinShape(1, 0.3, 24), coinMaterials(metals), 170, group, false);
  const set = (t, around, eye) => {
    for (let n = 0; n < 170; n += 1) {
      const life = (hash(n) + t * (0.55 + hash(n + 1) * 0.5)) % 1;
      const x = around.x + (hash(n + 2) - 0.5) * 34, y = around.y - 5 + hash(n + 3) * 16 + Math.sin(life * Math.PI) * 4, z = around.z - 24 + life * 56;
      // none before the lens, and none between the eye and the rider
      const ax = around.x - eye.x, ay = around.y - eye.y, az = around.z - eye.z;
      const share = clamp(((x - eye.x) * ax + (y - eye.y) * ay + (z - eye.z) * az) / (ax * ax + ay * ay + az * az + 1e-6), 0, 1);
      const near = Math.hypot(x - eye.x, y - eye.y, z - eye.z) < 16 || Math.hypot(x - eye.x - ax * share, y - eye.y - ay * share, z - eye.z - az * share) < 2 + 4.5 * share;
      put(coins, n, x, y, z, near ? 0 : 0.9 + hash(n + 4) * 0.5, t * (5 + hash(n + 5) * 8) + n, n, t * 3);
    }
    coins.instanceMatrix.needsUpdate = true;
  };
  return {group, set};
};
