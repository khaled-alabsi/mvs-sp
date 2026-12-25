// A fall without end through suns packed full of balls, for any song: round halls, one in the next, each 1.88 times smaller, their walls of
// polished stones, brass, ice and iron with burning seams down to dust, and in each hall a sun with a ring of 64 beads. On every bar all suns
// lose a bite, and after the fourth they are lit anew. In the quiet stretches the night comes from behind, runs past the eye and freezes all
// to blue glass; the next loud stretch burns it away. In the loudest stretches, in an order picked by chance: the balls let go of each other
// and float, they are eaten kind by kind, or the fall becomes a plunge through ten halls. A small brass diving ship leads the way. At the end
// the night has eaten all but one small sun. All of it is found from the song's own analysis.
import * as THREE from "three";
import {hallAt, hallWide, neckAt, sunAt} from "../kit/sunspheres-forms.js";
import {buildMarch} from "../kit/sunspheres-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 10.5;
const VIEW_BEATS = 16;
const SHIP_WIDE = 0.05;           // of the ship, as a share of the hall it is in
// lead: how far ahead the eye looks, in halls; aside: how far to the side; ship: how far ahead of the eye the ship is, and how far beside the way
const VIEWS = {ahead: {lead: 0.55, lens: 0.75, ship: 0.3}, wide: {lead: 0.8, lens: 1.05, ship: 0.24}, wall: {lead: 0.3, aside: 1.1, lens: 0.72}, back: {lead: -0.75, lens: 0.88},
               ship: {lens: 0.46, ship: 0.05, beside: 0.21, isAtShip: true}, sun: {lens: 0.68, isAtSun: true, ship: 0.42}, chase: {lead: 0.3, lens: 0.7, ship: 0.13, beside: 0.02}};
const VIEW_ORDER = ["ahead", "sun", "wall", "wide", "ship", "ahead", "back", "chase", "wall", "sun"];
const EVENT_ORDERS = [["loose", "plunge", "eaten"], ["plunge", "eaten", "loose"], ["eaten", "loose", "plunge"], ["loose", "eaten", "plunge"], ["plunge", "loose", "eaten"], ["eaten", "plunge", "loose"]];
// The light of day and its haze, one pair for each part of the song
const DAYS = [[[1, 0.74, 0.46], [0.16, 0.035, 0.05]], [[1, 0.62, 0.6], [0.15, 0.03, 0.12]], [[0.98, 0.86, 0.6], [0.04, 0.09, 0.12]], [[1, 0.66, 0.36], [0.2, 0.05, 0.02]], [[0.9, 0.72, 0.85], [0.08, 0.03, 0.17]]];

// The stones of each such pair: brass, glass, the seams of the iron, ice, lacquer, each dark and light
const STONES = [[[0.55, 0.3, 0.1], [0.95, 0.6, 0.2], [0.75, 0.2, 0.02], [0.95, 0.5, 0.08], [1, 0.16, 0.01], [1, 0.62, 0.2], [0.05, 0.3, 0.42], [0.35, 0.75, 0.8], [0.5, 0.025, 0.02], [0.95, 0.62, 0.22]],
                [[0.42, 0.2, 0.22], [0.98, 0.62, 0.55], [0.6, 0.02, 0.22], [0.98, 0.22, 0.42], [0.9, 0.05, 0.6], [1, 0.6, 0.85], [0.12, 0.1, 0.45], [0.5, 0.5, 0.95], [0.16, 0.015, 0.2], [0.95, 0.72, 0.4]],
                [[0.2, 0.32, 0.28], [0.75, 0.9, 0.78], [0.01, 0.35, 0.22], [0.12, 0.75, 0.42], [0.02, 0.8, 0.6], [0.7, 1, 0.8], [0.55, 0.45, 0.3], [0.95, 0.88, 0.7], [0.4, 0.09, 0.02], [0.9, 0.55, 0.25]],
                [[0.5, 0.2, 0.06], [1, 0.52, 0.18], [0.7, 0.05, 0.01], [1, 0.3, 0.04], [1, 0.5, 0.02], [1, 0.9, 0.5], [0.45, 0.4, 0.34], [0.95, 0.92, 0.82], [0.03, 0.09, 0.2], [0.4, 0.75, 0.9]],
                [[0.3, 0.3, 0.42], [0.85, 0.85, 1], [0.25, 0.04, 0.6], [0.55, 0.3, 1], [0.1, 0.5, 1], [0.7, 0.95, 1], [0.6, 0.2, 0.05], [1, 0.62, 0.25], [0.02, 0.2, 0.26], [0.95, 0.8, 0.5]]];

// The way through the halls: middle, neck, middle, neck, as a smooth curve
function placeAt(u) {
  const step = Math.floor(u * 2);
  const share = u * 2 - step;
  const knot = (n) => (n % 2 === 0 ? hallAt(n / 2) : neckAt((n - 1) / 2));
  const [a, b, c, d] = [-1, 0, 1, 2].map((off) => knot(step + off));
  return [0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * share + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * share ** 2 + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * share ** 3));
}

export function buildSunspheres({renderer, song, random, study = ""}) {
  const march = buildMarch(renderer);
  const {uniforms, isTall} = march;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstDay = Math.floor(random() * DAYS.length);
  const firstView = Math.floor(random() * VIEW_ORDER.length);

  // 1. The parts of the song: the way in, the end, the stretches of the night, the events in the loudest stretches
  const endOf = (place) => song.parts[place + 1]?.t ?? song.seconds;
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 5 && part.level > most * 0.6)?.t ?? 10);
  const last = song.parts.findLastIndex((part) => part.level > most * 0.62);
  const endFrom = clamp(endOf(last), song.seconds - 16, song.seconds - 7);
  const nightList = [];
  song.parts.forEach((part, place) => {
    const to = Math.min(endOf(place), endFrom);
    if (part.t <= entryAt || part.t >= endFrom - 2 || part.level > most * 0.75 || to - part.t < 3) return;
    if (nightList.at(-1)?.to === part.t) nightList.at(-1).to = to;
    else nightList.push({from: part.t, to});
  });
  const eventList = [];
  for (const share of [0.88, 0.75, 0.6]) {
    for (const span of song.findExtremeSpans(share)) {
      const from = snapTo(Math.max(span.from, entryAt + 6));
      const to = snapTo(Math.min(span.to, from + EVENT_S, endFrom - 1));
      const isFree = eventList.every((event) => from > event.to + 9 || to < event.from - 9) && nightList.every((night) => to < night.from + 0.5 || from > night.to - 0.5);
      if (eventList.length < 3 && to - from > 6 && isFree) eventList.push({from, to});
    }
  }
  eventList.sort((one, two) => one.from - two.from).forEach((event, place) => { event.kind = eventOrder[place]; });

  // 2. The fall: slow where the song is quiet, fast where it is loud, a push on every kick
  const wayList = [0];
  const plunge = eventList.find((event) => event.kind === "plunge");
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    let speed = 0.09 + smooth(0.25, 0.85, clamp(song.read(song.intensity, t))) * 0.21;
    if (t < entryAt) speed = 0.035;
    if (plunge) speed += 0.45 * smooth(plunge.from, plunge.from + 1.5, t) * smooth(plunge.to, plunge.to - 1.2, t);
    speed = mix(speed, 0.02, smooth(endFrom - 0.5, endFrom + 3, t));
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt && kick.t < endFrom) pushed += kick.s * 0.022 * (1 - Math.exp(-(t - kick.t) * 10));
    }
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };

  // 3. The night: how many halls ahead of the eye it stands. It comes slowly from behind and burns away at once
  const nightAhead = (t) => {
    let ahead = -2.4;
    for (const {from, to} of nightList) {
      const came = smooth(from - 0.6, from + Math.min(3.2, (to - from) * 0.6), t);
      ahead = Math.max(ahead, mix(-2.4, 6.5, came * smooth(to + 0.45, to - 0.05, t)));
    }
    return Math.max(ahead, mix(-2.4, 7, smooth(endFrom - 1, endFrom + 5, t)));
  };

  // 4. The views, a new one every sixteen beats and at the start of a part
  const viewList = [];
  pulseList.filter((_, number) => number % VIEW_BEATS === 0).forEach(({t}) => {
    if (t < entryAt + 2 || t > endFrom - 3) return;
    if (eventList.some(({from, to}) => t + 3 > from && t < to)) return;
    viewList.push({t, name: VIEW_ORDER[(firstView + viewList.length) % VIEW_ORDER.length], half: random() < 0.5 ? -1 : 1});
  });
  viewList.push({t: 0, name: "ship", half: 1}, {t: snapTo(entryAt * 0.42), name: "wide", half: 1}, {t: entryAt, name: "ahead", half: 1}, {t: snapTo(endFrom), name: "chase", half: 1});
  for (const {from, to, kind} of eventList) {
    const middle = snapTo((from + to) / 2);
    if (kind === "plunge") viewList.push({t: from, name: "wide", half: 1});
    else viewList.push({t: from, name: kind === "loose" ? "wide" : "ahead", half: 1}, {t: middle, name: kind === "loose" ? "wall" : "sun", half: -1});
    viewList.push({t: to, name: "ahead", half: 1});
  }
  viewList.sort((one, two) => one.t - two.t);

  // 5. The camera. All is reckoned in the measure of the hall the eye is in, so the numbers never grow small
  const vector = (list) => new THREE.Vector3(...list);
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const up = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  function aim(t, u, view, half, since) {
    const hall = Math.floor(u);
    const inside = u - hall;
    // Every second hall is a mirror image, and all that has a left and a right is mirrored with it, so nothing jumps on the way
    const mirrored = Math.abs(hall) % 2 ? -1 : 1;
    const frameAt = (at) => {
      const place = vector(placeAt(at));
      const ahead = vector(placeAt(at + 0.06)).sub(place).normalize();
      const above = new THREE.Vector3(0, 0, mirrored).addScaledVector(ahead, -ahead.z * mirrored).normalize();
      return {place, ahead, above, aside: ahead.clone().cross(above).multiplyScalar(mirrored), wide: hallWide(at)};
    };
    const own = frameAt(inside);
    eye.copy(own.place);
    // The ship: ahead on the way, beside it where the eye looks at it from the side; closer to the middle of the way in a neck
    const roomy = mix(0.45, 1, smooth(0.14, 0.3, Math.abs(((inside + 1) % 1) - 0.5)));
    set("shipWide", 0);
    const ship = new THREE.Vector3();
    if (view.ship) {
      const place = frameAt(inside + view.ship);
      const wide = SHIP_WIDE * place.wide * (view.isAtShip ? 1.25 : 1);
      ship.copy(place.place).addScaledVector(place.aside, (view.beside ?? 0.05 * Math.sin(t * 0.7)) * half * place.wide * roomy).addScaledVector(place.above, (0.02 * Math.sin(t * 1.1) - 0.05) * place.wide);
      const nose = place.ahead.clone().addScaledVector(place.above, 0.07 * Math.sin(t * 0.9)).normalize();
      const right = nose.clone().cross(place.above).normalize().multiplyScalar(mirrored);
      const top = right.clone().cross(nose).multiplyScalar(mirrored).applyAxisAngle(nose, 0.1 * Math.sin(t * 0.6));
      const starboard = nose.clone().cross(top).multiplyScalar(mirrored);
      uniforms.shipIn.value.set(nose.x, nose.y, nose.z, top.x, top.y, top.z, starboard.x, starboard.y, starboard.z);
      uniforms.shipAt.value.copy(ship);
      set("shipWide", wide);
    }
    if (view.isAtShip) look.copy(ship).addScaledVector(own.ahead, (isTall ? 0 : 0.04) * own.wide);
    else if (view.isAtSun) {
      // The sun of this hall until the eye is past it, then the next one
      const turned = smooth(0.12, 0.42, inside);
      look.copy(vector(sunAt(0))).lerp(vector(sunAt(1)), turned).lerp(vector(placeAt(inside + 0.5)), 0.3);
    } else {
      look.set(...placeAt(inside + view.lead));
      if (view.aside) look.addScaledVector(own.aside, view.aside * half * own.wide * (1 - 0.25 * smooth(0, 7, since)));
    }
    const towards = look.clone().sub(eye).normalize();
    const roll = 0.16 * Math.sin(t * 0.23);
    up.copy(own.above).applyAxisAngle(own.ahead, roll * mirrored);
    up.addScaledVector(towards, -up.dot(towards)).normalize();
    matrix.lookAt(eye, look, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0] * mirrored, e[4], -e[8], e[1] * mirrored, e[5], -e[9], e[2] * mirrored, e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    set("hall0", hall);
    set("lens", view.lens * (isTall ? (view.isAtShip ? 2 : 1.42) : 1));
  }

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const age = Math.max(0, t - pulseList[beatNumber].t);
    const beat = pulseList[beatNumber].s * Math.exp(-age * 5.5);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const smoothed = (share) => (song.bandAt(t, share) + song.bandAt(t - 0.05, share) + song.bandAt(t - 0.11, share)) / 3;
    const bass = smoothed(0.08);
    set("time", t);
    set("bass", bass);
    set("mid", smoothed(0.45));
    set("high", smoothed(0.85));
    set("beat", beat);
    set("screw", t * 7);
    set("keepOn", 0);
    set("shipLamp", 0.8 + 0.5 * beat);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = (song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2;

    // The light of the part, fading from the one before
    const day = DAYS[(firstDay + part) % DAYS.length];
    const before = DAYS[(firstDay + Math.max(0, part - 1)) % DAYS.length];
    const fresh = smooth(0, 1.4, t - song.parts[part].t);
    const wake = mix(0.32, 1, smooth(0, entryAt * 0.9, t));
    uniforms.sunDay.value.setRGB(...day[0].map((value, i) => mix(before[0][i], value, fresh) * wake));
    uniforms.hazeDay.value.setRGB(...day[1].map((value, i) => mix(before[1][i], value, fresh) * wake));
    const [stones, stonesBefore] = [STONES[(firstDay + part) % DAYS.length], STONES[(firstDay + Math.max(0, part - 1)) % DAYS.length]];
    uniforms.stones.value.forEach((colour, number) => colour.setRGB(...stones[number].map((value, i) => mix(stonesBefore[number][i], value, fresh))));
    uniforms.sunNight.value.setRGB(0.14, 0.42, 1);
    uniforms.hazeNight.value.setRGB(0.012, 0.045, 0.17);

    // The bites: one on each bar, and on every fifth the suns are whole and blaze
    const bar = Math.floor(beatNumber / 4);
    const inBar = t - pulseList[bar * 4].t;
    const bites = t < entryAt ? 0 : bar % 5;
    set("bitten", bites ? bites - 1 + smooth(0, 0.16, inBar) : 4 * smooth(0.12, 0, inBar));
    let blaze = t > entryAt && bites === 0 ? 1.3 * Math.exp(-inBar * 1.8) : 0;
    set("bandsOn", smooth(entryAt - 0.3, entryAt + 0.4, t) * smooth(endFrom + 4, endFrom, t));

    const u = wayAt(t);
    const ahead = nightAhead(t);
    set("nightAt", u + ahead);
    // Where a night ends, all suns blaze up
    for (const {to} of nightList) if (t >= to && t < to + 3) blaze += 1.6 * Math.exp(-(t - to) * 1.6);
    if (t >= entryAt && t < entryAt + 3) blaze += 1.8 * Math.exp(-(t - entryAt) * 1.5);
    set("blaze", blaze);

    // What holds the balls: a breath on the bass, and in the events far more
    let apart = 0.015 + bass * 0.045 + beat * 0.012;
    uniforms.gone.value.fill(0);
    if (event?.kind === "loose") {
      const share = (t - event.from) / (event.to - event.from);
      apart += 0.42 * smooth(0, 0.22, share) * smooth(1, 0.93, share) * (0.86 + 0.14 * Math.cos(age * 9) * Math.exp(-age * 3));
    } else if (event?.kind === "eaten") {
      // Kind after kind goes on the bars, until one is left; at the end all are back at once
      const first = pulseList.findIndex((pulse) => pulse.t >= event.from - 0.02);
      for (let kind = 0; kind < 4; kind += 1) {
        const from = pulseList[Math.min(pulseList.length - 1, first + 2 + kind * 4)].t;
        uniforms.gone.value[(kind * 2 + 1) % 5] = smooth(from, from + 0.7, t) * smooth(event.to, event.to - 0.25, t);
      }
    }
    set("apart", apart);

    const view = viewList.findLast((item) => item.t <= t) ?? viewList[0];
    aim(t, u, VIEWS[view.name], view.half, t - view.t);
    // At the very end only one small sun is left ahead, and it goes out with the last sound
    if (t > endFrom) {
      const left = smooth(song.seconds - 0.2, song.seconds - 2.2, t);
      set("keep", Math.floor(wayAt(endFrom + 3)) + 1);
      set("keepOn", smooth(endFrom, endFrom + 3, t) * left);
      set("bitten", Math.min(uniforms.bitten.value, 1));
      uniforms.sunNight.value.multiplyScalar(left);
      uniforms.hazeNight.value.multiplyScalar(0.3 + 0.7 * left);
      set("shipLamp", 0.9 * left);
    }
    if (study === "near") {
      const number = Math.floor(t);
      set("nightAt", -99);
      aim(t, (number % 8) / 4, Object.values(VIEWS)[Math.floor(number / 8) % 7], 1, 0);
    }
    march.render(t, beat * 0.1);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, facts: () => ({halls: round(wayAt(song.seconds)), entry: round(entryAt), end: round(endFrom), nights: nightList.map(({from, to}) => [round(from), round(to)]),
                              events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]), views: viewList.map(({t, name}) => `${round(t)} ${name}`).join(", ")})};
}
