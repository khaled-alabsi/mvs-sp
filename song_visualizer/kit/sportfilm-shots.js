// What every sport film shows the same way: the views on a face, on somebody who runs towards us or away, on a war cry, on a place that stands still,
// and how the great moments of the song change the picture. A film's own scene names what is its own and takes the rest from here.
import {smooth} from "./song.js";

// Each function gives one shot of `buildFilm`; `own` replaces what this film wants otherwise. `x` is where the head is, in shares of the picture from its left edge.
// A clip's seconds count after the seconds its packing left out

// Somebody runs, rides or walks towards us; the clip goes on through the whole shot, so the steps never jump
export const showFront = (scene, {x = 0.5, ...own} = {}) => ({scene, play: {from: 0, speed: 1, surge: 0.4}, dust: 0.4, lamp: 0.4, shake: 0.007,
  viewList: [{rest: [0.5, 0.51, 1.02], push: 0.05}, {rest: [x, 0.67, 1.45], push: 0.08, roll: 0.03}], tall: [{rest: [x, 0.5, 1], push: 0.05}, {rest: [x, 0.62, 1.25], push: 0.07, roll: 0.03}], ...own});

// The same from behind
export const showAway = (scene, {x = 0.5, ...own} = {}) => ({scene, play: {from: 0, speed: 1, surge: 0.4}, dust: 0.4, lamp: 0.4, shake: 0.007,
  viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}, {rest: [x, 0.6, 1.35], push: 0.06, roll: -0.04}], tall: [{rest: [x, 0.5, 1], push: 0.07}, {rest: [x, 0.58, 1.2], push: 0.05, roll: -0.03}], ...own});

// The living portrait: `showFace` breathes, `showStare` lowers the forehead and stares while we come closer
export const showFace = (scene, {x = 0.5, ...own} = {}) => ({scene, play: {path: [[0, 0], [1, 0.9]], isWhole: true, isSoft: true}, dust: 0.3, lamp: 0.4, shake: 0.002,
  viewList: [{rest: [x, 0.52, 1.04], push: 0.1}, {rest: [x, 0.6, 1.4], push: 0.1, roll: -0.02}], tall: [{rest: [x, 0.52, 1.02], push: 0.06}, {rest: [x, 0.58, 1.2], push: 0.06, roll: -0.02}], ...own});
export const showStare = (scene, {x = 0.5, ...own} = {}) => ({scene, play: {path: [[0, 0.9], [1, 3.6]], isWhole: true, isSoft: true}, dust: 0.35, lamp: 0.4, shake: 0.005,
  viewList: [{rest: [x, 0.54, 1.06], push: 0.25}], tall: [{rest: [x, 0.54, 1.02], push: 0.12}], ...own});

// The portrait looked at for longer: nearly the whole clip, slowly, so that it never stands still like a photo
export const showLiving = (scene, {x = 0.5, ...own} = {}) => ({scene, play: {path: [[0, 0.4], [1, 4.2]], isWhole: true, isSoft: true}, dust: 0.35, lamp: 0.5, shake: 0.003,
  viewList: [{rest: [0.5, 0.52, 1.02], push: 0.08}, {rest: [x, 0.62, 1.4], push: 0.08, roll: 0.03}], tall: [{rest: [x, 0.52, 1.02], push: 0.06}, {rest: [x, 0.6, 1.2], push: 0.07, roll: 0.03}], ...own});

export const showRoar =(scene, {x = 0.5, ...own} = {}) => ({scene, play: {from: 0, speed: 0.9, surge: 0.5}, dust: 0.6, lamp: 0.4, lampFlash: 0.5, shake: 0.01,
  viewList: [{rest: [0.5, 0.52, 1.04], push: 0.1}, {rest: [x, 0.64, 1.45], push: 0.1, roll: 0.05}], tall: [{rest: [x, 0.52, 1.02], push: 0.06}, {rest: [x, 0.62, 1.25], push: 0.07, roll: 0.04}], ...own});

// A clip that is played once from the first to the last beat of the shot, slowly: `from` and `to` in seconds; `to` before `from` runs it backwards.
// `isSoft: false` for somebody who runs or jumps: soft, two positions of the legs lie over each other
export const showOnce = (scene, from, to, {x = 0.5, isSoft = true, ...own} = {}) => ({scene, play: {path: [[0, from], [1, to]], isWhole: true, isSoft}, dust: 0.3, lamp: 0.3, shake: 0.002,
  viewList: [{rest: [0.5, 0.51, 1.02], push: 0.12}], tall: [{rest: [x, 0.5, 1], push: 0.07}], ...own});

// A photo shown whole, a face or somebody who stands still
export const showPhoto = (place, {x = 0.5, ...own} = {}) => ({place, horizon: 0.5, vanish: 0.5, poseList: [], bounce: 0, shake: 0.004, dust: 0.35, fog: 0.15, lamp: 0.6,
  viewList: [{rest: [0.5, 0.52, 1.02], push: 0.08}, {rest: [x, 0.66, 1.45], push: 0.08, roll: 0.03}], tall: [{rest: [x, 0.52, 1.03], push: 0.06}, {rest: [x, 0.62, 1.25], push: 0.08, roll: 0.03}], ...own});

// A road, a tunnel, a row of lamps that runs to one point and plays the song: `way` gives the shot in which it rushes under us, `floor` the last one with the name
export function showLane(lane, own = {}) {
  const still = {...lane, poseList: [], bounce: 0}, y = lane.horizon;
  return {
    lane: {...still, viewList: [{rest: [0.5, 0.51, 1.03], push: 0.2}, {rest: [lane.vanish, y + 0.03, 1.6], push: 0.24, roll: 0.03}, {rest: [lane.vanish - 0.06, y + 0.06, 1.3], push: 0.14, slide: 0.06, roll: -0.04}],
           tall: [{rest: [lane.vanish, 0.5, 1], push: 0.16}, {rest: [lane.vanish, y + 0.03, 1.33], push: 0.18, roll: 0.02}], ...own.lane},
    rush: {...still, travel: "along", way: 0.9, shake: 0.007, viewList: [{rest: [lane.vanish, y + 0.02, 1.12], push: 0.16}, {rest: [lane.vanish, y + 0.02, 1.5], push: 0.2, roll: -0.05}],
           tall: [{rest: [lane.vanish, y + 0.03, 1.03], push: 0.12}, {rest: [lane.vanish, y + 0.02, 1.3], push: 0.14, roll: -0.04}], ...own.rush},
    floor: {...still, paintSpot: [2.0, 2.3, 1.4], tallPaintSpot: [2.15, 1.4, 1.05], paintGlow: 0.9, viewList: [{rest: [0.5, y + 0.03, 1.09], push: 0.05}], tall: [{rest: [lane.vanish, y + 0.04, 1], push: 0.04}], ...own.floor},
  };
}

// Turns the names of the song's parts into the beats nearest to them
export const findTurns = (cutter, secondDict) => Object.fromEntries(Object.entries(secondDict).map(([name, second]) => [name, cutter.findBeat(second)]));

// The film as `draw`: at every second of `dropList` all lights burn and are played by the song from 1.2 seconds later on. `stormList`: [from, to, how strong];
// `quietList`: [from, to] of the parts where the lights stay dark and nothing shakes; from `end` on the name lies on the ground under all lights
export function buildShow({song, film, cutter, at, dropList, stormList = [], quietList = [], end}) {
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const sinceDrop = Math.min(...dropList.map((from) => (t >= from ? t - from : 99)));
    const storm = Math.max(0, ...stormList.map(([from, to, strong]) => strong * near(t, from, to)));
    const isQuiet = quietList.some(([from, to]) => t >= from && t < to), isEnd = t >= end;
    const waking = 0.4 + 0.6 * smooth(0, 0.8, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    const burning = isEnd ? smooth(end, end + 0.6, t) : isQuiet ? 0 : 1 - smooth(1.2, 2.4, sinceDrop);
    film.show(t, now, cut, {storm, flash: Math.exp(-sinceDrop * 4.2) * 0.7, dim: waking * ending, slow: isQuiet ? 1 : 0, full: burning, paint: isEnd ? smooth(end, end + 0.8, t) : 0});
  }};
}
