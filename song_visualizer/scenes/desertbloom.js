// Rain Remembers Me: a dry stream bed in the desert. Where a drop of rain falls a flower opens, until the dunes wear a coat of violet and gold, and one dancer in white
// draws the rain with two long ribbons on the thin sheet of water that stays between the dunes.
import * as THREE from "three";
import {loadDances} from "../kit/dancing-dancer.js";
import {buildFlowerLight, buildFlowers} from "../kit/desertbloom-flowers.js";
import {HAND_DICT} from "../kit/desertbloom-hands.js";
import {buildBed, buildGround, buildRain, buildSky, buildSkyLight, buildWater, landAt, poolShare, readMood, streamAt} from "../kit/desertbloom-land.js";
import {buildNameStone, buildRibbons} from "../kit/desertbloom-ribbons.js";
import {SCENE_DICT} from "../kit/desertbloom-scenes.js";
import {NEAR_BODY, buildDreamStage, buildSlowBeat, findNearView} from "../kit/dream-stage.js";
import {buildMotes} from "../kit/embergarden-light.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const SUN_FLAT = [0.72, -0.69];                       // the sun stands low behind the stage, to the right
const VIOLET = [0x5a24b0, 0x8a46dc, 0xb070f0], GOLD = [0xd8820c, 0xeea41c, 0xf4bc40];

// The song's own turns, from its score and its loudness. Four beats are 2.79 seconds
const AT = {rain: 9.4, far: 20.9, verse1: 30.7, drop: 41.8, chorus1: 53, verse2: 69.7, hands: 80.8, chorus2: 92, breath: 102.5, solo: 108.7, towers: 122.6, three: 131.1, bridge: 142.2, last: 152.2, out: 170, end: 175.4};

// The colours of the air, one row for each mood: a colour and how strong it is
const MOODS = {
  dust: {skyTop: [0x3c5470], skyMiddle: [0x8a8078], skyLow: [0xd09a68], sunSky: [0xffb870], cloudDark: [0x57585f], cloudLight: [0xcaa488], sunColour: [0xffc088, 1.5], skyColour: [0x8c8c94, 0.8], groundColour: [0xa8764c, 0.5], fog: [0xc09674],
         sunHigh: 0.30, cloudy: 0.45, stars: 0, rainVeil: 0.3, sunDisc: 0.7, glow: 0},
  rain: {skyTop: [0x26364c], skyMiddle: [0x46586e], skyLow: [0x93887e], sunSky: [0xffb074], cloudDark: [0x28323f], cloudLight: [0x8f98a4], sunColour: [0xffbe90, 0.75], skyColour: [0x7c90ac, 0.85], groundColour: [0x7c6450, 0.4], fog: [0x74808e],
         sunHigh: 0.26, cloudy: 0.95, stars: 0, rainVeil: 0.9, sunDisc: 0, glow: 0.1},
  dusk: {skyTop: [0x1c1c48], skyMiddle: [0x5a3f80], skyLow: [0xe08a58], sunSky: [0xff9a50], cloudDark: [0x33284e], cloudLight: [0xd88870], sunColour: [0xffa060, 1.35], skyColour: [0x7468a8, 0.8], groundColour: [0x8a5a58, 0.4], fog: [0x94688a],
         sunHigh: 0.17, cloudy: 0.6, stars: 0.25, rainVeil: 0.25, sunDisc: 1, glow: 0.15},
  night: {skyTop: [0x0b0c2c], skyMiddle: [0x2c2260], skyLow: [0x9a5272], sunSky: [0xd86a58], cloudDark: [0x1c1838], cloudLight: [0x7a5490], sunColour: [0xe08a70, 0.75], skyColour: [0x6064b8, 0.75], groundColour: [0x5a4468, 0.4], fog: [0x54406e],
          sunHigh: 0.10, cloudy: 0.4, stars: 1, rainVeil: 0, sunDisc: 0, glow: 0.6},
  morning: {skyTop: [0x3f86cc], skyMiddle: [0x9cc8dc], skyLow: [0xffe2b4], sunSky: [0xffe0b0], cloudDark: [0x8a9cb4], cloudLight: [0xfff4e4], sunColour: [0xffe4c0, 2.0], skyColour: [0xa8c0dc, 1.0], groundColour: [0xb89878, 0.5], fog: [0xe0d4c8],
            sunHigh: 0.42, cloudy: 0.3, stars: 0, rainVeil: 0, sunDisc: 1, glow: 0},
};
const MOOD_LIST = [[0, "dust"], [AT.rain - 1, "dust"], [AT.far - 3, "rain"], [AT.chorus1 - 5, "rain"], [AT.chorus1 + 4, "dusk"], [AT.chorus2 + 4, "dusk"], [AT.solo, "night"], [AT.three + 3, "night"], [AT.bridge, "dusk"], [AT.last - 1, "dusk"], [AT.last + 5, "morning"], [200, "morning"]];

// The moves: the seconds of a clip in which one begins and ends, and how many beats of the song it lasts
const MOVE_DICT = {
  swirl: {clip: "eva-swirl", from: 0.1, to: 4.9, beats: 20, isBack: true, tall: 0.535},      // the packer measures up to the ribbons, `tall` is from her hair to her feet
  stride: {clip: "eva-stride", from: 0.1, to: 2.92, beats: 12, isBack: true, tall: 0.69},    // later a scarf leaves the clip
  open: {clip: "eva-open", from: 0.95, to: 4.35, beats: 15, isBack: true, tall: 0.665},      // she looks at us at both ends
  kneel: {clip: "eva-kneel", from: 0.4, to: 5.1, beats: 23, isBack: true, tall: 0.895, edge: 6},    // her hem lies close to the clip's lower edge
  near: {clip: "eva-near", from: 0.1, to: 1.55, beats: 9, isBack: true, ...NEAR_BODY},        // the clip is a short part of what was filmed, with 96 frames a second
  circle: {clip: "eva-circle", from: 0.1, to: 2.35, beats: 16, isBack: true, ...NEAR_BODY},     // the part in which she comes out from behind her arm, with 96 frames a second
  solo: {clip: "eva-solo", from: 0.1, to: 11.2, beats: 20, tall: 0.76, edge: 80},      // after it she turns her face away; two ribbons leave the clip at its top
};

// The filmed close views: from, to, the clip, and the air of the hour it stands in. Each dissolves in and out like smoke
const DUST = {colour: [1.0, 0.42, 0.12], much: 0.55}, DUSK = {colour: [0.34, 0.10, 0.62], light: [1.0, 0.42, 0.30], much: 0.55, spared: 0.9},
      ROSE = {colour: [0.95, 0.26, 0.38], light: [1.0, 0.38, 0.20], much: 0.62, bright: 1.25};         // for her skin, which violet would make look cold
const FILM_LIST = [[4.3, 7.6, "h3-crack", DUST], [17.6, 20.9, "h3-stream", {colour: [0.42, 0.44, 0.50], light: [1.0, 0.82, 0.68], much: 0.45, spared: 0.9}], [42.0, 45.0, "h3-seed"], [48.6, 51.9, "h3-violet"], [76.0, 79.2, "h3-gold", {...DUSK, much: 0.4}], [81.6, 84.8, "h3-hands", ROSE],
                   [102.3, 105.8, "h3-dew", {...DUSK, much: 0.4}], [105.3, 109.0, "h3-rings", {...DUSK, much: 0.35}], [122.2, 125.4, "h3-face", {...DUSK, much: 0.3}]];

const DANCERS = 9, SPOKES = 8, TALL = 7.5;

// The camera's ways. `eye` and `aim` go from the first place to the second, once and slowly
const SHOT_LIST = [
  {from: 0, eye: [[9, 1.5, 44], [5, 1.9, 34]], aim: [[0, 2.4, 6], [0, 2.8, 4]], fov: 44},
  {from: AT.rain, eye: [[-13, 2.2, 33], [-7, 3.0, 28]], aim: [[1, 2.4, 0], [0, 3.2, 0]], fov: 44},
  {from: AT.far, eye: [[10, 3.6, 34], [5, 3.0, 25]], aim: [[0, 3.6, 0], [0, 3.8, 0]], fov: 42},
  {from: AT.verse1, eye: [[-6, 1.7, 16.5], [1, 2.2, 15]], aim: [[0, 4.2, 0], [0, 4.0, 0]], fov: 44, back: 0.8},
  {from: AT.drop, eye: [[6, 2.6, 17], [2, 3.2, 14.5]], aim: [[0, 4.0, 0], [0, 4.2, 0]], fov: 44, back: 0.8},
  {from: AT.chorus1, eye: [[1, 3.0, 22], [16, 27, 62]], aim: [[0, 4.6, 0], [-4, 3.0, -30]], fov: 48, tallEnd: 0.56},
  {from: AT.verse2, eye: [[-15, 2.4, 19], [-7, 2.8, 16.5]], aim: [[1.5, 3.8, 0], [0, 4.0, 0]], fov: 44, back: 0.9},
  {from: AT.hands, near: [0.42, 0.10]},
  {from: AT.chorus2, turn: [0.62, -0.55], far: [17, 14.5], high: [2.0, 3.6], fov: 46, back: 0.8},
  {from: AT.solo - 1, to: AT.towers, turn: [-0.66, 0.62], far: [16.4, 14.6], high: [1.8, 3.4], fov: 46, back: 0.78},
  {from: AT.towers, eye: [[-8, 4.4, 9], [4.4, 3.4, 8.4]], aim: [[2.6, 3.4, -8], [6, 3.2, -6]], fov: 46},
  {from: AT.three, eye: [[-3.5, 2.2, 21], [3, 2.9, 18]], aim: [[0, 4.2, -2], [0, 4.4, -2]], fov: 48, back: 1.12},
  {from: AT.bridge, near: [-0.34, 0.04]},
  {from: AT.last},
  {from: AT.out, eye: [[2.5, 3.4, 27], [3.6, 2.5, 23.6]], aim: [[0, 3.6, 0], [0.4, 3.0, 0]], fov: 44, back: 0.95},
];

export async function buildDesertbloom({renderer, song, random, study = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.32, glowRadius: 0.6, glowFrom: 0.9, tallWider: 1.45, contrast: 0.14});
  const {scene, camera, isTall} = stage, light = buildFlowerLight(), sky = buildSkyLight();
  scene.add(buildSky(sky, light));

  if (study === "flower") {
    // each kind in five stages, in grey light
    ["cup", "daisy", "tower"].forEach((kind, row) => scene.add(buildFlowers(kind, "near", [0.9, 2.2, 3.4, 4.6, 9].map((age, step) => ({x: (step - 2) * 2.6, y: 0, z: -row * 4.5, size: row === 2 ? 0.8 : 1, turn: step, born: -age, seed: 0.31 + step * 0.13, tone: 0.5})),
      light, {toneList: kind === "daisy" ? GOLD : VIOLET})));
    const draw = (t) => {
      const grey = {skyTop: 0x808080, skyMiddle: 0x909090, skyLow: 0xa0a0a0, sunSky: 0, cloudDark: 0x808080, cloudLight: 0xa0a0a0};
      for (const [name, value] of Object.entries(grey)) sky[name].value.set(value);
      light.sunColour.value.setRGB(1.1, 1.1, 1.1); light.skyColour.value.setRGB(0.6, 0.6, 0.62); light.groundColour.value.setRGB(0.3, 0.3, 0.3);
      light.sunWay.value.set(0.5, 0.7, 0.6).normalize(); light.fogNear.value = 1e4; light.fogFar.value = 2e4;
      const [x, y, z, ax, ay, az] = [[0, 3.2, 9.5, 0, 1.3, 0], [0, 4.5, 3.5, 0, 1.6, -4.5], [0, 5, 0, 0, 2.6, -9], [5.2, 3.4, 3.2, 5.2, 1.7, 0], [5.2, 2.9, -2.0, 5.2, 1.1, -4.5]][Math.round(t) % 5];
      camera.position.set(x, y, z); camera.lookAt(ax, ay, az);
      stage.render(t);
    };
    return {draw, facts: () => ({}), check: (t) => { draw(t); return {}; }};
  }

  const size = renderer.getSize(new THREE.Vector2()), dances = await loadDances("desertbloom", SCENE_DICT), {pulse, lastBeat, beatAt, countAt} = buildSlowBeat(song, {every: 1});
  const ground = buildGround(light, {sunFlat: SUN_FLAT}), water = buildWater(sky, light), rain = buildRain(2600, light), motes = buildMotes(16000);
  scene.add(ground.mesh, buildBed(light, ground.uniforms), water.mesh, rain.mesh, motes.points);
  motes.points.renderOrder = 5;
  ground.uniforms.sand.value.set(0xc09468);
  // a tall frame shows only the wrists of the wide clip, so the tall video has a clip of its own, in which she holds her hands before her
  const filmList = FILM_LIST.map((film) => (isTall && film[2] === "h3-hands" ? [film[0], film[1], "h3-hands-tall"] : film));
  const dreamStage = buildDreamStage({scene, camera, motes, time: light.now, pulse, lastBeat, beatAt}, {dances, moveDict: MOVE_DICT, handDict: HAND_DICT, filmList, wideness: size.x / size.y, dancers: DANCERS, water: 0,
    reach: 16, tall: TALL, isGroundOpen: true, ringColours: [[0.95, 0.80, 0.55], [0.55, 0.35, 0.95]], seamColour: [0.62, 0.38, 0.75], sparkColour: [1.0, 0.82, 0.5], rim: 0.55, lights: (beat) => {
      // the full sun of the morning would burn the folds out of her white dress
      const sun = light.sunColour.value, air = light.skyColour.value, calm = Math.min(1, 1.4 / Math.max(sun.r, 0.1)) ** 2;
      return {left: [air.r * 0.9 * calm, air.g * 0.9 * calm, air.b * 1.1 * calm], right: [sun.r * (0.8 + beat * 0.2) * calm, sun.g * 0.7 * calm, sun.b * 0.6 * calm], top: [air.r * 0.7 * calm, air.g * 0.7 * calm, air.b * 0.7 * calm]};
    }});
  const ribbons = buildRibbons(scene, light, motes), stone = buildNameStone(light);
  if (isTall) { stone.position.x = 2.7; stone.scale.multiplyScalar(0.62); }
  scene.add(stone);
  let facts = {};

  // ---------- the camera ----------
  function findCamera(t) {
    const place = SHOT_LIST.findLastIndex(({from}) => t >= from), shot = SHOT_LIST[place], to = shot.to ?? SHOT_LIST[place + 1]?.from ?? song.seconds, share = clamp((t - shot.from) / (to - shot.from)), soft = mix(share, smooth(0, 1, share), 0.5);
    // `tallEnd`: a phone's narrow picture makes her tiny at the end of a way far back, so there the tall camera goes only this share of it
    const back = shot.back ? shot.back + (isTall ? 0 : 0.2) : (isTall && shot.tallEnd ? mix(1, shot.tallEnd, soft) : 1);
    if (shot.from === AT.last) {
      // up over the wheel of flowers, half a turn round it, and down again
      const up = smooth(0, 0.35, share), down = smooth(0.74, 1, share), way = 0.3 - share * 1.5, far = mix(mix(17, 19, up), 15, down) * (isTall ? 1.25 : 1), high = mix(mix(4, 19, up), 7, down) * (isTall ? 1.25 : 1);
      return {eye: V(Math.sin(way) * far, high, Math.cos(way) * far), aim: V(0, mix(mix(4, 0.4, up), 2, down), 0), fov: 50};
    }
    if (shot.near) return findNearView(soft, {isTall, turn: shot.near});
    if (shot.turn) {
      const way = mix(...shot.turn, soft), far = mix(...shot.far, Math.sin(Math.PI * share)) * back;
      return {eye: V(Math.sin(way) * far, mix(...shot.high, share), Math.cos(way) * far), aim: V(0, 4.1, 0), fov: shot.fov};
    }
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(back).add(aim), aim, fov: shot.fov};
  }
  // no flower grows between the camera's way and her, and none before the stone
  const wayList = Array.from({length: Math.floor(AT.end)}, (_, second) => ({second, ...findCamera(second)})).filter(({second, eye}) => second > AT.far && eye.y < 6).map(({eye, aim}) => {
    const far = Math.hypot(aim.x - eye.x, aim.z - eye.z);
    return {x: eye.x, z: eye.z, far, aheadX: (aim.x - eye.x) / far, aheadZ: (aim.z - eye.z) / far};
  });
  const isInTheWay = (x, z) => wayList.some((way) => {
    const along = (x - way.x) * way.aheadX + (z - way.z) * way.aheadZ, aside = Math.abs((x - way.x) * way.aheadZ - (z - way.z) * way.aheadX);
    return along > -1 && along < way.far && aside < 2.8 + along * 0.14;
  }) || Math.hypot(x - stone.position.x, z - stone.position.z) < 3;

  // ---------- the flowers ----------
  const drift = (x, z) => 0.5 + 0.28 * Math.sin(x * 0.085 + 1.3 * Math.sin(z * 0.05)) + 0.22 * Math.sin(z * 0.11 - x * 0.04 + 2);
  const isFree = (x, z) => poolShare(x, z) > 1.06 && (Math.abs(x - streamAt(z)) > 4.5 || poolShare(x, z) < 1.5);
  // the shore blooms while it rains, and with the chorus one wave runs over the dunes to the edge of the land
  const waveAt = (t) => t < AT.chorus1 ? 0 : (t - AT.chorus1) * 9 + (t - AT.chorus1) ** 2 * 2.2;
  const waveComes = (far) => AT.chorus1 + (-9 + Math.sqrt(81 + 8.8 * far)) / 4.4;
  const bornAt = (far, chance, isShore) => (isShore ? mix(AT.far, AT.chorus1 - 2, clamp((far - 17) / 13 * 0.6 + chance * 0.4)) : waveComes(far) + chance * 2);
  function plant(count, near, far, wide, crowd, isShore) {
    const spotDict = {cup: [], daisy: []};
    for (let number = 0; number < count; number += 1) {
      const way = random() * 6.2832, out = Math.sqrt(near * near + (far * far - near * near) * random() ** crowd), x = Math.cos(way) * out * 1.12, z = Math.sin(way) * out * 0.95, chance = random();
      if (!isFree(x, z) || isInTheWay(x, z)) continue;
      const kind = drift(x, z) + (random() - 0.5) * 0.35 > 0.55 ? "daisy" : "cup";
      spotDict[kind].push({x, y: landAt(x, z) - 0.05, z, size: wide * (0.6 + 0.7 * random()), turn: random() * 6.28, born: bornAt(out, chance, isShore), seed: random(), tone: random()});
    }
    return spotDict;
  }
  const addFlowers = (kind, detail, spotList, colours, isMirrored = false) => {
    const mesh = buildFlowers(kind, detail, spotList, light, {...colours, isMirrored});
    mesh.renderOrder = isMirrored ? 1 : 0;
    scene.add(mesh);
    return mesh;
  };
  const COLOUR_DICT = {cup: {toneList: VIOLET, heartTone: 0xffb838}, daisy: {toneList: GOLD, heartTone: 0xe08a18}};
  const shore = plant(isTall ? 700 : 900, 17, 30, 1.0, 1, true), field = plant(9000, 26, 105, 1.15, 0.9, false);
  for (const kind of ["cup", "daisy"]) {
    addFlowers(kind, "middle", shore[kind], COLOUR_DICT[kind]);
    addFlowers(kind, "far", shore[kind].filter(({x, z}) => poolShare(x, z) < 1.45), COLOUR_DICT[kind], true);
    addFlowers(kind, "far", field[kind], COLOUR_DICT[kind]);
  }

  // The first drops fall on beats of the hand drum, each before the camera, and where one fell the first flowers open
  const dropList = Array.from({length: 16}, (_, number) => {
    const born = pulse[3 + number]?.t ?? 3 + number * 0.7, {eye, aim} = findCamera(born), ahead = aim.clone().sub(eye).setY(0).normalize(), far = 5 + 9 * hash(number + 1), aside = (hash(number + 31) - 0.5) * far * (isTall ? 0.5 : 1.1);
    return {x: eye.x + ahead.x * far - ahead.z * aside, z: eye.z + ahead.z * far + ahead.x * aside, born, wide: 0.35 + 0.5 * hash(number + 61)};
  });
  ground.uniforms.dropList.value.forEach((spot, number) => { const drop = dropList[number]; spot.set(drop.x, drop.z, drop.born, drop.wide); });
  const firstList = Array.from({length: 26}, (_, number) => {
    const {eye, aim} = findCamera(mix(AT.rain, AT.far, number / 26)), ahead = aim.clone().sub(eye).setY(0).normalize(), far = 6 + 9 * hash(number + 3), aside = (hash(number + 41) - 0.5) * far * (isTall ? 0.6 : 1.3);
    return {x: eye.x + ahead.x * far - ahead.z * aside, z: eye.z + ahead.z * far + ahead.x * aside, born: AT.rain + 0.5 + number * 0.28, number};
  }).filter(({x, z}) => isFree(x, z)).map(({x, z, born, number}) => ({x, y: landAt(x, z) - 0.05, z, size: 0.7 + 0.4 * hash(number + 5), turn: number, born, seed: hash(number + 7), tone: hash(number + 9)}));
  const firstFlowers = ["cup", "daisy"].map((kind, odd) => addFlowers(kind, "near", firstList.filter((_, number) => number % 2 === odd), COLOUR_DICT[kind]));

  // 64 towers of bells stand in a half ring behind the water, one for each pitch, the lowest at the left
  const towerList = Array.from({length: 64}, (_, number) => {
    const share = number / 63, way = mix(Math.PI * 1.16, -Math.PI * 0.16, share), out = 1.16 + (number % 3) * 0.10, x = Math.cos(way) * 21 * out, z = -Math.sin(way) * 17 * out;
    return {x, y: Math.max(landAt(x, z), -0.1), z, size: 0.82 + 0.2 * random(), turn: random() * 6.28, born: AT.verse1 + share * 14 + random() * 3, seed: random(), tone: share};
  });
  const TOWER = {toneList: [0x5c2cc4, 0xb860dc, 0xffbe48], heartTone: 0xffe0a0};
  const towers = addFlowers("tower", "middle", towerList, TOWER), towersBelow = addFlowers("tower", "far", towerList, TOWER, true);

  // The wheel on the water: arms of violet and of gold in turn, each a little bent, which open from the middle outward
  const wheelDict = {cup: [], daisy: []};
  for (let arm = 0; arm < SPOKES * 2; arm += 1) for (let step = 0; step < 26; step += 1) for (const side of [-1, 1]) {
    const far = 2.4 + step * 0.52, way = arm / (SPOKES * 2) * 6.2832 + far * 0.055 + side * (0.05 + 0.10 * Math.sin(step * 0.12)), kind = arm % 2 ? "daisy" : "cup";
    // she stands in the middle of every second arm
    if (arm % 2 === 0 && Math.abs(far - 9.6) < 1.3) continue;
    wheelDict[kind].push({x: Math.sin(way) * far, y: -0.02, z: Math.cos(way) * far, size: 0.5 + 0.022 * step + 0.12 * hash(arm * 40 + step), turn: hash(arm * 40 + step + side) * 6.28, born: AT.last - 1.5 + far * 0.28, seed: hash(step + arm * 31 + side * 7), tone: hash(step * 3 + arm + side)});
  }
  const wheelList = ["cup", "daisy"].map((kind) => addFlowers(kind, "middle", wheelDict[kind], COLOUR_DICT[kind]));

  // ---------- the air ----------
  function setAir(t) {
    const mood = readMood(MOODS, MOOD_LIST, t), beat = beatAt(t);
    for (const [name, value] of Object.entries(mood)) {
      if (name === "sunHigh") light.sunWay.value.set(SUN_FLAT[0], value, SUN_FLAT[1]).normalize();
      else if (name === "glow") light.glow.value = value * (0.7 + 0.6 * beat);
      else if (light[name]?.value?.isColor) light[name].value.copy(value);
      else if (sky[name]?.value?.isColor) sky[name].value.copy(value);
      else if (sky[name]) sky[name].value = value;
    }
    light.fogNear.value = 70;
    light.fogFar.value = 400;
    light.now.value = t;
    sky.time.value = t;
    // it rains until the dunes bloom, and once more, softly, when the song calls it down
    const heavy = smooth(AT.rain + 1, AT.far, t) * (1 - smooth(AT.chorus1 - 6, AT.chorus1 + 3, t)), soft = smooth(AT.bridge, AT.bridge + 3, t) * (1 - smooth(AT.last - 2, AT.last + 2, t)), wet = smooth(AT.rain, AT.far, t);
    rain.uniforms.strong.value = Math.max(heavy, soft * 0.5);
    rain.uniforms.slow.value = t < AT.solo ? 1 : 0.35;
    light.wet.value = wet * 0.85;
    ground.uniforms.dry.value = 1 - 0.8 * wet;
    water.uniforms.level.value = ground.uniforms.level.value = mix(-0.35, 1, smooth(AT.rain + 3, AT.far + 5, t));
    water.uniforms.rain.value = 0.10 + 0.7 * Math.max(heavy, soft * 0.6);
    ground.uniforms.coat.value = t < AT.chorus1 ? 0 : 1;
    ground.uniforms.wave.value = waveAt(t);
    const lift = smooth(AT.verse1, AT.chorus1, t) * (t > AT.towers && t < AT.three ? 1.15 : 0.8), levels = towerList.map((_, number) => song.bandAt(t, number / 63) * lift);
    towers.setLevels(levels);
    towersBelow.setLevels(levels);
    for (const mesh of wheelList) mesh.visible = t > AT.last - 1.4 && t < AT.out;
    // so large and so near they would stand before her in every later shot
    for (const mesh of firstFlowers) mesh.visible = t < AT.verse1;
    stone.visible = t >= AT.out;
  }

  // Pollen that drifts over the flowers, and shines most at night
  function drawPollen(t) {
    const strong = smooth(AT.chorus1 + 2, AT.verse2, t);
    if (strong <= 0) return;
    for (let number = 0; number < 700; number += 1) {
      const x = ((hash(number) * 90 + t * (0.5 + hash(number + 1))) % 90) - 45, z = hash(number + 2) * 70 - 45, y = 0.6 + 8 * hash(number + 3) ** 2 + Math.sin(t * 0.6 + number) * 0.5;
      motes.add(x, Math.max(0.3, landAt(x, z)) + y, z, -(0.03 + 0.05 * hash(number + 4)), 1.0, 0.78, 0.4, strong * (0.25 + light.glow.value * 0.9) * (0.5 + 0.5 * Math.sin(t * 2 + number * 1.7)));
    }
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const covers = dreamStage.showFilms(t), beatsFrom = (second) => countAt(t) - countAt(second);
    facts = {view: "land", films: covers};
    dreamStage.answerWater(t, {...(t >= AT.towers && t < AT.three ? {x: 6, z: -4} : {}), strength: t < AT.far ? 0 : t >= AT.last && t < AT.out ? 0.3 : 0.5});
    ribbons.draw(t, {isShown: t >= AT.chorus2 && t < AT.breath + 0.4, from: AT.chorus2, to: AT.breath, eye: camera.position});
    if (covers > 0.985 || t < AT.far) return;
    const dance = (move, start, more = {}, spark = 0.8) => dreamStage.trailSparks(dreamStage.showDancer(0, {move, beats: beatsFrom(start), ...more}, t), t, {strength: spark});
    if (t < AT.verse1) {
      // far off, first only an outline in the rain
      facts.view = "far";
      dance("stride", AT.far, {body: mix(0.12, 0.75, smooth(AT.far + 1, AT.verse1, t)), whole: smooth(AT.far, AT.far + 2.5, t)}, 0.3);
    } else if (t < AT.drop) { facts.view = "verse"; dance("swirl", AT.verse1); }
    else if (t < AT.chorus1) { facts.view = "drop"; dance("open", AT.drop); }
    else if (t < AT.verse2) { facts.view = "bloom"; dance("kneel", AT.chorus1); }
    else if (t < AT.hands) { facts.view = "shore"; dance("stride", AT.verse2); }
    else if (t < AT.chorus2) { facts.view = "near"; dance("near", AT.hands); }
    else if (t < AT.solo - 1) { facts.view = "rivers"; dance("open", AT.chorus2); }
    else if (t < AT.towers) {
      facts.view = "solo";
      dance("solo", AT.solo - 1, {beats: Math.min(MOVE_DICT.solo.beats - 0.01, clamp((t - AT.solo + 0.3) / (AT.towers + 0.2 - AT.solo + 0.3)) * MOVE_DICT.solo.beats)}, 1.1);
    } else if (t < AT.three) { facts.view = "towers"; dance("kneel", AT.towers, {x: 6, z: -4}, 0.6); }
    else if (t < AT.bridge) {
      facts.view = "three";
      [[-9.0, -6, 1], [9.0, -8, 2], [0, 2, 0]].forEach(([aside, z, late], number) => {
        const seen = dreamStage.showDancer(number, {move: "swirl", beats: beatsFrom(AT.three) + 2 - late, x: aside * (isTall ? 0.5 : 1), z, isTurned: number === 1, order: 3 + number * 0.1, body: 1 - late * 0.12}, t);
        dreamStage.trailSparks(seen, t, {strength: 0.7});
      });
    } else if (t < AT.last) { facts.view = "bridge"; dance("circle", AT.bridge); }
    else if (t < AT.out) {
      facts.view = "wheel";
      const eye = camera.position, here = smooth(3.2, 4.4, t - AT.last);           // once the flowers under her are open
      Array.from({length: SPOKES}, (_, number) => ({number, way: number / SPOKES * 6.2832 + 9.6 * 0.055})).map(({number, way}) => ({number, x: Math.sin(way) * 9.6, z: Math.cos(way) * 9.6}))
        .sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z))
        .forEach(({number, x, z}, order) => dreamStage.showDancer(order, {move: number % 2 ? "open" : "swirl", beats: beatsFrom(AT.last) + number, x, z, metres: 5.6, mirror: 0.4, whole: here, isTurned: number % 4 > 1, order: 3 + order * 0.05}, t));
    } else { facts.view = "out"; dance("stride", AT.out, {body: 0.78}, 0.5); }
  }

  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {dark: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform float dark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, dark); }"}));
  veil.frustumCulled = false;
  veil.renderOrder = 60;
  scene.add(veil);

  const draw = (t) => {
    const {eye, aim, fov} = findCamera(t);
    camera.position.copy(eye);
    camera.position.y = Math.max(eye.y, landAt(eye.x, eye.z) + 1.1);        // never inside of a dune
    camera.fov = fov;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    motes.clear();
    dreamStage.hideDancers();
    setAir(t);
    drawPollen(t);
    drawDance(t);
    motes.finish(size.y * 1.1);
    veil.material.uniforms.dark.value = Math.max(1 - smooth(0, 1.6, t), smooth(AT.end, song.seconds - 0.8, t));
    veil.visible = veil.material.uniforms.dark.value > 0;
    stage.render(t);
  };

  return {draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { draw(t); return facts; }};
}
