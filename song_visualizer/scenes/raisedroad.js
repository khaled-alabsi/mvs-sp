// A sport film of real looking photos and short moving scenes: the bridge of an old harbour is up, everybody waits, and a tall runner takes the long way round.
// The road that stands upright in the air is the equalizer: rows of red lamps on it, each column is a sound and burns from below as high as it is loud.
// In the breakdown ("You could have waited" "I did that once" "It took ten years") he stands before the waiting lorries. At the end he is on the other side.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showPhoto,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/raisedroad-pictures.js";
import {SCENE_DICT} from "../kit/raisedroad-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const WALL = {place: "bridge-dark", lit: "bridge-lights", seats: [0.24, 0.96, 1], horizon: 0.24, vanish: 0.5, dust: 0.15, fog: 0.3, lamp: 0.6};
const {floor} = showLane(WALL);
const SHOT_DICT = {
  bridge: {...WALL, poseList: [], bounce: 0, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.4, 0.6, 1.6], push: 0.12, slide: 0.12, roll: 0.05}, {rest: [0.6, 0.48, 1.35], push: 0.14, slide: -0.1, roll: -0.05}],
           tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.42, 0.55, 1.25], push: 0.08, slide: 0.12, roll: 0.03}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  hero: showLiving("h3-face", {fog: 0.25}),
  // his run gets slow, and the camera flies from his face round to his back until the whole harbour is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, fog: 0.3, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  cranes: showPhoto("cranes", {shake: 0.003, fog: 0.3, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.2, roll: 0.08}], tall: [{rest: [0.5, 0.5, 1.03], push: 0.14, roll: 0.06}]}),
  front: showFront("h3-front"),
  away: showAway("h3-away"),
  // he lands on the second beat and runs on
  leap: showFront("h3-leap", {play: {from: 0, speed: 1, surge: 0.2}, shake: 0.009, lampFlash: 0.3}),
  wait: showOnce("h3-wait", 0, 4.6, {fog: 0.2}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
  other: showOnce("h3-other", 0, 4.6, {dust: 0.1, fog: 0.2}),
};

export async function buildRaisedroad({renderer, song}) {
  const pictures = await loadPictures("raisedroad", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("raisedroad", SCENE_DICT), airColour: [1, 0.55, 0.48], edgeColour: [0.52, 0.34, 0.32]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 145 beats a minute, so four beats are 1.66 seconds
  const at = findTurns(cutter, {go: 6.62, rise: 13.24, drop1: 19.86, gap1: 31.45, drop2: 33.1, verse1: 44.69, gap2: 57.93, drop3: 59.59, verse2: 72.83, drop4: 87.72, gap3: 105.93, ask: 112.55, drop5: 127.45, gap4: 148.97, drop6: 153.93, sun: 163.86, last: 172.14, end: 175.45});
  // "Red lights blinking, the road in the air"
  fill(0, at.go, 8, ["far", "bridge:0"]);
  fill(at.go, at.rise, 99, ["wait"]);
  fill(at.rise, at.drop1, 8, ["cranes", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["front", "bridge", "leap", "roaring", "bridge", "away"]);
  fill(at.gap1, at.drop2, 99, ["facealive"]);
  fill(at.drop2, at.verse1, 4, ["roaring", "bridge", "front", "leap", "bridge", "away"]);
  fill(at.verse1, at.gap2, 4, ["front", "cranes", "bridge", "away", "hero", "leap", "bridge"]);
  fill(at.gap2, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.verse2, 4, ["roaring", "bridge", "leap", "front", "bridge"]);
  // "Cranes like giants asleep on their feet"
  fill(at.verse2, at.drop4, 8, ["cranes", "away", "far", "facealive"]);
  fill(at.drop4, at.gap3, 4, ["front", "bridge", "roaring", "leap", "bridge", "away"]);
  fill(at.gap3, at.ask, 8, ["cranes", "hero"]);
  // "You could have waited" "I did that once" "It took ten years"
  fill(at.ask, at.drop5, 14, ["wait", "far", "facealive/8"]);
  fill(at.drop5, at.gap4, 4, ["roaring", "bridge", "front", "leap", "bridge", "away", "front", "bridge"]);
  fill(at.gap4, at.drop6, 6, ["cranes", "facerage"]);
  fill(at.drop6, at.sun, 3, ["leap/4", "bridge", "front/4", "roaring/4", "bridge", "away/4"]);
  fill(at.sun, at.last, 99, ["other"]);
  fill(at.last, at.end, 4, ["roaring", "front"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop5], [at.sun, at.last]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.last],
                    stormList: [[at.drop4, at.gap3, 0.2], [at.drop5, at.gap4, 0.3], [at.drop6, at.sun, 0.35], [at.last, at.end, 0.35]]});
}
