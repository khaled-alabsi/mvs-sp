// One dive into a rose of velvet that has no end, for any song: inside each rose is the next one. The dive is never broken by a cut: the eye only drifts
// round the heart, and the cup grows deep or flat by itself. The petals open and close like a breath and jump on the kick, and rings of 64 golden threads
// play the song as they come up from the heart. In the loudest stretches, in an order picked by chance: a wave of gold turns every petal to metal,
// the cup becomes a shaft the eye falls through, or the petals come loose and whirl past the eye. At the end the rose closes and one perfume bottle,
// the only place with the name, blows gold mist.
import * as THREE from "three";
import {buildRose} from "../kit/velvetrose-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the cup to the next
const PUFF_S = 2.6;
// tilt: how far the eye stands off the axis; cone: how wide the cup is. The eye always looks into the heart
const SHAPES = [{tilt: 0.12, lens: 0.78, cone: 1.08}, {tilt: 0.42, lens: 0.72, cone: 1.18}, {tilt: 0.08, lens: 0.98, cone: 0.8}, {tilt: 0.3, lens: 0.64, cone: 1.38}, {tilt: 0.36, lens: 0.8, cone: 0.94}];
const CLOSED = {tilt: 0.5, lens: 0.72, cone: 1.2};
const EVENT_ORDERS = [["gild", "shaft", "loose"], ["shaft", "loose", "gild"], ["loose", "gild", "shaft"], ["gild", "loose", "shaft"], ["shaft", "gild", "loose"], ["loose", "shaft", "gild"]];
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
  const firstShape = Math.floor(random() * SHAPES.length);
  const firstTurn = random() * 6;

  // 1. The parts of the song: the way in, the end, the events in the loudest stretches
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

  // 2. The shapes of the cup, each grown out of the one before it over its whole time
  const shapeList = [{t: 0, ...CLOSED}, {t: entryAt, ...SHAPES[firstShape]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + SHAPE_BEATS; pulseList[number]?.t < endFrom - 6; number += SHAPE_BEATS) {
    shapeList.push({t: pulseList[number].t, ...SHAPES[(firstShape + shapeList.length - 1) % SHAPES.length]});
  }
  shapeList.push({t: endFrom + 2, ...CLOSED}, {t: song.seconds + 2, ...CLOSED});
  const shapeAt = (t) => {
    const place = clamp(shapeList.findLastIndex((item) => item.t <= t), 0, shapeList.length - 2);
    const [one, two] = [shapeList[place], shapeList[place + 1]];
    const share = smooth(one.t, two.t, t);
    return {tilt: mix(one.tilt, two.tilt, share), lens: mix(one.lens, two.lens, share), cone: mix(one.cone, two.cone, share)};
  };

  // 3. The bottle comes once, when the rose closes, and blows on every fourth beat
  const bottleFrom = endFrom + 1.2;
  const puffList = pulseList.filter((_, number) => number % 4 === 0).map(({t}) => t).filter((t) => t > bottleFrom + 0.7);

  // 4. The dive: slow where the song is quiet, fast where it is loud, a push on every kick. It never stands still
  const wayList = [0];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    let speed = 0.17 + smooth(0.15, 0.85, clamp(song.read(song.intensity, t))) * 0.33;
    if (t < entryAt) speed = 0.1 + 0.12 * smooth(entryAt - 3, entryAt, t);
    for (const {kind, from, to} of eventList) speed = mix(speed, kind === "shaft" ? 1.15 : kind === "loose" ? 0.8 : 0.6, smooth(from, from + 1.2, t) * smooth(to, to - 1.2, t));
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
    const woken = smooth(entryAt * 0.35, entryAt + 0.3, t) * smooth(song.seconds - 1.5, endFrom, t);
    const breath = Math.sin(((beatNumber % 4) + clamp(beatAge / 0.57)) / 4 * Math.PI * 2);
    let lift = mix(1.32, 0.78 - 0.2 * loud, woken) + 0.1 * breath * woken - 0.11 * beat * woken;
    let {cone, lens, tilt} = shapeAt(t);
    const curl = 0.14 + 0.22 * woken + 0.05 * breath;
    let gilded = -99;
    let lamp = (0.35 + 0.5 * bass + 0.75 * beat) * mix(0.75, 1, woken);
    set("looseOn", 0);
    if (event?.kind === "shaft") {
      // The walls of the cup rise round the eye and it falls down between them
      const over = smooth(0, 0.2, share) * smooth(1, 0.82, share);
      cone = mix(cone, 0.7, over);
      tilt *= 1 - 0.85 * over;
      lens = mix(lens, 1.35, over);
      lamp += 1.3 * over;
      lift -= 0.12 * over;
    } else if (event?.kind === "gild") {
      gilded = mix(-4.6, 1.5, smooth(0, 0.42, share)) - 7 * smooth(0.85, 1, share);
      lift -= 0.12 * smooth(0, 0.3, share) * smooth(1, 0.85, share);
    } else if (event?.kind === "loose") {
      set("looseOn", smooth(0, 0.08, share) * smooth(1, 0.93, share) + 0.001);
      lift -= 0.25 * smooth(0, 0.1, share) * smooth(1, 0.9, share);
    }
    set("cone", cone);
    set("lift", lift);
    set("curl", curl);
    set("ruffle", 0.5 + 0.9 * mid);
    set("gilded", gilded);
    set("heart", lamp);
    set("flow", wayAt(t) + 0.02);
    set("spin", firstTurn + wayAt(t) * 0.35 + 0.05 * beatNumber + 0.05 * (1 - Math.exp(-beatAge * 7)));
    let blaze = 0;
    for (const at of [entryAt, ...eventList.flatMap(({from, to}) => [from, to])]) if (t >= at && t < at + 3) blaze += Math.exp(-(t - at) * 2);
    if (event?.kind === "loose") blaze += 1.1 * smooth(0, 0.1, share);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1, t));

    // The eye hangs over the heart and circles slowly, in an event once round faster. Nothing here ever jumps
    let round = firstTurn + t * 0.06;
    for (const {from, to} of eventList) round += 1.3 * smooth(from, to, t);
    tilt += 0.05 * Math.sin(t * 0.33);
    const far = (isTall ? 1.9 : 1.66) + 0.09 * Math.sin(t * 0.17);
    eye.set(Math.sin(tilt) * Math.cos(round) * far, Math.sin(tilt) * Math.sin(round) * far, Math.cos(tilt) * far);
    goal.set(0, 0, 0);
    const roll = round + 1.2 + 0.1 * Math.sin(t * 0.21);
    up.set(Math.cos(roll), Math.sin(roll), 0.001).normalize();
    matrix.lookAt(eye, goal, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    set("lens", lens * (isTall ? 1.4 : 1) * (1 - 0.02 * beat));

    // The strong light stands behind the eye and wanders from one side to the other, the second light stays across from it
    const right = new THREE.Vector3(e[0], e[1], e[2]);
    const above = new THREE.Vector3(e[4], e[5], e[6]);
    const ahead = new THREE.Vector3(-e[8], -e[9], -e[10]);
    const from = Math.sin(firstTurn + t * 0.13);
    uniforms.sun.value.copy(right).multiplyScalar(0.75 * from).addScaledVector(above, 0.55).addScaledVector(ahead, -0.5).normalize();
    uniforms.against.value.copy(right).multiplyScalar(-0.95 * from).addScaledVector(above, -0.2).addScaledVector(ahead, 0.25).normalize();

    // The bottle floats into the picture from below, leans, and its ball is pressed for each breath
    set("bottleWide", 0);
    set("puff", 0);
    set("squeeze", 0);
    if (t >= bottleFrom || study === "bottle") {
      const here = study === "bottle" ? 1 : smooth(0, 1.6, t - bottleFrom);
      // So close to the eye that no petal and no thread comes before it
      const away = 0.42;
      const zoom = uniforms.lens.value * away;
      const lean = 0.12 * Math.sin(t * 0.7);
      const swing = -0.35 + 0.2 * Math.sin(t * 0.43);
      set("bottleWide", zoom * (isTall ? 0.3 : 0.36));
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
                              bottle: rounded(bottleFrom), shapes: shapeList.map(({t, cone}) => [rounded(t), cone])})};
}
