// A sport film of real looking photos and short moving scenes: an old weightlifter alone in a brick factory hall while a thunderstorm stands behind its windows.
// The windows are the equalizer: the storm lights as many panes as each sound reaches. He lifts on the word "Lift", the bar crashes on the drop, and in the
// quiet part he sits beside the bar in the rain until the storm comes back.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/chalkhall-pictures.js";
import {SCENE_DICT} from "../kit/chalkhall-scenes.js";
import {clamp, smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const HALL = {place: "hall-place", lit: "hall-lights", seats: [0.4, 0.82, 1], horizon: 0.27, vanish: 0.5, dust: 0.4};
const WALL = {place: "window-place", lit: "window-lights", seats: [0.32, 0.87, 1], horizon: 0.3, vanish: 0.5, dust: 0.35};
const STORM = {place: "storm-place", horizon: 0.3, vanish: 0.5, dust: 0.8, lamp: 1.3};
const FEET = {own: [0.5, 0.07]};
const SHOT_DICT = {
  windows: {...WALL, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.52, 1.03], push: 0.14}, {rest: [0.42, 0.56, 1.35], push: 0.1, slide: 0.06, roll: 0.02}, {rest: [0.5, 0.3, 1.6], push: 0.12, roll: -0.02}],
            tall: [{rest: [0.5, 0.5, 1.0], push: 0.1}, {rest: [0.42, 0.56, 1.25], push: 0.08, slide: 0.05}, {rest: [0.7, 0.35, 1.3], push: 0.08, slide: -0.04}]},
  // the last picture: the empty hall with the name in chalk on the floor
  floor: {...HALL, poseList: [], bounce: 0, dust: 0.5, paintSpot: [2.0, 2.3, 2.1], tallPaintSpot: [2.15, 1.4, 1.15], viewList: [{rest: [0.5, 0.36, 1.3], push: 0.05}], tall: [{rest: [0.5, 0.42, 1.0], push: 0.04}]},
  back: {...WALL, poseList: [{name: "back", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.004, breath: 0.5,
         viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.55, 0.7, 1.6], push: 0.1, roll: 0.02}], tall: [{rest: [0.55, 0.5, 1.0], push: 0.08}, {rest: [0.55, 0.68, 1.35], push: 0.08, roll: 0.02}]},
  // bar down, bar up: one lift on every second beat
  reps: {...HALL, poseList: [{name: "grip", ...FEET}, {name: "pull", ...FEET}], spot: [0.5, 0.07], bounce: 0.006, shake: 0.009, dust: 0.7, shade: 0.5, bodyLight: 1.1,
         viewList: [{rest: [0.5, 0.5, 1.03], push: 0.08}, {rest: [0.52, 0.66, 1.55], push: 0.1, roll: 0.03}, {rest: [0.36, 0.3, 1.7], push: 0.1, roll: -0.04}],
         tall: [{rest: [0.51, 0.5, 1.0], push: 0.05}, {rest: [0.51, 0.66, 1.3], push: 0.08, roll: 0.03}, {rest: [0.34, 0.32, 1.35], push: 0.08, roll: -0.04}]},
  grip: {...HALL, poseList: [{name: "grip", own: [0.5, 0.5]}], spot: [0.5, 0.5], bounce: 0.003, breath: 0.6, shade: 0, bodyLight: 1.1,
         viewList: [{rest: [0.51, 0.55, 1.1], push: 0.16}, {rest: [0.51, 0.78, 1.9], push: 0.12, roll: 0.02}, {rest: [0.38, 0.28, 2.0], push: 0.12, roll: -0.03}],
         tall: [{rest: [0.51, 0.52, 1.0], push: 0.1}, {rest: [0.51, 0.76, 1.6], push: 0.1, roll: 0.02}, {rest: [0.36, 0.3, 1.6], push: 0.1, roll: -0.03}]},
  overhead: {...STORM, poseList: [{name: "overhead", own: [0.5, 0.5]}], spot: [0.5, 0.5], bounce: 0.01, breath: 0.4, shake: 0.01, lampFlash: 0.7, bodyLight: 1.15,
             viewList: [{rest: [0.5, 0.55, 1.05], push: 0.14, roll: 0.02}, {rest: [0.5, 0.72, 1.75], push: 0.12, roll: -0.04}], tall: [{rest: [0.5, 0.52, 1.0], push: 0.06}, {rest: [0.5, 0.7, 1.4], push: 0.1, roll: -0.03}], tallSize: 0.62},
  roar: {...STORM, poseList: [{name: "roar", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.014, breath: 0.5, shake: 0.012, lampFlash: 0.7, bodyLight: 1.15,
         viewList: [{rest: [0.5, 0.52, 1.05], push: 0.14}, {rest: [0.5, 0.7, 1.65], push: 0.12, roll: 0.05}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.68, 1.35], push: 0.08, roll: 0.04}]},
  hero: {...HALL, poseList: [{name: "hero", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.008, breath: 0.4, bodyLight: 1.1,
         viewList: [{rest: [0.5, 0.5, 1.05], push: 0.12}, {rest: [0.5, 0.62, 1.45], push: 0.1, roll: 0.03}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.62, 1.3], push: 0.08, roll: 0.03}]},
  wait: {place: "wait-place", horizon: 0.3, vanish: 0.5, poseList: [{name: "wait", own: [0.5, 0.5]}], spot: [0.5, 0.5], bounce: 0, breath: 1.4, shake: 0.001, dust: 0.5,
         viewList: [{rest: [0.5, 0.5, 1.03], push: 0.2}, {rest: [0.51, 0.74, 1.8], push: 0.14}], tall: [{rest: [0.51, 0.5, 1.0], push: 0.12}, {rest: [0.51, 0.72, 1.5], push: 0.12}]},
  // the quiet part in moving pictures: he breathes and raises his head in the rain, and at its end he closes both hands to fists
  rain: {scene: "scene-wait", play: {path: [[0, 0], [1, 2.6]], isWhole: true, isSoft: true}, dust: 0.4, shake: 0.001, lamp: 0.45, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.1}], tall: [{rest: [0.52, 0.5, 1.0], push: 0.06}]},
  fists: {scene: "scene-wait", play: {path: [[0, 2.5], [0.5, 3.2], [1, 4.5]], isWhole: true, isSoft: true}, dust: 0.5, shake: 0.002, lamp: 0.45, viewList: [{rest: [0.52, 0.66, 1.4], push: 0.16}], tall: [{rest: [0.53, 0.62, 1.2], push: 0.12}]},
  // the moving scenes: the chalk bursts from his hands on the first beat and rolls at us on the third, the bar lies on his shoulders on the third
  clap: {scene: "scene-chalk", play: {path: [[0, 0.7], [1, 1.35], [2, 1.75], [4, 2.55]]}, dust: 0.9, lamp: 0.45, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}, {rest: [0.5, 0.54, 1.35], push: 0.08, roll: 0.04}],
         tall: [{rest: [0.5, 0.5, 1.0], push: 0.05}, {rest: [0.5, 0.54, 1.15], push: 0.06, roll: 0.04}]},
  lift: {scene: "scene-lift", play: {isSoft: true, path: [[0, 0.8], [1, 1.25], [2, 2.7], [4, 2.82]]}, dust: 0.6, shake: 0.008, lamp: 0.45, viewList: [{rest: [0.5, 0.5, 1.0], push: 0}, {rest: [0.51, 0.66, 1.4], push: 0.04}],
         tall: [{rest: [0.51, 0.5, 1.0], push: 0}, {rest: [0.51, 0.6, 1.15], push: 0.03}]},
  // the bar hangs in the air on the first beat and crashes on the second
  drop: {scene: "scene-drop", play: {path: [[0, 0.45], [1, 1.3], [2, 1.85], [4, 2.65]]}, dust: 0.9, shake: 0.012, lamp: 0.5, lampFlash: 0.5, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.06}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.04}]},
  // his calm stare, and the rage that builds up in it before a drop
  facealive: {scene: "scene-hero", play: {path: [[0, 3.3], [1, 4.5]], isWhole: true, isSoft: true}, dust: 0.4, shake: 0.002, lamp: 0.45, viewList: [{rest: [0.5, 0.56, 1.12], push: 0.1}, {rest: [0.5, 0.66, 1.5], push: 0.1, roll: -0.02}],
              tall: [{rest: [0.5, 0.52, 1.02], push: 0.06}, {rest: [0.5, 0.56, 1.2], push: 0.06, roll: -0.02}]},
  facerage: {scene: "scene-hero", play: {path: [[0, 1.7], [1, 3.3]], isWhole: true, isSoft: true}, dust: 0.5, shake: 0.005, lamp: 0.45, viewList: [{rest: [0.5, 0.6, 1.3], push: 0.22}], tall: [{rest: [0.5, 0.54, 1.02], push: 0.12}]},
  storm: {scene: "scene-storm", play: {path: [[0, 0.9], [1, 3.75]], isWhole: true, isSoft: true},dust: 0.4, shake: 0.003, lamp: 0.6, viewList: [{rest: [0.5, 0.52, 1.03], push: 0.12}], tall: [{rest: [0.54, 0.52, 1.0], push: 0.08}]},
};

export async function buildChalkhall({renderer, song}) {
  const pictures = await loadPictures("chalkhall", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("chalkhall", SCENE_DICT), airColour: [0.72, 0.84, 1], edgeColour: [0.7, 0.85, 1]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns; the times are where its parts change. A `hold` is the eight quieter beats before a drop: he sets himself, then he lifts
  const at = Object.fromEntries(Object.entries({rise: 9.57, drop1: 17.18, hold1: 28.61, drop2: 32.42, hold2: 43.85, drop3: 47.65, verse: 55.26, drop4: 66.69, hold3: 78.12, drop5: 81.93, hold4: 93.36, drop6: 97.18, quiet: 104.79, asked: 112.4,
    storm: 120.02, hold5: 131.46, drop7: 135.27, hold6: 146.69, drop8: 150.5, low: 158.12, final: 165.73, end: 176.69}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.rise, 4, ["facealive", "clap", "lift", "windows"]);
  fill(at.rise, at.drop1, 4, ["reps", "clap", "back", "grip"]);
  fill(at.drop1, at.hold1, 4, ["lift", "reps", "drop", "roar", "reps", "overhead"]);
  fill(at.hold1, at.drop2, 8, ["storm"]);
  fill(at.drop2, at.hold2, 4, ["drop", "reps", "clap", "lift", "overhead", "reps"]);
  fill(at.hold2, at.drop3, 4, ["grip", "facerage"]);
  fill(at.drop3, at.verse, 4, ["lift", "roar", "reps", "drop"]);
  fill(at.verse, at.drop4, 6, ["windows", "facealive", "back", "clap"]);
  fill(at.drop4, at.hold3, 4, ["reps", "lift", "hero", "drop", "reps", "roar"]);
  fill(at.hold3, at.drop5, 8, ["storm"]);
  fill(at.drop5, at.hold4, 4, ["overhead", "reps", "clap", "lift", "reps", "drop"]);
  fill(at.hold4, at.drop6, 4, ["grip", "hero"]);
  fill(at.drop6, at.quiet, 2, ["reps", "roar", "clap", "overhead", "reps", "drop"]);
  fill(at.quiet, at.asked, 8, ["rain", "facealive"]);
  fill(at.asked, at.storm, 8, ["back", "fists"]);
  fill(at.storm, at.hold5, 4, ["drop", "lift", "reps", "roar", "clap", "overhead"]);
  fill(at.hold5, at.drop7, 8, ["storm"]);
  fill(at.drop7, at.hold6, 3, ["reps", "drop", "windows", "lift", "roar", "reps", "clap", "overhead"]);
  fill(at.hold6, at.drop8, 4, ["grip", "facerage"]);
  fill(at.drop8, at.low, 2, ["overhead", "reps", "drop", "roar", "clap", "reps", "hero", "lift"]);
  fill(at.low, at.final, 8, ["back", "facealive"]);
  fill(at.final, at.end, 4, ["lift", "reps", "roar", "drop", "reps", "overhead"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: a lightning blows out the picture, and from the storm on the whole wall burns
  const blowList = [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.storm, at.drop7, at.drop8, at.final];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const blow = Math.max(0, ...blowList.map((from) => (t >= from ? Math.exp(-(t - from) * 4.2) : 0)));
    const storm = 0.6 * Math.max(near(t, at.storm, at.hold5), near(t, at.drop7, at.hold6), near(t, at.drop8, at.low), near(t, at.final, at.end));
    const burning = 0.8 * Math.max(near(t, at.drop8, at.low), near(t, at.final, at.end)), quiet = t >= at.quiet && t < at.storm ? 1 : 0;
    const waking = 0.35 + 0.65 * smooth(0, 0.9, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    film.show(t, now, cut, {storm, flash: blow * 0.8, dim: waking * ending * (1 - quiet * 0.12), slow: quiet, full: t >= at.end ? 0.8 * (1 - clamp((t - at.end) / 1.6)) : burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
