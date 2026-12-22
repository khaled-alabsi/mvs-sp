// A colossal wolf of glass and steel howls in a thunderstorm on a crag in the middle of a stone plain, under a sky that is a dome of dark
// glass. The song's scream is his howl. Round him stand towers of loudspeakers, each listening to one frequency, punks who jump on the
// beat, and on the crags his pack. First he lies with his mouth shut under a web of clear ice; cracks of light run over it on five moments,
// it bursts, and he stands and howls: the blast bends the air, flattens the grass, leans towers and crowd back and tears the clouds open.
// In the loudest parts the sky breaks like glass, the earth shakes under his paws, or his voice becomes a blade that cuts the mountains,
// each in its own colour. Every movement starts or ends on a beat of `song.buildPulse()`.
import * as THREE from "three";
import {buildBeads, buildBlade, buildBolts, buildBreath, buildCone, buildDust, buildFilm, buildGuests, buildRain, buildRings} from "../kit/scream-fx.js";
import {buildCrowd, buildTowers} from "../kit/scream-gang.js";
import {NOISE} from "../kit/scream-glsl.js";
import {buildCrag, buildPack} from "../kit/scream-pack.js";
import {STORM, buildDome} from "../kit/scream-sky.js";
import {HINGE, RINGS_OF_FUR, buildWolf} from "../kit/scream-wolf.js";
import {WAVES, buildGrass, buildLandUniforms, buildMountains, buildPlain, buildSlabs, buildStones, quakeHigh, ridgeList} from "../kit/scream-world.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks} from "../kit/stage.js";

const CRAG = 8;                          // the height of the rock he stands on
const WOLF = 1.15;                       // how large his own units are in the world
const BACK = -8;                         // where the middle of him stands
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

// Which view stands how far from him: two of one kind never follow each other
const FAR = {eye: 0, fangs: 0, throat: 0, mouth: 0, mic: 0, under: 1, threeclose: 1, sideclose: 1,
             front: 2, three: 2, profile: 2, mane: 2, round: 2, watcher: 2, body: 3, pack: 3,
             far: 4, above: 4, crowd: 4, wide: 4, sky: 4, behind: 4, ride: 4, skyhigh: 4, side: 4, cut: 4};
const CALM_VIEWS = ["front", "eye", "crowd", "threeclose", "far", "body", "profile", "mane", "wide", "three", "pack", "round"];
const LOUD_VIEWS = ["mouth", "threeclose", "behind", "under", "body", "throat", "sideclose", "crowd", "pack", "far", "mane", "front", "ride"];
const EVENT_VIEWS = {
  skybreak: ["sky", "mouth", "skyhigh", "body", "threeclose", "behind", "under", "throat"],
  earthshake: ["side", "under", "wide", "mouth", "body", "threeclose", "front", "crowd"],
  voice: ["cut", "sideclose", "behind", "mouth", "cut", "ride", "body", "cut", "wide", "threeclose"],
};
// in these he is seen from beside: in a tall picture, and whenever he howls, the lens comes round to his front quarter
const BESIDE = new Set(["front", "three", "profile", "under", "eye", "fangs", "threeclose", "sideclose", "mouth", "body", "side", "wide", "sky", "round", "far", "above", "skyhigh"]);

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
  const punchAt = (beat, fall) => beat.power * Math.exp(-beat.age * fall);

  // 1. When what happens: the ice cracks and bursts, then he howls; each loud part gets events of its own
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
  // the ice bursts where the next part of the song begins
  const burst = findBeat(Math.min(song.parts.find((part) => part.t >= breakEnd + 1.5)?.t ?? breakEnd + 1.3, breakEnd + 8));
  const slotAt = (t) => slotList.find((slot) => t >= slot.from && t < slot.to);
  const eventAt = (t, name) => slotList.findLast((slot) => slot.name === name && t >= slot.from && t < slot.to + 0.01);
  const weightOf = (slot, t) => smooth(slot.from - 0.4, slot.from + 0.3, t) * smooth(slot.to + 0.8, slot.to - 0.2, t);
  const loudAt = (t) => slotList.reduce((most, slot) => Math.max(most, weightOf(slot, t)), 0);
  const calmAt = (t) => !slotAt(t) && (t < burst + 6 ? t < burst : song.read(song.intensity, t) < 0.52);
  // how much of a chorus this moment is, after the burst and outside the events
  const hotAt = (t) => smooth(burst - 0.1, burst + 0.3, t) * Math.max(smooth(0.47, 0.54, song.read(song.intensity, t)), smooth(burst + 9, burst + 7, t));
  const toneAt = (t, which, into) => {
    into.copy(TONES.calm[which]).lerp(TONES.chorus[which], hotAt(t));
    for (const slot of slotList) into.lerp(TONES[slot.name][which], weightOf(slot, t));
    return into;
  };

  // lightning: in the loud parts on every fourth beat, else now and then on an eighth
  const strikeList = [];
  pulseList.forEach(({t}, number) => {
    const isWild = Boolean(slotAt(t));
    if (number % (isWild ? 4 : 8) !== 2 || (!isWild && random() < 0.45)) return;
    strikeList.push({t, tower: Math.floor(random() * 11), variant: Math.floor(random() * 7)});
  });

  // 2. The land
  const sky = {now: {value: 0}, flash: {value: 0}, loud: {value: 0}, beat: {value: 0}, tear: {value: 0},
               flashAt: {value: new THREE.Vector3(0, 0.4, -1)}, tearAt: {value: new THREE.Vector3(0, 0.33, 0.94)},
               toneA: {value: TONES.calm[0].clone()}, toneB: {value: TONES.calm[1].clone()}};
  const land = buildLandUniforms(sky);
  const dome = buildDome(random, sky);
  const plain = buildPlain(land);
  const crag = buildCrag(random, land, CRAG);
  const slabs = buildSlabs(random, land);
  const mountains = buildMountains(random, land);
  const grass = buildGrass(random, land);
  const stones = buildStones(random, land);
  scene.add(dome.group, plain, crag, slabs, mountains.group, grass, stones.mesh);

  // 3. The wolf and his pack
  const wolf = buildWolf(random, sky);
  wolf.group.scale.setScalar(WOLF);
  wolf.group.position.set(0, CRAG, BACK);
  const pack = buildPack(random, wolf.live, land);
  scene.add(wolf.group, pack.group);
  const inHead = (x, y, z, into) => wolf.head.localToWorld(into.set(x, y, z));

  // 4. The gang
  const towers = buildTowers(random, land);
  const crowd = buildCrowd(random, sky);
  const guests = buildGuests(random, sky);
  scene.add(towers.group, crowd.group, guests.group);

  // ---- how he stands and sounds at a moment ----
  const lieAt = (t) => 1 - smooth(burst - 0.4, burst + 0.9, t);
  // where in his eight beats he is: the head goes up for the first five
  const cycleAt = (t) => { const beat = beatAt(t); return (((beat.number + beat.share) % 8) + 8) % 8; };
  const howlingAt = (t) => smooth(burst, burst + 0.4, t) * Math.max(hotAt(t), loudAt(t));
  const howlAt = (t) => {
    if (eventAt(t, "voice")) return 0;
    const cycle = cycleAt(t), breaking = eventAt(t, "skybreak");
    const up = smooth(0, 0.9, cycle) * smooth(5.6, 4.6, cycle);
    // the sky breaks from his howl: there his head is up from the first moment
    const first = breaking ? smooth(breaking.from - 0.2, breaking.from + 0.4, t) * smooth(breaking.from + 4.6, breaking.from + 3.8, t) : 0;
    return Math.max(first, up * howlingAt(t) * smooth(burst + 2.6, burst + 3.4, t));
  };
  const strikeAt = (t) => strikeList.findLast((strike) => strike.t <= t && t - strike.t < 0.42);
  const jawAt = (t) => {
    const beat = beatAt(t);
    const punch = punchAt(beat, 7);
    const howling = howlingAt(t);
    const strike = howling < 0.3 ? strikeAt(t) : null;
    const snap = strike ? Math.sin(clamp((t - strike.t) / 0.34) * Math.PI) * 0.75 : 0;
    const growl = 0.06 + punch * 0.2 * clamp((song.read(song.intensity, t) - 0.3) * 3);
    const cycle = cycleAt(t);
    const wide = eventAt(t, "voice") ? 0.72 + punch * 0.2 : mix(0.62 + punch * 0.25, 0.86 + punch * 0.14, howlAt(t)) * (cycle > 7 ? 0.65 : 1);
    return clamp(mix(Math.max(growl, snap), wide, howling) * smooth(burst - 0.05, burst + 0.3, t) * smooth(song.seconds, song.seconds - 0.8, t));
  };
  const yawAt = (t) => {
    const slot = eventAt(t, "voice") ?? slotList.find((item) => item.name === "voice" && t >= item.to && t < item.to + 1.5);
    if (!slot) {
      // quiet: he looks about, and toward the bolt he snaps at; howling: from the sky down toward the one who watches him
      const howling = howlingAt(t), strike = howling < 0.3 ? strikeAt(t) : null;
      const about = Math.sin(t * 0.31) * 0.42 * smooth(burst - 1, burst + 1, t);
      const home = strike ? towers.list[strike.tower].home : null;
      const toward = home ? clamp(Math.atan2(home.x, home.z - BACK), -0.9, 0.9) : about;
      return mix(mix(about, toward, strike ? Math.sin(clamp((t - strike.t) / 0.42) * Math.PI) : 0), -0.12 + Math.sin(t * 0.23) * 0.1, howling);
    }
    const long = slot.to - slot.from;
    if (t >= slot.to) return mix(1.15, 0, smooth(slot.to, slot.to + 1.5, t));
    const share = clamp((t - slot.from - 1.6) / (long - 1.8));
    // one slow sweep to the far side and back again, faster on the way back
    const sweep = share < 0.62 ? mix(-1.15, 1.15, share / 0.62) : mix(1.15, -0.6, smooth(0.62, 0.88, share)) + 1.75 * smooth(0.9, 1, share);
    return mix(0, sweep, smooth(slot.from, slot.from + 1.6, t));
  };
  // between the howls he paces a few steps and shakes his mane
  const paceAt = (t) => smooth(burst + 1, burst + 3, t) * (1 - clamp(howlingAt(t) * 2)) * (slotAt(t) ? 0 : 1);
  const shakeAt = (t) => {
    const beat = beatAt(t);
    const at = (((beat.number + beat.share) % 16) + 16) % 16;
    return paceAt(t) * smooth(10, 10.6, at) * smooth(13.4, 12.4, at);
  };
  const pose = (t, now, isInside = false) => {
    const beat = beatAt(t);
    const punch = punchAt(beat, 6);
    const screams = smooth(burst - 0.05, burst + 0.3, t);
    const jaw = jawAt(t), howl = howlAt(t), pace = paceAt(t);
    const count = beat.number + beat.share;
    const cracked = cracks.reduce((sum, at) => sum + smooth(at - 0.05, at + 0.3, t), 0) / 5;
    const glow = clamp(jaw * 0.6 * screams + cracked * 0.4 * (1 - screams) + loudAt(t) * 0.35 + howl * 0.2);
    wolf.group.position.z = BACK + Math.sin((count * Math.PI) / 16) * 3.5 * pace;
    wolf.show({
      t, howl, lie: lieAt(t), jaw, yaw: yawAt(t), step: count * Math.PI, stride: pace, shake: shakeAt(t),
      // the fur stands ring by ring from the neck down, each ring for its own band of the sound
      raise: Array.from({length: RINGS_OF_FUR}, (_, k) => Math.pow(clamp(song.bandAt(t, k / RINGS_OF_FUR + 0.05) * (0.85 + punch * 0.3)), 1.7) * (0.2 + 0.55 * screams)),
      glow: isInside ? glow * 0.3 : glow, bass: now?.bass ?? 0, wake: 0.45 + 0.55 * smooth(breakStart - 6, breakEnd, t) + punch * 0.2, cracks, burst,
    });
    wolf.group.updateMatrixWorld(true);
  };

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
  const key = new THREE.DirectionalLight(0xe6ecff, 1.4);
  key.position.set(-70, 130, 120);
  key.target.position.set(0, 25, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -125, right: 125, top: 125, bottom: -125, near: 20, far: 420});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.5;
  const first = new THREE.DirectionalLight(0xff2a86, 1.4);
  first.position.set(-120, 30, -30);
  const second = new THREE.DirectionalLight(0xffb618, 1.1);
  second.position.set(120, 24, -45);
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

  // splinters: of ice from his snout on each crack and all of them at the burst, of glass from his mane when he shakes it
  const sparkList = [];
  const spotOf = (t, x, y, z) => { pose(t); return inHead(x, y, z, new THREE.Vector3()); };
  for (const t of cracks) {
    for (const x of [-2.5, 0, 2.5]) { const at = spotOf(t + 0.05, x, 0.5, 15); sparkList.push({x: at.x, y: at.y, z: at.z, t: t + 0.05, colour: 0xdff4ff, count: 45, speed: 12, life: 0.9, size: 0.55}); }
  }
  for (const z of [9, 11.5, 14, 17]) { const at = spotOf(burst, 0, -0.5, z); sparkList.push({x: at.x, y: at.y, z: at.z, t: burst, colour: 0xdff4ff, count: 280, speed: 60, life: 1.3, size: 0.85}); }
  pulseList.forEach(({t}, number) => {
    if (number % 16 !== 11 || shakeAt(t) < 0.5) return;
    for (const x of [-9, 0, 9]) { const at = spotOf(t, x, 2, -12); sparkList.push({x: at.x, y: at.y, z: at.z, t, colour: x ? 0xbfd8ff : 0xffc4e0, count: 120, speed: 34, life: 1.2, size: 0.8}); }
  });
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
    // the ground splits and spits sparks on every second beat, and the rock under his paws too
    pulseList.filter(({t}) => t >= slot.from && t < slot.to - 1).forEach(({t}, number) => {
      if (number % 2) return;
      const turn = random() * Math.PI * 2, far = 45 + random() * 110;
      sparkList.push({x: Math.sin(turn) * far, y: 1, z: Math.cos(turn) * far, t, colour: number % 4 ? 0xffc040 : 0xff4020, count: 80, speed: 44, life: 1.0, size: 1.1});
      sparkList.push({x: number % 4 ? -8 : 8, y: CRAG + 0.5, z: BACK + (number % 8 ? 9 : -20), t, colour: 0xff7030, count: 90, speed: 26, life: 0.8, size: 0.8});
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
  // one view waits on his snout as the ice bursts, the next looks out of his throat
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
    const names = slot ? EVENT_VIEWS[slot.name] : kind === "crack" ? ["fangs", "front", "threeclose"] : kind === "calm" ? CALM_VIEWS : LOUD_VIEWS;
    if (!bags.get(kind)?.length) bags.set(kind, slot ? [...names] : names.map((name) => [random(), name]).sort().map(([, name]) => name));
    const bag = bags.get(kind);
    // out of his throat only while his jaw stays wide
    const gapes = [0.4, (end - t) / 2, end - t - 0.3].every((after) => jawAt(t + after) > 0.55);
    let at = bag.findIndex((name) => name !== before && (name !== "throat" || gapes) && (before === undefined || FAR[name] !== FAR[before]));
    // while the blade sweeps, its first view follows it to the mountains
    if (slot?.name === "voice" && !shotList.some((item) => item.name === "cut" && item.t >= slot.from) && bag.includes("cut") && before !== "cut" && t > slot.from + 1) at = bag.indexOf("cut");
    if (at < 0) at = bag.findIndex((name) => name !== before);
    let name = bag.splice(Math.max(0, at), 1)[0];
    let guest = "";
    if (number === 0) name = "far";
    else if (!slot && t === atBurst) name = "fangs";
    else if (!slot && t === firstScream) name = "throat";
    else if (kind === "calm") {
      if (!guestBag.length) guestBag = GUESTS.map((item) => [random(), item]).sort().map(([, item]) => item);
      const next = guestBag.findIndex((item) => item !== lastGuest);
      guest = guestBag.splice(Math.max(0, next), 1)[0];
      lastGuest = guest;
      if (guest === "mic" || guest === "watcher") name = guest;
      else if (guest === "crows" && ["eye", "fangs", "tower", "threeclose", "pack"].includes(name)) name = "three";
      else if ((guest === "poster" || guest === "rain") && ["eye", "fangs", "pack"].includes(name)) name = guest === "poster" ? "body" : "crowd";
    }
    shotList.push({t, name, guest, side: random() < 0.5 ? -1 : 1, wolf: Math.floor(random() * 6)});
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // when the blade first passed a mountain at `turn`
  const cutList = new Map();
  const cutAt = (slot) => (turn) => {
    if (!slot) return Infinity;
    const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(angle) > 1.15) return Infinity;
    const id = `${slot.from} ${angle.toFixed(3)}`;
    if (!cutList.has(id)) cutList.set(id, slot.from + 1.6 + ((angle + 1.15) / 2.3) * 0.62 * (slot.to - slot.from - 1.8));
    return cutList.get(id);
  };

  const eye = new THREE.Vector3(), look = new THREE.Vector3(), mouth = new THREE.Vector3(), way = new THREE.Vector3(), spot = new THREE.Vector3(), other = new THREE.Vector3();
  const centre = new THREE.Vector3(), nose = new THREE.Vector3(), beyond = new THREE.Vector3(), turned = new THREE.Quaternion();
  const flatWay = new THREE.Vector2(), toneA = sky.toneA.value, toneB = sky.toneB.value, white = new THREE.Color(1, 1, 1);
  let fov = 40, yaw = 0;
  const view = (x, y, z, lx, ly, lz, angle) => { eye.set(x, y, z); look.set(lx, ly, lz); fov = angle; };
  // a view that goes with his head: placed from its middle, turned as he turns
  // never as far out as the towers stand: one that would be farther comes in and takes a wider lens
  const near = (x, y, z, up, angle) => {
    eye.set(x, y, z);
    const out = Math.max(1, eye.length() / 58);
    eye.divideScalar(out).applyAxisAngle(UP, yaw).add(centre);
    look.copy(centre);
    look.y += up / out;
    fov = (Math.atan(Math.tan((angle * Math.PI) / 360) * out) * 360) / Math.PI;
  };
  const VIEWS = {
    // a little above him, so that the length of the muzzle is read
    front: ({side}, s) => near(side * (26 - s), 15, 90 - s * 3, -5, 30),
    three: ({side}, s) => near(side * (58 - s * 2), 6, 66 - s, -8, 33),
    profile: ({side}, s) => near(side * 92, 2 + s, 14 - s * 2, -7, 32),
    // from low beside him: a raised muzzle stands against the sky in profile
    under: ({side}, s) => near(side * (52 - s), -28, 30 - s * 0.9, 0, 48),
    eye: ({side}, s) => near(side * (19 - s), 5, 27 - s * 0.8, 1, isTall ? 30 : 28),
    fangs: ({side}, s) => near(side * (30 - s * 2), -5, 36 - s, -3, isTall ? 30 : 33),
    threeclose: ({side}, s) => near(side * (34 - s), 9, 46 - s * 1.4, -3, 40),
    sideclose: ({side}, s) => near(side * (58 - s), 0, 9, -3, 38),
    mane: ({side}, s) => near(side * (38 - s * 2), 24 - s, -48 + s * 7, -5, 46),
    // straight into his open mouth, along the way he howls
    mouth: ({side}, s) => {
      look.copy(mouth);
      eye.copy(mouth).addScaledVector(way, 52 - s * 1.6);
      eye.x += side * 6;
      eye.y += 3;
      fov = isTall ? 30 : 34;
    },
    body: ({side}, s) => view(side * (132 - s * 4), 84 - s, 50 - s * 3, 0, isTall ? 36 : 33, -8, 35),
    round: ({side}, s) => { const turn = side * (0.75 + s * 0.2); view(Math.sin(turn) * 136, 66, Math.cos(turn) * 136, 0, 40, 0, 40); },
    far: ({side}, s) => view(side * (88 - s * 3), 13 + s * 0.6, 262 - s * 5, 0, isTall ? 60 : 48, 0, 40),
    above: ({side}, s) => view(side * (96 - s * 5), 236 - s * 5, 196 - s * 5, 0, 18, 0, 40),
    // from high up through the falling sky
    skyhigh: ({side}, s) => view(side * (80 + s * 4), 215 - s * 6, 260 - s * 4, 0, 62, 0, 52),
    crowd: ({side}, s) => view(side * (25 - s * 1.5), 6.5 + s * 0.5, 138 - s * 4, 0, 38, 0, 46),
    behind: ({side}, s) => view(side * (40 - s), 104 - s, -124 + s * 3, 0, 28, 96, 52),
    ride: ({side}, s) => view(side * (158 - s * 3), 30 + s, 118 + s * 6, 0, 32, 70, isTall ? 52 : 44),
    side: ({side}, s) => view(side * (228 - s * 5), 58, 76 + s * 3, 0, 18, 30, 40),
    wide: ({side}, s) => view(side * (148 - s * 5), 66 + s * 2, 166 - s * 4, 0, 32, 0, 42),
    // from low beside him, so that the howling head stands against the sky in profile
    sky: ({side}, s) => view(side * (124 - s * 3), 9, 122 - s * 2, 0, isTall ? 92 : 80, -10, 54),
    // over his head along the blade, to the mountain tops it is cutting
    cut: ({side}, s) => {
      const x = Math.sin(yaw), z = Math.cos(yaw), off = side * (isTall ? 14 : 52);
      view(-x * (100 - s * 2) + z * off, 92 - s, -z * (100 - s * 2) - x * off, x * 320, 26, z * 320, isTall ? 32 : 32);
    },
    // one of his pack on its crag
    pack: ({wolf: number, side}, s) => {
      const one = pack.list[number];
      const far = Math.hypot(one.x, one.z), x = one.x / far, z = one.z / far;
      // at his head, which reaches out before him
      const at = one.x + Math.sin(one.yaw) * 10 * one.size, on = one.z + Math.cos(one.yaw) * 10 * one.size;
      const high = one.high + one.size * one.head, off = one.size * (isTall ? 105 : 80) - s * 2;
      view(at - x * off + z * side * off * 0.45, one.high + 8 + s, on - z * off - x * side * off * 0.45, at, high - one.size * 8, on, 40);
    },
    mic: (_, s) => view(4 + s * 0.45, 7.5 + s * 0.15, 111 - s * 0.7, isTall ? 8 : 2, 19, 60, 46),
    watcher: (_, s) => view(-17 + s * 0.4, 5.5, 116 - s * 0.7, isTall ? -7 : -2, 25, 40, 48),
    throat: (_, s) => {
      inHead(0, -4.2, 5.6 + s * 0.2, eye);
      inHead(0, -7.0, 21, look);
      fov = isTall ? 66 : 68;
    },
  };

  // the outline of his head: nose, chin, ear tips, cheeks, crown and throat
  const outline = Array.from({length: 8}, () => new THREE.Vector3());
  const markHead = () => {
    [[0, -0.2, 20.8], [6.8, 11.6, -0.5], [-6.8, 11.6, -0.5], [8.2, -2, 1.5], [-8.2, -2, 1.5], [0, 6.8, -3], [0, -6.5, 3]].forEach(([x, y, z], i) => inHead(x, y, z, outline[i]));
    wolf.joints.jaw.localToWorld(outline[7].set(0, -4.2 - HINGE.y, 19 - HINGE.z));
  };
  const ahead = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3();
  // the least change that keeps the whole head inside the picture: the camera slides sideways or up, takes a wider lens, and goes back
  // only when the widest is not enough. Returns the angle of the lens it needs
  const frameHead = (angle) => {
    ahead.subVectors(look, eye).normalize();
    right.crossVectors(ahead, UP).normalize();
    above.crossVectors(right, ahead);
    const seen = outline.map((point) => { other.subVectors(point, eye); return [other.dot(right), other.dot(above), other.dot(ahead)]; });
    const low = (axis, tan) => Math.max(...seen.map((p) => p[axis] - tan * p[2]));
    const high = (axis, tan) => Math.min(...seen.map((p) => p[axis] + tan * p[2]));
    let ty = Math.tan((angle * Math.PI) / 360) * 0.86, tx = ty * camera.aspect;
    const needs = () => Math.max(0, (low(0, tx) - high(0, tx)) / (2 * tx), (low(1, ty) - high(1, ty)) / (2 * ty));
    const depth = Math.max(8, other.subVectors(centre, eye).dot(ahead));
    const wider = Math.min(1 + needs() / depth, Math.max(1, (Math.tan((43 * Math.PI) / 180) * 0.86) / ty));
    ty *= wider;
    tx *= wider;
    const back = needs();
    const slide = (axis, tan) => { const from = low(axis, tan) - tan * back, to = high(axis, tan) + tan * back; return Math.max(from, Math.min(to, 0)); };
    const x = slide(0, tx), y = slide(1, ty);
    eye.addScaledVector(ahead, -back).addScaledVector(right, x).addScaledVector(above, y);
    look.addScaledVector(right, x).addScaledVector(above, y);
    return (Math.atan(ty / 0.86) * 360) / Math.PI;
  };
  // round him to his front quarter: always in a tall picture, and as far as he howls in a wide one
  const comeRound = (side, howl) => {
    const turn = Math.atan2(eye.x - centre.x, eye.z - centre.z) - yaw;
    const from = Math.atan2(Math.sin(turn), Math.cos(turn));
    const sign = Math.abs(from) < 0.15 ? side : Math.sign(from);
    const to = mix(isTall ? sign * Math.min(Math.abs(from), 0.72) : from, sign * clamp(Math.abs(from), 0.5, 0.8), howl);
    for (const point of [eye, look]) point.sub(centre).applyAxisAngle(UP, to - from).add(centre);
    // and to his height, neither under his chin nor over his nose, so that ears, eyes, muzzle and open jaws read together
    eye.y = mix(eye.y, eye.distanceTo(centre) < 140 ? centre.y + 5 : Math.min(eye.y, centre.y + 4), howl * 0.95);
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
    const punch = punchAt(beat, 6);
    const loud = loudAt(t);
    const shot = shotAt(t);
    const since = t - shot.t;
    const isCalm = calmAt(t);
    const screams = smooth(burst - 0.05, burst + 0.3, t);
    const jaw = jawAt(t);
    const fierce = Math.max(hotAt(t) * 0.8, loud);
    const breaking = eventAt(t, "skybreak"), shaking = eventAt(t, "earthshake"), cutting = eventAt(t, "voice");
    const blast = screams * smooth(0.45, 0.8, jaw) * clamp(fierce * (0.72 + punch * 0.4));
    const isInside = shot.name === "throat";                  // from inside, his own light is close to the lens: it is turned down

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

    // 2. The wolf, and where his mouth is and which way it howls
    pose(t, now, isInside);
    inHead(0, -3.4, 15, mouth);
    inHead(0, 0, 7.5, centre);
    inHead(0, -0.35, 20.8, nose);
    way.set(0, -0.1, 1).applyQuaternion(wolf.head.getWorldQuaternion(turned)).normalize();
    yaw = yawAt(t);
    const bearing = yaw;
    flatWay.set(Math.sin(yaw), Math.cos(yaw));
    sky.tear.value = blast;
    sky.tearAt.value.set(way.x, Math.max(0.33, way.y), way.z).normalize();
    mouthLight.color.copy(toneA);
    mouthLight.position.copy(mouth).addScaledVector(way, 9);
    mouthLight.intensity = screams * jaw * (5 + punch * 10) * (isInside ? 0.2 : 1);
    land.mouthLight.value = screams * jaw * (0.25 + punch * 0.5);
    land.blast.value = blast;
    land.blastWay.value.copy(flatWay);
    throatLight.color.copy(toneB);
    inHead(0, -4.4, isInside ? 12 : -3, throatLight.position);      // from inside, it lies on the palate and the tongue
    throatLight.intensity = jaw * (8 + punch * 18);
    const waves = waveList(t);
    // the blast is drawn from beyond his nose, so that it never bends or covers his muzzle
    inHead(0, -3, 27, beyond);
    rings.show(isInside ? waves.map((wave) => ({...wave, power: wave.power * 0.5, age: wave.age + 0.12})) : waves.map((wave) => ({...wave, power: wave.power * jaw})), beyond, way);

    // 3. The plain
    const quake = shaking ? smooth(shaking.from, shaking.from + 0.9, t) * smooth(shaking.to, shaking.to - 2, t) : 0;
    const quakeAge = shaking ? t - shaking.from : 0;
    land.quake.value = quake;
    land.quakeAge.value = quakeAge;
    slabs.visible = quake > 0.01;
    const lift = (x, z) => (quake ? quakeHigh(x, z, quakeAge, quake) : 0);
    for (let i = 0; i < WAVES; i += 1) {
      land.waveAge.value[i] = waves[i]?.age ?? 99;
      land.wavePower.value[i] = waves[i]?.power ?? 0;
    }
    const cutSlot = slotList.findLast((slot) => slot.name === "voice" && t >= slot.from && t < slot.to + 0.01);
    mountains.show(t, cutAt(cutSlot), toneA);

    // 4. The gang and the pack
    towers.show(t, {level: (band) => clamp(song.bandAt(t, band * 0.92 + 0.02) * (0.9 + punch * 0.25)), beat: punch, kick: now.kick, fallAt: readTip(t), lift, blast, way: flatWay});
    towers.group.updateMatrixWorld(true);
    crowd.show(t, {beatShare: beat.share, beatLength: beat.length, power: clamp(beat.power * (0.3 + screams * 0.7 + loud * 0.5)), number: beat.number, lift, blast, way: flatWay});
    pack.show(t, {howl: howlingAt(t), number: beat.number, share: beat.share, lift, shake: punch * loud});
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
    breath.uniforms.from.value.copy(mouth).addScaledVector(way, 4);
    breath.uniforms.way.value.copy(way);
    breath.uniforms.tone.value.copy(toneA);
    breath.uniforms.other.value.copy(toneB);
    breath.uniforms.power.value = screams * jaw * (0.2 + fierce * 0.55 + punch * 0.3) * (isInside ? 0.25 : shot.name === "mouth" ? 0.4 : 1);
    sparks.show(t);
    const bladeOn = cutting ? smooth(cutting.from + 1.5, cutting.from + 1.75, t) * smooth(cutting.to, cutting.to - 0.5, t) : 0;
    blade.group.visible = bladeOn > 0.01;
    if (blade.group.visible) {
      blade.group.position.copy(mouth);
      blade.group.quaternion.setFromUnitVectors(other.set(1, 0, 0), spot.set(way.x, -0.05, way.z).normalize());
      blade.group.scale.set(1, bladeOn * (1 + punch * 0.35), bladeOn);
      blade.uniforms.now.value = t;
      blade.uniforms.tone.value.copy(toneA);
      blade.uniforms.power.value = bladeOn * (0.85 + punch * 0.3) * (isInside ? 0.14 : 1);
      mouthLight.intensity += (isInside ? 0 : 18) * bladeOn;
    }

    // 6. The camera
    VIEWS[shot.name](shot, Math.min(since, 9));
    if (BESIDE.has(shot.name)) comeRound(shot.side, howlAt(t));
    const lens = () => (isTall && !isInside ? Math.min(88, fov * TALL_FOV) : fov) * (1 - punch * screams * 0.028 - now.kick * 0.008);
    const shake = (screams * punch * (0.2 + loud * 0.55) + quake * 0.7 + (breaking && breakAge > 0 ? Math.exp(-Math.abs(breakAge - 2.2) * 2) : 0) * 1.3 + now.kick * 0.12) * (isInside ? 0.12 : 1);
    const reach = eye.distanceTo(look) / 140;
    eye.x += Math.sin(t * 47) * shake * reach;
    eye.y += Math.sin(t * 59 + 1) * shake * reach;
    if (!isInside) eye.y = Math.max(eye.y, lift(eye.x, eye.z) + 3.5 + quake * 17);       // over the tilted slabs
    let angle = lens();
    if (!isInside && shot.name !== "pack") {
      markHead();
      // twice: the ground may have held the camera up after the first
      for (let pass = 0; pass < 2; pass += 1) {
        angle = frameHead(angle);
        eye.y = Math.max(eye.y, lift(eye.x, eye.z) + 3.5 + quake * 17);
      }
    }
    camera.position.copy(eye);
    camera.fov = angle;
    camera.up.copy(UP);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.8) * 0.01 + (quake + loud * 0.3) * Math.sin(t * 2.6) * 0.022);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // 7. After the camera has its place for this moment: nothing may depend on the picture drawn before
    // the more the lens looks into the blast, the thinner it is drawn, so that he stays clear behind it
    const into = isInside ? 0 : smooth(0.1, 0.85, way.dot(spot.copy(camera.position).sub(mouth).normalize()));
    cone.show(t, {power: isInside ? 0 : blast * (0.8 - into * 0.62), from: mouth, way, tone: toneA});
    if (bladeOn) blade.uniforms.power.value *= 1 - into * 0.93;                        // never a white wedge into the lens
    dust.show(t, {blast: isInside ? 0 : blast, way: bearing, ridges: quake ? ridgeList(quakeAge).map((ridge) => ridge.radius) : [], quake, tone: toneB,
                  crashes: cutSlot ? mountains.crashes(t, cutAt(cutSlot)) : [], mist: (1 - screams) * (0.55 + 0.45 * Math.max(0, Math.sin(t * 2.1))), from: nose, ahead: way});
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
    other.copy(beyond).project(camera);
    film.gale.mouth.value.set(other.x * 0.5 + 0.5, other.y * 0.5 + 0.5);
    spot.project(camera);
    film.gale.ahead.value.set(spot.x * 0.5 + 0.5, spot.y * 0.5 + 0.5);
    film.gale.spread.value = 0.35;

    hemi.intensity = 0.65 + open * 0.2 + flash * 0.5;
    hemi.color.set(0x8c98c8).lerp(toneA, open * 0.4 + loud * 0.2);
    first.color.copy(toneA).lerp(white, 0.15);
    first.intensity = 1.3 + punch * screams * 0.8 - (breaking ? 0.3 : 0);
    second.color.copy(toneB).lerp(white, 0.2);
    second.intensity = 1.1 + now.snare * 0.7 - (breaking ? 0.3 : 0);
    key.intensity = isInside ? 0.3 : 1.35 + flash * 0.6;
    film.bloom.strength = (isInside ? 0.2 : 0.3) + (breaking ? Math.exp(-Math.abs(breakAge - 2.2) * 2.5) * 0.22 : 0) + (cutting ? bladeOn * 0.1 : 0);
    film.render(t, screams * punch * loud * 0.55 + quake * punch * 0.4, (shot.name === "above" ? 0.3 : 0.1) + flash * 0.05);
  }};

  // the waves of the howl that are on their way at `t`: one for each beat of the last second and a half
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
      waves.push({age, power: pulse.s * (0.55 + wild * 0.6) * (calmAt(pulse.t) ? 0.2 : 1), colour});
    }
    return waves;
  }
}
