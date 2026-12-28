// A sport film of real looking photos and short moving scenes: a broad woman of about forty learns to skate in a huge concrete bowl at night. She falls, gets up
// and drops in from the highest edge again. In the bridge ("Down again, up again") she kneels on the ground beside her board and stands up, and after the last
// chorus she stands on the edge in the first light and holds her board over her head. She is never seen falling.
// The rows of lamps in the floor are the equalizer: they run from the far wall towards us, each row is a sound of its own, the deep ones in the middle, and its
// light comes the nearer the louder the sound is.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/skatebowl-pictures.js";
import {SCENE_DICT} from "../kit/skatebowl-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "bowl-dark", lit: "bowl-lights", seats: [0, 0.66, 1], isLanes: true, curtain: 0.22, horizon: 0.66, vanish: 0.5, dust: 0.3, fog: 0.15, lamp: 0.6},
                                     {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.5, 0.42, 1.5], push: 0.18, roll: 0.03}, {rest: [0.44, 0.45, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                             tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.43, 1.3], push: 0.14, roll: 0.02}]},
                                      // the name lies in the front of the bowl, where the lamps stand far apart
                                      floor: {paintSpot: [1.18, 1.0, 1.1], tallPaintSpot: [1.05, 0.7, 0.62]}});
const SHOT_DICT = {
  bowl: lane, rush: {...rush, way: 1.0}, floor,
  // from the highest edge down the wall: the floor rushes up to us
  lip: {place: "lip", horizon: 0.95, vanish: 0.5, poseList: [], bounce: 0, travel: "along", way: 0.6, shake: 0.008, dust: 0.4, lamp: 0.7,
        viewList: [{rest: [0.5, 0.5, 1.03], push: 0.3}], tall: [{rest: [0.5, 0.5, 1], push: 0.22}]},
  // the same bowl in the first sun, its lamps are off
  morning: {place: "dawn", horizon: 0.66, vanish: 0.5, poseList: [], bounce: 0, shake: 0.002, dust: 0.2, lamp: 0, light: 0.9,
            viewList: [{rest: [0.5, 0.5, 1.03], push: 0.12}], tall: [{rest: [0.5, 0.5, 1], push: 0.1}]},
  hero: showLiving("h3-face"),
  ride: showFront("h3-ride", {play: {path: [[0, 0.1], [8, 4.7]], paces: [0.5, 1]}}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [8, 4.7]], paces: [0.5, 1]}}),
  carve: showFront("h3-carve", {play: {path: [[0, 0.1], [8, 4.7]], paces: [0.5, 1]}, shake: 0.009, isTopHeld: true}),
  // her ride gets slow, and the camera flies all the way round her
  circle: showOnce("h3-circle", 0.25, 4.7, {isSoft: false, isTopHeld: true, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.46, 1, 1], push: 0}]}),
  // she leans forward on the edge and rides down the wall towards us
  // her head leaves the picture after second 3.5
  drop: showOnce("h3-edge", 0.9, 3.4, {isTopHeld: true, dust: 0.4, shake: 0.006, lamp: 0.5}),
  facealive: showFace("h3-face", {play: {path: [[0, 0], [1, 2.6]], isWhole: true, isSoft: true}}),
  facerage: showStare("h3-face", {play: {path: [[0, 2.0], [1, 4.7]], isWhole: true, isSoft: true}}),
  roaring: showRoar("h3-shout", {play: {path: [[0, 0.6], [7, 4.65]], paces: [0.5, 1]}, isTopHeld: true}),
  // she kneels and breathes, raises her head and looks at us, then stands up with both hands closed
  // a lamp flares behind her when she gets up, and her head leaves the picture after second 4
  kneeling: showOnce("h3-up", 0, 2.7, {x: 0.53, shake: 0.001, light: 0.8, lamp: 0}),
  rising: showOnce("h3-up", 2.5, 3.95, {x: 0.57, isTopHeld: true, shake: 0.003, light: 0.74, lamp: 0}),
  winning: showOnce("h3-win", 0, 4.7, {tallScene: "h3-win-tall", isTopHeld: true, shake: 0.003, light: 0.78, lamp: 0, dust: 0.1, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildSkatebowl({renderer, song}) {
  const pictures = await loadPictures("skatebowl", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("skatebowl", SCENE_DICT), glow: 0.26, glowFrom: 0.9, airColour: [1, 0.86, 0.66], edgeColour: [0.5, 0.45, 0.38]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 188 beats a minute, and the film counts 94 of them, so four beats are 2.6 seconds
  const at = findTurns(cutter, {full: 1.3, verse1: 12.54, shout1: 32.35, chorus1: 36.8, riff: 52.13, verse2: 58.5, shout2: 78.29, chorus2: 82.76, solo: 98.72, high: 108.94, down: 118.8, up: 126.48, again: 139.87, chorus3: 146.27, last: 152.34, out: 163.8, end: 175.0});
  fill(0, at.full, 99, ["bowl:0"]);
  fill(at.full, at.verse1, 4, ["lip", "ride", "bowl", "carve", "away", "bowl"]);
  // "I tried the ramp and I kissed the ground", then "Get up, get up, my elbow said!"
  fill(at.verse1, at.shout1, 5, ["lip", "drop/6", "kneeling", "bowl", "rising", "ride", "away"]);
  // "One more! One more! Shake it off!"
  fill(at.shout1, at.chorus1, 5, ["facerage", "rush"]);
  fill(at.chorus1, at.riff, 4, ["ride:0", "bowl", "roaring", "rush", "away", "bowl", "carve", "lip"]);
  fill(at.riff, at.verse2, 3, ["carve", "ride", "rush:1", "bowl:1"]);
  // "The kids all laughed when I hit the wall"
  fill(at.verse2, at.shout2, 5, ["facealive", "away", "bowl", "ride", "circle/6", "lip", "carve"]);
  fill(at.shout2, at.chorus2, 5, ["facerage", "rush"]);
  fill(at.chorus2, at.solo, 4, ["roaring", "bowl", "ride", "away", "rush", "carve", "bowl", "lip"]);
  // the guitar alone in front: the lamps play it
  fill(at.solo, at.high, 4, ["bowl:0", "drop/6", "rush", "ride"]);
  fill(at.high, at.down, 3, ["bowl:1", "away", "lip", "carve", "bowl:2", "ride"]);
  // "Down again. Up again", only drums and voice
  fill(at.down, at.up, 6, ["kneeling", "bowl:0"]);
  fill(at.up, at.again, 5, ["rising", "ride", "bowl", "away", "carve"]);
  fill(at.again, at.chorus3, 6, ["hero", "drop"]);
  fill(at.chorus3, at.last, 3, ["ride:0", "bowl", "roaring", "rush"]);
  fill(at.last, at.out, 2, ["carve", "bowl", "ride", "lip", "away", "bowl", "roaring", "rush"]);
  fill(at.out, at.end, 99, ["circle/7", "morning/3", "winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.down, at.up], [at.again, at.chorus3]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.up, at.chorus3, at.last],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.down, 0.3], [at.chorus3, at.last, 0.4], [at.last, at.out, 0.5]]});
}
