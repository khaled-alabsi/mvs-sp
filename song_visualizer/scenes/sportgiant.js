// A giant athlete before a wall of fire that is an equalizer. He is a picture cut out of its background, kept alive by breath, light and eyes
// that burn; in the loudest parts two beams shoot from his eyes, and now and then he takes a fighting pose or roars for a bar and a half.
import * as THREE from "three";
import {buildFireWall} from "../kit/sportgiant-fire.js";
import {buildGiant} from "../kit/sportgiant-figure.js";
import {buildEyeBeams} from "../kit/sportgiant-beams.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const FLOOR = -11;              // where the fire stands and the picture ends
const BEAM_EVERY_BEATS = 16;    // two beams lie at least four bars apart, so each one stays an event
const BEAM_BEATS = 6;           // how long they burn
const WARN_BEATS = 4;           // the eyes glow up one bar before
const POSE_AFTER_BEATS = 8;     // so long after a beam began he takes a pose: the beam is gone by then
const POSE_BEATS = 6;           // how long he keeps it
const POSE_EVERY_BEAMS = 2;     // only after every second beam, or it is no surprise any more

export function buildSportgiant({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.5, glowRadius: 0.55, glowFrom: 0.72, background: 0x020102, tallWider: 1.0, contrast: 0.25});
  const {scene, camera, isTall} = stage;

  // 1. The fire far behind him, wider than the picture, so its ends are never seen
  const wall = buildFireWall(isTall ? 26 : 62, 32);
  wall.position.set(0, FLOOR - 1.5, -9);
  scene.add(wall);

  // 2. The giant, and the beams from his eyes
  const giant = buildGiant({...(isTall ? {top: 13.6, bottom: -13.4} : {top: 11.1, bottom: -9.6}), isTall, view: renderer.getSize(new THREE.Vector2())});     // his hood under the frame's upper edge, his elbows below its lower one
  scene.add(giant);
  const beams = buildEyeBeams();
  scene.add(beams);

  // 3. Sparks that burst out of the fire on the strong kicks
  const sparkList = song.pickHits(song.kicks, 0.22, 0.45).map((kick) => ({
    t: kick.t, x: (random() - 0.5) * (isTall ? 13 : 30), y: FLOOR + random() * 3, z: -5 + random() * 9, colour: 0xff7a1c,
    count: Math.round(14 + kick.s * 46), speed: 9 + kick.s * 10, life: 1.5, size: 0.17, lift: 1.7}));
  const sparks = buildSparks(sparkList, random, {drag: 1.3, fall: -1.6, drift: [0.4, 1.2, 0]});
  scene.add(sparks);

  // 4. When the beams burn: exactly on every drop and every lift of the music, and between two far lifts on the loudest bar of a loud part
  const beatList = song.buildPulse().map((beat) => beat.t);
  const spanList = song.findExtremeSpans(0.85), isLoudAt = (t) => spanList.some((span) => t >= span.from - 1 && t < span.to - 2);
  const powerFrom = (place) => [0, 1, 2, 3].reduce((sum, next) => sum + song.read(song.loudness, (beatList[place + next] ?? 0) + 0.1), 0);
  const placeList = song.findLiftBeats().filter((one) => isLoudAt(one.t + 1.5)).map((one) => beatList.indexOf(one.t));
  for (let number = 0; number < placeList.length; number += 1) {
    const from = placeList[number] + BEAM_EVERY_BEATS, to = Math.min(placeList[number + 1] ?? Infinity, beatList.length) - BEAM_EVERY_BEATS;
    const freeList = [];
    for (let place = from; place <= Math.min(to, from + 8); place += 4) if (isLoudAt(beatList[place])) freeList.push(place);
    if (freeList.length) placeList.splice(number + 1, 0, freeList.reduce((best, place) => (powerFrom(place) > powerFrom(best) ? place : best)));
  }
  const beamList = [], poseList = [];
  placeList.forEach((place, number) => {
    const until = beatList[placeList[number + 1] - 1] ?? song.seconds;
    beamList.push({from: beatList[place], to: beatList[place + BEAM_BEATS], warn: beatList[Math.max(0, place - WARN_BEATS)], side: random() < 0.5 ? -1 : 1});
    const poseEnd = beatList[place + POSE_AFTER_BEATS + POSE_BEATS];
    if (number % POSE_EVERY_BEAMS === 0 && poseEnd < until && isLoudAt(poseEnd)) poseList.push({from: beatList[place + POSE_AFTER_BEATS], to: poseEnd, pose: poseList.length % 2 ? "roar" : "fight"});
  });
  const quietest = Math.min(...song.parts.map((part) => part.level));
  const loudest = Math.max(...song.parts.map((part) => part.level));

  return {facts: () => ({beamList, poseList}), draw(t, now) {
    // how much of the song's strength is there now, seen over a second, so the fire grows and does not flicker on and off
    const near = (song.read(song.intensity, t) + song.read(song.intensity, t - 0.4) + song.read(song.intensity, t + 0.4)) / 3;
    const level = song.parts[now.partIndex].level;
    const strength = clamp((level - quietest) / Math.max(0.01, loudest - quietest)) * smooth(0.05, 0.4, near);
    const beam = beamList.find((one) => t >= one.warn && t < one.to + 0.5);
    const warn = beam ? smooth(beam.warn, beam.from, t) * (1 - smooth(beam.to, beam.to + 0.5, t)) : 0;
    const burn = beam && t >= beam.from ? 1 - smooth(beam.to - 0.15, beam.to + 0.1, t) : 0;
    // the last change of his pose: into it or back out of it. A burst of light hides the change
    const posed = poseList.find((one) => t >= one.from && t < one.to);
    const change = Math.max(0, ...poseList.flatMap((one) => [one.from, one.to]).filter((moment) => moment <= t));
    const since = change ? t - change : 99;
    const flash = Math.exp(-since * 11) + (burn ? 0.8 * Math.exp(-(t - beam.from) * 9) : 0) + (poseList.some((one) => t < one.from && one.from - t < 0.07) ? 0.5 : 0);

    wall.show(song, t, clamp(strength * 0.75 + now.kick * 0.25 + burn * 0.4 + (posed ? 0.3 : 0)), mix(0.22, 1.1, smooth(0.03, 0.5, strength)));
    giant.show({t, strength, kick: now.kick, bass: now.bass, eyes: Math.max(mix(0.16, 0.5, strength) + now.snare * 0.2, warn * 1.6, posed ? 0.9 + now.kick * 0.5 : 0), burn,
                pose: posed?.pose ?? "stand", since});
    sparks.show(t);

    // the eye comes slowly nearer over each part, and every kick throws it back; under the beams it shakes
    const part = song.parts[now.partIndex];
    const partEnd = song.parts[now.partIndex + 1]?.t ?? song.seconds;
    const nearer = smooth(0, 1, (t - part.t) / (partEnd - part.t));
    const distance = (isTall ? 34 : 28) - nearer * 1.2 + now.kick * 0.7 * strength + burn * 0.9;
    const shake = (now.kick * (posed ? 0.22 : 0.1) + burn * 0.13 + flash * 0.3) * strength;
    camera.position.set(Math.sin(t * 0.21) * 1.5 + Math.sin(t * 71) * shake, -3.5 + Math.sin(t * 0.17) * 0.5 + Math.cos(t * 83) * shake, distance);
    camera.lookAt(0, 1.2, 0);
    camera.updateMatrixWorld();
    beams.show({t, burn, turn: beam ? clamp((t - beam.from) / (beam.to - beam.from)) : 0, side: beam?.side ?? 1, eyeList: giant.findEyes(), kick: now.kick});
    stage.bloom.strength = 0.22 + now.kick * 0.14 * strength + burn * 0.04 + flash * 1.2;       // more glow than this lays the fire's light over his arms
    stage.render(t, now.snare * 0.35 * strength + burn * 0.4 + flash * 0.9);
    renderer.autoClear = false;
    renderer.render(giant.coatScene, camera);
    renderer.autoClear = true;
  }};
}
