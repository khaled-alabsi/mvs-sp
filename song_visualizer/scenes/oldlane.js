// A sport film of real looking photos and short moving scenes: a broad heavy man runs through an old town at night after his phone has died.
// The iron lanterns on both walls of the lane are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// "One percent and the screen went black": every lantern goes out with the phone; they burn again as he runs. In the breakdown ("How far did you go?" "Far")
// he stands small on a hill far above the town.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/oldlane-pictures.js";
import {SCENE_DICT} from "../kit/oldlane-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "lane-dark", lit: "lane-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.45, vanish: 0.5, dust: 0.15, fog: 0.2, lamp: 0.6});
const SHOT_DICT = {
  lane, rush, floor,
  hero: showLiving("h3-face"),
  // he stands on the hill, and the camera flies from his face round to his back until the whole town is seen below him
  far: showOnce("h3-far", 0.1, 4.7, {isTopHeld: true, shake: 0, dust: 0.1, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  phone: showOnce("h3-phone", 0, 4.6),
  front: showFront("h3-front"),
  away: showAway("h3-away"),
  lake: showFront("h3-lake", {fog: 0.2, dust: 0.15}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
};

export async function buildOldlane({renderer, song}) {
  const pictures = await loadPictures("oldlane", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("oldlane", SCENE_DICT), airColour: [1, 0.78, 0.48], edgeColour: [0.5, 0.42, 0.32]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 145 beats a minute, so four beats are 1.66 seconds
  const at = findTurns(cutter, {dead: 6.62, wake: 13.24, drop1: 21.52, gap1: 31.45, drop2: 34.76, gap2: 41.38, drop3: 46.34, gap3: 57.93, drop4: 59.59, gap4: 67.86, drop5: 74.48, ask: 81.1, drop6: 92.69, gap5: 114.21, drop7: 115.86, low: 127.45, still: 134.07,
    drop8: 145.66, gap6: 153.93, drop9: 158.9, gap7: 167.17, last: 172.14, end: 175.45});
  fill(0, at.dead, 4, ["front:0", "lane", "away", "facerage"]);
  // "One percent and the screen went black"
  fill(at.dead, at.wake, 99, ["phone"]);
  fill(at.wake, at.drop1, 8, ["facealive", "lane:0", "away"]);
  fill(at.drop1, at.gap1, 4, ["front", "lane", "roaring", "rush", "away", "lane"]);
  fill(at.gap1, at.drop2, 99, ["lake"]);
  fill(at.drop2, at.gap2, 4, ["roaring", "lane", "front", "rush"]);
  fill(at.gap2, at.drop3, 6, ["lane:0", "facerage"]);
  // "Left at the baker, right at the lake"
  fill(at.drop3, at.gap3, 4, ["front", "lane", "lake/8", "rush", "away", "lane"]);
  fill(at.gap3, at.drop4, 99, ["facealive"]);
  fill(at.drop4, at.gap4, 4, ["roaring", "lane", "front", "away", "rush"]);
  fill(at.gap4, at.drop5, 8, ["lane:0", "hero"]);
  fill(at.drop5, at.ask, 4, ["front", "lane", "roaring", "rush"]);
  // "How far did you go?" "Nobody counted" "Far"
  fill(at.ask, at.drop6, 14, ["far", "lake/8", "facealive/6"]);
  fill(at.drop6, at.gap5, 4, ["roaring", "lane", "front", "rush", "away", "lane", "lake/8", "front", "lane", "roaring", "rush", "away"]);
  fill(at.gap5, at.drop7, 99, ["facerage"]);
  fill(at.drop7, at.low, 4, ["front", "lane", "rush", "away", "roaring", "lane"]);
  fill(at.low, at.still, 8, ["lake", "away"]);
  fill(at.still, at.drop8, 8, ["facealive", "lane:0/12", "facerage"]);
  fill(at.drop8, at.gap6, 4, ["roaring", "lane", "front", "rush", "away"]);
  fill(at.gap6, at.drop9, 6, ["lane:0", "facerage"]);
  fill(at.drop9, at.gap7, 3, ["front/4", "lane", "rush", "away/4", "lane", "roaring/4"]);
  fill(at.gap7, at.last, 6, ["lane:0", "hero"]);
  fill(at.last, at.end, 4, ["roaring", "front"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.dead, at.wake], [at.ask, at.drop6]], dropList: [0, at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.last],
                    stormList: [[at.drop6, at.gap5, 0.2], [at.drop8, at.gap6, 0.25], [at.drop9, at.gap7, 0.35], [at.last, at.end, 0.35]]});
}
