// A sport film of real looking photos and short moving scenes: a woman of about fifty-five is the last one of a long run and will not stop.
// She runs along a coast road in the rain and through a long round road tunnel, and comes out of it into the first sun.
// The rings of lamps in the tunnel are the equalizer: they are dark, and each ring burns while its own sound is loud, the deep ones near us, the high ones far off.
// In the bridge ("Left foot, right foot") she nearly stops, bent over in the rain, then she raises her head and runs again.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {loadScenes} from "../kit/sportfilm-scene.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/raintunnel-pictures.js";
import {SCENE_DICT} from "../kit/raintunnel-scenes.js";
import {smooth} from "../kit/song.js";

// Where things lie, in shares of the picture, 0,0 its lower left corner, measured on the pictures
const TUNNEL = {place: "tunnel-dark", lit: "tunnel-lights", seats: [0, 1, 1], depth: [0.77, 0.03], horizon: 0.36, vanish: 0.5, dust: 0.25, fog: 0.2, lamp: 0.6};
const SHOT_DICT = {
  // the tunnel that plays the song
  tunnel: {...TUNNEL, poseList: [], bounce: 0, viewList: [{rest: [0.5, 0.5, 1.03], push: 0.22}, {rest: [0.5, 0.44, 1.6], push: 0.25, roll: 0.05}, {rest: [0.45, 0.5, 1.25], push: 0.18, slide: 0.05, roll: -0.06}],
           tall: [{rest: [0.5, 0.5, 1.0], push: 0.18}, {rest: [0.5, 0.48, 1.35], push: 0.2, roll: 0.05}]},
  // the wet asphalt rushes under us
  rush: {...TUNNEL, travel: "along", way: 1.0, poseList: [], bounce: 0, shake: 0.008, viewList: [{rest: [0.5, 0.46, 1.1], push: 0.18}, {rest: [0.5, 0.46, 1.5], push: 0.2, roll: -0.06}], tall: [{rest: [0.5, 0.48, 1.03], push: 0.14}, {rest: [0.5, 0.46, 1.3], push: 0.14, roll: -0.05}]},
  // the last picture: the empty tunnel, every ring burning, with the name on the road
  floor: {...TUNNEL, poseList: [], bounce: 0, paintSpot: [2.0, 2.3, 1.3], tallPaintSpot: [2.15, 1.4, 1.0], paintGlow: 0.9, viewList: [{rest: [0.5, 0.46, 1.08], push: 0.05}], tall: [{rest: [0.5, 0.48, 1.0], push: 0.04}]},
  // the coast road runs to the glowing mouth of the tunnel
  coast: {place: "coast", travel: "along", way: 0.7, horizon: 0.49, vanish: 0.65, poseList: [], bounce: 0, shake: 0.006, dust: 0.5, fog: 0.35, lamp: 0.8,
          viewList: [{rest: [0.52, 0.5, 1.03], push: 0.2}, {rest: [0.62, 0.49, 1.5], push: 0.25, roll: 0.04}], tall: [{rest: [0.62, 0.5, 1.0], push: 0.16}, {rest: [0.64, 0.49, 1.3], push: 0.18, roll: 0.03}]},
  // her run gets slow, and the camera flies all the way round her, from her back to her face to her back. After second 3.7 of the clip her legs stand still
  swing: {scene: "h3-circle-far", play: {path: [[0, 0.1], [1, 3.7]], isWhole: true},isTopHeld: true, dust: 0.2, lamp: 0.4, shake: 0.002, viewList: [{rest: [0.5, 1, 1.0], push: 0.02}], tall: [{rest: [0.5, 1, 1.0], push: 0.0}]},
  // her run gets slow once more, and the camera flies from her face past her side to her back. After second 3.3 the road breaks up and she turns inside out
  circle: {scene: "h3-circle-slow", play: {path: [[0, 0.05], [1, 3.3]], isWhole: true},isTopHeld: true, dust: 0.15, lamp: 0.4, shake: 0.001, viewList: [{rest: [0.5, 1, 1.0], push: 0.02}], tall: [{rest: [0.5, 1, 1.0], push: 0.0}]},

  // the moving scenes from MiniMax H3; the seconds are guesses until each clip is seen
  // eight steps, a foot lands on every beat, on every half one where the song is fast; after second 3.15 a road sign comes into the picture
  front: {scene: "h3-front", play: {path: [[0, 0.333], [8, 3.146]], paces: [1, 2]}, isTopHeld: true, dust: 0.3, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 1, 1.04], push: 0.05}, {rest: [0.5, 1, 1.45], push: 0.08}],
          tall: [{rest: [0.5, 1, 1.0], push: 0.04}, {rest: [0.5, 1, 1.25], push: 0.06}]},
  // ten steps, from one landing of her right foot to the same one again, while she runs into the tunnel
  away: {scene: "h3-away", play: {path: [[0, 0.662], [10, 4.12]], paces: [1, 2]}, isTopHeld: true, dust: 0.3, lamp: 0.4, shake: 0.007, viewList: [{rest: [0.5, 1, 1.02], push: 0.08}, {rest: [0.5, 1, 1.35], push: 0.06}],
         tall: [{rest: [0.5, 1, 1.0], push: 0.07}, {rest: [0.5, 1, 1.2], push: 0.05}]},
  // six steps from one footfall to the same one again
  rain: {scene: "h3-rain", play: {path: [[0, 0.375], [6, 4.104]], paces: [1, 2]}, isTopHeld: true, dust: 0.5, fog: 0.15, lamp: 0.4, shake: 0.008, viewList: [{rest: [0.5, 1, 1.03], push: 0.08}, {rest: [0.49, 1, 1.35], push: 0.08}],
         tall: [{rest: [0.49, 1, 1.0], push: 0.06}, {rest: [0.49, 1, 1.2], push: 0.06}]},
  // she shouts at the rain while she runs on: six steps, from one footfall to the same one again
  laughing: {scene: "h3-laugh", play: {path: [[0, 0.98], [6, 4.43]], paces: [1, 2]}, isTopHeld: true, dust: 0.6, shake: 0.01, lampFlash: 0.5, lamp: 0.4, viewList: [{rest: [0.48, 1, 1.03], push: 0.1}, {rest: [0.48, 1, 1.35], push: 0.1}],
             tall: [{rest: [0.48, 1, 1.0], push: 0.06}, {rest: [0.48, 1, 1.2], push: 0.07}]},
  // her faint smile goes, and she looks at us
  facealive: {scene: "h3-face", play: {path: [[0, 0], [1, 1.5]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.4, shake: 0.002, lamp: 0.4, viewList: [{rest: [0.52, 1, 1.04], push: 0.1}, {rest: [0.52, 1, 1.4], push: 0.1}],
              tall: [{rest: [0.52, 1, 1.02], push: 0.06}, {rest: [0.52, 1, 1.2], push: 0.06}]},
  // she lowers her forehead and stares while we come closer
  facerage: {scene: "h3-face", play: {path: [[0, 0.9], [1, 4.0]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.4, shake: 0.005, lamp: 0.4, viewList: [{rest: [0.52, 1, 1.06], push: 0.25}], tall: [{rest: [0.52, 1, 1.02], push: 0.12}]},
  // she hangs over her knees and breathes; then she raises her head and stares at us. After second 2.9 her head leaves the picture
  bent: {scene: "h3-rise", play: {path: [[0, 0], [1, 1.0]], isWhole: true, isSoft: true}, dust: 0.4, fog: 0.25, shake: 0.001, lamp: 0.3, viewList: [{rest: [0.5, 0.5, 1.02], push: 0.12}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.07}]},
  rising: {scene: "h3-rise", play: {path: [[0, 1.0], [1, 2.9]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.4, fog: 0.2, shake: 0.002, lamp: 0.3, viewList: [{rest: [0.5, 1, 1.03], push: 0.12}], tall: [{rest: [0.5, 1, 1.0], push: 0.08}]},
  // both arms up in the first sun: she opens her eyes and smiles at us
  winning: {scene: "h3-win", tallScene: "h3-win-tall", play: {path: [[0, 0], [1, 4.7]], isWhole: true, isSoft: true}, isTopHeld: true, dust: 0.3, fog: 0.15, shake: 0.004, lamp: 0.5, lampFlash: 0.3, viewList: [{rest: [0.5, 1, 1.0], push: 0.02}], tall: [{rest: [0.5, 1, 1.0], push: 0.0}]},
};

export async function buildRaintunnel({renderer, song}) {
  const pictures = await loadPictures("raintunnel", PLACE_LIST, ATHLETE_DICT);
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...pictures, movingDict: await loadScenes("raintunnel", SCENE_DICT), airColour: [1, 0.72, 0.42], edgeColour: [0.5, 0.42, 0.32]});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns, from its loudness bar by bar and its score. It has 194 beats a minute, and the film counts 97 of them, so four beats are 2.5 seconds
  const at = Object.fromEntries(Object.entries({full: 4.95, verse1: 19.79, shout1: 35.88, chorus1: 40.82, verse2: 64.33, shout2: 85.36, chorus2: 92.78, solo: 115.05, high: 122.47, bridge: 132.37, go: 138.56, chorus3: 144.74, last: 154.64,
    out: 169.48, end: 175.67}).map(([name, t]) => [name, findBeat(t)]));
  fill(0, at.full, 8, ["coast:0", "facealive"]);
  // a running clip is over after 3 beats (rain, laughing), 4 (front) or 5 (away) where the song is fast: the picture changes before it starts again
  fill(at.full, at.verse1, 6, ["rain/3", "tunnel", "front/4", "coast", "away/5"]);
  // "My shoes are wet and my knees are blue"
  fill(at.verse1, at.shout1, 4, ["rain/3", "coast", "front", "away/5", "swing/6", "tunnel"]);
  // "Hey! Hey! Don't sit down!"
  fill(at.shout1, at.chorus1, 8, ["facerage", "coast:1"]);
  fill(at.chorus1, at.verse2, 5, ["front:0/4", "tunnel", "laughing/3", "rush", "away", "coast/4", "rain/3", "tunnel", "front/4"]);
  fill(at.verse2, at.shout2, 6, ["rain/3", "facealive/4", "tunnel", "away/5", "coast", "front/4", "circle"]);
  fill(at.shout2, at.chorus2, 3, ["facerage/6", "rush", "rain"]);
  fill(at.chorus2, at.solo, 5, ["laughing/3", "tunnel", "front/4", "rush", "away", "coast/4", "rain/3", "tunnel/4", "laughing/3"]);
  // the guitar alone in front: the tunnel plays it
  fill(at.solo, at.high, 5, ["tunnel:0", "front/4", "rush/3"]);
  fill(at.high, at.bridge, 4, ["away/5", "tunnel:1", "front", "rush:1/3"]);
  // "Left foot, right foot", and "Go!"
  fill(at.bridge, at.go, 99, ["bent"]);
  fill(at.go, at.chorus3, 99, ["rising"]);
  fill(at.chorus3, at.last, 4, ["front:0", "tunnel/5", "laughing/3", "rush"]);
  fill(at.last, at.out, 3, ["away/5", "tunnel", "front/4", "rush", "laughing", "tunnel", "rain"]);
  fill(at.out, at.end, 99, ["winning"]);
  fill(at.end, song.seconds + 1, 999, ["floor:0"]);

  // 2. The great moments, each on its first beat: every ring burns, stays so for a second and is played by the song from then on
  const dropList = [at.full, at.chorus1, at.chorus2, at.high, at.chorus3, at.last];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const sinceDrop = Math.min(...dropList.map((from) => (t >= from ? t - from : 99)));
    const storm = Math.max(0.25 * near(t, at.chorus2, at.solo), 0.3 * near(t, at.high, at.bridge), 0.4 * near(t, at.chorus3, at.last), 0.5 * near(t, at.last, at.out));
    const quiet = t >= at.bridge && t < at.chorus3 ? 1 : 0;
    const waking = 0.4 + 0.6 * smooth(0, 0.8, t), ending = 1 - smooth(song.seconds - 1.2, song.seconds - 0.1, t);
    const burning = t >= at.end ? smooth(at.end, at.end + 0.6, t) : quiet ? 0 : 1 - smooth(1.2, 2.4, sinceDrop);
    film.show(t, now, cut, {storm, flash: Math.exp(-sinceDrop * 4.2) * 0.7, dim: waking * ending, slow: quiet, full: burning, paint: t >= at.end ? smooth(at.end, at.end + 0.8, t) : 0});
  }};
}
