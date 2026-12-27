// A sport film of real looking photos and short moving scenes: a woman with red hair fights two heavy ropes in a dark concrete hall, cut on the beat.
// The light is the equalizer: in the tunnel one frame of light stands behind the other, the deep sounds near us, and each turns from white to red while its own
// sound is loud; in the hall the red climbs up the tubes on the walls. In the breakdown she sits on the floor and breathes ("Alive, alive"), then she runs.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/heartropes-pictures.js";
import {SCENE_DICT} from "../kit/heartropes-scenes.js";
import {smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const TUNNEL = {place: "tunnel-dark", lit: "tunnel-lights", seats: [0, 1, 1], depth: [0.42, 0.04, 1.41], horizon: 0.47, vanish: 0.503, dust: 0.25, fog: 0.1, lamp: 0.6};
const HALL = {place: "hall-place", lit: "hall-lights", seats: [0.36, 0.84, 1], horizon: 0.468, vanish: 0.502, dust: 0.25, fog: 0.08, lamp: 0.5};
const SHOT_DICT = {
  // the frames of light that play the song
  tunnel: {...TUNNEL, poseList: [], bounce: 0, viewList: [{rest: [0.503, 0.48, 1.05], push: 0.3}, {rest: [0.503, 0.47, 1.8], push: 0.4, roll: 0.05}, {rest: [0.46, 0.46, 1.3], push: 0.2, slide: 0.05, roll: -0.05}],
           tall: [{rest: [0.503, 0.49, 1.0], push: 0.2}, {rest: [0.503, 0.47, 1.4], push: 0.3, roll: 0.03}, {rest: [0.47, 0.47, 1.15], push: 0.16, slide: 0.03, roll: -0.04}]},
  hall: {...HALL, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.16}, {rest: [0.24, 0.54, 1.6], push: 0.12, slide: 0.07, roll: 0.03}, {rest: [0.77, 0.54, 1.6], push: 0.12, slide: -0.07, roll: -0.03}],
         tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}, {rest: [0.18, 0.52, 1.1], push: 0.1, slide: 0.05, roll: 0.02}, {rest: [0.83, 0.52, 1.1], push: 0.1, slide: -0.05, roll: -0.02}]},
  // the last picture: the empty hall with the name between the ropes
  floor: {...HALL, poseList: [], bounce: 0, paintSpot: [1.32, 0.8, 0.72], tallPaintSpot: [1.32, 0.8, 0.72], viewList: [{rest: [0.502, 0.45, 1.12], push: 0.05}], tall: [{rest: [0.502, 0.48, 1.0], push: 0.04}]},
  hero: {place: "skin-hero", horizon: 0.5, vanish: 0.5, poseList: [], bounce: 0, shake: 0.004, dust: 0.25, lamp: 0.6,
         viewList: [{rest: [0.5, 0.5, 1.05], push: 0.12}, {rest: [0.5, 0.66, 1.45], push: 0.1, roll: 0.03}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.64, 1.3], push: 0.08, roll: 0.03}]},

  // the moving scenes; the seconds are read off the clips
  // both arms' whole swing lasts 2.08 seconds and fills four beats
  ropes: {scene: "h3-ropes", play: {path: [[0, 0.87], [4, 2.95]]}, isTopHeld: true, dust: 0.4, lamp: 0.4, shake: 0.006, viewList: [{rest: [0.5, 1, 1.02], push: 0.1}, {rest: [0.5, 1, 1.45], push: 0.1}],
          tall: [{rest: [0.5, 1, 1.0], push: 0.06}, {rest: [0.5, 1, 1.2], push: 0.07}]},
  // from second 1.7 on the far arm pulls every 0.42 seconds, once on each beat
  side: {scene: "h3-side", play: {path: [[0, 1.7], [6, 4.2]]}, isTopHeld: true, dust: 0.5, lamp: 0.4, shake: 0.006, viewList: [{rest: [0.5, 1, 1.02], push: 0.1}, {rest: [0.4, 1, 1.4], push: 0.1}],
         tall: [{rest: [0.38, 1, 1.0], push: 0.06}, {rest: [0.36, 1, 1.15], push: 0.07}]},
  sprint: {scene: "h3-sprint", play: {from: 0, speed: 1, surge: 0}, isTopHeld: true, dust: 0.4, lamp: 0.4, shake: 0.006, viewList: [{rest: [0.5, 1, 1.02], push: 0.12}, {rest: [0.5, 1, 1.5], push: 0.12}],
           tall: [{rest: [0.5, 1, 1.0], push: 0.07}, {rest: [0.5, 1, 1.25], push: 0.08}]},
  facealive: {scene: "h3-face", play: {path: [[0, 0], [1, 0.9]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.2, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.54, 1, 1.04], push: 0.1}, {rest: [0.57, 1, 1.4], push: 0.1}],
              tall: [{rest: [0.58, 1, 1.0], push: 0.06}, {rest: [0.58, 1, 1.15], push: 0.06}]},
  facerage: {scene: "h3-face", play: {path: [[0, 2.6], [1, 4.75]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.3, shake: 0.004, lamp: 0.4, viewList: [{rest: [0.55, 1, 1.06], push: 0.25}], tall: [{rest: [0.58, 1, 1.0], push: 0.12}]},
  // "Alive, alive": she sits by the wall, closes her eyes and breathes; then she opens them and closes both fists
  rest: {scene: "h3-rest", play: {path: [[0, 0], [1, 2.9]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.2, shake: 0.001, lamp: 0.3, viewList: [{rest: [0.5, 1, 1.02], push: 0.12}], tall: [{rest: [0.62, 1, 1.0], push: 0.07}]},
  wake: {scene: "h3-rest", play: {path: [[0, 2.9], [1, 4.75]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.2, shake: 0.002, lamp: 0.3, viewList: [{rest: [0.6, 1, 1.25], push: 0.2}], tall: [{rest: [0.6, 1, 1.0], push: 0.12}]},
  roaring: {scene: "h3-roar", play: {from: 0, speed: 0.9, surge: 0.5}, isTopHeld: true, dust: 0.6, shake: 0.007, lampFlash: 0.5, lamp: 0.4, viewList: [{rest: [0.5, 1, 1.04], push: 0.12}, {rest: [0.52, 1, 1.4], push: 0.1}],
            tall: [{rest: [0.51, 1, 1.0], push: 0.06}, {rest: [0.51, 1, 1.15], push: 0.07}]},
};

export async function buildHeartropes({renderer, song}) {
  const pictures = await loadPictures("heartropes", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("heartropes", SCENE_DICT), airColour: [1, 0.72, 0.68], edgeColour: [0.42, 0.34, 0.36]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its measured parts. It has 154 beats a minute, so four beats are 1.6 seconds
  const at = Object.fromEntries(Object.entries({second: 12.78, low1: 27.19, climb1: 33.04, drop1: 40.44, drop2: 53.3, let_: 62.26, hush: 71.98, alive: 77.45, wake: 86.0, back: 90.31, low2: 103.94, climb2: 109.02, hold: 121.3, drop3: 127.71,
    drop4: 140.57, drop5: 153.43, over: 164.0, end: 174.47}).map(([name, t]) => [name, findBeat(t)]));
  // the kick is there from the first second
  fill(0, at.second, 4, ["ropes", "tunnel", "side", "sprint", "hall"]);
  fill(at.second, at.low1, 4, ["roaring", "tunnel", "sprint", "ropes", "facealive", "side"]);
  fill(at.low1, at.climb1, 8, ["hero", "tunnel"]);
  fill(at.climb1, at.drop1, 8, ["ropes", "facerage"]);
  fill(at.drop1, at.drop2, 4, ["roaring", "tunnel", "side", "ropes", "hall", "sprint"]);
  fill(at.drop2, at.let_, 4, ["ropes", "tunnel", "sprint", "side"]);
  // "Let it go"
  fill(at.let_, at.hush, 8, ["facealive", "hall", "hero"]);
  // "Alive, alive"
  fill(at.hush, at.alive, 99, ["tunnel:0"]);
  fill(at.alive, at.wake, 99, ["rest"]);
  fill(at.wake, at.back, 99, ["wake"]);
  fill(at.back, at.low2, 4, ["sprint", "hall", "ropes", "side", "tunnel", "facealive"]);
  fill(at.low2, at.climb2, 8, ["hero", "hall"]);
  fill(at.climb2, at.hold, 4, ["sprint", "tunnel", "ropes", "side", "hall"]);
  fill(at.hold, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.drop4, 4, ["roaring", "tunnel", "ropes", "sprint", "side", "hall"]);
  fill(at.drop4, at.drop5, 3, ["side", "tunnel", "ropes", "roaring", "sprint", "hall"]);
  fill(at.drop5, at.over, 3, ["ropes", "tunnel", "sprint", "side", "roaring", "hall"]);
  fill(at.over, at.end, 2, ["ropes", "sprint", "tunnel", "side", "roaring", "hall"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: the light blows out the picture, and all lamps burn red for a second
  const blowList = [0, at.second, at.drop1, at.drop2, at.back, at.drop3, at.drop4, at.drop5, at.over];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const sinceBlow = Math.min(...blowList.map((from) => (t >= from ? t - from : 99)));
    const storm = Math.max(0.3 * near(t, at.drop1, at.drop2), 0.35 * near(t, at.drop2, at.let_), 0.35 * near(t, at.drop3, at.drop4), 0.45 * near(t, at.drop4, at.drop5), 0.55 * near(t, at.drop5, at.end));
    const quiet = t >= at.hush && t < at.back ? 1 : 0;
    const waking = 0.5 + 0.5 * smooth(0, 0.5, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    const red = t >= at.end ? 1 - smooth(at.end + 1.5, at.end + 3, t) : quiet ? 0 : 1 - smooth(0.8, 1.8, sinceBlow);
    film.show(t, now, cut, {storm, flash: Math.exp(-sinceBlow * 4.2) * 0.65, dim: waking * ending, slow: quiet, full: red, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
