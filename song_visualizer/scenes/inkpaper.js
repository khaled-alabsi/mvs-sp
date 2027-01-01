// Ink River: a white sheet of paper as wide as a land. One drop falls, runs as a river of ink, and the river draws mountains, a plum tree, a heron, bamboo and a garden. Flowers of wet
// colour open on the empty sheet behind one dancer in red, the first line of the song washes them away, and the river brings the colours back into all that it draws. The solo floods
// the sheet with black, and the morning brings gold leaf and one red sun.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowers} from "../kit/inkpaper-flowers.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {BED_DICT} from "../kit/inkpaper-bed.js";
import {HAND_DICT} from "../kit/inkpaper-hands.js";
import {BLOOMS, buildAir, buildFloor, buildMountains, buildSky, riverAt} from "../kit/inkpaper-land.js";
import {buildBamboo, buildHeron} from "../kit/inkpaper-life.js";
import {buildPlum} from "../kit/inkpaper-plum.js";
import {SCENE_DICT} from "../kit/inkpaper-scenes.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const TURN = Math.PI * 2;

// The song's own turns, from its score. Four slow beats are 2.79 seconds. It is loudest at 122.1 and quietest near 98.6
const AT = {red: 5.6, near: 16.7, verse1: 22.3, river: 36.0, chorus1: 44.7, plum: 55.9, verse2: 67, cups: 75.4, look: 81, chorus2: 89.3, breath: 97.7, silk: 103.3, solo: 111.6, wheel: 125.6, last: 134, gold: 145.1, out: 156.3, end: 176.5};

// The moves: the seconds of a clip in which one begins and ends. Each plays once, forwards, in its scene
const MOVE_DICT = {
  brush: {clip: "eva-brush", from: 0.1, to: 4.9},
  circle: {clip: "eva-circle", from: 0.1, to: 4.9},
  bow: {clip: "eva-bow", from: 0.1, to: 4.9},
  wing: {clip: "eva-wing", from: 0.9, to: 4.9, edge: 60},      // her long silk leaves the clip for a moment: it goes over into air there
  look: {clip: "eva-look", from: 0.1, to: 4.9, ...NEAR_BODY},
  near: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY},
  solo: {clip: "eva-solo", from: 0.85, to: 7.9},               // one of her silk bands leaves the clip before that
};

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[13.5, 17.0, "h3-brush"], [33.0, 36.4, "h3-drop"], [41.0, 44.4, "h3-sleeve", {heart: 0.60}], [60.2, 64.2, "h3-paperball"], [74.0, 77.6, "h3-bell", {heart: 0.39}], [79.6, 83.0, "h3-tassel", {heart: 0.60}], [86.2, 89.4, "h3-face"], [108.4, 111.7, "h3-peony"], [142.0, 145.3, "h3-gold"]];

// The plants that are alive stand behind her at the river. They are washed out in the quiet part like all that is drawn, and the flood of the solo brings them back.
// `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-brush", aside: [10.6, 6.8], z: -10.5, high: 20, long: 5, phase: 0.2, from: 0.3, to: 2.4, foot: 0.19, moved: [{from: AT.gold - 0.5, to: AT.out - 1, aside: [44, 44]}]},
  {clip: "h3-alone-paper", aside: [-9.4, -6.4], z: -12.5, high: 20, long: 9, phase: 0.6, foot: 0.15, moved: [{from: AT.solo, to: AT.wheel, aside: [-13.5, -13.6]}, {from: AT.last, to: AT.gold, aside: [-13.0, -10.0]}]},
].flatMap((plant, number) => [{...plant, comes: AT.chorus1 + 1 + number * 2.5, goes: AT.breath + 0.6}, {...plant, comes: AT.solo + 1.5 + number * 2}]);

// The flowers of wet colour that bleed open on the paper behind her: when each comes and goes, its way round and its height (first in a wide picture, then in a tall one), its
// size, its colour and its petals. While the voice sings "White was the morning", the first ones dry one after the other, and the flood brings new ones. While mountains stand there are none: beside them they would look like stickers in the sky
const INDIGO = 0x3548d8, VIOLET = 0x8a48d8, JADE = 0x14a088, SAFFRON = 0xf4a01c, POPPY = 0xe8482c, SKY = 0x3a9ee0;
const BLOOM_LIST = [
  {comes: 1.6, goes: AT.verse1 + 4.0, way: [-0.36, -0.10], high: [0.20, 0.34], size: 0.23, colour: INDIGO, petals: 6},
  {comes: 4.4, goes: AT.verse1 + 6.6, way: [0.42, 0.26], high: [0.26, 0.50], size: 0.19, colour: SAFFRON, petals: 5},
  {comes: 7.2, goes: AT.verse1 + 9.2, way: [0.02, -0.20], high: [0.38, 0.62], size: 0.16, colour: VIOLET, petals: 7},
  {comes: 9.9, goes: AT.verse1 + 1.4, way: [-0.70, -0.32], high: [0.31, 0.16], size: 0.18, colour: JADE, petals: 5},
  {comes: 12.0, goes: AT.verse1 + 2.8, way: [0.72, 0.36], high: [0.15, 0.22], size: 0.20, colour: SKY, petals: 6},
  {comes: 15.2, goes: AT.verse1 + 8.0, way: [0.22, 0.10], high: [0.12, 0.78], size: 0.13, colour: POPPY, petals: 5},
  {comes: AT.solo + 1.0, goes: AT.wheel - 1, way: [-0.40, -0.18], high: [0.34, 0.46], size: 0.21, colour: VIOLET, petals: 6},
  {comes: AT.solo + 2.4, goes: AT.wheel - 1, way: [0.46, 0.22], high: [0.38, 0.62], size: 0.19, colour: JADE, petals: 5},
  {comes: AT.solo + 3.8, goes: AT.wheel - 1, way: [0.02, -0.02], high: [0.52, 0.80], size: 0.17, colour: SAFFRON, petals: 7},
  {comes: AT.solo + 5.2, goes: AT.wheel - 1, way: [-0.98, -0.40], high: [0.30, 0.30], size: 0.18, colour: SKY, petals: 5},
  {comes: AT.solo + 6.6, goes: AT.wheel - 1, way: [1.02, 0.42], high: [0.28, 0.34], size: 0.19, colour: INDIGO, petals: 6},
];

// The bed of flowers in which she dances: from when to when it stands. The drop of ink takes it away, the river brings it back with its first stroke, and so does the flood of the solo
const BED_TIMES = [[2.0, AT.river - 2.9], [AT.river - 2.4, AT.breath - 1.2], [AT.solo - 4.2, AT.wheel + 0.6], [AT.last - 4, AT.end - 8]];

// Two plants of the bed are filmed as buds that open once while she dances beside them: in the first chorus, and again in the last one
const BUD_LIST = [
  {clip: "h3-open-wheel", aside: [-5.9, -4.5], z: -3.4, high: 9.2, foot: 0.09, opens: 7, wait: 0.6, moved: [{from: AT.last, to: AT.gold, aside: [-9.0, -7.0]}]},
  {clip: "h3-open-bowl", aside: [6.8, 4.9], z: 0.8, high: 4.0, foot: 0.10, opens: 6, wait: 2.6, moved: [{from: AT.last, to: AT.gold, aside: [8.6, 6.4]}]},
].flatMap(({wait, ...plant}) => [{...plant, comes: AT.chorus1 + wait, goes: AT.breath - 0.2}, {...plant, comes: AT.last + wait, goes: AT.end - 7}]);

// Where the three of her stand, and how late each one dances: near enough to each other that the flowers stand round all of them
const THREE_LIST = [[-4.7, -3.2, 1], [4.7, -3.9, 2], [0, 2, 0]], THREE_TALL = 0.84;

const PETALS = 8, DANCERS = PETALS + 1, TALL = 7.5, PITCHES = 64;

// The parts that belong to something the river draws: she is not in them
const DRAWN_LIST = [["river", AT.river, AT.chorus1], ["plum", AT.plum, AT.verse2], ["cups", AT.cups, AT.look], ["silk", AT.silk, AT.solo], ["gold", AT.gold, AT.out]];
const PLUM = {x: -13.5, z: -6.5};

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[-14, 1.3, 34], [-5, 2.2, 27]], aim: [[2, 1.6, 0], [0, 3.0, 0]], fov: 46},
  {from: AT.red, eye: [[-5, 2.2, 27], [-1, 3.2, 19]], aim: [[0, 3.0, 0], [0, 4.0, 0]], fov: 46, back: 0.95},
  {from: AT.near, near: [0.30, 0.02], much: 0.018},
  {from: AT.verse1, eye: [[9, 3.0, 17], [-2, 3.8, 18]], aim: [[0, 4.4, 0], [0, 4.2, 0]], fov: 46, back: 0.95},
  {from: AT.river, eye: [[9.0, 2.6, 17], [6.0, 4.6, 17]], aim: [[1.0, 0.4, -12], [2.2, 1.6, -12]], fov: 50},
  {from: AT.chorus1, eye: [[-3, 3.0, 19], [3, 4.2, 23]], aim: [[0, 5.6, -4], [0, 7.4, -8]], fov: 54, back: 0.95, backWide: 0.80},
  {from: AT.plum, eye: [[-2.4, 2.4, 9.0], [-7.4, 5.0, 4.6]], aim: [[-11.6, 4.4, -6.5], [-12.6, 6.4, -6.5]], fov: 52, isAimSharp: true, much: 0.026},
  {from: AT.verse2, eye: [[3, 2.6, 20], [-2, 4.6, 22]], aim: [[0, 4.6, -2], [0, 6.8, -4]], fov: 50, back: 0.95, backWide: 0.84},
  {from: AT.cups, eye: [[5.6, 2.2, 9.4], [8.4, 2.5, 7.4]], aim: [[13.6, 2.2, 1.6], [14.4, 2.6, 1.4]], fov: 42, isAimSharp: true, focus: [-3.4, -2.8], much: 0.028},
  {from: AT.look, near: [-0.40, -0.04], much: 0.018},
  {from: AT.chorus2, eye: [[8, 3.2, 19], [-4, 3.6, 21]], aim: [[0, 5.0, -8], [0, 5.6, -9]], fov: 52},
  {from: AT.breath, eye: [[0, 3.0, 23], [0, 3.0, 20.5]], aim: [[0, 3.8, 0], [0, 3.8, 0]], fov: 44},
  {from: AT.silk, eye: [[-5.2, 2.6, 11.0], [-8.4, 2.7, 8.8]], aim: [[-14.2, 2.4, 3.4], [-14.8, 2.7, 3.2]], fov: 42, isAimSharp: true, focus: [-2.6, -2.2], much: 0.028},
  {from: AT.solo, to: AT.wheel, turn: [-0.62, 0.55], far: [18.5, 15.6], high: [2.6, 5.4], fov: 50, back: 0.8},
  {from: AT.wheel},
  {from: AT.last, eye: [[5, 3.2, 21], [-3, 3.8, 20]], aim: [[0, 5.0, -2], [0, 5.2, -2]], fov: 50, back: 1.1, backWide: 0.84},
  {from: AT.gold, eye: [[6.6, 3.6, 2.6], [9.6, 3.8, -0.6]], aim: [[14.6, 3.7, -8.0], [15.0, 3.8, -8.4]], fov: 46, isAimSharp: true, focus: [-3.4, -3.0], much: 0.028},
  {from: AT.out, eye: [[-2, 3.0, 19], [-1, 6.4, 33]], aim: [[1.6, 6.2, -8], [2.0, 8.4, -10]], fov: 50},
];

export async function buildInkpaper({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.0, glowRadius: 0.5, glowFrom: 0.98, tallWider: 1.45, contrast: 0.0, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "land" ? {} : await loadDances("inkpaper", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 2});
  const motes = buildMotes(9000), plantLight = buildFlowerLight(), heron = buildHeron(air);
  motes.points.renderOrder = 5;

  // ---------- the garden: narcissus on the right by the river, peonies on the left, chrysanthemums at the back on the right, bamboo behind them all ----------
  const standList = [{...PLUM, room: 3.2}], addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < 900 && list.length < most; number += 1) {
      const {x, z, ...more} = findSpot(number * 7 + first);
      if (Math.hypot(x, z) < 11.5 || Math.abs(x - riverAt(z)) < 4.4 || LIVING_LIST.some((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) < 4.2) || standList.some((one) => Math.hypot(one.x - x, one.z - z) < Math.max(room, one.room))) continue;
      list.push({x, y: -0.02, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
      standList.push({x, z, room});
    }
    return list;
  };
  const cupList = addPatch(30, 3000, 1.25, (number) => { const x = 11.8 + 7.5 * hash(number), z = -3.5 + 9 * hash(number + 1); return {x, z, size: 3.1 + 1.3 * hash(number + 2), turn: 0.35 + 0.5 * (hash(number + 3) - 0.5), way: AT.cups - 11 + 6 * hash(number + 4)}; });
  const silkList = addPatch(18, 5000, 1.9, (number) => { const x = -11.8 - 8.5 * hash(number), z = 0.5 + 8.5 * hash(number + 1); return {x, z, size: 3.7 + 1.3 * hash(number + 2), turn: -0.55 + 0.6 * (hash(number + 3) - 0.5), way: AT.silk - 7 + 6 * hash(number + 4)}; });
  const goldList = addPatch(20, 7000, 1.9, (number) => { const x = 11.5 + 9 * hash(number), z = -15 + 10 * hash(number + 1); return {x, z, size: 4.6 + 1.5 * hash(number + 2), turn: 0.55 + 0.6 * (hash(number + 3) - 0.5), way: AT.gold - 12 + 7 * hash(number + 4)}; });
  const stalkList = Array.from({length: PITCHES}, (_, number) => { const way = -1.12 + 2.24 * number / (PITCHES - 1), far = 23.5 + 2.6 * hash(number + 21); return {x: Math.sin(way) * far * 1.15, y: 0, z: -Math.cos(way) * far, size: 10 + 5 * hash(number + 22), turn: 0, way: AT.chorus2 - 3.5 + 4 * hash(number + 23), seed: hash(number + 24), tone: hash(number + 25)}; });
  const plantList = [["narcissus", cupList, [0xffe040, 0xffc020]], ["peony", silkList, [0xe0508c, 0x8a48d8]], ["chrysanthemum", goldList, [0x3548d8, 0x9a40d0]]].map(([kind, list, tones]) => ({...buildFlowers(air, kind, list, plantLight, {tones}), pitchList: list.map(({seed}) => seed)}));
  const plum = buildPlum(air, plantLight, {...PLUM, high: 10, lean: 0.5, turn: 0.5, opens: [AT.plum + 0.6, 5]}), bamboo = buildBamboo(air, stalkList, plantLight);
  plantList.push({...plum, pitchList: plum.spotList.map(({seed}) => seed)}, {...bamboo, pitchList: stalkList.map((_, number) => number / (PITCHES - 1))});
  scene.add(buildSky(air), ...buildFloor(air), ...buildMountains(air), ...plantList.flatMap(({meshList}) => meshList), ...heron.meshList, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 14, tall: TALL, isGroundOpen: true, seamColour: [0.10, 0.10, 0.10], sparkColour: [-0.9, -0.88, -0.8], rim: 0.28, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: () => 0}));

  const bed = buildFlowerBed(scene, await loadBed("inkpaper", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 3, livingList: [...LIVING_LIST, ...BUD_LIST]}), {time: air.time, mirror: 0.25});
  const buds = buildLivingPlants(scene, dances, placeLivingPlants(BUD_LIST.map((bud) => ({...bud, mirror: 0.25})), {isTall, groundAt: () => 0}));

  // The light that falls on her and on the living plants from the left, the right and above
  function findLights(beat) {
    const day = 1 - air.flood.value, warm = air.red.value;
    return {left: [0.55 * day + 0.40, 0.54 * day + 0.42, 0.50 * day + 0.46], right: [0.55 + 0.25 * beat + 0.3 * warm, 0.50 + 0.2 * beat, 0.44 + 0.15 * beat], top: [0.30 * day + 0.12, 0.29 * day + 0.12, 0.27 * day + 0.13]};
  }
  const rings = dreamStage.ringMesh.material.uniforms;
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back + 0.2 : 1);
    if (shot.from === AT.wheel) {
      const up = smooth(0, 0.42, share), way = 0.2 - share * 0.9, far = mix(18, 23, up) * (isTall ? 1.1 : 1), high = mix(4, 16.5, up) * (isTall ? 1.12 : 1);      // no steeper: she is filmed from the front, and from straight above she would look pressed flat
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(3.6, 0.8, up), 0), fov: mix(52, 46, up)};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 4.3, 0), fov: shot.fov};
    }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  // One step further on each slow beat
  const stepAt = (t, from, to, far = 1) => far * clamp((countAt(t) - countAt(from)) / (countAt(to) - countAt(from)));
  function setAir(t) {
    air.time.value = t;
    air.beat.value = beatAt(t);
    // the drawing is washed out once, in the quiet part, and once more at the very end
    air.pale.value = smooth(AT.breath - 1.2, AT.breath + 1.0, t) * (1 - smooth(AT.silk - 1.5, AT.silk + 2, t)) + smooth(AT.end - 9, AT.end - 1.5, t);
    air.flood.value = smooth(AT.solo - 0.3, AT.solo + 4.2, t) * (1 - smooth(AT.last - 1.5, AT.last + 3.5, t));
    air.gold.value = smooth(AT.last + 2, AT.gold + 5, t);
    air.red.value = smooth(AT.out - 0.5, AT.out + 4.5, t);
    // the river brings the pigments with it: a breath of them in the first chorus, all of them from the second verse on
    air.tint.value = 0.55 * smooth(AT.river + 1, AT.chorus1 + 2, t) + 0.45 * smooth(AT.plum, AT.cups, t);
    air.wash.value = mix(0.10, 0.45, smooth(AT.river, AT.chorus1, t)) + 0.45 * air.flood.value;
    // each flower on the paper opens quickly at first and then ever slower, as a wet drop spreads, and it dries a little paler
    const seenList = BLOOM_LIST.filter(({comes, goes}) => t > comes && t < goes + 2.6);
    for (let number = 0; number < BLOOMS; number += 1) {
      const one = seenList[number], more = air.bloomMore.value[number];
      more.y = 0;
      if (!one) continue;
      const age = t - one.comes, shape = isTall ? 1 : 0, seed = hash(BLOOM_LIST.indexOf(one) + 7);
      air.bloomAt.value[number].set(one.way[shape], one.high[shape], one.size * (isTall ? 0.92 : 1), seed * TURN + age * 0.006);
      air.bloomColour.value[number].set(one.colour);
      more.set(1 - Math.exp(-age / 2.4), (0.80 + 0.20 * Math.exp(-age / 6) + 0.10 * air.beat.value) * smooth(0, 0.5, age) * (1 - smooth(one.goes, one.goes + 2.4, t)), one.petals, seed);
    }
    // how much of the land stands: it comes with the first chorus, and the flood draws all of it again in one breath
    air.drawn.value = t < AT.silk ? stepAt(t, AT.chorus1 - 0.5, AT.plum - 1.5, 5) : t < AT.solo ? 0 : stepAt(t, AT.solo + 0.5, AT.solo + 7, 5);
    air.run.value = t < AT.river - 3 ? 0 : t < AT.breath + 1.2 ? mix(0.28, 1, smooth(AT.river - 1.5, AT.chorus1 + 5, t)) : t < AT.solo - 0.5 ? 0.30 + 0.12 * smooth(AT.silk, AT.solo, t) : mix(0.42, 1, smooth(AT.solo - 0.5, AT.solo + 4, t));
    air.wide.value = 0.75 + 0.35 * smooth(AT.chorus1, AT.verse2, t) + 0.9 * air.flood.value;
    air.flower.value = smooth(AT.wheel + 1.0, AT.wheel + 6.5, t) * (t < AT.last ? 1 : 0);
    plum.setDrawn(t < AT.plum - 1 ? 0 : t < AT.breath + 1.2 ? smooth(AT.plum - 0.8, AT.plum + 5.5, t) : t < AT.solo ? 0 : 1);
    plantLight.bloom.value = t;
    // what was washed out in the quiet part comes back with the flood: until then only the peonies stand
    const isAway = t >= AT.breath + 1.0 && t < AT.solo + 0.6;
    plantList.forEach(({meshList, setLevels, pitchList}, number) => {
      for (const mesh of meshList) mesh.visible = !(isAway && number !== 1) && !(t > AT.wheel + 2 && t < AT.last);          // from above only the flower on the paper is seen
      setLevels(pitchList.map((pitch) => song.bandAt(t, pitch)));
    });
    // rings and drops are ink by day and light at the flood
    const sign = air.flood.value * 2 - 1, much = 0.55 * Math.abs(sign) * Math.sign(sign);
    rings.near_.value.setRGB(much, much * 0.96, much * 0.88);
    rings.far_.value.setRGB(much * 0.6, much * 0.58, much * 0.52);
  }

  // The heron: the river's first wave writes it, it rises over the water, and it comes back once at the end, before the sun
  function flyHeron(t) {
    if (t >= AT.verse2 - 0.2 && t < AT.cups) {
      const share = (t - AT.verse2) / (AT.cups - AT.verse2), rise = smooth(0, 1, share);
      heron.fly({x: mix(8, 3.5, smooth(0, 0.35, share)) - 17 * smooth(0.45, 1, share), y: 1.4 + 11.5 * smooth(0, 0.7, rise), z: -6 + 5 * Math.sin(share * 3)}, {size: 7.2 * smooth(0, 0.10, share), heading: Math.PI + 0.25 - 0.4 * share, lean: 0.18 * Math.sin(share * 5), beat: t * 5.2, spread: mix(0.55, 1, smooth(0, 0.2, share))});
    } else if (t >= AT.solo + 5 && t < AT.wheel) {
      const share = (t - AT.solo - 5) / (AT.wheel - AT.solo - 5), way = -1.3 + 3.4 * share;
      heron.fly({x: Math.sin(way) * 12, y: 11.5 + 1.5 * Math.sin(share * 4), z: -4 - Math.cos(way) * 8}, {size: 6.5 * smooth(0, 0.08, share) * smooth(1, 0.94, share), heading: way, lean: 0.4, beat: t * 5.2});
    } else if (t >= AT.out + 3) {
      const share = (t - AT.out - 3) / (AT.end - AT.out - 5);
      heron.fly({x: mix(-34, 40, share), y: 17 + 5 * share, z: -42}, {size: 9.5 * (1 - smooth(0.9, 1, share)), heading: 0.1, lean: 0.10, beat: t * 4.6});
    } else heron.fly({x: 0, y: -900, z: 0}, {size: 0});
  }

  // Fine drops of ink that hang in the air by day, sparks of white at the flood, gold dust at the end
  function drawAirLights(t) {
    const {flood, gold, pale} = air, sign = flood.value * 2 - 1, here = Math.abs(sign) * (1 - pale.value) * smooth(AT.river, AT.chorus1, t);
    for (let number = 0; number < 420; number += 1) {
      const y = 18 - ((hash(number + 642) * 18 + t * (0.22 + 0.4 * hash(number + 643))) % 18), x = (hash(number + 640) - 0.5) * 54 + Math.sin(t * 0.4 + number) * 0.8, z = (hash(number + 641) - 0.55) * 48, isGold = hash(number + 645) < gold.value * 0.75;
      if (isGold) { const turn = 0.5 + 0.5 * Math.sin(t * 2.2 + number * 1.7); motes.add(x, y, z, -(0.07 + 0.08 * hash(number + 644)), -0.02, -0.22 + 0.10 * turn, -0.75, 0.9 * smooth(0, 1, y)); }
      else motes.add(x, y, z, -(0.035 + 0.06 * hash(number + 644) ** 3), sign * 0.8, sign * 0.78, sign * 0.70, 0.55 * here * smooth(0, 1, y));
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "paper", films: covers};
    dreamStage.answerWater(t, {strength: t < AT.red ? 0 : t >= AT.wheel + 3 && t < AT.last ? 0.2 : 0.5});
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to), sign = air.flood.value > 0.5 ? 1 : -1;
    if (drawn) facts.view = drawn[0];
    living.hide();
    // from above they would look flat, and at the end the paper is white again
    if (covers < 0.985 && study !== "land" && !(t > AT.wheel + 1 && t < AT.last) && t < AT.out) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.28});
    bed.hide();
    buds.hide();
    if (covers > 0.985 || (drawn && drawn[0] !== "river") || study === "land") return;
    if (t < AT.wheel + 2.5 || t >= AT.last) buds.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1.1, rim: 0.28});
    if (t < AT.wheel + 2.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), dancers: t >= AT.last && t < AT.gold ? THREE_LIST.map(([aside, z]) => ({x: aside * (isTall ? THREE_TALL : 1), z})) : undefined, glow: 0.25 + 0.20 * beatAt(t) + 0.35 * air.flood.value});
    if (drawn) return;          // at the river the flowers grow, and she is not there yet
    // `seconds`: from when to when the dance plays once. A dance that is longer than its scene goes on till the picture changes
    const dance = (move, seconds, more = {}, spark = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(0, {move, scene: seconds, ...more}, t), t, {strength: spark, colour: [0.9 * sign, 0.88 * sign, 0.8 * sign]});
    if (t < AT.near) { facts.view = "first"; dance("brush", [1.5, 14.2], {whole: smooth(1.5, 5.6, t)}, 0); }
    else if (t < AT.verse1) { facts.view = "near"; dance("near", [AT.near, 25.5], {}, 0.3); }
    else if (t < AT.river) { facts.view = "white"; dance("bow", [AT.verse1, 33.6]); }
    else if (t < AT.plum) { facts.view = "chorus"; dance("circle", [AT.chorus1, AT.plum]); }
    else if (t < AT.cups) { facts.view = "heron"; dance("wing", [AT.verse2, AT.cups]); }
    else if (t < AT.chorus2) { facts.view = "look"; dance("look", [82.4, 90.5]); }
    else if (t < AT.breath) { facts.view = "bamboo"; dance("brush", [AT.chorus2, AT.breath]); }
    else if (t < AT.silk) { facts.view = "hush"; dance("bow", [AT.breath, 107], {}, 0.2); }
    else if (t < AT.wheel) {
      facts.view = "solo";
      dance("solo", [AT.solo, AT.wheel], {}, 1.1);
    } else if (t < AT.last) {
      // one of her in each petal of the round flower, and one in its middle
      facts.view = "wheel";
      const eye = camera.position, here = smooth(3.4, 5.6, t - AT.wheel) * (1 - smooth(AT.last - 1.2, AT.last - 0.2, t));
      Array.from({length: PETALS}, (_, number) => { const way = number / PETALS * TURN; return {number, x: Math.sin(way) * 7.8, z: Math.cos(way) * 7.8}; })
        .sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z))
        .forEach(({number, x, z}, order) => dreamStage.showDancer(order + 1, {move: number % 2 ? "circle" : "brush", scene: [AT.wheel + 1.5 + number * 0.25, AT.last + number * 0.25], x, z, metres: 5.0, mirror: 0.15, whole: here, isTurned: number % 4 > 1, order: 3 + order * 0.05}, t));
      dance("wing", [AT.wheel, AT.last], {order: 3.6, metres: mix(TALL, 5.6, smooth(1, 6, t - AT.wheel)), mirror: mix(0.8, 0.2, smooth(1, 6, t - AT.wheel))}, 0.5);
    } else if (t < AT.gold) {
      facts.view = "three";
      THREE_LIST.forEach(([aside, z, late], number) => dreamStage.showDancer(number, {move: "circle", scene: [AT.last + late * 0.7 - 1.0, AT.gold + late * 0.7 - 1.4], x: aside * (isTall ? THREE_TALL : 1), z, isTurned: number === 1, order: 3 + number * 0.1}, t));
    } else { facts.view = "out"; dance("solo", [AT.out, AT.end], {x: isTall ? -0.8 : -3.0, whole: 1 - smooth(AT.end - 5, AT.end - 1.5, t)}, 0.4); }
  }

  // The picture comes out of white paper and goes back into it
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {white: {value: 0}, paperColour: air.paperColour}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float white; uniform vec3 paperColour; void main() { gl_FragColor = vec4(paperColour, white); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    const {eye, aim, fov, shot = {}, soft = 0} = t >= AT.red && t < AT.out ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    flyHeron(t);
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.white.value = Math.max(1 - smooth(0, 1.6, t), smooth(AT.end - 2, AT.end + 1.5, t));
    veil.visible = veil.material.uniforms.white.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall, aim));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
