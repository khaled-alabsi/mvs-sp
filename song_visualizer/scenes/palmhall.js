// A sport film of real looking photos and short moving scenes: a short round man of about thirty with a yellow sweatband trains alone at night in an old glass
// palm house. He looks around, sees that nobody is watching, and dances as badly as he likes. In "Do it bad, do it loud" he wobbles on one leg and stands, and in
// the first sunlight he has both arms up. The lights are the equalizer, in two pictures: the arches of lamps over the long aisle, where the deep sounds burn near
// us and the high ones far off, and the rings of lamps in the glass dome above him, where the deep sounds burn in the middle.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/palmhall-pictures.js";
import {SCENE_DICT} from "../kit/palmhall-scenes.js";

// Where things lie, in shares of the picture, read off the finished pictures; the clips' seconds are guesses until the clips are here
const {lane: aisle, rush, floor} = showLane({place: "aisle-dark", lit: "aisle-lights", seats: [0, 1, 1], depth: [0.55, 0.03], horizon: 0.27, vanish: 0.5, dust: 0.3, fog: 0.12, lamp: 0.6});
const {lane: dome} = showLane({place: "roof-dark", lit: "roof-lights", seats: [0.34, 0.88, 1], curtain: 0.3, horizon: 0.5, vanish: 0.5, dust: 0.2, fog: 0.05, lamp: 0.7},
                              {lane: {viewList: [{rest: [0.5, 0.5, 1.05], push: 0.2, roll: 0.04}, {rest: [0.5, 0.5, 1.5], push: 0.24, roll: -0.05}, {rest: [0.45, 0.5, 1.25], push: 0.16, slide: 0.04, roll: 0.05}],
                                      tall: [{rest: [0.5, 0.5, 1], push: 0.16}, {rest: [0.5, 0.5, 1.3], push: 0.2, roll: 0.04}]}});
const SHOT_DICT = {
  aisle, dome, rush: {...rush, way: 0.8}, floor,
  run: showFront("h3-run"),
  away: showAway("h3-away"),
  dance: showFront("h3-dance"),
  // he tips to one side, tips to the other and stands
  wobbling: showOnce("h3-wobble", 0, 2.6, {isTopHeld: true, isSoft: false}),
  standing: showOnce("h3-wobble", 2.6, 4.7, {isTopHeld: true, isSoft: false}),
  // he sits and breathes, then he pushes himself up
  sitting: showOnce("h3-rest", 0, 1.9, {shake: 0.001, fog: 0.15}),
  rising: showOnce("h3-rest", 1.9, 4.7, {shake: 0.003, fog: 0.15}),
  // his run gets slow, and the camera flies all the way round him
  circle: showOnce("h3-circle", 0.1, 3.7, {isTopHeld: true, isSoft: false, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-shout"),
  winning: showOnce("h3-top", 0, 4.7, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildPalmhall({renderer, song}) {
  const pictures = await loadPictures("palmhall", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("palmhall", SCENE_DICT), airColour: [0.85, 1, 0.75], edgeColour: [0.42, 0.48, 0.44]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 190 beats a minute, and the film counts 95 of them, so four beats are 2.5 seconds
  const at = findTurns(cutter, {full: 6.32, verse1: 21.47, lala1: 41.68, chorus1: 51.79, verse2: 72.0, lala2: 92.21, chorus2: 102.32, solo: 122.53, high: 131.37, bad: 142.74, again: 149.05,
                               chorus3: 155.37, last: 165.47, out: 171.79, end: 176.84});
  // a spray can that is shaken, then one hiss
  fill(0, at.full, 99, ["aisle:0"]);
  fill(at.full, at.verse1, 4, ["run", "dome", "aisle", "away", "facealive", "rush"]);
  // "First day here and I hold it wrong", then "I look around and there's no one there!"
  fill(at.verse1, at.lala1, 5, ["sitting", "aisle", "wobbling", "dome:1", "facealive", "run", "away"]);
  // "La la! Who cares? Not me!"
  fill(at.lala1, at.chorus1, 5, ["facerage", "dance", "dome", "standing"]);
  fill(at.chorus1, at.verse2, 4, ["dance:1", "aisle", "roaring", "rush", "run", "dome", "dance", "away"]);
  // "The big strong guy with the big strong arms is scared of me and my crooked charm"
  fill(at.verse2, at.lala2, 5, ["facealive", "aisle:1", "away", "circle/6", "wobbling", "dome", "run"]);
  fill(at.lala2, at.chorus2, 5, ["facerage", "dance", "aisle", "standing"]);
  fill(at.chorus2, at.solo, 4, ["roaring", "dome", "dance:1", "rush", "run", "aisle", "dance", "dome:1"]);
  // the guitar alone in front: the lamps play it
  fill(at.solo, at.high, 4, ["aisle:0", "away", "dome:0", "dance"]);
  fill(at.high, at.bad, 3, ["rush:1", "run", "dome:2", "dance:1", "aisle:1", "away"]);
  // "Do it bad, do it loud, do it bad, do it proud", only drums and voice, and "Again!"
  fill(at.bad, at.again, 5, ["wobbling", "standing"]);
  fill(at.again, at.chorus3, 5, ["rising", "dance"]);
  fill(at.chorus3, at.last, 3, ["roaring", "dome", "run", "rush", "dance:1", "aisle"]);
  fill(at.last, at.out, 2, ["dome", "dance", "away", "rush", "roaring", "aisle"]);
  // he has done it
  fill(at.out, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.bad, at.again]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.again, at.chorus3, at.last],
                    stormList: [[at.chorus2, at.solo, 0.2], [at.high, at.bad, 0.25], [at.chorus3, at.last, 0.35], [at.last, at.out, 0.45]]});
}
