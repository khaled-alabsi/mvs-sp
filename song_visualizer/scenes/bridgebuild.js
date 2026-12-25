// "Hammer and Heart": one hammer builds a bridge over a gorge without end, blow by blow. It begins small, on an anvil before dawn; then giant hammers rise out
// of the mist and strike the bridge from cliff to cliff, one piece a blow, until it stands whole in the evening. Three great moments: the arch closes, a
// cathedral of iron leaves grows out of the mist, and the bridges of the whole gorge come up with their lanterns. Everything follows from the time alone.
import * as THREE from "three";
import {HANGERS, archAt, buildBridge, buildPlan, buildScrolls} from "../kit/bridgebuild-bridge.js";
import {buildBridges, buildCathedral, buildLamps, buildLanterns, buildPlate, buildSwallows, buildYard} from "../kit/bridgebuild-events.js";
import {buildGorge, setGorgeHour} from "../kit/bridgebuild-gorge.js";
import {buildAnvil, buildBar, buildHammer, buildSparks, swingOf} from "../kit/bridgebuild-iron.js";
import {V, buildLens, buildLight} from "../kit/graffiti-light.js";
import {buildShadows} from "../kit/ram-light.js";
import {clamp, mix, smooth} from "../kit/song.js";

const {PI, abs, exp, floor, max, min, sin, cos} = Math;
const BIG = 7, ARM = 1.86, FACE = 0.2, YARD = V(-50.5, 0, 8.6), TABLE = 0.97, EVENT_BEATS = 22, CLOSE_BEAT = 17;

/** The hammers' blows, the three events and the places of the cuts. */
function planSong(song, random) {
  const beats = song.buildPulse().map((one) => one.t), end = song.seconds, share = end / 180, nearBeat = (t) => beats.reduce((best, one) => (abs(one - t) < abs(best - t) ? one : best), beats[0]);
  const step = beats.map((t, n) => (beats[n + 1] ?? t + 0.5) - t).sort((a, b) => a - b)[floor(beats.length / 2)];
  const level = (t) => { let sum = 0; for (let k = -6; k <= 6; k += 1) sum += song.read(song.loudness, t + k * 0.3); return sum / 13; };
  const levels = beats.map(level), sorted = [...levels].sort((a, b) => a - b), low = sorted[floor(sorted.length * 0.24)], quiet = (t) => level(t) < low;
  const intro = nearBeat(11.6 * share), last = nearBeat(173.5 * share);

  // each event takes the loudest 22 beats of its window; the arch must close first, since the deck hangs from it
  const kinds = random() < 0.5 ? ["span", "forge", "march"] : ["span", "march", "forge"];
  const events = [[56, 84.5], [92.5, 111], [143.5, 168]].map(([from, to], k) => {
    let best = -1, place = 0;
    beats.forEach((t, n) => { const until = beats[n + EVENT_BEATS]; if (t < from * share || !until || until > to * share + 1) return; let sum = 0; for (let m = 0; m < EVENT_BEATS; m += 1) sum += levels[n + m]; if (sum > best) { best = sum; place = n; } });
    return {kind: kinds[k], n: place, from: beats[place], to: beats[place + EVENT_BEATS]};
  });

  // the first hammer strikes on every second beat, in quiet parts on every fourth; the second one answers it where the song is loud
  const own = [], other = [];
  beats.forEach((t, n) => { if (n % 2 === 0 && (n % 4 === 0 || !quiet(t))) own.push(t); else if (n % 2 && t > intro && levels[n] > sorted[floor(sorted.length * 0.4)]) other.push(t); });
  return {beats, step, end, share, quiet, intro, last, events, own, other, all: [...own, ...other].sort((a, b) => a - b)};
}

// Where a hammer is in its swing: the last blow, the seconds since, and its angle
function swingAt(list, t) {
  const n = list.findLastIndex((one) => one <= t), from = n < 0 ? list[0] - 1.1 : list[n], to = list[n + 1] ?? from + 1.1, gap = min(to - from, 2.4);
  // after a long rest it waits raised and falls at the end of it
  const p = to - t < gap ? 1 - (to - t) / gap : 0.7;
  return {n, since: n < 0 ? 9 : t - from, angle: swingOf(clamp(n < 0 ? max(p, 0.7) : p)), to};
}

export function buildBridgebuild({renderer, song, random, study = ""}) {
  const plan = planSong(song, random), {beats, step, end, share, intro, last, events} = plan, [span, ...later] = events, close = beats[span.n + CLOSE_BEAT];
  const times = buildPlan(plan.all, {from: span.from, close, half: step / 2}, intro, last);
  const lens = buildLens(renderer, {fov: 46}), {scene, camera, isTall} = lens, light = buildLight(), shadow = buildShadows(renderer, light); camera.far = 900;

  // the gorge and the bridge
  const gorge = buildGorge(light, random), bridge = buildBridge(light, times), lamps = buildLamps(light, times), swallows = buildSwallows(light, 11), cathedral = buildCathedral(light), many = buildBridges(light);
  const lanterns = buildLanterns(light, [[0, -0.3, 0, 0, 2.4], ...many.lanes.slice(0, 10).map(([z, y, sag, kind]) => [z, y, sag, kind, kind === 3 ? 0.9 : 1.6])], 900);
  const plateX = 40, plate = buildPlate(light, plateX, last - 0.25);
  scene.add(gorge, bridge, buildScrolls(light, times), lamps, swallows, cathedral, many, lanterns, plate);

  // the forge yard on the ledge: anvil, bar and the hammer in its own size
  const yard = new THREE.Group(), small = new THREE.Group(), smallHammer = buildHammer(light), bar = buildBar(light), anvil = buildAnvil(light), floorOf = buildYard(light); yard.position.copy(YARD); floorOf.scale.set(0.86, 1, 0.86);
  for (const one of [anvil, bar, small]) one.position.y = TABLE; small.position.set(-ARM, TABLE + 0.24, 0); small.add(smallHammer); yard.add(floorOf, anvil, bar, small); scene.add(yard);
  // the hammer that leans on the rail at the end
  const resting = buildHammer(light), headAt = V(plateX + 1.35, 0.24, 2.3), leaning = V(0.12, 0.98, 0.63).normalize(); resting.quaternion.setFromUnitVectors(V(1, 0, 0), leaning.clone().negate()); resting.position.copy(headAt).addScaledVector(leaning, ARM); scene.add(resting);

  // the two giants: they reach the bridge's front from ahead, over the gap that is still open
  const giants = [-1.35, 1.35].map((z) => { const outer = new THREE.Group(), inner = new THREE.Group(), hammer = buildHammer(light); outer.rotation.y = PI; inner.scale.setScalar(BIG); inner.add(hammer); outer.add(inner); scene.add(outer); return {outer, inner, hammer, z}; });
  const sparks = buildSparks(light, 1400); scene.add(sparks);

  // ---- what stands where ----
  const top = V(0, archAt(0) + 2.35, 0), spanCut = [span.from, beats[span.n + 9], beats[span.n + 14], beats[span.n + CLOSE_BEAT + 1], span.to];
  const inside = (one, t) => t >= one.from && t < one.to, eventAt = (t) => events.find((one) => inside(one, t));
  const march = events.find((one) => one.kind === "march"), forge = later.find((one) => one.kind === "forge");
  // the place of a blow, and which hammer made it
  const strikeAt = (t, z) => (t < intro - 0.01 ? YARD.clone().add(V(0, TABLE + 0.03, 0)) : abs(t - close) < 0.05 ? top.clone() : V(times.front(t) + 0.3, 0.02, z));
  function rise(t, list) {
    // a giant comes up out of the mist before its first blow of a loud part and sinks when it has none for a while
    const next = list.find((one) => one >= t), before = list.findLast((one) => one <= t); let up = max(next === undefined ? 0 : 1 - smooth(2.2, 3.6, next - t), before === undefined ? 0 : 1 - smooth(1.4, 3.2, t - before));
    if (t > last - 1.2) up = min(up, 1 - smooth(last - 1.2, last, t)); return up;
  }

  // ---- the views ----
  // from here on the front is so far out that an eye below it does not look into the cliff
  const open = beats.find((t) => times.front(t) > -26);
  const VIEW = {
    walker: {loud: 1, quiet: 0, fov: 48, at: (f, u) => [V(f - 8.5 + 1.5 * u, 2.2, -0.9 + 1.6 * u), V(f + 3, 2.1, 0)]},
    // not where the arch runs through the deck: it would stand before the eye
    blow: {loud: 1.4, quiet: 0, fov: 42, free: (f) => abs(archAt(f)) > 7.5, at: (f, u) => [V(f - 3.4, 1.3 + 0.5 * u, 6.6 - 0.8 * u), V(f + 1.4, 1.1, 0)]},
    shaft: {loud: 1, quiet: 0, fov: 50, at: (f, u) => [V(f + 15.5 - 1.5 * u, 6.2, 6.8 - 1.2 * u), V(f + 0.5, 2.4, 0)]},
    below: {loud: 1, quiet: 0.6, fov: 52, from: open, at: (f, u) => [V(f + 7 - 3 * u, -8.5, 11), V(f - 0.5, 1.0, 0)]},
    side: {loud: 1, quiet: 0.8, fov: 46, from: open, at: (f, u) => [V(f - 9 + 3 * u, 5.2, 21), V(f + 3.5, 2.6, 0)]},
    high: {loud: 1, quiet: 0.8, fov: 48, at: (f, u) => [V(f - 15 + 4 * u, 24 - 2 * u, 19), V(f + 4, -1, -2)]},
    cliff: {loud: 0.9, quiet: 1, fov: 46, at: (f, u) => (f < 2 ? [V(f + 27 - 3 * u, 9, 20 - 2 * u), V(f + 2, 3, 0)] : [V(f - 30 + 3 * u, 9, 21 - 2 * u), V(f - 4, 4, 0)])},
    gorge: {loud: 0.8, quiet: 1.4, fov: 46, from: open, at: (f, u) => [V(0.6 * f - 10 + 9 * u, 9 + 4 * u, 62 - 6 * u), V(0.6 * f, 2, 0)]},
    scroll: {loud: 0, quiet: 1.4, fov: 40, at: (f, u) => [V(f - 6.6 + 1.2 * u, 0.95, 1.35), V(f - 3.6 + 1.2 * u, 0.72, 3.05)]},
    swallow: {loud: 0.4, quiet: 1.2, fov: 50, birds: true, from: open, at: (f, u) => [V(f - 21 + 3 * u, -10 + 2 * u, 15), V(f - 7, -2.2, 0)]},
    strings: {loud: 1.3, quiet: 0.5, fov: 48, from: close + 3, at: (f, u) => { const x = clamp(f - 24, -27, 6) + 4 * u; return [V(x, 4.3, 5.5), V(x + 13, 5.6, 2.6)]; }},
    under: {loud: 0.8, quiet: 0.8, fov: 58, from: close + 3, at: (f, u) => { const x = clamp(f - 26, -24, 2) + 3 * u; return [V(x, 1.7, 0.4), V(x + 9, 10.5, 0)]; }},
  };
  const shots = [], cut = (from, to, view, more = {}) => { if (to > from + 0.01) shots.push({from, to, view, ...more}); };
  cut(0, beats.findLast((t) => t < intro * 0.36), "anvil"); cut(shots[0].to, beats.findLast((t) => t < intro * 0.7), "arm"); cut(shots[1].to, intro, "yard");
  let before = "gorge", first = true;
  const pick = (from, loud) => { const free = Object.entries(VIEW).filter(([name, one]) => name !== before && !shots.slice(-3).some((shot) => shot.view === name) && (one.from ?? 0) <= from && (one.free?.(times.front(from + 2)) ?? true) && one[loud ? "loud" : "quiet"] > 0); let sum = free.reduce((all, [, one]) => all + one[loud ? "loud" : "quiet"], 0) * random(); for (const [name, one] of free) { sum -= one[loud ? "loud" : "quiet"]; if (sum <= 0) return name; } return free[0][0]; };
  const fill = (from, to) => {
    let n = beats.findIndex((t) => t >= from - 0.02), until = beats.findIndex((t) => t >= to - 0.02);
    while (n < until) { const loud = !plan.quiet(beats[n] + 1.5); let next = n + (loud ? 8 : 12); if (until - next < 6) next = until; const view = first ? "walker" : pick(beats[n], loud); first = false; cut(beats[n], beats[next], view); before = view; n = next; }
  };
  let at = intro; for (const one of events) { fill(at, one.from); if (one.kind === "span") spanCut.slice(0, -1).forEach((t, k) => cut(t, spanCut[k + 1], `span${k}`)); else { const half = beats[one.n + 11]; cut(one.from, half, `${one.kind}0`); cut(half, one.to, `${one.kind}1`); } at = one.to; }
  const whole = beats[beats.findIndex((t) => t >= last - 0.02) - 8]; fill(at, whole); cut(whole, last, "whole"); cut(last, end + 1, "name");

  const far = isTall ? 1.85 : 1;
  const POSES = {
    anvil: (u) => ({eye: YARD.clone().add(V(0.62 - 0.12 * u, TABLE + 0.32, 1.02)), to: YARD.clone().add(V(-0.02, TABLE + 0.07, 0)), fov: 34, mid: YARD, reach: 3}),
    arm: (u) => ({eye: YARD.clone().add(V(-2.35 + 0.2 * u, TABLE + 0.95, 0.72)), to: YARD.clone().add(V(0.4, TABLE + 0.12, -0.1)), fov: 44, mid: YARD, reach: 4}),
    yard: (u) => ({eye: YARD.clone().add(V(-2.9 + 0.5 * u, 2.1 + 0.5 * u, 3.3)), to: YARD.clone().add(V(4.5, 0.75, -3.4)), fov: 52, mid: YARD, reach: 14}),
    span0: (u) => ({eye: V(-6 + 5 * u, 8, 47 * far - 4 * u), to: V(0, 8, 0), fov: 50}),
    span1: (u) => ({eye: V(-19 + 3 * u, 25, 13), to: V(3, 15.5, 0), fov: 50}),
    span2: (u) => ({eye: V(-11 + 1.5 * u, 24.5, 17), to: V(3.2, 22.8, 0), fov: 48}),
    span3: (u) => ({eye: V(-26 - 4 * u, 13 + 3 * u, 36 * far), to: V(2, 7, 0), fov: 52}),
    forge0: (u) => ({eye: V(-3, 1 + 9 * u, 40 - 6 * u), to: V(0, 9 + 5 * u, -30), fov: 58, mid: V(0, 5, 0), reach: 75}),
    forge1: (u) => ({eye: V(3 - 5 * u, 23.5 + 1.5 * u, -7 - 13 * u), to: V(0, 21 + 3 * u, -80), fov: 60, mid: V(0, 5, -40), reach: 75}),
    march0: (u) => ({eye: V(17 - 5 * u, 12 + 7 * u, 30 - 4 * u), to: V(-3, -3, -60), fov: 54, mid: V(0, 0, -40), reach: 110}),
    march1: (u) => ({eye: V(-6 + 8 * u, 30 + 8 * u, 26 - 10 * u), to: V(4, -9, -120), fov: 50, mid: V(0, 0, -60), reach: 120}),
    whole: (u) => ({eye: V(-26 + 8 * u, 15 + 2 * u, 66 * far - 5 * u), to: V(1, 3, 0), fov: 46}),
    name: (u) => ({eye: V(plateX - 0.75 + 0.35 * u, 1.42, -0.85 - 0.25 * u), to: V(plateX + (isTall ? 0.12 : 0.34), 0.78, 2.95), fov: isTall ? 42 : 36, mid: V(plateX, 0, 0), reach: 26}),
  };
  const poseOf = (shot, t) => {
    const u = clamp((t - shot.from) / (shot.to - shot.from)); if (POSES[shot.view]) return {mid: V(0, 0, 0), reach: 62, ...POSES[shot.view](u)};
    // the eye follows the front without a jerk at each blow
    const one = VIEW[shot.view]; let f = 0; for (let k = 0; k < 9; k += 1) f += times.front(t + (k - 4) * 0.55) / 9; const [eye, to] = one.at(f, u); return {eye, to, fov: one.fov, mid: V(clamp(f, -30, 30), 0, 0), reach: 46, birds: one.birds};
  };

  function draw(t, now) {
    const shot = shots.find((one) => t < one.to) ?? shots.at(-1), {eye, to, fov, mid, reach, birds} = poseOf(shot, t), event = eventAt(t), hour = t / share, inYard = t < intro;
    light.uT.value = t; setGorgeHour(light, hour); if (event && event.kind !== "span") light.uHaze.value *= event.kind === "march" ? 0.42 : 0.7; if (isTall && (shot.view === "whole" || event?.kind === "span")) light.uHaze.value *= 0.5;

    // the hammers
    const mine = swingAt(plan.own, t), reply = swingAt(plan.other, t), closing = t > spanCut[1] && t < spanCut[3];
    small.rotation.z = mine.angle; yard.visible = t < intro + 30 || shot.view === "cliff" || shot.view === "gorge"; bar.uniforms.uHeat.value = 0.72 + 0.28 * exp(-mine.since * 2.2); bar.uniforms.uFlat.value = min(1, mine.n * 0.09); smallHammer.uniforms.uFaceHeat.value = exp(-mine.since * 5); small.visible = t < intro + 0.6;
    resting.visible = shot.view === "name";
    giants.forEach((one, k) => {
      const swing = k ? reply : mine, list = k ? plan.other : plan.own; let up = inYard ? 0 : rise(t, list), spot = V(times.front(t) + 0.3, 0.02, one.z);
      let angle = swing.angle, since = swing.since;
      // the arch is closed by the first hammer alone, with one blow after a long breath
      if (closing) { spot = top.clone(); up = k ? 0 : 1; since = t - close; angle = since >= 0 ? swingOf(min(0.6, since / 1.1)) : since > -0.22 ? swingOf(1 + since / 1.1) : 1.25 + 0.04 * sin(t * 5); if (t < close - 4.5) up = 0; }
      if (event && event.kind !== "span") up = 0; if (event?.kind === "span" && !closing) up = 0;
      one.outer.visible = up > 0.001; one.outer.position.set(spot.x + ARM * BIG, spot.y + FACE * BIG - 60 * (1 - up) ** 2, spot.z); one.inner.rotation.z = angle; one.hammer.uniforms.uFaceHeat.value = since >= 0 ? exp(-since * 4) : 0;
    });

    // the last four blows: sparks, light, and how the eye shakes
    const calm = (t0) => { const e = eventAt(t0); return e && !(e.kind === "span" && abs(t0 - close) < 0.05); };
    const recent = plan.all.concat(plan.all.includes(close) ? [] : [close]).filter((one) => one <= t && one > t - 2 && !calm(one)).slice(-4), strongest = {kick: 0, place: null};
    sparks.uniforms.uSince.value.fill(9); sparks.uniforms.uBig.value = inYard ? 1 : closing ? 5.5 : 3.4; sparks.uniforms.uGround.value = inYard ? 0.02 : -60;
    recent.forEach((one) => { const k = plan.all.indexOf(one) & 3, z = plan.other.includes(one) ? 1.35 : -1.35, place = strikeAt(one, z); if (inYard !== one < intro - 0.01) return; sparks.uniforms.uSince.value[k] = t - one; sparks.uniforms.uPlace.value[k].copy(place); sparks.uniforms.uStrong.value[k] = 0.7 + 0.6 * song.read(song.loudness, one); const kick = exp(-(t - one) * 8); if (kick >= strongest.kick) Object.assign(strongest, {kick, place}); });
    const glow = strongest.kick, warm = inYard ? 0.45 * bar.uniforms.uHeat.value + 0.8 * glow : 0.22 + 1.1 * glow;
    light.uFill.value.set(1.0, 0.38, 0.11).multiplyScalar(event && event.kind !== "span" ? 0 : warm); light.uFillAt.value.copy(strongest.place ?? strikeAt(inYard ? 0 : t, 0)); light.uFillAt.value.y += inYard ? 0.1 : 1.2;

    // the song in the hangers and lamps
    for (let n = 0; n < HANGERS; n += 1) { const power = min(1, now.bands[floor((n * now.bands.length) / HANGERS)] ?? 0); bridge.uniforms.uBands.value[n] = power; lamps.uniforms.uBands.value[n] = 0.35 + 0.65 * power; }
    const ring = (t - close) * 22; bridge.uniforms.uRing.value = ring > 0 && ring < 60 ? ring : -9;

    // the cathedral
    const growing = event?.kind === "forge", mist = gorge.mist; cathedral.visible = growing; mist.uRise.value = 0; mist.uGlow.value.set(0, 0, 0);
    if (growing) { const s = t - event.from, u = smooth(0, 3, s); cathedral.uniforms.uFrom.value = event.from; mist.uRise.value = 20 * u; mist.uGlow.value.set(1.0, 0.36, 0.1).multiplyScalar(1.1 * u + 0.5 * now.kick); mist.uGlowAt.value.set(0, -30, eye.z - 34); cathedral.uniforms.uPulse.value = now.kick; const n = max(0, beats.findLastIndex((one) => one <= t)), p = clamp((t - beats[n]) / ((beats[n + 1] ?? t + 1) - beats[n])); for (let k = 0; k < 2; k += 1) cathedral.uniforms.uSwing.value[k] = swingOf(((n + k) % 2 ? 0.5 : 0) + p / 2); }

    // the bridges of the gorge stay once they have come, with their lanterns
    many.visible = lanterns.visible = t >= march.from && !growing;
    if (many.visible) { const s = t - march.from; for (let k = 0; k < 11; k += 1) { many.uniforms.uBorn.value[k] = march.from + 0.3 + 0.5 * k; lanterns.uniforms.uBorn.value[k] = k ? march.from + 1.3 + 0.5 * k : march.from; } const n = max(0, beats.findLastIndex((one) => one <= t)), p = clamp((t - beats[n]) / step); lanterns.uniforms.uWalk.value = n - beats.indexOf(march.from) + smooth(0, 0.55, p); lanterns.uniforms.uBeat.value = exp(-p * 4); many.uniforms.uPulse.value = now.kick * min(1, s); }

    swallows.visible = !inYard && !growing; swallows.uniforms.uAt.value.copy(birds ? eye.clone().lerp(to, 0.62) : V(times.front(t) - 14, 9, 14)); swallows.uniforms.uRound.value = birds ? 6 : 13;

    // a blow shakes the eye the more, the nearer it is
    const shake = strongest.place ? (glow * (inYard ? 0.012 : 0.16)) / (1 + (inYard ? 0 : 0.09 * eye.distanceTo(strongest.place))) : 0;
    camera.position.copy(eye); camera.position.y += shake * sin(t * 83); camera.position.x += 0.5 * shake * sin(t * 61); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(to); camera.updateMatrixWorld();
    shadow(scene, mid, reach); lens.render(t, 0.12 + 0.5 * glow * (inYard || shot.view === "span2" ? 1 : 0.6));
    return {shot, strike: strongest.place};
  }

  return {
    draw(t, now) { draw(t, now); return now; },
    facts: () => ({events: events.map(({kind, from, to}) => [kind, +from.toFixed(2), +to.toFixed(2)]), close: +close.toFixed(2), intro: +intro.toFixed(2), last: +last.toFixed(2), blows: plan.all.length, pieces: bridge.count, shots: shots.map(({from, view}) => `${from.toFixed(2)} ${view}`)}),
    check(t) { draw(t, song.at(t)); const covered = lens.shareNearer(0.5); return {t, lens: covered > 0.03 ? (0.03 / covered) * 0.5 : 9, head: 1, paw: 1}; },
    study,
  };
}
