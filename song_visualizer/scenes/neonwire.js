// Bite the Wire: a dead city of neon signs, one spark in one wire, and a panther of neon tubes that hunts it. Each loud part of the song shows another
// place of the city in its own colours (the birds' slope, the lake, the street of wheels, the fairground, the ridge), the quiet ones are dark but for
// one flickering sign. The equalizers are three rows of tall glass pipes and the current in the cable, which shows the song's wave. Three extreme
// events in loud parts, in an order chance picks: `bite` (the teeth close on the cable and great figures of glass step out and run beside it), `burst`
// (the signs blow one after another towards the eye and the gas burns as banners a mile high), `higher` (it leaps from pylon to pylon, catches the
// lightning and its running shape lights the cloud). Every moment is a formula of the time.
import * as THREE from "three";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";
import {buildBanners, buildFigures, buildRidge, buildShards} from "../kit/neonwire-events.js";
import {buildClaw, buildPanther, RUN_SPEED, WALK_SPEED} from "../kit/neonwire-panther.js";
import {buildPlaces} from "../kit/neonwire-places.js";
import {buildBlasts, buildGlowDisc, buildSplashes, buildThrough, buildTrail} from "../kit/neonwire-near.js";
import {buildCable, buildGuests, buildPipes, buildRain, buildSky, CABLE, groundAt, onRing, STREET} from "../kit/neonwire-world.js";

const HOME = {angle: 0.55, radius: 64, high: 3.6};
const EVENT_LONGEST = 12, EVENT_SHORTEST = 9, STEP = 1 / 60;
const TAU = Math.PI * 2;
const wrap = (angle) => ((angle % TAU) + TAU) % TAU;
const around = (a, b) => Math.abs(wrap(a - b + Math.PI) - Math.PI);
const BLUE = new THREE.Color(0x0a48ff), ICE = new THREE.Color(0x1f9cff), HOT = new THREE.Color(0xff2a18), WHITE = new THREE.Color(0xbfd8ff);
const GLOW = 0.4, GLOW_CLEAR = 0.28;             // less haze where much burns at once, so that contrast stays
const LEAPS = [[0, 0.12], [0.12, 0.3], [0.32, 0.5], [0.52, 0.7]];          // of `higher`: up onto the first pylon, then three leaps
// the views in the order they follow one another, so that no two neighbours share direction and size
const LOUD = ["headon", "paws", "face", "aerial", "under", "through", "wire", "beside"];
const CALM = ["face", "low", "through", "paws", "front"];
const DROP = ["paw", "claw", "eye", "valley"];

export function buildNeonwire({renderer, song, random}) {
  renderer.shadowMap.enabled = false;
  const stage = buildStage(renderer, {fov: 46, glow: GLOW, glowRadius: 0.55, glowFrom: 0.82, tallWider: 1.5, contrast: 0.2});
  const {scene, camera, isTall} = stage;
  const size = renderer.getSize(new THREE.Vector2());
  const wideness = size.x / size.y;
  const pulse = song.buildPulse();
  const beatNear = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const beatIndex = (t) => Math.max(0, pulse.findLastIndex((beat) => beat.t <= t));
  const beatAt = (t) => { const beat = pulse[beatIndex(t)]; return t < beat.t ? 0 : beat.s * Math.exp(-(t - beat.t) * 6); };
  const end = song.seconds;

  // ---------- the plan of the song ----------
  const blocks = song.findExtremeSpans(0.74).filter((span) => span.to - span.from > 4);
  const blockAt = (t) => blocks.findIndex((block) => t >= block.from && t < block.to);
  const wakes = blocks[0].from, rests = blocks.at(-1).to;
  const quietest = song.parts.map((part, n) => ({from: part.t, to: song.parts[n + 1]?.t ?? end, level: part.level}))
    .filter((part) => part.from > wakes && part.level < 0.17);
  const slots = [];
  for (const block of blocks.slice(1)) {
    const long = block.to - block.from;
    if (long >= 3 * EVENT_LONGEST) slots.push([block.from + long * 0.16, EVENT_LONGEST], [block.from + long * 0.62, EVENT_LONGEST]);
    else if (long >= EVENT_SHORTEST) slots.push([block.from, Math.min(EVENT_LONGEST, long)]);
  }
  const chosen = slots.length <= 3 ? slots : [slots[0], slots[Math.round((slots.length - 1) / 2)], slots.at(-1)];
  const names = ["bite", "burst", "higher"];
  for (let n = names.length - 1; n > 0; n -= 1) { const other = Math.floor(random() * (n + 1)); [names[n], names[other]] = [names[other], names[n]]; }
  const events = chosen.map(([from, long], n) => {
    const start = beatNear(from);
    return {name: names[n], from: start, to: Math.min(beatNear(from + long), end - 3)};
  });
  for (const event of events) event.snap = beatNear(event.from + (event.to - event.from) * 0.2);
  const eventAt = (t) => events.find((event) => t >= event.from && t < event.to) ?? null;
  // which place each loud part shows: the ridge where it climbs, the others in turn
  const turns = ["birds", "lake", "wheels", "fair"];
  let given = 0;
  const placeNames = blocks.map((block) => (events.some((event) => event.name === "higher" && event.from < block.to && event.to > block.from)
    ? "ridge" : turns[Math.min(given++, turns.length - 1)]));
  const placeAt = (t) => placeNames[Math.max(0, blocks.findLastIndex((block) => block.from <= t))];
  // the deep drop: four views of equal length, each from a beat
  const inDrop = (t) => quietest.some((part) => t >= part.from && t < part.to);
  const dropCuts = quietest.flatMap((part) => DROP.map((view, n) => ({view, t: beatNear(part.from + 0.6 + n * (part.to - part.from - 1.2) / DROP.length), to: part.to - 0.6})));
  const dropAt = (t) => dropCuts.findLast((cut) => t >= cut.t && t < cut.to) ?? null;

  // ---------- the panther's way: how far round the ring, how many steps, how much it runs ----------
  const speedAt = (t) => {
    if (t < wakes || t >= rests + 1.8) return 0;
    const event = eventAt(t);
    if (event?.name === "higher") return 0;
    if (event?.name === "bite" && t < event.from + (event.to - event.from) * 0.36) return 0;
    if (t >= rests) return RUN_SPEED * 0.4;
    if (blockAt(t) >= 0) return t < wakes + 1.1 ? 0 : RUN_SPEED;
    return inDrop(t) ? 0 : WALK_SPEED;
  };
  const way = [{angle: HOME.angle, cycle: 0, run: 0, stride: 0}];
  for (let step = 1; step <= Math.ceil(end / STEP) + 2; step += 1) {
    const t = step * STEP, last = way.at(-1), speed = speedAt(t);
    const ease = 1 - Math.exp(-STEP * 4);
    const run = mix(last.run, speed > WALK_SPEED * 2 ? 1 : 0, ease), stride = mix(last.stride, speed > 0 ? 1 : 0, ease);
    const beatLong = 60 / (song.tempo || 120);
    const rate = mix(0.25, 0.5, run) / beatLong;              // a walk takes four beats a cycle, a gallop two
    const travel = mix(WALK_SPEED, RUN_SPEED, run) * stride;
    way.push({angle: last.angle + travel * STEP / STREET, cycle: last.cycle + rate * STEP * stride, run, stride});
  }
  const wayAt = (t) => {
    const place = clamp(t / STEP, 0, way.length - 2), n = Math.floor(place), share = place - n, a = way[n], b = way[n + 1];
    return {angle: mix(a.angle, b.angle, share), cycle: mix(a.cycle, b.cycle, share), run: mix(a.run, b.run, share), stride: mix(a.stride, b.stride, share)};
  };
  const sparkAngle = (t) => {
    const at = wayAt(t).angle;
    if (t < wakes) return HOME.angle - 1.4 + t * 0.19 + 0.05 * Math.sin(t * 2.1);
    const event = eventAt(t);
    const lead = 0.33 + 0.12 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 3.7);
    if (event?.name === "bite") return at + mix(lead, 0.1, smooth(event.from, event.snap - 0.1, t)) * (1 - smooth(event.from + 6, event.to, t)) + lead * smooth(event.from + 6, event.to, t);
    return at + mix(HOME.angle - 1.4 + wakes * 0.19 - HOME.angle, lead, smooth(wakes, wakes + 2.5, t));
  };

  // ---------- the shots ----------
  const shots = [];
  const cuts = [0, ...pulse.filter((_, n) => n && n % 8 === 0).map((beat) => beat.t)];
  const marks = [...new Set([...cuts.filter((t) => t > wakes + 2.2 && t < rests - 0.8 && !eventAt(t) && !dropAt(t) && !events.some((event) => event.from - t < 1.6 && event.from > t)),
    0, 6.3, beatNear(12.6), beatNear(19), beatNear(wakes - 1.6), beatNear(wakes + 2.4), rests + 0.2, ...events.flatMap((event) => [event.from, event.to]),
    ...blocks.slice(1).map((block) => block.from), ...dropCuts.map((cut) => cut.t), ...quietest.map((part) => part.to - 0.6)])].sort((a, b) => a - b);
  let loud = Math.floor(random() * LOUD.length), calm = Math.floor(random() * CALM.length);
  for (const t of marks) {
    const forced = Boolean(dropAt(t)) || blocks.some((block) => block.from === t) || events.some((event) => event.from === t || event.to === t);
    if (shots.length && (t - shots.at(-1).t < 0.3 || (t - shots.at(-1).t < 1.3 && !forced))) continue;
    let view = t === 0 ? "sleeper" : t < 7 ? "glass" : t < 13 ? "spark" : t < 19.5 ? "home" : t < wakes - 1.7 ? "wide" : t < wakes + 1.8 ? "jump" : t >= rests - 0.5 ? "last"
      : dropAt(t)?.view ?? null;
    if (!view) {
      const running = blockAt(t + 0.1) >= 0;
      do view = running ? LOUD[loud++ % LOUD.length] : CALM[calm++ % CALM.length]; while (view === shots.at(-1)?.view);
    }
    shots.push({t, view, guest: ["moth", "owl", "ladder", "frog", "none"][Math.floor(random() * 5)]});
  }
  const shotAt = (t) => {
    const n = Math.max(0, shots.findLastIndex((shot) => shot.t <= t));
    return {...shots[n], next: shots[n + 1]?.t ?? end};
  };
  // the moment of a shot in which it leaps over the eye
  const overAt = (shot) => shot.t + Math.min(1.5, (shot.next - shot.t) * 0.55);

  // ---------- the things ----------
  const sky = buildSky();
  const city = buildPlaces(random);
  const cable = buildCable(random);
  const pipes = buildPipes();
  const {rain, uniforms: rainUniforms} = buildRain(random);
  const guests = buildGuests(random);
  const panther = buildPanther();
  const mirrorPanther = buildPanther({lights: false});       // the same upside down, under the wet ground
  const mirrorHolder = new THREE.Group();
  mirrorHolder.add(mirrorPanther.root);
  const claw = buildClaw();
  const figures = buildFigures();
  const burstEvent = events.find((event) => event.name === "burst");
  const burstPlace = city.places[placeAt(burstEvent?.from ?? 0)];
  // the signs blow from behind the panther towards the eye: from where, and in the order of their distance from there
  const crackOrigin = burstEvent ? onRing(wayAt(burstEvent.from).angle - 0.75, STREET, 4) : new THREE.Vector3();
  const shards = buildShards(burstPlace.signs.filter((sign) => sign.radius < 140), random, crackOrigin);
  const blasts = buildBlasts(burstPlace.signs.filter((sign) => sign.hero));
  const banners = buildBanners(random);
  const ridge = buildRidge(random);
  const splashes = buildSplashes(random);
  const through = buildThrough(random);
  const trail = buildTrail();
  const pool = buildGlowDisc();
  scene.add(sky.dome, city.group, cable.group, pipes.group, rain, guests.ladder, guests.owl, guests.moth, guests.frog, guests.name, panther.root,
    mirrorHolder, claw.group, figures.group, shards.mesh, shards.lens, blasts.group, banners.group, ridge.group, splashes.group, through.group, trail.mesh, pool.mesh);
  const mirrored = new THREE.Scene();
  mirrored.add(buildSky().dome);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.02, 1, 900).texture;
  scene.environmentIntensity = 1.6;
  const moon = new THREE.DirectionalLight(0x93b0ff, 1.3);
  moon.position.set(60, 90, 30);
  const heaven = new THREE.HemisphereLight(0x6f86d8, 0x1a1620, 1.1);
  scene.add(heaven, moon);

  // its own frames, at the start and at the end: an iron square with a ledge it lies on, and the name scratched into the plate under it
  const endAngle = wayAt(end).angle;
  const frameMetal = new THREE.MeshStandardMaterial({color: 0x333a4a, roughness: 0.4, metalness: 0.75});
  const homeFrame = (angle) => {
    const frame = new THREE.Group();
    for (const [w, h, x, y, z] of [[15, 0.5, 0, HOME.high - 0.3, 0], [15, 0.3, 0, HOME.high + 8.6, -1.8], [0.4, 12.6, -7.4, 6, -1.8], [0.4, 12.6, 7.4, 6, -1.8], [0.3, 3.6, -5, 1.7, 0], [0.3, 3.6, 5, 1.7, 0]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, w > 10 && h > 0.4 ? 3.4 : 0.35), frameMetal);
      bar.position.set(x, y, z);
      frame.add(bar);
    }
    onRing(angle, HOME.radius, 0, frame.position);
    frame.rotation.y = Math.PI / 2 - angle;
    scene.add(frame);
    return frame;
  };
  const frames = [homeFrame(HOME.angle), ...(around(endAngle, HOME.angle) > 0.25 ? [homeFrame(endAngle)] : [])];
  onRing(HOME.angle + 0.078, HOME.radius + 0.4, 1.7, guests.name.position);     // on a corner of the frame, small
  guests.name.rotation.set(0, Math.PI / 2 - (HOME.angle + 0.078), 0.05);
  guests.name.scale.setScalar(0.6);

  // ---------- when each sign lights: the whole place in a wave from the panther when its loud part starts ----------
  const lightFrom = blocks.map((block) => wayAt(block.from).angle);
  const nearest = (place, angle, radius) => {
    let best = 0, far = 9;
    place.signs.forEach((sign, n) => { if (sign.hero && Math.abs(sign.radius - radius) < 2 && around(sign.angle, angle) < far) { best = n; far = around(sign.angle, angle); } });
    return best;
  };
  // the one sign that flickers in a quiet part: a hero before the panther; at the end the one behind its frame
  const loneAt = (t, place) => {
    if (t >= rests) return nearest(place, endAngle + Math.PI * 0.02, 43);
    const part = Math.max(0, song.parts.findLastIndex((one) => one.t <= t));
    return nearest(place, wayAt(song.parts[part].t + 2).angle + 0.42, 99);
  };
  const cough = (age) => (age < 0.07 ? 1 : age < 0.15 ? 0.05 : age < 0.22 ? 0.9 : age < 0.33 ? 0.08 : 1);
  // in the burst the signs blow one after another, the wave from `crackOrigin` coming past the panther towards the eye
  const crackAt = (sign) => (burstEvent ? burstEvent.from + 0.05 + Math.min(sign.position.distanceTo(crackOrigin) / 46, 3) + (sign.hero ? 0 : 0.3 + sign.band * 0.3) : Infinity);

  const lightSigns = (place, t, beat, view) => {
    const which = blockAt(t), event = eventAt(t);
    const lone = which < 0 ? loneAt(t, place) : -1;
    const ember = t < wakes ? 0.05 : inDrop(t) ? 0.07 : t >= rests ? 0.07 : 0.16;
    const answer = view === "valley" ? dropAt(t) : null;
    place.signs.forEach((sign, n) => {
      let power = ember * (1 - smooth(end - 2.5, end - 1, t));
      for (let back = 0; back < blocks.length; back += 1) {
        if (placeNames[back] !== place.name) continue;
        const at = blocks[back].from + 0.1 + around(sign.angle, lightFrom[back]) * 0.6 + sign.band * 0.4;
        if (t < at || t > blocks[back].to + 0.7) continue;
        const band = song.bandAt(t, sign.band);
        power = Math.max(power, cough(t - at) * (0.62 + 0.24 * beat + 0.42 * band) * (1 - smooth(blocks[back].to, blocks[back].to + 0.6, t)));
      }
      if (n === lone) power = (Math.sin(t * 37) + Math.sin(t * 23.3) > -0.5 ? 0.85 : 0.1) * smooth(0.2, 1.5, t) * (1 - smooth(end - 1.1, end - 0.6, t));
      if (answer && sign.hero) {                              // one sign after another answers with a glimmer
        const age = t - answer.t - wrap(sign.angle - wayAt(t).angle + 0.9) * 1.5 - (sign.radius > STREET ? 0.11 : 0);
        if (age > 0) power = Math.max(power, cough(age) * 0.95 * Math.exp(-age * 1.2) + 0.12);
      }
      let blown = false;
      if (event?.name === "burst") {
        const crack = crackAt(sign);
        blown = t >= crack;
        power = blown ? 0 : 0.72 + 0.35 * beat + smooth(crack - 0.3, crack, t) * 1.6;
      }
      place.set(n, power, blown);
    });
    place.flush(t, which >= 0 ? 0.8 + 0.25 * beat : ember, beat, view === "aerial" ? 0 : 0.78);
  };

  // ---------- where the panther is and how it stands ----------
  const at = new THREE.Vector3(), forward = new THREE.Vector3(), outward = new THREE.Vector3(), local = new THREE.Vector3();

  // on the ridge: where it stands in the ridge's own frame at `k` of the event, and how far it is into a leap
  const onPylons = (k) => {
    const stops = [new THREE.Vector3(-15, 0, 0), ...ridge.tops];
    const n = Math.max(LEAPS.findLastIndex(([from]) => k >= from), 0);
    const [from, to] = LEAPS[n], u = clamp((k - from) / (to - from)), goes = smooth(0.24, 1, u);
    local.lerpVectors(stops[n], stops[n + 1], goes);
    local.y += 4 * 6.5 * goes * (1 - goes);
    return {goes, u, rise: stops[n + 1].y - stops[n].y, run: stops[n + 1].x - stops[n].x};
  };

  const posePanther = (t, now, beat) => {
    const w = wayAt(t), event = eventAt(t), shot = shotAt(t), drop = dropAt(t);
    const pose = {cycle: w.cycle, run: w.run, stride: w.stride, beat: 60 / (song.tempo || 120), time: t, breath:Math.sin(t * 2.2) * (1 - w.stride), open: 0.1 + 0.12 * now.kick * w.run};
    let radius = STREET, high = 0, pitch = 0, yaw = -w.angle - Math.PI / 2, angle = w.angle;
    let share = 0.9, cut = 0, bare = false, whisker = null;
    const colour = new THREE.Color().copy(BLUE).lerp(ICE, w.run);
    let power = mix(0.65 + 0.15 * beat, 0.85 + 0.3 * beat + 0.2 * now.kick, w.run);

    if (!event && shot.view === "headon") radius = 64.4;      // it runs close along the wire, at the eye
    if (!event && shot.view === "under") {                    // it leaps over the eye
      const u = clamp((t - overAt(shot) + 0.75) / 1.5), air = Math.sin(Math.PI * u);
      high = 8 * air;
      pitch = 0.32 * Math.cos(Math.PI * u) * air;
      Object.assign(pose, {leap: air, stride: w.stride * (1 - air), headUp: 0.15 * air});
    }
    if (t < wakes + 1.3) {                                   // on its own sign: asleep and dark, the eyes first, then it rises and jumps down
      const rise = smooth(wakes - 9, wakes - 4, t), crouch = smooth(wakes - 1.4, wakes - 0.1, t) * (t < wakes ? 1 : 0), leap = clamp((t - wakes) / 1.15);
      angle = HOME.angle;
      radius = mix(HOME.radius, STREET, smooth(0, 1, leap));
      high = HOME.high * (1 - leap) + 4 * 2.6 * leap * (1 - leap);
      yaw = -angle - Math.PI / 2 - 0.5 * Math.sin(Math.PI * leap);
      Object.assign(pose, {lie: 1 - rise, crouch, leap: Math.sin(Math.PI * leap), headUp: rise * (1 - crouch) * 0.25 - leap * 0.2, turn: (1 - leap) * rise * 0.6, stride: 0, run: 0,
        eyes: smooth(wakes - 10, wakes - 8.6, t)});
      power = mix(0.3 + 0.08 * beat, 0.8 + 0.2 * beat, smooth(wakes - 8, wakes - 0.5, t));
      cut = t < wakes - 8 ? 0.9 : 0.9 * (1 - smooth(wakes - 8, wakes - 5, t));
    }
    if (t >= rests + 1.6) {                                  // home again: up into its frame, down, and it breathes until its light goes out
      const leap = clamp(t - rests - 1.6), lie = smooth(rests + 2.4, rests + 3.6, t);
      angle = w.angle;
      radius = mix(STREET, HOME.radius, smooth(0, 1, leap));
      high = HOME.high * leap + 4 * 2.2 * leap * (1 - leap);
      Object.assign(pose, {lie, leap: Math.sin(Math.PI * leap), stride: 0, run: 0, headUp: lie * 0.25, turn: lie * 0.5, breath: Math.sin(t * 2.6) * 2.4 * lie, eyes: 1 - smooth(end - 1.6, end - 0.7, t)});
      cut = smooth(end - 1.8, end - 0.35, t) * 0.99;
      power = 1.05 + 0.12 * Math.sin(t * 2.6);
      colour.copy(ICE);
      if (t > rests + 2.9) whisker = Math.sin(t * 19) + Math.sin(t * 31) > -0.2 ? 2.2 : 0.1;       // one whisker still flickers
    }
    if (event?.name === "bite") {
      const u = (t - event.from) / (event.to - event.from);
      const under = smooth(event.from, event.from + 1, t) * (1 - smooth(event.from + (event.to - event.from) * 0.4, event.from + (event.to - event.from) * 0.55, t));
      radius = mix(STREET, CABLE.radius + 0.3, under);
      const shut = smooth(event.snap - 0.09, event.snap, t);
      pose.headUp = mix(pose.headUp ?? 0, 0.75, under);
      pose.open = mix(pose.open, mix(0.95 * smooth(event.from + 0.3, event.snap - 0.4, t), 0.03, shut), under);
      if (t >= event.snap) {
        const age = t - event.snap;
        colour.copy(HOT).lerp(WHITE, 0.2 + 0.25 * Math.sin(age * 9) * Math.exp(-age));
        power = 0.8 + 0.4 * Math.exp(-age * 2.2) + 0.15 * beat;
        cut = age < 0.7 ? clamp(1 - age / 0.7) * 0.99 : 0;    // the current runs from the jaw to the tail
      }
      share = u > 0.2 ? 0.95 : 0.9;
    }
    if (event?.name === "burst") {
      const k = smooth(event.from + 2.6, event.from + 3.4, t) * (1 - smooth(event.to - 0.6, event.to, t));
      colour.lerp(ICE, k).lerp(WHITE, k * 0.15);
      power = mix(power, 0.95 + 0.25 * beat, k);
      bare = t > event.from + 2.9 && t < event.to - 0.4;
    }
    if (drop) {                                              // it stands still with its head low; its eyes are shut and open again
      const late = drop.view === "eye" ? smooth(drop.t + 0.5, drop.t + 1.7, t) : drop.view === "valley" ? 1 : 0;
      Object.assign(pose, {headUp: -0.15 + 0.15 * late, eyes: late, open: 0.04, stride: 0, run: 0, breath: Math.sin(t * 1.4)});
      colour.copy(BLUE);
      power = 0.4 + 0.15 * beat;
    }
    onRing(angle, radius, high, at);

    if (event?.name === "higher") {                          // up the pylons close by, a leap a pylon, then it rears and catches the lightning
      const k = (t - event.from) / (event.to - event.from);
      const start = wayAt(event.from).angle;
      ridge.group.position.copy(onRing(start, STREET + 5));
      ridge.group.rotation.y = -start;
      ridge.group.updateMatrixWorld(true);
      const leap = onPylons(k);
      at.copy(local);
      ridge.group.localToWorld(at);
      angle = start;
      yaw = -start;
      const reared = smooth(0.7, 0.74, k);
      pitch = Math.atan2(leap.rise + 4 * 6.5 * (1 - 2 * leap.goes), leap.run) * Math.sin(Math.PI * leap.goes) * 0.7 + 0.42 * reared;
      const air = Math.sin(Math.PI * leap.goes) * (1 - reared);
      Object.assign(pose, {stride: 0, run: 0, lie: 0, crouch: (1 - smooth(0, 0.24, leap.u)) * 0.85 * (1 - reared), leap: air, headUp: 0.3 + 0.55 * reared,
        open: mix(0.25, 0.95, reared) * (1 - 0.9 * smooth(0.755, 0.765, k))});
      const caught = smooth(0.74, 0.78, k);
      colour.copy(ICE).lerp(WHITE, caught);
      power = 0.95 + 0.25 * beat + 0.5 * caught;
    }

    const alone = drop?.view === "paw" || drop?.view === "claw";       // only one paw and claw are seen
    for (const [body, holder] of [[panther, null], [mirrorPanther, mirrorHolder]]) {
      if (holder) { holder.scale.y = 1; holder.updateMatrixWorld(true); }     // posed the right way up, then turned over; never with the matrix of the frame before
      body.root.position.copy(at);
      body.root.rotation.set(0, yaw, pitch, "YZX");
      body.pose(pose);
      body.shine({colour, share, power: holder ? power * 0.8 : power, cut, bare, time: t, lamp: t < wakes ? 0.2 : 1, whisker});
      if (holder) holder.scale.y = -1;
      body.root.updateMatrixWorld(true);
    }
    mirrorHolder.updateMatrixWorld(true);
    panther.root.visible = !alone;
    mirrorHolder.visible = !alone && event?.name !== "higher";
    forward.set(Math.cos(yaw), 0, -Math.sin(yaw));
    outward.set(Math.cos(angle), 0, Math.sin(angle));
    return {colour, angle};
  };

  // ---------- the views ----------
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), point = new THREE.Vector3(), other = new THREE.Vector3();
  let fov = 46;
  const widthAt = () => 2 * Math.tan(THREE.MathUtils.degToRad(isTall ? Math.min(95, fov * 1.5) : fov) / 2) * wideness;    // the picture's width a unit away
  // the eye on the outer side of the street at `turned` degrees from where it heads, so far off that the panther takes `share` of the width
  const about = (turned, share, high, lookHigh, ahead = 0) => {
    const a = THREE.MathUtils.degToRad(isTall ? Math.min(turned, 52) : turned);
    const wide = 12.5 * Math.abs(Math.sin(a)) + 5.5 * Math.abs(Math.cos(a));
    const far = wide / (Math.min(isTall ? share * 1.6 : share, 0.86) * widthAt());
    eye.copy(at).addScaledVector(forward, Math.cos(a) * far).addScaledVector(outward, Math.sin(a) * far).setY(at.y + high);
    look.copy(at).addScaledVector(forward, ahead).setY(at.y + lookHigh + (isTall ? 1.4 : 0));
  };
  const lonely = (t) => city.places[placeAt(t)].signs[loneAt(t, city.places[placeAt(t)])];
  const clawAngle = (t) => wayAt(quietest.find((part) => t >= part.from && t < part.to)?.from + 1 || t).angle + 0.1;

  const place = (t, shot) => {
    const u = clamp((t - shot.t) / Math.max(shot.next - shot.t, 0.1)), tall = isTall ? 1.35 : 1;
    const event = eventAt(t);
    fov = 46;
    if (event) {
      const k = (t - event.from) / (event.to - event.from);
      if (event.name === "bite") {
        if (t < event.snap + 1.2) { panther.spot("mouth", point); eye.copy(point).addScaledVector(outward, (12.5 - 2 * smooth(event.from, event.snap, t)) * tall).addScaledVector(forward, 3.5); eye.y = point.y - 2.4; look.copy(point).addScaledVector(forward, -2); }
        else if (k < 0.72) about(90, isTall ? 0.5 : 0.4, 2.2, isTall ? 8.4 : 4.6);
        else about(68, isTall ? 0.5 : 0.4, 1.2, isTall ? 8.4 : 5.2);
      } else if (event.name === "burst") {
        fov = 54;
        if (k < 0.3) about(30, 0.42, 3.4, 6, 1);
        else if (k < 0.78) about(92, 0.54, 1.4, 7);
        else about(54, 0.54, 3, 6);
      } else {
        const p = ridge.group.worldToLocal(point.copy(at));
        fov = 52;
        if (k < 0.12) { eye.set(p.x + 11, p.y + 7, 14 * tall); look.set(p.x, p.y + 3, 0); }
        else if (k < 0.7) { eye.set(p.x - 4, p.y + 8, 21); look.set(p.x + 2, p.y + (isTall ? 1 : 0), 0); }
        else if (k < 0.8) { fov = 46; eye.set(p.x + 4, p.y + 1.5, isTall ? 19 : 12.5); look.set(p.x + (isTall ? 0.3 : 2), p.y + (isTall ? 5.4 : 4.8), 0); }
        else { eye.set(ridge.centre.x - 12 + (k - 0.8) * 30, ridge.centre.y - 18, ridge.centre.z + (isTall ? 104 : 64)); look.copy(ridge.centre).add(other.set(-6, -1, 0)); }
        ridge.group.localToWorld(eye);
        ridge.group.localToWorld(look);
      }
      return;
    }
    const w = wayAt(t);
    switch (shot.view) {
      case "sleeper": onRing(HOME.angle + 0.1 - u * 0.03, HOME.radius + (13 - u * 2) * tall, 3.6, eye); onRing(HOME.angle, HOME.radius, 5, look); break;
      case "home": onRing(HOME.angle - 0.13 + u * 0.05, HOME.radius + 13 * tall, 4, eye); onRing(HOME.angle, HOME.radius, 6, look); break;
      case "wide": about(62, 0.48, 1.6, 5); break;
      case "jump": onRing(HOME.angle + 0.22 * tall, STREET + 9 * tall, 2, eye); look.copy(at).setY(at.y + 3.6); break;
      case "beside": about(88, 0.56 - u * 0.05, 2.6, 3.8); break;
      case "front": about(30 + u * 8, 0.46, 2.4, 3.8); break;
      case "low": about(66, 0.58, 0.8, 5.2); break;
      case "headon": {                                        // it runs at the lens, and the wire goes past our ears
        const angle = w.angle + (15.5 - u * 7) / 64.4;
        onRing(angle, 62.6, cable.sag(angle) + 0.55, eye);
        onRing(w.angle + 0.03, 64.2, at.y + 4.2, look);
        break;
      }
      case "under": {                                         // from the street as it leaps over
        const angle = wayAt(overAt(shot)).angle;
        fov = 58;
        onRing(angle + 0.02, STREET + 3.4, 0.8, eye);
        look.copy(at).setY(at.y + 2.6);
        break;
      }
      case "face": {                                          // its face alone, the spark mirrored in its eye
        panther.spot("head", point);
        fov = 30;
        eye.copy(point).addScaledVector(forward, 7.2 - u * 1.2).addScaledVector(outward, 3.4).setY(point.y + 0.15);
        look.copy(point).addScaledVector(forward, 0.2);
        break;
      }
      case "paws": {                                          // its paws only, splashing in the mirror
        fov = 29;
        eye.copy(at).addScaledVector(outward, isTall ? 16 : 10).addScaledVector(forward, (isTall ? 6 : 2.5) - u * 3).setY(1.3);
        look.copy(at).addScaledVector(forward, 0.4).setY(isTall ? 1.3 : 0.55);
        break;
      }
      case "through": about(isTall ? 46 : 74, 0.5, 3.4, 4); break;      // tracking it through the signs, the near glass out of focus
      case "wire": {                                          // on the wire just before the spark, looking back at the hunter
        const angle = sparkAngle(t);
        fov = 34;
        onRing(angle + 0.15, 62.6, cable.sag(angle + 0.15) + 1.2, eye);
        onRing(w.angle + 0.04, 66, 5.2, look);
        break;
      }
      case "aerial": {                                        // the whole valley a carpet of light, the panther one bright line
        fov = 44;
        onRing(w.angle + 0.62 - u * 0.1, 205, 150 - u * 8, eye);
        onRing(w.angle - 0.05, 30, 0, look);
        break;
      }
      case "paw": case "claw": {                              // one paw, then its claw on the wire and the ring running off
        const angle = clawAngle(t), struck = shot.view === "claw", far = (struck ? 15 - u : 9.5 - u) * (isTall ? 1.35 : 1);
        fov = 42;
        onRing(angle, CABLE.radius, cable.sag(angle), point);
        other.set(-Math.sin(angle), 0, Math.cos(angle));
        eye.set(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(far).add(point).addScaledVector(other, struck ? -4 : 6);
        eye.y += struck ? 1.4 : -0.6;
        look.copy(point).addScaledVector(other, struck ? 1.6 : 1.2);
        look.y += (isTall ? 3.4 : 2.7) + (struck ? 0 : 0.9);
        break;
      }
      case "eye": {
        panther.spot("eye", point);
        fov = 26;
        fov = 17;                                              // from its side, so near that the eye is the picture, not the round head
        eye.copy(point).addScaledVector(forward, 2.3 - u * 0.5).addScaledVector(outward, 5).setY(point.y + 0.05);
        look.copy(point).addScaledVector(forward, 0.1);
        break;
      }
      case "valley": {
        fov = 52;                                              // inside the outer ring of signs, so that none stands before the panther
        onRing(w.angle + 0.4 - u * 0.1, 89, 24 - u * 3, eye);
        onRing(w.angle - 0.06, 52, 3, look);
        break;
      }
      case "last": {                                          // beside it as it walks home, up into its frame, then close and large as it lies
        const home = smooth(rests + 1.3, rests + 2.4, t), near = smooth(rests + 2.6, rests + 4.2, t);
        about(74, 0.52, 2.6, 3.8);
        point.copy(eye);
        other.copy(look);
        onRing(endAngle + 0.07, HOME.radius + 14 * tall, 5, eye);
        onRing(endAngle, HOME.radius, 5.5, look);
        eye.lerp(point, 1 - home);
        look.lerp(other, 1 - home);
        if (near > 0) {
          panther.spot("chest", point);
          panther.spot("mouth", other);
          point.lerp(other, 0.4);
          look.lerp(point, near);
          eye.lerp(other.copy(point).addScaledVector(outward, (isTall ? 13.5 : 10.5) - u).addScaledVector(forward, 1.5).setY(point.y + 1.4), near);
        }
        break;
      }
      case "spark": {
        const angle = sparkAngle(t);
        onRing(angle - 0.17, CABLE.radius + 9, 10, eye);
        onRing(angle + 0.05, CABLE.radius + 1, 7.5, look);
        break;
      }
      default: {                                              // close on the glass of the one sign that lives
        const sign = lonely(shot.t);
        other.set(Math.sin(sign.yaw), 0, Math.cos(sign.yaw));
        eye.copy(sign.position).addScaledVector(other, (sign.size * 1.3 - u * sign.size * 0.25) * tall);
        eye.x += (0.5 - u) * 3;
        eye.y = Math.max(2, sign.position.y - 4);
        look.copy(sign.position);
      }
    }
  };

  // ---------- the guests, the figures, the cloud, the claw ----------
  const guestsAt = (t, shot) => {
    const sign = shot.view === "glass" && !eventAt(t) ? lonely(shot.t) : null;
    guests.moth.visible = Boolean(sign);
    if (sign) {
      other.set(Math.sin(sign.yaw), 0, Math.cos(sign.yaw));
      guests.moth.position.copy(sign.position).addScaledVector(other, 1.6);
      guests.moth.position.x += Math.sin(t * 3.1) * 1.3 * Math.abs(other.z) + Math.sin(t * 7) * 0.2;
      guests.moth.position.y += Math.sin(t * 4.3) * 0.7 - 0.6;
      guests.moth.lookAt(eye);                               // its back to the eye, so that the whole of its wings is seen
      guests.moth.rotateZ(Math.sin(t * 2.3) * 0.35);
      guests.moth.scale.setScalar(2.2);
      guests.wings.forEach((wing, n) => { wing.rotation.y = (n ? -1 : 1) * (0.1 + 0.5 * Math.abs(Math.sin(t * 21))); });
    }
    const calmShot = !eventAt(t) && ["beside", "low", "front", "wide"].includes(shot.view);
    const angle = wayAt(shot.t + 1).angle;
    guests.owl.visible = calmShot && shot.guest === "owl";
    const pylon = Math.ceil(angle / TAU * CABLE.pylons) / CABLE.pylons * TAU;
    onRing(pylon, CABLE.radius, CABLE.high + 1.7, guests.owl.position);
    guests.owl.rotation.y = Math.PI / 2 - pylon;
    guests.owlHead.rotation.y = Math.sin(t * 0.9) * 0.8;
    guests.owl.scale.setScalar(1.3);
    guests.ladder.visible = calmShot && shot.guest === "ladder";
    onRing(angle + 0.16, 54, groundAt(54), guests.ladder.position);       // on the inner side, never between the eye and the panther
    guests.ladder.rotation.set(0.24, Math.PI / 2 - angle - 0.16, 0, "YXZ");
    guests.frog.visible = calmShot && shot.guest === "frog";
    onRing(angle + 0.12, STREET + 5, 0, guests.frog.position);
    guests.frog.rotation.y = -angle;
    guests.frog.scale.set(1.6, 1.6 + 0.12 * beatAt(t), 1.6);
  };

  // the great figures step out of their signs and run beside it: one before it and one behind, in a tall picture two above it; all face the eye
  const figuresAt = (t, beat) => {
    const bite = events.find((event) => event.name === "bite");
    const first = bite ? bite.snap + 0.8 : 0;
    figures.group.visible = Boolean(bite && t >= first && t < bite.to);
    if (!figures.group.visible) return;
    const count = figures.figures.length, apart = (bite.to - first - 1) / (count - 1);
    const rightward = other.subVectors(look, eye).cross(camera.up).dot(forward) >= 0 ? 1 : -1;        // so that a bird flies the way the panther runs
    figures.figures.forEach((one, n) => {
      const start = first + Math.max(0, n - 1) * apart, age = t - start, {mesh, material, kind, size: span} = one;
      mesh.visible = age >= 0 && (n >= count - 2 || age < (n === 0 ? apart : apart * 2));
      if (!mesh.visible) return;
      material.uniforms.power.value = 0.95 + 0.25 * beat;
      material.uniforms.time.value = t;
      const out = smooth(0, 0.6, age);
      const along = isTall ? (n % 2 ? 2.8 : -2.8) : (n % 2 ? -13.5 : 13.5) - age * 0.5;
      const angle = wayAt(t).angle + along / STREET;
      let up = span * 0.5 + 0.4;
      if (isTall) up = n % 2 ? 20 : 11.5;
      if (kind === "bird") up += (isTall ? 0 : 3) + Math.sin(t * 3) * 1.2;
      if (kind === "dice" && !isTall) up += Math.abs(Math.sin(t * 4.5)) * 2.4;
      onRing(angle, STREET - 4.8, up, mesh.position);
      mesh.position.lerp(onRing(angle - 0.06, 52, up + 6, point), 1 - out);
      mesh.rotation.set(0, Math.atan2(eye.x - mesh.position.x, eye.z - mesh.position.z), 0, "YXZ");       // flat to the eye, never edge on
      if (kind === "wheel") mesh.rotation.z = -age * 6 * rightward;
      if (kind === "dice") mesh.rotation.z = -age * 2.6 * rightward;
      if (kind === "guitar") mesh.rotation.z = -0.35 + Math.sin(t * 7.9) * 0.22;
      mesh.scale.setScalar((0.65 + 0.35 * out) * (isTall ? 0.82 : 1.08));
      mesh.scale.x *= rightward;
      if (kind === "bird") mesh.scale.y *= 0.5 + 0.6 * Math.abs(Math.sin(t * 8));
      if (kind === "waves") mesh.scale.y *= 1 + 0.35 * Math.sin(t * 6);
    });
  };

  const cloudAt = (t, now, beat) => {
    const event = eventAt(t);
    const on = event?.name === "higher";
    ridge.group.visible = on;
    if (!on) return 0;
    const long = event.to - event.from, k = (t - event.from) / long;
    const caught = smooth(0.74, 0.8, k);
    const strike = Math.max(beat * smooth(0.15, 0.3, k), now.snare);
    for (const {sprite, inner} of ridge.puffs) {
      const glow = inner * (0.05 + 0.06 * beat + strike * 0.14 + caught * (0.16 + 0.14 * beat));       // it smoulders from inside before the catch
      sprite.material.color.setRGB(0.02 + 0.55 * glow, 0.025 + 0.5 * glow, 0.08 + 1.3 * glow);
      sprite.material.opacity = sprite.renderOrder === 4 ? 0.14 : 0.85;
    }
    ridge.bolts.forEach((bolt, n) => { bolt.visible = k > 0.1 && Math.sin((Math.floor(t * 14) + n * 5.3) * 12.9898) > 0.8 - caught * 0.5; });
    ridge.caughtBolts.forEach((bolt, n) => { bolt.visible = k > 0.715 && k < 0.82 && (k > 0.75 || n === 0) && Math.sin((Math.floor(t * 20) + n * 3.1) * 12.9898) > -0.6; });
    // the claws strike sparks from the iron where it leaves a pylon and where it lands
    const hits = LEAPS.flatMap(([from, to], n) => [...(n ? [[from + (to - from) * 0.24, ridge.tops[n - 1]]] : []), [to, ridge.tops[n]]]);
    const hit = hits.findLast(([when]) => k >= when);
    ridge.spark(hit ? hit[1] : ridge.tops[0], hit ? (k - hit[0]) * long : -1);
    ridge.ghost.root.visible = k > 0.77;
    ridge.ghost.pose({cycle: t * 1.25, run: 1, stride: 1, open: 0.8, headUp: 0.2, time: t});
    ridge.ghost.shine({colour: ICE, share: 0.9, power: (1.5 + 0.4 * beat) * smooth(0.77, 0.81, k), bare: true, time: t, lamp: 0});
    ridge.light.intensity = 700 * (strike * 0.4 + caught);
    return strike * 0.25 + caught * 0.15;
  };

  // the claw: in `paw` it only lifts and hangs; in `claw` it comes down on the wire on every second beat, a tick, and one blue ring runs off
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 48), new THREE.MeshBasicMaterial({color: new THREE.Color(0.4, 1.3, 3.2)}));
  scene.add(ring);
  const clawAt = (t) => {
    const view = dropAt(t)?.view;
    const on = view === "paw" || view === "claw";
    claw.group.visible = on;
    ring.visible = false;
    if (!on) return;
    let n = beatIndex(t);
    n -= n % 2;
    const from = pulse[n].t, long = (pulse[n + 2]?.t ?? from + 0.8) - from, u = clamp((t - from) / long);
    const lift = view === "paw" ? 1.6 + 0.5 * Math.sin(t * 1.7) : u < 0.55 ? 1.7 * smooth(0.06, 0.55, u) : 1.7 * (1 - smooth(0.82, 1, u));
    const angle = clawAngle(t);
    onRing(angle, CABLE.radius, cable.sag(angle) + 0.1 + lift, claw.group.position);
    claw.group.rotation.y = -angle + Math.PI / 2;            // its leg goes off ahead along the wire, away from the eye
    claw.shine(Math.exp(-(t - from) * 5), t);
    if (view !== "claw") return;
    const run = angle + (t - from) * 7.5 / CABLE.radius;
    onRing(run, CABLE.radius, cable.sag(run), ring.position);
    ring.rotation.y = -run;
    ring.scale.setScalar(0.55 + (t - from) * 0.7);
    ring.visible = t - from < long * 0.95;
  };

  const flash = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 10), new THREE.MeshBasicMaterial({color: 0xcfe0ff, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, blending: THREE.AdditiveBlending}));
  flash.renderOrder = 20;
  scene.add(flash);
  const tint = new THREE.Color(), heavenly = new THREE.Color(0x6f86d8);

  const draw = (t, now) => {
    const beat = beatAt(t), event = eventAt(t), which = blockAt(t), shot = shotAt(t);
    const name = placeAt(t), here = city.places[name];
    for (const one of Object.values(city.places)) one.group.visible = one === here;
    const stands = posePanther(t, now, beat);
    lightSigns(here, t, beat, event ? null : shot.view);
    const angle = sparkAngle(t);
    const bitten = event?.name === "bite" && t >= event.snap && t < event.snap + 1.6;       // it has the spark between its teeth
    const home = t >= rests + 0.8;                            // at the end the spark is gone and the wire only glows
    const drop = inDrop(t);
    cable.show(t, angle, song.wave[clamp(Math.round(t * song.fps), 0, song.frames - 1)], home ? 0 : drop ? 0.05 : clamp(0.25 + beat + now.kick * 0.5),
      home || drop ? 0x10254a : 0x4a9cff, !bitten && !home && !drop);
    // its frames stand only where it lies, at the start and at the end
    frames.forEach((frame, n) => { frame.visible = n === 0 ? t < wakes + 6 || (frames.length === 1 && t >= rests) : t >= rests; });
    guests.name.visible = frames[0].visible;
    cable.group.visible = event?.name !== "higher";          // or a pylon of the street stands in the lens of the climb
    pipes.group.visible = event?.name !== "higher";
    pipes.show((share) => song.bandAt(t, share) ** 1.2, (which >= 0 ? 0.42 + 0.22 * beat : 0.22) * here.style.gain, here.style.tints);
    const lit = cloudAt(t, now, beat);
    clawAt(t);

    const burst = event?.name === "burst" ? event : null;
    banners.group.visible = Boolean(burst);
    if (burst) {
      banners.uniforms.time.value = t;
      banners.uniforms.grow.value = smooth(burst.from + 2.2, burst.from + 4.4, t);
      banners.uniforms.power.value = smooth(burst.from + 2.2, burst.from + 3.4, t) * (0.72 + 0.35 * beat) * (1 - smooth(burst.to - 0.8, burst.to, t));
    }

    fov = 46;
    place(t, shot);
    guestsAt(t, shot);
    eye.y = Math.max(eye.y, groundAt(Math.hypot(eye.x, eye.z)) + 0.8);
    const bite = events.find((one) => one.name === "bite");
    const snapAge = bite ? t - bite.snap : -1;
    const shake = shot.view === "aerial" ? 0 : (snapAge >= 0 ? 1.1 * Math.exp(-snapAge * 2.5) : 0) + (burst ? 0.12 * beat : 0) + 0.07 * now.kick * (which >= 0 ? 1 : 0);
    eye.x += Math.sin(t * 43) * shake * 0.4;
    eye.y += Math.sin(t * 57) * shake * 0.3;
    cable.near(eye);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov = fov - (which >= 0 ? beat * 1.3 : 0);
    camera.updateMatrixWorld();
    figuresAt(t, beat);

    const halfHigh = Math.tan(THREE.MathUtils.degToRad(isTall ? Math.min(95, camera.fov * 1.5) : camera.fov) / 2);
    shards.mesh.visible = Boolean(burst);
    shards.lens.visible = Boolean(burst && t > burst.from + 0.5);
    if (burst) shards.show(t, crackAt, camera, halfHigh, wideness);
    blasts.show(burst ? t : -1, crackAt);
    pool.show(at, burst && t > burst.from + 3 ? smooth(burst.from + 3, burst.from + 3.8, t) * (0.8 + 0.4 * beat) : 0);
    splashes.show(t, event?.name === "higher" || !panther.root.visible ? [] : panther.feet(), wayAt(t).run, forward);
    through.show(!event && shot.view === "through", here.style.tints);
    trail.show(!event && shot.view === "aerial" ? (back) => onRing(wayAt(t - back).angle, STREET, 5, point) : null);

    const mist = here.style.mist ?? 1;                       // where the air is thick with a pale colour, less of it, so that black stays deep
    stage.bloom.strength = burst || (snapAge >= 0 && event?.name === "bite") || mist < 1 || name === "wheels" ? GLOW_CLEAR : GLOW;
    rain.visible = shot.view !== "aerial";
    sky.dome.position.copy(eye);
    sky.uniforms.time.value = t;
    sky.uniforms.flash.value = lit + (snapAge >= 0 && snapAge < 1.5 ? 0.3 * Math.exp(-snapAge * 3) : 0);
    // the place throws its colour up into the sky and down on the iron
    tint.set(here.style.sky).multiplyScalar((which >= 0 ? 0.9 + 0.35 * beat : drop || t < wakes ? 0.3 : 0.6) * (name === "wheels" ? 0.5 : 1));
    if (burst) tint.multiplyScalar(0.55);
    tint.multiplyScalar(mist);
    heaven.intensity = 1.1 * mist;
    sky.uniforms.tint.value.copy(tint);
    heaven.color.copy(heavenly).lerp(tint.set(here.style.tints[0]), (which >= 0 ? 0.3 : 0.15) * (name === "wheels" ? 0.4 : 1));
    rainUniforms.time.value = t;
    rainUniforms.middle.value.copy(eye);
    rainUniforms.amount.value = 0.55 + 0.45 * now.intensity;
    flash.position.copy(eye);
    flash.material.opacity = snapAge >= 0 ? 0.4 * Math.exp(-snapAge * 7) : 0;
    stage.render(t, now.kick * 0.12 * (which >= 0 ? 1 : 0) + (snapAge >= 0 ? Math.exp(-snapAge * 3) : 0));
    return stands;
  };

  // ---------- for the checks: how near the eye comes to what is solid, and how fast a paw that is down moves over the ground ----------
  const box = new THREE.Box3(new THREE.Vector3(-5.5, 0, -1.5), new THREE.Vector3(6.8, 7.5, 1.5));
  const probe = new THREE.Vector3(), turned = new THREE.Matrix4();
  const check = (t) => {
    draw(t, song.at(t));
    const found = [];
    const radius = Math.hypot(camera.position.x, camera.position.z), height = camera.position.y;
    const angle = Math.atan2(camera.position.z, camera.position.x);
    if (cable.group.visible) {
      const pylon = Math.round(angle / TAU * CABLE.pylons) / CABLE.pylons * TAU;
      if (height < CABLE.high + 2) found.push(["pylon", camera.position.distanceTo(onRing(pylon, CABLE.radius, height, probe)) - 0.3]);
      found.push(["wire", Math.hypot(radius - CABLE.radius, height - cable.sag(angle)) - 0.1]);
    }
    if (panther.root.visible) {
      probe.copy(camera.position).applyMatrix4(turned.copy(panther.root.matrixWorld).invert());
      found.push(["panther", box.distanceToPoint(probe)]);
    }
    for (const sign of city.places[placeAt(t)].signs) {
      probe.subVectors(camera.position, sign.position);
      const flatOn = Math.abs(probe.x * Math.sin(sign.yaw) + probe.z * Math.cos(sign.yaw)), aside = Math.abs(probe.x * Math.cos(sign.yaw) - probe.z * Math.sin(sign.yaw));
      if (aside < sign.size * 0.6 && Math.abs(probe.y) < sign.size * 0.6) found.push(["sign", flatOn]);
    }
    const nearest_ = found.reduce((best, one) => (one[1] < best[1] ? one : best), ["nothing", 99]);
    // a paw that is down should stand still on the ground
    const before = panther.feet();
    draw(t + 1 / 120, song.at(t + 1 / 120));
    const after = panther.feet();
    const slides = before.map((foot, n) => (foot.down > 0.1 && foot.down < 0.85 && after[n].down > foot.down
      ? Math.hypot(after[n].at.x - foot.at.x, after[n].at.z - foot.at.z) * 120 : null)).filter((value) => value !== null);
    const w = wayAt(t);
    return {nearest: nearest_[0], distance: nearest_[1], view: shotAt(t).view, slide: w.run > 0.95 && !eventAt(t) && !["under", "jump"].includes(shotAt(t).view) ? slides : []};
  };

  const plan = {events: events.map((event) => ({name: event.name, from: Number(event.from.toFixed(2)), to: Number(event.to.toFixed(2))})), wakes, rests,
    blocks: blocks.map((block, n) => [Number(block.from.toFixed(1)), Number(block.to.toFixed(1)), placeNames[n]]), drops: quietest.map((part) => [part.from, part.to]),
    shots: shots.map((shot) => [Number(shot.t.toFixed(2)), shot.view, shot.guest])};
  return {draw, plan, check};
}
