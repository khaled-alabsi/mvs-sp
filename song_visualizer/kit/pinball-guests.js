// The guests of the effect `pinball`, one a view at most: a cat on a bumper that lifts its paws, a tyre that rolls, a flock of pigeons,
// and a delivery robot with a pizza box.
import * as THREE from "three";
import {ball, bar, box, buildBin, can, gloss, lamp, lathe, letters, matte, metal, picture, ring, tube} from "./pinball-shapes.js";

export function buildCat() {
  const fur = matte(0xf09438, {roughness: 0.95});
  const pale = matte(0xfff0d8, {roughness: 0.95});
  const dark = matte(0x3a1c08);
  const bin = buildBin();
  bin.add(ball(0.34, 24, 18), fur, {y: 0.45, z: -0.12, sy: 1.15, rx: -0.25});
  bin.add(ball(0.25, 20, 16), pale, {y: 0.45, z: 0.06, sy: 1.15, sx: 0.85});
  bin.add(ball(0.24, 24, 18), fur, {y: 0.98, z: 0.06, sx: 1.12, sy: 0.95});
  bin.add(ball(0.11, 16, 12), pale, {y: 0.92, z: 0.25, sx: 1.2, sy: 0.7});
  for (const x of [-1, 1]) {
    bin.add(new THREE.ConeGeometry(0.095, 0.2, 12), fur, {x: x * 0.16, y: 1.23, z: 0.05, rz: -x * 0.25});
    bin.add(new THREE.ConeGeometry(0.05, 0.12, 10), matte(0xf08090), {x: x * 0.155, y: 1.215, z: 0.095, rz: -x * 0.25});
    bin.add(ball(0.055, 14, 10), lamp(0xd8ff60, 1.2), {x: x * 0.1, y: 1.02, z: 0.262, sz: 0.5});
    bin.add(ball(0.022, 8, 8), dark, {x: x * 0.1, y: 1.02, z: 0.29, sy: 2.1});
    bin.add(ball(0.17, 16, 12), fur, {x: x * 0.25, y: 0.24, z: -0.14, sz: 1.3});
    bin.add(ball(0.085, 12, 10), pale, {x: x * 0.27, y: 0.09, z: 0.11, sz: 1.4, sy: 0.75});
    for (let number = -1; number <= 1; number += 1) bin.add(bar([x * 0.07, 0.93 + number * 0.02, 0.31], [x * 0.34, 0.93 + number * 0.07, 0.25], 0.004, 4), pale);
  }
  bin.add(ball(0.026, 8, 8), matte(0xd85060), {y: 0.955, z: 0.355});
  for (let number = 0; number < 3; number += 1) bin.add(ring(0.25 - number * 0.02, 0.016, 24, 6, Math.PI), dark, {y: 1.06 + number * 0.045, z: 0.03 - number * 0.04, sy: 0.7, sx: 1.05 - number * 0.14});
  // it sits on a little bumper of its own
  bin.add(lathe([[0.6, -0.5], [0.52, -0.36], [0.46, -0.12], [0.55, -0.02], [0.001, 0]], 32), gloss(0x10b4ac));
  bin.add(ring(0.55, 0.07, 40, 10), gloss(0xd01830), {y: -0.04, rx: Math.PI / 2});
  bin.add(ring(0.62, 0.025, 40, 6), lamp(0xffc860, 2), {y: -0.45, rx: Math.PI / 2});
  const inner = bin.finish(new THREE.Group());
  inner.position.y = 0.5;
  const group = new THREE.Group();
  group.add(inner);
  const tail =new THREE.Mesh(tube([[0, 0.25, -0.4], [0.25, 0.16, -0.66], [0.55, 0.35, -0.62], [0.58, 0.72, -0.5]], 0.065, {sides: 10, steps: 30}), fur);
  const pawList = [-1, 1].map((x) => {
    const paw = new THREE.Group();
    const own = buildBin();
    own.add(bar([0, 0, 0], [0, -0.45, 0.06], 0.07, 10), fur);
    own.add(ball(0.09, 12, 10), pale, {y: -0.47, z: 0.09, sz: 1.3, sy: 0.75});
    own.finish(paw);
    paw.position.set(x * 0.14, 0.55, 0.16);
    inner.add(paw);
    return paw;
  });
  inner.add(tail);
  group.show = (t, beat) => {
    pawList.forEach((paw, number) => {
      const up = (beat.number + number) % 2 === 0 ? Math.sin(Math.PI * Math.min(1, beat.share * 1.4)) : 0;
      paw.rotation.x = -up * 2.1;
      paw.position.y = 0.55 + up * 0.12;
    });
    tail.rotation.y = Math.sin(t * 4) * 0.25;
  };
  return group;
}

export function buildTyre() {
  const group = new THREE.Group();
  const roll = new THREE.Group();
  const bin = buildBin();
  bin.add(ring(0.62, 0.27, 48, 20), matte(0x17171e, {roughness: 0.75}), {ry: Math.PI / 2});
  bin.add(ring(0.55, 0.03, 48, 8), matte(0xf0e6c8), {x: 0.24, ry: Math.PI / 2});
  bin.add(ring(0.55, 0.03, 48, 8), matte(0xf0e6c8), {x: -0.24, ry: Math.PI / 2});
  bin.add(can(0.36, 0.36, 0.3, 28), metal(0xdfe6f2, 0.15), {rz: Math.PI / 2});
  for (let number = 0; number < 5; number += 1) {
    const at = number * 1.257;
    bin.add(can(0.075, 0.075, 0.33, 12), matte(0x12121a), {y: Math.cos(at) * 0.21, z: Math.sin(at) * 0.21, rz: Math.PI / 2});
  }
  for (let number = 0; number < 36; number += 1) {
    const at = number / 36 * Math.PI * 2;
    bin.add(box(0.3, 0.03, 0.07), matte(0x101016), {y: Math.cos(at) * 0.89, z: Math.sin(at) * 0.89, rx: at});
  }
  bin.finish(roll);
  roll.position.y = 0.9;
  group.add(roll);
  group.show = (way, beat) => {
    roll.rotation.x = way / 0.9;
    roll.position.y = 0.9 + Math.abs(Math.sin(beat.share * Math.PI)) * 0.55;
    group.rotation.z = Math.sin(way * 0.5) * 0.12;
  };
  return group;
}

export function buildPigeons(random) {
  const count = 34;
  const paint = matte(0x6a7298, {roughness: 0.5, metalness: 0.25, emissive: 0x0a0c18, side: THREE.DoubleSide});
  const bin = buildBin();
  bin.add(ball(0.17, 14, 10), paint, {sz: 1.75});
  bin.add(ball(0.1, 12, 10), paint, {y: 0.14, z: 0.27});
  bin.add(new THREE.ConeGeometry(0.035, 0.11, 8), paint, {y: 0.13, z: 0.4, rx: Math.PI / 2});
  bin.add(new THREE.ConeGeometry(0.13, 0.36, 10), paint, {z: -0.38, rx: -Math.PI / 2, sy: 1, sz: 0.25});
  const bodyShape = bin.finish(new THREE.Group()).children[0].geometry;
  const wing = new THREE.ShapeGeometry(new THREE.Shape([[0, 0.14], [0.34, 0.16], [0.7, -0.04], [0.56, -0.1], [0.3, -0.17], [0, -0.16]].map(([x, y]) => new THREE.Vector2(x, y))), 3).rotateX(Math.PI / 2);
  const body = new THREE.InstancedMesh(bodyShape, paint, count);
  const wings = new THREE.InstancedMesh(wing, paint, count * 2);
  body.frustumCulled = wings.frustumCulled = false;
  const list = Array.from({length: count}, () => ({x: (random() - 0.5) * 7, z: (random() - 0.5) * 7, rise: 2 + random() * 4, drift: (random() - 0.5) * 5, phase: random() * 6, late: random() * 0.35}));
  const group = new THREE.Group();
  group.add(body, wings);
  const holder = new THREE.Object3D();
  const own = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  // They sit and peck, and take off `age` seconds after they were startled
  group.show = (t, age) => {
    list.forEach((item, number) => {
      const fly = Math.max(0, age - item.late);
      const x = item.x + item.drift * fly;
      const y = 0.2 + item.rise * fly * (1 + fly * 0.25);
      const z = item.z - fly * 3.5;
      holder.position.set(x, y, z);
      holder.rotation.set(fly > 0 ? -0.3 : Math.max(0, Math.sin(t * 7 + item.phase)) * 0.4, fly > 0 ? Math.atan2(item.drift, -3.5) : item.phase, 0);
      holder.scale.setScalar(0.75);
      holder.updateMatrix();
      body.setMatrixAt(number, holder.matrix);
      const flap = fly > 0 ? Math.sin(t * 22 + item.phase) * 1.0 : -1.35;
      for (const [index, half] of [-1, 1].entries()) {
        own.position.set(half * 0.1, 0.05, 0);
        own.rotation.set(0, 0, half * flap);
        own.scale.set(half * (fly > 0 ? 1 : 0.5), 1, 1);
        own.updateMatrix();
        wings.setMatrixAt(number * 2 + index, matrix.multiplyMatrices(holder.matrix, own.matrix));
      }
    });
    body.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  };
  return group;
}

export function buildRobot() {
  const shell = gloss(0xf4f0e6);
  const trim = gloss(0x10b4ac);
  const dark = matte(0x14141e);
  const bin = buildBin();
  bin.add(box(0.95, 0.72, 1.25, 0.28, 5), shell, {y: 0.7});
  bin.add(box(0.98, 0.14, 1.28, 0.06), trim, {y: 0.55});
  bin.add(box(0.68, 0.34, 0.06, 0.03), dark, {y: 0.82, z: 0.62});
  for (const x of [-0.16, 0.16]) bin.add(ball(0.07, 12, 10), lamp(0x60f8ff, 2.2), {x, y: 0.84, z: 0.65, sz: 0.3});
  for (const x of [-0.47, 0.47]) for (const z of [-0.45, 0, 0.45]) {
    bin.add(can(0.19, 0.19, 0.14, 18), dark, {x, y: 0.19, z, rz: Math.PI / 2});
    bin.add(can(0.07, 0.07, 0.16, 10), trim, {x, y: 0.19, z, rz: Math.PI / 2});
  }
  bin.add(bar([-0.32, 1.0, -0.5], [-0.32, 2.0, -0.55], 0.015, 6), dark);
  bin.add(ball(0.06, 8, 8), lamp(0xff5080, 2.5), {x: -0.32, y: 2.02, z: -0.55});
  bin.add(box(0.92, 0.17, 0.92, 0.02), matte(0xe8c890), {y: 1.16});
  const group = bin.finish(new THREE.Group());
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({roughness: 0.6, emissive: 0x302010, map: picture(256, 256, (pen) => {
    pen.fillStyle = "#f0d8a0"; pen.fillRect(0, 0, 256, 256);
    pen.strokeStyle = "#c22038"; pen.lineWidth = 14; pen.beginPath(); pen.arc(128, 128, 92, 0, 7); pen.stroke();
    letters(pen, "PIZZA", 128, 132, 60, 170, {colour: "#c22038"});
  })}));
  lid.position.y = 1.252;
  group.add(lid);
  group.scale.setScalar(1.35);
  return group;
}
