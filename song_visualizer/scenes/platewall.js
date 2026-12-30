// A sport film of real looking photos and short moving scenes: a very big powerful woman trains in a brick cellar at night and asks for more iron.
// The wall of round iron plates is the equalizer: each column is a sound, and rings of white light burn round its plates from the floor upwards as high as it is
// loud. In the breakdown ("That's all we have" "Then hold my coat. I'll lift the rack") the pegs are empty, and she lifts the whole rack.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/platewall-pictures.js";
import {SCENE_DICT} from "../kit/platewall-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WALL = {place: "plates-dark", lit: "plates-lights", seats: [0.14, 0.98, 1], horizon: 0.14, vanish: 0.5, dust: 0.5, fog: 0.1, lamp: 0.6};
const {floor} = showLane({...WALL, horizon: 0.22});
// the lifts are filmed from their highest point down: backwards she comes up on the first two beats, and goes down again on the next two
const LIFT = {path: [[0, 3.6], [1.6, 0.4], [2.1, 0.2], [4, 3.6]], isWhole: true};
const WALK = {path: [[0, 0.1], [9, 4.6]], paces: [0.8, 1]}, WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  plates: {...WALL, poseList: [], bounce: 0, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.15}, {rest: [0.36, 0.6, 1.7], push: 0.1, slide: 0.14, roll: 0.05}, {rest: [0.62, 0.46, 1.4], push: 0.12, slide: -0.1, roll: -0.05}],
           tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.4, 0.55, 1.25], push: 0.08, slide: 0.14, roll: 0.03}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  rack: showPhoto("rack", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.16}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}]}),
  // the clip shows her set the whole rack down: backwards she lifts it off the ground
  coat: showOnce("h3-rack", 4.4, 0.1, {isSoft: false, shake: 0.004, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.1}], tall: [{rest: [0.5, 0.5, 1], push: 0.06}]}),
  squat: showOnce("h3-squat", 3.6, 0.2, {play: LIFT, tallScene: "h3-squat-tall", tallPlay: LIFT, dust: 0.5, lamp: 0.4, shake: 0.008, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}, {rest: [0.5, 0.5, 1.08], push: 0.04, roll: 0.02}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]}),
  sidesquat: showOnce("h3-side-squat", 3.6, 0.2, {play: LIFT, dust: 0.5, lamp: 0.4, shake: 0.008, ...WHOLE}),
  deadlift: showOnce("h3-deadlift", 3.6, 0.2, {play: LIFT, dust: 0.6, lamp: 0.4, shake: 0.008, ...WHOLE}),
  press: showOnce("h3-press", 3.6, 0.2, {play: LIFT, isTopHeld: true, dust: 0.5, lamp: 0.4, shake: 0.008, ...WHOLE}),
  // three pulls in the clip, one on every third beat
  row: showOnce("h3-row", 0, 4.6, {play: WALK, dust: 0.5, shake: 0.006, ...WHOLE}),
  carry: showFront("h3-carry", {play: WALK, dust: 0.5}),
  hug: showFront("h3-hug", {play: WALK, dust: 0.5}),
  sled: showFront("h3-sled", {play: WALK, dust: 0.7, shake: 0.01}),
  roll: showOnce("h3-roll", 0, 4.6, {play: WALK, dust: 0.6, shake: 0.006, ...WHOLE}),
  // the plate hits the others after a second
  load: showOnce("h3-load", 0.2, 3.4, {dust: 0.7, lampFlash: 0.3, shake: 0.006, lamp: 0.4}),
  // both hands meet on the second beat
  chalk: showOnce("h3-chalk", 0.3, 3.0, {play: {path: [[0, 0.4], [1, 1.3], [4, 3.2]], isWhole: true}, dust: 0.8, lampFlash: 0.4, shake: 0.008, lamp: 0.5}),
  grip: showOnce("h3-grip", 0.2, 4.2, {shake: 0.004, dust: 0.5}),
  hair: showOnce("h3-hair", 0.1, 4.6, {isTopHeld: true, shake: 0.002, dust: 0.5}),
  belt: showOnce("h3-belt", 0.1, 4.4, {shake: 0.003, dust: 0.5}),
  behind: showAway("h3-behind", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.8, 1]}, dust: 0.6, shake: 0.004}),
  sit: showOnce("h3-sit", 0.1, 4.7, {shake: 0.001, dust: 0.4}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}}),
};

export async function buildPlatewall({renderer, song}) {
  const pictures = await loadPictures("platewall", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("platewall", SCENE_DICT), airColour: [1, 0.97, 0.9], edgeColour: [0.5, 0.5, 0.47]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 128.3 beats a minute, so four beats are 1.9 seconds
  const at = findTurns(cutter, {rise: 9.35, drop1: 18.7, gap1: 31.8, verse1: 33.67, gap2: 46.76, drop2: 48.63, gap3: 61.73, drop3: 63.61, ask: 76.7, lift: 84.18, drop4: 93.53, gap4: 110.37, drop5: 112.24, gap5: 123.46, drop6: 127.2, low: 138.42, drop7: 144.04, gap6: 147.8,
    drop8: 151.52, gap7: 162.74, last: 166.48, end: 172.09});
  fill(0, at.rise, 8, ["hair", "grip/4", "belt"]);
  fill(at.rise, at.drop1, 8, ["load/6", "facealive", "behind/6"]);
  fill(at.drop1, at.gap1, 4, ["squat", "plates", "carry/6", "roaring/6", "plates", "press"]);
  fill(at.gap1, at.verse1, 99, ["belt"]);
  // "I said, just the bar, could you move, my dear", "Chalk on my palms and my hair tied tight"
  fill(at.verse1, at.gap2, 4, ["sit/6", "plates", "chalk", "hair/6", "deadlift", "plates"]);
  fill(at.gap2, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.gap3, 4, ["row/6", "plates", "carry/6", "sidesquat", "plates", "load"]);
  fill(at.gap3, at.drop3, 99, ["grip"]);
  // "Steel starts bending, the room goes still", "Up like a sunrise, slow and sure"
  fill(at.drop3, at.ask, 4, ["behind", "plates", "squat", "sled/6", "plates", "hug/6"]);
  // "That's all we have" "Then hold my coat" "I'll lift the rack"
  fill(at.ask, at.lift, 99, ["rack"]);
  fill(at.lift, at.drop4, 8, ["sit", "plates:0/4", "coat"]);
  fill(at.drop4, at.gap4, 4, ["roaring/6", "plates", "press", "roll/6", "plates", "row/6", "carry/6"]);
  fill(at.gap4, at.drop5, 99, ["facerage"]);
  fill(at.drop5, at.gap5, 4, ["squat", "plates", "sled/6", "hug/6", "plates"]);
  fill(at.gap5, at.drop6, 99, ["belt"]);
  fill(at.drop6, at.low, 4, ["sidesquat", "plates", "row/6", "load/6", "plates"]);
  fill(at.low, at.drop7, 8, ["coat", "behind/4"]);
  fill(at.drop7, at.gap6, 4, ["press", "plates"]);
  fill(at.gap6, at.drop8, 99, ["sit"]);
  fill(at.drop8, at.gap7, 4, ["roll/6", "plates/3", "deadlift", "plates/3", "sidesquat", "chalk"]);
  fill(at.gap7, at.last, 99, ["hair"]);
  fill(at.last, at.end, 6, ["sled", "roaring"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop4]], dropList: [at.drop1, at.verse1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.last],
                    stormList: [[at.drop4, at.gap4, 0.15], [at.drop5, at.gap5, 0.2], [at.drop7, at.gap6, 0.3], [at.drop8, at.gap7, 0.35], [at.last, at.end, 0.35]]});
}
