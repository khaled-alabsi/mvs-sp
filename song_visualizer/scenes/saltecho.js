// "Salt and Echo": a world of salt where sound is seen, and every sound comes back as an echo in another colour. The floor is a
// mirror, grains on a great plate take the shape of the music, and a choir of salt sends rings over the water.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildCathedral, buildWave, WAVE_GAP} from "../kit/saltecho-events.js";
import {buildDust, buildGrains} from "../kit/saltecho-grains.js";
import {RINGS, buildHangingSea, buildMirror, buildSky} from "../kit/saltecho-water.js";
import {ECHO_HUES, buildCave, buildChoir, buildCrystals, buildGuests, buildHarbour, buildMoon, buildPipes} from "../kit/saltecho-world.js";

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
  const plate = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(16.6, 17.3, 0.75, 128), new THREE.MeshStandardMaterial({color: 0x161a30, roughness: 0.82, metalness: 0.2, envMapIntensity: 0.2}));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(16.7, 0.28, 12, 160).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0xd8a878, roughness: 0.3, metalness: 0.9, emissive: 0x3a2010}));
  disc.position.y = 0.33;
  rim.position.y = 0.72;
  disc.receiveShadow = true;
  plate.add(disc, rim, grains.points);
  const pipes = buildPipes();
  const choir = buildChoir(random);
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
  choir.group.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
  crystals.castShadow = crystals.receiveShadow = true;
  scene.add(water.mirror, sky.mesh, sea.mesh, plate, pipes.group, choir.group, crystals, harbour, cave.group, moon, guests.group, wave.group, cathedral.group, heaven.points, drop);
  scene.fog = new THREE.FogExp2(0x000000, 0.002);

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

  // The shots: the views in turn, each held for some beats; in the events the views are set for what happens
  const tall = stage.isTall;
  const VIEWS = {
    float: (a) => [[tall ? 16 + a : 30 + a * 1.4, 17 - a * 0.3, tall ? 62 : 52 - a], [0, 4, -12], 48],
    low: (a) => [[-9 + a * 1.3, 5.2, 40 - a * 0.8], [0, 4, -20], 52],
    breath: (a) => [[9 - a * 0.7, 12, 54 - a], [0, 2, 16], 46],
    top: (a) => [[Math.sin(a * 0.12) * 4, tall ? 50 - a : 40 - a, 9], [0, 0, 0], 48],
    choir: (a) => [[-20 + a * 1.7, 6.5, -20 - Math.sin(a * 0.3) * 4], [8 + a * 0.6, 6, -38], 56],
    crystal: (a) => [[25 - a * 0.7, 4.6, 26 - a * 0.5], [-4, 3, -8], 46],
    horizon: (a) => [[-30 + a * 3, 9, 34], [-6 + a * 2.6, 13, -100], 54],
    pipes: (a) => [[20 - a * 2.4, 5 + a * 0.3, -72], [0, 16, -150], 58],
    plate: (a) => [[tall ? 13 : 19, 8 - a * 0.2, 19 - a * 0.7], [0, 0.5, -1], 48],
    carved: (a) => [[-4 - a * 0.2, 4.4, -5.5 - a * 0.7], [-12.5, 2.2, -20.5], 40],
    moonrise: (a) => [[6 - a * 0.6, 4, 40], [-9, 24, -60], 56],
  };
  const shots = [];
  const addShot = (from, to, view, guest = "") => { if (to - from > 0.4) shots.push({from, to, view, guest}); };
  const EVENT_VIEWS = {
    wave: [[0, "waveRise"], [2.8, "waveIn"], [7.2, "waveSide"], [9.6, "waveHigh"]],
    cathedral: [[0, "growTop"], [2.4, "growLow"], [4.8, "growWide"], [7.6, "rainIn"], [10.2, "growTop"]],
    sky: [[0, "skyTip"], [4.6, "skyMoon"], [7.6, "skyWide"], [10.2, "skyDown"]],
  };
  let deck = [];
  const nextView = (land) => {
    if (!deck.length) deck = ["float", "low", "top", "choir", "crystal", "horizon", "pipes", "plate"].map((view) => [random(), view]).sort((one, two) => one[0] - two[0]).map((pair) => pair[1]);
    const view = deck.shift();
    return land === "cave" && view === "pipes" ? "plate" : view;
  };
  const marks = [0, BREATH, snap(155.3), endFrom, ...eventList.flatMap((event) => [event.from, event.to]), ...landList.map((land) => land[0]), song.seconds]
    .sort((one, two) => one - two).filter((value, place, list) => !place || value - list[place - 1] > 0.5);
  for (let place = 0; place + 1 < marks.length; place += 1) {
    const [from, to] = [marks[place], marks[place + 1]];
    const event = eventAt((from + to) / 2);
    if (event) {
      const views = EVENT_VIEWS[event.kind].filter(([at]) => at < to - from - 1);
      views.forEach(([at, view], number) => addShot(snap(from + at), number + 1 < views.length ? snap(from + views[number + 1][0]) : to, view));
    } else if (from >= BREATH - 0.1 && to <= snap(155.3) + 0.1) addShot(from, to, "breath");
    else {
      const count = Math.max(1, Math.round((to - from) / 6));
      const borders = [from, ...Array.from({length: count - 1}, (_, number) => snap(from + (to - from) * (number + 1) / count)), to];
      for (let number = 0; number < count; number += 1) {
        let view = nextView(landAt(from + 0.1));
        if (from === 0 && number < 2) view = number ? "carved" : "float";
        if (from >= endFrom - 0.1) view = "moonrise";
        else if (landAt(from + 0.1) === "night" && number === 0) view = "moonrise";
        const land = landAt(borders[number] + 0.1);
        const pool = {float: ["bird", "boat", "steps"], low: ["steps", "boat"], horizon: ["bird"], crystal: ["bird", land === "sea" ? "jelly" : "boat"], choir: ["bird"], pipes: ["boat"], moonrise: ["bird"]}[view];
        let guest = pool && random() < 0.4 + song.read(song.intensity, borders[number]) * 0.5 ? pool[Math.floor(random() * pool.length)] : "";
        if (land === "sea" && ["float", "low", "horizon", "choir"].includes(view)) guest = "jelly";
        addShot(borders[number], borders[number + 1], view, guest);
      }
    }
  }
  const shotAt = (t) => shots.findLast((shot) => shot.from <= t) ?? shots[0];

  // Views of the events: [eye, look, lens], `a` the seconds since the view began, `e` since the event began
  Object.assign(VIEWS, {
    waveRise: (a) => [[tall ? 68 : 88 - a * 3, 7 + a, 70 - a * 5], [0, 28, -24], 66],
    waveIn: (a) => [[-6 + Math.sin(a * 0.9) * 4, 17 + Math.sin(a * 0.7) * 3, 52 - a * 68], [6, 24, -50 - a * 68], 78],
    waveSide: (a) => [[tall ? -170 : -200, 34 + a * 2, 60 - a * 14], [0, 22, -250], 52],
    waveHigh: (a) => [[125 - a * 5, 150, 100], [0, 0, -240], 54],
    growTop: (a) => [[8 - a, 96 - a * 2, 62], [0, 6, 0], 52],
    growLow: (a) => [[10 - a * 2.4, 2.6, 27 - a], [0, 24, -8], 74],
    growWide: (a) => [[tall ? 66 : 92 - a * 3, 30, tall ? 116 : 92], [0, 20, 0], 46],
    rainIn: (a) => [[9 - a, 3.5, 11], [-6, 13, -12], 72],
    skyTip: (a) => [[0, 10, 50 - a], [0, 16, -40], 62],
    skyMoon: (a) => [[10 - a, 4, 46], [-4, 62, -70], 70],
    skyWide: (a) => [[0, 3, 40 - a * 2], [0, 92, -36], 82],
    skyDown: (a) => [[30, 26, 80 - a * 3], [0, 34, -20], 70],
  });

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
      const spot = choir.spots[(number * 5) % 12];
      put(spot.x, spot.z, voices[number].t, voices[number].s * 0.9, 1 + number % 6);
      put(spot.x, spot.z, voices[number].t + ECHO, voices[number].s * 0.5, 1 + (number + 2) % 6);
    }
    // the plate's own ring at each kick
    const kick = kicks.findLastIndex((hit) => hit.t <= t);
    for (let number = kick; number > kick - 3 && number >= 0; number -= 1) put(0, 0, kicks[number].t, 0.55, 0);
    if (t > BREATH && t < BREATH + 4.5) {
      used = 0;
      for (let echo = 0; echo < 6; echo += 1) put(0, 24, BREATH + 1.1 + echo * ECHO, 1.6 - echo * 0.22, echo);
    }
    if (event?.kind === "cathedral" && age > cathedral.BELL) for (let echo = 0; echo < 6; echo += 1) put(0, 0, event.from + cathedral.BELL + echo * ECHO, 2.2 - echo * 0.3, echo);
    water.uniforms.rings.value.forEach((value, index) => {
      const ring = ringList[index];
      if (index >= used) { value.set(0, 0, -1, 0); return; }
      value.set(ring.spot[0], ring.spot[1], ring.age, ring.much);
      water.uniforms.ringColours.value[index].set(ECHO_HUES[ring.hue % ECHO_HUES.length]);
    });
  }

  const colour = new THREE.Color();
  function draw(t) {
    const shot = shotAt(t);
    const event = eventAt(t);
    const age = event ? t - event.from : 0;
    const at = song.at(t);
    const beat = beatPulse(t);
    const landName = event?.kind === "sky" ? "night" : event?.kind === "wave" ? "coral" : landAt(t);
    const land = LANDS[landName];

    // 1. The air of the moment
    const way = V(...land.sunWay).normalize();
    for (const [name, value] of [["top", land.top], ["mid", land.mid], ["low", land.low], ["sun", land.sun]]) sky.uniforms[name].value.set(value);
    sky.uniforms.sunWay.value.copy(way);
    sky.uniforms.clouds.value = land.clouds;
    sky.uniforms.stars.value = land.stars;
    sky.uniforms.drift.value = t * 0.006;
    sky.uniforms.flash.value = beat * 0.25 + (event?.kind === "cathedral" && age > cathedral.BELL ? Math.exp(-(age - cathedral.BELL) * 1.5) : 0);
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
    const [from, to, fov] = VIEWS[shot.view](t - shot.from);
    camera.position.set(...from);
    camera.up.set(0, 1, 0);
    camera.fov = fov - at.kick * 1.4;
    camera.lookAt(...to);
    if (event?.kind === "sky") camera.rotateZ(smooth(0.4, 4.4, age) * Math.PI * (1 - smooth(10.4, event.to - event.from - 0.2, age)));
    camera.position.y += Math.sin(t * 2 * Math.PI * song.tempo / 240) * 0.12;
    camera.updateMatrixWorld(true);
    sky.mesh.position.copy(camera.position);

    // 3. The plate and its grains: each kick throws them into the next pattern
    const count = kicks.findLastIndex((hit) => hit.t <= t) + 1;
    const list = PATTERNS[landAt(t)];
    grains.uniforms.from.value.set(...list[Math.max(0, count - 1) % list.length]);
    grains.uniforms.to.value.set(...list[count % list.length]);
    grains.uniforms.share.value = count ? clamp((t - kicks[count - 1].t) / 0.3) : 1;
    grains.uniforms.sunWay.value.copy(way);
    grains.uniforms.sun.value.set(land.sun);
    grains.uniforms.sky.value.set(land.sky);
    grains.uniforms.tintB.value.set(ECHO_HUES[1 + count % 6]);
    grains.uniforms.glow.value = beat * 0.16 + (landName === "night" ? 0.14 : 0);
    const isWave = event?.kind === "wave";
    plate.visible = !isWave;
    heart.intensity = landName === "night" || landName === "cave" ? 120 + beat * 160 : 30 + beat * 60;

    // 4. The world
    const isHarbour = landAt(t) === "dawn";
    harbour.visible = isHarbour;
    cave.group.visible = landName === "cave" && !event;
    cave.show(beat);
    sea.mesh.visible = landName === "sea";
    sea.uniforms.now.value = t;
    sea.uniforms.shine.value = smooth(snap(63) - 0.1, snap(63) + 2, t);
    pipes.group.visible = !cave.group.visible && !event;
    const endShare = smooth(endFrom, song.seconds - 1, t);
    pipes.show(t, song, endShare * 1.15);
    choir.group.visible = !isWave && !(event?.kind === "cathedral");
    const lastVoice = voices.findLastIndex((hit) => hit.t <= t);
    const sings = smooth(snap(10.9) - 0.5, snap(10.9), t);
    choir.show((number) => {
      let value = 0;
      for (let step = lastVoice; step > lastVoice - 7 && step >= 0; step -= 1) {
        if ((step * 5) % 12 === number) value = Math.max(value, Math.exp(-(t - voices[step].t) * 2.6));
        if (((step - 1) * 5 + 12) % 12 === number) value = Math.max(value, Math.exp(-Math.max(0, t - voices[step].t - ECHO) * 3) * (t - voices[step].t > ECHO ? 0.5 : 0));
      }
      return value * sings * (0.4 + at.mid * 1.1);
    }, smooth(endFrom + 1, song.seconds, t));
    crystals.visible = !isWave && event?.kind !== "cathedral" && !(landName === "cave");
    moon.visible = landName === "night" && !isWave;
    const moonAt = event?.kind === "sky" ? V(-6, 74, -110) : V(-22, 46 + Math.sin(t * 0.5) * 0.8, -112);
    moon.position.copy(moonAt);
    moon.rotation.set(event?.kind === "sky" ? 0.55 : 0.1, Math.sin(t * 0.23) * 0.25, Math.sin(t * 0.31) * 0.1);
    moon.scale.setScalar(event?.kind === "sky" ? 1.6 : 1.25);

    wave.group.visible = isWave;
    if (isWave) wave.show(t, age + 0.3, ECHO);
    cathedral.group.visible = event?.kind === "cathedral";
    if (cathedral.group.visible) cathedral.show(age, beat);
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
    const steps = shot.guest === "steps" ? guests.steps(t - shot.from) : [];
    water.uniforms.steps.value.forEach((value, index) => value.set(...(steps[index] ?? [0, 0, 0, 0])));
    guests.show(event || t > BREATH && t < BREATH + 4 ? "" : shot.guest, t, ECHO);

    stage.render(t, at.kick * 0.12 + at.drop * 0.25);
  }

  return {draw, shots, eventList};
}
