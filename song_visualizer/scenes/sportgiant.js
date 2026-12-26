// A giant athlete before a wall of fire that is an equalizer, in a small night gym at his feet. In the intro every note lights one flame; before each drop
// the fire and his chest draw in, and on its first beat everything bursts out and his eyes turn red. Now and then he takes a fighting pose or
// roars. In the quiet part the fire dies and only his hot breath and his eyes are left. Three great moments change the whole picture, in an order chance
// picks: the fire turns to a white furnace, it beats blood red like a heart, or all iron of the gym leaves the floor.
import * as THREE from "three";
import {buildFireWall, TONGUES} from "../kit/sportgiant-fire.js";
import {buildGiant} from "../kit/sportgiant-figure.js";
import {buildBreath} from "../kit/sportgiant-breath.js";
import {buildGym} from "../kit/sportgiant-gym.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const FLOOR = -11;              // where the fire stands and the picture ends
const RED_EVERY_BEATS = 16;     // his eyes turn red at least four bars apart, so each time stays an event
const RED_BEATS = 8;            // how long they stay red
const POSE_AFTER_BEATS = 8;     // so long after they turned red he takes a pose
const POSE_BEATS = 6;           // how long he keeps it
const POSE_EVERY_REDS = 2;      // only after every second time, or it is no surprise any more
const PULL_BEATS = 3;           // so long before a drop the fire draws in
const SHOT_BEATS = 8;           // how long the eye keeps one view between two events
const BREATH_BEATS = 8;         // in for five beats, out for three: a big man between two sets
const GREAT_APART = 24;         // seconds between two great moments
const NOTE_LEAST = 1.8;         // how much all sounds together must rise for a note of the intro, set on this song's cowbell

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
  const kindList = ["furnace", "heart", "iron"].map((kind) => [random(), kind]).sort(([one], [two]) => one - two).map(([, kind]) => kind);
  const greatList = greatPlaceList.sort((one, two) => one - two).map((from, number) => ({kind: kindList[number], from, to: liftList.find((one) => one.t > from + 12 && one.t < from + 17)?.t ?? beatList.find((beat) => beat >= from + 14.6)}));
  const greatAt = (t, kind) => greatList.find((great) => great.kind === kind && t >= great.from && t < great.to);

  // 2. When his eyes turn red: exactly on every drop and every lift of the music, and between two far lifts on the loudest bar of a loud part
  const powerFrom = (place) => [0, 1, 2, 3].reduce((sum, next) => sum + song.read(song.loudness, (beatList[place + next] ?? 0) + 0.1), 0);
  const placeList = liftList.map((one) => beatList.indexOf(one.t));
  for (let number = 0; number < placeList.length; number += 1) {
    const from = placeList[number] + RED_EVERY_BEATS, to = Math.min(placeList[number + 1] ?? Infinity, beatList.length) - RED_EVERY_BEATS;
    const freeList = [];
    for (let place = from; place <= Math.min(to, from + 8); place += 4) if (isLoudAt(beatList[place])) freeList.push(place);
    if (freeList.length) placeList.splice(number + 1, 0, freeList.reduce((best, place) => (powerFrom(place) > powerFrom(best) ? place : best)));
  }
  const redList = [], poseList = [];
  placeList.forEach((place, number) => {
    const until = beatList[placeList[number + 1] - 1] ?? song.seconds, great = greatList.find((one) => beatList[place] >= one.from && beatList[place] < one.to);
    // the iron hangs in the air by itself: nothing else happens until it falls
    if (great?.kind === "iron" && beatList[place] > great.from) return;
    redList.push({from: beatList[place], to: beatList[place + RED_BEATS] ?? song.seconds});
    const poseEnd = beatList[place + POSE_AFTER_BEATS + POSE_BEATS];
    if (great?.kind !== "heart" && number % POSE_EVERY_REDS === 0 && poseEnd < until && isLoudAt(poseEnd)) poseList.push({from: beatList[place + POSE_AFTER_BEATS], to: poseEnd, pose: poseList.length % 2 ? "roar" : "fight"});
  });
  // his eyes are red through every pose and every great moment too
  const redSpanList = [...redList, ...poseList, ...greatList];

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

  // 4. The fire far behind him, wider than the picture, so its ends are never seen; the gym, the giant and his breath
  const wall = buildFireWall(isTall ? 26 : 62, 32);
  wall.position.set(0, FLOOR - 1.5, -9);
  const gym = buildGym(renderer, random, isTall);
  const frame = isTall ? {top: 13.6, bottom: -13.4} : {top: 11.1, bottom: -9.6};       // his hood under the frame's upper edge, his elbows below its lower one
  const giant = buildGiant({...frame, isTall, view: renderer.getSize(new THREE.Vector2())});
  const breathAir = buildBreath();

  // 5. Sparks that burst out of the fire on the strong kicks, and in the furnace white ones that fly at the viewer
  const sparkList = song.pickHits(song.kicks, 0.22, 0.45).filter((kick) => kick.t > ignition - 0.1 && !(kick.t > quiet.from && kick.t < quiet.to) && !greatAt(kick.t, "furnace")).map((kick) => ({
    t: kick.t, x: (random() - 0.5) * (isTall ? 13 : 30), y: FLOOR + random() * 3, z: -5 + random() * 9, colour: 0xff7a1c,
    count: Math.round(14 + kick.s * 46), speed: 9 + kick.s * 10, life: 1.5, size: 0.17, lift: 1.7}));
  const sparks = buildSparks(sparkList, random, {drag: 1.3, fall: -1.6, drift: [0.4, 1.2, 0]});
  const furnace = greatList.find((one) => one.kind === "furnace");
  const stormList = furnace ? beatList.filter((beat) => beat >= furnace.from && beat < furnace.to).map((beat) => ({
    t: beat, x: (random() - 0.5) * (isTall ? 12 : 34), y: FLOOR + 2 + random() * 9, z: -8, colour: 0x8fc4ff, count: 90, speed: 15, life: 1.9, size: 0.2, lift: 0.9})) : [];
  const storm = buildSparks(stormList, random, {drag: 0.8, fall: -1.2, drift: [0, 1.5, 13]});
  scene.add(wall, gym, giant, breathAir, sparks, storm);

  // 6. The views. Each shows his whole hood; `top` is the height in the scene that lies at the picture's upper edge
  const reach = Math.tan((20 * Math.PI) / 180), top = frame.top + 0.45;
  const VIEW = isTall
    ? {full: {far: 34, eyeY: -3.5}, chest: {far: 28, eyeY: -1}, face: {far: 22.5, eyeY: 3}, left: {far: 28, eyeY: -4, aside: -5, roll: 0.035}, right: {far: 28, eyeY: -4, aside: 5, roll: -0.035}}
    : {full: {far: 28, eyeY: -3.5}, chest: {far: 22, eyeY: -2.5}, face: {far: 17, eyeY: 2.5}, left: {far: 21.5, eyeY: -5, aside: -7, roll: 0.05}, right: {far: 21.5, eyeY: -5, aside: 7, roll: -0.05}};
  const shotList = [], cut = (from, to, view, isPush = true) => { if (to > from + 0.05) shotList.push({from, to, view, isPush}); };
  const firstKick = song.findLiftBeats()[0].t < ignition - 3 ? song.findLiftBeats()[0].t : ignition / 2;
  cut(0, firstKick, "face");
  cut(firstKick, ignition, "chest");
  const eventList = [...redList, ...poseList].sort((one, two) => one.from - two.from);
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

  return {facts: () => ({ignition, quiet, ending, notes: noteList.length, greatList, redList: redList.map((one) => +one.from.toFixed(2)), poseList: poseList.map((pose) => `${pose.from.toFixed(2)} ${pose.pose}`),
                         shotList: shotList.map((shot) => `${shot.from.toFixed(1)} ${shot.view}`)}), draw(t, now) {
    // how much of the song's strength is there now, seen over a second, so the fire grows and does not flicker on and off
    const near = (song.read(song.intensity, t) + song.read(song.intensity, t - 0.4) + song.read(song.intensity, t + 0.4)) / 3;
    const level = song.parts[now.partIndex].level;
    const isQuiet = t >= quiet.from && t < quiet.to;
    const strength = clamp((level - quietest) / Math.max(0.01, loudest - quietest)) * smooth(0.05, 0.4, near) * (isQuiet ? 0.15 : 1);
    // red on the very first beat, and they cool down within half a second
    const red = Math.max(0, ...redSpanList.map((one) => (t >= one.from ? 1 - smooth(one.to, one.to + 0.5, t) : 0)));
    const lastRed = redList.findLast((one) => one.from <= t), blow = lastRed ? Math.exp(-(t - lastRed.from) * 3) : 0;
    const beatPlace = Math.max(0, beatList.findLastIndex((beat) => beat <= t));
    const beatShare = beatPlace + clamp((t - beatList[beatPlace]) / ((beatList[beatPlace + 1] ?? t + 1) - beatList[beatPlace]));

    // before a drop everything draws in, and on its first beat it bursts out
    const drop = liftList.find((one) => t < one.t && t > one.t - 3), lastDrop = liftList.findLast((one) => one.t <= t);
    const pullFrom = drop ? beatList[Math.max(0, beatList.indexOf(drop.t) - PULL_BEATS)] : 0;
    const pull = drop ? smooth(pullFrom, drop.t - 0.12, t) * (drop.t === ignition ? 0.6 : 1) : 0;
    const burst = lastDrop ? Math.exp(-(t - lastDrop.t) * 2.2) : 0;

    // the last change of his pose: into it or back out of it. A burst of light hides the change
    const posed = poseList.find((one) => t >= one.from && t < one.to);
    const change = Math.max(0, ...poseList.flatMap((one) => [one.from, one.to]).filter((moment) => moment <= t));
    const since = change ? t - change : 99;
    const flash = Math.exp(-since * 11) + 0.45 * blow ** 4 + (poseList.some((one) => t < one.from && one.from - t < 0.07) ? 0.5 : 0);

    // the great moments
    const inFurnace = greatAt(t, "furnace"), inIron = greatAt(t, "iron"), inHeart = greatAt(t, "heart");
    const blue = inFurnace ? 1 - smooth(inFurnace.to - 0.12, inFurnace.to, t) : 0;
    const blood = inHeart ? 1 - smooth(inHeart.to - 0.12, inHeart.to, t) : 0;
    // the heart: two knocks on the first two beats of a bar throw the whole fire up, then it sinks to the floor and waits for the next bar
    const inBar = inHeart ? (beatShare - beatList.indexOf(inHeart.from)) % 4 : 0;
    const knock = blood * Math.max(Math.exp(-inBar * 1.7), inBar >= 1 ? 0.75 * Math.exp(-(inBar - 1) * 1.5) : 0);
    const sunk = blood * smooth(1.9, 3.1, inBar) * (1 - smooth(3.85, 4, inBar));

    // how much light is on him: two eyes in the dark at first, a rim of light in the quiet part, and dark again at the end
    const light = t < ignition ? mix(0.16, 0.62, smooth(0, ignition, t) ** 1.6) + 0.1 * now.kick : isQuiet ? mix(0.2, 1, Math.exp(-(t - quiet.from) * 6)) : t >= ending ? mix(1, 0.04, smooth(ending, ending + 2.6, t)) : 1;
    const breathing = (beatShare % BREATH_BEATS) / BREATH_BEATS, out = clamp((breathing - 0.62) / 0.38);
    const breath = Math.max(breathing < 0.62 ? smooth(0, 0.6, breathing) : 1 - smooth(0.62, 0.95, breathing), pull * 1.5);

    // the eye: each view is pushed in slowly, every kick throws it back; when his eyes turn red it shakes
    const shot = shotList.find((one) => t < one.to) ?? shotList.at(-1), view = VIEW[shot.view], share = clamp((t - shot.from) / (shot.to - shot.from));
    const distance = view.far * (1 - 0.05 * share - 0.045 * pull) + now.kick * 0.7 * strength + blow * 0.9 + burst * 1.1 + knock * 0.8;
    const shake = (now.kick * (posed ? 0.22 : 0.1) + blow * 0.2 + flash * 0.3 + (inIron ? 0.35 * Math.exp(-(t - inIron.from) * 3) : 0)) * strength;
    const aside = (view.aside ?? 0) * mix(1, 0.72, share);
    const eyeAt = new THREE.Vector3(aside + Math.sin(t * 0.21) * 1.2 + Math.sin(t * 71) * shake, view.eyeY + Math.sin(t * 0.17) * 0.4 + Math.cos(t * 83) * shake, distance);
    camera.position.copy(eyeAt);
    camera.lookAt(aside * 0.12, top - reach * view.far * (1 - 0.05 * share), 0);
    camera.rotation.z += view.roll ?? 0;
    camera.updateMatrixWorld();

    // where it is dark the fire only glints in his eyes
    const glint = t < ignition ? 0.14 + 0.1 * now.kick : isQuiet ? 0.17 : t >= ending ? 0.2 * (1 - smooth(song.seconds - 0.7, song.seconds - 0.2, t)) : 0;
    giant.show({t, strength, kick: now.kick, red: red * (0.85 + now.kick * 0.45), glint: glint * (1 - red),
                pose: posed?.pose ?? "stand", since, breath, light, sides: wall.readSides(), blue, blood});
    wall.show({song, t, rage: clamp(strength * 0.75 + now.kick * 0.25 + red * 0.35 + blue * 0.5), heat: isQuiet ? 0.7 : t < ignition ? 0.85 : mix(0.3, 1.1, smooth(0.03, 0.5, strength)) * (1 - 0.45 * pull),
               pull: Math.max(pull, sunk * 0.95), burst: Math.max(burst, blue * 0.75, knock * 2.2), blue, blood, readFlame: readFlame(t)});
    gym.show({t, kick: now.kick * strength, light: (t < ignition ? 0.12 + 0.35 * light : isQuiet ? 0.1 : 0.3 + strength * 0.55 + burst * 0.4) * (t >= ending ? light : 1), blue, flight: inIron ? {age: t - inIron.from, left: inIron.to - t} : null});
    breathAir.show({t, nose: giant.findNose(), out, much: posed ? 0 : isQuiet || t < ignition ? 0.85 : 0.5});
    sparks.show(t);
    storm.show(t);
    stage.bloom.strength = 0.2 + now.kick * 0.12 * strength + red * 0.03 + flash * 0.95 + burst * 0.12;       // more glow than this lays the fire's light over his arms
    stage.render(t, now.snare * 0.35 * strength + blow * 0.4 + flash * 0.9 + burst * 0.4);
    renderer.autoClear = false;
    renderer.render(giant.coatScene, camera);
    renderer.autoClear = true;
  }};
}
