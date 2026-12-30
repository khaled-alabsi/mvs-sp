// A sport film of real looking photos and short moving scenes: a young karate fighter trains at night in an old wooden hall before the empty chair of his coach.
// A wall of paper doors is the equalizer: each door is a sound, and its panes glow from the floor upwards as high as it is loud. He falls and gets up again
// ("And I'd get up and I'd give him more"). In the breakdown ("Was that good, coach?" Silence. "So I go again") he bows to the chair.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFront, showLane, showLiving, showOnce, showPhoto,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/lastchair-pictures.js";
import {SCENE_DICT} from "../kit/lastchair-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WALL = {place: "screens-dark", lit: "screens-lights", seats: [0.15, 0.97, 1], horizon: 0.15, vanish: 0.5, dust: 0.35, fog: 0.1, lamp: 0.5};
const {floor} = showLane({...WALL, horizon: 0.22});
const SHOT_DICT = {
  screens: {...WALL, poseList: [], bounce: 0, shake: 0.005, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.38, 0.58, 1.5], push: 0.1, slide: 0.14, roll: 0.03}, {rest: [0.62, 0.48, 1.3], push: 0.12, slide: -0.1, roll: -0.03}],
            tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.4, 0.55, 1.2], push: 0.08, slide: 0.14, roll: 0.02}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  hero: showLiving("h3-face"),
  chair: showPhoto("chair", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.16}, {rest: [0.5, 0.56, 1.5], push: 0.12}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.55, 1.3], push: 0.1}]}),
  // two punches a second in the clip, nearly the song's beat: one on each beat
  punch: showOnce("h3-punch", 0, 4.6, {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}, dust: 0.6, lamp: 0.4, lampFlash: 0.3, shake: 0.01, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}, {rest: [0.5, 0.6, 1.3], push: 0.07, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}, {rest: [0.5, 0.55, 1.12], push: 0.05}]}),
  // the clip begins at the highest point of the kick and takes the leg down: backwards it is the kick, and it hits on the second beat
  kick: showOnce("h3-kick", 2.4, 0, {play: {path: [[0, 2.4], [1, 0.1], [2, 0], [4, 1.6]], isWhole: true}, dust: 0.6, lamp: 0.4, lampFlash: 0.3, shake: 0.01, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}], tall: [{rest: [0.55, 0.5, 1], push: 0.04}]}),
  // the same the other way round: the front kick and the jump hit on the second beat
  frontkick: showOnce("h3-front-kick", 2.4, 0, {play: {path: [[0, 2.4], [1, 0.1], [2, 0], [4, 1.6]], isWhole: true}, dust: 0.6, lamp: 0.4, lampFlash: 0.3, shake: 0.01, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}], tall: [{rest: [0.5, 0.5, 1], push: 0.04}]}),
  leap: showOnce("h3-leap", 0, 2.4, {isSoft: false, dust: 0.6, lamp: 0.4, lampFlash: 0.3, shake: 0.01, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}], tall: [{rest: [0.5, 0.5, 1], push: 0.04}]}),
  // one punch with each step, one lift, one block and one knee after the other, each hit on a beat
  sidepunch: showFront("h3-side-punch", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.6, shake: 0.009}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, dust: 0.6}),
  pushup: showFront("h3-pushup", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, shake: 0.003}),
  block: showFront("h3-block", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}, isTopHeld: true, dust: 0.6, shake: 0.009}),
  knee: showFront("h3-knee", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}, dust: 0.6, shake: 0.009}),
  belt: showOnce("h3-belt", 0.1, 4.2, {dust: 0.4}),
  // "the watch is mine"
  watch: showOnce("h3-watch", 0.2, 4.7, {shake: 0.001}),
  fallen: showOnce("h3-up", 0, 1.7, {shake: 0.001}),
  rising: showOnce("h3-up", 1.7, 4.6, {viewList: [{rest: [0.5, 0.53, 1.06], push: 0.1}], tall: [{rest: [0.5, 0.52, 1], push: 0.06}]}),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]}}),
  bowing: showOnce("h3-bow", 0, 4.6, {shake: 0, dust: 0.25}),
};

export async function buildLastchair({renderer, song}) {
  const pictures = await loadPictures("lastchair", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("lastchair", SCENE_DICT), airColour: [1, 0.9, 0.7], edgeColour: [0.5, 0.45, 0.36]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 128.6 beats a minute, so four beats are 1.9 seconds
  const at = findTurns(cutter, {rise: 7.47, drop1: 14.93, verse1: 28.0, drop2: 44.79, gap1: 55.99, drop3: 59.72, gap2: 70.92, drop4: 74.65, verse2: 85.85, hit: 100.78, ask: 104.51, one: 111.98, again: 113.85, drop5: 119.44, gap3: 130.64, drop6: 134.37, gap4: 145.57,
    drop7: 149.3, still: 160.5, drop8: 171.7, end: 175.43});
  fill(0, at.rise, 8, ["chair:0", "screens"]);
  fill(at.rise, at.drop1, 8, ["bowing", "belt"]);
  fill(at.drop1, at.verse1, 4, ["punch/6", "screens", "kick", "roaring/6", "screens", "frontkick"]);
  // "Old man sat there with a watch and a frown", "stay down", then "And I'd get up and I'd give him more"
  fill(at.verse1, at.drop2, 8, ["chair:1/6", "watch", "fallen/6", "rising", "pushup"]);
  fill(at.drop2, at.gap1, 4, ["leap", "screens", "sidepunch/6", "knee/6", "screens"]);
  fill(at.gap1, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.gap2, 4, ["block/6", "screens", "punch/6", "screens", "kick"]);
  fill(at.gap2, at.drop4, 99, ["pushup"]);
  fill(at.drop4, at.verse2, 4, ["frontkick", "screens", "roaring/6", "away/6", "screens"]);
  // "Winter took him, the watch is mine", "I wipe the dust and I leave it there"
  fill(at.verse2, at.hit, 8, ["watch", "chair:1", "hero", "belt"]);
  fill(at.hit, at.ask, 4, ["leap", "kick"]);
  // "Was that good, coach?" Silence "So I go again"
  fill(at.ask, at.one, 99, ["bowing"]);
  fill(at.one, at.again, 99, ["screens:0"]);
  fill(at.again, at.drop5, 6, ["away", "facerage"]);
  fill(at.drop5, at.gap3, 4, ["sidepunch/6", "screens", "knee/6", "screens", "block"]);
  fill(at.gap3, at.drop6, 99, ["pushup"]);
  fill(at.drop6, at.gap4, 4, ["punch/6", "screens", "block/6", "leap", "screens"]);
  fill(at.gap4, at.drop7, 99, ["watch"]);
  fill(at.drop7, at.still, 4, ["frontkick", "screens", "sidepunch/6", "knee/6", "screens"]);
  fill(at.still, at.drop8, 8, ["chair:0", "rising", "away"]);
  fill(at.drop8, at.end, 99, ["roaring"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.one], [at.again, at.drop5]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.hit, at.one, at.drop5, at.drop6, at.drop7, at.drop8],
                    stormList: [[at.drop5, at.gap3, 0.2], [at.drop6, at.gap4, 0.3], [at.drop7, at.still, 0.35]]});
}
