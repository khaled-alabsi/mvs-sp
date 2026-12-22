// A black sun rises out of a black sea. Its corona is the equalizer, one ray for each band, and columns of wet basalt stand in the water with
// light that fills them the same way. Until the first loud part the picture is built up on the beat: the sun climbs, its rays catch fire one
// after another, waves of light begin to run over the water, the stones rise. On the kick a shock wave runs through the sea to the camera, the
// corona bursts to the edges of the sky and every stone lights up at once. The louder the song, the larger the sun; in the loudest parts it fills
// the sky, long walls of fire run over the waves, and one of three things happens, picked by `random`: the crust of the sun tears into plates and
// pulls rocks up into itself ("maw"), arcs of its fire strike the water on the beat ("flares"), or the sea splits down to a river of fire and
// spikes of basalt break out of it ("rift"). Snares are lightning. Each calm view has one guest: falling stars, a great floating rock, a far
// storm, or ash that falls like snow. PJ ABSI stands once, cut into one column.
//
// No stone may cover the sun or fill much of the picture: before the first frame each view is looked through, and what would do so is left out.
import * as THREE from "three";
import {buildStones} from "../kit/basalt.js";
import {buildCrust} from "../kit/crust.js";
import {buildEclipse, RAYS, WALL_COUNT} from "../kit/eclipse.js";
import {buildArcs, buildAsh, buildBolt, buildFireWalls, buildMeteors, buildSpray} from "../kit/solarfire.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const SUN_CALM = 0.122;              // the sun's radius, in radians: in a calm part,
const SUN_LOUD = 0.21;               // in a loud one,
const SUN_EXTREME = 0.305;           // and in the loudest, where it fills the sky
const SUN_HIGH = 0.215;              // radians over the sea, when the small sun has risen
const CALM_BEATS = 8;                // of one view
const WILD_BEATS = 8;
const PILLARS = 16;
const SPIKES = 30;
const REEFS = 24;
const GATES = 14;                    // columns that stand only for one view: the flight between them, and the one close by
const TORN = 64;                     // rocks that fly into the open sun
const ARCS = 6;
const ARC_EARLY = 0.36;              // an arc leaves the sun so long before it strikes
const SUN_FAR = 240;                 // where the arcs and torn rocks meet the sun
const WALL_LASTS = 3.3;              // a wall of fire runs so long,
const WALL_FROM = -205;              // from there,
const WALL_SPEED = 58;               // so fast
const MOST_SHARE = 0.2;              // of the picture that one stone may fill
const EVENTS = ["maw", "flares", "rift"];
const WILD_VIEWS = {maw: ["close", "worm", "steep", "fly", "arc"], flares: ["worm", "close", "steep", "wide", "fly"], rift: ["high", "worm", "close", "steep", "fly"]};
const CALM_VIEWS = ["fly", "pillar", "arc", "strafe", "glide", "side", "high"];
// after the kick the sun has another size and height in each view: [times its size, radians higher]
const VIEW_SUN = {close: [1.1, -0.035], worm: [0.68, -0.03], fly: [0.8, 0.075], arc: [0.95, 0.04], wide: [0.74, 0.085], steep: [0.9, 0], high: [0.62, 0.02],
                  glide: [0.8, 0.09], side: [1.08, -0.04], strafe: [0.9, 0.05], pillar: [1.12, 0.015]};
const GUESTS = ["stars", "rock", "storm", "ash"];
const riftLine = (z) => Math.sin(z * 0.055 + 1) * 4 + Math.sin(z * 0.17) * 1.4;        // the same as in the sea's shader

export function buildBlackSun({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 52, glow: 0.28, glowRadius: 0.3, glowFrom: 0.85, tallWider: 1.45, contrast: 0.26});
  const {scene, camera, isTall} = stage;
  const size = renderer.getSize(new THREE.Vector2());
  const pulseList = song.buildPulse();
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    return {number, age: number < 0 ? 9 : t - pulseList[number].t, power: pulseList[number]?.s ?? 0};
  };
  const shuffle = (list) => list.map((item) => [random(), item]).sort((one, two) => one[0] - two[0]).map(([, item]) => item);

  // 1. The loud parts and what happens in each
  const bag = shuffle([...EVENTS]);
  const spanList = song.findExtremeSpans().filter((span) => span.to - span.from > 5).map((span, number) => ({from: findBeat(span.from), to: findBeat(span.to), kind: bag[number % bag.length]}));
  const payoff = spanList[0]?.from ?? song.seconds * 0.2;
  const spanAt = (t, before = 0, after = 0) => spanList.find((span) => t >= span.from - before && t < span.to + after);
  const envelope = (t, kind, rise, fall) => spanList.reduce((most, span) => (kind && span.kind !== kind ? most
    : Math.max(most, smooth(span.from - 0.05, span.from + rise, t) * smooth(span.to + fall, span.to - 0.2, t))), 0);

  // How far the eye has come: it goes much faster where the song is loud
  const wayList = [0];
  for (const value of song.intensity) wayList.push(wayList.at(-1) + (0.25 + 2.3 * value * value) / song.fps);
  const wayAt = (t) => song.read(wayList, t);

  // 2. The sun at any moment: how large, how high
  const loudAt = (t) => [-0.6, -0.3, 0, 0.3].reduce((sum, late) => sum + song.read(song.intensity, t + late), 0) / 4;
  const sunAtTime = (t) => {
    const built = smooth(payoff - 0.05, payoff + 0.5, t);
    const wide = mix(mix(mix(0.108, 0.128, clamp(t / payoff)), mix(SUN_CALM, SUN_LOUD, smooth(0.56, 0.74, loudAt(t))), built), SUN_EXTREME, envelope(t, null, 0.45, 1.3));
    return {wide, high: mix(-0.035, Math.max(SUN_HIGH, wide + 0.045), smooth(0, payoff * 0.96, t) ** 0.8)};
  };

  // 3. The views, each starting on a beat
  const startList = [0, findBeat(payoff * 0.52), ...spanList.flatMap((span) => [span.from, span.to])];
  let count = 0;
  pulseList.forEach(({t}) => {
    if (t <= payoff + 0.5) return;
    count += 1;
    if (count >= (spanAt(t) ? WILD_BEATS : CALM_BEATS)) { startList.push(t); count = 0; }
  });
  startList.sort((one, two) => one - two);
  let calmBag = [];
  let guestBag = [];
  let lastGuest = "";
  const wildBags = {};
  const shotList = startList.filter((t, number) => !number || t - startList[number - 1] > 1.6 || spanList.some((span) => span.from === t)).map((t) => {
    const span = spanAt(t + 0.05);
    const side = random() < 0.5 ? -1 : 1;
    if (t < payoff - 1) return {t, side, name: t < 1 ? "rise" : "avenue", guest: "none"};
    if (span) {
      if (span.from === t) return {t, side, name: span.from === payoff ? "burst" : "wide", guest: "none"};
      if (!wildBags[span.kind]?.length) wildBags[span.kind] = [...WILD_VIEWS[span.kind]];
      return {t, side, name: wildBags[span.kind].shift(), guest: "none"};
    }
    if (!calmBag.length) calmBag = shuffle([...CALM_VIEWS]);
    if (!guestBag.length) guestBag = shuffle([...GUESTS]);
    if (guestBag[0] === lastGuest) guestBag.push(guestBag.shift());
    lastGuest = guestBag.shift();
    return {t, side, name: calmBag.shift(), guest: lastGuest};
  });
  shotList.forEach((shot, number) => { shot.number = number; shot.to = shotList[number + 1]?.t ?? song.seconds; });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // the sun as one view has it. `level` is how high the view tilts for it, so that what `VIEW_SUN` adds is seen on the picture
  const seenAt = (shot, t) => {
    const {wide, high} = sunAtTime(t);
    const [times, over] = VIEW_SUN[shot.name] ?? [1, 0];
    const built = smooth(payoff - 0.05, payoff + 0.5, t);
    const large = wide * mix(1, times, built);
    return {wide: large, high: mix(high, Math.max(0.15, large + 0.045) + over, built), level: high};
  };

  // 4. The camera. `way` is how far the eye has come in this view; `level` views look at the sun and tilt up with it
  const VIEWS = {
    rise: (age, side, way) => ({at: [0, 1.8 + age * 0.09, 27 - way], pitch: 0.125, yaw: 0, fov: 50 - smooth(0, 14, age) * 4, level: true}),
    avenue: (age, side, way) => ({at: [side * (3 - age * 0.18), 5.5 + age * 0.22, 17 - way], pitch: 0.125, yaw: side * 0.02, fov: 52, level: true}),
    burst: (age) => ({at: [0, 10, 4 + age * 3], pitch: 0.13, yaw: 0, fov: mix(isTall ? 44 : 42, 62, smooth(0, 1.6, age)), level: true}),
    glide: (age, side, way) => ({at: [side * (10 - way * 0.4), 4.2, 34 - way * 1.2], pitch: 0.135, yaw: side * 0.04, fov: 50, level: true}),
    // fast and low, between columns
    fly: (age, side, way) => ({at: [side * 6 + Math.sin(way * 0.13) * 2.6, 2.6 + Math.sin(age * 1.7) * 0.5, 34 - way * 3.2], pitch: 0.17, yaw: -side * 0.17 + Math.sin(way * 0.13) * 0.05, fov: 72, level: true, roll: -Math.cos(way * 0.13) * 0.09}),
    // a long lens into the large sun
    close: (age, side, way) => ({at: [side * 2, 7 + age * 1.4, 12 - way * 0.4], pitch: 0.2, yaw: side * 0.24, fov: (isTall ? 50 : 55) - smooth(0, 4, age) * 4, level: true, roll: side * (0.1 - age * 0.02)}),
    // from just over the water, a very wide lens, the sun off to one side
    worm: (age, side, way) => ({at: [side * 10, 1.0 + age * 0.15, 16 - way * 1.8], pitch: 0.2, yaw: side * 0.3, fov: 78, level: true, roll: side * (0.13 - age * 0.015)}),
    // a slow half circle round the middle of the sea
    arc: (age, side, way) => {
      const turn = smooth(-2, 26, way) * Math.PI;
      return {at: [side * Math.cos(turn) * (isTall ? 17 : 36), 4.5 + Math.sin(turn) * 5, -4 + Math.sin(turn) * 30], pitch: 0.12, yaw: side * Math.cos(turn) * (isTall ? 0.1 : 0.34), fov: 56, level: true, roll: side * Math.cos(turn) * 0.05};
    },
    // from high up, steeply down on the water and the sun's image in it
    steep: (age, side, way) => ({at: [side * (6 + age), 40 - age * 1.6, 10 - way * 1.1], pitch: (isTall ? -0.9 : -0.56) + age * 0.012, yaw: side * (0.06 + age * 0.025), fov: 64, roll: side * (0.14 - age * 0.03)}),
    high: (age, side, way) => ({at: [side * (isTall ? 16 : 40 - age * 3), 40 - age * 2, 50 - way * 1.5], pitch: -0.05, yaw: side * (isTall ? 0.08 : 0.26), fov: 58, level: true, roll: -side * 0.03}),
    wide: (age, side, way) => ({at: [side * (9 - age * 2), 13 - age, 46 - way], pitch: 0.11, yaw: side * 0.05, fov: 68, level: true}),
    strafe: (age, side, way) => {
      const x = side * (isTall ? 11 - way : 28 - way * 2.6);
      return {at: [x, 6 + age * 0.3, 4 - way * 0.4], pitch: 0.14, yaw: x * (isTall ? 0.004 : 0.007), fov: 54, level: true};
    },
    side: (age, side, way) => ({at: [side * (isTall ? 12 : 34), 3.5 + age * 0.9, -14 - way], pitch: 0.13, yaw: side * (isTall ? 0.1 : 0.34), fov: 52, level: true, roll: side * 0.025}),
    pillar: (age, side, way) => ({at: [side * 2, 2.0 + age * 1.1, 28 - way * 0.9], pitch: 0.19, yaw: side * 0.02, fov: 58, level: true}),
  };
  const aimAt = (lens, shot, t) => {
    const view = VIEWS[shot.name](t - shot.t, shot.side, (wayAt(t) - wayAt(shot.t)) * 3);
    const sun = seenAt(shot, t);
    // a large sun stays whole: the view tilts up to it and turns towards it
    const lift = Math.max(0, sun.level - SUN_HIGH);
    const large = smooth(SUN_LOUD - 0.04, SUN_EXTREME, sun.wide);
    const pitch = view.level ? mix(view.pitch, Math.max(view.pitch, 0.12), large) + lift * 1.12 : view.pitch;
    const most = clamp((isTall ? 0.43 : 0.72) - sun.wide, 0.03, 0.6);          // so far the sun may stand off the middle and still be whole
    const yaw = view.level ? clamp(view.yaw, -most, most) : view.yaw;
    lens.position.set(...view.at);
    lens.up.set(0, 1, 0);
    lens.lookAt(view.at[0] - Math.sin(yaw) * 100, view.at[1] + Math.tan(pitch) * 100, view.at[2] - Math.cos(yaw) * 100);
    lens.rotateZ(view.roll ?? 0);
    lens.fov = view.fov;
    return {view, sun};
  };

  // 5. The world
  const eclipse = buildEclipse();
  const {light, water, extra} = eclipse;
  const ignite = {value: 0};
  scene.add(eclipse.group);
  const stone = {ignite, rows: 40, across: 7};
  const pillars = buildStones(PILLARS, light, random, {...stone, slit: true});
  const spikes = buildStones(SPIKES, light, random, stone);
  const reefs = buildStones(REEFS, light, random, {...stone, rows: 12, across: 5});
  const gates = buildStones(GATES, light, random, {...stone, slit: true});
  const named = buildStones(1, light, random, {ignite, kind: "name", text: "PJ ABSI"});
  const torn = buildStones(TORN, light, random, {ignite, kind: "shard", detail: 6});
  const rock = buildStones(5, light, random, {ignite, kind: "shard", detail: 24});
  const crust = buildCrust(random);
  const walls = buildFireWalls(WALL_COUNT + 2, water);
  const arcs = buildArcs(ARCS);
  const ash = buildAsh(random);
  const snow = buildAsh(random, {count: 5200, isSnow: true});
  const spray = buildSpray(extra.footList, random);
  scene.add(crust.group, pillars, spikes, reefs, gates, named, torn, rock, walls.group, arcs.group, ash, snow, spray);

  // Where each stone stands. `key` names it in the views' lists of what to leave out
  const riseBeats = pulseList.filter(({t}) => t > payoff * 0.45 && t < payoff - 0.2).map(({t}) => t);
  const pillarList = Array.from({length: PILLARS}, (_, number) => {
    const side = number % 2 ? 1 : -1;
    const row = Math.floor(number / 2);
    const z = -30 - row * 24 - random() * 9;
    const x = side * ((20 - z) * (isTall ? 0.27 : 0.4) + (isTall ? 1 + random() * 2 : 3 + random() * 9));
    return {key: `pillar${number}`, x, z, side, base: -1.2, high: 9 + random() * 11 + row * 1.4, wide: (isTall ? 2.8 : 3.6) + random() * 1.3 + row * 0.15, turn: (random() - 0.5) * 0.3,
            band: Math.floor((number / PILLARS) * (RAYS - 6)) + 2, born: riseBeats.length ? riseBeats[Math.min(riseBeats.length - 1, Math.floor((row / 8) * riseBeats.length + number % 2))] : 0};
  });
  const nameSpot = {key: "name", x: isTall ? 6.4 : 12.5, z: -7, base: -0.6, high: 10, wide: 1.55};
  const reefList = Array.from({length: REEFS}, (_, number) => {
    const side = number % 2 ? 1 : -1;
    const z = 8 - random() * 180;
    const wide = 1 + random() ** 2 * 2.6;
    let x = side * ((isTall ? 7 : 11) + random() * 30 + Math.max(0, -z) * 0.2);
    if (Math.hypot(x - nameSpot.x, z - nameSpot.z) < 9) x += 14 * Math.sign(x - nameSpot.x || 1);
    return {key: `reef${number}`, x, z, base: -0.8, high: wide * (0.7 + random() * 0.9), wide, turn: random() * 6};
  });
  const gateList = new Map();
  for (const shot of shotList) {
    if (shot.name === "fly") {
      gateList.set(shot.number, Array.from({length: GATES}, (_, number) => {
        const half = number % 2 ? 1 : -1;
        const z = 14 - Math.floor(number / 2) * 15 - random() * 6;
        return {key: `gate${number}`, x: shot.side * 6 + half * (7.5 + (34 - z) * (isTall ? 0.14 : 0.24) + random() * 3), z, base: -1, high: 7 + random() * 9, wide: 2.4 + random() * 1.2, turn: random() * 0.8 - 0.4};
      }));
    } else if (shot.name === "pillar") {
      const wide = sunAtTime(shot.t + 1).wide;
      gateList.set(shot.number, [{key: "gate0", x: shot.side * -1 * (isTall ? 7.6 + wide * 8 : 10 + wide * 16), z: 6, base: -1, high: 15, wide: 3.6, turn: 0},
                                 {key: "gate1", x: shot.side * (isTall ? 12 : 24), z: -12, base: -1, high: 9, wide: 3, turn: 0.5}]);
    }
  }

  // Spikes of the split sea
  const spikeList = [];

  // 6. How loud each ray's band is at every frame, each against its own usual height
  const shareList = Array.from({length: RAYS}, (_, number) => (number / (RAYS - 1)) * 0.94);
  const usualList = shareList.map((share) => {
    const sorted = Array.from({length: Math.floor(song.seconds * 4)}, (_, step) => song.bandAt(step / 4, share)).sort((one, two) => one - two);
    return Math.max(sorted[Math.floor(sorted.length * 0.96)] ?? 1, 0.2);
  });
  const levelList = Array.from({length: song.frames}, (_, frame) => shareList.map((share, number) =>
    clamp((song.bandAt(frame / song.fps, share) / usualList[number] - 0.3) / 0.72, 0, 1.1) ** 1.6));
  const levelAt = (t, number) => levelList[Math.round(clamp(t * song.fps, 0, song.frames - 1))][number];
  const heardAt = (t, number) => Math.max(levelAt(t, number), levelAt(t - 0.07, number) * 0.82, levelAt(t - 0.14, number) * 0.6);

  // 7. Everything that happens on a beat: splashes, fire, sparks, arcs, spikes, walls
  const [ringEvents, sparkEvents, upEvents, meteorEvents, strikeList, hurtList, wallList] = Array.from({length: 7}, () => []);
  const splash = (t, x, z, wide) => {
    ringEvents.push({t, x, z, power: wide * 0.55});
    sparkEvents.push({t, x, y: 0.5, z, colour: "#ff7a45", count: Math.round(16 * wide), speed: 5 + wide * 3, life: 0.8, size: 0.09 + wide * 0.02, lift: 1.7});
  };
  for (const pillar of pillarList) if (pillar.born) splash(pillar.born, pillar.x, pillar.z + pillar.wide, 2.4);
  for (const span of spanList) {
    const inside = pulseList.map((pulse, number) => ({...pulse, number})).filter(({t}) => t >= span.from - 0.02 && t < span.to - 0.3);
    if (span.kind === "flares") {
      inside.forEach(({t, s}, turn) => {
        const half = turn % 2 ? 1 : -1;
        const x = half * ((isTall ? 4 : 8) + random() * (isTall ? 11 : 30));
        const z = -34 - random() * 70;
        strikeList.push({t, x, z, at: half * (0.7 + random() * 1.7), high: 22 + random() * 46, near: 15 + random() * 40, wide: 1.1 + s});
        splash(t, x, z, 3.6 + s * 2);
        sparkEvents.push({t, x, y: 1, z, colour: "#ffa838", count: 260, speed: 30, life: 1.2, size: 0.28, lift: 1.5});
        hurtList.push({t, power: s});
      });
    }
    if (span.kind === "rift") {
      const spotList = Array.from({length: SPIKES}, (_, number) => {
        const side = number % 2 ? 1 : -1;
        const z = -34 - Math.floor(number / 2) * 10 - random() * 7;
        const far = 12 + (20 - z) * (isTall ? 0.2 : 0.36) + random() * (number % 6 < 2 ? 24 : 8);
        return {key: `spike${number}`, side, z, x: riftLine(z) + side * far, base: -2, high: 11 + random() * 19 + (number % 6 < 2 ? 9 : 0), wide: 2.2 + random() * 2.6, lean: -side * (0.1 + random() * 0.3), back: (random() - 0.5) * 0.3, turn: random() * 6};
      });
      spotList.forEach((spike, number) => {
        const beat = inside[Math.min(inside.length - 1, Math.floor(number / 2))];
        spikeList.push({...spike, number, t: beat.t, end: span.to});
        splash(beat.t, spike.x, spike.z, 3.6);
      });
      inside.forEach(({t, s}) => {
        for (let number = 0; number < 3; number += 1) {
          const z = -22 - random() * 130;
          sparkEvents.push({t, x: riftLine(z) + (random() - 0.5) * 8, y: 0, z, colour: number ? "#ff8a20" : "#ffd27a", count: Math.round(70 + 90 * s), speed: 19, life: 1.5, size: 0.2, lift: 2.2});
        }
        hurtList.push({t, power: s * 0.5});
      });
    }
    if (span.kind === "maw") {
      inside.forEach(({t, s}) => {
        const x = (random() < 0.5 ? -1 : 1) * (6 + random() * (isTall ? 12 : 34));
        const z = -30 - random() * 80;
        splash(t, x, z, 3 + s * 1.5);
        upEvents.push({t, x, y: 0, z, colour: "#ff6a38", count: Math.round(120 + 120 * s), speed: 7, life: 1.9, size: 0.16, lift: 2.6});
        hurtList.push({t, power: s * 0.6});
      });
    }
    for (let number = 0; number < 3; number += 1) splash(span.from + number * 0.12, (number - 1) * 16, -46 - number * 14, 5.5);
    sparkEvents.push({t: span.from, x: 0, y: 2, z: -80, colour: "#ffb060", count: 1100, speed: 40, life: 1.8, size: 0.16});
  }
  // walls of fire: one on every second beat of the loudest parts, on every fourth where the song is merely loud
  pulseList.forEach(({t, s}, number) => {
    if (t < payoff + 0.8) return;
    const isExtreme = Boolean(spanAt(t));
    if (!(isExtreme ? number % 2 === 0 : loudAt(t) > 0.64 && number % 4 === 0)) return;
    wallList.push({t, x: (random() - 0.5) * 40, half: (isExtreme ? 46 : 26) + random() * 40, high: (isExtreme ? 7.5 : 4) + s * 5});
  });
  for (const shot of shotList) {
    if (shot.guest !== "stars") continue;
    pulseList.filter(({t}) => t >= shot.t && t < shot.to).forEach(({t}) => {
      const half = random() < 0.5 ? -1 : 1;
      // they fall away from the sun, never across its disk
      meteorEvents.push({t, from: new THREE.Vector3(half * (120 + random() * 110), 90 + random() * 80, -260 - random() * 90), way: new THREE.Vector3(half * (0.25 + random() * 0.6), -0.55 - random() * 0.3, 0.1).normalize(), long: 30 + random() * 30, life: 1.3});
    });
  }
  ringEvents.sort((one, two) => one.t - two.t);
  const torns = Array.from({length: TORN}, () => ({x: (random() < 0.5 ? -1 : 1) * (10 + random() * (isTall ? 22 : 60)), z: -30 - random() * 130, wide: 0.6 + random() ** 2 * 3.2, wait: random(), lasts: 2.4 + random() * 1.6,
                                                    spin: [random() * 5 - 2.5, random() * 5 - 2.5], turn: random() * 6, round: 6 + random() * 16}));
  const meteors = buildMeteors(meteorEvents);
  const sparks = buildSparks(sparkEvents, random, {drag: 1.3, fall: 15});
  const lifted = buildSparks(upEvents, random, {drag: 1.1, fall: -13, drift: [0, 4, -7]});
  scene.add(meteors.group, sparks, lifted);

  const bolts = Array.from({length: 6}, () => buildBolt(random));
  scene.add(...bolts);
  const boltList = song.pickHits(song.snares, 0.42, 0.25).filter(({t}) => t > payoff && (spanAt(t) || shotAt(t).guest === "storm")).map(({t, s}, number) => {
    const shot = shotAt(t);
    // always to one side of the sun, never before its disk
    const z = -300 - random() * 180;
    const half = spanAt(t) ? (random() < 0.5 ? -1 : 1) : shot.side;
    return {t, s, shape: number % 6, x: half * -z * (isTall ? 0.37 + random() * 0.08 : 0.45 + random() * 0.3), z};
  });

  // 8. Each view is looked through: a stone that would cover the sun, or fill much of the picture, is left out of it
  const probe = new THREE.PerspectiveCamera(52, size.x / size.y, 0.1, 900);
  const corner = new THREE.Vector3();
  const isInTheWay = (item, sun) => {
    let [left, right, low, top] = [Infinity, -Infinity, Infinity, -Infinity];
    let ahead = 0;
    for (const dx of [-0.82, 0.82]) for (const y of [item.base, item.base + item.high]) for (const dz of [-0.6, 0.6]) {
      corner.set(item.x + dx * item.wide, y, item.z + dz * item.wide).applyMatrix4(probe.matrixWorldInverse);
      if (corner.z < -0.5) ahead += 1;
      else corner.z = -0.5;
      corner.applyMatrix4(probe.projectionMatrix);
      [left, right, low, top] = [Math.min(left, corner.x), Math.max(right, corner.x), Math.min(low, corner.y), Math.max(top, corner.y)];
    }
    if (!ahead) return false;
    const wide = Math.min(1, right) - Math.max(-1, left);
    const high = Math.min(1, top) - Math.max(-1, low);
    if (wide <= 0 || high <= 0) return false;
    if ((wide * high) / 4 > MOST_SHARE) return true;
    corner.set(0, Math.sin(sun.high), -Math.cos(sun.high)).multiplyScalar(500).add(probe.position).applyMatrix4(probe.matrixWorldInverse);
    if (corner.z > 0) return false;
    corner.applyMatrix4(probe.projectionMatrix);
    const tall = Math.tan(sun.wide) / Math.tan(THREE.MathUtils.degToRad(probe.fov) / 2);
    const [dx, dy] = [(clamp(corner.x, left, right) - corner.x) / (tall / probe.aspect), (clamp(corner.y, low, top) - corner.y) / tall];
    // a little wider than the disk: it swells on the beat and when it opens. The name's column leans, so it keeps further away
    return dx * dx + dy * dy < (item.key === "name" ? 4 : 1.35);
  };
  for (const shot of shotList) {
    const itemList = [...pillarList, nameSpot, ...reefList, ...(gateList.get(shot.number) ?? []), ...spikeList.filter((spike) => spike.t < shot.to && spike.end > shot.t)];
    shot.hidden = new Set();
    for (let step = 0; step <= 8; step += 1) {
      const {sun} = aimAt(probe, shot, mix(shot.t, shot.to - 0.02, step / 8));
      if (isTall) probe.fov = Math.min(95, probe.fov * 1.45);
      probe.updateProjectionMatrix();
      probe.updateMatrixWorld();
      for (const item of itemList) if (!shot.hidden.has(item.key) && isInTheWay(item, sun)) shot.hidden.add(item.key);
    }
  }

  // PJ ABSI is met now and then, never often: of the views that would hold the column, at most two in any minute
  const shownList = [];
  for (const shot of shotList) {
    if (shot.hidden.has("name")) continue;
    // whole for all of the view: a name the edge cuts is no name
    const isInFrame = [0, 0.25, 0.5, 0.75, 1].every((share) => {
      aimAt(probe, shot, mix(shot.t, shot.to - 0.02, share));
      if (isTall) probe.fov = Math.min(95, probe.fov * 1.45);
      probe.updateProjectionMatrix();
      probe.updateMatrixWorld();
      corner.set(nameSpot.x, nameSpot.base + nameSpot.high * 0.6, nameSpot.z).project(probe);
      return corner.z < 1 && Math.abs(corner.x) < 0.84 && Math.abs(corner.y) < 0.9;
    });
    const recent = shownList.filter((time) => shot.t - time < 60);
    if (isInFrame && recent.length < 2 && shot.t - (shownList.at(-1) ?? -99) > 15) shownList.push(shot.t);
    else shot.hidden.add("name");
  }

  const sunSpot = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const arcPoints = Array.from({length: 4}, () => new THREE.Vector3());
  const place = (angle, wide) => sunSpot.clone().addScaledVector(right, Math.sin(angle) * wide).addScaledVector(up, Math.cos(angle) * wide);
  const footList = [];

  function setSun(shot, t, now, beat, progress) {
    const opened = envelope(t, "maw", 1.7, 0.8);
    const rage = envelope(t, null, 0.6, 1.4);
    const calm = 1 - rage;              // where the music holds back, the beat moves the rays and the sun further
    const built = t >= payoff;
    const {wide, high} = seenAt(shot, t);
    light.sunDir.value.set(0, Math.sin(high), -Math.cos(high));
    light.sunR.value = wide * (1 + beat * (0.02 + rage * 0.025 + calm * 0.04));
    light.power.value = built ? 0.72 + now.intensity * 0.14 + rage * 0.03 + beat * 0.16 : mix(0.55, 0.78, progress ** 1.5) * (0.9 + beat * 0.28);
    // before the kick the rays catch fire one after another, each on a beat
    const passed = pulseList.filter((pulse) => pulse.t > payoff * 0.1 && pulse.t <= t).length;
    const all = pulseList.filter((pulse) => pulse.t > payoff * 0.1 && pulse.t <= payoff * 0.93).length || 1;
    light.lit.value = built ? 1 : clamp(passed / all);
    light.beat.value = beat;
    light.opened.value = opened * (0.82 + beat * 0.18);
    light.rage.value = rage;
    light.now.value = t;
    const start = spanList.findLast((span) => span.from <= t)?.from;
    const since = start === undefined ? 9 : t - start;
    const isPayoff = start === payoff;
    light.flash.value = Math.exp(-since * (isPayoff ? 1.7 : 2.8));
    light.shock.value = since;
    light.reach.value = 1 + (isPayoff ? 2.6 : 0.9) * Math.exp(-since * (isPayoff ? 0.85 : 1.8)) * smooth(0, 0.12, since);
    ignite.value = (isPayoff ? 1 : 0.55) * Math.exp(-since * (isPayoff ? 0.65 : 1.8)) + (built ? beat * calm * 0.32 : 0);
    // the shock wave runs from far off under the eye
    water.surge.value = -330 + since * 205;
    water.surgeHigh.value = since < 3 ? (isPayoff ? 7.5 : 4) * smooth(0, 0.18, since) * smooth(2.7, 1.8, since) : 0;
    const grow = built ? 1 : mix(0.55, 0.85, progress);
    for (let number = 0; number < RAYS; number += 1) {
      light.bandList.value[number] = clamp((heardAt(t, number) * (0.8 - calm * 0.14 + beat * (0.42 + calm * 0.7)) + 0.08 + beat * (0.08 + calm * 0.3)) * grow, 0, 1.15);
      let peak = 0;
      for (let step = 0; step < 8; step += 1) peak = Math.max(peak, levelAt(t - step * 0.085, number) - step * step * 0.009);
      light.peakList.value[number] = clamp(peak * grow + 0.07, 0, 1.15);
    }

    return {opened, rage};
  }

  function drawStones(t, beat, shot) {
    footList.length = 0;
    const stand = (item, y = item.base) => { if (y > item.base - item.high * 0.6) footList.push({x: item.x, z: item.z, wide: item.wide * 0.82}); };
    const built = t >= payoff;
    pillarList.forEach((pillar, number) => {
      const out = pillar.born ? clamp((t - pillar.born) / 0.55) : 1;
      if (out <= 0 || shot.hidden.has(pillar.key)) { pillars.hide(number); return; }
      const rise = 1 - (1 - out) ** 3;
      const y = mix(-pillar.high - 5, pillar.base, rise);
      pillars.set(number, {x: pillar.x, y, z: pillar.z, wide: pillar.wide, high: pillar.high, turnY: pillar.turn, glow: built ? clamp(0.16 + heardAt(t, pillar.band) * 0.8 + beat * 0.2) : 0.04 + heardAt(t, pillar.band) * 0.14});
      stand(pillar, y);
    });
    pillars.finish();

    const nameShown = !shot.hidden.has("name");
    if (nameShown) { named.set(0, {x: nameSpot.x, y: nameSpot.base, z: nameSpot.z, wide: nameSpot.wide, high: nameSpot.high, glow: 0.5}); stand(nameSpot); }
    else named.hide(0);
    named.finish();

    reefList.forEach((reef, number) => {
      if (shot.hidden.has(reef.key)) { reefs.hide(number); return; }
      reefs.set(number, {x: reef.x, y: reef.base, z: reef.z, wide: reef.wide, high: reef.high, turnY: reef.turn, glow: 0.2 + beat * 0.3});
      stand(reef);
    });
    reefs.finish();

    const nearGates = gateList.get(shot.number) ?? [];
    for (let number = 0; number < GATES; number += 1) {
      const gate = nearGates[number];
      if (!gate || shot.hidden.has(gate.key)) { gates.hide(number); continue; }
      gates.set(number, {x: gate.x, y: gate.base, z: gate.z, wide: gate.wide, high: gate.high, turnY: gate.turn, glow: clamp(0.2 + heardAt(t, (number * 7) % RAYS) * 0.75 + beat * 0.2)});
      stand(gate);
    }
    gates.finish();

    for (let number = 0; number < SPIKES; number += 1) {
      const spike = spikeList.findLast((item) => item.number === number && item.t <= t && t < item.end + 1.6);
      if (!spike || shot.hidden.has(spike.key)) { spikes.hide(number); continue; }
      const out = clamp((t - spike.t) / 0.28);
      const rise = out < 1 ? 1 - (1 - out) ** 3 : 1 + Math.sin((t - spike.t - 0.28) * 17) * Math.exp(-(t - spike.t - 0.28) * 7) * 0.07;
      const y = mix(-spike.high - 4, spike.base, rise) - smooth(spike.end - 0.1, spike.end + 1.5, t) * (spike.high + 3);
      spikes.set(number, {x: spike.x, y, z: spike.z, wide: spike.wide, high: spike.high, turnX: spike.back, turnY: spike.turn, turnZ: spike.lean, glow: clamp(0.3 + heardAt(t, (number * 5) % RAYS) * 0.6 + beat * 0.3)});
      stand(spike, y);
    }
    spikes.finish();
  }

  // rocks torn from the sea: they grow small and are gone before they would lie on the sun
  function drawTorn(t, beat) {
    const maw = spanList.find((span) => span.kind === "maw" && t >= span.from && t < span.to + 1);
    torns.forEach((item, number) => {
      const age = maw ? t - maw.from - item.wait * 2.2 : -1;
      const turns = Math.floor(age / item.lasts);
      if (age < 0 || maw.from + item.wait * 2.2 + turns * item.lasts > maw.to - 1) { torn.hide(number); return; }
      const share = (age / item.lasts) % 1;
      const pull = share ** 2.3;
      const swirl = item.turn + share * 7;
      spot.set(mix(item.x, sunSpot.x, pull) + Math.cos(swirl) * item.round * share * (1 - share) * 2, mix(-2, sunSpot.y, pull) + Math.sin(Math.PI * Math.min(1, share * 0.9)) * (7 + item.round) * (1 - pull),
               mix(item.z, sunSpot.z, pull) + Math.sin(swirl) * item.round * share * (1 - share));
      const distance = spot.distanceTo(camera.position);
      const off = Math.acos(clamp(corner.copy(spot).sub(camera.position).normalize().dot(light.sunDir.value), -1, 1));
      const clear = smooth(light.sunR.value * 0.95, light.sunR.value * 1.3, off - item.wide / distance) * smooth(14, 30, distance);
      torn.set(number, {x: spot.x, y: spot.y, z: spot.z, wide: item.wide * smooth(0, 0.1, share) * clear * (1 + beat * 0.12), turnX: item.spin[0] * age, turnY: item.spin[1] * age, glow: 0.5 + share * 0.5});
    });
    torn.finish();
  }

  // the guest of a calm view: one great rock that hangs beside the sun, with small ones round it
  function drawRock(t, beat, shot) {
    const shown = shot.guest === "rock";
    const from = VIEWS[shot.name](0, shot.side, 0);
    // it hangs clear of the disk, on the side of the sun where this view has the more sky
    const {sun} = aimAt(probe, shot, shot.t + 0.5);
    probe.getWorldDirection(spot);
    const looking = Math.atan2(-spot.x, -spot.z);
    const turn = (Math.abs(looking) > 0.02 ? Math.sign(looking) : -shot.side) * Math.max(sun.wide + (isTall ? 0.11 : 0.2), isTall ? 0.29 : 0.5);
    for (let number = 0; number < 5; number += 1) {
      if (!shown) { rock.hide(number); continue; }
      const far = 74;
      const drift = (t - shot.t) * 0.35;
      const [ox, oy, oz] = number ? [Math.sin(number * 2.4 + t * 0.3) * (7 + number), Math.cos(number * 1.9 + t * 0.24) * 6 - 1, Math.sin(number * 3.1) * 7] : [0, 0, 0];
      rock.set(number, {x: from.at[0] - Math.sin(turn) * far + ox * (isTall ? 0.5 : 1) + drift * Math.sign(-turn), y: from.at[1] + Math.tan(0.24) * far + oy + Math.sin(t * 0.8) * 0.7 + (number ? 0 : beat * 0.5), z: from.at[2] - Math.cos(turn) * far + oz,
                        wide: number ? 0.8 + (number % 3) * 0.5 : (isTall ? 4.4 : 6), turnX: 0.3 + t * 0.11 * (number + 1) * 0.5, turnY: t * 0.17 + number, glow: 0.5 + beat * 0.4});
    }
    rock.finish();
  }

  function drawWalls(t, beat) {
    const seenList = wallList.filter((wall) => t >= wall.t && t < wall.t + WALL_LASTS).slice(-WALL_COUNT);
    for (let number = 0; number < WALL_COUNT; number += 1) {
      const wall = seenList[number];
      let shown = null;
      if (wall) {
        const age = t - wall.t;
        const z = WALL_FROM + age * WALL_SPEED;
        const high = wall.high * smooth(0, 0.35, age) * smooth(WALL_LASTS, WALL_LASTS - 0.8, age) * (0.72 + beat * 0.75) * smooth(10, 44, camera.position.z - z);
        shown = {z, high, x: wall.x, half: wall.half};
      }
      // its place in the list follows the wall, so its flames stay its own
      const slot = wall ? wallList.indexOf(wall) % WALL_COUNT : -1;
      if (shown) { walls.show(slot, t, shown); extra.wallList.value[slot].set(shown.z, shown.high, shown.x, shown.half); }
    }
    const used = new Set(seenList.map((wall) => wallList.indexOf(wall) % WALL_COUNT));
    for (let slot = 0; slot < WALL_COUNT; slot += 1) if (!used.has(slot)) { walls.show(slot, t, null); extra.wallList.value[slot].set(0, 0, 0, 0); }
    // two more stand along the edges of the chasm
    const rift = envelope(t, "rift", 2.2, 1.6);
    [-1, 1].forEach((half, number) => walls.show(WALL_COUNT + number, t, rift > 0.05 ? {z: half * (1 + rift * 8) * 2.3, high: rift * (5 + beat * 5), x: -110, half: 92} : null, {along: true}));
  }

  function drawArcs(t) {
    const seenList = strikeList.filter((strike) => t > strike.t - ARC_EARLY && t < strike.t + 0.75);
    for (let number = 0; number < ARCS; number += 1) {
      const strike = seenList[number];
      if (!strike) { arcs.show(number, t, null, {head: 0, tail: 0, wide: 0}); continue; }
      const disk = light.sunR.value * SUN_FAR;
      arcPoints[0].copy(place(strike.at, disk));
      arcPoints[1].copy(place(strike.at * 0.8, disk + strike.high * 1.1)).z += strike.near;
      arcPoints[2].set(strike.x * 1.25, strike.high, strike.z - 14);
      arcPoints[3].set(strike.x, -0.5, strike.z);
      arcs.show(number, t, arcPoints, {head: clamp((t - strike.t + ARC_EARLY) / ARC_EARLY) ** 1.4, tail: smooth(strike.t + 0.12, strike.t + 0.74, t), wide: strike.wide});
    }
  }

  return {draw(t, now) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 7);
    const progress = clamp(t / payoff);
    const shot = shotAt(t);
    const {opened, rage} = setSun(shot, t, now, beat, progress);
    sunSpot.copy(light.sunDir.value).multiplyScalar(SUN_FAR);
    right.crossVectors(light.sunDir.value, up.set(0, 1, 0)).normalize();
    up.crossVectors(right, light.sunDir.value);

    // 1. Lightning, and the storm it comes from
    let flashed = 0;
    for (const bolt of bolts) bolt.visible = false;
    for (const item of boltList) {
      const age = t - item.t;
      if (age < 0 || age > 0.6) continue;
      flashed = Math.max(flashed, Math.exp(-age * 9) * (0.5 + item.s * 0.5));
      if (age < 0.26 && !(age > 0.08 && age < 0.12)) {
        bolts[item.shape].visible = true;
        bolts[item.shape].position.set(item.x, 0, item.z);
      }
    }
    light.bolt.value = flashed;
    light.storm.value = shot.guest === "storm" ? smooth(shot.t - 0.1, shot.t + 0.4, t) : 0;
    light.stormSide.value = shot.side;

    // 2. The sea
    water.seaTime.value = t * 0.9 + wayAt(t) * 0.4;
    water.swell.value = 0.55 + now.intensity * 0.6 + rage * 0.45 + beat * 0.14;
    water.rift.value = envelope(t, "rift", 2.2, 1.6);
    extra.beatAge.value = beatNow.age;
    extra.beatPower.value = beatNow.power * (t < payoff ? smooth(0.16, 0.45, progress) * 0.8 : 1);
    eclipse.splash(t, ringEvents);

    // 3. The camera
    aimAt(camera, shot, t);
    const hurt = hurtList.reduce((most, item) => (t >= item.t && t - item.t < 0.5 ? Math.max(most, item.power * Math.exp(-(t - item.t) * 9)) : most), 0);
    const landed = spanList.reduce((most, span) => (t >= span.from ? Math.max(most, Math.exp(-(t - span.from) * 2.4)) : most), 0);
    const shake = now.kick * 0.06 + rage * beat * 0.3 + hurt * 0.55 + landed * 0.9;
    camera.position.y = Math.max(camera.position.y, eclipse.highAt(camera.position.x, camera.position.z) + 1.2);
    camera.position.x += Math.sin(t * 47) * shake * 0.35;
    camera.position.y += Math.sin(t * 59 + 1) * shake * 0.35;
    camera.rotateZ(Math.sin(t * 0.55) * 0.012 * (1 + rage * 2) + now.snare * rage * 0.012 * (beatNow.number % 2 ? 1 : -1));
    camera.fov *= 1 - beat * (0.035 + rage * 0.03);
    camera.updateMatrixWorld();
    eclipse.dome.position.copy(camera.position);
    // the calm beat's ring starts before the eye and runs out over the water to it
    camera.getWorldDirection(spot).setY(0).normalize();
    const ringed = beatNow.number < 0 || progress < 0.16 ? 0 : (0.55 + beatNow.power * 0.45) * (1 - rage) * (t < payoff ? smooth(0.16, 0.5, progress) : 1);
    extra.pulseRing.value.set(camera.position.x + spot.x * 34, camera.position.z + spot.z * 34, beatNow.age, ringed);

    // 4. What stands, flies and burns
    crust.show(t, {eye: camera.position, sunDir: light.sunDir.value, sunR: light.sunR.value, opened: light.opened.value, beat});
    drawStones(t, beat, shot);
    drawTorn(t, beat);
    drawRock(t, beat, shot);
    footList.sort((one, two) => Math.hypot(one.x - camera.position.x, one.z - camera.position.z) - Math.hypot(two.x - camera.position.x, two.z - camera.position.z));
    extra.footList.value.forEach((value, number) => value.set(footList[number]?.x ?? 0, footList[number]?.z ?? 0, footList[number]?.wide ?? 0));
    spray.show(beatNow.age, beatNow.power * (t < payoff ? 0.4 : 0.8 + rage * 0.5));
    drawWalls(t, beat);
    drawArcs(t);
    ash.show(t, wayAt(t) * 0.5, {hot: rage * 0.55 + (t < payoff ? progress * 0.12 : now.intensity * 0.1), beat});
    snow.visible = shot.guest === "ash";
    snow.show(t, wayAt(t) * 0.3, {hot: 0, beat});
    meteors.show(t);
    sparks.show(t);
    lifted.show(t);
    stage.bloom.strength = 0.27 + light.flash.value * 0.28 + rage * beat * 0.08;
    stage.render(t, now.kick * 0.12 + rage * beat * 0.35 + light.flash.value * 0.7 + opened * beat * 0.2);
  }};
}
