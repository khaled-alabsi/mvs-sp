// One flight without a cut through wheel after wheel, for any song, in a space that is curved so that it holds more and more room ahead: behind each wheel lies a
// room with eleven more. The way runs straight through the middles of the wheels and never ends. All wheels turn, the inner ones against the outer ones, on each kick a
// little faster. In the loudest stretches, in an order picked by chance: the wheels race and their lamps become streaks, the rims part into echoes, or everything
// that was hard waves like water. At the end one small plate floats by, the only place with the name.
import * as THREE from "three";
import {buildWheels} from "../kit/gearwheel-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the wheels to the next
const ROOM = 0.8084608;           // from the middle of a room to its side
const LINE = [0, 0.525731, 0.850651];      // the way: through the middles of two opposite sides
// outer, inner: how wide the two wheels are; rim, hub: how thick; lobes: how knotted; wavy: how they wave; strut: the edges; blade: the vanes, -1 none, 1 closed;
// sideways, lift, lens: how the eye looks
const SHAPES = [
  {outer: 0.5, inner: 0.31, rim: 0.06, hub: 0.035, lobes: 0.6, wavy: 0.015, strut: 0.045, blade: -0.3, sideways: 0.16, lift: 0.1, lens: 1.15},
  {outer: 0.43, inner: 0.26, rim: 0.045, hub: 0.05, lobes: 1, wavy: 0.05, strut: 0.075, blade: -1.1, sideways: -0.24, lift: 0.14, lens: 1.3},
  {outer: 0.56, inner: 0.24, rim: 0.04, hub: 0.022, lobes: 0.3, wavy: 0.03, strut: 0.03, blade: 0.35, sideways: 0.28, lift: -0.12, lens: 1.05},
  {outer: 0.47, inner: 0.36, rim: 0.085, hub: 0.03, lobes: 1.3, wavy: 0.02, strut: 0.06, blade: 0, sideways: -0.12, lift: -0.18, lens: 1.4},
  {outer: 0.52, inner: 0.28, rim: 0.03, hub: 0.065, lobes: 0.8, wavy: 0.07, strut: 0.02, blade: -0.6, sideways: 0.3, lift: 0.06, lens: 1.2},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["race", "echoes", "waves"], ["waves", "race", "echoes"], ["echoes", "waves", "race"], ["race", "waves", "echoes"], ["waves", "echoes", "race"], ["echoes", "race", "waves"]];
// the night, the light at the end, the strong light, the lamps
const HOURS = [
  [[0.03, 0.004, 0.05], [1, 0.55, 0.25], [0.75, 0.8, 1], [0.2, 0.9, 1]],
  [[0.002, 0.024, 0.04], [0.9, 0.35, 1], [1, 0.85, 0.65], [0.5, 1, 0.4]],
  [[0.045, 0.008, 0.008], [0.35, 0.85, 1], [1, 0.7, 0.75], [1, 0.75, 0.2]],
  [[0.006, 0.008, 0.055], [1, 0.4, 0.55], [0.7, 0.95, 1], [1, 0.45, 0.9]],
  [[0.004, 0.032, 0.02], [1, 0.85, 0.4], [0.85, 0.75, 1], [0.3, 0.6, 1]],
];

// Places and directions of the curved space are four numbers; these are the few sums they need
const added = (one, share, two, other) => one.map((value, place) => value * share + two[place] * other);
// Moves a place and one direction of it along that direction: a turn of the curved space
const moved = (at, along, far) => [added(at, Math.cosh(far), along, Math.sinh(far)), added(along, Math.cosh(far), at, Math.sinh(far))];

export function buildGearwheel({renderer, song, random}) {
  const space = buildWheels(renderer);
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
  const duringAt = (kind, t) => {
    const event = eventList.find((item) => item.kind === kind && t >= item.from && t < item.to);
    const share = event ? (t - event.from) / (event.to - event.from) : 0;
    return event ? smooth(0, 0.16, share) * smooth(1, 0.84, share) : 0;
  };

  // 2. The shapes of the wheels, each grown out of the one before it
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

  // 3. How far the eye has flown and the wheels have turned: neither ever stands still, and each kick pushes both on
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 7);
  }
  const [wayList, spinList] = [[0], [0]];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.2 + 0.8 * smooth(song.seconds + 1, endFrom, t);
    const race = duringAt("race", t);
    wayList.push(wayList.at(-1) + ((mix(0.16, 0.22 + 0.16 * loud, woken) * (1 + 0.35 * race) + 0.3 * pushList[step]) * slow) / STEPS);
    spinList.push(spinList.at(-1) + ((mix(0.12, 0.2 + 0.2 * loud, woken) * (1 + 3 * race) + 0.5 * pushList[step]) * slow) / STEPS);
  }
  const readAt = (list, t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(list[step], list[step + 1], clamp(at - step)); };

  const line = new THREE.Vector3(...LINE).normalize();
  const aside = new THREE.Vector3(1, 0, 0);
  const upward = new THREE.Vector3().crossVectors(aside, line);
  const matrix = new THREE.Matrix4();

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beat = pulseList[beatNumber].s * Math.exp(-Math.max(0, t - pulseList[beatNumber].t) * 5.5);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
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

    // The wheels
    const shape = shapeAt(t);
    const [race, echoes, waves] = ["race", "echoes", "waves"].map((kind) => duringAt(kind, t));
    uniforms.ring.value.set(shape.outer * (1 + 0.02 * beat * woken), shape.inner);
    uniforms.thick.value.set(shape.rim * (1 + 0.12 * beat * woken), shape.hub);
    set("spin", readAt(spinList, t) + firstTurn);
    set("lobes", shape.lobes);
    set("wavy", shape.wavy + 0.11 * waves);
    set("strut", shape.strut);
    set("blade", shape.blade + 0.15 * beat * woken);
    set("split", echoes);
    set("streak", race);

    // The shell of light of the last kick goes out from the eye
    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", 0.3 + since * 9);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.4) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from: begun}) => begun)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye: along the line through the middles of the wheels, where after four times ROOM all is the same again; a little beside it
    const far = readAt(wayList, t) % (4 * ROOM) - 2 * ROOM;
    let place = [0, 0, 0, 1];
    let ahead = [...line.toArray(), 0];
    [place, ahead] = moved(place, ahead, far);
    let right = [...aside.toArray(), 0];
    let above = [...upward.toArray(), 0];
    const end = added(place, 1, ahead, 1);
    [place, right] = moved(place, right, 0.045 * Math.sin(t * 0.31 + firstTurn));
    [place, above] = moved(place, above, 0.045 * Math.sin(t * 0.26));

    // Where it looks, as a turn of its three directions
    const lean = 0.5 * Math.sin(t * 0.11 + firstTurn);
    const up = new THREE.Vector3(Math.sin(lean), Math.cos(lean), 0);
    const look = new THREE.Vector3(Math.tan(shape.sideways + 0.05 * Math.sin(t * 0.19)), Math.tan(shape.lift + 0.04 * Math.sin(t * 0.23)), -1).normalize();
    const lens = shape.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), look, up);
    const e = matrix.elements;
    // A column of the turn is one direction of the picture, told in right, above and back
    const directionOf = (x, y, z) => added(added(right, x, above, y), 1, ahead, -z);
    const [sideways, upwards, onwards] = [directionOf(e[0], e[1], e[2]), directionOf(e[4], e[5], e[6]), directionOf(-e[8], -e[9], -e[10])];
    uniforms.eye.value.set(...place);
    uniforms.right_.value.set(...sideways);
    uniforms.above_.value.set(...upwards);
    uniforms.ahead_.value.set(...onwards);
    uniforms.endAt.value.set(...end);
    const sun = new THREE.Vector3(0.62 + 0.2 * Math.sin(t * 0.11), 0.7, 0.35).normalize();
    uniforms.sunAt.value.set(...added(place, 1, directionOf(sun.x, sun.y, sun.z), 1));

    // The plate swings into the picture once, at the end, close to the eye; it is told as the eye sees it: to the right, up, ahead
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const away = 0.1;
      const zoom = lens * away;
      const tilt = 0.12 * Math.sin(t * 1.1) * (1.4 - here);
      const swung = 0.3 * Math.sin(t * 0.7);
      set("tagWide", zoom * (isTall ? 0.24 : 0.25));
      uniforms.tagAt.value.set(zoom * (isTall ? 0 : 0.75), zoom * mix(-1.5, isTall ? -0.55 : -0.5, here), away);
      const [across, front, top] = [new THREE.Vector3(Math.cos(swung), 0, Math.sin(swung)), new THREE.Vector3(Math.sin(swung), 0, -Math.cos(swung)), new THREE.Vector3(0, 1, 0)];
      const [x, y] = [across.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(top, Math.sin(tilt)), top.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(across, -Math.sin(tilt))];
      uniforms.tagTurn.value.set(x.x, x.y, x.z, y.x, y.y, y.z, front.x, front.y, front.z);
    }
    space.render(t, beat * 0.1);
  }

  const rounded = (value) => +value.toFixed(2);
  return {draw, facts: () => ({wheels: rounded(readAt(wayList, song.seconds) / (2 * ROOM)), entry: rounded(entryAt), end: rounded(endFrom),
                              events: eventList.map(({kind, from: begun, to}) => [kind, rounded(begun), rounded(to)]), shapes: shapeList.map(({t}) => rounded(t)),
                              handovers: [2, 6, 10, 14].map((whole) => rounded(wayList.findIndex((value) => value >= whole * 4 * ROOM) / STEPS))})};
}
