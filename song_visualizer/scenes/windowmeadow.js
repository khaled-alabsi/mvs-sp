// Glass Butterflies: old coloured windows stand alone in a summer meadow, and the sun throws their colours on grass, tiles, flowers and on her. One pane after the other comes loose, folds
// into two wings and flies, until in the solo all windows let go at once. At the end the wings come home, and the windows are whole again.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, findHeadPlaces, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";
import {BED_DICT} from "../kit/windowmeadow-bed.js";
import {HAND_DICT} from "../kit/windowmeadow-hands.js";
import {FLOOR, WINDOW_LIST, buildAir, buildFloor, buildGrass, buildMeadow, buildSky, buildWildFlowers, buildWindows, meadowAt} from "../kit/windowmeadow-land.js";
import {buildFlowers, buildGinkgo} from "../kit/windowmeadow-plants.js";
import {SCENE_DICT} from "../kit/windowmeadow-scenes.js";
import {buildChimes, buildWings} from "../kit/windowmeadow-wings.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const TURN = Math.PI * 2;

// The song's own turns, from the moments its lines are sung. A slow beat is 0.65 seconds, four of them 2.61. It is loudest at 146
const AT = {loose: 7.8, first: 14.2, verse1: 21.01, colours: 31.46, chorus1: 41.25, lamps: 52.26, chimes: 62.78, wings: 68.64, verse2: 75.16, lace: 85.6, chorus2: 96.04, fans: 107.04, breath: 117.56, solo: 125.39, wheel: 138.44, last: 145.6, silk: 156.7, out: 167.13, end: 178.6};

// One day passes over the meadow: a rose dawn, morning, noon, an afternoon like honey, rain, a violet sky after the storm with the sun already through, and the evening
const MOODS = {
  dawn: {skyTop: 0x3a4aa4, skyLow: 0xf0a8a4, mistColour: 0xc890b8, cloudColour: 0xffc4c0, sunColour: 0xffb48c, sun: 1.02, clouds: 0.36, thrown: 1, rain: 0},
  honey: {skyTop: 0x3a78c0, skyLow: 0xf4d8a4, mistColour: 0xe4c08c, cloudColour: 0xfff0d4, sunColour: 0xffd890, sun: 1.26, clouds: 0.34, thrown: 1, rain: 0},
  storm: {skyTop: 0x1c2460, skyLow: 0x6c68c0, mistColour: 0x5a58a8, cloudColour: 0x8a7cc8, sunColour: 0xffd09c, sun: 1.36, clouds: 0.40, thrown: 1, rain: 0},
  morning: {skyTop: 0x3c86d6, skyLow: 0xbfdff2, mistColour: 0xd2e4ee, cloudColour: 0xffffff, sunColour: 0xffe9bf, sun: 1.18, clouds: 0.22, thrown: 1, rain: 0},
  noon: {skyTop: 0x2470d4, skyLow: 0xaad6f4, mistColour: 0xc4deee, cloudColour: 0xffffff, sunColour: 0xfff4dc, sun: 1.28, clouds: 0.30, thrown: 1, rain: 0},
  rain: {skyTop: 0x8a96a4, skyLow: 0xb6c0c8, mistColour: 0xb6c0c6, cloudColour: 0xc6ced4, sunColour: 0xdfe6ea, sun: 1.0, clouds: 1, thrown: 0, rain: 1},
  gold: {skyTop: 0x4c78b4, skyLow: 0xf2cf9a, mistColour: 0xeccb96, cloudColour: 0xffe4c0, sunColour: 0xffc878, sun: 1.30, clouds: 0.26, thrown: 1, rain: 0},
};
const MOOD_LIST = [[0, "dawn"], [AT.first, "dawn"], [AT.colours, "morning"], [AT.chorus1, "noon"], [AT.chimes, "noon"], [AT.lace, "honey"], [AT.fans + 5, "honey"], [AT.breath + 1.5, "rain"], [AT.solo - 1.2, "rain"], [AT.solo + 1.6, "storm"], [AT.wheel, "storm"], [AT.last + 1, "noon"], [AT.silk, "gold"], [200, "gold"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once, forwards, in its scene
const MOVE_DICT = {
  open: {clip: "eva-open", from: 0.1, to: 4.65},
  catch: {clip: "eva-catch", from: 0.1, to: 2.85, edge: 60},      // her skirt touches the clip's side for a moment: it goes over into air there. After it one would look under her raised leg
  caught: {clip: "eva-catch", from: 3.75, to: 4.9},
  land: {clip: "eva-land", from: 1.5, to: 3.8},                  // before it both arms are spread wide, which reads as a cross in front of the round window; after it she stands still
  flutter: {clip: "eva-flutter", from: 0.45, to: 3.05},           // it ends with sunken wings. After it she holds both arms straight out, which reads as a cross before church windows
  look: {clip: "eva-look", from: 0.3, to: 2.3, ...NEAR_BODY},
  wave: {clip: "eva-look", from: 2.3, to: 3.65, ...NEAR_BODY},    // after it her skirt flies out of the clip's side
  near: {clip: "eva-near", from: 0.65, to: 3.0, ...NEAR_BODY},
  unveil: {clip: "eva-near", from: 3.05, to: 3.87, ...NEAR_BODY}, // her hands open from her face. After it her head bends back out of sight
  solo: {clip: "eva-solo", from: 0.1, to: 8.4},
};

// The bed of flowers in which she dances: from when to when it stands. The grey rain takes it, and the sun after the storm brings it back
const BED_TIMES = [[9, AT.fans + 2], [AT.solo - 1.5, AT.wheel - 1.2], [AT.last - 4, 999]];

// Where the three of her stand, and how late each one dances: near enough to each other that the flowers stand round all of them
const THREE_LIST = [[-4.7, -3.2, 1], [4.7, -3.9, 2], [0, 2, 0]], THREE_TALL = 0.84;

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[10.9, AT.first, "h3-crack"], [25.6, 29.4, "h3-beads", {heart: [0.30, 0.68]}], [32.2, 35.6, "h3-wing"], [47.0, 50.2, "h3-drop"], [53.0, 57.0, "h3-openhand"], [78.9, 82.2, "h3-face", {part: [0.5, 0.96], bright: 1.3}], [91.2, 95.2, "h3-storywing"], [103.7, AT.fans, "h3-leaf", {part: [0.15, 0.78], heart: [0.63, 0.28]}], [118.2, 121.5, "h3-hand", {heart: 0.66, bright: 1.25, colour: [0.46, 0.52, 0.60], light: [0.60, 0.62, 0.66], much: 0.55, spared: 1}]];

// The plants that are alive stand in the meadow behind her, between the windows. `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-beads", aside: [13.6, 6.2], z: -11.4, high: 19, long: 8, phase: 0.3, comes: 15.5, moved: [{from: AT.solo, to: AT.wheel, aside: [13.6, 12.4]}, {from: AT.last, to: AT.silk, aside: [13.6, 8.4]}]},
  {clip: "h3-alone-wings", aside: [-13.4, -6.2], z: -11.8, high: 20, long: 9, phase: 0.7, comes: 42.4, moved: [{from: AT.solo, to: AT.wheel, aside: [-13.4, -12.0]}, {from: AT.last, to: AT.silk, aside: [-13.4, -11.2]}]},
];

const PETALS = 8, DANCERS = PETALS + 1, TALL = 7.5, PITCHES = 64;

// The parts that belong to the windows, the wings and the plants: she is not in them
const DRAWN_LIST = [["windows", 0, AT.first], ["colours", AT.colours, AT.chorus1], ["lamps", AT.lamps, AT.chimes], ["chimes", AT.chimes, AT.wings], ["lace", AT.lace, AT.chorus2], ["fans", AT.fans, AT.breath], ["silk", AT.silk, AT.out]];

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[-10, 2.4, 33], [-3, 3.4, 26]], aim: [[1, 4.6, -8], [0, 5.4, -10]], fov: 48},
  {from: AT.loose, eye: [[4.6, 5.6, -2.6], [2.0, 6.4, -5.4]], aim: [[0.4, 6.8, -18.6], [0.6, 7.2, -18.6]], fov: 46},
  {from: AT.first, eye: [[8, 3.0, 20], [2, 3.4, 18]], aim: [[0, 4.4, 0], [0, 4.6, 0]], fov: 48, back: 0.95},
  {from: AT.verse1, near: [0.32, 0.04], much: 0.020},
  {from: AT.colours, eye: [[7.5, 2.0, 11.5], [-4.5, 2.8, 11.0]], aim: [[-1.5, 0.2, -4], [-1.0, 1.8, -9]], fov: 54},
  {from: AT.chorus1, eye: [[-4, 2.8, 20], [3, 3.8, 23]], aim: [[0, 5.0, -4], [0, 6.0, -6]], fov: 52, back: 0.95},
  {from: AT.lamps, eye: [[-9.8, 3.6, 13.0], [-12.6, 3.9, 10.2]], aim: [[-15.8, 3.3, 3.4], [-16.4, 3.6, 3.0]], fov: 40, isAimSharp: true, focus: [-5.0, -6.0], much: 0.024},
  {from: AT.chimes, eye: [[-9, 5.6, -1.5], [-2, 6.8, 0.0]], aim: [[-4.6, 9.6, -17], [4.0, 9.8, -17]], fov: 50},
  {from: AT.wings, eye: [[6, 2.6, 19], [-1, 3.6, 21]], aim: [[0, 5.0, 0], [0, 5.6, -2]], fov: 50, back: 0.95},
  {from: AT.verse2, near: [-0.34, -0.04], much: 0.020},
  {from: AT.lace, eye: [[10.6, 3.9, 14.6], [12.1, 4.3, 12.8]], aim: [[15.6, 3.7, 6.4], [16.2, 3.9, 6.0]], fov: 42, isAimSharp: true, focus: [-3.7, -4.5], much: 0.028},
  {from: AT.chorus2, eye: [[7, 3.0, 20], [-3, 3.8, 23]], aim: [[0, 5.2, -5], [0, 6.0, -6]], fov: 52},
  {from: AT.fans, eye: [[5.6, 4.6, 12.5], [6.2, 6.6, 14.6]], aim: [[15.2, 6.6, -1.0], [14.8, 7.8, -1.0]], fov: 52, isAimSharp: true, focus: [-2.0, -2.0], much: 0.014},
  {from: AT.breath, eye: [[0, 3.2, 23], [0, 3.4, 19]], aim: [[0, 4.4, 0], [0, 4.4, 0]], fov: 46},
  {from: AT.solo, to: AT.wheel, turn: [-0.60, 0.56], far: [19, 16.4], high: [2.6, 5.2], fov: 52, back: 0.82},
  {from: AT.wheel},
  {from: AT.last, eye: [[5, 3.0, 22], [-3, 3.8, 21]], aim: [[0, 5.0, -2], [0, 5.4, -2]], fov: 50, back: 1.05, backWide: 0.88},
  {from: AT.silk, eye: [[-9.2, 5.0, 4.6], [-10.6, 5.2, 2.6]], aim: [[-15.4, 4.4, -3.6], [-15.9, 4.6, -4.0]], fov: 42, isAimSharp: true, focus: [-2.2, -2.6], much: 0.026},
  {from: AT.out, eye: [[1, 3.0, 20], [0, 5.6, 34]], aim: [[0, 5.2, -4], [0, 6.0, -10]], fov: 50},
];

// How many panes of a window have flown, as a share of all: a few in the first verse, more with each chorus, all of them in the solo, and none any more at the end
const goneAt = (place, t) => {
  const late = [0.9, 0.4, 0, 0.6, 1.1][place], up = (place === 2 && t > AT.loose + 1.0 ? 0.0135 : 0) + 0.055 * smooth(AT.loose + 0.6, AT.colours, t - late) + 0.16 * smooth(AT.chorus1, AT.chorus1 + 7, t - late) + 0.12 * smooth(AT.chimes, AT.verse2, t - late) + 0.18 * smooth(AT.chorus2, AT.chorus2 + 8, t - late);

  return Math.min(1.03, up + 0.52 * smooth(AT.solo - 0.2, AT.solo + 2.6, t - late * 0.7)) * (1 - smooth(AT.out - 3.5, AT.out + 6.0, t - late * 0.5));
};

export async function buildWindowmeadow({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.0, glowRadius: 0.5, glowFrom: 0.98, tallWider: 1.45, contrast: 0.4, corner: 0.35, hasFocus: true});
  const {scene, camera, isTall} = stage, {uniforms: air, paneList, castOn} = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "land" ? {} : await loadDances("windowmeadow", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 1});
  const motes = buildMotes(9000), plantLight = buildFlowerLight();
  motes.points.renderOrder = 5;

  // ---------- the garden: columbines on the left, hibiscus behind them, scabious on the right, and the ginkgo behind it ----------
  const GINKGO = {x: 16.2, z: -1.6}, standList = [{...GINKGO, room: 2.4}, ...WINDOW_LIST.map(({x, z}) => ({x, z, room: 3.0}))], addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < 900 && list.length < most; number += 1) {
      const {x, z, ...more} = findSpot(number * 7 + first);
      if (Math.hypot(x, z) < FLOOR + 0.6 || LIVING_LIST.some((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) < 4.2) || standList.some((one) => Math.hypot(one.x - x, one.z - z) < Math.max(room, one.room))) continue;
      list.push({x, y: meadowAt(x, z) - 0.03, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
      standList.push({x, z, room});
    }

    return list;
  };
  const lampList = addPatch(17, 3000, 1.75, (number) => { const x = -13.2 - 7 * hash(number), z = 1.5 + 7.5 * hash(number + 1); return {x, z, size: 3.7 + 1.4 * hash(number + 2), turn: -0.5 + 0.6 * (hash(number + 3) - 0.5), way: AT.lamps - 11 + 6 * hash(number + 4)}; });
  const laceList = addPatch(22, 5000, 1.45, (number) => { const x = 12.6 + 7.5 * hash(number), z = 2.0 + 8.0 * hash(number + 1); return {x, z, size: 4.0 + 1.3 * hash(number + 2), turn: 0.45 + 0.6 * (hash(number + 3) - 0.5), way: AT.lace - 12 + 6 * hash(number + 4)}; });
  const silkList = addPatch(16, 7000, 2.0, (number) => { const x = -12.6 - 6 * hash(number), z = -7.5 + 5.5 * hash(number + 1); return {x, z, size: 5.2 + 1.3 * hash(number + 2), turn: -0.62 + 0.5 * (hash(number + 3) - 0.5), way: AT.silk - 13 + 6 * hash(number + 4)}; });
  const plantList = [["columbine", lampList, [0x5a4fd8, 0xc0509c]], ["scabious", laceList, [0x7f8af0, 0xb48ae8]], ["hibiscus", silkList, [0xf0943a, 0xf2c23c]]].map(([kind, list, tones]) => ({...buildFlowers(air, kind, list, plantLight, {tones}), pitchList: list.map(({seed}) => seed)}));
  const ginkgo = buildGinkgo(air, plantLight, {...GINKGO, y: meadowAt(GINKGO.x, GINKGO.z), high: 11, opens: [-30, 6]});
  plantList.push({...ginkgo, pitchList: ginkgo.spotList.map(({seed}) => seed)});
  const bladeList = Array.from({length: 34000}, (_, number) => { const way = hash(number) * TURN, far = FLOOR - 0.6 + 24 * hash(number + 0.5) ** 1.5; return {x: Math.sin(way) * far, z: Math.cos(way) * far, high: 0.32 + 0.60 * hash(number + 0.7), seed: hash(number + 0.9)}; }).filter(({x, z}) => Math.hypot(x, z) > FLOOR + 0.55 * Math.sin(Math.atan2(x, z) * 3 + 1) + 0.40 * Math.sin(Math.atan2(x, z) * 7 + 0.4) + 0.22 * Math.sin(Math.atan2(x, z) * 17) - 0.05);
  // wild flowers in drifts of one or two kinds: poppies, cornflowers, daisies, buttercups and mallows, thickest a few steps behind the tiles
  const wildColours = [0xf0482e, 0x6478f0, 0xfaf4e4, 0xffd040, 0xd878cc].map((colour) => new THREE.Color(colour)), wildList = [];
  for (let number = 0; wildList.length < 5200 && number < 40000; number += 1) {
    const drift = Math.floor(hash(number + 11) * 150), middle = hash(drift + 500) * TURN, away = FLOOR + 1.2 + 23 * hash(drift + 600) ** 1.4, spread = 0.9 + 2.6 * hash(drift + 700), x = Math.sin(middle) * away + (hash(number + 12) + hash(number + 13) - 1) * spread * 1.6, z = Math.cos(middle) * away + (hash(number + 14) + hash(number + 15) - 1) * spread, seed = hash(number + 16);
    if (Math.hypot(x, z) < FLOOR + 1.1) continue;
    const kind = Math.floor(hash(drift + (hash(number + 17) < 0.8 ? 800 : 900)) * 5);
    wildList.push({x, z, high: 0.42 + 0.42 * hash(number + 18), size: 0.055 + 0.085 * hash(number + 19) ** 1.4, seed: [0.1, 0.5, 0.9, 0.5, 0.2][kind] + 0.1 * (seed - 0.5), colour: wildColours[kind].clone().multiplyScalar(0.62 + 0.45 * hash(number + 20)).lerp(wildColours[4], 0.18 * hash(number + 21))});
  }
  const chimes = buildChimes(air, {count: PITCHES, colourList: [0xd83a4a, 0xf0b430, 0x23a070, 0x20a8b8, 0x2f6ae0, 0x8a4fd0]}), wings = buildWings(air, paneList.length + 4);
  scene.add(buildSky(air), ...buildFloor(air), buildMeadow(air), buildGrass(air, bladeList), buildWildFlowers(air, wildList), ...buildWindows(air), ...chimes.meshList, ...plantList.flatMap(({meshList}) => meshList), ...wings.meshList, motes.points);

  // ---------- the flock: when each pane leaves its window and when it comes home ----------
  const flockList = paneList.map((pane, number) => {
    let leave = 1e9, home = 1e9;
    for (let t = 0; t < AT.end + 4; t += 0.04) { const isGone = pane.order * 1.02 < goneAt(pane.window, t); if (isGone && leave > 1e8) leave = t; if (!isGone && leave < 1e8 && t > AT.out - 4 && home > 1e8) home = t; }
    return {...pane, leave, home, number, face: V(Math.sin(pane.turn), 0, Math.cos(pane.turn)), own: [1, 2, 3, 4, 5].map((one) => hash(number * 5 + one))};
  });
  const FIRST = flockList.filter(({window: place}) => place === 2).sort((one, two) => one.leave - two.leave)[0];
  // the fields of the round window on the floor on which wings come down
  const FIELD_LIST = [[1, 8], [3, 16], [5, 32]].flatMap(([ring, count]) => Array.from({length: count}, (_, one) => { const way = (one + 0.5 - 0.5 * (ring % 2)) / count * TURN, far = (ring + 0.5) / 6 * 11.6; return V(Math.sin(way) * far, 0.16, -Math.cos(way) * far); }));
  function roamAt({own, number}, t) {
    // over the meadow in slow wide rounds, high and low, faster and higher in the choruses
    const way = own[0] * TURN + t * (0.10 + 0.13 * own[1]) * (number % 3 ? 1 : -1), far = 8.5 + 11 * own[2] + 1.4 * Math.sin(t * 0.7 + number);
    const place = V(Math.sin(way) * far, 2.4 + 9.5 * own[3] ** 1.3 + 0.9 * Math.sin(t * (0.8 + own[4]) + number * 2), Math.cos(way) * far * 0.80 - 2.5);
    // the scarf: a band of colour that winds round her twice from the ground to over her head
    const scarf = smooth(AT.solo + 1.8, AT.solo + 5, t) * (1 - smooth(AT.wheel - 0.6, AT.wheel + 2.0, t));
    if (scarf > 0) {
      const share = (own[0] + t * 0.045) % 1, turn = share * TURN * 2.1 - t * 0.75, wide = 4.2 + 2.6 * share + 2.4 * (own[1] - 0.5);
      place.lerp(V(Math.sin(turn) * wide, 0.9 + share * 10.5 + 2.4 * (own[2] - 0.5) + 0.3 * Math.sin(t * 2 + number), Math.cos(turn) * wide * 0.9), scarf * (number % 5 ? 1 : 0.15));
    }
    const down = smooth(AT.wheel + 0.6, AT.wheel + 3.0, t - own[4] * 1.2) * (1 - smooth(AT.last - 1.4, AT.last + 0.8, t - own[3] * 0.8));
    if (down > 0) { const field = FIELD_LIST[(number * 37) % paneList.length]; if (field) place.lerp(field, down); else place.lerp(V(Math.sin(way) * (15 + 7 * own[2]), 1.2 + 5 * own[3], Math.cos(way) * (15 + 7 * own[2])), down); }

    return place;
  }
  function placeAt(one, t) {
    const age = t - one.leave, free = smooth(0.2, 3.4, age), back = one.home > 1e8 ? 0 : smooth(one.home - 4.2, one.home, t), pane = V(one.x, one.y, one.z), roam = roamAt(one, t);
    // out of the frame towards us, a moment of hanging still, then up and away
    // (the first one stays before the window, so that one can look at it)
    if (one === FIRST && t < AT.first + 1) return pane.clone().addScaledVector(one.face, 0.12 + 3.0 * smooth(0.1, 4.0, age)).add(V(0.7 * Math.sin(age * 1.1), 0.9 * smooth(0.6, 4, age) + 0.16 * Math.sin(age * 2.6) * smooth(0.5, 1.5, age), 0));
    const away = pane.clone().addScaledVector(one.face, 0.12 + 1.6 * smooth(0.1, 2.4, age)).add(V(0.4 * Math.sin(age * 2 + one.number), 0.5 * smooth(0.5, 2.4, age) - 0.25 * Math.sin(Math.PI * smooth(0, 1.2, age)), 0));

    return away.lerp(roam, free * free * (3 - 2 * free)).lerp(pane.addScaledVector(one.face, 0.08), back * back);
  }
  const sight = V(), toEye = V();
  function flyWings(t) {
    wings.clear();
    const eye = camera.position, isShown = facts.isDancing;
    for (const one of flockList) {
      const age = t - one.leave;
      if (age < 0 || t >= one.home) continue;
      const here = placeAt(one, t), next = placeAt(one, t + 0.06).sub(here), speed = next.length() / 0.06, unfold = smooth(0.0, 1.1, age) * (one.home > 1e8 ? 1 : 1 - smooth(one.home - 0.9, one.home, t)), isDown = here.y < 0.35 && speed < 0.6;
      // none flies close before the eye, and none between the eye and her
      let size = one.size * mix(1.0, 1.25 + 0.35 * one.own[1], unfold); const away = here.distanceTo(eye); size *= smooth(2.4, 4.4, away) * mix(1, 0.78, smooth(AT.solo + 2, AT.solo + 5, t) * (1 - smooth(AT.wheel, AT.wheel + 2, t)));
      if (isShown) { sight.set(0, 4.2, 0).sub(eye); toEye.copy(here).sub(eye); const along = clamp(toEye.dot(sight) / sight.lengthSq(), 0, 1); if (along < 0.97) size *= smooth(1.6, 2.6, Math.abs(toEye.x * sight.z - toEye.z * sight.x) / Math.hypot(sight.x, sight.z)); }
      // it beats its wings, and now and then it glides
      const beat = t * (9 + 5 * one.own[4]) + one.number * 3, glide = smooth(0.2, 0.7, Math.sin(t * 0.9 + one.number * 1.7)), flap = isDown ? 0.55 + 0.40 * Math.sin(t * 1.6 + one.number) : mix(0.28 + 0.62 * Math.sin(beat), 0.12 + 0.08 * Math.sin(beat * 0.3), glide), flat = Math.PI / 2;
      const heading = speed > 0.05 ? Math.atan2(next.x, next.z) : one.own[0] * TURN, lean = isDown ? 0 : -clamp(next.y / Math.max(0.01, Math.hypot(next.x, next.z)), -0.9, 0.9) * 0.7 - 0.35;
      wings.add(here, {size, heading: mixTurn(one.turn, heading, unfold), lean: mix(-flat, lean, unfold), roll: 0.35 * Math.sin(t * 0.8 + one.number) * unfold, flap: flap * unfold, shape: unfold, colour: one.colour, glow: 0.10 * beatAt(t) + 0.5 * Math.exp(-age * 1.6) + 0.35 * song.bandAt(t, one.own[2])});
    }
    // in the grey quiet part one is left with her. It comes down before her and waits
    if (t > AT.breath + 0.5 && t < AT.solo + 1.5) {
      const share = smooth(AT.breath + 0.5, AT.breath + 5, t), up = smooth(AT.solo - 0.8, AT.solo + 1.4, t); wings.add(V(mix(5, 1.9, share) + 0.15 * Math.sin(t * 1.1), mix(9, 5.1, share) + 0.18 * Math.sin(t * 1.7) + 6 * up, 1.9), {size: 0.75 * smooth(AT.breath + 0.5, AT.breath + 1.5, t) * (1 - up), heading: -0.7 + 0.2 * Math.sin(t * 0.5), lean: -0.5, flap: 0.5 + 0.42 * Math.sin(t * 5), colour: LAST_ONE, glow: 0.55});
    }
    wings.finish();
  }
  const mixTurn = (from, to, share) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share, LAST_ONE = new THREE.Color(0xf4b52c);

  let warm = [1, 1, 1];
  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: FLOOR - 0.8, tall: TALL, isGroundOpen: true, ringColours: [[0.42, 0.40, 0.34], [0.20, 0.22, 0.26]], seamColour: [0.9, 0.85, 0.7], sparkColour: [1.0, 0.85, 0.45], rim: 0.55, lights: (beat) => brighten(findLights(beat, warm))});
  const livingSpots = placeLivingPlants(LIVING_LIST, {isTall, groundAt: meadowAt}), living = buildLivingPlants(scene, dances, livingSpots);

  const bed = buildFlowerBed(scene, await loadBed("windowmeadow", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 11, livingList: LIVING_LIST}), {time: air.time, mirror: 0.12});

  // The light on her and on the living plants. The colours of the window that stands between her and the sun lie on her, stronger on the side of the sun
  function findLights(beat, thrown = [1, 1, 1]) {
    const low = air.skyLow.value, sun = air.sunColour.value, bright = 1 - 0.75 * air.clouds.value;
    return {left: [0.34 + low.r * 0.34, 0.34 + low.g * 0.34, 0.36 + low.b * 0.34], right: [0.30 + thrown[0] * sun.r * bright * (0.62 + beat * 0.10), 0.29 + thrown[1] * sun.g * bright * (0.58 + beat * 0.08), 0.28 + thrown[2] * sun.b * bright * (0.58 + beat * 0.06)], top: [0.20 + low.r * 0.24, 0.20 + low.g * 0.24, 0.20 + low.b * 0.24]};
  }
  // She wears ivory beside flowers in full colours: in the light of the flowers alone her dress would look grey
  const brighten = (lights) => Object.fromEntries(Object.entries(lights).map(([side, colour]) => [side, colour.map((value) => value * 1.22)]));
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back + 0.2 : 1);
    if (shot.from === AT.wheel) {
      const up = smooth(0, 0.42, share), way = 0.2 - share * 0.9, far = mix(18, 23, up) * (isTall ? 1.1 : 1), high = mix(4, 16.5, up) * (isTall ? 1.12 : 1);      // no steeper: she is filmed from the front, and from straight above she would look pressed flat
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(3.8, 0.8, up), 0), fov: mix(52, 46, up)};
    }
    if (shot.from === AT.loose) {
      // before the round window: one pane comes loose, and the eye goes with it
      const pane = V(FIRST.x, FIRST.y, FIRST.z), wing = placeAt(FIRST, Math.max(t, FIRST.leave)), far = isTall ? 1.25 : 1;
      return {eye: pane.clone().add(V(2.4 - 1.6 * soft, -0.7 + 0.6 * soft, (8.2 - 1.6 * soft) * far)), aim: pane.clone().lerp(wing, 0.55), fov: 40};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 4.6, 0), fov: shot.fov};
    }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color();
  function setAir(t) {
    const [one, two, share] = moodAt(t);
    air.time.value = t;
    air.beat.value = beatAt(t);
    for (const name of ["skyTop", "skyLow", "mistColour", "cloudColour", "sunColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    air.sunColour.value.multiplyScalar(mix(one.sun, two.sun, share));
    for (const name of ["clouds", "thrown", "rain"]) air[name].value = mix(one[name], two[name], share);
    // the sun wanders over the song, and with it the colours over the floor; at the end it stands low
    air.sunWay.value.set(mix(0.42, -0.30, t / AT.end), mix(0.44, 0.30, smooth(AT.last, AT.out, t)), -0.87).normalize();
    air.gone.value = WINDOW_LIST.map((_, place) => goneAt(place, t));
    air.rose.value = smooth(AT.wheel + 0.8, AT.wheel + 5.0, t) * (1 - smooth(AT.last - 1.0, AT.last + 0.6, t));
    warm = castOn(0, 3.9, 0.2);
    plantLight.bloom.value = t;
    ginkgo.setFlight(Math.max(0, t - AT.fans - 1.4));
    plantList.forEach(({setLevels, pitchList}) => setLevels(pitchList.map((pitch) => song.bandAt(t, pitch))));
    chimes.setLevels(Array.from({length: PITCHES}, (_, number) => clamp(song.bandAt(t, number / (PITCHES - 1)) * 1.25)));
  }

  // Seeds and dust of flowers that hang in the sunlight, and drops of rain in the grey part
  function drawAirLights(t) {
    const here = 1 - air.clouds.value, wet = air.rain.value;
    for (let number = 0; number < 300; number += 1) {
      const y = 0.4 + ((hash(number + 642) * 13 + t * (0.10 + 0.20 * hash(number + 643))) % 13), x = (hash(number + 640) - 0.5) * 50 + Math.sin(t * 0.4 + number) * 1.2 + t * 0.12, z = (hash(number + 641) - 0.55) * 44, glint = 0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7);
      motes.add(((x + 25) % 50) - 25, y, z, -(0.030 + 0.05 * hash(number + 644) ** 3), 1.0, 0.92, 0.70, 0.60 * here * glint * smooth(0, 1, y - 0.4) * smooth(13.4, 11, y));
    }
    if (wet > 0.02) for (let number = 0; number < 1100; number += 1) { const y = 16 - ((hash(number + 942) * 16 + t * (11 + 4 * hash(number + 943))) % 16); for (let part = 0; part < 3; part += 1) motes.add((hash(number + 940) - 0.5) * 44 + 0.02 * part, y + part * 0.10, (hash(number + 941) - 0.45) * 44, -0.026, 0.75, 0.80, 0.86, 0.35 * wet); }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "meadow", films: covers, isDancing: false};
    dreamStage.answerWater(t, {strength: t < AT.first ? 0 : t >= AT.wheel + 2 && t < AT.last ? 0.15 : 0.6});
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    if (drawn) facts.view = drawn[0];
    living.hide();
    if (covers < 0.985 && study !== "land" && !(t > AT.wheel + 1 && t < AT.last)) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    if (t < AT.wheel + 2.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.22 + 0.18 * beatAt(t),
      dancers: [...(t >= AT.last && t < AT.silk ? THREE_LIST.map(([aside, z]) => ({x: aside * (isTall ? THREE_TALL : 1), z})) : [{x: 0, z: 0}]), ...(isTall ? [] : findHeadPlaces(livingSpots, t))]});
    // `seconds`: from when to when the dance plays once. A dance that is longer than its scene goes on till the picture changes
    const spark = tint.setHSL((t * 0.03) % 1, 0.75, 0.62), dance = (move, seconds, more = {}, strength = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(0, {move, scene: seconds, ...more}, t), t, {strength, colour: [spark.r, spark.g, spark.b]});
    if (t < AT.verse1) { facts.view = "first"; dance("open", [AT.first, AT.verse1], {whole: smooth(AT.first - 0.1, AT.first + 1.6, t)}); }
    else if (t < 27.5) { facts.view = "near"; dance("near", [AT.verse1, 26.2], {}, 0.4); }
    else if (t < AT.colours) { facts.view = "near"; dance("unveil", [29.0, AT.colours], {}, 0.4); }   // the beads stand between the two parts of this dance
    else if (t < 48.6) { facts.view = "chorus"; dance("catch", [AT.chorus1, 48.0]); }
    else if (t < AT.lamps) { facts.view = "chorus"; dance("caught", [49.2, AT.lamps]); }          // the close view stands between the two parts of this dance
    else if (t < AT.verse2) { facts.view = "wings"; dance("flutter", [AT.wings, AT.verse2]); }
    else if (t < 80.5) { facts.view = "look"; dance("look", [AT.verse2, 79.2], {}, 0.4); }
    else if (t < AT.lace) { facts.view = "look"; dance("wave", [81.9, AT.lace], {}, 0.4); }        // the close view of her face stands between the two parts of this dance
    else if (t < AT.fans) { facts.view = "ring"; dance("open", [AT.chorus2, AT.fans]); }
    else if (t < AT.solo) { facts.view = "breath"; if (t > 121.2) dance("land", [121.2, AT.solo], {}, 0.1); }   // the rain alone, the hand, then she
    else if (t < AT.wheel) {
      facts.view = "solo";
      dance("solo", [AT.solo, AT.wheel], {}, 1.0);
    } else if (t < AT.last) {
      // one of her in every second field of the round window, and one in its middle
      facts.view = "wheel";
      const eye = camera.position, here = smooth(3.0, 5.2, t - AT.wheel) * (1 - smooth(AT.last - 1.2, AT.last - 0.2, t));
      Array.from({length: PETALS}, (_, number) => { const way = number / PETALS * TURN; return {number, x: Math.sin(way) * 7.8, z: Math.cos(way) * 7.8}; })
        .sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z))
        .forEach(({number, x, z}, order) => dreamStage.showDancer(order + 1, {move: number % 2 ? "open" : "catch", scene: [AT.wheel + 1 + number * 0.25, AT.last + number * 0.25], x, z, metres: 5.0, mirror: 0.12, whole: here, isTurned: number % 4 > 1, order: 3 + order * 0.05}, t));
      dance("land", [AT.wheel, AT.last - 0.6], {order: 3.6, whole: 1 - smooth(AT.last - 1.1, AT.last - 0.6, t), metres: mix(TALL, 5.6, smooth(1, 6, t - AT.wheel)), mirror: mix(0.8, 0.2, smooth(1, 6, t - AT.wheel))}, 0.5);
    } else if (t < AT.silk) {
      facts.view = "three";
      THREE_LIST.forEach(([aside, z, late], number) => dreamStage.showDancer(number, {move: "flutter", scene: [AT.last + late * 0.7 - 1.0, AT.silk + late * 0.7 - 1.4], x: aside * (isTall ? THREE_TALL : 1), z, isTurned: number === 1, order: 3 + number * 0.1}, t));
    } else { facts.view = "out"; dance("flutter", [AT.out, AT.end - 4.0], {whole: 1 - smooth(AT.end - 4.4, AT.end - 1.2, t)}, 0.4); }
  }

  // The picture comes out of white light and goes back into it
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {white: {value: 0}, light: {value: new THREE.Color(1, 0.97, 0.90)}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float white; uniform vec3 light; void main() { gl_FragColor = vec4(light, white); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    const {eye, aim, fov, shot = {}, soft = 0} = t < AT.out ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    drawAirLights(t);
    drawDance(t);
    flyWings(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.white.value = Math.max(1 - smooth(0, 1.8, t), smooth(AT.end - 2.2, AT.end + 1.2, t));
    veil.visible = veil.material.uniforms.white.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall, aim));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
