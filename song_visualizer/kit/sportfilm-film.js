// A sport film: photos of one athlete, each a small stage of place, athlete and air, cut on the beat. A song's scene says what its shots are and when each
// comes; this file loads the pictures, moves the eye, changes the poses on the beat and lays the light on.
import * as THREE from "three";
import {buildAir} from "./sportfilm-air.js";
import {buildAthlete} from "./sportfilm-athlete.js";
import {buildLampLight} from "./sportfilm-lamps.js";
import {BARS, buildPlace} from "./sportfilm-place.js";
import {buildMovingScene, findSceneTime} from "./sportfilm-scene.js";
import {PICTURE_SHAPE, buildViewUniforms} from "./sportfilm-view.js";
import {clamp, countPacedBeats, findBeatShare, mix} from "./song.js";
import {buildStage} from "./stage.js";

const LOW_SHARE = 0.03, HIGH_SHARE = 0.86;      // the part of the sounds the beams show, from the kick to the hats
const POSE_SMEAR = {along: [0.004, 0.034], across: [0.05, 0.008], none: [0.004, 0.014]};      // the way limbs go when a pose changes, in shares of the picture
const SCENE_NEAR = 0.86;                        // how much of the eye's way a moving scene goes along (sportfilm-scene.js)

// Half of the picture's height that is seen at this closeness
function findHalfHeight(zoom, frameShape) {
  return (0.5 * Math.min(1, PICTURE_SHAPE / frameShape)) / zoom;
}

// A view's middle, moved just so far that its slide, its roll and the shake never look past the edge of a moving scene: past it only the last row of the clip goes on
function keepInside({rest: [x, y, zoom], slide = 0, roll = 0}, frameShape) {
  const spare = 0.008, half = findHalfHeight(zoom, frameShape), lean = Math.abs(roll);
  const halfWide = (half * (frameShape + lean)) / PICTURE_SHAPE + Math.abs(slide) * 0.5 * SCENE_NEAR + spare, halfHigh = half * (1 + frameShape * lean) + spare;
  const hold = (place, room) => (room >= 0.5 ? 0.5 : clamp(place, room, 1 - room));

  return [hold(x, halfWide), hold(y, halfHigh), zoom];
}

async function loadPicture(effect, name) {
  const picture = await new THREE.TextureLoader().loadAsync(new URL(`../assets/${effect}-${name}.webp`, import.meta.url).href);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  picture.wrapS = picture.wrapT = THREE.MirroredRepeatWrapping;       // ground that slides out on one side comes back on the other

  return picture;
}

// `placeList` and `athleteDict` are what pack_sport_pictures.py wrote
export async function loadPictures(effect, placeList, athleteDict) {
  const nameList = [...placeList, ...Object.keys(athleteDict)];
  const pictureList = await Promise.all(nameList.map((name) => loadPicture(effect, name)));
  const placeDict = {}, bodyDict = {};
  nameList.forEach((name, number) => {
    if (number < placeList.length) placeDict[name] = pictureList[number];
    else bodyDict[name] = {picture: pictureList[number], ...athleteDict[name]};
  });

  return {placeDict, bodyDict};
}

// The pictures and moving scenes the shots name and the film does not have: such a shot would be drawn black. Each list or dict holds what is packed, by name
export function findMissingPictures(shotDict, {placeDict = {}, bodyDict = {}, movingDict = {}}) {
  return Object.entries(shotDict).flatMap(([name, shot]) => {
    const placeNames = shot.scene ? [] : [shot.place, shot.tallPlace, shot.lit], poseNames = [...(shot.poseList ?? []), ...(shot.tallPoseList ?? [])].map((pose) => pose.name);
    return [...placeNames.filter((one) => one && !placeDict[one]), ...poseNames.filter((one) => !bodyDict[one]), ...[shot.scene, shot.tallScene].filter((one) => one && !movingDict[one])]
      .map((one) => `${name}: ${one} is not packed`);
  });
}

// How high each beam stands: a sound shoots up at once and sinks slowly
function readBeams(song, t) {
  return Array.from({length: BARS}, (_, place) => {
    const share = mix(LOW_SHARE, HIGH_SHARE, place / (BARS - 1));
    let height = 0;
    for (let back = 0; back < 6; back += 1) height = Math.max(height, song.bandAt(Math.max(0, t - back * 0.045), share) * (1 - back * 0.13));
    return 1.15 * clamp(height) ** 1.6;
  });
}

// `shotDict` holds the film's shots by name:
//   place, tallPlace, horizon, vanish the empty place, another photo for a tall frame where the first one is too wide for it, and where its road ends
//   travel, way                       how the ground goes: "along", "across" or "none", and how far for each second of the song (below 0 it flees from us)
//   poseList                          the athlete's poses in turn, each {name, own, size, isMirrored, isCut}; a new one every `poseBeats` beats; `tallPoseList` in its place for a tall frame
//   spot, bounce, shade               where the feet stand, how high a step lifts the athlete, how dark the shadow is
//   viewList                          the views to choose from, each {rest: [x, y, closeness], push, slide, roll}; `tall` in its place for a tall frame
//   dust, fog, sand, beams, light     how much of each is in the air
//   lit, seats                        the same photo with a light on every seat, and [lowest row, highest row, how much they shine]: the seats are the equalizer
//   lamps                             the lamps `lit` shows, from find_lamps.py: each one burns whole with its own sound. Give it whenever the lights are single lamps
//   curtain                           the lights are a sky: how softly each part of it fades out upwards, in shares of its height (0.3 for northern lights)
//   fan                               the lights lie in rows up a hill that would meet in a point over `vanish`, so high above the picture's bottom: each sound climbs its own rows
//   isLanes                           the lights are the lines of a track that run to one point: each line is a sound, and its light shoots towards us
//   stairs                            the lights lie on the edges of steps or on ropes: each one is a sound, the deep ones below; [half the width of the lowest lit one, of the
//                                     highest, how softly the light ends above and below them (left out: at once)]
//   depth                             the lights stand one behind the other down to one point: each row is a sound, the deep ones near us, and `lit` takes the photo's place
//                                     there; [how far from the point the nearest lights are, the farthest, how many times wider than high a frame of lights is], in shares of the height
//   walker                            somebody far off who is part of the photo: [middle, half width, feet]; he takes a step every `poseBeats` beats
//   lamp                              how much brighter the lights in the photo burn on a kick (1 when it is left out)
//   paintSpot                         where the name lies on the ground: [how far off it starts, how long, how wide]; the picture's lower edge is 0.5 / horizon off
//   paintGlow                         how light the name's paint is where the ground is black (0.25 when it is left out)
//   scene, play, tallScene            a moving scene in place of photo and athlete, and how it follows the beats (`findSceneTime`); another one for a tall frame
//                                     `play.paces`: [quiet, loud], how many beats of its path go by on one beat of the song in its quiet and in its fast parts: the runner gets
//                                     faster when the music does, also inside a shot. Such a scene is played softly where it is slowed down
//   isTopHeld                         a moving scene whose upper edge stays in the picture however close the eye comes: for a head that nearly touches it. Give its views no roll
//   light, tint                       how bright the shot is, and how much [red, green, blue] of a moving scene stays: a clip filmed by day looks like night with them
// `glowFrom`: how bright a thing must be before it glows, higher for an athlete in white clothes. `movingDict`: the moving scenes loadScenes gives. `airColour`: the light on dust, sand and in the lens; `edgeColour`: the light from behind on the athlete's edges, each [red, green, blue]
export function buildFilm({renderer, song, shotDict, placeDict, bodyDict, movingDict = {}, glow = 0.32, glowFrom = 0.78, airColour = [1, 0.5, 0.17], edgeColour = [1, 0.45, 0.12]}) {
  const missingList = findMissingPictures(shotDict, {placeDict, bodyDict, movingDict});
  if (missingList.length) throw new Error(`the film has no picture for these shots: ${missingList.join(", ")}`);
  const stage = buildStage(renderer, {fov: 40, glow, glowRadius: 0.5, glowFrom, background: 0x000000, contrast: 0.16});
  const size = renderer.getSize(new THREE.Vector2()), isTall = size.y > size.x;
  const view = buildViewUniforms(size.x / size.y);
  const place = buildPlace(view), moving = buildMovingScene(view), athlete = buildAthlete(view), air = buildAir(view);
  air.material.uniforms.warm.value.setRGB(...airColour);
  athlete.children.forEach((figure) => figure.material.uniforms.edgeColour.value.setRGB(...edgeColour));
  stage.scene.add(place, moving, athlete, air);
  const beatList = song.buildPulse().map((beat) => beat.t), fastList = song.findFastBeats();
  const poseDict = Object.fromEntries(Object.entries(shotDict).map(([name, shot]) => [name, ((isTall ? shot.tallPoseList : null) ?? shot.poseList ?? []).map((pose) => ({...pose, ...bodyDict[pose.name], size: (pose.size ?? 1) * (isTall ? shot.tallSize ?? 1 : 1)}))]));
  const lampDict = Object.fromEntries(Object.entries(shotDict).filter(([, shot]) => shot.lamps).map(([name, shot]) => [name, buildLampLight(shot.lamps, shot)]));

  // `cut`: {name, from, to, view, storm, light}; `extra` is what the scene adds at this moment
  return {isTall, beatList, show(t, now, cut, {flash = 0, paint = 0, dim = 1, storm = 0, slow = 0, full = 0} = {}) {
    const shot = shotDict[cut.name], poseList = poseDict[cut.name], age = t - cut.from, share = clamp(age / (cut.to - cut.from));
    const viewList = (isTall ? shot.tall : null) ?? shot.viewList, eye = viewList[cut.view % viewList.length];
    const loud = clamp(now.intensity), strike = now.kick * (0.45 + 0.55 * loud);

    // 1. The beat, and the pose that stands now
    const beatPlace = Math.max(0, beatList.findLastIndex((beat) => beat <= t)), step = (beatList[beatPlace + 1] ?? t + 0.4) - beatList[beatPlace];
    const beatShare = findBeatShare(beatList, t);
    const poseBeats = shot.poseBeats ?? 1, count = Math.floor(beatShare / poseBeats + 1e-6), sinceBeats = beatShare - count * poseBeats;
    const pose = poseList[count % (poseList.length || 1)], before = age > sinceBeats * step ? poseList[(count + poseList.length - 1) % (poseList.length || 1)] : null;
    const stepShare = (beatShare * (shot.stepsABeat ?? 1)) % 1, lift = Math.sin(Math.PI * stepShare) * (shot.bounce ?? 0);

    // 2. The eye: it jumps in at a cut and settles, pushes in slowly, and every kick throws it
    const punch = 0.13 * Math.exp(-age * 9), shake = (strike * (shot.shake ?? 0.004) + storm * 0.0035) * (1 - slow);
    const isTopHeld = shot.scene && shot.isTopHeld, [x, y, zoom] = eye.rest, closer = (eye.push ?? 0.08) * share + punch + strike * 0.018 + 0.004;
    const rise = isTopHeld ? (findHalfHeight(zoom, size.x / size.y) * (1 - 1 / (1 + closer * SCENE_NEAR))) / SCENE_NEAR : 0;       // as much as the push takes off the upper edge
    view.rest.value.set(...(shot.scene ? keepInside({...eye, rest: [x, isTopHeld ? 1 : y, zoom]}, size.x / size.y) : eye.rest));
    view.drift.value.set((eye.slide ?? 0) * (share - 0.5) + Math.sin(t * 61) * shake + Math.sin(t * 0.7) * 0.003, Math.cos(t * 73) * shake + Math.sin(t * 0.9) * 0.002 + rise, closer);
    view.roll.value = (eye.roll ?? 0) * (1 - 0.5 * share) + Math.sin(t * 47) * shake * 1.5;

    // 3. The layers
    const going = {travel: shot.travel ?? "none", way: now.way * (shot.way ?? 0), haste: (shot.way ? Math.sign(shot.way) : 0) * (0.05 + 0.13 * loud) * (1 - slow), horizon: shot.horizon ?? 0.5, vanish: shot.vanish ?? 0.5};
    const lit = (shot.light ?? 1) * dim * (0.72 + 0.3 * loud + 0.2 * strike);
    const turning = 1 - Math.exp(-sinceBeats * step * 60), turned = count % 2 ? turning : 1 - turning;
    // a moving scene covers the photo; it starts anew at each cut, and a cut lies on a beat
    const scene = movingDict[(isTall ? shot.tallScene : null) ?? shot.scene], cutBeat = beatList.findLastIndex((beat) => beat <= cut.from + 0.02), nextBeat = beatList.findLastIndex((beat) => beat <= cut.to + 0.02);
    // the moments that are smeared into one frame all show the clip's picture of the frame's own time: two of them over each other are two faces
    const filmTime = Math.max(now.frameTime ?? t, cut.from), fromBeat = Math.max(0, cutBeat), passed = findBeatShare(beatList, filmTime) - fromBeat;
    const play = (isTall ? shot.tallPlay : null) ?? shot.play ?? {};
    const paced = play.paces ? countPacedBeats(fastList, fromBeat, passed, play.paces) : {count: passed, pace: 1};
    moving.show({scene, second: scene ? findSceneTime(play, paced.count, filmTime - cut.from, Math.max(1, nextBeat - fromBeat)) : 0, isSoft: play.isSoft || paced.pace < 1, light: lit, kick: strike * (shot.lamp ?? 1), tint: shot.tint});
    place.visible = !scene;
    const barList = !scene && (shot.beams || shot.seats) ? readBeams(song, t) : null, lampLight = scene ? null : lampDict[cut.name];
    if (lampLight) lampLight.show(barList, full);
    if (!scene) place.show({picture: placeDict[(isTall ? shot.tallPlace : null) ?? shot.place], t, ...going, walker: shot.walker, turned, walkerBob: shot.walker ? lift : 0, litPicture: placeDict[shot.lit], lampLight: lampLight?.picture, seats: shot.seats, isLanes: shot.isLanes, curtain: shot.curtain, fan: shot.fan, stairs: shot.stairs, depth: shot.depth, full, barList, beams: (shot.beams ?? 0) * dim, lamp: strike * (shot.lamp ?? 1), light: lit, foot: shot.spot ? [...shot.spot, shot.shadeWide ?? 0.12] : null,
                shade: (shot.shade ?? 0) * (1 - lift * 14), paint, paintSpot: (isTall ? shot.tallPaintSpot : null) ?? shot.paintSpot, paintGlow: shot.paintGlow});
    athlete.show({pose, before, since: Math.min(sinceBeats * step, 9), way: POSE_SMEAR[going.travel], spot: shot.spot ?? [0.5, 0.5], bob: lift, lean: (shot.lean ?? 0) * Math.sin(Math.PI * 2 * beatShare / 2), breath: (shot.breath ?? 0.3) * (0.5 - 0.5 * Math.cos(t * 2.4)),
                  edge: 0.18 + strike * 1.25 + storm * 0.4, light: lit * (shot.bodyLight ?? 1)});
    air.show({t, ...going, dust: (shot.dust ?? 0.5) * (0.25 + 0.75 * loud) + storm * 0.7, fog: shot.fog ?? 0, sand: (shot.sand ?? 0) + storm * 0.6, beat: strike, flash: flash + (shot.lampFlash ?? 0) * strike * 0.2});
    stage.bloom.strength = glow * (0.7 + 0.6 * strike) + flash * 0.4 + storm * 0.08;
    stage.render(t, now.snare * 0.3 * loud + Math.exp(-age * 12) * 0.7 + flash * 0.4);
  }};
}

// Cuts a stretch of the song into shots: a new one every `beats` beats, the names in turn. Every name counts how often it came, so its view is another one each time
export function buildCutter(beatList) {
  const cutList = [], timesDict = {};
  // "front" takes the shot's next view, "front:0" its first one
  const add = (asked, from, to) => {
    const [name, view] = asked.split(":");
    if (view === undefined) timesDict[name] = (timesDict[name] ?? -1) + 1;
    cutList.push({name, from, to, view: view === undefined ? timesDict[name] : Number(view)});
  };
  const findBeat = (t) => beatList.reduce((best, beat) => (Math.abs(beat - t) < Math.abs(best - t) ? beat : best), beatList[0]);

  return {cutList, findBeat, fill(from, to, beats, nameList) {
    let at = from, number = 0;
    while (at < to - 0.05) {
      // "ahead/4" lasts 4 beats, whatever the others of its row last
      const [asked, ownBeats] = nameList[number % nameList.length].split("/");
      const next = beatList[beatList.findIndex((beat) => beat > at - 0.02) + Number(ownBeats ?? beats)] ?? to, until = to - next < 0.7 ? to : next;
      add(asked, at, until);
      at = until;
      number += 1;
    }
  }};
}
