// "Riot Machine": a steep little town asleep on its hill stands up on legs of pipe and beam, hooks itself together and runs.
// Every picture is made from the second alone: where each house is comes from `poseOf(index, t)`, and its feet from that.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildCliffs, rimAt} from "../kit/runtown-cliffs.js";
import {buildBricks, buildCat, buildCinemaSign, buildCrows, buildFlames, buildGlows, buildLinks, buildOddments, buildPuffs, throwBricks} from "../kit/runtown-fx.js";
import {buildHouse, buildLegParts, buildPaneMaterial, chooseHouse} from "../kit/runtown-house.js";
import {buildLands} from "../kit/runtown-lands.js";
import {MARK_SIZE, buildLandmarks} from "../kit/runtown-towns.js";
import {buildMaterials} from "../kit/runtown-textures.js";
import {LEG_HEIGHT, buildClock, buildLegRig, setFromPose, solveLegs, standUp} from "../kit/runtown-walk.js";
import {HILL_X, LANDS, TERRACE, buildEarth, buildGround, buildMirror, buildSky, buildWater} from "../kit/runtown-world.js";

const {PI, sin, cos, exp, abs, floor, max, min, hypot, atan2} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HOUSES = 40;
const EXTRAS = 18;
const SPACING = 5.7;
const START_X = -26;
// Where the song turns, in seconds: from then on the town goes so far with each beat
const PACE_LIST = [[0, 0], [15, 0.2], [37.4, 2.5], [42.2, 0], [64.8, 3], [92.8, 2.3], [104, 0], [118, 1.1], [127.7, 3.7], [169, 1.4], [174, 0]];
const EVENT_LIST = [[77.2, 89], [130.5, 142.5], [151.5, 163.5]];
const REST = [104, 118];
const END_AT = 168.5;
// The tower: so many houses to a turn, its radius, how much higher each next house stands
const TURN = 10;
const RADIUS = 10.2;
const CLIMB = 1.05;
const SMALL = 0.7;      // in the tower the houses draw themselves in, so that sky and street show between the turns
const SPIN = 0.85;
// The wheel the tower rolls down as
const WHEEL = 24;
// The stampede: the shares of it in which the castle, the harbour and the fair run past, and the lane they run in
const PASS_LIST = [[0.1, 0.37], [0.37, 0.63], [0.63, 0.9]];
const LANE = -27;
const SCRATCHER = 2;

export function buildRuntown({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 46, glow: 0.45, glowRadius: 0.45, glowFrom: 0.93, tallWider: 1.35, contrast: 0.14});
  const {scene, camera} = stage;
  camera.far = 1400;

  // 1. The beat, and how far the town has run at every beat
  const clock = buildClock(song);
  const beatSeconds = 60 / song.tempo;
  const snap = (t) => clock.pulse.reduce((best, beat) => (abs(beat.t - t) < abs(best - t) ? beat.t : best), clock.pulse[0].t);
  const runList = [START_X];
  for (let beat = 1; beat < clock.pulse.length + 8; beat += 1) {
    const t = clock.timeAt(beat);
    const pace = PACE_LIST.findLast(([from]) => from <= t)[1];
    runList.push(runList[beat - 1] + pace * (0.65 + song.read(song.loudness, t) * 0.5));
  }
  const runAt = (t) => {
    const count = clamp(clock.beatAt(t), 0, runList.length - 1.001);
    return mix(runList[floor(count)], runList[floor(count) + 1], count - floor(count));
  };
  const endX = runAt(END_AT) - 20;
  const ground = buildGround(endX);

  // 2. The events: which one comes in which of the loud places
  const orderList = ["leap", "tower", "stampede"].map((name) => [random(), name]).sort(([one], [two]) => one - two).map(([, name]) => name);
  const eventList = EVENT_LIST.map(([from, to], place) => ({name: orderList[place], from: snap(from), to: snap(to)}));
  console.log(`loudest spans cover ${song.findExtremeSpans(0.85).reduce((sum, span) => sum + span.to - span.from, 0).toFixed(1)} s of the song`);
  for (const event of eventList) {
    const middle = runAt(mix(event.from, event.to, 0.5));
    event.gorge = [middle - 130, middle - 72];
    event.centre = runAt(mix(event.from, event.to, 0.4)) - 34;
  }
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);
  const shareOf = (event, t) => (t - event.from) / (event.to - event.from);
  const tower = eventList.find((event) => event.name === "tower");
  const stampede = eventList.find((event) => event.name === "stampede");

  // 3. The houses, their sleeping places on the hill, and when each wakes
  const materialDict = buildMaterials();
  const shared = {bandList: {value: new Float32Array(64)}, equalizer: {value: 0}, strength: {value: 1}, skyTint: {value: new THREE.Color()}, now: {value: 0},
                  puffLit: {value: new THREE.Color()}, puffDark: {value: new THREE.Color()}};
  const paneMaterial = buildPaneMaterial(shared);
  const houseList = Array.from({length: HOUSES}, (_, index) => {
    const house = buildHouse(chooseHouse(random, index), materialDict, paneMaterial, random);
    house.column = ((index + 0.5) / HOUSES) * 64;
    scene.add(house.group);
    return house;
  });
  const rowList = [-5.8, 5.8, -15, 15, -24.5];
  const sleepList = houseList.map((_, index) => {
    const row = rowList[index % 5];
    const place = floor(index / 5);
    const x = HILL_X + 20 - place * 6.3 - (index % 5) * 1.3 + (random() - 0.5) * 1.2;
    const z = row + (random() - 0.5) * 1.6;
    const yaw = (row > 0 ? PI : 0) + (random() - 0.5) * 0.3;
    return {x, y: ground.height(x, z) - 0.15, z, yaw, pitch: 0, roll: 0, rise: 0, air: 0};
  });
  const wakeList = houseList.map((_, index) => {
    if (index === 0) return 8.6;
    if (index < 12) return 24 + index * 1.05;
    return 57 + ((index - 12) / 28) * 9 + random();
  });
  sleepList[0] = {...sleepList[0], x: HILL_X + 24, z: -5.6, y: ground.height(HILL_X + 24, -5.6) - 0.15, yaw: 0.12};
  const joinList = wakeList.map((wake, index) => (index < 12 ? max(wake + 5, 32 + index * 0.4) : wake + 4));

  // 4. Where a house is at a second
  const runPose = (index, t) => {
    const side = index % 2 ? 1 : -1;
    const x = runAt(t) - floor(index / 2) * SPACING - (index % 2) * 2.6;
    const z = side * 3.7 + sin(x * 0.05 + index) * 0.5;
    const count = clock.beatAt(t) - index * 0.04;
    const moving = clamp((runAt(t + 0.4) - runAt(t - 0.4)) / 3);
    const dip = exp(-(count - floor(count)) * 5) * moving;
    return {x, y: ground.height(x, z) + LEG_HEIGHT - dip * 0.42, z, yaw: side > 0 ? 0 : PI, pitch: dip * 0.03 * side,
            roll: sin(count * PI) * 0.04 * moving * side, rise: 1, air: 0};
  };
  const blend = (one, two, share) => {
    if (share <= 0) return one;
    if (share >= 1) return two;
    const turn = (from, to) => from + atan2(sin(to - from), cos(to - from)) * share;
    const pose = {};
    for (const key of ["x", "y", "z", "pitch", "rise", "air"]) pose[key] = mix(one[key], two[key], share);
    pose.yaw = turn(one.yaw, two.yaw);
    pose.roll = turn(one.roll, two.roll);
    return pose;
  };
  const restShare = (t) => smooth(REST[0], REST[0] + 2.5, t) * (1 - smooth(REST[1] - 1, REST[1] + 5, t));

  // The last hill: four streets of ten houses, one above the other, and apart from them the one that still scratches its foot
  const seatList = houseList.map((_, index) => {
    const row = index % 4;
    const column = floor(index / 4);
    let x = endX - 31 + column * 6.7 + (row % 2) * 2.2 + sin(index * 7.7) * 0.7;
    let z = TERRACE.front + 5.8 + row * TERRACE.depth + sin(index * 3.1) * 0.5;
    if (index === SCRATCHER) [x, z] = [endX + 46, TERRACE.front + 5.8];
    return {x, z, yaw: sin(index * 9) * 0.14};
  });

  const poseOf = (index, t) => {
    const sleep = sleepList[index];
    const age = t - wakeList[index];
    let pose = standUp(sleep, clamp(age / (index ? 3.6 : 7.5)), t);
    const join = smooth(joinList[index], joinList[index] + 6, t);
    if (join > 0) pose = blend(pose, runPose(index, t), join);

    const rest = restShare(t) * (0.8 + 0.2 * sin(index * 2.3));
    if (rest > 0) pose = {...pose, y: pose.y - rest * LEG_HEIGHT * 0.86, roll: pose.roll + rest * sin(index * 5.1) * 0.09, rise: pose.rise * (1 - rest * 0.86)};

    const event = eventAt(t);
    if (event) pose = moveByEvent(pose, index, t, event);

    const down = smooth(END_AT + (index % 7) * 0.25, END_AT + 5.5 + (index % 7) * 0.3, t);
    if (down > 0) {
      const seat = seatList[index];
      const keep = index === SCRATCHER ? 1 : 0;          // one house stays up, to scratch one foot with the other
      const sit = {...seat, y: ground.height(seat.x, seat.z) - 0.1 + keep * LEG_HEIGHT, pitch: 0, roll: 0, rise: keep, air: 0};
      const moved = blend(pose, sit, down);
      moved.y = max(moved.y, ground.height(moved.x, moved.z) + moved.rise * LEG_HEIGHT - 0.2);
      pose = moved;
    }
    return pose;
  };

  // The houses that wait behind the town until the tower needs them
  const spareAt = (spare, t) => {
    const pose = runPose(HOUSES + spare, t);
    return {...pose, x: pose.x - 4};
  };

  // Which house stands where in the tower, from the bottom up: the head of the town ends on top
  const memberList = [];
  for (let place = 0, main = HOUSES - 1, spare = 0; place < HOUSES + EXTRAS; place += 1) {
    memberList.push(place % 3 === 1 && spare < EXTRAS ? {spare: spare++} : {main: main--});
  }
  const placeOfMain = [];
  const placeOfSpare = [];
  memberList.forEach((member, place) => { if (member.main === undefined) placeOfSpare[member.spare] = place; else placeOfMain[member.main] = place; });

  function moveToTower(pose, place, t) {
    const u = shareOf(tower, t);
    const share = place / (HOUSES + EXTRAS - 1);
    // 1. up into the spiral, which turns as one carousel
    const up = smooth(0.02 + share * 0.14, 0.14 + share * 0.17, u) * (1 - smooth(0.93 + (1 - share) * 0.02, 0.97 + (1 - share) * 0.028, u));
    if (up <= 0) return pose;
    const angle = (place / TURN) * PI * 2 + (t - tower.from) * SPIN;
    const coil = {x: tower.centre + cos(angle) * RADIUS, y: 2.4 + place * CLIMB, z: sin(angle) * RADIUS,
                  yaw: atan2(cos(angle), sin(angle)), pitch: 0, roll: -0.14, rise: 1, air: 1};
    // 2. and then down, as a wheel of two rows that rolls away on its own feet
    const wheel = smooth(0.66, 0.74, u);
    let goal = coil;
    if (wheel > 0) {
      const side = place % 2 ? -1 : 1;
      const turned = max(0, t - mix(tower.from, tower.to, 0.7)) * 0.52;
      const a = (floor(place / 2) / ((HOUSES + EXTRAS) / 2)) * PI * 2 - turned;
      const rim = {x: tower.centre + WHEEL * turned + sin(a) * WHEEL, y: WHEEL + 2.3 - cos(a) * WHEEL, z: side * 3.4,
                   yaw: side > 0 ? 0 : PI, pitch: 0, roll: side * a, rise: 1, air: 1};
      goal = blend(coil, rim, wheel);
    }
    const moved = blend(pose, goal, up);
    moved.y += sin(up * PI) * 6;
    moved.air = clamp(up * 7);      // the legs are drawn in as soon as the house leaves the earth, never stretched down to it
    return moved;
  }

  function sizeAt(t, place) {
    if (eventAt(t) !== tower) return 1;
    const u = shareOf(tower, t);
    const share = place / (HOUSES + EXTRAS - 1);
    return mix(1, SMALL, smooth(0.02 + share * 0.14, 0.14 + share * 0.17, u) * (1 - smooth(0.66, 0.74, u)));
  }

  function moveByEvent(pose, index, t, event) {
    const u = shareOf(event, t);
    const along = index / (HOUSES - 1);
    if (event.name === "leap") {
      const [from, to] = event.gorge;
      // in the air the town goes slow, and it throws itself forward to land
      const x = pose.x - 30 * smooth(0.25, 0.45, u) + 75 * smooth(0.6, 0.8, u);
      const share = clamp((x - (from - 9)) / (to - from + 18));
      const hop = sin(share * PI) * 9;
      const lift = smooth(0.18, 0.34, u) * (1 - smooth(0.68, 0.84, u));
      const arch = lift * sin((0.07 + along * 0.86) * PI) * 27;
      const up = max(hop, arch);
      return {...pose, x, y: pose.y + up, pitch: pose.pitch + lift * cos((0.07 + along * 0.86) * PI) * 0.45 - cos(share * PI) * sin(share * PI) * 0.4,
              air: clamp(up / 3), roll: pose.roll + lift * sin(index * 2.1 + t) * 0.12};
    }
    if (event.name === "tower") return moveToTower(pose, placeOfMain[index], t);
    return pose;
  }

  // 5. The houses behind the town, and the other towns that run in the stampede: a castle, a harbour and a fair
  const buildSpare = (number) => {
    const house = buildHouse(chooseHouse(random, number + 1), materialDict, paneMaterial, random);
    house.column = (number * 11) % 64;
    house.number = number;
    scene.add(house.group);
    return house;
  };
  const otherList = Array.from({length: EXTRAS}, (_, number) => buildSpare(number));
  const markList = buildLandmarks(materialDict);
  markList.forEach((mark) => scene.add(mark.group));
  // which town passes the lens at a second of the stampede, -1 while they are all seen from afar
  const passAt = (t) => (stampede && eventAt(t) === stampede ? PASS_LIST.findIndex(([from, to]) => shareOf(stampede, t) >= from && shareOf(stampede, t) < to) : -1);
  const lensX = (pass) => runAt(mix(stampede.from, stampede.to, (PASS_LIST[pass][0] + PASS_LIST[pass][1]) / 2)) - 16;
  // where a town's middle is at `when`, seen as the picture of second `t` sees it
  const townAt = (town, t, when) => {
    const pass = passAt(t);
    if (pass === town) {
      const [from, to] = PASS_LIST[pass].map((share) => mix(stampede.from, stampede.to, share));
      return {x: lensX(pass) - 44 + ((when - from) / (to - from)) * 30, z: LANE};
    }
    return {x: runAt(when) + [-20, -62, -104][town] + (when - stampede.from - 6) * [1.5, -1, 2][town], z: pass >= 0 ? [52, 74, 96][town] : [-38, 40, -62][town]};
  };
  const townPose = (town, number, t, when) => {
    const middle = townAt(town, t, when);
    const near = passAt(t) === town;
    const side = number % 2 ? 1 : -1;
    const x = middle.x + (floor(number / 2) - 1) * 7 + (number % 2) * 2;
    const z = middle.z + (near ? side * 6.6 : sin(number * 4.4) * 4);
    const count = clock.beatAt(when) - number * 0.08 - town * 0.3;
    const dip = exp(-(count - floor(count)) * 5);
    return {x, y: ground.height(x, z) + LEG_HEIGHT * 1.15 - dip * 0.6, z, yaw: side > 0 ? PI : 0, pitch: 0, roll: sin(count * PI) * 0.05, rise: 1, air: 0};
  };
  const markPose = (town, t, when) => {
    const {x, z} = townAt(town, t, when);
    const count = clock.beatAt(when) - town * 0.4;
    const dip = exp(-(count - floor(count)) * 5);
    return {x, y: ground.height(x, z) + LEG_HEIGHT * MARK_SIZE - dip * 0.7, z, yaw: 0, pitch: 0, roll: sin(count * PI) * 0.025, rise: 1, air: 0};
  };

  // 6. Everything else in the world
  const kindDict = buildLegParts(materialDict);
  const rig = buildLegRig(kindDict, HOUSES + EXTRAS + 8);
  const earth = buildEarth(ground, random, materialDict.cobble.map);
  const lands = buildLands(ground, random);
  const sky = buildSky();
  const water = buildWater();
  const cliffs = buildCliffs(random, shared);
  const mirror = buildMirror(renderer.getSize(new THREE.Vector2()));
  const flames = buildFlames(shared);
  const puffs = buildPuffs(shared, 2400);
  const bricks = buildBricks();
  const links = buildLinks(materialDict);
  const glows = buildGlows(900);
  const crows = buildCrows();
  const oddments = buildOddments(materialDict);
  const cat = buildCat();
  const sign = buildCinemaSign(materialDict);
  const cup = new THREE.Group();
  cup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.19, 16, 1, true), new THREE.MeshStandardMaterial({color: 0xe9e2d2, roughness: 0.3, side: THREE.DoubleSide})),
          new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.016, 8, 16).translate(0.125, 0, 0), new THREE.MeshStandardMaterial({color: 0xe9e2d2, roughness: 0.3})),
          new THREE.Mesh(new THREE.CircleGeometry(0.095, 16).rotateX(-PI / 2).translate(0, 0.07, 0), new THREE.MeshStandardMaterial({color: 0x3a1c10, roughness: 0.15})));
  // the stairs that climb from street to street on the last hill
  const stairs = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 0.45, 0.55), materialDict.stone, 3 * 4 * 9);
  stairs.receiveShadow = stairs.castShadow = true;
  stairs.frustumCulled = false;
  const dummy = new THREE.Object3D();
  // the street of the tower: a ramp that winds up under the houses, with a kerb on its outer edge
  const ramp = new THREE.Group();
  const STEPS = 570;
  for (const [inner, outer, low, high, name] of [[RADIUS - 2.6, RADIUS + 3.2, -0.55, -0.55, "cobble"], [RADIUS + 3.2, RADIUS + 3.2, -1.5, -0.55, "stone"], [RADIUS + 3.25, RADIUS + 3.25, -0.6, -0.34, "lit"]]) {
    const positionList = [];
    const uvList = [];
    for (let step = 0; step <= STEPS; step += 1) {
      const place = (step / STEPS) * (HOUSES + EXTRAS - 1);
      const angle = (place / TURN) * PI * 2;
      for (const [radius, up] of [[inner, low], [outer, high]]) {
        positionList.push(cos(angle) * radius, 2.4 + place * CLIMB + up, sin(angle) * radius);
        uvList.push(step / 8, radius === outer && inner !== outer ? 1 : 0);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
    geometry.setIndex(Array.from({length: STEPS}, (_, step) => [0, 2, 1, 1, 2, 3].map((corner) => step * 2 + corner)).flat());
    geometry.computeVertexNormals();
    // the lit edge draws the spiral where the eye can follow it
    const material = name === "lit" ? new THREE.MeshBasicMaterial({color: 0xffa648, fog: false}) : materialDict[name].clone();
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    ramp.add(mesh);
  }
  [-24, -4, 17].forEach((across, flight) => {
    for (let level = 0; level < 4; level += 1) {
      for (let step = 0; step < 9; step += 1) {
        const z = TERRACE.front + (level + 0.66) * TERRACE.depth + step * 0.44;
        dummy.position.set(endX + across + level * 1.3, level * TERRACE.step + step * 0.42 + 0.15, z);
        dummy.updateMatrix();
        stairs.setMatrixAt(flight * 36 + level * 9 + step, dummy.matrix);
      }
    }
  });
  scene.add(rig.group, earth.mesh, lands.group, sky.mesh, water.mesh, cliffs.group, mirror, flames.mesh, puffs.mesh, bricks.mesh, links.group, glows.mesh, crows.group,
            oddments.bike, oddments.piano, cat, sign, cup, stairs, ramp);

  const lampPostList = sleepList.filter((_, index) => index % 3 === 1).map((sleep) => [sleep.x + 3.1, sleep.z + (sleep.z > 0 ? -3.2 : 3.2)]);
  const postGeometry = new THREE.CylinderGeometry(0.07, 0.11, 4, 8).translate(0, 2, 0);
  const posts = new THREE.InstancedMesh(postGeometry, materialDict.iron, lampPostList.length);
  lampPostList.forEach(([x, z], index) => {
    dummy.position.set(x, ground.height(x, z), z);
    dummy.updateMatrix();
    posts.setMatrixAt(index, dummy.matrix);
  });
  posts.castShadow = true;
  posts.frustumCulled = false;
  scene.add(posts);

  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, {left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260});
  const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const rim = new THREE.DirectionalLight(0xff9a50, 0.8);
  const warmList = Array.from({length: 4}, () => new THREE.PointLight(0xffa04a, 0, 22, 1.6));
  const redLamp = new THREE.PointLight(0xff2a18, 0, 40, 1.4);
  const blueLamp = new THREE.PointLight(0x2a70ff, 0, 40, 1.4);
  scene.add(sun, sun.target, fill, rim, rim.target, redLamp, blueLamp, ...warmList);
  scene.fog = new THREE.FogExp2(0x000000, 0.004);

  // 7. The views, each cut on a beat
  const shots = [[0, "title", "hill"], [6.6, "stand", "hill"], [19, "foot", "hill"], [24, "street", "hill"], [31.6, "legs", "hill"], [37.5, "far", "hill"],
                 [42.2, "still", "hill"], [48, "cup", "hill"], [53.4, "pop", "hill"], [61, "street", "hill"], [65, "far", "wheat"], [71, "legs", "wheat"],
                 [eventList[0].from, "event", "wheat"], [eventList[0].to, "window", "wheat"], [93, "mirror", "lake"], [99, "roofs", "lake"],
                 [104, "rest", "lake"], [111, "ridge", "lake"], [118, "foot", "snow"], [122.5, "legs", "snow"], [127.7, "front", "city"],
                 [eventList[1].from, "event", "city"], [eventList[1].to, "roofs", "snow"], [147, "window", "city"],
                 [eventList[2].from, "event", "coast"], [eventList[2].to, "front", "coast"], [168.6, "arrive", "sunrise"], [172.6, "home", "sunrise"],
                 [176.4, "scratch", "sunrise"]]
    .map(([from, view, land]) => ({from: from ? snap(from) : 0, view, land}))
    .map((shot) => ({...shot, event: shot.view === "event" ? eventAt(shot.from + 0.1)?.name : undefined}))
    .map((shot) => ({...shot, land: {leap: "wheat", stampede: "snow", tower: "coast"}[shot.event] ?? shot.land}));      // each event where it can be seen

  // The roofs that are blown open, one after the other on the drums, along the street that still sleeps
  const popShot = shots.find((shot) => shot.view === "pop");
  const popEnd = shots[shots.indexOf(popShot) + 1].from;
  const popHouses = [16, 15, 21, 20, 26, 25, 31, 30];
  const popList = song.pickHits([...song.kicks, ...song.snares].sort((one, two) => one.t - two.t), 0.55)
    .filter((hit) => hit.t >= popShot.from + 0.1 && hit.t < popEnd - 0.3)
    .map((hit, number) => ({t: hit.t, index: popHouses[number % popHouses.length]}));

  // 8. Where the camera stands in each view. In the tall shape it looks a little higher, so town and feet fill the lower half
  const look = (ex, ey, ez, x, y, z, roll = 0, raise = 0.1) => {
    camera.position.set(ex, ey, ez);
    camera.up.set(sin(roll), cos(roll), 0);
    camera.lookAt(x, y + (stage.isTall ? hypot(ex - x, ez - z) * raise : 0), z);
  };
  const toWorld = (index, x, y, z) => houseList[index].group.localToWorld(V(x, y, z));
  const views = {
    title: (t, u) => look(HILL_X + 43 - u * 7, 14 - u * 2, 36 - u * 5, HILL_X - 1, 10.5, -5),
    stand: (t, u) => {
      const home = sleepList[0];
      look(home.x + 11.5 - u * 1.5, 1.8 + u * 1.4 + ground.height(home.x, home.z) * 0.9, home.z + 14.5 - u, home.x - 0.5, home.y + 3.4 + smooth(0.2, 0.6, u) * 2.4, home.z);
    },
    foot: (t, u, shot) => {
      const index = shot.from < 100 ? 0 : 1;
      const at = poseOf(index, shot.from + 2);
      const earthY = ground.height(at.x, at.z + 3);
      look(at.x + 6.5, earthY + 0.8, at.z + 8.2, at.x + 0.6, earthY + 2.1 + u * 0.6, at.z);
    },
    street: (t, u) => look(HILL_X + 44 - u * 5, 14 + ground.height(HILL_X + 30, 0) * 0.6, 9, HILL_X - 2, 8, -4, 0, 0.16),
    legs: (t, u) => {
      const head = poseOf(0, t).x;
      look(head + 9 - u * 6, ground.height(head, 8) + 1.5, 13.5, head - 9, 5, -1);
    },
    far: (t, u) => {
      const middle = runAt(t) - (t < 50 ? 14 : 48);
      const out = t < 50 ? 46 : 74;
      look(middle + 24 - u * 14, (t < 50 ? 6 : 12) + u * 3, out, middle, 9.5, 0, 0, t < 50 ? 0.13 : 0.08);      // over the wheat
    },
    still: (t, u) => look(HILL_X + 24 - u * 3, 11, 22 - u * 2, HILL_X - 2, 8, -6, 0, 0.14),
    cup: (t, u) => {
      const at = toWorld(3, 0, 0, 0);
      const sill = cup.position;
      look(sill.x + (at.x < sill.x ? 0.55 : -0.55) - u * 0.15, sill.y + 0.22, sill.z + (sill.z > at.z ? 1.25 - u * 0.25 : -1.25 + u * 0.25), sill.x, sill.y + 0.14, sill.z, 0, 0);
    },
    pop: (t) => {
      // the camera swings from roof to roof, near enough to see each one fly
      const number = max(0, popList.findLastIndex((hit) => hit.t <= t));
      const spot = (hit) => V(sleepList[hit.index].x, sleepList[hit.index].y + houseList[hit.index].eave + 1, sleepList[hit.index].z);
      const now = spot(popList[number]);
      const before = spot(popList[max(0, number - 1)]);
      const at = before.lerp(now, smooth(0, 0.22, t - popList[number].t));
      const jolt = exp(-max(0, t - popList[number].t) * 7) * (t >= popList[number].t ? 1 : 0);
      look(at.x + 6, at.y + 8.5 + jolt * 0.3, at.z + (stage.isTall ? 16 : 12.5), at.x - 0.5, at.y + 0.6, at.z, jolt * 0.02, 0);
    },
    mirror: (t, u) => {
      const middle = runAt(t) - 40;
      look(middle + 40 - u * 10, 3.2, 62, middle, 8, 0);
    },
    roofs: (t, u) => {
      const head = runAt(t);
      const x = head - 80 + u * 58;
      look(x - 8, 17 - u * 3, 15, x + 14, 6, -2);
    },
    window: (t, u) => {
      const {deep, wide} = houseList[7].spec;
      const eye = toWorld(7, -wide * 0.62, 3.9, deep * 0.5 + 2.4);
      const aim = toWorld(1, 0, 3.4, 0);
      look(eye.x - 2, eye.y + 1.4, eye.z + Math.sign(eye.z) * (3 - u), aim.x, aim.y, aim.z * 0.4, 0, 0.06);
    },
    rest: (t, u) => {
      const head = runAt(t);
      look(head + 9 - u * 7, ground.height(head, 0) + 6 - u, 22 - u * 3, head - (stage.isTall ? 5 : 14), 3, -1, 0, 0.16);
    },
    ridge: (t, u) => {
      const at = poseOf(2, t);
      look(at.x + 5 - u * 2, at.y + houseList[2].height + 0.6, at.z + (at.z < 0 ? -9.5 : 9.5), at.x - 0.5, at.y + houseList[2].height - 0.3, at.z, 0, 0);
    },
    front: (t, u) => {
      const head = runAt(t);
      look(head + 20 - u * 6, ground.height(head + 14, 6) + 2.4 + u * 2, 9 - u * 4, head - 12, 6, -0.5);
    },
    arrive: (t, u) => {
      // from the bay: the town climbs its hill
      // along the shore: the sea and the boats on one side, the hill with the town on the other
      look(endX - 58 + u * 12, 15 + u * 3, -34 + u * 4, endX, 8, -13, 0, 0.14);
    },
    home: (t, u) => look(endX + 56 - u * 4, 21 + u * 4, 2 + u * 9, endX - 4, 6, -8, 0, 0.04),      // across the terraces down to the bay
    scratch: (t, u) => {
      const seat = seatList[SCRATCHER];
      const level = ground.height(seat.x, seat.z);
      look(seat.x + 13 - u * 2, level + 2, seat.z + 8 - u * 2, seat.x, level + 2.9, seat.z - 0.3, 0, 0.08);
    },
    leap: (t, u, event) => {
      const [from, to] = event.gorge;
      const middle = (from + to) / 2;
      if (u < 0.34) look(from + 26 - u * 16, 5.5, 25 - u * 10, from - 9, 3.5, -2, 0, 0.05);
      else if (u < 0.6) look(middle + 14 - (u - 0.34) * 34, -3 + (u - 0.34) * 8, 88 - (u - 0.34) * 40, middle + 2, 1, -4, 0, 0.05);      // between the two walls
      else if (u < 0.76) {
        const at = poseOf(12, t);
        look(at.x + 29, at.y - 5, at.z + 33, at.x - 4, at.y - 2, 0, sin(u * 9) * 0.06, 0);
      } else {
        // on the far side, following the houses as they come down
        const at = poseOf(5, t);
        const x = max(at.x, to - 6);
        look(x + 34, 4 + (u - 0.76) * 12, 25, x - 6, max(at.y, 4), 0, 0, 0.03);
      }
    },
    tower: (t, u) => {
      const {centre} = tower;
      if (u < 0.16) look(centre + 48 - u * 60, 6, 52 - u * 60, centre, 14 + u * 50, 0, 0, 0);
      else if (u < 0.6) {
        // climbing round it
        const share = (u - 0.16) / 0.44;
        const angle = 0.9 - share * 1.9;
        const out = stage.isTall ? 52 : 40;
        look(centre + sin(angle) * out, 16 + share * 40, cos(angle) * out, centre, 17 + share * 30, 0, sin(share * PI) * 0.06, 0);
      } else if (u < 0.69) look(centre + 30, 36, 90, centre, 31, 0, 0, 0);
      else if (u < 0.93) {
        const turned = max(0, t - mix(tower.from, tower.to, 0.7)) * 0.52;
        const x = centre + WHEEL * turned * smooth(0.66, 0.74, u);
        look(x + 20, 12, stage.isTall ? 90 : 68, x, 24, 0, 0, 0);
      } else look(runAt(t) + 16, 8, 48, runAt(t) - 30, 9, 0);
    },
    stampede: (t, u) => {
      const head = runAt(t);
      const pass = passAt(t);
      if (u < 0.1) look(head + 30, 15, 52, head - 36, 7, -20);
      else if (pass >= 0) {
        // low in the lane under a wide lens, the town coming on till its legs come down on both sides
        const x = lensX(pass);
        camera.fov = 58;
        look(x, ground.height(x, LANE) + 2.2, LANE + 3, townAt(pass, t, t).x, 11.5, LANE, sin(t * 9) * 0.015, 0.08);
      } else look(head - 20, 40, 78, head - 44, 3, -8);
    },
  };

  // 9. The picture of one second
  const feetList = [];
  let shotNow = shots[0];
  const colour = new THREE.Color();

  function place(t) {
    const place_ = max(0, shots.findLastIndex((shot) => shot.from <= t));
    const shot = shots[place_];
    const end = shots[place_ + 1]?.from ?? song.seconds;
    const u = clamp((t - shot.from) / (end - shot.from));
    shotNow = shot;
    const event = eventAt(t);
    const beat = clock.beatAt(t);
    const land = LANDS[shot.land];
    ground.state.now = t;
    ground.state.sea = shot.land === "coast" || shot.land === "sunrise";
    ground.state.flat = shot.land === "lake";
    ground.state.home = shot.land === "sunrise";
    ground.state.roll = event?.name === "stampede" ? smooth(event.from, event.from + 1.5, t) * (1 - smooth(event.to - 1.2, event.to, t)) : 0;
    const leap = event?.name === "leap" ? event : null;
    ground.state.gorge = leap?.gorge ?? null;
    const broken = leap ? t - mix(leap.from, leap.to, 0.22) : -1;
    earth.gorge.value.set(...(leap ? leap.gorge : [-9999, -9999]));
    earth.bite.value = leap ? 6 * smooth(0, 0.5, broken) : 0;
    posts.visible = !leap;      // the town is long gone from its hill, and the land there lies level with the gorge
    cliffs.show(leap?.gorge);
    cliffs.breakOff(leap?.gorge, broken, 6);

    rig.clear();
    feetList.length = 0;
    const running = smooth(32, 40, t) * (1 - smooth(172, 176, t));
    houseList.forEach((house, index) => {
      const pose = poseOf(index, t);
      setFromPose(house.group, pose);
      house.group.scale.setScalar(sizeAt(t, placeOfMain[index]));
      house.group.updateMatrixWorld();
      house.awake = smooth(wakeList[index] - 0.3, wakeList[index] + 0.4, t) * (1 - smooth(175, 178, t) * 0.8);
      house.single = shot.view === "still" || shot.view === "cup" ? 1 : 0;
      if (house.single) house.awake = index === 3 ? 1 : 0;
      const blow = shot.view === "pop" ? popList.findLast((hit) => hit.index === index && hit.t <= t) : null;
      const pop = blow ? exp(-(t - blow.t) * 2.6) * min(1, (t - blow.t) * 14) : 0;
      house.roof.position.y = pop * 3.4 + (house.awake && running ? song.pulse(song.kicks, t - index * 0.012, 14) * 0.16 : 0);
      house.roof.rotation.z = pop * 0.45 * (index % 2 ? 1 : -1);
      house.roof.rotation.x = -pop * 0.2;
      if (pose.rise > 0.03) {
        const legList = solveLegs(house, (when) => poseOf(index, when), t, clock, ground.height);
        if (index === SCRATCHER && t > END_AT + 6) {
          const rub = smooth(END_AT + 6, END_AT + 7, t);
          const spot = legList[1].knee.clone().lerp(legList[1].foot, 0.55 + sin(t * 8) * 0.3).add(V(0.4, 0, 0.5));
          legList[0].foot.lerp(spot, rub);
          legList[0].knee.lerp(legList[0].hip.clone().lerp(spot, 0.45).add(V(1.6, 0.7, 0.9)), rub);
        }
        rig.add(house.spec.legKind, legList);
        feetList.push({index, legList, pose});
      }
    });

    const inStampede = event?.name === "stampede";
    const inTower = event?.name === "tower";
    otherList.forEach((house) => {
      const {number} = house;
      house.group.visible = inStampede || inTower;
      if (!house.group.visible) return;
      const [town, seat] = [floor(number / 6), number % 6];
      const poseAt = inStampede ? (when) => townPose(town, seat, t, when) : (when) => moveToTower(spareAt(number, when), placeOfSpare[number], when);
      setFromPose(house.group, poseAt(t));
      house.group.scale.setScalar(sizeAt(t, placeOfSpare[number]));
      house.group.updateMatrixWorld();
      house.awake = 1;
      const legList = solveLegs(house, poseAt, t, clock, ground.height);
      rig.add(house.spec.legKind, legList, inStampede ? 1.2 : 1);
      if (inStampede && passAt(t) === town) feetList.push({index: HOUSES + number, legList, near: true});
    });
    markList.forEach((mark, town) => {
      mark.group.visible = inStampede;
      if (!inStampede) return;
      const poseAt = (when) => markPose(town, t, when);
      setFromPose(mark.group, poseAt(t));
      mark.run(t);
      // solved as a house's legs, then made great
      const {wide, deep, index} = mark.legs.spec;
      const small = (when) => {
        const pose = poseAt(when);
        return {...pose, x: pose.x / MARK_SIZE, y: pose.y / MARK_SIZE, z: pose.z / MARK_SIZE};
      };
      const legList = solveLegs({spec: {wide: wide / MARK_SIZE, deep: deep / MARK_SIZE, index}}, small, t, clock,
                                (x, z) => ground.height(x * MARK_SIZE, z * MARK_SIZE) / MARK_SIZE);
      for (const leg of legList) for (const key of ["hip", "knee", "foot"]) leg[key].multiplyScalar(MARK_SIZE);
      rig.add("column", legList, 2.2);
      if (passAt(t) === town) feetList.push({index: 100 + town, legList, near: true});
    });
    rig.finish();

    camera.fov = 46;
    cupAt(t);
    views[shot.event ?? shot.view](t, u, shot.event ? event ?? eventAt(shot.from + 0.1) : shot);
    camera.updateMatrixWorld();
    return {shot, event, land, beat, u};
  }

  // The cup stands on the sill of the one lit window, and shakes
  function cupAt(t) {
    const house = houseList[3];
    const glass = house.group.children.find((child) => child.material === paneMaterial);
    const list = glass.geometry.attributes.position;
    const middle = V();
    for (let index = 0; index < 6; index += 1) middle.add(V(list.getX(index), list.getY(index), list.getZ(index)));
    middle.divideScalar(6);
    const jump = song.pulse(song.kicks, t, 11);
    cup.position.copy(house.group.localToWorld(V(middle.x + 0.1 + sin(t * 40) * 0.012 * jump, middle.y - 0.5 + jump * 0.05, middle.z + 0.2)));
    cup.rotation.z = sin(t * 33) * 0.06 * jump;
    cup.visible = shotNow.view === "cup";
  }

  function paint(t, now, {shot, event, land, beat}) {
    // the light of the land
    colour.set(land.fog);
    scene.fog.color.copy(colour);
    scene.fog.density = land.thick * (shot.view === "far" || shot.view === "home" || shot.view === "arrive" || shot.event ? 0.5 : 1);
    sky.uniforms.top.value.set(land.top);
    sky.uniforms.low.value.set(land.low);
    sky.uniforms.disc.value.set(land.disc);
    sky.uniforms.discSize.value = land.discSize;
    sky.uniforms.stars.value = land.stars;
    sky.uniforms.cloud.value = land.cloud;
    sky.uniforms.now.value = t;
    sky.uniforms.flare.value = now.kick * 0.6;
    // the moon stands where the view can see it, low behind the town; the last sun stands over the bay
    const ahead = camera.getWorldDirection(V());
    const discWay = shot.land === "sunrise" ? V(-0.24, 0.13, -1).normalize()
      : V(ahead.x, 0, ahead.z).normalize().applyAxisAngle(V(0, 1, 0), shot.view === "title" ? 0.28 : -0.3).add(V(0, shot.view === "title" || shot.view === "far" ? 0.2 : 0.3, 0)).normalize();
    sky.uniforms.sunWay.value.copy(discWay);
    shared.skyTint.value.set(land.low);
    shared.strength.value = {coast: 0.7, sunrise: 0.5}[shot.land] ?? 1;      // by daylight a lamp indoors looks weak
    shared.puffLit.value.set(land.sun).lerp(colour.set(land.low), 0.5);
    shared.puffDark.value.set(land.fog).multiplyScalar(0.55);

    const focus = camera.position.clone().addScaledVector(ahead, 22);
    sun.color.set(land.sun);
    sun.intensity = land.sunPower * (1 + now.kick * 0.12);
    sun.position.copy(focus).add(V(...land.sunWay).multiplyScalar(90));
    sun.target.position.copy(focus);
    rim.color.set(shot.land === "coast" || shot.land === "sunrise" ? 0xffb070 : 0xff8a40);
    rim.intensity = 0.55 + now.loud * 0.8;
    rim.position.copy(focus).add(V(-land.sunWay[0] * 40, 14, -30));
    rim.target.position.copy(focus);
    fill.color.set(land.sky);
    fill.groundColor.set(land.floor);
    fill.intensity = land.fill;

    // the equalizer in the windows: 64 columns from the head to the tail
    const bandList = shared.bandList.value;
    for (let index = 0; index < 64; index += 1) bandList[index] = max(song.bandsAt(t)[index], song.bandsAt(t - 0.07)[index] * 0.8);
    shared.equalizer.value = smooth(33, 39, t) * (1 - smooth(172, 176, t)) * (shot.view === "still" || shot.view === "cup" || shot.view === "rest" || shot.view === "ridge" ? 0.3 : 1);

    const gap = event?.name === "leap" ? event.gorge : null;
    earth.show(focus.x, land, shot.land);
    const clearing = shot.view === "scratch" ? [seatList[SCRATCHER].x + 5, seatList[SCRATCHER].z + 2, 9] : null;
    lands.show(land.scenery, focus.x, {t, land, gap, clearing, eye: camera.position, aim: focus, gust: now.kick, head: t > 40 && t < END_AT ? runAt(t) : -1e4, force: smooth(36, 66, t) * (1 - restShare(t)) * (1 - smooth(169, 174, t)),
                                        shake: ground.state.roll, isSea: ground.state.sea});
    mirror.visible = shot.land === "lake";
    earth.mesh.visible = !mirror.visible;
    mirror.position.set(focus.x, 0, 0);
    mirror.material.uniforms.now.value = t;
    mirror.material.uniforms.tint.value.set(land.earthA);
    water.mesh.visible = shot.land === "coast" || shot.land === "sunrise";
    if (water.mesh.visible) {
      water.mesh.position.set(focus.x, -0.35, -160);      // on under the land, so no edge of the earth stands against the sky
      water.uniforms.now.value = t;
      water.uniforms.low.value.set(land.low);
      water.uniforms.top.value.set(land.top);
      water.uniforms.disc.value.set(land.disc);
      water.uniforms.sunWay.value.copy(discWay);
    }
    stairs.visible = shot.land === "sunrise";
    if (shot.land === "sunrise") sky.uniforms.discSize.value *= 0.6;
    // the ramp is laid from the bottom up as the houses climb it, and taken up again before the wheel
    const laid = event?.name === "tower" ? smooth(0.12, 0.34, shareOf(event, t)) * (1 - smooth(0.62, 0.68, shareOf(event, t))) : 0;
    ramp.visible = laid > 0;
    if (ramp.visible) {
      ramp.position.set(tower.centre, 0, 0);
      ramp.rotation.y = -(t - tower.from) * SPIN;
      for (const mesh of ramp.children) mesh.geometry.setDrawRange(0, floor(laid * STEPS) * 6);
    }

    paintSmallThings(t, now, {shot, event, beat, focus});
  }

  // Fire, sparks and smoke of one house's chimneys. The smoke stays where it left the chimney, so it trails behind the run
  function paintChimneys(t, house, {tall, running, isNear}) {
    const seed = house.column;
    house.mouthList.forEach((mouth, number) => {
      const at = house.group.localToWorld(V(...mouth));
      if (tall > 0.15) flames.add(at, {scale: [1 + tall * 0.34, tall * 1.7, 1]});
      if (!isNear || !house.awake) return;
      for (let puff = 0; puff < 6; puff += 1) {
        const age = (t * 0.55 + puff / 6 + seed * 0.37 + number * 0.5) % 1;
        const trail = (runAt(t) - runAt(t - age * 1.6)) * running;
        puffs.addPuff(at.clone().add(V(-trail + sin(age * 5 + seed) * 0.4, 0.5 + tall * 1.2 + age * (3 + (1 - running) * 4), sin(age * 4 + number + seed) * 0.6)),
                      0.5 + age * 2.6, (1 - age) * smooth(0, 0.1, age) * 0.55);
      }
      if (tall > 0.5) {
        for (let spark = 0; spark < 7; spark += 1) {
          const age = (t * 1.4 + spark / 7 + seed * 0.71) % 1;
          const trail = (runAt(t) - runAt(t - age * 0.7)) * running;
          glows.add(at.clone().add(V(-trail + sin(spark * 7 + age * 6) * age * 1.2, tall * (0.8 + age) + age * 2, cos(spark * 5 + age * 5) * age * 1.1)),
                    {scale: [0.32, 0.32, 1], tint: colour.set(0xffa83a).multiplyScalar(1 - age).getHex()});
        }
      }
    });
  }

  function paintSmallThings(t, now, {shot, event, beat, focus}) {
    flames.clear();
    puffs.clear();
    bricks.clear();
    links.clear();
    glows.clear();
    const bandList = shared.bandList.value;
    const tired = restShare(t);
    const running = smooth(32, 40, t) * (1 - smooth(172, 176, t));
    const inTower = event?.name === "tower";
    const towerShare = inTower ? shareOf(event, t) : 0;

    // fire and smoke from the chimneys, a second equalizer
    const nearList = houseList.map((house) => [house.group.position.distanceToSquared(focus), house]).sort(([one], [two]) => one - two);
    const everyList = [...nearList.map(([, house]) => house), ...otherList.filter((house) => house.group.visible)];
    everyList.forEach((house, order) => {
      const band = bandList[min(63, floor(house.column))];
      const all = inTower ? smooth(0.2, 0.34, towerShare) * (1 - smooth(0.66, 0.74, towerShare)) : 0;      // every chimney of the tower fires
      const tall = max(running * (1 - tired) * max(0, band - 0.18) * (event ? 4 : 2.8) * house.awake, all * (1.2 + band * 2.2));
      paintChimneys(t, house, {tall, running: inTower ? 1 - smooth(0.1, 0.3, towerShare) + smooth(0.92, 1, towerShare) : running, isNear: order < 26});
    });

    // dust where a foot has just come down; where the other towns run past the lens, earth and snow fly
    for (const {index, legList, near} of feetList) {
      const moving = runAt(t) - runAt(t - 0.5);
      for (const [number, leg] of legList.entries()) {
        if (leg.swing > 0 || leg.age === undefined || (moving < 0.4 && !near)) continue;
        const age = leg.age;
        if (age > 1) continue;
        const much = near ? 2.2 : 1;
        for (let puff = 0; puff < (near ? 5 : 3); puff += 1) {
          puffs.addPuff(leg.foot.clone().add(V(cos(puff * 1.3 + index) * (0.5 + age * 2) * much, 0.3 + age * much, sin(puff * 1.3 + index) * (0.5 + age * 2) * much)),
                        (0.7 + age * 2) * much, (1 - age) * 0.55 * (1 - leg.air));
        }
        if (near) throwBricks(bricks, t, t - age * beatSeconds, leg.foot, 14, index * 4 + number, ground.height, {speed: 6, up: 9, tint: number % 2 ? 0xdfe8f8 : 0x6a5446, size: 0.8});
      }
    }
    houseList.forEach((house, index) => {
      const home = sleepList[index];
      const start = wakeList[index] + (index ? 0.8 : 1.6);
      const foot = V(home.x, home.y, home.z);
      if (ground.state.home) return;
      throwBricks(bricks, t, start, foot.clone().add(V(0, 0.4, 0)), index ? 14 : 60, index, ground.height, {speed: 4.5, up: 3});
      if (index === 0) {
        throwBricks(bricks, t, start + 1.7, foot.clone().add(V(0, 1.2, 0)), 40, 7, ground.height, {speed: 3.5, up: 4, tint: 0x77726a, size: 1.2});
        throwBricks(bricks, t, start + 2.5, foot.clone().add(V(0, 4.5, 2.4)), 8, 3, ground.height, {speed: 1.5, up: 0.5, tint: 0xa4543a});
      }
      // the broken footing stays behind
      if (t > start) for (let stone = 0; stone < 14; stone += 1) {
        const angle = (stone / 14) * PI * 2;
        const [wide, deep] = [house.spec.wide / 2, house.spec.deep / 2];
        const x = home.x + clamp(cos(angle) * 1.5, -1, 1) * wide;
        const z = home.z + clamp(sin(angle) * 1.5, -1, 1) * deep;
        bricks.add(V(x, ground.height(x, z) + 0.15, z), {scale: [2.4, 1.6, 1.8], turn: [sin(stone * 3) * 0.2, atan2(-sin(angle), cos(angle)) + PI / 2, sin(stone * 7) * 0.25], tint: 0x6e675c});
      }
    });
    // a blow from below: the roof flies, its slates with it, a tongue of fire and a flash
    if (shot.view === "pop") {
      for (const hit of popList) {
        const age = t - hit.t;
        if (age < 0 || age > 2.5) continue;
        const house = houseList[hit.index];
        const top = house.group.localToWorld(V(0, house.eave + 0.4, 0));
        throwBricks(bricks, t, hit.t, top, 46, hit.index + 3, ground.height, {speed: 4.5, up: 11, tint: 0x4a5368, size: 1});
        throwBricks(bricks, t, hit.t, top, 14, hit.index + 9, ground.height, {speed: 3, up: 8, tint: 0x8a4a34, size: 0.9});
        if (age < 0.7) flames.add(top, {scale: [3.6, 6.5 * (1 - age / 0.7), 1]});
        if (age < 0.35) glows.add(top, {scale: [8, 8, 8], tint: colour.set(0xff9a30).multiplyScalar(1 - age / 0.35).getHex()});
        for (let puff = 0; puff < 9; puff += 1) {
          puffs.addPuff(top.clone().add(V(cos(puff * 2.4) * (0.5 + age * 2.5), 0.4 + age * (1 + (puff % 3)), sin(puff * 2.4) * (0.5 + age * 2))), 1.2 + age * 2.6, max(0, 0.8 - age * 0.45));
        }
      }
    }

    // lines, pipes and bridges between the houses that run together
    const hooked = !(inTower && towerShare > 0.02 && towerShare < 0.96);
    for (let index = 0; index + 2 < HOUSES && hooked; index += 1) {
      if (t < joinList[index] + 6 || t < joinList[index + 2] + 6 || t > END_AT) continue;
      const [one, two] = [houseList[index], houseList[index + 2]];
      const [first, second] = [one.spec, two.spec];
      const dir = one.group.position.z > 0 ? 1 : -1;
      const back = (house, sideways, y, z) => house.group.localToWorld(V(sideways * dir * house.spec.wide / 2, y, z));
      if (index % 3 === 0) links.washing(back(one, -1, first.floors * 2.3 - 0.2, 1), back(two, 1, second.floors * 2.3 - 0.5, 1), index, now.kick);
      else if (index % 3 === 1) links.bridge(back(one, -1, 2.6, 0.2), back(two, 1, 2.6, 0.2));
      else links.pipe(back(one, -1, 1.6, -0.6), back(two, 1, 1.6, -0.6));
      if (index % 4 === 0 && index + 3 < HOUSES) links.washing(one.group.localToWorld(V(0, 3.9, -first.deep / 2)), houseList[index + 1].group.localToWorld(V(0, 4.3, -houseList[index + 1].spec.deep / 2)), index + 5, now.snare);
    }
    if (inTower) paintTowerStreets(t, now, towerShare);

    // lamps: in the streets, and the two voices at the head and the tail
    lampPostList.forEach(([x, z]) => {
      if (abs(x - focus.x) > 90 || t > 90 || ground.state.gorge) return;
      glows.add(V(x, ground.height(x, z) + 4.15, z), {scale: [2.2, 2.2, 2.2], tint: 0xffb55c});
    });
    const band = (from, to) => bandList.slice(from, to).reduce((sum, value) => sum + value, 0) / (to - from);
    const woman = smooth(0.25, 0.65, band(30, 44)) * running;
    const man = smooth(0.3, 0.75, band(9, 20)) * running;
    const head = houseList[0];
    const tail = houseList[HOUSES - 1];
    const redAt = head.group.localToWorld(V(0, head.height + 0.9, 0));
    const blueAt = tail.group.localToWorld(V(0, tail.height + 0.9, 0));
    if (running > 0) {
      glows.add(redAt, {scale: [1.2 + woman * 5, 1.2 + woman * 5, 1], tint: colour.set(0xff2410).multiplyScalar(0.3 + woman * 0.7).getHex()});
      glows.add(blueAt, {scale: [1.2 + man * 5, 1.2 + man * 5, 1], tint: colour.set(0x2a68ff).multiplyScalar(0.3 + man * 0.7).getHex()});
    }
    redLamp.position.copy(redAt);
    redLamp.intensity = woman * 80 * (1 - tired * 0.85);
    blueLamp.position.copy(blueAt);
    blueLamp.intensity = man * 80 * (1 - tired * 0.85);

    // warm light spills from the houses nearest the view onto the street and the legs
    let used = 0;
    for (const [, house] of nearList) {
      if (used >= warmList.length) break;
      if (!house.awake) continue;
      const light = warmList[used];
      const column = bandList[min(63, floor(house.column))];
      light.position.copy(house.group.localToWorld(V(0, 1.2, house.spec.deep / 2 + 2)));
      light.intensity = house.awake * (house.single ? 3 : 7 + column * 17) * shared.strength.value ** 3;
      used += 1;
    }
    for (; used < warmList.length; used += 1) warmList[used].intensity = 0;

    paintGuests(t, now, {shot, event, beat, focus});
    flames.finish();
    puffs.finish();
    bricks.finish();
    links.finish(t);
    glows.finish();
  }

  // In the tower the streets are ramps from house to house, hung with lamps and washing, and it stands through a cloud
  function paintTowerStreets(t, now, towerShare) {
    const formed = smooth(0.24, 0.34, towerShare) * (1 - smooth(0.64, 0.68, towerShare));
    const cloud = smooth(0.14, 0.34, towerShare) * (1 - smooth(0.66, 0.76, towerShare));
    for (let puff = 0; puff < 150; puff += 1) {
      const [a, b, c] = [0.618, 0.414, 0.732].map((step) => ((puff + 1) * step) % 1);
      const angle = a * PI * 2 + t * (0.1 + b * 0.1);
      const out = 15 + b * b * 30;
      puffs.addPuff(V(tower.centre + cos(angle) * out, 25 + (c - 0.5) * 4 + sin(angle * 3) * 1.2, sin(angle) * out), 4 + c * 6, cloud * 0.26);
    }
    if (formed < 0.5) return;
    const houseAt = (place) => {
      const member = memberList[place];
      return member.main === undefined ? otherList[member.spare] : houseList[member.main];
    };
    for (let place = 0; place + 1 < HOUSES + EXTRAS; place += 1) {
      const [one, two] = [houseAt(place), houseAt(place + 1)];
      const edge = (house, side) => house.group.localToWorld(V(side * house.spec.wide / 2, 0.15, house.spec.deep / 2 - 0.4));
      links.bridge(edge(one, -1), edge(two, 1));
      if (place + TURN < HOUSES + EXTRAS && place % 3 === 0) {
        links.washing(one.group.localToWorld(V(0, one.eave - 0.3, one.spec.deep / 2 + 0.4)), houseAt(place + TURN).group.localToWorld(V(1.4, 0.3, two.spec.deep / 2 + 0.4)), place, now.kick);
      }
      if (place % 2 === 0) {
        const lamp = edge(one, -1).add(V(0, 1.5, 0));
        glows.add(lamp, {scale: [1.3, 1.3, 1], tint: colour.set(0xffc070).multiplyScalar(0.5 + now.kick * 0.4).getHex()});
      }
    }
  }

  // The guests: one in a view at most. And the cinema's sign, which is no guest
  function paintGuests(t, now, {shot, event, beat, focus}) {
    const from = shot.from;
    cat.visible = shot.view === "ridge";
    if (cat.visible) {
      const house = houseList[2];
      house.group.localToWorld(cat.position.set(-1.6 + (t - from) * 0.45, house.height + 0.12 + house.roof.position.y, 0));
      cat.rotation.set(0, house.group.rotation.y, 0);
      if (house.spec.gableFront) {
        house.group.localToWorld(cat.position.set(0, house.height + 0.12, -1.6 + (t - from) * 0.45));
        cat.rotation.y -= PI / 2;
      }
      cat.userData.walk(t);
      cat.scale.setScalar(1.25);
    }
    const crowShot = ["title", "stand", "street"].includes(shot.view);
    const base = shot.view === "stand" ? [sleepList[0].x - 4, sleepList[0].y + 7, sleepList[0].z - 3] : [focus.x - 4, 14, -6];
    crows.show(crowShot ? t : -1, shot.view === "stand" ? from + 3.2 : from + 0.5, V(...base), 1.1);
    oddments.bike.visible = shot.view === "roofs" && shot.land === "lake";
    if (oddments.bike.visible) {
      const at = houseList[14].group.position;
      oddments.bike.position.set(at.x - 3, at.y + 4.2 + sin(t * 3) * 0.2, at.z + 1.5);
      oddments.bike.rotation.set(0, 0, sin(t * 2.3) * 0.3 - 0.4);
      links.washing(V(at.x - 6, at.y + 5.8, at.z + 1.5), V(at.x, at.y + 5.8, at.z + 1.5), 2, now.kick);
    }
    paintLeap(t, event);

    const cinema = houseList[1];
    cinema.group.localToWorld(sign.position.set(0, cinema.spec.floors * 2.3 + 0.55, cinema.spec.deep / 2 + 0.75));
    sign.quaternion.copy(cinema.group.quaternion);
    sign.userData.run(beat);
  }

  // What floats beside the town in its leap, and what breaks at both rims
  function paintLeap(t, event) {
    oddments.piano.visible = false;
    if (event?.name !== "leap") return;
    const u = shareOf(event, t);
    const [from, to] = event.gorge;
    const lift = smooth(0.18, 0.4, u) * (1 - smooth(0.7, 0.86, u));
    if (lift > 0.05) {
      const at = houseList[8].group.position;
      oddments.piano.visible = true;
      oddments.piano.position.set(at.x + 4, at.y + 3 + lift * 3, 10);
      oddments.piano.rotation.set(t * 0.5, t * 0.35, t * 0.22);
    }
    // broken rock along both rims
    for (let stone = 0; stone < 150; stone += 1) {
      const [a, b] = [(stone * 0.618) % 1, (stone * 0.414) % 1];
      const rim = stone % 2;
      const z = (a - 0.5) * 100;
      if (!rim && abs(z) < 14 && u > 0.22) continue;
      const x = event.gorge[rim] + rimAt(z) * (rim ? 0.6 : 1) + (rim ? 0.6 : -0.6) + (b - 0.5) * 1.4;
      bricks.add(V(x, ground.height(x, z) + 0.05, z), {scale: [1 + b * 2.6, 1 + a * 2, 1.5 + b * 3], turn: [b - 0.5, a * 6, a - 0.5], tint: 0x6a5242});
    }
    for (let slate = 0; slate < 70; slate += 1) {
      const [a, b, c] = [0.618, 0.414, 0.732].map((step) => ((slate + 1) * step) % 1);
      bricks.add(V(from - 10 + a * 80 + sin(t * 0.7 + slate) * 1.5, 6 + b * 24 * lift + sin(t + slate) * 0.6, 4 + c * 10),
                 {scale: [lift, lift * 0.35, lift], turn: [t * (0.3 + a), slate, t * (0.2 + b)], tint: 0x3f4658});
    }
    if (u > 0.76) throwBricks(bricks, t, mix(event.from, event.to, 0.76), V(to + 1, 0.5, 2), 180, 9, (x, z) => (x < to ? -60 : ground.height(x, z)), {speed: 7, up: 9, tint: 0x6e675c, size: 1.8});
    // fog at three depths, and the spray where the water lands
    for (let cloud = 0; cloud < 270; cloud += 1) {
      const [a, b, c] = [0.618, 0.414, 0.732].map((step) => ((cloud + 1) * step) % 1);
      const layer = cloud % 3;
      puffs.addPuff(V(mix(from + 6, to - 6, a) + sin(t * 0.3 + cloud) * 2, -22 - layer * 11 - b * 5, (c - 0.5) * 130), 7 + layer * 2, 0.08 + layer * 0.08);
    }
    for (let spray = 0; spray < 40; spray += 1) {
      const age = (t * 0.5 + spray / 40) % 1;
      puffs.addPuff(V(to - 3 - age * 6 * ((spray % 5) / 5), -38 + age * 14, -17 + sin(spray * 3.7) * 5), 2 + age * 6, (1 - age) * 0.6);
    }
  }

  function draw(t, now) {
    shared.now.value = t;
    const state = place(t);
    paint(t, now, state);
    stage.render(t, now.kick * 0.25 + now.drop * 0.8);
  }

  // For the loader: is the camera inside something, and how much of the picture's width does the town fill
  function check(t) {
    place(t);
    const solids = [];
    const eye = camera.position;
    const span = ground.state.gorge;
    const inGorge = span && eye.x > span[0] + 6 && eye.x < span[1] - 6 && eye.y > -45;      // between the walls there is air
    if (!inGorge && eye.y < ground.height(eye.x, eye.z) + 0.3) solids.push("ground");
    const seenList = [...houseList, ...otherList].filter((house) => house.group.visible);
    for (const house of seenList) {
      const near = house.group.worldToLocal(eye.clone());
      if (abs(near.x) < house.spec.wide / 2 + 0.3 && abs(near.z) < house.spec.deep / 2 + 0.3 && near.y > -0.2 && near.y < house.height) {
        solids.push(`house ${house.spec.index}`);
        break;
      }
    }
    let [low, high] = [1, -1];
    const take = (point) => {
      const seen = point.project(camera);
      if (seen.z > 1 || abs(seen.y) > 1.1 || abs(seen.x) > 1.3) return;
      low = min(low, seen.x);
      high = max(high, seen.x);
    };
    for (const house of seenList) {
      const half = house.spec.wide / 2;
      for (const point of [V(-half, 1, 0), V(half, 1, 0), V(-half, house.height, 0), V(half, house.height, 0)]) take(house.group.localToWorld(point));
    }
    if (shotNow.event === "stampede") {
      for (const mark of markList.filter((one) => one.group.visible)) {
        mark.group.updateMatrixWorld();
        for (const x of [-8, 8]) for (const y of [0, 9]) take(mark.group.localToWorld(V(x, y, 0)));
      }
    }
    return {view: shotNow.event ?? shotNow.view, solids, wide: max(0, clamp(high, -1, 1) - clamp(low, -1, 1)) / 2};
  }

  return {draw, shots, eventList, check};
}
