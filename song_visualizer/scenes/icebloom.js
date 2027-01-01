// Warm Hands, White Winter: a waterfall that froze in the middle of a word, and a frozen pool on which one dancer in red wool moves. Frost grows in feathers from her feet,
// flowers of clear ice open round her and glow from their hearts, light climbs up inside the fall, and at the end the first sun shines through it.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {readMood} from "../kit/desertbloom-land.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {BED_DICT} from "../kit/icebloom-bed.js";
import {buildArch, buildFlowers, buildIcicles, buildQuills} from "../kit/icebloom-flowers.js";
import {HAND_DICT} from "../kit/icebloom-hands.js";
import {buildHazel} from "../kit/icebloom-hazel.js";
import {buildWinterPlants} from "../kit/icebloom-plants.js";
import {SCENE_DICT} from "../kit/icebloom-scenes.js";
import {buildAir, buildFall, buildIce, buildSky, buildSnow, snowAt} from "../kit/icebloom-winter.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const TURN = Math.PI * 2;

// The song's own turns, from its sung lines and its loudness. Four slow beats are 3.25 seconds. Sung: "The waterfall stopped" 27.0, "I breathed on a branch" 40.9,
// "a little sun" 47.4, "Hold it till it glows" 58, "Every flower knows" 64.6 and 119.5, "Just be warm" 73.4, "Feathers of ice" 84.6, "opened up like a tiny hand" 97.8,
// the choruses 54.8, 109.5 and 157.4. The guitar comes at 132
const AT = {verse1: 7.9, drops: 17, fall: 26.4, near: 40.2, sun: 48.6, chorus1: 54.4, roses: 63.4, north: 69.6, breath: 76.4, feathers: 83.9, hazel: 97.2, chorus2: 108.9, thistles: 118.8, three: 124.6, solo: 133, wheel: 145.4, last: 157.2, out: 169.5, end: 176.8};

// The colours of the winter, one row for each mood
const MOODS = {
  night: {skyTop: [0x060d22], skyLow: [0x274a74], mistColour: [0x45688f], auroraColour: [0x3ce0a0], glow: 0.10, murk: 0.010, stars: 1, aurora: 0, sun: 0},
  white: {skyTop: [0x12306c], skyLow: [0x5a94d0], mistColour: [0x5f8fc4], auroraColour: [0x3ce0a0], glow: 0.85, murk: 0.006, stars: 0.3, aurora: 0, sun: 0},
  deep: {skyTop: [0x050a20], skyLow: [0x1b3e70], mistColour: [0x2f5684], auroraColour: [0x38d8c8], glow: 0.85, murk: 0.008, stars: 1, aurora: 0.45, sun: 0},
  north: {skyTop: [0x0a0828], skyLow: [0x2e2f6c], mistColour: [0x454a88], auroraColour: [0x46f0a4], glow: 0.80, murk: 0.008, stars: 1, aurora: 1.15, sun: 0},
  hush: {skyTop: [0x02050e], skyLow: [0x0c1a2e], mistColour: [0x12263c], auroraColour: [0x3ce0a0], glow: 0.10, murk: 0.012, stars: 0.6, aurora: 0, sun: 0},
  ember: {skyTop: [0x0c0a20], skyLow: [0x3c3660], mistColour: [0x5a4a70], auroraColour: [0xd070e0], glow: 1.25, murk: 0.008, stars: 1, aurora: 0.35, sun: 0},
  violet: {skyTop: [0x0d0626], skyLow: [0x43307a], mistColour: [0x5a4692], auroraColour: [0xb060ff], glow: 1.0, murk: 0.008, stars: 1, aurora: 1.1, sun: 0},
  gold: {skyTop: [0x2c4c84], skyLow: [0xb88470], mistColour: [0x9c7c7e], auroraColour: [0x3ce0a0], glow: 0.55, murk: 0.007, stars: 0, aurora: 0, sun: 0.6},
};
const MOOD_LIST = [[0, "night"], [AT.verse1, "night"], [AT.drops, "deep"], [AT.fall - 1, "deep"], [AT.fall + 4, "white"], [AT.near - 1, "white"], [AT.near + 4, "deep"], [AT.roses - 1, "deep"], [AT.roses + 5, "north"], [AT.breath - 1.5, "north"], [AT.breath + 1.2, "hush"], [AT.feathers - 1, "hush"], [AT.feathers + 5, "violet"], [AT.chorus2 - 1, "violet"], [AT.chorus2 + 4, "ember"], [AT.three - 1, "ember"], [AT.three + 4, "deep"], [AT.solo - 1, "deep"], [AT.solo + 3, "north"], [AT.wheel - 1, "north"], [AT.wheel + 3, "ember"], [AT.last - 1, "ember"], [AT.last + 3, "violet"], [AT.out - 2, "violet"], [AT.out + 3.5, "gold"], [200, "gold"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once, forwards, in its scene
const MOVE_DICT = {
  sway: {clip: "eva-sway", from: 0.1, to: 4.95},
  lift: {clip: "eva-lift", from: 0.1, to: 4.1},
  frost: {clip: "eva-frost", from: 0.6, to: 4.95},
  reach: {clip: "eva-reach", from: 0.1, to: 4.9, ...NEAR_BODY, edge: 14},      // her hands come near the clip's sides: a wide edge would fade them
  near: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY, edge: 14},
  breathe: {clip: "eva-breathe", from: 0.1, to: 4.55, ...NEAR_BODY, edge: 14},
  rest: {clip: "eva-solo", from: 3.2, to: 7.7},
  solo: {clip: "eva-solo", from: 0.1, to: 7.85},
};

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[4.4, 7.8, "h3-flake"], [23.6, 26.8, "h3-sleeve"], [36.8, 40.6, "h3-cups"], [47.0, 50.2, "h3-iceflower"], [61.8, 65.0, "h3-icicle"], [73.0, 76.6, "h3-tree", {heart: 0.43}], [80.6, 84.0, "h3-hands"], [88.6, 92.0, "h3-frost"], [97.4, 101.6, "h3-handflower", {heart: 0.45}], [106.9, 110.1, "h3-branch"], [123.0, 126.2, "h3-face"],
  [155.4, 158.6, "h3-feet"], [166.4, 170.2, "h3-hood", {heart: 0.36}]];

// The plants that are alive stand in the snow behind the frozen pool. `aside`: how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  // `to`: after 1.4 s the cups lean out of their clip, which would cut them off straight
  {clip: "h3-alone-cups", aside: [-10.6, -5.9], z: -11.5, high: 10.5, to: 1.4, long: 4, phase: 0.1, comes: 27,
    moved: [{from: AT.three, to: AT.solo - 1, aside: [-11.4, -20]}, {from: AT.solo - 1, to: AT.wheel, aside: [-10.6, -20]}]},
  // `from`, `to` and `foot`: only between these seconds the part of its moss that the clip's sides cut lies in the snow
  {clip: "h3-alone-tree", aside: [11.4, 6.6], z: -11.5, high: 12.5, from: 1.25, to: 2.9, long: 6, foot: 0.042, phase: 0.45, comes: 38,
    moved: [{from: AT.chorus2, to: AT.thistles, aside: [11.4, 20]}, {from: AT.three, to: AT.solo - 1, aside: [11.4, 20]}, {from: AT.solo - 1, to: AT.wheel, aside: [11.4, 12.0]}]},
  // its moss is as wide as the clip, so only the tips of it look out of the snow; after 1.25 s the fur touches the clip's side. In a tall picture it has the tree's place for one chorus
  {clip: "h3-alone-hood", aside: [17.6, 20], z: -9.5, high: 11.5, to: 1.25, long: 5, foot: 0.135, phase: 0.7, comes: 84,
    moved: [{from: AT.chorus2, to: AT.thistles, aside: [17.6, 6.4]}, {from: AT.three, to: AT.wheel, aside: [30, 30]}]},
];

// The bed of flowers in which she dances on the frozen pool: from when to when it stands. The cold of the quiet part takes it, and the feathers of frost bring it back
const BED_TIMES = [[5, AT.breath - 1.2], [AT.feathers - 3, AT.wheel + 0.6], [AT.last - 6, 999]];

// Where the three of her stand, and how late each one dances: near enough to each other that the flowers stand round all of them
const THREE_LIST = [[-4.9, -3.2, 1], [4.9, -3.9, 2], [0, 1.6, 0]], THREE_TALL = 0.84;

const PETALS = 8, DANCERS = PETALS + 1, TALL = 7.5, PITCHES = 64;

// The parts that belong to a plant alone: she is not in them
const PLANT_LIST = [["drops", AT.drops, AT.fall], ["roses", AT.roses, AT.north], ["hazel", AT.hazel, AT.chorus2], ["thistles", AT.thistles, AT.three]];
const HAZEL = {x: -16.5, z: -7.5};

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[-6, 7, 27], [-1, 4, 23]], aim: [[0, 13, -24], [0, 7, -16]], fov: 50},
  {from: AT.verse1, eye: [[10, 3.4, 20], [3, 3.6, 16]], aim: [[0, 4.6, -2], [0, 3.8, 0]], fov: 44, back: 0.95},
  {from: AT.drops, eye: [[8.5, 2.3, 7.5], [10.6, 1.8, 4.4]], aim: [[16.5, 1.7, -1], [16.8, 1.7, -1.4]], aimTall: [[17.7, 1.8, 0.1], [17.8, 1.9, -0.3]], fov: 40, focus: [8.0, 4.4], much: 0.030},
  {from: AT.fall, eye: [[-15, 6, 15], [-6, 5, 19]], aim: [[0, 4.8, -3], [0, 5.4, -3]], fov: 48, back: 0.95},
  {from: AT.near, near: [-0.38, -0.04], closeTall: 1.10, much: 0.020},
  {from: AT.sun, near: [0.40, 0.04], closeTall: 1.10, much: 0.020},
  {from: AT.chorus1, eye: [[12, 10, 12], [2, 13, 13]], aim: [[0, 2.0, 0], [0, 1.4, 0]], fov: 46, back: 0.85},
  {from: AT.roses, eye: [[-6.0, 2.7, 8.5], [-9.4, 2.5, 6.0]], aim: [[-16.2, 2.2, 1.5], [-16.4, 2.3, 1.6]], fov: 42, focus: [8.4, 4.8], much: 0.030},
  {from: AT.north, near: [-0.34, 0.02], closeTall: 1.24, much: 0.020},
  {from: AT.breath, eye: [[0, 3, 22], [0, 3, 20]], aim: [[0, 3.6, 0], [0, 3.6, 0]], fov: 44},
  {from: AT.feathers, eye: [[-5, 3.4, 18], [4, 4.6, 17]], aim: [[0, 5.4, 0], [0, 5.6, 0]], fov: 48, back: 0.95},
  {from: AT.hazel, eye: [[-2.5, 2.4, 6.0], [-7.4, 5.2, 1.4]], aim: [[-15.4, 5.0, -7.5], [-15.8, 5.7, -7.5]], fov: 50, focus: [16, 10], much: 0.030},
  {from: AT.chorus2, eye: [[6, 3.4, 20], [-3, 3.6, 24]], aim: [[0, 5.2, -3], [0, 9.0, -8]], fov: 54},
  {from: AT.thistles, eye: [[8.4, 3.1, -1.6], [10.2, 2.9, -4.0]], aim: [[13.0, 3.0, -11.6], [14.1, 3.1, -11.6]], fov: 42, focus: [8.5, 5.6], much: 0.030},
  {from: AT.three, eye: [[4, 3.2, 21], [-3, 3.8, 19]], aim: [[0, 4.6, -2], [0, 4.8, -2]], fov: 48, back: 1.1, backWide: 0.82},
  {from: AT.solo - 1, to: AT.wheel, turn: [0.58, -0.58], far: [17.5, 15.4], high: [3.0, 5.2], fov: 48, back: 0.8},
  {from: AT.wheel},
  {from: AT.last, near: [0.34, -0.02], closeTall: 1.24, much: 0.020},
  {from: AT.out, eye: [[-3, 3.4, 21], [-1, 3.6, 18]], aim: [[1.5, 5.4, -8], [3.0, 6.0, -10]], fov: 46},
];

export async function buildIcebloom({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.38, glowRadius: 0.65, glowFrom: 0.90, tallWider: 1.45, contrast: 0.10, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "winter" ? {} : await loadDances("icebloom", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 2});
  const motes = buildMotes(16000), ice = buildIce(air, PETALS), fall = buildFall(air, isTall ? [1, 22, 5.4] : [5.2, 5.6, 5]), arch = buildArch(air), quills = buildQuills(air);
  motes.points.renderOrder = 5;

  // ---------- snowdrops on the right bank, winter roses on the left one, thistles behind the snowdrops, and the witch hazel at the back on the left ----------
  const plantLight = buildFlowerLight(), standList = [{...HAZEL, room: 3.4}], addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < 900 && list.length < most; number += 1) {
      const {x, z, ...more} = findSpot(number * 7 + first), far = Math.hypot(x, z);
      if (far < 15.2 || standList.some((one) => Math.hypot(one.x - x, one.z - z) < Math.max(room, one.room))) continue;
      list.push({x, y: snowAt(x, z) - 0.06, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
      standList.push({x, z, room});
    }
    return list;
  };
  const faceTo = (x, z, toX, toZ) => Math.atan2(-(toX - x), toZ - z);
  const dropList = addPatch(40, 3000, 0.95, (number) => { const x = 14.2 + 6.5 * hash(number), z = -5 + 10 * hash(number + 1); return {x, z, size: 1.9 + 1.0 * hash(number + 2), turn: hash(number + 3) * TURN, way: AT.drops - 12 + 6 * hash(number + 4)}; });
  const roseList = addPatch(17, 5000, 1.75, (number) => { const x = -14.2 - 6.5 * hash(number), z = -2.5 + 9.5 * hash(number + 1); return {x, z, size: 2.8 + 1.2 * hash(number + 2), turn: faceTo(x, z, -6, 9) + 0.9 * (hash(number + 3) - 0.5), way: AT.roses - 12 + 7 * hash(number + 4)}; });
  const thistleList = addPatch(20, 7000, 1.6, (number) => { const x = 12.6 + 7.5 * hash(number), z = -14.5 + 8.5 * hash(number + 1); return {x, z, size: 3.4 + 1.6 * hash(number + 2), turn: faceTo(x, z, 9, 0) + 0.9 * (hash(number + 3) - 0.5), way: AT.thistles - 12 + 6 * hash(number + 4)}; });
  const plantList = [["snowdrop", dropList, [0xcfe6ff, 0xe6dcff]], ["winterrose", roseList, [0x5c2f86, 0x8a6ac0]], ["thistle", thistleList, [0x3558d8, 0x9a8cf0]]].map(([kind, list, tones]) => ({...buildWinterPlants(air, kind, list, plantLight, {tones}), pitchList: list.map(({seed}) => seed)}));
  const hazel = buildHazel(air, plantLight, {...HAZEL, y: snowAt(HAZEL.x, HAZEL.z), turn: 0.4, high: 7.6, opens: [AT.hazel - 7, 8]});
  plantList.push({...hazel, pitchList: hazel.spotList.map(({seed}) => seed)});

  // Flowers of ice stand in the snow round the pool, in groups. Before the pool they are low, or they would cover her
  const flowerList = [];
  for (let number = 0; flowerList.length < 330 && number < 5000; number += 1) {
    const group = Math.floor(hash(number + 3) * 46), middle = hash(group + 300) * TURN, way = middle + (hash(number + 400) - 0.5) * 0.30, far = 14.8 + 8.5 * hash(group + 350) ** 1.2 + (hash(number + 900) - 0.5) * 4.2, x = Math.sin(way) * far, z = Math.cos(way) * far, isFront = z > 3;
    if (far < 14.9 || far > 25 || (isFront && Math.abs(x) < 15 && far > 18)) continue;
    const wide = (isFront ? 0.55 : 0.85) + (isFront ? 0.45 : 1.75) * hash(number + 70) ** 2;
    if (flowerList.some((one) => Math.hypot(one.x - x, one.z - z) < (one.size + wide) * 0.62) || standList.some((one) => Math.hypot(one.x - x, one.z - z) < one.room + wide * 0.8)) continue;
    flowerList.push({x, y: snowAt(x, z) - 0.12, z, size: wide, turn: hash(number + 80) * TURN, seed: hash(number + 61), far});
  }
  const flowers = buildFlowers(air, flowerList);
  // the first 64 sound, one for each pitch; the others hang round them in bunches. `muchAt`: two long curtains with short ice between them, since an even row looks like teeth
  const muchAt = (share) => 0.16 + 0.95 * Math.exp(-(((share - 0.27) / 0.085) ** 2)) + 0.80 * Math.exp(-(((share - 0.72) / 0.11) ** 2)) + 0.35 * Math.exp(-(((share - 0.50) / 0.03) ** 2));
  const icicleList = Array.from({length: 330}, (_, number) => {
    const isLoud = number < PITCHES, near = 0.10 + 0.80 * (isLoud ? (number + 0.9 * (hash(number + 11) - 0.5)) / 63 : hash(number * 3 + 400)), share = Math.min(0.90, Math.max(0.10, near + 0.018 * Math.sin(near * 47))), much = muchAt(share), one = hash(number + 5);
    const long = isLoud ? 1.1 + much * (1.6 + 4.6 * one ** 1.6) : 0.7 + much * (0.5 + 3.0 * one ** 2.4), wide = (isLoud ? 0.11 : 0.05) + long * (0.030 + 0.018 * hash(number + 6)), at = arch.hangAt(share, 0.9 * (hash(number + 9) - 0.5), 0.2 + 1.6 * wide);
    return {x: at.x, y: at.y, z: at.z, long, wide, seed: hash(number + 3)};
  });
  const icicles = buildIcicles(air, icicleList);
  scene.add(buildSky(air), ...fall.meshList, buildSnow(air), ice.mesh, ...arch.meshList, ...icicles.meshList, ...flowers.meshList, ...plantList.flatMap(({meshList}) => meshList), ...quills.meshList, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 13.2, tall: TALL, isGroundOpen: true, ringColours: [[1.0, 0.80, 0.50], [0.42, 0.66, 0.95]], seamColour: [0.55, 0.66, 0.80], sparkColour: [1.0, 0.84, 0.52], rim: 0.6, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: snowAt}));

  const bed = buildFlowerBed(scene, await loadBed("icebloom", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 8, livingList: LIVING_LIST}), {time: air.time, mirror: 0.3});

  // The colours that fall on her and on the living plants from the left, the right and above
  function findLights(beat) {
    const low = air.skyLow.value, sun = air.sun.value, warm = 0.25 + 0.7 * air.glow.value;
    return {left: [low.r * 1.3 + 0.10, low.g * 1.3 + 0.12, low.b * 1.3 + 0.16], right: [(0.95 + beat * 0.28) * warm + sun * 0.3, (0.62 + beat * 0.16) * warm + sun * 0.2, 0.30 * warm + sun * 0.1], top: [low.r * 0.8 + 0.12 + sun * 0.4, low.g * 0.8 + 0.14 + sun * 0.3, low.b * 0.8 + 0.18]};
  }
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back + 0.2 : 1);
    if (shot.from === AT.wheel) {
      const up = smooth(0, 0.42, share), way = -0.2 + share * 0.9, far = mix(18, 23, up) * (isTall ? 1.1 : 1), high = mix(4, 16.5, up) * (isTall ? 1.12 : 1);      // no steeper: she is filmed from the front, and from straight above she would look pressed flat
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(3.6, 0.8, up), 0), fov: mix(52, 46, up)};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near, close: isTall ? shot.closeTall : 1}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 4.3, 0), fov: shot.fov};
    }
    const aimList = isTall && shot.aimTall ? shot.aimTall : shot.aim, aim = V(...aimList[0]).lerp(V(...aimList[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  // One step further on each slow beat
  const stepAt = (t, from, to, far = 1) => far * clamp((countAt(t) - countAt(from)) / (countAt(to) - countAt(from)));
  function setAir(t) {
    const mood = readMood(MOODS, MOOD_LIST, t);
    for (const [name, value] of Object.entries(mood)) { if (air[name].value?.isColor) air[name].value.copy(value); else air[name].value = value; }
    air.time.value = t;
    air.beat.value = beatAt(t);
    ice.uniforms.frost.value = t < AT.breath + 1 ? stepAt(t, AT.verse1, AT.fall + 6) : t < AT.feathers ? 0.16 : 0.16 + 0.84 * stepAt(t, AT.feathers, AT.feathers + 12);
    ice.uniforms.flower.value = smooth(AT.wheel + 1, AT.wheel + 7, t) * (1 - smooth(AT.last - 1.2, AT.last + 0.3, t));
    // the light climbs inside the fall in the second chorus, and stays till the end
    fall.climb.value = stepAt(t, AT.chorus2 + 0.5, AT.thistles - 0.5, 58);
    fall.name.value = smooth(AT.out + 0.6, AT.out + 3.0, t);
    quills.grow.value = t < AT.feathers - 0.5 ? 0 : stepAt(t, AT.feathers - 0.5, AT.feathers + 9);
    quills.gone.value = smooth(AT.chorus2 - 3.5, AT.chorus2 - 0.5, t);
    for (const mesh of quills.meshList) mesh.visible = quills.grow.value > 0 && quills.gone.value < 1;
    icicles.set((number) => number < PITCHES ? song.bandAt(t, number / 63) * smooth(2, 8, t) : 0);
    plantLight.bloom.value = t;
    plantLight.lit.value = 1 - 0.7 * smooth(AT.out - 1, AT.out + 4, t);
    for (const {setLevels, pitchList} of plantList) setLevels(pitchList.map((pitch) => song.bandAt(t, pitch)));
    const opens = stepAt(t, AT.verse1 + 2, AT.near + 8, 26), warms = stepAt(t, AT.near, AT.roses, 30), hush = smooth(AT.breath - 0.8, AT.breath + 1, t) * (1 - smooth(AT.feathers, AT.feathers + 6, t));
    flowers.set(({far, seed}, number) => ({open: smooth(0, 6, opens - (far - 14.5) * 1.4 - seed * 7) * (0.90 + 0.10 * Math.sin(t * 0.7 + seed * 40)),
      warm: smooth(0, 5, warms - (far - 14.5) * 1.6 - seed * 8) * (0.72 + 0.28 * Math.sin(t * 0.8 + seed * 50)) * (number === 7 ? 1 : 1 - hush) * (0.35 + 0.75 * Math.min(1.2, air.glow.value))}));
  }

  // Snow that falls slowly in large flakes, and warm dust round the flowers
  function drawAirLights(t) {
    const low = air.skyLow.value, sun = air.sun.value, warm = air.warmColour.value, falls = t < AT.breath + 1 || t > AT.feathers ? 1 : 0.35;
    for (let number = 0; number < 1500; number += 1) {
      const y = 26 - ((hash(number + 642) * 26 + t * (0.55 + 0.7 * hash(number + 643))) % 26), x = (hash(number + 640) - 0.5) * 62 + Math.sin(t * 0.45 + number) * 0.9, z = (hash(number + 641) - 0.55) * 56 + Math.cos(t * 0.38 + number * 1.3) * 0.7;
      motes.add(x, y, z, -(0.030 + 0.045 * hash(number + 644)), 0.55 + low.r * 0.6 + sun * 0.4, 0.66 + low.g * 0.5 + sun * 0.2, 0.86 + low.b * 0.3, 0.62 * falls * smooth(0, 1, y));
    }
    for (const [number, {x, y, z, size: wide, seed}] of flowerList.entries()) {
      if (number % 2) continue;
      const rise = (t * 0.35 + seed * 9) % 3.2;
      motes.add(x + Math.sin(t * 0.6 + seed * 20) * 0.4, y + wide * 1.5 + rise, z, -0.028, warm.r, warm.g, warm.b, air.glow.value * 0.55 * smooth(AT.near, AT.chorus1, t) * smooth(0, 0.5, rise) * (1 - smooth(2, 3.2, rise)));
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "winter", films: covers};
    dreamStage.answerWater(t, {strength: t < 7 ? 0.12 : t >= AT.wheel + 3 && t < AT.last ? 0.22 : 0.42});
    const plant = PLANT_LIST.find(([, from, to]) => t >= from && t < to);
    if (plant) facts.view = plant[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || plant || study === "winter") return;
    if (t < AT.wheel + 2.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.9, glow: 0.35 + 0.25 * beatAt(t),
      dancers: t >= AT.three && t < AT.solo - 1 ? THREE_LIST.map(([aside, z]) => ({x: aside * (isTall ? THREE_TALL : 1), z})) : t < AT.out - 1 || isTall ? undefined : [{x: -3.0, z: 0}, {x: 5.2, z: -22, room: 2.9, above: 5.2}]});     // the name on the ice stays in sight
    if (t < 7) return;
    // from high above they would look flat: they are there only while the eye is near the ground
    if (t < AT.chorus1 || (t >= AT.north && t < AT.wheel) || t >= AT.last) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 0.6 + 0.4 * clamp(air.glow.value), rim: 0.4});
    // `seconds`: from when to when the dance plays once. A close view stands where one ends and another begins; a dance that is longer than its scene goes on till the picture changes
    const dance = (move, seconds, more = {}, spark = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(0, {move, scene: seconds, ...more}, t), t, {strength: spark});
    if (t < AT.fall) { facts.view = "first"; dance("lift", [7, AT.drops], {body: mix(0.3, 0.95, smooth(AT.verse1, AT.verse1 + 6, t)), whole: smooth(7, 9.5, t)}, 0.4); }
    else if (t < AT.near) { facts.view = "fall"; dance("frost", [AT.fall, 37.4]); }
    else if (t < AT.chorus1) { facts.view = "near"; if (t < 48.6) dance("breathe", [AT.near, 48]); else dance("near", [49.4, 58]); }
    else if (t < AT.north) { facts.view = "chorus"; dance("sway", [AT.chorus1, 62.4]); }
    else if (t < AT.breath) { facts.view = "north"; dance("reach", [AT.north, 78]); }
    else if (t < AT.feathers) { facts.view = "hush"; dance("rest", [AT.breath, 85], {body: 0.5}, 0.2); }
    else if (t < AT.chorus2) { facts.view = "quills"; if (t < 90.3) dance("frost", [AT.feathers, 92]); else dance("lift", [91.4, 99]); }
    else if (t < AT.three) { facts.view = "climb"; dance("sway", [AT.chorus2, AT.thistles]); }
    else if (t < AT.solo - 1) {
      facts.view = "three";
      THREE_LIST.forEach(([aside, z, late], number) => {
        const seen = dreamStage.showDancer(number, {move: "frost", scene: [AT.three + late * 0.8 - 0.8, AT.solo + late * 0.8 + 1], x: aside * (isTall ? THREE_TALL : 1), z, isTurned: number === 1, order: 3 + number * 0.1, body: 1 - late * 0.12}, t);
        dreamStage.trailSparks(seen, t, {strength: 0.7});
      });
    } else if (t < AT.wheel) {
      facts.view = "solo";
      dance("solo", [AT.solo - 1, AT.wheel], {}, 1.1);
    } else if (t < AT.last) {
      // one of her in each petal of the giant flower of frost, and one in its middle
      facts.view = "wheel";
      const eye = camera.position, here = smooth(4.5, 7, t - AT.wheel) * (1 - smooth(AT.last - 1.4, AT.last - 0.3, t));
      Array.from({length: PETALS}, (_, number) => { const way = (number + 0.5) / PETALS * TURN; return {number, x: Math.sin(way) * 8.2, z: Math.cos(way) * 8.2}; })
        .sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z))
        .forEach(({number, x, z}, order) => dreamStage.showDancer(order + 1, {move: number % 2 ? "lift" : "frost", scene: [AT.wheel + 3 + number * 0.25, AT.last + number * 0.25], x, z, metres: 5.0, mirror: 0.15, whole: here, isTurned: number % 4 > 1, order: 3 + order * 0.05}, t));
      dance("sway", [AT.wheel, AT.last], {order: 3.6, metres: mix(TALL, 5.6, smooth(1, 6, t - AT.wheel)), mirror: mix(0.8, 0.2, smooth(1, 6, t - AT.wheel))}, 0.5);
    } else if (t < AT.out) { facts.view = "last"; dance("near", [AT.last, 167.5]); }
    else { facts.view = "out"; dance("rest", [AT.out, 180], {x: isTall ? -0.8 : -3.0, z: isTall ? -1 : 0}, 0.4); }
  }

  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {dark: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float dark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, dark); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    const {eye, aim, fov, shot = {}, soft = 0} = t >= AT.verse1 && t < AT.out ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.dark.value = Math.max(1 - smooth(0, 1.2, t), smooth(AT.end, AT.end + 3, t));
    veil.visible = veil.material.uniforms.dark.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
