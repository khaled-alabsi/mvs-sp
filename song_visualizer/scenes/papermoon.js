// Orchard of Paper Moons: a hill at night whose silver fruit trees carry round moons of paper. They unfold from buds, glow with the slow beats, bend into a gate round one
// dancer in green, and at the end the whole orchard lets go and they fly over the roofs of the town in the valley, until the morning comes.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {readMood} from "../kit/desertbloom-land.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {BED_DICT} from "../kit/papermoon-bed.js";
import {HAND_DICT} from "../kit/papermoon-hands.js";
import {buildFlowers, faceTo} from "../kit/papermoon-flowers.js";
import {buildAir, buildGrass, buildHill, buildPool, buildSky, buildTown, hillAt, layLight} from "../kit/papermoon-hill.js";
import {buildMagnolia} from "../kit/papermoon-magnolia.js";
import {buildGate, buildMoons, buildNameMoon, buildStones, buildTrees} from "../kit/papermoon-orchard.js";
import {SCENE_DICT} from "../kit/papermoon-scenes.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const TURN = Math.PI * 2;

// The song's own turns, from its sung lines and its loudness. Four slow beats are 2.7 seconds. "Round white fruit" is sung at 34.1, the choruses at 45.2, 93.3 and
// 146.7, "I wrote a wish" at 71.4, "it was gone" at 78, "High over roofs" at 82.2, "Morning is coming soon" at 151.9
const AT = {verse1: 9.3, lilies: 15.6, near: 22.3, bough: 30.2, magnolia: 36.9, chorus1: 44.6, high: 54.6, irises: 61.8, verse2: 70.8, wish: 76.2, chorus2: 92.7, vines: 102, breath: 109.8, solo: 113.9, three: 129.5, wheel: 139.6, letGo: 146.5, sky: 152.6, morning: 165, end: 175.5};

// The colours of the night, one row for each mood
const MOODS = {
  silver: {skyTop: [0x070c22], skyLow: [0x2b4470], mistColour: [0x35507c], cloudColour: [0x34486f], warmColour: [0xffbe72], murk: 0.0055, stars: 1, dawn: 0},
  blue: {skyTop: [0x081233], skyLow: [0x2f558c], mistColour: [0x3d649a], cloudColour: [0x3a5688], warmColour: [0xffb65e], murk: 0.0055, stars: 1, dawn: 0},
  violet: {skyTop: [0x130b33], skyLow: [0x553f84], mistColour: [0x5a4a8c], cloudColour: [0x584684], warmColour: [0xffae66], murk: 0.0055, stars: 1, dawn: 0},
  lamp: {skyTop: [0x150d24], skyLow: [0x6b4558], mistColour: [0x7a5460], cloudColour: [0x704c5e], warmColour: [0xffb050], murk: 0.0055, stars: 0.8, dawn: 0},
  hush: {skyTop: [0x02040c], skyLow: [0x0c1628], mistColour: [0x0e1a2c], cloudColour: [0x0d1626], warmColour: [0xffb866], murk: 0.0070, stars: 0.35, dawn: 0},
  deep: {skyTop: [0x0a0c2c], skyLow: [0x3a3a78], mistColour: [0x45488a], cloudColour: [0x3d3f7c], warmColour: [0xffbc68], murk: 0.0050, stars: 1, dawn: 0},
  morning: {skyTop: [0x3f6cb4], skyLow: [0xf2a878], mistColour: [0xc98f92], cloudColour: [0xf4b49c], warmColour: [0xffb066], murk: 0.0026, stars: 0, dawn: 0.85},
};
const MOOD_LIST = [[0, "silver"], [AT.near, "silver"], [AT.chorus1 + 3, "blue"], [AT.high + 6, "blue"], [AT.verse2 + 3, "violet"], [AT.chorus2 - 1, "violet"], [AT.chorus2 + 4, "lamp"], [AT.breath - 1, "lamp"], [AT.breath + 1, "hush"], [AT.solo - 0.6, "hush"], [AT.solo + 2.5, "deep"], [AT.sky + 5, "deep"], [AT.morning + 5, "morning"], [200, "morning"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once, forwards, in its scene
const MOVE_DICT = {
  round: {clip: "eva-round", from: 1.2, to: 4.3},
  twirl: {clip: "eva-twirl", from: 0.1, to: 4.9},
  pick: {clip: "eva-pick", from: 0.1, to: 4.9},
  whirl: {clip: "eva-whirl", from: 0.1, to: 4.9, ...NEAR_BODY},
  near: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY},
  turnround: {clip: "eva-turnround", from: 0.1, to: 4.4, ...NEAR_BODY},
  still: {clip: "eva-solo", from: 3.7, to: 5.75},
  solo: {clip: "eva-solo", from: 0.1, to: 5.75},
};

// The bed of flowers in which she dances: from when to when it stands. It sinks in the quiet part and before one looks down from high above
const BED_TIMES = [[6, AT.breath - 1.2], [AT.solo - 3, AT.wheel + 0.6], [AT.sky - 5, 999]];

// Where the three of her stand, and how late each one dances: near enough to each other that the flowers stand round all of them
const THREE_LIST = [[-4.7, -3.2, 1], [4.7, -3.9, 2], [0, 2, 0]], THREE_TALL = 0.84;

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[4.6, 8.0, "h3-bud", {heart: 0.53}], [26.2, 30.0, "h3-meadow", {heart: 0.33}], [33.6, 36.9, "h3-moon", {heart: 0.74}], [47.8, 51.8, "h3-choir"], [60.2, 63.4, "h3-feet"], [74.4, 77.8, "h3-hands", {heart: 0.52}], [81.8, 85.2, "h3-roofs", {heart: 0.53}], [86.6, 90.4, "h3-parasol", {heart: 0.5}], [97.0, 101.0, "h3-watcher", {heart: 0.31}], [108.4, 111.4, "h3-string", {heart: 0.55}], [111.0, 114.2, "h3-pool"], [150.4, 153.6, "h3-face"], [166.6, 170.0, "h3-blossom"]];

// The plants that are alive stand on the grass behind the pool. `aside`: how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-watcher", aside: [-9.4, -7.4], z: -9.4, high: 14.0, long: 8, phase: 0.1, comes: 24, moved: [{from: AT.three, to: AT.wheel, aside: [-11.0, -10.6]}]},
  {clip: "h3-alone-parasol", aside: [9.0, 7.4], z: -9.4, high: 11.5, foot: 0.06, long: 9, phase: 0.45, comes: 45, moved: [{from: AT.three, to: AT.wheel, aside: [11.7, 7.4]}, {from: AT.morning, to: 999, aside: [90, 7.4]}]}, // in the morning the moon with the name hangs there in the wide picture
  {clip: "h3-alone-choir", aside: [15.0, 12.6], z: -9.5, high: 13.0, long: 5.4, phase: 0.7, comes: 51, moved: [{from: AT.vines, to: 999, aside: [90, 12.6]}]}, // in the wide picture the vines stand there later, so it is out of sight then
];

// The parts that belong to a plant alone: she is not in them
const PLANT_LIST = [["lilies", AT.lilies, AT.near], ["magnolia", AT.magnolia, AT.chorus1], ["irises", AT.irises, AT.verse2], ["vines", AT.vines, AT.breath]];
const MAGNOLIA = {x: -16.5, z: -8};

const ARMS = 6, DANCERS = ARMS + 1, TALL = 7.5, PITCHES = 64, MOST_MOONS = 1500;

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[-3, 15, 30], [0, 6, 25]], aim: [[0, 0, -30], [0, 4.4, -6]], fov: 48},
  {from: AT.verse1, eye: [[11, 3.6, 21], [4, 3.6, 17]], aim: [[0, 4.4, -2], [0, 3.8, 0]], fov: 44, back: 0.95},
  {from: AT.lilies, eye: [[7.0, 2.0, 7.5], [8.8, 2.4, 5.4]], aim: [[16.5, 2.2, -1.5], [16.5, 2.0, -1.0]], aimTall: [[17.8, 2.4, -0.2], [17.7, 2.6, 0.4]], fov: 44, focus: [8.6, 5.0], much: 0.030},
  {from: AT.near, near: [-0.40, -0.04], closeTall: 1.13, much: 0.020},
  {from: AT.bough, near: [0.42, 0.10], much: 0.020},
  {from: AT.magnolia, eye: [[-3.5, 2.4, 6.0], [-8.0, 6.4, 1.5]], aim: [[-15.8, 5.6, -8], [-15.6, 7.6, -7.5]], fov: 48, focus: [16, 9], much: 0.035},
  {from: AT.chorus1, eye: [[-15, 6, 16], [-5, 5, 20]], aim: [[0, 4.8, -3], [0, 5.2, -3]], fov: 48, back: 0.95},
  {from: AT.high, eye: [[12, 10, 12], [2, 13, 13]], aim: [[0, 2.0, 0], [0, 1.6, 0]], fov: 46, back: 0.85},
  {from: AT.irises, eye: [[-5.0, 2.6, 9.0], [-8.6, 2.4, 6.6]], aim: [[-15.5, 2.0, 2.5], [-15.5, 2.0, 3.0]], fov: 44, focus: [8.6, 5.0], much: 0.030},
  {from: AT.verse2, near: [-0.34, -0.02], much: 0.020},
  {from: AT.wish, eye: [[4, 6, 21], [0, 31, 2]], aim: [[0, 5.5, -4], [6, -2, -60]], fov: 52},
  {from: AT.chorus2, eye: [[-5, 3.6, 21], [4, 4.0, 22]], aim: [[0, 6.6, -3], [0, 6.8, -3]], fov: 50},
  {from: AT.vines, eye: [[17.6, 7.4, 1.0], [15.9, 6.7, 0.0]], aim: [[14.0, 5.6, -7.5], [14.0, 5.4, -7.5]], fov: 44, focus: [5.2, 4.0], much: 0.026},
  {from: AT.breath, eye: [[0, 3, 22], [0, 3, 20]], aim: [[0, 3.6, 0], [0, 3.6, 0]], fov: 44},
  {from: AT.solo - 1, to: AT.three, turn: [0.62, -0.62], far: [17.5, 15.4], high: [3.0, 5.2], fov: 48, back: 0.8},
  {from: AT.three, eye: [[4, 3.2, 21], [-3, 3.8, 19]], aim: [[0, 4.4, -2], [0, 4.6, -2]], fov: 48, back: 1.1},
  {from: AT.wheel},
  {from: AT.sky, eye: [[-7, 2.8, 19], [2, 2.6, 21]], aim: [[0, 7.0, -4], [0, 9.0, -6]], fov: 58},
  {from: AT.morning, eye: [[8, 4.0, 19], [1, 3.6, 19]], aim: [[0, 4.4, -2], [0.6, 4.6, -2]], fov: 46},
];

export async function buildPapermoon({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.40, glowRadius: 0.65, glowFrom: 0.86, tallWider: 1.45, contrast: 0.10, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "hill" ? {} : await loadDances("papermoon", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 2});
  const motes = buildMotes(16000);
  motes.points.renderOrder = 5;

  // ---------- the orchard: six rows of trees that wind outward from the pool like the arms of a snail's house ----------
  const armAt = (arm, far) => arm / ARMS * TURN + 0.30 + (far - 17) * 0.052, treeList = [], frontList = [];
  for (let arm = 0; arm < ARMS; arm += 1) for (let step = 0; step < 9; step += 1) {
    const far = 19.5 + step * 5.2, way = armAt(arm, far), x = Math.sin(way) * far + (hash(arm * 10 + step) - 0.5) * 1.2, z = Math.cos(way) * far + (hash(arm * 10 + step + 5) - 0.5) * 1.2;
    // the trees between the pool and the eye are there only when one looks from above
    (z > -1 && Math.abs(x) < 25 ? frontList : treeList).push({x, y: hillAt(x, z) - 0.1, z, turn: hash(arm * 7 + step) * TURN, size: 0.88 + 0.30 * hash(arm * 13 + step), seed: hash(arm + step * 9)});
  }
  // a closed row behind the pool, on which the 64 pitches hang
  for (let number = 0; number < 6; number += 1) { const x = -25 + number * 10 + hash(number + 3), z = -21 + 3.4 * Math.cos(number * 1.9) + Math.abs(x) * 0.12; treeList.push({x, y: hillAt(x, z) - 0.1, z, turn: hash(number + 90) * TURN, size: 1.0 + 0.2 * hash(number + 95), seed: hash(number + 99)}); }
  // the magnolia has room round it
  for (const list of [treeList, frontList]) list.splice(0, list.length, ...list.filter(({x, z}) => Math.hypot(x - MAGNOLIA.x, z - MAGNOLIA.z) > 7.5));
  layLight(air, [...treeList, ...frontList, {...MAGNOLIA, size: 1.1}]);

  // ---------- the flowers: spider lilies on the right bank, irises on the left one, moonflowers that climb on both sides of the gate, and the magnolia ----------
  const flowerLight = buildFlowerLight(), flowerList = [], addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < 900 && list.length < most; number += 1) {
      const {x, z, ...more} = findSpot(number * 7 + first), far = Math.hypot(x, z);
      if (far < 13.7 || list.some((one) => Math.hypot(one.x - x, one.z - z) < room) || treeList.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 1.3)) continue;
      list.push({x, y: hillAt(x, z) - 0.06, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
    }
    return list;
  };
  const lilyList = addPatch(34, 3000, 1.0, (number) => { const x = 12.6 + 7.5 * hash(number), z = -8 + 13 * hash(number + 1); return {x, z, size: 2.9 + 1.5 * hash(number + 2), turn: hash(number + 3) * TURN, way: AT.lilies - 12 + 6 * hash(number + 4)}; });
  const irisList = addPatch(30, 5000, 1.15, (number) => { const x = -12.4 - 7 * hash(number), z = -2.5 + 10.5 * hash(number + 1); return {x, z, size: 3.1 + 1.4 * hash(number + 2), turn: faceTo(x, z, -5, 9) + 1.1 * (hash(number + 3) - 0.5), way: AT.irises - 12 + 7 * hash(number + 4)}; });
  const vineList = addPatch(12, 7000, 1.9, (number) => { const isRight = number % 3 > 0, x = (isRight ? 1 : -1) * (12.2 + 4.6 * hash(number)), z = -9.5 + 5 * hash(number + 1); return {x, z, size: 6.4 + 2.6 * hash(number + 2), turn: faceTo(x, z, isRight ? 5 : -5, 7) + 0.7 * (hash(number + 3) - 0.5), way: AT.vines - 12 + 6 * hash(number + 4)}; })
    .filter(({x, z}) => Math.hypot(x - MAGNOLIA.x, z - MAGNOLIA.z) > 3.2);
  for (const [kind, list, tones] of [["spider", lilyList, [0xf2b23c, 0xf6d88a]], ["iris", irisList, [0x5330b4, 0xc2b0f4]], ["moonflower", vineList, [0x8a4fe0, 0xd85cc0]]]) flowerList.push({...buildFlowers(air, kind, list, flowerLight, {tones}), pitchList: list.map(({seed}) => seed)});
  const magnolia = buildMagnolia(air, flowerLight, {...MAGNOLIA, y: hillAt(MAGNOLIA.x, MAGNOLIA.z), turn: 0.6, high: 9.5, opens: [AT.magnolia - 8, 8]});
  flowerList.push({...magnolia, pitchList: magnolia.spotList.map(({seed}) => seed)});
  const trees = buildTrees(air, treeList), front = buildTrees(air, frontList), gate = buildGate(air), moons = buildMoons(air, MOST_MOONS), nameMoon = buildNameMoon(air);

  const bladeList = [];
  for (let number = 0; number < 26000; number += 1) { const way = hash(number + 0.3) * TURN, far = 13.6 + 26 * hash(number + 0.7) ** 1.5; bladeList.push({x: Math.sin(way) * far, z: Math.cos(way) * far, high: 0.35 + 0.65 * hash(number + 0.9), seed: hash(number + 0.1)}); }
  const houseList = Array.from({length: 210}, (_, number) => {
    const way = Math.PI + (hash(number + 11) - 0.5) * 2.3, far = 104 + 130 * hash(number + 12) ** 1.4;
    return {x: Math.sin(way) * far, z: Math.cos(way) * far, wide: 9 + 6 * hash(number + 13), deep: 8 + 4 * hash(number + 14), high: 7 + 5 * hash(number + 15), roof: 6 + 5 * hash(number + 16), turn: Math.round(hash(number + 17) * 4) * 0.785 + way, seed: hash(number + 18)};
  });
  const town = buildTown(air, houseList);
  scene.add(buildSky(air), ...buildPool(air), buildHill(air), buildGrass(air, bladeList), ...buildStones(air), town, ...trees.meshList, ...front.meshList, ...gate.meshList, ...moons.meshList, ...nameMoon.meshList, ...flowerList.flatMap(({meshList}) => meshList), motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 12.4, tall: TALL, isGroundOpen: true, ringColours: [[1.0, 0.86, 0.58], [0.46, 0.50, 0.80]], seamColour: [0.62, 0.52, 0.42], sparkColour: [1.0, 0.84, 0.48], rim: 0.6, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: hillAt}));

  const bed = buildFlowerBed(scene, await loadBed("papermoon", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 5, livingList: LIVING_LIST}), {time: air.time, mirror: 0.35});

  // The colours that fall on her and on the living plants from the left, the right and above
  function findLights(beat) {
    const low = air.skyLow.value, warm = air.warmColour.value, shine = 0.25 + 0.75 * air.glow.value;
    return {left: [low.r * 1.3 + 0.08, low.g * 1.3 + 0.10, low.b * 1.3 + 0.14], right: [warm.r * (0.95 + beat * 0.25) * shine, warm.g * (0.95 + beat * 0.2) * shine, warm.b * 1.1 * shine], top: [low.r * 0.8 + 0.12, low.g * 0.8 + 0.12, low.b * 0.8 + 0.16]};
  }
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = shot.back ? shot.back + (isTall ? 0 : 0.2) : 1;
    if (shot.from === AT.wheel) {
      const up = smooth(0, 0.34, share), way = -0.3 + share * 0.9, far = mix(18, 50, smooth(0.08, 0.42, share)) * (isTall ? 1.1 : 1), high = mix(4, 44, up) * (isTall ? 1.12 : 1);
      // it rises over the trees first, then goes back, and no steeper than this: she is filmed from the front, and from straight above she would look pressed flat
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(3.6, 1, up), 0), fov: mix(54, 46, up)};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near, close: isTall ? shot.closeTall : 1}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 4.1, 0), fov: shot.fov};
    }
    const aimList = isTall && shot.aimTall ? shot.aimTall : shot.aim, aim = V(...aimList[0]).lerp(V(...aimList[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  // One step further outward on each slow beat
  const stepAt = (t, from, to, far) => far * clamp((countAt(t) - countAt(from)) / (countAt(to) - countAt(from)));
  function setAir(t) {
    const mood = readMood(MOODS, MOOD_LIST, t);
    for (const [name, value] of Object.entries(mood)) { if (air[name].value?.isColor) air[name].value.copy(value); else air[name].value = value; }
    air.time.value = t;
    air.beat.value = beatAt(t);
    const hush = smooth(AT.breath - 0.4, AT.breath + 1.2, t) * (1 - smooth(AT.solo - 1, AT.solo + 1.5, t));
    air.glow.value = clamp(0.10 + 0.9 * stepAt(t, 3, AT.chorus1, 1)) * (1 - 0.94 * hush) * (1 - 0.85 * smooth(AT.letGo, AT.sky + 4, t));
    flowerLight.bloom.value = t;
    flowerLight.lit.value = (0.75 + 0.9 * hush) * (1 - 0.9 * smooth(AT.morning - 4, AT.morning + 3, t));            // in the quiet part they keep their own light
    for (const {setLevels, pitchList} of flowerList) setLevels(pitchList.map((pitch) => song.bandAt(t, pitch)));
    trees.spring.value = front.spring.value = smooth(AT.morning - 5, AT.morning + 4, t);
    gate.grow.value = t < AT.breath + 1.2 ? stepAt(t, AT.chorus2 - 1.5, AT.chorus2 + 7, 1) : 0;
    for (const mesh of gate.meshList) mesh.visible = gate.grow.value > 0;
    for (const mesh of front.meshList) mesh.visible = t >= AT.wheel + 2.2 && t < AT.sky;
    town.visible = t < AT.wheel || t >= AT.sky;           // from high above, single houses would hang at the edge of the picture
  }

  // ---------- the moons ----------
  // From all places where one can hang, each tree takes at most eight that are not too near to each other
  const chooseSpots = (hangList) => {
    const chosen = [], byTree = new Map();
    for (const spot of hangList.toSorted((one, two) => hash(one.x * 3.1 + one.y) - hash(two.x * 3.1 + two.y))) {
      const mine = byTree.get(spot.tree) ?? byTree.set(spot.tree, []).get(spot.tree);
      if (mine.length < 8 && spot.y - spot.tree.y > 3.6 && mine.every((other) => Math.hypot(other.x - spot.x, other.y - spot.y, other.z - spot.z) > 2.6)) { mine.push(spot); chosen.push(spot); }
    }
    return chosen;
  };
  const hangingList = [...chooseSpots(trees.hangList).map((spot) => ({...spot, isFront: false})), ...chooseSpots(front.hangList).map((spot) => ({...spot, isFront: true}))].map((spot, number) => ({...spot, own: hash(number + 200), size: 0.62 + 0.42 * hash(number + 300), far: Math.hypot(spot.x, spot.z)}));
  const rowList = hangingList.filter(({x, z, isFront}) => !isFront && z < -13 && z > -31 && Math.abs(x) < 31).toSorted((one, two) => one.x - two.x);
  rowList.forEach((spot, number) => { spot.pitch = number / Math.max(1, rowList.length - 1); });
  facts.row = rowList.length >= PITCHES ? PITCHES : rowList.length;

  function drawMoons(t) {
    const eye = camera.position, list = [], beat = beatAt(t), wave = stepAt(t, 3, AT.chorus1 + 4, 74), glow = air.glow.value, isAbove = t >= AT.wheel + 2.2 && t < AT.sky, warm = air.warmColour.value;
    const add = (one) => {
      const near_ = smooth(5, 12, Math.hypot(one.x - eye.x, one.y - eye.y, one.z - eye.z));       // none hangs right before the eye
      if (near_ > 0.02 && one.bright > -1) list.push({...one, size: one.size * near_});
    };
    for (const {x, y, z, own, size: wide, far, isFront, pitch} of hangingList) {
      const open = smooth(0, 9, wave - far * 0.8 - own * 9), left = AT.letGo + own * 6.5 + far * 0.03, gone = Math.max(0, t - left);
      if (isFront && !isAbove && gone <= 0) continue;
      if (open <= 0 && wave < far * 0.8 - 8) continue;
      const loud = pitch === undefined ? 0 : song.bandAt(t, pitch), rise = gone < 3 ? gone * gone * 0.35 : 3.15 + (gone - 3) * 2.1, high = y - 0.75 - wide * 0.92 + rise;
      if (high > 130) continue;
      const bright = (t < AT.letGo ? glow : mix(glow, 1, smooth(0, 1.5, gone))) * open * (pitch === undefined ? 0.86 : 0.50 + 0.85 * loud) * (1 - 0.65 * smooth(AT.morning, AT.morning + 6, t));
      add({x: x + gone * (0.35 + 0.5 * own) + Math.sin(gone * 0.4 + own * 9) * Math.min(1.5, gone * 0.3), y: high, z: z - gone * 0.5, size: wide * (1 + (pitch === undefined ? 0 : 0.22 * loud)), bright, open, turn: own * 9 + gone * 0.2, hangs: gone > 0 ? 0 : 1});
    }
    // the gate wears a chain of moons
    if (gate.grow.value > 0) for (let number = 0; number < 29; number += 1) {
      const share = 0.02 + 0.96 * number / 28, near_ = Math.min(share, 1 - share) / 0.56, open = smooth(0, 0.22, gate.grow.value * 1.05 - near_ * 0.86 - 0.05), at = gate.spotAt(share);
      if (open > 0) add({x: at.x * 0.97, y: at.y - 1.15, z: at.z + 0.5, size: 0.62 + 0.22 * hash(number + 70), bright: open * glow * (0.55 + 0.75 * song.bandAt(t, number / 28)), open, turn: number * 2.1, hangs: 1});
    }
    // the wish: one moon leaves her hands and flies over the roofs
    if (t > AT.wish + 2.4 && t < AT.chorus2 + 1) { const age = t - AT.wish - 2.4; add({x: 1.0 + age * 0.55 + Math.sin(age * 0.6), y: 6.4 + age * 1.9, z: 1 - age * age * 0.40, size: 0.85 + age * 0.10, bright: 1.1, turn: age * 0.3}); }
    // in the quiet part one alone keeps its light, beside her
    const alone = smooth(AT.breath - 1, AT.breath + 1, t) * (1 - smooth(AT.solo, AT.solo + 3, t));
    if (alone > 0.02) add({x: 2.8, y: 5.2 + Math.sin(t * 0.8) * 0.2, z: -0.6, size: 0.8 * alone, bright: alone * 1.05, turn: t * 0.2});
    moons.set(list);
    for (const {x, y, z, size: wide, bright} of list) {
      if (bright < 0.06) continue;
      motes.add(x, y, z, wide * 5.0, warm.r, warm.g * 0.92, warm.b * 0.85, bright * (0.11 + beat * 0.04));
    }
    const shown = t >= AT.morning - 3, age = t - AT.morning + 3;
    nameMoon.set({x: isTall ? 2.5 : 5.4, y: 9.2 - 3.6 * smooth(0, 8, age) + Math.sin(t * 0.7) * 0.12, z: isTall ? 1.2 : 1.6, size: (isTall ? 1.55 : 1.9) * smooth(0, 3, age), turn: Math.atan2(eye.x - (isTall ? 2.5 : 5.4), eye.z - 1.6) + Math.sin(t * 0.35) * 0.08, shown});
  }

  // Night flies over the grass, and white petals in the morning
  function drawAirLights(t) {
    const night = 1 - smooth(AT.morning, AT.morning + 4, t), petals = smooth(AT.morning, AT.morning + 5, t), warm = air.warmColour.value;
    if (night > 0.02) for (let number = 0; number < 240; number += 1) {
      const way = hash(number + 40) * TURN + t * 0.02 * (hash(number) - 0.5), far = 6 + 30 * hash(number + 41), x = Math.sin(way) * far, z = Math.cos(way) * far, y = Math.max(0, hillAt(x, z)) + 0.6 + 5 * hash(number + 42) + Math.sin(t * 0.5 + number) * 0.5;
      motes.add(x, y, z, -(0.018 + 0.025 * hash(number + 43)), warm.r, warm.g, warm.b, night * (0.2 + 0.5 * air.glow.value) * Math.max(0, Math.sin(t * (0.6 + hash(number + 44)) + number * 2.1)));
    }
    if (petals > 0.02) for (let number = 0; number < 420; number += 1) {
      const y = 16 - ((hash(number + 642) * 16 + t * (0.7 + 0.7 * hash(number + 643))) % 16), x = (hash(number + 640) - 0.5) * 56 + Math.sin(t * 0.7 + number) * 1.2, z = (hash(number + 641) - 0.7) * 44;
      motes.add(x, y, z, -(0.05 + 0.05 * hash(number + 644)), 1.0, 0.93, 0.90, petals * 0.75 * smooth(0, 1, y));
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {...facts, view: "hill", films: covers};
    dreamStage.answerWater(t, {strength: t < 8 ? 0.12 : t >= AT.wheel + 3 && t < AT.sky ? 0.3 : 0.5});
    const plant = PLANT_LIST.find(([, from, to]) => t >= from && t < to);
    if (plant) facts.view = plant[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || plant || study === "hill") return;
    if (!(t >= AT.wish + 8 && t < AT.chorus2) && !(t >= AT.wheel + 2.5 && t < AT.sky)) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.9, glow: 0.35 + 0.25 * beatAt(t),
      // in the morning no plant stands before the moon with the name either
      dancers: t >= AT.three && t < AT.wheel ? THREE_LIST.map(([aside, z]) => ({x: aside * (isTall ? THREE_TALL : 1), z})) : t >= AT.morning - 3 ? [{x: isTall ? -1.2 : -1.6, z: 0}, {x: isTall ? 2.5 : 5.4, z: isTall ? 1.2 : 1.6}] : undefined});
    if (t < 8) return;
    // from high above they would look flat: they are there only while the eye is near the ground
    if (t < AT.high || (t >= AT.verse2 && t < AT.wish) || (t >= AT.chorus2 && t < AT.wheel) || t >= AT.sky) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 0.6 + 0.4 * clamp(air.glow.value), rim: 0.4});
    // `seconds`: from when to when the dance plays once. A dance that is longer than its scene goes on till the picture changes
    const dance = (move, seconds, more = {}, spark = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(0, {move, scene: seconds, ...more}, t), t, {strength: spark});
    if (t < AT.near) { facts.view = "first"; dance("round", [8, AT.lilies], {body: mix(0.25, 0.9, smooth(AT.verse1, AT.verse1 + 6, t)), whole: smooth(8, 10.5, t)}, 0.4); }
    else if (t < AT.chorus1) { facts.view = "near"; if (t < AT.bough) dance("near", [AT.near, AT.bough]); else dance("turnround", [AT.bough, 37.4]); }
    else if (t < AT.high) { facts.view = "chorus"; dance("twirl", [AT.chorus1, AT.high]); }
    else if (t < AT.verse2) { facts.view = "high"; dance("round", [AT.high, AT.irises]); }
    else if (t < AT.wish) { facts.view = "violet"; dance("whirl", [AT.verse2, 78]); }
    else if (t < AT.chorus2) { facts.view = "wish"; if (t < 84) dance("pick", [AT.wish, 84]); }          // then the eye flies with the moon over the roofs, and she is left behind
    else if (t < AT.breath) { facts.view = "gate"; dance("twirl", [AT.chorus2, AT.vines]); }
    else if (t < AT.solo - 1) { facts.view = "hush"; dance("still", [AT.breath, AT.solo], {body: 0.35}, 0.2); }
    else if (t < AT.three) {
      facts.view = "solo";
      dance("solo", [AT.solo - 0.4, AT.three], {}, 1.1);
    } else if (t < AT.wheel) {
      facts.view = "three";
      THREE_LIST.forEach(([aside, z, late], number) => {
        const seen = dreamStage.showDancer(number, {move: "pick", scene: [AT.three + late * 0.7 - 0.8, AT.wheel + late * 0.7], x: aside * (isTall ? THREE_TALL : 1), z, isTurned: number === 1, order: 3 + number * 0.1, body: 1 - late * 0.12}, t);
        dreamStage.trailSparks(seen, t, {strength: 0.7});
      });
    } else if (t < AT.sky) {
      // one of her at the beginning of each arm of the orchard, and one in the middle of the pool
      facts.view = "wheel";
      const eye = camera.position, here = smooth(3.6, 5.6, t - AT.wheel);        // each stays at her arm, and the camera flies round them
      Array.from({length: ARMS}, (_, number) => ({number, x: Math.sin(armAt(number, 17) + 0.05) * 10.2, z: Math.cos(armAt(number, 17) + 0.05) * 10.2}))
        .sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z))
        .forEach(({number, x, z}, order) => dreamStage.showDancer(order, {move: "round", scene: [AT.wheel + 2.6 + number * 0.25, AT.sky + number * 0.25], x, z, metres: 10.5, mirror: 0.35, whole: here, isTurned: number % 4 > 1, order: 3 + order * 0.05}, t));
      dreamStage.showDancer(ARMS, {move: "solo", scene: [AT.wheel, AT.sky], order: 3.6, metres: mix(TALL, 11, smooth(1, 6, t - AT.wheel))}, t);
    } else if (t < AT.morning) { facts.view = "sky"; dance("pick", [AT.sky, AT.morning]); }
    else { facts.view = "morning"; dance("twirl", [AT.morning, 178], {x: isTall ? -1.2 : -1.6}, 0.4); }
  }

  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {dark: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float dark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, dark); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    const {eye, aim, fov, shot = {}, soft = 0} = t >= AT.verse1 && t < AT.morning ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    drawMoons(t);
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.dark.value = Math.max(1 - smooth(0, 1.2, t), smooth(AT.end, AT.end + 4, t));
    veil.visible = veil.material.uniforms.dark.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
