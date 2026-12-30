// A sport film of real looking photos and short moving scenes: a sturdy steel worker takes off his gloves after ten hours and trains in the empty hall.
// The long upright lamps on the pillars of the hall are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// In the breakdown ("Aren't you tired?" "They got the tired one" "This one's me") the hall is dark and his gloves lie on the bench. At the end the gate is open.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showPhoto, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/rollerhall-pictures.js";
import {SCENE_DICT} from "../kit/rollerhall-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "hall-dark", lit: "hall-lights", seats: [0, 1, 1], depth: [0.75, 0.03], horizon: 0.42, vanish: 0.5, dust: 0.5, fog: 0.15, lamp: 0.6});
const RUN = {path: [[0, 0.1], [10, 4.6]], paces: [0.8, 1]}, REPEAT = {path: [[0, 0.1], [10, 4.6]], paces: [0.7, 1]};
// a swing of the clip takes about one and a half seconds, four beats 1.67: played a little slower, the iron ball is up on every fourth beat
const SWING = {path: [[0, 0.1], [12, 4.6]], paces: [0.7, 1]}, WHOLE = {viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]};
const SHOT_DICT = {
  hall: lane, rush, floor,
  gloves: showPhoto("gloves", {shake: 0.001, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.18}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}]}),
  gloveoff: showOnce("h3-glove-off", 0.1, 4.6, {shake: 0.002, dust: 0.4}),
  boots: showOnce("h3-boots", 0.1, 4.6, {shake: 0.002, dust: 0.4}),
  swing: {scene: "h3-swing", play: SWING, dust: 0.5, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}, {rest: [0.5, 0.52, 1.12], push: 0.05, roll: 0.02}], tall: [{rest: [0.5, 0.5, 1], push: 0.04}]},
  // the clip lowers the iron ball: backwards he presses it over his head
  press: showOnce("h3-press", 3.6, 0.1, {dust: 0.5, lamp: 0.4, shake: 0.005}),
  // filmed from the highest point down: backwards he stands up on the first two beats, and goes down again on the next two
  squat: showOnce("h3-squat", 3.6, 0.2, {play: {path: [[0, 3.6], [1.6, 0.4], [2.1, 0.2], [4, 3.6]], isWhole: true}, dust: 0.5, lamp: 0.4, shake: 0.006, ...WHOLE}),
  cart: showFront("h3-cart", {play: RUN, dust: 0.6, shake: 0.01}),
  hallrun: showFront("h3-hall-run", {play: RUN, dust: 0.4}),
  hallaway: showAway("h3-hall-away", {play: RUN, dust: 0.4}),
  barrel: showFront("h3-barrel", {play: RUN, isTopHeld: true, dust: 0.5}),
  chain: showOnce("h3-chain", 0, 4.6, {play: RUN, dust: 0.6, shake: 0.006, ...WHOLE}),
  // filmed in slow motion: he lands on the block and stands up
  jump: showOnce("h3-jump", 0, 3.0, {isSoft: false, dust: 0.6, lampFlash: 0.3, shake: 0.006, ...WHOLE}),
  pullup: showFront("h3-pull-up", {play: REPEAT, isTopHeld: true, shake: 0.003}),
  pushup: showFront("h3-push-up", {play: REPEAT, shake: 0.003}),
  punch: showFront("h3-punch", {play: REPEAT, dust: 0.5, shake: 0.008}),
  drink: showOnce("h3-drink", 0, 4.6, {isTopHeld: true, dust: 0.2, shake: 0.002}),
  wipe: showOnce("h3-gloves", 0, 4.4),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar", {play: SWING}),
  gate: showOnce("h3-gate", 0, 4.6, {dust: 0.5}),
};

export async function buildRollerhall({renderer, song}) {
  const pictures = await loadPictures("rollerhall", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("rollerhall", SCENE_DICT), airColour: [1, 0.95, 0.86], edgeColour: [0.5, 0.49, 0.45]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 144 beats a minute, so four beats are 1.67 seconds
  const at = findTurns(cutter, {rise: 6.67, drop1: 15.0, gap1: 26.67, drop2: 28.33, verse1: 38.33, drop3: 55.0, gap2: 66.67, drop4: 68.33, gap3: 78.33, ask: 83.33, drop5: 95.0, verse2: 105.0, drop6: 120.0, sun: 141.67, gap4: 150.0, drop7: 153.33, end: 175.0});
  fill(0, at.rise, 8, ["gloves", "gloveoff"]);
  fill(at.rise, at.drop1, 8, ["boots", "wipe/12"]);
  fill(at.drop1, at.gap1, 4, ["swing/8", "hall", "roaring/6", "hallrun/6", "hall"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.verse1, 4, ["cart/6", "hall", "barrel/6", "rush", "press"]);
  // "Ten hours of boxes, ten hours of steel", "Hands that are open and hands that can't feel", "I change my shoes in the diesel and dust"
  fill(at.verse1, at.drop3, 8, ["barrel", "gloveoff", "hallaway", "boots", "hall:1"]);
  fill(at.drop3, at.gap2, 4, ["hallrun/6", "hall", "squat", "jump/6", "rush", "punch"]);
  fill(at.gap2, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.gap3, 4, ["roaring/6", "hall", "swing/6", "hall", "pullup"]);
  fill(at.gap3, at.ask, 6, ["pushup", "drink"]);
  // "Aren't you tired?" "They got the tired one" "This one's me"
  fill(at.ask, at.drop5, 8, ["gloves", "facealive", "hall:1/4", "wipe"]);
  fill(at.drop5, at.verse2, 4, ["chain/6", "hall", "cart/6", "rush", "press"]);
  // "Boss got my back and my hours and my name", "This little hour he never can claim"
  fill(at.verse2, at.drop6, 8, ["chain", "pushup", "hall/4", "punch", "drink"]);
  fill(at.drop6, at.sun, 4, ["swing/6", "hall", "hallaway/6", "jump/6", "rush", "squat", "pullup/6", "hall", "barrel/6", "hallrun/6"]);
  // "Sun coming up on the factory wall", "I'm the first thing it sees at all"
  fill(at.sun, at.gap4, 8, ["gate/12", "wipe"]);
  fill(at.gap4, at.drop7, 99, ["drink"]);
  fill(at.drop7, at.end, 4, ["roaring/6", "hall", "cart/6", "rush", "press/6", "hall", "chain/6", "punch/6", "hall", "hallaway/6"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.rise], [at.ask, at.drop5], [at.sun, at.gap4]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7],
                    stormList: [[at.drop5, at.verse2, 0.2], [at.drop6, at.sun, 0.25], [at.drop7, at.end, 0.35]]});
}
