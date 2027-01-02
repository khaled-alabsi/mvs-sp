// Two Suns, One River: a red sun rises over the clay bank on the left and a golden one over the grass bank on the right. Their colours run into the river between them and meet in its middle.
// He dances on the red side, she on the golden one, then both together. When the suns go down one drop falls, and from then on the river shines by itself.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY, NEAR_BODY_WITH_WALL, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {BED_DICT} from "../kit/suncolours-bed.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";
import {buildBaobab} from "../kit/suncolours-baobab.js";
import {HAND_DICT} from "../kit/suncolours-hands.js";
import {bankAt, buildAir, buildBanks, buildGrass, buildRibbons, buildRiver, buildSky, buildStones, riverHalf, riverMid} from "../kit/suncolours-land.js";
import {buildFlowers} from "../kit/suncolours-plants.js";
import {SCENE_DICT} from "../kit/suncolours-scenes.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

// The song's own turns, from the moments its lines are sung. A beat is 0.67 seconds, four of them 2.65
const AT = {papyrus: 11.54, verse1: 21.61, sunrise: 32.32, verse2: 43.03, meet: 54.38, raft: 60.41, chorus1: 65.05, verse3: 81.01, baobab: 91.67, chorus2: 102.24, breath: 112.92, drop: 115.55, solo: 118.86, wheel: 132.0, birds: 144.52, last: 154.99, out: 168.02, end: 179.6};

// `wayA`, `wayB`: where the red and the golden sun stand, as (across, up) before the eye
const MOODS = {
  dawn: {wayA: [-0.34, -0.10], wayB: [0.55, -0.3], colA: 0x6a2c1c, colB: 0x060404, skyTop: 0x0c1830, lowA: 0x84443c, lowB: 0x2c3050, cloudColour: 0x2c2c48, bodyA: 0xff5a22, bodyB: 0x000000, tide: 0.0, stars: 0.8, clouds: 0.4, glow: 0},
  red: {wayA: [-0.34, 0.10], wayB: [0.55, -0.3], colA: 0xf07048, colB: 0x0c0604, skyTop: 0x142a4c, lowA: 0xd0684a, lowB: 0x4a4a70, cloudColour: 0x44405e, bodyA: 0xff5a22, bodyB: 0x000000, tide: 0.2, stars: 0.25, clouds: 0.4, glow: 0},
  redLate: {wayA: [-0.34, 0.15], wayB: [0.42, -0.10], colA: 0xf07048, colB: 0x4a3018, skyTop: 0x1a3a5c, lowA: 0xd0684a, lowB: 0x9a7868, cloudColour: 0x5c5068, bodyA: 0xff5a22, bodyB: 0xffd060, tide: 0.3, stars: 0.05, clouds: 0.4, glow: 0},
  both: {wayA: [-0.36, 0.22], wayB: [0.40, 0.15], colA: 0xd86a48, colB: 0xe8b868, skyTop: 0x1e5a78, lowA: 0xdc8468, lowB: 0xf0c890, cloudColour: 0x8c7488, bodyA: 0xff5a22, bodyB: 0xffd060, tide: 1, stars: 0, clouds: 0.4, glow: 0.1},
  lagoon: {wayA: [-0.36, 0.24], wayB: [0.40, 0.18], colA: 0xe87448, colB: 0xf0cc78, skyTop: 0x0a5a84, lowA: 0x4c9ca0, lowB: 0x9cd8bc, cloudColour: 0xe8a890, bodyA: 0xff5a22, bodyB: 0xffd860, tide: 1, stars: 0, clouds: 0.4, glow: 0.15},
  mauve: {wayA: [-0.38, 0.18], wayB: [0.41, 0.12], colA: 0xe06858, colB: 0xecb070, skyTop: 0x3a3098, lowA: 0xc85c9c, lowB: 0xf0a8c4, cloudColour: 0x9878c0, bodyA: 0xff5a22, bodyB: 0xffd060, tide: 1, stars: 0.1, clouds: 0.45, glow: 0.2},
  dusk: {wayA: [-0.40, 0.10], wayB: [0.42, 0.08], colA: 0xd86040, colB: 0xe0a050, skyTop: 0x1c3a64, lowA: 0xc05c48, lowB: 0xe09a5c, cloudColour: 0x6a5068, bodyA: 0xff5a22, bodyB: 0xffc850, tide: 1, stars: 0.3, clouds: 0.5, glow: 0.25},
  sunk: {wayA: [-0.40, -0.10], wayB: [0.42, -0.10], colA: 0x120806, colB: 0x120c06, skyTop: 0x080f24, lowA: 0x3a2434, lowB: 0x2c2c44, cloudColour: 0x161c34, bodyA: 0xff5a22, bodyB: 0xffc850, tide: 1, stars: 0.7, clouds: 0.3, glow: 0},
  cross: {wayA: [0, 0.24], wayB: [0, 0.19], colA: 0xe06440, colB: 0xe8ac58, skyTop: 0x26245c, lowA: 0xb8586a, lowB: 0xd89068, cloudColour: 0x6a4a78, bodyA: 0xff5a22, bodyB: 0xffd060, tide: 1, stars: 0.5, clouds: 0.4, glow: 0.55},
  night: {wayA: [-0.5, -0.4], wayB: [0.5, -0.4], colA: 0x140806, colB: 0x141006, skyTop: 0x0c1c40, lowA: 0x3c2c50, lowB: 0x2c3c5c, cloudColour: 0x243050, bodyA: 0x000000, bodyB: 0x000000, tide: 0.85, stars: 1, clouds: 0.3, glow: 1},
};
const MOOD_LIST = [[0, "dawn"], [2.0, "dawn"], [AT.papyrus, "red"], [AT.sunrise - 0.5, "redLate"], [AT.sunrise + 1.5, "redLate"], [AT.verse2 - 2.5, "both"], [AT.meet + 2, "both"], [AT.raft + 2, "lagoon"], [AT.verse3 - 4, "lagoon"], [AT.verse3 + 1, "mauve"], [AT.baobab - 2, "mauve"], [AT.baobab + 4, "dusk"], [AT.breath - 1.2, "dusk"], [AT.drop, "sunk"], [AT.solo - 0.6, "sunk"], [AT.solo + 2.0, "cross"], [AT.wheel + 1, "cross"], [AT.birds - 1, "lagoon"], [AT.last - 5, "lagoon"], [AT.last + 1.2, "night"], [200, "night"]];

// The moves: the seconds of a clip in which one begins and ends, and how many beats it lasts
const MOVE_DICT = {
  open: {clip: "his-open", from: 0.35, to: 5.0},
  gold: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY_WITH_WALL},
  pourHer: {clip: "eva-pour", from: 0.45, to: 5.1},              // one slow turn: it begins with her arm opening and ends with her smile
  pourHim: {clip: "him-pour", from: 0.1, to: 4.3},               // from 4.4 s on his left sleeve turns into stripes
  pair: {clip: "pair-sway", from: 0.5, to: 5.0, ...NEAR_BODY},   // they begin to sway at 0.5 s
  crossHer: {clip: "zuri-cross", from: 0.35, to: 5.1},
  crossHim: {clip: "his-cross", from: 0.6, to: 4.7},
  soloHer: {clip: "eva-solo", from: 0.6, to: 6.3, edge: 90},   // she stands still before it, and after it the clip's edge cuts her skirt
  soloHim: {clip: "his-solo", from: 0.3, to: 6.5},   // after it he only holds his arms open
  river: {clip: "zuri-river", from: 0.3, to: 5.0},
  wheelHer: {clip: "eva-wheel", from: 0.45, to: 4.9},
  wheelHim: {clip: "him-wheel", from: 0.8, to: 4.95},            // he begins to move at 0.8 s
  lastHim: {clip: "him-last", from: 0.2, to: 4.8},                // he bends to the river, whose light falls on him, and lays his hand on his heart
  outHer: {clip: "eva-out", from: 0.35, to: 4.95},
  outHim: {clip: "him-out", from: 0.6, to: 4.95},
};

// The bed of flowers in which both dance: from when to when it stands
const BED_TIMES = [[AT.verse1 - 5, AT.baobab + 2], [AT.chorus2 - 5, AT.breath + 2], [AT.solo - 4, AT.wheel + 2.5], [AT.last - 6, 999]];

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[17.6, AT.verse1, "h3-inkdusk", {heart: 0.42}], [29.0, AT.sunrise, "h3-hisface", {colour: [0.72, 0.30, 0.26], light: [1.0, 0.50, 0.38], much: 0.45}], [38.8, 42.6, "h3-twosuns", {part: [0, 0.66], heart: [0.27, 0.72, 0.22, 0.66], colour: [0.66, 0.28, 0.20], light: [1.0, 0.54, 0.30], much: 1, spared: 0.9}], [62.0, AT.chorus1, "h3-hyacinth", {heart: 0.68}], [77.7, AT.verse3, "h3-herface"], [98.8, AT.chorus2, "h3-blossom"], [106.0, 109.6, "h3-colourreed", {heart: 0.55, bright: 1.2}], [158.2, 161.6, "h3-glowseeds"], [164.7, AT.out, "h3-handsnight"]];

// The plants that are alive stand on cushions in the river, the red one on his side and the golden one on hers. `aside` is how far from the middle, first in a wide picture, then in a tall one
const LIVING_LIST = [
  {clip: "h3-alone-red", aside: [-11.6, -7.0], z: -10.5, high: 14, long: 8, phase: 0.2, comes: 23.0, mirror: 0.5, moved: [{from: AT.verse1, to: AT.sunrise, aside: [-11.6, -9.4]}, {from: AT.chorus1, to: AT.verse3, aside: [-11.6, -9.5]}, {from: AT.chorus2, to: AT.breath, aside: [-11.6, -9.2]}, {from: AT.solo, to: AT.wheel + 2.5, aside: [-11.6, -11.6]}]},
  {clip: "h3-alone-gold", aside: [11.8, 7.2], z: -11.5, high: 18.5, long: 9, phase: 0.7, comes: 42.8, mirror: 0.5,
    moved: [{from: AT.chorus1, to: AT.verse3, aside: [11.8, 10.9]}, {from: AT.chorus2, to: AT.breath, aside: [11.8, 9.4]}, {from: AT.solo, to: AT.wheel + 2.5, aside: [11.8, 12.8]}, {from: AT.last, to: AT.out, aside: [11.8, 9.7]}]},
];

const DANCERS = 2, TALL = 7.5, STONES = 64, HIM = 0, HER = 1;

// The parts that belong to the river, the suns and the plants: nobody dances in them
const DRAWN_LIST = [["river", 0, AT.papyrus], ["papyrus", AT.papyrus, AT.verse1], ["sunrise", AT.sunrise, AT.verse2], ["meet", AT.meet, AT.raft], ["raft", AT.raft, AT.chorus1], ["baobab", AT.baobab, AT.chorus2], ["breath", AT.breath, AT.solo], ["birds", AT.birds, AT.last]];

const BAOBAB = {x: 40, z: -34};

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[-3, 1.5, 26], [-1, 3.6, 18]], aim: [[-9, 4.0, -20], [-9, 6.0, -20]], fov: 50},
  {from: AT.papyrus, eye: [[-9.5, 4.4, 15], [-12.0, 5.2, 10]], aim: [[-19.0, 6.4, -8], [-20.5, 6.8, -9]], fov: 48, isAimSharp: true, focus: [-7.0, -5.0], much: 0.022},
  {from: AT.verse1, eye: [[9.5, 4.4, 23], [6.0, 4.0, 20]], aim: [[-0.6, 5.2, 0], [0, 5.0, 0]], fov: 48, back: 0.98},
  {from: AT.sunrise, eye: [[-4, 3.0, 22], [0, 5.2, 15]], aim: [[13, 6.4, -28], [15, 7.6, -30]], fov: 52},
  {from: AT.verse2, near: [0.28, 0.02], much: 0.020},
  {from: AT.meet, eye: [[0, 31, 8], [0, 35, -2]], aim: [[0, 0, -14], [0, 0, -14]], fov: 52},
  {from: AT.raft, eye: [[6.0, 4.2, 17.5], [8.6, 3.4, 13.6]], aim: [[15.5, 1.6, 5.4], [16.2, 1.7, 5.0]], fov: 42, isAimSharp: true, focus: [-3.4, -2.8], much: 0.018},
  {from: AT.chorus1, eye: [[-5, 3.6, 25], [4, 4.8, 23]], aim: [[0, 5.4, 0], [0, 5.8, -2]], fov: 52, back: 1.0, backWide: 0.92},
  {from: AT.verse3, near: [-0.26, 0.10], much: 0.020},
  {from: AT.baobab, eye: [[6, 5.4, 16], [15, 6.0, -2]], aim: [[26, 11, -26], [36, 15, -34]], fov: 52},
  {from: AT.chorus2, eye: [[4, 4.8, 22], [-3, 3.8, 20]], aim: [[0, 5.2, 0], [0, 5.4, 0]], fov: 48, back: 1.04, backWide: 0.96},
  {from: AT.breath, eye: [[0, 2.6, 15], [0, 1.7, 11.5]], aim: [[0, 5.0, -14], [0, 2.6, -10]], fov: 54},
  {from: AT.solo, to: AT.wheel, turn: [-0.40, 0.40], far: [22, 18.5], high: [4.6, 5.8], fov: 52, back: 1.0},
  {from: AT.wheel},
  {from: AT.birds, eye: [[12.5, 6.4, 14.5], [15.6, 5.8, 9.4]], aim: [[25.5, 5.2, 1.6], [26.0, 5.4, 0.4]], fov: 42, isAimSharp: true, much: 0.030},
  {from: AT.last, eye: [[-4.5, 3.4, 24], [3.5, 4.4, 22]], aim: [[0, 5.0, 0], [0, 5.4, -2]], fov: 52, back: 1.02, backWide: 0.94},
  {from: AT.out, eye: [[1.0, 4.2, 22], [0, 15, 42]], aim: [[0, 5.2, -4], [0, 6, -20]], fov: 52},
];

export async function buildSuncolours({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.0, glowRadius: 0.5, glowFrom: 0.98, tallWider: 1.45, contrast: 0.12, corner: 0.22, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "land" ? {} : await loadDances("suncolours", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 1});
  const motes = buildMotes(9000), plantLight = buildFlowerLight();
  motes.points.renderOrder = 5;

  // ---------- the two banks and the river between them ----------
  const standList = [];
  const addPatch = (most, first, room, findSpot) => {
    const list = [];
    for (let number = 0; number < 900 && list.length < most; number += 1) {
      const {x, z, y = bankAt(x, z), ...more} = findSpot(number * 7 + first);
      if (standList.some((one) => Math.hypot(one.x - x, one.z - z) < room)) continue;
      list.push({x, y: Math.max(y, -0.1) - 0.04, z, seed: hash(number + first + 5), tone: hash(number + first + 6), ...more});
      standList.push({x, z});
    }

    return list;
  };
  const onShore = (side, away, z) => ({x: riverMid(z) + side * (riverHalf(z) + away), z});
  const papyrusList = [
    ...addPatch(15, 3000, 1.7, (number) => ({...onShore(-1, -2.6 + 3.4 * hash(number), -15 + 17 * hash(number + 1)), size: 7.0 + 2.4 * hash(number + 2), turn: 6.28 * hash(number + 3), way: AT.papyrus - 8 + 8 * hash(number + 4)})),
    ...addPatch(12, 3900, 2.4, (number) => ({...onShore(-1, -2.4 + 3.2 * hash(number), -58 + 42 * hash(number + 1)), size: 7.4 + 2.4 * hash(number + 2), turn: 6.28 * hash(number + 3), way: -20 + 20 * hash(number + 4)}))];
  const hyacinthList = addPatch(26, 5000, 1.5, (number) => ({x: 15.6 + 3.4 * (hash(number) + hash(number + 9) - 1) * 1.6, z: 5.0 + 5.2 * (hash(number + 1) + hash(number + 8) - 1) * 1.3, y: 0.04, size: 3.4 + 1.2 * hash(number + 2), turn: 6.28 * hash(number + 3), way: AT.raft - 14 + 10 * hash(number + 4)}));
  const birdList = [
    ...addPatch(13, 7000, 1.8, (number) => ({...onShore(1, 0.2 + 5.0 * hash(number) ** 1.2, -7 + 13 * hash(number + 1)), size: 5.4 + 1.4 * hash(number + 2), turn: 1.2 * (hash(number + 3) - 0.5), way: AT.birds - 10 + 8 * hash(number + 4)})),
    ...addPatch(8, 7900, 2.4, (number) => ({...onShore(1, 0.2 + 4.0 * hash(number), -34 + 24 * hash(number + 1)), size: 5.4 + 1.2 * hash(number + 2), turn: 1.4 * (hash(number + 3) - 0.5), way: 34 + 16 * hash(number + 4)}))];
  const plantList = [["papyrus", papyrusList], ["hyacinth", hyacinthList], ["paradise", birdList]].map(([kind, list]) => ({...buildFlowers(air, kind, list, plantLight), pitchList: list.map(({seed}) => seed)}));
  // one stone for each pitch, low ones near the camera, along both shores
  const stoneList = Array.from({length: STONES}, (_, number) => { const side = number % 2 ? 1 : -1, row = Math.floor(number / 2), z = 14 - row * 2.6; return {x: riverMid(z) + side * (riverHalf(z) - 2.2 - 3.4 * ((row * 0.618) % 1)), z, size: 0.75 + 0.6 * ((number * 0.37) % 1), seed: (number * 0.713) % 1}; });
  const stones = buildStones(air, stoneList), ribbons = buildRibbons(air), baobab = buildBaobab(air, plantLight, {...BAOBAB, y: bankAt(BAOBAB.x, BAOBAB.z), opens: [-30, 6], blooms: [AT.baobab - 5, 8]});
  scene.add(buildSky(air), ...buildRiver(air), ...buildBanks(air), ...buildGrass(air, 7), ...stones.meshList, ...ribbons.meshList, ...plantList.flatMap(({meshList}) => meshList), ...baobab.meshList, motes.points);

  // ---------- the drop that lights the river ----------
  const dropLight = {fallen: {value: 0}}, dropMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    // round below and drawn out to a point above, as a drop is that has just let go
    vertexShader: "varying vec3 vNormal_, vView; void main() { vec3 p = position; float up_ = max(p.y, 0.0), narrow = 1.0 - 0.80 * smoothstep(0.0, 1.0, up_); p.xz *= narrow; p.y += 1.5 * up_ * up_; vec4 world = modelMatrix * vec4(p, 1.0); vNormal_ = normalize(mat3(modelMatrix) * vec3(normal.x, normal.y * mix(1.0, 0.35, up_), normal.z)); vView = normalize(cameraPosition - world.xyz); gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: "varying vec3 vNormal_, vView; void main() { float edge = pow(1.0 - max(dot(normalize(vNormal_), vView), 0.0), 1.6), top = smoothstep(0.2, 0.9, dot(normalize(vNormal_), normalize(vec3(-0.4, 0.8, 0.5)))); vec3 ink = mix(vec3(1.0, 0.36, 0.12), vec3(1.0, 0.74, 0.26), smoothstep(-0.7, 0.7, vNormal_.x)); gl_FragColor = vec4(ink * (0.55 + 0.8 * edge) + vec3(1.0, 0.95, 0.85) * top * 0.7, 1.0); }"}));
  const dropMirror = dropMesh.clone();
  const wave = new THREE.Mesh(new THREE.CircleGeometry(70, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: dropLight, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float fallen; varying vec2 vAt; void main() { float r = length(vAt), front = fallen * 13.0, off = r - front, line = exp(-off * off * 1.6) + 0.45 * exp(-(off + 1.9) * (off + 1.9) * 2.2) + 0.25 * exp(-(off + 3.6) * (off + 3.6) * 2.0), behind = smoothstep(0.5, -9.0, off) * 0.12; vec3 ink = mix(vec3(1.0, 0.20, 0.04), vec3(1.0, 0.40, 0.05), smoothstep(-5.0, 5.0, vAt.x)); gl_FragColor = vec4(ink * (line * 0.9 + behind) * exp(-fallen * 0.55) * smoothstep(0.0, 0.05, fallen), 1.0); }"}));
  wave.position.y = 0.05;
  wave.renderOrder = 1.8;
  wave.frustumCulled = false;
  scene.add(dropMesh, dropMirror, wave);
  const DROP_FROM = AT.breath + 0.9;            // it hangs in the air for a moment, then falls with the silence
  function letDropFall(t) {
    const isThere = t > DROP_FROM && t < AT.drop, isRunning = t >= AT.drop && t < AT.drop + 6, share = clamp((t - DROP_FROM) / (AT.drop - DROP_FROM)), y = mix(8.2, 0.2, Math.max(0, (share - 0.35) / 0.65) ** 2), long = 1 + 0.35 * smooth(0.4, 1, share), wide = 0.34 * smooth(0, 0.18, share);
    dropMesh.visible = dropMirror.visible = isThere;
    dropMesh.position.set(0, y, 0);
    dropMesh.scale.set(wide, wide * long, wide);
    dropMirror.position.set(0, -y, 0);
    dropMirror.scale.set(wide, -wide * long, wide);
    dropMirror.renderOrder = -5;
    wave.visible = isRunning;
    dropLight.fallen.value = Math.max(0, t - AT.drop);
  }

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 10.8, tall: TALL, isGroundOpen: true, ringColours: [[0.62, 0.34, 0.16], [0.40, 0.24, 0.16]], seamColour: [1.0, 0.62, 0.30], sparkColour: [1.0, 0.74, 0.32], rim: 0.55, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: () => 0.15}));

  const bed = buildFlowerBed(scene, await loadBed("suncolours", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 17, livingList: LIVING_LIST}), {time: air.time, mirror: 0.4});

  // The light on the dancers and on the living plants: each sun lights its own side, and at night the river lights them from below
  function findLights(beat) {
    const {lowA, lowB, colA, colB, skyTop} = air, up = air.glow.value;
    const one = (low, sun, ink) => ["r", "g", "b"].map((part, place) => 0.24 + low.value[part] * 0.30 + sun.value[part] * (0.52 + beat * 0.07) + ink[place] * up * 0.34);
    return {left: one(lowA, colA, [1.0, 0.42, 0.22]), right: one(lowB, colB, [1.0, 0.66, 0.30]), top: ["r", "g", "b"].map((part) => 0.18 + skyTop.value[part] * 0.5)};
  }
  let facts = {};

  // ---------- the camera ----------
  const findWheelWay = (t) => 0.40 - clamp((t - AT.wheel) / (AT.birds - AT.wheel)) * 0.9;          // the angle from which it looks at both while the ribbons wind round them
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    const back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back - 0.10 : 1);
    if (shot.from === AT.wheel) {
      // the ribbons wind round both, then the eye rises until the river is one flower
      const up = smooth(0.30, 0.72, share), way = findWheelWay(t), far = mix(20, 5, up) * (isTall ? 1.1 : 1), high = mix(5.8, 52, up);
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(5.6, 0, up), 0), fov: 52};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 5.8, 0), fov: shot.fov};
    }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov, shot, soft};
  }

  // ---------- the light of the hour ----------
  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color();
  function setAir(t) {
    const [one, two, share] = moodAt(t);
    air.time.value = t;
    air.beat.value = beatAt(t);
    for (const name of ["skyTop", "lowA", "lowB", "colA", "colB", "bodyA", "bodyB", "cloudColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    for (const name of ["tide", "stars", "clouds", "glow"]) air[name].value = mix(one[name], two[name], share);
    for (const name of ["wayA", "wayB"]) air[name].value.set(mix(one[name][0], two[name][0], share), mix(one[name][1], two[name][1], share), -1).normalize();
    // in the solo the suns change sides, and the golden one passes before the red one
    if (t > AT.solo && t < AT.birds) {
      const over = smooth(AT.solo + 1.0, AT.wheel - 1.0, t), away = 1 - smooth(AT.wheel + 1, AT.birds - 1, t), rise = smooth(AT.solo - 0.6, AT.solo + 2.0, t);
      const red = mix(-0.36, 0.36, over), gold = mix(0.40, -0.38, over);
      if (away > 0) { air.wayA.value.set(red, mix(-0.10, 0.25, rise), -1).normalize(); air.wayB.value.set(gold, mix(-0.10, 0.21, rise), -1).normalize(); }
    }
    // while the eye looks down from above, the suns go back to their own sides unseen
    if (t >= AT.wheel + 9 && t < AT.birds) { air.wayA.value.set(-0.36, 0.22, -1).normalize(); air.wayB.value.set(0.40, 0.15, -1).normalize(); }
    air.glow.value = Math.max(air.glow.value, 0.75 * smooth(AT.drop, AT.drop + 2.6, t) * (1 - smooth(AT.solo + 1, AT.solo + 4, t)));
    air.named.value = smooth(AT.meet + 0.3, AT.meet + 1.8, t) * (1 - smooth(AT.raft + 0.2, AT.raft + 0.6, t));
    air.bloomed.value = smooth(AT.wheel + 3.5, AT.wheel + 6.5, t) * (1 - smooth(AT.birds - 0.1, AT.birds, t));
    ribbons.set({risen: 1.1 * smooth(AT.wheel - 3.5, AT.wheel + 2.5, t) * (1 - smooth(AT.wheel + 4.5, AT.wheel + 7.5, t)), towards: findWheelWay(t), wide: 6.4});
    plantLight.bloom.value = t;
    plantList.forEach(({setLevels, pitchList}) => setLevels(pitchList.map((pitch) => song.bandAt(t, pitch))));
    baobab.setLevels(baobab.spotList.map(({seed}) => song.bandAt(t, seed)));
    stones.setLevels(stoneList.map((_, number) => clamp(song.bandAt(t, number / (STONES - 1)) * 1.2)));
  }

  // By day seeds hang in the light of the suns; at night drops of light rise out of the river
  function drawAirLights(t) {
    const night = smooth(0.45, 0.95, air.glow.value), day = 1 - night;
    for (let number = 0; number < 320; number += 1) {
      const y = 1.0 + ((hash(number + 642) * 13 + t * (0.10 + 0.20 * hash(number + 643))) % 13), x = ((hash(number + 640) * 50 + Math.sin(t * 0.4 + number) * 1.2 + t * 0.5) % 50) - 25, z = (hash(number + 641) - 0.55) * 44, glint = 0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7), seen = glint * smooth(0.8, 2.2, y) * smooth(14, 11, y), left = smooth(6, -6, x);
      if (day > 0.01) motes.add(x, y, z, -(0.028 + 0.05 * hash(number + 644) ** 3), 1.0, mix(0.80, 0.52, left), mix(0.44, 0.28, left), 0.55 * day * seen);
      if (night > 0.01) motes.add(x * 0.8, y, z, 0.05 + 0.09 * hash(number + 645) ** 3, 1.0, mix(0.66, 0.36, left), mix(0.24, 0.14, left), 0.75 * night * seen);
    }
    const age = t - AT.drop;
    if (age > 0 && age < 2.2) for (let number = 0; number < 160; number += 1) {
      const way = number * 2.39996, up = 2.2 + 3.4 * hash(number + 1703), out = 0.6 + 1.7 * hash(number + 1702), y = 0.1 + up * age - 4.9 * age * age; if (y < 0) continue;
      motes.add(Math.cos(way) * out * age, y, Math.sin(way) * out * age, -(0.03 + 0.05 * hash(number + 1704)), 1.0, mix(0.72, 0.38, smooth(0.4, -0.4, Math.cos(way))), 0.20, 0.95);
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "river", films: covers, isDancing: false};
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    dreamStage.answerWater(t, {strength: drawn ? 0 : 0.8});
    if (drawn) facts.view = drawn[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    if (!(t > AT.wheel + 2.5 && t < AT.last)) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat
    const RED = [1.0, 0.46, 0.20], GOLD = [1.0, 0.80, 0.36], dance = (number, move, seconds, more = {}, strength = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(number, {move, scene: seconds, order: 3 + number * 0.1, ...more}, t), t, {strength, colour: number === HIM ? RED : GOLD});
    // both stand side by side, he on the side of the red sun; `apart` is half the way between them
    let places;
    const both = (his, hers, seconds, apart, more = {}, strength = 0.8) => { const aside = apart * (isTall ? 0.80 : 1); places = [{x: -aside, z: -0.4}, {x: aside, z: 0.4}]; dreamStage.answerWater(t, {strength: t >= AT.wheel + 3 && t < AT.birds ? 0.2 : 0.8, places}); dance(HIM, his, seconds, {x: -aside, z: -0.4, ...more}, strength); dance(HER, hers, seconds, {x: aside, z: 0.4, isTurned: true, ...more}, strength); };
    // the seconds are those in which the dance plays once. A dance that is longer than its scene goes on till the picture changes
    if (t < AT.sunrise) { facts.view = "him"; dance(HIM, "open", [AT.verse1, AT.sunrise], {whole: smooth(AT.verse1 - 0.1, AT.verse1 + 1.4, t)}); }
    else if (t < AT.meet) { facts.view = "gold"; dance(HER, "gold", [AT.verse2, AT.meet], {}, 0.4); }
    else if (t < AT.verse3) { facts.view = "chorus"; both("pourHim", "pourHer", [AT.chorus1, 78.5], 3.4); }
    else if (t < AT.baobab) { facts.view = "pair"; dance(HER, "pair", [AT.verse3, AT.baobab], {}, 0.3); }
    else if (t < AT.breath) { facts.view = "closer"; both("crossHim", "crossHer", [AT.chorus2, AT.breath], 3.1); }
    else if (t < AT.wheel) {
      facts.view = "solo";
      both("soloHim", "soloHer", [AT.solo, AT.wheel], 3.0, {}, 1.0);
    } else if (t < AT.birds) { facts.view = "wheel"; both("wheelHim", "wheelHer", [AT.wheel, AT.wheel + 7], 2.6, {mirror: mix(0.8, 0.2, smooth(4, 8, t - AT.wheel)), whole: 1 - smooth(AT.wheel + 4.0, AT.wheel + 5.9, t)}, 0.5); }      // gone before the camera looks down too steeply: they would look pressed flat
    else if (t < AT.out) { facts.view = "last"; both("lastHim", "river", [AT.last, AT.out], 2.7); for (const place of places) place.isBent = true; }
    else { facts.view = "out"; both("outHim", "outHer", [AT.out, AT.end], 2.6, {whole: 1 - smooth(AT.end - 4.4, AT.end - 1.4, t)}, 0.4); }
    if (t < AT.wheel + 4.5 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.28 + 0.20 * beatAt(t), dancers: places});
  }

  // The picture comes out of the dark before the first sun and ends in the dark of the river's night
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {much: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(0.012, 0.010, 0.030, much); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    letDropFall(t);
    const {eye, aim, fov, shot = {}, soft = 0} = t < AT.out ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    drawAirLights(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.much.value = Math.max(1 - smooth(0, 1.8, t), smooth(AT.end - 2.2, AT.end + 0.2, t));
    veil.visible = veil.material.uniforms.much.value > 0;
    stage.setFocus(findLens(shot, soft, eye, facts.films, isTall, aim));
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
