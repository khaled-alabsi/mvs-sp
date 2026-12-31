// One unbroken dive into a folded world, for any song: the flight, the worlds that grow into each other, the three events in the loudest stretches, the light of each
// part and the plate with the name at the end. An effect gives its `look`:
//   worlds: five worlds in a circle (kit/foldworld-circles.js), each may have sideways, lift and lens (how the eye looks) and numbers of its own;
//   hours: five sets of four colours, one for each part of the song; numbers: the names of its own numbers in GLSL; glsl: relief, matter, sky and over;
//   hasNoPlate: no name at the end, for a dive inside another picture that shows the name itself; pace: how fast the dive is; steer(state): the values of its own numbers now.
// For a dive that leaves the middle, see foldworld-visits.js: stopAt: the second from which the world comes to rest; arriveAt: the second at which one falls into it;
//   steerEye(stand): where the eye is and looks instead.
import * as THREE from "three";
import {buildFoldPicture} from "./foldworld-render.js";
import {findGoal, mapAt, mixWorlds, readTurn, stepsInto, unit} from "./foldworld-math.js";
import {clamp, mix, smooth} from "./song.js";

const STEPS = 60;                 // of the way's table, in a second
const GOALS = 10;                 // goals worked out in advance, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one world to the next
// How the eye looks in each world of a circle that does not say it
const GAZES = [{sideways: 0, lift: 0, lens: 1.05}, {sideways: 0.08, lift: 0.05, lens: 1.1}, {sideways: -0.08, lift: 0, lens: 1.05}, {sideways: 0, lift: -0.06, lens: 1.1}, {sideways: 0.06, lift: 0.04, lens: 1.05}];
const ORDERS =[[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [1, 0, 2], [2, 1, 0]];

export function buildFoldScene({renderer, song, random, study}, look) {
  const picture = look.picture ?? buildFoldPicture(renderer, look);      // several worlds of one dive share a picture, see foldworld-gates.js
  const {uniforms, isTall} = picture;
  const {hours, pace = 1} = look;
  const worlds = look.worlds.map((w, place) => ({...GAZES[place % GAZES.length], ...w}));
  const extraList = Object.keys(worlds[0]).filter((name) => typeof worlds[0][name] === "number");
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = look.eventOrder ?? ORDERS[Math.floor(random() * ORDERS.length)];
  const firstHour = look.firstHour ?? Math.floor(random() * hours.length);
  const firstWorld = Math.floor(random() * worlds.length);
  const firstTurn = random() * 6;

  // 1. The parts of the song: the way in, the end, the events in the loudest stretches
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 6 && part.level > most * 0.6)?.t ?? 10);
  const endFrom = song.seconds - 9;
  const eventList = [];
  for (const share of [0.92, 0.8, 0.6, 0.45]) {
    for (const span of song.findExtremeSpans(share)) {
      for (let from = snapTo(Math.max(span.from, entryAt + 8)); from + 8 < span.to; from += EVENT_S + 12) {
        const to = snapTo(Math.min(span.to, from + EVENT_S, endFrom - 1));
        if (eventList.length < 3 && to - from > 8 && eventList.every((event) => from > event.to + 9 || to < event.from - 9)) eventList.push({from: snapTo(from), to});
      }
    }
  }
  eventList.sort((one, two) => one.from - two.from).forEach((event, place) => { event.kind = eventOrder[place]; });

  // 2. The worlds, each grown out of the one before it; only neighbours in the circle can grow into each other
  const worldAt = (number) => worlds[(firstWorld + number + worlds.length) % worlds.length];
  const shapeList = [{t: 0, w: worldAt(-1)}, {t: entryAt, w: worldAt(0)}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + SHAPE_BEATS; pulseList[number]?.t < endFrom - 6; number += SHAPE_BEATS) {
    shapeList.push({t: pulseList[number].t, w: worldAt(shapeList.length - 1)});
  }
  const last = worldAt(shapeList.length - 1);
  shapeList.push({t: endFrom, w: last}, {t: song.seconds + 2, w: last});
  // A world that is left at its side stops growing first, so that a thing can stand on it
  const [restFrom, restTo] = [(look.stopAt ?? Infinity) - 8, (look.stopAt ?? Infinity) - 4.5];
  const growTimeAt = (t) => {
    if (t <= restFrom || !look.stopAt) return t;
    const share = clamp((t - restFrom) / (restTo - restFrom));
    return restFrom + (restTo - restFrom) * (share - share ** 3 + share ** 4 / 2);
  };
  const mixAt = (second) => {
    const t = growTimeAt(second);
    const place = clamp(shapeList.findLastIndex((item) => item.t <= t), 0, shapeList.length - 2);
    const [one, two] = [shapeList[place], shapeList[place + 1]];
    return {one: one.w, two: two.w, share: smooth(one.t, two.t, t)};
  };
  // The goal wanders as the world grows: worked out from one moment to the next, so that each frame starts from a goal close to its own
  const goalList = [shapeList[0].w.goal];
  for (let number = 0; number <= (song.seconds + 1) * GOALS; number += 1) {
    const {one, two, share} = mixAt(number / GOALS);
    const w = mixWorlds(one, two, share, goalList.at(-1));
    if (!w && !study) throw new Error(`the world has no goal at ${(number / GOALS).toFixed(1)} s: search the circle again`);
    goalList.push(w?.goal ?? goalList.at(-1));
  }
  const foldAt = (t) => {
    if (study) { const w = {...study[Math.floor(t) % study.length]}; w.goal = findGoal(w, w.goal); w.turn = readTurn(w); return w; }
    const {one, two, share} = mixAt(t);
    return mixWorlds(one, two, share, goalList[clamp(Math.round(t * GOALS) + 1, 0, goalList.length - 1)]);
  };
  const numberAt = (name, t) => { const {one, two, share} = mixAt(t); return mix(one[name], two[name], share); };
  const meanGrow = Math.exp(worlds.reduce((sum, w) => sum + Math.log(readTurn({...w, goal: findGoal(w, w.goal)}).grow), 0) / worlds.length);
  const stepsIn = stepsInto(meanGrow);

  // 3. The fall, in steps after which the world is the same again: it never stands still, and each kick pushes it on
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 7);
  }
  const fallList = [0];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.2 + 0.8 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.3 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    const speed = (mix(0.055, 0.07 + 0.045 * loud, woken) * fast + 0.085 * pushList[step]) * slow * pace * (look.stopAt ? smooth(look.stopAt + 2.5, look.stopAt - 1, t) : 1)
      + (look.arriveAt !== undefined && t >= look.arriveAt ? 0.42 * Math.exp((look.arriveAt - t) * 0.9) : 0);
    fallList.push(fallList.at(-1) + speed / Math.log(meanGrow) / STEPS);
  }
  const fallAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(fallList[step], fallList[step + 1], clamp(at - step)); };

  const matrix = new THREE.Matrix4();
  const vectorOf = (list) => new THREE.Vector3(...list);

  // The world at a moment and the eye in it, which sways a little and looks to the goal
  function standAt(t, beat = 0) {
    const w = foldAt(t), fallen = fallAt(t);
    const extras = study ? worlds[0] : Object.fromEntries(extraList.map((name) => [name, numberAt(name, t)]));
    const from = vectorOf(study ? w.from : worlds[0].from).normalize();
    const inward = from.clone().negate();
    const right = new THREE.Vector3().crossVectors(inward, new THREE.Vector3(0.1, 1, 0.05)).normalize();
    const above = new THREE.Vector3().crossVectors(right, inward);
    const eye = from.clone().addScaledVector(right, 0.02 * Math.sin(t * 0.31 + firstTurn)).addScaledVector(above, 0.02 * Math.sin(t * 0.26));
    const lean = 0.2 * Math.sin(t * 0.15 + firstTurn);
    const up = above.clone().multiplyScalar(Math.cos(lean)).addScaledVector(right, Math.sin(lean));
    const gaze = eye.clone().negate().normalize().addScaledVector(right, Math.tan(extras.sideways + 0.04 * Math.sin(t * 0.19))).addScaledVector(above, Math.tan(extras.lift + 0.03 * Math.sin(t * 0.23))).normalize();
    const lens = extras.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    return {t, w, fallen, stepsIn, deep: (study ? stepsInto(w.turn.grow) : stepsIn) + fallen - Math.floor(fallen), extras, right, above, inward, eye, up, gaze, lens};
  }

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beat = pulseList[beatNumber].s * Math.exp(-Math.max(0, t - pulseList[beatNumber].t) * 5.5);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const share = event ? (t - event.from) / (event.to - event.from) : 0;
    const over = [0, 1, 2].map((kind) => (event?.kind === kind ? smooth(0, 0.16, share) * smooth(1, 0.84, share) : 0));
    const smoothed = (place) => (song.bandAt(t, place) + song.bandAt(t - 0.05, place) + song.bandAt(t - 0.11, place)) / 3;
    const [bass, mid, high] = [0.08, 0.45, 0.85].map(smoothed);
    for (const [name, value] of Object.entries({time: t, bass, mid, high, beat, hue: t * 0.013})) set(name, value);
    uniforms.events.value.set(...over);
    const woken = smooth(entryAt * 0.3, entryAt + 0.3, t) * smooth(song.seconds - 0.5, endFrom, t);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = ((song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2) * mix(0.35, 1, woken);

    // The light of the part, fading from the one before
    const fresh = part ? smooth(0, 2, t - song.parts[part].t) : 1;
    const [hour, before] = [part, Math.max(0, part - 1)].map((number) => hours[(firstHour + number) % hours.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));

    // The world as it is now, and how far the eye is within the present step: at each whole step everything stands where it stood
    const stand = standAt(t, beat);
    const {w, fallen, deep, extras, right, above, inward} = stand;
    const onward = fallen - Math.floor(fallen);
    const small = w.turn.grow ** -deep;
    uniforms.turned_.value.setFromMatrix4(matrix.makeRotationAxis(vectorOf(w.axis).normalize(), w.angle));
    uniforms.back.value.setFromMatrix4(matrix.makeRotationAxis(vectorOf(w.turn.axis), -w.turn.angle * deep)).multiplyScalar(small);
    uniforms.goal.value.set(...w.goal);
    uniforms.move_.value.set(...w.move);
    for (const [name, value] of Object.entries({grow: w.grow, box_: w.box, inner: w.inner, outer: w.outer, flat_: w.flat, big: w.big, kind: w.kind, small, whole: Math.floor(fallen), onward})) set(name, value);

    // The wave of the last kick runs from the large to the small
    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", fallen + stepsIn - 2 + since * 12);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.6) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from: begun}) => begun)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));
    for (const [name, value] of Object.entries(look.steer({t, beat, woken, bass, mid, high, over, extras}))) set(name, value);

    const {eye, gaze, up, lens} = {...stand, ...look.steerEye?.(stand)};
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), gaze, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    uniforms.sun.value.copy(above).multiplyScalar(0.62).addScaledVector(right, 0.6 + 0.15 * Math.sin(t * 0.11)).addScaledVector(inward, -0.25).normalize();

    // The plate swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0 && !study && !look.hasNoPlate) {
      const [sideways, upward, ahead] = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(-e[8], -e[9], -e[10])];
      const away = 0.08;
      const zoom = lens * away;
      const tilt = 0.12 * Math.sin(t * 1.1) * (1.4 - here);
      const swung = 0.3 * Math.sin(t * 0.7);
      set("tagWide", zoom * (isTall ? 0.24 : 0.25));
      uniforms.tagAt.value.copy(eye).addScaledVector(ahead, away).addScaledVector(sideways, zoom * (isTall ? 0 : 0.75)).addScaledVector(upward, zoom * mix(-1.5, isTall ? -0.55 : -0.5, here));
      const across = sideways.clone().multiplyScalar(Math.cos(swung)).addScaledVector(ahead, Math.sin(swung));
      const front = ahead.clone().multiplyScalar(-Math.cos(swung)).addScaledVector(sideways, Math.sin(swung));
      const [x, y] = [across.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(upward, Math.sin(tilt)), upward.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(across, -Math.sin(tilt))];
      uniforms.tagTurn.value.set(x.x, x.y, x.z, y.x, y.y, y.z, front.x, front.y, front.z);
    }
    picture.render(t, beat * 0.1);
  }

  const rounded = (value) => +value.toFixed(2);
  // Where the way round the eye is narrowest on this song's own dive: [free way, second]. Under 0.05 the eye is in a form and the picture is empty
  const findNarrowest = () => {
    let least = [9, 0];
    for (let t = 0; t < song.seconds; t += 0.1) {
      const w = foldAt(t), fallen = fallAt(t), [room] = mapAt(w, unit(worlds[0].from), stepsIn + fallen - Math.floor(fallen));
      if (room < least[0]) least = [room, t];
    }
    return least.map(rounded);
  };
  return {draw, standAt, facts: () => ({narrowest: study ? null : findNarrowest(),steps: rounded(fallAt(song.seconds)), stepsIn, entry: rounded(entryAt), end: rounded(endFrom),
                              events: eventList.map(({kind, from: begun, to}) => [kind, rounded(begun), rounded(to)]), shapes: shapeList.map(({t}) => rounded(t)),
                              handovers: [2, 5, 9, 14].map((whole) => rounded(fallList.findIndex((value) => value >= whole) / STEPS))})};
}
