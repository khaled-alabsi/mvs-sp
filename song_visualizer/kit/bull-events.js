// The things only the loudest parts bring: a row of broken towers that burst as he charges through them, and the wave of his roar.
import * as THREE from "three";
import {clamp} from "./song.js";

const HIDE_HEAD = 4.5;         // a piece this near the line from the camera to his head is left out
const THIN_BODY = 10;          // of the flying pieces this near the line to his body, one in three stays

// A shape with no two sides alike
function breakShape(shape, much) {
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const wobble = (seed) => 1 + much * Math.sin(x * 12.7 + y * 7.3 + z * 9.1 + seed);
    spots.setXYZ(index, x * wobble(1), y * wobble(3), z * wobble(5));
  }
  shape.computeVertexNormals();

  return shape;
}

// `towerList` holds {x, z, t, seed, high}: a stack of broken slabs, standing stones and beams, `high` units tall, that bursts away along +x at `t`
export function buildTowers(towerList, random) {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 0.25, roughness: 0.7, flatShading: true});
  const shapes = {slab: breakShape(new THREE.BoxGeometry(1, 1, 1, 4, 1, 4), 0.14), beam: breakShape(new THREE.BoxGeometry(1, 1, 1, 1, 5, 1), 0.08),
                  stone: breakShape(new THREE.IcosahedronGeometry(0.62, 1), 0.24)};
  const pieceList = {slab: [], beam: [], stone: []};
  const lampList = [];
  const addPiece = (kind, tower, [x, y, z], size, turn) => {
    const number = pieceList[kind].length;
    pieceList[kind].push({tower, x: tower.x + x, y, z: tower.z + z, size, turn, number,
      colour: [0x6a5750, 0x8a7a70, 0x4a3b3c, 0x9a4a2c, 0x5c5660, 0xb5a79c][Math.floor(random() * 6)],
      speed: [12 + random() * 32, -3 + random() * 14 + y * 0.55, (z < 0 ? -1 : 1) * (4 + random() * 22)], spin: [random() * 7 - 3.5, random() * 7 - 3.5, random() * 7 - 3.5], late: random() * 0.05 + y * 0.006});
  };
  for (const tower of towerList) {
    let floor = 0;
    while (floor < tower.high) {
      // one storey: posts or heaped stones, then a slab across them
      const high = 1.6 + random() * 2.6;
      const wide = 2.6 + random() * 2.6;
      if (random() < 0.5) {
        for (let post = 0; post < 3; post += 1) addPiece("beam", tower, [(random() - 0.5) * wide * 0.8, floor + high / 2, (post - 1) * wide * 0.33], [0.4 + random() * 0.45, high * (1 + random() * 0.25), 0.4 + random() * 0.45], [0, random(), (random() - 0.5) * 0.2]);
        if (random() < 0.4) lampList.push({tower, x: tower.x + wide * 0.3, y: floor + high * 0.6, z: tower.z});
      } else {
        for (let lump = 0; lump < 3; lump += 1) {
          const size = 1.1 + random() * 1.8;
          addPiece("stone", tower, [(random() - 0.5) * wide * 0.6, floor + high * (0.3 + random() * 0.4), (random() - 0.5) * wide * 0.6], [size, size * (0.6 + random() * 0.6), size], [random() * 3, random() * 3, random() * 3]);
        }
      }
      floor += high;
      const thick = 0.4 + random() * 0.8;
      addPiece("slab", tower, [(random() - 0.5) * 1.2, floor + thick / 2, (random() - 0.5) * 1.2], [wide * (0.9 + random() * 0.7), thick, wide * (0.7 + random() * 0.6)], [(random() - 0.5) * 0.14, random() * 1.2, (random() - 0.5) * 0.14]);
      floor += thick;
    }
    addPiece("beam", tower, [0, floor + 0.3, 0], [0.35, 4 + random() * 3, 0.35], [0, 0, 0.8 + random() * 0.8]);
  }
  const meshes = Object.fromEntries(Object.entries(shapes).map(([kind, shape]) => {
    const mesh = new THREE.InstancedMesh(shape, paint, Math.max(1, pieceList[kind].length));
    const colour = new THREE.Color();
    pieceList[kind].forEach((piece, index) => mesh.setColorAt(index, colour.set(piece.colour)));
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return [kind, mesh];
  }));
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.9, 0.5), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 0.9, 0.16)}), Math.max(1, lampList.length));
  lamps.frustumCulled = false;
  group.add(lamps);

  const place = new THREE.Object3D();
  const way = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const readGap = (from, to) => {          // how far `place` is from the line between two points
    way.copy(to).sub(from);
    const share = clamp(spot.copy(place.position).sub(from).dot(way) / way.lengthSq(), 0, 0.96);
    return spot.copy(from).addScaledVector(way, share).distanceTo(place.position);
  };

  // `eye` the camera, `body` and `head` the places of his chest and head, which must stay readable
  return {group, show(t, seen, eye, body, head) {
    group.visible = seen;
    if (!seen) return;
    for (const [kind, list] of Object.entries(pieceList)) {
      list.forEach((piece, index) => {
        const age = t - piece.tower.t - piece.late;
        let [x, y, z] = [piece.x, piece.y, piece.z];
        place.rotation.set(...piece.turn);
        if (age > 0) {
          const land = (piece.speed[1] + Math.sqrt(piece.speed[1] ** 2 + 4 * 13 * piece.y)) / 26;
          const flown = Math.min(age, land);
          x += piece.speed[0] * flown;
          y = Math.max(0.5, piece.y + piece.speed[1] * flown - 13 * flown * flown);
          z += piece.speed[2] * flown;
          place.rotation.set(piece.turn[0] + piece.spin[0] * flown, piece.turn[1] + piece.spin[1] * flown, piece.turn[2] + piece.spin[2] * flown);
        }
        place.position.set(x, y, z);
        let size = clamp((place.position.distanceTo(eye) - 11) / 5) * clamp(1.9 - age * 0.9);      // what has burst crumbles away
        if (size > 0 && readGap(eye, head) < HIDE_HEAD) size = 0;
        else if (size > 0 && age > 0 && piece.number % 3 && readGap(eye, body) < THIN_BODY) size = 0;
        place.scale.set(piece.size[0] * size, piece.size[1] * size, piece.size[2] * size);
        place.updateMatrix();
        meshes[kind].setMatrixAt(index, place.matrix);
      });
      meshes[kind].instanceMatrix.needsUpdate = true;
    }
    lampList.forEach((lamp, index) => {
      place.position.set(lamp.x, lamp.y, lamp.z);
      place.rotation.set(0, 0, 0);
      place.scale.setScalar(t < lamp.tower.t && readGap(eye, head) >= HIDE_HEAD ? 1 : 0);
      place.updateMatrix();
      lamps.setMatrixAt(index, place.matrix);
    });
    lamps.instanceMatrix.needsUpdate = true;
  }};
}

// The wave of the roar: a wall of light that runs out over the plain, and a ring high in the air
export function buildWave() {
  const uniforms = {power: {value: 0}, now: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 at, side, look; varying vec2 vUv; void main() { at = position; vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float power, now; varying vec3 at, side, look; varying vec2 vUv;
      void main() {
        float turn = atan(at.z, at.x);
        float streak = 0.55 + 0.45 * sin(turn * 37.0 + sin(turn * 11.0) * 3.0 + now * 9.0) * sin(turn * 19.0 - now * 13.0);
        float high = pow(clamp(1.0 - at.y, 0.0, 1.0), 2.0);
        gl_FragColor = vec4(vec3(1.0, 0.76, 0.4) * power * high * streak, 1.0);
      }`});
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 1, 96, 8, true).translate(0, 0.5, 0), material);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.008, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.8, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
  const group = new THREE.Group();
  group.add(wall, ring);
  wall.frustumCulled = ring.frustumCulled = false;

  return {group, show(t, age) {
    group.visible = age >= 0 && age < 2.4;
    if (!group.visible) return;
    const reach = 6 + age * 85;
    wall.scale.set(reach, 3.5 + age * 3, reach);
    ring.scale.setScalar(reach * 0.62);
    ring.position.y = 13 + age * 26;
    uniforms.power.value = 0.45 * clamp(1 - age / 1.6) ** 1.5;
    uniforms.now.value = t;
    ring.material.opacity = clamp(1 - age / 1.6);
  }};
}
