// The army nobody sees whole: hooded and helmed shapes with spears, pennants and torches that march outside the walls toward the gate, and the
// dark shapes that stand in the broken gateway. No faces: each is a shadow with fire on its edge.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp} from "./song.js";
import {buildFlames} from "./thronefire.js";
import {FAR, NEAR, WALL} from "./throne.js";

const SIDE = 70;                 // marchers along each side wall
const FRONT = 46;                // before the gate
const DOOR = 16;                 // in the gateway

export function buildArmy(random) {
  // shadows: cloth and iron that give back next to nothing, so each shape stands black against the lit stone
  const dark = new THREE.MeshStandardMaterial({color: 0x070404, roughness: 1, metalness: 0});
  const steel = new THREE.MeshStandardMaterial({color: 0x1c1412, roughness: 0.55, metalness: 0.8});
  // armoured soldiers: a ragged cloak, round plates on the shoulders and a shield on the back; a knight's barrel helm, flat on top, with a low comb
  // (never a pointed head: a dark robe, a point and a torch can be read as a real hate group)
  const hang = new THREE.LatheGeometry([[1.3, 0], [0.92, 1.2], [0.72, 2.3], [0.9, 3.1], [1.02, 3.45], [0.55, 3.8], [0.2, 4.0]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const spots = hang.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const turn = Math.atan2(spots.getX(index), spots.getZ(index));
    const y = spots.getY(index);
    const fold = 1 + Math.sin(turn * 9 + y) * 0.17 * clamp(1 - y / 3);
    spots.setXYZ(index, spots.getX(index) * fold, y + (y < 0.1 ? Math.abs(Math.sin(turn * 7)) * 0.7 : 0), spots.getZ(index) * fold * 0.62);
  }
  hang.computeVertexNormals();
  const cloak = mergeGeometries([hang, ...[-1, 1].flatMap((side) => [0, 1].map((plate) => new THREE.SphereGeometry(0.52 - plate * 0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(1.1, 0.75, 0.9).rotateZ(-side * (0.45 + plate * 0.4)).translate(side * (0.92 + plate * 0.2), 3.35 - plate * 0.3, 0)))]);
  const helm = mergeGeometries([new THREE.CylinderGeometry(0.34, 0.42, 0.5, 16).translate(0, 4.02, 0), new THREE.SphereGeometry(0.52, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 4.22, 0),
                                new THREE.CylinderGeometry(0.62, 0.76, 0.14, 24).translate(0, 4.22, 0),
                                new THREE.SphereGeometry(0.56, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.14, 1.12, 1).translate(0, 4.22, 0),
                                new THREE.CylinderGeometry(0.8, 0.8, 0.12, 8).rotateX(Math.PI / 2).translate(-0.15, 2.5, 0.68),
                                new THREE.ConeGeometry(0.2, 0.4, 8).rotateX(Math.PI / 2).translate(-0.15, 2.5, 0.9)]).toNonIndexed();
  const spear = mergeGeometries([new THREE.CylinderGeometry(0.07, 0.07, 8.4, 6).translate(1.05, 4.2, 0.2), new THREE.ConeGeometry(0.22, 1.1, 4).scale(1, 1, 0.3).translate(1.05, 8.9, 0.2)]);
  const count = SIDE * 2 + FRONT + DOOR;
  const meshList = [[cloak, dark], [helm, steel], [spear, steel]].map(([shape, material]) => {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.frustumCulled = false;
    return mesh;
  });
  // a long torn rag, waving along its length
  const rag = new THREE.PlaneGeometry(2.6, 1.2, 14, 3).translate(1.3, -0.6, 0);
  const cloth = rag.attributes.position;
  for (let index = 0; index < cloth.count; index += 1) {
    const x = cloth.getX(index);
    const narrow = 1 - x * 0.27;
    cloth.setXYZ(index, x - (Math.abs(Math.sin(cloth.getY(index) * 9)) * 0.5) * (x > 2.5 ? 1 : 0), cloth.getY(index) * narrow - x * 0.18 + Math.sin(x * 3.3) * 0.12, Math.sin(x * 2.7) * 0.22 * x);
  }
  rag.computeVertexNormals();
  const pennant = new THREE.InstancedMesh(rag, new THREE.MeshStandardMaterial({color: 0x160204, roughness: 0.95, side: THREE.DoubleSide}), count);
  pennant.frustumCulled = false;
  const flames = buildFlames(count);
  const stick = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.08, 2.2, 6), dark, count);
  stick.frustumCulled = false;

  const list = Array.from({length: count}, (_, index) => {
    const base = {one: random(), two: random(), torch: random() < 0.34, flag: random() < 0.16, size: 0.92 + random() * 0.55};
    if (index < SIDE * 2) return {...base, kind: "side", side: index % 2 ? 1 : -1, x: WALL + 3.5 + (Math.floor(index / 2) % 3) * 3.2 + random(), z: random() * (NEAR - FAR)};
    if (index < SIDE * 2 + FRONT) {
      const place = index - SIDE * 2;
      const side = place % 2 ? 1 : -1;
      return {...base, kind: "front", side, x: side * (4.5 + (Math.floor(place / 2) % 5) * 3.1 + random()), z: FAR - 7 - Math.floor(place / 10) * 4.4 - random() * 2};
    }
    const place = index - SIDE * 2 - FRONT;
    return {...base, kind: "door", torch: place % 3 === 0, size: 1.15 + random() * 0.25, x: -7.5 + (place % 8) * 2.15 + random() * 0.6, z: FAR - 0.5 - Math.floor(place / 8) * 0.6};
  });
  const group = new THREE.Group();
  group.add(...meshList, pennant, stick, flames);
  // the ground they march on, outside
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 230).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x1c1416, roughness: 0.95}));
  ground.position.set(0, -0.3, -50);
  group.add(ground);
  const place = new THREE.Object3D();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  return {group,
    // `travel`: how far they have marched; `step`: share of the beat now, on which they rise and fall; `where`: "out" all who are outside,
    // "door" only those in the gateway, "" none
    show(t, travel, step, where) {
      group.visible = Boolean(where);
      if (!where) return;
      ground.visible = where === "out";
      const long = NEAR - FAR + 12;
      list.forEach((man, index) => {
        const isShown = where === "out" ? man.kind !== "door" : man.kind === "door";
        if (!isShown) {
          for (const mesh of [...meshList, pennant, stick]) mesh.setMatrixAt(index, hidden);
          flames.set(index, 0, 0, 0, 0, 0, 0);
          return;
        }
        const x = man.kind === "side" ? man.side * man.x : man.x;
        const z = man.kind === "side" ? NEAR - ((man.z + travel) % long) : man.z;
        const bob = Math.abs(Math.sin((step + (man.one > 0.5 ? 0.06 : 0)) * Math.PI)) * 0.35;
        place.position.set(x, bob, z);
        place.rotation.set(man.kind === "side" ? -0.08 : 0, man.kind === "side" ? Math.PI : (man.one - 0.5) * 0.5, (man.two - 0.5) * 0.09);
        place.scale.setScalar(man.size);
        place.updateMatrix();
        for (const mesh of meshList) mesh.setMatrixAt(index, place.matrix);
        if (man.flag) {
          place.position.set(x + (man.kind === "side" ? -1.05 : 1.05) * man.size, 8.2 * man.size + bob, z - 0.2);
          place.rotation.set(0, Math.PI / 2 + Math.sin(t * 5 + man.one * 9) * 0.3, 0);
          place.updateMatrix();
          pennant.setMatrixAt(index, place.matrix);
        } else pennant.setMatrixAt(index, hidden);
        if (!man.torch) {
          stick.setMatrixAt(index, hidden);
          flames.set(index, 0, 0, 0, 0, 0, 0);
          return;
        }
        const tx = x - 1.25 * man.size;
        place.position.set(tx, 4.5 * man.size + bob, z);
        place.rotation.set(0, 0, 0.12);
        place.updateMatrix();
        stick.setMatrixAt(index, place.matrix);
        flames.set(index, tx - 0.1, 4.5 * man.size + bob + 1.1 * man.size, z, 1.3 + man.two, 2 + man.one * 1.6, 1);
      });
      for (const mesh of [...meshList, pennant, stick]) mesh.instanceMatrix.needsUpdate = true;
      flames.finish(t);
    },
  };
}
