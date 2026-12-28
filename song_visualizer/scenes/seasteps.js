// A sport film of real looking photos and short moving scenes: a big heavy woman of about sixty-two marches in loud red boots from house to house down the street
// of a fishing village, a little farther each day. In "Stomp! Stomp!" she bends over, breathes and goes on, and at sunrise she stands at the sea with both arms up.
// The lights are the equalizer, in two pictures: the lamps over the house doors, where the deep sounds burn near us and the high ones far off, and the glowing
// buoys on the bay, where the light climbs from the deep sounds in the middle.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showOnce, showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/seasteps-pictures.js";
import {SCENE_DICT} from "../kit/seasteps-scenes.js";

// Where things lie, in shares of the picture, read off the finished pictures; the clips' seconds are guesses until the clips are here
const {lane: street, rush} = showLane({place: "lane-dark", lit: "lane-lights", seats: [0, 1, 1], depth: [0.8, 0.03], horizon: 0.42, vanish: 0.5, dust: 0.3, fog: 0.15, lamp: 0.6});
const {lane: sea, floor} = showLane({place: "sea-dark", lit: "sea-lights", seats: [0.12, 0.7, 1], curtain: 0.3, horizon: 0.6, vanish: 0.5, dust: 0.25, fog: 0.25, lamp: 0.7},
                                    {lane: {viewList: [{rest: [0.5, 0.5, 1.03], push: 0.14}, {rest: [0.5, 0.55, 1.45], push: 0.18, roll: 0.03}, {rest: [0.42, 0.5, 1.25], push: 0.12, slide: 0.06, roll: -0.03}],
                                            tall: [{rest: [0.5, 0.5, 1], push: 0.12}, {rest: [0.5, 0.52, 1.3], push: 0.14, roll: 0.02}]},
                                     floor: {paintGlow: 0.35, paintSpot: [1.3, 1.2, 0.9], viewList: [{rest: [0.5, 0.5, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.5, 1], push: 0.04}]}});
const SHOT_DICT = {
  street, sea, rush: {...rush, way: 0.7}, floor,
  // a boot lands on every beat; in the loud parts three steps fall on two beats, since a march at twice its speed looks like an old silent film
  walk: showFront("h3-walk", {play: {path: [[0, 0.5], [1, 1.25], [2, 1.92], [3, 2.5], [4, 3.17], [5, 3.83], [6, 4.42]], paces: [1, 1.5]}, isTopHeld: true,      // her hair comes near the upper edge as she walks
                                viewList: [{rest: [0.5, 1, 1.01], push: 0.03}, {rest: [0.5, 1, 1.3], push: 0.04}], tall: [{rest: [0.5, 1, 1], push: 0.03}, {rest: [0.5, 1, 1.15], push: 0.04}]}),
  away: showAway("h3-away", {play: {path: [[0, 0.42], [1, 1.04], [2, 1.67], [3, 2.33], [4, 3.0], [5, 3.63], [6, 4.29]], paces: [1, 1.5]}}),
  // a boot stomps on every second beat, and in the loud parts on every beat
  boots: showFront("h3-boots", {shake: 0.01, play: {path: [[0, 0.6], [2, 1.92], [4, 3.33], [6, 4.75]], paces: [1, 2]}}),
  // she hangs over her knees and breathes, then she pushes herself up
  bent: showOnce("h3-rest", 0, 2.4, {shake: 0.001, fog: 0.15}),
  rising: showOnce("h3-rest", 2.4, 4.75, {shake: 0.003, fog: 0.15}),
  // she breathes in, then she lowers her forehead and stares at us; every view keeps the upper 85% of the clip, a fold shows on her shirt below
  facealive: showFace("h3-face", {play: {path: [[0, 0.1], [1, 2.3]], isWhole: true, isSoft: true}, isTopHeld: true, viewList: [{rest: [0.5, 1, 1.18], push: 0.05}], tall: [{rest: [0.5, 1, 1.18], push: 0.03}]}),
  facerage: showStare("h3-face", {play: {path: [[0, 2.4], [1, 4.7]], isWhole: true, isSoft: true}, isTopHeld: true, viewList: [{rest: [0.5, 1, 1.18], push: 0.08}], tall: [{rest: [0.5, 1, 1.18], push: 0.05}]}),
  // she marches while she shouts: a fist is up on every beat, and in the loud parts on every half beat too
  roaring: showRoar("h3-shout", {play: {path: [[0, 1.21], [1, 1.58], [2, 1.96], [3, 2.33], [4, 2.75], [5, 3.21], [6, 3.58], [7, 3.96], [8, 4.33]], paces: [1, 2]}}),
  winning: showOnce("h3-top", 0, 4.7, {tallScene: "h3-top-tall", isTopHeld: true, shake: 0.003, lamp: 0.5, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
};

export async function buildSeasteps({renderer, song}) {
  const pictures = await loadPictures("seasteps", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("seasteps", SCENE_DICT), airColour: [1, 0.82, 0.55], edgeColour: [0.48, 0.44, 0.48]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its score and its loudness bar by bar. It has 193 beats a minute, and the film counts 97 of them, so four beats are 2.5 seconds
  const at = findTurns(cutter, {full: 1.24, verse1: 19.9, stomp1: 39.79, chorus1: 49.74, riff: 64.66, verse2: 74.61, stomp2: 94.51, chorus2: 104.46, solo: 119.38, high: 129.33, gate: 139.27, sea: 149.22, chorus3: 151.71, last: 161.66, out: 171.61, end: 176.8});
  fill(0, at.full, 99, ["street:0"]);
  // boots on a wooden floor, faster and faster
  fill(at.full, at.verse1, 5, ["boots/3", "street", "walk/4", "sea", "away/4", "boots/3", "rush"]);
  // "On Monday morning I reached the gate, on Tuesday morning I reached house eight!"
  fill(at.verse1, at.stomp1, 5, ["facealive", "street", "walk/4", "sea:1", "away/4", "boots/3", "street:1"]);
  // "Stomp! Stomp! Hear me come!"
  fill(at.stomp1, at.chorus1, 5, ["boots/3", "bent", "rising", "street:0"]);
  fill(at.chorus1, at.riff, 4, ["roaring", "sea", "walk", "rush", "boots/3", "street", "away", "sea"]);
  fill(at.riff, at.verse2, 4, ["walk", "street:0", "boots/3", "sea:0", "away"]);
  // "My neighbour waves and he counts for me"
  fill(at.verse2, at.stomp2, 5, ["facealive", "street", "away/3", "sea", "boots/3", "walk/4", "street"]);
  fill(at.stomp2, at.chorus2, 5, ["boots/3", "bent", "rising", "sea:0"]);
  fill(at.chorus2, at.solo, 4, ["roaring", "street", "walk", "sea", "boots/3", "rush"]);
  // the guitar alone in front: the lamps play it
  fill(at.solo, at.high, 4, ["sea:0", "boots/3", "walk", "street:1"]);
  fill(at.high, at.gate, 3, ["away", "sea:1", "boots", "rush:1", "walk", "street"]);
  // "To the gate! To the tree! To the sea?", only stomps and voice, and "To the sea!"
  fill(at.gate, at.sea, 5, ["boots/3", "facerage", "boots:1/3", "bent"]);
  fill(at.sea, at.chorus3, 99, ["rising"]);
  fill(at.chorus3, at.last, 3, ["walk:0", "sea", "roaring", "boots", "rush"]);
  fill(at.last, at.out, 2, ["away", "sea", "walk", "rush", "boots", "street", "roaring", "sea"]);
  // she has reached the sea
  fill(at.out, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.gate, at.sea]], dropList: [at.full, at.chorus1, at.chorus2, at.high, at.sea, at.chorus3, at.last],
                    stormList: [[at.chorus2, at.solo, 0.25], [at.high, at.gate, 0.3], [at.chorus3, at.last, 0.4], [at.last, at.out, 0.5]]});
}
