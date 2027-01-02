// Two Lighthouses: two lighthouses stand on cliffs over a sea of clouds, hers gold and his silver. Neither sees the other, only the light that goes by. She dances on a flat rock
// with rainwater before her tower, he before his. Then the lamps go dark, the other one answers, and the clouds rise between them as a bridge of light.
import * as THREE from "three";
import {buildAir, buildBeams, buildSky} from "../kit/cloudlamps-air.js";
import {HAND_DICT} from "../kit/cloudlamps-hands.js";
import {ROCK, buildCliff, buildGrass, buildLighthouse, buildRing, buildRock, cliffAt, poolAt} from "../kit/cloudlamps-land.js";
import {buildPine} from "../kit/cloudlamps-pine.js";
import {buildFlowers} from "../kit/cloudlamps-plants.js";
import {SCENE_DICT} from "../kit/cloudlamps-scenes.js";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY, NEAR_BODY_WITH_WALL, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {BED_DICT} from "../kit/cloudlamps-bed.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

// The song's own turns, from the moments its lines are sung. A slow beat is 0.72 seconds
const AT = {holly: 11.9, verse1: 23.8, sweep: 35.4, chorus1: 47.3, cross: 58.8, verse2: 70.0, pine: 76.4, glass: 80.4, name: 86.3, chorus2: 92.9, bells: 104.5, dark: 116.8, answer: 119.8, solo: 127.0, wheel: 140.0, last: 149.8, pinks: 161.3, out: 167.8, rise: 171.5, end: 180.0};

// Where her cliff (A) and his (B) stand, as (x, z) moved away from behind the rock. A set changes only with a cut
const SETS = {hers: {a: [0, 0], b: [110, -190]}, his: {a: [-110, -190], b: [0, 0]}, both: {a: [-34, -80], b: [34, -80]}};
const SET_LIST = [[0, "hers"], [AT.cross, "both"], [AT.verse2, "his"], [AT.dark, "both"]];

const MOODS = {
  ember: {skyTop: 0x1c1c60, skyLow: 0xd4705c, cloudLit: 0xf4a48c, cloudDark: 0x40305e, sunColour: 0x9c4a30, way: [-0.55, 0.10, -0.8], stars: 0.3, murk: 0.0026},
  pearl: {skyTop: 0x4450b0, skyLow: 0xcc9cdc, cloudLit: 0xf2d6f2, cloudDark: 0x605aa4, sunColour: 0xb07888, way: [-0.55, 0.22, -0.8], stars: 0, murk: 0.0026},
  plum: {skyTop: 0x241c60, skyLow: 0x8c589c, cloudLit: 0xd0a8d8, cloudDark: 0x302a62, sunColour: 0x783458, way: [-0.55, 0.12, -0.8], stars: 0.4, murk: 0.0026},
  slate: {skyTop: 0x0c4474, skyLow: 0x58b0b8, cloudLit: 0xa8e0dc, cloudDark: 0x1a4a6c, sunColour: 0x40706c, way: [0.5, 0.25, -0.8], stars: 0.15, murk: 0.0026},
  night: {skyTop: 0x0c1444, skyLow: 0x38408c, cloudLit: 0x7888cc, cloudDark: 0x141c4c, sunColour: 0x26304a, way: [0.3, 0.45, -0.8], stars: 0.9, murk: 0.0022},
  breath: {skyTop: 0x060c1e, skyLow: 0x1a2744, cloudLit: 0x3c4c70, cloudDark: 0x0a1226, sunColour: 0x10182c, way: [0.3, 0.45, -0.8], stars: 1, murk: 0.0022},
  morning: {skyTop: 0x6c8cb4, skyLow: 0xf6c8b0, cloudLit: 0xfff0e4, cloudDark: 0xa88a9c, sunColour: 0xf0a878, way: [0.0, 0.10, -1.0], stars: 0, murk: 0.0024},
};
const MOOD_LIST = [[0, "ember"], [AT.holly + 3, "ember"], [AT.verse1 + 1, "pearl"], [AT.sweep, "pearl"], [AT.sweep + 6, "plum"], [AT.cross - 0.4, "plum"], [AT.cross, "night"], [AT.verse2 - 0.1, "night"], [AT.verse2, "slate"], [AT.name, "slate"], [AT.chorus2, "slate"], [AT.bells + 4, "night"], [AT.dark - 0.6, "night"], [AT.dark + 0.8, "breath"], [AT.solo - 1, "breath"], [AT.solo + 2, "night"], [AT.last - 4, "night"], [AT.pinks + 1, "morning"], [200, "morning"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once, forwards, in its scene
const MOVE_DICT = {
  lampHer: {clip: "eva-lamp", from: 0.45, to: 5.05},
  lampHim: {clip: "him-lamp", from: 0.45, to: 3.7},
  nearHer: {clip: "eva-near", from: 0.4, to: 4.7, ...NEAR_BODY_WITH_WALL},
  nearHim: {clip: "him-near", from: 0.1, to: 4.9, ...NEAR_BODY},
  soloHer: {clip: "eva-solo", from: 0.7, to: 7.95},
  soloHim: {clip: "him-solo", from: 0.6, to: 7.95},
  lastHer: {clip: "eva-last", from: 0.3, to: 5.05, edge: 60},
  lastHim: {clip: "him-last", from: 0.4, to: 5.05, edge: 40},
  wheelHer: {clip: "eva-wheel", from: 2.3, to: 5.05},
  wheelHim: {clip: "him-wheel", from: 1.3, to: 4.0},
  outHer: {clip: "eva-out", from: 0.6, to: 5.05},
  outHim: {clip: "him-out", from: 0.6, to: 4.8},
};

// The bed of flowers in which they dance: from when to when it stands
const BED_TIMES = [[AT.verse1 - 4, AT.sweep + 1], [AT.chorus1 - 5, AT.cross + 1], [AT.verse2 - 5, AT.bells + 1], [AT.solo - 3, AT.wheel + 1.5], [AT.last - 5, 999]];

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[8.6, AT.holly, "h3-lens", {heart: 0.66, colour: [0.66, 0.26, 0.34], light: [1.0, 0.52, 0.40], much: 0.9, spared: 0.9}], [20.6, AT.verse1, "h3-bee", {heart: 0.67, colour: [0.44, 0.28, 0.62], light: [0.92, 0.62, 0.88], much: 0.5, spared: 0.9}], [44.1, AT.chorus1, "h3-herface", {part: [0.49, 0.04], heart: 0.50, bright: 1.15, colour: [0.46, 0.20, 0.56], light: [0.90, 0.60, 0.92], much: 0.8, spared: 0.9}], [66.8, AT.verse2, "h3-key", {part: [0.0, 0.64], heart: 0.41, bright: 1.12, colour: [0.20, 0.24, 0.50], light: [0.80, 0.86, 1.0], much: 0.35, spared: 1.0}], [72.4, AT.pine, "h3-twolamps", {part: [0.14, 0.96], heart: [0.22, 0.80, 0.30, 0.74], bright: 1.15, colour: [0.06, 0.36, 0.44], light: [0.72, 0.96, 0.98], much: 0.5, spared: 1.0}], [AT.glass, 84.0, "h3-glass", {part: [0.10, 0.84], heart: [0.63, 0.33, 0.12, 0.82], bright: 1.15, colour: [0.10, 0.36, 0.46], light: [0.70, 0.96, 0.98], much: 0.4, spared: 1.0}], [96.4, 99.6, "h3-wick", {part: [0.26, 1.0], heart: 0.51, bright: 1.0, colour: [0.06, 0.36, 0.44], light: [0.72, 0.96, 0.98], much: 0.45, spared: 1.0}], [101.4, AT.bells, "h3-hisface", {part: [0.32, 0.96], heart: 0.52, bright: 1.12, colour: [0.10, 0.36, 0.46], light: [0.70, 0.96, 0.98], much: 0.35, spared: 1.0}], [113.6, AT.dark, "h3-bell", {part: [0.26, 0.98], heart: 0.67}], [123.6, AT.solo + 0.2, "h3-awake", {part: [0.0, 0.76], heart: 0.77}], [164.7, AT.out, "h3-hands", {part: [0.06, 0.94], heart: 0.50}]];

// The plants that are alive stand at the back of the rock like two small lighthouses, a golden one on her side and a silver one on his. In his part only his is there.
// `aside` is how far from the middle, first in a wide picture, then in a tall one
const GOLDEN = {clip: "h3-alone-gold", aside: [-11.4, -6.8], z: -11.5, high: 17, long: 8, phase: 0.2, mirror: 0.45};
const LIVING_LIST = [
  {...GOLDEN, comes: 25.0, goes: AT.verse2 - 1},
  {...GOLDEN, comes: AT.solo - 3.5, moved: [{from: AT.solo, to: AT.wheel + 2, aside: [-11.4, -12.9]}, {from: AT.last, to: AT.pinks, aside: [-11.4, -10.4]}]},
  {clip: "h3-alone-silver", aside: [11.4, 6.8], z: -11.5, high: 17, long: 9, phase: 0.7, comes: AT.verse2 + 0.6, mirror: 0.45, moved: [{from: AT.solo, to: AT.wheel + 2, aside: [11.4, 12.4]}, {from: AT.last, to: AT.pinks, aside: [11.4, 9.0]}]},
];

const DANCERS = 2, TALL = 7.5, HIM = 0, HER = 1;
const BEFORE = 0.6;         // in a scene of two she stands this far before the middle and he behind it: nearly level, the one in front would change while the camera passes, and her arm would jump over him

// The parts that belong to the lamps, the clouds and the plants: nobody dances in them
const DRAWN_LIST = [["lamp", 0, AT.holly], ["holly", AT.holly, AT.verse1], ["sweep", AT.sweep, AT.chorus1], ["cross", AT.cross, AT.verse2], ["pine", AT.pine, AT.name], ["name", AT.name, AT.chorus2], ["bells", AT.bells, AT.dark], ["dark", AT.dark, AT.solo], ["pinks", AT.pinks, AT.out]];

const PINE = {x: 22, z: -26};

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[-6, 30, -28], [2, 24, -14]], aim: [[-25, 33, -56], [-25, 30, -56]], fov: 48},
  {from: AT.holly, eye: [[-3.0, 3.4, 12.0], [-5.8, 3.6, 10.0]], aim: [[-15.0, 2.8, 0.6], [-15.2, 3.0, 0.2]], aimTall: [[-16.5, 2.8, 3.4], [-17.0, 3.0, 3.6]], fov: 42, isAimSharp: true, focus: [-4.4, -6.2], focusTall: [-3.9, -5.5], much: 0.028},
  {from: AT.verse1, eye: [[5, 4.6, 24], [1, 4.0, 21]], aim: [[-1.6, 6.4, 0], [-0.8, 6.2, 0]], fov: 48, back: 0.98},
  {from: AT.sweep, eye: [[-12, 24, 4], [6, 30, -10]], aim: [[24, 2, -80], [70, 0, -130]], fov: 54},
  {from: AT.chorus1, near: [-0.26, -0.02], much: 0.020},
  {from: AT.cross, eye: [[0, 15, 40], [0, 21, 32]], aim: [[0, 17, -80], [0, 20, -90]], fov: 54},
  {from: AT.verse2, eye: [[-5, 4.6, 24], [-2, 4.0, 21]], aim: [[1.6, 6.4, 0], [0.8, 6.2, 0]], fov: 48, back: 0.98},
  {from: AT.pine, eye: [[8, 5.0, 4], [10, 7.0, -4]], aim: [[19, 9.5, -24], [20, 13, -26]], fov: 52},
  {from: AT.name, eye: [[-58, 44, 34], [-64, 60, 26]], aim: [[-63, -14, 1], [-64, -14, 0]], fov: 52, back: 1.72, backWide: 1.02},
  {from: AT.chorus2, near: [0.26, 0.02], much: 0.020},
  {from: AT.bells, eye: [[5.4, 6.0, -9.0], [7.6, 6.6, -12.4]], aim: [[10.6, 5.2, -22], [11.4, 5.8, -23]], fov: 42, isAimSharp: true, focus: [-3.0, -3.0], much: 0.028},
  {from: AT.dark, eye: [[0, 6.0, 26], [0, 7.0, 22]], aim: [[0, 14, -80], [0, 15, -80]], fov: 52},
  {from: AT.solo, to: AT.wheel, turn: [0.10, -0.42], far: [22, 18.5], high: [4.4, 6.0], fov: 52, back: 1.0},      // from farther round on his side he would be the nearer one at first
  {from: AT.wheel},
  {from: AT.last, eye: [[4.5, 3.6, 24], [-3.5, 4.6, 22]], aim: [[0, 6.0, 0], [0, 6.2, -2]], fov: 52, back: 1.02, backWide: 0.94},
  {from: AT.pinks, eye: [[5.0, 2.6, 13.0], [6.4, 2.8, 12.0]], aim: [[13.6, 1.5, 5.6], [14.0, 1.6, 5.0]], aimTall: [[14.8, 1.8, 7.6], [15.2, 2.0, 7.4]], fov: 40, isAimSharp: true, focus: [-6.2, -7.1], much: 0.026},
  {from: AT.out, to: AT.rise, eye: [[0.6, 4.2, 23], [0, 4.6, 24]], aim: [[0, 5.8, -4], [0, 6.2, -6]], fov: 52},
  {from: AT.rise, eye: [[0, 4.6, 24], [0, 34, 58]], aim: [[0, 6.2, -6], [0, 12, -60]], fov: 52},
];

export async function buildCloudlamps({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.10, glowRadius: 0.5, glowFrom: 0.92, tallWider: 1.45, contrast: 0.12, corner: 0.24, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "land" ? {} : await loadDances("cloudlamps", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 2});
  const motes = buildMotes(7000), plantLight = buildFlowerLight();
  motes.points.renderOrder = 7;

  // ---------- the rock, the two cliffs and their towers ----------
  const placeA = new THREE.Vector2(), placeB = new THREE.Vector2();
  const hers = [...buildCliff(air, false, placeA), ...buildGrass(air, false, placeA, 5)], his = [...buildCliff(air, true, placeB), ...buildGrass(air, true, placeB, 9)];
  const lampA = buildLighthouse(air, false, placeA), lampB = buildLighthouse(air, true, placeB), beams = buildBeams(air), ring = buildRing(air);

  // ---------- the plants ----------
  const standList = [];
  const addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < 1200 && list.length < most; number += 1) {
      const spot = findSpot(number * 7 + first);
      if (!spot) continue;
      const {x, z, y, ...more} = spot;
      if (LIVING_LIST.some((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) < 3.4) || standList.some((one) => Math.hypot(one.x - x, one.z - z) < room)) continue;
      list.push({x, y: y - 0.05, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
      standList.push({x, z});
    }

    return list;
  };
  // a place on the dry rim, at an angle; `wet` over zero is outside the water
  const onRim = (round, far) => { const x = Math.cos(round) * far, z = Math.sin(round) * far, wet = poolAt(x, z); return wet < 0.35 || far > ROCK + 0.2 ? null : {x, z, y: 0.24 + 0.05 * smooth(0.4, 1.4, wet)}; };
  const hollyList = addPatch(17, 1000, 0.95, (number) => { const at = onRim(mix(2.42, 3.32, hash(number)), mix(14.5, 17.1, hash(number + 1))); return at && {...at, size: 2.5 + 1.1 * hash(number + 2), turn: 6.28 * hash(number + 3), way: AT.holly - 9 + 9 * hash(number + 4)}; });
  const pinkList = addPatch(64, 3000, 0.80, (number) => { const side = hash(number + 8) < 0.62, at = onRim(side ? mix(0.05, 0.85, hash(number)) : mix(0.85, 6.2, hash(number)), mix(14.5, 17.1, hash(number + 1))); return at && {...at, size: 1.4 + 0.6 * hash(number + 2), turn: 6.28 * hash(number + 3), way: AT.last - 2 + 9 * hash(number + 4)}; });
  // his hill round the pine: bare grass would fill a third of that part
  const hillList = addPatch(150, 20000, 0.9, (number) => { const x = 2 + 34 * hash(number), z = -8 - 22 * hash(number + 1), y = cliffAt(-x, z); return y < 0.6 || Math.hypot(x - PINE.x, z - PINE.z) < 1.6 ? null : {x, z, y, size: 1.5 + 0.9 * hash(number + 2), turn: 6.28 * hash(number + 3), way: AT.pine - 8 + 11 * hash(number + 4)}; });
  const bellList = addPatch(26, 5000, 0.85, (number) => { const x = 5.5 + 10.5 * hash(number), z = -18.5 - 9.0 * hash(number + 1), y = cliffAt(-x, z); return y < 0.6 || Math.hypot(x - PINE.x, z - PINE.z) < 3 ? null : {x, z, y, size: 5.2 + 2.0 * hash(number + 2), turn: 1.2 * (hash(number + 3) - 0.5) + 0.4, way: AT.bells - 12 + 11 * hash(number + 4)}; });
  const plantList = [["holly", hollyList], ["pink", pinkList], ["pink", hillList, true], ["foxglove", bellList, true]].map(([kind, list, isOnHisCliff = false]) => ({kind, isOnHisCliff, ...buildFlowers(air, kind, list, plantLight), pitchList: list.map(({seed}) => seed)}));
  const pine = buildPine(air, plantLight, {...PINE, y: cliffAt(-PINE.x, PINE.z) - 0.2, high: 17});
  scene.add(buildSky(air), ...buildRock(air), ...hers, ...his, ...lampA.meshList, ...lampB.meshList, ...beams.meshList, ...ring.meshList, ...plantList.flatMap(({meshList}) => meshList), ...pine.meshList, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 12.6, tall: TALL, isGroundOpen: true, ringColours: [[0.62, 0.46, 0.26], [0.26, 0.36, 0.52]], seamColour: [1.0, 0.80, 0.50], sparkColour: [1.0, 0.78, 0.42], rim: 0.5, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: () => 0.3}));

  const bed = buildFlowerBed(scene, await loadBed("cloudlamps", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 20, livingList: LIVING_LIST}), {time: air.time, mirror: 0.35, living});

  // The light on the dancers and on the living plants: the gold lamp from the left, the silver one from the right, and the sky from above
  function findLights(beat) {
    const {skyLow, skyTop, sunColour, powerA, powerB, glow, bridge} = air, up = glow.value * 0.4 + bridge.value * 0.3;
    const one = (ink, power) => ["r", "g", "b"].map((part, place) => 0.20 + skyLow.value[part] * 0.42 + sunColour.value[part] * 0.20 + ink[place] * (power.value * (0.30 + beat * 0.08) + up * 0.4));
    return {left: one([1.0, 0.66, 0.30], powerA), right: one([0.60, 0.80, 1.0], powerB), top: ["r", "g", "b"].map((part) => 0.18 + skyTop.value[part] * 0.5)};
  }
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back - 0.10 : 1);
    if (shot.from === AT.wheel) {
      // the ring winds round both, then the eye rises until the clouds are one flower
      const up = smooth(0.26, 0.74, share), way = -0.42 + share * 0.9, far = mix(19, 6, up) * (isTall ? 1.1 : 1), high = mix(6.0, isTall ? 150 : 132, up);
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(5.8, 0, up), 0), fov: 52};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 6.0, 0), fov: shot.fov};
    }
    const aimList = isTall && shot.aimTall ? shot.aimTall : shot.aim, aim = V(...aimList[0]).lerp(V(...aimList[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  // ---------- the light of the hour and the two lamps ----------
  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color(), toSun = V();
  const setAim = (aim, lamp, turn) => { const x = -lamp.x, z = -lamp.z, far = Math.hypot(x, z), c = Math.cos(turn), s = Math.sin(turn); aim.set((x * c - z * s) / far, (x * s + z * c) / far); };
  function setAir(t) {
    const [one, two, share] = moodAt(t), set = SET_LIST[Math.max(0, SET_LIST.findLastIndex(([from]) => t >= from))][1];
    placeA.set(...SETS[set].a);
    placeB.set(...SETS[set].b);
    air.time.value = t;
    air.beat.value = beatAt(t);
    for (const name of ["skyTop", "skyLow", "cloudLit", "cloudDark", "sunColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    for (const name of ["stars", "murk"]) air[name].value = mix(one[name], two[name], share);
    air.sunWay.value.set(...one.way).lerp(toSun.set(...two.way), share).normalize();

    // each lamp goes half round in eight slow beats, so one of its two beams passes the rock every eight beats; his turns the other way round
    air.lampA.value.copy(lampA.lampOf());
    air.lampB.value.copy(lampB.lampOf());
    const turn = Math.PI * countAt(t) / 8;
    setAim(air.aimA.value, air.lampA.value, turn);
    setAim(air.aimB.value, air.lampB.value, -turn);
    const day = 1 - 0.75 * smooth(AT.pinks - 2, AT.pinks + 3, t), dark = smooth(AT.dark - 0.1, AT.dark + 0.7, t);
    air.powerA.value = smooth(1.0, 3.2, t) * (1 - dark * (1 - smooth(AT.solo - 1.6, AT.solo + 0.4, t))) * day;
    air.powerB.value = (t < AT.cross ? 0.55 * smooth(AT.sweep + 3, AT.sweep + 6, t) : 1) * (1 - dark * (1 - smooth(AT.answer - 0.1, AT.answer + 0.5, t))) * day;

    // the clouds: they shine from inside, rise as a bridge, carry the name, and lie as one flower
    air.glow.value = 0.55 * smooth(AT.solo - 1, AT.solo + 3, t) * (1 - smooth(AT.last + 2, AT.pinks, t));
    air.bridge.value = smooth(AT.answer + 1.2, AT.solo + 1.0, t) * (1 - smooth(AT.wheel + 2, AT.wheel + 5, t)) + smooth(AT.last - 0.1, AT.last, t) * (1 - smooth(AT.pinks - 3, AT.pinks, t));
    air.named.value = t >= AT.name && t < AT.chorus2 ? smooth(AT.name + 0.2, AT.name + 1.8, t) : 0;
    air.bloomed.value = t < AT.last ? smooth(AT.wheel + 3.0, AT.wheel + 6.0, t) : 0;
    ring.set({risen: 1.1 * smooth(AT.wheel - 3.5, AT.wheel + 1.5, t) * (1 - smooth(AT.wheel + 4.0, AT.wheel + 6.0, t)), turn: t * 0.45, y: 4.2, wide: 9.4});

    const isHis = set === "his";
    plantLight.bloom.value = t;
    plantList.forEach(({kind, isOnHisCliff, meshList, setLevels, pitchList}) => { const isSeen = isOnHisCliff ? isHis : kind === "holly" ? !isHis : t > AT.last - 3; for (const mesh of meshList) mesh.visible = isSeen; if (isSeen) setLevels(pitchList.map((pitch) => song.bandAt(t, pitch))); });
    for (const mesh of pine.meshList) mesh.visible = isHis;
    pine.setLevels(pine.spotList.map(({seed}) => song.bandAt(t, seed)));
    const paneList = Array.from({length: 64}, (_, number) => clamp(song.bandAt(t, number / 63) * 1.1));
    lampA.setLevels(paneList.map((level) => level * air.powerA.value));
    lampB.setLevels(paneList.map((level) => level * air.powerB.value));
  }

  // Fine drops of cloud hang in the air, and one sees them where a beam goes by
  function drawAirLights(t) {
    const night = air.stars.value;
    for (let number = 0; number < 260; number += 1) {
      const y = 0.6 + ((hash(number + 642) * 13 + t * (0.08 + 0.16 * hash(number + 643))) % 13), x = ((hash(number + 640) * 50 + Math.sin(t * 0.4 + number) * 1.2 + t * 0.55) % 50) - 25, z = (hash(number + 641) - 0.55) * 44, seen = (0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7)) * smooth(0.6, 2.0, y) * smooth(13.6, 11, y), left = smooth(8, -8, x);
      motes.add(x, y, z, 0.03 + 0.05 * hash(number + 644) ** 3, mix(0.62, 1.0, left), mix(0.82, 0.74, left), mix(1.0, 0.42, left), (0.12 + 0.50 * night) * seen);
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "lamp", films: covers, isDancing: false};
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    dreamStage.answerWater(t, {strength: drawn ? (drawn[0] === "dark" ? 0.4 : 0) : 0.7});
    if (drawn) facts.view = drawn[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    if (!(t > AT.wheel + 2 && t < AT.last)) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat
    const GOLD = [1.0, 0.74, 0.34], SILVER = [0.66, 0.86, 1.0], dance = (number, move, seconds, more = {}, strength = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(number, {move, scene: seconds, ...more}, t), t, {strength, colour: number === HIM ? SILVER : GOLD});
    // both stand side by side, she on the side of the gold lamp; `apart` is half the way between them
    let places;
    const both = (theirs, seconds, apart, more = {}, strength = 0.8) => { const aside = apart * (isTall ? 0.80 : 1); places = [{x: aside, z: -BEFORE}, {x: -aside, z: BEFORE}]; dreamStage.answerWater(t, {strength: t >= AT.wheel + 3 && t < AT.last ? 0.2 : 0.7, places}); dance(HIM, `${theirs}Him`, seconds, {x: aside, z: -BEFORE, isTurned: true, ...more}, strength); dance(HER, `${theirs}Her`, seconds, {x: -aside, z: BEFORE, ...more}, strength); };
    // the seconds are those in which the dance plays once. A dance that is longer than its scene goes on till the picture changes
    if (t < AT.sweep) { facts.view = "her"; dance(HER, "lampHer", [AT.verse1, AT.sweep], {whole: smooth(AT.verse1 - 0.1, AT.verse1 + 1.4, t)}); }
    else if (t < AT.cross) { facts.view = "herNear"; dance(HER, "nearHer", [AT.chorus1, AT.cross], {}, 0.4); }
    else if (t < AT.pine) { facts.view = "him"; dance(HIM, "lampHim", [AT.verse2, AT.pine], {whole: smooth(AT.verse2 - 0.1, AT.verse2 + 1.2, t)}); }
    else if (t < AT.bells) { facts.view = "himNear"; dance(HIM, "nearHim", [AT.chorus2, AT.bells], {}, 0.4); }
    else if (t < AT.wheel) {
      facts.view = "solo";
      both("solo", [AT.solo, AT.wheel], 3.0, {whole: smooth(AT.solo - 0.1, AT.solo + 1.0, t)}, 1.0);
    } else if (t < AT.last) { facts.view = "wheel"; both("wheel", [AT.wheel, AT.wheel + 4], 2.6, {mirror: mix(0.8, 0.2, smooth(3, 6, t - AT.wheel)), whole: 1 - smooth(AT.wheel + 2.2, AT.wheel + 3.7, t)}, 0.5); }      // gone before the camera looks down too steeply: they would look pressed flat
    else if (t < AT.pinks) { facts.view = "last"; both("last", [AT.last, AT.pinks], 2.7); }
    else { facts.view = "out"; both("out", [AT.out, AT.end - 1.5], 2.6, {whole: 1 - smooth(AT.end - 5.4, AT.end - 2.4, t)}, 0.4); }
    if (t < AT.wheel + 3.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.30 + 0.20 * beatAt(t), dancers: places});
  }

  // The picture comes out of the dark before the first lamp and goes over into the light of the morning's haze
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {much: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(0.010, 0.014, 0.030, much); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    const {eye, aim, fov, shot = {}, soft = 0} = t < AT.out ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    beams.set(eye);
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.much.value = Math.max(1 - smooth(0, 1.8, t), smooth(AT.end - 2.6, AT.end - 0.1, t));
    veil.visible = veil.material.uniforms.much.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall, aim));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
