// A sport film of real looking photos and short moving scenes: the lift of a high tower is broken, and a woman runs up all forty floors at night.
// The stairwell seen from below is the equalizer: each floor is a square ring of light tubes and a sound, the deep ones near us, the high ones far up.
// In the breakdown ("They fixed it, you know" "When?" "A year ago") we see the closed lift and then her, bent over, who raises her head. At the end she is on the roof.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/fortyfloors-pictures.js";
import {SCENE_DICT} from "../kit/fortyfloors-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WELL = {place: "well-dark", lit: "well-lights", seats: [0, 1, 1], depth: [0.7, 0.04, 1], horizon: 0.5, vanish: 0.5, dust: 0.35, fog: 0.1, lamp: 0.6, poseList: [], bounce: 0};
const {floor} = showLane(WELL);
const SHOT_DICT = {
  // we look straight up; slowly the tower turns round its middle
  well: {...WELL, shake: 0.005, viewList: [{rest: [0.5, 0.5, 1.12], push: 0.25, roll: 0.12}, {rest: [0.5, 0.5, 1.7], push: 0.4, roll: -0.16}, {rest: [0.5, 0.5, 1.3], push: 0.3, roll: 0.2}],
         tall: [{rest: [0.5, 0.5, 1.12], push: 0.2, roll: 0.1}, {rest: [0.5, 0.5, 1.5], push: 0.3, roll: -0.14}]},
  // the name lies over the lower floors
  floor: {...floor, viewList: [{rest: [0.5, 0.5, 1.06], push: 0.05}], tall: [{rest: [0.5, 0.5, 1.02], push: 0.04}]},
  lift: showPhoto("lift", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.16}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}]}),
  run: showFront("h3-run", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  side: showFront("h3-side", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  hops: showAway("h3-hops", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  two: showAway("h3-two-steps", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  pushup: showFront("h3-push-up", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, shake: 0.004}),
  box: showFront("h3-box", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  roof: showFront("h3-roof", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.1}),
  landing: showOnce("h3-landing", 0.1, 2.6, {isSoft: false, shake: 0.006}),
  // "I tie my hair and I take the stairs"
  tie: showOnce("h3-tie", 0.1, 4.2, {isTopHeld: true, shake: 0.001}),
  wall: showOnce("h3-wall", 0.1, 4.7, {shake: 0.001}),
  bent: showOnce("h3-rise", 0, 1.7, {shake: 0.001}),
  rising: showOnce("h3-rise", 1.7, 4.5, {viewList: [{rest: [0.5, 0.54, 1.08], push: 0.12}], tall: [{rest: [0.5, 0.53, 1], push: 0.08}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  // the clip shows her lower her arms: backwards she throws them up over the city
  winning: showOnce("h3-top", 3.8, 0.1, {shake: 0.003, dust: 0.1, lamp: 0.5}),
};

export async function buildFortyfloors({renderer, song}) {
  const pictures = await loadPictures("fortyfloors", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("fortyfloors", SCENE_DICT), airColour: [0.9, 0.95, 1], edgeColour: [0.46, 0.48, 0.52]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 136 beats a minute, so four beats are 1.8 seconds
  const at = findTurns(cutter, {drop1: 1.76, gap1: 12.35, drop2: 15.88, gap2: 28.24, verse1: 30.0, low1: 40.59, verse2: 51.18, low2: 70.59, hit1: 72.35, low3: 74.12, hit2: 79.41, low4: 81.18, drop3: 86.47, gap3: 98.82, drop4: 100.59, ask: 112.94, drop5: 121.76,
    gap4: 132.35, drop6: 135.88, gap5: 146.47, drop7: 150.0, gap6: 157.06, drop8: 164.12, win: 169.41, last: 171.18, end: 176.0});
  fill(0, at.drop1, 99, ["lift"]);
  fill(at.drop1, at.gap1, 4, ["run/6", "well", "away/6", "well", "roaring/5"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.gap2, 4, ["side/6", "well", "hops/6", "well", "landing/9"]);
  fill(at.gap2, at.verse1, 99, ["facealive"]);
  // "I tie my hair and I take the stairs"
  fill(at.verse1, at.low1, 4, ["tie/8", "well", "two/6", "landing/7"]);
  fill(at.low1, at.verse2, 8, ["lift", "tie", "away/9"]);
  // "Floor nineteen and my legs are stone", then "Every step says left, every step says right"
  fill(at.verse2, at.low2, 8, ["run/9", "well/4", "pushup/9", "well/4", "side/9", "well/10"]);
  fill(at.low2, at.hit1, 99, ["bent"]);
  fill(at.hit1, at.low3, 99, ["well:1"]);
  fill(at.low3, at.hit2, 99, ["bent"]);
  fill(at.hit2, at.low4, 99, ["well:0"]);
  fill(at.low4, at.drop3, 99, ["rising"]);
  fill(at.drop3, at.gap3, 4, ["two/6", "well", "box/6", "well", "roaring/9"]);
  fill(at.gap3, at.drop4, 99, ["wall"]);
  fill(at.drop4, at.ask, 4, ["hops/6", "well", "landing/6", "well", "pushup/9"]);
  // "They fixed it, you know" "When?" "A year ago"
  fill(at.ask, at.drop5, 8, ["wall/11", "tie/10"]);
  fill(at.drop5, at.gap4, 4, ["run/6", "well", "box/6", "well", "side/5"]);
  fill(at.gap4, at.drop6, 99, ["pushup"]);
  fill(at.drop6, at.gap5, 4, ["away/6", "well", "hops/6", "well", "two/5"]);
  fill(at.gap5, at.drop7, 99, ["facerage"]);
  fill(at.drop7, at.gap6, 4, ["box/6", "well", "roaring/7"]);
  fill(at.gap6, at.drop8, 8, ["wall", "lift/9"]);
  // she is up
  fill(at.drop8, at.win, 4, ["roof/8", "well/5"]);
  fill(at.win, at.last, 99, ["roof"]);
  fill(at.last, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.low3, at.hit2], [at.low4, at.drop3], [at.ask, at.drop5]], dropList: [at.drop1, at.drop2, at.verse1, at.hit1, at.hit2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.last],
                    stormList: [[at.drop4, at.ask, 0.15], [at.drop5, at.gap4, 0.25], [at.drop6, at.gap5, 0.3], [at.drop7, at.gap6, 0.4], [at.drop8, at.win, 0.4]]});
}
