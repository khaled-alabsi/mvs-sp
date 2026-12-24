// "Kopf durch die Wand": a mountain ram goes through every wall there is, and behind each one lies another land.
import * as THREE from "three";
import {BONE, buildRams, hornAt} from "../kit/ram-body.js";
import {GAP, buildBreath, buildGuests, buildRow} from "../kit/ram-events.js";
import {buildGround, buildSky, buildThings} from "../kit/ram-land.js";
import {SUNS, buildLight, buildShadows, setLands} from "../kit/ram-light.js";
import {SIZE, buildBones, buildPose, buildWay, poseOnWay, solve} from "../kit/ram-moves.js";
import {buildWall} from "../kit/ram-walls.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), {sin, cos, exp, max, min, abs, PI} = Math;
// The way through the lands: the wall that ends each one; the first wall bears the name
const ROUTE = [["meadow", "stone"], ["snow", "ice"], ["sunflower", "hay"], ["library", "books"], ["harbour", "tin"], ["sea", "coral"], ["stage", "glass"], ["candy", "gingerbread"], ["desert", "tiles"], ["autumn", "hedge"], ["snow", "clocks"], ["library", "brick"], ["sunflower", "tiles"], ["harbour", "books"], ["autumn", "stone"], ["desert", "ice"]];
const REACH = 1.42, HERD = 150;
const bump = (t, from, to) => smooth(from, from + 0.12 * (to - from), t) * (1 - smooth(to - 0.3 * (to - from), to, t));

export function buildRam({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.26, glowRadius: 0.6, glowFrom: 0.95, tallWider: 1.32, contrast: 0.25}), {scene, camera, isTall} = stage, light = buildLight(), shadow = buildShadows(renderer, light);
  camera.far = 1500; camera.near = 0.08;
  const own = {uBands: {value: new Float32Array(64)}, uDance: {value: 0}, uMiddle: {value: V()}, uBounce: {value: 0}, uKick: {value: 0}, uEven: {value: 0}};
  const rams = buildRams(light, 2), herd = buildRams(light, HERD, {detail: 0.4, locks: 560, wide: 2.5, segments: 3}), ground = buildGround(light, own), sky = buildSky(light), things = buildThings(light, own, random), wall = buildWall(light, own, random), more = [0, 1, 2].map(() => buildWall(light, own, random)), row = buildRow(light, own), breath = buildBreath(light), {bird, snail} = buildGuests(light), pose = buildPose(), bones = buildBones();
  scene.add(sky, ground, ...Object.values(things.groups), wall, ...more, row, rams, herd, breath, bird, snail);

  // 1. the song: its beat (the measurement counts 143.6 a minute), its breath, where the great moments lie
  const pulse = song.buildPulse(), beat = 60 / song.tempo, snap = (t) => pulse.reduce((best, one) => (abs(one.t - t) < abs(best - t) ? one.t : best), pulse[0].t), parts = song.parts.map((part, n) => ({...part, to: song.parts[n + 1]?.t ?? song.seconds}));
  const first = parts.find((part) => part.t > 8).t, breathPart = parts.filter((part) => part.t > song.seconds * 0.45 && part.t < song.seconds * 0.9).reduce((best, part) => (part.level < best.level ? part : best)), free = breathPart.to, end = parts.at(-1).t;
  const order = ["row", "giant", "herd"]; for (let n = 2; n > 0; n -= 1) { const k = Math.floor(random() * (n + 1)); [order[n], order[k]] = [order[k], order[n]]; }
  const LONG = {row: 11.4, giant: 12.6, herd: 11.8}, span = (kind, from) => ({kind, from: snap(from), to: snap(from + LONG[kind])});
  const events = [span(order[0], 35 + random() * 5), span(order[1], 78 + random() * 7), span(order[2], 147 + random() * 3)];

  // 2. the scenes between them: each holds one wall and one blow, on a beat
  const sceneList = [], fill = (from, to) => { const count = max(1, Math.round((to - from) / 6.4)); for (let n = 0; n < count; n += 1) sceneList.push({kind: "wall", from: n ? snap(mix(from, to, n / count)) : from, to: n === count - 1 ? to : snap(mix(from, to, (n + 1) / count))}); };
  sceneList.push({kind: "first", from: 0, to: snap(first + 4.6), hit: snap(first)});
  const stops = [{to: sceneList[0].to}, events[0], events[1], {kind: "breath", from: breathPart.t, to: snap(free + 4.4), hit: snap(free)}, events[2], {kind: "end", from: end, to: song.seconds + 1}];
  for (let n = 1; n < stops.length; n += 1) { if (stops[n].from - stops[n - 1].to > 2.5) fill(stops[n - 1].to, stops[n].from); else stops[n].from = stops[n - 1].to; sceneList.push({...stops[n]}); }
  let at = 0;
  sceneList.forEach((one, n) => {
    const seedOf = n + 1, long = one.to - one.from; one.seed = [random(), random(), random(), random()];
    if (["wall", "first", "breath"].includes(one.kind)) {
      [one.before, one.wall] = ROUTE[at % ROUTE.length]; at += 1; one.behind = ROUTE[at % ROUTE.length][0]; one.seedOf = seedOf; one.hit ??= snap(one.from + long * 0.54); one.isSlow = one.kind === "wall" && n % 3 === 1; one.kid = one.kind === "wall" && n % 5 === 2;
      const run = one.kind === "breath" ? 0 : 1.75, start = one.hit - run, fast = 6.6 + 1.6 * one.seed[0], backs = n % 2 === 0 && start - one.from > 1.1;
      one.start = start; one.backs = backs;
      const speedAt = one.kind === "breath" ? (t) => (t < one.hit - 0.5 ? 0 : t < one.hit ? 1.1 * smooth(one.hit - 0.5, one.hit, t) : 1.7 * (1 - smooth(one.hit + 2.6, one.hit + 3.8, t)))
        : (t) => (t < start ? (backs ? -1.15 * bump(t, start - 1.3, start - 0.15) : 0) : t < one.hit ? fast * smooth(start, start + 1.25, t) : (fast * 0.3 + (2.2 - fast * 0.3) * smooth(one.hit, one.hit + 0.35, t)) * (1 - 0.35 * smooth(one.hit + 2.6, one.hit + 3.6, t)));
      wall.lay(one.wall, seedOf, {isNamed: one.kind === "first"}); one.touch = -(REACH + wall.deep / 2);
      one.way = buildWay({from: one.from - 0.5, to: one.to + 0.5, beat, speedAt, z: one.touch, zeroAt: one.hit});
      // the world's own time runs slow round some blows
      one.warp = one.isSlow ? (t) => { const h = one.hit - 0.06, s = t - h; return s < 0 ? t : h + (s < 1.5 ? s * 0.2 : 0.3 + (s - 1.5)); } : (t) => t;
    }
    if (one.kind === "row") { one.before = one.behind = "desert"; one.way = buildWay({from: one.from - 0.5, to: one.to + 0.5, beat, z: 0, speedAt: () => 9}); one.extra = (s) => { const k = max(0, s - 1.6); return 1.5 * k * k * (k < 5 ? 1 : 1) - max(0, k - 5.5) ** 2 * 1.5; }; }
    if (one.kind === "giant") { one.before = "autumn"; one.behind = "sunflower"; one.hit = one.from + 2.6; one.fall = one.from + 6.2; one.way = buildWay({from: one.from - 0.5, to: one.to + 0.5, beat, z: -(REACH + 3.1), zeroAt: one.hit, speedAt: (t) => (t < one.hit ? 7.5 * smooth(one.from - 0.4, one.from + 1, t) : t < one.hit + 1.6 ? -0.9 * bump(t, one.hit + 0.25, one.hit + 1.6) : 0)}); }
    if (one.kind === "herd") { one.before = one.behind = "meadow"; one.way = buildWay({from: one.from - 6, to: one.to + 0.5, beat, z: -REACH - 0.5, zeroAt: one.from + 3.4, speedAt: (t) => 7.6 + 0.6 * sin(t), lift: (t) => { const s = clamp((t - (one.to - 2.9)) / 2.5); return 9.5 * s * (2 - s) * 0.55; }}); one.hits = [0, 13.4, 26.8, 40.2]; }
    if (one.kind === "end") { one.before = one.behind = "plain"; one.way = buildWay({from: one.from - 0.5, to: one.to + 0.5, beat, z: -15, zeroAt: one.from, speedAt: (t) => 1.2 * (1 - smooth(one.from + 0.6, one.from + 1.6, t))}); }
  });
  const lanes = Array.from({length: HERD}, (_, n) => ({x: ((n % 15) - 7) * 2.15 + (random() - 0.5) * 1.1 + (n % 2 ? 0.8 : 0), back: Math.floor(n / 15) * 3.3 + random() * 1.6, late: random() * 2.4, size: 0.86 + random() * 0.22}));
  lanes[7] = {x: 0, back: -1.6, late: 0, size: 1.06};

  // 3. the views: two or three before the blow, one or two after it
  const PRE = ["eye", "backlow", "top", "wide", "flank"], RUN = ["horns", "track", "coming", "track2"], AFTER = ["beyond", "through", "oblique", "burst"], cutList = [];
  sceneList.forEach((one, n) => {
    const add = (from, view) => cutList.push({from, view, scene: n});
    if (one.kind === "first") { add(0, "horn"); add(snap(3.4), "name"); add(snap(first - 4.6), "flank"); add(one.start + 0.15, "horns"); add(one.hit - 0.12, "beyond"); add(snap(one.hit + 2.3), "front"); }
    else if (one.kind === "breath") { add(one.from, "forehead"); add(snap(one.from + 4.4), "breathe"); add(one.hit - 0.12, "burst"); add(snap(one.hit + 2.2), "front"); }
    else if (one.kind === "wall") { add(one.from, PRE[n % PRE.length]); if (one.start - one.from > 2.3) add(snap(mix(one.from, one.start, 0.55)), PRE[(n + 2) % PRE.length]); add(one.start + 0.12, RUN[n % RUN.length]); add(one.hit - (one.isSlow ? 0.16 : 0.1), one.isSlow ? ["side", "beyond"][n % 2] : AFTER[n % AFTER.length]); if (one.to - one.hit > 2.6) add(snap(one.hit + (one.isSlow ? 1.9 : 1.6)), n % 2 ? "front" : "leave"); }
    else if (one.kind === "row") { [["rowBack", 0], ["rowHead", 2.1], ["rowTop", 5.0], ["rowAhead", 7.2], ["rowHead2", 9.7]].forEach(([view, s]) => add(one.from + s, view)); }
    else if (one.kind === "giant") { [["giantRun", 0], ["giantFoot", 2.3], ["giantUp", 4.4], ["giantFar", 6.4], ["giantChew", 9.9]].forEach(([view, s]) => add(one.from + s, view)); }
    else if (one.kind === "herd") { [["herdFront", 0], ["herdSide", 2.5], ["herdAir", 5.0], ["herdLow", 8.25], ["herdSun", 9.6]].forEach(([view, s]) => add(one.from + s, view)); }
    else { add(one.from, "plainWide"); add(one.from + 2.6, "ears"); }
  });
  const cutAt = (t) => cutList.findLast((one) => one.from <= t) ?? cutList[0];

  const head = V(), nose = V(), look = V(), aim = V(), eye = V(), way = V(), spare = V(), spin = new THREE.Quaternion(), HILL_FREE = 7;
  const viewOf = (view, one, t, u, z, k) => {
    const s = k ? -1 : 1;      // the side it looks from
    switch (view) {
      case "horn": return [V(mix(1.05, 1.15, u) * s, mix(1.7, 1.45, u), z + mix(0.9, 2.7, u)), V(0.1 * s, 1.5, z + 0.75), 34];
      case "name": return [V(mix(-1.4, 1.2, u), 1.5, mix(-6.4, -5.2, u)), V(0, 2.15, 0), 46];
      case "eye": return [V(1.5 * s, 1.55, z + mix(2.2, 1.8, u)), V(0.05 * s, 1.42, z + 0.85), 34];
      case "backlow": return [V(1.7 * s, 0.75, z - mix(4.0, 3.4, u)), V(-0.1, 1.5, z + 3), 48];
      case "top": return [V(2.2 * s, 3.9, -0.6), V(0, 0.9, z + 0.4), clamp(114 * Math.atan(3.0 / max(1, abs(z))), 24, 46)];
      case "wide": return [V(6.2 * s, 2.2, mix(-8.4, -7.6, u)), V(-0.6 * s, 1.35, mix(z, 0, isTall ? 0.08 : 0.4)), 46];
      case "flank": return [V(4.7 * s, 1.35, z + mix(0.2, 0.9, u)), V(0, 1.15, z + 0.35), 37];
      case "horns": return [V(0.55 * s, 2.35, z - 1.75), V(0, 1.1, z + 5), 58];
      case "track": return [V(3.7 * s, 0.85, z + 1.7), V(0, 1.15, z + 0.4), 47];
      case "track2": return [V(2.7 * s, 1.75, z + 2.5), V(0, 1.15, z + 0.3), 50];
      case "coming": return [V(0.75 * s, 0.6, -0.55), V(0, 1.05, z), 50];
      case "beyond": return [V(3.4 * s, 1.25, mix(8.4, 9.0, u)), V(0, 1.35, 0.4), 42];
      case "burst": return [V(1.1 * s, 0.5, mix(7.6, 8.6, u)), V(0, 1.7, 0), 48];
      case "through": return [V(0.35 * s, 1.95, z - 3.4), V(0, 1.05, z + 5), 58];
      case "oblique": return [V(5.4 * s, 1.95, -5.2), V(0, 1.35, 0.1), 45];
      case "side": return [V(4.6 * s, 1.5, -2.7 + 0.5 * u), V(0, 1.3, -0.1), 47];
      case "front": return [V(1.9 * s, 1.05, z + mix(4.6, 4.0, u)), V(-0.2 * s, 1.25, z), 42];
      case "leave": return [V(4.2 * s, 1.5, z + mix(2.2, 2.8, u)), V(0, 1.15, z + 0.2), 42];
      case "forehead": return [V(mix(2.5, 2.0, u) * s, 1.2, z + mix(0.2, 0.6, u)), V(0, 1.15, z + 1.05), 36];
      case "breathe": return [V(mix(4.6, 4.0, u) * s, 1.35, z - mix(2.4, 1.8, u)), V(0, 1.35, z + 1.0), 42];
      case "rowBack": return [V(1.2, 2.5, z - 4.2), V(0, 1.4, z + 12), 54];
      case "rowHead": return [V(1.55, 1.75, z - 0.9), V(-0.25, 1.2, z + 5), 62];
      case "rowHead2": return [isTall ? V(-1.2, 1.75, z - 2.6) : V(-1.6, 1.35, z - 0.5), V(0.3, 1.35, z + 6), 66];
      case "rowTop": return [V(7.5, 8.6, z - 6), V(0, 1.5, z + 9), 50];
      case "rowAhead": return [V(0.6, 1.35, z + mix(4.4, 4.0, u)), V(0, 1.2, z - 6), 58];
      case "giantRun": return [V(isTall ? 1.5 : 3.4, 0.8, z - 5.5), V(0, isTall ? 8 : 6.5, z + 12), 62];
      case "giantFoot": return [V(4.6, 1.2, z - 2.4), V(0, 1.7, z + 1.8), 44];
      case "giantUp": return [V(6.5, 0.7, -21), V(0, mix(6, 40, smooth(0, 0.8, u)), 0), 64];
      case "giantFar": return [V(mix(46, 40, u), 17, mix(-96, -88, u)), V(0, mix(40, 24, u), 0), 56];
      case "giantChew": return [V(3.0, 1.15, z + 1.2), V(-0.25, 1.35, z + 0.2), 44];
      case "herdFront": return [V(2.4, 1.0, z + mix(9.5, 7, u)), V(0, 2.0, z - 8), 46];
      case "herdSide": return [V(19, 7.5, z + 12), V(2, 0.6, z - 5), 40];
      case "herdAir": return [V(17, 14, z - 33), V(0, 0, z - 3), 46];
      // it waits behind the last wall, the ice, and the herd comes through
      case "herdLow": return [V(1.2, 1.5, one.hits[3] + 11), V(0, 1.7, one.hits[3]), 50];
      case "herdSun": return [V(3.2, 2.0, z - 15), V(0, 4.6, z + 6), 50];
      case "plainWide": return [V(3.6, 1.3, z - 5.2), V(-0.6, 1.25, z + 9), 44];
      default: return [V(1.8, 1.45, z + mix(2.5, 2.2, u)), V(0, 1.45, z + 0.7), 34];
    }
  };

  // puts the ram into bones: his way, and what he does of his own will
  const moveHim = (one, t, real) => {
    const {hit = 1e9, start = 1e9} = one, isWall = one.kind === "wall" || one.kind === "first", low = isWall ? smooth(start + 0.5, hit - 0.25, t) * (1 - smooth(hit + 0.35, hit + 1.0, t)) : one.kind === "row" ? 0.85 : one.kind === "giant" ? smooth(one.from, one.hit - 0.4, t) * (1 - smooth(one.hit + 0.1, one.hit + 0.7, t)) : 0, after = t - hit;
    poseOnWay(pose, one.way, t, {low});
    let shake = 0;
    if (isWall && t < start) { const s = (t - one.from) / max(0.5, start - one.from); pose.headRoll += 0.32 * bump(s, 0.08, 0.5) * (one.seed[1] < 0.5 ? 1 : -1); pose.neck -= 0.16 * bump(s, 0.05, 0.6); pose.headYaw += 0.3 * bump(s, 0.0, 0.4) * (one.seed[2] - 0.5) * 2; pose.earsUp += 0.3 * bump(s, 0.05, 0.6); }
    // he scrapes with a fore hoof before he runs
    if (isWall && !one.backs) { const s = clamp((t - start + 1.5) / 1.35); if (s > 0 && s < 1) { const paw = pose.feet[0], c = (s * 3) % 1, up = sin(PI * clamp(c * 1.8)); paw.spot.z += 0.3 * SIZE * (c < 0.55 ? sin(PI * c / 0.55) : 0) * 0.9 - 0.22 * smooth(0.5, 0.9, c) * (1 - smooth(0.9, 1, c)); paw.spot.y += 0.2 * up * (c < 0.55 ? 1 : 0); paw.tip = 0.7 * up; pose.neck += 0.35 * bump(s, 0, 1); pose.head += 0.2 * bump(s, 0, 1); } }
    if (after > 0 && after < 3 && one.kind !== "giant") { const jolt = exp(-after * 9); pose.neck += 0.4 * jolt; pose.pitch += 0.14 * jolt; pose.y -= 0.03 * jolt; }
    if (one.kind === "giant" && after > 0) { const jolt = exp(-after * 6); pose.neck += 0.35 * jolt; pose.pitch += 0.2 * jolt * cos(after * 9); if (t > one.hit + 1.7) { pose.neck -= 0.2 * smooth(one.hit + 1.7, one.hit + 2.4, t) * (1 - smooth(one.fall + 2.2, one.fall + 3, t)); pose.head -= 0.35 * smooth(one.hit + 1.7, one.hit + 2.4, t) * (1 - smooth(one.fall + 2.2, one.fall + 3, t)); } if (t > one.fall + 2.4) { pose.jaw = 0.16 * max(0, sin(real * PI * 2 / beat * 0.5)); pose.headYaw += 0.06 * sin(real * PI / beat); pose.neckYaw = 0.55 * smooth(one.fall + 2.4, one.fall + 3.4, t); } shake = bump(t, one.hit + 0.5, one.hit + 1.3); }
    if (isWall && after > 1.15) shake = bump(t, hit + 1.2, hit + 2.1);
    if (shake) { pose.headRoll += 0.5 * sin(real * 31) * shake; pose.roll += 0.09 * sin(real * 31 + 0.8) * shake; }
    if (one.kind === "breath") {
      // forehead on the stone; "Eins", "Zwei", and a light push
      const press = 1 - smooth(hit + 0.3, hit + 1.1, t), breathing = sin((real - one.from) * PI / beat / 2); pose.neck += 0.62 * press; pose.head += 0.5 * press; pose.y += 0.012 * breathing; pose.ears += 0.3 * press; for (const n of [2, 1]) { const s = t - (hit - n * beat * 4); pose.at.z += 0.05 * exp(-max(0, s) * 5) * smooth(-0.1, 0.02, s); } shake = 0;
    }
    if (one.kind === "end") { const s = real - one.from; pose.headYaw += 0.45 * sin(s * 1.1) * (1 - smooth(2.4, 3.0, s)); pose.neck -= 0.12 + 0.12 * smooth(3.4, 3.8, s); pose.earsUp += 0.15 + 0.75 * smooth(3.5, 3.75, s); pose.headRoll += 0.22 * bump(s, 1.6, 3.2); }
    return {low, shake};
  };

  return {
    draw(t, now) {
      const cut = cutAt(t), one = sceneList[cut.scene], next = cutList[cutList.indexOf(cut) + 1]?.from ?? song.seconds, u = clamp((t - cut.from) / (next - cut.from)), s = t - one.from, w = one.warp ? one.warp(t) : t, isWall = Boolean(one.wall), {uniforms} = wall;
      light.uValley.value = one.kind === "herd" ? 17 : one.kind === "row" ? 8 : 0;
      setLands(light, one.before, one.behind); things.show(one.kind === "row" ? "" : one.before, one.kind === "row" ? "" : one.behind); light.uTime.value = t; light.uSunCol.value.set(SUNS[one.before]);
      light.uSunWay.value.set(one.seed[3] < 0.5 ? 0.6 : -0.6, 0.42 + 0.22 * one.seed[2], -0.62).normalize(); light.uSunPower.value = 1.5; light.uParted.value = isWall || one.kind === "giant" ? 1 : 0;
      own.uBands.value.set(now.bands.slice(0, 64)); own.uKick.value = now.kick; own.uEven.value = pulse.findLastIndex((p) => p.t <= t) + clamp(1 - now.kick); own.uBounce.value = now.kick * now.intensity;
      row.visible = one.kind === "row"; herd.show(one.kind === "herd" ? HERD : 0); wall.visible = one.kind !== "row"; more.forEach((other) => { other.visible = one.kind === "herd"; }); breath.visible = false; bird.visible = snail.visible = false;

      // the walls
      uniforms.uMode.value = one.kind === "giant" ? 1 : one.kind === "herd" ? 2 : 0; uniforms.uAtZ.value = 0; wall.cloud.material.uniforms.uThick.value = isWall ? 0.4 - 0.33 * smooth(0.3, 1.4, w - one.hit) : 0.6;
      let extra = 0, run = 9;
      if (isWall) {
        wall.lay(one.wall, one.seedOf, {isNamed: one.kind === "first"}); const since = w - one.hit; light.uWallTop.value = wall.top; uniforms.uSince.value = since; uniforms.uHoleWide.value = 1.15 + 0.15 * one.seed[1];
        uniforms.uCrack.value = one.kind === "breath" ? 0.35 * smooth(one.hit - 8 * beat, one.hit - 7.6 * beat, t) + 0.35 * smooth(one.hit - 4 * beat, one.hit - 3.6 * beat, t) + 0.3 * smooth(one.hit - 0.3, one.hit, t) : smooth(one.start - 0.2, one.hit - 0.05, t) ** 0.8; uniforms.uCrackGlow.value = 1 - smooth(0.05, 0.6, since); uniforms.uPush.value = 0.24 * (1 - smooth(-0.3, 0, since));
      } else if (one.kind === "giant") {
        wall.lay("stone", 77, {high: 88, big: 10}); const fall = t - one.fall; uniforms.uSince.value = fall; uniforms.uCrack.value = 2.6 * smooth(one.hit + 1.8, one.fall, t) ** 1.6; uniforms.uCrackGlow.value = 0.6; uniforms.uPush.value = 0.09 * (1 - smooth(-0.5, 0, fall)); light.uWallTop.value = 88 * (1 - 0.97 * smooth(0.4, 4.2, fall));
      } else if (one.kind === "herd") {
        [wall, ...more].forEach((other, n) => { other.lay(["stone", "brick", "tiles", "ice"][n], 80 + n, {high: 3.0 + n * 1.1, most: 90}); const by = other.uniforms, hitAt = one.hits[n]; by.uMode.value = 2; by.uAtZ.value = hitAt; let low = one.from - 2, high = one.to + 0.5; for (let k = 0; k < 22; k += 1) { const half = (low + high) / 2; if (one.way.placeAt(half) + REACH + 0.5 + 1.6 < hitAt) low = half; else high = half; } by.uSince.value = t - low; by.uCrack.value = 0; by.uPush.value = 0.24 * (1 - smooth(-0.3, 0, t - low)); by.uCrackGlow.value = 0; });
      } else if (one.kind === "end") { wall.lay("brick", 99, {high: 0.9, most: 11}); uniforms.uSince.value = -1; uniforms.uCrack.value = 0; uniforms.uPush.value = 0; light.uWallTop.value = 0.9; }

      // he himself
      const {shake} = moveHim(one, w, t); let z = one.way.placeAt(w);
      if (one.kind === "row") { extra = one.extra(s); run = 9 + 3 * clamp(s - 1.6, 0, 5.5); z += extra; pose.at.z += extra; for (const foot of pose.feet) foot.spot.z += extra; row.set(z + REACH, max(0, z - (cut.view === "rowAhead" ? 130 : 26)), run); }
      own.uMiddle.value.set(0, 0, one.kind === "row" || one.kind === "herd" ? z : 0);
      if (one.kind === "herd") { rams.show(0); lanes.forEach((lane, n) => { poseOnWay(pose, one.way, t - lane.late, {low: 0.35}); const off = one.way.placeAt(t) - one.way.placeAt(t - lane.late) - lane.back; pose.size = SIZE * lane.size; pose.at.x += lane.x; pose.at.z += off; pose.at.y = one.way.lift(t - lane.back * 0.05); for (const foot of pose.feet) { foot.spot.x += lane.x; foot.spot.z += off; foot.spot.y += pose.at.y - one.way.lift(t - lane.late); } solve(pose, bones); herd.set(n, bones, {drag: V(0, 0, -0.95), dust: 0.35}); }); pose.size = SIZE; }
      else {
        pose.size = SIZE; solve(pose, bones); const dust = isWall ? 0.25 + 0.6 * smooth(one.hit, one.hit + 0.15, w) * (1 - 0.6 * smooth(one.hit + 1.3, one.hit + 2.1, w)) : one.kind === "end" ? 0.15 : 0.5;
        rams.set(0, bones, {drag: V(0.05 * sin(t), 0, -0.13 * (one.kind === "row" ? 9 : one.way.speedAt(w))), shake, dust}); rams.show(one.kid ? 2 : 1);
        head.setFromMatrixPosition(bones[BONE.head]); nose.set(0, -0.05, 0.3).applyMatrix4(bones[BONE.head]);
        // the bird on his horn: it hops on the beat and flies up at the blow
        if (["wall", "first", "end"].includes(one.kind) && one.seed[1] < 0.62) { const flown = isWall ? clamp((w - one.start - 0.3) / 1.2) : 0; hornAt(0.3, 1, spare).add(way.set(0, 0.066, -0.01)).applyMatrix4(bones[BONE.head]); bird.visible = flown < 1; bird.scale.setScalar(1.15); bird.position.copy(spare).add(way.set(flown * 2.2, flown * 2.8 + 0.05 * now.kick, -flown * 3.0)); bird.rotation.set(-0.3 * flown, 0.7 + 0.5 * sin(Math.floor(own.uEven.value) * 2.1) - 2 * flown, flown ? 0.5 * sin(t * 50) : 0); }
        if (one.kind === "breath" || one.kind === "end") { const every = beat * 4, since = (t - one.from) % every; spin.setFromRotationMatrix(bones[BONE.head]); way.set(0.12, -0.35, one.kind === "breath" ? 0.25 : 1).applyQuaternion(spin); breath.set(nose, way, since, one.kind === "breath" ? 1 : 0.6); }
        // the kid that copies him, a little later
        if (one.kid) { const lag = w - 0.55; poseOnWay(pose, one.way, lag, {low: smooth(one.start + 0.5, one.hit, lag) * (1 - smooth(one.hit, one.hit + 0.5, lag))}); pose.size = SIZE * 0.52; pose.at.x += 1.35; pose.at.z -= 0.9; for (let n = 0; n < 4; n += 1) { const {spot} = pose.feet[n], [hx, , hz] = [bones[BONE.body].elements[12], 0, 0]; spot.x = 1.35 + (spot.x) * 0.52 + hx * 0; spot.z = pose.at.z + (spot.z - one.way.placeAt(lag)) * 0.52 + hz; } solve(pose, bones); rams.set(1, bones, {drag: V(0, 0, -0.1 * one.way.speedAt(lag)), dust: 0.1}); pose.size = SIZE; }
        if (isWall && one.seed[2] > 0.45 && w < one.hit + 0.02) { snail.visible = true; snail.scale.setScalar(1.6); snail.position.set(1.9 * (one.seed[0] < 0.5 ? 1 : -1), wall.top + 0.05, 0.02 * s); snail.rotation.set(0, PI + 0.8 * sin(s * 0.3), 0); }
      }

      // the eye; what stands on its way through this view, or between it and him, is left out for the whole view
      [cut.from, next].forEach((when, n) => { const there = one.way.placeAt(one.warp ? one.warp(when) : when); light.uEyes.value[n].copy(viewOf(cut.view, one, when, n, there, one.seed[0] < 0.5)[0]); light.uStars.value[n].set(0, 1, there); });
      if (one.kind === "breath") light.uSunWay.value.set(one.seed[0] < 0.5 ? -0.75 : 0.75, 0.5, -0.45).normalize(); else if (cut.view === "herdFront") light.uSunWay.value.set(0.55, 0.5, 0.6).normalize(); else if (cut.view === "rowAhead") light.uSunWay.value.set(0.12, 0.2, -1).normalize(); else if (cut.view === "herdSun" || cut.view === "herdLow") light.uSunWay.value.set(0.1, 0.2, 1).normalize(); else if (one.kind === "end") light.uSunWay.value.set(-0.45, 0.24, 0.8).normalize(); else if (one.kind === "row") light.uSunWay.value.set(0.7, 0.6, -0.4).normalize();
      const [from, to, fov] = viewOf(cut.view, one, t, u, z, one.seed[0] < 0.5), force = isWall ? max(0, w - one.hit) : one.kind === "giant" ? (t < one.fall ? max(0, t - one.hit) : max(0, 1.2 - (t - one.fall) * 0.12) * 0.2) : 9, trembling = (w > (one.hit ?? 1e9) ? 0.07 * exp(-force * 5) : 0) + (one.kind === "row" ? 0.03 : 0);
      eye.copy(from).add(spare.set(sin(t * 0.9) * 0.03 + trembling * sin(t * 71), sin(t * 1.3) * 0.025 + trembling * sin(t * 83), 0)); eye.y = max(eye.y, 0.22); aim.copy(to);
      if (["horn", "eye", "ears", "forehead"].includes(cut.view)) aim.lerp(head, 0.65);
      camera.position.copy(eye); camera.fov = fov - now.kick * 0.4; camera.lookAt(look.copy(aim)); camera.updateMatrixWorld();
      if (one.kind === "giant") shadow(scene, cut.view === "giantFar" ? V(0, 30, 0) : V(0, 3, z), cut.view === "giantFar" || cut.view === "giantUp" ? 90 : 26); else if (one.kind === "herd") shadow(scene, V(0, 1, z), 30); else shadow(scene, V(0, 1, one.kind === "row" ? z + (cut.view === "rowAhead" ? -4 : 6) : isWall ? mix(z, 0, 0.4) : z), one.kind === "row" ? 20 : 12);
      stage.render(t, isWall && w > one.hit ? 0.7 * exp(-force * 8) : 0);
      return {one, cut, z};
    },
    facts: () => ({first, free, end, tall: isTall, gap: GAP, events: events.map((one) => `${one.kind} ${one.from.toFixed(1)} to ${one.to.toFixed(1)}`), scenes: sceneList.map((one) => `${one.from.toFixed(1)} ${one.kind} ${one.before}${one.wall ? `/${one.wall} hit ${one.hit.toFixed(2)}` : ""}${one.isSlow ? " slow" : ""}${one.kid ? " kid" : ""}`), cuts: cutList.map((one) => `${one.from.toFixed(1)} ${one.view}`)}),
    // `lens`: under 1 something stands right before the eye; `head`: 1 when he is in the picture; `paw`: how far a hoof is under the ground (below 0)
    check(t) {
      const {one, cut} = this.draw(t, song.at(t)); let lens = min(9, camera.position.y / 0.2), low = 9;
      const eyeZ = camera.position.z, eyeX = abs(camera.position.x);
      if (one.wall && abs(eyeZ) < 0.42 && (one.warp(t) < one.hit || eyeX > 0.85 || camera.position.y > 2.6)) lens = 0;
      for (const foot of pose.feet) low = min(low, foot.spot.y);
      const seen = head.clone().project(camera), isIn = one.kind === "herd" || ["name", "giantFar", "giantUp", "giantRun", "beyond", "oblique", "side"].includes(cut.view) || (abs(seen.x) < 0.98 && abs(seen.y) < 0.98 && seen.z < 1);
      return {t, lens, head: isIn ? 1 : 0, paw: low};
    },
    HILL_FREE,
  };
}
