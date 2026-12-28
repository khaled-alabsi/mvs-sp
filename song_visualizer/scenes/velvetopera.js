// A sport film of real looking photos and short moving scenes: a small quiet woman boxes at night on the stage of an empty old opera house.
// The golden balconies are the equalizer: each column of boxes is a sound, and its lamps burn from the lowest balcony upwards as high as it is loud.
// In the breakdown ("Where did you learn to be so gentle?" "Here") she winds the bandage round her fist and stands alone before the dark hall.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showFace, showLane, showLiving, showOnce,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/velvetopera-pictures.js";
import {SCENE_DICT} from "../kit/velvetopera-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const HALL = {place: "opera-dark", lit: "opera-lights", seats: [0.05, 0.98, 1], horizon: 0.1, vanish: 0.5, dust: 0.35, fog: 0.1, lamp: 0.6};
const {floor} = showLane({...HALL, horizon: 0.25});
const SHOT_DICT = {
  opera: {...HALL, poseList: [], bounce: 0, shake: 0.005, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.15}, {rest: [0.36, 0.58, 1.6], push: 0.1, slide: 0.14, roll: 0.04}, {rest: [0.63, 0.46, 1.4], push: 0.12, slide: -0.12, roll: -0.04}],
          tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.4, 0.55, 1.25], push: 0.08, slide: 0.14, roll: 0.03}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  hero: showLiving("h3-face"),
  // two blows a second in the clip, nearly the song's beat: one on each beat
  bag: showOnce("h3-bag", 0, 4.6, {play: {from: 0.1, speed: 1.11, surge: 0}, dust: 0.6, lamp: 0.4, lampFlash: 0.3, shake: 0.011, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}, {rest: [0.52, 0.6, 1.3], push: 0.07, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}, {rest: [0.52, 0.55, 1.1], push: 0.05}]}),
  shadow: showOnce("h3-shadow", 0, 4.6, {play: {from: 0.1, speed: 1.11, surge: 0}, dust: 0.45, lamp: 0.4, shake: 0.009, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}, {rest: [0.5, 0.6, 1.3], push: 0.07, roll: -0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  wrapping: showOnce("h3-wrap", 0, 4.4, {shake: 0.001}),
  robe: showOnce("h3-robe", 0, 4.6, {shake: 0.001, fog: 0.1}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
};

export async function buildVelvetopera({renderer, song}) {
  const pictures = await loadPictures("velvetopera", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("velvetopera", SCENE_DICT), airColour: [1, 0.82, 0.55], edgeColour: [0.52, 0.42, 0.32]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 134 beats a minute, so four beats are 1.8 seconds
  const at = findTurns(cutter, {rise: 7.16, drop1: 14.33, gap1: 26.87, verse1: 28.66, gap2: 41.19, drop2: 42.99, gap3: 55.52, drop3: 57.31, gap4: 69.85, drop4: 71.64, ask: 87.76, here: 100.3, wake: 109.25, drop5: 116.42, gap5: 127.16, drop6: 130.75, gap6: 141.49, drop7: 145.07,
    gap7: 157.61, drop8: 159.4, end: 170.15});
  fill(0, at.rise, 8, ["robe", "opera:0"]);
  fill(at.rise, at.drop1, 8, ["wrapping", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["bag", "opera", "shadow", "roaring", "opera", "bag", "shadow"]);
  fill(at.gap1, at.verse1, 99, ["facealive"]);
  // "Silk on my shoulders, tape on my hands"
  fill(at.verse1, at.gap2, 5, ["robe/8", "opera", "hero", "shadow", "facealive"]);
  fill(at.gap2, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.gap3, 4, ["bag", "opera", "roaring", "shadow", "opera", "hero"]);
  fill(at.gap3, at.drop3, 99, ["facerage"]);
  // "Heavy bag swings till it shakes the roof"
  fill(at.drop3, at.gap4, 4, ["shadow", "opera", "bag", "hero", "opera", "bag", "roaring"]);
  fill(at.gap4, at.drop4, 99, ["facealive"]);
  fill(at.drop4, at.ask, 4, ["bag", "opera", "shadow", "opera", "roaring", "bag", "opera"]);
  // "Mother came Sunday, she wrapped my wrist", then "Where did you learn to be so gentle?" "Here"
  fill(at.ask, at.here, 14, ["wrapping", "robe"]);
  fill(at.here, at.wake, 12, ["opera:0", "facealive"]);
  fill(at.wake, at.drop5, 8, ["robe", "facerage"]);
  fill(at.drop5, at.gap5, 4, ["bag", "opera", "shadow", "roaring", "opera", "bag"]);
  fill(at.gap5, at.drop6, 99, ["facerage"]);
  fill(at.drop6, at.gap6, 4, ["shadow", "opera", "bag", "roaring", "opera", "shadow"]);
  fill(at.gap6, at.drop7, 99, ["wrapping"]);
  fill(at.drop7, at.gap7, 3, ["roaring", "opera", "bag/4", "opera", "shadow/4", "hero"]);
  fill(at.gap7, at.drop8, 99, ["facerage"]);
  fill(at.drop8, at.end, 3, ["bag/4", "opera", "roaring", "opera", "shadow/4"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop5]], dropList: [at.drop1, at.verse1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8],
                    stormList: [[at.drop5, at.gap5, 0.15], [at.drop6, at.gap6, 0.2], [at.drop7, at.gap7, 0.3], [at.drop8, at.end, 0.35]]});
}
