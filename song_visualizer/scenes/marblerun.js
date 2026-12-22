// A marble run high above a sea of clouds at sunset. Glass marbles race down a white track with bends, spirals, loops and jumps.
// Kicks are drums they land on, snares are rings of light they roll through, high sounds are bars they pass at the edge.
// In the loudest parts a storm comes up, hundreds of marbles flood the track, and a giant one falls from the sky and chases them.
import * as THREE from "three";
import {buildLight, buildSparks, buildStage} from "../kit/stage.js";
import {buildGlassMarbles, buildGlassTowers, buildSunset, SUN} from "../kit/sunset.js";
import {buildTrack, GUTTER} from "../kit/track.js";
import {clamp, mix, smooth} from "../kit/song.js";

const COLOURS = [["#ff7a1a", "#12c8ff"], ["#ff2e63", "#ffd23f"], ["#19e3b1", "#2f6bff"], ["#a24bff", "#ff8ad8"], ["#ffe14d", "#ff4d2e"],
                 ["#35a7ff", "#ffffff"], ["#7dff5a", "#0fb8a4"], ["#ff4fa3", "#6a3dff"]];
const SHOT_BEATS = 8;
const BURST_SHOT_S = 1.6;
const FRIENDS = 9;               // that race beside the first marble
const FLOOD_ROWS = 62;
const FLOOD_ACROSS = 7;
const FLOOD_FROM = -13;          // of the way, behind the first marble
const FLOOD_SIZE = 0.56;
const GIANT = 7;
const GIANT_REST = GUTTER - 1 - GUTTER * Math.cos(1.38) + Math.sqrt(GIANT ** 2 - (GUTTER * Math.sin(1.38)) ** 2);    // it rolls on the two edges
const STOMP_BEATS = 2;           // from one landing of the giant to the next
const HERO_JUMP = 2.5;
const PAD_COLOURS = ["#ff5a1f", "#ffb01f", "#ff2f7d", "#23c8ff"];     // of the four beats of a bar
const TRAIL = 26;                // moments of the way a marble has just come, drawn as a ribbon of light
const TRAIL_STEP_S = 0.024;
const FALL_S = 1.1;
const TOWERS = 150;
const TOWER_STEP = 5;
const BURST = 70;
const UP = new THREE.Vector3(0, 1, 0);

export function buildMarbleRun({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 58, glow: 0.34, glowRadius: 0.45, glowFrom: 1.05, tallWider: 1.35, contrast: 0.75});    // no contact shade: it turns the thin gutter black
  const {scene, camera} = stage;
  const spanList = song.findExtremeSpans().filter((span) => span.to - span.from > 5);
  const pulseList = song.buildPulse();                       // every movement below starts or ends on one of these beats
  const track = buildTrack(song, random, spanList, pulseList);
  // Between two beats something flies up and comes down again. `every` 2 is one jump in two beats, `shift` 0.5 lands between the beats
  const hopAt = (t, {every = 1, shift = 0} = {}) => {
    const {number, share} = track.beatAt(t);
    const place = (number + share) / every + shift;
    const jump = Math.floor(place);
    const up = place - jump;
    const strength = pulseList[clamp((jump + 1) * every - Math.round(shift), 0, pulseList.length - 1)].s;
    return {jump, share: up, lift: 4 * up * (1 - up) * strength};
  };
  const sky = buildSunset();
  scene.add(sky.group, track.group);

  // 1. The light: the sky mirrored in all that is glossy, and a low sun whose shadows follow the camera
  const mirror = new THREE.Scene();
  const mirrorSky = buildSunset();
  mirrorSky.group.children[1].visible = false;
  mirror.add(mirrorSky.group);
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(mirror, 0, 1, 900).texture;
  const fogColour = [new THREE.Color(0.9, 0.42, 0.33), new THREE.Color(0.3, 0.09, 0.32)];
  scene.fog = new THREE.Fog(0xffffff, 190, 640);
  const fill = new THREE.HemisphereLight(0xdfe4ff, 0xffc9b8, 1.3);
  scene.add(fill);
  const sun = new THREE.DirectionalLight(0xffe0c4, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260});
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);
  const sunWay = SUN.clone().setY(0.62).normalize();

  const spot = track.at(0);
  const other = track.at(0);
  const place = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const sizes = new THREE.Vector3();
  const colour = new THREE.Color();
  const back = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const setFrame = (at) => turn.makeBasis(at.r, at.u, back.copy(at.f).negate());

  // A marble on the track: `lane` is its angle across the gutter, `lift` its height above it, `rolled` how far it has turned
  const rollTurn = new THREE.Matrix4();
  const locate = (s, {size, lane = 0, lift = 0, rest = GUTTER - 1}) => {
    track.at(s, other);
    place.copy(other.p).addScaledVector(other.u, rest);
    if (rest === GUTTER - 1) place.addScaledVector(other.r, Math.sin(lane) * (GUTTER - size)).addScaledVector(other.u, -Math.cos(lane) * (GUTTER - size));
    place.addScaledVector(other.u, lift);
  };
  const putMarble = (mesh, index, s, {size, lane = 0, lift = 0, rolled = s / size, lean = 0, rest = GUTTER - 1}) => {
    locate(s, {size, lane, lift, rest});
    setFrame(other).multiply(rollTurn.makeRotationX(-(rolled % (Math.PI * 2)))).multiply(rollTurn.makeRotationZ(lean)).scale(sizes.setScalar(size)).setPosition(place);
    mesh.setMatrixAt(index, turn);
  };

  // 2. The marbles
  const racers = buildGlassMarbles(1 + FRIENDS, sky.light, {detail: 56, steps: 18});
  racers.paint(0, "#ff6a00", "#00d0ff", {ribbons: 3, twist: 2.6, shine: 0.3});
  const friendList = Array.from({length: FRIENDS}, (_, number) => {
    racers.paint(number + 1, ...COLOURS[(number + 1) % COLOURS.length], {ribbons: 2 + (number % 3), twist: 1.5 + random() * 2.5});
    const ahead = number % 2 ? -1 : 1;
    return {away: ahead * (3.4 + number * 1.55), size: 0.6 + random() * 0.25, speed: 0.7 + random() * 0.6, phase: random() * 7, lean: random() * 6,
            high: 1.5 + random() * 1.3, shift: number % 3 === 2 ? 0.5 : 0, laneList: Array.from({length: 16}, () => (random() - 0.5) * 1.5)};
  });
  const heroLanes = Array.from({length: 16}, (_, number) => (number % 2 ? 1 : -1) * (0.12 + random() * 0.3));
  const floodList = Array.from({length: FLOOD_ROWS * FLOOD_ACROSS}, (_, index) => {
    const row = Math.floor(index / FLOOD_ACROSS);
    return {away: FLOOD_FROM + row * FLOOD_SIZE * 2.12 + (random() - 0.5) * 0.2, lane: ((index % FLOOD_ACROSS) - 3 + (row % 2 ? 0.25 : -0.25)) * 0.42, row,
            wait: random() * 2.6, lean: random() * 6, hop: random(), out: [random() - 0.5, 0.3 + random() * 0.9, random() - 0.5]};
  });
  const flood = buildGlassMarbles(floodList.length, sky.light, {detail: 22, steps: 8});
  floodList.forEach((_, index) => flood.paint(index, ...COLOURS[Math.floor(random() * COLOURS.length)], {ribbons: 2 + Math.floor(random() * 2), twist: 2}));
  const giant = buildGlassMarbles(1, sky.light, {detail: 110, steps: 30});
  giant.paint(0, "#ff2448", "#ffb300", {ribbons: 4, twist: 2.2, shine: 0.25});
  const burst = buildGlassMarbles(BURST, sky.light, {detail: 26, steps: 10});
  const burstList = Array.from({length: BURST}, (_, index) => {
    burst.paint(index, index % 2 ? "#ff2448" : "#ffb300", "#ffd9a0", {ribbons: 3, twist: 2, shine: 0.3});
    const [round, high] = [random() * Math.PI * 2, random() * 1.6 - 0.45];
    return {way: new THREE.Vector3(Math.cos(round), high, Math.sin(round)).multiplyScalar(12 + random() * 26), size: 0.5 + random() * 1.7, spin: random() * 9};
  });
  for (const mesh of [racers, flood, giant, burst]) scene.add(mesh);
  for (const mesh of [flood, burst]) mesh.frustumCulled = false;

  // How far behind the first marble the giant rolls: it lands far back and comes closer in waves
  const giantAway = (span, t) => -(36 - 11 * smooth(0, 1, (t - span.from) / Math.max(6, span.to - span.from)) + 3.5 * Math.sin((t - span.from) * 0.9));
  for (const span of spanList) {
    span.landing = pulseList.find((pulse, number) => number % STOMP_BEATS === 0 && pulse.t > span.from + 2)?.t ?? span.from + 2.4;
    span.stompList = pulseList.filter((pulse, number) => number % STOMP_BEATS === 0 && pulse.t > span.landing + 0.1 && pulse.t < span.to - 0.2);
  }

  // 3. What the song's hits do along the track
  const placed = (s, up = 0) => { track.at(s, other); return other.p.clone().addScaledVector(other.u, up); };
  const eventList = [];
  const addSparks = (t, at, colourText, count, speed, life, size) => eventList.push({t, x: at.x, y: at.y, z: at.z, colour: colourText, count, speed, life, size});
  const isLoud = (t) => spanList.some((span) => t > span.from && t < span.to);
  for (const jump of track.jumpList) addSparks(jump.t, placed(jump.to), "#ffb35c", 110, 15, 0.9, 0.6);
  pulseList.forEach((pulse, number) => addSparks(pulse.t, placed(track.placeAt(pulse.t), -0.6), PAD_COLOURS[number % 4], Math.round(18 + pulse.s * 34), 9, 0.55, 0.42));
  // The rings stand on the second and the fourth beat of each bar, where a song has its snare
  const gateList = pulseList.map((pulse, number) => ({t: pulse.t, s: track.placeAt(pulse.t), number}))
    .filter((gate) => gate.number % 2 === 1 && !track.jumpList.some((jump) => gate.s > jump.from - 0.5 && gate.s < jump.to + 1));
  for (const gate of gateList) {
    const at = placed(gate.s, 0.6);
    addSparks(gate.t, at, new THREE.Color().setHSL((gate.number * 0.13) % 1, 1, 0.6), 30, 13, 0.6, 0.45);
    const span = spanList.find((item) => gate.t > item.landing - 2 && gate.t < item.to);
    if (!span) continue;
    for (let t = Math.max(gate.t, span.landing); t < span.to; t += 1 / 60) {
      if (track.placeAt(t) + giantAway(span, t) + GIANT * 0.7 < gate.s) continue;
      gate.smashed = t;
      addSparks(t, placed(gate.s, 4), "#ffe0a0", 150, 24, 1.1, 0.9);
      break;
    }
  }
  for (const span of spanList) {
    addSparks(span.landing, placed(track.placeAt(span.landing) + giantAway(span, span.landing), 1), "#ffb35c", 700, 42, 1.6, 1.4);
    const end = placed(track.placeAt(span.to) + giantAway(span, span.to), GIANT_REST);
    for (const [tint, count, speed] of [["#ffd27a", 1100, 60], ["#ff3a55", 800, 38], ["#ffffff", 400, 85]]) addSparks(span.to, end, tint, count, speed, 2, 1.6);
    span.end = end;
    for (const stomp of span.stompList) addSparks(stomp.t, placed(track.placeAt(stomp.t) + giantAway(span, stomp.t), 1), "#ffc070", 130, 26, 0.9, 0.9);
  }
  const sparks = buildSparks(eventList, random, {drag: 1.8, fall: 11});
  scene.add(sparks);

  // Rings the marbles roll through
  const gates = new THREE.InstancedMesh(new THREE.TorusGeometry(4.5, 0.17, 14, 72), new THREE.MeshBasicMaterial(), Math.max(1, gateList.length));
  const halos = new THREE.InstancedMesh(new THREE.TorusGeometry(4.5, 0.3, 12, 96), buildLight(0xffffff, 0.35), Math.max(1, gateList.length));
  // A coloured pad in the gutter for every beat, seen long before: the first marble lands on it at that very beat
  const padShape = new THREE.CylinderGeometry(GUTTER - 0.13, GUTTER - 0.13, 2.3, 28, 1, true, -0.95, 1.9).rotateX(Math.PI / 2);
  const pads = new THREE.InstancedMesh(padShape, new THREE.MeshPhysicalMaterial({roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide}), pulseList.length);
  pads.receiveShadow = true;
  for (const mesh of [gates, halos, pads]) {
    mesh.frustumCulled = false;
    mesh.setColorAt(0, colour.set(0xffffff));
    scene.add(mesh);
  }

  // The light that falls through each glass marble onto the track: wide and weak while it flies, small and bright where it lands
  const spotLight = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vTint; void main() { vUv = uv - 0.5; vTint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; varying vec3 vTint; void main() { float away = length(vUv) * 2.0; gl_FragColor = vec4(vTint * (smoothstep(1.0, 0.0, away) * 0.5 + smoothstep(0.35, 0.0, away)), 1.0); }"});
  const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), spotLight, 1 + FRIENDS);
  glows.setColorAt(0, colour);
  const trailShape = new THREE.BufferGeometry();
  const trailPlace = new THREE.BufferAttribute(new Float32Array((1 + FRIENDS) * TRAIL * 6), 3);
  const trailColour = new THREE.BufferAttribute(new Float32Array((1 + FRIENDS) * TRAIL * 6), 3);
  trailShape.setAttribute("position", trailPlace).setAttribute("color", trailColour);
  trailShape.setIndex(Array.from({length: 1 + FRIENDS}, (_, marble) => Array.from({length: TRAIL - 1}, (__, step) => {
    const at = (marble * TRAIL + step) * 2;
    return [at, at + 1, at + 2, at + 1, at + 3, at + 2];
  })).flat(2));
  const trails = new THREE.Mesh(trailShape, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, fog: false,
                                                                         blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
  for (const mesh of [glows, trails]) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  // Rings that run outward from a landing, and from the giant's fall and its end
  const waveList = [...track.jumpList.map((jump) => ({t: jump.t, s: jump.to, size: 11, life: 0.55})),
                    ...pulseList.map((pulse) => ({t: pulse.t, s: track.placeAt(pulse.t), size: 4 + pulse.s * 4, life: 0.4})),
                    ...spanList.flatMap((span) => span.stompList.map((stomp) => ({t: stomp.t, s: track.placeAt(stomp.t) + giantAway(span, stomp.t), size: 20, life: 0.6}))),
                    ...spanList.flatMap((span) => [{t: span.landing, s: track.placeAt(span.landing) + giantAway(span, span.landing), size: 30, life: 0.9},
                                                   {t: span.to, at: span.end, size: 130, life: 1.4}])];
  const wave = Array.from({length: 8}, () => new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 128), buildLight(0xffb870, 0.8)));
  scene.add(...wave);

  // 4. What carries the track, and the towers of the equalizer that stand in the clouds
  const wayList = [];
  for (let s = -140; s < track.last - 10; s += 4) wayList.push([s, track.at(s, other).p.clone()]);
  const isFree = (x, z, s, room, below = Infinity) => !wayList.some(([way, p]) => Math.abs(way - s) > room * 1.6 && p.y < below && (p.x - x) ** 2 + (p.z - z) ** 2 < room * room);
  const columnList = [];
  for (let s = -120; s < track.last - 20; s += 22) {
    track.at(s, other);
    if (other.u.y < 0.55 || track.jumpList.some((jump) => s > jump.from - 1 && s < jump.to + 1)) continue;
    if (isFree(other.p.x, other.p.z, s, 6, other.p.y)) columnList.push(other.p.clone().addScaledVector(other.u, -2.05));
  }
  const brass = new THREE.MeshStandardMaterial({color: 0xd9a25a, metalness: 0.9, roughness: 0.28});
  const columns = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.75, 1, 16).translate(0, -0.5, 0), brass, columnList.length);
  const collars = new THREE.InstancedMesh(new THREE.SphereGeometry(0.95, 20, 14), brass, columnList.length);
  columnList.forEach((top, index) => {
    columns.setMatrixAt(index, matrix.compose(top, quaternion.identity(), sizes.set(1, 110, 1)));
    collars.setMatrixAt(index, matrix.compose(top, quaternion, sizes.set(1, 0.7, 1)));
  });
  for (const mesh of [columns, collars]) {
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
  }
  const towerList = [];
  for (let number = 0, s = -100; s < track.last + 60; number += 1, s += TOWER_STEP) {
    track.at(Math.min(s, track.last - 12), other);
    const side = number % 2 ? 1 : -1;
    const away = 46 + random() * 75;
    const flat = Math.hypot(other.f.x, other.f.z) || 1;
    const [x, z] = [other.p.x - (other.f.z / flat) * side * away, other.p.z + (other.f.x / flat) * side * away];
    towerList.push({x, y: track.calmAt(s, 40).y, z, free: isFree(x, z, 1e9, 40), wide: 7 + random() * 7, band: (number * 5) % 48, turn: random() * 0.8, more: random() * 14, tint: random() * 0.55 + 0.9});
  }
  const towers = buildGlassTowers(TOWERS, sky.light);
  scene.add(towers);

  // 5. Lightning of the storm
  const boltList = pulseList.filter((pulse, number) => number % 4 === 1 && isLoud(pulse.t)).map((hit) => {
    const s = track.placeAt(hit.t);
    const base = track.calmAt(s + 110 + random() * 90, 30).clone();
    base.x += (random() - 0.5) * 200;
    base.z += (random() - 0.5) * 200;
    const group = new THREE.Group();
    const addArm = (from, to, wide, parts) => {
      const cornerList = Array.from({length: parts + 1}, (_, number) => from.clone().lerp(to, number / parts)
        .add(new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.4, random() - 0.5).multiplyScalar(number % parts ? 15 : 0)));
      const path = new THREE.CurvePath();
      for (let number = 0; number < parts; number += 1) path.add(new THREE.LineCurve3(cornerList[number], cornerList[number + 1]));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(path, parts * 3, wide, 5), new THREE.MeshBasicMaterial({color: new THREE.Color(5, 5, 9), fog: false})));
      return cornerList;
    };
    const cornerList = addArm(base.clone().setY(base.y + 190), base.clone().setY(base.y - 60), 0.55, 13);
    for (const from of [4, 7]) addArm(cornerList[from], cornerList[from].clone().add(new THREE.Vector3((random() - 0.5) * 90, -70, (random() - 0.5) * 90)), 0.28, 6);
    scene.add(group);
    return {t: hit.t, group};
  });

  // 6. The camera: another view every eight beats
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatStart = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  for (const span of spanList) beatStart.push(findBeat(span.from), findBeat(span.to + BURST_SHOT_S));
  beatStart.sort((one, two) => one - two);
  // The view that sees the giant burst stays until it is over
  const shotStart = beatStart.filter((t) => !spanList.some((span) => t > span.to - 2.5 && t < findBeat(span.to + BURST_SHOT_S) - 0.01));
  let calm = [];
  let wild = [];
  const shotList = shotStart.filter((t, number) => !number || t - shotStart[number - 1] > 0.9).map((t) => {
    if (!calm.length) calm = ["chase", "side", "front", "low", "wide", "round"].map((name) => [random(), name]).sort().map(([, name]) => name);
    if (!wild.length) wild = ["flee", "above", "beside", "low"];
    const span = spanList.find((item) => t >= item.from - 0.4 && t < item.to - 0.5);
    const name = span ? (t < span.from + 0.4 ? "sky" : wild.shift()) : calm.shift();
    return {t, name, side: random() < 0.5 ? -1 : 1};
  });  const look = new THREE.Vector3();
  const beside = new THREE.Vector3();
  const eye = camera.position;
  const VIEWS = {
    chase: (s) => { track.calmAt(s - 10.5, 8, eye).addScaledVector(UP, 6.4); track.calmAt(s + 11, 10, look); },
    low: (s) => { track.at(s - 6.4, spot); eye.copy(spot.p).addScaledVector(spot.u, 2.4 + track.liftAt(s) * 0.6); camera.up.copy(spot.u);
                  track.at(s + 7, spot); look.copy(spot.p).addScaledVector(spot.u, 1); },
    side: (s, shot, away) => { track.calmAt(s + 6 - away, 8, eye).addScaledVector(beside, shot.side * 8.5).addScaledVector(UP, 7.6); track.calmAt(s + 0.8, 3, look); },
    front: (s, shot) => { track.at(s + 9.5, spot); eye.copy(spot.p).addScaledVector(spot.u, 3.1).addScaledVector(spot.r, shot.side * 1.6); track.calmAt(s - 3, 5, look).addScaledVector(UP, 0.4); },
    wide: (s, shot, away) => { track.calmAt(s + 13 - away * 1.5, 14, eye).addScaledVector(beside, shot.side * 12).addScaledVector(UP, 8.5); track.calmAt(s + 2.5, 8, look); },
    round: (s, shot, away) => { const at = shot.side * (0.6 + away * 0.32); track.calmAt(s, 4, look);
                                eye.copy(look).addScaledVector(beside, Math.cos(at) * 11).addScaledVector(spot.f, Math.sin(at) * 11).addScaledVector(UP, 5.4); },
    sky: (s) => { track.calmAt(s + 17, 8, eye).addScaledVector(UP, 4); track.calmAt(s - 16, 8, look).addScaledVector(UP, 13); },
    flee: (s, shot) => { track.at(s + 14, spot); eye.copy(track.calmAt(s + 14, 5)).addScaledVector(UP, 5.2).addScaledVector(spot.r, shot.side * 2); track.calmAt(s - 17, 8, look).addScaledVector(UP, 4.5); },
    above: (s) => { track.calmAt(s - 62, 14, eye).addScaledVector(UP, 25); track.calmAt(s + 6, 14, look); },
    beside: (s, shot, away) => { track.calmAt(s + 6 - away, 14, eye).addScaledVector(beside, shot.side * 25).addScaledVector(UP, 19); track.calmAt(s - 12, 14, look).addScaledVector(UP, 2); },
  };

  function placeCamera(t, now, first, storm) {
    const shot = shotList.findLast((item) => item.t <= t) ?? shotList[0];
    const loop = track.isLoopNear(first, 6, 3);
    camera.up.copy(UP);
    camera.fov = shot.name === "low" ? 72 : shot.name === "flee" || shot.name === "sky" ? 66 : 58;
    track.at(first, spot);
    beside.set(-spot.f.z, 0, spot.f.x).normalize();
    if (loop && shot.name !== "low") {                          // from beside, so the whole loop is seen
      const middle = track.at((loop.from + loop.to) / 2, other).p.clone();
      const start = track.at(loop.from - 2, other);
      look.copy(start.p).add(middle).multiplyScalar(0.5);
      beside.set(-start.f.z, 0, start.f.x).normalize();
      eye.copy(look).addScaledVector(beside, -loop.side * 21).addScaledVector(start.f, 9 - (first - loop.from) * 0.12).addScaledVector(UP, 2.5);
      look.lerp(track.at(first, other).p, 0.3);
    } else VIEWS[shot.name](first, shot, t - shot.t);
    const shake = storm * (now.kick * 0.3 + 0.05) + spanList.reduce((sum, span) => sum + [span.landing, span.to].reduce((more, hit) => more + (t > hit ? Math.exp(-(t - hit) * 2.6) * 1.1 : 0), 0)
                  + span.stompList.reduce((more, stomp) => more + (t > stomp.t ? Math.exp(-(t - stomp.t) * 6) * 0.7 : 0), 0), 0);
    camera.fov *= 1 - 0.05 * now.kick * (1 + storm * 0.6);        // a short push forward at each beat
    eye.x += Math.sin(t * 47) * shake * 0.5;
    eye.y += Math.sin(t * 61 + 1) * shake * 0.5;
    camera.lookAt(look);
  }

  // Where one of the ten marbles is: it takes off at a beat and comes down at the next, on another lane
  const racerTints = [0, ...friendList.keys()].map((_, number) => (number ? COLOURS[number % COLOURS.length] : ["#ff6a00", "#00d0ff"]).map((text) => new THREE.Color(text)));
  function racerAt(t, number) {
    const friend = friendList[number - 1];
    const {jump, share, lift} = hopAt(t, {shift: friend?.shift ?? 0});
    const lanes = friend?.laneList ?? heroLanes;
    const s = track.placeAt(t) + (friend ? friend.away + Math.sin(song.read(song.travelled, t) * friend.speed + friend.phase) * 1.1 : 0);
    const laneAt = (place) => lanes[((place % 16) + 16) % 16];
    return {s, size: friend?.size ?? 1, lean: friend?.lean ?? 0, lane: mix(laneAt(jump), laneAt(jump + 1), smooth(0, 1, share)),
            lift: Math.max(track.liftAt(s), lift * (friend?.high ?? HERO_JUMP))};
  }

  function drawMarbles(t, now, first) {
    const span = spanList.find((item) => t >= item.from && t < item.to + 3);
    for (let number = 0; number <= FRIENDS; number += 1) {
      const isGone = number > 0 && span && t < span.to;                    // the flood takes the others' place
      const racer = racerAt(t, number);
      putMarble(racers, number, racer.s, racer);
      if (isGone) racers.setMatrixAt(number, hidden);
      racers.shine(number, 0.08 + (number ? 0.3 : 0.6) * now.kick);

      // Its light on the track, and the ribbon that shows the way it came
      const [tint, second] = [racerTints[number][0], racerTints[number][1]];
      setFrame(other).multiply(rollTurn.makeRotationZ(racer.lane)).scale(sizes.setScalar(racer.size * (1.25 + racer.lift * 0.3)));
      place.copy(other.p).addScaledVector(other.u, GUTTER - 1).addScaledVector(other.r, Math.sin(racer.lane) * (GUTTER - 0.1)).addScaledVector(other.u, -Math.cos(racer.lane) * (GUTTER - 0.1));
      glows.setMatrixAt(number, isGone || track.liftAt(racer.s) > 0 ? hidden : turn.setPosition(place));
      glows.setColorAt(number, colour.copy(tint).multiplyScalar(0.9 / (1 + racer.lift * 1.3)));
      for (let step = 0; step < TRAIL; step += 1) {
        const before = racerAt(Math.max(0, t - step * TRAIL_STEP_S), number);
        locate(before.s, before);
        const left = 1 - step / (TRAIL - 1);
        const wide = before.size * 0.62 * left;
        const at = (number * TRAIL + step) * 2;
        trailPlace.setXYZ(at, place.x + other.r.x * wide, place.y + other.r.y * wide, place.z + other.r.z * wide);
        trailPlace.setXYZ(at + 1, place.x - other.r.x * wide, place.y - other.r.y * wide, place.z - other.r.z * wide);
        colour.copy(tint).lerp(second, 1 - left).multiplyScalar(isGone ? 0 : left * left * (number ? 0.45 : 0.8));
        trailColour.setXYZ(at, colour.r, colour.g, colour.b);
        trailColour.setXYZ(at + 1, colour.r, colour.g, colour.b);
      }
    }
    racers.finish();
    glows.instanceMatrix.needsUpdate = glows.instanceColor.needsUpdate = trailPlace.needsUpdate = trailColour.needsUpdate = true;

    flood.visible = giant.visible = burst.visible = Boolean(span);
    if (!span) return;
    const [end, since] = [Math.min(t, span.to), t - span.to];
    const endFirst = track.placeAt(end);
    const endSpeed = (track.placeAt(span.to) - track.placeAt(span.to - 0.1)) * 10;
    const crowdLift = hopAt(end).lift;
    floodList.forEach((marble, index) => {
      const age = t - span.from - marble.wait * 0.8;
      const s = endFirst + marble.away + 0.45 * Math.sin(t * 0.9 + marble.row * 0.23);
      if (age < -0.02 || (Math.abs(marble.away) < 1.7 && Math.abs(marble.lane) < 0.75)) { flood.setMatrixAt(index, hidden); return; }
      const fall = age < FALL_S ? 55 * (1 - (age / FALL_S) ** 2) : crowdLift * (0.2 + marble.hop * marble.hop * 3.2);   // the whole crowd jumps at each beat
      putMarble(flood, index, s, {size: FLOOD_SIZE, lane: marble.lane + 0.06 * Math.sin(t * 2 + marble.hop * 7), lift: track.liftAt(s) + fall, lean: marble.lean});
      if (since > 0) {
        track.at(s, other);
        flood.getMatrixAt(index, matrix);
        place.setFromMatrixPosition(matrix).addScaledVector(other.f, endSpeed * since);
        place.x += marble.out[0] * 34 * since;
        place.y += marble.out[1] * 22 * since - 16 * since * since;
        place.z += marble.out[2] * 34 * since;
        flood.setMatrixAt(index, matrix.setPosition(place));
      }
      flood.shine(index, now.kick * 0.3);
    });
    flood.finish();

    const fallen = t - span.landing;
    const giantS = track.placeAt(t) + giantAway(span, t);
    const drop = fallen < 0 ? 150 * clamp(-fallen / 1.5) ** 1.3 : hopAt(t, {every: STOMP_BEATS}).lift * 9;
    giant.visible = since < 0 && fallen > -1.5;
    putMarble(giant, 0, giantS, {size: GIANT, rest: GIANT_REST, lift: drop, lean: 0.5});
    giant.shine(0, 0.15 + now.kick * 0.5 + smooth(-1.6, 0, since) * 1.6);
    giant.finish();
    burst.visible = since >= 0;
    burstList.forEach((piece, index) => {
      const reach = (1 - Math.exp(-1.1 * Math.max(0, since))) / 1.1;
      place.copy(span.end).addScaledVector(piece.way, reach * 1.5);
      place.y -= 9 * since * since;
      matrix.makeRotationFromEuler(new THREE.Euler(since * piece.spin, piece.spin, since * 3)).scale(sizes.setScalar(piece.size)).setPosition(place);
      burst.setMatrixAt(index, matrix);
    });
    burst.finish();
  }

  function drawAlong(t, now, first) {
    gateList.forEach((gate, index) => {
      track.at(gate.s, other);
      const isAtCamera = Math.abs(place.copy(eye).sub(other.p).dot(other.f)) < 5.5 && place.length() < 14;     // it would be a band across the picture
      const near = Math.abs(gate.s - first) < 330 && !(t >= gate.smashed) && !isAtCamera;
      const hit = t >= gate.t ? Math.exp(-(t - gate.t) * 4) : 0;
      if (near) {
        track.at(gate.s, other);
        setFrame(other).scale(sizes.setScalar(1 + hit * 0.3)).setPosition(place.copy(other.p).addScaledVector(other.u, 0.9));
      }
      gates.setMatrixAt(index, near ? turn : hidden);
      halos.setMatrixAt(index, near ? turn : hidden);
      colour.setHSL((gate.number * 0.13) % 1, 1, 0.55);
      gates.setColorAt(index, colour.multiplyScalar(0.9 + hit * 2.4 + now.snare * 0.2));
      halos.setColorAt(index, colour.multiplyScalar(0.12 + hit * 0.3));
    });
    pulseList.forEach((pulse, number) => {
      const s = track.placeAt(pulse.t);
      const near = s > first - 90 && s < first + 260;
      const hit = t >= pulse.t ? Math.exp(-(t - pulse.t) * 5) * (0.4 + pulse.s * 0.6) : 0;
      if (near) {
        track.at(s, other);
        setFrame(other).setPosition(place.copy(other.p).addScaledVector(other.u, GUTTER - 1 - hit * 0.12));
      }
      pads.setMatrixAt(number, near ? turn : hidden);
      pads.setColorAt(number, colour.set(PAD_COLOURS[number % 4]).multiplyScalar(0.55 + hit * 7));
    });
    for (const mesh of [gates, halos, pads]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }

    const aliveList = waveList.filter((item) => t >= item.t && t < item.t + item.life);
    wave.forEach((ring, index) => {
      const item = aliveList[index];
      ring.visible = Boolean(item);
      if (!item) return;
      const share = (t - item.t) / item.life;
      ring.scale.setScalar(2 + item.size * (1 - (1 - share) ** 2.4));
      if (item.at) {
        ring.position.copy(item.at);
        ring.quaternion.copy(camera.quaternion);
      } else {
        track.at(item.s, other);
        ring.position.copy(other.p);
        ring.quaternion.setFromUnitVectors(back.set(0, 0, 1), other.u);
      }
      ring.material.opacity = 0.85 * (1 - share) ** 1.6;
    });
  }

  return {draw(t, heard) {
    const first = track.placeAt(t);
    const pulse = pulseList[track.beatAt(t).number];
    const age = pulse ? t - pulse.t : 9;
    const now = {...heard, kick: pulse ? pulse.s * Math.exp(-age * 6) : 0};     // every light and shake follows the same beat as the jumps
    const storm = spanList.reduce((most, span) => Math.max(most, smooth(span.from - 0.6, span.from + 1.4, t) * smooth(span.to + 2.2, span.to + 0.1, t)), 0);
    const bolt = boltList.reduce((most, item) => {
      const age = t - item.t;
      item.group.visible = age >= 0 && age < 0.3 && !(age > 0.09 && age < 0.14);
      return Math.max(most, age >= 0 ? Math.exp(-age * 7) : 0);
    }, 0);

    // 1. The marbles, and what stands along the track
    drawMarbles(t, now, first);
    placeCamera(t, now, first, storm);
    drawAlong(t, now, first);
    sparks.show(t);
    const edge = track.edgeLight.uniforms;
    edge.first.value = first;
    edge.kick.value = pulse?.s ?? 0;
    edge.age.value = age;
    edge.storm.value = storm;
    for (let number = 0; number < edge.bands.value.length; number += 1) edge.bands.value[number] = song.bandAt(t, number / (edge.bands.value.length - 1));

    // 2. The towers near the camera
    const from = clamp(Math.floor((first + 100 - 130) / TOWER_STEP), 0, Math.max(0, towerList.length - TOWERS));
    for (let number = 0; number < TOWERS; number += 1) {
      const tower = towerList[from + number];
      if (!tower?.free) { towers.set(number, 0, 0, 0, 0, 0); continue; }
      const value = song.bandAt(t, tower.band / 47);
      const high = 116 + tower.more * 2.6;                      // its lower half stands in the clouds
      towers.set(number, tower.x, tower.y - 122, tower.z, tower.wide, high, {turn: tower.turn, level: 0.52 + clamp(value ** 1.5 * 0.4 + now.kick * 0.12) * 0.94, tint: tower.tint, shine: value * 0.6 + now.kick * 0.5});
    }
    towers.finish();

    // 3. The sky, the light and the mist
    sky.show(t, camera, track.calmAt(first, 60).y - 72, {storm, bolt: bolt * storm, beat: now.kick});
    scene.fog.color.copy(fogColour[0]).lerp(fogColour[1], storm);
    scene.environmentIntensity = mix(0.75, 0.5, storm) + bolt * storm * 0.8;
    sun.intensity = mix(3, 1.1, storm);
    fill.intensity = mix(1.3, 0.45, storm) + bolt * storm * 2;
    track.calmAt(first + 4, 8, sun.target.position);
    sun.position.copy(sun.target.position).addScaledVector(sunWay, 120);
    stage.render(t, storm * now.kick * 0.35 + spanList.reduce((most, span) => Math.max(most, t >= span.to ? Math.exp(-(t - span.to) * 3) : 0), 0));
  }};
}
