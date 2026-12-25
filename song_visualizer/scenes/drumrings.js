// One dive without a cut through rings of dark struck metal, for any song. On each ring hang eight smaller ones, on each of them eight again, without
// end. The eye winds slowly down to the point in which one line of rings ends, so it never arrives. The lamps on the rings play the song, and each kick
// runs as a flash from the great rings into the small ones, like an echo that is eaten by the next. In the loudest stretches, in an order picked by
// chance: every ring parts into three, as if one saw its echoes, all rings swing like a struck bell, or a storm of light runs through them. At the end
// one small plate floats by, the only place with the name.
import * as THREE from "three";
import {BEHIND} from "../kit/drumrings-forms.js";
import {buildRings} from "../kit/drumrings-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the rings to the next
const X = new THREE.Vector3(1, 0, 0);
// How a ring's own directions lie in those of the ring it hangs on: it stands across it. One step turns them by a third of a circle round AXIS
const STEP = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0));
const AXIS = new THREE.Vector3(1, 1, 1).normalize();
const STEP_ANGLE = (2 * Math.PI) / 3 * (new THREE.Vector3(1, 0, 0).applyAxisAngle(AXIS, (2 * Math.PI) / 3).distanceTo(new THREE.Vector3(0, 0, 1)) < 0.01 ? 1 : -1);
// From where the eye comes, seen from the point it falls to: searched so that rings fill its view, and none comes nearer than half its distance to the goal
const FROM = new THREE.Vector3(0.284, 0.782, 0.555).normalize();
// shrink, thick: as in the kit; turn, lift, lens: how the eye looks
const SHAPES = [
  {shrink: 0.43, thick: 0.09, turn: 0.1, lift: 0.12, lens: 1.1},
  {shrink: 0.41, thick: 0.065, turn: -0.2, lift: 0.05, lens: 1.2},
  {shrink: 0.45, thick: 0.095, turn: 0.18, lift: -0.12, lens: 1.05},
  {shrink: 0.42, thick: 0.075, turn: -0.1, lift: -0.15, lens: 1.15},
  {shrink: 0.44, thick: 0.085, turn: 0.2, lift: 0.1, lens: 1.1},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["echoes", "bell", "storm"], ["bell", "storm", "echoes"], ["storm", "echoes", "bell"], ["echoes", "storm", "bell"], ["bell", "echoes", "storm"], ["storm", "bell", "echoes"]];
// the night, the light at the end, the strong light, the light in the rings
const HOURS = [
  [[0.045, 0.012, 0.002], [1, 0.55, 0.15], [0.7, 0.85, 1], [0.1, 0.9, 1]],
  [[0.004, 0.02, 0.05], [0.4, 0.75, 1], [1, 0.8, 0.6], [1, 0.25, 0.6]],
  [[0.03, 0.004, 0.045], [0.9, 0.4, 1], [0.7, 1, 0.85], [0.75, 1, 0.2]],
  [[0.0, 0.032, 0.026], [0.35, 1, 0.7], [1, 0.75, 0.95], [1, 0.5, 0.1]],
  [[0.045, 0.002, 0.014], [1, 0.25, 0.35], [0.75, 0.9, 1], [0.4, 0.5, 1]],
];

// Where one line of rings ends: each step goes out to the first of the eight that hang on a ring
function findGoal(shrink) {
  const goal = new THREE.Vector3();
  for (let i = 0; i < 60; i += 1) goal.applyMatrix4(STEP).multiplyScalar(shrink).add(X);
  return goal;
}

export function buildDrumrings({renderer, song, random}) {
  const space = buildRings(renderer);
  const {uniforms, isTall} = space;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstShape = Math.floor(random() * SHAPES.length);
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

  // 2. The shapes of the rings, each grown out of the one before it
  const shapeList = [{t: 0, ...SHAPES[(firstShape + 3) % SHAPES.length]}, {t: entryAt, ...SHAPES[firstShape]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + SHAPE_BEATS; pulseList[number]?.t < endFrom - 6; number += SHAPE_BEATS) {
    shapeList.push({t: pulseList[number].t, ...SHAPES[(firstShape + shapeList.length - 1) % SHAPES.length]});
  }
  shapeList.push({t: endFrom, ...SHAPES[0]}, {t: song.seconds + 2, ...SHAPES[0]});
  const shapeAt = (t) => {
    const place = clamp(shapeList.findLastIndex((item) => item.t <= t), 0, shapeList.length - 2);
    const [one, two] = [shapeList[place], shapeList[place + 1]];
    const share = smooth(one.t, two.t, t);
    return Object.fromEntries(NAME_LIST.map((name) => [name, mix(one[name], two[name], share)]));
  };

  // 3. The fall, in rings: it never stands still, and each kick pushes it on
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 7);
  }
  const ringList = [0];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.2 + 0.8 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.3 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    ringList.push(ringList.at(-1) + ((mix(0.09, 0.13 + 0.09 * loud, woken) * fast + 0.17 * pushList[step]) * slow) / STEPS);
  }
  const ringsAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(ringList[step], ringList[step + 1], clamp(at - step)); };

  const matrix = new THREE.Matrix4();

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beat = pulseList[beatNumber].s * Math.exp(-Math.max(0, t - pulseList[beatNumber].t) * 5.5);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const share = event ? (t - event.from) / (event.to - event.from) : 0;
    const over = event ? smooth(0, 0.16, share) * smooth(1, 0.84, share) : 0;
    const smoothed = (place) => (song.bandAt(t, place) + song.bandAt(t - 0.05, place) + song.bandAt(t - 0.11, place)) / 3;
    const [bass, mid, high] = [0.08, 0.45, 0.85].map(smoothed);
    set("time", t);
    set("bass", bass);
    set("mid", mid);
    set("high", high);
    set("beat", beat);
    const woken = smooth(entryAt * 0.3, entryAt + 0.3, t) * smooth(song.seconds - 0.5, endFrom, t);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = ((song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2) * mix(0.35, 1, woken);

    // The light of the part, fading from the one before
    const fresh = part ? smooth(0, 2, t - song.parts[part].t) : 1;
    const [hour, before] = [part, Math.max(0, part - 1)].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));
    set("hue", t * 0.013);

    // The rings, and where among them the eye is: which ring is its own, and how far on the way to the next one
    const shape = shapeAt(t);
    const goal = findGoal(shape.shrink);
    const rings = ringsAt(t);
    const ring = Math.floor(rings);
    const onward = rings - ring;
    set("shrink", shape.shrink);
    set("thick", shape.thick * (1 + 0.06 * beat));
    set("storm", event?.kind === "storm" ? over : 0);
    set("split", event?.kind === "echoes" ? over * (0.75 + 0.25 * beat) : 0);
    set("wobble", 0.008 * bass + 0.075 * (event?.kind === "bell" ? over : 0));
    set("first", ring - BEHIND);
    set("fading", smooth(0, 0.95, onward));
    set("growing", smooth(0, 1, onward));
    set("upScale", shape.shrink ** BEHIND);
    const up = new THREE.Matrix4();
    const shift = new THREE.Vector3();
    for (let i = 0; i < BEHIND; i += 1) {
      up.premultiply(STEP);
      shift.applyMatrix4(STEP).multiplyScalar(shape.shrink).add(X);
    }
    uniforms.upTurn.value.setFromMatrix4(up);
    uniforms.upShift.value.copy(shift);

    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", rings - 1 + since * 7);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.6) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from}) => from)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye winds in as the rings do. Its own upward direction is carried along the way without any roll but a very slow one
    const unit = shape.shrink ** onward;
    const back = FROM.clone().applyAxisAngle(AXIS, STEP_ANGLE * onward);
    const eye = goal.clone().addScaledVector(back, unit);
    const inward = back.clone().negate();
    const right = new THREE.Vector3().crossVectors(AXIS, back).normalize().applyAxisAngle(back, firstTurn + t * 0.03 - STEP_ANGLE * rings * AXIS.dot(back));
    const above = new THREE.Vector3().crossVectors(right, inward);
    const look = inward.clone().addScaledVector(right, Math.tan(shape.turn + 0.04 * Math.sin(t * 0.19))).addScaledVector(above, Math.tan(shape.lift + 0.03 * Math.sin(t * 0.23))).normalize();
    const lens = shape.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    set("unit", unit);
    matrix.lookAt(new THREE.Vector3(), look, above);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    uniforms.goal.value.copy(goal);
    const [sideways, upward, ahead] = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(-e[8], -e[9], -e[10])];
    // The strong light stands behind the eye to one side, low, so the rings throw long shadows on each other
    const from = Math.sin(firstTurn + t * 0.09);
    uniforms.sun.value.copy(sideways).multiplyScalar(0.85 * (from < 0 ? from - 0.2 : from + 0.2)).addScaledVector(upward, 0.55).addScaledVector(ahead, -0.35).normalize();

    // The plate swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const away = 0.3 * unit;
      const zoom = lens * away;
      const lean = 0.12 * Math.sin(t * 1.1) * (1.4 - here);
      const swung = 0.3 * Math.sin(t * 0.7);
      set("tagWide", zoom * (isTall ? 0.24 : 0.25));
      uniforms.tagAt.value.copy(eye).addScaledVector(ahead, away).addScaledVector(sideways, zoom * (isTall ? 0 : 0.75)).addScaledVector(upward, zoom * mix(-1.5, isTall ? -0.55 : -0.5, here));
      const across = sideways.clone().multiplyScalar(Math.cos(swung)).addScaledVector(ahead, Math.sin(swung));
      const front = ahead.clone().multiplyScalar(-Math.cos(swung)).addScaledVector(sideways, Math.sin(swung));
      const [x, y] = [across.clone().multiplyScalar(Math.cos(lean)).addScaledVector(upward, Math.sin(lean)), upward.clone().multiplyScalar(Math.cos(lean)).addScaledVector(across, -Math.sin(lean))];
      uniforms.tagTurn.value.set(x.x, x.y, x.z, y.x, y.y, y.z, front.x, front.y, front.z);
    }
    space.render(t, beat * 0.1);
  }

  const rounded = (value) => +value.toFixed(2);
  return {draw, facts: () => ({rings: rounded(ringsAt(song.seconds)), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from, to}) => [kind, rounded(from), rounded(to)]),
                              shapes: shapeList.map(({t}) => rounded(t)), handsOver: Array.from({length: Math.floor(ringList.at(-1))}, (_, n) => rounded(ringList.findIndex((value) => value >= n + 1) / STEPS))})};
}
