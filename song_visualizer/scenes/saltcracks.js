// A sport film of real looking photos and short moving scenes: a woman runs alone over an endless white salt desert while the sun goes down.
// The water in the cracks between the salt plates is the equalizer: it burns golden, the deep sounds near us, the high ones at the horizon.
// "It started behind, now it wants to lead": her long shadow runs in front of her. In the breakdown ("I left footprints" "Nobody followed" "Good") we see her
// one line of prints. At the end she stands under the stars.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showPhoto,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/saltcracks-pictures.js";
import {SCENE_DICT} from "../kit/saltcracks-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "salt-dark", lit: "salt-lights", seats: [0, 1, 1], depth: [0.75, 0.04], horizon: 0.52, vanish: 0.5, dust: 0.2, fog: 0.1, lamp: 0.6});
const SHOT_DICT = {
  salt: lane, rush, floor,
  hero: showLiving("h3-face", {dust: 0.2}),
  prints: showPhoto("prints", {shake: 0, dust: 0.1, viewList: [{rest: [0.5, 0.48, 1.02], push: 0.22}], tall: [{rest: [0.5, 0.5, 1], push: 0.14}]}),
  // her run gets slow, and the camera flies from her face round to her back until the whole white plain is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, dust: 0.1, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  front: showFront("h3-front", {dust: 0.3}),
  shadow: showAway("h3-shadow", {dust: 0.3}),
  wind: showFront("h3-wind", {dust: 0.7, shake: 0.009}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
  stars: showOnce("h3-stars", 0, 4.6, {dust: 0.05}),
};

export async function buildSaltcracks({renderer, song}) {
  const pictures = await loadPictures("saltcracks", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("saltcracks", SCENE_DICT), airColour: [1, 0.88, 0.7], edgeColour: [0.52, 0.45, 0.4]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 135 beats a minute, so four beats are 1.78 seconds
  const at = findTurns(cutter, {drop1: 3.56, gap1: 12.44, drop2: 17.78, gap2: 28.44, drop3: 32.0, gap3: 42.67, drop4: 46.22, gap4: 56.89, drop5: 60.44, ask: 71.11, rise: 80.0, drop6: 88.89, gap5: 99.56, drop7: 103.11, gap6: 113.78, drop8: 117.33, low: 122.67, drop9: 131.56,
    gap7: 136.89, still: 140.44, drop10: 142.22, sky: 149.33, drop11: 156.44, gap8: 167.11, end: 174.22});
  fill(0, at.drop1, 99, ["facealive"]);
  fill(at.drop1, at.gap1, 4, ["front", "salt", "roaring", "rush", "shadow"]);
  // "White on the ground and white in the sky"
  fill(at.gap1, at.drop2, 99, ["far"]);
  fill(at.drop2, at.gap2, 4, ["front", "salt", "wind", "rush", "shadow", "salt"]);
  fill(at.gap2, at.drop3, 99, ["shadow"]);
  fill(at.drop3, at.gap3, 4, ["roaring", "salt", "front", "rush", "wind", "salt"]);
  fill(at.gap3, at.drop4, 99, ["facerage"]);
  // "Salt on my lips and salt on my skin"
  fill(at.drop4, at.gap4, 4, ["wind","salt", "front", "rush", "shadow", "salt"]);
  fill(at.gap4, at.drop5, 99, ["wind"]);
  fill(at.drop5, at.ask, 4, ["roaring", "salt", "front", "rush", "shadow", "salt"]);
  // "I left footprints" "Nobody followed" "Good"
  fill(at.ask, at.rise, 14, ["far", "prints"]);
  fill(at.rise, at.drop6, 7, ["facealive", "salt:0", "facerage"]);
  fill(at.drop6, at.gap5, 4, ["roaring", "salt", "front", "rush", "wind", "salt"]);
  fill(at.gap5, at.drop7, 99, ["shadow"]);
  fill(at.drop7, at.gap6, 4, ["front", "salt", "roaring", "rush", "shadow", "salt"]);
  fill(at.gap6, at.drop8, 99, ["facerage"]);
  fill(at.drop8, at.low, 4, ["wind", "salt", "front"]);
  fill(at.low, at.drop9, 12, ["far", "hero"]);
  fill(at.drop9, at.gap7, 4, ["roaring", "salt", "front"]);
  fill(at.gap7, at.still, 4, ["rush", "shadow"]);
  fill(at.still, at.drop10, 99, ["facerage"]);
  fill(at.drop10, at.sky, 4, ["roaring", "salt", "front", "wind"]);
  // the sun is gone
  fill(at.sky, at.drop11, 99, ["stars"]);
  fill(at.drop11, at.gap8, 3, ["front/4", "salt", "rush", "roaring/4", "salt", "wind/4"]);
  fill(at.gap8, at.end, 4, ["shadow", "salt", "roaring", "front"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop6], [at.still, at.drop10], [at.sky, at.drop11]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.drop10, at.drop11],
                    stormList: [[at.drop6, at.gap5, 0.2], [at.drop10, at.sky, 0.3], [at.drop11, at.gap8, 0.35]]});
}
