// Stand Like Mountains: a range of mountains that are giants of rock. They sleep as plain mountains with woods, falls and villages, rise to their
// feet in each chorus, stand shoulder to shoulder and hold the sky. The stone columns in the sea and the lamps of the villages are the
// equalizers, the veins of the rock fill with gold, and every strong beat is a step that sends rings through the land.
// Three extreme events in the loudest parts, in an order chance picks: `rise` twelve mountains push up out of a still sea, `sky` the cloud
// cover sinks like a roof of stone and they catch it and push it up until it breaks, `one` they step into one another into one mountain higher
// than the air, and the eye climbs it to one lamp at its top.
import * as THREE from "three";
import {buildStage, buildSparks} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildGiant, buildGiantShape, buildMassif} from "../kit/mountains-rock.js";
import {AIR, NOISE, air, airy, buildRockMaterial, rock} from "../kit/mountains-stone.js";
import {RINGS, SEA_LEVEL, buildBasalt, buildFallMaterial, buildLand, buildPillars, buildSea, buildSky, land, landHigh, sky, water} from "../kit/mountains-world.js";
import {boulderShape, buildCarried, buildEagle, buildFlock, buildGlow, buildHandStones, buildKite, buildLamps, buildLighthouse, buildNameCliff, buildPuffs, buildRoad,
  buildScree, buildSlopeWoods, buildTent, buildViaduct, buildVillage, buildWoods, goatShape, pineShape} from "../kit/mountains-life.js";

const EVENT_LONGEST = 12.6, EVENT_SHORTEST = 9;
// The twelve that come out of the sea: in which direction from the eye, how far, how large, when in the event each starts, its shape, and
// whether it throws its arms out to its neighbours. The nearest is far larger than the frame; three lock arms; the others stand far off.
const RISING = [
  {angle: -0.36, far: 150, size: 1.25, start: -0.06, shape: 1, reach: [0, 1]},
  {angle: -0.07, far: 150, size: 1.3, start: 0.0, shape: 1, reach: [1, 1]},
  {angle: 0.22, far: 150, size: 1.22, start: 0.07, shape: 1, reach: [1, 0]},
  {angle: 0.95, far: 116, size: 1.85, start: 0.3, shape: 0, reach: [0, 0]},
  {angle: 0.52, far: 260, size: 1.5, start: 0.22, shape: 2, reach: [0, 0]},
  {angle: -0.8, far: 235, size: 1.15, start: 0.27, shape: 2, reach: [0, 0]},
  {angle: 0.72, far: 190, size: 0.95, start: 0.3, shape: 2, reach: [0, 0]},
  {angle: -0.55, far: 340, size: 1.75, start: 0.33, shape: 2, reach: [0, 0]},
  {angle: 1.42, far: 140, size: 1.15, start: 0.4, shape: 1, reach: [0, 0]},
  {angle: 1.8, far: 215, size: 1.3, start: 0.44, shape: 2, reach: [0, 0]},
  {angle: -1.2, far: 160, size: 1.1, start: 0.48, shape: 2, reach: [0, 0]},
  {angle: 2.6, far: 180, size: 1.2, start: 0.52, shape: 2, reach: [0, 0]},
];
// Which arms of the five lie over a neighbour's shoulders: the middle one both, its two neighbours the outer one
const REACH = [[1, 1], [1, 0], [0, 1], [0, 0], [0, 0]];
const PEAK = {x: 0, y: 133, z: -9};                  // the point of the one mountain
// Where the guests are seen close
const TENT = {x: -41, z: 42}, ROCK = {x: -66, z: 28};
const NAME = {x: -13, z: 40};
// The five that stand side by side: where, how large, how they are turned standing and sleeping, and which shape
const LINE = [
  {x: 0, z: -4, size: 1, yaw: 0, sleep: 0.95, shape: 0},
  {x: -46, z: -14, size: 0.9, yaw: 0.32, sleep: -0.6, shape: 1},
  {x: 46, z: -15, size: 0.93, yaw: -0.3, sleep: 0.7, shape: 1},
  {x: -84, z: -42, size: 0.82, yaw: 0.5, sleep: -0.3, shape: 2},
  {x: 88, z: -44, size: 0.84, yaw: -0.55, sleep: -1.1, shape: 2},
];

// Every world: its sky, its air, its light and what its rock and ground look like
const MOODS = {
  // one strong low sun from the side under broken cloud
  coast: {skyTop: 0x2b5088, skyLow: 0xf0c49a, cloudLit: 0xfff0d8, cloudShade: 0x3c4466, cover: 0.52, sunDir: [0.93, 0.24, 0.28], sun: 0xffc888, sunPower: 6,
    hemiSky: 0x86a8e8, hemiGround: 0x3a3228, hemi: 0.95, air: 0x7a8cb4, airSun: 0xffd4a4, density: 0.0012, mist: 0.24, mistColour: 0xc4bcc0,
    rockDark: 0x333844, rockWarm: 0x6e5c4a, rockPale: 0xaaa092, lichen: 0x4e5e28, snow: 0xfff4e8, snowLine: 23,snowAmount: 1, greens: 1, rim: 0xdce8ff,
    grass: 0x3c4a28, soil: 0x55483a, dry: 0, landSnow: 0.12, sea: true, deep: 0x123044, seaGlow: 0x1b4a5a, rough: 0.75, trees: true, stars: 0, aurora: 0, moon: 0},
  gold: {skyTop: 0x2c4c88, skyLow: 0xffc070, cloudLit: 0xffe6a8, cloudShade: 0x5c4868, cover: 0.48, sunDir: [-0.72, 0.34, 0.52], sun: 0xffcc7c, sunPower: 4.3,
    hemiSky: 0x8cacec, hemiGround: 0x4a3424, hemi: 1.15, air: 0x9a8ca8, airSun: 0xffcc84, density: 0.0019, mist: 0.4, mistColour: 0xe4bc98,
    rockDark: 0x3a3038, rockWarm: 0x7a5a40, rockPale: 0xb09a7c, lichen: 0x5a5a24, snow: 0xfff0da, snowLine: 24, snowAmount: 0.85, greens: 1, rim: 0xffb860,
    grass: 0x55581f, soil: 0x70502f, dry: 0, landSnow: 0, sea: true, deep: 0x17304a, seaGlow: 0x5a4a28, rough: 0.55, trees: true, stars: 0, aurora: 0, moon: 0},
  dry: {skyTop: 0x35557e, skyLow: 0xd8c4a0, cloudLit: 0xf6e8cc, cloudShade: 0x6a6470, cover: 0.34, sunDir: [0.72, 0.42, 0.5], sun: 0xffe2b0, sunPower: 3.2,
    hemiSky: 0x9fb6da, hemiGround: 0x60482e, hemi: 1, air: 0xb4a596, airSun: 0xf0d8ac, density: 0.0022, mist: 0.2, mistColour: 0xd8c8a8,
    rockDark: 0x3c3434, rockWarm: 0x8a6448, rockPale: 0xc0a888, lichen: 0x5c5a30, snow: 0xf4ecdc, snowLine: 31, snowAmount: 0.6, greens: 0.5, rim: 0xf0cc90,
    grass: 0x8a7248, soil: 0x9a7a54, dry: 1, landSnow: 0, sea: false, deep: 0x123044, seaGlow: 0x000000, rough: 0.5, trees: true, stars: 0, aurora: 0, moon: 0},
  ash: {skyTop: 0x1f2c48, skyLow: 0x8c7488, cloudLit: 0xbca8b4, cloudShade: 0x2e2a40, cover: 0.68, sunDir: [-0.86, 0.32, 0.38], sun: 0xffc0a0, sunPower: 3.3,
    hemiSky: 0x8c94c4, hemiGround: 0x3c3038, hemi: 0.95, air: 0x665e7a, airSun: 0xd0a090, density: 0.0019, mist: 0.42, mistColour: 0x9c90a4,
    rockDark: 0x2a2830, rockWarm: 0x4e4448, rockPale: 0x8c8288, lichen: 0x45423c, snow: 0xc6bec6, snowLine: 27, snowAmount: 0.5, greens: 0.15, rim: 0xc8a8c8,
    grass: 0x56504e, soil: 0x706664, dry: 0.45, landSnow: 0.25, sea: false, deep: 0x1a2030, seaGlow: 0x000000, rough: 0.5, trees: false, stars: 0, aurora: 0, moon: 0},
  moon: {skyTop: 0x0c1c44, skyLow: 0x33608a, cloudLit: 0x9fc0e4, cloudShade: 0x16284a, cover: 0.32, sunDir: [-0.5, 0.52, 0.6], sun: 0xb4d0ff, sunPower: 2.5,
    hemiSky: 0x5c86c8, hemiGround: 0x243044, hemi: 1.35, air: 0x2c4a74, airSun: 0x5c84b4, density: 0.0025, mist: 0.5, mistColour: 0x5c80ac,
    rockDark: 0x26304a, rockWarm: 0x454c66, rockPale: 0x7c8cac, lichen: 0x2c4438, snow: 0xdcecff, snowLine: 12, snowAmount: 1, greens: 0.4, rim: 0x7cc0ff,
    grass: 0x2c4440, soil: 0x3c465c, dry: 0, landSnow: 1, sea: true, deep: 0x0c2440, seaGlow: 0x14685a, rough: 0.55, trees: true, stars: 1, aurora: 1, moon: 1},
  dawn: {skyTop: 0x33386c, skyLow: 0xf08c6c, cloudLit: 0xffb494, cloudShade: 0x5c365c, cover: 0.45, sunDir: [0.8, 0.24, 0.5], sun: 0xffa882, sunPower: 3.2,
    hemiSky: 0x8c94d8, hemiGround: 0x46303a, hemi: 1.2, air: 0x8a648c, airSun: 0xffa480, density: 0.0023, mist: 0.45, mistColour: 0xc08c9c,
    rockDark: 0x40303a, rockWarm: 0x7c4c40, rockPale: 0xb08a7c, lichen: 0x4c4a2e, snow: 0xffdcd0, snowLine: 26, snowAmount: 0.7, greens: 0.55, rim: 0xff9a70,
    grass: 0x55462c, soil: 0x684234, dry: 0, landSnow: 0, sea: true, deep: 0x2a2248, seaGlow: 0x582c34, rough: 0.45, trees: true, stars: 0.25, aurora: 0, moon: 0},
};

export function buildMountains({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const tallShape = renderer.domElement.height > renderer.domElement.width;
  const stage = buildStage(renderer, {fov: 40, glow: 0.5, glowRadius: 0.6, glowFrom: 0.85, tallWider: 1.5, contrast: 0.25});
  const {scene, camera} = stage;
  camera.near = 0.5;
  camera.far = 2000;
  const pulse = song.buildPulse();
  const beatNear = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const end = song.seconds;

  // ---------- the plan of the whole song ----------
  // The start of the song's part nearest to a second of this song's shape
  const partAt = (second) => song.parts.reduce((best, part) => (Math.abs(part.t - second) < Math.abs(best - second) ? part.t : best), 0);
  const marks = {storm: partAt(16.8), stones: partAt(29.1), ash: partAt(41.3), drop: partAt(49.9), chorus: partAt(57.5), moon: partAt(73.8), valley: partAt(94.1), red: partAt(110.9),
    long: partAt(118.5), last: partAt(175.5)};
  let spans = [];
  for (const share of [0.9, 0.85, 0.8, 0.7]) {
    spans = song.findExtremeSpans(share).filter((span) => span.to - span.from >= EVENT_SHORTEST);
    if (spans.reduce((sum, span) => sum + Math.floor((span.to - span.from) / EVENT_SHORTEST), 0) >= 3) break;
  }
  const names = ["rise", "sky", "one"];
  for (let n = names.length - 1; n > 0; n -= 1) {
    const other = Math.floor(random() * (n + 1));
    [names[n], names[other]] = [names[other], names[n]];
  }
  // One event in the first loud part, two in the long one, each ending with room for the chorus beside it
  const slots = [];
  const long = spans.reduce((best, span) => (span.to - span.from > best.to - best.from ? span : best), spans[0]);
  for (const span of spans) {
    const length = span.to - span.from;
    if (span === long && length >= 3 * EVENT_SHORTEST) {
      const each = Math.min(EVENT_LONGEST, length / 2.6);
      slots.push([span.from + length * 0.2, each], [span.from + length * 0.66, each]);
    } else {
      const each = Math.min(EVENT_LONGEST, length - 3);
      if (each >= EVENT_SHORTEST) slots.push([span.to - each, each]);
    }
  }
  slots.sort((a, b) => a[0] - b[0]);
  const events = slots.slice(0, 3).map(([from, length], n) => {
    const start = beatNear(from);
    return {name: names[n], from: start, to: Math.min(beatNear(from + length), marks.last)};
  });
  const eventAt = (t) => events.find((event) => t >= event.from && t < event.to) ?? null;

  const moodAt = (t) => {
    if (t < marks.stones) return "coast";
    if (t < marks.ash) return "dry";
    if (t < marks.drop) return "ash";
    if (t < marks.chorus - 2) return "coast";
    if (t < marks.moon) return "gold";
    if (t < marks.valley) return "moon";
    if (t < marks.red) return "ash";
    if (t < marks.long) return "dawn";
    if (t >= marks.last) return "coast";
    const second = events.filter((event) => event.from >= marks.long);
    if (second.length > 1 && t >= second[1].to) return "dawn";
    if (second.length && t >= second[0].to) return "moon";
    return "gold";
  };

  // The views, one after another on the beat
  const shots = [];
  const addShots = (from, to, views, each = 4.4) => {
    if (to - from < 0.5) return;
    const count = Math.max(1, Math.round((to - from) / each));
    const marksList = Array.from({length: count + 1}, (_, n) => (n === 0 ? from : n === count ? to : beatNear(from + (to - from) * n / count)));
    for (let n = 0; n < count; n += 1) shots.push({from: marksList[n], to: marksList[n + 1], view: views[n % views.length]});
  };
  const addBetween = (from, to, views, each) => {       // leaves the events free
    let at = from, turn = 0;
    for (const event of events) {
      if (event.to <= at || event.from >= to) continue;
      const count = Math.max(1, Math.round((event.from - at) / each));
      addShots(at, event.from, [...views.slice(turn), ...views.slice(0, turn)], each);
      turn = (turn + count) % views.length;
      const cuts = event.name === "sky" ? [["skyUp", 0, 0.36], ["skyHand", 0.36, 0.67], ["skyBreak", 0.67, 1]] : [[event.name, 0, 1]];
      for (const [view, a, b] of cuts) shots.push({from: event.from + (event.to - event.from) * a, to: event.from + (event.to - event.from) * b, view});
      at = event.to;
    }
    addShots(at, to, [...views.slice(turn), ...views.slice(0, turn)], each);
  };
  addShots(0, marks.storm, ["sea", "village", "foot", "low"], 4.2);
  addShots(marks.storm, marks.stones, ["cloud", "village", "shoulder"], 4.1);
  addShots(marks.stones, marks.ash, ["stone", "round", "low"], 4.1);
  addShots(marks.ash, marks.drop, ["foot", "round"], 4.3);
  addShots(marks.drop, marks.chorus - 2, ["hand"], 9);
  addBetween(marks.chorus - 2, marks.moon, ["low", "foot", "sea"], 4);
  addShots(marks.moon, marks.valley, ["foot", "sea", "shoulder", "village", "cloud"], 4);
  addShots(marks.valley, marks.red, ["round", "village", "stone", "foot"], 4.2);
  addShots(marks.red, marks.long, ["low", "shoulder"], 3.9);
  addBetween(marks.long, marks.last, ["low", "foot", "shoulder", "sea", "cloud", "round", "village"], 3.9);
  addShots(marks.last, end + 1, ["last"], 20);
  shots.sort((a, b) => a.from - b.from);

  // A view that has to stand at a certain time takes its place among the others; an event is never touched
  const override = (from, to, view) => {
    if (to - from < 2 || events.some((event) => event.from < to && event.to > from)) return;
    for (const shot of shots) {                           // a rest too short to be a view of its own goes into the new one
      if (events.some((event) => event.from === shot.from)) continue;
      if (shot.from < from && shot.to > from && from - shot.from < 1.6) from = shot.from;
      if (shot.from < to && shot.to > to && shot.to - to < 1.6) to = shot.to;
    }
    const kept = shots.flatMap((shot) => {
      if (shot.to <= from || shot.from >= to) return [shot];
      return [...(shot.from < from ? [{...shot, to: from}] : []), ...(shot.to > to ? [{...shot, from: to}] : [])];
    });
    shots.length = 0;
    shots.push(...kept, {from, to, view});
    shots.sort((a, b) => a.from - b.from);
  };
  const before = (from, to) => Math.min(to, ...events.filter((event) => event.from > from).map((event) => event.from));
  override(beatNear(marks.chorus - 2.4), before(marks.chorus - 2.4, beatNear(marks.chorus + 4)), "wake");
  override(marks.long, before(marks.long - 0.5, beatNear(marks.long + 7.6)), "wake");
  override(beatNear(marks.moon + 8), beatNear(marks.moon + 12.4), "goats");
  override(beatNear(marks.valley + 4), beatNear(marks.valley + 8.4), "tent");
  override(beatNear(marks.red + 1.5), beatNear(marks.red + 5.9), "eagle");

  // How far they have risen: asleep, up in the first chorus, down again, up for the long loud part, gone at the hard end
  const riseSpan = (t, late = 0) => (t >= marks.long - 0.3 ? [marks.long - 0.3 + late, marks.long + 7.5 + late] : [marks.chorus - 2.4 + late * 0.6, marks.chorus + 3 + late * 0.6]);
  const upAt = (t, late = 0) => {
    if (t >= marks.last) return 0;
    if (t >= marks.moon && t < marks.long - 0.3) return 1 - smooth(marks.moon + late * 0.6, marks.moon + 7 + late, t);
    const [from, to] = riseSpan(t, late);
    const share = clamp((t - from) / (to - from));
    const risen = mix(share, smooth(0, 1, share), 0.45);        // it starts to move at once
    const stir = t < marks.moon ? 0.07 * smooth(marks.stones, marks.stones + 3, t) * (1 - smooth(marks.drop - 2, marks.drop, t)) : 0;
    return Math.max(stir, risen);
  };
  const beatAt = (t) => {
    let found = 0;
    for (const beat of pulse) {
      if (beat.t > t) break;
      found = beat.s * Math.exp(-(t - beat.t) * 6);
    }
    return found;
  };
  const loudAt = (t) => clamp(song.read(song.loudness, t));
  const stormAt = (t) => {
    if (t >= marks.last) return 0;
    if (t >= marks.drop - 0.2 && t < marks.chorus) return 0;
    let value = 0.25;
    value = Math.max(value, 0.9 * smooth(marks.storm - 1, marks.storm + 2, t) * (1 - smooth(marks.stones - 1, marks.stones, t)));
    value = Math.max(value, 0.55 * smooth(marks.chorus, marks.chorus + 0.3, t) * (1 - smooth(marks.moon, marks.moon + 2, t)));
    value = Math.max(value, 0.75 * smooth(marks.valley, marks.valley + 3, t) * (1 - smooth(marks.red - 1, marks.red, t)));
    value = Math.max(value, 0.6 * smooth(marks.long, marks.long + 1, t));
    return value;
  };
  const strong = [...song.snares].filter((hit) => hit.s > 0.35);
  const bolts = [];
  for (const hit of strong) if (stormAt(hit.t) > 0.45 && (!bolts.length || hit.t - bolts.at(-1).t > 2.6)) bolts.push({t: hit.t, s: hit.s, way: [random() * 1.6 - 0.8, 0.1 + random() * 0.18]});
  const stamps = [];
  for (const beat of pulse) if (beat.s > 0.55 && (!stamps.length || beat.t - stamps.at(-1).t > 0.9)) stamps.push({t: beat.t, s: beat.s, side: random() < 0.5 ? -1 : 1, x: random() - 0.5});
  // The last heavy step at `t`, or none: the song stands still in the drop and ends in silence
  const stampAt = (t) => {
    const found = stamps.findLast((stamp) => stamp.t <= t);
    if (!found || t - found.t > 1.6 || t >= marks.last || (found.t >= marks.drop && found.t < marks.chorus)) return null;
    return found;
  };

  // ---------- the things ----------
  const dome = buildSky();
  const ground = buildLand();
  const sea = buildSea();
  scene.add(dome, ground, sea);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);
  Object.assign(sun.shadow.camera, {left: -100, right: 100, top: 100, bottom: -100, near: 1, far: 560});
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.3;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
  scene.add(sun, sun.target, hemi);

  const rockMaterial = buildRockMaterial();
  const shapes = [buildGiantShape(3, 0.34), buildGiantShape(8, 0.46), buildGiantShape(21, 0.8)];
  const giants = LINE.map((place) => {
    const giant = buildGiant(shapes[place.shape], rockMaterial);
    scene.add(giant.group);
    return giant;
  });
  const ring = RISING.map((one) => {
    const giant = buildGiant(shapes[one.shape], rockMaterial);
    giant.group.visible = false;
    scene.add(giant.group);
    return giant;
  });

  const plain = airy(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, side: THREE.DoubleSide}), null, "plain");
  // the pines of the land leap when a ring runs through them
  const leaping = airy(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, side: THREE.DoubleSide}), (shader) => {
    shader.uniforms.rings = land.rings;
    shader.vertexShader = `${RINGS}\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      float leap = mountRing(instanceMatrix[3].xz);
      transformed.y *= 1.0 + leap * 0.5;
      transformed.y += leap * 1.2;`);
  }, "leaping");
  const woods = buildWoods(random, leaping, 6500);
  const slopes = giants.slice(0, 3).map((giant) => buildSlopeWoods(random, plain, giant, 1100));
  for (const slope of slopes) scene.add(slope.mesh);
  const screes = giants.slice(0, 3).map((giant, n) => buildScree(random, rockMaterial, giant, n ? 350 : 800));
  for (const scree of screes) scene.add(scree.mesh);
  const village = buildVillage(random);
  const lamps = buildLamps(village.lamps, 0.42);
  const road = buildRoad();
  const lighthouse = buildLighthouse();
  const viaduct = buildViaduct();
  const settled = new THREE.Group();
  settled.add(woods, village.group, lamps, road.group, lighthouse.group, viaduct.group);
  scene.add(settled);

  const basalt = buildBasalt();
  const fallMaterial = buildFallMaterial();
  const pillars = buildPillars(random, basalt, fallMaterial);
  scene.add(pillars.columns, pillars.falls, pillars.foam);

  // Falls from the cliffs: points high on a front face of each giant, and on every one of the ring
  const fallSpots = (geometry, many) => {
    const {position, normal} = geometry.attributes;
    const found = [];
    for (let tries = 0; found.length < many && tries < 9000; tries += 1) {
      const index = Math.floor(random() * position.count);
      const [y, x] = [position.getY(index), position.getX(index)];
      if (y < 9 || y > 29 || normal.getZ(index) < 0.75 || Math.abs(x) > 10) continue;       // the body, not the arms that move up
      if (found.every((other) => Math.abs(position.getX(other.index) - x) > 4))found.push({index, wide: 1.3 + random() * 1.6, long: 8 + random() * 14});
    }
    return found;
  };
  const lineFalls = giants.map((giant, n) => fallSpots(shapes[LINE[n].shape], n < 3 ? 3 : 2));
  const ringFalls = ring.map((giant, n) => fallSpots(giant.geometry, 4));
  const allFalls = [...lineFalls.flat(), ...ringFalls.flat()];
  const falls = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 12).translate(0, -0.5, 0), fallMaterial, allFalls.length * 2);    // above and below its ledge
  const fallSpray = buildPuffs(72, random);           // where the water of the three near giants strikes a ledge and the ground
  scene.add(fallSpray.group);
  falls.frustumCulled = false;
  scene.add(falls);

  // Guests and things of their own
  // the guests are dark against the sky, lit only along their edges
  const fur = airy(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: true}), null, "fur");
  const eagle = buildEagle(fur);
  const goats = new THREE.InstancedMesh(goatShape(), fur, 9);
  goats.frustumCulled = false;
  const tent = buildTent();
  const kite = buildKite();
  const birds = buildFlock(260, airy(new THREE.MeshBasicMaterial({color: 0x14181f, side: THREE.DoubleSide}), null, "bird"), random, 0.55);
  scene.add(eagle.group, goats, tent, kite.group, birds.group);

  // The goats' ridge beside the road, a jagged crest high enough that they stand before the sky, and the red tent at the water
  const outcrop = new THREE.Group();
  const granite = airy(new THREE.MeshStandardMaterial({color: 0x3a3638, roughness: 1, flatShading: true}), null, "granite");
  for (const [seed, wide, high, deep, x, y, z, tilt] of [[41, 6.5, 3.4, 2.4, 0, 2.2, 0, 0.05], [7, 3.6, 3.4, 2, -5.6, 1.2, 0.4, 0.3], [23, 4.2, 2.4, 2, 6.2, 1.4, 0.3, -0.25],
    [29, 1.6, 2.4, 1.2, 2.4, 4.6, -0.6, -0.2], [3, 1.3, 1.8, 1, -2.8, 5.2, -0.3, 0.25], [31, 2.6, 1.6, 1.6, 10, 0.3, 0.8, -0.4], [13, 2.2, 1.5, 1.5, -9, 0.2, 1.2, 0.45]]) {
    const block = new THREE.Mesh(boulderShape(seed, wide, high, deep, 6), granite);
    block.position.set(x, y, z);
    block.rotation.set(tilt * 0.3, tilt, tilt * 0.6);
    block.castShadow = block.receiveShadow = true;
    outcrop.add(block);
  }
  outcrop.position.set(ROCK.x, landHigh(ROCK.x, ROCK.z), ROCK.z);
  scene.add(outcrop);
  outcrop.updateMatrixWorld(true);
  const goatPlaces = (() => {
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    return [[-5.4, 0.2], [-3, -0.2], [-0.9, 0.3], [0.9, 0], [2.5, -0.5], [4.6, 0.3], [6.8, 0.1]].map(([x, z]) => {
      ray.set(new THREE.Vector3(ROCK.x + x, 60, ROCK.z + z), down);
      return ray.intersectObject(outcrop, true)[0]?.point.clone() ?? new THREE.Vector3(ROCK.x + x, outcrop.position.y + 2, ROCK.z + z);
    });
  })();
  const rockTop = Math.max(...goatPlaces.map((place) => place.y));
  tent.position.set(TENT.x, landHigh(TENT.x, TENT.z), TENT.z);

  // The shore close before the eye: a grove of pines and boulders, so that the lower part of a tall picture holds more than water
  const grove = new THREE.InstancedMesh(pineShape(), plain, 420);
  grove.frustumCulled = false;
  const strand = new THREE.InstancedMesh(boulderShape(17, 1, 0.7, 0.8, 4), granite, 90);
  strand.frustumCulled = false;
  {
    const put = new THREE.Object3D();
    let placed = 0, stones = 0;
    for (let tries = 0; tries < 6000 && (placed < 420 || stones < 90); tries += 1) {
      const x = (random() - 0.5) * 110, z = 50 + random() * 13;
      const high = landHigh(x, z);
      if (x < -38 || Math.abs(x - 6) < 5.5 || (x > -26 && x < 0) ||Math.hypot(x - 23, z - 50) < 9 || Math.hypot(x + 40, z - 45) < 9 || Math.abs(z - 49 - Math.sin(x * 0.06) * 1.6) < 1.6) continue;
      const isStone = stones < 90 && (high < 0.35 || placed >= 420);
      if (!isStone && (high < 0.3 || placed >= 420)) continue;
      put.position.set(x, Math.max(high, -0.1) - 0.05, z);
      put.rotation.set(0, random() * 6, 0);
      put.scale.setScalar(isStone ? 0.3 + random() ** 2 * 1.3 : 0.9 + random() * 1.5);
      put.updateMatrix();
      if (isStone) strand.setMatrixAt(stones++, put.matrix);
      else grove.setMatrixAt(placed++, put.matrix);
    }
    grove.count = placed;
    strand.count = stones;
  }
  settled.add(grove, strand);

  // The one mountain of the event `one`
  const massif = buildMassif(rockMaterial);
  massif.position.set(0, -1, -9);
  scene.add(massif);
  const summitLamp = buildGlow(0xffb24a, 1);
  scene.add(summitLamp);

  // The one lamp of the end: a point of the sleeping mountain's slope that looks toward the eye, found once with the mountain laid down
  const lastLamp = (() => {
    const giant = giants[0];
    giant.group.position.set(LINE[0].x, 0, LINE[0].z);
    giant.group.rotation.y = LINE[0].sleep;
    giant.pose(0);
    giant.update();
    const place = new THREE.Vector3(), best = new THREE.Vector3(0, 0, -1e9);
    for (let index = 0; index < shapes[0].attributes.position.count; index += 7) {
      giant.placeOf(index, place);
      if (place.y > 5 && place.y < 9 && Math.abs(place.x - 8) < 12 && place.z > best.z) best.copy(place);
    }
    const lamp = buildGlow(0xffc468, 3.4);
    lamp.position.copy(best).add(new THREE.Vector3(0, 0.3, 0.6));
    scene.add(lamp);
    return lamp;
  })();
  const handAt = {x: 22, z: 47};
  const nameCliff = buildNameCliff(rockMaterial);
  nameCliff.position.set(NAME.x, landHigh(NAME.x, NAME.z) - 0.3, NAME.z);
  nameCliff.rotation.y = 0.08;
  const hand = buildHandStones(rockMaterial);
  hand.group.position.set(handAt.x, landHigh(handAt.x, handAt.z) - 0.2, handAt.z);
  scene.add(nameCliff, hand.group);
  const hut = new THREE.Group();
  const hutWall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.7), airy(new THREE.MeshStandardMaterial({color: 0x54392a}), null, "hut"));
  hutWall.position.y = 0.25;
  const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.5, 4).rotateY(Math.PI / 4), airy(new THREE.MeshStandardMaterial({color: 0xdfe8f4}), null, "hutroof"));
  hutRoof.position.y = 0.78;
  const hutWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.24), new THREE.MeshBasicMaterial({color: new THREE.Color(5, 2.8, 0.9)}));
  hutWindow.position.set(0.1, 0.27, 0.352);
  const hutGlow = buildGlow(0xffb050, 3.2);
  hutGlow.position.set(0.1, 0.3, 0.6);
  // the hut stands on a block of the summit's own stone, so it is never sunk in the crags
  const plinth = new THREE.Mesh(boulderShape(31, 0.95, 0.8, 0.75), rockMaterial);
  plinth.position.y = 0.05;
  for (const part of [hutWall, hutRoof, hutWindow, hutGlow]) part.position.y += 0.8;
  hut.add(plinth, hutWall, hutRoof, hutWindow, hutGlow);
  scene.add(hut);

  // Wind that can be seen
  const snow = buildCarried(5000, random), rain = buildCarried(3500, random, {rain: true}), leaves = buildCarried(900, random, {leaf: true});
  scene.add(snow, rain, leaves);
  const flags = buildPuffs(170, random);
  const mist = buildPuffs(46, random);
  const shoulderSnow = buildPuffs(96, random);        // leaps off the shoulders on a heavy step
  const dustRing = buildPuffs(56, random);            // runs out from the feet with it
  const spray = buildPuffs(120, random);              // where the sea's giants break the water
  scene.add(flags.group, mist.group, shoulderSnow.group, dustRing.group, spray.group);

  // Rock thrown from the feet as the three nearest get up
  const rubbleShape = new THREE.DodecahedronGeometry(1, 0).scale(1.1, 0.7, 0.9);
  rubbleShape.setAttribute("aOpen", new THREE.BufferAttribute(new Float32Array(rubbleShape.attributes.position.count).fill(0.85), 1));
  const rubble = new THREE.InstancedMesh(rubbleShape, rockMaterial, 270);
  rubble.frustumCulled = false;
  rubble.castShadow = true;
  scene.add(rubble);
  const grind = buildPuffs(96, random);               // dust that falls from where the hands grind into the cloud
  grind.group.renderOrder = 3;                        // after the roof, or the roof would paint over the dust
  scene.add(grind.group);
  const thrown =Array.from({length: 270}, () => ({turn: random() * Math.PI * 2, out: 4 + random() * 9, up: 6 + random() * 11, late: random() * 3.6, size: 0.25 + random() ** 3 * 1.1}));

  const sparks = buildSparks(strong.filter((hit) => hit.t > marks.storm && hit.t < marks.last).flatMap((hit, n) => {
    const side = n % 2 ? 1 : -1;
    return [{t: hit.t, x: side * 21, y: 1.5, z: 11, colour: 0x39485e, count: Math.round(40 * hit.s), speed: 14, life: 1.3, size: 1.7},
      {t: hit.t, x: -side * 41 + (n % 5) * 3, y: 2, z: 2, colour: 0x39485e, count: Math.round(24 * hit.s), speed: 12, life: 1.1, size: 1.5}];
  }), random, {drag: 1.6, fall: 8, drift: [3, 0, 0]});
  scene.add(sparks);

  // The roof of cloud of the event `sky`: heavy and dark from below, and it breaks open round its middle
  const hands = Array.from({length: 6}, () => new THREE.Vector4());       // where a fist is, and how hard it presses
  const roofUniforms = {...air, ...sky, hole: {value: 0}, press: {value: 0}, roofSeen: {value: 1}, hands: {value: hands}, sink: {value: 0}};
  const HANDS = `
    uniform vec4 hands[6];
    float held(vec2 place) {
      float most = 0.0;
      for (int k = 0; k < 6; k++) most = max(most, hands[k].w * exp(-dot(place - hands[k].xz, place - hands[k].xz) / 90.0));
      return most;
    }
    float sagged(vec2 place) {
      float most = 0.0;
      for (int k = 0; k < 6; k++) {
        float off = length(place - hands[k].xz) - 14.0;
        most = max(most, hands[k].w * exp(-off * off / 28.0));
      }
      return most;
    }`;
  // heaped round bellies of cloud, one lump against the next with a dark crease between
  const HEAPS = `
    uniform float drift;
    float heaps(vec2 p) {
      float sum = 0.0, size = 0.55;
      for (int k = 0; k < 4; k++) {
        vec2 i = floor(p), f = fract(p);
        float near = 9.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y);
          near = min(near, length(g + vec2(mountChance(vec3(i + g, 2.0 + float(k))), mountChance(vec3(i + g, 7.0 + float(k)))) * 0.85 - f));
        }
        sum += size * sqrt(max(1.0 - near * near * 0.95, 0.0));
        p = p * 2.17 + 5.3; size *= 0.47;
      }
      return sum;
    }
    vec2 roofAt(vec2 place) {
      vec2 p = place * 0.03 + vec2(drift * 0.012, 0.0);
      return p + (vec2(mountNoise(vec3(p * 1.4, drift * 0.04)), mountNoise(vec3(p * 1.4 + 9.0, drift * 0.04))) - 0.5) * 0.55;
    }`;
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(760, 560, 300, 220).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: roofUniforms,
    vertexShader: `varying vec3 vPlace;
      ${NOISE}${HEAPS}${HANDS}
      uniform float sink;
      void main() {
        vec4 place = modelMatrix * vec4(position, 1.0);
        place.y += 9.0 - heaps(roofAt(place.xz)) * 15.0 - sagged(place.xz) * 3.5;
        // where a hand is, the ceiling takes the shape round it: the finger tips go \`sink\` deep into the cloud
        for (int k = 0; k < 6; k++) {
          vec2 off = place.xz - hands[k].xz;
          // torn and lumpy round the fingers, heaped up where they push in
          float torn_ = (mountNoise(vec3(place.xz * 0.42, drift * 0.3 + float(k))) - 0.5) * 3.2 + (mountNoise(vec3(place.xz * 0.16, 4.0)) - 0.5) * 3.0;
          float ridge = exp(-pow(length(off) - 6.0, 2.0) / 8.0) * -1.6;
          place.y = mix(place.y, hands[k].y - sink + dot(off, off) * 0.012 + torn_ + ridge, hands[k].w * exp(-dot(off, off) / 90.0));
        }
        vPlace = place.xyz;
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: `varying vec3 vPlace;
      ${NOISE}${AIR}${HEAPS}${HANDS}
      uniform vec3 cloudLit, cloudShade, sunColour; uniform float hole, press, flash, roofSeen;
      float lumps(vec2 p) { return mountNoise(vec3(p, drift * 0.06)) * 0.5 + mountNoise(vec3(p * 2.3, drift * 0.09)) * 0.28 + mountNoise(vec3(p * 5.0, 1.0)) * 0.15 + mountNoise(vec3(p * 11.0, 2.0)) * 0.07; }
      void main() {
        vec2 p = roofAt(vPlace.xz);
        float one = heaps(p), other = heaps(p + sunDir.xz * 0.14);
        // a ceiling of stone-grey bellies: nearly black between them, lit on the side the sun comes from
        vec3 colour = mix(cloudShade * 0.08, mix(cloudShade, cloudLit, 0.3), smoothstep(0.45, 1.15, one));
        colour = mix(colour, cloudLit * 0.95, clamp((one - other) * 2.6, 0.0, 1.0) * 0.9);
        float crease = smoothstep(0.55, 0.2, one);
        colour += sunColour * crease * press * 0.55 + vec3(0.8, 0.85, 1.0) * flash * smoothstep(0.55, 0.75, lumps(p * 0.5 + 40.0)) * 2.0;
        float press_ = held(vPlace.xz);
        // billows that one can make out from close by, and the glow of the hands broken up by them
        float billow = mountNoise(vec3(vPlace.xz * 0.3, drift * 0.25)) * 0.6 + mountNoise(vec3(vPlace.xz * 0.85 + 7.0, drift * 0.4)) * 0.4;
        colour *= 1.0 - press_ * (0.75 - billow * 1.5);
        colour += vec3(1.0, 0.66, 0.28) * press_ * smoothstep(0.7, 0.3, billow) * (0.3 + press * 0.55);
        float far = length(vPlace.xz - vec2(0.0, -6.0));
        float torn = far + (lumps(p * 1.4 + 70.0) - 0.5) * 80.0;
        float open_ = hole > 0.0 ? smoothstep(hole - 5.0, hole + 5.0, torn) : 1.0;
        colour += sunColour * 1.8 * smoothstep(16.0, 0.0, torn - hole) * step(0.001, hole);
        float seen = open_ * smoothstep(430.0, 250.0, far) * roofSeen;
        if (seen < 0.02) discard;
        gl_FragColor = vec4(mix(colour, mountAir(colour, vPlace), 0.12), seen);
      }`,
  }));
  roof.renderOrder = 2;
  roof.frustumCulled = false;
  scene.add(roof);

  // ---------- one picture ----------
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), point = new THREE.Vector3(), way = new THREE.Vector3(), other = new THREE.Vector3();
  const at = new THREE.Object3D();
  let viewNow = "";

  const setMood = (name, t, extra) => {
    const m = MOODS[name];
    sky.skyTop.value.set(m.skyTop); sky.skyLow.value.set(m.skyLow); sky.cloudLit.value.set(m.cloudLit); sky.cloudShade.value.set(m.cloudShade);
    sky.sunColour.value.set(m.sun); sky.cover.value = m.cover; sky.stars.value = m.stars; sky.aurora.value = m.aurora * (0.7 + 0.6 * extra); sky.moon.value = m.moon;
    air.sunDir.value.set(...m.sunDir).normalize();
    air.airColour.value.set(m.air); air.airSun.value.set(m.airSun); air.airDensity.value = m.density; air.mistColour.value.set(m.mistColour); air.mistAmount.value = m.mist;
    rock.rockDark.value.set(m.rockDark); rock.rockWarm.value.set(m.rockWarm); rock.rockPale.value.set(m.rockPale); rock.lichen.value.set(m.lichen); rock.snowColour.value.set(m.snow);
    rock.snowLine.value = m.snowLine; rock.snowAmount.value = m.snowAmount; rock.greens.value = m.greens; rock.rimColour.value.set(m.rim);
    rock.wetLine.value = m.sea ? -0.6 : -10;
    land.grass.value.set(m.grass); land.soil.value.set(m.soil); land.dry.value = m.dry; land.landSnow.value = m.landSnow;
    water.deep.value.set(m.deep); water.seaGlow.value.set(m.seaGlow); water.seaRough.value = m.rough; water.seaTime.value = t;
    sun.color.set(m.sun); sun.intensity = m.sunPower;
    hemi.color.set(m.hemiSky); hemi.groundColor.set(m.hemiGround); hemi.intensity = m.hemi;
    fallMaterial.uniforms.shine.value.set(m.snow).multiplyScalar(0.85);
    return m;
  };

  // The highest ground of the street the eye walks and looks along, so no rise of it ever crosses the picture
  const streetHigh = Math.max(...Array.from({length: 40}, (_, n) => 38 + n * 0.5).map((z) => landHigh(6 + Math.sin(z * 0.2) * 0.8, z)));

  // The shelf under the sharp tip of the middle giant's head, where the hut stands
  const summitAt = (into) => giants[0].placeAt(3, -1.5, 37.8, 1.1, into);

  // The finger tips of the three near giants as they are now, into `hands`; returns their mean height
  const handsNow = () => {
    let high = 0;
    hands.forEach((value, n) => {
      const side = n % 2 ? 1 : -1;
      giants[n >> 1].placeAt(side < 0 ? 5 : 7, side * 20.5, 1.6, 3.6, point);       // the very tips of the fingers
      value.set(point.x, point.y, point.z, value.w);
      high += point.y / hands.length;
    });
    return high;
  };

  // Where the columns of the equalizer stand for the view the eye has now: on the ground in the lower part of the picture, and where the
  // picture shows no ground, high enough to reach into it from below
  const columnRow = (view) => {
    if (view === "hand") return {x: handAt.x - 3, z: handAt.z - 17, yaw: 0, step: 0.4, tall: 4.5, bend: 6};
    if (view === "stone") return {x: NAME.x, z: NAME.z + 8.5, yaw: 0, step: 0.24, tall: 1.6, bend: 2.5};
    if (view === "skyUp") return {x: -22, z: 16, yaw: 0, step: 0.55, tall: 6, bend: 9};
    const isTall = tallShape;
    const halfV = THREE.MathUtils.degToRad(Math.min(isTall ? camera.fov * 1.5 : camera.fov, 95)) / 2;
    const wayX = look.x - eye.x, wayZ = look.z - eye.z, flat = Math.hypot(wayX, wayZ) || 1;
    const pitch = Math.atan2(look.y - eye.y, flat);
    const down = Math.max(halfV * 0.72 - pitch, 0.04);
    const far = clamp(eye.y / Math.tan(down), 14, view === "one" ? 170 : 48);
    const halfWide = far * Math.tan(halfV) * camera.aspect;
    const edge = eye.y - far * Math.tan(Math.max(halfV * 0.95 - pitch, 0));
    const high = far * Math.tan(halfV);
    return {x: eye.x + wayX / flat * far, z: eye.z + wayZ / flat * far, yaw: Math.atan2(-wayX, -wayZ), step: halfWide * (isTall ? 4.6 : 2.6) / 64,
      // thick blocks of stone, never a row of thin pales
      tall: Math.max(high * (isTall ? 0.22 : 0.42), edge + high * (isTall ? 0.18 : 0.34)), flat: view === "rise", bend: far * 0.42};
  };

  // Where the eye is in each view. `u` runs 0 to 1 through the view
  const views = {
    // near and low, so that the sleeping range takes most of the width and stands against the sky
    sea: (u) => { eye.set(22 - u * 11, 10 + u * 2.5, 80 - u * 9); look.set(1, 13, -4); },
    low: (u) => { eye.set(-26 + u * 10, 8 + u, 74 - u * 6); look.set(-1, 15, -4); },
    village: (u) => { const z = 67 - u * 8; eye.set(6 + Math.sin(z * 0.2) * 0.8, streetHigh + 4.6 + u * 0.6, z); look.set(3, 8 + u * 8, 0); },
    // low before the middle giant's left leg, on the side the viaduct is not; a fixed place, so that the eye is never inside the rock while it lies
    foot: (u) => { eye.set(-34 + u * 7, 8 + u, 54 - u * 5); look.set(-5, 12, 0); },
    // fixed, so that one sees foot, hip, shoulder and peak come up one after another
    wake: (u) => { eye.set(34 - u * 5, 10 + u * 3, 96 - u * 7); look.set(0, 17, -4); },
    // from below the ridge, so that the goats are outlines before the sky
    goats: (u) => { eye.set(ROCK.x - 3 + u * 3, rockTop - 6.2, ROCK.z + 25 - u * 3); look.set(ROCK.x + 0.8, rockTop + 0.2, ROCK.z); },
    tent: (u) => { const high = tent.position.y; eye.set(TENT.x + 2.6 - u * 0.8, high + 1.9, TENT.z + 4.8 - u * 0.8); look.set(TENT.x - 0.4, high + 1.2, TENT.z - 2); },
    eagle: (u) => { eye.set(30 - u * 4, 16, 84 - u * 5); look.set(0, 27, 0); },
    // the sky, three times: from the ground between two giants up to the roof as it comes down, close at a hand that grinds into it, and
    // far and low as it breaks and the light falls through
    skyUp: (u) => { eye.set(-27 + u * 3, 3.2 + u * 1.2, 46 - u * 6); look.set(-17, 33 - u * 3, -8); },
    skyHand: (u) => {
      giants[0].placeAt(7, 20, 6, 3, point);
      eye.set(point.x - 16 + u * 3, point.y - 12 + u * 1.5, point.z + 29 - u * 4);
      look.set(point.x - 1.5, point.y - 0.5, point.z);
    },
    skyBreak: (u) => { eye.set(17 - u * 12, 5 + u * 3, 100 + u * 10); look.set(0, 30 + smooth(0, 0.6, u) * 12, -6); },
    // in the long part before its first event it stands further off and looks lower, so that both legs are in the picture
    shoulder: (u, t) => {
      const wide = t >= marks.long && t < before(marks.long, marks.last) ? 1 : 0;
      const off = 1 + 0.32 * wide;
      giants[0].placeAt(2, 9, 30, 0, point);
      // and a little more from the front there, or one leg hides the other
      eye.set(point.x + (46 - u * 18) * off * (1 - 0.4 * wide), point.y + (9 + u * 3) * off, point.z + (42 - u * 4) * off * (1 + 0.14 * wide));
      look.set(point.x - 10, point.y - 7 - 6 * wide, point.z - 3);
    },
    cloud: (u) => { giants[0].placeAt(3, 0, 33, -1, point); eye.set(point.x - 34 + u * 14, point.y + 4 - u * 2, point.z + 43 - u * 4); look.set(point.x + 3, point.y - 5, point.z); },
    round: (u) => {
      const angle = -0.62 + u * 0.5;
      eye.set(Math.sin(angle) * 114, 23 + u * 5, Math.cos(angle) * 114 - 6);
      look.set(0, 17, -8);
    },
    stone: (u) => {
      const high = nameCliff.position.y;
      eye.set(NAME.x + 7 - u * 3, high + 3.2 + u * 0.4, NAME.z + (tallShape ? 27 : 19) - u * 2);
      look.set(NAME.x, high + 3.8 + u * 0.8, NAME.z);
    },
    hand: (u) => {
      const high = hand.group.position.y;
      const near = smooth(0, 1, u);
      eye.set(handAt.x + 4.5 - near * 3.4, high + 3.6 - near * 0.5, handAt.z + 12.5 - near * 4.5);
      look.set(handAt.x - 0.4, high + 2.9, handAt.z);
    },
    last: (u) => { eye.set(24 - u * 4, 13, 90 - u * 5); look.set(0, 9, 0); },
    rise: (u) => {
      const angle = -0.22 + smooth(0.18, 1, u) * 1.05;
      const high = 6 + smooth(0.55, 1, u) * 16;
      eye.set(-Math.sin(angle) * 14, high, Math.cos(angle) * 14);
      look.set(Math.sin(angle) * 150, 28 - smooth(0.55, 1, u) * 2, -Math.cos(angle) * 150);
    },
    // one climb round the one mountain, the lamp at its point always before the eye
    one: (u) => {
      const climb = smooth(0.14, 0.97, u);
      const angle = mix(0.34, -0.3, u), far = mix(240, 52, climb ** 0.85);
      eye.set(Math.sin(angle) * far, mix(16, PEAK.y + 9, climb), PEAK.z + Math.cos(angle) * far);
      look.set(0, mix(60, PEAK.y - 7, smooth(0.15, 0.95, u)), PEAK.z);
    },
  };

  const draw = (t, now) => {
    const shot = shots.findLast((one) => t >= one.from) ?? shots[0];
    const u = clamp((t - shot.from) / (shot.to - shot.from));
    const event = eventAt(t);
    const beat = beatAt(t);
    const loud = loudAt(t);
    viewNow = shot.view;
    const isRise = event?.name === "rise", isSky = event?.name === "sky", isOne = event?.name === "one";
    const mood = setMood(isRise ? "dawn" : moodAt(t), t, beat);
    const eventShare = event ? clamp((t - event.from) / (event.to - event.from)) : 0;
    const isLast = t >= marks.last;
    if (isRise) air.mistAmount.value = 0.18;               // or the twelve seem to float on it

    let storm = stormAt(t);
    if (isRise) storm = 0.15 + 0.5 * smooth(0.6, 1, eventShare);
    if (isOne) storm = 0.3 * (1 - eventShare);
    sky.storm.value = storm;
    sky.drift.value = t * (0.4 + storm) + song.read(song.travelled, t) * 0.4;
    air.airTime.value = t;
    sky.cover.value = mix(mood.cover, 0.85, storm * 0.5);
    let flash = 0;
    for (const bolt of bolts) {
      if (bolt.t > t || t - bolt.t > 0.7) continue;
      const age = t - bolt.t;
      flash = Math.max(flash, bolt.s * Math.exp(-age * 8) * (1 + Math.max(0, Math.sin(age * 46)) * 0.7));
      sky.flashWay.value.set(bolt.way[0], bolt.way[1], -1).normalize();
    }
    sky.flash.value = flash * (isRise ? 0 : 0.55);

    // The gold in the veins: a breath in the first chorus, full where they came out of the ashes as flame
    const flameFrom = marks.long + 14.7;                  // the second part of the long loud one, where the last chorus stands
    const flame = isLast ? 0 : Math.max(0.14 * smooth(marks.chorus, marks.chorus + 1, t) * (1 - smooth(marks.moon - 1, marks.moon + 1, t)), smooth(flameFrom, flameFrom + 3, t));
    // the cracks pulse with the riff
    rock.flame.value = flame * (0.55 + 1.3 * beat + 0.5 * now.kick + 0.25 * loud) * (shot.view === "foot" || shot.view === "shoulder" ? 0.8 : 1)
      // near the top of the one mountain grey rock and snow stay between the veins, and the hut's lamp is the brightest point
      * (isOne ? mix(1, 0.45, smooth(0.55, 0.7, eventShare)) : 1);
    rock.flameRun.value = song.read(song.travelled, t) * 0.55;

    // ---- the giants ----
    const lift = (() => {
      let value = 0;
      for (const one of events) if (one.name === "sky") value = Math.max(value, smooth(one.from + (one.to - one.from) * 0.08, one.from + (one.to - one.from) * 0.36, t) * (1 - smooth(one.to, one.to + 2.2, t)));
      return value;
    })();
    const length = event ? event.to - event.from : 1;
    const press = isSky ? smooth(0.36, 0.5, eventShare) * (1 - smooth(0.56, 0.76, eventShare)) : 0;
    const merge = isOne ? smooth(0.02, 0.24, eventShare) : 0;
    const swell = isOne ? smooth(0.1, 0.42, eventShare) : 0;       // the one mountain rising round them
    const taken = isOne && eventShare > 0.43;                      // they are inside it
    const stamped = stampAt(t);
    const age = stamped ? t - stamped.t : 9;
    const thump = stamped ? stamped.s * Math.exp(-age * 5.5) * Math.min(1, age * 30) : 0;
    const ups = [];
    giants.forEach((giant, n) => {
      const place = LINE[n];
      giant.group.visible = !isRise && !taken;
      if (isRise) return;
      const late = n === 0 ? 0 : n < 3 ? 0.55 + n * 0.2 : 1.2 + (n - 3) * 0.3;
      let up = upAt(t, late);
      if (isSky || isOne) up = Math.max(up, smooth(event.from - 0.01, event.from + 0.02, t));
      ups[n] = up;
      const stamp = up > 0.95 ? thump * 2.2 : beat * 0.08;
      const near = n === 0 ? 0 : 1;
      const bent = isSky && n < 3 ? press * 1.5 + lift * 0.35 : 0;          // the knees give under the weight and the feet sink
      giant.group.position.set(mix(place.x, near * Math.sign(place.x) * 8, merge), -stamp - press * 3.6 - (bent ? lift * 1.4 : 0), mix(place.z, -9, merge * near));
      // seen near in the long part before its first event, the middle one stands turned away from the eye's side, one foot ahead and both
      // arms down, or peak, arms and leg read as a cross
      const turned = n === 0 && t >= marks.long - 0.3 && t < before(marks.long, marks.last) ? smooth(0.5, 0.95, up) : 0;
      giant.group.rotation.y = mix(place.sleep, place.yaw, smooth(0.45, 0.95, up)) - 0.52 * turned;                 // it turns only once it is off its knee
      giant.group.scale.setScalar(n > 2 ? mix(place.size, 0.6, merge) : place.size);
      giant.pose(up, {lift: (isSky || lift > 0) && n < 3 ? lift : 0, kneel: bent, reach: REACH[n].map((value) => value * (1 - merge) * (1 - turned)), stride: turned,
        breath: up > 0.5 ? beat * 0.7 : beat * 0.15, nod: Math.sin(t * 0.7 + n) * 0.5 + beat,
        sway: Math.sin(t * 0.9 + n * 2) * 0.35 * up});
      giant.update();
    });
    ring.forEach((giant, n) => {
      giant.group.visible = isRise;
      if (!isRise) return;
      const {angle, far, size, start, reach} = RISING[n];
      const out = smooth(start, start + 0.36, eventShare);
      giant.group.position.set(Math.sin(angle) * far, mix(-49 * size, -4.5, out), -Math.cos(angle) * far);
      giant.group.rotation.y = -angle + (reach[0] || reach[1] ? 0 : ((n * 7) % 5 - 2) * 0.22);
      giant.group.scale.setScalar(size);
      giant.pose(mix(0.72, 1, smooth(start + 0.05, start + 0.4, eventShare)), {reach: reach.map((value) => value * smooth(0.4, 0.66, eventShare)), breath: beat});
      giant.update();
    });

    // ---- the land and what is on it ----
    ground.visible = settled.visible = !isRise;
    nameCliff.visible = shot.view === "stone";            // the name stands once in the world, whole, never cut by an edge of another view
    outcrop.visible = shot.view === "goats";             // close to the eye in any other view it is only a dark lump
    woods.visible = mood.trees && !isRise;
    sea.visible = mood.sea || isRise;
    slopes.forEach((slope, n) => {
      slope.mesh.visible = mood.trees && !isRise && !isOne && shot.view !== "skyHand";
      if (slope.mesh.visible) slope.show(1, smooth(0.2, 0.75, ups[n]));
    });
    screes.forEach((scree) => {
      scree.mesh.visible = !isRise && !taken;
      if (scree.mesh.visible) scree.show();
    });
    village.snow.visible = mood === MOODS.moon;
    massif.visible = swell > 0.01;
    massif.scale.set(mix(0.6, 1, swell), Math.max(swell, 0.01), mix(0.6, 1, swell));
    air.cloudShadow.value = shot.view === "stone" ? 0 : t < marks.drop ? 0.55 : 0.25;       // none over the name
    rock.rimGain.value = t < marks.drop ? 0.9 : 0.55;

    // ---- the land tears and throws rock where one gets up ----
    const tearFade = t >= marks.long - 0.3 ? 1 : 1 - smooth(marks.moon, marks.moon + 5, t);
    let piece = 0;
    for (let n = 0; n < 3; n += 1) {
      const [from, to] = riseSpan(t, n === 0 ? 0 : 0.55 + n * 0.2);
      const open = isRise || isLast ? 0 : smooth(from, from + 0.7, t) * (1 - 0.65 * smooth(to, to + 5, t)) * tearFade;
      const giant = giants[n];
      land.tears.value[n].set(giant.group.position.x, giant.group.position.z + 4, (8 + 32 * smooth(from, from + 4, t)) * giant.group.scale.x, open);
      const feet = [giant.placeAt(9, -11, 0, 3, new THREE.Vector3()), giant.placeAt(11, 11, 0, 3, new THREE.Vector3())];
      for (let k = 0; k < 90; k += 1) {
        const one = thrown[piece];
        const since = t - from - one.late;
        const flying = !isRise && !isLast && !isOne && since > 0 && since < 2.2;
        const foot = feet[k % 2];
        const out = 3 + one.out * since;
        at.position.set(foot.x + Math.cos(one.turn) * out, landHigh(foot.x, foot.z) + one.up * since - 9 * since * since * 0.8, foot.z + Math.sin(one.turn) * out * 0.7);
        at.rotation.set(since * 5 + one.turn, since * 3, one.turn);
        at.scale.setScalar(flying ? one.size : 0);
        at.updateMatrix();
        rubble.setMatrixAt(piece, at.matrix);
        piece += 1;
      }
    }
    rubble.instanceMatrix.needsUpdate = true;
    const shine = lamps.userData.shine;
    village.lamps.forEach((lamp, n) => {
      const band = clamp((lamp.x + 56) / 114);
      // after the hard end the street stays lit and calm
      shine.setX(n, isLast ? 0.9 : 0.18 + 1.25 * clamp(song.bandAt(t, band)) ** 1.5 + beat * 0.15);
    });
    shine.needsUpdate = true;
    lamps.visible = village.windows.visible = true;
    lastLamp.visible = isLast;
    lastLamp.material.opacity = smooth(marks.last + 0.6, marks.last + 1.4, t);
    lamps.material.uniforms.tall.value = renderer.domElement.height;
    road.group.visible = !isLast;
    road.show(t);
    lighthouse.show(t);
    viaduct.show(t);
    viaduct.group.visible = !isLast;

    // ---- falls ----
    let fallNumber = 0;
    let sprayed = 0;
    // Each fall comes over its edge, strikes a ledge, and falls on from there, further out and wider, with spray where it strikes
    const sprayAt = (place, size, strength) => {
      for (let n = 0; n < 4 && sprayed < fallSpray.own.length; n += 1) {
        const {sprite, phase, a, b} = fallSpray.own[sprayed++];
        const life = (phase + t * (0.9 + b * 0.3)) % 1;
        sprite.visible = true;
        sprite.position.set(place.x + a * size * 2.2 * (0.4 + life), place.y + (life * 1.4 - life * life) * size * 1.6, place.z + 0.8 + b * size);
        sprite.scale.set(size * (1.2 + life * 2.2), size * (0.8 + life * 1.4), 1);
        sprite.material.color.copy(sky.cloudLit.value).lerp(air.mistColour.value, 0.3);
        sprite.material.opacity = strength * 0.65 * Math.sin(Math.PI * life);
      }
    };
    const layFalls = (giant, spots, shown, strength, broad = 1, sprays = false) => {
      for (const spot of spots) {
        giant.placeOf(spot.index, at.position, way);
        const steep = clamp(1 - Math.abs(way.y) * 1.4);
        const size = giant.group.scale.x;
        at.position.addScaledVector(way, 0.9 * size);
        at.rotation.set(0, Math.atan2(way.x, way.z), 0);
        const long = Math.min(spot.long * strength * size, Math.max(at.position.y - SEA_LEVEL, 0.01));
        const wide = shown ? spot.wide * size * steep * Math.min(strength, 1.6) * broad : 0;
        const above = long * (0.3 + (spot.index % 5) * 0.06);
        at.scale.set(wide * 0.75, above, 1);
        at.updateMatrix();
        falls.setMatrixAt(fallNumber, at.matrix);
        // from the ledge on: a step out, and wider
        at.position.y -= above * 0.92;
        at.position.addScaledVector(way, 1.3 * size);
        at.scale.set(wide * 1.7, Math.max(long - above * 0.92, 0.01), 1);
        at.updateMatrix();
        falls.setMatrixAt(fallNumber + 1, at.matrix);
        fallNumber += 2;
        if (sprays && wide > 0.3) {
          sprayAt(at.position, size * spot.wide * 0.8, 1);
          point.copy(at.position);
          point.y = Math.max(at.position.y - at.scale.y, 0.2);
          sprayAt(point, size * spot.wide * 1.3, 0.85);
        }
      }
    };
    // full and broken on a standing giant; on a sleeping mountain only threads, or its slopes are under white veils
    giants.forEach((giant, n) => layFalls(giant, lineFalls[n], !isRise && !taken && mood.sea && !isLast, 1, mix(0.22, 1, smooth(0.7, 1, ups[n])), n < 3 && ups[n] > 0.9));
    ring.forEach((giant, n) => {
      const out = isRise ? 1 - smooth(0.55, 1, eventShare) : 0;
      // as wide on the nearest one as on the others, or its water is two pale boards
      layFalls(giant, ringFalls[n], isRise && giant.group.position.y > -55, 1.2 + 3.6 * out, (1 + 1.1 * out) / RISING[n].size ** 1.5);
    });
    falls.instanceMatrix.needsUpdate = true;
    for (; sprayed < fallSpray.own.length; sprayed += 1) fallSpray.own[sprayed].sprite.visible = false;

    // ---- where the hands grind into the roof: stone dust that falls from them, and chips of rock ----
    const grinding = isSky ? smooth(0.3, 0.42, eventShare) * (1 - smooth(0.72, 0.8, eventShare)) : 0;
    if (isSky) handsNow();
    grind.own.forEach(({sprite, phase, a, b, size}, n) => {
      sprite.visible = grinding > 0.01;
      if (!sprite.visible) return;
      const tip = hands[n % 6];
      const life = (phase + t * (0.55 + size * 0.3)) % 1;
      // in front of the hand, so that one sees it
      sprite.position.set(tip.x + a * (7 + life * 10), tip.y - 1 - life * life * 13, tip.z + 4.5 + b * (3 + life * 5));
      sprite.scale.setScalar((1.6 + life * 4.5) * size);
      sprite.material.color.set(0xd2b48c).lerp(air.mistColour.value, life * 0.6);
      sprite.material.opacity = grinding * Math.sin(Math.PI * life);
    });
    if (grinding > 0.01) {
      thrown.forEach((one, k) => {
        const tip = hands[k % 6];
        const life = (one.late / 3.6 + t * 0.8) % 1;
        at.position.set(tip.x + Math.cos(one.turn) * (2 + life * one.out * 0.7), tip.y - 0.5 - life * life * 20, tip.z + 4.5 + Math.sin(one.turn) * (1.5 + life * 3));
        at.rotation.set(t * 4 + one.turn, t * 3, one.turn);
        at.scale.setScalar(k % 3 === 0 ? one.size * 0.55 * grinding : 0);
        at.updateMatrix();
        rubble.setMatrixAt(k, at.matrix);
      });
      rubble.instanceMatrix.needsUpdate = true;
    }

    // ---- rings that the steps send out ----
    const recent = isRise ? [] : stamps.filter((stamp) => stamp.t <= t && t - stamp.t < 2.6 && !isLast && !(stamp.t >= marks.drop && stamp.t < marks.chorus)).slice(-4);
    if (isRise) {
      for (const one of RISING.slice(0, 4)) {
        const since = t - event.from - one.start * length - 0.6;
        if (since > 0) recent.push({ring: [Math.sin(one.angle) * one.far, -Math.cos(one.angle) * one.far, since * 1.1, 1.4]});
      }
    }
    land.rings.value.forEach((value, n) => {
      const stamp = recent[n];
      if (!stamp) value.set(0, 0, 0, 0);
      else if (stamp.ring) value.set(...stamp.ring);
      else value.set(stamp.side * 9, 9, t - stamp.t, stamp.s * 1.5);
    });

    // ---- what a heavy step shakes loose: snow off the shoulders, a ring of dust from the feet ----
    if (upAt(t) > 0.9 && !isRise) sun.intensity *= 1 + thump * 0.7;       // the whole land flashes with it
    const stepped = stamped && !isRise && !isSky && !isOne && upAt(t) > 0.9 && age < 1.4;
    shoulderSnow.own.forEach(({sprite, phase, a, b, size}, n) => {
      sprite.visible = Boolean(stepped);
      if (!stepped) return;
      const which = Math.floor(n / 32), side = n % 2 ? 1 : -1;
      const giant = giants[which], big = giant.group.scale.x;
      giant.placeAt(2, side * (9 + phase * 9), 30.5 - phase * 1.5, 1.5, point);
      sprite.position.set(point.x + (a * 9 + side * 3) * age * big, point.y + ((3 + size * 7) * age - 8 * age * age) * big, point.z + (2 + b * 8) * age * big);
      sprite.scale.set((4 + age * 11) * size * big, (2.6 + age * 7) * size * big, 1);
      sprite.material.color.copy(sky.cloudLit.value).lerp(rock.snowColour.value, 0.6).multiplyScalar(0.92);
      sprite.material.opacity = stamped.s * Math.exp(-age * 2);
    });
    dustRing.own.forEach(({sprite, a, size}, n) => {
      sprite.visible = Boolean(stepped);
      if (!stepped) return;
      const turn = n / dustRing.own.length * Math.PI * 2 + a * 0.2;
      const radius = 6 + age * 34;
      const x = stamped.side * 9 + Math.cos(turn) * radius, z = 9 + Math.sin(turn) * radius * 0.8;
      sprite.position.set(x, Math.max(landHigh(x, z), 0) + 1 + age, z);
      sprite.scale.set((9 + age * 14) * size, (6 + age * 7) * size, 1);
      sprite.material.color.copy(sky.cloudLit.value).lerp(air.mistColour.value, 0.45);
      sprite.material.opacity = 0.85 * stamped.s * Math.exp(-age * 1.8);
    });
    // ---- the water the sea's giants throw up ----
    spray.own.forEach(({sprite, phase, a, b, size}, n) => {
      const one = RISING[n % 6];
      const rising = isRise ? smooth(one.start - 0.03, one.start + 0.06, eventShare) * (1 - 0.75 * smooth(one.start + 0.34, one.start + 0.52, eventShare)) : 0;
      sprite.visible = rising > 0.01;
      if (!sprite.visible) return;
      const life = (phase + t * (0.5 + size * 0.2)) % 1;
      const turn = a * Math.PI * 2 + n;
      const radius = (13 + b * 12) * one.size;
      sprite.position.set(Math.sin(one.angle) * one.far + Math.cos(turn) * radius * (1 + life * 0.3), SEA_LEVEL + Math.sin(life * Math.PI * 0.8) * (7 + b * 6) * one.size,
        -Math.cos(one.angle) * one.far + Math.sin(turn) * radius * 0.6);
      sprite.scale.set((4 + life * 7) * size, (2 + life * 3.5) * size, 1);
      sprite.material.color.copy(sky.cloudLit.value).lerp(new THREE.Color(0xffffff), 0.5);
      sprite.material.opacity = rising * 0.4 * Math.sin(life * Math.PI);
    });

    // ---- the guests ----
    goats.visible = shot.view === "goats";
    tent.visible = !isRise && shot.view !== "stone";
    eagle.group.visible = shot.view === "eagle";
    kite.group.visible = shot.view === "village";
    if (goats.visible) {
      goatPlaces.forEach((place, n) => {
        at.position.copy(place);
        // side on, so that horns, beard and legs show against the sky
        at.rotation.set(0, (n % 3 === 1 ? Math.PI : 0) + Math.sin(t * 0.6 + n * 2.3) * 0.3, n % 4 === 2 ? -0.12 : 0);
        at.scale.setScalar(1.5 + (n % 3) * 0.28);
        at.updateMatrix();
        goats.setMatrixAt(n, at.matrix);
      });
      for (let n = goatPlaces.length; n < goats.count; n += 1) goats.setMatrixAt(n, at.matrix);
      goats.instanceMatrix.needsUpdate = true;
    }
    if (kite.group.visible) kite.show(t, point.set(9.5, 3.5, 36), other.set(13, 11, 33));

    // Birds over the sea, and a cloud of them that bursts up from the slopes as the rock starts to move
    const burstFrom = t >= marks.long - 0.3 ? marks.long : marks.chorus - 1.8;
    const burst = t - burstFrom;
    birds.group.visible = !isLast && !isRise && !(t >= marks.drop && t < burstFrom) && !(isOne && eventShare > 0.4);
    if (burst > 0 && burst < 9) birds.show(t, {x: 0, y: 14 + burst * 2.6, z: 16, wide: 8 + burst * 7, turn: 0.55, size: 1.5});
    else birds.show(t, {x: -28 + Math.sin(t * 0.1) * 16, y: 24, z: 32, wide: 20, turn: 0.22});

    // ---- the carved stones, the hut at the top ----
    hand.show(shot.view === "hand" ? smooth(marks.drop + 0.6, marks.drop + 2.6, t) * (0.85 + 0.3 * beat + 0.1 * Math.sin(t * 1.4)) : 0);
    summitAt(hut.position);
    hut.scale.setScalar(isOne ? mix(1, 2.6, smooth(0.25, 0.5, eventShare)) : 1);
    if (isOne) {                                          // it rides up on the one mountain as that rises past the head
      const top = PEAK.y * massif.scale.y - 1;
      if (swell > 0.01) {
        const on = smooth(hut.position.y - 14, hut.position.y + 4, top);
        hut.position.x = mix(hut.position.x, PEAK.x, on);
        hut.position.z = mix(hut.position.z, PEAK.z + 0.6, on);
        hut.position.y = Math.max(hut.position.y, mix(hut.position.y, top, on));
      }
    }
    plinth.scale.set(isOne ? 0.5 : 1, isOne ? 1.3 : 1, isOne ? 0.5 : 1);        // on the one point no broad block under the hut
    summitLamp.visible = isOne;
    hutGlow.material.opacity = isOne ? 0.6 + 0.4 * smooth(0.4, 0.9, eventShare) : 0.35;
    hut.visible = !isRise && (isOne || upAt(t) > 0.98);

    // ---- the sky's roof ----
    roof.visible = isSky;
    if (isSky) {
      const high = handsNow();
      // the roof comes down until the fingers are in its bellies, gives with them as they are pressed down, then is pushed up
      roof.position.y = mix(high + 40, high + 2.5, smooth(0, 0.36, eventShare)) + smooth(0.74, 0.92, eventShare) * 17;
      const holds = smooth(0.2, 0.36, eventShare) * (1 - smooth(0.76, 0.84, eventShare));
      for (const value of hands) value.w = holds;
      roofUniforms.sink.value = mix(-1.2, 2.8, smooth(0.34, 0.64, eventShare));
      roofUniforms.hole.value = smooth(0.76, 1, eventShare) * 190;
      roofUniforms.press.value = Math.max(press, smooth(0.5, 0.74, eventShare) * (1 - smooth(0.8, 0.9, eventShare)));
      roofUniforms.roofSeen.value = smooth(0, 0.08, eventShare);
      sky.stars.value = smooth(0.74, 0.86, eventShare);
      sky.cover.value = mix(sky.cover.value, 0.02, smooth(0.74, 0.8, eventShare));
      if (eventShare > 0.74) {
        sky.skyTop.value.lerp(new THREE.Color(0x0a1438), smooth(0.74, 0.8, eventShare));
        sky.skyLow.value.lerp(new THREE.Color(0x6a5a8a), smooth(0.74, 0.8, eventShare) * 0.7);
      }
    }
    let space = 0;
    // ---- the eye ----
    views[shot.view](u, t);
    if (isOne) {
      // the lamp of the hut: the same size in the picture from the foot to the top
      summitLamp.position.set(hut.position.x, hut.position.y + 1.1 * hut.scale.x, hut.position.z + 1.6 * hut.scale.x);
      summitLamp.scale.setScalar(eye.distanceTo(summitLamp.position) * (0.085 + 0.015 * beat));
      summitLamp.material.opacity = 1;
    }
    if (isOne) {
      space = smooth(55, 135, eye.y);
      sky.space.value = space;
      sky.stars.value = smooth(70, 130, eye.y);
      sky.skyTop.value.lerp(new THREE.Color(0x03050f), space);
      sky.skyLow.value.lerp(new THREE.Color(0x35569a), smooth(60, 150, eye.y));
      air.mistTop.value = 6 + 22 * smooth(0.3, 0.6, eventShare);
      air.airDensity.value *= 1 - 0.65 * space;
    } else {
      sky.space.value = 0;
      air.mistTop.value = 6;
    }
    if (shot.view !== "one" && shot.view !== "rise") {
      // the tall picture comes closer, so the giants are not lost in sky and ground
      if (tallShape && ["round", "skyBreak", "last", "wake"].includes(shot.view)) eye.lerpVectors(look, eye, 0.82);
      if (!["shoulder", "cloud", "village"].includes(shot.view)) eye.y = Math.max(eye.y, landHigh(eye.x, eye.z) + 1.7);
    }
    camera.fov = {village: 50, rise: 46, foot: 46, skyUp: 55, skyBreak: 48, goats: 32}[shot.view] ?? 40;

    // ---- the columns in the sea and on the land: the equalizer ----
    pillars.columns.visible = pillars.foam.visible = !["village", "skyHand", "goats", "tent", "last"].includes(shot.view);
    pillars.falls.visible = pillars.columns.visible && !isRise && mood.sea;
    pillars.foam.visible = pillars.columns.visible && (mood.sea || isRise);        // no surf where there is no water
    pillars.show(columnRow(shot.view), (n) => isLast ? 0 : clamp(song.bandAt(t, n / 63)) ** 1.25, (n) => clamp(song.bandAt(t - 0.25, n / 63) * 1.3), t);

    const shake = (beat * 0.22 + now.kick * 0.1) * (upAt(t) > 0.02 && upAt(t) < 0.98 ? 1.6 : 0.7) + press * 0.5;
    const jolt = upAt(t) > 0.9 ? thump * Math.sin(age * 38) * 0.011 * eye.distanceTo(look) : 0;
    if (shot.view !== "hand" && shot.view !== "stone" && !isLast) {
      eye.y += Math.sin(t * 34) * shake * 0.35 - jolt;
      eye.x += Math.sin(t * 27 + 1) * shake * 0.25;
    }
    camera.position.copy(eye);
    camera.updateProjectionMatrix();
    camera.lookAt(look);
    camera.updateMatrixWorld();
    dome.position.copy(eye);
    sun.target.position.set(0, 10, isRise ? -100 : 0);
    sun.shadow.camera.left = sun.shadow.camera.bottom = isRise || isOne ? -190 : -100;
    sun.shadow.camera.right = sun.shadow.camera.top = isRise || isOne ? 190 : 100;
    sun.shadow.camera.updateProjectionMatrix();
    sun.position.copy(air.sunDir.value).multiplyScalar(280).add(sun.target.position);
    hand.group.visible = !isRise && shot.view !== "stone";

    // ---- wind ----
    const calm = isLast || (t >= marks.drop && t < marks.chorus - 1) || shot.view === "hand";
    const snowy = mood === MOODS.moon || mood === MOODS.coast;
    snow.visible = !calm && snowy;
    rain.visible = !calm && mood === MOODS.coast && storm > 0.5;
    leaves.visible = !calm && !snowy && !isRise;
    snow.material.uniforms.way.value.set(t * 9, -t * 2.2, t * 2);
    snow.material.uniforms.amount.value = clamp(storm * 0.8 + 0.12);
    snow.material.uniforms.tint.value.set(0xe8f0ff);
    rain.material.uniforms.way.value.set(t * 8, -t * 26, t);
    rain.material.uniforms.amount.value = storm - 0.3;
    rain.material.uniforms.tint.value.set(0xc4d4ec);
    leaves.material.uniforms.way.value.set(t * 11, -t * 1.2 + Math.sin(t), t * 3);
    leaves.material.uniforms.amount.value = storm * 0.5;
    leaves.material.uniforms.tint.value.set(mood === MOODS.ash ? 0x8c8088 : mood === MOODS.dawn ? 0xd86a2c : 0xc8922c);
    for (const points of [snow, rain, leaves]) points.material.uniforms.tall.value = renderer.domElement.height;

    // Flags of cloud that the wind tears off the peaks and shoulders
    const anchors = [[0, 3, 1.6, 41, -2], [0, 2, -13, 33, -3], [0, 2, 11, 31, -3], [1, 3, 1.6, 40, -2], [2, 3, 1.6, 40, -2]];
    flags.own.forEach(({sprite, phase, a, b, size}, n) => {
      const [which, bone, x, y, z] = anchors[n % anchors.length];
      sprite.visible = !isRise && !calm && !(isSky);
      if (!sprite.visible) return;
      const age = (phase + t * (0.11 + storm * 0.12)) % 1;
      const giant = giants[which];
      giant.placeAt(bone, x, y, z, point);
      const big = giant.group.scale.x;
      sprite.position.set(point.x + (0.6 + age * 24) * big, point.y + (age * 2.5 + Math.sin(age * 9 + phase * 40) * 1.3 * age + a * 2) * big, point.z + b * (1 + age * 8));
      sprite.scale.set((2.4 + age * 10) * size * big, (1.4 + age * 5) * size * big, 1);
      sprite.material.color.copy(sky.cloudLit.value).lerp(sky.cloudShade.value, 0.25 + 0.4 * Math.abs(b));
      sprite.material.opacity = Math.sin(Math.PI * age) * (0.2 + storm * 0.45);
    });
    // Banks of cloud near the ground and round the chests
    mist.own.forEach(({sprite, phase, a, b, size}, n) => {
      const high = n < 16 || shot.view === "cloud";
      sprite.visible = !isRise && !isSky && !["goats", "tent", "eagle"].includes(shot.view);
      const x = ((phase * 220 + t * (1.5 + storm * 3)) % 220) - 110;
      if (high && shot.view === "cloud") sprite.position.set(x * 0.55, 26 + a * 14, 12 + b * 34);
      else sprite.position.set(x, high ? 19 + a * 9 : 3.5 + a * 2.5, high ? -24 + b * 14 : -12 + b * 44);
      sprite.scale.set(22 * size, (high ? 8 : 4.5) * size, 1);
      sprite.material.color.copy(air.mistColour.value).lerp(sky.cloudLit.value, 0.3);
      sprite.material.opacity = (high ? (shot.view === "cloud" ? 0.42 : 0.2) : 0.24) * Math.min(1, (110 - Math.abs(x)) / 25) * (mood.mist + 0.3);
      if (shot.view === "village" || shot.view === "stone" || shot.view === "hand") sprite.visible = sprite.visible && high;
      if (sprite.position.distanceTo(eye) < 16) sprite.material.opacity *= clamp((sprite.position.distanceTo(eye) - 6) / 10);
    });

    // ---- the eagle ----
    if (eagle.group.visible) {
      // close before the eye, from one side of the picture to the other
      way.copy(look).sub(eye).normalize();
      other.set(-way.z, 0, way.x).normalize();                      // to the right of the picture
      eagle.group.position.copy(eye).addScaledVector(way, 8).addScaledVector(other, (u - 0.5) * (tallShape ? 2.4 : 5));
      eagle.group.position.y += Math.sin(u * 5) * 0.5 - 0.6;
      eagle.group.rotation.set(0.1, Math.atan2(other.x - way.x * 0.35, other.z - way.z * 0.35), -0.75, "YXZ");        // banked, the spread wings to the eye
      eagle.group.scale.setScalar(tallShape ? 1.1 : 1.35);
      eagle.show(t);
    }

    sparks.visible = !isRise && !isOne;
    sparks.show(t);
    stage.render(t, clamp(press * 0.25 + now.kick * 0.12 * (upAt(t) > 0.5 ? 1 : 0)));
  };

  const covered = events.reduce((sum, event) => sum + event.to - event.from, 0);
  const plan = {events: events.map((event) => ({name: event.name, from: Number(event.from.toFixed(2)), to: Number(event.to.toFixed(2))})), coveredSeconds: Number(covered.toFixed(1)),
    shots: shots.map((shot) => [Number(shot.from.toFixed(2)), shot.view])};
  return {draw, plan, eye: () => ({view: viewNow, at: camera.position.toArray()})};
}
