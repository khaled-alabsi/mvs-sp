// A fighter plane flies through a rainy city of high towers and shoots its enemies on the drum hits. In each of the loudest parts of the song one of two
// things happens, picked at random: the plane bombs the street (kit/arsenal.js), or a giant monster breaks out of a tower and fights the plane until
// the loud part ends, when it bursts and falls (kit/monster.js).
//
// Every place is one of the `world` group, where the street lies along -z; the group moves so that the plane's part of the street stays near 0.
import * as THREE from "three";
import {buildArsenal, buildBlasts, buildDebris, buildFireballs, buildMissiles} from "../kit/arsenal.js";
import {buildJetFighter} from "../kit/jet.js";
import {HAZE, ROW_GAP, STREET, buildMegacity, cityLight, lightCity, readRuin} from "../kit/megacity.js";
import {buildMetal} from "../kit/metal.js";
import {buildMonster, readSwipe} from "../kit/monster.js";
import {add, buildBox, buildTube} from "../kit/robot.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildBars, buildLight, buildSparks, buildStage} from "../kit/stage.js";

const SPEED = 74;            // units for one step of the song's way
const FIGHT_LEAST = 7;       // a loud part shorter than this has no time for the monster
const FIGHT_LONGEST = 26;    // of a longer one it takes the end
const FALL_S = 3.4;          // from its burst until it lies still
const BRAKE_S = 1.6;         // the plane slows down from the street to the fight
const PASS = 150;            // how much of the street the plane leaves behind during a fight
const BOLT_S = 0.24;
const DRONE_S = 2.4;
const DRONES = 10;
const MISSILE_S = 0.85;
const BREATH_S = 1.5;
const ROUND_BARS = 132;
const TRAIL = 26;
const GREEN = [0.35, 1, 0.38];
const STONE = [0x4a4648, 0x6a6462, 0x35333a, 0x7a726c];
const TOXIC =[[0.02, 0.4, 0.06], [0.2, 1, 0.22], [0.9, 1.5, 0.8]];

// Which loud parts get bombs and which the monster. With two or more that are long enough, a song shows both
function planLoudParts(song, random) {
  const partList = song.findExtremeSpans().map(({from, to}) => ({from, to, end: Math.min(to, song.seconds - FALL_S), hasMonster: random() < 0.5}));
  const longList = partList.filter(({from, end}) => end - from >= FIGHT_LEAST);
  if (longList.length > 1 && longList.every(({hasMonster}) => hasMonster === longList[0].hasMonster)) longList[1 + Math.floor(random() * (longList.length - 1))].hasMonster = !longList[0].hasMonster;
  const bombList = [];
  const fightList = [];
  for (const part of partList) {
    if (!part.hasMonster || !longList.includes(part)) {
      bombList.push({from: part.from, to: part.to});
      continue;
    }
    const latest = part.end - FIGHT_LONGEST;
    const from = latest - part.from > 5 ? song.beats.find((beat) => beat >= latest) ?? latest : part.from;
    if (from > part.from) bombList.push({from: part.from, to: from - 1.4});
    fightList.push({from, to: part.end, side: random() < 0.5 ? -1 : 1, out: random() < 0.5 ? -1 : 1});
  }

  return {bombList, fightList};
}

function buildDrone(paint) {
  const model = new THREE.Group();
  add(model, new THREE.IcosahedronGeometry(1.25, 2).scale(1, 0.86, 1.1), paint.hull);
  add(model, buildTube(0.62, 0.72, 0.5, 20), paint.dark, [0, 0, 1.2], [Math.PI / 2, 0, 0]);
  add(model, new THREE.SphereGeometry(0.5, 18, 12), paint.eye, [0, 0, 1.38]);
  const ring = new THREE.Group();
  for (let arm = 0; arm < 3; arm += 1) {
    const turn = (arm / 3) * Math.PI * 2;
    const branch = new THREE.Group();
    branch.rotation.z = turn;
    add(branch, buildBox(0.34, 2.1, 0.5), paint.dark, [0, 1.9, -0.2]);
    add(branch, buildTube(0.95, 0.95, 0.55, 20), paint.hull, [0, 3.2, -0.2], [Math.PI / 2, 0, 0]);
    add(branch, new THREE.CylinderGeometry(0.6, 0.6, 0.6, 16), paint.glow, [0, 3.2, -0.25], [Math.PI / 2, 0, 0]);
    add(branch, new THREE.ConeGeometry(0.22, 2.4, 8), paint.dark, [0, 2.3, 1.1], [Math.PI / 2, 0, 0]);
    ring.add(branch);
  }
  add(ring, new THREE.TorusGeometry(3.2, 0.09, 8, 48), paint.dark, [0, 0, -0.2]);
  model.add(ring);

  return {model, ring};
}

export function buildFighter({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  const stage = buildStage(renderer, {fov: 62, glow: 0.38, glowRadius: 0.55, glowFrom: 0.72, background: HAZE, tallWider: 1.3, contrast: 0.35});
  const {scene, camera, isTall} = stage;
  scene.fog = new THREE.FogExp2(HAZE, 0.0021);
  const {bombList, fightList} = planLoudParts(song, random);
  const findFight = (t, before = 0, after = 0) => fightList.find(({from, to}) => t >= from - before && t < to + after);

  // 1. The way along the street. It stands still while the plane fights, except for the piece the plane is ahead afterwards
  const wayList = [0];
  song.intensity.forEach((value, place) => {
    const t = place / song.fps;
    let run = 0.42 + value * 1.2;
    let pass = 0;
    for (const {from, to} of fightList) {
      run *= 1 - smooth(from - 0.3, from + BRAKE_S, t) * (1 - smooth(to + 0.2, to + 1.6, t));
      const share = (t - from - BRAKE_S) / (to - from - BRAKE_S);
      if (share > 0 && share < 1) pass += ((PASS * 2) / (to - from - BRAKE_S)) * Math.sin(Math.PI * share) ** 2;
    }
    wayList.push(wayList.at(-1) + (run * SPEED + pass) / song.fps);
  });
  const away = (t) => song.read(wayList, t);
  for (const fight of fightList) {
    fight.row = Math.round((away(fight.from + BRAKE_S) + 76) / ROW_GAP);
    fight.depth = fight.row * ROW_GAP;
  }

  // 2. Where the plane is: in the middle of the street, or in wide turns before the monster
  const shipX = (t) => Math.sin(t * 0.8) * 8 + Math.sin(t * 2.1 + 1) * 2.2;
  const shipY = (t) => 13.5 + Math.sin(t * 1.15) * 3.4;
  const readTurn = ({from, to, out}, t) => {
    const end = smooth(to - 2.6, to + 0.3, t);
    return 1.4 * Math.sin((t - from - BRAKE_S) * 0.95) * (1 - end) + Math.PI * out * end;
  };
  const readPlane = (t, spot) => {
    spot.set(shipX(t), shipY(t), -away(t));
    const fight = findFight(t, 0.2, 2.3);
    if (!fight) return spot;
    const {from, to, depth} = fight;
    const much = smooth(from - 0.2, from + 2.1, t) * (1 - smooth(to + 0.2, to + 2.3, t));
    const phase = (t - from - BRAKE_S) * 0.95;
    const turn = readTurn(fight, t);
    const far = 49 + 11 * Math.sin(phase * 2) * (1 - smooth(to - 2.6, to, t));
    spot.x = mix(spot.x, Math.sin(turn) * far, much);
    spot.y = mix(spot.y, 37 + 14 * Math.cos(phase * 0.77 + 2.4), much);
    spot.z = mix(spot.z, -depth + Math.cos(turn) * far, much);
    return spot;
  };
  const [before, middle, after, ahead, bend, up, one, two] = Array.from({length: 8}, () => new THREE.Vector3());
  const basis = new THREE.Matrix4();
  // The plane looks along its way and leans into its turns; in a fight its nose is drawn to the monster
  const posePlane = (t, spot, turn) => {
    readPlane(t - 0.06, before);
    readPlane(t, middle);
    readPlane(t + 0.06, after);
    ahead.copy(after).sub(before).normalize();
    bend.copy(after).add(before).addScaledVector(middle, -2).multiplyScalar(1 / 0.0036);
    bend.addScaledVector(ahead, -bend.dot(ahead));
    const fight = findFight(t, 0, 0);
    if (fight) ahead.addScaledVector(one.set(0, 42, -fight.depth).sub(middle).normalize(), 0.75 * smooth(fight.from + 0.5, fight.from + 2, t) * (1 - smooth(fight.to - 2, fight.to - 0.8, t))).normalize();
    up.set(0, 62, 0).add(bend).normalize();
    basis.lookAt(one.set(0, 0, 0), ahead, up);
    turn.setFromRotationMatrix(basis);
    return spot.copy(middle);
  };

  // 3. The city, and when each tower falls
  const world = new THREE.Group();
  const arsenal = buildArsenal({song, random, away, shipX, shipY, rowGap: ROW_GAP, canyon: STREET, spanList: bombList, big: 1.7, rubble: {colours: STONE, isMetal: true}});
  const findFall = (row, side, lane) => {
    if (lane > 1) return Infinity;
    let t = arsenal.findFall(row, side, lane);
    for (const fight of fightList) {
      const far = Math.abs(row - fight.row);
      if (far > 2) continue;
      t = Math.min(t, far === 0 && lane === 0 && side === fight.side ? fight.from : fight.from + 0.25 + far * 0.42 + lane * 0.3 + (side === fight.side ? 0 : 0.5));
    }
    return t;
  };
  const city = buildMegacity({song, random, isTall, readTower: (row, side, lane, t) => readRuin(t - findFall(row, side, lane)),
                              isStreetFree: (depth, t) => !fightList.some((fight) => t > fight.from - 0.4 && Math.abs(depth - fight.depth) < 74)});
  world.add(city.world, arsenal.world);
  scene.add(...city.partList, world);

  // The equalizer round the sun
  const round = buildBars(ROUND_BARS, {lowColour: 0xff2a3f, midColour: 0xff7a2c, highColour: 0xffe08a, step: 4.2, fullHeight: 80, gap: 0.26});
  round.position.set(0, 112, -690);
  round.renderOrder = -1;
  scene.add(round);

  // 4. The light: a low sun from the front, a cold sky, and what explodes
  const mirrored = new THREE.Scene();
  mirrored.add(city.sky.clone());
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.01, 1, 1000).texture;
  scene.environmentIntensity = 2.4;
  scene.add(new THREE.HemisphereLight(0x7f96c8, 0x2a1a22, 1.1));
  const key = new THREE.DirectionalLight(0xbcd0ff, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -62, right: 62, top: 70, bottom: -62, near: 1, far: 260});
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.12;
  const sun = new THREE.DirectionalLight(0xff7a3a, 3.4);
  sun.position.set(0, 24, -100);
  const blastLightList = [0, 1].map(() => new THREE.PointLight(0xff9a48, 0, 170, 1.15));
  const breathLight = new THREE.PointLight(0x66ff6a, 0, 150, 1.2);
  scene.add(key, key.target, sun, ...blastLightList, breathLight);

  // 5. The enemies, and when each of them bursts
  const allHitList = [...song.kicks, ...song.snares].sort((first, second) => first.t - second.t);
  const droneList = song.pickHits(allHitList, 0.3, 0.3).filter(({t}) => !findFight(t, 1.2, 2.8)).map(({t}, place) => ({
    t, seed: random(), from: random() < 0.5 ? -1 : 1, spot: new THREE.Vector3((place % 2 ? 1 : -1) * (3 + random() * 14), 7 + random() * 22, -(away(t) + 56 + random() * 34))}));
  const paint = {hull: buildMetal(0x5b2226, {metalness: 0.6, roughness: 0.38, plate: 0.9, wear: 0.7}), dark: buildMetal(0x20222a, {metalness: 0.8, roughness: 0.4, plate: 0.8, wear: 0.4}),
                 eye: new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 0.25, 0.12)}), glow: new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 0.35, 0.1)})};
  const dronePool = Array.from({length: DRONES}, () => {
    const drone = buildDrone(paint);
    world.add(drone.model);
    return drone;
  });
  const readDrone = ({t: end, seed, from, spot}, t, to) => {
    const left = Math.max(0, end - t);
    const far = left / DRONE_S;
    return to.set(spot.x + from * far ** 2 * 12 + Math.sin(left * 3 + seed * 6) * Math.min(left, 1) * 2.4, spot.y + far ** 2 * 46 + Math.cos(left * 2.6 + seed * 9) * Math.min(left, 1) * 1.6, spot.z - far * 40);
  };

  // 6. The monster: what it does in a fight, all by a formula of the time
  const monster = fightList.length ? buildMonster() : null;
  if (monster) world.add(monster.model);
  const inFight = (list, {from, to}, first, last) => list.filter((item) => (item.t ?? item) > from + first && (item.t ?? item) < to - last);
  for (const fight of fightList) {
    fight.breathList = [];
    for (const beat of inFight(song.beats, fight, 3.6, BREATH_S + 1.2)) if (!fight.breathList.length || beat - fight.breathList.at(-1) > 5.4) fight.breathList.push(beat);
    const isBreathing = (t) => fight.breathList.some((start) => t > start - 0.7 && t < start + BREATH_S + 0.3);
    fight.swipeList = song.pickHits(inFight(song.snares, fight, 2.6, 0.8), 1, 0.2).filter(({t}) => !isBreathing(t)).map(({t}, place) => ({t, arm: place % 2 ? 1 : -1}));
    fight.hitList = song.pickHits(inFight(allHitList, fight, 1.9, 0.3), 0.21, 0.2).map(({t}) => ({t}));
  }
  const place = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const poseMonster = (fight, t, now) => {
    const {from, to, side, depth} = fight;
    const age = t - from;
    const come = smooth(-0.1, 1.9, age);
    const dead = Math.max(0, t - to);
    const tip = clamp((dead - 0.35) / 1.45);
    const steps = 1.35 * Math.min(age, 1.9) + Math.max(0, age - 1.9) * 0.5;
    const last = smooth(to - 2.2, to - 0.1, t);
    const face = readTurn(fight, Math.min(t, to) - 0.4) * mix(0.6, 0.97, last);
    const yaw = mix(-side * Math.PI * 0.5, face, smooth(1, 2.6, age));
    const breath = Math.max(0, ...fight.breathList.map((start) => smooth(start - 0.2, start, t) * (1 - smooth(start + BREATH_S, start + BREATH_S + 0.3, t))));
    const charge = Math.max(0, ...fight.breathList.map((start) => smooth(start - 1, start, t) * (1 - smooth(start + BREATH_S, start + BREATH_S + 0.6, t))));
    const first = smooth(1.1, 1.5, age) * (1 - smooth(2.9, 3.4, age));
    const cry = smooth(to - 0.7, to - 0.2, t) * (1 - tip);
    const swipe = {wide: Math.max(first, cry, tip)};
    for (const {t: at, arm} of fight.swipeList) swipe[arm] = Math.max(swipe[arm] ?? 0, readSwipe(t - at));
    const lastHit = fight.hitList.findLast((hit) => hit.t <= t);
    const hurt = lastHit ? 0.55 * Math.exp(-(t - lastHit.t) * 7) : 0;
    const alive = 1 - smooth(0.6, 2.4, dead);
    readPlane(t - 0.2, aim);
    monster.pose({t, yaw, aim, steps, stride: mix(1, 0.2, smooth(1.5, 2.4, age)) * (1 - smooth(0, 0.4, dead)), swipe, hurt: Math.max(hurt, cry * 0.8), roar: Math.max(first, breath, cry),
                  place: place.set(side * (STREET + 13) * (1 - come), tip * 9.5, -depth), crouch: Math.max((1 - come) * 0.7, smooth(0, 0.6, dead) * 0.4), fall: tip ** 2.3 * 1.5,
                  shine: (0.5 + (now?.bass ?? 0) * 1.1 + charge * 1.8 + smooth(to - 1.6, to, t) * (2.4 + Math.sin(t * 40))) * alive + 0.03,
                  readBand: (share) => Math.max(song.bandAt(t, share) ** 1.1 * 1.05, charge * (1.35 - Math.abs(share - 0.9 + charge * 0.7) * 1.2)) * alive});
    return {breath, dead, tip};
  };

  // 7. All that burns, worked out before the first picture
  const fireList = [];
  const toxicList = [];
  const sparkList = [];
  const stoneList = [];
  const metalList = [];
  const flakeList = [];
  const lightList = [];
  const ball = (t, {x, y, z}, size, life, more = {}) => fireList.push({t, x, y, z, size, life, seed: random(), ...more});
  const smoke = (t, {x, y, z}, size, life, more = {}) => ball(t, {x, y, z}, size, life, {cold: 1, ...more});
  const near = ({x, y, z}, wide, high = wide) => ({x: x + (random() - 0.5) * wide, y: Math.max(1, y + (random() - 0.5) * high), z: z + (random() - 0.5) * wide});
  for (const {t, spot} of droneList) {
    ball(t, spot, 9 + random() * 3, 0.95);
    ball(t + 0.07, near(spot, 6), 6, 1.1);
    smoke(t + 0.2, near(spot, 4), 9, 2.2, {move: [random() * 6 - 3, 3, 0]});
    metalList.push({...spot, t, count: 26, whole: true, size: 0.75});
    sparkList.push({...spot, t, colour: 0xff8a2a, count: 190, speed: 52, life: 1, size: 2.4}, {...spot, t, colour: 0xffe6b0, count: 24, speed: 16, life: 0.45, size: 9});
    lightList.push({t, spot, power: 1.5, fall: 5});
  }
  for (const {t, target} of arsenal.missileList) lightList.push({t, spot: target, power: 1.8, fall: 5});
  for (const {t, x, z} of arsenal.bombList) lightList.push({t, spot: new THREE.Vector3(x, 14, z), power: 7, fall: 1.9});
  // A tower that falls goes down in dust
  for (let row = 0; row < (away(song.seconds) + 640) / ROW_GAP; row += 1) for (const side of [-1, 1]) for (const lane of [0, 1]) {
    const t = findFall(row, side, lane);
    if (t === Infinity) continue;
    const {x, high} = city.readTowerForm(row, side, lane);
    const foot = {x: x - side * 9, y: 5, z: -row * ROW_GAP};
    for (let puff = 0; puff < 4 - lane * 2; puff += 1) smoke(t + 0.15 + puff * 0.28, near({...foot, y: 5 + puff * 5}, 16, 6), 15 + random() * 8, 3 + random(), {move: [-side * (6 + random() * 9), 3 + random() * 4, 0]});
    if (lane === 0) {
      stoneList.push({x: x - side * 11, y: high * 0.35, z: foot.z, t, count: 26, size: 2.2});
      for (let floor = 0; floor < 3; floor += 1) ball(t + floor * 0.12, near({x: x - side * 11.5, y: high * (0.2 + floor * 0.22), z: foot.z}, 10), 8 + random() * 5, 0.9);
    }
  }
  const blastList = [];
  const missileList = [];
  const spot = new THREE.Vector3();
  const spot2 = new THREE.Vector3();
  const AIMS = [["chest", [6, 2, 9]], ["head", [0, 3, 5]], ["spine", [-7, 2, 9]], ["arm1", [3, -2, 3]], ["neck", [-4, 1, 5]], ["chest", [-7, 3, 8]], ["spine", [6, 3, 10]], ["arm-1", [-3, -2, 3]]];
  for (const fight of fightList) {
    const {from, to, side, depth} = fight;
    const tower = city.readTowerForm(fight.row, side, 0);
    const wall = {x: side * (STREET + 1), y: tower.high * 0.4, z: -depth};

    // Fire behind the windows, then the whole front of the tower flies into the street
    for (let number = 0; number < 7; number += 1) ball(from - 0.95 + number * 0.13, near({...wall, y: 14 + number * 7}, 14, 4), 6 + number, 0.8);
    for (let number = 0; number < 15; number += 1) ball(from + random() * 0.3, near({...wall, y: 30}, 22, 46), 13 + random() * 10, 1.1 + random() * 0.4, {move: [-side * 26 * random(), 4, (random() - 0.5) * 18]});
    for (let number = 0; number < 16; number += 1) smoke(from + 0.1 + random() * 0.7, near({...wall, y: 20}, 26, 36), 17 + random() * 10, 2.6 + random(), {move: [-side * (10 + random() * 22), 3, (random() - 0.5) * 26]});
    for (let number = 0; number < 5; number += 1) stoneList.push({...near({...wall, y: 16 + number * 10}, 8), t: from + number * 0.02, count: 60, whole: true, size: 2.6});
    sparkList.push({...wall, y: 32, t: from, colour: 0xff9a3a, count: 1500, speed: 95, life: 1.7, size: 3.4});
    blastList.push({t: from, x: wall.x * 0.7, z: -depth});
    lightList.push({t: from, spot: new THREE.Vector3(side * 12, 34, -depth), power: 7, fall: 2});

    // The missiles of the plane, each to another part of its body
    fight.hitList.forEach((hit, number) => {
      const launch = hit.t - MISSILE_S;
      const [bone, off] = AIMS[number % AIMS.length];
      poseMonster(fight, hit.t);
      monster.readBone(bone, off, spot);
      posePlane(launch, spot2, new THREE.Quaternion());
      const start = spot2.clone();
      const target = spot.clone();
      const wild = () => (random() - 0.5) * 30;
      missileList.push({t: hit.t, launch, path: new THREE.CubicBezierCurve3(start, new THREE.Vector3(mix(start.x, target.x, 0.25) + wild(), start.y + 4 + random() * 14, mix(start.z, target.z, 0.25) + wild() * 0.5),
                                                                              new THREE.Vector3(mix(start.x, target.x, 0.7) + wild() * 0.7, target.y + random() * 12, mix(start.z, target.z, 0.7)), target)});
      ball(hit.t, target, 8 + random() * 5, 0.85);
      if (number % 2) smoke(hit.t + 0.15, near(target, 5), 9, 1.9, {move: [0, 7, 0]});
      sparkList.push({...target, t: hit.t, colour: 0xffa43a, count: 150, speed: 46, life: 0.8, size: 2.4}, {...target, t: hit.t, colour: 0x7dff70, count: 40, speed: 30, life: 0.9, size: 2});
      flakeList.push({...target, t: hit.t, count: 9, whole: true, size: 0.9});
      lightList.push({t: hit.t, spot: target, power: 2, fall: 6});
    });

    // Its breath: green fire from the mouth to where the plane just was, and what burns behind it
    for (const start of fight.breathList) for (let number = 0; number < BREATH_S / 0.025; number += 1) {
      const t = start + number * 0.025;
      poseMonster(fight, t);
      monster.readMouth(spot);
      const way = readPlane(t - 0.2, spot2).sub(spot).normalize();
      const from_ = spot.clone();
      toxicList.push({t, ...near(from_, 1.5), size: 5 + random() * 3.5, life: 0.62 + random() * 0.2, seed: random(), move: [way.x * 175, way.y * 175, way.z * 175]});
      if (number % 3 === 0) sparkList.push({...from_, t, colour: 0x8dff7a, count: 26, speed: 44, life: 0.7, size: 2.2});
      if (number % 6 === 0) {
        const reach = Math.min(way.x ? (STREET + 52) / Math.abs(way.x) : 999, way.y < 0 ? -from_.y / way.y : 999, way.z ? 150 / Math.abs(way.z) : 999);
        const end = from_.clone().addScaledVector(way, reach);
        ball(t + 0.3, near(end, 8), 15 + random() * 8, 1.2);
        sparkList.push({...end, y: Math.max(end.y, 1), t: t + 0.3, colour: 0xff9a3a, count: 90, speed: 50, life: 1, size: 2.6});
      }
    }

    // The end: fire breaks out of its body, it bursts, falls and lies burning
    for (let number = 0; number < 12; number += 1) {
      const t = to - 1.25 + number * 0.1;
      const [bone, off] = AIMS[(number * 3) % AIMS.length];
      poseMonster(fight, t);
      monster.readBone(bone, off, spot);
      ball(t, spot, 7 + number * 0.7, 0.8);
      sparkList.push({...spot, t, colour: number % 2 ? 0x7dff70 : 0xffb04a, count: 120, speed: 55, life: 0.8, size: 2.6});
    }
    poseMonster(fight, to);
    monster.readBone("chest", [0, 0, 5], spot);
    const heart = spot.clone();
    ball(to, heart, 44, 1.7);
    ball(to + 0.08, {...heart, y: heart.y + 20}, 32, 1.8);
    for (let number = 0; number < 16; number += 1) ball(to + number * 0.05, near(heart, 46, 50), 14 + random() * 12, 1.3 + random() * 0.5);
    for (let number = 0; number < 10; number += 1) smoke(to + 0.3 + number * 0.08, near(heart, 40, 40), 22 + random() * 10, 3.2, {move: [(random() - 0.5) * 20, 9, (random() - 0.5) * 20]});
    sparkList.push({...heart, t: to, colour: 0xff8a2a, count: 2600, speed: 130, life: 2, size: 4, lift: 1.1}, {...heart, t: to, colour: 0x86ff74, count: 1300, speed: 95, life: 1.8, size: 3.4});
    for (let number = 0; number < 4; number += 1) flakeList.push({...near(heart, 14, 22), t: to + number * 0.03, count: 60, whole: true, size: 2.1});
    const lie = to + 0.35 + 1.45;
    poseMonster(fight, lie);
    monster.readBone("head", [0, 0, 6], spot);
    const head = spot.clone();
    const feet = new THREE.Vector3(0, 6, -depth);
    for (let number = 0; number < 26; number += 1) {
      const along = random();
      const out = number % 2 ? 1 : -1;
      smoke(lie + random() * 0.12, {x: mix(feet.x, head.x, along) + out * 9, y: 4, z: mix(feet.z, head.z, along)}, 13 + random() * 9, 2.6 + random(), {move: [out * (22 + random() * 26), 4 + random() * 8, (random() - 0.5) * 16]});
    }
    for (let number = 0; number < 7; number += 1) {
      const t = lie + 0.25 + number * 0.13;
      ball(t, near({x: mix(feet.x, head.x, number / 6), y: 12, z: mix(feet.z, head.z, number / 6)}, 8), 16 + random() * 8, 1.3);
    }
    for (let t = lie + 0.6; t < Math.min(lie + 9, song.seconds); t += 0.09) {
      const along = random();
      const at = near({x: mix(feet.x, head.x, along), y: 15, z: mix(feet.z, head.z, along)}, 12, 5);
      ball(t, at, 5 + random() * 5, 1);
      if (random() < 0.3) smoke(t, {...at, y: 20}, 14, 3, {move: [3, 9, 0]});
    }
    blastList.push({t: to, x: 0, z: -depth});
    lightList.push({t: to, spot: heart, power: 11, fall: 1.5}, {t: lie + 0.25, spot: new THREE.Vector3(head.x * 0.6, 14, mix(-depth, head.z, 0.6)), power: 5, fall: 1.4});
    stoneList.push({x: head.x, y: 3, z: head.z, t: lie, count: 90, whole: true, size: 1.8});
    fight.lie = lie;
  }
  blastList.sort((first, second) => first.t - second.t);
  lightList.sort((first, second) => first.t - second.t);

  const fireballs = buildFireballs(fireList, {most: 190, softGround: true, clear: 16});
  const toxic = buildFireballs(toxicList, {most: 60, heat: TOXIC, clear: 20});
  const sparks = buildSparks(sparkList, random, {drag: 2.5, fall: 15});
  const stones = buildDebris(stoneList, random, STONE, {isMetal: true});
  const metals = buildDebris(metalList, random, [0x5b2226, 0x20222a, 0x7a7f88], {isMetal: true});
  const flakes = buildDebris(flakeList, random, [0x2c352f, 0x3f4a41, 0x1c211d], {isMetal: true});
  const missiles = buildMissiles(missileList, {thick: 2.4});
  const blasts = buildBlasts(blastList);
  world.add(stones, metals, flakes, sparks, toxic, fireballs, ...missiles.partList, ...blasts.partList);

  // The beam in the middle of its breath
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.8, 1, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {t: cityLight.t, power: {value: 0}},
    vertexShader: "varying vec3 at, side, look; void main() { at = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float t, power; varying vec3 at, side, look;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float face = abs(dot(normalize(side), normalize(look))), turn = atan(at.y, at.x);
        float run = soft(vec2(turn * 1.6, at.z * 11.0 - t * 34.0)) * 0.6 + soft(vec2(turn * 3.0 + 4.0, at.z * 26.0 - t * 60.0)) * 0.4;
        vec3 colour = mix(vec3(0.1, 0.9, 0.16), vec3(0.95, 1.4, 0.85), pow(face, 3.0) * run);
        gl_FragColor = vec4(colour * pow(face, 1.4) * (0.35 + run * 1.1) * power * smoothstep(1.0, 0.55, at.z) * 1.3, 1.0);
      }`}));
  beam.renderOrder = 5;
  world.add(beam);

  // 8. The plane, the thin clouds behind its wings, and its shots
  const jet = buildJetFighter();
  world.add(jet.model);
  const trailSpots = new THREE.BufferAttribute(new Float32Array(2 * TRAIL * 2 * 3), 3);
  const trailLooks = new THREE.BufferAttribute(new Float32Array(2 * TRAIL * 2), 1);
  const trailShape = new THREE.BufferGeometry();
  trailShape.setAttribute("position", trailSpots);
  trailShape.setAttribute("aLook", trailLooks);
  trailShape.setIndex([0, 1].flatMap((wing) => Array.from({length: TRAIL - 1}, (_, number) => {
    const first = (wing * TRAIL + number) * 2;
    return [first, first + 1, first + 2, first + 1, first + 3, first + 2];
  })).flat());
  const trail = new THREE.Mesh(trailShape, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float aLook; varying float shine; void main() { shine = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying float shine; void main() { gl_FragColor = vec4(vec3(0.6, 0.72, 0.95) * shine, 1.0); }"}));
  trail.frustumCulled = false;
  world.add(trail);
  const boltList = Array.from({length: 24}, () => {
    const bolt = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1, 4, 10).rotateX(Math.PI / 2), buildLight(0x9affdf));
    world.add(bolt);
    return bolt;
  });
  const shotList = song.pickHits(song.hats, 0.1, 0.1).filter(({t}) => findFight(t, -2.2, -0.6));    // in a fight its guns follow the high drums

  // 9. The cuts of the camera
  const cutList = [{t: -1, view: "behind"}];
  let shown = 0;
  song.beats.forEach((beat, number) => {
    if (number % 16 || !number || findFight(beat, 3, FALL_S + 2)) return;
    cutList.push({t: beat, view: ["low", "behind", "beside", "behind", "front", "behind"][shown++ % 6]});
  });
  for (const fight of fightList) {
    const {from, to} = fight;
    cutList.push({t: from - 0.85, view: "break", fight}, {t: from + 2.2, view: "face", fight});
    inFight(song.beats, fight, 3.7, 1.9).filter((_, number) => number % 4 === 0).forEach((t, number) => cutList.push({t, view: ["chase", "ground", "shoulder", "chase", "wide"][number % 5], fight, number}));
    cutList.push({t: to - 0.55, view: "end", fight}, {t: Math.min(fight.lie + 1.5, song.seconds + 1), view: "behind"});
  }
  cutList.sort((first, second) => first.t - second.t);

  const turn = new THREE.Quaternion();
  const thenTurn = new THREE.Quaternion();
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const body = new THREE.Vector3();
  const placeCamera = (t, now, {t: start, view, fight, number = 0}) => {
    const since = t - Math.max(start, 0);
    const plane = jet.model.position;
    if (!fight) {
      const [x, y, z] = [shipX(t - 0.2), shipY(t - 0.12), plane.z];
      const lean = (shipX(t + 0.05) - shipX(t - 0.05)) * 10;
      if (view === "behind") {
        eye.set(x * 0.72 + Math.sin(t * 0.4) * (isTall ? 3 : 8), y + 4.6 + Math.sin(t * 0.29) * 2.4, z + 19 - now.drop * 4);
        look.set(plane.x * (isTall ? 1 : 0.6), plane.y + 3.6, z - 40);
      } else if (view === "low") {
        eye.set(x * 0.4 - 7, 2.6 + since * 0.4, z + 15);
        look.set(plane.x, plane.y + 1.5, z - 14);
      } else if (view === "beside") {
        eye.set(plane.x + (isTall ? 11 : 13) - since * 0.4, plane.y + 2.2, z + 1 + since * 0.9);
        look.set(plane.x, plane.y + 0.5, z - 3.5);
      } else {
        eye.set(plane.x * 0.5 + 6 - since * 1.1, y + 2.4, z - 21 + since * 0.8);
        look.set(plane.x, plane.y, z + 6);
      }
      camera.up.set(lean * 0.012, 1, 0);
      return;
    }
    const {side, depth, out} = fight;
    camera.up.set(0, 1, 0);
    monster.readBone("chest", [0, 4, 0], body);
    body.z -= world.position.z;
    if (view === "break") {
      eye.set(-side * 15, 6.5 + since * 0.8, -depth + 84 - since * 3);
      look.set(side * mix(27, 6, smooth(0.6, 2.4, since)), mix(33, 37, smooth(0.6, 2.4, since)), -depth);
    } else if (view === "face") {
      monster.readBone("head", [0, 1, 6], look);
      look.z -= world.position.z;
      const face = monster.model.rotation.y + side * 0.42;
      eye.set(look.x + Math.sin(face) * (31 - since * 3), look.y - 11 + since, look.z + Math.cos(face) * (31 - since * 3));
    } else if (view === "chase") {
      one.copy(plane).sub(body).setY(0).normalize();
      eye.copy(plane).addScaledVector(one, 17).add(two.set(-one.z, 0, one.x).multiplyScalar(isTall ? 1 : 5));
      eye.y += 3.5;
      look.copy(plane).lerp(body, 0.45);
    } else if (view === "ground") {
      eye.set((number % 2 ? 1 : -1) * 17, 3, -depth + 56 - since * 1.5);
      look.set(0, 41, -depth).lerp(plane, 0.25);
    } else if (view === "shoulder") {
      one.copy(plane).sub(body).setY(0).normalize();
      eye.copy(body).addScaledVector(one, -34).add(two.set(-one.z, 0, one.x).multiplyScalar(15));
      eye.y = 73 - since;
      look.copy(plane).lerp(body, 0.35);
    } else if (view === "wide") {
      eye.set((number % 2 ? 1 : -1) * 13, 52 + since * 2, -depth + 108 - since * 4);
      look.set(0, 31, -depth);
    } else {
      eye.set(out * -9, 8.5 + since * 0.5, -depth - 112 - since * 1.2);
      look.set(0, mix(34, 15, smooth(0.8, 2.6, since)), -depth);
    }
  };

  return {draw(t, now) {
    const way = away(t);
    world.position.z = way;
    const fight = findFight(t, 1.4, 14);
    const isFighting = Boolean(fight) && t > fight.from - 0.05;

    // 1. The plane and the monster
    posePlane(t, jet.model.position, turn);
    jet.model.quaternion.copy(turn);
    jet.show(t, now, (share) => song.bandAt(t, share), findFight(t) ? 0.5 : now.drop * 0.6);
    jet.model.updateMatrixWorld(true);
    let act = null;
    if (monster) {
      monster.model.visible = isFighting;
      if (fight) act = poseMonster(fight, t, now);
    }
    beam.visible = Boolean(isFighting && act?.breath > 0.02);
    breathLight.intensity = 0;
    if (beam.visible) {
      monster.readMouth(beam.position);
      readPlane(t - 0.2, spot);
      spot.z += way;
      beam.lookAt(spot);
      breathLight.position.copy(beam.position).lerp(spot, 0.2);
      breathLight.intensity = 900 * act.breath;
      beam.position.z -= way;
      beam.scale.set(0.8 + act.breath * 0.5 + Math.sin(t * 70) * 0.1, 0.8 + act.breath * 0.5 + Math.sin(t * 70) * 0.1, 105);
      beam.material.uniforms.power.value = act.breath;
    }

    // 2. The thin clouds behind the wings, thicker in a hard turn
    for (let number = 0; number < TRAIL; number += 1) {
      const then = t - number * 0.022;
      posePlane(then, spot, thenTurn);
      const hard = clamp((bend.length() - 14) / 70) * 0.75 + 0.05;
      for (const [wing, side] of [[0, -1], [1, 1]]) {
        const index = (wing * TRAIL + number) * 2;
        const wide = 0.06 + number * 0.012;
        for (const edge of [0, 1]) {
          one.set(side * 5.74, (edge - 0.5) * wide, 3.4).applyQuaternion(thenTurn).add(spot);
          trailSpots.setXYZ(index + edge, one.x, one.y, one.z);
          trailLooks.setX(index + edge, hard * (1 - number / (TRAIL - 1)) ** 1.5 * 0.55);
        }
      }
    }
    trailSpots.needsUpdate = true;
    trailLooks.needsUpdate = true;

    // 3. The enemies and the shots at them
    let boltNumber = 0;
    const shoot = (target, left) => {
      if (left <= 0 || left >= BOLT_S) return;
      for (const gun of [-1, 1]) {
        if (boltNumber >= boltList.length) return;
        const bolt = boltList[boltNumber++];
        one.set(gun * 5.74, 0, 0.8).applyMatrix4(jet.model.matrixWorld);
        one.z -= way;
        bolt.position.lerpVectors(one, target, 1 - left / BOLT_S);
        bolt.lookAt(two.copy(target).setZ(target.z + way));
        bolt.scale.set(1, 1, 5.5);
        bolt.visible = true;
      }
    };
    const seenList = droneList.filter((drone) => drone.t > t && drone.t < t + DRONE_S);
    dronePool.forEach(({model, ring}, number) => {
      const drone = seenList[number];
      model.visible = Boolean(drone);
      if (!drone) return;
      readDrone(drone, t, model.position);
      model.rotation.set(Math.sin(t * 2 + drone.seed * 8) * 0.25, Math.sin(t * 1.6 + drone.seed * 5) * 0.4, 0);
      ring.rotation.z = t * 5 + drone.seed * 6;
      model.scale.setScalar(0.95 + now.kick * 0.1);
      shoot(drone.spot, drone.t - t);
      shoot(drone.spot, drone.t - t - 0.09);
    });
    if (isFighting && t < fight.to) for (const shot of shotList) if (shot.t > t && shot.t < t + BOLT_S) {
      monster.readBone(...AIMS[Math.floor(shot.t * 7) % AIMS.length], spot2);
      spot2.z -= way;
      shoot(spot2, shot.t - t);
    }
    for (; boltNumber < boltList.length; boltNumber += 1) boltList[boltNumber].visible = false;

    // 4. The camera, with the shaking of what bursts
    const blastNow = arsenal.draw(t, camera);
    const wave = blasts.show(t);
    placeCamera(t, now, cutList.findLast((cut) => cut.t <= t));
    const stamp = isFighting && t < fight.from + 2.2 ? Math.abs(Math.sin((t - fight.from) * 1.35 * Math.PI)) ** 6 * 0.5 : 0;
    const landed = fight && t > fight.lie ? 1.7 * Math.exp((fight.lie - t) * 3.5) : 0;
    const shake = Math.max(now.drop * 0.5, blastNow.shake, wave.shake * 1.5, landed) + now.kick * 0.07 + (act?.breath ?? 0) * 0.35 + stamp;
    eye.x += Math.sin(t * 61) * shake;
    eye.y = Math.max(1.6, eye.y + Math.cos(t * 53) * shake);
    camera.position.copy(eye).setZ(eye.z + way);
    camera.lookAt(look.x, look.y, look.z + way);
    camera.fov = isFighting && cutList.findLast((cut) => cut.t <= t).fight ? 58 : 58 + now.intensity * 9 + now.drop * 12;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // 5. The light of the two strongest explosions
    const strongList = lightList.filter((item) => item.t <= t && t - item.t < 2.5).map((item) => ({spot: item.spot, power: item.power * Math.exp(-(t - item.t) * item.fall)}))
      .sort((first, second) => second.power - first.power);
    for (const number of [0, 1]) {
      const {spot: at, power} = strongList[number] ?? {spot: body, power: 0};
      spot.copy(at).setZ(at.z + way);
      const isBreath = number === 1 && beam.visible;
      lightCity(number, isBreath ? breathLight.position : spot, isBreath ? act.breath * 2.2 : power, isBreath ? GREEN : undefined);
      blastLightList[number].position.copy(spot).add(one.set(0, 3, 6));
      blastLightList[number].intensity = power * 190;
    }
    cityLight.bolt.value = now.snare ** 2 * (now.intensity * 0.75 + now.drop * 0.6);
    const middle_ = isFighting && t < fight.to + 6 ? one.set(0, 24, -fight.depth + way) : one.copy(jet.model.position).setZ(jet.model.position.z + way);
    key.target.position.copy(middle_);
    key.position.copy(middle_).add(two.set(-46, 88, 58));

    // 6. The city and everything that flies about
    const lastBlast = [...arsenal.bombList, ...blastList].filter((item) => item.t <= t).sort((first, second) => second.t - first.t)[0];
    const waveAge = lastBlast ? t - lastBlast.t : 9;
    city.draw(t, now, way, {camera, wave: lastBlast ? [lastBlast.x, lastBlast.z + way, waveAge * 90, Math.exp(-waveAge * 2)] : [0, 0, 0, 0]});
    for (let bar = 0; bar < ROUND_BARS; bar += 1) {
      const at = (bar / ROUND_BARS) * Math.PI * 2 + t * 0.04;
      round.set(bar, Math.sin(at) * 97, Math.cos(at) * 97, 0, 2.7, 4 + song.bandAt(t, Math.abs((bar / ROUND_BARS) * 2 - 1)) ** 1.3 * 78, 1, {turnZ: -at, shine: 0.8});
    }
    round.finish();
    round.position.x = camera.position.x;
    round.position.z = camera.position.z - 690;
    missiles.show(t);
    stones.show(t);
    metals.show(t);
    flakes.show(t);
    sparks.show(t);
    fireballs.show(t, camera);
    toxic.show(t, camera);
    stage.bloom.strength = 0.38 + Math.max(blastNow.flash, wave.flash) * 0.7;
    stage.render(t, now.drop * 0.7 + now.kick * 0.16 + (act?.breath ?? 0) * 0.3);
  }};
}
