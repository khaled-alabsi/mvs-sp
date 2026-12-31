// Rain Remembers Me: a dry stream bed in the desert. Where a drop of rain falls a flower opens, until the dunes wear a coat of violet and gold, and one dancer in white
// draws the rain with two long ribbons on the thin sheet of water that stays between the dunes.
import * as THREE from "three";
import {buildFlowerLight, buildFlowers} from "../kit/desertbloom-flowers.js";
import {buildBed, buildGround, buildRain, buildSky, buildSkyLight, buildWater, landAt, poolShare, readMood, streamAt} from "../kit/desertbloom-land.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SUN_FLAT = [0.72, -0.69];                       // the sun stands low behind the stage, to the right
const VIOLET = [0x5a24b0, 0x8a46dc, 0xb070f0], GOLD = [0xd8820c, 0xeea41c, 0xf4bc40];

// The colours of the air, one row for each mood: a colour and how strong it is
const MOODS = {
  dust: {skyTop: [0x3c5470], skyMiddle: [0x8a8078], skyLow: [0xd09a68], sunSky: [0xffb870], cloudDark: [0x57585f], cloudLight: [0xcaa488], sunColour: [0xffc088, 1.5], skyColour: [0x8c8c94, 0.8], groundColour: [0xa8764c, 0.5], fog: [0xc09674],
         sunHigh: 0.30, cloudy: 0.45, stars: 0, rainVeil: 0.3, sunDisc: 0.7},
  rain: {skyTop: [0x26364c], skyMiddle: [0x46586e], skyLow: [0x93887e], sunSky: [0xffb074], cloudDark: [0x28323f], cloudLight: [0x8f98a4], sunColour: [0xffbe90, 0.75], skyColour: [0x7c90ac, 0.85], groundColour: [0x7c6450, 0.4], fog: [0x74808e],
         sunHigh: 0.26, cloudy: 0.95, stars: 0, rainVeil: 0.9, sunDisc: 0},
  dusk: {skyTop: [0x1c1c48], skyMiddle: [0x5a3f80], skyLow: [0xe08a58], sunSky: [0xff9a50], cloudDark: [0x33284e], cloudLight: [0xd88870], sunColour: [0xffa060, 1.35], skyColour: [0x7468a8, 0.8], groundColour: [0x8a5a58, 0.4], fog: [0x94688a],
         sunHigh: 0.17, cloudy: 0.6, stars: 0.25, rainVeil: 0.25, sunDisc: 1},
  morning: {skyTop: [0x3f86cc], skyMiddle: [0x9cc8dc], skyLow: [0xffe2b4], sunSky: [0xffe0b0], cloudDark: [0x8a9cb4], cloudLight: [0xfff4e4], sunColour: [0xffe4c0, 2.0], skyColour: [0xa8c0dc, 1.0], groundColour: [0xb89878, 0.5], fog: [0xe0d4c8],
            sunHigh: 0.42, cloudy: 0.3, stars: 0, rainVeil: 0, sunDisc: 1},
};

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

  const ground = buildGround(light, {sunFlat: SUN_FLAT}), water = buildWater(sky, light), rain = buildRain(2600, light);
  scene.add(ground.mesh, buildBed(light, ground.uniforms.sand), water.mesh, rain.mesh);
  ground.uniforms.sand.value.set(0xc09468);

  // ---------- the flowers ----------
  const drift = (x, z) => 0.5 + 0.28 * Math.sin(x * 0.085 + 1.3 * Math.sin(z * 0.05)) + 0.22 * Math.sin(z * 0.11 - x * 0.04 + 2);
  const isFree = (x, z) => poolShare(x, z) > 1.06 && (Math.abs(x - streamAt(z)) > 4.5 || poolShare(x, z) < 1.5);
  // `bornAt(far, chance)`: the second at which a flower so far from the pool begins to grow
  const bornAt = (far, chance) => 0.5 + Math.max(0, far - 14) * 0.09 + chance * 2.5;
  function plant(count, near, far, size, crowd) {
    const spotDict = {cup: [], daisy: []};
    for (let number = 0; number < count; number += 1) {
      const way = random() * 6.2832, out = Math.sqrt(near * near + (far * far - near * near) * random() ** crowd), x = Math.cos(way) * out * 1.12, z = Math.sin(way) * out * 0.95, chance = random();
      if (!isFree(x, z)) continue;
      const kind = drift(x, z) + (random() - 0.5) * 0.35 > 0.55 ? "daisy" : "cup";
      spotDict[kind].push({x, y: landAt(x, z) - 0.05, z, size: size * (0.6 + 0.7 * random()), turn: random() * 6.28, born: bornAt(out, chance), seed: random(), tone: random()});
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
  const shore = plant(isTall ? 700 : 900, 17, 30, 1.0, 1), field = plant(9000, 26, 105, 1.15, 0.9);
  for (const kind of ["cup", "daisy"]) {
    addFlowers(kind, "middle", shore[kind], COLOUR_DICT[kind]);
    addFlowers(kind, "far", shore[kind].filter(({x, z}) => poolShare(x, z) < 1.45), COLOUR_DICT[kind], true);
    addFlowers(kind, "far", field[kind], COLOUR_DICT[kind]);
  }

  // 64 towers of bells stand in a half ring behind the water, one for each pitch, the lowest at the left
  const towerList = Array.from({length: 64}, (_, number) => {
    const share = number / 63, way = mix(Math.PI * 1.16, -Math.PI * 0.16, share), out = 1.16 + (number % 3) * 0.10, x = Math.cos(way) * 21 * out, z = -Math.sin(way) * 17 * out;
    return {x, y: Math.max(landAt(x, z), -0.1), z, size: 0.82 + 0.2 * random(), turn: random() * 6.28, born: 1 + random() * 2, seed: random(), tone: share};
  });
  const TOWER = {toneList: [0x5c2cc4, 0xb860dc, 0xffbe48], heartTone: 0xffe0a0};
  const towers = addFlowers("tower", "middle", towerList, TOWER), towersBelow = addFlowers("tower", "far", towerList, TOWER, true);

  function setAir(mood, t) {
    for (const [name, value] of Object.entries(mood)) {
      if (name === "sunHigh") light.sunWay.value.set(SUN_FLAT[0], value, SUN_FLAT[1]).normalize();
      else if (light[name]?.value?.isColor) light[name].value.copy(value);
      else if (sky[name]?.value?.isColor) sky[name].value.copy(value);
      else if (sky[name]) sky[name].value = value;
    }
    light.fogNear.value = 70;
    light.fogFar.value = 400;
    light.now.value = t;
    sky.time.value = t;
  }

  const draw = (t) => {
    const step = Math.round(t) % 6, name = ["dust", "rain", "dusk", "morning", "dusk", "morning"][step];
    setAir(readMood(MOODS, [[0, name], [1, name]], 0), t);
    light.now.value = [0, 4, 7, 30, 30, 30][step];
    const levels = towerList.map((_, number) => song.bandAt(60 + t, number / 63) * 0.9);
    towers.setLevels(levels); towersBelow.setLevels(levels);
    ground.uniforms.dry.value = step === 0 ? 1 : 0.2;
    light.wet.value = step === 0 ? 0 : 0.8;
    ground.uniforms.coat.value = step < 2 ? 0 : 1;
    ground.uniforms.wave.value = [0, 0, 60, 400, 400, 400][step];
    water.uniforms.level.value = ground.uniforms.level.value = step === 0 ? 0 : 1;
    water.uniforms.rain.value = step === 1 ? 0.8 : 0.15;
    rain.uniforms.strong.value = step === 1 ? 1 : 0;
    const [eye, aim] = [[[6, 3, 46], [0, 4, 0]], [[-6, 2.2, 24], [0, 4, 0]], [[0, 9, 48], [0, 4, 0]], [[30, 22, 60], [0, 2, 0]], [[0, 2.6, 17], [0, 3.4, 0]], [[10, 60, 60], [0, 0, 0]]][step];
    camera.position.set(...eye); camera.lookAt(...aim);
    camera.updateMatrixWorld();
    stage.render(t);
  };

  return {draw, facts: () => ({}), check: (t) => { draw(t); return {}; }};
}
