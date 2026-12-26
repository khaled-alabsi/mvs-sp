// A sport film of real looking photos: one man runs a dead straight desert road through the night, cut on the beat. His steps, the lamps behind him and the
// beams of light on the horizon are the song. A truck roars past him, in the quiet part another man comes running out of the fog, a storm of glowing sand
// breaks loose, and at the end he stands before the first sun.
import {buildCutter, buildFilm, loadPictures} from "../kit/sportfilm-film.js";
import {ATHLETE_DICT, PLACE_LIST} from "../kit/nightsprint-pictures.js";
import {clamp, smooth} from "../kit/song.js";

// Where things lie was read off the pictures: shares of the picture, 0,0 its lower left corner
const RUN_FRONT = [{name: "front-stride", own: [0.503, 0.04], size: 0.84}, {name: "front-stride", own: [0.503, 0.04], size: 0.84, isMirrored: true}];
const SHOT_DICT = {
  eyes: {place: "back-place-b", horizon: 0.523, vanish: 0.5, travel: "along", way: 0.9, poseList: [{name: "eyes", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.5], bounce: 0.006, breath: 0, dust: 0.35, light: 0.62, bodyLight: 1.45,
         viewList: [{rest: [0.5, 0.52, 1.03], push: 0.16}, {rest: [0.5, 0.55, 1.5], push: 0.1, roll: 0.03}], tallPoseList: [{name: "hero-b", own: [0.5, 0.5], isCut: true}], tall: [{rest: [0.505, 0.63, 1.3], push: 0.14}, {rest: [0.505, 0.66, 1.7], push: 0.1, roll: 0.03}]},
  face: {place: "back-place-b", horizon: 0.523, vanish: 0.4, travel: "along", way: 0.9, poseList: [{name: "face", own: [0.5, 0.5], isCut: true}], spot: [0.5, 0.485], bounce: 0.014, breath: 0, dust: 0.5, beams: 1, light: 0.8, bodyLight: 1.25,
         viewList: [{rest: [0.47, 0.52, 1.05], push: 0.12, slide: 0.03}, {rest: [0.55, 0.6, 1.5], push: 0.08, roll: -0.03}], tall: [{rest: [0.53, 0.52, 1.03], push: 0.05}, {rest: [0.55, 0.56, 1.1], push: 0.06, roll: -0.02}]},
  front: {place: "front-place", horizon: 0.485, vanish: 0.505, travel: "along", way: -0.95, poseList: RUN_FRONT, poseBeats: 0.5, stepsABeat: 2, spot: [0.505, 0.075], bounce: 0.022, lean: 0.018, shade: 0.75, dust: 0.75, beams: 0.75,
          viewList: [{rest: [0.505, 0.49, 1.04], push: 0.13}, {rest: [0.505, 0.66, 1.9], push: 0.1, roll: 0.035}, {rest: [0.53, 0.5, 1.1], push: 0.08, slide: -0.05, roll: -0.05}, {rest: [0.505, 0.24, 1.8], push: 0.08}],
          tall: [{rest: [0.505, 0.5, 1.0], push: 0.08}, {rest: [0.505, 0.64, 1.7], push: 0.08, roll: 0.03}, {rest: [0.505, 0.5, 1.04], push: 0.07, roll: -0.04}, {rest: [0.505, 0.29, 1.6], push: 0.07}]},
  back: {place: "back-place-b", horizon: 0.523, vanish: 0.5, travel: "along", way: 1.05, poseList: [{name: "back-stride", own: [0.5, 0.056], size: 0.8}, {name: "back-stride", own: [0.5, 0.056], size: 0.8, isMirrored: true}], poseBeats: 0.5, stepsABeat: 2, spot: [0.503, 0.13],
         bounce: 0.02, lean: 0.015, shade: 0.7, dust: 0.6, beams: 1.3, viewList: [{rest: [0.503, 0.5, 1.03], push: 0.1}, {rest: [0.503, 0.62, 1.6], push: 0.1, roll: -0.03}], tall: [{rest: [0.503, 0.5, 1.0], push: 0.08}, {rest: [0.503, 0.62, 1.45], push: 0.08, roll: -0.03}]},
  // his feet close from behind, on their way down the road: seen from the side they would jump left and right across it
  heels: {place: "back-place-b", horizon: 0.523, vanish: 0.5, travel: "along", way: 1.05, poseList: [{name: "back-stride", own: [0.5, 0.056], size: 0.8}, {name: "back-stride", own: [0.5, 0.056], size: 0.8, isMirrored: true}], poseBeats: 0.5, stepsABeat: 2, spot: [0.503, 0.13],
          bounce: 0.02, lean: 0.01, shade: 0.7, shake: 0.006, dust: 0.9, beams: 1.3, bodyLight: 1.15, viewList: [{rest: [0.503, 0.32, 2.0], push: 0.12}, {rest: [0.503, 0.29, 2.3], push: 0.1, roll: 0.05}], tall: [{rest: [0.503, 0.34, 1.75], push: 0.1}, {rest: [0.503, 0.3, 2.0], push: 0.08, roll: 0.04}]},
  side: {place: "side-place-b",horizon: 0.414, vanish: 0.62, travel: "across", way: 0.62, poseList: [{name: "side-stride", own: [0.51, 0.145]}, {name: "side-pass-c", own: [0.5, 0.046], size: 0.83}], poseBeats: 0.5, spot: [0.5, 0.1], bounce: 0.01, lean: 0.01, shade: 0.55, shadeWide: 0.16,
         dust: 0.85, beams: 0.9, viewList: [{rest: [0.5, 0.5, 1.05], push: 0.08, slide: 0.05}, {rest: [0.55, 0.62, 1.75], push: 0.06, slide: 0.03}, {rest: [0.5, 0.48, 1.06], push: 0.06, roll: 0.06}],
         tall: [{rest: [0.5, 0.5, 1.0], push: 0.05, slide: 0.03}, {rest: [0.55, 0.62, 1.4], push: 0.05}, {rest: [0.5, 0.46, 1.04], push: 0.05, roll: 0.05}], tallSize: 0.8},
  truck: {place: "truck-place", horizon: 0.444, vanish: 0.68, poseList: RUN_FRONT, poseBeats: 0.5, stepsABeat: 2, spot: [0.34, 0.05], bounce: 0.02, lean: 0.018, bodyLight: 1.1, shade: 0.4, shake: 0.013, dust: 0.8, sand: 0.35, lampFlash: 1.6,
          viewList: [{rest: [0.5, 0.5, 1.04], push: 0.13}, {rest: [0.4, 0.62, 1.5], push: 0.12, roll: -0.04}, {rest: [0.76, 0.56, 1.75], push: 0.18, roll: 0.04}],
          tallSize: 0.82, tall: [{rest: [0.385, 0.5, 1.0], push: 0.03}, {rest: [0.36, 0.53, 1.09], push: 0.04, roll: -0.03}, {rest: [0.7, 0.52, 1.02], push: 0.14, roll: 0.03}]},
  breath: {place: "breath-place", horizon: 0.505, vanish: 0.5, poseList: [{name: "breath-c", own: [0.5, 0.045], size: 0.84}], spot: [0.5, 0.1], bounce: 0, breath: 1.5, shade: 0.5, shadeWide: 0.2, shake: 0.0015, dust: 0.12, fog: 0.55, light: 0.85,
           viewList: [{rest: [0.5, 0.5, 1.05], push: 0.12}, {rest: [0.5, 0.68, 2.0], push: 0.12}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.12}, {rest: [0.5, 0.67, 1.8], push: 0.1}]},
  other: {place: "other-man", horizon: 0.41, vanish: 0.503, poseList: [], walker: [0.5026, 0.066, 0.3], poseBeats: 0.5, stepsABeat: 2, bounce: 0.006, shake: 0.001, dust: 0.1, fog: 0.4, light: 0.9, viewList: [{rest: [0.503, 0.45, 1.04], push: 1.1}], tall: [{rest: [0.503, 0.47, 1.0], push: 0.95}]},
  cry: {place: "cry-place", horizon: 0.5, vanish: 0.5, poseList: [{name: "cry", own: [0.5, 0.0], isCut: true}], spot: [0.5, -0.02], bounce: 0.012, breath: 0.6, shake: 0.011, dust: 0.9, sand: 0.5, lampFlash: 0.8,
        viewList: [{rest: [0.5, 0.5, 1.05], push: 0.14}, {rest: [0.5, 0.66, 1.55], push: 0.12, roll: 0.05}, {rest: [0.52, 0.55, 1.2], push: 0.1, roll: -0.06}], tall: [{rest: [0.5, 0.52, 1.03], push: 0.08}, {rest: [0.5, 0.64, 1.35], push: 0.08, roll: 0.04}, {rest: [0.5, 0.55, 1.08], push: 0.08, roll: -0.05}]},
  sunrise: {place: "sunrise-place", horizon: 0.514, vanish: 0.5, poseList: [{name: "sunrise", own: [0.5, 0.05], size: 0.62}], lamp: 0.2, spot: [0.5, 0.26], bounce: 0, breath: 0.9, shade: 0.6, shake: 0.002, dust: 0.5, beams: 0, viewList: [{rest: [0.5, 0.5, 1.04], push: 0.1}], tall: [{rest: [0.5, 0.5, 1.0], push: 0.08}]},
};

export async function buildNightsprint({renderer, song}) {
  const film = buildFilm({renderer, song, shotDict: SHOT_DICT, ...await loadPictures("nightsprint", PLACE_LIST, ATHLETE_DICT)});
  const cutter = buildCutter(film.beatList), {findBeat, fill} = cutter;

  // 1. The song's own turns: it is loud for eight seconds and holds its breath for four, over and over; the times are where its parts change
  const turnList = song.parts.map((part) => findBeat(part.t));
  const turn = (t) => turnList.reduce((best, one) => (Math.abs(one - t) < Math.abs(best - t) ? one : best), turnList[0]);
  const at = {drop: turn(3.2), hold1: turn(25.2), run2: turn(29.2), verse1: turn(38), hold2: turn(50.8), run3: turn(54.8), far: turn(63.6), lamps: turn(76.4), truck: turn(80.4), tired: turn(89.2), fog: turn(93.6), storm: turn(105.6),
              hold3: turn(114.8), run4: turn(118.8), hold4: turn(127.6), run5: turn(131.6), hold5: turn(140.4), rush: turn(144.4), hold6: turn(152.8), storm2: turn(157.2), last: turn(166), sun: turn(170)};
  fill(0, at.drop, 99, ["eyes"]);
  fill(at.drop, at.hold1, 8, ["front", "side", "front", "heels", "side", "front", "back"]);
  fill(at.hold1, at.run2, 99, ["face"]);
  fill(at.run2, at.verse1, 6, ["front", "side", "front", "heels"]);
  fill(at.verse1, at.hold2, 8, ["back", "front", "heels", "face"]);
  fill(at.hold2, at.run3, 99, ["eyes"]);
  fill(at.run3, at.far, 6, ["side", "front", "back", "front"]);
  fill(at.far, at.lamps, 8, ["back", "face", "side", "heels"]);
  fill(at.lamps, at.truck, 99, ["front:0"]);
  fill(at.truck, at.tired, 7, ["truck", "truck", "truck"]);
  fill(at.tired, at.fog, 99, ["breath"]);
  const asked = findBeat(at.fog + 3.6);
  fill(at.fog, asked, 99, ["breath"]);
  fill(asked, at.storm, 99, ["other"]);
  fill(at.storm, at.hold3, 6, ["cry", "front", "cry", "side"]);
  fill(at.hold3, at.run4, 99, ["eyes"]);
  fill(at.run4, at.hold4, 6, ["front", "heels", "side", "front"]);
  fill(at.hold4, at.run5, 99, ["face"]);
  fill(at.run5, at.hold5, 6, ["side", "front", "heels", "side"]);
  fill(at.hold5, at.rush, 99, ["back"]);
  fill(at.rush, at.hold6, 2, ["front", "eyes", "side", "heels", "front", "face", "cry", "side"]);
  fill(at.hold6, at.storm2, 99, ["face"]);
  fill(at.storm2, at.last, 5, ["cry", "front", "side", "cry", "front"]);
  fill(at.last, at.sun, 99, ["back"]);
  fill(at.sun, song.seconds + 1, 999, ["sunrise"]);

  // 2. The great moments: each begins on its first beat with the lamp in the lens
  const stormList = [[at.storm, at.hold3], [at.storm2, at.last]], blowList = [at.drop, at.run2, at.run3, at.truck, at.storm, at.run4, at.run5, at.rush, at.storm2, at.sun];
  const near = (t, from, to, soft = 0.4) => smooth(from - 0.02, from + 0.05, t) * (1 - smooth(to - soft, to, t));

  return {facts: () => ({at, cuts: cutter.cutList.map((cut) => `${cut.from.toFixed(1)} ${cut.name}${cut.view}`).join(", ")}), draw(t, now) {
    const cut = cutter.cutList.findLast((one) => one.from <= t) ?? cutter.cutList[0];
    const storm = Math.max(...stormList.map(([from, to]) => near(t, from, to))), blow = Math.max(0, ...blowList.map((from) => (t >= from ? Math.exp(-(t - from) * 4.2) : 0)));
    // the truck's lamps come nearer and nearer behind him until they fill the lens
    const nearing = t >= at.lamps && t < at.truck ? clamp((t - at.lamps) / (at.truck - at.lamps)) ** 3 : 0;
    const waking = t < at.drop ? 0.12 + 0.75 * smooth(0, at.drop, t) + 0.35 * now.kick : 1;
    const ending = 1 - smooth(song.seconds - 1.6, song.seconds - 0.2, t);
    film.show(t, now, cut, {storm, flash: blow * (t >= at.sun ? 0.35 : 0.85) + nearing * 0.9, dim: waking * ending, slow: t >= at.fog && t < at.storm ? 1 : 0, paint: t >= at.sun ? smooth(at.sun + 1.5, at.sun + 3, t) : 0});
  }};
}
