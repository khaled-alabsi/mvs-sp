// "No Way Back": a black steam locomotive throws down its own rails and the way behind it falls off. The train stays at the middle of
// the world and the world runs past it, so every second can be drawn on its own.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildCab, HOME} from "../kit/locomotive-cab.js";
import {buildEngine, DRIVER_RADIUS} from "../kit/locomotive-engine.js";
import {buildCliff, buildHall, buildMountain} from "../kit/locomotive-events.js";
import {buildBursts, buildFlames, buildGuests, buildRain, buildSmoke} from "../kit/locomotive-fx.js";
import {EDGE_Z, LANDS, buildBridge, buildGround, buildPoles, buildScenery, buildSea, buildSky, buildTrack} from "../kit/locomotive-world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const STEP = 1 / 120;
const EVENT_MOST_S = 12.5;
const EVENT_LEAST_S = 9;
// The leap: seconds into the event when the wheels leave the rails and when they strike the far side
const LEAP_FROM = 2.6;
const LEAP_TO = 8.6;
// The mountain: when the engine strikes the wall and when it bursts out again
const STRIKE = 3.2;
const OUT = 9;
const HALL = {kind: 0, top: 0x1a0c3a, low: 0x3a1e6a, glow: 0x70e8e0, sunWay: [0.3, 0.6, 0.5], sun: 0x90f0e8, sunPower: 2.4, sky: 0x9070e0, floor: 0x301848, fill: 1.5, fog: 0x241250,
              thick: 0.0048, clouds: 0, stars: 0.5, rim: 0x60ffe8};
const LEAP = {kind: 0, top: 0x070e30, low: 0x3a5c9a, glow: 0xdfe8ff, sunWay: [0.6, 0.4, 0.45], sun: 0xd8e6ff, sunPower: 4.2, sky: 0x8aa8e8, floor: 0x2a3050, fill: 2.0, fog: 0x223866,
              thick: 0.0016, clouds: 0.25, stars: 1, rim: 0x90c0ff};

export function buildLocomotive({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 46, glow: 0.55, glowRadius: 0.5, glowFrom: 0.85, tallWider: 1.3, contrast: 0.12});
  const {scene, camera} = stage;
  camera.far = 1600;

  // 1. The beat, and from it how far the train has driven at every moment
  const pulse = song.buildPulse();
  const beatAt = (t) => {
    let low = 0;
    let high = pulse.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (pulse[middle].t <= t) low = middle;
      else high = middle - 1;
    }
    const next = pulse[low + 1]?.t ?? pulse[low].t + 60 / song.tempo;
    const share = clamp((t - pulse[low].t) / Math.max(0.05, next - pulse[low].t));
    return low + share + Math.sin(share * Math.PI * 2) * 0.09;          // each push of a piston lands on its beat
  };
  const snap = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const beatPulse = (t) => {
    const last = pulse.findLast((beat) => beat.t <= t);
    return last ? last.s * Math.exp(-(t - last.t) * 8) : 0;
  };

  // 2. The parts of the song: the loud spans hold the events, the calm one the cab, what follows the last span is the beach
  const spanList = song.findExtremeSpans(0.9).filter((span) => span.to - span.from >= EVENT_LEAST_S);
  console.log(`loudest spans cover ${spanList.reduce((sum, span) => sum + span.to - span.from, 0).toFixed(1)} s`);
  const most = Math.max(...song.parts.map((part) => part.level));
  const middleList = song.parts.filter((part) => part.t > song.seconds * 0.3 && part.t < song.seconds * 0.85);
  const quietest = middleList.reduce((best, part) => (part.level < best.level ? part : best), middleList[0]);
  const calmEnd = song.parts.find((part) => part.t > quietest.t && part.level >= most * 0.55)?.t ?? quietest.t + 13;
  const calm = {from: snap(quietest.t), to: snap(calmEnd)};
  const beachFrom = snap(spanList.at(-1)?.to ?? song.seconds * 0.9);
  const jumpList = [0, 1, 2, 3].map((number) => snap(calm.from + (calm.to - calm.from) * (0.34 + number * 0.165)));
  const fireTo = snap(calm.from + (calm.to - calm.from) * 0.26);

  const kindList = ["bridge", "mountain", "leap"];
  for (let place = kindList.length - 1; place > 0; place -= 1) {
    const other = Math.floor(random() * (place + 1));
    [kindList[place], kindList[other]] = [kindList[other], kindList[place]];
  }
  const eventList = [...spanList].sort((one, two) => two.to - two.from - (one.to - one.from)).slice(0, 3).sort((one, two) => one.from - two.from).map((span, number) => {
    const from = snap(span.from + clamp((span.to - span.from - EVENT_MOST_S) * 0.5, 0, 9));
    return {kind: kindList[number], from, to: snap(Math.min(span.to, from + EVENT_MOST_S))};
  });
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);

  // The lands in the order of the song
  const [first, second] = spanList;
  const landList = [[0, "plain"], [first?.from ?? 35, "cloud"], [first?.to ?? 54, "canyon"], [second?.from ?? 78, "ice"],
                    [second ? (second.from + second.to) / 2 : 93, "forest"], [calm.to, "glass"], [beachFrom, "beach"]].map(([from, name]) => ({from: from && snap(from), name}));
  const landAt = (t) => landList.findLast((land) => land.from <= t).name;

  // 3. The speed: it gathers at the start, leaps at each of the four words, and dies on the beach
  const stopAt = Math.min(song.seconds - 4, beachFrom + (song.seconds - beachFrom) * 0.72);
  const gear = (t) => {
    let value = mix(0.45, 1, smooth(0, song.parts[2]?.t ?? 14, t));
    if (t >= calm.from && t < calm.to) value = 0.55 + jumpList.filter((jump) => t >= jump).length * 0.55;
    if (t >= calm.to) value = 1 + 1.2 * (1 - smooth(calm.to, calm.to + 4, t));
    const event = eventAt(t);
    if (event?.kind === "leap") value = 1 - 0.55 * smooth(LEAP_FROM - 0.6, LEAP_FROM + 0.4, t - event.from) * (1 - smooth(LEAP_TO - 0.5, LEAP_TO, t - event.from));
    if (t >= beachFrom) value = mix(1.1, 0, smooth(beachFrom + 3, stopAt, t));
    return value;
  };
  const wayList = [0];
  for (let t = STEP; t < song.seconds + 1; t += STEP) wayList.push(wayList.at(-1) + DRIVER_RADIUS * Math.PI / 2 * Math.max(0, beatAt(t) - beatAt(t - STEP)) * gear(t));
  const wayAt = (t) => {
    const place = clamp(t / STEP, 0, wayList.length - 2);
    return mix(wayList[Math.floor(place)], wayList[Math.floor(place) + 1], place - Math.floor(place));
  };
  const speedAt = (t) => (wayAt(t + 0.05) - wayAt(t - 0.05)) / 0.1;

  // 4. The world
  const sky = buildSky();
  const ground = buildGround();
  const scenery = buildScenery(random);
  const poles = buildPoles(random);
  const engine = buildEngine(random);
  const track = buildTrack(random, engine.look);
  const bridge = buildBridge(random);
  const sea = buildSea();
  const mountain = buildMountain(random);
  const hall = buildHall(random);
  const cliffBehind = buildCliff(random, -1);
  const cliffAhead = buildCliff(random, 1);
  const smoke = buildSmoke();
  const flames = buildFlames(engine.mouthList);
  const bursts = buildBursts();
  const rain = buildRain(random);
  const guests = buildGuests(random);
  const cab = buildCab(random, engine.look);
  // The train and its own rails move as one piece when an event throws them about
  const rig = new THREE.Group();
  const train = new THREE.Group();
  train.add(engine.group, flames.group, guests.group);
  rig.add(train, track.group);
  scene.add(sky, ground, scenery.group, poles.group, rig, bridge.group, sea, mountain.group, hall.group, cliffBehind, cliffAhead, smoke.mesh, bursts.mesh, rain, cab.group);
  scene.fog = new THREE.FogExp2(0x000000, 0.003);

  // 5. The light: the land's sun or moon with shadows, the answer from behind, the sky's fill, the fire and the great lamp
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -50, right: 50, top: 50, bottom: -50, near: 10, far: 260});
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  sun.target.position.set(0, 4, -8);
  const answer = new THREE.DirectionalLight(0xffffff, 1);
  const fill = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
  const fireList = [-1, 1].map((side) => {
    const light = new THREE.PointLight(0xff6a1c, 50, 30, 1.6);
    light.position.set(side * 6, 2.2, 8);
    train.add(light);
    return light;
  });
  const lamp = new THREE.SpotLight(0xffd8a0, 900, 130, 0.42, 0.7, 1.4);
  lamp.position.set(0, 12.9, 17.6);
  lamp.target.position.set(0, 0, 62);
  const beamShine = {value: 0.1};
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 9, 46, 32, 1, true).translate(0, -23, 0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {much: beamShine}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying float vAlong, vFace; void main() { vAlong = position.z / 46.0; vec4 seen = modelViewMatrix * vec4(position, 1.0); vFace = abs(dot(normalize(normalMatrix * normal), normalize(-seen.xyz))); gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform float much; varying float vAlong, vFace; void main() { gl_FragColor = vec4(vec3(1.0, 0.82, 0.55) * much * pow(1.0 - vAlong, 1.6) * vFace * vFace, 1.0); }",
  }));
  beam.position.copy(lamp.position);
  beam.rotation.x = 0.2;
  beam.renderOrder = 7;
  train.add(lamp, lamp.target, beam);
  scene.add(sun, sun.target, answer, fill);

  // Each land's sky mirrored in the metal
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envOf = (land) => {
    const little = new THREE.Scene();
    const dome = buildSky(50);
    dome.show(land, 0, 0);
    little.add(dome);
    for (const [colour, strength, x, y, z, size] of [[land.sun, 5, ...land.sunWay.map((value) => value * 30), 9], [0xff6a1c, 2, 18, -12, 10, 8], [land.sky, 2, -30, 12, 8, 16], [land.floor, 1, 0, -26, 0, 34]]) {
      const card = new THREE.Mesh(new THREE.CircleGeometry(size, 24), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide}));
      card.position.set(x, y, z);
      card.lookAt(0, 0, 0);
      little.add(card);
    }
    return pmrem.fromScene(little, 0.02).texture;
  };
  const places = {...LANDS, hall: HALL, leap: LEAP};
  const envDict = Object.fromEntries(Object.entries(places).map(([name, land]) => [name, envOf(land)]));

  // 6. The shots: each a view held for some beats. In the events the views are set for what happens
  const DECK = ["low", "beside", "front", "rods", "quarter", "tail", "heroLow", "chimney", "wide", "plate"];
  const shotList = [];
  const addShot = (from, to, view, guest = "") => { if (to - from > 0.3) shotList.push({from, to, view, guest, far: ["high", "wide", "tail", "hang"].includes(view)}); };
  const EVENT_VIEWS = {
    bridge: [[0, "tail"], [2.1, "hang"], [4.6, "fallSide"], [6.6, "climbSide"], [8.6, "climbLow"], [10.6, "climbHigh"]],
    mountain: [[0, "wallFront"], [1.7, "drill"], [STRIKE - 0.3, "strike"], [4.6, "hallWide"], [6.8, "hallLow"], [OUT - 0.4, "burstOut"], [10.8, "beside"]],
    leap: [[0, "edge"], [LEAP_FROM - 0.4, "leapSide"], [4.6, "leapUnder"], [6.2, "leapFront"], [LEAP_TO - 0.5, "land"], [10.4, "heroLow"]],
  };
  let deck = [];
  let lastView = "";
  const draw_ = () => {
    if (!deck.length) deck = [...DECK].map((view) => [random(), view]).sort((one, two) => one[0] - two[0]).map((pair) => pair[1]);
    const place = deck.findIndex((view) => view !== lastView);
    return deck.splice(Math.max(0, place), 1)[0];
  };
  const borderList = [0, calm.from, calm.to, beachFrom, ...eventList.flatMap((event) => [event.from, event.to]), ...landList.map((land) => land.from), song.seconds]
    .sort((one, two) => one - two).filter((value, place, list) => !place || value - list[place - 1] > 0.4);
  for (let place = 0; place + 1 < borderList.length; place += 1) {
    const [from, to] = [borderList[place], borderList[place + 1]];
    const event = eventAt((from + to) / 2);
    if (event) {
      const views = EVENT_VIEWS[event.kind];
      views.forEach(([at, view], number) => addShot(snap(event.from + at), number + 1 < views.length ? Math.min(to, snap(event.from + views[number + 1][0])) : to, view));
    } else if (from >= calm.from - 0.1 && to <= calm.to + 0.1) {
      const borders = [from, fireTo, ...jumpList, to];
      ["fire", "cabWide", "dial", "leverShot", "mapShot", "cabAll"].forEach((view, number) => addShot(borders[number], borders[number + 1], view));
    } else if (from >= beachFrom - 0.1) {
      const borders = [from, snap(from + 4.5), snap(from + 8.5), snap(stopAt - 0.5), to];
      ["beside", "high", "front", "beachEnd"].forEach((view, number) => addShot(borders[number], borders[number + 1], view));
    } else {
      const beats = pulse.filter((beat) => beat.t >= from && beat.t < to).map((beat) => beat.t);
      const count = Math.max(1, Math.round((to - from) / 4.4));
      const borders = [from, ...Array.from({length: count - 1}, (_, number) => beats[Math.round(beats.length * (number + 1) / count)] ?? from), to];
      for (let number = 0; number < count; number += 1) {
        const view = from === 0 && number === 0 ? "start" : number === 2 && count > 4 ? "high" : draw_();
        lastView = view;
        const land = landAt(borders[number] + 0.1);
        const fitting = {front: "raven", heroLow: "raven", chimney: "raven", beside: "map", quarter: "map"}[view] ?? "";
        addShot(borders[number], borders[number + 1], view, random() < 0.3 + song.read(song.intensity, borders[number]) * 0.35 ? fitting : "");
      }
    }
  }

  // Each view: where the lens stands, where it looks, how wide it sees. A tall picture stands more to the front, where the engine is narrow
  const tall = stage.isTall;
  const VIEWS = {
    start: (a) => [[tall ? 9 : 16, 2.2 + a * 0.5, 46 - a * 1.6], [0, 7.5, 6], 46],
    low: (a) => [[1.0, 0.9, 41 - a * 1.7], [0, 7.4, 10], tall ? 50 : 54],
    front: (a) => [[tall ? 6 : 11, 6.5, 44 - a * 1.1], [0, 6.6, 12], 44],
    beside: (a) => [tall ? [30, 9, 36 - a] : [38 - a * 0.6, 7.5, 9 + a * 0.8], [0, 7.2, tall ? 2 : -1], 40],    rods: (a) => [[15.5 - a * 0.35, 3.6, tall ? 20 - a : 11 - a * 1.3], [2.4, 4.2, tall ? 6 : 3], 42],
    quarter: (a) => [[tall ? 17 : 27 - a, 13 - a * 0.4, tall ? 44 : 37], [0, 7, 2], 42],
    tail: (a) => [[tall ? 15 : 30, 17 - a * 0.4, -74 + a * 1.4], [0, 2, -28], 46],
    heroLow: (a) => [[9 + a * 0.3, 1.2, 28 - a * 0.6], [0, 9, 9], 58],
    chimney: (a) => [[7 - a * 0.4, 19.5, -9 + a * 0.6], [0, 11.5, 12], 56],
    wide: (a) => [[tall ? 34 : 55, 17 + a, tall ? 62 : 36 - a * 2], [0, 7, -8], 40],
    high: (a) => [[52 - a * 2, 78 + a * 3, -46], [0, 0, -8], 46],
    plate: (a) => [[12 - a * 0.2, 9.4, 9.5 - a * 0.8], [3, 8.0, 3.9], 46],
    under: (a) => [[tall ? 24 : 34, -15 + a, 26 - a * 2], [0, 1, -20], 58],
    fallSide: (a) => [[tall ? 46 : 58, 4, -18 - a], [0, 0, -16], 50],
    climbSide: (a) => [[tall ? 66 : 62, 10 + a * 2, 14], [0, 13, -4], 48],
    climbLow: (a) => [[13 - a, -3, 40], [0, 16, 2], 62],
    climbHigh: (a) => [[tall ? 22 : 30, 44 - a, -26], [0, 9, 8], 50],
    wallFront: (a) => [[tall ? 14 : 26, 8, -30 + a * 2], [0, 9, 26], 52],
    drill: (a) => [[tall ? 16 : 23, 12 - a, -3 + a * 2], [0, 6, 30], 54],
    hang: (a) => [[tall ? 24 : 30, 6 - a, -66 + a], [0, -7, -38], 52],
    strike: (a) => [[tall ? 22 : 34, 10 + a, -26 + a * 3], [0, 8, 20], 54],
    hallWide: (a) => [[tall ? 22 : 36, 13 - a, 44], [-3, 17, -8], 66],
    hallLow: (a) => [[11, 2, 36 - a * 3], [0, 13, 4], 66],
    burstOut: (a) => [[tall ? 20 : 30, 7 + a, 48], [0, 9, 8], 50],
    edge: (a) => [[tall ? 26 : 40, 9, 44 - a * 3], [0, 3, 14], 52],
    leapSide: (a) => [[tall ? 76 : 68, 24 - a * 2, 14], [0, -3, 0], 52],
    leapUnder: (a) => [[17, -16, 34 - a * 3], [0, 15, -2], 64],
    leapFront: (a) => [[tall ? 16 : 25, 26, 52 - a * 2], [0, 14, -4], 50],
    land: (a) => [[tall ? 30 : 46, 12, 34 + a], [0, 5, 0], 52],
    beachEnd: (a) => [[tall ? 34 : 48, 19 + a * 1.6, 36 + a * 2], [0, 2, 2], 46],
    cabAll: (a) => [[0, 5.4, 8 - a * 0.5], [0, 4, -4], 62],
    cabWide: (a) => [[-3.4 + a * 0.4, 6, 6.4], [0.4, 3.8, -4], 58],
    dial: (a) => [[0.9, 6.2, (tall ? 3.6 : 0.9) - a * 0.25], [0, 5.6, -3.6], 44],
    leverShot: (a) => [[0.2, 5.4, 2.2 - a * 0.2], [2.6, 3.4, -3], 50],
    mapShot: (a) => [[-2.4, 3.8 - a * 0.2, 3.6], [-0.2, 0.3, -0.6], 46],
    fire: (a) => [[Math.sin(a * 0.5) * 1.5, -1.6, 9 - a * 2.4], [0, -3.4, -5], 66],
  };
  const INSIDE = new Set(["cabAll", "cabWide", "dial", "leverShot", "mapShot", "fire"]);

  const eye = V();
  const look = V();
  const burstList = [];
  // The nails struck on the snare, the sparks of the hammers
  for (const hit of song.pickHits(song.snares, 0.4, 0.3)) if (hit.t < stopAt) for (const side of [-1, 1]) burstList.push({t: hit.t, spot: [side * 2.6, 0.2, 21.4], count: 8, speed: 9, life: 0.45, size: 0.6, drag: speedAt(hit.t)});
  for (const event of eventList) {
    if (event.kind === "bridge") for (let number = 0; number < 4; number += 1) burstList.push({t: event.from + 3.6 + number * 1.25, spot: [number % 2 ? 9 : -9, -38, -50 - number * 3], count: 340, speed: 62, life: 1.9, size: 3.6});
    if (event.kind === "mountain") for (const [at, spot] of [[STRIKE, [0, 8, 24]], [OUT, [0, 8, 26]]]) burstList.push({t: event.from + at, spot, count: 150, speed: 55, life: 1.4, size: 1.3});
    if (event.kind === "leap") burstList.push({t: event.from + LEAP_TO, spot: [0, 0.5, 6], count: 260, speed: 55, life: 1.6, size: 2});
  }
  burstList.sort((one, two) => one.t - two.t);

  // How the train stands in an event. It returns the height of the rails along z when they bend, or null
  function poseRig(t, event) {
    train.position.set(0, 0, 0);
    train.rotation.set(0, 0, 0);
    engine.tender.position.set(0, 0, -19.4);
    engine.tender.rotation.set(0, 0, 0);
    for (const car of engine.carList) { car.position.set(0, 0, car.userData.home); car.rotation.set(0, 0, 0); car.visible = true; }
    track.group.visible = true;
    if (!event) return null;
    const age = t - event.from;
    if (event.kind === "bridge") {
      // The line sags joint by joint, the last wagon's first and the engine's last, so the train peels down behind a climbing engine
      const settle = 1 - smooth(event.to - event.from - 0.7, event.to - event.from, age);
      const sag = (from, most) => smooth(from, from + 1.2, age) * most * settle;
      const lean = sag(5.8, 0.55);
      train.position.y = lean / 0.55 * 3;
      train.rotation.x = -lean;
      train.updateMatrix();
      const inverse = train.matrix.clone().invert();
      const jointList = [V(0, 0, 22).applyMatrix4(train.matrix), V(0, 0, -14).applyMatrix4(train.matrix)];
      const wagonList = [[engine.tender, -19.4, -14, -24.4, sag(4.9, 0.72), 99], [engine.carList[0], -29.4, -24.4, -34.6, sag(3.8, 0.72), 6.3],
                         [engine.carList[1], -39.8, -34.6, -45, sag(2.7, 0.74), 4.7], [engine.carList[2], -50.2, -45, -55.4, sag(1.6, 0.75), 3.4]];
      wagonList.forEach(([wagon, home, ahead, behind, pitch, thrown], order) => {
        const joint = jointList.at(-1);
        const back = V(0, -Math.sin(pitch), -Math.cos(pitch));
        jointList.push(joint.clone().addScaledVector(back, ahead - behind));
        wagon.position.copy(joint).addScaledVector(back, ahead - home).applyMatrix4(inverse);
        wagon.rotation.set(lean - pitch, 0, 0);
        const fall = Math.max(0, age - thrown) * settle;
        if (!fall) return;
        const side = order % 2 ? 1 : -1;
        wagon.position.x += side * fall * 6;
        wagon.position.y -= 13 * fall * fall;
        wagon.position.z -= fall * 7;
        wagon.rotation.set(lean - pitch - fall * 1.5, side * fall * 0.8, side * fall * 1.5);
        wagon.visible = fall < 1.9;
      });
      // The rails: straight ahead of the engine, then from joint to joint, then on along the last one
      const ahead = jointList[0].clone().add(V(0, Math.sin(lean), Math.cos(lean)).multiplyScalar(80));
      const behind = jointList.at(-1).clone().multiplyScalar(2).sub(jointList.at(-2)).add(V(0, 0, -60));
      behind.y = jointList.at(-1).y - 60 * Math.tan(sag(1.6, 0.75));
      const line = [behind, ...[...jointList].reverse(), ahead];
      return (z) => {
        let next = 1;
        while (next < line.length - 1 && line[next].z < z) next += 1;
        const [one, two] = [line[next - 1], line[next]];
        return one.y + (two.y - one.y) * (z - one.z) / Math.max(0.01, two.z - one.z);
      };
    }
    if (event.kind === "leap") {
      const share = clamp((age - LEAP_FROM) / (LEAP_TO - LEAP_FROM));
      const up = Math.sin(share * Math.PI) * 15;
      const roll = smooth(0.14, 0.9, share) * Math.PI * 2;
      const pitch = -Math.cos(share * Math.PI) * Math.sin(share * Math.PI) * 0.34;
      // The roll turns round the boiler's own line
      train.position.set(Math.sin(roll) * 7, up + 7 - Math.cos(roll) * 7, 0);
      train.rotation.set(pitch, 0, roll);
      track.group.visible = age < LEAP_FROM + 0.6 || age >= LEAP_TO;
    }
    return null;
  }

  // The air of one moment: which land or set piece, its light and its sky
  function dress(name, t, beat, state) {
    const land = places[name];
    sun.color.set(land.sun);
    sun.intensity = land.sunPower;
    sun.position.set(...land.sunWay).normalize().multiplyScalar(110).add(sun.target.position);
    answer.color.set(land.rim);
    answer.intensity = 1.5;
    answer.position.set(-land.sunWay[0] * 40 - 14, 16, -land.sunWay[2] * 40 - 20);
    fill.color.set(land.sky);
    fill.groundColor.set(land.floor);
    fill.intensity = land.fill;
    engine.rim.value.set(land.rim);
    scene.environment = envDict[name];
    scene.environmentIntensity = 0.85;
    scene.fog.color.set(land.fog);
    scene.fog.density = land.thick;
    const flash = name === "plain" ? Math.max(song.at(t).drop, ...[3, 7.5, 12].map((offset) => {
      const age = (t + offset) % 13.7;
      return age < 0.5 ? Math.exp(-age * 9) * (1 + Math.sin(age * 60) * 0.5) : 0;
    })) : 0;
    sky.show(land, flash, t * 0.006 + (state.way % 3000) * 0.00004);
    sun.intensity += flash * 3;
    return land;
  }

  function place(t, shot) {
    const age = t - shot.from;
    const [from, to, fov] = VIEWS[shot.view](age);
    eye.set(...from);
    look.set(...to);
    camera.fov = fov;
    if (INSIDE.has(shot.view)) {
      eye.add(HOME);
      look.add(HOME);
    } else if (shot.view === "plate") {
      eye.applyMatrix4(train.matrix);
      look.applyMatrix4(train.matrix);
    }
  }

  const fitting = (t) => shotList.findLast((shot) => shot.from <= t) ?? shotList[0];

  function draw(t, now, isDry = false) {
    const shot = fitting(t);
    const event = eventAt(t);
    const age = event ? t - event.from : 0;
    const way = wayAt(t);
    const speed = speedAt(t);
    const beat = beatPulse(t);
    const at = now ?? song.at(t);
    const isInside = INSIDE.has(shot.view);
    const turn = way / DRIVER_RADIUS;
    let landName = landAt(t);

    // 1. What an event changes of the world
    const inHall = event?.kind === "mountain" && age >= STRIKE + 1.4 && age < OUT;
    if (inHall) landName = "hall";
    if (event?.kind === "mountain" && !inHall) landName = "canyon";
    if (event?.kind === "leap") landName = age < LEAP_TO ? "leap" : "canyon";
    if (event?.kind === "bridge") landName = "cloud";
    const isCloud = landName === "cloud";
    const isBeach = landName === "beach";
    const isFlying = event?.kind === "leap" && age < LEAP_TO;

    const bend = poseRig(t, event);
    rig.updateMatrixWorld(true);
    train.updateMatrix();
    place(t, shot);

    // 2. The camera shakes with each kick, harder at a blow
    let shake = at.kick * 0.09 + (speed > 18 ? 0.08 : 0);
    if (event?.kind === "mountain") shake += Math.max(0, 1 - Math.abs(age - STRIKE - 0.2)) * 0.9 + Math.max(0, 1 - Math.abs(age - OUT)) * 0.7;
    if (event?.kind === "leap" && age >= LEAP_TO) shake += Math.exp(-(age - LEAP_TO) * 2.5) * 1.5;
    if (isInside) shake *= 0.3;
    const far = eye.distanceTo(look) / 40;
    camera.position.copy(eye);
    camera.position.x += Math.sin(t * 47) * shake * far;
    camera.position.y += Math.sin(t * 61 + 1) * shake * far;
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.updateMatrixWorld(true);

    const land = dress(landName, t, beat, {way});

    // 3. The land
    const outside = !isInside;
    sky.visible = outside;
    sky.position.copy(camera.position);
    cab.group.visible = isInside;
    for (const part of [rig, smoke.mesh, bursts.mesh]) part.visible = outside;
    ground.visible = outside && !isCloud && !inHall && !isFlying && !(event?.kind === "leap");
    if (event?.kind === "leap" && age >= LEAP_TO) ground.visible = true;
    scenery.group.visible = ground.visible && event?.kind !== "bridge";
    // In a near view from the side nothing tall stands between the lens and the engine
    const clear = !shot.far && !isInside && Math.abs(camera.position.x) > 11 ? {side: Math.sign(camera.position.x), from: -24, to: Math.max(48, camera.position.z + 12)} : null;
    if (scenery.group.visible) scenery.show(landName, way, {seaFront: isBeach ? shore(t) : 1e4, clear});
    // High and far off, the dim lands need the train's own light on the ground, and more of the sky's
    const isDim = landName === "plain" || landName === "glass";
    const pool = isDim ? (shot.far ? 2.8 : 0.4) : landName === "ice" || landName === "forest" ? 0.35 : 0;
    if (isDim && shot.far) {                    // and a flash of far lightning on every heavy beat
      fill.intensity *= 3.2;
      sun.intensity = sun.intensity * 2.2 + at.kick * 1.8;
      answer.intensity = 3.5;
      scene.fog.density *= 0.6;
    }
    const rise = event?.kind === "leap" && age >= LEAP_TO ? Math.max(0, 6 - (age - LEAP_TO) * 1.6) : 0;
    if (ground.visible) ground.show(land, way, {seaFront: isBeach ? shore(t) : 1e4, rise, riseWide: (age - LEAP_TO) * 34 + 10, edge: isBeach ? mix(EDGE_Z, -59, smooth(beachFrom, stopAt, t)) : EDGE_Z, pool: pool * (0.85 + beat * 0.3), now: t});
    poles.group.visible = outside && !inHall && !isFlying && !(event?.kind === "mountain") && !(isBeach && t > stopAt - 2);
    if (poles.group.visible) poles.show(way, t, song, {across: isCloud ? 6.2 : 13.5, edge: EDGE_Z, lens: camera.position, clear, lift: bend});
    bridge.group.visible = outside && isCloud;
    if (bridge.group.visible) {
      // In the event the arches fold faster than the train drives: the fall runs forward from behind
      const front = event?.kind === "bridge" ? mix(-66, 6, smooth(0.3, 6.4, age)) + Math.max(0, age - 6.4) * 4 : null;
      bridge.show(way, {speed: Math.max(speed, 8), broken: front === null ? null : (z) => Math.max(0, front - z) / 26});
    }
    sea.visible = outside && (isCloud || isBeach || event?.kind === "leap");
    if (isCloud) sea.show(-52, way, t, {lit: land.high, shade: 0x55708e, fog: land.fog, sunWay: land.sunWay});
    else if (isBeach) sea.show(-3.4, way, t, {lit: 0xffd9a8, shade: 0x1d4a6a, fog: land.fog, sunWay: land.sunWay, water: 1});
    else if (event?.kind === "leap" && age < LEAP_TO + 1.5) sea.show(-95, way, t, {lit: 0x9ac0ff, shade: 0x061838, fog: land.fog, sunWay: land.sunWay, water: 1});
    else sea.visible = false;

    // 4. The set pieces
    mountain.group.visible = outside && event?.kind === "mountain";
    hall.group.visible = outside && inHall;
    if (inHall) hall.show(way * 2.2, beat);
    if (mountain.group.visible) {
      if (age < STRIKE + 1.4) mountain.show(age < STRIKE ? 22 + (STRIKE - age) * 46 : 22 - (age - STRIKE) * 13, age - STRIKE);
      else if (age < OUT - 2) mountain.group.visible = false;
      else if (age < OUT) mountain.show(24 + (OUT - age) * 46, -1);
      else mountain.show(24 - (age - OUT) * 30, age - OUT);
      track.group.visible = true;
    }
    cliffBehind.visible = cliffAhead.visible = outside && event?.kind === "leap" && age < LEAP_TO;
    if (cliffBehind.visible) {
      cliffBehind.position.z = 22 - Math.max(0, age - LEAP_FROM) * 17 + Math.max(0, LEAP_FROM - age) * 16;
      cliffAhead.position.z = -40 + (LEAP_TO - age) * 30;
    }
    rain.show(t, way, outside && landName === "plain" ? 1 : 0);

    // 5. The engine and what it throws
    const flower = event?.kind === "mountain" ? smooth(1.2, 2.4, age) * (1 - smooth(OUT + 0.6, OUT + 1.8, age)) : 0;
    engine.update(t, turn + (isFlying ? Math.max(0, age - LEAP_FROM) * 9 : 0), flower, t * 9);
    const edge = event?.kind === "leap" && age < LEAP_TO ? (age < LEAP_FROM + 0.6 ? cliffBehind.position.z - 130 : -400) : isBeach ? mix(EDGE_Z, -59, smooth(beachFrom, stopAt, t)) : event?.kind === "bridge" ? mix(-63, -56, smooth(0, 5, age)) : EDGE_Z;
    const isClimbing = event?.kind === "bridge" && age > 5.4;
    const front = event?.kind === "leap" && age < LEAP_TO ? Math.min(22, cliffBehind.position.z) : isClimbing ? 52 : 22;
    const lay = !(isBeach && speed < 4) && !(event?.kind === "leap" && age < LEAP_TO) && !isClimbing;
    track.show(way, speed, at.snare, {lay, edge, front: lay ? 22 : front, lift: bend});
    flames.show(t, song);
    const isClose = shot.view === "plate" || shot.view === "rods";
    for (const light of fireList) light.intensity = isClose ? 5 + beat * 12 : 14 + beat * 45;
    lamp.intensity = landName === "beach" || landName === "canyon" ? 100 : landName === "hall" ? 30 : landName === "glass" ? 350 : 900;
    stage.bloom.strength = landName === "hall" ? 0.3 : 0.55;
    beamShine.value = {plain: 0.34, cloud: 0.07, canyon: 0, ice: 0.22, forest: 0.14, glass: 0.16, beach: 0, hall: 0.03, leap: 0.2}[landName] * (0.85 + beat * 0.3);

    // 6. The guests, one a view
    guests.show(outside ? shot.guest : "", t, t - shot.from, shot.to - shot.from, way, beat);

    // 7. Smoke, steam, sparks
    const extra = [];
    if (isBeach && t > stopAt - 1.5) {
      for (let number = 0; number < 60; number += 1) {
        const gone = (t - stopAt + 1.5) - (number % 30) * 0.05;
        const side = number < 30 ? -1 : 1;
        if (gone > 0 && gone < 4) extra.push({x: side * (4.5 + gone * (2.5 + (number % 5))), y: 2.5 + gone * (0.5 + (number % 3) * 0.6), z: 12 - (number % 30) * 0.3, size: 0.8 + gone * 1.5, seed: number / 60, age: gone, thick: 0.6 * (1 - gone / 4), white: 1});
      }
    }
    if (event?.kind === "leap" && age > LEAP_TO) {
      for (let number = 0; number < 70; number += 1) {
        const gone = age - LEAP_TO;
        const around = number * 2.4;
        const reach = 9 + gone * (14 + (number % 7) * 2);
        extra.push({x: Math.cos(around) * reach * 0.6, y: 0.5 + gone * (1 + number % 4), z: Math.sin(around) * reach, size: 2 + gone * 3, seed: number / 70, age: gone, thick: 0.75 * clamp(1 - gone / 2.8), white: 0.4});
      }
    }
    // Dust the wheels throw up on dry ground
    if ((landName === "canyon" || landName === "beach") && !isFlying && speed > 3) {
      for (let number = 0; number < 90; number += 1) {
        const side = number % 2 ? 1 : -1;
        const gone = ((t * 1.3 + number * 0.137) % 1) * 1.6;
        const wheel = 15 - (number % 15) * 4.6;
        extra.push({x: side * (4.6 + gone * (2.6 + (number % 4))), y: 0.3 + gone * (1 + (number % 3) * 0.6), z: wheel - gone * speed * 0.45,
                    size: 0.7 + gone * 2.3, seed: number / 90, age: gone, thick: 0.62 * Math.min(1, gone * 6) * clamp(1 - gone / 1.6), white: 2});
      }
    }
    camera.updateMatrixWorld(true);
    if (!isInside) {
      const chimney = V(0, 15.6, 13.9).applyMatrix4(train.matrix).sub(train.position);
      smoke.show(t, camera, wayAt, {chimney: event?.kind === "bridge" ? chimney : V(0, 15.6, 13.9), land, wind: inHall ? 0.8 : 1, strength: shot.view === "chimney" ? 0.55 : 1, steam: isFlying ? 0.2 : isClose ? 0.06 : 1, extra});
      smoke.mesh.position.copy(train.position);
      bursts.show(t, burstList);
    }
    const jumps = jumpList.filter((jump) => t >= jump).length;
    const hit = jumps ? Math.exp(-(t - jumpList[jumps - 1]) * 4) : 0;
    if (isInside) {
      cab.show(shot.view === "fire" ? "fire" : "cab", t, {jumps, hit, share: clamp((t - calm.from) / (calm.to - calm.from)), beat});
      scene.fog.density = 0;
      sun.intensity = 0.5;
      fill.intensity = 0.55;
      answer.intensity = 0.3;
      camera.fov += hit * 16;
    }
    if (isDry) return;
    stage.render(t, at.kick * 0.25 + hit * 0.9 + at.drop * 0.5);
  }

  // Where the sand ends before the engine: it comes to meet the train and stops at its front
  function shore(t) {
    return 25 + (wayAt(stopAt) - wayAt(t));
  }

  return {draw, check(t) {
    draw(t, null, true);
    const shot = fitting(t);
    const event = eventAt(t);
    const lens = stage.isTall ? Math.min(95, camera.fov * 1.3) : camera.fov;
    const kept = camera.fov;
    camera.fov = lens;
    camera.updateProjectionMatrix();
    // The engine's own box, as it stands, in the picture
    const corners = [-4.8, 4.8].flatMap((x) => [0.5, 14].flatMap((y) => [-14, 22].map((z) => V(x, y, z).applyMatrix4(train.matrixWorld))));
    const seen = corners.map((corner) => corner.clone().project(camera)).filter((spot) => spot.z < 1);
    const share = INSIDE.has(shot.view) ? 1 : (Math.min(1, Math.max(...seen.map((spot) => spot.x))) - Math.max(-1, Math.min(...seen.map((spot) => spot.x)))) / 2;
    camera.fov = kept;
    let solid = false;
    if (!INSIDE.has(shot.view)) {
      const local = train.worldToLocal(camera.position.clone());
      solid = Math.abs(local.x) < 5 && local.y > 0 && local.y < 14.5 && local.z > -15 && local.z < 22
        || Math.abs(local.x) < 4 && local.y > 0 && local.y < 9.5 && local.z > -57 && local.z <= -15
        || camera.position.y < 0.2 && !["cloud"].includes(landAt(t)) && !event;
    }
    return {view: shot.view, far: shot.far || INSIDE.has(shot.view), share, solid, event: event?.kind};
  }};
}
