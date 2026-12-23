// Two colossal stags of steel thorns, red roses in the antlers of one and white in the other's, love and fight each other in a snowy valley
// over a glass heart that beats with the song. A hedge of roses round the lake shows the sound, thorn vines race over the ice on the strong
// beats, and petals come off with every blow. In the loud parts come three extreme events, in an order `random` picks: the clash (the stags
// charge and lock antlers), the briar (a forest of thorns shoots up and carries the lens through it) and the heartfire (the heart bursts and
// both stags burn). The stags are towers: pines stand no higher than their knees, mist drifts at their chests, birds are dots round the
// antlers and snow slides off the mountains when they stamp. Each calm view has one small guest. PJ ABSI is cut into an old stone at the shore.
import * as THREE from "three";
import {buildBirds, buildBriar, buildFlames, buildHalo, buildMist, buildShock, buildSlabs, buildSteam} from "../kit/thorns-events.js";
import {RED, WHITE, buildHedge, buildPetalMaterial, buildPetals, buildRacers, buildRoseShape} from "../kit/thorns-flora.js";
import {buildGuests} from "../kit/thorns-guests.js";
import {buildHeart} from "../kit/thorns-heart.js";
import {BROW, CROWN, EYE, LEG_LATE, NOSE, buildStag, buildSurge} from "../kit/thorns-stag.js";
import {MOODS, buildSky, buildWorld, groundAt} from "../kit/thorns-world.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const HIT = 10.4;            // from the middle to each stag when their antlers strike
const APART = 14.2;          // between two blows
const CLOSE = 9.2;           // forehead to forehead
const SHOT_BEATS = 8;
const EVENT_S = {clash: 11, briar: 13, heartfire: 11};
const EVENT_MOOD = {clash: "fire", briar: "green", heartfire: "red"};
const MOOD_FROM = [[0, "night"], [13, "red"], [30, "green"], [52, "fire"], [68, "blizzard"], [84, "night"], [96, "blizzard"], [107, "green"], [116.2, "fire"],
                   [131, "blizzard"], [147, "green"], [160, "night"], [167, "dawn"]];
const CLOSE_PARTS = [[29, 41.5], [111.9, 116.3], [164.8, 171]];        // "Closer / Hold me", and the quiet gaps
const HEART_AT = new THREE.Vector3(0, 3.9, 0);
const HEART_BOX = [[3.9, 0.2, 0], [-3.9, 0.2, 0], [0, 0.2, 3.9], [0, 0.2, -3.9], [0, 8.4, 0]].map((spot) => new THREE.Vector3(...spot));       // the cage, so no view cuts it off
const STEP_ORDER = [0, 2, 3, 1];      // which hoof is lifted after which

export function buildThorns({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 40, glow: 0.5, glowRadius: 0.55, glowFrom: 0.82, tallWider: 1, contrast: 0.3});
  const {scene, camera, isTall, bloom} = stage;
  const size = renderer.getSize(new THREE.Vector2());
  const aspect = size.x / size.y;
  const pulseList = song.buildPulse();
  const findPulse = (t) => Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
  const nearestPulse = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const beatAt = (t) => {
    const number = findPulse(t);
    const age = t - pulseList[number].t;
    return {number, age: age < 0 ? 9 : age, power: age < 0 ? 0 : pulseList[number].s};
  };

  // 0. The extreme events: at three places of the loud time, in an order of chance
  const spanList = song.findExtremeSpans();
  const loudSeconds = spanList.reduce((sum, span) => sum + span.to - span.from, 0);
  const findLoud = (share) => {
    let left = share * loudSeconds;
    for (const span of spanList) {
      if (left < span.to - span.from) return {t: span.from + left, to: span.to};
      left -= span.to - span.from;
    }
    return {t: song.seconds - 30, to: song.seconds - 5};
  };
  const nameList = ["clash", "briar", "heartfire"].map((name) => [random(), name]).sort().map(([, name]) => name);
  const chance = buildRandom(Math.floor(random() * 1e6) + 1);      // the views have their own run of chance, so a changed shape moves no view
  const eventList = [0.29, 0.585, 0.83].map((share, number) => {
    const name = nameList[number];
    const spot = findLoud(share);
    const from = nearestPulse(Math.max(0, Math.min(spot.t, spot.to - EVENT_S[name])));
    const event = {name, from, to: nearestPulse(from + EVENT_S[name])};
    event.hit = nearestPulse(from + (name === "clash" ? 4.8 : name === "heartfire" ? 3 : 8));
    return event;
  });
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);
  const isClose = (t) => !eventAt(t) && CLOSE_PARTS.some(([from, to]) => t >= from && t < to);

  // 1. The blows: on every fourth beat of the fight, the eighth harder
  const strikeList = [];
  pulseList.forEach(({t, s}, number) => {
    if (number % 4 || t < 11.5 || t > song.seconds - 6 || isClose(t) || eventList.some((event) => t > event.from - 1.2 && t < event.to + 1.2)) return;
    strikeList.push({t, s, hard: number % 8 === 0});
  });

  // 2. The world
  const world = buildWorld(random);
  scene.add(world.group);
  scene.fog = new THREE.FogExp2(0x0e1a2e, 0.004);
  const environmentDict = {};
  const pmrem = new THREE.PMREMGenerator(renderer);
  for (const [name, mood] of Object.entries(MOODS)) {
    const room = new THREE.Scene();
    const sky = buildSky();
    sky.uniforms.uTop.value.set(mood.top).multiplyScalar(2);
    sky.uniforms.uLow.value.set(mood.low).multiplyScalar(1.6);
    sky.uniforms.uGlow.value.set(mood.glow);
    for (const [key, value] of [["uAurora", mood.aurora], ["uFire", mood.fire], ["uStorm", mood.storm]]) sky.uniforms[key].value = value;
    room.add(sky.dome);
    // soft lamps, so steel has something to mirror
    for (const [colour, strength, x, y, z, wide] of [[mood.key, 2.2, 3, 8, 6, 8], [mood.rim, 2.2, -8, 4, -5, 9], [mood.glow, 1.2, 9, 2, -3, 9]]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(wide, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(strength)}));
      lamp.position.set(x, y, z).multiplyScalar(4);
      room.add(lamp);
    }
    environmentDict[name] = pmrem.fromScene(room, 0.02, 1, 900).texture;
  }
  const hemisphere = new THREE.HemisphereLight(0x56627a, 0x101216, 1.3);
  const key = new THREE.DirectionalLight(0xd0dcf0, 2.4);       // low, so the shadows lie long over the snow
  key.position.set(52, 24, 26);
  key.target.position.set(0, 6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -46, right: 46, top: 36, bottom: -30, near: 10, far: 160});
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.1;
  const rim = new THREE.DirectionalLight(0x5a86d8, 3);       // the colour of a mood comes from this one side
  rim.target.position.set(0, 6, 0);
  const heartLight = new THREE.PointLight(0xff1a30, 0, 26, 1.6);
  heartLight.position.set(0, 4.2, 0);
  const flashLight = new THREE.PointLight(0xffa050, 0, 120, 1.3);
  scene.add(hemisphere, key, key.target, rim, rim.target, heartLight, flashLight);

  // 3. The stags and the heart
  const roseShape = buildRoseShape(28, 6, 6);
  const roseGlow = [{value: 0.2}, {value: 0.1}];
  const roseMaterial = [RED, WHITE].map((colour, number) => buildPetalMaterial(colour.clone(), roseGlow[number]));
  const surgeList = [buildSurge(0xff1c30), buildSurge(0xff3448)];
  const stagList = [0, 1].map((number) => {
    const stag = buildStag(random, {muscle: number ? 0x171a24 : 0x140e14, steel: number ? 0xb4c2da : 0x8e96b0, tip: number ? 0xf4faff : 0xecdce4, surge: surgeList[number],
      iris: number ? "#5cc8ff" : "#ff8a20",
      buildRose: (wide) => {
        const rose = new THREE.Mesh(roseShape, roseMaterial[number]);
        rose.scale.setScalar(wide);
        rose.userData.size = wide;
        return rose;
      }});
    scene.add(stag.group);
    return stag;
  });
  const heart = buildHeart(random);
  heart.group.position.copy(HEART_AT);
  scene.add(heart.group);

  // 4. Roses, vines, petals, sparks
  const hedge = buildHedge(random);
  const strongList = pulseList.filter((pulse, number) => number % 4 === 0 && pulse.t > 4 && pulse.s > 0.45);
  const racers = buildRacers(random, strongList);
  const burstList = strikeList.map(({t, hard}) => ({t, x: 0, y: 13, z: 0, count: hard ? 50 : 22, speed: hard ? 15 : 10, red: 0.7, size: 0.45}));
  for (const event of eventList) {
    if (event.name === "clash") burstList.push({t: event.hit, x: 0, y: 13, z: 0, count: 260, speed: 36, red: 0.7, size: 0.45});
    if (event.name === "heartfire") burstList.push({t: event.hit, x: 0, y: 5, z: 0, count: 300, speed: 24, red: 0.8, size: 0.5});
    if (event.name === "briar") burstList.push({t: event.from + 0.2, x: 0, y: 2, z: 14, count: 260, speed: 24, red: 0.6, size: 0.55}, {t: event.hit, x: 0, y: 12, z: 0, count: 260, speed: 26, red: 0.6, size: 0.55});
  }
  burstList.sort((one, two) => one.t - two.t);
  const petals = buildPetals(random, burstList);
  const sparkList = strikeList.map(({t, hard}) => ({t, x: 0, y: 13.4, z: 0, colour: "#ffd9a8", count: hard ? 110 : 50, speed: hard ? 26 : 17, life: 0.7, size: hard ? 0.45 : 0.32}));
  for (const event of eventList) {
    for (const [colour, count, speed] of [["#ffe2b0", 240, 44], ["#ff4a20", 200, 30]]) {
      if (event.name === "heartfire") sparkList.push({t: event.hit, x: 0, y: 5, z: 0, colour, count, speed, life: 1.8, size: 0.45});
    }
  }
  const sparks = buildSparks(sparkList, random, {drag: 1.6, fall: 10});
  scene.add(hedge.group, racers.group, petals.group, sparks);

  // 5. Fire, steam, shock, ice, briar, guests
  const flames = buildFlames(700);
  const steam = buildSteam(160);
  steam.uniforms.uTint.value.setRGB(0.2, 0.25, 0.34);
  const shock = buildShock();
  const slabs = buildSlabs(random);
  const briar = buildBriar(random);
  const guests = buildGuests();
  const snowDust = buildSteam(420);                  // snow that the hooves and the sliding slopes throw up
  snowDust.uniforms.uTint.value.setRGB(0.2, 0.23, 0.3);
  const mist = buildMist(80);
  const birds = buildBirds(random);
  const halo = buildHalo();
  scene.add(flames.mesh, steam.mesh, snowDust.mesh, mist.mesh, birds.mesh, halo.mesh, shock.group, slabs.mesh, briar.group, guests.group);
  const seedList = Array.from({length: 1000}, () => [random(), random(), random()]);

  // 6. The views: a new one on every eighth beat; far, middle and near take turns, and calm views bring one guest each
  const FAR = ["wide", "moon", "low"], MID = ["profile", "low", "over"], NEAR = ["antlers", "heart", "eye", "vine", "heart"];
  const startList = pulseList.filter((pulse, number) => number % SHOT_BEATS === 0).map((pulse) => pulse.t);
  const cutList = [0, ...startList.filter((t) => t > 1.5 && !eventList.some((event) => t > event.from - 1.6 && t < event.to + 1.2))];
  for (const event of eventList) cutList.push(event.from, event.to);
  for (const [from] of CLOSE_PARTS) cutList.push(nearestPulse(from));
  cutList.sort((one, two) => one - two);
  const bags = [[], [], []];
  const draw = (tier, list) => {
    if (!bags[tier].length) bags[tier] = list.map((name) => [chance(), name]).sort().map(([, name]) => name);
    return bags[tier].shift();
  };
  let guestBag = [];
  const nextGuest = () => {
    if (!guestBag.length) guestBag = ["fox", "deer", "stone"].map((name) => [chance(), name]).sort().map(([, name]) => name);
    return guestBag.shift();
  };
  let tier = 0;
  let calmCount = 0;
  const shotList = cutList.filter((t, number) => !number || t - cutList[number - 1] > 0.8).map((t, number) => {
    const event = eventList.find((item) => Math.abs(t - item.from) < 0.01);
    const shot = {t, side: chance() < 0.5 ? -1 : 1, who: chance() < 0.5 ? 0 : 1, turn: chance()};
    if (event) return {...shot, name: event.name, event};
    const loud = song.read(song.intensity, t + 1.5);
    calmCount += 1;
    // a guest comes where the song breathes, and now and then in between: a small one inside a far or middle view, or the stone
    let guest = null;
    if (number > 2 && (loud < 0.45 || calmCount >= 4)) {
      calmCount = 0;
      guest = nextGuest();
      if (guest === "stone") return {...shot, name: guest};
      tier = chance() < 0.5 ? 0 : 1;
      return {...shot, guest, name: draw(tier, tier ? MID : FAR)};
    }
    tier = number === 0 ? 0 : (tier + 1 + (chance() < 0.25 ? 1 : 0)) % 3;
    if (number === 0) return {...shot, name: "moon"};
    const list = [FAR, MID, NEAR][tier];
    let name = draw(tier, list);
    if (isClose(t + 0.5)) name = tier === 2 ? "antlers" : tier === 1 ? "over" : name;
    if (name === "eye" && isClose(t + 3)) name = "antlers";       // forehead to forehead the other one's antlers would stand before the eye
    return {...shot, name};
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];
  // 7. What the stags do at a moment: how far from the middle, how the pair is turned, and each one's pose
  const readFeet = (t, beat, many, restless) => Array.from({length: 4}, (_, leg) => {
    // a slow heavy step: over two beats one hoof rises and stamps down on the second
    const step = Math.floor(beat.number / 2);
    const from = pulseList[step * 2].t;
    const next = pulseList[step * 2 + 2]?.t ?? from + 0.9;
    const share = clamp((t - from) / Math.max(0.4, next - from));
    const lifts = (step + STEP_ORDER[leg] + many) % 4 === 0;
    const up = lifts ? Math.sin(Math.PI * share ** 1.5) * restless : 0;
    return {x: up * 0.6, y: up * (leg < 2 ? 2 : 1), fold: up * (leg < 2 ? 0.8 : 0.4)};
  });

  function readDance(t) {
    const beat = beatAt(t);
    const nod = beat.power * Math.exp(-beat.age * 7);
    const turn = 0.42 * Math.sin(t * 0.085) + 0.12 * Math.sin(t * 0.23);
    const next = strikeList.find((strike) => strike.t > t);
    const last = strikeList.findLast((strike) => strike.t <= t);
    const till = next ? next.t - t : 9;
    const since = last ? t - last.t : 9;
    // fight: recoil after a blow, pace, then lunge so that the antlers meet on the beat
    const fighting = smooth(3.2, 1.8, till) + smooth(2.6, 1.4, since) > 0 ? 1 : 0;
    const lunge = smooth(0.55, 0, till);
    const clash = Math.max(lunge, Math.exp(-since * 3.4));
    const recoil = smooth(0, 0.45, since);
    let far = mix(APART, HIT, clash);
    let neck = mix(-0.2, -0.86, clash) - nod * 0.07;
    let head = mix(-0.08, -0.42, clash) + nod * 0.06 + Math.exp(-since * 2.5) * Math.sin(since * 16) * 0.12 * recoil;
    let restless = 1 - clash;
    let pitch = -0.04 * clash;
    let lift = -0.35 * clash - nod * 0.18;
    let yaw = 0.1 * Math.sin(t * 0.7) * (1 - clash);
    if (!fighting) { far = APART; neck = -0.3; head = -0.15; }
    // the opening: they come from far off
    const coming = smooth(11.5, 0.5, t);
    far = mix(far, 17.5, coming);
    neck = mix(neck, -0.05 - nod * 0.12, coming);
    // close: forehead to forehead, then apart and up on their hind legs
    for (const [from, to] of CLOSE_PARTS) {
      const near = smooth(from - 0.2, from + 1.8, t) * smooth(to + 0.6, to - 0.5, t);
      const breaking = from < 50 ? smooth(to - 2.4, to - 1.6, t) * smooth(to + 0.6, to - 0.4, t) : 0;
      if (near <= 0) continue;
      far = mix(far, CLOSE + 0.2 * Math.sin(t * 1.3), near) + breaking * 6;
      neck = mix(neck, -0.62 + 0.05 * Math.sin(t * 1.1), near) + breaking * 0.8;
      head = mix(head, -0.62, near) + breaking * 0.55;
      yaw = mix(yaw, 0.16 + 0.07 * Math.sin(t * 0.9), near);
      restless *= 1 - near * 0.85;
      pitch += breaking * 0.42;
      lift += breaking * 0.9;
    }
    const stags = [0, 1].map((number) => {
      const feet = readFeet(t, beat, number * 2, restless);
      const rear = clamp(pitch / 0.42);
      if (rear > 0.02) for (const leg of [0, 1]) feet[leg] = {x: rear * (1.2 + Math.sin(t * 9 + leg * 2) * 0.5), y: rear * (3.4 + Math.sin(t * 9 + leg * 2) * 0.7), fold: rear};
      return {far, pose: {feet, lift, pitch, neck, nod: head, yaw, arch: 0.03 * clash, tail: nod * 0.5, breath: Math.sin(t * 2.2 + number)}};
    });

    return {turn, stags};
  }

  // The charge: back off, stamp, gallop, leap, lock and push
  function readClash(event, t, dance) {
    const run = t - (event.hit - 1.7);
    const since = t - event.hit;
    const beat = beatAt(t);
    const nod = beat.power * Math.exp(-beat.age * 7);
    const back = smooth(event.from, event.from + 2.2, t);
    const charge = clamp(run / 1.7);
    const stags = [0, 1].map((number) => {
      const start = isTall ? 29 : 19;       // a wide picture keeps them near enough to fill it
      let far = mix(dance.stags[number].far, start, back);
      let pose = {feet: readFeet(t, beat, number * 2, 1.4 * back), lift: -0.3 - nod * 0.2, pitch: -0.03, neck: -0.45 * back - nod * 0.1, nod: -0.3 * back, yaw: 0};
      if (run > 0 && since < 0) {
        far = mix(start, HIT, charge ** 1.7);
        const stride = run * 7.5;
        const leap = smooth(1.15, 1.7, run);
        pose = {lift: Math.abs(Math.sin(stride)) * 0.8 * (1 - leap) + Math.sin(leap * Math.PI * 0.62) * 2.6, pitch: Math.sin(stride) * 0.1 * (1 - leap) + Math.sin(leap * Math.PI) * 0.22,
                neck: -0.9, nod: -0.45, arch: Math.sin(stride) * 0.06, tail: 0.6,
                feet: LEG_LATE.map((late, leg) => {
                  const phase = stride + late * Math.PI * 2 * 0.5 + (leg < 2 ? 0 : Math.PI);
                  return {x: mix(Math.cos(phase) * 2.2, leg < 2 ? 2 : -2.4, leap), y: mix(Math.max(0, Math.sin(phase)) * 2.2, leg < 2 ? 3 : 2, leap), fold: mix(Math.max(0, Math.sin(phase)), leg < 2 ? 0.9 : 0.25, leap)};
                })};
      } else if (since >= 0) {
        const settle = smooth(0, 0.35, since);
        const part = smooth(event.to - 2.4, event.to - 0.6, t);
        // locked at the antlers, their two faces apart, so both heads read
        far = mix(HIT + 0.55, APART, part) + Math.sin(since * 2.3) * 0.4 * (1 - part) * (number ? -1 : 1);
        pose = {lift: mix(2, -0.7 - nod * 0.3, settle) * (1 - part), pitch: -0.1 * (1 - part), neck: mix(-0.92, -0.25, part), nod: mix(-0.45, -0.1, part) + Math.sin(since * 21) * 0.1 * Math.exp(-since),
                yaw: Math.sin(since * 3.1) * 0.12 * (1 - part),
                feet: LEG_LATE.map((_, leg) => ({x: (leg < 2 ? 0.9 : -1.3) * (1 - part), y: leg < 2 ? mix(2.4, 0, settle) : mix(1.6, 0, settle), fold: (1 - settle) * 0.6}))};
      }
      return {far, pose};
    });

    return {turn: dance.turn * (1 - back), stags};
  }

  // While the heart burns they stand up over it
  function readFire(event, t, dance) {
    const since = t - event.hit;
    const fire = smooth(-0.1, 0.5, since) * smooth(event.to - 0.3, event.to - 2.5, t);
    const before = smooth(event.from, event.from + 1.4, t) * (since < 0 ? 1 : 0);
    const beat = beatAt(t);
    const nod = beat.power * Math.exp(-beat.age * 7);
    const stags = [0, 1].map((number) => {
      const paw = (leg) => Math.sin(t * 7 + leg * 2.4 + number);
      const rear = fire * smooth(0, 0.7, since) * (0.75 + 0.25 * Math.sin(since * 2.2));
      const feet = readFeet(t, beat, number * 2, 0.8);
      for (const leg of [0, 1]) if (rear > 0.05) feet[leg] = {x: rear * (1.4 + paw(leg) * 0.6), y: rear * (4 + paw(leg) * 0.9), fold: rear};
      const pose = dance.stags[number].pose;
      return {far: mix(mix(dance.stags[number].far, 10, before), 12.6, fire),
              pose: {...pose, feet, pitch: rear * 0.38, lift: rear * 0.8 - nod * 0.2, neck: mix(mix(pose.neck, -0.75, before), 0.15 + nod * 0.14, fire), nod: mix(mix(pose.nod, -0.4, before), 0.35 - nod * 0.2, fire), yaw: 0.08 * before}};
    });

    return {turn: dance.turn, stags};
  }

  function readStags(t) {
    const dance = readDance(t);
    const event = eventAt(t);
    if (event?.name === "clash") return readClash(event, t, dance);
    if (event?.name === "heartfire") return readFire(event, t, dance);
    return dance;
  }

  const axis = new THREE.Vector3();
  function placeStags(t) {
    const {turn, stags} = readStags(t);
    axis.set(Math.cos(turn), 0, -Math.sin(turn));
    stags.forEach(({far, pose}, number) => {
      const stag = stagList[number];
      const way = number ? 1 : -1;
      // in a tall picture they stand closer, so both are larger in it; where the antlers meet stays the same
      const stand = isTall && far > HIT ? HIT + (far - HIT) * 0.35 : far;
      stag.group.position.copy(axis).multiplyScalar(stand * way);
      stag.group.rotation.y = turn + (number ? Math.PI : 0);
      stag.pose(pose);
    });

    return turn;
  }

  // 8. The camera
  const eye = camera.position;
  const look = new THREE.Vector3();
  const forward = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3(), away = new THREE.Vector3(), point = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  // Stand in the direction `azimuth`, `high` from the middle of `pointList`, just so far that all of them are in the picture
  function fit(pointList, azimuth, high, fov, room = 1.08, shift = 0) {
    away.set(Math.sin(azimuth) * Math.cos(high), Math.sin(high), Math.cos(azimuth) * Math.cos(high));
    forward.copy(away).negate();
    right.crossVectors(forward, UP).normalize();
    above.crossVectors(right, forward);
    let [left, rightmost, low, top] = [1e9, -1e9, 1e9, -1e9];
    const middle = new THREE.Vector3();
    for (const spot of pointList) middle.add(spot);
    middle.divideScalar(pointList.length);
    for (const spot of pointList) {
      point.subVectors(spot, middle);
      left = Math.min(left, point.dot(right));
      rightmost = Math.max(rightmost, point.dot(right));
      low = Math.min(low, point.dot(above));
      top = Math.max(top, point.dot(above));
    }
    look.copy(middle).addScaledVector(right, (left + rightmost) / 2).addScaledVector(above, (low + top) / 2);
    const tanHigh = Math.tan((fov * Math.PI) / 360);
    const tanWide = tanHigh * aspect;
    let distance = 4;
    for (const spot of pointList) {
      point.subVectors(spot, look);
      const depth = point.dot(forward);
      distance = Math.max(distance, (Math.abs(point.dot(right)) * room) / tanWide - depth, (Math.abs(point.dot(above)) * room) / tanHigh - depth);
    }
    eye.copy(look).addScaledVector(away, distance);
    look.addScaledVector(above, shift * distance * tanHigh);
    eye.addScaledVector(above, shift * distance * tanHigh);
    const least = groundAt(eye.x, eye.z) + 1.2;
    if (eye.y < least) eye.y = least;
  }

  const headPoints = (number) => [[5.3, 23.3, 3.9], [5.3, 23.3, -3.9], [3, 21.8, 3.6], [3, 21.8, -3.6], [8.2, 17.6, 0], [8.9, 12.3, 0], [4.8, 12.3, 0]].map((spot) => stagList[number].headSpot(spot));
  const bodyPoints = (number) => [[-6.3, 10.3, 0], [-5.2, 0, 1.4], [3.2, 0, -1.4], [-1, 11.2, 0]].map((spot) => stagList[number].group.localToWorld(new THREE.Vector3(...spot)));
  const allPoints = () => [0, 1].flatMap((number) => [...headPoints(number), ...bodyPoints(number)]);
  const bothHeads = () => [...headPoints(0), ...headPoints(1)];
  // What a view of the pair must hold: the heart whole, and both stags; a tall picture holds their heads and forelegs, left and right of the heart
  const mainPoints = () => (isTall
    ? [...bothHeads(), ...[0, 1].flatMap((number) => [[3.2, 0, 1.4], [3.2, 0, -1.4]].map((spot) => stagList[number].group.localToWorld(new THREE.Vector3(...spot)))), ...HEART_BOX]
    : [...allPoints(), ...HEART_BOX]);

  // Stand near the snow and look far up at them
  function lookUp(angle, high, reach, pointList, fov, room) {
    // a tall picture looks from higher, so the red lake and the roses fill its lower part and not bare snow
    eye.set(Math.sin(angle) * reach, isTall ? high + 11 : high, Math.cos(angle) * reach);
    look.set(0, 11, 0);
    fitFromHere(pointList, fov, isTall ? room * 1.08 : room);       // and leaves the antlers' roses room at its sides
  }

  // Each view moves: `run` 0 to 1 over its time
  function placeView(shot, t, run, turn) {
    const s = shot.side;
    const drift = (run - 0.5) * s;
    let fov = isTall ? 56 : 40;
    const {who} = shot;
    const name = isTall && shot.name === "vine" ? "low" : shot.name;
    // a tall picture stays near the side of the two, so their heads stand left and right and never one before the other
    const swing = isTall ? 0.35 : 1;
    if (name === "wide") lookUp(turn + (s * 0.2 + drift * 0.45) * swing, 2.6 + shot.turn * 3, 40, mainPoints(), fov, 1.08 - run * 0.05);
    else if (name === "moon") {
      fov = isTall ? 58 : 46;
      fit([...mainPoints(), new THREE.Vector3(0, isTall ? 33 : 28, 0)], -0.05 + (isTall ? s * 0.12 : 0) + drift * 0.14, -0.03, fov, (isTall ? 1.12 : 1.34) - run * 0.14);
    } else if (name === "low") {
      fov = isTall ? 62 : 66;
      lookUp(turn + (s * 0.34 + drift * 0.5) * swing, 0.7 + run * 0.6, 24 - run * 3, mainPoints(), fov, 1.05);
    } else if (name === "profile") lookUp(turn + (s * 0.08 + drift * 0.4) * swing, 5.5, 34, [...bothHeads(), ...HEART_BOX], fov, (isTall ? 1.08 : 1.12) - run * 0.06);
    else if (name === "over") {
      // one head large and near, the other small behind it: from that one's side, never so far round that its body covers the two
      const angle = turn + (who ? 1 : -1) * ((isTall ? 0.62 : 0.88) + drift * 0.16);
      fit([...bothHeads(), ...HEART_BOX], angle, 0.06 + shot.turn * 0.06, fov, 1.1 - run * 0.04);
    } else if (name === "antlers") {
      fov = isTall ? 46 : 34;
      fit(isTall ? [...bothHeads(), ...HEART_BOX] : bothHeads(), turn + (s * 0.3 + drift * 0.6) * swing, isTall ? 0.02 + run * 0.08 : -0.16 + run * 0.14, fov, 1.06);
    } else if (name === "stone") {
      fov = isTall ? 60 : 46;
      const stone = world.stone.group.position;
      // beside the stone, so it never covers the heart; a narrow tall picture looks past it from nearer its own line and from higher
      eye.copy(stone).multiplyScalar(1.4 - run * 0.08).add(point.set(isTall ? 4 : 8, 0, 4));
      eye.y = isTall ? 12 : 2.2;       // low in the wide picture, so little bare snow lies before the stags
      look.set(0, 9, 0);
      // the stone whole: its two sides and its top
      const sides = [-2.3, 2.3].flatMap((across) => [0, 4.6].map((up) => new THREE.Vector3(across, up, 0).applyAxisAngle(UP, world.stone.group.rotation.y).add(stone)));
      const held = [...mainPoints(), ...sides];
      fitFromHere(held, fov, 1.06);
      sinkTo(held, fov, -0.86);
    } else if (name === "heart") {
      fov = isTall ? 58 : 44;
      const angle = turn + s * (run * 0.7 - 0.35);       // from the side of the two, so no head is cut through
      const reach = (isTall ? 17 : 14.5) - run * 2;
      eye.set(Math.sin(angle) * reach, 2.2 + run * 2.4, Math.cos(angle) * reach);
      look.set(0, 4.4, 0);
    } else if (name === "eye") {
      fov = isTall ? 44 : 28;
      const stag = stagList[who];
      look.copy(stag.headSpot(EYE));
      const sideways = stag.headSpot([EYE[0], EYE[1], 3]).sub(look).normalize();
      const k = sideways.z >= 0 ? 1 : -1;
      look.copy(stag.headSpot([EYE[0], EYE[1], EYE[2] * k]));
      const out = stag.headSpot([EYE[0] + 2.2 - run * 0.9, EYE[1] - 0.25, EYE[2] * k + 4.4 * k]);
      eye.copy(out).sub(look).multiplyScalar(1.45 - run * 0.35).add(look);
    } else if (name === "vine") {
      fov = isTall ? 66 : 58;
      const angle = turn + s * 0.5 + drift * 0.3;
      const reach = 29 - run * 8;
      eye.set(Math.sin(angle) * reach, 2.2 + run * 1.6, Math.cos(angle) * reach);
      look.set(0, 9, 0);
      fitFromHere(mainPoints(), fov, 1.06);
    }
    return fov;
  }

  // Aim higher until the lowest point stands at `bottom` of the picture, so spare room goes to the sky and not to bare snow
  function sinkTo(pointList, fov, bottom) {
    const high = Math.tan((fov * Math.PI) / 360);
    for (let again = 0; again < 3; again += 1) {
      forward.subVectors(look, eye).normalize();
      right.crossVectors(forward, UP).normalize();
      above.crossVectors(right, forward);
      let low = 1e9;
      for (const spot of pointList) {
        point.subVectors(spot, eye);
        low = Math.min(low, point.dot(above) / Math.max(1, point.dot(forward)) / high);
      }
      look.addScaledVector(above, Math.max(0, low - bottom) * high * eye.distanceTo(look));
    }
  }

  // The lens stays where it is and steps back until all points are in the picture
  function fitFromHere(pointList, fov, room) {
    const high = Math.tan((fov * Math.PI) / 360);
    for (let again = 0; again < 14; again += 1) {
      forward.subVectors(look, eye).normalize();
      right.crossVectors(forward, UP).normalize();
      above.crossVectors(right, forward);
      let [left, most, low, top] = [1e9, -1e9, 1e9, -1e9];
      for (const spot of pointList) {
        point.subVectors(spot, eye);
        const depth = Math.max(1, point.dot(forward));
        const x = point.dot(right) / depth / (high * aspect);
        const y = point.dot(above) / depth / high;
        [left, most, low, top] = [Math.min(left, x), Math.max(most, x), Math.min(low, y), Math.max(top, y)];
      }
      const span = Math.max((most - left) / 2, (top - low) / 2) * room;
      const distance = eye.distanceTo(look);
      look.addScaledVector(above, ((top + low) / 2) * high * distance * 0.8).addScaledVector(right, ((most + left) / 2) * high * aspect * distance * 0.8);
      if (span > 1) eye.addScaledVector(forward, -(span - 1) * distance * 0.8);
      const least = groundAt(eye.x, eye.z) + 1.2;       // never under the snow
      if (eye.y < least) eye.y = least;
    }
  }

  const STONE_AT = [-13, 13];
  world.stone.group.position.set(STONE_AT[0], groundAt(...STONE_AT) - 0.15, STONE_AT[1]);
  world.stone.group.rotation.y = -0.55;       // its name faces outward, to the lens

  // The small guest of a view runs across the picture, before the heart and between the stags' legs
  const guestMiddle = new THREE.Vector3(), guestWay = new THREE.Vector3(), rimTint = new THREE.Color();
  function placeGuest(shot, t) {
    guestMiddle.set(eye.x, 0, eye.z).normalize().multiplyScalar(6.5);
    guestWay.set(eye.z, 0, -eye.x).normalize().multiplyScalar(shot.side);
    guests.show(shot.guest ?? null, t - shot.t, guestMiddle, guestWay, rimTint.copy(world.sky.uniforms.uGlow.value).multiplyScalar(1.6));
  }

  function placeEvent(shot, t, turn) {
    const {event, side: s} = shot;
    const since = t - event.hit;
    const age = t - event.from;
    let fov = isTall ? 56 : 44;
    if (event.name === "clash") {
      if (since < 0) {
        const angle = turn + s * (isTall ? 1.01 : 0.62) + s * age * 0.02;      // from a slant, so the near one is large
        fit(allPoints(), angle, isTall ? 0.2 : -0.05, fov, isTall ? 1.08 : 0.98, 0);
      } else if (since < 2.8 && isTall) {
        // the blow in a tall picture: close on the two faces and the locked antlers, level with them, the sky behind
        fov = 44;
        const faces = [0, 1].flatMap((number) => [[8.6, 12.4, 0], [3.4, 14.5, 0], [5, 21.5, 2.2], [5, 21.5, -2.2]].map((spot) => stagList[number].headSpot(spot)));
        fit(faces, turn + s * (0.04 + since * 0.05), -0.04, fov, 1.06 - since * 0.02);
      } else if (since < 2.8) {
        // the blow itself: two heads and the locked antlers, from the side
        fov = isTall ? 54 : 40;
        lookUp(turn + s * (0.04 + since * 0.04), 3.5, 36, [...bothHeads(), new THREE.Vector3(0, 7, 0)], fov, 1.1 - since * 0.02);
      } else {
        fov = isTall ? 60 : 56;
        lookUp(turn + s * (0.16 + (since - 2.8) * (isTall ? 0.04 : 0.14)), 1.2, 30, mainPoints(), fov, 1.05);
      }
    } else if (event.name === "heartfire") {
      if (since < 0) {
        const angle = turn + s * (0.15 + age * 0.14);
        const reach = (isTall ? 24 : 18) - age * 1.4;
        eye.set(Math.sin(angle) * reach, 3.2 + age * 0.4, Math.cos(angle) * reach);
        look.set(0, 5, 0);
      } else if (since < 4.6 && isTall) {
        const angle = turn + s * (0.14 + since * 0.04);
        eye.set(Math.sin(angle) * 38, 4.5, Math.cos(angle) * 38);
        look.set(0, 11, 0);
        fitFromHere(mainPoints(), fov, 1.04);
        sinkTo(mainPoints(), fov, -0.9);
      } else if (since < 4.6) {
        lookUp(turn + s * (0.14 + since * (isTall ? 0.04 : 0.09)), 3, 38, [...mainPoints(), new THREE.Vector3(0, isTall ? 30 : 27, 0)], fov, 1.12 - since * 0.018);
      } else {
        fov = isTall ? 62 : 58;
        lookUp(turn - s * (isTall ? 0.2 : 0.5) + s * (since - 4.6) * 0.14, 1.2, 29, mainPoints(), fov, 1.05);
      }
    } else {
      // the ride through the forest of thorns, then high over it
      fov = isTall ? 70 : 60;
      const ride = clamp(age / 8);
      if (age < 8) {
        const share = mix(ride, smooth(0, 1, ride), 0.5) * 0.66;
        eye.copy(briar.way.getPoint(share));
        look.copy(briar.way.getPoint(Math.min(1, share + 0.16))).lerp(point.set(0, 11, 0), smooth(0.45, 0.95, ride));
      } else {
        fov = isTall ? 60 : 48;
        fit(mainPoints(), turn + (isTall ? 0.3 : 0.62) - (age - 8) * 0.13, 0.32 - (age - 8) * 0.04, fov, 1.14);
      }
    }
    return fov;
  }

  // 9. Fire and steam
  const flameColour = new THREE.Color(), spotVector = new THREE.Vector3();
  function showFire(t, event) {
    const since = event ? t - event.hit : -1;
    if (event?.name === "heartfire") {
      const before = smooth(event.from, event.hit, t) * (since < 0 ? 1 : 0);
      const fire = smooth(0, 0.4, since) * smooth(event.to - 0.2, event.to - 2.2, t);
      // round the heart
      for (let number = 0; number < 120; number += 1) {
        const [a, b, c] = seedList[number];
        const share = (t * (0.9 + c) + a) % 1;
        const strength = before * 0.6 + fire;
        if (strength < 0.02) break;
        flames.write((b - 0.5) * 5.4 * (1 - share * 0.5), 2 + share * 9 * strength + c * 2, (c - 0.5) * 4.5 * (1 - share * 0.5), (1 + a * 1.6) * strength * (1 - share * 0.55), share * 0.9 + (1 - strength) * 0.1, a);
      }
      // on the backs, necks and antlers of both
      if (fire > 0.02) stagList.forEach((stag, k) => {
        for (let number = 0; number < 170; number += 1) {
          const [a, b, c] = seedList[200 + k * 170 + number];
          const share = (t * (1.1 + c * 0.9) + a) % 1;
          if (number < 110) stag.group.localToWorld(spotVector.set(mix(-5.5, 4.5, b), 10.2 + Math.max(0, b - 0.7) * 9 + (c - 0.5), (a - 0.5) * 2.4));
          else spotVector.copy(stag.headSpot([4.6 + b, 16 + c * 6.5, (number % 2 ? 1 : -1) * (1 + c * 2.4)]));
          flames.write(spotVector.x, spotVector.y + share * 3.4, spotVector.z, (0.65 + b * 0.75) * fire * (1 - share * 0.5), share, a + k);
        }
      });
    }
    // the burst of the heart: a ball of fire that runs out
    if (event?.name === "heartfire" && since >= 0 && since < 2.2) {
      const high = 5;
      for (let number = 0; number < 180; number += 1) {
        const [a, b, c] = seedList[600 + number];
        const turn = a * Math.PI * 2;
        const up = b * 2 - 0.8;
        const out = (1 - Math.exp(-since * (2.6 + c))) * (4 + c * 11);
        const share = clamp(since / (1 + c * 1.2));
        if (share >= 1) continue;
        flames.write(Math.cos(turn) * out * (1 - Math.abs(up) * 0.4), high + up * out * 0.7 + share * 2.5, Math.sin(turn) * out * (1 - Math.abs(up) * 0.4), 0.5 + c * 1.5 * (0.4 + share), 0.15 + share * 0.85, a);
      }
    }
    flames.finish(t);
  }

  function showSteam(t, event) {
    const beat = beatAt(t);
    stagList.forEach((stag, k) => {
      // a blast from the nostrils on every other beat, one stag after the other
      for (let back = 0; back < 4; back += 1) {
        const number = beat.number - back;
        if (number < 0 || number % 2 !== k) continue;
        const age = t - pulseList[number].t;
        if (age < 0 || age > 1.4) continue;
        const mouth = stag.headSpot(NOSE);
        const way = stag.headSpot([NOSE[0] + 3, NOSE[1] - 1, 0]).sub(mouth).normalize();
        for (let puff = 0; puff < 9; puff += 1) {
          const [a, b, c] = seedList[900 + puff + k * 10];
          const out = (1 - Math.exp(-age * 3)) * (1.4 + a * 2.6);
          steam.write(mouth.x + way.x * out + (b - 0.5) * age, mouth.y + way.y * out + age * age * 0.8 + (c - 0.5) * age, mouth.z + way.z * out + (puff % 2 ? 1 : -1) * 0.2 + (a - 0.5) * age,
                      0.25 + out * 0.34 + b * 0.3, age / 1.4, a + number);
        }
      }
    });
    steam.finish(t);
  }

  // Snow in the air from below: round a hoof that has just stamped, and sliding down the slopes after a hard blow
  const hoofSpot = new THREE.Vector3();
  function showSnow(t, restless, charge) {
    const beat = beatAt(t);
    // a gallop throws snow up behind the hind hooves: it trails back the way they came
    if (charge) stagList.forEach((stag, k) => {
      const [x, z] = [stag.group.position.x, stag.group.position.z];
      const far = Math.hypot(x, z) || 1;
      for (let puff = 0; puff < 110; puff += 1) {
        const [a, b, c] = seedList[(puff + k * 150 + 37) % 1000];
        const back = (a + charge.run * 1.9) % 1;
        const reach = 2.5 + back * 9;
        const side = (b - 0.5) * (3 + back * 7);
        snowDust.write(x + (x / far) * reach - (z / far) * side, 0.5 + Math.sin(Math.PI * Math.min(1, back * 1.2)) * (2 + c * 7) * charge.power, z + (z / far) * reach + (x / far) * side,
                       (0.4 + back * (0.8 + c * 1.4)) * charge.power, 0.2 + back * 0.72, a * 9 + k);
      }
    });
    const step = Math.floor(beat.number / 2);
    const landed = pulseList[step * 2].t;
    const age = t - landed;
    if (step > 0 && age < 1.2 && restless) stagList.forEach((stag, k) => {
      for (let leg = 0; leg < 4; leg += 1) {
        if ((step - 1 + STEP_ORDER[leg] + k * 2) % 4) continue;
        stag.boneDict[`foot${leg}`].getWorldPosition(hoofSpot);
        for (let puff = 0; puff < 22; puff += 1) {
          const [a, b, c] = seedList[(puff + leg * 22 + k * 88) % 1000];
          const out = (1 - Math.exp(-age * 3.5)) * (1.5 + b * 3.5);
          snowDust.write(hoofSpot.x + Math.cos(a * 6.283) * out, 0.3 + c * out * 0.5 + age * 0.4, hoofSpot.z + Math.sin(a * 6.283) * out, 0.5 + age * (0.8 + c), age / 1.2, a + leg);
        }
      }
    });
    for (const strike of strikeList) {
      const since = t - strike.t;
      if (!strike.hard || since < 0 || since > 3.4) continue;
      for (let number = 0; number < 90; number += 1) {
        const [a, b, c] = seedList[(number + Math.floor(strike.t * 7)) % 1000];
        const slide = number % 3;
        const turn = -Math.PI / 2 + [-0.75, -0.28, 0.62][slide] + (a - 0.5) * 0.09 + (seedList[Math.floor(strike.t) % 900][slide] - 0.5) * 0.3;
        const fall = clamp((since - b * 0.9) / 2.4);
        if (fall <= 0 || fall >= 1) continue;
        const far = 133 - fall * 13 - c * 3;
        snowDust.write(Math.cos(turn) * far, 1 + (1 - fall ** 1.6) * (9 + c * 7), Math.sin(turn) * far, 1.2 + fall * (3 + c * 3), fall * 0.9, a * 7 + slide);
      }
    }
    snowDust.finish(t);
  }

  // Ragged mist at the height of their chests, only on the far side, so it stands behind the heads
  function showMist(t) {
    const toEye = Math.hypot(eye.x, eye.z) || 1;
    for (let number = 0; number < 70; number += 1) {
      const [a, b, c] = seedList[(number * 7 + 3) % 1000];
      const turn = a * Math.PI * 2 + t * (0.012 + c * 0.02);
      const far = 17 + b * 52;
      const [x, z] = [Math.cos(turn) * far, Math.sin(turn) * far];
      if ((x * eye.x + z * eye.z) / far / toEye > 0.15) continue;
      mist.write(x, 4.8 + c * 4.5, z, 4.5 + b * 8, c * 0.35, a * 3);
    }
    mist.uniforms.uTint.value.copy(world.mist).lerp(other.setRGB(0.3, 0.34, 0.42), 0.45);
    mist.finish(t);
  }

  const other = new THREE.Color();
  function showMood(t, event, beat, pulse) {
    let place = MOOD_FROM.findLastIndex(([from]) => from <= t);
    const [from, name] = MOOD_FROM[Math.max(0, place)];
    let previous = MOOD_FROM[Math.max(0, place - 1)][1];
    let now = name;
    let share = smooth(from, from + 1.4, t);
    for (const item of eventList) {
      const own = smooth(item.from - 0.2, item.from + 1, t) * smooth(item.to + 1.2, item.to - 0.1, t);
      if (own <= 0) continue;
      previous = share > 0.5 ? name : previous;
      now = EVENT_MOOD[item.name];
      share = own;
    }
    const [one, two] = [MOODS[previous], MOODS[now]];
    const colourInto = (colour, field) => colour.set(one[field]).lerp(other.set(two[field]), share);
    const uniforms = world.sky.uniforms;
    colourInto(uniforms.uTop.value, "top");
    colourInto(uniforms.uLow.value, "low");
    colourInto(uniforms.uGlow.value, "glow");
    uniforms.uAurora.value = mix(one.aurora, two.aurora, share);
    uniforms.uFire.value = mix(one.fire, two.fire, share);
    uniforms.uStorm.value = mix(one.storm, two.storm, share);
    uniforms.uTime.value = t;
    uniforms.uBeat.value = pulse;
    colourInto(scene.fog.color, "fog");
    colourInto(world.mist, "low").lerp(other.copy(uniforms.uGlow.value), 0.14);
    scene.fog.density = mix(0.0036, 0.0075, uniforms.uStorm.value);
    colourInto(key.color, "key");
    key.intensity = mix(one.keyPower, two.keyPower, share) * (1 + pulse * 0.16);
    colourInto(rim.color, "rim");
    rim.intensity = 3.4 + pulse * 2.4;
    rim.position.set(-48, 6.5, -8);       // grazing, so only the drifts' flanks take its colour and the snow stays grey
    key.intensity *= 1.2;
    colourInto(hemisphere.color, "sky");
    colourInto(hemisphere.groundColor, "ground");
    scene.environment = environmentDict[share > 0.5 ? now : previous];
    scene.environmentIntensity = 0.85 + pulse * 0.2;
    world.flakes.uTime.value = t;
    world.flakes.uStorm.value = uniforms.uStorm.value;
    world.flakes.uHigh.value = size.y;
  }

  return {draw(t, now) {
    const beat = beatAt(t);
    const pulse = beat.power * Math.exp(-beat.age * 6.5);
    const event = eventAt(t);
    const since = event ? t - event.hit : -1;
    const shot = shotAt(t);
    const nextShot = shotList[shotList.indexOf(shot) + 1];
    const run = clamp((t - shot.t) / ((nextShot?.t ?? song.seconds) - shot.t));
    showMood(t, event, beat, pulse);

    // 1. The stags
    const turn = placeStags(t);
    const fire = event?.name === "heartfire" ? smooth(0, 0.5, since) * smooth(event.to, event.to - 2.2, t) : 0;
    const struck = strikeList.findLast((strike) => strike.t <= t);
    const strikeGlow = struck ? Math.exp(-(t - struck.t) * 4) : 0;
    surgeList.forEach((surge) => {
      surge.uFront.value = beat.age * 34 - 1;
      surge.uPower.value = beat.power * Math.exp(-beat.age * 1.6) * (0.5 + now.intensity * 0.7);
      surge.uBlaze.value = fire;
      surge.uTime.value = t;
    });
    stagList.forEach((stag, number) => {
      // the roses on the antlers: red ones follow the low half of the sound, white ones the high half
      const level = song.bandAt(t, number ? 0.62 : 0.14);
      roseGlow[number].value = (number ? 0.02 : 0.06) + level * level * (number ? 0.16 : 0.5) + pulse * (number ? 0.04 : 0.1) + fire * 0.5;
      roseMaterial[number].color.copy(number ? WHITE : RED).lerp(flameColour.set(0xff5a14), fire * 0.85);
      stag.roseList.forEach((rose, k) => rose.scale.setScalar(rose.userData.size * (0.9 + song.bandAt(t, (number ? 0.5 : 0.04) + (k % 9) * 0.05) * 0.5)));
      stag.eyeMaterial.emissiveIntensity = 0.9 + pulse * 1.3 + fire * 2;
    });

    // 2. The heart and what runs from it
    const burst = event?.name === "heartfire" && since >= 0 ? smooth(0, 1.6, since) ** 0.45 * smooth(event.to - 1.6, event.to - 3.8, t) : 0;
    const blaze = event?.name === "heartfire" ? smooth(event.from, event.hit, t) * smooth(event.to + 0.5, event.to - 1.5, t) : smooth(52, 56, t) * 0.12;
    heart.show(t, {beat: pulse, squeeze: beat.power * Math.exp(-beat.age * 9) - Math.sin(clamp(beat.age * 5) * Math.PI) * 0.25 * beat.power, blaze: clamp(blaze), burst});
    heart.group.visible = !(event?.name === "clash" && since > -2);
    heartLight.intensity = 10 + pulse * 55 + fire * 60;
    heartLight.color.set(0xff1a30).lerp(other.set(0xff7a20), blaze);
    const lake = world.lake.uniforms;
    for (let back = 0; back < 3; back += 1) {
      const item = pulseList[beat.number - back];
      const age = item ? t - item.t : 9;
      lake.uFront.value[back] = age * 17 + 2.5;
      lake.uPower.value[back] = item && age >= 0 ? item.s * Math.exp(-age * 2.1) : 0;
    }
    lake.uBase.value = 0.1 + pulse * 0.25 + blaze * 0.5;

    // 3. Roses, vines, petals, sparks
    const view = event ? event.name : shot.name;
    // close under the antlers in a wide picture the heart would only poke its cage into the lower edge
    if (view === "antlers" && !isTall) heart.group.visible = false;
    const isTallBlow = isTall && view === "clash" && since >= 0 && since < 2.8;
    racers.group.visible = view !== "clash";
    racers.show(t);
    sparks.show(t);

    // 4. The camera
    const fov = event ? placeEvent(shot, t, turn) : placeView(shot, t, run, turn);
    placeGuest(event ? {side: 1, t} : shot, t);
    world.eyeSpot.copy(eye);
    world.stone.group.visible = view === "stone";       // only in its own view, where no edge of the picture cuts it
    surgeList.forEach((surge) => {
      surge.uHazeFrom.value = Math.max(12, eye.distanceTo(look));
      surge.uHaze.value.copy(world.mist).multiplyScalar(0.9);
    });
    // At the blow and forehead to forehead one strong light stands behind the heads, and the front light gives way
    const clashEvent = eventList.find((item) => item.name === "clash");
    const lock = event === clashEvent && since >= 0 ? Math.exp(-since * 0.45) * smooth(event.to, event.to - 1.5, t) : 0;
    const close = isClose(t) ? 1 : 0;
    // the roses on the brows would hide the eye that is looked at, and both faces at the blow
    const isBare = view === "eye" || lock > 0.15;
    for (const stag of stagList) for (const rose of stag.roseList) rose.visible = !(isBare && (isTallBlow || rose.position.y < 18.6));
    const behind = Math.max(lock, close * 0.6);
    if (behind > 0) {
      rim.position.copy(look).sub(eye).setY(0).normalize().multiplyScalar(40).add(look);
      rim.position.y = 9;
      rim.intensity = mix(rim.intensity, 9, behind);
      key.intensity *= 1 - behind * 0.55;
      scene.environmentIntensity *= 1 - behind * 0.45;
    }
    // right at the eye the lamps are turned down, or the near thorns would burn white
    if (view === "eye") {
      key.intensity *= 0.55;
      rim.intensity *= 0.5;
      scene.environmentIntensity *= 0.6;
      bloom.strength = 0.28;
    } else bloom.strength = 0.36 + pulse * 0.18;
    // the light behind the locked antlers, and the ring of the blow
    const brow = stagList[0].headSpot(BROW).add(stagList[1].headSpot(BROW)).multiplyScalar(0.5);
    halo.show(brow, eye, view === "eye" || view === "heart" || view === "briar" ? 0 : lock * 0.75 + close * 0.14 + strikeGlow * 0.25, lock > 0 ? since : -1,
              other.copy(world.sky.uniforms.uGlow.value).lerp(flameColour.set(0xfff0e0), 0.5));
    birds.mesh.visible = view !== "eye" && view !== "briar";
    birds.show(t, stagList.map((stag) => stag.headSpot(CROWN)));
    let shake = 0;
    for (const item of eventList) {
      if (t >= item.hit && t < item.to) shake += Math.exp(-(t - item.hit) * 2) * 0.9;
      if (item.name === "briar" && t >= item.from && t < item.from + 1.5) shake += (1 - (t - item.from) / 1.5) * 0.5;
    }
    if (struck && view !== "eye") shake += Math.exp(-(t - struck.t) * 7) * (struck.hard ? 0.34 : 0.16);
    const stampAge = t - pulseList[Math.floor(beat.number / 2) * 2].t;       // the ground answers every stamp
    if (!event && !isClose(t) && view !== "eye") shake += Math.exp(-stampAge * 9) * 0.09;
    eye.x += Math.sin(t * 43) * shake;
    eye.y += Math.sin(t * 57 + 1) * shake;
    camera.up.copy(UP);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.7) * 0.012 + Math.sin(t * 37) * shake * 0.02);
    camera.fov = fov * (1 - pulse * 0.032);       // every beat pushes the picture in
    world.sky.dome.position.copy(eye);
    petals.show(t, eye, view === "heart" || view === "briar" ? [] : stagList.map((stag) => stag.headSpot([6.5, 15, 0])), isTallBlow ? eye.distanceTo(look) + 4 : 0);
    hedge.group.visible = view !== "eye" && !isTallBlow;
    hedge.show((share) => song.bandAt(t, share), pulse, eye, smooth(1, 9, t), isTall ? 0.35 : 0.84,        // a tall picture has room for roses below
               view === "stone" ? other.copy(world.stone.group.position).lerp(eye, 0.12) : null);

    // 5. What the events bring
    const clash = eventList.find((item) => item.name === "clash");
    slabs.show(t - (clash.hit - 1.7), t - clash.hit);
    shock.show(event && event.name !== "briar" ? since : -1);
    shock.group.position.set(0, event?.name === "clash" ? 0 : 0.2, 0);
    const forest = eventList.find((item) => item.name === "briar");
    briar.colourRim(rim.color);
    briar.show(t - forest.from, clamp((t - forest.from) / 8) * 0.66, smooth(forest.to - 0.4, forest.to + 1.6, t), t - forest.hit, eye);
    showFire(t, event);
    showSteam(t, event);
    steam.mesh.visible = view !== "heart";          // the noses are out of that picture, so their breath would be loose blobs
    const galloped = t - (clash.hit - 1.7);
    const charge = event === clash && galloped > 0 && since < 0.5 ? {run: galloped, power: smooth(0, 0.3, galloped) * smooth(0.5, 0, since)} : null;
    snowDust.uniforms.uTint.value.setRGB(0.2, 0.23, 0.3).multiplyScalar(1 + (charge?.power ?? 0) * 0.5);       // thrown snow catches the light
    showSnow(t, !event && !close, charge);
    showMist(t);
    const bang = event && event.name !== "briar" && since >= 0 ? Math.exp(-since * 2.4) : 0;
    flashLight.position.set(0, event?.name === "clash" ? 14 : 7, event?.name === "clash" ? -3 : 3);
    flashLight.intensity = bang * 110 + strikeGlow * (view === "eye" ? 0 : 70);
    if (!bang && strikeGlow) flashLight.position.set(0, 14, -2);
    if (!heart.group.visible && view === "clash") heartLight.intensity = 0;
    bloom.strength -= bang * 0.12 + fire * 0.08;

    stage.render(t, pulse * 0.22 + bang * 0.4);
  }};
}
