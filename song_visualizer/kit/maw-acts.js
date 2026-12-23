// What the beast of "Devour" does at any moment: when each part of the song begins, what he eats and on which beat, how he walks and
// gallops, and how head, jaw and body move through a bite. Everything is a function of the time.
import * as THREE from "three";
import {HEAD_REST, MOUTH, PAW_REST} from "./maw-beast.js";
import {clamp, mix, smooth} from "./song.js";

const GAIT = {          // phase a beat, share of it on the ground, length of a whole stride, lift, and when each foot's stride begins
  stand: {rate: 0},
  walk: {rate: 0.25, duty: 0.75, cycle: 9.6, lift: 1.9, offset: [0.75, 0.25, 0.5, 0]},
  heavy: {rate: 0.125, duty: 0.75, cycle: 10.4, lift: 2.2, offset: [0.75, 0.25, 0.5, 0]},
  gallop: {rate: 1, duty: 0.36, cycle: 22, lift: 3.2, offset: [0.5, 0.64, 0.0, 0.12]},
};
const STYLE = {yard: "walk", motorway: "gallop", rail: "walk", power: "heavy", harbour: "heavy"};
export const SIZES = {yard: "dog", motorway: "truck", rail: "house", power: "tower", harbour: "mountain"};

export function planSong(song, random) {
  const pulseList = song.buildPulse();
  const gaps = pulseList.slice(1).map((pulse, i) => pulse.t - pulseList[i].t).sort((a, b) => a - b);
  const period = gaps[Math.floor(gaps.length / 2)];
  const numberAt = (t) => Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
  const nearNumber = (t) => pulseList.reduce((best, pulse, i) => (Math.abs(pulse.t - t) < Math.abs(pulseList[best].t - t) ? i : best), 0);
  const timeOf = (number) => {
    const i = clamp(Math.floor(number), 0, pulseList.length - 1);
    const next = pulseList[i + 1]?.t ?? pulseList[i].t + period;
    return pulseList[i].t + (next - pulseList[i].t) * (number - i);
  };
  const musicAt = (t) => {                     // beats counted from the first, with the share of the running one
    const i = numberAt(t);
    const next = pulseList[i + 1]?.t ?? pulseList[i].t + period;
    return i + (t - pulseList[i].t) / (next - pulseList[i].t);
  };

  // the extreme events take the longest of the song's peaks: a lower share only when that is too short for three
  const spansOf = (share) => song.findExtremeSpans(share).sort((a, b) => (b.to - b.from) - (a.to - a.from));
  let span = spansOf(0.9)[0];
  if (span.to - span.from < 30) span = spansOf(0.8)[0];
  const eventFrom = nearNumber(span.from);
  const eventEnd = nearNumber(Math.min(span.to - 1.2, song.seconds - 3.4));
  const third = (eventEnd - eventFrom) / 3;
  const first = random() < 0.5 ? ["swallow", "storm"] : ["storm", "swallow"];
  const names = [...first, "moon"];

  // the calm chapters before them, begun where the song's parts begin
  const starts = [["yard", 0], ["motorway", 26.2], ["rail", 60.4], ["power", 92.7], ["harbour", 119.5]].map(([name, at]) => {
    const own = name === "yard" ? 0 : (name === "harbour" ? 119.5 : at) / 1;
    const part = song.parts.reduce((best, one) => (Math.abs(one.t - own) < Math.abs(best.t - own) ? one : best), song.parts[0]);
    const share = own / 179.3;                                  // the same places in a song of another length
    const spot = Math.abs(part.t - share * song.seconds) < 6 ? part.t : share * song.seconds;
    return {name, number: name === "yard" ? 0 : nearNumber(spot)};
  });
  const chapters = [...starts, ...names.map((name, i) => ({name, number: Math.round(eventFrom + third * i), isEvent: true})), {name: "end", number: eventEnd}];
  chapters.forEach((chapter, i) => {
    chapter.from = chapter.number === 0 ? 0 : timeOf(chapter.number);
    chapter.until = chapters[i + 1]?.number ?? numberAt(song.seconds) + 2;
    chapter.beats = chapter.until - chapter.number;
    chapter.to = chapters[i + 1] ? timeOf(chapters[i + 1].number) : song.seconds;
  });
  const chapterOf = Object.fromEntries(chapters.map((chapter) => [chapter.name, chapter]));

  // the meals: {name, at: beat number, t, kind, toss}
  const meals = [];
  const serve = (name, offset, kind, more = {}) => {
    const chapter = chapterOf[name];
    if (offset > chapter.beats - 7) return;
    meals.push({place: name, at: chapter.number + offset, t: timeOf(chapter.number + offset), kind, ...more});
  };
  const spread = (name, shares) => shares.map((share) => Math.round(share * chapterOf[name].beats / 4) * 4);
  spread("yard", [0.29, 0.5, 0.7, 0.85]).forEach((offset, i) => serve("yard", offset, i % 2 ? "bike" : "can", {toss: i > 0, number: i}));
  spread("motorway", [0.17, 0.33, 0.49, 0.65, 0.81]).forEach((offset, i) => serve("motorway", offset, "car", {toss: i % 2 === 1, number: i}));             // the artist's name stands once, on the hull on his flank
  spread("rail", [0.33, 0.73]).forEach((offset, i) => serve("rail", offset, "train", {toss: false, number: i}));
  spread("power", [0.34, 0.7]).forEach((offset, i) => serve("power", offset, "drink", {long: i ? 10 : 14, number: i}));
  spread("harbour", [0.22, 0.6]).forEach((offset, i) => serve("harbour", offset, i ? "stadium" : "ship", {toss: false, number: i}));
  meals.sort((a, b) => a.at - b.at);

  // the gait, worked out beat by beat: how far each foot's stride has come, and which gait
  const phaseList = [0], styleList = [];
  let chapterNow = null, phase = 0;
  const total = numberAt(song.seconds) + 3;
  for (let number = 0; number < total; number += 1) {
    const chapter = chapters.findLast((one) => one.number <= number);
    if (chapter !== chapterNow) { chapterNow = chapter; phase = 0; phaseList[number] = 0; }
    const offset = number - chapter.number;
    let style = STYLE[chapter.name] ?? "stand";
    if (style !== "gallop") {
      if (chapter.name === "yard" && offset < 10) style = "stand";
      if (chapter.name !== "yard" && offset < 6) style = "stand";                                  // he roars at his new size
      if (chapter.name === "rail" && offset >= chapter.beats * 0.24) style = "stand";
      if (chapter.name === "power" && offset >= chapter.beats * 0.3) style = "stand";
      if (meals.some((meal) => meal.place === chapter.name && number >= meal.at - 2 && number < meal.at + (meal.long ?? 6))) style = "stand";
      // a foot in the air is set down before he stands
      if (style === "stand" && Math.abs(phase * 4 - Math.round(phase * 4)) > 0.01) style = styleList[number - 1] ?? "stand";
    }
    styleList[number] = style;
    phaseList[number] = phase;
    phase += GAIT[style].rate;
    phaseList[number + 1] = phase;
  }

  const chapterAt = (t) => chapters.findLast((chapter) => t >= chapter.from - 1e-3) ?? chapters[0];

  function gaitAt(t) {
    const music = musicAt(t);
    const number = Math.floor(music), share = music - number;
    const chapter = chapterAt(t);
    const style = styleList[number] ?? "stand";
    const own = phaseList[number] ?? 0;
    const step = GAIT[style].rate;
    const phase = own + step * share;
    // the last gait that moved shapes the standing feet, so nothing jumps when he stops
    let shaped = style;
    for (let back = number; back >= chapter.number && shaped === "stand"; back -= 1) shaped = styleList[back];
    if (shaped === "stand") shaped = STYLE[chapter.name] ?? "walk";
    const gait = GAIT[shaped];
    const long = gait.duty * gait.cycle;
    const moving = style !== "stand";
    let distance = phase * gait.cycle;
    const paws = PAW_REST.map(([x, z], n) => {
      const local = (((phase + gait.offset[n]) % 1) + 1) % 1;
      if (local < gait.duty) return new THREE.Vector3(x, 0, z + long * (0.5 - local / gait.duty));
      const swing = (local - gait.duty) / (1 - gait.duty);
      return new THREE.Vector3(x, Math.sin(Math.PI * swing) ** 0.85 * gait.lift, z + long * (-0.5 + swing * swing * (3 - 2 * swing)));
    });
    // beats since each foot came down, for the dust under it
    const landed = moving ? PAW_REST.map((_, n) => ((((phase + gait.offset[n]) % 1) + 1) % 1) / gait.rate) : [9, 9, 9, 9];
    return {paws, distance, style, moving, phase, landed};
  }

  return {pulseList, period, numberAt, nearNumber, timeOf, musicAt, chapters, chapterOf, chapterAt, meals, gaitAt, span};
}

// ---- how head and body go ----

const AXIS = new THREE.Euler();
const offset = new THREE.Vector3();
// where the head's own point must be, so that the mouth is at `mouth`
export function headFor(mouth, pitch, yaw, jaw) {
  offset.copy(MOUTH).setY(MOUTH.y - jaw * 0.9).applyEuler(AXIS.set(pitch, yaw, 0, "YXZ"));
  return new THREE.Vector3(...mouth).sub(offset);
}
export function mouthOf(state) {
  return offset.copy(MOUTH).setY(MOUTH.y - state.jaw * 0.9).applyEuler(AXIS.set(state.pitch, state.yaw, state.roll ?? 0, "YXZ")).clone().add(state.head);
}

// a state of him: {head, pitch (+ nose down), yaw, roll, jaw, y (body), lean (+ front up)}
export const pose = (head, pitch = 0.08, jaw = 0.14, y = 0, lean = 0, yaw = 0) => ({head: head.isVector3 ? head : new THREE.Vector3(...head), pitch, jaw, y, lean, yaw, roll: 0});
export const at = (mouth, pitch, jaw, y = 0, lean = 0, yaw = 0) => pose(headFor(mouth, pitch, yaw, jaw), pitch, jaw, y, lean, yaw);

// between keys {u, state}; a key with `hit` is reached fast, as a strike
export function readKeys(keys, u) {
  if (u <= keys[0].u) return keys[0].state;
  for (let i = 1; i < keys.length; i += 1) {
    const before = keys[i - 1], next = keys[i];
    if (u > next.u) continue;
    let s = clamp((u - before.u) / (next.u - before.u));
    s = next.hit ? s ** 2.6 : s * s * (3 - 2 * s);
    const a = before.state, b = next.state;
    return {head: a.head.clone().lerp(b.head, s), pitch: mix(a.pitch, b.pitch, s), jaw: mix(a.jaw, b.jaw, s), y: mix(a.y, b.y, s), lean: mix(a.lean, b.lean, s),
            yaw: mix(a.yaw, b.yaw, s), roll: mix(a.roll, b.roll, s)};
  }
  return keys.at(-1).state;
}

export const NEUTRAL = () => pose(HEAD_REST.clone(), 0.1, 0.14);
export const HOWL = () => pose([0, 15.6, 8.2], -0.85, 1.15, -0.3, 0.08);

// where his mouth closes on each kind of meal
export const BITE = {can: [0, 1.8, 15], bike: [0, 2.2, 15], car: [0, 2.9, 15.5], train: [0, 3.9, 15], ship: [0, 3.4, 15.5], stadium: [0, 3.3, 14.5]};
const PITCH = {can: 0.75, bike: 0.7, car: 0.55, train: 0.5, ship: 0.55, stadium: 0.55};

// the keys of one bite, u in beats from the moment the jaws shut
export function biteKeys(meal) {
  const bite = BITE[meal.kind], pitch = PITCH[meal.kind];
  const grip = meal.kind === "can" ? 0.34 : meal.kind === "bike" ? 0.2 : 0.42;
  const keys = [
    {u: -3, state: NEUTRAL()},
    {u: -1.8, state: at([0, 6.5, 14.5], 0.3, 0.35, -0.9, -0.04)},
    {u: -0.7, state: at([0, 11, 11.5], -0.25, 1.2, -1.5, 0.02)},
    {u: -0.35, state: at([0, 10, 12.5], -0.05, 1.2, -1.6, 0)},
    {u: 0, hit: true, state: at(bite, pitch, grip, -2.1, -0.2)},
    {u: 0.45, state: at(bite, pitch + 0.08, grip * 0.8, -2.3, -0.22)},
    {u: 1.3, state: at([0, 9.6, 14], 0.05, grip, -0.4, 0.04)},
  ];
  if (meal.toss) {
    keys.push({u: 2.3, state: at([0, 8, 13.5], 0.45, grip, -1.1, -0.06)},
      {u: 2.85, hit: true, state: at([0, 16, 11.5], -0.8, 0.75, 0.2, 0.14)},
      {u: 3.6, state: at([0, 15.5, 11.5], -1.0, 1.25, -0.2, 0.1)},
      {u: 4, hit: true, state: at([0, 15, 11.5], -0.95, grip * 0.6, 0.3, 0.12)});
  } else {
    keys.push({u: 2.8, state: at([0, 10.5, 13], -0.05, grip, -0.2, 0.05)},
      {u: 3.5, state: at([0, 14, 12], -0.75, 0.95, 0.1, 0.1)},
      {u: 4, hit: true, state: at([0, 15, 11], -0.95, 0.12, 0.3, 0.12)});
  }
  keys.push({u: 5, state: at([0, 13.5, 12.5], -0.4, 0.08, -0.4, 0.04)}, {u: 7, state: NEUTRAL()});
  return keys;
}
