// A sport film of real looking photos and short moving scenes: a big strong swimmer of about forty-four is alone in an old swimming hall at night and swims one
// lane after the other. In "Not now! Not now!" she hangs at the edge, raises her head and goes on, and in the first morning light she stands in the water with both arms up.
// The round lamps are the equalizer, in two pictures: in rows on the floor of the pool, where each row is a sound of its own and its light runs towards us, and
// on the galleries of the hall, where the light climbs from the deep sounds in the middle.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/nightlanes-pictures.js";
import {SCENE_DICT} from "../kit/nightlanes-scenes.js";

// Where things lie, in shares of the picture, read off the finished pictures; the clips' seconds are guesses until the clips are here
const {lane: pool, rush, floor} = showLane({place: "pool-dark", lit: "pool-lights", seats: [0, 0.59, 1], isLanes: true, curtain: 0.22, horizon: 0.59, vanish: 0.5, dust: 0.3, fog: 0.12, lamp: 1.1},
                                           {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.5, 0.42, 1.5], push: 0.18, roll: 0.03}, {rest: [0.44, 0.45, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                                   tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.43, 1.3], push: 0.14, roll: 0.02}]}});
const {lane: hall} = showLane({place: "hall-dark", lit: "hall-lights", seats: [0.43, 0.76, 1], curtain: 0.3, horizon: 0.42, vanish: 0.5, dust: 0.2, fog: 0.12, lamp: 1.1},
                              {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.58, 1.45], push: 0.18, roll: 0.03}, {rest: [0.42, 0.55, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                      tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.57, 1.3], push: 0.14, roll: 0.02}]}});
// a swimmer lies low in the picture: the kit's close view looks at a runner's upper body and would cut her off at the lower edge
const LOW_VIEWS = {viewList: [{rest: [0.5, 0.48, 1.04], push: 0.06}, {rest: [0.5, 0.33, 1.4], push: 0.08, roll: 0.02}], tall: [{rest: [0.5, 0.5, 1], push: 0.05}, {rest: [0.5, 0.36, 1.2], push: 0.06, roll: 0.02}]};
const SHOT_DICT = {
  pool, hall, rush: {...rush, way: 0.9}, floor,
  // one stroke takes 2.5 seconds of the clip: her hands strike the water on a beat, two beats later she comes up, and in the loud parts one beat later
  swim: showFront("h3-swim", {play: {path: [[0, 0.0], [1, 0.67], [3, 2.1], [5, 3.17], [7, 4.6]], paces: [1, 2]}, ...LOW_VIEWS}),
  // from behind one stroke takes 1.4 seconds, and her hands strike the water on the same beats
  away: showAway("h3-away", {play: {path: [[0, 0.0], [1, 0.46], [3, 1.88], [5, 3.33], [7, 4.71]], paces: [1, 2]}, ...LOW_VIEWS}),
  // she glides towards us with her arms wide; from second 1.2 on her breath stands on her head like two ears, so a shot is three beats of what comes before
  under: showFront("h3-under", {shake: 0.003, dust: 0.5, play: {path: [[0, 0], [3, 1.2]], paces: [0.7, 1], isSoft: true}}),
  // she hangs at the edge and breathes, then she raises her head and pulls the goggles down
  hanging: showOnce("h3-wall", 0, 2.6, {shake: 0.001, fog: 0.2}),
  staring: showOnce("h3-wall", 2.8, 4.75, {shake: 0.002, fog: 0.2}),
  // she lifts her chin, then she lowers it and stares at us; letters show on her suit below 94% of the clip's height: every view keeps the upper 90%
  facealive: showFace("h3-face", {play: {path: [[0, 0.1], [1, 2.3]], isWhole: true, isSoft: true}, isTopHeld: true, viewList: [{rest: [0.5, 1, 1.11], push: 0.05}], tall: [{rest: [0.5, 1, 1.11], push: 0.03}]}),
  facerage: showStare("h3-face", {play: {path: [[0, 2.4], [1, 4.7]], isWhole: true, isSoft: true}, isTopHeld: true, viewList: [{rest: [0.5, 1, 1.11], push: 0.08}], tall: [{rest: [0.5, 1, 1.11], push: 0.05}]}),
  // she shouts with her arms out, her hands strike the water on a beat, and she comes up shouting two beats later;
  // from the middle of the clip on, a row of little flags with signs on them hangs in its upper sixth: every view keeps what is below
  roaring: showRoar("h3-roar", {play: {path: [[0, 0.0], [1, 0.71], [3, 1.75], [5, 2.87]], paces: [0.5, 1]}, viewList: [{rest: [0.5, 0.35, 1.25], push: 0.08}], tall: [{rest: [0.5, 0.35, 1.25], push: 0.05}]}),
  winning: showOnce("h3-top", 0, 4.7, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildNightlanes({renderer, song}) {
  const pictures = await loadPictures("nightlanes", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("nightlanes", SCENE_DICT), airColour: [0.5, 0.95, 1], edgeColour: [0.3, 0.46, 0.5]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 208 beats a minute, and the film counts 105 of them, so four beats are 2.3 seconds
  const at = findTurns(cutter, {full: 7.2, verse1: 15.0, now1: 33.46, chorus1: 42.69, verse2: 56.54, now2: 75.0, chorus2: 84.23, solo: 98.08, high: 116.54, monday: 125.77, go: 130.38, chorus3: 144.23, last: 151.15, again: 158.08, out: 167.31, end: 176.5});     // the band plays to the song's last second
  fill(0, at.full, 5, ["pool:0", "facealive", "hall:0"]);
  fill(at.full, at.verse1, 5, ["swim/3", "pool", "away/3", "hall"]);
  // "I wrote a note that said I'm through"
  fill(at.verse1, at.now1, 5, ["under/3", "pool", "swim/3", "hall:1", "facealive", "away/3", "rush/6", "swim/3"]);
  // "Not now! Not now! Can't you see?"
  fill(at.now1, at.chorus1, 5, ["hanging", "pool", "staring", "hall:0"]);
  fill(at.chorus1, at.verse2, 5, ["roaring", "hall", "swim/3", "rush", "away/3", "pool", "swim/3"]);
  // "I've said it now for eleven years"
  fill(at.verse2, at.now2, 5, ["facealive", "under/3", "away/3", "rush", "hall", "swim/3", "pool"]);
  fill(at.now2, at.chorus2, 5, ["hanging", "hall:0", "staring", "pool"]);
  fill(at.chorus2, at.solo, 5, ["roaring", "hall", "swim/3", "rush/6", "under/3", "away/3", "pool"]);
  // the guitar alone in front: the lamps play it
  fill(at.solo, at.high, 5, ["pool:0", "swim/3", "hall:0", "rush", "away/3", "under/3", "hall:1"]);
  fill(at.high, at.monday, 4, ["away/3", "pool:1", "swim/3", "hall:2", "under/3", "rush:1"]);
  // "Monday? No! Tuesday? No!", only drums and voice, and "Go!"
  fill(at.monday, at.go, 5, ["hanging", "facerage"]);
  fill(at.go, at.chorus3, 4, ["roaring", "hall:0", "swim/3", "rush", "pool", "away/3", "under/3", "hall"]);
  fill(at.chorus3, at.last, 3, ["swim:0", "hall", "away", "rush", "pool"]);
  fill(at.last, at.again, 3, ["roaring", "hall", "under", "pool"]);
  fill(at.again, at.out, 2, ["swim:0", "hall", "roaring", "rush", "away", "pool", "under", "hall"]);
  // the last lane is done
  fill(at.out, at.end, 99, ["swim/3", "hall/4", "winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.monday, at.go]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.go, at.chorus3, at.last, at.again],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.monday, 0.3], [at.chorus3, at.last, 0.4], [at.last, at.again, 0.5], [at.again, at.out, 0.6]]});
}
