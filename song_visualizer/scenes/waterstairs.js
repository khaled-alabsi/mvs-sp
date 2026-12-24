// A palace of stairs without an end, in white and sea green stone, whose treads are no stone: each is a slab of standing water, held by
// nothing. Flights go on along the floor, the walls and the ceiling, and the way closes on itself. Each beat makes a ring in the tread
// ahead, and its echo makes the same ring in the next one, weaker, on up the flight. A walker nobody sees presses steps into the water. One
// great flight of 64 treads is an equalizer that spills over its edges, and so are the thin falls between the flights. Each part of the song
// has a hall and a light of its own. In the loudest parts all water leaves the treads and meets in one great ball, the flights open as a
// shell, or the stone melts. In the end the last flight leads out of the sea onto a beach, and its wet steps dry.
import * as THREE from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {buildLightUniforms, buildSkyDome} from "../kit/waterstairs-glsl.js";
import {buildWater} from "../kit/waterstairs-water.js";
import {buildPipeline, mirrorCameraAt} from "../kit/waterstairs-render.js";
import {buildBayGeometry, buildColumnGeometry, buildInstances, buildPool, buildRailGeometry, buildRibGeometry, buildShafts, buildStoneMaterial, FEET_MOST} from "../kit/waterstairs-stone.js";
import {buildBoat, buildFalls, buildFrog, buildInk, buildKoi, buildLamp, buildLily, buildMoon, buildPeacock, buildTowel} from "../kit/waterstairs-life.js";
import {buildLiquid, drawFallup, drawFan, drawRisingStairs} from "../kit/waterstairs-events.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";

const PERIOD = 24;                   // after so many units the gallery closes on itself
const RUN = 0.8;                     // from one tread to the next
const AXIS = 6;                      // the height about which the hall can be turned, so a wall becomes the floor
const VIEW_BEATS = 8;
const EVENT_BEATS = 24;
const ECHO_S = 0.163;                // the echo needs so long from one tread to the next: a third of a beat
const ORGAN = 64;
const UP = new THREE.Vector3(0, 1, 0);

// Each hall: from when (a second of this song, set on the nearest bar), its light and its stone
const HALLS = [
  {name: "morning", from: 0}, {name: "cistern", from: 30.9}, {name: "blue", from: 52.1}, {name: "drop", from: 80}, {name: "deep", from: 101},
  {name: "well", from: 113}, {name: "oil", from: 123.4}, {name: "sea", from: 147}, {name: "beach", from: 169},
];
const LIGHTS = {
  morning: {zenith: 0x3a6cb4, horizon: 0xe8c49c, below: 0x1f4f58, sun: 0xffa850, second: 0x3a78d0, dir: [0.8, 0.42, -0.12], fog: 0x7f98b8, far: 85, tint: [0.14, 0.76, 0.7], glow: 0x14d8b0,
            deep: 0x0a2c3c, floor: [0x147a72, 0xc4ae84], cloud: 0.7, night: 0, hemi: 0.58, key: 4.2, shade: 0x4a7cf0},       // a low sun, and blue where it does not reach
  cistern: {zenith: 0x0e2a3c, horizon: 0x357a74, below: 0x08262c, sun: 0xa8dcd8, second: 0x3a9cc8, dir: [-0.5, 0.6, 0.35], fog: 0x123c40, far: 46, tint: [0.48, 0.9, 0.78], glow: 0x2fe8b0,
            deep: 0x041c24, floor: [0x10505a, 0x8a9c8a], cloud: 0.3, night: 0, hemi: 0.5, key: 1.5},        // cool and dim: the warmth is the lamps' own
  blue: {zenith: 0x070d38, horizon: 0x35468f, below: 0x0a1030, sun: 0xc8d8ff, second: 0xff9444, dir: [-0.35, 0.6, -0.6], fog: 0x1a2458, far: 65, tint: [0.56, 0.84, 0.97], glow: 0x4fb4ff,
         deep: 0x060f36, floor: [0x14306e, 0x8a8fb4], cloud: 0.35, night: 1, hemi: 0.55, key: 1.7},
  wax: {zenith: 0x143c40, horizon: 0x4a9a84, below: 0x0c3a34, sun: 0xffc884, second: 0x52ecc8, dir: [-0.5, 0.6, 0.35], fog: 0x1e5a50, far: 52, tint: [0.48, 0.9, 0.78], glow: 0x2fe8b0,
        deep: 0x06302a, floor: [0x14665a, 0x8ab89a], cloud: 0.3, night: 0, hemi: 0.75, key: 2.6},          // no hall: what the melted stone mirrors
  drop: {zenith: 0x0a2630, horizon: 0x1c4c56, below: 0x08222a, sun: 0xd4f0ee, second: 0x2fb8a8, dir: [0.25, 0.85, -0.4], fog: 0x0f333d, far: 40, tint: [0.5, 0.9, 0.9], glow: 0x40d8d0,
         deep: 0x072a32, floor: [0x12505a, 0x6c8c88], cloud: 0.2, night: 0.4, hemi: 0.75, key: 2.4},
  deep: {zenith: 0x2a9a80, horizon: 0x0a4a40, below: 0x03201c, sun: 0xb8ffd8, second: 0x28a890, dir: [0.15, 0.95, -0.2], fog: 0x07362f, far: 26, tint: [0.55, 0.95, 0.82], glow: 0x40ffb0,
         deep: 0x03201c, floor: [0x0a3a30, 0x2a5a48], cloud: 0.6, night: 0, hemi: 0.4, key: 1.3},
  well: {zenith: 0x1f66d0, horizon: 0xa8d4f0, below: 0x1a4a50, sun: 0xfff0d0, second: 0x40c8d0, dir: [0.3, 0.9, 0.25], fog: 0x4a8490, far: 75, tint: [0.52, 0.9, 0.9], glow: 0x40d8e8,
         deep: 0x06303a, floor: [0x1a6a80, 0xd0c8a8], cloud: 0.7, night: 0, hemi: 0.5, key: 2.2},
  oil: {zenith: 0x5a2a8a, horizon: 0xe86a70, below: 0x14406a, sun: 0xffe0a0, second: 0x30e0d0, dir: [0.55, 0.5, -0.5], fog: 0x5a3a70, far: 70, tint: [0.72, 0.82, 0.92], glow: 0xd070ff,
        deep: 0x2a0a4a, floor: [0x7a1a6a, 0x1a9a9a], cloud: 0.5, night: 0, hemi: 0.55, key: 2.0},
  sea: {zenith: 0x3c3a80, horizon: 0xff9a58, below: 0x2a2450, sun: 0xff9a40, second: 0x6a70e0, dir: [0.12, 0.1, -0.98], fog: 0xc87a70, far: 140, tint: [0.62, 0.86, 0.82], glow: 0x40d0c0,
        deep: 0x0d2a44, floor: [0x14485a, 0x6a5a70], cloud: 0.9, night: 0, hemi: 0.5, key: 2.6},
  beach: {zenith: 0x5a8ccc, horizon: 0xffcc9a, below: 0x3a6a70, sun: 0xffc478, second: 0x70b8d8, dir: [-0.6, 0.3, -0.55], fog: 0xe8c4ac, far: 150, tint: [0.56, 0.9, 0.86], glow: 0x40d8c0,
          deep: 0x0d4450, floor: [0x8a7a5a, 0xd8c090], cloud: 0.8, night: 0, hemi: 0.6, key: 2.5},
};
const STONE = {morning: "white", cistern: "green", blue: "glazed", drop: "green", deep: "green", well: "white", oil: "white", sea: "rose", beach: "rose"};
const VIEWS = {
  morning: ["close", "walk", "under", "across", "sign", "organ", "walk", "walk"],
  cistern: ["walk", "under", "walk", "close", "walk", "organ"],
  blue: ["walk", "organ", "across", "under", "walk", "turn"],
  drop: ["drop", "dropside", "dropdown", "drop", "droprow", "dropdown"],
  deep: ["deep", "deepside", "deep"],
  well: ["wellup", "welldown", "wellup"],
  oil: ["walk", "organ", "turn", "under", "across", "high"],
  sea: ["high", "walk", "organ", "under", "walk", "across"],
  beach: ["beach", "beachside", "beach"],
};
const GALLERIES = ["morning", "cistern", "blue", "oil"];

const rotateAbout = (point, angle) => {
  const x = point.x, y = point.y - AXIS;
  return point.set(x * Math.cos(angle) - y * Math.sin(angle), AXIS + x * Math.sin(angle) + y * Math.cos(angle), point.z);
};
// The height of the way ahead: fifteen steps up, fifteen down
const stepHigh = (index) => {
  const place = ((index % 30) + 30) % 30;
  return 1.1 + (place < 15 ? place : 30 - place) * 0.15;
};
const roadHigh = (index) => 1.1 + (1 - Math.cos((index / 30) * Math.PI * 2)) * 1.1;
const beachHigh = (z) => Math.max(-0.7, Math.min((-z - 9) * 0.11, 2.6)) + 0.16 * Math.sin(z * 0.7) * Math.sin(z * 0.19 + 1);

// A tread's matrix: its middle, the way it climbs and its up
function treadMatrix(place, forward, up) {
  const back = forward.clone().multiplyScalar(-1);
  back.addScaledVector(up, -back.dot(up)).normalize();
  const side = new THREE.Vector3().crossVectors(up, back);
  return new THREE.Matrix4().makeBasis(side, up, back).setPosition(place);
}

// The flights of one period of the gallery, their treads in the order an echo runs
function buildGalleryFlights() {
  const flightList = [];
  for (let side = 0; side < 4; side += 1) {
    const angle = side * Math.PI / 2;
    const up = new THREE.Vector3(-Math.sin(angle), Math.cos(angle), 0);
    const matrices = [];
    for (let k = 0; k < 30; k += 1) {
      const place = rotateAbout(new THREE.Vector3(0, stepHigh(k + side * 9), -k * RUN), angle);
      matrices.push(treadMatrix(place, new THREE.Vector3(0, 0, -1), up));
    }
    flightList.push({lead: side, matrices});
  }
  // the crossing flights: foot, heading, climb of a step, turn about the heading, treads
  const cross = [
    [[-7.2, 2.6, -5], [1, 0, -0.08], 0.36, 0, 19], [[7.0, 8.4, -13], [-1, 0, 0.1], 0.3, Math.PI, 18], [[-6.6, 9.6, -3], [0.16, 0, -1], -0.3, -0.62, 17],
    [[6.4, 1.6, -21], [-0.12, 0, 1], 0.42, 0.7, 17], [[-2.5, 11.4, -20], [1, 0, 0.25], -0.34, Math.PI * 0.86, 15], [[5.6, 10.4, -6], [-0.3, 0, -1], 0.12, Math.PI / 2, 16],
  ];
  for (const [foot, heading, rise, roll, count] of cross) {
    const forward = new THREE.Vector3(...heading).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(forward, roll);
    const matrices = [];
    for (let k = 0; k < count; k += 1) {
      const place = new THREE.Vector3(...foot).addScaledVector(forward, k * RUN * 0.92).addScaledVector(up, k * rise);
      const one = treadMatrix(place, forward, up);
      one.scale(new THREE.Vector3(0.66, 1, 1));
      matrices.push(one);
    }
    flightList.push({lead: -1, matrices});
  }
  return flightList;
}

export function buildWaterstairs({renderer, song, random, study}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pipeline = buildPipeline(renderer);
  const size = pipeline.size;
  const isTall = size.y > size.x;
  const pulseList = song.buildPulse();
  const barList = pulseList.filter((_, number) => number % 4 === 0).map((pulse) => pulse.t);
  const onBar = (t) => barList.reduce((best, bar) => (Math.abs(bar - t) < Math.abs(best - t) ? bar : best), 0);
  const beatNumber = (t) => {
    let low = 0, high = pulseList.length;
    while (low < high) { const middle = (low + high) >> 1; if (pulseList[middle].t <= t) low = middle + 1; else high = middle; }
    return low - 1;
  };
  const beatAt = (t) => {
    const number = beatNumber(t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.49;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  // how many treads the way has been walked: it surges on each beat and runs faster where the song is loud
  const walked = (t) => {
    const beat = beatAt(t);
    return song.read(song.travelled, t) * 1.15 + (beat.number + 1 - Math.pow(1 - beat.share, 3)) * 0.42;
  };

  const halls = HALLS.map((hall) => ({...hall, from: hall.from ? onBar(hall.from) : 0}));
  halls.forEach((hall, number) => { hall.to = halls[number + 1]?.from ?? song.seconds + 1; });
  const hallAt = (t) => halls.findLast((hall) => hall.from <= t) ?? halls[0];

  // 1. The extreme events: only in the loudest parts, the last three of them, each event once and in an order by chance
  const spanList = song.findExtremeSpans(0.88).filter((span) => span.to - span.from > 12);
  const kinds = ["fallup", "fan", "melt"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
  const eventList = spanList.slice(-3).map((span, number) => {
    const first = barList.findIndex((bar) => bar >= span.from + 3.4);
    const from = barList[first];
    const to = pulseList[Math.min(pulseList.length - 1, beatNumber(from + 0.01) + EVENT_BEATS)].t;
    return {kind: kinds[number], from, to};
  });
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);

  // 2. The views: another one every two bars, and a new one with each hall and after each event
  const viewList = [];
  for (const hall of halls) {
    const startList = [];
    const marks = [hall.from, ...eventList.map((event) => event.to).filter((t) => t > hall.from && t < hall.to - 2), hall.to];
    marks.sort((one, two) => one - two);
    for (let part = 0; part + 1 < marks.length; part += 1) {
      let number = beatNumber(marks[part] + 0.05);
      for (let t = marks[part]; t < marks[part + 1] - 1.6 && !eventList.some((event) => t >= event.from - 1.6 && t < event.to - 0.1); ) {
        startList.push(t);
        number += VIEW_BEATS;
        t = pulseList[number]?.t ?? Infinity;
      }
    }
    let roll = 0;
    startList.forEach((t, number) => {
      const name = VIEWS[hall.name][number % VIEWS[hall.name].length];
      const before = roll;
      if (name === "turn") roll += Math.PI / 2;
      viewList.push({from: t, name, hall, rollFrom: before, roll, side: random() < 0.5 ? -1 : 1});
    });
  }
  // one guest a view, in a fixed round, so that each is met close by several times
  const guestList = ["koi", "frog", "koi", "boat", "peacock", "koi", "frog", "towel", "boat"];
  let guestTurn = 0;
  for (const view of viewList) {
    if (["walk", "close", "beach", "turn"].includes(view.name)) view.guest = view.hall.name === "beach" ? "towel" : guestList[guestTurn++ % guestList.length];
  }
  const viewAt = (t) => viewList.findLast((view) => view.from <= t) ?? viewList[0];

  // 3. Light, stone, water
  const solid = new THREE.Scene(), holder = new THREE.Scene();
  const light = buildLightUniforms();
  const shared = {...light, uDepth: {value: null}, uSize: {value: new THREE.Vector2()}, uTint: {value: new THREE.Color()}, uGlow: {value: new THREE.Color()}, uDry: {value: 0}, uBoost: {value: 1}};
  const water = buildWater(4200, shared);
  holder.add(water.offset, water.tint, water.shine);
  const dome = buildSkyDome(light);
  solid.add(dome);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120});
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.04;
  const other = new THREE.DirectionalLight(0xffffff, 0.8);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x203030, 0.5);
  solid.add(key, key.target, other, other.target, hemi);
  const camera = new THREE.PerspectiveCamera(56, size.x / size.y, 0.1, 700);
  const mirrorCamera = new THREE.PerspectiveCamera();
  const pool = buildPool(light, pipeline.mirrorTexture, random);
  pool.material.uniforms.uSize.value.copy(size);
  solid.add(pool);

  const melt = {uMelt: {value: 0}, uOil: light.uOil, uTime: light.uTime, uBass: light.uBass, uLampOn: light.uLampOn};
  const shafts = buildShafts(light, new THREE.Vector3(...LIGHTS.morning.dir));
  solid.add(shafts);
  const stone = {
    white: buildStoneMaterial(melt, {colour: 0xc6bfae, vein: 0x4a8272, roughness: 0.38}),
    green: buildStoneMaterial(melt, {colour: 0x5f9a86, vein: 0xd8e4d0, roughness: 0.3}),
    rose: buildStoneMaterial(melt, {colour: 0xc9b6a6, vein: 0x7a6a86, roughness: 0.55}),
    seaGreen: buildStoneMaterial(melt, {colour: 0x3f8a78, vein: 0xbfe0c8, roughness: 0.26}),
    glazed: buildStoneMaterial(melt, {colour: 0x1c3f9a, vein: 0x1f9aa6, roughness: 0.18, kind: 1}),
    sand: buildStoneMaterial(melt, {colour: 0xd6b888, vein: 0x000000, roughness: 0.95, kind: 2, envIntensity: 0.4}),
  };
  const brass = new THREE.MeshStandardMaterial({color: 0xc39a4a, metalness: 0.85, roughness: 0.3});
  const bayGeometry = buildBayGeometry(6, 6), columnGeometry = buildColumnGeometry(6, 0.34), tallColumn = buildColumnGeometry(12, 0.42), ribGeometry = buildRibGeometry(8.2, 0.24);

  // The gallery: arcades on both sides, two storeys and a further row behind, columns, rails and ribs. `variant` 1 is what it sets into after a melt
  function buildGallery(wall, pillar, variant, roofed) {
    const group = new THREE.Group();
    const bayList = [], farList = [], columnList = [], ribList = [], tallList = [];
    for (let period = -2; period <= 5; period += 1) {
      const z = -period * PERIOD;
      for (let k = 0; k < 4; k += 1) {
        for (const side of [-1, 1]) {
          for (let level = 0; level < 2; level += 1) bayList.push([side * (8.3 + (variant && level ? 0.9 : 0)), level * 6, z - 3 - k * 6, -side * Math.PI / 2, 1]);
          if (k % 2 === 0) farList.push([side * 13.5, 0, z - 6 - k * 6, -side * Math.PI / 2, 2]);
          if (!variant) for (let level = 0; level < 2; level += 1) columnList.push([side * 7.55, level * 6, z - k * 6]);
          else tallList.push([side * 7.2, 0, z - k * 6, 0, 1, side * (k % 2 ? 0.07 : -0.03)]);
        }
      }
      for (let k = 0; k < 2; k += 1) ribList.push([0, variant ? 9 : 10.6, z - k * 12, 0, variant ? 0.95 : 1, 0]);
      if (roofed) for (let k = 0; k < 2; k += 1) ribList.push([0, 10.6, z - 6 - k * 12, 0, 1]);
    }
    const further = buildInstances(bayGeometry, pillar, farList);
    further.castShadow = false;                                    // the low sun must reach the near arches
    group.add(buildInstances(bayGeometry, wall, bayList), further, buildInstances(ribGeometry, wall, ribList));
    if (columnList.length) group.add(buildInstances(columnGeometry, pillar, columnList));
    if (tallList.length) group.add(buildInstances(tallColumn, pillar, tallList));
    const railList = [];
    for (let period = -2; period <= 5; period += 1) for (let k = 0; k < 4; k += 1) for (const side of [-1, 1]) railList.push([side * 7.75, 5.95, -period * PERIOD - 3 - k * 6, Math.PI / 2]);
    group.add(buildInstances(buildRailGeometry(5.3), pillar, railList));
    if (roofed) {                       // a barrel of veined stone closes the hall
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 8 * PERIOD, 64, 96, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), wall.clone());
      vault.material = buildStoneMaterial(melt, {colour: 0xb8893a, vein: 0x6a4a1c, roughness: 0.34});        // gold, seen by the lamps
      vault.material.side = THREE.DoubleSide;
      vault.material.metalness = 0.55;
      vault.material.emissive.set(0x6a4308);
      // amber lamps beside the columns, where the stone's own light expects them
      const lamps = new THREE.Group();
      lamps.name = "lamps";
      group.add(lamps);
      vault.name = "vault";
      for (let z = -3 - PERIOD * 5; z <= PERIOD * 2; z += 8) {
        for (const side of [-1, 1]) {
          const lamp = buildLamp();
          lamp.scale.setScalar(1.8);
          lamp.position.set(side * 4.6, 2.55, z);
          const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 8, 5), brass);
          chain.position.set(side * 4.6, 7.45, z);
          lamps.add(lamp, chain);
        }
      }
      vault.scale.y = 0.75;
      vault.position.set(0, 11.4, -PERIOD * 2);
      vault.receiveShadow = true;
      group.add(vault);
    }
    // the lamp that hangs once in each period, by which one knows the place again
    for (let period = -2; period <= 5; period += 1) {
      const lamp = buildLamp();
      lamp.scale.setScalar(2.1);
      lamp.position.set(-5.2, 7.4, -period * PERIOD - 9);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 7, 6), brass);
      chain.position.set(-5.2, 11.9, -period * PERIOD - 9);
      group.add(lamp, chain);
    }
    return group;
  }
  const galleryDict = {
    morning: [buildGallery(stone.white, stone.white, 0), buildGallery(stone.white, stone.seaGreen, 1)],
    cistern: [buildGallery(stone.green, stone.seaGreen, 1, true), buildGallery(stone.green, stone.white, 0, true)],
    blue: [buildGallery(stone.glazed, stone.white, 0), buildGallery(stone.glazed, stone.glazed, 1)],
    oil: [buildGallery(stone.white, stone.white, 0), buildGallery(stone.white, stone.white, 1)],
  };
  // the cistern's forest of columns beside the way
  for (const variant of galleryDict.cistern) {
    const list = [];
    for (let period = -2; period <= 5; period += 1) for (let k = 0; k < 6; k += 1) for (const side of [-1, 1]) list.push([side * 5.7, 0, -period * PERIOD - 2 - k * 4]);
    variant.add(buildInstances(tallColumn, stone.seaGreen, list));
  }
  const feetOf = {morning: [[-7.55, 0.66], [7.55, 0.66]], cistern: [[-7.2, 0.82], [7.2, 0.82], [-5.7, 0.82], [5.7, 0.82]]};

  // The well: rings of arches round a shaft, and a round sky
  const well = new THREE.Group();
  {
    const bayList = [], columnList = [];
    for (let level = 0; level < 6; level += 1) {
      for (let k = 0; k < 10; k += 1) {
        const angle = (k + level * 0.5) * Math.PI / 5;
        bayList.push([Math.cos(angle) * 8.9, level * 6, Math.sin(angle) * 8.9, -angle - Math.PI / 2, 0.95]);
        columnList.push([Math.cos(angle + Math.PI / 10) * 8.6, level * 6, Math.sin(angle + Math.PI / 10) * 8.6, 0, 0.95]);
      }
    }
    well.add(buildInstances(bayGeometry, stone.white, bayList), buildInstances(columnGeometry, stone.seaGreen, columnList));
    for (let level = 1; level <= 6; level += 1) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.22, 10, 96).rotateX(Math.PI / 2), stone.white);
      rim.position.y = level * 6 - 0.1;
      well.add(rim);
    }
  }
  // the dim hall of the drop, and the columns that go down into the deep
  const dropHall = new THREE.Group(), deepHall = new THREE.Group(), seaHall = new THREE.Group(), beach = new THREE.Group();
  {
    const columnList = [], bayList = [];
    for (let k = 0; k < 14; k += 1) {
      const angle = k * Math.PI / 7 + 0.2;
      columnList.push([Math.cos(angle) * 10, 0, Math.sin(angle) * 10 - 2]);
      bayList.push([Math.cos(angle + 0.22) * 14, 0, Math.sin(angle + 0.22) * 14 - 2, -angle - 0.22 - Math.PI / 2, 1.5]);
    }
    dropHall.add(buildInstances(tallColumn, stone.seaGreen, columnList), buildInstances(bayGeometry, stone.green, bayList));
    const deepList = [];
    for (let k = 0; k < 40; k += 1) {
      const side = k % 2 ? 1 : -1;
      deepList.push([side * (5.6 + random() * 4), -21 + random() * 2, 3 - k * 0.8, random() * 6, 0.9 + random() * 0.3, (random() - 0.5) * 0.08]);
    }
    // the columns down here are broken off: round fluted shafts on their plinths, each top ragged
    const marble = buildStoneMaterial(melt, {colour: 0x9ab4a4, vein: 0x4a6a5c, roughness: 0.6, envIntensity: 0.35});
    const flute = (geometry) => {
      const spot = geometry.attributes.position;
      for (let k = 0; k < spot.count; k += 1) {
        const x = spot.getX(k), z = spot.getZ(k), cut = 1 - 0.11 * Math.abs(Math.sin(Math.atan2(z, x) * 9));
        spot.setXYZ(k, x * cut, spot.getY(k), z * cut);
      }
      geometry.computeVertexNormals();
      return geometry;
    };
    [9.5, 12, 14, 16].forEach((high, kind) => {
      const shaft = new THREE.CylinderGeometry(0.66, 0.8, high, 108, 1).translate(0, high / 2, 0);
      const spot = shaft.attributes.position;
      for (let k = 0; k < spot.count; k += 1) {
        const angle = Math.atan2(spot.getZ(k), spot.getX(k));
        if (spot.getY(k) > high - 0.01 && Math.hypot(spot.getX(k), spot.getZ(k)) > 0.1) spot.setY(k, high + 0.34 * Math.sin(angle + kind) + 0.14 * Math.sin(angle * 4 + kind * 2) + 0.07 * Math.sin(angle * 11));
      }
      const plinth = new THREE.CylinderGeometry(1.05, 1.2, 0.7, 40).translate(0, 0.35, 0);
      const list = deepList.filter((_, k) => k % 4 === kind);
      deepHall.add(buildInstances(flute(shaft), marble, list), buildInstances(plinth, marble, list));
    });
    const rockGeometry = mergeVertices(new THREE.IcosahedronGeometry(1, 7).deleteAttribute("normal").deleteAttribute("uv"));    // welded, so it is shaded round
    const corner = rockGeometry.attributes.position;
    for (let k = 0; k < corner.count; k += 1) {
      const x = corner.getX(k), y = corner.getY(k), z = corner.getZ(k);
      const rough = 1 + 0.3 * Math.sin(x * 3.1 + y * 5.3) * Math.sin(z * 4.7 - x * 2.2) + 0.12 * Math.sin(x * 11 + z * 9) * Math.sin(y * 13);
      corner.setXYZ(k, x * rough, y * rough * 0.62, z * rough);
    }
    rockGeometry.computeVertexNormals();
    const deepRocks = [];
    for (let k = 0; k < 46; k += 1) deepRocks.push([(random() - 0.5) * 18, -17 + random() * 2.5, 4 - random() * 36, random() * 6, 0.8 + random() * 2.2]);
    // capitals that fell and lie tipped over, and drums of the shafts beside them
    const profile = [[0.001, 0], [0.7, 0], [0.74, 0.14], [0.66, 0.24], [0.78, 0.45], [1.1, 0.72], [1.34, 0.85], [1.3, 0.93], [1.46, 0.97], [1.46, 1.22], [0.001, 1.22]].map(([r, y]) => new THREE.Vector2(r, y));
    const capital = new THREE.LatheGeometry(profile, 56);
    const drum = flute(new THREE.CylinderGeometry(0.72, 0.72, 1.3, 108, 1));
    const fallen = [[-3.6, -6.3, -5, 1.15], [3.9, -8.4, -9, -1.3], [-4.4, -10.6, -13, 1.45], [3.4, -12.8, -17, -1.05], [-2.4, -13.6, -8, 1.9], [2.6, -13.8, -23, 1.2]];
    for (const [x, y, z, tip] of fallen) {
      const one = new THREE.Mesh(capital, marble);
      one.position.set(x, y, z);
      one.rotation.set(0.35, z, tip);
      const stump = new THREE.Mesh(drum, marble);
      stump.position.set(x * 1.12, y - 1.0, z + 0.4);
      stump.rotation.set(1.5, 0, z * 0.7);
      deepHall.add(one, stump);
    }
    deepHall.add(buildInstances(rockGeometry, buildStoneMaterial(melt, {colour: 0x1d3a34, vein: 0x5a8a70, roughness: 0.75, envIntensity: 0.3}), deepRocks));
    // far arches that stand in the open sea, some alone, some in rows
    const seaBays = [], seaColumns = [];
    for (let k = 0; k < 46; k += 1) {
      const side = k % 2 ? 1 : -1;
      const x = side * (13 + random() * 34), z = -random() * 130 + 20;
      if (k % 3) seaBays.push([x * 0.8, -random() * 1.6, z, (random() - 0.5) * 1.6, 1.1 + random() * 1.4, (random() - 0.5) * 0.14]);
      else seaColumns.push([x * 0.55, -random() * 4, z, 0, 0.8 + random() * 0.6, (random() - 0.5) * 0.25]);
    }
    for (let k = 0; k < 7; k += 1) for (let level = 0; level < 2; level += 1) seaBays.push([-27 + k * 9, level * 9, -92, 0, 1.5]);
    seaHall.add(buildInstances(bayGeometry, stone.rose, seaBays), buildInstances(tallColumn, stone.rose, seaColumns));
    const sand = new THREE.PlaneGeometry(130, 130, 220, 220).rotateX(-Math.PI / 2).translate(0, 0, -45);
    const spot = sand.attributes.position;
    for (let k = 0; k < spot.count; k += 1) {
      const x = spot.getX(k), z = spot.getZ(k);
      const dune = smooth(5, 22, Math.abs(x)) * (1.2 + 1.6 * Math.sin(x * 0.17 + z * 0.09) ** 2) * smooth(-8, -24, z);
      spot.setY(k, beachHigh(z + 1.6 * Math.sin(x * 0.13)) - 0.12 + dune);
    }
    sand.computeVertexNormals();
    const shore = new THREE.Mesh(sand, stone.sand);
    shore.receiveShadow = true;
    beach.add(shore);
    const rockList = [], pebbleList = [];
    for (let k = 0; k < 18; k += 1) {
      const side = k % 2 ? 1 : -1, z = -4 - random() * 46;
      rockList.push([side * (6 + random() * 16), beachHigh(z) - 0.1, z, random() * 6, 0.5 + random() * 2.1]);
    }
    for (let k = 0; k < 500; k += 1) {
      const z = 2 - random() * 34, x = (random() - 0.5) * 24;
      pebbleList.push([x, beachHigh(z + 1.6 * Math.sin(x * 0.13)) - 0.09, z, random() * 6, 0.025 + random() ** 3 * 0.13]);
    }
    for (let k = 0; k < 22; k += 1) {                  // wet boulders where the sea meets the sand, beside the flight
      const side = k % 2 ? 1 : -1, z = -5 - random() * 11;
      rockList.push([side * (2.6 + random() * 5), beachHigh(z) - 0.12, z, random() * 6, 0.16 + random() ** 2 * 0.85]);
    }
    beach.add(buildInstances(rockGeometry, stone.rose, rockList), buildInstances(rockGeometry, stone.white, pebbleList));
    beach.add(buildInstances(bayGeometry, stone.white, [[0, 1.9, -34, 0, 1.25], [-8, 1.6, -38, 0.3, 1], [9, 1.2, -41, -0.25, 0.9]]));
    beach.add(buildInstances(columnGeometry, stone.white, [[-4.2, 1.6, -30], [4.4, 1.6, -30, 0, 0.8]]));
  }
  // the stone step that stays under each tread of the last flight, wet and then dry
  const lastSteps = new THREE.InstancedMesh(new THREE.BoxGeometry(2.45, 0.16, 0.66, 6, 1, 3), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.7}), 34);
  lastSteps.receiveShadow = true;
  lastSteps.frustumCulled = false;
  beach.add(lastSteps);
  const hallGroups = [...Object.values(galleryDict).flat(), well, dropHall, deepHall, seaHall, beach];
  for (const group of hallGroups) { group.visible = false; solid.add(group); }

  const falls = buildFalls(220, light);
  solid.add(falls);
  const koiList = Array.from({length: 7}, () => buildKoi(random));
  const lilyList = Array.from({length: 4}, () => buildLily(random));
  const lampList = Array.from({length: 3}, () => buildLamp());
  const inkList = Array.from({length: 3}, () => buildInk(random));
  const moonList = Array.from({length: 2}, () => buildMoon());
  const lifeDict = {koi: koiList, lily: lilyList, lamp: lampList, ink: inkList, moon: moonList};
  const lampLight = new THREE.PointLight(0xffa040, 0, 14, 1.6);
  solid.add(...Object.values(lifeDict).flat(), lampLight);
  const frog = buildFrog(), boat = buildBoat(), towel = buildTowel(), peacock = new THREE.Group();
  frog.scale.setScalar(1.5);
  {
    const bird = buildPeacock(random);
    bird.position.y = 0.94;
    bird.rotation.y = -0.5;
    bird.scale.setScalar(1.35);
    const rail = new THREE.Mesh(buildRailGeometry(2.1), stone.white);
    const post = new THREE.Mesh(buildColumnGeometry(6, 0.24), stone.seaGreen);
    post.position.y = -6;
    peacock.add(bird, rail, post);
  }
  const guestDict = {frog, boat, towel, peacock};
  solid.add(...Object.values(guestDict));
  const shadowList = Array.from({length: 7}, () => {
    const fish = buildKoi(random);
    fish.children[0].material.color.set(0x55686c);       // a shadow with a little of its colour left
    fish.children[0].material.roughness = 0.8;
    return fish;
  });
  solid.add(...shadowList);
  const liquid = buildLiquid(light);
  solid.add(liquid);
  const flights = buildGalleryFlights();

  // 4. Each hall's sky as the light of its stone, and as the picture a ball of water shows
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  skyScene.add(buildSkyDome(light));
  const lay = (name) => {
    const one = LIGHTS[name];
    light.uZenith.value.set(one.zenith);
    light.uHorizon.value.set(one.horizon);
    light.uBelow.value.set(one.below);
    light.uSun.value.set(one.sun);
    light.uSecond.value.set(one.second);
    light.uSunDir.value.set(...one.dir).normalize();
    light.uFog.value.set(one.fog);
    light.uFogFar.value = one.far;
    light.uOil.value = name === "oil" ? 1 : 0;
    light.uCloud.value = one.cloud;
    light.uNight.value = one.night;
    shared.uTint.value.setRGB(...one.tint);
    shared.uGlow.value.set(one.glow);
    key.color.set(one.sun);
    key.intensity = one.key;
    other.color.set(one.second);
    other.intensity = 0.9;
    hemi.color.set(one.shade ?? one.horizon);
    solid.environmentIntensity = name === "morning" ? 0.36 : 1;
    light.uReach.value = name === "morning" || name === "cistern" ? 25 : 1e4;
    light.uLampOn.value = name === "cistern" ? 1 : 0;
    light.uArcade.value = name === "morning" ? 1 : 0;
    shafts.visible = name === "morning";
    hemi.groundColor.set(one.deep);
    hemi.intensity = one.hemi * 1.6;
    pool.material.uniforms.uDeep.value.set(one.deep);
    pool.material.uniforms.uFloorA.value.set(one.floor[0]);
    pool.material.uniforms.uFloorB.value.set(one.floor[1]);
  };
  const envDict = {};
  for (const name of Object.keys(LIGHTS)) {
    lay(name);
    envDict[name] = pmrem.fromScene(skyScene, 0.02, 1, 600).texture;
  }
  const cubeDict = {};
  for (const event of eventList) {
    const hall = hallAt(event.from + 0.1);
    if (cubeDict[hall.name] || !GALLERIES.includes(hall.name)) continue;
    lay(hall.name);
    solid.environment = envDict[hall.name];
    const group = galleryDict[hall.name][0];
    group.visible = true;
    pool.visible = false;
    const target = new THREE.WebGLCubeRenderTarget(512, {type: THREE.HalfFloatType});
    const cube = new THREE.CubeCamera(0.1, 600, target);
    cube.position.set(0, AXIS, -12);
    cube.update(renderer, solid);
    group.visible = false;
    pool.visible = true;
    cubeDict[hall.name] = target.texture;
  }
  // the liquid of the melt shows the cistern as one green water, without its lamps and its gold
  let waxCube = null;
  {
    lay("wax");
    solid.environment = envDict.wax;
    const group = galleryDict.cistern[0];
    const lamps = group.getObjectByName("lamps"), vault = group.getObjectByName("vault");
    const gold = vault.material;
    vault.material = buildStoneMaterial(melt, {colour: 0x2f6a5a, vein: 0xa8c8b0, roughness: 0.35});
    vault.material.side = THREE.DoubleSide;
    lamps.visible = false;
    group.visible = true;
    pool.visible = false;
    const target = new THREE.WebGLCubeRenderTarget(512, {type: THREE.HalfFloatType});
    const cube = new THREE.CubeCamera(0.1, 600, target);
    cube.position.set(0, AXIS, -12);
    cube.update(renderer, solid);
    group.visible = false;
    pool.visible = true;
    lamps.visible = true;
    vault.material = gold;
    waxCube = target.texture;
  }
  renderer.setRenderTarget(null);

  // ---- what a moment holds ----

  // The rings of a tread that stands `j` treads up the flight from where the echo starts
  const ringsOf = (t, j, strength) => {
    if (j < -0.5) return [9, 0, 9, 0];
    const then = t - Math.max(0, j) * ECHO_S;
    const number = beatNumber(then);
    const fade = strength * Math.pow(0.91, Math.max(0, j));
    const one = pulseList[number], two = pulseList[number - 1];
    return [one ? then - one.t : 9, one ? fade * (0.45 + one.s * 0.75) : 0, two ? then - two.t : 9, two ? fade * (0.45 + two.s * 0.75) : 0];
  };
  // When the unseen walker, seven treads ahead, set foot on tread `index`
  const walkAtBeat = pulseList.map((pulse) => walked(pulse.t + 0.001));
  const footAge = (t, index) => {
    let low = 0, high = walkAtBeat.length;
    while (low < high) { const middle = (low + high) >> 1; if (walkAtBeat[middle] + 7 < index) low = middle + 1; else high = middle; }
    return pulseList[low] ? t - pulseList[low].t : 9;
  };

  const eye = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const placeLife = (thing, matrix, offset, scale) => {
    matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    thing.position.set(...offset).applyQuaternion(dummy.quaternion).add(dummy.position);
    thing.quaternion.copy(dummy.quaternion);
    thing.scale.setScalar(scale);
    thing.visible = true;
  };
  const shift = new THREE.Matrix4();

  // the treads of the gallery round the walk `c`, as {matrix, flight, index, k, seed}
  function galleryTreads(period) {
    const list = [];
    for (let q = period - 1; q <= period + 3; q += 1) {
      shift.makeTranslation(0, 0, -q * PERIOD);
      flights.forEach((flight, number) => {
        flight.matrices.forEach((matrix, k) => {
          list.push({matrix: new THREE.Matrix4().multiplyMatrices(shift, matrix), flight: number, lead: flight.lead, k, index: q * 30 + k, seed: ((number * 37 + k * 13 + 101) % 97) / 97});
        });
      });
    }
    return list;
  }

  // 5. The views of the gallery and the sea: the camera in the hall as it lies, then turned with it
  function frameWalk(view, t, c, age, angle) {
    const z = -c * RUN, road = roadHigh(c);
    const ahead = (n, high = 0, x = 0) => new THREE.Vector3(x, roadHigh(c + n) + high, z - n * RUN);
    up.set(0, 1, 0);
    let fov = 56;
    const side = view.side;
    const sway = Math.sin(t * 0.37) * 0.3;
    if (view.name === "close") {
      eye.copy(ahead(0.8, 1.7 + age * 0.04, side * (2.0 - age * 0.06)));       // high enough that each tread is seen by itself
      look.copy(ahead(4.6, -0.15, -side * 0.15));
      fov = 46;
    } else if (view.name === "under") {
      eye.set(side * (1.9 - age * 0.2), Math.max(0.3, road - 1.9), z + 0.4);
      look.copy(ahead(5.5, 0.5));
      fov = 64;
    } else if (view.name === "across") {
      eye.set(side * (6.3 - age * 0.2), 6.6 - age * 0.1, z + 3.5);
      look.set(-side * 2, 4.8 + sway, z - 9);
      fov = 62;
    } else if (view.name === "high") {
      eye.copy(ahead(-2, 4.4 - age * 0.15, side * 3.4));
      look.copy(ahead(7, -0.4));
      fov = 56;
    } else {                                                   // walk, and the walk that turns
      const higher = view.hall.name === "morning" ? 0.65 : 0;      // over pale stone one looks down more, so the treads part
      eye.copy(ahead(-0.6, 2.05 + higher + 0.04 * Math.sin(c * Math.PI), side * (0.85 + higher + sway * 0.4)));
      eye.y = Math.max(eye.y, road + 1.7);
      look.copy(ahead(6.5 - higher, -higher * 0.5, -side * 0.1));
      fov = 58;
    }
    rotateAbout(eye, angle);
    rotateAbout(look, angle);
    up.set(-Math.sin(angle), Math.cos(angle), 0);
    return fov;
  }

  function drawGallery(t, now, view, beat) {
    const c = walked(t), age = t - view.from;
    let fov = 56;
    const barS = 1.95;
    const angle = view.name === "turn" ? mix(view.rollFrom, view.roll, smooth(0, barS, age)) : view.roll;
    const side = Math.round(view.roll / (Math.PI / 2)) % 4;
    const walkSide = view.name === "turn" && age < barS * 0.5 ? Math.round(view.rollFrom / (Math.PI / 2)) % 4 : side;
    const period = Math.floor((c * RUN) / PERIOD);
    fov = frameWalk(view, t, c, age, angle);
    const isSea = view.hall.name === "sea";
    let hide = () => false;
    if (view.name === "sign") {
      const at = -walked(view.from + 2) * RUN - 8;
      eye.set(2.9 + age * 0.12, 6.4 - age * 0.18, at + 3.6);
      look.set(2.7, 0, at);
      up.set(0, 1, 0);
      fov = isTall ? 62 : 54;
      pool.material.uniforms.uNameAt.value.set(2.7, at, 5.6, 1);
      hide = (tread) => tread.lead === 0 || tread.lead === 1 || (tread.lead < 0 && Math.abs(tread.matrix.elements[14] - at) < 7 && tread.matrix.elements[12] > -1);
    }
    let organZ = null;
    if (view.name === "organ") {
      organZ = -walked(view.from) * RUN - 14;
      eye.set(Math.sin(age * 0.5) * (isTall ? 0.6 : 1.5), 4.8 - age * 0.1, organZ + (isTall ? 15.5 : 10.8) - age * 0.3);
      look.set(0, isTall ? 4.6 : 3.3, organZ);
      up.set(0, 1, 0);
      fov = isTall ? 60 : 56;
      hide = (tread) => tread.lead === 0 || (tread.matrix.elements[14] > organZ - 5 && tread.matrix.elements[14] < organZ + 16 && tread.matrix.elements[13] < 9);
    }
    // the hall itself
    if (isSea) seaHall.visible = true;
    else {
      const group = galleryDict[view.hall.name][0];
      group.visible = true;
      group.position.z = -period * PERIOD;
    }
    if (isSea) seaHall.position.z = -c * RUN * 0.55;

    // the treads
    const bands = song.bandsAt(t);
    const echoFrom = c + 2.5;
    for (const tread of galleryTreads(period)) {
      if (hide(tread)) continue;
      if (isSea && tread.lead !== 0) continue;
      const isWay = tread.lead === walkSide;
      const j = tread.lead >= 0 ? tread.index - echoFrom : tread.k;
      const rings = ringsOf(t, j, isWay ? 1.25 : 0.6);
      const step = isWay && tread.index > c ? footAge(t, tread.index) : 9;
      const lit = Math.max(0, Math.exp(-Math.max(0, rings[0]) * 8) * rings[1] - 0.2) * 0.3;
      if (tread.lead >= 0 && !isWay && tread.k >= 21) continue;       // the flights along the walls end and begin again
      // by morning and seen from high up, few flights: the eye has one stair to follow
      const isTurning = view.name === "turn" && (tread.lead === Math.round(view.rollFrom / (Math.PI / 2)) % 4 || tread.lead === side);
      if (view.hall.name === "morning" && isWay && view.name !== "under" && tread.index > c + 20) continue;       // the far end of the way does not pile up
      if ((view.hall.name === "morning" || view.hall.name === "cistern") && !isWay && !isTurning) {
        if (tread.flight < 4 || tread.flight >= 7) continue;          // the way, and three crossing flights
      }
      water.add(tread.matrix, rings, [0, 0, step >= 0 && step < 3 ? step : 9, tread.index % 2 ? 1 : -1], [tread.seed, lit, 0, 0]);
    }
    if (isSea && organZ === null) drawSeaFlights(t, c);

    // life in the water of the way
    const counts = {koi: 0, lily: 0, lamp: 0, ink: 0, moon: 0};
    const living = {4: "koi", 8: "lily", 11: "koi", 14: "lamp", 19: "ink", 23: "moon", 27: "koi"};
    const sideAngle = walkSide * Math.PI / 2;
    const treadUp = new THREE.Vector3(-Math.sin(sideAngle), Math.cos(sideAngle), 0);
    const wayMatrix = (index) => {
      const place = rotateAbout(new THREE.Vector3(0, stepHigh(index + walkSide * 9), -index * RUN), sideAngle);
      return treadMatrix(place, new THREE.Vector3(0, 0, -1), treadUp);
    };
    const put = (kind, matrix, index) => {
      if (isSea && (kind === "lamp" || kind === "moon")) return;       // out here their glow would read as more suns
      const thing = lifeDict[kind][counts[kind]++];
      if (!thing) return;
      const sign = index % 2 ? 1 : -1;
      if (kind === "koi") {
        const round = t * 0.55 + index;
        placeLife(thing, matrix, [Math.cos(round) * 0.7, -0.015, Math.sin(round) * 0.13], 0.95);
        thing.rotateY(-round - Math.PI / 2 + Math.PI);
      } else if (kind === "lily") placeLife(thing, matrix, [sign * 0.35, 0.1, 0], 0.9);
      else if (kind === "lamp") {
        placeLife(thing, matrix, [sign * 0.75, -0.085, 0], 0.55);
        lampLight.position.copy(thing.position).addScaledVector(treadUp, 0.5);
        lampLight.intensity = 9 * (0.8 + 0.3 * now.kick);
      } else if (kind === "ink") placeLife(thing, matrix, [sign * 0.5, 0, 0], 1);
      else placeLife(thing, matrix, [-sign * 0.55, 0.01, 0], 1.25);
      thing.show?.(t, now);
    };
    if (view.name !== "sign" && view.name !== "organ") {
      for (let index = Math.floor(c) + 3; index < c + 28; index += 1) {          // none right under the eye
        const kind = view.guest === "koi" && index < c + 14 ? null : living[((index % 30) + 30) % 30];
        if (kind) put(kind, wayMatrix(index), index);
      }
    }

    // the guest
    if (view.guest === "koi") {
      // dark calm fish of an arm's length in every second tread from the nearest one on, so one is always close
      let number = 0;
      for (let index = Math.floor(c) + 2; index < c + 13 && number < shadowList.length; index += 1) {
        if (index % 2) continue;
        const fish = shadowList[number++];
        const round = t * 0.7 + index * 1.9;
        const sense = index % 4 ? 1 : -1;
        placeLife(fish, wayMatrix(index), [view.side * 0.3 + Math.sin(round) * 0.42 * sense, -0.01, Math.cos(round) * 0.07], 1.2);
        fish.rotateY((Math.cos(round) * sense > 0 ? 0 : Math.PI) + Math.sin(round * 2) * 0.22);
        fish.show(t);
      }
    } else if (view.guest) {
      const thing = guestDict[view.guest];
      const near = Math.round(walked(view.from) + (view.name === "close" ? 7.5 : 8.5));
      thing.visible = true;
      // the frog and the boat go along with the walker, a hop on each beat, and so stay in the front of the picture
      const at = (number) => Math.round(walked(pulseList[Math.max(0, number)].t + 0.001) + (view.name === "close" ? 5.2 : 4.2));
      const hop = (size, x) => {
        const from = wayMatrix(at(beat.number - 1)), to = wayMatrix(at(beat.number));
        const rise = smooth(0, 0.6, beat.share);
        placeLife(thing, from, [x, 0.105, 0], size);
        const next = new THREE.Vector3().setFromMatrixPosition(to).sub(new THREE.Vector3().setFromMatrixPosition(from));
        thing.position.addScaledVector(next, rise).addScaledVector(treadUp, Math.sin(rise * Math.PI) * 0.32);
      };
      if (view.guest === "peacock") {
        thing.position.copy(rotateAbout(new THREE.Vector3(-view.side * 2.55, roadHigh(near) - 0.9, -near * RUN - 1), angle));
        thing.rotation.set(0, view.side > 0 ? 0.35 : Math.PI - 0.35, angle, "ZYX");
      } else if (view.guest === "boat") {
        hop(1.7, view.side * 0.35);                         // it climbs the stairs
        thing.rotateY(view.side * 0.7 + Math.sin(t * 1.7) * 0.25);
        thing.rotateZ(Math.sin(t * 3) * 0.05 + now.kick * 0.06);
      } else if (view.guest === "frog") {
        hop(2.4, view.side * 0.4);
        thing.rotateY(view.side > 0 ? -0.6 : -2.5);
        thing.show(t, now);
      } else placeLife(thing, wayMatrix(near - 1), [-view.side * 0.6, 0.105, 0.02], 1);      // on the water, not in it
    }

    // the great flight that is an equalizer
    if (organZ !== null) drawOrgan(t, now, bands, organZ);
    // thin falls between the flights
    if (!isSea && view.name !== "sign" && view.name !== "high") {      // from above, a fall near the lens is only a smear
      for (let q = period; q <= period + 2; q += 1) {
        for (let k = 0; k < 14; k += view.hall.name === "morning" || view.hall.name === "cistern" ? 2 : 1) {
          const x =(k % 2 ? 1 : -1) * (2.4 + ((k * 7) % 5) * 0.95);
          const z = -q * PERIOD - (k * 24) / 14 - 0.7;
          const share = (k * 0.137 + 0.03) % 1;
          const band = song.bandAt(t, share);
          if (organZ !== null && z > organZ - 3) continue;
          const top = 3.4 + ((k * 5) % 7) * 0.95;
          falls.add(x, top, z, 0.025 + band * band * 0.2, top, band, share);
          shift.makeTranslation(x, top + 0.02, z);
          shift.multiply(new THREE.Matrix4().makeScale(0.42, 1, 0.85));
          water.add(shift, ringsOf(t, k % 5, 0.7), [0, 0, 9, 0], [share, band * 0.4, 0, 0]);
        }
      }
    }
    return fov;
  }

  function drawSeaFlights(t, c) {
    const chance = buildRandom(29);
    for (let number = 0; number < 16; number += 1) {
      const side = number % 2 ? 1 : -1;
      const x = side * (5.5 + chance() * 17), z = -Math.floor(c * RUN / 70) * 70 - chance() * 70;
      const heading = chance() * Math.PI * 2, roll = chance() < 0.3 ? (chance() - 0.5) * 2.4 : 0;
      const forward = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading));
      const treadUp = new THREE.Vector3(0, 1, 0).applyAxisAngle(forward, roll);
      for (const back of [0, -70]) {
        for (let k = 0; k < 18; k += 1) {
          const place = new THREE.Vector3(x, -0.25, z + back).addScaledVector(forward, k * RUN * 0.9).addScaledVector(treadUp, k * (0.3 + (number % 4) * 0.13));
          water.add(treadMatrix(place, forward, treadUp), ringsOf(t, k, number % 5 ? 0 : 0.7), [0, 0, 9, 0], [(number * 7 + k) % 23 / 23, 0, 0, 0]);
        }
      }
    }
  }

  function drawOrgan(t, now, bands, z) {
    const run = isTall ? 0.2 : 0.36, rise = isTall ? 0.03 : 0.022;
    const place = new THREE.Vector3(), turn = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2);
    const scale = new THREE.Vector3(0.62, 1.9, run / 0.8);         // thick, so the line of them is read as the bars' tops
    for (let k = 0; k < ORGAN; k += 1) {
      const band = bands[k];
      const lift = Math.pow(band, 1.6) * (isTall ? 8.5 : 5.2);        // a tall picture has the height for it
      const x = (k - (ORGAN - 1) / 2) * run;
      const y = 1.1 + k * rise + lift;
      place.set(x, y, z);
      shift.compose(place, turn, scale);
      // the low sounds are one colour of the oil, the high ones another
      water.add(shift, ringsOf(t, k / 4, 0.5), [0, 0.35, 9, 0], [(k % 17) / 17, 0.35 + band * band * 1.8, 0, 0]);
      // it spills over its front edge, all the way to the pool
      falls.add(x, y - 0.02, z + 0.82, run * 0.3 + band * run * 0.1, y, 0.75 + band * 0.75, k / ORGAN);
    }
  }

  // the small halls
  function drawDrop(t, now, view) {
    dropHall.visible = true;
    const age = t - view.from;
    // a drop falls in every bar and strikes on its first beat; the drop, its ring and the echo are the light of this room
    const first = beatNumber(view.hall.from + 0.05);
    const strikes = [];
    for (let number = first + 1; number < pulseList.length && pulseList[number].t < view.hall.to; number += 4) strikes.push(pulseList[number].t);
    shared.uBoost.value = 1.55;
    key.intensity *= 0.6;
    hemi.intensity *= 0.6;
    light.uSun.value.multiplyScalar(0.45);                          // no spark of the pool beside them
    const count = 12;
    for (let k = 0; k < count; k += 1) {
      const place = new THREE.Vector3(Math.sin(k * 0.42) * 0.9, 1.7 + k * 0.27, -k * 0.95);
      const matrix = treadMatrix(place, new THREE.Vector3(Math.cos(k * 0.42) * 0.4, 0, -1).normalize(), UP);
      const rings = [9, 0, 9, 0];
      let slot = 0, lit = 0;
      // after a strike the same tread rings again and again, weaker, as the echo of the song
      for (let number = strikes.length - 1; number >= 0 && slot < 2; number -= 1) {
        for (let echo = 3; echo >= 0 && slot < 2; echo -= 1) {
          const since = t - strikes[number] - k * 0.366 - echo * 0.45;          // the echo here is slow: three eighths of a second a tread
          if (since < 0 || since > 1.6) continue;
          const strength = Math.pow(0.86, k) * Math.pow(0.68, echo);
          rings[slot * 2] = since * 0.68;
          rings[slot * 2 + 1] = 2.6 * strength;
          lit += Math.exp(-since * 3) * strength;
          slot += 1;
        }
      }
      water.add(matrix, rings, [0, 0, 9, 0], [k / 13, lit * 0.8, 0, 0]);
    }
    for (const strike of strikes) {
      const falling = strike - t;
      if (falling < 0 || falling > 1.25) continue;
      const y = 1.83 + 4.9 * falling * falling * 1.25;
      shift.compose(new THREE.Vector3(0, y, 0), new THREE.Quaternion(), new THREE.Vector3(0.16, 0.16 * (1 + falling * 1.4), 0.16));
      water.add(shift, [9, 0, 9, 0], [0, 0, 9, 0], [0.3, 2.2, 1, 0]);
    }
    for (const strike of strikes) {                                   // and it bursts into a crown of small drops
      const since = t - strike;
      if (since < 0 || since > 0.8) continue;
      for (let k = 0; k < 14; k += 1) {
        const angle = k * 0.449, out = 0.15 + since * (0.8 + (k % 3) * 0.25);
        shift.compose(new THREE.Vector3(Math.cos(angle) * out, 1.83 + since * (2.4 + (k % 4) * 0.3) - since * since * 4.6, Math.sin(angle) * out * 0.5), new THREE.Quaternion(), new THREE.Vector3().setScalar(0.055 * (1 - since)));
        water.add(shift, [9, 0, 9, 0], [0, 0, 9, 0], [k / 14, 0.5, 1, 0]);
      }
    }
    up.set(0, 1, 0);
    if (view.name === "drop") { eye.set(1.5 - age * 0.1, 3.25 - age * 0.05, 2.9 - age * 0.14); look.set(0, 1.9, -0.6); return 48; }
    if (view.name === "dropside") { eye.set(-3.4 + age * 0.2, 2.3, 1.2 - age * 0.3); look.set(0.3, 2.3, -2.4); return 56; }
    if (view.name === "droprow") { eye.set(0.5, 3.1 + age * 0.1, 3.3); look.set(-0.1, 2.6, -4); return 52; }
    eye.set(0.02, 5.6 - age * 0.2, 0.5);
    look.set(0, 1.7, -0.25);
    up.set(0, 0, -1);
    return 46;
  }

  function drawDeep(t, now, view) {
    deepHall.visible = true;
    pool.visible = false;
    const gone = walked(t) - walked(view.hall.from);
    const treadAt = (k) => new THREE.Vector3(Math.sin(k * 0.16) * 1.3, 1.5 - k * 0.42, -k * 0.62);
    for (let k = -6; k < 48; k += 1) {
      const place = treadAt(k);
      water.add(treadMatrix(place, treadAt(k + 1).sub(place).setY(0).normalize(), UP), ringsOf(t, k - gone * 0.55 - 3, 1.1), [0, 0, 9, 0], [(k + 6) / 54, 0, 0, 0]);
    }
    const c = gone * 0.55;
    eye.copy(treadAt(c)).add(new THREE.Vector3(view.name === "deepside" ? -3.3 : 0.9, view.name === "deepside" ? 0.8 : 2.1, 1.4));
    look.copy(treadAt(c + 6)).add(new THREE.Vector3(0, -0.2, 0));
    up.set(0, 1, 0);
    const lampAt = treadAt(15);
    lampList[0].position.copy(lampAt).add(new THREE.Vector3(0.85, 0.09, 0));
    lampList[0].rotation.set(0, 0, 0);
    lampList[0].scale.setScalar(2.2);
    lampList[0].visible = true;
    lampLight.position.copy(lampAt).add(new THREE.Vector3(0.7, 0.8, 0));
    lampLight.intensity = 30 * (0.8 + 0.3 * now.kick);
    for (let k = 0; k < 6; k += 1) {
      const round = t * 0.4 + k * 2;
      koiList[k].position.copy(treadAt(3 + k * 5)).add(new THREE.Vector3(Math.cos(round) * 2.2, 0.7 + Math.sin(k), Math.sin(round) * 1.2));
      koiList[k].rotation.set(0, -round - Math.PI / 2, 0);
      koiList[k].scale.setScalar(1.3);
      koiList[k].visible = true;
      koiList[k].show(t);
    }
    return 60;
  }

  function drawWell(t, now, view) {
    well.visible = true;
    const age = t - view.from;
    const spiral = (i, radius, lift, sense) => new THREE.Vector3(Math.cos(i * 0.25 * sense) * radius, 0.7 + i * lift, Math.sin(i * 0.25 * sense) * radius);
    for (const [count, radius, lift, sense, strength] of [[150, 4.5, 0.21, 1, 1.2], [96, 6.9, 0.33, -1, 0.7]]) {
      for (let i = 0; i < count; i += 1) {
        const place = spiral(i, radius, lift, sense);
        const forward = spiral(i + 1, radius, 0, sense).sub(spiral(i, radius, 0, sense)).normalize();
        const rings = ringsOf(t, i - (view.name === "welldown" ? 60 : 4), strength);
        water.add(treadMatrix(place, forward, UP), rings, [0, 0, 9, 0], [(i % 31) / 31, Math.max(0, Math.exp(-Math.max(0, rings[0]) * 7) * rings[1] - 0.2), 0, 0]);
      }
    }
    const turn = age * 0.14 + 0.6;
    up.set(Math.cos(turn), 0, Math.sin(turn));
    if (view.name === "wellup") {
      eye.set(Math.cos(turn) * 1.2, 1.3 + age * 0.9, Math.sin(turn) * 1.2);
      look.set(0, eye.y + 20, 0);
      return 74;
    }
    eye.set(Math.cos(turn) * 1.5, 27 - age * 1.6, Math.sin(turn) * 1.5);
    look.set(0, 0, 0);
    return 68;
  }

  function drawBeach(t, now, view) {
    beach.visible = true;
    const age = t - view.from, begun = view.hall.from;
    const tone = new THREE.Color(), wet = new THREE.Color(0x3d5a52), dry = new THREE.Color(0xe8d6b4);
    for (let k = 0; k < 34; k += 1) {
      const z = 2 - k * 0.8;
      const y = Math.max(0.24 + Math.sin(k * 0.4) * 0.03, beachHigh(z) + 0.14) + k * 0.018;
      const dried = smooth(0, 1.6, t - (begun + 1.2 + k * 0.23));
      shift.makeTranslation(0, y, z);
      const rings = ringsOf(t, k - 3, 1.1 * (1 - dried));
      water.add(shift, rings, [0, 0, footAge(t, walked(t) + k - 5), k % 2 ? 1 : -1], [k / 34, 0, 0, dried]);
      shift.makeTranslation(0, y - 0.17, z);
      lastSteps.setMatrixAt(k, shift);
      lastSteps.setColorAt(k, tone.copy(wet).lerp(dry, dried));
    }
    lastSteps.instanceMatrix.needsUpdate = true;
    lastSteps.instanceColor.needsUpdate = true;
    lastSteps.material.roughness = 0.45;
    up.set(0, 1, 0);
    if (view.guest === "towel") {
      placeLife(towel, new THREE.Matrix4().makeTranslation(0, Math.max(0.24, beachHigh(-7.6) + 0.14) + 0.22, -7.6), [-view.side * 0.6, 0.07, 0.1], 1);
    }
    if (view.name === "beachside") { eye.set(6.5 - age * 0.2, 2.6, -1 - age * 0.4); look.set(-0.5, 0.6, -10 - age * 0.3); return 54; }
    eye.set(view.side * 1.7, 3.3 + age * 0.12, 6.2 - age * 0.55);
    look.set(0, 0.9 + age * 0.04, -9 - age * 0.5);
    return 56;
  }

  // 6. The extreme events
  function drawEvent(t, now, event, beat) {
    const hall = hallAt(event.from + 0.1);
    const age = t - event.from, length = event.to - event.from;
    const c = walked(event.from), period = Math.floor((c * RUN) / PERIOD);
    const z = -c * RUN;
    const group = galleryDict[hall.name][0];
    group.visible = true;
    group.position.z = -period * PERIOD;
    up.set(0, 1, 0);
    const near = galleryTreads(period).filter((tread) => {
      const at = tread.matrix.elements[14] - z;
      return at < 1 && at > -26;
    });
    if (event.kind === "fallup") {
      const centre = new THREE.Vector3(0, AXIS, z - 13);
      shared.uBoost.value = 1 + 0.15 * smooth(0.2, 1.5, age) * (1 - smooth(length - 2, length - 0.4, age));
      const {radius} = drawFallup(water, near, age, length, centre, age * 0.5);
      const rest = galleryTreads(period).filter((tread) => tread.matrix.elements[14] - z <= -26);
      for (const tread of rest) if (age < 1 || age > length - 0.6) water.add(tread.matrix, [9, 0, 9, 0], [0, 0, 9, 0], [tread.seed, 0, 0, 0]);
      liquid.visible = radius > 0.05;
      liquid.position.copy(centre);
      liquid.scale.setScalar(radius * (1 + 0.05 * now.kick));
      liquid.rotation.set(0.15, age * 0.45, 0.1);
      Object.assign(liquid.uniforms.uCube, {value: cubeDict[hall.name]});
      liquid.uniforms.uShape.value = 0;
      liquid.uniforms.uWobble.value = 0.045 + 0.06 * now.bass;
      liquid.uniforms.uRainbow.value = 0.6;
      // the ball lights the hall while it hangs there
      const glowing = smooth(1, 4, age) * (1 - smooth(length - 3, length - 0.5, age));
      key.intensity *= 1 + glowing * 0.7;
      hemi.intensity *= 1 + glowing * 0.9;
      light.uFogFar.value *= 1 + glowing * 0.6;
      const swing = Math.sin(age * 0.42 - 0.7);
      eye.set(swing * 2.6, AXIS - 1.6 + age * 0.16, z + 2.4 - smooth(3, 6, age) * 1.4);
      look.set(0, AXIS, z - 13);
      return 58;
    }
    if (event.kind === "fan") {
      const centre = new THREE.Vector3(0, AXIS, z - 12);
      drawFan(water, near, age, length, centre, beat.share, beat.number);
      const away = smooth(0.9, 2.4, age) * (1 - smooth(length - 2.2, length - 0.8, age));
      group.visible = away < 0.5;
      pool.visible = away < 0.5;
      // a deep night of oil behind the flower, so its treads stand out
      light.uOil.value = Math.max(light.uOil.value, away * 0.45);
      light.uZenith.value.lerp(new THREE.Color(0x040a24), away);
      light.uHorizon.value.lerp(new THREE.Color(0x10204a), away);
      light.uBelow.value.lerp(new THREE.Color(0x02060f), away);
      light.uFog.value.lerp(new THREE.Color(0x0a1434), away);
      light.uCloud.value *= 1 - away;
      light.uFogFar.value = mix(light.uFogFar.value, 130, away);
      shared.uTint.value.lerp(new THREE.Color(0.7, 0.95, 0.95), away);
      shared.uBoost.value = 1 + away * (1.5 + 0.6 * now.kick);
      // the eye of the flower: a turning body of water about which all of it goes
      liquid.visible = away > 0.05;
      liquid.position.copy(centre).add(new THREE.Vector3(0, 0, -11));
      liquid.scale.setScalar(1.7 * away * (1 + 0.16 * beat.power * Math.exp(-beat.age * 6)));
      liquid.rotation.set(0.2, age * 0.9, age * 0.4);
      liquid.uniforms.uCube.value = cubeDict[hall.name];
      liquid.uniforms.uShape.value = 0;
      liquid.uniforms.uWobble.value = 0.3;
      liquid.uniforms.uRainbow.value = 1.6;
      const axisSwing = Math.sin(age * 0.5) * 1.3;
      // far enough back that the open flower is whole in the picture, in the tall one too
      eye.set(axisSwing, AXIS + Math.sin(age * 0.33) * 0.8, z + 8.5 - smooth(2, length - 2, age) * 2 + away * (isTall ? 11 : 4));
      look.copy(centre).add(new THREE.Vector3(0, 0, -6));
      up.set(Math.sin(age * 0.09), Math.cos(age * 0.09), 0);
      return 58;
    }
    // melt
    const melted = smooth(0.4, 3.6, age) * (1 - smooth(length - 3, length - 0.3, age));
    melt.uMelt.value = melted;
    const second = galleryDict[hall.name][1];
    if (age > length * 0.55) {                    // it sets again in another shape
      group.visible = false;
      second.visible = true;
      second.position.z = group.position.z;
    }
    for (const tread of near) {
      tread.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
      const slump = clamp(melted * 1.5 - tread.seed * 0.5);
      dummy.position.y = mix(dummy.position.y, 0.15 + tread.seed * 0.3, slump * slump);
      shift.compose(dummy.position, dummy.quaternion, dummy.scale.multiplyScalar(1 - slump * 0.45));
      water.add(shift, ringsOf(t, tread.k, 0.8), [0, slump * 0.7, 9, 0], [tread.seed, 0, slump * 0.8, 0]);
    }
    // the sky goes dark, so the one liquid form stands bright before it
    const dark = smooth(0.8, 3, age) * (1 - smooth(length - 3, length - 0.8, age));
    light.uOil.value = mix(light.uOil.value, 0.42, dark);
    light.uZenith.value.lerp(new THREE.Color(0x12062c), dark);
    light.uHorizon.value.lerp(new THREE.Color(0x3a1450), dark);
    light.uBelow.value.lerp(new THREE.Color(0x06061a), dark);
    light.uFog.value.lerp(new THREE.Color(0x1c0c34), dark);
    light.uCloud.value *= 1 - dark;
    const centre = new THREE.Vector3(0, AXIS - 0.3, z - 14);
    drawRisingStairs(water, age, length, centre, age);
    const grown = smooth(1.2, 4, age) * (1 - smooth(length - 2.6, length - 0.7, age));
    liquid.visible = grown > 0.02;
    liquid.position.copy(centre).add(new THREE.Vector3(0, -(1 - grown) * 6, 0));
    liquid.scale.setScalar(Math.max(0.01, 3.1 * grown * (1 + 0.05 * beat.power * Math.exp(-beat.age * 6))));
    liquid.rotation.set(0, 0, 0);
    // it shows the green cistern in itself, and the stone turns to a dark water
    liquid.uniforms.uCube.value = waxCube;
    if (melted > 0.35) solid.environment = envDict.wax;
    liquid.uniforms.uShape.value = smooth(2.5, 4.5, age) * (1 - smooth(length - 3.6, length - 2.2, age));
    liquid.uniforms.uWobble.value = 0.07 + 0.12 * now.bass;
    liquid.uniforms.uRainbow.value = 1.1;
    liquid.uniforms.uSpin.value = age * 1.1;
    eye.set(Math.sin(age * 0.36 - 1) * 3.4, 3.2 + age * 0.22, z + 2.6 - age * 0.18);
    look.set(0, AXIS - 0.4, z - 14);
    return 60;
  }

  function draw(t, now) {
    const view = viewAt(t), event = eventAt(t), beat = beatAt(t);
    const hall = event ? hallAt(event.from + 0.1) : view.hall;
    lay(hall.name);
    solid.environment = envDict[hall.name];
    light.uTime.value = t;
    light.uBass.value = now.bass * (0.6 + 0.6 * now.kick);
    for (const group of hallGroups) group.visible = false;
    for (const list of Object.values(lifeDict)) for (const thing of list) thing.visible = false;
    for (const thing of [...Object.values(guestDict), ...shadowList]) thing.visible = false;
    liquid.visible = false;
    shared.uBoost.value = hall.name === "morning" ? 0.55 : 1;      // before pale stone the water needs less light of its own
    pool.visible = true;
    melt.uMelt.value = 0;
    lampLight.intensity = 0;
    pool.material.uniforms.uNameAt.value.w = 0;
    water.start();
    falls.start();

    let fov;
    if (event) fov = drawEvent(t, now, event, beat);
    else if (hall.name === "drop") fov = drawDrop(t, now, view);
    else if (hall.name === "deep") fov = drawDeep(t, now, view);
    else if (hall.name === "well") fov = drawWell(t, now, view);
    else if (hall.name === "beach") fov = drawBeach(t, now, view);
    else fov = drawGallery(t, now, view, beat);
    water.finish();
    falls.finish();

    camera.position.copy(eye);
    camera.up.copy(up);
    camera.lookAt(look);
    // the picture kicks in a little on each beat
    const push = beat.power * Math.exp(-beat.age * 9) * (event ? 0.035 : 0.018);
    camera.fov = (isTall ? Math.min(92, fov * 1.42) : fov) * (1 - push);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    mirrorCameraAt(camera, mirrorCamera, 0);
    key.target.position.copy(eye).lerp(look, 0.6);
    key.position.copy(key.target.position).addScaledVector(light.uSunDir.value, 45);
    other.target.position.copy(key.target.position);
    other.position.copy(key.target.position).add(new THREE.Vector3(-light.uSunDir.value.x * 30, 12, 14));
    pool.position.z = Math.round(eye.z);
    const feet = feetOf[hall.name === "oil" || hall.name === "blue" ? "morning" : hall.name] ?? [];
    pool.material.uniforms.uPeriod.value = 6;
    pool.material.uniforms.uFeet.value.forEach((one, k) => one.set(feet[k]?.[0] ?? 0, 0, feet[k]?.[1] ?? 0));
    pool.material.uniforms.uPath.value = hall.name === "sea" ? 1 : 0;
    pool.material.uniforms.uMirrorShare.value = hall.name === "sea" ? 0.35 : hall.name === "morning" ? 0.12 : 0.2;
    // the last rings on the pool, under the eye's way
    const rings = pool.material.uniforms.uRings.value;
    for (let k = 0; k < 4; k += 1) {
      const pulse = pulseList[beat.number - k];
      const spot = pulse ? -walked(pulse.t) * RUN - 6 : 0;
      if (hall.name === "sign" || !pulse) rings[k].set(0, 0, 9, 0);
      else rings[k].set(((beat.number - k) % 2 ? 1.6 : -1.6), hall.name === "drop" ? -2 : spot, t - pulse.t, hall.name === "drop" ? 0.3 : view.name === "high" ? 0 : view.name === "sign" ? 0.25 : pulse.s);
    }
    pipeline.bloom.strength = 0.34 + 0.2 * now.kick;
    pipeline.render(t, {solid, holder, camera, mirrorCamera, water, shared, pool}, now.snare * 0.3 + (event ? now.kick * 0.5 : 0));
  }

  return {draw, facts: () => ({
    events: eventList.map((event) => ({kind: event.kind, from: +event.from.toFixed(2), to: +event.to.toFixed(2)})),
    views: viewList.map((view) => `${view.from.toFixed(1)} ${view.hall.name}/${view.name}${view.guest ? "+" + view.guest : ""}`),
    spans: song.findExtremeSpans(0.88).map((span) => [+span.from.toFixed(1), +span.to.toFixed(1)]),
  })};
}
