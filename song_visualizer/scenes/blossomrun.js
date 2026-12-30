// A sport film of real looking photos and short moving scenes: a trained runner races down an avenue of blossoming cherry trees, until somebody we never see, the
// grandma of the song, overtakes her. She looks after her, laughs, gets her breath back and runs on. At the end she stands in falling petals with both arms up.
// The paper lanterns are the equalizer, in two pictures: along the avenue, where the deep sounds glow near us and the high ones far off, and on the strings
// across a garden, where the light climbs from the deep sounds in the middle.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/blossomrun-pictures.js";
import {SCENE_DICT} from "../kit/blossomrun-scenes.js";

// Where things lie, in shares of the picture, read off the finished pictures; the clips' seconds are guesses until the clips are here
const {lane: avenue, rush, floor} = showLane({place: "avenue-dark", lit: "avenue-lights", seats: [0, 1, 1], depth: [0.8, 0.03], horizon: 0.27, vanish: 0.5, dust: 0.5, fog: 0.15, lamp: 0.6});
const {lane: garden} = showLane({place: "garden-dark", lit: "garden-lights", seats: [0.31, 0.82, 1], horizon: 0.23, vanish: 0.5, dust: 0.5, fog: 0.2, lamp: 0.7},
                                {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.58, 1.45], push: 0.18, roll: 0.03}, {rest: [0.42, 0.55, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                        tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.57, 1.3], push: 0.14, roll: 0.02}]}});
const SHOT_DICT = {
  avenue, garden, rush: {...rush, way: 1.0}, floor,
  run: showFront("h3-stride", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  away: showAway("h3-chase", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  legs: showFront("h3-steps", {shake: 0.009, play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  side: showFront("h3-side-run", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  sprint: showFront("h3-sprint", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}, dust: 0.6}),
  highknees: showFront("h3-high-knees", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  squat: showFront("h3-squat", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  pond: showFront("h3-pond", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}, shake: 0.002}),
  // "I bought new shoes and a watch that beeps"
  watch: showOnce("h3-watch", 0.1, 4.7, {isTopHeld: true}),
  stretch: showOnce("h3-stretch", 0.1, 4.4, {shake: 0.001}),
  // "Waving goodbye!"
  wave: showOnce("h3-wave", 0.1, 3.0, {isTopHeld: true}),
  // somebody overtakes her: her eyes follow, then she laughs and runs harder
  overtaken: showOnce("h3-glance", 0, 4.7, {isSoft: false, isTopHeld: true}),
  // she hangs over her knees and breathes, then she pushes herself up
  bent: showOnce("h3-spent", 0, 2.2, {shake: 0.001, fog: 0.15}),
  rising: showOnce("h3-spent", 2.2, 4.75, {shake: 0.003, fog: 0.15}),
  facealive: showFace("h3-look"),
  roaring: showRoar("h3-cry", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  winning: showOnce("h3-win", 0, 4.7, {tallScene: "h3-win-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildBlossomrun({renderer, song}) {
  const pictures = await loadPictures("blossomrun", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("blossomrun", SCENE_DICT), airColour: [1, 0.74, 0.8], edgeColour: [0.5, 0.42, 0.48]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score. It has 194 beats a minute, and the film counts 97 of them, so four beats are 2.5 seconds
  const at = findTurns(cutter, {full: 1.24, verse1: 11.13, gran1: 25.98, chorus1: 35.88, verse2: 55.67, gran2: 70.52, chorus2: 80.41, solo: 100.21, high: 120.0, ask: 129.9, go: 138.56, chorus3: 142.27, riff: 162.06, end: 173.5});
  fill(0, at.full, 99, ["avenue:0"]);
  fill(at.full, at.verse1, 4, ["run", "garden", "legs", "away/5"]);
  // "I led the pack, I was feeling great, then a flowered dress went by at eight!"
  fill(at.verse1, at.gran1, 5, ["watch/6", "stretch", "avenue/4", "run/4", "overtaken/6"]);
  // "Go, Gran! Go, Gran! Look at her fly! Waving goodbye!"
  fill(at.gran1, at.chorus1, 4, ["away:1", "rush", "wave", "avenue:0/5"]);
  fill(at.chorus1, at.verse2, 4, ["sprint", "garden", "roaring", "rush", "overtaken", "avenue", "highknees", "garden/5"]);
  // "I caught my breath and I asked her how"
  fill(at.verse2, at.gran2, 5, ["bent", "avenue/4", "rising", "pond/6", "garden"]);
  fill(at.gran2, at.chorus2, 4, ["side", "rush", "legs", "garden:0/5"]);
  fill(at.chorus2, at.solo, 4, ["roaring", "avenue", "sprint", "garden", "squat", "rush", "overtaken", "avenue/5"]);
  // the guitar alone in front: the lanterns play it
  fill(at.solo, at.high, 5, ["garden:0/4", "pond/6", "avenue:1/4", "side", "garden:1/4", "away", "rush"]);
  fill(at.high, at.ask, 3, ["highknees", "garden:1", "legs", "rush:1", "squat/5"]);
  // "Too old? No! Too late? No!", only drums and voice, and "Go!"
  fill(at.ask, at.go, 5, ["facealive", "stretch", "rising/99"]);
  fill(at.go, at.chorus3, 99, ["sprint"]);
  fill(at.chorus3, at.riff, 3, ["run:0/4", "garden/4", "roaring", "rush", "squat", "avenue", "side", "garden", "highknees", "rush/4"]);
  // "When I'm old I will run just as neatly"
  fill(at.riff, at.end, 5, ["wave", "garden:0/4", "winning/99"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.go]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.go, at.chorus3],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.ask, 0.3], [at.chorus3, at.riff, 0.45]]});
}
