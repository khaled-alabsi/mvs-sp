// A sport film of real looking photos and short moving scenes: a sturdy steel worker takes off his gloves after ten hours and trains with an iron ball in the empty hall.
// The long upright lamps on the pillars of the hall are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// In the breakdown ("Aren't you tired?" "They got the tired one" "This one's me") the hall is dark and his gloves lie on the bench. At the end the gate is open.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showFace, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/rollerhall-pictures.js";
import {SCENE_DICT} from "../kit/rollerhall-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "hall-dark", lit: "hall-lights", seats: [0, 1, 1], depth: [0.75, 0.03], horizon: 0.42, vanish: 0.5, dust: 0.5, fog: 0.15, lamp: 0.6});
const SHOT_DICT = {
  hall: lane, rush, floor,
  gloves: showPhoto("gloves", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.18}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}]}),
  // a swing of the clip takes about one and a half seconds, four beats 1.67: played a little slower, the iron ball is up on every fourth beat
  swing: {scene: "h3-swing", play: {from: 0, speed: 0.9, surge: 0}, dust: 0.5, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}, {rest: [0.5, 0.52, 1.12], push: 0.05, roll: 0.02}], tall: [{rest: [0.5, 0.5, 1], push: 0.04}]},
  // the clip lowers the iron ball: backwards he presses it over his head
  press: showOnce("h3-press", 3.6, 0.1, {dust: 0.5, lamp: 0.4, shake: 0.005}),
  wipe: showOnce("h3-gloves", 0, 4.4),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
  gate: showOnce("h3-gate", 0, 4.6, {dust: 0.5}),
};

export async function buildRollerhall({renderer, song}) {
  const pictures = await loadPictures("rollerhall", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("rollerhall", SCENE_DICT), airColour: [1, 0.95, 0.86], edgeColour: [0.5, 0.49, 0.45]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 144 beats a minute, so four beats are 1.67 seconds
  const at = findTurns(cutter, {rise: 6.67, drop1: 15.0, gap1: 26.67, drop2: 28.33, verse1: 38.33, drop3: 55.0, gap2: 66.67, drop4: 68.33, gap3: 78.33, ask: 83.33, drop5: 95.0, verse2: 105.0, drop6: 120.0, sun: 141.67, gap4: 150.0, drop7: 153.33, end: 175.0});
  // "Ten hours of boxes, ten hours of steel"
  fill(0, at.rise, 99, ["gloves"]);
  fill(at.rise, at.drop1, 7, ["wipe", "hall:0", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["swing/8", "hall", "roaring", "press", "hall", "rush"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.verse1, 4, ["roaring", "hall", "swing/8", "rush", "press"]);
  fill(at.verse1, at.drop3, 8, ["hall:0", "press", "facealive", "swing", "hall:1"]);
  fill(at.drop3, at.gap2, 4, ["swing/8", "hall", "press", "roaring", "rush", "hall"]);
  fill(at.gap2, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.gap3, 4, ["roaring", "hall", "swing/8", "press", "rush"]);
  fill(at.gap3, at.ask, 99, ["press"]);
  // "Aren't you tired?" "They got the tired one" "This one's me"
  fill(at.ask, at.drop5, 7, ["gloves", "hall:0", "facealive", "hall:1"]);
  fill(at.drop5, at.verse2, 4, ["roaring", "hall", "swing/8", "rush", "press"]);
  fill(at.verse2, at.drop6, 8, ["hall", "swing", "facerage", "press", "hall:1"]);
  fill(at.drop6, at.sun, 4, ["swing/8", "hall", "roaring", "press", "rush", "hall", "swing/8", "roaring", "hall", "press"]);
  // "Sun coming up on the factory wall"
  fill(at.sun, at.gap4, 99, ["gate"]);
  fill(at.gap4, at.drop7, 99, ["facerage"]);
  fill(at.drop7, at.end, 4, ["roaring", "hall", "swing/8", "rush", "press", "hall", "roaring", "swing/8", "rush", "hall", "press"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.rise], [at.ask, at.drop5], [at.sun, at.gap4]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7],
                    stormList: [[at.drop5, at.verse2, 0.2], [at.drop6, at.sun, 0.25], [at.drop7, at.end, 0.35]]});
}
