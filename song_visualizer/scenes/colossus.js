// A tower-high warrior of black iron stands to the waist in burning sand, both gauntlets on the hilt of his sword. Rows of swords round him are the
// equalizer, and the crests of the far dunes jump with the bass. On the beat his sword strikes the ground: a wall of fire runs through the sand,
// embers burst from his joints and the sand leaps. In the calm parts one guest comes into each view: vultures, a caravan, dust devils, falling
// stars, or lightning that turns the sand to glass. In the loud parts one of three things happens, in an order picked at random: a storm buries him
// up to the helmet until he bursts out and splits the dune with one stroke; burning swords rain down on the drums and he sweeps them away; or a
// giant worm of bone plates breaks out of the sand and he cuts it in two.
import * as THREE from "three";
import {buildGiant} from "../kit/colossus-armour.js";
import {DUNE_BANDS, RINGS, buildCaravan, buildDustDevils, buildEmbers, buildFlames, buildGlassStorm, buildGround, buildRuins, buildSky, buildSwordRows,
        buildVultures, readDune} from "../kit/colossus-desert.js";
import {buildBladeRain, buildFireRings, buildGrains, buildStorm, buildWorm} from "../kit/colossus-wrath.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const SHOT_BEATS = 8;
const WINDOW_LEAST_S = 13.5;     // a loud part is split into windows of at least this length, each with one event
const WINDOW_LONGEST_S = 27;
const RING_SPEED = 46;
const RING_S = 1.3;
const EVENTS = ["burial", "blades", "worm"];
const GUESTS = ["vultures", "caravan", "devils", "stars", "glass"];
const PALETTES = {       // zenith, middle, horizon, sun
  calm: [0x04162a, 0x1a5a72, 0x7fa9ad, 0xffd8a8],
  dusk: [0x080f2e, 0x234a78, 0x9a7f98, 0xffb880],
  loud: [0x061428, 0x17506a, 0xe0661e, 0xffa43c],
  crimson: [0x0a0618, 0x3a1c50, 0xc22a22, 0xff7a30],
  storm: [0x140a10, 0x51200f, 0xc8641a, 0xff8822],
  blades: [0x030918, 0x0d2a52, 0x3b86a4, 0xa8e0ff],
  worm: [0x041517, 0x10524e, 0xbfa550, 0xffee9e],
};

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
  const eventList = eventWindowList.slice(eventWindowList.length > 3 ? 1 : 0).map((window, number) => {
    const {from, to} = window;
    const long = to - from;
    const event = {...window, kind: kindList[number % kindList.length], side: random() < 0.5 ? -1 : 1};
    if (event.kind === "burial") {
      event.burstAt = findBeat(from + long * 0.55);
      event.splitAt = findBeat(event.burstAt + 2.3);
    }
    if (event.kind === "blades") {
      event.sweepList = long > 19 ? [findBeat(from + long * 0.38), findBeat(from + long * 0.66), findBeat(to - 2.4)] : [findBeat(from + long * 0.52), findBeat(to - 2.2)];
    }
    if (event.kind === "worm") event.cutAt = findBeat(to - 3.4);
    return event;
  });
  const eventAt = (t, after = 0) => eventList.find((event) => t >= event.from && t < event.to + after);
  const isLoud = (t) => windowList.some((window) => t >= window.from && t < window.to);
  const firstKick = song.kicks.find((kick) => kick.s > 0.3)?.t ?? 4;

  // When the sword strikes the ground: every second beat where the song is loud, every fourth where it is calm
  const isHandBusy = (t) => eventList.some((event) => {
    if (event.kind === "burial") return t > event.from + 1 && t < event.splitAt + 2;
    if (event.kind === "blades") return event.sweepList.some((sweep) => t > sweep - 1.5 && t < sweep + 1.3);
    return t > event.cutAt - 1.8 && t < event.cutAt + 1.5;
  });
  const strikeList = [];
  pulseList.forEach(({t, s}, number) => {
    const every = isLoud(t) ? 2 : 4;
    if (number % every !== 0 || t < Math.max(firstKick, 3) || t > song.seconds - 3 || isHandBusy(t)) return;
    strikeList.push({t, s: isLoud(t) ? s : s * 0.55});
  });
  const ringList = [...strikeList.map(({t, s}) => ({t, power: 0.35 + s * 0.75}))];
  for (const event of eventList) {
    if (event.kind === "burial") ringList.push({t: event.burstAt, power: 2}, {t: event.burstAt + 0.25, power: 1.3}, {t: event.splitAt, power: 2.2});
    if (event.kind === "blades") for (const t of event.sweepList) ringList.push({t, power: 1.6});
    if (event.kind === "worm") ringList.push({t: event.from, power: 1.4}, {t: event.cutAt, power: 1.9});
  }
  ringList.sort((one, two) => one.t - two.t);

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
  key.position.set(46, 52, 62);
  for (const light of [sun, key]) {
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    Object.assign(light.shadow.camera, {left: -48, right: 48, top: 48, bottom: -40, near: 10, far: 260});
    light.shadow.bias = -0.0005;
    light.shadow.normalBias = 0.12;
  }
  const fill = new THREE.HemisphereLight(0x4f8ea8, 0x7a2e10, 0.75);
  const footList = [[-9, 2.5, 10], [9, 2.5, 10], [0, 2, 15]].map((spot) => {
    const light = new THREE.PointLight(0xff6a1c, 0, 40, 1.4);
    light.position.set(...spot);
    return light;
  });
  const flash = new THREE.DirectionalLight(0xd4e4ff, 0);
  flash.position.set(-40, 60, 30);
  scene.add(sun, key, fill, flash, ...footList);

  const ground = buildGround();
  const giant = buildGiant();
  const swordIron = giant.sword.children[0].material;
  const rows = buildSwordRows(swordIron, {isTall});
  const flames = buildFlames(random);
  const embers = buildEmbers(random);
  const vultures = buildVultures(random);
  const caravan = buildCaravan(random);
  const devils = buildDustDevils();
  const glassStorm = buildGlassStorm(random);
  const fireRings = buildFireRings();
  const storm = buildStorm(random);
  const worm = buildWorm();
  scene.add(ground.mesh, giant.group, rows.group, buildRuins(random), flames.mesh, embers, vultures.group, caravan.group, devils.group, glassStorm.group,
            fireRings.group, storm.group, worm.group);

  // ---- 3. All that leaps and flies, worked out before the first picture ----

  const grainList = [];
  const sparkList = [];
  const addGrains = (t, x, y, z, count, out, up, wide, life, more = {}) => grainList.push({t, x, y, z, count, out, up, wide, life, ...more});
  const addSparks = (t, x, y, z, count, speed, life, size, colour = "#ff9a30", lift = 1.2) => sparkList.push({t, x, y, z, count, speed, life, size, colour, lift});
  for (const {t, s} of strikeList) {
    addGrains(t, 0, 0.4, 8.2, Math.round(260 + s * 620), 9 + s * 12, 8 + s * 15, 3, 1.5, {hot: 1, size: 0.3});
    addSparks(t, 0, 1.2, 8.4, Math.round(30 + s * 90), 22 + s * 14, 0.7, 0.9, "#ffc060", 1.5);
  }
  // Embers burst from the joints of the armour, and the sand leaps between the swords
  pulseList.forEach(({t, s}, number) => {
    if (t < firstKick) return;
    const loud = isLoud(t);
    if (loud || number % 2 === 0) {
      const [x, y, z] = [[-8.6, 11, 2.5], [8.6, 11, 2.5], [-9.8, 8, 2], [9.8, 8, 2], [0, 3.5, 5], [-3, 16, 3.4], [3, 16, 3.4]][number % 7];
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
  const boltAt = [];
  for (const event of eventList) {
    if (event.kind === "burial") {
      for (let t = event.from + 0.5; t < event.burstAt - 1; t += 0.45) addSparks(t, (random() - 0.5) * 24, 4 + random() * 12, (random() - 0.5) * 24, 10, 16, 0.7, 0.55);
      addGrains(event.burstAt, 0, 6, 0, 5200, 62, 24, 14, 2.4, {hot: 1, size: 0.4});
      addGrains(event.burstAt + 0.1, 0, 2, 0, 4200, 70, 10, 12, 2.1, {size: 0.65});
      addSparks(event.burstAt, 0, 14, 0, 1100, 90, 1.5, 0.9, "#ffb040");
      addSparks(event.burstAt, 0, 12, -4, 250, 40, 1.2, 1.2, "#fff0c0");
      addSparks(event.splitAt, 0, 2, 27, 1800, 46, 1.4, 1.3, "#ffd070", 1.7);
      for (let step = 0; step < 22; step += 1) {
        const z = 11 + step * 2.3;
        for (const half of [-1, 1]) addGrains(event.splitAt + step * 0.022, half * 2.4, 0.6, z, 240, 9, 25 - step * 0.5, 1.8, 1.9, {hot: 1, size: 0.5});
        addSparks(event.splitAt + step * 0.022, 0, 0.8, z, 40, 18, 1.1, 0.8, "#ff7a20", 2);
      }
      for (const {t} of pulseList.filter((pulse) => pulse.t > event.splitAt + 0.4 && pulse.t < event.to)) {
        for (let number = 0; number < 3; number += 1) addSparks(t, (random() - 0.5) * 3, 0.6, 11 + random() * 40, 36, 14, 1, 0.7, "#ff8a20", 2.4);
      }
    }
    if (event.kind === "blades") {
      // they strike on the drums; each stays until the next stroke of his sword clears the field
      const hitList = song.pickHits([...song.kicks, ...song.snares].sort((one, two) => one.t - two.t), 0.21, 0.15)
        .filter((hit) => hit.t > event.from + 0.6 && hit.t < event.to - 1.6 && !event.sweepList.some((sweep) => hit.t > sweep - 0.8 && hit.t < sweep + 0.5));
      hitList.forEach((hit) => {
        const many = hit.s > 0.6 ? 3 : 2;
        for (let one = 0; one < many; one += 1) {
          const side = random() < 0.5 ? -1 : 1;
          const x = side * (9 + random() * (isTall ? 14 : 30));
          const z = -12 + random() * 36;
          const size = 0.8 + random() * 0.75;
          const sweptAt = event.sweepList.find((sweep) => sweep > hit.t) ?? event.to + 0.2;
          bladeList.push({t: hit.t, x, z, size, lean: (random() - 0.35) * 0.55, turn: random() * 3, sweptAt: sweptAt + 0.05 + Math.abs(x) * 0.006});
          addGrains(hit.t, x, 0.2, z, 110, 8, 11, 0.6, 1.1, {hot: 1, size: 0.3});
          addSparks(hit.t, x, 0.8, z, 34, 17, 0.7, 0.8, "#ffb050", 1.6);
        }
      });
      for (const sweep of event.sweepList) {
        addSparks(sweep, 0, 10, 16, 900, 50, 1.2, 1.1, "#ffd880", 0.5);
        for (let step = 0; step < 14; step += 1) {
          const angle = (step / 13 - 0.5) * 2.8;
          addGrains(sweep + step * 0.012, Math.sin(angle) * 20, 0.3, 6 + Math.cos(angle) * 16, 260, 16, 13, 2.4, 1.4, {hot: 1, size: 0.45});
        }
      }
    }
    if (event.kind === "worm") {
      const x = event.side * 19;
      addGrains(event.from, x, 0, -10, 7000, 20, 34, 6, 2.6, {size: 0.65});
      addSparks(event.from, x, 3, -10, 900, 34, 1.5, 1.2);
      for (let t = event.from + 0.6; t < event.cutAt; t += 0.3) addGrains(t, x, 0, -10, 220, 9, 13, 5, 1.3, {size: 0.45});
      addSparks(event.cutAt, event.side * 15, 17, 4, 800, 56, 1.4, 0.8, "#ffa030");
      addSparks(event.cutAt, event.side * 15, 17, 4, 300, 30, 1.8, 0.9, "#60fff0");
      addGrains(event.cutAt + 0.9, event.side * 17, 0, 9, 4200, 24, 20, 6, 2, {hot: 1, size: 0.6});
    }
    for (let t = event.from; t < event.to; t = findBeat(t + 3.6)) boltAt.push(t);
  }
  const grains = buildGrains(grainList, random);
  const sparks = buildSparks(sparkList, random, {drag: 1.9, fall: 14});
  const rain = buildBladeRain(bladeList, random);
  scene.add(grains, sparks, rain.group);

  // ---- 4. The views ----

  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  const keyList = eventList.flatMap((event) => [event.from, ...(event.kind === "burial" ? [event.burstAt - 0.02, event.splitAt - 0.5] : []),
                                                 ...(event.kind === "worm" ? [event.cutAt - 0.5] : []), ...(event.kind === "blades" ? event.sweepList.map((t) => t - 0.6) : [])]);
  const shotStartList = [...startList.filter((t) => !keyList.some((at) => Math.abs(at - t) < 1.6)), ...keyList].sort((one, two) => one - two);
  const bags = {};
  const draw_ = (name, list) => {
    if (!bags[name]?.length) bags[name] = list.map((item) => [random(), item]).sort((one, two) => one[0] - two[0]).map(([, item]) => item);
    return bags[name].shift();
  };
  let lastGuest = "";
  const shotList = shotStartList.map((t, number) => {
    const event = eventAt(t + 0.05);
    const shot = {t, side: number % 2 ? 1 : -1, shift: (random() - 0.5) * 2, guest: ""};
    if (!event) {
      const loud = isLoud(t + 0.05);
      shot.view = t < 1 ? "far" : draw_(loud ? "loud" : "calm", loud ? ["hero", "rows", "profile", "blade", "front", "helm", "quarter"] : ["front", "far", "quarter", "blade", "hero", "helm", "rows"]);
      if (!loud) {
        let guest = draw_("guest", GUESTS);
        if (guest === lastGuest) guest = draw_("guest", GUESTS);
        shot.guest = lastGuest = guest;
        if (guest === "caravan" || guest === "stars") shot.view = guest === "caravan" ? "far" : "low";
        if (guest === "vultures") shot.view = "sky";
        if (guest === "glass") shot.view = "quarter";
      }
    } else if (event.kind === "burial") {
      if (Math.abs(t - event.burstAt) < 0.1) shot.view = "burst";
      else if (Math.abs(t - event.splitAt + 0.5) < 0.1) shot.view = "split";
      else shot.view = t < event.burstAt ? draw_("storm", ["storm", "stormLow", "stormSide"]) : draw_("after", ["after", "hero", "splitLow"]);
    } else if (event.kind === "blades") {
      shot.view = event.sweepList.some((sweep) => Math.abs(t - sweep + 0.6) < 0.1) ? "sweep" : draw_("blades", ["rain", "rainLow", "hero", "rainSide"]);
    } else {
      shot.view = Math.abs(t - event.cutAt + 0.5) < 0.1 ? "cut" : draw_("worm", ["duel", "duelLow", "duelBack"]);
      shot.side = event.side;
    }
    return shot;
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // Where the camera stands: from where, what it looks at, how wide it sees. `a` is the time since the view began
  const VIEWS = {
    front: (a, s, h) => [[s * (9 - a), 12 + a * 0.3, 58 - a * 1.8], [h * 10, 11.5, 2], 48],
    far: (a, s, h) => [[s * (32 - a * 1.5), 14, 80 - a * 2.6], [h * 17, 12, -4], 40],
    low: (a, s, h) => [[s * (16 - a), 2.6, 52 - a], [h * 8, 19, -4], 56],
    sky: (a, s, h) => [[s * (12 - a), 3.6, 56 - a], [h * 6, 20, -2], 56],
    hero: (a, s, h) => [[s * (21 - a * 1.6), 5.5 + a * 0.25, 42 - a * 0.9], [-s * 5 + h, 13.5 + a * 0.2, 2], 56],
    quarter: (a, s, h) => [[s * (38 - a), 17 - a * 0.4, 40 + a * 0.4], [h * 4, 9, 4], 49],
    blade: (a, s) => [[s * (14 - a * 1.6), 4 + a * 0.55, 47 - a * 1.4], [s * 0.5, 12.5 + a * 0.3, 4], 45],
    helm: (a, s, h) => [[s * (12 - a * 1.2), 17 + a * 0.3, 27 - a * 0.9], [h * 1.4, 16.5, 1], 42],
    rows: (a, s) => [[s * (29 - a * 3), 13, 40], [-s * 4, 9.5, 6], 56],
    profile: (a, s, h) => [[s * (45 - a), 8 + a * 0.5, 17 + a * 2], [h * 2, 11, 5], 48],
    storm: (a, s, h) => [[s * (20 - a * 2), 12, 62 - a], [h * 4, 15, 0], 52],
    stormLow: (a, s, h) => [[s * (26 - a * 2), 3.5, 46 - a * 0.6], [h * 3, 16, 0], 58],
    stormSide: (a, s) => [[s * 52, 22 - a, 30 + a * 3], [0, 13, 0], 46],
    burst: (a, s) => [[s * (10 + a * 2), 5, 46 + a * 5], [0, 17, 0], 58],
    split: (a, s) => [[s * (37 + a), 16 + a, 46 + a], [-s * 2, 8, 16], 54],
    splitLow: (a, s) => [[s * (9 - a * 0.5), 5 + a * 0.4, 66 - a * 2], [0, 10, 8], 46],
    after: (a, s, h) => [[s * (30 - a * 2), 10, 52], [h * 4, 11, 8], 50],
    rain: (a, s, h) => [[s * (11 - a), 15, 60 - a * 2], [h * 8, 13, 0], 54],
    rainLow: (a, s) => [[s * (24 - a * 1.8), 8, 40], [-s * 4, 14.5, 0], 60],
    rainSide: (a, s) => [[s * (44 - a), 13, 36 + a], [0, 11, 0], 50],
    sweep: (a, s) => [[s * (8 - a * 1.5), 17 + a, 58], [0, 9, 8], 52],
    duel: (a, s) => [[-s * (7 - a), 8, 66 - a], [s * 6, 14, 0], 52],
    duelLow: (a, s) => [[-s * (20 - a), 2.8, 42], [s * 7, 15, -2], 62],
    duelBack: (a, s) => [[-s * (40 - a), 20, 40], [s * 7, 11, -2], 50],
    cut: (a, s) => [[-s * (3 - a), 10, 62 - a], [s * 6, 13, 2], 52],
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

  const planted = {x: 0, y: 11.2, z: 8.4, pitch: 0, yaw: 0};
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
  const overhead = {x: 0, y: 22.5, z: 6.6, pitch: 3.75, yaw: 0};
  const slammed = {x: 0, y: 10.5, z: 10.4, pitch: 1.14, yaw: 0};
  const sweepFrom = (side) => ({x: side * 4.6, y: 12.6, z: 9, pitch: 1.62, yaw: side * 1.75});
  const sweepTo = (side) => ({x: -side * 4.6, y: 11.8, z: 9.4, pitch: 1.45, yaw: -side * 1.75});
  const sweepKeys = (at, side) => [{at: at - 1.3, pose: planted}, {at: at - 0.3, pose: sweepFrom(side)}, {at: at - 0.16, pose: sweepFrom(side)},
                                   {at: at + 0.16, pose: sweepTo(side), ease: snap}, {at: at + 0.55, pose: sweepTo(side)}, {at: at + 1.3, pose: planted}];
  const readSword = (t) => {
    for (const event of eventList) {
      if (event.kind === "burial" && t > event.burstAt - 0.05 && t < event.splitAt + 2.2) {
        return readPath(t, [{at: event.burstAt - 0.05, pose: planted}, {at: event.burstAt + 0.45, pose: {...planted, y: 20}, ease: snap}, {at: event.splitAt - 0.55, pose: overhead},
                            {at: event.splitAt - 0.22, pose: {...overhead, y: 23, pitch: 3.9}}, {at: event.splitAt, pose: slammed, ease: slam}, {at: event.splitAt + 1, pose: slammed},
                            {at: event.splitAt + 2.2, pose: planted}]);
      }
      if (event.kind === "blades") {
        const number = event.sweepList.findIndex((at) => t > at - 1.3 && t < at + 1.3);
        if (number >= 0) return readPath(t, sweepKeys(event.sweepList[number], number % 2 ? -1 : 1));
      }
      if (event.kind === "worm" && t > event.cutAt - 1.3 && t < event.cutAt + 1.3) return readPath(t, sweepKeys(event.cutAt, -event.side));
    }
    // A stroke: lifted before the beat, down on it
    const next = strikeList.find((strike) => strike.t > t);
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
    let mixList = [[calmName, 1], [loudName, loud]];
    for (const event of eventList) {
      let much = smooth(event.from - 0.3, event.from + 1.6, t) * smooth(event.to + 1.8, event.to - 0.2, t);
      if (event.kind === "burial") much *= 1 - smooth(event.splitAt - 0.2, event.splitAt + 0.6, t);
      if (much > 0) mixList.push([event.kind === "burial" ? "storm" : event.kind, much * (event.kind === "burial" ? 1 : 0.92)]);
    }
    colourList.forEach((colour, place) => { for (const [name, much] of mixList) colour.lerp(other.set(PALETTES[name][place]), much); });
    return loud;
  };
  const wormPointList = Array.from({length: 6}, () => new THREE.Vector3());
  const headRest = new THREE.Vector3();
  const headLunge = new THREE.Vector3();
  const showWorm = (t, event, beat) => {
    worm.group.visible = Boolean(event);
    if (!event) return;
    const {side, from, cutAt, to} = event;
    const age = t - from;
    const rise = smooth(0.1, 2.2, age);
    const fallen = Math.max(0, t - cutAt);
    const sink = smooth(cutAt + 0.9, to + 1.2, t);
    // it strikes at him on every fourth beat and draws back
    const number = beatNumberAt(t);
    const lungeBeat = pulseList[number - ((number + 4) % 4) + 4]?.t ?? t + 9;
    const lastBeat = pulseList[number - ((number + 4) % 4)]?.t ?? t - 9;
    const lunge = Math.max(smooth(lungeBeat - 0.5, lungeBeat, t) ** 2, Math.exp(-(t - lastBeat) * 3.2)) * smooth(2, 2.6, age) * smooth(cutAt - 0.2, cutAt - 1.4, t);
    const reach = isTall ? 0.72 : 1;
    headRest.set(side * (22 + Math.sin(t * 1.3) * 2.5) * reach, 24 + Math.sin(t * 1.9) * 2.5, 2 + Math.cos(t * 1.1) * 3);
    headLunge.set(side * 12.5 * reach, 20, 9);
    headRest.lerp(headLunge, lunge);
    const up = (value) => mix(-22, value, rise) - sink * 34;
    wormPointList[0].set(side * 25 * reach, -16 - sink * 20, -10);
    wormPointList[1].set(side * (27 + Math.sin(t * 1.7) * 1.5) * reach, up(3), -9);
    wormPointList[2].set(side * (32 + Math.sin(t * 1.4 + 1) * 3) * reach, up(15), -7 + Math.cos(t * 1.2) * 2);
    wormPointList[3].set(side * (30 + Math.sin(t * 1.6 + 2) * 2) * reach - side * lunge * 4, up(27), -4);
    wormPointList[4].set(mix(side * 25 * reach, headRest.x, 0.55), up(headRest.y + 6.5), mix(-3, headRest.z, 0.5));
    wormPointList[5].set(headRest.x, up(headRest.y + 1), headRest.z);
    // the head looks down at him and half at the watcher, so its jaws are seen
    wormPointList.push(new THREE.Vector3(headRest.x - side * 2.6, up(headRest.y - 1.4), headRest.z + 2.6));
    worm.show(t, {pointList: wormPointList, gape: clamp(0.4 + lunge * 0.6 + beat * 0.25 + (fallen > 0 ? 0.5 : 0)), thick: 2.3, beat, cutAt: fallen > 0 ? 0.66 : 1.01, apart: fallen * 0.75, side});
    wormPointList.length = 6;
  };

  const eye = camera.position;
  const look = new THREE.Vector3();

  return {draw(t, now) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const event = eventAt(t, 1.6);
    const shot = shotAt(t);
    const level = (share) => readLevel(share, t);

    // 1. The event of this moment
    let mound = 0;
    let stormPower = 0;
    let splitOpen = 0;
    let splitLong = 0;
    let splitHeat = 0;
    let shake = 0;
    let hit = 0;
    for (const item of eventList) {
      if (item.kind !== "burial" || t < item.from || t > item.to + 3) continue;
      const long = item.burstAt - item.from;
      stormPower = smooth(item.from, item.from + 1.6, t) * smooth(item.burstAt + 2.6, item.burstAt, t);
      mound = smooth(item.from + long * 0.12, item.from + long * 0.78, t) * (t < item.burstAt ? 1 : Math.max(0, 1 - (t - item.burstAt) / 0.28));
      shake += stormPower * 0.12 + (t > item.burstAt ? Math.exp(-(t - item.burstAt) * 2.2) * 1.5 : 0);
      if (t >= item.splitAt) {
        const age = t - item.splitAt;
        splitLong = Math.min(1, age / 0.5) * 70;
        splitOpen = smooth(item.to + 2.8, item.to, t);
        splitHeat = smooth(item.to + 1.5, item.to - 1, t) * (0.75 + beat * 0.6 + Math.exp(-age * 2));
        shake += Math.exp(-age * 2.4) * 1.4;
        hit = Math.max(hit, Math.exp(-age * 5));
      }
      if (t >= item.burstAt) hit = Math.max(hit, Math.exp(-(t - item.burstAt) * 5));
    }
    for (const item of eventList) {
      for (const at of item.sweepList ?? []) if (t >= at) { shake += Math.exp(-(t - at) * 4) * 0.7; hit = Math.max(hit, Math.exp(-(t - at) * 7) * 0.8); }
      if (item.kind === "worm") {
        if (t >= item.cutAt) { shake += Math.exp(-(t - item.cutAt) * 3) * 1; hit = Math.max(hit, Math.exp(-(t - item.cutAt) * 5)); }
        if (t >= item.from && t < item.from + 2) shake += Math.exp(-(t - item.from) * 1.6) * 1.1;
      }
    }

    // 2. The sword and the giant
    const strike = strikeList.findLast((item) => item.t <= t);
    const struck = strike ? strike.s * Math.exp(-(t - strike.t) * 7) : 0;
    const sword = readSword(t);
    const buried = smooth(0.02, 0.4, mound);
    giant.uniforms.clock.value = t;
    giant.uniforms.heat.value = 0.22 + beat * 0.5 + (isLoud(t) ? 0.3 : 0) + stormPower * 0.6;
    giant.uniforms.rage.value = 0.15 + beat * 1.1 + (isLoud(t) ? 0.45 : 0) + hit;
    giant.uniforms.gale.value = stormPower * 2 + now.intensity;
    giant.pose({grip: new THREE.Vector3(sword.x, sword.y - beat * 0.18, sword.z), pitch: sword.pitch, yaw: sword.yaw,
                breathe: beat + Math.sin(t * 1.4) * 0.25, nod: beat * 0.07 + struck * 0.08 + buried * -0.16, turn: sword.yaw * 0.16 + Math.sin(t * 0.37) * 0.14 + (event?.kind === "worm" ? event.side * 0.42 * smooth(event.from, event.from + 2, t) * smooth(event.to, event.cutAt, t) : 0),
                lean: sword.pitch > 0.5 && sword.pitch < 1.4 && sword.yaw === 0 ? 0.08 : 0});
    giant.sword.visible = mound < 0.93 || t >= (event?.burstAt ?? 0);
    giant.eyeLight.intensity = 10 + beat * 40 + hit * 60;

    // 3. The ground
    const uniforms = ground.uniforms;
    uniforms.clock.value = t;
    uniforms.beat.value = beat;
    uniforms.bass.value = now.bass * (0.3 + beat);
    uniforms.burn.value = 0.45 + now.intensity * 0.5 + (isLoud(t) ? 0.45 : 0);
    uniforms.mound.value = mound;
    uniforms.splitLong.value = splitLong;
    uniforms.splitOpen.value = splitOpen;
    uniforms.splitHeat.value = splitHeat;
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
      return {radius: 3 + age * RING_SPEED * 0.72, high: (1 + ring.power * 2.3) * (1 + age * 0.8), shine: Math.min(1, ring.power) * 0.6 * Math.max(0, 1 - age / 0.95) ** 1.5};
    }));

    // 4. Sky and light
    const loud = paletteAt(t);
    const [zenith, middle, horizon, sunColour] = colourList;
    const skyUniforms = sky.uniforms;
    skyUniforms.zenith.value.copy(zenith);
    skyUniforms.middle.value.copy(middle);
    skyUniforms.horizon.value.copy(horizon);
    skyUniforms.sunColour.value.copy(sunColour);
    skyUniforms.clock.value = t;
    skyUniforms.beat.value = beat;
    skyUniforms.storm.value = stormPower;
    skyUniforms.sun.value = 1 - stormPower * 0.7;
    skyUniforms.falling.value = shot.guest === "stars" ? 1 : 0;
    const boltStart = boltAt.findLast((at) => at <= t);
    const boltAge = boltStart === undefined ? 9 : t - boltStart;
    const lightning = boltAge < 0.4 && !(boltAge > 0.1 && boltAge < 0.17) ? Math.exp(-boltAge * 7) : 0;
    const glass = glassStorm.show({beatNumber: beatNow.number, age: beatNow.age, beat});
    glassStorm.group.visible = shot.guest === "glass";
    const flashing = lightning + (shot.guest === "glass" ? glass * 0.6 : 0);
    skyUniforms.flash.value = flashing * 0.55 + hit * 0.25;
    flash.intensity = flashing * 3.5;
    scene.fog.color.copy(horizon).lerp(middle, 0.65).multiplyScalar(0.62);
    scene.fog.density = 0.0034 + stormPower * 0.004;
    sun.color.copy(sunColour);
    sun.intensity = 4.4 - stormPower * 1.6 + loud * 0.6;
    key.intensity = 2.3 + beat * 0.7;
    fill.color.copy(middle).lerp(other.set(0x9fd8f0), 0.7);
    fill.intensity = 1.25 + flashing;
    scene.environmentIntensity = 1 + beat * 0.25;
    footList.forEach((light, number) => { light.intensity = (30 + beat * 90 + struck * (number === 2 ? 260 : 120) + hit * 350 + loud * 25) * (1 - buried); });

    // 5. The swords round him, the fire, the guests
    glowLow.set(event?.kind === "blades" ? 0x0a6a9c : loud > 0.5 ? 0xb81a04 : 0x07606a);
    glowHigh.set(event?.kind === "blades" ? 0x8ff0ff : loud > 0.5 ? 0xffc040 : 0x7ff5e0);
    rows.show(t, {level: readLevel, beat, low: glowLow, high: glowHigh, hidden: smooth(0.04, 0.42, mound)});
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
    showWorm(t, eventList.find((item) => item.kind === "worm" && t >= item.from && t < item.to + 1.2), beat);
    rain.show(t);
    grains.show(t, high);
    sparks.show(t);

    // 6. The camera
    const age = t - shot.t;
    const [from, to, fov] = VIEWS[shot.view](age, shot.side, shot.shift);
    eye.set(...from);
    look.set(...to);
    camera.fov = fov * (1 - 0.035 * beat * (isLoud(t) ? 1.4 : 0.6));
    if (isTall) {                                 // a tall picture: nearer the middle, and a little further back
      look.x *= 0.35;
      eye.x *= 0.8;
      eye.sub(look).multiplyScalar(0.94).add(look);
      look.y -= 0.5;
    }
    eye.y = Math.max(eye.y, readDune(eye.x, eye.z) + 1.6);
    const jolt = shake * 0.55 + struck * (isLoud(t) ? 0.42 : 0.22);
    eye.x += Math.sin(t * 47) * jolt;
    eye.y += Math.sin(t * 61 + 1) * jolt;
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.7) * 0.012 + Math.sin(t * 29) * jolt * 0.012);
    stage.render(t, hit * 0.7 + struck * 0.25);
  }};
}
