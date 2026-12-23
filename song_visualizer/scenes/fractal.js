// A psychedelic dive into a living Mandelbulb that never ends, for any song: outside a planet of dark mineral, through its door into an
// endless shaft of folded stone that turns slowly, where colours stream through the walls, every fold glows and something red beats at a
// bottom that is never reached. The shaft changes its kind (teeth, lace with a hall behind it, ribbed vaults, bubbles of stone, roots).
// Now and then the eye dives into a mouth in the wall, where the same world opens again, and again inside that. In the loudest stretches,
// in an order picked by chance: the body turns itself inside out, great teeth close on the beat, or the walls draw back into a hall
// without end. In the quiet drops one lid, one drop of water and the red beat; at the end the walls open and the hall blazes.
// All of it is found from the song's own analysis.
import * as THREE from "three";
import {PERIOD, TEETH_STEP, WALL} from "../kit/fractal-forms.js";
import {buildMarch} from "../kit/fractal-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table and of a dive's, in a second
const EVENT_S = 11.2;
const DOOR_WIDE = 0.17;
const DOOR_FAR = 1.17;            // of the door from the middle of the planet
const MORPH_S = 1.1;              // from one kind of shaft into the next
const VIEW_BEATS = 16;
const DIVE_WORLDS = 4;            // worlds one dive goes through
const MOUTH_WIDE = 0.07;          // of the mouth in the wall
const MOUTH_SCALE = 0.4 / MOUTH_WIDE;       // how much smaller the world inside is
const MOUTH_EASE_S = 0.8;         // the mouth opens and closes, the eye turns to it and back
// The colours of each part of the song, linear: two that lead and one that is rare. A new set at each part
const PAIRS = [[[0.01, 0.55, 0.42], [0.3, 0.02, 0.85], [1, 0.42, 0.05]], [[0.9, 0.16, 0.01], [0.02, 0.2, 0.75], [0.35, 0.9, 0.5]], [[0.75, 0.01, 0.32], [0.01, 0.6, 0.55], [1, 0.62, 0.12]],
               [[0.38, 0.75, 0.01], [0.28, 0.01, 0.6], [1, 0.14, 0.3]], [[0.03, 0.1, 0.9], [1, 0.35, 0.02], [0.05, 0.85, 0.75]], [[0.6, 0.02, 0.75], [0.02, 0.65, 0.2], [0.95, 0.75, 0.2]],
               [[1, 0.08, 0.1], [0.12, 0.03, 0.55], [0.1, 0.8, 0.9]], [[0.02, 0.45, 0.8], [0.8, 0.02, 0.55], [0.7, 0.95, 0.1]], [[0.85, 0.45, 0.01], [0.35, 0.01, 0.4], [0.02, 0.75, 0.55]],
               [[0.1, 0.02, 0.8], [0.02, 0.8, 0.5], [1, 0.2, 0.55]], [[0.8, 0.04, 0.5], [0.9, 0.3, 0.02], [0.15, 0.35, 1]]];
const SPIRALS = [1, -1, 1, 0, -1];            // of each kind of shaft
const LACE = 1;                               // the kind with nothing behind its two walls but the hall
const EVENT_ORDERS = [["insideOut", "teeth", "cathedral"], ["teeth", "cathedral", "insideOut"], ["cathedral", "insideOut", "teeth"],
                      ["insideOut", "cathedral", "teeth"], ["cathedral", "teeth", "insideOut"], ["teeth", "insideOut", "cathedral"]];
// The eye in the shaft: how far off the axis (an angle), where it looks (from straight down, in radians), how wide
const VIEWS = {down: {off: 0.06, tilt: 0.08, lens: 0.66}, wall: {off: 0.19, tilt: 0.42, lens: 0.72}, side: {off: 0.1, tilt: 1.35, lens: 0.7}, back: {off: 0.08, tilt: 2.45, lens: 0.82}};
const VIEW_ORDER = ["down", "wall", "down", "side", "wall", "down", "back", "side"];
const HALL_LACES = [1.14, 1.32, 1.21, 1.45, 1.09, 1.38, 1.26, 1.17];

export function buildFractal({renderer, song, random}) {
  const march = buildMarch(renderer);
  const {uniforms, isTall} = march;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  // What the seed picks: the order of the events, the first kind of shaft, the first colours
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstKind = Math.floor(random() * 5);
  const firstPair = Math.floor(random() * PAIRS.length);

  // 1. The parts of the song, all from its analysis: the way in, the end, the quiet drops, the events in its loudest stretches
  const endOf = (place) => song.parts[place + 1]?.t ?? song.seconds;
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 9 && part.t <= 32)?.t ?? 14);
  const last = song.parts.at(-1);
  const isQuietEnd = last.level < most * 0.5 && song.seconds - last.t < 14 && song.seconds - last.t > 1.5;
  const endFrom = isQuietEnd ? Math.min(last.t, song.seconds - 6) : song.seconds - 7;      // room for the walls to open
  const dropList = song.parts.map((part, place) => ({...part, place, to: endOf(place)}))
    .filter(({t, to, level, place}) => place && t > entryAt + 6 && to < endFrom - 3 && to - t >= 4 && to - t <= 32 && level < most * 0.7 && level < song.parts[place - 1].level - most * 0.18)
    .sort((one, two) => (two.to - two.t) - (one.to - one.t)).slice(0, 2).sort((one, two) => one.t - two.t);     // the two longest: more would repeat
  const findSlots = (share) => {
    const slotList = [];
    for (const span of song.findExtremeSpans(share)) {
      const from = Math.max(span.from, entryAt + 7);
      const to = Math.min(span.to, endFrom - 1);
      const count = Math.floor((to - from) / (EVENT_S * 2.3)) || (to - from >= EVENT_S + 1 ? 1 : 0);
      for (let part = 0; part < count; part += 1) {
        const [low, high] = [mix(from, to, part / count), mix(from, to, (part + 1) / count)];
        const inner = song.parts.find((item) => item.t > low + 5 && item.t < high - EVENT_S);
        slotList.push({start: inner ? inner.t : low + Math.max(0, high - low - EVENT_S) * 0.6, room: high - low});
      }
    }
    return slotList;
  };
  let slotList = [];
  for (const share of [0.9, 0.8, 0.68, 0.5]) {
    slotList = findSlots(share);
    if (slotList.length >= 3) break;
  }
  const eventList = slotList.sort((one, two) => two.room - one.room).slice(0, 3).sort((one, two) => one.start - two.start)
    .map(({start}, place) => ({kind: eventOrder[place], from: snapTo(start), to: snapTo(start + EVENT_S)}));
  const downbeatList = pulseList.filter((_, number) => number % 4 === 0);

  // 2. The dives: the loudest free stretches, far from each other
  const busyList = [...eventList, ...dropList.map(({t, to}) => ({from: t - 0.5, to: to + 1.5}))];
  const diveList = [];
  for (const [seconds, apart] of [[9, 22], [7.5, 8], [6.2, 2]]) {
    const candidateList = [];
    for (let at = entryAt + 4; at + seconds < endFrom - 2; at += 1.3) {
      const from = snapTo(at);
      const to = snapTo(from + seconds);
      if (busyList.some((busy) => from - 0.4 < busy.to && to + 0.4 > busy.from)) continue;
      let loud = 0;
      for (let part = 0; part <= 8; part += 1) loud += clamp(song.read(song.intensity, mix(from, to, part / 8))) / 9;
      candidateList.push({from, to, loud});
    }
    for (const dive of candidateList.sort((one, two) => two.loud - one.loud)) {
      if (diveList.length < 3 && diveList.every((other) => dive.from > other.to + apart || dive.to < other.from - apart)) diveList.push(dive);
    }
    if (diveList.length >= 2) break;
  }
  diveList.sort((one, two) => one.from - two.from);
  const diveAt = (t, edge = 0) => diveList.find((dive) => t >= dive.from - edge && t < dive.to + edge);

  // 3. The kinds of shaft, one after the other, and the views
  const marks = [entryAt, ...song.parts.map((part) => part.t).filter((t) => t > entryAt + 4 && t < endFrom - 4), ...eventList.map(({to}) => to)].sort((one, two) => one - two);
  const changeList = [];
  for (const [place, from] of marks.entries()) {
    const to = marks[place + 1] ?? endFrom;
    if (to - from < 3) continue;
    const count = Math.max(1, Math.round((to - from) / 11));
    for (let part = 0; part < count; part += 1) changeList.push(snapTo(mix(from, to, part / count)));
  }
  // No kind grows into the next during a dive: every world in it is the same
  const shapeList = changeList.filter((t) => !diveList.some((dive) => t > dive.from - MORPH_S - 0.3 && t < dive.to + 0.3))
    .map((t, number) => ({t, kind: (firstKind + number * 3) % 5}));       // every third of five: all come, none twice in a row
  for (const dive of diveList) {
    const shape = shapeList.findLast((item) => item.t <= dive.from);
    if (shape?.kind === LACE) shape.kind = 3;          // a mouth needs a wall
  }
  const viewList = [];
  pulseList.filter((_, number) => number % VIEW_BEATS === 0).forEach(({t}) => {
    if (t < entryAt + 3 || t > endFrom - 5) return;
    viewList.push({t, name: VIEW_ORDER[viewList.length % VIEW_ORDER.length], turn: random() * Math.PI * 2, half: random() < 0.5 ? -1 : 1});
  });
  const isShaftAt = (t) => !busyList.some(({from, to}) => t + 5 > from && t < to) && !diveList.some(({from, to}) => t + 8 > from && t < to + 1);
  const lidList = viewList.filter((view) => view.name === "down" && isShaftAt(view.t)).filter((_, number) => number % 2 === 0).map(({t}) => t);     // every other free look down

  // 4. The fall: slow where the song is quiet, fast where it is loud, a push on every kick, and after each drop a plunge. In a dive the
  //    walls stand: the eye itself moves
  const wayList = [0];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    const loud = clamp(song.read(song.intensity, t));
    let speed = 0.04 + smooth(0.3, 0.8, loud) * 0.3;
    for (const drop of dropList) {
      speed = mix(speed, 0.012, smooth(drop.t - 0.4, drop.t + 0.8, t) * smooth(drop.to + 0.1, drop.to - 0.3, t));
      if (t > drop.to - 0.2) speed += 1.3 * Math.exp(-(t - drop.to + 0.2) * 1.1) * smooth(drop.to - 0.2, drop.to + 0.2, t);
    }
    wayList.push(wayList.at(-1) + (diveAt(t) ? 0 : (speed * smooth(endFrom + 1, endFrom - 0.5, t)) / STEPS));
  }
  const zoomAt = (t) => {
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (!diveAt(kick.t, 0.3)) pushed += kick.s * 0.045 * (1 - Math.exp(-(t - kick.t) * 11)) * (dropList.some((drop) => kick.t >= drop.t && kick.t < drop.to) ? 0.1 : 1);
    }
    const step = Math.min(wayList.length - 2, Math.floor(t * STEPS));
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };

  // 5. Cameras
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const up = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  // The shader marches along the third column
  const aim = (where, turn) => {
    where.copy(eye);
    matrix.lookAt(eye, look, up);
    const e = matrix.elements;
    turn.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
  };
  const turnedAt = (t) => t * 0.19 + Math.sin(t * 0.13) * 0.9;          // the whole shaft turns, slowly, without end
  const rollAt = (t) => turnedAt(t) - turnedAt(entryAt);                // upright at the door, so the name there stands upright
  const swayAt = (t) => [Math.sin(t * 0.37) * 0.05, Math.cos(t * 0.29) * 0.05];
  const readShaft = (t) => {
    const view = viewList.findLast((item) => item.t <= t);
    const name = t >= endFrom || diveAt(t, 1.6) ? "down" : view?.name ?? "down";
    const {off, tilt, lens} = VIEWS[name];
    const since = t - (view?.t ?? entryAt);
    const around = (view?.turn ?? 0) + since * 0.07 * (view?.half ?? 1);
    if (name === "down") {
      const [x, y] = swayAt(t);
      eye.set(x, y, 1);
      look.set(x * 0.8 + Math.sin(t * 0.23) * 0.06, y * 0.8 + Math.cos(t * 0.19) * 0.06, 0);
      up.set(Math.sin(rollAt(t)), Math.cos(rollAt(t)), 0);
    } else {
      eye.set(Math.cos(around) * Math.sin(off), Math.sin(around) * Math.sin(off), Math.cos(off));
      const towards = name === "wall" ? around : around + 0.5 * (view?.half ?? 1);
      const lean = tilt + Math.sin(since * 0.22) * 0.12;
      look.set(Math.cos(towards) * Math.sin(lean), Math.sin(towards) * Math.sin(lean), -Math.cos(lean)).add(eye);
      // The wall one flies along lies below; looking sideways and back, the depth lies below
      if (name === "wall") up.set(-Math.cos(around), -Math.sin(around), 0);
      else up.set(0, 0, 1).addScaledVector(look.clone().sub(eye), -(look.z - eye.z)).normalize();
    }
    return lens * (isTall ? 1.4 : 1);
  };

  // The eye in the hall, `since` seconds on its way, rolled by `turned`
  const readHall = (since, turned) => {
    eye.set(1 + since * 0.2, 0.55 + Math.sin(since * 0.3) * 0.25, 0.95 + since * 0.11);
    look.set(eye.x - Math.sin(0.3 + since * 0.13), eye.y + 0.12 + Math.sin(since * 0.21) * 0.25, eye.z - Math.cos(0.3 + since * 0.13));
    up.set(Math.sin(turned), Math.cos(turned), 0);
  };

  // A dive: a mouth opens in the wall, in it the same shaft, smaller and turned, with the same mouth in its wall. The eye moves so that
  // each mouth it passes leaves it exactly where it started, one world further in, faster with the music
  const way = new THREE.Vector3();
  const stands = new THREE.Vector3(0, 0, 1);      // where the eye stands in every world
  const diveBook = diveList.map(({from, to}) => {
    const around = random() * Math.PI * 2;
    const mouth = new THREE.Vector3(Math.sin(0.33) * Math.cos(around), Math.sin(0.33) * Math.sin(around), Math.cos(0.33)).multiplyScalar(0.52);
    const out = stands.clone().sub(mouth).normalize();
    const twist = (random() < 0.5 ? -1 : 1) * (0.35 + random() * 0.4);
    const right = new THREE.Vector3(0, 1, 0).cross(out).normalize().applyAxisAngle(out, twist);
    const above = out.clone().cross(right);
    const intoWorld = new THREE.Matrix3().set(right.x, right.y, right.z, above.x, above.y, above.z, out.x, out.y, out.z);
    const turned = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, above, out));
    // The one point that stays where it is under the step from world to world
    const solve = new THREE.Matrix3().set(...[right, above, out].flatMap((row, i) => row.toArray().map((value, j) => (i === j ? 1 : 0) - MOUTH_SCALE * value))).invert();
    const still = stands.clone().sub(mouth.clone().applyMatrix3(intoWorld).multiplyScalar(MOUTH_SCALE)).applyMatrix3(solve);
    const wayTable = [0];
    const steps = Math.ceil((to - from) * STEPS);
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      const t = mix(from, to, share);
      const kick = kickList.findLast((hit) => hit.t <= t);
      const push = kick ? kick.s * Math.exp(-(t - kick.t) * 7) : 0;
      wayTable.push(wayTable.at(-1) + (0.25 + clamp(song.read(song.intensity, t)) + push * 0.8) * (0.45 + 1.1 * share) * smooth(0.02, 0.14, share) * smooth(0.98, 0.86, share));
    }
    return {from, to, mouth, out, intoWorld, turned, still, wayTable};
  });
  const readDive = (t, dive) => {
    const place = clamp((t - dive.from) / (dive.to - dive.from)) * (dive.wayTable.length - 1);
    const step = Math.min(dive.wayTable.length - 2, Math.floor(place));
    const worlds = (mix(dive.wayTable[step], dive.wayTable[step + 1], place - step) / dive.wayTable.at(-1)) * DIVE_WORLDS;
    const passed = Math.min(DIVE_WORLDS, Math.floor(worlds + 1e-6));
    const share = Math.max(0, worlds - passed);
    const open = smooth(dive.from, dive.from + MOUTH_EASE_S, t) * smooth(dive.to, dive.to - MOUTH_EASE_S, t);
    const part = new THREE.Quaternion().slerp(dive.turned, share);
    const roll = rollAt(dive.from);
    readShaft(t);
    const towards = look.clone().sub(eye).normalize();
    way.copy(stands).sub(dive.still).applyQuaternion(part).multiplyScalar(MOUTH_SCALE ** -share).add(dive.still);
    eye.lerp(way, open);
    towards.lerp(new THREE.Vector3(0, 0, -1).applyQuaternion(part), open).normalize();
    up.lerp(new THREE.Vector3(Math.sin(roll), Math.cos(roll), 0).applyQuaternion(part), open).normalize();
    look.copy(eye).add(towards);
    uniforms.portalAt.value.copy(dive.mouth);
    uniforms.portalN.value.copy(dive.out);
    uniforms.portalInto.value.copy(dive.intoWorld);
    uniforms.portalWide.value = MOUTH_WIDE * open;
    uniforms.portalScale.value = MOUTH_SCALE;
    uniforms.diving.value = open;
    uniforms.hueStep.value = 1 / DIVE_WORLDS;
    uniforms.hueBase.value = passed / DIVE_WORLDS;
  };

  // The planet and its door. The door stands where the eye will fly in at `to`; the flight ends as the shaft's own view begins
  const doorN = new THREE.Vector3();
  const doorX = new THREE.Vector3();
  const doorY = new THREE.Vector3();
  const setDoor = (seed) => {
    doorN.set(Math.sin(seed), 0.28, Math.cos(seed)).normalize();
    doorX.set(0, 1, 0).cross(doorN).normalize();
    doorY.copy(doorN).cross(doorX);
    uniforms.doorN.value.copy(doorN);
    uniforms.doorX.value.copy(doorX);
    uniforms.doorY.value.copy(doorY);
    uniforms.doorAt.value.copy(doorN).multiplyScalar(DOOR_FAR);
    uniforms.doorWide.value = DOOR_WIDE;
  };
  const into = (x, y, z) => doorX.clone().multiplyScalar(x).addScaledVector(doorY, y).addScaledVector(doorN, z);
  // `share`: 0 close before the body, which fills the frame, 1 through the door
  // `facing`: the shares between which the eye turns from the body to the door
  const readFlight = (t, share, to, facing = [0.35, 0.82]) => {
    const left = 1 - share;
    const far = DOOR_FAR + 1.25 * left ** 1.1;
    const towards = smooth(...facing, share);
    const round = 1.1 * left ** 1.2;
    way.copy(doorN).applyAxisAngle(new THREE.Vector3(0, 1, 0), round).add(new THREE.Vector3(0, 0.25 * left, 0)).normalize();
    way.lerp(doorN, towards).normalize();
    const [x, y] = swayAt(to);
    const scale = 0.4 / DOOR_WIDE;
    eye.copy(way).multiplyScalar(isTall ? DOOR_FAR + (far - DOOR_FAR) * 1.45 : far).add(into((x / scale) * towards, (y / scale) * towards, 0));
    const shaftLook = [x * 0.8 + Math.sin(to * 0.23) * 0.06 - x, y * 0.8 + Math.cos(to * 0.19) * 0.06 - y, -1];
    const near = eye.clone().add(into(...shaftLook));
    look.set(0, 0, 0).lerp(near, towards);
    up.set(0, 1, 0).lerp(into(Math.sin(rollAt(to)), Math.cos(rollAt(to)), 0), towards).normalize();
    return mix(0.55, VIEWS.down.lens, towards) * (isTall ? 1.4 : 1);
  };

  const set = (name, value) => { uniforms[name].value = value; };

  function draw(t, now, {zoomAdd = 0, isMeasured = false} = {}) {
    march.measured.isOn = isMeasured;
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const age = Math.max(0, t - pulseList[beatNumber].t);
    let beat = pulseList[beatNumber].s * Math.exp(-age * 5.5);
    const kick = kickList.findLast((hit) => hit.t <= t);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const drop = dropList.find((item) => t >= item.t && t < item.to);

    // The colours of the part. In the shaft a new set comes up out of the depth and runs through the walls; elsewhere it fades over
    const pair = PAIRS[(firstPair + part) % PAIRS.length];
    const before = PAIRS[(firstPair + Math.max(0, part - 1)) % PAIRS.length];
    const since = part ? t - song.parts[part].t : 99;
    const isShaft = !drop && !event && t >= entryAt && t < endFrom;
    ["A", "B", "C"].forEach((letter, number) => {
      const eased = isShaft ? 1 : smooth(0, 1.2, since);
      uniforms[`colour${letter}`].value.setRGB(...[0, 1, 2].map((axis) => mix(before[number][axis], pair[number][axis], eased)));
      uniforms[`old${letter}`].value.setRGB(...before[number]);
    });
    set("frontAt", isShaft && since < 4 ? mix(3.6, -1.2, since / 4) : -9);
    const bar = downbeatList.findLastIndex((pulse) => pulse.t <= t);
    uniforms.echoAge.value.fromArray([0, 1, 2, 3].map((back) => (bar - back >= 0 ? t - downbeatList[bar - back].t : 99)));
    // On the first beat of a loud bar light runs down the whole shaft
    set("runAge", bar >= 0 ? t - downbeatList[bar].t : 9);
    set("runPower", bar >= 0 && !drop ? smooth(0.4, 0.75, song.read(song.intensity, t)) * smooth(0, 0.08, t - downbeatList[bar].t) * 1.5 : 0);

    const smoothed = (share) => (song.bandAt(t, share) + song.bandAt(t - 0.05, share) + song.bandAt(t - 0.11, share)) / 3;
    const bass = smoothed(0.08);
    const mid = smoothed(0.45);
    const high = smoothed(0.85);
    set("time", t);
    set("bass", bass);
    set("mid", mid);
    set("high", high);
    set("kickAge", kick ? t - kick.t : 9);
    set("kickPower", kick ? kick.s * smooth(0, 0.06, t - kick.t) * (drop ? 0.3 : 1) : 0);
    set("flow", t * 0.6 + zoomAt(t) * 5);
    set("lamp", beatNumber % 32 === 23 ? 0.45 + 0.55 * smooth(0.25, 0.4, age) : 1);        // the lamp sinks for a beat, now and then
    for (let band = 0; band < uniforms.bands.value.length; band += 1) uniforms.bands.value[band] = (song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2;
    for (const [name, value] of Object.entries({behind: -1, open: 0, bite: 0, lidWide: 0, doorWide: 0, dropWide: 0, pierced: 0, heartGain: 1, kindMix: 0, portalWide: 0,
                                                diving: 0, hueBase: 0, hueStep: 0, glory: 0, named: 0, zoom: (zoomAt(t) % PERIOD) + zoomAdd,
                                                power: 8 + (bass - 0.3) * 1.6 + 0.3 * Math.sin(t * 0.35),
                                                lace: 1.17 + (mid - 0.3) * 0.14 + 0.03 * Math.sin(t * 0.21) + high * 0.02})) set(name, value);

    // The kind of shaft, growing into the next one
    const shapeAt = Math.max(0, shapeList.findLastIndex((item) => item.t <= t));
    const shape = shapeList[shapeAt];
    const grown = shapeAt ? smooth(shape.t, shape.t + MORPH_S, t) : 1;
    set("kindA", grown < 1 ? shapeList[shapeAt - 1].kind : shape.kind);
    set("kindB", shape.kind);
    set("kindMix", grown < 1 ? grown : 0);
    set("spiral", grown < 1 ? mix(SPIRALS[shapeList[shapeAt - 1].kind], SPIRALS[shape.kind], grown) : SPIRALS[shape.kind]);

    let lens;
    let body = 1;
    if (t < entryAt) {
      // 1. The planet, filling the frame, and the flight through its door
      body = 0;
      setDoor(2.2);
      set("named", 1);                // the name stands on this door only
      set("kindA", shapeList[0].kind);
      set("kindMix", 0);
      set("spiral", SPIRALS[shapeList[0].kind]);
      set("zoom", (zoomAt(entryAt) % PERIOD) + zoomAdd);
      lens = readFlight(t, (t / entryAt) ** 1.35, entryAt, [0.12, 0.6]);      // the name on the door is faced early
      aim(uniforms.eye.value, uniforms.turn.value);
    } else if (event?.kind === "insideOut") {
      const share = (t - event.from) / (event.to - event.from);
      const orbit = (turned, far) => {
        eye.set(Math.sin(turned) * far, 0.35 * far * 0.4, Math.cos(turned) * far);
        look.set(0, 0, 0);
        up.set(Math.sin(share * 1.2 - 0.3), Math.cos(share * 1.2 - 0.3), 0);
      };
      setDoor(4.4);
      set("pierced", 1);
      set("power", mix(8, 4.5, Math.sin(clamp((share - 0.22) / 0.5) * Math.PI)) + (bass - 0.3));
      set("zoom", (zoomAt(event.to) % PERIOD) + zoomAdd);
      if (share < 0.22) {
        // The walls fly out past the eye, and behind them the black with the body in it
        const opened = smooth(0, 0.22, share);
        set("zoom", (zoomAt(t) % PERIOD) + zoomAdd);
        set("open", opened ** 1.6 * 2.4);
        set("behind", 0);
        set("doorWide", 0);
        orbit(3.2 + share * 2.4, mix(3.4, 2.7, opened));
        aim(uniforms.eye2.value, uniforms.turn2.value);
        lens = readShaft(t);
        aim(uniforms.eye.value, uniforms.turn.value);
      } else if (share < 0.66) {
        body = 0;
        set("doorWide", 0);
        orbit(3.73 + (share - 0.22) * 3.2, mix(2.7, isTall ? 2.15 : 1.9, smooth(0.22, 0.66, share)));
        lens = 0.55 * (isTall ? 1.5 : 1);
        aim(uniforms.eye.value, uniforms.turn.value);
      } else {
        body = 0;
        lens = readFlight(t, clamp((share - 0.66) / 0.34) * 0.65 + 0.35, event.to);
        aim(uniforms.eye.value, uniforms.turn.value);
      }
    } else if (event?.kind === "teeth") {
      const share = (t - event.from) / (event.to - event.from);
      const first = pulseList.findIndex((pulse) => pulse.t >= event.from - 0.02);
      const inBar = (beatNumber - first) % 4;
      const barStart = pulseList[beatNumber - inBar]?.t ?? event.from;
      const passed = Math.floor((beatNumber - first) / 4) + smooth(0, 0.34, t - barStart) ** 0.8;
      set("kindA", 0);
      set("kindMix", 0);
      set("bite", smooth(0, 0.08, share) * smooth(1, 0.93, share));
      set("biteZoom", passed * TEETH_STEP - 0.62 + (t - barStart) * 0.09);
      // They close on every beat and give way again
      set("gap", 0.1 + 0.2 * smooth(0.02, 0.4, age) * smooth(0, 0.5, pulseList[beatNumber + 1] ? (pulseList[beatNumber + 1].t - t) * 2 : 1));
      const [x, y] = [Math.sin(t * 0.8) * 0.015, Math.cos(t * 0.7) * 0.015];
      eye.set(x, y, 1);
      look.set(x + Math.sin(t * 0.4) * 0.12, y + Math.cos(t * 0.33) * 0.12, 0);
      up.set(Math.sin(rollAt(t) + passed * 0.35), Math.cos(rollAt(t) + passed * 0.35), 0);
      lens = 0.72 * (isTall ? 1.35 : 1);
      aim(uniforms.eye.value, uniforms.turn.value);
    } else if (event?.kind === "cathedral") {
      const since = t - event.from;
      const share = since / (event.to - event.from);
      const first = pulseList.findIndex((pulse) => pulse.t >= event.from - 0.02);
      const inBar = Math.floor((beatNumber - first) / 4);
      const barStart = pulseList[beatNumber - ((beatNumber - first) % 4)]?.t ?? event.from;
      const was = HALL_LACES[(inBar + HALL_LACES.length - 1) % HALL_LACES.length];
      set("lace", mix(was, HALL_LACES[inBar % HALL_LACES.length], smooth(0, 0.45, t - barStart)) + beat * 0.015);
      const opened = smooth(0, 0.16, share) * smooth(1, 0.86, share);
      readHall(since, since * 0.07);
      if (opened < 0.999) {
        set("open", opened ** 1.6 * 2.4);
        set("behind", 2);
        aim(uniforms.eye2.value, uniforms.turn2.value);
        lens = readShaft(t);
        aim(uniforms.eye.value, uniforms.turn.value);
      } else {
        body = 2;
        lens = 0.8 * (isTall ? 1.3 : 1);
        aim(uniforms.eye.value, uniforms.turn.value);
      }
    } else if (drop) {
      // 2. A drop: one lid with one hole, one drop of water that falls towards it, the red beat far below
      const since = t - drop.t;
      const share = since / (drop.to - drop.t);
      set("kindA", 3);
      set("kindMix", 0);
      set("lidAt", -0.62 + share * 0.12);
      set("lidWide", mix(0.3, 0.105, smooth(0, 0.6, share)) + smooth(0.9, 1, share) * 0.36);
      const fall = (since % 3.2) / 3.2;
      uniforms.dropAt.value.set(0.012, -0.004, 0.8 - fall * fall * 0.3);
      set("dropWide", 0.022);
      set("lamp", 0.75);
      beat = beatNumber % 4 === 0 ? pulseList[beatNumber].s * Math.exp(-age * 2.2) * 1.3 : beat * 0.15;
      set("heartGain", 1.6);
      eye.set(Math.sin(since * 0.2) * 0.015, Math.cos(since * 0.17) * 0.015, 0.93 - share * 0.05);
      look.set(0, 0, 0.3);
      up.set(Math.sin(since * 0.03), Math.cos(since * 0.03), 0);
      lens = 0.5 * (isTall ? 1.5 : 1);
      aim(uniforms.eye.value, uniforms.turn.value);
    } else if (t >= endFrom) {
      // 3. The end: the walls open for good, the hall blazes wide, and the red heart beats three more times in its middle, each weaker
      const after = t - endFrom;
      const opened = smooth(0, 2.4, after);
      const step = (song.seconds - endFrom - 0.4) / 3;
      const count = Math.floor(after / step);
      beat = Math.max(beat * 0.4, count < 3 ? [1.5, 0.95, 0.55][count] * Math.exp(-(after - count * step) * 3) : 0);
      set("heartGain", 1.8);
      set("glory", smooth(0.3, 3.5, after));
      set("lace", 1.21 + 0.05 * Math.sin(after * 0.4));
      set("lamp", 1);
      readHall(after, after * 0.09);
      const wide = 1.05 * (isTall ? 1.2 : 1);
      if (opened < 0.999) {
        set("open", opened ** 1.6 * 2.4);
        set("behind", 2);
        aim(uniforms.eye2.value, uniforms.turn2.value);
        lens = mix(readShaft(t), wide, opened);
        aim(uniforms.eye.value, uniforms.turn.value);
      } else {
        body = 2;
        lens = wide;
        aim(uniforms.eye.value, uniforms.turn.value);
      }
    } else {
      // 4. The fall through the shaft
      const lidStart = lidList.findLast((from) => from <= t);
      if (lidStart !== undefined) {
        const at = -1.35 + zoomAt(t) - zoomAt(lidStart);        // near enough that it fills the eye before the view turns
        if (at < 0.35) {
          set("lidAt", at);
          set("lidWide", mix(0.46, 0.17, smooth(-1.2, -0.45, at)));
        }
      }
      if (uniforms.kindA.value === LACE || uniforms.kindB.value === LACE) {
        set("behind", 2);             // through the lace one sees a hall one could fly into
        readHall(t, t * 0.05);
        aim(uniforms.eye2.value, uniforms.turn2.value);
      }
      const dive = diveBook.find((item) => t >= item.from && t < item.to);
      lens = readShaft(t);
      if (dive) readDive(t, dive);
      aim(uniforms.eye.value, uniforms.turn.value);
    }
    set("beat", beat);
    set("bodyFirst", body);
    set("lens", lens * (1 - Math.min(beat, 1) * 0.018));
    march.render(t, beat * 0.12);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, march, plan: {period: PERIOD, wall: WALL, strips: march.strips, entry: round(entryAt), end: round(endFrom),
                              events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]), drops: dropList.map(({t, to}) => [round(t), round(to)]),
                              dives: diveList.map(({from, to}) => [round(from), round(to)]), shapes: shapeList.map(({t, kind}) => [round(t), kind]), lids: lidList.map(round),
                              views: viewList.map(({t, name}) => [round(t), name])}};
}
