// A sport film of real looking photos and short moving scenes: a small tough woman fights against a storm on a mountain ridge, then turns round and the storm carries her.
// The plain cloth flags on both sides of the ridge path are the equalizer: lanterns light each pair as loud as its sound is, the deep ones near us, the high ones far off.
// Until the breakdown she leans into the wind and every flag points against her. "Then I turned around / Same wind / Now it works for me": from there on she flies.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/ridgeflags-pictures.js";
import {SCENE_DICT} from "../kit/ridgeflags-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "ridge-dark", lit: "ridge-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.45, vanish: 0.5, dust: 0.6, fog: 0.3, lamp: 0.6});
const SHOT_DICT = {
  ridge: {...lane, shake: 0.007}, rush, floor,
  hero: showLiving("h3-face", {dust: 0.6}),
  // she stands firm in the storm, and the camera flies from her face round to her back until the whole ridge is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0.002, dust: 0.5, fog: 0.3, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  // two steps a second in the clip, 2.53 beats a second in the song: a little faster, so a foot lands on every beat
  lean: showFront("h3-lean", {play: {from: 0, speed: 1.26, surge: 0}, dust: 0.8, shake: 0.011}),
  close: showFront("h3-close", {play: {from: 0, speed: 1.26, surge: 0}, dust: 0.8, shake: 0.011}),
  flying: showFront("h3-fly", {dust: 0.5}),
  away: showAway("h3-away", {dust: 0.5}),
  stand: showOnce("h3-stand", 0, 4.6, {dust: 0.6, shake: 0.004}),
  facealive: showFace("h3-face", {dust: 0.6}),
  facerage: showStare("h3-face", {dust: 0.6}),
  roaring: showRoar("h3-roar"),
};

export async function buildRidgeflags({renderer, song}) {
  const pictures = await loadPictures("ridgeflags", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("ridgeflags", SCENE_DICT), airColour: [1, 0.86, 0.62], edgeColour: [0.5, 0.46, 0.4]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 152.7 beats a minute, so four beats are 1.57 seconds
  const at = findTurns(cutter, {rise: 4.72, drop1: 15.72, gap1: 26.72, drop2: 28.29, gap2: 39.29, drop3: 40.86, verse2: 51.87, hit: 66.01, calm: 67.58, drop4: 72.3, gap3: 83.3, drop5: 84.87, gap4: 95.87, drop6: 97.45, wait: 99.02, drop7: 103.73, turn: 114.73,
    back: 122.59, beat: 128.88, drop8: 154.03, top: 166.6, end: 172.89});
  fill(0, at.rise, 99, ["far"]);
  fill(at.rise, at.drop1, 8, ["facealive", "ridge:0", "lean", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["lean", "ridge", "roaring", "close", "ridge", "rush"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  // "Flags on the ridge all pointing at me"
  fill(at.drop2, at.gap2, 4, ["ridge", "lean", "rush", "close", "roaring", "ridge", "lean"]);
  fill(at.gap2, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.verse2, 4, ["lean", "ridge", "close", "roaring", "rush", "close", "ridge"]);
  // "Two steps forward and one step stays"
  fill(at.verse2, at.hit, 8, ["lean", "ridge", "close", "facealive", "stand"]);
  fill(at.hit, at.calm, 99, ["roaring"]);
  fill(at.calm, at.drop4, 99, ["stand"]);
  fill(at.drop4, at.gap3, 4, ["close", "ridge", "lean", "roaring", "rush", "ridge"]);
  fill(at.gap3, at.drop5, 99, ["facerage"]);
  fill(at.drop5, at.gap4, 4, ["lean", "ridge", "close", "rush", "roaring", "ridge"]);
  fill(at.gap4, at.drop6, 99, ["facerage"]);
  fill(at.drop6, at.wait, 99, ["roaring"]);
  fill(at.wait, at.drop7, 6, ["ridge:0", "hero"]);
  fill(at.drop7, at.turn, 4, ["close", "ridge", "lean", "rush", "roaring", "ridge"]);
  // "Then I turned around" "Same wind" "Now it works for me"
  fill(at.turn, at.back, 99, ["stand"]);
  fill(at.back, at.beat, 8, ["ridge:0", "facealive"]);
  fill(at.beat, at.drop8, 8, ["flying", "ridge", "away", "roaring/4", "rush/4", "facealive", "ridge", "away"]);
  fill(at.drop8, at.top, 4, ["roaring", "ridge", "flying", "away", "rush", "flying", "ridge", "roaring", "away"]);
  fill(at.top, at.end, 99, ["stand"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.rise], [at.turn, at.beat]], dropList: [at.drop1, at.drop2, at.drop3, at.hit, at.drop4, at.drop5, at.drop6, at.drop7, at.beat, at.drop8],
                    stormList: [[at.drop1, at.gap1, 0.2], [at.drop4, at.gap3, 0.3], [at.drop7, at.turn, 0.4], [at.drop8, at.top, 0.3]]});
}
