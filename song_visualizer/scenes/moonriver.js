// A sport film of real looking photos and short moving scenes: a tall strong woman trains and rows alone at night on a black river in the fog.
// Two rows of glass lamps on the water are the equalizer: each pair is a sound, the deep ones near us, the high ones far off. Every stroke lies on the beat.
// In the breakdown ("What does she owe you?" "One morning, with my name on it") she sits still in the path of the moon. At the end the first sun rises.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/moonriver-pictures.js";
import {SCENE_DICT} from "../kit/moonriver-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "river-dark", lit: "river-lights", seats: [0, 1, 1], depth: [0.65, 0.03], horizon: 0.48, vanish: 0.5, dust: 0.1, fog: 0.4, lamp: 0.6});
// a stroke of the clips takes about two seconds, four beats 1.85: so the oars pull on every fourth beat, and more slowly where the song is quiet
const STROKE = {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]};
const SHOT_DICT = {
  river: lane, rush: {...rush, way: 0.6}, floor,
  // she sits still in her boat, and the camera flies from her face round to her back until the whole river is seen
  far: showOnce("h3-far", 0.1, 4.7, {isTopHeld: true, shake: 0, fog: 0.35, dust: 0.1, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  row: showFront("h3-row", {play: STROKE, dust: 0.2, fog: 0.15}),
  reach: showOnce("h3-reach", 0.1, 3.4, {play: {path: [[0, 0.1], [1, 0.7], [4, 3.4]], isWhole: true}, dust: 0.25, shake: 0.007, lamp: 0.4}),
  blade: showOnce("h3-blade", 0, 4.6, {play: STROKE, dust: 0.3, shake: 0.006, lamp: 0.5, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.06}, {rest: [0.5, 0.48, 1.3], push: 0.06, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  hands: showOnce("h3-hands", 0, 4.6, {play: STROKE, dust: 0.3, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.06}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  backrow: showAway("h3-back-row", {play: STROKE, dust: 0.2, fog: 0.15}),
  siderow: showOnce("h3-side-row", 0, 4.6, {play: STROKE, dust: 0.1, fog: 0.2, shake: 0.003, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]}),
  above: showOnce("h3-above", 0, 4.6, {play: STROKE, dust: 0, fog: 0.2, shake: 0.002, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.08}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}]}),
  oars: showFront("h3-oars", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.8, 1]}, isTopHeld: true, fog: 0.3}),
  wade: showOnce("h3-wade", 0.1, 4.7, {fog: 0.4, dust: 0.1, shake: 0.002}),
  splash: showOnce("h3-splash", 0, 4.6, {dust: 0.1, shake: 0.002}),
  bucket: showOnce("h3-bucket", 0, 4.6, {isTopHeld: true, dust: 0.1, shake: 0.002}),
  rope: showFront("h3-rope", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.8, 1]}, fog: 0.2}),
  pullup: showFront("h3-pull-up", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, isTopHeld: true, shake: 0.003}),
  pushup: showFront("h3-push-up", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.7, 1]}, shake: 0.003}),
  // three steps a second in the clips
  jettyrun: showFront("h3-jetty-run", {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.8, 1.1]}, dust: 0.3, fog: 0.2}),
  siderun: showOnce("h3-side-run", 0, 4.6, {play: {path: [[0, 0.1], [9, 4.6]], paces: [0.8, 1.1]}, dust: 0.3, fog: 0.2, shake: 0.006, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]}),
  facealive: showFace("h3-face", {fog: 0.15}),
  facerage: showStare("h3-face", {fog: 0.15}),
  roaring: showRoar("h3-roar", {play: STROKE}),
  sun: showOnce("h3-morning", 0, 4.6, {shake: 0, dust: 0.1, fog: 0.2, lamp: 0.2}),
};

export async function buildMoonriver({renderer, song}) {
  const pictures = await loadPictures("moonriver", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("moonriver", SCENE_DICT), airColour: [0.85, 0.9, 1], edgeColour: [0.46, 0.46, 0.46]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 130 beats a minute, so four beats are 1.85 seconds
  const at = findTurns(cutter, {drop1: 11.08, gap1: 22.15, verse1: 25.85, gap2: 36.92, drop2: 40.62, gap3: 51.69, drop3: 55.38, gap4: 66.46, verse2: 70.15, ask: 86.77, wake: 92.31, drop4: 99.69, gap5: 110.77, drop5: 114.46, low: 125.54, rise: 136.62, drop6: 144.0, gap6: 155.08,
    drop7: 158.77, sun: 169.85, end: 175.38});
  fill(0, at.drop1, 8, ["far", "oars", "splash"]);
  fill(at.drop1, at.gap1, 4, ["row/6", "river", "hands", "roaring/6", "river"]);
  fill(at.gap1, at.verse1, 99, ["facerage"]);
  // "Black flat water and one thin boat", "Fog on my shoulders in place of a coat", "Blade goes in and the river gives"
  fill(at.verse1, at.gap2, 4, ["siderow/6", "wade/8", "blade/6", "river"]);
  fill(at.gap2, at.drop2, 99, ["pushup"]);
  fill(at.drop2, at.gap3, 4, ["reach", "river", "backrow/6", "roaring/6", "river"]);
  fill(at.gap3, at.drop3, 99, ["facerage"]);
  // "Hands like leather and back like wire", "Water is cold but the arms are fire"
  fill(at.drop3, at.gap4, 4, ["hands", "river", "rope/6", "pullup/6", "river"]);
  fill(at.gap4, at.verse2, 99, ["bucket"]);
  fill(at.verse2, at.ask, 4, ["jettyrun/6", "river", "row/6", "above/6", "river", "siderun/6", "blade"]);
  // "What does she owe you?" "One morning" "With my name on it"
  fill(at.ask, at.wake, 99, ["far"]);
  fill(at.wake, at.drop4, 8, ["facealive", "wade"]);
  fill(at.drop4, at.gap5, 4, ["reach", "river", "roaring/6", "backrow/6", "river"]);
  fill(at.gap5, at.drop5, 99, ["pushup"]);
  fill(at.drop5, at.low, 4, ["row/6", "river", "siderow/6", "hands", "river"]);
  fill(at.low, at.rise, 8, ["oars", "above", "rope"]);
  fill(at.rise, at.drop6, 8, ["bucket", "splash"]);
  fill(at.drop6, at.gap6, 4, ["blade", "river", "pullup/6", "jettyrun/6", "river"]);
  fill(at.gap6, at.drop7, 99, ["pushup"]);
  fill(at.drop7, at.sun, 4, ["reach", "rush", "siderow/6", "siderun/6", "river"]);
  fill(at.sun, at.end, 99, ["sun"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ask, at.drop4], [at.sun, at.end]], dropList: [at.drop1, at.verse1, at.drop2, at.drop3, at.verse2, at.drop4, at.drop5, at.drop6, at.drop7],
                    stormList: [[at.drop4, at.gap5, 0.3], [at.drop5, at.low, 0.2], [at.drop7, at.sun, 0.2]]});
}
