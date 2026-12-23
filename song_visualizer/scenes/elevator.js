// A glass and brass elevator climbs an art deco tower at night, and every floor is another party. Two dancers of mirror tiles ride in it
// (kit/elevator-dancers.js). On the first beat of each bar it rises one floor and settles with a bounce; in the choruses it glides without a
// stop, and each chorus lies higher: over the roofs, through the clouds, among the stars. Three extreme parts, in an order `random` picks: the
// tower ties itself into loops and a knot, the mirror ball grows as large as a stadium, the tower opens like a fan. In the calm bridge the car
// breaks through the roof and the two dance slowly under the stars; at the end they step out, the gate closes and the arrow swings home.
// The equalizers are the glass rays under the dancers' feet, the columns of light on every floor, and the windows of the tower.
import * as THREE from "three";
import {buildCar, BALL_HEIGHT} from "../kit/elevator-car.js";
import {buildCity, buildClouds, buildFacade, buildRoof, buildSky} from "../kit/elevator-city.js";
import {bakeCrowd, buildDancer, buildDancerMaterials, placeDancer} from "../kit/elevator-dancers.js";
import {buildFan, buildGiantBall, buildLoop, buildShards} from "../kit/elevator-events.js";
import {buildEnvironment, buildGlowTexture, spotLight} from "../kit/elevator-light.js";
import {buildRoom, FLOOR_HIGH, ROOM, THEMES} from "../kit/elevator-rooms.js";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const EVENT_BARS = 6;                 // an extreme part lasts so many bars, about 12 s
const SHOT_BEATS = 8;                 // a view lasts so long; twice as long in the bridge
const GLIDE = 0.4;                    // floors a second in a chorus
const ALTITUDES = [5, 34, 118, 205, 235];      // of the city below, before the first chorus and after each one
const CLOUD_HIGH = 82;                // over the city's ground
// The views by their distance, so that no two in a row are alike
const VIEW_GROUPS = {middle: ["portrait", "shoulders", "room", "profile"], far: ["outside", "shaft", "high"], close: ["ball", "shoes", "arrow"]};       // the plate has one view of its own, the fourth
const RHYTHM = ["middle", "far", "middle", "close", "middle", "far", "close"];
const GUESTS = ["cat", "tray", "planes", "orchestra", "none"];
// The sky for each part of the night: top, middle and horizon
const SKIES = [[0x070924, 0x231850, 0x8a3c50], [0x05081f, 0x141c56, 0x7c2e66], [0x040718, 0x0c2a52, 0x1f6a78], [0x02030f, 0x170c3e, 0x50288a], [0x030416, 0x28103a, 0x90465a]];

const shuffle = (list, random) => list.map((item) => [random(), item]).sort((one, two) => one[0] - two[0]).map(([, item]) => item);

// The parts of the song that pass `isWanted`, side by side ones joined
function joinParts(song, isWanted) {
  const spanList = [];
  song.parts.forEach((part, place) => {
    if (!isWanted(part)) return;
    const to = song.parts[place + 1]?.t ?? song.seconds;
    if (spanList.at(-1)?.to === part.t) spanList.at(-1).to = to;
    else spanList.push({from: part.t, to});
  });

  return spanList;
}

// Three windows of `EVENT_BARS` bars that lie highest in the song, apart from each other, the start, the end and the bridge
function findEvents(song, barList, bridge) {
  const levelAt = (t) => song.parts.findLast((part) => part.t <= t)?.level ?? 0;
  const windows = barList.map((from, number) => ({from, to: barList[number + EVENT_BARS]}))
    .filter(({from, to}) => to !== undefined && from > 20 && to < song.seconds - 16 && !(bridge && from < bridge.to - 0.5 && to > bridge.from + 0.5))
    .map((window_) => {
      let sum = 0;
      let count = 0;
      for (let t = window_.from; t < window_.to; t += 0.25, count += 1) sum += levelAt(t) + song.read(song.loudness, t) * 0.12;
      return {...window_, score: sum / count};
    });
  const chosen = [];
  for (const window_ of windows.sort((one, two) => two.score - one.score)) {
    if (chosen.length === 3) break;
    if (chosen.every((other) => window_.from > other.to + 6 || window_.to < other.from - 6)) chosen.push(window_);
  }

  return chosen.sort((one, two) => one.from - two.from);
}

// A silver tray with glasses that floats by
function buildTray() {
  const group = new THREE.Group();
  const silver = new THREE.MeshStandardMaterial({color: 0xe8ecf4, metalness: 1, roughness: 0.14});
  const glass = new THREE.MeshPhysicalMaterial({color: 0xcfe8ff, transparent: true, opacity: 0.34, roughness: 0.03, envMapIntensity: 3, side: THREE.DoubleSide, depthWrite: false});
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.025, 40), silver), new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 8, 48).rotateX(Math.PI / 2), silver));
  const bowl = new THREE.LatheGeometry([[0.07, 0], [0.01, 0.02], [0.012, 0.14], [0.085, 0.2], [0.095, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  [[-0.2, 0.06, 0xffb040], [0.16, -0.14, 0xff4a80], [0.12, 0.19, 0x60e0c0]].forEach(([x, z, tint]) => {
    const one = new THREE.Mesh(bowl, glass);
    one.position.set(x, 0.012, z);
    const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.03, 0.06, 20), new THREE.MeshStandardMaterial({color: tint, roughness: 0.1, emissive: tint, emissiveIntensity: 0.5}));
    drink.position.set(x, 0.23, z);
    group.add(one, drink);
  });

  return group;
}

// A few folded planes of white paper
function buildPlanes() {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.3, -0.2, 0.05, -0.2, 0, 0, -0.16, 0, 0, 0.3, 0, 0, -0.16, 0.2, 0.05, -0.2, 0, 0, 0.3, 0, 0, -0.16, 0, -0.09, -0.17], 3));
  shape.computeVertexNormals();
  const paper = new THREE.MeshStandardMaterial({color: 0xfff4e0, roughness: 0.8, emissive: 0x5a4a38, side: THREE.DoubleSide, flatShading: true});
  const group = new THREE.Group();
  for (let number = 0; number < 5; number += 1) group.add(new THREE.Mesh(shape, paper));

  return group;
}

// A second, smaller elevator with three musicians' figures and a golden drum, that passes downwards
function buildOrchestra(crowdList) {
  const group = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({color: 0xd7a456, metalness: 1, roughness: 0.28, emissive: 0x2a1604});
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(1.7, 1.5, 0.2, 32), brass, 0, -0.1, 0);
  for (const y of [0.9, 2.7]) add(new THREE.TorusGeometry(1.66, 0.045, 10, 64).rotateX(Math.PI / 2), brass, 0, y, 0);
  for (let post = 0; post < 8; post += 1) add(new THREE.CylinderGeometry(0.035, 0.035, 2.7, 8), brass, Math.cos(post * 0.785) * 1.66, 1.35, Math.sin(post * 0.785) * 1.66);
  add(new THREE.ConeGeometry(1.8, 0.7, 8), brass, 0, 3.08, 0);
  add(new THREE.CylinderGeometry(0.02, 0.02, 30, 6), brass, 0, 18, 0);
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0xc02848, metalness: 0.5, roughness: 0.2}), 0, 0.4, 0.8);
  const players = [-0.85, 0, 0.85].map((x, number) => add(crowdList[number * 2 + 1].geometry, crowdList[number * 2 + 1].materials, x, 0, number === 1 ? -0.4 : 0.1));
  group.players = players;

  return group;
}

export function buildElevator({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  const stage = buildStage(renderer, {fov: 50, glow: 0.16, glowRadius: 0.35, glowFrom: 0.98, tallWider: 1.45, contrast: 0.3});
  const {scene, camera, isTall} = stage;
  scene.environment = buildEnvironment(renderer);

  // 1. The beat, and what comes when
  const pulseList = song.buildPulse();
  const barList = pulseList.filter((_, number) => number % 4 === 0).map(({t}) => t);
  const step = (pulseList.at(-1).t - pulseList[0].t) / (pulseList.length - 1);
  const most = Math.max(...song.parts.map((part) => part.level));
  const choruses = joinParts(song, (part) => part.level >= most * 0.82);
  const bridge = joinParts(song, (part) => part.level < most * 0.6 && part.t > song.seconds * 0.3 && part.t < song.seconds * 0.92)
    .sort((one, two) => two.to - two.from - (one.to - one.from))[0];
  const eventOrder = shuffle(["loop", "mirrorball", "fan"], random);
  const events = findEvents(song, barList, bridge).map((window_, number) => ({...window_, name: eventOrder[number]}));
  const ending = song.seconds - 13;            // the two step out, then the gate closes
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    if (number < 0) return {number: -1, value: (t - pulseList[0].t) / step, pulse: 0};
    const start = pulseList[number].t;
    const end = pulseList[number + 1]?.t ?? start + step;
    return {number, value: number + clamp((t - start) / (end - start)), pulse: pulseList[number].s * Math.exp(-(t - start) * 7)};
  };

  // 2. The way up, in floors: steps on the bars, glides in the choruses
  const rises = [];
  for (const t of barList) {
    if (t < 3 || t > ending - 2 || choruses.some(({from, to}) => t > from - 0.5 && t < to - 0.5) || (bridge && t > bridge.from - 1 && t < bridge.to - 0.5)) continue;
    rises.push({t, long: step, by: 1});
  }
  for (const {from, to} of choruses) rises.push({t: from, long: to - from, by: Math.max(1, Math.round((to - from) * GLIDE)), glides: true});
  const readFloor = (t) => rises.reduce((sum, rise) => {
    const share = (t - rise.t) / rise.long;
    if (share <= 0) return sum;
    if (share < 1) {
      if (!rise.glides) return sum + rise.by * (1 - (1 - share) ** 3);
      const ramp = Math.min(0.2, 1.2 / rise.long);
      const gone = share < ramp ? (share * share) / (2 * ramp) : share > 1 - ramp ? 1 - ramp - (1 - share) ** 2 / (2 * ramp) : share - ramp / 2;
      return sum + (rise.by * gone) / (1 - ramp);
    }
    const after = t - rise.t - rise.long;
    return sum + rise.by + (rise.glides || after > 1.2 ? 0 : Math.sin(after * 17) * Math.exp(-after * 6) * 0.04);
  }, 0);
  // In the bridge the car goes on up, over the roof
  const roofFloor = bridge ? Math.ceil(readFloor(bridge.from)) + 2 : Infinity;
  if (bridge) rises.push({t: bridge.from, long: 6, by: roofFloor + 2 - Math.round(readFloor(bridge.from)), glides: true});      // whole floors, so it stops level afterwards too
  const passesRoof = bridge ? Array.from({length: 120}, (_, number) => bridge.from + number * 0.05).find((t) => readFloor(t) >= roofFloor - 0.4) ?? bridge.from : -99;
  const altitudeAt = (t) => choruses.reduce((high, {from}, number) => mix(high, ALTITUDES[number + 1] ?? high, smooth(from - 0.5, from + 9, t)), ALTITUDES[0]) + readFloor(t) * 0.25;

  // 3. The views: another one every eight beats, and what guest each has
  const bags = {};
  const shots = [];
  let turn = 0;
  let guestBag = [];
  for (let number = 0; number < pulseList.length;) {
    const t = number ? pulseList[number].t : 0;
    const isCalm = bridge && t > bridge.from - 0.2 && t < bridge.to - 0.2;
    const group = RHYTHM[turn % RHYTHM.length];
    if (!bags[group]?.length) bags[group] = shuffle(VIEW_GROUPS[group], random);
    const name = turn === 0 ? "arrow" : turn === 1 ? "room" : turn === 2 ? "portrait" : turn === 3 ? "plate" : bags[group].shift();       // the maker's plate comes early
    if (!guestBag.length) guestBag = shuffle(GUESTS, random);
    shots.push({t, name, side: random() < 0.5 ? -1 : 1, guest: guestBag.shift()});
    turn += 1;
    number += isCalm ? SHOT_BEATS * 2 : turn < 3 ? 4 : SHOT_BEATS;
  }
  if (bridge) {                                  // the bridge has its own views, from the roof on
    for (let number = shots.length - 1; number >= 0; number -= 1) if (shots[number].t > bridge.from - 1.5 && shots[number].t < bridge.to - 0.6) shots.splice(number, 1);
    ["outside", "high", "portrait", "profile"].forEach((name, number) => shots.push({t: bridge.from + (number * (bridge.to - bridge.from)) / 4, name, side: number % 2 ? 1 : -1, guest: "none"}));
  }
  shots.push({t: ending + 3.4, name: "arrow", side: 1, guest: "none"}, {t: ending + 6, name: "ball", side: -1, guest: "none"}, {t: ending + 9.2, name: "room", side: 1, guest: "none"});
  const shotList = shots.filter((shot) => shot.t < ending - 0.5 || shot.t >= ending + 3.3).sort((one, two) => one.t - two.t);
  shotList.push({t: ending, name: "room", side: -1, guest: "none"});
  shotList.sort((one, two) => one.t - two.t);

  // 4. The world
  const sky = buildSky();
  const city = buildCity(random);
  const clouds = buildClouds(random);
  const facade = buildFacade();
  const roof = buildRoof();
  const car = buildCar();
  scene.add(sky, city, clouds, facade, roof, car.group);
  const crowdList = bakeCrowd(8, 0.26);
  const themeOrder = shuffle(THEMES.map((_, number) => number), random);
  const rooms = THEMES.map((_, number) => buildRoom(number, crowdList));
  for (const room of rooms) scene.add(room.group);

  const dancers = ["man", "woman"].map((kind) => buildDancer(kind));
  for (const figure of dancers) car.group.add(figure.group);
  const sharedMaterials = [0, 1, 2].map((look) => ({man: buildDancerMaterials("man", look), woman: buildDancerMaterials("woman", look)}));
  const guests3 = Array.from({length: 9}, (_, number) => {         // three live dancers for each of the three floors near the car
    const kind = number % 2 ? "woman" : "man";
    const figure = buildDancer(kind, {detail: 0.5, materials: sharedMaterials[number % 3][kind]});
    scene.add(figure.group);
    return figure;
  });

  const loop = buildLoop(crowdList);
  const fan = buildFan(crowdList);
  const giant = buildGiantBall();
  const shards = buildShards(random);
  const tray = buildTray();
  const planes = buildPlanes();
  const orchestra = buildOrchestra(crowdList);
  scene.add(loop.group, fan.group, giant, shards, tray, planes, orchestra);
  // The one spot that turns on the empty floor at the end
  const lone = new THREE.Mesh(new THREE.CircleGeometry(0.34, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: buildGlowTexture(), color: new THREE.Color(3, 2.5, 1.7), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  lone.scale.setScalar(2);
  car.group.add(lone);

  // 5. The light. The number of lamps never changes, only their place and power
  const hemisphere = new THREE.HemisphereLight(0x8a90d8, 0x442430, 0.75);
  const key = new THREE.DirectionalLight(0xffd2a0, 1.7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -6, right: 6, top: 7, bottom: -6, near: 1, far: 40});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0x7a8cff, 1.3);
  const lamp = new THREE.PointLight(0xffb878, 6, 9, 1.6);
  const fill = new THREE.PointLight(0x88a8ff, 8, 12, 1.6);
  const roomLights = Array.from({length: 6}, () => new THREE.PointLight(0xffffff, 0, 15, 1.5));
  scene.add(hemisphere, key, key.target, rim, rim.target, lamp, fill, ...roomLights);

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const carMatrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const giantPlace = new THREE.Vector3();

  // A walk whose standing foot stays where it is: each foot goes back as fast as the body goes on
  const walkPose = (gone) => {
    const foot = (offset, side) => {
      const phase = (((gone / 1.1 + offset) % 1) + 1) % 1;
      const isPlanted = phase < 0.5;
      const swing = (phase - 0.5) * 2;
      return [side * 0.11, isPlanted ? 0.275 - phase * 1.1 : mix(-0.275, 0.275, smooth(0, 1, swing)), side * 0.08, isPlanted ? 0 : Math.sin(swing * Math.PI) * 0.09, 0];
    };
    const swing = Math.sin((gone / 1.1) * Math.PI * 2);
    return {p: [0, -0.04, 0], pr: [0.03, swing * 0.12, 0], cr: [0.04, -swing * 0.1, 0], hr: [0, 0, 0], turn: 0, l: [0.16, -0.92, -swing * 0.25], le: [0.4, 0, -1], r: [-0.16, -0.92, swing * 0.25], re: [-0.4, 0, -1],
            fl: foot(0, 1), fr: foot(0.5, -1), flare: 0.03};
  };

  // Where each view stands, from the car's floor at height y. Returns the way the two dancers face
  const VIEWS = {
    portrait: (y, age, side) => { eye.set(side * (1.0 - age * 0.17), y + 1.42 + age * 0.02, -1.37); look.set(-side * 0.08, y + 1.14, 0.15); camera.fov = 72 - age * 1.2; return Math.PI; },       // in front of the floors' lintels, which reach to -1.41
    room: (y, age, side) => { eye.set(side * (4.7 - age * 0.25), y + 2.6, -7.2 + age * 0.2); look.set(-side * 0.5, y + 1.3, -0.8); camera.fov = 52; return Math.PI; },
    shoulders: (y, age, side) => { eye.set(side * (1.35 - age * 0.06), y + 2.2, 3.7 - age * 0.16); look.set(-side * 0.35, y + 1.15, -5); camera.fov = 52; return Math.PI; },
    profile: (y, age, side) => { eye.set(side * (5.4 - age * 0.2), y + 1.5, 1.5 + age * 0.15); look.set(0, y + 1.35, -0.2); camera.fov = 42; return side * Math.PI * 0.3; },
    outside: (y, age, side) => { eye.set(side * (12 - age * 0.3), y + 3.2 + age * 0.25, 13.5 - age * 0.3); look.set(-side * 0.8, y + 1.5, -3); camera.fov = 46; return side * 0.6; },
    shaft: (y, age, side) => { eye.set(side * 2.6, y - 4.4 + age * 0.25, 5.4); look.set(0, y + 1.2, -0.3); camera.fov = 54; return side * 0.4; },
    high: (y, age, side) => { eye.set(side * (8.5 - age * 0.3), y + 7.5 - age * 0.25, 10.5); look.set(0, y + 0.7, -2); camera.fov = 46; return side * 0.6; },
    ball: (y, age, side) => { eye.set(side * 0.55, y + 2.96, 1.12 - age * 0.04); look.set(-side * 0.1, y + 0.55, -0.45); camera.fov = 76; return 0.15 * side; },
    shoes: (y, age, side) => { eye.set(side * (1.55 - age * 0.08), y + 0.42 + age * 0.03, -1.12 + age * 0.03); look.set(-side * 0.1, y + 0.27, 0.1); camera.fov = 48; return Math.PI; },
    plate: (y, age) => { eye.set(1.02 + age * 0.015, y + 1.42, -0.18 - age * 0.035); look.set(1.39, y + 1.26, -1.18); camera.fov = 48; return Math.PI; },
    arrow: (y, age, side) => { eye.set(side * (0.85 - age * 0.05), y + 1.85, 1.05 - age * 0.07); look.set(0, y + 2.52, -1.3); camera.fov = 38; return Math.PI; },
  };

  function showRooms(t, floorPlace, state) {
    const near = Math.round(floorPlace);
    const isRoofed = bridge && t >= bridge.from && t < bridge.to;
    for (const room of rooms) room.group.visible = false;
    let light = 0;
    let figure = 0;
    for (let k = near - 2; k <= near + 2; k += 1) {
      const room = rooms[themeOrder[((k % 9) + 9) % 9]];
      const isThere = k >= 0 && !(isRoofed && k >= roofFloor);
      const height = k * FLOOR_HIGH;
      if (isThere) {
        room.group.visible = true;
        room.group.position.y = height;
        room.show(state);
      }
      if (Math.abs(k - near) > 1) continue;
      for (const [x, y, z, colour, power] of room.theme.lights) {
        roomLights[light].color.set(colour);
        roomLights[light].position.set(x, height + y, z);
        roomLights[light].intensity = isThere ? power * (0.8 + state.pulse * 0.5) : 0;
        light += 1;
      }
      const skaters = room.theme.skaters?.(state.beat);
      for (let number = 0; number < 3; number += 1, figure += 1) {
        const dancer = guests3[((k % 3) + 3) % 3 * 3 + number];
        dancer.group.visible = isThere;
        if (!isThere) continue;
        const own = skaters?.[number] ?? {x: [-2.5, 2.4, 0.3][number], z: [-3.9, -4.4, -6.2][number], y: 0, yaw: Math.sin(k * 3 + number * 2) * 0.6};
        const isUpside = Boolean(room.theme.upside);
        placeDancer(dancer, state.beat + number * 0.001, {x: own.x, y: isUpside ? height + ROOM.high : height + own.y, z: own.z, yaw: own.yaw, upside: isUpside, id: k * 4 + number + 20, move: own.move});
      }
    }
  }

  // The two who ride
  function showDancers(t, beat, facing) {
    const isCalm = bridge && t >= bridge.from && t < bridge.to;
    const out = t - ending;
    dancers.forEach((figure, number) => {
      const side = number ? 1 : -1;
      figure.group.visible = out < 3.3;
      if (isCalm) {
        const dip = smooth(bridge.to - 4.4, bridge.to - 3.4, t) * smooth(bridge.to - 0.5, bridge.to - 1.6, t);
        const swung = Math.sin((t - bridge.from) * 0.22) * 0.9;
        placeDancer(figure, beat, {x: side * 0.215 * Math.cos(swung), z: -side * 0.215 * Math.sin(swung), yaw: -side * Math.PI / 2 + swung, mood: "slow", dip});
      } else if (out > 0) {
        const gone = smooth(0.2 + number * 0.25, 3.2 + number * 0.1, out) * 3.6;
        placeDancer(figure, beat, {x: side * 0.55, z: -gone, yaw: Math.PI, mood: "stand", still: walkPose(gone)});
      } else {
        placeDancer(figure, beat, {x: side * 0.6, z: side * 0.12, yaw: facing - side * 0.22, id: number});
      }
    });
  }

  function showGuests(t, y, shot, state) {
    const age = t - shot.t;
    const isFar = ["outside", "high", "shaft", "room", "shoulders"].includes(shot.name);       // nothing floats close past the lens
    tray.visible = shot.guest === "tray" && isFar;
    planes.visible = shot.guest === "planes" && isFar;
    orchestra.visible = shot.guest === "orchestra" && ["outside", "shaft", "high", "shoulders"].includes(shot.name);
    tray.position.set(shot.side * (2.9 - age * 0.55), y + 1.6 + Math.sin(t * 1.7) * 0.12 + state.pulse * 0.06, shot.name === "shoulders" ? -3 : 1.8);
    tray.rotation.set(Math.sin(t * 1.3) * 0.08, t * 0.5, Math.cos(t * 1.1) * 0.07);
    planes.children.forEach((plane, number) => {
      const along = age * (1.3 + number * 0.12) - number * 0.55;
      plane.position.set(shot.side * (4.2 - along), y + 2 + Math.sin(along * 1.6 + number) * 0.5 + number * 0.22, -2.6 + (number % 3) * 1.6);
      plane.rotation.set(Math.sin(along * 1.6 + number) * -0.25, -shot.side * Math.PI / 2, Math.sin(along + number * 2) * 0.35);
    });
    orchestra.position.set(shot.side * -6.2, y + 7 - age * 2.4, 2.4);
    orchestra.players.forEach((player, number) => {
      player.position.y = state.pulse * 0.14 * ((number + Math.floor(state.beat)) % 2);
      player.rotation.y = Math.sin(state.beat * Math.PI / 4 + number) * 0.7;
    });
  }

  function paintSky(t, altitude, state) {
    const marks = [0, ...choruses.slice(0, 4).map(({from}) => from)];
    let low = 0;
    marks.forEach((from, number) => { if (t >= from) low = number; });
    const share = low ? smooth(marks[low] - 0.5, marks[low] + 6, t) : 1;
    const [before, now] = [SKIES[Math.max(0, low - 1)], SKIES[low]];
    ["top", "middle", "low"].forEach((name, number) => sky.uniforms[name].value.set(before[number]).lerp(new THREE.Color(now[number]), share));
    sky.uniforms.stars.value = smooth(60, 200, altitude);
    sky.uniforms.now.value = t;
    sky.uniforms.beat.value = state.pulse;
    city.uniforms.now.value = t;
    city.uniforms.beat.value = state.pulse;
    city.uniforms.hazeColour.value.copy(sky.uniforms.low.value).multiplyScalar(0.3);
    for (const [number, material] of clouds.materials.entries()) material.color.copy(sky.uniforms.low.value).lerp(new THREE.Color(number % 2 ? 0x6a70c0 : 0xb090c0), 0.55);
  }

  // The three extreme parts. Each places the car and the camera
  function playLoop(age, long, state, y) {
    const bend = smooth(0.1, 2.4, age) * smooth(long, long - 0.9, age);
    loop.group.position.set(0, y - 40, -8);
    loop.show(bend, state.beat, state.pulse, state.readBand);
    const along = mix(14, loop.long - 18, smooth(-1.5, long + 1.5, age));
    loop.frame(along, bend, carMatrix, 2.7);
    carMatrix.premultiply(new THREE.Matrix4().makeTranslation(0, y - 40, -8)).multiply(new THREE.Matrix4().makeTranslation(0, -1.55, 0));
    const at = (x, height, z) => new THREE.Vector3(x, height, z).applyMatrix4(carMatrix);
    const middle = at(0, 1.4, 0);
    const view = Math.min(3, Math.floor((age / long) * 4));
    const into = age - (view * long) / 4;
    if (view === 0) {
      eye.set(34 - into * 7, y + 4 + into * 3, 122 - into * 12);
      look.set(-14, y + 14, -20);
      camera.fov = 52;
    } else if (view === 1) {                             // behind and under the car, the world turning round it
      eye.copy(at(3.4 - into * 0.6, -5.6, 10.5));
      look.copy(at(0, 4.2, -1));
      up.set(0, 1, 0).transformDirection(carMatrix);
      camera.fov = 60;
    } else if (view === 2) {
      eye.copy(middle).add(spot.set(5.5 - into, 1.2, 9.5));
      look.copy(middle);
      camera.fov = 48;
    } else {
      eye.copy(middle).add(spot.set(-13 + into * 2, -7, 30 - into * 2));
      look.copy(middle).add(spot.set(0, 2, -6));
      camera.fov = 56;
    }
    return 0;
  }

  function playFan(age, long, state, y) {
    const open = 0.16 + 0.84 * smooth(0, 2.1, age);
    fan.group.position.set(0, y - 9, -26);
    fan.show(open, state.beat, state.pulse, state.readBand);
    const x = mix(-24, 24, age / long);
    carMatrix.makeTranslation(x, y + Math.sin(age * 0.9) * 1.6, 0);
    const view = Math.min(3, Math.floor((age / long) * 4));
    const into = age - (view * long) / 4;
    const back = isTall ? 1.22 : 1;
    if (view === 0) {
      eye.set(0, y + 8, mix(30, 62 + into * 3, smooth(0, 2.4, age)) * back);
      look.set(0, y + 18, -26);
      camera.fov = 54;
    } else if (view === 1) {
      eye.set(x + 3.6 - into * 0.6, y + 2.2, 9.5);
      look.set(x - 0.6, y + 2.4, -6);
      camera.fov = 50;
    } else if (view === 2) {
      eye.set(-34 + into * 4, y - 6 + into, 12);
      look.set(6, y + 18, -28);
      camera.fov = 58;
    } else {
      eye.set(16 - into * 5, y + 30 - into * 2, (66 - into * 3) * back);
      look.set(0, y + 12, -26);
      camera.fov = 52;
    }
    return view === 1 ? 0.25 : 0;
  }

  function playBall(age, long, state, y, cityFloor) {
    carMatrix.makeTranslation(0, y, 0);
    const burst = 2.3;
    const radius = age < burst ? 0.27 + smooth(0.2, burst, age) * 0.95 : mix(1.22, 2.3, smooth(burst, burst + 0.6, age));
    const isGiant = age > burst + 0.55;
    car.ball.visible = !isGiant;
    car.ball.scale.setScalar(radius / 0.27);
    car.ball.position.set(0, BALL_HEIGHT + smooth(burst, burst + 0.6, age) * 4.5 - smooth(0.2, burst, age) * 0.45, 0);
    car.roof.visible = age < burst;
    car.rig.visible = age < burst;
    shards.show(age - burst, spot.set(0, y + 3.2, 0));
    giant.visible = isGiant;
    const grown = mix(5, 46, smooth(burst + 0.55, burst + 2.6, age));
    giantPlace.set(4, cityFloor + 92, 128);
    giantPlace.lerp(spot.set(0, y + 9, 16), 1 - smooth(burst + 0.55, burst + 2.8, age));
    giant.position.copy(giantPlace);
    giant.scale.setScalar(grown * (1 + state.pulse * 0.025));
    giant.rotation.set(0.12, age * 0.16, 0);
    Object.assign(giant.uniforms.beat, {value: state.beat});
    giant.uniforms.pulse.value = state.pulse;
    giant.uniforms.now.value = age;
    giant.uniforms.level.value = state.readBand(0.2);
    city.uniforms.sway.value = isGiant ? smooth(burst + 1, burst + 3, age) : 0;
    if (age < burst + 0.55) {
      eye.set(2.6 - age * 0.4, y + 1.1, -5.6 - age * 0.5);
      look.set(0, y + 1.9 + smooth(burst, burst + 0.6, age) * 2.5, 0);
      camera.fov = 52;
      return Math.PI;
    }
    const rest = long - burst - 0.55;
    const view = Math.min(2, Math.floor(((age - burst - 0.55) / rest) * 3));
    const into = age - burst - 0.55 - (view * rest) / 3;
    if (view === 0) {                                    // from the floor behind the car: the ball goes out over the city
      eye.set((isTall ? -2.4 : -5.2) + into * 0.3, y + 3.3, isTall ? -10 : -8.6);
      look.set(1.5, y + 10, 40);
      camera.fov = 58;
    } else if (view === 1) {                             // in between its tiles
      const round = 3.9 + into * 0.2;
      const near = grown * (1.48 - into * 0.05);
      eye.set(Math.cos(round) * near, -4 + into * 3, Math.sin(round) * near).add(giantPlace);
      look.set(giantPlace.x + 12, giantPlace.y + 6, giantPlace.z);
      camera.fov = 56;
    } else {                                             // from the streets up
      eye.set(-86 + into * 7, cityFloor + 46 + into * 3, 236 - into * 5);
      look.set(8, cityFloor + 62, 110);
      camera.fov = 58;
    }
    return view === 0 ? Math.PI : 0;
  }

  const plan = {events: events.map(({name, from, to}) => ({name, from: +from.toFixed(1), to: +to.toFixed(1)})), choruses, bridge, ending, roofFloor,
                shots: shotList.map(({t, name, guest}) => `${t.toFixed(1)} ${name} ${guest}`)};

  return {plan, draw(t, now) {
    const beatNow = beatAt(t);
    const state = {t, beat: beatNow.value, pulse: beatNow.pulse, readBand: (share) => clamp(song.bandAt(t, share))};
    const event = events.find(({from, to}) => t >= from && t < to);
    const floorPlace = readFloor(t);
    const y = floorPlace * FLOOR_HIGH;
    let altitude = altitudeAt(t);
    if (event?.name === "mirrorball") altitude = 66;           // the city comes near, so the ball hangs right over it
    if (event?.name === "fan") altitude = Math.max(altitude, 96);
    if (event?.name === "loop") altitude = Math.max(altitude, 84);
    if (bridge) altitude = mix(altitude, 42, smooth(bridge.from - 0.2, bridge.from + 4, t) * smooth(bridge.to + 0.1, bridge.to - 0.1, t));   // the city glows near below the roof
    const cityFloor = y - altitude;
    const shot = shotList.findLast((item) => item.t <= t) ?? shotList[0];
    up.set(0, 1, 0);

    // 1. What stands in this part
    loop.group.visible = event?.name === "loop";
    fan.group.visible = event?.name === "fan";
    const isTower = !event || event.name === "mirrorball";
    facade.visible = isTower;
    giant.visible = false;
    car.ball.visible = true;
    car.ball.scale.setScalar(1);
    car.ball.position.set(0, BALL_HEIGHT, 0);
    car.roof.visible = car.rig.visible = true;
    shards.visible = false;
    city.uniforms.sway.value = 0;
    if (isTower && !event) showRooms(t, floorPlace, state);
    else {                                                      // in an extreme part no furniture stands before the lens
      for (const room of rooms) room.group.visible = false;
      for (const figure of guests3) figure.group.visible = false;
      for (const light of roomLights) light.intensity = 0;
    }
    const isRoofed = isTower && bridge && t >= bridge.from && t < bridge.to;
    roof.visible = Boolean(isRoofed);
    if (isRoofed) roof.position.set(0, roofFloor * FLOOR_HIGH, 3.9);
    facade.show(y, state.readBand, state.pulse, isRoofed ? roofFloor * FLOOR_HIGH : Infinity);
    city.position.y = cityFloor;
    clouds.position.y = cityFloor + CLOUD_HIGH;
    paintSky(t, altitude, state);

    // 2. The car and the camera
    let facing = 0;
    tray.visible = planes.visible = orchestra.visible = false;
    if (event?.name === "loop") facing = playLoop(t - event.from, event.to - event.from, state, y);
    else if (event?.name === "fan") facing = playFan(t - event.from, event.to - event.from, state, y);
    else if (event?.name === "mirrorball") facing = playBall(t - event.from, event.to - event.from, state, y, cityFloor);
    else {
      carMatrix.makeTranslation(0, y, 0);
      facing = VIEWS[shot.name](y, t - shot.t, shot.side);
      // A camera inside a floor never rides through the slabs. While the car glides it goes outside, and the floors pass behind the two;
      // otherwise it stands in the floor the car arrives at on this bar, and the car comes up into the picture
      const isInside = eye.z < ROOM.front;
      if (isInside && choruses.some(({from, to}) => t >= from - 0.1 && t < to)) {
        eye.z = -eye.z + 0.6;
        look.z = -look.z;
        facing = shot.name === "profile" ? facing : facing - Math.PI;
      } else if (isInside) {
        const bar = barList.findLast((start) => start <= t - step * 0.28) ?? 0;           // the cut comes when the car is nearly there
        const dock = Math.round(readFloor(bar + step * 1.6)) * FLOOR_HIGH - y;
        eye.y += dock;
        look.y += dock * 0.5;
      }
      if (isRoofed && t > passesRoof + 0.5 && eye.y < roofFloor * FLOOR_HIGH + 1.5) eye.y = roofFloor * FLOOR_HIGH + 1.5;
      if (isRoofed && eye.z < 2.5) { eye.z = Math.abs(eye.z) + 1; look.z = 0; facing = 0; }
      if (isRoofed && ["portrait", "profile"].includes(shot.name)) camera.fov *= 0.74;       // close on the slow dance
      showGuests(t, y, shot, state);
      if (bridge) shards.show(t - passesRoof, spot.set(0, roofFloor * FLOOR_HIGH + 0.5, 1));
    }
    car.group.matrixAutoUpdate = false;
    car.group.matrix.copy(carMatrix);
    car.group.matrixWorldNeedsUpdate = true;
    car.group.updateMatrixWorld(true);

    const isCalm = bridge && t >= bridge.from && t < bridge.to;
    const shutting = smooth(ending + 3.3, ending + 5, t);
    const gate = Math.min(smooth(0.6, 2.8, t), 1 - shutting) * (event || isCalm ? 1 : 0.9 + 0.1 * (1 - state.pulse));
    const homing = smooth(ending + 4.2, ending + 7.4, t);
    const arrowFloor = mix(floorPlace % 11, 0, homing) + (homing > 0 && homing < 1 ? Math.sin(homing * 28) * (1 - homing) * 0.8 : 0);
    showDancers(t, state.beat, facing);
    car.show(t, {floorPlace: arrowFloor, gate, beat: state.pulse, eye, readBand: state.readBand, hasCat: !event && shot.guest === "cat", ballTurn: t * 0.5 + state.beat * 0.12});
    lone.visible = t > ending + 4;
    lone.position.set(Math.cos(t * 0.9) * 0.9, 0.02, Math.sin(t * 0.9) * 0.6);
    lone.material.opacity = smooth(ending + 4, ending + 6, t);

    camera.up.copy(up);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov *= 1 - state.pulse * (event ? 0.03 : 0.012);
    sky.position.copy(eye);

    // 3. The light round the car, and the spots of the ball
    const carPlace = spot.setFromMatrixPosition(carMatrix);
    key.target.position.copy(carPlace).y += 1;
    key.position.copy(carPlace).add(new THREE.Vector3(shot.side * -6, 9, eye.z < -1.5 ? -5 : 8));
    rim.target.position.copy(carPlace);
    rim.position.copy(carPlace).add(new THREE.Vector3(shot.side * 7, 4, eye.z < -1.5 ? 8 : -3));
    lamp.position.set(0, 2.3, 0.3).applyMatrix4(carMatrix);
    lamp.intensity = (5 + state.pulse * 5) * (1 - shutting * 0.7);
    fill.position.set(shot.side * -2.4, 1.6, eye.z < -1.5 ? -2.8 : 2.8).applyMatrix4(carMatrix);
    hemisphere.intensity = (event ? 1.1 : 0.75) * (1 - shutting * 0.45);
    key.intensity = 1.7 * (1 - shutting * 0.55);
    if (giant.visible) {
      spotLight.ballPlace.value.copy(giantPlace);
      spotLight.ballReach.value = 210;
      spotLight.ballPower.value = 0.85 + state.pulse * 0.5;
    } else {
      car.ball.getWorldPosition(spotLight.ballPlace.value);
      spotLight.ballReach.value = 8;
      spotLight.ballPower.value = (0.6 + state.pulse * 0.6) * (isCalm ? 0.5 : 1);
    }
    spotLight.ballTurn.value = t * 0.35 + state.beat * 0.05;
    stage.render(t, state.pulse * (event ? 0.22 : 0.06));
  }};
}
