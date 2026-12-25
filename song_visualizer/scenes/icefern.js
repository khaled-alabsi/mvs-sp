// A flight over a frozen lake through a wood of snow crystals, for any song: every branch of a crystal carries smaller branches, each a whole branch
// again, of clear ice, with blue and orange flames that climb inside them. The wood grows ahead of the eye on the kicks, and all of it stands again in
// the mirror of the lake. A paper bird leads the way. In some parts the eye circles a ring of 64 needles of ice that play the song. In the
// loudest stretches, in an order picked by chance: one crystal grows from a grain until it is as wide as the sky, fire takes the whole wood, or the eye falls
// without end into one branch, in which the same branch stands again. At the end one crystal is left on the still lake, a last blue flame in it.
import * as THREE from "three";
import {FERN} from "../kit/icefern-forms.js";
import {buildWood} from "../kit/icefern-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 12;
const VIEW_BEATS = 16;
const TWIST = 0.32;
const RING_AHEAD = 9;
const FALLS = 3;                  // how many branches the eye stands inside of at least, while it falls
const FALL_BEATS = 4;             // from one branch to the same branch inside it
const VIEW_ORDER = ["ahead", "left", "low", "back", "right", "up", "high"];
const VIEWS = {ahead: {turn: 0, lift: 0.1, high: 0.75, lens: 0.72}, left: {turn: 0.8, lift: 0.12, high: 0.7, lens: 0.75}, low: {turn: 0.12, lift: 0.17, high: 0.2, lens: 0.85},
               back: {turn: Math.PI, lift: 0.12, high: 0.9, lens: 0.75}, right: {turn: -0.75, lift: 0.1, high: 0.8, lens: 0.75}, up: {turn: 0.25, lift: 0.62, high: 0.5, lens: 0.85},
               high: {turn: -0.1, lift: -0.16, high: 2.7, lens: 0.75}};
const EVENT_ORDERS = [["crystal", "fall", "burn"], ["fall", "burn", "crystal"], ["burn", "crystal", "fall"], ["crystal", "burn", "fall"], ["fall", "crystal", "burn"], ["burn", "fall", "crystal"]];
// the sky low, the sky high, the ice, the cold flame, the warm flame, the sun, the northern lights
const HOURS = [
  [[0.75, 0.32, 0.2], [0.05, 0.1, 0.3], [0.6, 0.85, 1], [0.08, 0.45, 1], [1, 0.36, 0.05], [1, 0.62, 0.32], [0.08, 0.55, 0.42]],
  [[0.12, 0.34, 0.5], [0.03, 0.06, 0.22], [0.55, 0.92, 1], [0.1, 0.7, 1], [1, 0.45, 0.1], [0.75, 0.88, 1], [0.12, 0.75, 0.4]],
  [[0.72, 0.24, 0.42], [0.14, 0.06, 0.32], [0.85, 0.8, 1], [0.35, 0.3, 1], [1, 0.3, 0.12], [1, 0.6, 0.62], [0.5, 0.2, 0.7]],
  [[0.8, 0.36, 0.1], [0.04, 0.2, 0.34], [0.55, 0.88, 0.95], [0.05, 0.6, 0.95], [1, 0.3, 0.03], [1, 0.66, 0.34], [0.12, 0.5, 0.6]],
  [[0.16, 0.42, 0.42], [0.04, 0.1, 0.2], [0.65, 1, 0.9], [0.1, 0.85, 0.75], [1, 0.38, 0.08], [0.8, 1, 0.9], [0.7, 0.25, 0.5]],
];

// The move from a branch to the third of its own side branches: where it turns about, how far, how much smaller it gets
function buildFall() {
  const base = 2 * FERN.step;
  const ratio = FERN.ratio * (1.06 - base);
  const turned = new THREE.Matrix4().makeRotationX(TWIST).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 3));
  // The place that stays where it is: turned * (p - base) / ratio = p
  const e = turned.elements;
  const lines = new THREE.Matrix3().set(e[0] - ratio, e[4], e[8], e[1], e[5] - ratio, e[9], e[2], e[6], e[10] - ratio);
  const still = new THREE.Vector3(base, 0, 0).applyMatrix4(turned).applyMatrix3(lines.invert());
  const back = new THREE.Quaternion().setFromRotationMatrix(turned).invert();
  const half = Math.acos(clamp(back.w, -1, 1));
  const axis = new THREE.Vector3(back.x, back.y, back.z).normalize();
  return {still, ratio, turnBy: (much) => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationAxis(axis, 2 * half * much))};
}

export function buildIcefern({renderer, song, random, study = ""}) {
  const wood = buildWood(renderer);
  const {uniforms, isTall} = wood;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const fall = buildFall();
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstView = Math.floor(random() * VIEW_ORDER.length);
  set("bendOn", 1);
  set("twist", TWIST);
  uniforms.diveAt.value.copy(fall.still);

  // 1. The parts of the song: the way in, the end, the events in the loudest stretches
  const endOf = (place) => song.parts[place + 1]?.t ?? song.seconds;
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 3 && part.level > most * 0.6)?.t ?? 10);
  const last = song.parts.findLastIndex((part) => part.level > most * 0.62);
  const endFrom = clamp(endOf(last), song.seconds - 14, song.seconds - 6.5);
  const eventList = [];
  for (const share of [0.88, 0.75, 0.6]) {
    for (const span of song.findExtremeSpans(share)) {
      const from = snapTo(Math.max(span.from, entryAt + 8));
      const to = snapTo(Math.min(span.to, from + EVENT_S, endFrom - 1));
      if (eventList.length < 3 && to - from > 8 && eventList.every((event) => from > event.to + 9 || to < event.from - 9)) eventList.push({from, to});
    }
  }
  eventList.sort((one, two) => one.from - two.from).forEach((event, place) => { event.kind = eventOrder[place]; });
  // The needles play in every third part, at most twelve seconds
  const ringList = song.parts.map((part, place) => ({from: snapTo(part.t), to: snapTo(Math.min(endOf(place), part.t + 12)), place}))
    .filter(({from, to, place}) => place % 3 === 2 && from > entryAt + 4 && to - from > 4 && to < endFrom - 1 && eventList.every((event) => from > event.to || to < event.from));
  const hallList = [...ringList.map(({from, to}) => ({from, to, kind: "ring"})), ...eventList.filter(({kind}) => kind === "crystal")].sort((one, two) => one.from - two.from);

  // 2. The flight: slow where the song is quiet, fast where it is loud, a push on every kick. It stands still in a hall and goes on behind it
  const wayList = [2];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    let speed = 0.7 + smooth(0.2, 0.8, clamp(song.read(song.intensity, t))) * 2.1;
    if (t < entryAt) speed = 0.7;
    if (eventList.some((item) => item.kind === "burn" && t >= item.from && t < item.to)) speed = 3.4;
    if (hallList.some((item) => t >= item.from && t < item.to)) speed = 0;
    speed *= smooth(endFrom + 4, endFrom - 0.5, t);
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt && kick.t < endFrom && !hallList.some((hall) => kick.t >= hall.from - 0.5 && kick.t < hall.to)) pushed += kick.s * 0.16 * (1 - Math.exp(-(t - kick.t) * 9));
    }
    for (const hall of hallList) if (t >= hall.to) pushed += RING_AHEAD * 2;
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };
  for (const hall of hallList) hall.z = wayAt(hall.from) + RING_AHEAD;
  const lastZ = wayAt(song.seconds) + 4.2;

  // 3. The views, a new one every sixteen beats and at the start of a part
  const viewList = [];
  pulseList.filter((_, number) => number % VIEW_BEATS === 0).forEach(({t}) => {
    if (t < entryAt + 2 || t > endFrom - 3) return;
    if ([...eventList, ...hallList].some(({from, to}) => t + 3 > from && t < to + 2)) return;
    viewList.push({t, name: VIEW_ORDER[(firstView + viewList.length) % VIEW_ORDER.length]});
  });
  viewList.push({t: 0, name: "low"}, {t: snapTo(entryAt * 0.5), name: "up"}, {t: entryAt, name: "ahead"}, {t: snapTo(endFrom), name: "ahead"});
  for (const {from, to, kind} of eventList) {
    viewList.push({t: from, name: "ahead"}, {t: to, name: "high"});
    if (kind === "burn") viewList.push({t: snapTo(mix(from, to, 0.33)), name: "left"}, {t: snapTo(mix(from, to, 0.66)), name: "back"});
  }
  for (const {to} of hallList) viewList.push({t: to, name: "ahead"});
  viewList.sort((one, two) => one.t - two.t);

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const up = new THREE.Vector3();
  const wayX = (z) => Math.sin(z * 0.16) * 1.5 + Math.sin(z * 0.071 + 1) * 1.8;
  function turnTo(from, to, roll) {
    up.set(Math.sin(roll), Math.cos(roll), 0);
    matrix.lookAt(from, to, up);
    const e = matrix.elements;
    return [e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]];
  }

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beat = pulseList[beatNumber].s * Math.exp(-Math.max(0, t - pulseList[beatNumber].t) * 5.5);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const hall = hallList.find((item) => t >= item.from && t < item.to);
    const shareOf = (item) => (item ? (t - item.from) / (item.to - item.from) : 0);
    const share = shareOf(event ?? hall);
    const smoothed = (place) => (song.bandAt(t, place) + song.bandAt(t - 0.05, place) + song.bandAt(t - 0.11, place)) / 3;
    const [bass, mid, high] = [0.08, 0.45, 0.85].map(smoothed);
    set("time", t);
    set("bass", bass);
    set("mid", mid);
    set("high", high);
    set("beat", beat);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = (song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2;

    // The hour of the part, fading from the one before
    const fresh = smooth(0, 1.2, t - song.parts[part].t);
    const [hour, before] = [part, Math.max(0, part - 1)].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));
    const sunTurn = 0.55 + 0.35 * Math.sin(part * 2.1);
    uniforms.sun.value.set(Math.sin(sunTurn), 0.2 + 0.06 * Math.sin(part * 1.3), Math.cos(sunTurn)).normalize();

    // The kicks: a front of fire that runs out in every branch, and the wood that shoots up ahead
    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    const asleep = smooth(endFrom, endFrom + 3, t);
    const woken = smooth(entryAt * 0.3, entryAt + 0.2, t);
    set("waveOn", kick && t < endFrom + 1 ? kick.s * woken * Math.exp(-since * 2.2) : 0);
    set("waveAt", since * 2.2);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.flatMap(({from, to}) => [from, to])]) if (t >= at && t < at + 3) blaze += 1.3 * Math.exp(-(t - at) * 2);
    set("blaze", blaze);
    const burn = event?.kind === "burn" ? smooth(0, 0.18, share) * smooth(1, 0.94, share) : 0;
    set("burn", burn);
    set("fire", mix(mix(0.35, 1, woken), 0.35, asleep) * (1 + 0.5 * blaze));
    set("front", mix(8, 15 + 9 * smooth(0.2, 0.7, clamp(song.read(song.intensity, t))), woken) + 2.4 * beat + (t < entryAt ? -5 * smooth(entryAt * 0.6, 0, t) : 0));
    set("lights", 0.25 + 0.9 * mid + 0.4 * blaze);
    set("snow", 0.8);
    set("wake", smooth(song.seconds, song.seconds - 1.4, t) * smooth(-0.6, 1, t));

    // The camera
    const view = viewList.findLast((item) => item.t <= t) ?? viewList[0];
    const chosen = VIEWS[view.name];
    const z = wayAt(t);
    const slow = t - view.t;
    let roll = 0.05 * Math.sin(t * 0.3);
    let lens = chosen.lens;
    set("eyeZ", z);
    eye.set(wayX(z), mix(chosen.high + 0.1 * Math.sin(t * 0.5), 0.75, asleep), z);
    const turn = chosen.turn * (chosen.turn === Math.PI ? 1 : 1 - 0.2 * smooth(0, 7, slow)) + 0.06 * Math.sin(t * 0.37) + Math.atan(wayX(z + 1) - wayX(z)) * 0.7;
    const lift = chosen.lift + 0.03 * Math.sin(t * 0.29);
    goal.set(eye.x + Math.sin(turn) * Math.cos(lift), eye.y + Math.sin(lift), z + Math.cos(turn) * Math.cos(lift));
    set("ringOn", 0);
    set("ringZ", -999);
    set("clearing", 0);
    set("giant", 0);
    set("giantHigh", 0);
    set("giantTurn", 0);
    set("bendOn", 1);
    set("dive", 0);
    set("diveScale", 1);
    set("nameZ", 0);
    if (hall) {
      set("ringZ", hall.z);
      set("clearing", hall.kind === "ring" ? 5 : 9);
      set("front", 60);
      // The bend of the way would pull a crystal as wide as the sky out of shape
      set("bendOn", 0);
      const x = 0;
      if (hall.kind === "ring") {
        // Round the needles, a crystal stands in their middle
        const round = share * 1.9 - 0.9;
        const far = isTall ? 5.6 : 4.9;
        set("ringOn", smooth(0, 0.05, share) * smooth(1, 0.96, share));
        set("giant", 1.45 * (1 + 0.04 * beat));
        set("giantHigh", 1.5);
        set("giantTurn", t * 0.35);
        eye.set(x + Math.sin(round) * far, 1.1 + 0.7 * share, hall.z - Math.cos(round) * far);
        goal.set(x, 1.15, hall.z);
        lens = 0.62;
      } else {
        // From a grain to as wide as the sky: it shoots with every beat
        const beats = pulseList.filter((pulse) => pulse.t >= hall.from - 0.02 && pulse.t < hall.to).length;
        const count = beatNumber - pulseList.findIndex((pulse) => pulse.t >= hall.from - 0.02);
        const grown = clamp((count + 1 - Math.exp(-(t - pulseList[beatNumber].t) * 6)) / Math.max(1, beats));
        const wide = 0.12 * Math.pow(50, Math.pow(grown, 0.7));
        set("giant", wide);
        set("giantHigh", 1.3 + wide * 0.35);
        set("giantTurn", 0.25 * Math.sin(t * 0.3));
        eye.set(x + 0.6 * Math.sin(t * 0.3), 0.55, hall.z - mix(2.2, 6.2, smooth(0.2, 1, grown)));
        goal.set(x, 1.3 + wide * 0.35, hall.z);
        lens = mix(0.6, 0.95, grown);
      }
    }
    if (event?.kind === "fall") {
      // Every four beats the eye is in a branch of the branch it was in, and all looks as before
      const first = pulseList.findIndex((pulse) => pulse.t >= event.from - 0.02);
      const next = pulseList[beatNumber + 1]?.t ?? t + 1;
      const inBeat = clamp((t - pulseList[beatNumber].t) / (next - pulseList[beatNumber].t));
      const deep = (beatNumber - first + mix(inBeat, 1 - Math.pow(1 - inBeat, 3), 0.45)) / FALL_BEATS;
      const much = FALLS + (((deep % 1) + 1) % 1);
      set("dive", 1);
      set("diveScale", Math.pow(fall.ratio, much));
      uniforms.diveTurn.value.copy(fall.turnBy(much));
      const {still} = fall;
      eye.set(still.x + 0.55, still.y - 0.5, still.z + 1.1);
      set("fire", 1.5);
      goal.set(still.x + 0.05, still.y + 0.03, still.z);
      roll = 0.5 + 0.1 * Math.sin(t * 0.4);
      lens = 0.8;
      set("snow", 0);
    }
    if (t > endFrom - 5 && !hall && !event) {
      set("ringZ", lastZ);
      set("clearing", 9 * smooth(endFrom - 5, endFrom - 4.9, t));
      set("giant", 1.05);
      set("giantHigh", 1.0);
      set("giantTurn", 0.35 + 0.05 * t);
      set("nameZ", lastZ - 1.6);
      goal.lerp(new THREE.Vector3(wayX(lastZ), isTall ? 0.75 : 0.62, lastZ), smooth(endFrom - 0.5, endFrom + 3, t));
      eye.y = mix(eye.y, 1.25, asleep);
    }
    set("lens", lens * (isTall ? 1.45 : 1));
    uniforms.turn.value.set(...turnTo(eye, goal, roll));
    uniforms.eye.value.copy(eye);

    // The paper bird flies ahead of the eye
    const ahead = goal.clone().sub(eye).normalize();
    const right = ahead.clone().cross(up).normalize();
    const above = right.clone().cross(ahead);
    const swing = Math.sin(t * 0.7) * 0.18;
    uniforms.bird.value.copy(eye).addScaledVector(ahead, 1.5).addScaledVector(right, (isTall ? 0.16 : 0.42) + swing).addScaledVector(above, -0.12 + 0.09 * Math.sin(t * 1.1) + 0.03 * beat);
    if (!event || event.kind !== "fall") uniforms.bird.value.y = Math.max(uniforms.bird.value.y, 0.16);
    set("birdWide", study === "still" ? 0 : 0.085);
    set("flap", 0.75 * Math.sin(t * 9 + Math.sin(t * 0.8) * 2) + 0.15);
    const flight = ahead.clone().addScaledVector(right, 0.5 * Math.cos(t * 0.7) - 0.25);
    const [a, , c, d, , f, g, , i] = turnTo(new THREE.Vector3(), flight, -0.4 * Math.cos(t * 0.7));
    const forward = new THREE.Vector3(c, f, i), aside = new THREE.Vector3(a, d, g), over = forward.clone().cross(aside).multiplyScalar(1);
    if (over.y < 0) over.negate();
    uniforms.birdTurn.value.set(aside.x, aside.y, aside.z, over.x, over.y, over.z, forward.x, forward.y, forward.z);
    wood.render(t, beat * 0.12);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, facts: () => ({way: round(wayAt(song.seconds)), entry: round(entryAt), end: round(endFrom), events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]),
                              rings: ringList.map(({from, to}) => [round(from), round(to)]), views: viewList.map(({t, name}) => `${round(t)} ${name}`).join(", ")})};
}
