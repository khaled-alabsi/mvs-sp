// A sport film of real looking photos and short moving scenes: a young man runs in the red desert before a wall of dust that sounds like forty horses. No animal is seen.
// The fires on both sides of the red track are the equalizer: each pair is a sound, the deep ones near us, the high ones far off.
// "Ground starts to talk before I can see": he kneels with his hand on the ground. In the breakdown ("They were gone / But my legs / Didn't know that") the desert
// is empty and full of tracks, and he still runs.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/redthunder-pictures.js";
import {SCENE_DICT} from "../kit/redthunder-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const {lane, rush, floor} = showLane({place: "track-dark", lit: "track-lights", seats: [0, 1, 1], depth: [0.7, 0.03], horizon: 0.45, vanish: 0.5, dust: 0.6, fog: 0.25, lamp: 0.6});
const SHOT_DICT = {
  track: lane, rush, floor,
  hero: showLiving("h3-face", {dust: 0.5}),
  // his run gets slow, and the camera flies from his face round to his back until the whole desert is seen
  far: showOnce("h3-far", 0.1, 4.7, {isSoft: false, isTopHeld: true, shake: 0, dust: 0.1, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  listen: showOnce("h3-listen", 0, 4.6, {dust: 0.4, shake: 0.004}),
  dust: showFront("h3-wall", {dust: 0.8, shake: 0.012, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.16}, {rest: [0.5, 0.55, 1.3], push: 0.16, roll: 0.03}], tall: [{rest: [0.5, 0.5, 1], push: 0.12}]}),
  front: showFront("h3-front", {dust: 0.7, shake: 0.009}),
  away: showAway("h3-away", {dust: 0.6}),
  storm: showFront("h3-storm", {dust: 0.9, shake: 0.011}),
  facealive: showFace("h3-face", {dust: 0.4}),
  facerage: showStare("h3-face", {dust: 0.5}),
  roaring: showRoar("h3-roar"),
};

export async function buildRedthunder({renderer, song}) {
  const pictures = await loadPictures("redthunder", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("redthunder", SCENE_DICT), airColour: [1, 0.56, 0.32], edgeColour: [0.52, 0.36, 0.28]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 152 beats a minute, so four beats are 1.58 seconds
  const at = findTurns(cutter, {hear: 4.74, rise: 12.63, drop1: 25.26, gap1: 36.32, drop2: 39.47, gap2: 48.95, drop3: 50.53, verse2: 61.58, gap3: 74.21, drop4: 77.37, ask: 88.42, drop5: 102.63, gap4: 112.11, drop6: 121.58, gap5: 142.11, drop7: 145.26, gap6: 162.63,
    drop8: 164.21, gap7: 167.37, end: 170.53});
  fill(0, at.hear, 6, ["track:0", "facealive"]);
  // "Ground starts to talk before I can see"
  fill(at.hear, at.rise, 12, ["listen", "track:0"]);
  fill(at.rise, at.drop1, 8, ["dust", "track", "front", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["front", "track", "roaring", "dust", "storm", "rush"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.gap2, 4, ["storm", "track", "front", "rush", "away", "track"]);
  fill(at.gap2, at.drop3, 99, ["facerage"]);
  fill(at.drop3, at.verse2, 4, ["roaring", "track", "dust", "front", "rush", "track", "storm"]);
  // "I match her for ten breaths, maybe for eight"
  fill(at.verse2, at.gap3, 4, ["away", "track", "storm", "hero", "rush", "front", "track", "dust"]);
  fill(at.gap3, at.drop4, 99, ["facealive"]);
  fill(at.drop4, at.ask, 4, ["roaring", "track", "front", "rush", "storm", "track", "dust"]);
  // "They were gone" "But my legs" "Didn't know that"
  fill(at.ask, at.drop5, 14, ["far", "track:0", "facerage/8"]);
  fill(at.drop5, at.gap4, 4, ["front", "track", "roaring", "rush", "away", "track"]);
  fill(at.gap4, at.drop6, 8, ["listen", "track:0", "facerage"]);
  fill(at.drop6, at.gap5, 4, ["dust", "track", "front", "roaring", "rush", "storm", "track", "away", "rush", "front", "track"]);
  fill(at.gap5, at.drop7, 99, ["facerage"]);
  fill(at.drop7, at.gap6, 3, ["storm/4", "track", "rush", "roaring/4", "track", "front/4", "dust/4", "track", "away/4"]);
  fill(at.gap6, at.drop8, 99, ["hero"]);
  fill(at.drop8, at.gap7, 4, ["roaring", "front"]);
  fill(at.gap7, at.end, 99, ["facealive"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[0, at.rise], [at.ask, at.drop5]], dropList: [at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8],
                    stormList: [[at.drop1, at.gap1, 0.2], [at.drop4, at.ask, 0.25], [at.drop6, at.gap5, 0.3], [at.drop7, at.gap6, 0.45]]});
}
