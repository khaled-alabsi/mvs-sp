// A pirate ship at night on a wild sea. The light in the water and the northern lights are equalizers. Each view has one guest at most, by
// how loud the song is and by chance: three ghosts that dance, black birds that beat their wings with the music, dolphins that each leap to a
// frequency of their own, a whale that lands on the beat, or the northern lights alone. The ship drifts in quiet parts and races in loud ones.
// In the loudest parts a storm and a whirlpool come up and a giant beast rises beside the ship: its arms strike the water on the beat, one
// of them grips the ship, its mouth fires a beam, the ship answers with its cannons, and at the end the beast bursts and sinks.
// Every movement starts or ends on a beat of `song.buildPulse()`.
import * as THREE from "three";
import {buildDebris, buildFireballs} from "../kit/arsenal.js";
import {buildGalleon, CANNONS, POSTS} from "../kit/galleon.js";
import {buildBirds, buildGhosts, buildPirates} from "../kit/haunted.js";
import {buildLightning, buildRain, buildSea, HOLE, MOON} from "../kit/sea.js";
import {buildArm, buildHead, buildSkin, MOUTH, readStrike} from "../kit/seamonster.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const SLOW = 4;                      // of the ship, in units a second, where the song is quiet
const FAST = 34;                     // and where it is loud
const STEPS = 60;                    // a second, in which the way of the ship is added up
const BIRDS = 44;
const GHOSTS = 3;
const GHOST_REST = 4;                // ghosts come again only after so many other calm views
const QUIET_GUESTS = ["ghosts", "lights", "fish"];            // who may come in the quieter half of the calm views
const LOUD_GUESTS = ["birds", "whale", "fish"];               // and in the louder half
const LIGHTS = {lights: 1, birds: 0.75, fish: 0.45, whale: 0.3, ghosts: 0.15};        // how bright the northern lights are beside each guest
const WHALE_SPOTS = {bow: [-1, 7], wave: [-1, 9], chase: [1, -12]};        // the views that show a whole leap: on the camera's side of the ship (1) or not, and how far along
const BEAM_BEATS = 3;                // a beam burns for so long, after one beat in which the mouth heats up
const SHOT_BEATS = 8;
const HEAD = new THREE.Vector3(43, 0, -13);
const HEAD_HIGH = 8.5;
const HEAD_SIZE = 1.28;
const RISE_S = 2.9;                  // the beast needs from the start of a loud part until it stands there
const REACH = 25;                    // from an arm's foot to where it strikes the water
const FEET = [[34, -26, 0, -9], [35, 25, 0, 9], [12, -41, 5, -17], [14, 43, 6, 18], [-33, -22, -8, -5], [-34, 20, -8, 7], [-13, -42, -7, -18], [-12, 44, -7, 19]];   // of an arm: x, z, and what it aims at
const BEFORE_LENS = 3;               // the arm that would stand across the view of the whole fight
const STRIKE_ORDER = [0, 5, 1, 4, 3, 6, 2, 7];
const BROADSIDE_BEATS = 2;
const FISH = 12;                     // each with a frequency of its own, from the lowest sound to the highest
const LEAPERS = 4;                   // of them at most leap at the same beat
const UP = new THREE.Vector3(0, 1, 0);

export function buildKraken({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 52, glow: 0.55, glowRadius: 0.55, glowFrom: 0.8, tallWider: 1.4, contrast: 0.35});
  const {scene, camera} = stage;
  const pulseList = song.buildPulse();
  const spanList = song.findExtremeSpans().filter((span) => span.to - span.from > RISE_S + 3);
  const isLoud = (t) => spanList.some((span) => t > span.from - 0.3 && t < span.to + 1.5);
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.5;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  for (const span of spanList) {
    span.stands = findBeat(span.from + RISE_S);
    span.end = findBeat(span.to);
  }

  // 0. The views: another one every eight beats, on the beat. What happens in a fight is planned round them
  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  for (const span of spanList) startList.push(findBeat(span.from), findBeat(span.end + 3.2));
  startList.sort((one, two) => one - two);
  let calmBag = [];
  let wildBag = [];
  const shotList = startList.filter((t, number) => !spanList.some((span) => (t > span.end - 2 && t < findBeat(span.end + 3.2) - 0.01) || (t > findBeat(span.from) && t < span.from + 2.2)) && (!number || t - startList[number - 1] > 0.9 || spanList.some((span) => t === findBeat(span.from))))
    .map((t) => {
      const span = spanList.find((item) => t >= findBeat(item.from) - 0.01 && t < item.end - 0.5);
      if (!calmBag.length) calmBag = ["bow", "crew", "side", "chase", "flock", "high", "wave"].map((name) => [random(), name]).sort().map(([, name]) => name);
      if (!wildBag.length) wildBag = ["under", "grip", "face", "behind", "over", "top"];
      return {t, name: span ? (t < span.from + 0.8 ? "over" : wildBag.shift()) : calmBag.shift(), side: random() < 0.5 ? -1 : 1};
    });
  for (const span of spanList) {                                 // the last view of a fight shows the whole beast
    const last = shotList.findLast((shot) => shot.t < span.end - 1);
    if (last && last.t > span.stands && last.name !== "grip") last.name = "over";
  }
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // Who comes into each view: never all at once, and never the same guest twice in a row
  const calmList = shotList.filter((shot) => shot.name in {bow: 1, crew: 1, side: 1, chase: 1, flock: 1, high: 1, wave: 1});
  const byLoudness = [...calmList].sort((one, two) => song.read(song.intensity, one.t + 1) - song.read(song.intensity, two.t + 1));
  calmList.forEach((shot, number) => {
    const isQuiet = byLoudness.indexOf(shot) < byLoudness.length / 2;
    const wereGhosts = calmList.slice(Math.max(0, number - GHOST_REST), number).some((before) => before.guest === "ghosts");
    const guestList = (isQuiet ? QUIET_GUESTS : LOUD_GUESTS).filter((guest) => guest !== calmList[number - 1]?.guest && (guest !== "whale" || shot.name in WHALE_SPOTS) && (guest !== "ghosts" || !wereGhosts));
    if (shot.name === "flock") shot.guest = "birds";             // this view looks up to them
    else if (shot.name === "crew") shot.guest = "lights";        // and this one is the pirates' own
    else shot.guest = guestList[Math.floor(random() * guestList.length)];
  });
  for (const shot of shotList) if (!shot.guest) shot.guest = ["over", "behind", "top"].includes(shot.name) && random() < 0.5 ? "birds" : "beast";
  const beamList = [];
  for (const span of spanList) {
    const gripShot = shotList.find((shot) => shot.name === "grip" && shot.t > span.stands && shot.t < span.end);
    if (gripShot) span.grip = {from: gripShot.t - 1.2, to: Math.min(gripShot.t + 9, span.end - 0.4)};
    for (const shot of shotList) {                               // a beam on the third beat of the views that show the mouth
      if (!["face", "over", "under"].includes(shot.name) || shot.t < span.stands || shot.t > span.end) continue;
      const first = pulseList.findIndex((pulse) => pulse.t > shot.t + 0.05) + 1;
      const [heats, from, to] = [first - 1, first, first + BEAM_BEATS].map((number) => pulseList[number]?.t ?? Infinity);
      if (to < span.end - 0.3) beamList.push({heats, from, to, x: shot.name === "face" ? 15 : 11, zFrom: -44, zTo: shot.name === "face" ? -6 : 30});
    }
  }

  // How far the ship has come: slow in quiet parts, fast in loud ones, pushed on by each beat, held by the arm, and away after a fight
  const readHaste = (t) => {
    const beat = beatAt(t);
    let speed = mix(SLOW, FAST, clamp(song.read(song.intensity, t)) ** 1.3) + beat.power * Math.exp(-beat.age * 4) * 9;
    for (const span of spanList) {
      speed = mix(speed, 9, smooth(span.stands - 1.5, span.stands, t) * smooth(span.end + 1.4, span.end + 0.4, t));
      if (span.grip) speed *= 1 - 0.95 * smooth(span.grip.from, span.grip.from + 1, t) * smooth(span.grip.to + 0.5, span.grip.to, t);
      if (t > span.end + 0.5) speed += 26 * Math.exp(-(t - span.end - 0.5) * 0.45) * smooth(span.end + 0.5, span.end + 1.5, t);
    }
    return speed;
  };
  const wayList = [0];
  for (let step = 1; step <= song.seconds * STEPS + 2; step += 1) wayList.push(wayList.at(-1) + readHaste(step / STEPS) / STEPS);
  const wayAt = (t) => {
    const step = Math.min(Math.floor(t * STEPS), wayList.length - 2);
    return mix(wayList[step], wayList[step + 1], t * STEPS - step);
  };
  const whirlAt = (t) => spanList.reduce((most, span) => Math.max(most, smooth(span.from + 0.8, span.stands + 1.5, t) * smooth(span.end + 3.4, span.end + 0.3, t)), 0);
  const sinkAt = (t, x, z) => whirlAt(t) * HOLE.deep * Math.exp(-(x * x + z * z) / HOLE.wide ** 2);      // how deep the whirlpool is there

  // 1. Sea, sky, light
  const sea = buildSea();
  const rain = buildRain(random);
  scene.add(sea.group, rain);
  const mirror = new THREE.Scene();
  const mirrorSea = buildSea();
  mirrorSea.surface.visible = false;
  mirror.add(mirrorSea.group);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirror, 0, 1, 900).texture;
  scene.environmentIntensity = 0.9;
  const moonLight = new THREE.DirectionalLight(0xa9dcf0, 2.4);
  moonLight.position.copy(MOON).multiplyScalar(120).add(new THREE.Vector3(12, 0, 0));
  moonLight.target.position.set(12, 0, 0);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonLight.shadow.camera, {left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 260});
  moonLight.shadow.bias = -0.0008;
  moonLight.shadow.normalBias = 0.08;
  const fill = new THREE.HemisphereLight(0x5f8fa8, 0x0a1a1c, 0.7);
  const blaze = new THREE.PointLight(0xff8a35, 0, 120, 1.3);
  const flash = new THREE.DirectionalLight(0xcfe0ff, 0);
  flash.position.set(60, 90, 40);
  scene.add(moonLight, moonLight.target, fill, blaze, flash);

  const ship = buildGalleon(random);
  scene.add(ship.group);
  const pirates = buildPirates(POSTS, random);
  ship.group.add(pirates.group);
  const ghosts = buildGhosts(GHOSTS, random);
  const birds = buildBirds(BIRDS, random);
  scene.add(ghosts, birds);

  // 2. The beast
  const skin = buildSkin(random);
  const headSkin = buildSkin(random, {isHead: true});
  const head = buildHead(headSkin, skin);
  head.group.scale.setScalar(HEAD_SIZE);
  scene.add(head.group);
  const armList = FEET.map(([x, z, aimX, aimZ], number) => {
    const arm = buildArm(skin, {long: 41 + (number % 3) * 2, thick: 2.3});
    const far = Math.hypot(aimX - x, aimZ - z);
    scene.add(arm.group);
    return {...arm, x, z, toX: (aimX - x) / far, toZ: (aimZ - z) / far, hitList: [], phase: number * 2.1, late: (number % 4) * 0.22};
  });

  // The arm that grips the ship: out of the water, over the deck between two masts, round under the hull, over the deck again
  const gripArm = buildArm(skin, {long: 40, thick: 1.75});
  const gripPath = new THREE.CatmullRomCurve3([[-19, -9, -1], [-15.5, 1, -2], [-10, 7.2, -3.4], [-3, 6, -4.4], [3.4, 4.3, -4.5], [6, 0.4, -4.3], [3.6, -4.2, -4], [-3.4, -4.4, -3.6], [-6.1, 0.2, -3.2],
                                               [-3.6, 4.6, -2.9], [1.6, 5.4, -2.8], [5.2, 7.4, -3.2], [6.4, 11, -4.4]].map((spot) => new THREE.Vector3(...spot)), false, "centripetal");
  const gripSpots = gripPath.getSpacedPoints(160);
  ship.group.add(gripArm.group);

  // The beam: a white core in a cold glow, from the mouth to the water
  const buildBeamPart = (wide, colour, power) => {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(wide, wide * 0.7, 1, 28, 1, true).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: {now: {value: 0}, shine: {value: 0}, colour: {value: new THREE.Color(...colour)}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
      vertexShader: "varying vec2 vUv; varying vec3 vSide, vEye; void main() { vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSide = normalize(normalMatrix * vec3(normal.xy, 0.0)); vEye = normalize(-seen.xyz); gl_Position = projectionMatrix * seen; }",
      fragmentShader: `uniform float now, shine; uniform vec3 colour; varying vec2 vUv; varying vec3 vSide, vEye;
        void main() { float body = pow(abs(dot(normalize(vSide), vEye)), ${power.toFixed(1)}); float run = 0.75 + 0.25 * sin(vUv.y * 60.0 + now * 55.0 + sin(vUv.x * 12.566) * 3.0); gl_FragColor = vec4(colour * body * run * shine, 1.0); }`}));
    part.frustumCulled = false;
    part.renderOrder = 6;
    scene.add(part);
    return part;
  };
  const beamParts = [buildBeamPart(2.6, [0.1, 0.9, 0.8], 2.2), buildBeamPart(0.85, [2.4, 5, 4.6], 1)];

  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const sizes = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  // 3. What happens on which beat
  const [ringEvents, sparkEvents, waterEvents, fireEvents, debrisEvents, lightEvents, ballList] = Array.from({length: 7}, () => []);
  const addSplash = (t, x, z, size) => {
    const base = -sinkAt(t, x, z);
    ringEvents.push({t, x, z, power: size * 0.62});
    sparkEvents.push({t, x, y: base + 0.4, z, colour: "#a8ecff", count: Math.round(26 * size), speed: 6 + size * 3.4, life: 0.7 + size * 0.12, size: 0.35 + size * 0.07, lift: 1.7});
    for (let number = 0; number < 1 + size; number += 1) {
      const round = random() * Math.PI * 2;
      waterEvents.push({t: t + random() * 0.05, x: x + Math.cos(round) * size * 0.5, y: base + 0.3 + random() * size * 0.7, z: z + Math.sin(round) * size * 0.5, size: size * (0.5 + random() * 0.45),
                        life: 0.5 + random() * 0.3, seed: random(), move: [Math.cos(round) * size, 3 + size * (1.4 + random() * 1.6), Math.sin(round) * size]});
    }
  };
  const addFire = (t, x, y, z, size, count, spread) => {
    for (let number = 0; number < count; number += 1) {
      const way = [random() - 0.5, random() - 0.3, random() - 0.5].map((value) => value * spread);
      fireEvents.push({t: t + number * 0.018, x: x + way[0], y: y + way[1], z: z + way[2], size: size * (0.55 + random() * 0.7), life: 0.75 + random() * 0.5, seed: random()});
    }
    lightEvents.push({t, x, y, z, power: size});
  };

  // The dolphins: each listens to one frequency. On a beat those leap whose frequency is loud for its own measure, the louder the higher, and
  // they are back in the water on the next beat
  const fishList = Array.from({length: FISH}, (_, number) => {
    const band = number / (FISH - 1) * 0.9;
    const usual = pulseList.reduce((sum, pulse) => sum + song.bandAt(pulse.t + 0.04, band), 0) / pulseList.length;
    return {x: (number % 2 ? 1 : -1) * (8.5 + (number % 3) * 3.6 + random() * 2), z: -20 + number * 3.1 + random() * 2, band, usual, leapList: []};
  });
  pulseList.forEach((pulse, number) => {
    const next = pulseList[number + 1];
    if (!next || isLoud(pulse.t) || shotAt(pulse.t).guest !== "fish" || shotAt(next.t).guest !== "fish") return;
    const readyList = fishList.filter((fish) => !(fish.leapList.at(-1)?.to > pulse.t - 0.01))
      .map((fish) => ({fish, level: song.bandAt(pulse.t + 0.04, fish.band)}))
      .filter(({fish, level}) => level > 0.12 && level > fish.usual * 0.85)
      .sort((one, two) => two.level / (two.fish.usual + 0.1) - one.level / (one.fish.usual + 0.1)).slice(0, LEAPERS);
    for (const {fish, level} of readyList) {
      const high = 1.8 + 8.5 * clamp(level) ** 1.3;
      const long = 2.6 + high * 0.32;                              // half the way of the leap
      fish.leapList.push({from: pulse.t, to: next.t, high, long});
      sparkEvents.push({t: pulse.t, x: fish.x, y: 0.2, z: fish.z + long, colour: "#7fe8ff", count: Math.round(12 + high * 3), speed: 5 + high * 0.6, life: 0.5, size: 0.3, lift: 1.4});
      addSplash(next.t, fish.x, fish.z - long, 0.7 + high * 0.17);
    }
  });
  // A whale leaps over three beats of its view and comes down on the last one
  const whaleList = [];
  for (const shot of shotList) {
    if (shot.guest !== "whale") continue;
    const first = pulseList.findIndex((pulse) => pulse.t > shot.t + 0.4);
    const [from, to] = [pulseList[first]?.t, pulseList[first + 3]?.t];
    if (first < 0 || to === undefined || shotAt(to + 0.3) !== shot) { shot.guest = "lights"; continue; }        // no time for a leap
    const [half, along] = WHALE_SPOTS[shot.name];
    const whale = {from, to, x: half * shot.side * (21 + random() * 5), z: along + random() * 4};
    whaleList.push(whale);
    addSplash(from, whale.x, whale.z + 11, 3.5);
    for (const [late, ahead, size] of [[0, -11, 7], [0.05, -7, 5], [0.1, -15, 5]]) addSplash(to + late, whale.x, whale.z + ahead, size);
  }
  // Where the ship is fast, each beat throws water from its bow
  pulseList.forEach(({t, s}) => {
    const haste = readHaste(t) / FAST;
    if (haste < 0.42) return;
    for (const half of [-1, 1]) {
      sparkEvents.push({t, x: half * 2, y: 0.8, z: -12, colour: "#c4f2ff", count: Math.round(34 * haste * (0.5 + s)), speed: 8 + haste * 5, life: 0.8, size: 0.36, lift: 1.3});
      for (let puff = 0; puff < 3; puff += 1) waterEvents.push({t: t + puff * 0.04, x: half * (2 + puff * 0.7), y: 0.6, z: -12 + puff * 2.2, size: 1.3 + haste * 0.9, life: 0.6, seed: random(), move: [half * (5 + haste * 4), 5 + haste * 3, 7]});
    }
  });
  // The beam ploughs through the sea
  for (const beam of beamList) {
    for (let t = beam.from; t < beam.to; t += 0.05) {
      const z = mix(beam.zFrom, beam.zTo, (t - beam.from) / (beam.to - beam.from));
      const base = -sinkAt(t, beam.x, z);
      waterEvents.push({t, x: beam.x + random() - 0.5, y: base + 0.6, z, size: 2.6 + random() * 1.6, life: 0.75, seed: random(), move: [(random() - 0.5) * 5, 9 + random() * 7, (random() - 0.5) * 5]});
      sparkEvents.push({t, x: beam.x, y: base + 0.5, z, colour: "#7dffe6", count: 16, speed: 13, life: 0.7, size: 0.5, lift: 1.6});
    }
    for (let t = beam.from; t < beam.to; t += 0.24) ringEvents.push({t, x: beam.x, z: mix(beam.zFrom, beam.zTo, (t - beam.from) / (beam.to - beam.from)), power: 1.5});
  }
  const boltList = [];
  for (const span of spanList) {
    // The gripped ship creaks: wood breaks off it on every beat
    if (span.grip) {
      for (const {t, s} of pulseList) {
        if (t < span.grip.from + 0.9 || t > span.grip.to) continue;
        for (const x of [-4.4, 4.4]) sparkEvents.push({t, x, y: 3.6 - sinkAt(t, 0, 0), z: -4, colour: "#d99a55", count: Math.round(26 + 26 * s), speed: 9, life: 0.9, size: 0.42, lift: 1.2});
      }
    }
    addSplash(span.from + 0.5, HEAD.x, HEAD.z, 6);
    addSplash(span.from + 1.1, HEAD.x - 5, HEAD.z + 8, 5);
    addSplash(span.from + 1.7, HEAD.x - 6, HEAD.z - 9, 5);
    const numberList = pulseList.map((_, number) => number).filter((number) => pulseList[number].t >= span.stands - 0.02 && pulseList[number].t < span.end - 0.1);
    numberList.forEach((number, turn) => {
      const {t, s} = pulseList[number];
      const strikers = [STRIKE_ORDER[turn % 8], ...(turn % 4 === 3 ? [STRIKE_ORDER[(turn + 4) % 8]] : [])];
      for (const index of strikers) {
        const arm = armList[index];
        arm.hitList.push(t);
        addSplash(t, arm.x + arm.toX * REACH, arm.z + arm.toZ * REACH, 3.4 + s * 1.8);
        addSplash(t + 0.03, arm.x + arm.toX * REACH * 0.7, arm.z + arm.toZ * REACH * 0.7, 2.4);
      }
      if (number % 4 === 1) {
        const [x, z] = [HEAD.x + 60 + random() * 160, (random() - 0.5) * 340];
        const group = buildLightning(new THREE.Vector3(x, 190, z), new THREE.Vector3(x + 20 - random() * 40, -4, z + 20 - random() * 40), random);
        scene.add(group);
        boltList.push({t, group});
      }
      // The broadside goes off on one beat and hits on the next
      const next = pulseList[number + 1];
      if (turn % BROADSIDE_BEATS !== 0 || !next || next.t > span.end + 0.05) return;
      CANNONS.forEach(({x, y: own, z}, gun) => {
        const late = gun * 0.016;
        const y = own - sinkAt(t, 0, 0);
        fireEvents.push({t: t + late, x: x + 2.4, y: y + 0.1, z, size: 1.5, life: 0.34, seed: random(), move: [16, 1, 0]});
        fireEvents.push({t: t + late + 0.04, x: x + 3, y, z, size: 2.4, life: 1.5, seed: random(), cold: 1, move: [7, 1.4, 0]});
        sparkEvents.push({t: t + late, x: x + 2, y, z, colour: "#ffb14a", count: 16, speed: 15, life: 0.4, size: 0.4});
        const target = new THREE.Vector3(HEAD.x - 12.5, HEAD_HIGH + 9 + random() * 17, HEAD.z + (random() - 0.5) * 21);
        ballList.push({t: t + late, end: next.t, from: new THREE.Vector3(x + 1.4, y, z), target});
        if (gun % 2 === 0) addFire(next.t, target.x, target.y, target.z, 3.3 + s, 4, 3.4);
        sparkEvents.push({t: next.t, x: target.x, y: target.y, z: target.z, colour: "#ffa030", count: 40, speed: 17, life: 0.8, size: 0.6});
      });
      lightEvents.push({t, x: 11, y: 2.5 - sinkAt(t, 0, 0), z: -1, power: 1.7});
    });

    // The ship burns in the second half of the fight
    for (let t = mix(span.stands, span.end, 0.45); t < span.end + 2.5; t += 0.09) {
      const [x, z, y] = random() < 0.5 ? [1.6, 9.4, 5.4] : [-1.2, -4.4, 3];
      fireEvents.push({t, x: x + random() - 0.5, y: y - sinkAt(t, 0, 0), z: z + random() - 0.5, size: 0.8 + random() * 0.8, life: 0.8, seed: random(), move: [1.4, 4.5, 2.4]});
    }
    // The end of the beast: it is hit from inside, bursts, and the sea closes over it
    addFire(span.end, HEAD.x - 12, 22, HEAD.z, 34, 6, 12);
    for (const [late, size, count, spread] of [[0.06, 21, 16, 32], [0.3, 19, 15, 42], [0.62, 15, 14, 46], [0.95, 12, 12, 42], [1.3, 9, 10, 36]]) addFire(span.end + late, HEAD.x - 8, 20, HEAD.z, size, count, spread);
    for (let number = 0; number < 16; number += 1) {
      fireEvents.push({t: span.end + 0.35 + number * 0.06, x: HEAD.x - 6 + (random() - 0.5) * 26, y: 12 + random() * 22, z: HEAD.z + (random() - 0.5) * 30, size: 11 + random() * 7, life: 3.2, seed: random(), cold: 1, move: [2, 5, 1]});
    }
    for (const [tint, count, speed] of [["#ffd27a", 1200, 52], ["#ff4a1c", 900, 34], ["#8ff4ff", 500, 66]]) sparkEvents.push({t: span.end, x: HEAD.x - 3, y: 12, z: HEAD.z, colour: tint, count, speed, life: 2.2, size: 1.3});
    debrisEvents.push({t: span.end, x: HEAD.x - 3, y: 16, z: HEAD.z, count: 420, size: 1.9, whole: true});
    for (const late of [0.05, 0.9, 1.5]) addSplash(span.end + late, HEAD.x - late * 6, HEAD.z + late * 5, 8);
  }
  ringEvents.sort((one, two) => one.t - two.t);
  const sparks = buildSparks(sparkEvents, random, {drag: 1.3, fall: 17});
  const spray = buildFireballs(waterEvents, {most: 90, heat: [[0.1, 0.19, 0.22], [0.26, 0.42, 0.46], [0.62, 0.86, 0.9]], clear: 27, mist: [0.12, 0.2, 0.23]});
  const fire = buildFireballs(fireEvents, {most: 110, clear: 4});
  const chunk = new THREE.IcosahedronGeometry(0.75, 2);          // torn flesh: lumps, no two sides the same
  const chunkSpots = chunk.attributes.position;
  for (let index = 0; index < chunkSpots.count; index += 1) {
    place.fromBufferAttribute(chunkSpots, index);
    const lump = 1 + 0.32 * Math.sin(place.x * 5 + 1) * Math.sin(place.y * 6) + 0.2 * Math.sin(place.z * 8 + place.x * 3);
    chunkSpots.setXYZ(index, place.x * lump * 1.35, place.y * lump * 0.75, place.z * lump);
  }
  chunk.computeVertexNormals();
  const debris = buildDebris(debrisEvents, random, [0x8a1a2a, 0xc98474, 0x4d1322, 0xff5a20],
                             {isMetal: true, piece: chunk, skin: new THREE.MeshPhysicalMaterial({roughness: 0.3, clearcoat: 1, emissive: 0x3a0806})});
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.3, 0.35)}), CANNONS.length * 2);
  balls.frustumCulled = false;
  scene.add(sparks, spray, fire, debris, balls);

  // 4. The dolphins' bodies
  // Dark back, pale belly, and a line of light between them. The middle of the picture is the back
  const paintHide = (back, belly, line, grooves) => {
    const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 256});
    const pen = canvas.getContext("2d");
    const across = pen.createLinearGradient(0, 0, 512, 0);
    for (const [at, tint] of [[0, belly], [0.2, belly], [0.28, line], [0.34, back], [0.66, back], [0.72, line], [0.8, belly], [1, belly]]) across.addColorStop(at, tint);
    pen.fillStyle = across;
    pen.fillRect(0, 0, 512, 256);
    pen.fillStyle = "rgba(10,20,30,0.55)";
    for (let x = 6; x < grooves; x += 11) for (const at of [x, 512 - x]) pen.fillRect(at, 0, 3, 150);
    for (let number = 0; number < 240; number += 1) {
      pen.fillStyle = random() < 0.5 ? "rgba(0,8,16,0.18)" : "rgba(190,225,235,0.1)";
      pen.fillRect(random() * 512, random() * 256, 2 + random() * 9, 2 + random() * 22);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const buildHide = (hide, glow) => new THREE.MeshPhysicalMaterial({map: hide, roughness: 0.2, clearcoat: 1, emissive: glow, emissiveMap: hide, emissiveIntensity: 0.3, side: THREE.DoubleSide});
  const fishSkin = buildHide(paintHide("#12303f", "#a9c6cc", "#2fd6e6", 0), 0x3fb8d0);
  const whaleSkin = buildHide(paintHide("#0d1c28", "#b9c8c6", "#1f7f96", 118), 0x3a8fa6);
  const bodyLine = [[0, -2.1], [0.1, -1.9], [0.16, -1.55], [0.36, -1.25], [0.5, -0.6], [0.52, 0], [0.42, 0.7], [0.22, 1.4], [0.1, 1.9], [0, 2]].map(([wide, long]) => new THREE.Vector2(wide, long));
  const bodyShape = new THREE.LatheGeometry(new THREE.SplineCurve(bodyLine).getPoints(30), 20).rotateX(Math.PI / 2);
  const finShape = new THREE.ConeGeometry(0.34, 0.85, 12).scale(0.18, 1, 1).rotateX(0.6).translate(0, 0.72, 0.15);
  const tailShape = new THREE.ConeGeometry(0.75, 0.75, 3).rotateX(-Math.PI / 2).scale(1, 0.12, 1).translate(0, 0, 2.15);
  const fishParts = [bodyShape, finShape, tailShape].map((shape) => {
    const mesh = new THREE.InstancedMesh(shape, fishSkin, FISH);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  });
  const whaleLine = [[0, -11], [1.1, -10.4], [1.9, -8.6], [2.5, -5.5], [2.6, -2], [2.2, 2], [1.4, 6], [0.7, 9], [0.35, 11]].map(([wide, long]) => new THREE.Vector2(wide, long));
  const whale = new THREE.Group();
  const flukes = new THREE.Shape([[0, -0.6], [1.4, -0.9], [3.6, 0.4], [4.2, 1.7], [2.2, 0.9], [0, 1.1], [-2.2, 0.9], [-4.2, 1.7], [-3.6, 0.4], [-1.4, -0.9]].map(([x, z]) => new THREE.Vector2(x, z)));
  const flipper = new THREE.Shape([[0, -0.9], [2.4, -0.5], [5.2, 1.1], [5.6, 2.1], [3.4, 1.4], [0, 0.9]].map(([x, z]) => new THREE.Vector2(x, z)));
  const thin = {depth: 0.18, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2};
  const darkHide = new THREE.MeshPhysicalMaterial({color: 0x12222e, roughness: 0.2, clearcoat: 1, emissive: 0x0a2a36, emissiveIntensity: 0.5, side: THREE.DoubleSide});
  whale.add(new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(whaleLine).getPoints(50), 36).rotateX(Math.PI / 2), whaleSkin),
            new THREE.Mesh(new THREE.ExtrudeGeometry(flukes, thin).rotateX(Math.PI / 2).translate(0, 0, 11), darkHide), new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.5, 12).scale(0.25, 1, 1).rotateX(0.7).translate(0, 2.2, 3.4), darkHide));
  for (const half of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(flipper, thin).rotateX(Math.PI / 2), darkHide);
    fin.position.set(half * 2, -0.9, -5.2);
    fin.rotation.set(0, 0, half < 0 ? Math.PI + 0.35 : -0.35);
    whale.add(fin);
  }
  whale.traverse((part) => { part.castShadow = true; });
  scene.add(whale);

  // 5. The camera
  const eye = camera.position;
  const look = new THREE.Vector3();
  const VIEWS = {
    bow: (away, side) => { eye.set(side * (13 - away * 0.9), 4.4 + away * 0.3, -31 + away); look.set(0, 6.4, -2); },
    side: (away, side) => { eye.set(side * 27, 4.2, 9 - away * 3.6); look.set(0, 7.2, -1 - away * 0.8); },
    chase: (away, side) => { eye.set(side * (9 - away * 1.2), 10.5, 33 - away * 0.8); look.set(0, 6.4, -9); },
    high: (away, side) => { eye.set(side * (29 - away * 1.6), 27 + away, 25 - away * 1.5); look.set(0, 1.5, -3); },
    wave: (away, side) => { eye.set(side * (17 - away), 2, -20 + away * 3); look.set(0, 8.5, -1); },
    crew: (away, side) => { eye.set(side * (9.5 - away * 0.3), 6.2, 7.5 - away * 1.3); look.set(0, 3.3, 1.5 - away * 1.3); },
    flock: (away, side) => { eye.set(side * (19 - away * 0.8), 3.4, 24 - away * 0.8); look.set(0, 15.5, -5); },
    over: (away) => { eye.set(-28 + away * 0.6, 14 + away * 0.25, 45 - away * 0.9); look.set(18, 14, -9); },
    under: (away) => { eye.set(-6 + away * 0.7, 9, -40 + away * 0.9); look.set(24, 13.5, -8); },
    grip: (away) => { eye.set(-23 + away * 0.5, 11, -17 + away * 1.1); look.set(9, 9.5, -5); },
    behind: (away) => { eye.set(68 - away, 53, 29 - away * 2); look.set(9, 5, -5); },
    face: (away) => { eye.set(9 + away * 0.9, 9, 10 - away * 1.2); look.set(HEAD.x - 6, 17, HEAD.z); },
    top: (away) => { eye.set(-9 + away * 1.5, 55 - away * 1.2, 27); look.set(13, 0, -3); },
  };

  const firePaint = new THREE.Vector3();
  const fireSpot = new THREE.Vector3(0, 6, 3);
  const flockSpot = new THREE.Vector3();

  const gripAt = (t) => spanList.reduce((most, {grip}) => Math.max(most, grip ? smooth(grip.from, grip.from + 1.5, t) * smooth(grip.to + 0.7, grip.to, t) : 0), 0);
  const readGrip = (grow, now) => (share, into) => {
    const spot = clamp(share * grow) * 160;
    const one = Math.min(159, Math.floor(spot));
    into.lerpVectors(gripSpots[one], gripSpots[one + 1], spot - one);
    const loose = smooth(0.82, 1, share);                          // the tip waves
    return into.set(into.x + loose * Math.sin(now * 3.1) * 1.2, into.y + loose * Math.sin(now * 2.3 + 1) * 0.9, into.z + loose * Math.cos(now * 2.7) * 1.3);
  };
  const readInside = (spot, into) => into.set(-spot.x, 0.4 - spot.y, 0.001);

  function drawShip(t, beat, beatNow, haste) {
    const grip = gripAt(t);
    gripArm.group.visible = grip > 0.01;
    if (gripArm.group.visible) gripArm.follow(readGrip(Math.max(0.05, grip), t), readInside, 1 + beat * 0.13);
    pirates.show(t, beatNow);
    const [front, rear, left, right] = [sea.highAt(0, -11), sea.highAt(0, 11), sea.highAt(-4, 0), sea.highAt(4, 0)];
    ship.group.position.set(0, (front + rear + left + right) / 4 - 0.35 - grip * (0.5 + beat * 0.5), -haste * beat * 0.7);
    ship.group.rotation.set(clamp((front - rear) / 22, -0.24, 0.24) * 0.85 + haste * 0.045, 0.03 * Math.sin(t * 0.4) + grip * 0.12 * Math.sin(t * 1.7),
                            clamp((right - left) / 8, -0.4, 0.4) * 0.5 + 0.03 * Math.sin(t * 0.9) + grip * (0.13 + beat * 0.11), "YXZ");
    ship.show(t, beat);
  }

  function drawWhale(t, beat) {
    const leap = whaleList.find((item) => t > item.from - 0.3 && t < item.to + 0.7);
    whale.visible = Boolean(leap);
    if (!leap) return;
    const share = (t - leap.from) / (leap.to - leap.from);
    whale.position.set(leap.x, 38 * share * (1 - share) - 3 - Math.max(0, share - 1) * 20, leap.z + 13 - share * 26);
    whale.rotation.set(Math.atan2(38 * (1 - 2 * share), 26) * 0.9, 0, (leap.x < 0 ? -1 : 1) * share * 1.5, "YXZ");
    whaleSkin.emissiveIntensity = 0.3 + beat * 0.5;
  }

  // The beam from the mouth to the water; gives the place it burns now, or null
  function drawBeam(t) {
    const beam = beamList.find((item) => t >= item.from && t < item.to + 0.12);
    for (const part of beamParts) part.visible = Boolean(beam);
    if (!beam) return null;
    const share = clamp((t - beam.from) / (beam.to - beam.from));
    const z = mix(beam.zFrom, beam.zTo, share);
    const from = head.group.localToWorld(place.copy(MOUTH).setX(MOUTH.x + 2)).clone();
    const to = new THREE.Vector3(beam.x, sea.highAt(beam.x, z) - 1, z);
    beamParts.forEach((part, number) => {
      part.position.lerpVectors(from, to, 0.5);
      part.lookAt(to);
      const wide = (1 + 0.16 * Math.sin(t * 71 + number)) * smooth(beam.from - 0.02, beam.from + 0.07, t);
      part.scale.set(wide, wide, from.distanceTo(to));
      part.material.uniforms.now.value = t;
      part.material.uniforms.shine.value = smooth(beam.to + 0.12, beam.to, t);
    });
    return to;
  }

  function drawFish(t, beat) {
    fishSkin.emissiveIntensity = 0.25 + beat * 1.1;
    const isGone = isLoud(t) || shotAt(t).guest !== "fish";
    fishList.forEach((fish, index) => {
      // Out of the water on one beat, back in it on the next; a little before and after that it is still seen in the water
      const leap = isGone ? null : fish.leapList.find(({from, to}) => t > from - (to - from) * 0.12 && t < to + (to - from) * 0.16);
      if (!leap) { for (const part of fishParts) part.setMatrixAt(index, hidden); return; }
      const share = (t - leap.from) / (leap.to - leap.from);
      const along = (share - 0.5) * 2 * leap.long;
      euler.set(Math.atan2(4 * leap.high * (1 - 2 * share), 2 * leap.long), 0, 0);
      matrix.compose(place.set(fish.x, sea.highAt(fish.x, fish.z - along) * 0.8 - 0.3 + 4 * leap.high * share * (1 - share), fish.z - along), quaternion.setFromEuler(euler), sizes.setScalar(1.35));
      const isAtCamera = place.distanceTo(eye) < 8;
      for (const part of fishParts) part.setMatrixAt(index, isAtCamera ? hidden : matrix);
    });
    for (const part of fishParts) part.instanceMatrix.needsUpdate = true;
  }

  function drawBeast(t, beat) {
    const span = spanList.find((item) => t >= item.from - 0.1 && t < item.end + 4);
    head.group.visible = Boolean(span);
    const view = shotAt(t).name;
    armList.forEach((arm, number) => { arm.group.visible = Boolean(span) && !(view === "over" && number === BEFORE_LENS); });
    if (!span) return;
    const since = t - span.end;
    const up = smooth(span.from, span.stands, t);
    const down = since > 0 ? smooth(0.1, 3.2, since) : 0;
    headSkin.emissiveIntensity = skin.emissiveIntensity = 0.35 + beat * 1.5 + smooth(-1.2, 0, since) * (1 - down) * 4;
    head.group.visible = since < 0.3;                              // the fire hides it then, and it is gone when the fire is
    head.group.position.set(HEAD.x - beat * 1.1 + down * 4, mix(-52, HEAD_HIGH, up) + Math.sin(t * 1.2) * 0.7 - down * 42, HEAD.z);
    head.group.rotation.set(Math.sin(t * 0.8) * 0.05 + down * 0.5, Math.sin(t * 0.5) * 0.12, beat * 0.08 - down * 0.7);
    head.group.updateMatrixWorld();
    const heat = beamList.reduce((most, beam) => Math.max(most, smooth(beam.heats, beam.from, t) * smooth(beam.to + 0.4, beam.to, t)), 0);
    head.show(t, {beat, rage: up, open: Math.max(0.12 + beat * 0.75, heat), heat});
    for (const arm of armList) {
      const own = smooth(span.from + arm.late, span.stands - 0.25 + arm.late * 0.4, t);
      const strike = readStrike(t, arm.hitList, 0.4);
      const flail = since > 0 ? Math.sin(since * 7 + arm.phase) * 0.7 * (1 - down) : 0;
      arm.pose({x: arm.x, y: mix(-50, -5, own) - down * 48 - strike * 3, z: arm.z, toX: arm.toX, toZ: arm.toZ, bend: mix(-0.35 + 0.22 * Math.sin(t * 1.1 + arm.phase) - beat * 0.12, 2.72, strike) + flail,
                sway: 0.45 * (1 - strike), now: t + arm.phase, curl: mix(-1.5 + Math.sin(t * 1.6 + arm.phase) * 0.5, 0, strike)});
    }
  }

  function placeCamera(t, beat, storm, haste) {
    const shot = shotAt(t);
    camera.up.copy(UP);
    camera.fov = 52 * (1 - 0.045 * beat * (1 + storm * 0.6)) + haste * 5;       // the faster the ship, the wider the view
    VIEWS[shot.name](t - shot.t, shot.side);
    const sunk = whirlAt(t) * HOLE.deep;                          // the ship lies deep in the whirlpool, and the look follows it
    eye.y -= sunk * (shot.name === "grip" ? 0.7 : 0.15);
    look.y -= sunk * (shot.name === "face" ? 0 : 0.6);
    eye.y = Math.max(eye.y, sea.highAt(eye.x, eye.z) + 1.5);
    let shake = storm * (0.05 + beat * 0.28);
    for (const span of spanList) if (t > span.end) shake += Math.exp(-(t - span.end) * 1.8) * 1.6;
    eye.x += Math.sin(t * 43) * shake * 0.45;
    eye.y += Math.sin(t * 57 + 1) * shake * 0.45;
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.9) * 0.018 * (1 + storm * 1.6));
  }

  return {draw(t, now) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const storm = spanList.reduce((most, span) => Math.max(most, smooth(span.from - 0.8, span.from + 1.6, t) * smooth(span.end + 4.5, span.end + 1, t)), 0);
    const bolt = boltList.reduce((most, item) => {
      const age = t - item.t;
      item.group.visible = age >= 0 && age < 0.3 && !(age > 0.09 && age < 0.14);
      return Math.max(most, age >= 0 ? Math.exp(-age * 7) : 0);
    }, 0);

    // 1. The light of fire: the strongest explosion of this moment, or else the ship's lamps
    let strongest = 0;
    fireSpot.set(0, 6, 3);
    for (const event of lightEvents) {
      const age = t - event.t;
      if (age < 0 || age > 1.6) continue;
      const power = event.power * Math.exp(-age * 4.2);
      if (power <= strongest) continue;
      strongest = power;
      fireSpot.set(event.x - 3, event.y, event.z);
    }
    firePaint.set(1, 0.44, 0.13).multiplyScalar(Math.max(strongest * 0.42, 0.3 + beat * 0.45));
    const beam = beamList.find((item) => t >= item.from && t < item.to);
    if (beam) {                                                    // a beam outshines every fire
      fireSpot.set(beam.x, 3, mix(beam.zFrom, beam.zTo, (t - beam.from) / (beam.to - beam.from)));
      firePaint.set(0.12, 1.1, 0.95).multiplyScalar(1.3);
    }
    blaze.color.set(beam ? 0x5affe0 : 0xff8a35);
    blaze.position.copy(fireSpot);
    blaze.intensity = beam ? 320 : strongest * 130;
    flash.intensity = bolt * 3.2;

    // 2. The sea first: the ship, the dolphins and the camera ask it how high it is
    const haste = clamp(readHaste(t) / FAST);
    const shot = shotAt(t);
    sea.show(t, {way: wayAt(t), haste, whirl: whirlAt(t), aurora: (LIGHTS[shot.guest] ?? 1) * (1 - storm) * smooth(0, 1.5, t), sea: 0.62 + now.intensity * 0.5 + storm * 0.65, storm, bolt, bands: (share) => song.bandAt(t, share), beatAge: beatNow.age, beatPower: beatNow.power,
                 danger: storm, ringEvents, fireSpot, firePaint});
    drawShip(t, beat, beatNow, haste);
    drawBeast(t, beat);
    drawBeam(t);
    drawWhale(t, beat);
    placeCamera(t, beat, storm, haste);
    drawFish(t, beat);
    ghosts.show(t, {beat, number: beatNow.number, share: beatNow.share, seen: shot.guest === "ghosts" ? smooth(shot.t - 1.4, shot.t + 1.8, t) : 0, eye, highAt: sea.highAt});        // they rise as their view begins
    birds.show(t, {share: beatNow.share, power: beatNow.power, middle: flockSpot.set(storm * 16, storm * 6, -storm * 5), wide: 1 + storm * 0.5, amount: shot.guest === "birds" ? 0.75 + storm * 0.25 : 0, eye});
    sea.dome.position.copy(camera.position);
    rain.show(t, storm, bolt);

    // 3. What flies
    const flying = ballList.filter((ball) => t >= ball.t && t < ball.end).slice(-balls.count);
    for (let index = 0; index < balls.count; index += 1) {
      const ball = flying[index];
      if (!ball) { balls.setMatrixAt(index, hidden); continue; }
      const share = (t - ball.t) / (ball.end - ball.t);
      place.copy(ball.from).lerp(ball.target, share);
      place.y += 4 * share * (1 - share) * 3.5;
      balls.setMatrixAt(index, matrix.makeTranslation(place.x, place.y, place.z));
    }
    balls.instanceMatrix.needsUpdate = true;
    sparks.show(t);
    spray.show(t, camera);
    fire.show(t, camera);
    debris.show(t, camera);
    moonLight.intensity = mix(2.4, 0.9, storm);
    fill.intensity = mix(0.7, 0.5, storm) + bolt * 1.2;
    stage.render(t, storm * beat * 0.35 + spanList.reduce((most, span) => Math.max(most, t >= span.end ? Math.exp(-(t - span.end) * 3) : 0), 0));
  }};
}
