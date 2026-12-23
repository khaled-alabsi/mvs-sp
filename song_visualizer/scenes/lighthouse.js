// The last lighthouse against a sea of black iron liquid. Magnets under it travel, meet and join; each draws up a thick glossy swelling with
// many close needles that melt back into one skin on the next beat. The lamp's beam turns once a bar and beats the liquid down where it hits.
// In the loud parts the sea is a storm: black hills, waves that climb the tower, rain, stones that break off, a herd that breaks on the rock,
// hands that grip the tower, blades that shoot up. In the loudest parts come three events: the sea opens as a whirl with a drowned town on its
// wall (`throat`), a wave as high as a mountain stands behind the tower (`wall`), and at the last wall the sea closes over the tower, bursts
// with light and breaks into rain (`swallow`). At the end the water is clear in a blue morning.
//
// Every picture is a function of the time alone, so any second can be drawn by itself.
import * as THREE from "three";
import {buildBeams, buildFlying, buildGlass, buildLightning, buildRain, buildStone} from "../kit/lighthouse-beam.js";
import {buildShell, buildSurge, buildWave, SPHERE, WAVE} from "../kit/lighthouse-events.js";
import {buildBlades, buildCurious, buildEqualizer, buildHands, buildHorses, buildOil, buildRacers, buildStairs, buildTown, buildWhirlTown, GRIPS} from "../kit/lighthouse-forms.js";
import {BANDS, buildShared, SKY} from "../kit/lighthouse-glsl.js";
import {buildSea, EYE, MAGNETS, PATTERNS, throatHeight} from "../kit/lighthouse-sea.js";
import {buildTower, LAMP_HIGH} from "../kit/lighthouse-tower.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const SHOT_BEATS = 8;
const EVENT_SHARE = 0.9;
const EVENT_LEAST_S = 8;
const LOUD_LEVEL = 0.55;
const SPOT_AWAY = 32;                 // where the tilted beam touches the liquid

const MOODS = {
  aurora: {zenith: 0x030a22, horizon: 0x10405e, glow: 0x158a90, key: 0x9ccaff, other: 0x2fffa0, fog: 0x0a2436, moonColour: 0xcfe4ff, auroraColour: 0x18ff8c,
           aurora: 1.1, cloud: 0, stars: 1, moon: 0.8, dawn: 0, thick: 0.0022},
  violet: {zenith: 0x0e0628, horizon: 0x4a2878, glow: 0x9a50e0, key: 0xd4bcff, other: 0x38d0f0, fog: 0x251642, moonColour: 0xd8c8ff, auroraColour: 0x8040ff,
           aurora: 0, cloud: 1, stars: 0.35, moon: 0.35, dawn: 0, thick: 0.0028},
  white: {zenith: 0x142434, horizon: 0x8ea2b0, glow: 0x9ab4c4, key: 0xecf4ff, other: 0xffc890, fog: 0x4c6068, moonColour: 0xffffff, auroraColour: 0xffffff,
          aurora: 0, cloud: 0.55, stars: 0, moon: 0.8, dawn: 0, thick: 0.0062},
  red: {zenith: 0x0a0618, horizon: 0x441028, glow: 0xc03828, key: 0xffb0a0, other: 0x3c8cff, fog: 0x2c0e1c, moonColour: 0xff4a28, auroraColour: 0xff3060,
        aurora: 0, cloud: 0.6, stars: 0.6, moon: 1, dawn: 0, thick: 0.0028},
  steel: {zenith: 0x0f1e2c, horizon: 0x547286, glow: 0x7ca0b0, key: 0xdcecfc, other: 0x30e8c0, fog: 0x283c4a, moonColour: 0xe0f0ff, auroraColour: 0x40e0c0,
          aurora: 0, cloud: 1, stars: 0, moon: 0.4, dawn: 0, thick: 0.0036},
  teal: {zenith: 0x031418, horizon: 0x14606a, glow: 0x30c0b0, key: 0xbff4ff, other: 0xb060ff, fog: 0x0c2e36, moonColour: 0xd0fff4, auroraColour: 0x20ffc0,
         aurora: 0.9, cloud: 0.7, stars: 0.6, moon: 0.7, dawn: 0, thick: 0.0022},
  storm: {zenith: 0x120a22, horizon: 0x5a3c60, glow: 0xe08050, key: 0xffd0a0, other: 0x5070e0, fog: 0x2a1c30, moonColour: 0xffb080, auroraColour: 0xff6040,
          aurora: 0, cloud: 1, stars: 0, moon: 0.5, dawn: 0, thick: 0.0024},
  dawn: {zenith: 0x0c3c8c, horizon: 0x6aaade, glow: 0xc87850, key: 0xffca90, other: 0x4a90ff, fog: 0x5c90b8, moonColour: 0xffffff, auroraColour: 0xffffff,
         aurora: 0, cloud: 0.3, stars: 0, moon: 0, dawn: 1, thick: 0.0009},
  // The sky behind the great wave: bright, so the wave stands black against it
  blaze: {zenith: 0x1c2a50, horizon: 0x7894ac, glow: 0xbcd0e4, key: 0xd8e4ff, other: 0x50c8c0, fog: 0x2e4256, moonColour: 0xffffff, auroraColour: 0xffffff,
          aurora: 0, cloud: 0.9, stars: 0, moon: 0.3, dawn: 0, thick: 0.0012},
};
const MOOD_ORDER = ["aurora", "teal", "violet", "white", "red", "steel", "violet", "violet", "storm", "steel", "white", "aurora", "red", "steel", "violet", "white", "steel", "violet"];
const COLOURS = ["zenith", "horizon", "glow", "key", "other", "fog", "moonColour", "auroraColour"];
const AMOUNTS = ["aurora", "cloud", "stars", "moon", "dawn", "thick"];
const uniformName = (name) => "u" + name[0].toUpperCase() + name.slice(1);

const INTRO_VIEWS = ["wide", "low", "town", "ring", "lamp", "top", "town", "oil", "top", "wide"];
const CALM_VIEWS = ["wide", "low", "near", "ring", "oil", "top", "rise", "beam"];          // every third calm shot is `iron` besides
// The loud parts, in this order, round and round. Only every third shows the tower whole and upright in the middle (grip, herd, shoot, iron)
const LOUD_VIEWS = ["gorge", "wallrun", "grip", "gallery", "edge", "herd", "half", "gorge", "shoot", "wallrun", "edge", "iron", "gallery", "half", "top"];
// What the liquid makes in a view; a view with several takes the next each time it comes
const GUESTS_OF = {herd: ["horses"], grip: ["hands"], shoot: ["blades"], gallery: ["horses", "blades"], edge: ["horses", "none"], half: ["stairs", "none"]};
const WHIP_S = 0.22;                  // how long the lens takes to swing into every other loud view
const TOP_PATTERNS = ["star", "honey", "whirl", "bars"];          // each view from above takes the next

function buildSkyDome(shared) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(850, 48, 32), new THREE.ShaderMaterial({
    uniforms: {...shared}, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vSpot; void main() { vec4 spot = modelMatrix * vec4(position, 1.0); vSpot = spot.xyz; gl_Position = projectionMatrix * viewMatrix * spot; }",
    fragmentShader: `${SKY}
      varying vec3 vSpot;
      void main() { gl_FragColor = vec4(skyColour(normalize(vSpot - cameraPosition)), 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

// A soft round glow round the lamp
function buildHalo() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = canvas.getContext("2d");
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, strength] of [[0, 1], [0.12, 0.6], [0.35, 0.16], [1, 0]]) fade.addColorStop(at, `rgba(255, 190, 110, ${strength})`);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);

  return new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
}

// The upper half of the sky as one flat picture, round by height, which the liquid reads its mirror from. Height goes by its root, so the
// horizon, which the sea mirrors most, is finest
function buildSkyMap(renderer, shared) {
  const target = new THREE.WebGLRenderTarget(1536, 384, {type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping});
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {...shared, uSkyMap: {value: null}}, defines: {SKY_MAP: 1}, depthTest: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `${SKY}
      varying vec2 vUv;
      void main() {
        float turn = (vUv.x - 0.5) * 6.2831853;
        float up = vUv.y * vUv.y;
        float flat_ = sqrt(max(1.0 - up * up, 0.0));
        gl_FragColor = vec4(skyColour(vec3(cos(turn) * flat_, up, sin(turn) * flat_)), 1.0);
      }`,
  }));
  quad.frustumCulled = false;
  const flatCamera = new THREE.Camera();
  shared.uSkyMap.value = target.texture;

  return () => {
    renderer.setRenderTarget(target);
    renderer.render(quad, flatCamera);
    renderer.setRenderTarget(null);
  };
}

export function buildLighthouse({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 50, glow: 0.5, glowRadius: 0.55, glowFrom: 0.82, tallWider: 1.45, contrast: 0.3});
  const {scene, camera, isTall} = stage;
  camera.far = 1800;

  // 0. The beat
  const pulseList = song.buildPulse();
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.47;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const beatPower = (t) => { const beat = beatAt(t); return beat.power * Math.exp(-beat.age * 6); };

  // 1. The events: the last long loudest part closes the sea over the tower, the longest before it is shared by the whirl and the wave
  let share = EVENT_SHARE;
  const findSpans = () => song.findExtremeSpans(share).filter(({from, to}) => to - from >= EVENT_LEAST_S);
  let spanList = findSpans();
  while (spanList.length < 2 && share > 0.5) { share -= 0.05; spanList = findSpans(); }
  const lastSpan = spanList.at(-1);
  const first = spanList.slice(0, -1).sort((one, two) => (two.to - two.from) - (one.to - one.from))[0] ?? lastSpan;
  const order = random() < 0.5 ? ["throat", "wall"] : ["wall", "throat"];
  const isSplit = first.to - first.from >= EVENT_LEAST_S * 2;
  const cutAt = isSplit ? findBeat((first.from + first.to) / 2) : first.to;
  const eventList = [{name: order[0], from: findBeat(first.from), to: Math.min(cutAt, findBeat(first.from) + 14)}];
  if (isSplit) eventList.push({name: order[1], from: cutAt, to: Math.min(first.to, cutAt + 14)});
  const swallowFrom = findBeat(lastSpan.from);
  eventList.push({name: "swallow", from: swallowFrom, to: Math.min(findBeat(lastSpan.to), swallowFrom + 12)});
  const swallow = eventList.at(-1);
  const endFrom = swallow.to;
  const eventAt = (t) => eventList.find((item) => t >= item.from && t < item.to);

  // The moments inside the swallowing: the sea closed, the lamp bursts, the sphere rises, it shatters
  const long = swallow.to - swallow.from;
  const closed = swallow.from + long * 0.27;
  const burst = findBeat(closed + 0.5) > closed + 0.2 ? findBeat(closed + 0.5) : closed + 0.47;
  const ball = swallow.from + long * 0.52;
  const shatter = swallow.from + long * 0.75;
  const wall = eventList.find((item) => item.name === "wall");
  const cut = wall ? findBeat(wall.from + (wall.to - wall.from) * 0.66) : -1;

  // 2. The parts of the song, their light, their storm and their scars
  const partList = song.parts.map((part, place) => ({from: part.t, to: song.parts[place + 1]?.t ?? song.seconds, level: part.level,
                                                     mood: part.t >= endFrom - 0.3 ? "dawn" : MOOD_ORDER[place % MOOD_ORDER.length]}));
  const partAt = (t) => partList.findLast((part) => part.from <= t) ?? partList[0];
  const loudList = partList.filter((part) => part.level > LOUD_LEVEL && part.from < swallow.from && part.from > 30);
  const scarAt = (t) => loudList.reduce((sum, part) => sum + smooth(part.to - 1, part.to + 1, t), 0) / Math.max(1, loudList.length);
  const stormAt = (t) => loudList.reduce((most, part) => Math.max(most, smooth(part.from - 0.4, part.from + 0.7, t) * smooth(part.to + 0.9, part.to - 0.3, t)), 0);

  // 3. The views: a new one every eight beats
  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  for (const event of eventList) startList.push(event.to);
  startList.push(endFrom, findBeat(endFrom + (song.seconds - endFrom) * 0.55), ...partList.filter((part) => Math.abs(part.level - partAt(part.from - 1).level) > 0.2).map((part) => findBeat(part.from)));
  startList.sort((one, two) => one - two);
  const shotList = [];
  const shuffle = (list) => list.map((name) => [random(), name]).sort().map(([, name]) => name);
  let viewBag = [];
  let [introCount, calmCount, loudCount, topCount] = [0, 0, 0, 0];
  let isSecondLamp = false;
  for (const t of startList) {
    if (eventList.some((event) => t >= event.from - 1.2 && t < event.to - 0.05)) continue;
    if (shotList.length && t - shotList.at(-1).t < 1.4) continue;
    const part = partAt(t + 0.1);
    let name;
    if (t >= endFrom - 0.05) name = shotList.some((shot) => shot.name === "morning") ? "last" : "morning";
    else if (part.from < 36 && part.level < 0.3) name = INTRO_VIEWS[introCount++ % INTRO_VIEWS.length];
    else if (part.level > LOUD_LEVEL) name = LOUD_VIEWS[loudCount++ % LOUD_VIEWS.length];
    else if (loudCount > 2 && !isSecondLamp) { name = "under"; isSecondLamp = true; }
    else if (calmCount++ % 3 === 1) name = "iron";
    else {
      if (!viewBag.length) viewBag = shuffle(CALM_VIEWS);
      if (viewBag[0] === shotList.at(-1)?.name) viewBag.push(viewBag.shift());
      name = viewBag.shift();
    }
    const pattern = name === "top" ? TOP_PATTERNS[topCount++ % TOP_PATTERNS.length] : "none";
    const guestList = GUESTS_OF[name] ?? ["none"];
    const guest = guestList[shotList.filter((shot) => shot.name === name).length % guestList.length];
    const isWhipped = part.level > LOUD_LEVEL && t < endFrom - 0.05 && loudCount % 2 === 0;
    shotList.push({t, name, guest, pattern, isWhipped, side: random() < 0.5 ? -1 : 1, turn: (random() - 0.5) * 1.5});
  }

  // 4. The world
  const shared = buildShared();
  const sky = buildSkyDome(shared);
  const drawSkyMap = buildSkyMap(renderer, shared);
  const sea = buildSea(shared);
  const tower = buildTower(shared, random);
  const beams = buildBeams(shared, random);
  const stormHits = song.pickHits(song.snares, 1.9, 0.25).filter(({t}) => ["violet", "storm"].includes(partAt(t).mood) || stormAt(t) > 0.5 ||
                                                                    (wall && t > wall.from && t < wall.to) || (t > swallow.from && t < swallow.to));
  // The whirl's first second: bolts that run down into it on the side the lens looks at
  const throatEvent = eventList.find((item) => item.name === "throat");
  const whirlHits = throatEvent ? [0.02, 0.2, 0.43, 0.7, 0.95].map((late, number) => (
    {t: throatEvent.from + late, turn: {turn: -1.9 + (number % 3 - 1) * 0.75, away: 62 + number * 16, floor: -60}})) : [];
  const lightning = buildLightning(random, [...stormHits, ...whirlHits]);
  const rain = buildRain(shared, random);
  const glass = buildGlass();
  const equalizer = buildEqualizer(shared, random);
  const curious = buildCurious(shared, random);
  const guests = {hands: buildHands(shared, random), horses: buildHorses(shared, random), blades: buildBlades(shared, random), stairs: buildStairs(shared)};
  const town = buildTown(shared, random);
  const whirlTown = buildWhirlTown(shared, random);
  const racers = buildRacers(shared, random);
  const wave = buildWave(shared);
  const surge = buildSurge(shared);
  const shell = buildShell(shared);
  const halo = buildHalo();
  scene.add(halo, sky, sea, tower.group, beams.group, lightning.group, rain, glass, equalizer.mesh, curious.mesh, town.group, whirlTown.group, wave.group, surge.mesh, shell.mesh, racers.mesh);
  for (const guest of Object.values(guests)) scene.add(guest.group ?? guest.mesh);

  // The magnets under the sea: the first two stand where the view looks, the others travel round the rock
  const magnetList = Array.from({length: MAGNETS}, () => ({away: 19 + random() * 32, phase: random() * Math.PI * 2, speed: (0.07 + random() * 0.13) * (random() < 0.5 ? -1 : 1),
                                                          wide: 3.4 + random() * 3.4, band: random()}));

  // 5. What flies: sparks where the beam strikes, spray at the rock, foam off the great wave, stones, the broken sphere
  const turnAt = (t) => {
    const beat = beatAt(t);
    const whip = stormAt(t);
    return (Math.max(0, beat.number) + mix(beat.share, smooth(0.12, 0.7, beat.share), whip)) / 4 * Math.PI * 2;
  };
  const dropList = [];
  const hissList = [];
  const foamList = [];
  const stoneList = [];
  const addDrop = (list, t, x, y, z, vx, vy, vz, size, life) => list.push({t, x, y, z, vx, vy, vz, size, life});
  for (const {t, s} of pulseList) {
    if (t >= endFrom - 0.5 || eventAt(t)) continue;
    const turn = turnAt(t);
    for (const away of [SPOT_AWAY - 9, SPOT_AWAY, SPOT_AWAY + 10]) {
      hissList.push({t, x: Math.cos(turn) * away, y: 1, z: Math.sin(turn) * away, colour: "#ffc27a", count: Math.round(8 + 14 * s), speed: 7, life: 0.7, size: 0.2, lift: 1.6});
    }
    if (stormAt(t) < 0.5) continue;
    for (let number = 0; number < Math.round(26 * s); number += 1) {
      const round = random() * Math.PI * 2;
      addDrop(foamList, t + random() * 0.1, Math.cos(round) * 13, 0.3, Math.sin(round) * 13, Math.cos(round) * (random() * 5 - 1), 7 + random() * 15 * s, Math.sin(round) * (random() * 5 - 1), 0.04 + random() * 0.13, 1.6);
    }
    if (s < 0.45) continue;
    const side = random() * Math.PI * 2;
    const high = 12 + random() * 17;
    for (let number = 0; number < 7; number += 1) {
      const round = side + (random() - 0.5) * 0.6;
      const speed = 3 + random() * 9;
      addDrop(stoneList, t + random() * 0.15, Math.cos(round) * 3.4, high + random() * 2, Math.sin(round) * 3.4, Math.cos(round) * speed, random() * 6, Math.sin(round) * speed, 0.22 + random() ** 2 * 0.8, 2.4);
    }
  }
  // Stones break out of the wall under the fingers that grip it
  shotList.forEach((shot, index) => {
    if (shot.name !== "grip") return;
    const end = shotList[index + 1]?.t ?? shot.t + 3.7;
    for (let t = shot.t + 0.75; t < end - 0.3; t += 0.45) {
      for (const grip of GRIPS.slice(0, 2)) {
        for (let number = 0; number < 9; number += 1) {
          const turn = shot.turn * 0.6 + grip.round + grip.way * (0.5 + random() * 1.2);
          const speed = 2 + random() * 7;
          addDrop(stoneList, t + random() * 0.3, Math.sin(turn) * 4.2, grip.high - 3 - random() * 2, Math.cos(turn) * 4.2, Math.sin(turn) * speed, random() * 5, Math.cos(turn) * speed, 0.3 + random() ** 2 * 0.75, 2);
        }
      }
    }
  });
  if (wall) {
    // Spray that the wind tears off the crest while it stands
    for (let number = 0; number < 900; number += 1) {
      const t = wall.from + 1.5 + random() * (cut - wall.from - 1.2);
      const rise = smooth(wall.from, wall.from + 3.7, t) ** 0.8;
      addDrop(foamList, t, (random() * 2 - 1) * 130, WAVE.high * rise * (0.86 + random() * 0.14), WAVE.back + 26 + random() * 12,
              (random() - 0.5) * 16, 4 + random() * 14, -6 - random() * 20, 0.25 + random() ** 3 * 1.1, 2.2);
    }
    for (let number = 0; number < 1300; number += 1) {
      const t = cut + 0.1 + random() ** 1.3 * 2.6;
      const half = random() < 0.5 ? -1 : 1;
      const split = clamp((t - cut - 0.25) / 2.6);
      addDrop(foamList, t, half * (6 + split * 20 + random() * 30), 5 + random() * WAVE.high * 0.6, WAVE.back + split * split * 190 + 20 + random() * 14,
              half * (2 + random() * 16), random() * 20, random() * 34 - 6, 0.08 + random() ** 3 * 0.55, 2);
    }
  }
  for (let number = 0; number < 2600; number += 1) {
    const up = random() * 1.8 - 0.8;
    const round = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - up * up);
    const [x, y, z] = [Math.cos(round) * flat, up, Math.sin(round) * flat];
    const speed = 8 + random() * 26;
    addDrop(dropList, shatter + random() ** 2 * 1.6, x * SPHERE.liftRadius, SPHERE.lift + y * SPHERE.liftRadius, z * SPHERE.liftRadius, x * speed, y * speed * 0.7, z * speed, 0.06 + random() ** 4 * 0.45, 3.6);
  }
  // Rain that comes back down on the last calm water
  for (let number = 0; number < 900; number += 1) {
    const t = shatter + 1 + random() ** 1.3 * (endFrom + 1.6 - shatter);
    addDrop(dropList, t, random() * 130 - 65, 32 + random() * 25, random() * 130 - 40, 0, -30, 0, 0.018 + random() * 0.018, 1.3);
  }
  const drops = buildFlying(dropList, buildOil(shared), {fall: 14, shape: new THREE.IcosahedronGeometry(1, 1), most: 2400});
  const foam = buildFlying(foamList, new THREE.MeshBasicMaterial({color: 0xb9d0dc, transparent: true, opacity: 0.6, depthWrite: false}), {fall: 14, shape: new THREE.IcosahedronGeometry(1, 0), most: 1800});
  const stones = buildFlying(stoneList, buildStone(shared), {fall: 16, shape: new THREE.IcosahedronGeometry(1, 0), most: 500, isRound: true});
  const hiss = buildSparks(hissList, random, {drag: 1.5, fall: 10});
  scene.add(drops, foam, stones, hiss);

  // 6. The camera
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const stretch = isTall ? 1.12 : 1;
  const round = (turn, away, high) => eye.set(Math.sin(turn) * away, high, Math.cos(turn) * away);
  // A place on the sea `ahead` of the lens toward the rock and `aside` of that way
  const before = (ahead, aside) => {
    const away = Math.max(1e-3, Math.hypot(eye.x, eye.z));
    const [x, z] = [eye.x / away, eye.z / away];
    return [eye.x - x * ahead + z * aside, eye.z - z * ahead - x * aside];
  };
  // Each gives the lens; `focus` is where the net of the sea is finest and the two great swellings stand, `iron` how high they rise there
  const VIEWS = {
    wide: (s, shot) => { round(shot.turn + s * 0.035 * shot.side, (92 - s * 2) * stretch, 11 + s * 0.8); look.set(0, 17, 0); return {fov: 46, focus: before(44, 12 * shot.side)}; },
    near: (s, shot) => { round(shot.turn * 2 + s * 0.08 * shot.side, (60 - s * 1.5) * stretch, 7.5 + s); look.set(0, 18, 0); return {fov: 54, focus: before(22, 8 * shot.side), iron: 1.2}; },
    low: (s, shot) => { round(shot.turn + s * 0.03 * shot.side, (56 - s * 1.8) * stretch, 5.6); look.set(0, 14.5, 0); return {fov: 58, focus: before(20, 10 * shot.side), iron: 1.1}; },
    // The liquid at the height of its surface, filling the picture, the tower behind it
    iron: (s, shot) => {
      round(shot.turn * 2 + s * 0.035 * shot.side, (44 - s * 1.1) * stretch, 10.2 + s * 0.25);
      look.set(0, 13, 0);
      return {fov: 60, focus: before(14, 5.2 * shot.side), iron: 1.7, size: 1.3, isClose: true};
    },
    // Very close over the liquid, its oil colours large before the lens
    oil: (s, shot) => { round(shot.turn * 2 - s * 0.03 * shot.side, (37 - s * 0.9) * stretch, 6.4); look.set(0, 15, 0); return {fov: 56, focus: before(11, 3 * shot.side), iron: 1.1, size: 1.2, isClose: true}; },
    ring: (s, shot) => { round(shot.turn * 2 + s * 0.14 * shot.side, 50 * stretch, 17 - s * 0.9); look.set(0, 13, 0); return {fov: 55, focus: before(18, 8 * shot.side), iron: 1.2}; },
    town: (s, shot) => { round(shot.turn, (58 - s * 2) * stretch, 36 - s * 1.5); look.set(0, 11, 0); return {fov: 54, focus: before(30, 0)}; },
    top: (s, shot) => { round(shot.turn + s * 0.09 * shot.side, 30 * stretch, (112 - s * 4) * stretch); look.set(0, 0, 0); return {fov: 52, focus: [0, 0], size: 3}; },
    rise: (s, shot) => { round(shot.turn * 2 + s * 0.1 * shot.side, 30 * stretch, 5.8 + s * 0.3); look.set(0, 20.5, 0); return {fov: 62, focus: before(12, 6 * shot.side)}; },
    beam: (s, shot) => {
      const turn = turnAt(shot.t) + s * 0.25;
      eye.set(-Math.cos(turn) * 16, 46 - s * 0.6, -Math.sin(turn) * 16);
      look.set(Math.cos(turn) * 26, 10, Math.sin(turn) * 26);
      return {fov: 58, focus: [Math.cos(turn) * 30, Math.sin(turn) * 30], iron: 1.2};
    },
    // Low between two black hills that stand higher than the lens and open onto the tower
    gorge: (s, shot) => {
      round(shot.turn * 2 + s * 0.05 * shot.side, (52 - s * 2.6) * stretch, 5.6 + Math.sin(s * 2.1) * 0.5);
      look.set(0, 17, 0);
      const way = Math.atan2(-eye.z, -eye.x);
      const roll = Math.sin(s * 1.9);
      const humps = [[...before(18, 12 + roll), way + 0.12, 12.5 + roll * 1.6], [...before(22, -12.5 + roll), way - 0.14, 15 - roll * 1.8]];
      return {fov: 62, focus: before(34, 3 * shot.side), humps, roll: 0.07 * Math.sin(s * 1.6) * shot.side};
    },
    // Close up along the wall, the liquid racing past the lens
    wallrun: (s, shot) => {
      const turn = shot.turn * 2 + s * 0.34 * shot.side;
      const high = mix(10, 25, smooth(0, 3.6, s));
      round(turn, 9.8 * stretch, high);
      look.set(-Math.cos(turn) * 2.6 * shot.side, high + 8.5, Math.sin(turn) * 2.6 * shot.side);
      return {fov: 76, focus: before(8, 6 * shot.side), roll: 0.16 * shot.side};
    },
    // From the gallery straight down into the attack
    gallery: (s, shot) => {
      const turn = shot.turn * 2 + s * 0.16 * shot.side;
      round(turn, 11.5 * stretch, 45.5 + s * 0.6);
      look.set(Math.sin(turn) * 4.6, 9, Math.cos(turn) * 4.6);
      return {fov: 82, focus: before(2, 14 * shot.side), iron: 1.2, roll: 0.05 * shot.side};
    },
    // The tower at the edge of the picture, the herd or the needles large in front
    edge: (s, shot) => {
      round(shot.turn * 2 + s * 0.06 * shot.side, (36 - s * 1.2) * stretch, 13 + s * 0.2);
      const aside = Math.atan(0.6 * Math.tan(effectiveFov(58) * Math.PI / 360) * camera.aspect) * shot.side;
      const away = Math.hypot(eye.x, eye.z);
      const [x, z] = [-eye.x / away, -eye.z / away];
      const [dx, dz] = [x * Math.cos(aside) - z * Math.sin(aside), z * Math.cos(aside) + x * Math.sin(aside)];
      look.set(eye.x + dx * 34, 18.5, eye.z + dz * 34);
      // The great swelling stands further out than the eye of the picture, clear of the way to the lamp
      const [fx, fz] = [x * Math.cos(aside * 1.5) - z * Math.sin(aside * 1.5), z * Math.cos(aside * 1.5) + x * Math.sin(aside * 1.5)];
      return {fov: 58, focus: [eye.x + fx * 15, eye.z + fz * 15], iron: 1.3, size: 1.3, isClose: true};
    },
    // A fast half circle round the tower that jumps on with each beat
    half: (s, shot, t) => {
      const beatNow = beatAt(t);
      const steps = Math.max(0, beatNow.number - beatAt(shot.t + 0.02).number) + smooth(0, 0.55, beatNow.share);
      round(shot.turn * 2 + Math.PI * clamp(steps / 8) * shot.side, 27 * stretch, 12.5 + steps * 0.4);
      look.set(0, 21, 0);
      return {fov: 66, focus: before(11, 6 * shot.side), iron: 1.2, roll: 0.19 * shot.side};
    },
    herd: (s, shot) => { round(shot.turn * 2 + s * 0.07 * shot.side, (54 - s * 1.6) * stretch, 21 - s * 0.5); look.set(0, 13.5, 0); return {fov: 52, focus: before(34, 14 * shot.side)}; },
    grip: (s, shot) => { round(shot.turn * 0.6 + s * 0.05 * shot.side, (43 - s * 1.4) * stretch, 11 + s * 0.5); look.set(0, 19.5, 0); return {fov: 55, focus: before(30, 18 * shot.side)}; },
    shoot: (s, shot) => { round(shot.turn * 2 + s * 0.12 * shot.side, (45 - s * 1.5) * stretch, 9); look.set(0, 17.5, 0); return {fov: 58, focus: before(27, 16 * shot.side)}; },
    lamp: (s, shot) => {
      // Inside the lantern, beside the lens: out through the bars and down on the sea
      const turn = shot.turn * 3 + s * 0.09 * shot.side;
      eye.set(Math.sin(turn) * 1.9, LAMP_HIGH + 0.75, Math.cos(turn) * 1.9);
      const way = turn + Math.PI + 0.82 * shot.side;
      look.set(eye.x + Math.sin(way) * 10, eye.y - 4.2, eye.z + Math.cos(way) * 10);
      return {fov: 70, focus: [look.x * 3, look.z * 3], isInside: true};
    },
    // Inside the lantern below the lens, looking up through its prisms
    under: (s, shot) => {
      const turn = shot.turn * 2 + s * 0.2 * shot.side;
      eye.set(Math.sin(turn) * 1.98, LAMP_HIGH - 1.55 + s * 0.09, Math.cos(turn) * 1.98);
      look.set(0, LAMP_HIGH + 0.25, 0);
      return {fov: 74, focus: [0, 0], isInside: true};
    },
    morning: (s) => { round(0.55 + s * 0.04, (84 - s * 3) * stretch, 26 - s * 1.5); look.set(0, 12, 0); return {fov: 50, focus: before(40, 0)}; },
    // Low beside the last small spike, the tower behind it
    last: (s) => { eye.set(25 - s * 0.4, 6 + s * 0.15, 47 - s * 0.7); look.set(isTall ? 9 : 7, 11.5, 10); return {fov: isTall ? 52 : 55, focus: [13.5, 19]}; },
  };

  const eventViews = {
    throat: (t, {from, to}) => {
      const u = (t - from) / (to - from);
      if (u < 0.2) {
        const step = u / 0.2;
        round(0.3 + step * 0.4, (165 - step * 32) * stretch, 118 - step * 24);
        look.set(0, -38, 0);
        return {fov: 54, focus: [0, 0]};
      }
      if (u < 0.66) {
        // Down close along the wall, over the roofs
        const step = (u - 0.2) / 0.46;
        const away = 110 - step * 50;
        // It stays on the eye's side of the rock needle, so the needle never stands before the eye
        const turn = -0.45 + step * 0.65;
        round(turn, away - 9, throatHeight(away, 1) + 9);
        const ahead = away - 30;
        look.set(Math.sin(turn + 0.55) * ahead * 0.8, throatHeight(ahead, 1) + 7, Math.cos(turn + 0.55) * ahead * 0.8);
        return {fov: 68, focus: [Math.sin(turn + 0.4) * ahead, Math.cos(turn + 0.4) * ahead], follows: "town"};
      }
      if (u < 0.85) {
        // Over the floor of the whirl: the eye whole, and it finds the lens
        const step = (u - 0.66) / 0.19;
        eye.set(EYE.x + 11 - step * 5, -76 - step * 12, EYE.z + 23 - step * 3);
        look.set(EYE.x, -165, EYE.z + 1);
        return {fov: 40, focus: [EYE.x, EYE.z], follows: "eye"};
      }
      const step = (u - 0.85) / 0.15;
      round(2.4 + step * 0.8, 42, 92 - step * 34);
      look.set(0, -40 + step * 46, 0);
      return {fov: 66, focus: [0, 0]};
    },
    wall: (t, {from, to}) => {
      const u = (t - from) / (to - from);
      if (t >= cut - 0.2) {
        const step = clamp((t - cut) / (to - cut));
        eye.set(1.5, 17 - step * 4, (66 - step * 5) * stretch);
        look.set(0, 31 - step * 6, -20);
        return {fov: 68, focus: before(30, 0), roll: 0.05 * Math.sin(t * 9) * smooth(cut + 0.8, cut + 1.6, t)};
      }
      if (u < 0.3) {
        eye.set(10 - u * 20, 6.5 + u * 10, (86 - u * 40) * stretch);
        look.set(0, 40, -40);
        return {fov: 68, focus: before(30, 8)};
      }
      if (u < 0.48) {
        const step = (u - 0.3) / 0.18;
        eye.set(-86 + step * 14, 30 - step * 6, 22 - step * 8).multiplyScalar(isTall ? 1.1 : 1);
        look.set(0, 42, -50);
        return {fov: 68, focus: [0, 0]};
      }
      const step = clamp((u - 0.48) / 0.18);
      eye.set(20 - step * 8, 8 + step * 2, (48 - step * 6) * stretch);
      look.set(0, 40 + step * 8, -34);
      return {fov: 76, focus: before(16, 6), iron: 1.2};
    },
    swallow: (t) => {
      if (t < burst) {
        const step = (t - swallow.from) / (burst - swallow.from);
        round(0.15 + step * 0.25, (146 - step * 26) * stretch, 46 - step * 8);
        look.set(0, 20, 0);
        return {fov: 54, focus: [0, 0]};
      }
      if (t < ball) {
        const step = (t - burst) / (ball - burst);
        round(0.9 + step * 0.3, (126 + step * 30) * stretch, 56 + step * 22);
        look.set(0, 8, 0);
        return {fov: 58, focus: [0, 0]};
      }
      if (t < shatter) {
        // The sphere fills two thirds of the height
        const step = (t - ball) / (shatter - ball);
        round(-0.6 + step * 0.35, (80 - step * 7) * stretch, 11 + step * 6);
        look.set(0, 28, 0);
        return {fov: 60, focus: before(30, 0)};
      }
      const step = clamp((t - shatter) / (swallow.to - shatter));
      round(0.3 - step * 0.3, (72 + step * 12) * stretch, 9 + step * 5);
      look.set(0, 24 - step * 5, 0);
      return {fov: 68, focus: before(24, 0)};
    },
  };

  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];
  const placeCamera = (t) => {
    const event = eventAt(t);
    if (event) return {...eventViews[event.name](t, event), name: event.name};
    const shot = shotAt(t);
    return {...VIEWS[shot.name](t - shot.t, shot, t), name: shot.name};
  };

  const lamp = new THREE.Vector3(0, LAMP_HIGH, 0);
  const aim = new THREE.Vector3();
  const colour = new THREE.Color();
  const other = new THREE.Color();
  const level = shared.uBands.value;
  const effectiveFov = (fov) => (isTall ? Math.min(95, fov * 1.45) : fov);

  // The light of the part, turning into the next over a second; behind the great wave the sky blazes
  function setMood(t) {
    const event = eventAt(t);
    const part = partAt(t);
    const last = partAt(part.from - 0.05);
    const moodName = (item) => (item === part && event ? {throat: "teal", wall: "storm", swallow: "violet"}[event.name] : item.mood);
    const [one, two] = [MOODS[moodName(last)], MOODS[moodName(part)]];
    const turn = part === last ? 1 : smooth(part.from - 0.02, part.from + 0.9, t);
    for (const name of COLOURS) shared[uniformName(name)].value.copy(colour.set(one[name])).lerp(other.set(two[name]), turn);
    for (const name of AMOUNTS) shared[uniformName(name)].value = mix(one[name], two[name], turn);
    // The whirl opens under lightning: the whole sky white-blue, stuttering, dying away over two seconds
    if (event?.name === "throat") {
      const late = t - event.from;
      const flash = Math.exp(-late * 1.1) * (0.72 + 0.28 * Math.sign(Math.sin(late * 34) + 0.4));
      for (const [name, tone] of [["horizon", 0xa4bce4], ["zenith", 0x6478b0], ["glow", 0xdce8ff], ["key", 0xffffff], ["fog", 0x586c94]]) shared[uniformName(name)].value.lerp(other.set(tone), flash);
    }
    const blaze = wall ? smooth(wall.from - 0.1, wall.from + 0.9, t) * smooth(wall.to + 0.5, wall.to - 0.4, t) : 0;
    if (!blaze) return;
    for (const name of COLOURS) shared[uniformName(name)].value.lerp(other.set(MOODS.blaze[name]), blaze);
    for (const name of AMOUNTS) shared[uniformName(name)].value = mix(shared[uniformName(name)].value, MOODS.blaze[name], blaze);
  }

  // Where the magnets stand and how hard each pulls, by the band it listens to
  function placeMagnets(t, view, kick, loudness) {
    const [fx, fz] = view.focus;
    const list = sea.own.uMag.value;
    const pull = (band) => (0.55 + clamp(song.bandAt(t, band) * 1.2) * 0.75) * (0.8 + kick * 0.3) * loudness;
    list[0].set(fx + Math.sin(t * 0.9) * 2.2, fz + Math.cos(t * 0.7) * 2.2, view.isClose ? 8.4 : 7.6, 1.5 * (0.9 + kick * 0.2) * Math.min(1, loudness * 1.5));
    list[1].set(fx + Math.cos(t * 0.8) * 9.5, fz + Math.sin(t * 0.8) * 9.5, 4.8, pull(0.3));
    for (let number = 2; number < MAGNETS; number += 1) {
      const one = magnetList[number];
      const turn = one.phase + t * one.speed;
      const away = one.away + Math.sin(t * 0.33 + one.phase * 3) * 8;
      list[number].set(Math.cos(turn) * away, Math.sin(turn) * away, one.wide, pull(one.band) * 0.85);
    }
  }

  function update(t) {
    const event = eventAt(t);
    const shot = shotAt(t);
    const beatNow = beatAt(t);
    const beat = beatPower(t);
    const kick = Math.max(beat, song.pulse(song.kicks, t, 9));
    const intensity = clamp(song.read(song.intensity, t));
    for (let band = 0; band < BANDS; band += 1) level[band] = clamp(song.bandAt(t, band / (BANDS - 1)));
    setMood(t);

    const still = smooth(endFrom - 0.4, endFrom + 2.2, t);
    const isThroat = event?.name === "throat";
    const throat = isThroat ? smooth(event.from, event.from + 2.2, t) * smooth(event.to, event.to - 1.1, t) : 0;
    const inSwallow = t >= swallow.from && t < endFrom + 2;
    const isDark = t >= closed - 0.1 && t < burst;
    const storm = event ? (event.name === "wall" ? 0.55 : 0) : stormAt(t);
    const lampOff = smooth(song.seconds - 2.9, song.seconds - 2.2, t);
    // In the storm the lamp stutters for two beats of every sixteen
    const flicker = storm > 0.5 && !event && beatNow.number % 16 >= 13 && beatNow.number % 16 < 15 && Math.sin(t * 57) + Math.sin(t * 23) > 0.2 ? 0.3 : 1;
    const power = (isDark ? 0 : 0.85 + song.pulse(song.kicks, t, 9) * (partAt(t).level > LOUD_LEVEL ? 0.75 : 0.15)) * (1 - lampOff) * flicker;

    shared.uNow.value = t;
    shared.uBeat.value = beat * (1 - still);
    shared.uBeatAge.value = beatNow.age;
    shared.uBeamTurn.value = turnAt(t);
    shared.uBeam.value = power * (1 - still * 0.7);
    shared.uLampPower.value = power;
    shared.uSeen.value = t >= closed && inSwallow && t < ball ? 0 : 1;
    shared.uFlash.value = lightning.show(t, t < endFrom && (!isThroat || t < event.from + 1.3));
    // The whirl opens in a flash, and behind the great wave sheet lightning jumps on every second beat
    if (isThroat) shared.uFlash.value = Math.max(shared.uFlash.value * 2.4, Math.exp(-(t - event.from) * 1.2) * 1.5);
    if (event?.name === "wall" && beatNow.number % 2 === 0) shared.uFlash.value = Math.max(shared.uFlash.value, Math.exp(-beatNow.age * 11) * 0.8);
    shared.uBlack.value = smooth(34, 38, t) * (1 - smooth(endFrom - 0.4, endFrom + 1.5, t));
    if (isDark) {
      for (const name of ["uGlow", "uHorizon", "uKey"]) shared[name].value.multiplyScalar(0.55);
    }

    const view = placeCamera(t);
    const reach = Math.min(1, eye.distanceTo(look) / 40);
    const shake = beat * (event ? 0.55 : 0.28 + storm * 0.5) * reach * (view.isInside ? 0.05 : 1) * (1 - still) + (event?.name === "swallow" && t > shatter ? Math.exp(-(t - shatter) * 2) * 2 : 0);
    camera.position.set(eye.x + Math.sin(t * 47) * shake, eye.y + Math.sin(t * 61 + 1) * shake, eye.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    // The lens whips into every other loud view
    const whip = !event && shot.isWhipped ? (1 - smooth(0, WHIP_S, t - shot.t)) ** 2 : 0;
    camera.rotateY(whip * 0.95 * shot.side);
    camera.rotateZ(Math.sin(t * 0.7) * 0.012 + (view.roll ?? 0));
    camera.fov = view.fov * (1 - beat * 0.035 * (1 - still));
    camera.near = view.isInside ? 0.08 : 0.3;
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);

    // The sea
    const isShot = !event;
    shared.uOil.value = isShot && shot.name === "oil" ? 2.2 : 1;
    const own = sea.own;
    const pattern = isShot ? shot.pattern : "none";
    const isAbove = pattern !== "none";
    // It begins to pull after nine seconds, weak through the intro
    const loudness = smooth(9, 36, t) * 0.55 + smooth(34, 38, t) * 0.45;
    const rest = (1 - still) * (1 - 0.7 * smooth(shatter - 0.6, shatter + 0.6, t) * smooth(endFrom + 1, endFrom, t));
    // Out of the smooth skin with each beat, and melted back before the next
    const sprout = beatNow.number < 0 ? 0 : smooth(0, 0.16, beatNow.share) * (1 - 0.82 * smooth(0.55, 0.98, beatNow.share));
    placeMagnets(t, view, kick, loudness);
    own.uIron.value = (view.iron ?? 1) * (0.55 + intensity * 0.45) * rest * smooth(9, 12, t) * (isAbove ? 0.35 : 1) * (1 - throat);
    own.uNeedle.value = sprout * (0.45 + 0.55 * loudness);
    own.uSize.value = view.size ?? 1.5;
    own.uCentre.value.set(view.focus[0], view.focus[1]);
    own.uEyeFlat.value.set(eye.x, eye.z);
    own.uEyeLow.value = eye.y < 22 ? 1 : 0;
    own.uSea.value = (0.24 + intensity * 0.55 + storm * 0.35) * (1 - still * 0.75);
    own.uHills.value = isAbove || view.isClose ? storm * 0.25 : storm * (0.6 + 0.4 * intensity) * (view.humps ? 0.5 : 1);
    own.uHump.value.forEach((hump, number) => {
      const one = view.humps?.[number];
      hump.set(one?.[0] ?? 0, one?.[1] ?? 0, one?.[2] ?? 0, one ? one[3] * (0.94 + kick * 0.08) : 0);
    });
    own.uThroat.value = throat;
    own.uSpin.value = isThroat ? (t - event.from) * 0.55 : 0;
    own.uKick.value = kick * (1 - still);
    own.uRipple.value = still > 0 ? 0 : 0.8;
    own.uStill.value = still;
    own.uLast.value = smooth(song.seconds - 2.4, song.seconds - 1.1, t);
    own.uPattern.value = PATTERNS[pattern];
    own.uPatternHigh.value = isAbove ? 3.2 : 0;
    own.uAcid.value = smooth(3, 10, t) * smooth(37.5, 35.5, t) * (0.35 + clamp(song.bandAt(t, 0.45) * 1.3) * 0.9);
    const isWindow = isShot && t < 36.4 && ["town", "wide", "ring", "top", "beam"].includes(shot.name);
    own.uWindow.value = isWindow ? 1 : 0;
    own.uClear.value = still;
    own.uEye.value = isThroat ? smooth(event.from, event.from + 2, t) : 0;
    shared.uCrack.value = inSwallow && t >= burst ? smooth(burst, burst + 0.15, t) * smooth(endFrom + 0.3, shatter + 0.6, t) : 0;
    shared.uCrackFront.value = 12 + Math.max(0, t - burst) * 190;

    // The tower and what the storm and the liquid do to it
    const afterSwallow = smooth(shatter, endFrom, t);
    const rise = event?.name === "wall" ? smooth(event.from, event.from + 3.7, t) : 0;
    const lit = (number) => (storm > 0.4 && Math.sin((Math.floor(beatNow.number / 2) + 1) * 12.9898 + number * 78.233) * 43758.5453 % 1 > 0.55 ? 0.04 : 1);
    tower.show({scar: clamp(scarAt(t) + afterSwallow * 0.15), climb: event ? 0 : storm, power, beat, isInside: view.isInside,
                turn: shared.uBeamTurn.value, shade: rise * smooth(cut + 0.6, cut - 0.2, t), lit});
    if (view.isInside) shared.uLampPower.value = power * 0.35;
    tower.needle.visible = throat > 0.01;
    town.show({t, seen: throat < 0.5 && (isWindow || still > 0.02)});
    whirlTown.show({throat, spin: own.uSpin.value});
    // The lamp's glow, so the tower is found even when it is small
    halo.position.copy(lamp);
    halo.scale.setScalar(view.isInside ? 2.6 : 2.5 + camera.position.distanceTo(lamp) * 0.07);
    halo.material.depthTest = !view.isInside;
    halo.material.opacity = power * (0.4 + beat * 0.25) * (view.name === "under" ? 0.35 : 1);

    const aimShare = wall ? smooth(cut - 0.15, cut + 0.35, t) : 0;
    const isCutting = event?.name === "wall" && t >= cut - 0.5 && t < cut + 1.1;
    const beamPower = event?.name === "swallow" ? 0 : isThroat ? power * 0.6 : power * (isCutting ? 2.4 : event?.name === "wall" ? 0.5 : 1) * (1 - still);
    beams.show({t, turn: shared.uBeamTurn.value, power: view.isInside ? beamPower * 0.3 : beamPower, lamp,
                aim: isCutting ? aim.set(0, mix(2, WAVE.high * 1.05, aimShare), WAVE.back + 10) : null,
                eye: camera.position, turnAt, steam: event || view.isInside || isAbove ? 0 : clamp(beamPower) * smooth(9, 36, t) * (0.6 + storm * 0.4)});

    // Waves of the storm run up the tower, one great one every eight beats
    const gust = 0.5 + 0.5 * Math.sin(((beatNow.number + beatNow.share) / 8 + shot.turn) * Math.PI * 2);
    const runUp = {herd: 0.25, grip: 0, shoot: 0.25, gallery: 0.3, edge: 0.5}[shot.name] ?? 1;
    surge.show(isShot && !view.isInside && !isAbove ? storm * (shot.name === "wallrun" ? 0.28 : (0.25 + 0.75 * gust) * runUp) : 0);
    racers.show({t, share: isShot && shot.name === "wallrun" ? 1 : 0, eye: camera.position});
    rain.show(view.isInside || isThroat ? 0 : (event?.name === "swallow" ? 0 : storm * (isAbove ? 0.3 : 0.75)));

    const isFree = !event && t < endFrom;
    equalizer.show({level, kick, grow: isFree && storm < 0.5 && !view.isClose ? smooth(6, 20, t) * (shot.name === "top" ? 0 : 0.8) : 0, eye, bright: 0.55});
    curious.show({t, pulseList, share: smooth(38, 34, t), kick, lamp, eye});
    for (const [name, guest] of Object.entries(guests)) {
      const isHere = isFree && shot.guest === name;
      (guest.group ?? guest.mesh).visible = isHere;
      if (!isHere) continue;
      const next = shotList[shotList.indexOf(shot) + 1]?.t ?? song.seconds;
      const coming = eventList.find((item) => item.from > shot.t)?.from ?? song.seconds;
      guest.show({t, since: t - shot.t + (name === "hands" ? 0.3 : 0.9), left: Math.min(next, coming) - t + 0.5, beat, beatNumber: beatNow.number, share: beatNow.share, level, eye,
                  beamTurn: shared.uBeamTurn.value, face: Math.atan2(eye.x, eye.z)});
    }

    if (event?.name === "wall") {
      wave.show({rise: rise ** 0.8, dance: smooth(event.from + 3.2, event.from + 4.4, t), split: clamp((t - cut - 0.25) / 2.6),
                 cut: smooth(cut - 0.05, cut + 0.3, t), kick});
    } else wave.group.visible = false;

    const isShell = t >= swallow.from && t < shatter + 1.7;
    shell.mesh.visible = isShell;
    if (isShell) {
      const rising = smooth(ball - 0.2, ball + 1.6, t);
      shell.own.uClose.value = smooth(swallow.from, closed, t) ** 0.85 * 1.001;
      shell.own.uBall.value = t >= ball - 0.2 ? 1 : 0;
      shell.own.uSize.value = mix(SPHERE.radius, SPHERE.liftRadius, rising) * (1 + beat * 0.035);
      shell.own.uMiddle.value = SPHERE.lift * rising;
      shell.own.uGlass.value = smooth(ball, ball + 1.2, t);
      shell.own.uFire.value = smooth(burst, burst + 0.12, t);
      shell.own.uShatter.value = clamp((t - shatter) / 1.7);
    }
    drops.show(t, camera.position);
    foam.show(t, camera.position);
    stones.show(t, camera.position);
    stones.visible = isShot;
    hiss.show(t);
    // Spray on the lens when the halves crash past, and the flood of light when the lamp bursts
    const flood = t >= burst && t < burst + 1.2 ? Math.exp(-(t - burst) * 4) : 0;
    if (flood) {
      // Where the lamp stands on the picture, with the wider view a tall frame is drawn with
      const fov = camera.fov;
      camera.fov = effectiveFov(fov);
      camera.updateProjectionMatrix();
      spot.copy(lamp).project(camera);
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    glass.show({wet: wall ? smooth(cut + 1.1, cut + 1.5, t) * Math.exp(-Math.max(0, t - cut - 2.2) * 1.6) : 0, flood, age: t, aspect: camera.aspect, from: spot});
    stage.bloom.strength = 0.42 + beat * 0.2 * (1 - still) + (t > burst ? Math.exp(-(t - burst) * 5) * 0.4 : 0) + (wall && t > cut ? Math.exp(-(t - cut) * 4) * 0.5 : 0);

    return view;
  }

  // What the stills' checks ask: is the lamp of the tower in the picture, does nothing stand before it, and is the lens free
  const spot = new THREE.Vector3();
  const toward = new THREE.Vector3();
  const side = new THREE.Vector3();
  const markScene = new THREE.Scene();
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({color: 0xff00ff, toneMapped: false}));
  marker.frustumCulled = false;
  markScene.add(marker);
  const pixel = new Uint8Array(4);

  // Nine small marks on the lens' side of the lamp, drawn after the whole picture: how many of them something hides
  function countHidden() {
    const gl = renderer.getContext();
    toward.copy(camera.position).sub(lamp).normalize();
    side.set(-toward.z, 0, toward.x).normalize();
    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    renderer.render(scene, camera);
    renderer.autoClear = false;
    let [hidden, tried] = [0, 0];
    for (const across of [-1.4, 0, 1.4]) {
      for (const up of [-0.7, 0.4, 1.5]) {
        // Far enough out that a mark never sits inside the tower's own gallery, when the lens looks up or down steeply
        marker.position.copy(lamp).addScaledVector(toward, Math.max(6, 5.5 / Math.max(0.3, Math.hypot(toward.x, toward.z)))).addScaledVector(side, across);
        marker.position.y += up;
        // Never under a few pixels, however far the lens is
        marker.scale.setScalar(Math.max(1, camera.position.distanceTo(marker.position) / 45));
        spot.copy(marker.position).project(camera);
        if (Math.abs(spot.x) > 0.99 || Math.abs(spot.y) > 0.99 || spot.z > 1) continue;
        renderer.render(markScene, camera);
        const x = Math.round((spot.x * 0.5 + 0.5) * (gl.drawingBufferWidth - 1));
        const y = Math.round((spot.y * 0.5 + 0.5) * (gl.drawingBufferHeight - 1));
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        tried += 1;
        if (!(pixel[0] > 240 && pixel[1] < 20 && pixel[2] > 240)) hidden += 1;
      }
    }
    renderer.autoClear = true;

    return tried ? hidden / tried : 0;
  }

  function probe(t) {
    const view = update(t);
    const fov = camera.fov;
    camera.fov = effectiveFov(fov);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    spot.copy(lamp).project(camera);
    const failList = [];
    const isHidden = t >= closed - 1 && t < ball + 0.8;
    // For the fifth of a second of a whip the lens is still swinging to the tower
    const isAsked = !view.isInside && !view.follows && !isHidden && !(shotAt(t).isWhipped && !eventAt(t) && t - shotAt(t).t < WHIP_S);
    if (isAsked) {
      if (Math.abs(spot.x) > 0.98 || Math.abs(spot.y) > 0.98 || spot.z > 1) failList.push(`lamp out ${spot.x.toFixed(2)},${spot.y.toFixed(2)}`);
      else {
        // The glass, the shell and the drops of spray are not things that stand
        const hidden = [glass, shell.mesh].map((mesh) => mesh.visible);
        glass.visible = false;
        // Once the sphere is glass the lamp is seen through it
        if (t >= ball + 0.9) shell.mesh.visible = false;
        const share = countHidden();
        [glass.visible, shell.mesh.visible] = hidden;
        if (share > 0.6) failList.push(`lamp hidden ${Math.round(share * 100)}%`);
      }
    }
    camera.fov = fov;
    camera.updateProjectionMatrix();
    const {x, y, z} = camera.position;
    const away = Math.hypot(x, z);
    if (!view.isInside && ((y < 7 && away < 16) || (y < 40 && away < 7))) failList.push("in rock or tower");
    for (const [hx, hz, way, high] of view.humps ?? []) {
      const [dx, dz] = [x - hx, z - hz];
      if (high > y - 1 && Math.hypot((dx * Math.cos(way) + dz * Math.sin(way)) / 17, (dz * Math.cos(way) - dx * Math.sin(way)) / 9) < 1) failList.push("in a hill");
    }
    const under = sea.own.uThroat.value;
    const top = throatHeight(away, under) + sea.own.uSea.value * 2.7 + (under > 0 ? 4 : 0.6);
    if (y < top) failList.push(`in liquid ${y.toFixed(1)} < ${top.toFixed(1)}`);
    if (t >= swallow.from && t < shatter && camera.position.distanceTo(spot.set(0, shell.own.uMiddle.value, 0)) < shell.own.uSize.value * 1.3) failList.push("in the shell");

    return failList.length ? `${view.name}: ${failList.join(", ")}` : "";
  }

  const covered = spanList.reduce((sum, {from, to}) => sum + to - from, 0);
  const plan = {share, covered: +covered.toFixed(1), events: eventList.map(({name, from, to}) => ({name, from: +from.toFixed(2), to: +to.toFixed(2)})),
                closed: +closed.toFixed(2), burst: +burst.toFixed(2), ball: +ball.toFixed(2), shatter: +shatter.toFixed(2), cut: +cut.toFixed(2),
                shots: shotList.map(({t, name, pattern}) => `${t.toFixed(1)} ${name}${pattern === "none" ? "" : " " + pattern}`)};

  return {plan, probe, draw(t) {
    update(t);
    drawSkyMap();
    stage.render(t, beatPower(t) * 0.12);
  }};
}
