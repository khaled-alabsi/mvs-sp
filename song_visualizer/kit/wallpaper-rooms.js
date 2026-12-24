// The rooms behind the first one, each deeper and stranger: a passage whose length changes with the breath, a stair hall whose steps move as a
// spine, a dining hall where silver covers lift off the plates, a winter room where paper leaves snow, and the heart of the house.
// Each gives back {group, set(t, ctx), light}; `light` says where this room's moon and lamps stand.
import * as THREE from "three";
import {buildPrint, buildWall, TAU} from "./wallpaper-paper.js";
import {buildDust, buildFlames} from "./wallpaper-light.js";
import {buildChair, buildChandelier, buildClock, buildCurtain, buildFloor, mesh} from "./wallpaper-things.js";
import {buildCeiling} from "./wallpaper-bedroom.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

const tube = (points, radius, segments = 40, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, sides);
const turned = (profile, segments = 24) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);

function raise(group, house, maps, {wide, high, at = [0, 0, 0], turn = 0, hole = null, breathes = 1, pipes = 0, seed = 1, panels = true}) {
  const wall = buildWall(house, {wide, high, paper: maps.paper, border: maps.border, wood: maps.woodPaint, hole, breathes, pipes, panels});
  wall.print = buildPrint(house, wall, maps.pieces, {wide, high, hole, seed});
  wall.position.set(...at);
  wall.rotation.y = turn;
  group.add(wall);
  return wall;
}
// the three walls of a box that stands open towards the eye, or all four
function box(group, house, maps, {wide, deep, high, hole = null, pipes = 0, breathes = 1, seed, near = false, panels = true}) {
  const list = [
    raise(group, house, maps, {wide, high, hole, pipes, breathes, seed, panels}),
    raise(group, house, maps, {wide: deep, high, at: [-wide / 2, 0, deep / 2], turn: Math.PI / 2, pipes: pipes * 0.6, breathes, seed: seed + 1, panels}),
    raise(group, house, maps, {wide: deep, high, at: [wide / 2, 0, deep / 2], turn: -Math.PI / 2, pipes: pipes * 0.6, breathes, seed: seed + 2, panels}),
  ];
  if (near) list.push(raise(group, house, maps, {wide, high, at: [0, 0, deep], turn: Math.PI, breathes, seed: seed + 3, panels}));
  return list;
}
const set = (walls, t, options = {}) => { for (const wall of walls) wall.print.set(t, options); };

// A deeper dark with a warm light in it, seen through an arch
function beyond(group, x, z, high, colour = 0x5a2410) {
  const material = new THREE.ShaderMaterial({uniforms: {colour: {value: new THREE.Color(colour)}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 colour; varying vec2 vUv; void main() { float d = length((vUv - vec2(0.5, 0.32)) * vec2(1.6, 1.1)); gl_FragColor = vec4(colour * exp(-d * 2.6) + vec3(0.008, 0.006, 0.02), 1.0); }"});
  group.add(mesh(new THREE.PlaneGeometry(3.4, high), material, x, high / 2, z - 0.55, {cast: false, receive: false}));
}

export function sconce(matter, spots) {
  const group = new THREE.Group();
  group.add(mesh(new THREE.SphereGeometry(0.16, 20, 14).scale(0.8, 1.4, 0.3), matter.gilt, 0, 0, 0.02));
  for (const side of [-1, 1]) {
    group.add(mesh(tube([[0, -0.05, 0.05], [side * 0.12, -0.2, 0.2], [side * 0.22, -0.08, 0.26], [side * 0.22, 0.03, 0.26]], 0.016, 30), matter.gilt));
    group.add(mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.2, 10), matter.wax, side * 0.22, 0.13, 0.26));
  }
  const flames = buildFlames([[-0.22, 0.23, 0.26], [0.22, 0.23, 0.26]], 0.15);
  group.add(flames);
  group.flames = flames;
  spots?.push(group);
  return group;
}

export function buildPassage(matter, house, maps) {
  const group = new THREE.Group();
  const inner = new THREE.Group();                        // stretched along z by the breath
  group.add(inner);
  const wide = 3.5, deep = 15, high = 4.6;
  const walls = box(inner, house, maps, {wide, deep, high, hole: {x: 0, half: 1.05, spring: 2.8}, pipes: 1, breathes: 0.75, seed: 31});
  beyond(inner, 0, 0, 4.4);
  inner.add(buildFloor(matter, wide, deep, 6));
  const runner = maps.rug.map.clone();
  runner.wrapT = THREE.RepeatWrapping;
  runner.repeat.set(1, 4);
  inner.add(mesh(new THREE.PlaneGeometry(1.9, deep).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: runner, roughness: 0.96}), 0, 0.012, deep / 2, {cast: false}));
  inner.add(buildCeiling(matter, maps.paper, wide, deep, 100).translateY(high));
  const lamps = [];
  for (let k = 0; k < 4; k += 1) {
    for (const side of [-1, 1]) {
      const lamp = sconce(matter, lamps);
      lamp.position.set(side * (wide / 2 - 0.14), 2.55, 1.8 + k * 3.3 + (side > 0 ? 1.1 : 0));
      lamp.rotation.y = -side * Math.PI / 2;
      inner.add(lamp);
    }
  }
  const curtains = [-1, 1].map((side) => {
    const curtain = buildCurtain(matter, 0.75, 3.75);
    curtain.position.set(side * 0.95, 3.85, 0.3);
    curtain.side = side;
    inner.add(curtain);
    return curtain;
  });
  const dust = buildDust(260, 8, {wide, high: 4, deep, colour: 0xffc890});
  inner.add(dust);
  return {group,
    set(t, {breath, lean}) {
      set(walls, t);
      inner.scale.z = 1 + breath * 0.2;
      lamps.forEach((lamp, number) => lamp.flames.set(t + number, lean * (number % 2 ? 1 : -1) * 0.4, lean));
      for (const curtain of curtains) curtain.set(t, breath * 0.5, {gather: 0.6, side: curtain.side});
      dust.set(t);
    },
    light: (breath) => ({high: [[0, 4.3, 7], [0, 0, 4], 14], lamp: [[0, 2.6, 2.0 * (1 + breath * 0.2)], 9, 0xffa040], room: [[0, 3.4, 10], 9], cool: [[0, 3.6, 4.5], 9], moon: 0.9, hemi: 0.5, fog: [0x14060c, 9, 34]})};
}

export function buildStair(matter, house, maps) {
  const group = new THREE.Group();
  const wide = 9.6, deep = 12, high = 7.4;
  const walls = box(group, house, maps, {wide, deep, high, hole: {x: 0, half: 1.2, spring: 5.4, bottom: 3.6}, pipes: 1, seed: 41});
  beyond(group, 0, 0, 7.2, 0x304a90);
  group.add(buildFloor(matter, wide, deep, 14));
  group.add(buildCeiling(matter, maps.paper, wide, deep, 6).translateY(high));
  const count = 19, run = 0.34, rise = 0.19, broad = 3.2;
  const steps = [];
  const baluster = turned([[0, 0], [0.045, 0], [0.045, 0.07], [0.024, 0.13], [0.055, 0.34], [0.022, 0.6], [0.035, 0.76], [0.03, 0.84], [0, 0.85]], 12);
  const runner = paperRunner(maps);
  for (let k = 0; k < count; k += 1) {
    const step = new THREE.Group();
    step.add(mesh(new THREE.BoxGeometry(broad, rise + 0.05, run + 0.1), matter.wood, 0, -rise / 2, 0));
    step.add(mesh(new THREE.BoxGeometry(broad + 0.14, 0.055, run + 0.14), matter.wood, 0, 0.02, 0.02));
    step.add(mesh(new THREE.BoxGeometry(1.7, 0.02, run + 0.15), runner, 0, 0.056, 0.02), mesh(new THREE.BoxGeometry(1.7, rise, 0.02), runner, 0, -rise / 2, run / 2 + 0.065));
    step.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.9, 8).rotateZ(Math.PI / 2), matter.gilt, 0, 0.07, -run / 2 + 0.06));
    for (const side of [-1, 1]) step.add(mesh(baluster, matter.wood, side * (broad / 2 - 0.08), 0.04, 0));
    group.add(step);
    steps.push(step);
  }
  const rails = [-1, 1].map(() => {
    const rail = mesh(new THREE.BufferGeometry(), matter.gilt);
    rail.frustumCulled = false;
    group.add(rail);
    return rail;
  });
  const gallery = mesh(new THREE.BoxGeometry(wide, 0.22, 1.0), matter.wood, 0, 3.45, 0.5);
  group.add(gallery);
  for (let x = -wide / 2 + 0.25; x < wide / 2; x += 0.34) if (Math.abs(x) > 1.6) group.add(mesh(baluster, matter.wood, x, 3.56, 0.9));
  for (const side of [-1, 1]) group.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, wide / 2 - 1.55, 10).rotateZ(Math.PI / 2), matter.gilt, side * (wide / 4 + 0.78), 4.44, 0.9));
  const chandelier = buildChandelier(matter);
  chandelier.position.set(-2.7, 5.4, 5);
  group.add(chandelier);
  const lamps = [];
  for (const [x, y] of [[-2.6, 4.8], [2.6, 4.8]]) {
    const lamp = sconce(matter, lamps);
    lamp.position.set(x, y, 0.16);
    group.add(lamp);
  }
  return {group,
    set(t, {breath, bands, phase, beat}) {
      set(walls, t);
      const places = [];
      steps.forEach((step, k) => {
        const wave = Math.sin(phase - k * 0.55);
        const sway = Math.sin(phase * 0.5 - k * 0.3) * 0.32;
        step.position.set(sway, 0.19 + k * rise + wave * 0.07 * (1 + beat) + breath * 0.04, 8.2 - k * run);
        step.rotation.set(0, Math.cos(phase * 0.5 - k * 0.3) * 0.07, wave * 0.045);
        places.push(step.position.clone());
      });
      rails.forEach((rail, number) => {
        const side = number ? 1 : -1;
        const points = places.map((place) => new THREE.Vector3(place.x + side * (broad / 2 - 0.08), place.y + 0.93, place.z));
        rail.geometry.dispose();
        rail.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 90, 0.05, 8);
      });
      chandelier.set(t, bands, 0, breath * 0.4);
      chandelier.rotation.z = Math.sin(t * 0.8) * 0.06;
      lamps.forEach((lamp, number) => lamp.flames.set(t + number, breath * 0.3, 0.2));
    },
    light: () => ({high: [[-2.4, 6.4, 6.5], [0, 1.5, 4], 34], lamp: [[2.6, 4.9, 1.2], 7, 0xffa040], room: [[-2.6, 4.9, 1.2], 8], cool: [[3.8, 5.6, 6], 26], moon: 2.2, hemi: 0.6, fog: [0x0a1030, 14, 44]})};
}

function paperRunner(maps) {
  return new THREE.MeshStandardMaterial({color: 0x7a1424, normalMap: maps.paper.normalMap, roughness: 0.92});
}

export function buildDining(matter, house, maps) {
  const group = new THREE.Group();
  const wide = 10, deep = 13, high = 5.4;
  const walls = box(group, house, maps, {wide, deep, high, hole: {x: 0, half: 1.0, spring: 3.1}, pipes: 1, seed: 51});
  beyond(group, 0, 0, 4.6, 0x8a5a20);
  group.add(buildFloor(matter, wide, deep, 24));
  group.add(buildCeiling(matter, maps.paper, wide, deep, 6.2).translateY(high));
  // the long table under its white cloth, whose hem lifts
  const cloth = new THREE.PlaneGeometry(1, 1, 60, 120);
  const rest = [];
  for (let k = 0; k < cloth.attributes.uv.count; k += 1) rest.push([(cloth.attributes.uv.getX(k) - 0.5) * 3.2, (cloth.attributes.uv.getY(k) - 0.5) * 7.6]);
  const clothMesh = mesh(cloth, new THREE.MeshPhysicalMaterial({color: 0xbcb4a6, roughness: 0.82, sheen: 0.5, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide}), 0, 0, 6);
  clothMesh.frustumCulled = false;
  group.add(clothMesh);
  const runner = new THREE.MeshStandardMaterial({color: 0x6a0e1e, roughness: 0.7, normalMap: maps.paper.normalMap});
  group.add(mesh(new THREE.BoxGeometry(0.62, 0.012, 6.6), runner, 0, 1.028, 6));
  const dome = turned([[0.34, 0], [0.34, 0.035], [0.3, 0.05], [0.27, 0.16], [0.18, 0.26], [0.07, 0.31], [0.03, 0.33], [0.06, 0.37], [0.045, 0.41], [0, 0.42]], 40);
  const silver = new THREE.MeshStandardMaterial({color: 0x8c929e, metalness: 1, roughness: 0.3, envMapIntensity: 0.8, side: THREE.DoubleSide});
  const plate = turned([[0, 0.004], [0.33, 0.004], [0.4, 0.035], [0.42, 0.035], [0.33, -0.004], [0, -0.004]], 40);
  const fruit = new THREE.MeshStandardMaterial({color: 0x9a1420, roughness: 0.3, emissive: 0x500806});
  const covers = [];
  for (let k = 0; k < 10; k += 1) {
    const x = (k % 2 ? 1 : -1) * 0.82, z = 3.2 + Math.floor(k / 2) * 1.4;
    group.add(mesh(plate, matter.gilt, x, 1.03, z));
    group.add(mesh(new THREE.SphereGeometry(0.11, 20, 14), fruit, x - 0.06, 1.13, z), mesh(new THREE.ConeGeometry(0.035, 0.06, 6, 1, true), matter.gilt, x - 0.06, 1.25, z));
    group.add(mesh(new THREE.SphereGeometry(0.075, 16, 12), fruit, x + 0.1, 1.1, z + 0.07));
    const cover = mesh(dome, silver, x, 1.05, z);
    cover.band = 4 + k * 6;
    group.add(cover);
    covers.push(cover);
  }
  const flameSpots = [];
  for (const z of [3.8, 6.0, 8.2]) {
    group.add(mesh(turned([[0, 0], [0.19, 0], [0.12, 0.06], [0.035, 0.1], [0.03, 0.42], [0.07, 0.48], [0.025, 0.56], [0.02, 0.74], [0, 0.74]], 24), matter.gilt, 0, 1.03, z));
    for (const side of [-1, 1]) {
      group.add(mesh(tube([[0, 1.55, z], [side * 0.18, 1.5, z], [side * 0.3, 1.62, z], [side * 0.3, 1.7, z]], 0.014, 24), matter.gilt));
      group.add(mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.24, 10), matter.wax, side * 0.3, 1.82, z));
      flameSpots.push([side * 0.3, 1.94, z]);
    }
    group.add(mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.24, 10), matter.wax, 0, 1.89, z));
    flameSpots.push([0, 2.01, z]);
  }
  const flames = buildFlames(flameSpots, 0.14);
  group.add(flames);
  const chairs = [];
  for (let k = 0; k < 8; k += 1) {
    const side = k % 2 ? 1 : -1;
    const chair = buildChair(matter);
    chair.position.set(side * 2.15, 0, 3.6 + Math.floor(k / 2) * 1.6);
    chair.rotation.y = -side * Math.PI / 2;
    chair.side = side;
    group.add(chair);
    chairs.push(chair);
  }
  const chandelier = buildChandelier(matter);
  chandelier.position.set(0, 4.0, 6.2);
  group.add(chandelier);
  return {group,
    set(t, {breath, bands, phase, beat}) {
      set(walls, t);
      const position = cloth.attributes.position;
      rest.forEach(([u, v], k) => {
        const overSide = Math.max(0, Math.abs(u) - 1.25), overEnd = Math.max(0, Math.abs(v) - 3.45);
        const over = Math.hypot(overSide, overEnd);
        const up = over * (0.55 + 0.45 * Math.sin(phase * 2 - v * 1.4)) * Math.max(0, breath) * 1.25;
        const fold = Math.sin((overSide > overEnd ? v : u) * 9) * 0.07 * Math.min(1, over * 3);
        const x = Math.sign(u) * (Math.min(Math.abs(u), 1.25) + (overSide > 0 ? 0.06 + up * 0.8 + fold : 0));
        const z = Math.sign(v) * (Math.min(Math.abs(v), 3.45) + (overEnd > 0 ? 0.06 + up * 0.8 + fold : 0));
        position.setXYZ(k, x, 1.02 - over * 1.0 + up * up * 1.1 + up * 0.3, z);
      });
      position.needsUpdate = true;
      cloth.computeVertexNormals();
      covers.forEach((cover, k) => {
        const band = clamp(bands[cover.band]);
        const lift = smooth(0, 1, band * 1.25) * (0.35 + beat * 0.3) + Math.max(0, Math.sin(phase - k * 0.6)) * 0.12;
        cover.position.y = 1.05 + lift;
        cover.rotation.set(Math.sin(k * 2.1 + t) * lift * 0.6, 0, Math.cos(k * 1.3 + t) * lift * 0.6);
      });
      chairs.forEach((chair, k) => { chair.position.x = chair.side * (2.15 + Math.max(0, breath) * 0.25 * (0.6 + 0.4 * Math.sin(k))); });
      flames.set(t, breath * 0.5, breath * 0.6);
      chandelier.set(t, bands, 0, breath * 0.4);
    },
    light: () => ({high: [[0, 4.2, 8], [0, 0, 5], 13], lamp: [[0, 2.5, 4.2], 4, 0xffa040], room: [[0, 2.6, 8], 4], cool: [[-3.8, 3.8, 3], 24], moon: 1.6, hemi: 0.6, fog: [0x1c1006, 14, 40]})};
}

export function buildWinter(matter, house, maps) {
  const group = new THREE.Group();
  const wide = 10, deep = 12, high = 6;
  const walls = box(group, house, maps, {wide, deep, high, hole: {x: 2.4, half: 1.0, spring: 3.2}, pipes: 0.8, breathes: 0.6, seed: 61});
  beyond(group, 2.4, 0, 4.6, 0x7090c0);
  // drifts of torn white paper on the floor
  const snow = new THREE.PlaneGeometry(wide, deep, 90, 110).rotateX(-Math.PI / 2).translate(0, 0, deep / 2);
  const at = snow.attributes.position;
  for (let k = 0; k < at.count; k += 1) {
    const x = at.getX(k), z = at.getZ(k);
    const bank = Math.exp(-z * 0.9) * 0.55 + Math.exp(-(wide / 2 - Math.abs(x)) * 1.4) * 0.6;
    at.setY(k, 0.05 + bank + Math.sin(x * 1.7 + Math.sin(z * 1.1) * 2) * Math.sin(z * 1.3 + x * 0.4) * 0.09 + Math.sin(x * 6.3) * Math.sin(z * 5.1) * 0.008);
  }
  snow.computeVertexNormals();
  group.add(mesh(snow, new THREE.MeshStandardMaterial({color: 0xaab6c8, roughness: 0.9, normalMap: maps.paper.normalMap, normalScale: new THREE.Vector2(0.3, 0.3)})));
  group.add(buildCeiling(matter, maps.paper, wide, deep, 6).translateY(high));
  // bare trees cut from silver paper, their twigs curling
  const bark = new THREE.MeshStandardMaterial({color: 0x39323a, roughness: 0.6, metalness: 0.4});
  const random = buildRandom(5);
  const limb = (from, way, long, thick, depth) => {
    const mid = from.clone().addScaledVector(way, long * 0.5).add(new THREE.Vector3((random() - 0.5) * long * 0.35, random() * long * 0.12, (random() - 0.5) * long * 0.35));
    const to = from.clone().addScaledVector(way, long).add(new THREE.Vector3((random() - 0.5) * long * 0.3, 0, (random() - 0.5) * long * 0.3));
    const curve = new THREE.CatmullRomCurve3([from, mid, to]);
    const geometry = new THREE.TubeGeometry(curve, 14, thick, 7);
    const position = geometry.attributes.position;
    for (let ring = 0; ring <= 14; ring += 1) {
      const centre = curve.getPointAt(ring / 14);
      for (let side = 0; side <= 7; side += 1) {
        const k = ring * 8 + side;
        const p = new THREE.Vector3().fromBufferAttribute(position, k).sub(centre).multiplyScalar(1 - ring / 14 * 0.5).add(centre);
        position.setXYZ(k, p.x, p.y, p.z);
      }
    }
    group.add(mesh(geometry, bark));
    if (depth <= 0) return;
    for (let k = 0; k < 3; k += 1) {
      const side = new THREE.Vector3(random() - 0.5, 0.25 + random() * 0.5, random() - 0.5).normalize();
      limb(curve.getPointAt(0.4 + k * 0.27), side.lerp(way, 0.3).normalize(), long * (0.55 - k * 0.04), thick * 0.5, depth - 1);
    }
  };
  for (const [x, z, long] of [[-3.3, 2.2, 3.4], [-0.9, 1.2, 2.6], [3.8, 4.6, 3.0], [-4.1, 6.6, 2.8]]) limb(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0), long, 0.14, 3);
  // the snow of paper leaves
  const piece = maps.pieces.leaf;
  const leafMaterial = new THREE.MeshStandardMaterial({map: piece.map, normalMap: piece.normalMap, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, emissive: 0x303a48, emissiveMap: piece.map, emissiveIntensity: 1});
  const count = 900;
  const flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.2, 2, 3), leafMaterial, count);
  flakes.frustumCulled = false;
  group.add(flakes);
  const seeds = Array.from({length: count}, () => [random(), random(), random(), random(), random()]);
  const chair = buildChair(matter);
  chair.position.set(-1.6, -0.12, 4.2);
  chair.rotation.set(0.14, 0.7, -0.1);
  group.add(chair);
  const clock = buildClock(matter);
  clock.position.set(-1.6, 3.4, 0.3);
  group.add(clock);
  const object = new THREE.Object3D();
  return {group,
    set(t, {breath, fall}) {
      set(walls, t);
      seeds.forEach(([a, b, c, d, e], k) => {
        const lying = k < 320;
        const y = lying ? 0.09 + Math.exp(-c * deep * 0.9) * 0.5 : (((b * high - fall * (0.25 + d * 0.35)) % high) + high) % high;
        object.position.set((a - 0.5) * (wide - 0.4) + (lying ? 0 : Math.sin(t * 0.9 + e * TAU) * 0.3), y + (lying ? Math.sin(a * 40) * 0.02 : 0), c * deep + (lying ? 0 : breath * 0.3));
        object.rotation.set(lying ? -Math.PI / 2 + (d - 0.5) * 0.5 : t * (0.4 + d) + e * 9, lying ? 0 : t * (0.3 + e * 0.7), e * TAU);
        object.scale.setScalar(0.6 + d * 0.8);
        object.updateMatrix();
        flakes.setMatrixAt(k, object.matrix);
      });
      flakes.instanceMatrix.needsUpdate = true;
      clock.set(116.2);
    },
    light: () => ({high: [[2.4, 4.6, 7], [0, 0, 3], 12], lamp: [[2.4, 1.8, 0.4], 7, 0xffb060], room: [[3.5, 3, 5], 6], cool: [[-3, 4.5, 6], 16], moon: 2.3, hemi: 0.75, fog: [0x26344c, 12, 34]})};
}

export function buildHeart(matter, house, maps) {
  const group = new THREE.Group();
  const reach = 5.4, high = 7.5;
  const side = 2 * reach * Math.tan(Math.PI / 8);
  const walls = Array.from({length: 8}, (_, k) => {
    const turn = k / 8 * TAU;
    return raise(group, house, maps, {wide: side + 0.04, high, at: [-Math.sin(turn) * reach, 0, -Math.cos(turn) * reach], turn, breathes: 1.5, pipes: 1.1, seed: 71 + k});
  });
  const rug = mesh(new THREE.CircleGeometry(reach * 1.1, 8, Math.PI / 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: maps.rug.map, roughness: 0.95}), 0, 0, 0, {cast: false});
  group.add(rug);
  const cap = mesh(new THREE.ConeGeometry(reach * 1.09, 2.4, 8, 1, true, Math.PI / 8), new THREE.MeshStandardMaterial({color: 0x240610, roughness: 0.8, side: THREE.BackSide}), 0, high + 1.2, 0, {cast: false});
  group.add(cap);
  // ribs of gold up the corners
  for (let k = 0; k < 8; k += 1) {
    const turn = (k + 0.5) / 8 * TAU, far = reach / Math.cos(Math.PI / 8) - 0.12;
    const x = Math.sin(turn), z = Math.cos(turn);
    group.add(mesh(tube([[x * far, 0, z * far], [x * far * 0.96, high * 0.6, z * far * 0.96], [x * far * 0.8, high * 1.02, z * far * 0.8], [x * 0.3, high + 2.1, z * 0.3]], 0.09, 60, 8), matter.gilt));
  }
  // the heart: a pomegranate as large as a carriage, hung on gold vines, split open on seeds that glow with each beat
  const heart = new THREE.Group();
  heart.position.set(0, 3.5, 0);
  const rind = new THREE.MeshPhysicalMaterial({color: 0x86101e, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.3, normalMap: maps.paper.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), side: THREE.DoubleSide});
  const gap = 1.25;
  const body = turned(Array.from({length: 30}, (_, k) => {
    const turn = k / 29 * Math.PI;
    return [Math.max(0.001, Math.sin(turn) * 1.25 * (1 - 0.06 * Math.cos(turn * 2))) * (k < 3 ? 0.55 : 1), -Math.cos(turn) * 1.3];
  }), 64);
  const shell = new THREE.LatheGeometry(body.parameters.points, 64, gap / 2, TAU - gap);
  heart.add(mesh(shell, rind));
  const inside = mesh(new THREE.SphereGeometry(1.08, 40, 30), new THREE.MeshStandardMaterial({color: 0x5a1408, emissive: 0x6a1806, roughness: 0.6}));
  inside.scale.set(1, 1.05, 1);
  heart.add(inside);
  for (const edge of [-1, 1]) {
    const lip = body.parameters.points.filter((_, k) => k % 2 === 0).map((p) => [Math.sin(edge * gap / 2) * p.x, p.y, Math.cos(edge * gap / 2) * p.x]);
    heart.add(mesh(tube(lip, 0.05, 80), matter.gilt));
  }
  const random = buildRandom(17);
  const seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8).scale(1, 1.35, 1), new THREE.MeshStandardMaterial({color: 0xd01828, emissive: 0x900c10, roughness: 0.15, envMapIntensity: 2}), 260);
  const object = new THREE.Object3D();
  for (let k = 0; k < 260; k += 1) {
    const turn = (random() - 0.5) * gap * 1.35, y = (random() - 0.5) * 2.0;
    const radius = Math.sqrt(Math.max(0, 1.21 - y * y * 0.78)) + random() * 0.07;
    object.position.set(Math.sin(turn) * radius, y, Math.cos(turn) * radius);
    object.rotation.set(random(), random(), random());
    object.scale.setScalar(0.7 + random() * 0.6);
    object.updateMatrix();
    seeds.setMatrixAt(k, object.matrix);
  }
  heart.add(seeds);
  for (let k = 0; k < 7; k += 1) {
    const turn = k / 7 * TAU;
    heart.add(mesh(new THREE.ConeGeometry(0.14, 0.5, 8), matter.gilt, Math.sin(turn) * 0.24, -1.48, Math.cos(turn) * 0.24).rotateZ(Math.PI + Math.sin(turn) * 0.45).rotateX(-Math.cos(turn) * 0.45));
  }
  group.add(heart);
  const vines = Array.from({length: 8}, (_, k) => {
    const turn = (k + 0.5) / 8 * TAU, x = Math.sin(turn), z = Math.cos(turn);
    const up = k % 2;
    const vine = mesh(tube([[x * 0.35, 4.75, z * 0.35], [x * 1.6, 5.5 + up * 0.8, z * 1.6], [x * 3.2, 4.4 + up * 1.8, z * 3.2], [x * 5.3, 5.2 + up * 1.4, z * 5.3]], 0.055, 50), matter.gilt);
    group.add(vine);
    return vine;
  });
  return {group, heart,
    set(t, {beat, breath, kick}) {
      set(walls, t);
      const swell = 1 + beat * 0.11 + kick * 0.05 + breath * 0.05;
      heart.scale.set(swell, 1 + (swell - 1) * 0.6, swell);
      // its split turns with the eye that goes round it, a little late
      heart.rotation.y = 0.5 + (t - 160) * 0.16 + Math.sin(t * 0.35) * 0.45;
      inside.material.emissiveIntensity = 0.6 + beat * 2.2;
      seeds.material.emissiveIntensity = 0.5 + beat * 1.8;
      for (const vine of vines) vine.scale.set(1, 1 + breath * 0.02, 1);
    },
    light: (breath, beat) => ({high: [[0, 6.8, 3], [0, 0, 0], 70], lamp: [[0, 4.0, 2.4], 14 + beat * 20, 0xff5020], room: [[0, 1.0, 0], 24 + beat * 24], cool: [[-4, 6, 3], 60], moon: 2.4, hemi: 0.95, fog: [0x1a0208, 12, 34]})};
}
