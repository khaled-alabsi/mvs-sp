// A flight past dead stars that the song lights again, for any song: each star is a cut through a four dimensional fractal and turns in a direction
// no one can point at, so it flows through itself. Grey pumice with cracks becomes silk full of light on the beat. A brass arm holds a lens before the
// eye, and what lies behind it stands there larger. In some parts one star wears a ring of 64 rays that play the song. In the loudest
// stretches, in an order picked by chance: a star bursts and its shells of light pass through the eye, one star runs through all its cuts, or a
// hundred small ones in a spiral light up row by row. At the end one small star goes on alone over a plate of brass.
import * as THREE from "three";
import {CHOIR, ROW} from "../kit/juliastar-forms.js";
import {SHELLS} from "../kit/juliastar-glsl.js";
import {buildStars} from "../kit/juliastar-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 12;
const VIEW_BEATS = 16;
const HALL_AHEAD = 9;
const HALL_BEHIND = 18;           // how much farther on the flight goes when it leaves a star it stood before
const VIEW_ORDER = ["ahead", "left", "wide", "back", "right", "up"];
const VIEWS = {ahead: {turn: 0, lift: 0, lens: 0.72}, left: {turn: 0.75, lift: 0.1, lens: 0.75}, wide: {turn: 0.2, lift: -0.18, lens: 1.05}, back: {turn: Math.PI, lift: 0.05, lens: 0.8},
               right: {turn: -0.75, lift: -0.08, lens: 0.75}, up: {turn: 0.3, lift: 0.6, lens: 0.85}};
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
  const firstView = Math.floor(random() * VIEW_ORDER.length);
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
  // The star with the ring of rays: in the quieter half of the song's long parts, at most twelve seconds
  const ringList = [];
  song.parts.forEach((part, place) => {
    for (let from = snapTo(part.t + (place % 2 ? 0 : 6)); from + 7 < endOf(place); from += 30) {
      const to = snapTo(Math.min(endOf(place), from + 12));
      const isFree = eventList.every((event) => from > event.to + 5 || to < event.from - 3) && ringList.every((ring) => from > ring.to + 22);
      if (from > entryAt + 5 && to < endFrom - 3 && to - from > 6 && isFree) ringList.push({from: snapTo(from), to});
    }
  });
  const hallList = [...ringList.map((ring) => ({...ring, kind: "ring"})), ...eventList.filter(({kind}) => kind !== "choir")].sort((one, two) => one.from - two.from);

  // 2. The flight: slow where the song is quiet, fast where it is loud, a push on every kick. It stands before a star of its own and goes on behind it
  const wayList = [2];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    let speed = 0.8 + smooth(0.2, 0.85, clamp(song.read(song.intensity, t))) * 2.4;
    if (t < entryAt) speed = 0.7;
    if (eventList.some((item) => item.kind === "choir" && t >= item.from && t < item.to)) speed = 4.2;
    if (hallList.some((item) => t >= item.from && t < item.to)) speed = 0;
    speed *= smooth(endFrom + 3, endFrom - 0.5, t);
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt && kick.t < endFrom && !hallList.some((hall) => kick.t >= hall.from - 0.5 && kick.t < hall.to)) pushed += kick.s * 0.14 * (1 - Math.exp(-(t - kick.t) * 9));
    }
    for (const hall of hallList) if (t >= hall.to) pushed += HALL_BEHIND;
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };
  for (const hall of hallList) hall.z = wayAt(hall.from) + HALL_AHEAD;
  const lastZ = wayAt(song.seconds) + 3.4;

  // 3. The views, a new one every sixteen beats and at the start of a part
  const viewList = [];
  pulseList.filter((_, number) => number % VIEW_BEATS === 0).forEach(({t}) => {
    if (t < entryAt + 2 || t > endFrom - 3) return;
    if ([...eventList, ...hallList].some(({from, to}) => t + 3 > from && t < to + 2)) return;
    viewList.push({t, name: VIEW_ORDER[(firstView + viewList.length) % VIEW_ORDER.length]});
  });
  viewList.push({t: 0, name: "ahead"}, {t: snapTo(entryAt * 0.5), name: "left"}, {t: entryAt, name: "ahead"}, {t: snapTo(endFrom), name: "ahead"});
  for (const {from, to, kind} of eventList) viewList.push({t: from, name: "ahead"}, {t: to, name: "wide"}, ...(kind === "choir" ? [{t: snapTo((from + to) / 2), name: "back"}] : []));
  for (const {to} of ringList) viewList.push({t: to, name: "ahead"});
  viewList.sort((one, two) => one.t - two.t);

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const up = new THREE.Vector3();
  const placeAt = (z) => new THREE.Vector3(0.45 * Math.sin(z * 0.13), 0.35 * Math.sin(z * 0.1 + 1), z);
  const starAt = (number) => new THREE.Vector3(Math.cos(number * 2.4) * 2.7, Math.sin(number * 2.4) * 2.0, (number + 0.5) * ROW);

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beatAge = Math.max(0, t - pulseList[beatNumber].t);
    const beat = pulseList[beatNumber].s * Math.exp(-beatAge * 5);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const hall = hallList.find((item) => t >= item.from && t < item.to);
    const now = event ?? hall;
    const share = now ? (t - now.from) / (now.to - now.from) : 0;
    const smoothed = (place) => (song.bandAt(t, place) + song.bandAt(t - 0.05, place) + song.bandAt(t - 0.11, place)) / 3;
    const [bass, mid, high] = [0.08, 0.45, 0.85].map(smoothed);
    set("time", t);
    set("bass", bass);
    set("mid", mid);
    set("high", high);
    set("beat", beat);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = (song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2;

    // The hour changes with the parts, and in a long part every 32 beats
    const hourOf = (time) => {
      const place = Math.max(0, song.parts.findLastIndex((item) => item.t <= time));
      return place + Math.floor((time - song.parts[place].t) / 16);
    };
    const hourNumber = hourOf(t);
    let changedAt = t;
    for (let back = 0; back <= 1.2 && hourOf(Math.max(0, changedAt)) === hourNumber; back += 0.05) changedAt = t - back;
    const fresh = hourOf(Math.max(0, t - 1.2)) === hourNumber ? 1 : smooth(0, 1.2, t - changedAt);
    const [hour, before] = [hourNumber, hourOf(Math.max(0, t - 1.2))].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));
    uniforms.sun.value.set(Math.sin(0.9 + part * 1.7), 0.55, Math.cos(0.9 + part * 1.7) * 0.6 - 0.35).normalize();

    // Which star the beat lights: always the next one ahead
    const z = wayAt(t);
    const nearest = Math.floor(z / ROW + 0.35);
    const woken = smooth(entryAt * 0.3, entryAt + 0.2, t);
    const asleep = smooth(endFrom, endFrom + 3, t);
    set("lastLit", event?.kind === "choir" ? (Math.floor(z / CHOIR) + 1 + (beatNumber % 4) * 2) * 3 + 1 : nearest + (beatNumber % 3));
    set("alive", mix(mix(0, 1, woken) * smooth(0.25, 0.75, clamp(song.read(song.intensity, t))), 0, asleep));
    let blaze = 0;
    for (const at of [entryAt, ...eventList.flatMap(({from, to}) => [from, to])]) if (t >= at && t < at + 3) blaze += 1.2 * Math.exp(-(t - at) * 2);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.4, t) * smooth(-0.6, 1, t));
    set("haze", 0.022);

    // Everything only one kind of moment uses starts from nothing
    for (const name of ["choirOn", "soloOn", "raysOn", "soloCut", "soloTurn", "soloPhase", "clearing", "novaOn", "nameZ"]) set(name, 0);
    set("rowOn", 1);
    set("soloWide", 1);
    set("soloZ", -999);
    uniforms.soloAt.value.set(0, 0, 0);
    uniforms.shells.value.fill(0);

    // The camera
    const view = viewList.findLast((item) => item.t <= t) ?? viewList[0];
    const chosen = VIEWS[view.name];
    const slow = t - view.t;
    let roll = 0.12 * Math.sin(t * 0.21);
    let {lens} = chosen;
    eye.copy(placeAt(z));
    const turn = chosen.turn * (chosen.turn === Math.PI ? 1 : 1 - 0.25 * smooth(0, 7, slow)) + 0.07 * Math.sin(t * 0.37);
    const lift = chosen.lift + 0.05 * Math.sin(t * 0.29);
    goal.set(eye.x + Math.sin(turn) * Math.cos(lift), eye.y + Math.sin(lift), z + Math.cos(turn) * Math.cos(lift));
    let looked = starAt(nearest + 1);                                      // the star the lens reaches for
    if (hall) {
      set("soloOn", 1);
      set("soloZ", hall.z);
      set("clearing", 9);
      const round = share * 2.4 - 1.2 + (hall.kind === "turn" ? 0.6 : 0);
      if (hall.kind === "ring") {
        set("soloPhase", firstPhase + hall.from * 0.37 + t * 0.05);
        set("soloTurn", t * 0.3);
        set("raysOn", smooth(0, 0.05, share) * smooth(1, 0.96, share));
        set("soloWide", 1.15 * (1 + 0.03 * beat));
        const far = isTall ? 7.2 : 5.4;
        eye.set(Math.sin(round) * far, 1.6 - 1.4 * share, hall.z - Math.cos(round) * far);
        lens = 0.66;
      } else if (hall.kind === "turn") {
        // The whole range of its cuts, there and back, with a swing on every beat
        set("soloPhase", firstPhase + 1.1 + share * 1.6);
        set("soloTurn", share * Math.PI * 3 + 0.25 * Math.sin(beatAge * 9) * Math.exp(-beatAge * 4));
        set("soloCut", 0.75 * Math.sin(share * Math.PI * 4));
        set("soloWide", 1.7);
        const far = mix(5.2, 2.9, smooth(0.05, 0.55, share)) * (isTall ? 1.2 : 1);
        eye.set(Math.sin(round) * far, 0.9 * Math.sin(share * 5), hall.z - Math.cos(round) * far);
        lens = 0.8;
      } else {
        // It swells and trembles, bursts on the beat at a third, and with each bar another shell leaves it and passes the eye
        const burstAt = snapTo(mix(hall.from, hall.to, 0.3));
        const age = t - burstAt;
        const swell = 1.1 + 1.5 * smooth(hall.from, burstAt, t);
        set("soloPhase", firstPhase + 2.7 + (age > 0 ? 1.3 + age * 0.07 : 0));
        set("soloTurn", t * (age > 0 ? 0.5 : 0.9));
        set("soloWide", age > 0 ? mix(0.5, 1.15, smooth(0, 6, age)) + 2.2 * Math.exp(-age * 7) : swell * (1 + 0.06 * beat + 0.02 * Math.sin(t * 47) * smooth(burstAt - 2, burstAt, t)));
        set("novaOn", age > 0 ? smooth(1, 0.93, share) : 0);
        const barList = pulseList.filter((pulse) => pulse.t >= burstAt - 0.02).filter((_, number) => number % 4 === 0).filter((pulse) => pulse.t <= t).slice(-SHELLS);
        barList.forEach((pulse, place) => { uniforms.shells.value[(pulseList.indexOf(pulse) / 4 | 0) % SHELLS] = 0.6 + 3.4 * Math.pow(t - pulse.t, 0.85); });
        const shake = age > 0 ? 0.12 * Math.exp(-age * 2.5) : 0.02 * smooth(hall.from, burstAt, t);
        const far = (isTall ? 7.6 : 6.4) + (age > 0 ? -1.6 * smooth(0, 7, age) : 0);
        eye.set(Math.sin(round * 0.5) * far + shake * Math.sin(t * 61), 0.5 + shake * Math.sin(t * 53), hall.z - Math.cos(round * 0.5) * far);
        lens = 0.8;
        if (age > 0) set("blaze", 1.6 * Math.exp(-age * 1.6));
      }
      goal.set(0, 0, hall.z);
      looked = new THREE.Vector3(0, 0, hall.z);
    }
    uniforms.shellAt.value.set(0, 0, hall?.z ?? 0);
    if (event?.kind === "choir") {
      set("rowOn", 0);
      set("choirOn", smooth(0, 0.06, share) * smooth(1, 0.95, share) + 0.001);
      eye.multiply(new THREE.Vector3(0.5, 0.5, 1));
      goal.set(eye.x + 0.12 * Math.sin(t * 0.7), eye.y + 0.1 * Math.cos(t * 0.6), z + (view.name === "back" ? -1 : 1));
      roll = (view.name === "back" ? -1 : 1) * share * 2.6;
      lens = 0.95;
      looked = null;
    }
    if (t > endFrom - 4 && !hall && event?.kind !== "choir") {
      // One small star is left over its plate
      set("soloOn", 1);
      set("soloZ", lastZ);
      set("clearing", 12);
      set("soloPhase", firstPhase + 0.4 + t * 0.04);
      set("soloTurn", t * 0.35);
      set("soloWide", 0.3);
      uniforms.soloAt.value.set(0, 0.08 + 0.05 * Math.sin(t * 0.8) + 0.5 * smooth(song.seconds - 4, song.seconds, t), 0);
      set("nameZ", lastZ - 0.3);
      goal.lerp(new THREE.Vector3(0, -0.2, lastZ), smooth(endFrom - 0.6, endFrom + 2, t));
      looked = null;
    }
    set("lens", lens * (isTall ? 1.45 : 1));
    up.set(Math.sin(roll), Math.cos(roll), 0);
    matrix.lookAt(eye, goal, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);

    // The brass arm comes from below, behind the eye, and holds its lens on the line from the eye to a star
    const ahead = goal.clone().sub(eye).normalize();
    const right = ahead.clone().cross(up).normalize();
    const above = right.clone().cross(ahead);
    const rest = eye.clone().addScaledVector(ahead, 0.95).addScaledVector(right, (isTall ? 0.2 : 0.62) + 0.06 * Math.sin(t * 0.6)).addScaledVector(above, -0.3 + 0.05 * Math.sin(t * 0.8));
    if (looked) {
      const to = looked.clone().sub(eye);
      const reach = to.dot(ahead) / to.length();
      const isSeen = smooth(0.72, 0.9, reach) * smooth(1.6, 3, to.length()) * (hall ? smooth(0.12, 0.25, share) * smooth(0.9, 0.78, share) * (hall.kind === "nova" ? 0 : 0.55) : 1);
      rest.lerp(eye.clone().addScaledVector(to.normalize(), 0.98), isSeen * (0.72 + 0.1 * Math.sin(t * 0.9)));
    }
    uniforms.lensAt.value.copy(rest);
    uniforms.lensFace.value.copy(rest).sub(eye).normalize().addScaledVector(right, 0.12 * Math.sin(t * 0.5)).normalize();
    uniforms.armFrom.value.copy(eye).addScaledVector(ahead, 0.35).addScaledVector(right, isTall ? 0.45 : 0.85).addScaledVector(above, -0.75);
    const isAway = event?.kind === "nova" || event?.kind === "choir" || t > endFrom - 4 || view.name === "back" || study === "still";
    set("lensWide", isAway ? 0 : isTall ? 0.17 : 0.2);
    space.render(t, beat * 0.12);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, facts: () => ({way: round(wayAt(song.seconds)), entry: round(entryAt), end: round(endFrom), events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]),
                              rings: ringList.map(({from, to}) => [round(from), round(to)]), views: viewList.map(({t, name}) => `${round(t)} ${name}`).join(", ")})};
}
