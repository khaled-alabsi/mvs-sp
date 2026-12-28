// A sport film of real looking photos and short moving scenes: a very strong woman races in her racing wheelchair, and nobody sees more of her than her back.
// The bars of light under the ceiling of the long indoor track are the equalizer: each bar is a sound, the deep ones near us, the high ones far off.
// In the breakdown ("What did they say?" "I don't know. I can't hear them from here") she rolls alone, and the whole track behind her is empty.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/backlane-pictures.js";
import {SCENE_DICT} from "../kit/backlane-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "lane-dark", lit: "lane-lights", seats: [0, 1, 1], depth: [0.65, 0.03, 2.2], horizon: 0.45, vanish: 0.5, dust: 0.2, fog: 0.2, lamp: 0.6});
const SHOT_DICT = {
  lane, rush: {...rush, way: 1.1}, floor,
  hero: showLiving("h3-face"),
  // she sits still, and the camera flies from her face round to her back until the whole empty track is seen
  far: showOnce("h3-far", 0.1, 4.7, {isTopHeld: true, shake: 0.001, fog: 0.25, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  race: showFront("h3-race"),
  back: showAway("h3-back", {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}, {rest: [0.5, 0.56, 1.3], push: 0.07, roll: -0.03}]}),
  hands: showAway("h3-hands", {dust: 0.5, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.08}, {rest: [0.5, 0.52, 1.3], push: 0.08, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.06}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
  // she looks at us and turns her back on us
  turning: showOnce("h3-turn", 0.1, 4.2, {shake: 0.001}),
};

export async function buildBacklane({renderer, song}) {
  const pictures = await loadPictures("backlane", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("backlane", SCENE_DICT), airColour: [0.85, 0.93, 1], edgeColour: [0.45, 0.48, 0.55]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 134 beats a minute, so four beats are 1.8 seconds
  const at = findTurns(cutter, {gap0: 7.16, drop1: 14.33, gap1: 26.87, drop2: 28.66, gap2: 41.19, verse1: 42.99, gap3: 55.52, drop3: 57.31, gap4: 69.85, drop4: 71.64, verse2: 84.18, hit: 100.3, gap5: 112.84, drop5: 114.63, gap6: 127.16, slow: 128.96, ask: 141.49, wake: 148.66,
    drop6: 157.61, gap7: 170.15, last: 171.94, end: 175.52});
  fill(0, at.gap0, 4, ["race:0", "lane", "back", "roaring"]);
  fill(at.gap0, at.drop1, 99, ["turning"]);
  fill(at.drop1, at.gap1, 4, ["back", "lane", "race", "hands", "rush", "roaring", "lane"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  // "Heard you laughing by the water machine", then "Every word that you throw, I use"
  fill(at.drop2, at.gap2, 4, ["race", "lane", "hands", "back", "lane", "rush", "race"]);
  fill(at.gap2, at.verse1, 99, ["facealive"]);
  fill(at.verse1, at.gap3, 4, ["back", "lane", "hands", "race", "hero", "rush", "lane"]);
  fill(at.gap3, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.gap4, 4, ["roaring", "lane", "race", "back", "rush", "hands", "lane"]);
  fill(at.gap4, at.drop4, 99, ["hero"]);
  fill(at.drop4, at.verse2, 4, ["race", "lane", "back", "roaring", "rush", "hands", "lane"]);
  // "Now you're a dot and I don't mind"
  fill(at.verse2, at.hit, 8, ["turning", "back", "lane", "facealive"]);
  fill(at.hit, at.gap5, 4, ["race", "lane", "hands", "rush", "roaring", "back", "lane"]);
  fill(at.gap5, at.drop5, 99, ["facerage"]);
  fill(at.drop5, at.gap6, 4, ["back", "lane", "race", "rush", "hands", "lane", "roaring"]);
  fill(at.gap6, at.slow, 99, ["facealive"]);
  fill(at.slow, at.ask, 6, ["race", "lane", "back", "hero", "rush"]);
  // "What did they say?" "I don't know" "I can't hear them from here"
  fill(at.ask, at.wake, 99, ["far"]);
  fill(at.wake, at.drop6, 8, ["turning", "lane", "facerage"]);
  fill(at.drop6, at.gap7, 3, ["roaring", "lane", "race/4", "rush", "back/4", "hands", "lane"]);
  fill(at.gap7, at.last, 99, ["facerage"]);
  fill(at.last, at.end, 4, ["race", "back"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.wake]], dropList: [0, at.drop1, at.drop2, at.verse1, at.drop3, at.drop4, at.hit, at.drop5, at.drop6, at.last],
                    stormList: [[at.hit, at.gap5, 0.2], [at.drop5, at.gap6, 0.3], [at.drop6, at.gap7, 0.5], [at.last, at.end, 0.5]]});
}
