// A sport film of real looking photos and short moving scenes: a big heavy man gets up at night, ties his shoes and runs from his own black shadow.
// No dog is ever seen: the "black dog" of the song is his shadow. It bends over him on his bed, stands before him as high as a house and chases him under a long
// bridge. In the breakdown ("Is he still behind you?" "No. He's walking beside me now") he walks through the first light, and it lies small and soft beside him.
// The upright lamps on the bridge's pillars are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/shadowbridge-pictures.js";
import {SCENE_DICT} from "../kit/shadowbridge-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "bridge-dark", lit: "bridge-lights", seats: [0, 1, 1], depth: [0.75, 0.03], horizon: 0.42, vanish: 0.5, dust: 0.35, fog: 0.25, lamp: 0.6});
const SHOT_DICT = {
  bridge: lane, rush, floor,
  hero: showLiving("h3-face", {isTopHeld: true, viewList: [{rest: [0.5, 1, 1.0], push: 0.1}], tall: [{rest: [0.5, 1, 1.0], push: 0.07}]}),
  // twelve heavy steps: a foot lands on every beat, on every second one where the song is quiet
  front: showFront("h3-front", {play: {path: [[0, 0.1], [12, 4.45]], paces: [0.5, 1]}, isTopHeld: true, viewList: [{rest: [0.5, 1, 1.02], push: 0.05}, {rest: [0.5, 1, 1.4], push: 0.08}], tall: [{rest: [0.5, 1, 1.0], push: 0.05}, {rest: [0.5, 1, 1.2], push: 0.07}]}),
  // eight steps
  away: showAway("h3-away", {play: {path: [[0, 0.4], [8, 4.61]], paces: [0.5, 1]}, isTopHeld: true, light: 0.92, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}, {rest: [0.5, 1, 1.3], push: 0.06}], tall: [{rest: [0.5, 1, 1.0], push: 0.07}, {rest: [0.5, 1, 1.15], push: 0.05}]}),
  // he raises his fists, and so does the giant on the wall
  giant: showOnce("h3-shadow", 1.1, 3.6, {isSoft: false, isTopHeld: true, dust: 0.4, shake: 0.006, lamp: 0.2, light: 0.9, viewList: [{rest: [0.5, 1, 1.0], push: 0.05}], tall: [{rest: [0.5, 1, 1.0], push: 0.03}]}),
  // the camera flies back from his face until the giant behind him is seen whole
  wall: showOnce("h3-wall", 0.1, 4.7, {isSoft: false, isTopHeld: true, light: 0.86, dust: 0.15, shake: 0.001, lamp: 0.05, viewList: [{rest: [0.5, 1, 1.0], push: 0.02}], tall: [{rest: [0.5, 1, 1.0], push: 0.0}]}),
  // the clip in which he lowers his head plays backwards: he sits bent, then raises his head to us
  // on a tall screen the camera glides from him to the shadow at his side
  sitting: showOnce("h3-sit", 4.7, 3.3, {shake: 0.001, fog: 0.15, tall: [{rest: [0.57, 0.5, 1.0], push: 0.03, slide: 0.08}]}),
  waking: showOnce("h3-sit", 3.3, 0.1, {viewList: [{rest: [0.5, 0.56, 1.2], push: 0.14}], tall: [{rest: [0.57, 0.54, 1.0], push: 0.05}]}),
  // both ends of the lace are pulled tight on the second beat
  laces: showOnce("h3-laces", 0.4, 3.0, {play: {path: [[0, 0.4], [1, 1.25], [4, 3.0]], isWhole: true}, shake: 0.004, lamp: 0.2}),
  // his forehead sinks only a little, so each shot plays much of the clip
  facealive: showFace("h3-face", {isTopHeld: true, play: {path: [[0, 0], [1, 3.2]], isWhole: true, isSoft: true}, viewList: [{rest: [0.5, 1, 1.02], push: 0.12}, {rest: [0.5, 1, 1.3], push: 0.12}], tall: [{rest: [0.5, 1, 1.0], push: 0.08}, {rest: [0.5, 1, 1.12], push: 0.08}]}),
  facerage: showStare("h3-face", {isTopHeld: true, play: {path: [[0, 1.2], [1, 4.7]], isWhole: true, isSoft: true}, viewList: [{rest: [0.5, 1, 1.04], push: 0.25}], tall: [{rest: [0.5, 1, 1.0], push: 0.13}]}),
  // he shouts while he runs at us: fourteen steps
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.17], [14, 4.33]], paces: [0.5, 1]}, isTopHeld: true, viewList: [{rest: [0.5, 1, 1.02], push: 0.1}, {rest: [0.5, 1, 1.3], push: 0.1}], tall: [{rest: [0.5, 1, 1.0], push: 0.06}, {rest: [0.5, 1, 1.15], push: 0.06}]}),
  beside: showOnce("h3-beside", 0, 4.6, {isSoft: false, isTopHeld: true, light: 0.9, dust: 0.15, lamp: 0, shake: 0.001, viewList: [{rest: [0.5, 1, 1.0], push: 0.04}], tall: [{rest: [0.55, 1, 1.0], push: 0.0}]}),
};

export async function buildShadowbridge({renderer, song}) {
  const pictures = await loadPictures("shadowbridge", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("shadowbridge", SCENE_DICT), airColour: [0.85, 0.92, 1], edgeColour: [0.45, 0.45, 0.5]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 143 beats a minute, so four beats are 1.7 seconds
  const at = findTurns(cutter, {drop1: 15.1, verse1: 18.46, drop2: 28.53, drop3: 41.96, verse2: 53.71, drop4: 68.81, drop5: 82.24, still: 93.99, ask: 95.66, drop6: 109.09, drop7: 122.52, gap: 132.59, drop8: 135.94, gap2: 145.17, drop9: 156.08, end: 167.83});
  fill(0, at.drop1, 6, ["bridge:0", "sitting/8", "hero", "bridge", "waking/8"]);
  fill(at.drop1, at.verse1, 4, ["roaring", "bridge"]);
  // "He sat on my chest for a year and a day", then "Tonight I got up and I put on my shoes"
  fill(at.verse1, at.drop2, 8, ["sitting", "waking", "laces"]);
  fill(at.drop2, at.drop3, 4, ["front:0", "bridge", "away", "rush", "giant/6", "front", "bridge"]);
  fill(at.drop3, at.verse2, 4, ["roaring", "rush", "front", "bridge", "away", "giant/6"]);
  // "Under the bridge and along the wall, I hear his paws and I hear them fall"
  fill(at.verse2, at.drop4, 6, ["away", "wall/8", "bridge", "front", "facealive", "rush"]);
  fill(at.drop4, at.drop5, 4, ["front", "bridge", "roaring", "rush", "away", "giant/6", "bridge"]);
  fill(at.drop5, at.still, 4, ["rush", "front", "bridge", "facerage", "away", "bridge"]);
  // "Is he still behind you?" "No" "He's walking beside me now"
  fill(at.still, at.ask, 99, ["wall"]);
  fill(at.ask, at.drop6, 16, ["beside", "facealive/8", "away/8"]);
  fill(at.drop6, at.drop7, 4, ["front:0", "bridge", "roaring", "rush", "giant/6", "away", "bridge"]);
  fill(at.drop7, at.gap, 3, ["roaring", "bridge", "front", "rush", "away", "bridge"]);
  fill(at.gap, at.drop8, 99, ["facerage"]);
  fill(at.drop8, at.gap2, 3, ["front", "bridge", "giant/6", "rush", "roaring", "away"]);
  fill(at.gap2, at.drop9, 6, ["laces", "facerage", "bridge", "waking/8"]);
  fill(at.drop9, at.end, 3, ["roaring", "bridge", "front", "rush", "away", "giant/6"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.still, at.drop6]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9],
                    stormList: [[at.drop6, at.drop7, 0.3], [at.drop7, at.gap, 0.4], [at.drop8, at.gap2, 0.45], [at.drop9, at.end, 0.5]]});
}
