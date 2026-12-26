// A sport film of real looking photos and short moving scenes: a hooded woman runs up one endless stone stairway at night towards a giant full moon, cut on the beat.
// The steps are the equalizer: a line of amber light burns on the edge of every step its sound reaches. In the breakdown she stands on the top step before the
// moon and turns round ("Top step / Turn around / Again"), then she runs it all once more, and on the last drop every step burns.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/moonstairs-pictures.js";
import {SCENE_DICT} from "../kit/moonstairs-scenes.js";
import {clamp, smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const STAIRS = {place: "stairs-place", lit: "stairs-lights", seats: [0.2, 0.6, 1], horizon: 0.5, vanish: 0.5, dust: 0.35};
const TOP = {place: "top-place", horizon: 0.41, vanish: 0.5, dust: 0.3};
const SHOT_DICT = {
  stairs: {...STAIRS, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.46, 0.44, 1.35], push: 0.12, slide: 0.05, roll: 0.03}, {rest: [0.52, 0.62, 1.6], push: 0.14, roll: -0.03}],
           tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}, {rest: [0.47, 0.46, 1.2], push: 0.1, slide: 0.04, roll: 0.02}, {rest: [0.5, 0.6, 1.3], push: 0.1, roll: -0.02}]},
  // what lies below her
  down: {place: "down-place", horizon: 0.5, vanish: 0.5, poseList: [], bounce: 0, dust: 0.4, lamp: 1.2, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.1}]},
  // the last picture: the empty platform under the moon with the name on the wet stone
  floor: {...TOP, poseList: [], bounce: 0, paintSpot: [2.0, 2.3, 1.6], tallPaintSpot: [2.15, 1.4, 1.1], viewList: [{rest: [0.5, 0.42, 1.12], push: 0.05}], tall: [{rest: [0.5, 0.46, 1.0], push: 0.04}]},
  // up the burning steps, seen from behind: left foot, right foot on the beat
  climbphoto: {...STAIRS, poseList: [{name: "climb", own: [0.5, 0.05]}, {name: "climb", own: [0.5, 0.05], isMirrored: true}], spot: [0.5, 0.06], bounce: 0.014, shake: 0.007, shade: 0.5, dust: 0.5, bodyLight: 1.1,
               viewList: [{rest: [0.5, 0.5, 1.03], push: 0.12}, {rest: [0.5, 0.64, 1.5], push: 0.1, roll: 0.03}, {rest: [0.5, 0.26, 1.7], push: 0.1, roll: -0.03}],
               tall: [{rest: [0.5, 0.5, 1.0], push: 0.08}, {rest: [0.5, 0.64, 1.3], push: 0.08, roll: 0.03}, {rest: [0.5, 0.28, 1.4], push: 0.08, roll: -0.03}]},
  hero: {...STAIRS, poseList: [{name: "hero", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.007, breath: 0.4, bodyLight: 1.1,
         viewList: [{rest: [0.5, 0.5, 1.05], push: 0.12}, {rest: [0.5, 0.62, 1.45], push: 0.1, roll: 0.03}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.62, 1.3], push: 0.08, roll: 0.03}]},
  // the top step: she stands small before the moon
  top: {...TOP, place: "top-lights", poseList: [{name: "top", own: [0.5, 0.03]}], spot: [0.5, 0.05], bounce: 0, breath: 0.6, shade: 0.5, dust: 0.4, shake: 0.001,
        viewList: [{rest: [0.5, 0.5, 1.03], push: 0.2}, {rest: [0.5, 0.66, 1.5], push: 0.14}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.14}, {rest: [0.5, 0.62, 1.3], push: 0.1}]},
  roar: {...TOP, place: "top-lights", poseList: [{name: "roar", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.012, breath: 0.5, shake: 0.01, dust: 0.8, lampFlash: 0.6, bodyLight: 1.15,
         viewList: [{rest: [0.5, 0.52, 1.05], push: 0.14}, {rest: [0.5, 0.66, 1.6], push: 0.12, roll: 0.05}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.64, 1.35], push: 0.08, roll: 0.04}]},

  // the moving scenes; the seconds are read off the clips
  // a foot lands on every second beat: right, left, right
  climb: {scene: "scene-climb", play: {path: [[0, 0.45], [2, 1.83], [4, 2.95]]}, dust: 0.5, lamp: 0.4, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.1}, {rest: [0.5, 0.62, 1.4], push: 0.1, roll: 0.03}],
          tall: [{rest: [0.5, 0.5, 1.0], push: 0.06}, {rest: [0.5, 0.6, 1.2], push: 0.07, roll: 0.02}]},
  front: {scene: "scene-front", play: {path: [[0, 0.1], [6, 3.6]]}, dust: 0.5, lamp: 0.4, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.12}, {rest: [0.5, 0.7, 1.7], push: 0.12, roll: 0.03}],
          tall: [{rest: [0.5, 0.5, 1.0], push: 0.08}, {rest: [0.5, 0.66, 1.35], push: 0.08, roll: 0.03}]},
  // the left foot tears off the wet step on the first beat and lands on the second, the right one follows
  shoes: {scene: "scene-shoes", play: {path: [[0, 0.85], [1, 2.2], [2, 2.8], [4, 3.8]]}, dust: 0.4, lamp: 0.4, shake: 0.008, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}, {rest: [0.5, 0.3, 1.5], push: 0.08, roll: 0.03}],
          tall: [{rest: [0.5, 0.5, 1.0], push: 0.05}, {rest: [0.5, 0.32, 1.25], push: 0.06, roll: 0.02}]},
  facealive: {scene: "scene-face", play: {path: [[0, 0], [1, 0.8]], isWhole: true, isSoft: true}, dust: 0.3, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.1}, {rest: [0.5, 0.58, 1.35], push: 0.1, roll: -0.02}],
              tall: [{rest: [0.5, 0.52, 1.02], push: 0.06}, {rest: [0.5, 0.56, 1.2], push: 0.06, roll: -0.02}]},
  // she looks down for a moment, then her eyes come up
  facerage: {scene: "scene-face", play: {path: [[0, 2.6], [1, 4.75]], isWhole: true, isSoft: true}, dust: 0.4, shake: 0.005, lamp: 0.4, viewList: [{rest: [0.5, 0.54, 1.06], push: 0.25}], tall: [{rest: [0.5, 0.54, 1.02], push: 0.12}]},
  // "Turn around": the clip in which she turns away, played backwards, so she turns round to us
  turn: {scene: "scene-turn", play: {path: [[0, 3.6], [1, 0.1]], isWhole: true, isSoft: true}, dust: 0.3, shake: 0.001, lamp: 0.3, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.14}], tall: [{rest: [0.5, 0.52, 1.02], push: 0.1}]},
  roaring: {scene: "scene-roar", play: {from: 0, speed: 0.9, surge: 0.5}, dust: 0.7, shake: 0.01, lampFlash: 0.5, lamp: 0.4, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.12}, {rest: [0.5, 0.64, 1.45], push: 0.1, roll: 0.05}],
            tall: [{rest: [0.5, 0.52, 1.02], push: 0.06}, {rest: [0.5, 0.62, 1.25], push: 0.07, roll: 0.04}]},
};

export async function buildMoonstairs({renderer, song}) {
  const pictures = await loadPictures("moonstairs", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("moonstairs", SCENE_DICT), airColour: [1, 0.86, 0.6], edgeColour: [0.75, 0.95, 1]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its measured parts. It has 135 beats a minute, so four beats are 1.8 seconds
  const at = Object.fromEntries(Object.entries({step: 8.9, look: 22.26, drop1: 28.93, hit: 33.8, run1: 36.26, verse1: 41.56, drop2: 50.25, easy: 63.6, run2: 68.03, hold1: 72.05, drop3: 78.7, wide: 89.82, top: 107.6, turned: 112.04, again: 116.5,
    drop4: 121.36, hold2: 131.6, drop5: 135.59, short: 145.82, final: 150.27, over: 164.49, end: 174.27}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.step, 8, ["stairs:0", "facealive"]);
  fill(at.step, at.look, 4, ["shoes", "stairs", "climb", "hero", "front"]);
  fill(at.look, at.drop1, 8, ["down", "facerage"]);
  fill(at.drop1, at.hit, 4, ["climb", "climbphoto", "front"]);
  fill(at.hit, at.run1, 99, ["facealive"]);
  fill(at.run1, at.verse1, 4, ["shoes", "climbphoto", "climb"]);
  // "Ninety-nine steps and the moon on top"
  fill(at.verse1, at.drop2, 6, ["stairs:2", "facealive", "shoes"]);
  fill(at.drop2, at.easy, 4, ["front", "climbphoto", "shoes", "climb", "hero", "climbphoto"]);
  fill(at.easy, at.run2, 5, ["stairs", "front"]);
  fill(at.run2, at.hold1, 3, ["climb", "climbphoto", "shoes"]);
  fill(at.hold1, at.drop3, 8, ["down", "facerage"]);
  fill(at.drop3, at.wide, 4, ["roaring", "climbphoto", "front", "shoes", "climb", "stairs"]);
  fill(at.wide, at.top, 4, ["climb", "hero", "climbphoto", "shoes", "front", "stairs", "climbphoto", "climb"]);
  // "Top step", "Turn around", "Again"
  fill(at.top, at.turned, 99, ["top:0"]);
  fill(at.turned, at.again, 99, ["turn"]);
  fill(at.again, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.hold2, 3, ["climbphoto", "front", "shoes", "roaring", "climb"]);
  fill(at.hold2, at.drop5, 99, ["down"]);
  fill(at.drop5, at.short, 3, ["climb", "climbphoto", "front", "shoes", "hero", "climbphoto"]);
  fill(at.short, at.final, 4, ["stairs", "facealive"]);
  fill(at.final, at.over, 3, ["roaring", "climbphoto", "front", "climb", "shoes", "roar", "stairs"]);
  fill(at.over, at.end, 99, ["top:1"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: the moon blows out the picture, and from the last drops on every step burns
  const blowList = [at.drop1, at.run1, at.drop2, at.run2, at.drop3, at.wide, at.drop4, at.drop5, at.final];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const blow = Math.max(0, ...blowList.map((from) => (t >= from ? Math.exp(-(t - from) * 4.2) : 0)));
    const storm = Math.max(0.35 * near(t, at.drop3, at.top), 0.5 * near(t, at.drop4, at.hold2), 0.6 * near(t, at.drop5, at.short), 0.65 * near(t, at.final, at.over));
    const burning = near(t, at.final, at.over), quiet = (t >= at.top && t < at.drop4) || t >= at.over ? 1 : 0;
    const waking = 0.35 + 0.65 * smooth(0, 1.2, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    film.show(t, now, cut, {storm, flash: blow * 0.75, dim: waking * ending, slow: quiet, full: burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
