// "Ich bin das Gewitter": a storm that dances over a wide plain. Her body is one long line of wind, her music the lightning at her foot.
import * as THREE from "three";
import {FIGURES, SAMPLES, buildDance} from "../kit/tornado-dance.js";
import {HOUR_OF, PLACE_OF, buildEvents} from "../kit/tornado-events.js";
import {PLACES, buildLand} from "../kit/tornado-land.js";
import {buildLight, setHour} from "../kit/tornado-light.js";
import {buildSky} from "../kit/tornado-sky.js";
import {buildDrop, buildThings} from "../kit/tornado-things.js";
import {buildWind} from "../kit/tornado-wind.js";
import {buildLightning} from "../kit/thunder-storm.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Each part of the way: where she dances and which hour of the storm it is
const SCENES = [["farm", "calm"], ["field", "front"], ["village", "rose"], ["mill", "hail"], ["road", "front"], ["lake", "rose"], ["village", "night"], ["field", "red"], ["farm", "night"], ["mill", "rose"], ["road", "red"], ["village", "hail"]];
const CALM = ["stand", "sway", "bend"], LOUD = ["whip", "stamp", "sweep", "spin", "coil", "leap", "lunge", "bend", "sway", "sweep", "leap"];

// Every view is a function of its own share `u`, her foot `f`, the picture's shape and the side it is seen from
const VIEWS = {
  side: (u, f, tall, side) => ({eye: V(f.x * 0.5 + side * mix(24, 10, u), mix(7, 11, u), tall ? 142 : 128), aim: V(f.x * 0.75, tall ? 50 : 45, f.z), fov: 44}),
  low: (u, f, tall, side) => ({eye: V(f.x + side * mix(34, 24, u), 2.6, f.z + mix(76, 60, u)), aim: V(f.x, mix(36, 44, u), f.z), fov: 56}),
  foot: (u, f, tall, side) => ({eye: V(f.x + side * mix(34, 20, u), mix(6, 9, u), f.z + mix(34, 38, u)), aim: V(f.x, mix(12, 17, u), f.z), fov: 48}),
  down: (u, f, tall, side) => ({eye: V(f.x + side * mix(58, 44, u), mix(90, 97, u), f.z + mix(38, 48, u)), aim: V(f.x - side * 4, 8, f.z - 6), fov: 50}),
  far: (u, f, tall, side) => ({eye: V(side * mix(70, 50, u), mix(16, 24, u), 205), aim: V(f.x * 0.5, 44, f.z), fov: 38}),
  crane: (u, f, tall, side) => ({eye: V(f.x + side * 46, mix(5, 62, smooth(0, 1, u)), f.z + mix(82, 70, u)), aim: V(f.x, mix(30, 56, u), f.z), fov: 50}),
  round: (u, f, tall, side) => { const a = side * mix(-0.65, 0.75, u) + 1.57; return {eye: V(f.x + Math.cos(a) * 92, mix(12, 20, u), f.z + Math.sin(a) * 92), aim: V(f.x, 42, f.z), fov: 48}; },
};
const ORDER = ["side", "low", "foot", "crane", "down", "round", "far"];

export function buildTornado({renderer, song, random, study = ""}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.36, glowRadius: 0.7, glowFrom: 0.85, tallWider: 1.35, contrast: 0.32});
  const {scene, camera, isTall} = stage, high = renderer.getSize(new THREE.Vector2()).y;
  camera.far = 2400;
  const pulse = song.buildPulse(), light = buildLight();
  const beatAt = (t) => { const n = Math.max(0, pulse.findLastIndex((one) => one.t <= t)), next = pulse[n + 1]?.t ?? pulse[n].t + 0.44; return n + clamp((t - pulse[n].t) / (next - pulse[n].t)); };
  const timeAt = (beat) => pulse[clamp(Math.round(beat), 0, pulse.length - 1)].t, snap = (t) => timeAt(beatAt(t));

  const sky = buildSky(light), wind = buildWind(light, random), land = buildLand(light, wind.own, random), things = buildThings(light, wind.own, random), drop = buildDrop(light), lightning = buildLightning(2600);
  wind.own.uSize.value = high;
  scene.add(sky, land, things, drop, wind, lightning.mesh);
  lightning.mesh.renderOrder = 14;
  const [mode = "", figure = "stand", hourName = "front", viewName = "side", placeName = "field"] = study.split(":");

  // 1. the song's shape: the deep silence, the last part, and the loud stretches where the great moments lie
  const loudest = Math.max(...song.parts.map((part) => part.level)), endOf = (n) => song.parts[n + 1]?.t ?? song.seconds;
  const quiet = song.parts.reduce((best, part, n) => (n > 1 && n < song.parts.length - 2 && (best < 0 || part.level < song.parts[best].level) ? n : best), -1);
  const hush = {from: song.parts[quiet].t, to: endOf(quiet)}, last = song.parts.at(-1).t, rise = song.parts.at(-2).t, start = song.parts[1].t;
  const events = buildEvents({scene, light, wind, random, beatAt, spans: [[mix(start, hush.from, 0.21 + random() * 0.05), 11.6], [mix(start, hush.from, 0.56 + random() * 0.06), 12.2], [hush.from - 13.6 - random() * 4, 11.8]].map(([from, long]) => ({from: snap(from), to: snap(from + long)}))});

  // 2. the parts of the way between them, each about 11 seconds in one place, and the views in each
  const marks = [0, start, ...events.list.flatMap((one) => [one.from, one.to]), hush.from, hush.to, rise, last, song.seconds + 1].sort((a, b) => a - b), sceneList = [];
  let turnOf = 1;
  marks.slice(0, -1).forEach((from, n) => {
    const to = marks[n + 1], event = events.list.find((one) => one.from === from);
    if (to - from < 0.3) return;
    if (event) return sceneList.push({from, to, place: PLACE_OF[event.kind], hour: HOUR_OF[event.kind], event});
    if (from === 0) return sceneList.push({from, to, place: "field", hour: "calm", kind: "birth"});
    if (from === hush.from) return sceneList.push({from, to, place: "field", hour: "night", kind: "hush"});
    if (from === rise) return sceneList.push({from, to, place: "farm", hour: "red", next: "morning", kind: "rise"});
    if (from === last) return sceneList.push({from, to, place: "field", hour: "morning", kind: "end"});
    const count = Math.max(1, Math.round((to - from) / 11.5));
    for (let k = 0; k < count; k += 1) { const [place, hour] = SCENES[turnOf % SCENES.length]; turnOf += 1; sceneList.push({from: k ? snap(mix(from, to, k / count)) : from, to: k === count - 1 ? to : snap(mix(from, to, (k + 1) / count)), place, hour, kind: "dance"}); }
  });
  const cutList = [];
  let viewAt = Math.floor(random() * ORDER.length);
  sceneList.forEach((one, number) => {
    if (one.event) return cutList.push({from: one.from, to: one.to, scene: number, view: "event", side: 1});
    const own = {birth: [["far", 1], ["low", -1]], hush: [["side", 1], ["drop", 1]], rise: [["crane", 1]], end: [["flower", 1]]}[one.kind];
    const views = own ?? Array.from({length: Math.max(1, Math.round((one.to - one.from) / 3.9))}, () => { viewAt += 1; const name = ORDER[viewAt % ORDER.length]; return [(name === "foot" && PLACES[one.place].corn) ? "down" : ((name === "low" || name === "foot") && one.place === "village") || (name === "low" && one.place === "mill") ? "crane" : name, random() < 0.5 ? -1 : 1]; });
    views.forEach(([view, side], n) => cutList.push({from: n ? snap(mix(one.from, one.to, n / views.length)) : one.from, to: n === views.length - 1 ? one.to : snap(mix(one.from, one.to, (n + 1) / views.length)), scene: number, view, side}));
  });

  // 3. her dance: figures of four or eight beats one after the other, wild ones while the song is loud
  const stepList = [];
  let lastFigure = "", spot = V(0, 0, 0);
  if (mode === "all" || mode === "places") Object.entries(FIGURES).forEach(([name, one], n) => stepList.push({from: n * 10, to: n * 10 + one.long * 0.4412, name, side: 1, start: V(one.go ? -35 : 0, 0, 0), end: V(one.go ? 35 : 0, 0, 0)}));
  else sceneList.forEach((one, number) => {
    let beat = Math.round(beatAt(one.from)), begin = one.from;
    spot = V(one.place === "village" ? 0 : (random() - 0.5) * 24, 0, one.place === "lake" ? -14 : one.place === "village" ? 3 : 0);
    while (begin < one.to - 0.2) {
      const loud = song.read(song.intensity, begin + 1.5) / loudest, room = Math.round(beatAt(one.to)) - beat;
      const pick = () => { const from = loud < 0.62 ? CALM : LOUD, open = from.filter((name) => name !== lastFigure); return open[Math.floor(random() * open.length)]; };
      const name = one.event ? {lake: "sway", troupe: "sway", eye: "stand"}[one.event.kind] : one.kind === "hush" ? "hold" : one.kind === "end" || one.kind === "birth" || one.kind === "rise" ? "stand" : pick();
      const long = one.kind === "hush" || room - FIGURES[name].long < 3 ? room : FIGURES[name].long, to = Math.min(one.to, long === room ? one.to : timeAt(beat + long)), side = random() < 0.5 ? -1 : 1, go = FIGURES[name].go;
      const target = go ? V(clamp(spot.x + (spot.x > 0 ? -1 : 1) * (34 + random() * 22), -42, 42), 0, one.place === "village" ? 3 : clamp(spot.z + (random() - 0.5) * 24, -22, 12)) : spot.clone();
      stepList.push({from: begin, to, name, side: go ? Math.sign(target.x - spot.x) : side, start: spot, end: target});
      lastFigure = name; spot = target; beat += long; begin = to;
    }
  });
  const dance = buildDance(stepList, mode === "all" || mode === "places" ? (t) => t / 0.4412 : beatAt);

  // 4. how far she has turned: faster while she is loud or spins, nearly still in the hush
  const RATE = 60, turned = [0];
  for (let n = 1; n <= (song.seconds + 1) * RATE; n += 1) { const t = n / RATE, step = dance.at(t), spin = FIGURES[step.name].at(0, clamp((t - step.from) / (step.to - step.from)), 1, 1).spin ?? 1, still = t > hush.from && t < hush.to ? mix(0.12, 1, 1 - smooth(hush.from - 0.1, hush.from + 0.5, t)) : 1; turned.push(turned[n - 1] + (1.25 + song.read(song.intensity, t) * 1.1) * spin * still / RATE); }
  const turnAt = (t) => { const at = clamp(t * RATE, 0, turned.length - 1.001), n = Math.floor(at); return mix(turned[n], turned[n + 1], at - n); };

  // 5. lightning on the strong snares: into the ground beside her foot; and the rings of her stamps
  const strikes = song.pickHits(song.snares, 0.82, 0.3).filter((hit) => hit.t > start - 0.1 && (hit.t < hush.from || hit.t > hush.to - 0.1) && hit.t < rise + 0.5).map((hit) => { const foot = dance.foot(hit.t), a = random() * Math.PI * 2, far = 10 + random() * 26; return {t: hit.t, s: hit.s, x: foot.x + Math.cos(a) * far, z: foot.z + Math.sin(a) * far, seed: random() * 900, high: 0.35 + random() * 0.4}; });
  const stampList = stepList.filter((step) => FIGURES[step.name].stamps).flatMap((step) => { const first = Math.round(beatAt(step.from)); return Array.from({length: 4}, (_, n) => ({t: timeAt(first + n * 2), x: step.start.x, z: step.start.z})).filter((one) => one.t < step.to); });
  const ringList = [...strikes.map((one) => ({t: one.t, x: one.x, z: one.z, w: 0.75})), ...stampList.map((one) => ({...one, w: 1.25})), {t: hush.to, x: 6, z: 40, w: 1.5}].sort((a, b) => a.t - b.t);

  const midAt = (line, s) => line.line[Math.round(s * (SAMPLES - 1))], from = V(0, 0, 0), to = V(0, 0, 0), lookAt = V(0, 0, 0), boltColour = new THREE.Color(), ray = new THREE.Raycaster();
  const eyes = {side: [V(0, 9, 150), V(0, 47, 0)], near: [V(20, 12, 46), V(0, 26, 0)]};

  return {
    draw(t, now) {
      const isStudy = mode === "all" || mode === "places", cut = cutList.findLast((one) => one.from <= t) ?? cutList[0], part = sceneList[cut.scene], event = isStudy ? undefined : part.event;
      const share = clamp((t - part.from) / (part.to - part.from)), before = sceneList[cut.scene - 1];
      const hour = isStudy ? hourName : part.hour;
      setHour(light, hour, part.next && !isStudy ? part.next : hour, part.next ? smooth(0.2, 1, share) : 0);
      light.uTime.value = t;
      light.uKick.value = now.kick;

      // her line
      const isHush = !isStudy && part.kind === "hush", hushed = isHush ? smooth(0, 0.6, t - part.from) : 0;
      const grown = isStudy ? 1 : part.kind === "birth" ? smooth(1.0, start - 0.2, t) : part.kind === "rise" ? 1 - smooth(0.35, 1, share) : part.kind === "end" ? 0 : 1;
      const state = dance.write(t, wind.line, {grown: Math.max(grown, 0.001)});
      events.join(t, event, wind.line);
      const own = wind.own, strong = 0.35 + 0.65 * now.loud;
      own.uTurn.value = isStudy ? t * 1.6 : turnAt(t);
      own.uSkirt.value = state.skirt * (1 - hushed * 0.85);
      own.uAmount.value = smooth(0.03, 0.4, grown) * (1 - hushed * 0.15);
      own.uLow.value.copy(light.uDust.value);
      own.uHigh.value.copy(light.uMist.value);
      const beat = beatAt(t);
      own.uBeat.value.set((beat * 0.32) % 1.35, 0.85 * strong * (1 - hushed), (beat * 0.32 + 0.67) % 1.35, 0.6 * strong * (1 - hushed));

      // the wind on the land, the rings that run out from her
      land.set(isStudy ? (mode === "places" ? Object.keys(PLACES)[Math.floor(t / 10) % 6] : placeName) : part.kind === "end" ? "open" : part.place);
      land.own.uBlow.value = (0.45 + 0.75 * now.loud) * (1 - hushed) * (part.kind === "end" ? 0.25 : 1) * mix(0.45, 1, grown);
      light.uWind.value = 1;
      land.own.uBands.value.set(now.bands.slice(0, 64));
      sky.own.uBands.value.set(now.bands.slice(0, 64));
      sky.own.uRainWall.value = part.kind === "end" || part.kind === "birth" ? 0 : isHush ? 1 - hushed : 1;
      land.own.uShutters.value = isStudy ? t % 10 : (t - part.from) * 2.2;
      land.own.uMill.value = own.uTurn.value * 0.8;
      land.own.uVane.value = own.uTurn.value * 1.4 + Math.sin(t * 5) * 0.5;
      land.own.uFlower.value = part.kind === "end" && !isStudy ? 1 : 0;
      land.own.uWet.value = ["hail", "night", "morning"].includes(hour) ? 1 : 0.3;
      const rings = ringList.filter((one) => one.t <= t && one.t > t - 3 && one.t >= part.from).slice(-4);
      land.own.uStamps.value.forEach((slot, n) => (rings[n] && !isStudy ? slot.set(rings[n].x, rings[n].z, t - rings[n].t, rings[n].w) : slot.set(0, 0, -1, 0)));

      const world = events.set(t, now, {event, line: wind.line, things, sky, land, isStrong: strong});
      light.uFoot.value.set(wind.line.line[0].x, 0, wind.line.line[0].z);
      light.uTop.value.copy(wind.line.line[SAMPLES - 1]).setY(100);
      // nothing is carried round while she is small or holds still
      const carried = (1 - hushed) * (isStudy ? 1 : smooth(0.6, 0.95, grown));
      things.own.uShow.value = carried;
      things.visible = things.visible && carried > 0.02;
      wind.visible = wind.visible && own.uAmount.value > 0.002;

      // lightning: the newest strike lives a third of a second and flickers twice
      lightning.clear();
      let flash = 0;
      const eye = camera.position;
      const shot = event ? events.view(event, t, V(wind.line.line[0].x, 0, wind.line.line[0].z), isTall) : null;
      const foot = dance.foot(t), u = clamp((t - cut.from) / (cut.to - cut.from));
      let seen = shot;
      if (isStudy) { const [a, b] = eyes[viewName]; seen = {eye: a.clone(), aim: b.clone(), fov: 40}; }
      else if (cut.view === "drop") { const fall = clamp((t - (cut.to - 2.4)) / 2.4), y = mix(24, 0.3, fall * fall), hangs = 1 + 0.5 * smooth(0.5, 0, Math.abs(fall - 0.02)) * (fall < 0.02 ? 1 : 0); seen = {eye: V(6 + mix(1.5, 0.5, u), y + mix(-0.25, 0.75, fall), 41.6 + mix(1.9, 1.3, u)), aim: V(6 - 0.35, y + 0.1, 40), fov: 42}; drop.position.set(6, y, 40); drop.scale.set(0.34, 0.34 * (hangs * 0.75 + 0.25 + 0.12 * Math.sin(t * 21) * (1 - fall)), 0.34); }
      else if (cut.view === "flower") seen = {eye: V(Math.sin(u * 0.5) * 20, mix(70, 215, smooth(0, 0.9, u)), mix(60, 26, u)), aim: V(0, 0, 0), fov: 46, up: V(0, mix(1, 0, smooth(0, 0.5, u)), -1)};
      else seen ??= VIEWS[cut.view](u, foot, isTall, cut.side);
      if (!isStudy && cut.view === "foot") {
        // it follows her foot also when she leaps; on the road it looks from the field side, where no trees stand
        const low = midAt(wind.line, 0.14);
        seen.aim.set(low.x, low.y + 1, low.z);
        if (part.place === "road") seen.eye.z = 2 * foot.z - seen.eye.z;
      }
      drop.visible = !isStudy && cut.view === "drop";
      if (!isStudy && !event && PLACES[part.place].corn && part.kind !== "end" && seen.eye.z < 40 && cut.view !== "drop") seen.eye.y = Math.max(seen.eye.y, 14);
      if (!event && part.kind === "end") light.uFoot.value.set(0, 0, 0);
      eye.copy(seen.eye);

      for (const one of isStudy ? [] : strikes) {
        const age = t - one.t;
        if (age < 0 || age > 0.42 || one.t < part.from) continue;
        const shine = Math.exp(-age * 9) * (0.65 + 0.35 * Math.cos(age * 75)) * (0.6 + 0.6 * one.s);
        const mid = midAt(wind.line, one.high);
        light.uFlashAt.value.set(mid.x, mid.y, mid.z);
        flash = Math.max(flash, shine);
        // from within or from above the clouds only its light is seen
        if (world.above || world.inside) continue;
        from.set(mid.x + (one.x - mid.x) * 0.25, 101, mid.z + (one.z - mid.z) * 0.4); to.set(one.x, 0, one.z);
        lightning.bolt(from, to, {seed: one.seed, wild: 0.085, wide: 0.75, colour: boltColour.copy(light.uGlow.value).lerp(new THREE.Color(1, 1, 1), 0.4).multiplyScalar(shine * 1.5), eye, steps: 64, branch: 0.8, taper: 0.5});
        // a second one runs through her own body
        const parts = 10; for (let n = 0; n < parts; n += 1) { const a = midAt(wind.line, 0.05 + 0.8 * (n / parts)), b = midAt(wind.line, 0.05 + 0.8 * ((n + 1) / parts)); from.set(a.x + Math.sin(one.seed + n * 2.4) * a.w * 0.5, a.y, a.z + Math.cos(one.seed + n * 2.4) * a.w * 0.5); to.set(b.x + Math.sin(one.seed + (n + 1) * 2.4) * b.w * 0.5, b.y, b.z + Math.cos(one.seed + (n + 1) * 2.4) * b.w * 0.5); lightning.bolt(from, to, {seed: one.seed + n, wild: 0.2, wide: 0.7, colour: boltColour.copy(light.uGlow.value).multiplyScalar(shine), eye, steps: 7, taper: 0.1}); }
      }
      lightning.finish();
      // in the eye a glow on the beat lights what floats there
      if (world.inside) { light.uFlashAt.value.copy(eye); flash = Math.max(flash, 0.3 + 0.35 * now.kick); }
      light.uFlash.value = flash;
      const low = Math.max(0, now.bass);
      sky.own.uRumble.value.set((Math.floor(beat / 4) * 2.1) % 6.28 - 3.14, low * low * 1.1 * (1 - hushed), (Math.floor(beat / 4 + 0.5) * 3.7) % 6.28 - 3.14, now.kick * 0.7 * (1 - hushed));
      if (part.kind === "end") sky.own.uRumble.value.set(0, 0, 0, 0);

      const shake = isStudy || isHush ? 0 : now.kick * 0.12 + flash * 0.2;
      camera.up.copy(seen.up ?? V(0, 1, 0));
      camera.position.add(V(Math.sin(t * 31) * shake, Math.sin(t * 27 + 1) * shake, 0));
      camera.fov = seen.fov - now.kick * 0.7;
      camera.lookAt(lookAt.copy(seen.aim));
      stage.render(t, now.snare * 0.2);
    },
    facts: () => ({hush, rise, last, events: events.list, scenes: sceneList.map((one) => `${one.from.toFixed(1)} ${one.place}/${one.hour} ${one.event?.kind ?? one.kind}`), cuts: cutList.map((one) => `${one.from.toFixed(1)} ${one.view}`), steps: stepList.map((one) => `${one.from.toFixed(1)} ${one.name}`), strikes: strikes.length}),
    // `lens`: under 0.6 the eye is in the ground, or a house stands closer than 6 before it, or a tree closer than 3; `head`: 1 when a third of her is seen
    check(t) {
      this.draw(t, song.at(t));
      camera.updateMatrixWorld();
      const cut = cutList.findLast((one) => one.from <= t) ?? cutList[0], part = sceneList[cut.scene], eye = camera.position;
      let lens = eye.y;
      const site = land.visible ? land.sites[PLACES[part.place].built] : null;
      if (site?.visible) for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) for (const y of [-0.8, 0, 0.8]) { ray.setFromCamera(new THREE.Vector2(x, y), camera); const hit = ray.intersectObject(site, false)[0]; if (hit) lens = Math.min(lens, hit.distance / 10); }
      const {aAt} = land.trees.geometry.attributes;
      if (land.visible) for (let n = 0; n < land.trees.geometry.instanceCount; n += 1) if (eye.y < aAt.getW(n)) lens = Math.min(lens, (Math.hypot(eye.x - aAt.getX(n), eye.z - aAt.getY(n)) - aAt.getW(n) * 0.13) / 5);
      const inside = cut.view === "drop" || part.kind === "end" || part.kind === "birth" || part.kind === "rise" || (part.event?.kind === "eye" && (t - part.from) / (part.to - part.from) > 0.17);
      const seen = wind.line.line.filter((one) => { const at = V(one.x, one.y, one.z).project(camera); return Math.abs(at.x) < 0.96 && Math.abs(at.y) < 1 && at.z < 1; }).length / SAMPLES;
      return {t, lens, head: inside || seen > 0.33 ? 1 : seen, paw: 0};
    },
  };
}
