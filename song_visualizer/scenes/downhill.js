// The effect `downhill` for the song No Brakes: a tiny old car with far too much luggage rolls down a hill that only goes down. It loses its
// parts for good, and they follow it as a parade. The road is the beat: a bump on each kick, a bend on a bar, things flying up on the snare,
// posts and washing as the equalizer. At the song's loudest three events happen in an order picked by chance: a jump to the top of the sky,
// an avalanche of everything loose, and the whole land tipping up.
import * as THREE from "three";
import {buildCar, WHEEL} from "../kit/downhill-car.js";
import {buildCourse, groundAt} from "../kit/downhill-course.js";
import {buildFlyers, buildGuests, buildLeap, buildTip, buildWave, swingSail} from "../kit/downhill-things.js";
import {buildSky, buildWorld, LOOKS} from "../kit/downhill-world.js";
import {buildFalls} from "../kit/downhill-falls.js";
import {buildNear} from "../kit/downhill-near.js";
import {buildRoadworks, planRoadworks, WORKS} from "../kit/downhill-road.js";
import {puffTexture, seedSkins} from "../kit/downhill-skins.js";
import {picture} from "../kit/pinball-shapes.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const TALL_WIDER = 1.45;
// the camera tries these in turn until it sees the car: [turned about the car, raised, distance]
const VARIANTS = [[0, 0, 1], [0.5, 0, 1], [-0.5, 0, 1], [0, 1.8, 1], [0, 0.5, 0.65], [1.1, 1, 0.9], [-1.1, 1, 0.9], [0.25, 4.5, 0.9], [Math.PI, 1.5, 1], [0, 9, 0.8], [2.2, 2.5, 0.8], [-2.2, 2.5, 0.8], [0.8, 6, 0.7], [-0.6, 3.5, 0.65]];
// each view: the eye as [ahead, right, up] from the car, where it looks, and how much of a wide picture's width the car takes
const VIEWS = {
  low: {eye: [-8, 2.2, 2.4], look: [4, 0, 1.4], share: 0.46},
  front: {eye: [9, 2.6, 2.0], look: [-4, 0, 1.6], share: 0.45},
  rack: {eye: [-4.6, -2.2, 5.0], look: [6, 0, 0.8], share: 0.45},
  wheel: {eye: [-1.5, 5.4, 0.8], look: [0.5, 0, 1.5], share: 0.5},
  side: {eye: [2.5, -8, 2.6], look: [0, 0, 1.6], share: 0.48},
  above: {eye: [-11, 5, 12], look: [7, 0, 0], share: 0.3},
  chicken: {eye: [7, -4.6, 0.55], look: [0, 0, 1.6], share: 0.42},
  // the jump
  leapSide: {eye: [2, 24, -5], look: [0, 0, 1], share: 0.24},
  leapUnder: {eye: [-7, 3, -3.5], look: [2, 0, 2], share: 0.34},
  leapOver: {eye: [-4, -4, 9], look: [4, 0, -2], share: 0.3},
  leapFront: {eye: [11, -5, 1.5], look: [-2, 0, 1], share: 0.34},
  // the avalanche
  waveFront: {eye: [13, 3, 4], look: [-4, 0, 1], share: 0.34},
  waveHigh: {eye: [-13, 3, 5.5], look: [8, 0, -1], share: 0.28},
  waveSide: {eye: [3, 4.4, 1.6], look: [-1, 0, 1], share: 0.4},
  waveAhead: {eye: [20, -3, 1.6], look: [-6, 0, 0], share: 0.24},
  // the land tips up
  tipSide: {eye: [1, 26, 4], look: [3, 0, -2], share: 0.2},
  tipBehind: {eye: [-10, 3, 5], look: [9, 0, -1], share: 0.3},
  tipFront: {eye: [12, -5, 1.5], look: [-3, 0, 2], share: 0.34},
  tipWide: {eye: [-12, -3, 11], look: [8, 0, -2], share: 0.22},
  // on the car itself: `mount` is [eye, look] in the car's own measure, `fov` the upright angle
  driver: {mount: [[-0.4, 1.94, -0.12], [-0.12, 1.38, 4]], fov: 72, share: 1},
  hub: {mount: [[2.3, 0.75, 2.7], [0.55, 0.95, -0.3]], fov: 52, share: 1},
  // straight down on the bends, the end of a long lens over a crest, and near the ground behind
  down: {eye: [-0.6, 0.1, 24], look: [0, 0, 0], share: 0.34, isDown: true},
  long: {eye: [52, 2.5, 2.6], look: [0, 0, 1.4], share: 0.44, isFixed: true},
  tail: {eye: [-5.6, -1.7, 0.6], look: [3, 0, 1.4], share: 0.46},
  flyer: {eye: [8.5, 1.5, 4.6], look: [-2, 0, 0.6], share: 0.36, hasCase: true},
  pass: {eye: [-4, 7.5, 1.5], look: [1, 0, 0.9], share: 0.27, hasPass: true},
  ski: {eye: [7, -18, -0.5], look: [1, 0, 0], share: 0.3},
  roofing: {eye: [-8, 9, 3.4], look: [4, 0, -0.5], share: 0.36},
  // from well out beside the roofs, so the houses, the streets between them and the leap over one are all seen
  roofGap: {eye: [3, 15, 3.5], look: [1, 0, -2.2], share: 0.26},
  // the sail and the haystack, from a camera that stands still beside each
  leapTrain: {eye: [-3, 11, 5], look: [0, 0, 0], share: 0.34},
  leapSail: {stand: 2, side: 13, up: 10.5},
  leapHay: {stand: 3, side: 11.5, up: 3.6},
  // the end: the car against the sea
  shore: {eye: [2.5, 10, 4.6], look: [0, -3, 0.6], share: 0.32},
  shoreNear: {eye: [4.5, 6.5, 2.6], look: [0, -1.5, 0.8], share: 0.42},
  // the breath
  calm:{eye: [3, -8.5, 1.4], look: [0, 0, 1.7], share: 0.48},
  calmBack: {eye: [-9, 2.4, 1.8], look: [6, 0, 2.2], share: 0.42},
  rest: {eye: [8, 5.5, 1.3], look: [0, 0, 1.3], share: 0.5},
  plate: {eye: [-7, -1.4, 1.5], look: [0, 0, 1.2], share: 0.52},
};

// `isFromSide`: a study of the wheels, every moment seen level from beside the car
export function buildDownhill({renderer, song, random, isFromSide = false}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 40, glow: 0.3, glowRadius: 0.5, glowFrom: 0.92, contrast: 0.18, tallWider: TALL_WIDER});
  const {scene, camera, isTall} = stage;
  camera.far = 4000;
  const aspect = renderer.getSize(new THREE.Vector2()).x / renderer.getSize(new THREE.Vector2()).y;

  // ---- the song's shape ----
  const pulse = song.buildPulse();
  const snap = (t) => pulse.reduce((best, one) => (Math.abs(one.t - t) < Math.abs(best - t) ? one.t : best), pulse[0].t);
  const partNear = (t) => song.parts.reduce((best, part) => (Math.abs(part.t - t) < Math.abs(best - t) ? part.t : best), 0);
  const starts = [0, ...[0.157, 0.322, 0.546, 0.764].map((share) => partNear(share * song.seconds))];
  const most = Math.max(...song.parts.map((part) => part.level));
  const quiet = song.parts.map((part, place) => ({from: part.t, to: song.parts[place + 1]?.t ?? song.seconds, level: part.level}))
    .filter((part) => part.from > song.seconds * 0.5 && part.from < song.seconds * 0.8 && part.level < most * 0.7).sort((one, two) => one.level - two.level);
  const breath = quiet[0] ?? null;
  const end = {from: song.seconds - 7.3, stop: song.seconds - 2};
  const course = buildCourse(song, pulse, {starts, breath, end});
  seedSkins(random);
  const puff = puffTexture();
  const works = planRoadworks(course, snap);
  // slow time at the top of the jump: the car's clock runs fast as it takes off, slow among the geese, and is right again at the train
  let slowed = null;
  const carS = (t) => {
    const u = slowed ? (t - slowed.from) / (slowed.to - slowed.from) : -1;
    return course.wayAt(u > 0 && u < 0.6 ? t + 0.065 * Math.sin((2 * Math.PI * u) / 0.6) * (slowed.to - slowed.from) : t);
  };
  const timeAt = (s) => {
    let [low, high] = [0, song.seconds + 3];
    for (let step = 0; step < 30; step += 1) {
      const middle = (low + high) / 2;
      if (carS(middle) < s) low = middle;
      else high = middle;
    }
    return low;
  };

  // ---- the three events, only at the loudest parts ----
  let share = 0.9;
  let slots = [];
  while (!slots.length && share > 0.5) {
    for (const span of song.findExtremeSpans(share)) {
      const [from, to] = [Math.max(10, span.from), Math.min(end.from - 0.5, span.to)];
      if (to - from < 8) continue;
      const count = Math.max(1, Math.floor((to - from) / 12));
      for (let number = 0; number < count; number += 1) {
        const at = from + (number * (to - from)) / count;
        slots.push({from: snap(at), to: snap(at + Math.min(12.5, (to - from) / count))});
      }
    }
    share -= 0.1;
  }
  if (slots.length > 3) slots = [slots[0], slots[slots.length - 2], slots.at(-1)];
  const names = ["jump", "avalanche", "tilt"];
  for (let number = names.length - 1; number > 0; number -= 1) {
    const other = Math.floor(random() * (number + 1));
    [names[number], names[other]] = [names[other], names[number]];
  }
  const events = slots.map((slot, number) => ({...slot, name: names[number]}));
  const eventOf = (name) => events.find((event) => event.name === name);
  const [leapAt, waveAt, tipAt] = ["jump", "avalanche", "tilt"].map(eventOf);
  slowed = leapAt;

  // the flight of the jump as a height over each metre of road, so the parade behind flies it too
  const leapFrom = leapAt ? carS(leapAt.from) : 1e9;
  const leapLong = leapAt ? carS(leapAt.to) - leapFrom : 1;
  const TOUCH = [0, 0.6, 0.76, 0.9, 1];                     // the road, the train's roof, the sail, the haystack, the road
  const TOUCH_HIGH = [0, 4.15, 5.1, 3.1, 0];
  const ARC = [30, 5, 4, 2.6];
  // the small jumps where a part of the song begins: off the kicker, over the drop, and down 16 m on
  const taken = [...[...events, ...(breath ? [breath] : [])].map((event) => [carS(event.from), carS(event.to)]), ...Object.values(works).map(({from, to}) => [from, to])];
  const hops = course.jumpList.filter((at) => taken.every(([from, to]) => at + 16 < from - 10 || at > to + 10)).map((from) => ({from, long: 16, arc: 2.1, lip: 1.1}));
  hops.push(...works.roofs.gaps.map(({takeOff, land}) => ({from: takeOff, long: land - takeOff, arc: 1.5, lip: 0})));      // from roof to roof
  hops.push({from: works.ski.lip, long: works.ski.land - works.ski.lip, arc: 5.5, lip: 3.2});          // the ski jump
  const hopAt = (s) => {
    const hop = hops.find(({from, long}) => s > from && s < from + long);
    if (!hop) return {up: 0, u: -1};
    const u = (s - hop.from) / hop.long;
    return {up: mix(course.read(hop.from).pos.y + hop.lip, course.read(hop.from + hop.long).pos.y, u) + 4 * hop.arc * u * (1 - u) - course.read(s).pos.y, u};
  };
  // the roadworks, and what the wheels stand on there
  const roadworks = buildRoadworks(course, works, random, (s) => timeAt(s));
  const surface = roadworks.surface;
  // the road as it is drawn, which is what the wheels stand on: the ribbon is straight from row to row, 2 m apart
  const ribbonY = (s) => {
    const a = Math.floor((s - course.first) / 2) * 2 + course.first;
    return mix(course.read(a).pos.y, course.read(a + 2).pos.y, (s - a) / 2);
  };
  const isRoof = (s) => s > works.roofs.from + 1 && s < works.roofs.to - 1;
  const roadTop = (s, off) => {
    const up = surface(s);
    if (up > 0) return course.read(s).pos.y + up + 0.01;            // a stair or the boards of the ski jump
    if (isRoof(s)) return course.read(s).pos.y + 0.09;
    return ribbonY(s) + 0.02 + 0.04 * Math.max(0, 1 - Math.abs(off) / 2.4);
  };
  const flightAt = (s) => {
    const small = hopAt(s).up;
    if (small) return small;
    const u = (s - leapFrom) / leapLong;
    if (u <= 0 || u >= 1) return 0;
    const leg = TOUCH.findIndex((at) => at > u) - 1;
    const v = (u - TOUCH[leg]) / (TOUCH[leg + 1] - TOUCH[leg]);
    return mix(TOUCH_HIGH[leg], TOUCH_HIGH[leg + 1], v) + 4 * ARC[leg] * v * (1 - v);
  };
  const liftAt = (t) => (waveAt ? 4.6 * smooth(waveAt.from, waveAt.from + 2, t) * smooth(waveAt.to, waveAt.to - 1.6, t) : 0);
  const tipAtTime = (t) => (tipAt ? 1.38 *smooth(tipAt.from, tipAt.from + 2.2, t) * smooth(tipAt.to, tipAt.to - 1.8, t) : 0);
  const laneAt = (s) => {
    const calm = leapAt ? smooth(leapFrom - 25, leapFrom, s) * smooth(leapFrom + leapLong + 25, leapFrom + leapLong, s) : 0;
    return (Math.sin(s * 0.031) * 0.8 - clamp(course.read(s).turn * 30, -1, 1) * 0.7) * (1 - calm);
  };

  // ---- what is where ----
  const land = new THREE.Group();                           // everything that tips with the land
  scene.add(land);
  // no washing line where the car flies or rides high on the wave
  const bare = Object.values(works).map(({from, to}) => [from - 2, to + 2]);
  const open = [...events.map((event) => [carS(event.from) - 20, carS(event.to) + 20]), ...bare];
  // the road ribbon stops over the roofs: the decks carry the car there, and the gaps between the houses are open
  const world = buildWorld(course, song, random, open, bare, [[works.roofs.from + 1, works.roofs.to - 1]]);
  const near = buildNear(course, works, song, puff);
  const car = buildCar(random);
  const pivot = new THREE.Group();                          // turns the car over in the air about its middle
  const rig = new THREE.Group();
  pivot.position.y = 1.5;
  car.position.y = -1.5;
  pivot.add(car);
  rig.add(pivot);
  rig.rotation.order = "YXZ";
  const flyers = buildFlyers(course, song);
  const guests = buildGuests();
  const leap = buildLeap();
  const wave = buildWave(random);
  const tip = buildTip(random);
  const sky = buildSky(random);
  land.add(world, rig, flyers, guests, leap, wave, tip, roadworks, near);
  const falls = buildFalls(land, puff);
  scene.add(falls);
  const thrown = car.copy("case4");                          // the suitcase that flies beside the lens
  thrown.visible = false;
  scene.add(thrown);
  scene.add(sky.dome, sky.far);
  sky.dome.renderOrder = -1;

  // ---- what the car loses, and when ----
  const lostAt = Object.fromEntries([["doorRight", 28.2], ["case4", 41.5], ["cage", 48.6], ["rope", 54.5], ["case3", 59.6], ["pot", 63.9], ["bonnet", 68.9], ["roll", 77.5], ["case2", 86.2], ["bumper", 92],
    ["case1", 99.6], ["roof", 105.8], ["wheelRR", 115.6], ["doorLeft", 137.5], ["fenderFR", 149], ["fenderFL", 158], ["fenderRR", 166], ["fenderRL", end.stop - 1.7]]
    .map(([name, t]) => [name, t > end.from ? t : snap(t * (end.from / 172.7))]));
  const parade = Object.entries(lostAt).sort((one, two) => one[1] - two[1]).map(([name, t], number) => {
    const own = new THREE.Group();
    own.add(car.copy(name));
    own.rotation.order = "YXZ";
    own.visible = false;
    land.add(own);
    return {name, t, number, own, radius: car.radiusOf(name), home: car.homeOf(name), isWheel: name.startsWith("wheel"), behind: name === "fenderRL" ? 2.4 : 5.5 + (number % 12) * 1.9};
  });

  // ---- the beat in the springs ----
  const kicks = song.pickHits(song.kicks, 0.34, 0.3).filter(({t}) => t < song.seconds - 9);
  const landings = [...(leapAt ? [1, 2, 3, 4].map((number) => ({t: timeAt(leapFrom + TOUCH[number] * leapLong), power: number === 4 ? 1.2 : 1, number})) : []),
                    ...hops.map(({from, long}) => ({t: timeAt(from + long), power: 1.1, number: 0}))];
  const springs = (t) => {
    let [heave, pitch] = [0, 0];
    for (const hit of kicks) {
      const age = t - hit.t;
      if (age > 1) continue;
      if (age < 0) break;
      heave += hit.s * 0.17 * Math.exp(-age * 6) * Math.sin(age * 17);
      pitch -= hit.s * 0.055 * Math.exp(-age * 5) * Math.sin(age * 15);
    }
    for (const touch of landings) {
      const age = t - touch.t;
      if (age < 0 || age > 1.3) continue;
      heave -= touch.power * 0.52 * Math.exp(-age * 4) * Math.sin(age * 13);
      pitch += touch.power * 0.09 * Math.exp(-age * 4.5) * Math.sin(age * 11);
    }
    return {heave, pitch};
  };
  const bumpOf = (t, late) => {
    let up = 0;
    for (const hit of kicks) {
      const age = t - hit.t - late;
      if (age < -0.25) break;
      if (age < 0.25) up = Math.max(up, 0.2 * hit.s * Math.exp(-((age / 0.07) ** 2)));
    }
    return up;
  };

  // ---- the contact shadows: a soft dark patch where each wheel presses on the road, and one under the body ----
  const soft = picture(64, 64, (pen) => {
    const fade = pen.createRadialGradient(32, 32, 2, 32, 32, 31);
    fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(0.55, "rgba(0,0,0,0.6)"); fade.addColorStop(1, "rgba(0,0,0,0)");
    pen.clearRect(0, 0, 64, 64); pen.fillStyle = fade; pen.fillRect(0, 0, 64, 64);
  });
  const patches = [[0.8, 1.15, 0.7], [0.8, 1.15, 0.7], [0.8, 1.15, 0.7], [0.8, 1.15, 0.7], [3.0, 4.4, 0.5]].map(([wide, long, much]) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}));
    mesh.rotation.order = "YXZ";
    mesh.userData.much = much;
    land.add(mesh);
    return mesh;
  });
  const spotOfWheel = [];                                   // where the four wheels stand now: {s, off, grounded}

  // ---- dust, sparks and water ----
  const bursts = [];
  const spotOf = (t, back = 0, up = 0.2) => course.spot(carS(t) - back, laneAt(carS(t) - back), up + flightAt(carS(t) - back) + liftAt(t));
  for (const hit of kicks) { const at = spotOf(hit.t, 1.5, 0.1); bursts.push({t: hit.t, x: at.x, y: at.y, z: at.z, colour: 0x5a4028, count: 9, speed: 3.5, life: 0.55, size: 0.7 * hit.s, lift: 0.7}); }
  // a few sparks where a part comes off, behind the car so they never cover it
  for (const item of parade) { const at = spotOf(item.t, 2.4, 1.2); bursts.push({t: item.t, x: at.x, y: at.y, z: at.z, colour: 0x8a5a10, count: 36, speed: 8, life: 0.6, size: 0.8}); }
  for (const touch of landings) {
    if (touch.number === 3) continue;                       // the haystack bursts into straw and dust: no light in it
    const at = spotOf(touch.t, 0, 0.1);
    // dust is a light that adds to what is behind it, so on the road it is dim and thin, or it swallows the car
    bursts.push({t: touch.t, x: at.x, y: at.y, z: at.z, colour: [0x6a4a28, 0xc08830, 0x6a88a8, 0x8a6a10, 0x8a6a30][touch.number], count: touch.number ? 60 : 70, speed: 10, life: 0.8, size: touch.number ? 1.1 : 0.8, lift: 0.5});
  }
  // the underbody strikes the road on every hard landing
  for (const touch of landings.filter((one) => one.number !== 3)) for (const [late, side] of [[0.02, 1], [0.08, -1]]) {
    const at = course.spot(carS(touch.t + late) - 0.6, laneAt(carS(touch.t + late)) + side * 0.8, 0.25 + flightAt(carS(touch.t)));
    bursts.push({t: touch.t + late, x: at.x, y: at.y, z: at.z, colour: 0xffa018, count: 34, speed: 7, life: 0.4, size: 0.5, lift: 0.5});
  }
  const sparks = buildSparks(bursts, random, {drag: 2, fall: 7});
  land.add(sparks);

  // ---- light ----
  const hemisphere = new THREE.HemisphereLight(0xcfe4ff, 0x8a6a48, 0.75);
  const sun = new THREE.DirectionalLight(0xffffff, 3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 220});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  const fill = new THREE.DirectionalLight(0x8ab0ff, 0.55);                 // the second colour, from the sky's side
  const glows = [0xffb060, 0x70c8ff, 0xffc070, 0xffa860].map((colour) => new THREE.PointLight(colour, 0, 34, 1.6));
  scene.add(hemisphere, sun, sun.target, fill, fill.target, ...glows);
  scene.fog = new THREE.Fog(0xffffff, 55, 360);
  // what chrome, glass and the wet road mirror: the sky and the ground of each land
  const maker = new THREE.PMREMGenerator(renderer);
  const skies = LOOKS.map((look) => {
    const room = new THREE.Scene();
    const shell = new THREE.SphereGeometry(10, 32, 16);
    const tints = [];
    const spots = shell.attributes.position;
    const colour = new THREE.Color();
    for (let number = 0; number < spots.count; number += 1) {
      const high = spots.getY(number) / 10;
      colour.set(high > 0 ? look.edge : look.near).lerp(new THREE.Color(high > 0 ? look.top : look.road).multiplyScalar(high > 0 ? 1 : 0.4), Math.min(1, Math.abs(high) * 1.5));
      tints.push(colour.r, colour.g, colour.b);
    }
    shell.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
    room.add(new THREE.Mesh(shell, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide})));
    const patch = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(8, 7, 6)}));
    patch.position.set(5, 7, 4);
    room.add(patch);
    return maker.fromScene(room, 0.03).texture;
  });
  scene.environmentIntensity = 0.6;
  const mixed = {near: new THREE.Color(), far: new THREE.Color(), top: new THREE.Color(), edge: new THREE.Color(), sun: new THREE.Color(), haze: new THREE.Color()};
  const one = new THREE.Color();
  function light(t, s, carPoint, heading, rest) {
    for (const colour of Object.values(mixed)) colour.setRGB(0, 0, 0);
    let [high, night, total] = [0, 0, 0];
    for (let number = 0; number < LOOKS.length; number += 1) {
      const from = number ? course.landFrom[number] : -1e9;
      const to = course.landFrom[number + 1] ?? 1e9;
      const weight = smooth(from - 22, from + 22, s) * (1 - smooth(to - 22, to + 22, s));
      if (weight <= 0) continue;
      for (const [name, colour] of Object.entries(mixed)) { one.set(LOOKS[number][name]); colour.r += one.r * weight; colour.g += one.g * weight; colour.b += one.b * weight; }
      high += LOOKS[number].high * weight;
      night += (number === 4 ? weight : 0);
      total += weight;
    }
    for (const colour of Object.values(mixed)) colour.multiplyScalar(1 / total);
    high /= total;
    night /= total;
    if (rest > 0) {                                          // the breath: the sun goes down
      mixed.top.lerp(one.set(0x5a58b8), rest);
      mixed.edge.lerp(one.set(0xff8a42), rest);
      mixed.haze.lerp(one.set(0xf09060), rest);
      mixed.sun.lerp(one.set(0xffa050), rest);
      high = mix(high, 0.16, rest);
    }
    // the sun stands to the right and behind, so shadows lie long across the road; the moon stands full to the side and rims all it meets
    const turn = heading - mix(1.9, 1.35, night);
    const way = new THREE.Vector3(Math.sin(turn) * Math.cos(high), Math.sin(high), -Math.cos(turn) * Math.cos(high));
    sun.position.copy(carPoint).addScaledVector(way, 80);
    sun.target.position.copy(carPoint);
    sun.color.copy(mixed.sun).lerp(one.set(0xc0d8ff), night);
    // on the snow the sun is warm and hard and the shade stays blue
    const snow = smooth(course.landFrom[2] - 22, course.landFrom[2] + 22, s) * (1 - smooth(course.landFrom[3] - 22, course.landFrom[3] + 22, s));
    sun.color.lerp(one.set(0xffcf98), snow * 0.8);
    sun.intensity = mix(mix(3.8, 2.3, night), 4.1, snow);
    scene.environment = skies[course.read(s).land];
    fill.position.copy(carPoint).add(new THREE.Vector3(-way.x * 40, 26, -way.z * 40));
    fill.target.position.copy(carPoint);
    hemisphere.color.copy(mixed.top).lerp(one.set(0xffffff), 0.55);
    hemisphere.groundColor.copy(mixed.near).multiplyScalar(0.8);
    hemisphere.intensity = mix(0.75, 1.3, night);
    hemisphere.color.lerp(one.set(0x3a6ce0), snow * 0.85);
    hemisphere.groundColor.lerp(one.set(0x4a68b4), snow * 0.9);
    hemisphere.intensity *= 1 - snow * 0.4;
    fill.intensity = 0.55 + snow * 0.5;
    scene.environmentIntensity = 0.6 - snow * 0.3;
    scene.fog.near = 55 + snow * 60;
    scene.fog.color.copy(mixed.haze);
    sky.uniforms.top.value.copy(mixed.top);
    sky.uniforms.edge.value.copy(mixed.edge);
    sky.uniforms.sun.value.copy(mixed.sun);
    // the sun seen in the sky stands ahead, low over the far hills
    sky.uniforms.way.value.set(Math.sin(heading - 0.5), 0.1 + high * 0.45, -Math.cos(heading - 0.5)).normalize();
    sky.uniforms.night.value = night;
    sky.uniforms.t.value = t;
    sky.nearPaint.color.copy(mixed.haze).lerp(mixed.far, 0.5);
    sky.farPaint.color.copy(mixed.haze).lerp(mixed.top, 0.35);
    world.stock.paints.glass.emissiveIntensity = night * 2.2;
    // two lamps by the car and two further down the road, over the kerbs and the house fronts; in the jump higher, since they ran through the
    // boat and the haystack there and burnt them white
    const lampHigh = leapAt && t > leapAt.from && t < leapAt.to ? 12 : 4.6;
    glows.forEach((lamp_, number) => {
      lamp_.intensity = night * (number < 2 ? 13 : 80) * (0.7 + song.pulse(number % 2 ? song.snares : song.kicks, t, 6) * 0.6);
      if (number < 2) lamp_.position.copy(carPoint).add(new THREE.Vector3(number ? -4 : 4, 3.5, number ? 3 : -3));
      else course.spot(s + (number === 2 ? 14 : 30), number === 2 ? 5.4 : -5.4, lampHigh, lamp_.position);
    });
  }

  // ---- who is seen, and from where ----
  const cuts = new Set([0, end.from, end.from + 3.6, song.seconds]);
  for (let number = 16; number < pulse.length; number += 16) cuts.add(pulse[number].t);
  // the jump is cut by what the car lands on, the other events in four equal views
  const partsOf = (event) => (event.name === "jump"
    ? [event.from, mix(event.from, event.to, 0.27), timeAt(leapFrom + TOUCH[1] * leapLong) - 1.1, timeAt(leapFrom + TOUCH[2] * leapLong) - 1.0, timeAt(leapFrom + TOUCH[3] * leapLong) - 0.85, event.to]
    : [0, 1, 2, 3, 4].map((number) => mix(event.from, event.to, number / 4)));
  const inner = events.flatMap((event) => partsOf(event).slice(1, -1));
  for (const event of events) for (const at of partsOf(event)) cuts.add(at);
  for (const [from, to] of Object.values(WORKS)) { cuts.add(from); cuts.add(to); }
  if (breath) for (const at of [breath.from, (breath.from + breath.to) / 2, breath.to]) cuts.add(at);
  const sorted = [...cuts].sort((a, b) => a - b);
  const isKept = (t) => events.some((event) => Math.abs(t - event.from) < 0.01 || Math.abs(t - event.to) < 0.01) || (breath && (t === breath.from || t === breath.to)) || t === end.from || t === song.seconds;
  const marks = [0];
  for (const t of sorted.slice(1)) {
    const inside = events.some((event) => t > event.from + 0.01 && t < event.to - 0.01);
    const isQuarter = inner.some((at) => Math.abs(t - at) < 0.01);
    if (inside && !isQuarter) continue;
    if (t - marks.at(-1) < 2.4 && !isQuarter) {
      if (!isKept(t)) continue;
      if (marks.length > 1 && !isKept(marks.at(-1)) && !inner.includes(marks.at(-1))) marks.pop();
    }
    marks.push(t);
  }
  const eventViews = {jump: ["leapUnder", "leapSide", "leapTrain", "leapSail", "leapHay"],avalanche: ["waveFront", "waveHigh", "waveSide", "waveAhead"], tilt: ["tipSide", "tipBehind", "tipFront", "tipWide"]};
  const segments = [];
  let calmCount = 0;
  // every kind of camera comes in turn, in an order picked by chance, so no view is seen twice before each was seen once
  const turns = ["driver", "tail", "down", "hub", "flyer", "long", "side", "pass", "rack", "low", "chicken", "front", "wheel", "above"];
  for (let number = turns.length - 1; number > 0; number -= 1) {
    const other = Math.floor(random() * (number + 1));
    [turns[number], turns[other]] = [turns[other], turns[number]];
  }
  const worksViews = {stairs: ["tail", "hub"], market: ["tail", "hub", "low"], ski: ["ski", "ski"], roofs: ["roofing", "roofGap", "tail"]};
  const worksSeen = {};
  marks.slice(0, -1).forEach((from, number) => {
    const to = marks[number + 1];
    const middle = (from + to) / 2;
    const event = events.find((other) => middle > other.from && middle < other.to);
    let view;
    const work = Object.entries(WORKS).find(([, [a, b]]) => middle > a && middle < b)?.[0];
    if (event) view = eventViews[event.name][Math.min(eventViews[event.name].length - 1, partsOf(event).findLastIndex((at) => at <= middle))];
    else if (breath && middle > breath.from && middle < breath.to) view = calmCount++ % 2 ? "calmBack" : "calm";
    else if (middle > end.from) view = middle > end.from + 3.6 ? "shoreNear" : "shore";
    else if (number === 0) view = "front";
    else if (work) {
      worksSeen[work] = (worksSeen[work] ?? -1) + 1;
      view = worksViews[work][worksSeen[work] % worksViews[work].length];
    } else {
      // a part that overtakes needs a part already lost
      const at = turns.findIndex((name) => name !== "pass" || from > 44);
      view = turns.splice(at, 1)[0];
      turns.push(view);
    }
    segments.push({from, to, view, event: event?.name ?? null, guest: null});
  });
  for (const segment of segments) {
    const spec = VIEWS[segment.view];
    if (segment.event || !spec.eye || spec.isDown || spec.isFixed || spec.hasPass || segment.view.startsWith("shore") || random() > 0.6) continue;
    // nobody stands on the roofs, the stairs, the ski jump or in the burst market
    if (Object.values(WORKS).some(([from, to]) => segment.to > from - 2 && segment.from < to + 2)) continue;
    const loud = song.read(song.intensity, (segment.from + segment.to) / 2);
    const list = loud > 0.6 ? ["band", "sign", "goat"] : ["goat", "snail", "sign"];
    // beyond the car as the camera sees it: ahead of it when the lens is behind, behind it when the lens is ahead
    const eye = VIEWS[segment.view].eye;
    segment.guest = {kind: segment.view.startsWith("calm") ? "snail" : list[Math.floor(random() * list.length)], half: -Math.sign(eye[1]) || 1, ahead: eye[0] > 4 ? -13 : eye[0] < -3 ? 15 : 3};
  }
  const segmentOf = (t) => segments[Math.max(0, segments.findLastIndex((segment) => segment.from <= t))];

  // ---- one moment ----
  const here = {pos: new THREE.Vector3(), ahead: new THREE.Vector3(), side: new THREE.Vector3()};
  const carPoint = new THREE.Vector3();
  const corners = [-1.12, 1.12].flatMap((x) => [0, 3.3].flatMap((y) => [-1.75, 1.75].map((z) => new THREE.Vector3(x, y, z))));
  const seen = corners.map(() => new THREE.Vector3());
  const tipTurn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let wideShare = 0;

  const tallPixels = renderer.getSize(new THREE.Vector2()).y;
  let segmentNow = null;
  let isSearching = false;
  function arrange(t, variant) {
    const segment = segmentOf(t);
    segmentNow = segment;
    const s = carS(t);
    const speed = (carS(t + 0.1) - carS(t - 0.1)) / 0.2;
    course.read(s, here);
    const heading = here.heading;
    const slope = Math.asin(clamp(-here.ahead.y, -0.6, 0.6));
    const slide = clamp(here.turn * 9, -0.32, 0.32) * clamp(speed / 20);
    const off = laneAt(s);
    const flight = flightAt(s);
    const lift = liftAt(t);
    const stand = flight ? 0 : surface(s);
    // as the land stands up like a wall the car no longer drives: it falls along it, off its wheels
    const fall = smooth(0.5, 1.2, tipAtTime(t));
    const u = (s - leapFrom) / leapLong;
    const isFlying = u > 0 && u < 1;
    const hop = hopAt(s);
    const isHopping = hop.u >= 0;
    // how much the wheels hang: 0 on the road, 1 in the air or falling
    const air = isFlying ? 1 : Math.max(isHopping ? smooth(0, 0.1, hop.u) * smooth(1, 0.9, hop.u) : 0, smooth(0, 0.3, fall));
    // on the road the body lies on its two axles, a kick's ridge under the front one first
    const late = (z) => (z > 0 ? 0 : 2.2 / Math.max(6, speed));
    const groundOf = (z) => roadTop(s + z, off) + 0.45 * bumpOf(t, late(z)) + lift;
    const [front, back] = [groundOf(1.12), groundOf(-1.08)];
    const isGrounded = !isFlying && !isHopping;
    const above = isGrounded ? mix(mix(front, back, 0.51) - 0.02 - here.pos.y, stand + lift, smooth(0, 0.3, fall)) : flight + lift;
    course.spot(s, off, above + Math.sin(t * 7) * lift * 0.05 + fall * (1.1 + Math.abs(Math.sin(t * 4.3)) * 1.7), carPoint);
    const rest = breath ? smooth(breath.from - 0.6, breath.from + 0.8, t) * smooth(breath.to + 0.6, breath.to - 0.8, t) : 0;

    // the car
    rig.position.copy(carPoint);
    const pitched = isGrounded ? mix(Math.atan2(back - front, 2.2), slope, smooth(0, 0.3, fall)) : slope * (isFlying ? smooth(0, 0.1, u) * 0.3 + smooth(0.9, 1, u) * 0.7 : 1);
    rig.rotation.set((isHopping ? Math.sin(hop.u * Math.PI * 2) * -0.16 : 0) + pitched + Math.sin(t * 6.3) * lift * 0.02, Math.PI - heading - slide - (lift ? Math.sin(t * 1.7) * lift * 0.06 : 0), 0);
    pivot.rotation.x = (isFlying ? Math.PI * 6 * smooth(0.08, 0.53, u) : 0) + fall * Math.sin(t * 2.6) * 0.45;
    pivot.rotation.z = fall * Math.sin(t * 1.9 + 1) * 0.35;
    const now = springs(t);
    const after = springs(t - 0.16);
    const wheelGone = t >= lostAt.wheelRR;
    let lean = clamp(course.read(s - 3).turn * 13, -0.24, 0.24) * clamp(speed / 20) + Math.sin(t * 8.3) * 0.012 * clamp(speed / 20) -(wheelGone ? 0.07 : 0);
    const cough = smooth(end.stop - 2.2, end.stop - 1.6, t) * smooth(end.stop + 0.6, end.stop, t);
    const touch = landings.reduce((sum, one) => (t > one.t && t < one.t + 0.6 ? sum + Math.exp(-(t - one.t) * 8) : sum), 0);
    const slow = clamp(course.read(carS(t - 0.3)).turn * 8, -0.1, 0.1);
    rig.updateMatrixWorld(true);
    const inLand = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(car.matrix).applyMatrix4(pivot.matrix).applyMatrix4(rig.matrix);
    car.show({t, spin: s / WHEEL, steer: slide * 1.2, heave: now.heave * (1 - rest) + Math.sin(t * 38) * cough * 0.05,
              pitch: now.pitch * (1 - rest) - (wheelGone ? 0.035 : 0), lean, sway: [slow + Math.sin(t * 5.1) * 0.015 + after.pitch * 0.5, after.heave * 0.9 + Math.max(0, Math.sin(Math.PI * clamp((hop.u - 0.2) / 0.8))) * (isHopping ? 0.16 : 0)],   // the load leaves the rack a moment after the car leaves the road
              // from the driver's seat the roof and its load are off, and the windscreen's frame stands against the sky
              has: (name) => !(t >= lostAt[name]) && !(segment.view === "driver" && /case|cage|rope|pot|roll$/.test(name)),
              isOpen: segment.view === "driver", wind: clamp(speed / 28, 0.3, 1),
              tie: Math.max(breath ? smooth(breath.from + 0.4, breath.from + 2.4, t) * smooth(breath.to + 0.3, breath.to - 0.6, t) : 0, smooth(end.from + 2.6, end.stop - 0.6, t)),
              // each wheel is set on the road under it, pressed 2 cm into it, and hangs only in the air
              drop: (corner) => {
                const [half, z] = [corner % 2 ? 1 : -1, corner < 2 ? 1.12 : -1.08];
                const centre = inLand(half * 0.98, WHEEL, z);
                const side = off + (centre.x - carPoint.x) * here.side.x + (centre.z - carPoint.z) * here.side.z;
                const along = s + (centre.x - carPoint.x) * Math.sin(heading) - (centre.z - carPoint.z) * Math.cos(heading);
                const pressed = (roadTop(along, side) + 0.45 * bumpOf(t, late(z)) + lift + WHEEL - 0.02 - centre.y) / Math.cos(rig.rotation.x);
                spotOfWheel[corner] = {s: along, off: side, isDown: air === 0 && lift === 0};
                return mix(pressed, -0.26 + Math.sin(t * 9 + corner * 2.3) * 0.06, air);
              }});
    rig.updateMatrixWorld(true);
    // the shadows of the contact lie on the road, and fade as the car leaves it
    patches.forEach((patch, number) => {
      const at = spotOfWheel[number] ?? {s, off};
      const gone = number < 4 ? t >= lostAt[["wheelFL", "wheelFR", "wheelRL", "wheelRR"][number]] : false;
      course.spot(at.s, at.off, 0, patch.position).y = roadTop(at.s, at.off) + lift + 0.012;
      patch.rotation.set(-Math.atan((roadTop(at.s + 0.5, at.off) - roadTop(at.s - 0.5, at.off))), Math.PI - heading - slide, 0);
      patch.material.opacity = patch.userData.much * (1 - air) * (isHopping || isFlying ? 0 : 1);
      patch.visible = !gone && patch.material.opacity > 0.02 && lift === 0;
    });

    // the parade of what it has lost
    const kick = song.pulse(song.kicks, t, 8);
    for (const item of parade) {
      const age = t - item.t;
      item.own.visible = age >= 0;
      if (age < 0) continue;
      if (item.name === "fenderRL") {
        // the last piece: it drops beside the car, on the lens's side, bounces and lies down
        const home = item.home.clone().applyMatrix4(car.matrix).applyMatrix4(pivot.matrix).applyMatrix4(rig.matrix);
        const drop = Math.max(0, home.y - carPoint.y - age * age * 3.2);
        item.own.position.copy(home).addScaledVector(here.side, Math.min(age, 1) * 1.5).addScaledVector(here.ahead, -Math.min(age, 1.2) * 0.8);
        item.own.position.y = carPoint.y + 0.2 + drop + Math.abs(Math.sin(age * 7)) * Math.exp(-age * 3) * 0.7;
        item.own.rotation.set(0, Math.PI - heading + age * 1.2, smooth(0, 0.8, age) * 1.45);
        continue;
      }
      const grow = smooth(0, 2.4, age);
      const at = s - item.behind * grow - 0.5;
      // in its own view one lost part, a wheel once there is one, overtakes the car
      const isPassing = VIEWS[segment.view].hasPass && item === passer(segment);
      const along = course.read(at);
      const bounce = Math.abs(Math.sin(age * 4.2 + item.number)) * (0.15 + 0.75 * kick + 0.5 * Math.exp(-age)) * (1 - rest) * smooth(end.stop, end.from, t);
      const point = course.spot(at, mix(off, laneAt(at) + Math.sin(item.number * 2.4 + age * 0.7) * 2.4, grow), item.radius * 0.9 + bounce + flightAt(at) + lift * Math.exp(-(((s - at) / 20) ** 2)));
      const turned = at / item.radius;
      if (item.isWheel) item.own.rotation.set(turned, Math.PI - along.heading, Math.sin(age * 3) * 0.12);
      else item.own.rotation.set(turned * 0.45 * smooth(end.stop + 0.5, end.from, t), Math.PI - along.heading + Math.sin(age * 1.9 + item.number) * 0.8, Math.sin(age * 2.7 + item.number) * 0.5);
      if (age < 0.8) {
        // in the land's own measure, not the world's: the land may stand tipped from the frame before
        const home = item.home.clone().applyMatrix4(car.matrix).applyMatrix4(pivot.matrix).applyMatrix4(rig.matrix);
        const move = smooth(0, 0.8, age);
        point.lerpVectors(home, point, move).y += Math.sin(move * Math.PI) * 1.6;
      }
      item.own.position.copy(point);
      item.own.scale.setScalar(isPassing ? 1.8 : 1);
      if (isPassing) {
        const way = s + mix(-2.6, 3.8, (t - segment.from) / (segment.to - segment.from));
        course.spot(way, off + 2.3,item.radius + Math.abs(Math.sin(t * 6)) * 0.5 + surface(way) + flightAt(way), item.own.position);
        item.own.rotation.set(way / item.radius, Math.PI - course.read(way).heading, 0);
      }
    }

    flyers.show(t);
    roadworks.show(t);
    if (!isSearching) sparks.show(t);

    // the guest of this view
    for (const guest of Object.values(guests.own)) guest.visible = false;
    if (segment.guest) {
      const {kind, half} = segment.guest;
      const own = guests.own[kind];
      const middle = carS((segment.from + segment.to) / 2);
      const at = kind === "snail" ? s + mix(-6, 8, (t - segment.from) / (segment.to - segment.from)) : middle + segment.guest.ahead;
      const side = half * (kind === "snail" ? 2.9 : 4.5);
      const road = course.read(at);
      course.spot(at, kind === "snail" ? clamp(off + half * 2.7, -3.2, 3.2) : side, kind === "snail" ? 0 : Math.max(0, groundAt(at, side)), own.position);
      own.rotation.y = kind === "snail" ? Math.PI - road.heading : -road.heading + (kind === "goat" ? half * 0.5 : -half * 0.5);
      own.visible = true;
      own.userData.show?.(t, at - s);
    }

    // the jump
    leap.visible = Boolean(leapAt) && t > leapAt.from - 2 && t < leapAt.to + 2;
    if (leap.visible) {
      const {geese, cloud, train, boat, hay, sail, masts, throwAt} = leap.parts;
      const place = (own, share_, shift = 0) => {
        const at = leapFrom + share_ * leapLong + shift;
        const road = course.read(at);
        own.position.copy(road.pos);
        own.rotation.set(-Math.asin(clamp(-road.ahead.y, -0.6, 0.6)), -road.heading, 0, "YXZ");
        return road;
      };
      place(train, TOUCH[1], clamp((s - leapFrom - TOUCH[1] * leapLong) * 0.45, -14, 9));
      place(boat, TOUCH[2]);
      place(hay, TOUCH[3]);
      const sailTouch = landings.find((one_) => one_.number === 2);
      swingSail(sail, t, sailTouch ? Math.exp(-(((t - sailTouch.t) / 0.22) ** 2)) * 1.1 + 0.15 : 0.15);
      // the landing breaks the boat: the masts snap outward and the sail comes down with them
      const broken = sailTouch ? t - sailTouch.t - 0.18 : -1;
      for (const {mast, half} of masts) mast.rotation.z = -half * 1.35 * smooth(0, 0.6, broken) ** 2;
      sail.mesh.position.y = -3.6 * smooth(0.05, 0.75, broken) ** 2;
      // and bursts the haystack
      const hayTouch = landings.find((one_) => one_.number === 3);
      const burst = hayTouch ? t - hayTouch.t - 0.08 : -1;
      throwAt(burst);
      const tApex = timeAt(leapFrom + 0.3 * leapLong);
      const apex = course.spot(leapFrom + 0.3 * leapLong, 0, flightAt(leapFrom + 0.3 * leapLong));
      const road = course.read(leapFrom + 0.3 * leapLong);
      cloud.position.copy(apex).y -= 7.5;                  // under the car: it flies over the cloud, never inside it
      cloud.scale.setScalar(0.8);
      geese.forEach((bird, number) => {
        const rank = Math.ceil(number / 2);
        const half = number % 2 ? 1 : -1;
        const age = t - tApex;
        // the flock flies the car's way, well beside it: it is flown through, and never stands between the lens and the car
        bird.position.copy(apex).addScaledVector(road.side, -7.5 - rank * 0.7 + half * rank * 0.9).addScaledVector(road.ahead, age * 3.5 + 6 - rank * 2 + Math.sin(t * 3 + number) * 0.3);
        bird.position.y += half * rank * 0.55 - 1.5 + Math.sin(t * 7 - rank) * 0.3;
        bird.rotation.y = Math.atan2(road.ahead.x, road.ahead.z);
        bird.scale.setScalar(1.35);
        bird.userData.wings.forEach((wing, side) => { wing.rotation.z = (side ? 1 : -1) * Math.sin(t * 9 - rank * 0.7) * 0.75; });
      });
    }

    // the avalanche
    const much = waveAt ? smooth(waveAt.from - 0.3, waveAt.from + 1.2, t) * smooth(waveAt.to + 0.5, waveAt.to - 0.7, t) : 0;
    wave.visible = much > 0.01;
    if (wave.visible) {
      wave.draw(course, t, s, much, lift);
      wave.arches.forEach((arch, number) => {
        const at = carS(mix(waveAt.from, waveAt.to, (number + 0.75) / 5.2));
        const road = course.read(at);
        arch.position.copy(road.pos);
        arch.rotation.y = -road.heading;
      });
    }

    // the land tips up
    const tilt = tipAtTime(t);
    tip.visible = tilt > 0.01;
    if (tip.visible) tip.draw(course, t, s, clamp(tilt / 0.5), t - tipAt.from);
    tipTurn.setFromAxisAngle(here.side, -tilt);
    land.quaternion.copy(tipTurn);
    land.position.copy(carPoint).sub(carPoint.clone().applyQuaternion(tipTurn));
    land.updateMatrixWorld(true);
    if (!isSearching) falls.show(course, t, s, clamp(tilt / 0.7));

    // the camera: its offsets are turned by the variant, and lean with the road and, most of the way, with the tipped land
    const view = isFromSide ? {eye: [0, -8, 0.7], look: [0, 0, 0.7], share: 0.62} : VIEWS[segment.view];
    const [turn, raise, far] = VARIANTS[variant];
    const share_ = (t - segment.from) / (segment.to - segment.from);
    const ahead = new THREE.Vector3(Math.sin(heading), 0, -Math.cos(heading));
    const right = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading));
    const lean_ = slope * (isFlying ? 0 : 1) + tilt * 0.6;
    thrown.visible = false;
    camera.up.set(0, 1, 0);
    const middle = car.localToWorld(new THREE.Vector3(0, 1.6, 0));
    if (view.mount) {
      // fixed to the car: it shakes and turns with it
      const [from, to] = view.mount.map((spot) => car.localToWorld(new THREE.Vector3(...spot)));
      camera.up.set(0, 1, 0).transformDirection(car.matrixWorld);
      camera.position.copy(from);
      camera.lookAt(to);
      camera.fov = isTall ? view.fov * 1.2 / TALL_WIDER : view.fov;
      wideShare = 1;
      finish(t, s, carPoint, heading, rest, tipTurn, middle);
      return segment;
    }
    if (view.stand) {
      // a camera that stands still beside what the car lands on, and watches it come and go
      const at = leapFrom + TOUCH[view.stand] * leapLong;
      const spot = course.spot(at, view.side * far, view.up + raise, new THREE.Vector3()).applyMatrix4(land.matrixWorld);
      const thing = course.spot(at, 0, view.stand === 2 ? 3.6 : 2.4, new THREE.Vector3()).applyMatrix4(land.matrixWorld);
      camera.position.copy(spot);
      // while the car comes, the eye looks between it and the thing and opens wide enough for both; as it leaves, the eye turns after it
      const touch = timeAt(at);
      const after = smooth(touch - 0.1, touch + 0.6, t);
      const [toThing, toCar] = [thing.sub(spot).normalize(), middle.clone().sub(spot).normalize()];
      const apart = toThing.angleTo(toCar);
      const way = toThing.lerp(toCar, mix(0.52, 0.96, after)).normalize();
      camera.lookAt(spot.clone().add(way));
      const both = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.min(1.3, apart * 0.62 + 0.1)) / aspect));
      const fov = mix(clamp(both, 40, isTall ? 100 : 75), isTall ? 62 : 40, after);
      camera.fov = isTall ? fov / TALL_WIDER : fov;
      wideShare = 0.25;
      finish(t, s, carPoint, heading, rest, tipTurn, middle);
      return segment;
    }
    const offset = ([f, r, h], out) => {
      out.copy(ahead).multiplyScalar(f * Math.cos(lean_)).addScaledVector(right, r).addScaledVector(up, h - f * Math.sin(lean_));
      return out;
    };
    const eye = offset(view.eye, new THREE.Vector3()).multiplyScalar(far * mix(1.07, 0.93, share_));
    eye.applyAxisAngle(up, turn + (share_ - 0.5) * 0.22);
    eye.y += raise;
    // in a small jump the camera stays low, so the car is seen to leave the road
    const base = carPoint.clone();
    if (isHopping) base.y -= hop.up * 0.55;
    eye.add(base);
    const look = offset(view.look, new THREE.Vector3()).add(base);
    if (tilt < 0.05) {
      // the ground where the lens really stands, after it was turned about the car
      const away = eye.clone().sub(carPoint);
      const at = s + away.dot(ahead);
      const floor = course.read(at).pos.y + groundAt(at, off + away.dot(right)) + 0.6 + (much > 0.01 ? lift : 0);
      eye.y = Math.max(eye.y, floor);
    }
    if (view.isFixed) {
      // the long lens stands far down the road and waits
      const at = carS(mix(segment.from, segment.to, 0.75)) + view.eye[0] * 0.8;
      course.spot(at, view.eye[1], view.eye[2] + raise + Math.max(0, groundAt(at, view.eye[1])), eye).applyMatrix4(land.matrixWorld);
    }
    camera.position.copy(eye);
    if (isHopping) middle.y -= hop.up * 0.2;
    if (view.isDown) camera.up.copy(ahead);
    camera.lookAt(look.lerp(middle, segment.view === "above" ? 0.75 : 0.9));
    // the tipped land: the camera rolls too, so the horizon stands steep in the picture
    if (tilt > 0.01) camera.rotateZ(tilt * (segment.view === "tipSide" ? 0.25 : segment.view === "tipFront" ? -0.55 : 0.6));
    camera.updateMatrixWorld(true);
    // without its roof and load the car is low; a view with a guest opens wide enough to hold it
    frame(segment.guest ? {...view, share: view.share * 0.78} : view,t < lostAt.roof ? 3.3 : 2.6);
    // every kick of the drum shakes the lens
    const shake = song.pulse(song.kicks, t, 10) * 0.011 * clamp(speed / 20);
    camera.rotateX(Math.sin(t * 71) * shake);
    camera.rotateZ(Math.sin(t * 53) * shake * 1.5);
    camera.position.y += Math.sin(t * 61) * shake * 6;
    camera.updateMatrixWorld(true);
    if (view.hasCase) {
      // the suitcase that flies with the lens, tumbling in a lower corner of the picture
      camera.rotateZ(Math.sin(t * 2.1) * 0.22);
      camera.updateMatrixWorld(true);
      thrown.visible = true;
      thrown.position.set((isTall ? 0.55 : 1.35) + Math.sin(t * 3) * 0.12, -0.72 + Math.sin(t * 4.3) * 0.12, -2.7).applyMatrix4(camera.matrixWorld);
      thrown.rotation.set(t * 2.7, t * 3.4, t * 1.9);
      thrown.scale.setScalar(0.75);
    }
    finish(t, s, carPoint, heading, rest, tipTurn, middle);
    return segment;
  }

  // which lost part overtakes in this view: the wheel once it is off, before that the newest piece of luggage
  function passer(segment) {
    return parade.find((item) => item.name === "wheelRR" && segment.from > item.t + 3) ?? parade.findLast((item) => item.t < segment.from - 3 && /case|pot|roll/.test(item.name)) ?? parade[0];
  }

  function finish(t, s, carPoint_, heading, rest, tipTurn_, middle) {
    camera.updateMatrixWorld(true);
    const sight = [land.worldToLocal(camera.position.clone()), land.worldToLocal(middle.clone())];
    world.show(t, s, sight, Boolean(VIEWS[segmentNow.view].isFixed || VIEWS[segmentNow.view].hasPass));
    if (isSearching) return;                                 // the search for a camera's place looks at neither dust nor light
    // where the car was at an earlier moment, for the dust and stones it left there
    near.show(t, s, (te) => {
      const at = carS(te);
      return {s: at, off: laneAt(at), up: flightAt(at) + surface(at) + liftAt(te)};
    }, (te) => {
      const at = carS(te);
      return flightAt(at) > 0.4 || liftAt(te) > 0.4 || tipAtTime(te) > 0.5 ? 0 : clamp((carS(te + 0.1) - carS(te - 0.1)) / 0.2 / 26);
    }, smooth(course.landFrom[4] - 20, course.landFrom[4] + 20, s) * smooth(course.landFrom[5] + 20, course.landFrom[5] - 20, s), tallPixels, sight);

    light(t, s, carPoint_, heading, rest);
    sky.dome.position.copy(camera.position);
    sky.far.position.set(camera.position.x, carPoint_.y, camera.position.z);
    sky.far.quaternion.copy(tipTurn_);
    const low = smooth(course.landFrom[3] - 30, course.landFrom[3] + 30, s) * smooth(course.landFrom[4] + 30, course.landFrom[4] - 30, s) + smooth(course.landFrom[5] - 30, course.landFrom[5] + 10, s);
    sky.sea.position.y = mix(-70, -16, clamp(low));
    sky.sea.material.color.copy(mixed.far).lerp(one.set(0x1f86b8), clamp(low));
  }

  // zooms so the car takes its share of the width; a tall picture asks for more of it
  function frame(view, height) {
    for (const corner of corners) if (corner.y > 0) corner.y = height;
    car.updateWorldMatrix(true, false);
    let [left, rightmost, bottom, top] = [1e9, -1e9, 1e9, -1e9];
    corners.forEach((corner, number) => {
      const point = seen[number].copy(corner).applyMatrix4(car.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const depth = Math.max(0.5, -point.z);
      [left, rightmost, bottom, top] = [Math.min(left, point.x / depth), Math.max(rightmost, point.x / depth), Math.min(bottom, point.y / depth), Math.max(top, point.y / depth)];
    });
    const wanted = isTall ? Math.min(0.68, view.share * 1.65) : view.share;
    const tall = Math.max((rightmost - left) / (2 * wanted) / aspect, (top - bottom) / (2 * 0.8), Math.max(Math.abs(top), Math.abs(bottom)) * 1.06);
    // the long lens may close far down, or the car it waits for stays a speck
    const fov = clamp(THREE.MathUtils.radToDeg(Math.atan(tall)) * 2, view.isFixed ? 4 : 14, isTall ? 80 : 62);
    camera.fov = isTall ? fov / TALL_WIDER : fov;
    wideShare = (rightmost - left) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect);
  }

  // ---- is the car seen, and nothing at the lens ----
  const caster = new THREE.Raycaster();
  const targets = [[0, 0.7, 0], [0, 1.6, 0], [0, 2.4, 0], [0.9, 1.1, 1.2], [-0.9, 1.1, 1.2], [0.9, 1.1, -1.2], [-0.9, 1.1, -1.2]].map((spot) => new THREE.Vector3(...spot));
  function listSolid(isMeasured) {
    const list = [];
    const walk = (part) => {
      // what lies flat on the ground or is thin blades never hides the car: it is left out of the search. So are the houses and trees,
      // which give way to the line of sight by themselves; the check still asks them
      if (!part.visible || part === rig || part === sparks || part === near || part.userData.isLow || (!isMeasured && part === world.stock)) return;
      if (part.isMesh && !part.material.transparent) {
        if (part.isInstancedMesh && !part.frustumCulled) part.boundingSphere = null;
        list.push(part);
      }
      for (const child of part.children) walk(child);
    };
    walk(land);
    return list;
  }
  // how far each wheel's bottom stands above what is drawn under it, in m, when the car is on the road; below 0 it presses in
  function gapsNow() {
    const drawn = [];
    const walk = (part) => {
      if (!part.visible || part === rig || part === sparks || part === near || patches.includes(part)) return;
      if (part.isMesh && !part.material.transparent) drawn.push(part);
      for (const child of part.children) walk(child);
    };
    walk(land);
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(land.quaternion);
    return car.hubs.flatMap((hub, corner) => {
      if (!hub.visible || !spotOfWheel[corner]?.isDown) return [];
      const centre = hub.getWorldPosition(new THREE.Vector3());
      caster.set(centre.clone().addScaledVector(down, -0.15), down);
      caster.near = 0;
      caster.far = 3;
      const found = caster.intersectObjects(drawn, false)[0];
      return [found ? found.distance - 0.15 - WHEEL : 3];
    });
  }
  function judge(isMeasured = true) {
    // a camera fixed to the car sees it from on it
    if (VIEWS[segmentNow.view].mount) return {hidden: 0, lens: 0, wide: 1, gaps: isMeasured ? gapsNow() : []};
    const solid = listSolid(isMeasured);
    const eye = camera.position;
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    const middle = car.localToWorld(new THREE.Vector3(0, 1.3, 0)).project(camera);
    const out = Math.abs(middle.x) > 0.92 || Math.abs(middle.y) > 0.95 || middle.z > 1;
    let hidden = 0;
    for (const spot of targets) {
      const point = car.localToWorld(spot.clone());
      const way = point.clone().sub(eye);
      const length = way.length();
      caster.set(eye, way.divideScalar(length));
      caster.near = 0.1;
      caster.far = length - 0.4;
      if (caster.intersectObjects(solid, false).length) hidden += 1;
    }
    let lens = 0;
    for (const x of [-0.8, 0, 0.8]) for (const y of [-0.8, 0, 0.8]) {
      caster.setFromCamera(new THREE.Vector2(x, y), camera);
      caster.near = 0.05;
      caster.far = 1.6;
      if (caster.intersectObjects(solid, false).length) lens += 1;
    }
    return {hidden: out ? targets.length : hidden >= 3 ? hidden : 0, out, lens, wide: wideShare, gaps:isMeasured ? gapsNow() : []};
  }
  const chosen = new Map();
  function variantOf(segment) {
    if (!chosen.has(segment)) {
      let [best, bestBad] = [0, Infinity];
      for (let variant = 0; variant < (VIEWS[segment.view].mount ? 1 : VARIANTS.length) && bestBad > 0; variant += 1) {
        let bad = 0;
        for (let t = segment.from + 0.02; t < segment.to && bad < bestBad; t += segment.event ? 0.2 : 0.14) {
          arrange(t, variant);
          const found = judge(false);
          bad += (found.hidden ? 1 : 0) + (found.lens ? 1 : 0);
        }
        if (bad < bestBad) [best, bestBad] = [variant, bad];
      }
      chosen.set(segment, best);
    }
    return chosen.get(segment);
  }

  // every view's place is worked out once here, so no frame of a video waits for its camera's search
  isSearching = true;
  for (const segment of segments) if (isFromSide) chosen.set(segment, 0); else variantOf(segment);
  isSearching = false;

  const covered = events.reduce((sum, event) => sum + event.to - event.from, 0);
  console.log(`downhill: extreme events ${events.map((event) => `${event.name} ${event.from.toFixed(1)}-${event.to.toFixed(1)}`).join(", ")}; ${covered.toFixed(1)} s covered`);
  return {
    plan: {events, covered, breath, starts, lost: lostAt, landings: landings.filter((touch) => touch.number).map((touch) => +touch.t.toFixed(2)),segments: segments.map((segment) => [+segment.from.toFixed(2), segment.view, segment.guest?.kind ?? ""])},
    draw(t) {
      const variant = variantOf(segmentOf(t));
      arrange(t, variant);
      stage.render(t, song.pulse(song.kicks, t, 9) * 0.25);
    },
    check() { return judge(); },
  };
}
