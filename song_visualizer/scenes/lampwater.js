// Lanterns Under the Lake: a black lake at night, on which one dancer in violet moves while a sunken town of golden windows wakes under her feet. The eye dives through
// the water and flies over the roofs, the lamps of the town rise through the surface and fly, and seen from above the town is a wheel of lit streets.
import * as THREE from "three";
import {loadDances} from "../kit/dancing-dancer.js";
import {readMood} from "../kit/desertbloom-land.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFeathers} from "../kit/lampwater-feathers.js";
import {HAND_DICT} from "../kit/lampwater-hands.js";
import {DEPTH, STREETS, buildAir, buildBed, buildSky, buildWater} from "../kit/lampwater-lake.js";
import {buildLilies, buildLilyLight} from "../kit/lampwater-lilies.js";
import {SCENE_DICT} from "../kit/lampwater-scenes.js";
import {buildTree, buildTreeLight} from "../kit/lampwater-tree.js";
import {buildHouses, buildLanterns, buildNameLantern, buildWeeds} from "../kit/lampwater-town.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const TURN = Math.PI * 2;

// The song's own turns, from its score and its loudness. Four beats are 2.74 seconds
const AT = {windows: 8.2, far: 16.4, verse1: 24.7, calm: 35.6, lilies: 40.4, dive: 46.6, breath: 65.8, verse2: 71.2, weight: 82.2, rise: 93.2, sky: 104.1, solo: 115.1, three: 128.8, wheel: 137, out: 156.2, end: 171};

// The colours of the night, one row for each mood
const MOODS = {
  ink: {skyTop: [0x040816], skyLow: [0x14304c], mist: [0x223e58], cloudColour: [0x1e3450], deepColour: [0x02101c], stars: 1, moon: 1, misty: 0.2, murk: 0.050},
  teal: {skyTop: [0x06182a], skyLow: [0x1f5062], mist: [0x2f6470], cloudColour: [0x28505e], deepColour: [0x04212c], stars: 0.8, moon: 1, misty: 0.35, murk: 0.044},
  under: {skyTop: [0x0a2a3c], skyLow: [0x2a6a78], mist: [0x3a7480], cloudColour: [0x2c5a68], deepColour: [0x06303e], stars: 0.6, moon: 1, misty: 0.3, murk: 0.034},
  green: {skyTop: [0x061618], skyLow: [0x28604e], mist: [0x3a6e5c], cloudColour: [0x24483e], deepColour: [0x04211c], stars: 0.9, moon: 0.9, misty: 0.3, murk: 0.042},
  // her dress is violet, so the brightest hour of the night is a pale blue one
  blue: {skyTop: [0x0a1236], skyLow: [0x4a7ca6], mist: [0x5c86a8], cloudColour: [0x3c5a86], deepColour: [0x081a38], stars: 1, moon: 1, misty: 0.4, murk: 0.040},
  // from high above, the moon's mirror image would lie on the town as a white spot
  wheel: {skyTop: [0x06182a], skyLow: [0x1f5062], mist: [0x2f6470], cloudColour: [0x28505e], deepColour: [0x04212c], stars: 0.5, moon: 0, misty: 0.35, murk: 0.040},
  dawn: {skyTop: [0x42607e], skyLow: [0xd6c0aa], mist: [0xb9c3cc], cloudColour: [0xe2cdbd], deepColour: [0x12303c], stars: 0, moon: 0.25, misty: 0.9, murk: 0.050},
};
const MOOD_LIST = [[0, "ink"], [AT.windows, "ink"], [AT.verse1, "teal"], [AT.dive - 1, "teal"], [AT.dive + 3, "under"], [AT.breath - 1, "under"], [AT.breath + 1, "ink"], [AT.verse2 + 3, "green"], [AT.rise, "green"], [AT.sky, "blue"], [AT.wheel, "blue"], [AT.wheel + 4, "wheel"], [AT.out - 1, "wheel"], [AT.out + 7, "dawn"], [200, "dawn"]];

// The moves: the seconds of a clip in which one begins and ends, and how many beats of the song it lasts
const MOVE_DICT = {
  glide: {clip: "eva-glide", from: 0.9, to: 4.4, beats: 12, isBack: true, tall: 0.71},
  spin: {clip: "eva-spin", from: 0.1, to: 4.9, beats: 16, isBack: true, tall: 0.575},
  wave: {clip: "eva-wave", from: 0.9, to: 2.75, beats: 8, isBack: true, tall: 0.665},      // before it her hem flies up to the knee, after it a sleeve hides her head
  drift: {clip: "eva-drift", from: 0.1, to: 4.9, beats: 15, isBack: true, ...NEAR_BODY},
  hold: {clip: "eva-hold", from: 0.1, to: 4.6, beats: 14, isBack: true, high: 6.5, foot: -3.75 / 6.5, edge: 60},      // she stands smaller in this clip, and at its end she only holds still
  near: {clip: "eva-near", from: 0.1, to: 4.9, beats: 15, isBack: true, ...NEAR_BODY},
  still: {clip: "eva-solo", from: 0.1, to: 2.4, beats: 11, isBack: true},
  solo: {clip: "eva-solo", from: 0.1, to: 10.7, beats: 20},
};

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[1.6, 4.9, "h3-bowl"], [13.4, 16.7, "h3-weeds"], [38.6, 41.8, "h3-hand"], [65.5, 69.0, "h3-lamp"], [68.5, 71.9, "h3-drop"], [73.4, 76.6, "h3-stone"], [85.5, 88.7, "h3-feet"], [100.7, 104.3, "h3-rise"], [128.4, 131.6, "h3-face"]];

const DANCERS = 9, TALL = 7.5, RISING = 230, MOST_LANTERNS = RISING + 64;
// The drowned tree, and the lily that opens first
const TREE = {x: 15, z: -12, turn: 0.6}, FIRST_LILY = {x: 6.4, z: 9.6};
// No lily lies here, each as x, z and how wide: the trunk, the way of the first shot, the way over the lilies, and where she dances behind the tree
const KEPT_FREE = [[TREE.x, TREE.z, 1.6], [9.4, 17.4, 2.2], [8.7, 15.5, 2.0], [8.0, 13.2, 1.5], [-15.5, 15.5, 1.8], [-12.5, 14.2, 1.6], [-9.5, 12.6, 1.6], [-6, -10, 1.6]];

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[9.4, 2.1, 17.4], [8.0, 1.25, 13.6]], aim: [[6.2, 1.3, 8], [6.5, 0.75, 9.4]], fov: 40},
  {from: AT.windows, eye: [[-12, 11, 27], [-5, 13, 21]], aim: [[0, -7, -2], [0, -7, -1]], fov: 46},
  // the tree grows, and she is small beside it
  {from: AT.far, eye: [[-5, 3.4, 27], [-1, 2.6, 21]], aim: [[8, 4.4, -8], [9, 5.4, -8]], fov: 48},
  {from: AT.verse1, eye: [[-6, 3.6, 17], [1, 4.4, 15]], aim: [[0, 4.4, 0], [0, 4.4, 0]], fov: 44, back: 1.0},
  {from: AT.calm, near: [0.40, 0.06]},
  // low over the lilies while they open one after the other
  {from: AT.lilies, eye: [[-15.5, 2.0, 15.5], [-9.5, 1.5, 13.0]], aim: [[-9.5, 0.9, 5.5], [-3.6, 2.3, 2.0]], fov: 47},
  {from: AT.dive},
  {from: AT.breath, eye: [[0, 3, 30], [0, 3, 28]], aim: [[0, 3, 0], [0, 3, 0]], fov: 44},
  {from: AT.verse2, eye: [[-14, 4.6, 19], [-6, 5.4, 17]], aim: [[0, 2.8, 0], [0, 2.8, 0]], fov: 44, back: 0.9},
  {from: AT.weight, near: [-0.36, 0.02]},
  {from: AT.rise, eye: [[-2, 3.2, 20], [5, 3.6, 24]], aim: [[0, 3.6, 0], [0, 7.5, 0]], fov: 48},
  // out from under the hanging blossoms, with her small on the lake behind them
  {from: AT.sky, eye: [[21.5, 4.6, -3.5], [14.0, 3.6, 7.5]], aim: [[11, 5.6, -10], [6.5, 4.4, -6]], fov: 50},
  {from: AT.solo - 1, to: AT.three, turn: [0.68, -0.62], far: [16.6, 14.6], high: [3.0, 5.0], fov: 46, back: 0.78},
  {from: AT.three, eye: [[3.5, 3.0, 21], [-3, 3.8, 18]], aim: [[0, 3.8, -2], [0, 4.0, -2]], fov: 48, back: 1.1},
  {from: AT.wheel},
  {from: AT.out, eye: [[-3.4, 2.4, 23], [-1.4, 1.9, 19]], aim: [[0, 3.8, 0], [0.3, 3.2, 0]], fov: 44},
];

export async function buildLampwater({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.42, glowRadius: 0.65, glowFrom: 0.85, tallWider: 1.45, contrast: 0.10});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "town" ? {} : await loadDances("lampwater", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 1});
  const water = buildWater(air), motes = buildMotes(16000);
  scene.add(buildSky(air), buildBed(air), water.mesh, motes.points);
  motes.points.renderOrder = 5;

  // ---------- the town: a round square, eight streets, and rows of houses between them ----------
  const houseList = [], isCamerasRing = (far) => far > 9 && far < 21;
  const addHouse = (x, z, turn, number, more = {}) => {
    const far = Math.hypot(x, z), low = isCamerasRing(far);
    if (Math.hypot(x - TREE.x, z - TREE.z) > 4.6) houseList.push({x, z, turn, wide: 2.5 + hash(number) * 1.1, high: low ? 3.2 + hash(number + 1) * 1.2 : 3.6 + hash(number + 1) * 2.8, deep: 2.6 + hash(number + 2) * 1.2, roof: low ? 1.2 + hash(number + 3) * 0.6 : 1.7 + hash(number + 3) * 1.4, seed: hash(number + 4), ...more});
  };
  for (let street = 0; street < STREETS; street += 1) for (let step = 0; step < 13; step += 1) for (const side of [-1, 1]) {
    const far = 9.2 + step * 3.5, way = street / STREETS * TURN, x = Math.sin(way) * far + Math.cos(way) * side * 3.3, z = Math.cos(way) * far - Math.sin(way) * side * 3.3, number = street * 100 + step * 7 + side;
    if (Math.abs(far - 19.5) < 1.5 || Math.abs(far - 33) < 1.5) continue;                  // the round streets cross here
    addHouse(x, z, way + Math.PI / 2, number);
  }
  // behind them, along the round streets
  for (const [row, far] of [16.2, 23.2, 29.4, 36.6, 42.5].entries()) {
    const count = Math.round(far * TURN / 4.2);
    for (let number = 0; number < count; number += 1) {
      const way = (number + 0.5) / count * TURN, part = TURN / STREETS, aside = Math.abs(((way / part + 0.5) % 1) - 0.5) * part * far;
      if (aside > 5.6) addHouse(Math.sin(way) * far, Math.cos(way) * far, way, 2000 + row * 300 + number);
    }
  }
  // four towers with spires stand further out, and one small house keeps its light when all others are dark
  [0.4, 1.9, 3.6, 5.2].forEach((way, number) => addHouse(Math.sin(way) * 27, Math.cos(way) * 27, way, 5000 + number, {wide: 2.8, deep: 2.8, high: 7.2, roof: 4.0, tip: 1}));
  houseList[7].isLast = true;
  scene.add(buildHouses(air, houseList));
  const weedList = Array.from({length: 520}, (_, number) => {
    const way = hash(number + 60) * TURN, far = 8 + 40 * Math.sqrt(hash(number + 700)), part = TURN / STREETS, aside = Math.abs(((way / part + 0.5) % 1) - 0.5) * part * far;
    return {x: Math.sin(way) * far, z: Math.cos(way) * far, high: (isCamerasRing(far) ? 2.4 : 3.4) + 3.6 * hash(number + 90), wide: 0.09 + 0.10 * hash(number + 33), seed: hash(number + 5), aside};
  }).filter(({aside}) => aside > 1.9);
  scene.add(buildWeeds(air, weedList));

  // ---------- the plants: lilies on the water, a tree that stands in it, and feather flowers between the roofs ----------
  const lilyList = [{...FIRST_LILY, size: 1.25, pad: 1.5, turn: 2.4, born: 2.2, seed: 0.31, tone: 0.12}], isFree = (x, z, wide) => lilyList.every((one) => Math.hypot(one.x - x, one.z - z) > (one.pad + wide) * 0.86);
  // they lie in six patches round her stage, with none where the diving eye looks up at her; the ones in the camera's way over them open while it comes by
  for (let number = 0; number < 900 && lilyList.length < 150; number += 1) {
    const patch = number % 6, way = [2.62, 3.9, 0.62, 5.35, 3.2, 4.65][patch] + (hash(number + 310) - 0.5) * 0.62, far = 9.2 + 17 * hash(number + 320) ** 1.5, x = Math.sin(way) * far, z = Math.cos(way) * far, pad = 0.75 + 1.25 * hash(number + 330) ** 2;
    if (!isFree(x, z, pad) || KEPT_FREE.some(([freeX, freeZ, wide]) => Math.hypot(x - freeX, z - freeZ) < wide + pad)) continue;
    lilyList.push({x, z, size: hash(number + 340) < 0.62 ? 0.80 + 0.45 * hash(number + 350) : 0, pad, turn: hash(number + 360) * TURN, born: x < -3 && z > 3 ? AT.lilies - 3 + 3.2 * hash(number + 370) : AT.lilies - 2 + 7 * hash(number + 370), seed: hash(number + 380), tone: hash(number + 390)});
  }
  const lilyLight = buildLilyLight(), lilyMeshes = [], isNearLily = ({x, z}) => Math.hypot(x, z) < 19;
  for (const [detail, list] of [["near", lilyList.filter(isNearLily)], ["middle", lilyList.filter((one) => !isNearLily(one))]]) for (const isMirrored of [false, true]) lilyMeshes.push({mesh: buildLilies(air, detail, list, lilyLight, {isMirrored}), list, isMirrored});

  const treeLight = buildTreeLight(), treeShape = {seed: 3, stand: [TREE.x, TREE.z, TREE.turn]}, tree = buildTree(air, treeLight, treeShape), treeMirror = buildTree(air, treeLight, {...treeShape, isMirrored: true, isFine: false});

  const featherList = [];
  for (let number = 0; number < 400 && featherList.length < 74; number += 1) {
    const way = hash(number + 410) * TURN, far = number % 5 < 3 ? 6.6 + 6.6 * hash(number + 420) : 21 + 13 * hash(number + 420), x = Math.sin(way) * far, z = Math.cos(way) * far;
    if (featherList.some((one) => Math.hypot(one.x - x, one.z - z) < 2.3)) continue;
    featherList.push({x, y: DEPTH, z, size: 0.85 + 0.6 * hash(number + 430), high: 3.4 + 3.2 * hash(number + 440), born: AT.dive + 0.5 + 8 * hash(number + 450), seed: hash(number + 460), tone: hash(number + 470)});
  }
  const feathers = buildFeathers(air, "near", featherList, {glow: {value: 1}});
  scene.add(...lilyMeshes.map(({mesh}) => mesh), tree, treeMirror, feathers);

  function drawPlants(t) {
    const isUnder = camera.position.y < 0, bands = Array.from({length: 64}, (_, number) => song.bandAt(t, number / 63));
    lilyLight.closing.value = smooth(AT.out + 2, AT.end + 1, t);
    for (const {mesh, list, isMirrored} of lilyMeshes) { mesh.visible = !(isMirrored && isUnder); mesh.setLevels(list.map(({seed}) => bands[Math.floor(seed * 63.99)])); }
    treeLight.grown.value = smooth(AT.far - 1.5, AT.verse1 - 2, t);
    treeLight.bloom.value = 0.42 * smooth(AT.verse1 - 4, AT.calm, t) + 0.58 * smooth(AT.verse2, AT.sky + 1, t);
    treeLight.levels.value = bands.map((level) => level * 0.8);
    treeLight.glow.value = 0.35 + 0.65 * air.alive.value;
    tree.visible = t > AT.far - 1.5;
    treeMirror.visible = tree.visible && !isUnder;
    feathers.visible = t > AT.dive;
    if (feathers.visible) feathers.setLevels(featherList.map(({seed}) => bands[Math.floor(seed * 63.99)]));
  }

  const lanterns = buildLanterns(air, MOST_LANTERNS), nameLantern = buildNameLantern(air), nameMirror = buildNameLantern(air);
  nameMirror.material.uniforms.bright.value = 0.55;
  scene.add(lanterns.mesh, lanterns.mirrored, nameLantern, nameMirror);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 20, tall: TALL, ringColours: [[1.0, 0.78, 0.42], [0.30, 0.55, 0.75]], seamColour: [0.35, 0.55, 0.65], sparkColour: [1.0, 0.76, 0.34], rim: 0.6, lights: (beat) => {
      const cool = air.skyLow.value, warm = 0.35 + 0.65 * air.alive.value;
      return {left: [cool.r * 2.2 + 0.05, cool.g * 2.0 + 0.08, cool.b * 1.9 + 0.12], right: [(0.66 + beat * 0.12) * warm, (0.42 + beat * 0.06) * warm, 0.20 * warm], top: [cool.r + 0.10, cool.g + 0.12, cool.b + 0.16]};
    }});
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = shot.back ? shot.back + (isTall ? 0 : 0.2) : 1;
    if (shot.from === AT.dive) {
      // through the surface in the first three seconds, then round her over the roofs, and she dances on the ceiling of water above
      const down = smooth(0.06, 0.24, share), way = -0.35 + 2.5 * soft, far = mix(18, 16.5, down) * (isTall ? 0.92 : 1);
      const low = smooth(0.24, 0.44, share) * (1 - smooth(0.66, 0.88, share));             // down to the feather flowers, and up to her again
      return {eye: V(Math.sin(way) * far, mix(3.4, -4.6, down) - 1.0 * low, Math.cos(way) * far), aim: V(0, mix(3.4, -1.5, down) - 5.4 * low, 0), fov: 62 - 10 * low};
    }
    if (shot.from === AT.wheel) {
      const up = smooth(0, 0.34, share), down = smooth(0.80, 1, share), way = 0.2 + share * 1.3, far = mix(mix(17, 15, up), 15, down) * (isTall ? 1.15 : 1), high = mix(mix(5, 29, up), 13, down) * (isTall ? 1.2 : 1);
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(mix(3, -1, up), 1, down), 0), fov: 52};
    }
    if (shot.near) return findNearView(soft, {isTall, turn: shot.near});
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 3.7, 0), fov: shot.fov};
    }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov};
  }

  // ---------- the light of the town ----------
  // One window more on each beat: the light steps outward from the square with the beats
  function findWave(t) {
    const step = (from, to, far) => 7 + far * clamp((countAt(t) - countAt(from)) / (countAt(to) - countAt(from)));
    if (t < AT.breath) return t < AT.windows ? 0 : step(AT.windows, AT.dive - 4, 50) * smooth(AT.windows, AT.windows + 0.7, t);
    return t < AT.verse2 + 4 ? 0 : step(AT.verse2 + 4, AT.rise, 50) * smooth(AT.verse2 + 4, AT.verse2 + 4.7, t);
  }

  function setAir(t) {
    const mood = readMood(MOODS, MOOD_LIST, t);
    for (const [name, value] of Object.entries(mood)) { if (air[name].value?.isColor) air[name].value.copy(value); else air[name].value = value; }
    air.time.value = t;
    air.beat.value = beatAt(t);
    air.wave.value = findWave(t);
    air.alive.value = 1 - 0.75 * smooth(AT.out, AT.out + 8, t);
  }

  // ---------- the lanterns ----------
  const risingList = Array.from({length: RISING}, (_, number) => {
    const way = hash(number + 11) * TURN, far = 7.5 + 40 * Math.sqrt(hash(number + 12));
    return {x: Math.sin(way) * far, z: Math.cos(way) * far, born: AT.rise - 3.2 + 18 * hash(number + 13) ** 1.5, size: 0.42 + 0.34 * hash(number + 14), tone: hash(number + 15), seed: number};
  });
  function drawLanterns(t) {
    const eye = camera.position, beat = beatAt(t), list = [], isUnder = eye.y < 0;
    for (const {x, z, born, size: wide, tone, seed} of risingList) {
      const age = t - born;
      if (age < 0 || t > AT.out + 14) continue;
      const y = DEPTH + 2.5 + (age < 7 ? age * 1.65 : 11.55 + (age - 7) * 0.95), sway = Math.sin(t * 0.5 + seed) * 0.5, at = {x: x + sway, y, z: z + Math.cos(t * 0.43 + seed * 1.7) * 0.5};
      const near_ = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z), bright = smooth(0, 1.5, age) * (1 - smooth(60, 85, y)), away = smooth(6, 13, near_);     // none hangs right before the eye
      if (bright > 0.02 && away > 0.02) list.push({...at, size: wide * bright ** 0.3 * away, bright: bright * (0.95 + 0.12 * Math.sin(t * 2.2 + seed)), tone});
    }
    // 64 of them float in a half ring behind her, one for each pitch, under the surface at first
    const risen = smooth(AT.rise, AT.rise + 4, t), shown = smooth(AT.far, AT.verse1, t) * (1 - smooth(AT.breath - 0.6, AT.breath + 0.4, t)) + smooth(AT.verse2 + 3, AT.verse2 + 7, t) * (1 - smooth(AT.out, AT.out + 6, t));
    for (let number = 0; number < 64 && shown > 0.02; number += 1) {
      const share = number / 63, way = mix(Math.PI * 1.12, -Math.PI * 0.12, share), out = 1 + (number % 3) * 0.09, level = song.bandAt(t, share);
      list.push({x: Math.cos(way) * 23 * out, y: mix(-1.9 + level * 1.0, 0.75 + level * 4.2, risen), z: -Math.sin(way) * 19 * out, size: 0.52 * shown, bright: (0.45 + level * 0.9) * shown, tone: share * 0.8});
    }
    // one lantern alone on the black lake at the beginning
    const alone = smooth(0.4, 2.5, t) * (1 - smooth(AT.verse1 - 3, AT.verse1, t));
    if (alone > 0.02) list.push({x: 3.4 - t * 0.12, y: 0.42 + Math.sin(t * 0.9) * 0.05, z: -5, size: 0.62 * alone, bright: alone * (1.05 + beat * 0.2), tone: 0.2});
    lanterns.set(list);
    for (const mesh of [lanterns.mesh, lanterns.mirrored]) mesh.visible = list.length > 0;
    lanterns.mirrored.visible &&= !isUnder;
    for (const {x, y, z, size: wide, bright} of list) motes.add(x, y, z, wide * 4.4, 1.0, 0.62, 0.24, bright * (0.20 + beat * 0.06) * (y < 0 && !isUnder ? 0.4 : 1));
    nameLantern.visible = nameMirror.visible = t >= AT.out;
    if (nameLantern.visible) {
      const wide = isTall ? 0.85 : 1.15;
      nameLantern.scale.set(wide, wide * 0.88, wide);
      nameLantern.position.set(isTall ? 0.6 : 2.2, wide * 0.66 + Math.sin(t * 0.9) * 0.05, isTall ? 11.5 : 12.2);
      nameLantern.rotation.set(Math.sin(t * 0.7) * 0.03, Math.atan2(eye.x - nameLantern.position.x, eye.z - nameLantern.position.z) + Math.sin(t * 0.4) * 0.05, Math.sin(t * 0.8) * 0.035);
      nameMirror.scale.set(wide, -wide * 0.88, wide);
      nameMirror.position.copy(nameLantern.position).setY(-nameLantern.position.y);
      nameMirror.rotation.set(-nameLantern.rotation.x, nameLantern.rotation.y, -nameLantern.rotation.z);
      motes.add(nameLantern.position.x, nameLantern.position.y, nameLantern.position.z - 0.5, wide * 4, 1.0, 0.62, 0.24, 0.16);
    }
  }

  // Small lights that hang in the water and drift: they show how deep it is
  function drawPlankton(t) {
    const isUnder = camera.position.y < 0;
    for (let number = 0; number < 500; number += 1) {
      const x = ((hash(number + 200) * 60 + t * (0.2 + 0.3 * hash(number + 201))) % 60) - 30, z = hash(number + 202) * 60 - 30, y = -1 - 8.5 * hash(number + 203) + Math.sin(t * 0.3 + number) * 0.4;
      motes.add(x, y, z, -(0.02 + 0.03 * hash(number + 204)), 0.45, 0.80, 0.78, (isUnder ? 0.55 : 0.22) * (0.5 + 0.5 * Math.sin(t * 1.1 + number * 2.1)));
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t), beatsFrom = (second) => countAt(t) - countAt(second);
    facts = {view: "lake", films: covers};
    dreamStage.answerWater(t, {strength: t < AT.far ? 0.12 : t >= AT.wheel && t < AT.out ? 0.35 : 0.55});
    if (covers > 0.985 || t < AT.far || study === "town") return;
    const dance = (move, start, more = {}, spark = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(0, {move, beats: beatsFrom(start), ...more}, t), t, {strength: spark});
    if (t < AT.verse1) {
      facts.view = "far";
      dance("glide", AT.far, {body: mix(0.12, 0.8, smooth(AT.far + 1, AT.verse1, t)), whole: smooth(AT.far, AT.far + 2.5, t)}, 0.3);
    } else if (t < AT.calm) { facts.view = "verse"; dance("spin", AT.verse1); }
    else if (t < AT.lilies) { facts.view = "calm"; dance("drift", AT.calm); }                          // the dance changes behind a filmed close view
    else if (t < AT.dive) { facts.view = "lilies"; dance("glide", AT.lilies, {body: 0.8}, 0.4); }
    else if (t < AT.breath) { facts.view = "dive"; 
      // while the eye looks down at the flowers only her feet would be left in the picture
      const share = (t - AT.dive) / (AT.breath - AT.dive), whole = 1 - smooth(0.24, 0.32, share) * (1 - smooth(0.76, 0.86, share));
      if (whole > 0.02) dance("wave", AT.dive, {mirror: camera.position.y < 0 ? 0 : 0.8, body: 1.15, whole});
    }
    else if (t < AT.verse2) { facts.view = "breath"; dance("still", AT.breath,{body: 0.35}, 0.2); }
    else if (t < AT.weight) { facts.view = "green"; dance("glide", AT.verse2); }
    else if (t < AT.rise) { facts.view = "near"; dance(t < AT.weight + 4.9 ? "hold" : "near", t < AT.weight + 4.9 ? AT.weight : AT.weight + 4.9); }      // she changes the dance behind a filmed close view
    else if (t < AT.sky) { facts.view = "rise"; dance("spin", AT.rise); }
    else if (t < AT.solo - 1) { facts.view = "sky"; dance("wave", AT.sky, {x: isTall ? 2 : -6, z: isTall ? -14 : -10}); }
    else if (t < AT.three) {
      facts.view = "solo";
      dance("solo", AT.solo - 1, {beats: Math.min(MOVE_DICT.solo.beats - 0.01, clamp((t - AT.solo + 1) / (AT.three - AT.solo + 1)) * MOVE_DICT.solo.beats)}, 1.1);
    } else if (t < AT.wheel) {
      facts.view = "three";
      [[-9.0, -6, 1], [9.0, -8, 2], [0, 2, 0]].forEach(([aside, z, late], number) => {
        const seen = dreamStage.showDancer(number, {move: "glide", beats: beatsFrom(AT.three) + 2 - late, x: aside * (isTall ? 0.5 : 1), z, isTurned: number === 1, order: 3 + number * 0.1, body: 1 - late * 0.12}, t);
        dreamStage.trailSparks(seen, t, {strength: 0.7});
      });
    } else if (t < AT.out) {
      // one of her on each street of the wheel, and one on the square
      facts.view = "wheel";
      // The streets lie far below the water, so each dancer stands where the eye sees her street from the middle of its flight, and stays there.
      // She herself fades out before the eye rises, appears again on the square with the others, and is back in front of the eye when it comes down
      const eye = camera.position, here = smooth(4.4, 6.2, t - AT.wheel) * (1 - smooth(AT.out - 4.6, AT.out - 3.2, t)), from = findCamera(mix(AT.wheel, AT.out, 0.55)).eye, near_ = from.y / (from.y - DEPTH);
      const seenAt = (x, z) => ({x: from.x + (x - from.x) * near_, z: from.z + (z - from.z) * near_}), isAbove = here > 0, middle = isAbove ? seenAt(0, 0) : {x: 0, z: 0};
      const whole = isAbove ? here : t < AT.wheel + 5 ? 1 - smooth(1.2, 2.8, t - AT.wheel) : smooth(AT.out - 2.6, AT.out - 1.0, t);
      Array.from({length: STREETS}, (_, number) => ({number, ...seenAt(Math.sin(number / STREETS * TURN) * 15.5, Math.cos(number / STREETS * TURN) * 15.5)}))
        .sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z))
        .forEach(({number, x, z}, order) => dreamStage.showDancer(order, {move: number % 2 ? "wave" : "spin", beats: beatsFrom(AT.wheel) + number, x, z, metres: 5.6, mirror: 0.3, whole: here, isTurned: number % 4 > 1, order: 3 + order * 0.05}, t));
      dreamStage.showDancer(STREETS, {move: "spin", beats: beatsFrom(AT.wheel), order: 3.6, ...middle, whole}, t);
      dreamStage.answerWater(t, {strength: 0.35 * whole, ...middle});
    } else { facts.view = "out"; dance("still", AT.out,{body: mix(1, 0.6, smooth(AT.out + 6, AT.end, t))}, 0.4); }
  }

  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {dark: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float dark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, dark); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    const {eye, aim, fov} = findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    drawPlankton(t);
    drawPlants(t);
    drawLanterns(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.dark.value = Math.max(1 - smooth(0, 1.2, t), smooth(AT.end, AT.end + 4.5, t));
    veil.visible = veil.material.uniforms.dark.value > 0;
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
