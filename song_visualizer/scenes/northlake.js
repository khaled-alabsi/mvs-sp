// A sport film of real looking photos and short moving scenes: a man runs alone at night over a frozen lake that is black as glass.
// The northern lights are the equalizer: the sky is dark, and each part of it burns green and violet from the hills upwards as high as its own sound is loud.
// On every drop the whole sky lights up at once, and his fist splits the ice.
// In the breakdown ("Aren't you cold?" "I was. Then I started") he stands small under the dark sky, and the camera flies from his back to his face.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/northlake-pictures.js";
import {SCENE_DICT} from "../kit/northlake-scenes.js";
import {smooth} from "../kit/song.js";

// Where things lie, in shares of the picture, 0,0 its lower left corner
const LAKE = {place: "lake-dark", lit: "lake-lights", seats: [0.47, 1, 1], curtain: 0.3,horizon: 0.455, vanish: 0.5, dust: 0.3, fog: 0.2, lamp: 0.4};
const SHOT_DICT = {
  // the sky that plays the song
  lake: {...LAKE, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.52, 1.03], push: 0.14}, {rest: [0.4, 0.64, 1.35], push: 0.1, slide: 0.1, roll: 0.03}, {rest: [0.6, 0.6, 1.25], push: 0.1, slide: -0.1, roll: -0.03}],
         tall: [{rest: [0.5, 0.5, 1.0], push: 0.1}, {rest: [0.4, 0.56, 1.15], push: 0.08, slide: 0.14, roll: 0.02}]},
  // the ice rushes under us
  rush: {...LAKE, travel: "along", way: 0.9, poseList: [], bounce: 0, shake: 0.007, viewList: [{rest: [0.5, 0.46, 1.1], push: 0.16}, {rest: [0.5, 0.42, 1.35], push: 0.18, roll: -0.05}], tall: [{rest: [0.5, 0.48, 1.03], push: 0.12}, {rest: [0.5, 0.46, 1.2], push: 0.12, roll: -0.04}]},
  // the last picture: the empty lake under a burning sky, with the name on the black ice
  floor: {...LAKE, poseList: [], bounce: 0, paintSpot: [2.0, 2.3, 1.5], tallPaintSpot: [2.15, 1.4, 1.05], paintGlow: 0.9, viewList: [{rest: [0.5, 0.46, 1.08], push: 0.05}], tall: [{rest: [0.5, 0.48, 1.0], push: 0.04}]},
  // his run gets slow, and the camera flies from his face round to his back
  circle: {scene: "h3-round", play: {path: [[0, 0.1], [1, 4.7]], isWhole: true}, isTopHeld: true, light: 0.9, dust: 0.15, lamp: 0, shake: 0.001, viewList: [{rest: [0.5, 1, 1.0], push: 0.02}], tall: [{rest: [0.5, 1, 1.0], push: 0.0}]},
  // he stands and waits, and the camera flies from his back to his face: the clip was filmed the other way round and plays backwards
  stand: {scene: "h3-wait", play: {path: [[0, 4.7], [1, 0.1]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.25, fog: 0.15, lamp: 0.4, shake: 0.001, viewList: [{rest: [0.5, 1, 1.0], push: 0.04}], tall: [{rest: [0.5, 1, 1.0], push: 0.03}]},

  // the moving scenes from MiniMax H3; the seconds are read off the clips
  // six steps, from one footfall to the same one again, two thirds of a second each: a foot lands on every beat, on every second one where the song is quiet
  front: {scene: "h3-front", play: {path: [[0, 0.083], [6, 4.083]], paces: [0.5, 1]}, isTopHeld: true, light: 0.86, dust: 0.4, lamp: 0, shake: 0.007, viewList: [{rest: [0.5, 1, 1.02], push: 0.05}, {rest: [0.5, 1, 1.45], push: 0.08}],
          tall: [{rest: [0.5, 1, 1.0], push: 0.05}, {rest: [0.5, 1, 1.25], push: 0.07}]},
  // four steps
  away: {scene: "h3-away", play: {path: [[0, 0.5], [4, 4.0]], paces: [0.5, 1]}, isTopHeld: true, light: 0.86, dust: 0.4, lamp: 0, shake: 0.007, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}, {rest: [0.5, 1, 1.35], push: 0.06}],
         tall: [{rest: [0.5, 1, 1.0], push: 0.07}, {rest: [0.5, 1, 1.2], push: 0.05}]},
  // "Breathe in ice, breathe out fire": he breathes in on the first beat, the glowing breath rolls out until the cut
  breath: {scene: "h3-breath", play: {path: [[0, 0.3], [1, 1.4], [4, 4.2]], isWhole: true, isSoft: true}, dust: 0.3, shake: 0.003, lamp: 0.6, lampFlash: 0.3, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.1}, {rest: [0.46, 0.56, 1.08], push: 0.05}],
           tall: [{rest: [0.36, 0.5, 1.0], push: 0.06, slide: 0.12}, {rest: [0.45, 0.5, 1.05], push: 0.06, slide: 0.12}]},
  // the breath drifts away, he lowers his forehead and the sky behind him moves
  facealive: {scene: "h3-face", play: {path: [[0, 2.2], [1, 4.7]], isWhole: true, isSoft: true}, dust: 0.25, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.5, 0.52, 1.04], push: 0.1}, {rest: [0.5, 0.6, 1.4], push: 0.1, roll: -0.02}],
              tall: [{rest: [0.5, 0.52, 1.02], push: 0.06}, {rest: [0.5, 0.58, 1.2], push: 0.06, roll: -0.02}]},
  facerage: {scene: "h3-face", play: {path: [[0, 0.9], [1, 3.6]], isWhole: true, isSoft: true}, dust: 0.3, shake: 0.005, lamp: 0.4, viewList: [{rest: [0.5, 0.54, 1.06], push: 0.25}], tall: [{rest: [0.5, 0.54, 1.02], push: 0.12}]},
  // he shouts while he runs at us: eight steps, half a second each
  roaring: {scene: "h3-shout", play: {path: [[0, 0.54], [8, 4.54]], paces: [0.5, 1]}, isTopHeld: true, light: 0.9, dust: 0.6, shake: 0.01, lampFlash: 0.2, lamp: 0, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}, {rest: [0.5, 1, 1.3], push: 0.08}],
            tall: [{rest: [0.5, 1, 1.0], push: 0.05}, {rest: [0.5, 1, 1.15], push: 0.05}]},
  // he lifts his fist and strikes on the second beat: the cracks run out to all sides
  crack: {scene: "h3-crack", play: {path: [[0, 0.75], [1, 1.75], [4, 3.6]], isWhole: true}, isTopHeld: true, light: 0.9, dust: 0.7, shake: 0.012, lampFlash: 0.2, lamp: 0.1, viewList: [{rest: [0.5, 1, 1.0], push: 0.03}, {rest: [0.47, 1, 1.08], push: 0.03}],
          tall: [{rest: [0.5, 1, 1.0], push: 0.03}, {rest: [0.48, 1, 1.0], push: 0.05}]},
};

export async function buildNorthlake({renderer, song}) {
  const pictures = await loadPictures("northlake", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("northlake", SCENE_DICT), glow: 0.26, glowFrom: 0.92, airColour: [0.7, 0.95, 0.85], edgeColour: [0.35, 0.5, 0.45]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its loudness bar by bar. It has 140 beats a minute, so four beats are 1.7 seconds
  const at = Object.fromEntries(Object.entries({voice: 6.86, drop1: 13.71, verse1: 39.43, drop2: 54.86, verse2: 68.57, kick: 75.43, drop3: 84.0, ask: 97.71, wake: 104.57, drop4: 111.43, turn1: 123.43, gap1: 135.43, drop5: 137.14, gap2: 149.14,
    drop6: 150.86, gap3: 162.86, drop7: 164.57, end: 174.86}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.voice, 8, ["lake:0", "stand"]);
  // "Breathe in ice, breathe out fire"
  fill(at.voice, at.drop1, 8, ["breath", "facerage"]);
  fill(at.drop1, at.verse1, 4, ["front:0", "lake", "away", "rush", "crack", "front", "lake", "roaring", "lake", "away", "rush", "breath"]);
  // "Minus eleven, the lake is glass"
  fill(at.verse1, at.drop2, 6, ["rush", "facealive", "away/4", "breath", "lake", "facealive"]);
  fill(at.drop2, at.verse2, 4, ["crack", "lake", "front", "roaring", "rush", "away", "lake", "front"]);
  // "Summer runners are home in bed", then "One set of footprints out in the snow"
  fill(at.verse2, at.kick, 8, ["circle", "facealive"]);
  fill(at.kick, at.drop3, 5, ["away/4", "lake", "front", "facerage"]);
  fill(at.drop3, at.ask, 4, ["roaring", "lake", "front", "crack", "away", "rush", "lake", "breath"]);
  // "Aren't you cold?" "I was" "Then I started"
  fill(at.ask, at.wake, 99, ["stand"]);
  fill(at.wake, at.drop4, 8, ["breath", "facerage"]);
  fill(at.drop4, at.turn1, 4, ["front:0", "lake", "crack", "rush", "roaring", "away", "lake"]);
  fill(at.turn1, at.gap1, 4, ["front", "circle/8", "lake", "rush", "away", "roaring"]);
  fill(at.gap1, at.drop5, 99, ["facerage"]);
  fill(at.drop5, at.gap2, 3, ["crack/4", "lake", "front", "roaring", "rush", "away", "lake"]);
  fill(at.gap2, at.drop6, 99, ["breath"]);
  fill(at.drop6, at.gap3, 3, ["roaring", "lake", "front", "crack/4", "rush", "away", "lake"]);
  fill(at.gap3, at.drop7, 99, ["facerage"]);
  fill(at.drop7, at.end, 3, ["front", "lake", "roaring", "rush", "away", "crack/4"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: the whole sky burns, stays so for a second and is played by the song from then on
  const dropList = [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const sinceDrop = Math.min(...dropList.map((from) => (t >= from ? t - from : 99)));
    const storm = Math.max(0.3 * near(t, at.drop4, at.turn1), 0.35 * near(t, at.drop5, at.gap2), 0.45 * near(t, at.drop6, at.gap3), 0.5 * near(t, at.drop7, at.end));
    const quiet = t >= at.ask && t < at.wake ? 1 : 0;
    const waking = 0.4 + 0.6 * smooth(0, 0.8, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    const burning = t >= at.end ? smooth(at.end, at.end + 0.6, t) : quiet ? 0 : 1 - smooth(1.2, 2.4, sinceDrop);
    film.show(t, now, cut, {storm, flash: Math.exp(-sinceDrop * 5) * 0.35, dim: waking * ending, slow: quiet, full: burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
