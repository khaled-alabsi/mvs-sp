// A machine that plays the song: shining balls fly in arcs, and each lands on its drum or bar at the very moment of the hit.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {clamp, mix} from "../kit/song.js";
import {buildBars, buildSparks, buildStage} from "../kit/stage.js";

const FLY_S = 1.15;          // from the pipe to the drum
const LEAVE_S = 1.0;         // from the drum into the dark
const PULL = 30;
const CHIMES = 13;
const WALL_BARS = 64;
const BALLS = 60;
const FLOOR_Y = -2.7;
const STORM_BALLS = 9;       // that land together, four times a beat, in the loudest parts
const STORM_SEEN = 640;
const STORM_PAINT = [0xffd24a, 0xff4d6d, 0x43c6ff, 0x6dffa8, 0xc77bff, 0xff8a3c, 0xffffff];

export function buildMarbles({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 44, glow: 0.5, glowRadius: 0.55, glowFrom: 0.8, background: 0x07080d, tallWider: 1.75});
  const {scene, camera, isTall} = stage;
  // A tall picture is narrow: there the pipes stand closer together and higher, so both are seen all the time
  const mouth = isTall ? {x: 8.6, y: 23.5, z: -2} : {x: 19.5, y: 15.6, z: -2};
  const pipeLine = isTall ? [[15.5, -8, -13], [14.5, 13, -12], [12.8, 22.4, -8], [mouth.x, mouth.y, mouth.z]] : [[33, -8, -9], [30, 7, -8], [25, 14.5, -5], [mouth.x, mouth.y, mouth.z]];
  const bow = isTall ? 13 : 17;                 // how wide the metal bars stand
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.Fog(0x07080d, 60, 130);

  // 1. The things that sound: a big drum, two snares, and a bow of metal bars
  const targetList = [];
  const chrome = new THREE.MeshStandardMaterial({color: 0xdfe6f2, metalness: 1, roughness: 0.16});
  const addDrum = (x, y, z, radius, tall, colour, tilt) => {
    const drum = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.97, tall, 56), new THREE.MeshStandardMaterial({color: colour, metalness: 0.55, roughness: 0.24}));
    shell.position.y = -tall / 2;
    const skin = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 0.12, 56),
                                new THREE.MeshStandardMaterial({color: 0x8f877a, roughness: 0.7, emissive: colour, emissiveIntensity: 0}));
    skin.position.y = 0.04;
    drum.add(shell, skin);
    for (const high of [0, -tall]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.13, 12, 72).rotateX(Math.PI / 2), chrome);
      hoop.position.y = high;
      drum.add(hoop);
    }
    drum.position.set(x, y, z);
    drum.rotation.set(tilt, 0, 0);
    scene.add(drum);
    targetList.push({thing: drum, y, light: skin.material, radius, colour, hitList: []});
    return targetList.length - 1;
  };
  const bigDrum = addDrum(0, 1.2, 3, 4.3, 3.8, 0xc4122f, 0.16);
  const snareList = [addDrum(-9.6, 2.5, 3.4, 2.7, 1.7, 0x1b5fd6, 0.2), addDrum(9.6, 2.5, 3.4, 2.7, 1.7, 0xe08a12, 0.2)];
  const colour = new THREE.Color();
  const chimeList = Array.from({length: CHIMES}, (_, place) => {
    const share = place / (CHIMES - 1);
    const turn = mix(-1.05, 1.05, share);
    colour.setHSL(0.52 + share * 0.45, 0.9, 0.5);
    const material = new THREE.MeshStandardMaterial({color: colour, metalness: 0.85, roughness: 0.2, emissive: colour.clone(), emissiveIntensity: 0});
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9 * bow / 17, 0.34, 6.4 - share * 2.6), material);
    const y = 7.4 - Math.cos(turn) * 1.6;
    bar.position.set(Math.sin(turn) * bow, y, -5.5 + (1 - Math.cos(turn)) * 9);
    bar.rotation.set(0.24, -turn * 0.8, 0);
    scene.add(bar);
    targetList.push({thing: bar, y, light: material, radius: 0.8, colour: colour.getHex(), hitList: []});
    return targetList.length - 1;
  });

  // 2. Each hit gets a ball. The chimes play whatever stands out in the higher sounds
  const landList = [];
  const addLanding = (hit, target) => {
    targetList[target].hitList.push(hit);
    const spot = targetList[target].thing.position;
    const small = target > snareList[1];
    landList.push({t: hit.t, strong: hit.s, target, size: small ? 0.42 : target === bigDrum ? 1.0 : 0.72, colour: small ? targetList[target].colour : [0xffffff, 0xffd24a, 0xff5a7a, 0x59d0ff][landList.length % 4],
                   at: new THREE.Vector3(spot.x + (random() - 0.5) * targetList[target].radius, spot.y + 0.1, spot.z + (random() - 0.5) * targetList[target].radius * 0.7),
                   side: landList.length % 2 ? 1 : -1, leave: new THREE.Vector3((random() - 0.5) * 9, 9 + random() * 5, 7 + random() * 6)});
  };
  song.pickHits(song.kicks, 0.2, 0.25).forEach((hit) => addLanding(hit, bigDrum));
  song.pickHits(song.snares, 0.18, 0.25).forEach((hit, place) => addLanding(hit, snareList[place % 2]));
  song.pickHits(song.hats, 0.11, 0.2).forEach((hit) => {
    const bandList = song.bandsAt(hit.t + 0.03).slice(16);
    const loudest = bandList.indexOf(Math.max(...bandList));
    const last = landList.at(-1)?.target ?? 0;
    let chime = chimeList[Math.min(CHIMES - 1, Math.floor((loudest / bandList.length) * CHIMES))];
    if (chime === last) chime = chimeList[(chimeList.indexOf(chime) + 2 + Math.floor(random() * 5)) % CHIMES];
    addLanding(hit, chime);
  });
  landList.sort((one, other) => one.t - other.t);
  const ballShape = new THREE.SphereGeometry(1, 32, 20);
  const ballList = Array.from({length: BALLS}, () => {
    const ball = new THREE.Mesh(ballShape, new THREE.MeshStandardMaterial({metalness: 0.9, roughness: 0.12, emissiveIntensity: 0.22}));
    scene.add(ball);
    return ball;
  });

  // In the loudest parts the pipes throw a storm: balls land on everything four times a beat and go on bouncing over the floor
  const stormList = [];
  const addStorm = (t, from, at, size, jump = 9 + random() * 9) => {
    const leave = {x: (random() - 0.5) * 22, z: (random() - 0.25) * 17};
    const bounceList = [{after: 0, y: at.y, up: jump}];
    for (let bounce = 0; bounce < 3; bounce += 1) {              // each bounce starts where the one before meets the floor
      const {after, y, up} = bounceList.at(-1);
      const fallS = (up + Math.sqrt(up * up + 2 * PULL * (y - FLOOR_Y))) / PULL;
      bounceList.push({after: after + fallS, y: FLOOR_Y, up: (PULL * fallS - up) * 0.62});
    }
    stormList.push({t, from, at, size, leave, bounceList, fly: from.fly, end: bounceList.at(-1).after, colour: STORM_PAINT[stormList.length % STORM_PAINT.length]});
  };
  const extremeList = song.findExtremeSpans();
  for (const {from, to} of extremeList) {
    const beatList = [from, ...song.beats.filter((beat) => beat > from && beat < to)];
    beatList.forEach((beat, number) => {
      const length = (beatList[number + 1] ?? beat + 0.46) - beat;
      for (let part = 0; part < 4; part += 1) {
        for (let ball = 0; ball < STORM_BALLS; ball += 1) {
          const target = targetList[Math.floor(random() ** 1.3 * targetList.length)];
          const side = random() < 0.5 ? -1 : 1;
          const spot = target.thing.position;
          const isFloor = random() < 0.35;
          addStorm(beat + (part * length) / 4, {x: mouth.x * side, y: mouth.y, z: mouth.z, fly: 0.75 + random() * 0.7},
                   {x: isFloor ? (random() - 0.5) * 34 : spot.x + (random() - 0.5) * target.radius * 1.5, y: isFloor ? FLOOR_Y : target.y + 0.1,
                    z: isFloor ? random() * 19 - 3 : spot.z + (random() - 0.5) * target.radius}, 0.28 + random() * 0.42);
        }
      }
    });
    // It starts with all balls jumping out of the big drum
    for (let ball = 0; ball < 160; ball += 1) {
      addStorm(from, {x: 0, y: 1.4, z: 3, fly: 0}, {x: (random() - 0.5) * 5, y: 1.4, z: 3 + (random() - 0.5) * 5}, 0.3 + random() * 0.5, 16 + random() * 14);
    }
  }
  const storm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({metalness: 0.75, roughness: 0.16}), STORM_SEEN);
  storm.frustumCulled = false;
  storm.setColorAt(0, new THREE.Color(1, 1, 1));
  scene.add(storm);
  const stormPlace = new THREE.Object3D();
  const stormColour = new THREE.Color();

  // 3. The pipes the balls come from, the equalizer behind, the floor
  for (const side of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3(pipeLine.map(([x, y, z]) => new THREE.Vector3(x * side, y, z)));
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(line, 60, 1.5, 28), new THREE.MeshStandardMaterial({color: 0xc98b3a, metalness: 1, roughness: 0.22, side: THREE.DoubleSide}));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.24, 14, 48), chrome);
    rim.position.set(mouth.x * side, mouth.y, mouth.z);
    const ahead = line.getTangentAt(1);          // the rim closes the pipe's end, whichever way the pipe points
    if (isTall) rim.lookAt(rim.position.x + ahead.x, rim.position.y + ahead.y, rim.position.z + ahead.z);
    else rim.lookAt(0, 15, 6);
    scene.add(pipe, rim);
  }
  const wall = buildBars(WALL_BARS, {lowColour: 0x2a1fd6, midColour: 0xc22bff, highColour: 0xff7a3d, step: 0.8, fullHeight: 24});
  scene.add(wall);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(90, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x0b0d15, metalness: 0.75, roughness: 0.33}));
  floor.position.y = -2.7;
  floor.receiveShadow = true;
  scene.add(floor);
  renderer.shadowMap.enabled = true;
  const lamp = new THREE.SpotLight(0xfff1dc, 1500, 90, 0.75, 0.6, 2);
  lamp.position.set(5, 34, 20);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  const cold = new THREE.PointLight(0x4f7bff, 500, 80);
  cold.position.set(-24, 12, 12);
  const warm = new THREE.PointLight(0xff4f8a, 500, 80);
  warm.position.set(24, 12, 12);
  scene.add(lamp, lamp.target, cold, warm);
  scene.traverse((thing) => { if (thing.isMesh && thing !== floor && thing !== wall) { thing.castShadow = true; thing.receiveShadow = true; } });
  const sparks = buildSparks(landList.map((land) => ({t: land.t, x: land.at.x, y: land.at.y + 0.3, z: land.at.z, colour: targetList[land.target].colour,
                                                      count: land.target > snareList[1] ? 16 : Math.round(30 + land.strong * 60), speed: 15, life: 0.75, size: 0.62})), random, {drag: 1.8, fall: 24});
  const rain = buildSparks(song.drops.flatMap((drop) => Array.from({length: 14}, (_, number) => ({t: drop + number * 0.1, x: (random() - 0.5) * 40, y: 23, z: -8 + random() * 12,
                                                                                                   colour: [0xffd24a, 0xff5a7a, 0x59d0ff][number % 3], count: 180, speed: 20, life: 2.2, size: 1}))), random, {drag: 1.5, fall: 14});
  scene.add(sparks, rain);

  return {draw(t, now) {
    // 1. What was hit gives way, swings back and shines
    for (const {thing, y, light, hitList} of targetList) {
      const last = hitList.findLast((hit) => hit.t <= t);
      const age = last ? t - last.t : 9;
      const force = last ? 0.35 + last.s * 0.65 : 0;
      thing.position.y = y - Math.exp(-age * 9) * Math.cos(age * 34) * 0.55 * force;
      light.emissiveIntensity = Math.exp(-age * 5.5) * 1.1 * force;
    }

    // 2. The balls
    const flyList = landList.filter((land) => t > land.t - FLY_S && t < land.t + LEAVE_S).slice(0, BALLS);
    ballList.forEach((ball, place) => {
      const land = flyList[place];
      ball.visible = Boolean(land);
      if (!land) return;
      const age = t - land.t;
      if (age <= 0) {
        const share = 1 + age / FLY_S;
        const start = {x: mouth.x * land.side, y: mouth.y, z: mouth.z};
        const throwUp = (land.at.y - start.y + 0.5 * PULL * FLY_S * FLY_S) / FLY_S;
        const flown = share * FLY_S;
        ball.position.set(mix(start.x, land.at.x, share), start.y + throwUp * flown - 0.5 * PULL * flown * flown + land.size, mix(start.z, land.at.z, share));
      } else {
        ball.position.set(land.at.x + land.leave.x * age, land.at.y + land.size + land.leave.y * age - 0.5 * PULL * age * age, land.at.z + land.leave.z * age);
      }
      const flat = Math.max(0, 1 - Math.abs(age) * 22) * 0.35;
      const small = age > LEAVE_S - 0.25 ? clamp((LEAVE_S - age) / 0.25) : 1;
      ball.scale.set(land.size * (1 + flat * 0.6) * small, land.size * (1 - flat) * small, land.size * (1 + flat * 0.6) * small);
      ball.material.color.set(land.colour);
      ball.material.emissive.set(land.colour);
    });

    const stormNowList = stormList.filter((ball) => t > ball.t - ball.fly && t < ball.t + ball.end).slice(-STORM_SEEN);
    for (let index = 0; index < STORM_SEEN; index += 1) {
      const ball = stormNowList[index];
      stormPlace.scale.setScalar(ball ? ball.size : 0.0001);
      if (ball) {
        const age = t - ball.t;
        if (age < 0) {
          const share = 1 + age / ball.fly;
          const flown = share * ball.fly;
          const throwUp = (ball.at.y - ball.from.y + 0.5 * PULL * ball.fly * ball.fly) / ball.fly;
          stormPlace.position.set(mix(ball.from.x, ball.at.x, share), ball.from.y + throwUp * flown - 0.5 * PULL * flown * flown + ball.size, mix(ball.from.z, ball.at.z, share));
        } else {
          const {after, y, up} = ball.bounceList.findLast((bounce) => bounce.after <= age);
          const since = age - after;
          stormPlace.position.set(ball.at.x + ball.leave.x * age, y + up * since - 0.5 * PULL * since * since + ball.size, ball.at.z + ball.leave.z * age);
          stormPlace.scale.multiplyScalar(clamp((ball.end - age) / 0.2));
        }
        storm.setColorAt(index, stormColour.set(ball.colour));
      }
      stormPlace.updateMatrix();
      storm.setMatrixAt(index, stormPlace.matrix);
    }
    storm.instanceMatrix.needsUpdate = true;
    storm.instanceColor.needsUpdate = true;

    // 3. The equalizer stands in a bow behind
    for (let bar = 0; bar < WALL_BARS; bar += 1) {
      const share = bar / (WALL_BARS - 1);
      const turn = mix(-1.0, 1.0, share);
      wall.set(bar, Math.sin(turn) * 48, -2.7, 17 - Math.cos(turn) * 48, 1.05, 0.6 + song.bandAt(t, Math.abs(share * 2 - 1) * 0.95) ** 1.3 * (isTall ? 38 : 25), 1.05, {turnY: -turn, shine: 0.5 + now.kick * 0.18});
    }
    wall.finish();
    sparks.show(t);
    rain.show(t);

    // 4. The camera walks round the machine, close to the drums and back
    const round = Math.sin(t * 0.21) * (isTall ? 0.3 : 0.62);
    const near = (isTall ? 32 + Math.sin(t * 0.29 + 1) * 3 : 29 + Math.sin(t * 0.29 + 1) * 6) + now.drop * 5;
    const shake = now.drop * 0.35 + (stormNowList.length ? now.kick * 0.12 : 0);
    camera.position.set(Math.sin(round) * near + Math.sin(t * 61) * shake, 11.5 + Math.sin(t * 0.17) * 4.5 + Math.cos(t * 53) * shake, 4 + Math.cos(round) * near);
    camera.lookAt(Math.sin(t * 0.21) * (isTall ? 0.6 : 2), (isTall ? 8 : 5.6) + now.drop * 2, 0);
    stage.render(t, now.drop * 0.5);
  }};
}
