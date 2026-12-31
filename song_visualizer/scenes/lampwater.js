// Lanterns Under the Lake: a black lake at night, on which one dancer in violet moves while a sunken town of golden windows wakes under her feet. The eye dives through
// the water and flies over the roofs, the lamps of the town rise through the surface and fly, and seen from above the town is a wheel of lit streets.
import * as THREE from "three";
import {loadDances} from "../kit/dancing-dancer.js";
import {readMood} from "../kit/desertbloom-land.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {HAND_DICT} from "../kit/lampwater-hands.js";
import {DEPTH, STREETS, buildAir, buildBed, buildSky, buildWater} from "../kit/lampwater-lake.js";
import {SCENE_DICT} from "../kit/lampwater-scenes.js";
import {buildHouses, buildLanterns, buildNameLantern, buildWeeds} from "../kit/lampwater-town.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const TURN = Math.PI * 2;

// The song's own turns, from its score and its loudness. Four beats are 2.74 seconds
const AT = {windows: 8.2, far: 16.4, verse1: 24.7, calm: 35.6, dive: 46.6, breath: 65.8, verse2: 71.2, weight: 82.2, rise: 93.2, sky: 104.1, solo: 115.1, three: 128.8, wheel: 137, out: 156.2, end: 171};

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
  spin: {clip: "eva-spin", from: 0.1, to: 4.9, beats: 14, isBack: true},
  wave: {clip: "eva-wave", from: 0.1, to: 4.9, beats: 14, isBack: true},
  drift: {clip: "eva-drift", from: 0.1, to: 4.9, beats: 15, isBack: true, ...NEAR_BODY},
  hold: {clip: "eva-hold", from: 0.1, to: 4.9, beats: 15, isBack: true, ...NEAR_BODY},
  near: {clip: "eva-near", from: 0.1, to: 4.9, beats: 15, isBack: true, ...NEAR_BODY},
  still: {clip: "eva-solo", from: 0.1, to: 2.4, beats: 11, isBack: true},
  solo: {clip: "eva-solo", from: 0.1, to: 8.4, beats: 20},
};

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[1.6, 4.9, "h3-bowl"], [13.4, 16.7, "h3-weeds"], [38.6, 41.8, "h3-hand"], [65.5, 69.0, "h3-lamp"], [68.5, 71.9, "h3-drop"], [73.4, 76.6, "h3-stone"], [87.8, 90.9, "h3-feet"], [100.7, 104.3, "h3-rise"], [128.4, 131.6, "h3-face"]];

const DANCERS = 9, TALL = 7.5, RISING = 230, MOST_LANTERNS = RISING + 64;

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[5, 1.4, 42], [1, 1.9, 34]], aim: [[0, 5.0, 0], [0, 4.2, 0]], fov: 44},
  {from: AT.windows, eye: [[-12, 11, 27], [-5, 13, 21]], aim: [[0, -7, -2], [0, -7, -1]], fov: 46},
  {from: AT.far, eye: [[12, 4.4, 30], [6, 4.0, 23]], aim: [[0, 3.0, 0], [0, 3.4, 0]], fov: 42},
  {from: AT.verse1, eye: [[-6, 3.4, 17], [1, 4.2, 15]], aim: [[0, 3.2, 0], [0, 3.2, 0]], fov: 44, back: 0.8},
  {from: AT.calm, near: [0.40, 0.06]},
  {from: AT.dive},
  {from: AT.breath, eye: [[0, 3, 30], [0, 3, 28]], aim: [[0, 3, 0], [0, 3, 0]], fov: 44},
  {from: AT.verse2, eye: [[-14, 4.6, 19], [-6, 5.4, 17]], aim: [[0, 2.8, 0], [0, 2.8, 0]], fov: 44, back: 0.9},
  {from: AT.weight, near: [-0.36, 0.02]},
  {from: AT.rise, eye: [[-2, 3.2, 20], [5, 3.6, 24]], aim: [[0, 3.6, 0], [0, 7.5, 0]], fov: 48},
  {from: AT.sky, eye: [[22, 13, 30], [9, 18, 27]], aim: [[0, 3, 0], [0, 1.5, 0]], fov: 48},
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
    houseList.push({x, z, turn, wide: 2.5 + hash(number) * 1.1, high: low ? 3.2 + hash(number + 1) * 1.2 : 3.6 + hash(number + 1) * 2.8, deep: 2.6 + hash(number + 2) * 1.2, roof: low ? 1.2 + hash(number + 3) * 0.6 : 1.7 + hash(number + 3) * 1.4, seed: hash(number + 4), ...more});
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
      return {eye: V(Math.sin(way) * far, mix(3.4, -4.6, down), Math.cos(way) * far), aim: V(0, mix(3.4, -1.5, down), 0), fov: 62};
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
    else if (t < AT.dive) { facts.view = "calm"; dance("drift", AT.calm); }
    else if (t < AT.breath) { facts.view = "dive"; dance("wave", AT.dive,{mirror: camera.position.y < 0 ? 0 : 0.8, body: 1.15}); }
    else if (t < AT.verse2) { facts.view = "breath"; dance("still", AT.breath,{body: 0.35}, 0.2); }
    else if (t < AT.weight) { facts.view = "green"; dance("glide", AT.verse2); }
    else if (t < AT.rise) { facts.view = "near"; dance(t < AT.weight + 7 ? "hold" : "near", t < AT.weight + 7 ? AT.weight : AT.weight + 7); }      // she changes the dance behind a filmed close view
    else if (t < AT.sky) { facts.view = "rise"; dance("spin", AT.rise); }
    else if (t < AT.solo - 1) { facts.view = "sky"; dance("wave", AT.sky); }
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
      // the streets lie far below the water, so each dancer stands where the eye sees her street
      const eye = camera.position, here = smooth(4.4, 6.2, t - AT.wheel) * (1 - smooth(AT.out - 4.6, AT.out - 3.2, t)), near_ = eye.y / (eye.y - DEPTH);
      const seenAt = (x, z) => ({x: eye.x + (x - eye.x) * near_, z: eye.z + (z - eye.z) * near_}), inMiddle = smooth(1.5, 6.4, t - AT.wheel) * (1 - smooth(AT.out - 4.0, AT.out, t)), middle = seenAt(0, 0);
      Array.from({length: STREETS}, (_, number) => ({number, ...seenAt(Math.sin(number / STREETS * TURN) * 15.5, Math.cos(number / STREETS * TURN) * 15.5)}))
        .sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z))
        .forEach(({number, x, z}, order) => dreamStage.showDancer(order, {move: number % 2 ? "wave" : "spin", beats: beatsFrom(AT.wheel) + number, x, z, metres: 5.6, mirror: 0.3, whole: here, isTurned: number % 4 > 1, order: 3 + order * 0.05}, t));
      dreamStage.showDancer(STREETS, {move: "spin", beats: beatsFrom(AT.wheel), order: 3.6, x: middle.x * inMiddle, z: middle.z * inMiddle}, t);
      dreamStage.answerWater(t, {strength: 0.35, x: middle.x * inMiddle, z: middle.z * inMiddle});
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
    drawLanterns(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.dark.value = Math.max(1 - smooth(0, 1.2, t), smooth(AT.end, AT.end + 4.5, t));
    veil.visible = veil.material.uniforms.dark.value > 0;
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
