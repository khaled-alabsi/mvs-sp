// The floor of the kings, that breaks: slabs that tilt and fall when a sword comes down, columns that topple, and the broken edge with its stairs,
// walls, hanging chains and flags, which show how high it is.
import * as THREE from "three";
import {buildStone, NOISE} from "./swarm-kings.js";
import {roughBox, wear} from "./swarm-rough.js";
import {clamp, smooth} from "./song.js";

const RINGS = [[0, 6, 5], [6, 12, 10], [12, 18, 14], [18, 24, 18], [24, 30, 22], [30, 36, 26], [36, 42, 30]];
const THICK = 2.4;

// `breakList`: {t, x, z, reach} of every blow that breaks the floor; `holdList`: {x, z, reach} of what stands on it and keeps its ground
export function buildSummit({high, materials, random, breakList, holdList, toppleList}) {
  const group = new THREE.Group();
  const floor = buildStone(0x6c6672, {vein: 0.3, grain: 1.3, rough: 0.78, grime: 0.7, blocks: 0.45});
  const gold = materials.gold;
  const slabList = [];
  for (const [inner, outer, count] of RINGS) {
    for (let number = 0; number < count; number += 1) {
      const [from, to] = [(number / count) * Math.PI * 2, ((number + 1) / count) * Math.PI * 2];
      const middle = (from + to) / 2;
      const far = (inner + outer) / 2;
      const [x, z] = [Math.sin(middle) * far, Math.cos(middle) * far];
      const shape = new THREE.Shape();
      const at = (angle, radius) => new THREE.Vector2(Math.sin(angle) * radius - x, -(Math.cos(angle) * radius - z));
      const list = [];
      for (let step = 0; step <= 4; step += 1) list.push(at(from + ((to - from) * step) / 4, Math.max(outer - 0.07, 0.05)));
      for (let step = 4; step >= 0; step -= 1) list.push(at(from + ((to - from) * step) / 4, inner + 0.07));
      shape.setFromPoints(list);
      const geometry = new THREE.ExtrudeGeometry(shape, {depth: THICK - 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.15, bevelSegments: 1}).rotateX(-Math.PI / 2).translate(0, -THICK + 0.15, 0);
      const mesh = new THREE.Mesh(geometry, floor);
      mesh.receiveShadow = true;
      mesh.position.set(x, high, z);
      if (outer === 36 || outer === 18) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(outer - 0.6, 0.16, 6, 8, (to - from) * 0.96).rotateX(Math.PI / 2).rotateY(from - Math.PI / 2).translate(-x, 0.03, -z), gold);
        ring.rotation.y = 0;
        mesh.add(ring);
      }
      group.add(mesh);
      const held = holdList.some((hold) => Math.hypot(hold.x - x, hold.z - z) < hold.reach);
      const hit = held ? null : breakList.filter((item) => Math.hypot(item.x - x, item.z - z) < item.reach + (random() - 0.5) * 4).sort((one, two) => one.t - two.t)[0];
      slabList.push({mesh, x, z, hit: hit ? hit.t + Math.hypot(hit.x - x, hit.z - z) * 0.035 + random() * 0.12 : Infinity, lean: new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.3, random() - 0.5), seed: random()});
    }
  }

  // The colonnade round the back: each column falls outward when its time comes
  const columnList = [];
  for (let number = 5; number <= 19; number += 1) {
    const angle = (number / 24) * Math.PI * 2;
    const tall = 9 + random() * 24;
    const column = new THREE.Group();
    const shaft = new THREE.CylinderGeometry(1.1, 1.35, tall, 24, Math.ceil(tall / 1.6)).translate(0, tall / 2, 0);
    wear(shaft, 0.14, 0.9);
    const pieceList = [shaft, roughBox(3.2, 0.9, 3.2, 0, 0.45, 0), roughBox(2.6, 1.1, 2.6, 0, tall + 0.3, 0, 0.3)];
    for (const piece of pieceList) {
      const mesh = new THREE.Mesh(piece, materials.marble);
      mesh.castShadow = true;
      column.add(mesh);
    }
    column.add(new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.3, 8, 24).rotateX(Math.PI / 2).translate(0, 1.2, 0), gold));
    column.position.set(Math.sin(angle) * 39.5, high, Math.cos(angle) * 39.5);
    column.rotation.order = "YXZ";
    group.add(column);
    columnList.push({column, angle, fall: toppleList[number - 5] ?? Infinity});
  }

  // The edge: broken parapet, stairs that go down into nothing, chains and flags
  const flagUniforms = {now: {value: 0}};
  const flagMaterial = new THREE.ShaderMaterial({
    uniforms: flagUniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float now; varying vec2 vUv; varying float vFold;
      void main() {
        vUv = uv; vec3 at = position;
        float loose = uv.x;
        float phase = uv.x * 9.0 - now * 6.0 + modelMatrix[3].x;
        at.z += sin(phase) * 1.1 * loose; at.y += cos(phase * 0.7) * 0.4 * loose - loose * loose * 1.2;
        vFold = cos(phase) * loose;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${NOISE} varying vec2 vUv; varying float vFold;
      void main() {
        if (vUv.x > 0.72 + rock(vec3(vUv.y * 7.0, 1.0, 2.0)) * 0.3) discard;
        vec3 cloth = vec3(0.36, 0.02, 0.025) * (0.55 + vFold * 0.6 + 0.3 * rock(vec3(vUv * 30.0, 0.0)));
        gl_FragColor = vec4(cloth, 1.0);
      }`,
  });
  const stair = materials.stair;
  const edge = (angle, radius, y) => new THREE.Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
  const put = (geometry, material, angle, radius, y) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(edge(angle, radius, y));
    mesh.rotation.y = angle;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  for (let number = 0; number < 46; number += 1) {
    const angle = (number / 46) * Math.PI * 2 + random() * 0.05;
    if (random() < 0.35) continue;
    put(roughBox(2.6 + random() * 2, 0.8 + random() * 2.6, 1.3, 0, 0.6, 0, 0.3), materials.marble, angle, 41.3, high);
  }
  for (const [start, down] of [[0.45, 1], [-0.75, -1], [2.3, 1]]) {
    for (let step = 0; step < 22; step += 1) {
      if (step > 13 && random() < 0.4) continue;
      put(roughBox(3, 0.8, 4.4, 0, 0, 0, 0.16), stair, start + step * 0.052 * down, 44.5, high - 2 - step * 1.15);
    }
  }
  for (let number = 0; number < 12; number += 1) {
    const angle = (number / 12) * Math.PI * 2 + 0.2;
    const pole = put(new THREE.CylinderGeometry(0.16, 0.2, 9, 8).translate(0, 4.5, 0), materials.iron, angle, 42.6, high - 3);
    pole.rotation.set(0.45, angle, 0, "YXZ");
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.6, 30, 6).translate(3.5, -1.8, 0), flagMaterial);
    flag.position.copy(pole.position).add(edge(angle, 9 * Math.sin(0.45), 9 * Math.cos(0.45)));
    flag.rotation.y = angle + 1.9;
    flag.frustumCulled = false;
    group.add(flag);
  }
  for (let number = 0; number < 16; number += 1) {
    const angle = (number / 16) * Math.PI * 2 + 0.05;
    const links = 10 + Math.floor(random() * 18);
    for (let link = 0; link < links; link += 1) put(new THREE.TorusGeometry(0.55, 0.14, 6, 12).rotateY(link % 2 ? Math.PI / 2 : 0), materials.iron, angle, 41.5, high - 3 - link * 0.85);
  }

  // Whether the slab at a place is gone, so that no rabbit stands on air
  const firstOf = RINGS.map((_, ring) => RINGS.slice(0, ring).reduce((sum, [, , count]) => sum + count, 0));
  const isBroken = (t, x, z) => {
    const far = Math.hypot(x, z);
    const ring = RINGS.findIndex(([inner, outer]) => far >= inner && far < outer);
    if (ring < 0) return false;
    const count = RINGS[ring][2];
    const turn = Math.atan2(x, z) / (Math.PI * 2);
    return t > slabList[firstOf[ring] + Math.floor((turn < 0 ? turn + 1 : turn) * count) % count].hit + 0.3;
  };

  return {group, isBroken, show(t) {
    flagUniforms.now.value = t;
    for (const {mesh, x, z, hit, lean, seed} of slabList) {
      const age = t - hit;
      if (age < 0) {
        mesh.visible = true;
        mesh.position.set(x, high, z);
        mesh.rotation.set(0, 0, 0);
        continue;
      }
      const jolt = Math.sin(clamp(age / 0.5) * Math.PI) * (1.2 + seed * 2.6);
      const drop = Math.max(0, age - 0.45 - seed * 0.9) ** 2 * 9;
      mesh.visible = drop < 90;
      mesh.position.set(x * (1 + drop * 0.002), high + jolt - drop, z * (1 + drop * 0.002));
      mesh.rotation.set(lean.x * smooth(0, 0.5, age) + lean.x * Math.max(0, age - 0.6) * 1.6, lean.y * age, lean.z * smooth(0, 0.5, age) + lean.z * Math.max(0, age - 0.6) * 1.6);
    }
    for (const {column, angle, fall} of columnList) {
      const age = Math.max(0, t - fall);
      const lean = smooth(0, 2.2, age) ** 1.6;
      column.visible = age < 4.2;
      column.position.y = high - Math.max(0, age - 1.9) ** 2 * 11;
      column.rotation.set(lean * 1.9, angle, lean * 0.25);
    }
  }};
}
