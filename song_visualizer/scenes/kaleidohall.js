// One fall without a cut through halls of true mirrors, for any song: in each hall a flower of glass blades that carry smaller blades, seen again
// and again in every wall, and in its heart a jewel in which the same hall stands once more. A white moth leads the way. Each part of the song
// has its own number of mirrors and its own season of colour. In the loudest stretches, in an order picked by chance: the mirrors break in rows
// and their plates show other seasons, the copies turn against the flower and take its place, or the walls swing from three to twelve and
// round to a globe. At the end the mirrors go blind, the fall slows before a jewel, the moth sits down on it, and the name shows on its lid. All
// of it is found from the song's own analysis.
import * as THREE from "three";
import {HALL_HIGH, HALL_SCALE, HALL_TWIST} from "../kit/kaleidohall-forms.js";
import {buildMirrors} from "../kit/kaleidohall-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const EVENT_S = 11;
const LOOK_BEATS = 24;            // from one way of looking to the next
const MOTH_AHEAD = 0.3;           // halls between the eye and the moth
const MOTH_WIDE = 0.085;         // of one wing, as a share of the hall it is in
const REST = 0.52;                // where in the last hall the fall ends, close over the jewel
// wide: how far beside the middle the way runs over the flower, away: how far the gaze leaves the jewel, towards the angle turn. Each is grown
// into over its whole time
const LOOKS = [{lens: 0.78, wide: 0.3, away: 0, turn: 0}, {lens: 0.88, wide: 0.42, away: 0.32, turn: 1.6}, {lens: 0.7, wide: 0.5, away: 0.12, turn: 3}, {lens: 0.98, wide: 0.24, away: 0.38, turn: 4.4},
               {lens: 0.8, wide: 0.46, away: 0.2, turn: 5.6}, {lens: 0.92, wide: 0.36, away: 0.36, turn: 6.2}];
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

export function buildKaleidohall({renderer, song, random}) {
  const mirrors = buildMirrors(renderer, random);
  const {uniforms, isTall} = mirrors;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstSeason = Math.floor(random() * SEASONS.length);
  const firstLook = Math.floor(random() * LOOKS.length);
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

  // 2. The fall: slow where the song is quiet, fast where it is loud, a push on every kick. It comes to rest only at the end, over a jewel
  const wayList = [0.12];
  let speed = 0;
  for (let step = 1; step <= endFrom * STEPS; step += 1) {
    const t = step / STEPS;
    speed = 0.055 + smooth(0.25, 0.85, clamp(song.read(song.intensity, t))) * 0.13;
    speed = mix(0.035, speed, smooth(entryAt - 1.2, entryAt + 0.6, t));
    for (const {kind, from, to} of eventList) if (kind !== "shatter") speed *= 1 - 0.35 * smooth(from - 0.5, from + 1.5, t) * smooth(to + 0.5, to - 1.5, t);
    wayList.push(wayList.at(-1) + speed / STEPS);
  }
  const pushedInAll = kickList.reduce((sum, kick) => sum + (kick.t > entryAt && kick.t < endFrom ? kick.s * 0.012 : 0), 0);
  const [slowFrom, slowFor] = [wayList.at(-1), song.seconds - endFrom];
  const least = slowFrom + pushedInAll + Math.max(0.25, (speed * slowFor) / 2.6);
  const restAt = Math.ceil(least - REST) + REST - pushedInAll;
  for (let step = 1; step <= slowFor * STEPS + 2 * STEPS; step += 1) {
    const s = Math.min(1, step / STEPS / slowFor);
    wayList.push(slowFrom + (restAt - slowFrom) * (3 * s * s - 2 * s ** 3) + speed * slowFor * (s ** 3 - 2 * s * s + s));
  }
  const wayAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, wayList.length - 2);
    let pushed = 0;
    for (const kick of kickList) {
      if (kick.t > t) break;
      if (kick.t > entryAt && kick.t < endFrom) pushed += kick.s * 0.012 * (1 - Math.exp(-(t - kick.t) * 10));
    }
    return mix(wayList[step], wayList[step + 1], t * STEPS - step) + pushed;
  };

  // 3. The ways of looking, each grown out of the one before it
  const lookList = [{t: 0, ...LOOKS[0]}, {t: entryAt, ...LOOKS[firstLook]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + LOOK_BEATS; pulseList[number]?.t < endFrom - 8; number += LOOK_BEATS) {
    const place = firstLook + lookList.length - 1;
    const look = LOOKS[place % LOOKS.length];
    lookList.push({t: pulseList[number].t, ...look, turn: look.turn + Math.PI * 2 * Math.floor(place / LOOKS.length)});      // always round the same way
  }
  const lastLook = {...LOOKS[0], turn: lookList.at(-1).turn};
  lookList.push({t: endFrom, ...lastLook}, {t: song.seconds, ...lastLook, wide: 0.12}, {t: song.seconds + 2, ...lastLook, wide: 0.12});
  const lookAt = (t) => {
    const place = clamp(lookList.findLastIndex((item) => item.t <= t), 0, lookList.length - 2);
    const [one, two] = [lookList[place], lookList[place + 1]];
    const share = smooth(one.t, two.t, t);
    return Object.fromEntries(["lens", "wide", "away", "turn"].map((name) => [name, mix(one[name], two[name], share)]));
  };

  // 4. The walls: so many for each part, and they swing from one number to the next
  const wallsAt = (t) => {
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const now = WALL_ORDER[(part + firstSeason) % WALL_ORDER.length];
    const before = WALL_ORDER[(Math.max(0, part - 1) + firstSeason) % WALL_ORDER.length];
    return mix(mix(before, now, smooth(0, 3, t - song.parts[part].t)), 5, smooth(endFrom, endFrom + 3, t));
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
  const swayAt = (u, most) => {
    const inside = u - Math.floor(u);
    const wide = most * smooth(0.04, 0.24, inside) * smooth(0.68, 0.42, inside);
    const angle = u * 2.3 + 0.8;
    return {inside, high: HALL_HIGH * HALL_SCALE ** -inside, x: Math.cos(angle) * wide, y: Math.sin(angle) * wide};
  };
  const turned = (x, y, angle) => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
  // A place of the hall `number` in the measure of the hall `own`
  const placeAt = (u, own, most) => {
    const {high, x, y} = swayAt(u, most);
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

  function aim(t, u, seen, rest) {
    const hall = Math.floor(u);
    const inside = u - hall;
    set("hall0", hall);
    eye.copy(placeAt(u, hall, seen.wide));
    const world = hall * HALL_TWIST;
    const spinUp = t * 0.05 + world;
    const above = new THREE.Vector3(Math.cos(spinUp), Math.sin(spinUp), 0);
    // The eye always falls towards the jewel, and through the mirror above and the jewel's one it looks straight ahead, so the change of halls is not seen
    const away = seen.away * smooth(0.03, 0.24, inside) * smooth(0.74, 0.46, inside);
    const gaze = new THREE.Vector3(eye.x * 0.4, eye.y * 0.4, 0).sub(eye).normalize();
    const [dx, dy] = turned(1, 0, seen.turn + world);
    gaze.x += dx * away;
    gaze.y += dy * away;
    gaze.normalize();
    point(eye, eye.clone().add(gaze), above);
    set("lens", seen.lens * (isTall ? 1.4 : 1));

    // The moth: ahead on the way; at the end it sits down on the lid of the jewel, above the name
    const far = u + MOTH_AHEAD;
    const place = placeAt(far, hall, seen.wide);
    const wide = mix(MOTH_WIDE * HALL_SCALE ** -(far - hall), 0.036, rest);
    const wobble = new THREE.Vector3(Math.sin(t * 1.7), Math.sin(t * 1.3 + 2), Math.sin(t * 2.1 + 1)).multiplyScalar(wide * 0.9 * (1 - rest));
    const right = gaze.clone().cross(up).normalize();
    place.add(wobble).lerp(above.clone().multiplyScalar(0.075).setZ(HALL_HIGH / HALL_SCALE + 0.009), rest);
    const nose = gaze.clone().multiplyScalar(0.6 * (1 - rest)).addScaledVector(right, mix(0.7, 0.25, rest) * Math.cos(t * 0.23)).addScaledVector(up, mix(0.2 * Math.sin(t * 0.9), 1, rest));
    const top = up.clone().multiplyScalar(1 - rest).addScaledVector(gaze, -0.7);
    // The lid: which way its letters stand, in the jewel's own measure
    const [ux, uy] = turned(above.x, above.y, HALL_TWIST);
    uniforms.lidUp.value.set(ux, uy);
    // Inside the jewel it belongs to the next hall
    const [jx, jy] = turned(place.x, place.y, HALL_TWIST);
    const isDeeper = Math.abs(place.z) * HALL_SCALE < HALL_HIGH && uniforms.walls.value.slice(0, uniforms.wallCount.value).every((wall) => (jx * wall.x + jy * wall.y + place.z * wall.z) * HALL_SCALE < wall.w);
    if (isDeeper) {
      const spin = (v) => new THREE.Vector3(...turned(v.x, v.y, HALL_TWIST), v.z);
      setMoth(new THREE.Vector3(jx, jy, place.z).multiplyScalar(HALL_SCALE), spin(nose), spin(top), wide * HALL_SCALE, 1);
    } else setMoth(place, nose, top, wide, 0);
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
    const fresh = smooth(0, 2, t - song.parts[part].t);
    set("season", firstSeason + Math.max(0, part - 1));
    set("seasonShare", part === 0 ? 0 : fresh);
    set("wake", mix(0.75, 1.05, smooth(0, entryAt, t)));
    let blaze = 0;
    for (const at of [entryAt, ...eventList.flatMap(({from, to}) => [from, to])]) if (t >= at && t < at + 3) blaze += 0.7 * smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.6);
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
      set("broken", smooth(1, 0.86, share));
      set("brokenRow", clamp((beatNumber - first + smooth(0, 0.12, age)) / 8, 0, 1) * 1.1);
    } else if (event?.kind === "other") {
      // The copies whirl the other way and go through all five seasons; the flower itself is gone for a while. It has seven folds, so after so many
      // sevenths of a turn all copies stand again as it does
      copyTurn = ((Math.PI * 2) / 7) * 20 * smooth(0, 1, share);
      own = 1 - smooth(0.28, 0.44, share) * smooth(0.92, 0.76, share);
      shift = 5 * smooth(0, 1, share);
    } else if (event?.kind === "angle") {
      const steps = [3, 5, 6, 7, 9, 10, 12];
      const place = clamp(share / 0.62) * (steps.length - 1);
      const from = Math.min(Math.floor(place), steps.length - 2);
      const swung = mix(steps[from], steps[from + 1], smooth(0.2, 0.8, place - from));
      count = mix(mix(count, swung, smooth(0, 0.12, share)), count, smooth(0.84, 1, share));
      taper = mix(taper, 0.36, smooth(0.5, 0.72, share) * smooth(0.98, 0.9, share));
    }
    setWalls(count, taper * smooth(endFrom + 3, endFrom, t));
    set("spin", spin);
    set("spinCopy", spin - copyTurn);
    set("own", own);
    set("copyShift", shift);
    // At the end the mirrors go blind, the lid of the last jewel closes, and the moth sits down on it
    const slow = song.seconds - endFrom;
    const rest = smooth(song.seconds - slow * 0.5, song.seconds - slow * 0.22, t);
    set("plain", smooth(endFrom + slow * 0.2, song.seconds - slow * 0.15, t));
    set("nameOn", smooth(song.seconds - slow * 0.55, song.seconds - slow * 0.25, t));
    set("flap", mix(0.35 + 0.8 * Math.sin(t * 15) * (0.55 + 0.45 * Math.sin(t * 0.8)), 0.2 + 0.14 * Math.sin(t * 1.4), rest));
    if (t > song.seconds - 1.8) set("wake", 1.05 * smooth(song.seconds, song.seconds - 1.8, t));
    aim(t, wayAt(t), lookAt(t), rest);
    mirrors.render(t, beat * 0.1);
  }

  const round = (value) => +value.toFixed(2);
  return {draw, facts: () => ({halls: round(wayAt(song.seconds)), entry: round(entryAt), end: round(endFrom), events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]),
                              rest: round(wayAt(song.seconds) % 1), looks: lookList.map(({t}) => round(t))})};
}
