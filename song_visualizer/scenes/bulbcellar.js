// A sport film of real looking photos and short moving scenes: an old man trains alone at night in a cellar, and nobody knows. He shuts his phone away first.
// A wall of bare light bulbs is the equalizer: each row is a sound, and its bulbs burn from the floor upwards as high as it is loud. Without the music the
// cellar is dark. In the breakdown ("Who saw you?" "One man. The one in the mirror") he looks into his own eyes.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showFace, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/bulbcellar-pictures.js";
import {SCENE_DICT} from "../kit/bulbcellar-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WALL = {place: "bulbs-dark", lit: "bulbs-lights", seats: [0.12, 1, 1], horizon: 0.12, vanish: 0.5, dust: 0.45, fog: 0.15, lamp: 0.6};
const {floor} = showLane({...WALL, horizon: 0.2});
const SHOT_DICT = {
  bulbs: {...WALL, poseList: [], bounce: 0, shake: 0.005, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.38, 0.58, 1.6], push: 0.1, slide: 0.14, roll: 0.04}, {rest: [0.62, 0.45, 1.35], push: 0.12, slide: -0.1, roll: -0.04}],
          tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.4, 0.55, 1.25], push: 0.08, slide: 0.14, roll: 0.03}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  hero: showPhoto("hero"),
  // one swing takes four beats: forward and up on the first two, down between his legs on the next two; the clip goes on, so no swing is seen twice in a shot
  swing: showOnce("h3-swing", 0, 4.6, {play: {from: 0.1, speed: 0.82, surge: 0}, dust: 0.5, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.05}, {rest: [0.5, 0.56, 1.2], push: 0.05, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.04}]}),
  push: showOnce("h3-push", 0, 4.6, {play: {from: 0.1, speed: 1.08, surge: 0}, dust: 0.45, lamp: 0.4, shake: 0.006, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.05}, {rest: [0.5, 0.58, 1.3], push: 0.05, roll: -0.03}], tall: [{rest: [0.5, 0.51, 1], push: 0.04}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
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
  fill(0, at.gap1, 4, ["bulbs:0", "locker", "swing", "bulbs", "push", "facealive"]);
  fill(at.gap1, at.drop1, 99, ["facerage"]);
  fill(at.drop1, at.verse1, 4, ["swing", "bulbs", "roaring", "push", "bulbs", "swing", "hero"]);
  // "Phone's in the locker, the screen is black"
  fill(at.verse1, at.hit1, 6, ["locker", "facealive", "bulbs", "push", "swing", "hero", "bulbs"]);
  fill(at.hit1, at.gap2, 4, ["roaring", "bulbs", "swing", "push", "bulbs"]);
  fill(at.gap2, at.drop2, 99, ["facerage"]);
  // "Rep in the dark is a rep that's true"
  fill(at.drop2, at.ask, 4, ["push", "bulbs", "swing", "hero", "bulbs", "swing", "roaring", "push"]);
  // "Who saw you?" "One man" "The one in the mirror"
  fill(at.ask, at.wake, 99, ["mirror"]);
  fill(at.wake, at.drop3, 8, ["mirror", "facerage"]);
  fill(at.drop3, at.gap3, 4, ["roaring", "bulbs", "swing", "bulbs", "push", "swing"]);
  fill(at.gap3, at.drop4, 99, ["facealive"]);
  fill(at.drop4, at.gap4, 4, ["swing", "bulbs", "push", "roaring", "bulbs", "swing"]);
  fill(at.gap4, at.hit2, 99, ["facerage"]);
  fill(at.hit2, at.gap5, 4, ["bulbs", "roaring"]);
  fill(at.gap5, at.drop5, 99, ["push"]);
  fill(at.drop5, at.gap6, 3, ["bulbs", "swing/4", "roaring", "bulbs", "push/4", "bulbs"]);
  fill(at.gap6, at.drop6, 99, ["facerage"]);
  fill(at.drop6, at.gap7, 3, ["roaring", "bulbs", "swing/4", "bulbs", "push/4", "hero"]);
  fill(at.gap7, at.drop7, 99, ["swing"]);
  fill(at.drop7, at.still, 3, ["bulbs", "roaring", "swing/4", "bulbs", "push/4"]);
  fill(at.still, at.drop8, 8, ["mirror", "facerage"]);
  fill(at.drop8, at.end, 3, ["roaring", "bulbs", "swing/4", "bulbs"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop3], [at.still, at.drop8]], dropList: [0, at.drop1, at.hit1, at.drop2, at.drop3, at.drop4, at.hit2, at.drop5, at.drop6, at.drop7, at.drop8],
                    stormList: [[at.drop3, at.gap3, 0.2], [at.drop5, at.gap6, 0.3], [at.drop6, at.gap7, 0.35], [at.drop8, at.end, 0.4]]});
}
