// One fall without a cut through floor after floor of hanging rock, for any song. Under each floor lies another sky; there are nine, each with its own dark and
// its own glow, and under the ninth the first one again. Round each hole hang 64 pipes of stone that play the song. The rock is one folded body whose
// folds move, so terraces grow to towers and caves. In the loudest stretches, in an order picked by chance: lightning runs through the clouds,
// the holes tear wide open so that four skies stand one in the other, or the floors grow thick with towers. At the end one slate floats by, the
// only place with the name.
import * as THREE from "three";
import {SKIES, STEP} from "../kit/cloudfalls-forms.js";
import {buildFloors} from "../kit/cloudfalls-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the rock to the next
// grow, wall, ball, fine: the folds of the rock; deep: how thick the floors are; turn, lift, lens: how the eye looks
const SHAPES = [
  {grow: 2.3, wall: 0.95, ball: 0.24, fine: 1.7, deep: 0.42, turn: 0.16, lift: 0.12, lens: 0.95},
  {grow: 2.0, wall: 1.05, ball: 0.16, fine: 2.0, deep: 0.55, turn: -0.2, lift: 0.16, lens: 1.05},
  {grow: 2.6, wall: 0.9, ball: 0.3, fine: 1.4, deep: 0.36, turn: 0.22, lift: -0.14, lens: 0.9},
  {grow: 1.85, wall: 1.0, ball: 0.2, fine: 2.3, deep: 0.5, turn: -0.12, lift: -0.18, lens: 1},
  {grow: 2.2, wall: 1.1, ball: 0.36, fine: 1.8, deep: 0.45, turn: 0.2, lift: 0.1, lens: 0.95},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["thunder", "open", "towers"], ["open", "towers", "thunder"], ["towers", "thunder", "open"], ["thunder", "towers", "open"], ["open", "thunder", "towers"], ["towers", "open", "thunder"]];
// The nine skies: the dark, the glow, the lights in it
const NINE = [
  [[0.006, 0.016, 0.055], [0.45, 0.75, 1], [0.2, 1, 0.8]],
  [[0.04, 0.006, 0.04], [1, 0.42, 0.72], [1, 0.75, 0.2]],
  [[0.0, 0.03, 0.03], [0.35, 1, 0.75], [0.75, 0.4, 1]],
  [[0.045, 0.014, 0.002], [1, 0.62, 0.22], [0.25, 0.75, 1]],
  [[0.02, 0.006, 0.06], [0.66, 0.5, 1], [1, 0.35, 0.55]],
  [[0.012, 0.028, 0.002], [0.78, 1, 0.3], [0.3, 0.5, 1]],
  [[0.045, 0.002, 0.012], [1, 0.32, 0.3], [0.3, 1, 0.9]],
  [[0.002, 0.024, 0.05], [0.3, 0.92, 1], [1, 0.5, 0.95]],
  [[0.022, 0.018, 0.034], [0.95, 0.85, 1], [0.5, 1, 0.35]],
];

export function buildCloudfalls({renderer, song, random}) {
  const space = buildFloors(renderer);
  const {uniforms, isTall} = space;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstSky = Math.floor(random() * NINE.length);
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

  // 2. The shapes of the rock, each grown out of the one before it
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

  // 3. The fall: it never stands still, and each kick pushes it on
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 7);
  }
  const fallList = [STEP * 0.4];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.2 + 0.8 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.25 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    fallList.push(fallList.at(-1) + ((mix(0.3, 0.42 + 0.28 * loud, woken) * fast + 0.5 * pushList[step]) * slow) / STEPS);
  }
  const fallenAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(fallList[step], fallList[step + 1], clamp(at - step)); };

  const wander = 0.55;
  const wayAt = (z) => new THREE.Vector3((Math.sin(z * 0.31) + 0.6 * Math.sin(z * 0.13)) * wander, (Math.cos(z * 0.23) + 0.6 * Math.sin(z * 0.17 + 1)) * wander, z);
  const eye = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beat = pulseList[beatNumber].s * Math.exp(-Math.max(0, t - pulseList[beatNumber].t) * 5.5);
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

    // Where the eye is, and which of the nine skies stand in the picture. A sky keeps its colours, whatever number it has in the picture
    const shape = shapeAt(t);
    const z = fallenAt(t);
    const base = Math.floor(z / STEP) - 1;
    set("base", base);
    for (let place = 0; place < SKIES; place += 1) {
      const sky = NINE[(((base + place + firstSky) % NINE.length) + NINE.length) % NINE.length];
      ["nights", "glows", "sparks"].forEach((name, i) => uniforms[name].value[place].setRGB(...sky[i]));
    }
    set("hue", t * 0.013);
    const towers = event?.kind === "towers" ? over : 0;
    const torn = event?.kind === "open" ? over : 0;
    uniforms.fold.value.set(shape.grow + 0.05 * Math.sin(t * 0.23), shape.wall, shape.ball * (1 + 0.12 * bass), shape.fine);
    set("deep", shape.deep + 0.3 * towers);
    set("open_", 0.62 + 0.55 * torn + 0.02 * beat);
    set("wander", wander);
    set("thunder", (event?.kind === "thunder" ? over : 0) * (0.35 + 0.65 * beat));

    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", z - 0.5 + since * 9);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.6) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from}) => from)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye falls down the way and looks along it, a little to one side
    eye.copy(wayAt(z));
    const inward = wayAt(z + 1.8).sub(eye).normalize();
    const roll = firstTurn + t * 0.05;
    const right = new THREE.Vector3(Math.cos(roll), Math.sin(roll), 0);
    right.addScaledVector(inward, -right.dot(inward)).normalize();
    const above = new THREE.Vector3().crossVectors(right, inward);
    const look = inward.clone().addScaledVector(right, Math.tan(shape.turn + 0.04 * Math.sin(t * 0.19))).addScaledVector(above, Math.tan(shape.lift + 0.03 * Math.sin(t * 0.23))).normalize();
    const lens = shape.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), look, above);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    const [sideways, upward, ahead] = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(-e[8], -e[9], -e[10])];
    // The strong light stands behind the eye to one side, low, so the terraces throw long shadows
    const from = Math.sin(firstTurn + t * 0.09);
    uniforms.sun.value.copy(sideways).multiplyScalar(0.8 * (from < 0 ? from - 0.2 : from + 0.2)).addScaledVector(upward, 0.5).addScaledVector(ahead, -0.6).normalize();

    // The slate swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const away = 0.42;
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
  return {draw, facts: () => ({floors: rounded(fallenAt(song.seconds) / STEP), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from, to}) => [kind, rounded(from), rounded(to)]),
                              shapes: shapeList.map(({t}) => rounded(t))})};
}
