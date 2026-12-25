// `dawn` for "Stay Till Sunrise": one night told by one roof over an old city, from the last stars to the first sun. In
// each chorus the terrace comes loose and rises on its string of bulbs, higher each time.
import * as THREE from "three";
import {buildLens, buildStuff, V} from "../kit/campervan-stuff.js";
import {buildCity, GROUND} from "../kit/dawn-city.js";
import {buildBirds, buildPull, buildSunrise} from "../kit/dawn-events.js";
import {buildHouse, buildRoof, buildRoom} from "../kit/dawn-props.js";
import {buildSky, hourAt, SUN_BEARING, sunWay} from "../kit/dawn-sky.js";
import {buildTerrace} from "../kit/dawn-terrace.js";
import {clamp, mix, smooth} from "../kit/song.js";

// where the terrace flies: second and height above the roof it stands on
const FLIGHT = [[0, 0], [41.4, 0], [50, 8], [64, 8], [72, 0], [94.4, 0], [103, 15], [128, 15], [134, 0], [141.2, 0], [152, 25], [172, 25], [179, 8]];
const flightAt = (t) => {
  let n = 0;
  while (n + 2 < FLIGHT.length && FLIGHT[n + 1][0] <= t) n += 1;
  return mix(FLIGHT[n][1], FLIGHT[n + 1][1], smooth(FLIGHT[n][0], FLIGHT[n + 1][0], t));
};

// the views. Each gives the eye, the aim and the lens; `s` runs 0 to 1 while it lasts, `h` is the terrace's height.
// `on` is what must stay in the picture. `tall` says how much further off the eye stands in the tall shape. Every kind
// has as many places for the eye as it returns: another side, height, distance or thing in front each time
const fromTo = (a, b, s) => V(...a).lerp(V(...b), s);
// an eye and an aim measured from the terrace's floor, wherever that flies
const onTerrace = (from, to, aim, fov, tall, on = [0, 0.9, 0]) => ({tall, at: (s, {h}) => ({eye: fromTo(from, to, s).add(V(0, h, 0)), aim: V(...aim).add(V(0, h, 0)), fov, on: V(...on).add(V(0, h, 0))})});
// from the town: the eye climbs a part of the way with the terrace, so that the town stays in the picture under it
const fromTown = (from, to) => ({tall: 1.15, at: (s, {h}) => ({eye: fromTo(from, to, s).add(V(0, h * 0.9, 0)), aim: V(0, h * 0.68 - 1.5, 0), fov: 48 + h * 0.4, on: V(0, h, 0)})});
// down into the town from beside the terrace
const intoStreets = (from, to, aim) => ({tall: 1, at: (s, {h}) => ({eye: fromTo(from, to, s).add(V(0, h * 0.5, 0)), aim: V(...aim), fov: 52, on: V(...aim)})});
const overCity = (from, to, climb, aim, sink, fov = 46) => ({tall: 1.2, at: (s, {h}) => ({eye: fromTo(from, to, s).add(V(0, h * climb, 0)), aim: V(aim[0], h * sink + aim[1], aim[2]), fov, on: V(0, h + 1, 0)})});
// behind the terrace as the sun sees it, looking over it toward the sun
const toSun = (far, near, aside, high, low) => ({tall: 1.45, at: (s, {h}) => ({eye: V(-SUN_BEARING.x * mix(far, near, s) + aside, h + mix(high, low, s), -SUN_BEARING.z * mix(far, near, s)), aim: V(SUN_BEARING.x * 14, h + 0.2, SUN_BEARING.z * 14), fov: 44, on: V(0, h + 0.9, 0)})});
// at the street, beside the first tram: `ahead` of it along its way, `aside` from its middle
const atTram = (ahead, aside, high, fov) => ({tall: 1, at: (s, {h, city, t}) => {
  const at = city.tramAt(t), eye = city.tramAt(t, -ahead * mix(1, 0.8, s)).add(V(0, high, aside));
  return {eye, aim: at.clone().add(V(ahead > 0 ? 2 : -1, 1.8, 0)), fov, on: at.clone().add(V(0, 1.8, 0))};
}});
// through the window of a dark room that stands `turn` round the terrace
const throughWindow = (turn, from, to) => ({tall: 1, room: turn, at: (s, {h}) => {
  const up = V(0, 1, 0);
  return {eye: fromTo(from, to, s).applyAxisAngle(up, turn).add(V(0, h, 0)), aim: V(0, h + 1.25, 0), fov: 50, on: V(0, h + 0.9, 0)};
}});
// close along the wet roof with the pigeons, the terrace beyond
const alongRoof = (from, to, fov) => ({tall: 1.1, at: (s, {h, roof}) => ({eye: roof.world(...from).lerp(roof.world(...to), s), aim: V(0, h * 0.7 + 0.2, 0), fov, on: V(0, h * 0.7 + 0.5, 0)})});
// from right above, the eye turning slowly while the cups turn on their saucers
const fromAbove = (high, off, aim, fov, turn) => ({tall: 1.25, spin: true, at: (s, {h}) => ({eye: V(Math.sin(turn + s * 0.5) * off, h + high, aim + Math.cos(turn + s * 0.5) * off), aim: V(0, h, aim), fov, on: V(0, h + 0.7, aim), up: V(-Math.sin(turn + s * 0.5), 0, -Math.cos(turn + s * 0.5))})});
// along the river, with the boat: `back` behind or ahead of it
const onRiver = (back, high, aside) => ({tall: 1, at: (s, {city, t}) => {
  const at = city.boatAt(t), x = at.x - back * mix(1, 0.85, s);
  return {eye: V(x, GROUND + high, city.riverZ(x) + aside), aim: at.clone().add(V(back > 0 ? 3 : -3, 1.4, -0.5)), fov: 50, on: at.clone().add(V(0, 1.4, 0))};
}});

const VIEWS = {
  near: [
    onTerrace([4.6, 2.9, 7.4], [1.8, 2.5, 8.4], [0, 1.0, -0.4], 40, 1.75),
    onTerrace([-7.4, 1.5, 4.6], [-6.4, 1.8, 6.0], [0, 1.0, -0.2], 40, 1.6),
    onTerrace([8.2, 5.2, 2.4], [7.2, 4.6, 4.6], [-0.2, 0.6, 0], 40, 1.6),
    onTerrace([0.9, 0.75, 6.2], [-0.7, 0.9, 5.8], [0, 1.35, -0.6], 48, 1.5),
  ],
  cups: [
    onTerrace([1.0, 1.62, 2.2], [-0.6, 1.5, 2.0], [0, 1.13, 0.45], 34, 1.3, [0, 0.95, 0.55]),
    // at the table's height, straight between the two cups
    onTerrace([0.2, 0.98, 2.5], [-0.15, 1.02, 2.15], [0, 1.02, 0.3], 36, 1.3, [0, 0.85, 0.45]),
    onTerrace([0.3, 2.45, 2.1], [-0.3, 2.25, 2.0], [0, 0.85, 0.4], 36, 1.3, [0, 0.9, 0.4]),
    onTerrace([0.75, 1.12, 1.85], [0.35, 1.16, 1.7], [0, 0.98, 0.35], 42, 1.3, [0, 0.85, 0.45]),
  ],
  bulbs: [
    onTerrace([-4.6, 3.5, 3.4], [-4.1, 3.2, -0.6], [1.6, 1.7, -2.2], 52, 1.45),
    onTerrace([4.8, 3.6, 2.8], [4.2, 3.3, -0.4], [-1.8, 1.5, -1.8], 52, 1.45),
    onTerrace([-4.4, 0.75, 3.6], [-3.4, 0.7, 4.2], [0.4, 2.5, -1.8], 55, 1.45),
  ],
  streets: [
    intoStreets([9, 6, -7], [14, 3, -15], [6, GROUND + 1, -34]),
    // close under the near tower, its dome and its lamps
    intoStreets([11, -3, -20], [13.5, -4.5, -23], [19, -3, -31]),
    intoStreets([-42, -8, -24], [-33, -9, -24], [-10, GROUND + 3, -24]),
  ],
  below: [
    fromTown([13, -6.5, -20], [8, -5, -21]),
    // from the foot of its own house, straight up the wall with the ivy
    {tall: 1.05, at: (s, {h}) => ({eye: fromTo([-7.6, -13.5, 7.6], [-6.6, -12, 8.2], s), aim: V(0, h * 0.8 - 2.5, 0), fov: 62, on: V(0, h * 0.8 - 2, 0)})},
    fromTown([-19, -6, -9], [-18, -5, -3]),
  ],
  flock: [onTerrace([-13, 5.5, 9], [-9, 4, 10], [1.5, 1.4, -2], 42, 1.4)],
  sunward: [toSun(9, 7, -1.8, 3.3, 2.6), toSun(6.2, 5.4, 1.6, 1.5, 1.7), toSun(10, 8.5, 0, 6.4, 5.6)],
  city: [
    overCity([-20, 13, 34], [-4, 16, 35], 0.8, [3, -3, -26], 0.55),
    // the terrace from its side, its house standing out of the town
    overCity([33, 0.5, -5], [30, 1.5, 4], 0.9, [-6, -3, 0], 0.8),
    overCity([-52, 33, -6], [-44, 34, -20], 0.5, [0, -8, -8], 0.4),
    overCity([34, 9, -62], [26, 10, -58], 0.7, [0, -1, 0], 0.75, 40),
  ],
  coat: [
    onTerrace([0.8, 2.2, 0.9], [0.4, 1.7, 1.5], [-2.6, 1.3, -0.45], 40, 1.35, [-2.6, 1.3, -0.6]),
    onTerrace([-0.5, 1.15, -0.95], [-0.8, 1.3, -0.5], [-2.7, 1.25, -0.6], 46, 1.35, [-2.6, 1.3, -0.6]),
    onTerrace([0.5, 2.8, 2.6], [-0.2, 2.6, 2.9], [-2.4, 1.0, -0.3], 42, 1.35, [-2.6, 1.3, -0.6]),
  ],
  behind: [
    onTerrace([-1.8, 2.3, 5.2], [1.4, 2.0, 4.8], [SUN_BEARING.x * 6, 0.7, -6], 46, 1.5, [0, 0.8, 0.2]),
    // from outside the side rail, across the whole terrace toward the coat
    onTerrace([4.7, 1.35, -0.9], [4.5, 1.5, 0.6], [-2.6, 1.05, 0.1], 46, 1.4, [0, 0.8, 0.2]),
    onTerrace([-4.4, 3.9, 4.6], [-3.4, 3.5, 5.2], [1.6, 0.4, -2], 46, 1.4, [0, 0.8, 0.2]),
  ],
  kettle: [
    onTerrace([0.95, 1.3, 1.45], [0.45, 1.2, 1.55], [0.06, 0.92, 0.18], 36, 1.3, [0.04, 0.75, 0.2]),
    onTerrace([-0.85, 1.05, 1.5], [-0.5, 1.1, 1.65], [0, 0.9, 0.15], 36, 1.3, [0.04, 0.75, 0.2]),
  ],
  // at street level: head on, from the front quarter, and from behind as it goes
  tram: [atTram(13, 1.2, 2.6, 44), atTram(8.5, -1.9, 2.2, 56),
    // from between the rails ahead of it, low, so that they shine toward the eye and it stands tall
    atTram(12.5, -0.8, 1.6, 46),
  ],
  window: [throughWindow(0, [0.5, 2.3, 10.7], [-0.4, 2.4, 10.3]), throughWindow(0.95, [-0.6, 2.0, 10.5], [0.3, 2.2, 10.2])],
  roof: [alongRoof([2.3, 0.75, 3.9], [1.9, 0.65, 3.0], 44),alongRoof([-3.1, -0.6, 3.2], [-2.7, -0.55, 2.2], 46)],
  above: [fromAbove(9.5, 1.2, 0.2, 40, 0), fromAbove(3.3, 1.7, 0.42, 38, -0.3)],
  river: [onRiver(12, 4.2, 3), onRiver(-11, 3.0, -2.5)],
};
// the views of each part of the night, one after another: a name and which of its places
const PARTS = [
  [0, "cups.0 city.0"],
  [7.7, "behind.0 streets.0 coat.0 near.0 tram.0 bulbs.0 window.0 roof.0 above.0"],
  [41.4, "below.0 near.1 flock.0 bulbs.1 kettle.0 cups.1 sunward.0"],
  [66.7, "tram.1 kettle.1 river.0 roof.1 coat.1 city.1 behind.1"],
  [94.4, "below.1 cups.2 flock.0 near.0 city.3 bulbs.2 sunward.1 near.2 streets.1 above.1"],
  [131.8, "cups.3 coat.2 window.1"],
  [141.2, "below.2 sunward.2 river.1 near.3 flock.0 bulbs.0 behind.2 streets.2 city.2 tram.2"],
  [176.8, "cups.1"],
].map(([start, names]) => [start, names.split(" ")]);

export function buildDawn({renderer, song, random, study}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1200);
  const size = renderer.getSize(new THREE.Vector2());
  camera.aspect = size.x / size.y;
  camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // the events' order is drawn first, so that no change to the scenery moves them
  const names = ["pull", "birds", "sun"];
  for (let n = 2; n > 0; n -= 1) { const k = Math.floor(random() * (n + 1)); [names[n], names[k]] = [names[k], names[n]]; }
  const stuff = buildStuff(), sky = buildSky(), lens = buildLens(renderer, scene, camera);
  scene.fog = new THREE.Fog(0x000000, 40, 300);

  // the sky of seven hours mirrored in what is wet and polished, made once
  const skyScene = new THREE.Scene(), maker = new THREE.PMREMGenerator(renderer);
  skyScene.add(sky.dome);
  const mirrors = [0, 30, 60, 90, 120, 150, 180].map((t) => { sky.set(t, hourAt(t), V()); return maker.fromScene(skyScene, 0, 0.1, 900).texture; });
  scene.add(sky.dome, sky.moon);

  const terrace = buildTerrace(stuff, random);
  scene.add(terrace.group);
  const city = buildCity(stuff, scene, random);
  const house = buildHouse(stuff, random, GROUND), room = buildRoom(stuff), roof = buildRoof(stuff, random, GROUND);
  scene.add(house, room.group, roof.group);
  const events ={pull: buildPull(stuff, scene, random), birds: buildBirds(scene, random), sun: buildSunrise(scene, random)};
  // the cords on which the terrace hangs when it flies, up into the sky
  const cords = terrace.corners.map((corner, n) => {
    const top = V(corner.x * 2.6, 60, corner.z * 2.6 - 6);
    const curve = new THREE.QuadraticBezierCurve3(corner, V(corner.x * 1.2, 22, corner.z * 1.3), top);
    const cord = stuff.part(scene, new THREE.TubeGeometry(curve, 60, 0.012, 4), "matte", 0x2a2028);
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({color: 0xffffff}), 46);
    const at = new THREE.Matrix4(), colour = new THREE.Color();
    for (let k = 0; k < 46; k += 1) {
      const point = curve.getPointAt((k + 1) / 48);
      beads.setMatrixAt(k, at.makeTranslation(point.x, point.y, point.z));
      beads.setColorAt(k, colour.set(0xffb050));
    }
    beads.frustumCulled = cord.frustumCulled = false;
    scene.add(beads);
    return {cord, beads, curve, n};
  });

  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 70});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  const hemi = new THREE.HemisphereLight();
  const warm = new THREE.PointLight(0xffa850, 12, 11, 1.5), low = new THREE.PointLight(0xff8a50, 4, 7, 1.6);
  scene.add(sun, sun.target, hemi, warm, low);

  // ---------- the plan ----------
  const pulse = song.buildPulse().map((one) => one.t);
  const beatAt = (t) => {
    let n = 0;
    while (n + 1 < pulse.length && pulse[n + 1] <= t) n += 1;
    return n + clamp((t - pulse[n]) / ((pulse[n + 1] ?? pulse[n] + 0.464) - pulse[n]));
  };
  const nearBeat = (t) => (t <= 0 ? 0 : pulse.reduce((best, beat) => (Math.abs(beat - t) < Math.abs(best - t) ? beat : best), pulse[0]));
  const BEATS = 24;
  const meanOver = (from, to) => { let sum = 0, count = 0; for (let t = from; t < to; t += 0.25) { sum += song.read(song.intensity, t); count += 1; } return sum / count; };
  const windows = [[41.4, 66.7], [94.4, 131.8], [141.2, 176.8]].map(([low2, high], k) => {
    let best = null;
    for (let n = 0; n + BEATS < pulse.length; n += 4) {
      const from = pulse[n], to = pulse[n + BEATS];
      if (from < low2 || to > high) continue;
      const loud = meanOver(from, to);
      if (!best || loud > best.loud) best = {name: names[k], from, to, loud};
    }
    return best;
  }).filter(Boolean);
  // every view of the song in order: a new one every eight beats, cut on the beat, never the one before again
  const shots = [];
  PARTS.forEach(([start, list], p) => {
    const from = nearBeat(start), to = p + 1 < PARTS.length ? nearBeat(PARTS[p + 1][0]) : song.seconds + 1;
    let beat = Math.round(beatAt(from)), k = 0;
    while (beat < beatAt(Math.min(to, song.seconds)) - 1) {
      const begin = pulse[beat], next = beat + 8;
      const end = next < beatAt(Math.min(to, song.seconds)) - 3 ? pulse[next] : to;
      let key = list[k % list.length];
      if (key === shots.at(-1)?.key) { k += 1; key = list[k % list.length]; }
      shots.push({from: begin ?? from, to: end, key});
      if (end === to) break;
      beat = next;
      k += 1;
    }
  });
  if (shots.length) shots[0].from = 0;
  // an event has its own views: it takes the place of the shots it covers
  const state = {view: "", on: V(), eye: V()};
  const EVENT_VIEWS = {
    pull: [
      (s, h) => ({eye: V(mix(-7, -4, s), h + 3.4, 11), aim: V(8, h + 8, -30), fov: 58}),
      (s, h) => ({eye: V(mix(-30, -22, s), h + 6, 26), aim: V(10, h + 30, -60), fov: 66}),
      (s, h) => ({eye: V(mix(2.5, -2, s), h + 1.5, 5.5), aim: V(3, h + 7, -12), fov: 64}),
      (s, h) => ({eye: V(-10, h + mix(14, 18, s), 30), aim: V(12, h + 20, -50), fov: 60}),
    ],
    birds: [
      (s, h) => ({eye: V(mix(-12, -8, s), h + 4, 15), aim: V(0, h + 4, -4), fov: 52}),
      (s, h) => ({eye: V(mix(3, -1, s), h + 1.6, 5.8), aim: V(-1, h + 3.4, -6), fov: 62}),
      (s, h) => ({eye: V(16, h - 5, 16), aim: V(-1, h + 3, -3), fov: 54}),
      (s, h) => ({eye: V(mix(-18, -12, s), h + 16, 24), aim: V(2, h + 1, -8), fov: 50}),
    ],
    sun: [
      (s, h) => ({eye: V(-SUN_BEARING.x * 12, h + 5, -SUN_BEARING.z * 12), aim: V(SUN_BEARING.x * 40, h - 1, SUN_BEARING.z * 40), fov: 52}),
      // low among the roofs, the sun standing behind the near tower
      (s, h) => ({eye: V(mix(-1, 2, s), mix(-6, -4.5, s), -14), aim: V(SUN_BEARING.x * 60, 3, SUN_BEARING.z * 60), fov: 62}),
      (s, h) => ({eye: V(mix(-2.5, -0.5, s), h + 2.2, 6), aim: V(SUN_BEARING.x * 8, h + 1.3, SUN_BEARING.z * 8), fov: 52}),
      (s, h) => ({eye: V(mix(-14, -6, s), mix(3, 8, s), 16), aim: V(SUN_BEARING.x * 60, -6, SUN_BEARING.z * 60), fov: 56}),
    ],
  };

  const shotAt = (t) => shots.findLast((one) => one.from <= t) ?? shots[0];
  const color = new THREE.Color();

  return {
    draw(t, now) {
      const bands = now.bands, beat = Math.max(now.kick, now.snare * 0.7), count = beatAt(t);
      const hour = hourAt(t);
      const event = windows.find((one) => t >= one.from && t < one.to);
      const height = flightAt(t) + (flightAt(t) > 0.5 ? Math.sin(t * 0.9) * 0.18 + beat * 0.1 : 0);
      for (const one of Object.values(events)) one.group.visible = false;
      let effect = {};
      if (event) {
        const one = events[event.name];
        one.group.visible = true;
        effect = one.draw(t - event.from, event.to - event.from, {t, beat, bands, hour, high: height}) ?? {};
      }
      terrace.group.position.y = height;
      terrace.group.rotation.set(Math.sin(t * 0.7) * 0.012 * Math.min(1, height / 4), 0, Math.sin(t * 0.9) * 0.015 * Math.min(1, height / 4));
      for (const {cord, beads, n} of cords) {
        cord.visible = beads.visible = height > 0.4;
        cord.position.y = beads.position.y = height;
        for (let k = 0; k < 46; k += 1) beads.setColorAt(k, color.setHSL(0.085, 0.95, 0.55).multiplyScalar(0.5 + (bands[(k * 3 + n * 16) % 64] ?? 0) * 1.4 + beat * 0.4));
        beads.instanceColor.needsUpdate = true;
      }
      // which view this moment has: an event's own, or the one of the list
      const now2 = shotAt(t);
      const [name, place] = (study || now2.key).split(".");
      const view = event ? null : (VIEWS[name] ?? VIEWS.near)[Number(place ?? 0)] ?? VIEWS.near[0];
      const slip = smooth(133, 138, t) * (1 - smooth(140, 146, t));
      terrace.update(t, {beat, bands, loud: now.intensity, light: smooth(140, 175, t), slip, spin: view?.spin ? t * 1.3 : 0, tint: color.copy(hour.low).lerp(new THREE.Color(0xfff4ec), 0.55).getHex()});
      room.group.visible = view?.room !== undefined;
      room.group.position.y = height;
      room.group.rotation.y = view?.room ?? 0;
      // the tall shape sees half as much from side to side, so its window is that much narrower
      room.group.scale.x = lens.isTall ? 0.55 : 1;
      room.update(t);
      roof.update(t, {beat});

      // under the velvet the morning burns
      const burn = effect.burn ?? 0;
      if (burn > 0) {
        for (const [key, value] of [["top", 0xb0508c], ["mid", 0xff6478], ["low", 0xffb058], ["cloud", 0xff4060], ["haze", 0xf08878], ["key", 0xffa070], ["sky", 0xe8a0b0]]) hour[key].lerp(new THREE.Color(value), burn);
        hour.stars *= 1 - burn;
        hour.power += burn * 0.8;
      }
      // ---------- the view ----------
      let shot, key;
      if (event) {
        const u = (t - event.from) / (event.to - event.from);
        const k = Math.min(3, Math.floor(u * 4));
        shot = EVENT_VIEWS[event.name][k](u * 4 - k, height);
        // where a view looks away from the terrace, at the sun or the sky, that is what it must hold
        shot.on = (event.name === "sun" && (k === 1 || k === 3)) || (event.name === "pull" && k === 3) ? shot.aim.clone() : V(0, height + 1, 0);
        key = `${event.name}:${k}`;
        if (lens.isTall) { shot.eye.sub(shot.aim).multiplyScalar(k === 2 ? 1.15 : 1.12).add(shot.aim); shot.fov += 12; }
      } else {
        shot = view.at(clamp((t - now2.from) / (now2.to - now2.from)), {h: height, city, roof, t});
        key = now2.key;
        if (lens.isTall) {
          shot.eye.sub(shot.aim).multiplyScalar(view.tall).add(shot.aim);
          shot.fov += 9;
        }
      }
      const {eye, aim, fov, on} = shot;
      eye.y += now.kick * 0.03;

      sky.set(t, hour, eye);
      sky.uniforms.sunSize.value = event?.name === "sun" ? 0.001 : 0.038;
      sky.uniforms.glow.value = effect.glow ?? 0;
      scene.environment = mirrors[clamp(Math.round(t / 30), 0, 6)];
      scene.environmentIntensity = 0.55;
      const way = sunWay(t);
      // one strong light from the sun's side, a second colour from the sky; the moon stands in before the sun is up
      sun.color.copy(hour.key);
      sun.intensity = hour.power;
      sun.position.set(mix(-0.5, way.x, smooth(90, 150, t)), mix(0.75, 0.3, smooth(110, 165, t)), mix(0.65, way.z * 0.6 + 0.4, smooth(90, 150, t))).normalize().multiplyScalar(30).add(V(0, height, 0));
      sun.target.position.set(0, height, 0);
      hemi.color.copy(hour.sky);
      hemi.groundColor.copy(hour.earth);
      hemi.intensity = 1.15;
      scene.fog.color.copy(hour.haze);
      scene.fog.near = 45;
      scene.fog.far = 330;
      warm.position.set(0, height + 2.3, 0.4);
      warm.intensity = (9 + beat * 5) * (1 - smooth(145, 172, t) * 0.7);
      low.position.set(0.2, height + 1.5, 1.6);
      low.intensity = 2.4;
      city.update(t, {bands, beat, hour, front: effect.front, gold: Math.max(effect.gold ?? 0, smooth(164, 178, t) * 0.4)});

      camera.position.copy(eye);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.up.copy(shot.up ?? V(0, 1, 0));
      camera.lookAt(aim);
      camera.updateMatrixWorld();
      state.view = key;
      state.on.copy(on);
      state.eye.copy(eye);
      lens.render(t, {glow: event?.name === "sun" ? 0.26 : 0.34});
    },
    facts() {
      return {seconds: song.seconds, events: windows.map(({name, from, to}) => ({name, from: +from.toFixed(2), to: +to.toFixed(2)})), views: shots.map((one) => `${one.from.toFixed(1)} ${one.key}`)};
    },
    check(t) {
      this.draw(t, song.at(t));
      scene.updateMatrixWorld();
      const solid = [];
      scene.traverseVisible((one) => {
        if (one.isMesh && !one.isInstancedMesh && !one.material.transparent && !one.material.isShaderMaterial && one.geometry.attributes.position.count < 20000) solid.push(one);
      });
      const ray = new THREE.Raycaster();
      ray.camera = camera;
      let near = 99;
      for (const [x, y] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
        ray.setFromCamera(new THREE.Vector2(x, y), camera);
        const hit = ray.intersectObjects(solid, false)[0];
        if (hit) near = Math.min(near, hit.distance);
      }
      const at = state.on.clone().project(camera);
      const seen = Math.abs(at.x) < 0.95 && Math.abs(at.y) < 0.95 && at.z < 1 ? 1 : 0;
      // in a view of the cups, five points of the name on the kettle's plate: how many are covered or out of the frame
      let hidden = 0;
      if (state.view.startsWith("cups")) for (const turn of [-0.45, -0.22, 0, 0.22, 0.45]) {
        const point = terrace.plate.localToWorld(V(Math.sin(turn) * 0.226, 0, Math.cos(turn) * 0.226));
        const on = point.clone().project(camera);
        ray.set(state.eye, point.clone().sub(state.eye).normalize());
        const covered = ray.intersectObjects(terrace.cups, true)[0];
        if (Math.abs(on.x) > 0.97 || Math.abs(on.y) > 0.97 || (covered && covered.distance < state.eye.distanceTo(point))) hidden += 1;
      }
      return {t, view: state.view, near, seen, hidden, under: Math.max(0, GROUND + 1.5 - state.eye.y)};
    },
  };
}
