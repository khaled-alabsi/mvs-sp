// "Kein Herz aus Glas": a colossal steel bell between two rocks. Everything strikes it, and each blow only makes it sound and shine.
import * as THREE from "three";
import {KINDS, buildBlows, buildRings, placeOnBell} from "../kit/bell-blows.js";
import {HOUR_OF_EVENT, LAND_OF, buildEvents} from "../kit/bell-events.js";
import {HANG, HIGH, MOST_MARKS, buildClapper, buildForm, buildHeadstock, wallAt} from "../kit/bell-form.js";
import {groundAt, toRock} from "../kit/bell-ground.js";
import {GLSL_LIGHT, GLSL_NOISE, MOST_RINGS, buildLight, setHour} from "../kit/bell-light.js";
import {buildLand} from "../kit/bell-land.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0);

// Each part of the song: the land under the bell and the hour
const SCENES = [["lake", "gold"], ["snow", "snow"], ["desert", "desert"], ["wood", "autumn"], ["ice", "ice"], ["gorge", "gold"], ["meadow", "gold"], ["lake", "dawn"], ["desert", "night"], ["wood", "storm"], ["snow", "dawn"], ["gorge", "storm"], ["ice", "night"]];

// Every view is a function of its share `u`, the side it is seen from, and the newest blow of the cut
const VIEWS = {
  whole: (u, s) => ({eye: V(s * mix(17, 11, u), mix(4, 8, u), mix(78, 70, u)), aim: V(0, 6, 0), fov: 44}),
  under: (u, s) => ({eye: V(s * mix(18, 13, u), mix(-27, -24, u), mix(33, 29, u)), aim: V(0, 7, 0), fov: 58}),
  strings: (u, s) => ({eye: V(-s * mix(22, 16, u), mix(33.6, 34.6, u), mix(6.5, 8.5, u)), aim: V(s * 14, mix(29, 27, u), -1.5), fov: 50}),
  above: (u, s) => ({eye: V(s * mix(10, 26, u), mix(82, 90, u), mix(40, 34, u)), aim: V(0, -14, 0), fov: 52}),
  close: (u, s) => ({eye: V(s * mix(21, 16, u), mix(4, 7, u), mix(37, 34, u)), aim: V(-s * 2.5, mix(8, 10, u), 6), fov: 44}),
  far: (u, s) => ({eye: V(s * mix(52, 34, u), mix(-2, 4, u), mix(200, 186, u)), aim: V(0, -2, 0), fov: 36}),
  lip: (u, s) => ({eye: V(s * mix(13, 15, u), mix(-3.5, -1.5, u), mix(24, 26, u)), aim: V(-s * 16, mix(-7, -4, u), -34), fov: 62}),
  name: (u) => ({eye: V(mix(-5, 5, u), 8, mix(40, 36, u)), aim: V(0, 9, 0), fov: 42}),
};
const ORDER = ["whole", "close", "above", "under", "far", "lip", "strings", "ride", "whole", "name", "above", "close", "under", "ride", "far", "lip"];

export function buildBell({renderer, song, random, study = ""}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.3, glowRadius: 0.6, glowFrom: 0.9, tallWider: 1.35, contrast: 0.25});
  const {scene, camera, isTall} = stage, light = buildLight();
  camera.far = 2000;
  const pulse = song.buildPulse(), step = 60 / song.tempo;
  const beatAt = (t) => { const n = Math.max(0, pulse.findLastIndex((one) => one.t <= t)), next = pulse[n + 1]?.t ?? pulse[n].t + step; return n + clamp((t - pulse[n].t) / (next - pulse[n].t)); };
  const timeAt = (beat) => pulse[clamp(Math.round(beat), 0, pulse.length - 1)].t, snap = (t) => timeAt(beatAt(t));

  const form = buildForm(light), headstock = buildHeadstock(light), clapper = buildClapper(light), swing = new THREE.Group(), land = buildLand(light, random);
  clapper.position.y = -5.6;
  swing.add(form, headstock, clapper);
  swing.position.y = HANG;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({uniforms: light, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vWay; void main() { vec3 d = normalize(vWay), c = aroundOf(d, 0.0); if (uStars > 0.0 && d.y > 0.0) { vec3 q = d * 140.0, cell = floor(q); float star = hash(cell); c += vec3(0.8, 0.88, 1.0) * uStars * step(0.985, star) * smoothstep(0.42, 0.05, length(fract(q) - 0.5)) * (0.5 + 0.5 * sin(uTime * 3.0 + star * 900.0)) * smoothstep(0.02, 0.3, d.y) * 1.3; } gl_FragColor = vec4(c, 1.0); }`}));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky, land, swing);

  // 1. the song's shape: the riff alone, the quiet place, the last ringing
  const start = song.parts[1].t, last = song.parts.at(-1).t, endOf = (n) => song.parts[n + 1]?.t ?? song.seconds;
  const quiet = song.parts.reduce((best, part, n) => (n > 1 && n < song.parts.length - 1 && (best < 0 || part.level < song.parts[best].level) ? n : best), -1);
  const hush = {from: song.parts[quiet].t, to: endOf(quiet + 1)};
  const events = buildEvents({scene, swing, light, random, beatAt, high: renderer.getSize(new THREE.Vector2()).y,
    spans: [[mix(start, hush.from, 0.3 + random() * 0.05), 11.8], [mix(start, hush.from, 0.68 + random() * 0.06), 11.8], [mix(hush.to, last, 0.36 + random() * 0.08), 12]].map(([from, long]) => ({from: snap(from), to: snap(from + long)}))});

  // 2. the parts between them, about 11 seconds in one land, and the views in each
  const marks = [0, start, ...events.list.flatMap((one) => [one.from, one.to]), hush.from, hush.to, last, song.seconds + 1].sort((a, b) => a - b), sceneList = [];
  let landAt = 0;
  marks.slice(0, -1).forEach((from, n) => {
    const to = marks[n + 1], event = events.list.find((one) => one.from === from);
    if (to - from < 0.3) return;
    if (event) return sceneList.push({from, to, land: LAND_OF[event.kind], hour: HOUR_OF_EVENT[event.kind], event});
    if (from === 0) return sceneList.push({from, to, land: "gorge", hour: "dawn", kind: "riff"});
    if (from === hush.from) return sceneList.push({from, to, land: "lake", hour: "night", next: "dawn", kind: "hush"});
    if (from === last) return sceneList.push({from, to, land: "lake", hour: "dawn", kind: "end"});
    const count = Math.max(1, Math.round((to - from) / 11.5));
    for (let k = 0; k < count; k += 1) { const [name, hour] = SCENES[landAt % SCENES.length]; landAt += 1; sceneList.push({from: k ? snap(mix(from, to, k / count)) : from, to: k === count - 1 ? to : snap(mix(from, to, (k + 1) / count)), land: name, hour, kind: "blows"}); }
  });
  const cutList = [];
  let viewAt = 0;
  sceneList.forEach((one, number) => {
    const own = one.event ? ["event"] : {riff: ["strings", "dawn"], hush: ["drop", "above", "close", "far", "name"], end: ["ringing"]}[one.kind];
    const views = own ?? Array.from({length: Math.max(1, Math.round((one.to - one.from) / 3.8))}, () => { viewAt += 1; return ORDER[(viewAt - 1) % ORDER.length]; });
    views.forEach((view, n) => cutList.push({from: n ? snap(mix(one.from, one.to, n / views.length)) : one.from, to: n === views.length - 1 ? one.to : snap(mix(one.from, one.to, (n + 1) / views.length)), scene: number, view, side: random() < 0.5 ? -1 : 1}));
  });
  const cutAt = (t) => cutList.findLast((one) => one.from <= t) ?? cutList[0];

  // 3. the blows: they grow with the song, from a pebble to the top of a mountain; great ones on every fourth beat, stones between
  const GROW = [["pebble"], ["stone"], ["ball", "stone"], ["trunk", "ball"], ["anchor", "trunk"], ["rock", "anchor"], ["rock", "ball", "trunk", "anchor"]], blowList = [];
  const isGreat = (kind) => !["pebble", "stone", "hammer"].includes(kind);
  let greatAt = 0;
  sceneList.forEach((one) => {
    const isLand = one.event?.kind === "land" || one.event?.kind === "inside";
    if (one.kind !== "blows" && one.kind !== "hush" && !isLand) return;
    const share = clamp((one.from - start) / (last - start)), list = GROW[Math.min(GROW.length - 1, Math.floor(0.2 + share * 1.9 * GROW.length))];
    const first = Math.ceil(beatAt(one.from) - 0.01), end = beatAt(one.to) - 0.5;
    for (let beat = first; beat <= end; beat += 2) {
      const n = beat - first, t = timeAt(beat), isMain = n % 4 === 2;
      let kind = isMain ? list[greatAt % list.length] : one.kind === "hush" ? "" : song.read(song.intensity, t) > 0.5 && share > 0.08 ? "stone" : "";
      if (one.kind === "hush") kind = isMain || (n % 4 === 0 && t > song.parts[quiet + 1].t) ? "hammer" : "";
      if (one.event?.kind === "land") kind = isMain ? ["rock", "ball", "anchor", "trunk"][greatAt % 4] : "stone";
      if (!kind || t - KINDS[kind].come * 0.5 < one.from) continue;
      if (isMain) greatAt += 1;
      const {side} = cutAt(t), near = kind === "hammer";
      blowList.push({t, kind, turn: near ? 0.25 - side * 0.03 : 0.25 + side * (0.05 + random() * 0.12), h: near ? 0.05 : isGreat(kind) ? 0.22 + random() * 0.2 : 0.1 + random() * 0.55, seed: random()});
    }
  });
  const FINAL = snap(last - 0.1);
  blowList.push({t: FINAL, kind: "rock", turn: 0.3, h: 0.3, seed: 0.4});
  blowList.sort((a, b) => a.t - b.t);

  // 4. how the bell hangs at a moment: it swings over eight beats, and each blow gives it a push
  const leanAt = (t) => {
    const part = sceneList.findLast((one) => one.from <= t) ?? sceneList[0];
    if (part.event?.kind === "meteor") return events.leanOf(part.event, t);
    const loud = song.read(song.intensity, t), calm = part.kind === "riff" ? 0.35 : part.kind === "end" ? Math.exp(-(t - last) * 0.55) : part.kind === "hush" ? 0.35 : part.event?.kind === "inside" ? 0.8 : 1;
    let lean = Math.sin((beatAt(t) / 8) * Math.PI * 2) * (0.05 + 0.13 * loud) * calm;
    for (const one of blowList) { const age = t - one.t; if (age > 0 && age < 4) lean += Math.sin(age * 4.2) * 0.12 * KINDS[one.kind].power * Math.exp(-1.3 * age); }
    return lean;
  };
  for (const one of blowList) Object.assign(one, placeOnBell(one.turn, one.h, leanAt(one.t), wallAt, HIGH, HANG));
  const blows = buildBlows(light, random, (one) => one), bands = land.own.uBands, rings = buildRings(light, bands);
  scene.add(blows, rings);

  // 5. the rings of sound: one of each blow, soft ones of the clapper between, and the great one of the rock that bursts
  const ringList = blowList.map((one) => ({t: one.t, w: 0.35 + 0.65 * KINDS[one.kind].power}));
  for (const one of sceneList) {
    if (one.event?.kind === "land") for (let beat = Math.ceil(beatAt(one.from)) + 1; beat < beatAt(one.to); beat += 2) ringList.push({t: timeAt(beat), w: 0.7});
    if (one.event?.kind === "meteor") { const hit = events.set(one.from + 0.01, song.at(0), one.event).burst; ringList.push({t: hit, w: 1.5}, {t: hit + step * 2, w: 1}, {t: hit + step * 4, w: 0.8}, {t: hit + step * 6, w: 0.6}); }
    if (one.kind === "end") ringList.push({t: last + 1, w: 0.55}, {t: last + 2.1, w: 0.35});
  }
  ringList.sort((a, b) => a.t - b.t);
  const strokes = song.pickHits([...song.kicks, ...song.snares].sort((a, b) => a.t - b.t), 0.24, 0.15), plucks = new Float32Array(6);

  const heat = new THREE.Color(), lookAt = V(0, 0, 0);
  const viewOf = (cut, t, u) => {
    const part = sceneList[cut.scene];
    if (cut.view === "event") return events.view(part.event, t, isTall, cut.side);
    if (cut.view === "dawn") return {eye: V(mix(-14, -9, u), mix(-20, -12, u), mix(64, 58, u)), aim: V(0, mix(12, 9, u), 0), fov: 50};
    if (cut.view === "drop") return {eye: V(-cut.side * mix(6, 3.5, u), mix(-1.2, 0.2, u), mix(26, 24.5, u)), aim: V(cut.side * 1.6, 1.4, 12), fov: 34};
    if (cut.view === "ringing") return {eye: V(mix(18, 40, smooth(0, 1, u)), mix(8, 66, smooth(0, 1, u)), mix(84, 178, smooth(0, 1, u))), aim: V(0, mix(4, -12, u), 0), fov: 46};
    if (cut.view === "ride") {
      // on the back of what flies in: to the wall, a breath there, and away again
      const one = blowList.find((blow) => blow.t > cut.from + 0.9 && blow.t < cut.to - 0.4 && isGreat(blow.kind)) ?? blowList.find((blow) => blow.t > cut.from + 0.7 && blow.t < cut.to);
      if (!one) return VIEWS.whole(u, cut.side);
      const left = one.t - t, away = left > 0 ? 24 + 30 * Math.min(left, 2.6) ** 1.15 : 24 + 9 * (1 - Math.exp(left * 1.4));
      return {eye: one.at.clone().addScaledVector(one.out, away).add(V(cut.side * (one.kind === "trunk" ? 15 : one.kind === "anchor" ? 9 : 5), 6 + Math.max(0, left) * 3, one.kind === "trunk" ? 10 : 3)), aim: one.at.clone().lerp(V(0, 9, 0), 0.4), fov: 48};
    }
    return VIEWS[cut.view](u, cut.side);
  };

  return {
    draw(t, now) {
      const cut = cutAt(t), part = sceneList[cut.scene], {event} = part, share = clamp((t - part.from) / (part.to - part.from)), u = clamp((t - cut.from) / (cut.to - cut.from));
      setHour(light, part.hour, part.next ?? part.hour, part.next ? smooth(0.25, 1, share) : 0);
      light.uTime.value = t;
      land.set(part.land);
      bands.value.set(now.bands.slice(0, 64));
      const world = events.set(t, now, event), isInside = event?.kind === "inside", done = clamp((t - start) / (last - start));

      // the bell
      const lean = leanAt(t), {own} = form;
      swing.rotation.x = lean;
      clapper.rotation.x = clamp((leanAt(t - 0.42) - lean) * 2.1 - lean * 0.4, -0.42, 0.42);
      const newest = blowList.findLast((one) => one.t <= t && one.t >= part.from), age = newest ? t - newest.t : 9, power = newest ? KINDS[newest.kind].power : 0;
      own.uSoot.value = 0.75 * (1 - smooth(0, 0.6, done));
      own.uShake.value = power * Math.exp(-age * 2.2) + (world.burst && t > world.burst ? 1.3 * Math.exp(-(t - world.burst) * 0.8) : 0);
      own.uBeatRing.value = age * 1.15 + 0.5;
      own.uGlow.value = world.glow + 0.16 * now.kick * smooth(0.45, 1, done) * now.loud;
      own.uHeat.value.copy(world.heat ? heat.setRGB(...world.heat) : heat.setRGB(1, 0.45, 0.22));
      own.uDome.value = isInside ? 1 : 0;
      form.setClear(isInside ? 0.9 * smooth(0.5, 0.62, share) * (1 - smooth(0.8, 0.855, share)) : 0);
      const old = blowList.filter((one) => one.t < cut.from && one.kind !== "hammer").slice(-5), fresh = blowList.filter((one) => one.t >= cut.from && one.t <= t && one.kind !== "hammer"), shown = [...old, ...fresh].slice(-MOST_MARKS);
      own.uMarks.value.forEach((slot, n) => { const one = shown[n]; if (one) slot.set(one.turn, one.h, t - one.t, KINDS[one.kind].power); else slot.set(0, 0, -1, 0); });

      // the rings, in the air and on the ground
      const live = ringList.filter((one) => one.t <= t && one.t > t - 5).slice(-MOST_RINGS);
      light.uRings.value.forEach((slot, n) => (live[n] ? slot.set(0, 0, t - live[n].t, live[n].w * (part.kind === "hush" ? 0.75 : 1)) : slot.set(0, 0, -1, 0)));
      rings.own.uLip.value.set(0, 0, -HANG * Math.sin(lean));
      rings.own.uTilt.value = -Math.sin(lean);
      land.own.uLean.value.set(0, -HANG * Math.sin(lean));
      land.own.uDance.value = event?.kind === "land" ? smooth(0, 0.1, share) * (0.75 + 0.35 * now.kick) : isInside ? 0.7 * smooth(0.45, 0.6, share) * (1 - smooth(0.85, 0.9, share)) : 0;
      land.own.uSandLift.value = part.kind === "end" ? 1 - smooth(0, 0.7, share) : 1;

      // the strings: each its share of the guitar's sound; in the first seconds they are all there is
      for (let n = 0; n < 6; n += 1) { let sum = 0; for (let k = 0; k < 8; k += 1) sum += now.bands[4 + n * 8 + k] ?? 0; plucks[n] = clamp((sum / 8) * (part.kind === "riff" ? 2.6 : 1.3), 0, 1.6); }
      land.strings.own.uPluck.value.set(plucks);
      const stroke = strokes.findLast((one) => one.t <= t);
      events.dewOwn.uSince.value = stroke ? t - stroke.t : 9;
      events.dewOwn.uHit.value = stroke ? 0.5 + 0.5 * stroke.s : 0;
      events.dewOwn.uShow.value = part.kind === "riff" || cut.view === "strings" ? 1 : 0;

      // what strikes
      blows.show(t, blowList, part.from);
      const recent = blowList.filter((one) => one.t <= t).slice(-4);
      for (let n = 0; n < 4; n += 1) { const passed = recent[n] && t - recent[n].t < 4 && recent[n].t >= part.from ? t - recent[n].t : -1; own.uClimbs.value[n] = passed; events.rainOwn.uBlows.value[n] = passed; }
      const flash = newest && newest.kind !== "hammer" ? power * 0.8 * Math.exp(-age * 9) : 0;
      light.uFlash.value = Math.max(flash, world.flash);
      light.uFlashAt.value.copy(world.flash > flash ? world.flashAt : newest ? lookAt.copy(newest.at).addScaledVector(newest.out, 2.5) : world.flashAt);
      light.uFlashCol.value.setRGB(1, 0.62, 0.3);

      // the eye
      const seen = viewOf(cut, t, u);
      if (seen.ride) { for (const point of [seen.eye, seen.aim]) point.applyAxisAngle(X, lean).add(swing.position); camera.up.set(0, 1, 0).applyAxisAngle(X, lean * 0.6); } else camera.up.set(0, 1, 0);
      if (!isInside) seen.eye.y = Math.max(seen.eye.y, groundAt(part.land, seen.eye.x, seen.eye.z) + (cut.view === "far" ? 14 : 5));
      const shake = part.kind === "end" || seen.ride ? 0 : power * 0.35 * Math.exp(-age * 7);
      camera.position.copy(seen.eye).add(V(Math.sin(t * 61) * shake, Math.sin(t * 53 + 1) * shake, 0));
      camera.fov = seen.fov - now.kick * 0.5;
      camera.lookAt(lookAt.copy(seen.aim));
      rings.visible = !(isInside && seen.ride);
      stage.render(t, part.kind === "end" ? 0 : now.snare * 0.15);
    },
    facts: () => ({start, hush, last, events: events.list.map((one) => `${one.kind} ${one.from.toFixed(1)} to ${one.to.toFixed(1)}`), scenes: sceneList.map((one) => `${one.from.toFixed(1)} ${one.land}/${one.hour} ${one.event?.kind ?? one.kind}`), cuts: cutList.map((one) => `${one.from.toFixed(1)} ${one.view}`), blows: blowList.map((one) => `${one.t.toFixed(2)} ${one.kind}`)}),
    // `lens`: under 0.6 the eye is in the ground, in a rock or in the wall; `head`: 1 when a third of the bell is seen
    check(t) {
      this.draw(t, song.at(t));
      camera.updateMatrixWorld();
      swing.updateMatrixWorld();
      const cut = cutAt(t), part = sceneList[cut.scene], eye = camera.position, own = swing.worldToLocal(eye.clone()), h = (own.y + HANG) / HIGH, r = Math.hypot(own.x, own.z);
      const isIn = part.event?.kind === "inside" && r < 12;
      let lens = Math.min((eye.y - groundAt(part.land, eye.x, eye.z)) / 3, toRock(eye.x, eye.y, eye.z) / 2 + 0.6);
      if (h > 0 && h < 1) lens = Math.min(lens, isIn ? (wallAt(h) * 0.82 - r) / 1.2 : (r - wallAt(h)) / 4);
      let count = 0;
      for (const y of [0, 0.3, 0.6, 0.95]) for (const a of [0, 1.57, 3.14]) { const at = swing.localToWorld(V(Math.cos(a) * wallAt(y), y * HIGH - HANG, Math.sin(a) * wallAt(y))).project(camera); if (Math.abs(at.x) < 0.98 && Math.abs(at.y) < 1 && at.z < 1) count += 1; }
      return {t, lens, head: isIn || part.kind === "end" || cut.view === "strings" || cut.view === "drop" || count >= 4 ? 1 : count / 12, paw: 0};
    },
  };
}
