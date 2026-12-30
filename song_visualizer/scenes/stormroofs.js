// A sport film of real looking photos and short moving scenes: a young woman runs over the roofs of an old city at night, straight at the thunderstorm.
// The storm is the equalizer: each tower of cloud is a sound, and lightning fills it from the roofs upwards as high as it is loud. On every drop the whole sky
// is white at once. She jumps from roof to roof on the beat. In the breakdown ("You can't outrun the rain" "I know. But look, it stopped") the clouds open,
// the moon shines on the wet roofs, and she holds out her hand and feels no drop.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFront, showLane, showLiving, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/stormroofs-pictures.js";
import {SCENE_DICT} from "../kit/stormroofs-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const STORM = {place: "storm-dark", lit: "storm-lights", seats: [0.25, 1, 1], horizon: 0.25, vanish: 0.5, dust: 0.5, fog: 0.2, lamp: 0.4};
const {rush, floor} = showLane(STORM);
const SHOT_DICT = {
  storm: {...STORM, poseList: [], bounce: 0, shake: 0.006, viewList: [{rest: [0.5, 0.52, 1.03], push: 0.14}, {rest: [0.4, 0.62, 1.35], push: 0.1, slide: 0.1, roll: 0.03}, {rest: [0.6, 0.6, 1.25], push: 0.1, slide: -0.1, roll: -0.04}],
          tall: [{rest: [0.5, 0.5, 1], push: 0.1}, {rest: [0.4, 0.56, 1.15], push: 0.08, slide: 0.14, roll: 0.03}]},
  rush: {...rush, viewList: [{rest: [0.5, 0.45, 1.1], push: 0.16}, {rest: [0.5, 0.42, 1.35], push: 0.18, roll: -0.05}], tall: [{rest: [0.5, 0.48, 1.03], push: 0.12}, {rest: [0.5, 0.46, 1.2], push: 0.12, roll: -0.04}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.08], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  hero: showLiving("h3-face", {dust: 0.5}),
  // she stands still on the edge, and the camera flies from her face round to her back until the whole storm is seen before her
  edge: showOnce("h3-edge", 0.1, 4.7, {isTopHeld: true, dust: 0.4, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  front: showFront("h3-front", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  away: showAway("h3-away", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  side: showFront("h3-side", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  climb: showAway("h3-climb", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  ledge: showFront("h3-ledge", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  chimneys: showFront("h3-chimneys", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.5}),
  fists: showFront("h3-fists", {isTopHeld: true, play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}, dust: 0.6, lampFlash: 0.4}),
  // over the wall, and under the pipe: she lands or stands on the second beat and runs on
  vault: showOnce("h3-vault", 0.1, 3.0, {isSoft: false, dust: 0.6, shake: 0.009, lamp: 0.4}),
  slide: showOnce("h3-slide", 0.1, 3.0, {isSoft: false, dust: 0.6, shake: 0.009, lamp: 0.4}),
  braids: showOnce("h3-braids", 0.1, 3.6, {isSoft: false, isTopHeld: true, dust: 0.6, lamp: 0.4}),
  // her run gets slow, and the camera flies round her
  circle: showOnce("h3-circle", 0.1, 4.7, {isSoft: false, isTopHeld: true, dust: 0.4, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  // she hangs in the air on the first beat and lands on the second
  jump: showOnce("h3-jump", 0, 2.6, {play: {path: [[0, 0], [1, 0.8], [4, 2.6]], isWhole: true}, dust: 0.6, shake: 0.01, lampFlash: 0.4, lamp: 0.4, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.08}, {rest: [0.5, 0.52, 1.12], push: 0.06, roll: 0.04}]}),
  // from the crouch she starts straight at us
  start: showOnce("h3-land", 0.2, 3.6, {play: {path: [[0, 0.2], [1, 1.0], [4, 3.2]], isWhole: true}, dust: 0.6, shake: 0.009, lamp: 0.4}),
  facerage: showStare("h3-face", {dust: 0.5}),
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]}}),
  // no drop falls: nothing is in the air
  calm: showOnce("h3-calm", 0, 4.4, {dust: 0, fog: 0.1, shake: 0}),
};

export async function buildStormroofs({renderer, song}) {
  const pictures = await loadPictures("stormroofs", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("stormroofs", SCENE_DICT), airColour: [0.75, 0.88, 1], edgeColour: [0.4, 0.45, 0.55]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 142 beats a minute, so four beats are 1.7 seconds
  const at = findTurns(cutter, {voice: 6.76, drop1: 13.52, verse1: 27.04, drop2: 40.56, gap1: 50.7, drop3: 54.08, verse2: 67.61, drop4: 81.13, ask: 89.58, stopped: 94.65, drop5: 101.41, hit: 114.93, gap2: 125.07, drop6: 128.45, low: 141.97, gap3: 148.73,
    drop7: 155.49, gap4: 167.32, last: 169.01, end: 170.7});
  // the band is silent until the first drop, so we see her and not the dark sky
  fill(0, at.voice, 8, ["edge", "hero"]);
  fill(at.voice, at.drop1, 8, ["braids", "start"]);
  fill(at.drop1, at.verse1, 6, ["front:0", "storm/4", "jump", "side", "rush/4", "roaring"]);
  // "Everyone ran to get home again, I ran too but the other way"
  fill(at.verse1, at.drop2, 8, ["away", "storm/6", "climb", "chimneys/12"]);
  fill(at.drop2, at.gap1, 4, ["slide/6", "storm", "front/6", "rush", "fists"]);
  fill(at.gap1, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.verse2, 6, ["roaring", "storm/4", "vault", "rush/4", "away", "jump"]);
  // "Lightning takes pictures, I don't pose"
  fill(at.verse2, at.drop4, 8, ["circle/10", "storm/6", "ledge", "braids"]);
  fill(at.drop4, at.ask, 4, ["storm", "slide/6", "rush", "side/6"]);
  // "You can't outrun the rain" "I know" "But look, it stopped"
  fill(at.ask, at.stopped, 99, ["edge"]);
  fill(at.stopped, at.drop5, 99, ["calm"]);
  fill(at.drop5, at.hit, 6, ["jump", "storm/4", "front", "rush/4", "vault", "chimneys"]);
  fill(at.hit, at.gap2, 4, ["fists/6", "storm", "roaring/6", "rush", "climb"]);
  fill(at.gap2, at.drop6, 99, ["facerage"]);
  fill(at.drop6, at.low, 4, ["circle/10", "storm", "slide/6", "rush", "away/8"]);
  fill(at.low, at.gap3, 8, ["ledge", "braids"]);
  fill(at.gap3, at.drop7, 8, ["edge", "start"]);
  fill(at.drop7, at.gap4, 4, ["vault/6", "storm", "climb", "rush", "side/6", "storm"]);
  fill(at.gap4, at.last, 99, ["chimneys"]);
  fill(at.last, at.end, 99, ["fists"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop5]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.hit, at.drop6, at.drop7, at.last],
                    stormList: [[at.drop3, at.verse2, 0.2], [at.drop5, at.gap2, 0.3], [at.drop6, at.low, 0.45], [at.drop7, at.gap4, 0.5]]});
}
