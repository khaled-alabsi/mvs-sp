// A giant golden crown hangs on chains in a dark gothic throne hall. Its sixteen spikes, the stained-glass windows, the rose window and the candles are
// equalizers, each part with a band of its own. On every beat something strikes: the crown drops on its chains, a ring runs over the floor, and in
// each view one guest at most moves with it: bells, a battering ram at the gate, fire from iron bowls or torn banners. Where the song is loud the
// hall burns and molten gold runs. In each of the loudest parts one of two things happens, picked at random:
// - "fall": the crown glows, its chains snap and it falls through the floor into a lake of gold;
// - "collapse", in stages on the song's beats: the hall bursts; a cold violet storm with lightning stands behind the gold; the crown burns white,
//   breaks into its spikes, jewels and arcs on a hard beat, whirls, and snaps together on the last hit.
// When the loud part ends the hall is put together again. The camera never cuts a spike off, except in the one very close view of the engraving.
import * as THREE from "three";
import {buildDebris} from "../kit/arsenal.js";
import {buildChains, buildCrownPiece, RADIUS, SPIKES} from "../kit/regalia.js";
import {buildHall, FAR, NEAR, WALL, WINDOW_Z} from "../kit/throne.js";
import {buildBanners, buildBells, buildBraziers, buildBursts, buildCandles, buildFlames, buildGoldSurroundings, buildJets, buildMotes, buildRam, buildShafts, buildStormSky,
        buildVortex} from "../kit/thronefire.js";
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
const ORBITERS = 260;
const EMBERS = 9000;
const EDGE = 0.9;                // of the half picture: nothing of the crown is shown further out

// Which loud parts bring the fall and which the collapse; both are shown where there are two. Every stage starts on a beat
function planEvents(song, random, pulseList) {
  const beatNear = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  // the hardest kick near a moment, or else the nearest beat
  const hardNear = (t, reach) => {
    const near = song.kicks.filter((hit) => Math.abs(hit.t - t) < reach);
    return beatNear(near.length ? near.reduce((best, hit) => (hit.s > best.s ? hit : best)).t : t);
  };
  const long = ({from, to}) => Math.min(to, song.seconds) - from >= 7;
  let spanList = song.findExtremeSpans(0.9).filter(long);
  if (!spanList.length) spanList = song.findExtremeSpans(0.8).filter(long);
  const order = random() < 0.5 ? ["fall", "collapse"] : ["collapse", "fall"];

  return spanList.map((span, number) => {
    const from = beatNear(span.from);
    const to = beatNear(Math.min(span.to, song.seconds - 1.5));
    const loose = beatNear(from + clamp((to - from) * 0.3, 2.5, 6.5));
    const cold = beatNear(from + clamp((to - from) * 0.27, 2.5, 7));
    const white = beatNear(from + (to - from) * 0.55);
    const burstAt = hardNear(from + (to - from) * 0.68, 1);
    const join = pulseList.findLast((pulse) => pulse.t <= to - 0.3)?.t ?? to - 0.4;
    return {kind: order[number % 2], from, to, loose, impact: loose + FALL_S, cold, white, burstAt, join};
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
  const lakeGold = buildGoldSurroundings(renderer, random, "lake");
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
  scene.add(moon, moon.target, back, warm, front, fireLight, farLight);

  // 4. The views: a new one every eight beats, on the beat, and at each stage of what happens
  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  const mustList = eventList.flatMap((event) => (event.kind === "fall" ? [event.from, event.to, event.loose - 0.02] : [event.from, event.to, event.cold, event.white, event.burstAt, event.join]));
  startList.push(...mustList);
  startList.sort((one, two) => one - two);
  const must = new Set(mustList);
  const cutList = startList.filter((t) => must.has(t) || !mustList.some((other) => Math.abs(other - t) < 1.6)).filter((t, number, list) => t !== list[number - 1]);
  const inEvent = (t) => eventList.find((event) => t >= event.from - 0.01 && t < event.to - 0.01);
  let calmBag = [];
  let rounds = 0;
  let number = 0;
  const shotList = cutList.map((t) => {
    const event = inEvent(t);
    // the very close view of the engraving comes only in the first round: once in a song
    // and the ram at the gate in every other round only
    if (!calmBag.length) {
      rounds += 1;
      calmBag = ["approach", "engraving", "under", "aisle", "gate", "orbit", "candles", "high"].filter((name) => (!number || name !== "engraving") && (rounds % 2 === 1 || name !== "gate"))
        .map((name, place) => [number ? random() : place, name]).sort((one, two) => one[0] - two[0]).map(([, name]) => name);
    }
    number += 1;
    const side = random() < 0.5 ? -1 : 1;
    if (!event) return {t, name: calmBag.shift(), side};
    if (event.kind === "fall") {
      if (t < event.loose - 0.1) return {t, name: "glow", side, event};
      event.views = event.views ?? 0;
      return {t, name: ["drop", "crater", "rim", "glow", "drop", "crater"][event.views++ % 6], side, event};
    }
    const stageName = t >= event.join - 0.01 ? "join" : t >= event.burstAt - 0.01 ? "shatter" : t >= event.white - 0.01 ? "blaze" : t >= event.cold - 0.01 ? "cold" : "burst";
    event.colds = event.colds ?? 0;
    return {t, name: stageName === "cold" ? ["cold", "coldTurn"][event.colds++ % 2] : stageName, side, event};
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
  const jetList = [];
  const sparkList = [];
  const stoneList = [];
  const glassList = [];
  const ball = (t, x, y, z, sizeOf, life, more = {}) => fireList.push({t, x, y, z, size: sizeOf, life, seed: random(), ...more});
  const smoke = (t, x, y, z, sizeOf, life, more = {}) => ball(t, x, y, z, sizeOf, life, {cold: 1, ...more});
  const jit = (much) => (random() - 0.5) * much;
  pulseList.forEach(({t, s}, place) => {
    if (inEvent(t) || s < 0.55 || place % 2) return;
    const angle = Math.PI / 4 + (Math.floor(random() * 4) * Math.PI) / 2 + t * 0.15;
    sparkList.push({t, x: Math.sin(angle) * (RADIUS + 0.4), y: HANG + 2, z: Math.cos(angle) * (RADIUS + 0.4), colour: 0xffb45a, count: Math.round(40 * s * (0.4 + feverAt(t))), speed: 12, life: 0.9, size: 0.7});
    if (feverAt(t) > 0.5) sparkList.push({t, x: jit(24), y: 38, z: -10 + jit(40), colour: 0x9a8a78, count: 60, speed: 6, life: 1.4, size: 0.5});
  });
  for (const event of eventList) {
    const {from, to, loose, impact} = event;
    const beats = pulseList.filter((pulse) => pulse.t >= from - 0.02 && pulse.t < to - 0.3);
    // the start: jets of flame from all round, behind the crown
    for (let part = 0; part < 12; part += 1) {
      const angle = Math.PI + (part / 11 - 0.5) * 3.6;
      jetList.push({t: from + random() * 0.2, x: Math.sin(angle) * 20, z: Math.cos(angle) * 20, power: 0.4 + random() * 0.6});
    }
    sparkList.push({t: from, x: 0, y: HANG, z: 0, colour: 0xffc060, count: 1400, speed: 48, life: 1.6, size: 1.1});
    if (event.kind === "fall") {
      const before = beats.filter((pulse) => pulse.t < loose - 0.1 && pulse.t > from + 0.5).map((pulse) => pulse.t);
      event.snapList = [0, 1, 2, 3].map((chain) => (chain === 3 ? loose : before[Math.floor((before.length * (chain + 1)) / 4.2)] ?? loose));
      event.snapList.forEach((t, chain) => {
        const angle = Math.PI / 4 + (chain * Math.PI) / 2;
        const [x, z] = [Math.sin(angle) * 12, Math.cos(angle) * 12];
        ball(t, x, HANG + 6, z, 3, 0.6);
        sparkList.push({t, x, y: HANG + 6, z, colour: 0xffd080, count: 420, speed: 30, life: 1.2, size: 0.9});
      });
      // the blow on the floor
      ball(impact, 0, 3, 0, 7, 1.2);
      for (let part = 0; part < 18; part += 1) {
        const angle = (part / 18) * Math.PI * 2 + jit(0.3);
        const far = 11 + random() * 5;
        ball(impact + random() * 0.25, Math.sin(angle) * far, 1 + random() * 2, Math.cos(angle) * far, 2.4 + random() * 2.6, 1 + random() * 0.6, {move: [Math.sin(angle) * 17, 2 + random() * 8, Math.cos(angle) * 17]});
      }
      for (let part = 0; part < 10; part += 1) smoke(impact + 0.3 + random() * 0.5, jit(40), 2 + random() * 4, -8 - random() * 16, 5 + random() * 4, 2.8, {move: [jit(8), 5, jit(8)]});
      sparkList.push({t: impact, x: 0, y: 2, z: 0, colour: 0xff8a10, count: 1700, speed: 66, life: 2.2, size: 1, lift: 1.5}, {t: impact, x: 0, y: 3, z: 0, colour: 0xffe090, count: 260, speed: 36, life: 1.2, size: 1.3, lift: 1.7});
      stoneList.push({t: impact, x: 0, y: 3, z: 0, count: 90, whole: true, size: 0.85});
      // after it, each beat throws jets of fire and drops of gold out of the lake, never in front of the crown
      beats.filter((pulse) => pulse.t > impact + 0.3).forEach(({t, s}, place) => {
        for (let one = 0; one < 2; one += 1) {
          const angle = Math.PI + ((place * 0.77 + one * 0.5) % 1 - 0.5) * 4.4;
          const far = 14 + random() * 4;
          const [x, z] = [Math.sin(angle) * far, Math.cos(angle) * far];
          jetList.push({t, x, z, power: s});
          sparkList.push({t, x, y: 0, z, colour: 0xffb428, count: Math.round(120 + s * 110), speed: 30, life: 1.3, size: 0.8, lift: 2.1});
        }
        if (place % 4 === 3) smoke(t, jit(20), 6, -14 - random() * 8, 6, 2.6, {move: [0, 7, 0]});
      });
    } else {
      // the gate flies in, the windows burst one after another, the walls go
      ball(from, 0, 10, FAR + 6, 13, 1.4);
      for (let part = 0; part < 12; part += 1) ball(from + random() * 0.3, jit(20), 2 + random() * 12, FAR + 4, 4 + random() * 4, 1.3, {move: [jit(14), 1, 22 + random() * 24]});
      sparkList.push({t: from, x: 0, y: 12, z: FAR + 3, colour: 0xff9a30, count: 1800, speed: 70, life: 1.8, size: 1.6});
      stoneList.push({t: from, x: 0, y: 12, z: FAR + 8, count: 240, whole: true, size: 2.4});
      WINDOW_Z.forEach((z, place) => {
        for (const side of [-1, 1]) {
          const t = from + 0.55 + (WINDOW_Z.length - place) * 0.16 + (side > 0 ? 0.09 : 0);
          ball(t, side * (WALL - 2), 22 + jit(8), z, 4 + random() * 2, 1.1, {move: [-side * 12, 4, 0]});
          glassList.push({t, x: side * (WALL - 2), y: 17, z, count: 34, size: 0.95});
          sparkList.push({t, x: side * (WALL - 2), y: 24, z, colour: [0x4a78ff, 0xff3a5a, 0xffb030][place % 3], count: 240, speed: 34, life: 1.5, size: 1});
        }
      });
      beats.forEach(({t, s}, place) => {
        if (t < from + 1) return;
        const side = place % 2 ? 1 : -1;
        const z = 10 - random() * 80;
        const x = side * (20 + random() * 12);
        if (t < event.cold) {
          ball(t, x, 4 + random() * 24, z, 3 + s * 3, 1.2);
          stoneList.push({t, x, y: 16, z, count: 30, whole: true, size: 1.8});
        }
        sparkList.push({t, x, y: 12, z, colour: t < event.cold ? 0xff8a24 : t < event.white ? 0x8aa0ff : 0xff5030, count: Math.round(120 + 160 * s), speed: 36, life: 1.3, size: 1});
      });
      // the crown breaks, and comes together
      sparkList.push({t: event.burstAt, x: 0, y: HANG + 5, z: 0, colour: 0xfff0d0, count: 900, speed: 58, life: 1.3, size: 0.8}, {t: event.burstAt, x: 0, y: HANG + 5, z: 0, colour: 0xffa030, count: 700, speed: 36, life: 1.6, size: 0.7});
      sparkList.push({t: event.join, x: 0, y: HANG + 5, z: 0, colour: 0xffffff, count: 900, speed: 46, life: 1, size: 0.8});
    }
    sparkList.push({t: to, x: 0, y: HANG, z: 0, colour: 0xffe8a8, count: 1600, speed: 55, life: 1.5, size: 1.1});
  }
  const bursts = buildBursts(fireList, {most: 110, clear: 12});
  const jets = buildJets(jetList.sort((one, two) => one.t - two.t));
  const sparks = buildSparks(sparkList, random, {drag: 1.7, fall: 13});
  const stones = buildDebris(stoneList, random, [0x4a4256, 0x6a5a68, 0x2e2832], {isMetal: true, skin: new THREE.MeshStandardMaterial({roughness: 0.85, flatShading: true}), piece: new THREE.IcosahedronGeometry(0.7, 0).scale(1.3, 0.55, 0.9)});
  // glass: thin sharp slivers that catch the light
  const shards = buildDebris(glassList, random, [0x102a9a, 0x780a24, 0x46127a, 0x086066, 0x9a5c08], {isMetal: true, piece: new THREE.TetrahedronGeometry(0.75).scale(0.55, 1.7, 0.1),
                             skin: new THREE.MeshPhysicalMaterial({roughness: 0.08, metalness: 0.55, clearcoat: 1, flatShading: true})});
  scene.add(bursts, jets, sparks, stones, shards);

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
  const orbiterList = Array.from({length: ORBITERS}, () => ({angle: random() * Math.PI * 2, far: 20 + random() ** 1.5 * 30, high: -12 + random() * 36, speed: 0.5 + random() * 0.7, size: 0.2 + random() ** 3 * 1.2, spin: random() * 6}));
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

  // Round the crown: the camera at `far` from it, `up` above its foot, turned by `turn`, looking at it
  const around = (turn, far, up, aim = 3) => {
    const at = crown.group.position;
    eye.set(at.x + Math.sin(turn) * far, up, at.z + Math.cos(turn) * far);
    look.set(at.x, at.y + aim, at.z);
  };
  const VIEWS = {
    approach: (a, side) => { eye.set(side * (7 - a * 0.5), 5.5 + a * 0.45, 50 - a * 1.8); look.set(0, 20.5, -8); },
    orbit: (a, side) => { const turn = side * (0.55 - a * 0.14); eye.set(Math.sin(turn) * 32, 20 - a * 0.5, Math.cos(turn) * 32); look.set(0, 20, 0); },
    under: (a, side) => { eye.set(side * (4 + a * 0.3), 2.4 + a * 0.2, 27 - a * 1.2); look.set(0, 20.5, -3); },
    // between two pillars, past which the camera slides
    aisle: (a, side) => { eye.set(side * (27 - a * 0.7), 8 + a * 0.4, 12.5 - a * 0.7); look.set(side * -3, 19, -1); },
    // from the foot of the gate: the ram charges towards the lens on each beat, the crown hangs far down the nave
    gate: (a, side) => { eye.set(side * (8.5 - a * 0.2), 4 + a * 0.1, -85.5 + a * 0.25); look.set(side * 0.5, 13, -40); },
    candles: (a, side) => { eye.set(side * (14.6 - a * 0.5), 6.4 + a * 0.15, 37 - a * 2.4); look.set(side * -1, 12, -6); },
    high: (a, side) => { eye.set(side * (13 - a), 40 - a * 1.2, 31 - a * 0.8); look.set(0, 13, -4); },
    // the one deliberate very close view: the name and the scrollwork fill the picture
    engraving: (a, side) => {
      around(crown.group.rotation.y + side * (0.3 - a * 0.1), isTall ? 20 : 15.5, crown.group.position.y - 0.8 + a * 0.3, 0.5);
    },
    glow: (a, side) => around(side * (0.6 - a * 0.16), 32, 12 + a * 0.5, 3.5),
    drop: (a, side) => { eye.set(side * (14 - a * 0.4), 9 + a * 0.6, 34 - a * 1.2); look.set(0, Math.max(6, crown.group.position.y * 0.75), 0); },
    crater: (a, side) => { eye.set(side * (17 - a * 1.6), 29 - a * 1.3, 24 - a * 0.4); look.set(0, 2.5, 0); },
    rim: (a, side) => { eye.set(side * (11 - a * 0.5), 11 + a * 0.2, 29 - a * 1.2); look.set(0, 5, -2); },
    // the stages of the collapse, each nearer and at another height
    burst: (a, side) => { eye.set(side * (11 - a * 0.6), 8 + a * 0.8, 46 - a * 1.2); look.set(0, 19, -30); },
    cold: (a, side) => around(side * (0.45 - a * 0.1), 31 - a * 0.8, 6 + a * 0.3, 3.5),
    coldTurn: (a, side) => around(side * (-0.9 + a * 0.24), 30 - a * 0.8, 27 - a * 0.6, 2.5),
    blaze: (a, side) => around(side * (0.25 + a * 0.07), 27 - a * 1.2, 18 + a * 0.4, 3),
    // farther in a tall picture, so the pieces stay in it
    shatter: (a, side) => around(side * (-0.5 + a * 0.22), (isTall ? 50 : 38) + a * 0.8, 33 - a * 1.4, 3),
    join: (a) => around(0, 26 - a * 1.4, 12, 3.5),
  };

  // Keeps the whole crown in the picture: first by turning the camera to it, then, where it is still too large, by a wider lens
  const rim = [...Array.from({length: SPIKES}, (_, index) => {
    const angle = (index / SPIKES) * Math.PI * 2;
    return new THREE.Vector3(Math.sin(angle) * (RADIUS + 0.7), -2.6, Math.cos(angle) * (RADIUS + 0.7));
  }), ...crown.spikeList.map((spike) => spike.spot.clone().setY(spike.home + 0.7))];
  const seen = new THREE.Vector3();
  const right = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const tallWider = 1.45;                    // as the stage widens a tall picture
  const frameCrown = (fov) => {
    let wide = isTall ? Math.min(95, fov * tallWider) : fov;
    for (let round = 0; round < 3; round += 1) {
      camera.fov = wide;
      camera.lookAt(look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      let [left, rightMost, low, top] = [9, -9, 9, -9];
      for (const point of rim) {
        seen.copy(point).applyMatrix4(crown.group.matrixWorld).project(camera);
        if (seen.z > 1) continue;
        left = Math.min(left, seen.x);
        rightMost = Math.max(rightMost, seen.x);
        low = Math.min(low, seen.y);
        top = Math.max(top, seen.y);
      }
      const half = Math.tan((wide * Math.PI) / 360);
      const far = eye.distanceTo(look);
      const overX = Math.max(0, rightMost - EDGE) - Math.max(0, -EDGE - left);
      const overY = Math.max(0, top - EDGE) - Math.max(0, -EDGE - low);
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      upward.setFromMatrixColumn(camera.matrixWorld, 1);
      look.addScaledVector(right, overX * half * camera.aspect * far).addScaledVector(upward, overY * half * far);
      const tooBig = Math.max((rightMost - left) / (2 * EDGE), (top - low) / (2 * EDGE));
      if (tooBig > 1) wide = Math.min(isTall ? 108 : 84, (Math.atan(half * tooBig) * 360) / Math.PI);
    }
    // the stage widens a tall picture itself
    camera.fov = isTall ? wide / tallWider : wide;
    return camera.fov;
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
      const strikes = event.kind === "fall" ? [[event.from, 0.7], [event.impact, 1], [event.to, 0.8]] : [[event.from, 0.7], [event.from + 0.8, 1], [event.burstAt, 1], [event.join, 1], [event.to, 0.6]];
      for (const [at, much] of strikes) {
        if (t < at) continue;
        flash = Math.max(flash, Math.exp(-(t - at) * 4.5) * much);
        shake += Math.exp(-(t - at) * 2.4) * much * 1.4;
      }
    }
    if (fall) {
      const {from, loose, impact} = fall;
      // white hot as it falls; lying in the lake it is gold again, hot only at its foot
      heat = smooth(from, loose - 0.2, t) * (1 - healed(fall)) * (0.7 + beat * 0.25);
      fallen = t < loose ? 0 : Math.min(1, ((t - loose) / FALL_S) ** 2);
      fallen *= 1 - healed(fall);
      if (t > impact) shake += 0.25 * (1 - healed(fall));
    }
    const lies = fall ? smooth(fall.impact - 0.2, fall.impact + 1.2, t) * (1 - healed(fall)) : 0;
    let storm = 0;           // the hall is open to the sky
    let cold = 0;            // and the sky is violet and blue
    let dark = 0;            // black, before the crown breaks
    let white = 0;           // how white hot the crown burns
    let apart = 0;           // 0 whole, 1 flown to pieces
    let whirled = 0;
    if (collapse) {
      const {from, burstAt, join} = collapse;
      storm = smooth(from + 0.4, from + 2.2, t) * (1 - healed(collapse));
      cold = smooth(collapse.cold - 0.12, collapse.cold + 0.12, t) * (1 - smooth(collapse.white - 0.3, collapse.white + 0.5, t));
      dark = smooth(collapse.white - 0.3, collapse.white + 0.5, t) * (1 - healed(collapse));
      white = smooth(collapse.white, burstAt, t) * (1 - smooth(join, join + 0.9, t)) * (0.85 + beat * 0.25);
      if (t > burstAt && t < join) {
        const out = 1 - Math.exp(-(t - burstAt) * 5.5);
        const home = clamp((join - t) / 0.32);               // they fly back ever faster and meet on the hit
        apart = out * (1 - (1 - home) ** 2);
        whirled = Math.PI * 2 * smooth(0, 1, (t - burstAt) / (join - burstAt));
      }
      heat = storm * (1 - cold) * 0.2 + white * 0.4;
      shake += storm * (0.1 + beat * 0.35);
    }
    const wild = Math.max(storm, fall ? smooth(fall.from, fall.loose, t) * (1 - healed(fall)) : 0);
    const orange = wild * (1 - cold) * (1 - dark) * (1 - lies);          // how much fire colours the light
    const broken = Boolean(fall) && t > fall.impact;

    // 2. The crown: it hangs, sways, is struck down by every beat, may fall, and may break
    const side = beatNow.number % 2 ? 1 : -1;
    const jolt = beatNow.power * Math.exp(-beatNow.age * 5) * (1 - fallen);
    const hangY = HANG + Math.sin(t * 0.7) * 0.4 - jolt * 1.15 + storm * 3.5;
    crown.group.position.set(Math.sin(t * 0.43) * 0.5 * (1 - fallen) + storm * Math.sin(t * 2.3) * 0.7 * (1 - apart), mix(hangY, DOWN + (broken ? beat * 1.5 : 0), fallen), storm * Math.cos(t * 1.9) * 0.5);
    // in the storm it spins: whole turns over the event, so it ends facing as it began
    const whirl = collapse ? clamp((t - collapse.from) / (collapse.to + HEAL_S - collapse.from)) * Math.round((collapse.to - collapse.from) * 0.1) * Math.PI * 2 : 0;
    crown.group.rotation.set(fallen * 0.2 + Math.sin(t * 0.55) * 0.035 + jolt * side * 0.035 + storm * Math.sin(t * 2.9) * 0.05, way * 0.16 + whirl,
                             fallen * 0.15 + Math.sin(t * 0.8) * 0.03 - jolt * side * 0.05);
    crown.group.scale.setScalar(1 + jolt * 0.035 + (broken ? beat * 0.05 : 0) + white * beat * 0.05);
    crown.group.updateMatrixWorld();
    crown.scatter(apart, whirled);
    crown.group.updateMatrixWorld();
    crown.spikeList.forEach((spike, index) => { spikeLevels[index] = song.bandAt(t, spike.share) ** 0.85; });
    crown.show({t, levelList: spikeLevels, beat, heat, melt: fall ? heat * fallen * (1 - lies) * 0.8 + lies * 0.12 : 0, white, low: lies});
    if (lies > 0.5) crown.setEnvironment(lakeGold, 0.95 + beat * 0.25);
    else if (cold > 0.5) crown.setEnvironment(calmGold, 1.15 + beat * 0.35);
    else if (dark > 0.5) crown.setEnvironment(calmGold, 0.8);
    else if (wild > 0.5) crown.setEnvironment(fireGold, 0.6 + beat * 0.2);
    else crown.setEnvironment(calmGold, 0.9 + beat * 0.35);

    chains.iron.emissive.setRGB(0.8, 0.18, 0.02).multiplyScalar(fall ? heat * 0.7 * (1 - lies) : 0);
    chains.mesh.visible = apart < 0.02;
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
      spot.copy(spike.spot).applyMatrix4(spike.part.matrixWorld);
      const level = spikeLevels[index];
      tipFlames.set(index, spot.x, spot.y + 0.1, spot.z, 0.7 + level * 0.8, level > 0.08 ? level ** 1.5 * 4.5 + beat * level * 1.5 : 0, (0.45 + level * 0.6) * (1 - lies * 0.75) * (1 - cold * 0.3) * (shot.name === "engraving" ? 0.3 : 1));
    });
    tipFlames.finish(t);
    // and the storm winds its embers up round the crown
    vortex.show(t, storm * (1 - cold * 0.85) * (1 - dark * 0.5) * 0.55, beat, (share) => song.bandAt(t, share));

    // 4. The hall
    for (let index = 0; index < 14; index += 1) windowLevels[index] = song.bandAt(t, 0.04 + (((index * 5) % 14) / 13) * 0.86) * smooth(0, 1.2, t);
    for (let index = 0; index < 16; index += 1) roseLevels[index] = song.bandAt(t, index / 16);
    hall.show({t, age: collapse ? t - collapse.from - 0.15 : -1, back: collapse ? healed(collapse) : 1, gate: beat * (shot.guest === "ram" ? 0.24 : 0.08), burst: collapse ? t - collapse.from : -1,
               power: clamp(0.15 + beat * 1.1 + fever * 0.3), windowLevels, roseLevels, beat, fire: fall ? wild * (1 - lies * 0.85) : clamp(fever - 0.75) * 0.6,
               broken: fall ? 0.34 * wild : clamp(fever - 0.6) * 0.2});
    const floor = hall.floor;
    floor.pose(t, fall ? t - fall.impact : -1, fall ? healed(fall) : 1, beat);
    const uniforms = floor.uniforms;
    uniforms.clock.value = t;
    uniforms.sigil.value = clamp(now.bass * 0.5 + beat * 0.8);
    uniforms.beat.value = beatNow.power;
    uniforms.ringAge.value = beatNow.age;
    uniforms.crack.value = fall ? smooth(fall.impact, fall.impact + 0.8, t) * (1 - healed(fall)) : storm * (0.55 - cold * 0.45 - dark * 0.2);
    uniforms.molten.value = Math.max(fever * 0.75 * (1 - cold), wild * (1 - cold * 0.9));
    uniforms.shade.value = 0.65 * (1 - fallen) * (1 - storm * 0.7);
    uniforms.fire.value = orange;
    uniforms.moon.value = 1 - wild * (1 - lies) * (1 - cold);

    // 5. The guest of this view
    const guest = shot.guest;
    const struck = Boolean(fall) && t > fall.impact && healed(fall) < 0.5;         // once the floor is struck, nothing stands round the crown
    bells.group.visible = guest === "bells" && !collapse;
    ram.group.visible = guest === "ram" && !collapse && !fall;
    banners.group.visible = guest === "banners" && !collapse;
    braziers.group.visible = (guest === "braziers" || Boolean(fall)) && !collapse && !struck;
    bells.show(beatNow.number, beatNow.share, beatNow.power);
    ram.show(Math.max(Math.exp(-beatNow.age * 9), smooth(0.45, 1, beatNow.share) ** 2));
    banners.show(t, beat + fever * 0.4);
    braziers.show(t, (share) => song.bandAt(t, share), Math.max(now.snare, beat) * (0.3 + fever * 0.7));
    candles.group.visible = !(collapse && storm > 0.55);
    candles.show(t, (share) => song.bandAt(t, share), beat, wild, struck ? 27 : 0);
    shafts.show(t, (1 - wild * (1 - lies * 0.7)) * (1.15 - fever * 0.5 + beat * 0.35));
    motes.show(way + wild * t * 0.6, orange > 0.3 ? 1 : 0, 1);

    // 6. Gold that drips, stones that circle
    dripList.forEach((drip, index) => {
      const a = (t + drip.phase) % drip.every;
      const on = heat > 0.45 && fallen < 0.5 && !collapse;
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

    // 7. Sky and light
    sky.uniforms.clock.value = t;
    sky.uniforms.storm.value = storm;
    sky.uniforms.cold.value = cold;
    sky.uniforms.dark.value = dark;
    const bolt = storm * Math.max(cold * Math.exp(-beatNow.age * 6), (beatNow.number % 2 === 0 ? Math.exp(-beatNow.age * 7) : 0) * 0.8);
    sky.uniforms.bolt.value = bolt;
    sky.uniforms.boltAt.value = (beatNow.number * 2.39996) % 6.2832 - 3.1416;
    scene.fog.color.setRGB(mix(0.004, 0.035, orange), mix(0.0032, 0.008, orange), mix(0.01, 0.004, orange));
    scene.fog.density = mix(0.0058, 0.0042, wild);
    // cool moonlight, except where the fire is the light
    moon.intensity = mix(mix(1.7, 0.5, orange), 2.3, lies) + bolt * 4 + cold * 0.6;
    moon.color.setRGB(mix(0.27, 1, orange), mix(0.37, 0.4, orange), mix(1, 0.2, orange));
    moon.position.set(mix(-26, -52, lies), mix(66, 34, lies), mix(34, 16, lies));
    back.intensity = 0.8 + beat * 1.2 + wild * 0.4 + cold * 1.6;
    back.color.setRGB(mix(1, 0.3, Math.max(cold, lies)), mix(0.2, 0.4, Math.max(cold, lies)), mix(0.38, 1, Math.max(cold, lies)));
    warm.position.set(0, 5, 11);
    warm.intensity = (140 + beat * 420 + fever * 100) * (1 - lies) * (1 - dark * 0.7);
    front.position.set(-20, crown.group.position.y + 6, 26);
    front.intensity = (mix(330, 180, orange) + beat * 260 + cold * 260) * (1 - dark * 0.6);
    front.color.setRGB(1, mix(0.69, 0.82, lies), mix(0.35, 0.68, lies));
    // the heat: under the hanging crown, and under the fallen one from the lake
    fireLight.position.copy(crown.group.position).y += broken ? -1.6 : -9;
    fireLight.intensity = broken ? (18 + beat * 45) * (1 - healed(fall)) :orange * (130 + beat * 420) + flash * 200 + fever * 150 * beat + dark * white * 120;
    farLight.position.set(0, 24, -62);
    farLight.intensity = (800 + beat * 1400) * (1 - dark * 0.8);
    farLight.color.setRGB(mix(0.22, 1, orange), mix(0.12, 0.25, orange), mix(1, 0.05, orange));
    if (guest === "ram") {                  // the ram has a warm light of its own, or it is lost in the dark of the gate
      farLight.position.set(shot.side * 11, 14, -76);
      farLight.color.setRGB(1, 0.5, 0.18);
      farLight.intensity = 1300 + beat * 2200;
      moon.intensity += 0.9;
    }

    // 8. The camera: it moves faster while the song is loud, every beat pushes it in, and the whole crown stays in its picture
    const run = age * (0.45 + clamp(now.intensity) * 0.75) + (1 - Math.exp(-age * 3)) * 0.2;
    camera.fov = 50;
    VIEWS[shot.name](Math.min(run, 7), shot.side);
    if (isTall && shot.name !== "engraving") eye.sub(look).multiplyScalar(1.08).add(look);
    eye.z = clamp(eye.z, FAR + 2.4, NEAR - 3);
    eye.x = clamp(eye.x, -WALL + 3, WALL - 3);
    eye.y = Math.max(1.6, eye.y);
    const fov = shot.name === "engraving" ? 50 : frameCrown(50 + now.drop * 4);
    camera.fov = fov * (1 - (0.045 + white * 0.01) * beat);
    eye.x += Math.sin(t * 43) * shake * 0.25;
    eye.y += Math.sin(t * 57 + 1) * shake * 0.25;
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.6) * 0.012 * (1 + wild * 2) + shot.side * wild * 0.02);
    camera.updateMatrixWorld();

    orbiters.visible = storm > 0.02;
    orbiterList.forEach((rock, index) => {
      const angle = rock.angle + t * rock.speed * 0.9;
      place.position.set(Math.sin(angle) * rock.far, HANG + rock.high + Math.sin(t * 1.3 + rock.spin) * 2 - (1 - storm) * 25, Math.cos(angle) * rock.far);
      place.rotation.set(t * rock.speed + rock.spin, t * 1.3, rock.spin);
      // never large right before the lens, where it would hide the crown
      place.scale.setScalar(rock.size * storm * (1 + beat * 0.25) * smooth(14, 34, place.position.distanceTo(eye)) * (1 - dark * 0.5));
      place.updateMatrix();
      orbiters.setMatrixAt(index, place.matrix);
    });
    orbiters.instanceMatrix.needsUpdate = true;
    bursts.show(t, camera);
    jets.show(t);
    sparks.show(t);
    stones.show(t);
    shards.show(t);
    stage.bloom.strength = 0.26 + beat * 0.12 - wild * 0.1 + flash * 0.2 - white * 0.08;
    stage.render(t, flash * 0.9 + beat * fever * 0.18);
  }};
}
