// A sport film of real looking photos and short moving scenes: a lean woman in black runs at night along the ridge of the roofs of an old city.
// No animal is seen: she is the panther of the song. The windows in the roof are the equalizer: each pair is a sound, the deep ones near us, the high ones far
// off, and golden light shines out of them while it is loud. On the drops she leaps before the full moon. In the breakdown ("Aren't you afraid to fall?" "Every
// time. That's how I fly") she stands still on the last edge.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/roofridge-pictures.js";
import {SCENE_DICT} from "../kit/roofridge-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "ridge-dark", lit: "ridge-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.5, vanish: 0.5, dust: 0.2, fog: 0.3, lamp: 0.6});
const SHOT_DICT = {
  ridge: lane, rush, floor,
  moon: showPhoto("moon", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.55, 1.4], push: 0.12}], tall: [{rest: [0.5, 0.5, 1], push: 0.1}]}),
  // she stands still on the last edge, and the camera flies from her face round to her back until the moon and the roofs are seen before her
  edge: showOnce("h3-edge", 0.1, 4.7, {isTopHeld: true, shake: 0.001, fog: 0.25, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  front: showFront("h3-front", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  side: showFront("h3-side", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  climb: showAway("h3-climb", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  slide: showFront("h3-slide", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.4}),
  balance: showFront("h3-balance", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.1, shake: 0.002}),
  hops: showAway("h3-hops", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  // deeds that happen once: the ends of the clips, where she has left the picture, are not used
  vault: showOnce("h3-vault", 0.1, 2.2, {isSoft: false, shake: 0.006}),
  land: showOnce("h3-land", 0.1, 2.2, {isSoft: false, shake: 0.006}),
  pull: showOnce("h3-pull", 0.1, 4.6, {shake: 0.002}),
  // "She leaves me water, she knows what it's for"
  water: showOnce("h3-water", 0.1, 4.7, {isTopHeld: true, shake: 0.001}),
  laces: showOnce("h3-laces", 0.1, 4.4, {shake: 0.001}),
  // she flies on the first beats and lands on the fourth; the end of the clip, where she has left the picture, is not used
  leap: showOnce("h3-leap", 0, 2.4, {play: {path: [[0, 0], [3, 1.0], [7, 2.2]], isWhole: true}, dust: 0.3, shake: 0.007, lamp: 0.4, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.06, slide: 0.03}], tall: [{rest: [0.55, 0.5, 1], push: 0.03, slide: 0.18}]}),
  crouch: showOnce("h3-crouch", 0, 4.4, {shake: 0.002, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.12}, {rest: [0.5, 0.58, 1.3], push: 0.12}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
};

export async function buildRoofridge({renderer, song}) {
  const pictures = await loadPictures("roofridge", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("roofridge", SCENE_DICT), airColour: [0.85, 0.9, 1], edgeColour: [0.45, 0.47, 0.52]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 138 beats a minute, so four beats are 1.7 seconds
  const at = findTurns(cutter, {drop1: 1.74, low1: 8.7, drop2: 15.65, low2: 22.61, verse1: 29.57, low3: 43.48, verse2: 50.43, gap1: 60.87, verse3: 64.35, ask: 78.26, fly: 85.22, drop3: 92.17, gap2: 102.61, drop4: 106.09, low4: 113.04, drop5: 126.96, drop6: 133.91, low5: 140.87,
    hit: 147.83, drop7: 151.3, gap3: 158.26, drop8: 161.74, low6: 166.96, last: 170.43, end: 175.65});
  fill(0, at.drop1, 99, ["moon:0"]);
  fill(at.drop1, at.low1, 4, ["front/6", "ridge", "leap/7"]);
  fill(at.low1, at.drop2, 8, ["laces", "crouch/9"]);
  fill(at.drop2, at.low2, 4, ["side/6", "ridge", "vault/7"]);
  fill(at.low2, at.verse1, 8, ["edge", "facerage/9"]);
  // "I take the chimneys, I borrow the night", then "Two steps, one breath and the gap goes by"
  fill(at.verse1, at.low3, 4, ["climb/8", "ridge", "balance/8", "rush/6", "leap/7"]);
  fill(at.low3, at.verse2, 8, ["pull", "moon/9"]);
  // "Tiles are wet and the wind is mean"
  fill(at.verse2, at.gap1, 4, ["slide/6", "ridge", "hops/6", "rush", "land/5"]);
  fill(at.gap1, at.verse3, 99, ["facealive"]);
  // "She leaves me water, she knows what it's for"
  fill(at.verse3, at.ask, 4, ["away/6", "ridge", "side/6", "rush", "water/13"]);
  // "Aren't you afraid to fall?" "Every time" "That's how I fly"
  fill(at.ask, at.fly, 99, ["edge"]);
  fill(at.fly, at.drop3, 8, ["crouch", "balance/9"]);
  fill(at.drop3, at.gap2, 4, ["leap/6", "ridge", "front/6", "rush", "roaring/5"]);
  fill(at.gap2, at.drop4, 99, ["laces"]);
  fill(at.drop4, at.low4, 4, ["vault/6", "ridge", "away/7"]);
  fill(at.low4, at.drop5, 8, ["climb", "moon", "pull", "facealive/9"]);
  fill(at.drop5, at.drop6, 4, ["hops/6", "ridge", "land/7"]);
  fill(at.drop6, at.low5, 4, ["roaring/6", "rush", "side/7"]);
  fill(at.low5, at.hit, 8, ["edge", "crouch/9"]);
  fill(at.hit, at.drop7, 4, ["slide", "ridge/5"]);
  fill(at.drop7, at.gap3, 4, ["vault/6", "ridge", "front/7"]);
  fill(at.gap3, at.drop8, 99, ["water"]);
  fill(at.drop8, at.low6, 6, ["hops", "land/7"]);
  fill(at.low6, at.last, 99, ["balance"]);
  fill(at.last, at.end, 6, ["pull", "roaring/7"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop3]], dropList: [at.drop1, at.drop2, at.verse1, at.verse2, at.verse3, at.drop3, at.drop4, at.drop5, at.drop6, at.hit, at.drop7, at.drop8, at.last],
                    stormList: [[at.drop3, at.gap2, 0.15], [at.drop5, at.low5, 0.3], [at.drop7, at.gap3, 0.3], [at.drop8, at.low6, 0.35], [at.last, at.end, 0.4]]});
}
