// One dive without a cut into the middle of a spiral of pods, for any song. They stand as seeds stand in a flower's head, each grown over with smaller
// pods in the same spirals, and towards the middle they grow smaller without end. Each pod plays one of 64 bands: it stands up and glows from
// inside. While the eye falls, the funnel they stand on opens to a hill and closes to a shaft. In the loudest stretches, in an order picked by
// chance: the pods grow to long horns, the rows wind like a spring, or light runs along all spirals. At the end one leaf floats by, the only place
// with the name.
import * as THREE from "three";
import {TURN} from "../kit/seedfern-forms.js";
import {buildPods} from "../kit/seedfern-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the world to the next
const LIFT = [0.062, 0.115];      // from one seed to the next in the logarithm of the distance, on the funnel and on a pod
// wide: how far the funnel stands open, slim: of the pods, lean, curl: as in the kit; turn, lift, lens: how the eye looks
const SHAPES = [
  {wide: 1.15, slim: 0.42, lean: 0.25, curl: 0.2, turn: 0.05, lift: 0.1, lens: 0.95},
  {wide: 0.85, slim: 0.36, lean: 0.5, curl: -0.3, turn: 0.22, lift: -0.05, lens: 1.05},
  {wide: 1.55, slim: 0.46, lean: 0.1, curl: 0.5, turn: -0.2, lift: 0.18, lens: 0.9},
  {wide: 1.0, slim: 0.32, lean: 0.35, curl: 0.0, turn: -0.12, lift: -0.16, lens: 1},
  {wide: 1.3, slim: 0.52, lean: 0.4, curl: -0.6, turn: 0.18, lift: 0.12, lens: 0.95},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["horns", "spring", "lanterns"], ["spring", "lanterns", "horns"], ["lanterns", "horns", "spring"], ["horns", "lanterns", "spring"], ["spring", "horns", "lanterns"], ["lanterns", "spring", "horns"]];
// the night, the light in the middle, the strong light, the light in the pods
const HOURS = [
  [[0.0, 0.03, 0.028], [0.35, 1, 0.45], [0.75, 0.8, 1], [1, 0.25, 0.7]],
  [[0.028, 0.006, 0.045], [1, 0.4, 0.15], [0.55, 0.75, 1], [0.1, 0.85, 0.9]],
  [[0.004, 0.012, 0.045], [0.4, 0.75, 1], [1, 0.75, 0.85], [0.55, 1, 0.1]],
  [[0.035, 0.003, 0.018], [1, 0.2, 0.55], [0.7, 1, 0.95], [1, 0.6, 0.1]],
  [[0.012, 0.022, 0.004], [0.85, 0.95, 0.3], [0.85, 0.7, 1], [0.35, 0.3, 1]],
];

// The two shortest steps from one seed to another where the seeds stand `lift` apart along and wind round a ring of `round` times its angle
function findRows(lift, round) {
  const stepList = [];
  for (let seeds = 1; seeds <= 60; seeds += 1) {
    const angle = (seeds * TURN) % (Math.PI * 2);
    const y = (angle > Math.PI ? angle - Math.PI * 2 : angle) * round;
    stepList.push({seeds, x: -lift * seeds, y, far: Math.hypot(lift * seeds, y)});
  }
  stepList.sort((one, two) => one.far - two.far);
  const one = stepList[0];
  const whole = lift * Math.PI * 2 * round;
  // Together they reach every seed only when they span the room of just one
  const two = stepList.find((step) => Math.abs(Math.abs(one.x * step.y - one.y * step.x) - whole) < whole * 0.01);
  return [one, two];
}

export function buildSeedfern({renderer, song, random}) {
  const space = buildPods(renderer);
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

  // 2. The shapes of the world, each grown out of the one before it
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
  const fallList = [0];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.2 + 0.8 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.3 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    fallList.push(fallList.at(-1) + ((mix(0.09, 0.13 + 0.1 * loud, woken) * fast + 0.2 * pushList[step]) * slow) / STEPS);
  }
  const fallenAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(fallList[step], fallList[step + 1], clamp(at - step)); };

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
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

    // The world: how open, how the pods stand, how their rows wind
    const shape = shapeAt(t);
    const horns = event?.kind === "horns" ? over : 0;
    const spring = event?.kind === "spring" ? over * Math.sin((t - event.from) * 0.95) : 0;
    set("fallen", fallenAt(t));
    set("wide", shape.wide);
    set("slim", shape.slim * mix(1, 0.62, horns));
    // As high as a pod can be whose foot stays inside its own place among the others: a slim one stands taller
    set("tall", (0.25 / Math.tan(uniforms.slim.value)) * (1 + 0.04 * beat));
    set("lean", shape.lean);
    set("twist", 0.12 * Math.sin(t * 0.11 + firstTurn) + 0.55 * spring);
    set("curl", shape.curl + 0.15 * Math.sin(t * 0.17) + 1.4 * spring);
    set("lantern", event?.kind === "lanterns" ? over : 0);
    for (const [place, round] of [Math.sin(shape.wide), Math.sin(uniforms.slim.value)].entries()) {
      const [one, two] = findRows(LIFT[place], round);
      uniforms.rows.value[place].set(one.x, one.y, two.x, two.y);
      const whole = one.x * two.y - two.x * one.y;
      uniforms.places.value[place].set(two.y / whole, -one.y / whole, -two.x / whole, one.x / whole);
      uniforms.steps.value[place].set(one.seeds, two.seeds);
    }

    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", -3.5 + since * 7);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.5) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from}) => from)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye stays one away from the middle, the world grows past it. It only drifts and turns slowly
    eye.set(0.08 * Math.sin(t * 0.21 + 1), 0.08 * Math.sin(t * 0.17), -1);
    const inward = eye.clone().normalize().negate();
    const roll = firstTurn + t * 0.05;
    const right = new THREE.Vector3(Math.cos(roll), Math.sin(roll), 0);
    right.addScaledVector(inward, -right.dot(inward)).normalize();
    const above = new THREE.Vector3().crossVectors(right, inward);
    goal.copy(inward).addScaledVector(right, Math.tan(shape.turn + 0.04 * Math.sin(t * 0.19))).addScaledVector(above, Math.tan(shape.lift + 0.03 * Math.sin(t * 0.23))).normalize();
    const lens = shape.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), goal, above);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    const [sideways, upward, ahead] = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(-e[8], -e[9], -e[10])];
    // The strong light stands behind the eye to one side, low, so the pods throw long shadows
    const from = Math.sin(firstTurn + t * 0.09);
    uniforms.sun.value.copy(sideways).multiplyScalar(0.85 * (from < 0 ? from - 0.2 : from + 0.2)).addScaledVector(upward, 0.55).addScaledVector(ahead, -0.35).normalize();

    // The leaf swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const away = 0.3;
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
  return {draw, facts: () => ({fallen: rounded(fallenAt(song.seconds)), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from, to}) => [kind, rounded(from), rounded(to)]),
                              shapes: shapeList.map(({t}) => rounded(t))})};
}
