// "No Permission": a pair of red punk boots walks alone through an institution of lines, ropes, barriers and signs, and every
// strong step breaks one of its rules. Behind them the world keeps its colour; ahead it is grey.
import * as THREE from "three";
import {buildArmy, buildWall} from "../kit/boots-army.js";
import {buildBoot, buildPrintMap, bend, BALL_Z, HEEL_Z} from "../kit/boots-boot.js";
import {buildCity} from "../kit/boots-city.js";
import {buildPuffMap, buildCards} from "../kit/boots-dust.js";
import {buildStorm} from "../kit/boots-events.js";
import {APART, buildSteps, STRIDE, TOE_OUT} from "../kit/boots-steps.js";
import {buildFloor, buildMaterials, buildMirror, buildPlaces, buildSignMaker, buildSky, hash, meshOf, slab, TRAIL, turned} from "../kit/boots-world.js";
import {buildCat, buildCrow} from "../kit/scrapyard-guests.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (share) => smooth(0, 1, share);
const EVENT_LONG = 12.5, EVENT_SHORT = 9, END_ROOM = 13;
// the breath is the quietest part in the song's middle third
const findBreath = (song) => {
  const middle = song.parts.map((part, n) => ({from: part.t - 0.1, to: song.parts[n + 1]?.t ?? song.seconds, level: part.level})).filter((part) => part.from > song.seconds / 3 && part.from < song.seconds * 2 / 3);
  return middle.reduce((quietest, part) => (part.level < quietest.level ? part : quietest));
};
// one big event in each of the three loudest parts: the share of the peak is lowered from 0.9 until three parts are long enough.
// Each event ends with its part, where the song has climbed highest, and the last one leaves room for the end
const findSlots = (song) => {
  const last = song.seconds - END_ROOM - 4.4;
  for (let share = 0.9; share > 0.3; share -= 0.02) {
    const spans = song.findExtremeSpans(share).map((span) => ({from: span.from, to: Math.min(span.to, last)})).filter((span) => span.to - span.from >= EVENT_SHORT);
    if (spans.length >= 3) {
      return {share, spans, slots: spans.slice(-3).map((span) => [Math.max(span.from + 0.2, span.to - 0.2 - EVENT_LONG), span.to - 0.2])};
    }
  }
  throw new Error("the song has no three loud parts long enough for the big events");
};
const PLACES = [[0, "hall"], [42.9, "pool"], [67.5, "museum"], [93.6, "parade"], [130.2, "runway"], [159.9, "palace"]];

// each place's sky, air and lights; `trail` is the colour the boots leave there
const LOOKS = {
  hall: {top: 0x232a38, low: 0x5c6474, glow: 0x8090a8, way: [0, 0.2, -1], fog: 0x4a515f, thick: 0.0065, stone: 0x80848c, hemi: [0xc8d6f0, 0x46413c, 1.0], key: [0xe6eeff, 2.5, [-16, 30, 18]], rim: [0xff9a50, 2.0, [20, 12, -24]], env: 0.95, trail: 0},
  pool: {top: 0x0a2232, low: 0x4a8a9c, glow: 0xbfeaff, way: [-0.6, 0.3, -1], fog: 0x2c5a6c, thick: 0.0062, stone: 0x86a0a8, hemi: [0x9fe8ff, 0x12303c, 1.1], key: [0xc0f0ff, 2.6, [22, 28, 10]], rim: [0xff4a8c, 2.2, [-22, 10, -20]], env: 0.8, trail: 3},
  museum: {top: 0x190a10, low: 0x5c2a30, glow: 0xffb060, way: [0.3, 0.25, -1], fog: 0x3a1a20, thick: 0.0068, stone: 0x93847a, hemi: [0xffd8b0, 0x301418, 0.85], key: [0xffdcae, 2.8, [14, 30, 16]], rim: [0x6a8cff, 2.2, [-24, 14, -20]], env: 0.75, trail: 1},
  parade: {top: 0x070a24, low: 0x46387a, glow: 0x9aa8ff, way: [0.5, 0.35, -1], fog: 0x282454, thick: 0.0052, stone: 0x787a90, hemi: [0x98a8ff, 0x241c30, 1.0], key: [0xdce4ff, 3.0, [-20, 30, 20]], rim: [0xff2a86, 3.0, [24, 10, -18]], env: 0.8, trail: 0},
  runway: {top: 0x1c2a66, low: 0xe87a50, glow: 0xffd08a, way: [-0.25, 0.08, -1], fog: 0x8a5468, thick: 0.0024, stone: 0x6c6870, hemi: [0xa8b8ff, 0x60301c, 1.0], key: [0xffb878, 3.0, [-28, 14, -14]], rim: [0xff6a30, 2.6, [22, 8, -26]], env: 0.85, trail: 2},
  palace: {top: 0x2a1a30, low: 0xb4805a, glow: 0xffd890, way: [0, 0.15, -1], fog: 0x6c4648, thick: 0.0032, stone: 0x9c948c, hemi: [0xffe4c0, 0x3a2430, 1.0], key: [0xfff0d0, 3.0, [18, 30, 20]], rim: [0x40a0ff, 2.4, [-24, 12, -18]], env: 1.0, trail: 1},
  breath: {top: 0x10141f, low: 0x4c5468, glow: 0xaab8d8, way: [0, 0.3, -1], fog: 0x3a4152, thick: 0.009, stone: 0x80848e, hemi: [0xb8c8f0, 0x282830, 0.8], key: [0xf0f4ff, 3.4, [-12, 34, 6]], rim: [0x40a0ff, 1.6, [22, 8, -18]], env: 0.7, trail: 3},
};

// `study`: the name of one view to hold, to check a move from one side
export function buildBoots({renderer, song, random, study = ""}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMappingExposure = 1.05;
  const size = renderer.getSize(new THREE.Vector2());
  const stage = buildStage(renderer, {fov: 36, glow: 0.24, glowRadius: 0.4, glowFrom: 1.6, contrast: 0.32, tallWider: 1.4, background: 0x40454f, contactShade: 1.2});
  const {scene, camera, isTall} = stage;

  // ---------- what the leather and the metal mirror: a hall with four long tubes ----------
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x2c303a);
  for (const x of [-15, -5, 6, 16]) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 24), new THREE.MeshBasicMaterial({color: new THREE.Color(6, 6.4, 7)}));
    tube.position.set(x, 10, 0);
    room.add(tube);
  }
  for (const [x, z, hex] of [[-22, 0, 0x8899cc], [22, 0, 0xccaa88], [0, -24, 0x66707f], [0, 24, 0x9aa0aa]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(x ? 1 : 26, 7, z ? 1 : 26), new THREE.MeshBasicMaterial({color: hex}));
    wall.position.set(x, 1, z);
    room.add(wall);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;

  // ---------- the steps of the whole song ----------
  const pulse = song.buildPulse();
  const names = ["giant", "march", "fall"];
  for (let n = names.length - 1; n > 0; n -= 1) { const m = Math.floor(random() * (n + 1)); [names[n], names[m]] = [names[m], names[n]]; }
  const loud = findSlots(song);
  const events = names.map((name, n) => ({name, from: loud.slots[n][0], to: loud.slots[n][1]}));
  // the leap to the lens, the soles filling it, and the floor left alone, counted back from the song's end
  const BREATH = findBreath(song), END = {jump: song.seconds - 4.4, up: song.seconds - 3.1, gone: song.seconds - 1.5};
  const eventOf = (name) => events.find((event) => event.name === name);
  const eventAt = (t) => events.find((event) => t >= event.from && t < event.to);
  const steps = buildSteps({pulse, seconds: song.seconds, random, events, breath: BREATH, endAt: END.jump - 1.2});
  const falls = steps.feet.flatMap((list, foot) => list.slice(1).map((one) => ({...one, foot}))).sort((one, two) => one.at - two.at);

  // ---------- the world ----------
  const materials = buildMaterials();
  const floor = buildFloor();
  const mirror = buildMirror(size);
  const sky = buildSky();
  const places = buildPlaces(materials, random);
  const signOf = buildSignMaker(materials);
  const army = buildArmy(random);
  const wall = buildWall(materials, random);
  const storm = buildStorm(materials, signOf, falls, random);
  scene.add(floor.mesh, mirror, sky.mesh, ...Object.values(places).map((one) => one.group), army.group, wall.group, storm.group);
  scene.fog = new THREE.FogExp2(0x404550, 0.006);

  const boots = [-1, 1].map((hand) => buildBoot(hand));
  for (const boot of boots) { boot.group.matrixAutoUpdate = false; scene.add(boot.group); }

  // ---------- the first equalizer: 64 turnstile bars across the way behind the boots ----------
  const barGeometry = turned([[0.42, 0], [0.42, 0.14], [0.27, 0.3], [0.25, 0.92], [0.34, 0.95], [0.3, 1.0], [0, 1.02]], 12);
  const bars = new THREE.InstancedMesh(barGeometry, new THREE.MeshStandardMaterial({metalness: 0.75, roughness: 0.3, envMapIntensity: 1.2}), 64);
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 14, 10), new THREE.MeshBasicMaterial(), 64);
  bars.frustumCulled = caps.frustumCulled = false;
  bars.castShadow = true;
  scene.add(bars, caps);

  // ---------- the prints the soles leave ----------
  const printShape = new THREE.Shape([[0, -1.7], [1.1, -1.3], [1.15, -0.3], [0.95, 0.6], [1.35, 2.2], [1.1, 3.4], [0, 3.8], [-1.1, 3.4], [-1.35, 2.2], [-0.95, 0.6], [-1.15, -0.3], [-1.1, -1.3]].map(([x, z]) => new THREE.Vector2(x, z)));
  // a pressed print: the paint lies thick on the lugs, thin between them, and breaks up at the rim
  const lugs = Object.assign(document.createElement("canvas"), {width: 128, height: 256});
  const lugPen = lugs.getContext("2d");
  lugPen.fillStyle = "#000";
  lugPen.fillRect(0, 0, 128, 256);
  lugPen.filter = "blur(2px)";
  lugPen.lineCap = "round";
  lugPen.strokeStyle = "#555";
  lugPen.lineWidth = 7;
  for (const [y, wide, high] of [[196, 40, 46], [72, 46, 58]]) {
    lugPen.beginPath();
    lugPen.ellipse(64, y, wide, high, 0, 0, Math.PI * 2);
    lugPen.stroke();
  }
  lugPen.strokeStyle = "#ddd";
  lugPen.lineWidth = 9;
  for (let n = 0; n < 11; n += 1) {
    const y = 30 + n * 19;
    if (n === 6) continue;                                                   // the waist of the sole does not touch
    for (const side of [-1, 1]) {
      lugPen.beginPath();
      lugPen.moveTo(64 + side * 8, y);
      lugPen.lineTo(64 + side * (n > 6 ? 24 : 30), y - 9);
      lugPen.stroke();
    }
  }
  lugPen.fillStyle = "#000";
  for (let n = 0; n < 700; n += 1) lugPen.fillRect(hash(n) * 128, hash(n + 0.5) * 256, 1 + hash(n + 0.2) * 3, 1 + hash(n + 0.7) * 3);
  const lugMap = new THREE.CanvasTexture(lugs);
  const printGeometry = new THREE.ShapeGeometry(printShape).rotateX(Math.PI / 2);
  const spots = printGeometry.attributes.position, lugUv = printGeometry.attributes.uv;
  for (let n = 0; n < spots.count; n += 1) lugUv.setXY(n, (spots.getX(n) + 1.4) / 2.8, (spots.getZ(n) + 1.8) / 5.7);
  const prints = new THREE.InstancedMesh(printGeometry, new THREE.MeshBasicMaterial({alphaMap: lugMap, transparent: true, opacity: 0.66, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2}), falls.length);
  const marks = falls.filter((one) => one.y === 0 && one.style !== "slide");
  const lookAtTime = (t) => (t >= BREATH.from && t < BREATH.to ? "breath" : PLACES.reduce((name, [from, place]) => (t >= from ? place : name), "hall"));
  const one = new THREE.Object3D(), colour = new THREE.Color();
  marks.forEach((mark, n) => {
    one.position.set(mark.x, 0.03 + (n % 7) * 0.001, mark.z);
    one.rotation.set(0, mark.yaw, 0);
    one.scale.setScalar(mark.size);
    one.updateMatrix();
    prints.setMatrixAt(n, one.matrix);
    prints.setColorAt(n, colour.set(TRAIL[(LOOKS[lookAtTime(mark.at)].trail + Math.floor(n / 9)) % TRAIL.length]));
  });
  prints.frustumCulled = false;
  scene.add(prints);
  // the two warm prints that stay at the very end: the whole tread, every lug and the name
  const tread = new THREE.PlaneGeometry(3.2, 6.13).rotateX(-Math.PI / 2).translate(0, 0, 1.115);
  for (let n = 0; n < tread.attributes.position.count; n += 1) tread.attributes.uv.setXY(n, (tread.attributes.position.getX(n) + 1.6) / 3.2, (tread.attributes.position.getZ(n) + 1.95) / 6.13);
  const printMap = buildPrintMap();
  const warm = [-1, 1].map((hand) => {
    const mesh = new THREE.Mesh(tread, new THREE.MeshBasicMaterial({color: new THREE.Color(2.5, 0.42, 0.05), alphaMap: printMap, transparent: true, depthWrite: false}));
    mesh.userData.hand = hand;
    scene.add(mesh);
    return mesh;
  });

  // ---------- the glass floor, as it is seen from below: its joints, the painted lines, and light falling from above ----------
  const glass = new THREE.Group();
  const joints = Object.assign(document.createElement("canvas"), {width: 256, height: 256});
  const jointPen = joints.getContext("2d");
  jointPen.fillStyle = "rgba(190,220,255,0.06)";
  jointPen.fillRect(0, 0, 256, 256);
  jointPen.strokeStyle = "rgba(225,240,255,0.55)";
  jointPen.lineWidth = 3;
  jointPen.strokeRect(0, 0, 256, 256);
  jointPen.lineWidth = 12;
  jointPen.strokeStyle = "rgba(255,255,255,0.07)";
  for (const x of [40, 74, 190]) { jointPen.beginPath(); jointPen.moveTo(x, 256); jointPen.lineTo(x + 70, 0); jointPen.stroke(); }
  const jointMap = new THREE.CanvasTexture(joints);
  jointMap.wrapS = jointMap.wrapT = THREE.RepeatWrapping;
  jointMap.repeat.set(30, 30);
  const flat = (wide, long, x, material) => new THREE.Mesh(new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2).translate(x, 0, 0), material);
  glass.add(flat(280, 280, 0, new THREE.MeshBasicMaterial({map: jointMap, transparent: true, depthWrite: false, side: THREE.DoubleSide})));
  for (const [x, hex] of [[-2.15, 0xff2a86], [2.15, 0xff2a86], [-8, 0xd8a818], [8, 0xd8a818]]) {
    glass.add(flat(0.3, 280, x, new THREE.MeshBasicMaterial({color: new THREE.Color(hex), transparent: true, opacity: Math.abs(x) < 3 ? 0.22 : 0.5, depthWrite: false, side: THREE.DoubleSide})));
  }
  const shaftMaterial = new THREE.MeshBasicMaterial({color: 0xcfe4ff, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false});
  for (const [x, z, lean] of [[-9, 3, 0.2], [7, -8, -0.16], [2, 9, 0.08], [-4, -14, -0.1], [14, 6, -0.26]]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 4.5, 44, 24, 1, true), shaftMaterial);
    shaft.position.set(x, 22, z);
    shaft.rotation.z = lean;
    glass.add(shaft);
  }
  const halo = buildCards(buildPuffMap(0.3), 0xe8f2ff, 3, {opacity: 0.8, glow: true});
  glass.add(halo.mesh);
  scene.add(glass);
  // two low lamps that light a sole from the side: warm from one side, cool from the other
  const sideLamps = [0xff9a40, 0x6aa8ff].map((hex) => new THREE.PointLight(hex, 0, 0, 1.3));
  scene.add(...sideLamps);

  // ---------- the guests: one a view at most ----------
  const cleaner = new THREE.Group();
  cleaner.add(meshOf(turned([[0, 0.3], [2.1, 0.35], [2.25, 0.8], [2.1, 1.5], [1.6, 1.9], [0.9, 2.05], [0, 2.1]], 40), materials.white), meshOf(new THREE.TorusGeometry(2.2, 0.16, 8, 48).rotateX(Math.PI / 2), materials.dark, [0, 0.75, 0]),
              meshOf(turned([[0, 0], [0.5, 0], [0.5, 0.3], [0.32, 0.75], [0, 0.85]]), materials.warm, [0, 2.1, -0.5]), meshOf(new THREE.CapsuleGeometry(0.22, 1.2, 4, 10).rotateZ(Math.PI / 2), materials.night, [0, 1.35, 1.95]));
  const brushes = [-1, 1].map((hand) => {
    const brush = new THREE.Group();
    for (let n = 0; n < 40; n += 1) brush.add(meshOf(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 4).rotateZ(1.2).translate(0.55, 0, 0).rotateY(n / 40 * Math.PI * 2), materials.yellow));
    brush.position.set(hand * 1.5, 0.3, 1.6);
    cleaner.add(brush);
    return brush;
  });
  const coin = new THREE.Group();
  const coinSpin = new THREE.Group();
  coinSpin.add(meshOf(new THREE.CylinderGeometry(1.3, 1.3, 0.26, 48).rotateZ(Math.PI / 2), materials.gold), meshOf(new THREE.TorusGeometry(1.02, 0.09, 8, 40).rotateY(Math.PI / 2), materials.gold, [0.14, 0, 0]),
               meshOf(new THREE.TorusGeometry(1.02, 0.09, 8, 40).rotateY(Math.PI / 2), materials.gold, [-0.14, 0, 0]), meshOf(new THREE.OctahedronGeometry(0.55).scale(0.34, 1, 1), materials.gold, [0.14, 0, 0]));
  coin.add(coinSpin);
  const crow = buildCrow();
  const perch = new THREE.Group();
  perch.add(meshOf(new THREE.CylinderGeometry(0.22, 0.32, 6.4, 12), materials.iron, [0, 3.2, 0]), meshOf(new THREE.CapsuleGeometry(0.75, 1.8, 6, 18).rotateZ(Math.PI / 2), materials.white, [0, 7.0, 0]),
            meshOf(new THREE.CylinderGeometry(0.5, 0.58, 0.6, 20).rotateZ(Math.PI / 2), materials.dark, [1.8, 7.0, 0]), meshOf(new THREE.SphereGeometry(0.34, 16, 10), materials.night, [2.0, 7.0, 0]));
  crow.group.position.set(-0.2, 7.75 + 1.23 * 2.3, 0);
  crow.group.scale.setScalar(2.3);
  perch.add(crow.group);
  const crowLight = new THREE.PointLight(0xbfd4ff, 0, 14, 1.3);
  scene.add(crowLight);
  // the cat, asleep on a velvet cushion on a marble stool
  const napper = new THREE.Group();
  const cat = buildCat();
  cat.group.position.y = 2.75;
  cat.group.scale.setScalar(2.3);
  napper.add(meshOf(turned([[0, 0], [2.3, 0], [2.3, 0.4], [1.5, 0.8], [1.4, 1.7], [2.9, 2.1], [3.0, 2.3], [0, 2.3]], 40), materials.marble),
             meshOf(new THREE.SphereGeometry(1, 40, 20).scale(3.3, 0.6, 2.5), materials.velvet, [0, 2.45, 0]), cat.group);
  scene.add(cleaner, coin, perch, napper);

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  const rim = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.04;
  const fill = new THREE.DirectionalLight(0xfff2e8, 0.7);
  const inside = [0, 1].map(() => new THREE.PointLight(0xff8a3a, 30, 14, 1.6));
  scene.add(hemi, key, key.target, rim, rim.target, fill, fill.target, ...inside);

  // ---------- where the pair is ----------
  const middleAt = (t) => {
    const out = {x: 0, z: 0, y: 0, size: 0};
    for (let n = -3; n <= 3; n += 1) {
      for (const foot of [0, 1]) {
        const state = steps.stateOf(foot, t + n * 0.22);
        out.x += state.x / 14;
        out.z += state.z / 14;
        out.size += state.size / 14;
        out.y += Math.max(0, state.y - (state.air ? 1.5 : 0)) / 14;
      }
    }
    return out;
  };

  // ---------- the giant's city, and the footfall that passes over the eye ----------
  const giantSpan = eventOf("giant"), marchSpan = eventOf("march");
  const bigFalls = falls.filter((one) => one.size > 2 && one.y === 0 && one.at >= giantSpan.from && one.at <= giantSpan.to);
  // the tower-high step that lands nearest two thirds of the event
  const overhead = bigFalls.filter((one) => one.size > 8).reduce((best, one) => (Math.abs(one.at - giantSpan.from - 7.8) < Math.abs(best.at - giantSpan.from - 7.8) ? one : best), bigFalls.at(-1));
  const street = {x: overhead.x, z: overhead.z + overhead.size * 1.2};
  const city = buildCity({random, stateOf: steps.stateOf, from: giantSpan.from, to: giantSpan.to, falls: bigFalls, spot: street, origin: middleAt(giantSpan.from)});
  scene.add(city.group);
  // the march counts its beats from its first landing
  const firstStamp = falls.find((one) => one.at >= marchSpan.from && one.style === "stamp");
  const marchFrom = {beat: steps.beatAt(firstStamp.at), origin: {x: firstStamp.x - (firstStamp.foot ? APART : -APART), z: firstStamp.z - 2}};

  // ---------- the cuts ----------
  const beatNear = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const cuts = [];
  const cutAt = (at, view) => cuts.push({at, view});
  const run = (from, to, views, length) => {
    let t = from, n = 0;
    while (t < to - 1.7) {
      cutAt(n === 0 ? t : beatNear(t), views[n % views.length]);
      t += length;
      n += 1;
    }
  };
  const shuffle = (list) => {
    const out = [...list];
    for (let n = out.length - 1; n > 0; n -= 1) { const m = Math.floor(random() * (n + 1)); [out[n], out[m]] = [out[m], out[n]]; }
    return out;
  };
  const EVENT_VIEWS = {march: ["marchFront", "marchHigh", "marchFeet", "marchTop", "marchWall"], fall: ["stairSide", "stairBehind", "stormWide", "stormUp", "stormBurst"]};
  const spans = [...events.map((event) => ({...event})), {from: BREATH.from, to: BREATH.to + 0.6, name: "breath"}, {from: END.jump - 0.6, to: 999, name: "end"}].sort((a, b) => a.from - b.from);
  const PART_VIEWS = {
    hall: ["sole", "front", "laces", "side", "cat", "behind", "coin", "line", "high", "crow"],
    pool: ["glass", "side", "cleaner", "front", "top", "sole", "behind"],
    museum: ["front", "laces", "coin", "high", "line", "crow", "glass"],
    parade: ["low", "behind", "front", "top", "cleaner", "wide"],
    runway: ["line", "front", "side", "behind", "sole", "high", "laces"],
    palace: ["low", "front", "top", "side", "wide", "glass", "front"],
  };
  let free = 0;
  for (const span of [...spans, {from: song.seconds, to: song.seconds, name: "stop"}]) {
    // the calm stretches up to here, each place with its own views
    PLACES.forEach(([from, name], n) => {
      const to = PLACES[n + 1]?.[0] ?? song.seconds;
      const a = Math.max(from, free), b = Math.min(to, span.from);
      if (b - a > 1.2) run(a, b, name === "hall" ? PART_VIEWS.hall : shuffle(PART_VIEWS[name]), a < 29 ? 4.4 : 3.5);
    });
    if (span.name === "giant") {
      const under = overhead.off - 0.7, after = overhead.at - 0.12;
      cutAt(span.from, "giantLow");
      cutAt(beatNear(span.from + 2.5), "giantWide");
      cutAt(beatNear(span.from + 4.8), "giantHigh");
      cutAt(under, "giantStreet");
      cutAt(after, "giantSide");
      cutAt(beatNear(after + 2.4), "giantLow");
    } else if (EVENT_VIEWS[span.name]) run(span.from, span.to, EVENT_VIEWS[span.name], (span.to - span.from) / 5);
    else if (span.name === "breath") { cutAt(span.from, "breathSide"); cutAt(beatNear(span.from + 2.4), "breathToe"); }
    else if (span.name === "end") { cutAt(span.from, "leap"); cutAt(END.gone, "prints"); }
    free = span.to;
  }
  cuts.sort((a, b) => a.at - b.at);

  // ---------- the camera: where the eye and its aim stand, beside the middle of the pair ----------
  // [eye, aim, fov, drift of the eye over the view]
  const VIEWS = {
    front: [[5, 7.5, 24], [0, 5.4, 0], 36, [-7, 0.4, -2]],
    sole: [[7.5, 0.9, 12], [0, 3.2, 0.5], 46, [-3, 0.4, 0]],
    side: [[25, 5.2, 3], [0, 5.2, 0.5], 33, [-2, 0.6, -6]],
    behind: [[-6, 11, -21], [0, 5, 5], 37, [5, -1.5, 0]],
    high: [[14, 17, 19], [0, 3.6, 0], 36, [-6, 0, 2]],
    top: [[0.4, 40, -5], [0, 0, 1], 34, [3, -5, 0]],
    laces: [[6.5, 8.5, 11.5], [1.4, 6, 0.6], 30, [-3.5, -1.5, 0]],
    line: [[-4.6, 1.3, -15], [-2.2, 1.6, 8], 46, [0.8, 0.5, 1.5]],
    low: [[-11, 2.0, 18], [0, 5.6, 0], 40, [4, 0.3, 0]],
    wide: [[19, 10, 31], [0, 5, -5], 36, [-9, -1, 0]],
    glass: [[9, -15, 14], [0, 4.5, 0], 50, [-5, 0, -3]],
    cat: [[1, 7, 27], [4, 3.6, 2], 34, [2, 0, -2]],
    coin: [[11, 3.4, 20], [1.5, 3.6, 2], 38, [-4, 0, 0]],
    cleaner: [[-12, 8, 24], [-1, 3.6, 3], 38, [3, 0, 0]],
    crow: [[-2, 9, 24], [3.6, 7.6, 2], 33, [2, 0, -1]],
    breathSide: [[24, 3.6, 6], [0, 4.4, 2.5], 33, [-4, 0, 0]],
    breathToe: [[15, 3.4, 18], [1, 3.4, 2], 33, [-2.5, 0, -1.5]],
    giantLow: [[20, 6, 38], [0, 8, 0], 46, [-4, 0, 0]],
    giantWide: [[62, 34, 82], [0, 17, 12], 42, [-20, 4, 0]],
    giantStreet: [[0, 1.4, 0], [0, 17, -24], 70, [0, 0, 0]],

    giantSide: [[94, 11, 10], [0, 23, 8], 40, [-4, 6, -24]],
    giantHigh: [[-40, 108, -62], [0, 8, 46], 42, [12, -6, 0]],
    marchFront: [[8, 9, 32], [0, 4.5, -3], 40, [-10, 1, 0]],
    marchHigh: [[13, 25, 21], [0, 2, -3], 40, [-6, 1, 2]],
    marchFeet: [[16, 2.2, 17], [-2, 3.0, -3], 46, [-5, 0, -2]],
    marchTop: [[0.5, 33, -7], [0, 0, 3], 38, [2, -3, 0]],
    marchWall: [[-7, 16, -24], [0, 9, 30], 50, [5, 1, 2]],
    stairSide: [[34, 2, 4], [0, 4, 4], 40, [-2, 3, 5]],
    stairBehind: [[-9, 10, -24], [0, 4, 7], 42, [6, 1, 0]],
    stormWide: [[30, 2, 44], [0, 2, 0], 46, [-14, 0, -4]],
    stormUp: [[8, -14, 18], [0, 4, 0], 46, [-6, 0, -3]],
    stormBurst: [[16, 9, 38], [0, 4, 0], 46, [-8, 6, -4]],
    leap: [[0, 3.4, 22], [0, 5.6, 0], 36, [0, 0, 0]],
    prints: [[2, 17, 13], [0, 0, 1], 36, [-1, -1.5, -1]],
  };

  // the far views of the giants: how far off per size of the boots, and how high up one looks
  const GIANT_SEEN = {giantLow: [19, 5.2], giantWide: [26, 5], giantSide: [24, 5.6], giantHigh: [25, 2.5]};
  const matrix = new THREE.Matrix4(), step_ = new THREE.Matrix4(), spot = V(), aim = V();
  const soleSpots = [[-0.9, -1.5], [0.9, -1.5], [-1.4, 1.9], [1.4, 1.9], [0, 4.0]].map(([x, z]) => [x, z]);
  let facts_ = {sole: 0, eye: 0, slide: 0};

  const placeBoot = (foot, t) => {
    const state = steps.stateOf(foot, t), before = steps.stateOf(foot, t - 0.07);
    const flex = state.pitch < 0 ? -state.pitch * (state.air ? 0.35 : 1) : 0;
    const pivot = state.pitch > 0 ? HEEL_Z : BALL_Z;
    matrix.makeTranslation(state.x, state.y, state.z)
      .multiply(step_.makeRotationY(state.yaw))
      .multiply(step_.makeScale(state.size, state.size, state.size))
      .multiply(step_.makeTranslation(0, 0, pivot))
      .multiply(step_.makeRotationX(-state.pitch))
      .multiply(step_.makeRotationZ(state.roll))
      .multiply(step_.makeTranslation(0, 0, -pivot));
    const whip = [clamp((before.x - state.x + (before.yaw - state.yaw) * 2) * 0.5, -0.8, 0.8), clamp((before.z - state.z) * 0.25 + (state.y - before.y) * 0.2, -0.7, 0.7)];
    boots[foot].pose(flex, state.lean, whip);
    boots[foot].group.matrix.copy(matrix);
    boots[foot].group.matrixWorldNeedsUpdate = true;
    // nothing of the sole may sink into the floor: the lowest of five points of it, and the boot is lifted by that
    let lowest = Infinity;
    for (const [x, z] of soleSpots) lowest = Math.min(lowest, bend(spot.set(x, z > 3 ? 0.36 : 0, z), flex, state.lean).applyMatrix4(matrix).y);
    if (lowest < 0) boots[foot].group.matrix.elements[13] -= lowest;
    facts_.sole = Math.min(facts_.sole, lowest < 0 ? 0 : lowest);
    // a standing boot touches the floor, a boot in the air is above it
    facts_.sunk = Math.max(facts_.sunk, -lowest / state.size);
    if (!state.air && state.y < 0.01) facts_.floats = Math.max(facts_.floats, lowest / state.size);
    return state;
  };

  const draw = (t) => {
    const at = song.at(t);
    let index = 0;
    while (index + 1 < cuts.length && cuts[index + 1].at <= t) index += 1;
    const cut = study ? {...cuts[index], view: study} : cuts[index], until = cuts[index + 1]?.at ?? song.seconds, u = clamp((t - cut.at) / (until - cut.at));
    const event = eventAt(t), name = event?.name;
    const breath = t >= BREATH.from && t < BREATH.to + 0.6;
    const place = lookAtTime(t);
    const look = LOOKS[place];
    let beatAt = 0;
    while (beatAt + 1 < pulse.length && pulse[beatAt + 1].t <= t) beatAt += 1;
    const beat = pulse[beatAt].t <= t ? pulse[beatAt].s * Math.exp(-(t - pulse[beatAt].t) * 7) : 0;
    const middle = middleAt(t);
    const gone = t >= END.gone;

    // ---------- the two boots ----------
    facts_ = {sole: Infinity, eye: 0, slide: 0, sunk: 0, floats: 0};
    const states = [0, 1].map((foot) => placeBoot(foot, t));
    // the last leap: both soles come up to the lens, and the picture stands on their tread
    const leap = smooth(END.jump, END.up, t);
    if (leap > 0) {
      [0, 1].forEach((foot) => {
        const hand = foot ? 1 : -1, state = states[foot];
        const target = V(mix(state.x, middle.x + hand * 1.9, leap), Math.sin(leap * Math.PI * 0.62) * 6.4, mix(state.z + 1.1, middle.z + 12.5, leap));
        matrix.makeTranslation(target.x, target.y + leap * 0.4, target.z)
          .multiply(step_.makeRotationY(state.yaw * (1 - leap)))
          .multiply(step_.makeRotationX(-leap * 1.52))
          .multiply(step_.makeRotationZ(-hand * leap * 0.1))
          .multiply(step_.makeTranslation(0, 0, -1.1));
        boots[foot].group.matrix.copy(matrix);
        boots[foot].group.matrixWorldNeedsUpdate = true;
      });
    }
    boots.forEach((boot, n) => { boot.group.visible = !gone; inside[n].intensity = gone ? 0 : 18 + beat * 40; inside[n].position.set(0, 7.5, -0.2).applyMatrix4(boot.group.matrix); });
    warm.forEach((mesh) => {
      mesh.visible = gone;
      mesh.position.set(middle.x + mesh.userData.hand * APART, 0.06, middle.z);
      mesh.material.opacity = 1 - smooth(END.gone, song.seconds, t) * 0.3;
      mesh.rotation.y = mesh.userData.hand * TOE_OUT;
    });

    // ---------- the look of the place ----------
    sky.uniforms.top.value.set(look.top);
    sky.uniforms.low.value.set(look.low);
    sky.uniforms.glow.value.set(look.glow);
    sky.uniforms.way.value.set(...look.way).normalize();
    sky.uniforms.time.value = t;
    scene.fog.color.set(look.fog);
    const big = name === "giant" ? 0.3 : name === "march" ? 0.55 : 1;
    scene.fog.density = look.thick * big;
    scene.environmentIntensity = look.env;
    hemi.color.set(look.hemi[0]);
    hemi.groundColor.set(look.hemi[1]);
    hemi.intensity = look.hemi[2];
    key.color.set(look.key[0]);
    key.intensity = look.key[1] * (0.95 + beat * 0.18);
    const scale = Math.max(1, middle.size);
    const reach = name === "giant" ? Math.max(30, scale * 13) : name === "march" ? 60 : 20;
    aim.set(middle.x, middle.y, middle.z);
    key.position.set(...look.key[2]).multiplyScalar(reach / 16).add(aim);
    key.target.position.copy(aim);
    Object.assign(key.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 9});
    key.shadow.camera.updateProjectionMatrix();
    rim.color.set(look.rim[0]);
    rim.intensity = look.rim[1] * (1 + at.snare * 0.6);
    rim.position.set(...look.rim[2]).add(aim);
    rim.target.position.copy(aim);
    floor.uniforms.stone.value.set(look.stone);
    // the floor and its mirror go along with the boots: the stone itself is drawn by its place in the world, so it stands still
    floor.mesh.position.z = mirror.position.z = middle.z;
    mirror.material.uniforms.strength.value = place === "runway" || place === "palace" ? 0.6 : 1;

    // ---------- what is passed stays changed ----------
    floor.uniforms.time.value = t;
    floor.uniforms.passed.value = middle.z - 0.5;
    const stamps = falls.filter((one) => one.at <= t && (one.style === "stamp" || one.style === "jump") && one.y === 0);
    const last = stamps.at(-1) ?? {at: 4, z: 0};
    floor.uniforms.race.value = last.z + (t - last.at) * 90;
    floor.uniforms.raceColour.value.set(TRAIL[(stamps.length + look.trail) % TRAIL.length]);
    floor.uniforms.oldColour.value.set(stamps.length > 1 ? TRAIL[(stamps.length + look.trail + TRAIL.length - 1) % TRAIL.length] : 0x9a7010);
    floor.uniforms.trail.value.set(TRAIL[look.trail]);
    floor.uniforms.lines.value = breath ? 0.18 : 1;
    floor.uniforms.single.value = breath ? 1 : 0;
    const crossing = falls.find((one) => one.foot === 1 && one.at > BREATH.to - 0.3);
    floor.uniforms.singleAt.value = crossing ? crossing.z - STRIDE / 2 + 1.1 : 0;
    const landed = falls.filter((one) => one.at <= t && one.at > t - 1.6 && one.style !== "slide" && one.y === 0).slice(-8);
    floor.uniforms.landing.value.forEach((slot, n) => {
      const one = landed[n];
      if (!one) return slot.set(0, 0, -99, 1);
      slot.set(one.x, one.z, one.at, Math.max(1, one.size));
      floor.uniforms.landingColour.value[n].set(TRAIL[(Math.round(one.at * 3) + look.trail) % TRAIL.length]).multiplyScalar(0.4 + song.bandAt(one.at, one.foot ? 0.6 : 0.1));
    });
    let count = 0;
    while (count < marks.length && marks[count].at <= t) count += 1;
    prints.count = count;
    prints.visible = !breath;

    // ---------- the equalizer behind them ----------
    const barsOn = !breath && name !== "march" && name !== "giant" && t < END.jump - 1;
    bars.visible = caps.visible = barsOn;
    for (let n = 0; n < 64 && barsOn; n += 1) {
      const level = song.bandAt(t, n / 63) * (1 + beat * 0.25);
      const x = middle.x * 0.3 + (n - 31.5) * 1.02, z = middle.z - 20 - Math.sin(n / 63 * Math.PI) * 3, high = 0.9 + level * 9.5;
      one.position.set(x, 0, z);
      one.rotation.set(0, 0, 0);
      one.scale.set(1, high, 1);
      one.updateMatrix();
      bars.setMatrixAt(n, one.matrix);
      const passed = TRAIL[(Math.floor(n / 16) + look.trail) % TRAIL.length];
      bars.setColorAt(n, colour.set(passed).lerp(new THREE.Color(0xb8bcc6), 0.45));
      one.position.y = high + 0.3;
      one.scale.setScalar(1);
      one.updateMatrix();
      caps.setMatrixAt(n, one.matrix);
      caps.setColorAt(n, colour.set(passed).multiplyScalar(0.5 + level * 2.4));
    }
    if (barsOn) for (const mesh of [bars, caps]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }

    // ---------- the places and the events ----------
    for (const [key_, one] of Object.entries(places)) {
      one.group.visible = key_ === place && name !== "giant" && name !== "march" && !breath && !gone;
      if (!one.group.visible) continue;
      one.update(middle.z, t, middle.z - 1, beat, middle.z);
      const beside = VIEWS[cut.view][0][0];
      one.clear(Math.abs(beside) >= 10 ? Math.sign(beside) : 0);
    }
    const fell = eventOf("fall");
    const marching = name === "march";
    const bang = fell.to - 1.9;
    const bangAt = middleAt(bang + 0.4);
    storm.group.visible = t >= fell.from - 0.2 && t < bang + 28 && !gone;

    // ---------- the guests ----------
    const cutMiddle = middleAt(cut.at), ahead = middleAt(until).z;
    cleaner.visible = cut.view === "cleaner";
    cleaner.position.set(cutMiddle.x - 7.5 - u * 2.5, 0, Math.max(ahead, middle.z) + 2 + u * u * 9);
    cleaner.rotation.y = -0.5 + Math.sin(t * 9) * 0.06;
    brushes.forEach((brush, n) => { brush.rotation.y = t * (n ? 14 : -14); });
    coin.visible = cut.view === "coin";
    coin.position.set(cutMiddle.x + 9 - u * 13, 1.32, (cutMiddle.z + ahead) / 2 + 7);
    coin.rotation.y = Math.PI / 2 + 0.25 + Math.sin(t * 2) * 0.12;
    coinSpin.rotation.x = -(u * 13) / 1.3;
    perch.visible = cut.view === "crow";
    perch.position.set(cutMiddle.x + (isTall ? 4.8 : 7), isTall ? 1.4 : -0.8, Math.max(ahead, cutMiddle.z) + (isTall ? 4.5 : 3.5));
    perch.rotation.y = -Math.PI * 0.55;
    crowLight.intensity = perch.visible ? 38 : 0;
    crowLight.position.set(perch.position.x - 4, 12.5, perch.position.z + 3);
    const turn = [0, -0.8, 0.5, -0.3, 0.9][Math.floor(hash(Math.floor(beatAt / 2)) * 5)];
    crow.head.rotation.set(0.1, turn, 0);
    napper.visible = cut.view === "cat";
    napper.position.set(cutMiddle.x + (isTall ? 6 : 8.4), 0, middleAt((cut.at + until) / 2).z + (isTall ? 4 : 2.5));
    napper.rotation.y = -0.15;
    cat.group.scale.y = 2.3 * (1 + Math.sin(t * 2.1) * 0.018);             // it breathes

    // ---------- the camera ----------
    const [eye, look_, fov, drift] = VIEWS[cut.view];
    const sizeNow = cut.view.startsWith("giant") && cut.view !== "giantWide" && cut.view !== "giantSide" && cut.view !== "giantHigh" ? clamp(scale / 3, 0.8, 2.4) : 1;
    camera.up.set(0, 1, 0);
    const target = V(look_[0], look_[1], look_[2]).multiplyScalar(sizeNow).add(V(middle.x, middle.y, middle.z));
    const from = V(eye[0] + drift[0] * u,eye[1] + drift[1] * u, eye[2] + drift[2] * u).multiplyScalar(sizeNow).add(V(middle.x, middle.y, middle.z));
    // towers are seen from as far as their height asks, so both stay whole
    if (cut.view in GIANT_SEEN) {
      const [far, high] = GIANT_SEEN[cut.view];
      target.set(middle.x, scale * high, middle.z);
      from.set(eye[0] + drift[0] * u, eye[1] + drift[1] * u, eye[2] + drift[2] * u).normalize().multiplyScalar(Math.max(34, scale * far) * (isTall ? 1.3 : 1)).add(V(middle.x, 2, middle.z));
    }
    // in the street: the eye stands where the sole is coming down, and looks back and up at it
    if (cut.view === "giantStreet") {
      from.set(street.x, eye[1], street.z);
      target.set(street.x, mix(look_[1], 30, smooth(overhead.off, overhead.at, t)), street.z + mix(look_[2], -9, smooth(overhead.off, overhead.at, t)));
    }
    // the burst is watched from over the floor, whatever height the boots come from
    if (cut.view === "stormBurst") {
      from.set(middle.x + eye[0] + drift[0] * u, eye[1] + drift[1] * u, middle.z + eye[2] + drift[2] * u);
      target.set(middle.x, look_[1] + middle.y * 0.5, middle.z);
    }
    // the tall picture is narrow, and the two boots side by side must stay in it
    if (isTall && !(cut.view in GIANT_SEEN) && cut.view !== "giantStreet") from.sub(target).multiplyScalar(({cat: 1.7,side: 1.05, wide: 0.92, laces: 1.25, top: 1.0, sole: 1.18, front: 1.18, coin: 1.28, crow: 1.4, line: 1.3, breathSide: 1.3, prints: 1.0, leap: 1.0}[cut.view]) ?? 1.08).add(target);
    camera.position.copy(from);
    // the tall picture is narrow: in the street it looks wider, so the name on the sole stays whole
    camera.fov = isTall && cut.view === "giantStreet" ? 88 : fov;
    if (cut.view === "top" || cut.view === "marchTop") camera.up.set(0, 0, 1);
    camera.lookAt(target);
    if (cut.view === "leap") {
      // the tall picture steps back so that both soles are whole in it
      if (isTall) camera.position.z = middle.z + mix(24, 29.5, leap);
      camera.fov = mix(36, isTall ? 35 : 27, smooth(END.up - 0.3, END.gone, t));
      camera.lookAt(middle.x, mix(5.6, 6.8, leap), middle.z + 2 + leap * 8);
    }
    camera.position.x += Math.sin(t * 61) * beat * 0.07;
    camera.position.y += Math.cos(t * 47) * beat * 0.06 + at.drop * Math.sin(t * 53) * 0.25;
    // from under the floor the stone is glass: only the painted lines and the soles are seen
    const under = camera.position.y < 0;
    // from below: the pane itself, light falling through it, and more light on the treads
    glass.visible = under;
    glass.position.z = middle.z;
    sideLamps.forEach((lamp) => { lamp.intensity = 0; });
    boots[0].meshDict.tread.material.emissiveIntensity = 1;
    if (under) {
      sky.uniforms.top.value.lerp(sky.uniforms.low.value, 0.65).lerp(sky.uniforms.glow.value, 0.18);
      hemi.intensity *= 1.7;
      hemi.groundColor.set(0xb8c8e0);
      for (let n = 0; n < 3; n += 1) halo.set(n, middle.x + [0, -13, 11][n], [30, 22, 26][n], [0, -10, 8][n], [30, 16, 18][n], camera);
      halo.done();
      sideLamps.forEach((lamp, n) => { lamp.position.set(middle.x + (n ? -9 : 9), -5, middle.z + 4); lamp.intensity = 90; });
    }
    // the tread that comes down over the street is dark, with a warm and a cool rim from the sides
    if (cut.view === "giantStreet") {
      boots[0].meshDict.tread.material.emissiveIntensity = 0.06;
      hemi.intensity *= 0.45;
      scene.environmentIntensity *= 0.4;
      sideLamps.forEach((lamp, n) => { lamp.position.set(street.x + (n ? -17 : 17), 2.5, street.z - (n ? 4 : 26)); lamp.intensity = n ? 70 : 340; });
    }
    // the leap to the lens: the soles are lit low from both sides, so every lug and stone stands out
    if (leap > 0 && !gone) {
      key.intensity *= 1 - leap * 0.75;
      scene.environmentIntensity *= 1 - leap * 0.55;
      hemi.intensity *= 1 - leap * 0.55;
      boots[0].meshDict.tread.material.emissiveIntensity = 1 - leap * 0.8;
      sideLamps.forEach((lamp, n) => { lamp.position.set(middle.x + (n ? -12 : 12), 5.5, middle.z + 14); lamp.intensity = (n ? 120 : 230) * leap; });
    }
    // at the very end only the two warm prints are left on the floor, in a lower light
    if (gone) {
      prints.visible = false;
      key.intensity *= 0.45;
      hemi.intensity *= 0.55;
      scene.environmentIntensity *= 0.6;
    }
    floor.mesh.visible = !under;
    mirror.visible = !under && name !== "march" && name !== "giant" && !breath;
    if (name === "march") floor.uniforms.lines.value = 0.6;
    sky.mesh.position.copy(camera.position);
    camera.far = 1400;
    // the city, the march and the storm know where the eye is, and nothing of them stands right before the lens
    camera.updateMatrixWorld();
        city.update(t, {rise: name === "giant" ? smooth(giantSpan.from - 0.3, giantSpan.from + 0.9, t) : 0, middle, camera});
    const wallZ = middleAt(marchSpan.to - 2).z + 27;
    army.update({origin: marchFrom.origin, beat: steps.beatAt(t) - marchFrom.beat, come: marching ? clamp((t - marchSpan.from) / 1.6 + 0.35) : 0, camera, stop: cut.view === "marchWall" ? wallZ - 5 : Infinity});
    wall.group.visible = marching && cut.view === "marchWall";
    if (wall.group.visible) wall.update(wallZ, t - cut.at - 0.3, camera);
    if (storm.group.visible) storm.update(t, {from: fell.from, bang, eye: camera.position, centre: {x: middle.x, z: middle.z, bangX: bangAt.x, bangZ: bangAt.z}});
    facts_.eye = camera.position.y;
    stage.render(t, at.snare * 0.3 + at.drop * 0.5 + (t > END.up - 0.2 && t < END.up + 0.3 ? 0.8 : 0));
  };

  const facts = () => ({
    events: events.map((event) => `${event.name} ${event.from.toFixed(1)}-${event.to.toFixed(1)}`),
    loud: `share ${loud.share.toFixed(2)}: ${loud.spans.map((span) => `${span.from.toFixed(1)}-${span.to.toFixed(1)}`).join(", ")}`,
    breath: [BREATH.from, BREATH.to], end: END,
    moves: steps.moves.map((move) => `${move.name} ${move.from.toFixed(1)}`),
    footfalls: falls.length,
    cuts: cuts.map((cut) => `${cut.view} ${cut.at.toFixed(1)}`),
  });
  // how far a standing sole moves in a fiftieth of a second, the lowest point of the soles, and the eye's height
  const check = (t) => {
    let slide = 0;
    for (const foot of [0, 1]) {
      const a = steps.stateOf(foot, t), b = steps.stateOf(foot, t + 0.02);
      const stands = !a.air && !b.air && !a.slides && !b.slides && a.y < 0.01 && b.y < 0.01 && Math.abs(a.yaw - b.yaw) < 0.002;
      if (stands) slide = Math.max(slide, Math.hypot(a.x - b.x, a.z - b.z));
    }
    return {...facts_, slide};
  };

  return {draw, facts, check};
}
