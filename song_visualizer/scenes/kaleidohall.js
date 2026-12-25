// A fall without end through halls of true mirrors, for any song: in each hall a flower of glass blades that carry smaller blades, seen again
// and again in every wall, and in its heart a jewel in which the same hall stands once more. A white moth leads the way. Each part of the song
// has its own number of mirrors and its own season of colour. In the loudest stretches, in an order picked by chance: the mirrors break in rows
// and their plates show other seasons, the copies turn against the flower and take its place, or the walls swing from three to twelve and
// round to a globe. At the end the mirrors go blind and the moth sits on one, with no copy. All of it is found from the song's own analysis.
import * as THREE from "three";
import {HALL_HIGH, HALL_SCALE, HALL_TWIST} from "../kit/kaleidohall-forms.js";
import {buildMirrors} from "../kit/kaleidohall-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 11;
const VIEW_BEATS = 16;
const MOTH_AHEAD = 0.3;           // halls between the eye and the moth
const MOTH_WIDE = 0.085;         // of one wing, as a share of the hall it is in
// What the eye looks at: the jewel ahead, along the walls, the flower from the side, its far blades from close by
const VIEW_ORDER = ["ahead", "flower", "along", "ahead", "low", "flower", "along"];
const LENSES = {ahead: 0.78, flower: 0.6, along: 0.82, low: 0.5};
const EVENT_ORDERS = [["shatter", "other", "angle"], ["angle", "shatter", "other"], ["other", "angle", "shatter"], ["shatter", "angle", "other"], ["other", "shatter", "angle"], ["angle", "other", "shatter"]];
const WALL_ORDER = [5, 3, 7, 5, 9, 6, 3, 7];
// haze, lamp, great blades dark and light, small blades dark and light
const SEASONS = [
  [[0.05, 0.075, 0.16], [1, 0.86, 0.66], [0.55, 0.03, 0.01], [1, 0.33, 0.05], [0.0, 0.2, 0.26], [0.12, 0.85, 0.8]],
  [[0.13, 0.03, 0.1], [1, 0.74, 0.7], [0.3, 0.0, 0.2], [1, 0.12, 0.42], [0.5, 0.22, 0.02], [1, 0.75, 0.25]],
  [[0.02, 0.1, 0.1], [0.95, 0.95, 0.75], [0.0, 0.2, 0.09], [0.35, 0.9, 0.3], [0.5, 0.04, 0.03], [1, 0.42, 0.3]],
  [[0.07, 0.035, 0.17], [0.85, 0.82, 1], [0.1, 0.02, 0.45], [0.5, 0.32, 1], [0.0, 0.28, 0.42], [0.35, 0.85, 1]],
  [[0.15, 0.07, 0.02], [1, 0.8, 0.5], [0.42, 0.13, 0.0], [1, 0.68, 0.12], [0.02, 0.08, 0.4], [0.25, 0.5, 1]],
];

export function buildKaleidohall({renderer, song, random, study = ""}) {
  const mirrors = buildMirrors(renderer, random);
  const {uniforms, isTall} = mirrors;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstSeason = Math.floor(random() * SEASONS.length);
  const firstView = Math.floor(random() * VIEW_ORDER.length);
  SEASONS.flat().forEach((colour, place) => uniforms.colours.value[place].setRGB(...colour));

  // 1. The parts of the song: the way in, the end, the events in the loudest stretches
  const endOf = (place) => song.parts[place + 1]?.t ?? song.seconds;
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 5 && part.level > most * 0.6)?.t ?? 10);
  const last = song.parts.findLastIndex((part) => part.level > most * 0.62);
  const endFrom = clamp(endOf(last), song.seconds - 16, song.seconds - 7);
  const eventList = [];
  for (const share of [0.88, 0.75, 0.6]) {
    for (const span of song.findExtremeSpans(share)) {
      const from = snapTo(Math.max(span.from, entryAt + 8));
      const to = snapTo(Math.min(span.to, from + EVENT_S, endFrom - 1));
      if (eventList.length < 3 && to - from > 6.5 && eventList.every((event) => from > event.to + 9 || to < event.from - 9)) eventList.push({from, to});
    }
  }
  eventList.sort((one, two) => one.from - two.from).forEach((event, place) => { event.kind = eventOrder[place]; });

  // 2. The fall: slow where the song is quiet, fast where it is loud, a push on every kick
  const wayList = [0.12];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    let speed = 0.045 + smooth(0.25, 0.85, clamp(song.read(song.intensity, t))) * 0.13;
    if (t < entryAt) speed = 0.03;
    const event = eventList.find((item) => t >= item.from && t < item.to);
    if (event?.kind === "other" || event?.kind === "angle") speed *= 0.6;
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt) pushed += kick.s * 0.012 * (1 - Math.exp(-(t - kick.t) * 10));
    }
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };

  // 3. The views, a new one every sixteen beats and round the events
  const viewList = [];
  pulseList.filter((_, number) => number % VIEW_BEATS === 0).forEach(({t}) => {
    if (t < entryAt + 2 || t > endFrom - 3) return;
    if (eventList.some(({from, to}) => t + 3 > from && t < to + 2)) return;
    viewList.push({t, name: VIEW_ORDER[(firstView + viewList.length) % VIEW_ORDER.length], half: random() < 0.5 ? -1 : 1});
  });
  viewList.push({t: 0, name: "flower", half: 1}, {t: snapTo(entryAt * 0.5), name: "along", half: -1}, {t: entryAt, name: "ahead", half: 1});
  for (const {from, to, kind} of eventList) {
    const middle = snapTo((from + to) / 2);
    viewList.push({t: from, name: kind === "other" ? "flower" : "along", half: 1}, {t: middle, name: kind === "other" ? "along" : "ahead", half: -1}, {t: to, name: "ahead", half: 1});
  }
  viewList.sort((one, two) => one.t - two.t);

  // 4. The walls: so many for each part, and they swing from one number to the next
  const wallsAt = (t) => {
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const now = WALL_ORDER[(part + firstSeason) % WALL_ORDER.length];
    const before = WALL_ORDER[(Math.max(0, part - 1) + firstSeason) % WALL_ORDER.length];
    return mix(before, now, smooth(0, 0.7, t - song.parts[part].t));
  };
  function setWalls(count, taper) {
    const whole = Math.ceil(count - 1e-4);
    set("wallCount", whole);
    const long = Math.hypot(1, taper);
    for (let number = 0; number < whole; number += 1) {
      const angle = (number * Math.PI * 2) / count;
      uniforms.walls.value[number].set(Math.cos(angle) / long, Math.sin(angle) / long, taper / long, 1 / long);
    }
  }

  // 5. The way in the hall `Math.floor(u)`: from the mirror above down to the jewel, wide round the flower on the way. The angle is the world's
  const swayAt = (u) => {
    const inside = u - Math.floor(u);
    const wide = 0.5 * smooth(0.04, 0.24, inside) * smooth(0.68, 0.42, inside);
    const angle = u * 2.3 + 0.8;
    return {inside, high: HALL_HIGH * HALL_SCALE ** -inside, x: Math.cos(angle) * wide, y: Math.sin(angle) * wide};
  };
  const turned = (x, y, angle) => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
  // A place of the hall `number` in the measure of the hall `own`
  const placeAt = (u, own) => {
    const {high, x, y} = swayAt(u);
    const deeper = Math.floor(u) - own;
    const [a, b] = turned(x, y, own * HALL_TWIST);
    return new THREE.Vector3(a, b, high).multiplyScalar(HALL_SCALE ** -deeper);
  };

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const up = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const point = (from, to, above) => {
    up.copy(above).addScaledVector(look.copy(to).sub(from).normalize(), -above.dot(look));
    if (up.lengthSq() < 1e-6) up.set(1, 0, 0);
    matrix.lookAt(from, to, up.normalize());
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
  };
  const setMoth = (place, ahead, above, wide, hall) => {
    const nose = ahead.clone().normalize();
    const side = above.clone().cross(nose).normalize();
    const top = nose.clone().cross(side);
    uniforms.mothIn.value.set(nose.x, nose.y, nose.z, side.x, side.y, side.z, top.x, top.y, top.z);
    uniforms.mothAt.value.copy(place);
    set("mothWide", wide);
    set("mothHall", hall);
  };

  function aim(t, u, view, since) {
    const hall = Math.floor(u);
    const inside = u - hall;
    set("hall0", hall);
    eye.copy(placeAt(u, hall));
    const world = hall * HALL_TWIST;
    const spinUp = t * 0.05 * view.half + world;
    const above = new THREE.Vector3(Math.cos(spinUp), Math.sin(spinUp), 0);
    // Through the mirror above and through the jewel's one the eye always looks straight ahead, so the change of halls is not seen
    const away = smooth(0.03, 0.2, inside) * smooth(0.74, 0.5, inside);
    const ahead = new THREE.Vector3(eye.x * 0.4, eye.y * 0.4, 0);
    const target = ahead.clone();
    const [dx, dy] = turned(1, 0, t * 0.06 * view.half + u * 2.3 + 2.2 + world);
    if (view.name === "flower") target.set(0, 0, 0.04);
    if (view.name === "along") target.set(eye.x + dx, eye.y + dy, eye.z - 0.66 - 0.12 * smooth(0, 6, since));
    if (view.name === "low") target.set(-eye.x * 0.7, -eye.y * 0.7, 0.12);              // close over the blades
    // The turn from one aim to the other goes over the side, never through the eye itself
    const one = ahead.clone().sub(eye).normalize();
    const two = target.clone().sub(eye).normalize();
    const gaze = one.lerp(two, away).normalize();
    const standing = new THREE.Vector3(0, 0, 1).lerp(above, clamp(1 - away * 1.2 + Math.abs(gaze.z) * 0.6)).normalize();
    const goal = eye.clone().add(gaze);
    const at = {gaze, standing};
    point(eye, goal, standing);
    set("lens", mix(LENSES.ahead, LENSES[view.name], away) * (isTall ? 1.4 : 1));

    // The moth: ahead on the way, or beside the eye where that looks away from the way
    const far = u + MOTH_AHEAD;
    const place = placeAt(far, hall);
    const wide = MOTH_WIDE * HALL_SCALE ** -(far - hall);
    const wobble = new THREE.Vector3(Math.sin(t * 1.7), Math.sin(t * 1.3 + 2), Math.sin(t * 2.1 + 1)).multiplyScalar(wide * 0.9);
    const right = gaze.clone().cross(uniforms.eye.value.copy(up)).normalize();
    const beside = eye.clone().addScaledVector(gaze, 0.34).addScaledVector(right, 0.13 * view.half * (isTall ? 0.5 : 1)).addScaledVector(up, -0.05);
    place.lerp(beside, away * (view.name === "ahead" ? 0 : 1)).add(wobble);
    const nose = at.gaze.clone().multiplyScalar(0.6).addScaledVector(right, 0.7 * view.half).addScaledVector(up, 0.2 * Math.sin(t * 0.9));
    const top = up.clone().addScaledVector(at.gaze, -0.7);
    // Inside the jewel it belongs to the next hall
    const [jx, jy] = turned(place.x, place.y, HALL_TWIST);
    const isDeeper = Math.abs(place.z) * HALL_SCALE < HALL_HIGH && uniforms.walls.value.slice(0, uniforms.wallCount.value).every((wall) => (jx * wall.x + jy * wall.y + place.z * wall.z) * HALL_SCALE < wall.w);
    if (isDeeper) {
      const spin = (v) => new THREE.Vector3(...turned(v.x, v.y, HALL_TWIST), v.z);
      setMoth(new THREE.Vector3(jx, jy, place.z).multiplyScalar(HALL_SCALE), spin(nose), spin(top), wide * HALL_SCALE, 1);
    } else setMoth(place, nose, top, wide, 0);
    uniforms.eye.value.copy(eye);
  }

  // The last picture: one blind mirror close by, the moth on it, below it the brass rod with the name
  function aimEnd(t) {
    const share = smooth(endFrom, song.seconds, t);
    set("hall0", Math.floor(wayAt(endFrom)));
    eye.set(mix(0.42, 0.62, share), mix(0.2, 0.05, share), mix(-0.72, -1.02, share));
    point(eye, new THREE.Vector3(1, -0.01, mix(-1.05, -1.15, share)), new THREE.Vector3(0, 0, 1));
    set("lens", isTall ? 0.7 : 0.36);
    const rest = smooth(endFrom + 1, endFrom + 3.6, t);
    const place = new THREE.Vector3(mix(0.72, 0.985, rest), mix(-0.3, -0.005, rest) + 0.03 * Math.sin(t * 2) * (1 - rest), mix(-0.8, -1.13, rest));
    setMoth(place, new THREE.Vector3(0.1 * (1 - rest), 0.5 * (1 - rest) + 0.12, 1), new THREE.Vector3(-1, 0, 0.1), 0.062, 0);
    set("flap", mix(0.75 * Math.sin(t * 17), 0.16 + 0.12 * Math.sin(t * 1.4), rest));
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
    const loud = smooth(0.15, 0.75, (song.read(song.intensity, t) + song.read(song.intensity, t - 0.4) + song.read(song.intensity, t + 0.4)) / 3);
    const woken = smooth(entryAt - 0.4, entryAt + 0.5, t);
    set("time", t);
    set("bass", bass);
    set("mid", mid);
    set("high", high);
    set("beat", beat);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = (song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2;

    // The season of the part, fading from the one before
    const fresh = smooth(0, 1.1, t - song.parts[part].t);
    set("season", firstSeason + Math.max(0, part - 1));
    set("seasonShare", part === 0 ? 0 : fresh);
    set("wake", mix(0.75, 1.05, smooth(0, entryAt, t)));
    let blaze = 0;
    for (const at of [entryAt, ...eventList.flatMap(({from, to}) => [from, to])]) if (t >= at && t < at + 3) blaze += 1.5 * Math.exp(-(t - at) * 2);
    set("blaze", blaze);

    // The flower: a bud before the song comes in, then it opens and closes with the loudness and jumps on the beat
    const open = mix(0.06, mix(0.45, 1, loud), woken);
    set("tiltOut", mix(1.05, 0.08, open) + beat * 0.12);
    set("tiltIn", mix(1.25, 0.62, open) - beat * 0.16);
    set("fold", 0.62 + 0.34 * Math.sin(t * 0.17 + 1) + bass * 0.3);
    set("curl", 0.12 + 0.22 * Math.sin(t * 0.13) + mid * 0.22);
    set("bladeWide", 0.13 + high * 0.03);
    set("grow", mix(0.86, 1, open) + beat * 0.03);
    const spin = t * 0.09 + beatNumber * 0.045 + 0.045 * (1 - Math.exp(-age * 9));
    let count = wallsAt(t);
    let taper = 0.05 * Math.sin(t * 0.21);
    let own = 1, copyTurn = 0, shift = 0;
    set("broken", 0);
    set("brokenRow", 0);
    if (event?.kind === "shatter") {
      // Row after row breaks on the beats, and all is whole again at the end
      const first = pulseList.findIndex((pulse) => pulse.t >= event.from - 0.02);
      set("broken", smooth(1, 0.95, share));
      set("brokenRow", clamp((beatNumber - first + smooth(0, 0.12, age)) / 8, 0, 1) * 1.1);
    } else if (event?.kind === "other") {
      // The copies whirl the other way, and on every second beat all of them put on another season; the flower itself is gone for a while. It has
      // seven folds, so after so many sevenths of a turn all copies stand again as it does
      copyTurn = ((Math.PI * 2) / 7) * 20 * smooth(0, 1, share);
      own = 1 - smooth(0.36, 0.42, share) * smooth(0.86, 0.8, share);
      const first = pulseList.findIndex((pulse) => pulse.t >= event.from - 0.02);
      if (share < 0.94) shift = 1 + (Math.floor((beatNumber - first) / 2) % 4);
    } else if (event?.kind === "angle") {
      const steps = [3, 5, 6, 7, 9, 10, 12];
      const place = clamp(share / 0.62) * (steps.length - 1);
      const from = Math.min(Math.floor(place), steps.length - 2);
      const swung = mix(steps[from], steps[from + 1], smooth(0.2, 0.8, place - from));
      count = mix(mix(count, swung, smooth(0, 0.05, share)), count, smooth(0.94, 1, share));
      taper = mix(taper, 0.36, smooth(0.5, 0.72, share) * smooth(0.98, 0.9, share));
    }
    setWalls(count, taper);
    set("spin", spin);
    set("spinCopy", spin - copyTurn);
    set("own", own);
    set("copyShift", shift);
    set("plain", 0);
    set("flap", 0.35 + 0.8 * Math.sin(t * 15) * (0.55 + 0.45 * Math.sin(t * 0.8)));

    if (t >= endFrom) {
      setWalls(5, 0);
      set("plain", 0.02 + 0.98 * smooth(endFrom + 0.5, endFrom + 8, t));
      set("own", 1);
      aimEnd(t);
      set("wake", smooth(song.seconds, song.seconds - 1.8, t));
    } else {
      const view = viewList.findLast((item) => item.t <= t) ?? viewList[0];
      aim(t, wayAt(t), view, t - view.t);
    }
    if (study === "near") {
      const number = Math.floor(t);
      setWalls([3, 5, 7, 12][Math.floor(number / 8) % 4], 0);
      aim(t, (number % 8) / 8 + 0.03, {name: ["flower", "along", "above", "ahead"][Math.floor(number / 32) % 4], half: 1}, 2);
    }
    mirrors.render(t, beat * 0.1);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, facts: () => ({halls: round(wayAt(song.seconds)), entry: round(entryAt), end: round(endFrom), events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]),
                              views: viewList.map(({t, name}) => `${round(t)} ${name}`).join(", ")})};
}
