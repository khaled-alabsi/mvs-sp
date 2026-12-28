// A sport film of real looking photos and short moving scenes: a round strong woman rides a heavy old bicycle up a vineyard hill before sunrise and will not give in.
// Small fires burn between the vines to keep the frost away. In "Push! Push!" the road is too steep and she pushes the bicycle, and at the end she stands on top
// with both arms up in the first sun.
// The fires are the equalizer, in two pictures: the rows on the hill, where the light climbs from the deep sounds in the middle, and the pairs along the road,
// where the deep sounds burn near us and the high ones far off.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/firehill-pictures.js";
import {SCENE_DICT} from "../kit/firehill-scenes.js";

const {lane: road, rush, floor} = showLane({place: "road-dark", lit: "road-lights", seats: [0, 1, 1], depth: [0.77, 0.03], horizon: 0.55, vanish: 0.5, dust: 0.35, fog: 0.3, lamp: 0.6},
                                          {floor: {paintSpot: [2.0, 2.0, 1.0], tallPaintSpot: [2.15, 1.4, 0.95]}});      // no wider than this road
const {lane: hill} = showLane({place: "hill-dark", lit: "hill-lights", seats: [0.26, 0.72, 1], fan: 1.0, horizon: 0.26, vanish: 0.508, dust: 0.4, fog: 0.2, lamp: 0.7},
                              {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.42, 1.45], push: 0.18, roll: 0.03}, {rest: [0.42, 0.55, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                      tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.45, 1.3], push: 0.14, roll: 0.02}]}});
const SHOT_DICT = {
  hill, road, rush: {...rush, way: 0.8}, floor,
  // one turn of her pedals takes 1.46 seconds of the clip: three turns lie on six beats, one foot down on each beat
  climb: showFront("h3-climb", {play: {path: [[0, 0.2], [6, 4.58]], paces: [0.5, 1]}}),
  // seen from behind she pedals slower, one turn in 1.88 seconds: five strokes lie on five beats
  away: showAway("h3-away", {play: {path: [[0, 0.05], [5, 4.74]], paces: [0.5, 1]}}),
  // near by, one turn takes 2.83 seconds: a stroke on every second beat, and on each beat in the loud parts, where the clip is over after 3.3 beats
  legs: showFront("h3-legs", {shake: 0.009, play: {path: [[0, 0], [6.6, 4.68]], paces: [1, 2]}}),
  // the road is too steep: she pushes the bicycle, then raises her head and stares at us
  pushing: showOnce("h3-push", 0, 2.4, {isTopHeld: true, shake: 0.003, fog: 0.2, viewList: [{rest: [0.5, 1, 1], push: 0.05}], tall: [{rest: [0.48, 1, 1], push: 0.02}]}),
  staring: showOnce("h3-push", 2.4, 4.7, {isTopHeld: true, shake: 0.003, fog: 0.2, viewList: [{rest: [0.5, 1, 1.12], push: 0.05}], tall: [{rest: [0.48, 1, 1], push: 0.02}]}),
  // her ride gets slow, and the camera flies all the way round her
  circle: showOnce("h3-circle", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.46, 1, 1], push: 0}]}),
  facealive: showFace("h3-face", {play: {path: [[0, 0], [1, 2.6]], isWhole: true, isSoft: true}}),
  facerage: showStare("h3-face", {play: {path: [[0, 2.0], [1, 4.7]], isWhole: true, isSoft: true}}),
  roaring: showRoar("h3-shout", {play: {path: [[0, 0], [7, 4.7]], paces: [0.5, 1]}, isTopHeld: true}),
  winning: showOnce("h3-top", 0, 4.7, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildFirehill({renderer, song}) {
  const pictures = await loadPictures("firehill", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("firehill", SCENE_DICT), airColour: [1, 0.66, 0.36], edgeColour: [0.45, 0.42, 0.4]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 207 beats a minute, and the film counts 103 of them, so four beats are 2.3 seconds
  const at = findTurns(cutter, {full: 1.16, verse1: 10.43, push1: 28.99, chorus1: 38.26, verse2: 56.81, push2: 75.36, chorus2: 84.64, solo: 103.19, high: 121.74, tree: 140.29, top: 144.93, chorus3: 149.57, last: 161.17,
    out: 171.6, end: 175.3});      // the music stops at 177 and the song is over at 179: the name on the road needs these last seconds
  fill(0, at.full, 99, ["hill:0"]);
  fill(at.full, at.verse1, 5, ["climb", "hill", "legs/3", "away"]);
  // "There's a mountain here in a hill's disguise"
  fill(at.verse1, at.push1, 5, ["hill:1", "climb", "road", "facealive", "away", "legs/3", "hill:2", "climb"]);
  // "Push! Push! Don't look up!"
  fill(at.push1, at.chorus1, 5, ["pushing", "road", "staring", "hill:0"]);
  fill(at.chorus1, at.verse2, 5, ["climb:0", "hill", "roaring", "rush", "legs/3", "away", "hill", "climb"]);
  // "I'm slow, I'm sweaty, I'm out of tune"
  fill(at.verse2, at.push2, 5, ["facealive", "road", "climb", "circle/7", "legs/3", "hill"]);
  fill(at.push2, at.chorus2, 5, ["pushing", "hill:0", "staring", "road"]);
  fill(at.chorus2, at.solo, 5, ["roaring", "hill", "climb", "rush", "legs/3", "hill", "away", "climb"]);
  // the guitar alone in front: the fires play it
  fill(at.solo, at.high, 5, ["hill:0", "rush", "climb", "road:1", "legs/3", "hill:1", "away", "road", "climb", "hill:2"]);
  fill(at.high, at.tree, 4, ["road", "hill:2", "rush:1", "climb", "away", "legs/3"]);
  // "To the tree, to the sign, to the top!", only drums and voice
  fill(at.tree, at.top, 5, ["pushing", "facerage"]);
  fill(at.top, at.chorus3, 5, ["climb:0", "hill:0"]);
  fill(at.chorus3, at.last, 4, ["roaring", "hill", "climb", "legs/3", "rush", "road"]);
  fill(at.last, at.out, 3, ["hill", "climb", "rush", "away", "road", "legs/3", "hill", "climb"]);
  // on top of the hill
  fill(at.out, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.tree, at.top]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.top, at.chorus3, at.last],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.tree, 0.3], [at.chorus3, at.last, 0.4], [at.last, at.out, 0.5]]});
}
