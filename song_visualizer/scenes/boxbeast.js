// One flight without a cut or an end through a city that is a body, for any song: a Mandelbox of huge pierced shells of bone, copper and green stone
// that fold into each other, move on the bass and breathe. A paper lantern leads the way, and light runs along the folds on every kick. In some
// parts a spine of 64 ribs that play the song grows round the way. In the loudest stretches, in an order picked by chance: the whole city unfolds and
// folds itself anew, the walls open to a hall and the way bends round a folded heart that beats, or toothed jaws chew ahead and tear open right
// before the eye. At the end the city stands still, and only the lantern burns before a copper plate with the name.
import * as THREE from "three";
import {buildCity} from "../kit/boxbeast-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 12;
const LOOK_BEATS = 24;            // from one way of looking to the next
const CELL = 1.2;                 // half of a mirrored cell; it never changes, or the whole city would slide past the eye
const WANDER = 0.12;
const NAME_AHEAD = 0.95;
// turn: aside, lift: up. Each is grown into over its whole time
const LOOKS = [{turn: 0, lift: 0, lens: 0.82}, {turn: 0.42, lift: 0.1, lens: 0.86}, {turn: 0.05, lift: -0.12, lens: 0.94}, {turn: -0.42, lift: -0.05, lens: 0.84}, {turn: 0.15, lift: 0.36, lens: 0.9}];
const SPINE_LOOK = {turn: 0.2, lift: 0.14, lens: 0.95};
const EVENT_ORDERS = [["unfold", "heart", "jaws"], ["heart", "jaws", "unfold"], ["jaws", "unfold", "heart"], ["unfold", "jaws", "heart"], ["heart", "unfold", "jaws"], ["jaws", "heart", "unfold"]];
// The scale of the folds and where in the box the cell is cut out: each a city of its own
const POSTURES = [[2.8, 0.2, 0.2, 0.2], [2.8, 0.45, 0.35, 0.3], [2.62, 0.4, 0.4, 0.4], [2.8, 0.05, 0.4, 0.2], [2.95, 0.4, 0.35, 0.4], [2.72, 0.25, 0.1, 0.45], [2.85, 0.35, 0.2, 0.05]];
// bone, copper, deep stone, the burning folds, the haze, the strong light, the light from the other side
const HOURS = [
  [[0.9, 0.82, 0.68], [0.85, 0.32, 0.1], [0.02, 0.24, 0.2], [1, 0.42, 0.08], [0.05, 0.12, 0.17], [1, 0.84, 0.62], [0.12, 0.4, 0.55]],
  [[0.95, 0.75, 0.7], [0.7, 0.12, 0.28], [0.1, 0.06, 0.32], [1, 0.25, 0.5], [0.15, 0.05, 0.16], [1, 0.74, 0.7], [0.36, 0.2, 0.75]],
  [[0.82, 0.88, 0.76], [0.95, 0.6, 0.12], [0.03, 0.28, 0.1], [0.75, 1, 0.2], [0.04, 0.14, 0.08], [1, 0.95, 0.66], [0.1, 0.55, 0.4]],
  [[0.8, 0.86, 0.95], [0.9, 0.36, 0.16], [0.02, 0.1, 0.34], [0.2, 0.75, 1], [0.04, 0.09, 0.22], [0.92, 0.94, 1], [0.95, 0.42, 0.2]],
  [[0.98, 0.84, 0.6], [0.8, 0.14, 0.04], [0.28, 0.08, 0.04], [1, 0.6, 0.12], [0.2, 0.09, 0.03], [1, 0.8, 0.5], [0.12, 0.5, 0.5]],
];

export function buildBoxbeast({renderer, song, random, study = ""}) {
  const city = buildCity(renderer);
  const {uniforms, isTall} = city;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstPosture = Math.floor(random() * POSTURES.length);
  const firstLook = Math.floor(random() * LOOKS.length);
  uniforms.cell.value.set(CELL, CELL, CELL * 1.3);
  uniforms.wayFrom.value.set(CELL, CELL);
  set("wander", WANDER);

  // 1. The parts of the song: the way in, the end, the events in the loudest stretches
  const endOf = (place) => song.parts[place + 1]?.t ?? song.seconds;
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 5 && part.level > most * 0.6)?.t ?? 10);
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
  // The parts of middling loudness lie on the spine
  const isSpine = song.parts.map((part, place) => place > 0 && place % 3 === 1 && part.t < endFrom - 1);

  const spineList = song.parts.filter((_, place) => isSpine[place]).map((item) => ({from: item.t, to: endOf(song.parts.indexOf(item))}));
  const inEvent = (t) => Math.max(0, ...eventList.map(({from, to}) => smooth(from - 1.4, from, t) * smooth(to + 1.4, to, t)));
  const ribsAt = (t) => Math.max(0, ...spineList.map(({from, to}) => smooth(from - 0.4, from + 1.2, t) * smooth(to + 0.4, to - 1.2, t))) * (1 - inEvent(t));

  // 2. The flight: slow where the song is quiet, fast where it is loud, a push on every kick, slowest beside the heart. It never stands still before the end
  const heartEvent = eventList.find((event) => event.kind === "heart");
  const wayList = [2];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    let speed = 0.2 + smooth(0.2, 0.8, clamp(song.read(song.intensity, t))) * 0.48;
    if (t < entryAt) speed = 0.18;
    for (const {kind, from, to} of eventList) speed = mix(speed, {jaws: 1.35, unfold: 0.3, heart: 0.24}[kind], smooth(from - 0.5, from + 1.2, t) * smooth(to + 0.5, to - 1.2, t));
    speed *= smooth(endFrom + 3, endFrom - 0.5, t);
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt && kick.t < endFrom) pushed += kick.s * (heartEvent && kick.t > heartEvent.from && kick.t < heartEvent.to ? 0.01 : 0.045) * (1 - Math.exp(-(t - kick.t) * 9));
    }
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };
  const nameZ = wayAt(song.seconds) + NAME_AHEAD;
  const hallZ = heartEvent ? wayAt(heartEvent.to - 2) : -99;

  // 3. The ways of looking, each grown out of the one before it
  const lookList = [{t: 0, ...LOOKS[0]}, {t: entryAt, ...LOOKS[firstLook]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + LOOK_BEATS; pulseList[number]?.t < endFrom - 8; number += LOOK_BEATS) {
    lookList.push({t: pulseList[number].t, ...LOOKS[(firstLook + lookList.length - 1) % LOOKS.length]});
  }
  lookList.push({t: endFrom, ...LOOKS[0]}, {t: song.seconds + 2, ...LOOKS[0]});
  const mixLook = (one, two, share) => ({turn: mix(one.turn, two.turn, share), lift: mix(one.lift, two.lift, share), lens: mix(one.lens, two.lens, share)});
  const lookAt = (t) => {
    const place = clamp(lookList.findLastIndex((item) => item.t <= t), 0, lookList.length - 2);
    return mixLook(lookList[place], lookList[place + 1], smooth(lookList[place].t, lookList[place + 1].t, t));
  };

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const up = new THREE.Vector3();
  const middleAt = (z) => new THREE.Vector3(CELL + (Math.sin(z * 0.31) + 0.6 * Math.sin(z * 0.13)) * WANDER, CELL + (Math.cos(z * 0.23) + 0.6 * Math.sin(z * 0.17 + 1)) * WANDER, z);
  function point(roll) {
    up.set(Math.sin(roll), Math.cos(roll), 0);
    matrix.lookAt(eye, goal, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
  }

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const age = Math.max(0, t - pulseList[beatNumber].t);
    const beat = pulseList[beatNumber].s * Math.exp(-age * 5.5);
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

    // The hour of the part, fading from the one before
    const partAge = t - song.parts[part].t;
    const fresh = smooth(0, 1.2, partAge);
    const [hour, before] = [part, Math.max(0, part - 1)].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));

    // How the city is folded: a posture for each part, the change goes in one hard swing; the bass and the beat move it all the time
    const [now, old] = [part, Math.max(0, part - 1)].map((number) => POSTURES[(firstPosture + number) % POSTURES.length]);
    const swing = smooth(0, 0.9, partAge);
    const fold = now.map((value, i) => mix(old[i], value, swing));
    fold[0] += 0.02 * Math.sin(t * 0.4) + 0.02 * bass;
    fold[1] += 0.03 * Math.sin(t * 0.31) + 0.035 * bass;
    fold[2] += 0.03 * Math.sin(t * 0.23 + 2) + 0.03 * beat;
    fold[3] += 0.03 * mid;
    const ribs = ribsAt(t);
    const z = wayAt(t);
    const past = z - hallZ;
    let lens = 1;
    let shut = 0;
    // The hall opens before the eye and closes once the eye has left it
    const hall = heartEvent ? 1.55 * smooth(heartEvent.from - 1, heartEvent.from + 2, t) * smooth(3.4, 2, past) : 0;
    if (event?.kind === "unfold") {
      // On every second beat the whole city folds itself into its next posture, all its plates at once, and at the end it is back in its own
      const beats = beatNumber - pulseList.findIndex((pulse) => pulse.t >= event.from - 0.02);
      const jump = Math.floor(beats / 2);
      const isLast = share > 0.94;
      const moved = smooth(0, 0.42, age + (beats % 2 ? pulseList[beatNumber].t - pulseList[beatNumber - 1].t : 0));
      const own = [...fold];
      const postureOf = (number) => (number < 0 ? own : POSTURES[(firstPosture + part + number * 2 + 1) % POSTURES.length]);
      if (!isLast) postureOf(jump).forEach((value, i) => { fold[i] = mix(postureOf(jump - 1)[i], value, moved) + (i === 1 ? 0.05 : i === 3 ? 0.04 : 0) * beat; });
      else postureOf(jump).forEach((value, i) => { fold[i] = mix(value, own[i], smooth(0.94, 1, share)); });
      lens = mix(1, 1.2, smooth(0, 0.2, share) * smooth(1, 0.85, share));
    } else if (event?.kind === "jaws") {
      shut = smooth(0, 0.14, share) * smooth(1, 0.88, share);
      lens = mix(1, 1.12, shut);
    }
    uniforms.posture.value.set(fold[0], 1, 0.25, 0);
    uniforms.shift.value.set(fold[1], fold[2], fold[3]);
    set("ribsOn", ribs);
    set("shut", shut);
    set("hall", hall);
    set("hallZ", hallZ);
    set("wide", mix(mix(0.3, 0.62, ribs), 0.5, shut));

    // The light on the kicks: it starts at the eye and runs both ways along the folds
    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveOn", kick && kick.t > entryAt * 0.5 && t < endFrom + 1 ? kick.s * Math.exp(-since * 1.8) : 0);
    set("waveAt", 0.3 + since * 7);
    set("waveFrom", event?.kind === "heart" ? hallZ : wayAt(t - since));
    let blaze = 0;
    for (const at of [entryAt, ...eventList.flatMap(({from, to}) => [from, to])]) if (t >= at && t < at + 3) blaze += 1.3 * Math.exp(-(t - at) * 2);
    set("blaze", blaze);
    const woken = smooth(entryAt * 0.4, entryAt + 0.3, t);
    const asleep = smooth(endFrom, endFrom + 3.5, t);
    set("glowing", mix(mix(0.12, 1, woken), 0.18, asleep));
    set("lampLight", mix(mix(0.6, 1, woken) * (1 + 0.35 * beat + 0.4 * blaze), 0.4, asleep));
    set("lanternLight", 1 + 0.25 * beat);
    set("wake", smooth(song.seconds, song.seconds - 1.4, t) * smooth(-0.6, 1, t));

    // The camera
    const chosen = mixLook(mixLook(lookAt(t), SPINE_LOOK, ribs), LOOKS[0], shut);
    set("eyeZ", z);
    // In the hall the way bends round the heart, and the eye looks at it until it is beside it
    const near = hall > 0 ? Math.exp(-Math.pow(past / 1.15, 2)) : 0;
    const seen = hall > 0 ? smooth(heartEvent.from, heartEvent.from + 2.5, t) * smooth(1.0, -0.25, past) : 0;
    eye.copy(middleAt(z));
    eye.x += 1.08 * near;
    eye.y += 0.2 * near - 0.14 * ribs;
    const turn = chosen.turn + 0.07 * Math.sin(t * 0.37);
    const lift = chosen.lift + 0.05 * Math.sin(t * 0.29);
    const gaze = new THREE.Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift));
    gaze.lerp(middleAt(z + 1).sub(middleAt(z)).normalize(), 0.45);
    if (seen > 0) {
      const toHeart = middleAt(hallZ).sub(eye);
      toHeart.z = Math.max(toHeart.z, 0.3 * Math.abs(toHeart.x));
      gaze.normalize().lerp(toHeart.normalize(), seen);
    }
    goal.copy(eye).add(gaze.normalize());
    set("lens", mix(chosen.lens * lens, 0.95, seen) * (isTall ? 1.4 : 1));
    point(0.1 * Math.sin(t * 0.19));

    // The lantern and the strong lamp, both in the picture's own direction
    const ahead = goal.clone().sub(eye).normalize();
    const right = ahead.clone().cross(up).normalize();
    const above = right.clone().cross(ahead);
    const swung = 0.06 * Math.sin(t * 1.3);
    uniforms.lantern.value.copy(eye).addScaledVector(ahead, 0.85).addScaledVector(right, (isTall ? 0.12 : 0.27) + swung).addScaledVector(above, -0.13 + 0.03 * Math.sin(t * 0.9) + 0.02 * beat);
    set("lanternWide", 0.042);
    uniforms.lampAt.value.copy(eye).addScaledVector(ahead, mix(0.95, 0, seen)).addScaledVector(right, mix(-0.24, -0.6, seen)).addScaledVector(above, mix(0.2, 0.6, seen));
    set("nameZ", t > endFrom - 12 ? nameZ : 0);
    if (t > endFrom) uniforms.lantern.value.lerp(middleAt(nameZ).add(new THREE.Vector3(isTall ? 0.02 : -0.02, 0.21, -0.14)), smooth(endFrom, endFrom + 3, t));
    if (study === "near") set("lanternWide", 0);
    city.render(t, beat * 0.12);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, facts: () => ({way: round(wayAt(song.seconds)), entry: round(entryAt), end: round(endFrom), events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]),
                              spine: spineList.map(({from, to}) => [round(from), round(to)]), looks: lookList.map(({t}) => round(t))})};
}
