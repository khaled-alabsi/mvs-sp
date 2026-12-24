// What the night does in the first room: birds of print that lift off the far wall, fly round the room and lie down on the paper again, and
// the leaves that have fallen on the bed and stay there.
import * as THREE from "three";
import {paintWing} from "./wallpaper-events.js";
import {swellAt, TAU} from "./wallpaper-paper.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

const COUNT = 24;
const LEAVE = 18.4, HOME = 40.6;                 // from when they rise off the paper, and when they lie down again, before all heads turn

// `back`: the far wall with its print; each bird rises from a printed one, which stays on the paper
export function buildFlock(back, pieces) {
  const group = new THREE.Group();
  const homes = back.print.list.filter((one) => one.name === "body").sort((one, two) => Math.abs(one.x) - Math.abs(two.x)).slice(0, COUNT);
  const material = (map, normalMap = null) => new THREE.MeshStandardMaterial({map, normalMap, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.3,
    emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22});
  const wingMap = paintWing();
  const wing = new THREE.PlaneGeometry(0.44, 0.44).translate(-0.17, 0.215, 0);
  const parts = {
    body: new THREE.InstancedMesh(new THREE.PlaneGeometry(0.346, 0.381).translate(-0.026, -0.032, 0), material(pieces.body.map, pieces.body.normalMap), homes.length),
    head: new THREE.InstancedMesh(new THREE.PlaneGeometry(0.164, 0.164).translate(0.111, 0.094, 0.002), material(pieces.head.map, pieces.head.normalMap), homes.length),
    near: new THREE.InstancedMesh(wing, material(wingMap), homes.length),
    far: new THREE.InstancedMesh(wing, material(wingMap), homes.length),
  };
  for (const part of Object.values(parts)) {
    part.frustumCulled = false;
    part.castShadow = true;
    group.add(part);
  }
  const way = (k, t) => {
    const angle = k * 2.4 + (t - LEAVE) * (0.62 + (k % 4) * 0.11);
    const radius = 1.25 + (k % 5) * 0.42;
    return new THREE.Vector3(-0.2 + Math.sin(angle) * radius * 1.25, 2.35 + (k % 7) * 0.27 + Math.sin(t * 1.7 + k) * 0.28, 4.1 + Math.cos(angle) * radius);
  };
  const shareAt = (k, t) => smooth(0, 1, (t - LEAVE - (k % 12) * 0.12) / 1.7) * (1 - smooth(0, 1, (t - HOME - (k % 7) * 0.08) / 1.1));
  const placeAt = (k, t, breath) => {
    const home = homes[k];
    const rest = new THREE.Vector3(home.x, home.y, swellAt(back, breath, home.x, home.y) + 0.03);
    return rest.lerp(way(k, t), shareAt(k, t));
  };
  const base = new THREE.Object3D(), hinge = new THREE.Object3D(), matrix = new THREE.Matrix4(), flight = new THREE.Quaternion(), flat = new THREE.Quaternion();
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  const ahead = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), turned = new THREE.Matrix4();

  group.set = (t, breath, beat, eye) => {
    group.visible = t > LEAVE && t < HOME + 2;
    if (!group.visible) return;
    homes.forEach((home, k) => {
      const share = shareAt(k, t);
      base.position.copy(placeAt(k, t, breath));
      // its beak (the piece's +x) points along the way it flies; on the paper it lies as it is printed
      ahead.copy(placeAt(k, t + 0.06, breath)).sub(base.position).normalize();
      up.set(0, 1, 0).addScaledVector(ahead, -ahead.y).normalize();
      side.crossVectors(ahead, up);
      flight.setFromRotationMatrix(turned.makeBasis(ahead, up, side));
      flat.setFromAxisAngle(up.set(0, 1, 0), home.flip < 0 ? Math.PI : 0);
      base.quaternion.copy(flat).slerp(flight, smooth(0, 0.6, share));
      const clear = smooth(1.3, 2.7, base.position.distanceTo(eye));       // none flies into the eye
      base.scale.setScalar(mix(0.98, 1.75, share) * clear);
      base.updateMatrix();
      const shown = share > 0.002;
      parts.body.setMatrixAt(k, shown ? base.matrix : none);
      parts.head.setMatrixAt(k, shown ? base.matrix : none);
      const flap = Math.sin(t * (10 + (k % 5)) + k * 1.9) + beat * 0.6;
      for (const [name, way_] of [["near", 1], ["far", -1]]) {
        hinge.position.set(0.02, 0.01, way_ * 0.012);
        hinge.rotation.set(way_ * (0.75 + flap * 0.85) * share, 0, 0.12);
        hinge.scale.setScalar(clamp(share * 2.5));
        hinge.updateMatrix();
        parts[name].setMatrixAt(k, shown ? matrix.multiplyMatrices(base.matrix, hinge.matrix) : none);
      }
    });
    for (const part of Object.values(parts)) part.instanceMatrix.needsUpdate = true;
  };
  return group;
}

// Leaves that came off the paper in the night and lie where they fell: on the bed's cover, the rug and the floor
export function buildFallen(piece) {
  const count = 190;
  const geometry = new THREE.PlaneGeometry(0.19, 0.34, 4, 6);
  const at = geometry.attributes.position;
  for (let k = 0; k < at.count; k += 1) at.setZ(k, at.getX(k) ** 2 * 2.2 + at.getY(k) ** 2 * 0.5);
  geometry.computeVertexNormals();
  geometry.rotateX(-Math.PI / 2);
  const leaves = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({map: piece.map, normalMap: piece.normalMap, roughnessMap: piece.finishMap,
    metalnessMap: piece.finishMap, metalness: 0.8, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: piece.map, emissiveIntensity: 0.1}), count);
  const random = buildRandom(303);
  const object = new THREE.Object3D(), colour = new THREE.Color();
  for (let k = 0; k < count; k += 1) {
    if (k < 70) {                                     // on the cover
      const x = -0.35 + (random() - 0.5) * 2.35, z = 1.85 + random() * 1.75;
      object.position.set(x, 1.135 + random() * 0.035 - 0.03 * Math.abs(x + 0.35), z);
    } else {                                          // round the bed, thickest near the far wall and the bed's foot
      const x = (random() - 0.5) * 8.2, z = 0.4 + random() * random() * 7.5;
      object.position.set(Math.abs(x + 0.35) < 1.4 && z < 3.8 ? x + Math.sign(x + 0.35) * 1.5 : x, 0.045 + random() * 0.04, z);
    }
    object.rotation.set((random() - 0.5) * 0.3, random() * TAU, (random() - 0.5) * 0.3);
    object.scale.setScalar(0.65 + random() * 0.65);
    object.updateMatrix();
    leaves.setMatrixAt(k, object.matrix);
    leaves.setColorAt(k, colour.setHSL(0.09 + random() * 0.05, 0.75, 0.62 + random() * 0.2));      // withered to gold
  }
  leaves.receiveShadow = true;
  leaves.castShadow = true;
  leaves.frustumCulled = false;
  return leaves;
}
