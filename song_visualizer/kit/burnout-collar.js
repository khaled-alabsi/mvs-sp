// What closes the suit under the chin: a stand-up collar, a zip down from it, two seams out towards the shoulders and a chest plate. All but
// the collar lie on the leather's skin and are laid on it again for every pose, measured in the chest's frame.
import * as THREE from "three";
import {lightFromSun} from "./burnout-suit.js";

export function buildCollar(hide, sun) {
  const lit = (values, name) => lightFromSun(new THREE.MeshPhysicalMaterial({side: THREE.DoubleSide, ...values}), sun, name);
  const leather = lit({color: hide, roughness: 0.5, metalness: 0.05, clearcoat: 0.4}, "burnout collar " + hide);
  const plate = lit({color: 0x5a5e6a, roughness: 0.36, metalness: 0.5, clearcoat: 0.8}, "burnout chest plate");
  const steel = lit({color: 0xaeb2ba, roughness: 0.3, metalness: 1}, "burnout zip");
  const thread = lit({color: 0x6e6668, roughness: 0.7}, "burnout seam");
  const group = new THREE.Group();

  // 1. The collar: open at the front, its edges bound
  const stand = new THREE.Group();
  const OPEN = 0.05;
  stand.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.086, 0.07, 48, 1, true, OPEN, Math.PI * 2 - OPEN * 2), leather));
  for (const [radius, y, thick] of [[0.08, 0.035, 0.0075], [0.085, -0.022, 0.0035]]) {
    stand.add(new THREE.Mesh(new THREE.TorusGeometry(radius, thick, 10, 64, Math.PI * 2 - OPEN * 2).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 - OPEN).translate(0, y, 0), thread));
  }
  // The zip runs up to the collar's edge
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.074, 0.006), steel);
  tail.position.set(0, 0, 0.084);
  tail.rotation.x = -0.085;
  stand.add(tail);
  group.add(stand);

  // 2. Pieces that lie on the skin: a grid of spots, each given in the chest's frame by (u, v) as {x, y, lift}
  const PLATE_TOP = 0.435;
  const pieces = [];
  const lay = (across, down, material, spotAt) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, across, down), material);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    pieces.push({mesh, across, down, spotAt});
  };
  // The plate: domed, narrower below, a ridge down its middle
  lay(16, 10, plate, (u, v) => {
    const side = u * 2 - 1;
    return {x: side * (0.118 - v * v * 0.048), y: PLATE_TOP - v * 0.115 - side * side * 0.012 * (1 - v), lift: 0.003 + 0.012 * Math.min(1, (1 - side * side) * 2.5) * Math.min(1, 6 * v * (1 - v)) + 0.004 * Math.max(0, 1 - Math.abs(side) * 5)};
  });
  // The welt round the plate
  for (const [down, wide, high] of [[PLATE_TOP, 0.121, 0.009], [PLATE_TOP - 0.115, 0.072, 0.007]]) lay(16, 1, thread, (u, v) => {
    const side = u * 2 - 1;
    return {x: side * wide, y: down - (down === PLATE_TOP ? side * side * 0.012 : 0) + (0.5 - v) * high, lift: 0.006};
  });
  for (const side of [-1, 1]) lay(1, 8, thread, (u, v) => ({x: side * (0.12 - v * v * 0.048) + (u - 0.5) * 0.008, y: PLATE_TOP - 0.008 - v * 0.107, lift: 0.006}));
  // The zip from the collar down to the plate, and its pull
  lay(2, 20, steel, (u, v) => ({x: (u - 0.5) * 0.022, y: 0.47 - v * 0.2, lift: u === 0.5 ? 0.024 : 0.019}));
  lay(1, 20, thread, (u, v) => ({x: (u - 0.5) * 0.004, y: 0.47 - v * 0.2, lift: 0.026}));
  lay(1, 2, steel, (u, v) => ({x: (u - 0.5) * (0.012 + v * 0.016), y: 0.45 - v * 0.04, lift: 0.033}));
  // Two seams, each a welt from the neck out and down
  for (const side of [-1, 1]) lay(2, 16, thread, (u, v) => ({x: side * (0.052 + v * 0.1) + (u - 0.5) * 0.008, y: 0.452 - v * v * 0.14 - v * 0.02, lift: u === 0.5 ? 0.006 : 0.002}));

  const [from, way, spot] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  group.drape = (chest, suit) => {
    stand.position.set(0, 0.478, 0.018).applyMatrix4(chest.matrix);
    stand.quaternion.copy(chest.quaternion);
    way.set(0, 0, -1).applyQuaternion(chest.quaternion);
    for (const {mesh, across, down, spotAt} of pieces) {
      const list = mesh.geometry.attributes.position;
      for (let row = 0; row <= down; row += 1) for (let column = 0; column <= across; column += 1) {
        const {x, y, lift} = spotAt(column / across, row / down);
        suit.skin(from.set(x, y, 0.34).applyMatrix4(chest.matrix), way, lift, spot);
        list.setXYZ(row * (across + 1) + column, spot.x, spot.y, spot.z);
      }
      list.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  };

  return group;
}
