// Caravan of Stars: a caravan leaves a well at dusk with sixty-four bells on its rope. When night falls its camels turn into stars. He dances at the pool, she with her silk, then both among the
// camels; at the end the caravan walks off the crest of the dune into the sky, and a silver morning comes.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY_WITH_WALL, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {buildAir, buildSky} from "../kit/starcaravan-air.js";
import {BED_DICT} from "../kit/starcaravan-bed.js";
import {BELLS, buildBells} from "../kit/starcaravan-bells.js";
import {buildCamels, placeOnCamel, stepAfter} from "../kit/starcaravan-camels.js";
import {HAND_DICT} from "../kit/starcaravan-hands.js";
import {WELL, buildLand, buildPool, buildRushes, buildWell, crestAt, heightAt} from "../kit/starcaravan-land.js";
import {buildFlowers, buildPalm} from "../kit/starcaravan-plants.js";
import {SCENE_DICT} from "../kit/starcaravan-scenes.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

// The song's own turns, from the moments its lines are sung. A slow beat is 0.69 seconds
const AT = {ridge: 11.0, verse1: 21.8, palms: 33.0, verse2: 43.8, rose: 54.8, chorus1: 64.4, name: 76.0, verse3: 85.1, aloe: 91.4, breath: 96.4, near2: 101.4, chorus2: 105.6, queen: 116.8, solo: 122.0, his: 131.0, above: 138.8, last: 144.0, sky: 157.6, out: 165.8, end: 179.4};

// `way`: where the sun stands, later where the morning comes from
const MOODS = {
  copper: {skyTop: 0x4c5490, skyLow: 0xf09a5c, edgeColour: 0xf6c088, hazeColour: 0xdc9464, sunColour: 0xf0a464, way: [-0.36, 0.34, -0.87], disc: 1, stars: 0, band: 0, lamp: 0, starLight: 0, murk: 0.0026},
  ember: {skyTop: 0x343a78, skyLow: 0xe47c48, edgeColour: 0xe89c80, hazeColour: 0xc47458, sunColour: 0xe88448, way: [-0.30, 0.235, -0.92], disc: 1, stars: 0.05, band: 0, lamp: 0.35, starLight: 0, murk: 0.0028},
  dusk: {skyTop: 0x1c2258, skyLow: 0xb8587c, edgeColour: 0xa86c98, hazeColour: 0x885070, sunColour: 0xb4646c, way: [-0.30, 0.12, -0.94], disc: 0, stars: 0.45, band: 0.10, lamp: 0.9, starLight: 0.05, murk: 0.0028},
  indigo: {skyTop: 0x0c1440, skyLow: 0x4c4488, edgeColour: 0x7a5c94, hazeColour: 0x3a3a70, sunColour: 0x5c5c8c, way: [0.35, 0.60, -0.72], disc: 0, stars: 0.95, band: 0.45, lamp: 1, starLight: 0.30, murk: 0.0028},
  violet: {skyTop: 0x120f44, skyLow: 0x5c4092, edgeColour: 0x3c8480, hazeColour: 0x443a78, sunColour: 0x6c6098, way: [0.35, 0.60, -0.72], disc: 0, stars: 1, band: 0.75, lamp: 0.9, starLight: 0.75, murk: 0.0026},
  hush: {skyTop: 0x050818, skyLow: 0x141a3a, edgeColour: 0x16283c, hazeColour: 0x101630, sunColour: 0x1e2440, way: [0.35, 0.60, -0.72], disc: 0, stars: 0.8, band: 0.35, lamp: 0.35, starLight: 0.08, murk: 0.0034},
  jade: {skyTop: 0x04263c, skyLow: 0x2a8c80, edgeColour: 0x8cd0a0, hazeColour: 0x24605c, sunColour: 0x58a08c, way: [0.35, 0.60, -0.72], disc: 0, stars: 0.95, band: 0.6, lamp: 0.95, starLight: 0.75, murk: 0.0026},
  rose: {skyTop: 0x280e48, skyLow: 0xb03c74, edgeColour: 0xf09078, hazeColour: 0x743058, sunColour: 0xac6078, way: [0.35, 0.60, -0.72], disc: 0, stars: 0.9, band: 0.55, lamp: 1, starLight: 0.8, murk: 0.0026},
  sapphire: {skyTop: 0x041848, skyLow: 0x2468b8, edgeColour: 0x70c0e4, hazeColour: 0x24508c, sunColour: 0x5888b8, way: [0.35, 0.60, -0.72], disc: 0, stars: 1, band: 0.9, lamp: 0.9, starLight: 0.9, murk: 0.0024},
  blaze: {skyTop: 0x0e1244, skyLow: 0x54429c, edgeColour: 0x4c9c94, hazeColour: 0x463f84, sunColour: 0x7468a4, way: [0.35, 0.60, -0.72], disc: 0, stars: 1, band: 1.5, lamp: 0.8, starLight: 1, murk: 0.0022},
  silver: {skyTop: 0x6c88b8, skyLow: 0xf4d8c4, edgeColour: 0xd4c8e0, hazeColour: 0xe0c4bc, sunColour: 0xf0c49c, way: [0.46, 0.27, -0.85], disc: 0, stars: 0.22, band: 0.22, lamp: 0.25, starLight: 0.05, murk: 0.0026},
};
const MOOD_LIST = [[0, "copper"], [AT.ridge, "copper"], [AT.verse1 - 0.4, "ember"], [AT.verse1 + 6, "ember"], [AT.palms - 0.4, "dusk"], [AT.palms + 3, "dusk"], [AT.verse2 - 0.3, "indigo"], [AT.chorus1 - 0.6, "indigo"], [AT.chorus1 + 2.5, "violet"], [AT.name + 5, "violet"], [AT.verse3 + 1, "jade"], [AT.breath - 0.8, "jade"], [AT.breath + 0.8, "hush"], [AT.near2 - 0.4, "hush"], [AT.near2 + 1.4, "rose"], [AT.queen + 2, "rose"], [AT.solo + 1, "sapphire"], [AT.last - 0.3, "sapphire"], [AT.last + 3, "blaze"], [AT.sky + 3.5, "blaze"], [AT.out + 1.5, "silver"], [200, "silver"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once in its scene, forwards
const MOVE_DICT = {
  well: {clip: "him-well", from: 0.1, to: 4.9},
  silk: {clip: "eva-silk", from: 0.1, to: 4.9},
  leadHer: {clip: "eva-lead", from: 0.1, to: 4.9},
  leadHim: {clip: "him-lead", from: 0.1, to: 4.9},
  hisNear: {clip: "him-near", from: 0.1, to: 4.9, ...NEAR_BODY_WITH_WALL},
  herNear: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY_WITH_WALL},
  soloHer: {clip: "eva-solo", from: 0.1, to: 8.2},
  soloHim: {clip: "him-solo", from: 0.1, to: 8.2},
  restHer: {clip: "eva-rest", from: 0.1, to: 4.9},
  restHim: {clip: "him-rest", from: 0.1, to: 4.9},
  rideHer: {clip: "eva-ride", from: 0.1, to: 4.9},
  rideHim: {clip: "him-ride", from: 0.1, to: 4.9},
  lastHer: {clip: "eva-last", from: 0.1, to: 4.9},
  lastHim: {clip: "him-last", from: 0.1, to: 4.9},
};
// When the flower bed round the dancers grows and when it sinks back into the sand
const BED_TIMES = [[AT.verse1 - 4, AT.palms + 1], [AT.verse2 - 5, AT.rose + 1], [AT.chorus1 - 5, AT.name + 1], [AT.verse3 - 5, AT.aloe + 1], [AT.near2 - 4, AT.queen + 1], [AT.solo - 3, AT.above + 1], [AT.last - 5, AT.sky + 1], [AT.out - 4, 999]];

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[7.8, AT.ridge, "h3-bell"], [30.0, AT.palms, "h3-water"], [36.4, 39.8, "h3-oldone"], [51.8, AT.rose, "h3-silk"], [61.0, AT.chorus1, "h3-firestars"], [73.0, AT.name, "h3-herface"], [88.8, AT.aloe, "h3-hisface"], [108.2, 111.2, "h3-dates"], [113.8, AT.queen, "h3-eye"], [119.4, AT.solo, "h3-queen"], [154.2, AT.sky, "h3-leaners"]];

// The plants that are alive stand in the sand behind the pool. `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-elder", aside: [-8.2, -7.0], z: -13.4, high: 15, long: 9, phase: 0.2, comes: 23.4, moved: [{from: AT.last, to: AT.sky, aside: [-8.2, -9.7]}]},
  {clip: "h3-alone-starball", aside: [8.2, 7.0], z: -13.4, high: 14, long: 8, phase: 0.7, comes: 45.0,
    moved: [{from: AT.chorus1, to: AT.name, aside: [10.9, 9.7]}, {from: AT.last, to: AT.sky, aside: [9.9, 10.9]}]},
];
const DANCERS = 2, HIM = 0, HER = 1;
const BEFORE = 0.6;         // in a scene of two she stands this far before the middle and he behind it: nearly level, the one in front would change while the camera passes

// The parts that belong to the desert, the caravan and the plants: nobody dances in them
const DRAWN_LIST = [["bells", 0, AT.ridge], ["ridge", AT.ridge, AT.verse1], ["palms", AT.palms, AT.verse2], ["rose", AT.rose, AT.chorus1], ["name", AT.name, AT.verse3], ["aloe", AT.aloe, AT.breath], ["breath", AT.breath, AT.near2], ["queen", AT.queen, AT.solo], ["sky", AT.sky, AT.out]];

// Where the caravan passes close by at the beginning: open sand to the right of the oasis
const PASS = {x: 74, z: 24};
// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly. With `over` the heights are counted from the sand below
const SHOT_LIST = [
  {from: 0, over: true, eye: [[PASS.x - 3, 3.0, PASS.z + 15], [PASS.x + 3, 2.6, PASS.z + 13]], aim: [[PASS.x + 1, 6.4, PASS.z], [PASS.x + 4, 6.8, PASS.z]], fov: 50},
  {from: AT.ridge, eye: [[-6, 5.0, 20], [-1, 4.2, 15]], aim: [[-22, 24, -88], [-16, 27, -88]], fov: 40},
  {from: AT.verse1, eye: [[5, 3.6, 24], [1, 4.0, 21.5]], aim: [[-1.6, 5.8, 0], [-0.6, 5.8, 0]], fov: 50, back: 0.92, backWide: 0.94},
  {from: AT.palms, eye: [[13, 3.2, 1.5], [10.5, 2.6, -1.5]], aim: [[21, 10.0, -16], [22, 17.0, -17]], fov: 56},
  {from: AT.verse2, eye: [[-5, 3.8, 24], [0, 4.2, 21]], aim: [[1.4, 5.8, 0], [0.4, 5.9, 0]], fov: 50, back: 0.92, backWide: 0.94},
  {from: AT.rose, over: true, eye: [[13.0, 2.5, 18.4], [15.6, 2.1, 16.6]], aim: [[18.0, 1.5, 8.6], [19.0, 1.3, 8.6]], fov: 40, isAimSharp: true, focus: [-3.8, -3.4], much: 0.028},
  {from: AT.chorus1, eye: [[-5, 3.6, 25], [4, 4.6, 23.5]], aim: [[0, 6.2, 0], [0, 6.6, -2]], fov: 52, back: 1.0, backWide: 0.94},
  {from: AT.name, eye: [[-2.4, 3.6, 17], [1.0, 4.4, 14]], aim: [[-1.6, 46, -72], [0.2, 50, -72]], fov: 54, back: 1.0},
  {from: AT.verse3, near: [-0.26, 0.02], much: 0.020},
  {from: AT.aloe, over: true, eye: [[-13.4, 3.6, 17.4], [-15.8, 2.8, 15.0]], aim: [[-19.8, 3.4, 5.6], [-20.0, 4.4, 5.6]], fov: 46, isAimSharp: true, focus: [-2.6, -2.2], much: 0.026},
  {from: AT.breath, eye: [[-1.6, 3.4, 13.5], [0.8, 4.6, 11.0]], aim: [[-0.6, 4.2, -14], [0, 3.4, -14]], fov: 52},
  {from: AT.near2, near: [0.26, -0.02], much: 0.020},
  {from: AT.chorus2, eye: [[4.5, 4.6, 24], [-3.5, 3.6, 22.5]], aim: [[0, 6.4, 0], [0, 6.4, -2]], fov: 52, back: 1.0, backWide: 0.94},
  {from: AT.queen, eye: [[-7.0, 4.6, 5.0], [-9.4, 4.2, 2.0]], aim: [[-15.0, 2.9, -6.0], [-15.6, 2.7, -6.4]], fov: 44, isAimSharp: true, focus: [-4.6, -4.0], much: 0.026},
  {from: AT.solo, to: AT.his, turn: [-0.40, 0.30], far: [22.5, 19], high: [3.8, 5.4], fov: 52, back: 0.96},
  {from: AT.his, to: AT.above, turn: [0.34, -0.30], far: [21.5, 19], high: [5.0, 3.6], fov: 52, back: 0.96},
  {from: AT.above},
  {from: AT.last, eye: [[-4.0, 3.2, 25], [3.0, 3.8, 24]], aim: [[0, 7.4, 0], [0, 9.0, -2]], fov: 56, back: 1.0, backWide: 0.96},
  {from: AT.sky, eye: [[0, 4.6, 14], [4, 6.0, 10]], aim: [[6, 46, -84], [22, 72, -80]], fov: 56},
  {from: AT.out, eye: [[-1.5, 3.8, 23], [0.4, 5.4, 30]], aim: [[0, 6.0, 0], [0, 7.6, -4]], fov: 50, back: 1.0, backWide: 0.95},
];

const PALM_LIST = [{x: -28, z: -18, high: 18, lean: [-2.0, 0.6], seed: 3}, {x: -23.6, z: -21, high: 14.5, lean: [2.2, 0.6], seed: 8}, {x: 19.5, z: -17, high: 18.5, lean: [1.8, 0.4], seed: 5}, {x: 24.5, z: -13, high: 14.5, lean: [3.0, 1.2], seed: 11}, {x: 30, z: -21, high: 17, lean: [-1.2, 0.4], seed: 14}, {x: -36, z: -9, high: 15.5, lean: [-2.4, 0.8], seed: 17}];

export async function buildStarcaravan({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.16, glowRadius: 0.55, glowFrom: 0.86, tallWider: 1.45, contrast: 0.14, corner: 0.22, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2()), pixels = size.y * renderer.getPixelRatio();
  const dances = study === "land" ? {} : await loadDances("starcaravan", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 1});
  const motes = buildMotes(6000), plantLight = buildFlowerLight();
  motes.points.renderOrder = 7;

  // ---------- the oasis ----------
  const pool = buildPool(air), camels = buildCamels(air, {most: 18, pixels}), bells = buildBells(air);
  const isNearWell = (x, z, room = 4.6) => Math.hypot(x - WELL.x, z - WELL.z) < room;
  const findSpots = (many, first, middle, wide, room, build) => {
    const list = [];
    for (let one = 0; one < many * 60 && list.length < many; one += 1) {
      const seed = one * 9 + first, way = TAU * hash(seed), far = Math.sqrt(hash(seed + 1)), x = middle[0] + Math.cos(way) * far * wide[0], z = middle[1] + Math.sin(way) * far * wide[1], y = heightAt(x, z);
      if (y < 0.35 || LIVING_LIST.some((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) < 3.4) || isNearWell(x, z, 3.4) || list.some((other) => Math.hypot(other.x - x, other.z - z) < room)) continue;
      list.push({x, y: y - 0.04, z, turn: TAU * hash(seed + 2), seed: hash(seed + 3), tone: hash(seed + 4), ...build(seed + 5, x, z)});
    }

    return list;
  };
  const roseList = [...findSpots(9, 100, [18.6, 7.6], [5.2, 4.6], 2.3, (one) => ({size: 2.6 + 1.0 * hash(one), way: AT.rose - 14 + 6 * hash(one + 1)})), ...findSpots(14, 900, [6, -20], [22, 5.5], 2.8, (one) => ({size: 2.8 + 1.2 * hash(one), way: 20 + 12 * hash(one + 1)}))];
  const aloeList = [...findSpots(8, 300, [-20.2, 5.4], [5.6, 4.8], 2.7, (one) => ({size: 4.6 + 1.6 * hash(one), way: AT.aloe - 15 + 6 * hash(one + 1)})), ...findSpots(11, 1300, [-3, -21], [26, 5], 3.2, (one) => ({size: 4.4 + 1.8 * hash(one), way: 50 + 14 * hash(one + 1)}))];
  const queenList = findSpots(7, 500, [-16.2, -4.8], [3.6, 3.6], 1.9, (one, x, z) => ({size: 3.4 + 0.8 * hash(one), way: AT.queen - 9.5 + 3.2 * hash(one + 1), turn: Math.atan2(x + 9, 4 - z) + 0.7 * (hash(one + 2) - 0.5)}));
  const plantList = [["rose", roseList, {opening: [3, 13]}], ["aloe", aloeList, {opening: [4, 14]}], ["queen", queenList, {opening: [6.5, 13.0]}]].map(([kind, list, more]) => ({...buildFlowers(air, kind, list, plantLight, more), pitchList: list.map(({seed}) => seed)}));
  const palmList = PALM_LIST.map((palm) => buildPalm(air, plantLight, {...palm, y: heightAt(palm.x, palm.z)}));
  const isTaken = (x, z) => isNearWell(x, z) || [...roseList, ...aloeList, ...queenList].some((one) => Math.hypot(one.x - x, one.z - z) < 1.1) || (z > 4 && Math.abs(x) < 9);
  scene.add(buildSky(air), ...buildLand(air), ...pool.meshList, ...buildWell(air), ...buildRushes(air, isTaken), ...palmList.flatMap(({meshList}) => meshList), ...plantList.flatMap(({meshList}) => meshList), ...camels.meshList, ...bells.meshList, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 11.8, tall: 7.5, isGroundOpen: true, ringColours: [[0.40, 0.30, 0.18], [0.20, 0.28, 0.52]], seamColour: [1.0, 0.76, 0.48], sparkColour: [0.72, 0.84, 1.0], rim: 0.55, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: heightAt}));
  const bed = buildFlowerBed(scene, await loadBed("starcaravan", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 37, livingList: LIVING_LIST}), {time: air.time, mirror: 0.3, living});
  let facts = {};

  // The light on the dancers and on the living plants: the lamp at the well warms his side, the camels of stars cool the other one, and the sky lights from above
  function findLights(beat) {
    const {skyLow, skyTop, sunColour, sunWay, lamp, starLight} = air, part = ["r", "g", "b"], LAMP = [1.0, 0.60, 0.28], STAR = [0.42, 0.58, 1.0], sunOn = (side) => 0.30 + 0.60 * clamp(side * sunWay.value.x * 1.5 + 0.4), one = (side) => part.map((name, place) => 0.17 + skyLow.value[name] * 0.42 + sunColour.value[name] * sunOn(side) * (0.8 + beat * 0.08) + LAMP[place] * lamp.value * (side < 0 ? 0.26 : 0.10) + STAR[place] * starLight.value * (side > 0 ? 0.34 : 0.14));
    return {left: one(-1), right: one(1), top: part.map((name, place) => 0.18 + skyTop.value[name] * 0.45 + sunColour.value[name] * 0.10 + STAR[place] * starLight.value * 0.12)};
  }

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5), back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back - 0.10 : 1);
    if (shot.from === AT.above) {
      // the eye rises until the pool below it is the dark middle of a star, whose rays are the camels
      const up = smooth(0, 0.8, share), way = 0.10 - share * 0.20, far = mix(20, isTall ? 24 : 30, up), high = mix(15, 50, up);
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(3, 0, up), 0), fov: 54};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    // the tall frame looks higher over the dancers: more sky, and less of the bare bank before the pool
    const lifted = isTall ? 4.0 : 0;
    if (shot.turn) { const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back; return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 6.0 + lifted * 0.6, 0), fov: shot.fov}; }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);
    if (shot.backWide) aim.y += lifted;
    if (shot.over) { eye.y += Math.max(0, heightAt(eye.x, eye.z)); aim.y += Math.max(0, heightAt(aim.x, aim.z)); }
    eye.sub(aim).multiplyScalar(back).add(aim);

    return {eye, aim, fov: shot.fov, shot, soft};
  }

  // ---------- the caravan ----------
  // Its way: along the crest of the dune, and from the last chorus on up into the sky. `x` is the place on it
  const RISE = isTall ? {from: -34, long: 78} : {from: -58, long: 120};
  const wayAt = (x, lift) => { const crest = crestAt(clamp(x, -130, 130)), past = smooth(RISE.from, RISE.from + RISE.long, x) * lift; return {x, y: crest.y - 0.25 + 58 * past, z: crest.z + 14 * past}; };
  const walkOn = (x, lift, more = {}) => { const here = wayAt(x, lift), next = wayAt(x + 1.5, lift); return {...here, turn: Math.atan2(-(next.z - here.z), next.x - here.x), steep: Math.atan2(next.y - here.y, Math.hypot(next.x - here.x, next.z - here.z)), ...more}; };
  const SADDLE = [-0.12, 2.06, 0];
  // The four that kneel at the pool and get up in the first chorus
  const REST_LIST = [{x: -15.8, z: -18.4, turn: -0.55, size: 1.05}, {x: 15.4, z: -18.6, turn: Math.PI + 0.55, size: 1.10}, {x: 25.5, z: -4.5, turn: Math.PI + 0.95, size: 1.0}, {x: -27.0, z: -2.5, turn: -0.95, size: 0.95}].map((one) => ({...one, y: heightAt(one.x, one.z) - 0.1}));

  function setCaravan(t) {
    const levels = Array.from({length: BELLS}, (_, bell) => clamp(song.bandAt(t, bell / (BELLS - 1)) * 1.15)), levelOf = (number, many) => clamp(song.bandAt(t, (number + 0.5) / many) * 1.1), isHushed = t >= AT.breath && t < AT.near2;
    camels.starry.value = smooth(AT.palms + 6, AT.verse2 + 3, t);
    camels.faint.value = smooth(AT.out - 0.5, AT.out + 4, t);
    bells.silver.value = camels.starry.value;
    if (t < AT.ridge) {
      // they pass close by; the rope hangs from saddle to saddle
      const list = Array.from({length: 7}, (_, number) => { const way = -30 + number * 14.5 + (t - 5) * 3.6, x = PASS.x + way, z = PASS.z - 1.5 * Math.sin(way * 0.03); return {x, y: heightAt(x, z) - 0.05, z, turn: 0.04, step: stepAfter(way) + number * 1.9, size: 0.96 + 0.08 * hash(number), level: 0}; });
      camels.set(list); bells.hang(list.map((one) => placeOnCamel(one, [-0.12, 2.02, 0.12])), {sag: 0.20, second: t, swing: 0.16, size: 0.95, levels});
      return;
    }
    if (t >= AT.above && t < AT.last) {
      // seen from above they are the eight rays of a star
      const list = Array.from({length: 8}, (_, number) => { const way = (number + 0.5) / 8 * TAU, x = Math.cos(way) * 19.5, z = Math.sin(way) * 19.5; return {x, y: heightAt(x, z) - 0.1, z, turn: Math.atan2(z, -x), size: 1.15, level: 0.35 + 0.65 * levelOf(number, 8), step: 0.4}; });
      camels.set(list); const hung = list.map((one) => placeOnCamel(one, SADDLE)); bells.hang([...hung, hung[0]], {sag: 0.10, second: t, swing: 0.12, size: 1.05, levels});
      return;
    }
    // the row on the crest, and in the choruses the four at the pool
    const lift = smooth(AT.last + 0.5, AT.last + 8, t), PACE = 3.3, GAP = isTall ? 12.5 : 15.5, big = t >= AT.out ? 1.1 : 1.45, start = t >= AT.out ? 6 + (t - AT.out) * 1.6 : t >= AT.sky ? 62 + (t - AT.sky) * PACE : t >= AT.last ? 18 + (t - AT.last) * PACE : t >= AT.breath && t < AT.near2 ? 52 : 34 + ((t - AT.ridge) * PACE) % GAP;
    const row = Array.from({length: 13}, (_, number) => { const x = start - number * GAP + 3 * (hash(number + 5) - 0.5); return walkOn(x, lift, {step: isHushed ? 0.4 : stepAfter(x, big) + number * 2.1, size: big * (0.94 + 0.12 * hash(number)), level: isHushed ? 0.05 : levelOf(number, 13)}); });
    const isResting = t >= AT.verse2 && t < AT.sky, up = (number) => (t < AT.chorus1 ? 0 : smooth(AT.chorus1 + 0.3 + number * 0.55, AT.chorus1 + 3.0 + number * 0.55, t)), rest = isResting ? REST_LIST.map((one, number) => ({...one, stand: up(number), step: 0.4 + 0.12 * Math.sin(t * 0.7 + number), level: isHushed ? 0.05 : 0.25 + 0.75 * levelOf(number, 4)})) : [];
    camels.set([...row, ...rest]);
    if (isHushed) bells.hang([{x: -25.5, y: 13.5, z: -19}, {x: 20.5, y: 14.5, z: -15.5}], {sag: 0.17, second: t, swing: 0.10 * (1 - smooth(AT.breath, AT.breath + 1.6, t)) + 0.004, size: 0.92, levels: levels.map((_, bell) => 0.16 + 0.05 * Math.sin(t * 0.9 + bell * 0.8))});
    else bells.hang(row.map((one) => placeOnCamel(one, SADDLE)), {sag: 0.15, second: t, swing: 0.16, size: 1.15 * big, levels});
  }

  // ---------- the light of the hour ----------
  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color(), toSun = V();
  const FALL = AT.breath + 1.5;
  function setAir(t) {
    const [one, two, share] = moodAt(t);
    air.time.value = t;
    air.beat.value = beatAt(t);
    for (const name of ["skyTop", "skyLow", "edgeColour", "hazeColour", "sunColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    for (const name of ["disc", "stars", "band", "lamp", "starLight", "murk"]) air[name].value = mix(one[name], two[name], share);
    air.lamp.value *= 1 + 0.10 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
    air.sunWay.value.set(...one.way).lerp(toSun.set(...two.way), share).normalize();
    air.wind.value = t >= AT.breath && t < AT.near2 ? mix(0.7, 0.08, smooth(AT.breath - 0.2, AT.breath + 1.2, t)) : 0.7;
    air.named.value = smooth(AT.name + 0.4, AT.name + 2.4, t) * (1 - smooth(AT.verse3 - 0.7, AT.verse3 - 0.1, t));
    pool.drop.value = t >= FALL + 0.9 && t < AT.near2 + 3 ? t - FALL - 0.9 : -1;
    plantLight.bloom.value = t;
    plantList.forEach(({setLevels, pitchList}) => setLevels(pitchList.map((pitch) => song.bandAt(t, pitch))));
    palmList.forEach(({setLevel}, number) => setLevel(song.bandAt(t, (number + 0.5) / palmList.length)));
    setCaravan(t);
  }

  // Dust hangs in the last sun; at night small lights rise from the pool; one star falls; and the silk of the last chorus goes up into the river of stars
  function drawAirLights(t) {
    const night = camels.starry.value * (1 - smooth(AT.out - 1, AT.out + 2, t)), isPassing = t < AT.ridge, middle = isPassing ? [PASS.x, PASS.z + 4] : [0, -4];
    for (let number = 0; number < 260; number += 1) {
      const y = 0.3 + ((hash(number + 642) * 10 + t * (0.10 + 0.18 * hash(number + 643))) % 10), x = middle[0] + ((hash(number + 640) * 56 + Math.sin(t * 0.4 + number) * 1.4 + t * 0.8) % 56) - 28, z = middle[1] + (hash(number + 641) - 0.55) * 36, edge = smooth(0.3, 1.2, y) * smooth(10.3, 7, y);
      motes.add(x, y, z, 0.035 + 0.06 * hash(number + 644) ** 3, mix(1.0, 0.55, night), mix(0.70, 0.74, night), mix(0.40, 1.0, night), (0.16 + 0.50 * night) * edge * (0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7)));
    }
    if (t >= FALL && t < FALL + 1.1) { const way = clamp((t - FALL) / 0.9), fade = 1 - smooth(0.9, 1.1, t - FALL); for (let one = 0; one < 46; one += 1) { const at = Math.max(0, way - one * 0.009), high = 1 - at ** 1.5; motes.add(13 * high, 0.1 + 26 * high, -2 - 26 * high, 0.34 * (1 - one / 50), 0.80, 0.90, 1.0, fade * (1 - one / 46) ** 2 * (at > 0 ? 1 : 0)); } }
    const silk = smooth(AT.last + 1.0, AT.last + 5, t) * (1 - smooth(AT.sky - 0.6, AT.sky, t));
    if (silk > 0) for (let number = 0; number < 900; number += 1) { const s = (hash(number + 90) + t * 0.055) % 1, wide = (hash(number + 91) + hash(number + 92) - 1) * mix(0.35, 10, s), way = s * 2.1 - 0.5, x = 3.4 + 26 * Math.sin(way * 1.35) * s + wide * 0.6, y = 6 + 62 * s ** 1.35 + wide * 0.4 + 0.5 * Math.sin(t * 1.2 + s * 14), z = -86 * s; motes.add(x, y, z, 0.06 + 0.34 * s * (0.3 + hash(number + 93) ** 3), mix(1.0, 0.72, s), mix(0.50, 0.84, s), mix(0.72, 1.0, s), silk * 0.75 * smooth(0, 0.05, s) * smooth(1, 0.85, s) * (0.6 + 0.4 * Math.sin(t * 3 + number))); }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "bells", films: covers, isDancing: false};
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    dreamStage.answerWater(t, {strength: drawn ? 0 : 0.8});
    if (drawn) facts.view = drawn[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    if (!(t > AT.above + 0.8 && t < AT.last)) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat
    let places;
    const dance = (number, move, seconds, more = {}, strength = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(number, {move, scene: seconds, ...more}, t), t, {strength});
    const both = (his, hers, seconds, apart, more = {}, strength = 0.8) => { const aside = apart * (isTall ? 0.78 : 1); places = [{x: -aside, z: -BEFORE}, {x: aside, z: BEFORE}]; dreamStage.answerWater(t, {strength: t >= AT.above && t < AT.last ? 0.25 : 0.8, places}); dance(HIM, his, seconds, {x: -aside, z: -BEFORE, ...more}, strength); dance(HER, hers, seconds, {x: aside, z: BEFORE, isTurned: true, ...more}, strength); };
    if (t < AT.palms) { facts.view = "him"; dance(HIM, "well", [AT.verse1, AT.palms], {whole: smooth(AT.verse1 - 0.1, AT.verse1 + 1.4, t)}); }
    else if (t < AT.rose) { facts.view = "her"; dance(HER, "silk", [AT.verse2, AT.rose], {whole: smooth(AT.verse2 - 0.1, AT.verse2 + 1.2, t)}); }
    else if (t < AT.name) { facts.view = "chorus"; both("leadHim", "leadHer", [AT.chorus1, AT.name], 3.0); }
    else if (t < AT.aloe) { facts.view = "hisNear"; dance(HIM, "hisNear", [AT.verse3, AT.aloe], {}, 0.4); }
    else if (t < AT.chorus2) { facts.view = "herNear"; dance(HER, "herNear", [AT.near2, AT.near2 + 8], {}, 0.4); }
    else if (t < AT.queen) { facts.view = "chorus2"; both("rideHim", "rideHer", [AT.chorus2, AT.queen], 2.7); }
    else if (t < AT.his) { facts.view = "solo"; dance(HER, "soloHer", [AT.solo, AT.solo + 11], {whole: smooth(AT.solo - 0.1, AT.solo + 1.0, t)}, 1.0); }
    else if (t < AT.above) { facts.view = "his"; dance(HIM, "soloHim", [AT.his, AT.his + 10.5], {whole: smooth(AT.his - 0.1, AT.his + 1.0, t)}, 1.0); }
    else if (t < AT.last) { facts.view = "above"; }      // the caravan alone: seen so steeply from above, dancers would look pressed flat
    else if (t < AT.sky) { facts.view = "last"; both("lastHim", "lastHer", [AT.last, AT.sky], 2.9); }
    else { facts.view = "out"; both("restHim", "restHer", [AT.out, AT.end], 2.6, {whole: smooth(AT.out - 0.1, AT.out + 1.2, t)}, 0.5); }
    if (t < AT.above + 2.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.25 + 0.18 * beatAt(t), dancers: places});
  }

  // The picture comes out of the dark and goes back into it
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {much: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(0.030, 0.018, 0.028, much); }"}));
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
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.much.value = Math.max(1 - smooth(0, 1.6, t), smooth(AT.end - 2.4, AT.end - 0.1, t));
    veil.visible = veil.material.uniforms.much.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall, aim));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
