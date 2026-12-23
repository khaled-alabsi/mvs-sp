// A mechanical falcon under a sky city of stone rulers. In each loud part it flies, its wings beating on the beat; in each silence they fold and it
// falls slowly through cloud; on the first beat after, they snap open and it tears upwards. The feathers of its wings are the equalizer. In the three
// loudest parts, in an order `random` picks, it cuts down the largest ruler and the row falls with it, it breaks through the ceiling into the first
// open sky, or every broken chain rises as a bird and they stand as one wing across the horizon. At the end it sits on the last broken crown.
//
// The way goes along -z. Where the bird is, how it stands and what it does are all worked out from the time, so any moment can be drawn alone.
import * as THREE from "three";
import {buildBird, buildFeatherShape} from "../kit/wings-bird.js";
import {birdLight, buildCopies, buildRock, buildSteel} from "../kit/wings-glsl.js";
import {CEILING, ROW, SIDE, buildArch, buildCeiling, buildCrownSeat, buildGround, buildHand, buildPuffs, buildRulerMaker, buildSky} from "../kit/wings-world.js";
import {buildBonds, buildBursts, buildCrack, buildDebris, buildFire, buildFlock, buildSlash} from "../kit/wings-events.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";

const QUIET_SHARE = 0.57;            // a part below this share of the loudest part's level is a silence: 0.38 is one in this song, 0.50 is not
const EVENT_SHARE = 0.95;            // of the loudest part's level, for an extreme event (the design of the effect)
const EVENT_LEAST_S = 6;             // a shorter loud part has no room for an event
const END_S = 7.6;                   // the last seconds: on the broken crown
const SHOT_BEATS = 8;
const GATHER_BEATS = 8;              // of speed before the ceiling breaks
const PERCH_HIGH = 118;              // where the crown seat's top is
const FEET = 5.6;                    // from the bird's middle down to its talons as it sits
const CRUISE = [92, 118, 138, 160, 178, 196, 214, 230];          // each rise higher
const FLOORS = [62, 50, 40, 31, 23, 17, 12, 10];                  // each fall deeper
const SPEED = {perch: 0, chains: 0, fly: 66, fall: 7, topple: 0, ceiling: 16, flock: 10, end: 0};

// The light of each mood. `key` is [colour, strength], `ambient` [from above, from below, strength]
const MOODS = {
  under: {zenith: 0x232e2b, horizon: 0x93a596, below: 0x2f3a33, sun: 0xd8ecd0, cloud: 0x55685c, fog: 0x718478, thick: 0.00125, key: [0xf4f0e4, 2.3], ambient: [0xbccac4, 0x34302c, 1.0], rim: 0x9fc4b0, stars: 0, cover: 0.62, light: 0xb9c8bc, shade: 0x46584f, ember: 0.8},
  ember: {zenith: 0x1d1a22, horizon: 0xd98a4a, below: 0x3a2620, sun: 0xffb066, cloud: 0x6a3d32, fog: 0x8c6048, thick: 0.00125, key: [0xffc08a, 2.6], ambient: [0xc0a090, 0x3a241c, 0.9], rim: 0xffa050, stars: 0, cover: 0.56, light: 0xf2b078, shade: 0x5a3a34, ember: 1.5},
  white: {zenith: 0x5f7079, horizon: 0xd2dbda, below: 0x78868a, sun: 0xffffff, cloud: 0xb4c0c2, fog: 0xaab7ba, thick: 0.0016, key: [0xf4f8ff, 2.0], ambient: [0xdbe6ec, 0x4a5256, 0.95], rim: 0xbfd4de, stars: 0, cover: 0.7, light: 0xe6ecec, shade: 0x8b999c, ember: 0.15},
  storm: {zenith: 0x070c22, horizon: 0x4a74b8, below: 0x101a30, sun: 0x5f7cac, cloud: 0x1f2f58, fog: 0x27406e, thick: 0.0007, key: [0xaecbff, 2.6], ambient: [0x7090d0, 0x10142a, 1.0], rim: 0x7fb0ff, stars: 0, cover: 0.75, light: 0x6f8cc8, shade: 0x16203c, ember: 0.6},
  gold: {zenith: 0x141c4a, horizon: 0xe09038, below: 0x4a2c12, sun: 0xd89c4c, cloud: 0xa8582a, fog: 0x8c5c34, thick: 0.0005, key: [0xffd28a, 2.4], ambient: [0xb0a0d0, 0x6a4420, 0.85], rim: 0xffc060, stars: 1, cover: 0.4, light: 0xffd28a, shade: 0x7a4a48, ember: 0.3},
};
const FLY_MOODS = ["under", "under", "ember", "under", "storm", "ember"];

export function buildWings({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  const stage = buildStage(renderer, {fov: 55, glow: 0.45, glowRadius: 0.55, glowFrom: 0.86, tallWider: 1.35, contrast: 0.32});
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

  // 2. The segments: what the bird does from when to when
  const segmentList = [];
  song.parts.forEach((part, place) => {
    const [from, to] = [place ? onBeat(part.t) : 0, song.parts[place + 1] ? onBeat(song.parts[place + 1].t) : song.seconds];
    let kind = part.level < loudest * QUIET_SHARE ? "fall" : "fly";
    if (!place) kind = "perch";
    else if (kind === "fall" && !segmentList.some((item) => item.kind === "chains")) kind = "chains";
    for (const [start, end] of [[from, Math.min(to, endFrom)]]) {
      if (end - start < 0.3) continue;
      const event = eventList.find((item) => (start + end) / 2 >= item.from && (start + end) / 2 < item.to);
      if (event) { if (!segmentList.includes(event)) segmentList.push(event); }
      else if (segmentList.at(-1)?.kind === kind && !segmentList.at(-1).isEvent) segmentList.at(-1).to = end;
      else segmentList.push({kind, from: start, to: end});
    }
  });
  segmentList.push({kind: "end", from: endFrom, to: song.seconds + 1});
  segmentList.forEach((segment, number) => { segment.to = segmentList[number + 1]?.from ?? segment.to; });
  const segmentAt = (t) => segmentList.findLast((segment) => segment.from <= t) ?? segmentList[0];

  // 3. The heights: every rise higher than the one before it, every fall deeper
  let [high, rises, falls, flyNumber] = [PERCH_HIGH + FEET, 0, 0, 0];
  for (const segment of segmentList) {
    const {kind, from, to} = segment;
    segment.startY = high;
    if (kind === "fly") {
      segment.cruise = CRUISE[Math.min(rises, CRUISE.length - 1)];
      segment.mood = FLY_MOODS[flyNumber % FLY_MOODS.length];
      [rises, flyNumber, high] = [rises + 1, flyNumber + 1, segment.cruise];
    } else if (kind === "fall") {
      segment.floor = FLOORS[Math.min(falls, FLOORS.length - 1)];
      if (segmentList[segmentList.indexOf(segment) - 1]?.kind === "topple") segment.floor = 74;          // the fallen rulers lie there, so this fall ends above them
      [falls, high] = [falls + 1, segment.floor];
    } else if (kind === "chains") high = 112;
    else if (kind === "topple") high = 130;
    else if (kind === "ceiling") { segment.breaks = beatAfter(from, GATHER_BEATS); high = CEILING + 150; }
    else if (kind === "flock") { rises += 1; high = 160; }
    segment.endY = high;
  }
  const ceilingEvent = segmentList.find((segment) => segment.kind === "ceiling");
  const moodOf = (segment, t) => {
    const broken = ceilingEvent && t >= ceilingEvent.breaks;
    if (segment.kind === "ceiling") return broken ? "gold" : "under";
    if (segment.kind === "flock") return "storm";
    if (broken && segment.kind !== "topple") return "gold";
    if (segment.kind === "fall") return "white";
    if (segment.kind === "topple" || segment.kind === "chains") return "ember";
    return segment.mood ?? (segment.kind === "perch" ? "under" : "gold");
  };

  // 4. The way forward, added up from the speed. Falls and breaks are slow; the race before the falling rulers is fast
  const topple = segmentList.find((segment) => segment.kind === "topple");
  if (topple) {
    const long = topple.to - topple.from;
    topple.cut = beatAfter(topple.from + long * 0.4, 0);
    topple.race = beatAfter(topple.from + long * 0.55, 0);
  }
  const speedAt = (t) => {
    const segment = segmentAt(t);
    if (segment.kind === "topple") return t > segment.race ? mix(30, 135, smooth(segment.race, segment.race + 1.2, t)) : 0;
    let speed = SPEED[segment.kind];
    if (segment.kind === "fly") speed = mix(14, speed, smooth(segment.from, segment.from + 1.6, t)) * (0.7 + song.read(song.intensity, t) * 0.55) + kickAt(t) * 9;
    return speed;
  };
  const wayList = [0];
  for (let frame = 1; frame <= (song.seconds + 2) * 30; frame += 1) wayList.push(wayList.at(-1) + speedAt(frame / 30) / 30);
  const wayAt = (t) => {
    const place = clamp(t * 30, 0, wayList.length - 2);
    const frame = Math.floor(place);
    return mix(wayList[frame], wayList[frame + 1], place - frame);
  };
  const great = topple ? {x: 0, z: -wayAt(topple.from) - 175, scale: 1.2} : null;
  if (ceilingEvent) ceilingEvent.hole = {x: 0, z: -wayAt(ceilingEvent.breaks), t: ceilingEvent.breaks, radius: 190};
  const flock = segmentList.find((segment) => segment.kind === "flock");
  if (flock) flock.stroke = beatAfter(mix(flock.from, flock.to, 0.66), 0);
  const chainsSegment = segmentList.find((segment) => segment.kind === "chains");
  const burstList = chainsSegment ? [4, 8, 11, 13].map((count) => beatAfter(chainsSegment.from, Math.min(count, Math.floor((chainsSegment.to - chainsSegment.from) / beatLength) - 1))) : [];

  // 5. The bird: where it is and how it stands, at any moment
  const strokeAt = (t, late = 0, deep = 1) => {           // one stroke in two beats: down fast from the beat, up slowly
    const beat = beatAt(t - late);
    const share = ((beat.number % 2 + 2) % 2 + beat.share) / 2;
    const [top, bottom] = [0.66 * deep, -0.52 * deep];
    return {lift: share < 0.22 ? mix(top, bottom, smooth(0, 0.22, share)) : mix(bottom, top, smooth(0.22, 1, share)), rising: share > 0.22 ? Math.sin(Math.PI * clamp((share - 0.22) / 0.78)) : 0};
  };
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
      state.x = (Math.sin(since * 0.55 + from) * 17 + Math.sin(since * 1.3) * 4) * smooth(1.2, 3, since);
      state.roll = -Math.cos(since * 0.55 + from) * 0.3 * smooth(1.2, 3, since);
      state.yaw = -Math.cos(since * 0.55 + from) * 0.12 * smooth(1.2, 3, since);
      state.pitch = (1 - rise) * 0.85 * smooth(0, 0.25, since) - (long > 9 ? (since - long * 0.56) * low * 0.55 : 0);
      state.fold = (1 - smooth(0, 0.16, since)) + low * 0.55 * smooth(long * 0.56 - 1.6, long * 0.56 - 0.6, since);
      state.deep = 1 + (1 - rise) * 0.45;
      state.flap = 1 - state.fold;
    } else if (kind === "fall") {
      const eased = smooth(0, 1, share) * 0.35 + share * share * 0.65;
      state.y = mix(startY, segment.floor, eased);
      state.x = Math.sin(since * 0.5 + from) * 6 * smooth(0, 1.5, since);
      const loose = smooth(0, 1.1, since) * (1 - smooth(to - from - 0.9, to - from, since) * 0.6);
      state.fold = smooth(0, 0.8, since) * 0.56;                                   // half closed, and blown up over its back
      state.raised = smooth(0, 1.2, since) * (0.95 + Math.sin(since * 2.3) * 0.2 + Math.sin(t * 19) * 0.03);
      state.roll = Math.sin(since * 0.75 + from) * 1.05 * loose;
      state.pitch = (-0.55 + Math.sin(since * 0.53) * 0.3) * loose;
      state.yaw = Math.sin(since * 0.4) * 0.6 * loose;
      state.flap = 1 - smooth(0, 0.5, since);
      state.headPitch = -0.2 * loose;
      state.fan = 0.8;
      state.tailFan = 0.25;
      state.legs = loose * 0.45;
      state.eye = mix(1, 0.45, loose);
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
        state.eye = 1 + smooth(3.8, 4.6, since) * 0.5;
      } else {
        const wake = smooth(from + 1, from + 2.2, t);
        state.fold = 1 - smooth(to - beatLength * 4, to - beatLength * 1.5, t) * 0.85;       // it opens them before it leaps
        state.eye = 0.12 + wake * 0.88 + kickAt(t) * 0.25 * wake;
        state.headYaw = Math.sin((t - 2) * 0.9) * 0.55 * smooth(2.2, 3.4, t);
        state.shake = smooth(3.6, 4, t) * (1 - smooth(4.7, 5.1, t));
      }
    } else if (kind === "chains") {
      const come = smooth(0, 2.2, since);
      state.y = mix(startY, 100, come) + burstList.filter((burst) => burst <= t).length * 3;
      state.pitch = 0.55 * come - 0.15;
      state.legs = 0.7;
      state.deep = 1.15;
      state.flap = 1;
      state.shake = kickAt(t) * 0.6;
      state.roll = burstList.reduce((sum, burst, number) => sum + (t > burst ? Math.exp(-(t - burst) * 3) * Math.sin((t - burst) * 11) * (number % 2 ? 0.24 : -0.24) : 0), 0);
      state.headPitch = -0.15;
      const never = smooth(to - beatLength * 2, to, t);
      state.fold = never * 0.45;
    } else if (kind === "topple") {
      const circle = clamp(since / (segment.race - from));
      const turn = Math.PI * 3 * (circle * 0.55 + smooth(0, 1, circle) * 0.45);
      const radius = 138 - Math.sin(Math.PI * circle) * 28;
      const gone = smooth(segment.race - 0.3, segment.race + 1.3, t);
      state.x = Math.sin(turn) * radius * (1 - gone);
      state.z = mix(great.z + Math.cos(turn) * radius, great.z - 140 - (wayAt(t) - wayAt(segment.race)), smooth(segment.race - 0.4, segment.race + 0.4, t));
      state.y = mix(mix(startY, 70, smooth(0, 1.2, since)), 300, smooth(0.12, 1, circle));
      state.y = mix(state.y, 128 + Math.sin(since * 2) * 8, gone);
      const travel = Math.atan2(-Math.cos(turn), Math.sin(turn));          // the yaw along the circle
      state.yaw = circle < 1 ? Math.atan2(-Math.cos(turn), Math.sin(turn)) : travel * (1 - gone);
      state.roll = 0.62 * (1 - gone) * smooth(0, 1, since) + Math.sin(since * 1.6) * 0.3 * gone;
      state.pitch = 0.22 * (1 - gone) - Math.exp(-(((t - segment.race) / 0.8) ** 2)) * 0.5;
      state.fold = Math.exp(-(((t - segment.race) / 0.7) ** 2)) * 0.5;
      state.flap = 1 - state.fold;
    } else if (kind === "ceiling") {
      const {breaks, hole} = segment;
      const gather = clamp(since / (breaks - from));
      const after = Math.max(0, t - breaks);
      state.x = 0;
      state.z = t < breaks ? -wayAt(t) : hole.z - (wayAt(t) - wayAt(breaks)) * smooth(0, 3, after);
      state.y = t < breaks ? mix(startY, CEILING - 8, gather ** 1.7) : CEILING - 8 + (endY - CEILING + 8) * (1 - Math.exp(-after * 1.25)) + Math.sin(after) * 6 * smooth(1, 3, after);
      const upright = smooth(0, 1.2, since) * (1 - smooth(breaks + 0.6, breaks + 2.4, t));
      const spear = smooth(from + beatLength * 3, breaks - 0.3, t) * (1 - smooth(breaks + 0.5, breaks + 1.5, t));
      state.pitch = upright * 1.42;
      state.fold = spear * 0.72;
      state.flap = 1 - spear;
      state.heat = spear;
      state.roll = spear * after * 5 + (t < breaks ? spear * Math.sin(t * 3) * 0.2 : 0);
      state.roll = t > breaks + 1.5 ? Math.sin(after * 0.9) * 0.25 : spear * Math.sin(t * 4) * 0.18;
      state.shake = spear;
      state.deep = 1.3;
    } else if (kind === "flock") {
      state.y = mix(startY, 150, smooth(0, 2.5, since)) + Math.sin(since * 1.2) * 5;
      state.x = Math.sin(since * 0.35) * 10;
      state.pitch = 0.18 + Math.sin(since) * 0.06;
      state.roll = Math.sin(since * 0.6) * 0.18;
      state.deep = 1.1;
      state.legs = 0.25;
    }
    return state;
  }

  // 6. The world
  const sky = buildSky();
  const ground = buildGround(random);
  const ceiling = buildCeiling(random);
  scene.add(sky, ground.group, ceiling.group);
  scene.fog = new THREE.FogExp2(0x718478, 0.0012);
  const environmentDict = {};
  const pmrem = new THREE.PMREMGenerator(renderer);
  for (const [name, mood] of Object.entries(MOODS)) {
    const mirrored = new THREE.Scene();
    const half = buildSky();
    for (const key of ["zenith", "horizon", "below"]) half.uniforms[key].value.set(mood[key]);
    half.uniforms.sunColour.value.set(mood.sun).multiplyScalar(2.2);
    half.uniforms.sunWay.value.set(-0.4, 0.55, -0.6).normalize();
    half.uniforms.cloudColour.value.set(mood.cloud);
    half.uniforms.cover.value = mood.cover;
    half.scale.setScalar(0.1);
    mirrored.add(half);
    for (const [x, y, z, size, power] of [[-60, 70, -50, 16, 5], [80, 30, 40, 9, 3], [20, 90, 60, 12, 2]]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(mood.sun).multiplyScalar(power)}));
      lamp.position.set(x, y, z);
      mirrored.add(lamp);
    }
    environmentDict[name] = pmrem.fromScene(mirrored, 0.01, 1, 900).texture;
  }
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 200});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.06;
  const back = new THREE.DirectionalLight(0xffffff, 2);
  const blaze = new THREE.PointLight(0xff8a30, 0, 260, 1.1);
  scene.add(hemisphere, key, key.target, back, back.target, blaze);

  // Clouds: a layer it falls through, more round the path of every fall, and a sea of them above the ceiling
  const layerRandom = buildRandom(9001);
  const layer = buildPuffs(Array.from({length: 170}, () => ({x: (layerRandom() - 0.5) * 1500, y: 34 + layerRandom() * 30, z: (layerRandom() - 0.5) * 1500, size: 50 + layerRandom() * 90})), {strength: 0.62});
  const above = buildPuffs(Array.from({length: 130}, () => ({x: (layerRandom() - 0.5) * 3200, y: CEILING + 22 + layerRandom() * 26, z: (layerRandom() - 0.5) * 3200, size: 120 + layerRandom() * 240})), {stretch: 0.34, strength: 0.75});
  const fallSpots = [];
  for (const segment of segmentList.filter((item) => item.kind === "fall")) {
    for (let number = 0; number < 30; number += 1) {
      const t = mix(segment.from, segment.to, number / 30);
      const spot = readBird(t);
      const round = layerRandom() * Math.PI * 2;
      const far = 30 + layerRandom() * 75;
      fallSpots.push({x: spot.x + Math.cos(round) * far, y: spot.y - 12 + (layerRandom() - 0.5) * 60, z: spot.z + Math.sin(round) * far, size: 16 + layerRandom() * 38});
    }
  }
  const around = buildPuffs(fallSpots.length ? fallSpots : [{size: 0.001}], {strength: 0.72});
  for (const puffs of [layer, above, around]) puffs.renderOrder = 2;
  scene.add(layer, above, around);

  // The rulers in two rows. Those past the great one fall after it, one after the other
  const makeRuler = buildRulerMaker(buildRandom(77));
  const buildPlace = () => {
    const tip = new THREE.Group();
    const ruler = makeRuler();
    tip.add(ruler.group);
    scene.add(tip);
    return {tip, ruler};
  };
  const pool = Array.from({length: 12}, buildPlace);
  const rowSize = (row, side) => 0.9 + (Math.abs(Math.sin(row * 12.9898 + side * 4.1) * 43758.5453) % 1) * 0.24;
  const firstRow = great ? Math.round(-great.z / ROW) : 0;
  const FALL_S = 1.7;
  // A row begins to fall when the racing falcon is just past it, so its heads come down behind it, before the lens that looks back
  const fallStartDict = new Map();
  const fallStart = (row) => {
    if (!fallStartDict.has(row)) {
      let at = topple.race - 0.2;
      while (at < topple.to + 4 && great.z - 140 - (wayAt(at) - wayAt(topple.race)) > -row * ROW - 105) at += 0.05;
      fallStartDict.set(row, at + Math.max(0, row - firstRow) * 0.12);
    }
    return fallStartDict.get(row);
  };
  const tipAt = (row, t) => {                    // how far a ruler of the rows has tipped over, forwards
    if (!topple || row < firstRow) return 0;
    const start = fallStart(row);
    const share = clamp((t - start) / FALL_S);
    return share ** 2.1 * 1.42 - (t > start + FALL_S ? Math.sin(Math.min(1, (t - start - FALL_S) * 3) * Math.PI) * 0.04 : 0);
  };
  const greatPlace = great ? buildPlace() : null;

  // Arches, the hand, the crown seats
  const rock = buildRock(0x848c7e);
  const obstacleList = [];
  const seatStart = buildCrownSeat(PERCH_HIGH, buildRandom(5), rock);
  const seatEnd = buildCrownSeat(PERCH_HIGH, buildRandom(5), rock);
  seatEnd.position.z = -wayAt(endFrom + 1);
  scene.add(seatStart, seatEnd);

  // 7. The views of the calm and loud flights, another one every eight beats
  const shotList = [];
  const bag = [];
  const FLY_VIEWS = ["back", "side", "arch", "wing", "stone", "front", "hand", "talons", "dive"];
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
    const middle = mix(shot.from, shot.to, 0.55);
    shot.mark = onBeat(middle);
    const spot = readBird(shot.mark);
    if (shot.view === "arch" || shot.view === "hand") {
      const piece = shot.view === "arch" ? buildArch(Math.max(20, spot.y - 8), 33, buildRandom(obstacleList.length + 3), rock) : buildHand(spot.y + 34, buildRandom(obstacleList.length + 21), rock);
      piece.position.set(spot.x, 0, spot.z);
      piece.visible = false;
      scene.add(piece);
      obstacleList.push({piece, from: shot.from - 2.5, to: shot.to + 2.5});
    }
  }

  // 8. The bird and what belongs to it
  const bird = buildBird();
  scene.add(bird.group);
  const fire = buildFire();
  scene.add(fire);
  const feather = buildFeatherShape();
  const DRIFT = 46;
  const drift = buildCopies(feather, buildSteel(0x39465c, {side: THREE.DoubleSide, rim: 0.8, roughness: 0.28}), Array.from({length: DRIFT}, () => ({})));
  drift.frustumCulled = false;
  scene.add(drift);
  const bondSpots = [[-52, -96, 34], [55, -96, 26], [-95, -40, -20], [98, -52, -36]];
  const chainsAt = chainsSegment ? readBird(chainsSegment.from + 3) : {x: 0, y: 100, z: 0};
  const bondList = chainsSegment ? bondSpots.map(([x, y, z], number) => ({far: new THREE.Vector3(x, Math.max(2, chainsAt.y + y), chainsAt.z + z), burst: burstList[number]})) : [];
  const bonds = chainsSegment ? buildBonds(bondList, random) : null;
  if (bonds) scene.add(bonds);
  const anchorList = [];
  for (const {far} of bondList) {
    for (let y = 0; y < far.y - 2; y += 6) anchorList.push({x: far.x, y: y + 3, z: far.z, w: 9 - (y % 18 ? 2 : 0), h: 5.8, d: 9 - (y % 18 ? 2 : 0), colour: 0x8a9082});
    anchorList.push({x: far.x, y: far.y, z: far.z, w: 12, h: 4, d: 12, colour: 0x767c70});
  }
  if (anchorList.length) scene.add(buildCopies(new THREE.BoxGeometry(1, 1, 1), rock, anchorList, {shadow: true}));

  // Cracks in the faces of the rulers, one for each burst chain
  const chainsRow = Math.round(-chainsAt.z / ROW) + 1;
  const crackPlaceList = [[chainsRow, -1], [chainsRow, 1], [chainsRow + 1, -1], [chainsRow + 1, 1]];
  const crackList = burstList.map((burst, number) => {
    const crack = buildCrack(buildRandom(number + 40), {long: 52, thick: 2.2});
    const [row, side] = crackPlaceList[number];
    const size = rowSize(row, side);
    crack.position.set((number % 2 ? 6 : -6), 240, 0.6).multiplyScalar(size).applyAxisAngle(new THREE.Vector3(0, 1, 0), -side * 0.82).add(new THREE.Vector3(side * SIDE, 0, -row * ROW));
    crack.rotation.y = -side * 0.82;
    crack.scale.setScalar(size);
    scene.add(crack);
    return {crack, burst, row, side};
  });

  // 9. The events' parts
  const debrisList = [];
  const dustList = [];
  const sparkList = [];
  const flashList = [];
  const burstAt = (t, {x, y, z}, count, {spread = 20, size = 14, life = 2.4, tone = 1, speed = 24, rise = 4} = {}) => {
    for (let number = 0; number < count; number += 1) {
      const way = [random() - 0.5, random() - 0.5, random() - 0.5];
      dustList.push({t: t + random() * 0.15, x: x + way[0] * spread, y: y + way[1] * spread * 0.6, z: z + way[2] * spread, size: size * (0.6 + random() * 0.8), life: life * (0.7 + random() * 0.6), tone, vx: way[0] * speed * 2, vy: way[1] * speed + rise, vz: way[2] * speed * 2});
    }
  };
  const rubbleAt = (t, {x, y, z}, count, {spread = 30, size = 5, speed = 40, up = 25, life = 4.5} = {}) => {
    for (let number = 0; number < count; number += 1) {
      debrisList.push({t: t + random() * 0.35, x: x + (random() - 0.5) * spread, y: y + (random() - 0.5) * spread * 0.5, z: z + (random() - 0.5) * spread,
                       vx: (random() - 0.5) * speed * 2, vy: random() * up, vz: (random() - 0.5) * speed * 2, size: size * (0.3 + random() ** 2 * 1.6), life: life * (0.7 + random() * 0.6)});
    }
  };
  // The shock wave as the wings snap open after a fall: a ring of torn cloud and sparks that runs outwards
  const snapList = segmentList.filter((segment, number) => number && segment.kind !== "end" && ["fall", "chains", "perch"].includes(segmentList[number - 1].kind) && segment.kind !== "chains" && segment.kind !== "fall").map((segment) => segment.from);
  for (const t of snapList) {
    const spot = readBird(t + 0.05);
    for (let number = 0; number < 46; number += 1) {
      const turn = (number / 46) * Math.PI * 2 + random() * 0.1;
      const speed = 90 + random() * 50;
      dustList.push({t, x: spot.x + Math.cos(turn) * 12, y: spot.y - 5 + random() * 4, z: spot.z + Math.sin(turn) * 12, size: 6 + random() * 9, life: 0.9 + random() * 0.5, tone: 1.1, vx: Math.cos(turn) * speed, vz: Math.sin(turn) * speed, vy: -8});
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
    rubbleAt(burst, {x: side * (SIDE - 14), y: 232, z: -row * ROW}, 30, {spread: 26, size: 4, speed: 12, up: 8});
    burstAt(burst, {x: side * (SIDE - 14), y: 232, z: -row * ROW}, 7, {spread: 24, size: 20, speed: 8, rise: -6});
  }
  const slashList = [];
  if (topple) {
    const {from, cut, race} = topple;
    for (let t = beatAfter(from, 2); t < cut; t = beatAfter(t, 2)) {
      const spot = readBird(t);
      const toLens = new THREE.Vector3(spot.x - great.x, 0, spot.z - great.z).normalize();
      const slash = buildSlash();
      slash.position.set(great.x + toLens.x * 62, spot.y - 6, great.z + toLens.z * 62);
      slash.rotation.set(0, Math.atan2(toLens.x, toLens.z), (slashList.length % 2 ? 1 : -1) * 0.22);
      scene.add(slash);
      slashList.push({slash, t});
      sparkList.push({x: slash.position.x, y: slash.position.y, z: slash.position.z, t, colour: 0xffa030, count: 500, speed: 75, life: 1.1, size: 3});
      burstAt(t, slash.position, 8, {spread: 60, size: 16, speed: 14, tone: 0.9});
      rubbleAt(t, slash.position, 26, {spread: 50, size: 4, speed: 30});
      flashList.push({t, spot: slash.position.clone(), power: 0.8});
    }
    for (let number = 0; number < 6; number += 1) {
      const t = cut + number * beatLength / 2;
      const y = 60 + number * 45;
      burstAt(t, {x: great.x, y, z: great.z + 20}, 12, {spread: 110, size: 34, life: 3.5, speed: 24, tone: 0.95});
      rubbleAt(t, {x: great.x, y, z: great.z + 30}, 60, {spread: 100, size: 8, speed: 46});
      sparkList.push({x: great.x, y, z: great.z + 40, t, colour: 0xff8a20, count: 700, speed: 90, life: 1.6, size: 4});
    }
    for (let number = 0; number < 6; number += 1) {                          // where the falling heads strike the ground
      const row = firstRow + number;
      const t = fallStart(row) + FALL_S - 0.05;
      for (const side of [-1, 1]) {
        const spot = {x: side * 55, y: 14, z: -row * ROW - 250};
        sparkList.push({...spot, t, colour: 0xffa030, count: 600, speed: 100, life: 1.5, size: 5});
        burstAt(t, spot, 24, {spread: 90, size: 46, life: 4, speed: 40, rise: 16, tone: 0.95});
        rubbleAt(t, spot, 70, {spread: 60, size: 9, speed: 70, up: 90});
        flashList.push({t, spot: new THREE.Vector3(spot.x, 30, spot.z), power: 1.5});
      }
    }
  }
  if (ceilingEvent) {
    const {hole, breaks, from} = ceilingEvent;
    const spot = {x: hole.x, y: CEILING - 6, z: hole.z};
    rubbleAt(breaks, spot, 420, {spread: 100, size: 8, speed: 90, up: 80, life: 5});
    rubbleAt(breaks + 0.7, {...spot, y: CEILING - 40}, 200, {spread: 260, size: 7, speed: 12, up: 2, life: 6});
    burstAt(breaks, spot, 50, {spread: 90, size: 34, life: 3, speed: 60, rise: 20, tone: 1.1});
    sparkList.push({...spot, t: breaks, colour: 0xffc040, count: 3000, speed: 190, life: 2.4, size: 6}, {...spot, t: breaks, colour: 0xfff4d8, count: 600, speed: 90, life: 1.4, size: 5});
    flashList.push({t: breaks, spot: new THREE.Vector3(spot.x, spot.y, spot.z), power: 4});
    for (let t = from + beatLength * 3; t < breaks; t += beatLength) {
      const at = readBird(t);
      sparkList.push({x: at.x, y: at.y - 8, z: at.z, t, colour: 0xff8020, count: 200, speed: 30, life: 1.3, size: 3.4});
    }
  }
  if (flock) {
    const spot = readBird(flock.from);
    for (let number = 0; number < 9; number += 1) {
      const at = {x: (random() - 0.5) * 380, y: 8, z: spot.z - 200 - random() * 340};
      burstAt(flock.from + number * 0.25, at, 10, {spread: 60, size: 30, life: 3.5, speed: 20, rise: 18, tone: 0.8});
      rubbleAt(flock.from + number * 0.25, at, 30, {spread: 40, size: 6, speed: 40, up: 60});
      sparkList.push({...at, t: flock.from + number * 0.25, colour: 0x7fb8ff, count: 220, speed: 55, life: 1.6, size: 3.4});
    }
    flashList.push({t: flock.stroke, spot: new THREE.Vector3(0, 60, spot.z - 420), power: 1.1});
    burstAt(flock.stroke + 0.25, {x: 0, y: 14, z: spot.z - 420}, 46, {spread: 460, size: 56, life: 3.4, speed: 70, rise: 10, tone: 0.85});
  }
  sparkList.sort((one, two) => one.t - two.t);
  const debris = buildDebris(debrisList, random, ground.rock);
  const dust = buildBursts(dustList, {strength: 0.8});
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
  const rel = (state, x, y, z) => eye.set(state.x + x * stretch, state.y + y * stretch, state.z + z * stretch);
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
      eye.set(start.x + side * (30 - since * 3), mix(start.y, state.y, 0.82) + 15, state.z - 34 - since * 2);
      aim(state, 0, -1, -1);
      fov = 58;
    } else if (view === "back") {
      rel(state, side * (6 - since * 1.4), 9.5 + since, 20 + since * 1.2);
      aim(state, 0, 0.5, -13);
      roll = state.roll * 0.45;
      fov = 62;
    } else if (view === "side") {
      rel(state, side * 31, 9 + since * 1.6, -19 + since * 4);
      aim(state, 0, 0.5, -2.5);
      fov = 46;
    } else if (view === "front") {
      rel(state, side * (14 - since * 2), 9 - since, -32 + since * 2.5);
      aim(state, 0, 0.5, -2);
      fov = 50;
    } else if (view === "talons") {
      rel(state, side * 15, -19 + since, -7 + since * 1.5);
      aim(state, 0, -0.5, -3);
      fov = 56;
    } else if (view === "wing") {                         // one spread wing across the picture: the equalizer
      if (isTall) {
        eye.set(state.x + side * 12, state.y + 44, state.z + 9 - since);
        aim(state, side * 10, 0, -0.5);
        upward.set(side, 0, -0.25);
      } else {
        eye.set(state.x + side * 12.5, state.y + 26 - since, state.z + 15);
        aim(state, side * 10, 0, -0.5);
      }
      fov = 52;
    } else if (view === "stone") {                        // from the height of a ruler's face, as the bird shoots past
      const row = Math.round(-held.z / ROW);
      eye.set(side * (SIDE - 64), 236, -row * ROW + 24);
      eye.lerp(spot.set(state.x + side * 46, state.y + 14, state.z - 30), 0.45);
      aim(state, 0, 0, -3);
      fov = clamp(2 * Math.atan(17 / eye.distanceTo(look)) * 180 / Math.PI, 16, 50);
    } else if (view === "arch") {
      eye.set(held.x + side * (isTall ? 9 : 26), held.y - 14, Math.min(held.z - 108, state.z - 44));          // it backs away before the falcon reaches it
      aim(state, 0, 0, -3);
      look.lerp(spot.set(held.x, held.y + 6, held.z), isTall ? 0.15 : 0.35);
      fov = clamp(2 * Math.atan(52 / eye.distanceTo(look)) * 180 / Math.PI, 30, 62);
    } else if (view === "hand") {
      eye.set(held.x + side * (62 - since * 4), held.y - 34, held.z + 270 - since * 10);
      look.set(held.x, held.y - 30, held.z).lerp(spot.set(state.x, state.y, state.z), 0.3);
      fov = 44;
    } else if (view === "dive") {
      rel(state, side * 7, 36 - since * 2, 14);
      aim(state, 0, -3, -7);
      roll = since * 0.16 * side;
      fov = 58;
    }
  }

  function placeCamera(t, state) {
    const {segment} = state;
    const {kind, from, to} = segment;
    const since = t - from;
    const share = clamp(since / (to - from));
    camera.up.set(0, 1, 0);
    upward.set(0, 1, 0);
    roll = 0;
    fov = 55;
    if (kind === "fly") flyView(t, state);
    else if (kind === "perch") {
      if (t < onBeat(3.3)) {                         // out of the dark, close to its head as the eye lights
        eye.set(17 - t * 1.6, state.y + 0.5, -17 + t * 0.4);
        look.set(0, state.y + 2.4, -4.5);
        fov = isTall ? 36 : 40;
      } else {
        const out = smooth(onBeat(3.3), to, t);
        eye.set(mix(-24, -38, out) * stretch, state.y - 8 - out * 5, mix(-26, -44, out) * stretch);
        look.set(0, state.y + mix(0, 2, out), -1);
        fov = 50;
      }
    } else if (kind === "chains") {
      const cut = beatAfter(from, 6);
      const cut2 = beatAfter(from, 10);
      if (t < cut) { rel(state, -36 + since * 3, -15, -27); aim(state, 0, -3, -1); fov = 56; }
      else if (t < cut2) { rel(state, 21, -7 + (t - cut), -14); aim(state, 0, -1.6, -2.5); fov = isTall ? 54 : 48; }          // close: the head, the legs, the name on the link
      else if (t < beatAfter(from, 14)) {
        const [row, side] = crackPlaceList[2];
        const size = rowSize(row, side);
        eye.set(state.x - side * 13, state.y - 2, state.z + 34 - (t - cut2) * 4);
        look.set(state.x + side * 4, state.y + 9, state.z - 30).lerp(spot.set(side * SIDE, 215 * size, -row * ROW), 0.1);
        fov = 62;
      } else { rel(state, 22, -12, -40); aim(state, 0, 1, -2); fov = 54; }
    } else if (kind === "fall") {
      const half = mix(from, to, 0.55);
      const turn = from * 1.7 + since * 0.13;
      if (t < onBeat(half) || to - from < 5) {
        rel(state, Math.sin(turn) * 34, 17 - since, Math.cos(turn) * 34);
        aim(state, 0, -3, 0);
        fov = 52;
      } else if (Math.round(from) % 2) {
        rel(state, Math.sin(turn) * 24, 21, Math.cos(turn) * 24);
        aim(state, 0, -3, -1);
        roll = (t - half) * 0.12;
        fov = 56;
      } else {
        bird.readHead(spot);
        eye.set(spot.x + 11, spot.y - 4, spot.z - 17);
        look.copy(spot).lerp(headSpot.set(state.x, state.y, state.z), 0.25);
        fov = 48;
      }
    } else if (kind === "topple") {
      const {cut, race} = segment;
      if (t < beatAfter(from, 8)) {                     // low and far: the giant, and the bird starting up round it
        eye.set(-62, 24 + since * 6, great.z + 345 - since * 8);
        look.set(great.x, 150, great.z).lerp(spot.set(state.x, state.y, state.z), 0.4);
        fov = 56;
      } else if (t < cut) {                              // beside the bird as it cuts
        const out = spot.set(state.x - great.x, 0, state.z - great.z).normalize();
        eye.set(state.x + out.x * 44 * stretch + out.z * 26, state.y - 8, state.z + out.z * 44 * stretch - out.x * 26);
        look.set(state.x - out.x * 14, state.y - 1, state.z - out.z * 14);
        fov = 60;
      } else if (t < race) {
        eye.set(215 - (t - cut) * 8, 46, great.z + 330);
        look.set(0, 190, great.z);
        look.lerp(spot.set(state.x, state.y, state.z), 0.3);
        fov = 64;
      } else if (t < race + 3) {                         // ahead of the bird, looking back at the heads that fall behind it
        const late = t - race;
        rel(state, -17 + late * 5, 9, -46);
        aim(state, 0, 26, 90);
        look.lerp(spot.set(state.x, state.y, state.z), 0.45);
        fov = 68;
      } else {                                           // close under it: the falcon large, and the rulers coming down over its back
        const late = t - race - 3;
        rel(state, 24 - late * 4, -17 + late * 2, -25 - late * 2);
        aim(state, -3, 6, 70);
        look.lerp(spot.set(state.x, state.y, state.z), 0.55);
        roll = 0.12 - late * 0.05;
        fov = 68;
      }
    } else if (kind === "ceiling") {
      const {breaks, hole} = segment;
      if (t < from + beatLength * 4) { rel(state, 30, -22, 30); aim(state, 0, 9, -8); fov = 64; }
      else if (t < breaks - beatLength * 0.5) { rel(state, 42, -28 - (t - from), 24); aim(state, 0, -2, 0); fov = 56; }          // from the side of the fire, not along it
      else if (t < breaks + 1.5) {                       // from above the ceiling, as it bursts through
        eye.set(hole.x + 180 * stretch, CEILING + 112, hole.z + 215 * stretch);
        look.set(hole.x, CEILING + 6, hole.z).lerp(spot.set(state.x, state.y, state.z), 0.6);
        fov = 60;
      } else if (t < breaks + 4.6) {                     // low behind it: the open sky, the stars, the morning
        const late = t - breaks - 1.5;
        rel(state, -11 + late * 2, -8 + late, 26 + late * 2);
        aim(state, 0, 4, -20);
        roll = -0.08 + late * 0.03;
        fov = 68;
      } else {
        const late = t - breaks - 4.6;
        rel(state, 40 - late * 2, 17, -30 + late);
        aim(state, -2, -2, 2);
        fov = 56;
      }
    } else if (kind === "flock") {
      const first = from + (to - from) * 0.24;
      const second = from + (to - from) * 0.46;
      if (t < onBeat(first)) {
        eye.set(state.x - 24, state.y + 13, state.z + 46);
        look.set(state.x + 2, state.y - 20, state.z - 85);
        fov = 66;
      } else if (t < onBeat(second)) {
        eye.set(state.x + 17 * stretch, state.y - 9, state.z - 34 * stretch);
        look.set(state.x - 3, state.y + 5, state.z + 10);
        fov = 72;
      } else {                                            // the great wing across the horizon, the falcon before it
        const late = t - onBeat(second);
        eye.set(state.x - 9 + late * 0.7, state.y - 6, state.z + 44 + late * 2.4);
        look.set(state.x * 0.5, state.y + 42, state.z - 90);
        fov = isTall ? 68 : 66;
      }
    } else if (kind === "end") {
      const near = smooth(2.2, to - from - 1.2, since);
      rel(state, mix(-30, -9, near), mix(-2, 2.2, near), mix(-48, -24, near));
      aim(state, 0, mix(-1.5, 2.6, near), -3);
      fov = mix(46, isTall ? 34 : 38, near);
    }
    // Shaking: on each beat a little, at a burst and a snap much
    let shake = kickAt(t) * 0.16;
    for (const {t: at, power} of flashList) if (t >= at) shake += Math.exp(-(t - at) * 4) * power * 0.55;
    const distance = eye.distanceTo(look);
    eye.x += Math.sin(t * 61) * shake * distance * 0.006;
    eye.y += Math.cos(t * 53) * shake * distance * 0.006;
    eye.y = Math.max(3, eye.y);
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
  const blend = (one, two, share, into) => into.set(one).lerp(second.set(two), share);
  const part = new THREE.Object3D();
  const driftSeed = Array.from({length: DRIFT}, () => [random(), random(), random(), random()]);

  // Light and air: the mood of this moment, fading over from the one before at each change
  function paint(t, state) {
    const segment = state.segment;
    const name = moodOf(segment, t);
    const changes = [segment.from, segment.kind === "ceiling" ? segment.breaks : -9];
    const change = Math.max(...changes.filter((at) => at <= t));
    const before = change > 0.1 ? moodOf(segmentAt(change - 0.05), change - 0.05) : name;
    const share = smooth(change - 0.001, change + 0.35, t);
    const [one, two] = [MOODS[before], MOODS[name]];
    const {uniforms} = sky;
    for (const [uniform, field] of [["zenith", "zenith"], ["horizon", "horizon"], ["below", "below"], ["sunColour", "sun"], ["cloudColour", "cloud"]]) blend(one[field], two[field], share, uniforms[uniform].value);
    uniforms.stars.value = mix(one.stars, two.stars, share);
    uniforms.cover.value = mix(one.cover, two.cover, share);
    uniforms.time.value = t;
    uniforms.flash.value = segment.kind === "flock" ? kickAt(t) * 1.4 : 0;
    blend(one.fog, two.fog, share, scene.fog.color);
    scene.fog.density = mix(one.thick, two.thick, share);
    scene.environment = environmentDict[share < 0.5 ? before : name];
    scene.environmentIntensity = mix(one === MOODS.white ? 0.55 : 1.25, two === MOODS.white ? 0.55 : 1.25, share);
    blend(one.ambient[0], two.ambient[0], share, hemisphere.color);
    blend(one.ambient[1], two.ambient[1], share, hemisphere.groundColor);
    hemisphere.intensity = mix(one.ambient[2], two.ambient[2], share);
    blend(one.key[0], two.key[0], share, key.color);
    key.intensity = mix(one.key[1], two.key[1], share) * (1 + kickAt(t) * 0.12);
    blend(one.rim, two.rim, share, back.color);
    birdLight.rim.value.copy(back.color).multiplyScalar(0.22 + kickAt(t) * 0.14);
    back.intensity = 2.6;
    for (const puffs of [layer, above, around, dust]) {
      blend(one.light, two.light, share, puffs.uniforms.light.value);
      blend(one.shade, two.shade, share, puffs.uniforms.shade.value);
      puffs.uniforms.haze.value.copy(scene.fog.color);
      puffs.uniforms.time.value = t;
    }
    return mix(one.ember, two.ember, share);
  }

  const bandNow = (t) => (share) => clamp(song.bandAt(t, share) * 1.05);

  function draw(t, now) {
    const state = readBird(t);
    const {segment} = state;
    const bandOf = bandNow(t);
    const ember = paint(t, state);

    // The falcon: the stroke of its wings, its body that rises as they come down
    const strokes = [0, 0.05, 0.1].map((late) => strokeAt(t, late, state.deep));
    const flap = state.flap;
    const rest = [0.16, 0.1, 0.02];
    const lift = strokes.map((stroke, bone) => mix(rest[bone], stroke.lift * (bone ? 0.82 : 1), flap));
    const fold = clamp(state.fold + strokes[1].rising * 0.22 * flap);
    const fan = state.fan * mix(1, 1 - strokes[0].rising * 0.4, flap);
    bird.group.position.set(state.x, state.y - strokeAt(t, 0.07, 1).lift * 2.1 * flap, state.z);
    bird.group.rotation.set(state.pitch - strokes[2].lift * 0.07 * flap, state.yaw, state.roll, "YXZ");
    birdLight.heat.value = state.heat * (0.7 + kickAt(t) * 0.5);
    const speed = speedAt(t);
    const hang = segment.kind === "fall" ? {x: 0.1, y: 1, z: 0.2} : {x: 0, y: -1 + clamp(speed / 90) * 0.75, z: 0.12 + clamp(speed / 60)};
    bird.pose({lift, fold, fan, sweep: (1 - flap) * 0.02, tailFan: state.tailFan + kickAt(t) * 0.25, tailPitch: -strokes[2].lift * 0.12 * flap, headYaw: state.headYaw, headPitch: state.headPitch - state.pitch * (segment.kind === "ceiling" ? 0 : 0.3),
               legs: state.legs, grip: state.grip, band: bandOf, glow: segment.kind === "fall" ? 0.25 : 1.15, eye: state.eye, time: t, shake: state.shake, hang,
               flutter: segment.kind === "perch" || segment.kind === "end" ? 0.05 : 0.3, raised: state.raised});
    placeCamera(t, state);

    // The lights that follow it: the key from above and the side of the lens, the rim from behind it
    spot.set(state.x, state.y, state.z);
    const toLens = headSpot.copy(camera.position).sub(spot).normalize();
    key.position.copy(spot).add(look.set(toLens.x * 40 - toLens.z * 34, 62, toLens.z * 40 + toLens.x * 34));
    key.target.position.copy(spot);
    back.position.copy(spot).add(look.set(-toLens.x * 60, 34 - toLens.y * 20, -toLens.z * 60));
    back.target.position.copy(spot);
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

    // Fire behind the spear
    bird.group.getWorldDirection(upward);
    fire.position.set(state.x, state.y, state.z).addScaledVector(upward, -4);
    fire.quaternion.copy(bird.group.quaternion);
    fire.scale.set(5.5, 5.5, 42 + kickAt(t) * 14);
    fire.show(t, state.heat * 0.75);

    // Feathers it loses as it falls, left behind above it
    const falling = segment.kind === "fall";
    drift.visible = falling;
    if (falling) {
      for (let number = 0; number < DRIFT; number += 1) {
        const [a, b, c, d] = driftSeed[number];
        const released = segment.from + 0.2 + a * (segment.to - segment.from) * 0.85;
        const age = t - released;
        const then = readBird(Math.min(released, t));
        part.position.set(then.x + (b - 0.5) * 34 + Math.sin(age * 2 + d * 9) * 2, then.y + (c - 0.5) * 8 - Math.max(0, age) * (1 + d * 3), then.z + (d - 0.5) * 30);
        part.rotation.set(age * (b - 0.5) * 2.4 + c * 6, age * (c - 0.5) * 2 + d * 6, age * (a - 0.5) * 3);
        part.scale.set(0.45 + c * 0.4, 0.8, 1.6 + d * 1.6).multiplyScalar(clamp(age * 4));
        if (part.position.distanceTo(camera.position) < 14) part.scale.setScalar(0);
        part.updateMatrix();
        drift.setMatrixAt(number, part.matrix);
      }
      drift.instanceMatrix.needsUpdate = true;
    }

    // Chains that hold it
    if (bonds) {
      bonds.visible = segment.kind === "chains" || (t >= chainsSegment.to && t < burstList.at(-1) + 1.4);
      if (bonds.visible) {
        const nearList = [bird.cuffList[0], bird.cuffList[1]].map((cuff) => cuff.getWorldPosition(new THREE.Vector3()));
        nearList.push(bird.readWing(-1, 0.66, new THREE.Vector3()), bird.readWing(1, 0.66, new THREE.Vector3()));
        bonds.show(t, nearList);
      }
    }

    // The rulers
    const centre = Math.round(-camera.position.z / ROW);
    pool.forEach(({tip, ruler}, number) => {
      const side = number % 2 ? 1 : -1;
      const row = centre - 1 + Math.floor(number / 2);
      const size = rowSize(row, side);
      tip.position.set(side * SIDE, 0, -row * ROW);
      tip.rotation.set(-tipAt(row, t), 0, side * tipAt(row, t) * 0.46);        // forwards and into the way
      ruler.group.rotation.y = -side * 0.82;          // turned to the way and to what comes along it, so its seated form is read
      ruler.group.scale.setScalar(size);
      ruler.light(bandOf, segment.kind === "fall" ? 0.3 : 1);
    });
    if (greatPlace) {
      const {tip, ruler} = greatPlace;
      tip.visible = t > topple.from - 7;
      tip.position.set(great.x, 0, great.z);
      ruler.group.scale.setScalar(great.scale);
      // Cut into slices: they slide apart along the cuts, lean, and go down with the whole
      ruler.bandList.forEach(({band, middle}, number) => {
        const late = Math.max(0, t - topple.cut - number * 0.09);
        const way = number % 2 ? 1 : -1;
        const slide = smooth(0, 1.1, late);
        const drop = Math.max(0, late - 0.9);
        band.position.set(way * slide * (7 + number * 2.4) + way * drop * drop * 6, Math.max(8, middle - drop * drop * (3 + number * 4.6)), -drop * drop * (4 + number * 6));
        band.rotation.set(-Math.min(1.5, drop * drop * (0.04 + number * 0.045)), way * slide * 0.09, way * (slide * 0.07 + Math.min(0.5, drop * 0.14)));
      });
      ruler.light(bandOf, t > topple.cut ? Math.max(0, 1 - (t - topple.cut)) : 1);
    }
    for (const {crack, burst, row} of crackList) {
      crack.show(smooth(burst, burst + 0.5, t), 0.55 + kickAt(t) * 0.6 + Math.exp(-Math.max(0, t - burst) * 2) * 1.5);
      if (tipAt(row, t) > 0.05) crack.visible = false;
    }
    for (const {slash, t: at} of slashList) slash.show(t >= at ? Math.exp(-(t - at) * 3.2) * 1.3 : 0);
    for (const {slash, t: at} of slashList) slash.scale.set(115, 26 + 22 * smooth(at, at + 0.4, t), 1);
    for (const {piece, from, to} of obstacleList) piece.visible = t > from && t < to;
    seatStart.visible = t < segmentList[1].from + 6;
    seatEnd.visible = segment.kind === "end";

    // The ceiling, the ground, the sky and the clouds
    ground.show(camera, ember);
    ceiling.show(t, camera, bandOf, kickAt(t), ceilingEvent && segment.kind !== "end" ? ceilingEvent.hole : null);
    ceiling.group.visible = segment.kind !== "flock";
    sky.position.copy(camera.position);
    const wrap = (value, middle, span) => Math.round((middle - value) / span) * span;
    layer.position.set(wrap(0, camera.position.x, 1500), 0, wrap(0, camera.position.z, 1500));
    above.position.set(wrap(0, camera.position.x, 3200), 0, wrap(0, camera.position.z, 3200));
    above.visible = camera.position.y > CEILING + 10;
    layer.visible = !["perch", "end", "ceiling"].includes(segment.kind);        // the climb begins low, and the lens must not sit in it
    around.visible = falling;

    if (birds) {
      const inFlock = segment.kind === "flock";
      birds.visible = inFlock;
      if (inFlock) {
        birds.uniforms.haze.value.copy(scene.fog.color);
        birds.show({u: clamp((t - segment.from) / (segment.to - segment.from)), t, foot: spot.set(0, 0, state.z - 240), middle: headSpot.set(0, 196, state.z - 470),
                    beat: clamp((t - segment.stroke) / (beatLength * 4)), pulse: kickAt(t), bandOf});
      }
    }
    debris.show(t);
    dust.show(t);
    sparks.show(t);
    stage.bloom.strength = 0.42 + strongest * 0.14 + now.kick * 0.08;
    stage.render(t, strongest * 0.45 + now.drop * 0.2);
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

  return {draw(t, now) { lastT = t; draw(t, now); }, probe,
    plan: {events: eventList.map(({kind, from, to}) => ({kind, from: +from.toFixed(2), to: +to.toFixed(2)})),
           segments: segmentList.map(({kind, from, startY, endY}) => `${from.toFixed(1)} ${kind} ${Math.round(startY)}>${Math.round(endY)}`),
           shots: shotList.map(({from, view}) => `${from.toFixed(1)} ${view}`), bursts: burstList.map((t) => +t.toFixed(2)), beat: +beatLength.toFixed(3)}};
}
