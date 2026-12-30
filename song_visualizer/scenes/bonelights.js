// A sport film of real looking photos and short moving scenes: a tall man whose knee was broken was told that he would maybe walk. He pushes an iron sled.
// The equalizer is the wall of X-ray pictures of knees: each column of light boxes is a sound, and they glow from the floor upwards as high as it is loud.
// First he takes three hard steps with a cane, then the cane hangs on the rack of iron plates ("I hung that cane on a rack of plates"). In the breakdown
// ("Maybe you should rest" "Maybe" "Not today") he stands upright in the empty hall.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/bonelights-pictures.js";
import {SCENE_DICT} from "../kit/bonelights-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WALL = {place: "bones-dark", lit: "bones-lights", seats: [0.16, 0.98, 1], horizon: 0.16, vanish: 0.5, dust: 0.35, fog: 0.15, lamp: 0.5};
const {floor} = showLane({...WALL, horizon: 0.22});
const SHOT_DICT = {
  bones: {...WALL, poseList: [], bounce: 0, shake: 0.005, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.36, 0.6, 1.7], push: 0.1, slide: 0.14, roll: 0.03}, {rest: [0.62, 0.48, 1.35], push: 0.12, slide: -0.1, roll: -0.04}],
          tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.4, 0.55, 1.25], push: 0.08, slide: 0.14, roll: 0.02}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  // he stands still, and the camera flies from his face round to his back until the whole hall is seen
  far: showOnce("h3-far", 0.1, 4.7, {isTopHeld: true, shake: 0.001, fog: 0.25, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  push: showFront("h3-push", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.6}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.6}),
  sidepush: showFront("h3-side-push", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.6}),
  carry: showFront("h3-carry", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  ropes: showFront("h3-ropes", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}, dust: 0.7}),
  sprint: showFront("h3-sprint", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.6}),
  // "Started that night in the pouring rain"
  gate: showFront("h3-gate", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.3}),
  stepup: showFront("h3-step-up", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, shake: 0.003}),
  // the clip begins with the bar at his thighs and lets it down: backwards he lifts it, and he stands on the third beat
  deadlift: showOnce("h3-deadlift", 3.2, 0.2, {isSoft: false, play: {path: [[0, 3.2], [2.5, 0.4], [4, 0.1]], isWhole: true}, dust: 0.6, lamp: 0.4, shake: 0.006}),
  tire: showOnce("h3-tire", 0.1, 3.4, {isSoft: false, dust: 0.7, lamp: 0.4, shake: 0.008}),
  bandage: showOnce("h3-bandage", 0.1, 4.7, {shake: 0.001, dust: 0.25}),
  steps: showOnce("h3-steps", 0.1, 4.6, {shake: 0.002, dust: 0.25}),
  cane: showOnce("h3-cane", 0, 4.6, {shake: 0.001}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}}),
};

export async function buildBonelights({renderer, song}) {
  const pictures = await loadPictures("bonelights", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("bonelights", SCENE_DICT), airColour: [0.8, 0.92, 1], edgeColour: [0.42, 0.47, 0.55]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 132 beats a minute, so four beats are 1.8 seconds
  const at = findTurns(cutter, {gap0: 10.91, start: 14.55, drop1: 29.09, gap1: 41.82, drop2: 43.64, gap2: 56.36, drop3: 58.18, verse2: 70.91, walk: 87.27, hit: 101.82, gap3: 114.55, drop4: 116.36, still: 129.09, ask: 143.64, drop5: 160.0, gap4: 170.91, end: 174.55});
  fill(0, at.gap0, 6, ["bones:0", "push", "bones", "facealive"]);
  fill(at.gap0, at.start, 99, ["steps"]);
  // "Doctor looked up from the picture of my knee", "Started that night in the pouring rain"
  fill(at.start, at.drop1, 8, ["bones", "bandage", "steps", "gate"]);
  fill(at.drop1, at.gap1, 6, ["push", "bones/4", "ropes", "bones/4", "roaring/8"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.gap2, 6, ["deadlift", "bones/4", "sidepush", "carry", "bones"]);
  fill(at.gap2, at.drop3, 99, ["tire"]);
  fill(at.drop3, at.verse2, 6, ["sprint", "bones/4", "ropes", "away", "bones"]);
  // "Ten little steps and I had to sit", then "I hung that cane on a rack of plates"
  fill(at.verse2, at.walk, 8, ["steps/10", "stepup", "bandage", "cane/12"]);
  fill(at.walk, at.hit, 6, ["carry/8", "bones", "away", "tire", "bones"]);
  fill(at.hit, at.gap3, 6, ["roaring", "bones/4", "gate", "deadlift", "bones"]);
  fill(at.gap3, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.still, 6, ["push", "bones/4", "ropes", "sprint", "bones"]);
  fill(at.still, at.ask, 8, ["stepup", "sidepush", "bones", "cane"]);
  // "Maybe you should rest" "Maybe" "Not today"
  fill(at.ask, at.drop5, 14, ["far", "bones/14", "bandage/8"]);
  fill(at.drop5, at.gap4, 4, ["sprint/6", "bones", "roaring/6", "bones", "deadlift"]);
  fill(at.gap4, at.end, 99, ["cane"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop5]], dropList: [0, at.drop1, at.drop2, at.drop3, at.hit, at.drop4, at.drop5],
                    stormList: [[at.drop3, at.verse2, 0.15], [at.hit, at.gap3, 0.2], [at.drop4, at.still, 0.3], [at.drop5, at.gap4, 0.45]]});
}
