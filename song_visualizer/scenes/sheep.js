// "Über den Zaun": the sheep that people count at night have had enough and jump every fence there is. One small black
// sheep first of all, then the flock; the fence grows with the song and builds itself on the snares, and its parts are the
// equalizer. Three times the flock does more: a tower of wool, a flight to the moon, a charge at a wall of signs.
// Every moment is drawn from its own time alone.
import * as THREE from "three";
import {buildEvents} from "../kit/sheep-events.js";
import {ALL, GAP, FENCE_HIGH, buildFences, partHigh, partX} from "../kit/sheep-fences.js";
import {buildCoat, buildFlock, buildLight} from "../kit/sheep-flock.js";
import {buildGuests} from "../kit/sheep-guests.js";
import {LANDS, buildLands} from "../kit/sheep-lands.js";
import {breathe, buildBones, buildJump, buildPose, buildWalk, rest, solve, stand, STAND} from "../kit/sheep-moves.js";
import {BONE, REST} from "../kit/sheep-body.js";
import {SURFACE, buildBlock, buildPost, buildProps} from "../kit/sheep-props.js";
import {SHADOWS, buildGrass, buildGround, buildMist, buildSky} from "../kit/sheep-world.js";
import {buildStage} from "../kit/stage.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LANES = [1.2, -1.2, 2.35, -2.35];
const SHEEP = 60;
const BLACK_EVERY = 12;                // beats between two jumps of the black one
const CUT_BEATS = 4;
const STYLES = ["clear", "bump", "clear", "high", "clear", "flip", "scramble", "thrown"];
const BLACK_STYLES = ["clear", "high", "flip", "bump", "thrown", "high", "scramble"];

export function buildSheep({renderer, song, random, study = ""}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.3, glowRadius: 0.5, glowFrom: 0.95, contrast: 0.14, tallWider: 1.3});
  const {scene, camera, isTall} = stage;
  const light = buildLight();
  const flock = buildFlock(light);
  const sky = buildSky(light);
  const ground = buildGround(light);
  const grass = buildGrass(light);
  const mist = buildMist(light);
  const props = buildProps(light);
  const pulse = song.buildPulse();
  const lands = buildLands(props, song, light);
  const fences = buildFences(props, song, song.pickHits(song.snares, 0.16, 0.2));
  const events = buildEvents(props, light);
  const guests = buildGuests(props);
  // the gate with the one sign of the first verse, and its post for the sleepy morning
  const gate = new THREE.Group();
  {
    const board = props.row(buildBlock(), SURFACE.sign, 1), posts = props.row(buildPost(), SURFACE.wood, 2);
    board.put(0, [-1.35, 0.95, -0.4], [0.72, 0.45, 0.05], [0, 0.3, -0.05]);
    posts.put(0, [-1.36, 0, -0.44], [0.09, 1.1, 0.09], [0, 0, 0], 0x66503a);
    posts.put(1, [1.7, 0, -0.5], [0.13, 0.95, 0.13], [0, 0, 0.03], 0x66503a);
    board.show(); posts.show();
    gate.add(board, posts);
  }
  scene.add(sky, ground, grass, mist, lands, fences, events.group, guests, gate, flock);

  // ---------- the flock's coats ----------
  const coats = [buildCoat(0x2b2524, 0x1f1816, {dirt: 0.2, black: true})];
  for (let n = 1; n < SHEEP; n += 1) {
    coats.push(buildCoat([0xb0a795, 0xa59e92, 0x9a8b70, 0xb8b0a2, 0x8f826c][n % 5], [0x2a1f1a, 0x32241c, 0x8f7b6c, 0x211a18][n % 4], {dirt: 0.45 + (n % 7) * 0.08}));
  }

  // ---------- when things happen ----------
  const beatAt = (t) => pulse.findLastIndex((beat) => beat.t <= t);
  const onBeat = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const names = ["tower", "rocket", "break"].map((name) => [random(), name]).sort((one, two) => one[0] - two[0]).map(([, name]) => name);
  const eventList = [[86, 97.4], [108.2, 119.6], [154.1, 165.5]].map(([from, to], n) => ({name: names[n], from: onBeat(from), to: onBeat(to)}));
  const DIP = {from: onBeat(142.4), to: eventList[2].from}, END = onBeat(172), INTRO = onBeat(7.7), COUNT = {from: onBeat(29.7), to: onBeat(33.9)};
  // [from, land, fence]
  const segments = [[0, "meadow", "planks"], [INTRO, "meadow", "planks"], [onBeat(22), "gardens", "picket"], [onBeat(52), "gardens", "hedge"], [onBeat(69.3), "roofs", "wire"],
    [eventList[0].to, "rails", "stone"], [eventList[1].to, "vines", "signs"], [onBeat(131.5), "coast", "scaffold"], [DIP.from, "vines", "endless"],
    [eventList[2].to, "clouds", "cloud"], [END, "dawn", null]].map(([from, land, fence], n, list) => ({from, to: list[n + 1]?.[0] ?? song.seconds, land, fence}));
  const segmentAt = (t) => segments.findLast((segment) => segment.from <= t) ?? segments[0];
  const isBusy = (t) => t < INTRO || (t > COUNT.from - 0.5 && t < COUNT.to + 0.3) || eventList.some((event) => t > event.from - 0.1 && t < event.to + 1.2)
    || (t > DIP.from - 0.4 && t < DIP.to) || t > END - 1.6;

  // ---------- the jumps ----------
  const jumps = [];
  {
    let count = 0, black = 0, lastBlack = -99;
    pulse.forEach((beat, number) => {
      const next = pulse[number + 1]?.t ?? beat.t + 0.71;
      const level = song.parts.findLast((part) => part.t <= beat.t)?.level ?? 0.4;
      const times = level > 0.62 ? [beat.t, (beat.t + next) / 2] : level > 0.42 || number % 2 === 0 ? [beat.t] : [];
      times.forEach((t, half) => {
        if (isBusy(t)) return;
        const segment = segmentAt(t);
        // not across a change of land
        if (t - segment.from < 0.35 || segment.to - t < 0.35) return;
        // how high the fence stands under a lane while a sheep crosses it: the jump is made to clear just that
        const topAt = (lane) => {
          let most = 0;
          for (let column = 0; column < ALL; column += 1) {
            if (Math.abs(partX(column) - lane) > 0.45) continue;
            for (let moment = t - 0.3; moment <= t + 0.3; moment += 1 / 30) most = Math.max(most, partHigh(song, FENCE_HIGH[segment.fence], moment, column));
          }
          return most;
        };
        const isBlack = half === 0 && t - lastBlack > 8.3;
        if (isBlack) {
          lastBlack = t;
          jumps.push({t, who: 0, ...buildJump({lane: 0, fromX: -0.6, toX: black % 2 ? 7 : -7, top: topAt(0), style: BLACK_STYLES[black % BLACK_STYLES.length], seed: black, size: 0.92})});
          black += 1;
          return;
        }
        // a lane is free for a beat after its last one
        const lane = LANES[count % LANES.length];
        count += 1;
        jumps.push({t, who: 1 + (count % (SHEEP - 1)), ...buildJump({lane, fromX: lane * (1.4 + random()), toX: lane * (2.4 + random() * 2), top: topAt(lane),
          style: STYLES[Math.floor(random() * STYLES.length)], seed: count, size: 0.94 + random() * 0.14})});
      });
    });
  }

  // ---------- the calm views and their guests ----------
  const cuts = [];
  {
    const marks = [...segments.map((segment) => segment.from), ...eventList.flatMap((event) => [event.from, event.to]), COUNT.from, COUNT.to].sort((one, two) => one - two);
    let at = 0, turn = 0, dogs = 0;
    const KINDS = ["side", "atLens", "through", "slant", "ride"], FOLLOWING = ["side", "atLens", "ride"];
    while (at < song.seconds) {
      const event = eventList.find((one) => at >= one.from - 0.05 && at < one.to - 0.05);
      if (event) { cuts.push({from: at, to: event.to, view: "event", event}); at = event.to; continue; }
      const index = beatAt(at + 0.05);
      let to = pulse[index + CUT_BEATS]?.t ?? song.seconds;
      const mark = marks.find((one) => one > at + 0.2);
      if (mark !== undefined && to > mark - 1.6) to = mark;
      // each calm view follows one jump: the black one's when it has one, else the one nearest the view's middle
      const own = jumps.filter((jump) => jump.t > at + 0.3 && jump.t < to - 0.2);
      const middle = (at + to) / 2;
      let lead = own.find((jump) => jump.who === 0) ?? own.sort((one, two) => Math.abs(one.t - middle) - Math.abs(two.t - middle))[0];
      const segment = segmentAt(at + 0.05);
      let view;
      if (at < INTRO - 0.1) view = at < 2.4 ? "face" : at < 5 ? "gate" : "intro";
      else if (at >= COUNT.from - 0.05 && at < COUNT.to - 0.05) view = "count";
      else if (at >= END - 0.05) view = at < END + 5.8 ? "sleep" : "morning";
      else if (at >= DIP.from - 0.05 && at < DIP.to - 0.05) view = ["behind", "chew", "back"][Math.min(2, Math.floor((at - DIP.from) / 4))];
      else if ((dogs === 0 && at > 10 && at < 13) || (dogs === 1 && at > 59 && at < 64)) { view = "dog"; dogs += 1; }
      else { view = KINDS[turn % KINDS.length]; turn += 1; }
      if (view === "count") to = COUNT.to;
      if (view === "sleep") to = Math.min(song.seconds, END + 6);
      if (view === "morning") to = song.seconds;
      if (view === "behind" || view === "chew" || view === "back") to = Math.min(DIP.to, DIP.from + 4 * (["behind", "chew", "back"].indexOf(view) + 1));
      if (view === "back") to = DIP.to;
      cuts.push({from: at, to, view, lead: FOLLOWING.includes(view) ? lead : null, calm: KINDS.includes(view), hand: turn % 2 ? 1 : -1});
      at = to > at + 0.05 ? to : at + 0.5;
    }
  }
  const cutAt = (t) => cuts.findLast((cut) => cut.from <= t + 1e-4) ?? cuts[0];

  // ---------- those who wait, and the black one alone ----------
  // two loose rows behind, and two small groups nearer, beside the lanes
  const waiting = [...Array.from({length: 16}, (_, n) => ({x: (n - 7.5) * 1.15 + random() * 0.8, z: -7.6 - (n % 3) * 1.3 - random()})),
    ...Array.from({length: 10}, (_, n) => ({x: (n % 2 ? 1 : -1) * (3.9 + (n % 5) * 0.55 + random() * 0.3), z: -2.6 - Math.floor(n / 2) * 1.15}))]
    .map((one) => ({...one, heading: (random() - 0.5) * 1.6, seed: random()}));
  // the black one before the fence that goes up out of the picture: it steps back, and back, and back
  const stepBack = (t) => {
    const u = t - (DIP.from + 8);
    const z = -1.25 - 0.75 * smooth(0.3, 0.9, u) - 0.95 * smooth(1.5, 2.3, u) - 1.6 * smooth(2.8, 3.6, u);
    return {x: 0, y: 0, z, heading: 0};
  };
  const retreat = buildWalk(stepBack, DIP.from - 2, DIP.to + 1, {period: 0.62});
  const counting = (t) => ({x: 0, y: 0, z: -1.5, heading: 0.25});
  const sleepers = Array.from({length: 34}, (_, n) => {
    const ring = 1.4 + Math.sqrt(n) * 1.05, turn = n * 2.4;
    return {x: Math.cos(turn) * ring * 1.15, z: Math.sin(turn) * ring, heading: random() * 6.283, seed: random() + n};
    // none lies between the black one and the eye that looks at it
  }).filter((one) => !(Math.abs(one.x) < 2.6 && one.z > 0.3 && one.z < 6));

  // ---------- one moment ----------
  const poses = Array.from({length: 96}, () => ({pose: buildPose(), bones: buildBones()}));
  let used = 0;
  const drawn = [];
  const emit = (who, fill, frame = null) => {
    if (used >= poses.length) return;
    const {pose, bones} = poses[used++];
    // a pose used before is set to rest first, so a moment never depends on the one drawn before it
    stand(pose, 0, 0, 0);
    fill(pose);
    solve(pose, bones);
    if (frame) for (const bone of bones) bone.premultiply(frame);
    drawn.push({who, pose, bones, frame});
    return bones;
  };

  const eye = V(), aim = V(), forward = V(), moonWay = V();
  const lampZero = V();
  let fov = 40, moonOwn = null, moonSize = 0.075, lastDraw = null;

  const applyLook = (look) => {
    const [top, mid, low, cloud] = look.sky;
    sky.uniforms.uTop.value.setRGB(...top);
    sky.uniforms.uMid.value.setRGB(...mid);
    sky.uniforms.uLow.value.setRGB(...low);
    sky.uniforms.uCloud.value.setRGB(...cloud);
    sky.uniforms.uStars.value = look.stars;
    sky.uniforms.uSun.value = look.sun;
    light.uKeyCol.value.setRGB(...look.key[0]).multiplyScalar(look.key[1]);
    light.uRimCol.value.setRGB(...look.rim[0]).multiplyScalar(look.rim[1]);
    light.uSkyCol.value.setRGB(...look.above);
    light.uLandCol.value.setRGB(...look.under);
    light.uFogCol.value.setRGB(...look.fog);
    light.uFog.value = look.fogMuch;
  };

  // [turn round the sheep, how far, how high over the look] of the views that follow one jump
  // the eye stands level with the sheep or little over it, so the fence behind stays in the picture
  const followed = buildPose();
  // the five kinds of calm view; `hand` says from which side. Those with a lead follow its jump
  const viewShot = (cut, t) => {
    const lead = cut.lead, hand = cut.hand, top = FENCE_HIGH[segmentAt(cut.from + 0.05).fence] ?? 0.6;
    if (!lead) {
      if (cut.view === "through") {
        // from behind the fence: its parts large before the eye, sheep after sheep coming over them
        // above the fence's highest part, or a solid hedge would fill the picture
        eye.set(hand * (isTall ? 2.7 : 3.4), top * 1.6 + (isTall ? 0.85 : 0.5), isTall ? 2.8 : 2.4);
        aim.set(isTall ? 0 : hand * 0.2, top * 0.7 + 0.25, -0.5);
        fov = isTall ? 46 : 44;
      } else {
        // from above at a slant: the jumpers in a line on the beat
        eye.set(hand * (isTall ? 2.6 : 3.6), isTall ? 4.6 : 3.1, isTall ? 4.4 : 3.6);
        aim.set(0, 0.45, -0.5);
        fov = isTall ? 44 : 40;
      }
      return;
    }
    lead.pose(clamp(t - lead.t, -lead.run, lead.out), followed);
    const {x, z} = followed.at, high = followed.y;
    if (cut.view === "atLens") {
      // low at the fence: it comes over straight at us, the eye gives way, and it lands beside
      // the look opens just so far that the upper half of the fence and the whole sheep over it are both in the picture
      // a solid fence is looked over, or it would hide the sheep until it is over it
      const solid = ["hedge", "stone", "signs"].includes(segmentAt(cut.from + 0.05).fence);
      eye.set(x + hand * (isTall ? 1.1 : 1.45), solid ? top * 1.6 + (isTall ? 0.55 : 0.4) : Math.max(isTall ? 0.8 : 0.6, top * 1.1), clamp(z + (isTall ? 2.5 : 2.1), solid ? 2.4 : 1.8, 3.0));
      const lowest = Math.max(0.12, top * 0.35),highest = Math.max(high + 0.3, top + 0.3);
      aim.set(x, (lowest + highest) / 2, z * 0.6);
      fov = clamp(Math.atan((highest - lowest) / 2 / Math.hypot(eye.x - aim.x, eye.z - aim.z)) * 360 / Math.PI / (isTall ? 1.3 : 1), 27, 52);
    } else if (cut.view === "ride") {
      // just behind its back and a little to one side, so that the fence that comes nearer is seen past it
      eye.set(x - hand * (isTall ? 0.6 : 0.8), high + (isTall ? 1.0 : 0.75), Math.min(z - (isTall ? 1.7 : 1.35), -0.7));
      aim.set(x - hand * 0.1, high * 0.35 + top * 0.45, Math.max(z + 0.9, 0.3));
      fov = isTall ? 42 : 44;
    } else {
      // from the side; a tall picture takes it from the front three quarters, where it is shorter and can be larger
      const away = (isTall ? 2.3 : 1.85) * (1 + Math.max(0, high - 1.1) * 0.16);
      const round = followed.heading + hand * (isTall ? 0.68 : 1.1) + (t - cut.from) * 0.05;
      aim.set(x, high - (isTall ? 0.3 : 0.14), z);
      eye.set(x + Math.sin(round) * away, Math.max(0.16, aim.y + (isTall ? 0.6 : 0.2)), z + Math.cos(round) * away);
      fov = 40;
    }
  };
  // who would pass into the lens, or stand between it and the followed sheep, at any moment of a view is left out of it
  const blockers = new Map();
  const blockersOf = (cut) => {
    if (!blockers.has(cut)) {
      const found = new Set(), other = buildPose(), to = V(), toOther = V();
      for (let t = cut.from; t < cut.to; t += 0.08) {
        viewShot(cut, t);
        to.set(followed.at.x, followed.y, followed.at.z).sub(eye);
        const reach = to.length();
        for (const jump of jumps) {
          const u = t - jump.t;
          if (jump === cut.lead || u < -jump.run + 0.05 || u > jump.out) continue;
          jump.pose(u, other);
          toOther.set(other.at.x, other.y, other.at.z).sub(eye);
          if (toOther.length() < (cut.lead ? 1.15 : 1.35) || (cut.lead && ((toOther.length() < reach - 0.3 && toOther.angleTo(to) < 0.36) || jump.who === cut.lead.who))) found.add(jump);
        }
      }
      blockers.set(cut, found);
    }
    return blockers.get(cut);
  };

  // the four outer points of a head: nose, crown and the two ear tips
  const headPoints = (one) => [[BONE.head, 0, -0.055, 0.235], [BONE.head, 0, 0.115, -0.02], [BONE.earL, 0.145, -0.04, 0.01], [BONE.earR, -0.145, -0.04, 0.01]]
    .map(([bone, x, y, z]) => V(x, y, z).applyMatrix4(one.bones[bone]));
  // turns the camera, or takes it back, by just as much as the followed head needs to be whole in the picture
  const keepHead = (one) => {
    const points = headPoints(one), centre = points.reduce((sum, point) => sum.add(point), V()).multiplyScalar(0.25);
    const own = camera.fov;
    const seenFov = isTall ? Math.min(95, own * 1.3) : own;
    const tall = Math.tan(seenFov * Math.PI / 360), wide = tall * camera.aspect, most = 0.86;
    for (let round = 0; round < 8; round += 1) {
      camera.updateMatrixWorld();
      const local = points.map((point) => point.clone().applyMatrix4(camera.matrixWorldInverse));
      if (local.some((point) => point.z > -0.3)) { camera.lookAt(centre); continue; }
      const across = local.map((point) => point.x / -point.z / wide), upward = local.map((point) => point.y / -point.z / tall);
      const [left, right, low, high] = [Math.min(...across), Math.max(...across), Math.min(...upward), Math.max(...upward)];
      const span = Math.max(right - left, high - low);
      // taken back along the line from the head, the camera must not sink into the ground
      if (span > 1.5) { camera.position.sub(centre).multiplyScalar(span / 1.45).add(centre); camera.position.y = Math.max(camera.position.y, 0.35); continue; }
      const turn = right > most ? Math.atan(right * wide) - Math.atan(most * wide) : left < -most ? Math.atan(left * wide) + Math.atan(most * wide) : 0;
      const nod = high > most ? Math.atan(high * tall) - Math.atan(most * tall) : low < -most ? Math.atan(low * tall) + Math.atan(most * tall) : 0;
      if (!turn && !nod) break;
      camera.rotateOnWorldAxis(V(0, 1, 0), -turn);
      camera.rotateX(nod);
    }
    camera.updateMatrixWorld();
  };

  // the camera of a calm view
  const calmShot = (cut, t) => {
    const u = t - cut.from;
    // the blockers are found first: finding them moves the eye through the whole view
    if (cut.calm) { blockersOf(cut); viewShot(cut, t); return; }
    const set = (from, to, view = 40) => { eye.set(...from); aim.set(...to); fov = view; };
    const views = {
      face: () => set([0.95 - u * 0.12, 0.82, 0.65 - u * 0.08], [0.1, 0.66, -0.85], 30),
      gate: () => set([1.9 - (u) * 0.2, 0.95, 2.1], [-0.5, 0.65, -0.9], 40),
      intro: () => set([-1.1, 0.3, 1.5 + u * 0.3], [0.1, 0.75, -0.9], 46),
      count: () => set([1.7 - u * 0.2, 0.34, -0.3 - u * 0.03], [0, 0.52, -1.45], 40),
      // the dog on its hut close, the flock jumping behind it
      dog: () => set([-5.05 + u * 0.06, 1.2, -0.1 - u * 0.05], [-3.75, isTall ? 0.82 : 0.95, -1.65], 40),
      behind:() => set([0.9 - u * 0.1, 0.42, -3.5 - u * 0.12], [0, 1.15 + u * 0.12, 0], 56),
      chew: () => {
        if (u < 2) set([1.75, 0.75, -0.3], [0.0, 0.66, -0.95], 30);
        else set([2.6, 0.5, -1.5 - (u - 2) * 0.1], [0, 1.1, -0.7], 46);
      },
      back: () => set([3.6 + u * 0.25, 0.7 + u * 0.12, -3.2 - u * 0.4], [0, 1.2 + u * 0.1, -1.6 - u * 0.25], 52),
      sleep: () => set([0.42 + u * 0.05, 0.72 + u * 0.03, (isTall ? 2.85 : 2.25) - u * 0.03], [0.2, 0.34, 0.2], 36),
      morning: () => set([3 + u * 0.3, 1.7 + u * 0.75, 5 + u * 1.3], [0, 0.3, -1], 42),
    };
    views[cut.view]();
    // a tall picture sees less to the sides, so its eye stands farther back
    if (isTall && !["face", "count", "behind", "sleep", "dog"].includes(cut.view)) eye.sub(aim).multiplyScalar(1.28).add(aim);
    eye.y = Math.max(0.12, eye.y);
  };

  const calmSheep = (cut, t, beat) => {
    const segment = segmentAt(cut.from + 0.05);
    const solo = t < INTRO || cut.view === "count" || (t >= DIP.from && t < DIP.to) || t >= END;
    if (!solo) {
      for (const jump of jumps) {
        const u = t - jump.t;
        if (u < -jump.run + 0.05 || u > jump.out || jump.t < segment.from || jump.t >= segment.to) continue;
        if (cut.calm && blockersOf(cut).has(jump)) continue;
        emit(jump.who, (p) => jump.pose(u, p));
        if (jump === cut.lead) drawn.at(-1).isLead = true;
      }
      // (`who` only picks the coat; the black one's is never taken)
      waiting.forEach((one, n) => {
        const who = SHEEP - 1 - n;
        if (cut.view === "dog" && one.x < -3) return;
        emit(who, (p) => breathe(stand(p, one.x, one.z, one.heading), t, one.seed, beat));
      });
      return;
    }
    if (t < INTRO) {
      emit(0, (p) => {
        breathe(stand(p, 0, -1.25, 0.35), t, 0.3, beat * 0.6);
        // it reads the sign, turns, and looks at us
        p.headYaw = mix(-0.75, 0.15, smooth(3.4, 4.3, t)) + mix(0.3, 0, smooth(0.6, 1.6, t));
        p.neckYaw = mix(-0.4, 0, smooth(3.4, 4.3, t));
        p.neck = mix(-0.12, 0.1, smooth(5.6, 6.6, t)); p.head = mix(-0.05, -0.3, smooth(5.6, 6.6, t));
        p.jaw = Math.max(0, Math.sin(t * 8)) * 0.22 * smooth(2.4, 2.8, t) * (1 - smooth(5, 5.4, t));
      });
    } else if (cut.view === "count") {
      emit(0, (p) => {
        const here = counting(t);
        stand(p, here.x, here.z, here.heading);
        // one, two: a stamp of the fore hoof on each beat, the head down, then it crouches
        const n = beatAt(t), since = t - pulse[n].t, next = (pulse[n + 1]?.t ?? t + 0.7) - pulse[n].t;
        const lift = Math.max(0, Math.sin(clamp((since - next * 0.45) / (next * 0.55)) * Math.PI));
        const last = smooth(cut.to - 1.1, cut.to - 0.2, t);
        p.feet[1].spot.y += lift * 0.13 * (1 - last); p.feet[1].tip = lift * 0.9 * (1 - last); p.feet[1].stands = lift * (1 - last) < 0.02;
        p.neck = 0.2 + beat * 0.14 - last * 0.15; p.head = 0.05 - last * 0.25; p.earFlap = -beat * 0.4; p.ears = -0.3;
        p.y = STAND - 0.15 * last - beat * 0.015; p.squash = 0.07 * last; p.pitch = 0.06 * last;
      });
    } else if (t < DIP.to) {
      const v = t - DIP.from;
      emit(0, (p) => {
        retreat(t, p);
        breathe(p, t, 0.6, beat * 0.3);
        p.headYaw *= 0.2;
        const up = smooth(4.6, 5.4, v) * (1 - smooth(10.6, 11.4, v));
        p.jaw = Math.max(0, Math.sin(v * 9)) * 0.3 * (1 - up);
        p.headRoll = Math.sin(v * 4.5) * 0.08 * (1 - up);
        p.neck -= 0.55 * up; p.head -= 0.55 * up; p.ears = -0.1 - 0.5 * smooth(9, 9.6, v);
      });
    } else {
      // the black one holds its head up a while, then lets it sink onto its forelegs
      emit(0, (p) => rest(p, t, 0, 0, 0.55, {sunk: smooth(END + 2.4, END + 5.0, t)}));
      sleepers.forEach((one, n) => emit(n + 1, (p) => {
        rest(p, t + one.seed, one.x, one.z, one.heading, {sunk: 0.55 + 0.45 * (one.seed % 1)});
        // one still jumps in its dream: its forelegs twitch
        if (n !== 3) return;
        const dream = smooth(0.6, 1.2, (t - END) % 4) * (1 - smooth(2.4, 3, (t - END) % 4));
        for (const leg of [0, 1]) p.feet[leg].spot.y += dream * Math.max(0, Math.sin(t * 9 + leg * 1.4)) * 0.11;
      }));
    }
  };

  const draw = (t) => {
    used = 0;
    drawn.length = 0;
    const cut = cutAt(t);
    const n = Math.max(0, beatAt(t));
    const beat = pulse[n].t <= t ? pulse[n].s * Math.exp(-(t - pulse[n].t) * 8) : 0;
    const now = song.at(t);
    light.uTime.value = t;
    light.uKick.value = beat;
    moonOwn = null;
    moonSize = 0;
    let land, fence, guest = null, lookName;

    if (cut.event) {
      const made = events.draw(cut.event.name, t - cut.event.from, {from: cut.event.from, beat, emit,
        // a tall picture takes its own camera where the event gives one, else it stands farther back
        shot: (from, to, view, tall = null) => {
          const own = isTall && tall;
          eye.set(...(own ? tall.from : from));
          aim.set(...(own ? tall.to : to));
          fov = own ? tall.view : view;
          if (isTall && !tall) eye.sub(aim).multiplyScalar(1.22).add(aim);
          if (eye.y < 200) eye.y = Math.max(0.3, eye.y);
        },
        moon: (way, size) => { moonOwn = way.clone().normalize(); moonSize = size; }});
      land = made.land;
      fence = made.fence;
      lookName = land ?? "clouds";
    } else {
      events.group.visible = false;
      calmShot(cut, t);
      calmSheep(cut, t, beat);
      const segment = segmentAt(cut.from + 0.05);
      land = segment.land;
      lookName = land;
      guest = cut.view === "dog" ? "dog" : null;
      // a new fence is already on its way up when its land appears
      fence = segment.fence && !(t < INTRO) ? {kind: segment.fence, from: segment.from > INTRO ? segment.from - (segment.fence === "endless" ? 0 : 0.9) : null} : t < INTRO ? {kind: "planks", from: 4.2} : null;
    }
    events.group.visible = Boolean(cut.event);

    const look = LANDS[lookName] ?? LANDS.meadow;
    applyLook(look);

    // the picture jumps on every beat
    const reach = eye.distanceTo(aim);
    camera.fov = fov - beat * 1.1;
    camera.near = 0.05;
    camera.far = 700;
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    if (Math.abs(aim.x - eye.x) + Math.abs(aim.z - eye.z) < 1.5 && eye.y > 4) camera.up.set(0, 0, -1);
    camera.lookAt(aim);
    camera.translateY(-beat * reach * 0.006);
    camera.translateX(Math.sin(n * 2.4) * beat * reach * 0.003);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // whoever is followed, a jumper or the black one alone, keeps its whole head in the picture
    const alone = t < INTRO || cut.view === "count" || (t >= DIP.from && t < DIP.to) || t >= END;
    const followedOne = cut.event ? null : drawn.find((one) => one.isLead) ?? (alone ? drawn[0] : null);
    if (followedOne) keepHead(followedOne);

    // the moon stands behind what we look at, a little to one side, inside the picture; its light makes the rim
    forward.copy(aim).sub(eye);
    const pitch = Math.atan2(forward.y, Math.hypot(forward.x, forward.z));
    const heading = Math.atan2(forward.x, forward.z);
    const tall = Math.tan(camera.fov * (isTall ? 1.3 : 1) * Math.PI / 360);
    const side = Math.atan(tall * camera.aspect * 0.56);
    if (!moonSize) moonSize = look.moon * (isTall ? 0.8 : 1);
    const rise = clamp(pitch + Math.atan(tall * 0.6), 0.055 + moonSize * 0.5, 1.0);
    if (moonOwn) moonWay.copy(moonOwn);
    else moonWay.set(Math.sin(heading + side) * Math.cos(rise), Math.sin(rise), Math.cos(heading + side) * Math.cos(rise));
    sky.uniforms.uMoon.value.copy(moonWay);
    sky.uniforms.uMoonSize.value = moonSize;
    light.uRimDir.value.copy(moonWay).setY(Math.max(moonWay.y, 0) + 0.35).normalize();
    const around = heading + Math.PI + 0.75;
    light.uKeyDir.value.set(Math.sin(around), 0.95, Math.cos(around)).normalize();
    sky.position.copy(camera.position);

    ground.visible = Boolean(look.ground !== null && land);
    // up on the roofs the floor is one broad roof, with the town below it
    ground.scale.set(lookName === "roofs" ? 0.052 : 1, 1, lookName === "roofs" ? 0.04 : 1);
    ground.position.z = lookName === "roofs" ? -1 : 0;
    if (ground.visible) {
      ground.uniforms.uKind.value = look.ground;
      ground.uniforms.uOne.value.setRGB(...look.one);
      ground.uniforms.uTwo.value.setRGB(...look.two);
    }
    grass.visible = ground.visible && Boolean(look.grass);
    if (grass.visible) grass.uniforms.uOne.value.setRGB(...look.grass);
    mist.visible = ground.visible && look.mist > 0;
    mist.uniforms.uMuch.value = look.mist;
    const lampList = lands.show(land, t, beat) ?? [];
    for (let k = 0; k < 4; k += 1) {
      light.uLampAt.value[k].copy(lampList[k] ? lampZero.set(...lampList[k]) : lampZero.set(0, -50, 0));
      light.uLampCol.value[k].setRGB(1.0, 0.55, 0.18).multiplyScalar(lampList[k] ? 2.2 + beat * 1.4 : 0);
    }
    fences.visible = Boolean(fence);
    if (fence) fences.draw(fence.kind, t, {from: fence.from ?? null, grown: fence.from === null || fence.from === undefined ? null : fence.from + 7, kick: beat, top: fence.top, wide: fence.wide});
    gate.visible = !cut.event && (t < INTRO || (lookName === "meadow" && t < segments[2].from));
    guests.show(guest, {t, u: t - cut.from, beat});
    // the dog faces the eye that visits it
    if (guest === "dog") guests.children[0].rotation.y = -0.55;

    // a sheep the lens would be inside is left out
    flock.begin();
    const shadows = [];
    const centre = V();
    for (const one of drawn) {
      centre.setFromMatrixPosition(one.bones[BONE.body]);
      one.centre = (one.centre ?? V()).copy(centre);
      one.hidden = one !== followedOne && centre.distanceTo(camera.position) < 0.95;
      if (one.hidden) continue;
      coats[one.who].shake = one.pose.shake;
      flock.add_(one.bones, coats[one.who]);
      if (ground.visible && centre.y < 6 && shadows.length < SHADOWS) shadows.push([centre.x, centre.z, 0.36, centre.y - STAND]);
    }
    ground.shade(shadows);
    flock.end(camera.position);
    lastDraw = {cut, fence, followedOne};
    stage.render(t, now.drop * 0.3 + beat * 0.15);
  };

  const facts = () => ({
    events: eventList.map((event) => `${event.name} ${event.from.toFixed(2)}-${event.to.toFixed(2)}`),
    jumps: jumps.length, black: jumps.filter((jump) => jump.who === 0).map((jump) => `${jump.t.toFixed(1)} ${jump.style}`),
    cuts: cuts.map((cut) => `${cut.from.toFixed(1)} ${cut.event ? cut.event.name : cut.view}${cut.guest ? `+${cut.guest}` : ""}`),
    text: "NEIN on the signs; PJ ABSI on the tag of the black one's bell",
  });

  // what a moment does wrong: a standing hoof under or over the ground (`under`, `over`), a standing hoof that moves in the
  // next thirtieth of a second (`slide`), how deep a sheep is in the fence (`through`), how near the lens a sheep's middle
  // is (`lens`) and how many sheep, or the black one's head, are in the picture (`main`)
  const soles = () => drawn.map((one) => ({who: one.who, framed: Boolean(one.frame), ground: one.pose.ground, list: one.pose.feet.map((foot, k) => ({
    stands: foot.stands && !one.frame, at: V().setFromMatrixPosition(one.bones[BONE.legs + k * 3 + 2]), tip: foot.tip, size: one.pose.size}))}));
  const check = (t) => {
    draw(t + 1 / 30);
    const later = soles(), laterCut = lastDraw.cut;
    draw(t);
    const now = soles();
    let under = 0, over = 0, slide = 0, through = 0, lens = 99, seen = 0;
    now.forEach((sheep, i) => {
      if (sheep.framed) return;
      sheep.list.forEach((foot, k) => {
        if (!foot.stands) return;
        const sole = foot.at.y - REST.foot * foot.size - sheep.ground;
        under = Math.max(under, -sole);
        over = Math.max(over, sole);
        const next = later[i];
        if (laterCut === lastDraw.cut && next?.who === sheep.who && next.list[k].stands) {
          const moved = next.list[k].at.distanceTo(foot.at);
          if (moved < 0.25) slide = Math.max(slide, moved);
        }
      });
    });
    const fence = lastDraw.fence;
    const point = V();
    let worst = "";
    for (const one of drawn) {
      if (one.hidden) continue;
      lens = Math.min(lens, one.centre.distanceTo(camera.position));
      point.setFromMatrixPosition(one.bones[BONE.head]).project(camera);
      const inside = point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1;
      if (inside) seen += one.who === 0 ? 3 : 1;
      if (!fence || one.frame) continue;
      const probes = [[BONE.body, 0, -0.22, -0.27], [BONE.body, 0, -0.24, 0], [BONE.body, 0, -0.22, 0.27], [BONE.head, 0, -0.07, 0.17],
        ...[0, 1, 2, 3].map((k) => [BONE.legs + k * 3 + 2, 0, -0.07, 0])];
      for (const [bone, x, y, z] of probes) {
        point.set(x, y, z).applyMatrix4(one.bones[bone]);
        if (Math.abs(point.z) > 0.05) continue;
        const column = Math.round(point.x / GAP + (ALL - 1) / 2);
        const high = partHigh(song, fence.top ?? FENCE_HIGH[fence.kind], t, clamp(column, 0, ALL - 1)) - point.y;
        if (high > through) { through = high; worst = `${one.who} bone ${bone}`; }
      }
    }
    // at the moment a followed sheep is over the fence: its width in the picture and how many others are seen
    let big = 1, others = 9;
    const lead = lastDraw.cut.lead;
    if (lead && Math.abs(t - lead.t) < 0.13) {
      others = 0;
      for (const one of drawn) {
        if (one.hidden) continue;
        if (!one.isLead) {
          point.setFromMatrixPosition(one.bones[BONE.body]).project(camera);
          if (point.z < 1 && Math.abs(point.x) < 1.02 && Math.abs(point.y) < 1.02) others += 1;
          continue;
        }
        let low = 9, high = -9;
        for (const [bone, x, y, z] of [[BONE.head, 0, 0, 0.21], [BONE.head, 0, 0.1, 0], [BONE.tail, 0, -0.05, -0.05], [BONE.body, 0.25, 0, 0.25], [BONE.body, -0.25, 0, 0.25], [BONE.body, 0.25, 0, -0.3], [BONE.body, -0.25, 0, -0.3]]) {
          point.set(x, y, z).applyMatrix4(one.bones[bone]).project(camera);
          low = Math.min(low, point.x);
          high = Math.max(high, point.x);
        }
        big = (Math.min(high, 1) - Math.max(low, -1)) / 2;
      }
    }
    // the followed head's outer points against the frame: 1 is the picture's edge
    let head = 0;
    if (lastDraw.followedOne) for (const spot of headPoints(lastDraw.followedOne)) {
      spot.project(camera);
      head = Math.max(head, spot.z > 1 ? 9 : Math.max(Math.abs(spot.x), Math.abs(spot.y)));
    }
    return {t, under, over, slide, through, lens, main: seen, big, others, head, eye: camera.position.y, view: `${lastDraw.cut.event ? lastDraw.cut.event.name : lastDraw.cut.view}${worst ? ` [${worst}]` : ""}`};
  };

  // the black one alone, from a side, or in one jump
  const jumpStudy = buildJump({lane: 0, top: 0.6, seed: 1, style: study.split(":")[2] ?? "clear"});
  const drawStudy = (u) => {
    used = 0;
    drawn.length = 0;
    const [name, view] = study.split(":");
    applyLook(LANDS.meadow);
    emit(0, (p) => (name === "jump" ? jumpStudy.pose(u, p) : stand(p, 0, 0, 0)));
    const z = name === "jump" ? drawn[0].pose.at.z : 0;
    const angle = {front: 0, side: -Math.PI / 2, three: -0.8, face: 0.35}[view] ?? -Math.PI / 2;
    aim.set(0, name === "jump" ? 0.85 : 0.55, name === "jump" ? z * 0.7 : 0);
    eye.set(Math.sin(angle) * 4.2, aim.y + 0.2, aim.z + Math.cos(angle) * 4.2);
    camera.fov = 34;
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    moonWay.set(0.8, 0.3, -0.5).normalize();
    sky.uniforms.uMoon.value.copy(moonWay);
    light.uRimDir.value.copy(moonWay).setY(0.6).normalize();
    light.uKeyDir.value.set(-0.6, 0.8, 0.5).normalize();
    sky.position.copy(camera.position);
    ground.uniforms.uOne.value.setRGB(...LANDS.meadow.one);
    ground.uniforms.uTwo.value.setRGB(...LANDS.meadow.two);
    grass.uniforms.uOne.value.setRGB(...LANDS.meadow.grass);
    lands.visible = fences.visible = events.group.visible = guests.visible = gate.visible = mist.visible = false;
    if (name === "jump") { fences.visible = true; fences.draw("planks", u, {wide: 12, top: 0.6}); }
    flock.begin();
    flock.add_(drawn[0].bones, coats[0]);
    ground.shade([[drawn[0].pose.at.x, z, 0.36, drawn[0].pose.y - STAND]]);
    flock.end(camera.position);
    stage.render(u);
  };

  return {draw: study ? drawStudy : draw, facts, check};
}
