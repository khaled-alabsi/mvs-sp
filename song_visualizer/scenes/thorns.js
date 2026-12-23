// Two colossal stags of steel thorns, red roses in the antlers of one and white in the other's, love and fight each other in a snowy valley
// over a glass heart that beats with the song. They walk the ring side by side, lower their heads and lock antlers above the heart, and then the
// two foreheads stay at one spot while the bodies circle, push, wring and rear (kit/thorns-fight.js). A hedge of roses round the lake shows the
// sound, thorn vines race over the ice on the strong beats, and petals and sparks come off with every blow. In the loud parts come three of five
// extreme effects, picked by `random` (kit/thorns-extremes.js): the heart breaks, the antlers grow into a cathedral of thorns, the briar lifts the
// ring above the clouds, the lake breaks, or the two become one giant. PJ ABSI is cut into an old stone at the shore.
import * as THREE from "three";
import {buildBirds, buildHalo, buildMist, buildSteam} from "../kit/thorns-events.js";
import {EXTREMES, EXTREME_PEAK, buildExtremes} from "../kit/thorns-extremes.js";
import {LOCK_HIGH, buildFight} from "../kit/thorns-fight.js";
import {RED, WHITE, buildHedge, buildPetalMaterial, buildPetals, buildRacers, buildRoseShape} from "../kit/thorns-flora.js";
import {buildGuests} from "../kit/thorns-guests.js";
import {buildHeart} from "../kit/thorns-heart.js";
import {BROW, CROWN, EYE, HOOVES, NOSE, buildStag, buildSurge} from "../kit/thorns-stag.js";
import {MOODS, buildSky, buildWorld, groundAt} from "../kit/thorns-world.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const SHOT_BEATS = 8;
const EVENT_S = {heart: 11, antlers: 12, briar: 13, lake: 11, giant: 12};
const MOOD_FROM = [[0, "night"], [13, "red"], [30, "green"], [52, "fire"], [68, "blizzard"], [84, "night"], [96, "blizzard"], [107, "green"], [116.2, "fire"],
                   [131, "blizzard"], [147, "green"], [160, "night"], [167, "dawn"]];
const CLOSE_PARTS = [[29, 41.5], [111.9, 116.3], [164.8, 171]];        // "Closer / Hold me", and the quiet gaps
const HEART_AT = new THREE.Vector3(0, 3.9, 0);
const HEART_BOX = [[3.9, 0.2, 0], [-3.9, 0.2, 0], [0, 0.2, 3.9], [0, 0.2, -3.9], [0, 8.4, 0]].map((spot) => new THREE.Vector3(...spot));       // the cage, so no view cuts it off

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

  // 0. The extreme effects: three of the five, at three places of the loudest time, none in a calm part
  const spanList = song.findExtremeSpans(0.9);
  const loudest = spanList.reduce((sum, span) => sum + span.to - span.from, 0);
  const picked = EXTREMES.map((name) => [random(), name]).sort().map(([, name]) => name).slice(0, 3);
  const chance = buildRandom(Math.floor(random() * 1e6) + 1);      // the views have their own run of chance, so a changed shape moves no view
  const eventList = [];
  // one after the other through the loudest time, a breath between them; a song with little of it starts the first one earlier
  const needed = picked.reduce((sum, name) => sum + EVENT_S[name] + 4, 0);
  let cursor = Math.min(spanList[0]?.from ?? song.seconds, song.seconds - needed - 4);
  picked.forEach((name) => {
    const long = EVENT_S[name];
    let from = cursor;
    for (const [calmFrom, calmTo] of CLOSE_PARTS) if (from < calmTo && from + long > calmFrom) from = calmTo + 0.5;       // into no calm part
    for (const span of spanList) if (from >= span.to - 4) from = Math.max(from, spanList.find((next) => next.from >= span.to)?.from ?? from);
    from = Math.min(from, song.seconds - long - 2);
    cursor = from + long + 4;
    const hit = nearestPulse(from + EXTREME_PEAK[name]);
    eventList.push({name, from: hit - EXTREME_PEAK[name], to: Math.min(song.seconds - 1, hit - EXTREME_PEAK[name] + long), hit, long});
  });
  console.log(`thorns: ${loudest.toFixed(0)} s at 0.9 of the peak, spans ${spanList.map((span) => `${span.from.toFixed(1)}-${span.to.toFixed(1)}`).join(" ")};${eventList.map((event) => `${event.name} ${event.from.toFixed(1)}-${event.to.toFixed(1)} peak ${event.hit.toFixed(1)}`).join(", ")}`);
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);
  const isClose = (t) => !eventAt(t) && CLOSE_PARTS.some(([from, to]) => t >= from && t < to);

  // 1. The fight, laid out once
  const fight = buildFight({pulseList, random: buildRandom(Math.floor(random() * 1e6) + 1), seconds: song.seconds, calmList: CLOSE_PARTS});
  const strikeList = fight.strikeList.filter(({t}) => t < song.seconds - 4 && !eventList.some((event) => t > event.from - 0.5 && t < event.to + 0.5));
  const strikeSpot = strikeList.map(({t}) => fight.read(t).centre);
  console.log(`thorns moves: ${fight.moveList.map((move) => `${move.t.toFixed(1)} ${move.name}`).join(", ")}`);

  // 2. The world. `ring` holds all that stands on it, so the briar can lift it
  const world = buildWorld(random);
  const ring = new THREE.Group();
  scene.add(world.group, ring);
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
  key.target.position.set(0, 6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -46, right: 46, top: 36, bottom: -30, near: 10, far: 160});
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.1;
  const rim = new THREE.DirectionalLight(0x5a86d8, 3);       // the colour of a mood comes from this one side
  rim.target.position.set(0, 6, 0);
  const heartLight = new THREE.PointLight(0xff1a30, 0, 26, 1.6);
  const flashLight = new THREE.PointLight(0xffa050, 0, 140, 1.2);
  scene.add(hemisphere, key, key.target, rim, rim.target, flashLight);
  ring.add(heartLight);

  // 3. The stags and the heart
  const roseShape = buildRoseShape(28, 6, 6);
  const roseGlow = [{value: 0.2}, {value: 0.1}];
  const roseMaterial = [RED, WHITE].map((colour, number) => buildPetalMaterial(colour.clone(), roseGlow[number]));
  const surgeList = [buildSurge(0xff1c30), buildSurge(0xff3448)];
  const makeRose = (material) => (wide) => {
    const rose = new THREE.Mesh(roseShape, material);
    rose.scale.setScalar(wide);
    rose.userData.size = wide;
    return rose;
  };
  const stagList = [0, 1].map((number) => {
    const stag = buildStag(random, {muscle: number ? 0x171a24 : 0x140e14, steel: number ? 0xb4c2da : 0x8e96b0, tip: number ? 0xf4faff : 0xecdce4, surge: surgeList[number],
      iris: number ? "#5cc8ff" : "#ff8a20", buildRose: makeRose(roseMaterial[number])});
    ring.add(stag.group);
    return stag;
  });
  const heart = buildHeart(random);
  ring.add(heart.group);

  // the one giant the two become: larger, with a second pair of antlers, roses of both colours
  let giantSurge = null;
  const buildGiantStag = () => {
    giantSurge = buildSurge(0x66a8ff);
    let made = 0;
    const stag = buildStag(random, {muscle: 0x141826, steel: 0x9fb0d4, tip: 0xf4faff, surge: giantSurge, iris: "#bfe8ff", buildRose: (wide) => makeRose(roseMaterial[(made += 1) % 2])(wide)});
    const pivot = new THREE.Vector3(5.8, 14.8, 0);
    const second = new THREE.Group();
    second.position.copy(pivot);
    const antlers = new THREE.Mesh(stag.antlers.geometry, stag.antlers.material);
    antlers.position.copy(pivot).negate();
    second.add(antlers);
    second.rotation.z = 0.75;
    second.scale.set(0.85, 0.85, 1.5);
    stag.onBone("head", second);
    const group = new THREE.Group();
    group.add(stag.group);
    stag.group.position.set(2.5, 0, 0);                  // so that his middle stands over the heart
    stag.group.scale.setScalar(2.5);
    group.rotation.y = -Math.PI / 2 + 0.85;
    const rear = (share, beat) => {
      const paw = Math.sin(beat.t * 7);
      const feetAt = HOOVES.map(([x, z], leg) => (leg < 2 ? [x + share * (1.6 + paw * (leg ? -0.7 : 0.7)), share * (4.4 + paw * (leg ? -1 : 1)), z, share] : [x, 0, z * 1.25, 0]));
      stag.pose({pitch: share * 0.6, lift: share * 2.3 - 0.2, neck: mix(-0.35, 0.12, share), nod: mix(-0.3, -0.45, share), tail: share * 0.6, feetAt});
      giantSurge.uTime.value = beat.t;
      giantSurge.uFront.value = beat.age * 34 - 1;
      giantSurge.uPower.value = beat.pulse;
      giantSurge.uBlaze.value = 0;
    };
    return {group, rear};
  };
  const extremes = buildExtremes(random, picked.includes("giant") ? buildGiantStag() : null, picked);
  scene.add(extremes.group);

  // 4. Roses, vines, petals, sparks, snow
  const hedge = buildHedge(random);
  const strongList = pulseList.filter((pulse, number) => number % 4 === 0 && pulse.t > 4 && pulse.s > 0.45);
  const racers = buildRacers(random, strongList);
  const burstList = strikeList.map(({t, hard}, number) => ({t, x: strikeSpot[number][0], y: LOCK_HIGH + 2, z: strikeSpot[number][1], count: hard ? 90 : 26, speed: hard ? 18 : 10, red: 0.7, size: 0.45}));
  for (const event of eventList) burstList.push({t: event.hit, x: 0, y: event.name === "giant" ? 30 : 12, z: 0, count: 260, speed: 34, red: 0.7, size: 0.5});
  burstList.sort((one, two) => one.t - two.t);
  const petals = buildPetals(random, burstList);
  const sparkList = strikeList.flatMap(({t, hard}, number) => {
    const at = {t, x: strikeSpot[number][0], y: LOCK_HIGH + 0.6, z: strikeSpot[number][1]};
    const small = {...at, colour: "#ffd9a8", count: hard ? 190 : 60, speed: hard ? 30 : 17, life: hard ? 1.1 : 0.7, size: hard ? 0.5 : 0.32};
    return hard ? [small, {...at, colour: "#ff5a20", count: 90, speed: 18, life: 1.4, size: 0.4}] : [small];
  });
  const sparks = buildSparks(sparkList, random, {drag: 1.6, fall: 10});
  const guests = buildGuests();
  const steam = buildSteam(160);
  steam.uniforms.uTint.value.setRGB(0.2, 0.25, 0.34);
  const snowDust = buildSteam(900);                  // snow that the hooves and the sliding slopes throw up
  const mist = buildMist(80);
  const birds = buildBirds(random);
  const halo = buildHalo();
  // the torn snow and scratched ice where their hooves came down
  const tracks = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x05060c, transparent: true, opacity: 0.55, depthWrite: false}), 260);
  const chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0xaebbd4, roughness: 0.6, flatShading: true}), 900);
  for (const mesh of [tracks, chips]) mesh.frustumCulled = false;
  ring.add(hedge.group, racers.group, petals.group, sparks, guests.group, steam.mesh, snowDust.mesh, birds.mesh, halo.mesh, tracks, chips);
  scene.add(mist.mesh);
  const seedList = Array.from({length: 1000}, () => [random(), random(), random()]);

  // 5. The views: a new one with every move, so a cut falls on a blow
  const VIEWS = ["circle", "wide", "lock", "above", "circle", "hoof", "heart", "lock", "moon", "wide", "above", "circle", "stone"];
  const CALM_VIEWS = ["lock", "heart", "circle", "above"];       // no eye: forehead to forehead the other one's antlers stand before it
  let bag = [];
  const draw = () => {
    if (!bag.length) bag = VIEWS.map((name) => [chance(), name]).sort().map(([, name]) => name);
    return bag.shift();
  };
  const cutList = [0, 4.2, 8.1, ...fight.moveList.map((move) => move.t)];
  for (const event of eventList) cutList.push(event.from, event.to);
  cutList.sort((one, two) => one - two);
  let calmCount = 0;
  let last = "";
  const shotList = cutList.filter((t, number) => !number || t - cutList[number - 1] > 0.8).map((t, number) => {
    const shot = {t, side: chance() < 0.5 ? -1 : 1, who: chance() < 0.5 ? 0 : 1, turn: chance()};
    if (number < 3) return {...shot, name: ["moon", "wide", "circle"][number]};
    let name = isClose(t + 0.5) ? CALM_VIEWS[(calmCount += 1) % CALM_VIEWS.length] : draw();
    if (name === last) name = draw();
    last = name;
    // a small guest runs through every third far view
    const guest = (name === "wide" || name === "circle") && chance() < 0.4 ? (chance() < 0.5 ? "fox" : "deer") : null;
    return {...shot, name, guest};
  });
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];
  console.log(`thorns views: ${shotList.map((shot) => `${shot.t.toFixed(1)} ${shot.name}`).join(", ")}`);

  // What each extreme effect leaves on the ring until the song ends: cracks, charred flakes or fallen thorns
  const hash = (k) => (((Math.sin(k * 12.9898) * 43758.5453) % 1) + 1) % 1;
  const traces = eventList.map((event, number) => {
    const cracked = event.name === "lake" || event.name === "giant";
    const count = cracked ? 9 * 12 : event.name === "heart" ? 420 : 110;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({color: cracked ? 0x05060a : event.name === "heart" ? 0x0b0708 : 0x3a2415, roughness: 0.9}), count);
    const part = new THREE.Object3D();
    const tip = [0, 0];
    let way = 0;
    for (let k = 0; k < count; k += 1) {
      const seed = number * 1000 + k;
      if (cracked) {
        // nine jagged cracks running out from under the heart, thinner towards their ends
        if (k % 12 === 0) {
          way = (k / 12) * 0.698 + hash(seed) * 0.4;
          [tip[0], tip[1]] = [Math.cos(way) * 3, Math.sin(way) * 3];
        }
        const turn = way + (hash(seed + 1) - 0.5) * 1.5;
        const long = 1.4 + hash(seed + 2) * 0.9;
        part.position.set(tip[0] + Math.cos(turn) * long * 0.5, 0.2, tip[1] + Math.sin(turn) * long * 0.5);
        part.rotation.set(0, -turn, 0);
        part.scale.set(long * 1.12, 0.1, 0.75 * (1 - (k % 12) / 13));
        tip[0] += Math.cos(turn) * long;
        tip[1] += Math.sin(turn) * long;
      } else {
        const [turn, far] = [hash(seed) * 6.283, 4 + Math.sqrt(hash(seed + 1)) * 15];
        part.position.set(Math.cos(turn) * far, 0.26, Math.sin(turn) * far);
        part.rotation.set(0, hash(seed + 2) * 6.283, 0);
        if (event.name === "heart") part.scale.set(0.3 + hash(seed + 3) * 0.8, 0.14, 0.3 + hash(seed + 4) * 0.6);
        else part.scale.set(1.2 + hash(seed + 3) * 2.6, 0.22, 0.22);
      }
      part.updateMatrix();
      mesh.setMatrixAt(k, part.matrix);
    }
    mesh.visible = false;
    scene.add(mesh);
    return {mesh, from: event.to - 1};
  });

  // 6. The stags: the fight says where their foreheads are, how they hold themselves and where their hooves stand
  const browSpot = new THREE.Vector3();
  const lerpAngle = (from, to, share) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

  // `mod`: what an extreme effect does to them
  function placeStags(t, state, mod, event) {
    const beat = beatAt(t);
    const nod = beat.power * Math.exp(-beat.age * 7);
    stagList.forEach((stag, i) => {
      const own = state.stags[i];
      let values = {...own.values};
      let [ax, az] = own.anchor;
      let {yaw, headTurn} = own;
      let y = null;
      let leaping = 0;
      let feet = fight.hooves(t, i);
      // apart and up: the heart is breaking between them
      const back = mod.stagBack ?? 0;
      const rear = Math.max(values.rear, mod.stagRear ?? 0);
      ax -= Math.cos(yaw) * back;
      az += Math.sin(yaw) * back;
      if (back > 0) {
        const share = clamp(back / 4);
        values.neck = mix(values.neck, 0.1, share);
        values.nod = mix(values.nod, -0.2, share);
        values.pitch = mix(values.pitch, 0.6 * (mod.stagRear ?? 0), share);
        values.lift = mix(values.lift, 2.4 * (mod.stagRear ?? 0) - 0.3, share);
        headTurn *= 1 - share;
      }
      // the cathedral: they stand braced forehead to forehead under it and do not turn
      if (event?.name === "antlers") {
        const hold = smooth(event.from, event.from + 1.5, t) * smooth(event.to, event.to - 1.5, t);
        const at = fight.read(event.from).theta + i * Math.PI;
        const strain = Math.sin(t * 17 + i * 2) * 0.12 * nod;
        ax = mix(ax, -Math.cos(at) * (0.9 - strain), hold);
        az = mix(az, Math.sin(at) * (0.9 - strain), hold);
        yaw = lerpAngle(yaw, at, hold);
        headTurn *= 1 - hold;
        values.neck = mix(values.neck, -0.9, hold);
        values.nod = mix(values.nod, -0.45, hold);
        values.lift = mix(values.lift, -1.1 - nod * 0.4, hold);
        values.pitch = mix(values.pitch, -0.08, hold);
        values.brace = mix(values.brace, 1, hold);
        values.twist *= 1 - hold;
        if (hold > 0.5) feet = null;
      }
      // the broken lake: from plate to plate, and at the peak both leap to the middle and meet in the air
      if (mod.leap) {
        const since = beat.number - findPulse(event.from);
        const step = Math.floor(since / 2);
        const inStep = ((since % 2) + clamp(beat.age / 0.5)) / 2;
        const flight = clamp((inStep - 0.4) / 0.6);
        const angle = i * Math.PI + 0.6 + (step + flight * flight * (3 - 2 * flight)) * 1.25;
        const meet = smooth(event.hit - 1.1, event.hit - 0.1, t) * smooth(event.hit + 1.2, event.hit + 0.3, t);
        const share = mod.leap;
        const home = angle + Math.PI;
        ax = mix(ax, mix(Math.cos(angle) * 8, -Math.cos(home) * 0.9, meet), share);
        az = mix(az, mix(-Math.sin(angle) * 8, Math.sin(home) * 0.9, meet), share);
        yaw = lerpAngle(yaw, lerpAngle(angle + Math.PI, fight.read(event.hit).theta + i * Math.PI, meet), share);
        leaping = share * Math.max(Math.sin(Math.PI * flight), meet);
        y = share * mix(2.4 + Math.sin(Math.PI * flight) * 9, 8.5, meet);
        values.neck = mix(values.neck, mix(-0.3, -0.85, meet), share);
        values.nod = mix(values.nod, mix(-0.2, -0.42, meet), share);
        values.pitch = mix(values.pitch, mix(Math.sin(Math.PI * 2 * flight) * 0.3, 0.12, meet), share);
        headTurn *= 1 - share;
        if (share > 0.5) feet = null;
      }
      const breath = Math.sin(t * 2.2 + i);
      const body = {lift: values.lift - nod * 0.2 * (1 - rear), pitch: values.pitch, arch: values.arch, neck: values.neck - nod * 0.06, nod: values.nod + nod * 0.05,
                    yaw: headTurn, twist: values.twist, bend: values.bend, lag: values.lag, tail: nod * 0.5, breath};
      const ahead = (leg) => [HOOVES[leg][0] - (leg > 1 ? values.brace * 1.8 : 0), 0, HOOVES[leg][1] * (1 + (leg > 1 ? values.brace * 0.35 : 0)), 0];
      // first stand him with the body so, then move him until his forehead is where it belongs, then set his hooves
      stag.group.position.set(0, 0, 0);
      stag.group.rotation.y = yaw;
      stag.pose({...body, feetAt: [0, 1, 2, 3].map(ahead)});
      browSpot.copy(stag.headSpot(BROW));
      const high = y ?? clamp((LOCK_HIGH - browSpot.y) * 0.7, -1.2, 1.2) * clamp(state.locked) * (1 - rear);
      // once the heads are apart the body stands by itself, or a head thrown up would drag it across its planted hooves
      const free = clamp(Math.max(rear * 3, values.back / 1.2, back));
      const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
      stag.group.position.set(ax - mix(browSpot.x, cos * 9, free), high, az - mix(browSpot.z, -sin * 9, free));
      const feetAt = [0, 1, 2, 3].map((leg) => {
        const front = leg < 2;
        let [x, up, z, fold] = ahead(leg);
        if (feet) {
          const [dx, dz] = [feet[leg].x - stag.group.position.x, feet[leg].z - stag.group.position.z];
          [x, z] = [clamp(dx * cos - dz * sin, x - 4.5, x + 4.5), dx * sin + dz * cos];
          up = -high + feet[leg].up * 1.8;
          fold = feet[leg].up * (front ? 0.9 : 0.5);
        }
        if (leaping > 0) {
          x = mix(x, HOOVES[leg][0] + (front ? 1.8 : -2.2), leaping);
          up = mix(up, front ? 3.6 : 2.2, leaping);
          fold = mix(fold, front ? 0.9 : 0.3, leaping);
        }
        if (front && rear > 0.02) {
          const paw = Math.sin(t * 9 + leg * 3 + i);
          x = mix(x, HOOVES[leg][0] + 1.6 + paw * 0.8, rear);
          up = mix(up, 4.6 + paw * 1.1, rear);
          fold = mix(fold, 1, rear);
        }
        return [x, up, z, fold];
      });
      stag.pose({...body, feetAt});
      stag.group.visible = !mod.stagsGone;
    });
  }

  // 7. The camera
  const eye = camera.position;
  const look = new THREE.Vector3();
  const forward = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3(), away = new THREE.Vector3(), point = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  // Stand in the direction `azimuth`, `high` from the middle of `pointList`, just so far that all of them are in the picture
  function fit(pointList, azimuth, high, fov, room = 1.08) {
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
    const least = groundAt(eye.x, eye.z) + 1.2;
    if (eye.y < least) eye.y = least;
  }

  const headPoints = (number) => [[5.3, 23.3, 3.9], [5.3, 23.3, -3.9], [3, 21.8, 3.6], [3, 21.8, -3.6], [8.2, 17.6, 0], [8.9, 12.3, 0], [4.8, 12.3, 0]].map((spot) => stagList[number].headSpot(spot));
  const bodyPoints = (number) => [[-6.3, 10.3, 0], [-5.2, 0, 1.4], [3.2, 0, -1.4], [-1, 11.2, 0]].map((spot) => stagList[number].group.localToWorld(new THREE.Vector3(...spot)));
  const bothHeads = () => [...headPoints(0), ...headPoints(1)];
  // What a view of the pair must hold: the heart whole, and both stags; a tall picture may lose their hindquarters, never a head
  const mainPoints = () => (isTall ? [...bothHeads(), ...HEART_BOX] : [...bothHeads(), ...bodyPoints(0), ...bodyPoints(1), ...HEART_BOX]);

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
      // a lens that looks up steps back level, or the snow would stop it before the antlers fit
      if (forward.y > 0) forward.setY(0).normalize();
      if (span > 1) eye.addScaledVector(forward, -(span - 1) * distance * 0.8);
      const least = groundAt(eye.x, eye.z) + 1.2;       // never under the snow
      if (eye.y < least) eye.y = least;
    }
  }

  const STONE_AT = [-13, 13];
  world.stone.group.position.set(STONE_AT[0], groundAt(...STONE_AT) - 0.15, STONE_AT[1]);
  world.stone.group.rotation.y = -0.55;       // its name faces outward, to the lens

  // Give me the direction nearest to `azimuth` from which neither stag hides the other: at most 0.8 off the line that shows them side by side.
  // `firstTheta`, the pair's turn when the view began, picks the side of the ring, so the lens never jumps to the other side within a view.
  function seeBothFrom(azimuth, theta, firstTheta) {
    const sideOn = theta + Math.round((azimuth - firstTheta) / Math.PI) * Math.PI;
    return sideOn + THREE.MathUtils.clamp(azimuth - sideOn, -0.8, 0.8);
  }

  // Each view moves: `run` 0 to 1 over its time
  function placeView(shot, t, run, state) {
    const s = shot.side;
    const drift = (run - 0.5) * s;
    const {theta} = state;
    let fov = isTall ? 56 : 40;
    const name = shot.name;
    if (name === "circle") {
      // walking round with them, so the wheel is seen against a turning valley
      const angle = theta + s * 0.35 + drift * 1.1;
      eye.set(Math.sin(angle) * 38, isTall ? 17 : 5 + shot.turn * 5, Math.cos(angle) * 38);
      look.set(0, 10, 0);
      fitFromHere(mainPoints(), fov, 1.07 - run * 0.04);
    } else if (name === "wide") {
      fit(mainPoints(), seeBothFrom(s * 0.5 + drift * 0.6, theta, fight.read(shot.t).theta), isTall ? 0.3 : 0.2, fov, 1.14 - run * 0.08);
    } else if (name === "above") {
      // straight down on the wheel
      fov = isTall ? 56 : 42;
      fit([...mainPoints(), ...bodyPoints(0), ...bodyPoints(1)], s * 0.4 + drift * 0.3, 1.42, fov, 1.08 - run * 0.06);
    } else if (name === "moon") {
      fov = isTall ? 58 : 46;
      fit([...mainPoints(), new THREE.Vector3(0, isTall ? 33 : 28, 0)], -0.05 + drift * 0.14, -0.03, fov, (isTall ? 1.12 : 1.34) - run * 0.14);
    } else if (name === "lock") {
      fov = isTall ? 46 : 34;
      fit(bothHeads(), theta + s * (0.15 + drift * 0.6), -0.06 + run * 0.16, fov, 1.08 - run * 0.05);
    } else if (name === "hoof") {
      // low behind a hind hoof that tears the snow, both heads above
      fov = isTall ? 66 : 54;
      const foot = fight.hooves(t, shot.who)[2];
      const far = Math.hypot(foot.x, foot.z) || 1;
      // off to the side of him, so his rump does not stand between the lens and the heads
      eye.set(foot.x + (foot.x / far) * 8 - (foot.z / far) * s * 13, 1.6, foot.z + (foot.z / far) * 8 + (foot.x / far) * s * 13);
      look.set(0, 9, 0);
      fitFromHere([...bothHeads(), new THREE.Vector3(foot.x, 0.3, foot.z)], fov, 1.05);
    } else if (name === "stone") {
      fov = isTall ? 60 : 46;
      const stone = world.stone.group.position;
      // beside the stone, so it never covers the heart; a narrow tall picture looks past it from nearer its own line and from higher
      eye.copy(stone).multiplyScalar(1.4 - run * 0.08).add(point.set(isTall ? 4 : 8, 0, 4));
      eye.y = isTall ? 12 : 2.2;
      look.set(0, 9, 0);
      const sides = [-2.3, 2.3].flatMap((across) => [0, 4.6].map((up) => new THREE.Vector3(across, up, 0).applyAxisAngle(UP, world.stone.group.rotation.y).add(stone)));
      fitFromHere([...mainPoints(), ...sides], fov, 1.06);
    } else if (name === "heart") {
      // under their chins: the heart large, the two faces above it
      fov = isTall ? 62 : 48;
      const angle = theta + s * (0.3 + run * 0.4);
      eye.set(Math.sin(angle) * 19, 2.2 + run * 1.6, Math.cos(angle) * 19);
      look.set(0, 7, 0);
      fitFromHere([...HEART_BOX, ...bothHeads()], fov, 1.06);
    } else if (name === "eye") {
      fov = isTall ? 44 : 28;
      const stag = stagList[shot.who];
      look.copy(stag.headSpot(EYE));
      const sideways = stag.headSpot([EYE[0], EYE[1], 3]).sub(look).normalize();
      const k = sideways.z >= 0 ? 1 : -1;
      look.copy(stag.headSpot([EYE[0], EYE[1], EYE[2] * k]));
      const out = stag.headSpot([EYE[0] + 0.6 - run * 0.4, EYE[1] - 0.25, EYE[2] * k + 4.8 * k]);
      eye.copy(out).sub(look).multiplyScalar(1.45 - run * 0.35).add(look);
    }
    return fov;
  }

  // The effect's own view, pulled back and widened for a tall picture
  function placeEventView(event, age, high, turned) {
    const view = extremes.view(event.name, age, event.long, high);
    look.set(...view.look);
    eye.set(...view.eye);
    if (turned) {
      eye.applyAxisAngle(UP, turned);
      look.applyAxisAngle(UP, turned);
    }
    if (isTall) eye.sub(look).multiplyScalar(1.22).add(look);
    eye.y = Math.max(eye.y, groundAt(eye.x, eye.z) + 3);       // never under the snow
    return view.fov + (isTall ? 18 : 0);
  }

  // The small guest of a view runs across the picture, before the heart and between the stags' legs
  const guestMiddle = new THREE.Vector3(), guestWay = new THREE.Vector3(), rimTint = new THREE.Color();
  function placeGuest(shot, t) {
    guestMiddle.set(eye.x, 0, eye.z).normalize().multiplyScalar(6.5);
    guestWay.set(eye.z, 0, -eye.x).normalize().multiplyScalar(shot.side);
    guests.show(shot.guest ?? null, t - shot.t, guestMiddle, guestWay, rimTint.copy(world.sky.uniforms.uGlow.value).multiplyScalar(1.6));
  }

  // 8. Breath, snow, tracks, mist
  function showSteam(t) {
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

  const place = new THREE.Object3D();
  // Snow from below: thrown where a hoof comes down or drives, lying torn where they have walked, and sliding down the slopes after a hard blow
  function showSnow(t, state, isDown) {
    let track = 0;
    let chip = 0;
    for (const print of isDown ? fight.prints(t) : []) {
      const fade = smooth(22, 14, print.age);
      const drive = state.stags[print.i].values.brace;
      place.position.set(print.x, 0.07 + (print.number % 7) * 0.002, print.z);
      place.rotation.set(0, Math.atan2(-print.z, print.x) + Math.PI / 2, 0);
      place.scale.set((0.55 + Math.min(1.6, print.far * 0.3)) * fade + 0.001, 1, 0.5 * fade + 0.001);
      place.updateMatrix();
      if (track < 260) tracks.setMatrixAt(track++, place.matrix);
      if (print.age > 0.75) continue;
      for (let k = 0; k < 9 && chip < 900; k += 1) {
        const [a, b, c] = seedList[(print.number * 13 + print.i * 101 + print.leg * 29 + k) % 1000];
        const out = print.age * (2.5 + b * 5) * (1 + drive);
        place.position.set(print.x + Math.cos(a * 6.283) * out, 0.2 + print.age * (5 + c * 6) - 13 * print.age * print.age, print.z + Math.sin(a * 6.283) * out);
        place.rotation.set(a * 9 + t * 5, b * 9, 0);
        place.scale.setScalar(Math.max(0.001, (0.1 + c * 0.22) * (1 - print.age / 0.75)));
        place.updateMatrix();
        chips.setMatrixAt(chip++, place.matrix);
      }
      for (let k = 0; k < 6; k += 1) {
        const [a, b, c] = seedList[(print.number * 7 + print.leg * 41 + print.i * 211 + k) % 1000];
        const out = (1 - Math.exp(-print.age * 4)) * (0.8 + b * 2.4);
        snowDust.write(print.x + Math.cos(a * 6.283) * out, 0.3 + c * out * 0.6, print.z + Math.sin(a * 6.283) * out, (0.45 + print.age * (1.4 + c)) * (1 + drive * 0.6), print.age / 0.75, a + print.leg);
      }
    }
    tracks.count = track;
    chips.count = chip;
    tracks.instanceMatrix.needsUpdate = true;
    chips.instanceMatrix.needsUpdate = true;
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
    snowDust.uniforms.uTint.value.setRGB(0.3, 0.34, 0.46);
    snowDust.finish(t);
  }

  // Ragged mist at the height of their chests, only on the far side, so it stands behind the heads
  const other = new THREE.Color();
  function showMist(t) {
    const toEye = Math.hypot(eye.x, eye.z) || 1;
    for (let number = 0; number < 70; number += 1) {
      const [a, b, c] = seedList[(number * 7 + 3) % 1000];
      const turn = a * Math.PI * 2 + t * (0.012 + c * 0.02);
      const far = 24 + b * 52;
      const [x, z] = [Math.cos(turn) * far, Math.sin(turn) * far];
      if ((x * eye.x + z * eye.z) / far / toEye > 0.15) continue;
      mist.write(x, 4.8 + c * 4.5, z, 4.5 + b * 8, c * 0.35, a * 3);
    }
    mist.uniforms.uTint.value.copy(world.mist).lerp(other.setRGB(0.3, 0.34, 0.42), 0.45);
    mist.finish(t);
  }

  function showMood(t, event, eventMood, pulse) {
    let from = MOOD_FROM.findLastIndex(([start]) => start <= t);
    const [start, name] = MOOD_FROM[Math.max(0, from)];
    let previous = MOOD_FROM[Math.max(0, from - 1)][1];
    let now = name;
    let share = smooth(start, start + 1.4, t);
    if (event) {
      previous = name;
      now = eventMood;
      share = smooth(event.from, event.from + 1.2, t) * smooth(event.to, event.to - 1, t);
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
    key.intensity = mix(one.keyPower, two.keyPower, share) * (1 + pulse * 0.16) * 1.2;
    colourInto(rim.color, "rim");
    rim.intensity = 3.4 + pulse * 2.4;
    rim.position.set(-48, 6.5, -8);       // grazing, so only the drifts' flanks take its colour and the snow stays grey
    colourInto(hemisphere.color, "sky");
    colourInto(hemisphere.groundColor, "ground");
    scene.environment = environmentDict[share > 0.5 ? now : previous];
    scene.environmentIntensity = 0.85 + pulse * 0.2;
    world.flakes.uTime.value = t;
    world.flakes.uStorm.value = uniforms.uStorm.value;
    world.flakes.uHigh.value = size.y;
  }

  const flameColour = new THREE.Color();
  const localEye = new THREE.Vector3();
  return {draw(t, now) {
    const beat = beatAt(t);
    const pulse = beat.power * Math.exp(-beat.age * 6.5);
    const event = eventAt(t);
    const age = event ? t - event.hit + EXTREME_PEAK[event.name] : 0;
    const shot = shotAt(t);
    const nextShot = shotList[shotList.indexOf(shot) + 1];
    const run = clamp((t - shot.t) / ((nextShot?.t ?? song.seconds) - shot.t));
    ring.position.y = 0;                      // all is laid out on the ground; the ring is lifted at the end

    // 1. What an effect does
    let mod = {};
    if (event) mod = extremes.play(event.name, age, event.long, {t, pulse, age: beat.age, number: beat.number});
    else extremes.hide();
    showMood(t, event, mod.mood, pulse);

    // 2. The stags
    const state = fight.read(t);
    placeStags(t, state, mod, event);
    const fire = mod.burn ?? 0;
    const struck = strikeList.findLast((strike) => strike.t <= t);
    const strikeGlow = struck ? Math.exp(-(t - struck.t) * 4) * (struck.hard ? 1 : 0.55) : 0;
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
      stag.eyeMaterial.emissiveIntensity = (state.calm && !event ? 0.35 : 0.9) + pulse * 1.3 + fire * 2;       // half dimmed while they nuzzle
    });

    // 3. The heart and what runs from it
    const blaze = mod.blaze ?? smooth(52, 56, t) * 0.12;
    heart.show(t, {beat: pulse, squeeze: beat.power * Math.exp(-beat.age * 9) - Math.sin(clamp(beat.age * 5) * Math.PI) * 0.25 * beat.power, blaze: clamp(blaze), burst: 0});
    const heartScale = mod.heartScale ?? 1;
    heart.group.scale.setScalar(heartScale);
    heart.group.position.set(0, HEART_AT.y + (mod.heartHigh ?? (mod.lakeGone ? 3.5 : 0)), 0);
    heart.group.visible = !mod.heartGone && !mod.stagsGone;
    heartLight.position.set(0, heart.group.position.y + 0.3, 0);
    heartLight.intensity = heart.group.visible ? 10 + pulse * 55 + blaze * 50 : 0;
    heartLight.color.set(0xff1a30).lerp(other.set(0xff7a20), blaze);
    world.lake.mesh.visible = !mod.lakeGone;
    const lake = world.lake.uniforms;
    for (let back = 0; back < 3; back += 1) {
      const item = pulseList[beat.number - back];
      const since = item ? t - item.t : 9;
      lake.uFront.value[back] = since * 17 + 2.5;
      lake.uPower.value[back] = item && since >= 0 ? item.s * Math.exp(-since * 2.1) : 0;
    }
    lake.uBase.value = 0.1 + pulse * 0.25 + blaze * 0.5;

    // 4. The camera
    const high = mod.ringHigh ?? 0;
    const view = event ? event.name : shot.name;
    const turned = event?.name === "antlers" ? fight.read(event.from).theta : 0;
    extremes.group.rotation.y = turned;
    const fov = event ? placeEventView(event, age, high, turned) : placeView(shot, t, run, state);
    localEye.copy(eye).setY(eye.y - high);
    placeGuest(event ? {side: 1, t} : shot, t);
    world.eyeSpot.copy(eye);
    world.stone.group.visible = view === "stone";       // only in its own view, where no edge of the picture cuts it
    surgeList.forEach((surge) => {
      surge.uHazeFrom.value = Math.max(12, eye.distanceTo(look));
      surge.uHaze.value.copy(world.mist).multiplyScalar(0.9);
    });
    if (giantSurge) {
      giantSurge.uHazeFrom.value = 200;
    }
    // close at the locked antlers, and under an effect, one strong light stands behind, and the front light gives way
    const behind = view === "lock" ? 0.8 : view === "giant" || view === "antlers" ? 0.6 : 0;
    if (behind > 0) {
      rim.position.copy(look).sub(eye).setY(0).normalize().multiplyScalar(40).add(look);
      rim.position.y = 9;
      rim.intensity = mix(rim.intensity, 9, behind);
      key.intensity *= 1 - behind * 0.45;
      scene.environmentIntensity *= 1 - behind * 0.3;
    }
    // right at the eye the lamps are turned down, or the near thorns would burn white
    if (view === "eye") {
      key.intensity *= 0.55;
      rim.intensity *= 0.5;
      scene.environmentIntensity *= 0.6;
      bloom.strength = 0.28;
    } else bloom.strength = 0.36 + pulse * 0.18;
    // the roses on the brows would hide the eye that is looked at, and both faces close at the lock
    const isBare = view === "eye" || view === "lock";
    for (const stag of stagList) for (const rose of stag.roseList) rose.visible = !(isBare && rose.position.y < 18.6);
    // the light at the locked foreheads, and the ring of a hard blow
    const brow = stagList[0].headSpot(BROW).add(stagList[1].headSpot(BROW)).multiplyScalar(0.5);
    const locked = !event && view !== "eye" && view !== "heart" && view !== "above" ? clamp(state.locked) : 0;
    halo.show(brow, localEye, locked * (0.06 + strikeGlow * 0.6 + (view === "lock" ? 0.14 + pulse * 0.2 : 0)), !event && struck?.hard ? t - struck.t : -1,
              other.copy(world.sky.uniforms.uGlow.value).lerp(flameColour.set(0xfff0e0), 0.5));
    birds.mesh.visible = view !== "eye" && !mod.stagsGone;
    birds.show(t, stagList.map((stag) => stag.headSpot(CROWN)));
    let shake = mod.shake ?? 0;
    if (!event && struck && view !== "eye") shake += Math.exp(-(t - struck.t) * 7) * (struck.hard ? 0.55 : 0.2);
    eye.x += Math.sin(t * 43) * shake;
    eye.y += Math.sin(t * 57 + 1) * shake;
    camera.up.copy(UP);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.7) * 0.012 + Math.sin(t * 37) * shake * 0.02);
    camera.fov = fov * (1 - pulse * 0.032);       // every beat pushes the picture in
    world.sky.dome.position.copy(eye);
    petals.show(t, localEye, view === "heart" || event ? [] : stagList.map((stag) => stag.headSpot([6.5, 15, 0])), view === "lock" ? eye.distanceTo(look) + 3 : 0);
    hedge.group.visible = view !== "eye" && !mod.lakeGone;
    hedge.show((share) => song.bandAt(t, share), pulse, localEye, smooth(1, 9, t), isTall || view === "above" ? 0.35 : 0.84,        // a tall picture has room for roses below
               view === "stone" ? other.copy(world.stone.group.position).lerp(eye, 0.12) : null);
    racers.group.visible = !mod.lakeGone && !mod.stagsGone;
    racers.show(t);
    sparks.show(t);
    showSteam(t);
    steam.mesh.visible = view !== "heart" && !mod.stagsGone;
    showSnow(t, state, !mod.lakeGone && !mod.stagsGone && event?.name !== "antlers");
    showMist(t);
    mist.mesh.visible = !high;

    // 5. Light of the blows and the effects
    flashLight.position.set(...(mod.flashAt ?? [brow.x, brow.y + 1, brow.z]));
    flashLight.color.set(mod.flashColour ?? 0xffa050);
    flashLight.intensity = (mod.flash ?? 0) * 130 + (event || view === "eye" ? 0 : strikeGlow * 90);
    bloom.strength -= (mod.flash ?? 0) * 0.1 + fire * 0.06;
    ring.position.y = high;
    flashLight.position.y += high;
    key.position.set(52, 24 + high, 26);
    key.target.position.y = 6 + high;

    for (const {mesh, from} of traces) mesh.visible = t >= from && !mod.lakeGone && !mod.ringHigh;
    stage.render(t, pulse * 0.22 + (mod.flash ?? 0) * 0.35);
  }};
}
