// The three other towns of the stampede, each on its own deck over four great legs: a castle, a harbour and a fair.
// They are built to be met head on: what each one carries is spread across the lane, not along it.
import * as THREE from "three";

const {PI, sin, cos, floor} = Math;
// The legs of a town are a house's legs this many times over
export const MARK_SIZE = 2.6;

export function buildLandmarks(materialDict) {
  const build = (group, geometry, name, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, materialDict[name] ?? name);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  // a beam from one point to another
  const beam = (group, name, from, to, thick) => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const mesh = build(group, new THREE.BoxGeometry(thick, a.distanceTo(b), thick), name, 0, 0, 0);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return mesh;
  };
  const lamp = new THREE.MeshBasicMaterial({color: 0xffb050});
  const deck = (group, name) => {
    build(group, new THREE.BoxGeometry(15, 1.1, 19), name, 0, -0.3, 0);
    // beams under the deck with lamps between them, so it reads as a built thing when it passes overhead
    for (let beamAt = -8; beamAt <= 8; beamAt += 4) {
      build(group, new THREE.BoxGeometry(15.4, 0.5, 0.5), "copper", 0, -1.05, beamAt);
      for (const x of [-4.5, 0, 4.5]) build(group, new THREE.SphereGeometry(0.2, 8, 6), lamp, x, -1.05, beamAt + 2 > 9 ? beamAt : beamAt + 2);
    }
    for (let step = 0; step < 6; step += 1) {
      for (const side of [-1, 1]) build(group, new THREE.SphereGeometry(0.22, 8, 6), lamp, -7.3 + step * 2.9, -0.9, side * 9.6);
      build(group, new THREE.SphereGeometry(0.22, 8, 6), lamp, 7.6, -0.9, -7.5 + step * 3);
    }
  };

  const castle = new THREE.Group();
  deck(castle, "stone");
  [[2, -7.6, 11, 2.1], [-3, -3, 17, 2.7], [1, 3.4, 13, 2.3], [-1, 7.8, 9, 1.8]].forEach(([x, z, tall, radius]) => {
    build(castle, new THREE.CylinderGeometry(radius * 0.88, radius, tall, 14), "stone", x, tall / 2, z);
    build(castle, new THREE.CylinderGeometry(radius * 1.12, radius * 0.9, 1.1, 14), "stone", x, tall + 0.4, z);
    build(castle, new THREE.ConeGeometry(radius * 1.15, radius * 2.3, 14), "slateRust", x, tall + 0.9 + radius * 1.1, z);
    for (let slit = 0; slit < 6; slit += 1) {
      const lit = build(castle, new THREE.PlaneGeometry(0.45, 1.1), lamp, x + radius + 0.03, tall - 3 - floor(slit / 2) * 3, z + (slit % 2 ? 0.6 : -0.6));
      lit.rotation.y = PI / 2;
      lit.castShadow = false;
    }
  });
  // the curtain wall with its gate, and battlements along it
  for (const z of [-5.4, 5.6]) build(castle, new THREE.BoxGeometry(1.4, 5, 4.4), "stone", 5.6, 2.5, z);
  build(castle, new THREE.BoxGeometry(1.4, 1.6, 6.8), "stone", 5.6, 5.8, 0);
  for (let tooth = 0; tooth < 11; tooth += 1) build(castle, new THREE.BoxGeometry(1.5, 0.9, 0.8), "stone", 5.6, 7, -7.4 + tooth * 1.48);

  const harbour = new THREE.Group();
  deck(harbour, "timber");
  [[-2, -6, 0.7], [-4, 0.5, -0.3], [0, 6.6, -0.8]].forEach(([x, z, swing]) => {
    const tall = 14 + swing * 2;
    for (const side of [-1.3, 1.3]) beam(harbour, "iron", [x, 0, z + side], [x, tall, z + side * 0.35], 0.34);
    for (let brace = 0; brace < 6; brace += 1) beam(harbour, "iron", [x, brace * 2.2, z - 1.1 + brace * 0.14], [x, brace * 2.2 + 2.2, z + 0.95 - brace * 0.14], 0.14);
    const [dx, dz] = [cos(swing), sin(swing)];
    build(harbour, new THREE.BoxGeometry(2.6, 2.2, 2.2), "brickRed", x, tall + 1, z);
    build(harbour, new THREE.BoxGeometry(0.25, 0.8, 1.2), lamp, x + 1.35, tall + 1.1, z);
    beam(harbour, "copper", [x - dx * 4, tall + 2, z - dz * 4], [x + dx * 10, tall + 4, z + dz * 10], 0.5);
    beam(harbour, "iron", [x + dx * 9.6, tall + 3.9, z + dz * 9.6], [x + dx * 9.6, 6.5, z + dz * 9.6], 0.08);
    build(harbour, new THREE.BoxGeometry(1.8, 1.4, 1.6), "timber", x + dx * 9.6, 5.8, z + dz * 9.6);
  });
  // a ship's hull on the wharf, its mast and sail
  build(harbour, new THREE.SphereGeometry(1, 16, 10, 0, PI * 2, PI / 2, PI / 2), "timber", 4.6, 2.6, -2).scale.set(2.2, 2.4, 5.5);
  beam(harbour, "timber", [4.6, 2.4, -2], [4.6, 12, -2], 0.3);
  build(harbour, new THREE.PlaneGeometry(5.6, 6), new THREE.MeshStandardMaterial({color: 0xe4d8bc, roughness: 1, side: THREE.DoubleSide}), 4.6, 8, -2).rotation.y = PI / 2 - 0.25;

  const fair = new THREE.Group();
  deck(fair, "timber");
  const stand = new THREE.Group();
  stand.rotation.y = PI / 2 - 0.55;
  fair.add(stand);
  const wheel = new THREE.Group();
  wheel.position.y = 11;
  for (const z of [-0.8, 0.8]) {
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(9, 0.28, 6, 56), materialDict.paint).translateZ(z));
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.14, 5, 56), materialDict.iron).translateZ(z));
    for (let spoke = 0; spoke < 9; spoke += 1) build(wheel, new THREE.CylinderGeometry(0.09, 0.09, 18, 5), "iron", 0, 0, z).rotation.z = spoke * PI / 9;
    for (let bulb = 0; bulb < 32; bulb += 1) build(wheel, new THREE.SphereGeometry(0.2, 8, 6), lamp, cos((bulb / 32) * PI * 2) * 9, sin((bulb / 32) * PI * 2) * 9, z * 1.4);
  }
  const carList = Array.from({length: 12}, (_, index) => {
    const car = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.1, 10), materialDict[["clothRed", "clothGold", "clothBlue"][index % 3]]);
    car.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), lamp));
    stand.add(car);
    return car;
  });
  for (const side of [-1, 1]) for (const z of [-1.6, 1.6]) beam(stand, "iron", [side * 5, 0, z], [0, 11, z * 0.7], 0.45);
  stand.add(wheel);
  // the striped tent beside the wheel
  for (const [x, z] of [[3.6, 7], [3.6, -7]]) {
    build(fair, new THREE.CylinderGeometry(2, 2.1, 2.6, 12, 1, true), "clothRed", x, 1.5, z);
    build(fair, new THREE.ConeGeometry(2.7, 2.4, 12), "clothGold", x, 4, z);
  }
  const run = (t) => {
    wheel.rotation.z = t * 0.6;
    carList.forEach((car, index) => {
      const angle = (index / 12) * PI * 2 + t * 0.6;
      car.position.set(cos(angle) * 9, 11 + sin(angle) * 9 - 0.7, 0);
    });
  };

  return [castle, harbour, fair].map((group, index) => ({group, run: group === fair ? run : () => {}, legs: {spec: {wide: 14, deep: 12, index: 90 + index}}}));
}
