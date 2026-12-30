// A sport film of real looking photos and short moving scenes, the only one with two athletes: a tall strong woman of about forty-five finds a thin young man who
// has given up at the foot of a high wall, gives him her hand and pulls him over it, and from then on they run side by side through a quarry at night until the
// sun comes up. The fires are the equalizer, in two pictures: the iron fire bowls along the track, where the deep sounds burn near us and the high ones far off,
// and the rows of fire bowls on the terraces of the quarry, where the light climbs from the deep sounds in the middle.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/quarrywall-pictures.js";
import {SCENE_DICT} from "../kit/quarrywall-scenes.js";

// Where things lie, in shares of the picture, read off the finished pictures; the clips' seconds are guesses until the clips are here
const {lane: track, rush, floor} = showLane({place: "track-dark", lit: "track-lights", seats: [0.2, 1, 1], depth: [0.6, 0.03], horizon: 0.46, vanish: 0.5, dust: 0.45, fog: 0.15, lamp: 0.6});
const {lane: terraces} = showLane({place: "terraces-dark", lit: "terraces-lights", seats: [0.26, 0.73, 1], curtain: 0.3, horizon: 0.2, vanish: 0.5, dust: 0.4, fog: 0.15, lamp: 0.7},
                                  {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.55, 1.45], push: 0.18, roll: 0.03}, {rest: [0.42, 0.5, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                          tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.52, 1.3], push: 0.14, roll: 0.02}]}});
const SHOT_DICT = {
  track, terraces, rush: {...rush, way: 0.8}, floor,
  run: showFront("h3-run", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  side: showFront("h3-side-run", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  water: showFront("h3-water", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}, dust: 0.6}),
  crawl: showFront("h3-crawl", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  clap: showOnce("h3-clap", 0.1, 2.8, {isTopHeld: true, isSoft: false, dust: 0.5, lampFlash: 0.4}),
  log: showOnce("h3-log", 0.1, 3.4, {isSoft: false, dust: 0.5}),
  // "Can you stand? I can stand! Can you walk? I can walk!"
  stand: showOnce("h3-stand", 0.1, 4.6),
  walk: showOnce("h3-walk", 0.1, 4.6, {isSoft: false}),
  // he sits at the wall with his head in his hands, then he looks up
  down: showOnce("h3-sit", 0, 1.9, {shake: 0.001, fog: 0.15}),
  looking: showOnce("h3-sit", 1.9, 4.6, {shake: 0.002, fog: 0.15}),
  hand: showOnce("h3-hand", 0, 4.4, {shake: 0.002}),
  pulling: showOnce("h3-pull", 0, 2.6, {isTopHeld: true, isSoft: false, shake: 0.004}),
  over: showOnce("h3-pull", 2.6, 4.7, {isTopHeld: true, isSoft: false, shake: 0.004}),
  // their run gets slow, and the camera flies all the way round them
  circle: showOnce("h3-circle", 0.1, 3.7, {isTopHeld: true, isSoft: false, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  facealive: showFace("h3-face"),
  roaring: showRoar("h3-shout", {play: {path: [[0, 0.1], [7, 4.6]], paces: [0.7, 1]}}),
  winning: showOnce("h3-top", 0, 4.7, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildQuarrywall({renderer, song}) {
  const pictures = await loadPictures("quarrywall", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("quarrywall", SCENE_DICT), airColour: [1, 0.75, 0.5], edgeColour: [0.5, 0.42, 0.38]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 193 beats a minute, and the film counts 97 of them, so four beats are 2.5 seconds
  const at = findTurns(cutter, {bass: 3.73, full: 7.46, verse1: 21.14, hey1: 31.09, chorus1: 36.06, riff: 55.96, verse2: 60.93, hey2: 70.88, chorus2: 75.85, solo: 95.75, calm: 113.16, high: 120.62,
                               stand: 135.54, go: 143.01, chorus3: 145.49, last: 157.93, out: 167.88, end: 172.85});
  // two hands that clap, then a bouncing bass guitar: too quiet for the lamps, so he sits at the wall and looks up
  fill(0, at.bass, 99, ["down"]);
  fill(at.bass, at.full, 99, ["looking"]);
  fill(at.full, at.verse1, 4, ["rush", "terraces", "facealive", "track:1", "crawl/8"]);
  // "You're sitting there with your head in your hands"
  fill(at.verse1, at.hey1, 4, ["down/6", "track", "crawl/8"]);
  // "Hey, you! Take my hand!"
  fill(at.hey1, at.chorus1, 4, ["hand", "pulling/5"]);
  fill(at.chorus1, at.riff, 4, ["over", "track", "run", "terraces", "clap", "rush", "water", "terraces:1"]);
  fill(at.riff, at.verse2, 4, ["track:0", "side"]);
  // "I got it once from a friend of mine"
  fill(at.verse2, at.hey2, 5, ["log", "away", "circle/7"]);
  fill(at.hey2, at.chorus2, 4, ["hand", "pulling/5"]);
  fill(at.chorus2, at.solo, 4, ["roaring", "terraces", "side", "rush", "clap", "track", "water", "terraces:1"]);
  // the two guitars answer each other: the fires play them
  fill(at.solo, at.calm, 4, ["track:0", "log", "terraces:0", "run", "track:1", "crawl", "rush"]);
  fill(at.calm, at.high, 6, ["walk", "hand/7"]);
  fill(at.high, at.stand, 3, ["clap", "terraces:2", "log", "rush:1", "side", "track:1", "away", "terraces:0"]);
  // "Can you stand? I can stand! Can you walk? I can walk!", only drums and voice, then "Watch me run!"
  fill(at.stand, at.go, 6, ["stand", "walk/7"]);
  fill(at.go, at.chorus3, 99, ["run"]);
  fill(at.chorus3, at.last, 3, ["roaring", "terraces", "water", "track", "away/4", "rush/5"]);
  fill(at.last, at.out, 2, ["terraces", "roaring", "rush", "circle/6", "track", "terraces/3"]);
  // both are over the last wall
  fill(at.out, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.stand, at.go]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.go, at.chorus3, at.last],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.stand, 0.3], [at.chorus3, at.last, 0.4], [at.last, at.out, 0.5]]});
}
