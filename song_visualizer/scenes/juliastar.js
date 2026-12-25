// One flight without a cut past dead stars that the song lights again, for any song: each star is a cut through a four dimensional fractal and turns in
// a direction no one can point at, so it flows through itself. Grey pumice with cracks becomes silk full of light on the beat. A brass arm holds a
// lens before the eye, and what lies behind it stands there larger. The way bends round great stars that stand alone: one wears a ring of 64 rays that
// play the song. In the loudest stretches, in an order picked by chance: a star bursts and its shells of light pass through the eye, one star runs
// through all its cuts, or a hundred small ones in a spiral light up row by row while the eye rolls through them. At the end one small star is left
// over a plate of brass with the name.
import * as THREE from "three";
import {CHOIR, ROW} from "../kit/juliastar-forms.js";
import {SHELLS} from "../kit/juliastar-glsl.js";
import {buildStars} from "../kit/juliastar-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 12;
const LOOK_BEATS = 24;            // from one way of looking to the next
const HALL_APART_S = 17;
const BEHIND = 5;                 // so far behind the eye a great star is out of sight, and the next one may take its place in the shader
// turn: aside, lift: up. Each is grown into over its whole time
const LOOKS = [{turn: 0, lift: 0, lens: 0.72}, {turn: 0.42, lift: 0.1, lens: 0.78}, {turn: 0.1, lift: -0.18, lens: 0.98}, {turn: -0.42, lift: -0.06, lens: 0.76}, {turn: 0.15, lift: 0.34, lens: 0.85}];
const EVENT_ORDERS = [["turn", "choir", "nova"], ["choir", "nova", "turn"], ["nova", "turn", "choir"], ["turn", "nova", "choir"], ["choir", "turn", "nova"], ["nova", "choir", "turn"]];
// two gases, the dust, three fires of the stars, the strong light
const HOURS = [
  [[0.02, 0.3, 0.36], [0.62, 0.14, 0.3], [0.2, 0.08, 0.12], [1, 0.48, 0.1], [0.15, 0.6, 1], [1, 0.2, 0.42], [1, 0.86, 0.66]],
  [[0.2, 0.08, 0.5], [0.75, 0.34, 0.08], [0.16, 0.06, 0.2], [0.2, 0.95, 0.75], [1, 0.32, 0.12], [0.75, 0.35, 1], [1, 0.8, 0.86]],
  [[0.04, 0.32, 0.18], [0.1, 0.22, 0.62], [0.04, 0.12, 0.18], [1, 0.72, 0.12], [1, 0.28, 0.4], [0.2, 0.85, 1], [0.9, 1, 0.86]],
  [[0.55, 0.12, 0.06], [0.42, 0.08, 0.42], [0.2, 0.05, 0.1], [0.25, 0.65, 1], [1, 0.62, 0.15], [0.45, 1, 0.6], [1, 0.76, 0.5]],
  [[0.04, 0.16, 0.5], [0.06, 0.45, 0.5], [0.06, 0.08, 0.24], [1, 0.3, 0.16], [1, 0.78, 0.3], [0.85, 0.3, 0.9], [0.84, 0.94, 1]],
];

export function buildJuliastar({renderer, song, random, study = ""}) {
  const space = buildStars(renderer);
  const {uniforms, isTall} = space;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstLook = Math.floor(random() * LOOKS.length);
  const firstPhase = random() * 6;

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
  // The great stars the way bends round: those of the events, and between them the ones with rays. The eye is beside each at the time `at`
  const hallList = eventList.filter(({kind}) => kind !== "choir").map((event) => ({...event, at: event.to - 1.5}));
  for (const {t} of pulseList.filter((_, number) => number % 8 === 0)) {
    const [from, to] = [t, snapTo(t + 11)];
    const isFree = eventList.every((event) => from > event.to + 1 || to < event.from - 1) && hallList.every((hall) => Math.abs(hall.at - (to - 2)) > HALL_APART_S);
    if (from > entryAt + 4 && to < endFrom - 6 && isFree) hallList.push({from, to, kind: "ring", at: to - 2});
  }
  hallList.sort((one, two) => one.at - two.at).forEach((hall, place) => { hall.side = place % 2 ? 1 : -1; });
  const ringList = hallList.filter(({kind}) => kind === "ring");

  // 2. The flight: slow where the song is quiet, fast where it is loud, a push on every kick. It comes to rest only at the end
  const wayList = [2];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    let speed = 1.0 + smooth(0.2, 0.85, clamp(song.read(song.intensity, t))) * 2.3;
    if (t < entryAt) speed = 0.8;
    for (const {kind, from, to} of [...eventList, ...ringList]) speed = mix(speed, {choir: 4.2, turn: 0.95, nova: 1.0, ring: 1.15}[kind], smooth(from - 0.6, from + 1.4, t) * smooth(to + 0.6, to - 1.4, t));
    speed *= smooth(endFrom + 3, endFrom - 0.5, t);
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt && kick.t < endFrom) pushed += kick.s * 0.1 * (1 - Math.exp(-(t - kick.t) * 9));
    }
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };
  for (const hall of hallList) hall.z = wayAt(hall.at);
  hallList.push({kind: "end", z: wayAt(song.seconds) + 2.3, side: 0});

  // 3. The ways of looking, each grown out of the one before it
  const lookList = [{t: 0, ...LOOKS[0]}, {t: entryAt, ...LOOKS[firstLook]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + LOOK_BEATS; pulseList[number]?.t < endFrom - 8; number += LOOK_BEATS) {
    lookList.push({t: pulseList[number].t, ...LOOKS[(firstLook + lookList.length - 1) % LOOKS.length]});
  }
  lookList.push({t: endFrom, ...LOOKS[0]}, {t: song.seconds + 2, ...LOOKS[0]});
  const lookAt = (t) => {
    const place = clamp(lookList.findLastIndex((item) => item.t <= t), 0, lookList.length - 2);
    const [one, two] = [lookList[place], lookList[place + 1]];
    const share = smooth(one.t, two.t, t);
    return {turn: mix(one.turn, two.turn, share), lift: mix(one.lift, two.lift, share), lens: mix(one.lens, two.lens, share)};
  };

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const up = new THREE.Vector3();
  const starAt = (number) => new THREE.Vector3(Math.cos(number * 2.4) * 3.2, Math.sin(number * 2.4) * 2.9, (number + 0.5) * ROW);

  // The great star the way leads to, how it turns, and how wide it is
  function drawHall(hall, t, z, beat, beatAge) {
    const past = z - hall.z;
    const isEnd = hall.kind === "end";
    set("soloOn", 1);
    set("soloZ", hall.z);
    set("clearing", (isEnd ? 12 : 10) * smooth(-24, -11, past));
    set("raysOn", hall.kind === "ring" ? smooth(-16, -9, past) : 0);
    set("nameZ", isEnd ? hall.z - 0.3 : 0);
    for (const name of ["soloCut", "novaOn"]) set(name, 0);
    uniforms.soloAt.value.set(0, 0, 0);
    uniforms.shells.value.fill(0);
    if (isEnd) {
      set("soloPhase", firstPhase + 0.4 + t * 0.04);
      set("soloTurn", t * 0.35);
      set("soloWide", 0.3);
      uniforms.soloAt.value.set(0, 0.08 + 0.05 * Math.sin(t * 0.8) + 0.5 * smooth(song.seconds - 4, song.seconds, t), 0);
      return 0;
    }
    const share = clamp((t - hall.from) / (hall.to - hall.from));
    const inside = smooth(0, 0.08, share) * smooth(1, 0.92, share);
    if (hall.kind === "ring") {
      set("soloPhase", firstPhase + hall.from * 0.37 + t * 0.05);
      set("soloTurn", t * 0.3);
      set("soloWide", 1.15 * (1 + 0.03 * beat));
      return 3.9;
    }
    if (hall.kind === "turn") {
      // The whole range of its cuts, there and back, with a swing on every beat
      set("soloPhase", firstPhase + 1.1 + share * 1.6);
      set("soloTurn", share * Math.PI * 3 + 0.25 * inside * Math.sin(beatAge * 9) * Math.exp(-beatAge * 4) + t * 0.1);
      set("soloCut", 0.75 * Math.sin(share * Math.PI * 4));
      set("soloWide", 1.8);
      return 3.5;
    }
    // It swells and trembles, bursts on the beat at a third, and with each bar another shell leaves it and passes the eye
    const burstAt = snapTo(mix(hall.from, hall.to, 0.3));
    const age = t - burstAt;
    const swell = 1.1 + 1.5 * smooth(hall.from, burstAt, t);
    set("soloPhase", firstPhase + 2.7 + (age > 0 ? 1.3 + age * 0.07 : 0));
    set("soloTurn", age > 0 ? burstAt * 0.9 + age * 0.5 : t * 0.9);
    set("soloWide", age > 0 ? mix(0.5, 1.15, smooth(0, 6, age)) + 2.2 * Math.exp(-age * 7) : swell * (1 + 0.06 * beat + 0.02 * Math.sin(t * 47) * smooth(burstAt - 2, burstAt, t)));
    set("novaOn", age > 0 ? smooth(1, 0.9, share) : 0);
    const barList = pulseList.filter((pulse) => pulse.t >= burstAt - 0.02).filter((_, number) => number % 4 === 0).filter((pulse) => pulse.t <= t).slice(-SHELLS);
    barList.forEach((pulse) => { uniforms.shells.value[(pulseList.indexOf(pulse) / 4 | 0) % SHELLS] = 0.6 + 3.4 * Math.pow(t - pulse.t, 0.85); });
    if (age > 0 && age < 5) set("blaze", uniforms.blaze.value + 1.6 * Math.exp(-age * 1.6));
    return 2.9;
  }

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beatAge = Math.max(0, t - pulseList[beatNumber].t);
    const beat = pulseList[beatNumber].s * Math.exp(-beatAge * 5);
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

    // The hour changes with the parts, and in a long part every 32 beats. The strong light wanders all the time
    const hourOf = (time) => {
      const place = Math.max(0, song.parts.findLastIndex((item) => item.t <= time));
      return place + Math.floor((time - song.parts[place].t) / 16);
    };
    const hourNumber = hourOf(t);
    let changedAt = t;
    for (let back = 0; back <= 1.6 && hourOf(Math.max(0, changedAt)) === hourNumber; back += 0.05) changedAt = t - back;
    const fresh = hourOf(Math.max(0, t - 1.6)) === hourNumber ? 1 : smooth(0, 1.6, t - changedAt);
    const [hour, before] = [hourNumber, hourOf(Math.max(0, t - 1.6))].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));
    uniforms.sun.value.set(Math.sin(0.9 + t * 0.07), 0.55, Math.cos(0.9 + t * 0.07) * 0.6 - 0.35).normalize();

    // Which star the beat lights: always the next one ahead
    const z = wayAt(t);
    const nearest = Math.floor(z / ROW + 0.35);
    const woken = smooth(entryAt * 0.3, entryAt + 0.2, t);
    const asleep = smooth(endFrom, endFrom + 3, t);
    const choir = event?.kind === "choir" ? smooth(0, 0.14, share) * smooth(1, 0.86, share) : 0;
    set("rowOn", 1 - smooth(0, 0.6, choir));
    set("choirOn", smooth(0.3, 1, choir));
    set("lastLit", choir > 0.3 ? (Math.floor(z / CHOIR) + 1 + (beatNumber % 4) * 2) * 3 + 1 : nearest + (beatNumber % 3));
    set("alive", mix(mix(0, 1, woken) * smooth(0.25, 0.75, clamp(song.read(song.intensity, t))), 0, asleep));
    let blaze = 0;
    for (const at of [entryAt, ...eventList.flatMap(({from, to}) => [from, to])]) if (t >= at && t < at + 3) blaze += 1.2 * Math.exp(-(t - at) * 2);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.4, t) * smooth(-0.6, 1, t));
    set("haze", 0.022);

    // The way bends round the great star, and the eye looks at it until it is beside it
    const hall = hallList.find((item) => item.kind === "end" || z < item.z + BEHIND || t < item.to);
    const wide = drawHall(hall, t, z, beat, beatAge);
    uniforms.shellAt.value.set(0, 0, hall.z);
    const past = z - hall.z;
    const near = Math.exp(-Math.pow(past / 5, 2));
    const seen = hall.kind === "end" ? 0 : smooth(-15, -7, past) * smooth(2.6, -0.8, past);
    const calm = 0.5 * choir;
    eye.set(0.45 * Math.sin(z * 0.13) * (1 - near) * (1 - calm) + hall.side * wide * near, 0.35 * Math.sin(z * 0.1 + 1) * (1 - near) * (1 - calm) + 0.6 * near, z);
    if (event?.kind === "nova") {
      const age = t - snapTo(mix(event.from, event.to, 0.3));
      const shake = age > 0 ? 0.1 * Math.exp(-age * 2.5) : 0.015 * smooth(event.from, event.from + 3, t);
      eye.x += shake * Math.sin(t * 61);
      eye.y += shake * Math.sin(t * 53);
    }
    const look = lookAt(t);
    const turn = mix(look.turn, 0, choir) + 0.07 * Math.sin(t * 0.37);
    const lift = mix(look.lift, 0, choir) + 0.05 * Math.sin(t * 0.29);
    const gaze = new THREE.Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift));
    const toStar = new THREE.Vector3(-eye.x, -eye.y, Math.max(-past, 0.35 * Math.abs(eye.x))).normalize();
    gaze.lerp(toStar, seen).normalize();
    if (hall.kind === "end") gaze.lerp(new THREE.Vector3(0, -0.2, hall.z).sub(eye).normalize(), smooth(endFrom - 2, endFrom + 2, t)).normalize();
    goal.copy(eye).add(gaze);
    const roll = 0.12 * Math.sin(t * 0.21) + (event?.kind === "choir" ? Math.PI * 2 * smooth(0.02, 0.98, share) : 0);
    set("lens", mix(mix(look.lens, 0.78, seen), 0.95, choir) * (isTall ? 1.45 : 1));
    up.set(Math.sin(roll), Math.cos(roll), 0);
    matrix.lookAt(eye, goal, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);

    // The brass arm comes from below, behind the eye, and holds its lens on the line from the eye to the stars ahead, going over from one to the next
    const right = gaze.clone().cross(up).normalize();
    const above = right.clone().cross(gaze);
    const rest = eye.clone().addScaledVector(gaze, 0.95).addScaledVector(right, (isTall ? 0.2 : 0.62) + 0.06 * Math.sin(t * 0.6)).addScaledVector(above, -0.3 + 0.05 * Math.sin(t * 0.8));
    const held = new THREE.Vector3();
    let sum = 0;
    for (const number of [nearest, nearest + 1, nearest + 2]) {
      const to = starAt(number).sub(eye);
      const far = to.length();
      const much = smooth(0.72, 0.92, to.dot(gaze) / far) * smooth(2, 4.5, far) * smooth(17, 11, far);
      held.addScaledVector(to.normalize(), much);
      sum += much;
    }
    if (sum > 0.001) rest.lerp(held.normalize().multiplyScalar(0.98).add(eye), Math.min(1, sum) * (0.72 + 0.1 * Math.sin(t * 0.9)));
    uniforms.lensAt.value.copy(rest);
    uniforms.lensFace.value.copy(rest).sub(eye).normalize().addScaledVector(right, 0.12 * Math.sin(t * 0.5)).normalize();
    // Before a star that stands alone nothing covers it: the arm sinks away
    const away = Math.max(smooth(-17, -11, past) * (hall.kind === "end" ? 1 : smooth(4, 1, past)), choir > 0 ? 1 : 0, smooth(endFrom - 4, endFrom - 1, t), study === "still" ? 1 : 0);
    uniforms.lensAt.value.addScaledVector(above, -1.6 * away);
    uniforms.armFrom.value.copy(eye).addScaledVector(gaze, 0.35).addScaledVector(right, isTall ? 0.2 : 0.4).addScaledVector(above, -0.85 - 1.6 * away);
    set("lensWide", away > 0.98 ? 0 : isTall ? 0.17 : 0.2);
    space.render(t, beat * 0.12);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, facts: () => ({way: round(wayAt(song.seconds)), entry: round(entryAt), end: round(endFrom), events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]),
                              halls: hallList.map(({kind, at = song.seconds, z}) => [kind, round(at), round(z)]), looks: lookList.map(({t}) => round(t))})};
}
