// The storm's funnel: the salt crust torn up in blocks as big as houses, wheeling round the bull until the roar throws it off.
import * as THREE from "three";
import {clamp, smooth} from "./song.js";

const PIECES = 460;

export function buildCyclone(random) {
  const pieceList = Array.from({length: PIECES}, () => {
    const far = random() ** 0.7;

    return {radius: 19 + far * 58, start: random() * Math.PI * 2, speed: (1.15 - far * 0.65) * (0.8 + random() * 0.4), high: 0.5 + random() ** 1.3 * 40,
            wait: random() * 1.8, size: 0.5 + random() ** 3 * 6.2, flat: 0.3 + random() * 0.7, tumble: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), spin: 0.6 + random() * 2.2};
  });
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0x4a3a2c, roughness: 0.7, flatShading: true}), PIECES);
  mesh.frustumCulled = false;
  const place = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const spot = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const line = new THREE.Line3();
  const near = new THREE.Vector3();

  // `from`: the storm's first second; `roarAt`: the roar; `eye` and `sight`: the camera and the head it looks at, which stay free
  return {group: mesh, show(t, from, roarAt, eye, sight) {
    mesh.visible = t >= from && t < roarAt + 2.6;
    if (!mesh.visible) return;
    const thrown = smooth(roarAt, roarAt + 2.4, t);
    line.set(eye, sight);
    pieceList.forEach((piece, number) => {
      const up = smooth(from + piece.wait * 0.6, from + piece.wait * 0.6 + 1.8, t);
      const angle = piece.start + piece.speed * ((t - from) + 0.07 * (t - from) ** 2);
      const radius = piece.radius + thrown * 130;
      spot.set(Math.cos(angle) * radius, -2 + (piece.high + 2) * up + Math.sin(t * 1.7 + piece.start) * 1.2 + thrown * 30, Math.sin(angle) * radius);
      const size = piece.size * clamp(up * 2) * (1 - thrown * 0.6);
      const isInTheWay = spot.distanceTo(eye) < 12 + size * 2 || spot.distanceTo(line.closestPointToPoint(spot, true, near)) < 5 + size * 1.5;
      turn.setFromAxisAngle(piece.tumble, t * piece.spin);
      place.compose(spot, turn, scale.set(size, size * piece.flat, size).multiplyScalar(isInTheWay ? 0 : 1));
      mesh.setMatrixAt(number, place);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}
