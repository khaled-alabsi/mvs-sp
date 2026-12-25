// A flight into a rose of velvet that has no end, for any song: inside each rose is the next one. The petals open and close like a breath and jump on
// the kick, rings of 64 golden threads play the song as they come up from the heart, and a perfume bottle blows gold mist. In the loudest
// stretches, in an order picked by chance: a wave of gold turns every petal to metal, the rose turns inside out and becomes a mountain of petals,
// or the petals come loose and whirl past the eye. At the end the rose closes.
import * as THREE from "three";
import {buildRose} from "../kit/velvetrose-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 13;
const VIEW_BEATS = 16;
const PUFF_S = 2.6;
const VIEW_ORDER = ["heart", "wall", "lean", "deep", "low", "flat"];
// tilt: how far the eye stands off the axis; look: how far it looks away from the heart; cone: how wide the cup is
const VIEWS = {heart: {tilt: 0.12, look: 0, lens: 0.78, cone: 1.08}, wall: {tilt: 0.3, look: 0.75, lens: 0.7, cone: 0.95}, lean: {tilt: 0.55, look: 0.1, lens: 0.72, cone: 1.2},
               deep: {tilt: 0.05, look: 0, lens: 1.15, cone: 0.72}, low: {tilt: 0.75, look: 0.3, lens: 0.62, cone: 1.34}, flat: {tilt: 0.35, look: 0, lens: 0.62, cone: 1.42}};
const EVENT_ORDERS = [["gild", "mountain", "loose"], ["mountain", "loose", "gild"], ["loose", "gild", "mountain"], ["gild", "loose", "mountain"], ["mountain", "gild", "loose"], ["loose", "mountain", "gild"]];
// the inner face, the outer face, the edge, the light of the heart, the strong light, the second light, the night
const HOURS = [
  [[0.36, 0.015, 0.07], [0.03, 0.05, 0.26], [1, 0.62, 0.2], [1, 0.5, 0.14], [1, 0.84, 0.66], [0.2, 0.42, 1], [0.03, 0.022, 0.07]],
  [[0.02, 0.2, 0.15], [0.15, 0.03, 0.4], [1, 0.7, 0.34], [1, 0.36, 0.3], [0.95, 0.95, 0.82], [0.85, 0.24, 0.9], [0.012, 0.045, 0.06]],
  [[0.15, 0.03, 0.4], [0.42, 0.1, 0.015], [1, 0.76, 0.42], [1, 0.62, 0.22], [1, 0.88, 0.76], [0.1, 0.75, 0.85], [0.045, 0.02, 0.075]],
  [[0.015, 0.09, 0.34], [0.34, 0.02, 0.12], [1, 0.8, 0.55], [0.3, 0.8, 1], [0.86, 0.92, 1], [1, 0.42, 0.16], [0.015, 0.03, 0.08]],
  [[0.5, 0.17, 0.02], [0.02, 0.15, 0.19], [1, 0.66, 0.26], [1, 0.24, 0.12], [1, 0.9, 0.7], [0.4, 0.3, 1], [0.05, 0.028, 0.045]],
];

export function buildVelvetrose({renderer, song, random, study = ""}) {
  const space = buildRose(renderer);
  const {uniforms, isTall} = space;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstView = Math.floor(random() * VIEW_ORDER.length);
  const firstTurn = random() * 6;

  // 1. The parts of the song: the way in, the end, the events in the loudest stretches
  const endOf = (place) => song.parts[place + 1]?.t ?? song.seconds;
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 8 && part.level > most * 0.6)?.t ?? 10);
  const endFrom = song.seconds - 9;
  const eventList = [];
  for (const share of [0.92, 0.8, 0.6]) {
    for (const span of song.findExtremeSpans(share)) {
      for (let from = snapTo(Math.max(span.from, entryAt + 8)); from + 8 < span.to; from += EVENT_S + 12) {
        const to = snapTo(Math.min(span.to, from + EVENT_S, endFrom - 1));
        if (eventList.length < 3 && to - from > 8 && eventList.every((event) => from > event.to + 9 || to < event.from - 9)) eventList.push({from: snapTo(from), to});
      }
    }
  }
  eventList.sort((one, two) => one.from - two.from).forEach((event, place) => { event.kind = eventOrder[place]; });

  // 2. The views, a new one every sixteen beats and at the start of a part
  const viewList = [];
  pulseList.filter((_, number) => number % VIEW_BEATS === 0).forEach(({t}) => {
    if (t < entryAt + 3 || t > endFrom - 3) return;
    if (eventList.some(({from, to}) => t + 3 > from && t < to + 2)) return;
    viewList.push({t, name: VIEW_ORDER[(firstView + viewList.length) % VIEW_ORDER.length]});
  });
  viewList.push({t: 0, name: "lean"}, {t: entryAt, name: "heart"}, {t: snapTo(endFrom), name: "lean"});
  for (const {from, to, kind} of eventList) viewList.push({t: from, name: kind === "mountain" ? "lean" : kind === "gild" ? "heart" : "flat"}, {t: to, name: "wall"});
  viewList.sort((one, two) => one.t - two.t);

  // 3. The bottle: in the quiet parts, and in every third view. It never comes into an event
  const guestList = [];
  song.parts.forEach((part, place) => {
    if (part.level < most * 0.5 && endOf(place) - part.t > 3.5) guestList.push({from: snapTo(part.t), to: snapTo(endOf(place))});
  });
  viewList.forEach((view, place) => {
    const to = viewList[place + 1]?.t ?? song.seconds;
    if (place % 3 === 1 && to - view.t > 5) guestList.push({from: view.t + 0.4, to: to - 0.2});
  });
  guestList.push({from: endFrom + 1.2, to: song.seconds + 1});
  const isCalm = (from, to) => eventList.every((event) => from > event.to || to < event.from);
  const bottleList = guestList.filter(({from, to}) => isCalm(from, to)).sort((one, two) => one.from - two.from);
  // It blows on every fourth beat, where a breath is in the words
  const puffList = pulseList.filter((_, number) => number % 4 === 0).map(({t}) => t).filter((t) => bottleList.some(({from, to}) => t > from + 0.7 && t < to - 0.8));

  // 4. The flight: slow where the song is quiet, fast where it is loud, a push on every kick
  const wayList = [0];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    const event = eventList.find((item) => t >= item.from && t < item.to);
    let speed = 0.1 + smooth(0.15, 0.85, clamp(song.read(song.intensity, t))) * 0.3;
    if (t < entryAt) speed = 0.08 + 0.1 * smooth(entryAt - 3, entryAt, t);
    if (event) speed = event.kind === "loose" ? 0.75 : event.kind === "gild" ? 0.5 : 0.34;
    speed *= smooth(song.seconds, endFrom, t) * 0.8 + 0.2;
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt && kick.t < endFrom) pushed += kick.s * 0.05 * (1 - Math.exp(-(t - kick.t) * 10));
    }
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const up = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const partOf = (time) => Math.max(0, song.parts.findLastIndex((item) => item.t <= time));
  const hourOf = (time) => partOf(time) + Math.floor((time - song.parts[partOf(time)].t) / 17);
  const viewAt = (t) => viewList.findLast((item) => item.t <= t) ?? viewList[0];

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beatAge = Math.max(0, t - pulseList[beatNumber].t);
    const beat = pulseList[beatNumber].s * Math.exp(-beatAge * 5);
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const share = event ? (t - event.from) / (event.to - event.from) : 0;
    const smoothed = (place) => (song.bandAt(t, place) + song.bandAt(t - 0.05, place) + song.bandAt(t - 0.11, place)) / 3;
    const [bass, mid, high] = [0.08, 0.45, 0.85].map(smoothed);
    const loud = clamp(song.read(song.intensity, t));
    set("time", t);
    set("bass", bass);
    set("mid", mid);
    set("high", high);
    set("beat", beat);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = (song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2;

    // The light of the hour changes with the parts, and in a long part once more
    let changedAt = t;
    for (let back = 0; back <= 1.2 && hourOf(Math.max(0, changedAt)) === hourOf(t); back += 0.05) changedAt = t - back;
    const fresh = hourOf(Math.max(0, t - 1.2)) === hourOf(t) ? 1 : smooth(0, 1.2, t - changedAt);
    const [hour, before] = [hourOf(t), hourOf(Math.max(0, t - 1.2))].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));

    // The rose: closed at the start and the end, wide open where it is loud. One breath takes four beats, and the kick opens it with a jerk
    const view = viewAt(t);
    const chosen = VIEWS[view.name];
    const woken = smooth(entryAt * 0.35, entryAt + 0.3, t) * smooth(song.seconds - 1.5, endFrom, t);
    const breath = Math.sin(((beatNumber % 4) + clamp(beatAge / 0.57)) / 4 * Math.PI * 2);
    let lift = mix(1.32, 0.78 - 0.2 * loud, woken) + 0.1 * breath * woken - 0.11 * beat * woken;
    let {cone, lens, tilt, look} = chosen;
    let curl = 0.14 + 0.22 * woken + 0.05 * breath;
    let gilded = -99;
    set("looseOn", 0);
    if (event?.kind === "mountain") {
      // The cup turns inside out: its rim goes back past the flat and becomes the slope of a mountain
      const over = smooth(0, 0.17, share) * smooth(1, 0.9, share);
      cone = mix(cone, 2.26, over);
      tilt = mix(tilt, 0.98, over);
      lens = mix(lens, 0.88, over);
      look = mix(look, 0.62, over);
      lift += 0.2 * over;
    } else if (event?.kind === "gild") {
      gilded = mix(-4.6, 1.5, smooth(0, 0.42, share)) - 7 * smooth(0.9, 1, share);
      lift -= 0.12 * smooth(0, 0.3, share);
    } else if (event?.kind === "loose") {
      set("looseOn", smooth(0, 0.08, share) * smooth(1, 0.93, share) + 0.001);
      lift -= 0.25 * smooth(0, 0.1, share) * smooth(1, 0.9, share);
    }
    set("cone", cone);
    set("lift", lift);
    set("curl", curl);
    set("ruffle", 0.5 + 0.9 * mid);
    set("gilded", gilded);
    set("heart", (0.35 + 0.5 * bass + 0.75 * beat) * mix(0.75, 1, woken));
    set("flow", wayAt(t) + 0.02);
    set("spin", firstTurn + wayAt(t) * 0.35 + 0.05 * beatNumber + 0.05 * (1 - Math.exp(-beatAge * 7)));
    let blaze = 0;
    for (const at of [entryAt, ...eventList.flatMap(({from, to}) => [from, to])]) if (t >= at && t < at + 3) blaze += Math.exp(-(t - at) * 2);
    if (event?.kind === "loose") blaze += 1.1 * smooth(0, 0.1, share);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1, t));

    // The camera hangs in the cup and circles slowly
    const slow = t - view.t;
    const round = firstTurn + viewList.indexOf(view) * 1.9 + slow * 0.07 + (event ? share * 1.3 : 0);
    tilt += 0.05 * Math.sin(t * 0.33);
    const far = (isTall ? 2.0 : 1.75) * (1 - 0.1 * smooth(0, 8, slow));
    eye.set(Math.sin(tilt) * Math.cos(round) * far, Math.sin(tilt) * Math.sin(round) * far, Math.cos(tilt) * far);
    // Looking away from the heart means looking at the wall across from the eye
    goal.set(-Math.cos(round + 0.5) * look, -Math.sin(round + 0.5) * look, event?.kind === "mountain" ? -look * 0.9 : look * 0.35);
    // In the cup the way up is a direction across the axis; before the mountain it is the axis itself
    const upright = event?.kind === "mountain" ? smooth(0, 0.17, share) * smooth(1, 0.9, share) : 0;
    const roll = round + 1.2 + 0.1 * Math.sin(t * 0.21);
    up.set(Math.cos(roll) * (1 - upright), Math.sin(roll) * (1 - upright), upright + 0.001).normalize();
    matrix.lookAt(eye, goal, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    set("lens", lens * (isTall ? 1.4 : 1) * (1 - 0.02 * beat));

    // The strong light stands behind the eye on one side, the second light across from it
    const right = new THREE.Vector3(e[0], e[1], e[2]);
    const above = new THREE.Vector3(e[4], e[5], e[6]);
    const ahead = new THREE.Vector3(-e[8], -e[9], -e[10]);
    const from = partOf(t) % 2 ? 1 : -1;
    uniforms.sun.value.copy(right).multiplyScalar(0.75 * from).addScaledVector(above, 0.55).addScaledVector(ahead, -0.5).normalize();
    uniforms.against.value.copy(right).multiplyScalar(-0.95 * from).addScaledVector(above, -0.2).addScaledVector(ahead, 0.25).normalize();

    // The bottle floats into the picture from below, leans, and its ball is pressed for each breath
    const guest = bottleList.find((item) => t >= item.from && t < item.to);
    set("bottleWide", 0);
    set("puff", 0);
    set("squeeze", 0);
    if (guest || study === "bottle") {
      const here = study === "bottle" ? 1 : smooth(0, 0.9, t - guest.from) * smooth(0, 0.7, guest.to - t);
      // So close to the eye that no petal and no thread comes before it
      const away = 0.42;
      const zoom = uniforms.lens.value * away;
      const lean = 0.12 * Math.sin(t * 0.7);
      const swing = -0.35 + 0.2 * Math.sin(t * 0.43);
      set("bottleWide", zoom * (isTall ? 0.36 : 0.46));
      uniforms.bottleAt.value.copy(eye).addScaledVector(ahead, away).addScaledVector(right, zoom * (isTall ? 0.14 : 0.78)).addScaledVector(above, zoom * (mix(-2.2, isTall ? -0.56 : -0.36, here) + 0.02 * Math.sin(t * 1.1)));
      const side = right.clone().multiplyScalar(Math.cos(swing)).addScaledVector(ahead, Math.sin(swing));
      const front = ahead.clone().multiplyScalar(-Math.cos(swing)).addScaledVector(right, Math.sin(swing));
      const [x, y] = [side.clone().multiplyScalar(Math.cos(lean)).addScaledVector(above, Math.sin(lean)), above.clone().multiplyScalar(Math.cos(lean)).addScaledVector(side, -Math.sin(lean))];
      uniforms.bottleTurn.value.set(x.x, x.y, x.z, y.x, y.y, y.z, front.x, front.y, front.z);
      const blown = puffList.findLast((at) => at <= t && t < at + PUFF_S);
      const next = puffList.find((at) => at > t && at < t + 0.25);
      if (blown !== undefined) {
        set("puffAge", t - blown);
        set("puff", smooth(0, 0.08, t - blown) * smooth(PUFF_S, 0.5, t - blown) * here);
        set("squeeze", Math.exp(-(t - blown) * 4));
      } else if (next !== undefined) set("squeeze", smooth(0.25, 0, next - t));
    }
    space.render(t, beat * 0.1);
  }

  const rounded = (value) => +value.toFixed(2);
  return {draw, facts: () => ({way: rounded(wayAt(song.seconds)), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from, to}) => [kind, rounded(from), rounded(to)]),
                              bottles: bottleList.map(({from, to}) => [rounded(from), rounded(to)]), views: viewList.map(({t, name}) => `${rounded(t)} ${name}`).join(", ")})};
}
