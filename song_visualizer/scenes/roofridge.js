// A sport film of real looking photos and short moving scenes: a lean woman in black runs at night along the ridge of the roofs of an old city.
// No animal is seen: she is the panther of the song. The windows in the roof are the equalizer: each pair is a sound, the deep ones near us, the high ones far
// off, and golden light shines out of them while it is loud. On the drops she leaps before the full moon. In the breakdown ("Aren't you afraid to fall?" "Every
// time. That's how I fly") she stands still on the last edge.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showPhoto,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/roofridge-pictures.js";
import {SCENE_DICT} from "../kit/roofridge-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "ridge-dark", lit: "ridge-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.5, vanish: 0.5, dust: 0.2, fog: 0.3, lamp: 0.6});
const SHOT_DICT = {
  ridge: lane, rush, floor,
  hero: showLiving("h3-face"),
  moon: showPhoto("moon", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.55, 1.4], push: 0.12}], tall: [{rest: [0.5, 0.5, 1], push: 0.1}]}),
  // she stands still on the last edge, and the camera flies from her face round to her back until the moon and the roofs are seen before her
  edge: showOnce("h3-edge", 0.1, 4.7, {isTopHeld: true, shake: 0.001, fog: 0.25, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  front: showFront("h3-front"),
  away: showAway("h3-away"),
  // she flies on the first beats and lands on the third; the end of the clip, where she has left the picture, is not used
  leap: showOnce("h3-leap", 0, 2.4, {play: {path: [[0, 0], [2, 1.0], [4, 2.0]], isWhole: true}, dust: 0.3, shake: 0.007, lamp: 0.4, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.06, slide: 0.03}], tall: [{rest: [0.55, 0.5, 1], push: 0.03, slide: 0.18}]}),
  crouch: showOnce("h3-crouch", 0, 4.4, {shake: 0.002, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.12}, {rest: [0.5, 0.58, 1.3], push: 0.12}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
};

export async function buildRoofridge({renderer, song}) {
  const pictures = await loadPictures("roofridge", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("roofridge", SCENE_DICT), airColour: [0.85, 0.9, 1], edgeColour: [0.45, 0.47, 0.52]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 138 beats a minute, so four beats are 1.7 seconds
  const at = findTurns(cutter, {drop1: 1.74, low1: 8.7, drop2: 15.65, low2: 22.61, verse1: 29.57, low3: 43.48, verse2: 50.43, gap1: 60.87, verse3: 64.35, ask: 78.26, fly: 85.22, drop3: 92.17, gap2: 102.61, drop4: 106.09, low4: 113.04, drop5: 126.96, drop6: 133.91, low5: 140.87,
    hit: 147.83, drop7: 151.3, gap3: 158.26, drop8: 161.74, low6: 166.96, last: 170.43, end: 175.65});
  fill(0, at.drop1, 99, ["moon:0"]);
  fill(at.drop1, at.low1, 4, ["front", "ridge", "leap", "away"]);
  fill(at.low1, at.drop2, 8, ["crouch", "ridge"]);
  fill(at.drop2, at.low2, 4, ["leap", "ridge", "front", "roaring"]);
  fill(at.low2, at.verse1, 8, ["edge", "facerage"]);
  // "I take the chimneys, I borrow the night"
  fill(at.verse1, at.low3, 5, ["away", "ridge", "crouch/8", "front", "rush", "leap/4"]);
  fill(at.low3, at.verse2, 8, ["facealive", "moon"]);
  // "Tiles are wet and the wind is mean"
  fill(at.verse2, at.gap1, 5, ["rush", "front", "ridge", "away", "hero"]);
  fill(at.gap1, at.verse3, 99, ["crouch"]);
  fill(at.verse3, at.ask, 5, ["ridge", "front", "leap/4", "facealive", "away", "ridge", "rush"]);
  // "Aren't you afraid to fall?" "Every time" "That's how I fly"
  fill(at.ask, at.fly, 99, ["edge"]);
  fill(at.fly, at.drop3, 8, ["crouch", "facerage"]);
  fill(at.drop3, at.gap2, 4, ["leap", "ridge", "front", "roaring", "rush", "away"]);
  fill(at.gap2, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.low4, 4, ["front", "ridge", "leap", "away"]);
  fill(at.low4, at.drop5, 8, ["moon", "crouch", "ridge", "facealive"]);
  fill(at.drop5, at.drop6, 4, ["roaring", "ridge", "leap", "front"]);
  fill(at.drop6, at.low5, 3, ["ridge", "away", "rush", "leap/4", "front"]);
  fill(at.low5, at.hit, 8, ["edge", "facerage"]);
  fill(at.hit, at.drop7, 4, ["front", "ridge"]);
  fill(at.drop7, at.gap3, 3, ["leap/4", "ridge", "roaring", "front", "rush"]);
  fill(at.gap3, at.drop8, 99, ["crouch"]);
  fill(at.drop8, at.low6, 3, ["ridge", "front", "leap/4", "away"]);
  fill(at.low6, at.last, 99, ["facerage"]);
  fill(at.last, at.end, 4, ["leap", "roaring", "ridge"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop3]], dropList: [at.drop1, at.drop2, at.verse1, at.verse2, at.verse3, at.drop3, at.drop4, at.drop5, at.drop6, at.hit, at.drop7, at.drop8, at.last],
                    stormList: [[at.drop3, at.gap2, 0.15], [at.drop5, at.low5, 0.3], [at.drop7, at.gap3, 0.3], [at.drop8, at.low6, 0.35], [at.last, at.end, 0.4]]});
}
