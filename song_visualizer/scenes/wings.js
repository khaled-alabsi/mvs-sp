// A falcon that is a war machine, under a sky city of carved stone rulers. In each loud part it flies, its wings beating on the beat; in each silence
// they fold and it tumbles like a dart through the cloud; on the first beat after, they snap open and it tears upwards. The blades of its wings are
// the equalizer. In the three loudest parts, in an order `random` picks, it cuts the largest ruler apart and the heads fall behind it, it breaks
// through the ceiling into the first open sky, or every broken chain rises as a bird and they stand as one wing across the horizon. At the end it
// sits on the last broken crown.
//
// The way goes along -z. Where the bird is, how it stands and what it does are all worked out from the time, so any moment can be drawn alone.
import * as THREE from "three";
import {buildBird, buildFeatherShape} from "../kit/wings-bird.js";
import {birdLight, buildCopies, buildRock, buildSteel, stoneLight} from "../kit/wings-glsl.js";
import {buildGround, buildRulerMaker, buildShard, groundAt} from "../kit/wings-stone.js";
import {CEILING, ROW, SIDE, buildArch, buildCeiling, buildCrownSeat, buildHand, buildPuffs, buildSky, buildWall} from "../kit/wings-world.js";
import {buildBonds, buildBursts, buildCrack, buildDebris, buildFire, buildFlock, buildSlash} from "../kit/wings-events.js";
import {buildLightning, buildShafts, buildStreaks} from "../kit/wings-air.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";

const QUIET_SHARE = 0.57;            // a part below this share of the loudest part's level is a silence: 0.38 is one in this song, 0.50 is not
const EVENT_SHARE = 0.95;            // of the loudest part's level, for an extreme event (the design of the effect)
const EVENT_LEAST_S = 6;             // a shorter loud part has no room for an event
const CEILING_LEAST_S = 9.2;         // the break and the open sky need more than the design's 8 seconds
const END_S = 7.6;                   // the last seconds: on the broken crown
const SHOT_BEATS = 8;
const GATHER_BEATS = 8;              // of speed before the ceiling breaks
const PERCH_HIGH = 118;              // where the crown seat's top is
const FEET = 6.3;                    // from the bird's middle down to its talons as it sits
const CRUISE = [92, 112, 130, 148, 164, 180, 196, 212];          // each rise higher
const FLOORS = [62, 50, 40, 31, 23, 17, 14, 12];                 // each fall deeper
const FLOCK_YAW = 1.45;          // in the flock event the falcon flies across the picture, towards its left side
const SPEED = {perch: 0, chains: 0, fly: 74, fall: 7, topple: 0, ceiling: 16, flock: 8, end: 0};

// The light of each mood. Stone is grey and only its light has colour: `key` [colour, strength] from one side, `fill` the second colour from the
// other side, little of `ambient` [from above, from below, strength] and `indirect` between them. `disc` is how large the sun is seen, `air` what
// flies past the lens
const MOODS = {
  blue: {zenith: 0x02061a, horizon: 0x3f6cc0, below: 0x060c20, sun: 0x8fb4ff, cloud: 0x1c2c5c, second: 0x10e0ff, fog: 0x16264a, thick: 0.00055, key: [0xf4f6ff, 5.0], fill: [0x1450ff, 1.3], ambient: [0x26386a, 0x020308, 0.45], indirect: 0.22, rim: 0x50e0ff, stars: 0.4, cover: 0.62, disc: 0, light: 0x6a84c0, shade: 0x080f26, lava: 0x1466ff, shaft: 0.1, air: [0x6f90c8, -1], ember: 0.5},
  blood: {zenith: 0x0c0102, horizon: 0xc81c0c, below: 0x0c0101, sun: 0xff6a30, cloud: 0x2c0404, second: 0xff7010, fog: 0x2e0604, thick: 0.00045, key: [0xffd8b8, 4.6], fill: [0xd80c04, 2.2], ambient: [0x2a0a08, 0x000000, 0.3], indirect: 0.1, rim: 0xff2810, stars: 0, cover: 0.5, disc: 0.085, light: 0xa83018, shade: 0x100102, lava: 0xff3a04, shaft: 0.06, air: [0xff7a28, 1], ember: 1.4},
  // the topple: the same red sky, the giants grey and white in a pale cold light from one side, which the dust takes too
  ash: {zenith: 0x0c0102, horizon: 0xc81c0c, below: 0x0c0101, sun: 0xff6a30, cloud: 0x2c0404, second: 0xff7010, fog: 0x3a2426, thick: 0.0004, key: [0xd6e6ff, 6.4], fill: [0x8a1408, 0.6], ambient: [0x2c2e38, 0x000000, 0.35], indirect: 0.08, rim: 0xff3a20, stars: 0, cover: 0.5, disc: 0.085, light: 0xc4cede, shade: 0x2a1c20, lava: 0xa82404, shaft: 0.04, air: [0xff7a28, 1], ember: 1.4},
  violet: {zenith: 0x07021a, horizon: 0x7a2cc0, below: 0x0a0416, sun: 0xd890ff, cloud: 0x240c48, second: 0x30ff80, fog: 0x1a0c34, thick: 0.00045, key: [0xeee8ff, 4.8], fill: [0x6a30c0, 0.7], ambient: [0x301c68, 0x010804, 0.4], indirect: 0.18, rim: 0x40ff90, back: 0x9a50ff,stars: 0.6, cover: 0.55, disc: 0, light: 0x8a64c0, shade: 0x0e0622, lava: 0x045426, shaft: 0.07, air: [0x50ff90, 1], ember: 1.3},
  goldblue: {zenith: 0x030a2c, horizon: 0xf0a040, below: 0x060a20, sun: 0xffc050, cloud: 0x18245c, second: 0x3068ff, fog: 0x2a2c50, thick: 0.00045, key: [0xffe4bc, 4.8], fill: [0x1444ff, 1.6], ambient: [0x1c3080, 0x040302, 0.45], indirect: 0.18, rim: 0x3a78ff, stars: 0.4, cover: 0.5, disc: 0.05, light: 0xd0a060, shade: 0x0c1234, lava: 0xff7a0c, shaft: 0.08, air: [0xffc860, 1], ember: 0.9},
  white: {zenith: 0x55636b, horizon: 0xd8dedd, below: 0x6c787c, sun: 0xffffff, cloud: 0x9aa6aa, second: 0x8c969a, fog: 0x99a5a9, thick: 0.0012, key: [0xf4f8ff, 3.8], fill: [0x8c9aa4, 1.0], ambient: [0xd4dee4, 0x30363a, 0.85], indirect: 0.7, rim: 0xc8d4da, stars: 0, cover: 0.7, disc: 0, light: 0xdde3e5, shade: 0x8e9a9f, lava: 0x6a6a6a, shaft: 0.05, air: [0x8a9498, 1], ember: 0.1},
  storm: {zenith: 0x030716, horizon: 0x5a88d4, below: 0x080e20, sun: 0x6c88bc, cloud: 0x121e44, second: 0xff7a20, fog: 0x1e3460, thick: 0.00045, key: [0xd8e6ff, 3.8], fill: [0xff6a14, 2.0], ambient: [0x30487c, 0x04050c, 0.45], indirect: 0.22, rim: 0x7fb0ff, stars: 0, cover: 0.75, disc: 0, light: 0x5c78b4, shade: 0x0a1024, lava: 0xff5008, shaft: 0.0, air: [0x6f90c8, -1], ember: 0.6},
  gold: {steep: 2.8, zenith: 0x010624, horizon: 0xff8c28, below: 0x180c10, sun: 0xffc868, cloud: 0x2c2c70, second: 0x3050e0, fog: 0x4a3048, thick: 0.00025, key: [0xffeccc, 4.2], fill: [0x2040e0, 1.5], ambient: [0x26307c, 0x1c0c06, 0.45], indirect: 0.2, rim: 0xffc060, stars: 1, cover: 0.38, disc: 0.17, light: 0xd8a060, shade: 0x1c1440, lava: 0xff6a06, shaft: 0.12, air: [0xffd890, 1], ember: 0.3},
};
const FLY_MOODS = ["violet", "blue", "blood", "goldblue", "violet", "blue"];

export function buildWings({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  const stage = buildStage(renderer, {fov: 55, glow: 0.45, glowRadius: 0.55, glowFrom: 0.86, tallWider: 1.35, contrast: 0.38});
  const {scene, camera, isTall} = stage;
  camera.near = 0.6;
  camera.far = 9000;

  // 1. The beats and the parts of the song
  const pulseList = song.buildPulse();
  const onBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.453;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const kickAt = (t) => { const beat = beatAt(t); return beat.power * Math.exp(-beat.age * 7); };
  const beatLength = pulseList[20].t - pulseList[19].t;
  const beatAfter = (t, count) => pulseList[Math.min(pulseList.length - 1, Math.max(0, pulseList.findIndex((pulse) => pulse.t >= t - 0.05)) + count)].t;

  const loudest = Math.max(...song.parts.map((part) => part.level));
  const meanOf = ({from, to}) => Array.from({length: 40}, (_, number) => song.read(song.intensity, mix(from, to, number / 40))).reduce((sum, value) => sum + value, 0) / 40;
  let spanList = [];
  for (let share = EVENT_SHARE; spanList.length < 3 && share > 0.6; share -= 0.02) spanList = song.findExtremeSpans(share).filter(({from, to}) => to - from >= EVENT_LEAST_S);
  spanList = spanList.sort((one, two) => meanOf(two) - meanOf(one)).slice(0, 3).sort((one, two) => one.from - two.from);
  const nameList = ["topple", "ceiling", "flock"].map((name) => [random(), name]).sort().map(([, name]) => name);
  const endFrom = onBeat(song.seconds - END_S);
  const eventList = spanList.map((span, number) => ({kind: nameList[number], from: onBeat(span.from), to: Math.min(onBeat(span.to), endFrom)}));
  eventList.forEach((event, number) => {
    if (event.kind === "ceiling") event.to = Math.max(event.to, Math.min(onBeat(event.from + CEILING_LEAST_S), eventList[number + 1]?.from ?? endFrom));
  });

  // 2. The segments: what the bird does from when to when
  const segmentList = [];
  song.parts.forEach((part, place) => {
    const [from, to] = [place ? onBeat(part.t) : 0, song.parts[place + 1] ? onBeat(song.parts[place + 1].t) : song.seconds];
    let kind = part.level < loudest * QUIET_SHARE ? "fall" : "fly";
    if (!place) kind = "perch";
    else if (kind === "fall" && !segmentList.some((item) => item.kind === "chains")) kind = "chains";
    const [start, end] = [from, Math.min(to, endFrom)];
    if (end - start < 0.3) return;
    const event = eventList.find((item) => (start + end) / 2 >= item.from && (start + end) / 2 < item.to);
    if (event) { if (!segmentList.includes(event)) segmentList.push(event); }
    else if (segmentList.at(-1)?.kind === kind && !eventList.includes(segmentList.at(-1))) segmentList.at(-1).to = end;
    else segmentList.push({kind, from: start, to: end});
  });
  segmentList.push({kind: "end", from: endFrom, to: song.seconds + 1});
  segmentList.forEach((segment, number) => {
    const before = segmentList[number - 1];
    if (before && eventList.includes(before)) segment.from = Math.max(segment.from, before.to);
  });
  segmentList.forEach((segment, number) => { segment.to = segmentList[number + 1]?.from ?? segment.to; });
  const segmentAt = (t) => segmentList.findLast((segment) => segment.from <= t) ?? segmentList[0];

  // 3. The heights: every rise higher than the one before it, every fall deeper
  let [high, rises, falls, flyNumber] = [PERCH_HIGH + FEET, 0, 0, 0];
  segmentList.forEach((segment, number) => {
    const {kind, from} = segment;
    segment.startY = high;
    if (kind === "fly") {
      segment.cruise = CRUISE[Math.min(rises, CRUISE.length - 1)];
      segment.mood = FLY_MOODS[flyNumber % FLY_MOODS.length];
      [rises, flyNumber, high] = [rises + 1, flyNumber + 1, segment.cruise];
    } else if (kind === "fall") {
      segment.floor = segmentList[number - 1]?.kind === "topple" ? 74 : FLOORS[Math.min(falls, FLOORS.length - 1)];          // the fallen rulers lie there
      [falls, high] = [falls + 1, segment.floor];
    } else if (kind === "chains") high = 108;
    else if (kind === "topple") high = 130;
    else if (kind === "ceiling") { segment.breaks = beatAfter(from, GATHER_BEATS); high = CEILING + 150; }
    else if (kind === "flock") { rises += 1; high = 160; }
    segment.endY = high;
  });
  const ceilingEvent = segmentList.find((segment) => segment.kind === "ceiling");
  const moodOf = (segment, t) => {
    const broken = ceilingEvent && t >= ceilingEvent.breaks;
    if (segment.kind === "ceiling") return broken ? "gold" : "blue";
    if (segment.kind === "flock") return "storm";
    if (segment.kind === "fall") return "white";
    if (segment.kind === "topple") return "ash";
    if (segment.kind === "chains") return "blood";
    if (segment.kind === "perch") return "blue";
    if (segment.kind === "end") return broken ? "gold" : "goldblue";
    return broken ? "gold" : segment.mood;
  };

  // 4. The way forward, added up from the speed. Falls and breaks are slow; the race before the falling rulers is fast
  const topple = segmentList.find((segment) => segment.kind === "topple");
  if (topple) {
    const long = topple.to - topple.from;
    topple.cut = beatAfter(topple.from + long * 0.34, 0);
    topple.race = beatAfter(topple.from + long * 0.48, 0);
    topple.side = beatAfter(topple.race + 3.3, 0);                 // from here the whole row is seen from far off
  }
  const speedAt = (t) => {
    const segment = segmentAt(t);
    if (segment.kind === "topple") return t > segment.race ? mix(30, 135, smooth(segment.race, segment.race + 1.2, t)) : 0;
    let speed = SPEED[segment.kind];
    if (segment.kind === "fly") speed = mix(14, speed, smooth(segment.from, segment.from + 1.6, t)) * (0.7 + song.read(song.intensity, t) * 0.55) + kickAt(t) * 12;
    return speed;
  };
  const wayList = [0];
  for (let frame = 1; frame <= (song.seconds + 2) * 30; frame += 1) wayList.push(wayList.at(-1) + speedAt(frame / 30) / 30);
  const wayAt = (t) => {
    const place = clamp(t * 30, 0, wayList.length - 2);
    const frame = Math.floor(place);
    return mix(wayList[frame], wayList[frame + 1], place - frame);
  };
  const great = topple ? {x: 0, z: -wayAt(topple.from) - 175, scale: 1.15} : null;
  if (ceilingEvent) ceilingEvent.hole = {x: 0, z: -wayAt(ceilingEvent.breaks), t: ceilingEvent.breaks, radius: 210};
  const flock = segmentList.find((segment) => segment.kind === "flock");
  if (flock) {
    flock.stroke = beatAfter(mix(flock.from, flock.to, 0.66), 0);
    flock.second = beatAfter(mix(flock.from, flock.to, 0.44), 0);
  }
  const chainsSegment = segmentList.find((segment) => segment.kind === "chains");
  const burstList = chainsSegment ? [4, 8, 11, 13].map((count) => beatAfter(chainsSegment.from, Math.min(count, Math.floor((chainsSegment.to - chainsSegment.from) / beatLength) - 1))) : [];

  // 5. The bird: where it is and how it stands, at any moment
  const strokeAt = (t, late = 0, deep = 1) => {           // one stroke in two beats: down fast from the beat, up slowly
    const beat = beatAt(t - late);
    const share = ((beat.number % 2 + 2) % 2 + beat.share) / 2;
    const [top, bottom] = [0.66 * deep, -0.52 * deep];
    return {lift: share < 0.22 ? mix(top, bottom, smooth(0, 0.22, share)) : mix(bottom, top, smooth(0.22, 1, share)), rising: share > 0.22 ? Math.sin(Math.PI * clamp((share - 0.22) / 0.78)) : 0};
  };
  const bankList = [];                            // where it banks hard: close by a wall, or between the fingers of the hand
  // The lens that sees the row go over from the side: close enough that a ruler fills two thirds of the picture, moving along as they fall
  function sideShot(t) {
    const late = t - topple.side;
    const z = (rows) => -(firstRow + rows) * ROW - late * 80;
    if (isTall) return {eye: new THREE.Vector3(-270, 200, z(-0.8)), look: new THREE.Vector3(50, 140, z(1.2)), fov: 46};        // more along the row, to fit
    return {eye: new THREE.Vector3(-430, 165, z(-0.3)), look: new THREE.Vector3(30, 140, z(1.9)), fov: 33};
  }

  function readBird(t) {
    const segment = segmentAt(t);
    const {kind, from, to, startY, endY} = segment;
    const since = t - from;
    const share = clamp(since / (to - from));
    const state = {segment, x: 0, y: startY, z: -wayAt(t), yaw: 0, pitch: 0, roll: 0, fold: 0, fan: 1, sweep: 0, legs: 0, grip: 0.5, tailFan: 0.45, tailPitch: 0,
                   headYaw: Math.sin(t * 0.7) * 0.12, headPitch: 0, flap: 1, deep: 1, shake: 0, heat: 0, eye: 1, raised: 0};
    if (kind === "fly") {
      const rise = smooth(0, 2.4, since);
      const dive = (at) => Math.exp(-(((since - at) / 1.3) ** 2));
      const long = to - from;
      const low = long > 9 ? dive(long * 0.56) : 0;
      state.y = mix(startY, segment.cruise, 1 - (1 - rise) ** 2) + Math.sin(since * 0.8) * 7 * rise - low * 34;
      state.x = (Math.sin(since * 0.55 + from) * 14 + Math.sin(since * 1.3) * 4) * smooth(1.2, 3, since);
      state.roll = -Math.cos(since * 0.55 + from) * 0.55 * smooth(1.2, 3, since);
      state.yaw = -Math.cos(since * 0.55 + from) * 0.14 * smooth(1.2, 3, since);
      state.pitch = (1 - rise) * 0.85 * smooth(0, 0.25, since) - (long > 9 ? (since - long * 0.56) * low * 0.55 : 0);
      state.fold = (1 - smooth(0, 0.16, since)) + low * 0.55 * smooth(long * 0.56 - 1.6, long * 0.56 - 0.6, since);
      state.deep = 1 + (1 - rise) * 0.45;
      for (const bank of bankList) {
        const near = Math.exp(-(((t - bank.t) / 0.85) ** 2));
        state.x = mix(state.x, bank.x, near);
        state.roll = mix(state.roll, bank.roll, near);
        state.fold = Math.max(state.fold, near * 0.22);
      }
      state.flap = 1 - clamp(state.fold * 1.3);
    } else if (kind === "fall") {                  // wings folded tight, nose down, it tumbles like a thrown dart
      const eased = smooth(0, 1, share) * 0.35 + share * share * 0.65;
      state.y = mix(startY, segment.floor, eased);
      state.x = Math.sin(since * 0.5 + from) * 6 * smooth(0, 1.5, since);
      const loose = smooth(0, 1.0, since) * (1 - smooth(to - from - 0.7, to - from, since) * 0.55);
      state.fold = smooth(0, 0.6, since) * 0.93;
      state.pitch = (-1.05 + Math.sin(since * 1.9) * 0.42) * loose;
      state.roll = (since * 1.7 + Math.sin(since * 0.9 + from) * 0.8) * loose;
      state.yaw = Math.sin(since * 1.1) * 0.7 * loose;
      state.flap = 1 - smooth(0, 0.4, since);
      state.headPitch = -0.15 * loose;
      state.fan = 0.7;
      state.tailFan = 0.15;
      state.legs = loose * 0.2;
      state.eye = mix(1, 0.6, loose);
    } else if (kind === "perch" || kind === "end") {
      const isEnd = kind === "end";
      state.y = PERCH_HIGH + FEET;
      state.pitch = 0.52;
      state.legs = 1;
      state.grip = 0.8;
      state.flap = 0;
      state.headPitch = -0.45;
      if (isEnd) {
        state.fold = smooth(1.5, 2.9, since);
        state.shake = smooth(0.2, 0.5, since) * (1 - smooth(1.2, 1.6, since));
        const turned = smooth(3, 4.1, since);
        state.headYaw = mix(0.75, -0.3, turned);
        state.headPitch = mix(-0.3, -0.52, turned);
        state.eye = 1 + smooth(3.8, 4.6, since) * 0.6;
      } else {
        const wake = smooth(from + 1, from + 2.2, t);
        state.fold = 1 - smooth(to - beatLength * 4, to - beatLength * 1.5, t) * 0.85;       // it opens them before it leaps
        state.eye = 0.12 + wake * 0.88 + kickAt(t) * 0.25 * wake;
        state.headYaw = Math.sin((t - 2) * 0.9) * 0.55 * smooth(2.2, 3.4, t);
        state.shake = smooth(3.6, 4, t) * (1 - smooth(4.7, 5.1, t));
      }
    } else if (kind === "chains") {
      const come = smooth(0, 2.2, since);
      state.y = mix(startY, 96, come) + burstList.filter((burst) => burst <= t).length * 3;
      state.pitch = 0.55 * come - 0.15;
      state.legs = 0.7;
      state.deep = 1.15;
      state.shake = kickAt(t) * 0.6;
      state.roll = burstList.reduce((sum, burst, number) => sum + (t > burst ? Math.exp(-(t - burst) * 3) * Math.sin((t - burst) * 11) * (number % 2 ? 0.24 : -0.24) : 0), 0);
      state.headPitch = -0.15;
      state.fold = smooth(to - beatLength * 2, to, t) * 0.45;
    } else if (kind === "topple") {
      const circle = clamp(since / (segment.race - from));
      const turn = Math.PI * 3 * (circle * 0.55 + smooth(0, 1, circle) * 0.45);
      const radius = 132 - Math.sin(Math.PI * circle) * 26;
      const gone = smooth(segment.race - 0.3, segment.race + 1.3, t);
      state.x = Math.sin(turn) * radius * (1 - gone);
      state.z = mix(great.z + Math.cos(turn) * radius, great.z - 140 - (wayAt(t) - wayAt(segment.race)), smooth(segment.race - 0.4, segment.race + 0.4, t));
      state.y = mix(mix(startY, 70, smooth(0, 1.2, since)), 290, smooth(0.12, 1, circle));
      state.y = mix(state.y, 92 + Math.sin(since * 2) * 8, gone);
      const travel = Math.atan2(-Math.cos(turn), Math.sin(turn));          // the yaw along the circle
      state.yaw = circle < 1 ? travel : travel * (1 - gone);
      state.roll = 0.75 * (1 - gone) * smooth(0, 1, since) + Math.sin(since * 1.6) * 0.45 * gone;
      state.pitch = 0.22 * (1 - gone) - Math.exp(-(((t - segment.race) / 0.8) ** 2)) * 0.5;
      state.fold = Math.exp(-(((t - segment.race) / 0.7) ** 2)) * 0.5;
      state.flap = 1 - state.fold;
      if (t >= segment.side) {
        // seen from the side: for the first half it flies close by the lens, low on the left, then it goes off towards the row
        const {eye: from_, look: to_} = sideShot(t);
        const way = to_.sub(from_).normalize();
        const right = new THREE.Vector3(-way.z, 0, way.x).normalize();
        const share = smooth(0.5, 1, (t - segment.side) / (segment.to - segment.side));
        const far = mix(isTall ? 92 : 82, 300, share);
        const spot = from_.addScaledVector(way, far).addScaledVector(right, -far * (isTall ? 0.06 : 0.3));
        state.x = spot.x;
        state.y = spot.y - far * 0.1 + Math.sin(since * 2) * 2;
        state.z = spot.z;
        state.yaw = 0.25;
        state.roll = -0.4 + Math.sin(since * 1.6) * 0.15;
        state.pitch = 0.05;
      }
    } else if (kind === "ceiling") {
      const {breaks, hole} = segment;
      const gather = clamp(since / (breaks - from));
      const after = Math.max(0, t - breaks);
      state.z = t < breaks ? -wayAt(t) : hole.z - (wayAt(t) - wayAt(breaks)) * smooth(0, 3, after);
      state.y = t < breaks ? mix(startY, CEILING - 58, gather ** 1.7) : CEILING - 58 + (endY - CEILING + 58) * (1 - Math.exp(-after * 0.95)) + Math.sin(after) * 6 * smooth(1, 3, after);
      const upright = smooth(0, 1.2, since) * (1 - smooth(breaks + 1.4, breaks + 3.4, t));
      const spear = smooth(from + beatLength * 3, breaks - 0.3, t) * (1 - smooth(breaks + 1.0, breaks + 2.2, t));
      state.pitch = upright * 1.42;
      state.fold = spear * 0.72;
      state.flap = 1 - spear;
      state.heat = spear;
      state.roll = t > breaks + 2.2 ? Math.sin(after * 0.9) * 0.25 : spear * Math.sin(t * 4) * 0.18 + spear * after * 3;
      state.shake = spear;
      state.deep = 1.3;
    } else if (kind === "flock") {                                         // it flies across the picture, banked, never turned to the lens
      state.y = mix(startY, 150, smooth(0, 2.5, since)) + Math.sin(since * 1.2) * 5;
      state.x = -since * 5;
      state.pitch = 0.14 + Math.sin(since) * 0.06;
      state.yaw = FLOCK_YAW + Math.sin(since * 0.5) * 0.12;
      state.headYaw = 0.2;
      state.roll = -0.36 + Math.sin(since * 0.9) * 0.12;
      state.deep = 1.1;
      state.legs = 0.25;
      state.eye = 1.3;
    }
    return state;
  }

  // 6. The world
  const sky = buildSky();
  const ground = buildGround(buildRandom(4));
  const ceiling = buildCeiling(random);
  scene.add(sky, ground.group, ceiling.group);
  scene.fog = new THREE.FogExp2(0x22385e, 0.001);
  const environmentDict = {};
  const pmrem = new THREE.PMREMGenerator(renderer);
  for (const [name, mood] of Object.entries(MOODS)) {
    const mirrored = new THREE.Scene();
    const half = buildSky();
    for (const key of ["zenith", "horizon", "below", "second"]) half.uniforms[key].value.set(mood[key]);
    half.uniforms.sunColour.value.set(mood.sun).multiplyScalar(2.2);
    half.uniforms.sunWay.value.set(-0.4, 0.55, -0.6).normalize();
    half.uniforms.cloudColour.value.set(mood.cloud);
    half.uniforms.cover.value = mood.cover;
    half.scale.setScalar(0.1);
    mirrored.add(half);
    for (const [x, y, z, size, power, tint] of [[-60, 70, -50, 16, 5, mood.sun], [80, 30, 40, 9, 1.5, mood.second], [20, 90, 60, 12, 2, mood.sun]]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(tint).multiplyScalar(power)}));
      lamp.position.set(x, y, z);
      mirrored.add(lamp);
    }
    environmentDict[name] = pmrem.fromScene(mirrored, 0.01, 1, 900).texture;
  }
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 220});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.06;
  const back = new THREE.DirectionalLight(0xffffff, 2);
  const fill = new THREE.DirectionalLight(0xffffff, 1);
  const blaze = new THREE.PointLight(0xff8a30, 0, 260, 1.1);
  const under = new THREE.DirectionalLight(0xffb860, 0);            // the sun through the broken ceiling, from below
  scene.add(hemisphere, key, key.target, fill, fill.target, back, back.target, blaze, under, under.target);

  // Clouds: a layer it falls through, more round the path of every fall, and a sea of them above the ceiling
  const layerRandom = buildRandom(9001);
  const layer = buildPuffs(Array.from({length: 190}, () => ({x: (layerRandom() - 0.5) * 1500, y: 6 + layerRandom() * 50, z: (layerRandom() - 0.5) * 1500, size: 60 + layerRandom() * 120})), {stretch: 0.3, strength: 0.55});
  const above = buildPuffs(Array.from({length: 130}, () => ({x: (layerRandom() - 0.5) * 3200, y: CEILING + 22 + layerRandom() * 40, z: (layerRandom() - 0.5) * 3200, size: 130 + layerRandom() * 260})), {stretch: 0.36, strength: 0.75});
  const fallSpots = [];
  for (const segment of segmentList.filter((item) => item.kind === "fall")) {
    for (let number = 0; number < 34; number += 1) {
      const t = mix(segment.from, segment.to, number / 34);
      const spot = readBird(t);
      const round = layerRandom() * Math.PI * 2;
      const far = 16 + layerRandom() * 80;
      fallSpots.push({x: spot.x + Math.cos(round) * far, y: spot.y - 18 + (layerRandom() - 0.5) * 60, z: spot.z + Math.sin(round) * far, size: 18 + layerRandom() * 44});
    }
  }
  const around = buildPuffs(fallSpots.length ? fallSpots : [{size: 0.001}], {stretch: 0.46, strength: 0.7});
  for (const puffs of [layer, above, around]) puffs.renderOrder = 2;
  scene.add(layer, above, around);

  // Mist low in the gorge of the middle river, so its depth is seen from above
  const mistRandom = buildRandom(212);
  const mist = buildPuffs(Array.from({length: 120}, (_, number) => {
    const z = (number / 120 - 0.5) * 3600;
    const wave = Math.PI * 2 / 900;
    return {x: 72 * Math.sin(z * wave) + 30 * Math.sin(z * wave * 2 + 1.3) + (mistRandom() - 0.5) * 26, y: -36 + mistRandom() * 16, z, size: 24 + mistRandom() * 34};
  }), {stretch: 0.3, strength: 0.42});
  mist.renderOrder = 2;
  scene.add(mist);

  // The air: shafts through the ceiling, rain or sparks by the mood, and streaks that rush past as it flies
  const shaftRandom = buildRandom(61);
  const shafts = buildShafts(Array.from({length: 16}, (_, number) => ({x: (number % 2 ? 1 : -1) * (40 + shaftRandom() * 230), y: CEILING, z: -number * 100 + 300, wide: 14 + shaftRandom() * 30, long: CEILING, lean: (shaftRandom() - 0.5) * 0.3})));
  const flood = buildShafts([{wide: 190, long: CEILING + 40}, {wide: 90, long: CEILING + 40, x: 40, lean: 0.1}]);
  const weather = buildStreaks(700, 5);
  const rush = buildStreaks(260, 6);
  const boltList = Array.from({length: 6}, (_, number) => buildLightning(number + 1));
  scene.add(shafts, flood, weather, rush, ...boltList);

  // The rulers in two rows. Those past the great one fall after it, one after the other
  const makeRuler = buildRulerMaker(buildRandom(77));
  const buildPlace = (isGreat) => {
    const tip = new THREE.Group();
    const ruler = makeRuler(isGreat);
    tip.add(ruler.group);
    scene.add(tip);
    return {tip, ruler};
  };
  const pool = Array.from({length: 16}, () => buildPlace(false));
  const rowSize = (row, side) => 0.92 + (Math.abs(Math.sin(row * 12.9898 + side * 4.1) * 43758.5453) % 1) * 0.2;
  const TURN = 0.72;                               // a ruler's turn from the front of the way, so that its seated form is read
  const firstRow = great ? Math.round(-great.z / ROW) : 0;
  const FALL_S = 1.7;
  // The rows stand while the lens looks back, then fall one after the other where the whole of it is seen from the side
  const fallStart = (row) => topple.side - 0.35 + (row - firstRow - 1) * 0.42;
  const tipAt = (row, t) => {                    // how far a ruler of the rows has tipped over, forwards
    if (!topple || row <= firstRow) return 0;
    const start = fallStart(row);
    const share = clamp((t - start) / FALL_S);
    return share ** 2.1 * 1.42 - (t > start + FALL_S ? Math.sin(Math.min(1, (t - start - FALL_S) * 3) * Math.PI) * 0.04 : 0);
  };
  const greatPlace = great ? buildPlace(true) : null;
  // Heads broken off, which tumble behind the racing falcon and fill the picture; two of them pass the lens, each on a beat
  const headList = !topple ? [] : [
    {pass: beatAfter(topple.race + 0.9, 0), size: 0.42}, {pass: beatAfter(topple.race + 2.2, 0), size: 0.5},
    {lane: -74, far: 170, high: 230, size: 0.8, late: 0}, {lane: 88, far: 230, high: 290, size: 1.0, late: 0.45}, {lane: 6, far: 300, high: 340, size: 1.1, late: 0.9},
  ].map((plan) => {
    const {tip, ruler} = buildPlace(false);
    ruler.bandList.forEach(({band, middle}, number) => {
      band.visible = number >= 5;
      band.position.y = middle - 268;              // it turns about the middle of its head
    });
    ruler.group.scale.setScalar(plan.size);
    return {...plan, tip, ruler};
  });

  // The crown seats, arches, walls and the hand
  const rock = buildRock(0x948b7e);                       // for laid blocks: arches and anchors
  const carved = buildRock(0x9c9384, {edged: false, rim: 0.7, streak: 0.8, side: THREE.DoubleSide});
  const obstacleList = [];
  const seatStart = buildCrownSeat(PERCH_HIGH, buildRandom(5), carved);
  const seatEnd = buildCrownSeat(PERCH_HIGH, buildRandom(5), carved);
  seatEnd.position.z = -wayAt(endFrom + 1);
  scene.add(seatStart, seatEnd);

  // 7. The views of the calm and loud flights, another one every eight beats
  const shotList = [];
  const bag = [];
  const FLY_VIEWS = ["court", "wall", "gaze", "back", "arch", "side", "wing", "court", "stone", "front", "wall", "talons", "hand", "dive"];
  for (const segment of segmentList.filter((item) => item.kind === "fly")) {
    let from = segment.from;
    let number = 0;
    while (from < segment.to - 0.6) {
      let to = beatAfter(from, number ? SHOT_BEATS : 6);
      if (segment.to - to < beatLength * 4) to = segment.to;
      let view = "rise";
      if (number) {
        if (!bag.length) bag.push(...FLY_VIEWS);
        view = bag.shift();
      }
      shotList.push({from, to, view, side: random() < 0.5 ? -1 : 1, segment});
      [from, number] = [to, number + 1];
    }
  }
  for (const shot of shotList) {
    const {view, side} = shot;
    shot.mark = onBeat(mix(shot.from, shot.to, 0.55));
    if (view === "wall") bankList.push({t: shot.mark, x: side * 15, roll: -side * 1.2});
    if (view === "hand") bankList.push({t: shot.mark, x: 0, roll: side * 0.75});
    const spot = readBird(shot.mark);
    let piece = null;
    if (view === "arch") piece = buildArch(Math.max(20, spot.y - 6), 33, buildRandom(obstacleList.length + 3), rock);
    else if (view === "hand") piece = buildHand(spot.y + 34, buildRandom(obstacleList.length + 21), carved);
    else if (view === "wall") piece = buildWall(spot.y, side, buildRandom(obstacleList.length + 41), carved);
    if (!piece) continue;
    piece.position.set(view === "wall" ? side * 30 : spot.x, 0, spot.z);
    piece.visible = false;
    scene.add(piece);
    obstacleList.push({piece, from: shot.from - 2.5, to: shot.to + 2.5});
  }

  // 8. The bird and what belongs to it
  const bird = buildBird();
  scene.add(bird.group);
  const fire = buildFire();
  scene.add(fire);
  const feather = buildFeatherShape();
  const DRIFT = 70;
  const drift = buildCopies(feather, buildSteel(0x454c59, {side: THREE.DoubleSide, rim: 0.9, roughness: 0.22}), Array.from({length: DRIFT}, () => ({})));
  drift.frustumCulled = false;
  scene.add(drift);
  const bondSpots = [[-52, -96, 34], [55, -96, 26], [-95, -40, -20], [98, -52, -36]];
  const chainsAt = chainsSegment ? readBird(chainsSegment.from + 3) : {x: 0, y: 100, z: 0};
  const bondList = chainsSegment ? bondSpots.map(([x, y, z], number) => ({far: new THREE.Vector3(x, Math.max(6, chainsAt.y + y), chainsAt.z + z), burst: burstList[number]})) : [];
  const bonds = chainsSegment ? buildBonds(bondList, random) : null;
  if (bonds) scene.add(bonds);
  const anchorList = [];
  for (const {far} of bondList) {
    for (let y = -60; y < far.y - 2; y += 6) anchorList.push({x: far.x, y: y + 3, z: far.z, w: 9 - (y % 18 ? 2 : 0), h: 5.8, d: 9 - (y % 18 ? 2 : 0), ry: y * 0.07, colour: 0xb0a696});
    anchorList.push({x: far.x, y: far.y, z: far.z, w: 12, h: 4, d: 12, colour: 0x968c7e});
  }
  if (anchorList.length) scene.add(buildCopies(new THREE.CylinderGeometry(0.62, 0.66, 1, 9), rock, anchorList, {shadow: true}));

  // Cracks in the faces of the rulers, one for each burst chain
  const chainsRow = Math.round(-chainsAt.z / ROW) + 1;
  const crackPlaceList = [[chainsRow, -1], [chainsRow, 1], [chainsRow + 1, -1], [chainsRow + 1, 1]];
  const crackList = burstList.map((burst, number) => {
    const crack = buildCrack(buildRandom(number + 40), {long: 56, thick: 2.4});
    const [row, side] = crackPlaceList[number];
    const size = rowSize(row, side);
    crack.position.set((number % 2 ? 6 : -6), 258, 3).multiplyScalar(size).applyAxisAngle(new THREE.Vector3(0, 1, 0), -side * TURN).add(new THREE.Vector3(side * SIDE, 0, -row * ROW));
    crack.rotation.y = -side * TURN;
    crack.scale.setScalar(size);
    scene.add(crack);
    return {crack, burst, row, side};
  });

  // 9. The events' parts
  const debrisList = [];
  const dustList = [];
  const sparkList = [];
  const flashList = [];
  const starList = [];
  const burstAt = (t, {x, y, z}, count, {spread = 20, size = 14, life = 2.4, tone = 1, speed = 24, rise = 4} = {}) => {
    for (let number = 0; number < count; number += 1) {
      const way = [random() - 0.5, random() - 0.5, random() - 0.5];
      dustList.push({t: t + random() * 0.15, x: x + way[0] * spread, y: y + way[1] * spread * 0.6, z: z + way[2] * spread, size: size * (0.6 + random() * 0.8), life: life * (0.7 + random() * 0.6), tone, vx: way[0] * speed * 2, vy: way[1] * speed + rise, vz: way[2] * speed * 2});
    }
  };
  const rubbleAt = (t, {x, y, z}, count, {spread = 30, size = 5, speed = 40, up = 25, life = 4.5} = {}) => {
    for (let number = 0; number < count; number += 1) {
      debrisList.push({t: t + random() * 0.35, x: x + (random() - 0.5) * spread, y: y + (random() - 0.5) * spread * 0.5, z: z + (random() - 0.5) * spread,
                       vx: (random() - 0.5) * speed * 2, vy: random() * up, vz: (random() - 0.5) * speed * 2, size: size * (0.4 + random() ** 2 * 1.8), life: life * (0.7 + random() * 0.6)});
    }
  };
  // The shock wave as the wings snap open after a fall: a ring of torn cloud and sparks that runs outwards
  const snapList = segmentList.filter((segment, number) => number && segment.kind !== "end" && segment.kind !== "chains" && segment.kind !== "fall" && ["fall", "chains", "perch"].includes(segmentList[number - 1].kind)).map((segment) => segment.from);
  for (const t of snapList) {
    const spot = readBird(t + 0.05);
    for (let number = 0; number < 64; number += 1) {
      const turn = (number / 64) * Math.PI * 2 + random() * 0.1;
      const speed = 110 + random() * 70;
      dustList.push({t, x: spot.x + Math.cos(turn) * 14, y: spot.y - 5 + random() * 4, z: spot.z + Math.sin(turn) * 14, size: 5 + random() * 10, life: 0.8 + random() * 0.5, tone: 1.1, vx: Math.cos(turn) * speed, vz: Math.sin(turn) * speed, vy: -8});
    }
    sparkList.push({x: spot.x, y: spot.y, z: spot.z, t, colour: 0xbfe0ff, count: 170, speed: 110, life: 0.6, size: 1});
    flashList.push({t, spot: new THREE.Vector3(spot.x, spot.y - 8, spot.z), power: 1});
  }
  for (const [number, {far, burst}] of bondList.entries()) {
    const near = new THREE.Vector3(number % 2 ? 6 : -6, -3, number > 1 ? -3 : 1).add(new THREE.Vector3(chainsAt.x, chainsAt.y, chainsAt.z));
    const spot = near.lerp(far, 0.12);
    sparkList.push({x: spot.x, y: spot.y, z: spot.z, t: burst, colour: 0xffa030, count: 380, speed: 70, life: 1, size: 1.2}, {x: spot.x, y: spot.y, z: spot.z, t: burst, colour: 0xfff0c0, count: 16, speed: 10, life: 0.3, size: 4});
    flashList.push({t: burst, spot: spot.clone(), power: 1.3});
    const [row, side] = crackPlaceList[number];
    rubbleAt(burst, {x: side * (SIDE - 24), y: 250, z: -row * ROW}, 34, {spread: 30, size: 4.5, speed: 14, up: 8});
    burstAt(burst, {x: side * (SIDE - 24), y: 250, z: -row * ROW}, 7, {spread: 24, size: 20, speed: 8, rise: -6, tone: 0.8});
  }
  const slashList = [];
  if (topple) {
    const {from, cut, race} = topple;
    for (let t = beatAfter(from, 2); t < cut; t = beatAfter(t, 2)) {
      const spot = readBird(t);
      const toLens = new THREE.Vector3(spot.x - great.x, 0, spot.z - great.z).normalize();
      const slash = buildSlash();
      slash.position.set(great.x + toLens.x * 58, spot.y - 6, great.z + toLens.z * 58);
      slash.rotation.set(0, Math.atan2(toLens.x, toLens.z), (slashList.length % 2 ? 1 : -1) * 0.22);
      scene.add(slash);
      slashList.push({slash, t});
      sparkList.push({x: slash.position.x, y: slash.position.y, z: slash.position.z, t, colour: 0xffa030, count: 600, speed: 85, life: 1.1, size: 2.6});
      burstAt(t, slash.position, 8, {spread: 60, size: 16, speed: 14, tone: 0.8});
      rubbleAt(t, slash.position, 30, {spread: 50, size: 4.5, speed: 34});
      flashList.push({t, spot: slash.position.clone(), power: 0.8});
    }
    for (let number = 0; number < 6; number += 1) {
      const t = cut + number * beatLength / 2;
      const y = 60 + number * 45;
      rubbleAt(t, {x: great.x, y, z: great.z + 30}, 40, {spread: 100, size: 6, speed: 46});
      sparkList.push({x: great.x, y, z: great.z + 40, t, colour: 0xff8a20, count: 700, speed: 90, life: 1.6, size: 3.4});
    }
    // The first ruler comes down forwards: its head breaks on the ground behind the falcon, and the wave of dust catches it up
    const impact = race + 2.1;
    const head = {x: 0, y: 14, z: great.z - 285};
    rubbleAt(impact, head, 260, {spread: 90, size: 9, speed: 90, up: 120});
    burstAt(impact, head, 40, {spread: 110, size: 44, life: 2.4, speed: 60, rise: 24, tone: 0.8});
    sparkList.push({...head, t: impact, colour: 0xffa030, count: 1400, speed: 130, life: 1.6, size: 4});
    flashList.push({t: impact, spot: new THREE.Vector3(head.x, 40, head.z), power: 2.4});
    for (let number = 0; number < 16; number += 1) {
      const t = impact + number * 0.07;
      const spot = readBird(impact + 0.75);
      const z = mix(head.z, spot.z - 20, number / 15);
      burstAt(t, {x: (random() - 0.5) * 80, y: 40 + number * 3.4, z}, 5, {spread: 44, size: 27, life: 1.7, speed: 30, rise: 10, tone: 0.75});
    }
    for (let number = 1; number < 6; number += 1) {                          // where the falling heads of the rows strike the ground
      const row = firstRow + number;
      const t = fallStart(row) + FALL_S - 0.05;
      if (t > topple.to) continue;
      for (const side of [-1, 1]) {
        const spot = {x: side * 50, y: 14, z: -row * ROW - 250};
        sparkList.push({...spot, t, colour: 0xffa030, count: 600, speed: 100, life: 1.5, size: 5});
        burstAt(t, spot, 20, {spread: 80, size: 40, life: 3, speed: 40, rise: 16, tone: 0.8});
        rubbleAt(t, spot, 70, {spread: 60, size: 9, speed: 70, up: 90});
        flashList.push({t, spot: new THREE.Vector3(spot.x, 30, spot.z), power: 1.5});
      }
    }
  }
  if (ceilingEvent) {
    const {hole, breaks, from} = ceilingEvent;
    const spot = {x: hole.x, y: CEILING - 6, z: hole.z};
    rubbleAt(breaks, spot, 210, {spread: 160, size: 8, speed: 100, up: 80, life: 5});
    rubbleAt(breaks + 0.9, {...spot, y: CEILING - 40}, 100, {spread: 260, size: 7, speed: 14, up: 2, life: 6});
    burstAt(breaks + 0.6, {...spot, y: CEILING - 60}, 10, {spread: 300, size: 12, life: 1.8, speed: 100, rise: 0, tone: 0.55});
    for (let number = 0; number < 10; number += 1) {                  // sparks from the rim of the hole, so the middle stays clear round the bird
      const turn = (number / 10) * Math.PI * 2;
      sparkList.push({x: spot.x + Math.cos(turn) * 110, y: spot.y, z: spot.z + Math.sin(turn) * 110, t: breaks, colour: 0xffb030, count: 130, speed: 110, life: 2.2, size: 1.5});
    }
    flashList.push({t: breaks, spot: new THREE.Vector3(spot.x, spot.y - 40, spot.z), power: 1.2});
    for (let t = from + beatLength * 3; t < breaks; t += beatLength) {
      const at = readBird(t);
      sparkList.push({x: at.x, y: at.y - 8, z: at.z, t, colour: 0xff8020, count: 160, speed: 30, life: 1.0, size: 1.6});
    }
    for (let number = 0; number < 9; number += 1) {                    // the star of cracks round the hole
      const crack = buildCrack(buildRandom(number + 300), {long: 300 + (number % 3) * 60, thick: 3.2, colour: [2.2, 1.35, 0.5]});
      const spoke = new THREE.Group();
      spoke.position.set(hole.x - 18, CEILING - 14, hole.z - 33);                  // behind the bird, as the lens under it sees it
      spoke.rotation.y = (number / 9) * Math.PI * 2 + 0.2;
      crack.rotation.x = -Math.PI / 2;
      spoke.add(crack);
      scene.add(spoke);
      starList.push(crack);
    }
    flood.position.set(hole.x, CEILING + 20, hole.z);
  }
  // The light that bursts in behind the falcon at the break, so that it stands dark in the middle of the star
  const burstGlow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {power: {value: 0}}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float power; varying vec2 vAt;
      void main() {
        float far = length(vAt);
        float ray = 0.75 + 0.25 * sin(atan(vAt.y, vAt.x) * 14.0) * sin(atan(vAt.y, vAt.x) * 5.0 + 1.0);
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * power * (pow(max(1.0 - far, 0.0), 1.6) * 1.1 + pow(max(1.0 - far / ray, 0.0), 0.7) * 0.25), 1.0);
      }`,
  }));
  burstGlow.scale.setScalar(130);
  burstGlow.visible = false;
  if (ceilingEvent) burstGlow.position.set(ceilingEvent.hole.x - 18, CEILING + 30, ceilingEvent.hole.z - 33);
  scene.add(burstGlow);
  if (flock) {
    const spot = readBird(flock.from);
    for (let number = 0; number < 9; number += 1) {
      const at = {x: (random() - 0.5) * 380, y: 8, z: spot.z - 200 - random() * 340};
      burstAt(flock.from + number * 0.25, at, 8, {spread: 60, size: 30, life: 3, speed: 20, rise: 18, tone: 0.8});
      rubbleAt(flock.from + number * 0.25, at, 30, {spread: 40, size: 6, speed: 40, up: 60});
      sparkList.push({...at, t: flock.from + number * 0.25, colour: 0x7fb8ff, count: 220, speed: 55, life: 1.6, size: 3});
    }
    // its one beat drives a wall of air out to the horizon that sweeps the clouds away
    const middle = readBird(flock.stroke);
    for (let number = 0; number < 90; number += 1) {
      const turn = (number / 90) * Math.PI * 2;
      const speed = 330 + random() * 60;
      dustList.push({t: flock.stroke + 0.2, x: Math.cos(turn) * 60, y: 26 + random() * 10, z: middle.z - 200 + Math.sin(turn) * 60, size: 30 + random() * 30, life: 2.2, tone: 1.2, vx: Math.cos(turn) * speed, vz: Math.sin(turn) * speed});
    }
    flashList.push({t: flock.stroke, spot: new THREE.Vector3(0, 60, spot.z - 420), power: 1.1});
  }
  sparkList.sort((one, two) => one.t - two.t);
  const debris = buildDebris(debrisList, random, buildRock(0x8a847a, {edged: false}), buildShard(9));
  const dust = buildBursts(dustList, {strength: 0.72});
  const sparks = buildSparks(sparkList, random, {drag: 1.4, fall: 22});
  const birds = flock ? buildFlock(10000, buildRandom(12)) : null;
  scene.add(debris, dust, sparks);
  if (birds) scene.add(birds);

  // 10. The camera
  const spot = new THREE.Vector3();
  const headSpot = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const stretch = isTall ? 1.22 : 1;
  let trail = null;                                 // the lens comes a little behind the bird
  const rel = (state, x, y, z) => eye.set(trail.x + x * stretch, trail.y + y * stretch, trail.z + z * stretch);
  const aim = (state, x, y, z) => look.set(state.x + x, state.y + y, state.z + z);
  let roll = 0;
  let fov = 55;

  function flyView(t, state) {
    const shot = shotList.findLast((item) => item.from <= t && item.segment === state.segment) ?? shotList[0];
    const since = t - shot.from;
    const {side, view, mark} = shot;
    const held = readBird(mark);
    if (view === "rise") {                                // the first view after the wings open: from above and ahead, it tears up to the lens
      const start = readBird(shot.from + 0.02);
      eye.set(start.x + side * (28 - since * 3), mix(start.y, state.y, 0.82) + 11, state.z - 32 - since * 2);
      aim(state, 0, 0, -1);
      fov = 60;
    } else if (view === "court") {                        // low behind it: the rulers stand on both sides ahead, and it is small before them
      rel(state, side * (13 - since * 2), -7 + since * 0.8, 32 + since * 2);
      aim(state, 0, 13, -60);
      roll = state.roll * 0.3;
      fov = 68;
    } else if (view === "gaze") {                         // ahead and under it, looking back past it at the rulers it left
      rel(state, side * (17 - since * 2), -10 + since, -27 + since * 2);
      aim(state, -side * 3, 4, 6);
      roll = -state.roll * 0.3;
      fov = 66;
    } else if (view === "back") {
      rel(state, side * (7 - since * 1.4), 7 + since * 0.6, 21 + since);
      aim(state, 0, 5, -36);
      roll = state.roll * 0.55;
      fov = 68;
    } else if (view === "side") {
      rel(state, side * 30, -5 + since * 1.4, -17 + since * 4);
      aim(state, 0, 3, -5);
      fov = 54;
    } else if (view === "front") {
      rel(state, side * (14 - since * 2), -6 + since, -31 + since * 2.5);
      aim(state, 0, 2, -2);
      fov = 58;
    } else if (view === "wall") {                         // behind it as it banks past the broken wall, which rushes by
      eye.set(trail.x - side * 17, trail.y + 4 - since, trail.z + 25);
      aim(state, side * 3, 1, -20);
      roll = state.roll * 0.35;
      fov = 70;
    } else if (view === "talons") {
      rel(state, side * 16, -18 + since, -8 + since * 1.5);
      aim(state, 0, -0.5, -3);
      fov = 58;
    } else if (view === "wing") {                         // one spread wing across the picture: the equalizer
      if (isTall) {
        eye.set(state.x + side * 14, state.y + 48, state.z + 10 - since);
        aim(state, side * 12, 0, -0.5);
        upward.set(side, 0, -0.25);
      } else {
        eye.set(state.x + side * 14.5, state.y + 28 - since, state.z + 17);
        aim(state, side * 12, 0, -0.5);
      }
      fov = 54;
    } else if (view === "stone") {                        // from beside a ruler's face, as the bird shoots past
      const row = Math.round(-held.z / ROW);
      eye.set(side * (SIDE - 74), 258, -row * ROW + 30);
      eye.lerp(spot.set(state.x + side * 46, state.y + 14, state.z - 30), 0.45);
      aim(state, 0, 2, -3);
      fov = clamp(2 * Math.atan(21 / eye.distanceTo(look)) * 180 / Math.PI, 20, 56);
    } else if (view === "arch") {                        // close behind it, so it is large while the arch opens round it and passes
      rel(state, side * (8 - since), 3, 26);
      aim(state, 0, 3, -18);
      fov = 68;
    } else if (view === "hand") {                        // close behind it and below, through between the fingers
      rel(state, side * (11 - since), -7, 27);
      aim(state, 0, 4, -18);
      fov = 70;
    } else if (view === "dive") {
      rel(state, side * 8, 34 - since * 2, 17);
      aim(state, 0, -3, -8);
      roll = since * 0.2 * side;
      fov = 60;
    }
  }

  const NEARER = {court: 0.66, wall: 0.68, rise: 0.66, arch: 0.72, hand: 0.8, side: 0.56, talons: 0.85, dive: 0.45, chains: 0.8, ceiling: 0.7, flock: 0.72};

  function placeCamera(t, state) {
    const {segment} = state;
    const {kind, from, to} = segment;
    const since = t - from;
    const share = clamp(since / (to - from));
    trail = readBird(Math.max(from, t - 0.07));
    camera.up.set(0, 1, 0);
    upward.set(0, 1, 0);
    roll = 0;
    fov = 55;
    if (kind === "fly") flyView(t, state);
    else if (kind === "perch") {
      if (t < onBeat(3.3)) {                         // out of the dark, close to its head as the eye lights
        eye.set(17 - t * 1.5, state.y + 0.2, -16 + t * 0.4);
        look.set(0, state.y + 2.2, -5);
        fov = isTall ? 38 : 40;
      } else {
        const out = smooth(onBeat(3.3), to, t);
        eye.set(mix(-24, -40, out) * stretch, state.y - 9 - out * 6, mix(-28, -48, out) * stretch);
        look.set(0, state.y + mix(1, 5, out), -1);
        fov = 54;
      }
    } else if (kind === "chains") {
      const cut = beatAfter(from, 6);
      const cut2 = beatAfter(from, 10);
      if (t < cut) { rel(state, -36 + since * 3, -15, -30); aim(state, 0, 0, -1); fov = 60; }
      else if (t < cut2) { rel(state, 23, -9 + (t - cut), -15); aim(state, 0, -2, -2.5); fov = isTall ? 56 : 50; }          // close: the head, the legs, the name on the link
      else if (t < beatAfter(from, 14)) {
        const [row, side] = crackPlaceList[2];
        const size = rowSize(row, side);
        eye.set(state.x - side * 16, state.y - 4, state.z + 38 - (t - cut2) * 4);
        look.set(state.x + side * 4, state.y + 12, state.z - 30).lerp(spot.set(side * SIDE, 225 * size, -row * ROW), 0.1);
        fov = 66;
      } else { rel(state, 24, -13, -42); aim(state, 0, 4, -2); fov = 58; }
    } else if (kind === "fall") {                      // one take: from above and behind, past the tumbling falcon to the ground that comes
      const turn = from * 1.7 + since * 0.16;
      rel(state, Math.sin(turn) * 13, 25 - share * 7, Math.cos(turn) * 13 + 7);
      aim(state, 0, -7, -3);
      roll = since * 0.07;
      fov = 58 - share * 6;
    } else if (kind === "topple") {
      const {cut, race} = segment;
      if (t < beatAfter(from, 6)) {                     // low and far: the giant, and the bird starting up round it
        eye.set(-62, 24 + since * 6, great.z + 345 - since * 8);
        look.set(great.x, 165, great.z).lerp(spot.set(state.x, state.y, state.z), 0.4);
        fov = 60;
      } else if (t < cut) {                              // beside the bird as it cuts
        // the lens hangs towards the middle of the way from the bird, since further out it would stand in a ruler of the side rows
        eye.set(state.x * 0.68, state.y - 8, state.z + 40 * stretch);
        const round_ = Math.hypot(eye.x - great.x, eye.z - great.z);
        if (round_ < 126) eye.set(great.x + (eye.x - great.x) * 126 / round_, eye.y, great.z + (eye.z - great.z) * 126 / round_);           // nor inside the great one
        look.set(state.x, state.y - 1, state.z - (isTall ? 3 : 6));
        fov = isTall ? 76 : 64;
      } else if (t < race) {                             // the slices part, their cuts aglow
        eye.set(56 - (t - cut) * 6, 70, great.z + 300);                   // between the rows: further out it would stand in a ruler
        look.set(0, 180, great.z);
        look.lerp(spot.set(state.x, state.y, state.z), 0.25);
        fov = 66;
      } else if (t < segment.side) {                     // ahead of the bird, looking back: the head comes down behind it and fills the picture
        const late = t - race;
        rel(state, -13 + late * 4, -5 + late, -35 - late * 2);
        aim(state, 0, mix(26, 9, smooth(1.2, 2.3, late)), 70);
        look.lerp(spot.set(state.x, state.y, state.z), isTall ? 0.62 : 0.3);
        fov = 66;
      } else {                                           // far off at the side: the row goes over, and the falcon is a spark before it
        const shot = sideShot(t);
        eye.copy(shot.eye);
        look.copy(shot.look);
        fov = shot.fov;
      }
    } else if (kind === "ceiling") {
      const {breaks, hole} = segment;
      if (t < from + beatLength * 4) { rel(state, 26, 28, 40); aim(state, 0, 12, -12); fov = 66; }
      else if (t < breaks - beatLength * 2) { rel(state, 40, -28 - (t - from), 24); aim(state, 0, -2, 0); fov = 60; }
      else if (t < breaks + 3.4) {                       // one take from below: the dark, the break, and up through it into the morning
        const late = Math.max(0, t - breaks);
        rel(state, 20 - late * 3, -48 + late * 6, 36 - late * 2);
        aim(state, 0, mix(12, 6, smooth(0, 3, late)), mix(-6, -24, smooth(1.6, 3.4, late)));
        fov = 72;
      } else if (t < breaks + 5.8) {                     // low behind it: the open sky, the stars, the huge sun
        const late = t - breaks - 3.4;
        rel(state, -11 + late * 2, -9 + late, 28 + late * 2);
        aim(state, 0, 9, -34);
        roll = -0.08 + late * 0.03;
        fov = 74;
      } else {
        const late = t - breaks - 5.8;
        rel(state, 42 - late * 2, 12, -30 + late);
        aim(state, -2, -18, 2);                          // the broken edge of the ceiling far below
        fov = 68;
      }
    } else if (kind === "flock") {
      // The lens stays low on one side of its way, so one wing of birds stands near and huge over it and the other runs far off
      const first = onBeat(from + (to - from) * 0.22);
      if (t < first) {                                    // behind it and above, as the birds rise
        eye.set(state.x + 30, state.y + 12, state.z + 30);
        look.set(state.x - 12, state.y - 14, state.z - 20);
        fov = 68;
      } else if (t < segment.second - 0.3) {              // ahead of it and under it
        eye.set(state.x - 26 * stretch, state.y - 17, state.z + 26 * stretch);
        look.set(state.x - 2, state.y + 6, state.z - 6);
        fov = 70;
      } else {                                            // lower, drawing back as the two wings close over it
        const late = t - segment.second;
        eye.set(state.x - (15 + late * 1.2) * stretch, state.y - 13, state.z + (33 + late * 0.8) * stretch);
        look.set(state.x - 2, state.y + 13, state.z - 14);
        fov = 66;
        if (isTall) {                                     // from behind and under the near wing: it fills the top, the far one runs down into the distance
          eye.set(state.x + 24 + late, state.y - 17, state.z + 30 + late);
          look.set(state.x - 7, state.y + 13, state.z - 12);
          fov = 74;
        }
      }
    } else if (kind === "end") {
      const near = smooth(2.2, to - from - 1.2, since);
      rel(state, mix(-32, -10, near), mix(-3, 2, near), mix(-50, -26, near));
      aim(state, 0, mix(0, 2.6, near), -3);
      fov = mix(50, isTall ? 36 : 40, near);
    }
    // A wide picture comes closer in the views where the falcon would be small: lens and aim shrink round the bird, so the framing stays
    const close = isTall ? 1 : (kind === "fly" ? NEARER[shotList.findLast((item) => item.from <= t && item.segment === segment)?.view] : NEARER[kind]) ?? 1;
    spot.set(trail.x, trail.y, trail.z);
    eye.sub(spot).multiplyScalar(close).add(spot);
    look.sub(spot).multiplyScalar(close).add(spot);
    // Shaking: on each beat, with the speed, and much at a burst and a snap
    let shake = kickAt(t) * (kind === "fly" ? 0.5 : 0.2) + (kind === "fly" || kind === "topple" ? speedAt(t) / 420 : 0);
    for (const {t: at, power} of flashList) if (t >= at) shake += Math.exp(-(t - at) * 4) * power * 0.65;
    const distance = eye.distanceTo(look);
    eye.x += Math.sin(t * 61) * shake * distance * 0.0055;
    eye.y += Math.cos(t * 53) * shake * distance * 0.0055;
    eye.y = Math.max(kind === "fall" ? 6 : 8, eye.y);
    camera.position.copy(eye);
    camera.up.copy(upward);
    camera.lookAt(look);
    camera.rotateZ(roll);
    camera.fov = fov * (1 - kickAt(t) * 0.025);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  const colour = new THREE.Color();
  const second = new THREE.Color();
  const flow = new THREE.Vector3();
  const blend = (one, two, share, into) => into.set(one).lerp(second.set(two), share);
  const part = new THREE.Object3D();
  const driftSeed = Array.from({length: DRIFT}, () => [random(), random(), random(), random()]);
  const mirrorDict = {white: 0.55, ash: 0.35};              // how strongly the stone mirrors the sky, where it is not 1.15
  const sunDict = {blood: [0.3, 0.14, -1], ash: [0.3, 0.14, -1],goldblue: [-0.35, 0.2, -1], gold: [0.06, 0.13, -1]};

  // Light and air: the mood of this moment, fading over from the one before at each change. Before the ceiling breaks, the light is pressed out
  function paint(t, state, bolt) {
    const segment = state.segment;
    const name = moodOf(segment, t);
    const changes = [segment.from, segment.kind === "ceiling" ? segment.breaks : -9];
    const change = Math.max(...changes.filter((at) => at <= t));
    const before = change > 0.1 ? moodOf(segmentAt(change - 0.05), change - 0.05) : name;
    const share = smooth(change - 0.001, change + 0.3, t);
    const [one, two] = [MOODS[before], MOODS[name]];
    const press = segment.kind === "ceiling" && t < segment.breaks ? smooth(segment.breaks - beatLength * 2.4, segment.breaks - beatLength * 1.2, t) : 0;
    const dim = 1 - press * 0.72;
    const clear = segment.kind === "flock" ? smooth(segment.stroke + 0.2, segment.stroke + 1.6, t) : 0;
    const {uniforms} = sky;
    for (const [uniform, field] of [["zenith", "zenith"], ["horizon", "horizon"], ["below", "below"], ["sunColour", "sun"], ["cloudColour", "cloud"], ["second", "second"]]) blend(one[field], two[field], share, uniforms[uniform].value).multiplyScalar(dim);
    uniforms.sunWay.value.set(...(sunDict[name] ?? [0.1, 0.3, -1])).normalize();
    uniforms.sunSize.value = mix(one.disc, two.disc, share);
    uniforms.steep.value = mix(one.steep ?? 1, two.steep ?? 1, share);
    uniforms.stars.value = mix(one.stars, two.stars, share);
    uniforms.cover.value = mix(one.cover, two.cover, share) * (1 - clear * 0.82);
    uniforms.time.value = t;
    uniforms.flash.value = bolt;
    blend(one.fog, two.fog, share, scene.fog.color).multiplyScalar(dim);
    scene.fog.density = mix(one.thick, two.thick, share) * (1 + press * 1.4) * (1 - clear * 0.4);
    scene.environment = environmentDict[share < 0.5 ? before : name];
    scene.environmentIntensity = mix(mirrorDict[before] ?? 1.15, mirrorDict[name] ?? 1.15, share) * dim;
    stoneLight.indirect.value = mix(one.indirect, two.indirect, share);
    blend(one.fill[0], two.fill[0], share, fill.color);
    fill.intensity = mix(one.fill[1], two.fill[1], share) * (1 + kickAt(t) * 0.3) * dim;
    blend(one.ambient[0], two.ambient[0], share, hemisphere.color);
    blend(one.ambient[1], two.ambient[1], share, hemisphere.groundColor);
    hemisphere.intensity = mix(one.ambient[2], two.ambient[2], share) * dim;
    blend(one.key[0], two.key[0], share, key.color);
    key.intensity = mix(one.key[1], two.key[1], share) * (1 + kickAt(t) * 0.18 + bolt * 0.9) * dim;
    blend(one.back ?? one.rim, two.back ?? two.rim, share, back.color);       // `back`: where the light from behind is not the rim's colour
    blend(one.rim, two.rim, share, birdLight.rim.value);
    stoneLight.rim.value.copy(birdLight.rim.value).multiplyScalar((0.14 + kickAt(t) * 0.08) * dim);
    birdLight.rim.value.multiplyScalar(0.24 + kickAt(t) * 0.12);
    blend(one.lava, two.lava, share, stoneLight.lava.value).multiplyScalar(dim * (0.85 + kickAt(t) * 0.45));
    back.intensity = 0.8 * dim;
    for (const puffs of [layer, above, around, dust, mist]) {
      blend(one.light, two.light, share, puffs.uniforms.light.value).multiplyScalar(dim);
      blend(one.shade, two.shade, share, puffs.uniforms.shade.value).multiplyScalar(dim);
      puffs.uniforms.haze.value.copy(scene.fog.color);
      puffs.uniforms.time.value = t;
      puffs.uniforms.bird.value.set(state.x, state.y, state.z);
    }
    layer.uniforms.strength.value = 0.55 * (1 - clear);
    shafts.uniforms.colour.value.copy(key.color);
    shafts.uniforms.power.value = mix(one.shaft, two.shaft, share) * (1 + kickAt(t) * 0.7) * dim;
    shafts.uniforms.time.value = t;
    return {ember: mix(one.ember, two.ember, share), mood: two, name, press};
  }

  const bandNow = (t) => (share) => clamp(song.bandAt(t, share) * 1.05);

  function draw(t, now) {
    const state = readBird(t);
    const {segment} = state;
    const {kind} = segment;
    const bandOf = bandNow(t);

    // Lightning, where the sky is stormy: a fork on each fourth beat
    const beat = beatAt(t);
    const stormy = moodOf(segment, t) === "blue" && kind !== "perch" && kind !== "ceiling" || kind === "flock";
    const boltBeat = beat.number - (beat.number % 4);
    const boltAge = t - (pulseList[Math.max(0, boltBeat)]?.t ?? 0);
    const bolt = stormy && boltAge < 0.34 ? Math.exp(-boltAge * 9) * (boltAge > 0.09 && boltAge < 0.14 ? 0.25 : 1) : 0;
    const {ember, mood, name, press} = paint(t, state, bolt);
    // At the break the falcon is a dark spear before the star of cracks: its own lights and the lights on it go out for that moment
    const dark = segment.kind === "ceiling" ? smooth(segment.breaks - 0.15, segment.breaks, t) * (1 - smooth(segment.breaks + 0.35, segment.breaks + 0.8, t)) : 0;
    for (const light of [key, fill, back, hemisphere]) light.intensity *= 1 - dark * 0.94;
    scene.environmentIntensity *= 1 - dark * 0.9;
    birdLight.rim.value.multiplyScalar(1 - dark * 0.8);
    // Before that the machine's rings glow at their edges and the falcon burns; after it the sun lights it and the torn stone from below
    const burning = segment.kind === "ceiling" ? smooth(segment.breaks - beatLength * 5, segment.breaks - beatLength * 3, t) * (1 - smooth(segment.breaks - 0.15, segment.breaks, t)) : 0;
    const risen = segment.kind === "ceiling" ? smooth(segment.breaks + 0.35, segment.breaks + 0.8, t) * (1 - smooth(segment.breaks + 3.6, segment.breaks + 4.6, t)) : 0;
    under.intensity = risen * 4.2;
    under.position.set(state.x + 18, state.y - 60, state.z - 30);
    under.target.position.set(state.x, state.y, state.z);

    // The falcon: the stroke of its wings, its body that rises as they come down
    const strokes = [0, 0.05, 0.1].map((late) => strokeAt(t, late, state.deep));
    const flap = state.flap;
    const rest = [0.16, 0.1, 0.02];
    const lift = strokes.map((stroke, bone) => mix(rest[bone], stroke.lift * (bone ? 0.82 : 1), flap));
    const fold = clamp(state.fold + strokes[1].rising * 0.22 * flap);
    const fan = state.fan * mix(1, 1 - strokes[0].rising * 0.4, flap);
    bird.group.position.set(state.x, state.y - strokeAt(t, 0.07, 1).lift * 2.6 * flap, state.z);
    bird.group.rotation.set(state.pitch - strokes[2].lift * 0.09 * flap, state.yaw, state.roll, "YXZ");
    birdLight.heat.value = Math.max(state.heat, burning * 1.2, risen * 0.35) * (0.7 + kickAt(t) * 0.5) * (1 - dark);
    const speed = speedAt(t);
    const hang = kind === "fall" ? {x: 0, y: 0.12, z: 1} : {x: 0, y: -1 + clamp(speed / 90) * 0.75, z: 0.12 + clamp(speed / 60)};
    bird.pose({lift, fold, fan, sweep: 0, tailFan: state.tailFan + kickAt(t) * 0.25, tailPitch: -strokes[2].lift * 0.12 * flap, headYaw: state.headYaw, headPitch: state.headPitch - state.pitch * (kind === "ceiling" || kind === "fall" ? 0 : 0.3),
               legs: state.legs, grip: state.grip, band: bandOf, glow: (kind === "fall" ? 0.25 : 1.15) * (1 - dark), eye: state.eye, time: t, shake: state.shake, hang,
               flutter: kind === "perch" || kind === "end" ? 0.05 : kind === "fall" ? 0.7 : 0.3, raised: state.raised, bass: clamp(bandOf(0.04) * 0.8 + kickAt(t) * 0.5) * (1 - dark)});
    placeCamera(t, state);

    // The lights that follow it: the key from above and the side of the lens, the rim from behind it
    spot.set(state.x, state.y, state.z);
    const toLens = headSpot.copy(camera.position).sub(spot).normalize();
    key.position.copy(spot).add(look.set(toLens.x * 46 - toLens.z * 60, 42, toLens.z * 46 + toLens.x * 60));       // from one side of the lens
    key.target.position.copy(spot);
    fill.position.copy(spot).add(look.set(toLens.x * 6 + toLens.z * 70, -24, toLens.z * 6 - toLens.x * 70));        // and from the other, low, so it reaches the machine above
    fill.target.position.copy(spot);
    back.position.copy(spot).add(look.set(-toLens.x * 60, 34 - toLens.y * 20, -toLens.z * 60));
    back.target.position.copy(spot);
    if (kind === "flock" && t > segment.second - 0.3) back.intensity = 0.7;           // there it stands dark before the wing
    let strongest = 0;
    for (const flash of flashList) {
      const power = t >= flash.t && t - flash.t < 1.5 ? flash.power * Math.exp(-(t - flash.t) * 4) : 0;
      if (power <= strongest) continue;
      strongest = power;
      blaze.position.copy(flash.spot);
    }
    blaze.intensity = strongest * 420;
    if (state.heat > 0.1 && strongest < 0.3) {
      blaze.position.set(state.x, state.y - 10, state.z);
      blaze.intensity = state.heat * 130;
    }

    blaze.intensity *= 1 - dark;

    // Fire behind the spear
    bird.group.getWorldDirection(upward);
    fire.position.set(state.x, state.y, state.z).addScaledVector(upward, -4);
    fire.quaternion.copy(bird.group.quaternion);
    fire.scale.set(5.5, 5.5, 46 + kickAt(t) * 16);
    fire.show(t, Math.max(state.heat, burning) * 0.75 * (1 - dark));

    // Feathers it loses as it falls: they rise past it and past the lens
    const falling = kind === "fall";
    drift.visible = falling;
    if (falling) {
      const since = t - segment.from;
      for (let number = 0; number < DRIFT; number += 1) {
        const [a, b, c, d] = driftSeed[number];
        const high = ((c * 70 + since * (14 + d * 22)) % 70) - 30;
        const along = clamp((high + 30) / 70);                                  // higher ones lean towards the lens
        part.position.set(mix(state.x, camera.position.x, along * a) + (b - 0.5) * 30 + Math.sin(since * 2 + d * 9) * 2, state.y + high, mix(state.z, camera.position.z, along * a) + (d - 0.5) * 28);
        part.rotation.set(since * (b - 0.5) * 3 + c * 6, since * (c - 0.5) * 2.4 + d * 6, since * (a - 0.5) * 3);
        part.scale.set(0.45 + c * 0.45, 0.8, 1.5 + d * 2).multiplyScalar(smooth(0.2, 0.9, since));
        if (part.position.distanceTo(camera.position) < 9) part.scale.setScalar(0);
        part.updateMatrix();
        drift.setMatrixAt(number, part.matrix);
      }
      drift.instanceMatrix.needsUpdate = true;
    }

    // Chains that hold it
    if (bonds) {
      bonds.visible = kind === "chains" || (t >= chainsSegment.to && t < burstList.at(-1) + 1.4);
      if (bonds.visible) {
        const nearList = [bird.cuffList[0], bird.cuffList[1]].map((cuff) => cuff.getWorldPosition(new THREE.Vector3()));
        nearList.push(bird.readWing(-1, 0.66, new THREE.Vector3()), bird.readWing(1, 0.66, new THREE.Vector3()));
        bonds.show(t, nearList);
      }
    }

    // The rulers. Where the falling row is seen from the side, the near row stands out of the way
    const sideView = kind === "topple" && t >= segment.side;
    const centre = Math.round(-camera.position.z / ROW);
    pool.forEach(({tip, ruler}, number) => {
      const side = number % 2 ? 1 : -1;
      const row = centre - 2 + Math.floor(number / 2);
      const size = rowSize(row, side);
      tip.visible = !(sideView && side < 0);
      tip.position.set(side * SIDE, 0, -row * ROW);
      tip.rotation.set(-tipAt(row, t), 0, side * tipAt(row, t) * 0.46);        // forwards and into the way
      ruler.group.rotation.y = -side * TURN;
      ruler.group.scale.setScalar(size);
      ruler.light(bandOf, falling ? 0.3 : 1);
    });
    if (greatPlace) {
      const {tip, ruler} = greatPlace;
      tip.visible = t > topple.from - 7 && !sideView;
      for (const head of headList) {
        const since = t - topple.race;
        head.tip.visible = since > 0 && t < topple.side;
        if (!head.tip.visible) continue;
        if (head.pass) {                                 // past the side of the lens at its beat, from far behind the bird
          const to = t - head.pass;
          head.tip.visible = Math.abs(to) < 1.3;
          head.tip.position.set(camera.position.x - 56,camera.position.y - 2 - to * 14 - to * to * 8, camera.position.z + 30 - to * 165);
        } else {                                         // tumbling down behind it, coming closer
          const age = Math.max(0, since - head.late);
          head.tip.position.set(state.x + head.lane, head.high - 17 * age * age, camera.position.z + head.far - age * 30);
          head.tip.visible = age > 0 && head.tip.position.y > -40;
        }
        // the empty face turned to the lens and the crown mostly upwards, rolling over slowly, so each is read as a head
        const roll = head.pass ? t - head.pass : since - head.late;
        head.tip.rotation.set(0.25 + roll * 0.4, Math.PI + Math.sin(head.size * 9) * 0.5 + roll * 0.25, (head.pass || head.lane < 0 ? 0.5 : -0.5) + roll * 0.3);
        head.ruler.light(bandOf, 1);
      }
      tip.position.set(great.x, 0, great.z);
      // Cut into slices that part along the cuts; then the whole of it comes down forwards behind the falcon
      const over = clamp((t - topple.race + 0.2) / 2.3);
      tip.rotation.x = -(over ** 2) * 1.52;
      ruler.group.scale.setScalar(great.scale);
      ruler.bandList.forEach(({band, middle}, number) => {
        const late = Math.max(0, t - topple.cut - number * 0.09);
        const way = number % 2 ? 1 : -1;
        const slide = smooth(0, 1.1, late);
        const fallen = smooth(topple.race + 2.0, topple.race + 2.5, t);
        band.position.set(way * slide * (5 + number * 2.6) + way * fallen * number * 6, middle + slide * number * 4.5, -fallen * number * 3);
        band.rotation.set(-fallen * number * 0.07, way * slide * 0.1, way * (slide * 0.06 + fallen * 0.1));
      });
      ruler.light(bandOf, t > topple.cut ? Math.max(0, 1 - (t - topple.cut)) : 1);
      ruler.cut(t > topple.cut ? smooth(topple.cut, topple.cut + 0.15, t) * Math.exp(-(t - topple.cut) * 0.13) * (1 + kickAt(t) * 0.4) * (1 - smooth(topple.race, topple.race + 1.6, t)) : 0);
    }
    for (const {crack, burst, row} of crackList) {
      crack.show(smooth(burst, burst + 0.5, t), 0.55 + kickAt(t) * 0.6 + Math.exp(-Math.max(0, t - burst) * 2) * 1.5);
      if (tipAt(row, t) > 0.05) crack.visible = false;
    }
    for (const {slash, t: at} of slashList) {
      slash.show(t >= at ? Math.exp(-(t - at) * 3.2) * 1.3 : 0);
      slash.scale.set(115, 26 + 22 * smooth(at, at + 0.4, t), 1);
    }
    for (const {piece, from, to} of obstacleList) piece.visible = t > from && t < to;
    seatStart.visible = t < segmentList[1].from + 6;
    seatEnd.visible = kind === "end";

    // The ceiling, its star of cracks and the flood of light through it
    const barAge = beat.number < 0 ? 9 : t - pulseList[beat.number - (beat.number % 4)].t;            // it sinks a little on each bar, and lifts again
    const sink = 9 * smooth(0, 0.12, barAge) * Math.exp(-barAge * 1.8);
    ceiling.show(t, camera, bandOf, kickAt(t), ceilingEvent && kind !== "end" ? ceilingEvent.hole : null, press * 30 + sink, scene.fog.color, burning * (0.8 + kickAt(t) * 0.6), spot.set(state.x, state.y, state.z));
    ceiling.group.visible = kind !== "flock";
    if (ceilingEvent) {
      const {breaks} = ceilingEvent;
      for (const crack of starList) {
        crack.show(kind === "ceiling" && t < breaks + 0.95 ? smooth(breaks - beatLength * 1.3, breaks, t) : 0, (0.6 + smooth(breaks - 0.3, breaks, t) * 0.5) * (1 - smooth(breaks + 0.2, breaks + 0.95, t) * 0.8));
      }
      const poured = kind === "ceiling" ? smooth(breaks + 0.8, breaks + 1.3, t) * Math.exp(-Math.max(0, t - breaks - 1.3) * 0.5) : 0;
      burstGlow.material.uniforms.power.value = kind === "ceiling" ? smooth(breaks - 0.6, breaks, t) * (1 - smooth(breaks + 0.15, breaks + 0.55, t)) * 0.72 : 0;
      burstGlow.visible = burstGlow.material.uniforms.power.value > 0.01;
      flood.visible = poured > 0.01;
      flood.uniforms.colour.value.set(0xffdca0);
      flood.uniforms.power.value = poured * 0.13;
      flood.uniforms.time.value = t;
    } else flood.visible = false;
    shafts.visible = kind !== "flock" && !(ceilingEvent && t >= ceilingEvent.breaks);
    shafts.position.set(0, 0, Math.round(camera.position.z / 200) * 200);

    // The ground, the sky and the clouds
    ground.show(t, camera, ember, scene.fog.color);
    sky.position.copy(camera.position);
    const wrap = (value, middle, span) => Math.round((middle - value) / span) * span;
    layer.position.set(wrap(0, camera.position.x, 1500), 0, wrap(0, camera.position.z, 1500));
    above.position.set(wrap(0, camera.position.x, 3200), 0, wrap(0, camera.position.z, 3200));
    mist.position.z = Math.round(camera.position.z / 900) * 900;
    above.visible = camera.position.y > CEILING + 10;
    layer.visible = !["perch", "end", "ceiling"].includes(kind);        // the climb begins low, and the lens must not sit in it
    around.visible = falling;

    // Rain or sparks by the mood, and the streaks of speed
    const [airTone, airWay] = mood.air;
    weather.visible = kind !== "end";
    flow.set(6, airWay < 0 ? -95 : falling ? 46 : 14, airWay < 0 ? 24 : 0);
    weather.show({t, middle: camera.position, flow, long: airWay < 0 ? 0.035 : 0.022, colour: colour.set(airTone).multiplyScalar(0.55 + kickAt(t) * 0.7), thick: airWay < 0 ? 0.07 : 0.11, span: 55});
    rush.visible = (kind === "fly" || (kind === "topple" && t > segment.race) || (kind === "ceiling" && t > segment.from + 1.5)) && speed + state.heat * 60 > 20;
    if (rush.visible) {
      if (kind === "ceiling") flow.set(0, -150, 0);
      else flow.set(0, 0, speed * 2.2);
      rush.show({t, middle: camera.position, flow, long: 0.07, colour: colour.copy(key.color).multiplyScalar(0.22 + kickAt(t) * 0.3), thick: 0.09, span: 46});
    }
    boltList.forEach((fork, number) => {
      fork.visible = bolt > 0.2 && number === ((boltBeat / 4) % boltList.length + boltList.length) % boltList.length;
      if (!fork.visible) return;
      const side = (boltBeat / 4) % 2 ? 1 : -1;
      fork.position.set(camera.position.x + side * (260 + (boltBeat % 7) * 50), -20, camera.position.z - 900 - (boltBeat % 5) * 90);
      if (kind === "flock") fork.position.x = camera.position.x + side * (520 + (boltBeat % 7) * 40);
    });

    if (birds) {
      const inFlock = kind === "flock";
      birds.visible = inFlock;
      if (inFlock) {
        birds.uniforms.haze.value.copy(scene.fog.color);
        // The two wings lie level from the falcon's shoulders, a little behind it and above, along the way it flies
        const ahead = look.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
        headSpot.set(state.x, state.y + 7, state.z).addScaledVector(ahead, -13);
        birds.show({u: clamp((t - segment.from) / (segment.to - segment.from)), t, foot: spot.set(0, 0, state.z - 240), middle: headSpot, ahead,
                    beat: clamp((t - segment.stroke) / (beatLength * 4)), swell: clamp(beatAt(t).age / beatLength), pulse: kickAt(t), bandOf, wide: isTall ? 430 : 520});
      }
    }
    debris.show(t, camera.position, spot.set(state.x, state.y, state.z), state.segment.kind === "ceiling" ? 24 : 0);
    dust.show(t);
    sparks.show(t);
    stage.bloom.strength = 0.42 + strongest * 0.14 + now.kick * 0.08 + (name === "gold" ? 0.05 : 0);
    stage.render(t, Math.min(0.5, strongest * 0.3 + now.drop * 0.2 + (kind === "fly" ? kickAt(t) * 0.12 : 0)));
  }

  // Whether the bird's head is outside the picture: what a viewer's eye follows must never be cut off
  function probe() {
    const sceneFov = camera.fov;
    if (isTall) camera.fov = Math.min(95, sceneFov * 1.35);
    camera.updateProjectionMatrix();
    let found = null;
    for (const read of [bird.readHead, bird.readBeak]) {
      read(headSpot).project(camera);
      if (Math.abs(headSpot.x) > 0.96 || Math.abs(headSpot.y) > 0.96 || headSpot.z > 1) found = `${segmentList.indexOf(segmentAt(lastT))}:${segmentAt(lastT).kind}(${headSpot.x.toFixed(1)},${headSpot.y.toFixed(1)})`;
    }
    camera.fov = sceneFov;
    camera.updateProjectionMatrix();
    return found;
  }
  let lastT = 0;

  // How much of the picture's width the bird spans, from wing tip to wing tip and head, and in which view of which kind of segment
  function span() {
    const sceneFov = camera.fov;
    if (isTall) camera.fov = Math.min(95, sceneFov * 1.35);
    camera.updateProjectionMatrix();
    const xList = [bird.readHead, bird.readBeak, (into) => bird.readWing(-1, 1, into), (into) => bird.readWing(1, 1, into), (into) => into.copy(bird.group.position)]
      .map((read) => clamp(read(headSpot).project(camera).x, -1, 1));
    camera.fov = sceneFov;
    camera.updateProjectionMatrix();
    const segment = segmentAt(lastT);
    const view = segment.kind === "fly" ? (shotList.findLast((item) => item.from <= lastT && item.segment === segment) ?? shotList[0]).view : segment.kind;

    return {view, share: (Math.max(...xList) - Math.min(...xList)) / 2};
  }

  // Whether the lens has free room round it: nothing solid within `REACH` in fourteen directions, and the ground well below
  const REACH = 4;
  const ray = new THREE.Raycaster();
  const wayList14 = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]].flatMap((way) => [new THREE.Vector3(...way).normalize(), new THREE.Vector3(...way).normalize().negate()]);
  function room() {
    if (camera.position.y - groundAt(camera.position.x, camera.position.z) < 3) return "the ground";
    const solidList = [];
    scene.updateMatrixWorld();
    scene.traverseVisible((part) => {
      if (!part.isMesh || !part.material.isMeshStandardMaterial || part === drift) return;
      for (let above = part; above; above = above.parent) if (above === bird.group || above === ground.floor) return;
      if (part.isInstancedMesh) part.boundingSphere = null;
      solidList.push(part);
    });
    const sideList = solidList.map((part) => part.material.side);
    for (const part of solidList) part.material.side = THREE.DoubleSide;
    ray.far = REACH;
    let found = null;
    for (const way of wayList14) {
      ray.set(camera.position, way);
      const hit = ray.intersectObjects(solidList, false)[0];
      if (hit) {
        const {color} = hit.object.material;
        found = `${hit.object.isInstancedMesh ? "copies" : "mesh"}#${color.getHexString()}@${hit.distance.toFixed(1)}/${hit.point.x.toFixed(0)},${hit.point.y.toFixed(0)},${(hit.point.z - camera.position.z).toFixed(0)}`;
        break;
      }
    }
    solidList.forEach((part, number) => { part.material.side = sideList[number]; });

    return found && `${segmentAt(lastT).kind}:${span().view}:${found}`;
  }

  return {draw(t, now) { lastT = t; draw(t, now); }, probe, span, room,
    plan: {events: eventList.map(({kind, from, to}) => ({kind, from: +from.toFixed(2), to: +to.toFixed(2)})),
           segments: segmentList.map(({kind, from, startY, endY}) => `${from.toFixed(1)} ${kind} ${Math.round(startY)}>${Math.round(endY)}`),
           shots: shotList.map(({from, view}) => `${from.toFixed(1)} ${view}`), bursts: burstList.map((t) => +t.toFixed(2)), beat: +beatLength.toFixed(3)}};
}
