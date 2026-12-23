// A colossal fighting bull of black glazed porcelain over a steel heart stands alone on a white salt plain. Every strong beat hits him with
// something, a new thing in each part of the song; porcelain flies off, the steel heart shows, and molten gold fills every crack, so he is black
// at the start and polished gold at the end. Long cracks run from his hooves to the horizon and gold stands up in them band by band (the equalizer). In the loudest parts he charges
// through a row of towers, holds a tearing earth together, and at the last peak takes everything at once and roars the sky clear.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {buildFireballs} from "../kit/arsenal.js";
import {buildBlows, KINDS, POWERS, stormSpot} from "../kit/bull-blows.js";
import {buildPath} from "../kit/bull-path.js";
import {buildBullBody, buildBullUniforms, HEART, HOLES} from "../kit/bull-body.js";
import {EYE, EYE_WAY, NOSTRIL} from "../kit/bull-shape.js";
import {buildTowers, buildWave} from "../kit/bull-events.js";
import {buildCyclone} from "../kit/bull-cyclone.js";
import {blendPose, chargePose, gaitPose, holdPose, hookPose, hitPose, knockPose, LEG_LONG, roarPose, stampPose, standPose, WALK_REACH, WALK_STANCE, walkPose} from "../kit/bull-poses.js";
import {buildChasm, buildCracks, buildForeground, buildGuests, buildLeftovers, buildPlain, buildSaltTowers, buildSky, buildSlabs, mixMood, readMood} from "../kit/bull-world.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const SHARE = 0.92;             // of the loudest part: what counts as a peak
const JOIN_S = 6;               // peaks nearer than this are one
const LEAST_S = 6.5;            // a peak shorter than this has no time for an event
const KEPT = 2;
const STORM_S = 9;              // from its start to the peak's end; it begins on the next beat, so over 8 seconds are left
const EVENT_S = 8.3;            // no event is shorter than this
const GATHER_BEATS = 8;         // in the storm the seven come in one after another, and on this beat they break on him together
const RUN = 13.33;              // units a second of the charge: as far as a standing hoof moves back under him, so none slips
const CALM = 0.6;               // a part quieter than this gets long views and a guest
const NOSE = 11.4;
const WALK_END = 12.6;          // the opening walk stops here, before the first blow
const WALK_STRIDE = 3.6;        // seconds a stride
const PAW_EVERY = 5.4;
const HEAL_S = 3;
const UP = new THREE.Vector3(0, 1, 0);

// Where a blow can land: a place on the standing bull and the bone that carries it
const TARGETS = [[1.6, 9.5, 3.0, "chest"], [-1.0, 8.6, 2.4, "spine"], [3.4, 10.2, 2.6, "chest"], [-4.9, 9.0, 2.0, "hips"], [2.8, 13.0, 1.0, "chest"],
                 [5.4, 10.4, 2.7, "neck1"], [-5.6, 7.8, 2.5, "hips"], [3.2, 7.4, 3.2, "chest"], [1.0, 6.6, 2.7, "chest"], [-2.6, 10.6, 1.3, "spine"],
                 [3.4, 4.6, 3.1, "fUp"], [-5.0, 5.8, 2.6, "rThigh"], [9.2, 9.2, 1.7, "head"], [7.0, 9.4, 1.9, "neck2"]];
// The first holes open onto the heart and ribs
const HOLE_SPOTS = [[1.6, 8.3, 3.0, 1.75], [0.0, 9.5, -2.7, 1.4], [3.0, 8.2, -2.9, 1.25], [-1.2, 8.8, 2.4, 1.2], [1.5, 7.0, -2.8, 1.05], [-5.0, 8.9, 1.9, 1.0],
                    [2.8, 12.2, 1.5, 1.1], [-4.7, 9.2, -2.1, 1.1], [5.3, 10.3, 2.6, 0.95], [-2.6, 10.4, -1.5, 1.0]];
// Where a blow meets his horns
const HORN_SPOT = [11.0, 11.4, 2.6];

// The points that must stay in a picture that shows all of him, and those of his head
const BODY_POINTS = [["head", 11.0, 6.9, 0], ["head", 12.05, 13.8, 2.7], ["head", 12.05, 13.8, -2.7], ["chest", 2.8, 14.4, 0], ["hips", -8.7, 10.2, 0], ["tail4", -10, 3.6, 0],
                     ["fHoofL", 4.4, 0, 2.7], ["fHoofR", 4.4, 0, -2.7], ["rHoofL", -6.4, 0, 2.3], ["rHoofR", -6.4, 0, -2.3], ["chest", 3.8, 4.5, 0],
                     ["head", 10.2, 11.05, 3.6], ["head", 10.2, 11.05, -3.6]];
const HEAD_POINTS = [["head", 11.05, 6.9, 0], ["head", 12.05, 13.8, 2.7], ["head", 12.05, 13.8, -2.7], ["head", 10.2, 11.05, 3.6], ["head", 10.2, 11.05, -3.6], ["jaw", 8.6, 6.3, 0], ["neck2", 6.6, 12.0, 0]];

function findPeaks(song) {
  const joined = [];
  for (const span of song.findExtremeSpans(SHARE)) {
    if (joined.length && span.from - joined.at(-1).to < JOIN_S) joined.at(-1).to = span.to;
    else joined.push({...span});
  }
  const peakOf = ({from, to}) => Math.max(...song.parts.filter((part) => part.t >= from - 0.1 && part.t < to).map((part) => part.level));
  return joined.filter(({from, to}) => to - from >= LEAST_S).sort((one, two) => peakOf(two) - peakOf(one)).slice(0, KEPT).sort((one, two) => one.from - two.from);
}

export function buildBull({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 40, glow: 0.42, glowRadius: 0.5, glowFrom: 0.86, tallWider: 1.45, contrast: 0.3, contactShade: 0.9});
  const {scene, camera, isTall} = stage;
  camera.far = 1500;
  const size = renderer.getSize(new THREE.Vector2());

  const pulseList = song.buildPulse();
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.45;
    return {number, share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const pulseAfter = (t) => pulseList.find((pulse) => pulse.t >= t)?.t ?? t;
  const partAt = (t) => song.parts.findLastIndex((part) => part.t <= t);
  const lastLoud = song.parts.findLastIndex((part) => part.level > 0.4);
  const endAt = song.parts[lastLoud + 1]?.t ?? song.seconds - 6;
  const startAt = song.parts.find((part) => part.level > 0.45)?.t ?? 10;

  // 1. The extreme events: in the first peak a charge or the torn earth, in the second the other one, and at its end the storm
  const peakList = findPeaks(song);
  const order = random() < 0.5 ? ["charge", "split"] : ["split", "charge"];
  const eventList = [];
  peakList.forEach((peak, number) => {
    const isLast = number === peakList.length - 1;
    const loudest = song.parts.filter((part) => part.t > peak.from + 5 && part.t < peak.to - 3).sort((one, two) => two.level - one.level)[0];
    const hasStorm = isLast && peak.to - peak.from > LEAST_S + STORM_S;
    const storm = hasStorm ? pulseAfter(Math.min(loudest?.t ?? Infinity, peak.to - STORM_S)) : Math.max(peak.to, pulseAfter(peak.from + EVENT_S));
    eventList.push({kind: order[number % 2], from: pulseAfter(peak.from - 0.1), to: storm});
    if (hasStorm) eventList.push({kind: "storm", from: storm, to: peak.to});
  });
  const eventAt = (t) => eventList.find(({from, to}) => t >= from && t < to);
  const charge = eventList.find(({kind}) => kind === "charge");
  const split = eventList.find(({kind}) => kind === "split");
  const storm = eventList.find(({kind}) => kind === "storm");
  const firstStorm = storm ? pulseList.findIndex((pulse) => pulse.t >= storm.from - 0.01) : -1;
  const hitAt = storm ? pulseList[firstStorm + GATHER_BEATS].t : Infinity;
  const roarAt = hitAt + 0.45;

  // 2. The blows: on every fourth beat where the song is loud, every eighth where it is calm, and a new thing in each part
  const blowList = [];
  let bag = [];
  let part = -1;
  let kind = null;
  let lastBlow = -9;
  let countInPart = 0;
  pulseList.forEach(({t, s}, number) => {
    if (t < startAt - 0.2 || t > endAt - 0.8 || eventList.some((event) => t > event.from - 0.9 && t < event.to + 0.9)) return;
    const here = partAt(t + 0.1);
    const gap = song.parts[here].level < CALM ? 7.2 : 3.6;
    if (here !== part) {
      part = here;
      if (!bag.length) bag = KINDS.map((name) => [random(), name]).sort().map(([, name]) => name);
      kind = bag.shift();
      countInPart = 0;
    }
    if (t - lastBlow < gap * 0.92) return;
    lastBlow = t;
    countInPart += 1;
    blowList.push({t, kind: countInPart % 3 ? kind : "ball", strength: clamp(s), number});      // every third one is the wrecking ball
  });
  if (storm) KINDS.forEach((name, turn) => blowList.push({t: hitAt + turn * 0.015, arrive: pulseList[firstStorm + turn].t, turn, kind: name, strength: 1, isStorm: true}));
  blowList.sort((one, two) => one.t - two.t);
  blowList.forEach((blow, number) => {
    blow.side = blow.isStorm ? (number % 2 ? 1 : -1) : random() < 0.62 ? 1 : -1;
    // the storm breaks on his middle and hind end, so that his head stays in sight as they all land
    const spots = blow.isStorm ? TARGETS.filter(([x]) => x < 2) : TARGETS;
    const [x, y, z, bone] = spots[(number * 5 + Math.floor(random() * 3)) % spots.length];
    const name = ["fUp", "rThigh"].includes(bone) ? `${bone}${blow.side > 0 ? "L" : "R"}` : bone;
    blow.spot = new THREE.Vector3(x, y, z * blow.side);
    blow.bone = name;
    blow.way = new THREE.Vector3((random() - 0.3) * 0.5, 0.18, blow.side).normalize();
    blow.size = (0.55 + blow.strength * 0.6) * (blow.isStorm ? 2.1 : 1);      // the storm's seven are giants
    blow.seed = random();
  });

  // every third wrecking ball he meets himself: his horns hook it back up where it came from
  blowList.filter((blow) => blow.kind === "ball" && !blow.isStorm).forEach((blow, number) => {
    blow.isMet = number % 3 === 2;
    if (!blow.isMet) return;
    const [x, y, z] = HORN_SPOT;
    blow.spot.set(x, y, z * blow.side);
    blow.way.set(0.25, 0.18, blow.side).normalize();
    blow.bone = "head";
  });

  // 3. The holes that open, one after another, and where their first blows strike: the heavy ones, spread over the song
  const heavyList = blowList.filter((blow) => !blow.isStorm && !blow.isMet && POWERS[blow.kind] >= 1.9);
  const breakList = heavyList.length >= HOLES ? heavyList : blowList.filter((blow) => !blow.isStorm && !blow.isMet);
  const holeList = HOLE_SPOTS.map(([x, y, z, radius], number) => {
    const blow = breakList[Math.floor((number * breakList.length) / HOLES)];
    if (!blow.isStorm) {
      blow.spot.set(x, y, z);
      blow.side = Math.sign(z);
      blow.way.set(0.12, 0.18, blow.side).normalize();
      blow.bone = x > 0.5 ? "chest" : x > -3 ? "spine" : "hips";
    }
    return {t: blow.t, spot: new THREE.Vector3(x, y, z), radius};
  });

  const uniforms = buildBullUniforms();
  const bull = buildBullBody(uniforms);
  scene.add(bull.group);

  // Where cracks have reached each point of the glaze, and when
  const spots = bull.skin.geometry.attributes.position;
  const crackList = bull.skin.geometry.attributes.aCrack;
  const point = new THREE.Vector3();
  for (let index = 0; index < spots.count; index += 1) {
    point.fromBufferAttribute(spots, index);
    let found = 1e5;
    for (const blow of blowList) {
      const away = point.distanceTo(blow.spot);
      const wobble = Math.sin(point.x * 1.7 + blow.seed * 9) * Math.sin(point.y * 1.9 + blow.seed * 4) * 0.8;
      if (!blow.isMet && away + wobble < 1.2 + blow.size * 1.2 + (POWERS[blow.kind] - 1) * 0.45) found = Math.min(found, blow.t + Math.max(away + wobble, 0) / 7);
    }
    crackList.setX(index, found);
  }

  // 4. The place
  const sky = buildSky();
  const plain = buildPlain();
  plain.group.rotation.y = Math.PI / 2;           // the tear runs along him
  const chasm = buildChasm(plain.uniforms, random);
  const cracks = buildCracks(random);
  const slabs = buildSlabs(random);
  const saltTowers = buildSaltTowers(random);
  scene.add(saltTowers);
  const leftovers = buildLeftovers(random);
  const guests = buildGuests(random);
  const foreground = buildForeground(random);
  scene.add(foreground.group);
  const sightBody = new THREE.Vector3();
  const sightHead = new THREE.Vector3();
  const wave = buildWave();
  const cyclone = buildCyclone(random);
  scene.add(cyclone.group);
  scene.add(sky.dome, plain.group, chasm.group, cracks.group, slabs.group, leftovers, guests.group, wave.group);
  const pool = new THREE.CircleGeometry(30, 160);       // a sheet with a ragged shore
  for (let index = 1; index < pool.attributes.position.count; index += 1) {
    const [x, y] = [pool.attributes.position.getX(index), pool.attributes.position.getY(index)];
    const turn = Math.atan2(y, x);
    const reach = 1 + Math.sin(turn * 3 + 1) * 0.16 + Math.sin(turn * 7) * 0.09 + Math.sin(turn * 17 + 2) * 0.035;
    pool.attributes.position.setXY(index, x * reach, y * reach);
  }
  const mirror = new Reflector(pool, {textureWidth: size.x / 2, textureHeight: size.y / 2, color: 0xd4d8e0, clipBias: 0.003});
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0.2;
  scene.add(mirror);

  // The charge: towers in his path, each bursting on a beat, and a row of them behind
  const runAt = (t) => (charge && t >= charge.from && t < charge.to ? RUN * (t - charge.from) - 70 : 0);
  const towerList = [];
  if (charge) {
    const beatList = pulseList.filter(({t}) => t > charge.from + 0.8 && t < charge.to - 0.2).filter((_, number) => number % 2 === 0);
    beatList.forEach(({t}, number) => {
      towerList.push({x: runAt(t) + NOSE + 1, z: (number % 2 ? 1.6 : -1.6), t, seed: random(), high: 34 + random() * 14});
      // behind him three rows that fold and fall toward the lens one after another, and one far row before him
      for (let row = 0; row < 3; row += 1) towerList.push({x: runAt(t) + 4 + random() * 9, z: -23 - row * 14 - random() * 4, t: t + 0.25 + row * 0.5, seed: random(), high: 34 + random() * 26 + row * 8});
      towerList.push({x: runAt(t) + 16 + random() * 8, z: 46 + random() * 8, t: t + 0.9, seed: random(), high: 30 + random() * 20});
    });
  }
  const towers = buildTowers(towerList, random);
  scene.add(towers.group);
  const extraList = towerList.filter((tower) => Math.abs(tower.z) < 5).flatMap((tower) => [
    {shards: [tower.t, new THREE.Vector3(tower.x - 1, 9, tower.z), new THREE.Vector3(0.6, 0, 0.4), 10, 0.9]},
    // the dust stands up to both sides of his way, so it never hides his head
    ...Array.from({length: 2}, (_, number) => ({dust: [tower.t + number * 0.02, tower.x + 3 + random() * 5, 1 + random() * 3, (number % 2 ? 1 : -1) * (7 + random() * 3), 1.0 + random() * 0.9, 1.0,[8 + random() * 10, 2, (number % 2 ? 1 : -1) * (5 + random() * 8)]]}))]);
  if (charge) {
    for (const {t} of pulseList) {
      if (t < charge.from || t > charge.to) continue;
      for (let number = 0; number < 5; number += 1) extraList.push({dust: [t + number * 0.03, runAt(t) - 8 + random() * 9, 0.3, (number % 2 ? 1 : -1) * (2.4 + random() * 2), 0.6 + random() * 0.8, 0.9, [-6 - random() * 6, 2.5, (random() - 0.5) * 7]]});
    }
  }
  // 5. His way over the plain between the blows, and the poses. `isCalm`: without what the blows do to him, for the camera
  const path = buildPath({stopList: blowList.filter((blow) => !blow.isStorm).map((blow) => ({t: blow.t, rest: POWERS[blow.kind] >= 1.9 ? 1.1 : 0.7})), levelAt: (t) => song.parts[Math.max(0, partAt(t))].level,
    isHeld: (t) => eventList.some((event) => t > event.from - 0.5 && t < event.to + 0.3), beatLong: (pulseList.at(-1).t - pulseList[0].t) / (pulseList.length - 1), from: startAt, to: endAt - 0.4, seconds: song.seconds, random});
  const poseAt = (t, isCalm = false) => {
    const beat = beatAt(t);
    const nod = beat.power * Math.exp(-beat.age * 7) * smooth(startAt - 1, startAt, t) * smooth(endAt + 0.5, endAt - 0.5, t);
    let pose = standPose(t);
    pose.head -= nod * 0.07;
    pose.neck -= nod * 0.035;
    pose.y = -nod * 0.08;
    // the opening: he comes on at a slow walk, and stops where the fight will be
    if (t < WALK_END + 0.9) {
      const phase = t / WALK_STRIDE;
      const speed = (2 * LEG_LONG * Math.sin(WALK_REACH)) / (WALK_STANCE * WALK_STRIDE);
      // over the last moment the pace runs out, and legs and body come to rest together
      const rest = smooth(WALK_END - 0.3, WALK_END + 0.9, t);
      const walked = Math.min(t, WALK_END - 0.3) + (clamp((t - WALK_END + 0.3) / 1.2) * (1 - clamp((t - WALK_END + 0.3) / 1.2) / 2)) * 1.2;
      pose = blendPose({...walkPose(phase), x: speed * (walked - (WALK_END + 0.3))}, pose, rest);
    } else {
      const step = path.at(t);
      if (isCalm) return {...standPose(0), x: eventAt(t) ? 0 : path.softAt(t)};
      if (step.much > 0) pose = blendPose(pose, gaitPose(step.gait, step.phase), clamp(step.much * 1.6));
      // while nothing reaches him he paws the ground, one fore hoof and then the other, his head going down with it
      const turn = (t - WALK_END) / PAW_EVERY;
      const share = (t - WALK_END - Math.floor(turn) * PAW_EVERY) / 1.5;
      const isFree = t > WALK_END + 1.5 && step.much === 0 && t < endAt - 1 && !eventAt(t) && !eventAt(t + 2) && !blowList.some((blow) => t > blow.t - 1.3 && t < blow.t + 1.8);
      if (isFree && share < 1) {
        const much = Math.sin(share * Math.PI) ** 0.5;
        const stroke = (share * 2) % 1;
        const side = Math.floor(turn) % 2;
        pose.legs = [0, 1, 2, 3].map((number) => (number === side ? [(0.42 - 0.75 * stroke) * much, (0.5 + 0.7 * Math.sin(stroke * Math.PI)) * much * (stroke < 0.55 ? 0.6 : 1), 0, 0] : [0, 0, 0, 0]));
        pose.head -= much * 0.12;
        pose.neck -= much * 0.1;
      }
    }
    for (const blow of blowList) {
      const age = t - blow.t;
      if (age < -0.95 || age > 2.6 || blow.isStorm) continue;
      if (blow.isMet) {
        const hook = hookPose(age, blow.side);
        for (const [key, value] of Object.entries(hook)) pose[key] = (pose[key] ?? 0) + value;
        continue;
      }
      if (age < 0) { pose = blendPose(pose, {...pose, neck: pose.neck - 0.1, head: pose.head - 0.08}, smooth(-0.5, -0.05, age)); continue; }
      const power = POWERS[blow.kind] * (0.8 + blow.size * 0.2);
      const hit = knockPose(age, power, blow.side);
      for (const [key, value] of Object.entries(hit)) {
        if (key !== "legs") pose[key] = (pose[key] ?? 0) + value;
      }
      // his legs belong to the blow until he goes on
      pose.legs = blendPose(pose, hit, smooth(0, 0.05, age) * smooth(1.35, 0.85, age)).legs;
      const stamp = smooth(0.8, 1.0, age) * smooth(1.25, 1.1, age);
      if (stamp > 0 && path.at(t).much < 0.05) pose = blendPose(pose, {...pose, ...stampPose(stamp, blow.number % 2 ? 0 : 1)}, clamp(stamp * 1.3));
    }
    const event = eventAt(t);
    if (t > WALK_END + 0.9) pose.x = event ? 0 : path.xAt(t);
    if (charge && t >= charge.from && t < charge.to) {
      const stride = (beat.number + beat.share) / 2;
      pose = {...chargePose(stride), x: runAt(t)};
    }
    if (split && t >= split.from - 0.3 && t < split.to) {
      const much = smooth(split.from - 0.3, split.from + 1.2, t) * smooth(split.to, split.to - 0.35, t);
      // he strains against it with his whole weight: a slow tremor and a heave on every beat, no rattling
      const shake = Math.sin(t * 7.3) * 0.18 + beat.power * Math.exp(-beat.age * 5) * 0.8;
      pose = blendPose(pose, holdPose(1, shake), much);
    }
    if (storm && event === storm) {
      const brace = smooth(storm.from, storm.from + 0.6, t) * smooth(roarAt - 0.1, roarAt - 0.5, t);
      pose = blendPose(pose, {...standPose(0), neck: -0.3, head: -0.3, y: -0.4}, brace);
      pose = blendPose(pose, roarPose(1, t), smooth(roarAt - 0.3, roarAt + 0.1, t) * smooth(storm.to, storm.to - 0.6, t));
      const force = t >= hitAt ? smooth(0, 0.07, t - hitAt) * Math.exp(-(t - hitAt) * 4) : 0;
      if (force > 0.01) pose = blendPose(pose, {...pose, ...hitPose(1.5 * force, 1)}, clamp(force * 1.6));
    }
    // at the end he breathes once
    if (t > endAt) {
      const breath = Math.sin(clamp((t - endAt - 2) / 2.6) * Math.PI);
      pose = blendPose(pose, {...standPose(0), breath: breath * 1.8, neck: 0.05 + breath * 0.07, head: breath * 0.08, jaw: 0.02, tail: 0, turn: 0, tailSide: 0}, smooth(endAt, endAt + 1.2, t));
    }
    pose.beat = beat.power * Math.exp(-beat.age * 6);
    if (t > endAt) pose.x = path.xAt(t);

    return pose;
  };

  // Where each blow finds him: he may be running then. What flies lives in places of his way, and that way is laid under each picture anew
  for (const blow of blowList) {
    blow.x = blow.isStorm ? 0 : path.xAt(blow.t);
    bull.pose(poseAt(blow.t - 0.005));
    blow.at = blow.isStorm ? blow.spot : bull.where(blow.bone, blow.spot, new THREE.Vector3());
  }
  const flying = new THREE.Group();
  const flownList = blowList.map((blow) => ({...blow, spot: blow.at}));
  const blows = buildBlows(flownList, random, {listEvent: extraList, isTall});
  flying.add(blows.group);
  scene.add(flying);

  // Steam from his nostrils, more when he works hard
  const steamList = [];
  const nose = new THREE.Vector3();
  for (let number = 2; number < pulseList.length; number += 1) {
    const {t} = pulseList[number];
    const isHard = Boolean(eventAt(t));
    if (number % (isHard ? 3 : 4) || eventAt(t)?.kind === "charge") continue;
    bull.pose(poseAt(t));
    for (const z of [-0.45, 0.45]) {
      bull.where("head", new THREE.Vector3(NOSTRIL.x + 0.1, NOSTRIL.y, z * 1.1), nose);
      const way = bull.where("head", new THREE.Vector3(NOSTRIL.x + 1.4, NOSTRIL.y - 1.2, z * 2.8), new THREE.Vector3()).sub(nose);
      for (let puff = 0; puff < 5; puff += 1) {
        steamList.push({t: t + puff * 0.06, x: nose.x + way.x * (0.25 + puff * 0.25), y: nose.y + way.y * (0.25 + puff * 0.25), z: nose.z + way.z * (0.25 + puff * 0.25), size: 0.12 + puff * 0.17, life: 0.55 + puff * 0.1, seed: random(), cold: 1,
                        move: [way.x * 1.1, way.y * 0.8 + 0.4, way.z * 1.1]});
      }
    }
  }
  const steam = buildFireballs(steamList, {most: 40, mist: [0.3, 0.3, 0.36], clear: 4});
  flying.add(steam);

  // 6. The light: one sun or moon with long shadows, the sky's own light, and the sky mirrored in the glaze
  const hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 34, bottom: -34, near: 20, far: 220});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  const rimLight = new THREE.DirectionalLight(0xffffff, 1.5);
  const strike = new THREE.PointLight(0xffb45a, 0, 45, 1.5);
  const belowLight = new THREE.PointLight(0xff7a1a, 0, 60, 1.2);
  scene.add(hemi, sun, sun.target, rimLight, rimLight.target, strike, belowLight);
  scene.fog = new THREE.FogExp2(0xffffff, 0.0026);

  // What the sky is in each part: never the same twice in a row
  const cycle = ["violet", "red", "night", "green", "blue", "red", "violet", "night", "green"];
  let turnNumber = 0;
  let lastMood = "dawn";
  const moodList = [];
  song.parts.forEach(({t, level}, number) => {
    let name;
    if (t >= endAt - 0.1) name = "gold";
    else if (t < startAt - 0.1) name = "dawn";
    else if (level < 0.5) name = lastMood === "blue" ? "dawn" : "blue";
    else {
      name = cycle[turnNumber++ % cycle.length];
      if (name === lastMood) name = cycle[turnNumber++ % cycle.length];
    }
    lastMood = name;
    moodList.push({t: number ? t : 0, name});
    const next = song.parts[number + 1]?.t ?? song.seconds;
    if (next - t > 18 && t < endAt) moodList.push({t: t + (next - t) / 2, name: (lastMood = cycle[turnNumber++ % cycle.length])});
  });
  // each extreme event has a sky that no calm part has: the torn earth a furnace red, the charge magenta, the storm sulphur
  for (const [event, name] of [[split, "rift"], [charge, "rush"], [storm, "storm"]]) {
    if (!event) continue;
    moodList.sort((one, two) => one.t - two.t);
    const after = moodList.findLast((item) => item.t < event.to + 0.2)?.name ?? "blue";
    for (let number = moodList.length - 1; number >= 0; number -= 1) if (moodList[number].t > event.from - 0.2 && moodList[number].t < event.to + 0.2) moodList.splice(number, 1);
    moodList.push({t: event.from, name});
    // what follows gets its own sky back; where another event follows at once, it brings its own
    if (!eventList.some((other) => Math.abs(other.from - event.to) < 0.3)) moodList.push({t: event.to, name: ["rift", "rush", "storm"].includes(after) ? "blue" : after});
  }
  moodList.sort((one, two) => one.t - two.t);
  const moodDict = Object.fromEntries([...new Set(moodList.map(({name}) => name))].map((name) => [name, readMood(name)]));
  const generator = new THREE.PMREMGenerator(renderer);
  const envDict = Object.fromEntries(Object.entries(moodDict).map(([name, mood]) => {
    const room = new THREE.Scene();
    const dome = buildSky();
    dome.show({...mood, ground: mood.ground.clone().lerp(new THREE.Color(0xffffff), 0.12)}, 0, 0, 0);
    room.add(dome.dome);
    // two soft bright panels, so the glaze has something to shine with
    for (const [x, y, z, wide, colour, power] of [[-260, 200, 220, 190, mood.rim, 1.6], [300, 90, -120, 130, mood.sun, 1.3]]) {
      const panel = new THREE.Mesh(new THREE.CircleGeometry(wide / 2, 32), new THREE.MeshBasicMaterial({color: colour.clone().multiplyScalar(power), side: THREE.DoubleSide}));
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      room.add(panel);
    }
    return [name, generator.fromScene(room, 0.02, 1, 900).texture];
  }));
  const moodAt = (t) => {
    const number = moodList.findLastIndex((item) => item.t <= t);
    const here = moodList[number];
    const before = moodList[number - 1] ?? here;
    const share = number ? smooth(here.t - 0.05, here.t + 0.9, t) : 1;
    return {mood: share < 1 ? mixMood(moodDict[before.name], moodDict[here.name], share) : moodDict[here.name], name: share < 0.5 ? before.name : here.name};
  };

  // 7. The views
  const viewList = buildViews();
  function buildViews() {
    const list = [];
    const bags = {};
    const draw = (name, choices) => {
      if (!bags[name]?.length) bags[name] = choices.map((choice) => [random(), choice]).sort().map(([, choice]) => choice);
      return bags[name].shift();
    };
    const add = (t, view, more = {}) => list.push({t, view, side: random() < 0.5 ? -1 : 1, lean: random(), ...more});
    add(0, "far", {side: 1, opening: true});
    add(pulseAfter(5.5), "eye", {side: 1});
    add(pulseAfter(7.1), "profile", {side: 1, guest: "birds"});      // the close eye holds at most about 2 s
    const spanList = [{from: pulseAfter(14.2), to: endAt}];
    for (const event of eventList) {
      const last = spanList.pop();
      spanList.push({from: last.from, to: event.from}, {from: event.to, to: last.to});
    }
    const kinds = ["strike", "mid", "strike", "strike", "far", "mid"];
    const beatOf = (when) => pulseList.findIndex((pulse) => pulse.t >= when - 0.02);
    let closeNext = false;
    let heavySeen = 0;
    let place = 0;
    let guestBag = [];
    let lastView = "";
    for (const span of spanList) {
      let t = span.from;
      while (t < span.to - 1.2) {
        const isCalm = song.parts[partAt(t + 0.1)].level < CALM;
        const number = pulseList.findIndex((pulse) => pulse.t >= t);
        // a picture starts four beats before a blow and ends after it, so the blow is seen coming and seen landing, and never falls on a cut
        const blow = blowList.find((item) => !item.isStorm && item.t >= t - 0.05 && item.t < t + 3.2);
        const next = blowList.find((item) => !item.isStorm && item.t > (blow ? blow.t + 0.1 : t + 2.4) && item.t < span.to);
        const isBroken = blow && !blow.isMet && POWERS[blow.kind] >= 1.9;
        let end = pulseList[number + (isCalm ? 14 : 8)]?.t ?? span.to;
        if (next) end = Math.min(end, pulseList[beatOf(next.t) - 4]?.t ?? end);
        // after every third heavy blow the picture goes close to what it broke
        const goesClose = isBroken && !closeNext && heavySeen++ % 3 === 0;
        if (blow && goesClose) end = Math.min(end, pulseList[beatOf(blow.t) + 2]?.t ?? end);
        // a close picture ends before the next blow is on its way, since nobody would see it come
        if (closeNext && blow) end = Math.min(end, pulseList[beatOf(blow.t) - (blow.kind === "ball" ? 4 : 3)]?.t ?? end);
        if (end < t + 0.85) end = pulseList[number + (closeNext ? 2 : 3)]?.t ?? span.to;
        if (end > span.to - 1.4) end = span.to;
        const group = closeNext || (!blow && place % 3 === 1) ? "close" : blow && isBroken ? "strike" : kinds[place % kinds.length];
        place += 1;
        const holes = holeList.filter((hole) => hole.t < t).length;
        const choices = {close: ["crack", ...(holes ? ["heart"] : []), "crack", "head", "eye"], mid: ["profile", "front", "low", "rear", "quarter"], far: ["far", "wide", "star"], strike: ["strike", "strike-low", "strike-behind", "strike", "strike-high"]}[group];
        let view = closeNext ? "crack" : blow?.kind === "ball" ? "swing" : draw(group, choices);
        if ((view === lastView && view !== "swing") || (view === "heart" && !holes)) view = draw(group, choices);
        if (view === "heart" && !holes) view = "crack";
        closeNext = Boolean(goesClose);
        lastView = view;
        if (view === "eye") end = Math.min(end, pulseList[number + 4]?.t ?? end);
        let guest = null;
        if (group !== "close" && view !== "star") {
          if (!guestBag.length) guestBag = ["birds", "devils", "tree", "water", "rain"].map((name) => [random(), name]).sort().map(([, name]) => name);
          if (isCalm || random() < 0.35) guest = guestBag.shift();
          if (guest === "water" && !["profile", "quarter", "front", "wide"].includes(view)) view = "quarter";
        }
        add(t, view, {guest, ...(blow ? {side: blow.side} : {})});
        t = end;
      }
    }
    for (const event of eventList) {
      const names = event.kind === "charge" ? ["run-side", "run-head", "run-way", "run-under", "run-high", "run-head", "run-side", "run-way"]
        : event.kind === "split" ? ["split-front", "split-deep", "split-high", "split-side", "split-deep", "split-back", "split-head", "split-front"] : [];
      if (event.kind === "storm") {
        for (const [at, view] of [[event.from, "storm-gather"], [hitAt - 0.42, "storm-slam"], [roarAt, "storm-head"], [roarAt + 0.8, "storm-wave"], [roarAt + 2.1, "storm-stand"]]) {
          if (at < event.to - 0.5) add(at, view, {side: 1});
        }
        continue;
      }
      const long = event.to - event.from;
      const count = Math.max(4, Math.min(8, Math.round(long / 1.9)));
      for (let number = 0; number < count; number += 1) add(number ? pulseAfter(event.from + (long / count) * number - 0.2) : event.from, names[number]);
    }
    add(endAt, "end-front", {side: 1});
    add(pulseAfter(endAt + 3.2), "eye", {side: 1});
    add(pulseAfter(endAt + 4.6), "end-far", {side: 1});

    return list.sort((one, two) => one.t - two.t);
  }

  const points = Array.from({length: 40}, () => new THREE.Vector3());
  const toward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const above = new THREE.Vector3();
  const look = new THREE.Vector3();
  const away = new THREE.Vector3();
  const eye = camera.position;

  // Puts the camera where all the points are in the picture: `azimuth` in degrees from his nose round to his left side, `high` degrees up
  function frame(list, azimuth, high, {fov = 40, fill = 0.86, shift = 0} = {}) {
    camera.fov = fov;
    const tanV = Math.tan(((isTall ? Math.min(95, fov * 1.45) : fov) * Math.PI) / 360);
    const tanH = tanV * camera.aspect;
    const [a, h] = [(azimuth * Math.PI) / 180, (high * Math.PI) / 180];
    toward.set(Math.cos(a) * Math.cos(h), Math.sin(h), Math.sin(a) * Math.cos(h));
    right.crossVectors(UP, toward).normalize();
    above.crossVectors(toward, right);
    list.forEach(([name, x, y, z], number) => (name ? bull.where(name, away.set(x, y, z), points[number]) : points[number].set(x, y, z)));
    look.set(0, 0, 0);
    for (let number = 0; number < list.length; number += 1) look.add(points[number]);
    look.divideScalar(list.length);
    let far = 0;
    for (let round = 0; round < 4; round += 1) {
      far = 0;
      for (let number = 0; number < list.length; number += 1) {
        away.copy(points[number]).sub(look);
        far = Math.max(far, away.dot(toward) + Math.max(Math.abs(away.dot(right)) / (tanH * fill), Math.abs(away.dot(above)) / (tanV * fill)));
      }
      let [lowX, highX, lowY, highY] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let number = 0; number < list.length; number += 1) {
        away.copy(points[number]).sub(look);
        const deep = far - away.dot(toward);
        const [x, y] = [away.dot(right) / deep, away.dot(above) / deep];
        [lowX, highX, lowY, highY] = [Math.min(lowX, x), Math.max(highX, x), Math.min(lowY, y), Math.max(highY, y)];
      }
      look.addScaledVector(right, ((lowX + highX) / 2) * far).addScaledVector(above, ((lowY + highY) / 2) * far);
    }
    eye.copy(look).addScaledVector(toward, far);
    if (eye.y < 0.9) eye.y = 0.9;
    look.y += shift * far * tanV;          // above 0 lets him sit lower in the picture
  }

  function placeCamera(t, shot, length) {
    const share = clamp((t - shot.t) / length);
    const age = t - shot.t;
    const s = shot.side;
    const drift = (share - 0.5) * (shot.lean < 0.5 ? -1 : 1);
    const turned = (azimuth) => (isTall ? azimuth * 0.55 : azimuth);      // a tall picture sees him more from the front
    const run = runAt(t);
    const here = bull.group.position.x;
    camera.up.set(0, 1, 0);
    // a blow comes from the side `s`: the picture holds him and the air it comes through
    const coming = [...BODY_POINTS, [null, here + 2, 10, s * (isTall ? 9 : 15)], [null, here + 1, 0, s * (isTall ? 8 : 12)]];
    switch (shot.view) {
      case "strike": frame(coming, s * (isTall ? 14 : 26) + drift * 12, 4, {fov: 44, fill: 0.88 + share * 0.05, shift: 0.05}); break;
      // the wrecking ball comes down from far up: the picture holds the arc of its last second, seen from low
      // and rushes in with it, so that he fills the picture as it lands
      case "swing": {
        const ball = blowList.find((blow) => blow.kind === "ball" && blow.t > shot.t);
        const near = ball ? smooth(ball.t - 0.32, ball.t + 0.12, t) : 1;
        // a tall picture is narrow: there it stays wide enough for the ball itself, and sees him more from the side it comes from
        const air = [[null, here + 2, 21 - near * 7, s * ((isTall ? 16 : 21) - near * (isTall ? 5 : 13))], [null, here + 1, 0, s * (isTall ? 11 - near * 2 : 13 - near * 6)]];
        frame([...BODY_POINTS, ...air], s * (isTall ? 34 : 26 + shot.lean * 18) + drift * 10, shot.lean < 0.5 ? -7 : 4, {fov: 54 - near * 6, fill: 0.92 - near * 0.04, shift: 0.02});
        break;
      }
      case "strike-low": frame(coming, s * (isTall ? 20 : 34) + drift * 8, -13, {fov: 60, fill: 0.92, shift: 0.02}); break;
      case "strike-high": frame(coming, s * (isTall ? 26 : 50) + drift * 14, 30, {fov: 46, fill: 0.9, shift: 0.02}); break;
      // over his far side, so what strikes comes at the lens
      case "strike-behind": frame(BODY_POINTS, -s * (isTall ? 42 : 62) + drift * 12, 7, {fov: 44, fill: isTall ? 0.84 : 0.74, shift: 0.1}); break;
      case "profile": frame(BODY_POINTS, turned(88 * s) + drift * 16, 5, {fov: 34, fill: 0.86, shift: isTall ? 0.02 : 0.1}); break;
      case "quarter": frame(BODY_POINTS, s * (isTall ? 30 : 48) + drift * 22, 9, {fov: 42, fill: 0.88, shift: 0.06}); break;
      case "front": frame(BODY_POINTS, s * (isTall ? 14 : 22) + drift * 18, 2, {fov: 46, fill: 0.82 + share * 0.05, shift: 0.02}); break;
      case "low": frame(BODY_POINTS, s * (isTall ? 34 : 55) + drift * 14, -12, {fov: 62, fill: 0.9, shift: 0.02}); break;
      case "rear": frame(BODY_POINTS, s * (isTall ? 148 : 132) + drift * 20, 16, {fov: 42, fill: 0.86, shift: 0.08}); break;
      case "far":
        // the first picture holds him large and comes closer; later the same view sets him small in the plain
        if (shot.opening) frame(BODY_POINTS, s * (isTall ? 48 : 70) + drift * 14, 5, {fov: 40, fill: (isTall ? 0.72 : 0.52) + share * 0.14, shift: 0.1});
        else frame(BODY_POINTS, s * 70 + drift * 14, 7, {fov: 40, fill: isTall ? 0.46 : 0.26, shift: 0.14});
        break;
      case "wide": frame(BODY_POINTS, s * (isTall ? 40 : 75) + drift * 30, 24, {fov: 46, fill: isTall ? 0.6 : 0.42, shift: 0.02}); break;
      case "star": {
        const turn = shot.lean * 6 + age * 0.09;
        camera.fov = 46;
        eye.set(here + Math.cos(turn) * 14, (isTall ? 84 : 72) - age * 3, Math.sin(turn) * 14);
        look.set(here, 0, 0);
        camera.up.set(-Math.cos(turn), 0, -Math.sin(turn));
        break;
      }
      case "head": frame(HEAD_POINTS, s * (24 + shot.lean * 30) + drift * 16, -4 + shot.lean * 14, {fov: 32, fill: 0.82 + share * 0.06}); break;
      case "eye": {
        const far = 5.4 - share * 0.7;
        camera.fov = 13.6 - share * 1.6;
        bull.where("head", away.set(EYE.x, EYE.y, s * EYE.z), look);
        bull.where("head", away.set(EYE.x + EYE_WAY.x * far + 0.2, EYE.y + 0.1 + shot.lean * 0.35, s * (EYE.z + EYE_WAY.z * far)), eye);
        break;
      }
      case "crack": {
        const blow = blowList.findLast((item) => item.t < shot.t + 0.6 && !item.isStorm) ?? blowList[0];
        camera.fov = 34;
        bull.where(blow.bone, away.copy(blow.spot), look);
        look.x += drift * 2.6;
        look.y -= drift * 0.8;
        eye.copy(look).add(away.set(2.5 - shot.lean * 5 + drift * 3, 0.6 + shot.lean * 2.4, Math.sign(blow.spot.z) * (8.5 - share * 1.6)));
        break;
      }
      case "heart": {
        const openList = holeList.filter((hole) => hole.t < shot.t + 0.2);
        const hole = openList[Math.floor(shot.lean * openList.length)] ?? holeList[0];
        camera.fov = 40;
        bull.where("chest", away.copy(HEART).lerp(hole.spot, 0.45), look);
        eye.copy(look).add(away.set(1.6 - drift * 3, 0.7, Math.sign(hole.spot.z) * (8.6 - share * 1.2)));
        break;
      }
      case "run-side": frame(BODY_POINTS, turned(80), 4, {fov: 48, fill: 0.7, shift: 0.1}); break;
      case "run-head": frame(HEAD_POINTS, 58 - share * 20, -3, {fov: 46, fill: 0.62}); break;
      case "run-way": frame(BODY_POINTS, 16 - share * 6, -4, {fov: 56, fill: 0.72 + share * 0.12, shift: 0.05}); break;
      case "run-under":
        camera.fov = 72;
        eye.set(run + (isTall ? 1 : -1), 1.3, (isTall ? 14.5 : 11) - share * 1.5);
        look.set(run + 7.5, 7.6, 0);
        break;
      case "run-high": frame(BODY_POINTS, turned(125), 36, {fov: 46, fill: isTall ? 0.9 : 0.64}); break;
      case "split-front": frame(BODY_POINTS, s * (isTall ? 34 : 56) + drift * 14, 32 - share * 6, {fov: 58, fill: isTall ? 0.66 : 0.4, shift: 0.02}); break;
      case "split-deep": {
        // far down in the abyss, looking up at him as at a bridge
        camera.fov = isTall ? 58 : 38;
        eye.set(-1 + drift * 7, -17 + share * 5, s * (31 - share * 3));
        look.set(-1, 3, 0);
        break;
      }
      case "split-high":
        // a tall picture sees him from the side and near, so the abyss runs up and down it and he stays large
        if (isTall) frame(BODY_POINTS, s * 72 + drift * 16, 57, {fov: 52, fill: 0.8});
        else frame([...BODY_POINTS, [null, 19, 0, 17], [null, -21, 0, -17]], s * 68 + drift * 20, 55, {fov: 52, fill: 0.86});
        break;
      case "split-head": frame(HEAD_POINTS, 24 * s + drift * 12, 22, {fov: 46, fill: 0.55}); break;
      case "split-side": frame(BODY_POINTS, s * (isTall ? 62 : 90) + drift * 12, 15, {fov: 56, fill: isTall ? 0.7 : 0.42, shift: 0.1}); break;
      case "split-back": frame(BODY_POINTS, s * (isTall ? 150 : 122) + drift * 12, 30, {fov: 56, fill: isTall ? 0.66 : 0.42}); break;
      case "storm-gather": frame([...BODY_POINTS, ...KINDS.map((_, turn) => [null, ...stormSpot(turn, isTall).toArray()])], 90 - share * 12, 3, {fov: 50, fill: 0.9}); break;
      case "storm-slam": frame(BODY_POINTS, turned(58), -10, {fov: 60, fill: 0.62 + share * 0.2}); break;
      case "storm-head": frame(HEAD_POINTS, 46 - share * 16, -9, {fov: 40, fill: 0.78 + share * 0.08}); break;
      case "storm-wave": frame(BODY_POINTS, turned(68) + share * 22, -3, {fov: 62, fill: isTall ? 0.62 : 0.36, shift: 0.36}); break;
      case "storm-stand": frame(BODY_POINTS, turned(30) + share * 14, -8, {fov: 50, fill: 0.82, shift: 0.1}); break;
      case "end-front": frame(BODY_POINTS, turned(52) - share * 18, 4, {fov: 38, fill: 0.8, shift: 0.06}); break;
      default: frame(BODY_POINTS, turned(78) + share * 8, 5, {fov: 36, fill: isTall ? 0.72 - share * 0.1 : 0.46 - share * 0.1, shift: 0.16}); break;
    }
  }

  // For the checks of the stills loader, after a `draw`. "head": is a point of his head outside a picture of a view that follows him?
  // "solid": how much of the picture is nearer than 3.5 units (a wall or a body in front of the lens)
  const probeTarget = new THREE.WebGLRenderTarget(96, 96);
  const probeSkin = new THREE.MeshBasicMaterial({color: 0x000000, side: THREE.DoubleSide});
  const probeFog = new THREE.Fog(0xffffff, 3.5, 3.51);
  const probePixels = new Uint8Array(96 * 96 * 4);
  let seenView = "";
  function probe(mode) {
    // "hoof": where the soles of the four hooves stand now
    if (mode === "hoof") return [["fHoofL", 3.98, 2.2], ["fHoofR", 3.98, -2.2], ["rHoofL", -6.17, 1.9], ["rHoofR", -6.17, -1.9]].map(([name, x, z]) => bull.where(name, away.set(x, 0, z), point).toArray());
    if (mode === "head") {
      if (["eye", "crack", "heart"].includes(seenView)) return null;
      const fov = camera.fov;
      if (isTall) camera.fov = Math.min(95, fov * 1.45);
      camera.updateProjectionMatrix();
      let most = 0;
      for (const [name, x, y, z] of HEAD_POINTS) {
        bull.where(name, away.set(x, y, z), point).project(camera);
        most = Math.max(most, Math.abs(point.x), Math.abs(point.y), point.z > 1 ? 9 : 0);
      }
      camera.fov = fov;
      camera.updateProjectionMatrix();
      return most > 1 ? [seenView, most.toFixed(2)] : null;
    }
    const hiddenList = [];
    scene.traverse((part) => {
      if (part.visible && (part.isPoints || part.isLine || part.material?.transparent || part.material?.isShaderMaterial || part === mirror || part === plain.group)) {      // the floor is no wall
        part.visible = false;
        hiddenList.push(part);
      }
    });
    const [fog, background] = [scene.fog, scene.background];
    Object.assign(scene, {fog: probeFog, overrideMaterial: probeSkin, background: new THREE.Color(0xffffff)});
    renderer.setRenderTarget(probeTarget);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(probeTarget, 0, 0, 96, 96, probePixels);
    renderer.setRenderTarget(null);
    Object.assign(scene, {fog, overrideMaterial: null, background});
    for (const part of hiddenList) part.visible = true;
    let near = 0;
    for (let index = 0; index < probePixels.length; index += 4) if (probePixels[index] < 128) near += 1;
    const share = near / (96 * 96);
    return share > 0.04 ? [seenView, Math.round(share * 100)] : null;
  }

  // for looking close: `aimed` [eye x y z, target x y z, angle] puts the camera there instead of where the view would
  let aimed = null;
  return {probe, aim(spot) { aimed = spot; }, plan: {events: eventList, blows: blowList.map((blow) => [Number(blow.t.toFixed(2)), blow.kind]), views: viewList.map((view) => [Number(view.t.toFixed(2)), view.view, view.guest ?? ""]), moods: moodList},
    draw(t, now) {
      const beat = beatAt(t);
      const thump = beat.power * Math.exp(-beat.age * 6);
      const number = viewList.findLastIndex((view) => view.t <= t);
      const shot = viewList[number] ?? viewList[0];
      seenView = shot.view;
      const length = (viewList[number + 1]?.t ?? song.seconds) - shot.t;
      const event = eventAt(t);
      const {mood, name} = moodAt(t);
      const ending = smooth(endAt, endAt + 2.5, t);
      // the plain is laid anew under each picture, so that he crosses its middle halfway through; what flies and lies moves with his way
      const laid = event || shot.t < startAt - 1 ? 0 : path.xAt(shot.t + length / 2);
      flying.position.x = -laid;
      flying.updateMatrixWorld(true);

      // 1. The bull
      const pose = poseAt(t);
      if (!event) pose.x -= laid;
      const run = pose.x;
      bull.pose(pose);
      const landed = blowList.reduce((sum, blow) => sum + (blow.isStorm ? 0 : smooth(blow.t, blow.t + 0.6, t)), 0) / Math.max(1, blowList.filter((blow) => !blow.isStorm).length);
      uniforms.uNow.value = t;
      uniforms.uFill.value = mix(landed ** 1.6 * 0.85 +(storm ? smooth(storm.from + 1.6, storm.from + 4, t) * 0.16 : 0), 1.75, smooth(endAt - 0.3, endAt + 1.8, t));
      uniforms.uNight.value = mood.night * (1 - ending);
      uniforms.uRim.value.copy(mood.rim);
      uniforms.uBeat.value = thump;
      uniforms.uWet.value = shot.guest === "rain" ? smooth(shot.t, shot.t + 3, t) : smooth(shot.t + 4, shot.t, t) * (viewList[number - 1]?.guest === "rain" ? 1 : 0);
      let opened = 0;
      for (let index = 0; index < HOLES; index += 1) {
        const hole = holeList[index];
        const radius = hole.radius * smooth(hole.t - 0.01, hole.t + 0.06, t) * (1 - smooth(endAt - 0.2, endAt + HEAL_S * 0.6, t));
        uniforms.uHoles.value[index].set(hole.spot.x, hole.spot.y, hole.spot.z, radius);
        if (radius > 0.1) opened += 1;
      }
      const squeeze = clamp(Math.max(now.kick, thump));
      bull.setHeartLight(opened ? 9 + squeeze * 7 : 0);
      bull.squeeze(squeeze);
      uniforms.uClose.value = shot.view === "eye" ? 1 : 0;
      bull.setEmber(clamp((now.loud - 0.25) * 1.4) * (1 - ending * 0.6));
      uniforms.uNeutral.value = mix(song.parts[partAt(t)].level < CALM || t < startAt ? 0.82 : 0.62, 0.2, ending);

      // 2. The plain, its cracks and what stands in them
      // the earth tears across him: open under him at once, and the two halves keep pulling apart beat by beat
      const torn = split && t >= split.from && t < split.to + 0.2 ? smooth(split.from, split.from + 1.1, t) * smooth(split.to + 0.15, split.to - 0.35, t) : 0;
      plain.uniforms.uBeat.value = thump;
      const recent = blowList.filter((blow) => blow.t <= t && t - blow.t < 1.4).slice(-4);
      plain.uniforms.uRings.value.forEach((ring, index) => {
        const blow = recent[index];
        if (blow) ring.set(-blow.spot.z * 0.3, blow.x - laid + (blow.at.x - blow.x) * 0.3, t - blow.t, 0.7);
        else ring.set(0, 0, -1, 0);
      });
      chasm.show(t, {open: torn, far: torn > 0 ? 9 + smooth(split.from + 0.5, split.to, t) * 11 + thump * 1.3 : 0, beat: thump, from: split?.from ?? 0, eye: camera.position});
      const isRunning = event?.kind === "charge";
      // the second equalizer: in every other calm and loud stretch the slabs take over from the fountains
      const slabTime = [2, 5].includes(partAt(t) % 7) && !event && t > startAt && t < endAt;
      leftovers.visible = !event || event.kind === "storm";
      mirror.visible = shot.guest === "water" && !event;

      // 3. The camera, and then what stands before it
      // it is set by where he would stand with no blow, softly, so that a blow is seen to throw him through the picture
      const isSteady = !event && t > startAt - 0.5 && t < endAt && !["eye", "crack", "heart", "star"].includes(shot.view);
      if (isSteady) {
        const calm = poseAt(t, true);
        bull.pose({...calm, x: calm.x - laid});
      }
      placeCamera(t, shot, length);
      if (isSteady) bull.pose(pose);
      if (aimed) {
        camera.position.set(aimed[0], aimed[1], aimed[2]);
        camera.lookAt(aimed[3], aimed[4], aimed[5]);
        camera.fov = aimed[6];
        camera.clearViewOffset();
        camera.updateProjectionMatrix();
      }
      cracks.show(t, {
        levelAt: (share) => song.bandAt(t, share * 0.92) * (0.75 + thump * 0.45),
        high: (event?.kind === "storm" ? 9 : event ? 12 : slabTime ? 3 : 7 + now.intensity * 5) * smooth(startAt - 6, startAt + 2, t) * (1 - ending) * (shot.view === "star" ? 1.4 : 1),
        beat, night: mood.night, eye: camera.position,
        reach: isRunning || torn > 0.04 ? 0 : 0.25 + 0.75 * smooth(0, startAt + 6, t),
      });
      // nothing of the plain's furniture hangs over the abyss
      cracks.group.visible = slabs.group.visible = torn < 0.04;      saltTowers.visible = torn < 0.04 && !isRunning;
      const isDistant = ["far", "wide", "end-far"].includes(shot.view);
      // a place on the way from the camera to what it looks at: `share` of that way, `off` of half the picture's width to the side
      const before = (share, off, into) => {
        const forward = toward.copy(look).sub(eye).setY(0);
        const far = forward.length() * share;
        forward.normalize();
        const half = far * Math.tan(((isTall ? Math.min(95, camera.fov * 1.45) : camera.fov) * Math.PI) / 360) * camera.aspect;
        // it stands still while the camera goes with him
        return into.set(eye.x - (event ? 0 : run) + forward.x * far - forward.z * off * half, 0, eye.z + forward.z * far + forward.x * off * half);
      };
      guests.show(t, event || aimed ? null :isDistant && !shot.guest ? "birds" : shot.guest, {age: t - shot.t, beat: thump, before, eye, isDistant, opening: shot.opening,
        backAt: (share, side, into) => bull.where(share < 0.3 ? "hips" : share < 0.55 ? "spine" : "chest", away.set(-6.5 + share * 11, share > 0.6 ? 14.8 - (share - 0.6) * 5 : 11.1 + share * 0.9, side * 1.4), into)});
      foreground.show(isDistant && !event, before, shot.side);
      const shakeList = [...blowList.map((blow) => ({t: blow.t, power: POWERS[blow.kind]})), ...blows.thudList.map((thud) => ({t: thud.t, power: thud.power * 0.4}))].filter((blow) => t >= blow.t && t - blow.t < 1.2);
      const jolt = shakeList.reduce((most, blow) => Math.max(most, Math.exp(-(t - blow.t) * 5.5) * blow.power), 0);
      let shake = jolt * 0.42 + (event ? thump * 0.3 : thump * 0.05);
      if (t > roarAt) shake += Math.exp(-(t - roarAt) * 1.3) * 0.8;
      const near = eye.distanceTo(look) / 40;
      eye.x += Math.sin(t * 47) * shake * near;
      eye.y += Math.sin(t * 59 + 1) * shake * near;
      camera.fov *= 1 - thump * 0.02 - Math.min(jolt, 3) * 0.022;
      camera.lookAt(look);
      if (aimed) camera.lookAt(aimed[3], aimed[4], aimed[5]);
      camera.updateMatrixWorld();

      // 4. The sky and the light
      const bolt = blowList.reduce((most, blow) => Math.max(most, blow.kind === "bolt" && t >= blow.t ? Math.exp(-(t - blow.t) * 6) : 0), 0);
      const skyBolt = mood.bolt * Math.max(0, Math.sin(beat.number * 2.7) - 0.6) * 2.5 * Math.exp(-beat.age * 9);
      const isCharge = event?.kind === "charge";      // there the blows' light is low, so his outline and gold stay readable
      const flash = Math.max(bolt * (isCharge ? 0.15 : event?.kind === "storm" ? 0.3 : 1), skyBolt);
      // the wave of the roar rolls the clouds from over him down to the horizon, and a morning sky stands where they were
      const roll = storm && t < storm.to + 1 ? smooth(roarAt + 0.05, roarAt + 2.3, t) : 0;
      sky.show(mood, t, flash, roll, moodDict.gold, storm ? smooth(storm.from - 0.2, storm.from + 0.6, t) * smooth(storm.to + 0.1, storm.to - 0.5, t) : 0);
      sky.dome.position.copy(camera.position);
      scene.environment = envDict[name];
      scene.environmentIntensity = 0.55 + mood.night * 0.1;
      scene.fog.color.copy(mood.low).lerp(mood.top, 0.25);
      plain.uniforms.uLow.value.copy(mood.low);
      plain.uniforms.uTop.value.copy(mood.top);
      plain.uniforms.uNow.value = t;
      plain.uniforms.uDull.value = 1;      // the light's glaring spot on the wet salt would wash out what strikes him
      scene.fog.density = shot.view === "star" ? 0.0012 : isRunning ? 0.004 : 0.0028;
      hemi.color.copy(mood.sky);
      hemi.groundColor.copy(mood.ground);
      hemi.intensity = 0.75 + flash * 0.4 + roll * 0.25;
      // the sun stands behind and beside what is looked at, so he has long shadows and a bright edge
      const facing = Math.atan2(eye.x - look.x, eye.z - look.z);
      const sunSide = mood.way.x > 0 ? 1 : -1;
      const [round, lift] = [facing + sunSide * 1.75, Math.asin(clamp(mood.way.y, 0.2, 0.75))];
      sun.target.position.set(run + 1, 5, 0);
      sun.position.set(Math.sin(round) * Math.cos(lift), Math.sin(lift), Math.cos(round) * Math.cos(lift)).multiplyScalar(100).add(sun.target.position);
      sun.color.copy(mood.sun);
      sun.intensity = mood.power * (0.92 + thump * 0.16);
      rimLight.target.position.copy(sun.target.position);
      rimLight.position.set(Math.sin(facing + Math.PI - 0.5 * sunSide) * 80, 34, Math.cos(facing + Math.PI - 0.5 * sunSide) * 80).add(sun.target.position);
      rimLight.color.copy(mood.rim);
      rimLight.intensity = 1.6 + thump * 0.8;
      const struck = blowList.findLast((blow) => blow.t <= t && t - blow.t < 1);
      strike.intensity = struck ? Math.exp(-(t - struck.t) * 6) * (struck.isStorm ? 45 : struck.kind === "bolt" ? 50 : 45 + POWERS[struck.kind] * 35) * (isCharge ? 0.25 : 1) : 0;
      if (struck) {
        strike.position.copy(struck.at).addScaledVector(struck.way, 3);
        if (!struck.isStorm) strike.position.x -= laid;
      }
      belowLight.position.set(event ? 0 : run, torn > 0.04 ? -7 : 1.2, torn > 0.04 ? 0 : 5);
      belowLight.intensity = torn > 0.04 ? 45 + thump * 60 : mood.night * (1 - ending) * (30 + thump * 70);

      // 5. What flies, after the camera stands, since what is too near it is left out
      towers.show(t, Boolean(isRunning), camera.position, bull.where("chest", away.set(2, 9, 0), sightBody), bull.where("head", away.set(9.6, 9.5, 0), sightHead));
      slabs.show((band) => song.bandAt(t, band) * (0.7 + thump * 0.5), slabTime && shot.view !== "star" ? 1 : 0, camera.position);
      blows.show(t, camera, ["eye", "crack", "heart"].includes(shot.view) ? look : null, isRunning);
      steam.show(t, camera);
      wave.show(t, t - roarAt);
      cyclone.show(t, storm ? storm.from : Infinity, roarAt, camera.position, sightHead);
      renderer.toneMappingExposure = 1;
      stage.bloom.strength = 0.3 + flash * 0.02 + mood.night * 0.08 + (t >= roarAt ? Math.exp(-(t - roarAt) * 2.5) * 0.1 : 0);
      const cut = eventList.reduce((most, item) => Math.max(most, t >= item.from ? Math.exp(-(t - item.from) * 5) : 0, t >= item.to ? Math.exp(-(t - item.to) * 5) : 0), 0);
      stage.render(t, cut * 0.9 + (event ? thump * 0.25 : 0));
    },
  };
}
