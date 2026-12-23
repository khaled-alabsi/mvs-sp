// What happens when in "Blood Riot": the strikes of the three kinds of drummers, who wakes when, how the army steps forward,
// the three extreme events, and which light and which view stand at a moment. Everything comes from the song and the seed.
import {buildRandom, clamp, mix, smooth} from "./song.js";

export const STRIDE = 1.7;                 // how far the army comes with one step
export const YARD = 186;                   // the walls stand so far from the middle
export const HERO_Z = 36;                  // where the first drummer starts
const FLOOD_S = 10.0;

const ease = (value) => value * value * (3 - 2 * value);
const before = (list, t) => {              // the last place whose time is not after t, -1 for none
  let low = 0, high = list.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (list[middle] <= t) low = middle + 1; else high = middle;
  }
  return low - 1;
};

export function planSong(song, random) {
  const beatList = song.buildPulse();
  const beatTimes = beatList.map((beat) => beat.t);
  const snap = (t) => beatTimes.reduce((best, time) => (Math.abs(time - t) < Math.abs(best - t) ? time : best), beatTimes[0]);

  // 1. The wall of the song is its loudest part; the flood stands on the largest rise of level before it
  const spanList = song.findExtremeSpans(0.9);
  const wall = spanList.reduce((best, span) => (span.to - span.from > best.to - best.from ? span : best));
  const rise = song.parts.map((part, place) => ({t: part.t, up: place ? part.level - song.parts[place - 1].level : 0}))
    .filter((part) => part.t < wall.from - 10).reduce((best, part) => (part.up > best.up ? part : best), {t: song.seconds * 0.55, up: 0});
  const flood = {name: "flood", from: snap(rise.t), to: snap(rise.t) + FLOOD_S};
  const middle = snap((wall.from + wall.to) / 2);
  const names = random() < 0.5 ? ["march", "titan"] : ["titan", "march"];
  const eventList = [flood, {name: names[0], from: snap(wall.from), to: middle}, {name: names[1], from: middle, to: wall.to}];
  const march = eventList.find((event) => event.name === "march");
  const titan = eventList.find((event) => event.name === "titan");
  const endAt = wall.to;

  // 2. The strikes: kick drummers on every beat, snare drummers on strong snares, hat drummers on hats
  // the titan climbs together, gathers himself for eight beats while the light goes out, strikes, and again every four beats
  const first = before(beatTimes, titan.from + 3.3) + 1;
  titan.gatherFrom = beatTimes[first];
  titan.strikes = beatTimes.filter((time, place) => place >= first + 8 && (place - first - 8) % 4 === 0 && time < titan.to - 0.3);
  const lastSoft = snap(song.seconds - 2.6);
  const quiet = (t) => (t > flood.from - 1.3 && t < flood.from + 1.2) || t > endAt - 0.05;
  const withShared = (list) => [...list.filter((t) => !quiet(t)), flood.from].sort((one, two) => one - two);
  const kickList = withShared(beatTimes);
  const snareList = withShared(song.pickHits(song.snares, 0.42, 0.25).map((hit) => hit.t));
  const hatList = withShared(song.pickHits(song.hats, 0.21, 0.2).map((hit) => hit.t));
  // snare and hat drummers strike with one hand after the other
  const strikeDict = {0: [kickList, kickList], 1: [snareList.filter((_, n) => n % 2 === 0), snareList.filter((_, n) => n % 2 === 1)],
                      2: [hatList.filter((_, n) => n % 2 === 0), hatList.filter((_, n) => n % 2 === 1)]};
  for (const pair of Object.values(strikeDict)) for (const list of pair) if (!list.includes(flood.from)) list.push(flood.from), list.sort((one, two) => one - two);

  // How high a hammer is (0 on the skin, 1 wound up) and how long ago it struck
  function readHammer(list, t, reach = 1) {
    const place = before(list, t);
    const last = place >= 0 ? list[place] : -10;
    const next = place + 1 < list.length ? list[place + 1] : 1e9;
    const gap = next - last;
    const down = Math.min(0.11, gap * 0.34);
    const up = Math.min(0.2, gap * 0.42);
    let lift;
    if (t >= next - down) lift = reach * (1 - ((t - (next - down)) / down) ** 2.1);
    else {
      const rebound = 0.55 * reach * (1 - (1 - clamp((t - last) / up)) ** 3);
      const windFrom = Math.max(last + up, next - down - Math.min(0.34, gap - down - up));
      lift = t < windFrom ? (gap > 1.1 ? mix(rebound, 0.5, smooth(last + up, last + up + 0.4, t)) : rebound)
        : mix(gap > 1.1 ? 0.5 : 0.55 * reach, reach, ease(clamp((t - windFrom) / Math.max(0.02, next - down - windFrom))));
    }
    return {lift, age: t - last, next};
  }

  // 3. The steps: in these stretches the army walks one step a beat; in the march it stamps forward through all of it
  const walkList = [[36, 8], [86, 9], [130, 12]].map(([second, count]) => [before(beatTimes, second) + 1, count]);
  walkList.push([before(beatTimes, march.from) + 3, Math.min(26, Math.floor((march.to - march.from) / 0.45) - 2)]);
  const stepList = walkList.sort((one, two) => one[0] - two[0]).flatMap(([first, count]) => Array.from({length: count}, (_, n) => {
    const to = beatTimes[first + n];
    const from = to - (to - beatTimes[first + n - 1]) * 0.72;
    return {from, to, high: to > march.from && to <= march.to ? 3.0 : 1.5};
  }));
  const stepEnds = stepList.map((step) => step.to);

  // Where the body and the two feet are along the way, from where the army started. A standing foot keeps its spot
  function walk(t) {
    const done = before(stepEnds, t) + 1;
    const step = stepList[done];
    const share = step && t > step.from ? ease(clamp((t - step.from) / (step.to - step.from))) : 0;
    const feet = [0, 1].map((foot) => {
      const last = (done - 1) % 2 === foot ? done - 1 : done - 2;
      const planted = last >= 0 ? (last + 1.5) * STRIDE : 0;
      const isSwinging = step && done % 2 === foot && t > step.from;
      return isSwinging ? {z: mix(planted, (done + 1.5) * STRIDE, share), y: Math.sin(Math.PI * share) * step.high} : {z: planted, y: 0};
    });
    return {body: (done + share) * STRIDE, feet, isWalking: share > 0};
  }

  // 4. Who wakes when: by the place in the queue from the first drummer outwards
  const stageList = [[0, 1, 0.1], [24, 10, 5], [47, 100, 8], [73, 260, 8], [flood.from - 3, 1200, 1.6], [144, 1e9, 5]];
  function wakeAt(rank) {
    const [second, , spread] = stageList.find(([, count]) => rank < count);
    const first = stageList[stageList.findIndex(([, count]) => rank < count) - 1]?.[1] ?? 0;
    const count = Math.min(stageList.find((stage) => rank < stage[1])[1] - first, 9000);
    return rank === 0 ? -10 : snap(second + ((rank - first) / count) * spread);
  }

  // 5. The light of each stretch
  // the magenta stretch is long for one hue: it changes on a bar near its middle to white searchlights and blue shadows
  const barAt = (from, near) => { const first = before(beatTimes, from) + 1; return beatTimes[first + 4 * Math.round((before(beatTimes, near) - first) / 4)]; };
  const lookList = [[0, "steel"], [24, "torch"], [47, "magenta"], [barAt(47, 60), "search"], [73, "white"],[flood.from, "ruby"], [flood.to - 0.6, "ice"], [121, "gold"], [132.4, "void"], [138, "storm"],
                    [march.from, "march"], [titan.from, "titan"], [endAt, "ash"]].sort((one, two) => one[0] - two[0]);
  function lookAt(t) {
    const place = Math.max(0, lookList.findLastIndex(([second]) => second <= t));
    const [second, name] = lookList[place];
    const soft = name === "ruby" || name === "ash" ? 0.35 : 1.8;
    return {name, from: place ? lookList[place - 1][1] : name, share: place ? smooth(second, second + soft, t) : 1};
  }

  // 6. The views: [type, from]. Every cut sits on a beat. Events have their own views
  const calm = [[0, "alone"], [6.5, "inside"], [11.5, "slit"], [15.5, "hammer"], [20, "hero"], [24, "waking"], [30, "row"], [36, "feet"], [41.5, "shoulder"],
                [47, "orbit"], [53, "piano"], [59.5, "hammer"], [64.5, "row"], [70, "inside"], [74, "rampart"], [79.5, "splash"], [84, "feet"], [88.5, "shoulder"],
                [92.5, "slit"], [95.5, "hero"]];
  const after = [[flood.to, "shoulder"], [115, "alongwall"], [121, "orbit"], [126.8, "hammer"], [132.4, "rampart"], [138, "piano"], [143.9, "horizon"]];
  const eventViews = {
    flood: [[0, "floodRise"], [2.3, "floodRush"], [5.0, "floodInside"], [8.0, "floodDrain"]],
    march: [[0, "marchFeet"], [3.2, "marchWall"], [8.6, "marchAbove"]],
    titan: [[0, "titanClimb"], [3.1, "titanRise"], [5.0, "titanGather"], [6.7, "titanStrike"], [9.6, "titanSky"]],
  };
  const shotList = [...calm, ...after].map(([from, type]) => ({type, from: snap(from)}));
  for (const event of eventList) {
    for (const [offset, type] of eventViews[event.name]) shotList.push({type, from: snap(event.from + (offset * (event.to - event.from)) / (event.name === "flood" ? FLOOD_S : 12.3))});
  }
  shotList.push({type: "gate", from: endAt});
  shotList.sort((one, two) => one.from - two.from);
  shotList[0].from = 0;
  const side = buildRandom(Math.floor(random() * 1e6));
  shotList.forEach((shot, place) => {
    shot.to = shotList[place + 1]?.from ?? song.seconds;
    shot.side = side() < 0.5 ? -1 : 1;
    shot.pick = side();
  });

  return {beatList, beatTimes, snap, flood, march, titan, endAt, lastSoft, eventList, strikeDict, readHammer, walk, stepList, wakeAt, lookAt, lookList,
          shotList, shotAt: (t) => shotList[Math.max(0, shotList.findLastIndex((shot) => shot.from <= t))],
          beatAt: (t) => {
            const place = Math.max(0, before(beatTimes, t));
            return {place, age: t - beatTimes[place], s: beatList[place].s};
          }};
}
