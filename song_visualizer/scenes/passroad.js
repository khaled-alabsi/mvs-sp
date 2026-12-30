// A sport film of real looking photos and short moving scenes: at a fork in the mountains a young woman leaves the road home and runs up to the pass.
// The lanterns on their iron poles beside the steep gravel road are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// In the breakdown ("Your house was back there" "I know" "So was the old me") we see the lit window far below. At the end she stands on the pass in the first sun.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/passroad-pictures.js";
import {SCENE_DICT} from "../kit/passroad-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "pass-dark", lit: "pass-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.5, vanish: 0.5, dust: 0.4, fog: 0.2, lamp: 0.6});
// she takes three steps a second in the clips, a little more where the song is loud
const RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  road: lane, rush: {...rush, way: 0.7}, floor,
  // the road home is on the right: the eye rests there and turns to the climb
  fork: showPhoto("fork", {shake: 0.001, viewList: [{rest: [0.54, 0.5, 1.12], push: 0.1, slide: -0.08}], tall: [{rest: [0.62, 0.5, 1], push: 0.08, slide: -0.24}]}),
  // her run gets slow, and the camera flies from her face round to her back until the whole mountain is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, dust: 0.2, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  climb: showFront("h3-climb", {play: RUN}),
  crest: showFront("h3-crest", {play: RUN, fog: 0.2}),
  away: showAway("h3-away", {play: RUN}),
  steps: showAway("h3-steps", {play: RUN}),
  scramble: showAway("h3-scramble", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, dust: 0.3, shake: 0.004}),
  siderun: showOnce("h3-side-run", 0, 4.6, {play: RUN, dust: 0.4, shake: 0.005, ...WHOLE}),
  lunge: showOnce("h3-lunge", 0, 4.6, {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, dust: 0.3, shake: 0.003, ...WHOLE}),
  corner: showFront("h3-corner", {play: RUN, dust: 0.7, shake: 0.009}),
  fog: showFront("h3-fog", {play: RUN, fog: 0.5}),
  pushup: showFront("h3-push-up", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, shake: 0.003}),
  // filmed in slow motion: she flies over the stream, lands and runs on
  leap: showOnce("h3-leap", 0, 3.4, {isSoft: false, dust: 0.3, lampFlash: 0.3, shake: 0.006, ...WHOLE}),
  // the clip takes the rock down: backwards she lifts it over her head, and holds it there
  stone: showOnce("h3-stone", 3.6, 0.1, {play: {path: [[0, 3.6], [2, 0.4], [4, 0.1]], isWhole: true}, isTopHeld: true, dust: 0.4, shake: 0.006, ...WHOLE}),
  snow: showOnce("h3-snow", 0, 4.6, {dust: 0.2, shake: 0.002}),
  braid: showOnce("h3-braid", 0.1, 4.6, {shake: 0.002}),
  lookback: showOnce("h3-look-back", 0.1, 4.7, {shake: 0.001, fog: 0.2}),
  breathe: showOnce("h3-breathe", 0.1, 4.7, {shake: 0.001, fog: 0.2}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: RUN}),
  top: showOnce("h3-top", 0, 4.6, {dust: 0.2}),
};

export async function buildPassroad({renderer, song}) {
  const pictures = await loadPictures("passroad", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("passroad", SCENE_DICT), airColour: [0.9, 0.92, 1], edgeColour: [0.48, 0.45, 0.42]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 145.1 beats a minute, so four beats are 1.65 seconds
  const at = findTurns(cutter, {rise: 8.27, drop1: 16.54, verse1: 23.16, high: 33.08, drop2: 43.0, gap1: 52.93, drop3: 56.24, gap2: 62.85, drop4: 69.47, verse2: 76.09, ask: 90.97, drop5: 102.55, gap3: 109.17, drop6: 112.47, gap4: 119.09, drop7: 122.4, low: 129.01,
    drop8: 135.63, gap5: 148.86, drop9: 155.48, sun: 162.09, last: 168.71, end: 175.33});
  fill(0, at.rise, 12, ["fork:0", "facealive/8"]);
  fill(at.rise, at.drop1, 8, ["braid", "breathe", "road:0/4"]);
  fill(at.drop1, at.verse1, 6, ["climb", "road/4", "roaring"]);
  // "Home is ten minutes straight down the hill", "I look to the left where the road climbs high", "Both my legs groan and I tell them, try"
  fill(at.verse1, at.high, 8, ["lookback", "fork", "lunge"]);
  fill(at.high, at.drop2, 8, ["steps", "scramble", "siderun"]);
  fill(at.drop2, at.gap1, 4, ["crest/6", "road", "leap/6", "rush", "away"]);
  fill(at.gap1, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.gap2, 6, ["stone", "road/4", "climb"]);
  fill(at.gap2, at.drop4, 8, ["pushup", "snow"]);
  fill(at.drop4, at.verse2, 6, ["roaring", "road/4", "siderun"]);
  // "Past the last house where the asphalt ends", "Gravel and wind are my only friends", "Every corner I could turn back"
  fill(at.verse2, at.ask, 8, ["away", "fog", "corner", "road/4", "lookback"]);
  // "Your house was back there" "I know" "So was the old me"
  fill(at.ask, at.drop5, 12, ["far", "road:0/8", "facealive/8"]);
  fill(at.drop5, at.gap3, 6, ["crest", "road/4", "steps"]);
  fill(at.gap3, at.drop6, 99, ["breathe"]);
  fill(at.drop6, at.gap4, 6, ["fog", "road/4", "leap"]);
  fill(at.gap4, at.drop7, 99, ["snow"]);
  fill(at.drop7, at.low, 6, ["lunge", "road/4", "scramble"]);
  fill(at.low, at.drop8, 8, ["pushup", "braid"]);
  fill(at.drop8, at.gap5, 6, ["climb", "road/4", "stone", "rush/4", "corner", "siderun"]);
  fill(at.gap5, at.drop9, 8, ["lookback", "breathe"]);
  fill(at.drop9, at.sun, 6, ["fog", "road/4", "crest"]);
  fill(at.sun, at.last, 99, ["top"]);
  fill(at.last, at.end, 6, ["roaring", "rush/4", "steps"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.rise], [at.ask, at.drop5], [at.sun, at.last]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9, at.last],
                    stormList: [[at.drop5, at.gap3, 0.2], [at.drop8, at.gap5, 0.25], [at.drop9, at.sun, 0.35], [at.last, at.end, 0.35]]});
}
