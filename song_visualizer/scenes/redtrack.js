// A sport film of real looking photos and short moving scenes: a sprinter's last lap on a red track at dusk, cut on the beat, each of her steps on a beat.
// The white lines of the lanes are the equalizer: they burn as far down the track as each sound reaches. Three rivals run ahead of her, the bell rings the
// last lap, she comes closer and closer, tears the ribbon on the last drop, and lies on the track when it is over.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/redtrack-pictures.js";
import {SCENE_DICT} from "../kit/redtrack-scenes.js";
import {clamp, smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const TRACK = {place: "track-place", lit: "track-lights", seats: [0, 0.27, 1], isLanes: true, horizon: 0.27, vanish: 0.5, dust: 0.35};
const LANES = {place: "stadium-place", lit: "stadium-lights", seats: [0, 0.49, 1], isLanes: true, horizon: 0.5, vanish: 0.5, travel: "along", way: 0.9, poseList: [], bounce: 0, dust: 0.4};
const SHOT_DICT = {
  // her own eyes: the lanes rush at her and burn with the sound
  lanes: {...LANES, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.12}, {rest: [0.44, 0.36, 1.4], push: 0.1, roll: 0.05}, {rest: [0.56, 0.36, 1.4], push: 0.1, roll: -0.05}],
          tall: [{rest: [0.5, 0.5, 1.0], push: 0.08}, {rest: [0.46, 0.42, 1.2], push: 0.08, roll: 0.05}, {rest: [0.54, 0.42, 1.2], push: 0.08, roll: -0.05}]},
  // the last picture: the empty track with the name on it
  floor: {...TRACK, poseList: [], bounce: 0, dust: 0.3, paintSpot: [2.0, 2.3, 1.2], tallPaintSpot: [2.15, 1.4, 1.0], viewList: [{rest: [0.5, 0.36, 1.3], push: 0.05}], tall: [{rest: [0.5, 0.42, 1.0], push: 0.04}]},
  hero: {place: "skin-hero", horizon: 0.5, vanish: 0.5, poseList: [], bounce: 0, shake: 0.004, dust: 0.35, lamp: 0.6,
         viewList: [{rest: [0.5, 0.5, 1.05], push: 0.12}, {rest: [0.5, 0.62, 1.45], push: 0.1, roll: 0.03}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.62, 1.3], push: 0.08, roll: 0.03}]},
  // it is over: she lies on the red track with closed eyes
  lying: {place: "skin-lying", horizon: 0.59, vanish: 0.5, poseList: [], bounce: 0, shake: 0.001, dust: 0.3, lamp: 0.6, viewList: [{rest: [0.42, 0.42, 1.25], push: -0.2}], tall: [{rest: [0.3, 0.5, 1.12], push: -0.1}]},

  // the moving scenes from MiniMax H3; the seconds are read off the clips
  // six steps take 4.16 seconds in this clip, and ten steps of the rivals 3.63: one on every beat
  sprint: {scene: "h3-side", play: {path: [[0, 0.62], [6, 4.78]]}, isTopHeld: true, dust: 0.5, light: 0.86, lamp: 0.25, shake: 0.006, viewList: [{rest: [0.5, 1, 1.02], push: 0.06, slide: 0.02}, {rest: [0.54, 1, 1.4], push: 0.06, slide: 0.04}],
           tall: [{rest: [0.55, 1, 1.0], push: 0.03}, {rest: [0.55, 1, 1.12], push: 0.04}]},
  // two steps take 0.72 seconds in this clip and 1.28 in the next: ten steps and six steps, a foot lands on every beat. The lanes run on to the far end of the stadium
  front: {scene: "h3-front", play: {path: [[0, 0.667], [10, 4.29]]}, isTopHeld: true, dust: 0.5, light: 0.95, lamp: 0.25, shake: 0.006, viewList: [{rest: [0.5, 1, 1.02], push: 0.1}, {rest: [0.5, 1, 1.5], push: 0.1}],
          tall: [{rest: [0.5, 1, 1.0], push: 0.06}, {rest: [0.5, 1, 1.25], push: 0.07}]},
  behind: {scene: "h3-behind", play: {path: [[0, 0.54], [6, 4.375]]}, isTopHeld: true, dust: 0.5, light: 0.9, lamp: 0.25, shake: 0.006, viewList: [{rest: [0.5, 1, 1.02], push: 0.1}, {rest: [0.5, 1, 1.4], push: 0.1}],
           tall: [{rest: [0.52, 1, 1.0], push: 0.06}, {rest: [0.52, 1, 1.2], push: 0.07}]},
  // she waits on the line and stares; in the last beats before the drop she lifts her hips, ready to go. After second 3.7 the clip glows in wrong colours
  start: {scene: "h3-start", play: {path: [[0, 0.05], [11, 2.9], [14, 3.6]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.4, lamp: 0.45, viewList: [{rest: [0.5, 1, 1.02], push: 0.2}], tall: [{rest: [0.51, 1, 1.0], push: 0.1}]},
  ahead: {scene: "h3-ahead", play: {path: [[0, 0.29], [10, 3.92]]}, isTopHeld: true, dust: 0.5, lamp: 0.45, shake: 0.006, viewList: [{rest: [0.5, 1, 1.02], push: 0.14}, {rest: [0.5, 1, 1.3], push: 0.12}],
          tall: [{rest: [0.5, 1, 1.0], push: 0.08}, {rest: [0.5, 1, 1.15], push: 0.08}]},
  // she shouts while she runs: two steps take 0.708 seconds, a foot lands on every beat, and her mouth is wide open from the first one on
  roar: {scene: "h3-roar", play: {path: [[0, 1.708], [8, 4.5]]}, isTopHeld: true, dust: 0.6, shake: 0.01, lampFlash: 0.3, light: 0.9, lamp: 0.3, viewList: [{rest: [0.5, 1, 1.04], push: 0.1}, {rest: [0.5, 1, 1.5], push: 0.1}],
         tall: [{rest: [0.5, 1, 1.0], push: 0.06}, {rest: [0.5, 1, 1.3], push: 0.07}]},
  // it swings up to the one side in two beats and falls back in two
  bell: {scene: "h3-bell", play: {isSoft: true, path: [[0, 0.95], [2, 1.9], [4, 2.72]]}, dust: 0.4, lamp: 0.45, shake: 0.008, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.1}, {rest: [0.6, 0.5, 1.4], push: 0.08}], tall: [{rest: [0.6, 0.5, 1.0], push: 0.06}]},
  facealive: {scene: "h3-face", play: {path: [[0, 0], [1, 1.6]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.4, shake: 0.002, lamp: 0.45, viewList: [{rest: [0.51, 1, 1.04], push: 0.1}, {rest: [0.51, 1, 1.4], push: 0.1}],
              tall: [{rest: [0.5, 1, 1.0], push: 0.06}, {rest: [0.5, 1, 1.15], push: 0.06}]},
  // her brows sink and she stares; after second 2.8 letters stand on the shirt's lowest edge, so these views leave the lowest eighth of the clip out
  facerage: {scene: "h3-face", play: {path: [[0, 1.4], [1, 4.7]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.5, shake: 0.004, lamp: 0.45, viewList: [{rest: [0.51, 1, 1.16], push: 0.22}], tall: [{rest: [0.5, 1, 1.15], push: 0.1}]},
  // the ribbon flies off her in the clip's first second; `cheer` is the time after it, both fists going up and down
  tape: {scene: "h3-tape", play: {from: 0, speed: 0.9, surge: 0.4}, isTopHeld: true, dust: 0.9, shake: 0.008, light: 0.8, lamp: 0.2, lampFlash: 0.3, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}], tall: [{rest: [0.5, 1, 1.0], push: 0.05}]},
  cheer: {scene: "h3-tape", play: {from: 1.0, speed: 1.1, surge: 0.4}, isTopHeld: true, dust: 0.9, shake: 0.008, light: 0.8, lamp: 0.2, lampFlash: 0.3, viewList: [{rest: [0.5, 1, 1.12], push: 0.08}], tall: [{rest: [0.5, 1, 1.1], push: 0.06}]},
};

export async function buildRedtrack({renderer, song}) {
  const pictures = await loadPictures("redtrack", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("redtrack", SCENE_DICT), airColour: [1, 0.8, 0.95], edgeColour: [1, 0.82, 0.95]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its measured parts and its score. The song has 176 beats a minute, so four beats are 1.4 seconds
  const at = Object.fromEntries(Object.entries({explode: 4.46, band: 12.68, drop1: 17.46, heavy: 23.28, verse1: 34.4, fear: 39.8, closer1: 45.85, drop2: 50.63, run2: 66.9, verse2: 72.5, lion: 83.5, closer2: 94.74, drop3: 99.85, run3: 116.2,
    breath: 122.39, solo: 130.25, solo2: 141.2, ribbon: 154.4, over: 166.1, end: 171.24}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.explode, 6, ["sprint", "facealive", "front"]);
  fill(at.explode, at.band, 6, ["lanes", "front", "behind", "ahead/4"]);
  fill(at.band, at.drop1, 99, ["start"]);
  fill(at.drop1, at.heavy, 4, ["sprint", "lanes", "front", "ahead"]);
  fill(at.heavy, at.verse1, 6, ["behind", "lanes", "sprint", "hero", "ahead/4", "front"]);
  // "The bell is ringing, one lap to go", "They are ahead but I hear their fear"
  fill(at.verse1, at.fear, 8, ["bell", "facealive"]);
  fill(at.fear, at.closer1, 6, ["ahead/4", "sprint", "front"]);
  fill(at.closer1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.run2, 5, ["sprint", "front", "lanes", "ahead/4", "behind", "sprint", "hero"]);
  fill(at.run2, at.verse2, 4, ["behind", "lanes", "front", "ahead"]);
  // "The wind is a wall and I lean right in"
  fill(at.verse2, at.lion, 8, ["sprint", "facealive", "lanes", "behind"]);
  fill(at.lion, at.closer2, 6, ["ahead/4", "front", "hero", "sprint", "lanes"]);
  fill(at.closer2, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.run3, 5, ["front", "behind", "roar", "lanes", "ahead/4", "sprint", "hero"]);
  fill(at.run3, at.breath, 4, ["sprint", "lanes", "behind", "ahead"]);
  fill(at.breath, at.solo, 12, ["bell", "facealive"]);
  fill(at.solo, at.solo2, 4, ["sprint", "front", "lanes", "ahead", "roar", "behind", "front"]);
  fill(at.solo2, at.ribbon, 3, ["front", "sprint", "lanes", "hero", "behind", "front", "ahead/4", "lanes"]);
  fill(at.ribbon, at.over, 8, ["tape", "roar", "cheer", "lanes:0", "roar"]);
  fill(at.over, at.end, 99, ["lying"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: the floodlights blow out the picture, and from the ribbon on every lane burns to its end
  const blowList = [at.drop1, at.heavy, at.drop2, at.drop3, at.solo, at.solo2, at.ribbon];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const blow = Math.max(0, ...blowList.map((from) => (t >= from ? Math.exp(-(t - from) * 4.2) : 0)));
    const storm = Math.max(0.35 * near(t, at.verse2, at.lion), 0.55 * near(t, at.drop3, at.breath), 0.6 * near(t, at.solo, at.over));
    const burning = near(t, at.ribbon, at.over), quiet = t >= at.over ? 1 : 0;
    const waking = 0.5 + 0.5 * smooth(0, 0.5, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    film.show(t, now, cut, {storm, flash: blow * 0.7, dim: waking * ending, slow: quiet, full: t >= at.end ? 0.9 * (1 - clamp((t - at.end) / 1.6)) : burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
