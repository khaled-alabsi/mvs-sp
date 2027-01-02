// Slow Train Across the Water: a train of open wooden wagons with gardens on their roofs rolls over rails that lie a hand's breadth under a calm sea. He dances in the silver noon, she in the
// amber evening, both under the moon. In the quietest moment the train stands still and one lamp burns; at the end it leaves the water and climbs into the morning.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY_WITH_WALL, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {BED_DICT} from "../kit/seawagon-bed.js";
import {HAND_DICT} from "../kit/seawagon-hands.js";
import {buildFlowers, buildMangroves} from "../kit/seawagon-plants.js";
import {buildPetals} from "../kit/seawagon-petals.js";
import {SCENE_DICT} from "../kit/seawagon-scenes.js";
import {buildAir, buildBank, buildSea, buildSky} from "../kit/seawagon-sea.js";
import {LAMPS, NAMED, ROOF, WAGONS, buildTrain} from "../kit/seawagon-train.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

// The song's own turns, from the moments its lines are sung. A slow beat is 0.67 seconds
const AT = {train: 12.0, verse1: 22.0, roof: 33.0, verse2: 43.8, pea: 54.5, chorus1: 65.4, name: 76.1, verse3: 86.6, mangrove: 97.2, chorus2: 108.2, breath: 118.0, solo: 122.0, above: 132.5, last: 140.1, lavender: 150.7, out: 160.0, rise: 169.5, end: 179.2};

// `way`: where the sun or the moon stands; `size`: how large it looks
const MOODS = {
  silver: {skyTop: 0x3474c0, skyLow: 0xf0ccd6, cloudColour: 0xffe4e4, mistColour: 0xd8c4dc, sunColour: 0xecbca4, discColour: 0xfffaf0, way: [-0.42, 0.40, -0.82], size: 0.030, isMoon: 0, stars: 0, clouds: 0.45, murk: 0.0016, lamps: 0.10, glow: 0},
  amber: {skyTop: 0x5684a6, skyLow: 0xf4c890, cloudColour: 0xe8b898, mistColour: 0xf0c498, sunColour: 0xf0a058, discColour: 0xffe2a4, way: [-0.36, 0.13, -0.92], size: 0.042, isMoon: 0, stars: 0, clouds: 0.45, murk: 0.0030, lamps: 0.45, glow: 0},
  late: {skyTop: 0x34487c, skyLow: 0xe08c74, cloudColour: 0xa87490, mistColour: 0xc88a88, sunColour: 0xc86c4c, discColour: 0xff9a5c, way: [-0.36, 0.03, -0.92], size: 0.042, isMoon: 0, stars: 0.15, clouds: 0.45, murk: 0.0030, lamps: 0.75, glow: 0.1},
  violet: {skyTop: 0x262a62, skyLow: 0x9c7cae, cloudColour: 0x7c6c9c, mistColour: 0x8a74a4, sunColour: 0x7c7090, discColour: 0xfff0d6, way: [0.34, 0.27, -0.90], size: 0.052, isMoon: 1, stars: 0.35, clouds: 0.35, murk: 0.0032, lamps: 0.9, glow: 0.35},
  night: {skyTop: 0x0c1a3e, skyLow: 0x2c5070, cloudColour: 0x2c4866, mistColour: 0x284862, sunColour: 0x4c6480, discColour: 0xfff4e0, way: [0.30, 0.42, -0.86], size: 0.044, isMoon: 1, stars: 1, clouds: 0.22, murk: 0.0034, lamps: 1, glow: 0.9},
  hush: {skyTop: 0x060c1e, skyLow: 0x14263a, cloudColour: 0x14243a, mistColour: 0x122236, sunColour: 0x1c2838, discColour: 0x9c988c, way: [0.30, 0.42, -0.86], size: 0.044, isMoon: 1, stars: 0.8, clouds: 0.22, murk: 0.0050, lamps: 0.35, glow: 0.1},
  dawn: {skyTop: 0x6488ba, skyLow: 0xf6c6b0, cloudColour: 0xf0b4ae, mistColour: 0xecbcae, sunColour: 0xee9c7c, discColour: 0xffe4c0, way: [0.34, 0.11, -0.93], size: 0.040, isMoon: 0, stars: 0, clouds: 0.50, murk: 0.0028, lamps: 0.55, glow: 0},
  clear: {skyTop: 0x5a94c4, skyLow: 0xfae0c0, cloudColour: 0xfff0e2, mistColour: 0xf6dcc4, sunColour: 0xf4c490, discColour: 0xfff4dc, way: [0.42, 0.22, -0.88], size: 0.034, isMoon: 0, stars: 0, clouds: 0.45, murk: 0.0024, lamps: 0.75, glow: 0},
};
const MOOD_LIST = [[0, "silver"], [AT.roof + 4, "silver"], [AT.verse2 - 1, "amber"], [AT.verse2 + 3, "amber"], [AT.pea - 0.6, "late"], [AT.pea - 0.01, "late"], [AT.pea, "violet"], [AT.verse3 + 4, "violet"], [AT.mangrove + 2, "night"], [AT.breath - 0.8, "night"], [AT.breath + 0.8, "hush"], [AT.solo - 0.3, "hush"], [AT.solo + 1.4, "night"], [AT.last - 0.01, "night"], [AT.last, "dawn"], [AT.lavender, "dawn"], [AT.rise, "clear"], [200, "clear"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once, forwards, in its scene
const MOVE_DICT = {
  rails: {clip: "him-rails", from: 0.1, to: 4.9},
  herNear: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY_WITH_WALL},
  sail: {clip: "eva-sail", from: 0.1, to: 4.9},
  hisNear: {clip: "him-near", from: 0.1, to: 4.9, ...NEAR_BODY_WITH_WALL},
  holdHer: {clip: "eva-hold", from: 0.1, to: 4.9},
  holdHim: {clip: "him-hold", from: 0.1, to: 4.9},
  soloHer: {clip: "eva-solo", from: 0.1, to: 8.2},
  soloHim: {clip: "him-solo", from: 0.1, to: 8.2},
  waveHer: {clip: "eva-wave", from: 0.1, to: 4.9},
  waveHim: {clip: "him-wave", from: 0.1, to: 4.9},
  swing: {clip: "him-swing", from: 0.1, to: 4.9},
  outHer: {clip: "eva-out", from: 0.1, to: 4.9},
  outHim: {clip: "him-out", from: 0.1, to: 4.9},
};

// The bed of flowers in which they dance: from when to when it stands
const BED_TIMES = [[AT.verse1 - 4, AT.roof + 1], [AT.verse2 - 5, AT.pea + 1], [AT.chorus1 - 5, AT.name + 1], [AT.verse3 - 5, AT.mangrove + 1], [AT.chorus2 - 5, AT.breath + 1], [AT.solo - 3, AT.above + 0.4], [AT.last - 5, AT.lavender + 1], [AT.out - 4, AT.rise + 1]];

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[8.7, AT.train, "h3-wheel"], [40.5, AT.verse2, "h3-hydrangea"], [51.0, AT.pea, "h3-threeseats"], [62.2, AT.chorus1, "h3-hand"], [73.0, AT.name, "h3-herface"], [86.2, 89.6, "h3-waver"], [94.0, AT.mangrove, "h3-hisface"], [99.6, 103.0, "h3-saltball"], [105.0, AT.chorus2, "h3-seedling"], [118.9, AT.solo, "h3-lamp"], [156.8, AT.out, "h3-lavender"]];

// The plants that are alive stand on small islands of moss in the shallow water between the dancers and the rails. `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-plume", aside: [-11.4, -8.0], z: -10.5, high: 14, long: 8, phase: 0.2, comes: 23.5, mirror: 0.5, moved: [{from: AT.solo, to: AT.above, aside: [-11.4, -11.8]}]},
  {clip: "h3-alone-salt", aside: [11.6, 8.2], z: -11.5, high: 14, long: 9, phase: 0.7, comes: 43.0, mirror: 0.5, moved: [{from: AT.chorus1, to: AT.name, aside: [11.6, 10.9]}, {from: AT.solo, to: AT.above, aside: [11.6, 12.8]}]},
];

const DANCERS = 2, TALL = 7.5, HIM = 0, HER = 1;
const BEFORE = 0.6;         // in a scene of two she stands this far before the middle and he behind it: nearly level, the one in front would change while the camera passes

// The parts that belong to the sea, the train and the plants: nobody dances in them
const DRAWN_LIST = [["water", 0, AT.train], ["train", AT.train, AT.verse1], ["roof", AT.roof, AT.verse2], ["pea", AT.pea, AT.chorus1], ["name", AT.name, AT.verse3], ["mangrove", AT.mangrove, AT.chorus2], ["breath", AT.breath, AT.solo], ["lavender", AT.lavender, AT.out], ["rise", AT.rise, AT.end + 9]];

// How far the first wagon has come along the rails: from, the place at that moment, and the units a second. Between two parts it is somewhere else, and nobody sees it jump
const RIDE_LIST = [[0, -330, 8], [AT.train, -138, 9.5], [AT.verse1, 52, 3.0], [AT.roof, 70, 5.0], [AT.verse2, 92, 3.0], [AT.pea, 90, 4.2], [AT.chorus1, 84, 3.0], [AT.name, 68, 2.4], [AT.verse3, 74, 3.0], [AT.mangrove, 150, 3.0], [AT.chorus2, 70, 3.2], [AT.solo, 68, 3.4], [AT.above, 184, 3.0], [AT.last, 76, 3.0], [AT.lavender, 20, 3.4], [AT.out, 30, 8.0]];

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly. With `rides` both are places on that wagon
const SHOT_LIST = [
  {from: 0, eye: [[-1.0, 2.6, -18.6], [-7.0, 1.9, -20.0]], aim: [[-20, -1.6, -24], [-50, 1.5, -31]], fov: 52},
  {from: AT.train, eye: [[-7, 3.0, -4], [-3, 4.2, -1]], aim: [[-56, 7.0, -34], [-34, 7.6, -26]], fov: 46},
  {from: AT.verse1, eye: [[6, 3.6, 24], [2, 4.0, 21]], aim: [[-0.8, 5.8, 0], [0, 5.8, 0]], fov: 50, back: 0.88, backWide: 0.92},
  {from: AT.roof, rides: 2, eye: [[-10.5, 17.6, 11.5], [-3.5, 16.4, 10.2]], aim: [[-2, 13.9, 0], [3.5, 14.0, 0]], fov: 46, isAimSharp: true, focus: [-6.0, -3.4], much: 0.022},
  {from: AT.verse2, near: [0.28, 0.02], much: 0.020},
  {from: AT.pea, rides: 2, eye: [[2.4, 8.4, 13.6], [7.6, 8.9, 11.0]], aim: [[0.4, 7.6, 3.4], [5.6, 8.2, 3.4]], fov: 40, isAimSharp: true, much: 0.026},
  {from: AT.chorus1, eye: [[-5, 3.4, 25], [4, 4.4, 23]], aim: [[0, 5.8, 0], [0, 6.2, -2]], fov: 52, back: 1.0, backWide: 0.92},
  {from: AT.name, eye: [[-5.5, 4.4, -2.0], [4.5, 5.2, -4.0]], aim: [[-1.0, 5.4, -18], [0.6, 5.2, -18]], fov: 46, back: 1.22},
  {from: AT.verse3, near: [-0.26, 0.02], much: 0.020},
  {from: AT.mangrove, eye: [[17, 3.4, 22], [21, 5.0, 16]], aim: [[33, 5.6, 0], [36, 7.8, -1]], fov: 50},
  {from: AT.chorus2, eye: [[4, 4.4, 23], [-3, 3.6, 21]], aim: [[0, 5.6, 0], [0, 5.8, 0]], fov: 50, back: 1.0, backWide: 0.94},
  {from: AT.breath, rides: 1, eye: [[-2.6, 8.8, 13.0], [-1.4, 9.3, 10.6]], aim: [[-1.2, 9.6, 3.8], [-1.2, 9.8, 3.8]], fov: 42},
  {from: AT.solo, to: AT.above, turn: [-0.10, 0.42], far: [22.5, 19], high: [3.8, 6.2], fov: 52, back: 1.0},      // from farther round on his side he would be the nearer one at first
  {from: AT.above},
  {from: AT.last, eye: [[-4.5, 3.4, 25], [3.5, 4.2, 23]], aim: [[0, 5.8, 0], [0, 6.2, -2]], fov: 52, back: 1.0, backWide: 0.92},
  {from: AT.lavender, eye: [[-15.5, 3.4, 13.0], [-18.6, 2.9, 10.4]], aim: [[-25.5, 1.9, 3.4], [-26.2, 1.9, 3.2]], fov: 42, isAimSharp: true, focus: [-5.4, -5.4], much: 0.026},
  {from: AT.out, eye: [[-1.5, 3.8, 25], [0.6, 4.6, 27]], aim: [[1.0, 6.4, -4], [4.0, 8.6, -8]], fov: 54},
  {from: AT.rise, eye: [[0.6, 4.6, 27], [0, 17, 40]], aim: [[8, 9, -14], [34, 26, -50]], fov: 54},
];

const BANK = {x: -27, z: 3.4, long: 10.5, wide: 7.0, turn: 0.25, high: 1.15};
// The two trees of the mangroves' own part, which stand in the way when the train climbs at the end, and a far one beside the bank
const GROVE_LIST = [[{x: 36, z: -1, high: 14, reach: 8.6, seed: 5}, {x: 50, z: 7, high: 12, reach: 7.4, seed: 11}], [{x: -58, z: -8, high: 12, reach: 7.6, seed: 23}]];

export async function buildSeawagon({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.10, glowRadius: 0.5, glowFrom: 0.92, tallWider: 1.45, contrast: 0.14, corner: 0.20, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "land" ? {} : await loadDances("seawagon", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 1});
  const motes = buildMotes(6000), plantLight = buildFlowerLight();
  motes.points.renderOrder = 7;

  // ---------- the train and its gardens ----------
  const train = buildTrain(air), {carried} = train;
  const onRoof = (number, wagon, most, first, room, findSpot) => {
    const list = [];
    for (let one = 0; one < most * 40 && list.length < most; one += 1) {
      const seed = one * 7 + first + wagon * 131 + number * 1009, {x, z, ...more} = findSpot(seed);
      if (list.some((other) => Math.hypot(other.own - x, other.z - z) < room)) continue;
      list.push({own: x, x: wagon * 100 + x, y: ROOF + 0.15 * (1 - (z / 3.6) ** 2), z, seed: hash(seed + 5), tone: hash(seed + 6), turn: TAU * hash(seed + 7), ...more});
    }

    return list;
  };
  const wagonList = Array.from({length: WAGONS}, (_, wagon) => wagon), early = (wagon) => (wagon === 2 ? AT.roof - 13 : -30);
  const hydrangeaOn = (wagon) => onRoof(1, wagon, 11, 100, 1.75, (one) => ({x: (hash(one) - 0.5) * 18.4, z: (hash(one + 1) - 0.5) * 5.6, size: 2.7 + 1.0 * hash(one + 2), way: early(wagon) + 7 * hash(one + 3), tone: clamp((wagon * 0.27) % 1 + (hash(one + 4) - 0.5) * 0.5)}));
  const nearHydrangeas = hydrangeaOn(2), farHydrangeas = wagonList.filter((wagon) => wagon !== 2).flatMap(hydrangeaOn);
  // sweet peas climb the posts on both sides; the trailing green hangs over the edge of the roof
  const POSTS = [-9.7, -4.85, 0, 4.85, 9.7], peaOn = (wagon) => [1, -1].flatMap((side) => POSTS.flatMap((x, post) => (hash(wagon * 17 + post * 5 + side) > (wagon === 2 ? 0.05 : 0.45) ? [{x: wagon * 100 + x, y: 5.65, z: side * 3.80, size: 5.0 + 0.6 * hash(wagon * 3 + post), turn: side > 0 ? 0 : Math.PI, way: wagon === 2 ? AT.pea - 13 + 5 * hash(post + 3) : -30, seed: hash(wagon * 31 + post * 7 + side), tone: hash(wagon * 13 + post * 3 + side + 2)}] : [])));
  const nearPeas = peaOn(2), farPeas = wagonList.filter((wagon) => wagon !== 2).flatMap(peaOn);
  const trailList = wagonList.flatMap((wagon) => [1, -1].flatMap((side) => Array.from({length: 13}, (_, number) => ({x: wagon * 100 - 9.4 + number * 1.55 + 0.5 * hash(number + wagon * 7), y: ROOF - 0.02, z: side * 3.70, size: 1.35 + 0.75 * hash(number * 3 + wagon + side), turn: side > 0 ? 0 : Math.PI, way: -20, seed: hash(number * 11 + wagon * 5 + side), tone: hash(number + wagon)}))));

  // ---------- the bank of sand and the mangroves ----------
  const bank = buildBank(air, BANK), lavenderList = [];
  for (let one = 0; one < 900 && lavenderList.length < 46; one += 1) {
    const way = TAU * hash(one * 7 + 3), far = Math.sqrt(hash(one * 7 + 4)) * 0.80, a = Math.cos(way) * far * BANK.long, b = Math.sin(way) * far * BANK.wide, x = BANK.x + a * Math.cos(BANK.turn) - b * Math.sin(BANK.turn), z = BANK.z + a * Math.sin(BANK.turn) + b * Math.cos(BANK.turn);
    if (bank.heightAt(x, z) < 0.30 || lavenderList.some((other) => Math.hypot(other.x - x, other.z - z) < 1.25)) continue;
    lavenderList.push({x, y: bank.heightAt(x, z) - 0.03, z, size: 2.7 + 1.1 * hash(one * 7 + 5), turn: TAU * hash(one * 7 + 6), way: AT.lavender - 14 + 7 * hash(one * 7 + 8), seed: hash(one * 7 + 9), tone: hash(one * 7 + 10)});
  }
  const groveList = GROVE_LIST.map((list) => buildMangroves(air, plantLight, list));
  const plantList = [["hydrangea", nearHydrangeas, {carried, opening: [3, 13]}], ["hydrangea", farHydrangeas, {carried, isFine: false}], ["sweetpea", nearPeas, {carried, opening: [3, 12]}], ["sweetpea", farPeas, {carried, isFine: false}], ["trail", trailList, {carried, isFine: false}], ["lavender", lavenderList, {}]]
    .map(([kind, list, more]) => ({...buildFlowers(air, kind, list, plantLight, more), pitchList: list.map(({seed}) => seed)}));
  const shoreList = [...bank.meshList, ...groveList[1].meshList, ...plantList.at(-1).meshList];
  const petals = buildPetals(air, 360);
  scene.add(buildSky(air), ...buildSea(air), ...bank.meshList, ...train.meshList, ...plantList.flatMap(({meshList}) => meshList), ...groveList.flatMap(({meshList}) => meshList), ...petals.meshList, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 13.0, tall: TALL, isGroundOpen: true, ringColours: [[0.42, 0.36, 0.24], [0.16, 0.36, 0.38]], seamColour: [1.0, 0.80, 0.56], sparkColour: [1.0, 0.82, 0.50], rim: 0.50, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: () => 0.15}));
  let facts = {};

  const bed = buildFlowerBed(scene, await loadBed("seawagon", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 26, livingList: LIVING_LIST}), {time: air.time, mirror: 0.4, living});

  // The light on the dancers and on the living plants: the sun or the moon lights one edge, the lamps of the train the back, and the sky lights from above
  function findLights(beat) {
    const {skyLow, skyTop, sunColour, sunWay, lamps} = air, part = ["r", "g", "b"], LAMP = [1.0, 0.62, 0.30], sunOn = (side) => 0.30 + 0.60 * clamp(side * sunWay.value.x * 1.5 + 0.4), one = (side) => part.map((name, place) => 0.17 + skyLow.value[name] * 0.40 + sunColour.value[name] * sunOn(side) * (0.8 + beat * 0.08) + LAMP[place] * lamps.value * 0.20);
    return {left: one(-1), right: one(1), top: part.map((name) => 0.18 + skyTop.value[name] * 0.45 + sunColour.value[name] * 0.10)};
  }

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back - 0.10 : 1);
    if (shot.from === AT.above) {
      // the eye rises until the rails below it are a spiral with both of them in its middle
      const up = smooth(0, 0.75, share), way = 0.5 - share * 0.7, far = mix(13.5, 3, up), high = mix(12.5, isTall ? 74 : 66, up);      // it begins over the water, inside the ring of wagons
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(3, 0, up), 0), fov: 54};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 6.0, 0), fov: shot.fov};
    }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft); eye.sub(aim).multiplyScalar(back).add(aim);
    // the tall frame shows less at its sides: at the end it follows the first wagons
    if (isTall && shot.from === AT.rise) aim.x += 16 * smooth(0, 0.7, share);
    if (shot.rides === undefined) return {eye, aim, fov: shot.fov, shot, soft};

    return {eye: train.placeOn(shot.rides, eye.x, eye.y, eye.z), aim: train.placeOn(shot.rides, aim.x, aim.y, aim.z), fov: shot.fov, shot, soft};
  }

  // ---------- the light of the hour and the ride ----------
  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color(), toSun = V();
  function setAir(t) {
    const [one, two, share] = moodAt(t), isHushed = t >= AT.breath && t < AT.solo;
    air.time.value = t;
    air.beat.value = beatAt(t);
    for (const name of ["skyTop", "skyLow", "cloudColour", "mistColour", "sunColour", "discColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    for (const name of ["stars", "clouds", "murk", "lamps", "glow", "isMoon"]) air[name].value = mix(one[name], two[name], share);
    air.discSize.value = mix(one.size, two.size, share);
    air.sunWay.value.set(...one.way).lerp(toSun.set(...two.way), share).normalize();
    air.wind.value = 0.7;

    // the train rolls, stands still in the breath, and at the end its way leaves the water
    const place = RIDE_LIST.findLastIndex(([from]) => t >= from), [from, start, pace] = RIDE_LIST[place], isSpiral = t >= AT.above && t < AT.last, climb = smooth(AT.out - 1, AT.rise + 3, t);
    const rolled = (now) => (now - from) * pace, stop = t >= AT.chorus2 && t < AT.solo ? smooth(AT.breath - 3, AT.breath + 0.6, t) : 0, head = start + (stop ? mix(rolled(t), rolled(AT.breath - 1.6), stop) : rolled(t));
    train.ride(head, {isSpiral, second: stop > 0.99 ? AT.breath : t, lift: (s) => { const past = Math.max(0, s - 22), bend = Math.min(past, 58); return t < AT.out ? 0 : climb * (0.0026 * bend ** 2 + 0.30 * (past - bend)); }});
    // the spiral lies where the bank and the trees stand
    for (const mesh of shoreList) mesh.visible = !isSpiral;
    for (const mesh of groveList[0].meshList) mesh.visible = !isSpiral && t < AT.out;
    air.pace.value = (0.35 + 0.08 * pace) * (1 - stop);
    const near = carried.wagonAt.value.reduce((best, at) => (Math.hypot(at.x, at.z + 21) < Math.hypot(best.x, best.z + 21) ? at : best));
    air.trainNear.value.set(isSpiral ? 0 : near.x, near.y, isSpiral ? 0 : near.z, isSpiral ? 0.45 : smooth(90, 40, Math.hypot(near.x, near.z + 21)));
    train.setName(smooth(AT.name + 0.3, AT.name + 1.8, t) * (1 - smooth(AT.verse3 - 0.5, AT.verse3 - 0.1, t)));
    // in the breath one lamp alone goes on burning, and flickers as it swings
    const ALONE = 8 + 3;
    train.setLevels(Array.from({length: LAMPS}, (_, number) => { const own = clamp(song.bandAt(t, number / (LAMPS - 1)) * 1.1), hushed = smooth(AT.breath - 0.6, AT.breath + 0.8, t) * (1 - smooth(AT.solo - 0.2, AT.solo + 1.6, t - number * 0.012)); return mix(own, number === ALONE ? 0.55 + 0.16 * Math.sin(t * 2.6) : -0.40, isHushed || t < AT.solo + 3 ? hushed : 0); }));

    plantLight.bloom.value = t;
    plantList.forEach(({setLevels, pitchList}) => setLevels(pitchList.map((pitch) => song.bandAt(t, pitch))));
    for (const {setLevels, spotList} of groveList) setLevels(spotList.map(({seed}) => song.bandAt(t, seed)));
    // petals blow from the roofs over both of them, in the solo and in the last chorus
    petals.set({second: t, much: Math.max(smooth(AT.solo + 1.0, AT.solo + 3.5, t) * (1 - smooth(AT.above - 0.6, AT.above, t)), smooth(AT.last + 0.5, AT.last + 3, t) * (1 - smooth(AT.lavender - 0.4, AT.lavender, t)))});
  }

  // Fine spray hangs in the sun; at night small lights rise out of the water beside the rails
  function drawAirLights(t) {
    const night = air.glow.value;
    for (let number = 0; number < 260; number += 1) {
      const y = 0.3 + ((hash(number + 642) * 9 + t * (0.08 + 0.16 * hash(number + 643))) % 9), x = ((hash(number + 640) * 60 + Math.sin(t * 0.4 + number) * 1.4 + t * 0.5) % 60) - 30, z = (hash(number + 641) - 0.60) * 46, edge = smooth(0.3, 1.2, y) * smooth(9.3, 6, y);
      motes.add(x, y, z, night > 0.3 ? 0.05 + 0.07 * hash(number + 644) ** 3 : -(0.022 + 0.035 * hash(number + 644) ** 3), mix(1.0, 0.36, night), mix(0.92, 0.95, night), mix(0.80, 0.92, night), (0.22 + 0.55 * night) * edge * (0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7)));
    }
    // the soft shine round the great lamp
    if (t < AT.above || t > AT.last) { const at = train.placeOn(0, 12.6, 6.9, 0), much = 0.25 + 0.55 * air.lamps.value; for (const [wide, strong] of [[5.0, 0.16], [2.4, 0.30]]) motes.add(at.x, at.y, at.z, wide, 1.0, 0.72, 0.38, strong * much); }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "water", films: covers, isDancing: false};
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    dreamStage.answerWater(t, {strength: drawn ? 0 : 0.8});
    if (drawn) facts.view = drawn[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    if (t < AT.above || t >= AT.last) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat, and the spiral of the train lies there
    let places;
    const dance = (number, move, seconds, more = {}, strength = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(number, {move, scene: seconds, ...more}, t), t, {strength});
    const both = (his, hers, seconds, apart, more = {}, strength = 0.8) => { const aside = apart * (isTall ? 0.78 : 1); places = [{x: -aside, z: -BEFORE}, {x: aside, z: BEFORE}]; dreamStage.answerWater(t, {strength: t >= AT.above && t < AT.last ? 0.25 : 0.8, places}); dance(HIM, his, seconds, {x: -aside, z: -BEFORE, ...more}, strength); dance(HER, hers, seconds, {x: aside, z: BEFORE, isTurned: true, ...more}, strength); };
    // the seconds are those in which the dance plays once. A dance that is longer than its scene goes on till the picture changes
    if (t < AT.roof) { facts.view = "him"; dance(HIM, "rails", [AT.verse1, AT.roof], {whole: smooth(AT.verse1 - 0.1, AT.verse1 + 1.4, t)}); }
    else if (t < AT.pea) { facts.view = "her"; dance(HER, "herNear", [AT.verse2, AT.pea], {}, 0.4); }
    else if (t < AT.name) { facts.view = "chorus"; both("swing", "sail", [AT.chorus1, 73.6], 3.3); }
    else if (t < AT.mangrove) { facts.view = "hisNear"; dance(HIM, "hisNear", [88.8, 95.5], {}, 0.4); }
    else if (t < AT.breath) { facts.view = "hold"; both("holdHim", "holdHer", [AT.chorus2, AT.breath], 2.5); }
    else if (t < AT.above) { facts.view = "solo"; both("soloHim", "soloHer", [AT.solo, AT.above], 3.0, {whole: smooth(AT.solo - 0.1, AT.solo + 1.0, t)}, 1.0); }
    else if (t < AT.last) { facts.view = "above"; }      // the spiral of the train alone: seen so steeply from above, dancers would look pressed flat
    else if (t < AT.lavender) { facts.view = "last"; both("waveHim", "waveHer", [AT.last, AT.lavender], 2.8); }
    else { facts.view = "out"; both("outHim", "outHer", [AT.out, AT.rise], 2.7, {whole: smooth(AT.out - 0.1, AT.out + 1.2, t) * (1 - smooth(AT.rise - 1.6, AT.rise - 0.1, t))}, 0.5); }
    if (t < AT.above + 2 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.28 + 0.20 * beatAt(t), dancers: places});
  }

  // The picture comes out of a pale haze and ends in the light of the morning
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {much: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(0.020, 0.030, 0.045, much); }"}));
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

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT), named: NAMED}), check: (t) => { draw(t); return facts; }};
}
