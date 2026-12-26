// A giant athlete before a wall of fire that is an equalizer, in a small night gym at his feet. In the intro every note lights one flame; before each drop
// the fire and his chest draw in, and on its first beat everything bursts out and two beams shoot from his eyes. Now and then he takes a fighting pose or
// roars. In the quiet part the fire dies and only his breath and his eyes are left. Three great moments change the whole picture, in an order chance
// picks: the fire turns to a white furnace, his beams cut the flames off, or all iron of the gym leaves the floor.
import * as THREE from "three";
import {buildFireWall, TONGUES} from "../kit/sportgiant-fire.js";
import {buildGiant} from "../kit/sportgiant-figure.js";
import {buildEyeBeams, findSweep} from "../kit/sportgiant-beams.js";
import {buildBreath} from "../kit/sportgiant-breath.js";
import {buildGym} from "../kit/sportgiant-gym.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const FLOOR = -11;              // where the fire stands and the picture ends
const BEAM_EVERY_BEATS = 16;    // two beams lie at least four bars apart, so each one stays an event
const BEAM_BEATS = 6;           // how long they burn
const WARN_BEATS = 4;           // the eyes glow up one bar before
const POSE_AFTER_BEATS = 8;     // so long after a beam began he takes a pose: the beam is gone by then
const POSE_BEATS = 6;           // how long he keeps it
const POSE_EVERY_BEAMS = 2;     // only after every second beam, or it is no surprise any more
const PULL_BEATS = 3;           // so long before a drop the fire draws in
const SHOT_BEATS = 8;           // how long the eye keeps one view between two events
const BREATH_BEATS = 8;         // in for five beats, out for three: a big man between two sets
const GREAT_APART = 24;         // seconds between two great moments
const NOTE_LEAST = 1.8;         // how much all sounds together must rise for a note of the intro, set on this song's cowbell
const SCAR_SECONDS = 4.6;       // so long a cut in the fire is seen

// The notes of a part with no drums: the moments at which many sounds rise at once
function findNotes(song, until) {
  const riseList = [];
  for (let frame = 1; frame < Math.min(until * song.fps, song.frames); frame += 1) {
    riseList.push(song.bands[frame].reduce((sum, value, band) => (band < 8 ? sum : sum + Math.max(0, value - song.bands[frame - 1][band])), 0));
  }

  return riseList.flatMap((rise, place) => (rise > NOTE_LEAST && rise === Math.max(...riseList.slice(Math.max(0, place - 4), place + 5)) ? [(place + 1) / song.fps] : []));
}

export function buildSportgiant({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.5, glowRadius: 0.55, glowFrom: 0.72, background: 0x020102, tallWider: 1.0, contrast: 0.25});
  const {scene, camera, isTall} = stage;

  // 1. The song's plan: where the fire breaks out, the quiet part, the end, and the great moments
  const beatList = song.buildPulse().map((beat) => beat.t);
  const spanList = song.findExtremeSpans(0.85), isLoudAt = (t) => spanList.some((span) => t >= span.from - 1 && t < span.to - 2);
  const liftList = song.findLiftBeats().filter((one) => isLoudAt(one.t + 1.5));
  const ignition = liftList[0].t, ending = song.parts.at(-1).t;
  const quietest = Math.min(...song.parts.map((part) => part.level)), loudest = Math.max(...song.parts.map((part) => part.level));
  const quietPart = song.parts.filter((part) => part.t > ignition && part.t < ending).reduce((least, part) => (part.level < least.level ? part : least));
  const quiet = {from: quietPart.t, to: liftList.find((one) => one.t > quietPart.t + 2)?.t ?? quietPart.t};
  const greatPlaceList = [];
  for (const {t} of [...liftList].sort((one, two) => two.lift - one.lift)) {
    if (t > quiet.to + 12 && t < ending - 13 && greatPlaceList.length < 3 && greatPlaceList.every((other) => Math.abs(other - t) >= GREAT_APART)) greatPlaceList.push(t);
  }
  const kindList = ["furnace", "cut", "iron"].map((kind) => [random(), kind]).sort(([one], [two]) => one - two).map(([, kind]) => kind);
  const greatList = greatPlaceList.sort((one, two) => one - two).map((from, number) => ({kind: kindList[number], from, to: liftList.find((one) => one.t > from + 12 && one.t < from + 17)?.t ?? beatList.find((beat) => beat >= from + 14.6)}));
  const greatAt = (t, kind) => greatList.find((great) => great.kind === kind && t >= great.from && t < great.to);

  // 2. When the beams burn: exactly on every drop and every lift of the music, and between two far lifts on the loudest bar of a loud part
  const powerFrom = (place) => [0, 1, 2, 3].reduce((sum, next) => sum + song.read(song.loudness, (beatList[place + next] ?? 0) + 0.1), 0);
  const placeList = liftList.map((one) => beatList.indexOf(one.t));
  for (let number = 0; number < placeList.length; number += 1) {
    const from = placeList[number] + BEAM_EVERY_BEATS, to = Math.min(placeList[number + 1] ?? Infinity, beatList.length) - BEAM_EVERY_BEATS;
    const freeList = [];
    for (let place = from; place <= Math.min(to, from + 8); place += 4) if (isLoudAt(beatList[place])) freeList.push(place);
    if (freeList.length) placeList.splice(number + 1, 0, freeList.reduce((best, place) => (powerFrom(place) > powerFrom(best) ? place : best)));
  }
  const beamList = [], poseList = [];
  const buildBeamAt = (place) => ({from: beatList[place], to: beatList[place + BEAM_BEATS], warn: beatList[Math.max(0, place - WARN_BEATS)], side: random() < 0.5 ? -1 : 1});
  placeList.forEach((place, number) => {
    const until = beatList[placeList[number + 1] - 1] ?? song.seconds, great = greatList.find((one) => beatList[place] >= one.from && beatList[place] < one.to);
    // the iron hangs in the air by itself: only the beams that lift it
    if (great?.kind === "iron" && beatList[place] > great.from) return;
    beamList.push(buildBeamAt(place));
    const poseEnd = beatList[place + POSE_AFTER_BEATS + POSE_BEATS];
    if (great?.kind !== "cut" && number % POSE_EVERY_BEAMS === 0 && poseEnd < until && isLoudAt(poseEnd)) poseList.push({from: beatList[place + POSE_AFTER_BEATS], to: poseEnd, pose: poseList.length % 2 ? "roar" : "fight"});
  });
  // the beams that cut the fire come back every two bars
  for (const great of greatList.filter((one) => one.kind === "cut")) {
    for (let place = beatList.indexOf(great.from) + 8; beatList[place + BEAM_BEATS] < great.to; place += 8) if (!beamList.some((beam) => Math.abs(beam.from - beatList[place]) < 1)) beamList.push(buildBeamAt(place));
  }
  beamList.sort((one, two) => one.from - two.from);
  const cutBeamList = beamList.filter((beam) => greatAt(beam.from, "cut"));

  // 3. The intro lights one flame a note, from the sides inwards; the end puts them out the same way
  const noteList = findNotes(song, ignition);
  const orderList = Array.from({length: TONGUES}, (_, place) => ({place, rank: Math.min(place, TONGUES - 1 - place) + random() * 6})).sort((one, two) => one.rank - two.rank).map(({place}) => place);
  const lightList = Array.from({length: TONGUES}, () => []);
  noteList.forEach((t, number) => lightList[orderList[number % TONGUES]].push(t));
  const outList = orderList.map((_, place) => ending + 0.2 + (orderList.indexOf(place) / TONGUES) * 2.3);
  const quietBar = (quiet.to - quiet.from) / 4;
  const readFlame = (t) => (place) => {
    if (t < ignition) {
      const last = lightList[place].findLast((one) => one <= t);
      if (last === undefined) return {lit: 0, least: 0};
      const flare = Math.exp(-(t - last) * 2.6);
      return {lit: 0.62 + 0.6 * flare, least: 0.12 + 0.5 * flare};
    }
    if (t >= quiet.from && t < quiet.to) {
      // the fire dies at once, and one pair of flames comes back a bar, far out at the sides
      const pair = Math.min(place, TONGUES - 1 - place), back = quiet.from + quietBar * (pair + 1), dying = Math.exp(-(t - quiet.from) * 7);
      return {lit: Math.max(dying, pair < 4 ? smooth(back, back + 0.25, t) * 0.8 : 0), least: 0.14 * smooth(back, back + 0.1, t)};
    }
    if (t >= ending) return {lit: 1 - smooth(outList[place], outList[place] + 0.35, t), least: 0};
    return {lit: 1, least: 0};
  };

  // 4. The fire far behind him, wider than the picture, so its ends are never seen; the gym, the giant, his beams and his breath
  const wall = buildFireWall(isTall ? 26 : 62, 32);
  wall.position.set(0, FLOOR - 1.5, -9);
  const gym = buildGym(renderer, random, isTall);
  const frame = isTall ? {top: 13.6, bottom: -13.4} : {top: 11.1, bottom: -9.6};       // his hood under the frame's upper edge, his elbows below its lower one
  const giant = buildGiant({...frame, isTall, view: renderer.getSize(new THREE.Vector2())});
  const beams = buildEyeBeams(), breathAir = buildBreath();

  // 5. Sparks that burst out of the fire on the strong kicks, and in the furnace white ones that fly at the viewer
  const sparkList = song.pickHits(song.kicks, 0.22, 0.45).filter((kick) => kick.t > ignition - 0.1 && !(kick.t > quiet.from && kick.t < quiet.to) && !greatAt(kick.t, "furnace")).map((kick) => ({
    t: kick.t, x: (random() - 0.5) * (isTall ? 13 : 30), y: FLOOR + random() * 3, z: -5 + random() * 9, colour: 0xff7a1c,
    count: Math.round(14 + kick.s * 46), speed: 9 + kick.s * 10, life: 1.5, size: 0.17, lift: 1.7}));
  const sparks = buildSparks(sparkList, random, {drag: 1.3, fall: -1.6, drift: [0.4, 1.2, 0]});
  const furnace = greatList.find((one) => one.kind === "furnace");
  const stormList = furnace ? beatList.filter((beat) => beat >= furnace.from && beat < furnace.to).map((beat) => ({
    t: beat, x: (random() - 0.5) * (isTall ? 12 : 34), y: FLOOR + 2 + random() * 9, z: -8, colour: 0x8fc4ff, count: 90, speed: 15, life: 1.9, size: 0.2, lift: 0.9})) : [];
  const storm = buildSparks(stormList, random, {drag: 0.8, fall: -1.2, drift: [0, 1.5, 13]});
  scene.add(wall, gym, giant, beams, breathAir, sparks, storm);

  // 6. The views. Each shows his whole hood; `top` is the height in the scene that lies at the picture's upper edge
  const reach = Math.tan((20 * Math.PI) / 180), top = frame.top + 0.45;
  const VIEW = isTall
    ? {full: {far: 34, eyeY: -3.5}, chest: {far: 28, eyeY: -1}, face: {far: 22.5, eyeY: 3}, left: {far: 28, eyeY: -4, aside: -5, roll: 0.035}, right: {far: 28, eyeY: -4, aside: 5, roll: -0.035}}
    : {full: {far: 28, eyeY: -3.5}, chest: {far: 22, eyeY: -2.5}, face: {far: 17, eyeY: 2.5}, left: {far: 21.5, eyeY: -5, aside: -7, roll: 0.05}, right: {far: 21.5, eyeY: -5, aside: 7, roll: -0.05}};
  const shotList = [], cut = (from, to, view, isPush = true) => { if (to > from + 0.05) shotList.push({from, to, view, isPush}); };
  const firstKick = song.findLiftBeats()[0].t < ignition - 3 ? song.findLiftBeats()[0].t : ignition / 2;
  cut(0, firstKick, "face");
  cut(firstKick, ignition, "chest");
  const eventList = [...beamList.map((beam) => ({from: beam.from, to: beatList[beatList.indexOf(beam.from) + SHOT_BEATS]})), ...poseList].sort((one, two) => one.from - two.from);
  let turnOfView = 0;
  const fill = (from, to) => {
    // between two events the view changes every two bars, never twice the same one
    for (let at = from; at < to - 0.1;) {
      const next = beatList[beatList.findIndex((beat) => beat >= at - 0.05) + SHOT_BEATS] ?? to, until = to - next < 1.6 ? to : next;
      cut(at, until, ["chest", "left", "face", "right"][turnOfView % 4]);
      turnOfView += 1;
      at = until;
    }
  };
  let at = ignition;
  const fillTo = (to) => {
    const stopList = [[quiet.from, quiet.to], [ending, song.seconds + 1]];
    for (const [from, until] of stopList) if (at < from + 0.01 && to > from) { fill(at, from); cut(from, until, "face"); at = until; }
    if (to > at) { fill(at, to); at = to; }
  };
  for (const event of eventList) { fillTo(event.from); if (event.to > at) { cut(at, event.to, "full"); at = event.to; } }
  fillTo(song.seconds + 1);

  return {facts: () => ({ignition, quiet, ending, notes: noteList.length, greatList, beamList: beamList.map((beam) => +beam.from.toFixed(2)), poseList: poseList.map((pose) => `${pose.from.toFixed(2)} ${pose.pose}`),
                         shotList: shotList.map((shot) => `${shot.from.toFixed(1)} ${shot.view}`)}), draw(t, now) {
    // how much of the song's strength is there now, seen over a second, so the fire grows and does not flicker on and off
    const near = (song.read(song.intensity, t) + song.read(song.intensity, t - 0.4) + song.read(song.intensity, t + 0.4)) / 3;
    const level = song.parts[now.partIndex].level;
    const isQuiet = t >= quiet.from && t < quiet.to;
    const strength = clamp((level - quietest) / Math.max(0.01, loudest - quietest)) * smooth(0.05, 0.4, near) * (isQuiet ? 0.15 : 1);
    const beam = beamList.find((one) => t >= one.warn && t < one.to + 0.5 && !(t < one.from && beamList.some((other) => t >= other.from && t < other.to)));
    const warn = beam ? smooth(beam.warn, beam.from, t) * (1 - smooth(beam.to, beam.to + 0.5, t)) : 0;
    const burn = beam && t >= beam.from ? 1 - smooth(beam.to - 0.15, beam.to + 0.1, t) : 0;

    // before a drop everything draws in, and on its first beat it bursts out
    const drop = liftList.find((one) => t < one.t && t > one.t - 3), lastDrop = liftList.findLast((one) => one.t <= t);
    const pullFrom = drop ? beatList[Math.max(0, beatList.indexOf(drop.t) - PULL_BEATS)] : 0;
    const pull = drop ? smooth(pullFrom, drop.t - 0.12, t) * (drop.t === ignition ? 0.6 : 1) : 0;
    const burst = lastDrop ? Math.exp(-(t - lastDrop.t) * 2.2) : 0;

    // the last change of his pose: into it or back out of it. A burst of light hides the change
    const posed = poseList.find((one) => t >= one.from && t < one.to);
    const change = Math.max(0, ...poseList.flatMap((one) => [one.from, one.to]).filter((moment) => moment <= t));
    const since = change ? t - change : 99;
    const flash = Math.exp(-since * 11) + (burn ? 0.45 * Math.exp(-(t - beam.from) * 12) : 0) + (poseList.some((one) => t < one.from && one.from - t < 0.07) ? 0.5 : 0);

    // the great moments
    const inFurnace = greatAt(t, "furnace"), inIron = greatAt(t, "iron");
    const blue = inFurnace ? 1 - smooth(inFurnace.to - 0.12, inFurnace.to, t) : 0;
    const cutList = cutBeamList.filter((one) => t >= one.from && t < one.to + SCAR_SECONDS).flatMap((one) => [0, 1].flatMap((half) => {
      // each beam cuts one side and then the other: the line is where it points now, and stays where it ended
      const middle = (one.from + one.to) / 2, from = half ? middle : one.from, to = half ? one.to : middle;
      if (t < from) return [];
      const {isRight, rise} = findSweep(clamp((Math.min(t, to - 0.001) - one.from) / (one.to - one.from)), one.side);
      const age = Math.max(0, t - from - (to - from) * 0.45);
      return [{isRight, tilt: Math.tan(rise), age, much: smooth(from, from + 0.08, t) * (1 - smooth(SCAR_SECONDS - 1.6, SCAR_SECONDS, age))}];
    }));

    // how much light is on him: two eyes in the dark at first, a rim of light in the quiet part, and dark again at the end
    const light = t < ignition ? mix(0.06, 0.62, smooth(0, ignition, t) ** 1.6) + 0.1 * now.kick : isQuiet ? mix(0.1, 1, Math.exp(-(t - quiet.from) * 6)) : t >= ending ? mix(1, 0.04, smooth(ending, ending + 2.6, t)) : 1;
    const beatPlace = Math.max(0, beatList.findLastIndex((beat) => beat <= t));
    const beatShare = beatPlace + clamp((t - beatList[beatPlace]) / ((beatList[beatPlace + 1] ?? t + 1) - beatList[beatPlace]));
    const breathing = (beatShare % BREATH_BEATS) / BREATH_BEATS, out = clamp((breathing - 0.62) / 0.38);
    const breath = Math.max(breathing < 0.62 ? smooth(0, 0.6, breathing) : 1 - smooth(0.62, 0.95, breathing), pull * 1.5);

    // the eye: each view is pushed in slowly, every kick throws it back; under the beams it shakes
    const shot = shotList.find((one) => t < one.to) ?? shotList.at(-1), view = VIEW[shot.view], share = clamp((t - shot.from) / (shot.to - shot.from));
    const distance = view.far * (1 - 0.05 * share - 0.045 * pull) + now.kick * 0.7 * strength + burn * 0.9 + burst * 1.1;
    const shake = (now.kick * (posed ? 0.22 : 0.1) + burn * 0.13 + flash * 0.3 + (inIron ? 0.35 * Math.exp(-(t - inIron.from) * 3) : 0)) * strength;
    const aside = (view.aside ?? 0) * mix(1, 0.72, share);
    const eyeAt = new THREE.Vector3(aside + Math.sin(t * 0.21) * 1.2 + Math.sin(t * 71) * shake, view.eyeY + Math.sin(t * 0.17) * 0.4 + Math.cos(t * 83) * shake, distance);
    camera.position.copy(eyeAt);
    camera.lookAt(aside * 0.12, top - reach * view.far * (1 - 0.05 * share), 0);
    camera.rotation.z += view.roll ?? 0;
    camera.updateMatrixWorld();

    // the eyes sit before the wall as the camera sees them, so a cut runs on behind the beam
    giant.show({t, strength, kick: now.kick, eyes: Math.max(mix(0.16, 0.5, strength) + now.snare * 0.2, t < ignition ? 0.42 + 0.3 * now.kick : 0, isQuiet ? 0.5 : 0, t >= ending ? 0.6 * (1 - smooth(song.seconds - 0.7, song.seconds - 0.2, t)) : 0, warn * 1.6, posed ? 0.9 + now.kick * 0.5 : 0), burn,
                pose: posed?.pose ?? "stand", since, breath, light, sides: wall.readSides(), blue});
    const eyeList = giant.findEyes(), middle = eyeList[0].clone().lerp(eyeList[1], 0.5);
    const onWall = eyeAt.clone().lerp(middle, (eyeAt.z - wall.position.z) / (eyeAt.z - middle.z));
    wall.show({song, t, rage: clamp(strength * 0.75 + now.kick * 0.25 + burn * 0.4 + (posed ? 0.3 : 0) + blue * 0.5), heat: isQuiet ? 0.7 : t < ignition ? 0.85 : mix(0.3, 1.1, smooth(0.03, 0.5, strength)) * (1 - 0.45 * pull),
               pull, burst: Math.max(burst, blue * 0.75), blue, readFlame: readFlame(t), cutList, eye: onWall});
    gym.show({t, kick: now.kick * strength, light: (t < ignition ? 0.12 + 0.35 * light : isQuiet ? 0.1 : 0.3 + strength * 0.55 + burst * 0.4) * (t >= ending ? light : 1), blue, flight: inIron ? {age: t - inIron.from, left: inIron.to - t} : null});
    const isCold = isQuiet || t < ignition;
    breathAir.show({t, nose: giant.findNose(), out, much: posed || burn || blue ? 0 : isCold ? 0.85 : 0.35 * (1 - strength * 0.5), warm: isCold ? 0.1 : 0.75});
    sparks.show(t);
    storm.show(t);
    beams.show({t, burn, turn: beam ? clamp((t - beam.from) / (beam.to - beam.from)) : 0, side: beam?.side ?? 1, eyeList, kick: now.kick});
    stage.bloom.strength = 0.2 + now.kick * 0.12 * strength + burn * 0.03 + flash * 0.95 + burst * 0.12;       // more glow than this lays the fire's light over his arms
    stage.render(t, now.snare * 0.35 * strength + burn * 0.4 + flash * 0.9 + burst * 0.4);
    renderer.autoClear = false;
    renderer.render(giant.coatScene, camera);
    renderer.autoClear = true;
  }};
}
