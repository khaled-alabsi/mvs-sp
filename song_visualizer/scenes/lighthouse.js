// The last lighthouse against a sea of black ink. The liquid plays the song: spikes, rows, rings and honeycombs; it grows hands, blades, a
// stair and a horse herd, climbs the tower and leaves scars. The lamp's beam turns once a bar and presses the spikes down. In the loudest parts
// come three events: the sea opens as a whirl (`throat`), a wave as high as a mountain stands behind the tower (`wall`), and at the last wall
// the sea closes over the tower, bursts with light and breaks into rain (`swallow`). At the end the water is clear in a blue morning.
//
// Every picture is a function of the time alone, so any second can be drawn by itself.
import * as THREE from "three";
import {buildBeams, buildFlying, buildLightning} from "../kit/lighthouse-beam.js";
import {buildShell, buildWave, SPHERE, WAVE} from "../kit/lighthouse-events.js";
import {buildBlades, buildCurious, buildEqualizer, buildHands, buildHorses, buildOil, buildStairs, buildTown} from "../kit/lighthouse-forms.js";
import {BANDS, buildShared, SKY} from "../kit/lighthouse-glsl.js";
import {buildSea, throatHeight} from "../kit/lighthouse-sea.js";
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
};
const MOOD_ORDER = ["aurora", "teal", "violet", "white", "red", "steel", "violet", "violet", "storm", "steel", "white", "aurora", "red", "steel", "violet", "white", "steel", "violet"];
const COLOURS = ["zenith", "horizon", "glow", "key", "other", "fog", "moonColour", "auroraColour"];
const AMOUNTS = ["aurora", "cloud", "stars", "moon", "dawn", "thick"];
const uniformName = (name) => "u" + name[0].toUpperCase() + name.slice(1);

const INTRO_VIEWS = ["wide", "low", "town", "ring", "lamp", "top", "town", "oil", "beam", "wide"];
const CALM_VIEWS = ["wide", "low", "near", "ring", "oil", "top", "rise", "lamp", "beam"];
const GUEST_VIEWS = ["wide", "near", "low", "ring", "top", "beam", "lamp"];          // where a guest of the liquid is seen whole
const GUESTS = ["hands", "horses", "blades", "stairs"];
const PATTERNS = ["spikes", "honey", "rings", "rows"];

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

  // 2. The parts of the song, their light and their scars
  const partList = song.parts.map((part, place) => ({from: part.t, to: song.parts[place + 1]?.t ?? song.seconds, level: part.level,
                                                     mood: part.t >= endFrom - 0.3 ? "dawn" : MOOD_ORDER[place % MOOD_ORDER.length]}));
  const partAt = (t) => partList.findLast((part) => part.from <= t) ?? partList[0];
  const loudList = partList.filter((part) => part.level > LOUD_LEVEL && part.from < swallow.from);
  const scarAt = (t) => loudList.reduce((sum, part) => sum + smooth(part.to - 1, part.to + 1, t), 0) / loudList.length;
  const climbAt = (t) => loudList.reduce((most, part) => Math.max(most, smooth(part.from, part.to - 0.5, t) * smooth(part.to + 2.5, part.to, t)), 0);

  // 3. The views: a new one every eight beats, each with its pattern of the liquid and one guest at most
  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  for (const event of eventList) startList.push(event.to);
  startList.push(endFrom, findBeat(endFrom + (song.seconds - endFrom) * 0.55), ...partList.filter((part) => Math.abs(part.level - partAt(part.from - 1).level) > 0.2).map((part) => findBeat(part.from)));
  startList.sort((one, two) => one - two);
  const shotList = [];
  const shuffle = (list) => list.map((name) => [random(), name]).sort().map(([, name]) => name);
  let [viewBag, guestBag, patternBag] = [[], [], []];
  let introCount = 0;
  for (const t of startList) {
    if (eventList.some((event) => t >= event.from - 1.2 && t < event.to - 0.05)) continue;
    if (shotList.length && t - shotList.at(-1).t < 1.4) continue;
    const part = partAt(t + 0.1);
    let name;
    if (t >= endFrom - 0.05) name = shotList.some((shot) => shot.name === "morning") ? "last" : "morning";
    else if (part.from < 36 && part.level < 0.3) name = INTRO_VIEWS[introCount++ % INTRO_VIEWS.length];
    else {
      if (!viewBag.length) viewBag = shuffle([...CALM_VIEWS]);
      if (viewBag[0] === shotList.at(-1)?.name) viewBag.push(viewBag.shift());
      name = viewBag.shift();
    }
    const isLoud = part.level > LOUD_LEVEL && t < endFrom - 0.05;
    let guest = "none";
    let pattern = "spikes";
    if (isLoud) {
      if (GUEST_VIEWS.includes(name)) {
        if (!guestBag.length) guestBag = shuffle([...GUESTS]);
        guest = guestBag.shift();
      }
      if (!patternBag.length) patternBag = shuffle([...PATTERNS]);
      pattern = name === "top" ? (random() < 0.5 ? "honey" : "rings") : patternBag.shift();
    } else if (name === "top") pattern = "rings";
    shotList.push({t, name, guest, pattern, side: random() < 0.5 ? -1 : 1, turn: (random() - 0.5) * 1.5});
  }

  // 4. The world
  const shared = buildShared();
  const sky = buildSkyDome(shared);
  const drawSkyMap = buildSkyMap(renderer, shared);
  const sea = buildSea(shared);
  const tower = buildTower(shared, random);
  const beams = buildBeams(shared);
  const stormHits = song.pickHits(song.snares, 2.6, 0.3).filter(({t}) => ["violet", "storm"].includes(partAt(t).mood) || (t > swallow.from && t < swallow.to));
  const lightning = buildLightning(random, stormHits);
  const equalizer = buildEqualizer(shared, random);
  const curious = buildCurious(shared, random);
  const guests = {hands: buildHands(shared, random), horses: buildHorses(shared, random), blades: buildBlades(shared, random), stairs: buildStairs(shared)};
  const town = buildTown(shared, random);
  const wave = buildWave(shared);
  const shell = buildShell(shared);
  const halo = buildHalo();
  scene.add(halo, sky,sea, tower.group, beams.group, lightning.group, equalizer.mesh, curious.mesh, town.group, wave.group, shell.mesh);
  for (const guest of Object.values(guests)) scene.add(guest.group ?? guest.mesh);

  // 5. What flies: hiss where the beam meets the liquid, spray at the rock, the falling wave, the broken sphere
  const turnAt = (t) => {
    const beat = beatAt(t);
    return ((Math.max(0, beat.number) + beat.share) / 4) * Math.PI * 2;
  };
  const dropList = [];
  const hissList = [];
  const addDrop = (t, x, y, z, vx, vy, vz, size, life) => dropList.push({t, x, y, z, vx, vy, vz, size, life});
  for (const {t, s} of pulseList) {
    if (t >= endFrom - 0.5 || eventAt(t)) continue;
    const turn = turnAt(t);
    for (const away of [SPOT_AWAY - 9, SPOT_AWAY, SPOT_AWAY + 10]) {
      hissList.push({t, x: Math.cos(turn) * away, y: 1, z: Math.sin(turn) * away, colour: "#ffc27a", count: Math.round(8 + 14 * s), speed: 7, life: 0.7, size: 0.2, lift: 1.6});
    }
    if (partAt(t).level > LOUD_LEVEL) {
      for (let number = 0; number < Math.round(16 * s); number += 1) {
        const round = random() * Math.PI * 2;
        addDrop(t + random() * 0.08, Math.cos(round) * 13, 0.3, Math.sin(round) * 13, Math.cos(round) * (random() * 3 - 1), 6 + random() * 11 * s, Math.sin(round) * (random() * 3 - 1), 0.08 + random() * 0.2, 1.5);
      }
    }
  }
  if (wall) {
    for (let number = 0; number < 1100; number += 1) {
      const t = cut + 0.1 + random() ** 1.5 * (wall.to - cut);
      const half = random() < 0.5 ? -1 : 1;
      const split = clamp((t - cut - 0.3) / (wall.to - cut - 0.5));
      addDrop(t, half * (6 + split * split * 52 + random() * 30), 5 + random() * WAVE.high * 0.8 * (1 - split), WAVE.back + split * split * 175 + random() * 14,
              half * (4 + random() * 22), random() * 26, random() * 30 - 6, 0.1 + random() ** 3 * 0.7, 2.4);
    }
  }
  for (let number = 0; number < 2600; number += 1) {
    const up = random() * 1.8 - 0.8;
    const round = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - up * up);
    const [x, y, z] = [Math.cos(round) * flat, up, Math.sin(round) * flat];
    const speed = 8 + random() * 26;
    addDrop(shatter + random() ** 2 * 1.6, x * SPHERE.liftRadius, SPHERE.lift + y * SPHERE.liftRadius, z * SPHERE.liftRadius, x * speed, y * speed * 0.7, z * speed, 0.06 + random() ** 4 * 0.45, 3.6);
  }
  // Rain that comes back down on the last calm water
  for (let number = 0; number < 900; number += 1) {
    const t = shatter + 1 + random() ** 1.3 * (endFrom + 1.6 - shatter);
    addDrop(t, random() * 130 - 65, 32 + random() * 25, random() * 130 - 40, 0, -30, 0, 0.04 + random() * 0.035, 1.3);
  }
  const drops = buildFlying(dropList, buildOil(shared), {fall: 14, shape: new THREE.IcosahedronGeometry(1, 1), most: 2400});
  const hiss = buildSparks(hissList, random, {drag: 1.5, fall: 10});
  scene.add(drops, hiss);

  // 6. The camera
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const stretch = isTall ? 1.12 : 1;
  const round = (turn, away, high) => eye.set(Math.sin(turn) * away, high, Math.cos(turn) * away);
  // Each gives the lens; `centre` is where the net of the sea is finest
  const VIEWS = {
    wide: (s, shot) => { round(shot.turn + s * 0.035 * shot.side, (92 - s * 2) * stretch, 11 + s * 0.8); look.set(0, 17, 0); return {fov: 46, centre: 0.6}; },
    near: (s, shot) => { round(shot.turn * 2 + s * 0.08 * shot.side, (60 - s * 1.5) * stretch, 7 + s); look.set(0, 19, 0); return {fov: 52, centre: 0.6}; },
    low: (s, shot) => { round(shot.turn + s * 0.03 * shot.side, (56 - s * 1.8) * stretch, 4.3); look.set(0, 15.5, 0); return {fov: 58, centre: 0.75}; },
    // Very close over the liquid, its oil colours large before the lens
    oil: (s, shot) => { round(shot.turn * 2 - s * 0.03 * shot.side, (37 - s * 0.9) * stretch, 5.6); look.set(0, 16.5, 0); return {fov: 54, centre: 0.9}; },
    ring: (s, shot) => { round(shot.turn * 2 + s * 0.14 * shot.side, 50 * stretch, 17 - s * 0.9); look.set(0, 13, 0); return {fov: 55, centre: 0.4}; },
    town: (s, shot, t) => {
      round(shot.turn, (58 - s * 2) * stretch, 36 - s * 1.5);
      look.set(0, 11, 0);
      return {fov: 54, centre: 0.5};
    },
    top: (s, shot) => { round(shot.turn + s * 0.09 * shot.side, 44 * stretch, (112 - s * 4) * stretch); look.set(0, 0, 0); return {fov: 48, centre: 0.1}; },
    rise: (s, shot) => { round(shot.turn * 2 + s * 0.1 * shot.side, 30 * stretch, 4.6 + s * 0.3); look.set(0, 20.5, 0); return {fov: 62, centre: 0.6}; },
    beam: (s, shot, t) => {
      const turn = turnAt(shot.t) + s * 0.25;
      eye.set(-Math.cos(turn) * 16, 46 - s * 0.6, -Math.sin(turn) * 16);
      look.set(Math.cos(turn) * 26, 10, Math.sin(turn) * 26);
      return {fov: 58, centre: 0.3};
    },
    lamp: (s, shot) => {
      // Inside the lantern, beside the lens: out through the lattice and down on the sea
      const turn = shot.turn * 3 + s * 0.09 * shot.side;
      eye.set(Math.sin(turn) * 1.9, LAMP_HIGH + 0.75, Math.cos(turn) * 1.9);
      const way = turn + Math.PI + 0.82 * shot.side;
      look.set(eye.x + Math.sin(way) * 10, eye.y - 4.2, eye.z + Math.cos(way) * 10);
      return {fov: 70, centre: 0, isInside: true};
    },
    morning: (s) => { round(0.55 + s * 0.04, (84 - s * 3) * stretch, 26 - s * 1.5); look.set(0, 12, 0); return {fov: 50, centre: 0.6}; },
    // Low beside the last small spike, the tower behind it
    last: (s) => { eye.set(25 - s * 0.4, 6 + s * 0.15, 47 - s * 0.7); look.set(isTall ? 9 : 7, 11.5, 10); return {fov: isTall ? 52 : 55, centre: 0.8}; },
  };

  const eventViews = {
    throat: (t, {from, to}) => {
      const u = (t - from) / (to - from);
      if (u < 0.27) {
        const step = u / 0.27;
        round(0.3 + step * 0.5, (215 - step * 50) * stretch, 150 - step * 40);
        look.set(0, -48, 0);
        return {fov: 54, centre: 0};
      }
      if (u < 0.56) {
        // Down along the turning wall
        const step = (u - 0.27) / 0.29;
        const away = 112 - step * 48;
        const high = throatHeight(away, 1) + 18;
        round(-1.2 + step * 1.3, away, high);
        look.set(0, high * 0.32 + 5, 0);
        return {fov: 70, centre: 0};
      }
      if (u < 0.77) {
        // Low in the whirl, looking up the needle to the lamp
        const step = (u - 0.56) / 0.21;
        const away = 72 - step * 6;
        round(1.6 + step * 0.9, away, throatHeight(away, 1) + 17);
        look.set(0, -12 - step * 4, 0);
        return {fov: 80, centre: 0};
      }
      const step = (u - 0.77) / 0.23;
      round(2.4 + step * 1.1, 42, 112 - step * 30);
      look.set(0, -60, 0);
      return {fov: 56, centre: 0};
    },
    wall: (t, {from, to}) => {
      const u = (t - from) / (to - from);
      if (t >= cut - 0.25) {
        const step = (t - cut) / (to - cut);
        eye.set(2, 24 - step * 8, (100 - step * 8) * stretch);
        look.set(0, 36 - step * 10, -30);
        return {fov: 68, centre: 0.3};
      }
      if (u < 0.3) {
        eye.set(10 - u * 20, 6 + u * 10, (86 - u * 40) * stretch);
        look.set(0, 40, -40);
        return {fov: 68, centre: 0.5};
      }
      if (u < 0.48) {
        const step = (u - 0.3) / 0.18;
        eye.set(-86 + step * 14, 30 - step * 6, 22 - step * 8).multiplyScalar(isTall ? 1.1 : 1);
        look.set(0, 42, -50);
        return {fov: 68, centre: 0};
      }
      const step = clamp((u - 0.48) / 0.18);
      eye.set(20 - step * 8, 7 + step * 2, (48 - step * 6) * stretch);
      look.set(0, 40 + step * 8, -34);
      return {fov: 76, centre: 0.4};
    },
    swallow: (t) => {
      if (t < burst) {
        const step = (t - swallow.from) / (burst - swallow.from);
        round(0.15 + step * 0.25, (146 - step * 14) * stretch, 46 - step * 8);
        look.set(0, 20, 0);
        return {fov: 54, centre: 0};
      }
      if (t < ball) {
        const step = (t - burst) / (ball - burst);
        round(0.9 + step * 0.3, (150 + step * 30) * stretch, 62 + step * 22);
        look.set(0, 8, 0);
        return {fov: 58, centre: 0};
      }
      if (t < shatter) {
        const step = (t - ball) / (shatter - ball);
        round(-0.6 + step * 0.35, (104 - step * 10) * stretch, 9 + step * 4);
        look.set(0, 27, 0);
        return {fov: 62, centre: 0.3};
      }
      const step = clamp((t - shatter) / (swallow.to - shatter));
      round(0.3 - step * 0.3, (78 + step * 8) * stretch, 8 + step * 5);
      look.set(0, 22 - step * 3, 0);
      return {fov: 68, centre: 0.4};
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

  // The light of the part, turning into the next over a second
  function setMood(t) {
    const event = eventAt(t);
    const part = partAt(t);
    const before = partAt(part.from - 0.05);
    const moodName = (item) => (item === part && event ? {throat: "teal", wall: "storm", swallow: "violet"}[event.name] : item.mood);
    const [one, two] = [MOODS[moodName(before)], MOODS[moodName(part)]];
    const turn = part === before ? 1 : smooth(part.from - 0.02, part.from + 0.9, t);
    for (const name of COLOURS) shared[uniformName(name)].value.copy(colour.set(one[name])).lerp(other.set(two[name]), turn);
    for (const name of AMOUNTS) shared[uniformName(name)].value = mix(one[name], two[name], turn);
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
    const lampOff = smooth(song.seconds - 2.9, song.seconds - 2.2, t);
    const power = (isDark ? 0 : 0.85 + song.pulse(song.kicks, t, 9) * (partAt(t).level > LOUD_LEVEL ? 0.7 : 0.15)) * (1 - lampOff);

    shared.uNow.value = t;
    shared.uBeat.value = beat * (1 - still);
    shared.uBeatAge.value = beatNow.age;
    shared.uBeamTurn.value = turnAt(t);
    shared.uBeam.value = power * (1 - still * 0.7);
    shared.uLampPower.value = power;
    shared.uSeen.value = t >= closed && inSwallow && t < ball ? 0 : 1;
    shared.uFlash.value = lightning.show(t, !isThroat && t < endFrom);
    if (isDark) {
      for (const name of ["uGlow", "uHorizon", "uKey"]) shared[name].value.multiplyScalar(0.55);
    }

    const view = placeCamera(t);
    const reach = Math.min(1, eye.distanceTo(look) / 40);
    const shake = beat * (event ? 0.55 : 0.28) * reach * (view.isInside ? 0.05 : 1) * (1 - still) + (event?.name === "swallow" && t > shatter ? Math.exp(-(t - shatter) * 2) * 2 : 0);
    camera.position.set(eye.x + Math.sin(t * 47) * shake, eye.y + Math.sin(t * 61 + 1) * shake, eye.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.7) * 0.012);
    camera.fov = view.fov * (1 - beat * 0.035 * (1 - still));
    camera.near = view.isInside ? 0.08 : 0.3;
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);

    // The sea
    shared.uOil.value = !event && shot.name === "oil" ? 2.6 : 1;
    const own = sea.own;
    const pattern = event ? "spikes" : shot.pattern;
    const isRest = still > 0;
    own.uCentre.value.set(mix(look.x, eye.x, view.centre), mix(look.z, eye.z, view.centre));
    own.uEyeFlat.value.set(eye.x, eye.z);
    own.uEyeLow.value = eye.y < 22 ? 1 : 0;
    own.uSpike.value = (0.25 + intensity * 1.25) * (1 - still) * (pattern === "honey" ? 0.25 : pattern === "rings" ? 0.3 : 1) * smooth(1.5, 9, t);
    // The broken sphere takes the liquid's strength with it
    own.uSpike.value *= 1 - 0.7 * smooth(shatter - 0.6, shatter + 0.6, t) * smooth(endFrom + 1, endFrom, t);
    own.uRows.value = pattern === "rows" ? 1 : 0;
    own.uRings.value = pattern === "rings" ? 1 : 0;
    own.uHoney.value = (pattern === "honey" ? 1 : 0) * (1 - still);
    own.uSize.value = shot.name === "top" && !event ? 3.8 : shot.name === "oil" && !event ? 2.3 : 2.7;
    own.uSea.value = (0.28 + intensity * 0.6) * (1 - still * 0.75);
    own.uThroat.value = throat;
    own.uSpin.value = isThroat ? (t - event.from) * 0.55 : 0;
    own.uKick.value = kick * (1 - still);
    own.uRipple.value = isRest ? 0 : 0.8;
    own.uStill.value = still;
    own.uLast.value = smooth(song.seconds - 2.4, song.seconds - 1.1, t);
    own.uRise.value = t;
    own.uAcid.value = smooth(3, 10, t) * smooth(37.5, 35.5, t) * (0.35 + clamp(song.bandAt(t, 0.45) * 1.3) * 0.9);
    const isWindow = !event && t < 36.4 && ["town", "wide", "ring", "top", "beam"].includes(shot.name);
    own.uWindow.value = isWindow ? 1 : 0;
    own.uClear.value = still;
    own.uEye.value = throat;
    shared.uCrack.value = inSwallow && t >= burst ? smooth(burst, burst + 0.15, t) * smooth(endFrom + 0.3, shatter + 0.6, t) : 0;
    shared.uCrackFront.value = 12 + Math.max(0, t - burst) * 190;

    // The tower and what the liquid makes
    const afterSwallow = smooth(shatter, endFrom, t);
    tower.show({scar: clamp(scarAt(t) + afterSwallow * 0.15), climb: event ? 0 : climbAt(t), power, beat, isInside: view.isInside});
    if (view.isInside) shared.uLampPower.value = power * 0.35;
    tower.needle.visible = throat > 0.01;
    town.show({t, throat, spin: own.uSpin.value, seen: throat > 0.5 || isWindow || still > 0.02, eye});
    // The lamp's glow, so the tower is found even when it is small
    halo.position.copy(lamp);
    halo.scale.setScalar(view.isInside ? 2.6 : 2.5 + camera.position.distanceTo(lamp) * 0.07);
    halo.material.depthTest = !view.isInside;
    halo.material.opacity = power * (0.4 + beat * 0.25);

    const aimShare = wall ? smooth(cut - 0.15, cut + 0.35, t) : 0;
    const isCutting = event?.name === "wall" && t >= cut - 0.5 && t < cut + 1.1;
    beams.show({turn: shared.uBeamTurn.value, power: (event?.name === "swallow") ? 0 : isThroat ? power * 0.6 : power * (isCutting ? 2.4 : event?.name === "wall" ? 0.5 : 1) * (1 - still), lamp,
                aim: isCutting ? aim.set(0, mix(2, WAVE.high * 1.05, aimShare), WAVE.back + 10) : null});

    const isFree = !event && t < endFrom;
    const loudNow = partAt(t).level > LOUD_LEVEL;
    equalizer.show({level, kick, grow: isFree ? smooth(6, 20, t) * (loudNow ? 1 : 0.6) * (shot.name === "top" ? 0.8 : 1) : 0, eye, bright: 0.55});
    curious.show({t, pulseList, share: smooth(38, 34, t), kick, lamp, eye});
    for (const [name, guest] of Object.entries(guests)) {
      const isHere = isFree && shot.guest === name;
      (guest.group ?? guest.mesh).visible = isHere;
      if (!isHere) continue;
      const next = shotList[shotList.indexOf(shot) + 1]?.t ?? song.seconds;
      const coming = eventList.find((item) => item.from > shot.t)?.from ?? song.seconds;
      guest.show({t, since: t - shot.t + 0.7, left: Math.min(next, coming) - t + 0.5, beat, beatNumber: beatNow.number, share: beatNow.share, level, eye});
    }

    if (event?.name === "wall") {
      const rise = smooth(event.from, event.from + 3.7, t);
      wave.show({rise: rise ** 0.8, dance: smooth(event.from + 3.2, event.from + 4.4, t), split: smooth(cut + 0.25, event.to, t) * 0.55 + clamp((t - cut - 0.25) / (event.to - cut - 0.25)) * 0.45,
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
    drops.show(t);
    hiss.show(t);
    stage.bloom.strength = 0.42 + beat * 0.2 * (1 - still) + (t > burst ? Math.exp(-(t - burst) * 3) * 0.5 : 0) + (wall && t > cut ? Math.exp(-(t - cut) * 4) * 0.5 : 0);

    return view;
  }

  // What the stills' checks ask: is the lamp of the tower in the picture, and is the lens free of rock, tower and liquid
  const spot = new THREE.Vector3();
  function probe(t) {
    const view = update(t);
    const fov = camera.fov;
    camera.fov = effectiveFov(fov);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    spot.copy(lamp).project(camera);
    camera.fov = fov;
    const failList = [];
    const isHidden = t >= closed - 1 && t < ball + 0.8;
    if (!view.isInside && !isHidden && (Math.abs(spot.x) > 0.98 || Math.abs(spot.y) > 0.98 || spot.z > 1)) failList.push(`lamp ${spot.x.toFixed(2)},${spot.y.toFixed(2)}`);
    const {x, y, z} = camera.position;
    const away = Math.hypot(x, z);
    if (!view.isInside && ((y < 7 && away < 16) || (y < 40 && away < 7))) failList.push("in rock or tower");
    const under = sea.own.uThroat.value;
    const top = throatHeight(away, under) + sea.own.uSea.value * 2.7 + (under > 0 ? 4 : 0.6);
    if (y < top) failList.push(`in liquid ${y.toFixed(1)} < ${top.toFixed(1)}`);
    if (t >= swallow.from && t < shatter && camera.position.distanceTo(spot.set(0, shell.own.uMiddle.value, 0)) < shell.own.uSize.value * 1.3) failList.push("in the shell");

    return failList.length ? `${view.name}: ${failList.join(", ")}` : "";
  }

  const covered = spanList.reduce((sum, {from, to}) => sum + to - from, 0);
  const plan = {share, covered: +covered.toFixed(1), events: eventList.map(({name, from, to}) => ({name, from: +from.toFixed(2), to: +to.toFixed(2)})),
                closed: +closed.toFixed(2), burst: +burst.toFixed(2), ball: +ball.toFixed(2), shatter: +shatter.toFixed(2), cut: +cut.toFixed(2),
                shots: shotList.map(({t, name, guest, pattern}) => `${t.toFixed(1)} ${name} ${guest} ${pattern}`)};

  return {plan, probe, draw(t) {
    update(t);
    drawSkyMap();
    stage.render(t, beatPower(t) * 0.12 + (t > burst ? Math.exp(-(t - burst) * 3) : 0));
  }};
}
