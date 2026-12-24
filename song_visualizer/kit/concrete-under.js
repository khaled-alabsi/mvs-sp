// The ground seen cut open: layers of earth and rubble, the paving on top, pipes, old foundations, a tunnel with a train that lights
// its walls, and roots as thick as buses that swell with the low bands, a slow light running through them.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildBark, limbShape} from "./concrete-growth.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TUNNEL = {floor: -19, high: 6.4, deep: 9};

export function buildUnder({stone, random}) {
  const group = new THREE.Group();
  const soil = stone.make("earth", {scale: 9, depth: 2.6, rough: 1});
  const clay = stone.make("earth", {tone: 0xd9a070, scale: 6, depth: 2.2, rough: 1});
  const rock = stone.make("earth", {tone: 0x8a90a0, scale: 12, depth: 3, rough: 0.9});
  const rubble = stone.make("slab", {tone: 0xc0b4a4, scale: 3, depth: 2});
  const concrete = stone.make("wall", {tone: 0xd8d2c6, scale: 7, depth: 1.2});
  const asphalt = stone.make("asphalt", {scale: 8});
  const rust = new THREE.MeshStandardMaterial({color: 0x9a4a1c, roughness: 0.55, metalness: 0.6});
  const lead = new THREE.MeshStandardMaterial({color: 0x46525a, roughness: 0.4, metalness: 0.75});
  const blue = new THREE.MeshStandardMaterial({color: 0x1c6a70, roughness: 0.45, metalness: 0.5});
  const add = (geometry, material, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // A layer of the section: a face whose top and bottom edges wander, and a front that bulges
  const layer = (material, top, bottom, front) => {
    const geometry = new THREE.BoxGeometry(84, top - bottom, 3, 120, 8, 1);
    const places = geometry.attributes.position;
    for (let number = 0; number < places.count; number += 1) {
      const x = places.getX(number), y = places.getY(number), z = places.getZ(number);
      const share = y / (top - bottom) + 0.5;
      const wander = Math.sin(x * 0.21 + top) * 0.7 + Math.sin(x * 0.67 + bottom * 3) * 0.35 + Math.sin(x * 2.3 + top * 7) * 0.12;
      places.setXYZ(number, x, y + wander * (share > 0.9 || share < 0.1 ? 1 : 0.3), z > 0 ? z + Math.sin(x * 0.9 + y * 1.7) * 0.35 + Math.sin(x * 3.1 - y * 4.3) * 0.16 : z);
    }
    geometry.computeVertexNormals();
    add(geometry.translate(0, (top + bottom) / 2, front - 1.5), material);
  };
  layer(rubble, -0.6, -2.6, -2.2);
  layer(clay, -2.4, -6.5, -2.7);
  layer(soil, -6.3, TUNNEL.floor + TUNNEL.high + 0.5, -3);
  layer(soil, TUNNEL.floor - 0.6, -27, -2.4);
  layer(rock, -26.6, -40, -2.8);
  // Earth behind every gap of the section, and in the dark at both its ends too, so no sky shows under the street
  add(new THREE.BoxGeometry(84, 39, 0.6).translate(0, -20.1, -12.6), soil, false);
  for (const side of [-1, 1]) add(new THREE.BoxGeometry(1, TUNNEL.high + 2, 12).translate(side * 41.4, TUNNEL.floor + TUNNEL.high / 2, -6.4), soil, false);
  const endList = [-1, 1].map((side) => add(new THREE.BoxGeometry(1, 40, 44).translate(side * 34, -20.6, 9), soil, false));
  // The paving above, seen at its broken edge
  add(new THREE.BoxGeometry(84, 0.6, 12).translate(0, -0.3, -6), asphalt);
  add(new THREE.BoxGeometry(84, 0.5, 0.4).translate(0, -0.85, 0.1), concrete);
  // Stones of all sizes held in the earth
  const pebble = new THREE.DodecahedronGeometry(1, 0);
  const stones = [];
  for (let number = 0; number < 240; number += 1) {
    const y = -1.5 - random() * 33;
    if (y < TUNNEL.floor + TUNNEL.high + 0.6 && y > TUNNEL.floor - 0.8) continue;
    const size = 0.15 + random() ** 3 * 1.3;
    stones.push(pebble.clone().scale(size * (1 + random()), size * 0.7, size * 0.6).rotateZ(random() * 3).translate((random() - 0.5) * 62, y, -2.5 + random() * 0.3));
  }
  add(mergeGeometries(stones), rubble);

  // Old foundations: broken piers that hang down from the street, with their irons
  const irons = [];
  for (const [x, deep, wide] of [[-22, 9, 3.4], [-6, 5.5, 2.4], [15, 10, 3], [28, 6, 4]]) {
    add(new THREE.BoxGeometry(wide, deep, 2.4, 3, 6, 1).translate(x, -0.6 - deep / 2, -1.9), concrete);
    add(new THREE.BoxGeometry(wide + 1.8, 1.1, 3).translate(x, -0.6 - deep, -1.8), concrete);
    for (let number = 0; number < 5; number += 1) irons.push(new THREE.CylinderGeometry(0.06, 0.06, 1 + random() * 2, 5).rotateZ((random() - 0.5) * 0.9).translate(x + (random() - 0.5) * wide, -1.6 - deep - random() * 0.6, -0.8));
  }
  add(mergeGeometries(irons), rust);
  // Pipes with their collars, one across and some that turn up to the street
  const pipe = (material, points, thick) => {
    const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.08);
    add(new THREE.TubeGeometry(curve, 90, thick, 14), material);
    for (let s = 0.04; s < 1; s += 0.11) {
      const collar = add(new THREE.TorusGeometry(thick * 1.08, thick * 0.2, 8, 20), lead);
      collar.position.copy(curve.getPointAt(s));
      collar.quaternion.setFromUnitVectors(V(0, 0, 1), curve.getTangentAt(s));
    }
  };
  pipe(rust, [V(-42, -4.2, -1.4), V(-14, -4.2, -1.4), V(-12, -7, -1.4), V(8, -7, -1.4), V(10, -4.8, -1.4), V(42, -4.8, -1.4)], 0.55);
  pipe(blue, [V(-42, -9.6, -1.6), V(2, -9.6, -1.6), V(4, -8, -1.6), V(4, -0.6, -1.6)], 0.4);
  pipe(lead, [V(-42, -24, -1), V(42, -22.6, -1)], 1.1);
  pipe(rust, [V(22, -0.6, -1.1), V(22, -11, -1.1), V(42, -11.4, -1.1)], 0.32);

  // The tunnel: a ribbed shaft of concrete, open towards the eye, with rails
  add(new THREE.BoxGeometry(84, TUNNEL.high + 1, 0.8).translate(0, TUNNEL.floor + TUNNEL.high / 2, -TUNNEL.deep), concrete);
  add(new THREE.BoxGeometry(84, 0.7, TUNNEL.deep).translate(0, TUNNEL.floor - 0.35, -TUNNEL.deep / 2), concrete);
  add(new THREE.BoxGeometry(84, 0.9, TUNNEL.deep - 1.6).translate(0, TUNNEL.floor + TUNNEL.high + 0.45, -TUNNEL.deep / 2 - 0.8), concrete);
  const ribs = [];
  for (let x = -40; x <= 40; x += 4.6) {
    ribs.push(new THREE.BoxGeometry(0.6, TUNNEL.high, 0.6).translate(x, TUNNEL.floor + TUNNEL.high / 2, -TUNNEL.deep + 0.6),
              new THREE.BoxGeometry(0.6, 0.6, TUNNEL.deep - 1.4).translate(x, TUNNEL.floor + TUNNEL.high - 0.2, -TUNNEL.deep / 2 - 0.7));
  }
  add(mergeGeometries(ribs), concrete);
  add(mergeGeometries([-2.6, -4.6].map((z) => new THREE.BoxGeometry(84, 0.16, 0.14).translate(0, TUNNEL.floor + 0.2, z))), lead);
  // The train: rounded cars with rows of warm windows
  const train = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({color: 0xb8321c, roughness: 0.32, metalness: 0.5});
  const pane = new THREE.MeshStandardMaterial({color: 0x201408, emissive: 0xffc468, emissiveIntensity: 2.2});
  const roof = new THREE.Shape();
  roof.moveTo(-1.35, 0).lineTo(-1.4, 2.6).quadraticCurveTo(-1.3, 3.5, 0, 3.6).quadraticCurveTo(1.3, 3.5, 1.4, 2.6).lineTo(1.35, 0).closePath();
  const shell = new THREE.ExtrudeGeometry(roof, {depth: 9.6, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.3, bevelSegments: 3}).translate(0, 0, -4.8).rotateY(Math.PI / 2);
  for (let car = 0; car < 4; car += 1) {
    const one = new THREE.Group();
    one.add(new THREE.Mesh(shell, paint));
    for (let window = -3.6; window <= 3.7; window += 1.2) {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1, 0.1), pane);
      glass.position.set(window, 2, 1.56);
      one.add(glass);
    }
    for (const x of [-3.4, -2.2, 2.2, 3.4]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16).rotateX(Math.PI / 2), lead);
      wheel.position.set(x, 0, 1.1);
      one.add(wheel);
    }
    one.position.x = car * 10.7;
    train.add(one);
  }
  train.position.set(0, TUNNEL.floor + 0.7, -3.6);
  group.add(train);
  const trainLight = new THREE.PointLight(0xffb060, 0, 26, 1.3);
  const sapLight = new THREE.PointLight(0xff7a20, 0, 30, 1.4);
  group.add(trainLight, sapLight);

  // The roots: sixteen of them side by side from the street down through everything, each with a low band of its own
  const bark = buildBark(0x6a4428);
  const roots = [];
  for (let number = 0; number < 10; number += 1) {
    const x = -28 + number * 6.2 + (random() - 0.5) * 1.6;
    const long = 9 + random() * 20;
    const front = -0.9 + random() * 1.3 - (long > 13 ? 0 : 0.2);
    const points = [V(0, 0.6, -1)];
    let drift = 0;
    for (let y = -long / 5; y > -long - 0.1; y -= long / 5) {
      drift += (random() - 0.5) * 3;
      points.push(V(drift, y, front + (random() - 0.5)));
    }
    const root = new THREE.Group();
    root.position.x = x;
    const limb = limbShape(points, 0.35 + random() * 0.8 + (number % 5 === 2 ? 0.9 : 0), random);
    const meshes = [new THREE.Mesh(limb.geometry, bark)];
    // Thinner roots off its side
    for (let branch = 0; branch < 2; branch += 1) {
      const from = limb.curve.getPointAt(0.3 + branch * 0.3);
      const way = branch % 2 ? 1 : -1;
      const twig = limbShape([from, from.clone().add(V(way * 1.4, -0.8 - random(), 0.3)), from.clone().add(V(way * (2 + random() * 2), -2.6 - random() * 2, 0.1))], 0.16 + random() * 0.18, random);
      meshes.push(new THREE.Mesh(twig.geometry, bark));
    }
    for (const mesh of meshes) mesh.castShadow = true;
    root.add(...meshes);
    group.add(root);
    roots.push({root, share: number / 9});
  }

  group.show = (t, {song, beat, shine, dark}) => {
    for (const {root, share} of roots) {
      const level = song.bandAt(t, share * 0.4);
      root.scale.set(1 + level * 0.5 + beat * 0.08, 1, 1 + level * 0.3);
    }
    bark.userData.uniforms.shine.value = shine + beat * 0.9;
    bark.userData.uniforms.pulse.value = t * 5.2;
    train.position.x = ((t * 19) % 150) - 90;
    trainLight.position.set(train.position.x + 16, TUNNEL.floor + 3.5, 0.6);
    trainLight.intensity = dark ? 0 : 90;
    train.visible = !dark;
    for (const end of endList) end.visible = dark;
    sapLight.position.set(Math.sin(t * 0.4) * 14, -10, 3);
    sapLight.intensity = dark ? 80 + beat * 120 : 12 + beat * 26;
  };
  group.tunnel = TUNNEL;
  return group;
}
