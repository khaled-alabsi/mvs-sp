// A flood of rats with glowing eyes climbs a tower city from the sewers to the floor of the stone kings. One rat leads: larger, scarred, a torn ear,
// a small broken crown of iron; the camera finds him again on every level. The windows of the tower and of the city round it, and the chimneys that
// breathe fire, are the equalizer. In two of the loudest parts of the song one thing each happens, in an order `random` picks: the swarm piles up
// into one colossal rat that rises out of the clouds and bites a king's head off, or the stone kings stand up, strike, and are pulled down. At the end
// the rats sit on the empty thrones at sunrise, the leader on the highest one under a gold crown far too big for him.
import * as THREE from "three";
import {MeshSurfaceSampler} from "three/addons/math/MeshSurfaceSampler.js";
import {buildDebris, buildFireballs} from "../kit/arsenal.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildGiant, buildGlowPicture} from "../kit/swarm-giant.js";
import {buildBanner, buildCat, buildChandelier, buildCoins, buildRavens} from "../kit/swarm-guests.js";
import {buildKing, buildStone, buildThrone} from "../kit/swarm-kings.js";
import {buildLeader, buildPack, buildRatGeometry, buildRatLook, buildRatMaterial} from "../kit/swarm-rat.js";
import {PIPES, PIPE_OUT, RAMP_WIDE, SUMMIT, TURN, angleAt, buildTower, radiusAt, rampAt, spotAt} from "../kit/swarm-tower.js";

const STEPS = 60;                // a second, in which the way of the swarm is added up
const RAT = 1.25;                // the size of one rat of the flood
const LEADER = 2.3;
const NEAR = 16;                 // a rat nearer than this is drawn in full detail
const MIDDLE = 62;               // and nearer than this in middle detail
const EVENT_LONGEST = 28.5;
const GIANT = 7.4;
const UP = new THREE.Vector3(0, 1, 0);
const KING_ANGLES = [Math.PI, Math.PI * 0.74, Math.PI * 1.26, Math.PI * 0.5, Math.PI * 1.5];        // the first is the highest, at the back
const KING_RADIUS = 28;
const DAIS = 3.2;                // the first throne stands higher by so much

// The light of each part of the climb. sun: where it stands. key: the light from the front, rim: from behind.
const MOODS = {
  sewer: {top: 0x04141a, low: 0x1b4a44, fog: 0x0a2422, dense: 0.0042, sky: 0x4f9c8e, ground: 0x1a120a, hemi: 1.25, key: 0x9fd8c8, keyPower: 1.5, rim: 0xffa050, rimPower: 2.2, sun: 0x3a6a5a, way: [0.3, 0.55, -1], lamp: 0xffa042, fur: [0.55, 0.85, 0.75], eye: [1, 0.55, 0.04], cloud: [0x0d2a2a, 0x3f7a70], stars: 0.6},
  slums: {top: 0x150a33, low: 0x7a3450, fog: 0x2b1634, dense: 0.0038, sky: 0x8d6ab8, ground: 0x3a160a, hemi: 1.15, key: 0xffb070, keyPower: 1.8, rim: 0x7a8cff, rimPower: 2.4, sun: 0xff6a3a, way: [-0.6, 0.12, -1], lamp: 0xff8a2a, fur: [0.55, 0.5, 1], eye: [1, 0.2, 0.04], cloud: [0x2a163c, 0xc46a6a], stars: 0.8},
  wall: {top: 0x030a24, low: 0x1f4a8a, fog: 0x0d1a3a, dense: 0.0036, sky: 0x5a80d0, ground: 0x2a0e0a, hemi: 1.15, key: 0xa8c4ff, keyPower: 2.1, rim: 0xff5a28, rimPower: 2.2, sun: 0x9ab8ff, way: [0.45, 0.42, -1], lamp: 0xff5a1a, fur: [0.45, 0.65, 1.1], eye: [1, 0.12, 0.03], cloud: [0x101c40, 0x6c8ccc], stars: 1.2},
  marble: {top: 0x141640, low: 0xb8743c, fog: 0x3c2838, dense: 0.0029, sky: 0xc8b0d8, ground: 0x6a3820, hemi: 0.85, key: 0xffcc80, keyPower: 1.65, rim: 0x9090e0, rimPower: 1.3, sun: 0xffa850, way: [-0.7, 0.2, -0.7], lamp: 0xffc060, fur: [1, 0.72, 0.4], eye: [1, 0.18, 0.03], cloud: [0x34244c, 0xd89060], stars: 0.6},
  summit: {top: 0x0b0a2c, low: 0x8a4a7a, fog: 0x2c1c40, dense: 0.0025, sky: 0x8a80c8, ground: 0x4a2a18, hemi: 1.0, key: 0xffd4a0, keyPower: 2.3, rim: 0x6a90ff, rimPower: 2.8, sun: 0xff8a50, way: [-0.35, 0.16, -1], lamp: 0xffa040, fur: [0.6, 0.6, 1.1], eye: [1, 0.16, 0.03], cloud: [0x281a44, 0xc8788a], stars: 1},
  wrath: {top: 0x05030f, low: 0x8a1c14, fog: 0x1c0a16, dense: 0.0017, sky: 0x6a70b0, ground: 0x6a2004, hemi: 1.0, key: 0xffb070, keyPower: 3, rim: 0x50c8ff, rimPower: 3.3, sun: 0xff4a14, way: [0.35, 0.05, -1], lamp: 0xff4a10, fur: [0.45, 0.75, 1.2], eye: [1, 0.3, 0.03], cloud: [0x0e0612, 0x7a2a1c], stars: 0.5},
  storm: {top: 0x02040e, low: 0x2c3a78, fog: 0x10142e, dense: 0.0018, sky: 0x6878c8, ground: 0x4a2408, hemi: 1.0, key: 0xffc890, keyPower: 2.8, rim: 0x80a8ff, rimPower: 3, sun: 0x8090ff, way: [-0.4, 0.14, -1], lamp: 0xff9030, fur: [0.55, 0.7, 1.3], eye: [1, 0.28, 0.03], cloud: [0x070a18, 0x4a5898], stars: 0.3},
  ashes: {top: 0x101830, low: 0x6a7090, fog: 0x2a3048, dense: 0.003, sky: 0x9ab0d8, ground: 0x281c18, hemi: 1.2, key: 0xc8d8ff, keyPower: 1.9, rim: 0xffa060, rimPower: 1.3, sun: 0xffb080, way: [0.5, 0.08, -1], lamp: 0xff8a30, fur: [0.7, 0.78, 1], eye: [1, 0.3, 0.05], cloud: [0x283050, 0xa8a0b8], stars: 0.7},
  dawn: {top: 0x3a58a8, low: 0xff9a70, fog: 0xa86478, dense: 0.0019, sky: 0xffd8d0, ground: 0x5a3040, hemi: 1.1, key: 0xffc890, keyPower: 2.7, rim: 0xffa070, rimPower: 1.7, sun: 0xffb860, way: [0.28, 0.075, -1], lamp: 0xffb060, fur: [1.3, 0.65, 0.4], eye: [1, 0.35, 0.06], cloud: [0x9a5a80, 0xffdcb0], stars: 0.05},
};

export function buildSwarm({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 50, glow: 0.5, glowRadius: 0.55, glowFrom: 0.82, tallWider: 1.4, contrast: 0.3});
  const {scene, camera, isTall} = stage;
  camera.near = 0.3;
  camera.far = 1800;
  scene.fog = new THREE.FogExp2(0x000000, 0.003);
  const pulseList = song.buildPulse();
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.5;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };

  // 1. The two extreme events, in the two longest loud parts, and which comes first
  const spanList = song.findExtremeSpans();
  const eventList = [...spanList].sort((one, two) => (two.to - two.from) - (one.to - one.from)).slice(0, 2).sort((one, two) => one.from - two.from).map(({from, to}) => {
    const start = to - from > EVENT_LONGEST + 4 ? song.parts.find((part) => part.t >= to - EVENT_LONGEST - 1)?.t ?? to - EVENT_LONGEST : from;
    return {from: findBeat(start), to: findBeat(to)};
  });
  const order = random() < 0.5 ? ["giant", "kings"] : ["kings", "giant"];
  eventList.forEach((event, number) => { event.kind = order[number]; event.isFinal = number === eventList.length - 1; event.long = event.to - event.from; });
  const eventOf = (kind) => eventList.find((event) => event.kind === kind);
  const giantEvent = eventOf("giant");
  const kingsEvent = eventOf("kings");
  const finalEvent = eventList.at(-1);
  const takeFrom = findBeat(spanList.findLast((span) => span.from > finalEvent.to)?.from ?? finalEvent.to + (song.seconds - finalEvent.to) * 0.47);
  const sunFrom = findBeat(spanList.findLast((span) => span.from > finalEvent.to)?.to ?? song.seconds - 8);
  const biteAt = findBeat(giantEvent ? giantEvent.from + giantEvent.long * 0.6 : -99);

  // 2. How far the swarm has run: faster while the song is loud, and a surge on every beat
  const wayList = [0];
  for (let step = 1; step <= song.seconds * STEPS + 2; step += 1) {
    const t = step / STEPS;
    const beat = beatAt(t);
    wayList.push(wayList.at(-1) + (2 + 5.5 * song.read(song.intensity, t) + 13 * beat.power * Math.exp(-beat.age * 7)) / STEPS);
  }
  const wayAt = (t) => {
    const step = Math.min(Math.floor(t * STEPS), wayList.length - 2);
    return mix(wayList[step], wayList[step + 1], t * STEPS - step);
  };

  // 3. The world and its light
  const tower = buildTower(random);
  const {materials, gate} = tower;
  scene.add(tower.group, tower.sky);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {near: 1, far: 420});
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.25;
  const rim = new THREE.DirectionalLight(0xffffff, 2);
  const lampLights = [0, 1, 2].map(() => new THREE.PointLight(0xffa040, 0, 34, 1.4));
  const spotLight = new THREE.PointLight(0xffffff, 0, 90, 1.2);        // of the leader, of strikes and of the giant's eyes
  scene.add(hemi, key, key.target, rim, rim.target, ...lampLights, spotLight);
  const mirrored = new THREE.Scene();
  mirrored.background = new THREE.Color(0x18142a);
  for (const [colour, x, y, z] of [[0xffb070, 30, 10, 10], [0x5a80ff, -30, 14, -10], [0xffffff, 0, 30, 0]]) {
    const panel = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(2)}));
    panel.position.set(x, y, z);
    mirrored.add(panel);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.02, 1, 200).texture;
  scene.environmentIntensity = 0.7;
  const glowPicture = buildGlowPicture();
  const lampGlows = tower.lampList.map((lamp) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: glowPicture, color: new THREE.Color(lamp.colour).multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
    sprite.position.copy(lamp.spot);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 2), new THREE.MeshBasicMaterial({color: new THREE.Color(lamp.colour).multiplyScalar(2.2)}));
    core.position.copy(lamp.spot);
    scene.add(sprite, core);
    return sprite;
  });

  // 4. The paths the flood runs on. A sample: place, to the right, up, forward
  const SAMPLES = 420;
  const buildStream = ({read, count, wide, speed = 1, size = 1, group}) => {
    const data = new Float32Array(SAMPLES * 12);
    const spots = Array.from({length: SAMPLES}, (_, number) => read(number / (SAMPLES - 1)));
    let long = 0;
    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    spots.forEach(({at, normal}, number) => {
      if (number) long += at.distanceTo(spots[number - 1].at);
      forward.subVectors(spots[Math.min(number + 1, SAMPLES - 1)].at, spots[Math.max(number - 1, 0)].at).normalize();
      right.crossVectors(normal, forward).normalize();
      up.crossVectors(forward, right);
      data.set([at.x, at.y, at.z, right.x, right.y, right.z, up.x, up.y, up.z, forward.x, forward.y, forward.z], number * 12);
    });
    const ratList = Array.from({length: count}, () => ({u: random(), across: (random() - 0.5) * wide, fast: 0.75 + random() * 0.55, seed: random(), size: size * (0.72 + random() * 0.6), high: random() ** 3}));
    return {data, long, ratList, speed, group};
  };
  const streamList = [];
  const stream = (options) => streamList.push(buildStream(options));
  // The ramp, level by level
  for (const [group, from, to, count] of [["sewer", 0.4, 44, 1500], ["slums", 40, 82, 1500], ["wall", 78, 126, 1700], ["marble", 120, 178, 2100]]) {
    stream({group, count, wide: RAMP_WIDE - 1.2, speed: 1, read: (s) => ({at: rampAt(mix(from, to, s), 0.5).add(new THREE.Vector3(0, -0.08, 0)), normal: UP})});
  }
  // Rivers up the walls
  const WALLS = {sewer: [0, 40, 24], slums: [42, 79, 24], wall: [84, 108, 31.3], marble: [126, 176, 20]};
  for (const [group, [from, to, radius]] of Object.entries(WALLS)) {
    for (let number = 0; number < 6; number += 1) {
      const angle = number * 1.07 + 0.25 + random() * 0.4;
      stream({group, count: 230, wide: 1.7, speed: 0.75, read: (s) => {
        const y = mix(from, to, s);
        const round = angle + Math.sin(y * 0.19 + number) * 0.16 + (y - from) * 0.006;
        const out = group === "wall" ? 31.15 : group === "marble" ? radiusAt(y) + 0.1 : radiusAt(y) + 0.15;
        return {at: spotAt(round, out ?? radius, y), normal: spotAt(round, 1, 0)};
      }});
    }
  }
  // Out of the pipes of the sewers, down into the water and away
  for (const [y, angle] of PIPES) {
    const mouth = radiusAt(y) - 0.5 + PIPE_OUT;
    stream({group: "pipes", count: 170, wide: 2.4, speed: 1.6, read: (s) => {
      const fall = clamp((s - 0.1) / 0.45);
      const out = s < 0.1 ? mouth - 3 + s * 30 : mouth + fall * 7 + Math.max(0, s - 0.55) * 30;
      const height = s < 0.1 ? y - 2.2 : (y - 2.2) * (1 - fall * fall);
      return {at: spotAt(angle + Math.max(0, s - 0.55) * 0.5, out, height), normal: s < 0.1 || s > 0.55 ? UP : spotAt(angle, 0.8, 0.6 - fall * 0.3).normalize()};
    }});
  }
  // Round the foot, on the black water
  for (let ring = 0; ring < 7; ring += 1) {
    stream({group: "ground", count: 330, wide: 4.4, speed: ring % 2 ? 0.8 : 1.1, read: (s) => {
      const angle = s * Math.PI * 2;
      return {at: spotAt(angle, 35 + ring * 4.6 + Math.sin(angle * 3 + ring) * 2.2, 0), normal: UP};
    }});
  }
  // Over the floor of the kings, round and round
  for (let ring = 0; ring < 9; ring += 1) {
    stream({group: ring < 2 ? "middle" : "summit", count: 90 + ring * 36, wide: 3, speed: ring % 2 ? 0.7 : -0.9, read: (s) => {
      const angle = s * Math.PI * 2 * (ring % 2 ? 1 : 1);
      return {at: spotAt(angle, 5 + ring * 4.1 + Math.sin(angle * 4 + ring * 2) * 1.7, SUMMIT), normal: UP};
    }});
  }
  // Ropes between the houses of the slums, with rats on them
  const ropeMaterial = new THREE.MeshStandardMaterial({color: 0x8a6238, roughness: 0.9});
  const ropes = [[0.55, 58, -0.35, 63], [-0.2, 52, -0.9, 49], [1.2, 66, 0.5, 70], [-0.6, 68, 0.3, 64]].map(([a1, y1, a2, y2]) => {
    const [from, to] = [spotAt(a1, radiusAt(y1) + 11, y1), spotAt(a2, radiusAt(y2) + 11, y2)];
    const read = (s) => ({at: new THREE.Vector3().lerpVectors(from, to, s).add(new THREE.Vector3(0, -Math.sin(s * Math.PI) * 2.6, 0)), normal: UP});
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 12}, (_, n) => read(n / 11).at)), 60, 0.22, 8), ropeMaterial));
    for (const [angle, y] of [[a1, y1], [a2, y2]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 11), materials.timber);
      post.position.copy(spotAt(angle, radiusAt(y) + 5.5, y - 0.3));
      post.rotation.y = angle;
      scene.add(post);
    }
    stream({group: "slums", count: 34, wide: 0.35, speed: 0.55, size: 0.85, read});
    return read;
  });

  // The heap at the great gate: a ladder of bodies
  const heapList = Array.from({length: 720}, () => {
    const high = random() ** 1.25;
    const wide = (1 - high) ** 1.8 * 5 + 0.7;
    return {x: -3.2 + high * 2.6 + Math.sin(high * 9) * 0.5 + (random() + random() - 1) * wide, y: high * 12, z: gate.z + 0.6 + (1 - high) ** 1.5 * 3.4 * random() + random() * 0.8, high, seed: random(), turn: (random() - 0.5) * 2.2, size: 1.05 + random() * 0.55};
  });

  const look_ = buildRatLook();
  const ratMaterial = buildRatMaterial(look_);
  const packs = [buildPack(buildRatGeometry(2), ratMaterial, 420), buildPack(buildRatGeometry(1), ratMaterial, 3600), buildPack(buildRatGeometry(0), ratMaterial, 12000)];
  scene.add(...packs);
  const leader = buildLeader(look_, random);
  scene.add(leader.group);

  // 5. The floor of the kings: thrones, kings, the rats that climb them
  const kingStone = buildStone(0xd2c9bc, {vein: 0.5, grain: 0.85, rough: 0.34, grime: 0.55, fire: {value: 0}});
  const fire = {value: 0};
  const kingMaterials = {
    stone: buildStone(0xc9c2b6, {vein: 0.5, grain: 0.85, rough: 0.36, grime: 0.6, fire}),
    cloth: buildStone(0x8d8780, {vein: 0.3, grain: 0.7, rough: 0.5, grime: 0.8, fire}),
    gold: buildStone(0xd79a34, {vein: 0.1, grain: 2, rough: 0.34, metalness: 0.92, grime: 0.7, fire}),
    steel: buildStone(0x9aa0ac, {vein: 0.15, grain: 1.4, rough: 0.28, metalness: 0.95, grime: 0.8, fire}),
    dark: new THREE.MeshBasicMaterial({color: 0x050302}),
    eye: new THREE.MeshBasicMaterial({color: new THREE.Color(3, 1.6, 0.3)}),
    throne: buildStone(0x514b55, {vein: 0.35, grain: 0.9, rough: 0.45, grime: 0.8}),
  };
  kingStone.dispose();
  const crawlers = buildRatGeometry(1);
  const kingList = KING_ANGLES.map((angle, number) => {
    const home = spotAt(angle, KING_RADIUS, SUMMIT + (number ? 0 : DAIS));
    const throne = buildThrone(kingMaterials);
    throne.position.copy(home);
    throne.rotation.y = angle + Math.PI;
    if (!number) {
      const dais = new THREE.Mesh(new THREE.CylinderGeometry(9, 10.5, DAIS, 40), kingMaterials.throne);
      dais.position.copy(home).y -= DAIS / 2;
      dais.receiveShadow = true;
      scene.add(dais);
    }
    const king = buildKing(kingMaterials, random, number);
    scene.add(throne, king.group);
    // Rats that run up him: placed on his own parts, so they go where he goes
    const coats = [];
    for (const part of [king.neck.parent, ...king.armList.flatMap((arm) => [arm.shoulder, arm.elbow])]) {
      const skin = part.children.find((child) => child.isMesh);
      const sampler = new MeshSurfaceSampler(skin).setRandomGenerator(random).build();
      const count = part === king.neck.parent ? 320 : 80;
      const pack = buildPack(crawlers, ratMaterial, count);
      const spot = new THREE.Vector3();
      const normal = new THREE.Vector3();
      const itemList = Array.from({length: count}, () => {
        sampler.sample(spot, normal);
        const forward = new THREE.Vector3((random() - 0.5) * 0.8, 1, (random() - 0.5) * 0.8);
        forward.addScaledVector(normal, -forward.dot(normal)).normalize();
        const matrix = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(normal, forward), normal.clone(), forward).scale(new THREE.Vector3().setScalar(0.8 + random() * 0.55));
        return {matrix: matrix.setPosition(spot.clone().addScaledVector(normal, 0.05)), seed: random(), low: spot.y};
      }).sort((one, two) => one.low - two.low);
      part.add(pack);
      coats.push({pack, itemList});
    }
    return {...king, angle, home, number, coats, crown: king.head.userData.crown};
  });
  const bitten = kingList[random() < 0.5 ? 3 : 4];
  const looseHead = bitten.head.clone();
  looseHead.visible = false;
  scene.add(looseHead);
  // Broken crowns that lie on the floor when the kings are gone
  const crownList = [[9, 9, 0.4], [-13, 4, -0.7], [4, -14, 1.9], [-7, 17, 2.8], [16, -6, -1.6]].map(([x, z, turn], number) => {
    const crown = kingList[number].crown.clone();
    crown.position.set(x, SUMMIT, z);
    crown.rotation.set(number % 2 ? 0.3 : -0.22, turn, number % 3 === 1 ? 2.7 : 0.18);
    crown.position.add(new THREE.Vector3(0, -4.1, 0).applyEuler(crown.rotation)).y += 0.8;
    crown.visible = false;
    scene.add(crown);
    return crown;
  });
  // The gold crown that is far too big for him
  const bigCrown = kingList[0].crown.clone();
  bigCrown.material = new THREE.MeshStandardMaterial({color: 0xf0b43c, metalness: 0.95, roughness: 0.22, emissive: 0x3a2004, side: THREE.DoubleSide});
  const bigHolder = new THREE.Group();
  bigCrown.position.set(0, -4.1, 0.1);
  bigHolder.add(bigCrown);
  bigHolder.scale.setScalar(LEADER * 0.135);
  scene.add(bigHolder);

  // 6. The giant and the guests
  const giant = giantEvent ? buildGiant(look_, random) : null;
  if (giant) scene.add(giant.group);
  const ravens = buildRavens(5, random);
  const cat = buildCat(random);
  const coins = buildCoins(46, random, materials.gold);
  const chandelier = buildChandelier(materials.gold, glowPicture);
  const banner = buildBanner();
  scene.add(ravens.group, cat.group, coins, chandelier.group, banner.group);
  const beams = new THREE.Group();
  for (let number = 0; number < 2; number += 1) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1, 0.7, 26), materials.timber);
    beam.position.set(number ? 1.5 : -1.5, 0, 0);
    beams.add(beam);
  }
  scene.add(beams);

  // 7. What happens to the kings, by a formula of the time
  const strikeList = [];
  if (kingsEvent) {
    const from = kingsEvent.from + 6;
    const to = kingsEvent.from + kingsEvent.long * (kingsEvent.isFinal ? 0.66 : 0.82);
    const hits = song.pickHits([...song.kicks, ...song.snares].sort((one, two) => one.t - two.t), 1.7, 0.3).filter(({t}) => t > from && t < to);
    const swordKings = [3, 0, 4, 1, 2];
    hits.forEach(({t}, place) => strikeList.push({t, king: swordKings[place % 5]}));
  }
  const fallAt = (number) => {
    if (finalEvent.kind === "kings") return finalEvent.from + finalEvent.long * 0.69 + [4, 2, 3, 0, 1][number] * 1.25;
    return biteAt + 3 + [3.2, 1, 1.6, 0.2, 0.4][number] + (kingList[number] === bitten ? 0.6 : 0);
  };
  const readKing = (king, t) => {
    const state = {stand: 0, raise: 0, strike: 0, sway: 0, grip: 0, look: 0, nod: 0, climbed: 0};
    if (kingsEvent && t > kingsEvent.from) {
      const since = t - kingsEvent.from - king.number * 0.22;
      const sits = kingsEvent.isFinal ? 0 : smooth(kingsEvent.to - 4.5, kingsEvent.to - 1.5, t);
      state.stand = smooth(1.2, 4.6, since) * (1 - sits);
      state.grip = smooth(3, 5, since) * (1 - smooth(kingsEvent.to - 4, kingsEvent.to - 2, t)) * 0.45;
      for (const strike of strikeList) {
        if (strike.king !== king.number || t < strike.t - 1.5 || t > strike.t + 1.4) continue;
        const up = smooth(strike.t - 1.4, strike.t - 0.35, t);
        const down = smooth(strike.t - 0.2, strike.t + 0.02, t);
        state.raise = Math.max(state.raise, up * (1 - down));
        state.strike = Math.max(state.strike, down * (1 - smooth(strike.t + 0.4, strike.t + 1.3, t)));
      }
      const attacked = smooth(kingsEvent.long * 0.45, kingsEvent.long * 0.62, t - kingsEvent.from) * (1 - smooth(kingsEvent.to - 3.5, kingsEvent.to - 1, t) * (kingsEvent.isFinal ? 0 : 1));
      state.climbed = attacked;
      state.sway = attacked * Math.sin(t * 2.6 + king.number * 2) * 0.55;
      state.nod = attacked * 0.18 * Math.sin(t * 3.1 + king.number);
    }
    if (giantEvent && t > biteAt - 3.5) {
      const fear = smooth(biteAt - 3.5, biteAt - 1.2, t) * (1 - smooth(biteAt + 5, biteAt + 7, t));
      if (king === bitten) state.sway += t < biteAt ? fear * 0.2 : Math.sin((t - biteAt) * 5) * Math.exp(-(t - biteAt)) * 0.7;
      else state.raise = Math.max(state.raise, fear * 0.55);
    }
    state.fall = t - fallAt(king.number);
    return state;
  };
  const poseKing = (king, t) => {
    const state = readKing(king, t);
    const {fall} = state;
    const gone = Math.max(0, fall);
    const topple = smooth(0, 1.7, gone);
    const out = spotAt(king.angle, 1, 0);
    king.group.visible = fall < 4.6;
    king.group.position.copy(king.home).addScaledVector(out, topple * 9 + Math.max(0, gone - 1) * 8);
    king.group.position.y -= Math.max(0, gone - 0.9) ** 2 * 11;
    king.group.rotation.set(-topple * 0.9 - Math.max(0, gone - 1.3) * 0.7, king.angle + Math.PI, gone * 0.12 * (king.number % 2 ? 1 : -1), "YXZ");
    king.pose({...state, sway: state.sway + (fall > 0 ? Math.sin(fall * 6) * 0.5 : 0), raise: Math.max(state.raise, smooth(0, 0.6, gone) * 0.7), grip: Math.max(state.grip, smooth(0, 0.8, gone) * 0.8)});
    return state;
  };

  // The strikes break the floor: where the tip of the sword comes down
  const sparkList = [];
  const stoneList = [];
  const blazeList = [];
  const flashList = [];
  const tip = new THREE.Vector3();
  for (const strike of strikeList) {
    const king = kingList[strike.king];
    poseKing(king, strike.t);
    king.group.updateMatrixWorld(true);
    const arm = king.armList.find((item) => item.holds);
    arm.sword.localToWorld(tip.set(0.4, 14, 0));
    tip.y = Math.max(SUMMIT + 0.5, Math.min(tip.y, SUMMIT + 4));
    const at = {x: tip.x, y: tip.y, z: tip.z};
    sparkList.push({...at, t: strike.t, colour: 0xff9a28, count: 420, speed: 42, life: 1.3, size: 1.2, lift: 1.4}, {...at, t: strike.t, colour: 0xffd080, count: 14, speed: 12, life: 0.35, size: 3});
    stoneList.push({...at, y: SUMMIT + 2, t: strike.t, count: 40, whole: true, size: 1.7});
    for (let number = 0; number < 9; number += 1) {
      blazeList.push({t: strike.t + number * 0.015, x: tip.x + (random() - 0.5) * 9, y: SUMMIT + 0.5 + random() * 3, z: tip.z + (random() - 0.5) * 9, size: 3 + random() * 3.5, life: 0.7 + random() * 0.6, seed: random(), cold: number > 4 ? 1 : 0, move: [(random() - 0.5) * 16, 3 + random() * 5, (random() - 0.5) * 16]});
    }
    flashList.push({t: strike.t, x: tip.x, y: tip.y + 3, z: tip.z, power: 1});
  }
  for (const king of kingList) {
    const t = fallAt(king.number);
    const at = {x: king.home.x, y: SUMMIT + 3, z: king.home.z};
    stoneList.push({...at, y: SUMMIT + 6, t: t + 0.3, count: 34, whole: true, size: 2.2});
    sparkList.push({...at, t: t + 0.2, colour: 0xffc050, count: 500, speed: 34, life: 1.8, size: 1.8});
    for (let number = 0; number < 12; number += 1) blazeList.push({t: t + 0.2 + number * 0.07, x: at.x + (random() - 0.5) * 14, y: SUMMIT + random() * 6, z: at.z + (random() - 0.5) * 14, size: 4 + random() * 4, life: 1.6, seed: random(), cold: 1, move: [(random() - 0.5) * 10, 3, (random() - 0.5) * 10]});
  }
  if (giantEvent) {
    const at = {x: bitten.home.x * 0.93, y: SUMMIT + 22, z: bitten.home.z * 0.93};
    sparkList.push({...at, t: biteAt, colour: 0xffc040, count: 1100, speed: 46, life: 1.6, size: 2.2}, {...at, t: biteAt, colour: 0xffffff, count: 60, speed: 16, life: 0.5, size: 7});
    stoneList.push({...at, t: biteAt, count: 90, whole: true, size: 1.5});
    flashList.push({t: biteAt, ...at, power: 1.6});
  }
  const sparks = buildSparks(sparkList, random, {drag: 1.7, fall: 14});
  const stones = buildDebris(stoneList, random, [0x6e675e, 0x4e4841, 0x35302c, 0x8a5e1c], {isMetal: true, piece: new THREE.DodecahedronGeometry(0.62, 0).scale(1.3, 0.55, 0.85),
                             skin: new THREE.MeshStandardMaterial({roughness: 0.5, flatShading: true})});
  const blazes = buildFireballs(blazeList, {most: 90, clear: 6});
  scene.add(sparks, stones, blazes);

  // 8. The views. Each part of the song has its own, and the camera cuts on a beat
  const views = buildViews();
  const calm = (name) => [name, views[name]];
  const shotList = [];
  const fill = (from, to, names) => {
    const beats = pulseList.map((pulse) => pulse.t).filter((t) => t > from + 0.2 && t < to - 1.6);
    const long = (to - from) / names.length;
    names.forEach((name, number) => {
      const t = number ? beats.reduce((best, beat) => (Math.abs(beat - from - number * long) < Math.abs(best - from - number * long) ? beat : best), from + number * long) : from;
      shotList.push({t, ...views[name], name, tall: isTall});
    });
  };
  const eventViews = {giant: ["gather", "roar", "colossus", "over_rim", "bite", "prize", "crumble"], kings: ["rise", "king_face", "strike", "from_above", "up_the_arm", "topple", "kings_end"]};
  const first = eventList[0];
  fill(0, spanList[0]?.from ? findBeat(spanList[0].from) : 31, ["pipe_eyes", "whole_tower", "leader_ledge", "gutter", "pipe_pour", "foot_down"]);
  fill(findBeat(spanList[0].from), findBeat(spanList[0].to), ["roofs", "cat", "leader_roofs", "rope"]);
  fill(findBeat(spanList[0].to), first.from, ["gate", "ravens", "leader_gate", "keyhole"]);
  eventList.forEach((event, number) => {
    fill(event.from, event.to, eventViews[event.kind]);
    if (!number && eventList[1]) fill(event.to, eventList[1].from, ["halls_down", "coins", "leader_stairs", "chandelier", "far_climb", "banner", "tower_up"]);
  });
  fill(finalEvent.to, takeFrom, ["broken_crowns", "leader_face", "empty_thrones"]);
  fill(takeFrom, sunFrom, ["leader_climbs", "crowned"]);
  fill(sunFrom, song.seconds, ["sunrise_thrones", "sunrise_far"]);
  shotList.sort((one, two) => one.t - two.t);

  // 9. Where each thing is in a view
  function buildViews() {
    const place = new THREE.Vector3();
    // The leader runs on the ramp from the height `y`
    const onRamp = (y, speed = 2.1, out = 0.8) => (since) => {
      const height = y + since * speed * 0.2;
      const at = rampAt(height, out);
      const forward = rampAt(height + 0.3, out).sub(rampAt(height - 0.3, out)).normalize();
      return {at, forward, up: UP, step: since * 9 * speed * 0.6, gait: clamp(speed * 0.45)};
    };
    // The camera beside a place on the ramp: out from the tower, along the ramp and above it
    const beside = (y, out, along, high) => {
      const spot = rampAt(y, 0.8, new THREE.Vector3());
      const outward = spotAt(angleAt(y), 1, 0);
      const forward = new THREE.Vector3(Math.cos(angleAt(y)), 0, -Math.sin(angleAt(y)));
      return spot.addScaledVector(outward, out).addScaledVector(forward, along).add(place.set(0, high, 0));
    };
    const facing = (at, yaw, gait = 0, step = 0, tilt = 0) => ({at, forward: new THREE.Vector3(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)), up: UP, step, gait});
    const vector = (x, y, z) => new THREE.Vector3(x, y, z);
    const [pipeY, pipeAngle] = PIPES[0];
    const mouth = spotAt(pipeAngle, radiusAt(pipeY) - 0.5 + PIPE_OUT, pipeY - 1);

    return {
      pipe_eyes: {mood: "sewer", groups: ["pipes", "ground", "sewer"], tall: 1.1, leader: () => facing(spotAt(pipeAngle, radiusAt(pipeY) + PIPE_OUT - 1.4, pipeY - 2.45), pipeAngle - 0.15),
        set: (u, eye, look) => { eye.copy(spotAt(pipeAngle + 0.13, radiusAt(pipeY) + PIPE_OUT + mix(5.5, 13, u * u), pipeY - 0.6 + u)); look.copy(mouth).y -= u * 1.6; }},
      whole_tower: {mood: "sewer", groups: ["ground", "pipes", "sewer", "slums", "wall", "marble"], tall: 1.05, size: 2,
        set: (u, eye, look, shot) => { eye.set(mix(-60, -30, u), mix(4, 12, u), shot.tall ? mix(235, 250, u) : 245); look.set(0, shot.tall ? mix(108, 118, u) : mix(88, 100, u), 0); }, fov: 46},
      leader_ledge: {mood: "sewer", groups: ["sewer", "pipes", "ground"], tall: 1.25, clear: 3.2, leader: onRamp(9, 0.55),
        set: (u, eye, look, shot, lead) => { eye.copy(beside(9 + u * 0.5, mix(6.6, 5.2, u), mix(5.6, 3.4, u), 1.5)); look.copy(lead.at).addScaledVector(lead.forward, 0.4).y += 0.8; }, fov: 40},
      gutter: {mood: "sewer", groups: ["sewer"], tall: 1,
        set: (u, eye, look) => { const y = 27 - u * 3; eye.copy(rampAt(y, 0.62)).y += 1.35; look.copy(rampAt(y - 2.4, 0.45)).y += 0.6; }, fov: 62},
      pipe_pour: {mood: "sewer", groups: ["pipes", "ground", "sewer"], tall: 1.3,
        set: (u, eye, look) => { eye.copy(spotAt(mix(0.55, 0.25, u), 78, mix(16, 12, u))); look.copy(spotAt(-0.1, 34, 11)); }},
      foot_down: {mood: "sewer", groups: ["ground", "pipes", "sewer"], tall: 0.86, size: 1.35,
        set: (u, eye, look) => { eye.copy(spotAt(0.2 + u * 0.5, 47, mix(58, 70, u))); look.copy(spotAt(0.2 + u * 0.5, 40, 0)); }, fov: 58},
      roofs: {mood: "slums", groups: ["slums"], tall: 1.3,
        set: (u, eye, look) => { eye.copy(spotAt(mix(-0.75, -0.35, u), mix(70, 58, u), mix(72, 69, u))); look.copy(spotAt(0.1, 26, 59)); }},
      cat: {mood: "slums", groups: ["slums"], tall: 1.25, guest: "cat",
        set: (u, eye, look) => { eye.copy(spotAt(0.42 - u * 0.1, mix(50, 46, u), 59.5)); look.copy(spotAt(0.11, 38, 56.5)); }, fov: 40},
      leader_roofs: {mood: "slums", groups: ["slums"], tall: 1.25, clear: 3.4, leader: onRamp(52, 2.4),
        set: (u, eye, look, shot, lead) => { eye.copy(beside(52 + u * 1.6, mix(4.2, 5.6, u), mix(7.2, 6, u), 1.6)); look.copy(lead.at).y += 0.9; }, fov: 46},
      rope: {mood: "slums", groups: ["slums"], tall: 1.2,
        set: (u, eye, look) => {                                    // beside the rope, out over the drop
          look.copy(ropes[0](mix(0.3, 0.65, u)).at);
          eye.copy(ropes[0](mix(0.12, 0.5, u)).at).addScaledVector(spotAt(0.1, 1, 0), 9).y += 2.6;
        }, fov: 52},
      gate: {mood: "wall", groups: ["wall", "heap"], tall: 1.2, guest: "heap", leader: (since) => facing(vector(mix(7.6, 4.8, clamp(since / 4)), gate.y, gate.z + 3.4), -Math.PI * 0.62, 0.5, since * 7),
        set: (u, eye, look) => { eye.set(mix(-13, 3, u), mix(96, 101, u), mix(73, 68, u)); look.set(0, mix(101.5, 102.5, u), 30); }, fov: 42},
      ravens: {mood: "wall", groups: ["wall"], tall: 1.2, guest: "ravens",
        set: (u, eye, look) => { eye.copy(spotAt(mix(0.86, 0.76, u), mix(37.6, 36.4, u), gate.y + 19.2)); look.copy(spotAt(0.64, 30.7, gate.y + 18.6)); }, fov: 42},
      leader_gate: {mood: "wall", groups: ["wall", "heap"], tall: 1.15, guest: "heap", clear: 2.6, leader: (since) => facing(vector(-0.6, gate.y + 11.9 + since * 0.1, gate.z + 1.8), -0.5 + Math.sin(since * 0.9) * 0.3, 0.12, since * 5, 0.22),
        set: (u, eye, look, shot, lead) => { eye.set(mix(-4.6, -6.2, u), lead.at.y + mix(0.6, 1.6, u), lead.at.z + mix(6.4, 5.2, u)); look.copy(lead.at).addScaledVector(lead.forward, 0.8).y += 0.5; }, fov: 40},
      keyhole: {mood: "wall", groups: [], tall: 1.05, glow: 0xffa030, clear: 3, leader: (since) => facing(vector(2.4 + Math.max(0, 1.6 - since) * 1.2, gate.y + 5.4, gate.z - 2.1), 0.45 - Math.max(0, 1.6 - since) * 1.4, since < 1.6 ? 0.6 : 0, since * 8),
        set: (u, eye, look) => { eye.set(2.4, gate.y + 5.9, gate.z + mix(6.4, 2.7, u * u * (3 - 2 * u))); look.set(2.4, gate.y + 5.5, gate.z - 4); }, fov: 48},
      halls_down: {mood: "marble", groups: ["marble", "wall"], tall: 1, size: 1.2,
        set: (u, eye, look) => { eye.copy(spotAt(0.35 + u * 0.3, mix(66, 56, u), mix(176, 166, u))); look.copy(spotAt(0.3 + u * 0.3, 22, 132)); }, fov: 52},
      coins: {mood: "marble", groups: ["marble"], tall: 1.15, guest: "coins",
        set: (u, eye, look) => { eye.copy(beside(157, 1.9, 6, 4 - u)); look.copy(rampAt(mix(158.4, 156.4, u), 0.6)).y += 0.5; }, fov: 46},
      leader_stairs: {mood: "marble", groups: ["marble"], tall: 1.25, clear: 3.4, leader: onRamp(131, 2.6),
        set: (u, eye, look, shot, lead) => { eye.copy(beside(131 + u * 1.9, mix(2.4, 1.6, u), mix(6.5, 7.5, u), 1.3)); look.copy(lead.at).y += 1; }, fov: 44},
      chandelier: {mood: "marble", groups: ["marble"], tall: 1.2, guest: "chandelier",
        set: (u, eye, look) => { eye.copy(spotAt(mix(0.34, 0.14, u), mix(68, 60, u), 152)); look.copy(spotAt(0, 34, mix(157, 156, u))); }, fov: 46},
      far_climb: {mood: "marble", groups: ["wall", "marble", "summit", "slums"], tall: 1.1, size: 2,
        set: (u, eye, look, shot) => { eye.copy(spotAt(mix(0.95, 0.65, u), shot.tall ? 235 : 190, mix(190, 214, u))); look.set(0, 158, 0); }, fov: 44},
      banner: {mood: "marble", groups: ["marble"], tall: 1.2, guest: "banner",
        set: (u, eye, look) => { eye.copy(spotAt(mix(-0.32, -0.12, u), mix(58, 52, u), 140)); look.copy(spotAt(0, 34, mix(141, 143, u))); }, fov: 44},
      tower_up: {mood: "marble", groups: ["marble", "wall"], tall: 1,
        set: (u, eye, look) => { eye.copy(spotAt(1.15 + u * 0.35, 34, 116 + u * 14)); look.copy(spotAt(1.3 + u * 0.35, 21, 172)); }, fov: 66},

      gather: {mood: "wrath", groups: ["summit", "marble"], tall: 1.3, size: 1.8, follow: true,
        set: (u, eye, look, shot) => { look.set(side * 30, mix(152, 178, u), 84).lerp(shot.head, 0.25); eye.set(side * mix(128, 108, u), mix(196, 176, u), mix(150, 136, u)); }, fov: 48},
      roar: {mood: "wrath", groups: ["summit"], tall: 1.35, follow: true,
        set: (u, eye, look, shot) => { look.copy(shot.head).y -= 6; eye.copy(shot.head).add(vector(-side * mix(70, 56, u), -24, mix(34, 28, u))); }, fov: 50},
      colossus: {mood: "wrath", groups: ["summit", "marble", "wall", "slums"], tall: 1.1, size: 2, follow: true,
        set: (u, eye, look, shot) => { eye.set(mix(-175, -150, u), 186, mix(75, 110, u)); look.set(0, shot.tall ? 165 : 178, 30); }, fov: 48},
      over_rim: {mood: "wrath", groups: ["summit", "middle"], tall: 1.5, size: 1.2, follow: true,
        set: (u, eye, look, shot) => { eye.set(-bitten.home.x * mix(0.55, 0.3, u), SUMMIT + mix(5, 8, u), mix(52, 46, u)); look.copy(shot.head).lerp(vector(bitten.home.x * 0.8, SUMMIT + 20, 0), 0.45); }, fov: 62},
      bite: {mood: "wrath", groups: ["summit", "middle"], tall: 1.5, follow: true,
        set: (u, eye, look, shot) => { look.copy(bitten.home).multiplyScalar(0.98).setY(SUMMIT + 23).lerp(shot.head, 0.75); eye.set(bitten.home.x * mix(0.35, 0.2, u), SUMMIT + mix(15, 19, u), mix(84, 76, u)); }, fov: 54},
      prize: {mood: "wrath", groups: ["summit", "middle"], tall: 1.45, follow: true,
        set: (u, eye, look, shot) => { look.copy(shot.head); eye.copy(shot.head).add(vector(-Math.sign(bitten.home.x) * mix(44, 52, u), mix(-6, 4, u), mix(30, 40, u))); }, fov: 52},
      crumble: {mood: "wrath", groups: ["summit", "middle", "marble"], tall: 1.15, size: 1.6, follow: true,
        set: (u, eye, look, shot) => { eye.set(mix(30, 70, u), mix(232, 248, u), mix(150, 175, u)); look.set(0, mix(184, 172, u), 20).lerp(shot.head, 0.3); }, fov: 50},

      rise: {mood: "storm", groups: ["summit", "middle"], tall: 1.3, fire: 1,
        set: (u, eye, look) => { eye.set(mix(16, 6, u), SUMMIT + mix(3, 6, u), mix(58, 70, u)); look.set(0, SUMMIT + mix(16, 22, u), -16); }, fov: 56},
      king_face: {mood: "storm", groups: ["summit"], tall: 1.15, fire: 1, faces: 0,
        set: (u, eye, look, shot) => { look.copy(shot.head); eye.copy(shot.head).add(vector(mix(-13, -7, u), mix(-9, -5.5, u), mix(20, 17, u))); }, fov: 44},
      strike: {mood: "storm", groups: ["summit", "middle"], tall: 1.3, fire: 1,
        set: (u, eye, look, shot) => {                              // at the king whose sword comes down first in this view
          const strike = strikeList.find(({t}) => t > shot.t + 0.1) ?? strikeList.at(-1);
          const {home} = kingList[strike?.king ?? 0];
          const off = home.x > 1 ? -1 : 1;
          look.set(home.x * 0.7, SUMMIT + 14, home.z * 0.7 + 3);
          eye.set(look.x + off * mix(26, 19, u), SUMMIT + mix(3.5, 6, u), look.z + mix(34, 29, u));
        }, fov: 60},
      from_above: {mood: "storm", groups: ["summit", "middle"], tall: 1.2, fire: 1,
        set: (u, eye, look) => { eye.set(Math.sin(u * 0.8 - 0.4) * 38, SUMMIT + mix(92, 80, u), Math.cos(u * 0.8 - 0.4) * 38); look.set(0, SUMMIT, -8); }, fov: 52},
      up_the_arm: {mood: "storm", groups: ["summit"], tall: 1.2, fire: 0.8, faces: 0,
        set: (u, eye, look, shot) => { look.copy(shot.head).add(vector(2, -4.5, 0)); eye.copy(shot.head).add(vector(mix(17, 11, u), mix(-12, -3, u), mix(21, 16, u))); }, fov: 52},
      topple: {mood: "storm", groups: ["summit", "middle", "marble"], tall: 1.15, size: 1.4, fire: 1,
        set: (u, eye, look, shot) => {                              // at the first king that goes down in this view
          const king = [...kingList].sort((one, two) => fallAt(one.number) - fallAt(two.number)).find((item) => fallAt(item.number) > shot.t - 0.8) ?? kingList[0];
          const off = king.home.x > 1 ? 1 : -1;
          look.copy(king.home).multiplyScalar(1.1).setY(SUMMIT + mix(17, 7, u));
          eye.set(king.home.x * 0.15 + off * mix(4, 10, u), SUMMIT + mix(7, 20, u), king.home.z * 0.15 + mix(36, 42, u));
        }, fov: 58},
      kings_end: {mood: "storm", groups: ["summit", "middle"], tall: 1.3, fire: 1,
        set: (u, eye, look) => { eye.set(mix(-4, 10, u), SUMMIT + mix(26, 34, u), mix(56, 72, u)); look.set(0, SUMMIT + 10, -18); }, fov: 56},

      broken_crowns: {mood: "ashes", groups: ["summit"], tall: 1.2, clear: 3,
        set: (u, eye, look) => { eye.set(mix(16, 13, u), SUMMIT + mix(3, 4.5, u), mix(21, 17, u)); look.set(8, SUMMIT + 1.6, 6); }, fov: 52},
      leader_face: {mood: "ashes", groups: ["summit", "middle"], tall: 1.1, clear: 4.5, leader: (since) => facing(vector(0, SUMMIT, 8), 0.35 + Math.sin(since * 0.8) * 0.2, 0.06, since * 4, 0.12),
        set: (u, eye, look, shot, lead) => { const a = mix(1.15, -0.25, u); eye.set(lead.at.x + Math.sin(a) * 6.2, SUMMIT + mix(2.6, 1.8, u), lead.at.z + Math.cos(a) * 6.2); look.copy(lead.at).addScaledVector(lead.forward, 0.9).y += 0.85; }, fov: 38},
      empty_thrones: {mood: "ashes", groups: ["summit", "middle"], tall: 1.35, leader: (since) => facing(vector(0, SUMMIT, mix(5, -9, clamp(since / 5))), Math.PI, 0.6, since * 7),
        set: (u, eye, look) => { eye.set(mix(-7, 0, u), SUMMIT + mix(5, 12, u), mix(27, 40, u)); look.set(0, SUMMIT + 10, -24); }, fov: 56},
      leader_climbs: {mood: "ashes", groups: ["summit", "middle", "throne"], tall: 1.2, clear: 4, big: 3.9, leader: (since) => {
          const share = clamp(since / 3.4);
          const seat = kingList[0].home;
          const at = share < 0.5 ? vector(0, SUMMIT - DAIS + (seat.y - SUMMIT + DAIS) * share * 2 + DAIS * (1 - share * 2), mix(-10, seat.z + 6, share * 2)) : vector(0, seat.y + (share - 0.5) * 2 * 8, seat.z + mix(6, 2, (share - 0.5) * 2));
          at.y = share < 0.5 ? mix(SUMMIT, seat.y, share * 2) : mix(seat.y, seat.y + 7.95, smooth(0.5, 1, share));
          return facing(at, Math.PI, share < 1 ? 1 : 0, since * 14, share < 1 ? 0.75 : 0);
        },
        set: (u, eye, look, shot, lead) => { eye.set(mix(10, 6.5, u), lead.at.y + mix(2.4, 3, u), lead.at.z + mix(12, 9.5, u)); look.copy(lead.at).y += 1; }, fov: 42},
      crowned: {mood: "dawn", groups: ["throne", "summit", "middle"], tall: 1.15, clear: 4, big: 3.9, crowned: true, leader: () => facing(vector(0, kingList[0].home.y + 7.95, kingList[0].home.z + 2), 0.12, 0, 0, 0.34),
        set: (u, eye, look, shot, lead) => { eye.set(mix(-6.5, -3, u), lead.at.y + mix(1.2, 2.8, u), lead.at.z + mix(12.5, 10.5, u)); look.copy(lead.at).y += 2.7; }, fov: 42},
      sunrise_thrones: {mood: "dawn", groups: ["throne", "summit", "middle"], tall: 1.35, big: 3.9, crowned: true, leader: () => facing(vector(0, kingList[0].home.y + 7.95, kingList[0].home.z + 2), 0.05, 0, 0, 0.34),
        set: (u, eye, look) => { eye.set(mix(-7, 4, u), SUMMIT + mix(13, 18, u), mix(-2, 26, u)); look.set(0, SUMMIT + mix(13, 14, u), -26); }, fov: 46},
      sunrise_far: {mood: "dawn", groups: ["throne", "summit", "marble", "wall"], tall: 1.05, size: 2, crowned: true,
        set: (u, eye, look, shot) => { const far = mix(shot.tall ? 150 : 120, shot.tall ? 320 : 270, u); eye.set(-far * 0.18, mix(204, 232, u), far); look.set(0, mix(190, 168, u), 0); }, fov: 46},
    };
  }

  // 10. Drawing
  const eye = camera.position;
  const look = new THREE.Vector3();
  const way_ = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const spot2 = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const headSpot = new THREE.Vector3();
  const leaderSpot = new THREE.Vector3(0, -999, 0);
  const colour = new THREE.Color();
  let cone = 0;

  // One rat into the pack of its distance, unless the camera cannot see it
  const put = (x, y, z, rx, ry, rz, ux, uy, uz, fx, fy, fz, scale, step, gait, seed) => {
    const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
    const far = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const ahead = dx * way_.x + dy * way_.y + dz * way_.z;
    if (far > 6 && ahead < far * cone) return;
    if (far < 2.4) return;
    const elements = matrix.elements;
    elements[0] = rx * scale; elements[1] = ry * scale; elements[2] = rz * scale;
    elements[4] = ux * scale; elements[5] = uy * scale; elements[6] = uz * scale;
    elements[8] = fx * scale; elements[9] = fy * scale; elements[10] = fz * scale;
    elements[12] = x; elements[13] = y; elements[14] = z;
    packs[far < NEAR ? 0 : far < MIDDLE ? 1 : 2].add(matrix, step, gait, seed);
  };

  function drawFlood(t, shot, now) {
    const way = wayAt(t);
    const bigger = RAT * (shot.size ?? 1);
    const clear = shot.clear ?? 0;
    for (const pack of packs) pack.begin();
    for (const item of streamList) {
      if (!shot.groups.includes(item.group)) continue;
      const {data, long, ratList, speed} = item;
      const appear = item.group === "pipes" ? smooth(0.6, 9, t) : item.group === "summit" || item.group === "middle" ? summitAmount(t) : 1;
      const count = Math.floor(ratList.length * appear);
      for (let number = 0; number < count; number += 1) {
        const rat = ratList[number];
        let share = (rat.u + (way * speed * rat.fast) / long) % 1;
        if (share < 0) share += 1;
        const at = share * (SAMPLES - 1);
        const one = Math.min(SAMPLES - 2, at | 0);
        const mixed = at - one;
        const a = one * 12;
        const b = a + 12;
        const across = rat.across;
        const jump = now.kick * (rat.seed > 0.82 ? 2.1 : 0.22) * Math.sin(Math.PI * clamp(now.kickAge * 3.2)) + rat.high * 0.35;
        const x = data[a] + (data[b] - data[a]) * mixed + data[a + 3] * across + data[a + 6] * jump;
        const y = data[a + 1] + (data[b + 1] - data[a + 1]) * mixed + data[a + 4] * across + data[a + 7] * jump;
        const z = data[a + 2] + (data[b + 2] - data[a + 2]) * mixed + data[a + 5] * across + data[a + 8] * jump;
        if (clear && (x - leaderSpot.x) ** 2 + (y - leaderSpot.y) ** 2 + (z - leaderSpot.z) ** 2 < clear * clear) continue;
        const sense = speed < 0 ? -1 : 1;
        put(x, y, z, data[a + 3] * sense, data[a + 4] * sense, data[a + 5] * sense, data[a + 6], data[a + 7], data[a + 8], data[a + 9] * sense, data[a + 10] * sense, data[a + 11] * sense,
            bigger * rat.size, (way * 5.2 * rat.fast) / rat.size + rat.seed * 40, 1, rat.seed);
      }
    }
    if (shot.groups.includes("heap")) {
      const grown = 0.45 + 0.55 * smooth(spanList[0].to, spanList[0].to + 12, t);
      for (const rat of heapList) {
        if (rat.high > grown) continue;
        const scrabble = Math.sin(t * (4 + rat.seed * 5) + rat.seed * 50);
        const y = gate.y + rat.y * 1.0 + Math.max(0, scrabble) * 0.4 + now.kick * rat.seed * 0.6;
        const x = rat.x + Math.sin(t * 1.7 + rat.seed * 30) * 0.3;
        if (clear && (x - leaderSpot.x) ** 2 + (y - leaderSpot.y) ** 2 + (rat.z - leaderSpot.z) ** 2 < clear * clear * 0.6) continue;
        const lean = 1.05;                                             // they climb, noses up
        forward.set(Math.sin(rat.turn) * 0.45, Math.sin(lean), -Math.cos(lean) * 0.8).normalize();
        right.set(1, 0, 0).addScaledVector(forward, -forward.x).normalize();
        up.crossVectors(forward, right);
        if (up.z < 0) { up.negate(); right.negate(); }
        put(x, y, rat.z, right.x, right.y, right.z, up.x, up.y, up.z, forward.x, forward.y, forward.z, bigger * rat.size, t * 11 + rat.seed * 40, 0.75, rat.seed);
      }
    }
    if (shot.groups.includes("throne")) {          // the rats that sit on the empty thrones
      for (const king of kingList) {
        for (let number = 0; number < 46; number += 1) {
          const seed = ((number * 0.618 + king.number * 0.37) % 1);
          const onArm = number % 3 === 0;
          const x = onArm ? (number % 2 ? 1 : -1) * (5.2 + seed * 1.4) : ((number * 1.37) % 8) - 4;
          const y = onArm ? 12.6 : 7.95;
          const z = onArm ? -3.5 + ((number * 0.77) % 5) : -3.4 + ((number * 0.53) % 4.6);
          if (!king.number && Math.abs(x) < 2.4 && z > -2) continue;
          spot.set(x, y, z).applyAxisAngle(UP, king.angle + Math.PI).add(king.home);
          const yaw = king.angle + Math.PI + Math.sin(seed * 40 + Math.floor(t * 1.3 + seed * 5)) * 0.9;
          const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
          put(spot.x, spot.y + now.kick * (seed > 0.7 ? 0.6 : 0), spot.z, cos, 0, -sin, 0, 1, 0, sin, 0, cos, RAT * 0.9, t * 2 + seed * 30, 0.05, seed);
        }
      }
    }
    for (const pack of packs) pack.end();
  }

  // How many rats are on the floor of the kings: they flood it in the events and stay
  const summitAmount = (t) => Math.max(...eventList.map((event) => smooth(event.from, event.from + 9, t) * (event.isFinal ? 1 : 1 - smooth(event.to, event.to + 1, t))), t > takeFrom ? 0.45 : t > finalEvent.to ? 0.3 : 0.12);

  // The giant: where its mouth is, how whole it is, and what its head does
  const giantBasis = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0.42, 0.91), new THREE.Vector3(0, 0.91, -0.42));
  const giantTurn = new THREE.Quaternion().setFromRotationMatrix(giantBasis);
  const mouthSpot = new THREE.Vector3();
  const side = Math.sign(bitten.home.x);
  const kingHead = new THREE.Vector3(bitten.home.x * 0.95, SUMMIT + 24.5, bitten.home.z);
  const path = (u, list) => {
    const next = list.findIndex(([at]) => at >= u);
    if (next <= 0) return spot2.set(...(next === 0 ? list[0] : list.at(-1)).slice(1));
    const [one, two] = [list[next - 1], list[next]];
    const share = smooth(one[0], two[0], u);
    return spot2.set(mix(one[1], two[1], share), mix(one[2], two[2], share), mix(one[3], two[3], share));
  };
  function poseGiant(t, now) {
    if (!giant) return;
    const event = giantEvent;
    const active = t >= event.from - 0.05 && t < event.to;
    giant.group.visible = active;
    looseHead.visible = active && t > biteAt;
    if (!active) return;
    const e = t - event.from;
    const bite = biteAt - event.from;
    const long = event.long;
    const gather = 0.3 + smooth(0, Math.min(5, long * 0.2), e) * 0.52 + 0.18 * smooth(3.5, 6, e) - smooth(long - 3.6, long - 0.2, e);        // the heap is there at once
    const roarAt = long * 0.17;
    const roar = Math.max(smooth(roarAt, roarAt + 0.6, e) * (1 - smooth(long * 0.3, long * 0.36, e)), smooth(bite + 5.2, bite + 5.8, e) * (1 - smooth(long - 2.5, long - 1.5, e)));
    const open = Math.max(roar, smooth(bite - 2.2, bite - 0.7, e) * (1 - smooth(bite - 0.08, bite + 0.05, e)), e > bite && e < bite + 5.2 ? 0.34 : 0) + now.kick * 0.12;
    const target = path(e, [[0, side * 28, 132, 94], [roarAt, side * 34, 204, 70], [long * 0.34, side * 42, 196, 70], [long * 0.47, side * 40, 214, 52], [bite - 1.3, kingHead.x + side * 7, kingHead.y + 10, kingHead.z + 15],
                               [bite, kingHead.x, kingHead.y - 0.5, kingHead.z], [bite + 1.6, side * 38, 222, 30], [bite + 4.8, side * 32, 216, 48], [bite + 5.6, side * 26, 226, 52], [long, side * 30, 160, 90]]);
    const yaw = path === null ? 0 : side * mix(0.42, 0.72, smooth(bite - 4, bite, e)) * (1 - 0.6 * smooth(bite + 1, bite + 5, e));
    giant.group.scale.setScalar(GIANT);
    giant.group.quaternion.setFromAxisAngle(UP, yaw).multiply(giantTurn);
    giant.group.position.set(0, 0, 0);
    const shake = e > bite + 1.5 && e < bite + 4.8 ? Math.sin(e * 9) * 0.3 * Math.sin((e - bite - 1.5) / 3.3 * Math.PI) : 0;
    giant.pose(t, {gather: clamp(gather), walk: e * 2.3, open: clamp(open), nod: 0.62 - roar * 0.55 + shake * 0.3, turn: shake, roll: shake * 0.7 + Math.sin(e * 1.3) * 0.08, beat: now.beat});
    giant.group.updateMatrixWorld(true);
    giant.mouth.getWorldPosition(mouthSpot);
    giant.group.position.copy(target).sub(mouthSpot);
    giant.group.position.y += Math.sin(e * 2.1) * 1.4;
    giant.group.updateMatrixWorld(true);
    giant.head.localToWorld(headSpot.set(0, 0.5, 2.2));
    giant.mouth.getWorldPosition(mouthSpot);
    // the head in its jaws, and then flung away
    if (t > biteAt) {
      const flung = Math.max(0, e - bite - 4.9);
      looseHead.position.copy(mouthSpot).add(spot.set(-side * flung * 22, flung * 12 - flung * flung * 16 - 2.5, flung * 8));
      looseHead.quaternion.setFromEuler(new THREE.Euler(0.5 + shake + flung * 3, -side * 1.1 + shake * 2, side * 0.6 + flung * 2));
    }
  }

  const lightNearest = [];
  function setLight(mood, shot, t, now) {
    const wild = mood === MOODS.wrath || mood === MOODS.storm;
    tower.uniforms.skyTop.value.set(mood.top);
    tower.uniforms.skyLow.value.set(mood.low);
    tower.uniforms.fogColour.value.set(mood.fog);
    tower.uniforms.fogDense.value = mood.dense;
    tower.uniforms.sunColour.value.set(mood.sun);
    tower.uniforms.sunWay.value.set(...mood.way).normalize();
    tower.uniforms.cloudLow.value.set(mood.cloud[0]);
    tower.uniforms.cloudHigh.value.set(mood.cloud[1]);
    tower.uniforms.stars.value = mood.stars;
    tower.uniforms.flash.value = wild && now.snare > 0.6 && now.beatIndex % 8 === 3 ? now.snare * 0.35 : 0;
    scene.fog.color.set(mood.fog);
    const thin = mix(1, 0.42, smooth(90, 210, eye.distanceTo(look)));        // far views see through the haze to the tower
    scene.fog.density = mood.dense * thin;
    tower.uniforms.fogDense.value = mood.dense * thin;
    hemi.color.set(mood.sky);
    hemi.groundColor.set(mood.ground);
    hemi.intensity = mood.hemi * (1 + now.beat * 0.25);
    const reach = clamp(eye.distanceTo(look) * 0.85, 22, 130);
    key.color.set(mood.key);
    key.intensity = mood.keyPower;
    // from the side of the camera and above, so the face that is seen is lit
    spot.subVectors(eye, look).setY(0).normalize().applyAxisAngle(UP, mood === MOODS.ashes ? -0.9 : 0.62);
    key.position.copy(look).addScaledVector(spot, 130).y += 110;
    key.target.position.copy(look);
    Object.assign(key.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach});
    key.shadow.camera.updateProjectionMatrix();
    rim.color.set(mood.rim);
    rim.intensity = mood.rimPower * (1 + now.beat * 0.5);
    spot.subVectors(look, eye).setY(0).normalize().applyAxisAngle(UP, -0.5);
    rim.position.copy(look).addScaledVector(spot, 100).y += 45;
    rim.target.position.copy(look);
    look_.rimColour.value.setRGB(...mood.fur).multiplyScalar(0.3 + now.beat * 0.25);
    look_.eyeColour.value.setRGB(...mood.eye);
    look_.eyeShine.value = 1.8 + now.snare * 5 + now.hat * 3.5;
    look_.flashSeed.value = now.beatIndex * 0.618;
    // the three lamps nearest to what is looked at
    lightNearest.length = 0;
    for (const lamp of tower.lampList) lightNearest.push([lamp.spot.distanceToSquared(look), lamp]);
    lightNearest.sort((one, two) => one[0] - two[0]);
    lampLights.forEach((light, number) => {
      const lamp = lightNearest[number][1];
      light.color.set(mood.lamp);
      light.position.copy(lamp.spot);
      light.intensity = 90 * (0.45 + song.bandAt(t, lamp.band / 16) * 0.9);
    });
    tower.lampList.forEach((lamp, number) => lampGlows[number].scale.setScalar(lamp.size * (0.6 + song.bandAt(t, lamp.band / 16) * 0.9 + now.beat * 0.25)));
  }

  function drawGuests(t, shot, since, now) {
    const guest = shot.guest;
    ravens.group.visible = guest === "ravens";
    cat.group.visible = guest === "cat";
    coins.visible = guest === "coins";
    chandelier.group.visible = guest === "chandelier";
    banner.group.visible = guest === "banner";
    beams.visible = guest === "cat";
    if (guest === "ravens") {
      ravens.birdList.forEach(({bird}, number) => {
        const angle = 0.52 + number * 0.064 + (number % 2) * 0.012;
        spotAt(angle, 30.7, gate.y + 18.2, bird.position);
        bird.rotation.y = angle + Math.sin(number * 2.3) * 0.9;
        bird.scale.setScalar(1.7 + (number % 3) * 0.15);
      });
      ravens.show(t, now.kick);
    }
    if (guest === "cat") {
      const back = smooth(0.7, 2.8, since);
      spotAt(0.11, 40.5 - back * 3.4, 54.35, cat.group.position);
      cat.group.rotation.y = 0.11 + 0.75;
      cat.group.scale.setScalar(2.6);
      cat.show(t, {back, beat: now.beat});
      spotAt(0.11, 30, 53.9, beams.position);
      beams.rotation.y = 0.11;
    }
    if (guest === "coins") coins.show(t, shot.t - 1, (share, into, acrossCoin) => {
      const y = mix(162, 152, share);
      return into.copy(rampAt(y, 0.55 + acrossCoin / RAMP_WIDE * 0.6)).setY(y - 0.1);
    });
    if (guest === "chandelier") {
      spotAt(0, 34, 171, chandelier.group.position);
      chandelier.show(t, {beat: now.beat, sway: 0.5 + now.intensity});
    }
    if (guest === "banner") {
      spotAt(0, 34, 143, banner.group.position);
      banner.group.rotation.y = -0.12;
      banner.show(t, mix(0.12, 0.62, clamp(since / 4.5)) + now.beat * 0.02);
    }
  }

  const kingWorld = new THREE.Vector3();
  const round = (value) => Math.round(value * 10) / 10;
  const plan = {events: eventList.map(({kind, from, to}) => [kind, round(from), round(to)]), bite: giantEvent ? round(biteAt) : null, strikes: strikeList.map(({t}) => round(t)),
                falls: kingList.map((king) => round(fallAt(king.number))), shots: shotList.map((shot) => [round(shot.t), shot.name])};

  return {plan, draw(t, now) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const kickAge = t - (song.kicks.findLast((hit) => hit.t <= t)?.t ?? -9);
    const frame = {...now, beat, kickAge};
    const index = Math.max(0, shotList.findLastIndex((shot) => shot.t <= t));
    const shot = shotList[index];
    const end = shotList[index + 1]?.t ?? song.seconds;
    const since = t - shot.t;
    const share = clamp(since / (end - shot.t));
    const mood = MOODS[shot.mood];

    // 1. The kings, the giant and the leader
    let burning = 0;
    for (const king of kingList) {
      const state = poseKing(king, t);
      king.head.visible = !(king === bitten && giantEvent && t >= biteAt);
      for (const {pack, itemList} of king.coats) {
        const amount = state.climbed + (king === bitten && giantEvent ? smooth(biteAt - 1, biteAt + 4, t) * 0.5 : 0);
        pack.begin();
        const count = shot.groups.includes("summit") ? Math.floor(itemList.length * clamp(amount)) : 0;
        for (let number = 0; number < count; number += 1) {
          const item = itemList[number];
          pack.add(item.matrix, t * 12 + item.seed * 40, 0.7, item.seed);
        }
        pack.end();
      }
      burning = Math.max(burning, state.stand);
    }
    fire.value = (shot.fire ?? 0) * clamp(burning * (0.55 + beat * 1.3 + now.bass * 0.5)) + (shot.mood === "wrath" || shot.mood === "storm" ? 0.12 + beat * 0.35 : 0);
    kingMaterials.eye.color.setRGB(2.5 + beat * 3, 1.3 + beat * 1.5, 0.25);
    crownList.forEach((crown, number) => { crown.visible = t > fallAt(number) + 1.2; });
    poseGiant(t, frame);

    const lead = shot.leader?.(since);
    leader.group.visible = Boolean(lead);
    leaderSpot.set(0, -999, 0);
    if (lead) {
      leaderSpot.copy(lead.at);
      forward.copy(lead.forward).normalize();
      right.crossVectors(lead.up, forward).normalize();
      up.crossVectors(forward, right);
      matrix.makeBasis(right, up, forward).scale(size.setScalar((shot.big ?? LEADER) * (1 + beat * 0.035))).setPosition(lead.at);
      leader.set(matrix, lead.step + t * 0.8, lead.gait);
    }
    leader.crown.visible = !shot.crowned;
    bigHolder.visible = Boolean(shot.crowned && lead);
    if (bigHolder.visible) {
      const land = 1 - smooth(0.2, 1.5, t - shotList.find((item) => item.crowned).t);
      bigHolder.position.copy(lead.at).addScaledVector(up, shot.big * 0.53 + land * 7).addScaledVector(forward, shot.big * 0.27);
      bigHolder.scale.setScalar(shot.big * 0.15);
      bigHolder.quaternion.setFromRotationMatrix(matrix.makeBasis(right, up, forward));
      bigHolder.rotateZ(0.26 + Math.sin(t * 2.2) * 0.04 + beat * 0.05).rotateX(-0.1);
    }

    // 2. The camera
    camera.up.copy(UP);
    camera.fov = shot.fov ?? 50;
    if (shot.follow) shot.head = headSpot;
    else if (shot.faces !== undefined) {
      const king = kingList[shot.faces];
      king.group.updateMatrixWorld(true);
      shot.head = king.head.localToWorld(kingWorld.set(0, 2.2, 0.6));
    }
    const ease = share * share * (3 - 2 * share) * 0.5 + share * 0.5;
    shot.set(ease, eye, look, shot, lead);
    if (isTall) {
      if (shot.follow) look.lerp(shot.head, 0.75);                // a tall picture is narrow, so the head stands near its middle
      eye.sub(look).multiplyScalar(views[shot.name].tall ?? 1.2).add(look);
    }
    let shake = 0;
    for (const flash of flashList) if (t >= flash.t && t < flash.t + 1.2) shake += Math.exp(-(t - flash.t) * 5) * flash.power;
    if (giantEvent && t > giantEvent.from && t < giantEvent.to) shake += beat * 0.25;
    const loud = spanList.some((span) => t >= span.from && t < span.to) ? 1 : 0;
    const reach = eye.distanceTo(look) * 0.0035;
    eye.x += Math.sin(t * 47) * shake * reach * 3;
    eye.y += Math.sin(t * 61 + 1) * shake * reach * 3 + Math.sin(beatNow.share * Math.PI) * loud * beatNow.power * reach * 0.6;
    camera.fov *= 1 - 0.045 * beat * (0.6 + loud);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.7) * 0.012 + (loud ? Math.sin(beatNow.number * 2.4) * 0.016 * Math.exp(-beatNow.age * 4) : 0));
    camera.updateMatrixWorld();
    camera.getWorldDirection(way_);
    const tall_ = camera.aspect < 1;
    const fovNow = (tall_ ? Math.min(95, camera.fov * 1.4) : camera.fov) * Math.PI / 360;
    cone = Math.cos(Math.min(1.45, Math.atan(Math.tan(fovNow) * Math.hypot(1, camera.aspect)) + 0.08));

    // 3. The light, the flood, the guests and what flies
    setLight(mood, shot, t, frame);
    let strongest = 0;
    spotLight.intensity = 0;
    for (const flash of flashList) {
      const age = t - flash.t;
      if (age < 0 || age > 1.2 || flash.power * Math.exp(-age * 4) <= strongest) continue;
      strongest = flash.power * Math.exp(-age * 4);
      spotLight.position.set(flash.x, flash.y + 3, flash.z);
      spotLight.color.set(0xffa040);
      spotLight.intensity = strongest * 320;
    }
    if (!strongest && lead) {
      spotLight.color.set(shot.glow ?? mood.rim);
      spotLight.position.copy(lead.at).addScaledVector(lead.forward, shot.glow ? 0.6 : -1.6).y += shot.glow ? 2.2 : 3.2;
      spotLight.intensity = shot.glow ? 16 + beat * 16 : 12 + beat * 18;
    } else if (!strongest && (shot.guest === "ravens" || shot.guest === "cat")) {        // a warm lamp on the guest, from above
      spotLight.color.set(0xffc080);
      spotLight.position.copy(look).lerp(eye, 0.45).y += 4;
      spotLight.intensity = 60 + beat * 40;
    } else if (!strongest && giant?.group.visible) {
      spotLight.color.set(0xff5a18);
      spotLight.position.copy(mouthSpot).y += 5;
      spotLight.intensity = 220 * (0.6 + beat);
    }
    // how far the followed head reaches toward the picture's edge, 1 is the edge
    let head = null;
    const reachOf = (point, radius) => {
      kingWorld.copy(point).project(camera);
      const high = radius / (eye.distanceTo(point) * Math.tan((tall_ ? Math.min(95, camera.fov * 1.4) : camera.fov) * Math.PI / 360));
      head = [shot.name, round(Math.abs(kingWorld.x) + high / camera.aspect), round(Math.abs(kingWorld.y) + high)];
    };
    if (shot.follow && giant.group.visible) reachOf(spot2.copy(headSpot), GIANT * 1.9);
    else if (shot.faces !== undefined) reachOf(spot2.copy(shot.head), 3.4);
    else if (lead) {
      const big = shot.big ?? LEADER;
      reachOf(spot2.copy(lead.at).addScaledVector(forward.copy(lead.forward).normalize(), big * 0.45).setY(lead.at.y + big * 0.32 + forward.y * big * 0.45), big * 0.3);
    }
    this.head = head;
    drawFlood(t, shot, frame);
    drawGuests(t, shot, since, frame);
    tower.show(t, {bandList: now.bands, beat});
    // thinner clouds where they would hide what is shown: at the foot, and the body of the giant
    tower.uniforms.cloudAmount.value = shot.mood === "sewer" && eye.y < 60 && eye.length() < 110 ? 0.35 : shot.name === "gather" || shot.name === "colossus" ? 0.4 : 1;
    tower.sky.position.copy(camera.position);
    sparks.show(t);
    stones.show(t);
    blazes.show(t, camera);
    const bitePunch = t > biteAt ? Math.exp(-(t - biteAt) * 4) : 0;
    stage.bloom.strength = 0.45 + beat * 0.12 + strongest * 0.12;
    stage.render(t, now.drop * 0.5 + strongest * 0.4 + bitePunch * 0.7 + now.kick * loud * 0.12);
  }};
}
