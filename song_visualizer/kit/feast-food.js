// The night on the plates: slices of a city that are cake, sauce that glows, crumbs.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {buildFood} from "./feast-look.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Everything of one set of food, made of materials that one list of bites can bite
export function buildPantry(bites, lamp) {
  const food = (skin, options) => buildFood(bites, skin, {lamp, ...options});
  return {
    lamp,
    cake: food("cake", {rough: 0.8, coat: 0.15, inside: 0xf0ab50}),
    // What fills a thing under its skin: its cut edge shines only faintly, so that the outer edge alone reads as the bite
    filling: food("cake", {rough: 0.85, coat: 0.05, inside: 0xc07830, glowCut: 0.12}),
    glaze: food("block", {colour: 0x3a1210, rough: 0.18, coat: 1, inside: 0xe8a04a}),
    plum: food("block", {colour: 0x2a1244, rough: 0.18, coat: 1, inside: 0xe0904a}),
    toffee: food("block", {colour: 0x8a3a0a, rough: 0.2, coat: 1, inside: 0xf0b050}),
    street: food("street", {colour: 0x24100e, rough: 0.14, coat: 1, inside: 0xd88a3a}),
    icing: food("plain", {colour: 0xfff0e4, rough: 0.3, coat: 0.9, inside: 0xf0d8b0, emissive: 0x2a1a20}),
    rose: food("plain", {colour: 0xff5a96, rough: 0.22, coat: 1, inside: 0xd03a70, emissive: 0x50102a}),
    mint: food("plain", {colour: 0x6ae0b0, rough: 0.25, coat: 1, inside: 0x3aa880, emissive: 0x0a3020}),
    cherry: food("plain", {colour: 0xc00820, rough: 0.08, coat: 1, inside: 0xd85060, emissive: 0x600410}),
    candy: food("sugar", {colour: 0xffa018, rough: 0.12, coat: 1, inside: 0xffc040, emissive: 0xd06000}),
    crumb: food("sponge", {colour: 0xd8903c, rough: 0.85, coat: 0, inside: 0xf0ab50}),
    crust: food("crust", {colour: 0x9a4a14, rough: 0.35, coat: 0.7, inside: 0xe8a860}),
    cream: food("plain", {colour: 0xfff4dc, rough: 0.55, coat: 0.4, inside: 0xf8e8c0, emissive: 0x2a1c14}),
    leaf: food("leaf", {colour: 0x2f8a2c, rough: 0.72, coat: 0.08, inside: 0x80c050, emissive: 0x061a08}),
    cheese: food("cheese", {colour: 0xffc23a, rough: 0.35, coat: 0.6, inside: 0xffd870, emissive: 0x6a3a00}),
    sauce: {pink: food("plain", {colour: 0xff1070, rough: 0.05, coat: 1, emissive: 0xc8044c, inside: 0xff5090}),
            green: food("plain", {colour: 0x20ff90, rough: 0.05, coat: 1, emissive: 0x06b060, inside: 0x60ffb0}),
            amber: food("plain", {colour: 0xffa010, rough: 0.05, coat: 1, emissive: 0xc05a00, inside: 0xffc040})},
  };
}

// Flat four-cornered faces, each turned to look towards `out`, so that the inside of a bitten thing is its back
export function buildShell(faceList) {
  const list = [];
  for (const {points, out} of faceList) {
    const [a, b, c] = points;
    const turned = V().crossVectors(V().subVectors(b, a), V().subVectors(c, a)).dot(out) < 0 ? [...points].reverse() : points;
    for (let corner = 1; corner < turned.length - 1; corner += 1) list.push(turned[0], turned[corner], turned[corner + 1]);
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(list);
  geometry.computeVertexNormals();
  return geometry;
}

function add(group, geometry, material, x = 0, y = 0, z = 0, {turnY = 0, turnX = 0, turnZ = 0, scale = null} = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(turnX, turnY, turnZ);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// Drops that run over an edge from `from` to `to`
export function addDrips(group, material, from, to, random, {every = 0.55, length = 1.5, thick = 0.2} = {}) {
  const way = V().subVectors(to, from);
  const count = Math.max(2, Math.round(way.length() / every));
  const bead = new THREE.SphereGeometry(1, 12, 8);
  add(group, new THREE.CapsuleGeometry(thick * 1.25, way.length(), 6, 10), material, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2)
    .quaternion.setFromUnitVectors(V(0, 1, 0), way.clone().normalize());
  for (let number = 0; number <= count; number += 1) {
    const spot = V().lerpVectors(from, to, number / count);
    const long = length * Math.pow(random(), 2.2) + 0.15;
    const wide = thick * (0.65 + random() * 0.5);
    add(group, new THREE.CapsuleGeometry(wide * 0.72, long, 4, 8), material, spot.x, spot.y - long / 2, spot.z);
    add(group, bead, material, spot.x, spot.y - long, spot.z, {scale: [wide, wide * 1.15, wide]});
  }
}

// One building of the town on top of a cake, standing on `y`
export function buildHouse(pantry, random, {width = 1.6, depth = 1.6, height = 2.8, roof = null} = {}) {
  const group = new THREE.Group();
  const wallList = [pantry.glaze, pantry.plum, pantry.toffee];
  const wall = wallList[Math.floor(random() * wallList.length)];
  add(group, new RoundedBoxGeometry(width, height, depth, 3, 0.14).translate(0, height / 2, 0), wall);
  const kind = roof ?? Math.floor(random() * 4);
  if (kind === 0) {    // a cap of icing that has run
    add(group, new RoundedBoxGeometry(width * 1.1, 0.34, depth * 1.1, 4, 0.16), pantry.icing, 0, height + 0.1, 0);
    for (let number = 0; number < 7; number += 1) {
      const side = number % 2 ? 1 : -1;
      const long = 0.2 + random() * 0.9;
      add(group, new THREE.CapsuleGeometry(0.09, long, 4, 8), pantry.icing, (random() - 0.5) * width, height - long / 2 + 0.05, side * depth * 0.54);
    }
    add(group, new THREE.SphereGeometry(0.3, 16, 12), pantry.cherry, 0, height + 0.5, 0);
  } else if (kind === 1) {    // a steep roof of toffee
    const shape = new THREE.Shape([new THREE.Vector2(-width * 0.6, 0), new THREE.Vector2(width * 0.6, 0), new THREE.Vector2(0, width * 0.75)]);
    add(group, new THREE.ExtrudeGeometry(shape, {depth: depth * 1.08, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06}).translate(0, 0, -depth * 0.54),
      pantry.crust, 0, height, 0);
  } else if (kind === 2) {    // a dome of whipped cream, ring on ring
    for (let ring = 0; ring < 4; ring += 1) {
      add(group, new THREE.TorusGeometry(width * (0.42 - ring * 0.1), 0.2, 8, 24), pantry.cream, 0, height + 0.12 + ring * 0.26, 0, {turnX: Math.PI / 2, turnZ: ring});
    }
    add(group, new THREE.ConeGeometry(0.17, 0.55, 12), pantry.cream, 0, height + 1.25, 0);
  } else {    // a tower with a sugared point
    add(group, new THREE.CylinderGeometry(width * 0.3, width * 0.36, height * 0.4, 20), pantry.rose, 0, height * 1.2, 0);
    add(group, new THREE.ConeGeometry(width * 0.34, height * 0.42, 20), pantry.candy, 0, height * 1.61, 0);
  }
  return group;
}

// A lamp of the street: a stick of sugar with a candied fruit that shines
export function buildLamp(pantry, height) {
  const group = new THREE.Group();
  add(group, new THREE.CylinderGeometry(0.055, 0.09, height, 8), pantry.icing, 0, height / 2, 0);
  add(group, new THREE.SphereGeometry(0.24, 16, 12), pantry.candy, 0, height + 0.2, 0);
  return group;
}

// A slice cut out of a round city: its point at +z, its crust at the back. Its cut faces show the cake and the rooms in it
export function buildSlice(pantry, random, {radius = 12, angle = 1.25, high = 6.9} = {}) {
  const group = new THREE.Group();
  const point = V(0, 0, radius / 2);
  const rim = (share, y, out = radius) => {
    const turn = (share - 0.5) * angle;
    return V(Math.sin(turn) * out, y, radius / 2 - Math.cos(turn) * out);
  };
  const up = V(0, high, 0);
  for (const share of [0, 1]) {
    const side = rim(share, 0);
    add(group, buildShell([{points: [point, side, side.clone().add(up), point.clone().add(up)], out: V(share ? 1 : -1, 0, 0.6)}]), pantry.cake);
  }
  const arcCount = 14;
  const arcList = [];
  const topList = [];
  const bottomList = [];
  for (let number = 0; number < arcCount; number += 1) {
    const [a, b] = [number / arcCount, (number + 1) / arcCount];
    arcList.push({points: [rim(a, 0), rim(b, 0), rim(b, high), rim(a, high)], out: rim((a + b) / 2, 0).sub(point)});
    topList.push({points: [point.clone().add(up), rim(a, high), rim(b, high)], out: V(0, 1, 0)});
    bottomList.push({points: [point, rim(a, 0), rim(b, 0)], out: V(0, -1, 0)});
  }
  add(group, buildShell(arcList), pantry.glaze);
  add(group, buildShell(topList), pantry.street);
  add(group, buildShell(bottomList), pantry.crust);
  // Crumbs that cling to the cut faces and lie along their foot
  const crumbList = [];
  for (const share of [0, 1]) {
    const along = rim(share, 0).sub(point);
    const out = V(-along.z, 0, along.x).normalize().multiplyScalar(share ? 1 : -1);
    for (let number = 0; number < 130; number += 1) {
      const low = number < 45;
      const spot = point.clone().addScaledVector(along, random()).addScaledVector(out, low ? 0.15 + random() * 1.3 : 0.02);
      crumbList.push([spot.x, low ? -0.02 : 0.3 + random() * (high - 0.7), spot.z, 0.04 + Math.pow(random(), 3) * (low ? 0.3 : 0.13)]);
    }
  }
  group.add(buildCrumbs(pantry.crumb, crumbList, random));
  // The glaze that has run over the top's edges, and a thick foot of it
  for (const share of [0, 1]) addDrips(group, pantry.rose, point.clone().add(up), rim(share, high), random, {every: 0.75, length: 1.7, thick: 0.19});
  for (let number = 0; number < 6; number += 1) addDrips(group, pantry.icing, rim(number / 6, high), rim((number + 1) / 6, high), random, {every: 0.6, length: 2.4, thick: 0.22});
  // The town on top: houses in rows along the slice, the tall ones at the back
  const rowList = [[2.7, 1], [4.7, 2], [6.9, 3], [9.2, 4], [11, 5]];
  rowList.forEach(([out, count], row) => {
    for (let number = 0; number < count; number += 1) {
      const share = count === 1 ? 0.5 : 0.11 + number / (count - 1) * 0.78;
      const spot = rim(share + (random() - 0.5) * 0.05, high, out * radius / 12);
      const house = buildHouse(pantry, random, {width: 1.25 + random() * 0.5, depth: 1.2 + random() * 0.4,
                                                height: 1.3 + row * 0.55 + random() * 1.1, roof: row === 0 ? 0 : (number + row) % 4});
      house.position.copy(spot);
      house.rotation.y = -(share - 0.5) * angle + (random() - 0.5) * 0.12;
      group.add(house);
    }
  });
  for (let number = 0; number < 8; number += 1) {
    const share = number % 2 ? 0.94 : 0.06;
    const lamp = buildLamp(pantry, 1.1);
    lamp.position.copy(rim(share, high, 2.6 + Math.floor(number / 2) * 2.5));
    group.add(lamp);
  }
  return group;
}

// Sauce poured along a line: flat, rounded, thicker where it rests
export function buildSauce(material, pointList, {width = 0.7, high = 0.55, lift = 0.25} = {}) {
  const curve = new THREE.CatmullRomCurve3(pointList.map(([x, z]) => V(x, 0, z)));
  const geometry = new THREE.TubeGeometry(curve, 160, 1, 14, false);
  const place = geometry.attributes.position;
  const spot = V();
  for (let ring = 0; ring <= 160; ring += 1) {
    const share = ring / 160;
    const middle = curve.getPointAt(share);
    const wide = width * (0.8 + Math.sin(share * 17) * 0.14 + Math.sin(share * 41) * 0.05) * (0.45 + 0.55 * Math.min(1, share * 8, (1 - share) * 8));
    for (let around = 0; around <= 14; around += 1) {
      const index = ring * 15 + around;
      spot.fromBufferAttribute(place, index).sub(middle);
      place.setXYZ(index, middle.x + spot.x * wide, lift + Math.max(spot.y, -0.1) * wide * high, middle.z + spot.z * wide);
    }
  }
  geometry.computeVertexNormals();
  const group = new THREE.Group();
  add(group, geometry, material);
  for (const [x, z] of [pointList[0], pointList.at(-1)]) add(group, new THREE.SphereGeometry(1, 20, 12), material, x, lift, z, {scale: [width * 0.85, width * high * 0.7, width * 0.75]});
  return group;
}

// A crumb is a small uneven lump of sponge
export function buildCrumbGeometry(random) {
  const geometry = new THREE.SphereGeometry(1, 14, 10);
  const place = geometry.attributes.position;
  const spot = V();
  const seed = random() * 10;
  for (let i = 0; i < place.count; i += 1) {
    spot.fromBufferAttribute(place, i);
    const push = 1 + Math.sin(spot.x * 4 + seed) * Math.cos(spot.y * 3 - seed) * 0.2 + Math.sin(spot.z * 7 + spot.x * 5) * Math.sin(spot.y * 6) * 0.14;
    place.setXYZ(i, spot.x * push, spot.y * push * 0.72, spot.z * push);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// What falls from the bites: it flies, lands at the height `floor` and stays. `lay(t)` puts every crumb where it is at second t
export function buildFalling(material, biteList, random, {each = 44, floor = 0.55, speed = 6, size = 0.45} = {}) {
  const mesh = new THREE.InstancedMesh(buildCrumbGeometry(random), material, Math.max(1, biteList.length * each));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const flightList = [];
  for (const bite of biteList) {
    for (let number = 0; number < each; number += 1) {
      const turn = random() * Math.PI * 2;
      const fast = 2 + random() * speed;
      flightList.push({t: bite.t + random() * 0.08, x: bite.x + Math.cos(turn) * bite.r * 0.7, y: bite.y + (random() - 0.4) * bite.r, z: bite.z + Math.sin(turn) * bite.r * 0.5,
                       vx: Math.cos(turn) * fast, vy: 2 + random() * (speed + 3), vz: Math.abs(Math.sin(turn)) * fast + 1.5, size: 0.08 + Math.pow(random(), 3) * size, spin: random() * 9});
    }
  }
  const spot = new THREE.Object3D();
  mesh.lay = (t) => {
    mesh.count = flightList.length;
    flightList.forEach((one, number) => {
      let age = t - one.t;
      if (age <= 0) spot.scale.setScalar(0);
      else {
        const drop = one.y - (floor + one.size * 0.4);
        const lands = (one.vy + Math.sqrt(one.vy * one.vy + 2 * 26 * Math.max(drop, 0))) / 26;
        age = Math.min(age, lands);
        spot.position.set(one.x + one.vx * age * 0.8, one.y + one.vy * age - 13 * age * age, one.z + one.vz * age * 0.8);
        spot.rotation.set(one.spin * age * 2, one.spin * 3 + age * one.spin, age < lands ? one.spin * age : 0);
        spot.scale.setScalar(one.size);
      }
      spot.updateMatrix();
      mesh.setMatrixAt(number, spot.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

export function buildCrumbs(material, spotList, random) {
  const group = new THREE.Group();
  const shapeList = [0, 1, 2].map(() => buildCrumbGeometry(random));
  for (const [x, y, z, size] of spotList) {
    add(group, shapeList[Math.floor(random() * 3)], material, x, y + size * 0.5, z, {turnY: random() * 7, turnZ: random() - 0.5, scale: [size, size, size]});
  }
  return group;
}
