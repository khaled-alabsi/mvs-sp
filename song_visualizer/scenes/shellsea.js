// One flight without a cut down the inside of a shell, for any song. The tube winds round and round and grows narrower, the eye shrinks with it, so the way
// never ends. A river runs down it; ribs with lamps play the song, spirals are grown into the wall, and through the windows one sees the next
// turns of the same shell. In the loudest stretches, in an order picked by chance: the tide stands up in high waves, the windows open wide
// until only a cage of ribs is left, or all spirals burn. At the end one small plate floats by, the only place with the name.
import * as THREE from "three";
import {RIBS} from "../kit/shellsea-forms.js";
import {buildShell} from "../kit/shellsea-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the shell to the next
const CELL = (2 * Math.PI) / RIBS;
// tight, wide, steep, window: the shell, as in the kit; level: the water; far: how far round the bend the eye looks; turn, lift, lens: how it looks there
const SHAPES = [
  {tight: 0.13, wide: 0.37, steep: 0.55, window: 0.12, level: -0.2, far: 0.6, turn: 0.05, lift: 0.04, lens: 1.05},
  {tight: 0.1, wide: 0.3, steep: 0.95, window: 0.17, level: -0.14, far: 0.75, turn: -0.2, lift: 0.14, lens: 1.2},
  {tight: 0.17, wide: 0.43, steep: 0.35, window: 0.1, level: -0.27, far: 0.5, turn: 0.22, lift: 0.1, lens: 0.95},
  {tight: 0.12, wide: 0.34, steep: 0.75, window: 0.15, level: -0.1, far: 0.85, turn: -0.1, lift: 0.2, lens: 1.1},
  {tight: 0.15, wide: 0.41, steep: 0.3, window: 0.14, level: -0.24, far: 0.65, turn: 0.18, lift: -0.02, lens: 1.05},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["tide", "cage", "spirals"], ["cage", "spirals", "tide"], ["spirals", "tide", "cage"], ["tide", "spirals", "cage"], ["cage", "tide", "spirals"], ["spirals", "cage", "tide"]];
// the night outside, the light ahead, the water, the lamps
const HOURS = [
  [[0.002, 0.016, 0.034], [1, 0.72, 0.4], [0.05, 0.7, 0.75], [0.3, 1, 0.85]],
  [[0.022, 0.004, 0.036], [0.55, 0.85, 1], [0.6, 0.15, 0.9], [1, 0.45, 0.8]],
  [[0.0, 0.022, 0.016], [1, 0.5, 0.65], [0.1, 0.8, 0.4], [0.85, 1, 0.3]],
  [[0.006, 0.006, 0.045], [0.75, 1, 0.8], [0.12, 0.25, 1], [0.3, 0.8, 1]],
  [[0.03, 0.01, 0.008], [0.6, 0.75, 1], [0.95, 0.35, 0.15], [1, 0.75, 0.3]],
];

export function buildShellsea({renderer, song, random}) {
  const space = buildShell(renderer);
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

  // 2. The shapes of the shell, each grown out of the one before it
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

  // 3. The way down the tube, as an angle: it never stands still, and each kick pushes it on
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 7);
  }
  const wayList = [0];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.2 + 0.8 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.25 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    wayList.push(wayList.at(-1) + ((mix(0.13, 0.17 + 0.13 * loud, woken) * fast + 0.24 * pushList[step]) * slow) / STEPS);
  }
  const wayAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(wayList[step], wayList[step + 1], clamp(at - step)); };

  const matrix = new THREE.Matrix4();
  const Z = new THREE.Vector3(0, 0, 1);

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

    // The shell, and how many of its ribs the eye has passed. The eye goes against the angle, so the count runs down
    const shape = shapeAt(t);
    const {tight, wide, steep} = shape;
    const passed = wayAt(t) / CELL;
    set("tight", tight);
    set("wide", wide);
    set("steep", steep);
    set("cellAt", 4096 - Math.floor(passed));
    set("cellOff", passed - Math.floor(passed));
    set("window_", shape.window + 0.12 * (event?.kind === "cage" ? over : 0));
    set("relief", event?.kind === "spirals" ? over : 0);
    set("glow_", event?.kind === "spirals" ? over * (0.7 + 0.5 * beat) : 0);
    set("level", shape.level);
    set("tide", (event?.kind === "tide" ? over : 0) * (0.85 + 0.15 * beat));

    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", 0.5 - since * 4);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.6) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from}) => from)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // Where the middle of the tube is at an angle, the eye at 0. It looks a little way on along it, over the river
    const middleAt = (angle, up = 0, out = 0) => {
      const much = Math.exp(tight * angle);
      return new THREE.Vector3(Math.cos(angle) * much * (1 + out), Math.sin(angle) * much * (1 + out), (steep + up) * much);
    };
    const sway = 0.03 * Math.sin(t * 0.31 + firstTurn);
    const eye = middleAt(0, 0.07 + 0.015 * Math.sin(t * 0.43), sway);
    const inward = middleAt(-shape.far, 0, 0.02).sub(eye).normalize();
    const lean = 0.1 * Math.sin(t * 0.17 + firstTurn);
    const right = new THREE.Vector3().crossVectors(inward, Z).normalize().applyAxisAngle(inward, lean);
    const above = new THREE.Vector3().crossVectors(right, inward);
    const look = inward.clone().addScaledVector(right, Math.tan(shape.turn + 0.04 * Math.sin(t * 0.19))).addScaledVector(above, Math.tan(shape.lift + 0.03 * Math.sin(t * 0.23))).normalize();
    const lens = shape.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), look, above);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    // The light goes before the eye, just behind the bend
    uniforms.sun.value.copy(middleAt(-1.02 - 0.08 * Math.sin(t * 0.37), 0.12, 0));

    // The plate swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const [sideways, upward, ahead] = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(-e[8], -e[9], -e[10])];
      const away = 0.12;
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
  return {draw, facts: () => ({turns: rounded(wayAt(song.seconds) / 2 / Math.PI), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from, to}) => [kind, rounded(from), rounded(to)]),
                              shapes: shapeList.map(({t}) => rounded(t))})};
}
