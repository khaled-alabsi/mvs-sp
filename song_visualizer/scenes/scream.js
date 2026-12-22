// A colossus of black glass screams in a thunderstorm on a stone plain, under a sky that is a dome of dark glass. Her gang stands round
// her: towers of loudspeakers, each listening to one frequency, and punks who jump on the beat. Her mouth is shut by iron bands; they burst
// one after another, then she screams, and the scream can be seen. In the loudest parts the sky breaks like glass, the earth shakes, or her
// voice becomes a blade that cuts the mountains. Every movement starts or ends on a beat of `song.buildPulse()`.
import * as THREE from "three";
import {buildBeads, buildBlade, buildBolts, buildBreath, buildFilm, buildGuests, buildRain, buildRings} from "../kit/scream-fx.js";
import {buildCrowd, buildTowers} from "../kit/scream-gang.js";
import {NOISE} from "../kit/scream-glsl.js";
import {buildColossa, MOUTH_AT} from "../kit/scream-head.js";
import {STORM, buildDome} from "../kit/scream-sky.js";
import {WAVES, buildGrass, buildLandUniforms, buildMountains, buildPlain, buildPlinth, buildSlabs, buildStones, quakeHigh} from "../kit/scream-world.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks} from "../kit/stage.js";

const SIZE = 150;                        // world units for one unit of the human form: her head is about 40 high
const FOOT = 1.43;                       // the height of the form that stands at FOOT_AT
const FOOT_AT = 4;
const EVENTS = ["skybreak", "earthshake", "voice"];
const SLOT_S = 19;                       // a long loud part is cut into events of about this length
const CALM_BEATS = 12;
const LOUD_BEATS = 8;
const GUESTS = ["mic", "crows", "poster", "watcher", "rain"];
const TALL_FOV = 1.3;
const UP = new THREE.Vector3(0, 1, 0);
const SKY_PINK = new THREE.Color(0xff7ac0);
const NEAR_HER = new Set(["front", "three", "chin", "eye", "lips", "mohawk", "profile"]);

// Which view stands how far from her: two of one kind never follow each other
const FAR = {eye: 0, lips: 0, throat: 0, chin: 0, mic: 0, front: 1, three: 1, profile: 1, mohawk: 1, round: 1, watcher: 1, far: 2, above: 2, crowd: 2, tower: 2, wide: 2, sky: 2};
const CALM_VIEWS = ["front", "eye", "crowd", "three", "far", "chin", "tower", "profile", "mohawk", "wide", "lips", "round"];
const LOUD_VIEWS = ["throat", "three", "far", "chin", "crowd", "mohawk", "front", "tower", "lips", "wide", "round", "above", "profile", "sky", "eye"];
const EVENT_VIEWS = {
  skybreak: ["sky", "three", "far", "throat", "above", "chin", "crowd", "mohawk"],
  earthshake: ["wide", "chin", "above", "three", "front", "crowd", "far", "eye"],        // no tower: they fall toward such a lens
  voice: ["far", "throat", "three", "wide", "chin", "front", "above", "profile"],
};

export function buildScream({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, size.x / size.y, 0.3, 2600);
  const film = buildFilm(renderer, scene, camera);
  const pulseList = song.buildPulse();
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0]?.t ?? t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.42;
    return {number, share: clamp((t - start) / (end - start)), length: end - start, age: number < 0 ? 9 : t - start, power: number < 0 ? 0 : pulseList[number].s};
  };

  // 1. When what happens: the bands burst, then she screams; each loud part gets events of its own
  const spanList = song.findExtremeSpans().filter((span) => span.to - span.from > 6);
  const order = EVENTS.map((name) => [random(), name]).sort().map(([, name]) => name);
  const slotList = [];
  for (const span of spanList) {
    const count = Math.max(1, Math.round((span.to - span.from) / SLOT_S), spanList.length === 1 && span.to - span.from > 14 ? 2 : 1);
    const marks = Array.from({length: count + 1}, (_, i) => findBeat(mix(span.from, span.to, i / count)));
    for (let i = 0; i < count; i += 1) slotList.push({from: marks[i], to: marks[i + 1], name: order[slotList.length % order.length]});
  }
  const firstLoud = slotList[0]?.from ?? song.seconds * 0.6;
  const breakEnd = findBeat(Math.max(8, Math.min(song.seconds * 0.4, firstLoud - 6)));
  const breakStart = findBeat(Math.max(4, Math.min(song.seconds * 0.25, breakEnd - 10)));
  // the order in which the five bands go: the slanting one, the upper one, the chin's, the lower lip's, the middle one last
  const bands = [];
  [4, 0, 3, 2, 1].forEach((band, i) => { bands[band] = findBeat(mix(breakStart, breakEnd, i / 4)); });
  const slotAt = (t) => slotList.find((slot) => t >= slot.from && t < slot.to);
  const eventAt = (t, name) => slotList.findLast((slot) => slot.name === name && t >= slot.from && t < slot.to + 0.01);
  const loudAt = (t) => slotList.reduce((most, slot) => Math.max(most, smooth(slot.from - 0.4, slot.from + 0.3, t) * smooth(slot.to + 0.8, slot.to - 0.2, t)), 0);
  const calmAt = (t) => !slotAt(t) && (t < breakStart || song.read(song.intensity, t) < 0.53);

  // 2. The land
  const sky = {now: {value: 0}, flash: {value: 0}, loud: {value: 0}, beat: {value: 0}, flashAt: {value: new THREE.Vector3(0, 0.4, -1)}};
  const land = buildLandUniforms(sky);
  const dome = buildDome(random, sky);
  const plain = buildPlain(land);
  const plinth = buildPlinth(random, land);
  const slabs = buildSlabs(random, land);
  const mountains = buildMountains(random, land);
  const grass = buildGrass(random, land);
  const stones = buildStones(random, land);
  scene.add(dome.group, plain, plinth, slabs.group, mountains.group, grass, stones.mesh);

  // 3. The colossus
  const colossa = buildColossa(random);
  const holder = new THREE.Group(), body = new THREE.Group();
  body.add(colossa.group);
  body.scale.setScalar(SIZE);
  body.position.set(0, FOOT_AT - FOOT * SIZE, -0.02 * SIZE);
  const NECK = (1.64 - FOOT) * SIZE + FOOT_AT;            // she bows and lifts her head about this height
  body.position.y -= NECK;
  holder.position.y = NECK;
  holder.add(body);
  scene.add(holder);
  const inForm = (x, y, z, into) => colossa.group.localToWorld(into.set(x, y, z));

  // 4. The gang
  const towers = buildTowers(random);
  const crowd = buildCrowd(random, sky);
  const guests = buildGuests(random, sky);
  scene.add(towers.group, crowd.group, guests.group);
  const frontTowers = towers.list.filter((tower) => tower.home.z > 20);

  // 5. Light: the storm itself as the surroundings, a cold key, pink from one side and yellow from the other, lightning
  const mirrored = new THREE.Scene();
  mirrored.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 40), new THREE.ShaderMaterial({uniforms: sky, side: THREE.BackSide,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${STORM} varying vec3 vDir;
      void main() { vec3 d = normalize(vDir); vec3 colour = storm(d) * 0.9;
        colour += vec3(0.7, 0.8, 1.0) * pow(max(0.0, dot(d, normalize(vec3(-0.35, 0.75, 0.55)))), 24.0) * 2.2;
        for (int i = 0; i < 5; i++) { float turn = float(i) * 1.26 + 0.4; vec3 at = normalize(vec3(sin(turn), 0.12 + 0.08 * float(i % 2), cos(turn)));
          colour += (i % 2 == 0 ? vec3(1.0, 0.08, 0.45) : vec3(1.0, 0.66, 0.03)) * pow(max(0.0, dot(d, at)), 90.0) * 3.0; }
        gl_FragColor = vec4(colour, 1.0); }`})));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.01, 0.1, 100).texture;
  const hemi = new THREE.HemisphereLight(0x8c98c8, 0x241626, 0.8);
  const key = new THREE.DirectionalLight(0xdbe4ff, 1.5);
  key.position.set(-70, 130, 120);
  key.target.position.set(0, 25, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -125, right: 125, top: 125, bottom: -125, near: 20, far: 420});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.5;
  const pink = new THREE.DirectionalLight(0xff2a86, 2.2);
  pink.position.set(-120, 22, -30);
  const gold = new THREE.DirectionalLight(0xffb618, 1.8);
  gold.position.set(120, 18, -45);
  const flashLight = new THREE.DirectionalLight(0xcdd8ff, 0);
  const mouthLight = new THREE.PointLight(0xff3a90, 0, 150, 1.1);
  const throatLight = new THREE.PointLight(0xffa040, 0, 30, 1.0);
  scene.add(hemi, key, key.target, pink, gold, flashLight, mouthLight, throatLight);

  // 6. What flies
  const rings = buildRings();
  const bolts = buildBolts(random);
  const rain = buildRain(random);
  const beads = buildBeads(random);
  const breath = buildBreath(random);
  const blade = buildBlade();
  scene.add(rings.group, bolts.group, rain.lines, beads.points, breath.points, blade.group);
  beads.uniforms.high.value = breath.uniforms.high.value = size.y;

  // lightning: in the loud parts on every fourth beat, else now and then on an eighth
  const strikeList = [];
  pulseList.forEach(({t}, number) => {
    const isWild = Boolean(slotAt(t));
    if (number % (isWild ? 4 : 8) !== 2 || (!isWild && random() < 0.45)) return;
    strikeList.push({t, tower: Math.floor(random() * towers.list.length), variant: Math.floor(random() * 7)});
  });

  const sparkList = [];
  const lip = (y, turn) => ({x: Math.sin(turn) * 0.09 * SIZE, y: (y - FOOT) * SIZE + FOOT_AT, z: (0.06 + Math.cos(turn) * 0.11 - 0.02) * SIZE});
  bands.forEach((t, number) => {
    for (const turn of [-0.9, -0.3, 0, 0.3, 0.9]) sparkList.push({...lip(1.69 + (number % 3) * 0.014, turn), t, colour: number % 2 ? 0xffc21a : 0xff3d8c, count: turn === 0 ? 420 : 90, speed: turn === 0 ? 78 : 42, life: 1.1, size: 1.0});
  });
  for (const {t, tower} of strikeList) {
    const {home, height} = towers.list[tower];
    sparkList.push({x: home.x, y: height + 1, z: home.z, t, colour: 0xbfd0ff, count: 110, speed: 48, life: 0.9, size: 1.2});
  }
  for (const slot of slotList) {
    if (slot.name !== "earthshake") continue;
    towers.list.forEach((tower, n) => {
      const t = findBeat(slot.from + 2.4 + n * 0.21) + 1.1;
      for (let k = 0; k < 3; k += 1) sparkList.push({x: tower.home.x + (random() - 0.5) * 24, y: 2, z: tower.home.z + (random() - 0.5) * 24, t: t + k * 0.05, colour: k ? 0x8a8494 : 0xff5a9a, count: 150, speed: 36, life: 1.6, size: 4, lift: 0.7});
    });
  }
  const sparks = buildSparks(sparkList, random, {drag: 1.8, fall: 20});
  scene.add(sparks);

  // 7. The views: another one every eight or twelve beats, never twice from the same distance, one guest in the calm ones
  const startList = [0];
  let count = 0;
  pulseList.forEach(({t}) => {
    const slot = slotAt(t);
    const isSlotStart = slotList.some((item) => Math.abs(item.from - t) < 0.01);
    count += 1;
    if (t > 1.5 && (isSlotStart || count >= (slot || (t > breakEnd && !calmAt(t)) ? LOUD_BEATS : CALM_BEATS))) {
      if (!isSlotStart && slotList.some((item) => item.from - t > 0 && item.from - t < 1.6)) return;
      startList.push(t);
      count = 0;
    }
  });
  // one view begins a moment after the last band has gone, as she first opens wide
  const firstScream = findBeat(breakEnd + 1.3);
  if (!slotAt(firstScream)) {
    for (let i = startList.length - 1; i > 0; i -= 1) if (Math.abs(startList[i] - firstScream) < 2.4) startList.splice(i, 1);
    startList.push(firstScream);
    startList.sort((one, two) => one - two);
  }
  const bags = new Map();
  const shotList = [];
  let lastGuest = "", guestBag = [];
  startList.forEach((t, number) => {
    const end = startList[number + 1] ?? song.seconds;
    const slot = slotAt(t + 0.05);
    const before = shotList.at(-1)?.name;
    const isBursting = bands.some((burst) => burst >= t - 0.1 && burst < end - 0.3);
    const kind = slot ? slot.name : isBursting ? "burst" : t < breakEnd ? "calm" : calmAt(t + 0.1) ? "calm" : "loud";
    const names = slot ? EVENT_VIEWS[slot.name] : kind === "burst" ? ["lips", "front", "three"] : kind === "calm" ? CALM_VIEWS.filter((name) => t > breakEnd || name !== "lips") : LOUD_VIEWS;
    if (!bags.get(kind)?.length) bags.set(kind, slot ? [...names] : names.map((name) => [random(), name]).sort().map(([, name]) => name));
    const bag = bags.get(kind);
    let at = bag.findIndex((name) => name !== before && (before === undefined || FAR[name] !== FAR[before]));
    if (at < 0) at = bag.findIndex((name) => name !== before);
    let name = bag.splice(Math.max(0, at), 1)[0];
    let guest = "";
    // the first view after the last band has gone is from inside her throat, out into the storm
    if (number === 0) name = "far";
    else if (!slot && t === firstScream) name = "throat";
    else if (kind === "calm") {
      if (!guestBag.length) guestBag = GUESTS.map((item) => [random(), item]).sort().map(([, item]) => item);
      const next = guestBag.findIndex((item) => item !== lastGuest);
      guest = guestBag.splice(Math.max(0, next), 1)[0];
      lastGuest = guest;
      if (guest === "mic" || guest === "watcher") name = guest;
      else if (guest === "crows" && ["eye", "lips", "tower"].includes(name)) name = "mohawk";
      else if ((guest === "poster" || guest === "rain") && ["eye", "lips"].includes(name)) name = guest === "poster" ? "three" : "crowd";
    }
    shotList.push({t, name, guest, side: random() < 0.5 ? -1 : 1, tower: 1 + Math.floor(random() * (towers.list.length - 2))});
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // 8. How she stands and sounds at a moment
  const jawAt = (t) => {
    const beat = beatAt(t);
    const punch = beat.power * Math.exp(-beat.age * 7);
    const loud = clamp((song.read(song.intensity, t) - 0.32) / 0.4);
    const early = smooth(breakStart, breakEnd, t) * 0.13 * (0.5 + punch);
    const wild = loudAt(t);
    const shouting = mix(0.3 + loud * 0.42 + punch * 0.32, 0.84 + punch * 0.2, wild);
    return clamp(mix(early, shouting, smooth(breakEnd - 0.1, breakEnd + 0.25, t)) * smooth(song.seconds, song.seconds - 0.8, t));
  };
  const yawAt = (t) => {
    const slot = eventAt(t, "voice") ?? slotList.find((item) => item.name === "voice" && t >= item.to && t < item.to + 1.5);
    if (!slot) return 0;
    const long = slot.to - slot.from;
    if (t >= slot.to) return mix(1.15, 0, smooth(slot.to, slot.to + 1.5, t));
    const share = clamp((t - slot.from - 1.6) / (long - 1.8));
    // one slow sweep to the far side and back again, faster on the way back
    const sweep = share < 0.62 ? mix(-1.15, 1.15, share / 0.62) : mix(1.15, -0.6, smooth(0.62, 0.88, share)) + 1.75 * smooth(0.9, 1, share);
    return mix(0, sweep, smooth(slot.from, slot.from + 1.6, t));
  };
  // when the blade first passed a mountain at `turn`
  const cutList = new Map();
  const cutAt = (slot) => (turn) => {
    if (!slot) return Infinity;
    const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(angle) > 1.15) return Infinity;
    const id = `${slot.from} ${angle.toFixed(3)}`;
    if (!cutList.has(id)) {
      const long = slot.to - slot.from;
      cutList.set(id, slot.from + 1.6 + ((angle + 1.15) / 2.3) * 0.62 * (long - 1.8));
    }
    return cutList.get(id);
  };

  const eye = new THREE.Vector3(), look = new THREE.Vector3(), mouth = new THREE.Vector3(), way = new THREE.Vector3(), spot = new THREE.Vector3(), other = new THREE.Vector3();
  let fov = 40;
  const view = (x, y, z, lx, ly, lz, angle) => { eye.set(x, y, z); look.set(lx, ly, lz); fov = angle; };
  const VIEWS = {
    front: ({side}, s) => view(side * (28 - s * 4), 38 + s * 1.5, 158 - s * 5, 0, 50, 0, 36),
    three: ({side}, s) => view(side * (92 - s * 4), 58 - s, 104 + s * 3, 0, 52, 4, 35),
    profile: ({side}, s) => view(side * 150, 46 + s * 2, 56 - s * 6, 0, 52, 8, 34),
    chin: ({side}, s) => view(side * (17 - s), 12 + s * 0.8, 66 - s * 1.2, 0, 51 + s * 0.6, 10, isTall ? 54 : 56),
    eye: ({side}, s) => view(side * (22 - s * 1.8), 58, 56 - s * 1.4, side * 2, 56.5, 14, isTall ? 30 : 22),
    lips: ({side}, s) => view(side * (26 - s * 2.2), 36 + s * 0.6, 68 - s * 1.4, 0, 44, 19, isTall ? 34 : 29),
    mohawk: ({side}, s) => view(side * (66 - s * 3), 96 - s * 1.6, -38 + s * 13, 0, 67, 6, 46),
    round: ({side}, s) => { const turn = side * (0.75 + s * 0.2); view(Math.sin(turn) * 122, 66, Math.cos(turn) * 122, 0, 52, 0, 40); },
    far: ({side}, s) => view(side * (88 - s * 3), 13 + s * 0.6, 262 - s * 5, 0, isTall ? 70 : 64, 0, 40),
    above: ({side}, s) => view(side * (96 - s * 5), 236 - s * 5, 196 - s * 5, 0, 18, 0, 40),
    crowd: ({side}, s) => view(side * (25 - s * 1.5), 6.5 + s * 0.5, 138 - s * 4, 0, 40, 0, 46),
    wide: ({side}, s) => view(side * (142 - s * 5), 66 + s * 2, 158 - s * 4, 0, 36, 0, 42),
    sky: ({side}, s) => view(side * (36 - s * 2), 9, 168 - s * 3, 0, isTall ? 92 : 82, -20, 58),
    mic: (_, s) => view(4 + s * 0.45, 7.5 + s * 0.15, 111 - s * 0.7, isTall ? 8 : 2, 19, 60, 46),
    watcher: (_, s) => view(-15 + s * 0.4, 5.5, 108 - s * 0.7, isTall ? -7 : -2, 21, 50, 46),
    // close along the cones of one tower in front, with her behind it
    tower: ({tower}, s) => {
      const {home, height} = frontTowers[tower % frontTowers.length];
      const outward = Math.sign(home.x);
      eye.set(home.x + outward * (9 - s * 0.5), 4 + s * 3, home.z + 33 - s * 0.8);
      look.set(home.x * 0.62, height * 0.55 + s * 1.2, home.z * 0.62);
      fov = 52;
    },
    throat: (_, s) => {
      inForm(0.003, 1.706, 0.074 + s * 0.005, eye);
      inForm(0, 1.678, 0.3, look);
      fov = isTall ? 58 : 62;
    },
  };

  const readTip = (t) => (tower, n) => {
    const slot = eventAt(t, "earthshake");
    if (!slot) return 0;
    const fallen = findBeat(slot.from + 2.4 + n * 0.21);
    const rises = slot.to - 3.4 + n * 0.09;
    return clamp((t - fallen) / 1.1) ** 2.2 * (1 - smooth(rises, rises + 1.8, t)) - (t > fallen + 1.1 && t < fallen + 1.6 ? Math.sin((t - fallen - 1.1) * Math.PI * 2) * 0.05 : 0);
  };

  return {draw(t, now) {
    const beat = beatAt(t);
    const punch = beat.power * Math.exp(-beat.age * 6);
    const loud = loudAt(t);
    const shot = shotAt(t);
    const since = t - shot.t;
    const isCalm = calmAt(t);
    const screams = smooth(breakEnd - 0.1, breakEnd + 0.3, t);
    const jaw = jawAt(t);
    const breaking = eventAt(t, "skybreak"), shaking = eventAt(t, "earthshake"), cutting = eventAt(t, "voice");

    // 1. The sky and the lightning
    sky.now.value = t;
    sky.loud.value = loud;
    sky.beat.value = punch;
    let flash = 0, struck = null;
    const strikes = [];
    for (const strike of strikeList) {
      const age = t - strike.t;
      if (age < 0 || age > 0.8) continue;
      const tower = towers.list[strike.tower];
      strikes.push({age, at: spot.clone().set(tower.home.x, tower.height + 1, tower.home.z), variant: strike.variant});
      const own = Math.exp(-age * 7) * (age > 0.08 && age < 0.12 ? 0.3 : 1);
      if (own > flash) { flash = own; struck = tower; }
    }
    sky.flash.value = flash;
    if (struck) {
      sky.flashAt.value.set(struck.home.x, 150, struck.home.z).normalize();
      flashLight.position.set(struck.home.x, 110, struck.home.z);
    }
    flashLight.intensity = flash * 3.4;
    bolts.show(strikes);
    const breakAge = breaking ? t - breaking.from - 0.3 : -1;
    dome.show({age: breakAge, heal: breaking ? smooth(breaking.to - 1.8, breaking.to - 0.1, t) : 0});
    const open = breaking ? smooth(2, 5, breakAge) * (1 - smooth(breaking.to - 1.8, breaking.to - 0.1, t)) : 0;

    // 2. The plain
    const quake = shaking ? smooth(shaking.from, shaking.from + 0.9, t) * smooth(shaking.to, shaking.to - 2, t) : 0;
    const quakeAge = shaking ? t - shaking.from : 0;
    land.quake.value = quake;
    land.quakeAge.value = quakeAge;
    land.split.value = quake * (0.75 + punch * 0.5);
    const lift = (x, z) => (quake ? quakeHigh(x, z, quakeAge, quake) : 0);
    // the waves of the scream: one for each beat of the last second
    const waves = [];
    for (let number = beat.number; number >= 0 && waves.length < WAVES; number -= 1) {
      const pulse = pulseList[number];
      const age = t - pulse.t;
      if (age > 1.5) break;
      if (pulse.t < breakEnd - 0.05 || (calmAt(pulse.t) && number % 2)) continue;
      const wild = loudAt(pulse.t + 0.1);
      waves.push({age, power: pulse.s * (0.55 + wild * 0.6), colour: ["#ff2f8e", "#ffc414", "#b9ccff"][number % 3]});
    }
    for (let i = 0; i < WAVES; i += 1) {
      land.waveAge.value[i] = waves[i]?.age ?? 99;
      land.wavePower.value[i] = waves[i]?.power ?? 0;
    }
    slabs.show(t, {age: quakeAge, power: quake, beat: punch});
    mountains.show(t, cutAt(slotList.findLast((slot) => slot.name === "voice" && t >= slot.from && t < slot.to + 0.01)));

    // 3. The colossus
    const tiltBack = breaking ? smooth(breaking.from - 0.1, breaking.from + 0.5, t) * smooth(breaking.to, breaking.to - 1.5, t) : 0;
    holder.rotation.set(-tiltBack * 0.2 - punch * screams * 0.022 + (1 - screams) * 0.02, yawAt(t) * 0.82 + Math.sin(t * 0.23) * 0.04 * (1 - loud), Math.sin(t * 0.7) * 0.012 * screams, "YXZ");
    const wake = 0.42 + 0.58 * smooth(breakStart - 6, breakEnd, t) + punch * 0.25;
    const glow = clamp(jaw * 1.1 * screams + smooth(breakStart, breakEnd, t) * 0.3 + loud * 0.25);
    const isInside = shot.name === "throat";                  // from inside, her own light is close to the lens: it is turned down
    colossa.show({t, jaw, sneer: clamp(jaw * 1.2), bands, beat: isInside ? punch * 0.4 : punch, bass: now.bass, glow: isInside ? glow * 0.22 : glow, wake});
    holder.updateMatrixWorld(true);
    towers.group.updateMatrixWorld(true);
    inForm(MOUTH_AT.x, MOUTH_AT.y - jaw * 0.008, MOUTH_AT.z, mouth);
    way.set(0, 0, 1).applyQuaternion(holder.quaternion).normalize();
    mouthLight.position.copy(mouth).addScaledVector(way, 8);
    mouthLight.intensity = screams * jaw * (130 + punch * 260);
    land.mouthLight.value = screams * jaw * (0.3 + punch * 0.6);
    inForm(0, 1.69, 0.11, throatLight.position);
    throatLight.intensity = jaw * (10 + punch * 22) * (isInside ? 0.25 : 1);
    if (isInside) mouthLight.intensity *= 0.2;
    rings.show(shot.name === "throat" ? waves.map((wave) => ({...wave, power: wave.power * 0.5, age: wave.age + 0.12})) : waves.map((wave) => ({...wave, power: wave.power * jaw})), mouth, way);

    // 4. The gang
    const fallAt = readTip(t);
    towers.show(t, {level: (band) => clamp(song.bandAt(t, band * 0.92 + 0.02) * (0.9 + punch * 0.25)), beat: punch, kick: now.kick, fallAt, lift});
    crowd.show(t, {beatShare: beat.share, beatLength: beat.length, power: clamp(beat.power * (0.3 + screams * 0.7 + loud * 0.5)), number: beat.number, lift});
    guests.show(t, {guest: shot.guest, since, beat: punch, level: now.loud});

    // 5. What flies
    rain.uniforms.upward.value = shot.guest === "rain" ? 1 : 0;
    rain.uniforms.way.value = shot.guest === "rain" ? t * 30 + now.way * 8 : t * 62 + now.way * 14;
    rain.uniforms.power.value = shot.name === "throat" ? 0 : shot.guest === "rain" ? 0.07 + now.high * 0.1 : 0.05 + loud * 0.04 + flash * 0.3;
    rain.uniforms.tint.value.set(shot.guest === "rain" ? 0xff9ad0 : 0x9fb4e0);
    rain.uniforms.length_.value = shot.guest === "rain" ? 3.2 : 2.2 + now.intensity * 3;
    beads.uniforms.now.value = t;
    beads.uniforms.power.value = shot.guest === "rain" ? 1 : isCalm ? 0.35 : 0;
    breath.uniforms.now.value = t;
    breath.uniforms.from.value.copy(mouth).addScaledVector(way, 2);
    breath.uniforms.way.value.copy(way);
    breath.uniforms.power.value = screams * jaw * (0.3 + loud * 0.6 + punch * 0.4) * (shot.name === "throat" ? 0.25 : 1);
    sparks.show(t);
    const bladeOn = cutting ? smooth(cutting.from + 1.5, cutting.from + 1.75, t) * smooth(cutting.to, cutting.to - 0.5, t) : 0;
    blade.group.visible = bladeOn > 0.01;
    if (blade.group.visible) {
      blade.group.position.copy(mouth);
      blade.group.quaternion.setFromUnitVectors(other.set(1, 0, 0), spot.set(way.x, -0.045, way.z).normalize());
      blade.group.scale.set(1, bladeOn * (1 + punch * 0.5), bladeOn);
      blade.uniforms.now.value = t;
      blade.uniforms.power.value = bladeOn * (0.7 + punch * 0.35) * (isInside ? 0.14 : 1);
      mouthLight.intensity += (isInside ? 0 : 350) * bladeOn;
    }

    // 6. The camera
    VIEWS[shot.name](shot, Math.min(since, 9));
    // the close views turn with her head
    if (NEAR_HER.has(shot.name)) {
      const turned = holder.rotation.y * 0.85;
      eye.applyAxisAngle(UP, turned);
      look.applyAxisAngle(UP, turned);
    }
    const shake = (screams * punch * (0.25 + loud * 0.55) + quake * 0.7 + (breaking && breakAge > 0 ? Math.exp(-Math.abs(breakAge - 2.2) * 2) : 0) * 1.3 + now.kick * 0.12) * (shot.name === "throat" ? 0.12 : 1);
    const reach = eye.distanceTo(look) / 140;
    eye.x += Math.sin(t * 47) * shake * reach;
    eye.y += Math.sin(t * 59 + 1) * shake * reach;
    if (shot.name !== "throat") eye.y = Math.max(eye.y, lift(eye.x, eye.z) + 3.5);
    camera.position.copy(eye);
    camera.up.copy(UP);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.8) * 0.01 + (quake + loud * 0.3) * Math.sin(t * 2.6) * 0.022);
    camera.fov = (isTall && shot.name !== "throat" ? Math.min(88, fov * TALL_FOV) : fov) * (1 - punch * screams * 0.028 - now.kick * 0.008);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // after the camera has its place for this moment: nothing may depend on the picture drawn before
    stones.show(t, {lift: screams * clamp(0.12 + loud * 0.9 + (now.intensity - 0.45) * 0.6), beat: punch, lens: camera.position});
    // one who, or a slab that, would stand right before the lens is left out
    for (const slab of slabs.list) if (Math.hypot(slab.x - eye.x, slab.z - eye.z) < 34 && eye.y < 40) slab.mesh.visible = false;
    for (const one of crowd.list) if ((one.x - eye.x) ** 2 + (one.z - eye.z) ** 2 < 420 && eye.y < 22) one.mesh.setMatrixAt(one.number, new THREE.Matrix4().makeScale(0, 0, 0));

    // 7. The bending of the air round each wave
    const tangent = Math.tan((camera.fov * Math.PI) / 360);
    film.bend.forEach((ring, i) => {
      const wave = waves[i];
      ring.set(0, 0, 0, 0);
      if (!wave || shot.name === "throat") return;
      const far = 3 + wave.age * 105;
      spot.copy(mouth).addScaledVector(way, far);
      const distance = -other.copy(spot).applyMatrix4(camera.matrixWorldInverse).z;
      if (distance < 25) return;
      spot.project(camera);
      ring.set(spot.x * 0.5 + 0.5, spot.y * 0.5 + 0.5, (5.5 + far * 0.5) / (distance * 2 * tangent), wave.power * jaw * Math.exp(-wave.age * 3) * smooth(25, 60, distance));
    });

    hemi.intensity = 0.8 + open * 0.8 + flash * 0.8;
    hemi.color.set(0x8c98c8).lerp(SKY_PINK, open);
    pink.intensity = 2.0 + punch * screams * 1.3 + open * 0.8;
    gold.intensity = 1.8 + now.snare * 1.4 + open;
    key.intensity = shot.name === "throat" ? 0.3 : 1.5 + flash * 0.8;
    film.bloom.strength = (isInside ? 0.22 : 0.38) + (breaking ? Math.exp(-Math.abs(breakAge - 2.2) * 2.5) * 0.5 : 0) + (cutting ? bladeOn * 0.12 : 0);
    film.render(t, screams * punch * loud * 0.55 + quake * punch * 0.4, (shot.name === "above" ? 0.34 : 0.1) + flash * 0.05);
  }};
}
