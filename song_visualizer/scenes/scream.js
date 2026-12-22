// A colossus of white marble and clear crystal screams in a thunderstorm on a stone plain, under a sky that is a dome of dark glass. Her
// gang stands round her: towers of loudspeakers, each listening to one frequency, and punks who jump on the beat. Her lips are closed
// under a thin skin of glass; cracks of light run over it on five moments, it bursts, and she screams: the blast bends the air, flattens
// the grass, leans towers and crowd back and tears the clouds open. In the loudest parts the sky breaks like glass, the earth shakes, or
// her voice becomes a blade that cuts the mountains, each in its own colour. Every movement starts or ends on a beat of `song.buildPulse()`.
import * as THREE from "three";
import {buildBeads, buildBlade, buildBolts, buildBreath, buildCone, buildDust, buildFilm, buildGuests, buildRain, buildRings} from "../kit/scream-fx.js";
import {buildCrowd, buildTowers} from "../kit/scream-gang.js";
import {NOISE} from "../kit/scream-glsl.js";
import {buildColossa, MOUTH_AT} from "../kit/scream-head.js";
import {STORM, buildDome} from "../kit/scream-sky.js";
import {WAVES, buildGrass, buildLandUniforms, buildMountains, buildPlain, buildPlinth, buildSlabs, buildStones, quakeHigh, ridgeList} from "../kit/scream-world.js";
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

// the two colours of the light: pink and yellow in the quiet parts, and one pair for each kind of loud part
const TONES = {
  calm: [new THREE.Color(1, 0.06, 0.4), new THREE.Color(1, 0.72, 0.03)],
  chorus: [new THREE.Color(1, 0.85, 0.02), new THREE.Color(1, 0.42, 0)],
  skybreak: [new THREE.Color(0.02, 0.72, 1), new THREE.Color(0.35, 0.7, 1)],
  earthshake: [new THREE.Color(1, 0.025, 0.02), new THREE.Color(1, 0.28, 0)],
  voice: [new THREE.Color(0.42, 0.07, 1), new THREE.Color(0.72, 0.45, 1)],
};

// Which view stands how far from her: two of one kind never follow each other
const FAR = {eye: 0, lips: 0, throat: 0, mouth: 0, cone: 0, mic: 0, chin: 1, under: 1, threeclose: 1, sideclose: 1,
             front: 2, three: 2, profile: 2, mohawk: 2, round: 2, watcher: 2, far: 3, above: 3, crowd: 3, tower: 3, wide: 3, sky: 3, behind: 3, ride: 3, skyhigh: 3, side: 3, cut: 3};
const NEAR_HER = new Set(["front", "three", "chin", "eye", "lips", "mohawk", "profile", "mouth", "under", "threeclose", "sideclose"]);
const CALM_VIEWS = ["front", "eye", "crowd", "threeclose", "far", "three", "tower", "profile", "mohawk", "wide", "lips", "round"];
const LOUD_VIEWS = ["mouth", "threeclose", "behind", "under", "ride", "throat", "sideclose", "crowd", "front", "far", "cone", "chin", "mohawk"];
const EVENT_VIEWS = {
  skybreak: ["sky", "mouth", "skyhigh", "under", "threeclose", "behind", "throat"],
  earthshake: ["side", "under", "wide", "mouth", "threeclose", "crowd", "front"],        // no tower close by: they fall
  voice: ["cut", "sideclose", "behind", "mouth", "cut", "ride", "cone", "under", "cut", "wide", "threeclose"],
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

  // 1. When what happens: the glass cracks and bursts, then she screams; each loud part gets events of its own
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
  const cracks = [0, 1, 2, 3, 4].map((i) => findBeat(mix(breakStart, breakEnd, i / 4)));
  // she bursts the glass where the next part of the song begins
  const burst = findBeat(Math.min(song.parts.find((part) => part.t >= breakEnd + 1.5)?.t ?? breakEnd + 1.3, breakEnd + 8));
  const slotAt = (t) => slotList.find((slot) => t >= slot.from && t < slot.to);
  const eventAt = (t, name) => slotList.findLast((slot) => slot.name === name && t >= slot.from && t < slot.to + 0.01);
  const weightOf = (slot, t) => smooth(slot.from - 0.4, slot.from + 0.3, t) * smooth(slot.to + 0.8, slot.to - 0.2, t);
  const loudAt = (t) => slotList.reduce((most, slot) => Math.max(most, weightOf(slot, t)), 0);
  const calmAt = (t) => !slotAt(t) && (t < burst || song.read(song.intensity, t) < 0.52);
  // how much of a chorus this moment is, after the burst and outside the events
  const hotAt = (t) => smooth(burst - 0.1, burst + 0.3, t) * smooth(0.47, 0.54, song.read(song.intensity, t));
  const toneAt = (t, which, into) => {
    into.copy(TONES.calm[which]).lerp(TONES.chorus[which], hotAt(t));
    for (const slot of slotList) into.lerp(TONES[slot.name][which], weightOf(slot, t));
    return into;
  };

  // 2. The land
  const sky = {now: {value: 0}, flash: {value: 0}, loud: {value: 0}, beat: {value: 0}, tear: {value: 0},
               flashAt: {value: new THREE.Vector3(0, 0.4, -1)}, tearAt: {value: new THREE.Vector3(0, 0.33, 0.94)},
               toneA: {value: TONES.calm[0].clone()}, toneB: {value: TONES.calm[1].clone()}};
  const land = buildLandUniforms(sky);
  const dome = buildDome(random, sky);
  const plain = buildPlain(land);
  const plinth = buildPlinth(random, land);
  const slabs = buildSlabs(random, land);
  const mountains = buildMountains(random, land);
  const grass = buildGrass(random, land);
  const stones = buildStones(random, land);
  scene.add(dome.group, plain, plinth, slabs, mountains.group, grass, stones.mesh);

  // 3. The colossus
  const colossa = buildColossa(random, sky);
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
  const towers = buildTowers(random, land);
  const crowd = buildCrowd(random, sky);
  const guests = buildGuests(random, sky);
  scene.add(towers.group, crowd.group, guests.group);
  const frontTowers = towers.list.filter((tower) => tower.home.z > 20);

  // 5. Light: the storm itself as the surroundings, a cold key, the two colours from the two sides, lightning
  const mirrored = new THREE.Scene();
  mirrored.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 40), new THREE.ShaderMaterial({uniforms: sky, side: THREE.BackSide,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${STORM} varying vec3 vDir;
      void main() { vec3 d = normalize(vDir); vec3 colour = storm(d) * 0.9;
        colour += vec3(0.7, 0.8, 1.0) * pow(max(0.0, dot(d, normalize(vec3(-0.35, 0.75, 0.55)))), 24.0) * 1.6;
        for (int i = 0; i < 5; i++) { float turn = float(i) * 1.26 + 0.4; vec3 at = normalize(vec3(sin(turn), 0.12 + 0.08 * float(i % 2), cos(turn)));
          colour += (i % 2 == 0 ? vec3(1.0, 0.08, 0.45) : vec3(1.0, 0.66, 0.03)) * pow(max(0.0, dot(d, at)), 90.0) * 2.0; }
        gl_FragColor = vec4(colour, 1.0); }`})));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.01, 0.1, 100).texture;
  const hemi = new THREE.HemisphereLight(0x8c98c8, 0x2a1c2c, 0.6);
  const key = new THREE.DirectionalLight(0xe6ecff, 1.25);
  key.position.set(-70, 130, 120);
  key.target.position.set(0, 25, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -125, right: 125, top: 125, bottom: -125, near: 20, far: 420});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.5;
  const first = new THREE.DirectionalLight(0xff2a86, 1.4);
  first.position.set(-120, 22, -30);
  const second = new THREE.DirectionalLight(0xffb618, 1.1);
  second.position.set(120, 18, -45);
  const flashLight = new THREE.DirectionalLight(0xcdd8ff, 0);
  const mouthLight = new THREE.PointLight(0xff3a90, 0, 150, 1.1);
  const throatLight = new THREE.PointLight(0xffa040, 0, 30, 1.0);
  scene.add(hemi, key, key.target, first, second, flashLight, mouthLight, throatLight);

  // 6. What flies
  const rings = buildRings();
  const bolts = buildBolts(random);
  const rain = buildRain(random);
  const beads = buildBeads(random);
  const breath = buildBreath(random);
  const blade = buildBlade();
  const cone = buildCone();
  const dust = buildDust(random);
  scene.add(rings.group, bolts.group, rain.lines, beads.points, breath.points, blade.group, cone.mesh, dust.mesh);
  beads.uniforms.high.value = breath.uniforms.high.value = size.y;

  // lightning: in the loud parts on every fourth beat, else now and then on an eighth
  const strikeList = [];
  pulseList.forEach(({t}, number) => {
    const isWild = Boolean(slotAt(t));
    if (number % (isWild ? 4 : 8) !== 2 || (!isWild && random() < 0.45)) return;
    strikeList.push({t, tower: Math.floor(random() * towers.list.length), variant: Math.floor(random() * 7)});
  });

  // splinters of glass from her lips: a few on each crack, all of them when it bursts
  const sparkList = [];
  const atLips = (turn) => ({x: turn * 5, y: (1.69 - FOOT) * SIZE + FOOT_AT + (1 - turn * turn) * 0.8, z: 21 - turn * turn * 3});
  cracks.forEach((t) => {
    for (const turn of [-0.7, 0, 0.7]) sparkList.push({...atLips(turn), t: t + 0.05, colour: 0xdff4ff, count: 45, speed: 12, life: 0.9, size: 0.55});
  });
  for (const turn of [-1, -0.5, 0, 0.5, 1]) sparkList.push({...atLips(turn), t: burst, colour: turn % 1 ? 0xffc8e4 : 0xdff4ff, count: 260, speed: 62, life: 1.3, size: 0.85});
  for (const {t, tower} of strikeList) {
    const {home, height} = towers.list[tower];
    sparkList.push({x: home.x, y: height + 1, z: home.z, t, colour: 0xbfd0ff, count: 110, speed: 48, life: 0.9, size: 1.2});
  }
  for (const slot of slotList) {
    if (slot.name !== "earthshake") continue;
    towers.list.forEach((tower, n) => {
      const t = findBeat(slot.from + 2.4 + n * 0.21) + 1.1;
      for (let k = 0; k < 3; k += 1) sparkList.push({x: tower.home.x + (random() - 0.5) * 24, y: 2, z: tower.home.z + (random() - 0.5) * 24, t: t + k * 0.05, colour: k ? 0xffa030 : 0xff3020, count: 150, speed: 36, life: 1.6, size: 2.2, lift: 0.7});
    });
    // the ground splits and spits sparks on every second beat
    pulseList.filter(({t}) => t >= slot.from && t < slot.to - 1).forEach(({t}, number) => {
      if (number % 2) return;
      const turn = random() * Math.PI * 2, far = 45 + random() * 110;
      sparkList.push({x: Math.sin(turn) * far, y: 1, z: Math.cos(turn) * far, t, colour: number % 4 ? 0xffc040 : 0xff4020, count: 80, speed: 44, life: 1.0, size: 1.1});
    });
  }
  const sparks = buildSparks(sparkList, random, {drag: 1.8, fall: 20});
  scene.add(sparks);

  // 7. The views: another one every eight or twelve beats, never twice from the same distance, one guest in the calm ones
  const startList = [0];
  let count = 0;
  pulseList.forEach(({t}) => {
    const slot = slotAt(t);
    const isSlotStart = slotList.some((item) => Math.abs(item.from - t) < 0.01 || Math.abs(item.to - t) < 0.01);       // or its end
    count += 1;
    if (t > 1.5 && (isSlotStart || count >= (slot || (t > burst && !calmAt(t)) ? LOUD_BEATS : CALM_BEATS))) {
      if (!isSlotStart && slotList.some((item) => item.from - t > 0 && item.from - t < 1.6)) return;
      startList.push(t);
      count = 0;
    }
  });
  // one view waits on her lips as the glass bursts, the next looks out of her throat
  const atBurst = findBeat(burst - 1.7), firstScream = findBeat(burst + 1.3);
  if (!slotAt(firstScream)) {
    for (let i = startList.length - 1; i > 0; i -= 1) if (startList[i] > atBurst - 2.4 && startList[i] < firstScream + 2.4) startList.splice(i, 1);
    startList.push(atBurst, firstScream);
    startList.sort((one, two) => one - two);
  }
  const bags = new Map();
  const shotList = [];
  let lastGuest = "", guestBag = [];
  startList.forEach((t, number) => {
    const end = startList[number + 1] ?? song.seconds;
    const slot = slotAt(t + 0.05);
    const before = shotList.at(-1)?.name;
    const isCracking = cracks.some((at) => at >= t - 0.1 && at < end - 0.3);
    const kind = slot ? slot.name : isCracking ? "crack" : t < burst || calmAt(t + 0.1) ? "calm" : "loud";
    const names = slot ? EVENT_VIEWS[slot.name] : kind === "crack" ? ["lips", "front", "threeclose"] : kind === "calm" ? CALM_VIEWS : LOUD_VIEWS;
    if (!bags.get(kind)?.length) bags.set(kind, slot ? [...names] : names.map((name) => [random(), name]).sort().map(([, name]) => name));
    const bag = bags.get(kind);
    // while the blade sweeps, its first view follows it to the mountains
    let at = bag.findIndex((name) => name !== before && (before === undefined || FAR[name] !== FAR[before]));
    if (slot?.name === "voice" && !shotList.some((item) => item.name === "cut" && item.t >= slot.from) && bag.includes("cut") && before !== "cut" && t > slot.from + 1) at = bag.indexOf("cut");
    if (at < 0) at = bag.findIndex((name) => name !== before);
    let name = bag.splice(Math.max(0, at), 1)[0];
    let guest = "";
    if (number === 0) name = "far";
    else if (!slot && t === atBurst) name = "lips";
    else if (!slot && t === firstScream) name = "throat";
    else if (kind === "calm") {
      if (!guestBag.length) guestBag = GUESTS.map((item) => [random(), item]).sort().map(([, item]) => item);
      const next = guestBag.findIndex((item) => item !== lastGuest);
      guest = guestBag.splice(Math.max(0, next), 1)[0];
      lastGuest = guest;
      if (guest === "mic" || guest === "watcher") name = guest;
      else if (guest === "crows" && ["eye", "lips", "tower", "threeclose"].includes(name)) name = "mohawk";
      else if ((guest === "poster" || guest === "rain") && ["eye", "lips"].includes(name)) name = guest === "poster" ? "three" : "crowd";
    }
    shotList.push({t, name, guest, side: random() < 0.5 ? -1 : 1, tower: Math.floor(random() * frontTowers.length)});
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // 8. How she stands and sounds at a moment: lips closed until the glass bursts, then wide in the loud parts
  const jawAt = (t) => {
    const beat = beatAt(t);
    const punch = beat.power * Math.exp(-beat.age * 7);
    const loud = clamp((song.read(song.intensity, t) - 0.32) / 0.4);
    const sung = mix(mix(0.16 + loud * 0.35 + punch * 0.25, 0.76 + punch * 0.22, hotAt(t)), 0.9 + punch * 0.1, loudAt(t));
    return clamp(sung * smooth(burst - 0.05, burst + 0.25, t) * smooth(song.seconds, song.seconds - 0.8, t));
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
  const flatWay = new THREE.Vector2(), toneA = sky.toneA.value, toneB = sky.toneB.value, white = new THREE.Color(1, 1, 1);
  let fov = 40;
  const view = (x, y, z, lx, ly, lz, angle) => { eye.set(x, y, z); look.set(lx, ly, lz); fov = angle; };
  const VIEWS = {
    front: ({side}, s) => view(side * (28 - s * 4), 38 + s * 1.5, 158 - s * 5, 0, 48, 0, 34),
    three: ({side}, s) => view(side * (92 - s * 4), 58 - s, 104 + s * 3, 0, 49, 4, 33),
    profile: ({side}, s) => view(side * 150, 46 + s * 2, 56 - s * 6, 0, 48, 8, 32),
    chin: ({side}, s) => view(side * (17 - s), 12 + s * 0.8, 66 - s * 1.2, 0, 48 + s * 0.6, 10, isTall ? 54 : 56),
    eye: ({side}, s) => view(side * (22 - s * 1.8), 52, 62 - s * 1.4, side * 2, 50, 14, isTall ? 30 : 23),
    lips: ({side}, s) => view(side * (24 - s * 2), 38 + s * 0.6, 72 - s * 1.4, 0, 43, 19, isTall ? 30 : 27),
    mouth: ({side}, s) => view(side * (5 - s * 0.6), 40, 106 - s * 2.4, 0, 45, 20, isTall ? 25 : 29),
    under: ({side}, s) => view(side * (13 - s), 12 + s * 0.6, 54 - s * 0.9, 0, 49, 14, 50),
    threeclose: ({side}, s) => view(side * (54 - s * 2), 55, 80 - s * 1.4, 0, 46, 12, isTall ? 30 : 36),
    sideclose: ({side}, s) => view(side * (100 - s * 2), 47, 36 - s, 0, 46, 12, isTall ? 30 : 34),
    mohawk: ({side}, s) => view(side * (66 - s * 3), 96 - s * 1.6, -38 + s * 13, 0, 63, 6, 46),
    round: ({side}, s) => { const turn = side * (0.75 + s * 0.2); view(Math.sin(turn) * 122, 66, Math.cos(turn) * 122, 0, 48, 0, 40); },
    far: ({side}, s) => view(side * (88 - s * 3), 13 + s * 0.6, 262 - s * 5, 0, isTall ? 66 : 60, 0, 40),
    above: ({side}, s) => view(side * (96 - s * 5), 236 - s * 5, 196 - s * 5, 0, 18, 0, 40),
    skyhigh: ({side}, s) => view(side * (60 + s * 4), 330 - s * 6, 230 - s * 4, 0, 10, 0, 46),
    crowd: ({side}, s) => view(side * (25 - s * 1.5), 6.5 + s * 0.5, 138 - s * 4, 0, 38, 0, 46),
    behind: ({side}, s) => view(side * (34 - s), 98 - s, -108 + s * 3, 0, 26, 96, 52),
    ride: ({side}, s) => view(side * (152 - s * 3), 30 + s, 112 + s * 6, 0, 30, 76, isTall ? 52 : 44),
    side: ({side}, s) => view(side * (228 - s * 5), 52, 76 + s * 3, 0, 14, 40, 40),
    wide: ({side}, s) => view(side * (142 - s * 5), 66 + s * 2, 158 - s * 4, 0, 34, 0, 42),
    sky: ({side}, s) => view(side * (36 - s * 2), 9, 168 - s * 3, 0, isTall ? 92 : 82, -20, 58),
    // over her head along the blade, to the mountain tops it is cutting
    cut: ({side}, s, turn) => {
      const x = Math.sin(turn), z = Math.cos(turn);
      const off = side * (isTall ? 13 : 44);
      view(-x * (90 - s * 2) + z * off, 82 - s, -z * (90 - s * 2) - x * off, x * 320, 34, z * 320, isTall ? 30 : 29);
    },
    mic: (_, s) => view(4 + s * 0.45, 7.5 + s * 0.15, 111 - s * 0.7, isTall ? 8 : 2, 19, 60, 46),
    watcher: (_, s) => view(-17 + s * 0.4, 5.5, 114 - s * 0.7, isTall ? -7 : -2, 21, 50, 46),
    // close along the cones of one tower in front, with her behind it
    tower: ({tower}, s) => {
      const {home, height} = frontTowers[tower];
      const outward = Math.sign(home.x);
      eye.set(home.x + outward * (9 - s * 0.5), 4 + s * 3, home.z + 33 - s * 0.8);
      look.set(home.x * 0.62, height * 0.55 + s * 1.2, home.z * 0.62);
      fov = 52;
    },
    // one cone of one tower fills the frame and hammers
    cone: ({tower, side}, s) => {
      const {cone: driver} = frontTowers[tower];
      look.copy(driver.at);
      eye.copy(driver.at).addScaledVector(driver.way, driver.radius * (4.6 - s * 0.12));
      eye.x += side * driver.radius * (1.1 - s * 0.1);
      eye.y += driver.radius * 0.5;
      fov = 44;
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
    const screams = smooth(burst - 0.05, burst + 0.3, t);
    const jaw = jawAt(t);
    const fierce = Math.max(hotAt(t) * 0.8, loud);
    const breaking = eventAt(t, "skybreak"), shaking = eventAt(t, "earthshake"), cutting = eventAt(t, "voice");
    const blast = screams * smooth(0.45, 0.85, jaw) * clamp(fierce * (0.72 + punch * 0.4));

    // 1. The colours, the sky and the lightning
    toneAt(t, 0, toneA);
    toneAt(t, 1, toneB);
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
    flashLight.intensity = flash * 2.6;
    bolts.show(strikes);
    const breakAge = breaking ? t - breaking.from - 0.3 : -1;
    dome.show({age: breakAge, heal: breaking ? smooth(breaking.to - 1.8, breaking.to - 0.1, t) : 0});
    const open = breaking ? smooth(2, 5, breakAge) * (1 - smooth(breaking.to - 1.8, breaking.to - 0.1, t)) : 0;

    // 2. The colossus
    const tiltBack = breaking ? smooth(breaking.from - 0.1, breaking.from + 0.5, t) * smooth(breaking.to, breaking.to - 1.5, t) : 0;
    holder.rotation.set(-tiltBack * 0.2 - punch * screams * 0.022 + (1 - screams) * 0.02, yawAt(t) * 0.82 + Math.sin(t * 0.23) * 0.04 * (1 - loud), Math.sin(t * 0.7) * 0.012 * screams, "YXZ");
    const wake = 0.42 + 0.58 * smooth(breakStart - 6, breakEnd, t) + punch * 0.25;
    const glow = clamp(jaw * 0.9 + smooth(breakStart, burst, t) * 0.35 * (1 - screams) + loud * 0.2);
    const cry = clamp(smooth(0.42, 0.85, jaw) * (0.4 + 0.6 * fierce) + punch * fierce * 0.15);
    const isInside = shot.name === "throat";                  // from inside, her own light is close to the lens: it is turned down
    colossa.show({t, jaw, cry, cracks, burst, bass: now.bass, glow: isInside ? glow * 0.22 : glow, wake});
    holder.updateMatrixWorld(true);
    inForm(MOUTH_AT.x, MOUTH_AT.y - jaw * 0.008, MOUTH_AT.z, mouth);
    way.set(0, 0, 1).applyQuaternion(holder.quaternion).normalize();
    flatWay.set(way.x, way.z).normalize();
    const bearing = Math.atan2(way.x, way.z);
    sky.tear.value = blast;
    sky.tearAt.value.set(flatWay.x, 0.33, flatWay.y).normalize();
    mouthLight.color.copy(toneA);
    mouthLight.position.copy(mouth).addScaledVector(way, 9);
    mouthLight.intensity = screams * jaw * (7 + punch * 14) * (isInside ? 0.2 : 1);
    land.mouthLight.value = screams * jaw * (0.25 + punch * 0.5);
    land.blast.value = blast;
    land.blastWay.value.copy(flatWay);
    throatLight.color.copy(toneB);
    inForm(0, 1.69, 0.11, throatLight.position);
    throatLight.intensity = screams * jaw * (10 + punch * 22) * (isInside ? 0.25 : 1);
    rings.show(isInside ? waveList(t).map((wave) => ({...wave, power: wave.power * 0.5, age: wave.age + 0.12})) : waveList(t).map((wave) => ({...wave, power: wave.power * jaw})), mouth, way);

    // 3. The plain
    const quake = shaking ? smooth(shaking.from, shaking.from + 0.9, t) * smooth(shaking.to, shaking.to - 2, t) : 0;
    const quakeAge = shaking ? t - shaking.from : 0;
    land.quake.value = quake;
    land.quakeAge.value = quakeAge;
    slabs.visible = quake > 0.01;
    const lift = (x, z) => (quake ? quakeHigh(x, z, quakeAge, quake) : 0);
    const waves = waveList(t);
    for (let i = 0; i < WAVES; i += 1) {
      land.waveAge.value[i] = waves[i]?.age ?? 99;
      land.wavePower.value[i] = waves[i]?.power ?? 0;
    }
    mountains.show(t, cutAt(slotList.findLast((slot) => slot.name === "voice" && t >= slot.from && t < slot.to + 0.01)), toneA);

    // 4. The gang
    towers.show(t, {level: (band) => clamp(song.bandAt(t, band * 0.92 + 0.02) * (0.9 + punch * 0.25)), beat: punch, kick: now.kick, fallAt: readTip(t), lift, blast, way: flatWay});
    towers.group.updateMatrixWorld(true);
    crowd.show(t, {beatShare: beat.share, beatLength: beat.length, power: clamp(beat.power * (0.3 + screams * 0.7 + loud * 0.5)), number: beat.number, lift, blast, way: flatWay});
    guests.show(t, {guest: shot.guest, since, beat: punch, level: now.loud});

    // 5. What flies
    rain.uniforms.upward.value = shot.guest === "rain" ? 1 : 0;
    rain.uniforms.way.value = shot.guest === "rain" ? t * 30 + now.way * 8 : t * 62 + now.way * 14;
    rain.uniforms.power.value = isInside ? 0 : shot.guest === "rain" ? 0.07 + now.high * 0.1 : 0.05 + loud * 0.04 + flash * 0.3;
    rain.uniforms.tint.value.set(shot.guest === "rain" ? 0xff9ad0 : 0x9fb4e0);
    rain.uniforms.length_.value = shot.guest === "rain" ? 3.2 : 2.2 + now.intensity * 3;
    beads.uniforms.now.value = t;
    beads.uniforms.power.value = shot.guest === "rain" ? 1 : isCalm ? 0.35 : 0;
    breath.uniforms.now.value = t;
    breath.uniforms.from.value.copy(mouth).addScaledVector(way, 2);
    breath.uniforms.way.value.copy(way);
    breath.uniforms.tone.value.copy(toneA);
    breath.uniforms.other.value.copy(toneB);
    breath.uniforms.power.value = screams * jaw * (0.2 + fierce * 0.55 + punch * 0.3) * (isInside ? 0.25 : shot.name === "mouth" ? 0.4 : 1);
    sparks.show(t);
    const bladeOn = cutting ? smooth(cutting.from + 1.5, cutting.from + 1.75, t) * smooth(cutting.to, cutting.to - 0.5, t) : 0;
    blade.group.visible = bladeOn > 0.01;
    if (blade.group.visible) {
      blade.group.position.copy(mouth);
      blade.group.quaternion.setFromUnitVectors(other.set(1, 0, 0), spot.set(way.x, -0.028, way.z).normalize());
      blade.group.scale.set(1, bladeOn * (1 + punch * 0.35), bladeOn);
      blade.uniforms.now.value = t;
      blade.uniforms.tone.value.copy(toneA);
      blade.uniforms.power.value = bladeOn * (0.85 + punch * 0.3) * (isInside ? 0.14 : 1);
      mouthLight.intensity += (isInside ? 0 : 18) * bladeOn;
    }

    // 6. The camera
    VIEWS[shot.name](shot, Math.min(since, 9), holder.rotation.y);
    // the close views turn with her head
    if (NEAR_HER.has(shot.name)) {
      const turned = holder.rotation.y * (shot.name === "mouth" ? 1 : 0.85);
      eye.applyAxisAngle(UP, turned);
      look.applyAxisAngle(UP, turned);
    }
    const shake = (screams * punch * (0.2 + loud * 0.55) + quake * 0.7 + (breaking && breakAge > 0 ? Math.exp(-Math.abs(breakAge - 2.2) * 2) : 0) * 1.3 + now.kick * 0.12) * (isInside ? 0.12 : 1);
    const reach = eye.distanceTo(look) / 140;
    eye.x += Math.sin(t * 47) * shake * reach;
    eye.y += Math.sin(t * 59 + 1) * shake * reach;
    if (!isInside) eye.y = Math.max(eye.y, lift(eye.x, eye.z) + 3.5 + quake * 17);       // over the tilted slabs
    camera.position.copy(eye);
    camera.up.copy(UP);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.8) * 0.01 + (quake + loud * 0.3) * Math.sin(t * 2.6) * 0.022);
    camera.fov = (isTall && !isInside ? Math.min(88, fov * TALL_FOV) : fov) * (1 - punch * screams * 0.028 - now.kick * 0.008);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // 7. After the camera has its place for this moment: nothing may depend on the picture drawn before
    // the more the lens looks into the blast, the thinner it is drawn, so that her face stays clear behind it
    const into = isInside ? 0 : smooth(0.1, 0.85, way.dot(spot.copy(camera.position).sub(mouth).normalize()));
    cone.show(t, {power: isInside ? 0 : blast * (0.8 - into * 0.62), from: mouth, way, tone: toneA});
    if (bladeOn) blade.uniforms.power.value *= 1 - into * 0.93;                        // never a white wedge into the lens
    dust.show(t, {blast: isInside ? 0 : blast, way: bearing, ridges: quake ? ridgeList(quakeAge).map((ridge) => ridge.radius) : [], quake, tone: toneB});
    stones.show(t, {lift: screams * clamp(0.1 + loud * 0.9 + (now.intensity - 0.45) * 0.6), blast, beat: punch, lens: camera.position, way: bearing});
    // one who would stand right before the lens is left out
    for (const one of crowd.list) if ((one.x - eye.x) ** 2 + (one.z - eye.z) ** 2 < 420 && eye.y < 22) one.mesh.setMatrixAt(one.number, new THREE.Matrix4().makeScale(0, 0, 0));

    // 8. The bending of the air: round each wave, and inside the blast
    const tangent = Math.tan((camera.fov * Math.PI) / 360);
    film.bend.forEach((ring, i) => {
      const wave = waves[i];
      ring.set(0, 0, 0, 0);
      if (!wave || isInside) return;
      const far = 3 + wave.age * 105;
      spot.copy(mouth).addScaledVector(way, far);
      const distance = -other.copy(spot).applyMatrix4(camera.matrixWorldInverse).z;
      if (distance < 25) return;
      spot.project(camera);
      ring.set(spot.x * 0.5 + 0.5, spot.y * 0.5 + 0.5, (5.5 + far * 0.5) / (distance * 2 * tangent), wave.power * jaw * Math.exp(-wave.age * 3) * smooth(25, 60, distance));
    });
    spot.copy(mouth).addScaledVector(way, 70);
    const isSeen = -other.copy(spot).applyMatrix4(camera.matrixWorldInverse).z > 10 && -other.copy(mouth).applyMatrix4(camera.matrixWorldInverse).z > 10;
    film.gale.gale.value = isSeen && !isInside ? blast * (1 - into * 0.7) : 0;
    other.copy(mouth).project(camera);
    film.gale.mouth.value.set(other.x * 0.5 + 0.5, other.y * 0.5 + 0.5);
    spot.project(camera);
    film.gale.ahead.value.set(spot.x * 0.5 + 0.5, spot.y * 0.5 + 0.5);
    film.gale.spread.value = 0.35;

    hemi.intensity = 0.6 + open * 0.2 + flash * 0.5;
    hemi.color.set(0x8c98c8).lerp(toneA, open * 0.4 + loud * 0.2);
    const bright = breaking ? 0.7 : 1;                                                  // under the open sky less of her own light
    first.color.copy(toneA).lerp(white, 0.3);
    first.intensity = (0.95 - screams * 0.2 + punch * screams * 0.5) * bright;
    second.color.copy(toneB).lerp(white, 0.75 - hotAt(t) * 0.4);
    second.intensity = (0.55 + now.snare * 0.6) * bright;
    key.intensity = isInside ? 0.3 : 1.15 - screams * jaw * 0.45 + flash * 0.5;
    film.bloom.strength = (isInside ? 0.2 : 0.3) + (breaking ? Math.exp(-Math.abs(breakAge - 2.2) * 2.5) * 0.22 : 0) + (cutting ? bladeOn * 0.1 : 0);
    film.render(t, screams * punch * loud * 0.55 + quake * punch * 0.4, (shot.name === "above" ? 0.3 : shot.name === "skyhigh" ? 0.06 : 0.1) + flash * 0.05);
  }};

  // the waves of the scream that are on their way at `t`: one for each beat of the last second and a half
  function waveList(t) {
    const beat = beatAt(t);
    const waves = [];
    for (let number = beat.number; number >= 0 && waves.length < WAVES; number -= 1) {
      const pulse = pulseList[number];
      const age = t - pulse.t;
      if (age > 1.5) break;
      if (pulse.t < burst - 0.05 || (calmAt(pulse.t) && number % 2)) continue;
      const wild = loudAt(pulse.t + 0.1);
      const colour = number % 3 === 2 ? new THREE.Color(0.8, 0.85, 1) : toneAt(pulse.t, number % 3, new THREE.Color());
      waves.push({age, power: pulse.s * (0.55 + wild * 0.6), colour});
    }
    return waves;
  }
}
