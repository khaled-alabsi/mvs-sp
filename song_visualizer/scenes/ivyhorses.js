// Old Carousel, Slow Stars: a carousel sleeps in a meadow by the sea under ivy. It begins to turn, its lamps cough and glow, its white horse steps off the boards and walks up the night; the
// roof opens like a rose, horses and lions circle in the air, and for a moment they all walk over red dust as on Mars.
import * as THREE from "three";
import {comeNear} from "../kit/dance-distance.js";
import {loadDances} from "../kit/dancing-dancer.js";
import {NEAR_BODY_WITH_WALL, buildDreamStage, buildSlowBeat, findLens, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {buildFlowerBed, findBedGrowth, layBed, loadBed} from "../kit/flower-bed.js";
import {FLOOR, RIM, buildAir, buildSky} from "../kit/ivyhorses-air.js";
import {BED_DICT} from "../kit/ivyhorses-bed.js";
import {BULBS, NAMED, RIDERS, RING, buildCarousel, buildLantern, turnPlace, wayOfRider, wayOfSheet} from "../kit/ivyhorses-carousel.js";
import {DUST, buildDust, buildField, buildFloor, buildGrass, dustAt, heightAt} from "../kit/ivyhorses-field.js";
import {HAND_DICT} from "../kit/ivyhorses-hands.js";
import {buildRiders, stepAfter} from "../kit/ivyhorses-horses.js";
import {buildChestnut, buildFlowers} from "../kit/ivyhorses-plants.js";
import {SCENE_DICT} from "../kit/ivyhorses-scenes.js";
import {buildLivingPlants, placeLivingPlants} from "../kit/living-plants.js";
import {buildFlowerLight} from "../kit/plant-sheets.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

// The song's own turns, from the moments its lines are sung. A slow beat is 0.69 seconds
const AT = {horse: 8.6, verse1: 17.6, holly: 31.0, near: 42.6, chorus1: 51.2, rose: 67.4, lamp: 77.4, white: 85.6, lead: 93.8, tree: 102.2, chorus2: 111.2, open: 119.0, lions: 127.2, breath: 132.4, solo: 136.2, above: 146.4, last: 154.4, mars: 166.2, out: 173.0, end: 179.6};

// `way`: where the sun stands, later where the morning comes from
const MOODS = {
  green: {skyTop: 0x4c7c78, skyLow: 0xe2d6a2, edgeColour: 0xc8c492, hazeColour: 0xa8b490, sunColour: 0xe6c47c, way: [-0.52, 0.27, -0.81], disc: 1, stars: 0, lamps: 0, moons: 0, murk: 0.0038},
  gold: {skyTop: 0x406c78, skyLow: 0xeebc80, edgeColour: 0xd8a87c, hazeColour: 0xb89c7c, sunColour: 0xecA860, way: [-0.44, 0.18, -0.88], disc: 1, stars: 0, lamps: 0, moons: 0, murk: 0.0034},
  dusk: {skyTop: 0x24426c, skyLow: 0xe09878, edgeColour: 0xb8848c, hazeColour: 0x80707c, sunColour: 0xc87c60, way: [-0.40, 0.10, -0.91], disc: 0, stars: 0.35, lamps: 0, moons: 0, murk: 0.0030},
  blue: {skyTop: 0x0c1a4c, skyLow: 0x4c5c90, edgeColour: 0x5c6c9c, hazeColour: 0x303c64, sunColour: 0x505c90, way: [0.40, 0.60, -0.70], disc: 0, stars: 0.95, lamps: 1, moons: 0, murk: 0.0028},
  deep: {skyTop: 0x0a1444, skyLow: 0x384880, edgeColour: 0x4c7c94, hazeColour: 0x28345c, sunColour: 0x48548c, way: [0.40, 0.60, -0.70], disc: 0, stars: 1.1, lamps: 1, moons: 0, murk: 0.0024},
  hush: {skyTop: 0x060a24, skyLow: 0x182448, edgeColour: 0x20344c, hazeColour: 0x141c38, sunColour: 0x303c60, way: [0.40, 0.60, -0.70], disc: 0, stars: 0.75, lamps: 0, moons: 0, murk: 0.0034},
  violet: {skyTop: 0x1c0c48, skyLow: 0x7040a8, edgeColour: 0xb080cc, hazeColour: 0x3c2864, sunColour: 0x7058a0, way: [0.40, 0.60, -0.70], disc: 0, stars: 1.1, lamps: 1.05, moons: 0, murk: 0.0023},
  sea: {skyTop: 0x04243c, skyLow: 0x1c8c80, edgeColour: 0x78d0a8, hazeColour: 0x1c4c50, sunColour: 0x488c80, way: [0.40, 0.60, -0.70], disc: 0, stars: 1.1, lamps: 1, moons: 0, murk: 0.0024},
  rosy: {skyTop: 0x141444, skyLow: 0x8c4c78, edgeColour: 0xb86c70, hazeColour: 0x4c305c, sunColour: 0x806080, way: [0.40, 0.55, -0.73], disc: 0, stars: 1.1, lamps: 1.05, moons: 0, murk: 0.0022},
  mars: {skyTop: 0x141a44, skyLow: 0xc8887c, edgeColour: 0x7c5880, hazeColour: 0x8c5c60, sunColour: 0xf4c49c, way: [-0.55, 0.42, 0.72], disc: 0, stars: 1.0, lamps: 0, moons: 1, murk: 0.0032},
  morning: {skyTop: 0x6090b0, skyLow: 0xecc4a4, edgeColour: 0xd4b4ac, hazeColour: 0xb8a49c, sunColour: 0xf0b880, way: [0.42, 0.24, -0.87], disc: 1, stars: 0.08, lamps: 0.22, moons: 0, murk: 0.0028},
};
const MOOD_LIST = [[0, "green"], [AT.verse1 + 4, "green"], [AT.holly, "gold"], [AT.near + 2, "gold"], [AT.chorus1 + 5, "dusk"], [AT.lamp - 1, "dusk"], [AT.lamp + 7, "blue"], [AT.lead, "blue"], [AT.tree, "deep"], [AT.chorus2 - 2, "deep"], [AT.chorus2 + 2, "violet"], [AT.breath - 0.6, "violet"], [AT.breath + 0.8, "hush"], [AT.solo - 0.2, "hush"], [AT.solo + 1.4, "sea"], [AT.above + 4, "sea"], [AT.last + 3, "rosy"], [AT.mars - 0.05, "rosy"], [AT.mars, "mars"], [AT.out - 0.05, "mars"], [AT.out, "morning"], [200, "morning"]];

// The moves: the seconds of a clip in which one begins and ends. Each plays once in its scene, forwards
const MOVE_DICT = {
  field: {clip: "eva-field", from: 0.1, to: 4.9},
  near: {clip: "eva-near", from: 0.1, to: 4.9, ...NEAR_BODY_WITH_WALL},
  turn: {clip: "eva-turn", from: 0.1, to: 4.9},
  lead: {clip: "eva-lead", from: 0.1, to: 4.9},
  lift: {clip: "eva-lift", from: 0.1, to: 4.9},
  solo: {clip: "eva-solo", from: 0.1, to: 8.2},
  round: {clip: "eva-round", from: 0.1, to: 4.9},
  rise: {clip: "eva-rise", from: 0.1, to: 4.9},
  open: {clip: "eva-open", from: 0.1, to: 4.9},
  lastEva: {clip: "eva-last", from: 0.1, to: 4.9},
  lastZuri: {clip: "zuri-last", from: 0.1, to: 4.9},
  lastMakena: {clip: "makena-last", from: 0.1, to: 4.9},
};
// When the flower bed round her grows and when it sinks back into the floor
const BED_TIMES = [[AT.verse1 - 4, AT.holly + 1], [AT.near - 5, AT.rose + 1], [AT.lead - 5, AT.tree + 1], [AT.chorus2 - 5, AT.lions + 1], [AT.solo - 3, AT.above + 1], [AT.last - 5, AT.mars + 1], [AT.out - 4, 999]];

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[13.8, AT.verse1, "h3-mane"], [39.4, AT.near, "h3-holly"], [54.8, 58.2, "h3-rounder"], [64.2, AT.rose, "h3-face"], [71.2, 74.6, "h3-namesayers"], [AT.lamp, 80.8, "h3-lampbuds"], [98.8, AT.tree, "h3-hand"], [108.0, AT.chorus2, "h3-candle"], [115.2, 118.4, "h3-bulb"], [123.8, AT.lions, "h3-sleeve"], [163.0, AT.mars, "h3-rose"]];

// The plants that are alive stand on the part of the floor that does not turn, behind her. `aside` is how far from the middle, first in a wide picture, then in a tall one
// The bulb flower leaves its place while the white horse stands there
const BULB_FLOWER = {clip: "h3-alone-bulbflower", aside: [10.4, 6.8], z: -11.6, high: 14, long: 9, phase: 0.7, mirror: 0.45};
const LIVING_LIST = [
  {clip: "h3-alone-twist", aside: [-10.4, -6.8], z: -11.0, high: 14, long: 8, phase: 0.2, comes: 19.4, mirror: 0.45, moved: [{from: AT.last, to: AT.mars, aside: [-10.4, -9.5]}]},
  {...BULB_FLOWER, comes: 44.0, goes: AT.lead - 1},
  {...BULB_FLOWER, comes: AT.chorus2 - 3.5, goes: AT.out - 1, moved: [{from: AT.last, to: AT.mars, aside: [10.4, 9.0]}]},
];
const DANCERS = 3;

// The parts that belong to the carousel, its animals and the plants: nobody dances in them
const DRAWN_LIST = [["ivy", 0, AT.horse], ["horse", AT.horse, AT.verse1], ["holly", AT.holly, AT.near], ["rose", AT.rose, AT.lamp], ["name", AT.lamp, AT.white], ["white", AT.white, AT.lead], ["tree", AT.tree, AT.chorus2], ["lions", AT.lions, AT.breath], ["breath", AT.breath, AT.solo], ["mars", AT.mars, AT.out]];

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly. With `isRiding` both are counted on the carousel and turn with it; `tallUp`: how much higher the
// tall picture looks
const SHOT_LIST = [
  {from: 0, tallUp: 4, eye: [[-25, 3.4, 60], [-15, 5.0, 51]], aim: [[-5, 10.5, 20], [-3, 11.5, 20]], fov: 50},
  {from: AT.horse, isRiding: true, eye: [[-9.0, 6.0, -14.5], [-7.0, 6.8, -17.2]], aim: [[-1.6, 7.0, -27.4], [-2.8, 7.4, -27.4]], fov: 44},
  {from: AT.verse1, eye: [[5, 3.8, 24], [1, 4.2, 22]], aim: [[-1.6, 5.8, 0], [-0.6, 5.9, 0]], fov: 50, back: 0.92, backWide: 0.94},
  {from: AT.holly, eye: [[-25, 4.6, 52], [-21.5, 6.0, 49]], aim: [[-17.5, 4.6, 39], [-17.0, 5.8, 39]], fov: 46, isAimSharp: true, focus: [-2.0, -3.2], much: 0.026},
  {from: AT.near, near: [-0.26, 0.02], much: 0.020},
  {from: AT.chorus1, eye: [[-5, 3.8, 24.5], [4, 4.8, 23.5]], aim: [[0, 6.4, 0], [0, 6.8, -2]], fov: 54, back: 0.98, backWide: 0.94},
  {from: AT.rose, isRiding: true, eye: [[8.0, 5.6, -19.5], [9.0, 8.2, -20.8]], aim: [[11.6, 5.8, -29.2], [11.6, 8.8, -29.2]], fov: 44, isAimSharp: true, focus: [-1.0, -1.0], much: 0.022},
  {from: AT.lamp, isRiding: true, eye: [[4.0, 9.0, 63], [12.0, 14.0, 55]], aim: [[6.4, 17.0, 32.4], [6.4, 18.8, 32.4]], fov: 40},
  {from: AT.white, isRiding: true, eye: [[2.6, 7.0, -13.5], [4.4, 7.6, -15.8]], aim: [[11.6, 7.4, -25.0], [10.6, 8.0, -25.4]], fov: 46},
  {from: AT.lead, eye: [[-4, 3.8, 24], [1, 4.4, 22]], aim: [[1.8, 6.0, 0], [1.4, 6.0, 0]], fov: 50, back: 0.96, backWide: 0.94},
  {from: AT.tree, eye: [[-57, 3.4, 5], [-54, 6.0, 0]], aim: [[-53, 14, -26], [-47, 31, -46]], fov: 56},
  {from: AT.chorus2, eye: [[4.5, 4.4, 24.5], [-3.5, 3.4, 23.5]], aim: [[0, 6.6, 0], [0, 8.6, -2]], fov: 56, back: 0.98, backWide: 0.94},
  {from: AT.lions, eye: [[-1, 3.2, 17], [2, 2.8, 12]], aim: [[-7, 15, -22], [4, 27, -22]], fov: 58},
  {from: AT.breath, eye: [[-3.4, 5.0, 8], [-1.8, 5.6, 5.4]], aim: [[1.6, 8.0, -12], [2.4, 8.2, -12]], fov: 48},
  {from: AT.solo, to: AT.above, turn: [-0.42, 0.42], far: [23, 19.5], high: [3.8, 5.8], fov: 54, back: 0.96},
  {from: AT.above},
  {from: AT.last, eye: [[-4.0, 3.4, 25], [3.0, 4.0, 24]], aim: [[0, 7.6, 0], [0, 9.2, -2]], fov: 57, back: 1.0, backWide: 0.95},
  {from: AT.mars, isOnDust: true, tallUp: 9, eye: [[-12, 5.0, 24], [-2, 7.6, 21]], aim: [[4, 8.5, -26], [10, 10.0, -26]], fov: 50},
  {from: AT.out, eye: [[-1.5, 3.8, 23], [0.4, 6.0, 30]], aim: [[0.6, 6.0, 0], [0.6, 8.0, -4]], fov: 50, back: 1.0, backWide: 0.95},
];

const WHITE = 5, LION_LIST = [2, 8], COATS = [2, 1, 6, 4, 3, 0, 5, 1, 6, 2, 3, 4];
const TREE_LIST = [{x: -48, z: -27, high: 25, seed: 5}, {x: 66, z: -46, high: 28, seed: 12}];

export async function buildIvyhorses({renderer, song, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.17, glowRadius: 0.55, glowFrom: 0.86, tallWider: 1.45, contrast: 0.14, corner: 0.22, hasFocus: true});
  const {scene, camera, isTall} = stage, air = buildAir(), size = renderer.getSize(new THREE.Vector2());
  const dances = study === "land" ? {} : await loadDances("ivyhorses", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 1});
  const motes = buildMotes(6000), plantLight = buildFlowerLight();
  motes.points.renderOrder = 7;

  // ---------- the carousel and its meadow ----------
  const floor = buildFloor(air), carousel = buildCarousel(air), lantern = buildLantern(air), horses = buildRiders(air, "horse", {most: 18}), lions = buildRiders(air, "lion", {most: 5}), dust = buildDust(air);
  const seat = (first, more) => ({turn: TAU * hash(first), seed: hash(first + 1), tone: hash(first + 2), way: -60, ...more});
  const hollyList = [];
  for (let one = 0; one < 900 && hollyList.length < 46; one += 1) {
    const isBed = hollyList.length < 15, seed = one * 9 + 300, way = TAU * hash(seed), far = Math.sqrt(hash(seed + 1)), x = isBed ? -16.5 + Math.cos(way) * far * 7.5 : Math.sin(way) * (FLOOR + 5 + 20 * far), z = isBed ? 39.5 + Math.sin(way) * far * 3.4 : Math.cos(way) * (FLOOR + 5 + 20 * far);
    if (Math.hypot(x, z) < FLOOR + 1.6 || (!isBed && z > 20 && x < 26) || hollyList.some((other) => Math.hypot(other.x - x, other.z - z) < 1.7)) continue;
    hollyList.push({x, y: heightAt(x, z) - 0.1, z, size: 8.0 + 3.4 * hash(seed + 2), ...seat(seed + 3, {way: isBed ? AT.holly - 12 + 5 * hash(seed + 6) : 20 + 20 * hash(seed + 6)})});
  }
  // roses wind round the posts, ivy climbs them outside and hangs from the edge of the roof
  const postList = Array.from({length: 8}, (_, number) => (number + 0.5) / 8 * TAU), roseList = [], ivyList = [];
  postList.forEach((way, post) => {
    for (let one = 0; one < 5; one += 1) { const seed = post * 90 + one * 9 + 4000, off = (one % 2 ? 0.45 : -0.45); roseList.push({x: Math.sin(way) * (FLOOR - 2.1) + Math.cos(way) * off, y: 0.1 + one * 2.7, z: Math.cos(way) * (FLOOR - 2.1) - Math.sin(way) * off, size: 5.6 + 1.2 * hash(seed + 5), ...seat(seed, {way: AT.rose - 13.5 + one * 1.7 + 2.0 * hash(seed + 6)})}); }
    for (let one = 0; one < 3; one += 1) { const seed = post * 90 + one * 9 + 5000, off = (one - 1) * 0.6; ivyList.push({x: Math.sin(way) * (FLOOR - 1.0) + Math.cos(way) * off, y: 0, z: Math.cos(way) * (FLOOR - 1.0) - Math.sin(way) * off, size: 9 + 6 * hash(seed + 5), ...seat(seed, {turn: -way, tone: 0.2})}); }
  });
  for (let one = 0; one < 62; one += 1) { const seed = one * 9 + 6000, way = (one + 0.7 * hash(seed + 4)) / 62 * TAU, clump = 0.5 + 0.5 * Math.sin(way * 5 + 1.3); if (Math.abs(((way - wayOfSheet(NAMED) + Math.PI) % TAU + TAU) % TAU - Math.PI) < 0.21) continue; ivyList.push({x: Math.sin(way) * (FLOOR + 0.35), y: RIM + 0.3 + 3.6 * hash(seed + 7), z: Math.cos(way) * (FLOOR + 0.35), size: 3.5 + 6.5 * clump * hash(seed + 5) + 1.6 * clump, ...seat(seed, {turn: -way, tone: 0.8})}); }
  const plantList = [["hollyhock", hollyList, {opening: [4, 15]}], ["rose", roseList, {opening: [5, 15], isRiding: true}], ["ivy", ivyList, {isRiding: true}]].map(([kind, list, more]) => ({...buildFlowers(air, kind, list, plantLight, more), pitchList: list.map(({seed}) => seed)}));
  const treeList = TREE_LIST.map((tree) => buildChestnut(air, {...plantLight, candlesFrom: AT.tree - 9}, {...tree, y: heightAt(tree.x, tree.z)}));
  const isTaken = (x, z) => TREE_LIST.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 2.4) || (x < -14 && x > -30 && z > 44 && z < 56 && hash(Math.round(x * 90) + Math.round(z * 7000)) < 0.6);
  const home = [...buildField(air), buildGrass(air, isTaken), ...floor.meshList, ...carousel.meshList, ...plantList.flatMap(({meshList}) => meshList), ...treeList.flatMap(({meshList}) => meshList)];
  scene.add(buildSky(air), ...home, dust, ...lantern.meshList, ...horses.meshList, ...lions.meshList, motes.points);

  const dreamStage = buildDreamStage({scene, camera, motes, time: air.time, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList: FILM_LIST, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 13.5, tall: 7.5, isGroundOpen: true, ringColours: [[0.44, 0.30, 0.16], [0.20, 0.28, 0.46]], seamColour: [1.0, 0.76, 0.48], sparkColour: [1.0, 0.80, 0.52], rim: 0.5, lights: findLights});
  const living = buildLivingPlants(scene, dances, placeLivingPlants(LIVING_LIST, {isTall, groundAt: () => 0.15}));
  const bed = buildFlowerBed(scene, await loadBed("ivyhorses", BED_DICT), layBed({bedDict: BED_DICT, isTall, seed: 41, livingList: LIVING_LIST}), {time: air.time, mirror: 0.3, living});
  let facts = {};

  // The light on the dancer and on the living plants: the ring of bulbs warms them from both sides and from above, the sky lights the rest
  function findLights(beat) {
    const {skyLow, skyTop, sunColour, sunWay, lamps} = air, part = ["r", "g", "b"], LAMP = [1.0, 0.63, 0.32], under = 1 - 0.45 * (1 - air.roof.value), sunOn = (side) => (0.30 + 0.60 * clamp(side * sunWay.value.x * 1.5 + 0.4)) * under, one = (side) => part.map((name, place) => 0.17 + skyLow.value[name] * 0.40 + sunColour.value[name] * sunOn(side) * (0.8 + beat * 0.08) + LAMP[place] * lamps.value * (0.30 + 0.05 * beat));
    return {left: one(-1), right: one(1), top: part.map((name, place) => 0.17 + skyTop.value[name] * 0.42 + sunColour.value[name] * 0.10 * under + LAMP[place] * lamps.value * 0.16)};
  }

  // ---------- how far everything has turned ----------
  // seconds, and how fast the carousel turns then, in parts of a circle's arc a second. The list is added up once
  const PACE = [[0, 0], [AT.chorus1 - 0.4, 0], [AT.chorus1 + 4, 0.15], [AT.rose - 0.5, 0.15], [AT.rose + 1, 0.06], [AT.lamp, 0.06], [AT.white, 0.05], [AT.white + 3, 0], [AT.chorus2 - 0.5, 0], [AT.chorus2 + 3, 0.16], [AT.breath - 1.4, 0.14], [AT.breath + 0.2, 0], [AT.solo, 0], [AT.solo + 2, 0.10], [AT.last, 0.12], [AT.last + 3, 0.19], [AT.out - 0.1, 0.19], [AT.out, 0.05], [AT.end, 0.015]], STEP = 0.05, spinList = [0];
  const steps = (t, list) => { const place = Math.max(0, list.findLastIndex(([from]) => t >= from)), [from, one] = list[place], [to, two] = list[place + 1] ?? [from + 1, one]; return mix(one, two, clamp((t - from) / (to - from))); };
  for (let t = STEP; t <= AT.end + 2; t += STEP) spinList.push(spinList.at(-1) + steps(t, PACE) * STEP);
  const spinAt = (t) => { const at = clamp(t / STEP, 0, spinList.length - 1.001), low = Math.floor(at); return mix(spinList[low], spinList[low + 1], at - low); };
  const roofAt = (t) => smooth(AT.open, AT.open + 7.5, t);

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5), back = isTall ? shot.back ?? 1 : shot.backWide ?? (shot.back ? shot.back - 0.10 : 1);
    if (shot.from === AT.above) {
      // the eye rises straight up between the petals until the carousel is a rose that turns, with her in its middle
      const up = smooth(0, 0.85, share), far = mix(21, 9, up), high = mix(13, 104, up);
      return {eye: V(0, high, far), aim: V(0, mix(3, 0, up), 0), fov: 56};
    }
    if (shot.near) return {...findNearView(soft, {isTall, turn: shot.near}), shot, soft};
    const lifted = isTall ? 3.4 : 0;
    if (shot.turn) { const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back; return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 6.6 + lifted * 0.6, 0), fov: shot.fov}; }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);
    aim.y += shot.backWide ? lifted : isTall ? shot.tallUp ?? 0 : 0;
    if (shot.isRiding) for (const one of [eye, aim]) { const {x, z} = turnPlace(one.x, one.z, spinAt(t)); one.x = x; one.z = z; }
    if (shot.isOnDust) for (const one of [eye, aim]) one.x += DUST.x;
    eye.sub(aim).multiplyScalar(back).add(aim);

    return {eye, aim, fov: shot.fov, shot, soft};
  }

  // ---------- horses and lions ----------
  const levelOf = (t, number, many) => clamp(song.bandAt(t, (number + 0.5) / many) * 1.1);
  function setRiders(t, eye) {
    const horseList = [], lionList = [], spin = spinAt(t), isHushed = t >= AT.breath && t < AT.solo;
    if (t >= AT.mars && t < AT.out) {
      // the whole herd walks over the red dust, two long rows one behind the other
      for (let number = 0; number < 17; number += 1) { const isLion = number % 6 === 4, row = number % 3, x = DUST.x - 58 + number * 7.4 + (t - AT.mars) * 3.2 + 3 * hash(number + 3), z = -15 - row * 9.5 + 4 * (hash(number + 9) - 0.5), y = dustAt(x, z), big = 1.0 + 0.12 * hash(number + 5); (isLion ? lionList : horseList).push({x, y: y - 0.04, z, turn: 0.03, step: stepAfter(x - DUST.x, big) + number * 1.7, alive: 1, level: levelOf(t, number, 17), size: big, coat: isLion ? 6 : number === 7 ? 0 : COATS[number % 12] % 6, steep: Math.atan2(dustAt(x + 2, z) - dustAt(x - 2, z), 4)}); }
      horses.set(horseList); lions.set(lionList);
      return;
    }
    const up = smooth(AT.lions - 1.0, AT.lions + 6.5, t) * (t < AT.out ? 1 : 0), leaves = up > 0;
    for (let number = 0; number < RIDERS; number += 1) {
      const isLion = LION_LIST.includes(number), own = wayOfRider(number), bob = 1.15 + 0.85 * Math.sin(spin * 5.2 + number * 2.1), coat = COATS[number];
      if (number === WHITE && t >= AT.lead) continue;
      // on their poles they turn with the boards; later they leave them and walk round in the air, each a little higher than the one before
      const flown = leaves ? Math.max(0, t - AT.lions) * 0.105 * (isHushed ? 0 : 1) + (isHushed ? (AT.breath - AT.lions) * 0.105 : 0) - (t >= AT.solo ? (AT.solo - AT.breath) * 0.105 : 0) : 0, late = smooth(0, 1, up * 1.5 - 0.5 * hash(number + 40)), way = own + (leaves ? mix(spin, spinAt(AT.lions) + flown, late) : spin), far = RING - late * (t >= AT.above ? 6 : 3), y = bob + late * (7.5 + 4.0 * Math.sin(way * 2 + 0.7) + 3.5 * hash(number + 50)), x = Math.sin(way) * far, z = Math.cos(way) * far;
      if (Math.hypot(x - eye.x, z - eye.z) < 9 && t < AT.above) continue;
      (isLion ? lionList : horseList).push({x, y, z, turn: way, step: stepAfter(way * far) + number * 1.9, alive: late, level: isHushed ? 0.08 : levelOf(t, number, RIDERS), steep: late * 0.22 * Math.cos(way * 2 + 0.7), size: 1, coat, look: number === WHITE ? -0.95 * smooth(AT.white + 2.2, AT.white + 5.0, t) : 0});
    }
    // the white horse: it steps off the boards, walks up the night behind the chestnut, and comes back to her
    const white = {coat: 0, alive: 1, size: 1, level: isHushed ? 0.15 : 0.4 + 0.6 * levelOf(t, 4, 9)};
    if (t >= AT.lead && t < AT.tree) { const share = clamp((t - AT.lead) / 5.2), go = 1 - (1 - share) ** 2, x = mix(20, 6.6, go), z = mix(-15, -4.6, go); horseList.push({...white, x, y: 0, z, turn: Math.PI + 0.66, step: stepAfter(16.9 * go), look: 0.55 * smooth(3.6, 5.6, t - AT.lead)}); }
    else if (t >= AT.tree && t < AT.chorus2) { const way = (t - AT.tree) * 6.4, x = isTall ? -80 + way * 0.7 : -98 + way, y = isTall ? 52 + way * 0.40 : 15 + way * 0.62; horseList.push({...white, x, y, z: -60, turn: 0, steep: 0.54, step: stepAfter(way * 1.18, 2.3), size: 2.3}); }
    else if (t >= AT.breath && t < AT.solo) horseList.push({...white, x: 6.0, y: 0, z: -12.5, turn: Math.PI + 0.10, step: 0.4, look: 1.15 * smooth(AT.breath + 0.7, AT.breath + 2.6, t)});
    else if (t >= AT.last && t < AT.mars) { const way = (t - AT.last) * 4.2; horseList.push({...white, x: -34 + way, y: 24 + way * 0.34, z: -58, turn: 0, steep: 0.32, step: stepAfter(way * 1.05, 1.5), size: 1.5}); }
    else if (t >= AT.out) horseList.push({...white, x: 7.4, y: 0, z: -5.4, turn: Math.PI + 0.35, step: 0.4, look: 0.45, level: 0.1});
    horses.set(horseList); lions.set(lionList);
  }

  // ---------- the light of the hour ----------
  const moodAt = (t) => { const place = Math.max(0, MOOD_LIST.findLastIndex(([from]) => t >= from)), [from, one] = MOOD_LIST[place], [to, two] = MOOD_LIST[place + 1] ?? [from + 1, one]; return [MOODS[one], MOODS[two], smooth(0, 1, (t - from) / (to - from))]; }, tint = new THREE.Color(), toSun = V();
  function setAir(t, eye) {
    const [one, two, share] = moodAt(t), isOnDust = t >= AT.mars && t < AT.out, isHushed = t >= AT.breath && t < AT.solo;
    air.time.value = t;
    air.beat.value = beatAt(t);
    for (const name of ["skyTop", "skyLow", "edgeColour", "hazeColour", "sunColour"]) air[name].value.set(one[name]).lerp(tint.set(two[name]), share);
    for (const name of ["disc", "stars", "lamps", "moons", "murk"]) air[name].value = mix(one[name], two[name], share);
    // the lamps cough before they burn: one after the other, with breaks
    if (t > AT.lamp && t < AT.white) air.lamps.value = t < AT.lamp + 7 ? smooth(AT.lamp + 0.4, AT.lamp + 6.2, t) * (0.85 + 0.15 * Math.sin(t * 23) * Math.sin(t * 7.1)) : 1;
    air.sunWay.value.set(...one.way).lerp(toSun.set(...two.way), share).normalize();
    air.wind.value = isHushed ? 0.06 : 0.6;
    air.spin.value = spinAt(t);
    air.roof.value = roofAt(t);
    air.trail.value = smooth(AT.chorus1, AT.tree, t);
    carousel.named.value = smooth(AT.lamp + 2.8, AT.lamp + 4.6, t) * (1 - smooth(AT.white - 0.6, AT.white - 0.05, t));
    carousel.setLevels(Array.from({length: BULBS}, (_, number) => (isHushed ? 0 : clamp(song.bandAt(t, number / (BULBS - 1)) * 1.15))));
    horses.flaked.value = lions.flaked.value = t < AT.verse1 ? 0.76 : 0.62;
    home.forEach((mesh) => { mesh.visible = !isOnDust; });
    dust.visible = isOnDust;
    const swing = 0.10 * Math.sin((t - AT.breath) * 2.1) * Math.exp(-(t - AT.breath) * 0.16), light = 0.9 + 0.1 * Math.sin(t * 9);
    lantern.set(isHushed ? {x: -2.2, y: 9.8, z: -9.0, swing, light} : null);
    air.lanternAt.value.set(-2.2 + 24 * Math.sin(swing), 9.8, -8.0, isHushed ? light : 0);
    plantLight.bloom.value = t;
    plantList.forEach(({setLevels, pitchList}) => setLevels(pitchList.map((pitch) => (isHushed ? 0 : song.bandAt(t, pitch)))));
    treeList.forEach(({setLevels}) => setLevels((own) => song.bandAt(t, own)));
    setRiders(t, eye);
  }

  // Seeds in the evening sun, paint that falls off a wooden mane, moths and dust in the light of the lamps, sparks that fly up as the roof opens, and red dust round the feet of the herd
  function drawAirLights(t) {
    if (t >= AT.mars && t < AT.out) {
      for (let number = 0; number < 900; number += 1) { const x = DUST.x + ((hash(number + 20) * 100 + t * (2.0 + 2 * hash(number + 21))) % 100) - 46, z = -10 - 26 * hash(number + 22), y = dustAt(x, z) + 0.1 + 2.6 * hash(number + 23) ** 2.5; motes.add(x, y, z, 0.05 + 0.10 * hash(number + 24) ** 3, 1.0, 0.62, 0.44, 0.20 * (0.6 + 0.4 * Math.sin(t * 1.4 + number))); }
      return;
    }
    const night = smooth(AT.lamp + 2, AT.white, t) * (1 - smooth(AT.out - 0.1, AT.out, t)), {x: midX, z: midZ} = t < AT.horse || (t >= AT.holly && t < AT.near) ? {x: -14, z: 40} : t >= AT.tree && t < AT.chorus2 ? {x: -42, z: -14} : {x: 0, z: -4};
    for (let number = 0; number < 300; number += 1) {
      const y = 0.3 + ((hash(number + 642) * 13 + t * (0.06 + 0.14 * hash(number + 643))) % 13), x = midX + ((hash(number + 640) * 56 + Math.sin(t * 0.4 + number) * 1.4 + t * 0.7) % 56) - 28, z = midZ + (hash(number + 641) - 0.55) * 36, edge = smooth(0.3, 1.2, y) * smooth(13.3, 9, y);
      motes.add(x, y, z, 0.035 + 0.06 * hash(number + 644) ** 3, 1.0, mix(0.86, 0.70, night), mix(0.58, 0.40, night), (0.16 + 0.34 * night) * edge * (0.6 + 0.4 * Math.sin(t * 1.3 + number * 1.7)));
    }
    if (t >= AT.horse && t < AT.verse1) for (let flake = 0; flake < 26; flake += 1) { const born = AT.horse + 0.4 + flake * 0.33, age = t - born; if (age < 0 || age > 4) continue; const {x, z} = turnPlace(-4.4 + 3.4 * hash(flake + 5), -27.4 + 1.1, spinAt(t)), fall = 1.6 * age; motes.add(x + 0.5 * Math.sin(age * 3 + flake), 8.4 + 1.2 * hash(flake + 7) - fall, z + 0.4 * Math.cos(age * 2.4 + flake), -(0.05 + 0.07 * hash(flake + 9)), 0.90, 0.78, 0.60, 0.9 * smooth(4, 3, age)); }
    const burst = t - AT.open;
    if (burst > 0 && burst < 12) for (let number = 0; number < 1100; number += 1) { const age = burst - 5 * hash(number + 90); if (age < 0) continue; const way = TAU * hash(number + 91), far = FLOOR * (0.25 + 0.75 * Math.sqrt(hash(number + 92))) + age * 1.4, y = 19 + 4 * hash(number + 93) + age * (1.6 + 2.6 * hash(number + 94)) - 0.12 * age * age; motes.add(Math.sin(way + age * 0.09) * far, y, Math.cos(way + age * 0.09) * far, 0.07 + 0.13 * hash(number + 95) ** 3, 1.0, 0.74, 0.46, 0.75 * smooth(0, 0.6, age) * smooth(7, 3, age) * (0.6 + 0.4 * Math.sin(t * 4 + number))); }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t);
    facts = {view: "ivy", films: covers, isDancing: false};
    const drawn = DRAWN_LIST.find(([, from, to]) => t >= from && t < to);
    dreamStage.answerWater(t, {strength: drawn ? 0 : 0.8});
    if (drawn) facts.view = drawn[0];
    living.hide();
    bed.hide();
    if (covers > 0.985 || drawn || study === "land") return;
    facts.isDancing = true;
    if (!(t > AT.above + 0.8 && t < AT.last)) living.show(t, {eye: camera.position, ...findLights(beatAt(t)), body: 1, rim: 0.4});          // from above they would look flat
    let places;
    const dance = (move, seconds, own = {}, strength = 0.8, number = 0) => dreamStage.trailSparks(dreamStage.showDancer(number, {move, scene: seconds, order: 3 + number * 0.1, ...own}, t), t, {strength});
    // Each chorus is longer than one dance can fill: behind its first close view another dance begins
    const TURNED = 56.5, LIFTED = 116.8;
    if (t < AT.holly) { facts.view = "field"; dance("field", [AT.verse1, AT.holly], {whole: smooth(AT.verse1 - 0.1, AT.verse1 + 1.4, t)}); }
    else if (t < AT.chorus1) { facts.view = "near"; dance("near", [AT.near, AT.chorus1], {}, 0.4); }
    else if (t < TURNED) { facts.view = "turn"; dance("turn", [AT.chorus1, AT.chorus1 + 8]); }
    else if (t < AT.rose) { facts.view = "turn"; dance("round", [TURNED, AT.rose]); }
    else if (t < AT.tree) { facts.view = "lead"; const x = isTall ? -1.6 : -2.2; places = [{x, z: 0}]; dance("lead", [AT.lead, AT.tree], {x}); dreamStage.answerWater(t, {strength: 0.8, places}); }
    else if (t < LIFTED) { facts.view = "lift"; dance("lift", [AT.chorus2, AT.chorus2 + 8]); }
    else if (t < AT.lions) { facts.view = "lift"; dance("open", [LIFTED, AT.lions]); }
    else if (t < AT.above) { facts.view = "solo"; dance("solo", [AT.solo, AT.above], {whole: smooth(AT.solo - 0.1, AT.solo + 1.0, t)}, 1.0); }
    else if (t < AT.last) { facts.view = "above"; }      // the carousel alone: seen so steeply from above, a dancer would look pressed flat
    else if (t < AT.mars) {
      facts.view = "last";
      const aside = isTall ? 3.6 : 4.9, seconds = [AT.last, AT.mars];
      places = [{x: 0, z: 0.8}, {x: -aside, z: -3}, {x: aside, z: -3}];
      dreamStage.answerWater(t, {strength: 0.8, places});
      dance("lastZuri", seconds, {x: -aside, z: -3}, 0.5, 1);
      dance("lastMakena", seconds, {x: aside, z: -3, isTurned: true}, 0.5, 2);
      dance("lastEva", seconds, {x: 0, z: 0.8}, 0.8, 0);
    } else { facts.view = "out"; const x = isTall ? -1.4 : -2.0; places = [{x, z: 0}]; dance("rise", [AT.out, AT.end + 1.5], {x, whole: smooth(AT.out - 0.1, AT.out + 1.0, t)}, 0.5); dreamStage.answerWater(t, {strength: 0.6, places}); }
    if (t < AT.above + 1.4 || t >= AT.last) bed.show(t, {eye: camera.position, ...findLights(beatAt(t)), grownAt: findBedGrowth(t, BED_TIMES, countAt), body: 0.95, glow: 0.25 + 0.18 * beatAt(t), dancers: places});
  }

  // The picture comes out of the dark and goes back into it
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {much: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(0.022, 0.026, 0.022, much); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    motes.clear();
    dreamStage.hideDancers();
    const {eye, aim, fov, shot = {}, soft = 0} = t < AT.out ? comeNear(findCamera(t), {isTall}) : findCamera(t);
    setAir(t, eye);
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

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
