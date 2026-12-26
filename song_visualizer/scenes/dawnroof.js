// A sport film of real looking photos and short moving scenes: a woman with cropped white hair does pull-ups on the roof of a tower at dawn, cut on the beat.
// The windows of the city are the equalizer: behind her they light up floor by floor as high as each sound reaches. "One more rep" is a pull up to the bar on
// the beat, in the quiet parts she kneels and breathes, and on "I am the top" she stands before the sun with her fist raised.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/dawnroof-pictures.js";
import {SCENE_DICT} from "../kit/dawnroof-scenes.js";
import {clamp, smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const ROOF = {place: "roof-place", lit: "roof-lights", seats: [0.27, 0.95, 1], horizon: 0.27, vanish: 0.5, dust: 0.3};
const CITY = {place: "city-place", lit: "city-lights", seats: [0.02, 0.98, 1], horizon: 0.3, vanish: 0.5, dust: 0.3};
const BAR = {place: "top-place", lit: "top-lights", seats: [0.05, 0.5, 1], horizon: 0.3, vanish: 0.5, dust: 0.5};
const SHOT_DICT = {
  // the wall of windows that plays the song
  city: {...CITY, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.3, 0.45, 1.5], push: 0.12, slide: 0.05, roll: 0.03}, {rest: [0.72, 0.5, 1.5], push: 0.12, slide: -0.05, roll: -0.03}],
         tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}, {rest: [0.2, 0.5, 1.1], push: 0.1, slide: 0.04, roll: 0.02}, {rest: [0.82, 0.5, 1.1], push: 0.1, slide: -0.04, roll: -0.02}]},
  roof: {...ROOF, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.56, 0.62, 1.4], push: 0.12, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}, {rest: [0.62, 0.58, 1.2], push: 0.1, roll: 0.02}]},
  // the last picture: the empty roof with the name on it
  floor: {...ROOF, poseList: [], bounce: 0, paintSpot: [2.0, 2.3, 1.5], tallPaintSpot: [2.15, 1.4, 1.05], viewList: [{rest: [0.5, 0.42, 1.12], push: 0.05}], tall: [{rest: [0.5, 0.46, 1.0], push: 0.04}]},
  // chin over the bar, and she holds it
  top: {...BAR, poseList: [{name: "top", own: [0.5, 0.5]}], spot: [0.5, 0.5], bounce: 0.006, breath: 0.4, shake: 0.008, bodyLight: 1.1, lampFlash: 0.4,
        viewList: [{rest: [0.5, 0.52, 1.03], push: 0.14}, {rest: [0.5, 0.72, 1.7], push: 0.12, roll: 0.03}, {rest: [0.3, 0.6, 1.8], push: 0.1, roll: -0.04}], tall: [{rest: [0.5, 0.52, 1.0], push: 0.1}, {rest: [0.5, 0.7, 1.35], push: 0.1, roll: 0.03}]},
  hero: {...CITY, poseList: [{name: "hero", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.006, breath: 0.4, bodyLight: 1.1,
         viewList: [{rest: [0.5, 0.5, 1.05], push: 0.12}, {rest: [0.5, 0.64, 1.45], push: 0.1, roll: 0.03}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.64, 1.3], push: 0.08, roll: 0.03}]},
  roar: {...CITY, place: "city-lights", lit: undefined, seats: undefined, poseList: [{name: "roar", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.012, breath: 0.5, shake: 0.01, dust: 0.8, lampFlash: 0.6, bodyLight: 1.15,
         viewList: [{rest: [0.5, 0.52, 1.05], push: 0.14}, {rest: [0.5, 0.66, 1.6], push: 0.12, roll: 0.05}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.66, 1.35], push: 0.08, roll: 0.04}]},
  // "I am the top": her fist before the sun
  summit: {place: "summit", horizon: 0.5, vanish: 0.5, poseList: [], bounce: 0, shake: 0.004, dust: 0.6, lamp: 0.8, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.16}, {rest: [0.5, 0.52, 1.35], push: 0.12, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.1}, {rest: [0.5, 0.52, 1.15], push: 0.1, roll: 0.02}]},

  // the moving scenes; the seconds are read off the clips
  // she was filmed sinking from the highest point, so the way up is that way played backwards: up in a beat and a half, held, then slowly down
  pull: {scene: "scene-pull", play: {path: [[0, 3.66], [1.5, 0.75], [2, 0.4], [4, 3.66]]}, dust: 0.5, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}, {rest: [0.5, 0.6, 1.35], push: 0.08, roll: 0.03}],
         tall: [{rest: [0.5, 0.5, 1.0], push: 0.05}, {rest: [0.5, 0.58, 1.15], push: 0.06, roll: 0.02}]},
  back: {scene: "scene-back", play: {path: [[0, 0], [2, 1.8], [4, 3.7]]}, dust: 0.5, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}, {rest: [0.5, 0.6, 1.4], push: 0.08, roll: -0.03}],
         tall: [{rest: [0.5, 0.5, 1.0], push: 0.05}, {rest: [0.5, 0.58, 1.15], push: 0.06, roll: -0.02}]},
  hands: {scene: "scene-hands", play: {path: [[0, 0.3], [2, 1.5], [4, 2.7]]}, dust: 0.6, lamp: 0.4, shake: 0.008, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.1}, {rest: [0.5, 0.48, 1.4], push: 0.08, roll: 0.03}],
          tall: [{rest: [0.5, 0.5, 1.0], push: 0.06}]},
  facealive: {scene: "scene-face", play: {path: [[0, 0], [1, 0.9]], isWhole: true, isSoft: true}, dust: 0.3, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.1}, {rest: [0.5, 0.6, 1.4], push: 0.1, roll: -0.02}],
              tall: [{rest: [0.5, 0.52, 1.02], push: 0.06}, {rest: [0.5, 0.58, 1.2], push: 0.06, roll: -0.02}]},
  facerage: {scene: "scene-face", play: {path: [[0, 2.6], [1, 4.75]], isWhole: true, isSoft: true}, dust: 0.4, shake: 0.005, lamp: 0.4, viewList: [{rest: [0.5, 0.54, 1.1], push: 0.25}], tall: [{rest: [0.5, 0.54, 1.02], push: 0.12}]},
  roaring: {scene: "scene-roar", play: {from: 0, speed: 0.9, surge: 0.5}, dust: 0.7, shake: 0.01, lampFlash: 0.5, lamp: 0.4, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.12}, {rest: [0.5, 0.64, 1.45], push: 0.1, roll: 0.05}],
            tall: [{rest: [0.5, 0.52, 1.02], push: 0.06}, {rest: [0.5, 0.62, 1.25], push: 0.07, roll: 0.04}]},
  rest: {scene: "scene-rest", play: {path: [[0, 0], [1, 2.4]], isWhole: true, isSoft: true}, dust: 0.3, shake: 0.001, lamp: 0.3, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.12}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.07}]},
  rise: {scene: "scene-rest", play: {path: [[0, 2.3], [1, 3.66]], isWhole: true, isSoft: true}, dust: 0.4, shake: 0.002, lamp: 0.3, viewList: [{rest: [0.5, 0.58, 1.2], push: 0.12}], tall: [{rest: [0.5, 0.56, 1.1], push: 0.08}]},
};

export async function buildDawnroof({renderer, song}) {
  const pictures = await loadPictures("dawnroof", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("dawnroof", SCENE_DICT), airColour: [1, 0.72, 0.42], edgeColour: [1, 0.62, 0.3]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its measured parts. It has 140 beats a minute, so four beats are 1.7 seconds
  const at = Object.fromEntries(Object.entries({verse: 7.7, drop1: 14.12, hold1: 23.99, drop2: 28.27, ebb: 40.69, build1: 48.4, drop3: 55.26, hold2: 65.11, drop4: 69.4, hold3: 78.82, drop5: 83.1, ebb2: 94.68, build2: 103.25, drop6: 110.1,
    hold4: 119.95, drop7: 124.24, hold5: 133.67, drop8: 137.95, breath: 147.38, final: 158.08, hold6: 167.94, last: 172.22, end: 177.4}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.verse, 6, ["hands", "facealive", "city"]);
  fill(at.verse, at.drop1, 4, ["back", "hands", "roof", "pull"]);
  fill(at.drop1, at.hold1, 4, ["pull", "city", "back", "top", "hands", "pull"]);
  fill(at.hold1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.ebb, 4, ["pull", "top", "back", "roaring", "city", "pull", "hands", "back"]);
  fill(at.ebb, at.build1, 6, ["roof", "rest", "hero"]);
  // "Eight, it hurts / Nine, it burns / Ten, get up"
  fill(at.build1, at.drop3, 8, ["rise", "facerage"]);
  fill(at.drop3, at.hold2, 4, ["pull", "city", "back", "top", "roar", "pull"]);
  fill(at.hold2, at.drop4, 99, ["facealive"]);
  fill(at.drop4, at.hold3, 4, ["back", "hands", "pull", "city", "top"]);
  fill(at.hold3, at.drop5, 99, ["facerage"]);
  fill(at.drop5, at.ebb2, 4, ["roaring", "pull", "city", "back", "hands", "top", "pull"]);
  fill(at.ebb2, at.build2, 8, ["rest", "city", "hero"]);
  fill(at.build2, at.drop6, 8, ["rise", "facerage"]);
  fill(at.drop6, at.hold4, 4, ["pull", "top", "city", "back", "roar", "pull"]);
  fill(at.hold4, at.drop7, 99, ["facealive"]);
  fill(at.drop7, at.hold5, 3, ["pull", "city", "hands", "back", "top", "roaring", "pull"]);
  fill(at.hold5, at.drop8, 99, ["facerage"]);
  fill(at.drop8, at.breath, 3, ["back", "city", "pull", "hands", "top", "city", "back"]);
  fill(at.breath, at.final, 9, ["rest", "city", "rise"]);
  fill(at.final, at.hold6, 4, ["pull", "summit", "back", "roaring", "top", "city"]);
  fill(at.hold6, at.last, 99, ["facerage"]);
  fill(at.last, at.end, 99, ["summit"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: the sun blows out the picture, and in the last drops every window of the city burns
  const blowList = [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.final, at.last];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const blow = Math.max(0, ...blowList.map((from) => (t >= from ? Math.exp(-(t - from) * 4.2) : 0)));
    const storm = Math.max(0.35 * near(t, at.drop5, at.ebb2), 0.4 * near(t, at.drop7, at.breath), 0.5 * near(t, at.final, at.hold6), 0.4 * near(t, at.last, at.end));
    const burning = near(t, at.final, at.end), quiet = (t >= at.ebb && t < at.build1) || (t >= at.breath && t < at.final) ? 1 : 0;
    const waking = 0.4 + 0.6 * smooth(0, 1.2, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    film.show(t, now, cut, {storm, flash: blow * 0.75, dim: waking * ending, slow: quiet, full: t >= at.end ? 0.9 * (1 - clamp((t - at.end) / 1.6)) : burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
