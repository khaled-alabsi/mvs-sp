// A flight through an old radio whose third eye is a green tuning tube, and each station is a world. The camera goes from the eye to the lit
// dial and the city of tubes inside, falls through the eye when its wedge shuts, visits seven bent and wobbling stations, and passes the noise
// between them. In the loudest parts a sky of eyes opens, all stations run into each other, or the radio blows itself up over a night city.
// At "good night" the eye draws together into one green line and is gone.
import * as THREE from "three";
import {buildPipe, mesh, TAU} from "../kit/magiceye-common.js";
import {buildDial} from "../kit/magiceye-dial.js";
import {buildEye} from "../kit/magiceye-eye.js";
import {buildEyeSky, buildMix, buildOverload} from "../kit/magiceye-events.js";
import {buildAerials, buildDunes, buildTown} from "../kit/magiceye-lands.js";
import {buildBand, buildMarket} from "../kit/magiceye-market.js";
import {buildMaterials} from "../kit/magiceye-materials.js";
import {buildMeadow, buildMoonTea} from "../kit/magiceye-meadow.js";
import {buildPipeline} from "../kit/magiceye-post.js";
import {buildInside, buildTubeMaker} from "../kit/magiceye-radio.js";
import {buildStatic} from "../kit/magiceye-static.js";
import {buildWorld} from "../kit/magiceye-world.js";
import {clamp, mix, smooth} from "../kit/song.js";

// What this song shows: from which second (moved to the nearest beat), what, and which view of it
const PROGRAM = [
  [0, "eye"], [5.4, "dial", 0], [11.2, "dial", 1], [17.8, "inside", 0], [23.4, "inside", 1], [26.6, "dive"],
  [29, "meadow", 2], [35.5, "moon", 2],                                   // shown only when no event takes the first drop
  [41.9, "static", 0], [43.6, "dial", 2], [47.4, "dial", 3], [50, "dive"],
  [51.6, "meadow", 0], [56.4, "meadow", 1], [61.3, "static", 1],[63.6, "moon", 0], [68.4, "moon", 1], [72, "moon", 2], [74.4, "dive"],
  [75.7, "market", 0], [79.4, "market", 2], [82.9, "static", 2],[85.8, "band", 0], [90, "band", 1], [94.6, "band", 2], [99, "band", 0], [102.8, "dive"],
  [104.4, "dunes", 0], [109, "dunes", 1], [113.8, "dunes", 2], [117.1, "dive"], [118.7, "aerials", 0], [123.6, "aerials", 1], [128.4, "aerials", 2],
  [133.1, "town", 0], [136.8, "town", 1],
  [140.25, "market", 1], [146, "band", 2], [151, "aerials", 1], [156, "dunes", 1],        // shown only when no event takes them
  [161.7, "inside", 2], [165.4, "eye"], [168.9, "inside", 3], [171.6, "tour"], [176.07, "night"],
];
const TOUR = [["market", 2], ["band", 1], ["town", 2], ["aerials", 1], ["meadow", 0], ["moon", 1], ["dunes", 2], ["band", 2], ["market", 0], ["town", 1]];

// The front of the radio round the eye: walnut with a round hole, rings of brass, cloth on both sides
function buildFace(materials) {
  const group = new THREE.Group();
  const board = new THREE.Shape();
  board.moveTo(-16, -15);
  board.lineTo(16, -15);
  board.lineTo(16, 15);
  board.lineTo(-16, 15);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 1.36, 0, TAU, true);
  board.holes.push(hole);
  const wood = materials.walnut.clone();
  wood.map = materials.walnutMap.clone();
  wood.map.repeat.set(0.085, 0.17);
  wood.map.offset.set(0.5, 0.3);
  group.add(mesh(new THREE.ExtrudeGeometry(board, {depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 5, curveSegments: 72}), wood, 0, 0, -1.05));
  group.add(mesh(new THREE.TorusGeometry(2.05, 0.11, 20, 128), materials.brass, 0, 0, -0.42));
  group.add(mesh(new THREE.TorusGeometry(2.3, 0.035, 12, 128), materials.brass, 0, 0, -0.42));
  for (let k = 0; k < 12; k += 1) {
    const angle = k / 12 * TAU + 0.26;
    group.add(mesh(new THREE.SphereGeometry(0.085, 16, 10), materials.brass, Math.cos(angle) * 2.05, Math.sin(angle) * 2.05, -0.3));
  }
  // two windows of woven cloth behind brass bars, left and right, and a fluted band above and below
  for (const side of [-1, 1]) {
    group.add(mesh(new THREE.PlaneGeometry(4.6, 6.4), materials.cloth, side * 6.4, 0, -0.36));
    for (const [wide, high, x, y] of [[4.9, 0.22, 0, 3.3], [4.9, 0.22, 0, -3.3], [0.22, 6.6, -2.35, 0], [0.22, 6.6, 2.35, 0]]) group.add(mesh(new THREE.CapsuleGeometry(Math.min(wide, high) / 2, Math.max(wide, high), 6, 14).rotateZ(wide > high ? Math.PI / 2 : 0), materials.brass, side * 6.4 + x, y, -0.33));
    for (let k = -1; k <= 1; k += 1) group.add(mesh(new THREE.CapsuleGeometry(0.06, 6.3, 6, 12), materials.brass, side * 6.4 + k * 1.15, 0, -0.26));
    for (let k = 0; k < 3; k += 1) group.add(mesh(new THREE.CapsuleGeometry(0.07 + k % 2 * 0.04, 17, 6, 14).rotateZ(Math.PI / 2), k === 1 ? materials.brass : materials.walnut, 0, side * (4.3 + k * 0.34), -0.46));
  }
  return group;
}

// A wind-up key of brass for the clockwork fish
function buildKey(materials) {
  const key = new THREE.Group();
  key.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12), materials.brass, 0, 0.25, 0));
  for (const side of [-1, 1]) key.add(mesh(new THREE.TorusGeometry(0.19, 0.055, 10, 28), materials.brass, side * 0.2, 0.62, 0));
  return key;
}

export function buildMagiceye({renderer, song, random, study}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const camera = new THREE.PerspectiveCamera(50, size.x / size.y, 0.1, 900);
  const materials = buildMaterials();
  const makeTube = buildTubeMaker(materials);
  const pulseList = song.buildPulse();

  const beatNumber = (t) => {
    let low = 0, high = pulseList.length;
    while (low < high) { const middle = (low + high) >> 1; if (pulseList[middle].t <= t) low = middle + 1; else high = middle; }
    return low - 1;
  };
  const beatAt = (t) => {
    const number = beatNumber(t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.453;
    const power = pulseList[number]?.s ?? 0.3;
    const age = number < 0 ? 9 : t - start;
    return {number, share: clamp((t - start) / (end - start)), age, power, hit: power * Math.exp(-age * 9)};
  };
  const onBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), 0);
  // the way gone: faster where the song is loud
  const travelAt = (t) => song.read(song.travelled, t);

  // 1. The radio itself: one scene that holds its front with the eye, its dial and its inside
  const radio = buildWorld(renderer, {top: 0x241008, mid: 0x6a3418, low: 0x1c1008, cloud: 0x8a4a20, cover: 0.3, sun: 0x000000,
    key: 0xffc890, keyPower: 2.8, keyDir: [-0.55, 0.65, 0.6], second: 0x50ff90, secondPower: 1.1, hemi: 0.9, fog: 0x3a1c0c, fogNear: 22, fogFar: 70, env: 0.95}, {reach: 17});
  const face = buildFace(materials);
  const eye = buildEye(renderer, materials);
  face.add(eye);
  const eyeLight = new THREE.PointLight(0x48ff80, 3, 12, 1.6);
  eyeLight.position.set(0, 0, 1.3);
  const warmLight = new THREE.PointLight(0xffa850, 14, 16, 1.5);
  warmLight.position.set(-4, 3, 2.5);
  face.add(eyeLight, warmLight);
  const dial = buildDial(materials);
  const inside = buildInside(materials, makeTube);
  const lampLight = new THREE.PointLight(0xff9a40, 22, 30, 1.4);
  lampLight.position.set(0, 4.5, -3);
  inside.add(lampLight);
  radio.scene.add(face, dial, inside);

  // 2. The stations, the noise between them and the three events, all built at once so that every moment can be drawn alone
  const stations = {meadow: buildMeadow(renderer, materials), moon: buildMoonTea(renderer, materials, makeTube), market: buildMarket(renderer, materials),
    band: buildBand(renderer, materials), dunes: buildDunes(renderer, materials), aerials: buildAerials(renderer, materials), town: buildTown(renderer, materials)};
  const station = (name) => stations[name];
  const makers = {makeChair: stations.meadow.makeChair, makeFish: stations.market.makeFish, makeSnail: stations.band.makeSnail};
  const noise = buildStatic(renderer, materials, makers);
  const eventBuilt = {wide: buildEyeSky(renderer, materials), mix: buildMix(renderer, materials, station, makers), overload: buildOverload(renderer, materials, makeTube)};
  const pipeline = buildPipeline(renderer, radio.scene, camera);

  // the clockwork fish that passes the dial
  const windFish = new THREE.Group();
  const fish = makers.makeFish(3);
  const key = buildKey(materials);
  key.position.set(-0.1, 0.3, 0);
  windFish.add(fish, key, buildPipe([[0.9, -0.05, 0], [1.1, -0.25, 0.02], [1.02, -0.45, 0.02]], 0.025, materials.brass, {segments: 12}));
  windFish.scale.setScalar(0.62);
  radio.scene.add(windFish);

  // 3. The extreme events: only in the loudest parts. A lower share is taken only while the louder ones hold no room for three.
  const slotList = [];
  for (const share of [0.8, 0.7, 0.6]) {
    for (const span of song.findExtremeSpans(share)) {
      if (slotList.some((slot) => slot.from < span.to && slot.to > span.from)) continue;
      const room = Math.min(3 - slotList.length, Math.floor((span.to - span.from) / 9.5));
      const long = Math.min(12.5, (span.to - span.from) / room);
      for (let k = 0; k < room; k += 1) slotList.push({from: onBeat(span.from + k * long), to: onBeat(span.from + (k + 1) * long)});
    }
    if (slotList.length >= 3) break;
  }
  slotList.sort((one, two) => one.from - two.from);
  const kindList = ["wide", "mix", "overload"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
  const eventList = slotList.map((slot, number) => ({kind: kindList[number], ...slot}));

  // the program on the beats, with the events laid over it
  const planList = PROGRAM.map(([from, kind, view = 0]) => ({from: from ? onBeat(from) : 0, kind, view}));
  const free = planList.filter((entry) => !eventList.some((event) => entry.from >= event.from - 0.3 && entry.from < event.to - 0.3));
  for (const event of eventList) {
    free.push({from: event.from, kind: "event", event});
    const under = planList.findLast((entry) => entry.from <= event.to + 0.3);
    const taken = [...free, ...eventList].some((entry) => entry !== event && Math.abs(entry.from - event.to) < 0.9);
    if (!taken && under) free.push({...under, from: event.to});
  }
  const timeline = free.sort((one, two) => one.from - two.from);
  timeline.forEach((entry, number) => { entry.to = timeline[number + 1]?.from ?? song.seconds; });
  // the green flashes: where the camera has fallen through the eye, and where an event breaks in
  const flashList = timeline.filter((entry, number) => timeline[number - 1]?.kind === "dive" || entry.kind === "event").map((entry) => entry.from);

  const showRadio = (group) => {
    face.visible = group === face;
    dial.visible = group === dial;
    inside.visible = group === inside;
    windFish.visible = false;
  };

  // the eye in its walnut: `gap` the wedge, `far` how far one looks at it from
  function drawEye(ctx, {gap, glow = 1, shut = 0, far, turn = 0, rise = 0, aim = 0, room = 1}) {
    showRadio(face);
    eye.set(gap, glow, ctx.t, shut);
    eyeLight.intensity = 2.6 * glow * (1 - shut) * (1 + ctx.beat.hit * 2);
    warmLight.intensity = 14 * room * (1 + ctx.beat.hit * 1.2);
    const reach = far * (isTall ? 1.22 : 1);
    camera.position.set(Math.sin(turn) * reach, rise, Math.cos(turn) * reach);
    camera.lookAt(0, aim, -0.2);
    radio.follow(new THREE.Vector3(0, 0, 0));
    return 36;
  }
  // the wedge opens and shuts with the loudness, and closes a little on each beat
  const gapAt = (ctx) => clamp(2.5 - ctx.now.loud * 2.9 - ctx.beat.hit * 0.7, -0.2, 2.2);

  function drawDial(ctx, view) {
    showRadio(dial);
    const {t, age, from} = ctx;
    // the pointer glides, stops, goes back
    const needle = (time) => 4.3 * Math.sin((travelAt(time) - travelAt(from)) * 0.75 + view * 2.1) * (0.82 + 0.18 * Math.sin(time * 2.3));
    // "close the other two": two lamps go out, one after the other, and the green one stays
    const lamps = [1 - smooth(45, 45.25, t) * (1 - smooth(50, 51, t)), 1, 1 - smooth(46.4, 46.65, t) * (1 - smooth(50, 51, t))];
    dial.show(t, song, ctx.now, ctx.beat, lamps, needle);
    let fov = 40;
    if (view === 0 || view === 2) {
      // a tall picture is turned, so the glass runs from its foot to its head
      if (isTall) camera.up.set(Math.sin(1.12), Math.cos(1.12), 0);
      const far = isTall ? 12 : 11.6;
      camera.position.set(Math.sin(age * 0.23 - 0.5) * 2.4, -0.2 - age * 0.05, far - age * (view === 2 ? 0.55 : 0.35));
      camera.lookAt(view === 2 ? age * 0.03 : 0, -0.55, 0);
    } else if (view === 1) {                                        // along the glass beside the pointer
      camera.position.set(needle(t - 0.35) - 3.4 + age * 0.14, -1.25 + age * 0.05, 2.5);
      camera.lookAt(needle(t - 0.15) + 0.7, -0.5, 0);
      fov = 50;
    } else {                                                        // the green lamp close, and the clockwork fish goes by
      camera.position.set(1.6 - age * 0.35, -0.9, (isTall ? 8 : 5.6) - age * 0.15);
      camera.lookAt(0, -0.75, 0);
      fov = 44;
      windFish.visible = true;
      windFish.position.set(-3.6 + age * 1.5, -0.25 + Math.sin(t * 5) * 0.12, 1.1);
      windFish.rotation.set(0, -0.15, Math.sin(t * 5) * 0.08);
      fish.swim(t * 16);
      key.rotation.y = t * 7;
    }
    radio.follow(new THREE.Vector3());
    return fov;
  }

  function drawInside(ctx, view, {white = 0} = {}) {
    showRadio(inside);
    const {t, age, beat, from} = ctx;
    inside.show(t, song, ctx.now, beat, {travel: travelAt(t), white, guest: view === 1 || view === 2});
    lampLight.intensity = 22 * (1 + beat.hit * 0.9 + white * 2);
    let fov = 52;
    if (view === 0) {                                               // over the city, coming down
      // a tall picture looks up into the case past two tubes that stand close
      camera.position.set(-5 + age * 0.75, (isTall ? 4.6 : 6.4) - age * (isTall ? 0.2 : 0.42), 11 - age * 0.55);
      camera.lookAt(0, isTall ? 4.2 : 2.0, -5);
    } else if (view === 1) {                                        // low between the parts, past a tube and its moth
      camera.position.set(-7.2 + age * 1.0, 1.9 + age * 0.14, 2.4 - age * 0.25);
      camera.lookAt(-0.6 + age * 0.45, 2.3, -5.4);
      fov = 56;
    } else if (view === 2) {                                        // along the row of tubes
      camera.position.set(9.5 - age * 1.1, 2.7, -0.4 - age * 0.12);
      camera.lookAt(2.5 - age * 0.9, 2.0, -6.4);
      fov = 54;
    } else {                                                        // all roaring, the camera swings round
      const round = (t - from) * 0.42 - 0.55;
      camera.position.set(Math.sin(round) * 11.5, (isTall ? 2.6 : 3.4) + (t - from) * 0.6, -4 + Math.cos(round) * 11.5);
      camera.lookAt(0, isTall ? 4.0 : 2.2, -5.5);
      fov = 58;
    }
    radio.follow(new THREE.Vector3(camera.position.x * 0.4, 0, -4));
    return fov;
  }

  const drawStation = (ctx, name, view) => {
    const fov = stations[name].draw({...ctx, view, softness: clamp(0.08 + (ctx.t - 133) * 0.085, 0.08, 0.7)});
    return {shown: stations[name].scene, fov};
  };

  // What a moment of the program shows: {shown, fov, warp, snow}
  function drawEntry(entry, ctx) {
    const {t, age, beat, from, long} = ctx;
    const share = (t - from) / long;
    if (entry.kind === "eye") {
      const warm = from < 1 ? smooth(0, 3.4, t) : 1;
      const round = (t - from) / long;
      return {shown: radio.scene, fov: drawEye(ctx, {gap: gapAt(ctx), glow: 0.2 + 0.8 * warm, room: 0.45 + 0.55 * warm,
        far: from < 1 ? mix(3.6, 7.4, smooth(0, 1, round)) : mix(8, 4.4, round), turn: from < 1 ? mix(-0.55, 0.22, round) : mix(0.45, -0.25, round), rise: from < 1 ? mix(0.8, -0.2, round) : -0.5})};
    }
    if (entry.kind === "dive") {
      const fall = Math.pow(clamp(share), 2.4);
      return {shown: radio.scene, flash: smooth(0.83, 1, share), warp: fall * 1.6,
        fov: drawEye(ctx, {gap: mix(1.8, -0.35, smooth(0, 0.62, share)), glow: 1 + fall * 0.9, far: mix(7, 0.95, fall), turn: 0.5 * (1 - smooth(0, 0.8, share)), rise: 0.4 * (1 - share)})};
    }
    if (entry.kind === "dial") return {shown: radio.scene, fov: drawDial(ctx, entry.view)};
    if (entry.kind === "inside") return {shown: radio.scene, fov: drawInside(ctx, entry.view, {white: entry.view === 3 ? 0.18 : 0}), warp: entry.view === 3 ? 0.5 : 0};
    if (entry.kind === "static") return {shown: noise.scene, fov: noise.draw({...ctx, variant: entry.view}),warp: 1.2, snow: 0.55 * (1 - smooth(0, 0.6, t - from) * 0.7)};
    if (entry.kind === "tour") {                                    // station after station, one every two beats
      const step = Math.floor((beat.number - beatNumber(from + 0.01)) / 2);
      const [name, view] = TOUR[((step % TOUR.length) + TOUR.length) % TOUR.length];
      return {...drawStation({...ctx, age: 2.5 + (t - from) % 1}, name, view), warp: 0.9, split: beat.hit};
    }
    if (entry.kind === "night") {                                   // "good night": shut, a thin green line, gone, one crackle
      const gone = smooth(177.9, 178.7, t);
      const crackle = Math.exp(-Math.max(0, t - 179.15) * 14) * (t >= 179.15 ? 1 : 0);
      return {shown: radio.scene, snow: crackle * 2.2, warp: crackle * 2,
        fov: drawEye(ctx, {gap: mix(1.4, -0.3, smooth(176.2, 177.2, t)), glow: 1 - gone, shut: smooth(176.9, 177.8, t), room: 1 - 0.4 * smooth(177, 179, t) + crackle, far: 5.2 + (t - from) * 0.45, turn: 0.18 - (t - from) * 0.05})};
    }
    if (entry.kind === "event") return drawEvent(entry.event, ctx);
    return {...drawStation(ctx, entry.kind, entry.view), warp: 0.55};
  }

  function drawEvent(event, ctx) {
    const {t, beat} = ctx;
    const passed = t - event.from, long = event.to - event.from;
    if (event.kind === "wide") {
      if (passed < 2.6) {                                           // the eye grows, its glass comes near, the wedge shuts
        const share = passed / 2.6;
        eye.scale.setScalar(1 + share * share * 0.5);
        return {shown: radio.scene, flash: smooth(0.86, 1, share), warp: share * 1.2,
          fov: drawEye(ctx, {gap: mix(2.2, -0.4, smooth(0, 0.75, share)), glow: 1 + share, far: mix(8.5, 2.2, smooth(0, 1, share)), turn: 0.4 * (1 - share)})};
      }
      return {shown: eventBuilt.wide.scene, fov: eventBuilt.wide.draw({...ctx, age: passed - 2.6, long: long - 2.6}), warp: 0.4};
    }
    if (event.kind === "mix") {
      const beats = beatNumber(t) - beatNumber(event.from + 0.01);
      return {...eventBuilt.mix.draw({...ctx, age: passed, beats}), warp: 0.9};
    }
    if (passed < 2.2) return {shown: radio.scene, fov: drawInside({...ctx, age: passed * 2, from: event.from}, 0, {white: smooth(0, 2, passed)}), warp: passed * 0.4, flash: smooth(1.95, 2.2, passed) * 0.7};
    return {shown: eventBuilt.overload.scene, fov: eventBuilt.overload.draw({...ctx, age: passed - 2.2, long: long - 2.2}), warp: 0.25};
  }

  // ---- single places by name, for work on them ----
  const studies = {
    open: (ctx) => drawEye(ctx, {gap: 1.9, far: 6.4, turn: 0.12}),
    shut: (ctx) => drawEye(ctx, {gap: -0.25, far: 7.4}),
    static: (ctx) => noise.draw(ctx),
  };
  const studyList = study ? study.split(",") : null;

  function draw(t, now) {
    const beat = beatAt(t);
    camera.up.set(0, 1, 0);
    eye.scale.setScalar(1);
    eventBuilt.mix.hidden();
    const found = timeline.findLast((one) => one.from <= t) ?? timeline[0];
    const entry = found;
    const long = entry.to - entry.from;
    const ctx = {t, now, beat, camera, song, isTall, travel: travelAt(t), travelAt, from: entry.from, long, age: travelAt(t) - travelAt(entry.from)};
    let drawn;
    if (studyList) {
      const name = studyList[Math.floor(t) % studyList.length];
      const moment = 40 + (t % 1) * 20;
      Object.assign(ctx, {t: moment, beat: beatAt(moment), now: song.at(moment), travel: travelAt(moment), age: 3, from: moment - 3, long: 8});
      const base = name.replace(/\d$/, "");
      drawn = stations[base] ? drawStation(ctx, base, Number(name.slice(-1))) : {shown: name === "static" ? noise.scene : radio.scene, fov: studies[name](ctx)};
    } else drawn = drawEntry(entry, ctx);

    const {shown, fov, warp = 0, snow = 0, split = 0} = drawn;
    let flash = drawn.flash ?? 0;
    for (const at of flashList) if (t >= at) flash = Math.max(flash, Math.exp(-(t - at) * 8) * 0.9);
    const loud = entry.kind === "event";
    // the picture kicks in on each beat, and in an event it shakes
    const push = beat.hit * (loud ? 0.055 : 0.03);
    camera.fov = (isTall ? Math.min(92, fov * 1.42) : fov) * (1 - push);
    if (loud) camera.rotateZ(Math.sin(t * 37) * 0.012 * now.kick);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    pipeline.bloom.strength = 0.32 + 0.22 * now.kick + (loud ? 0.1 : 0);
    pipeline.render(ctx.t, {shown, warp: warp * (0.6 + now.intensity), snow, flash, split: split + now.snare * 0.3 + (loud ? now.kick * 0.5 : 0)});
  }

  return {draw, facts: () => ({
    events: eventList.map((event) => ({kind: event.kind, from: +event.from.toFixed(2), to: +event.to.toFixed(2)})),
    program: timeline.map((entry) => `${entry.from.toFixed(1)} ${entry.kind === "event" ? entry.event.kind.toUpperCase() : entry.kind + " " + entry.view}`),
  })};
}
