// The Forest Learned My Name: a wood of giant old trees at night, in which green lamps light up slower than a heart beats. One dancer in copper moves on a still pool between
// the roots, her shadow takes root and becomes a tree of light, and at the end the water shows the year rings of a tree, with her on every lane.
import * as THREE from "three";
import {loadDances} from "../kit/dancing-dancer.js";
import {readMood} from "../kit/desertbloom-land.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowers} from "../kit/mosslight-flowers.js";
import {HAND_DICT} from "../kit/mosslight-hands.js";
import {buildFerns, buildLamps, buildMushrooms, buildShadowTree} from "../kit/mosslight-plants.js";
import {SCENE_DICT} from "../kit/mosslight-scenes.js";
import {buildAir, buildDome, buildFloor, buildLog, buildPool, buildTrunks, floorAt} from "../kit/mosslight-wood.js";
import {buildFlowerLight, turnTo} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const TURN = Math.PI * 2;

// The song's own turns, from its score and its loudness. Four slow beats are 2.88 seconds
const AT = {verse1: 10.1, deep: 21.7, chorus1: 33.1, bells: 45.2, high: 54.6, shadow: 63, grow: 75, chorus2: 90.4, gate: 101, solo: 112.7, three: 127.2, breath: 134.3, orchid: 137.6, hush: 143, stone: 146, low: 152.4, last: 159.4, out: 171, end: 176};

// The colours of the wood, one row for each mood
const MOODS = {
  night: {crownColour: [0x05141c], mistColour: [0x1c4a5c], gapColour: [0x4a90a8], lampColour: [0xb4ff8c], murk: 0.013, shafts: 0.35},
  teal: {crownColour: [0x031412], mistColour: [0x14423f], gapColour: [0x3c8a7e], lampColour: [0xa0ff98], murk: 0.014, shafts: 0.35},
  amber: {crownColour: [0x0b1408], mistColour: [0x6e5a22], gapColour: [0xffc860], lampColour: [0xffe07c], murk: 0.010, shafts: 1.0},
  shadow: {crownColour: [0x08201d], mistColour: [0x3f7a6c], gapColour: [0x78b8a4], lampColour: [0xb4ffb0], murk: 0.020, shafts: 0.3},
  dusk: {crownColour: [0x100a2a], mistColour: [0x5a4088], gapColour: [0xa884e8], lampColour: [0xffd08c], murk: 0.015, shafts: 0.6},
  sapphire: {crownColour: [0x061032], mistColour: [0x245088], gapColour: [0x68b8f8], lampColour: [0xffc0e8], murk: 0.012, shafts: 0.9},
  rain: {crownColour: [0x0a1f12], mistColour: [0x2c5c38], gapColour: [0x9ade8a], lampColour: [0xceff96], murk: 0.012, shafts: 1.0},
  hush: {crownColour: [0x010403], mistColour: [0x06130f], gapColour: [0x0d2620], lampColour: [0x9cf0a0], murk: 0.020, shafts: 0},
  rings: {crownColour: [0x080a04], mistColour: [0x20280f], gapColour: [0x5a5a24], lampColour: [0xe6ff8a], murk: 0.010, shafts: 0.2},
  morning: {crownColour: [0x33502e], mistColour: [0xa8b98a], gapColour: [0xfff0b4], lampColour: [0xf4ffb0], murk: 0.010, shafts: 1.0},
};
const MOOD_LIST = [[0, "night"], [AT.verse1, "night"], [AT.verse1 + 6, "teal"], [AT.chorus1 - 1, "teal"], [AT.chorus1 + 3, "amber"], [AT.bells + 10, "amber"], [AT.shadow + 1, "shadow"], [AT.grow - 1, "shadow"], [AT.grow + 3, "dusk"], [AT.chorus2 - 1, "dusk"], [AT.chorus2 + 4, "rain"], [AT.solo - 2.5, "rain"], [AT.solo + 1.5, "sapphire"], [AT.three - 0.5, "sapphire"], [AT.three + 2.5, "rain"], [AT.breath - 1.5, "rain"], [AT.breath + 1, "hush"], [AT.stone, "hush"], [AT.stone + 8, "teal"], [AT.last, "teal"], [AT.last + 3, "rings"], [AT.out - 0.8, "rings"], [AT.out + 2, "morning"], [200, "morning"]];

// The moves: the seconds of a clip in which one begins and ends, and how many slow beats it lasts
const MOVE_DICT = {
  arms: {clip: "eva-arms", from: 0.1, to: 4.8, beats: 14, isBack: true},
  side: {clip: "eva-side", from: 0.1, to: 4.8, beats: 14, isBack: true},
  root: {clip: "eva-root", from: 0.1, to: 4.9, beats: 16, isBack: true},
  near: {clip: "eva-near", from: 0.1, to: 4.9, beats: 15, isBack: true, ...NEAR_BODY},
  round: {clip: "eva-round", from: 0.1, to: 4.9, beats: 15, isBack: true, ...NEAR_BODY},
  branch: {clip: "eva-branch", from: 0.1, to: 4.9, beats: 15, isBack: true, ...NEAR_BODY},
  still: {clip: "eva-solo", from: 0.1, to: 2.4, beats: 11, isBack: true},
  solo: {clip: "eva-solo", from: 0.1, to: 6.4, beats: 20},
};

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[5.2, 8.6, "h3-fern"], [19.4, 22.6, "h3-mushroom"], [26.6, 30.0, "h3-moss"], [33.0, 38.0, "h3-blink"], [43.4, 46.8, "h3-hand"], [61.4, 64.8, "h3-root"], [72.4, 75.6, "h3-seedling"], [88.6, 91.6, "h3-bark"], [109.6, 112.8, "h3-face"],
  [137.4, 141.4, "h3-hushfern"], [143.0, 146.8, "h3-waitstone"], [148.6, 152.8, "h3-notalone"], [156.6, 159.8, "h3-feet"]];

// The plants that are alive stand on the bank behind her, one to each side and a third further back, and come out of the ground at the words that speak of them.
// `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-fern", aside: [-11.2, -6.8], z: -11.5, high: 14.5, long: 8, phase: 0.1, comes: 25.5,
    moved: [{from: AT.solo - 1, to: AT.three, aside: [-11.2, -12.5]}, {from: AT.three, to: AT.breath, aside: [-11.2, -9.4]}]},
  {clip: "h3-alone-lamps", aside: [12.0, 7.2], z: -11.0, high: 13.0, long: 7, phase: 0.45, comes: 34.0,
    moved: [{from: AT.chorus1, to: AT.bells, aside: [12.0, 0]}, {from: AT.chorus2, to: AT.gate, aside: [12.0, 13.0]}, {from: AT.solo - 1, to: AT.three, aside: [12.0, 13.0]}, {from: AT.three, to: AT.breath, aside: [12.0, 9.4]}]},
  {clip: "h3-alone-cup", aside: [-19.0, -12.0], z: -8.0, high: 11.0, long: 9, phase: 0.7, comes: 76.0},
];

const DANCERS = 13, TALL = 7.5, HANGING = 170, SPIRAL = 96;

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[-7, 3.0, 23], [-1, 3.8, 20]], aim: [[4, 7, -12], [0, 6, -12]], fov: 48},
  {from: AT.verse1, eye: [[10, 3.6, 21], [3, 3.6, 16]], aim: [[0, 4.4, -2], [0, 3.6, 0]], fov: 44, back: 0.95},
  {from: AT.deep, near: [-0.40, -0.04], much: 0.020},
  {from: AT.chorus1, eye: [[-15, 7, 15], [-7, 5, 19]], aim: [[0, 4.6, -3], [0, 5.2, -3]], fov: 48, back: 0.95},
  // along the glass bells beside the pool, then from above at her
  {from: AT.bells, eye: [[8.4, 2.5, 8.6], [10.6, 3.0, 5.0]], aim: [[16.5, 3.9, -1.5], [16.8, 4.2, -4.0]], fov: 42, focus: [8.4, 7.4], focusTall: [13.5, 10.5], much: 0.030},
  {from: AT.high, eye: [[12, 10, 12], [2, 13, 13]], aim: [[0, 2.0, 0], [0, 1.8, 0]], fov: 46, back: 0.85},
  {from: AT.shadow, eye: [[-3, 3.0, 19], [1, 3.4, 22]], aim: [[0, 4.4, 0], [0, 7.6, -4]], fov: 48},
  {from: AT.grow, eye: [[5, 3.0, 23], [-3, 3.2, 24]], aim: [[0, 9.5, -5], [0, 12.0, -6]], fov: 58},
  {from: AT.chorus2, eye: [[-12, 5, 20], [-3, 6, 23]], aim: [[0, 10, -6], [0, 11, -6]], fov: 58},
  {from: AT.gate, near: [0.36, 0.0], much: 0.020},
  {from: AT.solo - 1, to: AT.three, turn: [0.62, -0.62], far: [17.5, 15.4], high: [3.0, 5.2], fov: 48, back: 0.8},
  {from: AT.three, eye: [[4, 3.2, 21], [-3, 3.8, 19]], aim: [[0, 4.4, -2], [0, 4.6, -2]], fov: 48, back: 1.1},
  {from: AT.breath, eye: [[0, 3, 22], [0, 3, 20]], aim: [[0, 3.6, 0], [0, 3.6, 0]], fov: 44},
  // the orchids on the fallen trunk open in the dark, and the balls of stars when the light comes back
  {from: AT.orchid, eye: [[0.6, 6.2, -13.4], [-1.4, 6.4, -15.4]], aim: [[-2.0, 5.9, -21], [-2.6, 5.9, -21]], fov: 38, focus: [7.6, 5.6], much: 0.030},
  {from: AT.hush, eye: [[0, 3, 21], [0, 3, 20]], aim: [[0, 3.6, 0], [0, 3.6, 0]], fov: 44},
  {from: AT.stone, eye: [[-5.4, 3.0, 5.4], [-8.2, 3.3, 2.0]], aim: [[-15.5, 4.2, -7.0], [-16.0, 4.6, -8.5]], aimTall: [[-17.2, 4.2, -5.6], [-17.7, 4.6, -7.2]], fov: 44, focus: [11.5, 8.0], much: 0.030},
  {from: AT.low, near: [-0.44, -0.10], much: 0.020},
  {from: AT.last},
  {from: AT.out, eye: [[-4, 3.6, 19], [-2, 4.0, 14]], aim: [[4, 6.4, -12], [7.2, 8.0, -12]], fov: 40},
];

export async function buildMosslight({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.42, glowRadius: 0.65, glowFrom: 0.85, tallWider: 1.45, contrast: 0.10, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "wood" ? {} : await loadDances("mosslight", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 2});
  const motes = buildMotes(16000), pool = buildPool(air), log = buildLog(air);
  motes.points.renderOrder = 5;

  // ---------- the wood: a ring of giants round the pool, and more of them in the mist ----------
  const trunkList = [[-0.52, 38, 6.4], [0.36, 50, 7.4], [1.12, 44, 6.2], [1.75, 48, 7.2], [2.45, 47, 5.6], [3.12, 43, 7.0], [3.78, 46, 6.0], [4.42, 44, 7.4], [5.05, 48, 5.8]].map(([way, far, wide], number) =>
    ({x: Math.sin(way + Math.PI) * far, z: Math.cos(way + Math.PI) * far, wide, turn: way + Math.PI, seed: hash(number + 31), hasName: number === 0}));
  for (let number = 0; number < 58; number += 1) {
    const way = (number * 0.618034 % 1) * TURN, far = 66 + 105 * (number / 58);
    trunkList.push({x: Math.sin(way) * far, z: Math.cos(way) * far, wide: 3.6 + 4.2 * hash(number + 77), turn: way, seed: hash(number + 130)});
  }
  const trunks = buildTrunks(air, trunkList), isFree = (x, z, room) => trunkList.every((one) => Math.hypot(one.x - x, one.z - z) > one.wide * 1.5 + room);

  // In front of the pool stand only low ferns, or they would cover her
  const fernList = [];
  for (let number = 0; fernList.length < 430 && number < 3000; number += 1) {
    const way = hash(number + 400) * TURN, far = 16.4 + 62 * hash(number + 900) ** 1.7, x = Math.sin(way) * far, z = Math.cos(way) * far, isFront = z > 4 && far < 30;
    if (!isFree(x, z, 1.0) || (isFront && far < 25 && Math.abs(x) < 17) || (z < -10 && z > -25 && Math.abs(x) < 24 && far < 27)) continue;
    fernList.push({x, y: floorAt(x, z) - 0.1, z, high: isFront ? 2.4 : 3.2 + 4.6 * hash(number + 70), seed: hash(number + 61)});
  }
  const mushrooms = buildMushrooms(air, Array.from({length: 64}, (_, number) => {
    // they stand in clusters, some on the back of the trunk, some lower on its side and some on the ground before it, and no two next to each other are alike
    const at = log.topAt(clamp(0.05 + 0.90 * (number / 63 + 0.012 * Math.sin(number * 2.1) + 0.02 * (hash(number + 12) - 0.5)))), row = hash(number + 9), size = (0.65 + 2.1 * hash(number + 5) ** 2.2) * (at.x > -9 && at.x < 3 ? 0.42 : 1);           // small where the orchids open
    if (row > 0.62) { const x = at.x * 0.92, z = at.z + 3.6 + 1.8 * hash(number + 21); return {x, y: floorAt(x, z) - 0.15, z, size, seed: hash(number + 3)}; }
    const down = row * 2.6;
    return {x: at.x, y: at.y - 0.3 - down * down * 0.42, z: at.z + down - 0.3, size: size * (1 - 0.25 * row), seed: hash(number + 3)};
  }));
  // ---------- the flowers: glass bells right and left of the pool, orchids on the fallen trunk, balls of stars behind it on the left ----------
  const flowerLight = buildFlowerLight(), flowerList = [], bellList = [], starList = [], orchidList = [];
  const addAround = (list, most, first, room, findSpot) => {
    for (let number = 0; number < 900 && list.length < most; number += 1) {
      const {x, z, ...more} = findSpot(number + first);
      if (Math.hypot(x, z) < 15.2 || !isFree(x, z, 0.8) || LIVING_LIST.some((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) < 4.2) || list.some((one) => Math.hypot(one.x - x, one.z - z) < room)) continue;
      list.push({x, y: floorAt(x, z) - 0.1, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
    }
  };
  addAround(bellList, 26, 3000, 1.5, (number) => {
    const isRight = number % 3 > 0, x = isRight ? 13.5 + 9 * hash(number) : -14.5 - 8 * hash(number), z = isRight ? -9 + 12 * hash(number + 1) : -3 + 8 * hash(number + 1);
    return {x, z, size: 4.2 + 2.2 * hash(number + 2), turn: turnTo(x, z, 9, 5) + 1.2 * (hash(number + 3) - 0.5), way: AT.chorus1 - 4 + 9 * hash(number + 4)};
  });
  addAround(starList, 34, 5000, 1.35, (number) => {
    const isLeft = number % 4 > 0, x = isLeft ? -10.5 - 14 * hash(number) : 12 + 14 * hash(number), z = -15.5 + 13 * hash(number + 1);
    return {x, z, size: 3.4 + 2.6 * hash(number + 2), turn: hash(number + 3) * TURN, way: AT.chorus2 - 12 + 16 * hash(number + 4)};
  });
  for (let number = 0; number < 13; number += 1) {
    const at = log.topAt(clamp(0.10 + 0.80 * number / 12 + 0.03 * (hash(number + 71) - 0.5))), isFirst = Math.abs(at.x + 5) < 5;
    orchidList.push({x: at.x, y: at.y - 0.12, z: at.z + 0.5, size: isFirst ? 3.4 : 2.6 + 0.8 * hash(number + 73), turn: turnTo(at.x, at.z, 0, 20) + Math.PI / 2 + 0.3 * (hash(number + 74) - 0.5), way: isFirst ? AT.orchid - 9 + 3 * hash(number + 75) : AT.shadow + 30 * hash(number + 75), seed: hash(number + 76), tone: hash(number + 77)});
  }
  for (const [kind, list, tones] of [["bell", bellList, [0x5560ee, 0xa070ee]], ["star", starList, [0xc4f2e6, 0xf4f0c0]], ["orchid", orchidList, [0xf488c8, 0x9468f8]]]) {
    const {meshList, setLevels} = buildFlowers(air, kind, list, flowerLight, {tones});
    flowerList.push({meshList, setLevels, levelList: list.map(({seed}) => seed)});
  }
  scene.add(...flowerList.flatMap(({meshList}) => meshList));
  // no fern covers a flower: the high ones stand further back, and those nearer to the pool stay low
  const ferns = buildFerns(air, fernList.filter(({x, z}) => [...bellList, ...starList].every((one) => Math.hypot(one.x - x, one.z - z) > 1.7)).map((one) => (Math.hypot(one.x, one.z) < 27 && Math.abs(one.x) > 9 ? {...one, high: Math.min(one.high, 2.1)} : one)));
  const lamps = buildLamps(air, HANGING + SPIRAL + 1), tree = buildShadowTree(air, {x: 2.6, y: 0, z: -11, high: 39, seed: 11});
  scene.add(buildDome(air), ...trunks.meshList, buildFloor(air), pool.mesh, ...log.meshList, ...ferns.meshList, ...mushrooms.meshList, ...lamps.meshList, ...tree.meshList, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 13.5, tall: TALL, isGroundOpen: true, ringColours: [[0.80, 1.0, 0.62], [0.24, 0.62, 0.46]], seamColour: [0.42, 0.66, 0.36], sparkColour: [0.80, 1.0, 0.45], rim: 0.32, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: floorAt, water: 0}));

  // The colours that fall on her and on the living plants from the left, the right and above
  function findLights(beat) {
    const around = air.mistColour.value, gap = air.gapColour.value, warm = 0.4 + 0.6 * air.alive.value;
    return {left: [around.r * 1.6 + 0.06, around.g * 1.7 + 0.08, around.b * 1.7 + 0.08], right: [(0.62 + beat * 0.2) * warm, (0.95 + beat * 0.25) * warm, 0.50 * warm], top: [gap.r * 0.8 + 0.08, gap.g * 0.8 + 0.10, gap.b * 0.8 + 0.10]};
  }
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = shot.back ? shot.back + (isTall ? 0 : 0.2) : 1;
    if (shot.from === AT.last) {
      const up = smooth(0, 0.42, share), way = -0.2 + share * 1.0, far = mix(18, 23, up) * (isTall ? 1.1 : 1), high = mix(4, 15.5, up) * (isTall ? 1.12 : 1);     // no steeper: she is filmed from the front, and from straight above she would look pressed flat
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(3.6, 1.0, up), 0), fov: mix(52, 45, up)};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 4.1, 0), fov: shot.fov};
    }
    const aimList = isTall && shot.aimTall ? shot.aimTall : shot.aim, aim = V(...aimList[0]).lerp(V(...aimList[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  function setAir(t) {
    const mood = readMood(MOODS, MOOD_LIST, t);
    for (const [name, value] of Object.entries(mood)) { if (air[name].value?.isColor) air[name].value.copy(value); else air[name].value = value; }
    air.time.value = t;
    air.beat.value = beatAt(t);
    // the lamps light up outward, a step on each slow beat, and all but a few sleep in the quiet part
    const step = (from, to, far) => far * clamp((countAt(t) - countAt(from)) / (countAt(to) - countAt(from)));
    air.wave.value = t < AT.breath + 1.5 ? step(2.2, AT.chorus1, 74) : 6 + step(AT.stone, AT.last, 70);
    air.alive.value = t < AT.breath ? 1 : t < AT.breath + 1.5 ? 1 - smooth(AT.breath - 0.2, AT.breath + 1.3, t) : smooth(AT.stone - 1, AT.stone + 5, t);
    ferns.open.value = step(3, AT.bells, 78);
    flowerLight.bloom.value = t;
    flowerLight.lit.value = 0.42 + 1.9 * (1 - air.alive.value);                             // in the dark they carry the picture alone
    for (const {levelList, setLevels} of flowerList) setLevels(levelList.map((share) => song.bandAt(t, share)));
    mushrooms.risen.value = smooth(AT.verse1 + 3, AT.chorus1, t);
    tree.grow.value = t < AT.breath + 1.6 ? clamp((countAt(t) - countAt(AT.shadow + 1.5)) / (countAt(AT.chorus2) - countAt(AT.shadow + 1.5))) : 0;
    tree.light.value = smooth(AT.chorus2 - 0.5, AT.chorus2 + 4.5, t) * (1 - smooth(AT.breath - 0.8, AT.breath + 1.2, t));
    for (const mesh of tree.meshList) mesh.visible = tree.grow.value > 0;
    trunks.name.value = smooth(AT.out + 0.2, AT.out + 2.6, t);
    pool.uniforms.lanes.value = smooth(AT.last + 1.5, AT.last + 5, t) * (1 - smooth(AT.out - 1.4, AT.out - 0.2, t));
    pool.uniforms.rings.value = clamp((t - AT.last - 1.5) / 6.5);
    mushrooms.set((number) => song.bandAt(t, number / 63) * (0.35 + 0.65 * air.alive.value));
  }

  // ---------- the lamps ----------
  // none hangs before the name, before her or right before the eye
  const hangingList = Array.from({length: HANGING * 3}, (_, number) => {
    const way = hash(number + 1500) * TURN, far = 16 + 46 * hash(number + 1700) ** 1.3;
    return {x: Math.sin(way) * far, z: Math.cos(way) * far, y: 5.5 + 22 * hash(number + 1900) ** 1.2, size: 0.42 + 0.40 * hash(number + 2100), own: hash(number + 2300), tone: hash(number + 2500), far};
  }).filter(({x, y, z, far}) => isFree(x, z, 0.6) && !(far < 38 && y > 7 && y < 19 && Math.abs(Math.atan2(x + 2, 14 - z) - Math.atan2(trunkList[0].x + 2, 14 - trunkList[0].z)) < 0.24) && !(z > 3 && far < 30 && Math.abs(x) < 15) && !(Math.abs(x) < 9 && z < 0 && far < 24)).slice(0, HANGING);
  function drawLamps(t) {
    const list = [], beat = beatAt(t), rises = smooth(AT.solo - 3, AT.solo + 3, t) * (1 - smooth(AT.breath - 1, AT.breath + 1, t)), eye = camera.position, toEye = Math.atan2(eye.x, eye.z);
    for (const {x, y, z, size: wide, own, tone, far} of hangingList) {
      const burn = smooth(0, 3, air.wave.value - far - own * 12) * air.alive.value, blink = 0.72 + 0.28 * Math.sin(t * 0.9 + own * 30);
      list.push({x, y, z, size: wide, bright: burn * blink, tone, turn: own * 9, hangs: 1});
    }
    // one lamp burns alone at the beginning and in the quiet part
    const alone = smooth(0.1, 1.4, t) * (1 - smooth(AT.verse1, AT.verse1 + 4, t)) + smooth(AT.breath - 0.5, AT.breath + 1.5, t) * (1 - smooth(AT.stone + 1, AT.stone + 6, t));
    if (alone > 0.02) list.push({x: 3.2, y: 8.2, z: -12, size: 0.85, bright: alone * (0.95 + 0.12 * Math.sin(t * 1.1) + beat * 0.2), tone: 0.35, turn: t * 0.12, hangs: 1});
    // in the solo lamps come loose and rise round her in one slow spiral
    if (rises > 0.02) for (let number = 0; number < SPIRAL; number += 1) {
      const share = (number / SPIRAL + t * 0.018) % 1, way = share * TURN * 3.2 + t * 0.10, far = 8.2 + 2.6 * Math.sin(share * 7) + 5 * share, y = 0.6 + share * 24, off = Math.abs(((way - toEye) % TURN + TURN * 1.5) % TURN - Math.PI);
      const free = y > 10 ? 1 : smooth(0.35, 0.75, off), bright = rises * smooth(0, 0.06, share) * (1 - smooth(0.86, 1, share)) * free;
      if (bright > 0.02) list.push({x: Math.sin(way) * far, y, z: Math.cos(way) * far, size: 0.34 * bright ** 0.3 + 0.12 * hash(number), bright: bright * 1.05, tone: hash(number + 8), turn: number + t * 0.3});
    }
    lamps.set(list);
    for (const {x, y, z, size: wide, bright} of list) {
      if (bright < 0.05) continue;
      const lampTone = air.lampColour.value;
      motes.add(x, y, z, wide * 5.2, lampTone.r, lampTone.g, lampTone.b, bright * (0.13 + beat * 0.05));
      if (Math.hypot(x, z) < 24) motes.add(x, -y, z, wide * 4, lampTone.r, lampTone.g, lampTone.b, bright * 0.05);
    }
  }

  // Dust and small flies in the air, and in the bright parts a slow rain of light
  function drawAirLights(t) {
    const rain = smooth(AT.chorus2, AT.chorus2 + 5, t) * (1 - smooth(AT.breath - 1, AT.breath + 1, t)) + 0.6 * smooth(AT.out, AT.out + 3, t), gap = air.gapColour.value;
    for (let number = 0; number < 260; number += 1) {
      const way = hash(number + 40) * TURN + t * 0.02 * (hash(number) - 0.5), far = 6 + 34 * hash(number + 41), y = 0.8 + 11 * hash(number + 42) + Math.sin(t * 0.5 + number) * 0.6;
      motes.add(Math.sin(way) * far, y, Math.cos(way) * far, -(0.02 + 0.03 * hash(number + 43)), 0.80, 1.0, 0.48, (0.25 + 0.55 * air.alive.value) * Math.max(0, Math.sin(t * (0.6 + hash(number + 44)) + number * 2.1)));
    }
    if (rain > 0.02) for (let number = 0; number < 900; number += 1) {
      const way = hash(number + 640) * TURN, far = 3 + 38 * Math.sqrt(hash(number + 641)), y = 34 - ((hash(number + 642) * 34 + t * (1.1 + 1.0 * hash(number + 643))) % 34), x = Math.sin(way) * far + Math.sin(t * 0.6 + number) * 0.5;
      motes.add(x, y, Math.cos(way) * far, -(0.025 + 0.035 * hash(number + 644)), gap.r * 1.2, gap.g * 1.1, gap.b * 0.8, rain * 0.8 * smooth(0, 3, y));
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t), beatsFrom = (second) => countAt(t) - countAt(second);
    facts = {view: "wood", films: covers};
    dreamStage.answerWater(t, {strength: t < 8 ? 0.15 : t >= AT.last + 3 && t < AT.out ? 0.25 : 0.5});
    living.hide();
    if (covers > 0.985 || t < 8 || study === "wood") return;
    // in the hush they shine a little by themselves, for hardly a lamp burns there; from high above they would look flat
    if (t < AT.high || (t >= AT.shadow && t < AT.last)) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 0.42 + 0.58 * air.alive.value, rim: 0.4});
    const dance = (move, start, more = {}, spark = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(0, {move, beats: beatsFrom(start), ...more}, t), t, {strength: spark});
    if (t < AT.deep) { facts.view = "first"; dance("arms", 8, {body: mix(0.2, 0.9, smooth(AT.verse1, AT.verse1 + 6, t)), whole: smooth(8, 10.5, t)}, 0.4); }
    else if (t < AT.chorus1) { facts.view = "deep"; dance("near", AT.deep); }
    else if (t < AT.bells) { facts.view = "amber"; dance("side", AT.chorus1); }
    else if (t < AT.high) facts.view = "bells";
    else if (t < AT.shadow) { facts.view = "high"; dance("still", AT.high); }
    else if (t < AT.chorus2) { facts.view = "shadow"; dance(t < AT.grow ? "root" : "side", t < AT.grow ? AT.shadow : AT.grow, {glow: 1.1}); }
    else if (t < AT.gate) { facts.view = "tree"; dance("arms", AT.chorus2); }
    else if (t < AT.solo - 1) { facts.view = "gate"; dance("round", AT.gate); }
    else if (t < AT.three) {
      facts.view = "solo";
      dance("solo", AT.solo - 1, {beats: Math.min(MOVE_DICT.solo.beats - 0.01, clamp((t - AT.solo + 1) / (AT.three - AT.solo + 1)) * MOVE_DICT.solo.beats)}, 1.1);
    } else if (t < AT.breath + 0.4) {
      facts.view = "three";
      [[-6.6, -4.5, 1], [6.6, -5.5, 2], [0, 2, 0]].forEach(([aside, z, late], number) => {
        const seen = dreamStage.showDancer(number, {move: "arms", beats: beatsFrom(AT.three) + 2 - late, x: aside * (isTall ? 0.6 : 1), z, isTurned: number === 1, order: 3 + number * 0.1, body: 1 - late * 0.12}, t);
        dreamStage.trailSparks(seen, t, {strength: 0.7});
      });
    } else if (t >= AT.orchid && t < AT.hush) facts.view = "orchid";
    else if (t < AT.stone) { facts.view = "hush"; dance("root", AT.breath, {body: 0.66}, 0.3); }
    else if (t < AT.low) facts.view = "stars";
    else if (t < AT.last) { facts.view = "low"; dance("branch", AT.low, {}, 0.3); }
    else if (t < AT.out) {
      // the lanes of the year rings carry her: one in the middle, four on an inner ring and eight between them on an outer one. Each stays in her place, and the camera flies round them
      facts.view = "rings";
      const eye = camera.position, here = smooth(4.5, 7, t - AT.last), gone = 1 - smooth(AT.out - 1.4, AT.out - 0.4, t), spotList = [];
      for (let number = 0; number < 12; number += 1) {
        const isInner = number < 4, way = isInner ? number / 4 * TURN : (number - 3.5) / 8 * TURN, far = isInner ? 5.4 : 10.4;
        spotList.push({number, x: Math.sin(way) * far, z: Math.cos(way) * far, isInner});
      }
      spotList.sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z)).forEach(({number, x, z, isInner}, order) =>
        dreamStage.showDancer(order + 1, {move: number % 2 ? "root" : "side", beats: beatsFrom(AT.last) + number, x, z, metres: isInner ? 4.4 : 4.9, mirror: 0.12, whole: here * gone, isTurned: number % 4 > 1, order: 3 + order * 0.03}, t));
      dance("still", AT.last,{order: 3.2, metres: mix(TALL, 5.6, smooth(1, 5, t - AT.last)), mirror: mix(0.8, 0.15, smooth(1, 5, t - AT.last))}, 0.5);
    } else { facts.view = "out"; dance("still", AT.out,{x: isTall ? 0.4 : -2.6, z: isTall ? -5 : -2, order: 3}, 0.5); }
  }

  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {dark: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float dark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, dark); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    const {eye, aim, fov, shot = {}, soft = 0} = findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    drawLamps(t);
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.dark.value = Math.max(1 - smooth(0, 1.2, t), smooth(AT.end, AT.end + 3.5, t));
    veil.visible = veil.material.uniforms.dark.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
