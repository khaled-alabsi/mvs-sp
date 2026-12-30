// A sport film of real looking photos and short moving scenes: a small quiet woman boxes at night on the stage of an empty old opera house.
// The golden balconies are the equalizer: each column of boxes is a sound, and its lamps burn from the lowest balcony upwards as high as it is loud.
// In the breakdown ("Where did you learn to be so gentle?" "Here") she winds the bandage round her fist and stands alone before the dark hall.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/velvetopera-pictures.js";
import {SCENE_DICT} from "../kit/velvetopera-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const HALL = {place: "opera-dark", lit: "opera-lights", seats: [0.05, 0.98, 1], horizon: 0.1, vanish: 0.5, dust: 0.35, fog: 0.1, lamp: 0.6};
const {floor} = showLane({...HALL, horizon: 0.25});
const SHOT_DICT = {
  opera: {...HALL, poseList: [], bounce: 0, shake: 0.005, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.15}, {rest: [0.36, 0.58, 1.6], push: 0.1, slide: 0.14, roll: 0.04}, {rest: [0.63, 0.46, 1.4], push: 0.12, slide: -0.12, roll: -0.04}],
          tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.4, 0.55, 1.25], push: 0.08, slide: 0.14, roll: 0.03}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  // two blows a second in the clip, nearly the song's beat; she hits faster where the music is loud
  bag: showOnce("h3-bag", 0, 4.6, {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]},dust: 0.6, lamp: 0.4, lampFlash: 0.3, shake: 0.011, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}, {rest: [0.52, 0.6, 1.3], push: 0.07, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}, {rest: [0.52, 0.55, 1.1], push: 0.05}]}),
  shadow: showOnce("h3-shadow", 0, 4.6, {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]},dust: 0.45, lamp: 0.4, shake: 0.009, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}, {rest: [0.5, 0.6, 1.3], push: 0.07, roll: -0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  wrapping: showOnce("h3-wrap", 0, 4.4, {shake: 0.001}),
  robe: showOnce("h3-robe", 0, 4.6, {shake: 0.001, fog: 0.1}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  skip: showFront("h3-skip", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.4}),
  stairs: showAway("h3-stairs", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  pushup: showFront("h3-push-up", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, shake: 0.004}),
  back: showAway("h3-bag-back", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.6}),
  duck: showFront("h3-duck", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, shake: 0.005}),
  speed: showFront("h3-speed", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.4}),
  walk: showOnce("h3-walk", 0.1, 4.6, {isTopHeld: true, shake: 0.001}),
  robeoff: showOnce("h3-robe-off", 0.1, 4.6, {isTopHeld: true, shake: 0.002}),
  glove: showOnce("h3-glove", 0.1, 4.4, {isTopHeld: true, shake: 0.001}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {isTopHeld: true, shake: 0.001}),
};

export async function buildVelvetopera({renderer, song}) {
  const pictures = await loadPictures("velvetopera", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("velvetopera", SCENE_DICT), airColour: [1, 0.82, 0.55], edgeColour: [0.52, 0.42, 0.32]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 134 beats a minute, so four beats are 1.8 seconds
  const at = findTurns(cutter, {rise: 7.16, drop1: 14.33, gap1: 26.87, verse1: 28.66, gap2: 41.19, drop2: 42.99, gap3: 55.52, drop3: 57.31, gap4: 69.85, drop4: 71.64, ask: 87.76, here: 100.3, wake: 109.25, drop5: 116.42, gap5: 127.16, drop6: 130.75, gap6: 141.49, drop7: 145.07,
    gap7: 157.61, drop8: 159.4, end: 170.15});
  fill(0, at.rise, 8, ["robe", "walk/9"]);
  fill(at.rise, at.drop1, 8, ["wrapping", "glove/9"]);
  fill(at.drop1, at.gap1, 4, ["bag/6", "opera", "shadow/6", "opera", "roaring/9"]);
  fill(at.gap1, at.verse1, 99, ["facealive"]);
  // "Silk on my shoulders, tape on my hands"
  fill(at.verse1, at.gap2, 4, ["robeoff/8", "opera", "skip/7", "duck/10"]);
  fill(at.gap2, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.gap3, 4, ["back/6", "opera", "pushup/6", "opera", "speed/9"]);
  fill(at.gap3, at.drop3, 99, ["facerage"]);
  // "Heavy bag swings till it shakes the roof"
  fill(at.drop3, at.gap4, 4, ["bag/6", "opera", "stairs/6", "opera", "duck/9"]);
  fill(at.gap4, at.drop4, 99, ["breathe"]);
  fill(at.drop4, at.ask, 4, ["speed/6", "opera", "skip/6", "opera", "back/6", "opera", "roaring/7"]);
  // "Mother came Sunday, she wrapped my wrist", then "Where did you learn to be so gentle?" "Here"
  fill(at.ask, at.here, 14, ["wrapping", "robe/15"]);
  fill(at.here, at.wake, 12, ["walk", "breathe/9"]);
  fill(at.wake, at.drop5, 8, ["robeoff", "glove/9"]);
  fill(at.drop5, at.gap5, 4, ["shadow/6", "opera", "stairs/6", "opera", "pushup/5"]);
  fill(at.gap5, at.drop6, 99, ["breathe"]);
  fill(at.drop6, at.gap6, 4, ["bag/6", "opera", "skip/6", "opera", "speed/5"]);
  fill(at.gap6, at.drop7, 99, ["wrapping"]);
  fill(at.drop7, at.gap7, 4, ["back/6", "opera", "duck/6", "opera", "shadow/9"]);
  fill(at.gap7, at.drop8, 99, ["glove"]);
  fill(at.drop8, at.end, 4, ["stairs/6", "opera", "roaring/6", "opera", "pushup/5"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop5]], dropList: [at.drop1, at.verse1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8],
                    stormList: [[at.drop5, at.gap5, 0.15], [at.drop6, at.gap6, 0.2], [at.drop7, at.gap7, 0.3], [at.drop8, at.end, 0.35]]});
}
