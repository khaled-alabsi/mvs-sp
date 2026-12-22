// A sailing ship at night on a wild sea. The light in the water is an equalizer round the ship, and dolphins jump and land on the beat.
// In the loudest parts a storm comes up and a giant beast rises beside the ship: its arms strike the water on the beat, the ship answers
// with its cannons, and at the end the beast bursts and sinks. Every movement starts or ends on a beat of `song.buildPulse()`.
import * as THREE from "three";
import {buildDebris, buildFireballs} from "../kit/arsenal.js";
import {buildGalleon, CANNONS} from "../kit/galleon.js";
import {buildLightning, buildRain, buildSea, MOON} from "../kit/sea.js";
import {buildArm, buildHead, buildSkin, readStrike} from "../kit/seamonster.js";
import {buildSparks, buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const SPEED = 12;                    // of the ship, for each second of the song's `travelled`
const SHOT_BEATS = 8;
const HEAD = new THREE.Vector3(43, 0, -13);
const HEAD_SIZE = 1.28;
const RISE_S = 2.9;                  // the beast needs from the start of a loud part until it stands there
const REACH = 25;                    // from an arm's foot to where it strikes the water
const FEET = [[34, -26, 0, -9], [35, 25, 0, 9], [12, -41, 5, -17], [14, 43, 6, 18], [-33, -22, -8, -5], [-34, 20, -8, 7], [-13, -42, -7, -18], [-12, 44, -7, 19]];   // of an arm: x, z, and what it aims at
const STRIKE_ORDER = [0, 5, 1, 4, 3, 6, 2, 7];
const BROADSIDE_BEATS = 2;
const FISH = 8;
const UP = new THREE.Vector3(0, 1, 0);

export function buildKraken({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 52, glow: 0.55, glowRadius: 0.55, glowFrom: 0.8, tallWider: 1.4, contrast: 0.35});
  const {scene, camera} = stage;
  const pulseList = song.buildPulse();
  const spanList = song.findExtremeSpans().filter((span) => span.to - span.from > RISE_S + 3);
  const isLoud = (t) => spanList.some((span) => t > span.from - 0.3 && t < span.to + 1.5);
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);

  // 1. Sea, sky, light
  const sea = buildSea();
  const rain = buildRain(random);
  scene.add(sea.group, rain);
  const mirror = new THREE.Scene();
  const mirrorSea = buildSea();
  mirrorSea.surface.visible = false;
  mirror.add(mirrorSea.group);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirror, 0, 1, 900).texture;
  scene.environmentIntensity = 0.9;
  const moonLight = new THREE.DirectionalLight(0xa9dcf0, 2.4);
  moonLight.position.copy(MOON).multiplyScalar(120).add(new THREE.Vector3(12, 0, 0));
  moonLight.target.position.set(12, 0, 0);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonLight.shadow.camera, {left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 260});
  moonLight.shadow.bias = -0.0008;
  moonLight.shadow.normalBias = 0.08;
  const fill = new THREE.HemisphereLight(0x5f8fa8, 0x0a1a1c, 0.7);
  const blaze = new THREE.PointLight(0xff8a35, 0, 120, 1.3);
  const flash = new THREE.DirectionalLight(0xcfe0ff, 0);
  flash.position.set(60, 90, 40);
  scene.add(moonLight, moonLight.target, fill, blaze, flash);

  const ship = buildGalleon(random);
  scene.add(ship.group);

  // 2. The beast
  const skin = buildSkin(random);
  const headSkin = buildSkin(random, {isHead: true});
  const head = buildHead(headSkin, skin);
  head.group.scale.setScalar(HEAD_SIZE);
  scene.add(head.group);
  const armList = FEET.map(([x, z, aimX, aimZ], number) => {
    const arm = buildArm(skin, {long: 41 + (number % 3) * 2, thick: 2.3});
    const far = Math.hypot(aimX - x, aimZ - z);
    scene.add(arm.group);
    return {...arm, x, z, toX: (aimX - x) / far, toZ: (aimZ - z) / far, hitList: [], phase: number * 2.1, late: (number % 4) * 0.22};
  });

  // 3. What happens on which beat
  const [ringEvents, sparkEvents, waterEvents, fireEvents, debrisEvents, lightEvents, ballList] = Array.from({length: 7}, () => []);
  const addSplash = (t, x, z, size) => {
    ringEvents.push({t, x, z, power: size * 0.62});
    sparkEvents.push({t, x, y: 0.4, z, colour: "#a8ecff", count: Math.round(26 * size), speed: 6 + size * 3.4, life: 0.7 + size * 0.12, size: 0.35 + size * 0.07, lift: 1.7});
    for (let number = 0; number < 1 + size; number += 1) {
      const round = random() * Math.PI * 2;
      waterEvents.push({t: t + random() * 0.05, x: x + Math.cos(round) * size * 0.5, y: 0.3 + random() * size * 0.7, z: z + Math.sin(round) * size * 0.5, size: size * (0.5 + random() * 0.45),
                        life: 0.5 + random() * 0.3, seed: random(), move: [Math.cos(round) * size, 3 + size * (1.4 + random() * 1.6), Math.sin(round) * size]});
    }
  };
  const addFire = (t, x, y, z, size, count, spread) => {
    for (let number = 0; number < count; number += 1) {
      const way = [random() - 0.5, random() - 0.3, random() - 0.5].map((value) => value * spread);
      fireEvents.push({t: t + number * 0.018, x: x + way[0], y: y + way[1], z: z + way[2], size: size * (0.55 + random() * 0.7), life: 0.75 + random() * 0.5, seed: random()});
    }
    lightEvents.push({t, x, y, z, power: size});
  };

  // The dolphins: one half of them comes down on the even beats, the other half on the odd ones
  const fishList = Array.from({length: FISH}, (_, number) => ({x: (number % 2 ? 1 : -1) * (8.5 + (number % 4) * 2.6 + random() * 2), z: -20 + number * 4.6 + random() * 2, odd: Math.floor(number / 2) % 2, high: 2.6 + random() * 2.2}));
  pulseList.forEach((pulse, number) => {
    if (isLoud(pulse.t)) return;
    for (const fish of fishList) {
      const place = number + fish.odd;
      if (place % 2 === 0) addSplash(pulse.t, fish.x, fish.z - 3.2, 0.9 + pulse.s * 0.8);       // back in the water
      else sparkEvents.push({t: pulse.t, x: fish.x, y: 0.2, z: fish.z + 3.2, colour: "#7fe8ff", count: 14, speed: 6, life: 0.5, size: 0.3, lift: 1.4});
    }
  });
  const boltList = [];
  for (const span of spanList) {
    span.stands = findBeat(span.from + RISE_S);
    span.end = findBeat(span.to);
    addSplash(span.from + 0.5, HEAD.x, HEAD.z, 6);
    addSplash(span.from + 1.1, HEAD.x - 5, HEAD.z + 8, 5);
    addSplash(span.from + 1.7, HEAD.x - 6, HEAD.z - 9, 5);
    const numberList = pulseList.map((_, number) => number).filter((number) => pulseList[number].t >= span.stands - 0.02 && pulseList[number].t < span.end - 0.1);
    numberList.forEach((number, turn) => {
      const {t, s} = pulseList[number];
      const strikers = [STRIKE_ORDER[turn % 8], ...(turn % 4 === 3 ? [STRIKE_ORDER[(turn + 4) % 8]] : [])];
      for (const index of strikers) {
        const arm = armList[index];
        arm.hitList.push(t);
        addSplash(t, arm.x + arm.toX * REACH, arm.z + arm.toZ * REACH, 3.4 + s * 1.8);
        addSplash(t + 0.03, arm.x + arm.toX * REACH * 0.7, arm.z + arm.toZ * REACH * 0.7, 2.4);
      }
      if (number % 4 === 1) {
        const [x, z] = [HEAD.x + 60 + random() * 160, (random() - 0.5) * 340];
        const group = buildLightning(new THREE.Vector3(x, 190, z), new THREE.Vector3(x + 20 - random() * 40, -4, z + 20 - random() * 40), random);
        scene.add(group);
        boltList.push({t, group});
      }
      // The broadside goes off on one beat and hits on the next
      const next = pulseList[number + 1];
      if (turn % BROADSIDE_BEATS !== 0 || !next || next.t > span.end + 0.05) return;
      CANNONS.forEach(({x, y, z}, gun) => {
        const late = gun * 0.016;
        fireEvents.push({t: t + late, x: x + 2.4, y: y + 0.1, z, size: 1.5, life: 0.34, seed: random(), move: [16, 1, 0]});
        fireEvents.push({t: t + late + 0.04, x: x + 3, y, z, size: 2.4, life: 1.5, seed: random(), cold: 1, move: [7, 1.4, 0]});
        sparkEvents.push({t: t + late, x: x + 2, y, z, colour: "#ffb14a", count: 16, speed: 15, life: 0.4, size: 0.4});
        const target = new THREE.Vector3(HEAD.x - 12.5, 9 + random() * 17, HEAD.z + (random() - 0.5) * 21);
        ballList.push({t: t + late, end: next.t, from: new THREE.Vector3(x + 1.4, y, z), target});
        if (gun % 2 === 0) addFire(next.t, target.x, target.y, target.z, 3.3 + s, 4, 3.4);
        sparkEvents.push({t: next.t, x: target.x, y: target.y, z: target.z, colour: "#ffa030", count: 40, speed: 17, life: 0.8, size: 0.6});
      });
      lightEvents.push({t, x: 11, y: 2.5, z: -1, power: 1.7});
    });

    // The ship burns in the second half of the fight
    for (let t = mix(span.stands, span.end, 0.45); t < span.end + 2.5; t += 0.09) {
      const [x, z, y] = random() < 0.5 ? [1.6, 9.4, 5.4] : [-1.2, -4.4, 3];
      fireEvents.push({t, x: x + random() - 0.5, y, z: z + random() - 0.5, size: 0.8 + random() * 0.8, life: 0.8, seed: random(), move: [1.4, 4.5, 2.4]});
    }
    // The end of the beast: it is hit from inside, bursts, and the sea closes over it
    addFire(span.end, HEAD.x - 12, 17, HEAD.z, 27, 5, 9);
    for (const [late, size, count, spread] of [[0.06, 15, 14, 38], [0.3, 12, 12, 50], [0.62, 9, 12, 58], [0.95, 7, 9, 50]]) addFire(span.end + late, HEAD.x - 8, 15, HEAD.z, size, count, spread);
    for (let number = 0; number < 16; number += 1) {
      fireEvents.push({t: span.end + 0.35 + number * 0.06, x: HEAD.x - 6 + (random() - 0.5) * 26, y: 12 + random() * 22, z: HEAD.z + (random() - 0.5) * 30, size: 11 + random() * 7, life: 3.2, seed: random(), cold: 1, move: [2, 5, 1]});
    }
    for (const [tint, count, speed] of [["#ffd27a", 1200, 52], ["#ff4a1c", 900, 34], ["#8ff4ff", 500, 66]]) sparkEvents.push({t: span.end, x: HEAD.x - 3, y: 12, z: HEAD.z, colour: tint, count, speed, life: 2.2, size: 1.3});
    debrisEvents.push({t: span.end, x: HEAD.x - 3, y: 12, z: HEAD.z, count: 420, size: 1.7, whole: true});
    for (const late of [0.05, 0.9, 1.5]) addSplash(span.end + late, HEAD.x - late * 6, HEAD.z + late * 5, 8);
  }
  ringEvents.sort((one, two) => one.t - two.t);
  const sparks = buildSparks(sparkEvents, random, {drag: 1.3, fall: 17});
  const spray = buildFireballs(waterEvents, {most: 90, heat: [[0.1, 0.19, 0.22], [0.26, 0.42, 0.46], [0.62, 0.86, 0.9]], clear: 27, mist: [0.12, 0.2, 0.23]});
  const fire = buildFireballs(fireEvents, {most: 110, clear: 4});
  const debris = buildDebris(debrisEvents, random, [0x7a1626, 0xc98474, 0x3d0f1c]);
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.3, 0.35)}), CANNONS.length * 2);
  balls.frustumCulled = false;
  scene.add(sparks, spray, fire, debris, balls);

  // 4. The dolphins' bodies
  const fishSkin = new THREE.MeshPhysicalMaterial({color: 0x27647f, roughness: 0.22, clearcoat: 1, emissive: 0x0fb4d8, emissiveIntensity: 0.35, side: THREE.DoubleSide});
  const bodyLine = [[0, -2.1], [0.1, -1.9], [0.16, -1.55], [0.36, -1.25], [0.5, -0.6], [0.52, 0], [0.42, 0.7], [0.22, 1.4], [0.1, 1.9], [0, 2]].map(([wide, long]) => new THREE.Vector2(wide, long));
  const bodyShape = new THREE.LatheGeometry(new THREE.SplineCurve(bodyLine).getPoints(30), 20).rotateX(Math.PI / 2);
  const finShape = new THREE.ConeGeometry(0.34, 0.85, 12).scale(0.18, 1, 1).rotateX(0.6).translate(0, 0.72, 0.15);
  const tailShape = new THREE.ConeGeometry(0.75, 0.75, 3).rotateX(-Math.PI / 2).scale(1, 0.12, 1).translate(0, 0, 2.15);
  const fishParts = [bodyShape, finShape, tailShape].map((shape) => {
    const mesh = new THREE.InstancedMesh(shape, fishSkin, FISH);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  });

  // 5. The camera: another view every eight beats, on the beat
  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  for (const span of spanList) startList.push(findBeat(span.from), findBeat(span.end + 3.2));
  startList.sort((one, two) => one - two);
  let calmBag = [];
  let wildBag = [];
  const shotList = startList.filter((t, number) => !spanList.some((span) => (t > span.end - 2 && t < findBeat(span.end + 3.2) - 0.01) || (t > findBeat(span.from) && t < span.from + 2.2)) && (!number || t - startList[number - 1] > 0.9 || spanList.some((span) => t === findBeat(span.from))))
    .map((t) => {
      const span = spanList.find((item) => t >= findBeat(item.from) - 0.01 && t < item.end - 0.5);
      if (!calmBag.length) calmBag = ["bow", "side", "chase", "high", "wave"].map((name) => [random(), name]).sort().map(([, name]) => name);
      if (!wildBag.length) wildBag = ["under", "behind", "face", "top", "over"];
      return {t, name: span ? (t < span.from + 0.8 ? "over" : wildBag.shift()) : calmBag.shift(), side: random() < 0.5 ? -1 : 1};
    });
  for (const span of spanList) {                                 // the last view of a fight shows the whole beast
    const last = shotList.findLast((shot) => shot.t < span.end - 1);
    if (last && last.t > span.stands) last.name = "over";
  }
  const eye = camera.position;
  const look = new THREE.Vector3();
  const VIEWS = {
    bow: (away, side) => { eye.set(side * (13 - away * 0.9), 4.4 + away * 0.3, -31 + away); look.set(0, 6.4, -2); },
    side: (away, side) => { eye.set(side * 27, 4.2, 9 - away * 3.6); look.set(0, 7.2, -1 - away * 0.8); },
    chase: (away, side) => { eye.set(side * (9 - away * 1.2), 10.5, 33 - away * 0.8); look.set(0, 6.4, -9); },
    high: (away, side) => { eye.set(side * (29 - away * 1.6), 27 + away, 25 - away * 1.5); look.set(0, 1.5, -3); },
    wave: (away, side) => { eye.set(side * (17 - away), 2, -20 + away * 3); look.set(0, 8.5, -1); },
    over: (away) => { eye.set(-19 + away * 0.6, 11 + away * 0.25, 37 - away * 0.9); look.set(20, 11, -9); },
    under: (away) => { eye.set(4 + away * 0.7, 3, -34 + away * 0.9); look.set(27, 12.5, -7); },
    behind: (away) => { eye.set(66 - away, 45, 27 - away * 2); look.set(9, 5, -5); },
    face: (away) => { eye.set(12 + away * 0.9, 8, 12 - away * 1.2); look.set(HEAD.x - 5, 14, HEAD.z); },
    top: (away) => { eye.set(-9 + away * 1.5, 55 - away * 1.2, 27); look.set(13, 0, -3); },
  };

  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.5;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const sizes = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const firePaint = new THREE.Vector3();
  const fireSpot = new THREE.Vector3(0, 6, 3);

  function drawShip(t, beat) {
    const [front, rear, left, right] = [sea.highAt(0, -11), sea.highAt(0, 11), sea.highAt(-4, 0), sea.highAt(4, 0)];
    ship.group.position.set(0, (front + rear + left + right) / 4 - 0.35, 0);
    ship.group.rotation.set(clamp((front - rear) / 22, -0.24, 0.24) * 0.85, 0.03 * Math.sin(t * 0.4), clamp((right - left) / 8, -0.4, 0.4) * 0.5 + 0.03 * Math.sin(t * 0.9), "YXZ");
    ship.show(t, beat);
  }

  function drawFish(t, {number, share}, beat) {
    fishSkin.emissiveIntensity = 0.25 + beat * 1.1;
    fishList.forEach((fish, index) => {
      const cycle = number + share + fish.odd + 1;
      const swing = Math.sin((cycle % 2) * Math.PI);              // above the water for one beat, below it for the next
      const isGone = isLoud(t) || swing < -0.55;
      const along = ((cycle % 2) - 0.5) * 6.4;
      const water = sea.highAt(fish.x, fish.z);
      euler.set(Math.cos((cycle % 2) * Math.PI) * 0.72, 0, 0);
      matrix.compose(place.set(fish.x, water * 0.6 + swing * fish.high * (swing > 0 ? 1 : 0.7), fish.z - along), quaternion.setFromEuler(euler), sizes.setScalar(1.25));
      const isAtCamera = place.distanceTo(eye) < 8;
      for (const part of fishParts) part.setMatrixAt(index, isGone || isAtCamera ? hidden : matrix);
    });
    for (const part of fishParts) part.instanceMatrix.needsUpdate = true;
  }

  function drawBeast(t, beat) {
    const span = spanList.find((item) => t >= item.from - 0.1 && t < item.end + 4);
    head.group.visible = Boolean(span);
    for (const arm of armList) arm.group.visible = Boolean(span);
    if (!span) return;
    const since = t - span.end;
    const up = smooth(span.from, span.stands, t);
    const down = since > 0 ? smooth(0.1, 3.2, since) : 0;
    headSkin.emissiveIntensity = skin.emissiveIntensity = 0.35 + beat * 1.5 + smooth(-1.2, 0, since) * (1 - down) * 4;
    head.group.visible = since < 0.3;                              // the fire hides it then, and it is gone when the fire is
    head.group.position.set(HEAD.x - beat * 1.1 + down * 4, mix(-46, 2.5, up) + Math.sin(t * 1.2) * 0.7 - down * 42, HEAD.z);
    head.group.rotation.set(Math.sin(t * 0.8) * 0.05 + down * 0.5, Math.sin(t * 0.5) * 0.12, beat * 0.08 - down * 0.7);
    head.show(t, {beat, rage: up});
    for (const arm of armList) {
      const own = smooth(span.from + arm.late, span.stands - 0.25 + arm.late * 0.4, t);
      const strike = readStrike(t, arm.hitList, 0.4);
      const flail = since > 0 ? Math.sin(since * 7 + arm.phase) * 0.7 * (1 - down) : 0;
      arm.pose({x: arm.x, y: mix(-50, -5, own) - down * 48, z: arm.z, toX: arm.toX, toZ: arm.toZ, bend: mix(-0.35 + 0.22 * Math.sin(t * 1.1 + arm.phase) - beat * 0.12, 2.72, strike) + flail,
                sway: 0.45 * (1 - strike), now: t + arm.phase, curl: mix(-1.5 + Math.sin(t * 1.6 + arm.phase) * 0.5, 0, strike)});
    }
  }

  function placeCamera(t, beat, storm) {
    const shot = shotList.findLast((item) => item.t <= t) ?? shotList[0];
    camera.up.copy(UP);
    camera.fov = 52 * (1 - 0.045 * beat * (1 + storm * 0.6));
    VIEWS[shot.name](t - shot.t, shot.side);
    eye.y = Math.max(eye.y, sea.highAt(eye.x, eye.z) + 1.5);
    let shake = storm * (0.05 + beat * 0.28);
    for (const span of spanList) if (t > span.end) shake += Math.exp(-(t - span.end) * 1.8) * 1.6;
    eye.x += Math.sin(t * 43) * shake * 0.45;
    eye.y += Math.sin(t * 57 + 1) * shake * 0.45;
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.9) * 0.018 * (1 + storm * 1.6));
  }

  return {draw(t, now) {
    const beatNow = beatAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const storm = spanList.reduce((most, span) => Math.max(most, smooth(span.from - 0.8, span.from + 1.6, t) * smooth(span.end + 4.5, span.end + 1, t)), 0);
    const bolt = boltList.reduce((most, item) => {
      const age = t - item.t;
      item.group.visible = age >= 0 && age < 0.3 && !(age > 0.09 && age < 0.14);
      return Math.max(most, age >= 0 ? Math.exp(-age * 7) : 0);
    }, 0);

    // 1. The light of fire: the strongest explosion of this moment, or else the ship's lamps
    let strongest = 0;
    fireSpot.set(0, 6, 3);
    for (const event of lightEvents) {
      const age = t - event.t;
      if (age < 0 || age > 1.6) continue;
      const power = event.power * Math.exp(-age * 4.2);
      if (power <= strongest) continue;
      strongest = power;
      fireSpot.set(event.x - 3, event.y, event.z);
    }
    firePaint.set(1, 0.44, 0.13).multiplyScalar(Math.max(strongest * 0.42, 0.3 + beat * 0.45));
    blaze.position.copy(fireSpot);
    blaze.intensity = strongest * 130;
    flash.intensity = bolt * 3.2;

    // 2. The sea first: the ship, the dolphins and the camera ask it how high it is
    sea.show(t, {way: SPEED * now.way, sea: 0.62 + now.intensity * 0.5 + storm * 0.65, storm, bolt, bands: (share) => song.bandAt(t, share), beatAge: beatNow.age, beatPower: beatNow.power,
                 danger: storm, ringEvents, fireSpot, firePaint});
    drawShip(t, beat);
    drawBeast(t, beat);
    placeCamera(t, beat, storm);
    drawFish(t, beatNow, beat);
    sea.dome.position.copy(camera.position);
    rain.show(t, storm, bolt);

    // 3. What flies
    const flying = ballList.filter((ball) => t >= ball.t && t < ball.end).slice(-balls.count);
    for (let index = 0; index < balls.count; index += 1) {
      const ball = flying[index];
      if (!ball) { balls.setMatrixAt(index, hidden); continue; }
      const share = (t - ball.t) / (ball.end - ball.t);
      place.copy(ball.from).lerp(ball.target, share);
      place.y += 4 * share * (1 - share) * 3.5;
      balls.setMatrixAt(index, matrix.makeTranslation(place.x, place.y, place.z));
    }
    balls.instanceMatrix.needsUpdate = true;
    sparks.show(t);
    spray.show(t, camera);
    fire.show(t, camera);
    debris.show(t, camera);
    moonLight.intensity = mix(2.4, 0.9, storm);
    fill.intensity = mix(0.7, 0.5, storm) + bolt * 1.2;
    stage.render(t, storm * beat * 0.35 + spanList.reduce((most, span) => Math.max(most, t >= span.end ? Math.exp(-(t - span.end) * 3) : 0), 0));
  }};
}
