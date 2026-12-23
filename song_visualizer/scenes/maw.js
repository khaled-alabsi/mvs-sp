// A creature of scrap with a wolf's shoulders and a crocodile's jaw crawls out of a yard at night, no larger than a dog, and eats the world:
// cans, cars on a motorway, a train, the light of a power station, a harbour. With every part of the song he is larger (the world round him
// shrinks to show it), and what he ate grows on him. In the loudest part three things happen: he bites a city block out of the ground and the
// view falls down his throat, he breathes in the sky, and he bites the moon. At the end only his eyes are left, and the last word is his bite.
import * as THREE from "three";
import {BODY_Z, PAW_REST, buildBeast} from "../kit/maw-beast.js";
import {BITE, HOWL, NEUTRAL, SIZES, at, biteKeys, headFor, mouthOf, planSong, pose, readKeys} from "../kit/maw-acts.js";
import {buildBeams, buildBlock, buildGullet, buildMoon, buildPlanet, buildStorm} from "../kit/maw-events.js";
import {buildCityField, buildRoofGear, buildTowers} from "../kit/maw-city.js";
import {buildDust, buildHaze, buildMirror, buildRange} from "../kit/maw-land.js";
import {buildSurround} from "../kit/maw-light.js";
import {buildMetalMaterial} from "../kit/maw-parts.js";
import {buildGlow, buildHarbour, buildMotorway, buildPower, buildRailway, buildSteam, buildYard, isBefore} from "../kit/maw-places.js";
import {buildBike, buildCan, buildCar, buildCarriage, buildShip, buildStadium, buildTrophies} from "../kit/maw-props.js";
import {GROUND, buildGround, buildSky} from "../kit/maw-world.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

// the light of each place
const LOOKS = {
  yard: {zenith: 0x03060e, horizon: 0x14302c, glow: 0x0a2c1c, cloud: 0x101e28, stars: 1, cover: 0.45, key: [0xffe8d0, 3.0], rim: [0x8affc0, 1.3], hemi: [0x66708a, 0x22180e, 0.85], fog: 0.0042,
         ground: "yard", lamp: 0x72e89a, towers: [0x0c4a44, 0x2ac88a, 0xc8ffe0], env: {top: 0x141a2a, middle: 0x34404a, low: 0x0c0a08, lamps: [[-0.8, 0.5, 0xfff0e0, 4.5], [2.3, 0.35, 0x60e890, 2], [0.9, 0.7, 0xffb070, 4], [3.6, 0.6, 0x90a8ff, 4]]}},
  motorway: {zenith: 0x070a1c, horizon: 0x4a2410, glow: 0x7a3000, cloud: 0x241820, stars: 0.5, cover: 0.55, key: [0xffd0a0, 2.6], rim: [0xff7a10, 3.2], hemi: [0x5a5a8a, 0x2a1408, 0.8], fog: 0.0036,
         ground: "motorway", lamp: 0xff9a30, towers: [0x6a2408, 0xff7a20, 0xffd8a0], env: {top: 0x0c1028, middle: 0x6a3818, low: 0x0c0806, lamps: [[-0.8, 0.5, 0xffe0b0, 5], [2.4, 0.3, 0xff8a20, 6], [0.9, 0.7, 0xff9a40, 4], [3.8, 0.5, 0x6080ff, 3]]}},
  rail: {zenith: 0x040a1e, horizon: 0x27486e, glow: 0x12324e, cloud: 0x233550, stars: 0.9, cover: 0.42, key: [0xcfe0ff, 2.9], rim: [0x6aa8ff, 2.8], hemi: [0x5a78b0, 0x141210, 0.95], fog: 0.0032,
         ground: "rail", lamp: 0xa8c8ff, towers: [0x14306a, 0x3a8aff, 0xd0e8ff], env: {top: 0x0a142c, middle: 0x3a6090, low: 0x0a0a0e, lamps: [[-0.8, 0.6, 0xe0ecff, 5], [2.3, 0.3, 0xff5030, 4], [0.9, 0.5, 0xffd8a0, 3], [3.7, 0.7, 0x80b0ff, 4]]}},
  power: {zenith: 0x020616, horizon: 0x102a5a, glow: 0x123a8a, cloud: 0x1a2650, stars: 0.7, cover: 0.5, key: [0xc8d8ff, 2.5], rim: [0x40a0ff, 3.4], hemi: [0x4a60a8, 0x0e0c14, 0.8], fog: 0.0030,
         ground: "city", lamp: 0x60b0ff, towers: [0x1430a0, 0x30a0ff, 0xe0f8ff], env: {top: 0x081030, middle: 0x2850a0, low: 0x06060c, lamps: [[-0.8, 0.5, 0xd0e8ff, 6], [2.3, 0.35, 0x40a0ff, 6], [0.9, 0.7, 0xffffff, 3], [3.8, 0.5, 0xa060ff, 3]]}},
  harbour: {zenith: 0x080818, horizon: 0x7a1a14, glow: 0x9a2408, cloud: 0x2a1228, stars: 0.4, cover: 0.6, key: [0xffe4d0, 3.0], rim: [0xff3418, 2.8], hemi: [0x5a5a8a, 0x10080a, 0.9], fog: 0.0030,
         ground: "sea", lamp: 0xb84838, towers: [0x6a0a18, 0xff3a28, 0xffb8a0], env: {top: 0x1c0810, middle: 0x8a2a1c, low: 0x0c0608, lamps: [[-0.8, 0.5, 0xffd0b0, 5], [2.3, 0.3, 0xff3018, 6], [0.9, 0.7, 0xffa060, 4], [3.7, 0.5, 0x6070c0, 3]]}},
  swallow: {zenith: 0x1a0206, horizon: 0xb03408, glow: 0xd04a04, cloud: 0x50100a, stars: 0.2, cover: 0.68, key: [0xffd0a0, 3.0], rim: [0xff5a10, 4.0], hemi: [0xa0506a, 0x301004, 0.9], fog: 0.0028,
         ground: "city", lamp: 0xff6a20, towers: [0x7a1408, 0xff5a10, 0xffd090], env: {top: 0x2a0808, middle: 0xb04010, low: 0x140604, lamps: [[-0.8, 0.5, 0xffe0c0, 6], [2.3, 0.2, 0xff6a10, 8], [0.9, 0.6, 0xff9030, 5], [3.7, 0.5, 0x8040c0, 3]]}},
  storm: {zenith: 0x0c0426, horizon: 0x4a20a0, glow: 0x6a28d0, cloud: 0x2c1460, stars: 0, cover: 0.85, key: [0xd8c8ff, 3.0], rim: [0xa060ff, 4.0], hemi: [0x8a6ae0, 0x140a28, 1.05], fog: 0.0030,
         ground: "city", lamp: 0xb080ff, towers: [0x3010a0, 0x9048ff, 0xe8d8ff], env: {top: 0x180a48, middle: 0x6a38c0, low: 0x0c0618, lamps: [[-0.8, 0.5, 0xf0e8ff, 6], [2.3, 0.3, 0x9040ff, 7], [0.9, 0.7, 0x60e0ff, 4], [3.7, 0.5, 0xff40c0, 3]]}},
  moon: {zenith: 0x000208, horizon: 0x040c24, glow: 0x0a1840, cloud: 0x101a38, stars: 1.4, cover: 0.12, key: [0xdce8ff, 3.2], rim: [0x6090ff, 3.6], hemi: [0x5068a0, 0x080a14, 0.7], fog: 0,
         ground: null, lamp: 0x80a8ff, towers: [0x182a80, 0x5a8aff, 0xe8f0ff], env: {top: 0x040818, middle: 0x1c3060, low: 0x040408, lamps: [[-0.8, 0.5, 0xeef4ff, 7], [2.3, 0.4, 0x5080ff, 5], [0.3, 0.8, 0xffffff, 4], [3.7, 0.3, 0xffa050, 2]]}},
};

const UP = new THREE.Vector3(0, 1, 0);

export function buildMaw({renderer, song, random, study}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const stage = buildStage(renderer, {fov: 34, glow: 0.36, glowRadius: 0.5, glowFrom: 0.93, tallWider: 1, contrast: 0.3});
  const {scene, camera} = stage;
  camera.far = 2400;
  const plan = planSong(song, random);
  const {pulseList, period, chapters, chapterOf, chapterAt, meals, timeOf, musicAt, gaitAt} = plan;

  // how loud each frequency is, for its own measure
  const limits = Array.from({length: 24}, (_, place) => {
    const values = [];
    for (let t = 0; t < song.seconds; t += 0.23) values.push(song.bandAt(t, place / 23));
    values.sort((a, b) => a - b);
    return [values[Math.floor(values.length * 0.2)], values[Math.floor(values.length * 0.96)]];
  });
  const levelAt = (t) => (share) => {
    const [low, top] = limits[Math.round(clamp(share) * 23)];
    return clamp((song.bandAt(t, share) - low) / Math.max(0.1, top - low)) ** 1.4 * (0.6 + 0.4 * clamp(song.read(song.loudness, t) * 1.4));
  };
  const beatAt = (t) => {
    const number = plan.numberAt(t);
    const age = t - pulseList[number].t;
    const power = age < 0 ? 0 : pulseList[number].s;
    return {number, age: age < 0 ? 9 : age, power, punch: power * Math.exp(-Math.max(0, age) * 7)};
  };
  const meal_ = (place, kind) => meals.find((meal) => meal.place === place && meal.kind === kind);

  // ---- 1. the world ----
  const world = new THREE.Group();
  scene.add(world);
  const sky = buildSky();
  const ground = buildGround();
  scene.add(sky.mesh);
  world.add(ground.mesh);
  scene.fog = new THREE.FogExp2(0x000000, 0.003);
  // the towers are the equalizer: a far ring, great ones near the yard and the road, and the city round him
  const FAR = 150, NEAR = 36;
  const farTowers = buildTowers(FAR);
  const farList = Array.from({length: FAR}, (_, i) => {
    const turn = (i / FAR) * Math.PI * 2 + random() * 0.02;
    const far = 190 + (i % 3) * 32 + random() * 18;
    const one = {x: Math.sin(turn) * far, z: Math.cos(turn) * far, wide: 8 + random() * 8, high: 24 + random() ** 1.5 * 56, band: Math.abs(((i * 7) % 48) / 24 - 1)};
    farTowers.set(i, one.x, -0.5, one.z, one.wide, one.high, one.wide, {turn, seed: random() * 20});
    return one;
  });
  farTowers.moved();
  const nearTowers = buildTowers(NEAR);
  const nearList = Array.from({length: NEAR}, (_, i) => ({side: i % 2 ? 1 : -1, out: random(), along: (i + random() * 0.6) / NEAR, wide: 10 + random() * 6, deep: 10 + random() * 6,
    high: 22 + random() ** 1.3 * 38, band: Math.abs(((i * 5) % 24) / 12 - 1), seed: random() * 20}));
  const gear = buildRoofGear(buildMetalMaterial({seam: {value: 0}, seamColour: {value: new THREE.Color()}}), NEAR);
  const city = buildCityField(random, 780);
  world.add(farTowers, nearTowers, gear, city);

  const material = buildMetalMaterial({seam: {value: 0}, seamColour: {value: new THREE.Color()}});
  const places = {
    yard: buildYard(material, random), motorway: buildMotorway(material, random), rail: buildRailway(material, random),
    power: buildPower(material, random), harbour: buildHarbour(material, random),
  };
  for (const place of Object.values(places)) world.add(place.group);
  // what has its own measure: the mountains sink as he grows, the mirror, haze and clouds lie round his feet and shoulders
  const range = buildRange(random);
  const mirror = buildMirror(size);
  const haze = buildHaze();
  const dust = buildDust(random);
  // clouds at the height of his shoulders, only on the far side of him: the group turns away from the lens
  // thin and low on both sides, so the mountains stand clear above them
  const clouds = buildSteam(Array.from({length: 10}, (_, i) => {
    const turn = Math.PI * (i < 5 ? 0.6 + i * 0.055 : 1.18 + (i - 5) * 0.055), far = 26 + random() * 24;
    return {x: Math.sin(turn) * far, y: 7.5 + random() * 2, z: Math.cos(turn) * far, size: 2.6 + random() * 2};
  }), random, {colour: 0x9a88a4, rise: 0.4, speed: 0.02, opacity: 0.16});
  scene.add(range, mirror, haze, dust, clouds);
  const envs = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [name, buildSurround(renderer, look.env)]));

  // ---- 2. the beast and what grows on him ----
  const beast = buildBeast(random);
  scene.add(beast.group);
  // every leg has its own rim of light, so none is lost as black on dark blue
  const rimColour = {value: new THREE.Color()};
  const legMaterial = buildMetalMaterial({...beast.uniforms, rimColour});
  for (const {upper, lower, meta, paw} of beast.legs) for (const part of [upper, lower, meta, paw]) {
    part.traverse((object) => { if (object.material === beast.material) object.material = legMaterial; });
  }
  const trophies = buildTrophies(beast, beast.material, random);
  const trophyTimes = {
    cars: meals.filter((meal) => meal.kind === "car")[0]?.t + 5 * period,
    train: meal_("rail", "train")?.t + 5 * period,
    power: meal_("power", "drink")?.t + 12 * period,
    harbour: meal_("harbour", "ship")?.t + 5 * period,
    mountain: chapterOf.storm.from < chapterOf.swallow.from ? chapterOf.storm.to - 2 * period : chapterOf.swallow.to - 1.5 * period,
  };
  // a place passed by gives its trophy even when its meal did not fit in
  for (const [name, after] of [["cars", "rail"], ["train", "power"], ["power", "harbour"], ["harbour", "swallow"]]) if (!(trophyTimes[name] > 0)) trophyTimes[name] = chapterOf[after].from;

  // ---- 3. the meals ----
  const tones = ["red", "green", "blue", "yellow"];
  const mealThings = meals.map((meal) => {
    let thing = null, extra = [];
    if (meal.kind === "can") thing = buildCan(material, tones[meal.number % 4]);
    else if (meal.kind === "bike") thing = buildBike(material, tones[(meal.number + 2) % 4]);
    else if (meal.kind === "car") thing = buildCar(material, ["red", "yellow", "blue", "cream", "green"][meal.number % 5], {plate: meal.plate});
    else if (meal.kind === "train") {
      thing = buildCarriage(material, "red");
      extra = [-4, -3, -2, -1, 1, 2, 3].map((place) => ({place, car: buildCarriage(material, place === 3 ? "blue" : "red", {engine: place === 3})}));
    } else if (meal.kind === "ship") thing = buildShip(material, {random});
    else if (meal.kind === "stadium") thing = buildStadium(material, random);
    if (thing) { thing.visible = false; world.add(thing); }
    for (const one of extra) { one.car.visible = false; world.add(one.car); }
    return {meal, thing, extra, keys: meal.kind === "drink" ? null : biteKeys(meal)};
  });
  // more of each near him, so the yard and the road are full of food
  const litter = Array.from({length: 26}, (_, i) => {
    const thing = i % 5 === 4 ? buildBike(material, tones[i % 4]) : buildCan(material, tones[i % 4]);
    const side = i % 2 ? 1 : -1;
    const spot = {x: side * (6.5 + random() * 12), z: random() * 200, turn: random() * 6.28, lies: random() < 0.6 || i % 5 === 4};
    thing.position.set(spot.x, 0, spot.z);
    places.yard.group.add(thing);
    return {thing, spot};
  });
  // what the eye knows the size of, beside him in the first and last view of the yard and of the road
  const gauges = {yard: buildBike(material, "yellow"), motorway: buildCar(material, "cream")};
  for (const [name, thing] of Object.entries(gauges)) places[name].group.add(thing);
  // the stream of light he drinks
  const streamMaterial = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {t: {value: 0}, power: {value: 0}},
    vertexShader: "uniform float t; varying vec2 vUv; void main() { vUv = uv; vec3 p = position + normal * sin(uv.x * 60.0 - t * 30.0) * 0.25; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: `uniform float t, power; varying vec2 vUv;
      void main() { float flow = pow(0.5 + 0.5 * sin(vUv.x * 46.0 - t * 34.0 + sin(vUv.y * 12.566 + t * 9.0) * 2.0), 3.0);
        gl_FragColor = vec4(mix(vec3(0.12, 0.45, 1.0), vec3(0.9, 1.0, 1.0), flow) * (0.35 + flow) * power, 1.0); }`});
  const streams = [0, 1, 2].map(() => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), streamMaterial);
    mesh.frustumCulled = false;
    world.add(mesh);
    return mesh;
  });
  const drinkGlow = buildGlow(0x60c0ff, 5, 0);
  scene.add(drinkGlow);

  // ---- 4. the extreme events ----
  const block = buildBlock(material, random);
  const gullet = buildGullet(material, random);
  gullet.group.position.set(0, -900, 0);
  const storm = buildStorm(material, random);
  const moon = buildMoon(random);
  const planet = buildPlanet(random);
  const beams = buildBeams(random);
  scene.add(block.group, block.pit, gullet.group, storm.group, moon.group, planet.group, beams);
  const events = {swallow: chapterOf.swallow, storm: chapterOf.storm, moon: chapterOf.moon};
  const beatsInto = (chapter, t) => musicAt(t) - chapter.number;
  // the moment in the swallowing when the view goes into his mouth, and when it comes out between his ribs, in beats
  const INTO = Math.round(events.swallow.beats * 0.43), OUT = Math.round(events.swallow.beats * 0.8);
  const BITE_MOON = 11;

  // the guests of the calm views
  const drones = Array.from({length: 6}, () => {
    const drone = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8).scale(1.4, 0.6, 1.4), new THREE.MeshStandardMaterial({color: 0x2a2e38, metalness: 0.8, roughness: 0.3}));
    const lamp = buildGlow(0xff3020, 1.4, 1);
    drone.add(body, lamp);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const rotor = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 18).rotateX(Math.PI / 2), body.material);
      rotor.position.set(x * 0.85, 0.1, z * 0.85);
      drone.add(rotor);
    }
    scene.add(drone);
    return {drone, lamp, seed: random()};
  });
  const beamShape = new THREE.CylinderGeometry(9, 0.8, 130, 20, 1, true).translate(0, 65, 0);
  const searchlights = [[-70, 60], [80, 40], [-40, -90], [55, -75]].map(([x, z], i) => {
    const light = new THREE.Mesh(beamShape, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {power: {value: 0.2}, colour: {value: new THREE.Color(0x9ab8ff)}},
      vertexShader: "varying float along; varying vec3 n, look; void main() { along = position.y / 130.0; n = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
      fragmentShader: "uniform float power; uniform vec3 colour; varying float along; varying vec3 n, look; void main() { float face = abs(dot(normalize(n + vec3(1e-5)), normalize(look))); gl_FragColor = vec4(colour * pow(face, 2.0) * pow(clamp(1.0 - along, 0.0, 1.0), 1.4) * power, 1.0); }"}));
    light.position.set(x, 0, z);
    scene.add(light);
    return {light, i};
  });
  // sparks: where the jaws shut, where he bursts out of the heap, where the moon breaks
  const sparkList = [];
  for (const meal of meals) if (meal.kind !== "drink") {
    const [x, y, z] = BITE[meal.kind];
    sparkList.push({x, y, z, t: meal.t, colour: 0xffc060, count: 240, speed: 26, life: 0.8, size: 0.7}, {x, y, z, t: meal.t, colour: 0xffffff, count: 50, speed: 10, life: 0.35, size: 1.8});
    if (meal.toss) sparkList.push({x: 0, y: 14, z: 15, t: meal.t + 4 * period, colour: 0xffa030, count: 120, speed: 16, life: 0.6, size: 0.6});
  }
  sparkList.push({x: 0, y: 3, z: 2, t: timeOf(6), colour: 0x7dff70, count: 500, speed: 30, life: 1.3, size: 0.8}, {x: 0, y: 2, z: 2, t: timeOf(6), colour: 0xffb050, count: 300, speed: 20, life: 1.1, size: 1.0});
  for (const chapter of chapters) if (chapter.name !== "yard" && chapter.name !== "end" && chapter.name !== "moon") sparkList.push({x: 0, y: 1, z: 0, t: chapter.from, colour: LOOKS[chapter.name].lamp, count: 700, speed: 46, life: 1.1, size: 1.1, lift: 0.4});
  sparkList.push({x: 0, y: 3, z: 19, t: timeOf(events.swallow.number + 4), colour: 0xff8a20, count: 900, speed: 36, life: 1.4, size: 1.2});
  const moonBiteT = timeOf(events.moon.number + BITE_MOON);
  sparkList.push({x: 0, y: 22, z: 14, t: moonBiteT, colour: 0xc86018, count: 500, speed: 40, life: 1.4, size: 0.45}, {x: 0, y: 22, z: 14, t: moonBiteT, colour: 0x6070a0, count: 120, speed: 56, life: 1.0, size: 0.6});
  const sparks = buildSparks(sparkList, random, {drag: 1.9, fall: 16});
  scene.add(sparks);
  // junk that flies off when he crawls out
  const heap = Array.from({length: 90}, () => {
    const piece = random() < 0.25 ? buildCan(material, tones[Math.floor(random() * 4)]) : new THREE.Mesh(new THREE.BoxGeometry(1 + random() * 2.4, 0.22, 0.6 + random() * 1.4), new THREE.MeshStandardMaterial({color: [0x4a3020, 0x30343a, 0x1b3a50, 0x50545c][Math.floor(random() * 4)], metalness: 0.6, roughness: 0.5}));
    if (piece.isGroup) piece.userData.size = 0.55;
    scene.add(piece);
    const turn = random() * 6.28, far = random() * 6;
    return {piece, at: new THREE.Vector3(Math.sin(turn) * far, 1 + random() * 8 * (1 - far / 7), Math.cos(turn) * far * 1.4), way: new THREE.Vector3(Math.sin(turn) * (8 + random() * 14), 8 + random() * 18, Math.cos(turn) * (8 + random() * 14)), spin: random() * 7};
  });

  // ---- 5. lights ----
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -38, right: 38, top: 38, bottom: -38, near: 5, far: 220});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.08;
  const rim = new THREE.DirectionalLight(0xffffff, 2);
  const fill = new THREE.DirectionalLight(0xffffff, 0.8);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.8);
  const spot = new THREE.PointLight(0xffffff, 0, 70, 1.1);
  scene.add(key, key.target, rim, fill, hemi, spot);

  // ---- 6. the pose ----
  const drinkKeys = (meal) => {
    const sip = at([4.5, 10, 14.5], -0.05, 0.95, -0.6, 0.05, 0.9);
    return [{u: -3, state: NEUTRAL()}, {u: -1, state: at([2, 6, 14], 0.3, 0.3, -1.2, -0.08, 0.5)}, {u: 0, hit: true, state: sip}, {u: meal.long, state: at([4.5, 12, 14], -0.3, 1.1, -0.2, 0.12, 0.9)},
      {u: meal.long + 1.5, state: at([0, 15, 11], -0.9, 0.15, 0.3, 0.14)}, {u: meal.long + 4, state: NEUTRAL()}];
  };
  const swallowKeys = [
    {u: 0, state: NEUTRAL()}, {u: 1.5, state: HOWL()}, {u: 3, state: at([0, 14, 13], -0.35, 1.25, -1.4, 0.1)},
    {u: 4, hit: true, state: at([0, 2.4, 14.5], 0.7, 0.3, -2.6, -0.25)}, {u: 5.5, state: at([0, 2.6, 14.5], 0.75, 0.22, -2.8, -0.26)},
    {u: 8, state: at([0, 17.5, 13], -0.35, 0.28, 0.2, 0.2)}, {u: INTO - 1.5, state: at([0, 17, 13.5], -0.3, 0.28, 0.2, 0.2)},
    {u: INTO - 0.5, state: at([0, 16, 13], -0.75, 1.25, -0.4, 0.14)}, {u: OUT - 1, state: at([0, 15, 12], -0.7, 0.15, -0.2, 0.08)},
    {u: OUT + 1, state: HOWL()}, {u: events.swallow.beats - 1, state: NEUTRAL()}];
  const inhale = at([0, 13.5, 15], -0.16, 1.25, -1.7, -0.06);
  const outAt = Math.round(events.storm.beats * 0.7);
  const stormKeys = [
    {u: 0, state: NEUTRAL()}, {u: 1.5, state: at([0, 17, 10], -0.85, 0.3, 0.4, 0.14)}, {u: 3, hit: true, state: inhale}, {u: outAt - 2.5, state: at([0, 14.5, 14.5], -0.25, 1.25, -1.9, -0.04)},
    {u: outAt - 1, state: at([0, 10, 12], 0.35, 0.1, -2.4, -0.12)}, {u: outAt, hit: true, state: at([0, 13, 17], -0.12, 1.25, -1.0, 0.04)}, {u: events.storm.beats - 3, state: at([0, 13.5, 17], -0.2, 1.2, -0.9, 0.05)}, {u: events.storm.beats - 0.5, state: NEUTRAL()}];
  const moonKeys = [
    {u: 0, state: NEUTRAL()}, {u: 4, state: at([0, 9, 13], 0.3, 0.3, -1.6, -0.1)}, {u: 7, state: at([0, 9, 12], 0.25, 0.4, -2.4, -0.12)},
    {u: 9.5, state: at([0, 20, 10], -0.75, 1.25, 0.6, 0.45)}, {u: BITE_MOON, hit: true, state: at([0, 22.5, 14.5], -0.55, 0.5, 1.4, 0.55)},
    {u: BITE_MOON + 2, state: at([0, 22, 14], -0.45, 0.42, 1.2, 0.52)}, {u: BITE_MOON + 4, state: at([0, 16, 12], -0.9, 0.9, -0.6, 0.12)},
    {u: BITE_MOON + 5.5, state: at([0, 16, 11], -1.0, 0.12, -0.2, 0.1)}, {u: BITE_MOON + 9, state: HOWL()}, {u: events.moon.beats, state: HOWL()}];

  // how much of the two beats and a bit round this moment he walks, 0..1
  const walkingAt = (t) => {
    const chapter = chapterAt(t);
    const music = musicAt(t), from = music - 1.2, to = music + 1.2;
    let sum = 0;
    for (let number = Math.floor(from); number < to; number += 1) {
      const own = clamp(number, chapter.number, chapter.until - 1);
      if (gaitAt(timeOf(own + 0.5)).moving) sum += Math.max(0, Math.min(to, number + 1) - Math.max(from, number));
    }
    return smooth(0, 1, sum / 2.4);
  };

  function poseAt(t) {
    const chapter = chapterAt(t);
    const name = chapter.name;
    const u0 = musicAt(t) - chapter.number;
    const beat = beatAt(t);
    const gait = gaitAt(t);
    const paws = gait.paws;
    setFeet(t, paws);
    let state = NEUTRAL();
    let gulp = -1, fire = 0.35 + clamp(song.read(song.intensity, t)) * 0.5, seam = 0, toe = [0, 0, 0, 0], curl = null;
    const galloping = gait.style === "gallop";
    // the walk and the run move the whole of him
    let bob = 0, pitch = 0, headBob = 0;
    if (galloping) {
      bob = Math.sin(gait.phase * Math.PI * 2 + 0.6) * 0.9;
      pitch = Math.sin(gait.phase * Math.PI * 2 - 0.7) * 0.11;
      state = at([0, 9.4, 16.5], 0.02, 0.3);
      headBob = Math.sin(gait.phase * Math.PI * 2 + 2.2) * 0.8;
    } else {
      // walking and standing blend into each other over two beats
      const walking = walkingAt(t);
      const stalk = at([0, 8.8, 15.6], 0.14, 0.16);                         // head low: he stalks
      state = readKeys([{u: 0, state}, {u: 1, state: stalk}], walking);
      bob = mix(Math.sin(musicAt(t) * Math.PI) * 0.1, -Math.abs(Math.sin(gait.phase * Math.PI * 4)) * 0.3, walking);
      headBob = -Math.abs(Math.sin(gait.phase * Math.PI * 4 + 0.6)) * 0.5 * walking;
      // a heavy one sinks into each step, and comes up again
      const after = Math.min(...gait.landed) * period;
      if (gait.style === "heavy") bob -= after * Math.exp(-after * 7) * 11 * walking;
    }
    state.head.y += headBob;
    state.yaw += Math.sin(t * 0.55) * 0.14 * (galloping ? 0.3 : 1) + Math.sin(t * 0.21) * 0.1;
    state.jaw += beat.punch * 0.2;

    // meals
    for (const {meal, keys} of mealThings) {
      const u = (t - meal.t) / period;
      if (meal.place !== name || u < -3 || u > (meal.long ?? 3) + 5) continue;
      const own = keys ?? drinkKeys(meal);
      if (u >= own[0].u && u <= own.at(-1).u) {
        const weight = smooth(own[0].u, own[0].u + 0.8, u) * smooth(own.at(-1).u, own.at(-1).u - 1, u);
        const read = readKeys(own, u);
        state = readKeys([{u: 0, state}, {u: 1, state: read}], weight);
      }
      if (keys) {
        // the shake: the prey thrown from side to side, twice a beat
        const shake = smooth(0.4, 0.8, u) * smooth(meal.toss ? 2.3 : 3, meal.toss ? 1.8 : 2.4, u);
        const swing = Math.sin((u - 0.4) * Math.PI * 2.4) * shake;
        state.yaw += swing * 0.55;
        state.head.x += swing * 2.2;
        state.roll += swing * 0.5;
        if (u > 4.2 && u < 6.6) gulp = (u - 4.2) / 2.4;
        fire += Math.exp(-((u - 6) ** 2)) * 0.9;
        // the pounce: both forefeet leave the ground and come down on it
        if (u > -1.6 && u < 0 && !galloping && meal.kind !== "train") {
          const hop = Math.sin(Math.PI * clamp((u + 1.6) / 1.6)) ** 1.2;
          paws[0].y = paws[1].y = hop * 4.6;
          paws[0].z += hop * 1.2;
          paws[1].z += hop * 1.2;
          pitch += hop * 0.16;
          bob += hop * 0.9;
        }
      } else {
        const drinking = smooth(0, 0.6, u) * smooth(meal.long + 0.5, meal.long - 0.5, u);
        gulp = drinking > 0.2 ? (u * 0.55) % 1 : gulp;
        fire += drinking * 0.8;
        seam += drinking * (0.25 + beat.punch * 0.5) + Math.exp(-((u - meal.long - 1.5) ** 2) * 0.6) * 1.2;
      }
    }

    // the new size: he stands up and roars
    if (name !== "yard" && !chapter.isEvent && name !== "end") {
      const roar = smooth(0, 0.7, u0) * smooth(5.5, 3.8, u0);
      state = readKeys([{u: 0, state}, {u: 1, state: HOWL()}], roar * (name === "motorway" ? 0.6 : 1));
      state.yaw += Math.sin(u0 * Math.PI * 2) * 0.12 * roar;
      fire += roar;
    }
    if (name === "yard") {                                     // he crawls out of the heap
      const rise = smooth(4.5, 9, u0);
      bob += mix(-4.6, 0, rise);
      state.head.y += mix(-5.5, 0, rise);
      state.pitch += mix(0.35, 0, rise);
      state = readKeys([{u: 0, state}, {u: 1, state: HOWL()}], smooth(8.5, 10, u0) * smooth(13.5, 12, u0));
    }
    let lift = 0;
    if (name === "swallow") {
      state = readKeys(swallowKeys, u0);
      const shake = smooth(6, 8, u0) * smooth(INTO - 1.5, INTO - 3, u0);
      state.yaw += Math.sin(u0 * Math.PI * 1.5) * 0.2 * shake;
      state.roll += Math.sin(u0 * Math.PI * 1.5) * 0.18 * shake;
      if (u0 > INTO && u0 < OUT + 2) gulp = ((u0 - INTO) * 0.25) % 1;
      fire += smooth(INTO, OUT, u0) * 1.2;
      seam += smooth(OUT - 1, OUT + 0.5, u0) * smooth(events.swallow.beats, OUT + 2, u0) * (0.5 + beat.punch);
    }
    if (name === "storm") {
      state = readKeys(stormKeys, u0);
      const pull = smooth(3, 5, u0) * smooth(outAt - 1.5, outAt - 3, u0);
      const roar = smooth(outAt - 0.2, outAt, u0) * smooth(events.storm.beats - 1, events.storm.beats - 3, u0);
      state.head.x += Math.sin(t * 31) * 0.18 * (pull + roar * 2);
      state.head.y += Math.sin(t * 37) * 0.15 * (pull + roar);
      state.jaw += Math.sin(t * 26) * 0.05 * roar;
      if (u0 > 6 && u0 < outAt - 2) gulp = ((u0 - 6) * 0.5) % 1;
      fire += pull * 1.2 + roar * 1.5;
      seam += pull * smooth(6, outAt - 1, u0) * 0.5 + roar * 0.4;
    }
    if (name === "moon") {
      state = readKeys(moonKeys, u0);
      lift = smooth(7, 9.8, u0) * smooth(BITE_MOON + 4, BITE_MOON + 2.2, u0);
      if (u0 > BITE_MOON + 5 && u0 < BITE_MOON + 8) gulp = (u0 - BITE_MOON - 5) / 3;
      fire += smooth(BITE_MOON + 4, BITE_MOON + 7, u0) * 1.4;
      seam = smooth(BITE_MOON + 5, BITE_MOON + 8, u0) * (1.4 + beat.punch * 1.4);
      if (lift > 0) {                                           // he rears on his hind legs
        for (const n of [0, 1]) {
          paws[n].y = lift * (6.6 + Math.sin(t * 5 + n * 2.5) * 0.9 * smooth(BITE_MOON - 1.5, BITE_MOON, u0));
          paws[n].z += lift * 1.5;
        }
        curl = [lift * 0.8, lift * 0.55, 0, 0];
      }
    }
    if (name === "end") {
      const u = (t - chapter.from) / Math.max(1, chapter.to - chapter.from);
      const bite = chapter.to - 0.55;
      state = pose([0, 10, 9], 0.06, mix(0.06, 1.2, smooth(0.45, 0.72, u)) * (1 - smooth(bite - 0.14, bite, t)), 0, 0);
    }

    if (shotAt(t).view === "mouth") state.jaw = 1.15;

    return {t, bodyY: state.y + bob, pitch: state.lean + pitch, roll: state.roll * 0.12, sway: 0, head: state.head, headPitch: state.pitch, headYaw: state.yaw, headRoll: state.roll,
            jaw: state.jaw, paws, toe, curl, tail: Math.sin(t * 1.3) * 0.5 + state.yaw * -0.6, tailLift: galloping ? 0.35 : lift * -0.4 + beat.punch * 0.12, gulp,
            eye: name === "yard" ? smooth(1, 1.2, u0) * (u0 < 3 ? 0.55 + 0.45 * Math.sin(t * 40) : 1) : 1, seam, fire: Math.min(1.8, fire), bands: levelAt(t), beat: beat.punch,
            breathe: Math.sin(t * 2.4) * 0.5 + beat.punch, spin: clamp(song.read(song.intensity, t)) * 3, gait};
  }

  // ---- 7. the views ----
  // a view: [turn from the front toward +x, height angle, what must be in it, lens, room round it]
  const VIEWS = {
    side: {az: 1.45, el: 0.08, fit: "all", fov: 26},
    low: {az: 0.85, el: -0.02, fit: "front", fov: 40, floor: 1.2},
    three: {az: 0.72, el: 0.2, fit: "all", fov: 30},
    front: {az: 0.22, el: 0.06, fit: "front", fov: 30},
    face: {az: 0.62, el: 0.06, fit: "head", fov: 26, room: 1.25},
    profile: {az: 1.55, el: 0.02, fit: "head", fov: 24, room: 1.4},
    high: {az: 2.3, el: 0.55, fit: "all", fov: 32, room: 1.25},
    rear: {az: 2.6, el: 0.36, fit: "all", fov: 34, room: 1.1},
    top: {az: 0.9, el: 1.38, fit: "all", fov: 32, room: 1.35},
    far: {az: 1.15, el: 0.03, fit: "all", fov: 30, room: 1.55},
    // the same low view at each part's first and last moment, so the world's shrinking beside him is seen
    measure: {az: 1.3, el: 0.04, fit: "all", fov: 36, room: 1.55},
    back: {shot: "back"}, mouth: {shot: "mouth"}, chase: {shot: "chase"},
    wide: {az: 1.1, el: 0.12, fit: "all", fov: 36, room: 1.5},
  };
  const POOLS = {
    yard: ["three", "side", "low", "face", "three", "high", "front", "profile"],
    motorway: ["side", "chase", "low", "back", "three", "face", "far", "top", "rear"],
    rail: ["far", "side", "three", "mouth", "low", "high", "face", "back"],
    // once he is as large as a tower the lens stays low: from above he would look like a dog on a map
    power: ["far", "low", "back", "three", "face", "low", "side", "front"],
    harbour: ["far", "low", "side", "back", "face", "three", "low"],
  };
  const GUESTS = ["drones", "lights", "none", "drones", "lights", "none"];
  const shots = [];
  const addShot = (t, view, more = {}) => shots.push({t, view, side: random() < 0.5 ? -1 : 1, guest: "", ...more});
  for (const chapter of chapters) {
    if (chapter.isEvent || chapter.name === "end") continue;
    const own = meals.filter((meal) => meal.place === chapter.name);
    const bag = [...POOLS[chapter.name]];
    let next = 0;
    let offset = 0;
    const take = () => bag[next++ % bag.length];
    if (chapter.name === "yard") { addShot(0, "face", {side: 1}); addShot(timeOf(7), "three", {side: 1}); addShot(timeOf(14), "measure", {side: 1}); offset = 20; }
    else { addShot(chapter.from, "measure", {side: 1}); offset = 8; }
    // the last view of the part is the first one again, after its last meal
    const closing = Math.max(chapter.beats - 7, ...own.map((one) => one.at - chapter.number + (one.long ?? 0) + 4));
    if (closing <= chapter.beats - 2) addShot(timeOf(chapter.number + closing), "measure", {side: 1});
    let guestNumber = Math.floor(random() * 6);
    while (offset < Math.min(closing, chapter.beats) - 2) {
      const number = chapter.number + offset;
      const meal = own.find((one) => one.at >= number && one.at < number + 6);
      if (meal) {
        // the bite is seen from where it reads: from beside or a front quarter
        const view = meal.kind === "drink" ? "three" : meal.kind === "train" ? ["three", "low"][meal.number % 2] : meal.kind === "stadium" || meal.kind === "ship" ? "three" : ["side", "three", "low"][meal.number % 3];
        const start = Math.max(number, meal.at - 3);
        if (start - number >= 3) addShot(timeOf(number), take(), {guest: GUESTS[guestNumber++ % 6]});
        addShot(timeOf(start), view, {meal});
        if (meal.toss) addShot(timeOf(meal.at + 2), "profile", {meal, wide: true});
        offset = meal.at + (meal.long ?? 0) + 6 - chapter.number;
        if (meal.kind === "drink") addShot(timeOf(meal.at + 7), meal.number ? "far" : "back");
      } else {
        addShot(timeOf(number), take(), {guest: GUESTS[guestNumber++ % 6]});
        offset += chapter.name === "yard" ? 10 : 8;
      }
    }
  }
  const eventShot = (chapter, beat, view) => addShot(timeOf(chapter.number + beat), view, {side: 1});
  const sw = events.swallow, st = events.storm, mo = events.moon;
  for (const [beat, view] of [[0, "low"], [3, "block"], [8, "blockLow"], [INTO - 3, "throat"], [INTO, "gullet"], [OUT, "blockWide"]]) eventShot(sw, beat, view);
  for (const [beat, view] of [[0, "face"], [3, "stormSide"], [Math.round(st.beats * 0.3), "stormLow"], [Math.round(st.beats * 0.5), "stormTop"], [outAt - 2, "stormFace"], [outAt + 1, "stormSide"]]) eventShot(st, beat, view);
  for (const [beat, view] of [[0, "moonFar"], [6, "moonSide"], [BITE_MOON - 1, "moonNear"], [BITE_MOON + 4, "moonAfter"], [BITE_MOON + 8, "moonLow"], [BITE_MOON + 12, "moonWide"]]) if (beat < mo.beats - 1) eventShot(mo, beat, view);
  addShot(chapterOf.end.from, "end");
  shots.sort((a, b) => a.t - b.t);
  const shotAt = (t) => shots.findLast((shot) => shot.t <= t + 1e-3) ?? shots[0];

  const FIT = {all: ["outline", "feet", "rear"], front: ["outline", "front"], head: ["outline"]};
  const points = Array.from({length: 40}, () => new THREE.Vector3());
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), forward = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3(), r = new THREE.Vector3();
  // the nearest place along this way from which every point is inside the picture
  const frame = (list, count, az, el, fov, room) => {
    forward.set(-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el));
    right.crossVectors(forward, UP).normalize();
    above.crossVectors(right, forward);
    const middle = new THREE.Vector3();
    for (let i = 0; i < count; i += 1) middle.addScaledVector(list[i], 1 / count);
    const ty = Math.tan((fov * Math.PI) / 360) * 0.9;
    const tx = ty * camera.aspect;
    let distance = 8;
    const shift = [0, 0];
    [[right, tx], [above, ty]].forEach(([axis, tan], k) => {
      let low = -1e9, high = 1e9;
      for (let i = 0; i < count; i += 1) {
        r.subVectors(list[i], middle);
        const x = r.dot(axis), z = r.dot(forward);
        low = Math.max(low, x - tan * z);
        high = Math.min(high, x + tan * z);
      }
      distance = Math.max(distance, (low - high) / (2 * tan));
      shift[k] = (low + high) / 2;
    });
    look.copy(middle).addScaledVector(right, shift[0]).addScaledVector(above, shift[1]);
    eye.copy(look).addScaledVector(forward, -distance * room);
  };
  const gather = (fit, extra) => {
    const {state} = beast;
    let count = 0;
    const add = (p) => points[count++].copy(p);
    for (const part of FIT[fit]) {
      if (part === "outline") { state.outline.forEach(add); add(state.mouth); }
      if (part === "feet") state.feet.forEach((p) => { add(p); points[count - 1].y = 0; });
      if (part === "front") { add(state.feet[0]); points[count - 1].y = 0; add(state.feet[1]); points[count - 1].y = 0; points[count++].set(0, 12.6, 2); }
      if (part === "rear") { points[count++].set(0, 13.2, 2); points[count++].set(0, 8, -12); points[count++].set(0, 11.5, -5); }
    }
    for (const p of extra) add(p);
    return count;
  };

  const projected = new THREE.Vector3(), aim = new THREE.Vector3(), headMiddle = new THREE.Vector3(), turnBefore = new THREE.Quaternion(), turnTo = new THREE.Quaternion();
  const headReach = () => {
    camera.updateMatrixWorld();
    let most = 0;
    for (const point of beast.state.outline) {
      projected.copy(point).applyMatrix4(camera.matrixWorldInverse);
      if (projected.z > -1) return 9;                        // beside or behind the lens
      projected.applyMatrix4(camera.projectionMatrix);
      most = Math.max(most, Math.abs(projected.x), Math.abs(projected.y));
    }
    return most;
  };
  const keepHead = () => {
    camera.updateProjectionMatrix();
    headMiddle.set(0, 0, 0);
    for (const point of beast.state.outline) headMiddle.addScaledVector(point, 1 / beast.state.outline.length);
    for (let i = 0; i < 8 && headReach() > 0.93; i += 1) {
      turnBefore.copy(camera.quaternion);
      camera.lookAt(headMiddle);
      turnTo.copy(camera.quaternion);
      camera.quaternion.copy(turnBefore).slerp(turnTo, 0.35);
      aim.copy(camera.position).sub(headMiddle).multiplyScalar(0.14);
      camera.position.add(aim);
    }
  };

  // ---- 8. one picture ----
  const scratch = new THREE.Vector3(), other = new THREE.Vector3(), quaternion = new THREE.Quaternion(), headTurn = new THREE.Quaternion();
  // the size of the world round him at the start and the end of each part: it only ever shrinks, so he grows before the eye
  const SCALES = {yard: [2.1, 0.85], motorway: [1.7, 0.55], rail: [1.9, 0.42], power: [1.0, 0.28], harbour: [1.0, 0.3]};
  // of the two events in the city the first takes him from among the towers to above them, the second far above them
  const inCity = ["swallow", "storm"].sort((one, two) => chapterOf[one].from - chapterOf[two].from);
  SCALES[inCity[0]] = [0.66, 0.38];
  SCALES[inCity[1]] = [0.38, 0.2];
  const growthAt = (t) => {
    const chapter = chapterAt(t);
    const [from, to] = SCALES[chapter.name] ?? [1, 1];
    let share = clamp((t - chapter.from) / Math.max(1, chapter.to - chapter.from));
    // part of the way goes in jumps, one after each swallow
    const own = meals.filter((meal) => meal.place === chapter.name);
    if (own.length) share = share * 0.65 + 0.35 * own.reduce((sum, meal) => sum + smooth(meal.t + 4.2 * period, meal.t + 6.5 * period, t), 0) / own.length;
    return from * (to / from) ** share;
  };

  // how far the ground has gone back under him, in the world's measure of each moment
  const RATE = 30;
  const scrollList = [0];
  for (let k = 1, chapter = chapterAt(0), was = 0; k <= Math.ceil(song.seconds * RATE) + 1; k += 1) {
    const t = k / RATE;
    const now = chapterAt(t);
    const distance = gaitAt(t).distance;
    scrollList[k] = now === chapter ? scrollList[k - 1] + Math.max(0, distance - was) / growthAt(t) : distance / growthAt(t);
    chapter = now;
    was = distance;
  }
  const scrollAt = (t) => {
    const k = clamp(Math.floor(t * RATE), 0, scrollList.length - 2);
    if (chapterAt((k + 1) / RATE) !== chapterAt(t)) return scrollList[k];
    return mix(scrollList[k], scrollList[k + 1], clamp(t * RATE - k));
  };

  // A standing paw is carried by the ground, which draws in under him as the world shrinks. Once it has drifted too far from where the
  // gait wants it, it is lifted and set back, one paw at a time. Worked out once for the whole song, as how far each paw is off the gait.
  const DRIFT = 0.9, RESTEP = 0.6;
  const footList = [];
  {
    const feet = [0, 1, 2, 3].map(() => ({x: 0, z: 0, dx: 0, dz: 0, down: false, step: null}));
    let was = null, sizeWas = 1, scrollWas = 0;
    for (let k = 0; k <= Math.ceil(song.seconds * RATE) + 1; k += 1) {
      const t = k / RATE;
      const chapter = chapterAt(t), gait = gaitAt(t), size_ = growthAt(t), scroll = scrollAt(t);
      const row = feet.map((foot, n) => {
        const want = gait.paws[n];
        const down = want.y === 0;
        let hop = 0;
        if (chapter !== was) { foot.dx = foot.dz = 0; foot.step = null; }
        else if (!down) {                                  // the gait carries it: what it was off fades while it swings
          foot.step = null;
          foot.dx *= Math.exp(-7 / RATE);
          foot.dz *= Math.exp(-7 / RATE);
        } else if (foot.step) {
          const p = clamp((t - foot.step.from) / RESTEP);
          foot.dx = foot.step.dx * (1 - smooth(0, 1, p));
          foot.dz = foot.step.dz * (1 - smooth(0, 1, p));
          hop = Math.sin(Math.PI * p) * 1.1;
          if (p >= 1) foot.step = null;
        } else if (foot.down) {                             // planted: it goes where the ground under it goes
          foot.dx = (foot.x * size_) / sizeWas - want.x;
          foot.dz = size_ * (foot.z / sizeWas + scrollWas - scroll) - want.z;
        }
        foot.down = down && hop === 0;
        foot.x = want.x + foot.dx;
        foot.z = want.z + foot.dz;
        return {dx: foot.dx, dz: foot.dz, hop};
      });
      if (!feet.some((foot) => foot.step) && !gait.moving) {
        const off = feet.map((foot) => Math.hypot(foot.dx, foot.dz));
        const worst = off.indexOf(Math.max(...off));
        if (off[worst] > DRIFT && feet[worst].down) feet[worst].step = {from: t, dx: feet[worst].dx, dz: feet[worst].dz};
      }
      footList.push(row);
      was = chapter;
      sizeWas = size_;
      scrollWas = scroll;
    }
  }
  const setFeet = (t, paws) => {
    const k = clamp(Math.floor(t * RATE), 0, footList.length - 2);
    const share = chapterAt((k + 1) / RATE) === chapterAt(t) ? clamp(t * RATE - k) : 0;
    paws.forEach((paw, n) => {
      const a = footList[k][n], b = footList[k + 1][n];
      paw.x += mix(a.dx, b.dx, share);
      paw.z += mix(a.dz, b.dz, share);
      paw.y += mix(a.hop, b.hop, share);
    });
  };

  // where a meal is, before, between and after the jaws
  const rest = new THREE.Quaternion();
  const white = new THREE.Color(1, 1, 1);
  const placeMeal = (t, entry, gait, scale) => {
    const {meal, thing, extra} = entry;
    if (!thing) return;
    const chapter = chapterOf[meal.place];
    const u = (t - meal.t) / period;
    const here = chapterAt(t) === chapter;
    const show = here && u > (meal.kind === "train" ? -14 : -16) && u < 4.15;
    thing.visible = show;
    for (const one of extra) one.car.visible = here && u > -14 && u < 16;
    if (!here) return;
    const [bx, by, bz] = BITE[meal.kind];
    const crosswise = meal.kind === "car" || meal.kind === "ship" ? Math.PI / 2 : 0;
    const sizeOf = {can: 1, bike: 0.9, car: 0.74, train: 0.64, ship: 0.42, stadium: 0.46}[meal.kind];
    const lift = thing.userData.rest * sizeOf;
    const run = Math.max(0, meal.t - t);
    // on the ground, on its way to where it will be bitten
    const groundAt = (into) => {
      if (meal.kind === "can" || meal.kind === "bike") return into.set(bx, lift, bz + (gaitAt(meal.t).distance - gait.distance));
      if (meal.kind === "car") return into.set(Math.sin(run * 3.1) * Math.min(run, 2) * 3.4, lift, bz + 1 + run * 9);
      if (meal.kind === "train") return into.set(-run * 34, 0.2, places.rail.TRACK);
      if (meal.kind === "ship") return into.set(bx - run * 5, -0.3, bz + run * 1.5);
      return into.set(bx, -0.2, bz + 7);
    };
    if (u < 0) {
      groundAt(thing.position);
      thing.rotation.set(0, meal.kind === "car" ? -Math.cos(run * 3.1) * Math.min(run, 1) * 0.3 : meal.kind === "ship" ? Math.PI / 2 : 0, 0);
      thing.scale.setScalar(sizeOf);
    } else if (show) {
      const mouth = beast.state.mouth;
      beast.head.group.getWorldQuaternion(headTurn);
      rest.setFromAxisAngle(UP, crosswise);
      const held = () => {
        thing.position.copy(mouth);
        thing.quaternion.copy(headTurn).multiply(rest);
        const down = meal.kind === "car" ? 1.6 : meal.kind === "bike" ? 1.0 : meal.kind === "train" ? 2.2 : meal.kind === "ship" ? 1.4 : meal.kind === "stadium" ? 1.9 : 0;
        thing.position.addScaledVector(scratch.set(0, -1, 0).applyQuaternion(headTurn), down * sizeOf * smooth(0, 0.8, u));
        if (meal.kind === "stadium") thing.position.add(scratch.set(0, -0.5, 4.6).applyQuaternion(headTurn));
        if (meal.kind === "can") thing.scale.set(sizeOf * (1 + smooth(0, 0.2, u) * 0.25), sizeOf * (1 - smooth(0, 0.2, u) * 0.3), sizeOf * (1 - smooth(0, 0.2, u) * 0.3));
        else thing.scale.setScalar(sizeOf);
      };
      if (!meal.toss || u <= 2.9) {
        held();
        if (!meal.toss && u > 3) thing.scale.multiplyScalar(mix(1, 0.25, smooth(3, 4.1, u)));
      } else {
        // thrown up from the jaws, turning, and caught
        const from = mouthOf(readKeys(entry.keys, 2.9));
        const to = mouthOf(readKeys(entry.keys, 4));
        const s = clamp((u - 2.9) / 1.1);
        thing.position.lerpVectors(from, to, s);
        thing.position.y += Math.sin(Math.PI * s) * 9;
        thing.position.z += Math.sin(Math.PI * s) * 2;
        thing.rotation.set(s * 7, crosswise + s * 4, s * 3);
        thing.scale.setScalar(sizeOf * mix(1, 0.5, smooth(0.75, 1, s)));
      }
    }
    if (meal.kind !== "train") return;
    // the rest of the train: the front runs on, what comes behind the bite piles up
    for (const {place, car} of extra) {
      const long = 18.6 * 0.68;
      const own = (t - meal.t) * 34 + place * long;
      car.scale.setScalar(0.68);
      if (t < meal.t || place > 0) {
        car.position.set(own + (t > meal.t && place > 0 ? (t - meal.t) * 6 : 0), 0.2, places.rail.TRACK);
        car.rotation.set(0, 0, 0);
      } else {
        const age = t - meal.t;
        const hit = smooth(0, 1.2, age + place * 0.08);
        const stop = place * long + (1 - Math.exp(-age * 3)) * (-place) * 2.6;
        car.position.set(stop + place * -1.2 * hit, 0.2 + Math.sin(Math.PI * clamp(age * 1.3)) * 3 / -place + (place === -1 ? hit * 1.6 : 0), places.rail.TRACK + (place % 2 ? 1 : -1) * hit * (3 + -place));
        car.rotation.set((place % 2 ? 0.5 : -0.3) * hit, (place % 2 ? 1 : -1) * hit * 0.7, (place === -1 ? 0.5 : 0) * hit);
      }
    }
  };

  const ringsOfFeet = (state, gait, sizeName) => {
    const strong = sizeName === "dog" ? 0.3 : sizeName === "truck" ? 0.5 : 1.3;
    ground.uniforms.rings.value.forEach((ring, n) => {
      const age = gait.landed[n] * period;
      ring.set(state.feet[n].x, state.feet[n].z, 1.4 + age * 15, gait.moving && age < 0.8 ? strong * Math.exp(-age * 3.4) : 0);
    });
  };

  // the measures of one moment, for the checks: the gap at every joint of the legs, where the paws are, and what the picture holds
  const measure = (t) => {
    const gaps = beast.legs.flatMap(({upper, lower, meta, paw, size}) => [[upper, size.upper, lower], [lower, size.lower, meta], [meta, size.meta, paw]]
      .map(([part, long, next]) => new THREE.Vector3(0, -long, 0).applyQuaternion(part.quaternion).add(part.position).distanceTo(next.position)));
    const seen = [...beast.state.outline, ...beast.state.feet].map((point) => point.clone().project(camera));
    const head = beast.state.outline.map((point) => point.clone().project(camera));
    return {chapter: chapterAt(t).name, view: shotAt(t).view, gaps, scale: growthAt(t), scroll: scrollAt(t),
            feet: beast.state.feet.map((point, n) => [point.x, point.z, poseAt(t).paws[n].y]),
            width: (Math.max(...seen.map((p) => p.x)) - Math.min(...seen.map((p) => p.x))) / 2, headOut: Math.max(...head.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))))};
  };

  return {measure, plan: {chapters: chapters.map(({name, from, beats}) => [name, +from.toFixed(1), beats]), meals: meals.map((meal) => [meal.place, meal.kind, +meal.t.toFixed(1)]),
                 span: [+plan.span.from.toFixed(1), +plan.span.to.toFixed(1)], shots: shots.map((shot) => [+shot.t.toFixed(1), shot.view])},
  draw(t, now) {
    const chapter = chapterAt(t);
    const name = chapter.name;
    const u = musicAt(t) - chapter.number;
    const beat = beatAt(t);
    const shot = shotAt(t);
    const since = t - shot.t;
    const ending = name === "end";
    const look_ = LOOKS[ending ? "moon" : name];
    const level = levelAt(t);
    const now_ = poseAt(t);
    const {gait} = now_;
    const sizeName = SIZES[name] ?? "mountain";

    // 1. the beast
    beast.show(now_);
    beast.group.position.set(0, 0, 0);
    // in the last dark only his two lamps are left
    trophies.show(t, (meal) => (ending ? 0 : smooth(trophyTimes[meal], trophyTimes[meal] + 1.5 * period, t)));
    beast.group.updateMatrixWorld(true);

    // 2. the sky and the lights of the place
    const uniforms = sky.uniforms;
    uniforms.zenith.value.set(look_.zenith);
    uniforms.horizon.value.set(look_.horizon);
    uniforms.glow.value.set(look_.glow).multiplyScalar(0.6 + beat.punch * 0.5 + song.read(song.intensity, t) * 0.3);
    uniforms.cloud.value.set(look_.cloud);
    uniforms.stars.value = look_.stars;
    uniforms.cover.value = look_.cover;
    uniforms.time.value = t;
    const boltNumber = name === "storm" || name === "swallow" || name === "harbour" ? 4 : 0;
    const flash = boltNumber && beat.number % boltNumber === 2 ? Math.exp(-beat.age * 10) * beat.power : 0;
    uniforms.flash.value = flash * (name === "storm" ? 1 : 0.45);
    uniforms.swirl.value = name === "storm" ? smooth(1, 6, u) * smooth(chapter.beats, chapter.beats - 3, u) : 0;
    uniforms.swirlAt.value.set(0, 0.34, 1).normalize();
    scene.fog.color.set(look_.horizon).multiplyScalar(0.55);
    // the smaller the world, the thicker the air between his feet and the far land
    scene.fog.density = look_.fog * clamp(1 / Math.sqrt(growthAt(t)), 0.75, 1.9);
    scene.environment = envs[ending ? "moon" : name];
    const start = chapter.from;
    const bloomIn = name === "yard" || ending ? 0 : Math.exp(-Math.max(0, t - start) * 4);
    scene.environmentIntensity = 1.0 + beat.punch * 0.25;
    key.color.set(look_.key[0]);
    key.intensity = look_.key[1] * (1 + flash * 0.5);
    key.position.set(28, 46, 34);
    rim.color.set(look_.rim[0]);
    rim.intensity = look_.rim[1] * (0.85 + beat.punch * 0.5);
    rim.position.set(-34, 20, -30);
    rimColour.value.set(look_.rim[0]).lerp(white, 0.25).multiplyScalar(ending ? 0 : 0.55 + beat.punch * 0.25);
    fill.color.set(look_.rim[0]).lerp(white, 0.7);
    fill.intensity = 1.35;
    fill.position.set(-30, 14, 36);
    hemi.color.set(look_.hemi[0]);
    hemi.groundColor.set(look_.hemi[1]);
    hemi.intensity = look_.hemi[2] + flash * 1.5;
    spot.color.set(look_.lamp);
    // over the city and the sea it hangs higher and is weaker, so it lays no bright blot on the ground
    const isLow = name !== "harbour" && name !== "power";
    spot.position.set(9, isLow ? 4 + beat.punch * 2 : 10, 16);
    spot.intensity = (35 + beat.punch * 90) * (isLow ? 1 : 0.4);

    // 3. the place
    const scale = growthAt(t);
    world.scale.setScalar(scale);
    const scroll = scrollAt(t);
    for (const [key_, place] of Object.entries(places)) {
      const isHere = key_ === name || (name === "swallow" && key_ === "power");
      place.group.visible = isHere;
      if (isHere) place.show(t, {scroll, scale, beat: beat.punch, beatNumber: beat.number, isEvent: chapter.isEvent, age: t - chapter.from, long: chapter.to - chapter.from});
    }
    const isWet = name === "motorway" || name === "harbour";
    ground.mesh.visible = name !== "moon" && !ending && !isWet;
    mirror.visible = isWet;
    const groundName = name === "storm" ? "city" : look_.ground;
    if (groundName) ground.uniforms.kind.value = GROUND[groundName];
    ground.uniforms.scroll.value = scroll;
    ground.uniforms.scale.value = scale;
    ground.uniforms.time.value = t;
    ground.uniforms.beat.value = beat.punch;
    ground.uniforms.lamp.value.set(look_.lamp);
    ground.uniforms.dark.value = 0;
    ringsOfFeet(beast.state, gait, sizeName);
    if (mirror.visible) {
      const own = mirror.material.uniforms;
      own.kind.value = name === "harbour" ? 0 : 1;
      own.time.value = t;
      own.scroll.value = scroll;
      own.scale.value = scale;
      own.beat.value = beat.punch;
      own.sky.value.set(look_.horizon);
      own.fog.value.copy(scene.fog.color);
      own.lamp.value.set(look_.lamp);
      own.rings.value.forEach((ring, n) => ring.copy(ground.uniforms.rings.value[n]));
    }
    // mountains as high as three of him at first, no higher than he is at the end
    range.visible = name === "harbour";
    if (range.visible) range.scale.set(0.8, clamp((scale - 0.1) * 1.1, 0.5, 1), 0.8);
    clouds.visible = name === "harbour";
    if (clouds.visible) clouds.show(t);
    const much = ending || name === "moon" || isWet && name !== "harbour" ? 0 : clamp((0.8 - scale) * 1.5);
    haze.visible = much > 0.01;
    haze.uniforms.colour.value.copy(scene.fog.color).multiplyScalar(2.2);
    haze.uniforms.time.value = t;
    haze.uniforms.scroll.value = scroll * scale;
    haze.uniforms.opacity.value = much * 0.45;
    const heft = {dog: 0.3, truck: 0.55, house: 1.0, tower: 1.7, mountain: 2.2}[sizeName];
    dust.visible = !ending && name !== "moon" && gait.moving && name !== "harbour";
    if (dust.visible) {
      dust.material.uniforms.colour.value.copy(scene.fog.color).multiplyScalar(1.6).addScalar(0.035);
      dust.show(beast.state.feet, gait.landed.map((age) => age * period), heft);
    }

    // the city has gone dark where he has drunk it
    let drunk = 0;
    for (const meal of meals) if (meal.kind === "drink") drunk += smooth(meal.t, meal.t + meal.long * period, t) * 0.5;
    const drain = {x: places.power.source.x, z: places.power.source.z};
    ground.uniforms.eaten.value.set(drain.x, drain.z, name === "power" ? drunk * 260 : 0, 0);
    planet.group.visible = name === "moon";
    planet.uniforms.beat.value = beat.punch;
    planet.uniforms.t.value = t;
    const tone = {bars: look_.towers, fog: scene.fog.color, sky: look_.horizon, key: look_.key[0], rim: look_.rim[0], near: 110, far: 640, beat: beat.punch};
    farTowers.visible = !ending && (name === "yard" || name === "motorway" || name === "rail");
    nearTowers.visible = gear.visible = !ending && (name === "yard" || name === "motorway");
    city.visible = !ending && (name === "power" || name === "swallow" || name === "storm");
    if (farTowers.visible) {
      farTowers.tone(tone);
      farList.forEach((one, i) => farTowers.light(i, 0.08 + level(one.band) * 0.92));
      farTowers.lit();
    }
    if (city.visible) {
      city.tone(tone);
      city.show(level, scroll, {eaten: name === "power" ? drunk * 260 : 0, source: drain});
    }

    // the yard's litter and the motorway's traffic
    if (name === "yard") for (const {thing, spot: own} of litter) {
      thing.position.set(own.x, own.lies ? 1.1 : 1.5, ((((own.z - scroll + 100) % 200) + 200) % 200) - 100);
      thing.rotation.set(own.lies ? Math.PI / 2 : 0, own.turn, own.lies ? own.turn : 0, "YXZ");
    }
    for (const [place, thing] of Object.entries(gauges)) {
      thing.visible = name === place && shot.view === "measure";
      // the bicycle stands on the ground and he walks up to it; the car drives along at his pace
      const coming = place === "yard" ? scrollAt(shot.t + 2.9) - scroll : 0;
      // a tall picture has no room ahead of his snout: there it stands at his side
      thing.position.set((isTall ? -16 : -4) / scale,thing.userData.rest, (isTall ? 11 : 17 + 5 * scale) / scale + Math.max(0, coming));
    }
    for (const entry of mealThings) placeMeal(t, entry, gait, scale);
    // the meals stand in the world's measure, whatever it is at the moment
    for (const {thing, extra} of mealThings) for (const one of [thing, ...extra.map((item) => item.car)]) if (one) {
      one.position.divideScalar(scale);
      one.scale.divideScalar(scale);
    }

    // the light he drinks
    let drinking = 0, drinkU = 0;
    for (const meal of meals) if (meal.kind === "drink") {
      const own = (t - meal.t) / period;
      const much = smooth(-0.3, 0.3, own) * smooth(meal.long + 0.6, meal.long - 0.4, own);
      if (much > drinking) { drinking = much; drinkU = own; }
    }
    const source = scratch.copy(places.power.source).multiplyScalar(scale);
    streamMaterial.uniforms.t.value = t;
    streamMaterial.uniforms.power.value = drinking * (0.75 + beat.punch * 0.5);
    streams.forEach((mesh, k) => {
      mesh.visible = drinking > 0.02;
      if (!mesh.visible) return;
      const from = places.power.source.clone().add(other.set((k - 1) * 5, k * 2.5, (k - 1) * -3));
      const to = beast.state.mouth.clone().divideScalar(scale);
      const mid = from.clone().lerp(to, 0.5);
      mid.y += 9 + k * 3 + Math.sin(t * 3 + k * 2) * 2;
      mid.x += Math.sin(t * 2.2 + k) * 3;
      mesh.geometry.dispose();
      mesh.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 40, (k === 1 ? 0.45 : 0.18) * (0.8 + beat.punch * 0.6), 8);
    });
    drinkGlow.visible = drinking > 0.02;
    drinkGlow.position.copy(beast.state.mouth);
    drinkGlow.material.uniforms.power.value = drinking * (0.6 + beat.punch * 0.5);

    // the heap he crawls out of
    const burst = timeOf(5.5);
    for (const {piece, at: from, way, spin} of heap) {
      const age = Math.max(0, t - burst);
      piece.visible = name === "yard" && age < 2.4;
      if (!piece.visible) continue;
      piece.position.copy(from).addScaledVector(way, age);
      piece.position.y = Math.max(0.4, from.y + way.y * age - 16 * age * age);
      piece.rotation.set(spin + age * spin, spin * 2 + age * 3, spin);
      piece.scale.setScalar((piece.userData.size ?? 1) * (1 - smooth(1.6, 2.4, age)));
    }

    // 4. the block and the way down
    const swallowing = name === "swallow";
    block.group.visible = swallowing && u < INTO;
    block.pit.visible = swallowing;
    block.pit.position.set(0, 0.15, 20);
    block.pit.material.uniforms.t.value = t;
    block.pit.material.uniforms.open.value = swallowing ? smooth(4, 5.5, u) : 0;
    if (swallowing) {
      const size_ = 0.95;
      beast.head.group.getWorldQuaternion(headTurn);
      // on the ground until the jaws shut on its near edge, then it hangs from them
      const held = smooth(4, 4.3, u);
      const tilt = -0.1 + smooth(4.5, 8, u) * 0.62 + Math.sin(u * Math.PI * 1.5) * 0.06 * smooth(5, 8, u);
      quaternion.setFromEuler(new THREE.Euler(tilt * held, now_.headYaw * 0.6 * held, now_.headRoll * 0.6 * held, "YXZ"));
      const edge = other.set(0, 0.2, -6.6 * size_).applyQuaternion(quaternion);
      const onGround = new THREE.Vector3(0, 0.1, 20);
      const inJaws = beast.state.mouth.clone().sub(edge);
      block.group.position.lerpVectors(onGround, inJaws, held);
      block.group.quaternion.copy(quaternion);
      block.group.scale.setScalar(size_);
      if (u > INTO - 3) {                                  // thrown up and into the open throat
        const s = smooth(INTO - 3, INTO - 1, u);
        const gorge = beast.head.group.localToWorld(new THREE.Vector3(0, -0.8, 0.8));
        block.group.position.lerp(gorge, s);
        block.group.position.y += Math.sin(Math.PI * s) * 5;
        block.group.scale.setScalar(size_ * mix(1, 0.14, smooth(INTO - 3, INTO - 1.6, u)));
        block.group.rotateX(s * 2.4);
        block.group.visible = u < INTO - 1;
      }
    }
    const inside = shot.view === "gullet";
    gullet.group.visible = inside;

    // 5. the breath
    storm.group.visible = name === "storm";
    let stormNow = null;
    if (storm.group.visible) {
      const out = u >= outAt ? smooth(chapter.beats, chapter.beats - 2, u) : 0;
      stormNow = {age: (t - chapter.from), pull: smooth(3, 5, u) * smooth(outAt - 0.5, outAt - 2, u), out, mouth: beast.state.mouth, facing: new THREE.Vector3(0, 0.36, 1),
                  beat: beat.punch, number: beat.number, outAge: Math.max(0, t - timeOf(chapter.number + outAt))};
    }

    // 6. the moon
    const mooning = name === "moon";
    moon.group.visible = mooning;
    if (mooning) {
      // it comes down to meet him: where the jaws shut lies a few units inside it
      const down = smooth(5, BITE_MOON - 0.5, u), drift = smooth(BITE_MOON + 3, chapter.beats, u);
      moon.group.position.set(mix(-26, -16.5, down) - drift * 3, mix(44, 30, down) + drift * 4, mix(42, 26.6, down) + drift * 5);
      const bitten = smooth(BITE_MOON - 0.05, BITE_MOON + 0.1, u);
      // the hole lies on the side the lens is on
      moon.uniforms.bite.value.set(15.8, -7.4, -11.8, bitten * (12.5 + smooth(BITE_MOON, BITE_MOON + 6, u) * 2.5));
      const steps = Math.max(0, Math.floor(u - BITE_MOON) + 1);
      moon.uniforms.crack.value = u < BITE_MOON ? 0 : clamp(0.2 + steps * 0.13);
      moon.moon.rotation.y = 0;
      moon.halo.position.set(0, 0, 0);
      moon.moon.position.set(0, 0, 0);
      moon.group.updateMatrixWorld();
      moon.show(t, {since: t - moonBiteT, at: other.set(0, 22, 15), beat: beat.punch});
      // the pieces are placed in the world, not on the moon
      for (const child of moon.group.children.slice(2)) child.position.copy(moon.group.position).negate();
    }
    beams.show(t, mooning ? smooth(BITE_MOON + 5, BITE_MOON + 8, u) : swallowing ? smooth(OUT - 0.5, OUT + 0.5, u) * smooth(OUT + 5, OUT + 2, u) * 0.6 : 0, beat.punch);

    // 7. guests
    const calm = !chapter.isEvent && !ending;
    drones.forEach(({drone, lamp, seed}, i) => {
      drone.visible = calm && shot.guest === "drones";
      if (!drone.visible) return;
      const flee = since * 4;
      drone.position.set((i % 2 ? 1 : -1) * (7 + seed * 9) + Math.sin(t * 2 + i) * 1.5, 13 + seed * 7 + Math.sin(t * 3 + i * 2) * 0.8 + beat.punch * 0.6, 8 + i * 4 + flee);
      drone.rotation.set(0.2, 0, Math.sin(t * 3 + i) * 0.2);
      lamp.material.uniforms.power.value = (i + beat.number) % 2 ? 1 : 0.2 + beat.punch;
    });
    for (const {light, i} of searchlights) {
      light.visible = !ending && ((calm && shot.guest === "lights") || name === "swallow");
      light.rotation.set(Math.sin(t * 0.9 + i * 2) * 0.45, 0, Math.cos(t * 0.7 + i) * 0.45);
      light.material.uniforms.power.value = 0.1 + beat.punch * 0.16;
      light.material.uniforms.colour.value.set(look_.lamp);
    }
    sparks.show(t);

    // 8. the camera
    const view = VIEWS[study?.view ?? shot.view];
    const drift = since * 0.022 * shot.side;
    camera.up.copy(UP);
    let fov = 34, roll = 0;
    const local = (object, x, y, z, into) => object.localToWorld(into.set(x, y, z));
    const head = beast.head.group;
    const framed = (az, el, fit, angle, room = 1, extra = [], floor = 1.6) => {
      fov = isTall ? Math.min(62, angle * 1.55) : angle;
      let turn = az * shot.side, what = fit;
      if (isTall) {                                  // a tall picture is narrow: he is seen more from the front
        turn = Math.sign(turn || 1) * (Math.abs(turn) < 1.7 ? Math.min(Math.abs(turn), 0.66) : Math.abs(turn));
        if (what === "all") what = "front";
      }
      const count = gather(what, extra);
      camera.fov = fov;
      frame(points, count, turn + drift, el, fov, room);
      eye.y = Math.max(eye.y, floor);
    };
    if (view?.shot === "back") {
      eye.set(shot.side * (isTall ? 4 : 9), 21 - since * 0.3, -19 + since * 0.8);
      look.set(shot.side * -1, 8, 16);
      fov = isTall ? 62 : 44;
    } else if (view?.shot === "mouth") {
      // from the back of the throat: his teeth above and below frame what he looks at
      local(head, 0, -0.9, -0.3, eye);
      local(head, 0, -2.1, 12, look);
      fov = 94;
    } else if (view?.shot === "chase") {
      eye.set(shot.side * (isTall ? 8 : 13) - since * shot.side * 1.2, 2.6, 33);
      look.set(0, 9.5, 8);
      fov = isTall ? 58 : 40;
    } else if (view) {
      const extra = shot.meal && shot.meal.kind !== "drink" ? [other.set(...BITE[shot.meal.kind]).clone()] : [];
      if (shot.meal?.kind === "drink") extra.push(source.clone().multiplyScalar(0.8));
      if (shot.view === "measure" && gauges[name]) extra.push(isTall ? new THREE.Vector3(-16, 0, 11) :new THREE.Vector3(-4, 0, 22 + 9 * growthAt(t)));
      if (shot.wide) extra.push(new THREE.Vector3(0, 23, 13), new THREE.Vector3(0, 2, 8));
      framed(view.az, view.el, view.fit, view.fov, (view.room ?? 1.08) * (1 - Math.min(since, 4) * 0.012), extra, view.floor ?? 1.6);
    } else {
      const corner = (x, y, z) => new THREE.Vector3(x, y, z);
      // in a tall picture the lens stands further round, so he is before the moon and the moon never covers him
      // (from the bite on a tall picture looks more from the side, so his wheel does not cover his head)
      const moonTurn = (wide, tall = 1.75) => (isTall ? tall : wide);
      if (shot.view === "block") framed(1.25, 0.16, "front", 36, 1.06, [corner(0, 0, 27), corner(0, 2, 19)]);
      else if (shot.view === "blockLow") framed(0.55, -0.08, "all", 46, 1.04, [beast.state.mouth.clone().add(corner(0, -6, 6)), corner(0, 0, 20)], 1.0);
      else if (shot.view === "throat") {                  // straight at the open jaws, and into them
        const s = smooth(0, (INTO - (INTO - 3)) * period, since) ** 1.7;
        local(head, mix(isTall ? 18 : 24, 0, s ** 1.4), mix(3, -1.3, s), mix(isTall ? 24 : 20, 6.2, s), eye);
        local(head, 0, -0.9, 0, look);
        fov = isTall ? 56 : 50;
      }
      else if (shot.view === "gullet") {
        const s = clamp((u - INTO) / (OUT - INTO));
        eye.set(Math.sin(t * 1.7) * 2.4, -900 + Math.cos(t * 1.3) * 2.0, mix(-2, gullet.LONG - 9, s ** 1.35));
        look.set(Math.sin(t * 1.1) * 1.2, -900, eye.z + 30);
        fov = isTall ? 92 : 84;
        roll = s * 2.4;
        gullet.show(t, {beat: beat.punch, level, eye: other.set(0, 0, eye.z)});
        block.group.visible = true;
        block.group.position.set(Math.sin(t) * 2, -901 + Math.sin(t * 1.4), eye.z + 34 - s * 8);
        block.group.rotation.set(t * 0.9, t * 0.6, t * 0.4);
        block.group.scale.setScalar(0.42);
      } else if (shot.view === "blockWide") framed(1.0, 0.1, "all", 40, 1.35, []);
      else if (shot.view === "stormSide") framed(1.3, 0.04, "all", 42, 1.5, [corner(0, 22, 34)]);
      else if (shot.view === "stormLow") framed(0.6, -0.1, "front", 58, 1.25, [corner(0, 26, 30)], 1.0);
      else if (shot.view === "stormTop") framed(2.45, 0.42, "all", 46, 1.45, [corner(0, 16, 42)]);
      else if (shot.view === "stormFace") framed(0.35, 0.05, "head", 34, 1.5, []);
      // from a little behind his side, so he stands before the moon and never behind it
      else if (shot.view === "moonFar") framed(moonTurn(1.45, 2.15), 0.02, "all", 40, 0.98, [moon.group.position.clone().add(corner(0, moon.R * 0.55, 0)), moon.group.position.clone().add(corner(0, 0, moon.R * 0.45)), corner(0, -2, 0)]);
      else if (shot.view === "moonSide") framed(moonTurn(1.7, 2.15), -0.04,"all", 36, 0.96, [moon.group.position.clone().add(corner(0, moon.R * 0.4, 0))]);
      else if (shot.view === "moonNear") framed(moonTurn(1.6), -0.08,"head", 40, 1.0, [moon.group.position.clone().add(corner(0, 4, -12)), moon.group.position.clone().add(corner(0, -20, -20))]);
      // after the bite he stays the largest thing beside the moon: the lens frames him and only the moon's middle
      else if (shot.view === "moonAfter") framed(moonTurn(1.45), 0.0, "all", 38, 0.98, [moon.group.position.clone().multiplyScalar(0.8)]);
      else if (shot.view === "moonLow") framed(moonTurn(1.25), -0.12, "all", 54, 0.96, [moon.group.position.clone().multiplyScalar(0.8)], 0.9);
      else if (shot.view === "moonWide") framed(moonTurn(1.55), 0.12, "all", 40, 0.82, [moon.group.position.clone().add(new THREE.Vector3(14, 3, -10))]);   // the whole hole, not the whole moon
    }
    // the beats move the lens, and heavy feet shake the ground under it
    const heavy = sizeName === "tower" || sizeName === "mountain" ? 1 : sizeName === "house" ? 0.6 : 0.25;
    let shake = heavy * Math.max(0, ...gait.landed.map((age) => (gait.moving ? Math.exp(-age * period * 9) : 0))) * 0.35 + beat.punch * (chapter.isEvent ? 0.22 : 0.06);
    for (const meal of meals) if (t >= meal.t && meal.kind !== "drink") shake += Math.exp(-(t - meal.t) * 5) * 0.8;
    if (swallowing && u >= 4) shake += Math.exp(-(t - timeOf(chapter.number + 4)) * 2.5) * 1.6;
    if (name === "storm") shake += smooth(3, 6, u) * smooth(chapter.beats, chapter.beats - 2, u) * 0.35 + (u >= outAt ? Math.exp(-(t - timeOf(chapter.number + outAt)) * 1.6) * 1.6 : 0);
    if (mooning && t >= moonBiteT) shake += Math.exp(-(t - moonBiteT) * 2) * 2;
    if (bloomIn > 0.01) shake += bloomIn * 1.2;
    const far = eye.distanceTo(look) / 45;
    eye.x += Math.sin(t * 47) * shake * far * 0.5;
    eye.y += Math.sin(t * 59 + 1) * shake * far * 0.5;
    camera.position.copy(eye);
    camera.fov = fov * (1 - beat.punch * (chapter.isEvent ? 0.04 : 0.022));
    camera.lookAt(look);
    camera.rotateZ(roll + Math.sin(t * 0.8) * 0.012 + (chapter.isEvent ? Math.sin(t * 2.2) * 0.02 : 0));
    camera.near = view?.shot === "mouth" || inside ? 0.15 : 0.6;
    // a tall picture is narrow: the lens turns toward his head and then draws back until all of it is inside
    if (isTall && !inside && !ending && view?.shot !== "mouth" && shot.view !== "throat") keepHead();
    if (stormNow) storm.show(t, {...stormNow, lens: camera.position});
    for (const towers of [farTowers, nearTowers, city]) if (towers.visible) towers.clearFor(camera.position, towers === city ? 8 : 16);
    if (nearTowers.visible) {
      nearTowers.tone(tone);
      nearList.forEach((one, i) => {
        const long = 620;
        const turn = one.along * Math.PI * 2;
        const x = name === "motorway" ? one.side * (68 + one.out * 40) : Math.sin(turn) * (66 + one.out * 50);
        const base = name === "motorway" ? one.along * long : Math.cos(turn) * (66 + one.out * 50) + long / 2;
        const z = (((base - scroll) % long) + long) % long - long / 2;
        const gone = isBefore(x, z, camera.position, scale, 16);
        const high = one.high * (name === "yard" ? 0.55 : 1);
        nearTowers.set(i, x, -0.3, z, one.wide, high, one.deep, {seed: one.seed});
        nearTowers.light(i, 0.08 + level(one.band) * 0.92);
        gear.set(i, x, high - 0.3, z, gone ? 0.001 : Math.min(one.wide, one.deep) * 0.9, one.seed);
      });
      nearTowers.moved();
      nearTowers.lit();
      gear.moved();
    }
    // a searchlight beside the lens would lie over the picture as a flat bright field
    for (const {light} of searchlights) if (Math.hypot(light.position.x - camera.position.x, light.position.z - camera.position.z) < 75) light.visible = false;
    for (const [key_, place] of Object.entries(places)) if (place.group.visible) place.clear(camera.position, scale);
    if (name === "yard") for (const {thing} of litter) thing.visible = !isBefore(thing.position.x, thing.position.z, camera.position, scale, 9);
    clouds.rotation.y = Math.atan2(camera.position.x, camera.position.z);
    for (const object of [range, mirror, haze, dust, clouds]) if (inside || ending) object.visible = false;
    // the shadows go with the beast
    key.target.position.set(0, 4, 2);
    key.position.add(key.target.position);
    sky.mesh.position.copy(camera.position);
    sky.mesh.visible = !inside && !ending;
    world.visible = !inside && !ending;

    // 9. the end: dark, two lamps, and the last bite
    stage.bloom.strength = (mooning ? 0.22 : 0.36) + flash * 0.25 + bloomIn * 0.5 + (swallowing && inside ? Math.exp(-Math.abs(u - OUT) * 3) * 0.8 : 0);
    if (ending) {
      const share = clamp((t - chapter.from) / (chapter.to - chapter.from));
      scene.environmentIntensity = 0.03 + share * 0.09;
      key.intensity = 0;
      rim.intensity = 0.5;
      rim.color.set(0xff5a20);
      fill.intensity = 0;
      hemi.intensity = 0;
      spot.intensity = 0;
      const near = mix(34, 12.5, share ** 1.4);
      head.updateMatrixWorld(true);
      local(head, 0, -0.3 - share * 0.4, 1.8, look);
      eye.set(Math.sin(t * 0.8) * 1.2 * (1 - share), look.y + 0.6 - share, look.z + near);
      camera.position.copy(eye);
      camera.fov = isTall ? 40 : 30;
      camera.lookAt(look);
      stage.bloom.strength = 0.8 * (1 - smooth(chapter.to - 0.5, chapter.to - 0.42, t));
      renderer.toneMappingExposure = 1 - smooth(chapter.to - 0.46, chapter.to - 0.36, t);
    } else renderer.toneMappingExposure = 1;
    if (ending) sparks.visible = false;
    if (!ending) sparks.visible = !inside;
    beast.group.visible = !inside;
    stage.render(t, beat.punch * (chapter.isEvent ? 0.5 : 0.15) + bloomIn * 0.6);
  }};
}
