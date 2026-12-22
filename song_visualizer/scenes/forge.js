// A ride straight down the shaft of a buried forge: daylight and rain at the top, then the hall of hammers, the hall of wheels, the rivers of
// molten iron, the bones of old beasts and the grave of the king of stone at the bottom. Colossal drop hammers strike on every beat, glass
// channels of molten iron and furnace doors in the wall are the equalizer, and each calm view has one guest at most. A hammer stamps the
// name into a hot plate once. In the loudest parts one of three things happens, picked by `random`: the king wakes, tears free and forges on a
// floor that falls with him; the wall bursts and molten iron chases the camera down; or a great wheel breaks loose and rolls after it.
// Every place is a formula of the time, so any moment can be drawn by itself.
import * as THREE from "three";
import {BANDS, FOCUS_UNIFORMS, HAZE_UNIFORMS, LEVELS, NOISE_GLSL, SHAFT, box, buildChainGeometry, buildGear, buildGlow, buildIron, drum, rivetRow, weld} from "../kit/forge-common.js";
import {buildGuests} from "../kit/forge-guests.js";
import {buildKing} from "../kit/forge-king.js";
import {BEAM_HIGH, RIG_REACH, buildBillet,buildForgeShapes,buildPuffs, buildRig, buildStreaks} from "../kit/forge-machines.js";
import {buildBreach, buildFlood, buildRiver} from "../kit/forge-molten.js";
import {buildShaft, wallTurn} from "../kit/forge-shaft.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const SHOT_BEATS = 8;
const STEPS = 60;                      // a second, in which the depth is added up
const RIG_OUT = SHAFT - RIG_REACH;     // how far from the axis an anvil stands
const LEVEL_TIMES = [22.3, 44.4, 77.7, 125.6, 155.2];
const STAMP_NEAR = 39.5;               // the calm part in which the name is stamped
const WAKE_S = 3.2;
const FLOOR_BELOW = 24;                // the king's floor under the depth of the ride
const UP = new THREE.Vector3(0, 1, 0);

// Views of a forge: eye from and to, and what is looked at, in the forge's own measure (x to its side, y up from the billet, z to the axis)
const RIG_VIEWS = {
  hammer: {from: [21, 10, 30], to: [13, 6, 26], look: [0, 6, 0], fov: 50},
  close: {from: [11, 4, 21], to: [15, 3, 17], look: [0, 3.5, 0], fov: 50},
  high: {from: [-17, 33, 27], to: [-9, 25, 26], look: [0, 1, 2], fov: 54},
  low: {from: [19, -27, 24], to: [15, -20, 30], look: [-1, 6, -3], fov: 58},
  side: {from: [40, 14, 16], to: [33, 4, 22], look: [0, 9, 0], fov: 46},
  far: {from: [-22, 25, 50], to: [-12, 17, 46], look: [3, 6, 0], fov: 52},
  ride: {from: [15, 9, 24], to: [17, 9, 22], look: [0, 1, 0], fov: 52},
  wall: {from: [24, 9, 36], to: [30, 2, 34], look: [13, 1, -12], fov: 58},
  gears: {from: [1.5, 8, 42], to: [-0.5, 6, 37], look: [0, 5, 0], fov: 48},
  stamp: {from: [3, 10.5, 19], to: [-1, 9, 15], look: [0, 0.6, 0.6], fov: 44},
};
// Views of the king: in his own measure, his feet at y = 0, his front along z
const KING_VIEWS = {
  kingLow: {from: [-30, 4, 40], to: [-21, 5, 42], look: [0, 22, 0], fov: 62},
  kingFace: {from: [-17, 37, 32], to: [-9, 36, 30], look: [0, 31, 1], fov: 46},
  kingSide: {from: [-42, 26, 20], to: [-36, 16, 30], look: [0, 21, 4], fov: 62},
  kingHigh: {from: [-28, 54, 30], to: [-16, 50, 40], look: [0, 17, 6], fov: 60},
  kingStrike: {from: [-28, 15, 36], to: [-20, 12, 42], look: [1, 17, 6], fov: 66},
  kingWide: {from: [-32, 32, 40], to: [-16, 26, 50], look: [0, 21, 0], fov: 66},
  kingFeet: {from: [5, 1.5, 27], to: [2, 2, 23], look: [0, 25, 0], fov: 74},              // from the floor before his feet, up at him
  kingSideBlow: {from: [34, 27, 29], to: [31, 22, 33], look: [2, 17, 9], fov: 68},        // the blow seen from his hammer side, over the anvil
  kingHand: {from: [-20, 20, 30], to: [-20, 20, 30], look: [0, 27, 0], fov: 60},          // placed by his hand, see below
};

export function buildForge({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 52, glow: 0.5, glowRadius: 0.5, glowFrom: 0.9, background: LEVELS[0].fog, tallWider: 1.4, contrast: 0.45});
  const {scene, camera, isTall} = stage;
  const height = renderer.getSize(new THREE.Vector2()).y;

  // 1. The beat, the loud parts and what happens in each
  const pulseList = song.buildPulse();
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    return {number, age: number < 0 ? 9 : t - pulseList[number].t, power: pulseList[number]?.s ?? 0};
  };
  const spanList = song.findExtremeSpans().filter((span) => span.to - span.from > 5).map(({from, to}) => ({from: findBeat(from), to: findBeat(Math.min(to, song.seconds - 6))}));
  const first = random() < 0.5 ? "king" : "breach";
  [...spanList].sort((one, two) => (two.to - two.from) - (one.to - one.from)).forEach((span, place) => {
    span.kind = [first, first === "king" ? "breach" : "king", "wheel"][place % 3];
  });
  const eventAt = (t) => spanList.find((span) => t >= span.from - 0.01 && t < span.to - 0.01);
  const kingSpan = spanList.find((span) => span.kind === "king");
  const breachSpan = spanList.find((span) => span.kind === "breach");
  const wheelSpan = spanList.find((span) => span.kind === "wheel");
  const landT = Math.max(spanList.at(-1)?.to ?? 0, findBeat(song.seconds - 10));      // the ride ends at the bottom

  // 2. How deep the ride is at each moment
  const readSpeed = (t) => {
    const beat = beatAt(t);
    const span = eventAt(t);
    let speed = mix(3, 17, clamp(song.read(song.intensity, t)) ** 1.5) + beat.power * Math.exp(-beat.age * 5) * 5;
    for (const drop of song.drops) if (t >= drop) speed += 14 * Math.exp(-(t - drop) * 1.6);
    if (span?.kind === "breach") speed += 8;
    if (span?.kind === "king") speed = 10 + beat.power * Math.exp(-beat.age * 5) * 6;
    return speed * (1 - smooth(landT - 0.6, landT + 0.3, t));
  };
  const depthList = [0];
  for (let step = 1; step <= song.seconds * STEPS + 2; step += 1) depthList.push(depthList.at(-1) + readSpeed(step / STEPS) / STEPS);
  const depthAt = (t) => {
    const step = clamp(Math.floor(t * STEPS), 0, depthList.length - 2);
    return mix(depthList[step], depthList[step + 1], clamp(t * STEPS - step));
  };
  const levelDepths = LEVEL_TIMES.map((t) => depthAt(t));
  const findLevel = (depth) => levelDepths.filter((own) => depth > own).length;
  const deepest = depthAt(song.seconds);

  // 3. The shaft and the light
  const clock = {now: {value: 0}, beat: {value: 0}};
  const shaft = buildShaft({random, deepest, findLevel, clock});
  scene.add(shaft.group);
  scene.fog = new THREE.FogExp2(LEVELS[0].fog, 0.0092);        // thick enough that far storeys fade: the depth is seen
  const surround = new THREE.Scene();
  surround.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 way; void main() {
      vec3 colour = mix(vec3(0.16, 0.08, 0.05), vec3(0.08, 0.1, 0.16), smoothstep(-0.4, 0.3, way.y));
      colour += vec3(0.9, 1.1, 1.5) * smoothstep(0.75, 1.0, way.y) + vec3(1.4, 0.6, 0.2) * smoothstep(0.86, 1.0, dot(way, normalize(vec3(0.8, -0.25, 0.4))));
      colour += vec3(0.3, 0.45, 0.9) * smoothstep(0.9, 1.0, dot(way, normalize(vec3(-0.7, 0.2, -0.6))));
      gl_FragColor = vec4(colour, 1.0); }`,
  })));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(surround, 0.02).texture;
  scene.environmentIntensity = 0.45;
  const hemi = new THREE.HemisphereLight(LEVELS[0].sky, LEVELS[0].ground, 1.5);
  const key = new THREE.DirectionalLight(LEVELS[0].key, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -40, right: 40, top: 48, bottom: -40, near: 4, far: 190});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.25;
  const hitLight = new THREE.PointLight(0xffa040, 0, 110, 1.5);
  const workLight = new THREE.PointLight(0xff7a20, 0, 90, 1.4);
  const rimLight = new THREE.PointLight(0x70a0ff, 0, 140, 1.2);
  const fillLight = new THREE.PointLight(0xffffff, 0, 150, 1.1);
  scene.add(hemi, key, key.target, hitLight, workLight, rimLight, fillLight);

  // 4. The forges: the ram of blocks, the fist, two at the sides that take turns, and the one that stamps the name
  const shapes = buildForgeShapes();
  const hitList = pulseList.map(({t, s}) => ({t, s}));
  const stampT = findBeat(STAMP_NEAR);
  // How loud each of the bands gets over the whole song, so that every channel uses its whole height
  const bandSpan = Array.from({length: BANDS}, (_, band) => {
    const list = pulseList.flatMap(({t}) => [song.bandAt(t + 0.03, band / (BANDS - 1)), song.bandAt(t + 0.25, band / (BANDS - 1))]).sort((one, two) => one - two);
    const low = list[Math.floor(list.length * 0.12)];
    return {low, wide: Math.max(0.08, list[Math.floor(list.length * 0.97)] - low)};
  });
  const rigDict = {
    block: buildRig(shapes, {hitList, random}),
    fist: buildRig(shapes, {hitList, random, isFist: true, glow: 0x70d0ff}),
    left: buildRig(shapes, {hitList: hitList.filter((_, number) => number % 2 === 0), random}),
    right: buildRig(shapes, {hitList: hitList.filter((_, number) => number % 2 === 1), random, isFist: true}),
    stamp: buildRig(shapes, {hitList: [{t: stampT, s: 1}], random, isStamp: true}),
  };
  for (const rig of Object.values(rigDict)) scene.add(rig.group);
  const liftOf = (rig, t) => {
    if (rig.isStamp) return t < stampT ? 12 * (1 - smooth(stampT - 0.22, stampT, t) ** 2) : 14 * smooth(stampT + 0.55, stampT + 2.4, t);
    const place = rig.hitList.findLastIndex((hit) => hit.t <= t);
    const next = rig.hitList[place + 1];
    if (!next) return 12;
    const before = rig.hitList[place]?.t ?? next.t - 0.6;
    const share = clamp((t - before) / (next.t - before));
    const high = 5 + 9 * next.s;
    // It rests on the work, goes up slowly, hangs, and comes down all at once
    if (share < 0.1) return 0;
    if (share < 0.7) return high * smooth(0.1, 0.7, share);
    if (share < 0.86) return high + (share - 0.7) * 3;
    return (high + 0.48) * (1 - ((share - 0.86) / 0.14) ** 2);
  };

  // 5. Special things some views need: a river in its trough, a hatch of fire to fall through, two great wheels to look between,
  // and what passes close by the lens: a great chain, and a ladder with its lamps
  const river = buildRiver(clock, random);
  const nearIron = buildIron(0x2e2c32, {rust: 0x6a3418, much: 0.45, grain: 1.4});
  const nearChain = new THREE.Mesh(buildChainGeometry(110, 4), nearIron);
  const nearLadder = new THREE.Group();
  nearLadder.add(new THREE.Mesh(weld([box(0.4, 110, 0.4, -1.5, -55, 0), box(0.4, 110, 0.4, 1.5, -55, 0), ...Array.from({length: 100}, (_, number) => box(3, 0.22, 0.22, 0, -number * 1.1, 0)),
                                      ...Array.from({length: 9}, (_, number) => box(6, 0.5, 2.4, 0, -number * 13 - 5, -0.8))]), nearIron));
  const nearLamp = buildGlow(0xffb45a, 2.6);
  for (let number = 0; number < 9; number += 1) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), nearLamp);
    lamp.position.set(number % 2 ? 2.4 : -2.4, -number * 13 - 3.4, 0.2);
    nearLadder.add(lamp);
  }
  scene.add(nearChain, nearLadder);
  const hatch = new THREE.Group();
  const hatchIron = buildIron(0x4a3c40, {rust: 0x9a4a18, much: 0.6, grain: 0.6});
  hatch.add(new THREE.Mesh(weld([new THREE.TorusGeometry(14, 2.4, 10, 64).rotateX(Math.PI / 2), new THREE.TorusGeometry(17, 0.9, 8, 64).rotateX(Math.PI / 2),
    ...Array.from({length: 24}, (_, number) => {
      const turn = (number / 24) * Math.PI * 2;
      return box(4.2, 3.4, 1.6, 0, 0, 0, 0.4).rotateY(turn).translate(Math.cos(turn) * 15.6, 0, -Math.sin(turn) * 15.6);
    }),
    ...Array.from({length: 12}, (_, number) => {
      const turn = (number / 12) * Math.PI * 2;
      return box(26, 1.6, 2.2, 0, 0, 0, 0.3).translate(29, 0, 0).rotateY(turn);
    })]), hatchIron));
  const hatchFire = new THREE.Mesh(new THREE.TorusGeometry(12, 0.55, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 1.1, 0.15)}));
  hatch.add(hatchFire);
  const tongues = buildStreaks(Array.from({length: 900}, (_, number) => {
    const turn = random() * Math.PI * 2;
    return {t: (number / 900) * 6, x: Math.cos(turn) * 12, y: 0, z: Math.sin(turn) * 12, count: 2, speed: 9, life: 0.9, colour: 0xff8a20, up: 1};
  }), random, {gravity: -8, drag: 1.2, width: 0.2});
  hatch.add(tongues);
  const gearIron = buildIron(0x8a6636, {rust: 0x2f8a70, much: 0.6, roughness: 0.62, metalness: 0.6, grain: 0.9});
  const pairShape = buildGear(9.4, {teeth: 22, spokes: 5, deep: 2.6});
  const pair = [0, 1].map(() => {
    const mesh = new THREE.Mesh(pairShape, gearIron);
    mesh.castShadow = true;
    return mesh;
  });
  scene.add(river, hatch, ...pair);

  // 6. The king, the floor that falls with him, and the anvil he strikes
  const spot0 = new THREE.Vector3();
  const king = buildKing(random);
  const court = new THREE.Group();                 // his floor and he; its front is +z
  const floorIron = buildIron(0x3c3444, {rust: 0x8a3c20, much: 0.55, grain: 0.45});
  const floorParts = [drum(27, 24, 4, 40, 0, -2.2, 0), new THREE.TorusGeometry(27, 1.1, 8, 90).rotateX(Math.PI / 2).translate(0, -0.6, 0),
                      ...Array.from({length: 30}, (_, number) => {
                        const turn = (number / 30) * Math.PI * 2;
                        return box(2.4, 5 + (number % 3) * 2.4, 2.4, Math.sin(turn) * 26, -5 - (number % 3), Math.cos(turn) * 26, 0.4);
                      }),
                      ...Array.from({length: 40}, (_, number) => new THREE.SphereGeometry(0.55, 6, 4).translate(Math.sin(number * 0.157) * 25.4, 0, Math.cos(number * 0.157) * 25.4))];
  const floor = new THREE.Mesh(weld(floorParts), floorIron);
  floor.receiveShadow = true;
  const seams = new THREE.Mesh(new THREE.CircleGeometry(25.6, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {...clock, ...HAZE_UNIFORMS},
    vertexShader: "varying vec3 spot; void main() { spot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, beat; varying vec3 spot; ${NOISE_GLSL}
      void main() {
        vec3 p = spot * 0.2;
        float cells = abs(fNoise(p) - 0.5) * 2.0 + abs(fNoise(p * 2.4 + 3.0) - 0.5) * 0.5;
        float hot = 1.0 - smoothstep(0.03, 0.13, cells);
        float grain = fCloud(spot * 0.7);
        vec3 stone = vec3(0.06, 0.045, 0.07) * (0.4 + grain * 1.4) + vec3(0.3, 0.06, 0.02) * (1.0 - smoothstep(0.1, 0.35, cells));
        float rings = 1.0 - smoothstep(0.1, 0.22, abs(length(spot.xz) - 21.0));
        vec3 colour = stone + (vec3(1.6, 0.42, 0.04) * hot + vec3(1.2, 0.5, 0.1) * rings) * (0.7 + beat * 1.1 + 0.2 * sin(now * 2.0 - length(spot.xz) * 0.5));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  seams.position.y = -0.15;
  court.add(floor, seams, king.group);
  king.pose(0, {swing: 1});
  const strikeSpot = king.hammerHead.getWorldPosition(new THREE.Vector3());
  const block = new THREE.Mesh(weld([drum(3, 4.6, 3.2, 8, 0, 1.6, 0), box(8.6, 1.9, 7.6, 0, 4.15, 0, 0.45), drum(5, 5.4, 0.8, 8, 0, 0.4, 0)]), floorIron);
  const anvilHigh = Math.max(2, strikeSpot.y - 7.6);        // the billet's top is where the hammer's face comes to rest
  block.scale.y = anvilHigh / 5.1;
  block.position.set(strikeSpot.x, 0, strikeSpot.z);
  block.castShadow = block.receiveShadow = true;
  const glowing = buildBillet();
  glowing.scale.set(0.85, 1, 0.9);
  glowing.position.set(strikeSpot.x, anvilHigh + 1.3, strikeSpot.z);
  // Flakes of scale that break off the hot block at each blow
  const flakes = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.55).scale(1.3, 0.25, 1), new THREE.MeshBasicMaterial({color: 0xffffff}), 60);
  flakes.frustumCulled = false;
  const flakeList = Array.from({length: 60}, () => {
    const turn = random() * Math.PI * 2;
    return {x: Math.cos(turn) * (6 + random() * 12), z: Math.sin(turn) * (6 + random() * 12), up: 6 + random() * 16, spin: random() * 14 - 7, size: 0.4 + random()};
  });
  const flakeColour = new THREE.Color();
  flakes.setColorAt(0, flakeColour);
  court.add(block, glowing, flakes);
  const kingHits = pulseList.filter((pulse, number) => kingSpan && number % 2 === 0 && pulse.t > kingSpan.from + WAKE_S && pulse.t < kingSpan.to + 0.1);
  const kingSparks = buildStreaks(kingHits.flatMap(({t, s}) => [{t, x: strikeSpot.x, y: anvilHigh + 1, z: strikeSpot.z, count: Math.round(260 + 200 * s), speed: 60, life: 1.1, colour: 0xffa020, up: 0.75},
                                                              {t, x: strikeSpot.x, y: anvilHigh + 1, z: strikeSpot.z, count: 90, speed: 34, life: 1.6, colour: 0xffe4b0, up: 1}]),
                                  random, {gravity: 36, drag: 1.5, width: 0.24});
  const kingDust = buildPuffs(120, random, {colour: 0x7a5a54, spread: 24, rise: 7, size: 5});
  kingDust.position.set(strikeSpot.x, anvilHigh, strikeSpot.z);
  kingDust.setTall(height);
  court.add(kingSparks, kingDust);
  // What breaks off him as he wakes, and the chains of his floor that snap
  const shardShape = new THREE.IcosahedronGeometry(1, 2);       // broken slabs: every side pushed in or out its own way
  const corner = shardShape.attributes.position;
  for (let index = 0; index < corner.count; index += 1) {
    spot0.fromBufferAttribute(corner, index);
    const far = 1 + 0.34 * Math.sin(spot0.x * 4.1 + spot0.y * 2.3) * Math.sin(spot0.z * 3.7 + 1) + 0.2 * Math.sin(spot0.y * 7 + spot0.x * 5);
    corner.setXYZ(index, spot0.x * far * 1.25, spot0.y * far * 0.55, spot0.z * far);
  }
  shardShape.computeVertexNormals();
  const shardList = Array.from({length: 150}, () => ({x: (random() - 0.5) * 26, y: 3 + random() * 34, z: (random() - 0.2) * 8, size: 0.35 + random() ** 2 * 1.8,
    speed: [(random() - 0.5) * 24, random() * 12, 6 + random() * 20], late: random() * 2.2, spin: random() * 9 - 4.5}));
  const shards = new THREE.InstancedMesh(shardShape, floorIron, shardList.length);
  shards.frustumCulled = false;
  const chainIron = buildIron(0x4a444e, {rust: 0x8a4420, much: 0.5, grain: 0.9});
  const link = weld(Array.from({length: 17}, (_, number) => new THREE.TorusGeometry(1.25, 0.42, 8, 14).scale(1, 1.55, 1).rotateY(number % 2 ? Math.PI / 2 : 0).translate(0, number * 2.7, 0)));
  const holdList = [-1, -0.55, 0.55, 1].map((half, number) => {
    const turn = half * 1.9 + Math.PI * (number % 2 ? 0.06 : -0.06);
    const chain = new THREE.Mesh(link, chainIron);
    chain.position.set(Math.sin(turn) * 24, -0.5, Math.cos(turn) * 24 - 2);
    court.add(chain);
    return {chain, turn};
  });
  court.add(shards);
  // The light behind him, so that his outline stands dark against it
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {colour: {value: new THREE.Color()}, ...clock},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 colour; uniform float now; varying vec2 at; ${NOISE_GLSL}
      void main() {
        float far_ = length(at * vec2(1.0, 0.85));
        float smoke = 0.6 + fCloud(vec3(at * 3.0 + vec2(0.0, -now * 0.25), now * 0.1)) * 0.8;
        float body = max(0.0, 1.0 - far_);
        gl_FragColor = vec4(colour * body * sqrt(body) * smoke, 1.0);
      }`,
  }));
  halo.scale.set(34, 34, 1);
  halo.position.set(0, 30, -13);
  const headLight = new THREE.Mesh(halo.geometry, halo.material.clone());        // the brightest of it stands right behind his head
  headLight.material.uniforms.now = clock.now;
  headLight.scale.set(17, 17, 1);
  court.add(halo, headLight);
  const headAt = new THREE.Vector3();
  const seen = new THREE.Vector3();
  // Widens and tips the view until his head and the whole crown are in the picture
  function holdHead() {
    const far = Math.hypot(eye.x, eye.z);
    if (far > 34) eye.set((eye.x * 34) / far, eye.y, (eye.z * 34) / far);
    const spread = (fov_) => (isTall ? Math.min(95, fov_ * 1.4) : fov_);
    const own = camera.fov;
    let wideNow = own;
    king.head.localToWorld(headAt.set(0, 2.5, 0));
    for (let round = 0; round < 40; round += 1) {
      camera.fov = spread(wideNow);
      camera.updateProjectionMatrix();
      camera.lookAt(look);
      camera.updateMatrixWorld();
      let [top, bottom, side] = [-9, 9, 0];
      for (const [x, y] of [[-4.5, 10.5], [4.5, 10.5], [0, 12], [0, -0.5], [-4, 2.5], [4, 2.5]]) {
        king.head.localToWorld(seen.set(x, y, 0)).project(camera);
        [top, bottom, side] = [Math.max(top, seen.y), Math.min(bottom, seen.y), Math.max(side, Math.abs(seen.x))];
      }
      if (top < 0.88 && bottom > -0.92 && side < 0.92) break;
      if (top - bottom > 1.7 || side >= 0.92) {
        wideNow = Math.min(84, wideNow * 1.04);
        look.lerp(headAt, 0.05);
      } else look.y += top >= 0.88 ? 1.3 : -1.3;
    }
    camera.fov = wideNow;
  }
  scene.add(court);

  // 7. The falls and the flood of the burst, and the bridges they bring down
  const jetList = [];
  if (breachSpan) {
    const from = depthAt(breachSpan.from) - 20;
    const to = depthAt(breachSpan.to) + 60;
    for (let depth = from, number = 0; depth < to; depth += 9, number += 1) {
      let t = breachSpan.from;
      while (depthAt(t) < depth - 70 && t < breachSpan.to) t += 0.1;
      jetList.push({angle: number * 2.4 + random() * 0.6, depth: depth + random() * 6, t: t + random() * 0.8, wide: 0.8 + random() * 0.7});
    }
  }
  const breach = buildBreach(jetList, hatchIron, clock, random);
  const flood = buildFlood(clock);
  const fallingList = [0, 1].map(() => buildRiver(clock, random, 44));
  scene.add(breach.group, flood, ...fallingList);
  const burstSparks = buildStreaks(jetList.flatMap((jet) => Array.from({length: 7}, (_, number) => ({
    t: jet.t + number * 0.35, x: Math.cos(jet.angle) * (SHAFT - 9), y: -jet.depth - 6, z: Math.sin(jet.angle) * (SHAFT - 9), count: 45, speed: 30, life: 1.3, colour: 0xffb030, up: 1}))),
    random, {gravity: 30, drag: 1.2, width: 0.2});
  scene.add(burstSparks);

  // 8. The great wheel that breaks loose
  const loose = new THREE.Group();
  const looseWheel = new THREE.Mesh(buildGear(15, {teeth: 34, spokes: 7, deep: 3.6}), gearIron);
  looseWheel.castShadow = true;
  const looseSparks = buildStreaks(wheelSpan ? Array.from({length: Math.round((wheelSpan.to - wheelSpan.from) * 30)}, (_, number) => (
    {t: wheelSpan.from + number / 30, x: 15.3, y: 0, z: (number % 3 - 1) * 1.6, count: 22, speed: 40, life: 0.8, colour: 0xffa830, up: 1})) : [], random, {gravity: -26, drag: 1.4, width: 0.28});
  loose.add(looseWheel, looseSparks);
  scene.add(loose);

  // 9. The air: the daylight above, rain at the top, sparks and ash that drift, steam from the pipes
  const sky = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: clock,
    vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now; varying vec2 at; ${NOISE_GLSL}
      void main() {
        float cloud = fCloud(vec3(at * 2.6 + vec2(now * 0.05, 0.0), now * 0.04));
        float far_ = length(at);
        vec3 colour = mix(vec3(0.34, 0.47, 0.66), vec3(1.15, 1.25, 1.4), smoothstep(0.35, 0.75, cloud));
        gl_FragColor = vec4(colour * (1.05 - far_ * 0.25), 1.0);
      }`,
  }));
  sky.frustumCulled = false;
  scene.add(sky);
  const drift = (count, {wide = 40, tall = 90, streak = false, colour = 0xffffff, size = 1}) => {
    const list = new Float32Array(count * (streak ? 6 : 3));
    for (let index = 0; index < count; index += 1) {
      const turn = random() * Math.PI * 2;
      const far = Math.sqrt(random()) * wide;
      const [x, y, z] = [Math.cos(turn) * far, random() * tall, Math.sin(turn) * far];
      if (streak) list.set([x, y, z, x, y, z], index * 6);
      else list.set([x, y, z], index * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
    const material = new THREE.ShaderMaterial({
      uniforms: {way: {value: 0}, middle: {value: 0}, tall: {value: tall}, colour: {value: new THREE.Color(colour)}, shine: {value: 1}, size: {value: size * height / 1080}},
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: streak ? {STREAK: 1} : {},
      vertexShader: `uniform float way, middle, tall, size; varying float shine_;
        void main() {
          vec3 p = position;
          p.y = middle + mod(position.y + way - middle, tall) - tall * 0.5;
          #ifdef STREAK
            if (gl_VertexID % 2 == 1) p.y += 1.7;
          #else
            p.x += sin(way * 0.11 + position.y) * 1.5;
          #endif
          vec4 seen = modelViewMatrix * vec4(p, 1.0);
          shine_ = (0.35 + 0.65 * fract(position.x * 3.17)) * smoothstep(3.0, 14.0, -seen.z);
          gl_Position = projectionMatrix * seen; gl_PointSize = clamp(size * 150.0 / -seen.z, 1.0, 9.0);
        }`,
      fragmentShader: `uniform vec3 colour; uniform float shine; varying float shine_;
        void main() {
          float soft = 1.0;
          #ifndef STREAK
            soft = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          #endif
          gl_FragColor = vec4(colour * soft * shine_ * shine, 1.0);
        }`,
    });
    const made = streak ? new THREE.LineSegments(geometry, material) : new THREE.Points(geometry, material);
    made.frustumCulled = false;
    scene.add(made);
    return made;
  };
  const rain = drift(2600, {wide: 38, tall: 80, streak: true, colour: 0x8aa8c8});
  const embers = drift(1700, {wide: 39, tall: 100, colour: 0xff9a40, size: 1.4});
  const steamList = Array.from({length: 4}, () => {
    const puffs = buildPuffs(26, random, {colour: 0xb8c0cc, spread: 6, rise: 5, size: 3.4, ring: false});
    puffs.setTall(height);
    scene.add(puffs);
    return puffs;
  });
  const guests = buildGuests(random);
  for (const guest of Object.values(guests)) scene.add(guest);

  // 10. The views: another one every eight beats, and at every start and end of a loud part
  const forced = [...spanList.flatMap(({from, to}) => [from, to]), findBeat(stampT - 1.8), findBeat(stampT + 3.6), landT];
  const startList = [0];
  for (const [number, pulse] of pulseList.entries()) if (number && number % SHOT_BEATS === 0 && forced.every((t) => Math.abs(t - pulse.t) > 1.8)) startList.push(pulse.t);
  startList.push(...forced);
  startList.sort((one, two) => one - two);
  for (let place = startList.length - 1; place > 0; place -= 1) {
    const isStamp = startList[place] > stampT - 2.4 && startList[place] < stampT + 3.4 && Math.abs(startList[place] - findBeat(stampT - 1.8)) > 0.05;
    if (startList[place] - startList[place - 1] < 0.8 || isStamp) startList.splice(place, 1);
  }
  const bags = {calm: ["hammer", "shaftDown", "low", "far", "shaftUp", "close", "ladder", "river", "wall", "high", "furnace", "gears", "up", "side", "down", "ride"],
                loud: ["close", "shaftDown", "ride", "low", "ladder", "far", "shaftUp", "hammer", "furnace", "down", "river", "side", "wall"],
                king: ["kingLow", "kingSideBlow", "kingFace", "kingFeet", "kingWide", "kingHand", "kingSideBlow", "kingLow", "kingFeet", "kingStrike", "kingHand", "kingWide"],
                breach: ["curtain", "floodUp", "hammer", "breachSide", "ride", "floodUp", "curtain", "close"],
                wheel: ["wheelUp", "wheelSide", "wheelUp", "close"]};
  const bagAt = Object.fromEntries(Object.keys(bags).map((name) => [name, 0]));
  const guestBag = ["lantern", "moths", "drop", "ghosts", "smith"];
  let guestAt = Math.floor(random() * guestBag.length);
  let angle = random() * Math.PI * 2;
  let calmCount = 0;
  let downCount = 0;
  const shotList = startList.map((t, number) => {
    const to = startList[number + 1] ?? song.seconds;
    const span = eventAt(t + 0.1);
    const intensity = song.read(song.intensity, t + 1);
    const kind = span?.kind ?? (intensity < 0.6 ? "calm" : "loud");
    let name = bags[kind][bagAt[kind] % bags[kind].length];
    bagAt[kind] += 1;
    if (number === 0) name = "open";
    if (Math.abs(t - findBeat(stampT - 1.8)) < 0.05) name = "stamp";
    if (t >= landT - 0.05) name = t < landT + 3.5 ? "kingWide" : t < landT + 7 ? "kingFeet" : "kingFace";
    angle += 1.5 + random() * 1.8;
    const shot = {t, to, name, kind, angle, side: random() < 0.5 ? -1 : 1, depth: depthAt((t + to) / 2), rig: (number % 3 === 2 && name !== "ride") ? "fist" : "block", guest: null};
    if (name === "shaftDown") shot.variant = downCount++;
    if (name === "stamp") shot.rig = "stamp";
    else if (kind === "calm" && !(name in KING_VIEWS) && name !== "open" && name !== "gears") {
      calmCount += 1;
      if (calmCount % 3 !== 0) {
        shot.guest = guestBag[guestAt % guestBag.length];
        guestAt += 1;
        if (shot.guest === "smith" && !["hammer", "close", "far", "high", "side"].includes(name)) shot.name = "hammer";
      }
    }
    return shot;
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  const eye = camera.position;
  const look = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const above = new THREE.Vector3();
  const tint = {fog: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color(), key: new THREE.Color(), glow: new THREE.Color(), second: new THREE.Color()};
  const focus = new THREE.Vector3();
  // The king's part has three lights, one after the other: slag violet, then forge red, then cold white
  const PHASES = [{back: 0x7a58c8, key: 0xd8ccf0, second: 0xf09040, fog: 0x1c1828}, {back: 0xe0520c, key: 0xff9448, second: 0x3c9ab0, fog: 0x241612},
                  {back: 0x86b0f0, key: 0xdcecff, second: 0xff7a28, fog: 0x111a2c}];
  const phase = {back: new THREE.Color(), key: new THREE.Color(), second: new THREE.Color(), fog: new THREE.Color()};
  function lightKing(t) {
    const from = kingSpan?.from ?? 0;
    const long = kingSpan ? kingSpan.to - from : 1;
    const marks = [from + long / 3, from + (long * 2) / 3];
    for (const name of Object.keys(phase)) {
      phase[name].set(PHASES[0][name]);
      marks.forEach((mark, number) => phase[name].lerp(other.set(PHASES[number + 1][name]), smooth(mark - 0.8, mark + 0.8, t)));
    }
  }
  const other = new THREE.Color();
  const dummy = new THREE.Object3D();
  const polar = (turn, far, y, into) => into.set(Math.cos(turn) * far, y, Math.sin(turn) * far);

  // The colours and the light of the depth the camera is at
  function lightLevel(depth) {
    const level = findLevel(depth);
    const nextDepth = levelDepths.reduce((best, own, number) => (Math.abs(own - depth) < Math.abs(levelDepths[best] - depth) ? number : best), 0);
    const share = smooth(-18, 18, depth - levelDepths[nextDepth]);
    const [from, to] = [LEVELS[nextDepth], LEVELS[nextDepth + 1]];
    for (const name of Object.keys(tint)) tint[name].set(from[name]).lerp(other.set(to[name]), share);
    scene.fog.color.copy(tint.fog);
    scene.background.copy(tint.fog);
    HAZE_UNIFORMS.hazeColour.value.copy(tint.fog);
    HAZE_UNIFORMS.hazeThick.value = scene.fog.density;
    hemi.color.copy(tint.sky);
    hemi.groundColor.copy(tint.ground);
    hemi.intensity = mix(from.hemi, to.hemi, share);
    key.color.copy(tint.key);
    key.intensity = mix(from.keyPower, to.keyPower, share);
    return level;
  }

  // The forge of a view: where it stands now. It runs down its rails a little slower than the camera
  function placeRig(rig, shot, t, {turn = shot.angle, ahead = 0, follow = 0.93} = {}) {
    const depth = shot.depth + (depthAt(t) - shot.depth) * follow + ahead;
    polar(turn, RIG_OUT, -depth, rig.group.position);
    rig.group.rotation.set(0, wallTurn(turn), 0);
    rig.group.visible = true;
    rig.group.updateMatrixWorld();
  }

  return {draw(t) {
    const shot = shotAt(t);
    const share = clamp((t - shot.t) / (shot.to - shot.t));
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const depth = depthAt(t);
    const span = eventAt(t);
    clock.now.value = t;
    clock.beat.value = beat;
    lightLevel(depth);                                  // first of all: the other lights take their colours from the depth's

    // 1. The equalizer: every band eased a little, so it falls and does not flicker
    for (let band = 0; band < BANDS; band += 1) {
      const where = band / (BANDS - 1);
      let level = 0;
      for (let back = 0; back < 4; back += 1) level = Math.max(level, song.bandAt(Math.max(0, t - back / 30), where) * (1 - back * 0.16));
      shaft.levelList[band] = clamp((level - bandSpan[band].low) / bandSpan[band].wide) ** 1.3 * 0.9 + beat * 0.1;
    }

    for (const rig of Object.values(rigDict)) rig.group.visible = false;
    river.visible = hatch.visible = nearChain.visible = nearLadder.visible = false;
    let wide = 24;                                  // how far round the main thing the full light reaches
    let dim = 0.55;
    let below = 190;
    let aboveAll = 130;
    for (const mesh of pair) mesh.visible = false;
    court.visible = false;
    camera.up.copy(UP);

    // 2. The view
    const narrow = isTall ? 1.08 : 1;
    let fov = 52;
    let shadowAt = null;
    const rig = rigDict[shot.rig];
    const rigView = RIG_VIEWS[shot.name];
    const kingView = KING_VIEWS[shot.name];
    const isLanded = t >= landT - 0.05;
    const hasKing = Boolean(kingView);
    if (hasKing) {
      const turn = kingSpan ? shotAt(kingSpan.from + 0.1).angle : 1;
      const floorDepth = (isLanded ? depthAt(song.seconds) : depth) + FLOOR_BELOW + (isLanded ? 0 : beat * 0.7);
      polar(turn, 12, -floorDepth, court.position);
      court.rotation.set(0, wallTurn(turn), 0);
      court.visible = true;
      court.updateMatrixWorld();
      fov = kingView.fov;
      spot.set(...kingView.from).lerp(forward.set(...kingView.to), share);
      spot.x *= isTall ? 0.75 : 1;
      if (isTall) spot.z = spot.z * 1.06;
      court.localToWorld(eye.copy(spot));
      court.localToWorld(look.set(...kingView.look));
      court.localToWorld(focus.set(0, 22, 6));
      wide = 19;
      dim = 0.3;                                   // the wall behind him is darker and calmer
      shadowAt = court.localToWorld(spot.set(0, 18, 4)).clone();
    } else if (rigView) {
      placeRig(rig, shot, t);
      const lift = liftOf(rig, t);
      spot.set(...rigView.from).lerp(forward.set(...rigView.to), share);
      spot.x *= shot.side * (shot.name === "wall" ? shot.side : 1) * (isTall ? 0.72 : 1);
      spot.z *= narrow;
      if (shot.name === "ride") spot.y += lift;
      rig.group.localToWorld(eye.copy(spot));
      spot.set(...rigView.look);
      if (shot.name === "ride") spot.y += lift;
      if (isTall && shot.name === "wall") spot.x = 4;
      rig.group.localToWorld(look.copy(spot));
      fov = rigView.fov;
      shadowAt = rig.group.localToWorld(spot.set(0, 6, 0)).clone();
      focus.copy(shadowAt);
      wide = shot.name === "wall" ? 45 : 22;
      if (shot.name === "far" || shot.name === "side") {              // a chain passes between the lens and the forge
        nearChain.visible = true;
        rig.group.localToWorld(nearChain.position.set(shot.side * (shot.name === "far" ? 2 : 22), 0, shot.name === "far" ? 36 : 26));
        nearChain.position.y = -shot.depth + 62;
      }
      if (shot.name === "gears") {
        pair.forEach((mesh, number) => {
          const half = number ? 1 : -1;
          rig.group.localToWorld(mesh.position.set(half * (isTall ? 11.3 : 13.4), 6 - half * 3.4, 23));
          mesh.rotation.set(0, rig.group.rotation.y, 0);
          mesh.rotateZ(half * (t * 0.5 + beatNow.number * 0.14 + smooth(0, 0.25, beatNow.age) * 0.14));
          mesh.visible = true;
        });
      }
    } else if (shot.name === "open") {
      placeRig(rigDict.block, shot, t, {ahead: 26});
      polar(shot.angle + Math.PI, 27 - share * 5, -depth + 22 - share * 8, eye);
      polar(shot.angle, 14, -depth - 24 + share * 4, look);
      fov = 60;
      shadowAt = rigDict.block.group.position.clone();
    } else if (shot.name === "shaftDown" || shot.name === "shaftUp") {
      const isDown = shot.name === "shaftDown";
      const turn = shot.angle + share * 0.5 * shot.side;
      placeRig(rig, shot, t, {ahead: isDown ? 62 : -48, follow: 0.85});
      polar(turn + Math.PI, isDown ? 11 : 15, -depth + 4, eye);
      polar(turn, isDown ? 5 : 3, -depth + (isDown ? -100 : 100), look);
      camera.up.set(Math.cos(turn), 0, Math.sin(turn));
      nearChain.visible = true;                                       // close by the lens: it streams past and shows how fast and deep
      polar(turn + (isDown ? 0.9 : 2.3), 8, -shot.depth + (isDown ? 45 : 85), nearChain.position);
      fov = 70;
      polar(shot.angle, 20, -depth + (isDown ? -50 : 50), focus);
      wide = 55;
      dim = 0.5;
      below = 290;
      aboveAll = isDown ? 130 : 220;
      shadowAt = rig.group.position.clone();
      // No two looks down are alike: its height over the forge, its tilt and what passes the lens change each time
      if (isDown && shot.variant % 4 === 1) {                        // slanted, from the side, past a ladder
        placeRig(rig, shot, t, {ahead: 30, follow: 0.85});
        polar(turn + Math.PI, 27, -depth + 14, eye);
        polar(turn, 16, -depth - 42, look);
        camera.up.set(Math.sin(turn + 0.9) * 0.45, 1, -Math.cos(turn + 0.9) * 0.45).normalize();
        nearChain.visible = false;
        nearLadder.visible = true;
        polar(turn + Math.PI - 0.22, 24, -shot.depth + 50, nearLadder.position);
        nearLadder.rotation.set(0, wallTurn(turn + Math.PI - 0.22), 0);
        fov = 62;
      } else if (isDown && shot.variant % 4 === 2) {                 // straight over a river that lies across the shaft, falling past it
        nearChain.visible = false;
        polar(turn, 3, -shot.depth - 26, river.position);
        river.rotation.set(0, turn * 0.5, 0);
        river.visible = true;
        placeRig(rig, shot, t, {ahead: 92, follow: 0.85});
        polar(turn + Math.PI, 17, -depth + 8, eye);
        polar(turn, 9, -depth - 70, look);
        fov = 74;
      } else if (isDown && shot.variant % 4 === 3) {                 // low over the forge itself, as if about to land on its crossbeam
        placeRig(rig, shot, t, {ahead: 58, follow: 0.96});
        rig.group.localToWorld(eye.set(shot.side * mix(15, 8, share), BEAM_HIGH + 24 - share * 9, 30));
        rig.group.localToWorld(look.set(0, -6, -2));
        camera.up.copy(UP);
        polar(turn + 2.6, 12, -shot.depth + 20, nearChain.position);
        focus.copy(rig.group.position);
        wide = 30;
        fov = 58;
      }
    } else if (shot.name === "ladder") {
      placeRig(rig, shot, t, {turn: shot.angle + 1.9, ahead: 26, follow: 0.85});
      polar(shot.angle - 0.16 * shot.side, 33, -depth + 5, eye);
      polar(shot.angle + 0.75 * shot.side, 24, -depth - 22, look);
      nearLadder.visible = true;
      polar(shot.angle + 0.1 * shot.side, 32, -shot.depth + 42, nearLadder.position);
      nearLadder.rotation.set(0, wallTurn(shot.angle + 0.1 * shot.side), 0);
      fov = 66;
      focus.copy(rig.group.position);
      wide = 30;
      dim = 0.4;
      shadowAt = rig.group.position.clone();
    } else if (shot.name === "down") {
      placeRig(rig, shot, t, {ahead: 34, follow: 0.82});
      placeRig(rigDict.left, shot, t, {turn: shot.angle + 2.1, ahead: 62, follow: 0.82});
      polar(shot.angle + Math.PI + share * 0.5 * shot.side, 24, -depth + 15, eye);
      polar(shot.angle, 9, -depth - 34, look);
      fov = 62;
      shadowAt = rig.group.position.clone();
    } else if (shot.name === "up") {
      river.position.copy(polar(shot.angle, 13, -(depth - 8), spot));
      river.rotation.set(0, wallTurn(shot.angle), 0);
      river.visible = true;
      placeRig(rig, shot, t, {turn: shot.angle + 2.4, ahead: -6});
      polar(shot.angle + Math.PI * 0.9 + share * 0.35, 22, -depth - 26, eye);
      polar(shot.angle, 4, -depth + 14, look);
      fov = 66;
      shadowAt = rig.group.position.clone();
    } else if (shot.name === "river") {
      river.position.copy(polar(shot.angle, 15, -(depth + 7), spot));
      river.rotation.set(0, wallTurn(shot.angle), 0);
      river.visible = true;
      river.updateMatrixWorld();
      river.localToWorld(eye.set(shot.side * (-24 + share * 18), 8.6 - share * 2, 2.8));
      river.localToWorld(look.set(shot.side * 8, 1.4, -1.5));
      placeRig(rig, shot, t, {turn: shot.angle + Math.PI - shot.side * 1.35, ahead: -12});
      fov = 64;
      shadowAt = river.position.clone();
    } else if (shot.name === "furnace") {
      polar(shot.angle, 3, -(shot.depth + 3), hatch.position);
      hatch.visible = true;
      placeRig(rig, shot, t, {turn: shot.angle + 1.2, ahead: 30, follow: 0.8});
      const fall = mix(30, -13, share ** 1.15) + (shot.depth - depth) * 0.15;
      polar(shot.angle + Math.PI + share * 0.4 * shot.side, mix(15, 6, share), hatch.position.y + fall, eye);
      polar(shot.angle + 1.2 * share, mix(2, 17, share), hatch.position.y - 22 - share * 14, look);
      fov = 62;
      shadowAt = rig.group.position.clone();
    } else if (shot.name === "curtain") {
      placeRig(rig, shot, t, {ahead: 42, follow: 0.8});
      polar(shot.angle + Math.PI + share * 1.7 * shot.side, 16 + Math.sin(share * 5) * 8, -depth + 12, eye);
      polar(shot.angle + share * shot.side, 14, -depth - 30, look);
      camera.up.set(Math.sin(share * 1.4 - 0.7) * 0.35, 1, 0);
      fov = 66;
      shadowAt = rig.group.position.clone();
    } else if (shot.name === "breachSide") {
      placeRig(rig, shot, t, {ahead: 4});
      polar(shot.angle + Math.PI + shot.side * 0.5, 30 - share * 6, -depth + 8, eye);
      polar(shot.angle, 16, -depth - 6, look);
      fov = 66;
      shadowAt = rig.group.position.clone();
    } else if (shot.name === "floodUp") {
      placeRig(rig, shot, t, {ahead: -14});
      polar(shot.angle + Math.PI + share * 0.6 * shot.side, 27, -depth - 26, eye);
      polar(shot.angle, 6, -depth + 18, look);
      fov = 68;
      shadowAt = rig.group.position.clone();
    } else {                                                          // the wheel
      placeRig(rig, shot, t, {turn: shot.angle + 2.6, ahead: 20});
      if (shot.name === "wheelUp") {
        polar(shot.angle + Math.PI * 0.86, 30, -depth - 20, eye);
        polar(shot.angle, 18, -depth + 5, look);
      } else {
        polar(shot.angle + Math.PI * 0.55 * shot.side, 26, -depth + 6 - share * 6, eye);
        polar(shot.angle, 21, -depth - 2, look);
      }
      fov = 66;
      shadowAt = rig.group.position.clone();
    }

    if (!hasKing && !rigView && shot.name !== "shaftDown" && shot.name !== "shaftUp" && shot.name !== "ladder") {   // the other special views
      focus.copy(shot.name === "river" || shot.name === "up" ? river.position : shot.name === "furnace" ? hatch.position : look);
      wide = 34;
      dim = 0.35;
    }

    // 3. Forges, their hammers and the flashes of their hits
    let hit = 0;
    for (const one of Object.values(rigDict)) if (one.group.visible) hit = Math.max(hit, one.show(t, {lift: liftOf(one, t), height}));
    const shown = rigDict[shot.rig].group;
    if (shot.name === "stamp") {
      const heat = t < stampT ? 0.34 : Math.exp(-(t - stampT) * 0.75);
      rigDict.stamp.plate.material.uniforms.heat.value = heat;
      rigDict.stamp.plate.material.uniforms.stamped.value = t >= stampT ? 1 : 0;
    }
    if (shown.visible) {
      shown.localToWorld(hitLight.position.set(0, 5, 9));
      shown.localToWorld(workLight.position.set(0, 2.5, 4));
      shown.localToWorld(rimLight.position.set(-20 * shot.side, 22, -6));
    }
    hitLight.color.set(0xffa040);
    hitLight.intensity = hit * (shot.name === "gears" ? 160 : 420);
    workLight.intensity = shot.name === "stamp" ? 30 : 110 + beat * 90;
    rimLight.color.copy(tint.second);                   // a second light of another colour, from behind and to the side
    rimLight.intensity = 620;

    // 4. The king
    if (court.visible) {
      const age = kingSpan ? t - kingSpan.from : -1;
      const isAwake = kingSpan && t >= kingSpan.from && t < kingSpan.to;
      let rise = 1;
      let kneel = 0;
      let swing = 0.25;
      let roar = 0;
      let heat = 1;
      if (isAwake) {
        rise = 0.66 + 0.34 * smooth(0.3, WAKE_S - 0.4, age);        // stooped as he wakes, never a heap
        roar = smooth(WAKE_S - 1.2, WAKE_S - 0.5, age) * smooth(WAKE_S + 1.2, WAKE_S + 0.4, age);
        heat = smooth(0.1, 1.6, age);
        const place = kingHits.findLastIndex((item) => item.t <= t);
        const next = kingHits[place + 1];
        const before = kingHits[place]?.t ?? kingSpan.from + WAKE_S - 0.4;
        const long = next ? next.t - before : 1;
        const way = next ? clamp((t - before) / long) : clamp((t - before) / 0.9);
        swing = way < 0.12 ? (place < 0 ? 0 : 1) : way < 0.7 ? 1 - smooth(0.12, 0.66, way) : next ? smooth(0.74, 1, way) ** 1.6 : 0.2;
      } else {
        const rest = smooth(landT + 0.3, landT + 4.5, t);
        kneel = rest * 0.72;
        swing = mix(0.35, 0.85, rest);
        heat = 1 - rest * 0.45;
      }
      const past = kingHits.findLast((item) => item.t <= t);
      const since = past && isAwake ? t - past.t : 9;
      const blow = since < 1.5 ? Math.exp(-since * 5) : 0;
      king.pose(t, {swing, rise, kneel, beat: beat * (isAwake ? 1 : 0.3), heat, roar, turn: isAwake ? Math.sin(t * 0.45) * 0.3 * (1 - swing) : 0});
      lightKing(t);
      halo.material.uniforms.colour.value.copy(phase.back).multiplyScalar(0.95 + beat * 0.3 + blow * 0.4);
      headLight.material.uniforms.colour.value.copy(phase.back).multiplyScalar(1.5 + beat * 0.4 + blow * 0.5);
      if (shot.name === "kingHand") {                               // his open hand near the lens, his face beyond it
        king.hands[0].getWorldPosition(spot);
        king.head.getWorldPosition(look);
        forward.copy(look).sub(spot).setY(0).normalize();
        king.chest.getWorldPosition(forward);                       // from outside the hand, seen from the body
        forward.subVectors(spot, forward).setY(0).normalize();
        right.set(0, 0, 1).applyQuaternion(court.quaternion);
        forward.addScaledVector(right, 2.2).normalize();
        eye.copy(spot).addScaledVector(forward, mix(17, 14, share)).y += 1;
        look.lerp(spot, 0.45);
      }
      if (shot.name === "kingFace") {                               // the close view follows his head, however he bends
        king.head.getWorldPosition(look);
        look.y += 1.5;
        const turnOf = court.rotation.y + mix(-0.55, -0.2, share);
        eye.set(look.x + Math.sin(turnOf) * (isTall ? 30 : 25), look.y + 5, look.z + Math.cos(turnOf) * (isTall ? 30 : 25));
        camera.fov = fov;
      }
      kingSparks.show(t);
      kingDust.show(isAwake ? since : 9, 1);
      glowing.material.uniforms.now.value = t;
      glowing.material.uniforms.flare.value = isLanded ? 0 : blow;            // bright on the blow, then it cools and scales over
      flakeList.forEach((flake, number) => {
        const out = 1 - Math.exp(-since * 2.4);
        dummy.position.set(strikeSpot.x + flake.x * out, anvilHigh + 1.4 + flake.up * since - 24 * since * since, strikeSpot.z + flake.z * out);
        dummy.rotation.set(since * flake.spin, since * flake.spin * 0.6, 0);
        dummy.scale.setScalar(since < 0.9 ? flake.size * (1 - since) : 0.0001);
        dummy.updateMatrix();
        flakes.setMatrixAt(number, dummy.matrix);
        flakes.setColorAt(number, flakeColour.setRGB(1.6, 0.45, 0.04).multiplyScalar(number % 3 === 0 ? 0.05 : Math.exp(-since * 3)));
      });
      flakes.instanceMatrix.needsUpdate = true;
      flakes.instanceColor.needsUpdate = true;
      shardList.forEach((shard, number) => {
        const own = isAwake ? age - shard.late : -1;
        dummy.position.set(shard.x + shard.speed[0] * own, shard.y + shard.speed[1] * own - 18 * own * own, shard.z + shard.speed[2] * own * 0.6);
        dummy.rotation.set(own * shard.spin, own * shard.spin * 0.7, 0);
        dummy.scale.setScalar(own > 0 && own < 2 ? shard.size : 0.0001);
        dummy.updateMatrix();
        shards.setMatrixAt(number, dummy.matrix);
      });
      shards.instanceMatrix.needsUpdate = true;
      holdList.forEach(({chain, turn}, number) => {
        const snapped = kingSpan ? smooth(kingSpan.from + 0.9 + number * 0.45, kingSpan.from + 1.8 + number * 0.45, t) : 1;
        chain.rotation.set(Math.cos(turn) * (0.18 + snapped * (1.3 + Math.sin(t * 2 + number) * 0.1)), 0, -Math.sin(turn) * (0.18 + snapped * 1.3));
        chain.visible = !isLanded && snapped < 0.98;
      });
      court.localToWorld(hitLight.position.copy(strikeSpot).add(spot.set(0, 4, 6)));
      hitLight.intensity = blow * 1500;
      court.localToWorld(workLight.position.set(0, 16, 15));     // the glow of the work, from below on his face
      workLight.intensity = heat * (90 + beat * 140);
      court.localToWorld(rimLight.position.set(-24, 46, -8));     // two lights from behind that draw his outline
      rimLight.color.copy(phase.back);
      rimLight.intensity = 1100;
      court.localToWorld(fillLight.position.set(28, 34, 6));
      fillLight.color.copy(phase.second);
      fillLight.intensity = 600;
    } else {
      fillLight.position.copy(eye);
      fillLight.color.copy(tint.sky);
      fillLight.intensity = 30;
    }

    // 5. The burst: falls, flood, falling troughs
    const bursting = breachSpan && t >= breachSpan.from && t < breachSpan.to + 0.6;
    breach.group.visible = burstSparks.visible = Boolean(bursting);
    flood.visible = Boolean(bursting) && !rigView;
    for (const one of fallingList) one.visible = false;
    if (bursting) {
      const age = t - breachSpan.from;
      breach.show(t, depth, eye);
      burstSparks.show(t);
      flood.show(-depth + mix(130, shot.name === "floodUp" ? 58 - share * 16 : 75,smooth(0.3, 3, age)) - beat * 3);
      if (shot.name === "floodUp" || shot.name === "breachSide" || shot.name === "curtain") {
        fallingList.forEach((one, number) => {
          const own = (share + number * 0.45) % 1;
          polar(shot.angle + 1 + number * 2.2, 17, -depth + 34 - own * 62, one.position);
          one.rotation.set(own * 0.9 * (number ? -1 : 1), shot.angle + number * 1.9, own * 1.3);
          one.visible = one.position.distanceTo(eye) > 34;
        });
      }
      rimLight.color.set(0xff7a18);
      rimLight.intensity = 180 + beat * 200;                // the streams give light enough of their own
      if (shot.name === "floodUp" || shot.name === "curtain") {
        rimLight.position.set(0, -depth + 18, 0);
        rimLight.intensity = 320 + beat * 360;
      }
      fillLight.position.copy(eye);                                  // cold light from the lens side against the orange
      fillLight.color.set(0x8090b8);
      fillLight.intensity = 160;
    }

    // 6. The wheel
    const rolling = wheelSpan && t >= wheelSpan.from && t < wheelSpan.to;
    loose.visible = Boolean(rolling);
    if (rolling) {
      const turn = shot.angle + Math.sin((t - shot.t) * 0.9) * 0.22;
      const lag = shot.name === "wheelUp" ? mix(15, -2, share) : mix(8, -4, share);
      polar(turn, SHAFT - 18.5, -depth + lag - beat * 1.5, loose.position);
      loose.rotation.set(0, -turn, 0);
      loose.scale.setScalar(1.2);
      looseWheel.rotation.z = -t * 3.4;
      looseSparks.show(t);
      shown.visible = shown.visible && shot.name === "close";
      rimLight.position.copy(polar(turn + 1.2, 16, loose.position.y - 10, spot));
      rimLight.color.set(0xffb060);
      rimLight.intensity = 260 + beat * 240;
    }

    // 7. The guest of a calm view
    for (const guest of Object.values(guests)) guest.visible = false;
    camera.fov = fov * (1 - 0.035 * beat);
    const shake = hit * 0.55 + (span ? beat * 0.3 : beat * 0.08) + (hasKing ? smooth(0.35, 0, t - (kingHits.findLast((item) => item.t <= t)?.t ?? -9)) * 0.7 : 0);
    eye.x += Math.sin(t * 47) * shake * 0.3;
    eye.y += Math.sin(t * 61 + 1) * shake * 0.4;
    if (hasKing) {
      holdHead();
      // The light lies on the far side of his head and body as the lens sees them, so their outline stands dark against it
      for (const [light, spotOn, back] of [[headLight, king.head, 9], [halo, king.chest, 14]]) {
        spotOn.localToWorld(spot.set(0, light === headLight ? 3.5 : 5, 0));
        forward.copy(spot).sub(eye).normalize();
        court.worldToLocal(light.position.copy(spot).addScaledVector(forward, back));
        court.localToWorld(seen.copy(light.position));
        light.lookAt(eye);
        light.visible = shot.name !== "kingHigh" && forward.y > -0.45;      // from above it would lie over him
      }
    }
    // The camera never comes nearer to the wall than its ribs and pipes reach
    const out = Math.hypot(eye.x, eye.z);
    if (out > 34) eye.set((eye.x * 34) / out, eye.y, (eye.z * 34) / out);
    camera.lookAt(look);
    eye.y -= hit * (0.5 + 0.9 * Math.cos(beatNow.age * 38)) * Math.exp(-beatNow.age * 6);      // the blow knocks the lens down
    camera.updateMatrixWorld();
    FOCUS_UNIFORMS.focusPlace.value.copy(focus).applyMatrix4(camera.matrixWorldInverse);
    FOCUS_UNIFORMS.focusWide.value = wide;
    FOCUS_UNIFORMS.focusDim.value = dim;
    if (shot.guest && !span) {
      const guest = guests[shot.guest];
      guest.visible = true;
      if (shot.guest === "smith") {
        rig.group.localToWorld(guest.position.set(shot.side * (isTall ? 9 : 10.2), -4.2, 3));
        guest.rotation.set(0, rig.group.rotation.y + shot.side * 0.3, 0);
      } else {
        camera.getWorldDirection(forward);
        right.crossVectors(forward, camera.up).normalize();
        above.crossVectors(right, forward);
        const far = shot.guest === "ghosts" ? 30 : shot.guest === "drop" ? 24 : 22;
        const halfHigh = Math.tan(THREE.MathUtils.degToRad(Math.min(95, camera.fov * (isTall ? 1.4 : 1))) / 2) * far;
        const halfWide = halfHigh * camera.aspect;
        const x = -shot.side * halfWide * (isTall ? 0.5 : 0.6) + Math.sin(t * 0.7) * 0.6;
        const y = shot.guest === "drop" ? mix(0.55, -0.35, share) * halfHigh : shot.guest === "lantern" ? mix(0.45, 0.05, share) * halfHigh : halfHigh * 0.22 + Math.sin(t * 0.9) * 0.5;
        guest.position.copy(eye).addScaledVector(forward, far).addScaledVector(right, x).addScaledVector(above, y);
        if (shot.guest !== "drop") guest.rotation.set(0, Math.atan2(-forward.x, -forward.z), 0);
      }
      guest.show(t, beat);
      if (shot.guest === "lantern" || shot.guest === "drop" || shot.guest === "moths") {
        fillLight.position.copy(guest.position);
        fillLight.color.set(0xffa050);
        fillLight.intensity = 160;
      }
    }

    // 8. Light, air and the shaft round the camera
    if (hatch.visible) tongues.show(t % 6);
    const anchor = shadowAt ?? eye;
    key.target.position.copy(anchor);
    key.position.copy(eye).sub(anchor).setY(0).normalize().multiplyScalar(34).add(anchor);
    key.position.x += 16;
    key.position.y = anchor.y + 62;
    if (hasKing) {                                              // his key light and the air round him change with the phase
      key.color.copy(phase.key);
      scene.fog.color.copy(phase.fog);
      scene.background.copy(phase.fog);
      HAZE_UNIFORMS.hazeColour.value.copy(phase.fog);
    }
    shaft.show(t, -eye.y, {beat, clearAt: hasKing || shot.name === "river" || (rigView && shot.name !== "wall") ? Math.atan2(eye.z, eye.x) : null, below, above_: aboveAll, bare: hasKing});
    // The mouth of the shaft, far above: straight up it is one small spot of daylight
    const isUp = shot.name === "shaftUp";
    sky.position.set(0, eye.y + (isUp ? 210 : 230), 0);
    sky.scale.setScalar(isUp ? mix(13, 6, clamp(depth / deepest)) : (SHAFT * 250) / (250 + depth * 0.75));
    sky.visible = !hasKing;
    const top = 1 - smooth(levelDepths[0] - 30, levelDepths[0] + 10, depth);
    rain.visible = top > 0.01;
    rain.material.uniforms.way.value = -t * 46;
    rain.material.uniforms.middle.value = eye.y;
    rain.material.uniforms.shine.value = top * 0.55;
    embers.material.uniforms.way.value = t * (isLanded ? 3 : 1.5) + beatNow.number * 0.8 + smooth(0, 0.3, beatNow.age) * 0.8;
    embers.material.uniforms.middle.value = eye.y;
    embers.material.uniforms.colour.value.copy(tint.glow).multiplyScalar(0.9 + beat * 1.6);
    embers.material.uniforms.shine.value = smooth(0, levelDepths[0], depth) * 0.9 + 0.1;
    const vents = shaft.chunkList.filter((chunk) => chunk.group.visible).flatMap((chunk) => chunk.steamList).sort((one, two) => Math.abs(one.depth - depth - 20) - Math.abs(two.depth - depth - 20));
    steamList.forEach((puffs, number) => {
      const vent = vents[number];
      puffs.visible = false;
      if (!vent) return;
      polar(vent.angle, SHAFT - 8, -vent.depth, puffs.position);
      puffs.show((t * 0.7 + vent.seed * 5) % 1.8, 0.55);
    });
    stage.bloom.strength = bursting ? 0.09 : 0.5;           // so many bright streams would turn the glow into a white fog
    renderer.toneMappingExposure = bursting ? 0.9 : hasKing ? 1.4 : 1.7; // dark iron and real blacks, and still bright enough on a phone
    stage.render(t, span ? beat * 0.4 : hit * 0.15);
    renderer.toneMappingExposure = 1;                       // the renderer is shared with the other scenes of a merged video
  }};
}
