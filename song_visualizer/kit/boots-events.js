// The third big event: the storm of signs, the stair of signs the boots climb and the confetti it all ends in. The march is in
// boots-army.js and the giant's city in boots-city.js.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {smooth} from "./song.js";
import {TRAIL, turned} from "./boots-world.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const paint = (geometry, hex) => {
  const colour = new THREE.Color(hex), count = geometry.attributes.position.count;
  const list = new Float32Array(count * 3);
  for (let n = 0; n < count; n += 1) list.set([colour.r, colour.g, colour.b], n * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(list, 3));
  return geometry;
};
const joined = (list) => mergeGeometries(list.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry)), false);

export function buildStorm(materials, signOf, footfalls, random) {
  const group = new THREE.Group();
  // the stair: a sign lies flat under every footfall that is in the air, flying in just before the sole
  const steps = footfalls.filter((one) => one.y > 0.5).map((one, n) => {
    const plate = signOf();
    plate.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(plate);
    plate.scale.setScalar(1.9);
    group.add(holder);
    return {holder, plate, ...one, side: n % 2 ? 1 : -1};
  });
  // the storm itself: signs, barrier arms and posts that rush at the boots from ahead and whirl round them
  const post = joined([turned([[0, 0], [1.1, 0], [1.1, 0.15], [0.3, 0.6], [0.22, 4.4], [0.45, 5.1], [0, 5.5]], 12)]);
  const arm = joined([0, 1, 2, 3, 4, 5].map((n) => paint(new THREE.BoxGeometry(1.0, 1.1, 0.35).translate(n - 2.5, 0, 0), n % 2 ? 0xe8e4da : 0xc0141c)));
  const discs = joined([paint(new THREE.CylinderGeometry(1.7, 1.7, 0.2, 24).rotateX(Math.PI / 2), 0xb01018), paint(new THREE.CylinderGeometry(1.3, 1.3, 0.26, 24).rotateX(Math.PI / 2), 0xece8dc), paint(new THREE.BoxGeometry(1.7, 0.45, 0.32), 0x1a181c)]);
  const hoop = joined([paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-3, 0, 0), V(-1.4, -1.3, 0.4), V(0, -1.6, -0.3), V(1.4, -1.1, 0.3), V(3, 0, 0)]), 30, 0.3, 8), 0x8a0c1c)]);
  const painted = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.4, clearcoat: 0.6});
  const flock = [[discs, painted, 110], [arm, painted, 70], [post, materials.brass, 60], [hoop, painted, 60]].map(([geometry, material, many]) => {
    const mesh = new THREE.InstancedMesh(geometry, material, many);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    return {mesh, list: Array.from({length: many}, () => ({radius: 13 + random() ** 0.7 * 34, turn: random() * 6.283, high: random() ** 1.3 * 34, speed: (0.5 + random()) * (random() < 0.8 ? 1 : -1), ahead: random(), spin: [random() * 6, random() * 6, random() * 6], size: 0.7 + random() * 0.9}))};
  });
  // the burst: confetti, paper and paint, that falls and stays
  const bits = 4200;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.8, 1, 2), new THREE.MeshStandardMaterial({roughness: 0.55, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.12}), bits);
  confetti.frustumCulled = false;
  const bitList = Array.from({length: bits}, (_, n) => {
    const turn = random() * 6.283, speed = 6 + random() ** 0.6 * 42;
    confetti.setColorAt(n, new THREE.Color([...TRAIL, 0xf2eee2, 0xffd21c][n % 6]));
    return {x: Math.cos(turn) * speed, z: Math.sin(turn) * speed, up: 8 + random() * 34, fall: 5 + random() * 5, size: 0.5 + random(), spin: random() * 6.283, turn};
  });
  group.add(confetti);
  const one = new THREE.Object3D();
  // `from`, `bang`, `to` are seconds: the storm rises from `from`, bursts at `bang`
  const update = (t, {from, bang, eye, centre}) => {
    for (const step of steps) {
      const early = step.at - t;
      step.holder.visible = t > from && t < bang && early < 1.6;
      const away = smooth(0.05, 1.5, early), after = Math.max(0, t - step.at - 0.5);
      step.holder.position.set(step.x + step.side * away * 40, step.y - 0.25 + away * 9 - after * after * 3, step.z + away * 24);
      step.plate.rotation.z = away * 7 * step.side;
    }
    const strength = smooth(from, from + 3, t) * (t < bang ? 1 : 0);
    for (const {mesh, list} of flock) {
      mesh.visible = strength > 0;
      if (!strength) continue;
      list.forEach((bit, n) => {
        const turn = bit.turn + (t - from) * bit.speed * 0.9;
        const close = 1 - 0.35 * smooth(bang - 3, bang, t);
        one.position.set(centre.x + Math.cos(turn) * bit.radius * close, bit.high + Math.sin(t * 1.3 + bit.turn * 3) * 2, centre.z + Math.sin(turn) * bit.radius * close + (1 - strength) * 160 * (0.4 + bit.ahead));
        one.rotation.set(bit.spin[0] + t * bit.speed * 2.1, bit.spin[1] + t * 1.7, bit.spin[2] + t * bit.speed);
        // small near the eye, and gone right before it: nothing may cover the boots
        const sight = Math.hypot(eye.x - centre.x, eye.z - centre.z), off = Math.hypot(one.position.x - centre.x, one.position.z - centre.z);
        const before = ((one.position.x - centre.x) * (eye.x - centre.x) + (one.position.z - centre.z) * (eye.z - centre.z)) / (off * sight + 1e-4);
        one.scale.setScalar(bit.size * strength * (before > 0.8 ? smooth(24, 38, Math.hypot(one.position.x - eye.x, one.position.z - eye.z)) : 1));
        one.updateMatrix();
        mesh.setMatrixAt(n, one.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    const age = t - bang;
    confetti.visible = age > 0 && age < 30;
    if (!confetti.visible) return;
    bitList.forEach((bit, n) => {
      const spread = (1 - Math.exp(-age * 1.6)) / 1.6;
      const y = 1 + bit.up * spread - bit.fall * Math.max(0, age - 0.5);
      one.position.set(centre.bangX + bit.x * spread * 1.3 + Math.sin(age * 2 + n) * 0.4 * Math.min(1, age), Math.max(0.05 + (n % 9) * 0.004, y), centre.bangZ + bit.z * spread * 1.3);
      if (y > 0.05) one.rotation.set(bit.spin + age * 5, bit.turn + age * 3, age * 2);
      else one.rotation.set(-Math.PI / 2, 0, bit.spin);
      one.scale.setScalar(bit.size);
      one.updateMatrix();
      confetti.setMatrixAt(n, one.matrix);
    });
    confetti.instanceMatrix.needsUpdate = true;
  };
  return {group, update};
}
