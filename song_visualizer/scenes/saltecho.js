// "Salt and Echo": a world of salt where sound is seen, and every sound comes back as an echo in another colour. The floor is a
// mirror, grains on a great plate take the shape of the music, and a choir of salt sends rings over the water.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildChoir, buildSoloist} from "../kit/saltecho-choir.js";
import {buildCathedral} from "../kit/saltecho-events.js";
import {buildDust, buildGrains} from "../kit/saltecho-grains.js";
import {bendAt, buildWave, waveZ} from "../kit/saltecho-wave.js";
import {RINGS, buildHangingSea, buildMirror, buildSky} from "../kit/saltecho-water.js";
import {ECHO_HUES, buildCave, buildCrystals, buildGuests, buildHarbour, buildMoon, buildPipes} from "../kit/saltecho-world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EVENT_MOST_S = 12.5;
const BREATH = 151;

// The light of each land: sky from the top down, the sun's colour and way, clouds and stars, the salt and the water's depth
const LANDS = {
  dawn:  {top: 0x35546e, mid: 0x8fb0b8, low: 0xd8d4cc, sun: 0xfff0dc, sunWay: [-0.5, 0.16, -0.85], power: 1.9, clouds: 0.5, stars: 0.1, salt: 0xc4c0c0, deep: 0x1a3a44, sky: 0x9ab4c0},
  day:   {top: 0x14618c, mid: 0x4fb8c0, low: 0xf2c0a8, sun: 0xffdcb8, sunWay: [0.55, 0.42, -0.72], power: 2.6, clouds: 0.75, stars: 0, salt: 0xd6c4bc, deep: 0x0e4050, sky: 0x86c0d0},
  sea:   {top: 0x062a48, mid: 0x1a7088, low: 0x8a78b8, sun: 0xa8fff0, sunWay: [0.2, 0.7, -0.6], power: 2.0, clouds: 0.35, stars: 0, salt: 0xb4bcd0, deep: 0x072a40, sky: 0x5ab0c0},
  cave:  {top: 0x2a1440, mid: 0x8a4a6a, low: 0xffb070, sun: 0xffc890, sunWay: [0.1, 0.5, -0.85], power: 2.2, clouds: 0.4, stars: 0.2, salt: 0xd0a8a0, deep: 0x2a1230, sky: 0xc890b0},
  coral: {top: 0x2c2a68, mid: 0xc0607c, low: 0xffb066, sun: 0xffc27a, sunWay: [0.35, 0.14, -0.92], power: 2.8, clouds: 0.8, stars: 0.05, salt: 0xd8b4ac, deep: 0x2a1c44, sky: 0xb888c0},
  night: {top: 0x06102e, mid: 0x1c3470, low: 0x7a5a90, sun: 0xffd090, sunWay: [-0.3, 0.3, -0.9], power: 1.5, clouds: 0.35, stars: 1, salt: 0xa8b0d0, deep: 0x08122c, sky: 0x6a80c0},
};

// The plate's patterns for each land: [kind, n, m]. Each kick throws the grains into the next of them
const PATTERNS = {
  dawn: [[0, 4, 0], [0, 6, 0], [4, 3, 3], [0, 8, 0]],
  day: [[1, 8, 6], [3, 6, 7], [1, 12, 8], [3, 8, 9]],
  sea: [[4, 5, 6], [4, 7, 4], [1, 5, 7], [4, 3, 8]],
  cave: [[5, 6, 0], [2, 3, 7], [5, 4, 2], [2, 5, 8]],
  coral: [[2, 4, 9], [1, 10, 9], [5, 7, 1], [3, 10, 8], [2, 6, 3]],
  night: [[3, 5, 6], [0, 7, 0], [1, 6, 5], [4, 6, 5]],
};

export function buildSaltecho({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 48, glow: 0.38, glowRadius: 0.55, glowFrom: 0.9, tallWider: 1.35, contrast: 0.1});
  const {scene, camera} = stage;
  const size = renderer.getSize(new THREE.Vector2());

  const pulse = song.buildPulse();
  const snap = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const ECHO = 90 / song.tempo;                                             // three quarters of a felt beat
  const beatPulse = (t) => {
    const last = pulse.findLast((beat) => beat.t <= t);
    return last ? last.s * Math.exp(-(t - last.t) * 7) : 0;
  };
  const kicks = song.pickHits(song.kicks, 0.65, 0.7);                         // the grains must have time to lie still in each pattern
  const voices = song.pickHits([...song.snares, ...song.kicks].sort((one, two) => one.t - two.t), 0.72, 0.25);

  // The events in the three longest loud parts, in an order by chance
  const spanList = song.findExtremeSpans(0.9).filter((span) => span.to - span.from >= 9);
  console.log(`loudest spans cover ${spanList.reduce((sum, span) => sum + span.to - span.from, 0).toFixed(1)} s`);
  const kinds = ["wave", "cathedral", "sky"].map((kind) => [random(), kind]).sort((one, two) => one[0] - two[0]).map((pair) => pair[1]);
  const eventList = [...spanList].sort((one, two) => two.to - two.from - (one.to - one.from)).slice(0, 3).sort((one, two) => one.from - two.from).map((span, number) => {
    const from = snap(span.from + clamp((span.to - span.from - EVENT_MOST_S) * 0.6, 0, 14));
    return {kind: kinds[number], from, to: Math.max(from + 9, snap(Math.min(span.to, from + EVENT_MOST_S)))};
  });
  console.log(eventList.map((event) => `${event.kind} ${event.from.toFixed(1)}-${event.to.toFixed(1)}`).join(", "));
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);

  const endFrom = snap(169.6);
  const landList = [[0, "dawn"], [snap(30), "day"], [snap(63), "sea"], [snap(91), "cave"], [snap(114), "coral"], [BREATH, "night"]];
  const landAt = (t) => landList.findLast((land) => land[0] <= t)[1];

  // The world
  const water = buildMirror(size);
  const sky = buildSky();
  const sea = buildHangingSea();
  const grains = buildGrains(random, 210000, 16, {size: 0.115, lift: 1.35});
  grains.points.position.y = 0.72;
  const ghosts = [1, 2].map((order) => {
    const ghost = buildGrains(random, 120000, 16, {size: 0.115, lift: 1.35});
    ghost.points.position.y = 0.72;
    ghost.uniforms.ghost.value = order;
    return ghost;
  });
  const plate = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(16.6, 17.3, 0.75, 128), new THREE.MeshStandardMaterial({color: 0x161a30, roughness: 0.82, metalness: 0.2, envMapIntensity: 0.2}));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(16.7, 0.28, 12, 160).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0xd8a878, roughness: 0.3, metalness: 0.9, emissive: 0x3a2010}));
  disc.position.y = 0.33;
  rim.position.y = 0.72;
  disc.receiveShadow = true;
  // the plate's under side, seen when it rises: rings that light one after the other, and salt that trickles off the rim
  const under = [3, 6, 9, 12, 15].map((radius, number) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.3, 8, 160).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: ECHO_HUES[1 + number]}));
    ring.position.y = -0.2;
    return ring;
  });
  const trickle = buildDust(5000, {size: 0.22, glow: false});
  plate.add(disc, rim, grains.points, ...ghosts.map((ghost) => ghost.points), ...under, trickle);
  const pipes = buildPipes();
  const choir = buildChoir(random);
  const soloist = buildSoloist(random);
  const crystals = buildCrystals(random);
  const harbour = buildHarbour(random);
  const cave = buildCave(random);
  const moon = buildMoon();
  const guests = buildGuests(random);
  const wave = buildWave();
  const cathedral = buildCathedral(random);
  // the stars that pour through the moon and settle over the whole sky
  const heaven = buildGrains(random, 130000, 190, {size: 0.62, lift: 6});
  heaven.points.position.y = 105;
  Object.assign(heaven.uniforms.sun, {value: new THREE.Color(0xfff0d8)});
  const drop = buildDust(9, {size: 0.7});
  crystals.castShadow = crystals.receiveShadow = true;
  scene.add(water.mirror, sky.mesh, sea.mesh, plate, pipes.group, choir.group, soloist.figure, crystals, harbour, cave.group, moon, guests.group, wave.group, cathedral.group, heaven.points, drop);
  scene.fog = new THREE.FogExp2(0x000000, 0.002);
  for (const part of [water.mirror, sky.mesh, sea.mesh, cave.group.children[0]]) part.userData.hollow = true;

  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 300});
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  const answer = new THREE.DirectionalLight(0x80e0ff, 1.1);
  const fill = new THREE.HemisphereLight(0xffffff, 0x30202a, 1.2);
  const heart = new THREE.PointLight(0xffd0a0, 0, 80, 1.5);
  heart.position.set(0, 7, 0);
  scene.add(sun, answer, fill, heart);

  // Each land's sky mirrored in the crystal
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envDict = Object.fromEntries(Object.entries(LANDS).map(([name, land]) => {
    const little = new THREE.Scene();
    for (const [colour, much, x, y, z, wide] of [[land.sun, 4, ...land.sunWay.map((value) => value * 30), 8], [land.top, 1, 0, 30, 0, 30], [land.low, 1.3, -30, 3, 10, 14], [land.mid, 1.2, 30, 8, 12, 16], [land.deep, 1, 0, -30, 0, 34]]) {
      const card = new THREE.Mesh(new THREE.CircleGeometry(wide, 24), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(much), side: THREE.DoubleSide}));
      card.position.set(x, y, z);
      card.lookAt(0, 0, 0);
      little.add(card);
    }
    return [name, pmrem.fromScene(little, 0.02).texture];
  }));

  // The shots: each part of the song has views of its own; in the events the views are set for what happens
  const tall = stage.isTall;
  const singerAt = (number) => choir.spots[number];
  // one singer face to face: the eye stands between her and the plate
  const facing = (number, away, high, aside) => {
    const home = singerAt(number);
    const inward = V(-home.x, 0, -home.z).normalize();
    const eye = home.clone().addScaledVector(inward, away).addScaledVector(V(inward.z, 0, -inward.x), aside);
    return [[eye.x, high, eye.z], [home.x, 7, home.z]];                      // the whole sail, from the water to its top
  };
  const arc = (angle, radius, high) => [Math.sin(angle) * radius, high, -Math.cos(angle) * radius];
  const VIEWS = {
    float: (a) => [[tall ? 16 + a : 30 + a * 1.4, 17 - a * 0.3, tall ? 62 : 52 - a], [0, 4, -12], 48],
    carved: (a) => [[-4 - a * 0.2, 4.4, -5.5 - a * 0.7], [-12.5, 2.2, -20.5], 40],
    boat: (a) => [[-1 + a * 0.5, 4.6, 41], [-1 + a * 1.5, 3.4, 22], 48],
    shoulder: (a) => [arc(-0.85 + a * 0.11, 23, 8), arc(-0.45 + a * 0.11, 37, 6.5), 58],
    steps: (a) => {
      const x = -5 + a * 4.5;
      return [[x - 4, 15, 45 - a * 2], [x, 0, 29 - a * 2], 46];
    },
    grains: (a) => [[7 - a * 0.9, 7.5 - a * 0.2, 22 - a * 0.8], [0, 0.4, 6], 46],
    pipeUp: (a) => [[20 - a * 3, 3.5 + a * 2.2, -106], [2, 14 + a * 2, -150], 58],
    underPlate: (a) => [[7 - a * 1.6, 3.4, 31 - a], [0, 19, 0], 62],
    reflection: (a) => [[-9 + a * 2.2, 13, -18], [-9 + a * 2.2, -7.8, -39.5], 26],
    jelly: (a) => [[-2 + a * 0.6, 12, 46], [-2 + a * 0.8, 12.5 + a * 0.6, 18], 50],
    top: (a) => [[Math.sin(a * 0.3) * 5, tall ? 50 - a : 34 - a, 9], [0, 0, 0], 48],
    bird: (a) => [[a * 0.8, 11.5, 45], [a * 1.6 - 3, 12.6, 22], 46],
    face: (a) => [...facing(2, 20 - a * 0.6, 8, 5 - a), 46],
    caveUp: (a) => [[-8 + a * 3, 4, 30], [0, 36, -55], 64],
    caveChoir: (a) => [arc(0.9 - a * 0.09, 17, 3), arc(0.45 - a * 0.09, 38, 11), 62],
    horizon: (a) => [[-24 + a * 3, 8, 2], [-6 + a * 2, 10, -60], 62],
    low: (a) => [[-9 + a * 1.3, 5.2, 34 - a * 0.8], [0, 3, -6], 46],
    between: (a) => [...facing(3, 20 - a * 0.5, 4.5, -5 + a * 0.9), 52],
    plate: (a) => [tall ? [22, 25 - a * 0.3, 42 - a * 0.7] : [19 - a, 9 - a * 0.2, 19 - a * 0.7], [0, 0.5, -1], 48],
    breath: (a) => [[9 - a * 0.7, 12, 54 - a], [0, 2, 16], 46],
    faceNight: (a) => [...facing(1, 21 - a * 0.6, 7, -6 + a * 0.8), 48],
    moonrise: (a) => [[6 - a * 0.6, 4, 40], [-9, 24, -60], 56],
    // the events
    waveRise: (a) => [[0, 9 + a * 0.8, 96], [0, 30 + a * 7, -200], 60],
    waveIn: (a) => [[34 - a * 7, 11, 58], [-14 - a * 7, 36, -40], 72],
    waveThrough: (a, t, e) => {
      const x = 150 - a * 76;
      const z = waveZ(e) + bendAt(x);
      return [[x, 27 + Math.sin(a * 1.6) * 3, z + 19], [x - 100, 31, z + 10 + bendAt(x - 100) - bendAt(x)], 80];
    },
    growTop: (a) => [[8 - a, 96 - a * 2, 62], [0, 6, 0], 52],
    growLow: (a) => [[10 - a * 2.4, 2.6, 27 - a], [0, 24, -8], 74],
    growWide: (a) => [[tall ? 66 : 92 - a * 3, 30, tall ? 116 : 92], [0, 20, 0], 46],
    rainIn: (a) => [[5 - a * 1.1, 6.5, tall ? 25 : 14], [0, 11.5, 0], 68],
    skyTip: (a) => [[0, 10, 50 - a], [0, 16, -40], 62],
    skyMoon: (a) => [[10 - a, 4, 46], [-4, 62, -70], 70],
    skyWide: (a) => [[0, 3, 40 - a * 2], [0, 92, -36], 82],
    skyDown: (a) => [[30, 26, 80 - a * 3], [0, 34, -20], 70],
  };
  const PARTS = [[0, "float"], [7, "carved"], [12.5, "boat"], [19, "shoulder"], [25, "steps"], [30, "grains"], [37.5, "pipeUp"], [44.9, "low"], [54.2, "underPlate"], [59, "reflection"],
    [63, "jelly"], [70.5, "top"], [77, "bird"], [84, "face"], [91, "caveUp"], [98, "between"], [106.3, "caveChoir"], [114, "horizon"], [120, "between"], [125, "low"],
    [134, "grains"], [143.5, "plate"], [BREATH, "breath"], [155.3, "bird"], [162, "faceNight"], [endFrom, "moonrise"]].map(([from, view]) => [from ? snap(from) : 0, view]);
  const EVENT_VIEWS = {
    wave: [[0, "waveRise"], [3, "waveIn"], [5.3, "waveThrough"]],
    cathedral: [[0, "growTop"], [2.4, "growLow"], [4.8, "growWide"], [7.6, "rainIn"]],
    sky: [[0, "skyTip"], [4.6, "skyMoon"], [7.6, "skyWide"], [10.2, "skyDown"]],
  };
  const GUEST_OF = {boat: "boat", steps: "steps", jelly: "jelly", bird: "bird"};
  const shots = [];
  const addShot = (from, to, view) => { if (to - from > 0.4) shots.push({from, to, view, guest: GUEST_OF[view] ?? ""}); };
  const marks = [...PARTS.map((part) => part[0]), ...eventList.flatMap((event) => [event.from, event.to]), song.seconds]
    .sort((one, two) => one - two).filter((value, place, list) => !place || value - list[place - 1] > 0.5);
  for (let place = 0; place + 1 < marks.length; place += 1) {
    const [from, to] = [marks[place], marks[place + 1]];
    const event = eventAt((from + to) / 2);
    if (event) {
      if (shots.some((shot) => shot.from >= event.from - 0.1 && shot.from < event.to)) continue;
      const views = EVENT_VIEWS[event.kind].filter(([at]) => at < event.to - event.from - 1);
      views.forEach(([at, view], number) => addShot(event.from + at, number + 1 < views.length ? event.from + views[number + 1][0] : event.to, view));
    } else addShot(from, to, PARTS.findLast((part) => part[0] <= from + 0.3)[1]);
  }
  const shotAt = (t) => shots.findLast((shot) => shot.from <= t) ?? shots[0];

  const ringList = Array.from({length: RINGS}, () => ({spot: [0, 0], age: -1, much: 0, hue: 0}));
  function rings(t, event, age) {
    let used = 0;
    const put = (x, z, born, much, hue) => {
      const old = t - born;
      if (used < RINGS && old >= 0 && old < 5) Object.assign(ringList[used++], {spot: [x, z], age: old, much, hue});
    };
    // each voice and its echo: the figures take it up one after the other
    const last = voices.findLastIndex((hit) => hit.t <= t);
    for (let number = last; number > last - 6 && number >= 0; number -= 1) {
      if (t > BREATH && t < BREATH + 4) break;
      const spot = choir.spots[(number * 2) % 5];
      put(spot.x, spot.z, voices[number].t, voices[number].s * 0.9, 1 + number % 6);
      put(spot.x, spot.z, voices[number].t + ECHO, voices[number].s * 0.5, 1 + (number + 2) % 6);
    }
    // the plate's own ring at each kick
    // every new footprint stirs the water round it, and the stir comes back once in another colour
    const shot = shotAt(t);
    if (shot.guest === "steps" && !event) {
      guests.steps(t - shot.from).forEach(([x, z], number) => {
        const born = shot.from + number * 0.36 - 2.0;
        put(x, z, born, 0.3, 1 + number % 6);
        put(x, z, born + ECHO, 0.16, 1 + (number + 2) % 6);
      });
    }
    const kick = kicks.findLastIndex((hit) => hit.t <= t);
    for (let number = kick; number > kick - 3 && number >= 0; number -= 1) put(0, 0, kicks[number].t, 0.55, 0);
    if (t > BREATH && t < BREATH + 4.5) {
      used = 0;
      for (let echo = 0; echo < 6; echo += 1) put(0, 24, BREATH + 1.1 + echo * ECHO, 1.6 - echo * 0.22, echo);
    }
    if (event?.kind === "cathedral" && age > cathedral.BELL) for (let echo = 0; echo < 3; echo += 1) put(0, 0, event.from + cathedral.BELL + echo * ECHO, 2.2 - echo * 0.5, echo);
    water.uniforms.rings.value.forEach((value, index) => {
      const ring = ringList[index];
      if (index >= used) { value.set(0, 0, -1, 0); return; }
      value.set(ring.spot[0], ring.spot[1], ring.age, ring.much);
      water.uniforms.ringColours.value[index].set(ECHO_HUES[ring.hue % ECHO_HUES.length]);
    });
  }

  // How strongly a figure of the choir sings at a second
  const sings = snap(10.9);
  function voiceAt(number, second) {
    const last = voices.findLastIndex((hit) => hit.t <= second);
    let value = 0;
    for (let step = last; step > last - 7 && step >= 0; step -= 1) {
      const since = second - voices[step].t;
      if ((step * 2) % 5 === number) value = Math.max(value, Math.min(1, since * 12) * Math.exp(-since * 2.2));
    }
    // under each hit the whole choir holds a softer note
    const hit = last >= 0 ? Math.exp(-(second - voices[last].t) * 3.5) * 0.45 : 0;
    return Math.max(value, hit) * smooth(sings - 0.5, sings, second) * clamp(0.45 + song.at(Math.max(0, second)).mid);
  }

  const colour = new THREE.Color();
  function draw(t) {
    const shot = shotAt(t);
    const event = eventAt(t);
    const age = event ? t - event.from : 0;
    const since = t - shot.from;
    const at = song.at(t);
    const beat = beatPulse(t);
    const landName = event?.kind === "sky" ? "night" : event?.kind === "wave" ? "coral" : landAt(t);
    const land = LANDS[landName];
    const isWave = event?.kind === "wave";
    const isCathedral = event?.kind === "cathedral";

    // 1. The air of the moment
    const way = V(...land.sunWay).normalize();
    for (const [name, value] of [["top", land.top], ["mid", land.mid], ["low", land.low], ["sun", land.sun]]) sky.uniforms[name].value.set(value);
    sky.uniforms.sunWay.value.copy(way);
    sky.uniforms.clouds.value = land.clouds;
    sky.uniforms.stars.value = land.stars;
    sky.uniforms.drift.value = t * 0.006;
    sky.uniforms.flash.value = beat * 0.25 + (isCathedral && age > cathedral.BELL ? Math.exp(-(age - cathedral.BELL) * 1.5) : 0);
    water.uniforms.sunWay.value.copy(way);
    water.uniforms.sun.value.set(land.sun).multiplyScalar(land.power * 0.42);
    water.uniforms.sky.value.set(land.sky);
    water.uniforms.haze.value.set(land.low);
    water.uniforms.salt.value.set(land.salt);
    water.uniforms.deep.value.set(land.deep);
    water.uniforms.now.value = t;
    water.uniforms.still.value = t > BREATH && t < BREATH + 4.5 ? 0.9 : smooth(endFrom, song.seconds, t) * 0.85;
    sun.color.set(land.sun);
    sun.intensity = land.power;
    sun.position.copy(way).multiplyScalar(120);
    answer.position.set(-way.x * 60 - 20, 26, -way.z * 60);
    fill.color.set(land.sky);
    fill.groundColor.set(land.deep);
    scene.environment = envDict[landName];
    scene.fog.color.set(land.low);
    scene.fog.density = landName === "cave" ? 0.0035 : 0.0016;

    // 2. The lens
    const [from, to, fov] = VIEWS[shot.view](since, t, age);
    camera.position.set(...from);
    camera.up.set(0, 1, 0);
    camera.fov = fov - at.kick * 1.4;
    camera.lookAt(...to);
    if (event?.kind === "sky") camera.rotateZ(smooth(0.4, 4.4, age) * Math.PI * (1 - smooth(10.4, event.to - event.from - 0.2, age)));
    camera.position.y += Math.sin(t * 2 * Math.PI * song.tempo / 240) * 0.12;
    camera.updateMatrixWorld(true);
    sky.mesh.position.copy(camera.position);

    // 3. The plate and its grains: each kick throws them into the next pattern, and the throw comes back twice as an echo
    const count = kicks.findLastIndex((hit) => hit.t <= t) + 1;
    const list = PATTERNS[landAt(t)];
    for (const [order, one] of [grains, ...ghosts].entries()) {
      one.uniforms.from.value.set(...list[Math.max(0, count - 1) % list.length]);
      one.uniforms.to.value.set(...list[count % list.length]);
      one.uniforms.share.value = count ? clamp((t - order * 0.13 - kicks[count - 1].t) / 0.3) : 1;
      one.uniforms.sunWay.value.copy(way);
      one.uniforms.sun.value.set(land.sun);
      one.uniforms.sky.value.set(land.sky);
      one.uniforms.tintB.value.set(ECHO_HUES[1 + count % 6]);
      one.uniforms.glow.value = beat * 0.16 + (landName === "night" ? 0.14 : 0);
      one.uniforms.ghostTint.value.set(ECHO_HUES[1 + (count + order * 2) % 6]);
    }
    plate.visible = !isWave;
    const lifted = shot.view === "underPlate" ? smooth(-0.6, 1.4, since) : 0;
    plate.position.y = lifted * 20;
    plate.rotation.z = lifted * Math.sin(since * 0.9) * 0.04;
    under.forEach((ring, number) => {
      ring.visible = lifted > 0;
      const kick = kicks[count - 1];
      const late = kick ? t - kick.t - number * 0.07 : 9;
      ring.material.color.set(ECHO_HUES[1 + (number + count) % 6]).multiplyScalar(0.35 + (late > 0 ? Math.exp(-late * 3) * 1.3 : 0));
    });
    trickle.visible = lifted > 0;
    for (let number = 0; number < 5000; number += 1) {
      const angle = number * 2.39996;
      const fall = (t * (0.5 + (number % 7) * 0.05) + number * 0.618) % 1;
      const radius = 16.6 + Math.sin(number * 12.9) * 0.5;
      trickle.put(number, Math.sin(angle) * radius, -fall * fall * 22 * lifted, Math.cos(angle) * radius, lifted * (1 - fall) * (number % 11 ? 1 : 2), colour.set(ECHO_HUES[number % 9 ? 0 : 1 + number % 6]), 0.95);
    }
    trickle.finish();
    heart.intensity = landName === "night" || landName === "cave" ? 120 + beat * 160 : 30 + beat * 60;

    // 4. The world
    harbour.visible = landAt(t) === "dawn";
    cave.group.visible = landName === "cave" && !event;
    cave.show(beat);
    sea.mesh.visible = landName === "sea";
    sea.uniforms.now.value = t;
    sea.uniforms.shine.value = smooth(snap(63) - 0.1, snap(63) + 2, t);
    pipes.group.visible = !cave.group.visible && !event;
    pipes.show(t, song, smooth(endFrom, song.seconds - 1, t) * 1.15, ECHO);
    choir.group.visible = !isWave && !isCathedral;
    choir.show(voiceAt, t, ECHO, smooth(endFrom + 1, song.seconds, t));
    // in the cathedral's rain one singer rises out of the plate and sings to the end of it
    soloist.figure.visible = isCathedral && age > cathedral.BELL + 1;
    soloist.figure.position.set(0, mix(-19, 0.5, smooth(cathedral.BELL + 1, cathedral.BELL + 2.2, age)), 0);
    soloist.figure.scale.setScalar(1.6);
    soloist.pose(clamp(0.35 + voiceAt(0, t) + voiceAt(5, t) + beat * 0.4), t);
    crystals.visible = !isWave && !isCathedral && landName !== "cave";
    moon.visible = landName === "night" && !isWave;
    const moonAt = event?.kind === "sky" ? V(-6, 74, -110) : V(-22, 46 + Math.sin(t * 0.5) * 0.8, -112);
    moon.position.copy(moonAt);
    moon.rotation.set(event?.kind === "sky" ? 0.55 : 0.1, Math.sin(t * 0.23) * 0.25, Math.sin(t * 0.31) * 0.1);
    moon.scale.setScalar(event?.kind === "sky" ? 1.6 : 1.5);

    wave.group.visible = isWave;
    if (isWave) wave.show(t, age, ECHO);
    cathedral.group.visible = isCathedral;
    if (isCathedral) cathedral.show(age, beat);
    heaven.points.visible = event?.kind === "sky";
    if (heaven.points.visible) {
      heaven.uniforms.poured.value = smooth(1.2, 8.6, age);
      heaven.uniforms.source.value.copy(moonAt);
      const step = Math.max(0, kicks.filter((hit) => hit.t >= event.from + 7 && hit.t <= t).length);
      const sky_ = [[3, 8, 9], [1, 12, 8], [4, 9, 5], [3, 12, 7], [1, 7, 9]];
      heaven.uniforms.from.value.set(...sky_[Math.max(0, step - 1) % 5]);
      heaven.uniforms.to.value.set(...sky_[step % 5]);
      const hit = kicks.findLast((one) => one.t <= t);
      heaven.uniforms.share.value = step ? clamp((t - hit.t) / 0.5) : 1;
      heaven.uniforms.glow.value = 0.12 + beat * 0.22;
      heaven.uniforms.tintB.value.set(ECHO_HUES[1 + step % 6]);
      heaven.uniforms.sky.value.set(0xffffff);
    }

    // 5. The one grain of the breath, and its echoes
    drop.visible = t > BREATH - 0.2 && t < BREATH + 3.5;
    for (let echo = 0; echo < 9; echo += 1) {
      const fallen = t - BREATH - 0.1 - echo * ECHO * 0.35;
      const y = Math.max(0.2, 15 - fallen * fallen * 15);
      drop.put(echo, 0, y, 24, fallen > -0.1 && y > 0.21 ? 1 - echo * 0.09 : 0, colour.set(ECHO_HUES[echo % ECHO_HUES.length]), 1.2);
    }
    drop.finish();

    rings(t, event, age);
    const steps = shot.guest === "steps" && !event ? guests.steps(since) : [];
    water.uniforms.steps.value.forEach((value, index) => value.set(...(steps[index] ?? [0, 0, 0, 0])));
    guests.show(event ? "" : shot.guest, t, ECHO, since);

    stage.render(t, at.kick * 0.12 + at.drop * 0.25);
  }

  // ------------------------------------------------------------------ checks
  const shown = (part) => {
    for (let one = part; one; one = one.parent) if (!one.visible) return false;
    return true;
  };
  // the solids the eye stands in or nearly in at this moment
  function solidsAtEye() {
    const found = [];
    const eye = camera.position;
    const local = V();
    const matrix = new THREE.Matrix4();
    const holds = (geometry, world, name) => {
      if (Math.abs(world.determinant()) < 1e-6) return;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      local.copy(eye).applyMatrix4(matrix.copy(world).invert());
      if (geometry.boundingBox.containsPoint(local)) found.push(name);
    };
    const inWave = wave.group.visible;
    scene.traverse((part) => {
      if (!part.isMesh || part.userData.hollow || !shown(part) || part.parent === wave.group || part.material.blending === THREE.AdditiveBlending) return;
      const name = `${part.geometry.type} of ${part.parent.type}`;
      if (part.geometry.type === "TubeGeometry") {
        const points = part.geometry.attributes.position;
        for (let index = 0; index < Math.min(points.count, part.geometry.drawRange.count / 6); index += 1) if (local.fromBufferAttribute(points, index).distanceTo(eye) < 2) { found.push(name); break; }
        return;
      }
      if (part.isInstancedMesh) {
        const instance = new THREE.Matrix4();
        const world = new THREE.Matrix4();
        for (let index = 0; index < part.count; index += 1) {
          part.getMatrixAt(index, instance);
          holds(part.geometry, world.multiplyMatrices(part.matrixWorld, instance), name);
        }
      } else holds(part.geometry, part.matrixWorld, name);
    });
    if (inWave) {
      // the wave's main wall: the eye's distance from its curl, seen from the side
      const wall = wave.group.children[0];
      const points = wall.geometry.attributes.position;
      const flat = wall.geometry.attributes.aFlat;
      const curl = wall.material.uniforms.curl.value;
      let nearest = 1e9;
      for (let index = 0; index < points.count; index += 1) {
        const x = points.getX(index) + wall.position.x;
        if (Math.abs(x - eye.x) > 4) continue;
        const y = mix(flat.getY(index), points.getY(index), curl) * wall.scale.y;
        const z = mix(flat.getZ(index), points.getZ(index), curl) * wall.scale.z + wall.position.z;
        nearest = Math.min(nearest, Math.hypot(y - eye.y, z - eye.z));
      }
      if (nearest < 5) found.push(`wave at ${nearest.toFixed(1)}`);
    }
    return found;
  }
  // the share of the picture's width that the view's main thing takes
  function mainWidth(view) {
    const points = [];
    const box = new THREE.Box3();
    const corners = (part) => {
      box.setFromObject(part);
      if (box.isEmpty()) return;
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) points.push(V(x, y, z));
    };
    const spotsOf = (dust, every) => {
      const spots = dust.geometry.attributes.aSpot;
      for (let index = 0; index < spots.count; index += every) if (spots.getW(index) > 0) points.push(V(spots.getX(index), spots.getY(index), spots.getZ(index)));
    };
    if (view === "bird") spotsOf(guests.birds, 37);
    else if (view === "boat") guests.boats.forEach(corners);
    else if (view === "jelly") guests.jellies.forEach(corners);
    else if (view === "steps") guests.steps(9).forEach(([x, z, , much], index) => { if (much && water.uniforms.steps.value[index].w > 0) points.push(V(x, 0, z)); });
    else if (["float", "low", "top", "grains", "plate", "underPlate", "breath"].includes(view)) corners(disc);
    else if (["shoulder", "between", "face", "faceNight", "reflection", "caveChoir", "horizon", "moonrise"].includes(view)) choir.group.children.forEach((figure) => { if (figure.visible && figure.userData.singer) corners(figure); });
    else if (view === "carved") corners(harbour.children.at(-1));
    else if (view === "pipeUp") {
      const [mesh, instance] = [pipes.group.children[0], new THREE.Matrix4()];
      for (let index = 0; index < mesh.count; index += 1) {
        mesh.getMatrixAt(index, instance);
        for (let high = 0.05; high < 1; high += 0.05) points.push(V(0, high, 0).applyMatrix4(instance));
      }
    }
    else if (view === "rainIn") corners(soloist.figure.visible ? soloist.figure : cathedral.group);
    else if (view.startsWith("grow")) return 1;                              // the columns stand round the eye
    else return 1;                                                           // the wave, the sky of grains and the cave fill the picture
    let [left, right] = [1, -1];
    for (const point of points) {
      const seen = point.clone().applyMatrix4(camera.matrixWorldInverse);
      if (seen.z > -0.5) continue;
      seen.applyMatrix4(camera.projectionMatrix);
      if (Math.abs(seen.y) > 1.3) continue;
      left = Math.min(left, Math.max(-1, seen.x));
      right = Math.max(right, Math.min(1, seen.x));
    }
    return Math.max(0, right - left) / 2;
  }
  function check(t) {
    draw(t);
    const {view} = shotAt(t);
    return {view, solids: solidsAtEye(), wide: mainWidth(view)};
  }

  // One frame of every shot before the first real one: the card builds each material's program the first time it is seen,
  // which held single frames for over a second
  for (const shot of shots) draw(shot.from + Math.min(1.5, (shot.to - shot.from) / 2));

  return {draw, shots, eventList, check};
}
