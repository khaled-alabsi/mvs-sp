// A world torn in two, and two winged giants that fight across the tear: the same being twice, one of cold light and one of embers
// (kit/twins-giant.js). The tear is pushed from side to side by their blows. On each strike their swords cross, their wings meet or a wall of
// light runs over the ground. In calm parts they stand with their swords down, walk round each other or fly side by side. Two rows of pillars
// along the tear and the feathers of their wings are the equalizer. In the loudest parts one of these happens, picked at random: the two crash
// into one giant of both halves, or a wave of water and lava as high as a mountain carries their fight on its crest; a short loud part takes
// the fight into the sky. Every movement starts or ends on a beat of `song.buildPulse()`.
import * as THREE from "three";
import {buildFireballs} from "../kit/arsenal.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {buildBolts, buildClouds, buildFalling, buildMotes, buildShell, buildWave, addSpray, planSpray} from "../kit/twins-fx.js";
import {buildGiant, buildKind, HIP_HIGH} from "../kit/twins-giant.js";
import {buildFlock, buildFlower, buildGround, buildMountains, buildNamedStone, buildPillars, buildRubble, buildSky, readEdge, RINGS} from "../kit/twins-world.js";

const UP = new THREE.Vector3(0, 1, 0);
const SHOULDER_HIGH = HIP_HIGH + 0.55 + 2.05 + 3.15;
const TURN = 0.62;                    // how far each giant is turned from its opponent towards the camera
const MERGED_SIZE = 1.75;
const WAVE_HIGH = 15;
const GUESTS = ["feathers", "birds", "rocks"];
const PLACE_OF_VIEW = {wide: "far", top: "far", epic: "far", overL: "mid", overE: "mid", chest: "mid", side: "mid", flight: "mid", feet: "near", blade: "near", flower: "near", stone: "near"};
const DUEL_VIEWS = ["wide", "feet", "overL", "epic", "blade", "flight", "overE", "side", "top"];
const CALM_VIEWS = ["wide", "chest", "flower", "flight", "stone", "epic", "side", "overL"];
const MERGED_VIEWS = ["mergedLow", "mergedFar", "mergedFace", "mergedRound", "mergedHigh"];
const TIDE_VIEWS = ["tideFront", "tideCrest", "tideSide", "tideLow", "tideHigh"];
const SKY_VIEWS = ["skyRound", "skyBelow", "skyNear"];

export function buildTwins({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 50, glow: 0.24, glowRadius: 0.45, glowFrom: 1.05, contrast: 0.45, tallWider: 1.45});
  const {scene, camera, isTall} = stage;

  // ---- 1. The beat, the parts and what happens in the loud ones ----
  const pulseList = song.buildPulse();
  const findPulse = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.45;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const levelAt = (t) => song.parts.findLast((part) => part.t <= t + 0.01)?.level ?? 0;
  const spanList = song.findExtremeSpans().map(({from, to}) => ({from: findPulse(from), to: to >= song.seconds - 0.5 ? song.seconds : findPulse(to)}));
  const bigList = random() < 0.5 ? ["merge", "tide"] : ["tide", "merge"];
  let bigCount = 0;
  for (const span of spanList) {
    if (span.to - span.from >= 14) span.kind = bigList[bigCount++ % 2];
    else span.kind = span.to >= song.seconds - 0.5 ? "final" : "sky";
    if (span.kind === "merge") {
      span.crash = findPulse(span.from + 3);
      span.split = findPulse(span.to - 2.8);
    }
  }
  const findSpan = (t, kind) => spanList.find((span) => t >= span.from && t < span.to && (!kind || span.kind === kind));

  // the calm parts, one after another: they stand, walk round each other, or fly side by side
  const calmList = [];
  song.parts.forEach((part, place) => {
    const to = song.parts[place + 1]?.t ?? song.seconds;
    if (part.level >= 0.3 || spanList.some((span) => part.t >= span.from - 0.5 && part.t < span.to - 0.5)) return;
    if (calmList.at(-1)?.to === part.t) calmList.at(-1).to = to;
    else calmList.push({from: part.t, to});
  });
  const CALM_WAYS = ["stand", "walk", "fly", "stand"];
  calmList.forEach((part, number) => { part.way = number === 0 ? "stand" : CALM_WAYS[number % CALM_WAYS.length]; });
  const findCalm = (t) => calmList.find((part) => t >= part.from && t < part.to);

  // ---- 2. The strikes ----
  const strikeList = [];
  pulseList.forEach(({t, s}, number) => {
    const span = findSpan(t);
    const level = levelAt(t);
    let every = level >= 0.42 ? 2 : level >= 0.3 ? 4 : 0;
    if (span) every = 2;
    if (span?.kind === "merge" && (t < span.crash + 1.5 || t > span.split - 0.6) ) every = t > span.split + 1.4 ? 2 : 0;
    if (span?.kind === "tide" && (t < span.from + 4.4 || t > span.to - 2.4)) every = 0;
    if (span?.kind === "sky" && t < span.from + 1) every = 0;
    if (span?.kind === "final" && t > song.seconds - 2.6) every = 0;
    if (!every || number % every || findCalm(t)) return;
    const roll = random();
    strikeList.push({t, power: clamp(0.45 + level * 0.6 + s * 0.2 + (span ? 0.25 : 0)), kind: roll < 0.56 ? "sword" : roll < 0.77 ? "wing" : "wave", seed: random()});
  });

  // the tear: pushed to one side by one blow and back by the next
  const pushList = strikeList.map(({t, power}, number) => ({t, x: (number % 2 ? 1 : -1) * (0.7 + power * 2.3 * (0.6 + random() * 0.6))}));
  const edgeAt = (t) => {
    const number = pushList.findLastIndex((push) => push.t <= t);
    const now = pushList[number];
    const before = pushList[number - 1]?.x ?? 0;
    const rest = now ? smooth(now.t + 2.4, now.t + 5, t) : 1;       // without blows it goes back to the middle
    const pushed = now ? mix(before, now.x, smooth(now.t - 0.04, now.t + 0.3, t)) * (1 - rest) : 0;
    return pushed + Math.sin(t * 0.47) * 1.1;
  };
  const gap = isTall ? 6.4 : 7.6;

  // ---- 3. Where everyone is at a moment ----
  const strikeAt = (t) => {
    let near = null;
    for (const strike of strikeList) {
      if (strike.t > t + 0.7) break;
      if (strike.t > t - 0.7 && (!near || Math.abs(strike.t - t) < Math.abs(near.t - t))) near = strike;
    }
    if (!near) return {wind: 0, hit: 0, kind: null, strike: null};
    const age = t - near.t;
    return {wind: smooth(-0.62, -0.24, age) * (1 - smooth(-0.15, -0.01, age)), hit: smooth(-0.15, -0.01, age) * (1 - smooth(0.16, 0.6, age)), kind: near.kind, strike: near};
  };
  const waveAt = (t) => {
    const span = spanList.find((item) => item.kind === "tide" && t > item.from - 0.3 && t < item.to + 0.1);
    if (!span) return {high: 0, z: -250, span: null};
    const come = smooth(span.from - 0.3, span.from + 4.4, t);
    const gone = smooth(span.to - 2.6, span.to, t);
    return {high: WAVE_HIGH * smooth(span.from - 0.3, span.from + 2, t) * (1 - gone), z: mix(-210, -13, 1 - (1 - come) ** 2) + gone * 34, span};
  };

  const stateList = [0, 1].map(() => ({spot: new THREE.Vector3(), yaw: 0, feet: [new THREE.Vector3(), new THREE.Vector3()], hasFeet: true, hands: [0, 1].map(() => ({at: new THREE.Vector3(), way: new THREE.Vector3()})),
                                       wing: {spread: 0.8, raise: 0, sweep: 0.4, curl: 1.5, size: 1}, lean: 0, twist: 0, nod: 0, turn: 0, seen: true}));
  const merged = {spot: new THREE.Vector3(), yaw: 0, hands: [0, 1].map(() => ({at: new THREE.Vector3(), way: new THREE.Vector3()})), feet: [new THREE.Vector3(), new THREE.Vector3()],
                  wing: {spread: 1, raise: 0.4, sweep: 0.15, curl: 1.2, size: 1.3}, seen: false, lean: 0};
  const clash = new THREE.Vector3();
  const [f, r, shoulder, other, mixed] = Array.from({length: 5}, () => new THREE.Vector3());

  const place = (t) => {
    const x = edgeAt(t);
    const beat = beatAt(t);
    const bump = beat.power * Math.exp(-beat.age * 7);
    const calm = findCalm(t);
    const span = findSpan(t);
    const wave = waveAt(t);
    const blow = strikeAt(t);
    const stand = calm ? smooth(calm.from, calm.from + 1.6, t) * smooth(calm.to, calm.to - 1.4, t) : 0;
    const calmStand = calm?.way === "stand" || calm?.way === "walk" ? stand : 0;
    const calmFly = calm?.way === "fly" ? stand : 0;
    const walk = calm?.way === "walk" ? stand : 0;
    const finish = smooth(song.seconds - 3.4, song.seconds - 1.8, t);
    merged.seen = false;
    clash.set(x, 15.2, 1.2);
    for (const [index, state] of stateList.entries()) {
      const half = index ? 1 : -1;
      const swordSide = index ? 1 : 0;                     // the hand that holds the sword: of each the one the camera sees
      const armSign = index ? 1 : -1;
      let px = x + half * gap;
      let py = 0;
      let pz = 0;
      let yaw = -half * (Math.PI / 2 - TURN);
      let air = 0;
      // walking round each other
      pz += half * walk * 5.5 * Math.sin((t - (calm?.from ?? 0)) * 0.5);
      px += half * walk * (Math.cos((t - (calm?.from ?? 0)) * 0.5) - 1) * 1.2;
      // side by side in the air, faces to the camera
      py += calmFly * (6 + Math.sin(t * 1.3 + index) * 0.8);
      yaw = mix(yaw, -half * 0.42, calmFly);
      air = calmFly;
      state.seen = true;

      if (span?.kind === "merge") {
        if (t < span.crash) {                              // they run at each other
          const rush = smooth(span.from, span.crash, t) ** 2.4;
          px = x + half * mix(gap, 1.2, rush);
          py += Math.sin(rush * Math.PI * 0.9) * 4 + rush * 3;
          air = rush;
        } else if (t < span.split) {
          state.seen = false;
        } else {                                           // and they are thrown apart again
          const out = smooth(span.split, span.split + 1.7, t);
          px = x + half * mix(1, gap, 1 - (1 - out) ** 3);
          py += 9 * (1 - out) ** 1.5 * smooth(span.split, span.split + 0.25, t) + 3 * (1 - out);
          air = 1 - smooth(0.65, 1, out);
        }
      }
      if (wave.span) {
        const up = smooth(wave.span.from + 1.8, wave.span.from + 4.4, t) * (1 - smooth(wave.span.to - 2.4, wave.span.to - 0.1, t));
        py = mix(py, wave.high * 0.95, up) + Math.sin(up * Math.PI) * 7;
        pz = mix(pz, wave.z - 0.5, up);
        air = Math.max(air, Math.sin(up * Math.PI));
        clash.set(x, wave.high * 0.95 * up + 15.2, pz + 1.2);
      }
      if (span?.kind === "sky") {                          // round each other high up
        const up = smooth(span.from - 0.1, span.from + 1.3, t) * (1 - smooth(span.to - 1.3, span.to - 0.05, t));
        const round = Math.PI * smooth(span.from, span.to, t) * 4;
        px = mix(px, x + half * Math.cos(round) * gap, up);
        py += up * 24;
        pz = mix(pz, half * Math.sin(round) * gap, up);
        const facing = Math.atan2(-half * Math.cos(round), -half * Math.sin(round));
        const turned = facing - yaw;
        yaw += Math.atan2(Math.sin(turned), Math.cos(turned)) * up * 0.85;
        air = up;
        clash.set(x, py + 15.2, 0.6);
      }
      // lunge on the blow, back after it
      px -= half * (blow.hit * 1.5 - blow.wind * 0.9) * (state.seen ? 1 : 0);
      if (air < 0.5) py += blow.hit * 0.25;
      state.spot.set(px, py - bump * 0.2 * (1 - air), pz);
      state.yaw = yaw;
      f.set(Math.sin(yaw), 0, Math.cos(yaw));
      r.set(Math.cos(yaw), 0, -Math.sin(yaw));

      // the hands
      shoulder.copy(state.spot).addScaledVector(r, armSign * 3.0).addScaledVector(UP, SHOULDER_HIGH - 0.6 * (blow.hit + blow.wind));
      const hand = state.hands[swordSide];
      const rest = Math.max(calmStand, finish);
      // guard, raised, struck
      const sway = Math.sin(t * 1.3 + index * 2) * 0.4;
      hand.at.copy(shoulder).addScaledVector(f, 4.2).addScaledVector(UP, -3.4 + sway * 0.5 + bump * 0.5).addScaledVector(r, armSign * 0.9);
      hand.way.copy(f).multiplyScalar(0.55).addScaledVector(UP, 0.85).addScaledVector(r, armSign * 0.08).normalize();
      const swordBlow = blow.kind === "sword" ? 1 : blow.kind === "wing" ? 0.45 : 0;
      mixed.copy(shoulder).addScaledVector(f, -0.6).addScaledVector(UP, 2.4).addScaledVector(r, armSign * 2.0);
      hand.at.lerp(mixed, blow.wind * Math.max(swordBlow, blow.kind === "wave" ? 1 : 0));
      other.copy(f).multiplyScalar(-0.45).addScaledVector(UP, 0.8).addScaledVector(r, armSign * 0.4).normalize();
      hand.way.lerp(other, blow.wind * Math.max(swordBlow, 0.5)).normalize();
      // struck: the blade goes through the spot where the two meet
      other.copy(clash).sub(shoulder);
      other.y += 3.0;
      other.normalize();
      mixed.copy(clash).addScaledVector(other, -5.4);
      hand.at.lerp(mixed, blow.hit * swordBlow);
      hand.way.lerp(other, blow.hit * swordBlow).normalize();
      if (blow.kind === "wave") {                          // the sword goes into the ground
        mixed.copy(state.spot).addScaledVector(f, 6).addScaledVector(r, armSign * 2.0).addScaledVector(UP, 10.3);
        hand.at.lerp(mixed, blow.hit);
        other.set(0, -1, 0).addScaledVector(f, 0.22).normalize();
        hand.way.lerp(other, blow.hit).normalize();
      }
      // at rest: the point on the ground before its feet
      mixed.copy(state.spot).addScaledVector(f, 4.6).addScaledVector(r, armSign * 2.4).addScaledVector(UP, 11);
      hand.at.lerp(mixed, rest);
      other.set(0, -1, 0).addScaledVector(f, 0.1).normalize();
      hand.way.lerp(other, rest).normalize();

      const free = state.hands[1 - swordSide];
      shoulder.addScaledVector(r, -armSign * 6.0);
      free.at.copy(shoulder).addScaledVector(f, 3.2 - blow.hit * 3.4 + blow.wind * 1.8).addScaledVector(UP, -3.6 + blow.wind * 1.6 + sway * 0.4).addScaledVector(r, -armSign * (1.6 + blow.hit * 1.8));
      mixed.copy(shoulder).addScaledVector(f, 0.8).addScaledVector(UP, -7.2).addScaledVector(r, -armSign * 1.3);
      free.at.lerp(mixed, rest);
      free.way.set(0, 1, 0);

      // wings
      const wing = state.wing;
      const rushing = span?.kind === "merge" && t < span.crash ? smooth(span.from, span.crash, t) : 0;
      wing.spread = clamp(mix(0.84 + bump * 0.1, 0.42, rest) + calmFly * 0.3 + air * 0.25);
      wing.raise = mix(0.06 + bump * 0.14, -0.2, rest) + air * Math.sin(beat.share * Math.PI * 2 + index * 0.4) * 0.34 + blow.wind * 0.35 - blow.hit * 0.1 + (isTall ? 0.28 : 0) + rushing * 0.3 + calmFly * 0.15;
      wing.sweep = mix(isTall ? 0.62 : 0.42, 0.75, rest) + (blow.kind === "wing" ? blow.wind * 0.45 - blow.hit * 1.25 : blow.wind * 0.15) + rushing * 0.4;
      wing.curl = 1.6 - blow.hit * 1.2 + blow.wind * 0.8;
      wing.size = 1;

      state.lean = blow.hit * 0.2 - blow.wind * 0.1 + air * 0.08 + rest * 0.04;
      state.twist = (blow.wind * 0.35 - blow.hit * 0.3) * armSign * -1;
      state.turn = -half * -0.12 * (1 - calmFly) * (1 - rest * 0.3);
      state.nod = rest * 0.22 - blow.wind * 0.12;
      state.hasFeet = air < 0.35;
      // one foot forward, one back
      state.feet[1].copy(state.spot).setY(py * (air < 0.35 ? 1 : 0)).addScaledVector(r, 1.9).addScaledVector(f, index ? 1.9 : -1.5);
      state.feet[0].copy(state.spot).setY(py * (air < 0.35 ? 1 : 0)).addScaledVector(r, -1.9).addScaledVector(f, index ? -1.5 : 1.9);
    }

    // the merged giant: between the two, with both swords
    if (span?.kind === "merge" && t >= span.crash && t < span.split) {
      merged.seen = true;
      const born = smooth(span.crash, span.crash + 1.8, t);
      const tear = smooth(span.split - 1.6, span.split, t);
      const size = MERGED_SIZE * mix(0.82, 1, born);
      merged.size = size;
      merged.spot.set(x * 0.5 + Math.sin(t * 47) * tear * 0.3, (1 - born) * 3 - bump * 0.3 + Math.sin(t * 1.1) * 0.5 + 1.2, -5);
      merged.yaw = Math.sin(t * 0.35) * 0.16;
      for (const [index, hand] of merged.hands.entries()) {
        const sign = index ? 1 : -1;
        const open = (1 - blow.hit) * born;
        hand.at.set(merged.spot.x + sign * size * mix(2.6, 6.2, open) + sign * blow.wind * 2, merged.spot.y + size * (mix(14, 14.5, open) + blow.wind * 5 + bump * 0.6), merged.spot.z + size * (4.4 - blow.wind * 3));
        hand.way.set(sign * mix(-0.72, 0.45, open), mix(0.68, 0.9, open), mix(0.1, 0.05, open) - blow.wind * 0.6).normalize();
        if (blow.kind === "wave") {
          mixed.set(merged.spot.x + sign * size * 4.4, merged.spot.y + size * 10.5, merged.spot.z + size * 5);
          hand.at.lerp(mixed, blow.hit);
          hand.way.lerp(other.set(sign * 0.08, -1, 0.2).normalize(), blow.hit).normalize();
        }
        merged.feet[index].set(merged.spot.x + sign * size * 2.6, merged.spot.y - 1.2, merged.spot.z + sign * 0.8);
      }
      merged.wing.spread = 0.78 + born * 0.22;
      merged.wing.raise = mix(-0.5, 0.34, born) + bump * 0.18 + blow.wind * 0.3 - blow.hit * 0.3 + (isTall ? 0.35 : 0);
      merged.wing.sweep = (isTall ? 0.62 : 0.24) - blow.hit * (blow.kind === "wing" ? 0.8 : 0.2);
      merged.wing.curl = 1.1;
      merged.wing.size = 1.7;
      merged.lean = blow.hit * 0.16 - blow.wind * 0.08;
      merged.tear = tear;
      clash.set(merged.spot.x, merged.spot.y + 19 * size, merged.spot.z + 6);
    }
  };

  // ---- 4. The world ----
  const uniforms = {uTime: {value: 0}, uBeat: {value: 0}, uEdge: {value: 0}, uFlash: {value: 0},
                    uRings: {value: Array.from({length: RINGS}, () => new THREE.Vector4())}, uRingKinds: {value: [new THREE.Vector4(), new THREE.Vector4()]},
                    uShadows: {value: Array.from({length: 4}, () => new THREE.Vector4())}};
  const sky = buildSky(uniforms);
  const ground = buildGround(uniforms);
  const mountains = buildMountains(uniforms, random);
  const pillars = buildPillars(uniforms);
  const rubble = buildRubble(random);
  const flock = buildFlock(46, random);
  const falling = buildFalling(60, random);
  const stone = buildNamedStone(random);
  const flower = buildFlower();
  const motes = buildMotes(1500, random);
  const bolts = buildBolts(34);
  const shell = buildShell(4);
  const clouds = buildClouds(1300, {order: 3});
  const flames = buildClouds(520, {isLit: true, order: 5});
  const wall = buildWave(uniforms);
  const sprayList = planSpray(560, random);
  stone.rotation.y = 0.3;
  stone.scale.setScalar(0.95);
  scene.add(sky, ground, mountains, pillars, rubble, flock, falling, stone, flower, motes, bolts, shell, clouds, flames, wall);

  const still = {uTime: {value: 3}, uBeat: {value: 0.4}, uEdge: {value: 0}, uFlash: {value: 0}};
  const mirrored = new THREE.Scene();
  mirrored.add(buildSky(still));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.015, 1, 900).texture;
  scene.environmentIntensity = 0.55;

  const hemisphere = new THREE.HemisphereLight(0x8fb0e0, 0x3a1a10, 0.35);
  const key = new THREE.DirectionalLight(0xfff0e4, 0.8);
  key.position.set(-6, 62, 40);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -38, right: 38, top: 45, bottom: -35, near: 10, far: 150});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.08;
  const coldSide = new THREE.DirectionalLight(0x5fa8ff, 1.5);
  coldSide.position.set(-60, 22, 8);
  const hotSide = new THREE.DirectionalLight(0xff5a14, 2.0);
  hotSide.position.set(60, 18, 8);
  const rim = new THREE.DirectionalLight(0xffe0d8, 1.1);
  rim.position.set(8, 30, -60);
  const spark = new THREE.PointLight(0xfff0e0, 0, 90, 1.3);
  const coldGlow = new THREE.PointLight(0x58b8ff, 60, 40, 1.4);
  const hotGlow = new THREE.PointLight(0xff7018, 70, 40, 1.4);
  scene.add(hemisphere, key, key.target, coldSide, hotSide, rim, spark, coldGlow, hotGlow);

  const kindList = [false, true].map((isEmber) => buildKind(isEmber, uniforms));
  const giantList = [buildGiant([kindList[0], kindList[0]], {swordSides: [0]}), buildGiant([kindList[1], kindList[1]], {swordSides: [1]})];
  const mergedGiant = spanList.some((span) => span.kind === "merge") ? buildGiant(kindList, {swordSides: [0, 1]}) : null;
  mergedGiant?.head.scale.setScalar(1.35);                 // the one giant wears a greater helm
  scene.add(...giantList, ...(mergedGiant ? [mergedGiant] : []));

  // ---- 5. What bursts, worked out before the first picture ----
  const sparkList = [];
  const hotList = [];
  const coldList = [];
  const ringList = [];
  const waveList = [];
  const flashList = [];
  const burst = (t, spot, power) => {
    for (const [colour, side] of [["#7fd0ff", -1], ["#ff8a20", 1]]) {
      sparkList.push({t, x: spot.x + side * 0.5, y: spot.y, z: spot.z, colour, count: Math.round(70 * power), speed: 28 + power * 18, life: 0.55 + power * 0.4, size: 0.55 + power * 0.4});
      const list = side < 0 ? coldList : hotList;
      for (let number = 0; number < 5; number += 1) {
        list.push({t: t + number * 0.025, x: spot.x + side * (0.6 + number * 0.5), y: spot.y + (random() - 0.5) * 2, z: spot.z + (random() - 0.5) * 2, size: 0.55 + power * 0.9 - number * 0.08, life: 0.3 + random() * 0.25, seed: random(),
                   move: [side * (6 + random() * 14), random() * 10 - 4, random() * 10 - 5]});
      }
    }
    flashList.push({t, x: spot.x, y: spot.y, z: spot.z, power});
  };
  for (const strike of strikeList) {
    place(strike.t + 0.01);
    const lead = merged.seen ? merged.spot : null;
    const feetY = lead ? 0 : Math.max(0, stateList[0].spot.y);
    const z = lead ? lead.z + 6 : stateList[0].spot.z;
    const x = lead ? lead.x : edgeAt(strike.t);
    if (strike.kind === "wave") {
      for (const side of lead ? [-1, 1] : [-1, 1]) {
        const spot = {x: x + side * (lead ? 7 : 3), y: feetY + 0.3, z: z + 1};
        sparkList.push({...spot, t: strike.t, colour: side < 0 ? "#9fdcff" : "#ffa030", count: 160, speed: 26, life: 0.9, size: 1.5, lift: 1.6});
        flashList.push({t: strike.t, ...spot, y: spot.y + 1, power: strike.power * 0.6});
      }
      waveList.push({t: strike.t, x, y: feetY, z: z + 1, power: strike.power, seed: strike.seed});
    } else {
      burst(strike.t, clash.clone(), strike.power);
    }
    ringList.push({t: strike.t, x, z, power: strike.power * (strike.kind === "wave" ? 1.6 : 1), kind: 0});
  }
  for (const span of spanList) {
    if (span.kind === "merge") {
      for (const [t, power] of [[span.crash, 2.4], [span.split, 2.0]]) {
        place(t - 0.02);
        const spot = new THREE.Vector3(edgeAt(t), 16, -2);
        burst(t, spot, power);
        burst(t + 0.09, spot.clone().setY(22), power * 0.7);
        waveList.push({t, x: spot.x, y: 0, z: -2, power: 1.3, seed: random()}, {t: t + 0.18, x: spot.x, y: 0, z: -2, power: 0.9, seed: random()});
        ringList.push({t, x: spot.x, z: -2, power: 2.4, kind: 1}, {t: t + 0.12, x: spot.x, z: -2, power: 2.2, kind: 2});
      }
    }
    if (span.kind === "tide" || span.kind === "sky" || span.kind === "final") {
      waveList.push({t: span.from, x: edgeAt(span.from), y: 0, z: 0, power: 1.2, seed: random()});
      ringList.push({t: span.from, x: edgeAt(span.from), z: 0, power: 2, kind: 0});
      flashList.push({t: span.from, x: edgeAt(span.from), y: 4, z: -3, power: 0.8});
    }
  }
  // the beat runs over the ground from under each of them in turn, also when no blow falls
  pulseList.forEach(({t, s}, number) => {
    if (number % 4 !== 2 || strikeList.some((strike) => Math.abs(strike.t - t) < 0.3) || findSpan(t, "tide")) return;
    const half = number % 8 === 2 ? -1 : 1;
    ringList.push({t, x: edgeAt(t) + half * gap, z: 0, power: 0.35 + s * 0.4, kind: half < 0 ? 1 : 2});
  });
  ringList.sort((one, two) => one.t - two.t);
  waveList.sort((one, two) => one.t - two.t);
  flashList.sort((one, two) => one.t - two.t);
  const sparks = buildSparks(sparkList, random, {drag: 2.2, fall: 16});
  const hotBalls = buildFireballs(hotList, {most: 60, clear: 7});
  const coldBalls = buildFireballs(coldList, {most: 60, clear: 7, heat: [[0.03, 0.14, 0.55], [0.12, 0.5, 1.05], [0.7, 1.05, 1.4]], mist: [0.16, 0.26, 0.44]});
  scene.add(sparks, hotBalls, coldBalls);

  // ---- 6. The views ----
  const startList = [{t: 0, span: null}];
  let count = 0;
  pulseList.forEach(({t}, number) => {
    if (!number) return;
    const span = findSpan(t);
    const every = span ? (span.kind === "sky" ? 6 : 7) : levelAt(t) >= 0.3 ? 8 : 10;
    count += 1;
    const isForced = spanList.some((item) => t === item.from || t === item.to || (item.kind === "merge" && (t === item.crash || t === item.split)) || (item.kind === "tide" && t === findPulse(item.from + 4.4)));
    if (count < every && !isForced) return;
    if (!isForced && spanList.some((item) => [item.from, item.to, item.crash, item.split].some((mark) => mark > t && mark < t + 1.6))) return;
    startList.push({t, span});
    count = 0;
  });
  let bag = [];
  let last = {view: "", guest: ""};
  const counterDict = {};
  const shotList = startList.map(({t, span}) => {
    let view;
    const next = (name, list) => {
      counterDict[name] = (counterDict[name] ?? -1) + 1;
      return list[counterDict[name] % list.length];
    };
    if (span?.kind === "merge" && t >= span.crash && t < span.split) view = next(`merge${span.from}`, MERGED_VIEWS);
    else if (span?.kind === "merge" && t < span.crash) view = "feet";
    else if (span?.kind === "merge") view = "wide";
    else if (span?.kind === "tide" && t < span.to - 1) view = next(`tide${span.from}`, TIDE_VIEWS);
    else if (span?.kind === "sky") view = next("sky", SKY_VIEWS);
    else {
      const calm = levelAt(t) < 0.3 || findCalm(t);
      const viewList = calm ? CALM_VIEWS : DUEL_VIEWS;
      const fits = (name) => name !== last.view && PLACE_OF_VIEW[name] !== PLACE_OF_VIEW[last.view] && !(findCalm(t)?.way === "fly" && ["flower", "feet", "blade", "overL"].includes(name));
      let found = bag.findIndex((name) => fits(name) && viewList.includes(name));
      if (found < 0) {
        bag = [...bag, ...viewList.map((name) => [random(), name]).sort().map(([, name]) => name)];
        found = Math.max(0, bag.findIndex((name) => fits(name) && viewList.includes(name)));
      }
      view = bag.splice(found, 1)[0];
      if (t === 0) view = "flight";
    }
    let guest = "";
    if (!span && !["flower", "stone", "top"].includes(view)) {
      const list = GUESTS.filter((name) => name !== last.guest);
      if (levelAt(t) < 0.3 || random() < 0.45) guest = list[Math.floor(random() * list.length)];
    }
    const thread = !span && (view === "chest" || (levelAt(t) < 0.3 && view === "wide"));
    last = {view, guest};
    return {t, view, guest, thread, side: random() < 0.5 ? -1 : 1, high: random()};
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // ---- 7. The camera ----
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const round = (centre, turn, rise, far) => eye.set(centre.x + Math.sin(turn) * Math.cos(rise) * far, centre.y + Math.sin(rise) * far, centre.z + Math.cos(turn) * Math.cos(rise) * far);
  const middle = new THREE.Vector3();
  const blowSpot = new THREE.Vector3();
  const flowerSpot = new THREE.Vector3();
  const VIEWS = {
    wide: ({side}, since, {x}) => {
      look.set(x * 0.5, isTall ? 13.5 : 12, -1);
      round(look, side * (isTall ? 0.5 : 0.12) + side * since * 0.022, -0.09, (isTall ? 57 : 37) - since * 0.9);
      return 50;
    },
    epic: ({side}, since, {x}) => {
      look.set(x * 0.4, isTall ? 15 : 14, -3);
      eye.set(side * (isTall ? 19 : 17) - side * since * 1.3, 2.2 + since * 0.25, isTall ? 46 : 27);
      return 56;
    },
    feet: ({side}, since, {x}) => {
      look.set(x, isTall ? 14 : 13, -2);
      eye.set(x + side * (3.5 - since * 0.7), 1.2 + since * 0.15, (isTall ? 27 : 18) - since * 0.6);
      return 60;
    },
    blade: ({side}, since, {x}) => {
      look.set(x, 15.4, 0);
      eye.set(x + side * (5.5 - since * 0.9), 11.5 + since * 0.5, (isTall ? 23 : 14.5) - since * 0.5);
      return 50;
    },
    overL: (shot, since) => {
      const [own, far] = stateList;
      eye.set(own.spot.x - (isTall ? 3 : 6.5) + since * 0.5, own.spot.y + 20.5, own.spot.z + (isTall ? 36 : 14.5));
      look.set(mix(own.spot.x, far.spot.x, isTall ? 0.5 : 0.62), far.spot.y + 11.5, own.spot.z - 2);
      return 50;
    },
    overE: (shot, since) => {
      const [far, own] = stateList;
      eye.set(own.spot.x + (isTall ? 3 : 6.5) - since * 0.5, own.spot.y + 20.5, own.spot.z + (isTall ? 36 : 14.5));
      look.set(mix(own.spot.x, far.spot.x, isTall ? 0.5 : 0.62), far.spot.y + 11.5, own.spot.z - 2);
      return 50;
    },
    chest: ({side}, since, {x}) => {
      look.set(x * 0.8, stateList[0].spot.y + 13.8, 0);
      round(look, side * (isTall ? 0.38 : 0.1) - side * since * 0.035, 0.02, (isTall ? 45 : 24) - since * 0.7);
      return 46;
    },
    side: ({side}, since, {x}) => {
      look.set(x * 0.6, stateList[0].spot.y + 11.5, -1);
      round(look, side * (0.82 - since * 0.06), 0.2, isTall ? 52 : 36);
      return 50;
    },
    flight: ({side}, since, {x}) => {
      const along = clamp(since / 4.5);
      eye.set(readEdge(30, 0, x) * 0.5 + side * 1.5, mix(5, 9.5, along) + (isTall ? 4 : 0), mix(isTall ? 82 : 62, isTall ? 46 : 26, along));
      look.set(x * 0.6, 12.5, -10);
      return mix(58, 50, along);
    },
    top: ({side}, since, {x}) => {
      look.set(x, 5, -5);
      round(look, side * (0.25 + since * 0.09), 1.24, (isTall ? 76 : 52) - since);
      return 50;
    },
    flower: ({side}, since) => {
      // the flower low in the picture, both of them whole behind it
      look.copy(flowerSpot).add(middle.set(-side * 0.4, isTall ? 7.4 : 6.6, -2));
      eye.copy(flowerSpot).add(middle.set(side * (2.4 - since * 0.35), 3.5 + since * 0.1, (isTall ? 14 : 10.5) - since * 0.3));
      return 50;
    },
    stone: ({side}, since) => {
      look.copy(stone.position).add(middle.set(isTall ? 4 : 7, isTall ? 10 : 8, -12));
      eye.copy(stone.position).add(middle.set(-2.5 + side * 1.2 - side * since * 0.2, 2.4, (isTall ? 22 : 15) - since * 0.3));
      return 54;
    },
    mergedLow: ({side}, since) => {
      look.set(merged.spot.x, isTall ? 27 : 25, merged.spot.z);
      eye.set(merged.spot.x + side * (15 - since * 1.6), 2.4, isTall ? 62 : 40);
      return 62;
    },
    mergedFar: ({side}, since) => {
      look.set(merged.spot.x, 24, merged.spot.z);
      round(look, side * (isTall ? 0.2 : 0.3) + side * since * 0.05, -0.08, (isTall ? 96 : 72) - since * 2.6);
      return 52;
    },
    mergedFace: ({side}, since) => {
      look.set(merged.spot.x, merged.spot.y + 31, merged.spot.z);
      eye.set(merged.spot.x + side * (8 - since * 1.2), merged.spot.y + 37 - since * 0.4, merged.spot.z + (isTall ? 46 : 36) - since * 0.8);      // past the points of its swords
      return 48;
    },
    mergedRound: ({side}, since) => {
      look.set(merged.spot.x, 23, merged.spot.z);
      round(look, side * (1.0 - since * 0.3), 0.1, isTall ? 92 : 55);
      return 54;
    },
    mergedHigh: ({side}, since) => {
      look.set(merged.spot.x, 18, merged.spot.z);
      round(look, side * (0.45 - since * 0.1), 0.62, (isTall ? 100 : 65) - since);
      return 52;
    },
    tideFront: ({side}, since, {wave}) => {
      look.set(0, wave.high * 0.6 + 8, wave.z);
      eye.set(side * (13 - since), 7 + since * 0.5, wave.z + (isTall ? 92 : 62) - since * 1.6);
      return 54;
    },
    tideCrest: ({side}, since, {x, wave}) => {
      look.set(x, stateList[0].spot.y + 12.5, stateList[0].spot.z);
      eye.set(x + side * (9 - since * 1.6), stateList[0].spot.y + 10.5 + since * 0.4, stateList[0].spot.z + (isTall ? 46 : 27) - since);
      return 52;
    },
    tideSide: ({side}, since, {wave}) => {
      look.set(0, wave.high + 5, wave.z);
      eye.set(side * (isTall ? 36 : 40) - side * since * 2, wave.high + 9, wave.z + (isTall ? 62 : 40));
      return 54;
    },
    tideLow: ({side}, since, {x, wave}) => {
      look.set(x, wave.high + 9, wave.z);
      eye.set(x + side * (16 - since * 2), 2.6 + since * 0.3, wave.z + (isTall ? 58 : 37));
      return 60;
    },
    tideHigh: ({side}, since, {wave}) => {
      look.set(0, wave.high, wave.z - 2);
      round(look, side * (0.5 - since * 0.09), 0.6, (isTall ? 92 : 62) - since);
      return 52;
    },
    skyRound: ({side}, since, {x}) => {
      look.set(x * 0.5, stateList[0].spot.y + 12, 0);
      round(look, side * (Math.min(since * 0.6, 1.7) - 0.85), -0.16, isTall ? 52 : 34);
      return 56;
    },
    skyBelow: ({side}, since, {x}) => {
      look.set(x * 0.5, stateList[0].spot.y + 11, 0);
      eye.set(x + side * (11 - since * 3), 3 + since * 1.4, isTall ? 36 : 24);
      return 58;
    },
    skyNear: ({side}, since, {x}) => {
      look.set(x, stateList[0].spot.y + 14.5, 0);
      round(look, -side * (0.9 - since * 0.6), 0.12, isTall ? 36 : 22);
      return 54;
    },
  };

  const readBand = (t) => (share) => clamp(song.bandAt(t, share * 0.92) * 1.15);
  const coreSpot = [new THREE.Vector3(), new THREE.Vector3()];
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();

  return {draw(t, now) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const shot = shotAt(t);
    const since = t - shot.t;
    const x = edgeAt(t);
    const span = findSpan(t);
    place(t);
    const wave = waveAt(t);
    const glowAt = readBand(t);

    // 1. The giants
    for (const [index, giant] of giantList.entries()) {
      const state = stateList[index];
      giant.visible = state.seen;
      if (!state.seen) continue;
      giant.pose({spot: state.spot, yaw: state.yaw, lean: state.lean, twist: state.twist, turn: state.turn, nod: state.nod, breathe: Math.sin(t * 1.6 + index), hands: state.hands,
                  feet: state.hasFeet ? state.feet : null, wing: state.wing, core: 1 + now.kick * 0.55 + beat * 0.25, now: t + index * 1.7, readGlow: glowAt});
    }
    if (mergedGiant) {
      mergedGiant.visible = merged.seen;
      if (merged.seen) {
        mergedGiant.pose({spot: merged.spot, yaw: merged.yaw, scale: merged.size, lean: merged.lean, breathe: Math.sin(t * 1.3), hands: merged.hands, feet: merged.feet, wing: merged.wing,
                          core: 1.3 + now.kick * 0.9 + merged.tear * 1.6, now: t, readGlow: glowAt});
      }
    }
    for (const kind of kindList) kind.glow.color.setRGB(...(kind.isEmber ? [3.2, 0.95, 0.12] : [0.7, 2.1, 3.4])).multiplyScalar(0.75 + beat * 0.6 + (merged.seen ? merged.tear * (0.5 + 0.5 * Math.sin(t * 40)) : 0));

    // 2. The camera
    const flash = flashList.reduce((most, item) => (t >= item.t && t - item.t < 1.2 ? Math.max(most, item.power * Math.exp(-(t - item.t) * 7)) : most), 0);
    flowerSpot.set(readEdge(isTall ? 30 : 24, t, x), 0, isTall ? 30 : 24);
    // the named stone stands in the foreground in its own view, and elsewhere behind the one of light, where it hides nobody
    if (shot.view === "stone") stone.position.set(isTall ? -9 : -12, 0, 13);
    else stone.position.set(isTall ? -13 : -19, 0, -9);
    camera.fov = VIEWS[shot.view](shot, since, {x, wave});    camera.fov *= 1 - 0.035 * beat * (span ? 1.6 : 1) - (t < 1 ? 0 : 0);
    const shake = flash * 0.35 + (span ? beat * 0.16 : beat * 0.04) + (merged.seen ? merged.tear * 0.4 : 0);
    eye.x += Math.sin(t * 47) * shake * 0.5;
    eye.y += Math.sin(t * 61 + 1) * shake * 0.45;
    eye.y = Math.max(eye.y, 1.1);
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.6) * 0.012 + (span ? Math.sin(t * 1.9) * 0.02 : 0));
    camera.updateMatrixWorld();

    // 3. The world
    uniforms.uTime.value = t;
    uniforms.uBeat.value = beat;
    uniforms.uEdge.value = x;
    uniforms.uFlash.value = Math.min(0.8, flash * 0.28) + now.drop * 0.1;
    const ringNow = ringList.filter((ring) => t >= ring.t && t - ring.t < 1.3).slice(-RINGS);
    for (let number = 0; number < RINGS; number += 1) {
      const ring = ringNow[number];
      uniforms.uRings.value[number].set(ring?.x ?? 0, ring?.z ?? 0, ring ? t - ring.t : 0, ring?.power ?? 0);
      uniforms.uRingKinds.value[number >> 2].setComponent(number % 4, ring?.kind ?? 0);
    }
    const shadeList = [...stateList.map((state) => (state.seen ? [state.spot.x, state.spot.z, 4.2, 0.55 * clamp(1 - state.spot.y / 9)] : [0, 0, 1, 0])),
                       merged.seen ? [merged.spot.x, merged.spot.z, 8, 0.5] : [0, 0, 1, 0], [stone.position.x, stone.position.z, 2.2, 0.5]];
    shadeList.forEach((shade, number) => uniforms.uShadows.value[number].set(...shade));
    const sinking = wave.span ? smooth(wave.span.from - 0.2, wave.span.from + 2.5, t) * (1 - smooth(wave.span.to - 1.2, wave.span.to + 0.1, t)) : 0;
    pillars.show(t, x, (number) => song.bandAt(t, (number / 19) * 0.92) * (0.86 + beat * 0.25), sinking);
    wall.show(wave.high, wave.z);
    rubble.show(t, x, clamp((span ? 0.8 : 0.15) + now.intensity * 0.3 + beat * 0.1), shot.guest === "rocks" ? 1 : 0);
    falling.show(t, x, shot.guest === "feathers" ? 0.8 : findCalm(t) && !shot.guest ? 0.45 : 0, camera.position);
    flock.visible = shot.guest === "birds";
    if (flock.visible) {
      const next = shotList[shotList.indexOf(shot) + 1]?.t ?? song.seconds;
      flock.show(t, {edgeX: x, gone: clamp(since / Math.max(3, next - shot.t)) * 0.7 + 0.15, way: shot.side, share: beatNow.share, z: -16, high: 17 + shot.high * 6});
    }
    flower.visible = shot.view === "flower";
    flower.position.copy(flowerSpot);
    flower.scale.setScalar(1.25);
    flower.bloom(beat);
    stone.glow(0.5 + beat * 1.2);
    motes.show(t, x, beat, renderer.domElement.height / 1080);
    sparks.show(t);
    hotBalls.show(t, camera);
    coldBalls.show(t, camera);
    shell.show(waveList.filter((item) => t >= item.t && t - item.t < 0.9).slice(-4).map((item) => ({...item, age: t - item.t})), x);

    // 4. Lightning: along the tear, up into the sky, out of the blows, and the thread between the two hearts
    bolts.start();
    const tick = Math.floor(t * 12);
    const groundY = 0.35;
    for (let number = 0; number < 9 && wave.high < 3; number += 1) {
      const z = 30 - number * 17;
      from.set(readEdge(z, t, x), groundY, z);
      to.set(readEdge(z - 17, t, x), groundY, z - 17);
      bolts.strike(camera, from, to, {seed: tick + number * 17.3, wide: 0.16 + beat * 0.2, jag: 1.1, rgb: (tick + number) % 2 ? [0.55, 0.85, 2.2] : [2.2, 0.75, 0.3], arc: 0.5 + beat});
    }
    for (let number = 0; number < 2; number += 1) {
      const slot = Math.floor(t * 5) + number * 37;
      if (Math.sin(slot * 91.7) < 0.1 - beat) continue;
      const z = -90 - ((slot * 53) % 90);
      from.set(readEdge(z, t, x), 0, z);
      to.set(x + ((slot * 29) % 40) - 20, 90, z - 30);
      bolts.strike(camera, from, to, {seed: slot, wide: 0.5 + beat * 0.4, jag: 5, rgb: number ? [1.6, 0.7, 1.1] : [0.7, 0.9, 2.2]});
    }
    for (const flashed of flashList.filter((item) => t >= item.t && t - item.t < 0.22 && item.power > 0.5).slice(-2)) {
      from.set(flashed.x, flashed.y, flashed.z);
      for (let number = 0; number < 6; number += 1) {
        const turn = number * 1.05 + flashed.t * 7;
        to.set(flashed.x + Math.cos(turn) * 9 * flashed.power, Math.max(0, flashed.y + Math.sin(turn * 2.3) * 8 - 4), flashed.z + Math.sin(turn) * 5);
        bolts.strike(camera, from, to, {seed: tick + number * 3.1, wide: 0.07 * flashed.power, jag: 0.9, rgb: number % 2 ? [0.5, 0.8, 1.8] : [1.8, 0.75, 0.3]});
      }
    }
    if (shot.thread && stateList[0].seen) {
      giantList.forEach((giant, index) => giant.readCore(coreSpot[index]));
      const bright = smooth(0, 0.8, since) * (0.8 + beat);
      for (const [number, jag] of [[0, 0.12], [1, 0.45], [2, 0.8]]) {
        bolts.strike(camera, coreSpot[0], coreSpot[1], {seed: tick * 0.5 + number * 9, wide: number ? 0.05 : 0.2, jag, rgb: [1.6 * bright, 1.1 * bright, 1.5 * bright], arc: number ? Math.sin(t * 2 + number) * 1.2 : 0.3});
      }
    }
    if (merged.seen && merged.tear > 0.05) {
      mergedGiant.readCore(from);
      for (let number = 0; number < 8; number += 1) {
        const turn = number * 0.8 + t * 3;
        to.set(from.x + Math.cos(turn) * 16, from.y + Math.sin(turn * 1.7) * 13, from.z + Math.sin(turn) * 8);
        bolts.strike(camera, from, to, {seed: tick + number, wide: 0.25 * merged.tear, jag: 1.6, rgb: number % 2 ? [0.8, 1.2, 2.8] : [2.8, 1.1, 0.4]});
      }
    }
    bolts.finish();

    // 5. Clouds: low mist on the cold side, smoke and flames over the embers, spray of the wave, flashes of the blows
    clouds.start(t);
    for (let number = 0; number < 90; number += 1) {
      const half = number % 2 ? 1 : -1;
      const z = -18 - ((number * 37) % 150) + Math.sin(t * 0.2 + number) * 3;
      const out = 9 + ((number * 53) % 90);
      clouds.add(x + half * out + Math.sin(t * 0.13 + number * 3) * 4, 1.4 + (number % 3) * 0.7, z, 5 + (number % 5) * 2, half < 0 ? [0.55, 0.7, 0.88] : [0.3, 0.12, 0.09], 0.22, number * 0.13);
    }
    for (let number = 0; number < 70; number += 1) {                      // columns of smoke that rise from the lava, lit at the foot
      const column = number % 5;
      const age = (t * 0.09 + number / 14) % 1;
      const baseX = 24 + column * 17;
      const baseZ = -35 - ((column * 61) % 80);
      clouds.add(x + baseX + Math.sin(age * 7 + column) * 3 + age * 9, age * 36, baseZ, 2.5 + age * 9, age < 0.2 ? [0.55, 0.16, 0.04] : [0.11, 0.055, 0.055], (1 - age) * 0.6 * smooth(0, 0.08, age), column + number * 0.07);
    }
    if (wave.span) addSpray(clouds, t, {high: wave.high, z: wave.z, edgeX: x, random, list: sprayList});
    clouds.finish();
    flames.start(t);
    for (let number = 0; number < 260 && wave.high < 3; number += 1) {   // tongues of fire and of cold fire along the tear
      const half = number % 2 ? 1 : -1;
      const z = 22 - ((number * 7.31) % 106);
      const age = (t * (1.1 + (number % 7) * 0.12) + number * 0.37) % 1;
      const high = (0.8 + (number % 5) * 0.3) * (1 + beat * 1.6 + (span ? 0.7 : 0));
      flames.add(readEdge(z, t, x) + half * (0.25 + (number % 4) * 0.3), 0.2 + age * high * 1.6, z, 0.34 + (1 - age) * 0.34, half < 0 ? [0.05, 0.24, 0.7] : [1.2, 0.3, 0.02], (1 - age) * 0.7, number * 0.21, 2.3);
    }
    for (const item of flashList) {
      const age = t - item.t;
      if (age < 0 || age > 0.35) continue;
      const fading = Math.exp(-age * 11);
      // seen from close by, a blow must not fill the picture
      const near = clamp((camera.position.distanceTo(from.set(item.x, item.y, item.z)) - 6) / 34, 0.22, 1);
      flames.add(item.x, item.y, item.z + 0.5, item.power * near * (1.4 + age * 9), [0.7, 0.55, 0.65], fading * 0.42 * near, item.t);
      flames.add(item.x, item.y, item.z + 0.6, item.power * near * 0.7, [1.2, 1.15, 1.2], fading * 0.7, item.t + 3);
    }
    if (flower.visible) {
      for (let number = 0; number < 60; number += 1) {
        const half = number % 2 ? 1 : -1;
        const age = (t * 1.2 + number * 0.137) % 1;
        const px = flowerSpot.x + half * (0.2 + (number % 6) * 0.19);
        if (half > 0) flames.add(px + Math.sin(t * 3 + number) * 0.12, 2.7 + age * 2.4, flowerSpot.z + (number % 5 - 2) * 0.3, 0.14 + (1 - age) * 0.26, [1.3, 0.38, 0.03], (1 - age) * 0.8, number, 2.1);
        else flames.add(px + Math.sin(age * 6 + number) * 0.3, 4.6 - age * 2.8, flowerSpot.z + (number % 5 - 2) * 0.35, 0.07 + (number % 3) * 0.03, [0.6, 0.95, 1.5], Math.sin(age * Math.PI), number);
      }
    }
    flames.finish();

    // 6. The light of the blows and of the two hearts
    const latest = flashList.findLast((item) => item.t <= t);
    if (latest) blowSpot.set(latest.x, latest.y, latest.z + 3);
    spark.position.copy(blowSpot);
    spark.intensity = flash * 55;
    coldGlow.position.set(x - 2.5, stateList[0].spot.y + 13, stateList[0].spot.z + 4);
    hotGlow.position.set(x + 2.5, stateList[1].spot.y + 13, stateList[1].spot.z + 4);
    coldGlow.intensity = 6 + beat * 22;
    hotGlow.intensity = 40 + beat * 110;
    key.target.position.set(x, stateList[0].spot.y + 8, stateList[0].spot.z - 2);
    key.position.copy(key.target.position).add(from.set(-6, 56, 42));
    key.target.updateMatrixWorld();
    stage.bloom.strength = 0.24 + Math.min(0.12, flash * 0.06);
    stage.render(t, flash * 0.55 + now.kick * (span ? 0.18 : 0.06));
  }};
}
