// A sport film of real looking photos and short moving scenes: a strong man trains alone at night in a cellar, and nobody knows. He shuts his phone away first.
// A wall of bare light bulbs is the equalizer: each row is a sound, and its bulbs burn from the floor upwards as high as it is loud. Without the music the
// cellar is dark. In the breakdown ("Who saw you?" "One man. The one in the mirror") he looks into his own eyes.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/bulbcellar-pictures.js";
import {SCENE_DICT} from "../kit/bulbcellar-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WALL = {place: "bulbs-dark", lit: "bulbs-lights", seats: [0.12, 1, 1], horizon: 0.12, vanish: 0.5, dust: 0.45, fog: 0.15, lamp: 0.6};
const {floor} = showLane({...WALL, horizon: 0.2});
const SHOT_DICT = {
  bulbs: {...WALL, poseList: [], bounce: 0, shake: 0.005, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.38, 0.58, 1.6], push: 0.1, slide: 0.14, roll: 0.04}, {rest: [0.62, 0.45, 1.35], push: 0.12, slide: -0.1, roll: -0.04}],
          tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.4, 0.55, 1.25], push: 0.08, slide: 0.14, roll: 0.03}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  // one swing takes four beats: forward and up on the first two, down between his legs on the next two; the clip goes on, so no swing is seen twice in a shot
  swing: showOnce("h3-swing", 0, 4.6, {play: {path: [[0, 0.1], [12, 4.6]], paces: [0.7, 1]}, dust: 0.5, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.05}, {rest: [0.5, 0.56, 1.2], push: 0.05, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.04}]}),
  push: showOnce("h3-push", 0, 4.6, {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.45, lamp: 0.4, shake: 0.006, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.05}, {rest: [0.5, 0.58, 1.3], push: 0.05, roll: -0.03}], tall: [{rest: [0.5, 0.51, 1], push: 0.04}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [12, 4.6]], paces: [0.7, 1]}}),
  // what he does alone in the dark, each jump, blow and step on a beat
  skip: showFront("h3-skip", {isTopHeld: true, play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}}),
  box: showFront("h3-box", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  goblet: showFront("h3-goblet", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, shake: 0.004}),
  situp: showFront("h3-sit-up", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, shake: 0.004}),
  stairs: showAway("h3-stairs", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  // the clip lets him down from the bar: backwards he pulls himself up
  pullup: showOnce("h3-pull-up", 4.2, 0.1, {isSoft: false, isTopHeld: true, shake: 0.004}),
  chalk: showOnce("h3-chalk", 0.1, 2.6, {dust: 0.7, lampFlash: 0.4}),
  cord: showOnce("h3-cord", 0.1, 4.6, {isTopHeld: true, shake: 0.001}),
  off: showOnce("h3-off", 0.1, 4.6, {shake: 0.001}),
  mirror: showOnce("h3-mirror", 0, 4.4, {shake: 0.001, dust: 0.25}),
  // the door is shut on the second beat
  locker: showOnce("h3-locker", 0.1, 3.2, {play: {path: [[0, 0.1], [1, 0.9], [4, 3.2]], isWhole: true}, shake: 0.006}),
};

export async function buildBulbcellar({renderer, song}) {
  const pictures = await loadPictures("bulbcellar", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("bulbcellar", SCENE_DICT), airColour: [1, 0.85, 0.6], edgeColour: [0.5, 0.42, 0.32]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 130 beats a minute, so four beats are 1.85 seconds
  const at = findTurns(cutter, {gap1: 11.08, drop1: 14.77, verse1: 27.69, hit1: 46.15, gap2: 55.38, drop2: 59.08, ask: 73.85, wake: 81.23, drop3: 88.62, gap3: 99.69, drop4: 103.38, gap4: 114.46, hit2: 118.15, gap5: 121.85, drop5: 125.54, gap6: 136.62,
    drop6: 140.31, gap7: 151.38, drop7: 155.08, still: 162.46, drop8: 169.85, end: 175.38});
  fill(0, at.gap1, 4, ["bulbs:0", "cord/8", "bulbs", "skip/9"]);
  fill(at.gap1, at.drop1, 99, ["facerage"]);
  fill(at.drop1, at.verse1, 4, ["swing/8", "bulbs", "push/8", "bulbs", "chalk/5"]);
  // "Phone's in the locker, the screen is black"
  fill(at.verse1, at.hit1, 6, ["locker", "facealive", "bulbs/4", "goblet/8", "situp", "bulbs/4", "stairs/7"]);
  fill(at.hit1, at.gap2, 6, ["box", "bulbs/4", "pullup", "bulbs/5"]);
  fill(at.gap2, at.drop2, 99, ["stairs"]);
  // "Rep in the dark is a rep that's true"
  fill(at.drop2, at.ask, 4, ["skip/6", "bulbs", "swing/6", "chalk", "bulbs", "push/9"]);
  // "Who saw you?" "One man" "The one in the mirror"
  fill(at.ask, at.wake, 99, ["mirror"]);
  fill(at.wake, at.drop3, 8, ["cord", "goblet/9"]);
  fill(at.drop3, at.gap3, 4, ["roaring/6", "bulbs", "box/6", "bulbs", "chalk/5"]);
  fill(at.gap3, at.drop4, 99, ["situp"]);
  fill(at.drop4, at.gap4, 6, ["swing", "bulbs/4", "stairs", "pullup/9"]);
  fill(at.gap4, at.hit2, 99, ["push"]);
  fill(at.hit2, at.gap5, 4, ["bulbs", "roaring/5"]);
  fill(at.gap5, at.drop5, 99, ["goblet"]);
  fill(at.drop5, at.gap6, 4, ["box/6", "bulbs", "skip/6", "bulbs", "locker/5"]);
  fill(at.gap6, at.drop6, 99, ["facerage"]);
  fill(at.drop6, at.gap7, 4, ["pullup/8", "bulbs", "situp/8", "bulbs/5"]);
  fill(at.gap7, at.drop7, 99, ["mirror"]);
  fill(at.drop7, at.still, 4, ["bulbs:0", "locker", "bulbs", "cord/5"]);
  fill(at.still, at.drop8, 8, ["mirror", "off/9"]);
  fill(at.drop8, at.end, 4, ["roaring/8", "bulbs/5"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop3], [at.still, at.drop8]], dropList: [0, at.drop1, at.hit1, at.drop2, at.drop3, at.drop4, at.hit2, at.drop5, at.drop6, at.drop7, at.drop8],
                    stormList: [[at.drop3, at.gap3, 0.2], [at.drop5, at.gap6, 0.3], [at.drop6, at.gap7, 0.35], [at.drop8, at.end, 0.4]]});
}
