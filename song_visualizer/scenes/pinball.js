// A city at midnight that is one endless pinball table, and a red open car of the sixties is its ball. Round diners kick it away, road bridges
// snap their rubber bands, billboards fall in rows, traffic lights hang over every crossing (in the loud parts all red), lamps in the road and
// the windows of the towers are equalizers. Each part of the song has its own quarter. In the best three loud parts, in an order picked by
// `random`: hundreds of vehicles pour down the table, the table is lifted and the car drives up the wall, and a spring shoots the car up a road
// into the stars. In the calm part the car flies, turned over once. At the end it stops a hand's width before a last red light, which turns green.
// Everything is a formula of the time.
import * as THREE from "three";
import {buildCar, AXLES, TRACK, WHEEL} from "../kit/pinball-car.js";
import {AVENUE, HILL_QUARTER,JUMPS, LIGHTS, QUARTERS, buildRoadFinder, findBumpers, planBends, quarterMiddle, readAlong, readLoop, readWay} from "../kit/pinball-course.js";
import {buildFloats, buildLaunch, buildLoose} from "../kit/pinball-events.js";
import {buildCat, buildPigeons, buildRobot, buildTyre} from "../kit/pinball-guests.js";
import {buildBigWheel, buildBillboards, buildBumpers, buildCrane, buildDecks, buildFlipper, buildLights, buildPlunger, buildSlings, buildTheatre} from "../kit/pinball-machines.js";
import {buildGlass, buildLegs, buildTrail} from "../kit/pinball-outside.js";
import {buildMultiball, buildSpill} from "../kit/pinball-vehicles.js";
import {MOODS, buildBelow, buildEqualizer, buildNameShop, buildRails, buildScoreSigns, buildSky, buildStreet, buildSurround, buildTown, buildTowers} from "../kit/pinball-world.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const CHORUS = 0.95;             // of the loudest part's level: from here on every light is red
const EVENT_LONG = 12;           // s of an extreme event at most
const EVENT_LEAST = 9;           // and the shortest part that can hold one
const CALM = 0.62;               // of the loudest: a part below it, long enough and late, is the flight
const SECTION_LEAST = 9;         // s that a quarter is shown at least
const PIVOT = 28;                // z of the edge the lifted table turns on: the player's end, as with a real table
const LIFT = 1.12;               // radians the table is lifted
const END_LANE = -40;            // x of the lane of the last light
const END_LIGHT = -52;           // and its z
const PLUNGER = new THREE.Vector3(39, 0, -18);
const FLIP_BENDS = [0, 5];       // the bends of every loop where a flipper stands instead of a bumper
const FLIP_LONG = 11.5;
// The ways a camera is moved when the car is hidden or something stands at its lens: [turn round the look, lift, distance]
const VARIANTS = [[0, 0, 1], [0, 1.5, 1], [0.4, 0, 1], [-0.4, 0, 1], [0, 0, 0.75], [0.4, 1.5, 0.8], [-0.4, 1.5, 0.8], [0.8, 1, 0.8], [-0.8, 1, 0.8], [0, 4, 0.9],
                  [1.3, 1.5, 0.75], [-1.3, 1.5, 0.75], [0, 5, 0.6], [2.2, 2, 0.75], [-2.2, 2, 0.75], [3.14, 2, 0.75], [0, 9, 0.8], [0, 14, 0.5],
                  [0, 30, 0.7], [1.6, 24, 0.7], [-1.6, 24, 0.7], [3.14, 30, 0.6], [0, 6, 0.4], [1.6, 4, 0.45], [-1.6, 4, 0.45], [3.14, 5, 0.45],
                  [0.7, 45, 0.4], [-0.7, 45, 0.4], [0, 65, 0.25]];

export function buildPinball({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 55, glow: 0.25, glowRadius: 0.4, glowFrom: 1.25, tallWider: 1.38, contrast: 0.45});
  const {scene, camera, isTall} = stage;
  camera.near = 0.25;
  camera.far = 4000;

  // 1. The plan of the song
  const pulseList = song.buildPulse();
  const most = Math.max(...song.parts.map((part) => part.level));
  const partAt = (t) => song.parts[Math.max(0, song.parts.findLastIndex((part) => part.t <= t))];
  const isChorus = (t) => partAt(t).level >= most * CHORUS;
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.4;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const onBeat = (t) => (pulseList.find((pulse) => pulse.t >= t - 0.05)?.t ?? t);
  const drop = onBeat(song.parts.find((part) => part.level > most * 0.6)?.t ?? 4);
  const last = song.parts.at(-1);
  const endAt = last.level < most * 0.3 ? last.t : song.seconds - 4;
  const calmPart = song.parts.map((part, place) => ({from: part.t, to: song.parts[place + 1]?.t ?? song.seconds, level: part.level}))
    .find((part) => part.from > song.seconds * 0.45 && part.from < endAt - 8 && part.level < most * CALM && part.to - part.from >= 8);
  const calm = calmPart ? {from: onBeat(calmPart.from), to: onBeat(calmPart.to)} : null;
  let spanList = [];
  for (const share of [0.95, 0.9, 0.85, 0.8]) {
    spanList = song.findExtremeSpans(share).filter((span) => Math.min(span.to, endAt - 3) - Math.max(span.from, drop) >= EVENT_LEAST);
    if (spanList.length >= 3) break;
  }
  const scoreOf = ({from, to}) => Math.max(...song.parts.filter((part) => part.t >= from - 0.1 && part.t < to).map((part) => part.level)) * Math.min(to - from, 24);
  const bestList = [...spanList].sort((one, two) => scoreOf(two) - scoreOf(one)).slice(0, 3).sort((one, two) => one.from - two.from);
  const nameList = ["multiball", "tilt", "launch"].map((name) => [random(), name]).sort().map(([, name]) => name);
  const eventList = bestList.map((span, number) => {
    const from = onBeat(Math.max(span.from, drop) + 0.2);
    const to = onBeat(from + Math.min(EVENT_LONG, Math.min(span.to, endAt - 3) - from) - 0.2);
    return {name: nameList[number], from, to, long: to - from};
  });
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);
  const eventNamed = (name) => eventList.find((event) => event.name === name);
  const sectionList = [0];
  for (const part of song.parts) if (part.t > drop + 1 && part.t - sectionList.at(-1) >= SECTION_LEAST && part.t < endAt - 6) sectionList.push(onBeat(part.t));
  const quarterAt = (t) => Math.max(0, sectionList.findLastIndex((from) => from <= t)) % QUARTERS;
  const bendList = planBends(song, pulseList, isChorus);
  // empty bends in front shift the loop's numbering, so that the first flipper strikes a few seconds after the spring let go
  const firstHit = bendList.findIndex((bend) => bend.t >= drop + 3.6);
  for (let number = (10 - firstHit % 10) % 10; number > 0; number -= 1) bendList.unshift({t: bendList[0].t - 1.4, number: 0});

  // 2. The table's machines
  const table = new THREE.Group();
  scene.add(table);
  const findRoad = buildRoadFinder();
  const taken = [{x: PLUNGER.x, z: PLUNGER.z, radius: 8}, {x: 0, z: -512, radius: 9}, {x: 30, z: -24, radius: 8}, {x: 27, z: -10, radius: 9}, {x: 32, z: -34, radius: 6}];
  for (let z = END_LIGHT - 6; z < 2; z += 5) taken.push({x: END_LANE, z, radius: 4.5});

  // flippers: a bat beside the road that swings in and strikes the car at its bend
  const flipperList = [];
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) {
    for (const bend of FLIP_BENDS) {
      const node = readLoop(quarter, bend);
      const ahead = readWay(quarter, bend);
      const out = node.clone().multiplyScalar(2).sub(readLoop(quarter, bend - 0.45)).sub(readLoop(quarter, bend + 0.45)).setY(0).normalize();
      const hinge = node.clone().addScaledVector(out, 3.7).addScaledVector(ahead, -8).setY(node.y);
      const turn = Math.atan2(-ahead.z, ahead.x);
      const inward = Math.sign(Math.sin(turn) * out.x + Math.cos(turn) * out.z) || 1;
      const part = buildFlipper(FLIP_LONG);
      part.position.copy(hinge);
      part.scale.y = 0.5;
      table.add(part);
      flipperList.push({quarter, bend, node, out, ahead, hinge, part, turn, inward, hitList: []});
      for (let far = 0; far <= FLIP_LONG; far += 2.3) taken.push({x: hinge.x + ahead.x * far + out.x * 0.8, z: hinge.z + ahead.z * far + out.z * 0.8, radius: 2.6});
    }
  }
  // and the two big ones at the player's end, as on every table, that flap on the beats
  const endFlippers = [-1, 1].map((half) => {
    const part = buildFlipper(17);
    part.position.set(half * 23, 0, 7);
    part.scale.set(1.15, 0.7, 1.15);
    table.add(part);
    for (let far = 0; far <= 19; far += 3) taken.push({x: half * (23 - 0.87 * far), z: 7 + 0.49 * far, radius: 3});
    return {half, part, turn: half < 0 ? -0.51 : Math.atan2(-0.49, -0.87)};
  });

  // the shop with the artist's name, beside the road where one view will pass it
  const UPWARDS = new THREE.Vector3(0, 1, 0);
  let shopView = null;
  for (let t = 12.4; t < 40 && !shopView; t += 0.6) {
    const quarter = quarterAt(t);
    if (quarterAt(t - 1.4) !== quarter || quarterAt(t + 1.6) !== quarter || eventAt(t)) continue;
    const along = readAlong(bendList, t).along;
    const spot = readLoop(quarter, along);
    const ahead = readWay(quarter, along);
    for (const half of [1, -1]) {
      const perp = new THREE.Vector3().crossVectors(ahead, UPWARDS).multiplyScalar(half);
      const at = spot.clone().addScaledVector(perp, 10.5);
      const flat = [-5, 0, 5].every((off) => findRoad(at.x + ahead.x * off, at.z + ahead.z * off) > 5.4);
      if (shopView || !flat || spot.y > 0.1 || Math.abs(at.x) > 44 || !taken.every((other) => Math.hypot(other.x - at.x, other.z - at.z) > other.radius + 4)) continue;
      shopView = {t: onBeat(t - 1.3), middle: t, spot, perp, at};
      const shop = buildNameShop();
      shop.position.set(at.x, 0, at.z);
      shop.rotation.y = Math.atan2(-perp.x, -perp.z);
      table.add(shop);
      for (let off = -5; off <= 5; off += 2.5) taken.push({x: at.x + ahead.x * off, z: at.z + ahead.z * off, radius: 3.5});
      taken.push({x: at.x - perp.x * 18, z: at.z - perp.z * 18, radius: 4}, {x: at.x - perp.x * 6, z: at.z - perp.z * 6, radius: 5});
    }
  }

  const bumperSpots = [];
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) for (const item of findBumpers(quarter)) if (!FLIP_BENDS.includes(item.bend)) bumperSpots.push({...item, quarter});
  for (let z = -545, number = 0; z > AVENUE[1] + 20; z -= 34, number += 1) {
    const half = number % 2 ? 1 : -1;
    bumperSpots.push({middle: new THREE.Vector3(half * 13, 0, z), radius: 3.2, out: new THREE.Vector3(half, 0, 0), bend: -1, quarter: number % 5});
  }
  const bumpers = buildBumpers(bumperSpots, random);
  table.add(bumpers);
  for (const item of bumperSpots) taken.push({x: item.middle.x, z: item.middle.z, radius: item.radius * 1.2});

  const animated = [];
  const stand = (part, x, z, turn, radius, size = 1) => {
    part.position.set(x, 0, z);
    part.rotation.y = turn;
    part.scale.setScalar(size);
    table.add(part);
    if (radius) taken.push({x, z, radius});
    return part;
  };
  // the score signs: on the skyline between one quarter and the next, one behind the spring's lift and one at the player's end
  const scoreSpots = [{x: 47, z: -24, turn: -Math.PI / 2, size: 0.62}, {x: -27, z: 23, turn: Math.PI}];
  for (const item of scoreSpots) for (const off of [-10, 10]) taken.push({x: item.x + Math.cos(item.turn) * off, z: item.z - Math.sin(item.turn) * off, radius: 3});
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) {
    const z = quarterMiddle(quarter) - 52;
    const x = [15, -15, 6, -6, 26, -26, 0].find((at) => [at - 10, at + 10].every((post) => findRoad(post, z) > 4 && taken.every((other) => Math.hypot(other.x - post, other.z - z) > other.radius + 1.5)));
    if (x === undefined) continue;
    scoreSpots.push({x, z, turn: 0});
    for (const post of [x - 10, x + 10]) taken.push({x: post, z, radius: 3});
  }
  const cranes = [[43, quarterMiddle(1) + 24, 2.6], [-43, quarterMiddle(1) - 8, -0.4], [42, quarterMiddle(1) - 20, 3.4]].map(([x, z, turn]) => stand(buildCrane(), x, z, turn, 6));
  const theatres = [[-43, quarterMiddle(2) + 6, Math.PI / 2], [43, quarterMiddle(2) - 18, -Math.PI / 2], [-43, quarterMiddle(0) - 22, Math.PI / 2]].map(([x, z, turn]) => stand(buildTheatre(), x, z, turn, 10, 0.9));
  const wheels = [[-43, quarterMiddle(4) - 6, Math.PI / 2], [43, quarterMiddle(4) + 26, -Math.PI / 2 - 0.3]].map(([x, z, turn]) => stand(buildBigWheel(), x, z, turn, 11, 0.9));

  const slingSpots = [];
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) {
    const candidates = [];
    for (let z = -40; z <= 40; z += 4) for (const x of [-38, -34, -18, -12, 10, 14, 34, 38]) candidates.push([random(), x, z + quarterMiddle(quarter)]);
    candidates.sort((one, two) => one[0] - two[0]);
    let count = 0;
    for (const [, x, z] of candidates) {
      const turn = x < 0 ? 1.2 : -1.2;
      const clear = [-6, 0, 6].every((off) => findRoad(x + Math.cos(turn) * off, z - Math.sin(turn) * off) > 7);
      if (!clear || !taken.every((other) => Math.hypot(other.x - x, other.z - z) > other.radius + 6)) continue;
      slingSpots.push({x, z, turn});
      taken.push({x, z, radius: 7});
      if ((count += 1) === 2) break;
    }
  }
  const slings = buildSlings(slingSpots);
  table.add(slings);

  const boardRows = [];
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) {
    let rows = 0;
    for (const piece of [3, 9, 6, 1, 4, 7, 2, 8]) {
      if (rows >= 3) break;
      const along = piece + 0.5;
      const spot = readLoop(quarter, along);
      const way = readWay(quarter, along);
      for (const side of [1, -1]) {
        const [x, z] = [spot.x - way.z * side * 8.4, spot.z + way.x * side * 8.4];
        const ends = [-8, -2.6, 2.6, 8].map((off) => [x + way.x * off, z + way.z * off]);
        if (spot.y > 0.1 || !ends.every(([px, pz]) => findRoad(px, pz) > 6 && taken.every((other) => Math.hypot(other.x - px, other.z - pz) > other.radius + 1.5))) continue;
        boardRows.push({x, y: 0, z, turn: Math.atan2(-way.z, way.x), quarter, piece, hitList: []});
        for (const [px, pz] of ends) taken.push({x: px, z: pz, radius: 2.8});
        rows += 1;
        break;
      }
    }
  }
  const billboards = buildBillboards(boardRows);
  table.add(billboards);

  const lightSpots = [];
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) {
    for (const piece of LIGHTS) {
      const spot = readLoop(quarter, piece + 0.5);
      const way = readWay(quarter, piece + 0.5);
      const clear = [-1, 1].every((side) => findRoad(spot.x - way.z * side * 6, spot.z + way.x * side * 6) > 5);
      if (clear && spot.y < 0.3) lightSpots.push({x: spot.x, y: 0, z: spot.z, turn: Math.atan2(way.x, way.z), high: 8.4, wide: 6, size: 0.75});
    }
    for (const x of [-36, 36]) {
      const z = quarterMiddle(quarter) + 46;
      if ((quarter > 0 || x < 0) && taken.every((other) => Math.hypot(other.x - x, other.z - z) > other.radius + 2)) lightSpots.push({x, y: 0, z, turn: x < 0 ? 0.35 : -0.35, high: 13, size: 1.7});
    }
  }
  for (let z = -532; z > AVENUE[1] + 30; z -= 52) lightSpots.push({x: 0, y: 0, z, turn: 0, high: 12.5, wide: 10, size: 0.9});
  // no pole of a traffic light in front of the shop's name
  if (shopView) for (let number = lightSpots.length - 1; number >= 0; number -= 1) {
    if (Math.hypot(lightSpots[number].x - shopView.spot.x, lightSpots[number].z - shopView.spot.z) < 22) lightSpots.splice(number, 1);
  }
  const lights = buildLights(lightSpots);
  table.add(lights);
  const lastLight = buildLights([{x: END_LANE, y: 0, z: END_LIGHT, turn: 0, high: 0.35, size: 0.62}]);
  table.add(lastLight);
  const endLines = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xb8b4a8}));
  endLines.position.set(END_LANE, 0.03, END_LIGHT + 0.8);
  table.add(endLines);

  const decks = [];
  for (let along = 0, list = []; along <= 10.001; along += 0.05) {
    const spot = readLoop(HILL_QUARTER, along);
    if (spot.y > 0.04) list.push(spot.clone());
    else if (list.length > 3) { decks.push(list); list = []; }
  }
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) {      // a low ramp before each jump
    for (const piece of JUMPS) {
      decks.push([0, 0.04, 0.08, 0.12, 0.16].map((off, number) => {
        const spot = readLoop(quarter, piece + 0.1 + off);
        spot.y += number * 0.22 - 0.02;
        return spot;
      }));
    }
  }
  table.add(buildDecks(decks, 3.4));
  const plunger = stand(buildPlunger(), PLUNGER.x, PLUNGER.z, 0, 0);
  const skyPlunger = stand(buildPlunger(), 0, -512, 0, 0);

  const town = buildTown(random, findRoad, taken);
  table.add(town.group);
  const pools = [...town.pools];
  for (const item of bumperSpots) pools.push({x: item.middle.x, z: item.middle.z, radius: item.radius * 2.4, colour: [0x40fff0, 0xffa030, 0xff40b0, 0xffd030, 0x50ffa0][item.quarter], power: 0.6});
  for (const item of lightSpots) pools.push({x: item.x, z: item.z, radius: 9, colour: 0xff2818, power: 0.7});
  pools.push({x: END_LANE, z: END_LIGHT + 2, radius: 7, colour: 0xff2010, power: 0.9});
  for (const item of flipperList) pools.push({x: item.node.x, z: item.node.z, radius: 8, colour: 0xfff0c0, power: 0.25});
  // painted into the road: arrows along every loop, rings round the bumpers, arrows into the spring's lane
  const inserts = [];
  const insertColours = ["#ffd23a", "#ff4a98", "#30e0d0", "#ff8a20"];
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) {
    for (let number = 0; number < 30; number += 1) {
      const along = number / 3 + 0.17;
      const spot = readLoop(quarter, along);
      const ahead = readWay(quarter, along);
      if (spot.y < 0.3) inserts.push({x: spot.x, z: spot.z, turn: Math.atan2(ahead.x, ahead.z), colour: insertColours[number % 4], size: 0.85});
    }
  }
  for (const item of bumperSpots) for (const size of [1.45, 1.75]) inserts.push({x: item.middle.x, z: item.middle.z, turn: 0, colour: insertColours[item.quarter % 4], ring: true, size: item.radius * size});
  for (let z = 6; z > -62; z -= 5) if (Math.abs(z - PLUNGER.z) > 7) inserts.push({x: PLUNGER.x, z, turn: Math.PI, colour: z % 2 ? "#ffd23a" : "#ff4a98", size: 1.2});
  const street = buildStreet(renderer, random, pools, inserts);
  table.add(street.mirror);
  table.add(buildRails());
  const towers = buildTowers(song, random);
  table.add(towers.group);
  const equalizer = buildEqualizer(song);
  table.add(equalizer);
  const scores = buildScoreSigns(song, scoreSpots);
  table.add(scores);

  // 3. The car, what happens at its wheels, the events and the guests
  const car = buildCar(random);
  table.add(car);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({opacity: 0.5, depthWrite: false}));
  shadow.receiveShadow = true;
  table.add(shadow);
  const multi = eventNamed("multiball");
  const multiball = buildMultiball(random, {beats: multi ? pulseList.filter((pulse) => pulse.t > multi.from && pulse.t < multi.to).map((pulse) => pulse.t) : [],
    from: multi?.from ?? 0, carZ: (t) => -540 - 14 * (t - multi.from)});
  const loose = buildLoose(random);
  table.add(multiball.group, multiball.gate, loose);
  const spill = buildSpill(random);
  const legs = buildLegs();
  const glass = buildGlass(random);
  const trail = buildTrail();
  scene.add(spill, legs);
  table.add(glass, trail);
  // the table's matrix at an age of the lifted-table event, for what falls off it
  const liftAt = (age, long) => LIFT * smooth(0.2, 1.9, age) * (1 - smooth(long - 1.7, long - 0.15, age));
  const matrixAt = (age) => {
    const lift = liftAt(age, eventNamed("tilt").long);
    return new THREE.Matrix4().compose(new THREE.Vector3(0, PIVOT * Math.sin(lift), PIVOT * (1 - Math.cos(lift))), new THREE.Quaternion().setFromEuler(new THREE.Euler(lift, 0, 0)), new THREE.Vector3(1, 1, 1));
  };
  const floats = buildFloats(random);
  table.add(floats);
  const launchEvent = eventNamed("launch");
  const LAUNCH_GO = 3.4;       // s after the launch's start: the spring goes down, a second of nothing, then it lets go
  const launchShare = (age) => clamp((age - LAUNCH_GO) / ((launchEvent?.long ?? 12) - LAUNCH_GO)) ** 0.82;
  const starAges = launchEvent ? pulseList.filter((pulse) => pulse.t > launchEvent.from + LAUNCH_GO + 0.9 && pulse.t < launchEvent.to - 0.4)
    .filter((_, number) => number % 3 === 0).map((pulse) => pulse.t - launchEvent.from) : [];
  const launch = buildLaunch(random, starAges, launchShare);
  table.add(launch);
  const cat = buildCat();
  const tyre = buildTyre();
  const pigeons = buildPigeons(random);
  const robot = buildRobot();
  table.add(cat, tyre, pigeons, robot);

  // 4. The car's way. Its place alone first, then how it stands there
  const readCourse = (quarter, t, into) => readLoop(quarter, readAlong(bendList, t).along, into);
  const spotA = new THREE.Vector3();
  const readPlace = (t, into, quarter = quarterAt(t)) => {
    const event = eventAt(t);
    if (t >= endAt - 3) {
      const left = 1 - clamp((t - (endAt - 3)) / 4.2);
      return into.set(END_LANE, 0, END_LIGHT + 0.8 + 2.36 + 40 * left ** 2.2);
    }
    if (event) {
      const age = t - event.from;
      if (event.name === "multiball") return into.set(Math.sin(age * 1.5) * 3.2 + Math.sin(age * 3.7) * 0.8, 0, -540 - 14 * age);
      if (event.name === "tilt") return into.set(Math.sin(age * 1.1) * 2.6, 0, -547 - 11.5 * age);
      const share = launchShare(age);
      if (age < LAUNCH_GO) return into.set(0, mix(5.65, 2.15, smooth(0.2, 2.3, age)), -512);
      launch.path.getPointAt(share, into);
      into.y += 1.85 * (1 - smooth(LAUNCH_GO, LAUNCH_GO + 1, age));
      return into;
    }
    if (calm && t >= calm.from && t < calm.to) {
      const age = t - calm.from;
      const long = calm.to - calm.from;
      return into.set(Math.sin(age * 0.45) * 13, 24 + 14 * Math.sin(Math.PI * clamp(age / long)) + Math.sin(age * 1.2), quarterMiddle(quarter) + 40 - age * 8);
    }
    if (t < drop) return into.set(PLUNGER.x, mix(5.65, 2.15, smooth(drop - 2.8, drop - 0.35, t)), PLUNGER.z);
    readCourse(quarter, t, into);
    const flight = (t - drop) / 1.5;
    if (flight < 1) {
      const go = smooth(0, 1, flight);
      into.x = mix(PLUNGER.x, into.x, go);
      into.z = mix(PLUNGER.z, into.z, go);
      into.y = mix(5.65, into.y, go) + 7 * Math.sin(Math.PI * flight);
    }
    return into;
  };
  const before = new THREE.Vector3();
  const after = new THREE.Vector3();
  const yawAt = (t, quarter) => {
    readPlace(t - 0.05, before, quarter);
    readPlace(t + 0.05, after, quarter);
    return Math.hypot(after.x - before.x, after.z - before.z) < 0.02 ? Math.PI : Math.atan2(after.x - before.x, after.z - before.z);
  };
  const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const poseAt = (t) => {
    const quarter = quarterAt(t);
    const beat = beatAt(t);
    const pose = {spot: new THREE.Vector3(), yaw: Math.PI, pitch: 0, bank: 0, roll: 0, steer: 0, drift: 0, squat: [0, 0], lift: 0, wind: 0.8, droop: 0, spin: 0, speed: 0};
    readPlace(t, pose.spot, quarter);
    const event = eventAt(t);
    const isCalm = calm && t >= calm.from && t < calm.to && !event;
    const isEnd = t >= endAt - 3;
    const isWaiting = t < drop || (event?.name === "launch" && t - event.from < LAUNCH_GO);
    const bounce = beat.power * Math.exp(-beat.age * 9) * Math.cos(beat.age * 30);
    pose.squat = [bounce * 0.035, bounce * 0.035];
    pose.spin = t * 30;
    if (isWaiting) {
      pose.yaw = t < drop ? Math.atan2(-1, -0.6) : Math.PI;
      const shiver = t < drop ? smooth(drop - 1.4, drop - 0.2, t) : smooth(1.4, 2.4, t - event.from) * smooth(3.4, 2.5, t - event.from);
      pose.squat = [bounce * 0.05 + Math.sin(t * 47) * 0.012 * shiver, bounce * 0.05];
      pose.wind = 0.05;
      pose.spin = smooth(drop - 1.6, drop, t) * t * 40;
      return pose;
    }
    if (isEnd) {
      const left = 1 - clamp((t - (endAt - 3)) / 4.2);
      const age = t - (endAt + 1.2);
      const dip = age > 0 ? Math.exp(-age * 4) * Math.cos(age * 14) * 0.08 : left < 0.45 ? smooth(0.45, 0, left) * 0.08 : 0;
      pose.squat = [dip, -dip * 0.6];
      pose.wind = left;
      pose.spin = -40 * left ** 2.2 / WHEEL;
      return pose;
    }
    pose.yaw = yawAt(t, quarter);
    const turn = wrapAngle(yawAt(t + 0.1, quarter) - yawAt(t - 0.1, quarter)) / 0.2;
    pose.speed = readPlace(t + 0.05, after, quarter).distanceTo(readPlace(t - 0.05, before, quarter)) * 10;
    pose.drift = isCalm ? 0 : clamp(turn * 0.13, -0.5, 0.5);
    pose.yaw += pose.drift;
    pose.steer = clamp(-pose.drift * 0.7, -0.34, 0.34);
    pose.roll = clamp(turn * 0.04, -0.09, 0.09);
    pose.pitch = -Math.atan2(after.y - before.y, Math.hypot(after.x - before.x, after.z - before.z) + 1e-3);
    if (isCalm) {
      const long = calm.to - calm.from;
      pose.bank = Math.PI * 2 * smooth(long * 0.2, long * 0.8, t - calm.from);
      pose.pitch = Math.sin(t * 0.8) * 0.12;
      pose.droop = 0.14;
      pose.wind = 0.35;
      pose.spin = t * 4;
      return pose;
    }
    if (event) {
      if (event.name === "launch") {
        pose.bank = Math.sin((t - event.from) * 1.4) * 0.18;
        pose.droop = 0.12;
      } else if (beat.number % 4 === 0) {
        pose.lift = 0.45 * Math.sin(Math.PI * beat.share);
      }
      return pose;
    }
    const along = readAlong(bendList, t);
    const kick = Math.exp(-along.age * 6) * Math.cos(along.age * 19);
    if (FLIP_BENDS.includes(along.number % 10) && along.age < 0.45) {       // struck by a flipper: it hops and rocks
      pose.lift += 0.75 * Math.sin(Math.PI * along.age / 0.45);
      pose.roll += 0.14 * Math.sin(Math.PI * along.age / 0.45) * (along.number % 2 ? 1 : -1);
    }
    pose.squat[0] += kick * 0.085;
    pose.squat[1] += kick * 0.085;
    pose.roll += Math.sin(along.age * 16) * Math.exp(-along.age * 5) * 0.09 * (along.number % 2 ? 1 : -1);
    if (along.age < 0.24) pose.lift += 0.28 * Math.sin(Math.PI * along.age / 0.24);
    if (JUMPS.includes(along.number % 10) && along.long > 0.9) {
      const up = (along.share - 0.25) / 0.5;
      if (up > 0 && up < 1) {
        pose.lift += 2.6 * 4 * up * (1 - up) + 0.2;
        pose.pitch -= (1 - 2 * up) * 0.2;
        pose.droop = 0.12 * Math.sin(Math.PI * up);
        pose.roll *= 0.3;
      } else if (up >= 1) {
        const hit = (along.share - 0.75) * along.long;
        const sink = Math.exp(-hit * 7) * Math.cos(hit * 24) * 0.14;
        pose.squat[0] += sink;
        pose.squat[1] += sink;
      }
    }
    return pose;
  };

  // 5. What each beat and bend sets off
  const sparkList = [];
  for (let number = 1; number < bendList.length; number += 1) {
    const {t} = bendList[number];
    if (t < drop + 1.5 || t > endAt - 3 || eventAt(t) || (calm && t >= calm.from && t < calm.to)) continue;
    const quarter = quarterAt(t);
    const bumper = bumpers.list.find((item) => item.quarter === quarter && item.bend === number % 10);
    const flipper = flipperList.find((item) => item.quarter === quarter && item.bend === number % 10);
    const spot = readLoop(quarter, number);
    if (flipper) {
      flipper.hitList.push(t);
      sparkList.push({t, x: spot.x + flipper.out.x * 1.2, y: spot.y + 0.9, z: spot.z + flipper.out.z * 1.2, colour: "#ffe080", count: 130, speed: 20, life: 0.7, size: 0.45, lift: 0.9});
    } else if (bumper) {
      bumper.hitList.push(t);
      const at = bumper.middle.clone().addScaledVector(bumper.out, -bumper.radius * 0.98);
      sparkList.push({t, x: at.x, y: spot.y + 0.9, z: at.z, colour: number % 2 ? "#ffd060" : "#60f0ff", count: 70, speed: 17, life: 0.6, size: 0.45, lift: 0.8});
    } else sparkList.push({t, x: spot.x, y: spot.y + 0.3, z: spot.z, colour: "#ffb050", count: 30, speed: 9, life: 0.45, size: 0.3, lift: 0.5});
    for (const row of boardRows) if (row.quarter === quarter && row.piece === (number - 1) % 10) row.hitList.push(t - (t - bendList[number - 1].t) * 0.5);
    const lastPiece = (number - 1) % 10;
    if (JUMPS.includes(lastPiece)) {
      const land = bendList[number - 1].t + (t - bendList[number - 1].t) * 0.75;
      const down = readCourse(quarter, land, new THREE.Vector3());
      sparkList.push({t: land, x: down.x, y: down.y + 0.15, z: down.z, colour: "#ffc870", count: 90, speed: 13, life: 0.5, size: 0.35, lift: 0.4});
    }
  }
  for (const {t, x, z} of multiball.hits) {
    sparkList.push({t, x, y: 1, z, colour: "#ffd880", count: 160, speed: 16, life: 0.7, size: 0.45, lift: 0.8});
  }
  if (multi) {
    pulseList.filter((pulse) => pulse.t > multi.from && pulse.t < multi.to).forEach((pulse, number) => {
      for (const item of bumpers.list) if (item.bend === -1 && Math.abs(item.middle.z - readPlace(pulse.t, spotA).z) < 90 && (Math.round(item.middle.z) + number) % 3 === 0) item.hitList.push(pulse.t);
    });
  }
  for (const event of eventList) if (event.name === "launch") sparkList.push({t: event.from + LAUNCH_GO, x: 0, y: 3, z: -512, colour: "#ffd880", count: 700, speed: 38, life: 1.3, size: 0.8, lift: 1});
  sparkList.push({t: drop, x: PLUNGER.x, y: 3, z: PLUNGER.z, colour: "#ffd880", count: 500, speed: 30, life: 1.2, size: 0.7});
  const sparks = buildSparks(sparkList, random, {drag: 2.6, fall: 18});
  table.add(sparks);

  // the rubber the rear wheels leave, a ribbon behind each
  const TRAIL = 26;
  const trailList = [-1, 1].map((half) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    geometry.setAttribute("aLook", new THREE.BufferAttribute(new Float32Array(TRAIL * 2), 1));
    geometry.setIndex(Array.from({length: TRAIL - 1}, (_, number) => [number * 2, number * 2 + 2, number * 2 + 1, number * 2 + 1, number * 2 + 2, number * 2 + 3]).flat());
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: "attribute float aLook; varying float vLook; void main() { vLook = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying float vLook; void main() { gl_FragColor = vec4(0.004, 0.003, 0.006, vLook); }"}));
    mesh.frustumCulled = false;
    table.add(mesh);
    return {half, mesh};
  });

  // 6. Light
  scene.environment = buildSurround(renderer, random);
  scene.environmentIntensity = 0.85;
  const sky = buildSky();
  scene.add(sky.dome, buildBelow(random));
  scene.fog = new THREE.FogExp2(0x201840, 0.0019);
  const hemi = new THREE.HemisphereLight(0x8090ff, 0x301830, 1.5);
  const key = new THREE.DirectionalLight(0xffc080, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.04;
  const rim = new THREE.DirectionalLight(0x40d8ff, 1.8);
  const pinkLamp = new THREE.PointLight(0xff3f8a, 60, 30, 1.6);
  const warmLamp = new THREE.PointLight(0xffb050, 40, 30, 1.6);
  scene.add(hemi, key, key.target, rim, rim.target);
  table.add(pinkLamp, warmLamp);

  // 7. The views
  const cutSet = new Set([0, drop, onBeat(drop + 2.6)]);
  for (const from of sectionList) cutSet.add(from);
  for (const event of eventList) { cutSet.add(event.from); cutSet.add(event.to); }
  if (calm) { cutSet.add(calm.from); cutSet.add(calm.to); }
  const fixed = [...cutSet].sort((one, two) => one - two);
  const isFree = (t) => !eventAt(t + 0.01) && !(calm && t >= calm.from - 0.01 && t < calm.to - 0.01) && t >= drop + 2.5 && t < endAt - 3;
  pulseList.forEach((pulse, number) => {
    const step = isChorus(pulse.t) ? 8 : 10;
    if (number % step === 0 && isFree(pulse.t) && fixed.every((t) => Math.abs(t - pulse.t) > 1.4)) cutSet.add(pulse.t);
  });
  // one cut for the first flipper's blow and one for the shop: no other cut in the middle of either
  const opening = onBeat(drop + 2.6);
  const firstFlip = flipperList.flatMap((item) => item.hitList).sort((one, two) => one - two).find((t) => t > opening + 0.5);
  const keepClear = (from, to) => {
    for (const t of [...cutSet]) if (t > from + 0.05 && t < to && !fixed.includes(t)) cutSet.delete(t);
  };
  if (firstFlip !== undefined) keepClear(opening, firstFlip + 1.2);
  if (shopView && isFree(shopView.t + 0.05)) {
    keepClear(shopView.t - 1.2, shopView.t + 2.8);
    cutSet.add(shopView.t);
    const end = onBeat(shopView.t + 2.5);
    if (![...cutSet].some((t) => t > shopView.t && t <= end)) cutSet.add(end);
  }
  const VIEW_BAG = ["chase", "flipper", "front", "bumper", "wheel", "high", "bonnet", "side", "orbit", "table", "hero"];
  const GUESTS = {quiet: ["cat", "robot", "pigeons", "tyre"], loud: ["pigeons", "tyre", "cat", "none"]};
  let bag = [];
  let lastGuest = "";
  const cutList = [...cutSet].sort((one, two) => one - two);
  const flipIn = (from, to) => {
    const quarter = quarterAt(from + 0.05);
    for (const item of flipperList) {
      const hit = item.quarter === quarter ? item.hitList.find((t) => t > from + 0.3 && t < to - 0.15) : undefined;
      if (hit !== undefined) return {item, hit};
    }
    return null;
  };
  const shotList = cutList.map((t, number) => {
    const side = number % 2 ? 1 : -1;
    if (!isFree(t + 0.05)) return {t, name: "", guest: "none", side};
    if (shopView && Math.abs(t - shopView.t) < 0.01) return {t, name: "shop", guest: "none", side};
    if (!bag.length) bag = [...VIEW_BAG];
    const next = cutList[number + 1] ?? song.seconds;
    const flip = flipIn(t, next);
    let name = Math.abs(t - opening) < 0.01 && flip ? "flipper" : bag.shift();
    if (name === "flipper" && !flip) name = "chase";
    const pool = GUESTS[song.read(song.intensity, t + 1) < 0.62 ? "quiet" : "loud"].filter((guest) => guest !== lastGuest);
    lastGuest = pool[Math.floor(random() * pool.length)];
    return {t, name, flip, guest: ["bonnet", "wheel", "table", "flipper"].includes(name) ? "none" : lastGuest, side: random() < 0.5 ? -1 : 1};
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t + 1e-4) ?? shotList[0];

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const way = new THREE.Vector3();
  const side = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const near = new THREE.Vector3();
  const set = (vector, base, x, y, z) => vector.set(base.x + x, base.y + y, base.z + z);
  const fromCar = (vector, x, y, z) => car.localToWorld(vector.set(x, y, z)) && table.worldToLocal(vector);
  const clearBumpers = () => {
    for (const item of town.obstacles) {                      // over a house, a tree or a lamp post, gently
      const far = Math.hypot(eye.x - item.x, eye.z - item.z);
      if (far < item.radius + 3 && eye.y < item.high + 0.8) eye.y += (item.high + 0.8 - eye.y) * smooth(item.radius + 3, item.radius + 0.8, far);
    }
    for (const item of bumpers.list) {
      const far = Math.hypot(eye.x - item.middle.x, eye.z - item.middle.z);
      const room = item.radius * 1.3 + 1.7;
      if (far < room && eye.y < item.radius * 2.1) {
        eye.x = item.middle.x + (eye.x - item.middle.x) / (far || 1) * room;
        eye.z = item.middle.z + (eye.z - item.middle.z) / (far || 1) * room;
      }
    }
  };

  // Each view sets `eye` and `look` in the table's measure and returns the angle of the lens
  const placeCourse = (t, shot, pose) => {
    const since = t - shot.t;
    const spot = pose.spot;
    const quarter = quarterAt(t);
    way.copy(spot).sub(readPlace(t - 0.45, near, quarter)).setY(0);
    if (way.lengthSq() < 0.01) way.set(0, 0, -1);
    way.normalize();
    side.crossVectors(way, UP).multiplyScalar(shot.side);
    if (shot.name === "flipper") {                               // from inside the bend, at the bat as it strikes
      const {item} = shot.flip;
      eye.copy(item.node).addScaledVector(item.out, -8).addScaledVector(item.ahead, 6);
      eye.y += 8.5;
      look.copy(item.node).addScaledVector(item.out, 2).addScaledVector(item.ahead, -1.5).lerp(spot, 0.6).y += 0.4 + pose.lift * 0.5;
      return clamp(2 * Math.atan(5.6 / Math.max(5, eye.distanceTo(look))) * 57.3, 32, 62);
    }
    if (shot.name === "shop") {                                  // across the road at the record shop, the car passing between
      const {perp, at, spot: mid} = shopView;
      eye.copy(mid).addScaledVector(perp, -8.5 - since * 0.3);
      eye.y = 2.3;
      look.copy(at).lerp(spot, 0.22).setY(3.4);
      return 50;
    }
    if (shot.name === "chase") {
      eye.copy(spot).addScaledVector(way, -5.4 - since * 0.15).addScaledVector(side, 2.6);
      eye.y += 2.1 + pose.lift * 0.5;
      look.copy(spot).addScaledVector(way, 3.5);
      look.y += 0.9 + pose.lift * 0.7;
      return 56;
    }
    if (shot.name === "front") {
      readPlace(t + 0.42, eye, quarter);
      eye.addScaledVector(side, 1.8).y += 2.0;
      look.copy(spot).y += 0.8 + pose.lift * 0.8;
      return 46;
    }
    if (shot.name === "bumper") {
      const next = bendList.findIndex((bend) => bend.t > shot.t + 1.2);
      const bumper = bumpers.list.find((item) => item.quarter === quarter && item.bend === next % 10) ?? bumpers.list.find((item) => item.quarter === quarter);
      eye.copy(bumper.middle).addScaledVector(bumper.out, -bumper.radius * 1.3 - 1.8).addScaledVector(side.set(-bumper.out.z, 0, bumper.out.x), 2.4 * shot.side);
      eye.y = readLoop(quarter, next).y + 2.1;
      look.copy(spot).y += 0.6 + pose.lift;
      return clamp(2 * Math.atan(5 / Math.max(5, eye.distanceTo(look))) * 57.3, 32, 66);
    }
    if (shot.name === "wheel") {
      fromCar(eye, shot.side * (3.0 - since * 0.15), 0.6, 2.6 - since * 0.5);
      fromCar(look, shot.side * 0.55, 0.62, 0.2);
      return 50;
    }
    if (shot.name === "bonnet") {
      fromCar(eye, shot.side * 0.75, 2.5, 3.0 + since * 0.15);
      fromCar(look, -shot.side * 0.1, 0.45, -0.6);
      return 58;
    }
    if (shot.name === "high") {
      set(eye, spot, shot.side * (16 - since * 2), 27 + since * 1.5, 26);
      set(look, spot, 0, 0, -6);
      return 50;
    }
    if (shot.name === "side") {
      eye.copy(spot).addScaledVector(side, 6.2).addScaledVector(way, 2.5 - since * 1.6);
      eye.y += 1.8;
      look.copy(spot).addScaledVector(way, 0.4);
      look.y += 0.7 + pose.lift * 0.7;
      return 46;
    }
    if (shot.name === "orbit") {
      const at = Math.atan2(way.x, way.z) + shot.side * (0.7 + since * 0.55);
      set(eye, spot, Math.sin(at) * 7, 3.3, Math.cos(at) * 7);
      set(look, spot, 0, 0.6 + pose.lift * 0.6, 0);
      return 48;
    }
    if (shot.name === "table") {
      const middle = quarterMiddle(quarter);
      eye.set(shot.side * (36 - since * 3), 66, middle + 92);
      look.set(shot.side * 3, 0, middle - 18);
      return 52;
    }
    set(eye, spot, shot.side * 12, 7.5 - since * 0.4, 12 - since);
    set(look, spot, 0, 1.6, 0);
    return 48;
  };
  const placeEvent = (t, event, pose) => {
    const age = t - event.from;
    const part = Math.min(3, Math.floor(age / event.long * 4));
    const local = age - part * event.long / 4;
    const spot = pose.spot;
    if (event.name === "multiball") {
      if (part === 0) { set(eye, spot, 3.5, 3.6 + local * 0.4, 11); set(look, spot, -1, 5.5, -40); return 58; }
      if (part === 1) { set(eye, spot, 7 - local * 2, 24, 22); set(look, spot, -1, 0, -22); return 55; }
      if (part === 2) { set(eye, spot, -5.5 + local, 4.2, -13); set(look, spot, 1, 1.4, 3); return 62; }
      set(eye, spot, 1, 11 + local, 25); set(look, spot, 0, 3, -30);
      return 54;
    }
    if (part === 0) { set(eye, spot, 5 - local, 3.6, 16); set(look, spot, 0, 1.5, -26); return 62; }
    if (part === 1) { set(eye, spot, -7 + local, 6, 13); set(look, spot, 0, 0.5, -5); return 56; }
    if (part === 2) { set(eye, spot, 9, 2.2, -3 - local * 2); set(look, spot, -3, 1, 8); return 66; }
    set(eye, spot, -4, 5.5, 11); set(look, spot, 0, 1, -18);
    return 64;
  };
  const placeLaunch = (t, event, pose) => {
    const age = t - event.from;
    const spot = pose.spot;
    if (age < LAUNCH_GO - 1) { eye.set(13 - age * 1.5, 7.8 - age * 0.3, -510.5); look.set(0, 3.8, -512); return 52; }
    if (age < LAUNCH_GO + 0.25) { const along = age - LAUNCH_GO + 1; fromCar(eye, 2.6 - along * 0.4, 1.3, 4.6 - along * 0.6); fromCar(look, 0, 0.75, 0); return 46; }
    const share = launchShare(age);
    const long = (age - LAUNCH_GO) / (event.long - LAUNCH_GO);
    launch.path.getTangentAt(share, way);
    side.crossVectors(way, UP).normalize();
    if (long < 0.3) {
      eye.copy(spot).addScaledVector(way, -11).addScaledVector(side, 4);
      eye.y += 3.4;
      look.copy(spot).addScaledVector(way, 9);
      return 62;
    }
    if (long < 0.55) {
      eye.copy(spot).addScaledVector(way, -14).addScaledVector(side, -7);
      eye.y += 13;
      look.copy(spot).addScaledVector(way, 8).y -= 7;
      return 64;
    }
    if (long < 0.78) {
      eye.copy(spot).addScaledVector(way, 8).addScaledVector(side, 6);
      eye.y += 2.5;
      look.copy(spot).y += 0.5;
      return 60;
    }
    const out = smooth(0.78, 1, long);
    eye.set(spot.x + 7 + out * 7, spot.y + 9 + out * 12, spot.z - 13 - out * 14);
    look.set(spot.x * 0.85, spot.y - 7 - out * 9, spot.z + 14 + out * 18);
    return 66;
  };

  // Where a view's guest stands: on the ground beside the car as that view sees it, worked out once from the view itself
  const guestSpots = new Map();
  const findGuestSpot = (shot) => {
    if (guestSpots.has(shot)) return guestSpots.get(shot);
    const middle = shot.t + 1.2;
    const pose = poseAt(middle);
    placeCourse(middle, shot, pose);
    clearBumpers();
    const view = look.clone().sub(eye).setY(0).normalize();
    const across = new THREE.Vector3().crossVectors(view, UP).normalize();
    let found = null;
    for (const half of [shot.side, -shot.side]) {
      const spot = pose.spot.clone().addScaledVector(across, half * (isTall ? 2.4 : 4.3)).addScaledVector(view, isTall ? 2.5 : -0.5);
      const isClear = bumpers.list.every((item) => Math.hypot(item.middle.x - spot.x, item.middle.z - spot.z) > item.radius + 1);
      if (isClear && pose.spot.y < 0.2) { found = {spot: spot.setY(0), across: across.clone().multiplyScalar(half), view}; break; }
    }
    guestSpots.set(shot, found);
    return found;
  };
  const carWorld = new THREE.Vector3();
  const scratch = new THREE.Vector3();

  // How wide the car is in the picture, 1 the whole width, and where its middle stands
  const corners = [-0.95, 0.95].flatMap((x) => [0.1, 1.4].flatMap((y) => [-2.3, 2.3].map((z) => new THREE.Vector3(x, y, z))));
  const corner = new THREE.Vector3();
  const readFrame = () => {
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    let [left, right, low, high] = [9, -9, 9, -9];
    for (const point of corners) {
      car.localToWorld(corner.copy(point)).project(camera);
      [left, right, low, high] = [Math.min(left, corner.x), Math.max(right, corner.x), Math.min(low, corner.y), Math.max(high, corner.y)];
    }
    return {wide: (right - left) / 2, high: (high - low) / 2};
  };
  const carMid = new THREE.Vector3();
  const aim = new THREE.Vector3();
  // Brings the car up to `share` of the picture's width: the camera comes nearer, then the lens narrows, and it turns toward the car
  const frameCar = (share) => {
    const wanted = isTall ? Math.min(0.66, share * 1.5) : share;
    car.localToWorld(carMid.set(0, 0.8, 0));
    camera.lookAt(look);
    let frame = readFrame();
    if (frame.wide >= wanted) return;
    const near = Math.max(0.62, frame.wide / wanted, 5.2 / Math.max(5.2, camera.position.distanceTo(carMid)));
    camera.position.lerpVectors(carMid, camera.position, near);
    const turned = 1 - clamp(frame.wide / wanted);
    aim.copy(look).lerp(carMid, clamp(turned * 1.6));
    camera.lookAt(aim);
    frame = readFrame();
    if (frame.wide < wanted && frame.wide > 0) {
      const zoom = Math.max(frame.wide / wanted, frame.high / 0.62);
      const fov = 2 * Math.atan(Math.tan(camera.fov / 114.59) * Math.min(1, zoom)) * 57.296;
      camera.fov = Math.max(isTall ? 34 : 24, fov);
      camera.updateProjectionMatrix();
    }
  };

  const caster = new THREE.Raycaster();
  // For the tests, after `draw`: what stands between the camera and the car, and what is right at the lens
  const check = () => {
    const solids = [];
    table.traverseVisible((part) => {
      let owner = part;
      while (owner && owner !== car) owner = owner.parent;
      if (part.isMesh && !owner && part !== street.mirror && !part.material.transparent) solids.push(part);
    });
    for (const mesh of solids) if (mesh.isInstancedMesh && mesh.userData.moves) mesh.boundingSphere = null;
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    const name = (hit) => `${hit.object.geometry.type}@${table.worldToLocal(hit.point.clone()).toArray().map(Math.round).join(",")}`;
    // the car counts as hidden when two of seven points over it are covered
    const covers = [[0, 0.9, 0], [0, 0.8, 1.9], [0, 0.8, -1.9], [0.8, 0.55, 1.2], [-0.8, 0.55, 1.2], [0.8, 0.55, -1.2], [-0.8, 0.55, -1.2]].map((spot, number) => {
      const point = car.localToWorld(new THREE.Vector3(...spot));
      if (number > 2 && (spot[0] > 0) !== (car.worldToLocal(camera.position.clone()).x > 0)) return null;     // the far side is the car's own to cover
      const far = camera.position.distanceTo(point);
      caster.set(camera.position, point.sub(camera.position).normalize());
      caster.far = far - 1.2;
      return caster.intersectObjects(solids, false)[0];
    });
    const between = covers.filter(Boolean).length >= 2 ? covers.find(Boolean) : null;
    let lens = null;
    for (const [x, y] of [[0, 0], [-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) {
      caster.setFromCamera(new THREE.Vector2(x, y), camera);
      caster.far = 2.4;
      lens ??= caster.intersectObjects(solids, false)[0];
    }
    return {hidden: between ? name(between) : "", lens: lens ? name(lens) : "", wide: Math.round(readFrame().wide * 100) / 100};
  };

  loose.traverse((part) => { part.userData.moves = true; });

  // Every moment at which the view changes
  const cutTimes = new Set(shotList.map((shot) => shot.t));
  for (const event of eventList) {
    for (const share of [0, 0.25, 0.5, 0.75, 1]) cutTimes.add(event.from + event.long * share);
    if (event.name === "launch") for (const age of [LAUNCH_GO - 1, LAUNCH_GO + 0.25, ...[0.3, 0.55, 0.78].map((share) => LAUNCH_GO + share * (event.long - LAUNCH_GO))]) cutTimes.add(event.from + age);
  }
  if (calm) for (const share of [0, 0.3, 0.68, 1]) cutTimes.add(mix(calm.from, calm.to, share));
  for (const t of [drop - 2.6, drop, endAt - 3, endAt - 0.4, endAt + 1.6]) cutTimes.add(t);
  const cuts = [...cutTimes].filter((t) => t >= 0 && t < song.seconds).sort((one, two) => one - two);
  const cutAt = (t) => Math.max(0, cuts.findLastIndex((from) => from <= t + 1e-4));

  // For each stretch between two cuts, the first way of moving its camera that hides the car and fills the lens at none of the
  // quarter seconds in it; worked out when the stretch is first drawn, and the same whatever was drawn before
  const chosen = new Map();
  const chooseView = (t) => {
    const place = cutAt(t);
    if (chosen.has(place)) return chosen.get(place);
    const moments = [];
    for (let at = Math.ceil(cuts[place] * 4 - 1e-3) / 4; at < (cuts[place + 1] ?? song.seconds) - 1e-3; at += 0.25) moments.push(at);
    let best = VARIANTS[0];
    let least = Infinity;
    for (const variant of VARIANTS) {
      let bad = 0;
      for (const at of moments) {
        arrange(at, variant);
        const found = check();
        bad += (found.hidden ? 1 : 0) + (found.lens ? 1 : 0);
        if (bad >= least) break;
      }
      if (bad < least) [best, least] = [variant, bad];
      if (least === 0) break;
    }
    chosen.set(place, best);
    return best;
  };

  // Puts everything where it is at `t`, the camera moved as `variant` says; returns how hard the picture is kicked
  const arrange = (t, [turnBy, liftBy, farBy]) => {
      const beat = beatAt(t);
      const pulse = beat.power * Math.exp(-beat.age * 7);
      const event = eventAt(t);
      const age = event ? t - event.from : 0;
      const isCalm = Boolean(calm && t >= calm.from && t < calm.to && !event);
      const shot = shotAt(t);
      const quarter = quarterAt(t);
      const mood = MOODS[quarter];
      const pose = poseAt(t);

      // 1. The table's lift
      const lift = event?.name === "tilt" ? LIFT * smooth(0.2, 1.9, age) * (1 - smooth(event.long - 1.7, event.long - 0.15, age)) : 0;
      table.rotation.x = lift;
      table.position.set(0, PIVOT * Math.sin(lift), PIVOT * (1 - Math.cos(lift)));
      table.updateMatrixWorld();

      // 2. The car
      car.position.copy(pose.spot);
      car.position.y += pose.lift;
      car.rotation.set(pose.pitch, pose.yaw, pose.bank, "YXZ");
      if (isCalm || event?.name === "launch") {                  // it turns about its middle, not about the road
        scratch.set(0, -0.7, 0).applyEuler(car.rotation);
        car.position.add(scratch).y += 0.7;
      }
      car.show({t, spin: pose.spin, steer: pose.steer, roll: pose.roll, lift: 0, squat: pose.squat, wind: pose.wind, droop: pose.droop});
      car.updateMatrixWorld(true);
      shadow.position.set(pose.spot.x, pose.spot.y + 0.02, pose.spot.z);
      shadow.visible = !isCalm && !(event?.name === "launch") && t > drop + 1.5 && pose.spot.y < 0.1;
      for (const {half, mesh} of trailList) {
        const spots = mesh.geometry.attributes.position;
        const looks = mesh.geometry.attributes.aLook;
        const isOn = !event && !isCalm && t > drop + 1.6 && t < endAt - 3 && pose.lift < 0.4;
        mesh.visible = isOn;
        if (!isOn) continue;
        for (let number = 0; number < TRAIL; number += 1) {
          const then = t - number * 0.03;
          const place = readPlace(then, near, quarter);
          const along = readAlong(bendList, then);
          const yaw = yawAt(then, quarter);
          const drift = clamp(wrapAngle(yawAt(then + 0.1, quarter) - yawAt(then - 0.1, quarter)) / 0.2 * 0.13, -0.5, 0.5);
          const turned = yaw + drift;
          const x = place.x + Math.cos(turned) * half * TRACK + Math.sin(turned) * AXLES[1];
          const z = place.z - Math.sin(turned) * half * TRACK + Math.cos(turned) * AXLES[1];
          for (const edge of [0, 1]) {
            spots.setXYZ(number * 2 + edge, x + Math.cos(yaw) * (edge - 0.5) * 0.26, place.y + 0.04, z - Math.sin(yaw) * (edge - 0.5) * 0.26);
            const isUp = JUMPS.includes(along.number % 10) && along.share > 0.25 && along.share < 0.75;
            looks.setX(number * 2 + edge, isUp ? 0 : (1 - number / TRAIL) * clamp(0.2 + Math.abs(drift) * 2.2));
          }
        }
        spots.needsUpdate = true;
        looks.needsUpdate = true;
      }

      // 3. The machines
      bumpers.show(t, pulse);
      slings.show(t, beat);
      billboards.show(t);
      scores.show(t, beat.number);
      for (const item of flipperList) {                            // it lies open, swings in to the blow and falls back
        const last = item.hitList.findLast((hit) => hit <= t);
        const next = item.hitList.find((hit) => hit > t);
        const strike = Math.max(last === undefined ? 0 : Math.exp(-(t - last) * 4), next === undefined ? 0 : smooth(next - 0.14, next, t));
        item.part.rotation.y = item.turn + item.inward * (strike * 0.12 - (1 - strike) * 0.38);
      }
      for (const {half, part, turn} of endFlippers) part.rotation.y = turn - half * 0.55 * Math.exp(-((beat.number + (half > 0 ? 2 : 0)) % 4 === 0 ? beat.age : 9) * 7);
      const isRed = isChorus(t) || Boolean(event);
      const snares = song.snares.reduce((count, hit) => count + (hit.t <= t && hit.s > 0.3 ? 1 : 0), 0);
      const run = beat.number % 4 === 0 ? Math.exp(-beat.age * 4) : 0;
      lights.show(isRed ? 0 : [2, 1, 0, 1][Math.floor(snares / 2) % 4], isRed ? Math.max(run, pulse * 0.5) : song.pulse(song.snares, t, 9) * 0.7);
      lastLight.show(t >= endAt + 1.2 ? 2 : 0, t >= endAt + 1.2 ? Math.exp(-(t - endAt - 1.2) * 1.5) : pulse * 0.3);
      plunger.set(t < drop ? smooth(drop - 2.8, drop - 0.35, t) + Math.sin(t * 40) * 0.01 : Math.exp(-(t - drop) * 6) * Math.cos((t - drop) * 25) * -0.25);
      const launchAge = event?.name === "launch" ? age : null;
      skyPlunger.visible = true;
      skyPlunger.set(launchAge === null ? 0 : launchAge < LAUNCH_GO ? smooth(0.2, 2.3, launchAge) : Math.exp(-(launchAge - LAUNCH_GO) * 5) * Math.cos((launchAge - LAUNCH_GO) * 24) * -0.3);
      for (const crane of cranes) crane.show(t, pulse);
      for (const theatre of theatres) theatre.show(t, beat.number);
      for (const wheel of wheels) wheel.show(t);
      towers.show(t);
      equalizer.show(t, isCalm || launchAge !== null ? null : pose.spot);
      multiball.group.show(t, event?.name === "multiball" ? event.from : null, pose.spot);
      multiball.gate.visible = true;
      const tilt = eventNamed("tilt");
      const isTilting = event?.name === "tilt";
      loose.visible = !event || isTilting;
      launch.show(launchAge);
      sparks.show(t);

      // 4. The guest of this view
      cat.visible = tyre.visible = pigeons.visible = robot.visible = false;
      const stage_ = !event && !isCalm && shot.name && shot.guest !== "none" ? findGuestSpot(shot) : null;
      if (stage_) {
        const since = t - shot.t;
        const {spot, across, view} = stage_;
        const facing = Math.atan2(-view.x, -view.z);
        if (shot.guest === "cat") {
          cat.visible = true;
          cat.position.copy(spot);
          cat.rotation.y = facing;
          cat.scale.setScalar(1.7);
          cat.show(t, beat);
        } else if (shot.guest === "pigeons") {
          pigeons.visible = true;
          pigeons.position.copy(spot);
          pigeons.show(t, since - 0.9);
        } else {
          const walker = shot.guest === "tyre" ? tyre : robot;
          const speed = shot.guest === "tyre" ? 4 : 1.6;
          walker.visible = true;
          walker.position.copy(spot).addScaledVector(across, (since - 1.2) * speed);
          walker.rotation.y = shot.guest === "tyre" ? Math.atan2(across.x, across.z) : facing + 0.5;
          if (shot.guest === "tyre") tyre.show(since * speed, beat);
        }
      }

      // 5. The camera
      let fov = 55;
      let isWorld = false;
      const isEnd = t >= endAt - 3;
      if (isEnd) {
        if (t < endAt - 0.4) { eye.set(END_LANE + 3.4, 1.5, END_LIGHT - 5.5); look.set(END_LANE, 1.2, END_LIGHT + 5); fov = 48; }
        else if (t < endAt + 1.6) { const s = t - endAt + 0.4; eye.set(END_LANE + (isTall ? 7.6 : 5.8) - s * 0.3, isTall ? 2 : 1.35, END_LIGHT - (isTall ? 4.4 : 2.8)); look.set(END_LANE, 1.05, END_LIGHT + (isTall ? 2.4 : 1.7)); fov = 44; }
        else { const s = smooth(endAt + 1.6, song.seconds, t); eye.set(END_LANE + 4 + s * 2, 2.2 + s * 3, END_LIGHT + 10 + s * 4); look.set(END_LANE, 1.5 + s, END_LIGHT); fov = 48; }
      } else if (event?.name === "launch") {
        fov = placeLaunch(t, event, pose);
      } else if (event) {
        fov = placeEvent(t, event, pose);
        if (isTilting) {                                          // the camera stands in the world while the table rises
          isWorld = true;
          const part = Math.min(3, Math.floor(age / event.long * 4));
          const local = age - part * event.long / 4;
          table.localToWorld(carWorld.copy(pose.spot));
          const out = scratch.set(0, Math.cos(lift), Math.sin(lift));          // away from the street, and up the street
          const up = near.set(0, Math.sin(lift), -Math.cos(lift));
          if (part === 0) {                                       // a level camera behind the car: the street rises before it
            eye.set(carWorld.x + 6 - local, carWorld.y + 3.5, carWorld.z + 21);
            look.set(carWorld.x, carWorld.y + 5, carWorld.z - 8);
            fov = 62;
          } else if (part === 1) {                                // behind the car, up the wall of the main street
            eye.copy(carWorld).addScaledVector(out, 5.5 + local).addScaledVector(up, -11);
            eye.x += 4 - local * 1.5;
            look.copy(carWorld).addScaledVector(up, 14);
            fov = 62;
          } else if (part === 2) {                                // from outside: the whole table stands on its legs
            eye.set(carWorld.x - 176 + local * 14, carWorld.y + 62, carWorld.z + 112 - local * 6);
            look.set(carWorld.x - 14, carWorld.y - 52, carWorld.z + 6);
            fov = 60;
          } else {                                                // over its nose, everything falls at the lens
            eye.copy(carWorld).addScaledVector(out, 2.4).addScaledVector(up, 9 - local);
            eye.x += 3.2;
            look.copy(carWorld).addScaledVector(up, -6);
            fov = 62;
          }
        }
      } else if (isCalm) {
        const since = t - calm.from;
        const long = calm.to - calm.from;
        const spot = pose.spot;
        if (since < long * 0.3) { const at = 0.6 + since * 0.35; set(eye, spot, Math.sin(at) * 8.5, 1.6, Math.cos(at) * 8.5); set(look, spot, 0, 0.6, 0); fov = 50; }
        else if (since < long * 0.68) { set(eye, spot, 8.5, 2.8, 5 - (since - long * 0.3) * 0.7); set(look, spot, 0, 0.2, -1); fov = 54; }
        else { set(eye, spot, -5.5 - (since - long * 0.68), 2.2, -8.5); set(look, spot, 0.5, 0.7, 1); fov = 54; }
      } else if (t < drop) {
        if (t < drop - 2.6) { eye.set(PLUNGER.x - 13 + t * 0.6, 8.2, PLUNGER.z - 3 - t * 0.7); look.set(PLUNGER.x, 7.6, PLUNGER.z); fov = 50; }
        else { const s = t - (drop - 2.6); eye.set(PLUNGER.x - 14 + s * 0.8, 7.6 - s * 0.4, PLUNGER.z - 0.8); look.set(PLUNGER.x, 6.6 - s * 0.9, PLUNGER.z); fov = 50; }
      } else if (t < shotList.find((item) => item.t > drop + 0.1).t) {
        set(eye, pose.spot, 9, 5, 15);
        set(look, pose.spot, 0, 0.5, -4);
        fov = 58;
      } else {
        fov = placeCourse(t, shot, pose);
        clearBumpers();
      }
      if (!isWorld) {
        table.localToWorld(eye);
        table.localToWorld(look);
      }
      const hit = event ? 0.09 : isChorus(t) ? 0.035 : 0.012;
      const along = readAlong(bendList, t);
      const kick = !event && !isCalm && t > drop + 1.5 && t < endAt - 3 ? Math.exp(-along.age * 8) : 0;
      const shake = pulse * hit + kick * 0.09 + (lift > 0.05 && lift < LIFT - 0.05 ? 0.16 : 0);
      const off = scratch.copy(eye).sub(look).applyAxisAngle(UP, turnBy).multiplyScalar(farBy);
      eye.copy(look).add(off).y += liftBy;
      camera.position.copy(eye);
      camera.position.x += Math.sin(t * 57) * shake;
      camera.position.y += Math.sin(t * 71 + 1) * shake;
      camera.up.set(0, 1, 0);
      camera.lookAt(look);
      camera.fov = fov;
      // how large the car must be in this view: none where the view shows the table from far off
      const quarterOf = event ? Math.min(3, Math.floor(age / event.long * 4)) : -1;
      const isFar = isEnd || (event?.name === "multiball" && quarterOf === 1) || (isTilting && quarterOf === 2)
        || (event?.name === "launch" && age > LAUNCH_GO + 0.78 * (event.long - LAUNCH_GO))
        || (!event && !isCalm && t > drop && ["high", "table", "shop"].includes(shot.name));
      if (!isFar) frameCar(t < drop ? 0.27 : !event && !isCalm && shot.name === "flipper" ? 0.24 : 0.37);
      if (!isWorld && (shot.name === "bonnet" || shot.name === "wheel")) camera.rotateZ(pose.roll * -0.5);
      camera.fov *= 1 - pulse * (isChorus(t) ? 0.035 : 0.015);
      camera.updateProjectionMatrix();
      sky.dome.position.copy(camera.position);
      const seen = table.worldToLocal(near.copy(camera.position));
      loose.show(t, isTilting ? tilt.from : null, lift, isTilting ? pose.spot : scratch.set(999, 0, 999), seen);
      floats.show(t, isCalm ? t - calm.from : null, car.position, camera.position);
      spill.show(isTilting ? age : null, matrixAt);
      legs.show(table);
      glass.visible = isTilting && quarterOf === 2;
      const since = cuts[cutAt(t)];
      trail.show(t, seen.clone(), (back, into) => readPlace(Math.max(since, t - back), into, quarter));
      if (t < drop + 1.5 || isEnd) trail.visible = false;

      // 6. Light
      const hush = launchAge !== null && launchAge > 2.3 && launchAge < LAUNCH_GO ? smooth(2.3, 2.6, launchAge) : 0;
      const high = launchAge === null ? 0 : smooth(LAUNCH_GO, LAUNCH_GO + 2.5, launchAge);      // up there the sky is deep blue
      sky.uniforms.top.value.set(mood.top).lerp(new THREE.Color(0x02041a), high);
      sky.uniforms.edge.value.set(mood.edge).lerp(new THREE.Color(0x2a2f88), high);
      sky.uniforms.t.value = t;
      sky.uniforms.flash.value = pulse * (isChorus(t) ? 0.35 : 0.1);
      scene.fog.color.copy(sky.uniforms.edge.value).multiplyScalar(0.22);
      street.uniforms.haze.value.copy(scene.fog.color);
      street.uniforms.ambient.value.set(mood.edge).lerp(new THREE.Color(0x8890c0), 0.6).multiplyScalar(0.85 + pulse * 0.25);
      scene.fog.density = isWorld ? 0.0009 : launchAge === null ? 0.0019 : 0.0012;
      hemi.color.set(mood.edge).lerp(new THREE.Color(0x90a8ff), 0.65);
      const isWide = isWorld || (!event && (shot.name === "table" || shot.name === "high"));      // from far the town needs more light
      hemi.intensity = (2 + pulse * 0.4 + (isWide ? 1.6 : 0)) * (1 - hush * 0.7);
      key.color.set(mood.key);
      key.intensity = 2.6 * (1 - hush * 0.75);
      table.localToWorld(carWorld.copy(pose.spot));
      key.target.position.copy(carWorld);
      key.position.copy(carWorld).add(scratch.set(14, 30, 16));
      rim.color.set(mood.rim);
      rim.intensity = (1.9 + pulse * 1.2) * (1 - hush * 0.6);
      rim.target.position.copy(carWorld);
      rim.position.copy(carWorld).add(scratch.set(-24, 14, -20));
      const circle = t * 0.9;
      pinkLamp.color.set(mood.pink);
      warmLamp.color.set(mood.warm);
      pinkLamp.position.set(pose.spot.x + Math.cos(circle) * 6, pose.spot.y + 3, pose.spot.z + Math.sin(circle) * 6);
      warmLamp.position.set(pose.spot.x - Math.cos(circle) * 6, pose.spot.y + 2.4, pose.spot.z - Math.sin(circle) * 6);
      pinkLamp.intensity = (7 + pulse * 22) * (1 - hush);
      warmLamp.intensity = (7 + song.pulse(song.snares, t, 9) * 18) * (1 - hush);
      scene.environmentRotation.y = (pose.spot.z + pose.spot.x) * 0.09 + pose.yaw * 0.3;
      stage.bloom.strength = (0.2 + pulse * (isChorus(t) ? 0.1 : 0.04)) * (1 - hush * 0.6);
      renderer.toneMappingExposure = (1.1 + (isWide ? 0.25 : 0) - hush * 0.55) * smooth(0, 0.7, t + 0.35);
      return kick * 0.3 + (event ? pulse * 0.3 : 0);
  };

  return {check, plan: {drop, endAt, calm, events: eventList, sections: sectionList, shots: shotList.map((shot) => [Number(shot.t.toFixed(2)), shot.name, shot.guest]),
      flips: flipperList.flatMap((item) => item.hitList).sort((one, two) => one - two).map((t) => Number(t.toFixed(2)))},
    draw(t) {
      const variant = chooseView(t);
      stage.render(t, arrange(t, variant));
    }};
}
