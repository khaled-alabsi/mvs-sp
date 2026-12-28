// A sport film of real looking photos and short moving scenes: a man alone runs through a sleeping city at four in the morning, cut on the beat.
// The traffic lights of the avenue are the equalizer: they are red, and each row turns green while its own sound is loud, the deep ones near us, the high ones
// far down the street. On every drop the whole avenue jumps to green at once. In the breakdown he stands in red steam and turns round ("It's running from me").
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/greenwave-pictures.js";
import {SCENE_DICT} from "../kit/greenwave-scenes.js";
import {smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const AVENUE = {place: "avenue-red", lit: "avenue-green", seats: [0, 1, 1], depth: [0.5, 0.02], horizon: 0.405, vanish: 0.506, dust: 0.35, fog: 0.15, lamp: 0.6};
const SHOT_DICT = {
  // the avenue that plays the song
  avenue: {...AVENUE, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.2}, {rest: [0.506, 0.46, 1.7], push: 0.25, roll: 0.03}, {rest: [0.44, 0.42, 1.35], push: 0.14, slide: 0.06, roll: -0.04}],
           tall: [{rest: [0.506, 0.5, 1.0], push: 0.16}, {rest: [0.506, 0.46, 1.35], push: 0.18, roll: 0.02}, {rest: [0.62, 0.5, 1.1], push: 0.12, slide: -0.05, roll: -0.03}]},
  // the same street rushes under us
  rush: {...AVENUE, travel: "along", way: 0.9, poseList: [], bounce: 0, shake: 0.007, viewList: [{rest: [0.506, 0.42, 1.12], push: 0.16}, {rest: [0.506, 0.44, 1.5], push: 0.2, roll: -0.05}], tall: [{rest: [0.506, 0.46, 1.03], push: 0.12}, {rest: [0.506, 0.44, 1.3], push: 0.14, roll: -0.04}]},
  // the last picture: the empty avenue, all green, with the name on the wet asphalt
  floor: {...AVENUE, poseList: [], bounce: 0, paintSpot: [2.0, 2.3, 1.5], tallPaintSpot: [2.15, 1.4, 1.05], paintGlow: 0.9, viewList: [{rest: [0.5, 0.42, 1.12], push: 0.05}], tall: [{rest: [0.506, 0.46, 1.0], push: 0.04}]},
  // he stands in the red steam, seen from behind, and breathes: the end of the clip in which he turns away
  stand: {scene: "h3-steam", play: {path: [[0, 4.7], [1, 3.3]], isWhole: true, isSoft: true}, dust: 0.3, fog: 0.2, shake: 0.001, lamp: 0.3, viewList: [{rest: [0.53, 0.56, 1.02], push: 0.06}], tall: [{rest: [0.53, 0.54, 1.0], push: 0.04}]},

  // the moving scenes; the seconds are read off the clips
  // eight steps, half a second each: a foot lands on every beat, on every second one where the song is quiet
  front: {scene: "h3-sprint", play: {path: [[0, 0.125], [8, 4.125]], paces: [0.5, 1]}, isTopHeld: true, dust: 0.4, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 1, 1.02], push: 0.05}, {rest: [0.5, 1, 1.45], push: 0.08}],
          tall: [{rest: [0.5, 1, 1.0], push: 0.05}, {rest: [0.5, 1, 1.25], push: 0.07}]},
  // twelve quicker steps
  away: {scene: "h3-chase", play: {path: [[0, 0.17], [12, 4.59]], paces: [0.5, 1]}, isTopHeld: true, dust: 0.4, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}, {rest: [0.5, 1, 1.35], push: 0.06}],
         tall: [{rest: [0.5, 1, 1.0], push: 0.07}, {rest: [0.5, 1, 1.2], push: 0.05}]},
  // his run gets slow, and the camera flies all the way round him
  circle: {scene: "h3-circle", play: {path: [[0, 0.1], [1, 4.7]], isWhole: true}, isTopHeld: true, dust: 0.15, lamp: 0.4, shake: 0.001, viewList: [{rest: [0.5, 1, 1.0], push: 0.02}], tall: [{rest: [0.5, 1, 1.0], push: 0.0}]},
  // he swings over the wall, lands on the second beat and comes at us; after second 3.5 he runs out at the side, which a tall frame would cut
  leap: {scene: "h3-vault",play: {path: [[0, 0.5], [1, 1.5], [2, 2.4], [4, 3.5]], isWhole: true}, light: 0.85, tint: [0.86, 0.93, 1.03], dust: 0.5, fog: 0.2, lamp: 0.4, shake: 0.008, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.05}, {rest: [0.54, 0.6, 1.2], push: 0.05, roll: 0.03}],
         tall: [{rest: [0.6, 0.5, 1.0], push: 0.04, slide: 0.12}, {rest: [0.61, 0.55, 1.08], push: 0.04, slide: 0.1, roll: 0.03}]},
  facealive: {scene: "h3-stare",play: {path: [[0, 0], [1, 2.2]], isWhole: true, isSoft: true}, light: 1.2, tint: [0.92, 1.06, 1.06], dust: 0.2, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.5, 0.51, 1.02], push: 0.06}, {rest: [0.565, 0.62, 1.35], push: 0.1, roll: -0.02}],
              tall: [{rest: [0.565, 0.5, 1.0], push: 0.05}, {rest: [0.565, 0.58, 1.15], push: 0.06, roll: -0.02}]},
  // he lowers his forehead and stares
  facerage: {scene: "h3-stare",play: {path: [[0, 1.6], [1, 4.6]], isWhole: true, isSoft: true}, light: 1.2, tint: [0.92, 1.06, 1.06], dust: 0.3, shake: 0.005, lamp: 0.4, viewList: [{rest: [0.565, 0.57, 1.1], push: 0.22}], tall: [{rest: [0.565, 0.54, 1.02], push: 0.12}]},
  // the clip in which he turns away, played backwards, so he turns round to us
  turn: {scene: "h3-steam",play: {path: [[0, 3.2], [0.35, 2.4], [0.7, 0.9], [1, 0.1]], isWhole: true, isSoft: true}, dust: 0.3, fog: 0.2, shake: 0.001, lamp: 0.3, viewList: [{rest: [0.53, 0.58, 1.08], push: 0.28}],
         tall: [{rest: [0.53, 0.56, 1.02], push: 0.24}]},
  // he shouts while he runs at us: eight steps, from the moment his fist is highest to the same fist four strides later
  roaring: {scene: "h3-shout", play: {path: [[0, 0.667], [8, 4.208]], paces: [0.5, 1]}, isTopHeld: true, dust: 0.6, shake: 0.01, lampFlash: 0.5, lamp: 0.4, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}, {rest: [0.5, 1, 1.3], push: 0.08}],
            tall: [{rest: [0.5, 1, 1.0], push: 0.05}, {rest: [0.5, 1, 1.15], push: 0.05}]},
};

export async function buildGreenwave({renderer, song}) {
  const pictures = await loadPictures("greenwave", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("greenwave", SCENE_DICT), airColour: [0.72, 0.95, 0.8], edgeColour: [0.3, 0.42, 0.36]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its measured parts. It has 140 beats a minute, so four beats are 1.7 seconds; it is loud and low by turns, seven seconds each
  const at = Object.fromEntries(Object.entries({low1: 8.62, drop1: 15.46, low2: 22.33, drop2: 29.18, low3: 41.17, night: 48.03, drop3: 56.6, low4: 63.46, drop4: 70.31, low5: 77.17, verse2: 84.02, ask: 97.74, turned: 104.6, drop5: 111.46,
    low6: 118.32, drop6: 125.17, low7: 132.03, drop7: 138.88, low8: 145.74, drop8: 152.6, low9: 159.46, drop9: 166.31, end: 173.17}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.low1, 4, ["avenue:0", "front", "rush", "away"]);
  // "City's asleep and the street is mine"
  fill(at.low1, at.drop1, 8, ["facealive", "avenue"]);
  fill(at.drop1, at.low2, 4, ["front", "avenue", "leap", "away"]);
  fill(at.low2, at.drop2, 8, ["avenue", "facerage"]);
  fill(at.drop2, at.low3, 4, ["leap", "rush", "front", "avenue", "away", "rush", "roaring"]);
  fill(at.low3, at.night, 8, ["facealive", "avenue"]);
  fill(at.night, at.drop3, 7, ["away", "rush", "facerage"]);
  fill(at.drop3, at.low4, 4, ["roaring", "rush", "front", "leap"]);
  fill(at.low4, at.drop4, 8, ["avenue", "facealive"]);
  fill(at.drop4, at.low5, 4, ["leap", "away", "avenue", "front"]);
  fill(at.low5, at.verse2, 8, ["circle", "facerage"]);
  // "My bed said stay and my legs said no"
  fill(at.verse2, at.ask, 5, ["away", "avenue", "front", "facealive", "rush", "leap"]);
  // "What are you running from?" "Nothing" "It's running from me"
  fill(at.ask, at.turned, 8, ["stand", "avenue:1"]);
  fill(at.turned, at.drop5, 99, ["turn"]);
  fill(at.drop5, at.low6, 4, ["roaring", "front", "rush", "leap"]);
  fill(at.low6, at.drop6, 8, ["avenue", "facerage"]);
  fill(at.drop6, at.low7, 3, ["front", "avenue", "away", "rush", "roaring"]);
  fill(at.low7, at.drop7, 8, ["circle", "avenue"]);
  fill(at.drop7, at.low8, 3, ["leap", "rush", "front", "avenue", "away"]);
  fill(at.low8, at.drop8, 8, ["facealive", "avenue"]);
  fill(at.drop8, at.low9, 3, ["roaring", "rush", "away", "leap", "front"]);
  fill(at.low9, at.drop9, 8, ["avenue", "facealive"]);
  fill(at.drop9, at.end, 3, ["front", "rush", "leap", "roaring", "away"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: the whole avenue jumps to green, stays so for a second and is played by the song from then on
  const dropList = [0, at.drop1, at.drop2, at.drop3, at.drop4, at.drop5, at.drop6, at.drop7, at.drop8, at.drop9];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const sinceDrop = Math.min(...dropList.map((from) => (t >= from ? t - from : 99)));
    const storm = Math.max(0.3 * near(t, at.drop5, at.low6), 0.35 * near(t, at.drop6, at.low7), 0.4 * near(t, at.drop7, at.low8), 0.45 * near(t, at.drop8, at.low9), 0.5 * near(t, at.drop9, at.end));
    const quiet = t >= at.ask && t < at.drop5 ? 1 : 0;
    const waking = 0.4 + 0.6 * smooth(0, 0.8, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    // at the end all rows turn green one last time and stay so
    const green = t >= at.end ? smooth(at.end, at.end + 0.6, t) : quiet ? 0 : 1 - smooth(1.2, 2.4, sinceDrop);
    film.show(t, now, cut, {storm, flash: Math.exp(-sinceDrop * 4.2) * 0.7, dim: waking * ending, slow: quiet, full: green, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
