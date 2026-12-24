// The way of the two shoals through the song: how far along the great canal they are at every second, which place of the city that is,
// when the three great events come, and the path of the red and of the blue shoal. All of it is worked out once, so any second stands alone.
import {clamp, mix, smooth} from "./song.js";

const {PI, sin, cos, abs, sqrt, max, min, floor} = Math;
const RATE = 30;
// Where the places of the city begin, in shares of the song
const PLACE_LIST = [[0, "narrow"], [0.139, "great"], [0.256, "deep"], [0.367, "basin"], [0.456, "weir"], [0.522, "hall"], [0.639, "great"], [0.95, "harbour"]];
// Half the width of the great canal in each place
const WIDTH = {narrow: 6, great: 11, deep: 9, basin: 19, weir: 9, hall: 10, harbour: 80};
export const EVENT_LONG = 11.4;
export const BASIN = 24;          // the round basin of the whirl
export const WHIRL_DEEP = 17;

export function buildRoute(song, random) {
  const beatList = song.buildPulse().map((beat) => beat.t);
  const snap = (t) => beatList.reduce((best, beat) => (abs(beat - t) < abs(best - t) ? beat : best), beatList[0]);
  const seconds = song.seconds;
  const loud = (from, to) => {
    let sum = 0;
    for (let t = from; t < to; t += 0.25) sum += song.read(song.loudness, t);
    return sum / ((to - from) * 4);
  };

  // 1. The drop: the quietest part in the second half
  const partList = song.parts.map((part, index) => ({from: part.t, to: song.parts[index + 1]?.t ?? seconds, level: part.level}));
  const quiet = partList.filter((part) => part.from > seconds * 0.6 && part.from < seconds * 0.85).sort((one, two) => one.level - two.level)[0];
  const drop = {from: snap(quiet.from), to: snap(min(quiet.to, quiet.from + 7))};

  // 2. The events: the three loudest windows inside the loudest parts, apart from each other, the drop and the end
  const spanList = song.findExtremeSpans(0.8);
  console.log(`loudest spans cover ${spanList.reduce((sum, span) => sum + span.to - span.from, 0).toFixed(1)} s of the song`);
  const candidateList = spanList.flatMap((span) => {
    const list = [];
    for (let from = span.from; from + EVENT_LONG <= min(span.to, seconds * 0.95); from += 0.5) {
      const to = from + EVENT_LONG;
      if (to + 1 <= drop.from || from >= drop.to + 0.4) list.push({from, to, score: loud(from, to)});
    }
    return list;
  }).sort((one, two) => one.from - two.from);
  // the three that are loudest together, not one after the other, so that the first pick cannot crowd out the third
  let best = {score: -1, list: []};
  const pick = (start, list, score) => {
    if (score > best.score && list.length === 3) best = {score, list};
    if (list.length === 3) return;
    for (let index = start; index < candidateList.length; index += 1) {
      const one = candidateList[index];
      if (!list.length || one.from >= list.at(-1).to + 2) pick(index + 1, [...list, one], score + one.score);
    }
  };
  pick(0, [], 0);
  const windowList = best.list;
  const nameList = ["flood", "fly", "heart"].map((name) => [random(), name]).sort(([one], [two]) => one - two).map(([, name]) => name);
  const eventList = windowList.map((window, index) => ({name: nameList[index], from: snap(window.from), to: snap(window.to)}));
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);
  const fly = eventList.find((event) => event.name === "fly");
  const heart = eventList.find((event) => event.name === "heart");
  const flood = eventList.find((event) => event.name === "flood");

  // 3. How far along the canal the head of the shoals is
  const count = Math.ceil(seconds * RATE) + 90;
  const wayList = [0];
  for (let index = 1; index < count; index += 1) {
    const t = index / RATE;
    let speed = 4 + 12 * song.read(song.loudness, t);
    const still = (event) => (event ? smooth(event.from - 1.2, event.from, t) * (1 - smooth(event.to - 0.5, event.to + 1, t)) : 0);
    speed *= (1 - still(fly)) * (1 - still(heart)) * (1 - 0.92 * still(drop));
    if (flood) speed = mix(speed, 19, still(flood));
    wayList.push(wayList[index - 1] + speed / RATE);
  }
  const way = (t) => {
    const place = clamp(t * RATE, 0, count - 1.001);
    return mix(wayList[floor(place)], wayList[floor(place) + 1], place - floor(place));
  };

  // 4. The places and the width of the canal
  const placeList = PLACE_LIST.map(([share, name]) => ({name, from: share ? way(share * seconds) : -200}));
  const placeAt = (x) => placeList.findLast((place) => x >= place.from).name;
  const placeFrom = (name) => placeList.findIndex((place) => place.name === name);
  const weirX = placeList[placeFrom("weir")].from + 55;                    // far enough on that the shoals leap it in its two views
  const [hallFrom, hallTo] = [placeList[placeFrom("hall")].from, placeList[placeFrom("hall") + 1].from];
  const heartX = heart ? way(heart.from) + 4 : -1e5;
  const halfWidth = (x) => {
    let width = WIDTH[placeList[0].name];
    for (let index = 1; index < placeList.length; index += 1) width = mix(width, WIDTH[placeList[index].name], smooth(placeList[index].from - 14, placeList[index].from + 8, x));
    const away = abs(x - heartX);
    return away < BASIN ? max(width, sqrt(BASIN * BASIN - away * away)) : width;
  };
  // the ring in the air turns over streets, not over the wide basin
  const flyWish = fly ? way(fly.from) + 10 : -1e5;
  const flyX = fly && abs(flyWish - heartX) < 70 ? heartX - 80 : flyWish;
  const timeAt = (x) => {
    let [low, high] = [0, count - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (wayList[middle] < x) low = middle + 1;
      else high = middle;
    }
    return low / RATE;
  };

  // 5. The path of one shoal: [x, y, z, how wide]. `side` 0 is the red one, 1 the blue
  const weightOf = (event, t) => (event ? smooth(event.from - 1.4, event.from + 1.2, t) * (1 - smooth(event.to - 0.6, event.to + 1.6, t)) : 0);
  const pathOf = (side) => (t) => {
    const half = side ? PI : 0;
    // red leads, then blue leads
    const lead = sin(t * 0.55 + half) * 2.6;
    const x = way(t) + lead;
    const name = placeAt(x);
    const room = min(halfWidth(x), 11);
    // in the hall the shoals wind between its columns
    const inHall = smooth(hallFrom - 6, hallFrom + 4, x) * (1 - smooth(hallTo - 4, hallTo + 6, x));
    const wind = t * 1.9 + half + sin(t * 0.31) * 2;
    const around = mix(1.2, 2.6, song.read(song.loudness, t)) * clamp(room / 9);
    const depth = name === "deep" ? -6 + sin(t * 0.7) * 1.2 : name === "basin" ? -2.1 + sin(t * 0.9 + half) * 0.9 : -0.35;
    const swing = name === "basin" ? 0.55 : 0.3;
    let point = [x, depth + sin(wind) * around * 0.45, sin(t * 0.43) * room * swing + sin(t * 1.21) * 1 + cos(wind) * around,
                 name === "narrow" ? 1.4 : clamp(room * 0.3, 1.5, 3.2)];
    point[2] = mix(point[2], cos((PI * (x - hallFrom - 2)) / 4 + half) * 6.6, inHall);
    point[3] = mix(point[3], 1.3, inHall);
    // they leap clear of the water now and then, and every one of them up the weir, as salmon do
    const leap = max(0, sin(t * 0.9 + half * 1.7) - 0.82) / 0.18;
    if (name !== "deep" && name !== "basin") point[1] += leap * 2.2;
    point[1] += 3.8 * max(0, 1 - ((x - weirX - 1) / 7.5) ** 2);
    const blendTo = (target, share) => { if (share > 0) point = point.map((value, index) => mix(value, target[index], share)); };

    let share = weightOf(flood, t);
    if (share > 0) {
      const u = (t - flood.from) / (flood.to - flood.from);
      const height = waveHeight(u);
      blendTo([way(t) + 1 + lead * 1.6, height * (0.34 + 0.2 * sin(wind * 0.8)), cos(wind * 0.7) * 9, 3.4], share);
    }
    share = weightOf(fly, t);
    if (share > 0) {
      // one great turning ring over the city, half red, half blue
      const angle = (t - fly.from) * 1.55 + half;
      const centre = flyX;
      const rise = smooth(fly.from - 1, fly.from + 3, t) * (1 - smooth(fly.to - 2, fly.to + 0.5, t));
      blendTo([centre + cos(angle) * 23, mix(3, 27, rise) + sin(angle * 2 + half) * 2.5, sin(angle) * 23, 2], share);
    }
    share = weightOf(heart, t);
    if (share > 0) {
      // down into the whirl, faster and faster
      const u = clamp((t - heart.from) / (heart.to - heart.from));
      const angle = (t - heart.from) * 2 + u * u * 16 + half;
      const radius = mix(17, 6, smooth(0, 0.85, u));
      blendTo([heartX + cos(angle) * radius, whirlDepth(radius, u) + 1.2 + sin(angle * 3 + half) * 0.6, sin(angle) * radius, 1.7], share);
    }
    share = weightOf({from: drop.from, to: drop.to}, t);
    if (share > 0) blendTo([way(drop.from) - 30, -7, side ? 5 : -5, 1], share);
    // the end: both out to sea
    const out = smooth(seconds * 0.95, seconds, t);
    if (out > 0) {
      point[0] += out * out * 55;
      point[2] *= 1 - out * 0.7;
    }
    return point;
  };

  return {eventList, eventAt, drop, way, timeAt, placeAt, placeList, halfWidth, heartX, flyX, weirX, snap, beatList, red: pathOf(0), blue: pathOf(1)};
}

// How high the wall of water stands, `u` 0 to 1 through the flood
export const waveHeight = (u) => 23 * smooth(-0.07, 0.17, u) * (1 - smooth(0.78, 1.04, u)) + 1;
// How deep the whirl's face lies, `radius` from its middle, `u` 0 to 1 through the event
export const whirlDepth = (radius, u) => -WHIRL_DEEP * smooth(0.02, 0.32, u) * (1 - smooth(0.9, 1.02, u)) * Math.pow(clamp(1 - radius / BASIN), 1.7) * 1.25;
