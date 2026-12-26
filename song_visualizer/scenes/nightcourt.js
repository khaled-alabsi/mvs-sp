// A sport film of real looking photos and short moving scenes: one basketball player trains alone in an empty arena at night, cut on the beat. The ball hits the
// floor on the kick, and the empty seats are the equalizer: a small lamp burns on every seat its sound reaches. In the whispered part he hears his own heart,
// one seat after the other lights up for him, and on the last drop the whole arena burns.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/nightcourt-pictures.js";
import {SCENE_DICT} from "../kit/nightcourt-scenes.js";
import {clamp, smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const COURT = {place: "court-place", lit: "court-lights", seats: [0.3, 0.56, 1], horizon: 0.27, vanish: 0.5, dust: 0.35};
const STANDS = {place: "alone-place", lit: "alone-lights", seats: [0.08, 0.8, 1], horizon: 0.24, vanish: 0.5, poseList: [], bounce: 0, dust: 0.25};
const SHOT_DICT = {
  stands: {...STANDS, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.42, 0.45, 1.3], push: 0.1, slide: 0.06, roll: 0.02}, {rest: [0.62, 0.44, 1.45], push: 0.1, slide: -0.05, roll: -0.02}],
           tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}, {rest: [0.4, 0.46, 1.25], push: 0.08, slide: 0.05}, {rest: [0.6, 0.46, 1.25], push: 0.08, slide: -0.05}]},
  // the last picture: the empty floor with the name on the wood
  floor: {...COURT, poseList: [], bounce: 0, dust: 0.3, paintSpot: [2.0, 2.3, 2.1], tallPaintSpot: [2.15, 1.4, 1.15], viewList: [{rest: [0.5, 0.34, 1.35], push: 0.05}], tall: [{rest: [0.5, 0.4, 1.0], push: 0.04}]},
  hero: {...COURT, poseList: [{name: "hero", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.008, breath: 0.4, bodyLight: 1.15,
         viewList: [{rest: [0.5, 0.5, 1.05], push: 0.12}, {rest: [0.5, 0.62, 1.45], push: 0.1, roll: 0.03}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.62, 1.3], push: 0.08, roll: 0.03}]},
  face: {...COURT, poseList: [{name: "face", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.004, breath: 0, bodyLight: 1.15,
         viewList: [{rest: [0.5, 0.52, 1.05], push: 0.1}, {rest: [0.5, 0.6, 1.55], push: 0.1, roll: -0.03}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.06}, {rest: [0.5, 0.58, 1.25], push: 0.06, roll: -0.02}]},
  // he comes down from the jump: his feet touch the floor between the first and the second beat, and the ball swings down with him
  shot: {scene: "scene-shot", play: {path: [[0, 0.2], [1.5, 0.87], [3, 1.3], [4, 1.42]]}, dust: 0.6, lamp: 0.5, shake: 0.006,
         viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}, {rest: [0.5, 0.6, 1.4], push: 0.08, roll: 0.05}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.05}, {rest: [0.5, 0.56, 1.2], push: 0.06, roll: 0.04}]},
  // wherever he is looked at for longer than two seconds he moves: he raises his head (the scene played backwards), bows it, or his rage builds up
  heroalive: {scene: "scene-hero", play: {path: [[0, 1.5], [2.4, 0.05], [4, 0.3]], isWhole: true, isSoft: true}, dust: 0.4, shake: 0.002, lamp: 0.45, viewList: [{rest: [0.5, 0.5, 1.04], push: 0.12}, {rest: [0.5, 0.6, 1.4], push: 0.1, roll: 0.02}],
              tall: [{rest: [0.5, 0.52, 1.02], push: 0.08}, {rest: [0.5, 0.6, 1.25], push: 0.08, roll: 0.02}]},
  herobows: {scene: "scene-hero", play: {path: [[0, 0.1], [4, 1.5]], isWhole: true, isSoft: true}, dust: 0.4, shake: 0.001, lamp: 0.45, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.16}], tall: [{rest: [0.5, 0.52, 1.02], push: 0.1}]},
  facealive: {scene: "scene-face", play: {path: [[0, 0], [1, 0.95]], isWhole: true, isSoft: true}, dust: 0.4, shake: 0.002, lamp: 0.45, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.1}, {rest: [0.5, 0.58, 1.35], push: 0.1, roll: -0.02}],
              tall: [{rest: [0.5, 0.52, 1.02], push: 0.06}, {rest: [0.5, 0.56, 1.2], push: 0.06, roll: -0.02}]},
  facerage: {scene: "scene-face", play: {path: [[0, 0], [2, 0.9], [4, 3.2]], isWhole: true, isSoft: true}, dust: 0.5, shake: 0.004, lamp: 0.45, viewList: [{rest: [0.5, 0.54, 1.1], push: 0.35}], tall: [{rest: [0.5, 0.54, 1.03], push: 0.2}]},
  dunkphoto: {place: "roof-place", horizon: 0.5, vanish: 0.5, poseList: [{name: "dunk-b", own: [0.5, 0.5]}], spot: [0.5, 0.5], bounce: 0.012, dust: 0.9, bodyLight: 1.15,
              viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16, roll: 0.05}, {rest: [0.47, 0.72, 1.6], push: 0.14, roll: -0.05}], tall: [{rest: [0.51, 0.5, 1.0], push: 0.04, roll: 0.03}, {rest: [0.47, 0.74, 1.35], push: 0.08, roll: -0.04}], tallSize: 0.78},
  heartphoto: {place: "heart-place", horizon: 0.5, vanish: 0.5, poseList: [{name: "heart-b", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0, breath: 1.5, shake: 0.001, dust: 0.5,
               viewList: [{rest: [0.5, 0.52, 1.05], push: 0.18}, {rest: [0.5, 0.6, 1.7], push: 0.12}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.12}, {rest: [0.5, 0.6, 1.5], push: 0.1}]},
  roarphoto: {...COURT, place: "court-lights", lit: undefined, seats: undefined, lamp: 1.4, poseList: [{name: "roar", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.014, breath: 0.5, shake: 0.01, dust: 0.8, bodyLight: 1.2, lampFlash: 0.6,
              viewList: [{rest: [0.5, 0.52, 1.05], push: 0.14}, {rest: [0.5, 0.66, 1.6], push: 0.12, roll: 0.05}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.64, 1.35], push: 0.08, roll: 0.04}]},
  // the moving scenes: each bounce of the ball lies on a beat, and what has no hits surges on with every beat
  dribble: {scene: "scene-slam", play: {bounce: [0.84, 1.3], lead: [0, 0.71, 1]}, dust: 0.4, lamp: 0.45, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}, {rest: [0.52, 0.27, 1.75], push: 0.08, roll: 0.03}, {rest: [0.5, 0.68, 1.6], push: 0.08, roll: -0.03}],
            tall: [{rest: [0.51, 0.5, 1.0], push: 0.05}, {rest: [0.52, 0.27, 1.7], push: 0.06, roll: 0.03}, {rest: [0.5, 0.62, 1.3], push: 0.06, roll: -0.03}]},
  // two strides, each with a hit on the floor; left out: from 0.96 to 1.9 the ball lies still, from 1.9 to 2.6 a number stands on his shirt
  drive: {scene: "scene-sprint", play: {isSoft: true, path: [[0, 0], [1, 0.96], [1.01, 2.62], [2, 2.83], [2.01, 0], [3, 0.96], [3.01, 2.62], [4, 2.83]]}, dust: 0.6, lamp: 0.45,
          viewList: [{rest: [0.5, 0.5, 1.02], push: 0.06, slide: -0.04}, {rest: [0.45, 0.62, 1.5], push: 0.06, slide: -0.04, roll: 0.03}],
          tall: [{rest: [0.39, 0.5, 1.0], push: 0.02, slide: 0.03}, {rest: [0.41, 0.62, 1.15], push: 0.04, slide: 0.02}]},
  // he hurls the ball into the lens: it fills the picture on the next cut
  dunk: {scene: "scene-hurl", play: {path: [[0, 0.5], [3.1, 2.12], [3.12, 2.67], [4, 2.83]], isWhole: true}, dust: 0.25, shake: 0.008, lamp: 0.6, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.06, roll: 0.03}],
         tall: [{rest: [0.45, 0.5, 1.0], push: 0.03, roll: 0.03}]},
  roar: {scene: "scene-roar", play: {from: 0, speed: 0.8, surge: 0.6}, dust: 0.8, shake: 0.01, lampFlash: 0.6, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.12}, {rest: [0.5, 0.64, 1.5], push: 0.1, roll: 0.05}],
         tall: [{rest: [0.5, 0.52, 1.02], push: 0.06}, {rest: [0.5, 0.62, 1.3], push: 0.07, roll: 0.04}]},
  heart: {scene: "scene-heart", play: {from: 0, speed: 0.6, isSoft: true}, dust: 0.5, shake: 0.001, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.16}], tall: [{rest: [0.5, 0.52, 1.02], push: 0.1}]},
};

export async function buildNightcourt({renderer, song}) {
  const pictures = await loadPictures("nightcourt", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("nightcourt", SCENE_DICT), airColour: [0.75, 0.86, 1], edgeColour: [0.8, 0.9, 1]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns; the times are where its parts change
  const turnList = song.parts.map((part) => findBeat(part.t));
  const turn = (t) => turnList.reduce((best, one) => (Math.abs(one - t) < Math.abs(best - t) ? one : best), turnList[0]);
  const at = {hold1: turn(8.8), drop1: turn(16.6), verse1: turn(21.7), drop2: turn(31.4), verse2: turn(36.9), drop3: turn(46.6), verse3: turn(57.2), drop4: turn(68.3), verse4: turn(79.4), run: turn(83.5), rise: turn(90.9), sink: turn(96),
              listen: turn(101.5), heart: turn(108), lamps: turn(114.5), last: turn(119.9), hold2: turn(131.1), storm: turn(135.2), storm2: turn(145.8), hold3: turn(160.6), final: turn(164.8), end: turn(177.2)};
  fill(0, at.hold1, 4, ["stands:0", "dribble", "hero", "dribble", "face"]);
  fill(at.hold1, at.drop1, 8, ["stands", "facealive"]);
  fill(at.drop1, at.verse1, 4, ["drive", "dribble", "dunk"]);
  fill(at.verse1, at.drop2, 6, ["stands", "heroalive", "dribble"]);
  fill(at.drop2, at.verse2, 4, ["dribble", "drive", "shot"]);
  fill(at.verse2, at.drop3, 5, ["facealive", "stands", "dribble", "heroalive"]);
  fill(at.drop3, at.verse3, 4, ["dunk", "dribble", "drive", "hero", "shot", "dribble"]);
  fill(at.verse3, at.drop4, 6, ["stands", "facealive", "dribble", "stands"]);
  fill(at.drop4, at.verse4, 4, ["drive", "dunk", "dribble", "face", "drive", "shot"]);
  fill(at.verse4, at.run, 99, ["heroalive"]);
  fill(at.run, at.rise, 4, ["dribble", "stands", "drive"]);
  fill(at.rise, at.sink, 3, ["dribble", "drive", "dunk", "face"]);
  fill(at.sink, at.listen, 99, ["herobows"]);
  fill(at.listen, at.heart, 99, ["heartphoto:0"]);
  fill(at.heart, at.lamps, 99, ["heart"]);
  fill(at.lamps, at.last, 99, ["stands:0"]);
  fill(at.last, at.hold2, 5, ["roar", "stands", "dunk", "roar", "dribble"]);
  fill(at.hold2, at.storm, 99, ["facerage"]);
  fill(at.storm, at.storm2, 3, ["dribble", "drive", "roar", "dunk", "hero", "stands"]);
  fill(at.storm2, at.hold3, 2, ["drive", "face", "dribble", "dunk", "stands", "shot", "roar", "hero"]);
  fill(at.hold3, at.final, 99, ["heartphoto:1"]);
  fill(at.final, at.end, 4, ["dunk", "stands", "roar", "dribble", "drive", "roar"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: the lamp blows out the picture, and from the last drop on every seat burns
  const blowList = [at.drop1, at.drop2, at.drop3, at.drop4, at.rise, at.last, at.storm, at.storm2, at.final];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const blow = Math.max(0, ...blowList.map((from) => (t >= from ? Math.exp(-(t - from) * 4.2) : 0)));
    const storm = 0.7 * Math.max(near(t, at.last, at.hold2), near(t, at.storm, at.hold3), near(t, at.final, at.end));
    // his heart claps: row after row the seats light up for him, and after the last drop they stay
    const clapping = t >= at.lamps && t < at.last ? smooth(at.lamps + 0.5, at.last, t) : 0, full = t >= at.last && t < at.end ? 1 : clapping * 0.95;
    const waking = 0.35 + 0.65 * smooth(0, 1.6, t), quiet = t >= at.listen && t < at.last ? 1 : 0;
    // at the end the lamps go out, and only the one over the floor is left
    const ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    film.show(t, now, cut, {storm, flash: blow * 0.8, dim: waking * ending, slow: quiet, full: t >= at.end ? 1 - clamp((t - at.end) / 1.6) : full, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
