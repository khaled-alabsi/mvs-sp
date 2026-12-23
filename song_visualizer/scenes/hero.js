// A superhero with PJ ABSI on his chest and his cape protects a city whose windows are an equalizer. Each view of eight beats has one deed, by how loud
// the song is and by chance: he flies between the towers, skims the wet street, punches drones on the beat, flies through planes, carries a tank and
// throws it, burns machines with his eyes, or goes through a giant robot. Each of the loudest parts ends in one of two great deeds, picked at random:
//   lasers  he shoots up, stands still in the air, and his eyes burn the city down in a whole circle from left to right
//   rock    he flies out into space, past another planet, takes a rock and comes down with it on his enemies
// and then he lands on one knee and one fist, on the beat. Every movement starts or ends on a beat of `song.buildPulse()`.
//
// Every place is one of the `world` group, where the street lies along -z; the group moves so that his part of the street stays near 0.
import * as THREE from "three";
import {buildBlasts, buildDebris, buildFireballs} from "../kit/arsenal.js";
import {aimBeam, buildBeamPart} from "../kit/beam.js";
import {blendPose, buildHero, LANDED_HIP, POSES, readPunch} from "../kit/hero.js";
import {buildDrone, buildEnemyRobot, buildHelicopter, buildJet, buildTank, buildWalker} from "../kit/machines.js";
import {ROW_GAP, STREET, buildMegacity, cityLight, lightCity, readRuin} from "../kit/megacity.js";
import {buildMetal} from "../kit/metal.js";
import {buildBooms, buildRock, buildSearchlights, buildSpace, ROCK_WIDE} from "../kit/space.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildLight, buildSparks, buildStage} from "../kit/stage.js";

const HERO = 1.9;            // how much larger than a man he is, so he is seen between the towers
const FOG = 0x10192e;
const TONE = [0.1, 0.26, 0.12, 0.4, 0.34, 0.2, 0.86, 0.26, 0.6];       // the red sun of the city becomes a white-blue one
const SPEED = 62;            // units a second where the song is loud
const STEPS = 60;            // a second, in which his way is added up
const SHOT_BEATS = 8;
const EXTREME = 0.9;         // of the loudest part's loudness: only from here on does he do his great deeds
const CHUNK_BEATS = 23;      // of a loud part for each great deed
const TOP = 60;              // where he stands in the air with burning eyes
const LANDED_BEATS = 5;     // he stays on his knee
const STAGES = {lasers: {rise: 2, wait: 3, deed: 8, fall: 2}, rock: {rise: 2, deed: 9, fall: 3}};      // how many beats each part of a great deed takes
const SWEEP = [-0.62 * Math.PI, 1.62 * Math.PI];                        // from where to where he turns while his eyes burn; 0 is along the street, more is to the right
const SPACE_STEP = 24;       // how far he flies in space in one beat
const ROCK_BEAT = 5;         // he reaches the rock on this beat in space
const LIGHTS = 14;
const SIZES = {drone: 0.62, jet: 0.62, helicopter: 0.72, tank: 0.46, walker: 0.62, giant: 1.35};
const HIGH = {drone: 0, jet: 0, helicopter: 0, tank: 1.6, walker: 3.6, giant: 16};        // from its place to its middle
const FORCE = {drone: 0.75, jet: 1.15, helicopter: 1.15, tank: 1, walker: 1, giant: 2.1};  // of its burst
const SEEN_S = {drone: 2.2, jet: 2.4, helicopter: 3, tank: 4, walker: 4, giant: 6};        // before it bursts
const STONE = [0x4a4e5a, 0x656a78, 0x2c303c, 0x7d8494];
const QUIET_DEEDS = ["soar", "skim", "drones"];
const LOUD_DEEDS = ["planes", "tank", "eyes", "drones"];
const WILD_DEEDS = ["giant", "planes", "eyes", "tank"];
const VIEWS = {soar: ["behind", "front", "above"], skim: ["low", "beside"], drones: ["behind", "beside", "front"], planes: ["behind", "beside"], tank: ["beside", "front"], eyes: ["above", "behind"], giant: ["behind"]};

export function buildHeroScene({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  const stage = buildStage(renderer, {fov: 58, glow: 0.42, glowRadius: 0.55, glowFrom: 0.74, background: FOG, tallWider: 1.3, contrast: 0.35});
  const {scene, camera, isTall} = stage;
  scene.fog = new THREE.FogExp2(FOG, 0.0021);
  const pulseList = song.buildPulse();
  const timeOf = (number) => pulseList[clamp(number, 0, pulseList.length - 1)].t;
  const findNumber = (t) => pulseList.reduce((best, pulse, number) => (Math.abs(pulse.t - t) < Math.abs(pulseList[best].t - t) ? number : best), 0);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.5;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const pick = (list) => list[Math.floor(random() * list.length)];

  // 1. The great deeds: a loud part is cut into pieces of about CHUNK_BEATS, and each ends in one
  const spanList = song.findExtremeSpans(EXTREME);
  const featList = [];
  for (const span of spanList) {
    const first = findNumber(span.from);
    const last = pulseList.findLastIndex((pulse) => pulse.t <= Math.min(span.to + 0.1, song.seconds - 1.6));
    const count = Math.max(1, Math.round((last - first) / CHUNK_BEATS));
    for (let piece = 0; piece < count; piece += 1) {
      const [from, land] = [piece, piece + 1].map((share) => Math.round(mix(first, last, share / count)));
      const before = featList.at(-1)?.kind;
      const kind = before ? (before === "lasers" ? "rock" : "lasers") : pick(["lasers", "rock"]);
      const stages = {...STAGES[kind]};
      const long = Object.values(stages).reduce((sum, beats) => sum + beats, 0);
      const start = land - long;
      if (start < Math.max(1, from - 1) && land - from < 11) continue;       // too short for a great deed
      if (start < from) stages.deed -= from - start;
      let at = land - Object.values(stages).reduce((sum, beats) => sum + beats, 0);
      const feat = {kind, land, landT: timeOf(land), leaveT: timeOf(land + LANDED_BEATS), leave: land + LANDED_BEATS, start: at, side: random() < 0.5 ? -1 : 1, beats: stages};
      for (const [name, beats] of Object.entries(stages)) {
        feat[name] = {from: timeOf(at), to: timeOf(at + beats), first: at};
        at += beats;
      }
      featList.push(feat);
    }
  }
  const featAt = (t, before = 0, after = 0) => feat_(t, before, after);
  function feat_(t, before, after) { return feat_.list.find((feat) => t >= feat.rise.from - before && t < feat.leaveT + after); }
  feat_.list = featList;

  // 2. The views between them, eight beats each, and the deed of each view
  const isLoudAt = (t) => spanList.some((span) => t >= span.from - 0.05 && t < span.to);
  const viewList = [];
  let number = 0;
  while (number < pulseList.length) {
    const feat = featList.find((item) => number >= item.start && number < item.leave);
    if (feat) { number = feat.leave; continue; }
    const next = Math.min(...featList.filter((item) => item.start > number).map((item) => item.start), pulseList.length);
    let end = Math.min(number + SHOT_BEATS, next);
    if (next - end < 4) end = next;                                // no rest shorter than four beats
    viewList.push({first: number, end, t: number ? timeOf(number) : 0, isLoud: isLoudAt(timeOf(number) + 0.2)});
    number = end;
  }
  const calmList = viewList.filter((view) => !view.isLoud).sort((one, two) => song.read(song.intensity, one.t + 1) - song.read(song.intensity, two.t + 1));
  viewList.forEach((view, place) => {
    const beats = view.end - view.first;
    const fitting = (view.isLoud ? WILD_DEEDS : calmList.indexOf(view) < calmList.length / 2 ? QUIET_DEEDS : LOUD_DEEDS)
      .filter((deed) => beats >= 7 || !["tank", "giant"].includes(deed));
    // Another deed than the last two; when none is left, than the last one; when that leaves none either, any that fits
    const bag = [2, 1, 0].map((back) => fitting.filter((deed) => !viewList.slice(Math.max(0, place - back), place).some((one) => one.deed === deed))).find((list) => list.length);
    view.deed = place && bag ? pick(bag) : "soar";
    view.name = pick(VIEWS[view.deed].filter((name) => name !== viewList[place - 1]?.name) .concat(VIEWS[view.deed].length > 1 ? [] : VIEWS[view.deed]));
    view.side = random() < 0.5 ? -1 : 1;
  });
  const viewAt = (t) => viewList.findLast((view) => view.t <= t + 0.001) ?? viewList[0];

  // 3. How far he has come along the street. He stops for a great deed, and each beat pushes him on
  const readHaste = (t) => {
    const beat = beatAt(t);
    let speed = SPEED * (0.4 + 0.75 * clamp(song.read(song.intensity, t)) ** 1.2) + beat.power * Math.exp(-beat.age * 5) * 16;
    for (const feat of featList) speed *= 1 - smooth(feat.rise.from - 0.5, feat.rise.from + 0.35, t) * (1 - smooth(feat.leaveT, feat.leaveT + 1, t));
    return speed;
  };
  const wayList = [0];
  for (let step = 1; step <= song.seconds * STEPS + 2; step += 1) wayList.push(wayList.at(-1) + readHaste(step / STEPS) / STEPS);
  const away = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    return mix(wayList[step], wayList[step + 1], clamp(t * STEPS - step));
  };
  for (const feat of featList) feat.depth = away(feat.landT);

  // 4. Where he is on each beat of a view, and what he meets there
  const spotList = pulseList.map((_, place) => ({x: Math.sin(place * 1.7) * 7, y: 12 + Math.sin(place * 1.1) * 4}));
  const enemyList = [];
  const punchList = [];                                            // {t, half}
  const rollList = [];
  const gazeList = [];                                             // {from, to, enemyList}: his eyes burn in flight
  const carryList = [];
  const addEnemy = (kind, t, at, more = {}) => {
    const enemy = {kind, t, at, seed: random(), move: [0, 0, 0], seen: SEEN_S[kind], ...more};
    enemyList.push(enemy);
    return enemy;
  };
  let hand = 1;
  const punch = (t) => { hand = -hand; punchList.push({t, half: hand}); };
  for (const view of viewList) {
    const {first, end, deed} = view;
    for (let place = first; place < end; place += 1) {
      const turn = place - first;
      const spot = spotList[place];
      const t = timeOf(place);
      const flip = turn % 2 ? 1 : -1;
      const ahead = -(away(t) + 2.6);
      if (deed === "soar") {
        Object.assign(spot, {x: Math.sin(turn * 0.8 + first) * 11, y: 15 + Math.sin(turn * 0.55 + first) * 8});
        if (turn % 4 === 2) rollList.push({from: t, to: timeOf(place + 1), side: flip});
      } else if (deed === "skim") {
        Object.assign(spot, {x: Math.sin(turn * 0.9) * 7, y: 2.7 + (turn % 4 === 3 ? 3 : 0)});
      } else if (deed === "drones") {
        Object.assign(spot, {x: flip * (3 + random() * 9), y: 9 + random() * 13});
        if (turn === 0) continue;
        punch(t);
        addEnemy("drone", t, new THREE.Vector3(spot.x, spot.y, ahead), {move: [flip * -5, 9, 12]});
        if (view.isLoud) addEnemy("drone", (t + timeOf(place + 1)) / 2, new THREE.Vector3(-spot.x, spot.y + 5, ahead - 26), {move: [flip * 6, 5, 9]});
      } else if (deed === "planes") {
        Object.assign(spot, {x: flip * (4 + random() * 6), y: 13 + random() * 12});
        if (turn % 2 === 0) { rollList.push({from: t, to: timeOf(place + 1), side: flip}); continue; }
        punch(t);
        addEnemy(turn % 4 === 3 ? "helicopter" : "jet", t, new THREE.Vector3(spot.x, spot.y, ahead - 1.6), {move: turn % 4 === 3 ? [0, 0, 6] : [flip * 4, 5, 62]});
        if (view.isLoud) addEnemy("jet", t + 0.07, new THREE.Vector3(-spot.x * 1.4, spot.y + 7, ahead - 24), {move: [0, 3, 50]});
      } else if (deed === "tank") {
        Object.assign(spot, turn < 2 ? {x: view.side * 6, y: turn ? 2.5 : 9} : {x: view.side * mix(5, 0, turn / 6), y: 8 + turn * 1.6});
      } else if (deed === "eyes") {
        Object.assign(spot, {x: Math.sin(turn * 0.7) * 5, y: 17 + Math.sin(turn * 0.9) * 3});
      } else {
        const toChest = clamp(turn / 6);
        Object.assign(spot, {x: view.side * (1 - toChest) * 8 * (turn % 2 ? 1 : 0.6), y: turn > 6 ? 17 : mix(9, 21, toChest)});
      }
    }
    if (deed === "tank") {
      // He takes the tank on the second beat, lifts it, throws it on the sixth, and it hits on the seventh
      const [take, lift, away_, hit] = [1, 2, 5, 6].map((turn) => timeOf(first + turn));
      const at = new THREE.Vector3(view.side * 6, 0, -(away(take) + 3.4));
      const target = addEnemy("walker", hit, new THREE.Vector3(-view.side * 5, 0, -(away(hit) + 40)), {move: [0, 0, 5]});
      carryList.push({take, lift, away: away_, hit, at, target: target.at.clone().setY(4.5), turn: random() * 6});
      addEnemy("tank", hit + 0.06, new THREE.Vector3(-view.side * 8, 0, target.at.z - 9), {});
      for (const turn of [7]) if (first + turn < end) addEnemy("helicopter", timeOf(first + turn), new THREE.Vector3(spotList[first + turn].x, spotList[first + turn].y, -(away(timeOf(first + turn)) + 4)), {move: [0, 0, 5]});
      if (first + 7 < end) punch(timeOf(first + 7));
    } else if (deed === "eyes") {
      const burnList = [];
      for (let place = first + 1; place < Math.min(end, first + 7); place += 1) {
        const t = timeOf(place);
        const turn = place - first;
        const side = (turn - 3.5) / 2.5;                            // from left to right
        burnList.push(addEnemy(turn % 3 === 1 ? "walker" : turn % 3 === 2 ? "tank" : "helicopter", t, new THREE.Vector3(side * 13, turn % 3 ? 0 : 10, -(away(t) + 42 + (turn % 2) * 12)), {move: [0, 0, turn % 3 ? 3 : 7]}));
      }
      if (burnList.length) gazeList.push({from: burnList[0].t - 0.24, to: burnList.at(-1).t + 0.2, burnList});
    } else if (deed === "giant") {
      const t = timeOf(first + 6);
      const spot = spotList[first + 6];
      addEnemy("giant", t, new THREE.Vector3(spot.x, 0, -(away(t) + 3)), {move: [0, 0, 7]});
      punch(t);
    }
  }

  // Where he is in a view: from beat to beat, fastest on the beat
  const readStreet = (t, into) => {
    const {number: place, share} = beatAt(t);
    const [before, from, to, after] = [-1, 0, 1, 2].map((step) => spotList[clamp(place + step, 0, spotList.length - 1)]);
    const s = share + (0.5 * Math.sin(share * Math.PI * 2)) / (Math.PI * 2);
    const along = (name) => {
      const [m0, m1] = [(to[name] - before[name]) / 2, (after[name] - from[name]) / 2];
      return (2 * s ** 3 - 3 * s ** 2 + 1) * from[name] + (s ** 3 - 2 * s ** 2 + s) * m0 + (3 * s ** 2 - 2 * s ** 3) * to[name] + (s ** 3 - s ** 2) * m1;
    };
    return into.set(along("x"), Math.max(2.2, along("y") + Math.sin(t * 2.3) * 0.3), -away(t));
  };
  const rockTop = 330;
  const rockSpot = (feat, t, into) => {
    const share = clamp((t - feat.fall.from) / (feat.fall.to - feat.fall.from));
    return into.set(0, mix(rockTop, 1, share ** 1.35), mix(-feat.depth + 62, -feat.depth - 6, share ** 1.1));
  };
  const landedHigh = LANDED_HIP * HERO;
  const spare = new THREE.Vector3();
  // The way in the city; what happens in space has its own
  const readCity = (t, into) => {
    const feat = featAt(t, 0, 1.2);
    readStreet(t, into);
    if (!feat) return into;
    const {rise, fall, landT, leaveT, depth, kind} = feat;
    const up = clamp((t - rise.from) / (rise.to - rise.from));
    if (t < fall.from) {
      const high = kind === "lasers" ? TOP : 420;
      const share = kind === "lasers" ? 1 - (1 - up) ** 3 : up ** 1.5;
      const centre = smooth(0, 0.8, up);
      return into.set(into.x * (1 - centre), mix(into.y, high, share) + (up >= 1 ? Math.sin((t - rise.to) * 1.7) * 0.7 : 0), mix(into.z, -depth, centre));
    }
    if (t < landT + 0.01 && kind === "lasers") {
      const share = clamp((t - fall.from) / (landT - fall.from));
      return into.set(0, mix(TOP, landedHigh, share ** 2.6), -depth - 9 * share ** 1.5);
    }
    if (kind === "rock" && t < landT + 0.3) {
      rockSpot(feat, t, into);
      const dropped = smooth(landT - 0.06, landT + 0.28, t);
      return into.set(0, mix(into.y + ROCK_WIDE * 1.25, landedHigh, dropped), mix(into.z + ROCK_WIDE * 0.62, -depth - 9, dropped));
    }
    const gone = smooth(leaveT, leaveT + 1.1, t);
    spare.copy(into);
    return into.set(0, landedHigh, -depth - 9).lerp(spare, gone ** 1.6);
  };
  const spaceBeat = (feat, t) => {
    const {number: place, share} = beatAt(t);
    return place + share - feat.deed.first;
  };
  const ROCK_AT = new THREE.Vector3(0, 0, -SPACE_STEP * ROCK_BEAT - ROCK_WIDE - 2.2);
  const rockInSpace = (feat, t, into) => {
    const beat = spaceBeat(feat, t);
    const home = Math.max(0, beat - ROCK_BEAT - 1.4);
    return into.copy(ROCK_AT).add(spare.set(0, -home * 1.4, home ** 2 * 13));
  };
  const readSpace = (feat, t, into) => {
    const beat = spaceBeat(feat, t);
    if (beat <= ROCK_BEAT) return into.set(Math.sin(beat * 1.3) * 2 * smooth(ROCK_BEAT, ROCK_BEAT - 1, beat), Math.sin(beat * 0.9) * 1.6 * smooth(ROCK_BEAT, ROCK_BEAT - 1, beat), -beat * SPACE_STEP);
    const round = smooth(ROCK_BEAT + 0.1, ROCK_BEAT + 1.4, beat) * Math.PI;        // round the rock to its other side
    const far = ROCK_WIDE + 2.2;
    rockInSpace(feat, t, into);
    return into.add(spare.set(Math.sin(round) * (far + 1), 0, Math.cos(round) * far));
  };
  const isInSpace = (feat, t) => feat?.kind === "rock" && t >= feat.deed.from && t < feat.deed.to;
  const readSpot = (t, into, legFrom = -1, legTo = 1e9) => {
    const then = clamp(t, legFrom, legTo);
    const feat = featAt(then);
    return isInSpace(feat, then) ? readSpace(feat, then, into) : readCity(then, into);
  };
  const legAt = (t) => {
    const feat = featAt(t);
    if (feat?.kind !== "rock") return [-1, 1e9];
    if (t < feat.deed.from) return [-1, feat.deed.from - 0.001];
    if (t < feat.deed.to) return [feat.deed.from, feat.deed.to - 0.001];
    return [feat.deed.to, 1e9];
  };

  // 5. The circle of his burning eyes
  const readSweep = (feat, t) => {
    const {number: place, share} = beatAt(t);
    const beat = clamp((place - feat.deed.first + share + (0.6 * Math.sin(share * Math.PI * 2)) / (Math.PI * 2)) / feat.beats.deed);
    return mix(SWEEP[0], SWEEP[1], t < feat.deed.from ? 0 : t >= feat.deed.to ? 1 : beat);
  };
  // Where the beams end: at the front of the towers beside the street, or far down the street
  const readBurn = (feat, turn, into) => {
    const reach = Math.min((STREET + 1) / Math.max(0.001, Math.abs(Math.sin(turn))), 128);
    return into.set(Math.sin(turn) * reach, reach > 100 ? 1 : 24 * smooth(120, 60, reach) + 1, -feat.depth - Math.cos(turn) * reach);
  };
  const findSweepTime = (feat, x, z) => {
    if (!feat.turnList) feat.turnList = Array.from({length: 600}, (_, step) => { const t = mix(feat.deed.from, feat.deed.to, step / 599); return {t, turn: readSweep(feat, t)}; });
    let turn = Math.atan2(x, -(z + feat.depth));
    if (turn < SWEEP[0]) turn += Math.PI * 2;
    return feat.turnList.find((item) => item.turn >= turn)?.t ?? feat.deed.to;
  };

  // 6. The city, and when each tower falls
  const ruinDict = new Map();
  for (const view of viewList) {
    if (!view.isLoud) continue;
    for (let place = view.first; place < view.end; place += 1) {   // on each beat of a loud view a tower ahead of him bursts
      const key = `${Math.round((away(timeOf(place)) + 58) / ROW_GAP)}:${place % 2 ? 1 : -1}`;
      if (!ruinDict.has(key)) ruinDict.set(key, timeOf(place));
    }
  }
  const findFall = (row, side, lane) => {
    let t = lane ? Infinity : ruinDict.get(`${row}:${side}`) ?? Infinity;
    for (const feat of featList) {
      const far = -row * ROW_GAP + feat.depth;
      if (Math.abs(far) > (feat.kind === "lasers" ? 176 : 112)) continue;
      const x = side * (STREET + 12 + lane * 27);
      t = Math.min(t, feat.kind === "lasers" ? findSweepTime(feat, x, -row * ROW_GAP) + lane * 0.12 : feat.landT + Math.hypot(x, far) / 105);
    }
    return t;
  };
  const fallDict = new Map();
  const readFall = (row, side, lane) => {
    const key = `${row}:${side}:${lane}`;
    if (!fallDict.has(key)) fallDict.set(key, findFall(row, side, lane));
    return fallDict.get(key);
  };
  const world = new THREE.Group();
  const street = new THREE.Group();                                // all that is in the city; it is hidden in space
  const city = buildMegacity({song, random, isTall, tone: new THREE.Matrix3().set(...TONE), gold: 1, readTower: (row, side, lane, t) => readRuin(t - readFall(row, side, lane)),
                              isStreetFree: (depth, t) => !featList.some((feat) => t > feat.rise.from - 1.5 && t < feat.leaveT + 14 && Math.abs(depth - feat.depth) < 80)});
  street.add(city.world);
  world.add(street);
  scene.add(...city.partList, world);
  const searchlights = buildSearchlights(LIGHTS, 190);
  street.add(searchlights.mesh);

  // 7. Light: the white-blue sun from the front, a cold sky, what explodes, and a little light that goes with him
  const mirrored = new THREE.Scene();
  mirrored.add(city.sky.clone());
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.01, 1, 1000).texture;
  const sky = new THREE.HemisphereLight(0x8fb0e8, 0x1c2436, 1.15);
  const key = new THREE.DirectionalLight(0xd8e6ff, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 240});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.06;
  const sun = new THREE.DirectionalLight(0x9cc8ff, 3);
  sun.position.set(0, 24, -100);
  const blastLightList = [0, 1].map(() => new THREE.PointLight(0xff9a48, 0, 170, 1.15));
  const heroLight = new THREE.PointLight(0xffe6c8, 0, 16, 1.6);
  const eyeLight = new THREE.PointLight(0xff3a18, 0, 90, 1.2);
  const rimLightList = [0x9cc6ff, 0xb48cff].map((colour) => new THREE.PointLight(colour, 0, 13, 1.4));       // behind him, so his edge stands out of the night
  scene.add(sky, key, key.target, sun, ...blastLightList, heroLight, eyeLight, ...rimLightList);

  // 8. Space, and the rock that comes back from it
  const space = buildSpace(random, {earthAt: [30, -225, 395], giantAt: [128, 6, -SPACE_STEP * 3.6], stoneLine: SPACE_STEP * 8});
  const rock = buildRock(random);
  world.add(space.group, rock.group);

  // 9. The army that waits where a great deed ends
  for (const feat of featList) {
    const {depth, landT, kind} = feat;
    const placeList = [["tank", -9, 24], ["tank", 10, 34], ["walker", -14, 8], ["walker", 13, -2], ["tank", -7, -26], ["walker", 8, -34], ["tank", 14, -52], ["walker", -13, -50]];
    for (const [name, x, z] of placeList) {
      const at = new THREE.Vector3(x, 0, -depth + z);
      const t = kind === "lasers" ? findSweepTime(feat, x, at.z) : landT + Math.hypot(x, z + 6) / 130;
      addEnemy(name, t, at, {seen: 14, move: [0, 0, 0], yaw: Math.atan2(-x, -z)});
    }
    if (kind === "rock") addEnemy("giant", landT, new THREE.Vector3(3, 0, -depth - 11), {seen: 5, move: [0, 0, 1.5]});
    else for (let place = 0; place < 6; place += 1) {
      const turn = mix(-0.45, 1.45, place / 5) * Math.PI;
      const at = new THREE.Vector3(Math.sin(turn) * 21, 34 + (place % 3) * 9, -depth - Math.cos(turn) * 27);
      addEnemy(place % 2 ? "jet" : "helicopter", findSweepTime(feat, at.x, at.z), at, {seen: 6, move: place % 2 ? [0, 0, 22] : [0, 0, 3]});
    }
  }
  enemyList.sort((one, two) => one.t - two.t);
  const paint = {hull: buildMetal(0x7d2430, {metalness: 0.6, roughness: 0.38, plate: 0.9, wear: 0.7}), dark: buildMetal(0x20222a, {metalness: 0.8, roughness: 0.4, plate: 0.8, wear: 0.4}),
                 eye: new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 0.25, 0.12)}), glow: new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 0.35, 0.1)})};
  const BUILD = {jet: buildJet, helicopter: buildHelicopter, tank: buildTank, walker: buildWalker, giant: buildEnemyRobot,
                 drone: () => { const {model, ring} = buildDrone(paint); return {model, move(t, seed) { ring.rotation.z = t * 5 + seed * 6; model.rotation.set(Math.sin(t * 2 + seed * 8) * 0.25, Math.sin(t * 1.6 + seed * 5) * 0.4, 0); }}; }};
  const poolDict = Object.fromEntries(Object.keys(BUILD).map((kind) => {
    const most = Math.max(1, ...enemyList.filter((enemy) => enemy.kind === kind).map((enemy) => enemyList.filter((other) => other.kind === kind && other.t > enemy.t - 0.001 && other.t - other.seen < enemy.t).length));
    return [kind, Array.from({length: Math.min(most, 9)}, () => {
      const machine = BUILD[kind]();
      const holder = new THREE.Group();
      holder.add(machine.model);
      holder.scale.setScalar(SIZES[kind]);
      street.add(holder);
      return {...machine, holder};
    })];
  }));
  const carried = buildTank();
  carried.model.scale.setScalar(SIZES.tank);
  street.add(carried.model);
  const readEnemy = ({t: end, at, move}, t, into) => {
    const left = Math.max(0, end - t);
    return into.set(at.x - move[0] * left, Math.max(0, at.y + move[1] * left ** 1.5 * 0.7), at.z - move[2] * left);
  };

  // 10. All that burns, worked out before the first picture
  const [fireList, mistList, sparkList, stoneList, metalList, lightList, blastList, ringList] = Array.from({length: 8}, () => []);
  const ball = (t, {x, y, z}, size, life, more = {}) => fireList.push({t, x, y, z, size, life, seed: random(), ...more});
  const smoke = (t, at, size, life, more = {}) => ball(t, at, size, life, {cold: 1, ...more});
  const near = ({x, y, z}, wide, high = wide) => ({x: x + (random() - 0.5) * wide, y: Math.max(1, y + (random() - 0.5) * high), z: z + (random() - 0.5) * wide});
  const burst = (t, at, force) => {
    ball(t, at, 6.2 * force, 0.8);
    for (let place = 0; place < 2 + force * 2; place += 1) ball(t + 0.04 * place, near(at, 7 * force), (4 + random() * 4) * force, 1);
    smoke(t + 0.18, near(at, 4), 8 * force, 2, {move: [random() * 6 - 3, 4, 0]});
    metalList.push({...at, t, count: Math.round(26 * force), whole: true, size: 0.8 * Math.sqrt(force)});
    sparkList.push({...at, t, colour: 0xff8a2a, count: Math.round(200 * force), speed: 50, life: 1, size: 2.3}, {...at, t, colour: 0xffe6b0, count: 24, speed: 16, life: 0.4, size: 8});
    lightList.push({t, spot: new THREE.Vector3(at.x, at.y, at.z), power: 1.5 * force, fall: 5});
  };
  for (const enemy of enemyList) burst(enemy.t, {x: enemy.at.x, y: enemy.at.y + HIGH[enemy.kind], z: enemy.at.z}, FORCE[enemy.kind]);
  for (const carry of carryList) {
    burst(carry.hit, carry.target, 1.5);
    smoke(carry.take, {x: carry.at.x, y: 1, z: carry.at.z}, 6, 1.4, {move: [4, 2, 0]});
    smoke(carry.take, {x: carry.at.x, y: 1, z: carry.at.z}, 6, 1.4, {move: [-4, 2, 0]});
    stoneList.push({x: carry.at.x, y: 1, z: carry.at.z, t: carry.take, count: 26, whole: true, size: 0.6});
  }
  const lastRow = (away(song.seconds) + 640) / ROW_GAP;
  for (let row = -6; row < lastRow; row += 1) for (const side of [-1, 1]) for (const lane of [0, 1]) {
    const t = readFall(row, side, lane);
    if (t === Infinity || t > song.seconds) continue;
    const {x, high} = city.readTowerForm(row, side, lane);
    const foot = {x: x - side * 9, y: 5, z: -row * ROW_GAP};
    for (let puff = 0; puff < 3 - lane * 2; puff += 1) smoke(t + 0.15 + puff * 0.28, near({...foot, y: 5 + puff * 5}, 16, 6), 14 + random() * 8, 2.6 + random(), {move: [-side * (5 + random() * 7), 3 + random() * 4, 0]});
    if (lane) continue;
    stoneList.push({x: x - side * 11, y: high * 0.35, z: foot.z, t, count: 24, size: 2});
    for (let floor = 0; floor < 3; floor += 1) ball(t + floor * 0.1, near({x: x - side * 11.5, y: high * (0.2 + floor * 0.22), z: foot.z}, 10), 9 + random() * 6, 0.95);
    lightList.push({t, spot: new THREE.Vector3(x - side * 14, 18, foot.z), power: 1.7, fall: 4});
  }
  const spot = new THREE.Vector3();
  const spot2 = new THREE.Vector3();
  const FRONT = new THREE.Vector3(0, 0, -1);
  for (const feat of featList) {
    const {rise, deed, fall, landT, depth, kind} = feat;
    // He leaves the ground's air behind him
    readCity(rise.from, spot);
    ringList.push(...[0.02, 0.16, 0.32].map((late) => ({t: rise.from + late, at: readCity(rise.from + late, new THREE.Vector3()), way: new THREE.Vector3(0, 1, 0), size: 9 + late * 9})));
    for (let puff = 0; puff < 12; puff += 1) smoke(rise.from + random() * 0.15, {x: Math.sin(puff) * 4, y: 2, z: -depth + Math.cos(puff) * 4 + 6}, 6 + random() * 4, 1.6, {move: [Math.sin(puff * 0.52) * 20, 2, Math.cos(puff * 0.52) * 20]});
    if (kind === "lasers") {
      for (let t = deed.from; t < deed.to; t += 0.045) {
        const at = readBurn(feat, readSweep(feat, t), spot);
        ball(t + 0.05, near(at, 6), 8 + random() * 7, 0.9);
        sparkList.push({x: at.x, y: at.y, z: at.z, t, colour: 0xff7a2a, count: 34, speed: 42, life: 0.9, size: 2.6});
        if (random() < 0.3) smoke(t + 0.2, near(at, 8), 15, 2.4, {move: [0, 6, 0]});
      }
      for (let place = 0; place < feat.beats.deed; place += 1) {    // the greatest bursts are on the beats
        const t = timeOf(deed.first + place);
        const at = readBurn(feat, readSweep(feat, t), spot).clone();
        for (let part = 0; part < 7; part += 1) ball(t + part * 0.03, near({x: at.x, y: at.y + 6, z: at.z}, 24, 26), 14 + random() * 10, 1.2);
        sparkList.push({x: at.x, y: at.y + 4, z: at.z, t, colour: 0xffb04a, count: 420, speed: 85, life: 1.4, size: 3.2});
        lightList.push({t, spot: at, power: 5, fall: 3.2});
      }
    } else {
      for (let puff = 0; puff < 70; puff += 1) {                    // the clouds he goes through, up and down
        const turn = random() * 6.28;
        const isDown = puff % 2;
        mistList.push({t: isDown ? fall.from - 0.05 : rise.from + 0.25, x: Math.cos(turn) * (9 + random() * 60), y: 150 + random() * 60, z: -depth + (isDown ? 34 : 0) + Math.sin(turn) * (9 + random() * 60), size: 16 + random() * 18, life: 4.6, seed: random(), cold: 1});
      }
      for (let t = fall.from; t < landT; t += 0.02) {               // the tail of the falling rock
        const at = rockSpot(feat, t, spot);
        ball(t, near(at, 4), 5 + random() * 4, 0.8, {move: [0, 26, 8]});
        if (random() < 0.4) smoke(t + 0.1, near(at, 5), 7, 1.8, {move: [0, 20, 6]});
        sparkList.push({x: at.x, y: at.y, z: at.z, t, colour: 0xff9a3a, count: 12, speed: 20, life: 1, size: 2.6});
      }
    }
    // The landing: a crater, dust in a ring, stones, and for the rock a blast that takes the whole place
    const foot = {x: 0, y: 1, z: -depth - 9};
    blastList.push({t: landT, x: 0, z: foot.z});
    const force = kind === "rock" ? 2.4 : 1;
    if (kind === "rock") {
      ball(landT, {...foot, y: 10}, 46, 1.7);
      ball(landT + 0.08, {...foot, y: 28}, 34, 1.8);
      for (let part = 0; part < 22; part += 1) ball(landT + part * 0.04, near({...foot, y: 14}, 62, 30), 15 + random() * 13, 1.3 + random() * 0.5);
      stoneList.push(...[0, 1, 2, 3].map((part) => ({...near(foot, 6), y: 4, t: landT + part * 0.02, count: 60, whole: true, size: 1.1})));
      sparkList.push({...foot, y: 4, t: landT, colour: 0xff8a2a, count: 2400, speed: 125, life: 2, size: 4, lift: 1.1});
    }
    for (let part = 0; part < 34; part += 1) {
      const turn = (part / 34) * Math.PI * 2;
      const fast = (24 + random() * 20) * Math.sqrt(force);
      smoke(landT + 0.02 + random() * 0.05, {x: foot.x + Math.sin(turn) * 5, y: 1.6, z: foot.z + Math.cos(turn) * 5}, (5 + random() * 4) * Math.sqrt(force), 1.7 + random() * 0.8, {move: [Math.sin(turn) * fast, 3 + random() * 4, Math.cos(turn) * fast]});
    }
    stoneList.push({...foot, t: landT, count: 70, whole: true, size: 0.8});
    sparkList.push({...foot, t: landT, colour: 0xffa040, count: 260, speed: 46, life: 1.2, size: 1.6, lift: 0.7});
    lightList.push({t: landT, spot: new THREE.Vector3(0, 7, foot.z), power: kind === "rock" ? 8 : 1.3, fall: kind === "rock" ? 1.5 : 2.6});
  }
  // The wall of sound breaks on the loud beats of a view
  for (const view of viewList) for (let place = view.first + 1; place < view.end; place += view.isLoud ? 1 : 2) {
    const t = timeOf(place);
    const at = readStreet(t, new THREE.Vector3());
    ringList.push({t, at, way: FRONT.clone(), size: 3 + pulseList[place].s * 5});
  }
  for (const list of [ringList, lightList, blastList]) list.sort((one, two) => one.t - two.t);
  const fireballs = buildFireballs(fireList, {most: 200, softGround: true, clear: 7});
  const mist = buildFireballs(mistList, {most: 70, heat: [[0.3, 0.42, 0.62], [0.5, 0.64, 0.85], [0.8, 0.9, 1]], mist: [0.36, 0.48, 0.68]});
  const sparks = buildSparks(sparkList, random, {drag: 2.4, fall: 15});
  const stones = buildDebris(stoneList, random, STONE, {isMetal: true});
  const metals = buildDebris(metalList, random, [0x7d2430, 0x20222a, 0x93a09b], {isMetal: true});
  const blasts = buildBlasts(blastList);
  const booms = buildBooms(ringList);
  street.add(stones, metals, sparks, mist, fireballs, booms.group, ...blasts.partList);

  // The ground breaks where he lands
  const crater = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: {age: {value: 0}, seed: {value: 0}},
    vertexShader: "varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float age, seed; varying vec2 at;
      float chance(float p) { return fract(sin(p * 127.1 + seed) * 43758.5453); }
      float soft(float p) { float i = floor(p), f = fract(p); return mix(chance(i), chance(i + 1.0), f * f * (3.0 - 2.0 * f)); }
      void main() {
        float far_ = length(at), turn = atan(at.x, at.y) / 6.2832 + 0.5, grown = smoothstep(0.0, 0.16, age);
        float crack = 0.0;
        for (int number = 0; number < 15; number++) {
          float one = float(number), from = (one + chance(one) * 0.8) / 15.0, long_ = (0.45 + chance(one + 40.0) * 0.55) * grown;
          float bend = (soft(far_ * 9.0 + one * 7.0) - 0.5) * 0.05 + (soft(far_ * 27.0 + one * 3.0) - 0.5) * 0.016;
          float off = abs(fract(turn - from - bend + 0.5) - 0.5) * far_ * 6.2832;
          crack = max(crack, smoothstep(0.0065, 0.002, off - 0.005 * (1.0 - far_ / long_)) * step(far_, long_));
        }
        for (int number = 1; number < 4; number++) { float at_ = float(number) * 0.17 + (soft(turn * 13.0 + float(number) * 9.0) - 0.5) * 0.07; crack = max(crack, smoothstep(0.006, 0.002, abs(far_ - at_)) * step(0.35, soft(turn * 21.0 + float(number))) * grown); }
        float pit = smoothstep(0.3, 0.02, far_);
        vec3 glow = mix(vec3(1.0, 0.3, 0.05), vec3(1.6, 1.0, 0.5), exp(-age * 2.0)) * crack * exp(-far_ * 4.5) * exp(-age * 0.8) * (0.55 + 0.9 * soft(far_ * 23.0 + turn * 60.0)) * 2.4;
        gl_FragColor = vec4(glow, clamp(max(crack * 0.92, pit * 0.6), 0.0, 1.0) * smoothstep(1.0, 0.8, far_));
      }`}));
  street.add(crater);

  // 11. The hero and his eyes
  const hero = buildHero();
  hero.group.scale.setScalar(HERO);
  world.add(hero.group, hero.cape);
  const beamList = [-1, 1].flatMap((half) => [[0.34, [1.5, 0.14, 0.05], 2.2], [0.11, [7, 2.6, 1.6], 1]].map(([wide, colour, power]) => ({half, part: buildBeamPart(wide, colour, power), isCore: power === 1})));
  world.add(...beamList.map((beam) => beam.part));
  const spotGlow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), buildLight(0xff8a50));
  world.add(spotGlow);
  // The white of a cloud or of the air of the Earth, between the city and space
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({color: 0xcfe2ff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false}));
  veil.renderOrder = 20;
  scene.add(veil);

  // How he holds himself. `stand` is how upright he is, 0 to 1; `yaw` where he looks then, more to the right
  const [velocity, ahead, back, side_, before, after] = Array.from({length: 6}, () => new THREE.Vector3());
  const basis = new THREE.Matrix4();
  const [flying, standing] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const euler = new THREE.Euler();
  const readAct = (t) => {
    const feat = featAt(t);
    const beat = beatAt(t);
    if (feat) {
      if (feat.kind === "lasers" && t >= feat.rise.to - 0.3 && t < feat.fall.from + 0.12) {
        const calm = smooth(feat.rise.to - 0.3, feat.rise.to + 0.1, t) * (1 - smooth(feat.fall.from - 0.08, feat.fall.from + 0.12, t));
        const angry = smooth(feat.deed.from - 0.55, feat.deed.from, t);
        const yaw = mix(0, SWEEP[0], smooth(feat.deed.from - 0.3, feat.deed.from - 0.02, t));
        const sweep = t >= feat.deed.from ? readSweep(feat, t) : yaw;
        const lateYaw = t >= feat.deed.from ? readSweep(feat, Math.max(feat.deed.from, t - 0.1)) : yaw;
        const pose = {...blendPose(POSES.hover, POSES.gaze, angry), look: clamp(sweep - lateYaw, -0.9, 0.9)};
        pose.up = mix(0.02, -0.52, smooth(feat.deed.from - 0.2, feat.deed.from, t));
        return {stand: calm, yaw: lateYaw, pose: blendPose(POSES.fly, pose, calm), heat: smooth(feat.wait.from + 0.25, feat.deed.from - 0.35, t) * (1 - smooth(feat.deed.to, feat.deed.to + 0.25, t))};
      }
      if (t >= feat.landT - 0.16) {
        const down = smooth(feat.landT - 0.16, feat.landT, t) * (1 - smooth(feat.leaveT - 0.1, feat.leaveT + 0.35, t));
        const settle = Math.exp(-(t - feat.landT) * 5) * (t > feat.landT ? 1 : 0);
        const pose = blendPose(POSES.fly, POSES.land, down);
        pose.up -= 0.75 * down * (1 - smooth(feat.landT + 0.5, feat.landT + 1, t));      // he looks at the ground first, and then up
        pose.lean += settle * 0.12;
        return {stand: down, yaw: 0, pose, heat: 0};
      }
      if (feat.kind === "rock") {
        const beats = isInSpace(feat, t) ? spaceBeat(feat, t) : 0;
        const holds = isInSpace(feat, t) ? smooth(ROCK_BEAT - 0.7, ROCK_BEAT - 0.1, beats) : t >= feat.fall.from ? 1 : 0;
        return {stand: 0, yaw: 0, pose: blendPose(POSES.fly, POSES.dash, holds), heat: 0, aim: holds > 0.5 ? "rock" : null};
      }
      return {stand: 0, yaw: 0, pose: t >= feat.fall.from ? blendPose(POSES.gaze, POSES.dash, smooth(feat.fall.from, feat.fall.from + 0.3, t)) : POSES.fly, heat: 0};
    }
    const carry = carryList.find((item) => t > item.take - 0.35 && t < item.away + 0.6);
    if (carry) {
      const holds = smooth(carry.take - 0.3, carry.take, t) * (1 - smooth(carry.away + 0.15, carry.away + 0.6, t));
      const thrown = smooth(carry.away - 0.1, carry.away + 0.04, t);
      const drawn = smooth(carry.away - 0.4, carry.away - 0.12, t) * (1 - thrown);
      const pose = blendPose(POSES.lift, POSES.throw, thrown);
      pose.lean -= drawn * 0.4;
      return {stand: holds * 0.88, yaw: 0, pose: blendPose(POSES.fly, pose, holds), heat: 0};
    }
    const gaze = gazeList.find((item) => t > item.from - 0.4 && t < item.to + 0.3);
    if (gaze) {
      const much = smooth(gaze.from - 0.4, gaze.from, t) * (1 - smooth(gaze.to, gaze.to + 0.3, t));
      const pose = blendPose(POSES.fly, {...POSES.gaze, up: 0.75, lean: -0.1}, much);
      return {stand: much * 0.35, yaw: 0, pose, heat: much};
    }
    const blow = punchList.find((item) => t > item.t - 0.36 && t < item.t + 0.36);
    if (blow) {
      const much = smooth(blow.t - 0.36, blow.t - 0.2, t) * (1 - smooth(blow.t + 0.14, blow.t + 0.36, t));
      return {stand: 0, yaw: 0, pose: blendPose(POSES.fly, readPunch(blow.half, smooth(blow.t - 0.1, blow.t - 0.005, t)), much), heat: 0};
    }
    return {stand: 0, yaw: 0, pose: {...POSES.fly, look: Math.sin(beat.number * 2.4) * 0.25 * smooth(0, 0.4, beat.share)}, heat: 0};
  };
  const readWind = (t, leg, into) => {
    readSpot(t - 0.02, before, ...leg);
    readSpot(t + 0.02, after, ...leg);
    return into.copy(before).sub(after).multiplyScalar(1 / 0.04);
  };
  const placeHero = (t, act) => {
    const leg = legAt(t);
    readSpot(t, hero.group.position, ...leg);
    readWind(t, leg, velocity).negate();
    if (act.aim === "rock") ahead.copy(rock.group.position).sub(hero.group.position).normalize();
    else if (velocity.length() > 0.5) ahead.copy(velocity).normalize();
    else ahead.set(0, 0, -1);
    // His back is up in level flight; when he goes straight up it is behind him, straight down before him
    readWind(t + 0.12, leg, spare);
    const bank = clamp((-spare.x - velocity.x) * 0.03, -1.1, 1.1);
    back.set(bank, 1 - Math.abs(ahead.y) * 0.98, ahead.y * (ahead.z > 0.3 && act.aim !== "rock" ? -1 : 1));
    if (act.aim === "rock" && isInSpace(featAt(t), t)) back.set(0, 1, 0);
    side_.crossVectors(ahead, back).normalize();
    back.crossVectors(side_, ahead).normalize();
    basis.makeBasis(side_, ahead, back);
    flying.setFromRotationMatrix(basis);
    const roll = rollList.find((item) => t >= item.from && t < item.to);
    if (roll && !featAt(t)) flying.multiply(standing.setFromAxisAngle(spare.set(0, 1, 0), roll.side * Math.PI * 2 * smooth(roll.from, roll.to, t)));
    standing.setFromEuler(euler.set(0, -act.yaw, 0));
    hero.group.quaternion.copy(flying).slerp(standing, act.stand);
    hero.pose(act.pose);
    hero.showCape(t, (late, into) => {
      readWind(t - late, leg, into);
      into.x += Math.sin(t * 1.3) * 2;
      into.z += 5 + Math.sin(t * 0.9) * 2;
      const feat = featAt(t);
      if (feat && t > feat.landT) into.z += 34 * Math.exp(-(t - feat.landT) * 1.3);       // the blast lifts the cape
      return into;
    });
  };

  // 12. The camera
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const wider = isTall ? 1.12 : 1;
  const cityViews = {
    behind: (him, side, age) => { eye.set(him.x * 0.9 + side * 1.5, him.y + 1.7, him.z + 5.6 * wider - age * 0.15); look.set(him.x, him.y + 0.6, him.z - 11); },
    front: (him, side, age) => { eye.set(him.x + side * (2.6 - age * 0.65), him.y - 0.6 + age * 0.25, him.z - 5 * wider - age * 0.12); look.set(him.x, him.y + 0.15, him.z); },
    beside: (him, side, age) => { eye.set(him.x + side * 4 * wider, him.y + 0.4, him.z - 2.9 + age * 0.7); look.set(him.x, him.y + 0.2, him.z - 0.8); },
    low: (him, side, age) => { eye.set(him.x + side * 3.4, 1.2, him.z + 4.6 - age * 0.6); look.set(him.x, him.y + 0.6, him.z - 4); },
    above: (him, side, age) => { eye.set(him.x + side * (1.6 - age * 0.3), him.y + 3.9, him.z + 3.8 * wider); look.set(him.x, him.y - 0.4, him.z - 3.6); },
  };
  const spaceView = (him, beat) => {
    if (beat < 2.6) { eye.set(him.x + 3.2 - beat * 1.7, him.y + 1.7 - beat * 0.5, him.z - 8 * wider); look.set(him.x + 0.4, him.y - 0.2, him.z + 6); }
    else if (beat < ROCK_BEAT - 0.6) { eye.set(him.x - 8 * wider, him.y + 0.8, him.z + 3.2 - (beat - 2.6) * 1.4); look.set(him.x + 5, him.y + 0.8, him.z - 3.5); }
    else if (beat < ROCK_BEAT + 1) { const age = beat - ROCK_BEAT; eye.set(-13 * wider + age, 3.4, ROCK_AT.z + 11 - age * 3); look.set(0, 0.2, ROCK_AT.z + 1.5); }
    else { eye.set(him.x - 6.4 * wider, him.y + 5, him.z - 13 * wider); look.set(him.x + 1.5, him.y + 0.8, him.z + 9); }
  };
  const placeCamera = (t, him) => {
    const feat = featAt(t);
    camera.up.set(0, 1, 0);
    if (!feat) {
      const view = viewAt(t);
      cityViews[view.name](him, view.side, t - view.t);
      return 58;
    }
    const {kind, rise, deed, fall, landT, depth, side} = feat;
    if (isInSpace(feat, t)) { spaceView(him, spaceBeat(feat, t)); return 56; }
    if (t < rise.to - (kind === "rock" ? 0 : 0.08)) {                // from the ground, he goes up past the lens
      const up = clamp((t - rise.from) / (rise.to - rise.from));
      if (kind === "rock" && up > 0.5) { eye.set(him.x + 2.5, him.y + 9, him.z + 5); look.set(him.x, him.y - 3, him.z); camera.up.set(0, 0, -1); return 66; }
      eye.set(side * 4.5, 2.2, -depth + 11);
      look.set(him.x * 0.8, him.y + 1, him.z);
      return 66;
    }
    if (kind === "lasers" && t < deed.from - 0.02) {                 // the moment in the air: close to his face and his name
      const age = clamp((t - rise.to) / (deed.from - rise.to));
      eye.set(him.x + side * mix(2.1, 0.9, age), him.y + mix(0.9, 1.25, age), him.z - mix(5.4, 2.5, age ** 0.8) * wider);
      look.set(him.x, him.y + mix(0.55, 1.12, age), him.z);
      return 50;
    }
    if (kind === "lasers" && t < fall.from) {
      const beat = (beatAt(t).number + beatAt(t).share - deed.first) / feat.beats.deed;
      const turn = readSweep(feat, Math.max(deed.from, t - 0.14));
      if (beat < 0.5) {                                             // over his shoulder, turning with him
        eye.set(him.x - Math.sin(turn - 0.2) * 8.4 * wider, him.y + 3.6, him.z + Math.cos(turn - 0.2) * 8.4 * wider);
        look.set(him.x + Math.sin(turn) * 13, him.y - 7.5, him.z - Math.cos(turn) * 13);
        return 62;
      }
      eye.set(him.x + side * 3.6, him.y + 2.6 - (beat - 0.5) * 2.4, him.z + (7.4 - (beat - 0.5) * 2.4) * wider);        // and the whole city that burns round him
      look.set(him.x, him.y - 2.2, him.z - 7);
      return 64;
    }
    if (kind === "rock" && t < landT - 0.02) {
      const share = clamp((t - fall.from) / (landT - fall.from));
      if (share < 0.62) { eye.set(him.x + 9, him.y + 12, him.z + 9); look.set(him.x - 1, him.y - 8, him.z - 5); return 62; }    // down on the city with him
      eye.set(side * 3, 2.6, -depth - 84);                          // behind his enemies, looking up at it
      look.set(0, Math.max(9, him.y * 0.62), -depth);
      return 64;
    }
    if (kind === "lasers" && t < landT - 0.3) {                      // down with him
      eye.set(him.x + 1.5, him.y + 9.5, him.z + 5.5);
      look.set(him.x, him.y - 6, him.z - 2.5);
      return 64;
    }
    const age = Math.max(0, t - landT);
    const far = kind === "rock" ? 15 * Math.exp(-age * 2.6) : 0;
    eye.set(side * (1.9 - age * 0.3), 1.15 + age * 0.12 + far * 0.4, -depth - 9 - (6.6 - age * 0.6) * wider - far);
    look.set(0, t < landT ? mix(1.2, him.y, 0.55) : 1.2 + far * 0.3, -depth - 9);
    return 52;
  };

  return {draw(t, now) {
    const feat = featAt(t);
    const inSpace = isInSpace(feat, t);
    const way = inSpace ? 0 : away(t);
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    world.position.z = way;
    street.visible = !inSpace;
    space.group.visible = inSpace;
    for (const part of city.partList) part.visible = !inSpace;
    scene.fog.density = inSpace ? 0 : 0.0021;
    scene.background.setHex(inSpace ? 0x01020a : FOG);

    // 1. The rock first, since he holds it; then he
    const isFalling = feat?.kind === "rock" && t >= feat.fall.from && t < feat.landT + 0.02;
    rock.group.visible = inSpace || isFalling;
    let heat = 0;
    if (inSpace) {
      rockInSpace(feat, t, rock.group.position);
      heat = smooth(feat.beats.deed - 1.3, feat.beats.deed, spaceBeat(feat, t)) * 0.8;
      rock.show(t, heat, spot.set(0, 0, 1));
    } else if (isFalling) {
      rockSpot(feat, t, rock.group.position);
      rock.show(t, 1, spot.set(0, -0.95, -0.3));
    }
    const act = readAct(t);
    placeHero(t, act);
    hero.shine(0.75 + beat * 1.5, act.heat);
    const him = hero.group.position;

    // 2. What he carries, and his enemies
    const carry = carryList.find((item) => t > item.take - 3 && t < item.hit);
    carried.model.visible = Boolean(carry) && !inSpace;
    if (carry) {
      const hold = (when, into) => { readSpot(when, into); into.y += 1.02 * HERO; return into; };
      if (t < carry.take) { carried.model.position.copy(carry.at); carried.model.rotation.set(0, 0, 0); }
      else if (t < carry.away) {
        const up = smooth(carry.take, carry.lift, t);
        hold(t, spot);
        carried.model.position.set(mix(carry.at.x, spot.x, up), mix(spot.y - 3.2, spot.y, up), spot.z - mix(1.6, 0.1, up));
        carried.model.rotation.set(0.06 * Math.sin(t * 5), 0.5 * up, 0.08 * Math.sin(t * 3.7));
      } else {
        const share = (t - carry.away) / (carry.hit - carry.away);
        carried.model.position.copy(hold(carry.away, spot)).lerp(carry.target, share);
        carried.model.position.y += share * (1 - share) * 14;
        carried.model.rotation.set(share * 7, 0.5, share * 4);
      }
      carried.move(t, 0.3);
    }
    for (const [kind, pool] of Object.entries(poolDict)) {
      const seenList = enemyList.filter((enemy) => enemy.kind === kind && enemy.t > t && t > enemy.t - enemy.seen).slice(0, pool.length);
      pool.forEach(({holder, move}, place) => {
        const enemy = seenList[place];
        holder.visible = Boolean(enemy);
        if (!enemy) return;
        readEnemy(enemy, t, holder.position);
        holder.rotation.y = enemy.yaw ?? 0;
        holder.scale.setScalar(SIZES[kind] * smooth(enemy.t - enemy.seen, enemy.t - enemy.seen + 0.3, t));
        move(t, enemy.seed);
      });
    }

    // 3. His eyes
    const gaze = gazeList.find((item) => t > item.from && t < item.to);
    const isSweeping = feat?.kind === "lasers" && t >= feat.deed.from && t < feat.deed.to;
    const isBurning = Boolean(gaze || isSweeping);
    if (isSweeping) readBurn(feat, readSweep(feat, t), spot2);
    else if (gaze) {
      const next = gaze.burnList.findIndex((enemy) => enemy.t > t);
      const [from, to] = [gaze.burnList[Math.max(0, (next < 0 ? gaze.burnList.length : next) - 1)], gaze.burnList[next < 0 ? gaze.burnList.length - 1 : next]];
      const share = from === to ? 1 : smooth(from.t + 0.08, to.t - 0.05, t);
      const middle = (enemy, into) => { readEnemy(enemy, t, into); into.y += HIGH[enemy.kind]; return into; };
      middle(from, spot).lerp(middle(to, spot2), share);
      spot2.copy(spot);
    }
    for (const {half, part, isCore} of beamList) {
      part.visible = isBurning;
      if (!isBurning) continue;
      hero.readEye(half, spot);
      spot.z -= way;
      aimBeam(part, spot, spare.copy(spot2).add(before.set(half * 0.3, 0, 0)), {now: t, wide: (isSweeping ? 0.62 : 0.8) * (1 + beat * 0.5 + Math.sin(t * 71) * 0.1), shine: isCore ? 1 : 0.9});
    }
    spotGlow.visible = isBurning;
    spotGlow.position.copy(spot2);
    spotGlow.scale.setScalar((isSweeping ? 3.4 : 1.7) * (1 + beat * 0.4 + Math.sin(t * 63) * 0.12));
    hero.readEye(0, eyeLight.position);
    eyeLight.position.z -= 0.6;
    eyeLight.intensity = act.heat * (isBurning ? 12 : 1.6);

    // 4. The camera and its shaking
    const wave = blasts.show(t);
    camera.fov = placeCamera(t, him) * (1 - 0.03 * beat) + (feat ? 0 : now.intensity * 7);
    const lastLanded = feat && t > feat.landT ? Math.exp(-(t - feat.landT) * 3) * (feat.kind === "rock" ? 1.6 : 0.8) : 0;
    const shake = (inSpace ? heat * 0.18 : wave.shake * 0.5) + lastLanded + beat * 0.06 + (isSweeping ? 0.22 : 0) + (isFalling ? 0.25 : 0);
    eye.x += Math.sin(t * 61) * shake * 0.6;
    eye.y = inSpace ? eye.y + Math.cos(t * 53) * shake * 0.6 : Math.max(0.7, eye.y + Math.cos(t * 53) * shake * 0.6);
    camera.position.copy(eye).setZ(eye.z + way);
    camera.lookAt(look.x, look.y, look.z + way);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const cover = feat?.kind === "rock" ? Math.max(...[feat.deed.from, feat.deed.to].map((cut) => smooth(cut - 0.3, cut, t) * (1 - smooth(cut, cut + 0.4, t)))) : 0;
    veil.visible = cover > 0.003;
    veil.material.opacity = cover;
    veil.position.copy(camera.position).add(camera.getWorldDirection(spot).multiplyScalar(0.6));
    veil.quaternion.copy(camera.quaternion);

    // 5. Light
    const strongList = lightList.filter((item) => item.t <= t && t - item.t < 2.5).map((item) => ({spot: item.spot, power: item.power * Math.exp(-(t - item.t) * item.fall)})).sort((one, two) => two.power - one.power);
    for (const place of [0, 1]) {
      const {spot: at, power} = inSpace ? {spot: him, power: 0} : strongList[place] ?? {spot: him, power: 0};
      const isEye = place === 1 && isBurning;
      spot.copy(isEye ? spot2 : at).setZ((isEye ? spot2 : at).z + way);
      lightCity(place, spot, isEye ? 2.6 : power, isEye ? [1, 0.2, 0.06] : undefined);
      blastLightList[place].position.copy(spot).add(spare.set(0, 3, 6));
      blastLightList[place].intensity = power * 170;
    }
    cityLight.bolt.value = inSpace ? 0 : now.snare ** 2 * (now.intensity * 0.6 + now.drop * 0.6);
    // His own light goes with the camera: warm from its upper left, two cold ones from behind him
    spot.copy(him).setZ(him.z + way);
    ahead.copy(spot).sub(camera.position).normalize();
    side_.crossVectors(ahead, camera.up).normalize();
    back.crossVectors(side_, ahead);
    heroLight.position.copy(spot).addScaledVector(ahead, -3.4).addScaledVector(side_, -2.2).addScaledVector(back, 2);
    heroLight.intensity = inSpace ? 6 : 24;
    rimLightList.forEach((light, place) => {
      light.position.copy(spot).addScaledVector(ahead, 2.6).addScaledVector(side_, place ? -2.6 : 2.4).addScaledVector(back, place ? 0.4 : 2.4);
      light.intensity = (place ? 9 : 20) * (1 + beat * 0.5);
    });
    scene.environmentIntensity = inSpace ? 0.35 : 1.5;
    sky.intensity = inSpace ? 0 : 1.15;
    sun.intensity = inSpace ? 0 : 3;
    key.intensity = inSpace ? 0 : 2.6;
    key.target.position.set(him.x, him.y > 40 ? him.y : 6, him.z + way);
    key.position.copy(key.target.position).add(spare.set(-34, 74, 30));

    // 6. The city, or space
    if (inSpace) space.show(t, {camera, beat, readBand: (share) => song.bandAt(t, share), home: spot.set(0, 0, 0)});
    else {
      const last = blastList.findLast((item) => item.t <= t);
      const age = last ? t - last.t : 9;
      city.draw(t, now, way, {camera, wave: last ? [last.x, last.z + way, age * 90, Math.exp(-age * 2)] : [0, 0, 0, 0]});
      const firstRow = Math.ceil(way / ROW_GAP) + 3;
      for (let place = 0; place < LIGHTS; place += 1) {
        const [row, side] = [firstRow + Math.floor(place / 2) * 2, place % 2 ? 1 : -1];
        const {x, high} = city.readTowerForm(row, side, 1);
        const much = readFall(row, side, 1) > t ? song.bandAt(t, (((row * 2 + place % 2) * 5) % LIGHTS) / LIGHTS) : 0;
        searchlights.set(place, [x, high * 0.96, -row * ROW_GAP], [0.28 * Math.sin(t * 0.7 + row), side * (0.22 + 0.2 * Math.sin(t * 0.9 + row * 1.7))], clamp(much) ** 1.1 * 0.85);
      }
      searchlights.finish();
      const landed = feat && t >= feat.landT ? feat : feat ? null : feat_.list.findLast((item) => item.landT <= t);
      crater.visible = Boolean(landed) && t - landed.landT < 14;
      if (crater.visible) {
        crater.position.set(0, 0.07, -landed.depth - 9);
        crater.scale.setScalar(landed.kind === "rock" ? 60 : 32);
        crater.material.uniforms.age.value = t - landed.landT;
        crater.material.uniforms.seed.value = landed.land;
      }
      for (const part of [stones, metals, sparks, booms]) part.show(t, camera);
      fireballs.show(t, camera);
      mist.show(t, camera);
    }
    stage.bloom.strength = 0.42 + (inSpace ? 0 : wave.flash * 0.7);
    stage.render(t, now.drop * 0.5 + beat * 0.12 + lastLanded * 0.6 + (isSweeping ? 0.18 : 0));
  }};
}
