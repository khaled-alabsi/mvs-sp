// A sport film of real looking photos and short moving scenes: a very tall woman full of mud comes in last, long after everybody has gone home, and has a party of her own.
// She blows a paper party horn, runs down the empty main street, jumps on the market square, and at the end she stands there with a paper crown and both arms up.
// The strings of party lamps are the equalizer, in two pictures: over the street and over the
// square. Each lamp burns whole with its own sound: the deep sounds hang in the middle, and the higher a lamp hangs, the louder its sound must be.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {LAMP_DICT} from "../kit/lastlamps-lamps.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/lastlamps-pictures.js";
import {SCENE_DICT} from "../kit/lastlamps-scenes.js";

// Where things lie, in shares of the picture, read off the finished pictures; the clips' seconds are guesses until the clips are here
const {lane: street, rush} = showLane({place: "street-dark", lit: "street-lights", lamps: LAMP_DICT["street-lights"], seats: [0.42, 0.98, 1], horizon: 0.4, vanish: 0.5, dust: 0.3, fog: 0.15, lamp: 0.6});
const {lane: square, floor} = showLane({place: "square-dark", lit: "square-lights", lamps: LAMP_DICT["square-lights"], seats: [0.43, 0.96, 1], horizon: 0.36, vanish: 0.5, dust: 0.35, fog: 0.15, lamp: 0.7},
                                       {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.62, 1.45], push: 0.18, roll: 0.03}, {rest: [0.42, 0.58, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                               tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.6, 1.3], push: 0.14, roll: 0.02}]}});
const SHOT_DICT = {
  street, square, rush: {...rush, way: 1.0}, floor,
  // the paper horn shoots out, once a second
  horn: showOnce("h3-horn", 0, 4.6, {shake: 0.002, lamp: 0.5}),
  run: showFront("h3-run", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  side: showFront("h3-side", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  puddle: showFront("h3-puddle", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  // what she does at her own party, each stroke, clap, turn and stamp on a beat
  guitar: showFront("h3-guitar", {isTopHeld: true, play: {path: [[0, 0.1], [8, 4.6]], paces: [0.7, 1]}}),
  spin: showFront("h3-spin", {play: {path: [[0, 0.1], [8, 4.6]], paces: [0.7, 1]}}),
  clap: showFront("h3-clap", {isTopHeld: true, play: {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}}),
  stomp: showFront("h3-stomp", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}, dust: 0.5}),
  confetti: showOnce("h3-confetti", 0.1, 4.0, {isTopHeld: true, dust: 0.5, lamp: 0.5}),
  // she has come in, hangs over her knees and pushes herself up
  bent: showOnce("h3-breathe", 0.1, 4.7, {shake: 0.001}),
  jumping: showFront("h3-jump", {isTopHeld: true, dust: 0.5, play: {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}, viewList: [{rest: [0.5, 1, 1.02], push: 0.05}, {rest: [0.5, 1, 1.3], push: 0.07}], tall: [{rest: [0.5, 1, 1], push: 0.04}, {rest: [0.5, 1, 1.12], push: 0.05}]}),
  // her run gets slow, and the camera flies all the way round her; later than 4.4 s letters stand on her back
  circle: showOnce("h3-circle", 0.1, 4.4, {isSoft: false,isTopHeld: true, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-shout", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  winning: showOnce("h3-top", 0, 4.7, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildLastlamps({renderer, song}) {
  const pictures = await loadPictures("lastlamps", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("lastlamps", SCENE_DICT), airColour: [1, 0.78, 0.5], edgeColour: [0.46, 0.42, 0.46]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 189 beats a minute, and the film counts 94 of them, so four beats are 2.5 seconds
  const at = findTurns(cutter, {full: 4.89, verse1: 20.32, who1: 30.48, chorus1: 40.63, riff: 60.95, verse2: 66.03, who2: 76.19, chorus2: 86.35, solo: 106.67, high: 116.83, ask: 126.98, loud: 134.6, chorus3: 137.14, last: 147.3,
    out: 157.46, crown: 168.0, end: 174.07});
  fill(0, at.full, 99, ["horn"]);
  fill(at.full, at.verse1, 5, ["run", "street", "side", "square", "puddle"]);
  // "They folded the chairs, they rolled up the line"
  fill(at.verse1, at.who1, 4, ["street:0", "away", "facealive", "side"]);
  // "Who's that? Who's that? Still on track!"
  fill(at.who1, at.chorus1, 4, ["facerage", "stomp", "street", "puddle"]);
  fill(at.chorus1, at.riff, 4, ["jumping:0", "square", "roaring", "clap", "rush", "spin", "confetti", "square"]);
  fill(at.riff, at.verse2, 4, ["guitar", "away"]);
  // "You don't need gold to be feeling fine"
  fill(at.verse2, at.who2, 5, ["circle/6", "square", "run"]);
  fill(at.who2, at.chorus2, 4, ["horn", "stomp", "rush", "clap"]);
  fill(at.chorus2, at.solo, 4, ["jumping", "square", "away", "confetti", "roaring", "street", "spin", "rush"]);
  // the guitar alone in front, the gang claps along: she plays it on nothing, and the lamps play it with her
  fill(at.solo, at.high, 4, ["guitar", "street:1", "clap", "square:0"]);
  fill(at.high, at.ask, 3, ["puddle", "rush", "side", "square", "guitar", "street"]);
  // "Who finished? I finished!", only drums and voice
  fill(at.ask, at.loud, 5, ["bent/7", "facealive"]);
  fill(at.loud, at.chorus3, 5, ["roaring"]);
  fill(at.chorus3, at.last, 3, ["jumping:0", "square", "confetti", "rush", "spin", "street"]);
  fill(at.last, at.out, 2, ["square", "stomp", "rush", "run/4", "street", "square", "rush"]);
  // the party goes on until the band stops
  fill(at.out, at.crown, 4, ["horn/5", "square", "circle/6"]);
  fill(at.crown, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.full], [at.ask, at.loud]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.loud, at.chorus3, at.last],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.ask, 0.3], [at.chorus3, at.last, 0.4], [at.last, at.out, 0.5]]});
}
