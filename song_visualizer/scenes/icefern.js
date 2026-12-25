// One flight without a cut over a frozen lake through a wood of snow crystals, for any song: every branch of a crystal carries smaller branches, each a
// whole branch again, of clear ice, with blue and orange flames that climb inside them. The wood grows ahead of the eye on the kicks, and all of it
// stands again in the mirror of the lake. A paper bird leads the way. The way bends round rings of 64 needles of ice that play the song. In the
// loudest stretches, in an order picked by chance: one crystal grows from a grain until it is as wide as the sky and the eye flies on beneath it, fire
// takes the whole wood, or the eye rolls over and rushes on with the lake above it. At the end one crystal is left on the still lake, a last blue
// flame in it, and the name under the ice.
import * as THREE from "three";
import {buildWood} from "../kit/icefern-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 12;
const LOOK_BEATS = 24;            // from one way of looking to the next
const TWIST = 0.32;
const STRAIGHT = 19;              // as in the shader: so far from a ring or a giant crystal the way bends again
const HALL_APART_S = 20;
// turn: aside, lift: up, high: over the lake. Each is grown into over its whole time
const LOOKS = [{turn: 0, lift: 0.1, high: 0.75, lens: 0.72}, {turn: 0.42, lift: 0.12, high: 0.6, lens: 0.78}, {turn: 0.05, lift: 0.16, high: 0.24, lens: 0.86}, {turn: -0.42, lift: 0.08, high: 0.9, lens: 0.75},
               {turn: 0.15, lift: 0.36, high: 0.5, lens: 0.88}, {turn: -0.1, lift: -0.1, high: 2.2, lens: 0.75}];
const EVENT_ORDERS = [["crystal", "roll", "burn"], ["roll", "burn", "crystal"], ["burn", "crystal", "roll"], ["crystal", "burn", "roll"], ["roll", "crystal", "burn"], ["burn", "roll", "crystal"]];
// the sky low, the sky high, the ice, the cold flame, the warm flame, the sun, the northern lights
const HOURS = [
  [[0.75, 0.32, 0.2], [0.05, 0.1, 0.3], [0.6, 0.85, 1], [0.08, 0.45, 1], [1, 0.36, 0.05], [1, 0.62, 0.32], [0.08, 0.55, 0.42]],
  [[0.12, 0.34, 0.5], [0.03, 0.06, 0.22], [0.55, 0.92, 1], [0.1, 0.7, 1], [1, 0.45, 0.1], [0.75, 0.88, 1], [0.12, 0.75, 0.4]],
  [[0.72, 0.24, 0.42], [0.14, 0.06, 0.32], [0.85, 0.8, 1], [0.35, 0.3, 1], [1, 0.3, 0.12], [1, 0.6, 0.62], [0.5, 0.2, 0.7]],
  [[0.8, 0.36, 0.1], [0.04, 0.2, 0.34], [0.55, 0.88, 0.95], [0.05, 0.6, 0.95], [1, 0.3, 0.03], [1, 0.66, 0.34], [0.12, 0.5, 0.6]],
  [[0.16, 0.42, 0.42], [0.04, 0.1, 0.2], [0.65, 1, 0.9], [0.1, 0.85, 0.75], [1, 0.38, 0.08], [0.8, 1, 0.9], [0.7, 0.25, 0.5]],
];

export function buildIcefern({renderer, song, random, study = ""}) {
  const wood = buildWood(renderer);
  const {uniforms, isTall} = wood;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstLook = Math.floor(random() * LOOKS.length);
  set("bendOn", 1);
  set("twist", TWIST);
  set("dive", 0);
  set("diveScale", 1);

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
  // The halls: the giant crystal, and rings of needles as far from it and from each other as the way needs to bend back
  const hallList = eventList.filter(({kind}) => kind === "crystal").map(({from, to}) => ({from, to, kind: "crystal", at: to - 1}));
  for (const {t} of pulseList.filter((_, number) => number % 8 === 0)) {
    const [from, to] = [t, snapTo(t + 12)];
    const isFree = eventList.every((event) => from > event.to + 1 || to < event.from - 1) && hallList.every((hall) => Math.abs(hall.at - (from + to) / 2) > HALL_APART_S);
    if (from > entryAt + 4 && to < endFrom - HALL_APART_S * 0.7 && isFree) hallList.push({from, to, kind: "ring", at: (from + to) / 2, side: hallList.length % 2 ? 1 : -1});
  }
  hallList.sort((one, two) => one.at - two.at);

  // 2. The flight: slow where the song is quiet, fast where it is loud, a push on every kick. It comes to rest only at the end
  const wayList = [2];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    let speed = 0.9 + smooth(0.2, 0.8, clamp(song.read(song.intensity, t))) * 2.0;
    if (t < entryAt) speed = 0.8;
    for (const {kind, from, to} of [...eventList, ...hallList.filter((hall) => hall.kind === "ring")]) {
      speed = mix(speed, {burn: 3.4, roll: 4.6, crystal: 2.0, ring: 1.35}[kind], smooth(from - 0.5, from + 1.5, t) * smooth(to + 0.5, to - 1.5, t));
    }
    speed *= smooth(endFrom + 4, endFrom - 0.5, t);
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt && kick.t < endFrom) pushed += kick.s * 0.14 * (1 - Math.exp(-(t - kick.t) * 9));
    }
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };
  for (const hall of hallList) hall.z = wayAt(hall.at);
  hallList.push({kind: "end", z: wayAt(song.seconds) + 4.2});

  // 3. The ways of looking, each grown out of the one before it
  const lookList = [{t: 0, ...LOOKS[2]}, {t: entryAt, ...LOOKS[firstLook]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + LOOK_BEATS; pulseList[number]?.t < endFrom - 8; number += LOOK_BEATS) {
    lookList.push({t: pulseList[number].t, ...LOOKS[(firstLook + lookList.length - 1) % LOOKS.length]});
  }
  lookList.push({t: endFrom, ...LOOKS[0]}, {t: song.seconds + 2, ...LOOKS[0]});
  const lookAt = (t) => {
    const place = clamp(lookList.findLastIndex((item) => item.t <= t), 0, lookList.length - 2);
    const [one, two] = [lookList[place], lookList[place + 1]];
    const share = smooth(one.t, two.t, t);
    return Object.fromEntries(["turn", "lift", "high", "lens"].map((name) => [name, mix(one[name], two[name], share)]));
  };

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const up = new THREE.Vector3();
  const wayX = (z, ringZ) => smooth(9, STRAIGHT, Math.abs(z - ringZ)) * (Math.sin(z * 0.16) * 1.5 + Math.sin(z * 0.071 + 1) * 1.8);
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
    const share = event ? (t - event.from) / (event.to - event.from) : 0;
    const smoothed = (place) => (song.bandAt(t, place) + song.bandAt(t - 0.05, place) + song.bandAt(t - 0.11, place)) / 3;
    const [bass, mid, high] = [0.08, 0.45, 0.85].map(smoothed);
    set("time", t);
    set("bass", bass);
    set("mid", mid);
    set("high", high);
    set("beat", beat);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = (song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2;

    // The hour of the part, fading from the one before; the sun wanders with it
    const fresh = part ? smooth(0, 2, t - song.parts[part].t) : 1;
    const [hour, before] = [part, Math.max(0, part - 1)].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));
    const sunTurn = 0.55 + 0.35 * Math.sin(t * 0.09 + firstHour);
    uniforms.sun.value.set(Math.sin(sunTurn), 0.2 + 0.06 * Math.sin(t * 0.07), Math.cos(sunTurn)).normalize();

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
    const rolling = event?.kind === "roll" ? smooth(0, 0.15, share) * smooth(1, 0.85, share) : 0;
    set("burn", event?.kind === "burn" ? smooth(0, 0.18, share) * smooth(1, 0.86, share) : 0);
    set("fire", mix(mix(0.35, 1, woken), 0.35, asleep) * (1 + 0.5 * blaze) + 0.5 * rolling);
    set("front", mix(8, 15 + 9 * smooth(0.2, 0.7, clamp(song.read(song.intensity, t))), woken) + 2.4 * beat + (t < entryAt ? -5 * smooth(entryAt * 0.6, 0, t) : 0));
    set("lights", 0.25 + 0.9 * mid + 0.4 * blaze + 0.6 * rolling);
    set("snow", 0.8);
    set("wake", smooth(song.seconds, song.seconds - 1.4, t) * smooth(-0.6, 1, t));

    // The hall the way leads to. The next one takes over when the last one is out of sight behind the eye and the next one not grown yet
    const z = wayAt(t);
    const hall = hallList.find((item) => item.z + STRAIGHT > z) ?? hallList.at(-1);
    const past = z - hall.z;
    const look = lookAt(t);
    let {turn, lift, high: height, lens} = look;
    let aside = 0;
    set("eyeZ", z);
    set("ringZ", hall.z);
    set("clearing", hall.kind === "ring" ? 7 : 9);
    set("ringOn", hall.kind === "ring" ? smooth(-19, -9, past) : 0);
    set("nameZ", hall.kind === "end" ? hall.z - 1.6 : 0);
    if (hall.kind === "ring") {
      // The way bends round the needles, a crystal stands in their middle, and the eye looks at it until it is beside it
      aside = hall.side * 3.9 * Math.exp(-Math.pow(past / 4.5, 2));
      const seen = smooth(-12, -6, past) * smooth(2.8, -1.2, past);
      turn = mix(turn, clamp(Math.atan2(-aside, Math.max(-past, 0.01)), -1.1, 1.1), seen);
      const near = smooth(-10, -5, past) * smooth(9, 4, past);
      height = mix(height, 1.45, near);
      lift = mix(lift, 0, near);
      set("giant", 1.45 * smooth(-19, -10, past) * (1 + 0.04 * beat) + 0.001);
      set("giantHigh", 1.5);
      set("giantTurn", t * 0.35);
    } else if (hall.kind === "crystal") {
      // From a grain to as wide as the sky: it shoots with every beat, and rises so that the eye passes beneath its lowest branch
      const first = pulseList.findIndex((pulse) => pulse.t >= hall.from - 0.02);
      const beats = pulseList.filter((pulse) => pulse.t >= hall.from - 0.02 && pulse.t < mix(hall.from, hall.at, 0.6)).length;
      const grown = t < hall.from ? 0 : clamp((beatNumber - first + 1 - Math.exp(-(t - pulseList[beatNumber].t) * 6)) / Math.max(1, beats));
      const wide = 0.12 * Math.pow(78, Math.pow(grown, 0.6)) * smooth(hall.from - 0.6, hall.from, t);
      set("giant", wide);
      set("giantHigh", 1.0 + wide * 1.04);
      set("giantTurn", 0.2 * Math.sin(t * 0.3));
      const near = smooth(hall.from - 1.5, hall.from + 1.5, t) * smooth(6, 0, past);
      height = mix(height, 0.5, near);
      turn = mix(turn, 0, near);
      lens = mix(lens, 0.98, near);
      lift = mix(lift, clamp(Math.atan2(0.6 + wide * 1.04, Math.max(-past, 0.01)) * 0.85, 0, 0.9) * smooth(0.5, -3.5, past) + 0.06, near);
    } else {
      set("giant", 1.05);
      set("giantHigh", 1);
      set("giantTurn", 0.35 + 0.05 * t);
    }

    // The camera
    const middle = wayX(z, hall.z);
    eye.set(middle + aside, mix(height + 0.1 * Math.sin(t * 0.5), 1.25, asleep), z);
    turn += 0.06 * Math.sin(t * 0.37) + Math.atan(wayX(z + 1, hall.z) - middle) * 0.7;
    lift += 0.03 * Math.sin(t * 0.29);
    goal.set(eye.x + Math.sin(turn) * Math.cos(lift), eye.y + Math.sin(lift), z + Math.cos(turn) * Math.cos(lift));
    if (hall.kind === "end") goal.sub(eye).lerp(new THREE.Vector3(0, isTall ? 0.75 : 0.62, hall.z).sub(eye).normalize(), smooth(endFrom - 1, endFrom + 3, t)).add(eye);
    // Once over: the wood stands on its head and rights itself again
    const roll = 0.05 * Math.sin(t * 0.3) + (event?.kind === "roll" ? Math.PI * 2 * smooth(0.04, 0.96, share) : 0);
    set("lens", mix(lens, 0.95, rolling) * (isTall ? 1.45 : 1));
    uniforms.turn.value.set(...turnTo(eye, goal, roll));
    uniforms.eye.value.copy(eye);

    // The paper bird flies ahead of the eye
    const ahead = goal.clone().sub(eye).normalize();
    const right = ahead.clone().cross(up).normalize();
    const above = right.clone().cross(ahead);
    const swing = Math.sin(t * 0.7) * 0.18;
    uniforms.bird.value.copy(eye).addScaledVector(ahead, 1.5).addScaledVector(right, (isTall ? 0.16 : 0.42) + swing).addScaledVector(above, -0.12 + 0.09 * Math.sin(t * 1.1) + 0.03 * beat);
    uniforms.bird.value.y = Math.max(uniforms.bird.value.y, 0.16);
    set("birdWide", study === "still" ? 0 : 0.085);
    set("flap", 0.75 * Math.sin(t * 9 + Math.sin(t * 0.8) * 2) + 0.15);
    const flight = ahead.clone().addScaledVector(right, 0.5 * Math.cos(t * 0.7) - 0.25);
    const [a, , c, d, , f, g, , i] = turnTo(new THREE.Vector3(), flight, -0.4 * Math.cos(t * 0.7));
    const forward = new THREE.Vector3(c, f, i);
    const beside = new THREE.Vector3(a, d, g);
    const over = forward.clone().cross(beside);
    if (over.y < 0) over.negate();
    uniforms.birdTurn.value.set(beside.x, beside.y, beside.z, over.x, over.y, over.z, forward.x, forward.y, forward.z);
    wood.render(t, beat * 0.12);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, facts: () => ({way: round(wayAt(song.seconds)), entry: round(entryAt), end: round(endFrom), events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]),
                              halls: hallList.map(({kind, at = song.seconds, z}) => [kind, round(at), round(z)]), looks: lookList.map(({t}) => round(t))})};
}
