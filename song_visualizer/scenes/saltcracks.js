// A sport film of real looking photos and short moving scenes: a woman runs alone over an endless white salt desert while the sun goes down.
// The water in the cracks between the salt plates is the equalizer: it burns golden, the deep sounds near us, the high ones at the horizon.
// "It started behind, now it wants to lead": her long shadow runs in front of her. In the breakdown ("I left footprints" "Nobody followed" "Good") we see her
// one line of prints. At the end she runs through the night, and stands under the stars.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/saltcracks-pictures.js";
import {SCENE_DICT} from "../kit/saltcracks-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const PLAIN = {place: "salt-dark", lit: "salt-lights", seats: [0, 1, 1], depth: [0.75, 0.04], horizon: 0.52, vanish: 0.5, dust: 0.2, fog: 0.1, lamp: 0.6};
const {floor} = showLane(PLAIN);
// she takes three steps a second in the clips, a little more where the song is loud
const RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, REPEAT = {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]};
const WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  salt: {...PLAIN, poseList: [], bounce: 0, shake: 0.006, viewList: [{rest: [0.5, 0.55, 1.03], push: 0.16}, {rest: [0.4, 0.62, 1.5], push: 0.12, slide: 0.12, roll: 0.05}, {rest: [0.6, 0.6, 1.3], push: 0.14, slide: -0.1, roll: -0.05}],
         tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.42, 0.58, 1.25], push: 0.08, slide: 0.12, roll: 0.03}]},
  floor,
  prints: showPhoto("prints", {shake: 0, dust: 0.1, viewList: [{rest: [0.5, 0.48, 1.02], push: 0.22}], tall: [{rest: [0.5, 0.5, 1], push: 0.14}]}),
  // her run gets slow, and the camera flies from her face round to her back until the whole white plain is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, dust: 0.1, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  front: showFront("h3-front", {play: RUN, dust: 0.3}),
  shadow: showAway("h3-shadow", {play: RUN, dust: 0.3}),
  wind: showFront("h3-wind", {play: RUN, dust: 0.7, shake: 0.009}),
  mirror: showFront("h3-mirror", {play: RUN}),
  siderun: showOnce("h3-side-run", 0, 4.6, {play: RUN, dust: 0.2, shake: 0.005, ...WHOLE}),
  tire: showOnce("h3-tire", 0, 4.6, {play: RUN, dust: 0.3, shake: 0.006, ...WHOLE}),
  nightrun: showOnce("h3-night-run", 0, 4.6, {play: RUN, shake: 0.004, ...WHOLE}),
  above: showOnce("h3-above", 0, 4.6, {play: RUN, dust: 0, shake: 0.002, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  // she lands on the second beat and runs on
  leap: showOnce("h3-leap", 0, 1.8, {isSoft: false, shake: 0.009, lampFlash: 0.3}),
  start: showOnce("h3-start", 0, 3.4, {isSoft: false, shake: 0.004, dust: 0.2}),
  pushup: showFront("h3-push-up", {play: REPEAT, shake: 0.003}),
  handful: showOnce("h3-handful", 0.1, 4.6, {shake: 0.001, dust: 0.1}),
  pour: showOnce("h3-pour", 0.1, 4.6, {isTopHeld: true, shake: 0.002}),
  band: showOnce("h3-band", 0.1, 4.6, {shake: 0.002, dust: 0.1}),
  lookfar: showOnce("h3-look-far", 0.1, 4.7, {shake: 0.001, dust: 0.2}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {shake: 0.001, dust: 0.1}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: RUN}),
  stars: showOnce("h3-stars", 0, 4.6, {dust: 0.05}),
};

export async function buildSaltcracks({renderer, song}) {
  const pictures = await loadPictures("saltcracks", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("saltcracks", SCENE_DICT), airColour: [1, 0.88, 0.7], edgeColour: [0.52, 0.45, 0.4]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 135 beats a minute, so four beats are 1.78 seconds
  const at = findTurns(cutter, {drop1: 3.56, gap1: 12.44, drop2: 17.78, gap2: 28.44, drop3: 32.0, gap3: 42.67, drop4: 46.22, gap4: 56.89, drop5: 60.44, ask: 71.11, rise: 80.0, drop6: 88.89, gap5: 99.56, drop7: 103.11, gap6: 113.78, drop8: 117.33, low: 122.67, drop9: 131.56,
    gap7: 136.89, still: 140.44, drop10: 142.22, sky: 149.33, drop11: 156.44, gap8: 167.11, end: 174.22});
  fill(0, at.drop1, 99, ["lookfar"]);
  fill(at.drop1, at.gap1, 4, ["front/6", "salt", "leap", "shadow/6"]);
  // "White on the ground and white in the sky"
  fill(at.gap1, at.drop2, 99, ["far"]);
  fill(at.drop2, at.gap2, 4, ["siderun/6", "salt", "wind", "mirror/6", "salt"]);
  fill(at.gap2, at.drop3, 99, ["pour"]);
  fill(at.drop3, at.gap3, 4, ["roaring/6", "salt", "tire/6", "salt", "front"]);
  fill(at.gap3, at.drop4, 99, ["band"]);
  // "Salt on my lips and salt on my skin"
  fill(at.drop4, at.gap4, 4, ["handful/6", "salt", "wind/6", "salt", "shadow"]);
  fill(at.gap4, at.drop5, 99, ["pour"]);
  fill(at.drop5, at.ask, 4, ["leap", "siderun/6", "salt", "pushup/6", "above"]);
  // "I left footprints" "Nobody followed" "Good"
  fill(at.ask, at.rise, 8, ["prints", "lookfar", "facealive/4"]);
  fill(at.rise, at.drop6, 8, ["breathe", "salt:0/4", "start"]);
  fill(at.drop6, at.gap5, 4, ["roaring/6", "salt", "mirror/6", "salt", "front"]);
  fill(at.gap5, at.drop7, 99, ["above"]);
  fill(at.drop7, at.gap6, 4, ["tire/6", "salt", "pushup/6", "salt", "wind"]);
  fill(at.gap6, at.drop8, 99, ["facerage"]);
  fill(at.drop8, at.low, 4, ["shadow", "salt", "siderun"]);
  fill(at.low, at.drop9, 8, ["far/12", "handful"]);
  fill(at.drop9, at.gap7, 4, ["leap", "salt", "roaring"]);
  fill(at.gap7, at.still, 99, ["band"]);
  fill(at.still, at.drop10, 99, ["facerage"]);
  fill(at.drop10, at.sky, 4, ["mirror/6", "salt", "tire/6"]);
  // the sun is gone
  fill(at.sky, at.drop11, 6, ["stars/10", "nightrun"]);
  fill(at.drop11, at.gap8, 4, ["start/6", "salt", "nightrun/6", "salt", "pushup"]);
  fill(at.gap8, at.end, 6, ["nightrun", "salt/4", "stars"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop6], [at.still, at.drop10], [at.sky, at.drop11]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.drop10, at.drop11],
                    stormList: [[at.drop6, at.gap5, 0.2], [at.drop10, at.sky, 0.3], [at.drop11, at.gap8, 0.35]]});
}
