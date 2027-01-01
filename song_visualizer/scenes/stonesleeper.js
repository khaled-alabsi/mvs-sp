// The Mountain Turns in Its Sleep: a giant of stone lies on his side round a valley and breathes, and she dances on the shallow lake in his open hand. Snow melts, edelweiss, gentians and pasque
// flowers open on his palm, the larches on his arm turn golden in one wave, and in the last chorus he rolls over, his shoulder sinks and the sun comes out behind it.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";
import {buildAir, buildSky} from "../kit/stonesleeper-air.js";
import {BED_DICT} from "../kit/stonesleeper-bed.js";
import {HAND_DICT} from "../kit/stonesleeper-hands.js";
import {NAME, buildBirds, buildGrass, buildLake, buildLand, buildWoods, heightAt, woodAt} from "../kit/stonesleeper-land.js";
import {buildFlowers, buildLarch} from "../kit/stonesleeper-plants.js";
import {SCENE_DICT} from "../kit/stonesleeper-scenes.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

// The song's own turns, from the moments its lines are sung. A slow beat is 0.83 seconds, and one breath of the giant sixteen of them
const AT = {held: 8.0, edelweiss: 16.0, shoulder: 26.0, verse1: 35.2, pines: 42.0, chorus1: 48.4, gentian: 62.2, name: 72.8, verse2: 79.6, larch: 93.4, hush: 104.0, pasque: 114.0, solo: 124.0, above: 135.0, last: 146.3, sun: 158.4, alone: 168.2, rise: 172.0, end: 179.2};
const BREATH = 13.3;

// `way`: where the sun stands; `shadow`: up to which height the mountain's own shadow lies
const MOODS = {
  snow: {skyTop: 0x17346c, skyLow: 0x86a8d6, cloudColour: 0x8ea8d0, mistColour: 0x7e9cc6, sunColour: 0xc8786a, way: [0.55, 0.30, 0.78], stars: 0.75, clouds: 0.30, murk: 0.0020, shadow: 62, disc: 0},
  mist: {skyTop: 0x3c6cb8, skyLow: 0xf2c4c0, cloudColour: 0xffdcd4, mistColour: 0xc4aed4, sunColour: 0xf4b488, way: [0.66, 0.45, 0.60], stars: 0, clouds: 0.50, murk: 0.0024, shadow: 34, disc: 0},
  green: {skyTop: 0x2f78b4, skyLow: 0xb8dce0, cloudColour: 0xffffff, mistColour: 0xb4d0cc, sunColour: 0xf0deb0, way: [0.60, 0.58, 0.55], stars: 0, clouds: 0.42, murk: 0.0020, shadow: -20, disc: 0},
  gold: {skyTop: 0x2e6ea6, skyLow: 0xf0d49a, cloudColour: 0xfff0d2, mistColour: 0xe8cc98, sunColour: 0xffc474, way: [0.80, 0.34, 0.42], stars: 0, clouds: 0.36, murk: 0.0022, shadow: -20, disc: 0},
  hush: {skyTop: 0x355c9c, skyLow: 0xdcaaa8, cloudColour: 0xe8b0a8, mistColour: 0xa894b4, sunColour: 0xd87c5c, way: [-0.115, 0.335, -0.935], stars: 0.15, clouds: 0.50, murk: 0.0026, shadow: 58, disc: 1},
  open: {skyTop: 0x5684c4, skyLow: 0xdcd0d8, cloudColour: 0xf0c4b8, mistColour: 0xb8acc8, sunColour: 0xe0906c, way: [-0.115, 0.335, -0.935], stars: 0.05, clouds: 0.50, murk: 0.0018, shadow: 50, disc: 1},
  sunrise: {skyTop: 0x3a74bc, skyLow: 0xf8c49c, cloudColour: 0xffd2a8, mistColour: 0xdcb0a8, sunColour: 0xff9c50, way: [-0.115, 0.345, -0.930], stars: 0, clouds: 0.46, murk: 0.0020, shadow: -20, disc: 1},
  day: {skyTop: 0x3a88c8, skyLow: 0xf6dcc0, cloudColour: 0xfff2dc, mistColour: 0xe4d2c6, sunColour: 0xffc47c, way: [-0.110, 0.420, -0.900], stars: 0, clouds: 0.42, murk: 0.0022, shadow: -20, disc: 1},
};
const MOOD_LIST = [[0, "snow"], [AT.edelweiss, "snow"], [AT.verse1 - 1, "mist"], [AT.pines, "mist"], [AT.chorus1 + 2, "green"], [AT.verse2 + 4, "green"], [AT.larch, "gold"], [AT.hush + 5, "gold"], [AT.pasque + 5, "hush"], [AT.above - 2, "hush"], [AT.above + 4, "open"], [AT.last - 2, "open"], [AT.last + 0.5, "hush"], [AT.last + 9, "sunrise"], [AT.alone, "sunrise"], [AT.end - 3, "day"], [200, "day"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once, forwards, in its scene
const MOVE_DICT = {
  wake: {clip: "eva-wake", from: 0.1, to: 4.9},
  near: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY},
  turn: {clip: "eva-turn", from: 0.1, to: 4.9},
  look: {clip: "eva-look", from: 0.1, to: 4.9, ...NEAR_BODY},
  solo: {clip: "eva-solo", from: 0.1, to: 8.2},
  roll: {clip: "eva-roll", from: 0.1, to: 4.9},
  breathe: {clip: "eva-breathe", from: 0.1, to: 4.9},
  rise: {clip: "eva-rise", from: 0.1, to: 4.9},
};

// The bed of flowers in which she dances: from when to when it stands
const BED_TIMES = [[AT.verse1 - 4, AT.pines + 1], [AT.chorus1 - 5, AT.gentian + 1], [AT.verse2 - 5, AT.larch + 1], [AT.hush - 5, AT.pasque + 1], [AT.solo - 3, AT.above + 1], [AT.last - 5, AT.sun + 1], [AT.alone - 4, 999]];

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[12.8, AT.edelweiss, "h3-twig"], [31.8, AT.verse1, "h3-breath"], [58.6, AT.gentian, "h3-moss"], [69.4, AT.name, "h3-gentian"], [83.0, 86.4, "h3-drum"], [89.8, AT.larch, "h3-palm"], [100.5, AT.hush, "h3-larch"], [107.2, 110.8, "h3-collars"], [120.6, AT.solo, "h3-pasque"], [150.8, 154.2, "h3-rollers"], [164.8, AT.alone, "h3-face"]];

// The plants that are alive stand on his palm behind the lake. `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-snowhood", aside: [-11.0, -7.0], z: -16.0, high: 15, long: 9, phase: 0.2, comes: 37.0, moved: [{from: AT.last, to: AT.sun, aside: [-13.8, -10.4]}]},
  {clip: "h3-alone-antler", aside: [12.4, 7.6], z: -20.0, high: 17, long: 8, phase: 0.7, comes: 49.4,
    moved: [{from: AT.solo, to: AT.above + 1.5, aside: [12.4, 13.4]}, {from: AT.last, to: AT.sun, aside: [15.2, 10.9]}]},
];

const DANCERS = 3, TALL = 7.5;

// The parts that belong to the mountain and the plants: nobody dances in them
const DRAWN_LIST = [["ridge", 0, AT.held], ["held", AT.held, AT.edelweiss], ["edelweiss", AT.edelweiss, AT.shoulder], ["shoulder", AT.shoulder, AT.verse1], ["pines", AT.pines, AT.chorus1], ["gentian", AT.gentian, AT.name], ["name", AT.name, AT.verse2], ["larch", AT.larch, AT.hush], ["pasque", AT.pasque, AT.solo], ["sun", AT.sun, AT.alone]];

// Where the old larch and the three beds of flowers stand
const LARCH = {x: -21, z: -13.5}, BEDS = {edelweiss: {x: -11.5, z: 14.0}, gentian: {x: 12.0, z: 13.6}, pasque: {x: 11.5, z: -15.0}};

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[14, 7.0, 30], [6, 9.5, 27]], aim: [[4, 26, -100], [-2, 28, -100]], fov: 50, back: 1.0},
  {from: AT.held, eye: [[-13.6, 6.6, -4.6], [-14.2, 6.9, -5.4]], aim: [[-19.6, 7.8, -11.4], [-19.8, 7.8, -11.6]], fov: 44},
  {from: AT.edelweiss, eye: [[-8.6, 3.0, 19.4], [-9.2, 2.8, 18.5]], aim: [[-11.8, 1.9, 13.2], [-11.8, 2.1, 12.6]], aimTall: [[-10.7, 1.9, 13.0], [-10.4, 2.1, 12.6]], fov: 42, back: 1.0, isAimSharp: true, focus: [-2.6, -4.0], focusTall: [-2.4, -3.6], much: 0.026},
  {from: AT.shoulder, eye: [[-10, 15, 4], [-16, 21, -8]], aim: [[-16, 38, -110], [-14, 44, -110]], fov: 50},
  {from: AT.verse1, eye: [[5, 4.6, 24], [1, 4.0, 21]], aim: [[-1.6, 6.4, 0], [-0.8, 6.6, 0]], fov: 48, back: 0.84, backWide: 0.80},
  {from: AT.pines, eye: [[-22, 15, -10], [-32, 19, -20]], aim: [[-46, 13, -50], [-56, 18, -66]], fov: 50},
  {from: AT.chorus1, eye: [[-6, 5.0, 26], [2, 5.8, 25]], aim: [[0.8, 7.4, -4], [-0.6, 8.2, -4]], fov: 54, back: 0.90, backWide: 0.76},
  {from: AT.gentian, eye: [[8.4, 3.2, 19.4], [9.4, 3.5, 18.9]], aim: [[12.2, 1.7, 12.8], [12.4, 1.8, 12.6]], fov: 42, isAimSharp: true, focus: [-3.4, -3.4], much: 0.026},
  {from: AT.name, eye: [[58, 24, -8], [70, 26, -20]], aim: [[90, 26, -106], [92, 27, -106]], fov: 42, back: 1.05},
  {from: AT.verse2, near: [-0.26, -0.02], much: 0.020},
  {from: AT.larch, eye: [[-7, 7.0, 5], [-12, 12.5, 1]], aim: [[-24, 9.5, -22], [-36, 15, -44]], fov: 52},
  {from: AT.hush, near: [0.26, 0.02], much: 0.020},
  {from: AT.pasque, eye: [[7.2, 3.4, -8.4], [8.6, 3.0, -10.4]], aim: [[12.2, 2.6, -16.4], [12.0, 3.0, -16.4]], fov: 44, isAimSharp: true, focus: [-3.4, -3.8], much: 0.026},
  {from: AT.solo, to: AT.above, turn: [0.42, -0.42], far: [22, 18.5], high: [4.6, 9.0], fov: 52, back: 1.0},
  {from: AT.above},
  {from: AT.last, eye: [[4.5, 4.2, 27], [-2.5, 5.0, 25]], aim: [[0, 8.0, -4], [-0.4, 9.0, -6]], fov: 56, back: 1.0, backWide: 0.80},
  {from: AT.sun, eye: [[-3, 9.0, 24], [2, 17.0, 30]], aim: [[-10, 27, -100], [-8, 31, -100]], fov: 52},
  {from: AT.alone, to: AT.rise, eye: [[0.6, 4.4, 24], [0, 4.8, 25]], aim: [[0, 7.0, -4], [0, 7.6, -6]], fov: 54},
  {from: AT.rise, eye: [[0, 4.8, 25], [0, 26, 52]], aim: [[0, 7.6, -6], [0, 16, -60]], fov: 54},
];

export async function buildStonesleeper({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.10, glowRadius: 0.5, glowFrom: 0.94, tallWider: 1.45, contrast: 0.17, corner: 0.20, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  Object.assign(camera, {near: 0.2, far: 1800});
  const dances = study === "land" ? {} : await loadDances("stonesleeper", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 2});
  const motes = buildMotes(7000), plantLight = buildFlowerLight();
  motes.points.renderOrder = 7;

  // ---------- the mountain ----------
  const land = buildLand(air), lake = buildLake(air), woodList = [];
  // Spruces stand in groves with open slopes between them, and high up they grow thin and small, until none stands in the snow of the summits
  const grove = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.115 + 2.1 * Math.sin(z * 0.071 + 1) + z * 0.05) * Math.sin(z * 0.128 + 1.7 * Math.sin(x * 0.063 + 2));
  for (let number = 0; woodList.length < 8600 && number < 160000; number += 1) {
    const x = mix(-135, 185, hash(number + 1)), z = mix(-165, -20, hash(number + 170001)), high = heightAt(x, z), line = smooth(56, 34, high + 9 * (hash(number + 510001) - 0.5)), much = woodAt(x, z) * (0.05 + 1.35 * smooth(0.40, 0.66, grove(x, z))) * line;
    if (Math.abs(x - NAME.x) < NAME.wide * 0.62 && Math.abs(high - NAME.y) < NAME.wide * 0.52) continue;          // the letters of his name stay free
    if (hash(number + 340001) > much * 1.6 || Math.hypot(x, z) < 34 || Math.hypot(x - LARCH.x, z - LARCH.z) < 12) continue;
    woodList.push({x, z, size: mix(2.6, 6.2, hash(number + 270001) ** 1.4) * mix(0.62, 1, smooth(40, 110, Math.hypot(x, z))), seed: hash(number + 360001)});
  }
  const spruces = buildWoods(air, woodList);
  // the larches of his arm: one for each pitch, from the wrist up to the shoulder, on both sides of its back
  const larchList = Array.from({length: 64}, (_, number) => { const share = number / 63, along = share < 0.55 ? V(-28, 0, -17).lerp(V(-58, 0, -56), share / 0.55) : V(-58, 0, -56).lerp(V(-26, 0, -92), (share - 0.55) / 0.45), side = (number % 2 ? 1 : -1) * mix(2.2, 6.5, hash(number + 7)); return {x: along.x + side * 0.8, z: along.z + side * 0.7 * (share < 0.55 ? -1 : 1), size: mix(4.6, 8.6, hash(number + 17)) * mix(0.8, 1.15, share), seed: hash(number + 27)}; });
  const larches = buildWoods(air, larchList, "larch"), old = buildLarch(air, plantLight, {...LARCH, y: heightAt(LARCH.x, LARCH.z), high: 17});

  // ---------- the flowers ----------
  const standList = [];
  const addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < most * 40 && list.length < most; number += 1) {
      const {x, z, ...more} = findSpot(number * 7 + first), y = heightAt(x, z);
      if (y < 0.75 || LIVING_LIST.some((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) < 2.6) || standList.some((one) => Math.hypot(one.x - x, one.z - z) < room) || Math.hypot(x - LARCH.x, z - LARCH.z) < 1.4) continue;
      list.push({x, y: y - 0.04, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
      standList.push({x, z});
    }

    return list;
  };
  const inBed = ({x, z}, wide, one) => { const far = wide * Math.sqrt(hash(one)), way = TAU * hash(one + 1); return {x: x + Math.cos(way) * far, z: z + Math.sin(way) * far}; }, onRim = (one) => { const way = TAU * hash(one), far = mix(15.6, 25, hash(one + 1) ** 1.5); return {x: Math.sin(way) * far, z: Math.cos(way) * far}; };
  const more = (one, big, way) => ({size: big * (0.8 + 0.45 * hash(one + 2)), turn: (hash(one + 3) - 0.5) * 2.2, way});
  const starList = [...addPatch(22, 1000, 0.75, (one) => ({...inBed(BEDS.edelweiss, 3.4, one), ...more(one, 1.35, AT.held - 3 + 5 * hash(one + 4))})), ...addPatch(34, 2000, 1.4, (one) => ({...onRim(one), ...more(one, 1.0, AT.edelweiss + 14 * hash(one + 4))}))];
  const trumpetList = [...addPatch(46, 3000, 0.55, (one) => ({...inBed(BEDS.gentian, 3.6, one), ...more(one, 1.25, AT.chorus1 + 2 + 5 * hash(one + 4))})), ...addPatch(90, 4000, 1.0, (one) => ({...onRim(one), ...more(one, 1.05, AT.chorus1 + 14 * hash(one + 4))}))];
  const bellList = [...addPatch(20, 6000, 0.85, (one) => ({...inBed(BEDS.pasque, 3.4, one), ...more(one, 1.75, AT.hush - 3 + 4 * hash(one + 4))})), ...addPatch(46, 7000, 1.5, (one) => ({...onRim(one), ...more(one, 1.35, AT.verse2 + 18 * hash(one + 4))}))];
  const plantList = [["edelweiss", starList, {growing: 5, opening: [3, 12]}], ["gentian", trumpetList, {growing: 5, opening: [7, 17]}], ["pasque", bellList, {growing: 5, opening: [3, 19]}]].map(([kind, list, own]) => ({kind, ...buildFlowers(air, kind, list, plantLight, own), pitchList: list.map(({seed}) => seed)}));
  const birds = buildBirds(air, 24), isInBed = (x, z) => Object.values(BEDS).some((bed) => Math.hypot(bed.x - x, bed.z - z) < 3.2 && hash(Math.round(x * 90) + Math.round(z * 7000)) < 0.55);
  scene.add(buildSky(air), ...land, ...lake.meshList, ...buildGrass(air, isInBed), ...spruces.meshList, ...larches.meshList, ...old.meshList, ...plantList.flatMap(({meshList}) => meshList), birds.mesh, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 12.4, tall: TALL, isGroundOpen: true, ringColours: [[0.44, 0.42, 0.30], [0.22, 0.32, 0.36]], seamColour: [0.86, 0.92, 1.0], sparkColour: [1.0, 0.82, 0.46], rim: 0.42, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: heightAt}));
  const bed = buildFlowerBed(scene, await loadBed("stonesleeper", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 31, livingList: LIVING_LIST}), {time: air.time, mirror: 0.3});
  let facts = {};

  // The light on the dancers and on the living plants: little of the sun while the mountain's shadow lies on the palm
  function findLights(beat) {
    const {skyLow, skyTop, sunColour, sunWay, shadow} = air, part = ["r", "g", "b"], sunShare = 0.25 + 0.75 * smooth(22, -4, shadow.value), sunOn = (side) => (0.30 + 0.60 * clamp(side * sunWay.value.x * 1.4 + 0.45)) * sunShare, one = (side) => part.map((name) => 0.14 + skyLow.value[name] * 0.40 + sunColour.value[name] * sunOn(side) * (0.8 + beat * 0.08));
    return {left: one(-1), right: one(1), top: part.map((name) => 0.16 + skyTop.value[name] * 0.45 + sunColour.value[name] * 0.12 * sunShare)};
  }

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back - 0.10 : 1);
    if (shot.from === AT.above) {
      // the eye rises until one sees that the lake lies in an open hand. In a tall picture the fingers point up, in a wide one to the right
      const up = smooth(0.02, 0.70, share), way = isTall ? mix(-0.42, -1.45, smooth(0.1, 0.85, share)) : -0.42 + share * 0.62, far = mix(18.5, 4.0, up), high = mix(9.0, isTall ? 92 : 78, up), down = isTall ? -3 : -5;
      return {eye: V(Math.sin(way) * far + 5 * up, high, Math.cos(way) * far + down * up), aim: V(6 * up, mix(6.0, 0, up), down * up), fov: 52};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 6.2, 0), fov: shot.fov};
    }
    const aimList = isTall && shot.aimTall ? shot.aimTall : shot.aim, aim = V(...aimList[0]).lerp(V(...aimList[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  // ---------- the light of the hour and the giant's sleep ----------
  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color(), toSun = V();
  const steps = (t, list) => { const place = Math.max(0, list.findLastIndex(([from]) => t >= from)), [from, one] = list[place], [to, two] = list[place + 1] ?? [from + 1, one]; return mix(one, two, smooth(0, 1, (t - from) / (to - from))); };
  // he breathes out until 8 seconds, holds his breath, and goes on at 16
  const breathAt = (t) => t < AT.held ? 0.5 + 0.5 * Math.cos(Math.PI * t / AT.held) : t < AT.edelweiss ? 0 : 0.5 - 0.5 * Math.cos(TAU * (t - AT.edelweiss) / BREATH);
  function setAir(t) {
    const [one, two, share] = moodAt(t), breath = breathAt(t);
    air.time.value = t;
    air.beat.value = beatAt(t);
    for (const name of ["skyTop", "skyLow", "cloudColour", "mistColour", "sunColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    for (const name of ["stars", "clouds", "murk", "shadow", "disc"]) air[name].value = mix(one[name], two[name], share);
    air.sunWay.value.set(...one.way).lerp(toSun.set(...two.way), share).normalize();
    air.breathing.value = breath * 4.2;
    air.turned.value = steps(t, [[0, 0], [AT.chorus1 + 0.5, 0], [AT.chorus1 + 9, 0.14], [AT.larch, 0.14], [AT.larch + 9, 0.26], [AT.last + 0.3, 0.26], [AT.last + 11, 1], [200, 1]]);
    air.snow.value = steps(t, [[0, 0.90], [AT.edelweiss, 0.86], [AT.verse1, 0.62], [AT.chorus1, 0.44], [AT.gentian, 0.24], [AT.larch, 0.12], [200, 0.12]]);
    air.mistHigh.value = steps(t, [[0, -2], [AT.shoulder, 2], [AT.pines, 5], [AT.chorus1 + 4, 0], [AT.name, -2], [AT.hush, -2], [AT.pasque + 4, 3], [AT.last, 4], [AT.sun, 0], [200, 1]]) + breath * 2.6;
    air.mistMuch.value = steps(t, [[0, 0.95], [AT.pines, 1], [AT.chorus1 + 4, 0.8], [AT.above, 0.8], [AT.last, 1], [200, 1]]);
    air.gold.value = t - AT.larch - 0.4;
    air.wind.value = t > AT.held && t < AT.edelweiss ? 0.06 : 0.45 + 0.25 * breath;
    air.named.value = smooth(AT.name - 0.8, AT.name + 1.4, t) * (t < AT.name ? 0 : 1) * (t < AT.verse2 ? 1 : 0);
    lake.ripple.value = 0.5 * smooth(AT.verse1 - 2, AT.verse1, t) * (1 - smooth(AT.pines, AT.chorus1, t));

    plantLight.bloom.value = t;
    plantList.forEach(({setLevels, pitchList}) => setLevels(pitchList.map((pitch) => song.bandAt(t, pitch))));
    larches.setLevels(Array.from({length: 64}, (_, number) => clamp(song.bandAt(t, number / 63) * 1.2)));
    old.setLevels(old.spotList.map(({seed}) => song.bandAt(t, seed) * 0.7));
    // birds: a small flock rounds the shoulder where the song names them, and again before the sun
    const flock = (from, to, middle, far, turn) => t < from || t > to ? [] : Array.from({length: 18}, (_, number) => { const own = hash(number + 60), way = turn + (t - from) * 0.12 + number * 0.085 + 0.24 * own, r = far * (0.70 + 0.60 * hash(number + 70)), sway = Math.sin(t * 0.7 + number); return {x: middle[0] + Math.sin(way) * r, y: middle[1] + 9 * hash(number + 80) + 1.4 * sway, z: middle[2] + Math.cos(way) * r * 0.55, yaw: way + Math.PI / 2, flap: Math.sin(t * 0.5 + own * 9) > 0.1 ? t * (7.5 + 2 * own) + own * 9 : 0.35, size: 1.15 + 0.35 * own}; });
    birds.set([...flock(AT.gentian + 6, AT.verse2, [40, 38, -80], 34, -1.2), ...flock(AT.pasque, AT.solo, [10, 17, -44], 17, 0.2), ...flock(AT.sun - 2, AT.end, [-12, 40, -84], 32, 1.6)]);
  }

  // Snow in the first light, a little powder that slides from a bough while he holds his breath, and later dust and seeds in the sun
  function drawAirLights(t) {
    const snowing = 1 - smooth(AT.edelweiss + 4, AT.verse1, t), still = t > AT.held && t < AT.edelweiss;
    if (snowing > 0.02) for (let number = 0; number < 900; number += 1) { const fall = still ? 0.35 : 1, x = camera.position.x + ((hash(number + 640) * 46 + t * 0.5 * (hash(number + 9) - 0.3) + Math.sin(t * 0.5 + number)) % 46) - 23, z = camera.position.z - 2 - 34 * hash(number + 641), y = camera.position.y + 13 - ((hash(number + 642) * 24 + t * fall * (0.7 + 0.7 * hash(number + 643))) % 24); motes.add(x, y, z, -(0.030 + 0.035 * hash(number + 644)), 0.92, 0.95, 1.0, 0.80 * snowing); }
    if (still) for (let load = 0; load < 3; load += 1) { const from = AT.held + 1.0 + load * 1.7, age = t - from; if (age < 0 || age > 3.2) continue; const tuft = old.tuftList[240 + load * 173].at; for (let number = 0; number < 150; number += 1) { const own = hash(number + load * 200), late = age - 0.6 * hash(number + 31); if (late < 0) continue; motes.add(LARCH.x + tuft.x + (hash(number + 11) - 0.5) * (0.5 + 0.35 * late), heightAt(LARCH.x, LARCH.z) + tuft.y - 0.55 * late * late * (0.6 + 0.7 * own), LARCH.z + tuft.z + (hash(number + 21) - 0.5) * (0.5 + 0.35 * late), -(0.025 + 0.05 * own ** 3), 0.95, 0.97, 1.0, 0.9 * (1 - late / 3.2)); } }
    const sunny = smooth(AT.verse1, AT.chorus1, t);
    for (let number = 0; number < 240 && sunny > 0; number += 1) { const y = 0.5 + ((hash(number + 742) * 11 + t * (0.05 + 0.10 * hash(number + 743))) % 11), x = ((hash(number + 740) * 50 + Math.sin(t * 0.4 + number) * 1.4 + t * 0.4) % 50) - 25, z = (hash(number + 741) - 0.6) * 40, edge = smooth(0.5, 1.5, y) * smooth(11.5, 9, y); motes.add(x, y, z, 0.03 + 0.04 * hash(number + 744) ** 3, 1.0, 0.88, 0.60, 0.26 * sunny * edge * (0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7))); }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "ridge", films: covers, isDancing: false};
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    dreamStage.answerWater(t, {strength: drawn ? 0 : 0.7});
    if (drawn) facts.view = drawn[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    if (!(t > AT.above + 1.5 && t < AT.last) && t < AT.rise + 3) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat
    // `seconds`: from when to when the dance plays once. A dance that is longer than its scene goes on till the picture changes
    const dance = (move, seconds, own = {}, strength = 0.8, number = 0) => dreamStage.trailSparks(dreamStage.showDancer(number, {move, scene: seconds, order: 3 + number * 0.1, ...own}, t), t, {strength});
    let places;
    if (t < AT.pines) { facts.view = "wake"; dance("wake", [AT.verse1, AT.pines], {whole: smooth(AT.verse1 - 0.1, AT.verse1 + 1.4, t)}); }
    else if (t < AT.gentian) { facts.view = "turn"; dance("turn", [AT.chorus1, AT.gentian]); }
    else if (t < AT.larch) { facts.view = "near"; dance("near", [AT.verse2, AT.larch], {}, 0.4); }
    else if (t < AT.pasque) { facts.view = "look"; dance("look", [AT.hush, AT.pasque], {}, 0.4); }
    else if (t < AT.above) { facts.view = "solo"; dance("solo", [AT.solo, AT.above], {whole: smooth(AT.solo - 0.1, AT.solo + 1.0, t)}, 1.0); }
    else if (t < AT.last) { facts.view = "above"; dance("wake", [AT.above, AT.above + 6.5], {mirror: mix(0.8, 0.2, smooth(2, 5, t - AT.above)), whole: 1 - smooth(AT.above + 0.9, AT.above + 2.4, t)}, 0.5); }      // gone before the camera looks down too steeply: she would look pressed flat
    else if (t < AT.sun) {
      // three of her: one before, two a little behind her, and all turn with him
      facts.view = "last";
      const aside = isTall ? 3.6 : 4.9, seconds = [AT.last, AT.sun];
      places = [{x: 0, z: 0.8}, {x: -aside, z: -3}, {x: aside, z: -3}];
      dreamStage.answerWater(t, {strength: 0.7, places});
      dance("breathe", seconds, {x: -aside, z: -3}, 0.5, 1);
      dance("turn", seconds, {x: aside, z: -3, isTurned: true}, 0.5, 2);
      dance("roll", seconds, {x: 0, z: 0.8}, 0.8, 0);
    } else { facts.view = "alone"; dance("rise", [AT.alone, AT.end - 0.5], {whole: smooth(AT.alone - 0.1, AT.alone + 1.2, t) * (1 - smooth(AT.end - 3.2, AT.end - 1.4, t))}, 0.6); }
    if (t < AT.above + 2.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.25 + 0.18 * beatAt(t), dancers: places});
  }

  // The picture comes out of the night and goes into the light of the morning
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {much: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(0.010, 0.016, 0.034, much); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    const {eye, aim, fov, shot = {}, soft = 0} = t < AT.rise ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.much.value = Math.max(1 - smooth(0, 1.6, t), smooth(AT.end - 2.2, AT.end - 0.1, t));
    veil.visible = veil.material.uniforms.much.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall, aim));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
