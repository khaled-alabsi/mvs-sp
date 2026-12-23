// "Gravity Girl": a girl in a racing space suit skates through a solar system of small planets. She rides, grinds and flips on the beat,
// every landing throws the ground up in a ring, and the planets bounce like balls on springs. Each calm "three, two, one" is a launch off
// a ramp. The equalizer is the ring of the big planet and a rack of swinging moons. In the loudest parts, in an order `random` picks:
// gravity turns off and everything floats; she kicks a planet and the planets play billiards until the ring bursts; or she swings the
// whole system round her until it weaves a galaxy. In the solo every strong note paints sky, stones and planets, and the paint stays.
// Everything is a formula of the second, so any moment can be drawn alone. The kit files are kit/orbit-*.js.
import * as THREE from "three";
import {buildBeacon, buildComets, buildDrops, buildGalaxy, buildSpeedLines, buildSplashes, buildTrail} from "../kit/orbit-fx.js";
import {buildSkater} from "../kit/orbit-figure.js";
import {PLANET_BUILDERS, box, matte, mesh, spotAt} from "../kit/orbit-planets.js";
import {POSES, addBeat, mixPose, readMove} from "../kit/orbit-poses.js";
import {ROAD, buildDrifters, buildKites, buildMoonRack, buildParachute, buildRing, buildRobotDog, tearAt} from "../kit/orbit-ring.js";
import {PAINTS, SUN, buildSky} from "../kit/orbit-sky.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const DECK = 0.24;                    // the board's top over the ground
const EVENT_MOST_S = 14;              // an extreme event lasts 10 to 14 seconds (the brief)
const EVENT_LEAST_S = 10;
const EXTREME_SHARE = 0.9;            // only parts at least this loud start an event (brief, "two or three at least")
const SHOT_BEATS = 8;
const TAKEOFF_S = 2.6;                // the flight off the ring's ramp, long enough to be seen (six beats of this song)
const BODY_M = 1.75;                  // from her board to the top of her helmet
const BODY_SHARE = 0.45;             // of the picture's height in a view about her; a third is the least, and a crouch takes a fifth off
const FAR_VIEWS = new Set(["home", "far", "burst", "tableTop", "galaxyTop", "onPlanet"]);        // the world is their subject; never two in a row
const PAINT_HUES = [0xff4f6d, 0xffc233, 0x23d6c4, 0x8a5cff, 0xff8a2a, 0x58e05a, 0xff5fd0, 0x2f8dff].map((hue) => new THREE.Color(hue));

// The planets: what each is, where it hangs, and which way her circle round it runs. Each chorus lies higher.
const SYSTEM = [["grass", [0, 0, 0], 0.5], ["bowls", [46, 12, -30], 1.9], ["desert", [28, 54, -96], -1.3], ["sea", [-32, 66, -116], -0.6], ["snow", [-78, 50, -64], 0.3],
  ["fair", [-72, 82, 0], 1.0], ["speakers", [-18, 116, 40], 2.4], ["ring", [40, 122, -40], 0]];
const [GRASS, BOWLS, DESERT, SEA, SNOW, FAIR, SPEAKERS, RINGWORLD] = SYSTEM.keys();
const MIDDLE = V(-10, 66, -36);

const bez = (p0, p1, p2, p3, share, into) => {
  const rest = 1 - share;
  return into.set(0, 0, 0).addScaledVector(p0, rest ** 3).addScaledVector(p1, 3 * rest * rest * share).addScaledVector(p2, 3 * rest * share * share).addScaledVector(p3, share ** 3);
};

export function buildOrbit({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 48, glow: 0.34, glowRadius: 0.5, glowFrom: 0.9, tallWider: 1.32, contrast: 0.22});
  const {scene, camera} = stage;

  // 1. Time: the beat and the parts of the song
  const pulseList = song.buildPulse();
  const beatAt = (t) => {
    let low = 0, high = pulseList.length;
    while (low < high) { const middle = (low + high) >> 1; if (pulseList[middle].t <= t) low = middle + 1; else high = middle; }
    const number = low - 1;
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.43;
    const share = clamp((t - start) / (end - start));
    return {number, share, age: number < 0 ? 9 : t - start, power: number < 0 ? 0 : pulseList[number].s, way: Math.max(0, number) + share};
  };
  const snap = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatsIn = (from, to) => pulseList.filter((pulse) => pulse.t > from + 0.01 && pulse.t < to - 0.01).map((pulse) => pulse.t);

  const partList = song.parts;
  const partEnd = (place) => partList[place + 1]?.t ?? song.seconds;
  // A take-off: a short calm part and the jump into the loud one after it
  const calmList = partList.map((part, place) => ({from: part.t, to: partEnd(place), level: part.level, next: partList[place + 1]?.level ?? 0}))
    .filter((part) => part.from > 15 && part.next - part.level > 0.15 && part.to - part.from < 9);
  const extremeList = song.findExtremeSpans(EXTREME_SHARE).filter((span) => span.to - span.from >= EVENT_LEAST_S);
  const lastSpan = extremeList.at(-1) ?? {from: song.seconds * 0.82, to: song.seconds * 0.97};
  const firstCalm = calmList[0] ?? {from: song.seconds * 0.2, to: song.seconds * 0.23};
  const secondCalm = calmList[1] ?? {from: song.seconds * 0.39, to: song.seconds * 0.42};
  const bridgeCalm = calmList.findLast((calm) => calm.from < lastSpan.from) ?? {from: lastSpan.from - 14};
  // The solo begins when the second chorus, as long as the first, is over, and lasts until the next calm part
  const chorusLong = (partList.find((part) => part.t > firstCalm.to + 20)?.t ?? secondCalm.from) - firstCalm.to;
  const soloFrom = snap(secondCalm.to + clamp(chorusLong, 20, 34));
  const soloTo = bridgeCalm.from > soloFrom + 8 ? bridgeCalm.from : soloFrom + 24;
  const finalFrom = lastSpan.from;
  const endFrom = Math.min(lastSpan.to, song.seconds - 3);
  const introTo = partList[1]?.t ?? 5;

  // The events: one slot after the second take-off, two in the last loud part
  const slotList = [[secondCalm.to, snap(secondCalm.to + EVENT_MOST_S)]];
  // The last loud part opens with her take-off off the ring; its two events come after she has flown
  const launchEnd = snap(finalFrom + TAKEOFF_S);
  const lastHalf = clamp((endFrom - launchEnd) / 2, EVENT_LEAST_S * 0.8, EVENT_MOST_S * 1.05);
  slotList.push([launchEnd, snap(launchEnd + lastHalf)], [snap(launchEnd + lastHalf), endFrom]);
  const kindList = ["weightless", "billiard", "spin"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
  const eventList = slotList.map(([from, to], number) => ({from, to, kind: kindList[number]}));
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);

  // 2. Sky and light
  const sky = buildSky(renderer);
  scene.add(sky);
  scene.environment = sky.environment;
  scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight(0xffdfb8, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {near: 1, far: 220});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  const rim = new THREE.DirectionalLight(0x58d8ff, 1.5);
  const fill = new THREE.HemisphereLight(0x9cc8ff, 0xc8807a, 0.75);
  const glowLight = new THREE.PointLight(0x50e8ff, 0, 14, 1.4);
  scene.add(sun, sun.target, rim, rim.target, fill, glowLight);

  // 3. The planets
  const planetList = SYSTEM.map(([kind, spot, yaw], number) => {
    const planet = PLANET_BUILDERS[kind](random);
    const squash = new THREE.Group();
    squash.add(planet.group);
    scene.add(squash);
    return Object.assign(planet, {number, home: V(...spot), yaw, squash, spin: new THREE.Quaternion().setFromAxisAngle(UP, yaw), at: V(), phase: random() * 6,
      out: V(...spot).sub(MIDDLE).normalize(), splashes: 0});
  });
  const ringWorld = planetList[RINGWORLD];
  const ring = buildRing(random);
  const rack = buildMoonRack(random);
  ringWorld.squash.add(ring, rack);
  const readBounce = (t) => { const beat = beatAt(t); return beat.power * Math.exp(-beat.age * 5) * Math.cos(beat.age * 15); };

  // Where the planets are during the events and at the end
  const WEIGHT_MIDDLE = V(-10, 196, -30);
  const SPIN_MIDDLE = V(0, 200, 10);
  const FLOAT_SPOTS = [[-27, -8, -16], [22, -13, -24], [30, 12, 6], [-20, 13, 14], [-4, 24, -30], [6, -16, 30], [-44, 3, 6], [6, -52, -10]];
  const CHAIN = [DESERT, SNOW, BOWLS, FAIR, SEA];
  const TABLE = [V(-92, 190, 24), V(-52, 190, -8), V(-16, 190, 24), V(20, 190, -10), V(54, 190, 20), V(108, 186, -6)];
  const billiard = eventList.find((event) => event.kind === "billiard");
  const spin = eventList.find((event) => event.kind === "spin");
  const weightless = eventList.find((event) => event.kind === "weightless");
  // The kick on the sixth beat, then a hit on every fourth
  const hitTimes = (() => {
    const list = beatsIn(billiard.from, billiard.to);
    return [0, 1, 2, 3, 4, 5].map((number) => list[Math.min(5 + number * 4, list.length - 1)]);
  })();
  const contactList = CHAIN.map((index, number) => {
    const back = TABLE[number].clone().sub(TABLE[number + 1]).normalize();
    const gap = number === CHAIN.length - 1 ? 37 : planetList[index].radius + planetList[CHAIN[number + 1]].radius;
    return TABLE[number + 1].clone().addScaledVector(back, gap);
  });
  const readChain = (number, t, into) => {
    const [from, to] = [hitTimes[number], hitTimes[number + 1]];
    if (t < from) return into.copy(TABLE[number]);
    const share = clamp((t - from) / (to - from));
    into.lerpVectors(TABLE[number], contactList[number], 1 - (1 - share) ** 1.35);
    into.y += Math.sin(Math.PI * share) * 3;
    if (t > to) {                                                       // it springs back and drifts off to the side
      const age = t - to;
      const gone = 1 - Math.exp(-age * 1.6);
      into.addScaledVector(TABLE[number].clone().sub(TABLE[number + 1]).normalize(), gone * 7);
      into.z += (number % 2 ? 1 : -1) * gone * 9;
      into.y -= gone * 4;
    }
    return into;
  };
  const turnAt = (t) => {                                             // how far the spin has turned
    const age = Math.max(0, t - spin.from);
    const rise = 9;
    return age < rise ? 0.22 * age + (3 * age ** 3) / (3 * rise * rise) : 0.22 * rise + rise + (age - rise) * 3.22;
  };
  const readOrbit = (index, t, into) => {
    const order = index === RINGWORLD ? 7 : index;
    const grow = smooth(spin.from, spin.from + 8, t);
    const far = index === RINGWORLD ? 92 : mix(22 + order * 5.4, 24 + order * 7.5, grow);
    const angle = turnAt(t) * (1 - order * 0.035) + order * 2.4;
    return into.set(Math.cos(angle) * far, (order % 2 ? 1 : -1) * (2 + order) * (1 - grow * 0.7) - (index === RINGWORLD ? 20 : 0), Math.sin(angle) * far).add(SPIN_MIDDLE);
  };
  const readPlanet = (index, t, into) => {
    const planet = planetList[index];
    const event = eventAt(t);
    if (event?.kind === "weightless") {
      const [x, y, z] = FLOAT_SPOTS[index];
      into.set(x, y, z).add(WEIGHT_MIDDLE);
      into.y += Math.sin(t * 0.5 + planet.phase) * 1.6;
    } else if (event?.kind === "billiard") {
      const place = CHAIN.indexOf(index);
      if (place >= 0) readChain(place, t, into);
      else if (index === RINGWORLD) into.copy(TABLE[5]);
      else into.set(Math.cos(index * 2.3) * 130, 160 + index * 6, -110 + Math.sin(index * 2.3) * 40);
    } else if (event?.kind === "spin") readOrbit(index, t, into);
    else if (t >= endFrom && index !== GRASS) {                       // at the end the whole system turns over her
      const order = index - 1;
      const angle = order * 0.9 + (t - endFrom) * 0.11;
      const far = index === RINGWORLD ? 0 : 30 + (order % 3) * 13;
      into.set(Math.cos(angle) * far, index === RINGWORLD ? 110 : 50 + (order % 3) * 9, Math.sin(angle) * far);
    } else into.copy(planet.home).addScaledVector(planet.out, readBounce(t) * 1.9 * (index === GRASS ? 0.25 : 1));
    return into;
  };

  // 4. Her route. A track is a circle she can ride: round a planet or along the ring.
  const tracks = {
    planet: (index) => ({index, read: (angle, t, spot, up, fwd) => {
      const planet = planetList[index];
      spotAt(angle, 0, up);
      const high = planet.surface(up) + DECK;
      up.applyQuaternion(planet.spin);
      fwd.set(0, -Math.sin(angle), Math.cos(angle)).applyQuaternion(planet.spin);
      readPlanet(index, t, spot).addScaledVector(up, high);
    }, length: planetList[index].radius}),
    ring: {index: RINGWORLD, read: (angle, t, spot, up, fwd) => {
      readPlanet(RINGWORLD, t, spot);
      spot.x += Math.cos(angle) * ROAD;
      spot.z += Math.sin(angle) * ROAD;
      spot.y += DECK + 0.02;
      up.set(0, 1, 0);
      fwd.set(-Math.sin(angle), 0, Math.cos(angle));
    }, length: ROAD},
  };
  const rampList = [];
  const railList = [];
  const landList = [];                                               // {t, move, index}: where she comes down
  const AIR = ["jump", "spin", "grab", "flip"];
  const MOVES = {carve: [[0.25, "carve"], [0.5, "ride"], [0.75, "carve"], [1, "ride"]], jump: [[0.2, "crouch"], [0.34, "launch"], [0.5, "tuck"], [0.68, "grab"], [0.85, "stretch"], [1, "land"]],
    spin: [[0.2, "crouch"], [0.34, "stretch"], [0.6, "tuck"], [0.85, "stretch"], [1, "land"]], grab: [[0.2, "crouch"], [0.34, "launch"], [0.52, "grab"], [0.76, "grab"], [1, "land"]],
    flip: [[0.2, "crouch"], [0.32, "launch"], [0.52, "tuck"], [0.72, "tuck"], [0.9, "stretch"], [1, "land"]], grind: [[0.18, "crouch"], [0.34, "grind"], [0.58, "carve"], [0.8, "grind"], [1, "land"]]};
  // A visit of a track: from `from` to `to`, the angle running from `start` to `end`, a move every four beats
  const buildVisit = (track, from, to, start, end, {ramp = false, intro = 0} = {}) => {
    const first = from + intro;
    const rideTo = ramp ? Math.max(first, ramp) : to;
    const beats = [first, ...beatsIn(first + 0.3, rideTo - 0.6).filter((_, number) => number % 4 === 3), rideTo];
    let bag = [];
    let ends = intro ? "stand" : "land";
    const moveList = [];
    for (let number = 0; number + 1 < beats.length; number += 1) {
      const [a, b] = [beats[number], beats[number + 1]];
      if (!bag.length) bag = ["jump", "carve", "spin", "grind", "flip", "grab", "carve", "jump"].map((name) => [random(), name]).sort().map(([, name]) => name);
      let name = b - a < 1.1 ? "carve" : bag.shift();
      if (name === "grind" && track === tracks.ring) name = "jump";
      const keys = [[0, ends], ...MOVES[name]];
      ends = keys.at(-1)[1];
      const move = {from: a, to: b, name, keys, high: name === "flip" ? 3.4 : name === "carve" ? 0 : name === "grind" ? 0.55 : 1.9 + random() * 0.9, half: random() < 0.5 ? -1 : 1};
      moveList.push(move);
      if (name !== "carve") landList.push({t: b, track, move});
      if (name === "grind") railList.push({track, move});
    }
    const travelled = (t) => song.read(song.travelled, t);
    const angleAt = (t) => mix(start, end, clamp((travelled(t) - travelled(from)) / Math.max(0.1, travelled(to) - travelled(from))));
    for (const {move} of railList) if (moveList.includes(move)) { move.railFrom = angleAt(mix(move.from, move.to, 0.3)); move.railTo = angleAt(mix(move.from, move.to, 0.84)); }
    let rampFrom = 0;
    if (ramp) {
      rampFrom = end - Math.sign(end - start) * 0.34;
      rampList.push({track, from: rampFrom, to: end});
    }
    return {from, to, track, angleAt, moveList, ramp, rampFrom, end, intro};
  };
  const rampHigh = (share) => 2.3 * share ** 2.2;

  const flightList = [];
  const visitList = [];
  const addVisit = (...args) => { const visit = buildVisit(...args); visitList.push(visit); return visit; };
  const flight = (from, to, one, two) => flightList.push({from, to, one, two, name: random() < 0.5 ? "flip" : "spin", half: random() < 0.5 ? -1 : 1});
  const hop = 1.72;                                                   // four beats in the air from one planet to the next
  const verseSplit = snap(partList[2]?.t ?? firstCalm.from / 2);
  const chorusSplit = snap(partList.find((part) => part.t > firstCalm.to + 6)?.t ?? (firstCalm.to + secondCalm.from) / 2);
  const chorusMiddle = snap((chorusSplit + secondCalm.from) / 2);
  // Verse one: grass, then the bowls, where the first ramp stands
  const v0 = addVisit(tracks.planet(GRASS), 0, verseSplit, -0.25, 1.35, {intro: introTo});
  const v1 = addVisit(tracks.planet(BOWLS), snap(verseSplit + hop), firstCalm.to, -1.4, 1.2, {ramp: firstCalm.from});
  const v2 = addVisit(tracks.planet(DESERT), snap(firstCalm.to + hop * 2), chorusSplit, -1.2, 1.25);
  const v3 = addVisit(tracks.planet(SNOW), snap(chorusSplit + hop), chorusMiddle, -1.1, 1.1);
  const v4 = addVisit(tracks.planet(SEA), snap(chorusMiddle + hop), snap(secondCalm.from - hop), -1.0, 1.1);
  const v5 = addVisit(tracks.planet(FAIR), secondCalm.from, secondCalm.to, -1.15, 0.6, {ramp: secondCalm.from + 0.01});
  const v6 = addVisit(tracks.ring, eventList[0].to, soloFrom, 0.3, 0.3 + (soloFrom - eventList[0].to) * 0.3);
  flight(v0.to, v1.from, v0, v1);
  flight(v1.to, v2.from, v1, v2);
  flight(v2.to, v3.from, v2, v3);
  flight(v3.to, v4.from, v3, v4);
  flight(v4.to, v5.from, v4, v5);
  for (const visit of [v2]) landList.push({t: visit.from, track: visit.track, big: true, visit});
  for (const visit of [v1, v3, v4, v5]) landList.push({t: visit.from, track: visit.track, visit});

  // 4b. The bridge's place on the ring, and the ramp on the road she takes off from
  const seatAngle = 2.2;
  const standAt = snap(finalFrom - 4.2);
  const bridgeAngle = (t) => seatAngle + Math.max(0, t - standAt - 1.2) ** 2 * 0.045;
  const ringRamp = {track: tracks.ring, from: bridgeAngle(finalFrom) - 0.24, to: bridgeAngle(finalFrom)};
  rampList.push(ringRamp);

  // Ramps and rails are built once, on the ground where they stand
  const steel = matte(0xdfe4ee, {metalness: 0.9, roughness: 0.22});
  const frame = (track, angle) => {
    const [spot, up, fwd] = [V(), V(), V()];
    track.read(angle, 0, spot, up, fwd);
    return {spot, up, fwd, side: up.clone().cross(fwd).normalize()};
  };
  const onPlanet = (track, object) => {
    const planet = planetList[track.index];
    const middle = readPlanet(track.index, 0, V());
    const local = (spot) => spot.clone().sub(middle).applyQuaternion(planet.spin.clone().invert());
    object.traverse((part) => {
      if (!part.geometry) return;
      const spots = part.geometry.attributes.position;
      const one = V();
      for (let index = 0; index < spots.count; index += 1) {
        const turned = local(one.fromBufferAttribute(spots, index).clone());
        spots.setXYZ(index, turned.x, turned.y, turned.z);
      }
      part.geometry.computeVertexNormals();
    });
    planet.group.add(object);
  };
  for (const ramp of rampList) {
    const positions = [];
    const indices = [];
    const rails = [[], []];
    for (let number = 0; number <= 24; number += 1) {
      const share = number / 24;
      const {spot, up, side} = frame(ramp.track, mix(ramp.from, ramp.to, share));
      for (const [half, down] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
        const point = spot.clone().addScaledVector(side, half * 1.15).addScaledVector(up, -DECK + rampHigh(share) - down * (rampHigh(share) + 0.2) - 0.02);
        positions.push(point.x, point.y, point.z);
        if (!down) rails[half < 0 ? 0 : 1].push(point.clone().addScaledVector(up, 0.06));
        // for the camera: the ramp as short upright posts, in the planet's own measure
        if (!down && half < 0) {
          const planet = planetList[ramp.track.index];
          const unturn = planet.spin.clone().invert();
          (planet.ramps ??= []).push({top: point.clone().addScaledVector(side, 1.15).sub(readPlanet(planet.number, 0, V())).applyQuaternion(unturn), up: up.clone().applyQuaternion(unturn), deep: rampHigh(share) + 0.2});
        }
      }
      if (number === 24) continue;
      const one = number * 4;
      indices.push(one, one + 1, one + 4, one + 1, one + 5, one + 4, one + 2, one, one + 6, one, one + 4, one + 6, one + 1, one + 3, one + 5, one + 3, one + 7, one + 5);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    const object = new THREE.Group();
    object.add(mesh(geometry, matte(0xe8604a, {side: THREE.DoubleSide, roughness: 0.45, flatShading: true})));
    for (const points of rails) object.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 0.09, 8), steel));
    onPlanet(ramp.track, object);
  }
  for (const {track, move} of railList) {
    const points = [];
    for (let number = 0; number <= 16; number += 1) {
      const {spot, up} = frame(track, mix(move.railFrom, move.railTo, number / 16));
      points.push(spot.addScaledVector(up, -DECK + 0.62));
    }
    const object = new THREE.Group();
    object.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 50, 0.07, 8), steel.clone()));
    for (const place of [1, 8, 15]) {
      const {up} = frame(track, mix(move.railFrom, move.railTo, place / 16));
      const low = points[place].clone().addScaledVector(up, -0.8);
      object.add(mesh(new THREE.TubeGeometry(new THREE.LineCurve3(low, points[place].clone()), 2, 0.05, 8), matte(0x3a4060, {metalness: 0.6})));
    }
    onPlanet(track, object);
  }

  // The stage of the solo: a tower of cabinets on top of the loudspeaker planet
  const PEAK = 4.6;
  {
    const planet = planetList[SPEAKERS];
    const stageTop = new THREE.Group();
    const base = planet.radius - 0.4;
    for (const [wide, high, hue] of [[5.2, 1.7, 0x272436], [4, 1.6, 0x2a8f94], [3, PEAK - 3.4 - 0.1, 0xd9533f]].map((one) => one)) {
      const low = stageTop.userData.high ?? 0;
      const tall = high;
      stageTop.add(mesh(box(wide, tall, wide, 0.16), matte(hue, {roughness: 0.5}), 0, base + low + tall / 2, 0));
      for (let face = 0; face < 4; face += 1) {
        const speaker = new THREE.Group();
        const size = Math.min(tall * 0.38, 0.62);
        for (const x of [-wide * 0.24, wide * 0.24]) speaker.add(mesh(new THREE.TorusGeometry(size, size * 0.12, 10, 36), matte(0xd9b26a, {metalness: 0.9, roughness: 0.3}), x, 0, 0),
          mesh(new THREE.ConeGeometry(size * 0.92, size * 0.5, 30, 1, true).rotateX(-Math.PI / 2), matte(0x23232f, {side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4}), x, 0, -size * 0.14),
          mesh(new THREE.SphereGeometry(size * 0.26, 16, 12), matte(0x3a3a4c, {metalness: 0.7, roughness: 0.3}), x, 0, -size * 0.2));
        speaker.position.set(Math.sin(face * Math.PI / 2) * (wide / 2 + 0.05), base + low + tall / 2, Math.cos(face * Math.PI / 2) * (wide / 2 + 0.05));
        speaker.rotation.y = face * Math.PI / 2;
        stageTop.add(speaker);
      }
      stageTop.add(mesh(new THREE.TorusGeometry(wide * 0.62, 0.05, 6, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 4), new THREE.MeshBasicMaterial({color: new THREE.Color(0.4, 1.6, 1.7)}), 0, base + low + tall, 0));
      stageTop.userData.high = low + tall;
    }
    planet.group.add(stageTop);
  }

  // The empty place beside her on the ring
  const place = new THREE.Group();
  // only its mark: two thin rings of light on the stone
  for (const [wide, shine] of [[0.34, 0.8], [0.26, 0.35]]) place.add(mesh(new THREE.TorusGeometry(wide, 0.012, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(1.3, 0.9, 0.5).multiplyScalar(shine)}), 0, -0.04, 0));
  const spareBoard = new THREE.Group();
  ringWorld.squash.add(place, spareBoard);
  place.position.set(Math.cos(seatAngle + 0.052) * (ROAD - 1.55), 0.06, Math.sin(seatAngle + 0.052) * (ROAD - 1.55));

  // 5. Her, and what comes with her
  const skater = buildSkater(random);
  const restingBoard = buildSkater(random).board;                    // the board that lies beside her at the end
  scene.add(skater, restingBoard);

  const state = {pos: V(), up: V(0, 1, 0), fwd: V(0, 0, 1), ground: V(), pose: {...POSES.ride}, spin: 0, flip: 0, speed: 0, charge: 0, lift: 0, planet: GRASS, kind: "ride", laid: 0};
  const [a0, a1, a2, a3, u1, f1, u2, f2] = Array.from({length: 8}, () => V());
  const setPose = (pose) => Object.assign(state.pose, pose);

  const readVisit = (visit, t) => {
    const angle = visit.angleAt(t);
    visit.track.read(angle, t, state.pos, state.up, state.fwd);
    state.planet = visit.track.index;
    state.ground.copy(state.pos);
    const move = visit.moveList.find((item) => t >= item.from && t < item.to);
    if (move) {
      const share = (t - move.from) / (move.to - move.from);
      setPose(readMove(move.keys, share));
      if (AIR.includes(move.name)) {
        const air = clamp((share - 0.24) / 0.76);
        state.lift = 4 * air * (1 - air) * move.high;
        if (move.name === "spin") state.spin = move.half * Math.PI * 2 * smooth(0.05, 0.95, air);
        if (move.name === "flip") state.flip = -Math.PI * 2 * smooth(0.05, 0.95, air);
      } else if (move.name === "grind") {
        state.lift = move.high * smooth(0.14, 0.32, share) * smooth(1, 0.84, share);
        state.spin = move.half * 0.5 * smooth(0.2, 0.36, share) * smooth(0.95, 0.8, share);
        state.kind = share > 0.3 && share < 0.82 ? "grind" : "ride";
      } else state.pose.boardRoll *= move.half;
    } else if (visit.ramp && t >= visit.ramp) {
      // Three, two, one: deeper on each of the last beats, then off the ramp
      const count = [3, 2, 1].reduce((sum, number) => sum + smooth(visit.to - number * 0.86 - 0.14, visit.to - number * 0.86 + 0.04, t) / 3, 0);
      setPose(mixPose(POSES.ride, POSES.crouch, 0.25 + count * 0.75));
      state.charge = smooth(visit.ramp, visit.to, t);
      const share = clamp((angle - visit.rampFrom) / (visit.end - visit.rampFrom));
      state.lift = rampHigh(share);
      state.fwd.addScaledVector(state.up, 1.1 * share ** 1.2).normalize();
      state.up.addScaledVector(state.fwd, -state.up.dot(state.fwd)).normalize();
    } else if (t < visit.from + visit.intro) {
      const ready = smooth(visit.intro - 1.7, visit.intro - 0.5, t);
      setPose(mixPose(POSES.stand, POSES.crouch, ready * 0.7));
      state.charge = ready * 0.6;
    } else setPose(POSES.ride);
    state.pos.addScaledVector(state.up, state.lift);
  };
  const readFlight = (item, t) => {
    const share = clamp((t - item.from) / (item.to - item.from));
    const {one, two} = item;
    one.track.read(one.end, t, a0, u1, f1);
    if (one.ramp) { a0.addScaledVector(u1, rampHigh(1)); f1.addScaledVector(u1, 1.1).normalize(); }
    two.track.read(two.angleAt(two.from), t, a3, u2, f2);
    const far = a0.distanceTo(a3) * 0.36;
    a1.copy(a0).addScaledVector(f1, far).addScaledVector(u1, far * (one.ramp ? 0.9 : 0.6));
    a2.copy(a3).addScaledVector(f2, -far * 0.6).addScaledVector(u2, far);
    const eased = one.ramp ? 1 - (1 - share) ** 1.5 : mix(share, smooth(0, 1, share), 0.5);
    bez(a0, a1, a2, a3, eased, state.pos);
    bez(a0, a1, a2, a3, Math.min(1, eased + 0.02), state.fwd).sub(bez(a0, a1, a2, a3, Math.max(0, eased - 0.02), a1.clone())).normalize();
    // `a1` was the second handle and is put back, so the order of drawing does not matter
    state.up.copy(u1).lerp(u2, smooth(0.15, 0.85, share)).normalize();
    state.fwd.lerp(share < 0.5 ? f1 : f2, smooth(0.6, 1, Math.abs(share - 0.5) * 2)).normalize();
    state.up.addScaledVector(state.fwd, -state.up.dot(state.fwd)).normalize();
    state.ground.copy(state.pos);
    state.planet = share < 0.5 ? one.track.index : two.track.index;
    setPose(readMove([[0, one.ramp ? "crouch" : "ride"], [0.14, "launch"], [0.34, "stretch"], [0.55, "tuck"], [0.74, "grab"], [0.9, "stretch"], [1, "land"]], share));
    const turn = Math.PI * 2 * smooth(0.22, 0.82, share) * (item.to - item.from > 1.2 ? 1 : 0);
    if (item.name === "flip") state.flip = -turn; else state.spin = item.half * turn;
    state.kind = "fly";
    state.speed = 18;
    state.charge = one.ramp ? 1 - share * 0.6 : 0.25;
  };

  // 5b. The solo
  const soloBeats = beatsIn(soloFrom, soloTo);
  const readSolo = (t) => {
    const planet = readPlanet(SPEAKERS, t, state.pos);
    state.planet = SPEAKERS;
    planet.y += planetList[SPEAKERS].radius - 0.4 + PEAK + DECK - 0.14;
    state.up.set(0, 1, 0);
    const turn = 0.6 + Math.sin((t - soloFrom) * 0.23) * 0.8;
    state.fwd.set(Math.sin(turn), 0, Math.cos(turn));
    state.ground.copy(state.pos);
    const number = Math.max(0, soloBeats.findLastIndex((beat) => beat <= t));
    const bar = Math.floor(number / 8);
    const styles = ["play", "playHigh", "playLow", "playHigh"];
    const since = t - (soloBeats[bar * 8] ?? soloFrom);
    setPose(mixPose(bar ? POSES[styles[(bar - 1) % 4]] : POSES.ride, POSES[styles[bar % 4]], smooth(0, 0.6, since)));
    const hat = song.pulse(song.hats, t, 16);
    state.pose.strum = Math.sin(beatAt(t).way * Math.PI * 4);
    state.pose.fret = clamp(song.bandAt(t, 0.62) * 1.6 - 0.5 + hat * 0.3, 0, 1);
    state.pose.board = [0, 0, 0];
    state.kind = "solo";
  };

  // 5c. The bridge: she sits on the edge of the ring, then stands up and takes off
  const readBridge = (t) => {
    const rise = smooth(standAt, standAt + 1.4, t);
    const angle = bridgeAngle(t);
    readPlanet(RINGWORLD, t, state.pos);
    const far = mix(ROAD - 1.62, ROAD, rise);
    state.pos.x += Math.cos(angle) * far;
    state.pos.z += Math.sin(angle) * far;
    state.pos.y += mix(0.02, DECK, rise);
    state.up.set(0, 1, 0);
    state.fwd.set(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(-1);          // she looks over the edge to the planet
    state.fwd.lerp(V(-Math.sin(angle), 0, Math.cos(angle)), rise).normalize();
    state.ground.copy(state.pos);
    state.planet = RINGWORLD;
    const count = smooth(finalFrom - 2.6, finalFrom - 0.2, t);
    setPose(mixPose(POSES.sit, mixPose(POSES.ride, POSES.crouch, count), rise));
    if (rise < 0.5) {
      state.pose.look = 0.35 + Math.sin(t * 0.55) * 0.45;
      state.pose.footL = [0.14, -0.66 + Math.sin(beatAt(t).way * Math.PI) * 0.05, 0.42];
      state.pose.footR = [-0.13, -0.56 - Math.sin(beatAt(t).way * Math.PI) * 0.07, 0.5];
    }
    state.charge = count * rise;
    state.kind = "sit";
    const share = clamp((angle - ringRamp.from) / (ringRamp.to - ringRamp.from));
    if (share > 0) {
      state.pos.y += rampHigh(share);
      state.fwd.addScaledVector(state.up, 1.1 * share ** 1.2).normalize();
      state.up.addScaledVector(state.fwd, -state.up.dot(state.fwd)).normalize();
    }
  };
  // Off the ramp: up and on along the ring's tangent, one great flip
  const readTakeoff = (t) => {
    const share = clamp((t - finalFrom) / (launchEnd - finalFrom));
    const gone = t - finalFrom;
    const [up, fwd] = [V(), V()];
    tracks.ring.read(ringRamp.to, t, state.pos, up, fwd);
    state.pos.addScaledVector(up, rampHigh(1) + gone * 7.5 - gone * gone * 0.8).addScaledVector(fwd, gone * 8);
    state.fwd.copy(fwd).addScaledVector(up, (7.5 - gone * 1.6) / 8).normalize();
    state.up.copy(up).addScaledVector(state.fwd, -up.dot(state.fwd)).normalize();
    state.ground.copy(state.pos);
    state.planet = -1;
    setPose(readMove([[0, "crouch"], [0.16, "launch"], [0.34, "stretch"], [0.55, "tuck"], [0.74, "grab"], [1, "stretch"]], share));
    state.flip = -Math.PI * 2 * smooth(0.3, 0.86, share);
    state.speed = 18;
    state.charge = 1 - share * 0.6;
    state.kind = "fly";
  };

  // 5d. The events
  const readWeightless = (t, event) => {
    const age = t - event.from;
    const angle = age * 0.55;
    const come = smooth(0, 2.2, age);
    state.pos.set(Math.cos(angle) * 6.5, -2 + Math.sin(age * 0.8) * 2.2, Math.sin(angle) * 6.5).add(WEIGHT_MIDDLE);
    state.pos.y -= (1 - come) * 6;
    state.fwd.set(-Math.sin(angle), Math.cos(age * 0.8) * 0.35, Math.cos(angle)).normalize();
    state.up.set(0, 1, 0).addScaledVector(state.fwd, -state.fwd.y).normalize();
    state.ground.copy(state.pos);
    const kick = Math.sin(beatAt(t).way * Math.PI);
    setPose(mixPose(POSES.swim, POSES.swim, 0));
    state.pose.footL = [0.14, 0.04 + kick * 0.16, -0.14 - kick * 0.1];
    state.pose.footR = [-0.13, 0.12 - kick * 0.18, 0.22 + kick * 0.14];
    const stroke = beatAt(t).way * Math.PI * 0.5;
    state.pose.handL = [0.45 + Math.cos(stroke) * 0.15, 0.3 + Math.sin(stroke) * 0.4, 0.3];
    state.pose.handR = [-0.45 - Math.cos(stroke + 2) * 0.15, 0.3 + Math.sin(stroke + 2) * 0.4, 0.3];
    state.flip = 1.15 * come * smooth(event.to - 0.4, event.to - 1.4, t) + Math.sin(age * 0.9) * 0.25;
    state.spin = smooth(5.2, 7.2, age) * Math.PI * 2;
    state.speed = 3;
    state.kind = "swim";
    state.planet = -1;
  };
  const readBilliard = (t, event) => {
    const [kick] = hitTimes;
    const first = planetList[CHAIN[0]];
    const back = TABLE[0].clone().sub(TABLE[1]).normalize();
    state.planet = -1;
    state.up.set(0, 1, 0);
    state.fwd.copy(back).multiplyScalar(-1);
    state.kind = "kick";
    const strike = TABLE[0].clone().addScaledVector(back, first.radius + 0.75);
    strike.y -= 0.6;
    if (t < kick + 0.12) {
      const share = clamp((t - event.from) / (kick - event.from));
      state.pos.copy(strike).addScaledVector(back, (1 - share ** 1.6) * 17);
      state.pos.y += (1 - share) ** 2 * 9;
      setPose(readMove([[0, "stretch"], [0.45, "tuck"], [0.72, "windup"], [0.92, "windup"], [1, "kick"]], share));
      state.speed = 16 * (1 - share);
    } else {
      // She rides each struck planet and leaps to the next on the hit
      const number = clamp(hitTimes.findLastIndex((time) => time <= t), 0, 5);
      const top = (place, into) => {
        if (place >= CHAIN.length) return into.copy(TABLE[5]).add(V(-ROAD, 1.2, 0));
        readChain(place, t, into);
        into.y += planetList[CHAIN[place]].radius + DECK + 0.5;
        return into;
      };
      const from = number === 0 ? strike : top(number - 1, V());
      const since = t - (number === 0 ? kick + 0.12 : hitTimes[number]);
      const leap = clamp(since / 0.85);
      top(number, state.pos).lerp(from, 1 - smooth(0, 1, leap));
      state.pos.y += Math.sin(Math.PI * leap) * 6;
      if (number > 0 || leap > 0.1) {
        setPose(leap < 1 ? readMove([[0, "kick"], [0.25, "tuck"], [0.6, "grab"], [1, "land"]], leap) : mixPose(POSES.land, POSES.ride, smooth(0, 0.35, since - 0.85)));
        if (number % 2) state.flip = -Math.PI * 2 * smooth(0.1, 0.95, leap); else if (number) state.spin = Math.PI * 2 * smooth(0.1, 0.95, leap);
      }
      if (number === 5) {
        const age = t - hitTimes[5];
        state.pos.y += smooth(0, 1.4, age) * 9 + Math.sin(age * 2) * 0.6;
        state.pos.x += age * 2.2;
      }
      state.speed = 9;
    }
    state.ground.copy(state.pos);
  };
  const readSpin = (t, event) => {
    const age = t - event.from;
    const lead = readOrbit(FAIR, t, V()).sub(SPIN_MIDDLE);
    const angle = Math.atan2(lead.z, lead.x);
    state.pos.copy(SPIN_MIDDLE);
    state.pos.y += Math.sin(age * 1.7) * 0.25 - (1 - smooth(0, 1.2, age)) * 5;
    state.up.set(0, 1, 0);
    state.fwd.set(Math.cos(angle - 0.22), 0, Math.sin(angle - 0.22));
    state.ground.copy(state.pos);
    state.planet = -1;
    const pull = smooth(0.6, 2, age);
    setPose(mixPose(POSES.stretch, POSES.rope, pull));
    state.pose.board = [0, 0, -0.14 * pull];
    state.pose.side = Math.sin(beatAt(t).way * Math.PI) * 0.1;
    state.charge = smooth(2, 9, age);
    state.kind = "spin";
  };
  const readEnd = (t) => {
    const planet = readPlanet(GRASS, t, state.pos);
    planet.y += planetList[GRASS].surface(V(0, 1, 0)) + 0.34;
    state.up.set(0, 1, 0);
    state.fwd.set(0.45, 0, 0.9).normalize();
    state.ground.copy(state.pos);
    state.planet = GRASS;
    setPose(POSES.lie);
    state.pose.nod += beatAt(t).power * Math.exp(-beatAt(t).age * 7) * 0.08;
    state.pose.footR = [-0.12, 0.32 + Math.sin(beatAt(t).way * Math.PI) * 0.05 * smooth(song.seconds - 1.5, song.seconds - 3, t), 0.26];
    state.laid = 1;
    state.kind = "lie";
  };

  // Where she is and how she stands at any second
  const readState = (t) => {
    Object.assign(state, {spin: 0, flip: 0, speed: 0, charge: 0, lift: 0, kind: "ride", laid: 0});
    const event = eventAt(t);
    const air = flightList.find((item) => t >= item.from && t < item.to);
    if (t >= endFrom) readEnd(t);
    else if (event) ({weightless: readWeightless, billiard: readBilliard, spin: readSpin})[event.kind](t, event);
    else if (t >= soloTo && t < finalFrom) readBridge(t);
    else if (t >= finalFrom && t < launchEnd) readTakeoff(t);
    else if (t >= soloFrom && t < soloTo) readSolo(t);
    else if (air) readFlight(air, t);
    else readVisit(visitList.findLast((visit) => visit.from <= t) ?? visitList[0], t);
    return state;
  };

  // 6. What flies: splashes on landings and kicks, comets of paint, speed lines, drops, trails, a galaxy, flakes, a rope
  const splashEvents = [];
  const addSplash = (t, at, up, colour, size = 1, count = 110) => splashEvents.push({t, at, up, colour, count, speed: 7.5 * size, size, rise: 7 * size});
  for (const land of landList) {
    const visit = land.visit ?? visitList.find((item) => item.moveList.includes(land.move));
    if (!visit || land.track === tracks.ring && !land.big) continue;
    const angle = visit.angleAt(land.t);
    const planet = planetList[land.track.index];
    const colour = planet.dust;
    addSplash(land.t, (t, into) => { const [up, fwd] = [V(), V()]; land.track.read(angle, t, into, up, fwd); into.addScaledVector(up, -DECK); }, () => { const [spot, up, fwd] = [V(), V(), V()]; land.track.read(angle, 0, spot, up, fwd); return up; }, colour, land.visit ? 1.35 : 1);
    const local = spotAt(angle, 0, V());
    (planet.dents ??= []).push({t: land.t, local, far: planet.surface(local), size: land.visit ? 0.7 : 0.42});
  }
  for (const [number, hit] of hitTimes.entries()) {
    const spot = (t, into) => {
      if (number === 0) into.copy(TABLE[0]).addScaledVector(TABLE[0].clone().sub(TABLE[1]).normalize(), planetList[CHAIN[0]].radius);
      else if (number === 5) into.copy(TABLE[5]).add(V(-ROAD - 9, 1, 0));
      else into.copy(TABLE[number]).addScaledVector(TABLE[number - 1].clone().sub(TABLE[number]).normalize(), planetList[CHAIN[number]].radius);
    };
    addSplash(hit, spot, () => V(0, 1, 0), planetList[CHAIN[Math.min(number, 4)]].dust, number === 5 ? 3.4 : 2.4, 260);
  }
  // Gravity comes back: every planet of the floating splashes at once
  const fallAt = beatsIn(weightless.from, weightless.to - 0.45).at(-1);
  for (const planet of planetList) {
    const up = V(Math.sin(planet.number), 0.9, Math.cos(planet.number)).normalize();
    addSplash(fallAt, (t, into) => readPlanet(planet.number, t, into).addScaledVector(up, planet.radius), () => up, planet.kind === "speakers" ? PAINT_HUES[3] : planet.dust, 2.6, 130);
  }
  for (const planet of planetList) planet.dents?.sort((one, two) => one.t - two.t);
  const splashes = buildSplashes(splashEvents, random);
  scene.add(splashes);

  // The comets of the solo: to planets, to the sky, to the stones of the ring
  const noteList = song.pickHits([...song.kicks, ...song.snares].sort((one, two) => one.t - two.t), 0.82, 0.4).filter(({t}) => t > soloFrom + 0.4 && t < soloTo - 1.4);
  const cometList = [];
  const ringPaint = [];
  let skyNumber = 0;
  const targets = [GRASS, BOWLS, DESERT, SEA, SNOW, FAIR, RINGWORLD, SPEAKERS];
  noteList.forEach((note, number) => {
    const colour = PAINT_HUES[number % PAINT_HUES.length];
    const from = note.t;
    const to = from + 1.05;
    const start = (into) => {
      readState(from);
      into.copy(state.pos).addScaledVector(state.up, 1.25).addScaledVector(state.fwd, 0.4);
    };
    const startSpot = V();
    start(startSpot);
    let end;
    if (number % 3 === 1 && skyNumber < PAINTS) {
      const turn = random() * Math.PI * 2;
      const way = V(Math.cos(turn), -0.05 + random() * 0.75, Math.sin(turn)).normalize();
      sky.uniforms.splash.value[skyNumber].set(way.x, way.y, way.z, to);
      sky.uniforms.hue.value[skyNumber].copy(colour);
      skyNumber += 1;
      end = (into) => into.copy(startSpot).addScaledVector(way, 120);
    } else if (number % 6 === 2) {
      const angle = random() * Math.PI * 2;
      ringPaint.push({angle, t: to, colour});
      end = (into) => readPlanet(RINGWORLD, to, into).add(V(Math.cos(angle) * 34, 1, Math.sin(angle) * 34));
    } else {
      const index = targets[(number * 3 + Math.floor(number / 8)) % targets.length];
      const planet = planetList[index];
      const out = index === SPEAKERS || index === GRASS ? spotAt(random() * 6, (random() < 0.5 ? -1 : 1) * (0.6 + random() * 0.6), V())
        : readPlanet(SPEAKERS, to, V()).sub(planet.home).normalize().add(V(random() - 0.5, random() * 0.9, random() - 0.5)).normalize().applyQuaternion(planet.spin.clone().invert());
      // the big planet takes only three splashes, or its terraces drown in them
      if (planet.material?.uniforms && planet.splashes < (index === RINGWORLD ? 3 : 8)) {
        planet.material.uniforms.splash.value[planet.splashes].set(out.x, out.y, out.z, to);
        planet.material.uniforms.hue.value[planet.splashes].copy(colour);
        planet.splashes += 1;
      }
      const world = out.clone().applyQuaternion(planet.spin).multiplyScalar(planet.radius + 0.4);
      end = (into) => readPlanet(index, to, into).add(world);
    }
    cometList.push({from, to, colour, start: (into) => into.copy(startSpot), end});
  });
  const comets = buildComets(cometList);
  const speedLines = buildSpeedLines(random);
  const drops = buildDrops(random);
  const trails = planetList.map((planet) => buildTrail(planet.dust.clone().offsetHSL(0, 0.3, -0.05)));
  const galaxy = buildGalaxy(random);
  const FLAKES = 520;
  const flakes = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.4, flatShading: true, emissive: 0x2a2020}), FLAKES);
  flakes.frustumCulled = false;
  const flakeList = Array.from({length: FLAKES}, () => ({way: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), speed: 5 + random() * 12, size: 0.14 + random() ** 2 * 0.55, spin: random() * 8, shade: random()}));
  const ropeStones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({color: 0xffffff}), 90);
  ropeStones.frustumCulled = false;
  const guests = {robot: buildRobotDog(), kites: buildKites(), parachute: buildParachute()};
  const drifters = buildDrifters(random);
  scene.add(comets, speedLines, drops, ...trails, galaxy, flakes, ropeStones, drifters, ...Object.values(guests));

  // 7. The views: a new one every eight beats and at each change of the story
  const borders = [0, introTo, ...flightList.map((item) => item.from), ...visitList.map((visit) => visit.from), ...visitList.filter((visit) => visit.ramp).map((visit) => visit.ramp),
    ...eventList.flatMap((event) => [event.from, event.to]), soloFrom, soloTo, standAt, finalFrom, finalFrom + 1.2, launchEnd, endFrom];
  const borderList = [...new Set(borders)].filter((t) => t < song.seconds).sort((one, two) => one - two);
  const VIEW_BAGS = {ride: ["shoulder", "side", "far", "nose", "low", "arc", "top", "nose", "side", "wide"], solo: ["hero", "hands", "arc", "gallery", "low", "gallery", "visor", "hero"],
    sit: ["sitSide", "sitBehind", "sitFar", "sitVisor", "sitFront"], lie: ["lieTop", "lieVisor", "lieSide", "lieFar"]};
  const shotList = [];
  const bags = {};
  const take = (name) => {
    if (!bags[name]?.length) bags[name] = [...VIEW_BAGS[name]];
    return bags[name].shift();
  };
  borderList.forEach((from, number) => {
    const to = borderList[number + 1] ?? song.seconds;
    if (to - from < 0.5 && shotList.length) return;
    const event = eventAt(from + 0.01);
    if (event) return;
    const visit = visitList.find((item) => item.from === from);
    const isAir = flightList.some((item) => item.from === from);
    const beats = [from, ...beatsIn(from + 1.5, to - 1.6).filter((t, place, list) => place % SHOT_BEATS === SHOT_BEATS - 1)];
    beats.forEach((t, place) => {
      let view;
      if (from >= endFrom) view = take("lie");
      else if (from >= soloTo && from < finalFrom) view = from >= standAt ? "rampSide" : take("sit");
      else if (from >= finalFrom && from < launchEnd) view = from > finalFrom + 0.5 ? "flyBehind" : "flySide";
      else if (from >= soloFrom && from < soloTo) view = take("solo");
      else if (t === 0) view = "home";
      else if (isAir) view = "flyAhead";
      else if (calmList.some((calm) => t >= calm.from - 0.1 && t < calm.to - 0.1)) view = place ? "nose" : "rampSide";
      else if (visit && place === 0) view = "arrive";
      else view = take("ride");
      shotList.push({t, view, turn: random() * 6, half: random() < 0.5 ? -1 : 1, flight: flightList.find((item) => item.from === from)});
    });
  });
  // The events have their own views, at shares of their time
  const EVENT_VIEWS = {weightless: [[0, "liftWide"], [0.2, "swimClose"], [0.38, "floatWide"], [0.56, "dropIn"], [0.72, "floatTop"], [0.86, "fallWide"]],
    billiard: [[0, "kickClose"], [0, "tableSide"], [0, "chase"], [0, "tableTop"], [0, "rideSide"], [0, "burst"]], spin: [[0, "ropeBehind"], [0.2, "ropeHigh"], [0.38, "onPlanet"], [0.56, "ropeClose"], [0.68, "galaxyTop"], [0.87, "galaxyHer"]]};
  for (const event of eventList) {
    EVENT_VIEWS[event.kind].forEach(([share, view], number) => {
      const times = {1: hitTimes[0] + 0.3, 2: hitTimes[1] + 0.15, 3: hitTimes[2] + 0.1, 4: hitTimes[3] + 0.1, 5: hitTimes[5] - 0.35};
      const t = event.kind === "billiard" && number ? times[number] : snap(mix(event.from, event.to, share));
      shotList.push({t: number ? t : event.from, view, turn: random() * 6, half: random() < 0.5 ? -1 : 1, event});
    });
  }
  shotList.sort((one, two) => one.t - two.t);
  const GUEST_VIEWS = new Set(["shoulder", "side", "arc", "nose", "far", "wide", "sitSide", "sitBehind", "home", "lieSide", "flyAhead"]);
  let lastGuest = "";
  for (const shot of shotList) {
    if (!GUEST_VIEWS.has(shot.view)) continue;
    const choices = ["robot", "kites", "parachute", ""].filter((name) => name !== lastGuest);
    shot.guest = lastGuest = choices[Math.floor(random() * choices.length)];
  }
  // Never two far views in a row
  shotList.forEach((shot, number) => {
    if (number && FAR_VIEWS.has(shot.view) && FAR_VIEWS.has(shotList[number - 1].view)) shot.view = shot.event ? "rideSide" : "side";
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // 8. The camera
  const eye = V(), look = V(), camUp = V(0, 1, 0), X = V(), F = V(), U = V(), P = V(), head = V(), spot = V();
  const from = (base, x, up, fwd, into) => into.copy(base).addScaledVector(X, x).addScaledVector(U, up).addScaledVector(F, fwd);
  // Beyond her, seen from the middle of the floating system: she is large in front and everything that drifts is behind her
  const outward = (far, high) => {
    eye.subVectors(P, WEIGHT_MIDDLE).setY(0).normalize().multiplyScalar(far).add(P);
    eye.y += high;
  };
  const VIEWS = {
    home: (age) => { from(P, 13 - age * 1.7, 4.6 - age * 0.55, 9 - age * 1.1, eye); from(P, 0, 1.0, 0, look); return 44; },
    shoulder: (age) => { from(P, 1.3, 2.2, -4.2 + age * 0.15, eye); from(P, -0.3, 0.5, 3.6, look); return 52; },
    side: (age, shot) => { from(P, 4.6 - age * 0.2, 1.0 + age * 0.15, shot.half * 1.5 - age * shot.half * 0.6, eye); from(P, 0, 0.85, 0.2, look); return 42; },
    nose: (age) => { from(P, 2.0 - age * 0.15, 1.15, 3.5 - age * 0.18, eye); from(P, 0, 0.92, 0, look); return 46; },
    low: (age, shot) => { from(P, 3.7, 0.05, shot.half * (2.4 - age * 0.5), eye); from(P, 0, 1.3, 0, look); return 54; },
    arc: (age, shot) => { const turn = shot.turn + age * shot.half * 0.65; from(P, Math.cos(turn) * 3.9, 1.35, Math.sin(turn) * 3.9, eye); from(P, 0, 0.88, 0, look); return 44; },
    top: (age) => { from(P, 2.2, 9.5 - age, -3.4, eye); from(P, 0, 0.5, 1, look); return 48; },
    wide: (age, shot) => { from(P, 15 - age, 5, shot.half * 7, eye); from(P, -2, -1.5, 0, look); return 46; },
    far: (age) => { from(P, 24 - age * 1.4, 7, 6, eye); from(P, -1, -3, 0, look); return 40; },
    arrive: (age) => { from(P, 5.4 - age * 0.3, 0.5 + age * 0.2, 5 - age * 1.4, eye); from(P, 0, 0.9, 0, look); return 46; },
    rampSide: (age) => {
      // on the ring the sides are planet and stones, so the ramp is seen from down the road
      if (state.planet === RINGWORLD) { from(P, 0.9, 1.1 - age * 0.1, -4.6 + age * 0.3, eye); from(P, -0.2, 0.75, 1.4, look); return 46; }
      from(P, 5.6 - age * 0.3, 0.7, 2.2 - age * 0.35, eye);
      from(P, 0, 0.75, 0.6, look);
      return 44;
    },
    // The take-off off the ring: from beside and below, then from behind with the system ahead
    flySide: (age) => { from(P, 4.2 + age * 0.4, -0.8, 1.2 - age * 0.6, eye); from(P, 0, 0.8, 0, look); return 54; },
    flyBehind: (age) => { from(P, 1.6, 1.4 + age * 0.3, -4.2, eye); from(P, -0.3, 0.4, 3, look); return 58; },
    // Behind her as seen from the planet she flies to, so it grows beyond her shoulder
    flyAhead: (age, shot) => {
      const goal = planetList[shot.flight.two.track.index].at;
      const away = spot.subVectors(P, goal).setY(0).normalize();
      eye.copy(P).addScaledVector(away, 4.6 - age * 0.25);
      const aside = shot.half * (2.2 - age * 0.5) * (stage.isTall ? 0.3 : 1);       // a tall picture has no room beside her
      eye.x += away.z * aside;
      eye.z -= away.x * aside;
      eye.y += 1.6 - age * 0.3;
      const above = (eye.x - P.x) * U.x + (eye.y - P.y) * U.y + (eye.z - P.z) * U.z;
      eye.addScaledVector(U, Math.max(0, 1.4 - above));           // never under her board, however she is tipped
      look.copy(P).addScaledVector(away, -1.8);
      look.y += clamp(goal.y - P.y, -3, 3) * 0.12 + 0.7;
      return 58;
    },
    hero: (age) => { from(P, 3.4 - age * 0.12, 0.1 + age * 0.12, 1.6, eye); from(P, 0, 1.15, 0, look); return 46; },
    hands: (age) => { from(P, 1.9 - age * 0.08, 1.35, 0.9 - age * 0.12, eye); from(P, 0, 1.05, 0.05, look); return 44; },
    visor: (age) => { eye.copy(head).addScaledVector(X, 1.45 - age * 0.04).addScaledVector(F, 1.05).addScaledVector(U, -0.02); look.copy(head).addScaledVector(U, -0.12); return 40; },
    gallery: (age, shot) => { const turn = shot.turn + age * 0.16; eye.set(Math.cos(turn) * 19, 6 + age * 0.7, Math.sin(turn) * 19).add(P); look.copy(P).add(V(0, -1.6, 0)); return 52; },
    // Along the edge she sits on, since the planet fills the gap before her
    sitSide: (age) => { from(P, 3.2 - age * 0.1, 0.85, 0.45, eye); from(P, -0.2, 0.3, 0.2, look); return 42; },
    sitFront: (age) => { from(P, -3.0 + age * 0.12, 0.7, 0.45, eye); from(P, 0.2, 0.3, 0.2, look); return 42; },
    sitBehind: (age) => { from(P, 3.6 - age * 0.2, 2.1, -0.5, eye); from(P, -0.6, 0.3, 0.4, look); return 48; },
    sitFar: (age) => { from(P, 4.4, 2.2 + age * 0.15, -3.2 - age * 0.2, eye); from(P, -0.8, 0.4, 1.2, look); return 46; },
    sitVisor: (age) => { eye.copy(head).addScaledVector(X, 0.5 + age * 0.03).addScaledVector(F, 1.25).addScaledVector(U, 0.05); look.copy(head).addScaledVector(U, -0.1); return 40; },
    lieTop: (age) => { eye.copy(P).add(V(0.7 + age * 0.25, 2.9 + age * 1.2, 1.1 + age * 0.35)); look.copy(P).add(V(-0.3, 0, -0.1)); return 46; },
    lieVisor: (age) => { eye.copy(head).add(V(0.5 - age * 0.04, 1.05 - age * 0.03, 0.55)); look.copy(head); return 44; },
    lieSide: (age) => { eye.copy(P).add(V(-4.2 + age * 0.2, 0.85, 1.6)); look.copy(P).add(V(1, 1.7, -0.6)); return 62; },
    lieFar: (age) => { eye.copy(P).add(V(-7 - age * 1.6, 2.4, 9 + age * 2)); look.copy(P).add(V(0, 8 + age, -3)); return 62; },
    // Weightless
    liftWide: (age) => { outward(5 - age * 0.2, 1.0); look.copy(P).lerp(WEIGHT_MIDDLE, 0.3); return 62; },
    swimClose: (age, shot) => { const turn = 0.5 + age * 0.45; from(P, Math.cos(turn) * 4, 1.2, Math.sin(turn) * 4, eye); from(P, 0, 0.8, 0, look); return 48; },
    floatWide: (age) => { outward(3.8 + age * 0.9, 0.3 + age * 0.3); look.copy(P).lerp(WEIGHT_MIDDLE, 0.55); return 64; },
    dropIn: (age) => { from(P, 6.4 - age * 0.55, 1.3, 1.2, eye); from(P, 0, 0.9, 0, look); return 46; },
    floatTop: (age) => { eye.set(8, 40 - age * 3, 14).add(WEIGHT_MIDDLE); look.copy(WEIGHT_MIDDLE); return 62; },
    fallWide: (age) => { outward(4.4 + age * 2, 1.8); look.copy(P).lerp(WEIGHT_MIDDLE, 0.5).add(V(0, -5, 0)); return 66; },
    // Billiard
    kickClose: (age) => { eye.copy(P).add(V(-1.6 - age * 0.2, 0.7, 5.6 - age * 0.5)); look.copy(P).add(V(1.1, 1.0, -0.6)); return 48; },
    rideSide: (age) => { from(P, 4.6 - age * 0.25, 1.2, 1.6, eye); from(P, 0, 0.7, 0.2, look); return 52; },
    tableSide: (age) => { eye.copy(P).add(V(-9 + age * 3, 7, 33 - age * 2)); look.copy(P).add(V(3, -7, 0)); return 54; },
    chase: (age) => { from(P, 3.2 - age * 0.3, 2.3 + age * 0.4, -5.4, eye); from(P, -0.4, -0.6, 5, look); return 58; },
    tableTop: (age) => { eye.copy(P).add(V(-4 + age * 1.5, 24 - age * 2, 11)); look.copy(P).add(V(3, -8, 0)); return 60; },
    burst: (age) => { eye.set(40 + age * 2, 228 + age * 4, 66 - age * 2); look.set(100, 188, -4); return 60; },
    // Spin
    ropeBehind: (age) => { from(P, 2.6, 2.2, -5.2 - age * 0.3, eye); from(P, -0.6, 0.6, 7, look); return 62; },
    ropeHigh: (age) => { const turn = age * 0.45; eye.set(Math.cos(turn) * 5.6, 2.4 + age * 0.5, Math.sin(turn) * 5.6).add(SPIN_MIDDLE); look.copy(SPIN_MIDDLE).add(V(0, 0.3, 0)); return 66; },
    onPlanet: (age) => {
      const planet = planetList[SEA];
      eye.copy(planet.at).add(V(0, planet.radius + 5 + age, 0));
      look.copy(SPIN_MIDDLE).add(V(0, -6, 0));
      eye.addScaledVector(spot.subVectors(planet.at, SPIN_MIDDLE).setY(0).normalize(), 9);
      return 74;
    },
    ropeClose: (age) => { const turn = 0.9 - age * 0.5; from(P, Math.cos(turn) * 3.4, 2.5, Math.sin(turn) * 3.4, eye); from(P, 0, 0.6, 0, look); return 54; },
    galaxyTop: (age) => { eye.set(10, 112 + age * 14, 62).add(SPIN_MIDDLE); look.copy(SPIN_MIDDLE); return 60; },
    // Over her shoulder down into the open galaxy
    galaxyHer: (age) => { from(P, 1.0 + age * 0.3, 4.6 + age * 0.3, -2.4, eye); from(P, 0, -0.6, 1.6, look); return 66; },
  };

  // Turns round her tried for a shot until one keeps the lens out of solids and her in sight: [yaw, rise, share of the distance]
  // Level turns come first, so a narrow place such as the road is filmed along itself before the lens climbs over her
  const TURNS = [[0, 0, 1], [0.5, 0, 1], [-0.5, 0, 1], [1, 0.05, 1], [-1, 0.05, 1], [1.57, 0.1, 1], [-1.57, 0.1, 1], [2.3, 0.1, 1], [-2.3, 0.1, 1], [0, 0.3, 1], [0, 0.05, 0.72], [1, 0.1, 0.72],
    [-1, 0.1, 0.72], [1.57, 0.2, 0.72], [-1.57, 0.2, 0.72], [3.14, 0.25, 0.85], [0, 0.65, 1], [1.7, 0.45, 0.8], [-1.7, 0.45, 0.8], [0, 1.1, 1]];
  const middle = V(), rel = V(), aside = V(), sight = V(), right = V(), above = V();
  // Sets `eye`, `look` and `camUp` of a shot at `t`, turned by `turn`, from the state read for `t`; gives the field of view
  const frameShot = (t, shot, turn) => {
    camUp.copy(U);
    if (shot.event || ["gallery", "lieTop", "lieVisor", "lieSide", "lieFar", "far"].includes(shot.view)) camUp.set(0, 1, 0);
    // Turns of her body must not turn the camera, and jumps are followed only part of the way, so they read as jumps
    if (!shot.event && state.lift > 0 && !["visor", "arc"].includes(shot.view)) P.addScaledVector(U, -state.lift * 0.14);
    const fov = VIEWS[shot.view](t - shot.t, shot);
    middle.copy(state.pos).addScaledVector(U, state.laid ? 0 : state.kind === "sit" ? 0.35 : 0.8);
    const half = THREE.MathUtils.degToRad(stage.isTall ? Math.min(95, fov * 1.32) : fov) / 2;
    // A view about her comes close enough that she fills the picture: the whole rig shrinks round her
    if (!FAR_VIEWS.has(shot.view)) {
      // her height as she stands now, so a crouch brings the lens closer
      const tall = state.kind === "sit" ? 1.45 : clamp(state.pose.hip[1] + 0.85, 1.25, BODY_M);
      const most = tall / (2 * BODY_SHARE * Math.tan(half));
      const share = Math.min(1, most / eye.distanceTo(middle));
      eye.sub(middle).multiplyScalar(share).add(middle);
      look.sub(middle).multiplyScalar(share).add(middle);
    }
    const [yaw, rise, reach] = TURNS[turn];
    for (const point of [eye, look]) {
      rel.subVectors(point, middle);
      rel.applyAxisAngle(camUp, yaw);
      if (point === eye) aside.crossVectors(rel, camUp).normalize();
      rel.applyAxisAngle(aside, rise);
      point.copy(middle).addScaledVector(rel, reach);
    }
    // and she stays whole inside it
    const far = eye.distanceTo(middle);
    sight.subVectors(look, eye).normalize();
    right.crossVectors(sight, camUp).normalize();
    above.crossVectors(right, sight);
    rel.subVectors(middle, eye);
    const ahead = rel.dot(sight);
    const size = renderer.getSize(sizeSpot);
    const wideHalf = Math.atan(Math.tan(half) * size.x / size.y);
    const sideAngle = Math.atan2(rel.dot(right), ahead);
    const highAngle = Math.atan2(rel.dot(above), ahead);
    const sideMost = Math.max(0, wideHalf - Math.atan((state.kind === "swim" ? 1.5 : 1.15) / far));
    const highMost = Math.max(0, half - Math.atan(1.25 / far));
    const sideOver = sideAngle - clamp(sideAngle, -sideMost, sideMost);
    const highOver = highAngle - clamp(highAngle, -highMost, highMost);
    if (sideOver || highOver) {
      sight.addScaledVector(right, Math.tan(sideOver)).addScaledVector(above, Math.tan(highOver)).normalize();
      look.copy(eye).addScaledVector(sight, far);
    }
    return fov;
  };

  // What is solid: the ground of every planet, its things, the ramps, the stage, the road, the stones of the ring and the moons
  const unturned = V(), thingSpot = V();
  const inSolid = (point) => {
    for (const planet of planetList) {
      const far = unturned.subVectors(point, planet.at).length();
      if (far > planet.radius + 11) continue;
      unturned.applyQuaternion(planet.unturn);
      if (planet.ramps) for (const post of planet.ramps) {
        rel.subVectors(unturned, post.top);
        const down = -rel.dot(post.up);
        if (down > -0.15 && down < post.deep && rel.addScaledVector(post.up, down).lengthSq() < 1.5) return "ramp";
      }
      if (planet.number === SPEAKERS && unturned.y > 0 && unturned.y < planet.radius - 0.45 + PEAK && Math.abs(unturned.x) < 2.8 && Math.abs(unturned.z) < 2.8) return "stage";
      if (far < planet.air || far < planet.surface(unturned.normalize()) + 0.25) return planet.kind;
      if (planet.spheres.some((sphere) => point.distanceToSquared(sphere.middle) < sphere.radius ** 2)) return `thing on ${planet.kind}`;
    }
    rel.subVectors(point, ringWorld.at);
    const radial = Math.hypot(rel.x, rel.z);
    if (radial > 26.6 && radial < 45.5 && rel.y > -2.2 && rel.y < 4.2) return "stones";
    if (radial > ROAD - 1.75 && radial < ROAD + 1.75 && rel.y > -0.6 && rel.y < 0.08) return "road";
    if (Math.abs(far2(rel) - 52) < 12) for (const moon of rack.moonList) if (moon.getWorldPosition(thingSpot).distanceTo(point) < moon.scale.x * 1.05) return "moon";
    return "";
  };
  const far2 = (spot_) => Math.hypot(spot_.x, spot_.z);
  // Is the lens at `eye` free, with nothing solid between it and her?
  const isClear = (from_, to) => {
    const steps = Math.min(36, Math.max(6, Math.ceil(from_.distanceTo(to) / 0.6)));
    for (let step = 0; step <= steps; step += 1) if (inSolid(thingSpot2.lerpVectors(from_, to, (step / steps) * 0.84))) return false;
    return true;
  };
  const thingSpot2 = V(), sizeSpot = new THREE.Vector2();
  // Puts every solid where it is at this second
  const placeSolids = (t) => {
    for (const planet of planetList) {
      planet.squash.updateMatrixWorld(true);
      planet.unturn ??= planet.spin.clone().invert();
      planet.spheres = planet.things.map((thing) => ({middle: thing.object.localToWorld(thing.ball.middle.clone()), radius: thing.ball.radius}));
    }
    rack.show({levels: (share) => song.bandAt(t, share), beatPhase: beatAt(t).way, beat: 0});
    ringWorld.squash.updateMatrixWorld(true);
  };

  // Every thing of a planet as a ball, so the camera never stands inside one
  for (const planet of planetList) {
    scene.updateMatrixWorld(true);
    for (const thing of planet.things) {
      const ball = new THREE.Box3().setFromObject(thing.object).getBoundingSphere(new THREE.Sphere());
      thing.ball = {middle: thing.object.worldToLocal(ball.center.clone()), radius: ball.radius * 0.72};
    }
    planet.squash.updateMatrixWorld(true);
  }

  const local = V(), matrix = new THREE.Object3D(), colour = new THREE.Color(), probe = V(), lying = new THREE.Quaternion(), body = new THREE.Quaternion(), extra = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const liftDice = Array.from({length: 97}, () => [random(), random(), random(), random()]);

  function drawPlanets(t, now, beat) {
    const event = eventAt(t);
    const bass = now.bass;
    for (const planet of planetList) {
      readPlanet(planet.number, t, planet.at);
      planet.squash.position.copy(planet.at);
      planet.group.quaternion.copy(planet.spin);
      planet.squash.quaternion.identity();
      planet.squash.scale.setScalar(1 + readBounce(t) * 0.014);
      // A struck planet squashes along the blow and rings like a bell
      if (event?.kind === "billiard") {
        const number = CHAIN.indexOf(planet.number);
        const struck = number >= 0 ? number : planet.number === RINGWORLD ? 5 : -1;
        if (struck >= 0) for (const [hit, amount] of [[hitTimes[struck], 0.46], [hitTimes[struck + 1] ?? 1e9, 0.3]]) {
          const age = t - hit;
          if (age < 0 || age > 1.6) continue;
          const squeeze = amount * (struck === 5 ? 0.25 : 1) * Math.exp(-age * 3) * Math.cos(age * 17);
          const axis = TABLE[Math.min(5, struck + 1)].clone().sub(TABLE[Math.max(0, struck - (struck === 5 ? 1 : 0))]).normalize();
          planet.squash.quaternion.setFromUnitVectors(V(1, 0, 0), axis);
          planet.group.quaternion.copy(planet.squash.quaternion).invert().multiply(planet.spin);
          planet.squash.scale.set(1 - squeeze, 1 + squeeze * 0.55, 1 + squeeze * 0.55);
        }
        const rolled = number >= 0 && t > hitTimes[number] ? (t - hitTimes[number]) * 0.7 * Math.exp(-Math.max(0, t - hitTimes[number + 1]) * 0.5) : 0;
        planet.group.rotateZ(-rolled * 0.4);
      }
      if (planet.material?.uniforms) {
        const uniforms = planet.material.uniforms;
        const dent = planet.dents?.findLast((item) => item.t <= t && t - item.t < 1.2);
        uniforms.now.value = t;
        if (dent) {
          const age = t - dent.t;
          uniforms.dent.value.set(dent.local.x, dent.local.y, dent.local.z, dent.size * Math.exp(-age * 2.6) * Math.cos(age * 9));
          uniforms.ring.value = age * 9;
        } else uniforms.dent.value.w = 0;
      }
      // Gravity off: everything lifts and drifts, and on the last beat falls back into place
      const floating = event?.kind === "weightless";
      planet.things.forEach((thing, number) => {
        const [one, two, three, four] = liftDice[(planet.number * 31 + number) % liftDice.length];
        thing.object.position.copy(thing.rest);
        thing.object.quaternion.copy(thing.turn);
        if (!floating) return;
        const age = t - weightless.from - 0.35 - one * 1.3;
        const up = age > 0 ? (1 - Math.exp(-age * 0.75)) * (1 - smooth(fallAt - 0.5, fallAt, t) ** 2) : 0;
        if (up <= 0) return;
        const far = 2.5 + two * two * 11;
        thing.object.position.addScaledVector(thing.out, up * (far + Math.sin(t * 1.3 + number) * 0.5 + beat * 0.7));
        thing.object.position.x += Math.sin(t * 0.4 + three * 9) * up * 2;
        thing.object.position.z += Math.cos(t * 0.35 + four * 9) * up * 2;
        thing.object.quaternion.premultiply(extra.setFromAxisAngle(local.set(three - 0.5, four - 0.5, one - 0.5).normalize(), up * (age * (0.5 + four) + two)));
      });
      if (planet.water) planet.water.uniforms.wobble.value = 0.1 + bass * 0.28 + beat * 0.45 + (floating ? smooth(weightless.from, weightless.from + 2, t) * 0.9 : 0);
      if (planet.globe) planet.globe.visible = !floating;
      for (const update of planet.updates) update({t, bass, beat, kick: now.kick, beatWay: beatAt(t).way});
    }
  }

  function drawFlakes(t) {
    let used = 0;
    const event = eventAt(t);
    if (event?.kind === "billiard") {
      for (let number = 0; number < 5; number += 1) {
        const hit = hitTimes[number];
        const age = t - hit;
        if (age < 0 || age > 2.4) continue;
        const planet = planetList[CHAIN[number]];
        for (let index = 0; index < 250 && used < FLAKES; index += 1, used += 1) {
          const flake = flakeList[(index * 3 + number * 41) % FLAKES];
          const gone = (1 - Math.exp(-age * 1.8)) / 1.8;
          matrix.position.copy(TABLE[number]).addScaledVector(flake.way, planet.radius * 1.02 + flake.speed * gone * 1.3);
          matrix.rotation.set(flake.spin * age, flake.spin * 2 * age, flake.spin);
          matrix.scale.setScalar(flake.size * smooth(2.4, 1.2, age));
          matrix.scale.y *= 0.3;
          matrix.updateMatrix();
          flakes.setMatrixAt(used, matrix.matrix);
          flakes.setColorAt(used, colour.copy(planet.dust).lerp(PAINT_HUES[(number + (index % 3)) % PAINT_HUES.length], 0.6).multiplyScalar(0.7 + flake.shade * 0.8));
        }
      }
    }
    flakes.count = used;
    flakes.instanceMatrix.needsUpdate = true;
    if (flakes.instanceColor) flakes.instanceColor.needsUpdate = true;
  }

  function drawSpin(t, beat) {
    const event = eventAt(t);
    const isSpin = event?.kind === "spin";
    const share = isSpin ? (t - event.from) / (event.to - event.from) : 0;
    planetList.forEach((planet, index) => trails[index].show((back, into) => readOrbit(index, t - back, into),
      {long: 0.35 + smooth(0.1, 0.7, share) * 0.95, width: planet.radius * 0.55, shine: isSpin ? smooth(0.12, 0.5, share) * 0.5 : 0, eye: camera.position}));
    galaxy.show(SPIN_MIDDLE, smooth(0.5, 0.97, share) * (1 + beat * 0.05), t * 0.9, isSpin ? smooth(0.56, 0.8, share) * (0.3 + beat * 0.14) : 0, renderer.getSize(new THREE.Vector2()).y / 1080, camera.position);
    // The rope of stones from her hands to the planet she swings
    ropeStones.visible = isSpin && t > event.from + 0.7;
    if (!ropeStones.visible) return;
    const start = from(P, 0, 0.95, 0.55, V());
    const end = planetList[FAIR].at;
    const trail = end.clone().sub(SPIN_MIDDLE).cross(UP).normalize();
    for (let number = 0; number < 90; number += 1) {
      const way = (number / 89) ** 1.15;
      matrix.position.lerpVectors(start, end, way * smooth(event.from + 0.7, event.from + 1.6, t));
      matrix.position.addScaledVector(trail, -Math.sin(way * Math.PI) * 6 * smooth(0, 0.5, share));
      matrix.position.y += Math.sin(way * 22 - t * 14) * 0.5 * way;
      matrix.rotation.set(number, t * 3 + number, 0);
      matrix.scale.setScalar(0.07 + way * 0.5 + beat * 0.05);
      matrix.updateMatrix();
      ropeStones.setMatrixAt(number, matrix.matrix);
      ropeStones.setColorAt(number, colour.copy(PAINT_HUES[number % 3]).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(1.3 + beat));
    }
    ropeStones.instanceMatrix.needsUpdate = true;
    ropeStones.instanceColor.needsUpdate = true;
  }

  // Her place and her axes at `t`
  function readFrame(t) {
    readState(t);
    P.copy(state.pos);
    U.copy(state.up);
    F.copy(state.fwd);
    X.crossVectors(U, F).normalize();
    basis.makeBasis(X, U, F);
  }

  // Sets her body in the world from the state of the second `t`
  function poseSkater(t, beat) {
    readFrame(t);
    body.setFromRotationMatrix(basis);
    // Turns and flips go round her middle
    const middle = V(0, 0.85, 0).applyQuaternion(body).add(P);
    body.multiply(extra.setFromEuler(new THREE.Euler(state.flip, state.spin, 0, "YXZ")));
    skater.quaternion.copy(body);
    skater.position.copy(middle).sub(V(0, 0.85, 0).applyQuaternion(body));
    if (state.laid) {
      lying.setFromUnitVectors(V(0, 1, 0), F.clone().multiplyScalar(-1));
      const turn = new THREE.Matrix4().makeBasis(X, F.clone().multiplyScalar(-1), U);          // on her back: her front looks up
      skater.quaternion.setFromRotationMatrix(turn);
      skater.position.copy(P).addScaledVector(F, 0.85).addScaledVector(U, -0.08);
    }
    const bounce = state.kind === "solo" ? 0.9 : state.kind === "ride" ? 0.55 : state.kind === "grind" ? 0.5 : 0.2;
    const pose = addBeat({...state.pose}, beat, t, state.laid || state.kind === "sit" ? 0 : bounce);
    const way = V(0, 0, 1);
    if (state.kind === "swim") way.set(0, 0.6, 0.4);
    const speed = state.kind === "sit" || state.laid || state.kind === "solo" ? 1.5 : Math.max(state.speed, 7);
    skater.show(t, pose, {way, speed, power: 0.15 + state.charge * 0.8 + beat * 0.45, reach: state.laid || state.kind === "sit" ? 0 : 0.25 + state.charge * 0.6 + beat * 0.35});
    skater.helmet.getWorldPosition(head);
    glowLight.position.copy(P).addScaledVector(U, -0.3);
    glowLight.intensity = state.pose.hasBoard > 0.5 && !state.laid ? 1 + state.charge * 7 + beat * 2.5 : 0;
  }

  // One turn for each shot, chosen before the first picture from its whole length, so the camera never jumps inside a shot
  shotList.forEach((shot, number) => {
    const to = shotList[number + 1]?.t ?? song.seconds;
    const fails = TURNS.map(() => 0);
    for (let t = shot.t + 0.001; t < to; t += 0.125) {
      drawPlanets(t, song.at(t), 0);
      placeSolids(t);
      TURNS.forEach((_, turn) => {
        readFrame(t);
        head.copy(P).addScaledVector(U, 1.55);
        frameShot(t, shot, turn);
        if (!isClear(eye, middle)) fails[turn] += 1;
      });
    }
    shot.round = fails.indexOf(Math.min(...fails));
    shot.fails = fails[shot.round];
  });

  const beacon = buildBeacon();
  scene.add(beacon.group);

  // For studying a move: when each begins and ends. `draw` with `isStudy` films her from her front side.
  const moves = () => [...visitList.flatMap((visit) => visit.moveList.map(({name, from: start, to}) => ({name, from: start, to}))), {name: "kick", from: hitTimes[0] - 1.5, to: hitTimes[0] + 0.7}];

  return {moves, check(t) {
    // What the camera of this second stands in or looks through, and how tall she is in the picture
    this.draw(t, song.at(t), true);
    const shot = shotAt(t);
    placeSolids(t);
    const solid = inSolid(camera.position);
    // the lens as `stage.render` sets it for a tall picture
    if (stage.isTall) camera.fov = Math.min(95, camera.fov * 1.32);
    camera.updateProjectionMatrix();
    const spots = [head.clone().addScaledVector(U, 0.18), skater.board.getWorldPosition(V()), skater.board.localToWorld(V(0, 0, 0.8)), skater.board.localToWorld(V(0, 0, -0.75))].map((point) => point.project(camera));
    const size = renderer.getSize(sizeSpot);
    // The box round every part of her and her board, in picture heights: its height, or its width when she is long sideways
    const whole = [...spots];
    skater.body.traverse((part) => { if (part.isMesh && part.frustumCulled) whole.push(part.getWorldPosition(V()).project(camera)); });
    const span = (axis) => Math.max(...whole.map((point) => point[axis])) - Math.min(...whole.map((point) => point[axis]));
    const length = Math.max(span("y"), span("x") * size.x / size.y) / 2;
    const ray = new THREE.Raycaster(camera.position.clone());
    const hard = [...planetList.map((planet) => planet.squash), skater];
    ray.camera = camera;
    ray.far = camera.position.distanceTo(middle);
    ray.set(camera.position, V().subVectors(middle, camera.position).normalize());
    const first = ray.intersectObjects(hard, true).find((hit) => hit.object.isMesh && hit.object.visible && !hit.object.material.transparent);
    let isOwn = false;
    for (let part = first?.object; part; part = part.parent) isOwn ||= part === skater;
    const trunk = [spots[0], spots[1], middle.clone().project(camera)];       // helmet, board and hips, which must stay in the picture
    return {view: shot.view, far: FAR_VIEWS.has(shot.view), share: length,
      whole: trunk.every((point) => Math.abs(point.x) < 1 && Math.abs(point.y) < 1), solid, hidden: first && !isOwn ? Number((ray.far - first.distance).toFixed(1)) : 0};
  }, draw(t, now, isDry = false, isStudy = false) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const event = eventAt(t);
    const shot = shotAt(t);
    drawPlanets(t, now, beat);
    poseSkater(t, beat);
    scene.updateMatrixWorld(true);

    // 1. The camera
    const age = t - shot.t;
    const fov = frameShot(t, shot, shot.round);
    // A planet that sweeps past pushes the lens off its ground
    for (const planet of planetList) {
      const gap = probe.subVectors(eye, planet.at).length();
      if (gap > planet.radius + 3) continue;
      const least = Math.max(planet.air ?? 0, planet.surface(unturned.copy(probe).applyQuaternion(planet.unturn).normalize()) + 0.45);
      if (gap < least) eye.addScaledVector(probe.normalize(), least - gap);
    }
    const shake = beat * (event ? 0.3 : 0.035) * Math.min(1, eye.distanceTo(look) / 6) + now.drop * 0.08;
    camera.position.copy(eye);
    camera.position.addScaledVector(camUp, Math.sin(t * 47) * shake * 0.3 - beat * 0.05);
    camera.up.copy(camUp);
    camera.lookAt(look);
    camera.fov = fov * (1 - beat * 0.035);
    if (isStudy) {                                        // [to her front, up, along her way] in metres
      middle.copy(state.pos).addScaledVector(U, 0.85);
      camera.position.copy(middle).addScaledVector(X, isStudy[0]).addScaledVector(U, isStudy[1]).addScaledVector(F, isStudy[2]);
      camera.up.copy(U);
      camera.lookAt(middle);
      camera.fov = 34;
    }
    camera.updateMatrixWorld();

    // 2. The equalizers and what lies on the ring
    const calm = state.kind === "sit" ? 0.45 : 1;
    const isBurst = event?.kind === "billiard" && t > hitTimes[5];
    ring.show(t, {levels: (share) => song.bandAt(t, share) * calm, beat, paintList: ringPaint, wave: isBurst ? {from: Math.PI, age: t - hitTimes[5], power: 1.4} : null,
      tear: event?.kind === "spin" ? tearAt((t - event.from) / (event.to - event.from)) : 0});
    rack.show({levels: (share) => song.bandAt(t, share) * calm, beatPhase: beatNow.way, beat});
    ringWorld.group.visible = true;
    const sitting = t >= soloTo && t < finalFrom;
    place.visible = sitting;
    drifters.visible = sitting;
    if (sitting) {
      drifters.position.copy(ringWorld.at).add(V(Math.cos(seatAngle) * (ROAD - 8), 1.5, Math.sin(seatAngle) * (ROAD - 8)));
      drifters.show(t);
    }
    restingBoard.visible = state.laid > 0;
    if (state.laid) {
      restingBoard.position.copy(P).addScaledVector(X, -1.25).addScaledVector(F, 0.1).addScaledVector(U, -0.1);
      restingBoard.quaternion.setFromRotationMatrix(basis);
      restingBoard.rotateY(0.14);
      restingBoard.show(t, 0.2 + beat * 0.6, 0.1);
    }

    // 3. The guest of this view
    for (const [name, guest] of Object.entries(guests)) {
      guest.visible = shot.guest === name;
      if (!guest.visible) continue;
      const bob = Math.sin(t * 2.4) * 0.25;
      if (name === "robot") {
        if (state.laid) from(P, 1.6, 0.0, 0.7, guest.position);
        else if (state.kind === "sit") from(P, -1.15, 0.02, 0.0, guest.position);
        else from(P, -1.3, 0.45 + bob, -1.5 + Math.sin(t * 0.9) * 0.6, guest.position);
        guest.quaternion.setFromRotationMatrix(basis);
      } else {
        if (name === "kites") from(P, -7, 3.6, 7 - age, guest.position);
        else from(P, -9, 4.2 - age * 0.3, 5, guest.position);
        guest.quaternion.setFromRotationMatrix(basis);
        guest.rotateY(Math.PI / 2);
      }
      // never inside a planet
      for (const planet of planetList) {
        const least = planet.radius + (name === "robot" ? 0.3 : 3.2);
        const gap = probe.subVectors(guest.position, planet.at).length();
        if (gap < least) guest.position.addScaledVector(probe.normalize(), least - gap);
      }
      guest.show(t, beat);
    }

    // 4. What flies
    splashes.show(t);
    comets.show(t);
    speedLines.show(P, F, song.read(song.travelled, t) * 46 + t * 8, state.kind === "fly" ? 1 : state.kind === "kick" ? clamp(state.speed / 14) : 0, camera.position);
    const floating = event?.kind === "weightless";
    drops.show(t, floating ? WEIGHT_MIDDLE : P, planetList[SEA].at, floating ? smooth(event.from + 0.6, event.from + 3.6, t) * (1 - smooth(fallAt - 0.55, fallAt, t) ** 2) : 0, t - weightless.from);
    drawFlakes(t);
    drawSpin(t, beat);

    // 5. Light and sky of this part
    const warm = t >= endFrom ? 0.72 : t >= soloTo && t < finalFrom ? 0 : t >= soloFrom && t < soloTo ? 0.4 : t >= finalFrom ? 0.12 : t < introTo ? 0.3 : 0;
    const tint = sky.uniforms.tint.value;
    if (t >= soloTo && t < finalFrom) tint.setRGB(0.66, 0.68, 1.04);
    else if (event?.kind === "weightless") tint.setRGB(0.82, 1.08, 1.12);
    else if (event?.kind === "billiard") tint.setRGB(1.12, 0.9, 1.04);
    else if (event?.kind === "spin") {
      const night = smooth(0.4, 0.75, (t - event.from) / (event.to - event.from));
      tint.setRGB(1 - night * 0.7, 1 - night * 0.66, 1 - night * 0.45);
    }
    else if (t >= secondCalm.to) tint.setRGB(1.08, 0.96, 0.96);
    else if (t >= firstCalm.to) tint.setRGB(0.95, 1.04, 1.08);
    else tint.setRGB(1, 1, 1);
    const narrow = visitList.reduce((most, visit) => (visit.ramp && t >= visit.ramp && t < visit.to ? smooth(visit.ramp, visit.to - 0.3, t) : most), t >= standAt && t < finalFrom ? smooth(standAt, finalFrom - 0.3, t) * 0.8 : 0);
    const burstOff = [firstCalm.to, secondCalm.to, finalFrom, ...hitTimes, fallAt].reduce((most, time) => (t >= time ? Math.max(most, Math.exp(-(t - time) * 4.5)) : most), 0);
    sky.uniforms.warm.value = warm;
    sky.uniforms.dim.value = narrow * 0.75;
    sky.uniforms.flash.value = burstOff;
    sky.uniforms.now.value = t;
    sky.position.copy(camera.position);
    const bridge = t >= soloTo && t < finalFrom;
    sun.color.set(warm > 0.3 ? 0xffc48a : bridge ? 0xd8ccff : 0xffe2bc);
    sun.intensity = (bridge ? 2.1 : 2.7) * (1 - narrow * 0.6) + beat * 0.35;
    rim.color.set(event?.kind === "billiard" ? 0xff6ab8 : bridge ? 0x8a9cff : 0x58d8ff);
    rim.intensity = 1.5 + beat * 1.3;
    fill.intensity = 0.75 * (1 - narrow * 0.5);
    scene.environmentIntensity = 0.55 * (1 - narrow * 0.5);
    // The shadows follow her; in a wide view they cover more
    const reach = clamp(camera.position.distanceTo(P) * 0.9, 9, 44);
    const centre = event && camera.position.distanceTo(P) > 30 ? look : P;
    sun.target.position.copy(centre);
    sun.position.copy(centre).addScaledVector(SUN, 90);
    Object.assign(sun.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach});
    sun.shadow.camera.updateProjectionMatrix();
    rim.target.position.copy(P);
    rim.position.copy(P).add(V(-SUN.x * 40, 8, -SUN.z * 40));
    // In a far view a ring of light and a trail say at once where she is
    beacon.show(t, FAR_VIEWS.has(shot.view), (back, into) => { readState(t - back); into.copy(state.pos).addScaledVector(state.up, 0.8); }, camera, beat);
    stage.bloom.strength = 0.34 + burstOff * 0.45 + beat * 0.06;
    if (isDry) return;
    stage.render(t, now.drop * 0.5 + burstOff * 0.6 + beat * (event ? 0.3 : 0.06));
  }};
}
