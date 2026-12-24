// Two of the things that happen only at the song's peaks: `uproot` (a root takes a tower by its foot and lifts it into the sky) and
// `carpet` (the street itself curls up like a carpet and a field of flowers lies under it). Each is a formula of its own share 0 to 1.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildBlossom, buildClump} from "./concrete-city.js";
import {buildBark, limbShape} from "./concrete-growth.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
// How high the tower's foot is carried
const LIFT = 34;

// One great leaf, 1 long along +z from its stalk: pointed, cupped, a pale midrib with side veins painted into its corners
function buildGreatLeaf() {
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 32).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const places = geometry.attributes.position;
  const colours = [];
  for (let number = 0; number < places.count; number += 1) {
    const x = places.getX(number) * 2, z = places.getZ(number);
    const half = Math.sin(Math.PI * clamp(z * 0.9 + 0.05)) ** 0.8 * (1 - z * 0.35) * 0.42 * (1 + 0.05 * Math.sin(z * 34));
    const rib = Math.exp(-((x * 9) ** 2));
    const vein = Math.exp(-(((((z * 7 - Math.abs(x) * 2.4) % 1 + 1) % 1 - 0.5) * 9) ** 2)) * (1 - Math.abs(x));
    places.setXYZ(number, x * half, x * x * 0.14 - z * z * 0.22 + rib * 0.015, z);
    const pale = clamp(rib + vein * 0.65);
    const deep = 1 - 0.35 * Math.abs(x) + 0.12 * Math.sin(z * 23 + x * 11);
    colours.push(mix(0.05, 0.3, pale) * deep, mix(0.22, 0.52, pale) * deep, mix(0.012, 0.09, pale) * deep);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The root that takes a tower out of the ground. `tower`: the city's tower, which it moves and puts back
export function buildUproot({stone, random}) {
  const group = new THREE.Group();
  const bark = buildBark(0x6a4428);
  const earth = stone.make("earth", {scale: 6, depth: 2.6});
  const concrete = stone.make("wall", {tone: 0xd8d4cc, scale: 7, depth: 1.2});
  const asphalt = stone.make("asphalt", {scale: 8, depth: 0.9});
  const add = (parent, points, thick) => {
    const limb = limbShape(points, thick, random);
    const mesh = new THREE.Mesh(limb.geometry, bark);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return {mesh, limb};
  };
  // The column: three great strands wound round each other, its top at LIFT, its foot far under the street
  const column = new THREE.Group();
  group.add(column);
  for (let strand = 0; strand < 3; strand += 1) {
    const points = Array.from({length: 15}, (_, number) => {
      const y = -16 + (number / 14) * (LIFT + 15);
      const a = (strand / 3) * Math.PI * 2 + y * 0.2 + Math.sin(number * 2.1 + strand) * 0.25;
      const out = 2.3 + Math.sin(number * 1.3 + strand * 2) * 0.6;
      return V(Math.cos(a) * out, y, Math.sin(a) * out);
    });
    add(column, points, 1.7);
  }
  // Hairs of root that trail off the column
  for (let number = 0; number < 26; number += 1) {
    const y = random() * LIFT, a = random() * 6.3;
    const from = V(Math.cos(a) * 3, y, Math.sin(a) * 3);
    add(column, [from, from.clone().add(V(Math.cos(a) * 2.5, -1 - random() * 3, Math.sin(a) * 2.5)), from.clone().add(V(Math.cos(a) * 3.5, -4 - random() * 5, Math.sin(a) * 3.5))], 0.14 + random() * 0.2);
  }
  // Its leaves, each as large as a roof, on stalks all the way up
  const leafShape = buildGreatLeaf();
  const leafSkin = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.45, side: THREE.DoubleSide, emissive: 0x0a1c02});
  const leaves = Array.from({length: 22}, (_, number) => {
    const y = 2 + (number / 22) * (LIFT - 4), a = number * 2.4;
    const stalk = add(column, [V(Math.cos(a) * 2.6, y - 2, Math.sin(a) * 2.6), V(Math.cos(a) * 4.6, y + 0.4, Math.sin(a) * 4.6), V(Math.cos(a) * 6, y + 0.2, Math.sin(a) * 6)], 0.42);
    const leaf = new THREE.Mesh(leafShape, leafSkin);
    leaf.position.set(Math.cos(a) * 5.8, y + 0.2, Math.sin(a) * 5.8);
    leaf.castShadow = leaf.receiveShadow = true;
    column.add(leaf);
    return {leaf, stalk, y, a, long: 6 + random() * 4, phase: random() * 6};
  });
  // Arms that close round the foot of the tower
  const arms = new THREE.Group();
  group.add(arms);
  for (let number = 0; number < 5; number += 1) {
    const a = (number / 5) * Math.PI * 2 + 0.4;
    add(arms, [V(Math.cos(a) * 2, -7, Math.sin(a) * 2), V(Math.cos(a) * 7.5, -3.5, Math.sin(a) * 7.5), V(Math.cos(a + 0.3) * 8.4, 2.5, Math.sin(a + 0.3) * 8.4),
               V(Math.cos(a + 0.7) * 6.8, 8 + random() * 4, Math.sin(a + 0.7) * 6.8)], 1.05);
  }

  // What comes up under the tower: the slab of its cellar with rooms open to the street, lamps burning, pipes torn off
  const cellar = new THREE.Group();
  group.add(cellar);
  const box = (parent, material, wide, high, deep, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const warm = new THREE.MeshStandardMaterial({color: 0x6a4020, emissive: 0xffa040, emissiveIntensity: 0.9, roughness: 0.9});
  const bulb = new THREE.MeshBasicMaterial({color: 0xffe2b0});
  const wood = new THREE.MeshStandardMaterial({color: 0x54301a, roughness: 0.7});
  // Two floors of cellar rooms: floors, party walls, and a lit back wall; the fronts are torn off on every side
  box(cellar, concrete, 10.4, 0.45, 10.4, 0, 0, 0);
  box(cellar, concrete, 10, 0.4, 10, 0, -2.9, 0);
  box(cellar, concrete, 9.4, 0.4, 9.4, 0, -5.7, 0);
  for (const level of [-1.45, -4.3]) {
    box(cellar, warm, 4.6, 2.5, 4.6, 0, level, 0);
    for (let side = 0; side < 4; side += 1) {
      const turn = new THREE.Group();
      turn.rotation.y = (side * Math.PI) / 2;
      cellar.add(turn);
      for (const z of [-4.8, -1.6, 1.6, 4.8]) box(turn, concrete, 2.6, 2.5, 0.3, 3.5, level, z);
      for (const z of [-3.2, 0, 3.2]) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bulb);
        lamp.position.set(3.2, level + 0.75, z + (random() - 0.5));
        turn.add(lamp);
        box(turn, wood, 0.8, 0.9 + random() * 0.6, 1.1, 2.9, level - 0.75, z + (random() - 0.5) * 1.2);
      }
    }
  }
  // Earth that still clings below, irons, and pipes that bend away
  const clod = new THREE.DodecahedronGeometry(1, 2);
  const lumpy = clod.attributes.position;
  for (let number = 0; number < lumpy.count; number += 1) {
    const x = lumpy.getX(number), y = lumpy.getY(number), z = lumpy.getZ(number);
    const bump = 1 + 0.32 * Math.sin(x * 7 + y * 3) * Math.sin(z * 6 - y * 5) + 0.12 * Math.sin(x * 19 - z * 17 + y * 13);
    lumpy.setXYZ(number, x * bump, y * bump, z * bump);
  }
  clod.computeVertexNormals();
  for (let number = 0; number < 14; number += 1) {
    const one = new THREE.Mesh(clod, earth);
    one.position.set((random() - 0.5) * 8, -6.4 - random() * 1.4, (random() - 0.5) * 8);
    one.scale.set(1.2 + random() * 1.6, 0.7 + random() * 1.3, 1.2 + random() * 1.6);
    one.rotation.set(random() * 6, random() * 6, 0);
    one.castShadow = true;
    cellar.add(one);
  }
  const irons = [];
  for (let number = 0; number < 60; number += 1) irons.push(new THREE.CylinderGeometry(0.07, 0.035, 1.5 + random() * 4, 5).translate(0, -1.6, 0).rotateZ((random() - 0.5) * 0.9).rotateX((random() - 0.5) * 0.9).translate((random() - 0.5) * 10, -5.6, (random() - 0.5) * 10));
  cellar.add(new THREE.Mesh(mergeGeometries(irons), new THREE.MeshStandardMaterial({color: 0x8a3c14, roughness: 0.6, metalness: 0.6})));
  const pipeMaterial = new THREE.MeshStandardMaterial({color: 0x4a7078, roughness: 0.3, metalness: 0.8});
  const mouths = [];
  for (let number = 0; number < 8; number += 1) {
    const a = (number / 8) * Math.PI * 2 + 0.2;
    const mouth = V(Math.cos(a) * 7.6, -8 - random() * 2.5, Math.sin(a) * 7.6);
    const curve = new THREE.CatmullRomCurve3([V(Math.cos(a) * 4, -3.4 - (number % 2) * 2.4, Math.sin(a) * 4), V(Math.cos(a) * 6.4, -4.4 - (number % 2) * 2, Math.sin(a) * 6.4), mouth]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.34, 12), pipeMaterial);
    pipe.castShadow = true;
    cellar.add(pipe);
    if (number % 2) mouths.push(mouth);
  }
  const lampLight = new THREE.PointLight(0xffb060, 0, 30, 1.3);
  lampLight.position.set(0, -3, 0);
  cellar.add(lampLight);

  // The torn ground: a deep hole, its rim of broken slabs that heave from the first moment
  const hole = new THREE.Group();
  group.add(hole);
  const pitWall = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 6, 14, 40, 6, true).translate(0, -7.05, 0), earth.clone());
  pitWall.material.side = THREE.BackSide;
  pitWall.material.onBeforeCompile = earth.onBeforeCompile;
  pitWall.material.userData = earth.userData;
  hole.add(pitWall);
  const pitFloor = new THREE.Mesh(new THREE.CircleGeometry(6.1, 40).rotateX(-Math.PI / 2).translate(0, -14, 0), earth);
  hole.add(pitFloor);
  const rim = Array.from({length: 34}, (_, number) => {
    const a = (number / 34) * Math.PI * 2 + (random() - 0.5) * 0.12;
    const slab = new THREE.Group();
    const wide = 1.3 + random() * 1.3, deep = 1.8 + random() * 2.4;
    box(slab, asphalt, deep, 0.35, wide, deep / 2, 0, 0);
    box(slab, earth, deep * 0.9, 0.5, wide * 0.9, deep / 2, -0.4, 0);
    slab.position.set(Math.cos(a) * 6.9, 0, Math.sin(a) * 6.9);
    slab.rotation.order = "YXZ";
    hole.add(slab);
    return {slab, a, high: 0.25 + random() * 0.8, late: random()};
  });
  // Bricks and stones that fall, water from the pipes, dust at the rim
  const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.55, 0.7), new THREE.MeshStandardMaterial({color: 0x74503e, roughness: 0.85}), 130);
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.6, 0), concrete, 90);
  const fallList = Array.from({length: 220}, () => ({a: random() * 6.3, out: 3 + random() * 4.6, phase: random(), size: 0.25 + random() ** 2 * 0.8}));
  const water = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 5), new THREE.MeshStandardMaterial({color: 0xbfe0ff, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.75, emissive: 0x1c3048}), mouths.length * 70);
  for (const mesh of [bricks, stones, water]) {
    mesh.frustumCulled = false;
    mesh.castShadow = mesh !== water;
    group.add(mesh);
  }
  const colour = new THREE.Color();
  const puffs = new THREE.InstancedMesh(buildClump(random, 3), new THREE.MeshStandardMaterial({color: 0x9a948a, roughness: 1, transparent: true, opacity: 0.22, depthWrite: false}), 90);
  puffs.frustumCulled = false;
  group.add(puffs);
  for (let number = 0; number < 90; number += 1) puffs.setColorAt(number, colour.setScalar(0.7 + random() * 0.5));

  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), at = V(0, 0, 0), size = V(1, 1, 1);
  // `u`: the ground bursts at once and the tower shudders; from 0.12 to 0.8 it is carried up, then it hangs and slowly turns
  group.show = (t, u, beat, tower) => {
    const rise = smooth(0.1, 0.82, u);
    const jerk = smooth(0, 0.07, u) * 1.6;
    const lift = jerk + rise * LIFT + Math.sin(t * 1.3) * 0.3 * rise;
    const shudder = (1 - smooth(0.1, 0.3, u)) * smooth(0, 0.02, u);
    const spin = rise * 0.34 * tower.side;
    tower.group.position.set(tower.x + Math.sin(t * 31) * 0.22 * shudder, lift + 6, tower.z + Math.sin(t * 27) * 0.18 * shudder);
    tower.group.rotation.set(Math.sin(t * 0.9) * 0.02 * rise, (tower.side > 0 ? Math.PI : 0) + spin, tower.side * rise * 0.09, "YXZ");
    group.position.set(tower.x, 0, tower.z);
    cellar.position.y = lift + 6;
    cellar.rotation.copy(tower.group.rotation);
    // The column grows out of the hole as it pushes
    column.position.y = lift + 1 - LIFT;
    arms.position.y = lift + 4;
    arms.rotation.y = spin;
    arms.scale.setScalar(mix(0.85, 1, smooth(0, 0.2, u)));
    for (const one of leaves) {
      const open = smooth(0.02, 0.25, u - (1 - one.y / LIFT) * 0.1);
      one.leaf.visible = one.stalk.mesh.visible = open > 0;
      one.leaf.scale.setScalar(one.long * (0.2 + 0.8 * open) * (1 + beat * 0.04));
      one.leaf.rotation.set(mix(-1.2, 0.12, open) + Math.sin(t * 1.2 + one.phase) * 0.05, Math.PI / 2 - one.a, Math.sin(t * 0.9 + one.phase) * 0.08, "YXZ");
    }
    lampLight.intensity = 60 * smooth(0, 0.2, u) * (1 + beat * 0.5);
    for (const {slab, a, high, late} of rim) {
      const up = smooth(late * 0.08, late * 0.08 + 0.06, u);
      slab.position.y = Math.sin(Math.PI * clamp(up)) * 1.2 + up * high * 0.4;
      slab.rotation.set(0, -a, up * (0.25 + high * 0.55) + Math.sin(t * 17 + a * 5) * 0.03 * shudder);
    }
    fallList.forEach((one, number) => {
      const isBrick = number < 130;
      const mesh = isBrick ? bricks : stones, place = isBrick ? number : number - 130;
      const age = (t * 0.42 + one.phase) % 1;
      const top = lift - 1;
      const y = top - (top + 9) * age * age;
      at.set(Math.cos(one.a) * (one.out + age * 1.6), y, Math.sin(one.a) * (one.out + age * 1.6));
      turn.setFromEuler(euler.set(t * 3 * one.phase, one.phase * 6, t * 2, "XYZ"));
      mesh.setMatrixAt(place, u > 0.01 ? matrix.compose(at, turn, size.setScalar(one.size)) : hidden);
    });
    mouths.forEach((mouth, pipe) => {
      for (let number = 0; number < 70; number += 1) {
        const age = (t * 0.9 + number / 70) % 1;
        const top = lift + 6 + mouth.y;
        at.set(mouth.x * (1 + age * 0.4) + Math.sin(number * 7.3) * age * 0.7, top - age * age * 26 - age * 2, mouth.z * (1 + age * 0.4) + Math.cos(number * 5.1) * age * 0.7);
        water.setMatrixAt(pipe * 70 + number, u > 0.12 && at.y > -12 ? matrix.compose(at, turn.identity(), size.set(1 + age, 2.6 - age, 1 + age)) : hidden);
      }
    });
    for (let number = 0; number < 90; number += 1) {
      const a = number * 2.4, age = (t * 0.5 + number * 0.137) % 1;
      const out = 6.5 + (number % 5) * 0.8 + age * 4;
      at.set(Math.cos(a) * out, age * (3 + (number % 7) * 0.6), Math.sin(a) * out);
      const much = u > 0.005 ? (1 - smooth(0.55, 0.9, u)) * (1 - age) : 0;
      puffs.setMatrixAt(number, much > 0.02 ? matrix.compose(at, turn.setFromEuler(euler.set(a, age * 2, number, "XYZ")), size.setScalar((1.2 + age * 3.4) * much)) : hidden);
    }
    for (const mesh of [bricks, stones, water, puffs]) mesh.instanceMatrix.needsUpdate = true;
    return {lift: lift + 6, rise, shake: (1 - smooth(0.12, 0.35, u)) * 0.45 + 0.05};
  };
  return group;
}

// A car worth looking at: a painted body, a glass house with its roof, four wheels with bright hubs, lamps front and back
function buildCar(materials, paint) {
  const car = new THREE.Group();
  const side = (points, depth, bevel) => {
    const shape = new THREE.Shape();
    shape.moveTo(...points[0]);
    for (const step of points.slice(1)) step.length === 2 ? shape.lineTo(...step) : shape.quadraticCurveTo(...step);
    return new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14}).translate(0, 0, -depth / 2).rotateY(Math.PI / 2);
  };
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    car.add(mesh);
  };
  add(side([[-2.2, 0.5], [-2.28, 0.95], [-2.2, 1.28, -1.7, 1.32], [1.1, 1.3], [2.15, 1.22, 2.28, 0.9], [2.24, 0.5], [1.95, 0.42], [1.45, 0.98, 0.95, 0.42], [-0.95, 0.42], [-1.45, 0.98, -1.95, 0.42]], 1.6, 0.14), paint);
  add(side([[-1.35, 1.3], [-0.75, 1.98, -0.3, 2.02], [0.45, 2], [0.8, 1.95, 1.3, 1.32]], 1.46, 0.07), materials.glass);
  add(side([[-0.78, 1.93], [-0.55, 2.1, -0.2, 2.12], [0.4, 2.1], [0.65, 2.06, 0.74, 1.93]], 1.5, 0.05), paint);
  for (const z of [-0.45, 0.45]) add(new THREE.BoxGeometry(1.64, 0.66, 0.09), paint, 0, 1.66, z - 0.05);
  for (const x of [-0.88, 0.88]) for (const z of [-1.45, 1.45]) {
    add(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 28).rotateZ(Math.PI / 2), materials.tyre, x, 0.46, z);
    add(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 18).rotateZ(Math.PI / 2), materials.chrome, x, 0.46, z);
  }
  // Arches over the wheels, the lines of the doors, their handles and a mirror on each side
  for (const x of [-0.95, 0.95]) {
    for (const z of [-1.45, 1.45]) add(new THREE.TorusGeometry(0.55, 0.07, 8, 24, Math.PI).rotateY(Math.PI / 2), materials.trim, x, 0.47, z);
    for (const z of [-0.85, 0.12, 1.02]) add(new THREE.BoxGeometry(0.02, 0.78, 0.035), materials.trim, x, 0.86, z);
    add(new THREE.BoxGeometry(0.02, 0.03, 1.87), materials.trim, x, 0.5, 0.08);
    for (const z of [-0.12, 0.78]) add(new THREE.BoxGeometry(0.05, 0.06, 0.2), materials.chrome, x, 1.1, z);
    add(new THREE.SphereGeometry(0.14, 12, 8).scale(0.9, 0.75, 0.6), materials.trim, x * 1.12, 1.42, -1.02);
  }
  for (const x of [-0.55, 0.55]) {
    add(new THREE.BoxGeometry(0.34, 0.18, 0.08), materials.head, x, 0.95, -2.38);
    add(new THREE.BoxGeometry(0.34, 0.14, 0.08), materials.tail, x, 0.98, 2.4);
  }
  add(new THREE.BoxGeometry(1.8, 0.2, 0.2), materials.chrome, 0, 0.6, -2.34);
  add(new THREE.BoxGeometry(1.8, 0.2, 0.2), materials.chrome, 0, 0.6, 2.36);
  return car;
}

// The street curls up like a carpet from the eye's end to the horizon, and under it lies a field of flowers
export function buildCarpet({stone, random}) {
  const group = new THREE.Group();
  // Only the carriageway rolls, so the eye can stand beside an end of the roll; the walks stay. It starts far behind,
  // so the roll has its four turns from the first second
  const HALF = 6, START = 110, END = -96, CORE = 0.5, THICK = 0.8;
  // How far out from the axle lies the spot that was rolled up after `s` of street, and how far round it has gone
  const radiusAt = (s) => Math.sqrt(CORE * CORE + (s * THICK) / Math.PI);
  const angleAt = (s) => (2 * Math.PI * (radiusAt(s) - CORE)) / THICK;
  // Where the spot of the street at `z`, `y` high, lies when the roll has come to `edge`. `turned`: how far round its surface faces
  const bend = (z, y, edge, out) => {
    if (z <= edge) {
      out.z = z;
      out.y = y;
      out.turned = 0;
      return out;
    }
    const s = START - Math.min(z, START), whole = START - edge;
    const turned = angleAt(whole) - angleAt(s);
    const radius = radiusAt(s) - y;
    out.z = edge + Math.sin(turned) * radius;
    out.y = radiusAt(whole) - Math.cos(turned) * radius;
    out.turned = turned;
    return out;
  };

  // 1. The street's own layers, each a sheet cut finely along its way
  const sheets = [];
  const LONG = START - END;
  const sheet = (material, wide, x, y, {from = END, to = START, rows = 420} = {}) => {
    const geometry = new THREE.PlaneGeometry(wide, to - from, Math.max(1, Math.round(wide / 1.2)), Math.max(1, Math.round((rows * (to - from)) / LONG))).rotateX(-Math.PI / 2).translate(x, y, (from + to) / 2);
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    sheets.push({mesh, rest: geometry.attributes.position.array.slice()});
  };
  const asphalt = stone.make("asphalt", {scale: 8, depth: 0.9, rough: 0.55});
  const walk = stone.make("slab", {tone: 0xd9d4cc, scale: 5});
  const paint = stone.make("slab", {tone: 0xfff8e4, scale: 3});
  const kerb = stone.make("wall", {tone: 0xe8e4da, scale: 4});
  sheet(asphalt, HALF * 2, 0, 0, {rows: 640});
  for (const x of [-5.75, 5.75]) sheet(kerb, 0.4, x, 0.12, {rows: 640});
  for (const x of [-0.22, 0.22]) sheet(paint, 0.24, x, 0.03, {rows: 640});
  for (let z = END + 4; z < START - 4; z += 7) for (const x of [-3, 3]) sheet(paint, 0.24, x, 0.03, {from: z, to: z + 3.2, rows: 640});
  // The crossings, as broad stripes
  for (const middle of [12, -12, -58]) for (let x = -5; x <= 5.1; x += 1.25) sheet(paint, 0.7, x, 0.04, {from: middle - 2.2, to: middle + 2.2, rows: 640});
  // The street lies on the outside of the roll as well, so the great curl is read as the street itself and never as a drum of soil
  sheet(asphalt, HALF * 2, 0, -0.76, {rows: 640});
  for (const x of [-0.22, 0.22]) sheet(paint, 0.24, x, -0.78, {rows: 640});
  for (let z = END + 4; z < START - 4; z += 7) for (const x of [-3, 3]) sheet(paint, 0.24, x, -0.78, {from: z, to: z + 3.2, rows: 640});
  for (const middle of [96, 70, 44, 12, -12, -34, -58, -80]) for (let x = -5; x <= 5.1; x += 1.25) sheet(paint, 0.7, x, -0.79, {from: middle - 2.2, to: middle + 2.2, rows: 640});
  // The walks, solid down to the meadow under the street
  for (const x of [-9.65, 9.65]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(7, 1.8, START - END), walk);
    bank.position.set(x, -0.6, (START + END) / 2);
    bank.receiveShadow = true;
    group.add(bank);
    // Its kerb and the joints between its slabs, so the walk is no blank band
    const groove = new THREE.MeshStandardMaterial({color: 0x34322e, roughness: 1});
    const inner = x - Math.sign(x) * 3.5;
    const joints = new THREE.InstancedMesh(new THREE.BoxGeometry(7, 0.02, 0.06), groove, 70);
    for (let number = 0; number < 70; number += 1) joints.setMatrixAt(number, new THREE.Matrix4().makeTranslation(x, 0.3, END + number * 2.9));
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, START - END), kerb);
    rim.position.set(inner + Math.sign(x) * 0.22, 0.33, (START + END) / 2);
    group.add(joints, rim);
  }

  // 2. The cut edges at both sides of the roll: asphalt, gravel and earth, layer by layer round and round
  const TURNS = 1100;
  // Each layer is solid to the next one: a light edge, black asphalt, pale gravel. So the end of the roll is one clean spiral
  const bands = [[0.02, -0.16, stone.make("slab", {tone: 0xffffff, scale: 3, depth: 0})], [-0.16, -0.4, stone.make("asphalt", {tone: 0x8a8a94, scale: 3, depth: 0, wet: false})],
                 [-0.4, -0.79, stone.make("earth", {tone: 0xe8d4b0, scale: 2.5, depth: 0})]];
  // The pale layers give a little light of their own, or the spiral drowns in the night
  for (const [index, glow] of [[0, 0x3a362c], [2, 0x241c10]]) bands[index][2].emissive.set(glow);
  const edges = [-HALF, HALF].flatMap((x) => bands.map(([top, low, material]) => {
    material.side = THREE.DoubleSide;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((TURNS + 1) * 6), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array((TURNS + 1) * 6).map((_, number) => (number % 3 === 0 ? Math.sign(x) : 0)), 3));
    // Each end faces outward, or it is lit from inside and stands black
    const corners = x > 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3];
    geometry.setIndex(Array.from({length: TURNS}, (_, n) => corners.map((corner) => n * 2 + corner)).flat());
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, x, top, low};
  }));
  // 3. What stands on the street: cars that slide and fall off it
  const materials = {
    glass: new THREE.MeshStandardMaterial({color: 0x141e2c, roughness: 0.02, metalness: 1, envMapIntensity: 2.6}), trim: new THREE.MeshStandardMaterial({color: 0x17171a, roughness: 0.6}), tyre: new THREE.MeshStandardMaterial({color: 0x0e0e10, roughness: 0.75}),
    chrome: new THREE.MeshStandardMaterial({color: 0xd8dce0, roughness: 0.16, metalness: 1}), head: new THREE.MeshStandardMaterial({color: 0x403828, emissive: 0xfff0c8, emissiveIntensity: 2}),
    tail: new THREE.MeshStandardMaterial({color: 0x300804, emissive: 0xff2410, emissiveIntensity: 1.6}),
  };
  // Old paint of quiet colours, with road dust up its flanks and in blotches
  const paints = [0x35606a, 0xa8864a, 0x7a3830, 0xb4b2aa, 0x3c4a62].map((tone) => {
    const paint = new THREE.MeshPhysicalMaterial({color: tone, roughness: 0.3, metalness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.15});
    paint.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBody;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBody = position;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vBody;")
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float blot = sin(vBody.x * 7.0 + sin(vBody.z * 5.0) * 2.0) * sin(vBody.z * 9.0 + sin(vBody.y * 11.0) * 2.0) * 0.5 + 0.5;
        float dust = clamp(smoothstep(1.15, 0.45, vBody.y) * 0.75 + blot * 0.08, 0.0, 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.21, 0.15), dust);
        roughnessFactor = mix(roughnessFactor, 0.95, dust);`);
    };
    return paint;
  });
  const cars = Array.from({length: 16}, (_, number) => {
    const car = buildCar(materials, paints[number % 5]);
    group.add(car);
    const isLeft = number % 2;
    return {car, x: (isLeft ? -1 : 1) * (random() < 0.7 ? 4.2 : 1.7) + (random() - 0.5) * 0.3, z: 38 - number * 7.8 - random() * 3, isLeft, spin: random() - 0.5, far: 1 + random() * 4};
  });

  // 4. The field under it: flowers on stems among leaves, tall and low, near and to the horizon
  const field = new THREE.Group();
  field.position.y = -1.1;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 460).rotateX(-Math.PI / 2).translate(0, -0.2, -60), new THREE.MeshStandardMaterial({color: 0x1a300a, roughness: 1}));
  ground.receiveShadow = true;
  field.add(ground);
  const COUNT = 7000, NEAR = 4200;
  const petals = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide});
  petals.onBeforeCompile = (shader) => {
    shader.uniforms.ownLight = petals.userData.ownLight;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float ownLight;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ownLight;");
  };
  petals.userData.ownLight = {value: 0.05};
  const blooms = new THREE.InstancedMesh(buildBlossom(3), petals, COUNT);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.055, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0x3c6418, roughness: 0.7}), NEAR);
  const leaves = new THREE.InstancedMesh(buildClump(random, 14), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.65, side: THREE.DoubleSide}), COUNT);
  const colour = new THREE.Color();
  const HUES = [[0.91, 0.85, 0.46], [0.07, 0.95, 0.46], [0.77, 0.7, 0.5], [0.99, 0.9, 0.42], [0.13, 0.95, 0.5]];
  const spots = Array.from({length: COUNT}, (_, number) => {
    const near = number < NEAR;
    // Near ones fill the strip under the carriageway thickly; far ones stand beyond the walks
    const across = (random() - 0.5) * 320;
    const x = near ? (random() - 0.5) * 11.4 : Math.abs(across) < 13.6 ? across + Math.sign(across) * 13.6 : across;
    const z = near ? 100 - random() * 196 : 40 - random() * 300;
    // Flowers of one colour stand in broad drifts
    const hue = HUES[Math.abs(Math.floor(Math.sin(x * 0.17 + 2) * 2.4 + Math.sin(z * 0.11) * 2.4 + 5)) % 5];
    blooms.setColorAt(number, colour.setHSL(hue[0] + (random() - 0.5) * 0.03, hue[1], hue[2] + random() * 0.1));
    leaves.setColorAt(number, colour.setHSL(0.23 + random() * 0.1, 0.8, 0.13 + random() * 0.2));
    return {x, z, high: 0.6 + random() ** 1.6 * 3, size: (near ? 0.34 : 1.4) + random() * (near ? 0.7 : 1.6), turn: random() * 6, lean: (random() - 0.5) * 0.35};
  });
  for (const mesh of [blooms, stems, leaves]) {
    mesh.frustumCulled = false;
    // Thousands of blossoms in the shadow map cost a third of the frame; their leaves and stems cast enough
    mesh.castShadow = mesh !== blooms;
    mesh.receiveShadow = true;
    field.add(mesh);
  }
  group.add(field);
  const moon = new THREE.PointLight(0xffd8b0, 0, 100, 1.1);
  group.add(moon);

  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), at = V(0, 0, 0), size = V(1, 1, 1);
  const spot = {y: 0, z: 0, turned: 0};
  // `u`: 0..0.08 it tears loose and rears up, to 0.86 it rolls from near to far, then the field stands open
  // `eyeSide`: -1 or 1, the side the eye comes from
  group.show = (t, u, beat, eyeSide) => {
    const roll = smooth(0, 1, clamp((u - 0.02) / 0.86)) * 0.6 + clamp((u - 0.02) / 0.86) * 0.4;
    const edge = mix(52, -90, roll);
    const loose = smooth(0, 0.08, u) * (1 - smooth(0.1, 0.3, u));
    // The roll lies at a slant across the street, so one spiral end faces the eye before it and the other one after it
    const skew = -eyeSide * 0.45;
    const edgeAt = (x) => edge + skew * Math.max(-HALF, Math.min(HALF, x));
    for (const {mesh, rest} of sheets) {
      const places = mesh.geometry.attributes.position;
      for (let number = 0; number < places.count; number += 1) {
        const x = rest[number * 3], z = rest[number * 3 + 2];
        bend(z, rest[number * 3 + 1], edgeAt(x), spot);
        // Only the flat road shivers as it tears loose: a shivering roll would break its spiral
        const shiver = z < edgeAt(x) - 2 ? loose * Math.max(0, Math.sin(x * 0.7 + z * 0.5 + t * 13)) * 0.2 : 0;
        places.setXYZ(number, x, spot.y + shiver, spot.z);
      }
      places.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    for (const {mesh, x, top, low} of edges) {
      const places = mesh.geometry.attributes.position;
      const side = edgeAt(x);
      for (let number = 0; number <= TURNS; number += 1) {
        const s = (number / TURNS) * (START - side);
        const z = START - s;
        places.setXYZ(number * 2, x, bend(z, top, side, spot).y, spot.z);
        places.setXYZ(number * 2 + 1, x, bend(z, low, side, spot).y, spot.z);
      }
      places.needsUpdate = true;
    }
    for (const one of cars) {
      // How much street has rolled past the car's place: at first it rides up, then it slides off and tumbles down
      const past = one.z - edgeAt(one.x);
      const ride = Math.min(past, 3.2);
      bend(edgeAt(one.x) + ride, 0.02, edgeAt(one.x), spot);
      const fall = smooth(2.4, 14, past);
      one.car.position.set(one.x * (1 + fall * 0.25), mix(past > 0 ? spot.y : 0.02, -0.75, fall * fall), mix(past > 0 ? spot.z : one.z, one.z - one.far, fall));
      one.car.rotation.set(past > 0 ? -spot.turned * (1 - fall) + fall * Math.PI * 2 * (one.isLeft ? 1 : 0) : 0, (one.isLeft ? Math.PI : 0) + one.spin * fall * 2, Math.sin(Math.PI * fall) * one.spin * 2 + fall * one.spin * 0.3, "YXZ");
      if (one.isLeft) one.car.rotation.x = -one.car.rotation.x;
    }
    spots.forEach((one, number) => {
      // Each opens once the street has left its place, and jumps on the beat
      const open = smooth(1.5, 8, one.z - edgeAt(one.x) + (Math.abs(one.x) > 13 ? 40 * roll : 0));
      if (open <= 0.01) {
        blooms.setMatrixAt(number, hidden);
        leaves.setMatrixAt(number, hidden);
        if (number < NEAR) stems.setMatrixAt(number, hidden);
        return;
      }
      const high = one.high * open * (1 + beat * 0.08);
      const sway = one.lean + Math.sin(t * 1.4 + one.turn) * 0.07;
      turn.setFromEuler(euler.set(sway, 0, sway * 0.6, "XYZ"));
      if (number < NEAR) stems.setMatrixAt(number, matrix.compose(at.set(one.x, 0, one.z), turn, size.set(1, high, 1)));
      at.set(0, high, 0).applyQuaternion(turn);
      at.x += one.x;
      at.z += one.z;
      turn.setFromEuler(euler.set(-1.3 + sway, one.turn, 0, "YXZ"));
      blooms.setMatrixAt(number, matrix.compose(at, turn, size.setScalar(one.size * open * (1 + beat * 0.14))));
      turn.setFromEuler(euler.set(0, one.turn, 0, "XYZ"));
      leaves.setMatrixAt(number, matrix.compose(at.set(one.x, 0.15, one.z), turn, size.setScalar((0.5 + one.size) * 1.1 * open)));
    });
    for (const mesh of [blooms, stems, leaves]) mesh.instanceMatrix.needsUpdate = true;
    petals.userData.ownLight.value = 0.05 + beat * 0.07;
    // A warm light rides beside the roll, so its turns are read
    // Low and in the middle of the street: near a bridge or a wall it burns a white spot on it
    moon.position.set(eyeSide * 5, 10, edge - 12);
    // Gone once the eye is past the roll: from behind it would only stand as white orbs in the window glass
    moon.intensity = 75 * (1 - smooth(0.42, 0.55, u));
    return {edge, radius: radiusAt(START - edge), shake: u < 0.86 ? 0.07 + loose * 0.2 : 0};
  };
  return group;
}
