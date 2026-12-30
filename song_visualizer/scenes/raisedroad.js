// A sport film of real looking photos and short moving scenes: the bridge of an old harbour is up, everybody waits, and a tall runner takes the long way round.
// The road that stands upright in the air is the equalizer: rows of red lamps on it, each column is a sound and burns from below as high as it is loud.
// In the breakdown ("You could have waited" "I did that once" "It took ten years") he stands before the waiting lorries. At the end he is on the other side.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/raisedroad-pictures.js";
import {SCENE_DICT} from "../kit/raisedroad-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WALL = {place: "bridge-dark", lit: "bridge-lights", seats: [0.24, 0.96, 1], horizon: 0.24, vanish: 0.5, dust: 0.15, fog: 0.3, lamp: 0.6};
const {floor} = showLane(WALL);
// he takes three steps a second in the clips, a little more where the song is loud
const RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, REPEAT = {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]};
const WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  bridge: {...WALL, poseList: [], bounce: 0, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.4, 0.6, 1.6], push: 0.12, slide: 0.12, roll: 0.05}, {rest: [0.6, 0.48, 1.35], push: 0.14, slide: -0.1, roll: -0.05}],
           tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.42, 0.55, 1.25], push: 0.08, slide: 0.12, roll: 0.03}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  // his run gets slow, and the camera flies from his face round to his back until the whole harbour is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, fog: 0.3, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  cranes: showPhoto("cranes", {shake: 0.003, fog: 0.3, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.2, roll: 0.08}], tall: [{rest: [0.5, 0.5, 1.03], push: 0.14, roll: 0.06}]}),
  front: showFront("h3-front", {play: RUN}),
  away: showAway("h3-away", {play: RUN}),
  alley: showFront("h3-alley", {play: RUN}),
  balance: showFront("h3-balance", {play: RUN}),
  stairs: showAway("h3-stairs", {play: RUN}),
  siderun: showOnce("h3-side-run", 0, 4.6, {play: RUN, fog: 0.2, shake: 0.005, ...WHOLE}),
  above: showOnce("h3-above", 0, 4.6, {play: RUN, dust: 0, shake: 0.002, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  knees: showFront("h3-knees", {play: RUN}),
  // he lands on the second beat and runs on
  leap: showOnce("h3-leap", 0, 1.8, {isSoft: false, shake: 0.009, lampFlash: 0.3}),
  // filmed in slow motion: his legs swing over the crate, he lands and runs on
  vault: showOnce("h3-vault", 0, 2.8, {isSoft: false, lampFlash: 0.3, shake: 0.006, ...WHOLE}),
  pushup: showFront("h3-push-up", {play: REPEAT, shake: 0.003}),
  pullup: showFront("h3-pull-up", {play: REPEAT, isTopHeld: true, shake: 0.003}),
  shake: showOnce("h3-shake", 0, 3.4, {isSoft: false, isTopHeld: true, lampFlash: 0.3, shake: 0.004}),
  lookup: showOnce("h3-look-up", 0.1, 4.6, {shake: 0.001, fog: 0.2}),
  laces: showOnce("h3-laces", 0.1, 4.6, {shake: 0.002}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {shake: 0.001, fog: 0.2}),
  wait: showOnce("h3-wait", 0, 4.6, {fog: 0.2}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: RUN}),
  other: showOnce("h3-other", 0, 4.6, {dust: 0.1, fog: 0.2}),
};

export async function buildRaisedroad({renderer, song}) {
  const pictures = await loadPictures("raisedroad", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("raisedroad", SCENE_DICT), airColour: [1, 0.55, 0.48], edgeColour: [0.52, 0.34, 0.32]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 145 beats a minute, so four beats are 1.66 seconds
  const at = findTurns(cutter, {go: 6.62, rise: 13.24, drop1: 19.86, gap1: 31.45, drop2: 33.1, verse1: 44.69, gap2: 57.93, drop3: 59.59, verse2: 72.83, drop4: 87.72, gap3: 105.93, ask: 112.55, drop5: 127.45, gap4: 148.97, drop6: 153.93, sun: 163.86, last: 172.14, end: 175.45});
  fill(0, at.go, 8, ["far/10", "bridge:0/6"]);
  fill(at.go, at.rise, 8, ["wait/10", "lookup/6"]);
  fill(at.rise, at.drop1, 8, ["cranes", "laces"]);
  fill(at.drop1, at.gap1, 4, ["front/6", "bridge", "leap", "alley/6", "bridge", "shake"]);
  fill(at.gap1, at.drop2, 99, ["facealive"]);
  fill(at.drop2, at.verse1, 4, ["roaring/6", "bridge", "siderun/6", "vault", "bridge", "knees"]);
  // "Red lights blinking, the road in the air", "Six more miles by the harbour lane", "They light a smoke and I run in the rain"
  fill(at.verse1, at.gap2, 4, ["lookup/6", "bridge", "balance/6", "cranes", "away/8", "shake"]);
  fill(at.gap2, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.verse2, 6, ["roaring", "bridge/4", "stairs", "front", "bridge/4", "alley"]);
  // "Cranes like giants asleep on their feet", "There's always a way and it's always there"
  fill(at.verse2, at.drop4, 8, ["cranes", "stairs", "balance", "above", "bridge/4"]);
  fill(at.drop4, at.gap3, 4, ["leap", "bridge", "knees/6", "siderun/6", "bridge", "pushup/6", "vault", "bridge", "away/6"]);
  fill(at.gap3, at.ask, 8, ["breathe", "laces"]);
  // "You could have waited" "I did that once" "It took ten years"
  fill(at.ask, at.drop5, 14, ["wait", "far", "facealive/8"]);
  fill(at.drop5, at.gap4, 4, ["pullup/6", "bridge", "alley/6", "siderun/6", "bridge", "shake", "balance/6", "bridge", "front/6", "above/6"]);
  fill(at.gap4, at.drop6, 6, ["lookup", "pushup"]);
  fill(at.drop6, at.sun, 4, ["vault", "bridge/3", "knees/6", "bridge/3", "away", "leap"]);
  fill(at.sun, at.last, 8, ["other/12", "breathe"]);
  fill(at.last, at.end, 99, ["roaring"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop5], [at.sun, at.last]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.last],
                    stormList: [[at.drop4, at.gap3, 0.2], [at.drop5, at.gap4, 0.3], [at.drop6, at.sun, 0.35], [at.last, at.end, 0.35]]});
}
