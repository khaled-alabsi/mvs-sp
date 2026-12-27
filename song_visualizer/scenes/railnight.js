// A sport film of real looking photos and short moving scenes: an old man has missed the last train on purpose and runs home beside the railway at night.
// The lamps along the track are the equalizer: they are dark, and each pair burns while its own sound is loud, the deep ones near us, the high ones far off.
// The windows of the night train play the song too: they light up from below as high as each sound reaches. In the breakdown ("Did you miss it?" "No.
// I let it go") he looks back at us and then after the red tail lights, and in the last drop he races a train.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/railnight-pictures.js";
import {SCENE_DICT} from "../kit/railnight-scenes.js";
import {smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const TRACK = {place: "track-dark", lit: "track-lights", seats: [0, 1, 1], depth: [0.62, 0.03], horizon: 0.47, vanish: 0.5, dust: 0.25, fog: 0.2, lamp: 0.6};
const SHOT_DICT = {
  // the track whose lamps play the song
  track: {...TRACK, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.52, 1.03], push: 0.2}, {rest: [0.5, 0.5, 1.7], push: 0.25, roll: 0.03}, {rest: [0.4, 0.55, 1.3], push: 0.14, slide: 0.06, roll: -0.04}],
          tall: [{rest: [0.5, 0.5, 1.0], push: 0.16}, {rest: [0.5, 0.5, 1.35], push: 0.18, roll: 0.02}]},
  // the sleepers rush under us
  rush: {...TRACK, travel: "along", way: 0.9, poseList: [], bounce: 0, shake: 0.007, viewList: [{rest: [0.5, 0.46, 1.12], push: 0.16}, {rest: [0.5, 0.46, 1.5], push: 0.2, roll: -0.05}], tall: [{rest: [0.5, 0.48, 1.03], push: 0.12}, {rest: [0.5, 0.46, 1.3], push: 0.14, roll: -0.04}]},
  // the train that plays the song: each column of windows is a sound
  train: {place: "train-dark", lit: "train-lights", seats: [0.42, 0.88, 1], horizon: 0.1, vanish: 0.5, dust: 0.2, fog: 0.15, lamp: 0.6, poseList: [], bounce: 0, shake: 0.006,
          viewList: [{rest: [0.5, 0.6, 1.05], push: 0.06, slide: 0.12}, {rest: [0.42, 0.66, 1.5], push: 0.06, slide: 0.16, roll: 0.03}], tall: [{rest: [0.5, 0.6, 1.0], push: 0.05, slide: 0.16}, {rest: [0.4, 0.66, 1.25], push: 0.05, slide: 0.16, roll: 0.02}]},
  // the last picture: the empty track, every lamp burning, with the name between the rails
  floor: {...TRACK, poseList: [], bounce: 0, paintSpot: [1.5, 1.5, 0.76], tallPaintSpot: [1.6, 1.4, 0.76], paintGlow: 0.9, viewList: [{rest: [0.5, 0.48, 1.08], push: 0.05}], tall: [{rest: [0.5, 0.48, 1.0], push: 0.04}]},

  // the moving scenes from MiniMax H3; the seconds are read off the clips
  // he makes four long steps in 3.58 seconds: one on every second beat
  front: {scene: "h3-front", play: {path: [[0, 0.71], [8, 4.29]]}, isTopHeld: true, dust: 0.3, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.53, 1, 1.02], push: 0.12}, {rest: [0.53, 1, 1.45], push: 0.1}],
          tall: [{rest: [0.53, 1, 1.0], push: 0.07}, {rest: [0.53, 1, 1.25], push: 0.08}]},
  // on the bridge six steps take 4 seconds: one on every beat
  away: {scene: "h3-away", play: {path: [[0, 0.25], [6, 4.25]]}, isTopHeld: true, dust: 0.3, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 1, 1.02], push: 0.1}, {rest: [0.51, 1, 1.35], push: 0.08}],
         tall: [{rest: [0.51, 1, 1.0], push: 0.06}, {rest: [0.51, 1, 1.2], push: 0.06}]},
  // beside the train he makes three long steps in 4 seconds: one on every second beat
  side: {scene: "h3-side", play: {path: [[0, 0.1], [6, 4.14]]}, isTopHeld: true, dust: 0.3, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 1, 1.02], push: 0.07, slide: -0.02}, {rest: [0.54, 1, 1.4], push: 0.08, slide: -0.04}],
         tall: [{rest: [0.53, 1, 1.0], push: 0.04}, {rest: [0.54, 1, 1.15], push: 0.05}]},
  // the clip shows him open the coat from the chin down; played backwards he zips it up
  zip: {scene: "h3-zip", play: {path: [[0, 2.9], [0.8, 0.1], [1, 0.0]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.25, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.55, 1, 1.04], push: 0.1}], tall: [{rest: [0.55, 1, 1.02], push: 0.06}]},
  facealive: {scene: "h3-face", play: {path: [[0, 0], [1, 2.4]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.2, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.52, 1, 1.03], push: 0.1}, {rest: [0.52, 1, 1.35], push: 0.1}],
              tall: [{rest: [0.52, 1, 1.0], push: 0.06}, {rest: [0.52, 1, 1.2], push: 0.06}]},
  facerage: {scene: "h3-face", play: {path: [[0, 2.0], [1, 4.7]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.3, shake: 0.005, lamp: 0.4, viewList: [{rest: [0.52, 1, 1.05], push: 0.25}], tall: [{rest: [0.52, 1, 1.02], push: 0.12}]},
  // the long wait before "Did you miss it?": the whole clip, a little slower than life
  facewait: {scene: "h3-face", play: {path: [[0, 0], [1, 4.7]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.2, shake: 0.001, lamp: 0.4, viewList: [{rest: [0.52, 1, 1.03], push: 0.12}], tall: [{rest: [0.52, 1, 1.0], push: 0.07}]},
  // he looks at us, then after the train that is gone
  turn: {scene: "h3-turn", play: {path: [[0, 0.1], [0.45, 1.0], [1, 4.4]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.2, fog: 0, shake: 0.001, light: 1.25, lamp: 0.3, viewList: [{rest: [0.55, 1, 1.03], push: 0.1}], tall: [{rest: [0.58, 1, 1.0], push: 0.06}]},
  // he shouts while he runs: ten steps in 3.5 seconds, one on every beat
  roaring: {scene: "h3-roar", play: {path: [[0, 0.66], [10, 4.2]]}, isTopHeld: true, dust: 0.5, shake: 0.01, lampFlash: 0.5, lamp: 0.4, viewList: [{rest: [0.53, 1, 1.05], push: 0.12}, {rest: [0.53, 1, 1.45], push: 0.1}],
            tall: [{rest: [0.53, 1, 1.02], push: 0.06}, {rest: [0.53, 1, 1.25], push: 0.07}]},
};

export async function buildRailnight({renderer, song}) {
  const pictures = await loadPictures("railnight", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("railnight", SCENE_DICT), airColour: [1, 0.78, 0.5], edgeColour: [0.45, 0.4, 0.35]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its measured parts and its score. It has 144 beats a minute, so four beats are 1.7 seconds
  const at = Object.fromEntries(Object.entries({low1: 8.3, rise1: 14.5, drop1: 21.9, low2: 28.2, verse1: 34.8, coat: 41.4, low3: 48.0, rise2: 54.6, drop2: 61.2, low4: 70.8, bridge: 74.9, ask: 87.7, drop3: 101.0, low5: 110.5, drop4: 114.6,
    low6: 123.7, run1: 127.9, low7: 134.1, drop5: 147.3, low8: 154.0, drop6: 163.5, low9: 167.6, end: 177.1}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.low1, 4, ["track:0", "front", "train", "side"]);
  fill(at.low1, at.rise1, 8, ["facealive", "track"]);
  fill(at.rise1, at.drop1, 6, ["away", "rush", "front"]);
  fill(at.drop1, at.low2, 4, ["side", "train", "roaring", "front"]);
  fill(at.low2, at.verse1, 8, ["track", "facerage"]);
  // "Tail lights fade at the end of the track", then "Tie my laces, zip up my coat"
  fill(at.verse1, at.coat, 6, ["rush", "front", "track"]);
  fill(at.coat, at.low3, 8, ["zip", "facealive"]);
  fill(at.low3, at.rise2, 8, ["track:1", "facealive"]);
  fill(at.rise2, at.drop2, 8, ["away", "facerage"]);
  fill(at.drop2, at.low4, 4, ["front", "train", "side", "rush", "roaring"]);
  fill(at.low4, at.bridge, 99, ["facerage"]);
  // "Bridge goes by and the river is black"
  fill(at.bridge, at.ask, 5, ["away", "track", "away:1", "train", "front", "rush"]);
  // "Did you miss it?" "No" "I let it go"
  fill(at.ask, at.drop3, 16, ["facewait", "turn"]);
  fill(at.drop3, at.low5, 4, ["roaring", "side", "train", "front", "rush"]);
  fill(at.low5, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.low6, 4, ["side", "away", "train", "front", "roaring"]);
  fill(at.low6, at.run1, 99, ["facealive"]);
  fill(at.run1, at.low7, 4, ["front", "rush", "side", "train"]);
  fill(at.low7, at.drop5, 8, ["track", "facealive", "away", "facerage"]);
  fill(at.drop5, at.low8, 3, ["roaring", "side", "rush", "train", "front"]);
  fill(at.low8, at.drop6, 8, ["track", "facealive", "away"]);
  fill(at.drop6, at.low9, 3, ["side", "train", "roaring"]);
  fill(at.low9, at.end, 8, ["front", "track", "away"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: every lamp and every window burns, stays so for a second and is played by the song from then on
  const dropList = [0, at.drop1, at.drop2, at.drop3, at.drop4, at.run1, at.drop5, at.drop6];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const sinceDrop = Math.min(...dropList.map((from) => (t >= from ? t - from : 99)));
    const storm = Math.max(0.3 * near(t, at.drop3, at.low5), 0.35 * near(t, at.drop4, at.low6), 0.5 * near(t, at.drop5, at.low8), 0.5 * near(t, at.drop6, at.low9));
    const quiet = t >= at.ask && t < at.drop3 ? 1 : 0;
    const waking = 0.4 + 0.6 * smooth(0, 0.8, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    const burning = t >= at.end ? smooth(at.end, at.end + 0.6, t) : quiet ? 0 : 1 - smooth(1.2, 2.4, sinceDrop);
    film.show(t, now, cut, {storm, flash: Math.exp(-sinceDrop * 4.2) * 0.7, dim: waking * ending, slow: quiet, full: burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
