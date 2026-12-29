// A sport film of real looking photos and short moving scenes: a tall thin man of about fifty with a big moustache climbs a ten metre diving tower with knocking
// knees and jumps all the same, again and again. In "One toe over, two toes over" he stands at the edge, at "Jump!" he is gone, and at the end he stands in the
// pool with both arms up. The lights are the equalizer, in two pictures: the lamps in the floor of the pool, seen from the tower, where the deep sounds burn in the
// middle, and the rows of lamps on the stone grandstand, where the light climbs from step to step.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {LAMP_DICT} from "../kit/tentower-lamps.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/tentower-pictures.js";
import {SCENE_DICT} from "../kit/tentower-scenes.js";

// Where things lie, in shares of the picture, read off the finished pictures; the clips' seconds are guesses until the clips are here. The name lies on the water
const {lane: pool, floor} = showLane({place: "pool-dark", lit: "pool-lights", lamps: LAMP_DICT["pool-lights"], fan: 0.82, seats: [0.05, 0.55, 1], horizon: 0.62, vanish: 0.5, dust: 0.15, fog: 0.05, lamp: 0.7},
                              {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.22}, {rest: [0.5, 0.5, 1.5], push: 0.26, roll: 0.04}, {rest: [0.44, 0.5, 1.25], push: 0.16, slide: 0.05, roll: -0.04}],
                                      tall: [{rest: [0.5, 0.5, 1], push: 0.18}, {rest: [0.5, 0.5, 1.3], push: 0.2, roll: 0.03}]},
                               floor: {viewList: [{rest: [0.5, 0.5, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.04}]}});
const {lane: stand} = showLane({place: "stand-dark", lit: "stand-lights", lamps: LAMP_DICT["stand-lights"], seats: [0.23, 0.6, 1], horizon: 0.35, vanish: 0.5, dust: 0.25, fog: 0.15, lamp: 0.7},
                               {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.36, 0.45, 1.45], push: 0.18, roll: 0.03}, {rest: [0.42, 0.45, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                       tall: [{rest: [0.3, 0.5, 1], push: 0.12}, {rest: [0.3, 0.45, 1.3], push: 0.14, roll: 0.02}]}});
const SHOT_DICT = {
  pool, stand, floor,
  // from behind, up the stairs: a foot is lifted highest on every beat, in the loud parts three on two beats
  climb: showAway("h3-rise", {play: {path: [[0, 0.54], [1, 1.27], [2, 1.96], [3, 2.58], [4, 3.25], [5, 3.96], [6, 4.62]], paces: [1, 1.5]}, isTopHeld: true, shake: 0.002,
                              viewList: [{rest: [0.5, 1, 1], push: 0.02}, {rest: [0.5, 1, 1.18], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  shaking: showOnce("h3-shake", 0, 2.4, {isTopHeld: true, shake: 0.001}),
  daring: showOnce("h3-shake", 2.7, 4.8, {isTopHeld: true, shake: 0.001}),
  // he swings his arms and is gone behind the edge
  jump: showOnce("h3-jump", 1.9, 4.1, {isTopHeld: true, isSoft: false}),
  // his arms fly up on one beat and down on the next
  fall: showRoar("h3-fall", {play: {path: [[0, 0.8], [1, 1.46], [2, 2.42], [3, 3.1], [4, 3.9], [5, 4.6]], paces: [1, 1.5]}}),
  // the water bursts up, and at the end his head comes out of it
  splash: showOnce("h3-splash", 0.9, 4.1, {isSoft: false, shake: 0.008}),
  // he stands at the edge, and the camera flies from his face to his side; later in the clip the handrail before him falls into loose pieces
  circle: showOnce("h3-circle", 0.1, 2.25, {isTopHeld: true, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  winning: showOnce("h3-top", 0, 4.7, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildTentower({renderer, song}) {
  const pictures = await loadPictures("tentower", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("tentower", SCENE_DICT), airColour: [0.6, 0.85, 1], edgeColour: [0.42, 0.48, 0.52]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 194 beats a minute, and the film counts 97 of them, so four beats are 2.5 seconds
  const at = findTurns(cutter, {full: 4.95, band: 9.9, verse1: 21.03, count1: 30.93, chorus1: 35.88, riff: 55.67, verse2: 60.62, count2: 70.52, chorus2: 75.46, solo: 95.26, high: 105.15, toe: 117.53, leap: 126.19,
                               chorus3: 132.37, last: 152.16, out: 168.25, end: 175.7});
  // a diving board that wobbles and hums
  fill(0, at.full, 99, ["pool:0"]);
  fill(at.full, at.band, 4, ["climb/3", "stand/99"]);
  fill(at.band, at.verse1, 4, ["climb:1/3", "pool:1", "facealive", "stand:1", "climb:0"]);
  // "Ten metres up and the pool looks small", then "There's nothing under my two cold feet!"
  fill(at.verse1, at.count1, 5, ["pool:0", "shaking", "facealive", "stand"]);
  // "Three! Two! Are you sure? Three! Two! Not at all!"
  fill(at.count1, at.chorus1, 4, ["facerage", "jump"]);
  fill(at.chorus1, at.riff, 4, ["fall/3", "splash", "pool/5", "climb/3", "stand/5", "jump", "fall:1/3", "splash/5"]);
  fill(at.riff, at.verse2, 4, ["stand:0/5", "climb/3"]);
  // "I asked the brave how they feel inside, they said, my dear, we are terrified"
  fill(at.verse2, at.count2, 5, ["facealive", "pool:1", "circle"]);
  fill(at.count2, at.chorus2, 4, ["daring", "jump"]);
  fill(at.chorus2, at.solo, 4, ["fall/3", "splash", "stand/5", "climb/3", "pool/5", "jump", "fall:1/3", "splash/5"]);
  // the guitar alone in front: the lamps play it
  fill(at.solo, at.high, 4, ["stand:0", "climb/3", "pool:0/5", "stand:1"]);
  fill(at.high, at.toe, 3, ["jump", "fall", "splash", "pool:1", "climb:1", "stand:2", "fall:1"]);
  // "One toe over, two toes over, close your eyes, open your eyes", only a guitar and the voice, and "Jump!"
  fill(at.toe, at.leap, 5, ["circle", "shaking", "facerage"]);
  fill(at.leap, at.chorus3, 4, ["jump", "fall/3", "splash/99"]);
  fill(at.chorus3, at.last, 3, ["stand:2", "pool", "climb", "stand", "jump", "fall", "splash", "pool:1"]);
  fill(at.last, at.out, 3, ["pool", "jump", "fall", "splash", "stand", "climb:1"]);
  // he has done it
  fill(at.out, at.end, 99, ["splash/4", "winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.toe, at.leap]], dropList: [at.band, at.chorus1, at.chorus2, at.high, at.leap, at.chorus3, at.last],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.toe, 0.3], [at.chorus3, at.last, 0.4], [at.last, at.out, 0.5]]});
}
