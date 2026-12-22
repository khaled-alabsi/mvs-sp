// A giant golden crown hangs on chains in a dark gothic throne hall. Its sixteen spikes, the stained-glass windows, the rose window and the candles are
// equalizers, each part with a band of its own. On every beat something strikes: the crown drops on its chains, a ring runs over the floor, and in
// each view one guest at most moves with it: bells, a battering ram at the gate, fire from iron bowls or torn banners. Where the song is loud the
// hall burns and molten gold runs. In each of the loudest parts one of two things happens, picked at random: the crown glows, its chains snap and it
// falls through the floor into a lake of gold ("fall"), or the gate and the walls burst and the hall flies apart round the crown in a storm of fire
// ("collapse"). When the loud part ends the hall is put together again.
import * as THREE from "three";
import {buildDebris, buildFireballs} from "../kit/arsenal.js";
import {buildChains, buildCrownPiece, RADIUS, SPIKES} from "../kit/regalia.js";
import {buildHall, FAR, NEAR, WALL, WINDOW_Z} from "../kit/throne.js";
import {buildBanners, buildBells, buildBraziers, buildCandles, buildFlames, buildGoldSurroundings, buildMotes, buildRam, buildShafts, buildStormSky, buildVortex} from "../kit/thronefire.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const HANG = 18;                 // how high the middle of the crown hangs
const DOWN = 0.2;                // and how high it lies after its fall
const FALL_S = 1.15;
const HEAL_S = 2.2;              // the hall is put together again in so long
const SHOT_BEATS = 8;
const GUEST_QUIET = ["bells", "banners"];
const GUEST_LOUD = ["ram", "braziers", "bells"];
const DRIPS = 110;
const ORBITERS = 300;
const EMBERS = 9000;

// Which loud parts bring the fall and which the collapse; both are shown where there are two
function planEvents(song, random, pulseList) {
  const beatNear = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const long = ({from, to}) => Math.min(to, song.seconds) - from >= 7;
  let spanList = song.findExtremeSpans(0.9).filter(long);
  if (!spanList.length) spanList = song.findExtremeSpans(0.8).filter(long);
  const order = random() < 0.5 ? ["fall", "collapse"] : ["collapse", "fall"];

  return spanList.map((span, number) => {
    const from = beatNear(span.from);
    const to = beatNear(Math.min(span.to, song.seconds - 1.5));
    const loose = beatNear(from + clamp((to - from) * 0.3, 2.5, 6.5));
    return {kind: order[number % 2], from, to, loose, impact: loose + FALL_S, side: random() < 0.5 ? -1 : 1};
  });
}

export function buildCrown({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 50, glow: 0.3, glowRadius: 0.45, glowFrom: 0.92, background: 0x05040a, tallWider: 1.45, contrast: 0.42});
  const {scene, camera, isTall} = stage;
  scene.fog = new THREE.FogExp2(0x0d0a18, 0.0058);
  const size = renderer.getSize(new THREE.Vector2());
  const pulseList = song.buildPulse();
  const eventList = planEvents(song, random, pulseList);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.45;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  // How loud the song is here for its own measure, 0 to 1
  const sorted = [...song.intensity].sort((one, two) => one - two);
  const [usual, high] = [sorted[Math.floor(sorted.length * 0.3)], sorted[Math.floor(sorted.length * 0.9)]];
  const feverAt = (t) => smooth(usual, Math.max(high, usual + 0.08), song.read(song.intensity, t));

  // 1. The hall, the crown and its chains
  const hall = buildHall(random, size);
  scene.add(hall.group);
  const crown = buildCrownPiece(random);
  scene.add(crown.group);
  const calmGold = buildGoldSurroundings(renderer, random, "calm");
  const fireGold = buildGoldSurroundings(renderer, random, "fire");
  scene.environment = calmGold;
  scene.environmentIntensity = 0.4;
  const chains = buildChains(4);
  scene.add(chains.mesh);
  const sky = buildStormSky();
  scene.add(sky.mesh);
  sky.mesh.material.fog = false;

  // 2. What lives in it
  const candles = buildCandles(random);
  const bells = buildBells(new THREE.MeshStandardMaterial({color: 0x9a6a38, metalness: 1, roughness: 0.34, envMap: calmGold, envMapIntensity: 0.9}));
  const ram = buildRam(hall.stone, hall.iron);
  ram.group.children[0].children[0].material = new THREE.MeshStandardMaterial({color: 0x4a2a16, roughness: 0.75});
  const banners = buildBanners();
  const braziers = buildBraziers(hall.iron);
  const shafts = buildShafts(hall.windowList);
  const motes = buildMotes(2600, random);
  scene.add(candles.group, bells.group, ram.group, banners.group, braziers.group, shafts, motes);

  // 3. Light
  scene.add(new THREE.HemisphereLight(0x7a78c0, 0x2a1810, 0.85));
  const moon = new THREE.DirectionalLight(0x8ea4ff, 1.7);
  moon.position.set(-26, 66, 34);
  moon.target.position.set(0, 6, -10);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, {left: -55, right: 55, top: 60, bottom: -55, near: 5, far: 180});
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.15;
  const back = new THREE.DirectionalLight(0xff7aa8, 1.1);        // from the rose: a rim on all that stands before it
  back.position.set(8, 30, -80);
  const warm = new THREE.PointLight(0xffa04a, 500, 80, 1.6);
  const front = new THREE.PointLight(0xffd8a0, 700, 90, 1.7);
  const fireLight = new THREE.PointLight(0xff6a18, 0, 120, 1.4);
  const farLight = new THREE.PointLight(0x8060ff, 900, 90, 1.6);
  farLight.position.set(0, 24, -62);
  scene.add(moon, moon.target, back, warm, front, fireLight, farLight);

  // 4. The views: a new one every eight beats, on the beat, and at each thing that happens
  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  for (const event of eventList) startList.push(event.from, event.to, ...(event.kind === "fall" ? [event.loose - 0.02] : [event.from + 3.6]));
  startList.sort((one, two) => one - two);
  const must = new Set(eventList.flatMap(({from, to, loose}) => [from, to, loose - 0.02]));
  const cutList = startList.filter((t, number) => must.has(t) || !startList.slice(number + 1).some((next) => next - t < 1.6 && must.has(next)) && !startList.slice(0, number).some((before) => t - before < 1.6 && must.has(before)));
  const inEvent = (t) => eventList.find((event) => t >= event.from - 0.01 && t < event.to - 0.01);
  let calmBag = [];
  let number = 0;
  const shotList = cutList.map((t) => {
    const event = inEvent(t);
    if (!calmBag.length) calmBag = ["approach", "engraving", "under", "aisle", "gate", "orbit", "candles", "high"].map((name, place) => [number ? random() : place, name]).sort((one, two) => one[0] - two[0]).map(([, name]) => name);
    number += 1;
    const side = random() < 0.5 ? -1 : 1;
    if (!event) return {t, name: calmBag.shift(), side};
    const list = event.kind === "fall" ? (t < event.loose - 0.1 ? ["glow"] : ["drop", "crater", "glow", "rim", "drop", "crater"]) : (t < event.from + 3 ? ["burst"] : ["storm", "far", "cyclone", "storm", "burst", "cyclone"]);
    event.views = event.kind === "fall" && t < event.loose - 0.1 ? 0 : (event.views ?? 0);
    return {t, name: list[event.views++ % list.length], side, event};
  });
  // One guest to each calm view, by how loud it is, never the same twice in a row
  let lastGuest = "";
  for (const shot of shotList) {
    if (shot.event) continue;
    const list = (feverAt(shot.t + 1) > 0.45 ? GUEST_LOUD : GUEST_QUIET).filter((guest) => guest !== lastGuest);
    shot.guest = shot.name === "gate" ? "ram" : shot.name === "candles" || shot.name === "engraving" ? "" : list[Math.floor(random() * list.length)];
    if (shot.name === "aisle" && shot.guest === "ram") shot.guest = "braziers";
    lastGuest = shot.guest || lastGuest;
  }

  // 5. All that bursts, worked out before the first picture
  const fireList = [];
  const sparkList = [];
  const stoneList = [];
  const glassList = [];
  const ball = (t, x, y, z, sizeOf, life, more = {}) => fireList.push({t, x, y, z, size: sizeOf, life, seed: random(), ...more});
  const smoke = (t, x, y, z, sizeOf, life, more = {}) => ball(t, x, y, z, sizeOf, life, {cold: 1, ...more});
  const jit = (much) => (random() - 0.5) * much;
  // Sparks where the chains are pulled, on the strong beats
  pulseList.forEach(({t, s}, place) => {
    if (inEvent(t) || s < 0.55 || place % 2) return;
    const angle = Math.PI / 4 + (Math.floor(random() * 4) * Math.PI) / 2 + t * 0.15;
    sparkList.push({t, x: Math.sin(angle) * (RADIUS + 0.4), y: HANG + 2, z: Math.cos(angle) * (RADIUS + 0.4), colour: 0xffb45a, count: Math.round(40 * s * (0.4 + feverAt(t))), speed: 12, life: 0.9, size: 0.7});
    if (feverAt(t) > 0.5) sparkList.push({t, x: jit(24), y: 38, z: -10 + jit(40), colour: 0x9a8a78, count: 60, speed: 6, life: 1.4, size: 0.5});
  });
  for (const event of eventList) {
    const {from, to, loose, impact} = event;
    const beats = pulseList.filter((pulse) => pulse.t >= from - 0.02 && pulse.t < to - 0.3);
    // the start: fire from all round
    for (let part = 0; part < 14; part += 1) {
      const angle = Math.PI + (part / 13 - 0.5) * 3.6;          // behind the crown and to its sides
      ball(from + random() * 0.2, Math.sin(angle) * 21, 3 + random() * 7, Math.cos(angle) * 21, 1.8 + random() * 2.2, 0.9);
    }
    sparkList.push({t: from, x: 0, y: HANG, z: 0, colour: 0xffc060, count: 1400, speed: 48, life: 1.6, size: 1.1});
    if (event.kind === "fall") {
      // each chain snaps on a beat before the fall
      const before = beats.filter((pulse) => pulse.t < loose - 0.1 && pulse.t > from + 0.5).map((pulse) => pulse.t);
      event.snapList = [0, 1, 2, 3].map((chain) => (chain === 3 ? loose : before[Math.floor((before.length * (chain + 1)) / 4.2)] ?? loose));
      event.snapList.forEach((t, chain) => {
        const angle = Math.PI / 4 + (chain * Math.PI) / 2;
        const [x, z] = [Math.sin(angle) * 12, Math.cos(angle) * 12];
        ball(t, x, HANG + 6, z, 4.5, 0.7);
        sparkList.push({t, x, y: HANG + 6, z, colour: 0xffd080, count: 420, speed: 30, life: 1.2, size: 0.9});
      });
      // the blow on the floor
      ball(impact, 0, 4, 0, 10, 1.3);
      for (let part = 0; part < 24; part += 1) {
        const angle = (part / 24) * Math.PI * 2 + jit(0.3);
        const far = 11 + random() * 5;
        ball(impact + random() * 0.25, Math.sin(angle) * far, 1 + random() * 2, Math.cos(angle) * far, 2.2 + random() * 3, 0.9 + random() * 0.5, {move: [Math.sin(angle) * 17, 2 + random() * 8, Math.cos(angle) * 17]});
      }
      for (let part = 0; part < 12; part += 1) smoke(impact + 0.3 + random() * 0.5, jit(40), 2 + random() * 4, -8 - random() * 16, 5 + random() * 5, 2.8, {move: [jit(8), 5, jit(8)]});
      sparkList.push({t: impact, x: 0, y: 2, z: 0, colour: 0xff8a10, count: 1700, speed: 66, life: 2.2, size: 1, lift: 1.5}, {t: impact, x: 0, y: 3, z: 0, colour: 0xffe090, count: 260, speed: 36, life: 1.2, size: 1.3, lift: 1.7});
      stoneList.push({t: impact, x: 0, y: 3, z: 0, count: 90, whole: true, size: 0.85});
      // after it, each beat throws gold and fire out of the lake
      beats.filter((pulse) => pulse.t > impact + 0.3).forEach(({t, s}, place) => {
        for (let one = 0; one < 2; one += 1) {
          // never in front of the crown: to its sides and behind it
          const angle = Math.PI + ((place * 0.77 + one * 0.5) % 1 - 0.5) * 4.4;
          const far = 14 + random() * 4;
          const [x, z] = [Math.sin(angle) * far, Math.cos(angle) * far];
          for (let up = 0; up < 3; up += 1) ball(t + up * 0.05, x, 0.5 + up * 2.5, z, 1.3 + s * 1.3 - up * 0.2, 0.7, {move: [0, 10 + up * 9, 0]});
          sparkList.push({t, x, y: 0, z, colour: 0xffb428, count: Math.round(90 + s * 90), speed: 30, life: 1.3, size: 0.9, lift: 1.9});
        }
        if (place % 4 === 3) smoke(t, jit(30), 8, jit(30), 8, 2.6, {move: [0, 7, 0]});
      });
    } else {
      // the gate flies in, the windows burst one after another, the walls go
      ball(from, 0, 10, FAR + 6, 19, 1.5);
      for (let part = 0; part < 16; part += 1) ball(from + random() * 0.3, jit(20), 2 + random() * 12, FAR + 4, 4 + random() * 4, 1.2, {move: [jit(14), 1, 22 + random() * 24]});
      sparkList.push({t: from, x: 0, y: 12, z: FAR + 3, colour: 0xff9a30, count: 1800, speed: 70, life: 1.8, size: 1.6});
      stoneList.push({t: from, x: 0, y: 12, z: FAR + 8, count: 240, whole: true, size: 2.4});
      WINDOW_Z.forEach((z, place) => {
        for (const side of [-1, 1]) {
          const t = from + 0.55 + (WINDOW_Z.length - place) * 0.16 + (side > 0 ? 0.09 : 0);
          ball(t, side * (WALL - 2), 22 + jit(8), z, 6 + random() * 3, 1.1, {move: [-side * 12, 4, 0]});
          glassList.push({t, x: side * (WALL - 2), y: 17, z, count: 34, size: 0.95});
          sparkList.push({t, x: side * (WALL - 2), y: 24, z, colour: [0x4a78ff, 0xff3a5a, 0xffb030][place % 3], count: 240, speed: 34, life: 1.5, size: 1});
        }
      });
      beats.forEach(({t, s}, place) => {
        if (t < from + 1) return;
        const side = place % 2 ? 1 : -1;
        const z = 22 - random() * 95;
        const x = side * (15 + random() * 13);
        ball(t, x, 4 + random() * 26, z, 4 + s * 5, 1.2);
        smoke(t + 0.15, x, 8, z, 7 + random() * 5, 2.8, {move: [-side * 4, 8, 0]});
        sparkList.push({t, x, y: 12, z, colour: 0xff8a24, count: Math.round(160 + 200 * s), speed: 36, life: 1.5, size: 1.1});
        stoneList.push({t, x, y: 16, z, count: 30, whole: true, size: 1.8});
      });
    }
    // the end of it: one flash, and the hall stands again
    sparkList.push({t: to, x: 0, y: HANG, z: 0, colour: 0xffe8a8, count: 1600, speed: 55, life: 1.5, size: 1.1});
  }
  const fireballs = buildFireballs(fireList, {most: 170, clear: 11, softGround: true});
  const sparks = buildSparks(sparkList, random, {drag: 1.7, fall: 13});
  const stones = buildDebris(stoneList, random, [0x4a4256, 0x6a5a68, 0x2e2832], {isMetal: true, skin: new THREE.MeshStandardMaterial({roughness: 0.85, flatShading: true}), piece: new THREE.IcosahedronGeometry(0.7, 0).scale(1.3, 0.55, 0.9)});
  // glass: thin sharp slivers that catch the light
  const shards = buildDebris(glassList, random, [0x102a9a, 0x780a24, 0x46127a, 0x086066, 0x9a5c08], {isMetal: true, piece: new THREE.TetrahedronGeometry(0.75).scale(0.55, 1.7, 0.1),
                             skin: new THREE.MeshPhysicalMaterial({roughness: 0.08, metalness: 0.55, clearcoat: 1, flatShading: true})});
  scene.add(fireballs, sparks, stones, shards);

  // 6. Molten gold that drips from the hot crown, and what circles in the storm
  const liquid = new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 1.05, 0.14)});
  const drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8), liquid, DRIPS);
  drips.frustumCulled = false;
  const dripList = Array.from({length: DRIPS}, () => ({angle: random() * Math.PI * 2, every: 0.75 + random() * 0.9, phase: random() * 3, big: 0.5 + random(), from: -1.9 + (random() < 0.25 ? 4.6 + random() * 2 : 0)}));
  // broken stone: a ball pushed in and out until no two sides are alike
  const rockShape = new THREE.IcosahedronGeometry(1, 2);
  const rockSpots = rockShape.attributes.position;
  for (let index = 0; index < rockSpots.count; index += 1) {
    const at = new THREE.Vector3().fromBufferAttribute(rockSpots, index);
    const lump = 1 + 0.34 * Math.sin(at.x * 3.1 + 1) * Math.sin(at.y * 2.7 + at.z) + 0.2 * Math.sin(at.z * 6.3 + at.x * 4.1) + 0.12 * Math.sin(at.y * 11 + at.x * 7);
    at.multiplyScalar(Math.max(0.55, Math.min(1.18, lump)));
    rockSpots.setXYZ(index, at.x * 1.45, at.y * 0.85, at.z);
  }
  rockShape.computeVertexNormals();
  const orbiters = new THREE.InstancedMesh(rockShape, hall.stone, ORBITERS);
  orbiters.frustumCulled = false;
  const orbiterList = Array.from({length: ORBITERS}, () => ({angle: random() * Math.PI * 2, far: 17 + random() ** 1.5 * 30, high: -12 + random() * 36, speed: 0.5 + random() * 0.7, size: 0.2 + random() ** 3 * 1.2, spin: random() * 6}));
  const tipFlames = buildFlames(SPIKES);
  const vortex = buildVortex(EMBERS, random);
  scene.add(drips, orbiters, tipFlames, vortex);

  const place = new THREE.Object3D();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const spot = new THREE.Vector3();
  const anchor = new THREE.Vector3();
  const eye = camera.position;
  const look = new THREE.Vector3();
  const chainTop = [0, 1, 2, 3].map((chain) => {
    const angle = Math.PI / 4 + (chain * Math.PI) / 2;
    return new THREE.Vector3(Math.sin(angle) * 16, 64, Math.cos(angle) * 16);
  });
  const windowLevels = new Float32Array(16);
  const roseLevels = new Float32Array(16);
  const spikeLevels = new Float32Array(SPIKES);

  const VIEWS = {
    approach: (a, side) => { eye.set(side * (7 - a * 0.5), 5.5 + a * 0.45, 50 - a * 1.8); look.set(0, 20.5, -8); },
    orbit: (a, side) => { const turn = side * (0.55 - a * 0.14); eye.set(Math.sin(turn) * 32, 20 - a * 0.5, Math.cos(turn) * 32); look.set(0, 18, 0); },
    under: (a, side) => { eye.set(side * (4 + a * 0.3), 2.4 + a * 0.2, 21 - a * 1.5); look.set(0, 19.5, -3); },
    // between two pillars, past which the camera slides
    aisle: (a, side) => { eye.set(side * (27 - a * 0.7), 8 + a * 0.4, 12.5 - a * 0.7); look.set(side * -3, 17, -1); },
    // from the foot of the gate: the ram charges towards the lens on each beat, the crown hangs far down the nave
    gate: (a, side) => { eye.set(side * (8.5 - a * 0.2), 4 + a * 0.1, -85.5 + a * 0.25); look.set(side * 0.5, 13, -40); },
    candles: (a, side) => { eye.set(side * (14.6 - a * 0.5), 6.4 + a * 0.15, 37 - a * 2.4); look.set(side * -1, 12, -6); },
    high: (a, side) => { eye.set(side * (13 - a), 40 - a * 1.2, 31 - a * 0.8); look.set(0, 11, -4); },
    engraving: (a, side) => {
      const turn = crown.group.rotation.y + side * (0.34 - a * 0.12);
      const far = isTall ? 26 : 21;
      eye.set(Math.sin(turn) * far, crown.group.position.y - 2.5 + a * 0.55, Math.cos(turn) * far);
      look.copy(crown.group.position).y += 1.3;
    },
    glow: (a, side) => { const turn = side * (0.6 - a * 0.16); eye.set(Math.sin(turn) * 32, 12 + a * 0.5, Math.cos(turn) * 32); look.copy(crown.group.position).y += 2.5; },
    drop: (a, side) => { eye.set(side * (14 - a * 0.4), 5.5 + a * 0.6, 36 - a * 1.2); look.set(0, Math.max(5, crown.group.position.y * 0.75), 0); },
    crater: (a, side) => { eye.set(side * (17 - a * 1.6), 29 - a * 1.3, 24 - a * 0.4); look.set(0, 1.5, 0); },
    rim: (a, side) => { eye.set(side * (15 - a * 0.8), 8 + a * 0.2, 23 - a * 1.2); look.set(0, 4.5, -2); },
    burst: (a, side) => { eye.set(side * (9 - a * 0.6), 10 + a * 0.8, 40 - a * 1.2); look.set(0, 17, -30); },
    storm: (a, side) => { eye.set(side * (12 - a), 6, 40 - a * 1.3); look.set(0, 24, -4); },
    far: (a, side) => { eye.set(side * (30 - a * 3), 25 + a * 0.5, 42 - a * 2); look.set(0, 19, -6); },
    cyclone: (a, side) => { const turn = side * (0.9 - a * 0.3); eye.set(Math.sin(turn) * 34, 14 + a * 1.4, Math.cos(turn) * 34); look.copy(crown.group.position).y += 2; },
  };

  return {draw(t, now) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const fever = feverAt(t);
    const way = now.way;
    const shot = shotList.findLast((item) => item.t <= t) ?? shotList[0];
    const age = t - shot.t;

    // 1. What happens now
    const fall = eventList.find((event) => event.kind === "fall" && t >= event.from && t < event.to + HEAL_S);
    const collapse = eventList.find((event) => event.kind === "collapse" && t >= event.from && t < event.to + HEAL_S);
    const healed = (event) => smooth(event.to - 0.02, event.to + HEAL_S, t);
    let heat = 0;
    let fallen = 0;          // 0: hangs, 1: lies in the lake
    let flash = 0;
    let shake = beat * (0.08 + fever * 0.2);
    for (const event of eventList) {
      for (const [at, much] of [[event.from, 0.7], [event.kind === "fall" ? event.impact : event.from + 0.8, 1], [event.to, 0.8]]) {
        if (t < at) continue;
        flash = Math.max(flash, Math.exp(-(t - at) * 4) * much);
        shake += Math.exp(-(t - at) * 2.4) * much * 1.6;
      }
    }
    if (fall) {
      const {from, loose, impact} = fall;
      // white hot as it falls; lying in the lake it cools to gold again and only flares on the beat
      heat = smooth(from, loose - 0.2, t) * (1 - healed(fall)) * (0.7 + beat * 0.25) * (1 - 0.58 * smooth(fall.impact, fall.impact + 2.5, t));
      fallen = t < loose ? 0 : Math.min(1, ((t - loose) / FALL_S) ** 2);
      fallen *= 1 - healed(fall);
      if (t > impact) shake += 0.25 * (1 - healed(fall));
    }
    let storm = 0;
    if (collapse) {
      storm = smooth(collapse.from + 0.4, collapse.from + 2.8, t) * (1 - healed(collapse));
      heat = storm * (0.2 + beat * 0.22);
      shake += storm * (0.1 + beat * 0.35);
    }
    const wild = Math.max(storm, fall ? smooth(fall.from, fall.loose, t) * (1 - healed(fall)) : 0);
    const broken = fall && t > fall.impact;

    // 2. The crown: it hangs, sways, is struck down by every beat, and may fall
    const side = beatNow.number % 2 ? 1 : -1;
    const jolt = beatNow.power * Math.exp(-beatNow.age * 5) * (1 - fallen);
    const hangY = HANG + Math.sin(t * 0.7) * 0.4 - jolt * 1.15 + storm * 3.5;
    crown.group.position.set(Math.sin(t * 0.43) * 0.5 * (1 - fallen) + storm * Math.sin(t * 2.3) * 1.2, mix(hangY, DOWN + (broken ? beat * 1.5 : 0), fallen), storm * Math.cos(t * 1.9) * 0.8);
    // in the storm it spins: whole turns over the event, so it ends facing as it began
    const whirl = collapse ? clamp((t - collapse.from) / (collapse.to + HEAL_S - collapse.from)) * Math.round((collapse.to - collapse.from) * 0.14) * Math.PI * 2 : 0;
    crown.group.rotation.set(fallen * 0.2 + Math.sin(t * 0.55) * 0.035 + jolt * side * 0.035 + storm * Math.sin(t * 2.9) * 0.09, way * 0.16 + whirl,
                             fallen * 0.15 + Math.sin(t * 0.8) * 0.03 - jolt * side * 0.05);
    crown.group.scale.setScalar(1 + jolt * 0.035 + (broken ? beat * 0.05 : 0));
    crown.group.updateMatrixWorld();
    crown.spikeList.forEach((spike, index) => { spikeLevels[index] = song.bandAt(t, spike.share) ** 0.85; });
    crown.show({t, levelList: spikeLevels, beat, heat, melt: fall ? heat * fallen * 0.8 : 0});
    crown.setEnvironment(wild > 0.5 ? fireGold : calmGold, wild > 0.5 ? 0.6 + beat * 0.2 : 0.9 + beat * 0.35);

    chains.iron.emissive.setRGB(0.8, 0.18, 0.02).multiplyScalar(fall ? heat * 0.7 : 0);
    chains.show(t, chainTop.map((top, chain) => {
      anchor.copy(crown.anchor(chain)).applyMatrix4(crown.group.matrixWorld);
      const snapped = fall && t >= fall.snapList[chain] ? t - fall.snapList[chain] : -1;
      const from = top.clone();
      if (collapse) from.multiplyScalar(1 + storm * 0.25);
      if (snapped >= 0 && healed(fall) > 0.35) return {from, to: anchor.clone(), broken: -1, shake: 0.1};
      return {from, to: anchor.clone(), broken: snapped, shake: beat * 0.55 + storm * 0.5};
    }));

    // 3. The flames of the spikes' tips stand above the crown, each as high as its band
    crown.spikeList.forEach((spike, index) => {
      spot.copy(spike.spot).applyMatrix4(crown.group.matrixWorld);
      const level = spikeLevels[index];
      tipFlames.set(index, spot.x, spot.y + 0.1, spot.z, 0.7 + level * 0.8, level > 0.08 ? level ** 1.5 * 5.5 + beat * level * 1.5 + wild * level * 1.5 : 0, (0.45 + level * 0.6) * (1 - wild * 0.35) * (1 - fallen * 0.5));
    });
    tipFlames.finish(t);
    // and the storm winds its embers up round the crown
    vortex.show(t, storm, beat, (share) => song.bandAt(t, share));

    // 4. The hall
    for (let index = 0; index < 14; index += 1) windowLevels[index] = song.bandAt(t, 0.04 + (((index * 5) % 14) / 13) * 0.86) * smooth(0, 1.2, t);
    for (let index = 0; index < 16; index += 1) roseLevels[index] = song.bandAt(t, index / 16);
    const gateOpen = beat * (shot.guest === "ram" ? 0.24 : 0.08);
    hall.show({t, age: collapse ? t - collapse.from - 0.15 : -1, back: collapse ? healed(collapse) : 1, gate: gateOpen, burst: collapse ? t - collapse.from : -1,
               power: clamp(0.15 + beat * 1.1 + fever * 0.3), windowLevels, roseLevels, beat, fire: fall ? wild : clamp(fever - 0.75) * 0.6,
               broken: fall ? 0.34 * wild : clamp(fever - 0.6) * 0.2});
    const floor = hall.floor;
    floor.pose(t, fall ? t - fall.impact : -1, fall ? healed(fall) : 1, beat);
    const uniforms = floor.uniforms;
    uniforms.clock.value = t;
    uniforms.sigil.value = clamp(now.bass * 0.5 + beat * 0.8);
    uniforms.beat.value = beatNow.power;
    uniforms.ringAge.value = beatNow.age;
    uniforms.crack.value = fall ? smooth(fall.impact, fall.impact + 0.8, t) * (1 - healed(fall)) : storm * 0.55;
    uniforms.molten.value = Math.max(fever * 0.75, wild);
    uniforms.shade.value = 0.65 * (1 - fallen) * (1 - storm * 0.7);
    uniforms.fire.value = wild;
    uniforms.moon.value = 1 - wild;

    // 5. The guest of this view
    const guest = shot.guest;
    bells.group.visible = guest === "bells" && !collapse;
    ram.group.visible = guest === "ram" && !collapse && !fall;
    banners.group.visible = guest === "banners" && !collapse;
    // once the floor is struck, nothing that stood round the crown is left standing before it
    const struck = Boolean(fall) && t > fall.impact && healed(fall) < 0.5;
    braziers.group.visible = (guest === "braziers" || Boolean(fall)) && !collapse && !struck;
    bells.show(beatNow.number, beatNow.share, beatNow.power);
    ram.show(Math.max(Math.exp(-beatNow.age * 9), smooth(0.45, 1, beatNow.share) ** 2));
    banners.show(t, beat + fever * 0.4);
    braziers.show(t, (share) => song.bandAt(t, share), Math.max(now.snare, beat) * (0.3 + fever * 0.7));
    candles.group.visible = !(collapse && storm > 0.55);
    candles.show(t, (share) => song.bandAt(t, share), beat, wild, struck ? 27 : 0);
    shafts.show(t, (1 - wild) * (1.15 - fever * 0.5 + beat * 0.35));
    motes.show(way + wild * t * 0.6, wild > 0.3 ? 1 : 0, 1);

    // 6. Gold that drips, stones that circle
    dripList.forEach((drip, index) => {
      const a = (t + drip.phase) % drip.every;
      const on = heat > 0.45 && fallen < 0.5;
      spot.set(Math.sin(drip.angle) * (RADIUS + 0.25), drip.from, Math.cos(drip.angle) * (RADIUS + 0.25)).applyMatrix4(crown.group.matrixWorld);
      const y = spot.y - 15 * a * a;
      if (!on || y < 0) { drips.setMatrixAt(index, hidden); return; }
      place.position.set(spot.x, y, spot.z);
      place.rotation.set(0, 0, 0);
      place.scale.set(drip.big, drip.big * (1 + a * 6), drip.big);
      place.updateMatrix();
      drips.setMatrixAt(index, place.matrix);
    });
    drips.instanceMatrix.needsUpdate = true;
    orbiters.visible = storm > 0.02;
    orbiterList.forEach((rock, index) => {
      const angle = rock.angle + t * rock.speed * 0.9;
      place.position.set(Math.sin(angle) * rock.far, HANG + rock.high + Math.sin(t * 1.3 + rock.spin) * 2 - (1 - storm) * 25, Math.cos(angle) * rock.far);
      place.rotation.set(t * rock.speed + rock.spin, t * 1.3, rock.spin);
      place.scale.setScalar(rock.size * storm * (1 + beat * 0.25) * smooth(6, 26, place.position.distanceTo(eye)));
      place.updateMatrix();
      orbiters.setMatrixAt(index, place.matrix);
    });
    orbiters.instanceMatrix.needsUpdate = true;

    // 7. Sky and light
    sky.uniforms.clock.value = t;
    sky.uniforms.storm.value = collapse ? storm : 0;
    sky.uniforms.bolt.value = storm * (beatNow.number % 2 === 0 ? Math.exp(-beatNow.age * 7) : 0);
    sky.uniforms.boltAt.value = (beatNow.number * 2.39996) % 6.2832 - 3.1416;
    scene.fog.color.setRGB(mix(0.004, 0.035, wild), mix(0.0032, 0.008, wild), mix(0.01, 0.004, wild));
    scene.fog.density = mix(0.0058, 0.0042, wild);
    moon.intensity = mix(1.7, 0.5, wild) + sky.uniforms.bolt.value * 4;
    moon.color.setRGB(mix(0.27, 1, wild), mix(0.37, 0.4, wild), mix(1, 0.2, wild));
    back.intensity = 0.8 + beat * 1.2 + wild * 0.4;
    back.color.setRGB(1, mix(0.2, 0.3, wild), mix(0.38, 0.05, wild));
    warm.position.set(0, broken ? 7 : 5, broken ? 19 : 11);
    warm.intensity = (140 + beat * 420 + fever * 100) * (broken ? 0.45 : 1);
    front.position.set(-20, crown.group.position.y + 6, 26);
    front.intensity = mix(330, 180, wild) + beat * 260;
    fireLight.position.copy(crown.group.position).y += broken ? 14 : -9;
    fireLight.position.z += broken ? -13 : 3;
    fireLight.intensity = wild * (130 + beat * 420) + flash * 500 + fever * 150 * beat;
    farLight.intensity = 800 + beat * 1400;
    farLight.color.setRGB(mix(0.22, 1, wild), mix(0.12, 0.25, wild), mix(1, 0.05, wild));
    farLight.position.set(0, 24, -62);
    if (guest === "ram") {                  // the ram has a warm light of its own, or it is lost in the dark of the gate
      farLight.position.set(shot.side * 11, 14, -76);
      farLight.color.setRGB(1, 0.5, 0.18);
      farLight.intensity = 500 + beat * 1300;
    }

    // 8. The camera: it moves faster while the song is loud, and every beat pushes it in
    const run = age * (0.45 + clamp(now.intensity) * 0.75) + (1 - Math.exp(-age * 3)) * 0.2;
    camera.fov = 50 * (1 - 0.055 * beat) + now.drop * 4;
    VIEWS[shot.name](Math.min(run, 7), shot.side);
    if (isTall) eye.sub(look).multiplyScalar(shot.name === "engraving" ? 1 : 1.08).add(look);
    eye.z = clamp(eye.z, FAR + 2.4, NEAR - 3);
    eye.y = Math.max(1.6, eye.y);
    eye.x += Math.sin(t * 43) * shake * 0.3;
    eye.y += Math.sin(t * 57 + 1) * shake * 0.3;
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.6) * 0.012 * (1 + wild * 3) + shot.side * wild * 0.03);
    camera.updateMatrixWorld();

    fireballs.show(t, camera);
    sparks.show(t);
    stones.show(t);
    shards.show(t);
    stage.bloom.strength = 0.26 + beat * 0.12 - wild * 0.1 + flash * 0.3;
    stage.render(t, flash * 0.9 + beat * fever * 0.18);
  }};
}
