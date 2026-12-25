// One dive without a cut down through a reef in the deep sea that grows out of itself, for any song. The eye sinks towards the one place round which the reef is
// the same again after each step, so it never arrives. Rows of light run along living tubes and play the song, each tube is a well with a light at its foot, and
// each kick runs through all sizes as a wave. In the loudest stretches, in an order picked by chance: all mouths open wide, every row of light sings at once, or
// the water goes black and only the reef's own lights are left. At the end one small plate floats by, the only place with the name.
import * as THREE from "three";
import {STEPS_IN} from "../kit/coralwell-forms.js";
import {buildReef} from "../kit/coralwell-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the reef to the next
const FROM = [0.8087, -0.5048, -0.302];   // where the eye is
// One step of growth of each reef: how much smaller, how wide and long the tube is, turned round which axis how far, the way to the next step, where the tube stands and
// points. Searched so that they look unlike each other from the eye, and that its way is free in each and all the way from one to the next, the last to the first
// too: a change of one number needs that search again (Media Vibe Studio, scripts/song-videos/reef-chain.mjs). flare: how far the mouths open; sideways, lift, lens: how the eye looks
const SHAPES = [
  {grow: 1.587, wide: 0.355, long: 0.868, axis: [0.698, -0.678, -0.23], angle: 0.593, next: [0.392, 0.772, 0.5], root: [0.152, 0.371, 0.222], way: [0.852, -0.291, -0.436],
   flare: 0.75, sideways: 0.05, lift: 0.05, lens: 1.05},
  {grow: 1.477, wide: 0.262, long: 0.699, axis: [0.683, -0.721, 0.114], angle: 0.704, next: [0.584, 0.46, 0.669], root: [0.561, 0.39, 0.651], way: [0.981, 0.18, -0.073],
   flare: 0.8, sideways: -0.12, lift: 0.06, lens: 1.1},
  {grow: 1.562, wide: 0.286, long: 0.935, axis: [0.948, -0.284, -0.145], angle: 0.617, next: [0.42, 0.811, 0.406], root: [0.289, 0.687, 0.32], way: [0.359, 0.916, -0.181],
   flare: 0.65, sideways: 0.1, lift: -0.06, lens: 1},
  {grow: 1.549, wide: 0.191, long: 0.641, axis: [0.601, -0.799, 0.025], angle: 0.7, next: [0.289, 0.812, 0.507], root: [0.186, 0.58, 0.423], way: [0.696, -0.668, 0.263],
   flare: 0.8, sideways: -0.08, lift: -0.06, lens: 1.1},
  {grow: 1.496, wide: 0.212, long: 1.003, axis: [0.575, -0.767, -0.285], angle: 0.689, next: [0.46, 0.626, 0.63], root: [0.396, 0.466, 0.541], way: [0.824, -0.134, -0.551],
   flare: 0.75, sideways: 0.12, lift: 0.06, lens: 1.05},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["open", "sing", "dark"], ["dark", "open", "sing"], ["sing", "dark", "open"], ["open", "dark", "sing"], ["dark", "sing", "open"], ["sing", "open", "dark"]];
// the water, the light at the end, the light from above, the reef's own light
const HOURS = [
  [[0.002, 0.012, 0.06], [0.2, 0.6, 1], [0.4, 0.65, 1], [0.1, 0.9, 1]],
  [[0.005, 0.004, 0.055], [0.7, 0.3, 1], [0.45, 0.55, 1], [0.2, 0.5, 1]],
  [[0.001, 0.012, 0.045], [0.15, 0.75, 1], [0.45, 0.7, 1], [1, 0.4, 0.12]],
  [[0.007, 0.003, 0.05], [0.15, 0.5, 1], [0.5, 0.55, 1], [1, 0.2, 0.65]],
  [[0.001, 0.006, 0.035], [0.45, 0.4, 1], [0.35, 0.6, 1], [0.25, 1, 0.75]],
];

const vectorOf = (list) => new THREE.Vector3(...list);
const mixAny = (one, two, share) => (Array.isArray(one) ? one.map((value, place) => mix(value, two[place], share)) : mix(one, two, share));
// The place that a step leaves where it is
function findGoal(axis, angle, grow, next) {
  const goal = next.clone();
  for (let turn = 0; turn < 80; turn += 1) goal.applyAxisAngle(axis, -angle).divideScalar(grow).add(next);
  return goal;
}

export function buildCoralwell({renderer, song, random, study}) {
  const space = buildReef(renderer);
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

  // 2. The shapes of the reef, each grown out of the one before it
  const shapeList = [{t: 0, ...SHAPES[(firstShape + SHAPES.length - 1) % SHAPES.length]},{t: entryAt, ...SHAPES[firstShape]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + SHAPE_BEATS; pulseList[number]?.t < endFrom - 6; number += SHAPE_BEATS) {
    shapeList.push({t: pulseList[number].t, ...SHAPES[(firstShape + shapeList.length - 1) % SHAPES.length]});
  }
  // Only neighbours in the list can grow into each other
  const next_ = (firstShape + shapeList.length - 1) % SHAPES.length;
  shapeList.push({t: endFrom, ...SHAPES[next_]}, {t: song.seconds + 2, ...SHAPES[next_]});
  const shapeAt = (t) => {
    if (study) return {...SHAPES[0], ...study[Math.floor(t) % study.length]};       // a study shows another reef of its list in each second
    const place = clamp(shapeList.findLastIndex((item) => item.t <= t), 0, shapeList.length - 2);
    const [one, two] = [shapeList[place], shapeList[place + 1]];
    const share = smooth(one.t, two.t, t);
    return Object.fromEntries(NAME_LIST.map((name) => [name, mixAny(one[name], two[name], share)]));
  };

  // 3. The fall, in steps of growth: it never stands still, and each kick pushes it on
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
    fallList.push(fallList.at(-1) + ((mix(0.13, 0.15 + 0.08 * loud, woken) * fast + 0.18 * pushList[step]) * slow) / STEPS);
  }
  const fallAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(fallList[step], fallList[step + 1], clamp(at - step)); };

  const matrix = new THREE.Matrix4();

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beat = pulseList[beatNumber].s * Math.exp(-Math.max(0, t - pulseList[beatNumber].t) * 5.5);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const share = event ? (t - event.from) / (event.to - event.from) : 0;
    const over = event ? smooth(0, 0.16, share) * smooth(1, 0.84, share) : 0;
    const during = (kind) => (event?.kind === kind ? over : 0);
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

    // One step of growth as it is now, and how far the eye is within the present step: at each whole step everything stands where it stood
    const shape = shapeAt(t);
    const [axis, next, grow] = [vectorOf(shape.axis).normalize(), vectorOf(shape.next), shape.grow];
    const angle = shape.angle + 0.01 * Math.sin(t * 0.23 + firstTurn);
    const fallen = fallAt(t);
    const onward = fallen - Math.floor(fallen);
    const small = grow ** -(STEPS_IN + onward);
    uniforms.next.value.copy(next);
    uniforms.goal.value.copy(findGoal(axis, angle, grow, next));
    uniforms.grown.value.setFromMatrix4(matrix.makeRotationAxis(axis, angle)).multiplyScalar(grow);
    uniforms.back.value.setFromMatrix4(matrix.makeRotationAxis(axis, -angle * (STEPS_IN + onward))).multiplyScalar(small);
    uniforms.root.value.set(...shape.root);
    const way = vectorOf(shape.way).normalize();
    uniforms.way.value.copy(way);
    uniforms.side.value.set(0.3, 0.2, 1).cross(way).normalize();
    set("grow", grow);
    set("small", small);
    set("whole", Math.floor(fallen));
    set("wide_", shape.wide * (1 + 0.03 * beat * woken));
    set("long_", shape.long);
    set("flare", shape.flare * (1 + 0.06 * beat * woken) + 0.4 * during("open"));
    set("sing", during("sing"));
    set("dark", during("dark"));

    // The wave of the last kick runs from the large to the small
    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", fallen + STEPS_IN - 3 + since * 14);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.6) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from: begun}) => begun)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye sways a little and looks to the goal
    const from = vectorOf(FROM).normalize();
    const inward = from.clone().negate();
    const right = new THREE.Vector3().crossVectors(inward, new THREE.Vector3(0.1, 1, 0.05)).normalize();
    const above = new THREE.Vector3().crossVectors(right, inward);
    const eye = from.clone().addScaledVector(right, 0.02 * Math.sin(t * 0.31 + firstTurn)).addScaledVector(above, 0.02 * Math.sin(t * 0.26));
    const lean = 0.15 * Math.sin(t * 0.17 + firstTurn);
    const up = above.clone().multiplyScalar(Math.cos(lean)).addScaledVector(right, Math.sin(lean));
    const look = eye.clone().negate().normalize().addScaledVector(right, Math.tan(shape.sideways + 0.04 * Math.sin(t * 0.19))).addScaledVector(above, Math.tan(shape.lift + 0.03 * Math.sin(t * 0.23))).normalize();
    const lens = shape.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), look, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    uniforms.sun.value.copy(above).multiplyScalar(0.8).addScaledVector(right, 0.4 + 0.15 * Math.sin(t * 0.11)).addScaledVector(inward, -0.25).normalize();

    // The plate swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const [sideways, upward, ahead] = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(-e[8], -e[9], -e[10])];
      const away = 0.1;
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
    space.render(t, beat * 0.1);
  }

  const rounded = (value) => +value.toFixed(2);
  return {draw, facts: () => ({steps: rounded(fallAt(song.seconds)), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from: begun, to}) => [kind, rounded(begun), rounded(to)]),
                              shapes: shapeList.map(({t}) => rounded(t)),
                              handovers: [4, 11, 19, 27].map((whole) => rounded(fallList.findIndex((value) => value >= whole) / STEPS))})};
}
