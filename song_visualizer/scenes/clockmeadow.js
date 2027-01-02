// Grass in the Clocks: a clock tower has lain down in a meadow, and grass, flowers and an apple tree take its wheels apart until time grows instead of ticking. She dances on the glass
// of its great dial, on which the rain stands. The pendulum stops, a shoot holds two wheels, dandelions fill the dials, and at the end their seeds fly as minutes.
import * as THREE from "three";
import {DIAL, buildAir, buildSky} from "../kit/clockmeadow-air.js";
import {HAND_DICT} from "../kit/clockmeadow-hands.js";
import {buildDial, buildGrass, buildMeadow, buildTower, meadowAt} from "../kit/clockmeadow-land.js";
import {buildFlowers, buildVine} from "../kit/clockmeadow-plants.js";
import {SCENE_DICT} from "../kit/clockmeadow-scenes.js";
import {buildApple} from "../kit/clockmeadow-tree.js";
import {buildFallenDial, buildPendulum, buildSeeds, buildStandingHand, buildWheel} from "../kit/clockmeadow-wheels.js";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY_WITH_WALL, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {BED_DICT} from "../kit/clockmeadow-bed.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

// The song's own turns, from the moments its lines are sung. A slow beat is 0.72 seconds
const AT = {works: 11.0, verse1: 24.2, shoot: 34.8, chorus1: 46.7, dials: 58.9, verse2: 70.5, bee: 76.5, name: 87.3, chorus2: 93.0, climb: 104.8, breath: 111.5, tree: 114.8, solo: 124.0, above: 137.0, last: 147.0, seeds: 158.0, dusk: 167.0, rise: 174.0, end: 179.9};

const MOODS = {
  wine: {skyTop: 0x3a3a94, skyLow: 0xec909c, cloudColour: 0xffc4c4, mistColour: 0xcc88a4, sunColour: 0xffa070, way: [0.62, 0.26, -0.74], stars: 0.1, clouds: 0.38, murk: 0.0024},
  clear: {skyTop: 0x2236a0, skyLow: 0x9cb4f4, cloudColour: 0xe4d4ff, mistColour: 0x98aae0, sunColour: 0xffe0a8, way: [0.40, 0.55, -0.73], stars: 0.15, clouds: 0.34, murk: 0.0022},
  brass: {skyTop: 0x3c60b4, skyLow: 0xf8b888, cloudColour: 0xffd8b8, mistColour: 0xe8b09c, sunColour: 0xffac64, way: [-0.55, 0.30, -0.78], stars: 0, clouds: 0.38, murk: 0.0026},
  noon: {skyTop: 0x2f78b8, skyLow: 0xb4dcdc, cloudColour: 0xffffff, mistColour: 0xc2dccc, sunColour: 0xf0dfae, way: [0.35, 0.62, -0.7], stars: 0, clouds: 0.35, murk: 0.0024},
  honey: {skyTop: 0x4c86b4, skyLow: 0xf6d298, cloudColour: 0xfff0d2, mistColour: 0xf0d09a, sunColour: 0xffc070, way: [0.60, 0.32, -0.73], stars: 0, clouds: 0.36, murk: 0.0022},
  breath: {skyTop: 0x2c4862, skyLow: 0x92907c, cloudColour: 0x9a9888, mistColour: 0x8a8874, sunColour: 0x6c5838, way: [0.60, 0.26, -0.75], stars: 0, clouds: 0.75, murk: 0.0040},
  dusk: {skyTop: 0x16244c, skyLow: 0x7a7098, cloudColour: 0x8a7a9c, mistColour: 0x5a5a80, sunColour: 0x5a4658, way: [0.70, 0.08, -0.72], stars: 0.9, clouds: 0.20, murk: 0.0030},
};
const MOOD_LIST = [[0, "brass"], [AT.shoot - 0.1, "brass"], [AT.shoot, "noon"], [AT.verse2 - 3, "noon"], [AT.verse2, "honey"], [AT.name - 2, "honey"], [AT.chorus2, "wine"], [AT.breath - 0.4, "wine"], [AT.breath + 0.8, "breath"], [AT.tree - 0.2, "breath"], [AT.tree + 3, "clear"], [AT.above - 1, "clear"], [AT.above + 3, "noon"], [AT.last - 0.1, "noon"], [AT.last, "honey"], [AT.seeds, "honey"], [AT.dusk + 1.5, "dusk"], [200, "dusk"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once, forwards, in its scene
const MOVE_DICT = {
  dial: {clip: "eva-dial", from: 0.1, to: 4.9},
  near: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY_WITH_WALL},
  turn: {clip: "eva-turn", from: 0.1, to: 4.9},
  look: {clip: "eva-look", from: 0.1, to: 4.9, ...NEAR_BODY_WITH_WALL},
  solo: {clip: "eva-solo", from: 0.1, to: 8.2},
  last: {clip: "eva-last", from: 0.1, to: 4.9},
  tick: {clip: "eva-tick", from: 0.1, to: 4.9},
  dusk: {clip: "eva-dusk", from: 0.1, to: 4.9},
  above: {clip: "eva-above", from: 0.1, to: 4.9},
};

// The bed of flowers in which she dances: from when to when it stands
const BED_TIMES = [[AT.verse1 - 4, AT.shoot + 1], [AT.chorus1 - 5, AT.dials + 1], [AT.verse2 - 5, AT.bee + 1], [AT.chorus2 - 5, AT.climb + 1], [AT.solo - 3, AT.above + 1], [AT.last - 5, AT.seeds + 1], [AT.dusk - 4, 999]];

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[7.6, AT.works, "h3-pendulum", {part: [0.02, 0.72], heart: 0.655, colour: [0.62, 0.40, 0.42], light: [1.0, 0.76, 0.60], much: 0.45, spared: 0.8}], [21.0, AT.verse1, "h3-rain"], [35.2, 38.8, "h3-seedeye"], [43.6, AT.chorus1, "h3-face"], [61.6, 65.0, "h3-shoots"], [67.2, AT.verse2, "h3-clock"], [83.8, AT.name, "h3-bee"], [95.0, 98.2, "h3-hand"], [100.8, 104.4, "h3-pillow"], [121.0, AT.solo, "h3-blossom"], [164.0, AT.dusk, "h3-seeds"]];

// The plants that are alive stand in the meadow behind the dial. `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-spring", aside: [-11.8, -6.8], z: -14.0, high: 15, long: 8, phase: 0.2, comes: 26.0, moved: [{from: AT.last, to: AT.seeds, aside: [-11.8, -10.0]}]},
  {clip: "h3-alone-tuft", aside: [10.8, 6.8], z: -14.2, high: 14, long: 9, phase: 0.7, comes: 47.6,
    moved: [{from: AT.solo, to: AT.above + 1.5, aside: [10.8, 10.2]}, {from: AT.last, to: AT.seeds, aside: [13.0, 10.0]}]},
];

const DANCERS = 3, TALL = 7.5;

// The parts that belong to the clock and the plants: nobody dances in them
const DRAWN_LIST = [["pendulum", 0, AT.works], ["works", AT.works, AT.verse1], ["shoot", AT.shoot, AT.chorus1], ["dials", AT.dials, AT.verse2], ["bee", AT.bee, AT.name], ["name", AT.name, AT.chorus2], ["climb", AT.climb, AT.breath], ["breath", AT.breath, AT.tree], ["tree", AT.tree, AT.solo], ["seeds", AT.seeds, AT.dusk]];

// Where the parts of the clock lie
const PENDULUM = {x: -23, z: -15, yaw: 0.42}, GREAT = {x: 18, y: 8.2, z: -26, yaw: -0.30, half: 11, teeth: 64}, PAIR = [{x: 20.6, y: 3.3, z: -5.6, yaw: -0.75, half: 4.4, teeth: 28}, {x: 15.62, y: 2.35, z: -10.24, yaw: -0.75, half: 2.9, teeth: 18}];
const LOOSE_LIST = [{x: -13.5, y: 1.3, z: -19.5, yaw: 0.3, lean: -1.05, half: 4.0, teeth: 26, spokes: 6}, {x: 2.5, y: 2.6, z: -27, yaw: 0.25, lean: -0.12, half: 5.2, teeth: 34, spokes: 4}, {x: -32, y: 3.0, z: -4, yaw: 0.9, lean: -0.2, half: 5.0, teeth: 32, spokes: 6}, {x: 9.8, y: 0.9, z: -18.8, yaw: -0.4, lean: -1.15, half: 2.6, teeth: 18, spokes: 5}, {x: 30, y: 2.0, z: -1, yaw: -1.1, lean: -0.1, half: 3.6, teeth: 24, spokes: 5}];
const HAND_LIST = [{x: -18.9, z: -3.6, yaw: 0.5, roll: 0.16, lean: 0.05, high: 11, wide: 0.42}, {x: -21.4, z: -0.4, yaw: 0.7, roll: -0.24, high: 7.6, wide: 0.52}];
const FALLEN_LIST = [{x: -20.8, z: 7.4, yaw: 0.72, half: 3.8}, {x: 22.4, z: 3.8, yaw: -0.85, half: 3.6}];

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[-12.0, 3.4, -5.4], [-9.0, 4.8, -3.6]], aim: [[-22.6, 5.4, -15], [-21.6, 7.2, -15]], fov: 50, back: 1.15},
  {from: AT.works, eye: [[13, 3.4, 9], [2, 6.5, 7]], aim: [[20, 4.0, -9], [15, 7.6, -26]], fov: 52},
  {from: AT.verse1, eye: [[5, 4.6, 24], [1, 4.0, 21]], aim: [[-1.6, 6.4, 0], [-0.8, 6.2, 0]], fov: 48, back: 0.84, backWide: 0.90},
  {from: AT.shoot, eye: [[12.0, 3.4, 2.0], [13.2, 3.0, -1.0]], aim: [[17.6, 2.8, -8.0], [17.4, 3.4, -8.4]], fov: 44, back: 1.15, isAimSharp: true, much: 0.026},
  {from: AT.chorus1, near: [-0.26, -0.02], much: 0.020},
  {from: AT.dials, eye: [[-11, 6.4, 17.5], [-14.0, 4.6, 14.6]], aim: [[-20.4, 1.4, 7.6], [-20.6, 2.0, 7.2]], fov: 42, back: 1.1, isAimSharp: true, focus: [-2.0, -2.0], much: 0.026},
  {from: AT.verse2, eye: [[-5, 4.6, 24], [-2, 4.0, 21]], aim: [[1.6, 6.4, 0], [0.8, 6.2, 0]], fov: 48, back: 0.84, backWide: 0.90},
  {from: AT.bee, eye: [[10.5, 3.6, 18.6], [12.4, 3.3, 16.6]], aim: [[17.0, 2.5, 9.6], [17.4, 2.7, 9.4]], fov: 40, isAimSharp: true, focus: [-3.8, -4.2], much: 0.026},
  {from: AT.name, eye: [[9.5, 6.6, -1.5], [12.0, 7.6, -5.5]], aim: [[17.6, 8.2, -26], [18, 8.2, -26]], fov: 50, back: 1.25},
  {from: AT.chorus2, near: [0.26, 0.02], much: 0.020},
  {from: AT.climb, eye: [[-11.5, 3.2, 7.5], [-12.5, 7.4, 5.0]], aim: [[-19.2, 3.4, -3.0], [-19.8, 7.8, -3.4]], fov: 46, back: 1.05, isAimSharp: true, much: 0.026},
  {from: AT.breath, eye: [[0, 5.8, 21], [0, 6.2, 17]], aim: [[0, 6.6, 0], [0, 6.8, 0]], fov: 48},
  {from: AT.tree, eye: [[3.0, 4.6, 3.0], [-1.0, 7.0, 5.0]], aim: [[13, 7.6, -25], [11, 10.6, -24]], fov: 54},
  {from: AT.solo, to: AT.above, turn: [0.42, -0.42], far: [22, 18.5], high: [4.6, 9.0], fov: 52, back: 1.0},
  {from: AT.above},
  {from: AT.last, eye: [[4.5, 3.8, 25], [-3.5, 4.8, 23]], aim: [[0, 6.0, 0], [0, 6.2, -2]], fov: 52, back: 1.02, backWide: 0.94},
  {from: AT.seeds, eye: [[-2, 4.4, 22], [2, 8.0, 27]], aim: [[0, 6.0, -8], [0, 14.0, -16]], fov: 54},
  {from: AT.dusk, to: AT.rise, eye: [[0.6, 4.2, 23], [0, 4.6, 24]], aim: [[0, 5.8, -4], [0, 6.2, -6]], fov: 52},
  {from: AT.rise, eye: [[0, 4.6, 24], [0, 26, 48]], aim: [[0, 6.2, -6], [0, 6, -26]], fov: 52},
];

export async function buildClockmeadow({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.08, glowRadius: 0.5, glowFrom: 0.94, tallWider: 1.45, contrast: 0.17, corner: 0.20, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "land" ? {} : await loadDances("clockmeadow", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 2});
  const motes = buildMotes(7000), plantLight = buildFlowerLight();
  motes.points.renderOrder = 7;

  // ---------- the clock ----------
  const onGround = ({x, z, ...more}, up = 0) => ({x, z, y: meadowAt(x, z) + up, ...more});
  const dial = buildDial(air), pendulum = buildPendulum(air, onGround(PENDULUM)), great = buildWheel(air, {...GREAT, spokes: 5, hub: 0.46, thick: 1.0, isGreat: true}), pair = PAIR.map((one, number) => buildWheel(air, {...one, spokes: number ? 4 : 6})), loose = LOOSE_LIST.map((one) => buildWheel(air, one));
  const hands = HAND_LIST.map((one) => buildStandingHand(air, onGround(one))), fallen = FALLEN_LIST.map((one) => buildFallenDial(air, onGround({lean: 0.30, ...one}, 0.95)));
  const keepList = [...FALLEN_LIST.map(({x, z, half}) => ({x, z, r: half * 0.95})), {x: PENDULUM.x, z: PENDULUM.z, r: 1.2}];

  // ---------- the plants ----------
  const standList = [];
  const addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < most * 40 && list.length < most; number += 1) {
      const spot = findSpot(number * 7 + first);
      if (!spot) continue;
      const {x, z, y = meadowAt(x, z), ...more} = spot;
      if (LIVING_LIST.some((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) < 3.0) || standList.some((one) => Math.hypot(one.x - x, one.z - z) < room)) continue;
      list.push({x, y: y - 0.05, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
      standList.push({x, z});
    }

    return list;
  };
  const isFree = (x, z) => Math.hypot(x, z) > DIAL + 1.3 && keepList.every((one) => Math.hypot(one.x - x, one.z - z) > one.r + 0.6);
  const yellowList = [...FALLEN_LIST.flatMap(({half}, number) => addPatch(17, 1000 + number * 300, 0.62, (one) => { const r = half * 0.55 * Math.sqrt(hash(one)), way = TAU * hash(one + 1), at = fallen[number].pointAt(Math.cos(way) * r, Math.sin(way) * r); return {x: at.x, z: at.z, y: at.y, size: 2.0 + 0.8 * hash(one + 2), turn: TAU * hash(one + 3), way: AT.dials - 9 + 7 * hash(one + 4)}; })),
    ...addPatch(70, 2000, 1.2, (one) => { const way = TAU * hash(one), far = DIAL + 1.5 + 12 * hash(one + 1) ** 1.6, x = Math.sin(way) * far, z = Math.cos(way) * far; return !isFree(x, z) || (Math.abs(x) < 6 && z > 0) || (x > 10 && z > 5) ? null : {x, z, size: 1.4 + 0.8 * hash(one + 2), turn: TAU * hash(one + 3), way: AT.shoot - 6 + 26 * hash(one + 4)}; }),
    // the first ones open between the wheels while nothing else grows yet
    ...addPatch(46, 2600, 1.0, (one) => { const x = 6 + 20 * hash(one), z = 1 - 21 * hash(one + 1); return !isFree(x, z) ? null : {x, z, size: 1.5 + 0.9 * hash(one + 2), turn: TAU * hash(one + 3), way: AT.works - 7 + 12 * hash(one + 4)}; })];
  const passionList = addPatch(9, 5000, 1.55, (one) => { const way = mix(0.86, 1.28, hash(one)), far = mix(17.6, 21.5, hash(one + 1)); return {x: Math.sin(way) * far, z: Math.cos(way) * far, size: 3.3 + 0.8 * hash(one + 2), turn: 0.62 + 0.4 * (hash(one + 3) - 0.5), way: AT.bee - 13 + 6 * hash(one + 4)}; });
  // twelve gardens, one behind each hour, each in a colour of its own
  const GARDENS = [[0xf6f2ea, 0xf4c21c], [0xf0688c, 0x4c78e0], [0xf28a3c, 0x8a5ad8], [0xd8344c, 0x6cb8f0]], gardenList = [[], [], [], []];
  for (let hour = 0; hour < 12; hour += 1) gardenList[hour % 4].push(...addPatch(52, 8000 + hour * 400, 0.36, (one) => { const way = Math.PI - hour / 12 * TAU + (hash(one) - 0.5) * 0.40, far = mix(16.7, 20.8, hash(one + 1)), x = Math.sin(way) * far, z = Math.cos(way) * far; return !isFree(x, z) ? null : {x, z, size: 1.05 + 0.45 * hash(one + 2), turn: TAU * hash(one + 3), way: AT.tree - 2 + 12 * hash(one + 4), tone: hour < 4 ? 0 : hour < 8 ? 1 : 0.5}; }));

  // vines: one through the two wheels, one up each of the standing hands
  const shootLine = [[17.2, -0.2, -6.0], [17.3, 1.0, -6.9], [17.9, 2.2, -7.9], [17.6, 3.1, -8.5], [16.6, 3.6, -8.7], [15.7, 4.4, -9.2], [15.2, 5.4, -9.6]].map((at) => V(...at)), windRound = (hand, turns, top) => Array.from({length: 40}, (_, step) => { const share = step / 39, way = share * turns * TAU, tall = 0.2 + share * top, wide = hand.wide * 1.15 + 0.16; return hand.pointAt(Math.cos(way) * wide, tall, 0.08 + Math.sin(way) * 0.34); });
  const vineList = [{vine: buildVine(air, shootLine, {thick: 0.13}), from: AT.shoot - 0.5, long: 7, flowers: 5, size: 0.50}, {vine: buildVine(air, windRound(hands[0], 5.2, 10.2), {thick: 0.085}), from: AT.climb - 4.5, long: 9, flowers: 21, size: 0.98}, {vine: buildVine(air, windRound(hands[1], 3.6, 6.8), {thick: 0.080}), from: AT.climb - 3, long: 8, flowers: 12, size: 0.92}];
  const windList = vineList.flatMap(({vine, from, long, flowers, size: big}, number) => Array.from({length: flowers}, (_, one) => { const share = (one + 0.8) / (flowers + 0.4), at = vine.lineAt(share), seed = hash(one * 13 + number * 77); return {x: at.x, y: at.y, z: at.z, size: big * (0.85 + 0.35 * seed), turn: -0.65 + (number ? 1.25 : 0.9) + (seed - 0.5) * 1.5, way: from + long * share, seed, tone: number ? hash(one + 40) : 0.15}; }));
  const plantList = [["dandelion", yellowList, {opening: [3, 17]}], ["passion", passionList, {growing: 6, opening: [4, 12]}], ["bindweed", windList, {growing: 1.6, opening: [1.0, 3.6]}], ...gardenList.map((list, number) => ["garden", list, {isFine: false, growing: 4, opening: [2, 6], tones: GARDENS[number]}])].map(([kind, list, more]) => ({kind, ...buildFlowers(air, kind, list, plantLight, more), pitchList: list.map(({seed}) => seed)}));
  const apple = buildApple(air, plantLight, {wayList: [V(15.6, -0.6, -33), V(14.4, 2.2, -31), V(12.2, 5.1, -27.8), V(10.8, 7.6, -25.0), V(9.8, 10.4, -23.2), V(10.4, 13.6, -22.4)], reach: 9.6, grow: [AT.tree - 1.5, 7.5]});
  const seeds = buildSeeds(air, Array.from({length: 1000}, (_, number) => { const way = TAU * hash(number + 100), far = 7 + 21 * hash(number + 1100); return {x: Math.sin(way) * far - 5, y: 0.8 + 1.8 * hash(number + 2100), z: Math.cos(way) * far, size: 0.34 + 0.28 * hash(number + 3100) ** 2, wait: 5.0 * hash(number + 4100) ** 1.5, speed: 0.7 + 0.7 * hash(number + 5100)}; })), lone = buildSeeds(air, [{x: 0, y: 6.6, z: 5, size: 2.6, speed: 0}]);
  const wheelList = [great, ...pair, ...loose];
  scene.add(buildSky(air), ...dial.meshList, buildMeadow(air), ...buildGrass(air, keepList), ...buildTower(air), ...pendulum.meshList, ...wheelList.flatMap(({meshList}) => meshList), ...hands.flatMap(({meshList}) => meshList), ...fallen.flatMap(({meshList}) => meshList), ...vineList.flatMap(({vine}) => vine.meshList), ...plantList.flatMap(({meshList}) => meshList), ...apple.meshList, ...seeds.meshList, ...lone.meshList, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 13.4, tall: TALL, isGroundOpen: true, ringColours: [[0.50, 0.38, 0.18], [0.24, 0.36, 0.20]], seamColour: [1.0, 0.86, 0.55], sparkColour: [1.0, 0.84, 0.46], rim: 0.45, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: meadowAt}));

  const bed = buildFlowerBed(scene, await loadBed("clockmeadow", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 23, livingList: LIVING_LIST}), {time: air.time, mirror: 0.3, living});

  // The light on her and on the living plants: the low sun behind them lights one edge, the meadow the other, and the sky lights from above
  function findLights(beat) {
    const {skyLow, skyTop, sunColour, sunWay} = air, part = ["r", "g", "b"], sunOn = (side) => 0.35 + 0.55 * clamp(side * sunWay.value.x * 1.4 + 0.4), one = (side) => part.map((name) => 0.16 + skyLow.value[name] * 0.38 + sunColour.value[name] * sunOn(side) * (0.8 + beat * 0.08));
    return {left: one(-1), right: one(1), top: part.map((name) => 0.18 + skyTop.value[name] * 0.45 + sunColour.value[name] * 0.12)};
  }
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back - 0.10 : 1);
    if (shot.from === AT.above) {
      // the eye rises until the dial lies below it with its twelve gardens
      const up = smooth(0.04, 0.62, share), way = -0.42 + share * 0.8, far = mix(18.5, 2.5, up) * (isTall ? 1.1 : 1), high = mix(9.0, isTall ? 54 : 47, up);
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(6.0, 0, up), 0), fov: 52};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 6.0, 0), fov: shot.fov};
    }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  // ---------- the light of the hour and the works ----------
  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color(), toSun = V();
  // the clock counts slow beats: a wheel stands, then goes on by one tooth in a sixth of the beat
  const tickAt = (t) => { const count = countAt(t); return Math.floor(count) + smooth(0, 0.17, count % 1); }, lastTick = tickAt(AT.breath), heldTick = tickAt(AT.shoot + 2.6);
  function setAir(t) {
    const [one, two, share] = moodAt(t);
    air.time.value = t;
    air.beat.value = beatAt(t);
    for (const name of ["skyTop", "skyLow", "cloudColour", "mistColour", "sunColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    for (const name of ["stars", "clouds", "murk"]) air[name].value = mix(one[name], two[name], share);
    air.sunWay.value.set(...one.way).lerp(toSun.set(...two.way), share).normalize();
    air.wild.value = 0.12 + 0.38 * smooth(AT.shoot, AT.dials, t) + 0.25 * smooth(AT.verse2, AT.climb, t) + 0.25 * smooth(AT.tree, AT.last, t);
    air.wind.value = 0.55 + 0.35 * smooth(AT.seeds - 2, AT.seeds + 2, t) - 0.45 * smooth(AT.breath - 0.2, AT.breath + 0.6, t) * (1 - smooth(AT.tree, AT.tree + 2, t));
    air.wet.value = 0.55 * (1 - smooth(AT.verse1 + 6, AT.shoot, t)) + 0.35 * smooth(AT.verse2 - 1, AT.verse2 + 1, t) * (1 - smooth(AT.climb, AT.breath, t));
    air.named.value = smooth(AT.name + 0.2, AT.name + 1.8, t) * (1 - 0.6 * smooth(AT.chorus2, AT.chorus2 + 2, t));

    // the works tick until the last tick; the two wheels with the shoot between them stand earlier
    const tick = Math.min(tickAt(t), lastTick), held = Math.min(tickAt(t), heldTick);
    great.spin.value = 0.38 + (tick - lastTick) * TAU / GREAT.teeth;
    pair[0].spin.value = held * TAU / PAIR[0].teeth;
    pair[1].spin.value = -held * TAU / PAIR[1].teeth + 0.12;
    loose.forEach(({spin, teeth}, number) => { spin.value = (number % 2 ? -1 : 1) * tick * TAU / teeth * (number === 1 || number === 2 ? 1 : 0); });
    pendulum.set(t < AT.works ? 0.30 * (1 - smooth(4.5, 10.4, t)) * Math.sin(TAU * (t * 0.72 - 0.030 * t * t)) : 0);
    // from the solo on the hands grow round as stems, and time goes on without a tick
    const bend = smooth(AT.solo, AT.above - 2, t) - 0.35 * smooth(AT.last - 1, AT.last + 4, t);
    dial.set({minute: 0.35 + tick * TAU / 60 + 0.05 * Math.max(0, t - AT.solo), hour: -1.1 + tick * TAU / 720 + 0.03 * Math.max(0, t - AT.solo), bend, below: 1});
    vineList.forEach(({vine, from, long}) => vine.set(clamp((t - from) / long)));
    seeds.set(t - AT.seeds + 0.4);
    lone.set(t >= AT.breath - 0.05 && t < AT.tree ? t - AT.breath + 1 : -1);

    plantLight.bloom.value = t;
    plantList.forEach(({setLevels, pitchList}) => setLevels(pitchList.map((pitch) => song.bandAt(t, pitch))));
    apple.setLevels(apple.spotList.map(({seed}) => song.bandAt(t, seed)));
    for (const mesh of apple.meshList) mesh.visible = t > AT.tree - 2;
    great.setLevels(Array.from({length: 64}, (_, number) => clamp(song.bandAt(t, number / 63) * 1.1)));
    // the shadows of the tower, the great wheel, the two wheels and, once it stands, the tree
    [[-47.6, -32, 12, 8], [-23.5, -38.8, 12, 8], [-2.4, -44.7, 10, 7], [18, -26, 14, 6], [20.6, -5.6, 6, 3], [10, -23, 15, 6.5 * smooth(AT.tree + 1, AT.tree + 6, t)]].forEach((one_, number) => air.heavy.value[number].set(...one_));
  }

  // Dust and small flies hang in the sun; in the blue hour they are fireflies
  function drawAirLights(t) {
    const night = air.stars.value;
    for (let number = 0; number < 260; number += 1) {
      const y = 0.6 + ((hash(number + 642) * 11 + t * (0.06 + 0.12 * hash(number + 643))) % 11), x = ((hash(number + 640) * 54 + Math.sin(t * 0.4 + number) * 1.4 + t * 0.4) % 54) - 27, z = (hash(number + 641) - 0.6) * 44, edge = smooth(0.6, 1.6, y) * smooth(11.6, 9, y);
      motes.add(x, y, z, 0.03 + 0.04 * hash(number + 644) ** 3, 1.0, 0.86, 0.55, 0.30 * (1 - night) * edge * (0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7)));
      if (night > 0.05 && number < 150) motes.add(x, 0.4 + y * 0.55, z, 0.10 + 0.05 * hash(number + 645), 0.82, 1.0, 0.34, 1.6 * night * Math.max(0, Math.sin(t * (0.9 + 0.8 * hash(number + 646)) + number * 2.3)) ** 3 * edge);
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "pendulum", films: covers, isDancing: false};
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    dreamStage.answerWater(t, {strength: drawn ? 0 : 0.6});
    if (drawn) facts.view = drawn[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    if (!(t > AT.above + 1.5 && t < AT.last)) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat
    // `seconds`: from when to when the dance plays once. A dance that is longer than its scene goes on till the picture changes
    const dance = (move, seconds, more = {}, strength = 0.8, number = 0) => dreamStage.trailSparks(dreamStage.showDancer(number, {move, scene: seconds, ...more}, t), t, {strength});
    let places;
    if (t < AT.shoot) { facts.view = "dial"; dance("dial", [AT.verse1, AT.shoot], {whole: smooth(AT.verse1 - 0.1, AT.verse1 + 1.4, t)}); }
    else if (t < AT.dials) { facts.view = "near"; dance("near", [AT.chorus1, AT.dials], {}, 0.4); }
    else if (t < AT.bee) { facts.view = "turn"; dance("turn", [AT.verse2, AT.bee]); }
    else if (t < AT.climb) { facts.view = "look"; dance("look", [AT.chorus2, AT.climb], {}, 0.4); }
    else if (t < AT.above) { facts.view = "solo"; dance("solo", [AT.solo, AT.above], {whole: smooth(AT.solo - 0.1, AT.solo + 1.0, t)}, 1.0); }
    else if (t < AT.last) { facts.view = "above"; dance("above", [AT.above, AT.above + 6.5], {mirror: mix(0.8, 0.2, smooth(2, 5, t - AT.above)), whole: 1 - smooth(AT.above + 1.1, AT.above + 2.6, t)}, 0.5); }      // gone before the camera looks down too steeply: she would look pressed flat
    else if (t < AT.seeds) {
      // both women side by side
      facts.view = "last";
      const aside = isTall ? 2.1 : 2.8, seconds = [AT.last, AT.seeds];
      places = [{x: aside, z: 0.5}, {x: -aside, z: -0.5}];
      dreamStage.answerWater(t, {strength: 0.6, places});
      dance("tick", seconds, {x: -aside, z: -0.5}, 0.6, 1);
      dance("last", seconds, {x: aside, z: 0.5, isTurned: true}, 0.8, 0);
    } else { facts.view = "dusk"; dance("dusk", [AT.dusk, AT.end - 1.5], {whole: smooth(AT.dusk - 0.1, AT.dusk + 1.2, t) * (1 - smooth(AT.end - 4.6, AT.end - 2.2, t))}, 0.6); }
    if (t < AT.above + 2.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.25 + 0.18 * beatAt(t), dancers: places});
  }

  // The picture comes out of a pale haze before the first tick and goes into the blue of the night
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {much: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(0.012, 0.016, 0.030, much); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    const {eye, aim, fov, shot = {}, soft = 0} = t < AT.dusk ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.much.value = Math.max(1 - smooth(0, 1.4, t), smooth(AT.end - 2.4, AT.end - 0.1, t));
    veil.visible = veil.material.uniforms.much.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall, aim));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
