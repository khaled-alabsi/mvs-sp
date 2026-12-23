// A colossal viper of black glass in a drowned garden of white marble at night. Its venom glows: a drop falls from a fang on every fourth beat and
// from there the poison creeps over the stone and the water and brings glass flowers, moss and trees of light to life. The scales of its neck and
// a wall of glass flowers are the equalizer. It strikes on the starts of loud parts. In the peaks, in an order `random` picks: the lens dives
// through its fang into a vein, past a dark heart and out of its eye; it sheds its glass, coils as light round a mountain and breaks it; and on
// the highest peak its head splits into nine. At the end it lies round the glowing garden and closes one eye.
//
// Where the snake is and what it does are worked out from the time, so any moment can be drawn alone.
import * as THREE from "three";
import {buildBody, buildHead, buildHood, HEAD_LONG, HEAD_SIZE, radiusAt} from "../kit/serpent-body.js";
import {buildBolts, buildCrest, buildDust, buildMountain, buildRays, buildShards, buildSpray, buildVeinWorld, MOUNTAIN_HIGH, mountainWide, VEIN_LONG, veinSpot} from "../kit/serpent-events.js";
import {venom} from "../kit/serpent-glsl.js";
import {buildGuests, GUESTS} from "../kit/serpent-guests.js";
import {buildThroatWay} from "../kit/serpent-mouth.js";
import {buildPlaces, PLACE_AT} from "../kit/serpent-places.js";
import {buildEnvironments, buildFlowerWall, buildGarden, buildMist, buildNameStone, buildSky, buildTrees, buildWater, MOODS} from "../kit/serpent-world.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const SHOT_BEATS = 8;
const NECK_BASE = new THREE.Vector3(0, 2.4, -9.5);
const COIL_GROW = 0.095;               // of the coil's radius for each unit of body, so the turns lie beside each other
const COIL_START = 9.5;
const LIE_GROW = 0.034;                // and as it lies round the garden at the end
const EXTRA_ANGLES = [-0.34, 0.34, -0.66, 0.66, -0.98, 0.98, -1.3, 1.3];          // of the heads that split off
const SPLITS = [[3, 2], [5, 4], [7, 6], [9, 8]];          // on this beat of the event, so many extra heads stand
const UP = new THREE.Vector3(0, 1, 0);
// where the eight that split off stand (across, high, deep) and how large each is: no two at one height
const EXTRA_SPOTS = [[-14, 29, 1, 1.45], [15, 24, 3, 1.3], [-27, 17, 6, 1.7], [28, 37, -5, 1.25], [-36, 33, -3, 1.15], [35, 13, 5, 1.75], [-25, 6, 11, 1.2], [19, 5, 12, 1.05]];
const CALM_VIEWS = ["front", "eye", "spiral", "scales", "jaw", "far", "flowers", "low", "water", "three", "side"];          // of the coils in the middle
const PLACE_ORDER = ["rest", "tower", "glide", "bridge", "arches", "swim", "column", "mist"];          // and of the snake elsewhere, turn and turn about
const GUEST_VIEWS = ["front", "low", "three", "side", "far"];
const STRIKE_WAYS = ["left", "water", "above", "past", "right"];          // each strike comes another way; the slow one comes from below
const STRIKE_GROW = 1.25;               // the head that comes at the lens is larger than at rest
const MOUTH = new THREE.Vector3(5.2, -1.2, 0);          // the middle of the open mouth in the head's own measure
// how the lens sees each of the eight split heads' mouths as it lunges: each from another side and height
const LUNGE_ANGLES = [{yaw: 0.7, pitch: 0.25, roll: -0.3}, {yaw: -0.9, pitch: 0.35, roll: 0.35}, {yaw: 0.55, pitch: -0.25, roll: -0.15},
                      {yaw: -0.6, pitch: 0.45, roll: 0.1}, {yaw: 1.0, pitch: 0.15, roll: -0.5}, {yaw: -0.75, pitch: -0.2, roll: 0.45},
                      {yaw: 0.5, pitch: 0.5, roll: 0.2}, {yaw: -1.05, pitch: 0.1, roll: -0.2}];

export function buildSerpent({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  const stage = buildStage(renderer, {fov: 46, glow: 0.5, glowRadius: 0.45, glowFrom: 0.9, tallWider: 1.45, contrast: 0.34});
  const {scene, camera, isTall} = stage;
  const size = renderer.getSize(new THREE.Vector2());

  // 1. The beats of the song
  const pulseList = song.buildPulse();
  const beatLength = pulseList[30].t - pulseList[29].t;
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + beatLength;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const beatsAt = (t) => { const beat = beatAt(t); return Math.max(0, beat.number) + beat.share; };
  const kickAt = (t) => { const beat = beatAt(t); return beat.number < 0 ? 0 : beat.power * Math.exp(-beat.age * 7); };
  const onBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAfter = (t, count) => pulseList[Math.min(pulseList.length - 1, Math.max(0, pulseList.findIndex((pulse) => pulse.t >= t - 0.05)) + count)].t;
  // how far the coils have crawled: faster while the song is loud
  const wayAt = (t) => song.read(song.travelled, t) * 3;

  // 2. The extreme events: the loudest long part holds two, one at its start and the largest on its peak; the next part holds the third
  const endFrom = onBeat(song.parts.at(-1).t);
  const partEnd = (number) => song.parts[number + 1]?.t ?? song.seconds;
  let spanList = [];
  for (let share = 0.8; spanList.length < 2 && share > 0.5; share -= 0.04) spanList = song.findExtremeSpans(share).filter(({from, to}) => to - from >= 8);
  const byLength = [...spanList].sort((one, two) => (two.to - two.from) - (one.to - one.from));
  const [main, other] = byLength;
  const inside = song.parts.map((part, number) => ({...part, to: partEnd(number)})).filter((part) => part.t >= main.from && part.t < main.to && part.to - part.t >= 8);
  const peak = inside.reduce((best, part) => (part.level > best.level ? part : best), inside[0]);
  const nameList = random() < 0.5 ? ["vein", "shed"] : ["shed", "vein"];
  // the long quiet before a drop: the snake comes to the lens over many beats and strikes on the word
  const slow = song.parts.map((part, number) => ({from: onBeat(part.t), to: onBeat(partEnd(number)), level: part.level}))
    .find((part) => part.level < 0.2 && part.from > 20 && part.to - part.from > 8);
  const dropStrike = slow ? {t: slow.to, side: 0} : null;
  // an event that begins on that drop waits until the strike has been seen
  const first = slow && Math.abs(slow.to - onBeat(main.from)) < 1 ? beatAfter(slow.to, 3) : onBeat(main.from);
  const eventList = [
    {kind: nameList[0], from: first, to: onBeat(Math.min(first + 12, peak.t > first ? peak.t : first + 12))},
    {kind: "hydra", from: onBeat(peak.t), to: onBeat(Math.min(peak.to, peak.t + 13))},
    {kind: nameList[1], from: onBeat(other.from), to: onBeat(Math.min(other.to, other.from + 13.8, endFrom))},
  ].sort((one, two) => one.from - two.from);
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);

  // 3. The strikes: on the start of each louder part, each seen from another side
  const strikeList = song.parts
    .map((part, number) => ({t: onBeat(part.t), level: part.level, before: song.parts[number - 1]?.level ?? 0}))
    .filter((part) => part.t > 8 && part.t < endFrom - 3 && part.level > 0.4 && !eventList.some((event) => part.t >= event.from - 2.5 && part.t < event.to + 1))
    .map(({t}, number) => ({t, way: STRIKE_WAYS[number % STRIKE_WAYS.length]}));

  // 4. The views between the events, another every eight beats
  const hydraEnd = eventList.find((event) => event.kind === "hydra").to;
  const shotList = [];
  {
    let bag = [], guestBag = [], placeNumber = 0;
    const takenList = [...eventList.map(({from, to}) => [from, to]), [endFrom, song.seconds + 1],
                       ...strikeList.map(({t}) => [beatAfter(t - 4 * beatLength, 0), beatAfter(t, 1)]), ...(slow ? [[slow.from, beatAfter(slow.to, 3)]] : [])].sort((one, two) => one[0] - two[0]);
    let from = 0;
    for (const [start, end] of [...takenList, [song.seconds + 1, song.seconds + 1]]) {
      while (start - from > 1.2) {
        let to = from < 1 ? beatAfter(0, 9) : beatAfter(from, SHOT_BEATS);
        if (start - to < 2) to = start;
        if (!bag.length) bag = CALM_VIEWS.map((name) => [random(), name]).sort().map(([, name]) => name);
        // every other view is one of the garden's places, so no two views in a row show the same coils
        const isPlace = shotList.length % 2 === 1 || shotList.length === 0;
        let name = shotList.length === 2 ? "name" : "place";
        let place = null;
        if (name === "place") {
          if (isPlace) place = shotList.length ? PLACE_ORDER[placeNumber++ % PLACE_ORDER.length] : "mist";          // it comes out of the mist first
          else name = bag.shift();
          if (place) name = "place";
        }
        let guest = null;
        if (GUEST_VIEWS.includes(name)) {
          if (!guestBag.length) guestBag = [...Object.keys(GUESTS), null].map((one) => [random(), one]).sort((one, two) => one[0] - two[0]).map(([, one]) => one);
          guest = guestBag.shift();
        }
        shotList.push({from, to, name, place, side: random() < 0.5 ? -1 : 1, guest});
        from = to;
      }
      from = Math.max(from, end);
    }
    strikeList.forEach((strike, number) => shotList.push({from: beatAfter(strike.t - 4 * beatLength, 0), to: beatAfter(strike.t, 1), name: "strike", strike, side: number % 2 ? -1 : 1}));
    // the slow strike is held for its beat too, then the snake is seen from the side until what comes next
    if (slow) shotList.push({from: slow.from, to: beatAfter(slow.to, 1), name: "slow", side: 1}, {from: beatAfter(slow.to, 1), to: beatAfter(slow.to, 3), name: "three", side: 1});
    shotList.sort((one, two) => one.from - two.from);
    // where the jaws close over the lens, its throat is looked down for a beat more
    shotList.forEach((shot, number) => {
      if (shot.strike?.way !== "above" || !shotList[number + 1]) return;
      shot.to = shotList[number + 1].from = beatAfter(shot.strike.t, 2);
    });
    // the gate's chains burst where the song sings of breaking chains: in the second chorus, after the peak
    const gate = shotList.filter((shot) => (shot.name === "place" || CALM_VIEWS.includes(shot.name)) && shot.to - shot.from > 2.5)
      .reduce((best, shot) => (Math.abs(shot.from - hydraEnd - 8) < Math.abs(best.from - hydraEnd - 8) ? shot : best));
    Object.assign(gate, {name: "place", place: "gate", guest: null});
    gate.burst = beatAfter(gate.from, 2);
  }
  const shotAt = (t) => shotList.findLast((shot) => shot.from <= t) ?? shotList[0];

  // 5. The world
  const sky = buildSky();
  const environmentDict = buildEnvironments(renderer);
  const water = buildWater(size.x, size.y);
  const garden = buildGarden(random, Object.values(PLACE_AT));
  const places = buildPlaces(random);
  scene.add(places.group);
  const spray = buildSpray(random);
  scene.add(spray);
  const trees = buildTrees(random, Object.values(PLACE_AT));
  const flowers = buildFlowerWall(random);
  const mist = buildMist(random);
  const nameStone = buildNameStone(random);
  nameStone.position.set(isTall ? 9 : 14, 0, 23);
  nameStone.rotation.y = -0.05;
  nameStone.scale.setScalar(1.45);
  const guests = buildGuests(random);
  const gardenGroup = new THREE.Group();
  gardenGroup.add(garden, trees);
  scene.add(sky, water, gardenGroup, flowers, mist, nameStone, guests);
  scene.fog = new THREE.FogExp2(0x4a6078, 0.007);
  // the water seen from below: a thin moving skin of light
  const underside = new THREE.Mesh(new THREE.CircleGeometry(200, 48).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {time: {value: 0}, colour: {value: new THREE.Color()}},
    transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time; uniform vec3 colour; varying vec3 vAt;
      void main() {
        vec2 p = vAt.xz * 0.55;
        p += vec2(sin(p.y * 0.9 + time), cos(p.x * 1.1 - time * 0.8));
        float net = pow(1.0 - abs(sin(p.x) * sin(p.y)), 6.0) + pow(1.0 - abs(sin(p.x * 0.63 + p.y * 0.4) * sin(p.y * 0.71 - p.x * 0.3)), 9.0);
        float far = length(vAt.xz);
        gl_FragColor = vec4(colour * (0.5 + net * 0.9), clamp(0.16 + net * 0.2 + smoothstep(20.0, 90.0, far) * 0.7, 0.0, 1.0));
      }`,
  }));
  scene.add(underside);

  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x000000, 0.5);
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -48, right: 48, top: 48, bottom: -48, near: 5, far: 220});
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.12;
  const fill = new THREE.DirectionalLight(0xffffff, 1);
  const back = new THREE.DirectionalLight(0xffffff, 2);
  const blaze = new THREE.PointLight(0x60ff20, 0, 90, 1.3);
  scene.add(hemisphere, key, key.target, fill, back, blaze);

  // 6. The snake and its heads
  const head = buildHead();
  const body = buildBody();
  const hood = buildHood(random);
  scene.add(head, body.mesh, hood);
  const bolts = buildBolts(random);
  scene.add(bolts);
  const extraList = EXTRA_ANGLES.map((angle, number) => {
    const own = buildHead();
    const crest = buildCrest(number);
    own.add(crest);
    const neck = buildBody({long: 60, rings: 90, sides: 28, skin: body.skin, thick: (s) => Math.min(radiusAt(s) * 1.25, 2.7) * (1 - smooth(45, 60, s) * 0.6)});
    scene.add(own, neck.mesh);
    return {angle, head: own, neck, crest};
  });

  // The neck: a curve from the head back and down to where the coils begin, swung out to the side so its S is seen from the front
  const bezier = new THREE.CubicBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());
  const lengthList = new Float32Array(65), spotList = Array.from({length: 65}, () => new THREE.Vector3());
  function layNeck(pos, dir, base, swing, handle) {
    // it starts a little inside the head and leaves it straight backwards, so no gap ever opens between them
    bezier.v0.copy(pos).addScaledVector(dir, 0.8);
    bezier.v1.copy(pos).addScaledVector(dir, -8);
    bezier.v1.x -= swing * 2.5;
    bezier.v1.y -= 1;
    bezier.v2.copy(base);
    if (handle) bezier.v2.add(handle);
    else {
      bezier.v2.x += 12 + swing * 3;
      bezier.v2.y += 8 * Math.abs(swing) + 3;
    }
    bezier.v3.copy(base);
    for (let number = 0; number <= 64; number += 1) {
      bezier.getPoint(number / 64, spotList[number]);
      lengthList[number] = number ? lengthList[number - 1] + spotList[number].distanceTo(spotList[number - 1]) : 0;
    }
  }
  function readNeck(s, into) {
    let low = 0, high = 64;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (lengthList[middle] <= s) low = middle; else high = middle;
    }
    return into.lerpVectors(spotList[low], spotList[high], clamp((s - lengthList[low]) / Math.max(1e-5, lengthList[high] - lengthList[low])));
  }

  // The coils round the middle of the garden. `rise` tears them out of the water
  function readCoil(s, along, travel, into, rise) {
    const grown = COIL_START + COIL_GROW * along;
    const angle = -Math.PI / 2 - Math.log(grown / COIL_START) / COIL_GROW;
    // a wave runs along the coils, so the body crawls, faster while the song is loud
    const radius = grown + Math.sin(along * 0.17 - travel * 0.95) * 1.05 * smooth(4, 20, along);
    // it lifts only on the far side of the garden: before the lens it would hide the head
    const arch = 8 * Math.exp(-(((along - 102) / 12) ** 2)) + Math.max(0, Math.sin(along * 0.085 - travel * 0.475)) ** 3 * 2.4 * smooth(20, 45, along) * smooth(0.2, -0.4, Math.sin(angle));
    const torn = rise * Math.max(0, Math.sin(along * 0.085 - 0.4)) ** 2 * 15 * smooth(8, 26, along) * smooth(215, 180, along);
    return into.set(Math.cos(angle) * radius, mix(NECK_BASE.y, radiusAt(s) * 0.62, smooth(0, 14, along)) + arch + torn, Math.sin(angle) * radius);
  }

  const throne = (pos, dir, t, {swing, rise = 0} = {}) => {
    layNeck(pos, dir, NECK_BASE, swing ?? 0.75 + 0.25 * Math.sin(beatsAt(t) * Math.PI / 16));
    const neckLong = lengthList[64];
    const travel = wayAt(t);
    return (s, into) => (s <= neckLong ? readNeck(s, into) : readCoil(s, s - neckLong, travel, into, rise));
  };

  // Where the head is when nothing special happens: high before the coils, swaying over eight beats and nodding on each
  function restHead(t) {
    const beats = beatsAt(t);
    const kick = kickAt(t);
    const pos = new THREE.Vector3(Math.sin(beats * Math.PI / 4) * 3.6 + Math.sin(t * 0.31), 16.5 + Math.cos(beats * Math.PI / 2) * 0.9 - kick * 1.6, 7 + Math.sin(beats * Math.PI / 16) * 1.5 + kick * 0.9);
    const dir = new THREE.Vector3(Math.sin(beats * Math.PI / 4 + 0.6) * 0.28, -0.14 - kick * 0.2, 1).normalize();
    const flick = (t / 3.3) % 1;

    return {pos, dir, open: 0, shut: 0, tongue: flick < 0.24 ? Math.sin((flick / 0.24) * Math.PI) : 0};
  }

  // The head during a strike at `at`: it draws back, shoots at `target` faster than the eye, holds, and comes back
  function strikeHead(rest, t, at, target, mirror = 1) {
    const u = t - at;
    const drawn = smooth(-1.4, -0.45, u) * (1 - smooth(-0.14, -0.02, u));
    const out = smooth(-0.15, 0.01, u) * (1 - smooth(0.75, 1.7, u));
    const toward = target.clone().sub(rest.pos).normalize();
    const pos = rest.pos.clone().addScaledVector(toward, -5 * drawn);
    pos.y += drawn * 2;
    // it does not come quite head-on: turned a little, so the eye, the fangs and both jaws are seen at once
    const turned = toward.clone().applyAxisAngle(UP, mirror * (isTall ? 0.42 : 0.62));
    const reached = target.clone().addScaledVector(toward, -(HEAD_LONG * HEAD_SIZE * 0.6 + 14.5)).addScaledVector(turned, -HEAD_LONG * HEAD_SIZE * 0.4);
    reached.y -= 0.8;
    pos.lerp(reached, out);
    const dir = rest.dir.clone().lerp(turned, Math.max(out, drawn)).normalize();
    pos.x += Math.sin(t * 57) * out * 0.12;

    return {pos, dir, open: Math.max(smooth(-0.8, -0.2, u) * 0.3, out * 0.85) * (1 - smooth(0.6, 1.3, u)), shut: 0, tongue: 0};
  }

  // Where each way of striking is seen from, where the head draws back to, and what the body does behind it. Places are in the garden's measure.
  // `eye` the lens, `look` what it looks at, `ready` the drawn back head, `place` whose way the body follows (none: the coils in the middle).
  // `yaw`, `pitch`: from which side and height of its own head the lens sees the gaping mouth; `roll`: how the head turns as it comes
  function readStrikeStage(way) {
    const at = (place, x, y, z) => new THREE.Vector3((place ? PLACE_AT[place][0] : 0) + x, y, (place ? PLACE_AT[place][1] : 0) + z);
    const stages = {
      left: {eye: [-6, 8, 46], look: [0, 13.5, 0], ready: [3, 19, 1], fov: 46, yaw: 0.65, pitch: 0.36, roll: [-0.3, 0.06]},
      water: {place: "swim", eye: [4, 16, 29], look: [0, 3, 0], ready: [0, -11, -6], fov: 50, handle: new THREE.Vector3(0, 2, 0),
              yaw: -0.7, pitch: 0.24, roll: [0.55, 0.14]},
      above: {place: "arches", eye: [9, 3.5, 36], look: [0, 20, 2], ready: [-3, 28, 9], fov: 52, handle: new THREE.Vector3(0, 16, 0),
              yaw: 0.6, pitch: -0.08, roll: [-0.35, 0.05]},
      past: {eye: [15, 8.5, 42], look: [1, 13, 0], ready: [-11, 18, 2], fov: 50, yaw: 1.15, pitch: 0.14, roll: [0.25, -0.1]},
      right: {eye: [22, 11, 40], look: [0, 13.5, 4], ready: [-7, 19, 2], fov: 46, yaw: -0.72, pitch: 0.3, roll: [-0.65, 0.12]},
      below: {eye: [2, 5, 44], look: [0, 12, 4], ready: [0, 24, 10], fov: 42, yaw: 0.72, pitch: -0.05, roll: [0.6, 0.2]},
    };
    const stage_ = stages[way];

    return {...stage_, way, eye: at(stage_.place, ...stage_.eye), look: at(stage_.place, ...stage_.look), ready: at(stage_.place, ...stage_.ready)};
  }

  // Turns a head of the size `scale` so that the middle of its open mouth stands `dist` from the lens `lens` in the direction `way`. The lens
  // is seen from the head `yaw` to its side and `pitch` above its level, so the mouth is never flat and upright before it
  function frameMouth(lens, way, dist, {yaw, pitch, roll = 0}, scale) {
    const seen = new THREE.Vector3(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw));
    const back = way.clone().negate();
    const frameOf = (forward, turned) => {
      const high = UP.clone().addScaledVector(forward, -UP.dot(forward)).normalize().applyAxisAngle(forward, turned);
      return new THREE.Matrix4().makeBasis(forward, high, new THREE.Vector3().crossVectors(forward, high));
    };
    const turn = frameOf(back, roll).multiply(frameOf(seen, 0).transpose());
    const target = lens.clone().addScaledVector(way, dist);

    return {pos: target.clone().sub(MOUTH.clone().applyMatrix4(turn).multiplyScalar(scale)), dir: new THREE.Vector3(1, 0, 0).applyMatrix4(turn),
            crown: new THREE.Vector3(0, 1, 0).applyMatrix4(turn), target: lens.clone().addScaledVector(way, Math.max(dist, 7))};          // what the lens looks at: never behind it
  }

  // Draws the head `pose` over to the framed one `reached` by the share `out`
  function towardMouth(pose, reached, out) {
    pose.pos.lerp(reached.pos, out);
    pose.dir.lerp(reached.dir, out).normalize();
    pose.crown = UP.clone().lerp(reached.crown, out).normalize();
    pose.target = reached.target;
  }

  // A strike at `at`: the head draws back and holds dead still, then shoots at the lens, turning as it comes, and is held there for a beat.
  // `rest` is the head as it was, `stage_` the way it comes. Gives the pose and how far the body follows
  function strikePose(rest, stage_, t, at) {
    const u = t - at;
    const drawn = smooth(-1.5, -0.8, u);
    const out = smooth(-0.22, 0.0, u);
    const toward = stage_.eye.clone().sub(stage_.ready).normalize();
    const way = toward.clone().negate();
    const full = isTall ? 19 : 13.5;
    const near = smooth(-0.05, 0.45, u);          // it goes on coming while it is held
    const angles = {yaw: stage_.yaw, pitch: stage_.pitch, roll: mix(...stage_.roll, smooth(-0.22, 0.4, u))};
    let dist = full + 2.5 * (1 - near), closing = 0;
    if (stage_.way === "above") {                 // the jaws close over the lens
      closing = smooth(0.1, 0.45, u);
      dist = mix(dist, -1.5, closing ** 1.6);
      angles.pitch = mix(angles.pitch, 0, closing);
      angles.roll += closing * 0.75;
    }
    if (stage_.way === "below") dist -= near * 1.5;
    if (stage_.way === "past") dist = mix(full + 8, 9.5, smooth(-0.05, 0.48, u));
    const reached = frameMouth(stage_.eye, way, dist, angles, HEAD_SIZE * STRIKE_GROW);
    const across = new THREE.Vector3().crossVectors(way, UP).normalize();
    const shift = new THREE.Vector3();
    if (stage_.way === "past") shift.addScaledVector(across, mix(-4, 7, smooth(-0.05, 0.48, u)));
    if (stage_.way === "below") shift.y = mix(4.5, -1, near);          // the fangs come down over the lens
    reached.pos.add(shift);
    reached.target.add(shift);
    const pose = {pos: rest.pos.clone().lerp(stage_.ready, drawn), dir: rest.dir.clone().lerp(toward, drawn).normalize(), shut: 0, tongue: 0};
    towardMouth(pose, reached, out);
    const open = Math.max(drawn * 0.22, smooth(-0.2, -0.02, u)) * (1 - closing * 0.55);

    return {...pose, open, drawn, out, closing, lift: (stage_.lift ?? 0) * out, grow: mix(1, STRIKE_GROW, out)};
  }

  // A body on a place's way `pointAt`: a neck curves from the head into the way, `from` units along it, and the rest follows the way.
  // `handle` bends the neck where the head stands far from the way
  function along(pos, dir, pointAt, from, handle) {
    const base = pointAt(from, new THREE.Vector3());
    layNeck(pos, dir, base, 0, handle ?? pointAt(from - 5, new THREE.Vector3()).sub(base).multiplyScalar(1.5));
    const neckLong = lengthList[64];
    return (s, into) => (s <= neckLong ? readNeck(s, into) : pointAt(from + s - neckLong, into));
  }

  // Lays the lens for a strike: it looks to the head as it comes, and the blow throws it back. Gives the field of view
  function aimStrike(stage_, pose, t, at, result) {
    const thrown = smooth(0.0, 0.13, t - at) * (1 - smooth(0.45, 1.6, t - at));
    const toward = stage_.eye.clone().sub(stage_.ready).normalize();
    eye.copy(stage_.eye).addScaledVector(toward, stage_.way === "past" || pose.closing > 0 ? 0 : thrown * 1.5);
    const head_ = pose.pos.clone().addScaledVector(pose.dir, 6);
    look.copy(stage_.look).lerp(head_, isTall ? 0.6 : 0).lerp(pose.target.clone().add(new THREE.Vector3(0, stage_.way === "past" ? 2.2 : 0.7, 0)), pose.out * (stage_.way === "past" ? 0.85 : 1));
    if (t >= at) result.shake += Math.exp(-(t - at) * 3.5) * 1.1;
    result.strikeAt = at;
    result.mouth = pose.target;
    result.aim = stage_.eye;
    result.way = stage_.way;
    result.close = pose.out > 0.3;
    if (pose.closing > 0) {
      result.swallow = pose.closing;
      result.tunnel = smooth(0.4, 0.8, pose.closing);          // inside its mouth the way down its throat opens
      result.tunnelSince = Math.max(0, t - at - 0.24);
    }
    return stage_.fov;
  }

  // How far a head of the nine is into its lunge at `at`: drawn back first, then out at the lens within three frames. With `hold` it stays
  const lunge = (t, at, hold = false) => ({
    drawn: smooth(at - 0.55, at - 0.2, t) * (1 - smooth(at - 0.09, at, t)),
    out: smooth(at - 0.09, at, t) * (hold ? 1 : 1 - smooth(at + 0.13, at + 0.42, t)),
    open: smooth(at - 0.13, at - 0.02, t) * (hold ? 1 : 1 - smooth(at + 0.22, at + 0.48, t)),
  });
  // Moves a head by its lunge `go`: drawn back from the lens at `aim`, then over to the framed pose `reached`
  function lungeHead(pose, aim, go, reached) {
    pose.pos.addScaledVector(aim.clone().sub(pose.pos).normalize(), -5 * go.drawn);
    towardMouth(pose, reached, go.out);
  }

  function lieHead(t) {
    const since = t - endFrom;
    const open = song.seconds - 1.8 - endFrom;
    const shut = smooth(1.0, 2.0, since) * (1 - smooth(open, open + 0.18, since));
    const pos = new THREE.Vector3(0, 2.4 + Math.sin(t * 1.3) * 0.15 + smooth(open, open + 0.5, since) * 1.1, 24);

    return {pos, dir: new THREE.Vector3(-1, 0.02, 0.08).normalize(), open: 0, shut, tongue: 0};
  }
  const lieAt = (pos, dir) => (s, into) => {
    const radius = 24 - LIE_GROW * s + smooth(214, 250, s) * 7;
    const angle = Math.PI / 2 + Math.log((24 - LIE_GROW * s) / 24) / LIE_GROW;
    into.set(Math.cos(angle) * radius, radiusAt(s) * 0.6, Math.sin(angle) * radius);
    if (s < 12) into.lerp(new THREE.Vector3().copy(pos).addScaledVector(dir, -s), 1 - smooth(0, 12, s));
    return into;
  };

  // Round the mountain: the head rears above the top, the body winds down round it. `squeeze` draws the coils in
  const turnList = [0];
  for (let s = 1; s <= 251; s += 1) {
    const y = Math.max(4, MOUNTAIN_HIGH - 6 - s * 0.27);
    turnList.push(turnList.at(-1) + 1 / (mountainWide(y) + radiusAt(s) * 0.9));
  }
  const mountainAt = (pos, squeeze, t) => (s, into) => {
    const place = clamp(s, 0, 250);
    const turn = mix(turnList[Math.floor(place)], turnList[Math.floor(place) + 1], place % 1);
    const y = Math.max(radiusAt(s) * 0.8, MOUNTAIN_HIGH - 6 - s * 0.27);
    const radius = (mountainWide(y) + radiusAt(s) * 1.3) * (1 - squeeze * 0.24 * smooth(6, 30, s));
    const angle = Math.PI / 2 - turn + 0.9 - wayAt(t) * 0.02;
    // the rock's ledges stand out further than its plain slope
    into.set(Math.cos(angle) * radius * 1.04, y, Math.sin(angle) * radius * 1.04);
    if (s < 26) {                                           // the neck stands up out of the top coil
      const share = smooth(0, 26, s);
      into.lerp(new THREE.Vector3(pos.x - s * 0.1, pos.y - s * 0.3, pos.z - s * 0.55), 1 - share);
    }
    return into;
  };
  const mountainHead = (t) => {
    const beats = beatsAt(t);
    return {pos: new THREE.Vector3(Math.sin(beats * Math.PI / 4) * 3, MOUNTAIN_HIGH + 13 + Math.sin(beats * Math.PI / 2), 9), dir: new THREE.Vector3(Math.sin(beats * Math.PI / 4) * 0.25, -0.05, 1).normalize(),
            open: 0.35 + kickAt(t) * 0.6, shut: 0, tongue: 0};
  };

  // 7. The events' parts
  const vein = buildVeinWorld(random);
  const mountain = buildMountain(random);
  const shards = buildShards(random);
  const rays = buildRays();
  const dust = buildDust(random);
  scene.add(vein, mountain, shards, rays, dust);
  // the columns nearest the middle, whose shadows the lamp of the light body throws over the pool
  [...garden.solidList].sort((one, two) => Math.hypot(one[0], one[1]) - Math.hypot(two[0], two[1])).slice(0, 20)
    .forEach(([x, z, radius], number) => water.uniforms.posts.value[number].set(x, z, radius / 1.8));
  const shed = eventList.find((event) => event.kind === "shed");
  const SHED_LONG = 3.8;                       // the wave of light runs from the snout to the tail in so many seconds
  const shedAt = (u) => -10 + 262 * clamp((u - 0.5) / SHED_LONG) ** 1.35;
  {
    const rest = restHead(shed.from);
    body.lay(throne(rest.pos, rest.dir, shed.from, {swing: 0.8}), {time: shed.from});
    const way = new THREE.Vector3();
    shards.place(Array.from({length: shards.count_}, () => {
      const s = -8 + 258 * random() ** 1.15;
      const ring = body.ringAt(Math.max(0, s));
      const angle = random() * Math.PI * 2;
      way.copy(body.acrossList[ring]).multiplyScalar(Math.cos(angle)).addScaledVector(body.ups[ring], Math.sin(angle)).normalize();
      const spot = body.centres[ring].clone().addScaledVector(way, body.radiusList[ring]);
      if (s < 0) spot.addScaledVector(rest.dir, -s);
      return {spot, out: way.clone(), at: shed.from + 0.5 + SHED_LONG * clamp((s + 10) / 262) ** (1 / 1.35)};
    }));
  }

  // 8. What happens on which beat: a drop from a fang on every fourth, splashes, sparks, the rings on the water
  const sparkList = [];
  const dropList = [];
  for (let number = 8; number < pulseList.length; number += 4) {
    const {t} = pulseList[number];
    // none while it is away from its resting place
    if (eventAt(t) || eventAt(t + 0.8) || t > endFrom - 1 || ["slow", "strike", "place"].includes(shotAt(t).name) || ["slow", "strike", "place"].includes(shotAt(t + 1).name)) continue;
    const rest = restHead(t);
    const from = rest.pos.clone().addScaledVector(rest.dir, 6.6 * HEAD_SIZE);
    from.y -= 1.9;
    const fall = Math.sqrt((2 * (from.y - 1.2)) / 30);
    dropList.push({t, from, land: t + fall});
    sparkList.push({x: from.x, y: 1.2, z: from.z, t: t + fall, colour: number % 8 ? 0x7aff20 : 0xc040ff, count: 90, speed: 11, life: 0.9, size: 0.7, lift: 1.6});
  }
  const hydra = eventList.find((event) => event.kind === "hydra");
  const splitList = SPLITS.map(([count, heads]) => ({t: beatAfter(hydra.from, count), heads}));
  // each head lunges at the lens on its own beat, the middle one last, and it keeps the lens
  const lungeList = Array.from({length: 9}, (_, number) => beatAfter(hydra.from, 11 + number));
  const hydraHit = lungeList[8];
  for (let beat = 1; beat < 14; beat += 2) {                 // the coils tear out of the water
    const t = beatAfter(hydra.from, beat);
    for (let number = 0; number < 9; number += 1) {
      const angle = random() * Math.PI * 2, far = 11 + random() * 18;
      sparkList.push({x: Math.cos(angle) * far, y: 0.4, z: Math.sin(angle) * far, t: t + random() * 0.2, colour: 0x9fd8ff, count: 90, speed: 17, life: 1.1, size: 1.1, lift: 2});
    }
  }
  for (const {t, heads} of splitList) {
    for (let number = heads - 2; number < heads; number += 1) sparkList.push({x: Math.sin(EXTRA_ANGLES[number]) * 8, y: 22, z: 4, t, colour: 0xc8ff60, count: 260, speed: 30, life: 0.8, size: 1.2});
  }
  const breakAt = beatAfter(mix(shed.from, shed.to, 0.72), 0);
  for (let number = 0; number < 26; number += 1) {
    const angle = random() * Math.PI * 2, y = random() * MOUNTAIN_HIGH;
    sparkList.push({x: Math.cos(angle) * mountainWide(y), y, z: Math.sin(angle) * mountainWide(y), t: breakAt + random() * 0.6, colour: number % 2 ? 0xffd090 : 0xd070ff, count: 200, speed: 46, life: 1.8, size: 2.4});
  }
  for (let t = endFrom + 0.3; t < song.seconds; t += beatLength * 2) {          // it breathes out mist
    for (let puff = 0; puff < 5; puff += 1) sparkList.push({x: -13.6 - puff * 0.9, y: 2.8, z: 24.6, t: t + puff * 0.09, colour: 0x123428, count: 9, speed: 2.2, life: 2.2, size: 3.4, lift: 0.5});
  }
  // the water bursts where it breaks through, the chains where they break, and dust where a strike stops
  strikeList.forEach((strike) => {
    if (strike.way !== "water") return;
    const [x, z] = PLACE_AT.swim;
    for (let number = 0; number < 7; number += 1) {
      sparkList.push({x: x + (random() - 0.5) * 9, y: 0.3, z: z + 4 + (random() - 0.5) * 8, t: strike.t - 0.08 + number * 0.03, colour: number % 2 ? 0xbfe4ff : 0x88b8e0, count: 130, speed: 26, life: 1.4, size: 0.6, lift: 2.4});
    }
  });
  const gate = shotList.find((shot) => shot.place === "gate");
  for (const x of [-7, 0, 7]) sparkList.push({x: PLACE_AT.gate[0] + x, y: 8, z: PLACE_AT.gate[1], t: gate.burst, colour: 0xd8e4ff, count: 160, speed: 30, life: 1.1, size: 0.8});
  sparkList.sort((one, two) => one.t - two.t);
  const sparks = buildSparks(sparkList, random, {drag: 1.6, fall: 9});
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({color: 0xffffff}));
  scene.add(sparks, drop);

  // Each group of frequencies measured against its own quiet and loud over the whole song
  const rangeList = Array.from({length: 24}, (_, number) => {
    const list = pulseList.map((pulse) => song.bandAt(pulse.t + 0.04, number / 23)).sort((one, two) => one - two);
    return [list[Math.floor(list.length * 0.1)], list[Math.floor(list.length * 0.95)]];
  });
  const levelAt = (t) => (share) => {
    const [low, high] = rangeList[Math.round(clamp(share) * 23)];
    return clamp((song.bandAt(t, share) - low) / Math.max(0.08, high - low)) * clamp(song.read(song.loudness, t) * 2.4);
  };

  // How far the venom has crept and how strongly it glows
  const readKeys = (keyList, t) => {
    const place = keyList.findLastIndex(([at]) => at <= t);
    if (place < 0) return keyList[0][1];
    const [from, one] = keyList[place];
    const [to, two] = keyList[place + 1] ?? [from + 1, one];
    return mix(one, two, clamp((t - from) / (to - from)));
  };
  const partStart = (number) => song.parts[Math.min(number, song.parts.length - 1)].t;
  const REACH_KEYS = [[0, 0], [partStart(1), 0.6], [partStart(2), 24], [partStart(3), 34], [partStart(5), 70], [partStart(6), 105], [partStart(12), 110], [partStart(13), 135], [endFrom, 230]];
  const GLOW_KEYS = [[0, 0.28], [partStart(1), 0.6], [partStart(3) - 0.1, 0.75], [partStart(3), 1.05], [partStart(8), 1], [partStart(8) + 4, 0.4], [partStart(12), 0.45], [partStart(12) + 1, 0.95], [endFrom, 1.05], [song.seconds, 0.8]];

  // The light of each part
  const loudCycle = ["storm", "dusk", "storm", "green", "dusk"];
  let loudNumber = 0;
  const moodList = song.parts.map((part, number) => {
    if (!number) return "moon";
    if (number === song.parts.length - 1) return "moon";
    if (part.level < 0.2) return "deep";
    if (part.level < 0.5) return number % 2 ? "green" : "deep";
    loudNumber += 1;
    return loudCycle[(loudNumber - 1) % loudCycle.length];
  });
  const colour = new THREE.Color(), second = new THREE.Color();
  const blend = (one, two, share, into) => into.set(one).lerp(second.set(two), share);

  function paint(t, forced, bolt) {
    const number = song.parts.findLastIndex((part) => part.t <= t);
    const share = forced ? 1 : smooth(0, 1.2, t - song.parts[Math.max(0, number)].t);
    const two = MOODS[forced ?? moodList[Math.max(0, number)]];
    const one = forced ? two : MOODS[moodList[Math.max(0, number - 1)]];
    const kick = kickAt(t);
    for (const name of ["zenith", "horizon", "moon"]) blend(one[name], two[name], share, sky.uniforms[name].value);
    sky.uniforms.time.value = t;
    sky.uniforms.flash.value = bolt;
    blend(one.fog, two.fog, share, scene.fog.color);
    scene.fog.density = mix(one.thick, two.thick, share);
    scene.environment = environmentDict[forced ?? moodList[Math.max(0, share < 0.5 ? number - 1 : number)]];
    scene.environmentIntensity = (0.62 + kick * 0.2) * (forced === "storm" ? 0.75 : 1);
    blend(one.key, two.key, share, key.color);
    key.intensity = mix(one.keyPower, two.keyPower, share) * (1 + kick * 0.14 + bolt);
    blend(one.fill, two.fill, share, fill.color);
    fill.intensity = 2.4 + kick * 0.7;
    blend(one.rim, two.rim, share, back.color).lerp(colour.set(0xdde6f0), 0.4);           // pale, so the glass stays black under it
    back.intensity = 1.7 + kick * 1.0 + bolt * 3;
    hemisphere.color.copy(sky.uniforms.horizon.value).lerp(colour.set(0xb0b8c8), 0.55);
    hemisphere.groundColor.copy(sky.uniforms.zenith.value);
    hemisphere.intensity = 0.55 + bolt;
    venom.rim.value.copy(back.color).multiplyScalar(0.16 + kick * 0.14);
    blend(one.one, two.one, share, venom.one.value);
    blend(one.two, two.two, share, venom.two.value);
    water.uniforms.fogColour.value.copy(scene.fog.color);
    water.uniforms.thick.value = scene.fog.density;
    mist.uniforms.colour.value.copy(scene.fog.color).lerp(colour.copy(sky.uniforms.horizon.value), 0.7);
    mist.uniforms.time.value = t;
    underside.material.uniforms.colour.value.copy(sky.uniforms.horizon.value).multiplyScalar(0.26);
    underside.material.uniforms.time.value = t;
  }

  // 9. The views. Each gives where the lens is and what it looks at, `since` its start; `rest` is the head when it does not strike
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  const VIEWS = {
    place: ({shot, since, side, rest}) => {          // the snake elsewhere in the garden
      const view = places.readView(shot.place, since, side, rest, isTall);
      eye.copy(view.eye);
      look.copy(view.look);
      return view.fov;
    },
    front: ({since, side, rest}) => {
      eye.set(side * (9 - since), 11 + since * 0.4, 43 - since * 1.6);
      look.set(rest.pos.x * 0.8, 13.5, 4);
      return 39;
    },
    low: ({since, side, rest}) => {
      eye.set(side * (12 - since), 7.6 + since * 0.2, 34.5 - since * 0.6);
      look.copy(rest.pos).add(new THREE.Vector3(0, -2.6, 0));
      return 50;
    },
    eye: ({since, side, rest}) => {                   // the eye very close, the garden mirrored in it
      const out = new THREE.Vector3(side, 0.14, 0.62).normalize();
      head.updateMatrixWorld();
      head.readEye(side, look);
      eye.copy(look).addScaledVector(out, 13.5 - since);
      look.addScaledVector(rest.dir, 0.6);
      return 34;
    },
    three: ({since, side, rest}) => {
      eye.set(side * (25 - since * 1.5), 21 - since * 0.7, 29);
      look.set(rest.pos.x * 0.5, 9, -1);
      if (isTall) look.set(rest.pos.x * 0.9, 11, rest.pos.z * 0.9);          // the narrow picture looks at the head itself
      return 45;
    },
    side: ({since, side, rest}) => {
      eye.set(side * 23, 12 + since * 0.5, 27 - since * 2);
      look.set(0, 10.5, rest.pos.z - 1);
      if (isTall) look.set(rest.pos.x * 0.9, 11.5, rest.pos.z + 2);
      return 46;
    },
    scales: ({since, side}) => {                       // along the scales as over a landscape
      const s = 62 - since * 4.5;
      const ring = body.ringAt(s), ahead = body.ringAt(s - 9);
      eye.copy(body.centres[ring]).addScaledVector(body.ups[ring], 5.2).addScaledVector(body.acrossList[ring], side * 1.6);
      look.copy(body.centres[ahead]).addScaledVector(body.ups[ahead], 2.2);
      return 56;
    },
    spiral: ({since, side}) => {
      eye.set(Math.sin(since * 0.2 * side) * 4, (isTall ? 82 : 66) - since * 3, 13);
      look.set(0, 0, 5);
      return 46;
    },
    water: ({since, side, rest}) => {                  // from below the surface
      eye.set(side * (5 - since), -23, 28 - since);          // deep, so the coils do not stand before the head
      look.copy(rest.pos).multiplyScalar(0.8);
      return 46;
    },
    name: ({since, rest}) => {                         // past the broken column that carries the name, up to the snake
      const stone = nameStone.position;
      eye.set(stone.x + (isTall ? -1 : -2) - since * 0.2, 9.6 + since * 0.1, stone.z + (isTall ? 25 : 21) - since * 0.3);
      look.set(stone.x - (isTall ? 4.5 : 5.5), isTall ? 5 : 4.6, stone.z - 6);
      return 52;
    },
    far: ({since, side}) => {
      eye.set(side * (26 - since * 2), 24 - since * 0.8, 70 - since * 2);
      look.set(0, 10, -8);
      return 42;
    },
    jaw: ({since, rest}) => {                          // from inside the open jaws, out past the fangs
      head.updateMatrixWorld();
      head.localToWorld(eye.set(0.5 + since * 0.15, -0.35, 0));          // deep in the throat, under the roof of the mouth
      look.copy(head.localToWorld(new THREE.Vector3(10, -1.3, 0)));
      return 80;
    },
    flowers: ({since, side, rest}) => {                // the wall that hears the music, the head before it
      eye.set(side * (7 - since), 17 + since * 0.3, 40 - since);
      look.set(rest.pos.x * 0.4, 12.5, -12);
      return 48;
    },
    slow: ({since, shot}) => {
      const gone = clamp(since / (shot.to - shot.from));
      eye.set(3, 13, 46);
      look.set(0, mix(11.5, 14, gone), 4);
      return mix(44, 37, gone);
    },
  };

  // 10. One frame: the snake's pose, the lens, and what is seen
  const visible = (part, seen) => { part.visible = seen; };
  let current = {name: "open", kind: "view"};
  const shown = {pos: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0)};

  function frame(t) {
    const event = eventAt(t);
    const kick = kickAt(t);
    const result = {pose: null, point: null, fov: 46, roll: 0, shake: kick * 0.12, mood: null, rise: 0, hydra: 0, shedTo: -100, inVein: false, mountain: -1, guest: null, flash: 0, girth: 1, name: ""};
    if (t >= endFrom) {
      const since = t - endFrom;
      const pose = lieHead(t);
      result.pose = pose;
      result.point = lieAt(pose.pos, pose.dir);
      head.position.copy(pose.pos);
      const down = smooth(0, 1.6, since);
      const near = smooth(1.2, 2.6, since) * (1 - smooth(song.seconds - endFrom - 1.3, song.seconds - endFrom, since) * 0.35);
      const close = isTall ? new THREE.Vector3(-13.5, 6, mix(55, 49, smooth(2, 5, since))) : new THREE.Vector3(-5.6, 4.4, mix(42, 36, smooth(2, 5, since)));
      eye.set(-8, mix(58, 32, down), mix(82, 64, down)).lerp(close, near);
      look.set(0, 2, 6).lerp(new THREE.Vector3(isTall ? -6.5 : -5, 3, 24), near);
      result.fov = mix(46, 36, near);
      result.shake = 0;
      result.mood = since > 0.2 ? "moon" : null;
      result.name = "end";
      return result;
    }
    if (!event) {
      const shot = shotAt(t);
      const since = t - shot.from;
      let rest = restHead(t);
      // away from the coils the snake follows the place's own way
      if (shot.name === "place") rest = {...rest, ...places.readWay(shot.place, since, t, {kick, beats: beatsAt(t)})};
      let pose = rest;
      let point = null;
      // the lens first; the views that follow the body read the pose it has at rest
      if (shot.name === "scales") body.lay(throne(rest.pos, rest.dir, t), {time: t});
      if (shot.name === "eye" || shot.name === "jaw") {
        if (shot.name === "jaw") pose = {...rest, open: 1, tongue: 0};
        placeHead(head, pose, t);
      }
      if (shot.name === "place") {
        result.fov = VIEWS.place({shot, since, side: shot.side, rest});
        point = along(pose.pos, pose.dir, rest.pointAt, 12);
        result.place = shot.place;
        if (shot.place === "gate") result.burst = t - shot.burst;
      } else if (shot.name === "strike") {
        const at = shot.strike.t;
        const stage_ = readStrikeStage(shot.strike.way);
        const way = stage_.place && places.readWay(stage_.place, since * 0.1, t, {beats: beatsAt(t)});
        pose = strikePose(way ? {...rest, ...way} : rest, stage_, t, at);
        point = way ? along(pose.pos, pose.dir, way.pointAt, 18, stage_.handle) : null;
        result.fov = aimStrike(stage_, pose, t, at, result);
        result.place = stage_.place ?? null;
      } else if (shot.name === "slow") {
        const long = shot.to - shot.from;
        const come = smooth(0, long - 3, since);
        const slowRest = {...rest, pos: new THREE.Vector3(Math.sin(since * 0.75) * 6 * (1 - come * 0.75), mix(12.5, 15.5, come), mix(2, 13, come)),
                          dir: new THREE.Vector3(Math.sin(since * 0.75 + 1) * 0.35 * (1 - come), -0.1, 1).normalize(), tongue: Math.max(0, Math.sin(since * 2.2)) ** 6 * (since < long - 2.5 ? 1 : 0)};
        const stage_ = readStrikeStage("below");
        stage_.look.y = mix(11.5, 14, clamp(since / long));
        stage_.fov = mix(44, stage_.fov, smooth(0, long, since));
        pose = strikePose(slowRest, stage_, t, dropStrike.t);
        result.shake = 0;
        result.fov = aimStrike(stage_, pose, t, dropStrike.t, result);
      } else result.fov = VIEWS[shot.name]({since, side: shot.side, rest, shot});
      result.pose = pose;
      result.point = point ?? throne(pose.pos, pose.dir, t);
      result.guest = shot.guest;
      result.name = shot.name;
      result.shot = shot;
      for (const strike of [...strikeList, dropStrike ?? {t: -9}]) if (t >= strike.t) result.shake += Math.exp(-(t - strike.t) * 4) * 0.7;
      return result;
    }
    const u = t - event.from;
    const long = event.to - event.from;
    result.name = event.kind;
    if (event.kind === "vein") {
      const dive = 2.0, heartAt = long - 5.2, out = long - 2.6;
      if (u < dive) {                                      // it bites at the lens, and the lens goes in through a fang
        eye.set(5, 9, 38);
        const rest = restHead(event.from);
        result.pose = {...strikeHead(rest, t, event.from + 0.16, eye.clone()), open: 1};
        placeHead(head, result.pose, t);
        head.pose(result.pose);
        head.updateMatrixWorld();
        const tip = head.readFang(new THREE.Vector3());
        const go = smooth(0.55, dive, u) ** 2;
        const from = eye.clone();
        eye.lerpVectors(from, tip.clone().addScaledVector(result.pose.dir, 0.8), go);
        look.copy(result.pose.pos).addScaledVector(result.pose.dir, 5).lerp(tip, smooth(0.2, 1.2, u));
        result.fov = mix(50, 70, go);
        result.flash = smooth(dive - 0.2, dive, u) * 0.65;
        result.point = throne(result.pose.pos, result.pose.dir, t);
      } else if (u < out) {                                // through the vein to the heart
        const share = clamp((u - dive) / (heartAt - dive));
        const beat = beatAt(t);
        const surge = (beat.share < 0.5 ? smooth(0, 0.5, beat.share) : 1) * (1 - share) * 9;
        const d = (VEIN_LONG - 26) * (share * 0.75 + share * share * (1 - share) * 0.25 + smooth(0, 1, share) * 0.25) + (share < 1 ? surge - 9 * (1 - share) * beat.share : 0) + smooth(heartAt, out, u) * 9;
        veinSpot(Math.max(2, d), eye);
        veinSpot(Math.max(2, d) + 16, look);
        const turn = veinSpot(d + 30, new THREE.Vector3()).x - veinSpot(d + 4, new THREE.Vector3()).x;
        result.roll = clamp(-turn * 0.035, -0.6, 0.6) * (1 - smooth(0.85, 1, share));
        result.fov = 74 - smooth(heartAt - 1, heartAt, u) * 14 - kick * 8;
        // the heart beats twice on each beat of the song, hard and then softer
        const lubdub = Math.max(Math.exp(-((beat.age - 0.04) ** 2) / 0.0022), 0.65 * Math.exp(-((beat.age - 0.23) ** 2) / 0.0022));
        result.inVein = {d: Math.max(2, d), light: smooth(heartAt + 1.3, out, u), pump: lubdub};
        result.flash = Math.max((1 - smooth(dive, dive + 0.4, u)) * 0.5, smooth(out - 0.12, out, u) * 0.4);
        result.shake = kick * 0.3;
        result.pose = restHead(t);
        result.point = throne(result.pose.pos, result.pose.dir, t);
      } else {                                             // and out through the eye
        const gone = smooth(0, long - out, u - out);
        const rest = restHead(t);
        result.pose = rest;
        placeHead(head, rest, t);
        head.updateMatrixWorld();
        head.readEye(-1, look);                             // the eye on the right of the picture, as the head looks at the lens
        const way = new THREE.Vector3(0.9, 0.14, 0.55).normalize();
        eye.copy(look).addScaledVector(way, 4.6 + gone ** 1.6 * 42);
        look.lerp(new THREE.Vector3(0, 11, 2), smooth(0.35, 1, gone));
        result.fov = mix(52, 46, gone);
        result.flash = (1 - smooth(out, out + 0.3, u)) * 0.45;
        result.point = throne(rest.pos, rest.dir, t);
      }
      return result;
    }
    if (event.kind === "hydra") {
      const rise = smooth(0, 1.6, u) * (1 - smooth(long - 0.8, long, u));
      const count = splitList.filter((split) => split.t <= t).at(-1)?.heads ?? 0;
      const up = smooth(0.2, 2.2, u);
      const last = lunge(t, hydraHit, true);
      eye.set(Math.sin(u * 0.23 - 0.9) * 26 * (1 - smooth(1, 7, u)), mix(3, 4, up), mix(46, isTall ? 70 : 62, smooth(0.3, 3.5, u)));
      look.set(0, mix(13, isTall ? 27 : 22, smooth(0.3, 2.6, u)), 0);
      const pose = restHead(t);
      pose.pos.lerp(new THREE.Vector3(Math.sin(beatsAt(t) * Math.PI / 8) * 2, isTall ? 43 : 34, 7), up);
      pose.dir.lerp(eye.clone().sub(pose.pos).normalize(), 0.65).normalize();
      // the last lunge: its fangs stand left and right, and the lens goes on into its dark throat
      const swallow = smooth(hydraHit + 0.35, hydraHit + 1.5, t);
      lungeHead(pose, eye, last, frameMouth(eye, pose.pos.clone().sub(eye).normalize(), mix(isTall ? 25 : 20, -1.5, swallow),
                {yaw: mix(0.32, 0.04, swallow), pitch: mix(0.28, 0, swallow), roll: mix(-0.45, 0.22, swallow)}, HEAD_SIZE * 1.9));
      pose.open = Math.max(kick * 0.4 * (1 - last.drawn), last.drawn * 0.4, last.open) * up;
      pose.tongue = 0;
      pose.grow = mix(1.4, 1.9, last.out);
      look.lerp(pose.target, last.out);
      for (const at of lungeList) if (t >= at) result.shake += Math.exp(-(t - at) * 5) * 0.9;
      result.pose = pose;
      result.rise = rise;
      result.hydra = count;
      result.swallow = last.out;
      result.tunnel = smooth(0.4, 0.85, swallow);          // and down it the lens looks
      result.tunnelSince = Math.max(0, t - hydraHit - 0.82);
      result.point = throne(pose.pos, pose.dir, t, {swing: 0.35, rise});
      result.fov = isTall ? 57 : 54;
      result.mood = "storm";
      result.shake += kick * 0.3;
      result.roll = Math.sin(u * 0.9) * 0.03;
      result.flash = Math.max(u < 0.25 ? (1 - smooth(0, 0.25, u)) * 0.4 : 0, smooth(long - 0.22, long, u) * 0.75);
      return result;
    }
    // the shed: the glass bursts off, the body of light takes a mountain and breaks it
    const lightFrom = beatAfter(event.from + 0.5 + SHED_LONG + 0.3, 0);
    result.mood = t < lightFrom ? "deep" : "dusk";
    result.shedTo = t < event.from + 0.5 ? -100 : shedAt(u);
    if (t < lightFrom) {
      const rest = restHead(event.from);
      rest.open = smooth(0.2, 0.7, u) * (0.75 + kick * 0.2) * (1 - smooth(1.6, 3.0, u) * 0.75);
      rest.pos.y += smooth(0, 2, u) * 2;
      rest.tongue = 0;
      result.pose = rest;
      result.point = throne(rest.pos, rest.dir, event.from, {swing: 0.8});
      const go = smooth(0.4, lightFrom - event.from, u);
      eye.set(mix(15, -30, go), mix(9, 36, go), mix(30, 56, go));
      // it turns its gape aside of the lens as the lens goes round, so the open mouth is never flat before it
      const aside = eye.clone().sub(rest.pos).setY(0).normalize().applyAxisAngle(UP, -0.7);
      rest.dir.lerp(aside, smooth(0, 0.5, u)).normalize();
      look.copy(rest.pos).lerp(new THREE.Vector3(0, 5, 0), smooth(0.1, 0.8, go));
      result.fov = 46 + go * 6;
      result.shake = 0.12 + kick * 0.4;
    } else {
      const age = t - lightFrom;
      result.broke = t - breakAt;
      const squeeze = smooth(1.2, breakAt - lightFrom, age) * 0.55 + smooth(breakAt - lightFrom, breakAt - lightFrom + 0.7, age) * 0.45 + kick * 0.06;
      const pose = mountainHead(t);
      const broke = t - breakAt;
      pose.pos.y -= smooth(0, 1.6, broke) * 16;
      pose.open = broke > 0 ? 1 : 0.12 + kick * 0.3;
      if (broke > 0) pose.dir.applyAxisAngle(UP, smooth(0, 0.4, broke) * 0.75);          // its roar is seen from the side
      result.pose = pose;
      result.point = mountainAt(pose.pos, squeeze, t);
      result.mountain = Math.max(0, broke);
      result.girth = 1.6;
      const swing = -0.75 + age * 0.14;
      const near = smooth(0, 1.6, age);
      const far = mix(75, isTall ? 140 : 128, near) - smooth(breakAt - lightFrom - 1.4, breakAt - lightFrom, age) * (1 - smooth(0, 0.3, broke)) * 18 + smooth(0, 2.5, broke) * 22;
      eye.set(Math.sin(swing) * far, mix(60, 16, near), Math.cos(swing) * far);
      look.set(0, mix(72, 42, near) - smooth(0, 2.5, broke) * 8, 0);
      result.fov = 48;
      result.shake = 0.15 + kick * 0.5 + (broke > 0 ? Math.exp(-broke * 1.4) * 2.2 : 0);
      result.flash = Math.max((1 - smooth(0, 0.35, age)) * 0.6, broke > 0 ? Math.exp(-broke * 5) * 0.35 : 0, smooth(event.to - 0.3, event.to, t) * 0.6);
    }
    if (u < 0.25) result.flash = (1 - smooth(0, 0.25, u)) * 0.4;                // the event breaks in with a flash

    return result;
  }

  const basis = new THREE.Matrix4(), side = new THREE.Vector3(), crown = new THREE.Vector3();
  function placeHead(part, pose, t) {
    part.position.copy(pose.pos);
    part.scale.setScalar(HEAD_SIZE);          // the views that ask the head where its eye and fangs are need it at its shown size
    crown.copy(pose.crown ?? UP);
    crown.addScaledVector(pose.dir, -crown.dot(pose.dir)).normalize();
    side.crossVectors(pose.dir, crown);
    basis.makeBasis(pose.dir, crown, side);
    part.quaternion.setFromRotationMatrix(basis);
  }

  const flashPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {power: {value: 0}, colour: {value: new THREE.Color()}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform float power; uniform vec3 colour; varying vec2 vAt;
      void main() { float far = length(vAt); gl_FragColor = vec4(mix(colour * 1.6, colour * 0.55, smoothstep(0.0, 1.2, far)), power * 0.92); }`,
  }));
  flashPlane.frustumCulled = false;
  flashPlane.renderOrder = 10;
  scene.add(flashPlane);
  const throatWay = buildThroatWay();
  scene.add(throatWay);

  const guestPlace = {spot: new THREE.Vector3(), right: new THREE.Vector3(), turn: 0, isTall};
  function placeGuest(shot, t) {
    // where it stands is set from the lens at the middle of the view
    const rest = restHead(shot.from + 1.5);
    const keptEye = eye.clone(), keptLook = look.clone();
    VIEWS[shot.name]({since: (shot.to - shot.from) / 2, side: shot.side, rest, shot});
    const guest = GUESTS[shot.guest];
    const forward = look.clone().sub(eye).normalize();
    const right = new THREE.Vector3().crossVectors(forward, UP).normalize();
    const upward = new THREE.Vector3().crossVectors(right, forward);
    const fov = VIEWS[shot.name]({since: (shot.to - shot.from) / 2, side: shot.side, rest, shot}) * (isTall ? 1.45 : 1);
    const high = Math.tan((fov * Math.PI) / 360) * guest.far;
    guestPlace.spot.copy(eye).addScaledVector(forward, guest.far).addScaledVector(right, guest.across * high * camera.aspect * shot.side).addScaledVector(upward, guest.up * high);
    if (shot.guest === "heron") guestPlace.spot.y = Math.max(0, guestPlace.spot.y - 4);
    if (shot.guest === "lotus") guestPlace.spot.y = Math.max(0.15, guestPlace.spot.y - 1);
    guestPlace.right.copy(right);
    guestPlace.turn = Math.atan2(right.x, right.z) - Math.PI / 2 + (shot.guest === "heron" ? (shot.side > 0 ? Math.PI * 0.9 : 0.1) : 0);
    eye.copy(keptEye);
    look.copy(keptLook);
  }

  // What the body of light does to the place: shafts leave it between the scales, its lamp circles over the pool and the shadows of the
  // columns turn with it; when the mountain breaks, light and ash burst out of it
  function showLight(t, state) {
    const lit = state.shedTo > 0;
    // the heart cracks and light pours out of it
    const cracked = state.inVein?.light ?? 0;
    if (cracked > 0.02) {
      const heart = veinSpot(VEIN_LONG + 18, new THREE.Vector3());
      rays.visible = true;
      rays.lay((number, from, way) => {
        const angle = number * 2.4, up = 1 - 2 * ((number * 0.618) % 1);
        way.set(Math.cos(angle) * Math.sqrt(1 - up * up), up, Math.sin(angle) * Math.sqrt(1 - up * up) * 0.6 + 0.4).normalize();
        from.copy(heart).addScaledVector(way, 8);
        return [14 + 40 * ((number * 0.37) % 1) * cracked, 0.5 + 1.6 * ((number * 0.73) % 1), cracked * (0.1 + 0.14 * state.inVein.pump)];
      });
      water.uniforms.lamp.value.set(0, 0, 0, 0);
      dust.visible = false;
      return;
    }
    const broke = state.broke ?? -1;
    rays.visible = lit;
    water.uniforms.lamp.value.set(0, 0, 0, 0);
    dust.visible = false;
    if (!lit) return;
    const age = t - shed.from;
    const reached = Math.min(235, state.shedTo);
    const centre = new THREE.Vector3(0, MOUNTAIN_HIGH * 0.45, 0);
    rays.lay((number, from, way) => {
      const share = (number * 0.618) % 1;
      const turn = number * 2.4 + age * 0.5;
      if (broke > 0 && number % 2) {
        from.copy(centre);
        way.set(Math.cos(turn) * (1 - share * 0.5), Math.sin(number * 1.7) * 0.8 + 0.3, Math.sin(turn) * (1 - share * 0.5));
        return [30 + share * 110, 1.4 + share * 4, Math.exp(-broke * 1.1) * 0.55];
      }
      const s = 2 + share * Math.max(1, reached - 4);
      const ring = body.ringAt(s);
      way.copy(body.acrossList[ring]).multiplyScalar(Math.cos(turn)).addScaledVector(body.ups[ring], Math.sin(turn));
      from.copy(body.centres[ring]).addScaledVector(way, body.radiusList[ring] * 0.9);
      const flicker = Math.max(0, Math.sin(number * 7.3 + beatsAt(t) * Math.PI));
      return [(5 + 11 * ((number * 0.37) % 1)) * (1 + kickAt(t) * 0.6) * (state.mountain >= 0 ? 1.8 : 1), 0.3 + 0.5 * ((number * 0.73) % 1), share * reached < reached - 3 ? 0.12 + flicker * 0.2 : 0];
    });
    const swing = age * 1.3;
    water.uniforms.lamp.value.set(Math.cos(swing) * 24, 14, Math.sin(swing) * 24, smooth(0.6, 2.2, age) * (0.62 + kickAt(t) * 0.3) * (broke > 0 ? 1 + Math.exp(-broke * 2) * 1.5 : 1));
    if (broke > 0) dust.show(broke);
  }

  // No column stands in the middle of the picture: not before a mouth that strikes, and none at all, near or far, where the snake comes out of
  // the mist
  let uprightList = null;
  const box = new THREE.Box3(), boxSize = new THREE.Vector3(), boxMiddle = new THREE.Vector3();
  function clearSight(state) {
    uprightList ??= [garden, ...places.group.children].flatMap((holder) => holder.children).flatMap((part) => {
      box.setFromObject(part);
      box.getSize(boxSize);
      box.getCenter(boxMiddle);
      const wide = Math.max(boxSize.x, boxSize.z);
      // columns, broken stumps and dead trees: whatever stands higher than it is wide
      const isUpright = boxSize.y > wide * 2.2 || (boxSize.y > 3 && boxSize.y > wide * 0.9 && wide < 14);
      return isUpright ? [{part, x: boxMiddle.x, z: boxMiddle.z, wide: wide / 2}] : [];
    });
    for (const {part} of uprightList) if (part.parent !== garden) part.visible = true;
    const isMist = state.place === "mist" && state.name === "place";
    if (!isMist && state.strikeAt === undefined) return;
    const aim = isMist ? {x: PLACE_AT.mist[0], z: PLACE_AT.mist[1]} : state.mouth;
    const toward = Math.atan2(aim.x - eye.x, aim.z - eye.z);
    const reach = Math.hypot(aim.x - eye.x, aim.z - eye.z) + 6;
    for (const {part, x, z, wide} of uprightList) {
      const far = Math.hypot(x - eye.x, z - eye.z);
      const off = Math.atan2(x - eye.x, z - eye.z) - toward;
      const half = Math.atan2(wide, Math.max(1, far));
      if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) - half < (isMist ? 0.11 : 0.3) && (isMist || far < reach)) part.visible = false;
    }
  }

  function draw(t, now, {isDry = false} = {}) {
    const state = frame(t);
    const {pose, name} = state;
    current = state;
    const beat = beatAt(t);
    const kick = kickAt(t);
    shown.pos.copy(pose.pos);
    shown.dir.copy(pose.dir);
    const stormy = name === "hydra" || (!state.mood && moodList[Math.max(0, song.parts.findLastIndex((part) => part.t <= t))] === "storm");
    const boltAge = t - (pulseList[Math.max(0, beat.number - (beat.number % 4))]?.t ?? 0);
    const bolt = stormy && boltAge < 0.3 ? Math.exp(-boltAge * 9) * (boltAge > 0.09 && boltAge < 0.14 ? 0.2 : 1) * (name === "hydra" ? 0.35 : 1) : 0;
    venom.beats.value = beatsAt(t);
    venom.reach.value = readKeys(REACH_KEYS, t);
    venom.glow.value = readKeys(GLOW_KEYS, t) * (0.9 + kick * 0.3);
    venom.shed.value = state.shedTo;
    paint(t, state.mood, bolt);

    const inVein = Boolean(state.inVein);
    const atMountain = state.mountain >= 0;
    for (const part of [gardenGroup, water, sky, mist]) visible(part, !inVein);
    for (const part of [flowers, nameStone]) visible(part, !inVein && !atMountain && name !== "hydra");
    nameStone.visible = name === "name" || name === "far";          // elsewhere it would stand before the head
    visible(head, !inVein);
    visible(body.mesh, !inVein);
    visible(vein, inVein);
    visible(mountain, atMountain);
    visible(hood, !inVein && !atMountain);

    // the body and the head
    body.lay(state.point, {time: t, breath: 1, girth: state.girth});
    placeHead(head, pose, t);
    head.visible = !inVein;
    head.scale.setScalar(state.girth * HEAD_SIZE * (pose.grow ?? 1));
    head.pose({open: pose.open, shut: pose.shut, tongue: pose.tongue, fire: 1 + kick * 0.6, time: t, lift: pose.lift});
    const bandOf = levelAt(t);
    hood.show(body, bandOf, {rise: name === "end" ? 0.2 : 1, girth: state.girth});
    flowers.show(bandOf, {shine: clamp(venom.glow.value, 0.45, 0.95), share: beat.share});

    extraList.forEach((extra, number) => {
      const born = state.hydra > number ? splitList.find((split) => split.heads > number).t : null;
      extra.head.visible = extra.neck.mesh.visible = born !== null && name === "hydra";
      if (!extra.head.visible) return;
      const grow = smooth(born, born + 0.4, t) * (1 - smooth(hydra.to - 0.8, hydra.to - 0.1, t));
      const a = extra.angle;
      const wave = beatsAt(t) * Math.PI / 4 + number * 1.7;
      const [across, up, deep, size] = EXTRA_SPOTS[number];
      const spot = new THREE.Vector3(across * (isTall ? 0.52 : 1) + Math.sin(wave) * 1.6, up * (isTall ? 1.45 : 1) + Math.cos(wave) * 1.4, deep);
      spot.lerp(shown.pos, 1 - grow);
      const dir = eye.clone().sub(spot).normalize().lerp(new THREE.Vector3(Math.sign(across) * 0.45, -0.1, 1).normalize(), 0.3).normalize();
      const own = {pos: spot, dir};
      const go = lunge(t, lungeList[number]);
      const big = Math.max(size, 1.75);
      // it comes along its own side of the picture
      const way = spot.clone().sub(eye).normalize().lerp(look.clone().sub(eye).normalize(), 0.35).normalize();
      lungeHead(own, eye, go, frameMouth(eye, way, isTall ? 21 : 15, LUNGE_ANGLES[number], big));
      const scale = mix(size, big, go.out);
      placeHead(extra.head, own, t);
      extra.head.scale.setScalar(Math.max(0.01, grow) * scale);
      extra.head.pose({open: Math.max(kick * 0.4 * ((beat.number + number) % 2), go.drawn * 0.4, go.open), fire: 1 + kick * 0.5, time: t});
      extra.crest.tip.color.copy(venom.two.value).multiplyScalar(1.4 + kick);
      const curve = new THREE.CubicBezierCurve3(own.pos, own.pos.clone().addScaledVector(own.dir, -13), new THREE.Vector3(across * 0.55, 10, -9), new THREE.Vector3(across * 0.14, -1, -5));
      const pointList = curve.getSpacedPoints(48);
      const long = curve.getLength();
      extra.neck.lay((s, into) => {
        const place = clamp(s / long) * 48;
        const low = Math.min(47, Math.floor(place));
        into.lerpVectors(pointList[low], pointList[low + 1], place - low);
        if (s > long) into.y -= s - long;
        return into;
      }, {time: t, girth: 0.4 + grow * 0.6});
    });

    // the lens
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    if (name === "spiral") camera.up.set(0, 0, -1);
    const reach = eye.distanceTo(look);
    camera.position.x += Math.sin(t * 61) * state.shake * reach * 0.006;
    camera.position.y += Math.cos(t * 53) * state.shake * reach * 0.006;
    camera.lookAt(look);
    camera.rotateZ(state.roll);
    camera.fov = state.fov * (1 - kick * (name === "slow" ? 0 : 0.035));
    camera.near = name === "eye" || name === "jaw" || name === "vein" || name === "end" || state.swallow > 0 ? 0.15 : 0.6;
    camera.far = 1500;
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    if (isDry) return;

    sky.position.copy(camera.position);
    underside.visible = camera.position.y < 0 && !inVein;
    water.visible = water.visible && camera.position.y > 0;
    // the light that throws shadows goes where the snake is
    const centre = state.place ? PLACE_AT[state.place] : [0, 0];
    key.position.set(centre[0] + (name === "end" ? -30 : -55), 62, centre[1] + 48);
    key.target.position.set(centre[0], 6, centre[1]);
    if (state.place === "mist") scene.fog.density *= 1.7;
    water.uniforms.thick.value = scene.fog.density;
    places.showChains(state.burst ?? -1);
    spray.visible = false;
    if (state.strikeAt !== undefined && state.way !== "past") spray.show(t, state.strikeAt, state.mouth, state.aim);
    fill.position.set(60, 14, 20);
    back.position.set(20, state.place ? 75 : 30, -60);          // high over a place, or it glares off the flat stone there
    blaze.color.copy(venom.one.value);
    blaze.position.copy(shown.pos);
    blaze.position.y -= 7;
    blaze.intensity = (8 + kick * 55) * venom.glow.value * (state.shedTo > 100 ? 3 : 1) * (1 - pose.open * 0.7) * (name === "hydra" ? 0.6 : 1) * (name === "water" ? 0 : 1) * (name === "place" ? 0.08 : name === "strike" ? 0.4 : 1);          // on stone it would glare
    if (name === "scales") back.intensity *= 0.5;          // close over the scales it would wash them out
    // inside the open jaws the neck's first rings lie round the lens and are never seen: they are left out
    body.mesh.geometry.setDrawRange(name === "jaw" ? body.ringAt(7) * 44 * 6 : 0, Infinity);
    // for the mountain, the pillars that would stand between it and the lens are taken away
    for (const part of garden.children) {
      const far = Math.hypot(part.position.x, part.position.z);
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(part.position.x, part.position.z) - Math.atan2(eye.x, eye.z)), Math.cos(Math.atan2(part.position.x, part.position.z) - Math.atan2(eye.x, eye.z))));
      // and for the nine heads, the pool's front columns, which would stand before a lunging mouth
      part.visible = (!atMountain || far < 12 || off > 0.38) && !(name === "hydra" && part.position.z > 20 && far < 48);
    }
    clearSight(state);

    if (inVein) vein.show(t, {light: state.inVein.light, pump: state.inVein.pump, reached: state.inVein.d});
    if (atMountain) mountain.show(state.mountain);
    shards.visible = name === "shed" && !atMountain;
    if (shards.visible) shards.show(t);
    showLight(t, state);
    bolts.visible = name === "hydra";
    if (bolts.visible) bolts.show(t, pulseList.filter((pulse, number) => number % 2 === 0 && pulse.t >= hydra.from && pulse.t < hydra.to).map((pulse) => pulse.t));

    // the drop from the fang, and the rings it leaves
    const falling = dropList.find((item) => t >= item.t && t < item.land);
    drop.visible = Boolean(falling) && !inVein && !atMountain;
    if (drop.visible) {
      const age = t - falling.t;
      drop.position.copy(falling.from);
      drop.position.y -= 15 * age * age;
      drop.scale.set(1, 1 + age * 2.2, 1);
      drop.material.color.copy(venom.one.value).multiplyScalar(2.4);
    }
    const landed = dropList.filter((item) => t >= item.land && t < item.land + 3).slice(-6);
    water.uniforms.drops.value.forEach((ring, number) => {
      const item = landed[number];
      ring.set(item?.from.x ?? 0, item?.from.z ?? 0, item?.land ?? -100, item ? 1 : 0);
    });
    // while the head waits under the water, rings show where it is
    if (state.way === "water" && t < state.strikeAt) {
      water.uniforms.drops.value.forEach((ring, number) => {
        const born = state.strikeAt - 1.1 + number * 0.19;
        ring.set(PLACE_AT.swim[0] + Math.sin(number * 2.4) * 1.6, PLACE_AT.swim[1] + 2 + Math.cos(number * 1.7) * 2, born, 1);
      });
    }
    water.uniforms.time.value = t;
    water.uniforms.rough.value = 0.5 + now.intensity * 0.8 + (name === "hydra" ? 2 : 0);
    sparks.visible = !inVein;
    sparks.show(t);
    mist.uniforms.power.value = atMountain || name === "spiral" ? 0.12 : 0.34;

    const shot = state.shot;
    if (shot?.guest) {
      placeGuest(shot, t);
      guests.show(t, shot.guest, guestPlace, {beat: kick, share: beat.share, since: t - shot.from});
    } else guests.show(t, null);

    flashPlane.material.uniforms.power.value = state.flash;
    flashPlane.material.uniforms.colour.value.copy(venom.one.value).lerp(colour.set(0xffffff), 0.6);
    if (name === "vein") flashPlane.material.uniforms.colour.value.copy(venom.one.value).multiplyScalar(0.5);          // no pale frame inside the body
    throatWay.show(t, state.tunnel ?? 0, state.tunnelSince ?? 0, camera);
    flashPlane.visible = state.flash > 0.004;
    stage.bloom.strength = inVein ? 0.22 + kick * 0.15 : 0.4 + kick * 0.2 + (state.shedTo > 0 ? 0.08 : 0);
    stage.bloom.threshold = inVein ? 0.9 : 0.92;
    let split = now.drop * 0.2 + (name === "hydra" || atMountain ? kick * 0.3 : 0);
    for (const strike of [...strikeList, dropStrike ?? {t: -9}]) if (t >= strike.t && t - strike.t < 1) split += Math.exp(-(t - strike.t) * 5) * 0.6;
    stage.render(t, Math.min(0.6, split));
  }

  // Whether the head is outside the picture in a view that follows it
  function probe() {
    if (["scales", "jaw", "eye", "vein"].includes(current.name)) return null;
    if (current.swallow > 0 || current.close) return null;          // a mouth that strikes fills the picture and more
    // a strike may come from under the water, and one goes past the lens
    if (current.strikeAt !== undefined && (shown.pos.y < 0 || current.way === "past")) return null;
    const sceneFov = camera.fov;
    if (isTall) camera.fov = Math.min(95, sceneFov * 1.45);
    camera.updateProjectionMatrix();
    let found = null;
    for (const along of [2, 6]) {
      const spot = shown.pos.clone().addScaledVector(shown.dir, along * head.scale.x).project(camera);
      if (Math.abs(spot.x) > 0.97 || Math.abs(spot.y) > 0.97 || spot.z > 1) found = `${current.name}(${spot.x.toFixed(1)},${spot.y.toFixed(1)})`;
    }
    camera.fov = sceneFov;
    camera.updateProjectionMatrix();

    return found;
  }

  // Whether the lens is inside a body, a head, a column or the mountain
  function room() {
    if (current.inVein) return null;
    const at = camera.position;
    const hit = [];
    for (const [part, label] of [[body, "body"], ...extraList.map((extra, number) => [extra.neck, `neck${number}`])]) {
      if (!part.mesh.visible) continue;
      const drawn = current.name === "jaw" && part === body ? body.ringAt(7) : 0;          // the rings left out in this view
      part.centres.forEach((centre, ring) => { if (ring >= drawn && !hit.includes(label) && centre.distanceTo(at) < part.radiusList[ring] * 1.14 + 0.5) hit.push(label); });
    }
    for (const part of [head, ...extraList.map((extra) => extra.head)]) {
      if (!part.visible || current.name === "jaw" || (current.swallow > 0 && part === head)) continue;          // the last one swallows the lens
      part.updateMatrixWorld();
      const local = part.worldToLocal(at.clone());          // in the head's own units, so its scale is already taken out
      if (local.x > -0.4 && local.x < HEAD_LONG + 0.3 && Math.abs(local.y) < 1.8 && Math.abs(local.z) < 3 * (part.wide ?? 1)) hit.push("head");
    }
    if (current.mountain >= 0) {
      if (at.y < MOUNTAIN_HIGH + 3 && Math.hypot(at.x, at.z) < mountainWide(at.y) + 3) hit.push("mountain");
    } else {
      for (const [x, z, radius, top] of [...garden.solidList, ...places.solidList, ...trees.solidList, ...flowers.solidList]) {
        if (at.y < top && Math.hypot(at.x - x, at.z - z) < radius) hit.push("column");
      }
    }

    return hit.length ? `${current.name}:${[...new Set(hit)].join("+")}` : null;
  }

  return {draw, probe, room,
          plan: {events: eventList.map(({kind, from, to}) => ({kind, from: +from.toFixed(2), to: +to.toFixed(2)})),
                 strikes: [...strikeList, ...(dropStrike ? [dropStrike] : [])].map(({t}) => +t.toFixed(2)), slow: slow && [+slow.from.toFixed(2), +slow.to.toFixed(2)],
                 shots: shotList.map(({from, name, place, strike, guest}) => `${from.toFixed(1)} ${name}${place ? `:${place}` : ""}${strike ? `:${strike.way}` : ""}${guest ? `+${guest}` : ""}`), hydraHit: +hydraHit.toFixed(2), breaks: +breakAt.toFixed(2)}};
}
