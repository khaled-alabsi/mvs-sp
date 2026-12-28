// A sport film of real looking photos and short moving scenes: on Friday night nobody called him, so a strong young man carries iron in an old garage.
// The party is on the hill: its house lights are the equalizer, each part of the hill is a sound, and its windows light up from the foot to the top as high as
// it is loud. In the breakdown ("It's ringing now" "Let it ring. I'm busy") the phone shines alone on the floor, and the hill is dark.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {buildShow, findTurns, showAway, showFace, showFront, showLane, showLiving, showOnce, showPhoto,showRoar, showStare} from "../kit/sportfilm-shots.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/hilllights-pictures.js";
import {SCENE_DICT} from "../kit/hilllights-scenes.js";

// Where things lie, in shares of the picture, and the clips' seconds are guesses until the pictures and clips are here
const HILL = {place: "hill-dark", lit: "hill-lights", seats: [0.1, 0.9, 1], horizon: 0.12, vanish: 0.5, dust: 0.2, fog: 0.15, lamp: 0.6};
const {floor} = showLane({...HILL, horizon: 0.2});
const SHOT_DICT = {
  hill: {...HILL, poseList: [], bounce: 0, shake: 0.004, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.13}, {rest: [0.4, 0.52, 1.4], push: 0.1, slide: 0.1, roll: 0.02}, {rest: [0.6, 0.55, 1.3], push: 0.1, slide: -0.1, roll: -0.03}],
         tall: [{rest: [0.5, 0.5, 1], push: 0.1}, {rest: [0.42, 0.52, 1.18], push: 0.08, slide: 0.13}]},
  floor: {...floor, viewList: [{rest: [0.5, 0.45, 1.05], push: 0.05}], tall: [{rest: [0.5, 0.48, 1], push: 0.04}]},
  hero: showLiving("h3-face"),
  // the camera flies back from his face until the whole open gate and the hill behind it are seen
  gate: showOnce("h3-gate", 0.1, 4.7, {isTopHeld: true, shake: 0.001, viewList: [{rest: [0.5, 1, 1], push: 0.02}], tall: [{rest: [0.5, 1, 1], push: 0}]}),
  phone: showPhoto("phone", {shake: 0, dust: 0.2, viewList: [{rest: [0.5, 0.48, 1.03], push: 0.2}], tall: [{rest: [0.5, 0.48, 1], push: 0.14}]}),
  carry: showFront("h3-carry"),
  away: showAway("h3-away"),
  // the clip takes the iron down with control: backwards he presses it up, over his head on the second beat, and down again on the next two
  press: showOnce("h3-press", 3.4, 0.2, {play: {path: [[0, 3.4], [1.5, 0.4], [2.1, 0.2], [4, 3.4]]}, dust: 0.45, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.05}, {rest: [0.5, 0.5, 1.08], push: 0.04, roll: 0.02}], tall: [{rest: [0.5, 0.5, 1], push: 0.03}]}),
  sitting: showOnce("h3-sit", 0, 1.7, {shake: 0.001}),
  rising: showOnce("h3-sit", 1.7, 4.5, {viewList: [{rest: [0.5, 0.55, 1.15], push: 0.14}], tall: [{rest: [0.5, 0.54, 1.06], push: 0.09}]}),
  facealive: showFace("h3-face"),
  facerage: showStare("h3-face"),
  roaring: showRoar("h3-roar"),
};

export async function buildHilllights({renderer, song}) {
  const pictures = await loadPictures("hilllights", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("hilllights", SCENE_DICT), airColour: [1, 0.85, 0.6], edgeColour: [0.45, 0.44, 0.42]});
  const cutter = buildCutter(film.beatList), {fill} = cutter;

  // The song's own turns, from its loudness bar by bar. It has 126.3 beats a minute, so four beats are 1.9 seconds
  const at = findTurns(cutter, {rise: 15.2, drop1: 30.41, gap1: 41.8, drop2: 45.6, verse1: 57.0, one: 60.81, low: 64.61, drop3: 76.01, gap2: 87.41, drop4: 91.21, verse2: 102.62, ring: 117.82, alone: 125.41, wake: 131.12, drop5: 136.81, gap3: 148.22, drop6: 152.02, gap4: 163.42,
    drop7: 167.22, end: 174.82});
  // "Friday night and the phone lies still, lights of the party up on the hill"
  fill(0, at.rise, 8, ["hill:0", "sitting", "phone", "hill"]);
  fill(at.rise, at.drop1, 8, ["rising", "hill", "carry", "facerage"]);
  fill(at.drop1, at.gap1, 4, ["press", "hill", "carry", "roaring", "hill", "away"]);
  fill(at.gap1, at.drop2, 99, ["facerage"]);
  fill(at.drop2, at.verse1, 4, ["carry", "hill", "press", "gate", "hill", "roaring"]);
  fill(at.verse1, at.one, 99, ["sitting"]);
  fill(at.one, at.low, 4, ["press", "hill"]);
  fill(at.low, at.drop3, 8, ["phone", "facealive", "carry"]);
  fill(at.drop3, at.gap2, 4, ["roaring", "hill", "press", "away", "hill", "carry"]);
  fill(at.gap2, at.drop4, 99, ["facerage"]);
  fill(at.drop4, at.verse2, 4, ["press", "hill", "carry", "hill", "roaring", "press"]);
  // "Iron don't ask me where I have been"
  fill(at.verse2, at.ring, 6, ["away", "hill", "facealive", "press/4", "hero", "carry"]);
  // "It's ringing now" "Let it ring" "I'm busy"
  fill(at.ring, at.alone, 99, ["phone"]);
  fill(at.alone, at.wake, 99, ["gate"]);
  fill(at.wake, at.drop5, 6, ["hill:0", "facerage"]);
  fill(at.drop5, at.gap3, 4, ["press", "hill", "roaring", "carry", "hill", "press"]);
  fill(at.gap3, at.drop6, 99, ["rising"]);
  fill(at.drop6, at.gap4, 3, ["roaring", "hill", "press/4", "carry/4", "hill", "away"]);
  fill(at.gap4, at.drop7, 99, ["facerage"]);
  fill(at.drop7, at.end, 3, ["hill", "press/4", "roaring", "hill", "carry/4"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  return buildShow({song, film, cutter, at, end: at.end, quietList: [[at.ring, at.drop5]], dropList: [at.drop1, at.drop2, at.one, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7],
                    stormList: [[at.drop4, at.verse2, 0.2], [at.drop5, at.gap3, 0.25], [at.drop6, at.gap4, 0.35], [at.drop7, at.end, 0.4]]});
}
