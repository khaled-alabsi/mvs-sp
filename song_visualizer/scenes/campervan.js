// `campervan` for "Gasoline Summer": an old van that is home, stage and instrument, on a summer that never ends. The plan
// below says where it is at each part of the song; three great events take the loudest eight bars of each third.
import * as THREE from "three";
import {buildCab} from "../kit/campervan-cab.js";
import {buildHeat, buildStage, buildSunroad} from "../kit/campervan-events.js";
import {buildChain, buildDressing, buildFans, buildPoles} from "../kit/campervan-lines.js";
import {buildFlowers, buildGround, buildPlaces, buildPuffs} from "../kit/campervan-places.js";
import {buildLens, buildSky, buildStuff, V} from "../kit/campervan-stuff.js";
import {buildVan} from "../kit/campervan-van.js";
import {clamp, mix, smooth} from "../kit/song.js";

// each mood: the sky, the sun or moon that lights the things, the light from all round, the haze
const MOODS = {
  morning: {sky: {top: 0x3a6aa8, mid: 0x9ab8d0, low: 0xf8cf9a, sunColour: 0xffd090, sunWay: [0.75, 0.16, 0.45], sunSize: 0.035, cloud: 0.25, cloudColour: 0xffe0c4},
    sun: [0xffc888, 2.7, [8, 3.6, 6]], hemi: [0xa8c0e8, 0x8a5a3c, 0.75], fog: [0xe8c0a0, 60, 260], glow: 0.28},
  noon: {sky: {top: 0x2a64b0, mid: 0x86b4d8, low: 0xf4e8d0, sunColour: 0xfff4d0, sunWay: [-0.3, 0.75, -0.6], sunSize: 0.045, cloud: 0.12, cloudColour: 0xffffff},
    sun: [0xfff0d0, 3.1, [3, 10, 5]], hemi: [0xc8dcf0, 0xc89a68, 0.8], fog: [0xf0dcc0, 70, 300], glow: 0.3},
  field: {sky: {top: 0x1c58b8, mid: 0x6aa8e0, low: 0xd8ecf0, sunColour: 0xffeeb0, sunWay: [0.55, 0.5, 0.65], sunSize: 0.035, cloud: 0.55, cloudColour: 0xffffff},
    sun: [0xfff0c8, 2.8, [6, 7, 7]], hemi: [0xb0d0ff, 0x6a7a2c, 0.8], fog: [0xc0dce8, 80, 320], glow: 0.26},
  gold: {sky: {top: 0x384a90, mid: 0xd88a68, low: 0xffc060, sunColour: 0xffa840, sunWay: [-0.65, 0.13, -0.75], sunSize: 0.06, cloud: 0.4, cloudColour: 0xd86a58},
    sun: [0xffaa48, 3.2, [-7, 3.4, 6]], hemi: [0x8a90d8, 0x8a4a28, 0.85], fog: [0xe09060, 60, 280], glow: 0.34},
  night: {sky: {top: 0x0c1a44, mid: 0x1e3868, low: 0x40608c, sunColour: 0xb8d0ff, sunWay: [-0.4, 0.4, -0.8], sunSize: 0.022, stars: 1, cloud: 0.15, cloudColour: 0x3a5080},
    sun: [0x9ab8ff, 1.9, [-5, 8, 6]], hemi: [0x7c90cc, 0x54404c, 1.55], fog: [0x243860, 50, 220], glow: 0.42},
  storm: {sky: {top: 0x222e44, mid: 0x4a5a78, low: 0xb0a0a8, sunColour: 0xe89868, sunWay: [0.85, 0.09, -0.5], sunSize: 0.02, cloud: 1, cloudColour: 0x58648c},
    sun: [0xffb080, 2.3, [8, 3, 4]], hemi: [0x9cb4dc, 0x4a444c, 1.3], fog: [0x606c84, 40, 190], glow: 0.34},
  dusk: {sky: {top: 0x221860, mid: 0x803890, low: 0xff8c78, sunColour: 0xff9060, sunWay: [-0.8, 0.02, -0.6], sunSize: 0.03, stars: 0.5, cloud: 0.3, cloudColour: 0xa0488c},
    sun: [0xff9a78, 2.2, [-7, 5, 6]], hemi: [0xa090e0, 0x684050, 1.3], fog: [0x80447c, 60, 240], glow: 0.42},
  evening: {sky: {top: 0x1c2870, mid: 0x5c50a8, low: 0xf89c68, sunColour: 0xffa060, sunWay: [0.6, 0.03, -0.8], sunSize: 0.035, stars: 0.7, cloud: 0.22, cloudColour: 0x7c5498},
    sun: [0xffa878, 2.3, [7, 4, 6]], hemi: [0x909cf0, 0x585040, 1.25], fog: [0x5c4890, 90, 420], glow: 0.4},
  fire: {sky: {top: 0x081438, mid: 0x1a3060, low: 0x386490, sunColour: 0xd0e0ff, sunWay: [0.35, 0.3, -0.9], sunSize: 0.028, stars: 1},
    sun: [0x9ab8ff, 1.8, [4, 7, 6]], hemi: [0x748cd0, 0x604038, 1.55], fog: [0x1e3864, 60, 260], glow: 0.45},
  dawn: {sky: {top: 0x5a78b8, mid: 0xc8a8c8, low: 0xffc8a0, sunColour: 0xffc090, sunWay: [0.3, 0.035, -0.95], sunSize: 0.045, cloud: 0.35, cloudColour: 0xf0a8a0},
    sun: [0xffc0a0, 2.0, [6, 3, 5]], hemi: [0xa8b0e0, 0x8a6458, 0.95], fog: [0xd8b0b0, 60, 260], glow: 0.3},
};
// Each stop of the summer: which land, which light, does it drive, is the back open. `views` are taken in turn, and no
// kind of view follows itself. `line` is what carries the lamps: the telegraph poles, or the chain of bulbs of the place
const STOPS = {
  morning: {land: "desert", mood: "morning", ground: {map: "sand"}, views: ["head", "dog", "behind"]},
  noon: {land: "desert", mood: "noon", drive: true, heat: 1, fly: true, dust: 0xe8c490, ground: {map: "sand"}, views: ["behind", "cab", "head", "gravel", "sky", "side", "rack", "left"]},
  field: {land: "field", mood: "field", drive: true, fly: true, dust: 0xc8a878, ground: {map: "earth"}, views: ["flowers", "head", "sky", "cab", "behind", "front34"]},
  show: {land: "field", mood: "gold", open: true, fly: true, ground: {map: "earth"}, views: ["back", "left", "rack", "head", "back2", "sky"]},
  station: {land: "station", mood: "night", fly: true, ground: {map: "sand", tint: 0xb0a090, asphalt: false, rough: 0.8}, row: -7.6, chain: {z: -6.2, high: 4.4}, views: ["leftfront", "behind", "nose", "rack", "head", "plate", "left", "rear34"]},
  storm: {land: "storm", mood: "storm", drive: true, fly: true, dust: 0xaac0e0, ground: {map: "asphalt", tint: 0xaab0b8, rough: 0.45, metal: 0.25, wet: 1}, views: ["head", "sky", "cab", "gravel", "left"]},
  fair: {land: "fair", mood: "dusk", open: true, fly: true, ground: {map: "earth", tint: 0xe8d0c4, asphalt: false}, chain: {z: -5, high: 4.8}, views: ["back", "head", "front34", "sky", "rack"]},
  hill: {land: "hill", mood: "evening", fly: true, ground: {map: "grass", tint: 0xe4ecc8, back: -12, asphalt: false}, row: -7, views: ["behind", "leftfront", "rack", "head", "sky", "front34"]},
  beach: {land: "beach", mood: "fire", power: 1, ground: {map: "beach", back: -14, asphalt: false}, row: -8, chain: {z: -3.8, high: 4.0}, views: ["fire", "left", "head", "rack", "behind", "plate"]},
  gold: {land: "desert", mood: "gold", open: true, fly: true, ground: {map: "sand", tint: 0xf0c8a0}, views: ["back", "behind", "left", "head"]},
  dawn: {land: "beach", mood: "dawn", power: 0, steam: true, ground: {map: "beach", back: -14, asphalt: false}, row: -8, chain: {z: -3.8, high: 4.0}, views: ["head", "rear34", "left"]},
};
const PLAN = [[0, "morning"], [4.9, "noon"], [22, "field"], [34, "show"], [62, "station"], [86, "storm"], [94, "fair"], [118, "hill"], [133, "beach"], [151, "gold"], [171, "dawn"]];
// The views of the van: where the camera is and where it drifts to, where it looks. In the tall shape a `side` view is turned
// towards the van's nose, so that it is seen shorter and can be larger
const VIEWS = {
  side: {eye: [-1.2, 2.0, 11], to: [1.4, 2.2, 10], aim: [0, 1.85, 0], fov: 34, tall: 0.98, side: true},
  front34: {eye: [9, 2.4, 8], to: [6.6, 2.0, 7.6], aim: [0.2, 1.75, 0], fov: 34, tall: 1.05},
  nose: {eye: [7.2, 1.3, 3.2], to: [6.2, 1.9, 4.6], aim: [1.8, 1.45, 0.1], fov: 36, tall: 1.1},
  dog: {eye: [4.6, 2.2, 4.6], to: [3.4, 2.1, 4.8], aim: [1.15, 1.85, 0.8], fov: 30, tall: 1.05, subject: [1.2, 1.9, 1.0]},
  rear34: {eye: [-10, 3.0, 6.5], to: [-8.4, 2.4, 8], aim: [-0.5, 1.8, 0], fov: 34, tall: 1.05},
  plate: {eye: [-7.6, 1.5, 1.6], to: [-6.6, 1.2, 2.8], aim: [-2.6, 1.3, 0], fov: 34, tall: 1.15, subject: [-2.65, 0.9, 0]},
  roof: {eye: [3.4, 4.6, 6.8], to: [0.6, 4.9, 7.2], aim: [-0.7, 2.85, 0], fov: 34, tall: 1.1},
  back: {eye: [-10.5, 2.6, 8], to: [-9, 2.2, 9], aim: [-1.6, 1.7, 0], fov: 34, tall: 1.05},
  back2: {eye: [-8.6, 4.2, 3.6], to: [-8.2, 2.6, 5.4], aim: [-2.4, 1.6, 0], fov: 38, tall: 1.1, subject: [-2.8, 1.6, 0]},
  fire: {eye: [-3.4, 2.0, 12], to: [-1.4, 2.4, 11], aim: [-1.8, 1.7, 0], fov: 36, tall: 1.05, side: true},
  // the van comes at us, low on the road
  head: {eye: [19, 0.6, 0.7], to: [10.5, 0.8, 0.3], aim: [0, 1.85, 0], fov: 32, tall: 1},
  // from behind, down the whole road
  behind: {eye: [-13.5, 3.6, 0.9], to: [-10.5, 2.8, 0.4], aim: [8, 1.4, 0], fov: 40, tall: 1},
  // high above, the road a ribbon through the land
  sky: {eye: [-12, 23, 11], to: [-3, 25, 9], aim: [4, 0, -3], fov: 40, tall: 1},
  // low at the front wheel, the gravel flying
  gravel: {eye: [5.2, 0.45, 3.6], to: [4.2, 0.55, 3.0], aim: [1.5, 0.9, 0.6], fov: 46, tall: 1.05, subject: [2, 0.6, 0.9]},
  // along the roof rack, over the guitar, to the horizon
  rack: {eye: [-4.2, 4.5, 1.3], to: [-3.1, 4.1, 1.0], aim: [6, 2.3, -0.2], fov: 44, tall: 1, subject: [0.3, 2.9, 0.4]},
  left: {eye: [2.5, 1.8, -9.5], to: [-1, 2.2, -10], aim: [0, 1.8, 0], fov: 36, tall: 0.98, side: true},
  leftfront: {eye: [8.4, 1.1, -6], to: [6.4, 1.9, -7], aim: [0.4, 1.75, 0], fov: 36, tall: 1},
  // from among the sunflowers of the field, which rush by before the lens
  flowers: {eye: [3.5, 3.0, -13], to: [-1, 2.9, -12.6], aim: [0, 1.6, 0], fov: 34, tall: 1, side: true},
  // behind the windscreen, nobody in the seat
  cab: {eye: [0.15, 2.08, 0.05], to: [0.35, 2.05, -0.1], aim: [6, 1.5, 0], fov: 56, tall: 1, subject: [1.8, 1.7, 0], inside: true},
};

export function buildCampervan({renderer, song, random}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.3, 900);
  const size = renderer.getSize(new THREE.Vector2());
  camera.aspect = size.x / size.y;
  camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stuff = buildStuff(), sky = buildSky(), lens = buildLens(renderer, scene, camera);
  // the events' order is drawn first, so that no change to the scenery moves them
  const names = ["stage", "sunroad", "heat"];
  for (let n = 2; n > 0; n -= 1) { const k = Math.floor(random() * (n + 1)); [names[n], names[k]] = [names[k], names[n]]; }

  // the light of each mood mirrored in paint and glass, made once
  const skyScene = new THREE.Scene(), maker = new THREE.PMREMGenerator(renderer), mirrors = {};
  skyScene.add(sky.dome);
  for (const [name, mood] of Object.entries(MOODS)) { sky.set(mood.sky); mirrors[name] = maker.fromScene(skyScene, 0, 0.1, 500).texture; }
  scene.add(sky.dome);
  scene.fog = new THREE.Fog(0x000000, 60, 300);

  const van = buildVan(stuff, {random});
  scene.add(van.group);
  const cab = buildCab(stuff, scene);
  const ground = buildGround(stuff, scene), places = buildPlaces(stuff, scene, random);
  const poles = buildPoles(stuff, scene), chain = buildChain(stuff, scene), fans = buildFans(scene);
  // in bunches of three with room between them, so that they never stand as a fence
  const row = buildFlowers(scene, random, Array.from({length: 33}, (_, n) => ({x: Math.floor(n / 3) * 4.1 + (n % 3) * 0.55 + random() * 0.3, z: random() * 0.9, tall: 0.75 + (n % 3 === 1 ? 0.4 : 0) + random() * 0.25, size: 0.95 + random() * 0.3, band: (n * 11) % 64})), 17);
  const events = {stage: buildStage(stuff, scene, random), sunroad: buildSunroad(stuff, scene, random), heat: buildHeat(stuff, scene, random)};
  // what lies on the ground of the parked places
  buildDressing(stuff, places.station.group, random, {straw: 0x8a8a54, count: 700, pools: [[0, -3.4, 5.5, 0xffd8a0], [4.7, -1.6, 3, 0xffc070], [2.6, 1.4, 3, 0xfff0d0], [-8, 3, 3.6, 0x70a0ff], [9, 4, 3.6, 0xff9060], [-12, -5, 4, 0xffb060], [12, -6, 4, 0x80b0ff]]});
  buildDressing(stuff, places.fair.group, random, {straw: 0xd8b458, count: 1100, pools: [[-7, -2, 3.4, 0xff6a4a], [6, -2.6, 3.6, 0xffc040], [2, 4, 3, 0x40c8d0], [-3, -4, 3, 0xff5aa0], [-5, 2.4, 2.6, 0xffb060]]});
  buildDressing(stuff, places.hill.group, random, {straw: 0x9aa044, count: 1400, pools: [[3.6, 0.6, 3, 0xfff0d0], [-4, 0.6, 3.4, 0xffa850], [0, 3.6, 3.6, 0x8090ff]]});
  buildDressing(stuff, places.beach.group, random, {straw: 0xb8a468, count: 280, shells: 340, pools: [[-5, 0.6, 4.6, 0xff7a20], [3.8, 0.4, 2.8, 0xfff0d0], [0, -2.6, 4, 0x6080d0]]});
  const dust = buildPuffs(scene, 90), steam = buildPuffs(scene, 30);

  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 60});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  const hemi = new THREE.HemisphereLight();
  // the van's own lamps and the fire: they light the night places
  const warm = new THREE.PointLight(0xffa850, 0, 14, 1.6), head = new THREE.PointLight(0xfff0c8, 0, 16, 1.6);
  scene.add(sun, sun.target, hemi, warm, head);

  // ---------- the plan ----------
  const pulse = song.buildPulse().map((one) => one.t);
  const nearBeat = (t) => (t <= 0 ? 0 : pulse.reduce((best, beat) => (Math.abs(beat - t) < Math.abs(best - t) ? beat : best), pulse[0]));
  const BEATS = 32;
  const meanOver = (from, to) => { let sum = 0, count = 0; for (let t = from; t < to; t += 0.25) { sum += song.read(song.intensity, t); count += 1; } return sum / count; };
  const spans = song.findExtremeSpans(0.9), first = spans[0].from, last = spans.at(-1).to;
  const windows = names.map((name, third) => {
    const low = Math.max(28, first + ((last - first) * third) / 3), high = Math.min(song.seconds - 8, first + ((last - first) * (third + 1)) / 3);
    let best = null;
    for (let n = 0; n + BEATS < pulse.length; n += 4) {
      const from = pulse[n], to = pulse[n + BEATS];
      if (from < low || to > high) continue;
      const loud = meanOver(from, to);
      if (!best || loud > best.loud) best = {name, from, to, loud};
    }
    return best;
  }).filter(Boolean);
  // the stops between the events, cut on beats; a stop too short to be seen is given to its neighbour
  const cuts = PLAN.map(([t, stop]) => ({from: nearBeat(t), stop}));
  const parts = [];
  cuts.forEach((cut, n) => {
    let from = cut.from;
    const end = cuts[n + 1]?.from ?? song.seconds;
    for (const window of windows) {
      if (window.to <= from || window.from >= end) continue;
      if (window.from - from > 2.4) parts.push({from, to: window.from, stop: cut.stop});
      from = window.to;
    }
    if (end - from > 2.4) parts.push({from, to: end, stop: cut.stop});
  });
  for (const window of windows) parts.push({from: window.from, to: window.to, event: window.name});
  parts.sort((one, two) => one.from - two.from);
  parts.forEach((one, n) => { one.to = parts[n + 1]?.from ?? song.seconds + 1; });

  const strikes = song.pickHits(song.kicks, 2.2, 0.45);
  // the one great lightning of the storm: the strongest hit near its middle
  const storm = parts.find((one) => one.stop === "storm");
  const great = storm && strikes.filter((hit) => hit.t > storm.from + (storm.to - storm.from) * 0.4 && hit.t < storm.to - 1.4).reduce((best, hit) => (!best || hit.s > best.s ? hit : best), null);
  const rolled = (t) => song.read(song.travelled, t) * 9;
  const beatAt = (t) => {
    let n = 0;
    while (n + 1 < pulse.length && pulse[n + 1] <= t) n += 1;
    return n + clamp((t - pulse[n]) / ((pulse[n + 1] ?? pulse[n] + 0.37) - pulse[n]));
  };
  const state = {view: "", subject: V(), event: false, eye: V()};

  const light = (name, at) => {
    const mood = MOODS[name];
    sky.set(mood.sky);
    scene.environment = mirrors[name];
    sun.color.set(mood.sun[0]);
    sun.intensity = mood.sun[1];
    sun.position.set(...mood.sun[2]).normalize().multiplyScalar(24).add(at);
    sun.target.position.copy(at);
    hemi.color.set(mood.hemi[0]);
    hemi.groundColor.set(mood.hemi[1]);
    hemi.intensity = mood.hemi[2];
    scene.fog.color.set(mood.fog[0]);
    scene.fog.near = mood.fog[1];
    scene.fog.far = mood.fog[2];
    return mood;
  };

  // which view a stop has at a beat: a fast flight round the van where it begins, then its views in turn, eight beats each
  const viewAt = (part, stop, count) => {
    const since = count - beatAt(part.from), flight = stop.fly ? 4 : 0;
    if (since < flight) return {key: "fly", share: clamp(since / flight)};
    const length = Math.max(1, Math.round((beatAt(Math.min(part.to, song.seconds)) - beatAt(part.from) - flight) / 8));
    const index = Math.min(length - 1, Math.floor((since - flight) / 8));
    return {key: stop.views[index % stop.views.length], share: clamp((since - flight - index * 8) / 8)};
  };

  return {
    draw(t, now) {
      const part = parts.findLast((one) => one.from <= t) ?? parts[0];
      const bands = now.bands, kick = now.kick, count = beatAt(t);
      const stop = part.event ? null : STOPS[part.stop];
      const tall = lens.isTall;
      for (const place of Object.values(places)) place.group.visible = false;
      for (const event of Object.values(events)) event.group.visible = false;
      dust.hide();
      steam.hide();
      warm.intensity = head.intensity = 0;
      warm.distance = 14;
      for (const mesh of [ground.ground, ground.road]) mesh.material.emissive.set(0x000000);
      sky.uniforms.wet.value = 0;
      sky.uniforms.flash.value = 0;
      sky.uniforms.time.value = t;
      van.group.position.set(0, 0, 0);
      van.group.quaternion.identity();
      van.group.visible = true;
      cab.group.visible = fans.mesh.visible = chain.group.visible = poles.group.visible = row.group.visible = false;

      let eye, aim, fov, glow, heat = 0, open = 0, moving, way, hop = 0;
      if (stop) {
        const place = places[stop.land];
        place.group.visible = true;
        const mood = light(stop.mood, V());
        glow = mood.glow;
        moving = Boolean(stop.drive);
        way = moving ? rolled(t) : rolled(part.from);
        ground.ground.visible = true;
        ground.set(stop.ground, way);
        const lamps = ["night", "dusk", "evening", "fire"].includes(stop.mood) ? 0.5 : 0;
        const {key, share} = viewAt(part, stop, count);
        // seen from the far side, the lamps go to the other side of the road: they never stand before the lens
        const flip = ["left", "leftfront", "flowers"].includes(key);
        if (stop.chain) { chain.group.visible = true; chain.update(bands, kick, {z: flip ? -stop.chain.z : stop.chain.z, high: stop.chain.high}); }
        else { poles.group.visible = true; poles.group.position.z = flip ? 13 : 0; poles.update(t, way, bands, now.wave, {beat: kick, night: lamps}); }
        // the row of sunflowers would stand before the lens in the views from the far side and along the road
        row.group.visible = !["head", "left", "leftfront", "flowers"].includes(key) || stop.land !== "desert";
        row.group.position.z = stop.row ?? -5;
        row.update(t, way, bands, {beat: kick, sunWay: mood.sky.sunWay, span: 11 * 4.1});
        let strike = {which: -1, value: 0};
        if (stop.land === "storm") {
          const n = strikes.findLastIndex((hit) => hit.t <= t);
          if (n >= 0) strike = {which: n % 3, value: Math.exp(-(t - strikes[n].t) * 5)};
          sky.uniforms.flash.value = strike.value * (0.6 + 0.4 * Math.sin(t * 40));
          sun.intensity += strike.value * 2.5;
          // the great one: the whole land stands white and blue
          const flash = great && t >= great.t ? Math.exp(-(t - great.t) * 2.6) * (0.75 + 0.25 * Math.cos((t - great.t) * 38)) : 0;
          if (flash > 0.01) {
            strike = {which: 1, value: Math.max(strike.value, flash)};
            sky.uniforms.flash.value = 1.7 * flash;
            hemi.color.lerp(new THREE.Color(0xc0d8ff), flash);
            hemi.groundColor.lerp(new THREE.Color(0x7890d0), flash);
            hemi.intensity += 2.6 * flash;
            // wet asphalt mirrors and takes no light from the sky, so the land itself lights up
            for (const mesh of [ground.ground, ground.road]) mesh.material.emissive.set(0x6a86c4).multiplyScalar(0.8 * flash);
            sun.color.lerp(new THREE.Color(0xd8e8ff), flash);
            sun.intensity += 7 * flash;
            // from high up only while it is bright, or the low sun would leave a patch on the wet road
            sun.position.lerp(V(-6, 22, -8), flash);
            scene.fog.color.lerp(new THREE.Color(0xa8c0f0), flash);
            scene.fog.far += 500 * flash;
          }
        }
        place.update({t, way, beat: kick, bands, mood: mood.sky, strike, loud: now.intensity, power: stop.power ?? 1, wind: now.intensity});
        if (stop.open) open = smooth(part.from + 0.1, part.from + 1.5, t) * (1 - smooth(part.to - 1.1, part.to - 0.1, t));
        // it hops once in eight beats while it drives in a loud part
        if (moving && now.intensity > 0.6 && Math.floor(count) % 8 === 4) hop = Math.sin((count % 1) * Math.PI) * 0.3;
        van.group.position.y = hop;

        state.subject.set(0, 1.6, 0);
        if (key === "fly") {
          // round the van, rising
          const a = 2.6 - share * 3.8;
          eye = V(Math.cos(a) * 10.5, 0.9 + share * 2.6, Math.sin(a) * 9.5);
          aim = V(0, 1.8, 0);
          fov = tall ? 48 : 38;
        } else {
          const view = VIEWS[key];
          aim = V(...view.aim);
          eye = V(...view.eye).lerp(V(...view.to), share);
          fov = view.fov;
          // the flowers of the field are tall: elsewhere that view is the plain one from the left
          if (tall && !view.inside) {
            const offset = eye.clone().sub(aim);
            if (view.side) { offset.x += Math.abs(offset.z) * 0.55; offset.z *= 0.83; }
            offset.multiplyScalar(view.tall);
            if (key !== "sky" && key !== "rack" && key !== "flowers") offset.y *= 0.75;
            eye.copy(aim).add(offset);
            eye.y = Math.max(eye.y, 0.62);
            fov += key === "sky" || key === "behind" ? 9 : 6;
            aim.y += 0.25;
          }
          if (tall && view.inside) fov = 72;
          if (view.subject) state.subject.set(...view.subject);
          if (view.inside) {
            van.group.visible = false;
            cab.group.visible = true;
            cab.group.position.y = kick * 0.025 + Math.sin(way * 2.6) * 0.008;
            cab.group.scale.z = tall ? 0.6 : 1;
            cab.update(t, 0.45 + now.intensity * 0.55, kick);
          }
        }
        eye.x += Math.sin(t * 9.1) * kick * 0.025;
        eye.y += kick * 0.04;
        state.view = `${part.stop}:${key}`;
        state.event = false;
        heat = stop.heat ?? 0;
        if (stop.land === "station") { warm.intensity = 20; warm.position.set(0, 4.1, -3.6); warm.color.set(0xffe0b0); }
        if (stop.land === "beach" && stop.power) { warm.intensity = 22 + kick * 16 + Math.sin(t * 11) * 2; warm.position.set(-4.6, 1.3, 1.2); warm.color.set(0xff8a30); }
        if (open > 0.3) { warm.intensity = 9 * open + kick * 6; warm.position.set(-4, 2.4, 0.6); warm.color.set(0xffb060); }
        if (["night", "fire", "storm", "evening", "dusk"].includes(stop.mood)) { head.intensity = stop.mood === "storm" ? 3 + kick * 2 : 7 + kick * 4; head.position.set(3.8, 1.1, 0.2); }
        if (moving && key !== "cab") {
          dust.set((n) => {
            const life = (way * 0.16 + n * 0.0813) % 1, stone = n % 5 === 0 || key === "gravel", side = n % 2 ? 0.95 : -0.95;
            const from = n % 3 ? -1.9 : 1.6;
            return {x: from - life * (stone ? 3 : 6), y: stone ? 0.1 + Math.sin(life * Math.PI) * (0.25 + (n % 7) * 0.13) : 0.15 + life * 0.9, z: side + Math.sin(n * 7.3) * 0.25 * (1 + life * 2),
              size: stone ? 0.05 + (n % 4) * 0.02 : 0.3 + life * 1.3, alpha: stone ? 0.95 * (1 - life * life) : 0.3 * (1 - life) * (0.5 + now.intensity), colour: stone ? 0x6a5444 : stop.dust};
          });
          if (stop.land === "storm") { fans.mesh.visible = true; fans.set(t, kick); }
        }
        if (stop.steam) steam.set((n) => {
          const life = (t * 0.3 + n / 30) % 1;
          return {x: 2.45 + Math.sin(n * 5) * 0.3 + life * 0.5, y: 1.55 + life * 1.7, z: Math.sin(n * 3.1) * 0.45, size: 0.18 + life * 0.8, alpha: 0.3 * Math.sin(Math.PI * life), colour: 0xf8e8e4};
        });
      } else {
        const event = events[part.event];
        event.group.visible = true;
        const u = t - part.from, long = part.to - part.from;
        const bar = (long / BEATS) * 4;
        way = rolled(t);
        light(part.event === "stage" ? "night" : "gold", V());
        const got = event.draw(u, long, {t, bar, beat: kick, phase: count % 1, bands, travel: way, isTall: tall});
        ground.ground.visible = part.event === "stage" || Boolean(got.ground);
        ground.road.visible = false;
        if (part.event === "stage") {
          ground.set({map: "sand", tint: 0x8a7a88, asphalt: false}, 0);
          warm.intensity = 55 + kick * 40;
          warm.distance = 45;
          warm.position.set(0, 7.5, -2.5);
          warm.color.setHSL((Math.floor(count) % 4) * 0.23, 0.75, 0.66);
          sun.intensity = 2.1;
          sun.position.set(6, 12, 18);
          hemi.intensity = 1.7;
          glow = 0.36;
          open = smooth(0.1, 1.0, u) * (1 - smooth(long - 0.8, long - 0.1, u));
        }
        if (part.event === "sunroad") {
          ground.set({map: "sand", tint: 0xf0c8a0, asphalt: false}, 0);
          // the day turns to a night of stars on the way down
          const night = got.night;
          for (const key of ["top", "mid", "low", "cloudColour"]) sky.uniforms[key].value.set(MOODS.gold.sky[key]).lerp(new THREE.Color(MOODS.night.sky[key]), night);
          sky.uniforms.stars.value = night * 1.6;
          sky.uniforms.sunSize.value = 0;
          sky.uniforms.sunColour.value.multiplyScalar(0.4 * (1 - night));
          sky.uniforms.cloud.value = 0.25 * (1 - night);
          sun.intensity = mix(2.6, 1.8, night);
          sun.color.set(0xffaa48).lerp(new THREE.Color(0xa8c0ff), night);
          sun.position.set(mix(10, -4, night), 9, 8).add(got.van.at);
          sun.target.position.copy(got.van.at);
          // lit from the clouds below
          hemi.groundColor.set(0xff8830);
          hemi.intensity = 1.1;
          scene.environment = night > 0.5 ? mirrors.night : mirrors.gold;
          scene.fog.near = 200;
          scene.fog.far = 700;
          glow = 0.22;
        }
        if (part.event === "heat") {
          sky.uniforms.wet.value = 1;
          sun.intensity = 2.4;
          sun.target.position.copy(got.van.at);
          sun.position.set(-7, 10, 9).add(got.van.at);
          hemi.intensity = 1.1;
          glow = 0.3;
        }
        van.group.position.copy(got.van.at);
        van.group.quaternion.copy(got.van.turn);
        moving = part.event !== "stage";
        ({eye, aim, fov} = got);
        if (tall) fov += 8;
        state.view = got.view;
        state.subject.set(0, 1.6, 0);
        state.event = true;
      }
      sky.dome.position.copy(eye);
      van.pose({t, open, travel: moving ? way : 0, beat: kick,
        bounce: kick * (moving ? 0.06 : 0.035) + (moving ? Math.sin(way * 2.6) * 0.012 : 0),
        pitch: kick * (moving ? 0.016 : 0.006) - now.snare * 0.01,
        roll: (moving ? Math.sin(t * 1.9) * 0.018 : 0) + now.snare * (Math.floor(count) % 2 ? 0.022 : -0.022),
        wind: moving ? 0.45 + now.intensity * 0.55 : 0.06 + kick * 0.2});
      van.lampGlass.emissiveIntensity = head.intensity > 0 ? 0.55 + kick * 0.35 : 0.15 + kick * 0.3;
      van.tail.emissiveIntensity = 0.25 + kick * 1.2;
      van.group.updateMatrixWorld();
      state.subject.applyMatrix4(van.group.matrixWorld);
      camera.position.copy(eye);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.lookAt(aim);
      camera.updateMatrixWorld();
      state.eye.copy(eye);
      lens.render(t, {glow, heat, line: 0.56});
    },
    facts() {
      return {seconds: song.seconds, great: great && +great.t.toFixed(2), events: windows.map(({name, from, to}) => ({name, from: +from.toFixed(2), to: +to.toFixed(2)})),
        parts: parts.map((one) => `${one.from.toFixed(1)} ${one.event ?? one.stop}`)};
    },
    check(t) {
      this.draw(t, song.at(t));
      scene.updateMatrixWorld();
      const solid = [];
      scene.traverseVisible((one) => {
        if (one.isMesh && !one.isInstancedMesh && one !== sky.dome && !one.material.transparent && !one.material.isShaderMaterial && one.geometry.attributes.position.count < 20000) solid.push(one);
      });
      const ray = new THREE.Raycaster();
      let near = 99;
      for (const [x, y] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
        ray.setFromCamera(new THREE.Vector2(x, y), camera);
        const hit = ray.intersectObjects(solid, false)[0];
        if (hit) near = Math.min(near, hit.distance);
      }
      const at = state.subject.clone().project(camera);
      const seen = Math.abs(at.x) < 0.95 && Math.abs(at.y) < 0.95 && at.z < 1 ? 1 : 0;
      const under = Math.max(0, 0.3 - state.eye.y, state.event ? 0 : -van.group.position.y);
      return {t, view: state.view, near, seen, under};
    },
  };
}
