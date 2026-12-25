// One dive without a cut into a sun, and in the sun into the next smaller one, without end, for any song. Each sun is a hollow shell of dark folded
// glass that the light in its middle breaks through. The eye goes in where the shell stands torn open, comes into a hall as wide as the sky, and in
// the hall hangs the next sun. Round each stand 64 rays that play the song; on each kick a wave of light runs out from the middle. In the loudest
// stretches, in an order picked by chance: the sun ahead flares up, the glass melts and runs, or all shells grow thin and show the suns in them. At
// the end one splinter of glass floats by, the only place with the name.
import * as THREE from "three";
import {SHELLS, TIMES} from "../kit/sunkernel-forms.js";
import {buildSuns} from "../kit/sunkernel-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const LOOK_BEATS = 24;            // from one way of looking to the next
const HOLE_OFF = 0.42;            // how far aside the opening of a shell may lie from that of the shell before it
// turn: aside, lift: up. The eye always looks inward, a little past the light
const LOOKS = [{turn: 0, lift: 0, lens: 0.85}, {turn: 0.2, lift: 0.06, lens: 0.95}, {turn: 0.05, lift: -0.15, lens: 1.05}, {turn: -0.22, lift: 0.04, lens: 0.9}, {turn: -0.08, lift: 0.16, lens: 1}];
// How a shell's glass is folded: the three sides of the box, and how fine
const FOLDS = [[0.92, 0.9, 0.93, 1.9], [0.8, 0.94, 0.86, 2.3], [0.98, 0.82, 0.92, 1.7], [0.88, 0.88, 1.02, 2.1], [1.0, 0.95, 0.8, 2.0], [0.84, 1.0, 0.9, 2.5]];
const EVENT_ORDERS = [["flare", "melt", "bare"], ["melt", "bare", "flare"], ["bare", "flare", "melt"], ["flare", "bare", "melt"], ["melt", "flare", "bare"], ["bare", "melt", "flare"]];
// the night, the light in the middle, the veins, the second light
const HOURS = [
  [[0.02, 0.006, 0.045], [1, 0.42, 0.1], [0.1, 0.9, 1], [0.35, 0.12, 1]],
  [[0.0, 0.025, 0.035], [0.45, 1, 0.75], [1, 0.1, 0.6], [0.05, 0.45, 0.9]],
  [[0.035, 0.004, 0.02], [1, 0.2, 0.5], [0.3, 1, 0.4], [0.6, 0.15, 1]],
  [[0.004, 0.014, 0.045], [0.6, 0.65, 1], [1, 0.5, 0.05], [0.0, 0.7, 0.75]],
  [[0.025, 0.012, 0.0], [1, 0.75, 0.25], [0.65, 0.1, 1], [0.9, 0.12, 0.25]],
];

export function buildSunkernel({renderer, song, random}) {
  const space = buildSuns(renderer);
  const {uniforms, isTall} = space;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstLook = Math.floor(random() * LOOKS.length);
  const firstFold = Math.floor(random() * FOLDS.length);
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

  // 2. The ways of looking, each grown out of the one before it
  const lookList = [{t: 0, ...LOOKS[0]}, {t: entryAt, ...LOOKS[firstLook]}];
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

  // 3. The dive: how many suns deep the eye is. It never stands still, and each kick pushes it on
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 7);
  }
  const depthList = [0.02];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.25 + 0.75 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.25 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    depthList.push(depthList.at(-1) + ((mix(0.04, 0.06 + 0.05 * loud, woken) * fast + 0.06 * pushList[step]) * slow) / STEPS);
  }
  // The song ends in a hall before a sun, never in the glass
  const endStep = Math.round(song.seconds * STEPS);
  const measured = (Math.round(depthList[endStep]) + 0.05) / depthList[endStep];
  depthList.forEach((depth, step) => { depthList[step] = depth * measured; });
  const depthAt = (t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(depthList[step], depthList[step + 1], clamp(at - step)); };

  // 4. Where each sun stands torn open, and how its glass is folded. The eye passes shell n at the depth n + 0.5, right through its opening
  const shellCount = Math.ceil(depthList.at(-1)) + SHELLS + 2;
  const shellList = [];
  let way = new THREE.Vector3(0, 0, 1);
  for (let number = 0; number < shellCount; number += 1) {
    const angle = random() * Math.PI * 2;
    const aside = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0).cross(way).normalize();
    if (number) way = way.clone().applyAxisAngle(aside, HOLE_OFF * (0.5 + 0.5 * random()));
    // Never so far round that the turning of the picture would show
    way.lerp(new THREE.Vector3(0, 0, 1), 0.25).normalize();
    const lean = new THREE.Quaternion().setFromAxisAngle(aside, 0.12 + 0.2 * random()).multiply(new THREE.Quaternion().setFromUnitVectors(way, new THREE.Vector3(0, 0, 1)));
    shellList.push({way, fold: FOLDS[(firstFold + number) % FOLDS.length], lean, spin: (random() - 0.5) * 0.35});
  }
  const shellOf = (number) => shellList[clamp(number, 0, shellCount - 1)];

  const eye = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const straight = new THREE.Vector3(0, 0, 1);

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
    set("hue", t * 0.012 + 0.25 * (event?.kind === "melt" ? over : 0));

    // Where the dive is. Shell 1 of the picture is the one the eye passes in this dive
    const depth = depthAt(t);
    const level = Math.floor(depth);
    const dive = depth - level;
    set("dive", dive);
    set("first", level);
    for (let place = 0; place < SHELLS; place += 1) {
      const {way: hole, fold} = shellOf(level + place - 1);
      uniforms.holes.value[place].copy(hole);
      uniforms.folds.value[place].set(fold[0] + 0.012 * bass, fold[1], fold[2] - 0.01 * bass, fold[3]);
    }
    set("thick", mix(0.3 + 0.03 * Math.sin(t * 0.4), 0.13, event?.kind === "bare" ? over : 0));
    set("melt", (event?.kind === "melt" ? over : 0) * (0.85 + 0.15 * beat));
    set("flare", event?.kind === "flare" ? over * (0.7 + 0.5 * beat) : 0);
    for (const place of [0, 1]) {
      const {lean, spin} = shellOf(level + place);
      quaternion.setFromAxisAngle(straight, t * spin).multiply(lean);
      matrix.makeRotationFromQuaternion(quaternion);
      uniforms.ringTurns.value[place].setFromMatrix4(matrix);
    }
    // The ring draws in before the eye comes to it, and the next sun's ring grows
    uniforms.ringOn.value.set([smooth(0.3, 0.12, dive), smooth(0.45, 0.85, dive)]);

    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    const near = Math.log(TIMES) * (0.5 - dive);
    set("waveAt", near - 3 + since * 7);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.5) * mix(0.35, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from}) => from)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye stands on the line from the light through the openings and only swings from one to the next between two shells
    const far = TIMES ** (0.5 - dive);
    set("far_", 9 * far);
    const [last, next] = dive < 0.5 ? [level - 1, level] : [level, level + 1];
    const swing = smooth(0.18, 0.82, dive < 0.5 ? dive + 0.5 : dive - 0.5);
    quaternion.setFromUnitVectors(shellOf(last).way, shellOf(next).way);
    eye.copy(shellOf(last).way).applyQuaternion(new THREE.Quaternion().slerp(quaternion, swing)).multiplyScalar(far);
    const look = lookAt(t);
    const turn = look.turn + 0.04 * Math.sin(t * 0.19);
    const lift = look.lift + 0.03 * Math.sin(t * 0.23);
    const inward = eye.clone().normalize().negate();
    const roll = firstTurn + t * 0.045;
    const right = new THREE.Vector3(Math.cos(roll), Math.sin(roll), 0);
    right.addScaledVector(inward, -right.dot(inward)).normalize();
    const above = new THREE.Vector3().crossVectors(right, inward);
    goal.copy(inward).addScaledVector(right, Math.tan(turn)).addScaledVector(above, Math.tan(lift)).normalize();
    // In the wider picture of a tall video the sun ahead would be small
    const lens = look.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), goal, above);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);

    // The splinter swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const [sideways, upward, ahead] = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(-e[8], -e[9], -e[10])];
      const away = 0.3 * far;
      const zoom = lens * away;
      const lean = 0.12 * Math.sin(t * 1.1) * (1.4 - here);
      const swung = 0.3 * Math.sin(t * 0.7);
      set("tagWide", zoom * (isTall ? 0.24 : 0.25));
      uniforms.tagAt.value.copy(eye).addScaledVector(ahead, away).addScaledVector(sideways, zoom * (isTall ? 0 : 0.75)).addScaledVector(upward, zoom * mix(-1.5, isTall ? -0.55 : -0.5, here));
      const across = sideways.clone().multiplyScalar(Math.cos(swung)).addScaledVector(ahead, Math.sin(swung));
      const front = ahead.clone().multiplyScalar(-Math.cos(swung)).addScaledVector(sideways, Math.sin(swung));
      const [x, y] = [across.clone().multiplyScalar(Math.cos(lean)).addScaledVector(upward, Math.sin(lean)), upward.clone().multiplyScalar(Math.cos(lean)).addScaledVector(across, -Math.sin(lean))];
      uniforms.tagTurn.value.set(x.x, x.y, x.z, y.x, y.y, y.z, front.x, front.y, front.z);
    }
    space.render(t, beat * 0.1);
  }

  const rounded = (value) => +value.toFixed(2);
  return {draw, facts: () => ({suns: rounded(depthAt(song.seconds)), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from, to}) => [kind, rounded(from), rounded(to)]),
                              handsOver: Array.from({length: Math.floor(depthList.at(-1))}, (_, n) => rounded(depthList.findIndex((depth) => depth >= n + 1) / STEPS)),
                              throughAt: Array.from({length: Math.floor(depthList.at(-1))}, (_, n) => rounded(depthList.findIndex((depth) => depth >= n + 0.5) / STEPS)), looks: lookList.map(({t}) => rounded(t))})};
}
