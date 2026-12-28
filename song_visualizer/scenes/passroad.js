// A sport film of real looking photos and short moving scenes: at a fork in the mountains a young woman leaves the road home and runs up to the pass.
// The lanterns on their iron poles beside the steep gravel road are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// In the breakdown ("Your house was back there" "I know" "So was the old me") we see the lit window far below. At the end she stands on the pass in the first sun.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showPhoto,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/passroad-pictures.js";
import {SCENE_DICT} from "../kit/passroad-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "pass-dark", lit: "pass-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.5, vanish: 0.5, dust: 0.4, fog: 0.2, lamp: 0.6});
const SHOT_DICT = {
  road: lane, rush: {...rush, way: 0.7}, floor,
  hero: showLiving("h3-face"),
  // the road home is on the right: the eye rests there and turns to the climb
  fork: showPhoto("fork", {shake: 0.001, viewList: [{rest: [0.54, 0.5, 1.12], push: 0.1, slide: -0.08}], tall: [{rest: [0.62, 0.5, 1], push: 0.08, slide: -0.24}]}),
  // her run gets slow, and the camera flies from her face round to her back until the whole mountain is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, dust: 0.2, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  climb: showFront("h3-climb"),
  away: showAway("h3-away"),
  corner: showFront("h3-corner", {dust: 0.7, shake: 0.009}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
  top: showOnce("h3-top", 0, 4.6, {dust: 0.2}),
};

export async function buildPassroad({renderer, song}) {
  const pictures = await loadPictures("passroad", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("passroad", SCENE_DICT), airColour: [0.9, 0.92, 1], edgeColour: [0.48, 0.45, 0.42]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 145.1 beats a minute, so four beats are 1.65 seconds
  const at = findTurns(cutter, {rise: 8.27, drop1: 16.54, verse1: 23.16, high: 33.08, drop2: 43.0, gap1: 52.93, drop3: 56.24, gap2: 62.85, drop4: 69.47, verse2: 76.09, ask: 90.97, drop5: 102.55, gap3: 109.17, drop6: 112.47, gap4: 119.09, drop7: 122.4, low: 129.01,
    drop8: 135.63, gap5: 148.86, drop9: 155.48, sun: 162.09, last: 168.71, end: 175.33});
  fill(0, at.rise, 12, ["fork:0", "facealive"]);
  fill(at.rise, at.drop1, 8, ["road:0", "away", "facerage"]);
  fill(at.drop1, at.verse1, 4, ["climb", "road", "roaring", "rush"]);
  // "Home is ten minutes straight down the hill"
  fill(at.verse1, at.high, 8, ["fork", "corner", "road"]);
  fill(at.high, at.drop2, 8, ["away", "far", "facerage"]);
  fill(at.drop2, at.gap1, 4, ["climb", "road", "roaring", "rush", "away", "road"]);
  fill(at.gap1, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.gap2, 4, ["climb", "road", "corner", "rush"]);
  fill(at.gap2, at.drop4, 8, ["road:0", "hero"]);
  fill(at.drop4, at.verse2, 4, ["roaring", "road", "climb", "rush"]);
  // "Past the last house where the asphalt ends"
  fill(at.verse2, at.ask, 8, ["corner", "road", "away", "facealive", "climb"]);
  // "Your house was back there" "I know" "So was the old me"
  fill(at.ask, at.drop5, 12, ["far", "road:0/8", "facealive/8"]);
  fill(at.drop5, at.gap3, 4, ["roaring", "road", "climb", "rush", "away"]);
  fill(at.gap3, at.drop6, 99, ["facerage"]);
  fill(at.drop6, at.gap4, 4, ["climb", "road", "corner", "rush", "roaring"]);
  fill(at.gap4, at.drop7, 99, ["facerage"]);
  fill(at.drop7, at.low, 4, ["road", "climb", "rush", "away", "road"]);
  fill(at.low, at.drop8, 8, ["corner", "facerage"]);
  fill(at.drop8, at.gap5, 4, ["roaring", "road", "climb", "rush", "away", "road", "corner", "climb", "road"]);
  fill(at.gap5, at.drop9, 8, ["road:0", "facerage"]);
  fill(at.drop9, at.sun, 3, ["climb/4", "road", "rush", "roaring/4", "road", "away/4"]);
  fill(at.sun, at.last, 99, ["top"]);
  fill(at.last, at.end, 4, ["roaring", "road", "climb", "rush"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.rise], [at.ask, at.drop5], [at.sun, at.last]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.last],
                    stormList: [[at.drop5, at.gap3, 0.2], [at.drop8, at.gap5, 0.25], [at.drop9, at.sun, 0.35], [at.last, at.end, 0.35]]});
}
