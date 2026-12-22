// A tower-high knight of black iron stands to the belt in burning sand, both gauntlets on the hilt of his great sword. Rows of swords round him are
// the equalizer, and the crests of the far dunes jump with the bass. On the beat his sword strikes the ground: light runs up the blade, a wall of
// fire runs through the sand, embers burst from his joints and the sand leaps; between the strokes he raises the sword to the sky or swings it. In
// the calm parts one guest comes into each view: vultures, a caravan, dust devils, falling stars, or lightning that turns the sand to glass. In the
// loud parts one of three things happens, in an order picked at random: a sandstorm rolls in from the horizon and buries him to the helmet until he
// bursts out and splits the dune with one stroke; burning swords rain down on the drums and he sweeps them away; or a giant worm of bone plates
// breaks out of the sand and he cuts it. When one of them comes again it is worse: he is buried deeper and rises to his knees, or a second worm
// winds itself round him. The last is the greatest, with the swords raining on top of it.
import * as THREE from "three";
import {buildGiant} from "../kit/colossus-armour.js";
import {DUNE_BANDS, RINGS, buildCaravan, buildDustDevils, buildEmbers, buildFlames, buildGlassStorm, buildGround, buildRuins, buildSky, buildSwordRows,
        buildVultures, readDune} from "../kit/colossus-desert.js";
import {buildBladeRain, buildDustGlow, buildFireRings, buildGrains, buildSandFalls, buildSandstorm, buildStorm, buildWorm} from "../kit/colossus-wrath.js";
import {buildLightning} from "../kit/sea.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";

const SHOT_BEATS = 8;
const SALUTE_BEATS = 24;         // about every so many beats he raises or swings the sword
const WINDOW_LEAST_S = 13.5;     // a loud part is split into windows of at least this length, each with one event
const WINDOW_LONGEST_S = 27;
const RING_SPEED = 46;
const RING_S = 1.3;
const RISE = 11;                 // how far he comes out of the sand after the deep burial: to the knees
const EVENTS = ["burial", "blades", "worm"];
const PALETTES = {       // zenith, middle, horizon, sun
  calm: [0x04162a, 0x1a5a72, 0x7fa9ad, 0xffd8a8],
  dusk: [0x080f2e, 0x234a78, 0x9a7f98, 0xffb880],
  loud: [0x061428, 0x17506a, 0xe0661e, 0xffa43c],
  crimson: [0x0a0618, 0x3a1c50, 0xc22a22, 0xff7a30],
  storm: [0x140a10, 0x51200f, 0xc8641a, 0xff8822],
  blades: [0x030918, 0x0d2a52, 0x3b86a4, 0xa8e0ff],
  worm: [0x041517, 0x10524e, 0xbfa550, 0xffee9e],
};
// who may come into which view
const GUESTS = {front: ["caravan", "devils", "vultures", "stars"], sun: ["caravan", "vultures"], quarter: ["glass", "devils", "caravan"], bladeUp: ["vultures", "stars"],
                hero: ["vultures", "stars", "devils"], rows: ["devils", "glass"], helm: ["stars"], orbit: ["glass", "devils"], profile: ["devils", "caravan"], back: ["devils", "glass"]};

export function buildColossus({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 50, glow: 0.36, glowRadius: 0.5, glowFrom: 0.88, tallWider: 1.42, contrast: 0.35});
  const {scene, camera, isTall} = stage;
  const high = renderer.getSize(new THREE.Vector2()).y;
  const pulseList = song.buildPulse();
  const beatNumberAt = (t) => pulseList.findLastIndex((pulse) => pulse.t <= t);
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = beatNumberAt(t);
    return {number, age: number < 0 ? 9 : t - pulseList[number].t, power: pulseList[number]?.s ?? 0};
  };

  // ---- 1. When what happens ----

  const windowList = [];
  for (const span of song.findExtremeSpans()) {
    let from = span.from;
    const cutList = song.parts.map((part) => part.t).filter((t) => t > span.from && t < span.to);
    for (const cut of [...cutList, span.to]) {
      const isLast = cut === span.to;
      if (!isLast && (cut - from < WINDOW_LEAST_S || span.to - cut < WINDOW_LEAST_S)) continue;
      const pieces = Math.max(1, Math.ceil((cut - from) / WINDOW_LONGEST_S));
      for (let piece = 0; piece < pieces; piece += 1) windowList.push({from: findBeat(mix(from, cut, piece / pieces)), to: findBeat(mix(from, cut, (piece + 1) / pieces))});
      from = cut;
    }
  }
  const eventWindowList = windowList.filter((window) => window.to - window.from >= 11);
  const kindList = EVENTS.map((name) => [random(), name]).sort().map(([, name]) => name);
  // the first loud window of a long song is the march that leads to them
  const chosenList = eventWindowList.slice(eventWindowList.length > 3 ? 1 : 0);
  const eventList = chosenList.map((window, number) => {
    const {from, to} = window;
    const long = to - from;
    const kind = kindList[number % kindList.length];
    const isFinale = number === chosenList.length - 1 && number > 0;
    const isGreater = isFinale || number >= kindList.length;          // it has happened before, so now it is worse
    const event = {...window, kind, isFinale, isGreater, side: random() < 0.5 ? -1 : 1};
    if (kind === "burial") {
      event.burstAt = findBeat(from + long * 0.55);
      event.splitAt = findBeat(event.burstAt + (isGreater ? 3 : 2.3));
    }
    if (kind === "blades") {
      event.sweepList = long > 19 ? [findBeat(from + long * 0.38), findBeat(from + long * 0.66), findBeat(to - 2.4)] : [findBeat(from + long * 0.52), findBeat(to - 2.2)];
    }
    if (kind === "worm") {
      event.cutAt = findBeat(to - 3.4);
      if (isGreater) event.firstCutAt = findBeat(from + long * 0.56);      // first the one beside him, at the end the one round him
    }
    return event;
  });
  const eventAt = (t, after = 0) => eventList.find((event) => t >= event.from && t < event.to + after);
  const isLoud = (t) => windowList.some((window) => t >= window.from && t < window.to);
  const firstKick = song.kicks.find((kick) => kick.s > 0.3)?.t ?? 4;

  // the moments at which the sword is swept through what is there
  const sweepList = eventList.flatMap((event) => {
    if (event.kind === "blades") return event.sweepList.map((at, number) => ({at, side: number % 2 ? -1 : 1}));
    if (event.kind === "worm") return [...(event.firstCutAt ? [{at: event.firstCutAt, side: -event.side}] : []), {at: event.cutAt, side: event.firstCutAt ? event.side : -event.side}];
    return [];
  });
  // and those at which he raises it to the sky or swings it, when nothing else holds it
  const isHeld = (from, to) => eventList.some((event) => event.kind === "burial" && to > event.from && from < event.splitAt + 2.4)
    || sweepList.some(({at}) => to > at - 1.4 && from < at + 1.4);
  const saluteList = [];
  pulseList.forEach(({t}, number) => {
    if (number % 8 !== 4 || t < Math.max(firstKick + 6, 12) || t > song.seconds - 5) return;
    if (saluteList.length && number - saluteList.at(-1).number < SALUTE_BEATS) return;
    if (isHeld(t - 1.4, t + 2.4)) return;
    saluteList.push({at: t, number, kind: saluteList.length % 2 ? "swing" : "raise", side: random() < 0.5 ? -1 : 1, end: findBeat(t + 1.9)});
  });

  // When the sword strikes the ground: every second beat where the song is loud, every fourth where it is calm
  const isHandBusy = (t) => isHeld(t - 0.3, t + 0.2) || saluteList.some(({at, end}) => t > at - 1.4 && t < end + 0.5);
  const strikeList = [];
  pulseList.forEach(({t, s}, number) => {
    const every = isLoud(t) ? 2 : 4;
    if (number % every !== 0 || t < Math.max(firstKick, 3) || t > song.seconds - 3 || isHandBusy(t)) return;
    strikeList.push({t, s: isLoud(t) ? s : s * 0.55});
  });
  for (const salute of saluteList) if (salute.kind === "raise") strikeList.push({t: salute.end, s: 1.1, fromHigh: true});
  strikeList.sort((one, two) => one.t - two.t);
  const ringList = [...strikeList.map(({t, s}) => ({t, power: 0.35 + s * 0.75}))];
  for (const event of eventList) {
    if (event.kind === "burial") ringList.push({t: event.burstAt, power: 2}, {t: event.burstAt + 0.25, power: 1.3}, {t: event.splitAt, power: 2.2});
    if (event.kind === "worm") ringList.push({t: event.from, power: 1.4});
    if (event.isFinale) ringList.push({t: event.from, power: 1.8}, {t: event.from + 0.3, power: 1.3});
  }
  for (const {at} of sweepList) ringList.push({t: at, power: 1.7});
  ringList.sort((one, two) => one.t - two.t);
  // every moment at which light runs up the blade
  const surgeList = [...strikeList.map(({t}) => t), ...sweepList.map(({at}) => at), ...eventList.filter((event) => event.kind === "burial").flatMap((event) => [event.burstAt, event.splitAt])]
    .sort((one, two) => one - two);

  // ---- 2. The world ----

  const sky = buildSky();
  scene.add(sky.dome);
  scene.fog = new THREE.FogExp2(0x5a3428, 0.0036);
  const mirrored = new THREE.Scene();
  const mirroredSky = buildSky();
  for (const [name, colour] of [["zenith", 0x1a4a70], ["middle", 0x57a0bc], ["horizon", 0xa8ccd8], ["sunColour", 0xffc080]]) mirroredSky.uniforms[name].value.set(colour);
  const mirroredSand = new THREE.Mesh(new THREE.CircleGeometry(600, 48).rotateX(-Math.PI / 2).translate(0, -18, 0), new THREE.MeshBasicMaterial({color: 0x7a2c0c}));
  // bright strips that the iron can mirror, as the lamps of a film set
  const lamps = [[-60, 50, 40, 0x9fd8ff, 3], [70, 30, 20, 0xffb070, 4], [0, 75, -40, 0xd0e8ff, 2]].map(([x, y, z, colour, power]) => {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(14, 80), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide}));
    lamp.position.set(x, y, z);
    lamp.lookAt(0, 0, 0);
    return lamp;
  });
  mirrored.add(mirroredSky.dome, mirroredSand, ...lamps);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.02, 1, 900).texture;

  const sunWay = sky.uniforms.sunWay.value;
  const sun = new THREE.DirectionalLight(0xffa050, 4.5);
  sun.position.set(sunWay.x * 130, 46, sunWay.z * 130);
  const key = new THREE.DirectionalLight(0xc4dcff, 1.7);
  key.position.set(38, 42, 72);
  for (const light of [sun, key]) {
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    Object.assign(light.shadow.camera, {left: -48, right: 48, top: 56, bottom: -40, near: 10, far: 260});
    light.shadow.bias = -0.0005;
    light.shadow.normalBias = 0.12;
  }
  const fill = new THREE.HemisphereLight(0x4f8ea8, 0x7a2e10, 0.75);
  const footList = [[-9, 2.5, 9], [9, 2.5, 9], [0, 1.2, 17]].map((spot) => {
    const light = new THREE.PointLight(0xff6a1c, 0, 40, 1.4);
    light.position.set(...spot);
    return light;
  });
  const flash = new THREE.DirectionalLight(0xd4e4ff, 0);
  scene.add(sun, key, fill, flash, ...footList);

  const ground = buildGround();
  const giant = buildGiant();
  const swordIron = giant.rowSteel;
  const rows = buildSwordRows(swordIron, {isTall});
  const flames = buildFlames(random);
  const embers = buildEmbers(random);
  const vultures = buildVultures(random);
  const caravan = buildCaravan(random);
  const devils = buildDustDevils();
  const glassStorm = buildGlassStorm(random);
  const fireRings = buildFireRings();
  const storm = buildStorm(random);
  const sandFalls = buildSandFalls([[-11.4, 13.4, 0.6, 3], [11.4, 13.4, 0.6, 3], [-8.3, 12.4, 4, 4.5], [8.3, 12.4, 4, 4.5], [-3.9, 21.6, 1.4, 1.6], [3.9, 21.6, 1.4, 1.6],[-12, 8, 2.4, 2], [12, 8, 2.4, 2]], random);
  const dustGlow = buildDustGlow();
  const sandstorm = buildSandstorm(buildRandom(4021));        // its own stream, so nothing else that is drawn at random moves
  scene.add(sandstorm, giant.point);
  const boltGroupList = Array.from({length: 8}, (_, number) => {
    const x = (number % 2 ? 1 : -1) * (12 + random() * 34);
    const bolt = buildLightning(new THREE.Vector3(x * 1.7, 130, -90), new THREE.Vector3(x, 2, -42 - random() * 25), random);
    scene.add(bolt);
    return bolt;
  });
  const worm = buildWorm();
  const coil = buildWorm();
  scene.add(ground.mesh, giant.group, rows.group, buildRuins(random), flames.mesh, embers, vultures.group, caravan.group, devils.group, glassStorm.group,
            fireRings.group, storm.group, sandFalls, dustGlow, worm.group, coil.group);

  // ---- 3. All that leaps and flies, worked out before the first picture ----

  const grainList = [];
  const sparkList = [];
  const addGrains = (t, x, y, z, count, out, up, wide, life, more = {}) => grainList.push({t, x, y, z, count, out, up, wide, life, ...more});
  const addSparks = (t, x, y, z, count, speed, life, size, colour = "#ff9a30", lift = 1.2) => sparkList.push({t, x, y, z, count, speed, life, size, colour, lift});
  for (const {t, s} of strikeList) {
    addGrains(t, 0, 0.4, 8.6, Math.round(260 + s * 620), 9 + s * 12, 8 + s * 15, 3, 1.5, {hot: 1, size: 0.3});
    addSparks(t, 0, 1.2, 8.8, Math.round(30 + s * 90), 22 + s * 14, 0.7, 0.9, "#ffc060", 1.5);
  }
  // Embers burst from the joints of the armour, and the sand leaps between the swords
  pulseList.forEach(({t, s}, number) => {
    if (t < firstKick) return;
    const loud = isLoud(t);
    if (loud || number % 2 === 0) {
      const [x, y, z] = [[-9, 12, 2.5], [9, 12, 2.5], [-12, 8, 2], [12, 8, 2], [0, 2, 4], [-3.5, 17, 3.4], [3.5, 17, 3.4]][number % 7];
      addSparks(t, x, y, z, Math.round((loud ? 40 : 14) * (0.4 + s)), 7 + s * 8, 1.1, 0.55);
      addSparks(t, -x, y, z, Math.round((loud ? 24 : 8) * (0.4 + s)), 6 + s * 6, 0.9, 0.45);
    }
    if (loud) {
      for (let puff = 0; puff < 3; puff += 1) {
        const angle = random() * Math.PI * 2;
        const far = 12 + random() * 22;
        addGrains(t, Math.sin(angle) * far, 0.1, Math.cos(angle) * far, Math.round(50 + s * 90), 3, 5 + s * 9, 1.6, 1.1, {size: 0.24});
      }
    }
  });
  const bladeList = [];
  // Burning swords strike on the drums between `from` and `to`; each stays until the next stroke that clears the field
  const addRain = (from, to, clearList, leastGap, mostPerHit) => {
    const hitList = song.pickHits([...song.kicks, ...song.snares].sort((one, two) => one.t - two.t), leastGap, 0.15)
      .filter((hit) => hit.t > from && hit.t < to && !clearList.some((sweep) => hit.t > sweep - 0.8 && hit.t < sweep + 0.5));
    for (const hit of hitList) {
      const many = hit.s > 0.6 ? mostPerHit : mostPerHit - 1;
      for (let one = 0; one < many; one += 1) {
        const side = random() < 0.5 ? -1 : 1;
        const x = side * (13 + random() * (isTall ? 12 : 28));
        const z = -14 + random() * 36;
        const size = 0.8 + random() * 0.75;
        const sweptAt = clearList.find((sweep) => sweep > hit.t) ?? to + 1.8;
        bladeList.push({t: hit.t, x, z, size, lean: (random() - 0.35) * 0.55, turn: random() * 3, sweptAt: sweptAt + 0.05 + Math.abs(x) * 0.006});
        addGrains(hit.t, x, 0.2, z, 110, 8, 11, 0.6, 1.1, {hot: 1, size: 0.3});
        addSparks(hit.t, x, 0.8, z, 34, 17, 0.7, 0.8, "#ffb050", 1.6);
      }
    }
  };
  const boltAt = [];
  // Every later pick (views, their sides, the guests) comes from the same stream of chance. The spray of a wave that is gone drew from it, so
  // the same number of draws is still taken, here and behind the grains, and the views of the song stay as they were accepted.
  let spentDraws = 0;
  const spend = (count) => { for (let draw = 0; draw < count; draw += 1) random(); };
  for (const event of eventList) {
    if (event.kind === "burial") {
      for (let t = event.from + 0.5; t < event.burstAt - 1; t += 0.45) addSparks(t, (random() - 0.5) * 24, 4 + random() * 12, (random() - 0.5) * 24, 10, 16, 0.7, 0.55);
      for (let t = event.from + 0.3; t < event.from + (event.burstAt - event.from) * 0.36; t += 0.12) {
        spend(3);
        spentDraws += 3 * 130 * 7;                  // three puffs of 130 grains, seven draws a grain
      }
      const much = event.isGreater ? 1.6 : 1;
      addGrains(event.burstAt, 0, 6, 0, Math.round(5200 * much), 62, 24 * much, 14, 2.4, {hot: 1, size: 0.4});
      addGrains(event.burstAt + 0.1, 0, 2, 0, Math.round(4200 * much), 70, 10, 12, 2.1, {size: 0.65});
      addSparks(event.burstAt, 0, 14, 0, Math.round(1100 * much), 90, 1.5, 0.9, "#ffb040");
      addSparks(event.burstAt, 0, 12, -4, 250, 40, 1.2, 1.2, "#fff0c0");
      addSparks(event.splitAt, 0, 2, 27, 1800, 46, 1.4, 1.3, "#ffd070", 1.7);
      for (let step = 0; step < 22; step += 1) {
        const z = 11 + step * 2.3;
        for (const half of [-1, 1]) addGrains(event.splitAt + step * 0.022, half * 2.4 * much, 0.6, z, Math.round(240 * much), 9, (25 - step * 0.5) * much, 1.8, 1.9, {hot: 1, size: 0.5});
        addSparks(event.splitAt + step * 0.022, 0, 0.8, z, 40, 18, 1.1, 0.8, "#ff7a20", 2);
      }
      for (const {t} of pulseList.filter((pulse) => pulse.t > event.splitAt + 0.4 && pulse.t < event.to)) {
        for (let number = 0; number < 3; number += 1) addSparks(t, (random() - 0.5) * 3, 0.6, 11 + random() * 40, 36, 14, 1, 0.7, "#ff8a20", 2.4);
      }
      if (event.isFinale) addRain(event.splitAt + 0.6, event.to - 1, [], 0.3, 2);
    }
    if (event.kind === "blades") addRain(event.from + 0.6, event.to - 1.6, event.sweepList, event.isGreater ? 0.16 : 0.21, event.isGreater ? 4 : 3);
    if (event.kind === "worm") {
      const x = event.side * 24;
      addGrains(event.from, x, 0, -9, 7000, 20, 34, 6, 2.6, {size: 0.65});
      addSparks(event.from, x, 3, -9, 900, 34, 1.5, 1.2);
      for (let t = event.from + 0.6; t < event.cutAt; t += 0.3) addGrains(t, x, 0, -9, 220, 9, 13, 5, 1.3, {size: 0.45});
      const burst = (at, side, from) => {
        addSparks(at, side * 16, from, 5, 800, 56, 1.4, 0.8, "#ffa030");
        addSparks(at, side * 16, from, 5, 300, 30, 1.8, 0.9, "#60fff0");
        addGrains(at + 0.9, side * 19, 0, 9, 4200, 24, 20, 6, 2, {hot: 1, size: 0.6});
      };
      if (event.firstCutAt) {
        burst(event.firstCutAt, event.side, 18);
        burst(event.cutAt, -event.side, 12);
        burst(event.cutAt + 0.06, event.side, 8);
        addGrains(event.from + 1.6, 0, 0, -13, 6000, 22, 28, 8, 2.4, {size: 0.65});
        addRain(event.from + 1.5, event.cutAt - 0.8, [event.firstCutAt, event.cutAt], 0.3, 2);
      } else burst(event.cutAt, event.side, 17);
    }
    for (let t = event.from; t < event.to; t = findBeat(t + (event.isFinale ? 1.9 : 3.6))) boltAt.push(t);
  }
  const grains = buildGrains(grainList, random);
  spend(spentDraws);
  const sparks = buildSparks(sparkList, random, {drag: 1.9, fall: 14});
  const rain = buildBladeRain(bladeList, random);
  scene.add(grains, sparks, rain.group);

  // ---- 4. The views ----

  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  const keyList = [...eventList.flatMap((event) => [event.from, ...(event.kind === "burial" ? [event.burstAt - 0.02, event.splitAt - 0.5] : [])]),
                   ...sweepList.map(({at}) => at - 0.6), ...saluteList.map(({at}) => at - 1.2)];
  const shotStartList = [...startList.filter((t) => !keyList.some((at) => Math.abs(at - t) < 1.8)), ...keyList].sort((one, two) => one - two);
  const bags = {};
  const draw_ = (name, list) => {
    if (!bags[name]?.length) bags[name] = list.map((item) => [random(), item]).sort((one, two) => one[0] - two[0]).map(([, item]) => item);
    return bags[name].shift();
  };
  let lastGuest = "";
  const isAt = (t, at) => Math.abs(t - at) < 0.1;
  const shotList = shotStartList.map((t, number) => {
    const event = eventAt(t + 0.05);
    const shot = {t, side: number % 2 ? 1 : -1, shift: (random() - 0.5) * 2, guest: ""};
    const salute = saluteList.find(({at}) => isAt(t, at - 1.2));
    if (salute) {
      shot.view = salute.kind === "raise" ? draw_("raise", ["salute", "bladeUp", "sun"]) : draw_("swing", ["hero", "bladeUp"]);
      shot.side = salute.side;
    } else if (!event) {
      const loud = isLoud(t + 0.05);
      shot.view = t < 1 ? "sun" : draw_(loud ? "loud" : "calm", loud ? ["hero", "rows", "bladeUp", "helm", "orbit", "profile", "back", "front"]
        : ["bladeUp", "helm", "orbit", "rows", "front", "sun", "back", "quarter"]);
      if (!loud) {
        const guestList = GUESTS[shot.view].filter((guest) => guest !== lastGuest);
        shot.guest = lastGuest = guestList[Math.floor(random() * guestList.length)];
      }
    } else if (sweepList.some(({at}) => isAt(t, at - 0.6))) shot.view = draw_("sweep", ["sweep", "sweepLow"]);
    else if (event.kind === "burial") {
      if (isAt(t, event.burstAt)) shot.view = "burst";
      else if (isAt(t, event.splitAt - 0.5)) shot.view = "split";
      else shot.view = t < event.burstAt ? draw_("storm", ["storm", "stormLow", "helm"]) : draw_("after", ["splitLow", "bladeUp", "hero", "after"]);
      // while the sandstorm is still on its way the view stays wide, so it is seen coming; changed after the draw, so no later view moves
      if (shot.view === "helm" && t < event.from + (event.burstAt - event.from) * 0.42) shot.view = "storm";
    } else if (event.kind === "blades") shot.view = draw_("blades", ["rain", "back", "rainLow", "helm", "rows"]);
    else {
      shot.view = draw_(`worm${event.isGreater}`, event.firstCutAt ? ["duelHigh", "duelLow", "duel", "helm", "duelBack"] : ["duel", "duelLow", "back", "duelBack"]);
      shot.side = event.side;
    }
    return shot;
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // Where the camera stands: from where, what it looks at, how wide it sees, and how much nearer it stands in a tall picture.
  // `a` is the time since the view began, `s` its side, `h` how far from the middle he is set
  const rowAt = (x) => 22 - (((x - 9.6) / 1.45 + 0.5) / 20) ** 2 * 15;
  const away = new THREE.Vector2(-sunWay.x, -sunWay.z).normalize();          // from him, with the sun at his back
  const VIEWS = {
    front: (a, s, h) => [[s * (21 - a * 1.6), 8 + a * 0.3, 44 - a * 1.4], [h * 7, 13.5, 2], 50, 0.74],
    hero: (a, s, h) => [[s * (17 - a * 1.4), 3.5 + a * 0.25, 33 - a * 0.8], [-s * 3 + h, 15 + a * 0.2, 2], 60, 0.85],
    bladeUp: (a, s) => [[s * (4.5 - a * 0.7), 1.6 + a * 0.8, 29 - a * 0.6], [-s * 0.5, 14 + a * 0.4, 5], 62, 0.92],
    helm: (a, s) => [[s * (8 - a * 1.5), 20.6 + a * 0.2, 19 - a * 0.9], [0, 20.8, 1], 36, 1.08],
    orbit: (a, s) => {
      const angle = s * (2.35 - a * 0.55);
      return [[Math.sin(angle) * 29, 22 - a * 0.6, Math.cos(angle) * 29], [0, 15, 3], 52, 0.9];
    },
    sun: (a, s, h) => [[away.x * 84 + s * a * 1.2, 8, away.y * 84 - a * 1.5], [h * 4, 17, 0], 44, 0.86],
    quarter: (a, s, h) => [[s * (29 - a), 16 - a * 0.4, 31 + a * 0.4], [h * 6, 11, 4], 48, 0.8],
    rows: (a, s) => {
      const x = 31 - a * 5.4;
      return [[s * x, 6.5, rowAt(x) + 11], [s * x * 0.28, 11.5, 5], 60, 0.9];
    },
    profile: (a, s, h) => [[s * (38 - a), 8 + a * 0.5, 13 + a * 2], [h * 2, 13, 6], 46, 0.8],
    back: (a, s) => [[-27 + a * 1.4, 24 - a * 0.4, -21 + a * 1.1], [s * 4, 11, 11], 58, 0.95],     // well to one side, so what he looks at shows past him
    salute: (a, s) => [[s * (15 - a * 1.5), 3, 46 - a], [s * 1, 21, 4], 60, 0.86],
    storm: (a, s, h) => [[s * (16 - a * 2), 9, 49 - a * 1.2], [h * 4, 14, 0], 54, 0.8],
    stormLow: (a, s, h) => [[s * (22 - a * 2), 3, 38 - a * 0.6], [h * 3, 16, 0], 60, 0.86],
    burst: (a, s) => [[s * (10 + a * 2), 5, 42 + a * 5], [0, 16, 0], 58, 0.85],
    split: (a, s) => [[s * (34 + a), 17 + a, 43 + a], [-s * 2, 9, 16], 54, 1],
    splitLow: (a, s) => [[s * (9 - a * 0.5), 5 + a * 0.4, 58 - a * 2], [0, 12, 8], 48, 0.8],
    after: (a, s, h) => [[s * (27 - a * 2), 9, 42], [h * 4, 12, 8], 52, 0.82],
    rain: (a, s, h) => [[s * (11 - a), 15, 52 - a * 2], [h * 8, 14, 0], 54, 0.82],
    rainLow: (a, s) => [[s * (22 - a * 1.8), 6, 34], [-s * 4, 15.5, 0], 62, 0.9],
    sweep: (a, s) => [[s * (8 - a * 1.5), 17 + a, 50], [0, 10, 8], 54, 0.85],
    sweepLow: (a, s) => [[s * (13 - a * 2), 4, 39 - a], [0, 13, 8], 62, 0.95],
    duel: (a, s) => [[-s * (6 - a), 8, 62 - a * 1.5], [s * 6, 14, 0], 52, 0.92],
    duelHigh: (a, s) => [[-s * (16 - a * 3), 36 - a, 52 - a], [s * 2, 9, 0], 52, 0.95],
    duelLow: (a, s) => [[-s * (19 - a), 2.8, 38], [s * 8, 16, -2], 64, 1],
    duelBack: (a, s) => [[-s * (37 - a), 19, 36], [s * 8, 12, -2], 52, 0.95],
  };

  // ---- 5. How loud each frequency is, for its own measure ----

  const limitList = Array.from({length: DUNE_BANDS * 2}, (_, place) => {
    const valueList = [];
    for (let t = 0; t < song.seconds; t += 0.21) valueList.push(song.bandAt(t, place / (DUNE_BANDS * 2 - 1)));
    valueList.sort((one, two) => one - two);
    return [valueList[Math.floor(valueList.length * 0.18)], valueList[Math.floor(valueList.length * 0.96)]];
  });
  const readLevel = (share, t) => {
    const [low, top] = limitList[Math.round(clamp(share) * (limitList.length - 1))];
    const quiet = 0.55 + 0.45 * clamp(song.read(song.loudness, t) * 1.5);
    return clamp((song.bandAt(t, share) - low) / Math.max(0.1, top - low)) ** 1.5 * quiet;      // the power keeps loud and soft bands apart
  };

  // ---- 6. What the sword does ----

  const planted = {x: 0, y: 10.5, z: 7.6, pitch: 0, yaw: 0};     // the upper gauntlet ends under the chin, so the eye slit shows over it
  const blend = (one, two, share) => Object.fromEntries(Object.keys(one).map((name) => [name, mix(one[name], two[name], share)]));
  // poses one after another: each {at, pose, ease}; `ease` shapes the way from the pose before
  const readPath = (t, keyframes) => {
    if (t <= keyframes[0].at) return keyframes[0].pose;
    for (let number = 1; number < keyframes.length; number += 1) {
      const [before, next] = [keyframes[number - 1], keyframes[number]];
      if (t <= next.at) return blend(before.pose, next.pose, (next.ease ?? smooth.bind(null, 0, 1))((t - before.at) / (next.at - before.at)));
    }
    return keyframes.at(-1).pose;
  };
  const slam = (share) => share ** 3;
  const snap = (share) => 1 - (1 - share) ** 2.4;
  const overhead = {x: 0, y: 23.6, z: 6.8, pitch: 3.72, yaw: 0};
  const slammed = {x: 0, y: 11.6, z: 10.8, pitch: 1.14, yaw: 0};
  const raised = (side) => ({x: side * 5, y: 22, z: 7.4, pitch: 3.12, yaw: 0});
  const sweepFrom = (side) => ({x: side * 4.6, y: 14, z: 9.4, pitch: 1.66, yaw: side * 1.75});
  const sweepTo = (side) => ({x: -side * 4.6, y: 13.2, z: 9.8, pitch: 1.46, yaw: -side * 1.75});
  const sweepKeys = (at, side) => [{at: at - 1.3, pose: planted}, {at: at - 0.3, pose: sweepFrom(side)}, {at: at - 0.16, pose: sweepFrom(side)},
                                   {at: at + 0.16, pose: sweepTo(side), ease: snap}, {at: at + 0.55, pose: sweepTo(side)}, {at: at + 1.3, pose: planted}];
  const readSword = (t) => {
    for (const event of eventList) {
      if (event.kind === "burial" && t > event.burstAt - 0.05 && t < event.splitAt + 2.2) {
        return readPath(t, [{at: event.burstAt - 0.05, pose: planted}, {at: event.burstAt + 0.45, pose: {...planted, y: 21}, ease: snap}, {at: event.splitAt - 0.55, pose: overhead},
                            {at: event.splitAt - 0.22, pose: {...overhead, y: 24, pitch: 3.9}}, {at: event.splitAt, pose: slammed, ease: slam}, {at: event.splitAt + 1, pose: slammed},
                            {at: event.splitAt + 2.2, pose: planted}]);
      }
    }
    const sweep = sweepList.find(({at}) => t > at - 1.3 && t < at + 1.3);
    if (sweep) return readPath(t, sweepKeys(sweep.at, sweep.side));
    const salute = saluteList.find(({at, end}) => t > at - 1.3 && t < end + 0.9);
    if (salute?.kind === "swing") return readPath(t, sweepKeys(salute.at, salute.side));
    if (salute) {
      return readPath(t, [{at: salute.at - 1.3, pose: planted}, {at: salute.at, pose: raised(salute.side), ease: snap}, {at: salute.end - 0.35, pose: {...raised(salute.side), y: 22.8}},
                          {at: salute.end - 0.18, pose: overhead}, {at: salute.end, pose: slammed, ease: slam}, {at: salute.end + 0.3, pose: slammed}, {at: salute.end + 0.9, pose: planted}]);
    }
    // A stroke: lifted before the beat, down on it
    const next = strikeList.find((strike) => strike.t > t && !strike.fromHigh);
    let lift = 0;
    if (next && next.t - t < 0.55) {
      const left = next.t - t;
      lift = (1.6 + next.s * 3.6) * (left > 0.11 ? smooth(0.55, 0.13, left) : (left / 0.11) ** 2);
    }
    return {...planted, y: planted.y + lift, pitch: -lift * 0.012};
  };

  // ---- 7. One picture ----

  const colourList = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const other = new THREE.Color();
  const glowLow = new THREE.Color();
  const glowHigh = new THREE.Color();
  const paletteAt = (t) => {
    const loud = windowList.reduce((most, window) => Math.max(most, smooth(window.from - 1, window.from + 0.6, t) * smooth(window.to + 2, window.to, t)), 0);
    const calmName = Math.floor(t / 17) % 2 ? "dusk" : "calm";
    const loudName = Math.floor(Math.max(0, beatNumberAt(t)) / 16) % 2 ? "crimson" : "loud";
    const mixList = [[calmName, 1], [loudName, loud]];
    for (const event of eventList) {
      let much = smooth(event.from - 0.3, event.from + 1.6, t) * smooth(event.to + 1.8, event.to - 0.2, t);
      if (event.kind === "burial") much *= 1 - smooth(event.splitAt - 0.2, event.splitAt + 0.6, t);
      if (much > 0) mixList.push([event.kind === "burial" ? "storm" : event.kind, much * (event.kind === "burial" ? 1 : 0.92)]);
    }
    colourList.forEach((colour, place) => { for (const [name, much] of mixList) colour.lerp(other.set(PALETTES[name][place]), much); });
    return loud;
  };
  // a worm that comes out of the dune on the side `side` and strikes at him on every fourth beat
  const headRest = new THREE.Vector3();
  const headLunge = new THREE.Vector3();
  const showWorm = (t, event, beat, side, cutAt, isShown) => {
    worm.group.visible = isShown;
    if (!isShown) return;
    const {from, to} = event;
    const age = t - from;
    const rise = smooth(0.1, 2.2, age);
    const fallen = Math.max(0, t - cutAt);
    const sink = smooth(cutAt + 0.9, cutAt + 4, t);
    const number = beatNumberAt(t);
    const lungeBeat = pulseList[number - ((number + 4) % 4) + 4]?.t ?? to;
    const lastBeat = pulseList[number - ((number + 4) % 4)]?.t ?? from;
    const lunge = Math.max(smooth(lungeBeat - 0.5, lungeBeat, t) ** 2, Math.exp(-(t - lastBeat) * 3.2)) * smooth(2, 2.6, age) * smooth(cutAt - 0.2, cutAt - 1.4, t);
    const reach = isTall ? 0.75 : 1;
    headRest.set(side * (23 + Math.sin(t * 1.3) * 2.5) * reach, 26 + Math.sin(t * 1.9) * 2.5, 2 + Math.cos(t * 1.1) * 3);
    headLunge.set(side * 14 * reach, 22, 10);
    headRest.lerp(headLunge, lunge);
    const up = (value) => mix(-22, value, rise) - sink * 34;
    const pointList = [[25, -16 - sink * 20, -10], [27 + Math.sin(t * 1.7) * 1.5, up(3), -9], [32 + Math.sin(t * 1.4 + 1) * 3, up(16), -7 + Math.cos(t * 1.2) * 2],
                       [30 + Math.sin(t * 1.6 + 2) * 2 - lunge * 4, up(29), -4]].map(([x, y, z]) => new THREE.Vector3(side * x * reach, y, z));
    pointList.push(new THREE.Vector3(mix(side * 25 * reach, headRest.x, 0.55), up(headRest.y + 6.5), mix(-3, headRest.z, 0.5)), new THREE.Vector3(headRest.x, up(headRest.y + 1), headRest.z),
                   // the head looks down at him and half at the watcher, so its jaws are seen
                   new THREE.Vector3(headRest.x - side * 2.6, up(headRest.y - 1.4), headRest.z + 2.6));
    worm.show(t, {pointList, gape: clamp(0.4 + lunge * 0.6 + beat * 0.25 + (fallen > 0 ? 0.5 : 0)), thick: 2.3, beat, cutAt: fallen > 0 ? 0.66 : 1.01, apart: fallen * 0.75, side});
  };
  // the second worm winds itself round him from the foot to the helmet, and tightens on the beat
  const showCoil = (t, event, beat) => {
    coil.group.visible = Boolean(event);
    if (!event) return;
    const {from, cutAt, side} = event;
    const rise = smooth(from + 1.4, from + 6, t);
    const fallen = Math.max(0, t - cutAt);
    const radius = mix(27, 13.8, smooth(from + 2, from + 7, t)) - beat * 0.9;
    const pointList = [new THREE.Vector3(-side * 6, -26, -20)];
    for (let step = 0; step <= 22; step += 1) {
      const share = step / 22;
      const angle = Math.PI + side * share * Math.PI * 2.7 + side * Math.sin(t * 0.8) * 0.15;
      const reach = radius + (share > 0.86 ? (share - 0.86) * 24 : 0);
      pointList.push(new THREE.Vector3(Math.sin(angle) * reach, mix(-26, mix(-3, 21, share ** 1.15), rise) + Math.sin(t * 2 + share * 9) * 0.5, Math.cos(angle) * reach * 0.82 + 2));
    }
    // the head stands beside his helmet and snaps at it
    const last = pointList.at(-1);
    pointList.push(new THREE.Vector3(last.x * 0.82, mix(-20, 25, rise), last.z + 3), new THREE.Vector3(side * (12 - beat * 3), mix(-20, 25.5, rise), 9),
                   new THREE.Vector3(side * (9 - beat * 3), mix(-20, 23.5, rise), 10));
    coil.show(t, {pointList, gape: clamp(0.5 + beat * 0.6), thick: 1.75, beat, cutAt: fallen > 0 ? 0 : 1.01, apart: fallen * 0.8, coil: true, side});
    coil.group.visible = fallen < 2.6;
  };

  const eye = camera.position;
  const look = new THREE.Vector3();
  const grip = new THREE.Vector3();
  const middle = new THREE.Vector3();

  return {draw(t, now) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const event = eventAt(t, 1.6);
    const shot = shotAt(t);
    const level = (share) => readLevel(share, t);

    // 1. The event of this moment
    let mound = 0;
    let moundPeak = 12;
    let stormPower = 0;
    let splitOpen = 0;
    let splitLong = 0;
    let splitHeat = 0;
    let splitWide = 1;
    let shake = 0;
    let hit = 0;
    let rise = 0;
    let pouring = 0;
    const front = {front: 170, high: 0, mid: Math.PI, power: 0};     // the sandstorm on the horizon
    for (const item of eventList) {
      if (item.kind !== "burial" || t < item.from || t > item.to + 3.5) continue;
      const long = item.burstAt - item.from;
      stormPower = smooth(item.from, item.from + 1.4, t) * smooth(item.burstAt + 2.6, item.burstAt, t);
      moundPeak = item.isGreater ? 18.5 : 11.5;
      mound = smooth(item.from + long * 0.3, item.from + long * 0.8, t) * (t < item.burstAt ? 1 : Math.max(0, 1 - (t - item.burstAt) / 0.28));
      const reach = item.from + long * 0.42;
      const came = clamp((t - item.from) / (reach - item.from));
      const thrown = t - item.splitAt;
      const tallness = (item.isGreater ? 60 : 50) * (1 + beat * 0.1);
      front.mid = Math.PI - item.side * 0.6;
      if (t < reach + 0.9) {
        // as it arrives the veils thin out and the burial storm has him, so no veil ever passes close by the camera
        Object.assign(front, {front: mix(165, 8, came), high: tallness * (1 + (1 - came) * 1.1), power: smooth(item.from - 0.01, item.from + 0.8, t) * smooth(reach + 0.9, reach - 0.6, t)});
      } else if (thrown > 0 && thrown < 7.5) {
        Object.assign(front, {front: mix(60, 180, thrown / 7.5), high: tallness * 0.8, power: smooth(0, 0.8, thrown) * smooth(7.5, 4.5, thrown)});
      }
      if (item.isGreater) rise = RISE * smooth(item.burstAt + 0.1, item.burstAt + 1.8, t) * smooth(item.to + 3.4, item.to + 0.6, t);
      pouring = Math.max(stormPower * 0.8, t >= item.burstAt ? Math.exp(-(t - item.burstAt) * 0.45) * smooth(item.to + 3, item.to, t) : 0);
      shake += stormPower * 0.12 + (t > item.burstAt ? Math.exp(-(t - item.burstAt) * 2.2) * 1.5 : 0);
      if (t >= item.splitAt) {
        const age = t - item.splitAt;
        splitLong = Math.min(1, age / 0.5) * 70;
        splitWide = item.isGreater ? 1.7 : 1;
        splitOpen = smooth(item.to + 2.8, item.to, t);
        splitHeat = smooth(item.to + 1.5, item.to - 1, t) * (0.75 + beat * 0.6 + Math.exp(-age * 2));
        shake += Math.exp(-age * 2.4) * 1.4;
        hit = Math.max(hit, Math.exp(-age * 5));
      }
      if (t >= item.burstAt) hit = Math.max(hit, Math.exp(-(t - item.burstAt) * 5));
    }
    for (const {at} of sweepList) if (t >= at) { shake += Math.exp(-(t - at) * 4) * 0.7; hit = Math.max(hit, Math.exp(-(t - at) * 6) * 0.8); }
    for (const item of eventList) {
      if (item.kind === "worm" && t >= item.from && t < item.from + 2) shake += Math.exp(-(t - item.from) * 1.6) * 1.1;
      if (item.kind === "worm" && t >= item.to && t < item.to + 1) pouring = 0;
    }

    // 2. The sword and the knight
    const strike = strikeList.findLast((item) => item.t <= t);
    const struck = strike ? Math.min(1, strike.s) * Math.exp(-(t - strike.t) * 7) : 0;
    const sword = readSword(t);
    const buried = smooth(0.02, 0.4, mound);
    const winding = eventList.find((item) => item.firstCutAt && t >= item.from && t < item.to + 1.5);
    giant.uniforms.clock.value = t;
    giant.uniforms.heat.value = 0.22 + beat * 0.5 + (isLoud(t) ? 0.3 : 0) + stormPower * 0.6;
    giant.uniforms.rage.value = 0.15 + beat * 1.1 + (isLoud(t) ? 0.45 : 0) + hit;
    giant.uniforms.gale.value = stormPower * 2 + now.intensity;
    giant.group.position.y = rise;
    giant.legs.visible = rise > 0.2;
    giant.pose({grip: grip.set(sword.x, sword.y - beat * 0.18, sword.z), pitch: sword.pitch, yaw: sword.yaw,
                breathe: beat + Math.sin(t * 1.4) * 0.25, nod: beat * 0.07 + struck * 0.08 + buried * -0.16 - (sword.pitch > 2.6 ? 0.14 : 0),
                turn: sword.yaw * 0.16 + Math.sin(t * 0.37) * 0.14 + (event?.kind === "worm" ? event.side * 0.42 * smooth(event.from, event.from + 2, t) * smooth(event.to, event.cutAt, t) : 0),
                lean: sword.pitch > 0.5 && sword.pitch < 1.4 && sword.yaw === 0 ? 0.08 : 0});
    giant.sword.visible = mound < 0.93 || t >= (event?.burstAt ?? 0);
    giant.eyeLight.intensity = 10 + beat * 40 + hit * 60;
    // light runs up the blade from the point, and stays while he holds it to the sky
    const surgeStart = surgeList.findLast((at) => at <= t);
    const surgeAge = surgeStart === undefined ? 9 : t - surgeStart;
    const isHigh = smooth(2.2, 3, sword.pitch);
    giant.surge.front.value = mix(isHigh > 0.5 ? -16 : -11, 1, clamp(surgeAge / 0.32));
    giant.surge.surge.value = Math.exp(-surgeAge * 3.4) * 1.05;
    giant.surge.hold.value = 0.02 + isHigh * 0.5 + (isLoud(t) ? 0.05 : 0) + beat * 0.08;
    giant.surge.tint.value.set(event?.kind === "blades" ? 0x40c8ff : 0xff6a14);

    // 3. The ground
    const uniforms = ground.uniforms;
    uniforms.clock.value = t;
    uniforms.beat.value = beat;
    uniforms.bass.value = now.bass * (0.3 + beat);
    uniforms.burn.value = 0.45 + now.intensity * 0.5 + (isLoud(t) ? 0.45 : 0);
    uniforms.mound.value = mound;
    uniforms.moundPeak.value = moundPeak;
    uniforms.splitLong.value = splitLong;
    uniforms.splitOpen.value = splitOpen;
    uniforms.splitHeat.value = splitHeat;
    uniforms.splitWide.value = splitWide;
    uniforms.quake.value = Math.min(0.6, shake * 0.25);
    uniforms.glass.value = shot.guest === "glass" ? 1 : 0;
    for (let index = 0; index < DUNE_BANDS; index += 1) uniforms.bandList.value[index] = level((index + 0.5) / DUNE_BANDS) * (0.35 + beat * 0.65);
    const recentList = ringList.filter((ring) => ring.t <= t && t - ring.t < RING_S).slice(-RINGS).reverse();
    for (let index = 0; index < RINGS; index += 1) {
      const ring = recentList[index];
      const age = ring ? t - ring.t : 0;
      uniforms.ringList.value[index].set(ring ? 3 + age * RING_SPEED : 0, ring ? ring.power * (1 - age / RING_S) ** 2 : 0, 0);
    }
    fireRings.show(t, recentList.filter((ring) => ring.power > 0.55).map((ring) => {
      const age = t - ring.t;
      return {radius: 3 + age * RING_SPEED * 0.72, high: (1 + ring.power * 2.3) * (1 + age * 0.8), shine: Math.min(1, ring.power) * 0.55 * Math.max(0, 1 - age / 0.95) ** 1.5};
    }));

    // 4. Sky and light
    const loud = paletteAt(t);
    const [zenith, middleColour, horizon, sunColour] = colourList;
    const skyUniforms = sky.uniforms;
    skyUniforms.zenith.value.copy(zenith);
    skyUniforms.middle.value.copy(middleColour);
    skyUniforms.horizon.value.copy(horizon);
    skyUniforms.sunColour.value.copy(sunColour);
    skyUniforms.clock.value = t;
    skyUniforms.beat.value = beat;
    skyUniforms.storm.value = stormPower;
    skyUniforms.sun.value = 1 - stormPower * 0.7;
    skyUniforms.sunEdge.value = shot.view === "sun" ? 0.972 : 0.99815;
    skyUniforms.falling.value = shot.guest === "stars" ? 1 : 0;
    const boltStart = boltAt.findLast((at) => at <= t);
    const boltAge = boltStart === undefined ? 9 : t - boltStart;
    // in the storm a bolt behind him on every beat
    const isStruck = stormPower > 0.4 && beatNow.age < 0.2 && !(beatNow.age > 0.07 && beatNow.age < 0.11);
    boltGroupList.forEach((bolt, number) => { bolt.visible = isStruck && beatNow.number % boltGroupList.length === number; });
    const lightning = Math.max(boltAge < 0.4 && !(boltAge > 0.1 && boltAge < 0.17) ? Math.exp(-boltAge * 7) : 0, stormPower > 0.4 ? Math.exp(-beatNow.age * 9) * stormPower * 0.8 : 0);
    const glass = glassStorm.show({beatNumber: beatNow.number, age: beatNow.age, beat});
    glassStorm.group.visible = shot.guest === "glass";
    const flashing = lightning + (shot.guest === "glass" ? glass * 0.6 : 0);
    skyUniforms.flash.value = flashing * 0.55 + hit * 0.25;
    flash.position.set(-30, 45, stormPower > 0.1 ? -60 : 30);
    flash.intensity = flashing * (3.5 + stormPower * 3);
    scene.fog.color.copy(horizon).lerp(middleColour, 0.65).multiplyScalar(0.62);
    scene.fog.density = 0.0034 + stormPower * 0.003;
    sun.color.copy(sunColour);
    sun.intensity = 4.4 + stormPower * 3.4 + loud * 0.6;
    key.intensity = (3.7 + beat * 0.9) * (1 - stormPower * 0.55);
    fill.color.copy(middleColour).lerp(other.set(0x9fd8f0), 0.7);
    fill.intensity = 1.25 + flashing;
    scene.environmentIntensity = 0.85 + beat * 0.2;
    footList.forEach((light, number) => { light.intensity = (26 + beat * 70 + struck * (number === 2 ? 90 : 100) + hit * 260 + loud * 20) * (number === 2 ? 0.55 : 1) * (1 - buried); });

    // 5. The swords round him, the fire, the guests
    glowLow.set(event?.kind === "blades" ? 0x0a6a9c : loud > 0.5 ? 0xb81a04 : 0x07606a);
    glowHigh.set(event?.kind === "blades" ? 0x8ff0ff : loud > 0.5 ? 0xffc040 : 0x7ff5e0);
    rows.show(t, {level: readLevel, beat, low: glowLow, high: glowHigh, hidden: smooth(0.04, 0.42, mound)});
    rows.group.visible = !(winding && t > winding.from + 2 && t < winding.cutAt);
    flames.show(t, {level, beat, burn: 0.35 + now.intensity * 0.45 + loud * 0.45});
    flames.mesh.visible = mound < 0.5;
    embers.material.uniforms.way.value = now.way + t * 0.4;
    embers.material.uniforms.beat.value = beat;
    embers.material.uniforms.high.value = high;
    embers.material.uniforms.shine.value = (0.35 + now.intensity * 0.5 + loud * 0.45) * (1 - stormPower * 0.8);
    vultures.group.visible = shot.guest === "vultures";
    if (vultures.group.visible) vultures.show(t, {beat});
    caravan.group.visible = shot.guest === "caravan";
    if (caravan.group.visible) caravan.show(t, {side: shot.side});
    devils.group.visible = shot.guest === "devils";
    if (devils.group.visible) devils.show(t);
    storm.show(t, {power: stormPower, beat, high});
    sandstorm.show(t, {...front, glow: beatNow.age < 0.3 ? Math.exp(-beatNow.age * 8) * 1.3 : 0, glowAt: (Math.abs(Math.sin(beatNow.number * 12.9898)) * 43758.5453) % 1});
    // while he lies under the mound only the point of his sword stands out of its low side
    giant.point.visible = mound > 0.55;
    giant.point.position.set(8.6, moundPeak * mound - 11.5, 5.5);
    giant.point.rotation.set(0.14, 0, Math.PI - 0.3);
    sandFalls.position.y = rise;
    sandFalls.show(t, pouring, high);
    const fighting = eventList.find((item) => item.kind === "worm" && t >= item.from && t < item.to + 1.2);
    if (fighting) {
      const cutAt = fighting.firstCutAt ?? fighting.cutAt;
      showWorm(t, fighting, beat, fighting.side, cutAt, t < cutAt + 4);
    } else worm.group.visible = false;
    showCoil(t, fighting?.firstCutAt ? fighting : undefined, beat);
    rain.show(t);
    grains.show(t, high);
    sparks.show(t);

    // 6. The camera
    const age = t - shot.t;
    const [from, to, fov, near] = VIEWS[shot.view](age, shot.side, shot.shift);
    eye.set(...from);
    look.set(...to);
    camera.fov = fov * (1 - 0.035 * beat * (isLoud(t) ? 1.4 : 0.6));
    eye.y += rise * 0.45;
    look.y += rise * 0.75;
    if (rise > 0) eye.sub(look).multiplyScalar(1 + rise / RISE * 0.18).add(look);
    if (isTall) {          // a tall picture: nearer and more level, so he fills its height and little empty sand lies below him
      look.x *= 0.35;
      eye.x *= 0.85;
      eye.sub(look).multiplyScalar(near).add(look);
      if (shot.view !== "rows" && shot.view !== "back") eye.y = mix(eye.y, look.y, 0.16);
      if (shot.view === "back") look.z *= 0.25;              // the narrow picture keeps him inside its edges
    }
    eye.y = Math.max(eye.y, readDune(eye.x, eye.z) + 1.4);
    const jolt = shake * 0.55 + struck * (isLoud(t) ? 0.42 : 0.22);
    eye.x += Math.sin(t * 47) * jolt;
    eye.y += Math.sin(t * 61 + 1) * jolt;
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.7) * 0.012 + Math.sin(t * 29) * jolt * 0.012);
    dustGlow.show(t, stormPower, isStruck ? 1 : 0, camera, middle.set(0, 14, 0));
    stage.render(t, hit * 0.7 + struck * 0.25);
  }};
}
