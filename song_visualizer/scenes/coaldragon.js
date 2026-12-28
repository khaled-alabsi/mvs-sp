// A sport film of real looking photos and short moving scenes: a young woman sprints beside a freight train at night, wagon by wagon to the front, and wins.
// The coal in the wagons is the equalizer: each wagon is a sound and its coal glows as it is loud, the deep ones near us, the high ones far off.
// The driver lifts two fingers. In the breakdown ("He slowed down for the curve" "I didn't") the whole train lies in its curve and she runs beside it.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/coaldragon-pictures.js";
import {SCENE_DICT} from "../kit/coaldragon-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "train-dark", lit: "train-lights", seats: [0, 1, 1], depth: [0.75, 0.03], horizon: 0.42, vanish: 0.5, dust: 0.45, fog: 0.2, lamp: 0.6});
const SHOT_DICT = {
  train: lane, rush, floor,
  hero: showLiving("h3-face"),
  // her run gets slow, and the camera flies from her face round to her back until the whole glowing train is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, dust: 0.2, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  front: showFront("h3-front"),
  away: showAway("h3-away"),
  close: showFront("h3-close", {dust: 0.6, shake: 0.009}),
  ahead: showFront("h3-ahead", {lampFlash: 0.3}),
  driver: showOnce("h3-driver", 0, 4.6),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
};

export async function buildCoaldragon({renderer, song}) {
  const pictures = await loadPictures("coaldragon", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("coaldragon", SCENE_DICT), airColour: [1, 0.66, 0.36], edgeColour: [0.52, 0.4, 0.3]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 152 beats a minute, so four beats are 1.58 seconds
  const at = findTurns(cutter, {rise: 14.21, drop1: 25.26, gap1: 34.74, drop2: 37.89, gap2: 50.53, drop3: 55.26, gap3: 66.32, drop4: 67.89, ask: 82.11, drop5: 94.74, gap4: 102.63, drop6: 105.79, gap5: 115.26, drop7: 120.0, gap6: 121.58, drop8: 126.32, gap7: 134.21,
    drop9: 140.53, low: 150.0, drop10: 153.16, gap8: 161.05, drop11: 165.79, gap9: 170.53, last: 172.11, end: 175.26});
  // "Hundred and ten wagons, rust and coal"
  fill(0, at.rise, 8, ["train:0", "facealive", "away", "hero", "train"]);
  fill(at.rise, at.drop1, 8, ["front", "train", "close", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["front", "train", "roaring", "rush", "away", "train"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.gap2, 4, ["roaring", "train", "front", "rush", "close", "train", "away", "rush"]);
  // "Wagon by wagon I climb to the front"
  fill(at.gap2, at.drop3, 99, ["close"]);
  fill(at.drop3, at.gap3, 4, ["away", "train", "front", "rush", "close", "train", "away"]);
  fill(at.gap3, at.drop4, 99, ["facerage"]);
  // "Driver looks down with his coffee in hand / Lifts up two fingers, he understands"
  fill(at.drop4, at.ask, 4, ["front", "train", "driver/12", "roaring", "rush", "ahead", "train"]);
  // "He slowed down for the curve" "I didn't"
  fill(at.ask, at.drop5, 14, ["far", "train:0/10", "facerage/8"]);
  fill(at.drop5, at.gap4, 4, ["ahead", "train", "roaring", "rush", "ahead"]);
  fill(at.gap4, at.drop6, 99, ["facealive"]);
  fill(at.drop6, at.gap5, 4, ["roaring", "train", "ahead", "rush", "close", "train"]);
  fill(at.gap5, at.drop7, 6, ["hero", "train:0"]);
  fill(at.drop7, at.gap6, 99, ["roaring"]);
  fill(at.gap6, at.drop8, 99, ["ahead"]);
  fill(at.drop8, at.gap7, 4, ["train", "ahead", "rush", "roaring", "train"]);
  fill(at.gap7, at.drop9, 10, ["facealive", "facerage"]);
  fill(at.drop9, at.low, 4, ["ahead", "train", "roaring", "rush", "close", "train"]);
  fill(at.low, at.drop10, 99, ["facerage"]);
  fill(at.drop10, at.gap8, 3, ["ahead/4", "train", "rush", "roaring/4", "train", "close/4"]);
  fill(at.gap8, at.drop11, 99, ["ahead"]);
  fill(at.drop11, at.gap9, 4, ["roaring", "train", "ahead"]);
  fill(at.gap9, at.last, 99, ["facerage"]);
  fill(at.last, at.end, 4, ["ahead", "roaring"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop5]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.drop10, at.drop11, at.last],
                    stormList: [[at.drop5, at.gap4, 0.2], [at.drop9, at.low, 0.25], [at.drop10, at.gap8, 0.35], [at.last, at.end, 0.35]]});
}
