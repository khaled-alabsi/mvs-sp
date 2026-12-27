// A sport film of real looking photos and short moving scenes: an enormous strongman trains at night in an old foundry. He swings a sledgehammer onto a tire, he lifts, he lets it crash.
// A wall of furnace mouths is the equalizer: each column is a sound, and its fires burn from below as high as it is loud. Down the long aisle each pair of
// furnaces is a sound too, the deep ones near us. When the kick is gone he grips the bar and it does not move ("Load it, load it, load it, more"); on the drop
// it comes up. In the breakdown ("Pull. Hold. Rise.") he kneels behind the bar and raises his head.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/anvilhall-pictures.js";
import {SCENE_DICT} from "../kit/anvilhall-scenes.js";
import {smooth} from "../kit/song.js";

// Where things lie, in shares of the picture, 0,0 its lower left corner, measured on the two places: six furnaces on each side run to one point
const AISLE = {place: "aisle-dark", lit: "aisle-lights", seats: [0, 1, 1], depth: [0.85, 0.2], horizon: 0.36, vanish: 0.51, dust: 0.4, fog: 0.25, lamp: 0.6};
const SHOT_DICT = {
  // the wall that plays the song
  wall: {place: "wall-dark", lit: "wall-lights", seats: [0.22, 0.78, 1], horizon: 0.1, vanish: 0.5, dust: 0.5, fog: 0.2, lamp: 0.6, poseList: [], bounce: 0, shake: 0.006,
         viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.38, 0.58, 1.5], push: 0.1, slide: 0.12, roll: 0.03}, {rest: [0.62, 0.45, 1.35], push: 0.12, slide: -0.1, roll: -0.04}],
         tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}, {rest: [0.4, 0.55, 1.2], push: 0.08, slide: 0.14, roll: 0.03}]},
  // the aisle whose furnaces play it, and the same aisle rushing under us
  aisle: {...AISLE, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.2}, {rest: [0.5, 0.45, 1.6], push: 0.22, roll: 0.03}],
          // a tall frame in the middle would show the empty floor only: it looks down one row of furnaces, once the left one, once the right one
          tall: [{rest: [0.21, 0.5, 1.0], push: 0.08}, {rest: [0.79, 0.5, 1.0], push: 0.08}]},
  rush: {...AISLE, travel: "along", way: 0.8, poseList: [], bounce: 0, shake: 0.008, viewList: [{rest: [0.5, 0.44, 1.12], push: 0.16}, {rest: [0.5, 0.44, 1.5], push: 0.2, roll: -0.05}], tall: [{rest: [0.79, 0.48, 1.03], push: 0.08}, {rest: [0.21, 0.48, 1.03], push: 0.08}]},
  // the last picture: the empty aisle, every furnace burning, with the name on the black floor
  floor: {...AISLE, poseList: [], bounce: 0, paintSpot: [2.0, 2.3, 1.4], tallPaintSpot: [2.15, 1.4, 1.05], paintGlow: 0.9, viewList: [{rest: [0.5, 0.44, 1.1], push: 0.05}], tall: [{rest: [0.5, 0.47, 1.0], push: 0.04}]},
  // his portrait, filmed, so that it never stands still like a photo
  hero: {scene: "h3-face", play: {path: [[0, 0.4], [1, 4.2]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.4, fog: 0.15, shake: 0.003, lamp: 0.5,
         viewList: [{rest: [0.51, 1, 1.02], push: 0.1}, {rest: [0.51, 1, 1.4], push: 0.1}], tall: [{rest: [0.51, 1, 1.02], push: 0.07}, {rest: [0.51, 1, 1.2], push: 0.08}]},
  // he stands small between the furnaces, seen from behind
  away: {place: "away", horizon: 0.42, vanish: 0.5, poseList: [], bounce: 0, shake: 0.003, dust: 0.4, fog: 0.25, lamp: 0.7,
         viewList: [{rest: [0.5, 0.5, 1.02], push: 0.18}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}]},

  // the moving scenes, their seconds measured on each clip
  // the hammer hangs behind his shoulder and hits the tire on the second beat, then he raises it for the next blow, four beats a swing
  forge: {scene: "h3-tire", play: {path: [[0, 0.4], [1, 0.81], [1.5, 1.15], [4, 3.23]], paces: [0.5, 1]}, isTopHeld: true, dust: 0.7, lamp: 0.5, shake: 0.009, lampFlash: 0.5, viewList: [{rest: [0.5, 1, 1.02], push: 0.06}, {rest: [0.48, 1, 1.1], push: 0.04}],
          tall: [{rest: [0.485, 1, 1.0], push: 0.03}, {rest: [0.48, 1, 1.05], push: 0.03}]},
  // the clip shows the bar go down with control: backwards it is the lift, up on the first two beats and down on the next two
  pull: {scene: "h3-pull", tallScene: "h3-pull-tall", play: {path: [[0, 4.1], [2, 0.4], [2.6, 0.2], [4, 4.1]], paces: [0.5, 1]}, tallPlay: {path: [[0, 4.6], [2, 0.8], [2.6, 0.4], [4, 4.6]], paces: [0.5, 1]}, isTopHeld: true, dust: 0.5, lamp: 0.4, shake: 0.007,
         viewList: [{rest: [0.5, 1, 1.02], push: 0.05}, {rest: [0.5, 1, 1.12], push: 0.05}], tall: [{rest: [0.5, 1, 1.0], push: 0.03}]},
  // he holds it at the top, then opens his hands: the wheels hit the floor on the second beat
  drop: {scene: "h3-drop", play: {path: [[0, 0.3], [2, 1.25], [4, 2.6]], isWhole: true}, isTopHeld: true, dust: 0.8, lamp: 0.5, shake: 0.012, lampFlash: 0.6, viewList: [{rest: [0.5, 1, 1.02], push: 0.06}, {rest: [0.5, 1, 1.1], push: 0.05}],
         tall: [{rest: [0.5, 1, 1.0], push: 0.03}, {rest: [0.5, 1, 1.05], push: 0.03}]},
  // his fingers open over the bar and close round it until the knuckles go white
  hands: {scene: "h3-hands", play: {path: [[0, 1.0], [1, 3.4]], isWhole: true, isSoft: true}, dust: 0.4, lamp: 0.4, shake: 0.004, viewList: [{rest: [0.5, 0.5, 1.04], push: 0.2}, {rest: [0.36, 0.5, 1.5], push: 0.12, roll: 0.02}],
          tall: [{rest: [0.22, 0.5, 1.0], push: 0.04}, {rest: [0.78, 0.5, 1.0], push: 0.04}]},
  facealive: {scene: "h3-face", play: {path: [[0, 0], [1, 0.9]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.3, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.51, 1, 1.04], push: 0.1}, {rest: [0.51, 1, 1.4], push: 0.1}],
              tall: [{rest: [0.51, 1, 1.02], push: 0.06}, {rest: [0.51, 1, 1.2], push: 0.06}]},
  // he lowers his forehead and stares while we come closer
  facerage: {scene: "h3-face", play: {path: [[0, 0.6], [1, 4.2]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.4, shake: 0.005, lamp: 0.4, viewList: [{rest: [0.51, 1, 1.06], push: 0.25}], tall: [{rest: [0.51, 1, 1.02], push: 0.12}]},
  // the bar hangs in his hands, his mouth opens on the first beat and he shouts until the cut
  roaring: {scene: "h3-roar", play: {path: [[0, 0.5], [0.2, 1.0], [1, 3.8]], isWhole: true}, isTopHeld: true, dust: 0.8, shake: 0.011, lampFlash: 0.6, lamp: 0.4, viewList: [{rest: [0.5, 1, 1.04], push: 0.12}, {rest: [0.5, 1, 1.6], push: 0.12}],
            tall: [{rest: [0.5, 1, 1.02], push: 0.06}, {rest: [0.5, 1, 1.35], push: 0.08}]},
  // he kneels and breathes; then he raises his head and looks at us
  kneeling: {scene: "h3-rise", play: {path: [[0, 0], [1, 2.1]], isWhole: true, isSoft: true}, dust: 0.3, fog: 0.2, shake: 0.001, lamp: 0.3, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.12}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.07}]},
  rising: {scene: "h3-rise", play: {path: [[0, 2.1], [0.6, 3.4], [1, 4.6]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.4, fog: 0.2, shake: 0.002, lamp: 0.3, viewList: [{rest: [0.5, 1, 1.25], push: 0.2}], tall: [{rest: [0.5, 1, 1.1], push: 0.12}]},
};

export async function buildAnvilhall({renderer, song}) {
  const pictures = await loadPictures("anvilhall", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("anvilhall", SCENE_DICT), airColour: [1, 0.55, 0.2], edgeColour: [1, 0.5, 0.2]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its loudness bar by bar. It has 140 beats a minute, so four beats are 1.7 seconds. Before each drop the kick is gone for some bars
  const at = Object.fromEntries(Object.entries({kick: 3.43, rise1: 12.0, still1: 14.6, drop1: 17.14, verse: 29.14, rise2: 46.29, still2: 48.86, drop2: 51.43, chorus: 65.14, solo: 78.86, down: 92.57, hold: 96.0, drop3: 99.43, run: 113.14, last: 126.86,
    grip: 138.86, drop4: 140.57, storm: 157.71, end: 174.86}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.kick, 99, ["wall:0"]);
  fill(at.kick, at.rise1, 4, ["forge:0", "wall", "hands", "forge", "aisle"]);
  // "Load it, load it, load it, more"
  fill(at.rise1, at.still1, 99, ["hands:0"]);
  fill(at.still1, at.drop1, 99, ["facerage"]);
  fill(at.drop1, at.verse, 4, ["pull:0", "wall", "roaring", "rush", "drop", "forge", "pull"]);
  fill(at.verse, at.rise2, 5, ["aisle", "facealive", "forge", "wall", "away", "pull", "hands", "rush"]);
  fill(at.rise2, at.still2, 99, ["facealive"]);
  fill(at.still2, at.drop2, 99, ["hands:1"]);
  // "Iron, hear my prayer"
  fill(at.drop2, at.chorus, 4, ["drop", "wall", "pull", "roaring", "forge", "rush", "pull", "aisle"]);
  fill(at.chorus, at.solo, 4, ["forge", "wall", "pull", "hero", "rush", "drop", "wall", "pull"]);
  // the guitar alone in front: the two equalizers and the hammer
  fill(at.solo, at.down, 4, ["wall:1", "forge", "rush", "wall:2", "roaring", "aisle", "forge", "pull"]);
  // "Pull. Hold. Rise."
  fill(at.down, at.hold, 99, ["kneeling"]);
  fill(at.hold, at.drop3, 99, ["rising"]);
  fill(at.drop3, at.run, 4, ["pull:0", "roaring", "wall", "drop", "rush", "forge", "pull", "wall"]);
  fill(at.run, at.last, 4, ["aisle", "pull", "forge", "wall", "hero", "drop", "rush", "pull"]);
  fill(at.last, at.grip, 5, ["away", "forge", "facerage", "wall", "pull", "hands"]);
  fill(at.grip, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.storm, 3, ["roaring", "wall", "pull/4", "forge/4", "rush", "drop/4", "wall", "pull/4"]);
  fill(at.storm, at.end, 3, ["roaring", "forge/4", "rush", "pull/4", "wall", "drop/4", "hero", "forge/4", "wall"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: every fire burns, stays so for a second and is played by the song from then on
  const dropList = [at.kick, at.drop1, at.drop2, at.chorus, at.drop3, at.drop4, at.storm];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const sinceDrop = Math.min(...dropList.map((from) => (t >= from ? t - from : 99)));
    const storm = Math.max(0.3 * near(t, at.drop3, at.run), 0.4 * near(t, at.drop4, at.storm), 0.55 * near(t, at.storm, at.end));
    const quiet = t >= at.down && t < at.drop3 ? 1 : 0;
    const waking = 0.4 + 0.6 * smooth(0, 0.8, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    const burning = t >= at.end ? smooth(at.end, at.end + 0.6, t) : quiet ? 0 : 1 - smooth(1.2, 2.4, sinceDrop);
    film.show(t, now, cut, {storm, flash: Math.exp(-sinceDrop * 4.2) * 0.7, dim: waking * ending, slow: quiet, full: burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
