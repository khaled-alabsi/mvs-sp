// "Thunder in My Hands": two colossal hands of old bronze rise out of a frozen plain and play a living thunderstorm between them. They hold,
// squeeze, pull, pluck, strum and hammer it on the beat (kit/thunder-poses.js); lightning stands between their fingertips as strings. Round
// them lie a lake whose rings and a range of mountains whose ridges are the equalizers, and the lamps of a whole people, lifted all at once in
// the loud parts. In the loudest parts three things happen, in an order picked at random: the hands clap and blow the sky clear to the Milky
// Way, they drum on the ground and the mountains jump and land as a new range, or they pull the sky open onto an ocean of golden light. In the
// calm bridge they lie open and catch warm rain; at the end they lift the storm as a crown, and the last strike turns it all to morning.
import * as THREE from "three";
import {buildHands} from "../kit/thunder-hand.js";
import {HAND_SIZE, MOVES, POSES, between, placeHand} from "../kit/thunder-poses.js";
import {buildCloud, buildLightning, buildMotes, buildRain} from "../kit/thunder-storm.js";
import {PEAKS, buildGround, buildGuests, buildLake, buildLamps, buildLandLight, buildPeakMaterial, buildPuffs, buildRange, buildSky} from "../kit/thunder-land.js";
import {buildCrags, buildFootWoods, buildIce, buildIsle, buildStag} from "../kit/thunder-scale.js";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const UP = new THREE.Vector3(0, 1, 0);
const EVENTS = ["clap", "mountains", "gate"];
const EVENT_LEAST = 9;              // seconds one of them takes at least
const EVENT_MOST = 12.5;
const END_S = 9;                    // the last seconds belong to the crown
const RISE = [15, 31];              // the hands come out of the ground between these seconds
const EMERGE = [0.8, 5.0];          // the second at which each whole hand bursts up through the ice, the left one first
const EMERGE_S = 1.3;               // how long that takes
const STAND = 4;                    // how high the wrists stand over the ice until the hands rise
const DEEP = -40;                   // and how deep they lie before, the whole hand under the ice
const OPENING_S = 15;               // in these first seconds the hands break through

// The light of each part. top, middle, horizon of the sky; the orb (moon or sun); the strong light and the one against it
const MOODS = {
  ice: {top: 0x030a1e, middle: 0x0d2750, horizon: 0x3d6c9c, orb: 0xd8ecff, orbWay: [-0.42, 0.3, -0.86], orbSize: 0.03, key: 0xcfe2ff, keyI: 2.3, rim: 0x3f8fff, rimI: 3.4, sky: 0x44689c, earth: 0x17101a, fog: 0x1d3a60, cloud: 0x223a64, stars: 0.8},
  violet: {top: 0x0a0522, middle: 0x2b1459, horizon: 0x8a4a9a, orb: 0xffc9f0, orbWay: [-0.55, 0.22, -0.8], orbSize: 0.024, key: 0xffd2b0, keyI: 2.5, rim: 0xa05cff, rimI: 3.8, sky: 0x55418c, earth: 0x1c0f1e, fog: 0x35205c, cloud: 0x33205c, stars: 0.5},
  electric: {top: 0x05082a, middle: 0x18287a, horizon: 0x5f7fe0, orb: 0xdfe8ff, orbWay: [0.5, 0.36, -0.79], orbSize: 0.026, key: 0xffd4a0, keyI: 3.0, rim: 0x6fa8ff, rimI: 4.2, sky: 0x4860a8, earth: 0x26140e, fog: 0x233470, cloud: 0x2a3a86, stars: 0.6},
  green: {top: 0x031018, middle: 0x0c3a46, horizon: 0x74b88a, orb: 0xfff0c0, orbWay: [-0.62, 0.14, -0.77], orbSize: 0.034, key: 0xffcc90, keyI: 3.4, rim: 0xc8d8d0, rimI: 1.4, sky: 0x505c74, earth: 0x14130c, fog: 0x1c4a4c, cloud: 0x17454a, stars: 0.5},
  storm: {top: 0x04041a, middle: 0x191458, horizon: 0x544aa8, orb: 0xbfc8ff, orbWay: [0.45, 0.42, -0.78], orbSize: 0.02, key: 0xe8ecff, keyI: 2.8, rim: 0x8a6cff, rimI: 4.6, sky: 0x3c3a88, earth: 0x1a1020, fog: 0x1e1c54, cloud: 0x22206a, stars: 0.3},
  calm: {top: 0x091230, middle: 0x284676, horizon: 0xd89878, orb: 0xffd8b0, orbWay: [0.56, 0.12, -0.82], orbSize: 0.036, key: 0xffcaa0, keyI: 2.6, rim: 0x78b4ff, rimI: 2.6, sky: 0x46608c, earth: 0x21160f, fog: 0x46486c, cloud: 0x6a5a80, stars: 0.55},
  gold: {top: 0x0e0a26, middle: 0x30204a, horizon: 0x9a6458, orb: 0xfff0c0, orbWay: [-0.6, 0.35, -0.72], orbSize: 0.02, key: 0xffdcb0, keyI: 3.0, rim: 0xffb04a, rimI: 4.2, sky: 0x54548a, earth: 0x1e1210, fog: 0x3c3050, cloud: 0x4a3050, stars: 0.3},
  morning: {top: 0x2a5caa, middle: 0x78aee4, horizon: 0xf6cf9e, orb: 0xfff4d8, orbWay: [-0.52, 0.2, -0.83], orbSize: 0.04, key: 0xffe4bc, keyI: 3.2, rim: 0x9cc8ff, rimI: 2.4, sky: 0x93b4dc, earth: 0x4a3420, fog: 0xa8b4cc, cloud: 0xe8c4b0, stars: 0},
};

const shuffled = (list, random) => list.map((item) => [random(), item]).sort((one, two) => one[0] - two[0]).map(([, item]) => item);

// The three great events in the loudest parts: {name, from, to}. Each part gets one first; what is left goes to the longest
function planEvents(song, random) {
  for (const share of [0.9, 0.85, 0.8]) {
    const spanList = song.findExtremeSpans(share).map(({from, to}) => ({from, room: Math.min(to, song.seconds - END_S) - from, count: 0})).filter(({room}) => room >= EVENT_LEAST);
    let left = EVENTS.length;
    for (let round = 0; round < 3; round += 1) for (const span of [...spanList].sort((one, two) => two.room - one.room)) {
      if (left && span.count === round && span.room >= (round + 1) * EVENT_LEAST) { span.count += 1; left -= 1; }
    }
    if (left) continue;
    const names = shuffled(EVENTS, random);
    return spanList.filter(({count}) => count).flatMap(({from, room, count}) => {
      const long = Math.min(EVENT_MOST, room / count);
      return Array.from({length: count}, (_, number) => ({from: from + number * long, to: from + (number + 1) * long}));
    }).map((event, number) => ({...event, name: names[number]}));
  }
  return [];
}

export function buildThunder({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 45, glow: 0.4, glowRadius: 0.5, glowFrom: 0.92, tallWider: 1.4, contrast: 0.3});
  const {scene, camera, isTall} = stage;
  camera.near = 1;
  camera.far = 2600;
  const gap = isTall ? 0.66 : 1;
  const size = renderer.getSize(new THREE.Vector2());

  // 1. The beat as a number: beat 12.5 is half way from the 12th beat to the 13th
  const pulseList = song.buildPulse();
  const beatS = 60 / song.tempo;
  const beatOf = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    if (number < 0) return (t - pulseList[0].t) / beatS;
    const next = pulseList[number + 1]?.t ?? pulseList[number].t + beatS;
    return number + (t - pulseList[number].t) / (next - pulseList[number].t);
  };
  const timeOf = (beat) => {
    const number = clamp(Math.floor(beat), 0, pulseList.length - 1);
    const next = pulseList[number + 1]?.t ?? pulseList[number].t + beatS;
    return pulseList[number].t + (beat - number) * (next - pulseList[number].t);
  };

  // 2. What happens when
  const events = planEvents(song, random).map((event) => {
    const first = Math.round(beatOf(event.from)), last = Math.round(beatOf(event.to));
    return {...event, first, last, from: timeOf(first), to: timeOf(last)};
  });
  const most = Math.max(...song.parts.map((part) => part.level));
  const partEnd = (number) => song.parts[number + 1]?.t ?? song.seconds;
  const calmNumber = song.parts.reduce((best, part, number) => (part.t > song.seconds * 0.4 && part.t < song.seconds * 0.9 && partEnd(number) - part.t > 6 && (best < 0 || part.level < song.parts[best].level) ? number : best), -1);
  const bridge = calmNumber >= 0 && song.parts[calmNumber].level < most * 0.75 ? {name: "bridge", from: song.parts[calmNumber].t, to: partEnd(calmNumber)} : null;
  if (bridge) Object.assign(bridge, {first: Math.round(beatOf(bridge.from)), last: Math.round(beatOf(bridge.to))});
  const end = {name: "end", from: song.seconds - END_S, to: song.seconds};
  // the last strike, a few seconds before the end, turns everything to clear morning
  Object.assign(end, {first: Math.round(beatOf(end.from)), last: pulseList.length, morning: Math.round(beatOf(song.seconds - 3.2))});
  const windows = [...events, ...(bridge ? [bridge] : []), end].sort((one, two) => one.first - two.first);
  const windowAt = (beat) => windows.find((item) => beat >= item.first && beat < item.last);

  // 3. The choreography: a key for each moment a hand arrives somewhere, on the beat
  const LISTS = {quiet: ["turn", "squeeze", "pull", "roll", "flower"], middle: ["squeeze", "pluck", "catch", "turn", "stomp", "roll", "pull", "snap"], loud: ["strum", "raise", "hammer", "stomp", "catch", "snap", "strum", "pluck"]};
  const bags = {};
  const keys = [{at: -8, left: POSES.sleeping, right: POSES.sleeping, ease: "soft", move: "sleep"}];
  const push = (at, left, right, ease, move) => {
    if (at > keys.at(-1).at + 0.2) keys.push({at, left: typeof left === "string" ? POSES[left] : left, right: typeof right === "string" ? POSES[right] : right, ease, move});
  };
  const script = {
    clap(w) {
      for (let at = w.first + 4; at <= w.last - 4; at += 8) {
        push(at - 2.6, "swingLeft", "swingRight", "soft", "clap");
        push(at - 1.2, "swingLeft", "swingRight", "soft", "clap");
        push(at, "clapLeft", "clapRight", "hit", "clap");
        push(at + 2, "clapLeft", "clapRight", "soft", "clap");           // the palms stay together for two beats
        push(at + 3, "apartLeft", "apartRight", "soft", "clap");
        push(at + 4.2, "swingLeft", "swingRight", "soft", "clap");
      }
      push(w.last, "cradle", "cradle", "soft", "clap");
    },
    mountains(w) {
      push(w.first + 2, "drumHigh", "drumHigh", "soft", "mountains");
      for (let at = w.first + 3, side = 0; at <= w.last - 2; at += 1, side = 1 - side) push(at, side ? "drumHigh" : "drumDown", side ? "drumDown" : "drumHigh", "hit", "mountains");
      push(w.last, "cradle", "cradle", "soft", "mountains");
    },
    gate(w) {
      push(w.first + 3, "gripShut", "gripShut", "soft", "gate");
      push(w.first + 4, "gripShut", "gripShut", "soft", "gate");
      push(w.first + 7, "gripOpen", "gripOpen", "slow", "gate");
      for (let at = w.first + 9; at < w.last - 1; at += 2) push(at, POSES.gripOpen, POSES.gripOpen, "soft", "gate");
      push(w.last + 1, "cradle", "cradle", "soft", "gate");
    },
    bridge(w) {
      push(w.first + 4, "bowl", "bowl", "slow", "bridge");
      push(w.last - 3, "bowl", "bowl", "soft", "bridge");
      push(w.last + 2, "cradle", "cradle", "soft", "bridge");
    },
    end(w) {
      push(w.first + 4, "crown", "crown", "slow", "end");
      push(w.morning - 2, "crown", "crown", "soft", "end");
      push(w.morning, "flower", "flower", "hit", "end");
      push(w.morning + 6, "crown", "crown", "soft", "end");
    },
  };
  push(beatOf(12), "sleeping", "sleeping", "soft", "sleep");
  push(beatOf(RISE[1] * 0.75), "bud", "bud", "slow", "sleep");
  let cursor = Math.round(beatOf(RISE[1] * 0.75));
  const done = new Set();
  let lastMove = "";
  while (cursor < pulseList.length) {
    const w = windows.find((item) => !done.has(item) && cursor + 3 >= item.first);
    if (w) {
      done.add(w);
      script[w.name](w);
      cursor = w.last + (w.name === "bridge" || w.name === "gate" ? 2 : 0);
      continue;
    }
    const t = timeOf(cursor);
    const level = song.parts[Math.max(0, song.parts.findLastIndex((part) => part.t <= t + 0.5))].level / most;
    const mood = level < 0.66 ? "quiet" : level < 0.86 ? "middle" : "loud";
    let name;
    if (t < RISE[1] + 1) name = "flower";
    else {
      if (!bags[mood]?.length) bags[mood] = shuffled(LISTS[mood], random);
      name = bags[mood].shift();
      if (name === lastMove && bags[mood].length) name = bags[mood].shift();
    }
    lastMove = name;
    const isSwapped = random() < 0.4;
    for (const step of MOVES[name]) {
      cursor += step.beats;
      const nextWindow = windows.find((item) => !done.has(item));
      if (nextWindow && cursor > nextWindow.first - 1) break;
      push(cursor, isSwapped ? step.right : step.left, isSwapped ? step.left : step.right, step.ease, name);
    }
  }
  const keyAt = (beat) => Math.max(0, keys.findLastIndex((key) => key.at <= beat));
  const moveAt = (beat) => keys[Math.min(keys.length - 1, keyAt(beat) + 1)].move;
  const handState = (beat, side) => {
    const number = keyAt(beat);
    const from = keys[number], to = keys[number + 1] ?? from;
    const share = to === from ? 1 : (beat - from.at) / (to.at - from.at);
    const name = side < 0 ? "left" : "right";
    return between(from[name], to[name], share, to.ease);
  };

  // 4. The world
  const hands = buildHands(HAND_SIZE);
  const light = buildLandLight();
  const sky = buildSky();
  const ground = buildGround(light);
  const lake = buildLake(light);
  const range = buildRange(light, random);
  const lamps = buildLamps(random);
  const puffs = buildPuffs(random);
  const guests = buildGuests(random);
  const cloud = buildCloud(random);
  const bolts = buildLightning();
  const rain = buildRain(random);
  const snow = buildMotes(3200, {additive: false});
  const glints = buildMotes(3600);
  const crags = buildCrags(random, buildPeakMaterial(light, 0, 0.04));
  crags.show(gap);
  const footWoods = buildFootWoods(random);
  const stag = buildStag(random, buildPeakMaterial(light, 0, 0.06));
  // the mountains that hang in the air: two to drum on, four behind them. [x, y, z, width, height] for the left of the picture and so on
  const isleMaterial = buildPeakMaterial(light, 0, 0.42);
  const narrow = isTall ? 0.72 : 1;
  const ISLES = [[-27, 22, 34, 19, 19], [27, 22, 34, 19, 19], [-74, 54, -28, 21, 23], [68, 36, -48, 23, 25], [-30, 76, -82, 18, 21], [36, 68, -66, 15, 18]];
  const isles = ISLES.map(() => buildIsle(random, isleMaterial));
  const isleLight = new THREE.PointLight(0xffb060, 0, 90, 1.2);

  // A whole hand standing over the ice: all five spread, its back with the nails and knuckles to the camera
  const openX = isTall ? 16 : 22;
  const openingPose = (number, y) => {
    const sideOf = number ? 1 : -1;
    return {wrist: new THREE.Vector3(sideOf * openX, y, 0), fingers: new THREE.Vector3(sideOf * 0.07, 1, 0.1).normalize(), palm: new THREE.Vector3(-sideOf * 0.36, 0, -0.93),
            elbow: new THREE.Vector3(sideOf * openX * 1.2, y - 62, -5), curl: [0.08, 0.1, 0.14, 0.2], spread: 1.2, thumb: [-0.3, 0.06], hook: [0, 0, 0, 0]};
  };
  // the ice each hand bursts through: a ring of places round its wrist
  const iceSpots = [0, 1].flatMap((number) => Array.from({length: 7}, (_, place) => {
    const turn = place / 7 * 6.283 + number;
    return new THREE.Vector3((number ? 1 : -1) * openX + Math.cos(turn) * 6.5, 0, Math.sin(turn) * 5);
  }));
  const iceBreaks = iceSpots.map((_, index) => EMERGE[index < 7 ? 0 : 1] + (index % 7) * 0.04);
  const emerged = (number, t) => smooth(EMERGE[number], EMERGE[number] + EMERGE_S, t);
  // The ice has numbers of its own, and as many are taken from the film's as before, so every later view, guest and mountain stays the same
  for (let taken = 0; taken < 560; taken += 1) random();
  let iceCount = 0;
  const ice = buildIce(iceSpots, () => { const value = Math.sin((iceCount += 1) * 57.583) * 43758.5453; return value - Math.floor(value); });
  scene.add(isleLight, crags.group, footWoods.group, stag.group, ice.mesh, ...isles.map((isle) => isle.group));
  scene.add(sky.mesh, ground, lake.mesh, range.group, lamps.points, puffs.group, guests.group, cloud.mesh, bolts.mesh, rain.mesh, snow.points, glints.points, ...hands.map((one) => one.group));

  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -95, right: 95, top: 95, bottom: -95, near: 20, far: 460});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.5;
  const rim = new THREE.DirectionalLight(0xffffff, 2);
  const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0.9);
  const heart = new THREE.PointLight(0x8fa8ff, 0, 170, 1.1);
  const valley = new THREE.PointLight(0xff8a30, 0, 200, 1.0);
  // a soft warm light from beside the camera, so the side of the bronze we look at is never lost
  const front = new THREE.DirectionalLight(0xffdcb8, 0.75);
  scene.add(key, key.target, rim, fill, heart, valley, front, front.target);

  // the bronze mirrors the sky of its part: one mirror picture for each light
  const pmrem = new THREE.PMREMGenerator(renderer);
  const mirrors = Object.fromEntries(Object.entries(MOODS).map(([name, mood]) => {
    const room = new THREE.Scene();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({side: THREE.BackSide,
      // the mirror is greyer than the sky, so the bronze keeps its own colour under a green or a violet one
      uniforms: Object.fromEntries(["top", "middle", "horizon", "earth"].map((name) => {
        const tint = new THREE.Color(mood[name]);
        const grey = tint.r * 0.3 + tint.g * 0.59 + tint.b * 0.11;
        return [name, {value: tint.lerp(new THREE.Color(grey, grey, grey), 0.6)}];
      })),
      vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 top, middle, horizon, earth; varying vec3 vWay;
        void main() { float h = normalize(vWay).y; vec3 c = mix(horizon, middle, smoothstep(0.0, 0.25, h)); c = mix(c, top, smoothstep(0.2, 0.8, h)); gl_FragColor = vec4(mix(c * 1.4, earth * 2.0, smoothstep(0.0, -0.3, h)), 1.0); }`}));
    room.add(ball);
    for (const [colour, strength, place, wide] of [[mood.key, 3.4, [-30, 22, 24], 17], [mood.rim, 3.0, [32, 8, -26], 14], [0x9a8878, 1.3, [0, 4, 40], 22]]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 1.4), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide}));
      panel.position.set(...place);
      panel.lookAt(0, 0, 0);
      room.add(panel);
    }
    return [name, pmrem.fromScene(room, 0.03).texture];
  }));

  // 5. Which light when
  const moodList = [[0, "ice"], [32, "violet"], [52, "electric"], [72, "green"], [93, "storm"], [113, "electric"]];
  if (bridge) moodList.push([bridge.from, "calm"], [bridge.to, "violet"]);
  for (const event of events) moodList.push([event.from, {clap: "storm", mountains: "violet", gate: "storm"}[event.name]]);
  for (const event of events) if (event.name === "gate") moodList.push([timeOf(event.first + 4.5), "gold"]);
  for (const event of events) moodList.push([event.to, "electric"]);
  moodList.push([song.seconds - END_S, "gold"], [timeOf(end.morning), "morning"]);
  moodList.sort((one, two) => one[0] - two[0]);
  const COLOURS = ["top", "middle", "horizon", "orb", "key", "rim", "sky", "earth", "fog", "cloud"];
  const now_ = Object.fromEntries(COLOURS.map((name) => [name, new THREE.Color()]));
  const other = new THREE.Color();
  const orbWay = new THREE.Vector3();
  const readMood = (t) => {
    const number = Math.max(0, moodList.findLastIndex(([from]) => from <= t));
    const [from, name] = moodList[number];
    const before = MOODS[moodList[Math.max(0, number - 1)][1]], after = MOODS[name];
    const share = number ? smooth(from, from + (name === "morning" ? 0.6 : name === "gold" ? 1.6 : 1.2), t) : 1;
    for (const colour of COLOURS) now_[colour].set(before[colour]).lerp(other.set(after[colour]), share);
    orbWay.set(...before.orbWay).lerp(new THREE.Vector3(...after.orbWay), share).normalize();
    return {keyI: mix(before.keyI, after.keyI, share), rimI: mix(before.rimI, after.rimI, share), stars: mix(before.stars, after.stars, share), orbSize: mix(before.orbSize, after.orbSize, share), name: share > 0.5 ? name : moodList[Math.max(0, number - 1)][1]};
  };

  // 6. The strikes of lightning: on the strong snares of the loud parts, and wherever hands meet something
  const strikes = song.pickHits(song.snares, beatS * 3.5, 0.3).filter(({t}) => t > RISE[1] - 6 && !(bridge && t > bridge.from && t < bridge.to) && song.read(song.intensity, t) > 0.45).map(({t, s}) => ({t, s: 0.4 + s * 0.6}));
  for (const event of events) if (event.name === "clap") for (let at = event.first + 4; at <= event.last - 4; at += 8) strikes.push({t: timeOf(at), s: 1});
  strikes.push({t: timeOf(end.morning), s: 1});
  strikes.sort((one, two) => one.t - two.t);
  // and the strong beats that must be seen: a string is plucked far, the ice jumps, the lamps go out and come back
  const blows = song.pickHits([...song.kicks, ...song.snares].sort((one, two) => one.t - two.t), beatS * 3.6, 0.42)
    .filter(({t}) => t > RISE[1] - 2 && t < song.seconds - 1 && !(bridge && t > bridge.from && t < bridge.to) && song.read(song.intensity, t) > 0.45);
  const lastBlow = (t) => blows.findLast((blow) => blow.t <= t);

  // 7. The views: a new one every eight beats in loud parts, every twelve in calm ones; the great events have their own
  const shots = [];
  let guestBag = [], side = 1, calmViews = 0;
  // two views with one hand or a part of it large, then one of the whole
  const CLOSE = ["fingers", "ground", "forearm", "inside", "lamps", "string", "palm", "thumb", "knuckle"];
  const WIDE = ["front", "high", "ice", "valley", "side", "above", "far"];
  const viewBags = {close: shuffled(CLOSE, random), wide: shuffled(WIDE, random)};
  const addShot = (beat, view, more = {}) => shots.push({beat, view, side, ...more});
  const EVENT_VIEWS = {
    clap: [[0, "clapNear"], [6, "sky"], [9, "clapNear"], [14.5, "clapLow"], [17.5, "sky"]],
    mountains: [[0, "drumFront"], [6, "drumSide"], [10, "drumLow"], [15, "drumHigh"], [19, "drumOther"]],
    gate: [[0, "gateNear"], [4, "gateWide"], [11, "gateThrough"], [16, "gateKnuckle"], [20, "gateWide"]],
    bridge: [[0, "front"], [4, "bowl"], [11, "bowlOver"], [17, "shore"], [22, "bowl"]],
    end: [[0, "crownLow"], [6, "crownWide"], [12, "morning"]],
  };
  // the opening: close on the first hand bursting up, then back far enough to hold both whole while the second comes
  for (const [second, view, which] of [[0, "emerge", 0], [4.6, "wake", 1]]) shots.push({beat: second ? Math.round(beatOf(second)) : -1, view, side: which ? 1 : -1, guest: "none"});
  for (let beat = Math.round(beatOf(OPENING_S)); beat < pulseList.length;) {
    const w = windows.find((item) => beat >= item.first && beat < item.last);
    side = -side;
    if (w) {
      const list = EVENT_VIEWS[w.name].filter(([at]) => at < w.last - w.first - 2);
      for (const [at, view] of list) { addShot(w.first + at, view, {event: w}); side = -side; }
      beat = w.last;
      continue;
    }
    const t = timeOf(beat);
    const long = song.read(song.intensity, t + 1) > 0.55 ? 8 : 12;
    const nextWindow = windows.find((item) => item.first > beat);
    let stop = beat + long;
    if (nextWindow && nextWindow.first - stop < 5) stop = nextWindow.first;
    let view;
    // once in the song the camera goes round to the back of the right wrist, where the foundry's mark is cast
    const isMark = t > song.seconds * 0.36 && !shots.some((shot) => shot.view === "mark");
    if (isMark) { view = "mark"; stop = Math.min(stop, beat + 8); }
    else if (t < 24) view = "wake";
    else {
      const kind = calmViews++ % 3 === 2 ? "wide" : "close";
      if (!viewBags[kind].length) viewBags[kind] = shuffled(kind === "wide" ? WIDE : CLOSE, random);
      view = viewBags[kind].shift();
      // strings are only seen where there are some
      if (view === "string" && t < RISE[1]) view = "palm";
    }
    if (!guestBag.length) guestBag = shuffled(["cranes", "balloon", "train", "deer", "cranes", "deer", "none"], random);
    const takesGuest = ["front", "valley", "side", "low", "wake", "ice", "lamps"].includes(view);
    // the deer stands in the green verse: its first view with room for a guest is the deer's
    const green = moodList.findLast(([from]) => from <= t)?.[1] === "green" && !shots.some((shot) => shot.guest === "deer" && moodList.findLast(([from]) => from <= timeOf(shot.beat))?.[1] === "green");
    addShot(beat, view, {guest: takesGuest ? (green ? "deer" : guestBag.shift()) : "none"});
    beat = stop;
  }
  const shotAt = (beat) => shots.findLast((shot) => shot.beat <= beat) ?? shots[0];

  // 8. The camera
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  const spot = new THREE.Vector3(), spot2 = new THREE.Vector3(), normal = new THREE.Vector3();
  const palmAt = [new THREE.Vector3(), new THREE.Vector3()], stormAt = new THREE.Vector3(), flashAt = new THREE.Vector3();
  const feet = [new THREE.Vector3(), new THREE.Vector3()];
  const readNormal = (one) => normal.copy(one.readPalm(spot2.set(0, 0.6, 1), spot)).sub(one.readPalm(spot2.set(0, 0.6, 0), new THREE.Vector3())).normalize();
  const far = isTall ? 1.12 : 1;
  const set = (ex, ey, ez, lx, ly, lz, fov) => { eye.set(ex, ey, ez); look.set(lx, ly, lz); camera.fov = fov; };
  const VIEWS = {
    wake: (s) => set(-20 + s * 1.2, 9 + s * 0.9, (118 - s * 3) * far, 0, 17 + s * 0.5, 0, 44),
    front: (s, k) => set(k * (16 - s * 2.5), 17 + s * 1.2, (156 - s * 3.5) * far, 0, 46, 0, 43),
    valley: (s, k) => set(k * (54 - s * 3), 6 + s * 0.3, (116 - s * 2) * far, -k * 4, 47, 0, 52),    side: (s, k) => set(k * (128 - s * 3) * far, 40 + s, (94 + s * 3) * far, 0, 44, 0, 43),
    above: (s, k) => set(k * (48 - s * 5), (158 - s * 3) * far, 92 - s * 2, 0, 34, -14, 46),
    far: (s, k) => set(k * (150 - s * 4), 30 + s * 0.5, (318 - s * 7) * far, 0, 46, 0, 29),
    knuckle: (s, k, hand) => {
      hand.readPalm(spot2.set(0.05, 0.9, -0.3), spot);
      eye.set(spot.x + Math.sign(spot.x) * (36 - s * 1.6), spot.y + 12 - s * 0.6, spot.z - 44 + s * 1.4);
      look.copy(spot).lerp(stormAt, 0.45);
      look.y -= 6;
      camera.fov = 54;
    },
    string: (s, k, hand, other_) => {
      hand.readTip(1, spot);
      other_.readTip(1, spot2);
      const sign = Math.sign(spot.x - spot2.x) || 1;
      eye.set(spot.x + sign * (46 - s * 3), spot.y + 15 - s * 0.8, spot.z + 52 - s * 2);
      look.copy(spot2).lerp(spot, 0.5);
      camera.fov = 50;
    },
    thumb: (s, k, hand) => {
      hand.readTip(4, spot);
      const tip = spot.clone();
      readNormal(hand);
      eye.copy(tip).addScaledVector(normal, 24 - s * 1.5).add(spot.set(s * 1.4 * k, 5, 9));
      look.copy(tip).add(spot.set(0, -1, 0));
      camera.fov = 40;
    },
    palm: (s, k, hand) => {
      const centre = hand.readPalm(spot2.set(0, 0.85, 0), new THREE.Vector3());
      readNormal(hand);
      eye.copy(centre).addScaledVector(normal, 56 - s * 3).add(spot.set(k * s * 2, -6, 12));
      eye.y = Math.max(eye.y, 7);
      look.copy(centre).add(spot.set(0, 2, 0));
      camera.fov = 46;
    },
    mark: (s) => {
      const at = hands[0].readPalm(spot2.set(-0.01, -0.44, -0.4), new THREE.Vector3());
      normal.copy(hands[0].readPalm(spot2.set(-0.01, -0.44, -1.4), spot)).sub(at).normalize();
      eye.copy(at).addScaledVector(normal, 34 - s * 2.2).add(spot.set(s * 1.2 - 3, 3, 0));
      eye.y = Math.max(eye.y, 6);
      look.copy(at).add(spot.set(0, 3 - s * 0.3, 0));
      camera.fov = 40;
    },
    // from high above and in front, so both hands' fans of fingers are seen past each other when the flat palms meet
    clapNear: (s) => set(0, 112 - s * 1.5, (70 - s * 1.5) * far, 0, 38, 2, 48),
    // close to one hand as it bursts up, the whole of it in the picture
    emerge: (s, k) => set(k * (openX + 9 - s), 11 + s * 0.4, (73 - s * 1.6) * far, k * openX, 15 + s * 0.3, 0, 42),
    // both hands as near as they fit, however far apart and however high they are
    wake: (s, k) => {
      const tan = Math.tan((isTall ? Math.min(95, 44 * 1.4) : 44) * Math.PI / 360);
      // by the fingertips, so no finger ever leaves the picture
      const top = Math.max(...hands.map((one) => one.readTip(2, spot).y));
      const distance = Math.max((Math.abs(palmAt[1].x - palmAt[0].x) / 2 + 20) / (tan * camera.aspect), (top + 22) / (2 * tan)) - s * 0.5;
      set(k * (7 - s), 9, distance, 0, (top - 2) / 2, 0, 44);
    },
    fingers: (s, k, hand) => {
      const tip = hand.readTip(2, new THREE.Vector3());
      const base = hand.readPalm(spot2.set(0, 1.0, 0), new THREE.Vector3());
      readNormal(hand);
      eye.copy(base).lerp(tip, 0.4).addScaledVector(normal, 33 - s * 1.5).add(spot.set(k * (7 - s), -4, 6));
      look.copy(base).lerp(tip, 0.65);
      camera.fov = 40;
    },
    ground: (s, k, hand) => {
      const centre = hand.readPalm(spot2.set(0, 0.8, 0.2), new THREE.Vector3());
      readNormal(hand);
      eye.set(centre.x - Math.sign(centre.x) * (9 - s) + normal.x * 12, 3, centre.z + 34 - s + Math.max(0, normal.z) * 10);
      look.copy(centre).add(spot.set(0, -1, 0));
      camera.fov = 48;
    },
    forearm: (s, k, hand) => {
      hand.readArm(2.3, spot);
      eye.copy(spot).add(spot2.set(Math.sign(spot.x) * (15 - s), -6 + s * 0.5, 22));
      eye.y = Math.max(eye.y, 4);
      hand.readPalm(spot2.set(0, 0.6, 0), look);
      camera.fov = 52;
    },
    inside: (s, k, hand) => {
      hand.readPalm(spot2.set(0, 0.95, 0), look);
      eye.copy(stormAt).add(spot.set(-Math.sign(look.x) * (8 - s), 7 - s * 0.4, 16));
      camera.fov = 56;
    },
    lamps: (s, k, hand) => {
      hand.readPalm(spot2.set(0.05, 1.05, -0.2), spot);
      const sign = Math.sign(spot.x);
      eye.copy(spot).add(spot2.set(sign * (7 - s), 17 + s * 0.6, -29 + s));
      look.copy(spot).add(spot2.set(-sign * 4, -14, 14));
      camera.fov = 54;
    },
    high: (s, k) => set(k * (34 - s * 3), (190 - s * 4) * far, 74 - s, 0, 22, -26, 48),
    ice: (s, k) => set(k * (30 - s * 2.4), 2.6, (104 - s * 2.4) * far, 0, 38, -4, 58),
    sky: (s, k) => set(k * (8 + s), 4, (104 + s * 6) * far, 0, 70 + s * 1.5, -20, 68),
    clapLow: (s, k) => set(k * (60 - s * 4), 6, (92 - s) * far, 0, 46, 0, 56),
    drumFront: (s, k) => set(k * (12 - s * 1.4), 50 + s, (122 - s * 2) * far, 0, 37, 10, 48),
    drumSide: (s, k) => set(k * (70 - s * 3) * narrow, 54, (90 - s * 2) * far, k * 22 * narrow, 38, 28, 46),
    drumOther: (s, k) => set(-k * (62 - s * 3) * narrow, 40, (96 - s * 2) * far, -k * 18 * narrow, 40, 24, 48),
    drumLow: (s, k) => set(k * (42 - s * 3), 8, (96 - s * 2) * far, k * 2, 40, 0, 62),
    drumHigh: (s, k) => set(k * 22, (126 - s * 2) * far, 108 - s * 2, 0, 30, 4, 52),
    gateNear: (s) => set(-14 + s * 2, 24, (130 - s * 4) * far, 0, 52, -10, 46),
    gateWide: (s, k) => set(k * (9 - s), 14 + s, (170 - s * 6) * far, 0, 52, -20, 50),
    gateThrough: (s) => set(0, 34 + s, (118 - s * 8) * far, 0, 55, -60, 62),
    gateKnuckle: (s, k) => set(k * (78 - s * 2), 52 - s, (80 - s * 2) * far, -k * 16, 50, -40, 54),
    bowl: (s, k) => set(k * (13 - s * 1.5), 92 - s * 1.6, (58 - s * 1.6) * far, 0, 34, 4, 44),
    bowlOver: (s, k) => set(k * (42 - s * 2), 60 - s, (-46 + s * 2) * far, 0, 34, 12, 50),
    shore: (s, k) => set(k * (34 - s * 2), 6 + s * 0.4, (118 - s * 2) * far, 0, 34, 0, 46),
    crownLow: (s, k) => set(k * (30 - s * 2), 5, (100 - s) * far, 0, 58, 0, 60),
    crownWide: (s, k) => set(k * (8 + s), 20 + s * 2, (158 + s * 5) * far, 0, 52, 0, 46),
    morning: (s, k) => set(k * (50 + s * 4), 44 + s * 5, (190 + s * 14) * far, 0, 46, 0, 44),
  };

  const flashLevel = (t) => {
    let value = 0;
    for (const strike of strikes) {
      const age = t - strike.t;
      if (age < 0) break;
      if (age < 0.5) value = Math.max(value, strike.s * Math.exp(-age * 17));
    }
    return value;
  };
  const chance = (number) => { const value = Math.sin(number * 91.345) * 47453.5453; return value - Math.floor(value); };
  const levels = new Float32Array(PEAKS);

  // The range: each ridge stands as high as its band. In the drumming it jumps and turns, and lands as another mountain
  const drumming = events.find((event) => event.name === "mountains");
  const reshaped = range.peakList.map(() => ({high: 0.62 + random() * 0.9, wide: 0.82 + random() * 0.4}));
  function drawRange(t, beat, waveFar) {
    range.peakList.forEach((peak, number) => {
      const level = (song.bandAt(t, peak.share) + song.bandAt(t - 0.04, peak.share) + song.bandAt(t - 0.08, peak.share)) / 3;
      levels[number] = level;
      const {mesh, home} = peak;
      // the drumming shakes the range, and afterwards it stands as another range
      let lift = 0, after = 0;
      if (drumming) {
        after = smooth(drumming.first + 4, drumming.first + 8, beat);
        if (beat > drumming.first + 3 && beat < drumming.last - 1) lift = Math.abs(Math.sin((beat + (number % 2) * 0.5) * Math.PI)) * 6 * chance(number + Math.floor(beat) * 57);
      }
      const tall = mix(1, reshaped[number].high, after), broad = mix(1, reshaped[number].wide, after);
      mesh.scale.set(peak.wide * broad, peak.high * tall * (0.45 + Math.max(0, level) ** 1.25 * 0.95), peak.wide * broad);
      mesh.position.set(home.x, home.y + lift, home.z);
      const bent = waveFar > 0 ? Math.exp(-(((Math.hypot(home.x, home.z) - waveFar) / 60) ** 2)) * 0.3 : 0;
      mesh.rotation.set(-bent * home.z / -300, peak.face, -bent * Math.sign(home.x));
      mesh.material.uniforms.lit.value = level * level * 1.5;
    });
  }

  // The moments snow comes down off the bronze: every blow, and every time a hand lands a move
  const slides = [...blows.map(({t}) => t), ...keys.filter((item) => item.ease === "hit").map((item) => timeOf(item.at))].sort((one, two) => one - two);

  // The beats on which each drummed mountain is struck: the left one, then the right one, turn about
  const drumHits = [0, 1].map((half) => (drumming ? Array.from({length: Math.max(0, drumming.last - 2 - drumming.first - 3 - half) / 2 + 1 | 0}, (_, number) => timeOf(drumming.first + 3 + half + number * 2)) : []));
  function drawIsles(t, beat) {
    isleLight.intensity = 0;
    isles.forEach((isle, number) => {
      const [x, y, z, wide, high] = ISLES[number];
      const up = drumming ? smooth(drumming.first - 0.5, drumming.first + 2.6, beat) * smooth(drumming.last + 1.5, drumming.last - 1, beat) : 0;
      isle.group.visible = up > 0.01;
      if (!isle.group.visible) return;
      const hit = number < 2 ? drumHits[number].findLast((at) => at <= t) : drumHits[number % 2].findLast((at) => at <= t - 0.08 * number);
      const age = hit === undefined ? 9 : t - hit;
      const struck = (number < 2 ? 1 : 0.55) * (age < 3 ? 1 : 0);
      const open = Math.exp(-age * 2.4) * (1 - Math.exp(-age * 28)) * 1.25 * struck;
      const inner = Math.exp(-age * 2.0) * struck;
      const size = wide * (isTall && number < 2 ? 0.74 : 1);
      isle.group.position.set(x * narrow, mix(-40, y, up) + Math.sin(t * 0.9 + number * 1.7) * 1.3 - Math.exp(-age * 5) * (number < 2 ? 5 : 1.5), z);
      isle.group.rotation.set(Math.sin(t * 0.5 + number) * 0.05, number < 2 ? Math.sin(t * 0.33 + number) * 0.22 : t * 0.11 * (number % 2 ? 1 : -1) + number, Math.sin(t * 0.63 + number * 2) * 0.05);
      isle.group.scale.set(size, high * (size / wide), size);
      isle.show(open, inner);
      if (number < 2 && inner * up > isleLight.intensity / 900) {
        isleLight.position.copy(isle.group.position).add(spot.set(0, 8, 6));
        isleLight.intensity = inner * up * 900;
      }
      // water falls from its rim
      for (let drop = 0; drop < 170; drop += 1) {
        const id = drop + number * 613;
        const share = (t * (0.42 + chance(id) * 0.08) + chance(id + 1)) % 1;
        const fall = Math.floor(chance(id + 2) * 3);
        const turn = 0.5 + fall * 0.9 + number;
        const fx = isle.group.position.x + Math.cos(turn) * size * 0.8, fz = isle.group.position.z + Math.abs(Math.sin(turn)) * size * 0.8;
        glints.add(fx + (chance(id + 3) - 0.5) * (1 + share * 5), isle.group.position.y - share * 26, fz + (chance(id + 4) - 0.5) * (1 + share * 3), 0.35 + share * 1.8, 0.42, 0.6, 0.85, up * 0.3 * (1 - share));
      }
      // rock and sparks thrown out of the crack
      if (number < 2 && age < 1.2) for (let piece = 0; piece < 200; piece += 1) {
        const id = piece + number * 997 + Math.floor(hit * 10);
        const speed = 8 + chance(id) * 26, turn = chance(id + 1) * 6.283;
        const px = isle.group.position.x + Math.cos(turn) * speed * age * 0.55, pz = isle.group.position.z + Math.sin(turn) * speed * age * 0.55;
        const py = isle.group.position.y + 5 + (chance(id + 2) * 30 - 6) * age - 24 * age * age;
        if (piece % 2) glints.add(px, py, pz, 0.7 + chance(id + 3), 1.0, 0.62, 0.2, up * (1 - age / 1.2));
        else snow.add(px, py, pz, 0.9 + chance(id + 3) * 2.2, 0.12, 0.09, 0.11, up * (1 - age / 1.2));
      }
    });
  }

  // Snow thrown from the tops of the loud ridges, ice and earth that slide off the rising hands, water off the thumbs
  let nearFill = false;              // the near ground of a tall picture is filled
  function drawMotes(t, beat) {
    snow.clear();
    glints.clear();
    // lamp villages on the near ice of a tall picture, each window swaying with the song and doubled in the water
    if (nearFill) for (let village = 0; village < 22; village += 1) {
      const vx = (chance(village + 5) - 0.5) * 108, vz = 36 + (village / 22) * 170 + chance(village + 9) * 12;
      for (let lamp = 0; lamp < 26; lamp += 1) {
        const id = village * 41 + lamp;
        const x = vx + (chance(id + 1) - 0.5) * 17, z = vz + (chance(id + 2) - 0.5) * 9;
        const shine = 0.55 + 0.35 * Math.sin(t * 2.1 + village + lamp * 0.7);
        glints.add(x, 0.9, z, 0.3 + chance(id + 3) * 0.35, 1.0, 0.6, 0.2, shine);
        glints.add(x, 0.55, z + 1.4, 0.22, 1.0, 0.5, 0.15, shine * 0.35);
      }
    }
    range.peakList.forEach((peak, number) => {
      for (let flake = 0; flake < 14; flake += 1) {
        const share = (t * 0.85 + flake / 14 + number * 0.37) % 1;
        const level = song.bandAt(t - share * 1.1, peak.share);
        if (level < 0.42) continue;
        const roll = chance(flake * 13 + number);
        const {position, scale} = peak.mesh;
        snow.add(position.x + (roll - 0.3) * scale.x * 0.5 * share * 3, position.y + scale.y * (0.97 + share * 0.3 - share * share * 0.3) + roll * 4 * share, position.z,
                 3 + share * 9, 0.62, 0.74, 0.95, (level - 0.42) * 1.5 * (1 - share));
      }
    });
    const climbing = smooth(RISE[0] - 1, RISE[0] + 3, t) * smooth(RISE[1] + 7, RISE[1] - 4, t);
    hands.forEach((one, handNumber) => {
      // ice slides off a hand as it bursts up, and again as both climb
      const burst = smooth(EMERGE[handNumber], EMERGE[handNumber] + 0.8, t) * smooth(EMERGE[handNumber] + 8, EMERGE[handNumber] + 2.5, t);
      const rising = Math.max(climbing, burst * 0.9);
      if (rising <= 0.01) return;
      for (let piece = 0; piece < 620; piece += 1) {
        const id = piece + handNumber * 997;
        const share = (t * (0.16 + chance(id) * 0.14) + chance(id + 3)) % 1;
        const where = chance(id + 7);
        if (where < 0.4) one.readPalm(spot2.set((chance(id + 1) - 0.5) * 0.9, chance(id + 2) * 1.1, (chance(id + 4) - 0.5) * 0.5), spot);
        else if (where < 0.62) one.readTip(Math.floor(chance(id + 5) * 5), spot);
        else one.readArm(chance(id + 6) * 2.6, spot).add(spot2.set((chance(id + 1) - 0.5) * 17, 0, (chance(id + 4) - 0.5) * 17));
        const y = spot.y - share * share * 46;
        if (y < 0 || spot.y < 1) continue;
        const isIce = chance(id + 8) < 0.45;
        snow.add(spot.x + (chance(id + 9) - 0.5) * share * 10, y, spot.z + 4 + share * 3, 0.25 + chance(id + 10) ** 3 * (isIce ? 1.1 : 1.8),
                 ...(isIce ? [0.45, 0.58, 0.85] : [0.13, 0.09, 0.08]), rising * 0.8 * (1 - share * share));
      }
      // the clouds of dust where the arms break the ground
      const foot = feet[handNumber];
      for (let puff = 0; puff < 130; puff += 1) {
        const id = puff + handNumber * 311;
        const share = (t * 0.2 + chance(id)) % 1;
        const turn = chance(id + 1) * 6.283;
        const far_ = 9 + share * 17 + chance(id + 2) * 5;
        snow.add(foot.x + Math.cos(turn) * far_, 1 + share * 9 * chance(id + 3), foot.z + Math.sin(turn) * far_, 6 + share * 9, 0.34, 0.4, 0.55, rising * 0.3 * (1 - share));
      }
    });
    // water runs off the thumbs and falls a long way
    const running = smooth(RISE[1], RISE[1] + 6, t);
    if (running > 0.01) hands.forEach((one, handNumber) => {
      one.readTip(4, spot);
      for (let drop = 0; drop < 700; drop += 1) {
        const id = drop + handNumber * 1401;
        const share = (t * (0.3 + chance(id + 2) * 0.06) + chance(id + 3)) % 1;
        const y = spot.y - share * (6 + share * 38);
        if (y < 0.5) continue;
        glints.add(spot.x + (chance(id) - 0.5) * (0.4 + share * 5) + Math.sin(share * 5 + t) * share, y, spot.z + (chance(id + 1) - 0.5) * (0.4 + share * 4) + share * 2,
                   0.22 + share * 1.3, 0.3, 0.45, 0.68, running * 0.2 * (1 - share * 0.75));
      }
    });
    // snow that slides off the bronze when it moves
    const last = slides.findLastIndex((at) => at <= t);
    for (let back = 0; back < 3 && last - back >= 0; back += 1) {
      const age = t - slides[last - back];
      if (age > 1.5 || t < RISE[1] - 4) continue;
      hands.forEach((one, handNumber) => {
        for (let piece = 0; piece < 150; piece += 1) {
          const id = piece + handNumber * 431 + (last - back) * 29;
          const where = chance(id);
          if (where < 0.35) one.readPalm(spot2.set((chance(id + 1) - 0.5) * 0.9, chance(id + 2) * 1.1, (chance(id + 3) - 0.5) * 0.4), spot);
          else if (where < 0.6) one.readTip(Math.floor(chance(id + 4) * 5), spot);
          else one.readArm(chance(id + 5) * 2.4, spot).add(spot2.set((chance(id + 1) - 0.5) * 12, 2, (chance(id + 3) - 0.5) * 12));
          const late = age - chance(id + 6) * 0.3;
          if (late < 0) continue;
          const y = spot.y - 5 * late - (13 + chance(id + 7) * 9) * late * late;
          if (y < 0) continue;
          snow.add(spot.x + (chance(id + 8) - 0.5) * (2 + late * 6), y, spot.z + 3 + (chance(id + 9) - 0.5) * 4, 0.3 + chance(id + 10) ** 2 * 1.3 + late * 0.6, 0.55, 0.68, 0.95, 0.85 * (1 - age / 1.5));
        }
      });
    }
    // a blow shakes the ice and throws the snow up round both arms
    const blow = lastBlow(t);
    if (blow && t - blow.t < 1.3) {
      const age = t - blow.t;
      feet.forEach((foot, handNumber) => {
        for (let piece = 0; piece < 280; piece += 1) {
          const id = piece + handNumber * 577 + Math.floor(blow.t * 10);
          const turn = chance(id) * 6.283, far_ = 8 + chance(id + 1) * 8 + age * (10 + chance(id + 2) * 36);
          const y = 0.8 + (10 + chance(id + 3) * 26) * age - 24 * age * age;
          if (y < 0) continue;
          snow.add(foot.x + Math.cos(turn) * far_, y, foot.z + Math.sin(turn) * far_ * 0.8, 0.8 + chance(id + 4) * 1.6 + age * 3, 0.62, 0.72, 0.95, blow.s * (1 - age / 1.3) * 0.9);
        }
      });
    }
  }

  // The strings between the fingertips, the bolts to the ground, and the flood of bolts through the open sky
  const colour = new THREE.Color();
  const swing = new THREE.Vector3();
  function drawLightning(t, beat, move, storm, gate) {
    bolts.clear();
    const eyeAt = camera.position;
    const playing = {strum: 1, hammer: 1, pluck: 1, roll: 0.75, catch: 0.55, cradle: 0.5, pull: 0.7, squeeze: 0.45, turn: 0.3, snap: 0.6, raise: 0.6, flower: 0.45, end: 0.55}[move] ?? 0;
    const blow = lastBlow(t);
    const blowAge = blow ? t - blow.t : 9;
    // after a strong beat the strings are plucked far out of their line and swing back and forth
    const pluck = Math.exp(-blowAge * 3.1) * Math.cos(blowAge * 17);
    const strung = Math.max(playing, blowAge < 1.2 ? 0.8 : 0) * smooth(RISE[1] - 7, RISE[1] + 1, t);
    if (strung > 0.01) {
      const snare = song.pulse(song.snares, t, 7), kick = song.pulse(song.kicks, t, 7);
      for (let finger = 0; finger < 5; finger += 1) {
        hands[0].readTip(finger, spot);
        hands[1].readTip(finger, spot2);
        const long = spot.distanceTo(spot2);
        if (long > 120) continue;
        const band = song.bandAt(t, finger / 4);
        const own = finger % 2 ? snare : kick;
        swing.set(0, -1, 0.35).multiplyScalar(Math.sin(t * 61 + finger * 1.7) * own * 1.5 + pluck * (13 + finger * 2.2) * (finger % 2 ? 0.75 : 1));
        colour.setRGB(0.5, 0.72, 1.5).multiplyScalar(strung * (0.4 + band * 0.9 + own * 0.8));
        bolts.bolt(spot.clone(), spot2.clone(), {seed: Math.floor(t * 18) * 5 + finger, wild: 0.028 + own * 0.035 + storm * 0.01, wide: 0.42 + band * 0.6 + own * 0.5, colour, eye: eyeAt, steps: 44, swing, taper: 0.3, branch: own * 0.3});
      }
      // a small crackle round each fingertip
      for (const one of hands) for (let finger = 0; finger < 5; finger += 1) {
        one.readTip(finger, spot);
        const seed = Math.floor(t * 15) + finger * 7 + (one === hands[0] ? 0 : 50);
        spot2.copy(spot).add(new THREE.Vector3(chance(seed) - 0.5, chance(seed + 1) - 0.3, chance(seed + 2) - 0.5).multiplyScalar(4 + kick * 5));
        colour.setRGB(0.5, 0.7, 1.4).multiplyScalar(strung * (0.18 + kick * 0.7));
        bolts.bolt(spot.clone(), spot2.clone(), {seed, wild: 0.16, wide: 0.28, colour, eye: eyeAt, steps: 8, taper: 0.8});
      }
    }
    for (let number = strikes.length - 1; number >= 0; number -= 1) {
      const strike = strikes[number];
      const age = t - strike.t;
      if (age < 0) continue;
      if (age > 0.2) break;
      for (let branch = 0; branch < (strike.s > 0.8 ? 3 : 1); branch += 1) {
        const id = number * 13 + branch * 5;
        const x = (chance(id) - 0.5) * 300, z = -60 - chance(id + 1) * 190;
        spot.copy(stormAt).add(spot2.set((chance(id + 2) - 0.5) * 16, -8, -4));
        colour.setRGB(0.75, 0.78, 1.7).multiplyScalar(strike.s * Math.exp(-age * 12));
        bolts.bolt(spot.clone(), new THREE.Vector3(x, 8 + chance(id + 3) * 26, z), {seed: id + Math.floor(age * 30), wild: 0.1, wide: 0.9, colour, eye: eyeAt, steps: 36, branch: 0.85});
      }
    }
    if (gate > 0.02) for (let number = 0; number < 16; number += 1) {
      const seed = Math.floor(t * 9 + number * 0.37) * 31 + number;
      const age = (t * 9 + number * 0.37) % 1;
      spot.set((chance(seed) - 0.5) * 36, 36 + chance(seed + 1) * 56, -52);
      spot2.set((chance(seed + 2) - 0.5) * 220, chance(seed + 3) * 40, -10 + chance(seed + 4) * 50);
      colour.setRGB(1.7, 1.05, 0.34).multiplyScalar(gate * (1 - age) ** 2 * 1.1);
      bolts.bolt(spot.clone(), spot2.clone(), {seed, wild: 0.09, wide: 0.75, colour, eye: eyeAt, steps: 30, branch: 0.5});
    }
    bolts.finish();
  }

  // The clap's wall of pressed air, the water in the two palms, and the one small light above them
  const shock = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {power: {value: 0}},
    vertexShader: "varying vec3 vWay, vSide, vWorld; void main() { vWay = position; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; vSide = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float power; varying vec3 vWay, vSide, vWorld;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vSide), normalize(cameraPosition - vWorld))), 7.0);
        float torn = smoothstep(-0.35, 0.9, sin(vWay.x * 9.0 + sin(vWay.z * 7.0) * 3.0) * sin(vWay.y * 13.0 + vWay.x * 5.0 + sin(vWay.z * 19.0))) * (0.6 + 0.4 * sin(vWay.y * 47.0 + vWay.x * 31.0));
        gl_FragColor = vec4(vec3(0.7, 0.82, 1.0) * rim * torn * power * 0.55 * exp(-max(vWorld.y - 12.0, 0.0) / 75.0) + vec3(0.8, 0.9, 1.0) * exp(-abs(vWorld.y - 3.0) * 0.09) * power * 0.8, 1.0);
      }`}));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 160, 4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {power: {value: 0}},
    vertexShader: "varying float vFar; void main() { vFar = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float power; varying float vFar; void main() { float share = clamp((vFar - 0.86) / 0.14, 0.0, 1.0); gl_FragColor = vec4(vec3(0.75, 0.86, 1.0) * pow(share, 3.0) * power * 1.6, 1.0); }"}));
  const water = [0, 1].map(() => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: {time: {value: 0}, shine: {value: 0}},
      vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float time, shine; varying vec2 at;
        float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          #define H(q) fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453)
          return mix(mix(H(i), H(i + vec2(1, 0)), f.x), mix(H(i + vec2(0, 1)), H(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float ripple = 0.0;
          for (int i = 0; i < 7; i++) {
            float n = float(i);
            float age = fract(time * 1.3 + n * 0.143);
            float turn = floor(time * 1.3 + n * 0.143) * 2.4 + n * 2.1;
            vec2 from = vec2(cos(turn), sin(turn)) * (0.15 + 0.5 * fract(turn * 1.7));
            ripple += smoothstep(0.035, 0.0, abs(length(at - from) - age * 0.55)) * (1.0 - age);
          }
          float away = length(at);
          float shimmer = smoothstep(0.55, 0.85, grain(at * 7.0 + time * 1.7) * 0.6 + grain(at * 17.0 - time * 2.3) * 0.4);
          vec3 colour = vec3(0.012, 0.035, 0.07) + vec3(1.0, 0.68, 0.32) * exp(-away * away * 4.0) * (0.12 + shimmer * 0.8) + vec3(0.6, 0.72, 1.0) * ripple * 0.3 + vec3(0.1, 0.13, 0.22) * smoothstep(0.6, 1.0, away);
          gl_FragColor = vec4(colour, shine * (1.0 - smoothstep(0.7, 1.0, away)) * 0.78);
        }`}));
    mesh.renderOrder = 2;
    return mesh;
  });
  const wisp = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), new THREE.MeshBasicMaterial({color: new THREE.Color(4, 2.7, 1.3)}));
  const wispLight = new THREE.PointLight(0xffc074, 0, 80, 1.2);
  scene.add(shock, ring, ...water, wisp, wispLight);

  const radii = new THREE.Vector3(), deep = new THREE.Color(), lit = new THREE.Color(), glow = new THREE.Color();
  const clapEvent = events.find((event) => event.name === "clap");
  const gateEvent = events.find((event) => event.name === "gate");
  const riftWay = new THREE.Vector3();

  return {
    facts: () => ({events: events.map(({name, from, to}) => ({name, from: +from.toFixed(2), to: +to.toFixed(2)})), bridge: bridge && [bridge.from, bridge.to], end: end.from,
                   shots: shots.map((shot) => `${timeOf(shot.beat).toFixed(1)}:${shot.view}:${shot.guest ?? ""}`)}),
    // of the last picture drawn: how far the camera is from the bronze (below 0 it is inside), and which view it is
    check(t) {
      let nearest = 1e9;
      const spotList = [];
      for (const one of hands) {
        const bones = one.meshList[0].skeleton.bones;
        for (let finger = 0; finger < 5; finger += 1) {
          const joints = [1, 2 + finger * 3, 3 + finger * 3, 4 + finger * 3].map((number) => bones[number].getWorldPosition(new THREE.Vector3()));
          joints.push(one.readTip(finger, new THREE.Vector3()));
          joints.slice(1).forEach((to, part) => spotList.push([joints[part], to, part ? 0.12 : 0.3]));
        }
        spotList.push([one.readArm(0, new THREE.Vector3()), one.readArm(2, new THREE.Vector3()), 0.45], [one.readArm(2, new THREE.Vector3()), one.readArm(4.3, new THREE.Vector3()), 0.6]);
      }
      for (const [from, to, thick] of spotList) for (let step = 0; step <= 8; step += 1) nearest = Math.min(nearest, look.copy(from).lerp(to, step / 8).distanceTo(camera.position) - thick * HAND_SIZE);
      return {nearest, view: shotAt(beatOf(t)).view};
    },
    draw(t, now) {
      const beat = beatOf(t);
      const share = beat - Math.floor(beat);
      const power = pulseList[clamp(Math.floor(beat), 0, pulseList.length - 1)].s;
      const thump = t >= pulseList[0].t ? power * Math.exp(-share * beatS * 7) : 0;
      const move = moveAt(beat);
      const w = windowAt(beat);
      const flash = flashLevel(t);
      const mood = readMood(t);
      const rise = smooth(RISE[0], RISE[1], t);
      const calm = bridge ? smooth(bridge.from, bridge.from + 2.5, t) * smooth(bridge.to + 1, bridge.to - 0.5, t) : 0;
      const morning = smooth(timeOf(end.morning), timeOf(end.morning) + 1.2, t);
      const crowned = smooth(end.from, end.from + 4, t);

      // 1. The hands
      hands.forEach((one, number) => {
        const sideOf = number ? 1 : -1;
        const state = handState(beat, sideOf);
        const tremble = now.kick * 0.035 * smooth(RISE[0], RISE[1], t);
        state.c = state.c.map((value, finger) => clamp(value + tremble * Math.sin(finger * 2.1 + Math.floor(beat) * 1.3 + number), 0, 1));
        const sunk = rise > 0 && rise < 1 ? Math.sin(t * 23) * 0.25 + thump * 1.2 : 0;
        const struck = lastBlow(t);
        const breath = sunk + thump * 1.5 * rise + Math.sin(t * 0.7 + number * 2) * 0.7 * rise - (struck ? Math.exp(-(t - struck.t) * 11) * 2.6 * struck.s : 0);
        const placed = placeHand(state, sideOf, gap, breath);
        placed.elbow.y = Math.min(placed.elbow.y, -34);
        // In the opening each whole hand bursts up through the ice and stands there, spread, until both rise into their play
        const up = smooth(RISE[0] + 3, RISE[1], t);
        if (up < 1) {
          const out = emerged(number, t), past = Math.max(0, t - EMERGE[number] - EMERGE_S);
          const open = openingPose(number, mix(DEEP, STAND, out) + Math.sin(past * 7) * Math.exp(-past * 3.5) * 2.2 + Math.sin(t * 0.9 + number * 2) * 0.5);
          // the fingers live: each moves a little on its own
          open.curl = open.curl.map((value, finger) => value + 0.07 * Math.sin(t * 1.7 + finger * 1.3 + number * 3));
          placed.wrist.lerpVectors(open.wrist, placed.wrist, up);
          // the two hands never come near enough to read as one while they are low
          const least = mix(openX + (isTall ? 6 * smooth(RISE[0] + 3, RISE[0] + 7, t) : 0), Math.abs(placed.wrist.x), smooth(RISE[0] + 9, RISE[1] - 1, t));
          placed.wrist.x = sideOf * Math.max(Math.abs(placed.wrist.x), least);
          placed.fingers.lerpVectors(open.fingers, placed.fingers, up).normalize();
          placed.palm.lerpVectors(open.palm, placed.palm, up).normalize();
          placed.elbow.lerpVectors(open.elbow, placed.elbow, up);
          placed.curl = placed.curl.map((value, finger) => mix(open.curl[finger], value, up));
          placed.spread = mix(open.spread, placed.spread, up);
          placed.thumb = placed.thumb.map((value, joint) => mix(open.thumb[joint], value, up));
          placed.plunge = mix(0.97, clamp((placed.wrist.y + 9) / 73, 0, 0.97), up);
        }
        one.pose(placed);
        one.readPalm(spot2.set(0, 0.62, 0.2), palmAt[number]);
        // where the arm goes into the ground
        const top = one.readArm(0, spot), low = one.readArm(4, spot2);
        const down = clamp(top.y / Math.max(1, top.y - low.y));
        feet[number].copy(top).lerp(low, down);
        one.uniforms.snow.value = smooth(RISE[1] + 16, RISE[1] - 10, t) * mix(0.16, 0.95, smooth(RISE[0] + 4, RISE[0] + 10, t));
        one.uniforms.wet.value = smooth(RISE[1], RISE[1] + 8, t) * (1 - morning);
        one.uniforms.glow.value = flash * 1.4 + thump * 0.12;
        one.uniforms.glowColour.value.copy(now_.rim);
      });
      lake.uniforms.feet.value[0].set(feet[0].x, feet[0].z);
      lake.uniforms.feet.value[1].set(feet[1].x, feet[1].z);

      // 2. The storm lies where the hands are: it shrinks as they squeeze, stretches as they pull, becomes a crown at the end
      const apart = Math.abs(palmAt[1].x - palmAt[0].x);
      stormAt.copy(palmAt[0]).add(palmAt[1]).multiplyScalar(0.5);
      stormAt.y += 16;
      stormAt.z -= 7;
      const born = smooth(RISE[1] - 14, RISE[1] + 2, t);
      let wide = clamp(apart * 0.33, 10, 25), high = clamp(36 - apart * 0.2, 19, 30);
      if (move === "roll") { wide = 17; high = 17; }
      if (move === "pull") { wide = clamp(apart * 0.45, 10, 36); high = clamp(32 - apart * 0.27, 11, 24); }
      stormAt.y += high * 0.3;
      let amount = born, split = 0, crown = 0, gate = 0, shockFar = 0, shockPower = 0, milky = 0, blown = 0;
      if (w?.name === "clap" || (clapEvent && t >= clapEvent.to && t < clapEvent.to + 2)) {
        const hit = timeOf(clapEvent.first + 4);
        const age = t - hit;
        blown = smooth(0, 0.3, age) * smooth(clapEvent.to - hit + 0.6, clapEvent.to - hit - 2.2, age);
        milky = smooth(0.05, 0.9, age) * smooth(clapEvent.to - hit + 0.8, clapEvent.to - hit - 1.6, age);
        amount *= 1 - blown * 0.93;
        wide *= 1 + blown * 1.4;
        for (let at = clapEvent.first + 4; at <= clapEvent.last - 2; at += 4) {
          const since = t - timeOf(at);
          if (since < 0 || since > 2.4) continue;
          const first = at === clapEvent.first + 4;
          shockFar = 6 + since * (first ? 210 : 170);
          shockPower = Math.exp(-since * (first ? 1.5 : 2.6)) * (first ? 1 : 0.55);
          spot.copy(palmAt[0]).add(palmAt[1]).multiplyScalar(0.5);
        }
      }
      shock.visible = ring.visible = shockPower > 0.01;
      if (shock.visible) {
        shock.position.copy(spot);
        shock.scale.setScalar(shockFar);
        shock.material.uniforms.power.value = shockPower * 0.75;
        ring.position.set(0, 2.5, 0);
        ring.scale.setScalar(shockFar * 1.25);
        ring.material.uniforms.power.value = shockPower;
      }
      if (gateEvent && t > gateEvent.from - 0.2 && t < gateEvent.to + 2) {
        const opening = smooth(gateEvent.first + 4, gateEvent.first + 7.5, beat) * smooth(gateEvent.last + 2, gateEvent.last - 1, beat);
        gate = opening;
        split = opening * 33 * gap;
        wide = mix(wide, 23, smooth(gateEvent.first, gateEvent.first + 3, beat));
        high = mix(high, 36, smooth(gateEvent.first, gateEvent.first + 3, beat) * smooth(gateEvent.last + 2, gateEvent.last, beat));
        stormAt.x *= 1 - opening;
      }
      if (calm > 0) { amount *= 1 - calm * 0.72; stormAt.y += calm * 34; stormAt.z -= calm * 26; wide = mix(wide, 30, calm); high = mix(high, 12, calm); }
      if (crowned > 0) {
        hands[0].readTip(1, spot);
        hands[1].readTip(1, spot2);
        spot.add(spot2).multiplyScalar(0.5);
        crown = smooth(end.from + 1, end.from + 5, t);
        stormAt.lerp(spot.set(0, spot.y + 1, spot.z - 3), crown);
        wide = mix(wide, 30 * (isTall ? 0.75 : 1), crown);
        high = mix(high, 13, crown);
        amount *= 1 - morning;
      }
      radii.set(wide, high, wide * 0.72);
      // the storm is always dark blue and violet, only its lit side takes the colour of the sky
      deep.copy(now_.middle).lerp(other.set(0x140c38), 0.75).multiplyScalar(0.3);
      lit.copy(now_.horizon).lerp(other.set(0x5a48b0), 0.72).multiplyScalar(0.62);
      glow.setRGB(0.55, 0.62, 1.5).lerp(other.setRGB(1.7, 1.0, 0.35), Math.max(gate, crowned));
      const inner = 0.28 + thump * 0.75 + flash * 1.3+ (move === "squeeze" ? clamp((30 - apart) / 14) * 1.2 : 0) + crowned * 0.5;
      flashAt.copy(stormAt).add(spot.set((chance(Math.floor(beat)) - 0.5) * wide, (chance(Math.floor(beat) + 5) - 0.4) * high, 3));
      cloud.show({centre: stormAt, radii, time: t + song.read(song.travelled, t) * 1.6, amount, split, ring: crown, flash: inner, flashAt, deep, lit, glow});

      // 3. The lights
      const orbAt = orbWay;
      light.keyWay.value.set(-0.62, 0.55, 0.56).normalize();
      light.keyColour.value.copy(now_.key).multiplyScalar(mood.keyI * 0.55);
      light.rimWay.value.copy(orbAt);
      light.rimColour.value.copy(now_.rim);
      light.skyColour.value.copy(now_.sky);
      light.fogColour.value.copy(now_.fog);
      light.flash.value.setRGB(0.6, 0.65, 1.0).multiplyScalar(flash * 0.65);
      light.gold.value = gate * 0.25;        // the land keeps its own colours, the gold only lies on the edges
      light.fogFar.value = mix(560, 900, Math.max(milky, morning));
      key.color.copy(now_.key);
      key.intensity = mood.keyI * (1 + thump * 0.2);
      key.position.set(-120, 140, 130);
      key.target.position.set(0, 34, 0);
      rim.color.copy(now_.rim);
      rim.intensity = mood.rimI * 0.72 * (1 + thump * 0.35) + flash * 2;
      rim.position.set(orbAt.x * 200 + 60, orbAt.y * 120 + 70, -150);
      fill.color.copy(now_.sky);
      fill.groundColor.copy(now_.earth).lerp(other.setRGB(0.5, 0.2, 0.05), 0.5);
      fill.intensity = 1.5 + milky * 0.5;
      heart.position.copy(stormAt).add(spot.set(0, -4, 8));
      heart.color.setRGB(0.5, 0.6, 1.0).lerp(other.setRGB(1.0, 0.65, 0.25), Math.max(gate, crowned));
      heart.intensity = (130 + thump * 260 + flash * 900) * Math.max(amount, 0.05);
      // the lamps are up in every loud part; they rise and sink in a little over a second
      const partNumber = Math.max(0, song.parts.findLastIndex((part) => part.t <= t));
      const isUp = (number) => (song.parts[number]?.level > most * 0.86 ? 1 : 0);
      const lift = w?.name === "end" ? smooth(end.from + 1, end.from + 4, t) : mix(isUp(partNumber - 1), isUp(partNumber), smooth(song.parts[partNumber].t, song.parts[partNumber].t + 1.2, t));
      valley.position.set(0, 4, 46);
      valley.intensity = 25 + lift * 45 + thump * 20;
      scene.environment = mirrors[mood.name];
      scene.environmentIntensity = 0.55 + flash * 0.4;

      // 4. Sky and land
      sky.uniforms.top.value.copy(now_.top);
      sky.uniforms.middle.value.copy(now_.middle);
      sky.uniforms.horizon.value.copy(now_.horizon);
      sky.uniforms.orbColour.value.copy(now_.orb).multiplyScalar(morning > 0 ? 1 + morning * 0.5 : 1);
      sky.uniforms.orbWay.value.copy(orbAt);
      sky.uniforms.orbSize.value = mood.orbSize;
      sky.uniforms.stars.value = mood.stars;
      sky.uniforms.milky.value = milky;
      sky.uniforms.cloud.value = 0.95 * (1 - milky) * (1 - morning * 0.3);
      sky.uniforms.cloudColour.value.copy(now_.cloud);
      sky.uniforms.time.value = t;
      sky.uniforms.flash.value.copy(light.flash.value);
      sky.uniforms.flashWay.value.set((chance(Math.floor(t * 2)) - 0.5) * 1.6, 0.18, -1).normalize();
      lake.uniforms.time.value = t;
      lake.uniforms.lamps.value = 0.45 + lift * 0.3 + calm * 0.8;
      lake.uniforms.horizon.value.copy(now_.horizon);
      lake.uniforms.top.value.copy(now_.top);
      lake.uniforms.ringColour.value.copy(now_.rim).lerp(other.setRGB(1, 0.8, 0.5), 0.35);
      for (let number = 0; number < 24; number += 1) lake.uniforms.bands.value[number] = song.bandAt(t - number * 0.012, number / 23);
      drawRange(t, beat, shockPower > 0.05 ? shockFar : 0);
      const pixels = size.y / 620;
      Object.assign(lamps.uniforms.time, {value: t});
      lamps.uniforms.beat.value = beat;
      lamps.uniforms.sway.value = (1 - lift) * smooth(8, 20, t) * (0.6 + now.intensity);
      lamps.uniforms.lift.value = lift;
      lamps.uniforms.shine.value = (0.55 + thump * 0.35 + lift * 0.12) * (1 - morning * 0.45) * (1 - gate * 0.4) * smooth(-2, 6, t) * (0.6 + 0.4 * smooth(5, 30, t));
      lamps.uniforms.wave.value = shockFar || -100;
      lamps.uniforms.push.value = shockPower;
      const struck = lastBlow(t);
      const struckAge = struck ? t - struck.t : 9;
      lamps.uniforms.hit.value = struckAge;
      lake.uniforms.jolt.value = struck ? Math.exp(-struckAge * 4) * struck.s : 0;
      lake.uniforms.joltAge.value = struckAge;
      lake.uniforms.frozen.value = smooth(RISE[1] - 2, RISE[0] + 1, t);
      // In a tall picture these views would end in an empty dark plain: there the lake reaches to the camera, with floes, mirrored hands and
      // strings, and lamp villages on it
      nearFill = isTall && ["wake", "far", "front", "ice", "sky","drumFront", "drumLow", "drumHigh"].includes(shotAt(beat).view)
        && !(shotAt(beat).view === "front" && !(bridge && t > bridge.from - 0.5 && t < bridge.to));
      lake.mesh.scale.set(nearFill ? 1.5 : 1, 1, nearFill ? 2.9 : 1);
      lake.uniforms.mirror.value = nearFill ? smooth(RISE[0] - 14, RISE[0] - 8, t) : 0;
      lake.uniforms.strung.value = smooth(RISE[1] - 7, RISE[1] + 1, t);
      // the near lamps are drawn over the lake, which would hide them
      glints.points.renderOrder = nearFill ? 2 : 0;
      puffs.show(t, feet, other.copy(now_.cloud).lerp(now_.horizon, 0.55).multiplyScalar(1.15 + flash), (0.45 + rise * 0.55) * (1 - milky * 0.7), 5 + rise * 19, blown * 2.5);
      footWoods.show(feet);
      footWoods.group.visible = rise > 0.02;
      ice.show(t, iceSpots, iceBreaks, smooth(RISE[0] + 3, RISE[0] + 12, t));
      // the cracks that glow from below, before a hand bursts through and after
      for (let number = 0; number < 2; number += 1) {
        const at = EMERGE[number];
        const power = smooth(at - 2.4, at - 0.2, t) * mix(1, 0.3, smooth(at + 1.5, at + 5, t)) * smooth(RISE[1], RISE[0] + 3, t);
        lake.uniforms.burst.value[number].set((number ? 1 : -1) * openX, 0, power, 25);
      }

      // 5. The camera
      const shot = shotAt(beat);
      const since = t - timeOf(shot.beat);
      const which = shot.side > 0 ? 1 : 0;
      VIEWS[shot.view](Math.max(0, since), shot.side, hands[which], hands[1 - which]);
      const shake = (struck ? Math.exp(-struckAge * 8) * 1.5 * struck.s : 0) + thump * 0.35 * now.intensity +shockPower * 1.6 + (w?.name === "mountains" && beat > w.first + 3 ? thump * 1.3 : 0) + (rise > 0 && rise < 1 ? 0.25 : 0);
      eye.x += Math.sin(t * 47) * shake * 0.5;
      eye.y = Math.max(2.5, eye.y + Math.sin(t * 61 + 1) * shake * 0.5);
      camera.position.copy(eye);
      camera.up.copy(UP);
      camera.lookAt(look);
      camera.fov *= 1 - thump * 0.022 - flash * 0.01 - (struck ? Math.exp(-struckAge * 7) * 0.045 * struck.s : 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      lamps.uniforms.pixels.value = pixels * 520 * (45 / camera.fov) ** 0.6;
      front.position.copy(camera.position).add(spot.set(40, 30, 0));
      front.target.position.copy(look);
      front.target.updateMatrixWorld();
      sky.uniforms.rift.value = gate;
      sky.uniforms.riftWay.value.copy(riftWay.set(0, 62, -190).sub(camera.position).normalize());

      // 6. What flies, falls and flashes
      guests.show({t, who: shot.guest, since, beat, way: shot.side,
                   spot: shot.guest === "cranes" ? spot.copy(stormAt).add(spot2.set(0, -2, 17)) : spot.set(-shot.side * 66 * gap, 20, 18)});
      guests.tint(other.copy(now_.orb).lerp(now_.horizon, 0.4));
      // the stag stands on its ridge in a lower corner of the view, its head towards the middle
      stag.group.visible = shot.guest === "deer";
      if (stag.group.visible) {
        const half = 46 * Math.tan((isTall ? Math.min(95, camera.fov * 1.4) : camera.fov) * Math.PI / 360);
        camera.localToWorld(stag.group.position.set(shot.side * half * camera.aspect * 0.62, -half * 0.56, -46));
        // low over the ice this corner lies under the ground: there it stands on the ice
        if (shot.view === "wake") stag.group.position.y = Math.max(stag.group.position.y, 5);
        const ahead = camera.getWorldDirection(spot);
        stag.group.rotation.set(0, Math.atan2(-ahead.x, -ahead.z) + (shot.side > 0 ? Math.PI + 0.4 : -0.4), 0);
        stag.show(t, beat);
      }
      drawLightning(t, beat, move, clamp(flash), gate);
      drawMotes(t, beat);
      drawIsles(t, beat);
      const pixels2 = size.y / (2 * Math.tan(camera.fov * Math.PI / 360));
      snow.finish(pixels2);
      glints.finish(pixels2);
      if (calm > 0.01) {
        spot.copy(palmAt[0]).add(palmAt[1]).multiplyScalar(0.5);
        rain.show({time: t * 0.8, centre: spot.add(spot2.set(0, 46, 0)), wide: 34, deep: 18, drop: 46, shine: calm * 0.75, colour: other.setRGB(1.0, 0.72, 0.45), long: 2.0});
      } else {
        rain.show({time: t, centre: spot.copy(stormAt).add(spot2.set(0, -high * 0.45, 0)), wide: wide * 0.85, deep: wide * 0.55, drop: Math.max(12, stormAt.y - 6),
                   shine: born * amount * (0.14 + now.intensity * 0.24) * (1 - gate) * (1 - crowned), colour: other.copy(now_.rim).lerp(now_.orb, 0.5), long: 2.8});
      }
      water.forEach((mesh, number) => {
        mesh.visible = calm > 0.02;
        hands[number].readPalm(spot2.set(0.02, 0.66, 0.2), mesh.position);
        mesh.position.y += 0.6;
        mesh.scale.set(7.2, 1, 9);
        mesh.material.uniforms.time.value = t + number * 0.37;
        mesh.material.uniforms.shine.value = calm;
      });
      wisp.visible = calm > 0.02;
      wisp.position.copy(palmAt[0]).add(palmAt[1]).multiplyScalar(0.5);
      wisp.position.y += 9 + Math.sin(t * 1.4) * 1.2;
      wisp.position.z += 3;
      wisp.scale.setScalar(calm * (0.85 + thump * 0.4));
      wispLight.position.copy(wisp.position);
      wispLight.intensity = calm * (320 + thump * 120);

      stage.bloom.strength = 0.38 + flash * 0.08 - gate * 0.12;
      stage.render(t, flash * 0.5 + shockPower * 0.8 + thump * now.intensity * 0.12);
    },
  };
}
