// A sport film of real looking photos and short moving scenes: a young woman sprints beside a freight train at night, wagon by wagon to the front, and wins.
// The coal in the wagons is the equalizer: each wagon is a sound and its coal glows as it is loud, the deep ones near us, the high ones far off.
// The driver lifts two fingers. In the breakdown ("He slowed down for the curve" "I didn't") the whole train lies in its curve and she runs beside it.
// At the end it is morning, and the train comes long after her.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/coaldragon-pictures.js";
import {SCENE_DICT} from "../kit/coaldragon-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const PATH = {place: "train-dark", lit: "train-lights", seats: [0, 1, 1], depth: [0.75, 0.03], horizon: 0.42, vanish: 0.5, dust: 0.45, fog: 0.2, lamp: 0.6};
const {floor} = showLane(PATH);
// she takes four steps a second in the clips, a little more where the song is loud
const RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, REPEAT = {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]};
const WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  train: {...PATH, poseList: [], bounce: 0, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.36, 0.5, 1.5], push: 0.12, slide: 0.12, roll: 0.05}, {rest: [0.56, 0.55, 1.3], push: 0.14, slide: -0.1, roll: -0.05}],
          tall: [{rest: [0.45, 0.5, 1], push: 0.12}, {rest: [0.38, 0.52, 1.25], push: 0.08, slide: 0.12, roll: 0.03}]},
  floor,
  // her run gets slow, and the camera flies from her face round to her back until the whole glowing train is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, dust: 0.2, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  front: showFront("h3-front", {play: RUN}),
  away: showAway("h3-away", {play: RUN}),
  close: showFront("h3-close", {play: RUN, dust: 0.6, shake: 0.009}),
  ahead: showFront("h3-ahead", {play: RUN, lampFlash: 0.3}),
  steam: showFront("h3-steam", {play: RUN, fog: 0.3}),
  sleepers: showFront("h3-sleepers", {play: RUN}),
  sack: showFront("h3-sack", {play: REPEAT, shake: 0.004}),
  siderun: showOnce("h3-side-run", 0, 4.6, {play: RUN, dust: 0.3, shake: 0.005, ...WHOLE}),
  shoes: showOnce("h3-shoes", 0, 4.6, {play: RUN, dust: 0.4, shake: 0.008}),
  above: showOnce("h3-above", 0, 4.6, {play: RUN, dust: 0, shake: 0.002, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  // she lands on the second beat and runs on
  leap: showOnce("h3-leap", 0, 1.6, {isSoft: false, shake: 0.009, lampFlash: 0.3}),
  pushup: showFront("h3-push-up", {play: REPEAT, shake: 0.003}),
  pullup: showFront("h3-pull-up", {play: REPEAT, isTopHeld: true, shake: 0.003}),
  water: showOnce("h3-water", 0.1, 4.6, {isTopHeld: true, shake: 0.002}),
  tie: showOnce("h3-tie", 0.1, 4.6, {shake: 0.002, dust: 0.2}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {shake: 0.001, dust: 0.2}),
  driver: showOnce("h3-driver", 0, 4.6),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: RUN}),
  dawn: showOnce("h3-dawn", 0, 4.6, {shake: 0.001, dust: 0.1}),
};

export async function buildCoaldragon({renderer, song}) {
  const pictures = await loadPictures("coaldragon", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("coaldragon", SCENE_DICT), airColour: [1, 0.66, 0.36], edgeColour: [0.52, 0.4, 0.3]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 152 beats a minute, so four beats are 1.58 seconds
  const at = findTurns(cutter, {rise: 14.21, drop1: 25.26, gap1: 34.74, drop2: 37.89, gap2: 50.53, drop3: 55.26, gap3: 66.32, drop4: 67.89, ask: 82.11, drop5: 94.74, gap4: 102.63, drop6: 105.79, gap5: 115.26, drop7: 120.0, gap6: 121.58, drop8: 126.32, gap7: 134.21,
    drop9: 140.53, low: 150.0, drop10: 153.16, gap8: 161.05, drop11: 165.79, gap9: 170.53, last: 172.11, end: 175.26});
  // "Hundred and ten wagons, rust and coal"
  fill(0, at.rise, 8, ["train:0", "above", "tie/10", "away/10"]);
  fill(at.rise, at.drop1, 8, ["front", "shoes", "train/4", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["roaring/6", "train", "siderun/6", "leap", "train"]);
  fill(at.gap1, at.drop2, 99, ["steam"]);
  fill(at.drop2, at.gap2, 4, ["front/6", "train", "sleepers/6", "shoes/6", "train", "away/6"]);
  // "Wagon by wagon I climb to the front"
  fill(at.gap2, at.drop3, 8, ["sack", "train/4"]);
  fill(at.drop3, at.gap3, 4, ["steam/6", "train", "siderun/6", "leap", "train", "close"]);
  fill(at.gap3, at.drop4, 99, ["sack"]);
  // "Driver looks down with his coffee in hand / Lifts up two fingers, he understands"
  fill(at.drop4, at.ask, 4, ["pullup/6", "train", "driver/12", "ahead/6", "train", "roaring"]);
  // "He slowed down for the curve" "I didn't"
  fill(at.ask, at.drop5, 10, ["far/12", "above", "facealive"]);
  fill(at.drop5, at.gap4, 4, ["ahead/6", "train", "sleepers/6", "leap"]);
  fill(at.gap4, at.drop6, 99, ["water"]);
  fill(at.drop6, at.gap5, 4, ["pushup/6", "train", "steam/6", "train", "shoes"]);
  fill(at.gap5, at.drop7, 99, ["breathe"]);
  fill(at.drop7, at.gap6, 99, ["roaring"]);
  fill(at.gap6, at.drop8, 99, ["tie"]);
  fill(at.drop8, at.gap7, 4, ["siderun/6", "train", "pullup/6", "train"]);
  fill(at.gap7, at.drop9, 8, ["water", "facerage"]);
  fill(at.drop9, at.low, 4, ["ahead/6", "train", "sleepers/6", "close", "train"]);
  fill(at.low, at.drop10, 99, ["above"]);
  fill(at.drop10, at.gap8, 4, ["pushup/6", "train", "front/6", "away"]);
  fill(at.gap8, at.drop11, 99, ["breathe"]);
  fill(at.drop11, at.gap9, 4, ["close", "train", "pullup"]);
  fill(at.gap9, at.last, 99, ["driver"]);
  // morning, and the train comes long after her
  fill(at.last, at.end, 99, ["dawn"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop5], [at.last, at.end]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.drop10, at.drop11],
                    stormList: [[at.drop5, at.gap4, 0.2], [at.drop9, at.low, 0.25], [at.drop10, at.gap8, 0.35]]});
}
