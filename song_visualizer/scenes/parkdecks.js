// A sport film of real looking photos and short moving scenes: a small sturdy woman of about fifty has had a bad day. She ties her shoes and runs up through an
// empty car park on a rainy evening, and at the end she stands on its roof with both arms up, when the sun comes out under the clouds.
// The light tubes are the equalizer, in two pictures: inside the car park, where the deep sounds burn near us and the high ones far off, and on its ten decks
// seen from outside, where the light climbs from the deep sounds in the middle.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/parkdecks-pictures.js";
import {SCENE_DICT} from "../kit/parkdecks-scenes.js";

// Where things lie, in shares of the picture, read off the finished pictures
const {lane: deck, rush, floor} = showLane({place: "deck-dark", lit: "deck-lights", seats: [0, 1, 1], depth: [0.8, 0.03], horizon: 0.45, vanish: 0.5, dust: 0.25, fog: 0.15, lamp: 0.6});
const {lane: tower} = showLane({place: "tower-dark", lit: "tower-lights", seats: [0.32, 0.75, 1], horizon: 0.26, vanish: 0.5, dust: 0.5, fog: 0.3, lamp: 0.7},
                               {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.55, 1.45], push: 0.18, roll: 0.03}, {rest: [0.42, 0.55, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                       tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.55, 1.3], push: 0.14, roll: 0.02}]}});
const SHOT_DICT = {
  deck, tower, rush: {...rush, way: 1.0}, floor,
  // one step takes 0.56 seconds of the clip: one step on each beat, two in the loud parts, where the clip is over after four beats
  run: showFront("h3-run-2", {play: {path: [[0, 0.0], [1, 0.4], [8, 4.33]], paces: [1, 2]}}),
  // seen from behind she takes shorter steps, one in 0.33 seconds of the clip: twelve steps lie on twelve beats, and on six in the loud parts
  away: showAway("h3-away", {play: {path: [[0, 0.7], [12, 4.7]], paces: [1, 2]}}),
  // each splash of a foot lies on a beat, on every second one in the quiet parts
  legs: showFront("h3-legs", {shake: 0.009, play: {path: [[0, 1.125], [1, 1.875], [2, 2.625], [3, 3.375], [4, 4.0], [5, 4.75]], paces: [0.5, 1]}}),
  // she pulls the laces of her shoe tight, then she puts her hands on her knees and gets up;
  // the camera rises with her, and her hair touches the upper edge on the way: the view keeps the top of the clip
  tying: showOnce("h3-laces-2", 0, 1.6, {shake: 0.001}),
  rising: showOnce("h3-laces-2", 1.6, 4.7, {isTopHeld: true, shake: 0.003, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  // her run gets slow, and the camera flies all the way round her
  circle: showOnce("h3-circle", 0.1, 4.7, {isSoft: false,isTopHeld: true, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  // she looks at us without a smile, and from the third second on she smiles; between the two she shakes her head, which doubles her eyes when it is played slowly
  facealive: showFace("h3-face", {play: {path: [[0, 3.85], [1, 4.75]], isWhole: true, isSoft: true}}),
  facerage: showStare("h3-face", {play: {path: [[0, 0.6], [1, 2.4]], isWhole: true, isSoft: true}}),
  // she shouts while she runs: her steps get quicker through the clip, so each one is laid on its own half beat, on a whole one in the quiet parts
  roaring: showRoar("h3-shout-2", {play: {path: [[0, 0.52], [1, 1.02], [2, 1.52], [3, 2.02], [4, 2.52], [5, 3.0], [6, 3.46], [7, 3.88], [8, 4.33]], paces: [1, 2]}, isTopHeld: true, viewList: [{rest: [0.5, 1, 1.06], push: 0.1}], tall: [{rest: [0.5, 1, 1.02], push: 0.05}]}),
  winning: showOnce("h3-top", 0, 4.7, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildParkdecks({renderer, song}) {
  const pictures = await loadPictures("parkdecks", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("parkdecks", SCENE_DICT), airColour: [1, 0.86, 0.5], edgeColour: [0.5, 0.45, 0.32]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 194 beats a minute, and the film counts 97 of them, so four beats are 2.5 seconds
  const at = findTurns(cutter, {full: 1.24, verse1: 21.03, out1: 30.93, chorus1: 40.82, verse2: 55.67, out2: 65.57, chorus2: 75.46, solo: 90.31, high: 105.15, still: 109.5, back: 117.5, breathe: 120.0, go: 127.42, chorus3: 129.9, riff: 144.74, last: 154.64,
    again: 164.54, out: 171.96, end: 176.9});      // the band stops at 173.5 and strikes twice more at 178; the song is over at 179
  fill(0, at.full, 99, ["deck:0"]);
  fill(at.full, at.verse1, 5, ["tying", "tower", "rising/4", "run/4", "deck", "away", "legs", "tower"]);
  // "I spilled my coffee, I missed my bus"
  fill(at.verse1, at.out1, 5, ["facealive", "tower:0", "run/4", "away"]);
  // "Get out! Get out! Out of the chair!"
  fill(at.out1, at.chorus1, 5, ["facerage", "run/4", "deck", "legs"]);
  fill(at.chorus1, at.verse2, 4, ["run:0", "tower", "roaring", "rush", "away", "legs", "deck", "run"]);
  // "I ran till the voice in my head went still"
  fill(at.verse2, at.out2, 5, ["away", "deck", "circle/6", "tower"]);
  fill(at.out2, at.chorus2, 5, ["facerage", "rush", "legs/4", "deck"]);
  fill(at.chorus2, at.solo, 4, ["roaring", "tower", "run", "rush", "deck", "away", "legs", "tower"]);
  // the guitar alone in front: the tubes play it
  fill(at.solo, at.high, 5, ["deck:0", "run/4", "tower:0", "legs", "rush", "away"]);
  fill(at.high, at.still, 4, ["tower:1", "rush:1"]);
  // the band falls silent and only the bass goes on: no lamp has anything to play, so she alone is in the picture
  fill(at.still, at.back, 5, ["circle/8", "legs"]);
  fill(at.back, at.breathe, 99, ["tower:2"]);
  // "Breathe in, breathe out, shake it off", and "Run!"
  fill(at.breathe, at.go, 6, ["facealive", "tying"]);
  fill(at.go, at.chorus3, 99, ["rising"]);
  fill(at.chorus3, at.riff, 3, ["run:0", "tower", "roaring", "rush", "legs", "deck", "away", "tower"]);
  fill(at.riff, at.last, 4, ["deck:0", "run", "rush", "tower", "legs"]);
  fill(at.last, at.again, 3, ["away", "tower", "run", "rush", "deck", "legs"]);
  fill(at.again, at.out, 2, ["roaring", "tower", "run", "rush", "legs", "deck", "away", "tower"]);
  // on the roof, after the rain
  fill(at.out, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.still, at.back], [at.breathe, at.go]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.back, at.go, at.chorus3, at.last, at.again],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.still, 0.3], [at.chorus3, at.last, 0.4], [at.last, at.out, 0.5]]});
}
