// "Eat the Night": the night is served on a table without end, and somebody nobody sees eats it.
// The table (sky, cloth, clouds, candles, crystal glasses) stays; a course of its own is served on it in each part of the song,
// and three extreme things happen in the loud parts, in an order that the seed picks.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildBites, buildCrystal, buildFood, buildSoftTexture, buildTableware} from "../kit/feast-look.js";
import {buildSky, buildCloth, buildCloudSea, buildCandle, buildGlasses} from "../kit/feast-table.js";
import {COURSES, addSideDishes} from "../kit/feast-courses.js";
import {buildMoonEvent, buildSugarEvent, buildWhirlEvent} from "../kit/feast-events.js";
import {buildMoth, buildCat, buildSnail, buildTram} from "../kit/feast-guests.js";
import {buildCrumbGeometry} from "../kit/feast-food.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GLASS_COUNT = 64;
const EVENT_SLOTS = [78.4, 114.4, 162.9];

// What the silver and the glaze mirror: a blue room with candles and soft windows of light
function buildMirrorRoom(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x4a5ca8);
  const panel = (colour, strength, x, y, z, width, height) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide}));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(0xffc070, 4.5, -8, 6, 4, 5, 8);
  panel(0x80a8ff, 2.2, 9, 4, -2, 4, 9);
  panel(0xffffff, 2.5, 0, 11, 2, 9, 3);
  panel(0xff3090, 1.4, 4, 1, 9, 7, 1.2);
  panel(0x30ffa0, 0.9, -7, 0.5, -8, 8, 1);
  for (let number = 0; number < 14; number += 1) panel(0xffb050, 7, Math.cos(number * 2.4) * 10, 1 + (number % 4), Math.sin(number * 2.4) * 10, 0.35, 0.7);
  const maker = new THREE.PMREMGenerator(renderer);
  const texture = maker.fromScene(room, 0.02).texture;
  maker.dispose();
  return texture;
}

export function buildFeast({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.4, glowRadius: 0.45, glowFrom: 0.95, tallWider: 1.45, contrast: 0.3});
  const {scene, camera, isTall} = stage;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.environment = buildMirrorRoom(renderer);
  scene.environmentIntensity = 0.5;

  // The order of the three events is drawn before anything else, so that the seed alone decides it
  const orderPick = [0, 1, 2];
  for (let number = orderPick.length - 1; number > 0; number -= 1) {
    const other = Math.floor(random() * (number + 1));
    [orderPick[number], orderPick[other]] = [orderPick[other], orderPick[number]];
  }

  const soft = buildSoftTexture();
  const pulseList = song.buildPulse();
  const bigList = song.pickHits(pulseList, 1.2, 0.35);
  const beatNear = (second) => pulseList.reduce((best, hit) => (Math.abs(hit.t - second) < Math.abs(best.t - second) ? hit : best), pulseList[0]).t;
  // How many beats have gone by at second t, with the share of the one going on
  const beats = (t) => {
    let number = pulseList.findLastIndex((hit) => hit.t <= t);
    number = Math.max(0, number);
    const from = pulseList[number].t;
    const to = pulseList[number + 1]?.t ?? from + 60 / song.tempo;
    return number + clamp((t - from) / (to - from));
  };

  const tableBites = buildBites();
  const tableware = buildTableware(tableBites);
  const sky = buildSky();
  const cloth = buildCloth(tableBites);
  const clouds = buildCloudSea(random, soft);
  scene.add(sky.mesh, cloth, clouds.group, clouds.bed);
  const tableEdge = isTall ? 47 : 62;
  clouds.bed.scale.setScalar(tableEdge);

  // Candied fruit and crumbs strewn over the outer cloth, so that no view looks over an empty half
  const strew = (geometry, material, count, size, lift) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const spot = new THREE.Object3D();
    for (let number = 0; number < count; number += 1) {
      // In little heaps, all round the near side of the table
      const heap = Math.floor(number / 5);
      const turn = -2.1 + (heap * 0.618 % 1) * 4.2;
      const out = 29 + (heap * 0.377 % 1) * 17 + random() * 2.5;
      const big = size * (0.5 + random() * 0.8);
      spot.position.set(Math.sin(turn) * out + (random() - 0.5) * 3, big * lift, Math.cos(turn) * out + (random() - 0.5) * 3);
      spot.rotation.set(random() * 0.6, random() * 7, random() * 0.6);
      spot.scale.setScalar(big);
      spot.updateMatrix();
      mesh.setMatrixAt(number, spot.matrix);
    }
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const sweet = (colour, emissive) => new THREE.MeshPhysicalMaterial({color: colour, roughness: 0.15, clearcoat: 1, emissive});
  const fruit = new THREE.SphereGeometry(1, 16, 12);
  const candyList = [sweet(0xffa018, 0x6a3000), sweet(0xd01030, 0x400208), sweet(0x50d8a8, 0x0a3828), sweet(0xff60a0, 0x480c28)]
    .map((material) => strew(fruit, material, 90, 0.75, 0.8));
  strew(buildCrumbGeometry(random), sweet(0xc87828, 0x200c00), 420, 0.55, 0.4);

  // The great crystal glass that some views look through, filled as high as the sound's middle
  const lens = new THREE.Group();
  const lensOutline = [[0.02, 0], [2.6, 0], [2.4, 0.3], [0.4, 0.8], [0.35, 4], [1.6, 5.2], [2.7, 7], [2.5, 10]].map(([x, y]) => new THREE.Vector2(x, y));
  const lensShell = new THREE.Mesh(new THREE.LatheGeometry(lensOutline, 64), buildCrystal(0xffd8f0));
  const lensLiquid = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.55, 1, 48).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({color: 0xc01860, transparent: true, opacity: 0.42, depthWrite: false}));
  const lensFace = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xff80b0, transparent: true, opacity: 0.6, depthWrite: false}));
  lensLiquid.position.y = 5.3;
  lens.add(lensShell, lensLiquid, lensFace);
  scene.add(lens);

  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-26, 34, 20);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -36, right: 36, top: 36, bottom: -36, near: 5, far: 110});
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.05;
  const fill = new THREE.DirectionalLight(0xffffff, 0.9);
  fill.position.set(30, 14, -18);
  const around = new THREE.HemisphereLight(0xffffff, 0x000000, 0.55);
  const warmList = [new THREE.PointLight(0xffffff, 200, 55, 2), new THREE.PointLight(0xffffff, 200, 55, 2)];
  const accent = new THREE.PointLight(0xffffff, 60, 40, 2);
  scene.add(key, fill, around, ...warmList, accent);

  // The candles round the table, each burning as high as one part of the sound
  const candleSpotList = isTall
    ? [[-12, -10, 8, 0.55], [13, -13, 11, 0.6], [-20, -28, 16, 0.9], [20, -32, 20, 0.9], [-12, 19, 3, 0.45]]
    : [[-24, -5, 10, 0.75], [25, -9, 13, 0.8], [-34, -22, 17, 0.9], [34, -26, 19, 0.9], [-21, 13, 5, 0.6]];
  const candleList = candleSpotList.map(([x, z, height, radius]) => {
    const candle = buildCandle(height, radius, tableware, soft, random);
    candle.position.set(x, -0.1, z);
    scene.add(candle);
    return candle;
  });
  warmList.forEach((light, number) => light.position.set(candleSpotList[number][0] * 0.7, candleSpotList[number][2] + 9, candleSpotList[number][1] + 6));

  // The sixty-four glasses in tiers behind the plate, on silver steps
  const glasses = buildGlasses(GLASS_COUNT, soft);
  const steps = new THREE.Group();
  scene.add(glasses, steps);
  const perTier = isTall ? 16 : 32;
  const tierCount = GLASS_COUNT / perTier;
  const glassList = Array.from({length: GLASS_COUNT}, (_, number) => {
    const tier = Math.floor(number / perTier);
    const share = (number % perTier) / (perTier - 1);
    const reach = isTall ? 30 : 66;
    const x = (share - 0.5) * reach;
    const z = -(isTall ? 25 : 23) - tier * (isTall ? 3.2 : 4) + Math.pow(share - 0.5, 2) * (isTall ? 8 : 22);
    return {foot: [x, tier * (isTall ? 2.3 : 2.5) + 0.3, z], size: isTall ? 1.2 : 1.35};
  });
  for (let tier = 0; tier < tierCount; tier += 1) {
    const pointList = Array.from({length: 24}, (_, number) => {
      const [x, y, z] = glassList[tier * perTier + Math.round(number / 23 * (perTier - 1))].foot;
      return V(x * 1.03, y - 0.22, z);
    });
    steps.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pointList), 120, 0.22, 10), tableware.silver));
  }

  const kit = {random, song, soft, isTall, beatNear, beats, crystal: buildCrystal, food: (bites, skin, options) => buildFood(bites, skin, options)};
  const courseList = COURSES.map((build) => build(kit));
  courseList.forEach((course, number) => {
    course.from = number ? beatNear(course.from) : 0;
    course.viewList = course.views.map((view) => ({...view, at: view.from ? beatNear(course.from + view.from) - course.from : 0}));
    scene.add(course.group);
  });
  const eventList = [buildMoonEvent(kit), buildSugarEvent(kit), buildWhirlEvent(kit)];
  const moonEvent = eventList[0];
  const orderList = orderPick.map((number) => eventList[number]);
  orderList.forEach((event, number) => {
    event.from = beatNear(EVENT_SLOTS[number]);
    scene.add(event.group);
  });
  const moonWay = moonEvent.home.clone().sub(V(0, 14, 40)).normalize();

  // The empty plate and the morning stay bare
  [[0, 21], [1, 24], [2, 27], [3, 27], [4, 25], [5, 28], [6, 19], [7, 23], [9, 29]].forEach(([number, radius]) => addSideDishes(kit, courseList[number].group, radius));

  // The guests
  const moth = buildMoth(random);
  moth.scale.setScalar(isTall ? 1.3 : 1.6);
  courseList[0].group.add(moth);
  const cat = buildCat(random, courseList[2].group.userData.tableware.porcelain, courseList[2].group.userData.tableware.gold);
  cat.scale.setScalar(0.82);
  courseList[2].group.add(cat);
  const snail = buildSnail(random);
  courseList[4].group.add(snail);
  const tram = buildTram(courseList[6].group.userData.pantry);
  courseList[6].group.add(tram);

  function draw(t) {
    const now = song.at(t);
    const beat = song.pulse(pulseList, t, 7);
    const hit = song.pulse(bigList, t, 5);
    const course = courseList.findLast((one) => one.from <= t) ?? courseList[0];
    const event = orderList.find((one) => t >= one.from && t < one.from + one.long);
    const local = event ? t - event.from : 0;
    const place = event ?? course;
    const moment = event ? event.moment(local) : {gone: false, flash: 0, shake: 0};
    for (const one of courseList) one.group.visible = !event && one === course;
    for (const one of eventList) one.group.visible = one === event;

    // Its sky and its light
    for (const name of ["top", "mid", "low", "cloud"]) sky.uniforms[name].value.set(place.sky[name]);
    sky.uniforms.stars.value = place.sky.stars;
    sky.uniforms.time.value = t;
    sky.uniforms.flash.value = moment.flash;
    const isMoonTaken = t > moonEvent.from + 3.6;
    const morning = courseList.at(-1);
    const isMorning = course === morning && !event;
    // Where the eye stands. It comes a little closer on each strong beat and is thrown about by a blow
    let eye, look, fov, view = null;
    if (event) ({eye, look, fov} = event.view(local));
    else {
      view = course.viewList.findLast((one) => one.at <= t - course.from) ?? course.viewList[0];
      const since = t - course.from - view.at;
      look = V(...view.look);
      // In a tall picture some views look farther back, so that the plate sits lower
      if (isTall) look.z -= view.back;
      if (view.slide) look.addScaledVector(V(...view.slide), since);
      if (isTall) look.y += view.up;
      // Far off in a tall picture the eye stands higher, so that the table fills more of its height
      const way = V(...view.way).add(V(0, isTall && view.clouds ? 0.75 : 0, 0)).normalize().applyAxisAngle(V(0, 1, 0), view.turn * since + Math.sin(t * 0.21) * (view.slide ? 0 : 0.012));
      eye = look.clone().addScaledVector(way, (view.far + view.push * since) * (isTall ? view.tall : 1));
      fov = view.fov;
    }

    // The great glass stands between the eye and the plate, a little to one side
    lens.visible = !!view?.glass;
    if (lens.visible) {
      const first = V(...view.look).addScaledVector(V(...view.way).normalize(), view.far * (isTall ? view.tall : 1));
      const ahead = V(...view.look).sub(first).normalize();
      const flat = V(ahead.x, 0, ahead.z).normalize();
      const away = isTall ? 11 : 9.5;
      const size = Math.max(0.55, (first.y + ahead.y * away) / 7.4);
      lens.position.copy(first).addScaledVector(flat, away).addScaledVector(V(-flat.z, 0, flat.x), (isTall ? 1.4 : 3.6) * size);
      lens.position.y = 0;
      lens.scale.setScalar(size);
      const high = 1.2 + song.bandAt(t, 0.3) * 2.6;
      lensLiquid.scale.set(2.1 + high * 0.1, high, 2.1 + high * 0.1);
      lensFace.position.y = 5.3 + high;
      lensFace.scale.setScalar(2.1 + high * 0.1);
    }

    // The moon of the event is a thing on the stage until it is taken; after that the sky keeps the bite it left
    const isHanging = event === moonEvent;
    sky.uniforms.moonWay.value.copy(isHanging ? moonEvent.home.clone().sub(eye).normalize() : moonWay);
    if (isTall && !isHanging) sky.uniforms.moonWay.value.set(moonWay.x * 0.4, moonWay.y, moonWay.z).normalize();
    sky.uniforms.moonSize.value = isMorning || isHanging && !moment.gone ? 0 : isHanging ? moonEvent.reach / eye.distanceTo(moonEvent.home) : 0.11;
    sky.uniforms.moonGone.value = isMoonTaken ? 1 : 0;
    sky.uniforms.sunSize.value = isMorning ? 0.085 : moment.sun ?? 0;
    sky.uniforms.sunWay.value.set(isTall ? -0.08 : -0.3, moment.sun ? 0.22 : mix(0.075, 0.15, smooth(morning.from, song.seconds, t)), -1).normalize();
    clouds.colour(place.sky.cloud, place.sky.low);
    clouds.group.rotation.y = t * 0.004;
    cloth.material.color.set(place.cloth);
    const light = place.light;
    key.color.set(light.key);
    key.intensity = light.keyPower * (1 + hit * 0.12);
    fill.color.set(light.fill);
    around.color.set(light.sky);
    around.groundColor.set(light.ground);
    warmList.forEach((one, number) => {
      one.color.set(light.warm);
      one.intensity = 90 + song.bandAt(t, [0.05, 0.3][number]) * 220;
    });
    accent.color.set(light.accent);
    accent.position.set(...(moment.glowAt ?? light.accentAt));
    accent.intensity = moment.glow ?? 20 + now.bass * 90;
    accent.distance = moment.glow ? 90 : 40;

    // The glasses and candles. In the morning they are empty and out
    // The strewn fruit stays off the cloth where the plate is empty, and where the sauce of the morning lies
    for (const mesh of candyList) mesh.visible = event ? true : course !== courseList[8] && course !== morning;
    for (let number = 0; number < GLASS_COUNT; number += 1) {
      const {foot, size} = glassList[number];
      const level = isMorning ? 0.02 : song.bandAt(t, number / (GLASS_COUNT - 1));
      glasses.userData.set(number, foot, size, level, isMorning ? 0 : now.kick, t);
    }
    glasses.userData.finish();
    candleList.forEach((candle, number) => {
      candle.userData.burn(t + number * 3.1, song.bandAt(t, [0.05, 0.3, 0.55, 0.85, 0.16][number]));
      candle.visible = !(number === 4 && (event || course !== courseList[0]));
      for (const part of candle.children.slice(-2)) part.visible = !isMorning;
    });

    if (event) event.update(t, local, now, beat);
    else {
      course.update(t, now, beat);
      moth.userData.fly(t, V(isTall ? -5 : -11, 9 + Math.sin(t * 0.4) * 1.2, isTall ? 0 : 1), 2.2);
      cat.position.set(-4.5, 3.3 + Math.sin(t * 1.1) * 0.12, 11);
      // It lies with its face to where the eye stands in each view of the lake
      cat.rotation.y = [0.85, 2.4, -0.1][course === courseList[2] ? courseList[2].viewList.indexOf(view) : 0];
      cat.userData.breathe(t);
      const crawl = t - courseList[4].from;
      snail.position.set(6 - crawl * 0.28, 0.45, 11.5);
      snail.userData.look(t);
      // It runs behind the pudding while the pudding is bitten
      const ride = 0.35 - (t - courseList[6].from) * 0.45;
      tram.position.set(Math.cos(ride) * 8.8, 0.45, Math.sin(ride) * 8.8);
      tram.rotation.y = -ride - Math.PI / 2;
      tram.scale.setScalar(1.15);
    }

    // Far off, the table ends and the clouds take it
    const isFar = !!view?.clouds;
    cloth.userData.edge.value = isFar ? tableEdge : 1000;
    clouds.bed.visible = isFar;
    eye.sub(look).multiplyScalar(1 - hit * 0.035).add(look);
    eye.y += now.kick * 0.09 + Math.sin(t * 47) * moment.shake * 0.45;
    eye.x += Math.sin(t * 39) * moment.shake * 0.4;
    camera.position.copy(eye);
    camera.fov = fov - beat * 0.6;
    camera.lookAt(look);
    sky.mesh.position.copy(eye);
    stage.render(t, hit * 0.12 + moment.flash * 0.5);
  }

  return {draw, probe: {scene, camera}, plan: {courses: courseList.map((one) => Number(one.from.toFixed(2))),
                                              events: orderList.map((one) => [one.name, Number(one.from.toFixed(2)), Number((one.from + one.long).toFixed(2))])}};
}
