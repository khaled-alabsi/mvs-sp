// A sport film of real looking photos and short moving scenes: a gigantic man carries a heavy sandbag down an endless forest road at night, one more stone each time.
// The white stones at both edges of the road are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// He pushes his old car instead of driving it, and holds his second bottle out to us. In the breakdown ("The last sign had no number" "I wrote one on it")
// he presses his chalk hand on an empty stone, and the print stays. In the morning he sits beside it.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/roadstones-pictures.js";
import {SCENE_DICT} from "../kit/roadstones-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WAY = {place: "stones-dark", lit: "stones-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.42, vanish: 0.5, dust: 0.1, fog: 0.35, lamp: 0.6};
const {floor} = showLane(WAY);
// two heavy steps a second in the clip, so half a second of it on one beat: a foot lands on every beat where it is loud, on every second one where it is quiet
const WALK = {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}, RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, REPEAT = {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]};
const WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  road: {...WAY, poseList: [], bounce: 0, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.4, 0.55, 1.5], push: 0.12, slide: 0.12, roll: 0.05}, {rest: [0.6, 0.55, 1.3], push: 0.14, slide: -0.1, roll: -0.05}],
         tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.42, 0.55, 1.25], push: 0.08, slide: 0.12, roll: 0.03}]},
  floor,
  bottles: showPhoto("bottles", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.16}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}]}),
  // his walk gets slow, and the camera flies from his face round to his back until the whole road is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, fog: 0.3, dust: 0.05, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  carry: showFront("h3-carry", {play: WALK, shake: 0.01, dust: 0.15}),
  away: showAway("h3-away", {play: WALK, shake: 0.009, dust: 0.15}),
  drag: showFront("h3-drag", {play: WALK, shake: 0.008, dust: 0.15}),
  run: showFront("h3-run", {play: RUN, shake: 0.01}),
  side: showOnce("h3-side", 0, 4.6, {play: WALK, shake: 0.006, ...WHOLE}),
  car: showOnce("h3-car", 0, 4.6, {play: WALK, shake: 0.005, ...WHOLE}),
  boots: showOnce("h3-boots", 0, 4.6, {play: WALK, shake: 0.009}),
  above: showOnce("h3-above", 0, 4.6, {play: WALK, dust: 0, shake: 0.002, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  // filmed from the top down: played backward he takes the stone up first
  lift: showOnce("h3-lift", 3.6, 0.2, {play: {path: [[0, 3.6], [1.6, 0.4], [2.1, 0.2], [4, 3.6]], isWhole: true}, shake: 0.004}),
  press: showFront("h3-press", {play: REPEAT, isTopHeld: true, shake: 0.004}),
  chalk: showOnce("h3-chalk", 0.1, 4.6, {lampFlash: 0.3, shake: 0.003}),
  pour: showOnce("h3-pour", 0.1, 4.6, {isTopHeld: true, shake: 0.002}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {shake: 0.001, fog: 0.2}),
  offer: showOnce("h3-offer", 0.1, 4.6, {shake: 0.001}),
  mark: showOnce("h3-mark", 0, 4.6, {dust: 0.1, fog: 0.2}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: WALK}),
  dawn: showOnce("h3-dawn", 0, 4.6, {shake: 0.001, fog: 0.1}),
};

export async function buildRoadstones({renderer, song}) {
  const pictures = await loadPictures("roadstones", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("roadstones", SCENE_DICT), airColour: [0.86, 0.94, 1], edgeColour: [0.44, 0.48, 0.52]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 147 beats a minute, so four beats are 1.63 seconds
  const at = findTurns(cutter, {drop1: 1.63, gap1: 8.16, drop2: 14.69, gap2: 24.49, drop3: 27.76, gap3: 37.55, drop4: 40.82, gap4: 50.61, drop5: 53.88, gap5: 63.67, drop6: 66.94, station: 73.47, ask: 83.27, drop7: 93.06, gap6: 102.86, drop8: 106.12, gap7: 115.92,
    drop9: 119.18, low: 122.45, drop10: 132.24, gap8: 142.04, drop11: 145.31, wide: 153.47, drop12: 158.37, gap9: 164.9, last: 171.43, end: 174.69});
  fill(0, at.drop1, 99, ["facerage"]);
  fill(at.drop1, at.gap1, 4, ["carry/6", "road", "boots/6"]);
  // "Little green sign with a number in white"
  fill(at.gap1, at.drop2, 8, ["above", "chalk"]);
  fill(at.drop2, at.gap2, 4, ["run/8", "road", "side/8", "road"]);
  fill(at.gap2, at.drop3, 99, ["breathe"]);
  fill(at.drop3, at.gap3, 4, ["lift/6", "road", "carry/6", "road", "away"]);
  fill(at.gap3, at.drop4, 99, ["facealive"]);
  fill(at.drop4, at.gap4, 4, ["drag/6", "road", "boots/6", "road", "run"]);
  fill(at.gap4, at.drop5, 99, ["chalk"]);
  fill(at.drop5, at.gap5, 4, ["press/6", "road", "side/6", "road", "roaring"]);
  fill(at.gap5, at.drop6, 99, ["above"]);
  fill(at.drop6, at.station, 4, ["carry/6", "road", "away/6"]);
  // "Gas station man said, where's your car", "Bought one water and he gave me two"
  fill(at.station, at.ask, 8, ["car", "bottles", "offer"]);
  // "The last sign had no number" "I wrote one on it"
  fill(at.ask, at.drop7, 10, ["breathe/8", "mark", "road/6"]);
  fill(at.drop7, at.gap6, 4, ["run/6", "road", "lift/6", "road", "press"]);
  fill(at.gap6, at.drop8, 99, ["pour"]);
  fill(at.drop8, at.gap7, 4, ["drag/6", "road", "boots/6", "road", "away"]);
  fill(at.gap7, at.drop9, 99, ["breathe"]);
  fill(at.drop9, at.low, 4, ["roaring", "road"]);
  fill(at.low, at.drop10, 8, ["far/10", "car", "offer/6"]);
  fill(at.drop10, at.gap8, 4, ["press/6", "road", "side/6", "road", "lift"]);
  fill(at.gap8, at.drop11, 99, ["pour"]);
  fill(at.drop11, at.wide, 4, ["chalk", "road", "car/8", "road"]);
  fill(at.wide, at.drop12, 8, ["above", "facerage/4"]);
  fill(at.drop12, at.gap9, 4, ["drag/6", "road", "roaring/6"]);
  fill(at.gap9, at.last, 8, ["far/10", "offer/6"]);
  fill(at.last, at.end, 99, ["dawn"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.station, at.drop7], [at.gap9, at.end]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.drop10, at.drop11, at.drop12],
                    stormList: [[at.drop7, at.gap6, 0.15], [at.drop10, at.gap8, 0.2], [at.drop12, at.gap9, 0.3]]});
}
