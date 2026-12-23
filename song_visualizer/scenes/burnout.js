// Three motorcycles race through an empty city at night, their wheels rings of fire, their burning tracks left on the road for the rest of the
// song. The city catches the rhythm: flame bars on the kerbs, lit floors and loudspeakers are the equalizer, lamps and signs light as the race
// passes. In the choruses the road lifts into waves, a corkscrew and a loop. In the three loudest parts, in an order `random` picks, comes one
// event each: up a skyscraper and over the clouds (kit/burnout-tower.js), a dragon of fire (kit/burnout-dragon.js), the street rolling up into
// a tube (kit/burnout-street.js). At the end the machines stand on a roof at first light (kit/burnout-roof.js).
//
// Every picture is a function of the time alone, so any second can be drawn by itself.
import * as THREE from "three";
import {buildCity, BANDS} from "../kit/burnout-city.js";
import {buildDragonEvent} from "../kit/burnout-dragon.js";
import {buildSmoke, buildWheelFire, glowing, NOISE} from "../kit/burnout-fire.js";
import {buildEnvironment} from "../kit/burnout-light.js";
import {buildMachine, REAR_Z, FRONT_Z, WHEEL} from "../kit/burnout-machine.js";
import {buildRider} from "../kit/burnout-rider.js";
import {buildAsphalt, buildCourse, buildMirror, buildTracks, HALF, headingAt} from "../kit/burnout-road.js";
import {buildRoofEvent} from "../kit/burnout-roof.js";
import {buildStreetEvent} from "../kit/burnout-street.js";
import {buildTowerEvent} from "../kit/burnout-tower.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const RATE = 60;
const LANES = [-3.3, 0, 3.3];
const GAPS = [-5, 0, 5];
const SHOT_BEATS = 8;
const RAMP_LONG = 26;               // of the flight
const RAMP_UP = 7;                  // of the ramp before it
const RAMP_HIGH = 1.35;
const EVENT_SHARE = 0.95;
const PIVOT = new THREE.Vector3(0, 0, REAR_Z);

const MOODS = {
  // Each part has one strong light and a second one against it; the houses keep their own colours under both
  blue: {sky: 0x071034, low: 0x26386e, fog: 0x121d3c, thick: 0.0058, key: 0xa8c0ff, keyPower: 2, rim: 0x3fa0ff, tint: 0x1f7bff, other: 0x8a4bff, lamp: 0xffb060, stone: 0x141728},
  orange: {sky: 0x050c28, low: 0x1c3a72, fog: 0x0d1c40, thick: 0.0064, key: 0x7ea2ff, keyPower: 1.8, rim: 0xff8a20, tint: 0xff8a14, other: 0x2a70ff, lamp: 0xff8c1c, stone: 0x151620},        // sodium lamps, blue shadow
  pink: {sky: 0x04161a, low: 0x125a48, fog: 0x0c342c, thick: 0.0095, key: 0x9ae0c8, keyPower: 1.9, rim: 0xff3aa8, rimPower: 0.55, tint: 0xff2a94, other: 0x30ffc0, lamp: 0xb8ffe4, stone: 0x10201c},        // pink signs in green fog
  green: {sky: 0x041a1c, low: 0x146a52, fog: 0x0a2c2a, thick: 0.0072, key: 0xbadcff, keyPower: 1.7, rim: 0xffa030, tint: 0x20ff9a, other: 0xd0ff40, lamp: 0xffa848, stone: 0x0f1b1a},
  white: {sky: 0x080a10, low: 0x3a4254, fog: 0x141820, thick: 0.0062, key: 0xf0f4ff, keyPower: 2.8, rim: 0xc8dcff, tint: 0x90c8ff, other: 0xffffff, lamp: 0xe8f0ff, stone: 0x121418, storm: 1},        // white lightning on wet black
  red: {sky: 0x2c0308, low: 0xd8341a, fill: 0x46608c, fog: 0x2a141c, thick: 0.0046, key: 0xb4d4ff, keyPower: 2.8, rim: 0xff3a20, rimPower: 0.5, tint: 0x40c8ff, other: 0x60a0ff, lamp: 0xc8ecff, stone: 0x16141c},        // red sky behind cold lamps
  gold: {sky: 0x2a3a78, low: 0xffa85a, fog: 0x8a5a60, thick: 0.0032, key: 0xffb060, keyPower: 3.6, rim: 0x6a90ff, tint: 0xffb030, other: 0xfff0b0, lamp: 0xffd090, stone: 0x2a2228, sun: 1},
};
const MOOD_ORDER = ["blue", "blue", "orange", "pink", "pink", "green", "white", "pink", "red", "blue", "red", "red", "orange", "gold"];

function buildSky() {
  const uniforms = {sky: {value: new THREE.Color()}, low: {value: new THREE.Color()}, now: {value: 0}, flash: {value: 0}, sun: {value: 0}, sunWay: {value: new THREE.Vector3(0.1, 0.12, 1).normalize()}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 sky, low, sunWay; uniform float now, flash, sun; varying vec3 at;
      ${NOISE}
      void main() {
        vec3 way = normalize(at);
        float up = clamp(way.y, 0.0, 1.0);
        vec3 colour = mix(low, sky, pow(up, 0.42));
        colour = mix(colour, low * 0.35, clamp(-way.y * 4.0, 0.0, 1.0));
        vec2 over = way.xz / (abs(way.y) + 0.16);
        float cloud = torn(over * 1.4 + vec2(now * 0.02, 0.0)) * 0.65 + torn(over * 4.0) * 0.35;
        float body = smoothstep(0.45, 0.78, cloud) * smoothstep(0.02, 0.2, way.y);
        colour = mix(colour, low * 0.55 + sky * 0.3, body * 0.65);
        colour += low * smoothstep(0.62, 0.45, cloud) * body * 0.5;
        float star = step(0.9965, chance2(floor(vec2(atan(way.x, way.z) * 260.0, way.y * 260.0))));
        colour += star * (1.0 - body) * smoothstep(0.15, 0.45, way.y) * (1.0 - sun) * 0.6;
        colour += vec3(0.6, 0.72, 1.0) * flash * (0.15 + body * 1.2) * smoothstep(0.35, 0.75, torn(over * 0.6 + floor(now * 3.0)));
        float near_ = max(dot(way, sunWay), 0.0);
        colour += sun * (vec3(1.0, 0.55, 0.22) * pow(near_, 12.0) * 0.7 + vec3(2.6, 1.7, 0.8) * smoothstep(0.9993, 0.9996, near_));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.uniforms = uniforms;

  return mesh;
}

export function buildBurnout({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 50, glow: 0.34, glowRadius: 0.45, glowFrom: 0.93, tallWider: 1.38, contrast: 0.34});
  const {scene, camera, isTall} = stage;
  scene.fog = new THREE.FogExp2(0x17213f, 0.006);
  const size = renderer.getSize(new THREE.Vector2());

  // 0. The beat
  const pulseList = song.buildPulse();
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.47;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const beatPower = (t) => { const beat = beatAt(t); return beat.power * Math.exp(-beat.age * 6); };

  // 1. The events: the three loudest of the long loudest parts, one in each
  const spanList = song.findExtremeSpans(EVENT_SHARE).filter(({from, to}) => to - from >= 10);
  const loudOf = ({from, to}) => {
    let sum = 0;
    for (let t = from; t < to; t += 0.2) sum += song.read(song.loudness, t);
    return sum / ((to - from) / 0.2);
  };
  const eventSpans = [...spanList].sort((one, two) => loudOf(two) - loudOf(one)).slice(0, 3).sort((one, two) => one.from - two.from)
    .map((span) => {
      const from = findBeat(span.from);
      return {from, to: findBeat(from + Math.min(14, Math.max(10, span.to - span.from)))};
    });
  const names = ["tower", "dragon", "street"].map((name) => [random(), name]).sort().map(([, name]) => name);
  const roofFrom = findBeat(song.parts.at(-1).t);

  // 2. How far the race has come
  const wayList = [0];
  for (let step = 1; step <= (song.seconds + 8) * RATE; step += 1) {
    const t = Math.min(step / RATE, song.seconds - 0.1);
    const speed = (19 + 30 * clamp(song.read(song.intensity, t))) * (0.93 + 0.3 * beatPower(t)) * mix(0.6, 1, smooth(0, 14, t));
    wayList.push(wayList.at(-1) + speed / RATE);
  }
  const wayAt = (t) => {
    const place = clamp(t * RATE, 0, wayList.length - 2);
    const low = Math.floor(place);
    return mix(wayList[low], wayList[low + 1], place - low) + 40;
  };
  const speedAt = (t) => (wayAt(t + 0.15) - wayAt(t - 0.15)) / 0.3;

  // 3. Where each rider is beside the others: in turn one overtakes, then two change their lines
  const keyList = [{t: 0, lane: [0, 1, 2], gap: [1, 2, 0]}];
  pulseList.filter((_, number) => number && number % SHOT_BEATS === 4).forEach(({t}, step) => {
    const last = keyList.at(-1);
    const next = {t, lane: [...last.lane], gap: [...last.gap]};
    const one = Math.floor(random() * 3);
    const two = (one + 1 + Math.floor(random() * 2)) % 3;
    const list = step % 2 ? next.lane : next.gap;
    [list[one], list[two]] = [list[two], list[one]];
    keyList.push(next);
  });
  const sideAt = (rider, t) => {
    let place = keyList.findLastIndex((key) => key.t <= t);
    if (place < 0) place = 0;
    const one = keyList[place];
    const two = keyList[place + 1] ?? one;
    const share = two === one ? 0 : smooth(0, 1, (t - one.t) / (two.t - one.t));
    return {across: mix(LANES[one.lane[rider]], LANES[two.lane[rider]], share) + Math.sin(t * 0.9 + rider * 2.1) * 0.4,
            gap: mix(GAPS[one.gap[rider]], GAPS[two.gap[rider]], share) + Math.sin(t * 1.3 + rider * 4) * 0.5};
  };

  // 4. Where the road lifts: in the loud parts that hold no event, higher each time
  const isEventTime = (from, to) => eventSpans.some((span) => from < span.to && to > span.from);
  const loudParts = song.parts.map((part, place) => ({from: part.t, to: song.parts[place + 1]?.t ?? song.seconds, level: part.level}))
    .filter(({from, to, level}) => level > 0.67 && to - from > 8 && !isEventTime(from, to) && to < roofFrom + 1);
  const liftKinds = [["wave", 7], ["screw", 9], ["loop", 14], ["wave", 22], ["screw", 26]];
  const liftList = [];
  let liftNumber = 0;
  for (const part of loudParts) {
    const pieces = part.to - part.from > 18 ? 2 : 1;
    for (let piece = 0; piece < pieces; piece += 1) {
      const long = (part.to - part.from) / pieces;
      const from = part.from + piece * long + 0.8;
      const [kind, high] = liftKinds[liftNumber++ % liftKinds.length];
      liftList.push({from: wayAt(from), long: wayAt(from + long - 1.6) - wayAt(from), kind, high, fromT: from, toT: from + long - 1.6});
    }
  }
  const course = buildCourse(wayAt(song.seconds) + 900, liftList);

  // Ramps: now and then, on a flat part of the road
  const rampList = [];
  for (let t = 9; t < roofFrom - 4; t += 1) {
    const s = wayAt(findBeat(t));
    const isFlat = !liftList.some((lift) => s > lift.from - 40 && s < lift.from + lift.long + 20);
    if (isFlat && !isEventTime(t - 2, t + 3) && (!rampList.length || t - rampList.at(-1).t > 11)) rampList.push({t: findBeat(t), s: s + 6});
  }
  const jumpAt = (s) => {
    for (const ramp of rampList) {
      // Up the ramp first, then off its lip and down again
      const climb = (s - ramp.s) / RAMP_UP + 1;
      if (climb > 0 && climb <= 1) return {high: climb * RAMP_HIGH, pitch: Math.atan(RAMP_HIGH / RAMP_UP) * smooth(0, 0.25, climb), air: false};
      const share = (s - ramp.s) / RAMP_LONG;
      if (share > 0 && share < 1) {
        return {high: (1 - share) * RAMP_HIGH + 4 * share * (1 - share) * 2.7, pitch: Math.atan((4 * (1 - 2 * share) * 2.7 - RAMP_HIGH) / RAMP_LONG), air: true};
      }
    }
    return {high: 0, pitch: 0, air: false};
  };

  // Lifted front wheels: on a strong snare now and then, one rider
  const wheelieList = song.pickHits(song.snares, 7, 0.35).map(({t}) => ({t, rider: Math.floor(random() * 3)}));
  // Braking: just before the song jumps, and where it falls back
  const brakeList = song.parts.slice(1).filter((part, place) => part.level < song.parts[place].level - 0.03).map((part) => part.t);

  const readPlace = (rider, t) => {
    const {across, gap} = sideAt(rider, t);
    const s = wayAt(t) + gap - 0.7;                    // where the rear wheel touches
    return {s, across, isDown: jumpAt(s).high === 0 && !isEventTime(t, t) && t < roofFrom};
  };

  // 5. The city, the road and the tracks
  const passed = (s) => {
    let low = 0;
    let high = wayList.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (wayList[middle] + 40 < s + 26) low = middle + 1; else high = middle;
    }
    const t = low / RATE;
    return low >= wayList.length - 2 ? 1e4 : t <= 0.1 ? (s < 160 ? findBeat(1 + s / 40) : findBeat(5)) : findBeat(t);
  };
  const world = new THREE.Group();
  const asphalt = buildAsphalt(course);
  // The city grows lighter chorus by chorus, from a dark start to a festival of light
  const chorusList = song.parts.filter((part) => part.level > 0.67).map((part) => part.t);
  const festivalAt = (t) => chorusList.reduce((sum, start) => sum + smooth(start, start + 2.5, t), 0) / chorusList.length;
  const city = buildCity(course, random, passed, size.y, chorusList);
  const tracks = buildTracks(course, roofFrom, readPlace);
  world.add(asphalt, city, tracks);
  scene.add(world);

  // The ramps themselves
  const rampSkin = new THREE.MeshStandardMaterial({color: 0x3a3c46, metalness: 0.85, roughness: 0.3});
  const rampShape = new THREE.BufferGeometry();
  const [wide, long, up] = [HALF - 0.8, RAMP_UP, RAMP_HIGH];
  const corners = [[-wide, 0, -long], [wide, 0, -long], [-wide, up, 0], [wide, up, 0], [-wide, 0, 0], [wide, 0, 0]].map((spot) => new THREE.Vector3(...spot));
  rampShape.setFromPoints([0, 2, 1, 1, 2, 3, 4, 2, 0, 1, 3, 5, 2, 4, 5, 2, 5, 3].map((index) => corners[index]));
  rampShape.computeVertexNormals();
  const stripes = new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 0.8, 0.08)});
  const basis = new THREE.Matrix4();
  const sideWay = new THREE.Vector3();
  const faceAlong = (object, frame) => object.quaternion.setFromRotationMatrix(basis.makeBasis(sideWay.crossVectors(frame.up, frame.ahead), frame.up, frame.ahead));
  for (const ramp of rampList) {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(rampShape, rampSkin));
    for (let number = 0; number < 4; number += 1) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(wide * 2, 0.02, number ? 0.07 : 0.16), stripes);
      bar.position.set(0, up * (1 - number * 0.26) + 0.03, -number * 0.26 * long);
      bar.rotation.x = -Math.atan(up / long);
      group.add(bar);
    }
    const frame = course.frame(ramp.s);
    group.position.copy(frame.spot);
    faceAlong(group, frame);
    world.add(group);
  }

  // The green tunnel: arches of light over the road
  const archParts = song.parts.map((part, place) => ({from: part.t, to: song.parts[place + 1]?.t ?? song.seconds, mood: MOOD_ORDER[place % MOOD_ORDER.length]})).filter((part) => part.mood === "green");
  const archSpots = [];
  const isInLoop = (s) => liftList.some((lift) => lift.kind === "loop" && s > lift.from && s < lift.from + lift.long);
  for (const part of archParts) for (let s = wayAt(part.from) + 10; s < wayAt(part.to); s += 9) if (!isInLoop(s)) archSpots.push(s);
  const archSkin = new THREE.MeshStandardMaterial({color: 0x16302c, metalness: 0.8, roughness: 0.3});
  const archGlow = new THREE.MeshBasicMaterial({color: new THREE.Color(0.25, 1.6, 0.8)});
  const arches = new THREE.InstancedMesh(new THREE.TorusGeometry(HALF + 1.6, 0.42, 8, 40, Math.PI), archSkin, Math.max(1, archSpots.length));
  const archLines = new THREE.InstancedMesh(new THREE.TorusGeometry(HALF + 1.15, 0.07, 6, 48, Math.PI), archGlow, Math.max(1, archSpots.length));
  const holder = new THREE.Object3D();
  archSpots.forEach((s, index) => {
    const frame = course.frame(s);
    holder.position.copy(frame.spot);
    faceAlong(holder, frame);
    holder.updateMatrix();
    arches.setMatrixAt(index, holder.matrix);
    archLines.setMatrixAt(index, holder.matrix);
  });
  arches.count = archLines.count = archSpots.length;
  arches.frustumCulled = archLines.frustumCulled = false;
  world.add(arches, archLines);

  // 6. The machines and their riders
  const sparkList = [];
  const riders = [0, 1, 2].map((number) => {
    const machine = buildMachine(number, random);
    const rider = buildRider(number, random);
    machine.body.add(rider.group);
    const fire = buildWheelFire([[WHEEL, REAR_Z], [WHEEL, FRONT_Z]], machine.hotList);
    machine.group.add(fire);
    machine.group.matrixAutoUpdate = true;
    scene.add(machine.group);
    const light = new THREE.PointLight(0xff7a20, 0, 16, 1.6);
    scene.add(light);
    return {machine, rider, fire, light, state: {spot: new THREE.Vector3(), quaternion: new THREE.Quaternion(), ahead: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0), right: new THREE.Vector3(-1, 0, 0)}};
  });
  // Sparks from under the rear wheels on the beats, and from a knee in a hard curve
  const spot = new THREE.Vector3();
  const leanOf = (rider, t) => {
    const s = wayAt(t) + sideAt(rider, t).gap;
    const bend = (headingAt(course.groundAt(s + 9)) - headingAt(course.groundAt(s - 9))) / 18;
    const sideSpeed = (sideAt(rider, t + 0.35).across - 2 * sideAt(rider, t).across + sideAt(rider, t - 0.35).across) / 0.1225;
    return clamp(-Math.atan(speedAt(t) ** 2 * bend / 14) + Math.atan(sideSpeed / 7), -0.86, 0.86);
  };
  for (const [number, {t, s}] of pulseList.entries()) {
    if (isEventTime(t, t) || t > roofFrom) continue;
    for (let rider = 0; rider < 3; rider += 1) {
      const place = readPlace(rider, t);
      if (!place.isDown) continue;
      course.place(place.s - 1.0, place.across, 0.15, spot);
      const frame = course.frame(place.s);
      const drift = frame.ahead.multiplyScalar(speedAt(t) * 0.7);
      if ((number + rider) % 2 === 0) sparkList.push({t, x: spot.x + drift.x * 0.06, y: spot.y, z: spot.z + drift.z * 0.06, colour: "#ff8a20", count: Math.round(16 + 34 * s), speed: 7, life: 0.55, size: 0.11, lift: 0.8});
      const lean = leanOf(rider, t);
      if (Math.abs(lean) > 0.45) {
        for (let step = 0; step < 4; step += 1) {
          const then = t + step * 0.11;
          const at = readPlace(rider, then);
          course.place(at.s - 0.2, at.across + Math.sign(lean) * 0.8, 0.06, spot);
          sparkList.push({t: then, x: spot.x, y: spot.y, z: spot.z, colour: "#ffd890", count: 14, speed: 5, life: 0.4, size: 0.08, lift: 0.7});
        }
      }
    }
  }
  const sparks = buildSparks(sparkList, random, {drag: 1.6, fall: 9});
  world.add(sparks);
  const smoke = buildSmoke(220);
  scene.add(smoke);

  // 7. The events
  const context = {song, random, pulseList, findBeat, beatAt, beatPower, course, wayAt, sideAt, speedAt, isTall, size, scene, kit: city.kit};
  const builders = {tower: buildTowerEvent, dragon: buildDragonEvent, street: buildStreetEvent};
  const eventList = eventSpans.map((span, number) => ({name: names[number], ...builders[names[number]](context, span), ...span}));
  eventList.push({name: "roof", ...buildRoofEvent(context, {from: roofFrom, to: song.seconds}), from: roofFrom, to: song.seconds + 1});
  for (const event of eventList) if (event.group) {
    event.group.visible = false;
    scene.add(event.group);
  }

  // 8. Light and sky
  const sky = buildSky();
  scene.add(sky);
  const environments = Object.fromEntries(Object.entries(MOODS).map(([name, mood]) => [name, buildEnvironment(renderer, {sky: mood.sky, horizon: mood.fill ?? mood.low})]));
  const hemisphere = new THREE.HemisphereLight(0x6a80c0, 0x2a1a20, 0.8);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 90});
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  const rim = new THREE.DirectionalLight(0x3fa0ff, 2.4);
  scene.add(hemisphere, key, key.target, rim, rim.target);

  // The shop window the race shoots past
  const shopFront = () => {
    const shape = new THREE.Shape([[-4, -3], [4, -3], [4, 3], [-4, 3]].map(([x, y]) => new THREE.Vector2(x, y)));
    const hole = new THREE.Path();
    const [half, foot, spring, arch] = isTall ? [0.23, -0.4, 0.27, 0.15] : [0.74, -0.38, 0.13, 0.28];
    hole.moveTo(-half, foot);
    hole.lineTo(half, foot + 0.03);
    hole.lineTo(half, spring);
    hole.quadraticCurveTo(half * 0.9, spring + arch * 0.95, 0, spring + arch);
    hole.quadraticCurveTo(-half * 0.9, spring + arch * 0.95, -half, spring);
    shape.holes.push(hole);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), new THREE.ShaderMaterial({
      vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 at; ${NOISE}
        void main() {
          vec3 wall = vec3(0.05, 0.028, 0.03) * (0.55 + torn(at * 7.0) * 0.9) + vec3(0.12, 0.05, 0.02) * exp(-length(at - vec2(-1.3, 0.5)) * 1.6);
          gl_FragColor = vec4(wall, 1.0);
        }`,
    })));
    const rimLine = new THREE.CatmullRomCurve3(hole.getPoints(30).map((one) => new THREE.Vector3(one.x, one.y, 0.004)), true, "catmullrom", 0.05);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(rimLine, 240, 0.014, 8, true), new THREE.MeshStandardMaterial({color: 0xc08a40, metalness: 1, roughness: 0.25})));
    group.add(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.008, 8, 40), new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 0.25, 1.0)})));
    group.children.at(-1).position.set(isTall ? 0 : half + 0.08, isTall ? spring + arch + 0.05 : spring, 0.005);
    group.children.at(-1).scale.setScalar(isTall ? 0.4 : 0.6);
    group.traverse((part) => { if (part.material) part.material.fog = false; });
    group.visible = false;
    return group;
  };
  const shop = shopFront();
  scene.add(shop);

  // 9. The views of the road, a new one every eight beats
  const VIEWS = ["quarter", "wheel", "front", "shoulder", "top", "chase", "window", "low", "long", "quarter", "wheel", "front", "quarter", "low", "wheel", "quarter"];
  const shotList = [];
  {
    let bag = [];
    const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
    for (const event of eventList) startList.push(event.to);
    startList.sort((one, two) => one - two);
    for (const t of startList) {
      // No view starts inside an event, nor so shortly before one that it would only flash
      if (eventList.some((event) => t >= event.from - 1.2 && t < event.to - 0.1)) continue;
      if (shotList.length && t - shotList.at(-1).t < 1.2) continue;
      if (!bag.length) bag = VIEWS.map((name) => [random(), name]).sort().map(([, name]) => name);
      const s = wayAt(t);
      const isWild = liftList.some((lift) => lift.kind !== "wave" && s > lift.from - 60 && s < lift.from + lift.long);
      // A long look along the road needs it flat: a wave would stand in the way
      const isHilly = liftList.some((lift) => s > lift.from - 130 && s < lift.from + lift.long);
      let place = bag.findIndex((name) => name !== shotList.at(-1)?.name && !(isWild && ["top", "high"].includes(name)) && !(isHilly && ["window", "long"].includes(name)));
      if (shotList.length === 0) place = 0;
      const name = !shotList.length ? "quarter" : place < 0 ? "chase" : bag.splice(place, 1)[0];
      shotList.push({t, name, hero: Math.floor(random() * 3), side: random() < 0.5 ? -1 : 1});
    }
  }

  // A loop is seen from beside it, as a whole, while they ride round it
  const timeAt = (s) => wayList.findIndex((way) => way + 40 >= s) / RATE;
  for (const lift of liftList.filter((item) => item.kind === "loop")) {
    const start = lift.from + lift.long * 0.5 - Math.PI * 15;
    const [first, last] = [findBeat(timeAt(start - 14)), findBeat(timeAt(start + Math.PI * 30 + 8))];
    const inside = shotList.filter((shot) => shot.t > first - 1 && shot.t <= last);
    for (const shot of inside) shotList.splice(shotList.indexOf(shot), 1);
    shotList.push({t: first, name: "loop", hero: 1, side: 1, at: start}, {t: last, name: "quarter", hero: inside[0]?.hero ?? 0, side: 1});
    shotList.sort((one, two) => one.t - two.t);
  }

  const probe = course.frame(0);
  const [vector, turned] = [new THREE.Vector3(), new THREE.Quaternion()];
  const [turnX, turnY, turnZ] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

  // Everything about one rider on the road at a moment
  const poseOnRoad = (number, t, now) => {
    const rider = riders[number];
    const {state} = rider;
    const {across, gap} = sideAt(number, t);
    const s = wayAt(t) + gap;
    const frame = course.frame(s, probe);
    const jump = jumpAt(s);
    let lean = leanOf(number, t);
    if (jump.air) lean *= 0.25;
    const wheelie = wheelieList.find((item) => item.rider === number && t > item.t - 0.1 && t < item.t + 1.25 && !jump.air);
    const lift = wheelie ? Math.sin(clamp((t - wheelie.t + 0.1) / 1.35) * Math.PI) ** 0.8 * 0.55 : 0;
    const brake = brakeList.reduce((most, at) => Math.max(most, smooth(at - 0.5, at, t) * smooth(at + 1.5, at + 0.6, t)), 0);
    const slide = brake * Math.sin((t * 3 + number * 2)) * 0.28;
    state.ahead.copy(frame.ahead);
    state.up.copy(frame.up);
    state.right.copy(frame.right);
    state.spot.copy(frame.spot).addScaledVector(frame.right, across).addScaledVector(frame.up, jump.high);
    faceAlong(state, frame);
    state.quaternion.multiply(turned.setFromAxisAngle(turnY, slide));
    state.quaternion.multiply(turned.setFromAxisAngle(turnZ, lean));
    const pitch = lift + jump.pitch * 0.9;
    if (pitch) {
      turned.setFromAxisAngle(turnX, -pitch);
      vector.copy(PIVOT).applyQuaternion(turned);
      vector.subVectors(PIVOT, vector).applyQuaternion(state.quaternion);
      if (lift) state.spot.add(vector);
      state.quaternion.multiply(turned);
    }
    const kick = song.pulse(song.kicks, t - number * 0.02, 9);
    const landed = rampList.reduce((most, ramp) => {
      const over = s - ramp.s - RAMP_LONG;
      return over > 0 && over < 14 ? Math.max(most, Math.exp(-over * 0.3)) : most;
    }, 0);
    state.way = s;
    state.bend = -lean * 0.06 + slide * -0.9;
    state.dive = 0.012 * kick + brake * 0.09 + landed * 0.11 - lift * 0.05;
    state.squat = 0.016 * beatPower(t - 0.07) + lift * 0.08 + landed * 0.09;
    state.pose = {shift: clamp(lean * 1.4, -1, 1), kneeOut: smooth(0.3, 0.7, Math.abs(lean)) * Math.sign(lean), tuck: clamp(0.25 + (speedAt(t) - 22) / 26 - brake - lift), look: clamp(lean, -0.8, 0.8),
                  back: clamp(brake * 0.8 - lift * 0.5, -0.5, 1), stand: jump.air ? 0.8 : landed, shake: kick};
    state.power = 1;
    state.lean = lean;
    state.brake = brake;
    state.lift = lift;
  };

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const upWay = new THREE.Vector3(0, 1, 0);
  const middle = new THREE.Vector3();
  const [anchor, direction] = [course.frame(0), new THREE.Vector3()];

  function placeRoadCamera(t, shot, next) {
    const hero = riders[shot.hero].state;
    const since = t - shot.t;
    // A view ends where the next one starts, or where an event takes the camera away first
    const long = Math.min(next?.t ?? song.seconds, eventList.find((item) => item.from > shot.t)?.from ?? song.seconds) - shot.t;
    const share = clamp(since / long);
    const {spot: at, ahead, up, right} = hero;
    const side = Math.abs(sideAt(shot.hero, shot.t).across) > 1.5 ? Math.sign(sideAt(shot.hero, shot.t).across) : shot.side;
    const set = (target, from, over, forward, across) => target.copy(from).addScaledVector(up, over).addScaledVector(ahead, forward).addScaledVector(right, across);
    upWay.copy(up);
    shop.visible = false;
    let fov = 45;
    let roll = 0;
    if (shot.name === "loop") {
      course.frame(shot.at - 2, anchor);
      eye.copy(anchor.spot).addScaledVector(anchor.right, -11.5).addScaledVector(anchor.ahead, -25 + since * 3).addScaledVector(anchor.up, 5 + since * 2);
      look.copy(anchor.spot).addScaledVector(anchor.right, 3).addScaledVector(anchor.up, 10).lerp(middle, 0.45);
      upWay.copy(anchor.up);
      fov = 58;
    } else if (shot.name === "alone") {
      // Only `force` asks for it: the city from the height of a rider's eyes, with nobody in it
      set(eye, at, 1.55, 0, 0);
      set(look, at, 2.6, 14, 0);
      fov = 66;
    } else if (shot.name === "quarter") {
      set(eye, at, 0.7 + share * 0.5, (isTall ? 3.6 : 2.5) - share * 1.1, side * ((isTall ? 2.5 : 2.3) - share * 0.4));
      set(look, at, 0.72, 0.05, 0);
      fov = 40;
    } else if (shot.name === "wheel") {
      // A tall picture takes a wider lens here: farther out the camera would stand past the road's edge
      set(eye, at, 0.32, 1.1 - share * 2.0, side * (isTall ? 3.6 : 2.7));
      set(look, at, 0.68, -0.05, 0);
      fov = isTall ? 50 : 40;
      roll = 0.07 * side;
    } else if (shot.name === "front") {
      // From its front quarter: head on, a machine is too narrow to fill the picture
      set(eye, at, 0.5 + share * 0.6, (isTall ? 4.4 : 2.8) - share * 0.5, side * (isTall ? 1.5 : 1.8));
      set(look, at, 0.78, -0.5, 0);
      fov = 42;
    } else if (shot.name === "shoulder") {
      set(eye, at, 1.85, -1.9 + share * 0.35, side * 0.62);
      set(look, at, 0.9, 11, 0);
      fov = 66;
    } else if (shot.name === "chase") {
      set(eye, at, 0.95 + share * 0.7, (isTall ? -4.2 : -3.2) - share, side * (1.7 - share * 2.6));
      set(look, at, 0.7, 3.4, -side * 0.6 * (1 - share));
      fov = 58;
    } else if (shot.name === "low") {
      set(eye, at, 0.22, (isTall ? 3.6 : 2.2) - share * 0.5, side * (isTall ? 1.4 : 1.8));
      set(look, at, 0.78, -0.1, 0);
      fov = 52;
    } else if (shot.name === "top") {
      // Straight down and low: the nearest machine rides across the picture, a quarter of it long, the old tracks of the race under it
      set(eye, at, (isTall ? 11.5 : 6.2) + share * 1.2, 0.01 - share * 0.6, 0);
      set(look, at, 0, -share * 0.6, 0);
      upWay.copy(right).multiplyScalar(side);
      fov = 50;
    } else if (shot.name === "high") {
      set(eye, middle, 8 + share * 4, -15 + share * 5, side * 7);
      set(look, middle, 1, 8, 0);
      fov = 52;
    } else if (shot.name === "window") {
      // The camera stands behind a shop window beside the road and looks out; they shoot by
      // At the road's edge: from behind the pavement's railing and parked cars the view is blocked. They shoot by close within the first second,
      // and the window goes on with them at most of their speed, so they stay large in it
      const by = shot.t + 0.6;
      course.frame(wayAt(by) + sideAt(shot.hero, by).gap + (wayAt(t) - wayAt(by)) * 0.82, anchor);
      eye.copy(anchor.spot).addScaledVector(anchor.right, side * (HALF - 0.4)).addScaledVector(anchor.up, 1.35);
      look.copy(anchor.spot).addScaledVector(anchor.right, sideAt(shot.hero, t).across).addScaledVector(anchor.up, 0.75);
      look.lerp(vector.copy(at).addScaledVector(up, 0.75), 0.55);
      upWay.copy(anchor.up);
      fov = isTall ? 46 : 42;
      shop.visible = true;
    } else {
      // A long lens from far ahead
      course.frame(wayAt(shot.t + long) + 26, anchor);
      eye.copy(anchor.spot).addScaledVector(anchor.right, side * 2).addScaledVector(anchor.up, 1.5);
      set(look, middle, 0.9, 0, 0);
      upWay.copy(anchor.up);
      fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan((isTall ? 4.8 : 2.8) / eye.distanceTo(look))), 4, 40);
    }
    // No lens inside a ramp: it rises over one
    if (!["window", "long", "loop"].includes(shot.name)) {
      const eyeAt = wayAt(t) + sideAt(shot.hero, t).gap + direction.copy(eye).sub(at).dot(ahead);
      const over = rampList.reduce((most, ramp) => Math.max(most, smooth(ramp.s - 13, ramp.s - 6, eyeAt) * smooth(ramp.s + 4, ramp.s + 1, eyeAt)), 0);
      // `at` rides up with its rider, so the height is measured from the road
      const high = direction.copy(eye).sub(at).dot(up) + jumpAt(wayAt(t) + sideAt(shot.hero, t).gap).high;
      eye.addScaledVector(up, over * Math.max(0, RAMP_HIGH + 0.55 - high));
    }
    // Nor inside another rider who crosses its way: it gives room, smoothly
    for (const {state} of shot.name === "alone" ? [] : riders) {
      direction.copy(state.spot).addScaledVector(up, 0.9);
      const gap = eye.distanceTo(direction);
      const room = shot.name === "shoulder" && state === hero ? 0 : 2.7;
      if (gap < room) eye.addScaledVector(direction.subVectors(eye, direction).addScaledVector(up, 0.8).normalize(), (room - gap) * smooth(0, 0.5, room - gap));
    }
    return {fov, roll};
  }

  const mirror = buildMirror(renderer);
  asphalt.shared.mirrorMap.value = mirror.texture;
  asphalt.shared.mirrorMatrix.value = mirror.matrix;

  // Streaks of rain and light that rush past the lens while they ride
  const STREAKS = 150;
  const streakSpots = new THREE.BufferAttribute(new Float32Array(STREAKS * 6), 3);
  const streakLooks = new THREE.BufferAttribute(new Float32Array(STREAKS * 2), 1);
  const streakShape = new THREE.BufferGeometry();
  streakShape.setAttribute("position", streakSpots);
  streakShape.setAttribute("aShine", streakLooks);
  const streakColour = {value: new THREE.Color()};
  const streaks = new THREE.LineSegments(streakShape, glowing({
    uniforms: {colour: streakColour},
    vertexShader: "attribute float aShine; varying float vShine; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vShine = aShine * smoothstep(0.6, 2.5, -seen.z) * smoothstep(34.0, 12.0, -seen.z); gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform vec3 colour; varying float vShine; void main() { gl_FragColor = vec4(colour * vShine, 1.0); }",
  }));
  streaks.frustumCulled = false;
  scene.add(streaks);
  const streakList = Array.from({length: STREAKS}, () => ({across: (random() - 0.5) * 17, high: 0.1 + random() ** 2 * 5, along: random() * 44, bright: 0.25 + random() * 0.75}));
  const showStreaks = (t, hero) => {
    const way = wayAt(t);
    const long = speedAt(t) * 0.035;
    streakList.forEach(({across, high, along, bright}, number) => {
      const far = (((along - way) % 44) + 44) % 44 - 12;
      for (const end of [0, 1]) {
        vector.copy(hero.spot).addScaledVector(hero.right, across).addScaledVector(hero.up, high).addScaledVector(hero.ahead, far + end * long);
        streakSpots.setXYZ(number * 2 + end, vector.x, vector.y, vector.z);
        streakLooks.setX(number * 2 + end, end ? 0 : bright * 0.5);
      }
    });
    streakSpots.needsUpdate = streakLooks.needsUpdate = true;
  };

  const level = new Float32Array(BANDS);
  const colour = new THREE.Color();
  const moodOf = (t) => MOODS[MOOD_ORDER[Math.max(0, song.parts.findLastIndex((part) => part.t <= t)) % MOOD_ORDER.length]];
  const moodNameOf = (t) => MOOD_ORDER[Math.max(0, song.parts.findLastIndex((part) => part.t <= t)) % MOOD_ORDER.length];

  function lightScene(t, now, mood, beat, bolt) {
    sky.uniforms.sky.value.set(mood.sky);
    sky.uniforms.low.value.set(mood.low).multiplyScalar(0.85 + beat * 0.3);
    sky.uniforms.now.value = t;
    sky.uniforms.flash.value = bolt;
    sky.uniforms.sun.value = mood.sun ?? 0;
    scene.fog.color.set(mood.fog);
    scene.fog.density = mood.thick;
    scene.environment = environments[moodNameOf(t)];
    scene.environmentIntensity = 0.85 + beat * 0.3;
    hemisphere.color.set(mood.fill ?? mood.low).lerp(colour.set(0xffffff), 0.6);
    hemisphere.groundColor.set(mood.fog);
    hemisphere.intensity = 0.8 + bolt * 2;
    key.color.set(mood.key);
    key.intensity = mood.keyPower * 0.85 + bolt * 3;
    rim.color.set(mood.rim);
    rim.intensity = (2.6 + beat * 1.2) * (mood.rimPower ?? 1);
    const uniforms = city.shared;
    uniforms.tint.value.set(mood.tint);
    uniforms.other.value.set(mood.other);
    uniforms.lampColour.value.set(mood.lamp);
    uniforms.stone.value.set(mood.stone);
    uniforms.skylight.value.set(mood.fill ?? mood.low);
    uniforms.fogColour.value.set(mood.fog);
    uniforms.thick.value = mood.thick;
    uniforms.sun.value = mood.sun ?? 0;
    asphalt.shared.kerb.value.set(mood.tint);
  }

  // For looking at the moves: the hardest curve on the open road, and the first overtakings
  let curve = {t: 0, lean: 0};
  for (let t = 32; t < roofFrom - 4; t += 0.25) {
    if (!isEventTime(t - 1, t + 1) && Math.abs(leanOf(0, t)) > Math.abs(curve.lean)) curve = {t, lean: leanOf(0, t)};
  }
  const overtakes = keyList.slice(1).filter((item, place) => item.gap.some((gap, rider) => gap !== keyList[place].gap[rider]) && !isEventTime(keyList[place].t, item.t) && item.t > 30)
    .slice(0, 4).map((item) => +keyList[keyList.indexOf(item) - 1].t.toFixed(2));
  let forced = null;

  const plan = {curve, overtakes, events:eventList.map(({name, from, to}) => ({name, from: +from.toFixed(2), to: +to.toFixed(2)})),
                loudestSpans: spanList.map(({from, to}) => [+from.toFixed(1), +to.toFixed(1)]),
                lifts: liftList.map(({kind, fromT, toT, high}) => ({kind, high, from: +fromT.toFixed(1), to: +toT.toFixed(1)})),
                ramps: rampList.map(({t}) => +t.toFixed(1)), shots: shotList.map(({t, name, hero}) => `${t.toFixed(1)} ${name} ${hero}`)};

  // `force` holds one view of the road for the stills that check a move; a video never calls it
  return {plan, force(shot) { forced = shot; }, draw(t, now) {
    const beat = beatPower(t);
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const mood = event?.mood ?? moodOf(t);
    const bolt = (mood.storm ?? 0) * song.pulse(song.snares, t, 8);
    for (let band = 0; band < BANDS; band += 1) level[band] = clamp(song.bandAt(t, band / (BANDS - 1)));
    lightScene(t, now, mood, beat, bolt);
    for (const item of eventList) if (item.group) item.group.visible = item === event;

    // 1. The riders: on the road, or wherever the event takes them
    middle.set(0, 0, 0);
    riders.forEach((rider, number) => {
      poseOnRoad(number, t, now);
      event?.pose?.(number, t, rider.state);
      middle.addScaledVector(rider.state.spot, 1 / 3);
    });
    riders.forEach(({machine, rider, fire, light, state}, number) => {
      machine.group.position.copy(state.spot);
      machine.group.quaternion.copy(state.quaternion);
      machine.show({way: state.way, bend: state.bend, dive: state.dive, squat: state.squat, heat: 0.8 + beat * 0.7});
      rider.show(state.pose);
      fire.visible = state.power > 0.02;
      fire.show(t + number * 3.1, {power: state.power * (0.55 + beat * 0.45 + now.intensity * 0.15), sweep: clamp(speedAt(t) / 36), long: 0.35 + song.pulse(song.kicks, t, 9) * 0.8});
      // Their own fire lights them from below
      vector.set(0, 0.22, -0.75).applyQuaternion(state.quaternion).add(state.spot);
      light.position.copy(vector);
      light.intensity = state.power * (1.6 + beat * 2.2);
    });

    // 2. The world
    const shot = forced ?? shotList.findLast((item) => item.t <= t) ?? shotList[0];
    world.visible = !event || Boolean(event.showsRoad);
    asphalt.shared.gone.value = event?.gone?.(t) ?? -1e6;
    asphalt.shared.beat.value = beat;
    // Seen from above, the old tracks of the race glow across the road
    asphalt.shared.older.value = shot.name === "top" && !event ? smooth(15, 35, t) : 0;
    tracks.show(t, beat, 1);
    sparks.show(t);
    archGlow.color.setRGB(0.2 + beat * 0.5, 1.1 + beat * 1.6, 0.55 + beat * 0.8);
    stripes.color.setRGB(1.2 + beat * 2, 0.45 + beat * 0.8, 0.05);

    // 3. Tyre smoke under braking and after a slide
    const puffList = [];
    if (!event) riders.forEach(({state}, number) => {
      for (let step = 0; step < 36; step += 1) {
        const age = step * 0.035;
        const then = t - age;
        const brake = brakeList.reduce((most, at) => Math.max(most, smooth(at - 0.5, at, then) * smooth(at + 1.5, at + 0.6, then)), 0);
        const wheelie = wheelieList.find((item) => item.rider === number && then > item.t - 0.2 && then < item.t + 0.2);
        const strength = Math.max(brake, wheelie ? 0.8 : 0, smooth(0.5, 0.8, Math.abs(state.lean)) * 0.4);
        if (strength < 0.05) continue;
        const place = readPlace(number, then);
        course.place(place.s - 1.1, place.across + Math.sin(step * 7.3 + number) * age * 0.9, 0.2 + age * 0.9, vector);
        puffList.push({x: vector.x, y: vector.y, z: vector.z, size: 0.25 + age * 1.6, alpha: strength * 0.34 * (1 - step / 36), seed: (step * 0.37 + number) % 1});
      }
    });
    smoke.show(puffList);

    // 4. The camera
    let view;
    shop.visible = false;
    if (event) view = event.camera(t, {eye, look, up: upWay, riders, middle});
    else view = placeRoadCamera(t, shot, shotList[shotList.indexOf(shot) + 1]);
    const shake = beat * (event ? 0.066 : 0.045) + (event ? 0 : clamp((speedAt(t) - 30) / 24) * 0.012) + (event?.shake?.(t) ?? 0);
    const reach = Math.min(1, eye.distanceTo(look) / 6);
    camera.position.copy(eye);
    camera.position.x += Math.sin(t * 47) * shake * reach;
    camera.position.y += Math.sin(t * 61 + 1) * shake * reach;
    camera.up.copy(upWay);
    camera.lookAt(look);
    camera.rotateZ((view.roll ?? 0) + Math.sin(t * 0.8) * 0.012);
    camera.fov = view.fov * (1 - beat * 0.028);
    camera.near = 0.1;
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
    if (shop.visible) {
      // Set just before the lens, filling what it sees
      const seen = isTall ? Math.min(95, camera.fov * 1.38) : camera.fov;
      const scale = Math.tan(THREE.MathUtils.degToRad(seen / 2)) / 0.5;
      direction.set(0, 0, -1).applyQuaternion(camera.quaternion);
      shop.position.copy(camera.position).addScaledVector(direction, 1);
      shop.quaternion.copy(camera.quaternion);
      shop.scale.set(scale, scale, 1);
    }

    // 5. Light on the riders, whichever way the race heads
    direction.subVectors(look, eye).setY(0).normalize();
    const keySide = event?.keyWay;
    key.target.position.copy(middle);
    key.position.copy(middle).add(keySide ?? vector.set(-direction.z * 14 - direction.x * 8, 20, direction.x * 14 - direction.z * 8));
    rim.target.position.copy(middle);
    rim.position.copy(middle).add(vector.set(direction.x * 9 + direction.z * 11, 13, direction.z * 9 - direction.x * 11));

    city.show(t, {beat, kick: song.pulse(song.kicks, t, 9), level, eye: camera.position, way: wayAt(t), festival: festivalAt(t)});
    streaks.visible = !event;
    if (!event) {
      streakColour.value.set(mood.lamp).multiplyScalar(0.8 + beat * 0.6);
      showStreaks(t, riders[shot.hero].state);
    }
    // The visors show the night on the road; the roof turns them to the low sun
    for (const {rider} of riders) {
      rider.visor.uniforms.now.value = t;
      rider.visor.uniforms.dawn.value = 0;
      rider.sun.w = 0;
    }
    event?.draw?.(t, now, {beat, level, camera, riders, middle, mood, sky});

    const isAlone = shot.name === "alone";
    for (const {machine, fire, light} of riders) {
      machine.group.visible = !isAlone;
      if (isAlone) { fire.visible = false; light.intensity = 0; }
    }
    smoke.visible = sparks.visible = !isAlone;
    if (isAlone) streaks.visible = false;

    // 6. The road mirrors what stands on it, at the height the race is on
    asphalt.shared.planeY.value = -999;
    if (world.visible) {
      const height = riders[shot.hero].state.spot.y - jumpAt(wayAt(t) + sideAt(shot.hero, t).gap).high;
      mirror.render(scene, camera, height, isTall ? Math.min(95, camera.fov * 1.38) : camera.fov, [asphalt, city.ground, city.pavements, shop, streaks]);
      asphalt.shared.planeY.value = height;
    }
    stage.bloom.strength = 0.3 + beat * 0.12 + (event?.flash?.(t) ?? 0);
    stage.render(t, now.drop * 0.6 + now.kick * 0.2 + (event ? beat * 0.25 : 0));
  }};
}
