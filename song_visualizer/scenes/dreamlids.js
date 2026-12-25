// One dive without a cut into a body of four dimensions, for any song. The eye falls towards the one point round which the body is the same again after each
// step, so it never arrives; each step also turns the cut the eye sees, and folds open and close as they do in a dream. Round the body lie thin lids, one in
// the other, torn open. Lines on the silk play the song, and each kick runs inwards along them. In the loudest stretches, in an order picked by chance:
// all lids close to one veil, the silk waves like a sea, or light runs through every thread. At the end one small plate floats by, the only place with the name.
import * as THREE from "three";
import {SMALL, STEPS_IN} from "../kit/dreamlids-forms.js";
import {buildLids} from "../kit/dreamlids-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the body to the next
// The body, searched so that the eye's way is free and folds fill its view. cut: where the eye's three directions lie in the four; from: where the eye is
const WORLD = {grow: 1.6394, turn: 0.4787, from: [-0.9291, -0.1998, -0.3112], bend: [0.8963, 0.3132, 0.2969, -0.1022],
               cut: [[-0.7513, 0.0411, 0.154, 0.6405], [-0.2468, 0.6544, -0.6956, -0.1642], [0.5493, -0.021, -0.3892, 0.7392]]};
// grow, turn, bendY, bendZ: added to the body's numbers, measured to leave the way free; veil, gape: the lids; sideways, lift, lens: how the eye looks
const SHAPES = [
  {grow: 0, turn: 0.01, bendY: 0, bendZ: 0, veil: 0.05, gape: 0.4, sideways: 0.05, lift: 0.05, lens: 1.05},
  {grow: 0.12, turn: 0.04, bendY: 0.35, bendZ: 0.1, veil: 0.035, gape: 0.55, sideways: -0.18, lift: 0.08, lens: 1.15},
  {grow: 0.04, turn: 0.02, bendY: 0.05, bendZ: 0.38, veil: 0.065, gape: 0.3, sideways: 0.16, lift: -0.08, lens: 1},
  {grow: 0.18, turn: 0.06, bendY: 0.4, bendZ: 0.4, veil: 0.045, gape: 0.5, sideways: -0.1, lift: -0.1, lens: 1.1},
  {grow: 0.08, turn: 0.0, bendY: 0.15, bendZ: 0.2, veil: 0.055, gape: 0.35, sideways: 0.18, lift: 0.08, lens: 1.05},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["open", "waves", "nerves"], ["waves", "nerves", "open"], ["nerves", "open", "waves"], ["open", "nerves", "waves"], ["waves", "open", "nerves"], ["nerves", "waves", "open"]];
// the night, the light at the end, the strong light, the light in the threads
const HOURS = [
  [[0.02, 0.006, 0.05], [1, 0.6, 0.75], [0.7, 0.8, 1], [0.2, 1, 0.9]],
  [[0.002, 0.028, 0.036], [1, 0.8, 0.45], [0.75, 1, 0.9], [1, 0.3, 0.7]],
  [[0.045, 0.004, 0.02], [0.6, 0.85, 1], [1, 0.75, 0.7], [0.8, 1, 0.25]],
  [[0.006, 0.02, 0.045], [0.7, 1, 0.65], [0.85, 0.8, 1], [1, 0.55, 0.15]],
  [[0.036, 0.014, 0.004], [0.75, 0.6, 1], [1, 0.9, 0.7], [0.25, 0.75, 1]],
];

// How many steps a place as far from 0 as the eye takes to leave
const countStepsOut = (grow) => Math.log(1 / SMALL) / Math.log(grow);

export function buildDreamlids({renderer, song, random, study}) {
  const space = buildLids(renderer);
  const {uniforms, isTall} = space;
  let world = WORLD;              // a study shows another body of its list in each second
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

  // 2. The shapes of the body, each grown out of the one before it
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

  // 3. The fall, in steps of the body: it never stands still, and each kick pushes it on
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
    fallList.push(fallList.at(-1) + ((mix(0.09, 0.12 + 0.09 * loud, woken) * fast + 0.17 * pushList[step]) * slow) / STEPS);
  }
  const fallAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(fallList[step], fallList[step + 1], clamp(at - step)); };

  const matrix = new THREE.Matrix4();

  function draw(t) {
    if (study) world = study[Math.floor(t) % study.length];
    const from = new THREE.Vector3(...world.from).normalize();
    world.cut.forEach((row, place) => uniforms[["cutX", "cutY", "cutZ"][place]].value.set(...row));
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

    // The body's numbers, and how far the eye is within the present step: at each whole step everything stands where it stood
    const shape = shapeAt(t);
    const fallen = fallAt(t);
    const onward = fallen - Math.floor(fallen);
    const grow = world.grow + shape.grow;
    const turned = world.turn + shape.turn + 0.012 * Math.sin(t * 0.23 + firstTurn);
    uniforms.lead.value.set(grow * Math.cos(turned), grow * Math.sin(turned), 0, 0);
    uniforms.bend.value.set(world.bend[0], world.bend[1], world.bend[2] + shape.bendY, world.bend[3] + shape.bendZ).normalize();
    // Counted from where STEPS_IN steps end, a body that changes does not run towards the eye or away from it
    const small = SMALL * world.grow ** STEPS_IN * grow ** -(STEPS_IN + onward);
    const back = world.turn * STEPS_IN - turned * (STEPS_IN + onward);
    uniforms.back.value.set(small * Math.cos(back), small * Math.sin(back), 0, 0);
    set("small", small);
    set("whole", Math.floor(fallen));
    const waves = event?.kind === "waves" ? over : 0;
    set("veil_", shape.veil * (1 + 0.12 * beat * woken));
    set("gape", shape.gape * (1 - 0.7 * (event?.kind === "open" ? over : 0)));
    set("ripple", 0.4 + 2 * waves);
    set("glow_", event?.kind === "nerves" ? over * (0.7 + 0.5 * beat) : 0);
    uniforms.thread.value.set(6, 0.05, 1, waves);

    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", fallen + countStepsOut(grow) - 1.5 + since * 5);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.6) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from: begun}) => begun)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye sways a little and looks to 0
    const inward = from.clone().negate();
    const right = new THREE.Vector3().crossVectors(inward, new THREE.Vector3(0.1, 1, 0.05)).normalize();
    const above = new THREE.Vector3().crossVectors(right, inward);
    const eye = from.clone().addScaledVector(right, 0.02 * Math.sin(t * 0.31 + firstTurn)).addScaledVector(above, 0.02 * Math.sin(t * 0.26));
    const lean = 0.12 * Math.sin(t * 0.17 + firstTurn);
    const up = above.clone().multiplyScalar(Math.cos(lean)).addScaledVector(right, Math.sin(lean));
    const look = eye.clone().negate().normalize().addScaledVector(right, Math.tan(shape.sideways + 0.04 * Math.sin(t * 0.19))).addScaledVector(above, Math.tan(shape.lift + 0.03 * Math.sin(t * 0.23))).normalize();
    const lens = shape.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), look, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    uniforms.sun.value.copy(above).multiplyScalar(0.62).addScaledVector(right, 0.55 + 0.15 * Math.sin(t * 0.11)).addScaledVector(inward, -0.3).normalize();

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
