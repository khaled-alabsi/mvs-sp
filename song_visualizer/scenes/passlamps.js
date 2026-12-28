// A sport film of real looking photos and short moving scenes: a woman climbs a mountain pass on her bicycle at night, from one yellow lamp to the next.
// The lamps are the equalizer, twice: along the road each pair is a sound, the deep ones near us, the high ones far off; and on the whole mountain, seen from far
// away, the zigzag of lamps burns from the foot upwards as high as each sound is loud. In the breakdown ("The lights went out" "And?" "I knew the way") every lamp
// is dark and she stands alone under the stars. At the end she is on the top.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/passlamps-pictures.js";
import {SCENE_DICT} from "../kit/passlamps-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "road-dark", lit: "road-lights", seats: [0, 1, 1], depth: [0.65, 0.03], horizon: 0.5, vanish: 0.5, dust: 0.25, fog: 0.25, lamp: 0.6});
const SHOT_DICT = {
  road: lane, rush: {...rush, way: 0.7}, floor,
  mountain: {place: "mountain-dark", lit: "mountain-lights", seats: [0.05, 0.92, 1], horizon: 0.1, vanish: 0.5, poseList: [], bounce: 0, shake: 0.004, dust: 0.2, fog: 0.2, lamp: 0.6,
             viewList: [{rest: [0.5, 0.5, 1.02], push: 0.12}, {rest: [0.42, 0.5, 1.35], push: 0.1, slide: 0.08, roll: 0.02}, {rest: [0.58, 0.56, 1.3], push: 0.1, slide: -0.08, roll: -0.02}],
             tall: [{rest: [0.5, 0.5, 1], push: 0.1}, {rest: [0.42, 0.5, 1.15], push: 0.08, slide: 0.12}]},
  hero: showLiving("h3-face", {isTopHeld: true, viewList: [{rest: [0.5, 1, 1.0], push: 0.1}], tall: [{rest: [0.5, 1, 1.0], push: 0.07}]}),
  // she waits in the dark, and the camera flies from her back to her face
  stand: showOnce("h3-stand-calm", 4.7, 0.1, {isTopHeld: true, shake: 0.001, fog: 0.1, dust: 0.15, lamp: 0, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  // the left pedal is down at second 0.19 and at 3.98, eight strokes: one stroke for each beat, one on every second beat where it is quiet
  climb: showFront("h3-climb", {play: {path: [[0, 0.19], [8, 3.98]], paces: [0.5, 1]}, isTopHeld: true, viewList: [{rest: [0.49, 1, 1.02], push: 0.05}, {rest: [0.49, 1, 1.4], push: 0.08}],
                                tall: [{rest: [0.49, 1, 1.0], push: 0.05}, {rest: [0.49, 1, 1.2], push: 0.07}]}),
  // the left pedal is down at second 0.15, 1.54 and 4.63, eight strokes; a shot of four beats ends before the lamp that turns her jersey pink
  away: showAway("h3-away", {play: {path: [[0, 0.15], [2, 1.54], [8, 4.63]], paces: [0.5, 1]}, isTopHeld: true, light: 0.9, viewList: [{rest: [0.49, 1, 1.02], push: 0.08}, {rest: [0.49, 1, 1.3], push: 0.06}],
                             tall: [{rest: [0.49, 1, 1.0], push: 0.07}, {rest: [0.49, 1, 1.15], push: 0.05}]}),
  // three slow heavy strokes: a foot is down at second 0.2, 1.58, 2.92 and 4.17, on every second beat
  legs: showAway("h3-legs", {play: {path: [[0, 0.2], [2, 1.58], [4, 2.92], [6, 4.17]], paces: [0.5, 1]}, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.08}, {rest: [0.5, 0.5, 1.25], push: 0.08, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.06}]}),
  // her forehead sinks slowly, so each shot plays much of the clip
  facealive: showFace("h3-face", {isTopHeld: true, play: {path: [[0, 0], [1, 3.2]], isWhole: true, isSoft: true}, viewList: [{rest: [0.5, 1, 1.02], push: 0.12}, {rest: [0.5, 1, 1.3], push: 0.12}], tall: [{rest: [0.5, 1, 1.0], push: 0.08}, {rest: [0.5, 1, 1.12], push: 0.08}]}),
  facerage: showStare("h3-face", {isTopHeld: true, play: {path: [[0, 1.2], [1, 4.7]], isWhole: true, isSoft: true}, viewList: [{rest: [0.5, 1, 1.04], push: 0.25}], tall: [{rest: [0.5, 1, 1.0], push: 0.13}]}),
  // her mouth is wide open from second 1 on, a knee comes up ten times until 4.63
  roaring: showRoar("h3-roar", {play: {path: [[0, 1.08], [10, 4.63]], paces: [0.5, 1]}, isTopHeld: true, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}, {rest: [0.5, 1, 1.3], push: 0.08}],
                                tall: [{rest: [0.5, 1, 1.0], push: 0.05}, {rest: [0.5, 1, 1.15], push: 0.06}]}),
  // the clip shows her lower her arms: backwards she throws them up over the valley. The wide view is near enough to leave a mark on the bicycle's front tube out
  winning: showOnce("h3-top", 2.9, 0.1, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.002, lamp: 0.3, viewList: [{rest: [0.5, 1, 1.1], push: 0.03}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildPasslamps({renderer, song}) {
  const pictures = await loadPictures("passlamps", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("passlamps", SCENE_DICT), airColour: [1, 0.8, 0.45], edgeColour: [0.5, 0.42, 0.3]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 138 beats a minute, so four beats are 1.7 seconds
  const at = findTurns(cutter, {kick: 8.7, gap1: 13.91, drop1: 15.65, verse1: 26.09, drop2: 29.57, low2: 41.74, drop3: 57.39, low3: 67.83, drop4: 71.3, low4: 83.48, hit1: 92.17, hit2: 99.13, out: 102.61, back: 109.57, drop5: 113.04, low5: 123.48,
    drop6: 126.96, low6: 137.39, dark: 142.61, drop7: 147.83, low7: 158.26, drop8: 161.74, win: 168.7, end: 172.17});
  fill(0, at.kick, 6, ["mountain:0", "facealive", "road"]);
  fill(at.kick, at.gap1, 4, ["climb", "mountain", "away"]);
  fill(at.gap1, at.drop1, 99, ["facerage"]);
  fill(at.drop1, at.verse1, 4, ["road:0", "climb", "roaring", "mountain", "legs", "rush"]);
  fill(at.verse1, at.drop2, 99, ["hero"]);
  // "Just give me one light at the next bend"
  fill(at.drop2, at.low2, 4, ["climb", "road", "legs", "mountain", "away", "rush", "climb"]);
  fill(at.low2, at.drop3, 7, ["away", "facealive", "road", "legs/6", "mountain"]);
  fill(at.drop3, at.low3, 4, ["roaring", "road", "climb", "mountain", "rush", "legs"]);
  fill(at.low3, at.drop4, 99, ["facerage"]);
  // "I count the yellow, I don't need to speak"
  fill(at.drop4, at.low4, 4, ["road", "away", "mountain", "climb", "rush", "legs", "road"]);
  fill(at.low4, at.hit1, 8, ["facealive", "mountain", "hero"]);
  fill(at.hit1, at.hit2, 8, ["roaring/4", "away"]);
  fill(at.hit2, at.out, 99, ["mountain:0"]);
  // "The lights went out" "And?" "I knew the way"
  fill(at.out, at.back, 99, ["stand"]);
  fill(at.back, at.drop5, 99, ["facerage"]);
  fill(at.drop5, at.low5, 4, ["climb:0", "mountain", "roaring", "road", "legs", "rush"]);
  fill(at.low5, at.drop6, 99, ["away"]);
  fill(at.drop6, at.low6, 3, ["mountain", "climb", "road", "roaring", "legs", "rush", "away"]);
  fill(at.low6, at.dark, 8, ["facealive", "climb"]);
  fill(at.dark, at.drop7, 6, ["mountain:0", "facerage"]);
  fill(at.drop7, at.low7, 3, ["roaring", "mountain", "climb", "road", "legs", "rush"]);
  fill(at.low7, at.drop8, 99, ["away"]);
  fill(at.drop8, at.win, 3, ["climb", "mountain", "roaring", "rush", "legs"]);
  fill(at.win, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.out, at.back]], dropList: [at.kick, at.drop1, at.drop2, at.drop3, at.drop4, at.hit1, at.hit2, at.drop5, at.drop6, at.drop7, at.drop8],
                    stormList: [[at.drop5, at.low5, 0.25], [at.drop6, at.low6, 0.35], [at.drop7, at.low7, 0.4], [at.drop8, at.end, 0.45]]});
}
