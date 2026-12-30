// A sport film of real looking photos and short moving scenes: a strong man runs in the red desert before a wall of dust that sounds like forty horses. No animal is seen.
// The fires on both sides of the red track are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// "Ground starts to talk before I can see": he kneels with his hand on the ground, and the stones jump. In the breakdown ("They were gone / But my legs / Didn't know
// that") the desert is empty and full of tracks, and he still runs. At the end it is morning.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/redthunder-pictures.js";
import {SCENE_DICT} from "../kit/redthunder-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const PATH = {place: "track-dark", lit: "track-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.45, vanish: 0.5, dust: 0.6, fog: 0.25, lamp: 0.6};
const {floor} = showLane(PATH);
const RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, REPEAT = {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]};
// two heavy steps a second in the clip, so half a second of it on one beat: a foot lands on every beat where it is loud, on every second one where it is quiet
const WALK = {path: [[0, 0.1], [9, 4.6]], paces: [0.5, 1]};
const WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  track: {...PATH, poseList: [], bounce: 0, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.4, 0.5, 1.5], push: 0.12, slide: 0.12, roll: 0.05}, {rest: [0.6, 0.5, 1.3], push: 0.14, slide: -0.1, roll: -0.05}],
          tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.42, 0.5, 1.25], push: 0.08, slide: 0.12, roll: 0.03}]},
  floor,
  // his run gets slow, and the camera flies from his face round to his back until the whole desert is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, dust: 0.1, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  front: showFront("h3-front", {play: RUN, dust: 0.7, shake: 0.009}),
  away: showAway("h3-away", {play: RUN, dust: 0.6}),
  storm: showFront("h3-storm", {play: RUN, dust: 0.9, shake: 0.011}),
  dune: showAway("h3-dune", {play: RUN, dust: 0.4}),
  side: showOnce("h3-side", 0, 4.6, {play: RUN, dust: 0.5, shake: 0.006, ...WHOLE}),
  shoes: showOnce("h3-shoes", 0, 4.6, {play: RUN, dust: 0.6, shake: 0.009}),
  above: showOnce("h3-above", 0, 4.6, {play: RUN, dust: 0, shake: 0.002, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  pushup: showFront("h3-push-up", {play: REPEAT, dust: 0.3, shake: 0.004}),
  log: showFront("h3-log", {play: WALK, dust: 0.4, shake: 0.007}),
  leap: showOnce("h3-leap", 0, 4.2, {dust: 0.4, shake: 0.006, lampFlash: 0.4}),
  listen: showOnce("h3-listen", 0, 4.6, {dust: 0.4, shake: 0.004}),
  ground: showOnce("h3-ground", 0, 4.6, {dust: 0.4, shake: 0.007}),
  dust: showOnce("h3-wall", 0, 4.6, {dust: 0.8, shake: 0.012, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.16}, {rest: [0.5, 0.55, 1.3], push: 0.16, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}]}),
  sand: showOnce("h3-sand", 0.1, 4.6, {dust: 0.3, shake: 0.002}),
  water: showOnce("h3-water", 0.1, 4.6, {isTopHeld: true, dust: 0.1, shake: 0.002}),
  empty: showOnce("h3-empty", 0.1, 4.7, {dust: 0.2, shake: 0}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {dust: 0.2, shake: 0.001}),
  facealive: showFace("h3-face", {dust: 0.4}),
  facerage: showStare("h3-face", {dust: 0.5}),
  roaring: showRoar("h3-roar", {play: RUN}),
  dawn: showOnce("h3-dawn", 0, 4.6, {dust: 0.1, shake: 0.001}),
};

export async function buildRedthunder({renderer, song}) {
  const pictures = await loadPictures("redthunder", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("redthunder", SCENE_DICT), airColour: [1, 0.56, 0.32], edgeColour: [0.52, 0.36, 0.28]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 152 beats a minute, so four beats are 1.58 seconds
  const at = findTurns(cutter, {hear: 4.74, rise: 12.63, drop1: 25.26, gap1: 36.32, drop2: 39.47, gap2: 48.95, drop3: 50.53, verse2: 61.58, gap3: 74.21, drop4: 77.37, ask: 88.42, drop5: 102.63, gap4: 112.11, drop6: 121.58, gap5: 142.11, drop7: 145.26, gap6: 162.63,
    drop8: 164.21, gap7: 167.37, end: 170.53});
  fill(0, at.hear, 6, ["ground", "facealive"]);
  // "Ground starts to talk before I can see"
  fill(at.hear, at.rise, 8, ["listen/12", "ground"]);
  fill(at.rise, at.drop1, 8, ["sand", "dust", "track", "front"]);
  fill(at.drop1, at.gap1, 4, ["roaring/6", "track", "side/6", "shoes", "track", "away"]);
  fill(at.gap1, at.drop2, 99, ["dust"]);
  fill(at.drop2, at.gap2, 4, ["storm/6", "track", "leap/8", "dune/6"]);
  fill(at.gap2, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.verse2, 4, ["front/6", "track", "pushup/6", "track", "log/8"]);
  // "I match her for ten breaths, maybe for eight"
  fill(at.verse2, at.gap3, 8, ["side/6", "track/4", "above", "away/6", "storm"]);
  fill(at.gap3, at.drop4, 99, ["water"]);
  fill(at.drop4, at.ask, 4, ["roaring/6", "track", "dune/6", "track", "leap/8"]);
  // "They were gone" "But my legs" "Didn't know that"
  fill(at.ask, at.drop5, 12, ["empty/10", "breathe", "far/14"]);
  fill(at.drop5, at.gap4, 4, ["front/6", "track", "shoes", "track", "away/6"]);
  fill(at.gap4, at.drop6, 8, ["listen", "empty", "above"]);
  fill(at.drop6, at.gap5, 4, ["dust/6", "track", "storm/6", "track", "pushup/6", "track", "side/6", "track", "log/8", "shoes"]);
  fill(at.gap5, at.drop7, 99, ["sand"]);
  fill(at.drop7, at.gap6, 4, ["roaring/6", "track", "dune/6", "track", "leap/8", "track", "log/8", "track"]);
  fill(at.gap6, at.drop8, 99, ["facerage"]);
  fill(at.drop8, at.gap7, 99, ["above"]);
  fill(at.gap7, at.end, 99, ["dawn"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.rise], [at.ask, at.drop5]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8],
                    stormList: [[at.drop1, at.gap1, 0.2], [at.drop4, at.ask, 0.25], [at.drop6, at.gap5, 0.3], [at.drop7, at.gap6, 0.45]]});
}
