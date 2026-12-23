// A giant golden crown hangs on chains over an empty throne in a dark gothic hall. Its sixteen spikes, the stained-glass windows, the rose window and
// the candles are equalizers, each part with a band of its own. On every beat something strikes: the crown drops on its chains, dust jumps off the
// throne, a ring runs over the floor. Before the first loud part the song tells its story in chapters: the crown wakes from cold to gold; rust and
// glowing cracks spread over it and the throne and molten drops fall from it; an army nobody sees whole marches outside; its ram splits the gate,
// which bursts. Where the song is loud one of two things happens, picked at random:
// - "fall": the crown glows, its chains snap, it breaks the throne and falls through the floor into a lake of gold;
// - "collapse", in stages on the song's beats: the hall bursts; a cold violet storm with lightning stands behind the gold; the crown burns white,
//   breaks into its spikes, jewels and arcs on a hard beat, whirls, and snaps together on the last hit.
// After the first the hall is put together again; after the last it stays a ruin under an open sky, the crown crooked on one chain, until on the
// song's last word it falls on the throne's steps and goes out.
import * as THREE from "three";
import {buildDebris} from "../kit/arsenal.js";
import {buildArmy} from "../kit/crown-army.js";
import {buildThrone} from "../kit/crown-throne.js";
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
const DRIPS = 110;
const ORBITERS = 260;
const EMBERS = 9000;
const EDGE = 0.9;                // of the half picture: nothing of the crown is shown further out, where the crown is the main thing
const STEP = 1.5;                // how far the army marches on one beat
const LAST_S = 7.1;              // so long before the end the crown falls for the last time: the song's last word
// The views of the calm first part, one to each eight beats, with the guest that moves in it; the last always shows the gate burst
const STORY = [["far"], ["throne"], ["jewels"], ["reflection"], ["farLow", "bells"], ["candles"], ["throneUp"],                  // cold, then gold
               ["engraving"], ["throne"], ["vaultTop", "bells"], ["march"], ["drip"], ["windowOut"], ["far", "banners"],         // rust, throne, dust
               ["reflection"], ["march"], ["gateOut"], ["throneUp"], ["windowOut"], ["candles"],                                 // march
               ["gate"], ["vaultTop"], ["gateOut"], ["gate"], ["burstGate"]];                                                    // break the gate
const BETWEEN = ["far", "jewels", "reflection", "throneUp", "candles", "throne"];
const RUIN = ["ruinWide", "ruinThrone", "ruinWindows", "ruinUp", "reflection", "ruinFar"];
// the views where the crown is not the main thing, or is meant to be cut: the camera is not turned to keep it whole
const UNFRAMED = new Set(["engraving", "jewels", "throne", "candles", "reflection", "march", "windowOut", "gateOut", "gate", "burstGate", "ruinWindows", "ringUp", "cracks"]);
// after the fall, one picture after another of the crown in the lake
const FALLEN = ["drop", "crater", "ringUp", "cracks", "gateFar", "above", "jewels", "cracks", "ringUp"];
const FAR_VIEWS = new Set(["far", "farLow", "vaultTop", "windowOut", "ruinFar", "ruinWide"]);
const OUTSIDE = new Set(["windowOut", "gateOut"]);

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
  // the story ends where the first loud part begins, the ruin starts where the last ends, and the last fall comes on the last word
  const storyEnd = eventList[0]?.from ?? song.seconds * 0.5;
  const ruinFrom = eventList.at(-1)?.to ?? song.seconds * 0.8;
  const lastAt = Math.max(ruinFrom + 3, pulseList.reduce((best, pulse) => (Math.abs(pulse.t - (song.seconds - LAST_S)) < Math.abs(best - (song.seconds - LAST_S)) ? pulse.t : best), 0));

  // 1. The hall, the throne, the army, the crown and its chains
  const hall = buildHall(random, size);
  scene.add(hall.group);
  const throne = buildThrone(random);
  const army = buildArmy(random);
  scene.add(throne.group, army.group);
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
  ram.group.rotation.y = Math.PI;            // it strikes from outside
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
  mustList.push(lastAt - 1.8);
  startList.push(...mustList);
  startList.sort((one, two) => one - two);
  const must = new Set(mustList);
  const cutList = startList.filter((t) => must.has(t) || !mustList.some((other) => Math.abs(other - t) < 1.6))
    .filter((t, number, list) => t !== list[number - 1] && t <= lastAt - 1.8);
  const inEvent = (t) => eventList.find((event) => t >= event.from - 0.01 && t < event.to - 0.01);
  const storyCount = cutList.filter((t) => t < storyEnd - 0.01).length;
  let storyNumber = 0;
  let betweenNumber = 0;
  let ruinNumber = 0;
  const shotList = cutList.map((t) => {
    const side = random() < 0.5 ? -1 : 1;
    const event = inEvent(t);
    if (t >= lastAt - 1.81) return {t, name: "finalFall", side};
    if (t >= ruinFrom - 0.01) return {t, name: RUIN[ruinNumber++ % RUIN.length], side};
    if (t < storyEnd - 0.01) {
      storyNumber += 1;
      const [name, guest] = storyNumber === storyCount ? STORY.at(-1) : STORY[(storyNumber - 1) % (STORY.length - 1)];
      return {t, name, guest, side};
    }
    if (!event) return {t, name: BETWEEN[betweenNumber++ % BETWEEN.length], side};
    if (event.kind === "fall") {
      if (t < event.loose - 0.1) return {t, name: "glow", side, event};
      event.views = event.views ?? 0;
      return {t, name: FALLEN[event.views++ % FALLEN.length], side, event};
    }
    const stageName = t >= event.join - 0.01 ? "join" : t >= event.burstAt - 0.01 ? "shatter" : t >= event.white - 0.01 ? "blaze" : t >= event.cold - 0.01 ? "cold" : "burst";
    event.colds = event.colds ?? 0;
    return {t, name: stageName === "cold" ? ["cold", "coldTurn"][event.colds++ % 2] : stageName, side, event};
  });
  const gateAt = shotList.find((shot) => shot.name === "burstGate")?.t ?? storyEnd - 1.8;
  // the ram strikes on every other beat while the gate breaks
  const strikeList = pulseList.filter((pulse, number) => pulse.t > gateAt - 33 && pulse.t < gateAt - 0.1 && number % 2 === 0);
  // a fallen crown's throne stands again from the first new view after the hall has healed
  for (const event of eventList) event.throneBack = cutList.find((t) => t >= event.to + HEAL_S - 0.3) ?? event.to + HEAL_S;

  // 5. All that bursts, worked out before the first picture
  const fireList = [];
  const jetList = [];
  const sparkList = [];
  const stoneList = [];
  const glassList = [];
  const splinterList = [];
  const ball = (t, x, y, z, sizeOf, life, more = {}) => fireList.push({t, x, y, z, size: sizeOf, life, seed: random(), ...more});
  const smoke = (t, x, y, z, sizeOf, life, more = {}) => ball(t, x, y, z, sizeOf, life, {cold: 1, ...more});
  const jit = (much) => (random() - 0.5) * much;
  pulseList.forEach(({t, s}, place) => {
    if (inEvent(t) || t < 12 || t > ruinFrom || s < 0.55 || place % 2) return;
    const angle = Math.PI / 4 + (Math.floor(random() * 4) * Math.PI) / 2 + t * 0.15;
    sparkList.push({t, x: Math.sin(angle) * (RADIUS + 0.4), y: HANG + 2, z: Math.cos(angle) * (RADIUS + 0.4), colour: 0xffb45a, count: Math.round(40 * s * (0.4 + feverAt(t))), speed: 12, life: 0.9, size: 0.7});
  });
  // molten drops fall from the rusting crown and hiss on the throne's steps
  const hissList = pulseList.filter((pulse, number) => pulse.t > 34 && pulse.t < gateAt && number % (pulse.t > 56 ? 2 : 3) === 0).map(({t}, number) => {
    const angle = number * 2.39996;
    const hiss = {t, x: Math.sin(angle) * 8.3, z: Math.cos(angle) * 8.3, y: 1.95};
    sparkList.push({t, x: hiss.x, y: hiss.y, z: hiss.z, colour: 0xffa020, count: 70, speed: 11, life: 0.8, size: 0.6, lift: 1.6});
    smoke(t, hiss.x, hiss.y + 0.8, hiss.z, 1.3, 1.5, {move: [0, 3.5, 0]});
    return hiss;
  });
  // the gate: splinters at every strike, then it bursts and a storm of sparks and ash runs through the hall
  strikeList.forEach(({t, s}, place) => {
    const hard = (place + 1) / strikeList.length;
    splinterList.push({t, x: jit(8), y: 7 + jit(7), z: FAR + 2.5, count: Math.round(5 + hard * 22), size: 0.8});
    sparkList.push({t, x: jit(10), y: 7 + jit(8), z: FAR + 1.8, colour: 0xffb050, count: Math.round(60 + 260 * hard * s), speed: 22, life: 1, size: 0.8});
    smoke(t, jit(12), 2, FAR + 6, 3 + hard * 2, 1.8, {move: [jit(6), 4, 7]});
  });
  splinterList.push({t: gateAt, x: 0, y: 9, z: FAR + 4, count: 170, size: 1.7});
  stoneList.push({t: gateAt, x: 0, y: 6, z: FAR + 5, count: 50, whole: true, size: 1.1});
  ball(gateAt, 0, 8, FAR + 2, 10, 1.3);
  sparkList.push({t: gateAt, x: 0, y: 10, z: FAR + 4, colour: 0xff6a10, count: 1500, speed: 82, life: 2.4, size: 0.75}, {t: gateAt, x: 0, y: 6, z: FAR + 6, colour: 0x6a5a54, count: 600, speed: 55, life: 2.4, size: 0.8});
  for (let part = 0; part < 16; part += 1) smoke(gateAt + random() * 0.4, jit(18), 2 + random() * 10, FAR + 6, 4 + random() * 4, 2.2, {move: [jit(12), 2 + random() * 4, 30 + random() * 40]});
  for (let part = 0; part < 6; part += 1) sparkList.push({t: gateAt + 0.3 + part * 0.27, x: jit(20), y: 4 + random() * 14, z: -70 + part * 12, colour: 0xff6a10, count: 260, speed: 40, life: 1.8, size: 0.7});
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
  // the last fall: the chain gives, and the crown strikes the steps
  sparkList.push({t: lastAt, x: 6, y: 24, z: 6, colour: 0xffd080, count: 300, speed: 22, life: 1, size: 0.8}, {t: lastAt + 1, x: 0, y: 2.5, z: 10, colour: 0xffa030, count: 1500, speed: 34, life: 1.8, size: 0.9, lift: 1.4});
  for (let part = 0; part < 12; part += 1) smoke(lastAt + 1 + random() * 0.2, jit(16), 1.5, 9 + jit(10), 3 + random() * 3, 3.4, {move: [jit(18), 2, jit(12)]});
  stoneList.push({t: lastAt + 1, x: 0, y: 3, z: 9, count: 36, whole: true, size: 0.6});
  // what happens on the two hardest beats of each view of the fallen crown, and what rises where the army marches
  const breakList = [];       // a point of the crown breaks off
  const heaveList = [];       // a slab rears up
  shotList.forEach((shot, number) => {
    const next = shotList[number + 1]?.t ?? song.seconds;
    const inShot = pulseList.filter((pulse) => pulse.t > shot.t + 0.25 && pulse.t < next - 0.4);
    if (!inShot.length) return;
    const hitList = [...inShot].sort((one, two) => two.s - one.s).slice(0, 2).sort((one, two) => one.t - two.t).map((pulse) => pulse.t);
    const {side, event, name} = shot;
    if (event?.kind === "fall" && ["ringUp", "cracks", "gateFar", "above"].includes(name)) {
      const spotList = {ringUp: [[-side * 11, -11], [side * 13, -6]], cracks: [[-side * 10, 4], [side * 11, -4]], gateFar: [[-13, 4], [13, 2]], above: [[side * 11, 6], [-side * 9, -9]]}[name];
      hitList.forEach((t, hit) => {
        const [x, z] = spotList[hit];
        jetList.push({t, x, z, power: 1});
        sparkList.push({t, x, y: 0, z, colour: 0xffb428, count: 220, speed: 30, life: 1.3, size: 0.8, lift: 2.1});
      });
      // the point that breaks is the one that stands there as the crown lies: its turn then is known before
      const yaw = song.read(song.travelled, event.impact) * 0.16;
      const facing = {ringUp: Math.PI + side * 0.4, above: side * 1.2}[name];
      if (facing !== undefined) {
        const off = (spike) => Math.abs(Math.atan2(Math.sin(spike.angle + yaw - facing), Math.cos(spike.angle + yaw - facing)));
        const free = crown.spikeList.map((spike, index) => ({spike, index})).filter(({index}) => !breakList.some((item) => item.index === index));
        const {index} = free.reduce((best, item) => (off(item.spike) < off(best.spike) ? item : best));
        breakList.push({t: hitList[0], index, until: event.to});
        const at = crown.spikeList[index].angle + yaw;
        sparkList.push({t: hitList[0], x: Math.sin(at) * RADIUS, y: 2.5, z: Math.cos(at) * RADIUS, colour: 0xffe0a0, count: 320, speed: 22, life: 1, size: 0.8, lift: 1});
      }
      if (name === "cracks") hitList.forEach((t, hit) => heaveList.push({t, x: side * (hit ? 2 : 9), z: hit ? 12.5 : 9}));
      if (name === "above") heaveList.push({t: hitList.at(-1), x: -side * 10, z: 7});
    }
    if (name === "march" || name === "windowOut" || name === "gateOut") {
      inShot.forEach(({t, s}, place) => {
        const z = name === "gateOut" ? FAR - 7 : 6 + jit(14);
        const x = name === "gateOut" ? jit(20) : side * (name === "march" ? WALL - 2 : WALL + 3);
        sparkList.push({t, x, y: 2 + random() * 6, z, colour: 0xffa030, count: Math.round(30 + 90 * s), speed: 9, life: 1.6, size: 0.45, lift: 2.4});
        if (place % 2 === 0) smoke(t, x, 2, z, name === "march" ? 1.8 : 3, 3, {move: [jit(3), 7, jit(3)]});
      });
    }
  });
  const bursts = buildBursts(fireList, {most: 110, clear: 12});
  const jets = buildJets(jetList.sort((one, two) => one.t - two.t));
  const sparks = buildSparks(sparkList, random, {drag: 1.7, fall: 13});
  const stones = buildDebris(stoneList, random, [0x4a4256, 0x6a5a68, 0x2e2832], {isMetal: true, skin: new THREE.MeshStandardMaterial({roughness: 0.85, flatShading: true}), piece: new THREE.IcosahedronGeometry(0.7, 0).scale(1.3, 0.55, 0.9)});
  const splinters = buildDebris(splinterList, random, [0x5a2c12, 0x3a1a0a, 0x6a3a18], {isMetal: true, skin: new THREE.MeshStandardMaterial({roughness: 0.8, flatShading: true}), piece: new THREE.TetrahedronGeometry(0.8).scale(0.22, 2, 0.16)});
  // glass: thin sharp slivers that catch the light
  const shards = buildDebris(glassList, random, [0x102a9a, 0x780a24, 0x46127a, 0x086066, 0x9a5c08], {isMetal: true, piece: new THREE.TetrahedronGeometry(0.75).scale(0.55, 1.7, 0.1),
                             skin: new THREE.MeshPhysicalMaterial({roughness: 0.08, metalness: 0.55, clearcoat: 1, flatShading: true})});
  scene.add(bursts, jets, sparks, stones, splinters, shards);

  // 6. Molten gold that drips from the hot crown, and what circles in the storm
  const liquid = new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 0.48, 0.05)});
  const drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), liquid, DRIPS);
  drips.frustumCulled = false;
  const dripList = Array.from({length: DRIPS}, () => ({angle: random() * Math.PI * 2, every: 0.75 + random() * 0.9, phase: random() * 3, big: 0.5 + random(), from: -1.9 + (random() < 0.25 ? 4.6 + random() * 2 : 0)}));
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.46, 14, 12), liquid, hissList.length + 1);
  drops.frustumCulled = false;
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
  scene.add(drips, drops, orbiters, tipFlames, vortex);

  // the dark ring the landed crown presses on the floor, without which it seems to hover once its light goes out
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(2 * RADIUS + 6, 2 * RADIUS + 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {strength: {value: 0}},
    vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float strength; varying vec2 at;
      void main() { float off = (length(at) - ${RADIUS.toFixed(1)}) / 1.3; gl_FragColor = vec4(0.0, 0.0, 0.0, strength * exp(-off * off)); }`}));
  scene.add(contact);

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
  // each view places the camera, `a` seconds into it (faster while the song is loud), and may give the lens its width
  const VIEWS = {
    // the whole length of the hall, the crown small in it
    far: (a, side) => { eye.set(side * (7 - a * 0.4), 27 - a * 0.5, 53 - a * 0.9); look.set(0, 13, -20); },
    farLow: (a, side) => { eye.set(side * (12 - a * 0.3), 2.6 + a * 0.15, 53 - a * 1.1); look.set(side * -2, 17, -10); },
    // the empty throne, the crown above the picture's top
    throne: (a, side) => { eye.set(side * (9 - a * 0.5), 3 + a * 0.1, 19 - a * 0.5); look.set(0, 5.5, -3); },
    // close beside the jewels, turning past them; a tall picture is too narrow for a name plate, so there the camera stays beside the plates
    jewels: (a, side) => {
      const turn = isTall ? crown.group.rotation.y + side * (1.95 - a * 0.1) : side * (0.95 - a * 0.13);
      around(turn, 13.2, crown.group.position.y - 1.4 + a * 0.2, 0.9);
      return 40;
    },
    // the crown only as it lies in the wet floor
    reflection: (a, side) => { eye.set(side * (5 - a * 0.4), 4.6, 43 - a * 1.2); look.set(0, -1.6, 24 - a * 0.5); return 40; },
    // along the row of candles, just over the floor, toward the gate
    candles: (a, side) => { eye.set(side * 10.3, 5.3 + a * 0.08, -8 - a * 3); look.set(side * 12.4, 5.6, -62); },
    // from the throne's seat straight up into the ring; a tall picture starts lower and farther forward, so the ring fits its width
    throneUp: (a, side) => {
      eye.set(Math.sin(a * 0.22 * side) * 1.2, isTall ? 6.2 : 9.3, (isTall ? 6.4 : -0.4) + Math.cos(a * 0.22) * 1.6);
      look.set(0, 30, -3.5);
      return 68;
    },
    // from the top of the vault, down along a chain; a tall picture looks from under the ribs, which would else bar the crown
    vaultTop: (a, side) => { eye.set(side * (9 - a * 0.5) * (isTall ? 0.6 : 1), (isTall ? 43 : 55) - a * (isTall ? 0.8 : 1.3), 13 - a * 0.4); look.set(0, 9, -1); },
    // a window close, the army passing behind it
    march: (a, side) => {
      if (isTall) { eye.set(side * (16.5 + a * 0.4), 8 + a * 0.3, 13.5 - a * 0.4); look.set(side * 31, 17, 9); return 50; }
      eye.set(side * (17.5 + a * 0.4), 7 + a * 0.3, 14.5 - a * 0.5);
      look.set(side * 31, 14.5, 7.5);
      return 64;
    },
    // from outside, through a window, over the heads of those who march
    windowOut: (a, side) => {
      if (isTall) { eye.set(side * (WALL + 20 - a * 0.8), 8, 16 - a * 0.5); look.set(side * WALL, 11.5, 8); return 46; }
      eye.set(side * (WALL + 25 - a * 1.1), 9 - a * 0.1, 18 - a * 0.7);
      look.set(side * 12, 13.5, 2);
      return 50;
    },
    // behind the army at the gate, as its ram goes in
    gateOut: (a, side) => {
      if (isTall) { eye.set(side * (11 - a * 0.5), 15 - a * 0.2, FAR - 29 + a * 0.8); look.set(0, 11, FAR - 3); return 44; }
      eye.set(side * (19 - a * 0.8), 17 - a * 0.3, FAR - 36 + a * 0.8);
      look.set(-side * 1, 9, FAR - 3);
    },
    // from inside the ring, up past its points into the vault
    ringUp: (a, side) => { eye.set(side * (2.5 - a * 0.3), 2.3 + a * 0.12, 6 - a * 0.25); look.set(-side * 1.5, isTall ? 15 : 13, -8); return 74; },
    // low over the broken floor, the lava between the lens and the crown
    cracks: (a, side) => { eye.set(side * (7 - a * 0.5), 2.3 - a * 0.05, 19.5 - a * 0.6); look.set(0, 2.6, 4); return 60; },
    // from the gate, far off, over a row of those who have broken in
    gateFar: (a, side) => { eye.set(side * (4 - a * 0.3), isTall ? 15 : 10.2, FAR + 5 + a * 0.9); look.set(0, isTall ? 3.6 : 9.6, -8); return isTall ? 25 : 31; },
    // straight down on it
    above: (a, side) => { eye.set(Math.sin(a * 0.2 * side) * 3, 36 - a * 1.1, Math.cos(a * 0.2 * side) * 3); look.set(0, 0, 0); },
    // inside, close to the gate that takes the blows
    gate: (a, side) => { eye.set(side * (8 - a * 0.5), 5 + a * 0.1, FAR + 30 - a * 1.1); look.set(0, 10, FAR); },
    burstGate: (a, side) => { eye.set(side * (6 - a * 0.3), 9, -31 + a * 2.5); look.set(0, 11, FAR); },
    // gold drops from the crown to the steps
    drip: (a, side) => { eye.set(side * (10.5 - a * 0.3), 4 + a * 0.15, 25 - a * 0.6); look.set(0, 10, 0); },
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
    // the ruin
    ruinWide: (a, side) => { eye.set(side * (13 - a * 0.6), 6 + a * 0.3, 46 - a * 1.2); look.set(0, 17, -10); },
    // high enough that the nearest candles do not stand huge before the lens
    ruinThrone: (a, side) => { eye.set(side * (15 - a * 0.8), (isTall ? 14 : 12) - a * 0.1, 30 - a * 0.7); look.set(side * -1, 11, -3); },
    ruinWindows: (a, side) => { eye.set(side * -8, 6 + a * 0.3, -14 - a * 1.6); look.set(side * 31, 14, -38); },
    // from the steps before the empty seat up into the crooked crown
    ruinUp: (a, side) => { eye.set(side * (7 - a * 0.3), 4.6, 12 - a * 0.4); look.set(0, 17, -3); return 62; },
    ruinFar: (a, side) => { eye.set(side * (20 - a * 0.7), 33 - a * 0.8, 50 - a); look.set(0, 9, -14); },
    finalFall: () => { eye.set(isTall ? 5 : -5, isTall ? 17 : 13, 45); look.set(isTall ? 1 : 3, 7, 0); },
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
      if (tooBig > 1) wide = Math.min(isTall ? 108 : 92, (Math.atan(half * tooBig) * 360) / Math.PI);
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
    const view = shot.name;
    const ruined = t >= ruinFrom;
    const story = t < storyEnd;

    // 1. What happens now
    const fall = ruined ? undefined : eventList.find((event) => event.kind === "fall" && t >= event.from && t < event.to + HEAL_S);
    const collapse = ruined ? undefined : eventList.find((event) => event.kind === "collapse" && t >= event.from && t < event.to + HEAL_S);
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
    // the gate and the army
    const struckList = strikeList.filter((pulse) => pulse.t <= t);
    const sinceStrike = struckList.length ? t - struckList.at(-1).t : 9;
    const blow = story ? Math.exp(-sinceStrike * 7) : 0;
    const damage = story ? (struckList.length / (strikeList.length + 1)) * smooth(0, 0.1, sinceStrike + (struckList.length > 1 ? 1 : 0)) : 0;
    const breach = t >= gateAt && t < storyEnd + 4 ? t - gateAt : -1;
    if (breach >= 0) {
      flash = Math.max(flash, Math.exp(-breach * 4));
      shake += Math.exp(-breach * 2) * 1.6;
    }
    shake += blow * 0.45;
    const march = story ? smooth(31, 40, t) : 0;
    const travel = (beatNow.number + smooth(0, 0.5, beatNow.share)) * STEP;
    // the last fall
    const sinceLast = t - lastAt;
    const drop = clamp(sinceLast) ** 2;
    const out = smooth(1.2, 5.6, sinceLast);
    if (sinceLast >= 1) {
      flash = Math.max(flash, Math.exp(-(sinceLast - 1) * 4));
      shake += Math.exp(-(sinceLast - 1) * 2.4) * 1.8;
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
        const outward = 1 - Math.exp(-(t - burstAt) * 5.5);
        const home = clamp((join - t) / 0.32);               // they fly back ever faster and meet on the hit
        apart = outward * (1 - (1 - home) ** 2);
        whirled = Math.PI * 2 * smooth(0, 1, (t - burstAt) / (join - burstAt));
      }
      heat = storm * (1 - cold) * 0.2 + white * 0.4;
      shake += storm * (0.1 + beat * 0.35);
    }
    const wild = Math.max(storm, fall ? smooth(fall.from, fall.loose, t) * (1 - healed(fall)) : 0);
    const orange = wild * (1 - cold) * (1 - dark) * (1 - lies);          // how much fire colours the light
    const broken = Boolean(fall) && t > fall.impact;
    // the crown's own state: cold and dark until the first beats wake it, then rust and glowing cracks spread over it and the throne
    const asleep = clamp(1 - (t - 7) / 9 - (t > 8.5 ? beat * 0.35 : 0));
    const rust = ruined ? mix(0.62, 0.9, out) : story ? smooth(24, 76, t) * 0.72 : 0;
    const split = ruined ? 0.4 * (1 - out) : story ? smooth(38, 87, t) * 0.9 : 0;

    // 2. The crown: it hangs, sways, is struck down by every beat, may fall, and may break
    const side = beatNow.number % 2 ? 1 : -1;
    const jolt = beatNow.power * Math.exp(-beatNow.age * 5) * (1 - fallen);
    const hangY = HANG + Math.sin(t * 0.7) * 0.4 - jolt * 1.15 + storm * 3.5;
    if (ruined) {
      // crooked on one chain, and at the last on the steps, rocking to rest
      const rock = sinceLast > 1 ? Math.exp(-(sinceLast - 1) * 2.6) * Math.sin((sinceLast - 1) * 11) : 0;
      const sway = (1 - drop) * (Math.sin(t * 0.9) + jolt * side * 0.6);
      // it rests beside the seat, so that the throne is seen with it; a tall picture has less room at the side
      // it leans with one edge on the steps and the other on the floor
      crown.group.position.set(mix(2.4 + sway * 0.7, isTall ? 4 : 10.5, drop), mix(16 + Math.sin(t * 0.7) * 0.3 - jolt * 0.6, 3.7, drop) + Math.abs(rock) * 1.4, mix(0, isTall ? 12 : 7.5, drop));
      crown.group.rotation.set(mix(0.16 + sway * 0.04, isTall ? 0.17 : 0.1, drop) + rock * 0.08, 0.35, mix(0.4 + sway * 0.05, isTall ? -0.06 : -0.14, drop) + rock * 0.1);
      crown.group.scale.setScalar(1);
    } else {
      // seen from straight above, every beat of the view drives it deeper into the lake
      const sunk = view === "above" ? 0.24 * Math.max(0, beatNow.number - pulseList.findLastIndex((pulse) => pulse.t <= shot.t) + smooth(0, 0.3, beatNow.share)) : 0;
      crown.group.position.set(Math.sin(t * 0.43) * 0.5 * (1 - fallen) + storm * Math.sin(t * 2.3) * 0.7 * (1 - apart), mix(hangY, DOWN + (broken ? beat * 1.5 : 0) - sunk, fallen),
                               storm * Math.cos(t * 1.9) * 0.5);
      // lying in the lake it no longer turns
      const turned = fall ? mix(way, song.read(song.travelled, fall.impact), lies) : way;
      // in the storm it spins: whole turns over the event, so it ends facing as it began
      const whirl = collapse ? clamp((t - collapse.from) / (collapse.to + HEAL_S - collapse.from)) * Math.round((collapse.to - collapse.from) * 0.1) * Math.PI * 2 : 0;
      crown.group.rotation.set(fallen * 0.2 + Math.sin(t * 0.55) * 0.035 + jolt * side * 0.035 + storm * Math.sin(t * 2.9) * 0.05, turned * 0.16 + whirl,
                               fallen * 0.15 + Math.sin(t * 0.8) * 0.03 - jolt * side * 0.05);
      crown.group.scale.setScalar(1 + jolt * 0.035 + (broken ? beat * 0.05 : 0) + white * beat * 0.05);
    }
    contact.visible = ruined && sinceLast > 0.6;
    contact.position.set(crown.group.position.x, 0.06, crown.group.position.z);
    contact.material.uniforms.strength.value = smooth(0.6, 1.05, sinceLast) * 0.85;
    crown.group.updateMatrixWorld();
    crown.scatter(apart, whirled);
    for (const spike of crown.spikeList) spike.part.visible = true;
    for (const item of breakList) {
      const since = t - item.t;
      if (since < 0 || t >= item.until) continue;
      // it tips outward over its foot and drops into the lake
      const {part, angle} = crown.spikeList[item.index];
      const foot = new THREE.Vector3(Math.sin(angle) * RADIUS, 1.6, Math.cos(angle) * RADIUS);
      part.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle)), Math.min(2.4, since * 2.2));
      part.position.copy(foot).applyQuaternion(part.quaternion).negate().add(foot).add(new THREE.Vector3(Math.sin(angle) * since * 3.5, since * 5 - since * since * 9, Math.cos(angle) * since * 3.5));
      part.visible = since < 1.5;
    }
    crown.group.updateMatrixWorld();
    crown.spikeList.forEach((spike, index) => { spikeLevels[index] = song.bandAt(t, spike.share) ** 0.85; });
    crown.show({t, levelList: spikeLevels, beat, heat, melt: fall ? heat * fallen * (1 - lies) * 0.8 + lies * 0.12 : 0, white, low: lies,
                cold: ruined ? out * 0.55 : story ? asleep : 0, rust, split, alive: 1 - out});
    if (lies > 0.5) crown.setEnvironment(lakeGold, 0.95 + beat * 0.25);
    else if (cold > 0.5) crown.setEnvironment(calmGold, 1.15 + beat * 0.35);
    else if (dark > 0.5) crown.setEnvironment(calmGold, 0.8);
    else if (wild > 0.5) crown.setEnvironment(fireGold, 0.6 + beat * 0.2);
    else crown.setEnvironment(calmGold, (0.9 + beat * 0.35) * (ruined ? 1 - out * 0.5 : story ? 1 - asleep * 0.55 : 1));

    chains.iron.emissive.setRGB(0.8, 0.18, 0.02).multiplyScalar(fall ? heat * 0.7 * (1 - lies) : 0);
    chains.mesh.visible = apart < 0.02;
    chains.show(t, chainTop.map((top, chain) => {
      anchor.copy(crown.anchor(chain)).applyMatrix4(crown.group.matrixWorld);
      const from = top.clone();
      if (ruined) {
        // one chain holds, until the last fall
        const since = chain === 0 ? sinceLast : 20;
        if (since > 4) return {from, to: new THREE.Vector3(from.x, 30, from.z), broken: 30, shake: 0};
        return {from, to: anchor.clone(), broken: since >= 0 ? since : -1, shake: beat * 0.4};
      }
      const snapped = fall && t >= fall.snapList[chain] ? t - fall.snapList[chain] : -1;
      if (collapse) from.multiplyScalar(1 + storm * 0.25);
      if (snapped >= 0 && healed(fall) > 0.35) return {from, to: anchor.clone(), broken: -1, shake: 0.1};
      return {from, to: anchor.clone(), broken: snapped, shake: beat * 0.55 + storm * 0.5};
    }));

    // 3. The flames of the spikes' tips stand above the crown, each as high as its band
    const lit = story ? 1 - asleep : 1 - out;
    crown.spikeList.forEach((spike, index) => {
      spot.copy(spike.spot).applyMatrix4(spike.part.matrixWorld);
      const level = spikeLevels[index];
      tipFlames.set(index, spot.x, spot.y + 0.1, spot.z, 0.7 + level * 0.8, spike.part.visible && level > 0.08 && lit > 0.05 ? (level ** 1.5 * 4.5 + beat * level * 1.5) * lit : 0,
                    (0.45 + level * 0.6) * (1 - lies * 0.75) * (1 - cold * 0.3) * (view === "engraving" || view === "jewels" ? 0.3 : 1) * lit);
    });
    tipFlames.finish(t);
    // and the storm winds its embers up round the crown
    vortex.show(t, storm * (1 - cold * 0.85) * (1 - dark * 0.5) * 0.55, beat, (share) => song.bandAt(t, share));

    // 4. The hall and the throne
    const isFar = FAR_VIEWS.has(view);
    const isOutside = OUTSIDE.has(view);
    for (let index = 0; index < 14; index += 1) windowLevels[index] = song.bandAt(t, 0.04 + (((index * 5) % 14) / 13) * 0.86) * smooth(0, 1.2, t) * (1 - out * 0.7);
    for (let index = 0; index < 16; index += 1) roseLevels[index] = song.bandAt(t, index / 16);
    hall.show({t, age: collapse ? t - collapse.from - 0.15 : -1, back: collapse ? healed(collapse) : 1, gate: blow * 0.1, burst: collapse ? t - collapse.from : -1,
               power: clamp(0.15 + beat * 1.1 + fever * 0.3 + march * 0.3 + (breach >= 0 ? 0.6 : 0)), windowLevels, roseLevels, beat, fire: fall ? wild * (1 - lies * 0.85) : clamp(fever - 0.75) * 0.6,
               broken: ruined ? 0.62 : fall ? 0.34 * wild : clamp(fever - 0.6) * 0.2,
               ruined, damage, breach: ruined ? -1 : breach, outside: isOutside, march, travel, see: view === "windowOut" ? 1 : 0, wide: isFar ? 1 : 0});
    const floor = hall.floor;
    const heaving = fall && heaveList.findLast((item) => item.t <= t && t - item.t < 2.5);
    floor.pose(t, fall ? t - fall.impact : -1, fall ? healed(fall) : 1, beat, heaving ? {x: heaving.x, z: heaving.z, age: t - heaving.t} : null);
    const uniforms = floor.uniforms;
    uniforms.clock.value = t;
    uniforms.sigil.value = clamp(now.bass * 0.5 + beat * 0.8) * (story ? 1 - asleep * 0.8 : 1 - out);
    uniforms.beat.value = beatNow.power;
    uniforms.ringAge.value = beatNow.age;
    uniforms.crack.value = ruined ? 0.42 * (1 - out * 0.6) : fall ? smooth(fall.impact, fall.impact + 0.8, t) * (1 - healed(fall)) : storm * (0.55 - cold * 0.45 - dark * 0.2);
    uniforms.molten.value = ruined ? 0 : Math.max(fever * 0.75 * (1 - cold), wild * (1 - cold * 0.9));
    uniforms.shade.value = 0.65 * (1 - fallen) * (1 - storm * 0.7);
    uniforms.fire.value = orange;
    uniforms.moon.value = 1 - wild * (1 - lies) * (1 - cold);
    uniforms.wet.value = view === "reflection" ? 1 : 0;
    uniforms.march.value = march;
    uniforms.travel.value = travel;
    const smashed = fall && t >= fall.impact - 0.25 ? t - fall.impact + 0.25 : -1;
    const isGone = eventList.some((event) => event.kind === "fall" && t >= event.to && t < event.throneBack && !ruined);
    throne.group.visible = !isGone && !isOutside;
    throne.show({split: ruined ? 1 : story ? smooth(27, 82, t) : 0, rust: ruined ? 0.85 : story ? smooth(25, 70, t) : 0, beatAge: beatNow.age,
                 power: beatNow.power * (1 - out), smashed: fall && t < fall.to ? smashed : -1});
    if (fall && t >= fall.to) throne.group.visible = false;
    const fire = !story || view === "gateOut" ? 0 : march * (view === "march" ? 1.15 : view === "windowOut" ? 0.75 : 0.3);
    army.show({t, travel, step: beatNow.share, where: view === "gateFar" ? "row" : isOutside ? "out" : breach >= 0 && !ruined ? "door" : "", beat, fire});

    // 5. The guest of this view, and the ram
    const guest = shot.guest;
    const struck = Boolean(fall) && t > fall.impact && healed(fall) < 0.5;         // once the floor is struck, nothing stands round the crown
    bells.group.visible = guest === "bells" && !collapse;
    ram.group.visible = view === "gateOut" || view === "burstGate";
    banners.group.visible = guest === "banners" && !collapse;
    braziers.group.visible = Boolean(fall) && !struck;
    bells.show(beatNow.number, beatNow.share, beatNow.power);
    // outside it draws back and drives in; through the broken gate its head follows the burst
    const strike = view === "gateOut" ? Math.max(Math.exp(-sinceStrike * 9), smooth(0.5, 1.05, sinceStrike)) : 1;
    ram.group.position.z = view === "burstGate" ? FAR - 66 - (1 - smooth(0, 0.35, breach)) * 14 : FAR - 76;
    ram.show(strike);
    banners.show(t, beat + fever * 0.4);
    braziers.show(t, (share) => song.bandAt(t, share), Math.max(now.snare, beat) * (0.3 + fever * 0.7));
    candles.group.visible = !(collapse && storm > 0.55) && !isOutside;
    candles.show(t, (share) => song.bandAt(t, share), beat * (1 - out), ruined ? 0.35 + out * 0.6 : wild + (breach >= 0 ? Math.exp(-breach) : 0), struck ? 27 : 0,
                 isFar ? 1.8 : 1, view === "candles" || story ? Math.max(blow, beatNow.power * Math.exp(-beatNow.age * 10) * (view === "candles" ? 1 : 0)) : 0);
    shafts.show(t, ruined || isOutside ? 0 : (1 - wild * (1 - lies * 0.7)) * (1.15 - fever * 0.5 + beat * 0.35) * (story ? 1 - asleep * 0.4 : 1));
    motes.show(way + (wild + (ruined ? 1 : 0)) * t * 0.6, ruined || orange > 0.3 || (breach >= 0 && breach < 4) ? 1 : 0, ruined ? 0.42 - out * 0.15 : 1);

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
    hissList.forEach((hiss, index) => {
      // let go by the rim so long before that it lands on the beat
      const from = crown.group.position.y - 2;
      const air = Math.sqrt(Math.max(0, from - hiss.y) / 15);
      const a = t - (hiss.t - air);
      if (a < 0 || a > air) { drops.setMatrixAt(index, hidden); return; }
      place.position.set(hiss.x, from - 15 * a * a, hiss.z);
      place.rotation.set(0, 0, 0);
      place.scale.set(1, 1 + a * 3.5, 1);
      place.updateMatrix();
      drops.setMatrixAt(index, place.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;

    // 7. Sky and light
    sky.uniforms.clock.value = t;
    sky.uniforms.storm.value = ruined ? 1 : storm;
    sky.uniforms.cold.value = ruined ? 0.6 + out * 0.4 : cold;
    sky.uniforms.dark.value = ruined ? 0.25 + out * 0.3 : dark;
    const bolt = storm * Math.max(cold * Math.exp(-beatNow.age * 6), (beatNow.number % 2 === 0 ? Math.exp(-beatNow.age * 7) : 0) * 0.8);
    sky.uniforms.bolt.value = bolt;
    sky.uniforms.boltAt.value = (beatNow.number * 2.39996) % 6.2832 - 3.1416;
    scene.fog.color.setRGB(mix(0.004, 0.035, orange), mix(0.0032, 0.008, orange), mix(0.01, 0.004, orange));
    scene.fog.density = mix(0.0058, 0.0042, wild);
    // cool moonlight, except where the fire is the light
    moon.intensity = mix(mix(1.7, 0.5, orange), 2.3, lies) + bolt * 4 + cold * 0.6 + (ruined ? 0.4 - out * 0.5 : 0);
    moon.color.setRGB(mix(0.27, 1, orange), mix(0.37, 0.4, orange), mix(1, 0.2, orange));
    moon.position.set(mix(-26, -52, lies), mix(66, 34, lies), mix(34, 16, lies));
    back.intensity = 0.8 + beat * 1.2 + wild * 0.4 + cold * 1.6 + march * 0.4;
    back.color.setRGB(mix(1, 0.3, Math.max(cold, lies)), mix(0.2, 0.4, Math.max(cold, lies)), mix(0.38, 1, Math.max(cold, lies)));
    warm.position.set(0, 5, 11);
    warm.intensity = (140 + beat * 420 + fever * 100) * (1 - lies) * (1 - dark * 0.7) * (story ? 1 - asleep * 0.75 : 1 - out);
    front.position.set(-20, crown.group.position.y + 6, 26);
    front.intensity = (mix(330, 180, orange) + beat * 260 + cold * 260) * (1 - dark * 0.6) * (story ? 1 - asleep * 0.7 : 1 - out * 0.65);
    front.color.setRGB(1, mix(0.69, 0.82, lies), mix(0.35, 0.68, lies));
    // the heat: under the hanging crown, and under the fallen one from the lake
    fireLight.position.copy(crown.group.position).y += broken ? -1.6 : -9;
    fireLight.intensity = ruined ? (55 + beat * 120) * (1 - out) : broken ? (18 + beat * 45) * (1 - healed(fall)) : orange * (130 + beat * 420) + flash * 200 + fever * 150 * beat + dark * white * 120;
    farLight.position.set(0, 24, -62);
    farLight.intensity = (800 + beat * 1400) * (1 - dark * 0.8) * (ruined ? 0.6 : 1);
    farLight.color.setRGB(mix(0.22, 1, orange), mix(0.12, 0.25, orange), mix(1, 0.05, orange));
    // the stones of the vault in the air
    hall.flying.crownAt.value.copy(crown.group.position);
    hall.flying.gold.value = 1 + beat * 0.8;
    hall.flying.bolt.value = bolt + beat * storm * 0.3;
    // from the gate the row stands black: nothing lights their backs
    if (view === "gateFar") farLight.intensity = 0;
    if (story && view === "march") {
      farLight.color.setRGB(1, 0.42, 0.1);
      farLight.position.set(shot.side * 25, 9, 12);
      farLight.intensity = march * (120 + beat * 650);
    }
    if (isOutside || view === "gate" || view === "burstGate") {
      // the army's fire lights what it stands before
      farLight.color.setRGB(1, 0.45, 0.14);
      if (view === "windowOut") farLight.position.set(shot.side * (WALL + 14), 12, 12);
      else if (view === "gateOut") farLight.position.set(shot.side * 9, 15, FAR - 16);
      else farLight.position.set(0, 9, FAR + 5);
      farLight.intensity = view === "windowOut" ? 520 + beat * 600 : view === "gateOut" ? 900 + beat * 900 : 90 + damage * 200 + blow * 420 + (breach >= 0 ? 1100 : 0);
    }

    // 8. The camera: it moves faster while the song is loud, every beat pushes it in, and where the crown is the main thing it stays whole
    const run = age * (0.45 + clamp(now.intensity) * 0.75) + (1 - Math.exp(-age * 3)) * 0.2;
    camera.fov = 50;
    const lens = VIEWS[view](Math.min(run, 7), shot.side) ?? 50;
    if (isTall && view !== "engraving") eye.sub(look).multiplyScalar(1.08).add(look);
    if (!isOutside) {
      eye.z = clamp(eye.z, FAR + 2.4, NEAR - 3);
      eye.x = clamp(eye.x, -WALL + 3, WALL - 3);
    }
    eye.y = Math.max(1.6, eye.y);
    const fov = UNFRAMED.has(view) ? lens : frameCrown(lens + now.drop * 4);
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
    splinters.show(t);
    shards.show(t);
    stage.bloom.strength = 0.26 + beat * 0.12 - wild * 0.1 + flash * 0.2 - white * 0.08;
    stage.render(t, flash * 0.9 + beat * fever * 0.18);
  }};
}
