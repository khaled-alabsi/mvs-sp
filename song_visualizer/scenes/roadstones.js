// A sport film of real looking photos and short moving scenes: a gigantic man carries a heavy sandbag down an endless forest road at night, one more stone each time.
// The white stones at both edges of the road are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// In the breakdown ("The last sign had no number" "I wrote one on it") he presses his chalk hand on an empty stone, and the print stays.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showPhoto,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/roadstones-pictures.js";
import {SCENE_DICT} from "../kit/roadstones-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "stones-dark", lit: "stones-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.42, vanish: 0.5, dust: 0.1, fog: 0.35, lamp: 0.6});
const SHOT_DICT = {
  road: lane, rush: {...rush, way: 0.6}, floor,
  hero: showLiving("h3-face", {fog: 0.25}),
  bottles: showPhoto("bottles", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.16}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}]}),
  // his walk gets slow, and the camera flies from his face round to his back until the whole road is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, fog: 0.3, dust: 0.05, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  // two heavy steps a second in the clip, 2.45 beats a second in the song: a little faster, so a foot lands on every beat
  carry: showFront("h3-carry", {play: {from: 0, speed: 1.22, surge: 0}, shake: 0.01, dust: 0.15}),
  away: showAway("h3-away", {play: {from: 0, speed: 1.22, surge: 0}, shake: 0.009, dust: 0.15}),
  mark: showOnce("h3-mark", 0, 4.6, {dust: 0.1, fog: 0.2}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
};

export async function buildRoadstones({renderer, song}) {
  const pictures = await loadPictures("roadstones", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("roadstones", SCENE_DICT), airColour: [0.86, 0.94, 1], edgeColour: [0.44, 0.48, 0.52]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 147 beats a minute, so four beats are 1.63 seconds
  const at = findTurns(cutter, {drop1: 1.63, gap1: 8.16, drop2: 14.69, gap2: 24.49, drop3: 27.76, gap3: 37.55, drop4: 40.82, gap4: 50.61, drop5: 53.88, gap5: 63.67, drop6: 66.94, station: 73.47, ask: 83.27, drop7: 93.06, gap6: 102.86, drop8: 106.12, gap7: 115.92,
    drop9: 119.18, low: 122.45, drop10: 132.24, gap8: 142.04, drop11: 145.31, wide: 153.47, drop12: 158.37, gap9: 164.9, last: 171.43, end: 174.69});
  fill(0, at.drop1, 99, ["facerage"]);
  fill(at.drop1, at.gap1, 4, ["carry", "road", "roaring", "rush"]);
  // "Little green sign with a number in white"
  fill(at.gap1, at.drop2, 8, ["road:0", "facealive"]);
  fill(at.drop2, at.gap2, 4, ["carry", "road", "away", "rush", "roaring", "road"]);
  fill(at.gap2, at.drop3, 99, ["hero"]);
  fill(at.drop3, at.gap3, 4, ["carry", "road", "roaring", "away", "rush", "road"]);
  fill(at.gap3, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.gap4, 4, ["carry", "rush", "road", "away", "roaring", "road"]);
  fill(at.gap4, at.drop5, 99, ["facealive"]);
  fill(at.drop5, at.gap5, 4, ["carry", "road", "away", "rush", "carry", "road"]);
  fill(at.gap5, at.drop6, 99, ["facerage"]);
  fill(at.drop6, at.station, 4, ["roaring", "road", "carry", "rush"]);
  // "Bought one water and he gave me two"
  fill(at.station, at.ask, 8, ["bottles", "road:0", "facealive"]);
  // "The last sign had no number" "I wrote one on it"
  fill(at.ask, at.drop7, 10, ["mark", "road:0/6", "facerage"]);
  fill(at.drop7, at.gap6, 4, ["roaring", "road", "carry", "rush", "away", "road"]);
  fill(at.gap6, at.drop8, 99, ["hero"]);
  fill(at.drop8, at.gap7, 4, ["carry", "road", "roaring", "rush", "away", "road"]);
  fill(at.gap7, at.drop9, 99, ["facerage"]);
  fill(at.drop9, at.low, 4, ["carry", "road"]);
  fill(at.low, at.drop10, 10, ["far", "road:0/6", "facealive"]);
  fill(at.drop10, at.gap8, 4, ["roaring", "road", "carry", "rush", "away", "road"]);
  fill(at.gap8, at.drop11, 99, ["facerage"]);
  fill(at.drop11, at.wide, 4, ["carry", "road", "roaring", "rush", "road"]);
  fill(at.wide, at.drop12, 8, ["away", "facerage"]);
  fill(at.drop12, at.gap9, 3, ["roaring/4", "road", "rush", "carry/4", "road"]);
  fill(at.gap9, at.last, 99, ["far"]);
  fill(at.last, at.end, 4, ["roaring", "carry"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.station, at.drop7], [at.gap9, at.last]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.drop10, at.drop11, at.drop12, at.last],
                    stormList: [[at.drop7, at.gap6, 0.15], [at.drop10, at.gap8, 0.2], [at.drop12, at.gap9, 0.3], [at.last, at.end, 0.35]]});
}
