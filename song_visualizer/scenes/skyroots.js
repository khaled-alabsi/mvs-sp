// One dive without a cut through roots of dark glass that hang in a night of coloured clouds, for any song. Each root splits into five, each of them again
// into five, without end. The eye falls in a straight line to the point in which one line of forks ends, so it never arrives and never turns
// away. Each root plays one band of the song with the thread of light inside it, a kick sends a flash from fork to fork. In the loudest stretches, in an
// order picked by chance: a storm lights up the clouds and runs through all roots, the joints swell to lanterns, or the whole forest sways. At
// the end one splinter of glass floats by, the only place with the name.
import * as THREE from "three";
import {ARMS, BEHIND} from "../kit/skyroots-forms.js";
import {buildRoots} from "../kit/skyroots-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the forest to the next
const START = 1.75;               // how far the eye is from its goal where a new fork becomes its own, in lengths of that fork's root
const Z = new THREE.Vector3(0, 0, 1);
// shrink, tilt, thick: as in the kit; turn, lift, lens: how the eye looks
const SHAPES = [
  {shrink: 0.61, tilt: 0.68, thick: 0.085, turn: 0.1, lift: 0.12, lens: 0.95},
  {shrink: 0.63, tilt: 0.6, thick: 0.065, turn: -0.22, lift: 0.05, lens: 1.05},
  {shrink: 0.57, tilt: 0.8, thick: 0.1, turn: 0.2, lift: -0.12, lens: 0.9},
  {shrink: 0.62, tilt: 0.72, thick: 0.07, turn: -0.1, lift: -0.16, lens: 1},
  {shrink: 0.58, tilt: 0.62, thick: 0.095, turn: 0.22, lift: 0.1, lens: 0.95},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["storm", "lanterns", "sway"], ["lanterns", "sway", "storm"], ["sway", "storm", "lanterns"], ["storm", "sway", "lanterns"], ["lanterns", "storm", "sway"], ["sway", "lanterns", "storm"]];
// the night, the light at the end, the strong light, the light in the roots
const HOURS = [
  [[0.004, 0.016, 0.05], [0.45, 0.8, 1], [0.8, 0.75, 1], [0.25, 1, 0.75]],
  [[0.035, 0.004, 0.04], [1, 0.45, 0.7], [0.55, 0.85, 1], [1, 0.55, 0.12]],
  [[0.0, 0.03, 0.03], [0.6, 1, 0.55], [1, 0.75, 0.9], [0.6, 0.35, 1]],
  [[0.04, 0.012, 0.003], [1, 0.6, 0.2], [0.65, 0.85, 1], [1, 0.2, 0.4]],
  [[0.016, 0.008, 0.055], [0.65, 0.55, 1], [0.8, 1, 0.9], [0.2, 0.75, 1]],
];

// Where one line of forks ends: each step goes along the root and on into the first of its five arms. The point that stays, the axis the forest winds
// round it, and by how much from fork to fork. Always the first arm: the point then lies deep inside that arm's own share of the world. With another arm it
// lies on the border to the next one, and roots appear out of nothing each time the drawing starts at a new fork
function findGoal(shrink, tilt) {
  const step = new THREE.Matrix4().makeRotationY(tilt);
  const turned = new THREE.Quaternion().setFromRotationMatrix(step);
  const angle = 2 * Math.acos(clamp(turned.w, -1, 1));
  const axis = new THREE.Vector3(turned.x, turned.y, turned.z).normalize();
  // goal = root + shrink * step(goal), found by going on until nothing moves
  const goal = new THREE.Vector3();
  for (let i = 0; i < 90; i += 1) goal.applyMatrix4(step).multiplyScalar(shrink).add(Z);

  // On which side of the way the forest stands: the middle of what grows out of one fork, seen along the spiral it winds in
  const swirl = tilt / Math.log(shrink);
  const sum = new THREE.Vector2();
  for (let one = 0; one < ARMS; one += 1) {
    for (let two = 0; two < ARMS; two += 1) {
      const place = new THREE.Vector3(0, 0, 1);
      for (const arm of [two, one]) {
        place.applyMatrix4(step).multiplyScalar(shrink).applyAxisAngle(Z, (arm * 2 * Math.PI) / ARMS).add(Z);
      }
      place.sub(goal);
      const at = Math.atan2(place.x, place.z) - swirl * Math.log(Math.hypot(place.x, place.z) + 1e-6);
      sum.x += Math.cos(at);
      sum.y += Math.sin(at);
    }
  }
  return {step, angle, axis, goal, swirl, middle: Math.atan2(sum.y, sum.x)};
}

export function buildSkyroots({renderer, song, random}) {
  const space = buildRoots(renderer);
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

  // 2. The shapes of the forest, each grown out of the one before it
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

  // 3. The fall, in forks: it never stands still, and each kick pushes it on. At each fork the eye's own directions turn with the forest; the sum of
  // these turns is taken back, so the picture never rolls
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 7);
  }
  const forkList = [0];
  const handList = [];            // the moments at which the next fork becomes the eye's own
  let turned = 0;
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.2 + 0.8 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.3 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    const before = forkList.at(-1);
    const now = before + ((mix(0.16, 0.24 + 0.16 * loud, woken) * fast + 0.32 * pushList[step]) * slow) / STEPS;
    if (Math.floor(now) > Math.floor(before)) {
      const at = t + (Math.floor(now) - before) / (now - before) / STEPS;
      const shape = shapeAt(at);
      turned += findGoal(shape.shrink, shape.tilt).angle;
      handList.push({t: at, turned});
    }
    forkList.push(now);
  }
  const forksAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(forkList[step], forkList[step + 1], clamp(at - step)); };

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

    // The forest, and where in it the eye is: which fork is its own, and how far on the way to the next one
    const shape = shapeAt(t);
    const {step, axis, goal, swirl, middle} = findGoal(shape.shrink, shape.tilt);
    set("swirl", swirl);
    set("middle", middle);
    const forks = forksAt(t);
    const fork = handList.findLastIndex((hand) => hand.t <= t) + 1;
    const onward = clamp(forks - fork);
    set("shrink", shape.shrink);
    set("tilt", shape.tilt);
    set("thick", shape.thick * (1 + 0.05 * beat));
    set("storm", event?.kind === "storm" ? over : 0);
    set("buds", (event?.kind === "lanterns" ? over : 0) + 0.08 * bass);
    set("sway", 0.05 + 0.11 * (event?.kind === "sway" ? over : 0));
    set("swayAt", t * 0.9 + firstTurn);
    set("first", fork - BEHIND);
    set("fading", smooth(0, 0.95, onward));
    set("growing", smooth(0, 1, onward));
    set("upScale", shape.shrink ** BEHIND);
    const up = new THREE.Matrix4();
    const shift = new THREE.Vector3();
    for (let i = 0; i < BEHIND; i += 1) {
      up.premultiply(step);
      shift.applyMatrix4(step).multiplyScalar(shape.shrink).add(Z);
    }
    uniforms.upTurn.value.setFromMatrix4(up);
    uniforms.upShift.value.copy(shift);

    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", forks - 1 + since * 7);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.6) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from}) => from)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye falls along the axis the forest winds round, from the side it comes from
    const unit = START * shape.shrink ** onward;
    const back = axis.clone().multiplyScalar(axis.z > 0 ? -1 : 1);
    const eye = goal.clone().addScaledVector(back, unit);
    const inward = back.clone().negate();
    const flat = new THREE.Vector3(1, 0, 0);
    flat.addScaledVector(axis, -flat.dot(axis)).normalize();
    flat.applyAxisAngle(axis, -(handList[fork - 1]?.turned ?? 0) + (firstTurn + t * 0.06) * (axis.z > 0 ? 1 : -1));
    const right = flat;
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
    // The strong light stands behind the eye to one side, low, so the roots throw long shadows on each other
    const from = Math.sin(firstTurn + t * 0.09);
    uniforms.sun.value.copy(sideways).multiplyScalar(0.85 * (from < 0 ? from - 0.2 : from + 0.2)).addScaledVector(upward, 0.55).addScaledVector(ahead, -0.35).normalize();

    // The splinter swings into the picture once, at the end, close to the eye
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
  return {draw, facts: () => ({forks: rounded(forksAt(song.seconds)), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from, to}) => [kind, rounded(from), rounded(to)]),
                              shapes: shapeList.map(({t}) => rounded(t)), handsOver: handList.map(({t}) => rounded(t))})};
}
