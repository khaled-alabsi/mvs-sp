// One dive without a cut through something alive that has no end, for any song: seven wet sinews wind round the eye, and each is again wound of seven.
// One of them comes near, opens like a cage, the eye slips in between two of its sinews, the other six swing away, and it is the whole world. Rings of
// bone pass round the eye, in each of them 64 teeth that play the song; on each kick a pulse of light runs down the nerves. In the loudest stretches, in
// an order picked by chance: a cold fire runs through all of it, it opens wide, or it writhes like a snake. At the end one tag of bone floats by, the only
// place with the name.
import * as THREE from "three";
import {LEVELS, SHARE} from "../kit/sevenrope-forms.js";
import {buildRope} from "../kit/sevenrope-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const LOOK_BEATS = 24;            // from one way of looking to the next
const WOUND = 0.72;               // how steeply the sinews wind
const SPIN = 0.3;                 // so much of their winding is seen turning round the eye; the rest the whole turns against it
const OPEN = 1.3;                 // how wide the hole stands round the eye
const WIDE = 1.75;                // and how wide when one of them opens
const SLIP = [0.4, 0.74];         // the part of a dive in which the eye slips into it
// turn: aside, lift: up
const LOOKS = [{turn: 0, lift: 0, lens: 1}, {turn: 0.32, lift: 0.1, lens: 1.1}, {turn: 0.05, lift: -0.22, lens: 1.25}, {turn: -0.32, lift: 0.06, lens: 1.05}, {turn: -0.1, lift: 0.24, lens: 1.18}];
const EVENT_ORDERS = [["fire", "cage", "snake"], ["cage", "snake", "fire"], ["snake", "fire", "cage"], ["fire", "snake", "cage"], ["cage", "fire", "snake"], ["snake", "cage", "fire"]];
// the night, the light at the end, the strong light, the second light
const HOURS = [
  [[0.02, 0.008, 0.05], [0.15, 1, 0.75], [0.75, 0.7, 1], [1, 0.12, 0.6]],
  [[0.0, 0.03, 0.05], [1, 0.2, 0.75], [0.6, 0.95, 1], [0.2, 0.35, 1]],
  [[0.04, 0.005, 0.03], [0.55, 1, 0.12], [0.95, 0.8, 1], [0.6, 0.08, 1]],
  [[0.01, 0.03, 0.02], [1, 0.45, 0.08], [0.7, 1, 0.9], [0.0, 0.75, 0.9]],
  [[0.025, 0.0, 0.06], [0.25, 0.45, 1], [1, 0.75, 0.85], [1, 0.26, 0.08]],
];

export function buildSevenrope({renderer, song, random}) {
  const space = buildRope(renderer);
  const {uniforms, isTall} = space;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstLook = Math.floor(random() * LOOKS.length);
  const firstTurn = random() * 6;

  // 1. The parts of the song: the way in, the end, the events in the loudest stretches
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 6 && part.level > most * 0.6)?.t ?? 10);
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

  // 2. The ways of looking, each grown out of the one before it
  const lookList = [{t: 0, ...LOOKS[2]}, {t: entryAt, ...LOOKS[firstLook]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + LOOK_BEATS; pulseList[number]?.t < endFrom - 6; number += LOOK_BEATS) {
    lookList.push({t: pulseList[number].t, ...LOOKS[(firstLook + lookList.length - 1) % LOOKS.length]});
  }
  lookList.push({t: endFrom, ...LOOKS[0]}, {t: song.seconds + 2, ...LOOKS[0]});
  const lookAt = (t) => {
    const place = clamp(lookList.findLastIndex((item) => item.t <= t), 0, lookList.length - 2);
    const [one, two] = [lookList[place], lookList[place + 1]];
    const share = smooth(one.t, two.t, t);
    return Object.fromEntries(["turn", "lift", "lens"].map((name) => [name, mix(one[name], two[name], share)]));
  };

  // 3. The dive: how many ropes deep the eye is, and how fast it flies along, in the measure of the rope it is at. Never standing still
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 8);
  }
  const depthList = [0.02];
  const speedList = [];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.25 + 0.75 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.35 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    depthList.push(depthList.at(-1) + (mix(0.05, 0.075 + 0.05 * loud, woken) * fast * slow) / STEPS);
    speedList.push((mix(0.7, 1.1 + 1.2 * loud, woken) * fast + 2.4 * pushList[step]) * slow);
  }
  // The song ends with the eye in the hole of a rope, never halfway into the next
  const endStep = Math.round(song.seconds * STEPS);
  const stretched = (Math.round(depthList[endStep]) + 0.16) / depthList[endStep];
  depthList.forEach((depth, step) => { depthList[step] = depth * stretched; });
  // How far the eye has come along each rope, in that rope's own measure, and how far the rope has turned round the eye. A rope is seen from four dives
  // before its own on, as the finest thread of the first one. It does not turn while the eye slips into it, and then stands with a gap before the eye
  const levelList = [];
  for (let level = 0; level <= depthList.at(-1) + LEVELS + 1; level += 1) {
    const from = Math.max(0, depthList.findIndex((depth) => depth > level - LEVELS - 0.2) - 1);
    let to = depthList.findIndex((depth) => depth > level + 1.1);
    if (to < 0) to = count;
    const [wayList, turnList] = [[0], [0]];
    let slipped = 0;
    for (let step = from; step < to; step += 1) {
      const way = (speedList[step] * SHARE ** (depthList[step] - level)) / STEPS;
      const into = depthList[step] - (level - 1);
      wayList.push(wayList.at(-1) + way);
      turnList.push(turnList.at(-1) + way * WOUND * SPIN * (1 - smooth(SLIP[0] - 0.14, SLIP[0], into) * smooth(SLIP[1] + 0.14, SLIP[1], into)));
      if (into <= (SLIP[0] + SLIP[1]) / 2) slipped = turnList.at(-1);
    }
    levelList.push({from, wayList, turnList, slipped});
  }
  const read = (list, at) => { const step = clamp(Math.floor(at), 0, Math.max(0, list.length - 2)); return mix(list[step], list[step + 1] ?? list[step], clamp(at - step)); };
  const levelOf = (level) => levelList[Math.min(level, levelList.length - 1)];
  const wayOf = (level, t) => read(levelOf(level).wayList, t * STEPS - levelOf(level).from);
  const turnOf = (level, t) => read(levelOf(level).turnList, t * STEPS - levelOf(level).from) - levelOf(level).slipped;

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const up = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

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
    const woken = smooth(entryAt * 0.3, entryAt + 0.3, t) * smooth(song.seconds - 0.5, endFrom, t);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = ((song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2) * mix(0.35, 1, woken);

    // The light of the part, fading from the one before
    const fresh = part ? smooth(0, 2, t - song.parts[part].t) : 1;
    const [hour, before] = [part, Math.max(0, part - 1)].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));

    // Where the dive is, and how far each rope is wound at the eye
    const depth = read(depthList, t * STEPS);
    const level = Math.floor(depth);
    const dive = depth - level;
    const whole = Math.PI * 2;
    set("dive", dive);
    set("wound", WOUND);
    for (let number = 0; number <= LEVELS; number += 1) {
      const angle = turnOf(level + number, t);
      uniforms.phases.value[number] = number ? angle - whole * Math.floor(angle / whole) : angle;
    }
    uniforms.along.value.set([wayOf(level, t), wayOf(level + 1, t)]);
    // Round the eye the seven stand open. The next one opens like a cage while the eye slips in, and closes to the hole the eye flies in; the six others go
    // away, faster and faster. An event works through a half wave over each dive, so nothing changes where one rope hands over to the next
    const over = event ? smooth(0, 0.16, share) * smooth(1, 0.84, share) : 0;
    const half = Math.sin(dive * Math.PI) ** 2;
    set("spread", mix(OPEN, WIDE, smooth(0, 0.4, dive)) + half * (0.1 * bass * woken + (event?.kind === "cage" ? 0.75 * over : 0)));
    set("opened", dive < SLIP[1] ? mix(1, 2.15, smooth(0.1, SLIP[0], dive)) : mix(2.15, OPEN, smooth(SLIP[1], 1, dive)));
    set("apart", WIDE - 1 + Math.exp(3.4 * dive) - 1);
    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", since * 11);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.7) * mix(0.4, 1, woken) : 0);
    const swing = event?.kind === "snake" ? over : 0;
    uniforms.bend.value[0].set(0.16 * Math.sin(t * 0.21 + firstTurn), 0.16 * Math.cos(t * 0.17)).multiplyScalar(1 + 4.6 * swing);
    uniforms.bend.value[1].set(0.05 * Math.cos(t * 0.31), 0.05 * Math.sin(t * 0.27 + firstTurn)).multiplyScalar(1 + 6 * swing);
    set("fireFrom", 90);
    set("fireTo", 0);
    if (event?.kind === "fire") {
      // It comes out of the light ahead, runs under the eye, and goes on behind it
      set("fireFrom", mix(30, -7, smooth(0, 0.35, share)));
      set("fireTo", mix(34, -9, smooth(0.72, 1, share)));
    }
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from}) => from)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));
    set("far_", 26);

    // The eye flies in the hole and only drifts in it a little. Nothing here ever jumps
    const look = lookAt(t);
    eye.set(0.045 * Math.sin(t * 0.37), 0.045 * Math.sin(t * 0.29 + 1), 0);
    const turn = look.turn + 0.05 * Math.sin(t * 0.19);
    const lift = look.lift + 0.04 * Math.sin(t * 0.23);
    goal.set(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)).add(eye);
    up.set(0, 1, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), firstTurn + t * 0.05);
    matrix.lookAt(eye, goal, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    const lens = look.lens * (isTall ? 1.35 : 1) * (1 - 0.02 * beat);
    set("lens", lens);

    // The strong light stands above the eye and wanders from one side to the other, the second light stays across from it
    const right = new THREE.Vector3(e[0], e[1], e[2]);
    const above = new THREE.Vector3(e[4], e[5], e[6]);
    const ahead = new THREE.Vector3(-e[8], -e[9], -e[10]);
    const from = Math.sin(firstTurn + t * 0.13);
    uniforms.sun.value.copy(right).multiplyScalar(0.45 * from).addScaledVector(above, 0.3).addScaledVector(ahead, 0.85).normalize();
    uniforms.against.value.copy(right).multiplyScalar(-0.95 * from).addScaledVector(above, -0.3).addScaledVector(ahead, -0.35).normalize();

    // The tag swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const away = 0.36;
      const zoom = lens * away;
      const lean = 0.14 * Math.sin(t * 1.3) * (1.4 - here);
      const swung = 0.3 * Math.sin(t * 0.8);
      set("tagWide", zoom * (isTall ? 0.24 : 0.27));
      uniforms.tagAt.value.copy(eye).addScaledVector(ahead, away).addScaledVector(right, zoom * (isTall ? 0 : 0.7)).addScaledVector(above, zoom * mix(-1.5, isTall ? -0.5 : -0.45, here));
      const across = right.clone().multiplyScalar(Math.cos(swung)).addScaledVector(ahead, Math.sin(swung));
      const front = ahead.clone().multiplyScalar(-Math.cos(swung)).addScaledVector(right, Math.sin(swung));
      const [x, y] = [across.clone().multiplyScalar(Math.cos(lean)).addScaledVector(above, Math.sin(lean)), above.clone().multiplyScalar(Math.cos(lean)).addScaledVector(across, -Math.sin(lean))];
      uniforms.tagTurn.value.set(x.x, x.y, x.z, y.x, y.y, y.z, front.x, front.y, front.z);
    }
    space.render(t, beat * 0.1);
  }

  const rounded = (value) => +value.toFixed(2);
  return {draw, facts: () => ({ropes: rounded(read(depthList, song.seconds * STEPS)), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from, to}) => [kind, rounded(from), rounded(to)]),
                              handsOver: Array.from({length: Math.floor(depthList.at(-1))}, (_, n) => rounded(depthList.findIndex((depth) => depth >= n + 1) / STEPS)), looks: lookList.map(({t}) => rounded(t))})};
}
