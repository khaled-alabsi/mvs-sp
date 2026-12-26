// A sport film of real looking photos and short moving scenes: a tall strong woman rows alone at night on a black river in the fog.
// Two rows of glass lamps on the water are the equalizer: each pair is a sound, the deep ones near us, the high ones far off. Every stroke lies on the beat.
// In the breakdown ("What does she owe you?" "One morning, with my name on it") she sits still in the path of the moon. At the end the first sun rises.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/moonriver-pictures.js";
import {SCENE_DICT} from "../kit/moonriver-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "river-dark", lit: "river-lights", seats: [0, 1, 1], depth: [0.65, 0.03], horizon: 0.48, vanish: 0.5, dust: 0.1, fog: 0.4, lamp: 0.6});
const SHOT_DICT = {
  river: lane, rush: {...rush, way: 0.6}, floor,
  hero: showPhoto("hero", {fog: 0.3}),
  far: showPhoto("far", {shake: 0, fog: 0.35, dust: 0.1, viewList: [{rest: [0.5, 0.5, 1.0], push: 0.25}], tall: [{rest: [0.5, 0.5, 1], push: 0.16}]}),
  // a stroke of the clip takes about two seconds, four beats 1.85: the clip runs a little faster, so the oars pull on every fourth beat
  row: showFront("h3-row", {play: {from: 0.1, speed: 1.08, surge: 0}, dust: 0.2, fog: 0.15}),
  reach: showOnce("h3-reach", 0.1, 3.4, {play: {path: [[0, 0.1], [1, 0.7], [4, 3.4]], isWhole: true}, dust: 0.25, shake: 0.007, lamp: 0.4}),
  blade: showOnce("h3-blade", 0, 4.6, {play: {from: 0.1, speed: 1.08, surge: 0}, dust: 0.3, shake: 0.006, lamp: 0.5, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.06}, {rest: [0.5, 0.48, 1.3], push: 0.06, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  facealive: showFace("h3-face", {fog: 0.15}),
  facerage: showStare("h3-face", {fog: 0.15}),
  roaring: showRoar("h3-roar"),
  sun: showOnce("h3-morning", 0, 4.6, {shake: 0, dust: 0.1, fog: 0.2, lamp: 0.2}),
  sunstill: showPhoto("morning", {shake: 0, dust: 0.1, fog: 0.2, lamp: 0.2, viewList: [{rest: [0.5, 0.52, 1.02], push: 0.1}], tall: [{rest: [0.5, 0.52, 1.0], push: 0.07}]}),
};

export async function buildMoonriver({renderer, song}) {
  const pictures = await loadPictures("moonriver", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("moonriver", SCENE_DICT), airColour: [0.85, 0.9, 1], edgeColour: [0.46, 0.46, 0.46]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 130 beats a minute, so four beats are 1.85 seconds
  const at = findTurns(cutter, {drop1: 11.08, gap1: 22.15, verse1: 25.85, gap2: 36.92, drop2: 40.62, gap3: 51.69, drop3: 55.38, gap4: 66.46, verse2: 70.15, ask: 86.77, wake: 92.31, drop4: 99.69, gap5: 110.77, drop5: 114.46, low: 125.54, rise: 136.62, drop6: 144.0, gap6: 155.08,
    drop7: 158.77, sun: 169.85, end: 175.38});
  fill(0, at.drop1, 8, ["far", "river:0", "facealive"]);
  fill(at.drop1, at.gap1, 4, ["reach", "river", "row/8", "blade", "roaring"]);
  fill(at.gap1, at.verse1, 99, ["facerage"]);
  // "Black flat water and one thin boat"
  fill(at.verse1, at.gap2, 4, ["row/8", "river", "blade", "hero", "rush"]);
  fill(at.gap2, at.drop2, 99, ["facealive"]);
  fill(at.drop2, at.gap3, 4, ["reach", "river", "row/8", "roaring", "blade"]);
  fill(at.gap3, at.drop3, 99, ["facerage"]);
  // "Water is cold but the arms are fire"
  fill(at.drop3, at.gap4, 4, ["blade", "river", "reach", "row/8", "river"]);
  fill(at.gap4, at.verse2, 99, ["hero"]);
  fill(at.verse2, at.ask, 4, ["row/8", "river", "blade", "rush", "roaring", "reach", "river", "blade"]);
  // "What does she owe you?" "One morning" "With my name on it"
  fill(at.ask, at.wake, 99, ["far"]);
  fill(at.wake, at.drop4, 8, ["facealive", "facerage"]);
  fill(at.drop4, at.gap5, 4, ["reach", "river", "roaring", "row/8", "blade"]);
  fill(at.gap5, at.drop5, 99, ["facerage"]);
  fill(at.drop5, at.low, 4, ["row/8", "river", "reach", "blade", "river"]);
  fill(at.low, at.rise, 8, ["far", "river", "facealive"]);
  fill(at.rise, at.drop6, 8, ["blade", "facerage"]);
  fill(at.drop6, at.gap6, 4, ["reach", "river", "row/8", "roaring", "river"]);
  fill(at.gap6, at.drop7, 99, ["hero"]);
  fill(at.drop7, at.sun, 4, ["row/8", "river", "reach", "roaring", "river"]);
  fill(at.sun, at.end, 99, ["sun"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop4], [at.sun, at.end]], dropList: [at.drop1, at.verse1, at.drop2, at.drop3, at.verse2, at.drop4, at.drop5, at.drop6, at.drop7],
                    stormList: [[at.drop4, at.gap5, 0.3], [at.drop5, at.low, 0.2], [at.drop7, at.sun, 0.2]]});
}
