// A diver in an old brass suit sinks from a storm into the deep sea and fights his way up to his next breath. His breath bursts out in bubbles on
// the beat. A ring of glowing jellyfish, and on the floor a reef of glass tubes, are the equalizers. The water changes as he sinks: storm, green
// shallows with a shoal that parts round him, a canyon of wrecks and drowned stone, the dark, the floor with black vents and giant ribs. In the
// first loudest part a colossal hunter with a lamp comes for him, or a maelstrom takes him round; in the last one the floor tears open and lava
// throws him up past everything he sank through. He breaks the surface at dawn, and on the last word his window opens and he breathes.
// Each view holds one guest at most. Everything is a formula of `t`, so any moment can be drawn without the ones before.
import * as THREE from "three";
import {buildGlow, noise, readKeys, softDot} from "../kit/abyss-common.js";
import {HEAD_HIGH, buildDiver, buildHose} from "../kit/abyss-diver.js";
import {buildMaelstrom, buildPillows, buildPuffs, buildShocks} from "../kit/abyss-events.js";
import {buildHunter} from "../kit/abyss-hunter.js";
import {buildBubbles, buildGuests, buildJellies, buildReef, buildShoal} from "../kit/abyss-life.js";
import {FLOOR, buildDawn, buildWorld} from "../kit/abyss-world.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const SHOT_BEATS = 8;
const LOUD_SHOT_BEATS = 4;
const FIGHT_SHOT_BEATS = 8;
const RING = 30;             // jellyfish in the equalizer ring
const RING_FAR = 15.5;
const DRIFTERS = 34;         // small jellyfish at their own depths in the dark
const CLUMPS = 32;           // of glass tubes on the floor
const ON_FLOOR = FLOOR + 2.45;
const AT_SURFACE = -0.85;
const UP = new THREE.Vector3(0, 1, 0);

// A line through [t, value] points that never stops at them and never overshoots
function buildCurve(pointList) {
  const slopes = pointList.map((point, place) => {
    const [before, after] = [pointList[place - 1], pointList[place + 1]];
    if (!before || !after) return 0;
    const [one, two] = [(point[1] - before[1]) / (point[0] - before[0]), (after[1] - point[1]) / (after[0] - point[0])];
    return one * two <= 0 ? 0 : 2 / (1 / one + 1 / two);
  });
  return (t) => {
    let place = pointList.findIndex((point) => point[0] > t);
    if (place === 0) return pointList[0][1];
    if (place < 0) return pointList.at(-1)[1];
    const [from, to] = [pointList[place - 1], pointList[place]];
    const long = to[0] - from[0];
    const s = (t - from[0]) / long;
    return (2 * s ** 3 - 3 * s ** 2 + 1) * from[1] + (s ** 3 - 2 * s ** 2 + s) * long * slopes[place - 1] + (-2 * s ** 3 + 3 * s ** 2) * to[1] + (s ** 3 - s ** 2) * long * slopes[place];
  };
}

const between = (t, from, to, soft = 0.8) => smooth(from - soft, from + soft, t) * (1 - smooth(to - soft, to + soft, t));

export function buildAbyss({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 46, glow: 0.62, glowRadius: 0.6, glowFrom: 0.74, tallWider: 1.42, contrast: 0.28});
  const {scene, camera, isTall} = stage;
  const height = renderer.getSize(new THREE.Vector2()).y;
  const pulseList = song.buildPulse();
  const pulseAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    return {number, age: number < 0 ? 9 : t - pulseList[number].t, power: pulseList[number]?.s ?? 0};
  };
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);

  // 1. What comes when
  let spanList = song.findExtremeSpans().filter((span) => span.to - span.from > 8);
  if (spanList.length < 2) spanList = [{from: song.seconds * 0.6, to: song.seconds * 0.72}, {from: song.seconds * 0.8, to: song.seconds * 0.97}];
  const fight = {from: findBeat(spanList[0].from), to: findBeat(spanList[0].to), kind: random() < 0.62 ? "hunter" : "maelstrom"};
  const last = spanList.at(-1);
  const rise = {from: findBeat(last.from), to: Math.min(last.to, song.seconds - 6)};
  rise.breaks = findBeat(rise.to - 4.2);                       // the moment he comes through the surface
  const breathe = Math.min(song.parts.at(-1).t, song.seconds - 2.6);
  const fightAngle = 3.9 + random() * 0.9;                     // from where the hunter comes, into the canyon's open side of the views
  const openSide = random() < 0.5 ? -1 : 1;

  // 2. Where the diver is
  const share = (seconds) => seconds / 180 * song.seconds;
  const depth = buildCurve([[0, -9], [share(15), -25], [share(30), -52], [share(44), -80], [share(54), -102], [share(64), -122], [share(75), -143], [share(89), -172], [share(99), -198],
                            [fight.from - 6, -240], [fight.from + 1, -262], [fight.from + 8, -270], [fight.to - 2, -274], [fight.to + 3.5, ON_FLOOR], [rise.from + 0.7, ON_FLOOR], [rise.from + 3.5, -246],
                            [rise.from + 9, -185], [rise.from + 16, -100], [rise.breaks - 3.5, -30], [rise.breaks, AT_SURFACE - 0.6], [rise.breaks + 1.2, AT_SURFACE]]);
  const whirlAt = (t) => (fight.kind === "maelstrom" ? smooth(fight.from - 1.5, fight.from + 2.5, t) * (1 - smooth(fight.to - 1.5, fight.to + 1.5, t)) : 0);
  const diverAt = (t, into = new THREE.Vector3()) => {
    const free = (1 - smooth(fight.to, fight.to + 3, t)) * (1 - 0.6 * between(t, fight.from, fight.to, 3));
    const y = depth(t);
    const bob = t > rise.breaks + 1.2 ? Math.sin((t - rise.breaks) * 1.7) * 0.13 : y > ON_FLOOR + 0.5 ? Math.sin(t * 1.1) * 0.22 : 0;
    const spin = whirlAt(t);
    return into.set(Math.sin(t * 0.17) * 2.6 * free + Math.cos(t * 2.3) * 3.2 * spin, y + bob, Math.cos(t * 0.13) * 2 * free + Math.sin(t * 2.3) * 3.2 * spin);
  };
  // His front, turned slowly; in the fight to the hunter
  const yawAt = (t) => {
    let yaw = Math.sin(t * 0.11) * 0.7 + Math.sin(t * 0.047 + 2) * 0.4;
    if (fight.kind === "hunter") yaw = mix(yaw, Math.atan2(Math.cos(fightAngle), Math.sin(fightAngle)), between(t, fight.from - 1, fight.to, 2));
    else yaw += smooth(fight.from, fight.to, t) * Math.PI * 8;
    // At the surface he looks at the view; for his breath he turns side on, so it stands against the low sun
    return mix(mix(yaw, -0.3, smooth(rise.breaks - 1, rise.breaks + 1, t)), -1.05, smooth(breathe - 1.6, breathe - 0.6, t));
  };

  // How he holds himself: [from, pose]; in some parts he changes on the beats
  const poseList = [[0, ["sink"]], [share(15), ["sink", "claw", "sink", "claw2"], 8], [share(30), ["claw", "claw2"], 4], [share(44), ["sink", "claw", "burst", "claw2"], 8], [share(54), ["claw", "sink", "burst"], 8],
                    [share(75), ["sink"]], [share(80), ["claw", "sink"], 8], [share(89), ["float", "sink"], 8], [share(99), ["sink", "claw2", "brace"], 8],
                    [fight.from, fight.kind === "hunter" ? ["brace", "brace", "punch", "brace"] : ["burst", "sink", "claw", "claw2"], 2],
                    [fight.to + 3, ["kneel"]], [rise.from - 0.1, ["burst"]], [rise.from + 2.4, ["shoot"]], [rise.from + 12, ["claw", "shoot", "claw2"], 4], [rise.breaks + 0.5, ["float"]]];
  const poseNameAt = (t) => {
    const [from, names, beats] = poseList.findLast((entry) => entry[0] <= t) ?? poseList[0];
    if (!beats) return names[0];
    const first = pulseList.findIndex((pulse) => pulse.t >= from);
    return names[Math.floor(Math.max(0, pulseAt(t).number - first) / beats) % names.length];
  };
  const poseAt = (t) => {
    const weights = {};
    for (let step = 0; step < 6; step += 1) {                  // the last half second, so one way of holding flows into the next
      const name = poseNameAt(t - step * 0.1);
      weights[name] = (weights[name] ?? 0) + 1;
    }
    return weights;
  };

  // 3. The stage's parts
  const world = buildWorld(random);
  const dawn = buildDawn();
  scene.add(world.group, dawn.group);
  scene.fog = new THREE.FogExp2(0x10303c, 0.015);
  const diver = buildDiver(random);
  const hose = buildHose(diver);
  scene.add(diver.group, hose.group);
  const dot = softDot();
  const behind = buildGlow(dot, 0x2a7a8a, 16, 0.3);
  scene.add(behind);

  // The sea as a mirror for brass, glass and scales: light from above, dark below, two warm and one cold lamp
  const mirror = new THREE.Scene();
  mirror.add(new THREE.Mesh(new THREE.SphereGeometry(60, 40, 20), new THREE.ShaderMaterial({side: THREE.BackSide,
    vertexShader: "varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWay; void main() {
      vec3 colour = mix(vec3(0.02, 0.05, 0.07), vec3(0.14, 0.34, 0.42), smoothstep(-0.4, 0.3, vWay.y));
      colour += vec3(1.4, 1.9, 2.1) * smoothstep(0.72, 0.98, vWay.y);
      colour += vec3(3.0, 1.4, 0.4) * smoothstep(0.965, 0.99, dot(vWay, normalize(vec3(0.8, 0.1, 0.55))));
      colour += vec3(1.6, 0.7, 0.2) * smoothstep(0.975, 0.995, dot(vWay, normalize(vec3(-0.7, -0.35, 0.6))));
      colour += vec3(0.3, 1.2, 1.6) * smoothstep(0.96, 0.99, dot(vWay, normalize(vec3(-0.4, 0.25, -0.87))));
      gl_FragColor = vec4(colour, 1.0); }`})));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirror, 0.02, 1, 100).texture;

  const fill = new THREE.HemisphereLight(0xffffff, 0x102030, 1.2);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 40});
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.04;
  const rim = new THREE.DirectionalLight(0xffffff, 3);
  const below = new THREE.DirectionalLight(0xff5a18, 0);
  const flashLight = new THREE.DirectionalLight(0xd0e0ff, 0);
  const lavaLight = new THREE.PointLight(0xff5a14, 0, 70, 1.3);
  scene.add(fill, key, key.target, rim, rim.target, below, below.target, flashLight, lavaLight);

  const jellies = buildJellies(RING + DRIFTERS, random);
  const reef = buildReef(CLUMPS, random);
  const shoal = buildShoal(850, random);
  const guests = buildGuests(random);
  const maelstrom = buildMaelstrom(random);
  scene.add(jellies.group, reef.group, shoal.group, guests.group, maelstrom.group);
  const hunter = fight.kind === "hunter" ? buildHunter(random) : null;
  if (hunter) scene.add(hunter.group);
  const driftList = Array.from({length: DRIFTERS}, (_, number) => {
    const round = random() * Math.PI * 2;
    const far = 17 + random() * 20;
    return {x: Math.cos(round) * far, z: Math.sin(round) * far, y: mix(-145, -262, number / DRIFTERS) + random() * 8, size: 0.45 + random() * 0.9, hue: random(), phase: random() * 6};
  });

  // 4. His breath and what bursts: everything that is born at a moment
  const bubbleList = [];
  const sparkList = [];
  const puffList = [];
  const pillowList = [];
  const shockList = [];
  const helmetAt = (t) => {
    const spot = diverAt(t);
    const yaw = yawAt(t);
    return spot.add(new THREE.Vector3(Math.sin(yaw) * 0.3, HEAD_HIGH + 0.15, Math.cos(yaw) * 0.3));
  };
  const addBreath = (t, count, size, spread = 0.5) => {
    const head = helmetAt(t);
    for (let number = 0; number < count; number += 1) {
      const side = random() < 0.5 ? -1 : 1;
      const yaw = yawAt(t) + side * (1.2 + random());
      bubbleList.push({t: t + random() * 0.18, x: head.x + Math.sin(yaw) * 0.5 + (random() - 0.5) * 0.2, y: head.y + random() * 0.4, z: head.z + Math.cos(yaw) * 0.5 + (random() - 0.5) * 0.2,
                       vx: Math.sin(yaw) * random() * spread * 2.4, vz: Math.cos(yaw) * random() * spread * 2.4, rise: 1.4 + random() * 1.8, size: size * (0.25 + random() ** 3 * 1.5), life: 2 + random() * 2.2, seed: random()});
    }
  };
  let lastBreath = -9;
  for (const kick of song.kicks) {
    if (kick.t > rise.breaks || kick.s < 0.3 || kick.t - lastBreath < 0.85) continue;
    lastBreath = kick.t;
    const loud = song.read(song.intensity, kick.t);
    addBreath(kick.t, Math.round(4 + loud * 16 * kick.s), 0.07 + loud * 0.07);
  }
  for (const drop of [...song.drops, rise.from, fight.from]) if (drop < rise.breaks) addBreath(drop, 70, 0.15, 1.6);

  // The floor tears open: a burst of lava, then a column of it under him all the way up
  const burstAt = (t, count, wide, speed, size) => {
    for (let number = 0; number < count; number += 1) {
      const [round, up] = [random() * 6.28, 0.25 + random() * 0.75];
      const out = Math.sqrt(1 - up * up) * speed * (0.4 + random() * 0.6);
      pillowList.push({t: t + random() * 0.6, x: Math.cos(round) * random() * wide, y: FLOOR + random(), z: Math.sin(round) * random() * wide, vx: Math.cos(round) * out, vy: up * speed * (0.5 + random()), vz: Math.sin(round) * out,
                       size: size * (0.35 + random() ** 2), life: 2.6 + random() * 3, rise: 0.6, spin: (random() - 0.5) * 2, seed: random()});
    }
  };
  const steam = (t, x, y, z, count, size, speed, tint, alpha = 0.6, life = 3) => {
    for (let number = 0; number < count; number += 1) {
      const [round, up] = [random() * 6.28, random() * 2 - 1];
      const flat = Math.sqrt(1 - up * up);
      puffList.push({t: t + random() * 0.4, x, y, z, vx: Math.cos(round) * flat * speed * random(), vy: up * speed * random() * 0.6 + speed * 0.3, vz: Math.sin(round) * flat * speed * random(),
                     size: size * (0.5 + random()), life: life * (0.6 + random() * 0.6), rise: 1.5, tint, alpha, seed: random()});
    }
  };
  const WARM = [0.62, 0.2, 0.07];
  const PALE = [0.62, 0.56, 0.6];
  const DARK = [0.05, 0.02, 0.03];
  burstAt(rise.from, 70, 9, 21, 1.9);
  burstAt(rise.from + 1.4, 36, 14, 17, 1.4);
  steam(rise.from, 0, FLOOR + 1, 0, 18, 4.5, 20, WARM, 0.4);
  steam(rise.from + 0.4, 0, FLOOR + 2, 0, 24, 7, 26, DARK, 0.75, 4);
  for (const [late, size, power] of [[0, 46, 1.5], [0.35, 30, 0.9], [0.9, 55, 0.8]]) shockList.push({t: rise.from + late, x: 0, y: FLOOR + 3, z: 0, size, life: 1.5, power, colour: 0xffa858, tilt: 0.1});
  for (let t = rise.from + 0.8; t < rise.breaks - 2.5; t += 0.16) {
    const under = diverAt(t);
    for (let number = 0; number < 2; number += 1) {
      const [round, far] = [random() * 6.28, 2.5 + random() * 8];
      pillowList.push({t, x: under.x + Math.cos(round) * far, y: under.y - 6 - random() * 9, z: under.z + Math.sin(round) * far, vx: Math.cos(round) * 2.5, vy: 8 + random() * 11, vz: Math.sin(round) * 2.5,
                       size: (0.45 + random() ** 2 * 1.6) * (under.y > -70 ? 0.6 : 1), life: 1.7 + random(), rise: 4, spin: (random() - 0.5) * 3, seed: random()});
    }
    if (Math.floor(t / 0.16) % 3 === 0) steam(t, under.x, under.y - 14, under.z, 2, 4.5, 8, under.y > -80 ? PALE : WARM, under.y > -80 ? 0.45 : 0.6, 2);
    sparkList.push({t, x: under.x, y: under.y - 9, z: under.z, colour: "#ff8a2a", count: 14, speed: 12, life: 1.4, size: 0.55});
  }
  for (const pulse of pulseList) {
    if (pulse.t < rise.from + 2 || pulse.t > rise.breaks - 2 || pulseAt(pulse.t).number % 4) continue;
    const spot = diverAt(pulse.t);
    shockList.push({t: pulse.t, x: spot.x, y: spot.y - 8, z: spot.z, size: 17, life: 0.9, power: 0.55, colour: spot.y > -110 ? 0x9feaff : 0xff9040, tilt: (random() - 0.5) * 0.5});
  }
  // He goes through the surface
  const out = diverAt(rise.breaks);
  sparkList.push({t: rise.breaks, x: out.x, y: 0.2, z: out.z, colour: "#ffd8a0", count: 700, speed: 13, life: 2.2, size: 0.6, lift: 1.6});
  for (let t = rise.breaks + 0.4; t < song.seconds; t += 0.11) {          // water runs off the helmet and the corselet
    const head = helmetAt(t);
    const much = 1 - smooth(rise.breaks + 1, rise.breaks + 5, t) * 0.75;
    for (let number = 0; number < 3; number += 1) {
      const round = random() * 6.28;
      sparkList.push({t: t + number * 0.03, x: head.x + Math.cos(round) * 0.55, y: head.y - 0.1 - random() * 0.6, z: head.z + Math.sin(round) * 0.55 - 0.2, colour: "#ffc890", count: Math.ceil(2 * much), speed: 0.35, life: 0.55, size: 0.11});
    }
  }
  // The hunter snaps at him every second bar and he hits back
  const lungeList = [];
  if (hunter) {
    const beats = pulseList.filter((pulse) => pulse.t > fight.from + 2.5 && pulse.t < fight.to - 3);
    for (let number = 3; number < beats.length; number += 8) lungeList.push(beats[number].t);
  }
  const towards = new THREE.Vector3(Math.sin(fightAngle), 0, Math.cos(fightAngle));
  for (const t of lungeList) {
    const spot = diverAt(t).addScaledVector(towards, 2.6);
    spot.y += 0.8;
    for (const [colour, count, speed] of [["#ffd080", 260, 16], ["#ff6a20", 160, 10]]) sparkList.push({t, x: spot.x, y: spot.y, z: spot.z, colour, count, speed, life: 0.9, size: 0.6});
    shockList.push({t, x: spot.x, y: spot.y, z: spot.z, size: 14, life: 0.7, power: 0.8, colour: 0xffb060, tilt: 1.3});
    addBreath(t, 40, 0.14, 2);
    steam(t + 0.1, spot.x, FLOOR + 1, spot.z, 10, 5, 9, [0.16, 0.1, 0.12], 0.6);
  }
  steam(fight.to + 3, 0, FLOOR + 0.5, 0, 14, 2.4, 6, [0.2, 0.15, 0.17], 0.55);       // silt where he lands on his knees
  for (let number = 0; number < 60; number += 1) {                              // warm breath against the low sun
    const t = breathe + 0.4 + number * 0.045 + (number > 34 ? 0.45 : 0);
    const head = helmetAt(t);
    const yaw = yawAt(t);
    puffList.push({t, x: head.x + Math.sin(yaw) * 0.55, y: head.y - 0.14, z: head.z + Math.cos(yaw) * 0.55, vx: Math.sin(yaw) * 1.7 + (random() - 0.5) * 0.4, vy: (random() - 0.25) * 0.45, vz: Math.cos(yaw) * 1.7 + (random() - 0.5) * 0.4,
                   size: 0.22 + random() * 0.24, life: 1.7, rise: 0.3, tint: [0.82, 0.58, 0.5], alpha: 0.62, clear: true, seed: random()});
  }

  const bubbles = buildBubbles(bubbleList);
  const sparks = buildSparks(sparkList, random, {drag: 1.6, fall: 3});
  const pillows = buildPillows(pillowList);
  const puffs = buildPuffs(puffList);
  const shocks = buildShocks(shockList);
  scene.add(bubbles.group, sparks, pillows.group, puffs.group, shocks.group);

  // 5. The views. Another one on the beat, never two in a row at the same distance
  const VIEW_RANGE = {below: "far", wide: "far", behindWreck: "far", glass: "near", visor: "near", hose: "mid", above: "mid", beside: "mid", low: "mid", turn: "mid"};
  const viewsFor = (t) => {
    if (t > rise.breaks + 0.3) return t > breathe - 1.4 ? ["breathe"] : ["dawn", "dawnClose", "dawnLow"];
    if (t >= rise.breaks - 0.9) return ["below"];
    if (hunter && t > fight.from - 4.6 && t < fight.from) return ["over"];          // its light comes out of the dark first
    if (between(t, fight.from, fight.to, 0.1) > 0.5 && hunter) return ["duel", "over", "jaws", "duelLow"];
    if (between(t, fight.from, fight.to, 0.1) > 0.5) return ["above", "wide", "beside", "below", "turn"];
    if (t >= rise.from && t < rise.from + 3) return ["low"];
    if (t >= rise.from) return ["below", "beside", "low", "above", "turn", "glass"];
    if (t > fight.to + 2.5) return ["glass", "low", "wide", "beside"];
    if (t < share(15)) return ["below", "glass", "beside", "hose"];
    const list = ["below", "glass", "hose", "above", "beside", "low", "wide", "turn"];
    if (t > share(89)) list.push("visor");
    if (t > share(52) && t < share(89)) list.push("behindWreck", "behindWreck", "behindWreck", "behindWreck", "behindWreck");
    return list;
  };
  const shotList = [];
  {
    const forced = [0, share(15), ...(hunter ? [fight.from - 4.2] : []), fight.from,fight.to + 2.5, rise.from - 3.6, rise.from, rise.from + 3, rise.breaks - 0.9, rise.breaks + 0.3, breathe - 1.4].map((t) => (t ? findBeat(t) : 0));
    let count = 0;
    const startList = [0];
    pulseList.forEach((pulse) => {
      count += 1;
      const every = between(pulse.t, fight.from, fight.to, 0.1) > 0.5 ? FIGHT_SHOT_BEATS : between(pulse.t, rise.from, rise.breaks, 0.1) > 0.5 ? LOUD_SHOT_BEATS : SHOT_BEATS;
      const isForced = forced.some((t) => Math.abs(t - pulse.t) < 0.05);
      const nearForced = forced.some((t) => t > pulse.t && t - pulse.t < 1.6);
      if (isForced || (count >= every && !nearForced)) { startList.push(pulse.t); count = 0; }
    });
    for (const t of startList) {
      const previous = shotList.at(-1);
      const recent = shotList.slice(-3).map((shot) => shot.name);
      const all = viewsFor(t + 0.1);
      let list = all.filter((name) => name !== previous?.name && (!VIEW_RANGE[name] || VIEW_RANGE[name] !== VIEW_RANGE[previous?.name]) && !recent.includes(name));
      if (!list.length) list = all.filter((name) => name !== previous?.name);
      if (!list.length) list = all;
      let name = list[Math.floor(random() * list.length)];
      if (shotList.length === 0) name = "below";
      shotList.push({t, name, side: random() < 0.5 ? -1 : 1, roll: random(), guest: null});
    }
    shotList.forEach((shot, number) => {
      shot.to = shotList[number + 1]?.t ?? song.seconds;
      const t = shot.t + 0.1;
      const isCalm = !between(t, fight.from - 1, fight.to + 1, 0.1) && !between(t, rise.from - 1, rise.breaks + 1, 0.1) && t < rise.breaks && !["glass", "visor", "above"].includes(shot.name);
      if (!isCalm) return;
      let pool = t < share(15) ? [] : t < share(44) ? ["turtle", "ray", "bubble", "whale"] : t < share(75) ? ["octopus", "turtle", "lantern"] : ["whale", "lantern", "octopus"];
      pool = pool.filter((guest) => guest !== shotList[number - 1]?.guest && guest !== shotList[number - 2]?.guest);
      shot.guest = pool[Math.floor(random() * pool.length)] ?? null;
    });
  }
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  // Where the hunter's head is, and how it holds its mouth
  const hunterAt = (t) => {
    const come = smooth(fight.from - 5.5, fight.from + 2.2, t);
    const go = smooth(fight.to - 2, fight.to + 3.5, t);
    let far = mix(78, 24, come) + go * 60;
    let open = 0.22 + 0.16 * Math.sin(t * 2.3) + 0.3 * between(t, fight.from + 0.8, fight.from + 2.8, 0.5);
    let shove = 0;
    for (const hit of lungeList) {
      const age = t - hit;
      if (age < -1.3 || age > 1.6) continue;
      const inward = age < 0 ? smooth(-1.3, 0, age) ** 2 : 0;
      far -= inward * 8;
      open = Math.max(open, smooth(-1.3, -0.45, age) * (1 - smooth(-0.14, 0.02, age)) * 1);
      if (age >= 0) { far += -8 * Math.exp(-age * 9) + Math.sin(Math.min(age / 1.6, 1) * Math.PI) * 6; shove = Math.sin(Math.min(age / 1.2, 1) * Math.PI) * Math.exp(-age * 1.5); }
    }
    const angle = fightAngle + Math.sin(t * 0.37) * 0.12 + go * 0.8;
    const spot = new THREE.Vector3(Math.sin(angle) * far, 0, Math.cos(angle) * far);
    spot.y = Math.max(FLOOR + 8.5, depth(t) + 1.6 + Math.sin(t * 0.9) * 1.1 + shove * 4) - go * 3;
    return {spot, open, shove, go, rage: between(t, fight.from, fight.to, 0.8)};
  };

  // 6. The camera
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const head = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const flat = (angle, far, up) => new THREE.Vector3(Math.sin(angle) * far, up, Math.cos(angle) * far);
  const placeCamera = (t, shot) => {
    const p = clamp((t - shot.t) / Math.max(shot.to - shot.t, 1));
    const yaw = yawAt(shot.t);
    const s = shot.side;
    diverAt(t, middle);
    head.copy(middle).add(spot.set(0, HEAD_HIGH + 0.1, 0));
    let fov = 46;
    const wide = isTall ? 1.04 : 1;
    const from = (angle, far, up) => eye.copy(middle).add(flat(angle, far * wide, up));
    const aim = (up, towardHead = 0) => look.copy(middle).add(spot.set(0, up, 0)).lerp(head, towardHead);
    if (shot.name === "below") {
      const floor = middle.y < FLOOR + 20;
      from(yaw + s * (0.5 + p * 0.3), floor ? 12 - p * 2 : 6.6 - p * 1.2, floor ? -1.4 : -9.5 + p * 2);
      aim(0.7);
    } else if (shot.name === "wide") {
      from(yaw + s * (0.8 - p * 0.35), 21 - p * 4, 0.5 + s * 1.5);
      aim(1);
      if (!isTall) look.add(flat(yaw + s * (0.8 - p * 0.35) + Math.PI / 2, s * 4.5, 0));
    } else if (shot.name === "glass") {
      from(yaw + s * (0.55 - p * 0.45), 4.6 - p * 1.1, HEAD_HIGH + 0.35 - p * 0.3);
      aim(0, 1);
      look.y -= 0.35;
      fov = 40;
    } else if (shot.name === "visor") {
      from(yaw + s * (1.25 - p * 0.3), 5.6 - p * 0.8, HEAD_HIGH - 1.4 + p);
      aim(0, 1);
      look.y -= 0.7;
      fov = 42;
    } else if (shot.name === "hose") {
      from(yaw + Math.PI + s * (0.55 - p * 0.3), 8.4 - p * 2.6, 4.8 - p * 1.2);
      aim(1.1);
    } else if (shot.name === "above") {
      from(yaw + s * (0.3 + p * 0.5), 6.5 - p, 10.5 - p * 2);
      aim(0.6);
    } else if (shot.name === "beside") {
      from(yaw + s * (1.5 - p * 0.35), 10.4 - p * 1.4, 1 - p * 1.6);
      aim(0.45);
    } else if (shot.name === "low") {
      const opening = smooth(rise.from + 4.5, rise.from + 2.5, t) * smooth(rise.from - 1, rise.from, t);      // the burst wants room
      from(yaw + s * (0.3 + p * 0.45), 8.4 - p * 1.4 + opening * 9, -3.2 + p + opening * 3);
      aim(0.9);
    } else if (shot.name === "turn") {
      from(yaw + s * (-0.9 + p * 2.2), 9.6 - p, 2.2);
      aim(0.7);
    } else if (shot.name === "behindWreck") {
      // The nearest wreck behind him
      const far = world.wreckList.reduce((best, place) => (Math.abs(place.y - middle.y) < Math.abs(best.y - middle.y) ? place : best));
      from(Math.atan2(middle.x - far.x, middle.z - far.z) + s * 0.24 + p * 0.16 * s, 11.5 - p * 2.5, clamp(far.y - middle.y, -9, 9) * -0.45 + 1);
      aim(0.6);
      look.lerp(far, 0.14);
    } else if (shot.name === "over") {                          // from behind his shoulder into the jaws
      const beast = hunterAt(t).spot;
      from(Math.atan2(beast.x - middle.x, beast.z - middle.z) + Math.PI + s * (0.34 - p * 0.1), 12 - p * 2, 3.4);
      look.copy(middle).lerp(beast, 0.5);
      fov = 56;
    } else if (shot.name === "duel" || shot.name === "duelLow" || shot.name === "jaws") {
      // Both are whole in the picture: the view comes from one side and steps back until every end of them fits
      const beast = hunterAt(t).spot;
      const around = Math.atan2(beast.x - middle.x, beast.z - middle.z);
      const toward = flat(around + Math.PI, 1, 0);
      const ends = [[0, -2.4, 0], [0, 3, 0]].map((end) => new THREE.Vector3(...end).add(middle));
      for (const [ahead, up] of [[13.5, 0.5], [12, -6.5], [16.5, 7.5], [0, 7], [-5, -5]]) ends.push(beast.clone().addScaledVector(toward, ahead).add(spot.set(0, up, 0)));
      // The swing is counted from the hunter's side; past a quarter turn the view is on the diver's side, so no fin stands before him
      const [swing, rise_, lens] = {duel: [1.75, 3.5, 46], duelLow: [1.95, -5, 50], jaws: [2.25, -1.5, 56]}[shot.name];
      const turn = isTall ? Math.max(swing, 2.3) + (shot.name === "jaws" ? 0.2 : 0) : swing;
      look.copy(middle).lerp(beast, 0.45);
      const way = flat(around + s * (turn + (p - 0.5) * 0.22), 1, 0);
      way.y = rise_ / 26;
      way.normalize();
      const right = new THREE.Vector3().crossVectors(UP, way).normalize();
      const up = new THREE.Vector3().crossVectors(way, right);
      const half = Math.tan(THREE.MathUtils.degToRad((isTall ? Math.min(95, lens * 1.42) : lens) / 2));
      let far = 9;
      for (const end of ends) {
        const from_ = spot.copy(end).sub(look);
        far = Math.max(far, from_.dot(way) + Math.abs(from_.dot(right)) / (half * camera.aspect * (isTall ? 0.76 : 0.82)), from_.dot(way) + Math.abs(from_.dot(up)) / (half * 0.82));
      }
      eye.copy(look).addScaledVector(way, far * (1.03 - p * 0.05));
      fov = lens;
    } else if (shot.name === "dawn") {
      eye.copy(middle).add(spot.set(-1.1 + p * 0.5, 2.9 + p * 0.3, 10 - p * 1.6));
      look.copy(middle).add(spot.set(0, 2.1, 0));
    } else if (shot.name === "dawnLow") {
      eye.copy(middle).add(spot.set(3.4 - p, 1.5, 6.8 - p));
      look.copy(middle).add(spot.set(0, 2, 0));
    } else if (shot.name === "dawnClose") {
      from(yaw - 0.9 * openSide + p * 0.3, 6 - p, 2.8);
      aim(1.7);
      fov = 40;
    } else {                                      // breathe
      eye.copy(middle).add(spot.set(-0.6 + p * 0.35, 2.45, (isTall ? 7 : 5.4) - p * 0.8));
      look.copy(middle).add(spot.set(isTall ? -0.55 : -0.85, 2, 0));
      fov = 40;
    }
    // On the way up the look goes lower and further off, so the fire under him stays in the picture
    const climbing = between(t, rise.from + 2.5, rise.breaks - 3, 1);
    if (climbing > 0 && !["glass", "visor"].includes(shot.name)) {
      eye.sub(look).multiplyScalar(1 + climbing * 0.3).add(look);
      look.y -= climbing * 1.2;
    }
    const whirl = whirlAt(t);                                       // the maelstrom is seen from higher, down into its throat
    if (whirl > 0) {
      eye.sub(look).multiplyScalar(1 + whirl * 0.25).add(look);
      eye.y += whirl * 4.5;
    }
    if (middle.y > -1.9 && shot.t > rise.breaks) eye.y = Math.max(eye.y, 0.75);
    else eye.y = Math.min(eye.y, -0.9);
    eye.y = Math.max(eye.y, FLOOR + 2.4);
    return fov;
  };

  // 7. One moment
  const colour = new THREE.Color();
  const other = new THREE.Color();
  const jellySpot = new THREE.Vector3();
  const sight = new THREE.Vector3();
  const trail = new THREE.Vector3();
  const before = new THREE.Vector3();

  function drawLife(t, beat, now, shot, zone) {
    const deep = smooth(-40, -190, middle.y);
    sight.copy(look).sub(eye).normalize();
    const reach = eye.distanceTo(middle);
    const ringShine = (t < share(4.5) ? 0.45 : 1) * (1 - smooth(rise.breaks - 1, rise.breaks, t)) * (1 - 0.55 * between(t, fight.from - 2, fight.to, 1.5));
    for (let number = 0; number < RING; number += 1) {
      const band = 1 - Math.abs(number / (RING / 2) - 1);
      const level = clamp(song.bandAt(t, 0.03 + band * 0.88));
      const round = number / RING * Math.PI * 2 + t * 0.045;
      const fighting = between(t, fight.from, fight.to, 1.5);
      const own = jellies.phaseList[number];
      const far = RING_FAR + Math.sin(own * 5) * 3.6 + (fighting * 2 + between(t, rise.from, rise.breaks, 1)) * 5;
      // In the fight they sink under the two, who have the water to themselves
      jellySpot.set(Math.sin(round) * far, Math.min(-1.5, middle.y - 6.5 - fighting * 6 + Math.sin(own * 3) * 1.9 + Math.sin(own + t * 0.6) * 0.6 + Math.pow(level, 1.25) * mix(12.5, 7, fighting)), Math.cos(round) * far);
      const ahead = spot.copy(jellySpot).sub(eye).dot(sight);
      const fade = smooth(reach - 1, reach + 5, ahead) * smooth(6, 12, ahead);
      const hue = 0.52 + deep * 0.22 + Math.abs(number / RING - 0.5) * 0.36 - smooth(-240, -275, middle.y) * 0.42 * band;
      colour.setHSL(((hue % 1) + 1) % 1, 0.95, 0.55);
      jellies.set(number, jellySpot, {size: (0.6 + level * 0.5 + beat * 0.14) * (0.8 + 0.45 * Math.abs(Math.sin(own * 7))),shine: (0.28 + level * 1.15 + beat * 0.35) * ringShine, long: Math.max(0.6, jellySpot.y - (middle.y - 9)), colour, fade: fade * (ahead > 0 ? 1 : 0)});
    }
    driftList.forEach((one, index) => {
      jellySpot.set(one.x, one.y + Math.sin(t * 0.5 + one.phase) * 1.5 + beat * 0.4, one.z);
      const seen = smooth(7, 13, jellySpot.distanceTo(eye));
      colour.setHSL((0.45 + one.hue * 0.45) % 1, 0.9, 0.55);
      jellies.set(RING + index, jellySpot, {size: one.size * (1 + beat * 0.25), shine: (0.45 + now.hat * 0.8 + beat * 0.4) * seen, long: one.size * 4, colour});
    });
    jellies.finish(t);
    jellies.uniforms.fogColour.value.copy(zone.mid);
    jellies.uniforms.fogThick.value = zone.density;

    reef.group.visible = middle.y < -185 && t < rise.from + 0.25;          // the burst blows it away
    if (reef.group.visible) {
      for (let number = 0; number < CLUMPS; number += 1) {
        const band = 1 - Math.abs(number / (CLUMPS / 2) - 1);
        const level = clamp(song.bandAt(t, 0.02 + band * 0.9));
        const round = number / CLUMPS * Math.PI * 2 + 0.1;
        const far = 10.5 + (number % 2) * 1.8;
        const [x, z] = [Math.sin(round) * far, Math.cos(round) * far];
        const near = smooth(4, 9, Math.hypot(x - eye.x, z - eye.z) + Math.max(0, eye.y - FLOOR - 6));
        colour.setHSL((0.93 + band * 0.55) % 1, 0.95, 0.56);
        reef.set(number, x, FLOOR - 0.3, z, Math.max(0.2, (0.8 + Math.pow(level, 1.3) * 6.2) * near), (0.18 + level * 0.8 + beat * 0.3) * (1 - between(t, fight.from, fight.to, 2) * 0.25), colour);
      }
      reef.finish();
      reef.uniforms.fogColour.value.copy(zone.mid);
      reef.uniforms.fogThick.value = zone.density;
    }

    const isShoal = (middle.y > -96 && t > share(13) && t < share(75)) || (t > rise.from + 12 && middle.y > -105 && t < rise.breaks);
    shoal.group.visible = isShoal && !["glass", "visor"].includes(shot.name);
    if (shoal.group.visible) {
      const coming = t < rise.from ? smooth(share(13), share(19), t) * smooth(-96, -80, middle.y) : 1;
      shoal.show(t, {middle: spot.copy(middle).setY(Math.min(middle.y + 1, -8)), inner: 6.5 + (1 - coming) * 26, wide: 9, high: 6, burst: beat + now.drop, way: openSide, scale: 0.9, eye, keep: head.copy(middle).setY(middle.y + 1)});
    }
  }

  function drawGuest(t, shot) {
    for (const [name, guest] of Object.entries(guests.guestDict)) guest.group.visible = name === shot.guest;
    if (!shot.guest) return;
    const {group, animate} = guests.guestDict[shot.guest];
    const p = (t - shot.t) / Math.max(shot.to - shot.t, 1);
    // Placed in the picture: so far away, so far to the side and up, moving across
    const forward = sight.copy(look).sub(eye).normalize();
    const right = spot.crossVectors(forward, UP).normalize();
    const up = trail.crossVectors(right, forward);
    const halfHigh = Math.tan(THREE.MathUtils.degToRad(isTall ? 31 : 23));
    const put = (far, x, y) => group.position.copy(eye).addScaledVector(forward, far).addScaledVector(right, x * far * halfHigh * camera.aspect).addScaledVector(up, y * far * halfHigh);
    const s = shot.side;
    const face = (turn, tip = 0) => { group.lookAt(before.copy(group.position).addScaledVector(right, s).addScaledVector(forward, turn).addScaledVector(up, tip)); };
    group.scale.setScalar(1);
    if (shot.guest === "whale") { put(62, -s * (0.75 - p * 0.45), 0.42); face(0.35, 0.05); }
    else if (shot.guest === "turtle") { put(21, -s * (0.85 - p * 0.55), 0.55 + p * 0.1); face(0.25, 0.2); group.scale.setScalar(1.1); }
    else if (shot.guest === "ray") {                  // its belly towards the view, so the whole shape of its wings shows
      put(24, -s * (0.65 - p * 0.65), 0.48);
      group.scale.setScalar(0.85);
      const nose = right.clone().multiplyScalar(s).addScaledVector(up, 0.75).normalize();
      const back = forward.clone().multiplyScalar(-0.9).addScaledVector(up, -0.45);
      back.addScaledVector(nose, -back.dot(nose)).normalize();
      group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(back, nose), back, nose));
    }
    else if (shot.guest === "octopus") { put(17, -s * 0.62, -0.5 + p * 0.25); group.lookAt(eye); group.rotateZ(0.4 * s + Math.sin(t) * 0.1); group.scale.setScalar(0.95); }
    else if (shot.guest === "lantern") { put(11, -s * (0.75 - p * 0.35), -0.42); face(0.35); group.scale.setScalar(0.95); }
    else { put(8, s * 0.66, -0.5 + p * 0.8); group.lookAt(eye); group.scale.setScalar(0.55); }
    group.position.y = Math.min(group.position.y, -3);
    group.position.y = Math.max(group.position.y, FLOOR + 3);
    animate(t);
  }

  return {draw(t) {
    const now = song.at(t);
    const beatNow = pulseAt(t);
    const beat = beatNow.power * Math.exp(-beatNow.age * 6);
    const shot = shotAt(t);
    const above = shot.t > rise.breaks;

    // The diver
    diverAt(t, diver.group.position);
    const fighting = between(t, fight.from, fight.to, 1);
    const shooting = between(t, rise.from + 0.6, rise.breaks, 1.2);
    const sinking = smooth(-1, -8, diver.group.position.y) * (1 - smooth(fight.to, fight.to + 3, t)) * (1 - fighting * 0.7);
    diver.group.rotation.set(-0.2 * sinking + Math.sin(t * 0.31) * 0.14 * sinking + shooting * 0.16, yawAt(t), Math.sin(t * 0.23 + 1) * 0.16 * sinking + whirlAt(t) * 0.5 * Math.sin(t * 1.9), "YXZ");
    diver.group.position.y += beat * 0.16 * (1 - smooth(fight.to, fight.to + 4, t) * smooth(rise.from + 1, rise.from, t));
    diver.pose(poseAt(t), t, beat);

    const quiet = 1 - smooth(share(14), share(17), t) + between(t, share(89), share(99), 1.5) * 0.8;
    const flicker = noise(t * 13) > 0.62 - quiet * 0.25 ? 1 : 0.25;
    const lamp = t > rise.breaks ? 0.45 : clamp(mix(0.55 + now.loud * 0.45 + beat * 0.3, (0.12 + beat * 0.3) * flicker + 0.08, clamp(quiet)) * (1 - between(t, fight.to + 3, rise.from, 1) * 0.5 * (1 - beat)));
    const grown = readKeys([[0, 0], [share(38), 0], [share(54), 0.28], [share(75), 0.65], [share(82), 0.2], [share(99), 0.14], [fight.from, 0.45], [fight.to, 0.35], [rise.from - 4, 0.08], [rise.from + 0.4, 1], [rise.breaks, 0.75], [rise.breaks + 3, 0]], t);
    const fire = clamp(grown * (0.72 + beat * 0.55) + now.drop * 0.3 + lungeList.reduce((most, hit) => Math.max(most, t >= hit - 0.1 ? Math.exp(-Math.abs(t - hit) * 4) : 0), 0));
    const heartShine = t > rise.breaks ? 0.1 : clamp(quiet) * (0.2 + beat * 1.1) + between(t, fight.to + 3, rise.from, 1) * (0.2 + beat) + fire * 0.25;
    const closeUp = ["glass", "visor", "dawnClose", "breathe"].includes(shot.name);       // near the lens the lamp is turned down
    diver.light({lamp: lamp * (closeUp ? 0.45 : 1), heartShine: heartShine * (closeUp ? 0.6 : 1), fire: fire * (closeUp ? 0.75 : 1), open: smooth(breathe - 0.1, breathe + 0.7, t), beamShare: 1 - smooth(rise.breaks - 0.6, rise.breaks, t)});

    let fov = placeCamera(t, shot);
    const punch = beat * (between(t, fight.from, fight.to, 0.5) + between(t, rise.from, rise.breaks, 0.5));
    fov *= 1 - beat * 0.028 - punch * 0.035;
    let shake = between(t, rise.from, rise.from + 3, 0.2) * 0.5 + punch * 0.18 + whirlAt(t) * 0.08;
    for (const hit of lungeList) if (t > hit) shake += Math.exp(-(t - hit) * 4) * 0.55;
    if (["glass", "visor"].includes(shot.name)) shake *= 0.3;

    // Lightning through the surface in the storm
    const bolts = [...song.snares.filter((hit) => hit.t < share(15.5) && hit.s > 0.25), {t: 0.6, s: 0.8}, {t: share(5.1), s: 1}, {t: share(10.4), s: 0.9}];
    let flash = 0;
    let boltSeed = 0;
    for (const bolt of bolts) {
      const age = t - bolt.t;
      if (age < 0 || age > 0.7) continue;
      const strength = bolt.s * Math.exp(-age * 7) * (age > 0.08 && age < 0.13 ? 0.25 : 1);
      if (strength > flash) { flash = strength; boltSeed = bolt.t; }
    }

    const tear = smooth(rise.from - 6, rise.from - 0.2, t) * (0.55 + beat * 0.45) * (1 - smooth(rise.from + 6, rise.from + 12, t)) + smooth(rise.from, rise.from + 0.3, t) * (1 - smooth(rise.from + 4, rise.from + 10, t)) * 0.45;
    camera.position.copy(eye);
    world.show(t, {eye, flash, storm: 1 - smooth(share(10), share(22), t), boltTurn: boltSeed * 7.3, boltShift: [middle.x + Math.sin(boltSeed * 5) * 14, middle.z + Math.cos(boltSeed * 3) * 14],
                   heatNow: clamp(now.bass * 1.2 + beat * 0.6), tearNow: clamp(tear), height, rayShine: t > rise.from ? 0.55 + beat * 0.3 : 0.85 + beat * 0.5,
                   glow: between(t, rise.from + 0.3, rise.from + 14, 1.5) * (0.4 + beat * 0.25)});
    const zone = world.zone;
    world.group.visible = !above;
    dawn.group.visible = above;
    if (above) dawn.show(t, eye);

    // Lights
    scene.fog.color.copy(zone.mid);
    scene.fog.density = above ? 0.0005 : zone.density;
    fill.color.copy(zone.top);
    fill.groundColor.copy(zone.bottom);
    fill.intensity = above ? 0.6 : 2.0 + flash * 2;
    scene.environmentIntensity = above ? 0.5 : mix(1.0, 0.55, smooth(-40, -200, middle.y));
    key.color.copy(zone.light);
    key.intensity = above ? 0.8 : mix(2.3, 1.2, smooth(-60, -220, middle.y)) + flash * 3;
    key.target.position.copy(middle);
    sight.copy(eye).sub(middle).setY(0).normalize();
    key.position.copy(middle).addScaledVector(sight, 5).add(spot.set(sight.z * 5, 12, -sight.x * 5));
    rim.color.copy(zone.rim);
    rim.intensity = 3.2 + beat * 2.2;
    rim.target.position.copy(middle);
    rim.position.copy(middle).addScaledVector(sight, -8).add(spot.set(-sight.z * 5, 4, sight.x * 5));
    if (above) {
      rim.color.set(0xffa050);
      rim.intensity = 2.2;
      rim.position.copy(middle).addScaledVector(dawn.sun, 20).add(spot.set(0, 3, 0));
      key.color.set(0xb8a0d0);
      fill.color.set(0x8a80c8);
      fill.groundColor.set(0x402830);
    }
    flashLight.intensity = flash * 4;
    flashLight.position.copy(middle).add(spot.set(8, 20, -6));
    flashLight.target = diver.group;
    const heatLight = smooth(-235, -270, middle.y) + between(t, rise.from, rise.breaks - 4, 1) * 0.8;
    below.intensity = above ? 0 : heatLight * (0.9 + beat * 1.2);
    below.target.position.copy(middle);
    below.position.copy(middle).add(spot.set(3, -12, 2));
    lavaLight.intensity = between(t, rise.from - 0.1, rise.breaks - 4, 0.3) * (110 + beat * 160);
    lavaLight.position.set(middle.x, Math.max(FLOOR + 2, middle.y - 14), middle.z);

    // A calm glow of water behind him, so he always stands out
    behind.visible = !above;
    sight.copy(middle).sub(eye).normalize();
    behind.position.copy(middle).addScaledVector(sight, 7).add(spot.set(0, 1, 0));
    behind.material.color.copy(zone.top).lerp(other.copy(zone.rim), smooth(-60, -200, middle.y) * 0.6);
    const inFight = between(t, fight.from, fight.to, 1);
    behind.material.color.lerp(other.set(0x7ab8ff), inFight * 0.7);
    behind.material.opacity = (0.26 + beat * 0.1) * (["glass", "visor"].includes(shot.name) ? 0.4 : 1) * mix(0.4, 1, smooth(-30, -130, middle.y)) * (1 + inFight * 0.5);
    behind.scale.setScalar(16 - inFight * 5);

    drawLife(t, beat, now, shot, zone);
    drawGuest(t, shot);
    guests.material.uniforms.fogColour.value.copy(zone.mid);
    guests.material.uniforms.fogThick.value = zone.density * 0.75;
    guests.material.uniforms.rim.value.copy(zone.rim).lerp(other.copy(zone.top), 0.5);
    guests.material.uniforms.body.value.copy(zone.bottom).multiplyScalar(0.7);

    if (hunter) {
      hunter.group.visible = !above && t > fight.from - 5.5 && t < fight.to + 3.5;
      if (hunter.group.visible) {
        const beast = hunterAt(t);
        hunter.group.position.copy(beast.spot);
        hunter.group.lookAt(before.copy(middle).setY(beast.spot.y + (middle.y - beast.spot.y) * 0.4));
        hunter.group.rotateY(beast.go * 2.2);
        hunter.group.rotateX(-beast.shove * 0.35);
        hunter.group.rotateZ(Math.sin(t * 0.8) * 0.07 + beast.shove * 0.3);
        hunter.show(t, {open: beast.open, rage: beast.rage, beat, lampShine: smooth(fight.from - 5.5, fight.from - 4, t)});
      }
    }
    maelstrom.show(t, {middle, force: whirlAt(t), eye});

    // The air hose trails against the way he moves
    diverAt(t - 0.35, before);
    trail.copy(before).sub(middle);
    trail.y = above ? -1.5 : clamp(trail.y * 1.4, -3, 3) + 0.75 * sinking - (middle.y < ON_FLOOR + 1 ? 0.9 : 0);
    const yaw = yawAt(t);
    trail.x += -Math.sin(yaw) * 1.1 + Math.cos(yaw) * 0.5;
    trail.z += -Math.cos(yaw) * 1.1 - Math.sin(yaw) * 0.5;
    diver.group.updateMatrixWorld(true);
    hose.show(t, trail, above ? -6 : FLOOR);

    bubbles.show(t, eye);
    sparks.show(t);
    pillows.show(t, beat, eye, head.copy(middle).add(spot.set(0, 0.8, 0)));
    pillows.uniforms.fogColour.value.copy(zone.mid);
    pillows.uniforms.fogThick.value = zone.density;
    puffs.show(t, eye, head);
    shocks.show(t);

    camera.position.copy(eye);
    camera.position.x += Math.sin(t * 43) * shake * 0.4;
    camera.position.y += Math.sin(t * 57 + 1) * shake * 0.4;
    camera.up.copy(UP);
    camera.lookAt(look);
    camera.rotateZ(above ? Math.sin(t * 0.9) * 0.012 : Math.sin(t * 0.37) * 0.05 + whirlAt(t) * 0.2 * Math.sin(t * 0.7));
    camera.fov = fov;
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();


    const split = between(t, rise.from, rise.from + 1.2, 0.1) * 0.8 + lungeList.reduce((most, hit) => Math.max(most, t >= hit ? Math.exp(-(t - hit) * 6) : 0), 0) + punch * 0.25;
    stage.render(t, split);
  }};
}
