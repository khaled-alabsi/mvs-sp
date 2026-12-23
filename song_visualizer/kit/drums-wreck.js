// What lies about, breaks and passes in "Blood Riot": the pieces of a bursting wall (stone, iron, timber), the slabs a stamp or a
// great strike throws up, chains, broken hammers and ash in the yard, birds before the titan, lightning, and the lights of the far army.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildStone} from "./metal.js";
import {buildPile} from "./maw-parts.js";
import {YARD} from "./drums-plan.js";
import {clamp} from "./song.js";

const FALL = 34;

// a block with its corners knocked off unevenly
function buildLump(random, wide, high, deep, rough) {
  const geometry = new THREE.BoxGeometry(wide, high, deep, 2, 2, 2);
  const spot = geometry.attributes.position;
  const moved = new Map();
  for (let i = 0; i < spot.count; i += 1) {
    const code = `${spot.getX(i).toFixed(2)} ${spot.getY(i).toFixed(2)} ${spot.getZ(i).toFixed(2)}`;
    if (!moved.has(code)) moved.set(code, [(random() - 0.5) * rough, (random() - 0.5) * rough, (random() - 0.5) * rough]);
    const [x, y, z] = moved.get(code);
    spot.setXYZ(i, spot.getX(i) + x, spot.getY(i) + y, spot.getZ(i) + z);
  }
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();

  return flat;
}

export function buildWreck(random) {
  const group = new THREE.Group();
  const kindList = [
    {count: 190, size: 2.2, material: buildStone(0x55504c), shape: buildLump(random, 4.6, 3.4, 3.8, 1.3)},
    {count: 130, size: 0.5, material: new THREE.MeshStandardMaterial({color: 0x22232a, metalness: 0.85, roughness: 0.35, flatShading: true}), shape: buildLump(random, 6.5, 0.6, 5, 1.4)},
    {count: 42, size: 0.7, material: new THREE.MeshStandardMaterial({color: 0x5a3418, metalness: 0, roughness: 0.82, flatShading: true}), shape: buildLump(random, 12, 1.2, 1.3, 0.5), isBeam: true},
  ];
  const meshList = kindList.map((kind) => {
    const mesh = new THREE.InstancedMesh(kind.shape, kind.material, kind.count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    kind.pieceList = Array.from({length: kind.count}, (_, index) => {
      if (kind.isBeam) {
        // the timbers lay in the wall in courses; they leave it each in its own lane, parted further the longer they fly,
        // and turn only about their own length, so that none passes through another
        const column = index % 6, row = Math.floor(index / 6);
        const along = (column - 2.5) * 15.5 + (random() - 0.5) * 3, high = 3 + row * 6.4 + random() * 1.6;
        return {along, high, deep: (random() - 0.5) * 3, out: 27 + row * 6 + random() * 3, up: row * 1.8 - 2 + random() * 2, slide: along * 0.3, late: (1 - high / 46) * 0.3 + random() * 0.08,
                turn: [random() * 6, Math.PI / 2 + (random() - 0.5) * 0.36, 0], spin: [(random() - 0.5) * 5, 0, 0], scale: 0.9 + random() * 0.25};
      }
      const along = (random() - 0.5) * 92, high = 1 + random() * 45;
      return {along, high, deep: (random() - 0.5) * 5, out: (10 + random() * 46) * (0.45 + high / 60), up: random() * 20 - 3, slide: (random() - 0.5) * 16,
              late: (1 - high / 46) * 0.45 + random() * 0.18, turn: [random() * 6, random() * 6, random() * 6], spin: [(random() - 0.5) * 6, (random() - 0.5) * 4, (random() - 0.5) * 6],
              scale: 0.5 + random() * random() * 1.3};
    });
    return mesh;
  });
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), spot = new THREE.Vector3(), scale = new THREE.Vector3();

  // the wall at x = `side` * YARD, round z = `middle`, bursts outwards at `age` 0
  group.set = (age, side, middle) => {
    group.visible = age >= 0;
    if (!group.visible) return;
    kindList.forEach((kind, number) => {
      kind.pieceList.forEach((one, index) => {
        const since = Math.max(0, age - one.late);
        const ground = kind.size * one.scale;
        const lands = (one.up + Math.sqrt(one.up * one.up + 2 * FALL * Math.max(0, one.high - ground))) / FALL;
        const flying = Math.min(since, lands);
        const rest = since - flying;
        const skid = one.out * 0.16 * (1 - Math.exp(-rest * 4));
        spot.set(side * (YARD + one.deep + one.out * flying + skid), Math.max(ground, one.high + one.up * flying - (FALL / 2) * flying * flying),
                 middle + one.along + one.slide * flying);
        // a piece that has landed lies flat
        const flat = since < lands ? 0 : clamp(rest * 5);
        euler.set((one.turn[0] + one.spin[0] * flying) * (1 - flat), one.turn[1] + one.spin[1] * flying, (one.turn[2] + one.spin[2] * flying) * (1 - flat), kind.isBeam ? "YXZ" : "XYZ");
        meshList[number].setMatrixAt(index, matrix.compose(spot, turn.setFromEuler(euler), scale.setScalar(one.scale)));
      });
      meshList[number].instanceMatrix.needsUpdate = true;
    });
  };

  return group;
}

// slabs of the floor, placed anew for every frame
export function buildSlabs(random, count = 600) {
  const mesh = new THREE.InstancedMesh(buildLump(random, 3, 0.45, 2.4, 0.9), buildStone(0x3c3a40), count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  mesh.start = () => { mesh.count = 0; };
  mesh.put = (x, y, z, tiltX, yaw, tiltZ, size) => {
    if (mesh.count >= count) return;
    mesh.setMatrixAt(mesh.count, matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler.set(tiltX, yaw, tiltZ, "XYZ")), scale.setScalar(size)));
    mesh.count += 1;
  };
  mesh.finish = () => { mesh.instanceMatrix.needsUpdate = true; };

  return mesh;
}

// chains, broken hammers and heaps of ash in the lanes between the drummers
export function buildLitter(random, metal) {
  const group = new THREE.Group();
  const chain = buildPile();
  const link = new THREE.TorusGeometry(0.3, 0.11, 4, 8).scale(1, 1.7, 1);
  for (let number = 0; number < 26; number += 1) {
    const bend = Math.sin(number * 0.3) * 2.2;
    chain.add(link, "dark", {at: [bend, number % 2 ? 0.26 : 0.12, number * 0.68], turn: [Math.PI / 2, number % 2 ? 1.2 : 0, Math.cos(number * 0.3) * -0.55]});
  }
  const hammer = buildPile();
  hammer.add(new THREE.CylinderGeometry(1, 1, 2.6, 12), "iron", {at: [0, 1, 0], turn: [0, 0, Math.PI / 2]});
  for (const side of [-1, 1]) hammer.add(new THREE.CylinderGeometry(1.15, 1.15, 0.4, 12), "steel", {at: [side * 1.1, 1, 0], turn: [0, 0, Math.PI / 2], shade: 0.7});
  hammer.add(new THREE.CylinderGeometry(0.34, 0.45, 3.6, 8), "steel", {at: [0.3, 0.7, 2.3], turn: [1.45, 0, 0.2], shade: 0.6});
  hammer.add(new THREE.ConeGeometry(0.45, 1.1, 5), "bright", {at: [0.66, 0.6, 4.5], turn: [1.6, 0, 0.4]});
  const place = new THREE.Object3D();
  for (const [geometry, material, much] of [[chain.finish(null).geometry, metal, 60], [hammer.finish(null).geometry, metal, 46],
    // broken stone in small heaps
    [mergeGeometries(Array.from({length: 14}, (_, number) => buildLump(random, 1.4 - number * 0.06, 0.7, 1.2, 0.7).rotateY(number * 2.4).rotateX(number % 3 * 0.3)
      .translate(Math.sin(number * 2.4) * number * 0.3, 0.2 + (number < 4 ? 0.4 : 0), Math.cos(number * 2.4) * number * 0.3))), buildStone(0x3a3634), 70]]) {
    const mesh = new THREE.InstancedMesh(geometry, material, much);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    for (let number = 0; number < much; number += 1) {
      // in the lanes: halfway between two files of drummers
      place.position.set((Math.floor(random() * 26) - 13) * 12.5 + 6.25 + (random() - 0.5) * 2, 0, -165 + random() * 320);
      place.rotation.set(0, random() * 6.28, 0);
      place.scale.setScalar(0.7 + random() * 0.6);
      place.updateMatrix();
      mesh.setMatrixAt(number, place.matrix);
    }
    group.add(mesh);
  }

  return group;
}

// birds that pass before the titan: two bent wings that beat
export function buildBirds(random, count = 90) {
  const geometry = new THREE.BufferGeometry();
  const wing = [[0, 0, 1], [0, 0, -1], [3, 0, -0.4], [0, 0, 1], [3, 0, -0.4], [2.4, 0, 0.6], [3, 0, -0.4], [6, 0, -1.2], [2.4, 0, 0.6]];
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([...wing, ...wing.map(([x, y, z]) => [-x, y, z])].flat(), 3));
  const material = new THREE.MeshBasicMaterial({color: 0x05060a, side: THREE.DoubleSide});
  const time = {value: 0};
  material.onBeforeCompile = (shader) => {
    shader.uniforms.flapTime = time;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float flapTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed.y += sin(flapTime * 9.0 + float(gl_InstanceID) * 1.7) * abs(position.x) * 0.55;`);
  };
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const list = Array.from({length: count}, () => ({turn: random() * 6.28, radius: 130 + random() * 130, high: 40 + random() * 190, speed: (0.07 + random() * 0.09) * (random() < 0.5 ? -1 : 1), size: 0.6 + random()}));
  const place = new THREE.Object3D();
  mesh.set = (t, x, z) => {
    time.value = t;
    list.forEach((one, number) => {
      const a = one.turn + t * one.speed;
      place.position.set(x + Math.sin(a) * one.radius, one.high + Math.sin(t * 0.9 + number) * 6, z + Math.cos(a) * one.radius);
      place.rotation.set(0, a + (one.speed > 0 ? Math.PI / 2 : -Math.PI / 2), Math.sin(a * 3) * 0.2);
      place.scale.setScalar(one.size);
      place.updateMatrix();
      mesh.setMatrixAt(number, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}

// jagged white forks from the cloud to the ground
export function buildBolts(random) {
  const material = new THREE.MeshBasicMaterial({color: new THREE.Color(0.8, 1, 0.92).multiplyScalar(6), fog: false, side: THREE.DoubleSide});
  const list = Array.from({length: 6}, () => {
    const pointList = [];
    const branch = (x, y, wide, steps, drift) => {
      for (let step = 0; step < steps && y > 0; step += 1) {
        const nextX = x + (random() - 0.5 + drift) * 46, nextY = y - 26 - random() * 22;
        const next = wide * 0.9;
        pointList.push(x - wide, y, 0, x + wide, y, 0, nextX + next, nextY, 0, x - wide, y, 0, nextX + next, nextY, 0, nextX - next, nextY, 0);
        if (steps > 8 && random() < 0.22) branch(nextX, nextY, next * 0.5, 5, random() < 0.5 ? -0.7 : 0.7);
        x = nextX;
        y = nextY;
        wide = next;
      }
    };
    branch(0, 560, 3.2, 20, 0);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(pointList, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    return mesh;
  });

  return list;
}

// the far army as points of light
export function buildFarLights(spotList, random) {
  const position = [], colour = [];
  for (const {x, z} of spotList) {
    position.push(x + (random() - 0.5) * 6, 12 + random() * 4, z);
    colour.push(...(random() < 0.8 ? [2.6, 0.16, 0.05] : [2.8, 1.4, 0.35]));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({size: 2.6, sizeAttenuation: false, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false,
                                                                    transparent: true, fog: false}));
  points.frustumCulled = false;

  return points;
}
