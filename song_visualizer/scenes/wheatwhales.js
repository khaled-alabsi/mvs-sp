// Whales Over the Wheat: whales as large as hills swim slowly through the summer sky over a field, and where their shadow lies the wheat turns into a sea. She dances in a flooded cart
// track between the ears. In the solo a whale dives into the field and the ears splash up; at the end the poppies shut, the first stars come, and one whale swims home.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, findHeadPlaces, placeLivingPlants} from "../kit/living-plants.js";
import {BED_DICT} from "../kit/wheatwhales-bed.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";
import {HAND_DICT} from "../kit/wheatwhales-hands.js";
import {WHALES, WHEAT, buildAir, buildBankGrass, buildField, buildSky, buildTrack, buildWheat, fieldAt, sowWheat, trackHalf, trackMid} from "../kit/wheatwhales-land.js";
import {buildOak} from "../kit/wheatwhales-oak.js";
import {buildFlowers} from "../kit/wheatwhales-plants.js";
import {SCENE_DICT} from "../kit/wheatwhales-scenes.js";
import {buildWhales} from "../kit/wheatwhales-whales.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const TURN = Math.PI * 2;

// The song's own turns, from the moments its lines are sung. A slow beat is 0.70 seconds, four of them 2.79. It is most quiet from 39 to 45; the guitar plays alone from 122.7 to 144.7
const AT = {first: 10.93, verse1: 23.87, shadow: 34.0, breath: 40.9, chorus1: 45.2, corn: 57.68, play: 68.46, verse2: 79.55, eye: 90.27, chorus2: 101.33, oak: 112.03, solo: 122.69, dive: 128.3, wheel: 133.36, last: 144.71, school: 153.6, dusk: 161.4, out: 169.8, end: 179.4};

const MOODS = {
  dawn: {skyTop: 0x4a62b4, skyLow: 0xf6bca4, mistColour: 0xe8b8b0, cloudColour: 0xffdccc, sunColour: 0xffc490, sun: 1.02, clouds: 0.22, stars: 0.15, wind: 0.6, way: [0.30, 0.40, -0.86]},
  amber: {skyTop: 0x2f62a8, skyLow: 0xf6d898, mistColour: 0xeccc8c, cloudColour: 0xfff0cc, sunColour: 0xffdc90, sun: 1.14, clouds: 0.20, stars: 0, wind: 0.7, way: [0.02, 0.56, -0.82]},
  indigo: {skyTop: 0x101f6c, skyLow: 0x7a88e4, mistColour: 0x7c80c8, cloudColour: 0xa4a8f0, sunColour: 0xffdca0, sun: 1.24, clouds: 0.26, stars: 0.35, wind: 1.1, way: [-0.12, 0.60, -0.78]},
  noon: {skyTop: 0x2f78cc, skyLow: 0xc4e0ee, mistColour: 0xe6e0c4, cloudColour: 0xffffff, sunColour: 0xfff0c8, sun: 1.08, clouds: 0.16, stars: 0, wind: 1.0, way: [0.30, 0.72, -0.62]},
  blue: {skyTop: 0x1450b4, skyLow: 0x8cc4ec, mistColour: 0xc4d4d8, cloudColour: 0xffffff, sunColour: 0xfff2d4, sun: 1.12, clouds: 0.10, stars: 0, wind: 0.8, way: [0.16, 0.76, -0.62]},
  thunder: {skyTop: 0x1f4a4c, skyLow: 0x8fb096, mistColour: 0x90a890, cloudColour: 0xb8c8b4, sunColour: 0xffe49a, sun: 1.02, clouds: 0.66, stars: 0, wind: 1.7, way: [-0.34, 0.60, -0.72]},
  gold: {skyTop: 0x3a64a8, skyLow: 0xf4c890, mistColour: 0xf0c48c, cloudColour: 0xffdcb4, sunColour: 0xffc070, sun: 1.16, clouds: 0.18, stars: 0, wind: 0.8, way: [-0.26, 0.40, -0.88]},
  rose: {skyTop: 0x2a3c80, skyLow: 0xd6a0b0, mistColour: 0xc49cb0, cloudColour: 0xeeb8b8, sunColour: 0xffbfa0, sun: 0.92, clouds: 0.16, stars: 0.45, wind: 0.45, way: [-0.30, 0.20, -0.93]},
  night: {skyTop: 0x101c4c, skyLow: 0x6a5a90, mistColour: 0x665a8a, cloudColour: 0x8478a8, sunColour: 0xb89cb4, sun: 0.66, clouds: 0.10, stars: 1.0, wind: 0.3, way: [-0.30, 0.20, -0.93]},
};
const MOOD_LIST = [[0, "dawn"], [AT.first + 3, "dawn"], [AT.verse1 + 4, "noon"], [AT.breath, "noon"], [AT.chorus1, "blue"], [AT.play, "blue"], [AT.verse2, "amber"], [AT.eye - 4, "amber"], [AT.eye + 1, "indigo"], [AT.oak - 3, "indigo"], [AT.oak + 3, "thunder"], [AT.wheel - 1.5, "thunder"], [AT.wheel + 1.5, "blue"], [AT.last - 2, "blue"], [AT.last + 1, "gold"], [AT.school + 2, "gold"], [AT.dusk, "rose"], [AT.out - 1, "rose"], [AT.end - 4, "night"], [200, "night"]];

// The moves: the seconds of a clip in which one begins and ends, and how many slow beats it lasts
const MOVE_DICT = {
  field: {clip: "eva-field", from: 0.3, to: 4.9, edge: 45},       // her skirt touches the clip's side for a moment: it goes over into air there
  sway: {clip: "eva-sway", from: 0.7, to: 5.0},                  // before it she stands nearly still
  calf: {clip: "eva-calf", from: 0.35, to: 4.3},                 // before and after it she stands nearly still
  circle: {clip: "zuri-circle", from: 0.85, to: 5.0},             // before it she stands still
  step: {clip: "zuri-step", from: 0.6, to: 5.0},
  shoulders: {clip: "zuri-shoulders", from: 0.65, to: 4.75},       // before and after it she stands still
  open: {clip: "zuri-open", from: 0.75, to: 4.9},                 // a deep bow, then both hands on her chest and a smile
  hips: {clip: "makena-hips", from: 0.65, to: 5.0},               // before it she stands still
  look: {clip: "eva-look", from: 0.6, to: 4.5, ...NEAR_BODY, high: 5.7, foot: NEAR_BODY.foot * NEAR_BODY.high / 5.7, edge: 40},   // filmed with more wall round her: she lifts her skirt and smiles at the end, after which the skirt touches the clip's side
  near: {clip: "eva-near", from: 1.7, to: 4.35, ...NEAR_BODY},   // before it she turns round with her back to us. It ends with her smile
  solo: {clip: "eva-solo", from: 1.2, to: 6.5},                   // before and after it she stands with her arms straight out
};

// The bed of flowers in which she dances: from when to when it stands
const BED_TIMES = [[AT.first - 4, AT.oak + 2], [AT.solo - 5, AT.wheel + 1.5], [AT.last - 4, 999]];

// Where the two women stand when they dance together, and what each one dances: near enough to each other that the flowers stand round both
const PAIR_LIST = [[-2.8, -0.4, "open"], [2.8, 0.4, "hips"]], PAIR_TALL = 0.78;

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[6.4, 9.8, "h3-ear", {heart: 0.56, bright: 1.1, colour: [0.68, 0.42, 0.66], light: [1.0, 0.72, 0.68], much: 0.85, spared: 1}], [29.8, AT.shadow, "h3-secret", {heart: 0.535}], [37.8, 41.2, "h3-strawbells"], [52.6, 55.8, "h3-hand", {heart: 0.52, bright: 1.3}], [65.0, AT.play, "h3-bee", {heart: [0.66, 0.60]}], [86.8, AT.eye, "h3-face", {heart: 0.49, bright: 1.35}], [97.2, AT.chorus2, "h3-moonthistle"], [119.3, AT.solo, "h3-acorn", {heart: 0.68, part: [0.04, 0.78], colour: [0.22, 0.46, 0.46], light: [0.70, 0.86, 0.76], much: 0.85, spared: 1}], [166.4, AT.out, "h3-poppy", {part: [0.94, 0.06], bright: 1.1, colour: [0.60, 0.42, 0.66], light: [1.0, 0.74, 0.76], much: 0.85, spared: 1}]];

// The plants that are alive stand in the wheat behind her, one on each bank. `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-ear", aside: [-10.4, -6.2], z: -10.5, high: 20, long: 8, phase: 0.2, comes: 12.5, moved: [{from: AT.verse1, to: AT.shadow, aside: [-10.4, -13]}, {from: AT.verse2, to: AT.eye, aside: [-10.4, -13]}, {from: AT.last, to: AT.school, aside: [-10.4, -10.4]}]},
  {clip: "h3-alone-thistle", aside: [10.8, 6.6], z: -11.5, high: 19, long: 9, phase: 0.65, comes: 46.5, moved: [{from: AT.verse2, to: AT.eye, aside: [10.8, 13]}, {from: AT.last, to: AT.school, aside: [10.8, 9.1]}]},
];

const DANCERS = 3, TALL = 7.5, PITCHES = 64;

// The parts that belong to the wheat, the whales and the plants: she is not in them
const DRAWN_LIST = [["wheat", 0, AT.first], ["shadow", AT.shadow, AT.breath], ["breath", AT.breath, AT.chorus1], ["cornflowers", AT.corn, AT.play], ["eye", AT.eye, AT.chorus2], ["oak", AT.oak, AT.solo], ["school", AT.school, AT.dusk], ["poppies", AT.dusk, AT.out]];

const OAK = {x: 25, z: -33, high: 33};

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[9.6, 4.9, 20], [7.6, 5.6, 9]], aim: [[13.0, 4.0, 8], [11.5, 4.4, -8]], fov: 44},
  {from: AT.first, eye: [[5.5, 5.4, 27], [1.5, 4.4, 20]], aim: [[0, 4.8, -4], [0, 4.7, 0]], fov: 48, back: 0.98},
  {from: AT.verse1, near: [0.30, 0.02], much: 0.020},
  {from: AT.shadow, eye: [[-24, 34, 8], [-26, 35, 3]], aim: [[-28, 1, -24], [-28, 0, -23]], fov: 54},
  {from: AT.breath, eye: [[2.6, 1.6, 15], [1.4, 1.5, 13]], aim: [[1, 9, -14], [0, 19, 2]], fov: 60},
  {from: AT.chorus1, eye: [[-3, 3.4, 23], [2.5, 4.2, 25]], aim: [[0, 7.4, -8], [0, 8.4, -10]], fov: 54, back: 0.96},
  {from: AT.corn, eye: [[-3.4, 6.4, 13.4], [-6.0, 6.0, 9.6]], aim: [[-13.4, 4.3, 2.4], [-14.2, 4.6, 0.4]], fov: 40, isAimSharp: true, focus: [-3.0, -5.6], much: 0.026},
  {from: AT.play, eye: [[4, 4.6, 24], [-4, 4.0, 22]], aim: [[0, 5.8, 0], [0, 6.4, -2]], fov: 52, back: 0.98},
  {from: AT.verse2, near: [-0.32, -0.04], much: 0.020},
  {from: AT.eye},
  {from: AT.chorus2, eye: [[-5, 3.4, 22], [3.5, 4.8, 24.5]], aim: [[0, 6.0, -3], [0, 7.6, -8]], fov: 54, back: 0.98},
  {from: AT.oak, eye: [[3, 5.4, 6], [7.5, 6.6, -4]], aim: [[21, 13, -30], [25, 17, -33]], fov: 56},
  {from: AT.solo, to: AT.wheel, turn: [-0.42, 0.36], far: [20.5, 17.0], high: [5.0, 6.2], fov: 52, back: 0.86},
  {from: AT.wheel},
  {from: AT.last, eye: [[4, 3.2, 23], [-2.5, 4.0, 22]], aim: [[0, 6.4, -4], [0, 7.0, -6]], fov: 52, back: 1.02, backWide: 0.94},
  {from: AT.school, eye: [[-15, 17, 26], [8, 25, 12]], aim: [[0, 25, -26], [4, 24, -46]], fov: 56},
  {from: AT.dusk, eye: [[4.4, 6.2, 12.6], [6.2, 5.6, 9.4]], aim: [[14.6, 4.0, 2.4], [15.2, 4.1, 0.8]], fov: 40, isAimSharp: true, focus: [-3.4, -2.2], much: 0.028},
  {from: AT.out, eye: [[0.6, 4.0, 22], [3.0, 11, 38]], aim: [[0, 6.6, -4], [0, 14, -20]], fov: 52},
];

export async function buildWheatwhales({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.0, glowRadius: 0.5, glowFrom: 0.98, tallWider: 1.45, contrast: 0.30, corner: 0.30, hasFocus: true});
  const {scene, camera, isTall} = stage, {uniforms: air, setShadow, shadeOn} = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "land" ? {} : await loadDances("wheatwhales", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 2});
  const motes = buildMotes(9000), plantLight = {...buildFlowerLight(), shut: {value: 0}};
  motes.points.renderOrder = 5;

  // ---------- the field, its flowers and the oak ----------
  const onBank = (side, away, z) => { const x = trackMid(z) + side * (trackHalf(z) + away); return {x, y: fieldAt(x, z), z}; }, standList = [];
  const addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < 900 && list.length < most; number += 1) {
      const {x, y, z, ...more} = findSpot(number * 7 + first);
      if (LIVING_LIST.some((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) < 4.2) || standList.some((one) => Math.hypot(one.x - x, one.z - z) < room)) continue;
      list.push({x, y: y - 0.05, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
      standList.push({x, z});
    }

    return list;
  };
  const cornList = addPatch(24, 3000, 1.5, (number) => ({...onBank(-1, 0.1 + 4.6 * hash(number) ** 1.3, -5 + 12 * hash(number + 1)), size: 5.0 + 1.1 * hash(number + 2), turn: -0.55 + 0.7 * (hash(number + 3) - 0.5), way: AT.corn - 11 + 7 * hash(number + 4)}));
  const poppyList = addPatch(19, 5000, 1.9, (number) => ({...onBank(1, 0.1 + 5.4 * hash(number) ** 1.2, -6 + 14 * hash(number + 1)), size: 4.7 + 1.2 * hash(number + 2), turn: 0.55 + 0.7 * (hash(number + 3) - 0.5), way: AT.eye - 5 + 9 * hash(number + 4)}));
  const vetchList = addPatch(30, 7000, 1.5, (number) => ({...onBank(hash(number + 8) < 0.5 ? -1 : 1, 0.05 + 0.9 * hash(number), -24 + 33 * hash(number + 1)), size: 4.3 + 0.9 * hash(number + 2), turn: 1.5 * (hash(number + 3) - 0.5), way: 22 + 30 * hash(number + 4)}));
  const plantList = [["cornflower", cornList], ["poppy", poppyList], ["vetch", vetchList]].map(([kind, list]) => ({...buildFlowers(air, kind, list, plantLight), pitchList: list.map(({seed}) => seed)}));
  const {edge, near, far} = sowWheat(5), isFree = ({x, z}) => !standList.some((one) => Math.hypot(one.x - x, one.z - z) < 0.42);
  // the ears that carry the pitches stand along both banks, a little higher than the others
  const pitchList = Array.from({length: PITCHES}, (_, number) => { const {x, y, z} = onBank(number % 2 ? 1 : -1, 0.25 + 1.1 * hash(number + 80), 13 - 34 * number / PITCHES); return {x, y, z, high: WHEAT * (1.12 + 0.12 * hash(number + 90)), seed: hash(number + 91)}; });
  const pitches = buildWheat(air, pitchList, {hasMirror: true}), oak = buildOak(air, plantLight, {...OAK, y: fieldAt(OAK.x, OAK.z) - 0.3, opens: [-30, 6]}), whales = buildWhales(air, WHALES);
  scene.add(buildSky(air), ...buildTrack(air), buildField(air), ...buildBankGrass(air), ...buildWheat(air, edge.filter(isFree), {hasMirror: true}).meshList, ...buildWheat(air, near.filter(isFree)).meshList, ...buildWheat(air, far, {isFine: false}).meshList, ...pitches.meshList, ...plantList.flatMap(({meshList}) => meshList), ...oak.meshList, ...whales.meshList, motes.points);

  // ---------- the whales ----------
  // One that swims a straight way: where it is at the second `at`, how fast it goes, and which way
  const swimmer = ({at, x, y, z, heading, speed = 3.2, ...more}) => (t) => ({x: x + Math.sin(heading) * speed * (t - at), y: y + 0.8 * Math.sin(t * 0.35 + x), z: z + Math.cos(heading) * speed * (t - at), heading, ...more});
  const OVER = swimmer({at: 42.9, x: -1.5, y: 25, z: -29, heading: 0.10, speed: 6.4, long: 58, glow: 0.7});
  const EYED = swimmer({at: AT.eye + 5.8, x: 6, y: 17, z: -14, heading: -1.15, speed: 1.0, long: 52, glow: 0.55, swim: 0.03, spread: -0.85});
  const DIVER = (t) => {
    // it rises out of the clouds on the right, bends over and goes down into the wheat behind her
    const share = clamp((t - (AT.dive - 5.2)) / 9.6), way = share * Math.PI * 1.02, x = mix(34, -17, share), y = -14 + 40 * Math.sin(way), next = Math.cos(way) * 40 * Math.PI * 1.02;
    return {x, y, z: -40 + 6 * share, heading: -Math.PI / 2 + 0.12, pitch: Math.atan2(next, 51), long: 40, glow: 0.8, spread: 0.3, roll: 0.35 * Math.sin(way)};
  };
  const CALF = (t) => { const way = (t - AT.play) * 0.50 + 2.4, wide = 9.2; return {x: Math.cos(way) * wide, y: 10.2 - 1.9 * Math.sin(way) + 0.4 * Math.sin(t * 1.1), z: -Math.sin(way) * wide, heading: Math.atan2(-Math.sin(way), -Math.cos(way)), roll: -0.30, long: 9.5, glow: 0.9, swim: 0.075, lid: 0.95}; };
  const SCHOOL = Array.from({length: 7}, (_, number) => ({x: [-30, -16, -4, 9, 21, 33, 2][number], y: [27, 20, 32, 23, 34, 25, 16][number], z: [-46, -30, -62, -40, -74, -52, -22][number], long: [38, 24, 44, 30, 46, 34, 13][number], late: number}));
  // [from, to, the whales of that time]
  const WHALE_LIST = [
    [AT.shadow - 0.6, AT.breath, [swimmer({at: 41.0, x: -4, y: 40, z: -46, heading: 0.12, speed: 11.5, long: 50, glow: 0.4})]],
    [AT.breath, AT.chorus1, [OVER]],
    [AT.chorus1, AT.corn, [swimmer({at: 52, x: -6, y: 29, z: -66, heading: 1.35, long: 54, glow: 0.45}), swimmer({at: 52, x: 34, y: 38, z: -100, heading: 1.25, long: 60, glow: 0.4}), swimmer({at: 52, x: -40, y: 24, z: -54, heading: 1.40, speed: 3.8, long: 26, glow: 0.5})]],
    [AT.corn, AT.play, [swimmer({at: 63, x: -46, y: 30, z: -44, heading: 1.9, long: 46, glow: 0.4})]],
    [AT.play, AT.verse2, [CALF, swimmer({at: AT.play + 5.7, x: 8, y: 34, z: -84, heading: -1.45, long: 62, glow: 0.4})]],
    [AT.verse2, AT.eye, [swimmer({at: AT.verse2 + 5.2, x: 4, y: 26, z: -62, heading: -1.4, long: 50, glow: 0.4})]],
    [AT.eye, AT.chorus2, [EYED]],
    [AT.chorus2, AT.oak, [swimmer({at: AT.chorus2 + 5.3, x: 4, y: 27, z: -58, heading: -1.30, long: 56, glow: 0.5}), swimmer({at: AT.chorus2 + 5.3, x: -36, y: 38, z: -96, heading: -1.42, long: 60, glow: 0.4}), swimmer({at: AT.chorus2 + 5.3, x: 34, y: 22, z: -50, heading: -1.24, speed: 3.8, long: 26, glow: 0.5})]],
    [AT.oak, AT.solo, [swimmer({at: AT.oak + 5.1, x: 30, y: 30, z: -76, heading: -1.45, speed: 5.2, long: 74, glow: 0.6})]],
    [AT.solo, AT.wheel, [DIVER, swimmer({at: AT.dive, x: -44, y: 40, z: -110, heading: 1.3, long: 50, glow: 0.5})]],
    // they come from far outside into their ring, once the eye has risen above them: it would fly through one of them otherwise
    [AT.wheel, AT.last, SCHOOL.map(({late}) => (t) => { const way = late / 7 * TURN + (t - AT.wheel) * 0.17, wide = mix(50, 19, smooth(0.2, 4.2, t - AT.wheel)); return {x: Math.sin(way) * wide, y: 9.5, z: -Math.cos(way) * wide, heading: Math.atan2(Math.cos(way), Math.sin(way)), long: 14, glow: 0.9, swim: 0.06}; })],
    [AT.last, AT.school, SCHOOL.map(({x, y, z, long, late}) => swimmer({at: AT.school, x, y, z: z - 14, heading: Math.PI - 0.12 + 0.10 * Math.sin(late * 2.2), speed: 2.6, long, glow: 0.7}))],
    [AT.school, AT.dusk, SCHOOL.map(({x, y, z, long, late}) => swimmer({at: AT.school, x: x * 0.8 + 4, y: y + 2, z: z * 0.8 + 6, heading: Math.PI - 0.16 + 0.10 * Math.sin(late * 2.2), speed: 2.0, long, glow: 0.8}))],
    [AT.dusk, AT.out, [swimmer({at: AT.dusk + 4.2, x: 40, y: 34, z: -74, heading: 2.6, long: 50, glow: 1.0})]],
    [AT.out, 400, [swimmer({at: AT.out, x: -7, y: 23, z: -44, heading: 2.95, speed: 3.6, long: 52, glow: 1.5})]],
  ];
  function swimWhales(t) {
    const [from, to, list] = WHALE_LIST.find(([start, stop]) => t >= start && t < stop) ?? [0, 0, []];
    for (let place = 0; place < WHALES; place += 1) {
      const one = list[place]?.(t);
      if (!one) { whales.hide(place); air.dark.value[place] = 0; continue; }
      // the slow stroke of the tail goes with the music: one stroke in four slow beats
      const lid = one === undefined ? 0.7 : one.lid ?? (from === AT.eye ? eyelidAt(t) : 0.75), whale = {swim: 0.05, spread: 0, ...one, lid, phase: countAt(t) * TURN / 4 * (one.long < 16 ? 2 : 1) + place * 1.9, glow: one.glow * (0.75 + 0.7 * song.bandAt(t, 0.15 + 0.1 * place))};
      whales.set(place, whale);
      setShadow(place, whale, whale.y > 2 ? smooth(2, 9, whale.y) * smooth(0, 1.2, t - from + (from > AT.shadow - 1 ? 1.2 : 0)) : 0);
    }
  }
  const eyelidAt = (t) => mix(0.02, 0.95, smooth(AT.eye + 1.0, AT.eye + 3.6, t)) * (1 - 0.96 * Math.exp(-(((t - AT.eye - 6.4) / 0.22) ** 2)));

  let shade = 0;
  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 10.8, tall: TALL, isGroundOpen: true, ringColours: [[0.42, 0.38, 0.26], [0.18, 0.24, 0.28]], seamColour: [1.0, 0.86, 0.58], sparkColour: [1.0, 0.82, 0.40], rim: 0.55, lights: findLights});
  const livingSpots = placeLivingPlants(LIVING_LIST, {isTall, groundAt: fieldAt}), living = buildLivingPlants(scene, dances, livingSpots);

  const bed = buildFlowerBed(scene, await loadBed("wheatwhales", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 14, livingList: LIVING_LIST}), {time: air.time, mirror: 0.2});

  // The light on her and on the living plants. The sun stands behind them; under a whale only the blue of the sky is left
  function findLights(beat) {
    const low = air.skyLow.value, sun = air.sunColour.value, bright = (1 - 0.7 * air.clouds.value) * (1 - 0.80 * shade);
    return {left: [0.36 + low.r * 0.34, 0.36 + low.g * 0.34, 0.38 + low.b * 0.34], right: [0.30 + sun.r * bright * (0.60 + beat * 0.08), 0.29 + sun.g * bright * (0.56 + beat * 0.07), 0.28 + sun.b * bright * (0.52 + beat * 0.05)], top: [0.20 + low.r * 0.24, 0.20 + low.g * 0.24, 0.21 + low.b * 0.25]};
  }
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back - 0.10 : 1);
    if (shot.from === AT.wheel) {
      const up = smooth(0, 0.40, share), way = 0.36 - share * 0.8, far = mix(17.5, 25, up) * (isTall ? 1.15 : 1), high = mix(6.2, 34, up) * (isTall ? 1.15 : 1);
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(4.4, 1, up), mix(0, -2, up)), fov: 52};
    }
    if (shot.from === AT.eye) {
      // it comes close to the great head, until the eye looks back
      const {at, look} = whales.eyeOf(0, 1), far = mix(24, 8.5, smooth(0, 0.62, share)) * (isTall ? 1.12 : 1);
      return {eye: at.clone().addScaledVector(look, far).add(V(0, 0.06 * far, 0)), aim: at.clone().add(V(mix(2.5, 0, smooth(0, 0.6, share)), 0, 0)), fov: 42};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 5.4, 0), fov: shot.fov};
    }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color();
  // The wind: it stops when the first whale passes over
  const calmAt = (t) => smooth(AT.breath - 2.2, AT.breath, t) * (1 - smooth(AT.chorus1 - 0.5, AT.chorus1 + 1.5, t));
  function setAir(t) {
    const [one, two, share] = moodAt(t);
    air.time.value = t;
    air.beat.value = beatAt(t);
    air.named.value = t < AT.chorus1 ? 1 : 0;              // the name shows once; later its field is as ripe as the others
    for (const name of ["skyTop", "skyLow", "mistColour", "cloudColour", "sunColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    air.sunColour.value.multiplyScalar(mix(one.sun, two.sun, share));
    for (const name of ["clouds", "stars", "wind"]) air[name].value = mix(one[name], two[name], share);
    air.wind.value *= 1 - calmAt(t);
    air.sunWay.value.set(...one.way).lerp(V(...two.way), share).normalize();
    // from the last chorus on the whole field is the sea; with the dusk it lies down as wheat again
    air.seaAll.value = smooth(AT.last - 1.0, AT.last + 3.5, t) * (1 - smooth(AT.dusk - 0.2, AT.dusk + 0.2, t));
    plantLight.bloom.value = t;
    plantLight.shut.value = smooth(AT.dusk + 0.8, AT.dusk + 6.2, t);
    plantList.forEach(({setLevels, pitchList: list}) => setLevels(list.map((pitch) => song.bandAt(t, pitch))));
    pitches.setLevels(Array.from({length: PITCHES}, (_, number) => clamp(song.bandAt(t, number / (PITCHES - 1)) * 1.2)));
  }

  // Chaff and seeds that hang in the light, and the ears that fly up where the whale dives in
  function drawAirLights(t) {
    const here = (1 - 0.8 * air.clouds.value) * (1 - air.stars.value), still = calmAt(t);
    for (let number = 0; number < 320; number += 1) {
      const y = 2.2 + ((hash(number + 642) * 13 + t * (0.10 + 0.20 * hash(number + 643)) * (1 - 0.6 * still)) % 13), x = (hash(number + 640) - 0.5) * 50 + Math.sin(t * 0.4 + number) * 1.2 + t * 0.5, z = (hash(number + 641) - 0.55) * 44, glint = 0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7);
      motes.add(((x + 25) % 50) - 25, y, z, -(0.028 + 0.05 * hash(number + 644) ** 3), 1.0, 0.86, 0.50, 0.65 * here * glint * smooth(2.0, 3.4, y) * smooth(15.4, 12, y));
    }
    const age = t - AT.dive - 0.9;
    if (age > 0 && age < 6) for (let number = 0; number < 2600; number += 1) {
      const late = 1.9 * hash(number + 1700), old = age - late; if (old < 0) continue;
      // a crown like the one round a drop: what flies high goes up, what flies low goes out
      const way = number * 2.39996, steep = hash(number + 1703), out = mix(11, 2.5, steep) * (0.7 + 0.6 * hash(number + 1702)), up = mix(7, 21, steep) * (1 - 0.25 * late), y = 3.5 + up * old - 4.6 * old * old; if (y < 3) continue;
      const x = -9 - 4.5 * late + Math.cos(way) * (3.5 + out * old), z = -36 + Math.sin(way) * (3.5 + out * old), foam = hash(number + 1704) < 0.28;
      motes.add(x, y, z, -(0.16 + 0.30 * hash(number + 1705) ** 2), foam ? 0.72 : 0.94, foam ? 0.90 : 0.66, foam ? 0.94 : 0.20, 0.9 * smooth(0, 0.2, old) * smooth(3, 5, y));
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "field", films: covers, isDancing: false};
    dreamStage.answerWater(t, {strength: t < AT.first ? 0 : t >= AT.wheel + 2 && t < AT.last ? 0.3 : 0.7});
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    if (drawn) facts.view = drawn[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    shade = shadeOn(0, 4, 0);
    if (!(t > AT.wheel + 1 && t < AT.last)) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat
    const spark = tint.setHSL(0.10 + 0.06 * Math.sin(t * 0.3), 0.85, 0.62), dance = (move, seconds, more = {}, strength = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(0, {move, scene: seconds, ...more}, t), t, {strength, colour: [spark.r, spark.g, spark.b]});
    if (t < AT.wheel + 3.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.22 + 0.18 * beatAt(t),
      dancers: [...(t >= AT.last && t < AT.school ? PAIR_LIST.map(([aside, z]) => ({x: aside * (isTall ? PAIR_TALL : 1), z})) : [{x: 0, z: 0}]), ...(isTall ? [] : findHeadPlaces(livingSpots, t))]});
    // `seconds`: from when to when the dance plays once. A dance that is longer than its scene goes on till the picture changes
    if (t < AT.verse1) { facts.view = "first"; dance("field", [AT.first, AT.verse1], {whole: smooth(AT.first - 0.1, AT.first + 1.6, t)}); }
    else if (t < AT.shadow) { facts.view = "near"; dance("near", [AT.verse1, 30.2], {}, 0.4); }
    else if (t < AT.corn) { facts.view = "chorus"; dance("sway", [AT.chorus1, AT.corn]); }
    else if (t < AT.verse2) { facts.view = "calf"; dance("circle", [AT.play, AT.verse2]); }
    else if (t < AT.eye) { facts.view = "look"; dance("look", [AT.verse2, 88.5], {}, 0.4); }
    else if (t < AT.oak) { facts.view = "second"; dance("step", [AT.chorus2, AT.oak]); }
    else if (t < AT.wheel) {
      facts.view = "solo";
      dance("solo", [AT.solo, AT.wheel], {whole: 1 - smooth(AT.wheel - 1.3, AT.wheel - 0.1, t)}, 1.0);            // she goes over into air, and the other one comes while the camera rises
    } else if (t < AT.last) { facts.view = "wheel"; dance("shoulders", [AT.wheel + 0.5, AT.last], {whole: smooth(AT.wheel + 0.5, AT.wheel + 1.9, t), mirror: mix(0.8, 0.3, smooth(1, 6, t - AT.wheel))}, 0.5); }
    else if (t < AT.school) {
      facts.view = "pair";
      PAIR_LIST.forEach(([aside, z, move], number) => dreamStage.showDancer(number, {move, scene: [AT.last, AT.school], x: aside * (isTall ? PAIR_TALL : 1), z, order: 3 + number * 0.1}, t));
    } else { facts.view = "out"; dance("calf", [AT.out, AT.end], {whole: 1 - smooth(AT.end - 4.4, AT.end - 1.2, t)}, 0.4); }
  }

  // The picture comes out of the white of noon and ends in the blue of the night
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {much: {value: 0}, light: {value: new THREE.Color(1, 0.97, 0.88)}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float much; uniform vec3 light; void main() { gl_FragColor = vec4(light, much); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    swimWhales(t);
    const {eye, aim, fov, shot = {}, soft = 0} = t < AT.out ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    const {much, light} = veil.material.uniforms;
    much.value = Math.max(1 - smooth(0, 1.8, t), smooth(AT.end - 2.2, AT.end + 0.4, t));
    light.value.set(t < 20 ? 0xfff6e0 : 0x04081c);
    veil.visible = much.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall, aim));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
