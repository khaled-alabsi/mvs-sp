// A sport film of real looking photos and short moving scenes: a small tough woman fights against a storm on a mountain ridge, then turns round and the storm carries her.
// The plain cloth flags on both sides of the ridge path are the equalizer: lanterns light each pair as loud as its sound is, the deep ones near us, the high ones far off.
// Until the breakdown she leans into the wind and every flag points against her. "Then I turned around / Same wind / Now it works for me": from there on she flies.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/ridgeflags-pictures.js";
import {SCENE_DICT} from "../kit/ridgeflags-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const PATH = {place: "ridge-dark", lit: "ridge-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.45, vanish: 0.5, dust: 0.6, fog: 0.3, lamp: 0.6};
const {floor} = showLane(PATH);
// two steps a second in the clip, so half a second of it on one beat: a foot lands on every beat where it is loud, on every second one where it is quiet
const WALK = {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}, RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, REPEAT = {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]};
const WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  ridge: {...PATH, poseList: [], bounce: 0, shake: 0.007, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.4, 0.5, 1.5], push: 0.12, slide: 0.12, roll: 0.05}, {rest: [0.6, 0.5, 1.3], push: 0.14, slide: -0.1, roll: -0.05}],
          tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.42, 0.5, 1.25], push: 0.08, slide: 0.12, roll: 0.03}]},
  floor,
  // she stands firm in the storm, and the camera flies from her face round to her back until the whole ridge is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0.002, dust: 0.5, fog: 0.3, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  lean: showFront("h3-lean", {play: WALK, dust: 0.8, shake: 0.011}),
  close: showFront("h3-close", {play: WALK, dust: 0.8, shake: 0.011}),
  side: showOnce("h3-side", 0, 4.6, {play: WALK, dust: 0.7, shake: 0.008, ...WHOLE}),
  climb: showFront("h3-climb", {play: WALK, dust: 0.5, shake: 0.006}),
  boots: showOnce("h3-boots", 0, 4.6, {play: WALK, dust: 0.7, shake: 0.009}),
  above: showOnce("h3-above", 0, 4.6, {play: WALK, dust: 0.1, shake: 0.002, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  // filmed from the top down: played backward she takes the stone up first
  lift: showOnce("h3-lift", 3.6, 0.2, {play: {path: [[0, 3.6], [1.6, 0.4], [2.1, 0.2], [4, 3.6]], isWhole: true}, isTopHeld: true, dust: 0.5, shake: 0.004}),
  pushup: showFront("h3-push-up", {play: REPEAT, dust: 0.6, shake: 0.004}),
  grip: showOnce("h3-grip", 0.1, 4.6, {dust: 0.8, shake: 0.007}),
  hands: showOnce("h3-hands", 0.1, 4.6, {dust: 0.4, shake: 0.002}),
  flags: showOnce("h3-flags", 0.1, 4.6, {dust: 0.6, shake: 0.006}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {dust: 0.5, shake: 0.002}),
  turn: showOnce("h3-turn", 0.1, 4.7, {isSoft: false, dust: 0.4, shake: 0.001}),
  flying: showFront("h3-fly", {play: RUN, dust: 0.5}),
  away: showAway("h3-away", {play: RUN, dust: 0.5}),
  leap: showOnce("h3-leap", 0, 4.4, {dust: 0.4, shake: 0.004, lampFlash: 0.3}),
  stand: showOnce("h3-stand", 0, 4.6, {dust: 0.6, shake: 0.004}),
  facealive: showFace("h3-face", {dust: 0.6}),
  facerage: showStare("h3-face", {dust: 0.6}),
  roaring: showRoar("h3-roar", {play: WALK}),
  dawn: showOnce("h3-dawn", 0, 4.6, {dust: 0.1, shake: 0.001}),
};

export async function buildRidgeflags({renderer, song}) {
  const pictures = await loadPictures("ridgeflags", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("ridgeflags", SCENE_DICT), airColour: [1, 0.86, 0.62], edgeColour: [0.5, 0.46, 0.4]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 152.7 beats a minute, so four beats are 1.57 seconds
  const at = findTurns(cutter, {rise: 4.72, drop1: 15.72, gap1: 26.72, drop2: 28.29, gap2: 39.29, drop3: 40.86, verse2: 51.87, hit: 66.01, calm: 67.58, drop4: 72.3, gap3: 83.3, drop5: 84.87, gap4: 95.87, drop6: 97.45, wait: 99.02, drop7: 103.73, turn: 114.73,
    back: 122.59, beat: 128.88, drop8: 154.03, top: 166.6, end: 172.89});
  fill(0, at.rise, 99, ["far"]);
  fill(at.rise, at.drop1, 8, ["hands", "ridge/4", "flags", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["lean/6", "ridge", "roaring", "side/6", "ridge", "boots"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  // "Flags on the ridge all pointing at me"
  fill(at.drop2, at.gap2, 4, ["ridge", "climb/6", "ridge", "close/6", "lift/8"]);
  fill(at.gap2, at.drop3, 99, ["flags"]);
  fill(at.drop3, at.verse2, 4, ["pushup/6", "ridge", "lean/6", "ridge", "boots", "grip"]);
  // "Two steps forward and one step stays", "I put my head low, I put my chest out"
  fill(at.verse2, at.hit, 8, ["side", "above", "ridge/4", "grip", "close"]);
  fill(at.hit, at.calm, 99, ["roaring"]);
  fill(at.calm, at.drop4, 99, ["breathe"]);
  fill(at.drop4, at.gap3, 4, ["lift/8", "ridge", "climb/6", "ridge", "lean/6"]);
  fill(at.gap3, at.drop5, 99, ["facealive"]);
  fill(at.drop5, at.gap4, 4, ["side/6", "ridge", "pushup/6", "ridge", "close", "boots"]);
  fill(at.gap4, at.drop6, 99, ["above"]);
  fill(at.drop6, at.wait, 99, ["roaring"]);
  fill(at.wait, at.drop7, 6, ["grip", "breathe"]);
  fill(at.drop7, at.turn, 4, ["climb/6", "ridge", "pushup/6", "ridge", "lift/8"]);
  // "Then I turned around" "Same wind" "Now it works for me"
  fill(at.turn, at.back, 99, ["turn/12", "stand/8"]);
  fill(at.back, at.beat, 8, ["ridge:0", "flags"]);
  fill(at.beat, at.drop8, 8, ["flying/6", "ridge/4", "away/6", "leap", "above", "flying/6", "ridge/4", "away/6", "leap", "stand"]);
  fill(at.drop8, at.top, 4, ["flying/6", "ridge", "leap/8", "ridge", "away/6", "ridge"]);
  fill(at.top, at.end, 99, ["dawn"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.rise], [at.turn, at.beat]], dropList: [at.drop1, at.drop2, at.drop3, at.hit, at.drop4, at.drop5, at.drop6, at.drop7, at.beat, at.drop8],
                    stormList: [[at.drop1, at.gap1, 0.2], [at.drop4, at.gap3, 0.3], [at.drop7, at.turn, 0.4], [at.drop8, at.top, 0.3]]});
}
