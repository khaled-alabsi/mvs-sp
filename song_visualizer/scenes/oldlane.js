// A sport film of real looking photos and short moving scenes: a strong man runs through an old town at night after his phone has died.
// The iron lanterns on both walls of the lane are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// "One percent and the screen went black": every lantern goes out with the phone; they burn again as he runs. In the breakdown ("How far did you go?" "Far")
// he stands small on a hill far above the town.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/oldlane-pictures.js";
import {SCENE_DICT} from "../kit/oldlane-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "lane-dark", lit: "lane-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.45, vanish: 0.5, dust: 0.15, fog: 0.2, lamp: 0.6});
// he takes three steps a second in the clips, a little more where the song is loud
const RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  lane, rush, floor,
  // he stands on the hill, and the camera flies from his face round to his back until the whole town is seen below him
  far: showOnce("h3-far", 0.1, 4.7, {isTopHeld: true, shake: 0, dust: 0.1, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  phone: showOnce("h3-phone", 0, 4.6),
  ledge: showOnce("h3-ledge", 0, 3.6, {shake: 0.001}),
  laces: showOnce("h3-laces", 0.1, 4.6, {shake: 0.002}),
  front: showFront("h3-front", {play: RUN}),
  away: showAway("h3-away", {play: RUN}),
  bridge: showFront("h3-bridge", {play: RUN, fog: 0.2}),
  stairs: showAway("h3-stairs", {play: RUN}),
  siderun: showOnce("h3-side-run", 0, 4.6, {play: RUN, fog: 0.15, shake: 0.005, ...WHOLE}),
  touch: showFront("h3-touch", {play: RUN}),
  above: showOnce("h3-above", 0, 4.6, {play: RUN, dust: 0, shake: 0.002, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  lake: showFront("h3-lake", {play: RUN, fog: 0.2, dust: 0.15}),
  knees: showFront("h3-knees", {play: RUN, dust: 0.3}),
  pushup: showFront("h3-push-up", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, shake: 0.003}),
  // filmed in slow motion: he flies over the wall, lands and runs on
  leap: showOnce("h3-leap", 0, 3.4, {isSoft: false, dust: 0.3, lampFlash: 0.3, shake: 0.006, ...WHOLE}),
  fountain: showOnce("h3-fountain", 0, 4.6, {dust: 0.1, shake: 0.002}),
  lookround: showOnce("h3-look-round", 0.1, 4.6, {shake: 0.002}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {shake: 0.001, fog: 0.2}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: RUN}),
};

export async function buildOldlane({renderer, song}) {
  const pictures = await loadPictures("oldlane", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("oldlane", SCENE_DICT), airColour: [1, 0.78, 0.48], edgeColour: [0.5, 0.42, 0.32]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 145 beats a minute, so four beats are 1.66 seconds
  const at = findTurns(cutter, {dead: 6.62, wake: 13.24, drop1: 21.52, gap1: 31.45, drop2: 34.76, gap2: 41.38, drop3: 46.34, gap3: 57.93, drop4: 59.59, gap4: 67.86, drop5: 74.48, ask: 81.1, drop6: 92.69, gap5: 114.21, drop7: 115.86, low: 127.45, still: 134.07,
    drop8: 145.66, gap6: 153.93, drop9: 158.9, gap7: 167.17, last: 172.14, end: 175.45});
  fill(0, at.dead, 4, ["front/6", "lane", "away/6"]);
  // "One percent and the screen went black"
  fill(at.dead, at.wake, 6, ["phone/10", "ledge"]);
  fill(at.wake, at.drop1, 6, ["laces/8", "facealive", "lane:0"]);
  fill(at.drop1, at.gap1, 4, ["front/6", "lane", "roaring/6", "stairs", "lane"]);
  fill(at.gap1, at.drop2, 99, ["lake"]);
  fill(at.drop2, at.gap2, 4, ["bridge/6", "lane", "siderun/6"]);
  fill(at.gap2, at.drop3, 6, ["lane:0", "facerage"]);
  // "Left at the baker, right at the lake", "Now I know every stone in this land"
  fill(at.drop3, at.gap3, 4, ["lookround/6", "lane", "lake/6", "touch/8", "lane"]);
  fill(at.gap3, at.drop4, 99, ["pushup"]);
  fill(at.drop4, at.gap4, 4, ["knees/6", "lane", "leap/6", "rush"]);
  fill(at.gap4, at.drop5, 8, ["fountain", "breathe"]);
  fill(at.drop5, at.ask, 4, ["away/6", "lane", "leap/6"]);
  // "How far did you go?" "Nobody counted" "Far"
  fill(at.ask, at.drop6, 14, ["far", "above/8", "facealive/6"]);
  fill(at.drop6, at.gap5, 4, ["front/6", "lane", "siderun/6", "rush", "stairs/6", "lane", "bridge/6", "touch/6", "lane", "knees/6"]);
  fill(at.gap5, at.drop7, 99, ["lookround"]);
  fill(at.drop7, at.low, 4, ["leap", "lane", "away/6", "pushup/6", "rush", "above"]);
  fill(at.low, at.still, 8, ["fountain", "lookround"]);
  fill(at.still, at.drop8, 8, ["laces", "far/12", "breathe"]);
  fill(at.drop8, at.gap6, 4, ["roaring/6", "lane", "stairs/6", "rush"]);
  fill(at.gap6, at.drop9, 6, ["lake", "pushup"]);
  fill(at.drop9, at.gap7, 4, ["bridge", "lane/3", "siderun", "lane/3", "knees/6"]);
  fill(at.gap7, at.last, 6, ["touch", "fountain"]);
  fill(at.last, at.end, 99, ["roaring"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.dead, at.wake], [at.ask, at.drop6]], dropList: [0, at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.last],
                    stormList: [[at.drop6, at.gap5, 0.2], [at.drop8, at.gap6, 0.25], [at.drop9, at.gap7, 0.35], [at.last, at.end, 0.35]]});
}
