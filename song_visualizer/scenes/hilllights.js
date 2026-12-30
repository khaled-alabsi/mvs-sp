// A sport film of real looking photos and short moving scenes: on Friday night nobody called him, so a strong young man carries iron in an old garage.
// The party is on the hill: its house lights are the equalizer, each part of the hill is a sound, and its windows light up from the foot to the top as high as
// it is loud. In the breakdown ("It's ringing now" "Let it ring. I'm busy") the phone shines alone on the floor, and the hill is dark.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/hilllights-pictures.js";
import {SCENE_DICT} from "../kit/hilllights-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const HILL = {place: "hill-dark", lit: "hill-lights", seats: [0.1, 0.9, 1], horizon: 0.12, vanish: 0.5, dust: 0.2, fog: 0.15, lamp: 0.6};
const {floor} = showLane({...HILL, horizon: 0.2});
const SHOT_DICT = {
  hill: {...HILL, poseList: [], bounce: 0, shake: 0.004, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.13}, {rest: [0.4, 0.52, 1.4], push: 0.1, slide: 0.1, roll: 0.02}, {rest: [0.6, 0.55, 1.3], push: 0.1, slide: -0.1, roll: -0.03}],
         tall: [{rest: [0.5, 0.5, 1], push: 0.1}, {rest: [0.42, 0.52, 1.18], push: 0.08, slide: 0.13}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  // the camera flies back from his face until the whole open gate and the hill behind it are seen
  gate: showOnce("h3-gate", 0.1, 4.7, {isTopHeld: true, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  phone: showPhoto("phone", {shake: 0, dust: 0.2, viewList: [{rest: [0.5, 0.48, 1.03], push: 0.2}], tall: [{rest: [0.5, 0.48, 1], push: 0.14}]}),
  carry: showFront("h3-carry", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}}),
  hillrun: showAway("h3-hill-run", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}}),
  row: showFront("h3-row", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, shake: 0.004}),
  lunge: showFront("h3-lunge", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, shake: 0.004}),
  pushup: showFront("h3-push-up", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, shake: 0.004}),
  slam: showOnce("h3-slam", 0.1, 3.0, {isSoft: false, isTopHeld: true, dust: 0.7, lampFlash: 0.4, shake: 0.009}),
  // the clip lets the bar down: backwards he lifts it
  deadlift: showOnce("h3-deadlift", 3.2, 0.1, {isSoft: false, play: {path: [[0, 3.2], [2.5, 0.4], [4, 0.1]], isWhole: true}, dust: 0.6, lamp: 0.4, shake: 0.006}),
  load: showOnce("h3-load", 0.1, 3.8, {dust: 0.4}),
  // "Same cold handshake every time"
  grip: showOnce("h3-grip", 0.1, 4.0, {dust: 0.4, shake: 0.001}),
  // the clip takes the iron down with control: backwards he presses it up, over his head on the second beat, and down again on the next two
  press: showOnce("h3-press", 3.4, 0.2, {play: {path: [[0, 3.4], [1.5, 0.4], [2.1, 0.2], [4, 3.4]], paces: [0.7, 1]}, dust: 0.45, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}, {rest: [0.5, 0.5, 1.08], push: 0.04, roll: 0.02}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]}),
  sitting: showOnce("h3-sit", 0, 1.7, {shake: 0.001}),
  rising: showOnce("h3-sit", 1.7, 4.5, {viewList: [{rest: [0.5, 0.55, 1.15], push: 0.14}], tall: [{rest: [0.5, 0.54, 1.06], push: 0.09}]}),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}}),
};

export async function buildHilllights({renderer, song}) {
  const pictures = await loadPictures("hilllights", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("hilllights", SCENE_DICT), airColour: [1, 0.85, 0.6], edgeColour: [0.45, 0.44, 0.42]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 126.3 beats a minute, so four beats are 1.9 seconds
  const at = findTurns(cutter, {rise: 15.2, drop1: 30.41, gap1: 41.8, drop2: 45.6, verse1: 57.0, one: 60.81, low: 64.61, drop3: 76.01, gap2: 87.41, drop4: 91.21, verse2: 102.62, ring: 117.82, alone: 125.41, wake: 131.12, drop5: 136.81, gap3: 148.22, drop6: 152.02, gap4: 163.42,
    drop7: 167.22, end: 174.82});
  // "Friday night and the phone lies still, lights of the party up on the hill"
  fill(0, at.rise, 8, ["gate", "sitting/11", "phone/7", "hill/7"]);
  // "Or load up the bar and get lost between"
  fill(at.rise, at.drop1, 8, ["rising", "hill:1", "load", "facerage/9"]);
  fill(at.drop1, at.gap1, 4, ["deadlift/6", "hill", "carry/6", "hill", "press/5"]);
  fill(at.gap1, at.drop2, 99, ["grip"]);
  fill(at.drop2, at.verse1, 4, ["slam/6", "hill", "roaring/6", "hill", "row/5"]);
  fill(at.verse1, at.one, 99, ["away"]);
  fill(at.one, at.low, 4, ["press", "hill/5"]);
  fill(at.low, at.drop3, 8, ["phone", "lunge", "pushup/9"]);
  fill(at.drop3, at.gap2, 4, ["hillrun/6", "hill", "carry/6", "hill", "deadlift/5"]);
  fill(at.gap2, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.verse2, 4, ["roaring/6", "hill", "slam/6", "hill", "press/5"]);
  // "Iron don't ask me where I have been", "Same cold handshake every time"
  fill(at.verse2, at.ring, 6, ["load/8", "hill", "grip", "row", "lunge/7"]);
  // "It's ringing now" "Let it ring" "I'm busy"
  fill(at.ring, at.alone, 4, ["sitting/7", "phone/99"]);
  fill(at.alone, at.wake, 99, ["gate"]);
  fill(at.wake, at.drop5, 6, ["grip", "facerage/7"]);
  fill(at.drop5, at.gap3, 4, ["deadlift/6", "hill", "pushup/6", "hill", "slam/5"]);
  fill(at.gap3, at.drop6, 99, ["away"]);
  fill(at.drop6, at.gap4, 4, ["hillrun/6", "hill", "row/6", "hill", "carry/5"]);
  fill(at.gap4, at.drop7, 99, ["load"]);
  fill(at.drop7, at.end, 4, ["roaring/8", "hill/9"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ring, at.drop5]], dropList: [at.drop1, at.drop2, at.one, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7],
                    stormList: [[at.drop4, at.verse2, 0.2], [at.drop5, at.gap3, 0.25], [at.drop6, at.gap4, 0.35], [at.drop7, at.end, 0.4]]});
}
