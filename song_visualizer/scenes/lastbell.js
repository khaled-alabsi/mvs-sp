// A sport film of real looking photos and short moving scenes: a boxer of forty-five in the ring of an old dark hall goes into the twelfth round, cut on the beat.
// The ropes of the ring are the equalizer: each rope is a sound, and it glows red from its middle outwards as far as that sound is loud. "Bell rings / I'm on
// my feet" is where she gets up from the floor, and in the last chorus the whole ring burns.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/lastbell-pictures.js";
import {SCENE_DICT} from "../kit/lastbell-scenes.js";
import {smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const ROPES = {place: "ropes-place", lit: "ropes-lights", seats: [0.3, 0.66, 1], stairs: [0.5, 0.5, 0.35], horizon: 0.5, vanish: 0.5, dust: 0.3, fog: 0.15, lamp: 0.5};
const RING = {place: "ring-place", lit: "ring-lights", seats: [0.3, 0.54, 1], stairs: [0.46, 0.4, 0.5], horizon: 0.505, vanish: 0.508, dust: 0.3, fog: 0.15, lamp: 0.5};
const SHOT_DICT = {
  // the ropes that play the song
  ropes: {...ROPES, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.48, 1.05], push: 0.16}, {rest: [0.42, 0.44, 1.5], push: 0.12, slide: 0.06, roll: 0.04}, {rest: [0.6, 0.44, 1.5], push: 0.12, slide: -0.06, roll: -0.04}],
          tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}, {rest: [0.4, 0.46, 1.2], push: 0.1, slide: 0.05, roll: 0.03}, {rest: [0.62, 0.46, 1.2], push: 0.1, slide: -0.05, roll: -0.03}]},
  ring: {...RING, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.2}, {rest: [0.5, 0.42, 1.45], push: 0.16, roll: 0.04}], tall: [{rest: [0.508, 0.5, 1.0], push: 0.14}, {rest: [0.508, 0.46, 1.25], push: 0.12, roll: 0.03}]},
  // the last picture: the empty ring with the name on its canvas
  floor: {...RING, poseList: [], bounce: 0, paintSpot: [1.4, 0.62, 0.95], tallPaintSpot: [1.4, 0.62, 0.8], viewList: [{rest: [0.508, 0.44, 1.12], push: 0.05}], tall: [{rest: [0.508, 0.48, 1.0], push: 0.04}]},
  hero: {place: "skin-hero", horizon: 0.5, vanish: 0.5, poseList: [], bounce: 0, shake: 0.004, dust: 0.3, lamp: 0.6,
         viewList: [{rest: [0.5, 0.5, 1.05], push: 0.12}, {rest: [0.5, 0.66, 1.45], push: 0.1, roll: 0.03}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.64, 1.3], push: 0.08, roll: 0.03}]},
  guard: {place: "skin-guard", horizon: 0.5, vanish: 0.5, poseList: [], bounce: 0, shake: 0.007, dust: 0.3, lamp: 0.6,
          viewList: [{rest: [0.5, 0.5, 1.05], push: 0.14}, {rest: [0.5, 0.6, 1.4], push: 0.12, roll: -0.04}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.08}, {rest: [0.5, 0.58, 1.25], push: 0.08, roll: -0.03}]},
  // one glove raised, seen from behind; the tall frame has a photo of its own, since glove and head side by side are too wide for it
  away: {place: "skin-away", tallPlace: "skin-away-tall", horizon: 0.5, vanish: 0.5, poseList: [], bounce: 0, shake: 0.006, dust: 0.3, lamp: 0.6,
         viewList: [{rest: [0.5, 0.5, 1.03], push: 0.16}, {rest: [0.5, 0.6, 1.3], push: 0.1, roll: 0.03}], tall: [{rest: [0.52, 0.5, 1.0], push: 0.07}, {rest: [0.52, 0.6, 1.06], push: 0.06}]},

  // the moving scenes; the seconds are read off the clips
  // a glove lands before the lens on every second beat: left, left, right, and is back at her chin between two blows
  boxing: {scene: "h3-guard", play: {path: [[0, 1.08], [2, 2.75], [4, 3.62], [6, 4.6]]}, isTopHeld: true, dust: 0.4, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 1, 1.02], push: 0.1}, {rest: [0.5, 1, 1.35], push: 0.1}],
           // the tall clip: one glove lands, the other lands two beats later, then the same way back; after second 3.8 its light flashes
           tallScene: "h3-guard-tall", tallPlay: {path: [[0, 1.46], [1, 2.3], [2, 2.96], [3, 2.3], [4, 1.46]]}, tall: [{rest: [0.5, 0.5, 1.0], push: 0.06}, {rest: [0.5, 0.56, 1.18], push: 0.07, roll: 0.03}]},
  // she was filmed drawing her fist back, so the blow is that way played backwards; it lands on every second beat. After second 2.8 her glove loses its shape
  punch: {scene: "h3-punch", play: {path: [[0, 0.3], [0.9, 1.05], [1.3, 1.05], [2, 0.3]]}, isTopHeld: true, dust: 0.5, lamp: 0.4, shake: 0.01, viewList: [{rest: [0.48, 1, 1.02], push: 0.1}, {rest: [0.47, 1, 1.3], push: 0.1}],
          tall: [{rest: [0.54, 1, 1.0], push: 0.06}, {rest: [0.54, 1, 1.12], push: 0.06}]},
  // she knocks her gloves together on every second beat, and later pushes one glove out to us
  tape: {scene: "h3-tape", play: {path: [[0, 1.45], [1, 1.8], [2, 1.96], [3, 1.8], [4, 1.45]]}, isTopHeld: true, dust: 0.3, lamp: 0.4, shake: 0.003, viewList: [{rest: [0.5, 1, 1.02], push: 0.1}, {rest: [0.54, 1, 1.35], push: 0.1}],
         tall: [{rest: [0.54, 1, 1.0], push: 0.06}, {rest: [0.54, 1, 1.15], push: 0.06}]},
  fist: {scene: "h3-tape", play: {path: [[0, 2.83], [1, 4.1]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.3, lamp: 0.4, shake: 0.005, viewList: [{rest: [0.5, 1, 1.04], push: 0.12}], tall: [{rest: [0.5, 1, 1.0], push: 0.06}]},
  facealive: {scene: "h3-face", play: {path: [[0, 0], [1, 1.6]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.2, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.52, 1, 1.04], push: 0.1}, {rest: [0.52, 1, 1.4], push: 0.1}],
              tall: [{rest: [0.52, 1, 1.0], push: 0.06}, {rest: [0.52, 1, 1.15], push: 0.06}]},
  // her forehead sinks and she stares at us from under her eyebrows
  facerage: {scene: "h3-face", play: {path: [[0, 1.6], [1, 4.75]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.3, shake: 0.005, lamp: 0.4, viewList: [{rest: [0.52, 1, 1.06], push: 0.25}], tall: [{rest: [0.52, 1, 1.0], push: 0.12}]},
  // "Bell rings / I'm on my feet"
  // she breathes on her knees, then sets one foot and pushes herself up; it ends at 2.9, since the frame cuts her head while she stands up
  down: {scene: "h3-knee", play: {path: [[0, 0], [1, 1.3]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.3, shake: 0.001, lamp: 0.3, viewList: [{rest: [0.52, 1, 1.02], push: 0.12}], tall: [{rest: [0.52, 1, 1.0], push: 0.07}]},
  rise: {scene: "h3-knee", play: {path: [[0, 1.2], [1, 2.88]], isWhole: true}, isTopHeld: true, dust: 0.4, shake: 0.002, lamp: 0.3, viewList: [{rest: [0.5, 1, 1.0], push: 0.02}], tall: [{rest: [0.52, 1, 1.0], push: 0.02}]},
  // she shouts while she boxes: four blows in two beats, left on the beat and right between two, and the clip looks the same at both ends of the loop
  roaring: {scene: "h3-roar", play: {path: [[0, 1.08], [2, 2.08]]}, isTopHeld: true, dust: 0.6, shake: 0.01, lampFlash: 0.5, lamp: 0.4, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}, {rest: [0.52, 1, 1.12], push: 0.06}],
            tall: [{rest: [0.53, 1, 1.0], push: 0.06}, {rest: [0.53, 1, 1.12], push: 0.06}]},
};

export async function buildLastbell({renderer, song}) {
  const pictures = await loadPictures("lastbell", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("lastbell", SCENE_DICT), airColour: [1, 0.8, 0.74], edgeColour: [0.4, 0.38, 0.4]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its measured parts and the bars of its score. It has 129 beats a minute, so four beats are 1.9 seconds
  const at = Object.fromEntries(Object.entries({band: 15.7, riff: 21.78, verse1: 27.86, bell1: 44.6, feet1: 48.3, round1: 52.02, hit1: 59.5, last1: 65.05, easy: 67.1, verse2: 72.6, bell2: 89.3, feet2: 93.0, round2: 96.72, hit2: 104.2, solo: 111.6,
    climb: 124.6, peak: 136.44, hush: 151.87, round3: 156.07, hit3: 163.7, held: 171.2, end: 177.1}).map(([name, t]) => [name, findBeat(t)]));
  // the bell, then the bass guitar alone
  fill(0, at.band, 8, ["ring:0", "tape", "ropes:0", "facealive"]);
  fill(at.band, at.riff, 4, ["boxing", "ropes", "guard"]);
  fill(at.riff, at.verse1, 4, ["punch", "ring:1", "facerage"]);
  // "Blood on the tape and the lights are low"
  fill(at.verse1, at.bell1, 5, ["fist", "ropes", "boxing", "hero", "ring", "punch", "facealive"]);
  // "Bell rings / I'm on my feet / Bell rings / I don't know defeat"
  fill(at.bell1, at.feet1, 99, ["rise"]);
  fill(at.feet1, at.round1, 99, ["facerage"]);
  fill(at.round1, at.hit1, 4, ["roaring", "ropes", "punch", "away"]);
  // "Hit me, hit me, I come back stronger"
  fill(at.hit1, at.last1, 3, ["boxing", "guard", "punch", "ring:1"]);
  fill(at.last1, at.easy, 99, ["roaring"]);
  fill(at.easy, at.verse2, 6, ["ropes", "hero"]);
  fill(at.verse2, at.bell2, 5, ["facealive", "boxing", "ring", "punch", "fist", "guard", "ropes"]);
  fill(at.bell2, at.feet2, 99, ["rise"]);
  fill(at.feet2, at.round2, 99, ["facerage"]);
  fill(at.round2, at.hit2, 4, ["roaring", "away", "boxing", "ropes"]);
  fill(at.hit2, at.solo, 3, ["punch", "guard", "ring:1", "boxing", "roaring"]);
  // the guitar has the word: she fights, falls to one knee and comes back
  fill(at.solo, at.climb, 4, ["ring", "punch", "ropes", "boxing", "hero", "ropes", "guard"]);
  fill(at.climb, at.peak, 6, ["down", "ropes", "facealive", "rise"]);
  fill(at.peak, at.hush, 3, ["boxing", "ropes", "punch", "roaring", "guard", "ring:1", "away", "ropes"]);
  fill(at.hush, at.round3, 99, ["facerage"]);
  fill(at.round3, at.hit3, 3, ["roaring", "punch", "away", "boxing", "ropes"]);
  fill(at.hit3, at.held, 3, ["punch", "guard", "boxing", "ring:1", "roaring"]);
  fill(at.held, at.end, 99, ["away:0"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: the lamp over the ring blows out the picture, and in the last chorus every rope burns
  const blowList = [0, at.band, at.riff, at.round1, at.last1, at.round2, at.solo, at.peak, at.round3, at.held];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const blow = Math.max(0, ...blowList.map((from) => (t >= from ? Math.exp(-(t - from) * 4.2) : 0)));
    const storm = Math.max(0.25 * near(t, at.round1, at.easy), 0.3 * near(t, at.round2, at.solo), 0.4 * near(t, at.peak, at.hush), 0.5 * near(t, at.round3, at.held));
    const burning = near(t, at.round3, at.end + 1.4, 1.2), quiet = (t >= at.bell1 && t < at.round1) || (t >= at.bell2 && t < at.round2) || (t >= at.climb && t < at.peak) ? 0.6 : 0;
    const waking = 0.4 + 0.6 * smooth(0, 0.8, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    film.show(t, now, cut, {storm, flash: blow * 0.7, dim: waking * ending, slow: quiet, full: burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
