// `moonwalk` for "Barefoot on the Moon": a trail of bare footprints that walks by itself over the moon, on the beat, and
// each print does something. It walks, floats, hops, dances round a crater, slides down a dune, and comes home to two
// worn shoes at the edge of town.
import * as THREE from "three";
import {V, buildLens, buildStuff} from "../kit/campervan-stuff.js";
import {anchorOf, buildFlower, buildMarble, buildTide} from "../kit/moonwalk-events.js";
import {EARTH_WAY, buildGround, buildLand, buildSky} from "../kit/moonwalk-ground.js";
import {ACT_COLOURS, LONG, buildPrints, planSteps, walkerAt} from "../kit/moonwalk-steps.js";
import {buildThings} from "../kit/moonwalk-things.js";
import {clamp, mix, smooth} from "../kit/song.js";

// the light of each part: the sky's foot and top, its two rivers of light, the sun, and the fill from all round
const MOODS = [
  {t: 0, low: 0x8a4a90, top: 0x1c1c5c, one: 0x8a3478, two: 0x1c6890, sun: 0xffc09a, sky: 0x8a80d8, earth: 0x386070},
  {t: 16, low: 0x5a58a8, top: 0x141c54, one: 0x54308a, two: 0x147880, sun: 0xffd8a0, sky: 0x7890e0, earth: 0x485070},
  {t: 48, low: 0x8868b8, top: 0x2c2468, one: 0x9850a0, two: 0x3868b0, sun: 0xffc8d8, sky: 0xb098e8, earth: 0x605080},
  {t: 62, low: 0x943870, top: 0x1c1450, one: 0xb02880, two: 0x108090, sun: 0xffb878, sky: 0x9878d8, earth: 0x285868},
  {t: 92, low: 0xa05848, top: 0x241850, one: 0xa84840, two: 0x6c38a0, sun: 0xffcc70, sky: 0x9080d0, earth: 0x685048},
  {t: 116, low: 0x286878, top: 0x0c2450, one: 0x18808c, two: 0x503898, sun: 0xc8e8ff, sky: 0x68a0d0, earth: 0x385868},
  {t: 130, low: 0xa04468, top: 0x221458, one: 0xc03868, two: 0x2868b8, sun: 0xffb088, sky: 0xa888e0, earth: 0x704858},
  {t: 158, low: 0x6c38a8, top: 0x141050, one: 0x8830b8, two: 0xc07820, sun: 0xffe0a0, sky: 0x9c80e8, earth: 0x806040},
  {t: 172, low: 0xc0706c, top: 0x28286c, one: 0xc05c60, two: 0x406cb0, sun: 0xffbc80, sky: 0xb0a0d8, earth: 0x785860},
];
const KEYS = ["low", "top", "one", "two", "sun", "sky", "earth"];
function moodAt(t) {
  let n = 0;
  while (n + 2 < MOODS.length && MOODS[n + 1].t <= t) n += 1;
  const a = MOODS[n], b = MOODS[n + 1], share = clamp((t - a.t) / (b.t - a.t));
  return Object.fromEntries(KEYS.map((key) => [key, new THREE.Color(a[key]).lerp(new THREE.Color(b[key]), share)]));
}

// the views of the walk, in order: from which second, how many beats each lasts, and which
const SCRIPT = [
  // the song starts with cuts on the beat, one print after another from a new side, before the whole walk is shown
  [0, 2, "macro top macro front macro side"],
  [8.2, 4, "high"],
  [10.6, 8, "low side hammock front top earth"],
  [44.8, 8, "orbit palm"],
  [55.3, 6, "side low high front tent earth orbit"],
  [83.2, 4, "crater crystals top kettle"],
  [95.0, 6, "slide side low top"],
  [111.8, 6, "macro earth"],
  [122.2, 6, "side front guitar high low orbit far earth"],
  [155.7, 4, "side front top low"],
  [166.9, 6, "front side"],
  [173.0, 5, "shoes name"],
];
const EVENT_BEATS = 16;
const WINDOWS = [[55.3, 83.2], [83.5, 111.8], [125, 167]];

export function buildMoonwalk({renderer, song, random, study}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
  const size = renderer.getSize(new THREE.Vector2());
  camera.aspect = size.x / size.y;
  camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // the events' order is drawn first, so that no change to the scenery moves them
  const names = ["marble", "tide", "flower"];
  for (let n = 2; n > 0; n -= 1) { const k = Math.floor(random() * (n + 1)); [names[n], names[k]] = [names[k], names[n]]; }

  const pulse = song.buildPulse().map((one) => one.t);
  const plan = planSteps(pulse, song.seconds, random);
  const {steps} = plan;
  const stuff = buildStuff(), sky = buildSky(), lens = buildLens(renderer, scene, camera);
  const land = buildLand(plan, random);
  const {height} = land;
  scene.fog = new THREE.Fog(0x000000, 90, 560);

  // the sky of several hours mirrored in what shines, made once
  const skyScene = new THREE.Scene(), maker = new THREE.PMREMGenerator(renderer);
  skyScene.add(sky.dome);
  const HOURS = [0, 30, 60, 90, 120, 150, 180];
  const mirrors = HOURS.map((t) => { sky.set(t, moodAt(t), V(), 0); return maker.fromScene(skyScene, 0, 0.1, 1000).texture; });
  scene.add(sky.dome, sky.earth);

  const ground = buildGround(stuff, scene, land, plan, random);
  const prints = buildPrints(stuff, scene, steps, height, land.normal, random);
  const things = buildThings(stuff, scene, land, steps, random);
  const sunDirection = V(0.74, 0.34, 0.5).normalize();
  const events = {marble: buildMarble(stuff, scene, land, sky.uniforms.sunWay), tide: buildTide(stuff, scene, land, steps), flower: buildFlower(scene, land, steps, prints.petal, random)};

  const sun = new THREE.DirectionalLight(0xffffff, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 190});
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  const fill = new THREE.DirectionalLight(0x4880ff, 0.9), hemi = new THREE.HemisphereLight();
  scene.add(sun, sun.target, fill, hemi);
  fill.position.set(-0.6, 0.5, -0.7);

  // ---------- the plan ----------
  const beatAt = (t) => {
    let n = 0;
    while (n + 1 < pulse.length && pulse[n + 1] <= t) n += 1;
    return n + clamp((t - pulse[n]) / ((pulse[n + 1] ?? pulse[n] + 0.7) - pulse[n]));
  };
  const nearBeat = (t) => (t <= 0 ? 0 : pulse.reduce((best, beat) => (Math.abs(beat - t) < Math.abs(best - t) ? beat : best), pulse[0]));
  const meanOver = (from, to) => { let sum = 0, count = 0; for (let t = from; t < to; t += 0.25) { sum += song.read(song.intensity, t); count += 1; } return sum / count; };
  const windows = WINDOWS.map(([low, high], k) => {
    let best = null;
    for (let n = 0; n + EVENT_BEATS < pulse.length; n += 2) {
      const from = pulse[n], to = pulse[n + EVENT_BEATS];
      if (from < low || to > high) continue;
      const loud = meanOver(from, to);
      if (!best || loud > best.loud) best = {name: names[k], from, to, loud};
    }
    return best;
  }).filter(Boolean);
  const shots = [];
  SCRIPT.forEach(([start, beats, list], p) => {
    const kinds = list.split(" "), end = p + 1 < SCRIPT.length ? nearBeat(SCRIPT[p + 1][0]) : song.seconds + 1;
    let from = nearBeat(start);
    for (let k = 0; k < kinds.length && from < end - 0.05; k += 1) {
      const next = pulse[Math.round(beatAt(from)) + beats] ?? end;
      // the last view of a part runs to its end
      const to = k + 1 === kinds.length || next > end - 1.2 ? end : next;
      shots.push({from, to, kind: kinds[k]});
      from = to;
    }
  });
  shots[0].from = 0;
  const counts = {};
  for (const shot of shots) {
    shot.turn = counts[shot.kind] = (counts[shot.kind] ?? -1) + 1;
    shot.a = random();
    shot.b = random();
    const loud = song.read(song.intensity, shot.from);
    const guests = ["crab", "plane", "snail", null];
    shot.guest = shot.from < 11 || shot.kind === "shoes" || shot.kind === "name" || shot.kind === "macro" ? null : guests[Math.floor(random() * (loud > 0.52 ? 3 : 4))];
  }
  const shotAt = (t) => shots.findLast((one) => one.from <= t) ?? shots[0];

  // where the walk is and which way it goes, taken calmly over a second and a half
  const along = (t) => {
    const at = walkerAt(steps, t, height, true).at;
    const ahead = walkerAt(steps, t + 1.4, height, true).at, behind = walkerAt(steps, Math.max(0, t - 1.4), height, true).at;
    const forward = ahead.sub(behind).setY(0);
    if (forward.lengthSq() < 0.5) { const way = walkerAt(steps, t, height, true).way; forward.set(Math.sin(way), 0, -Math.cos(way)); }
    forward.normalize();
    return {at, forward, across: V(-forward.z, 0, forward.x)};
  };
  const UP = V(0, 1, 0);
  const plus = (base, ...parts) => parts.reduce((sum, [way, far]) => sum.addScaledVector(way, far), base.clone());
  // the newest print at a moment
  const printAt = (t) => steps.findLast((one) => one.t <= t + 0.05) ?? steps[0];
  const earthFlat = V(EARTH_WAY.x, 0, EARTH_WAY.z).normalize(), earthSide = V(-earthFlat.z, 0, earthFlat.x);

  // every view gives the eye, the aim and the lens; `s` runs 0 to 1 while it lasts, `a` and `b` are its own two draws
  const beside = (name) => (t, s, {a: draw, b}) => {
    const place = things.places[name];
    const {at, way} = walkerAt(steps, place.t, height, true);
    const out = place.at.clone().sub(at).setY(0), far = out.length();
    out.normalize();
    const run = V(Math.sin(way), 0, -Math.cos(way)), side = draw < 0.5 ? -1 : 1;
    const eye = plus(at, [out, far + 8 + b * 3], [run, side * mix(9, 6, s)], [UP, 5 + b * 2]);
    return {eye, aim: plus(at, [out, far * 0.6], [UP, 1.3]), fov: 46};
  };
  const side = (shot) => ((shot.turn + (shot.a < 0.5 ? 0 : 1)) % 2 ? 1 : -1);
  const VIEWS = {
    low: (t, s, shot) => {
      const {at, forward, across} = along(t), k = side(shot);
      return {eye: plus(at, [forward, -(7 + shot.a * 4 + shot.turn)], [across, k * (2 + shot.b * 4)], [UP, 2.6 + shot.b * 1.4]), aim: plus(at, [forward, 2.5], [UP, 0.3]), fov: 46};
    },
    top: (t, s, shot) => {
      const {at, forward, across} = along(t), k = side(shot), turn = (shot.turn % 4) * 0.8 + shot.a;
      const up = forward.clone().applyAxisAngle(UP, k * turn * 0.6 + s * 0.25);
      return {eye: plus(at, [forward, -3], [across, k * 2], [UP, 13 + shot.b * 8 + (shot.turn % 3) * 4]), aim: plus(at, [forward, -2.5]), fov: 44, up};
    },
    side: (t, s, shot) => {
      const {at, forward, across} = along(t), k = side(shot);
      const jump = walkerAt(steps, t, height).at.y - at.y;
      return {eye: plus(at, [across, k * (12 + shot.a * 5 + (shot.turn % 3) * 2.5)], [forward, shot.b * 7 - 3], [UP, 2.4 + (shot.turn % 3) * 2.2]), aim: plus(at, [forward, -1.5], [UP, 1.2 + jump * 0.45]), fov: 42};
    },
    macro: (t, s, shot) => {
      const one = printAt(shot.from + 0.1), q = V(one.x, height(one.x, one.z), one.z);
      const forward = V(Math.sin(one.way), 0, -Math.cos(one.way)), across = V(-forward.z, 0, forward.x);
      const round = shot.turn * 1.9 + shot.a * 2 + s * 0.35;
      const out = plus(V(), [forward, Math.cos(round)], [across, Math.sin(round)]);
      return {eye: plus(q, [out, mix(5.4, 4.4, s) + shot.b], [UP, 3.0 + (shot.turn % 3) * 1.1]), aim: plus(q, [UP, 0.45]), fov: 40};
    },
    front: (t, s, shot) => {
      const {at, forward, across} = along(t), k = side(shot);
      return {eye: plus(at, [forward, 10 + shot.a * 5], [across, k * (1.5 + shot.b * 6)], [UP, 3 + (shot.turn % 3) * 2]), aim: plus(at, [forward, -2], [UP, 0.8]), fov: 42};
    },
    earth: (t, s, shot) => {
      const {at} = along(t), k = side(shot);
      return {eye: plus(at, [earthFlat, -(11 + shot.a * 4 + shot.turn * 1.5)], [earthSide, k * (2 + shot.b * 4)], [UP, 3 + (shot.turn % 2) * 2.5]), aim: plus(at, [earthFlat, 14], [UP, 3.4]), fov: 56};
    },
    orbit: (t, s, shot) => {
      const {at} = along(t), round = shot.a * 6.28 + shot.turn * 2.1 + s * 1.7 * side(shot);
      return {eye: plus(at, [V(Math.cos(round), 0, Math.sin(round)), 9 + shot.b * 4 + shot.turn], [UP, 4 + shot.b * 5]), aim: plus(at, [UP, 0.7]), fov: 44};
    },
    high: (t, s, shot) => {
      const {at, forward, across} = along(t), k = side(shot);
      return {eye: plus(at, [across, k * (16 + shot.a * 14)], [forward, -(18 + shot.turn * 5)], [UP, mix(26, 36, s) + shot.b * 10]), aim: plus(at, [forward, -9]), fov: 46};
    },
    far: (t, s, shot) => {
      const {at, across} = along(t), k = side(shot);
      return {eye: plus(at, [across, k * mix(48, 40, s)], [UP, 17]), aim: plus(at, [UP, 6]), fov: 40};
    },
    crater: (t, s) => {
      const c = ground.crystals, mid = V(c.x, height(c.x, c.z), c.z), round = 0.7 + s * 0.8;
      return {eye: plus(mid, [V(Math.cos(round), 0, Math.sin(round)), 31], [UP, 24]), aim: plus(mid, [UP, -1]), fov: 46};
    },
    crystals: (t, s) => {
      const c = ground.crystals, {at} = along(t);
      const out = at.clone().sub(V(c.x, at.y, c.z)).setY(0).normalize().multiplyScalar(-1).applyAxisAngle(UP, -0.5 + s * 0.35);
      const rim = plus(V(c.x, 0, c.z), [out, c.r]);
      rim.y = height(rim.x, rim.z);
      return {eye: plus(rim, [out, 9], [UP, 6]), aim: plus(at, [UP, 0.5]), fov: 48};
    },
    slide: (t, s) => {
      const {at, forward, across} = along(t);
      const eye = plus(at, [forward, mix(13, 9, s)], [across, 4], [UP, 0]);
      eye.y = height(eye.x, eye.z) + 3;
      return {eye, aim: plus(at, [forward, -4], [UP, 1.5]), fov: 48};
    },
    hammock: beside("hammock"), palm: beside("palm"), tent: beside("tent"), kettle: beside("kettle"), guitar: beside("guitar"),
    shoes: (t, s) => {
      things.home.updateMatrixWorld();
      return {eye: things.home.localToWorld(V(mix(5.4, 4.2, s), 3.4, mix(8.2, 7.2, s))), aim: things.home.localToWorld(V(0.4, 0.7, -0.4)), fov: 42};
    },
    name: (t, s) => {
      things.home.updateMatrixWorld();
      return {eye: things.home.localToWorld(V(mix(-1.2, -2.4, s), mix(5.6, 6.4, s), 8.2)), aim: things.home.localToWorld(V(-1.6, 0, 1.6)), fov: 40};
    },
  };
  // an event has its own four views
  const EVENT_VIEWS = {
    marble: [
      (s, anchor, ball) => ({eye: anchor.spot(mix(-20, -15, s), -9, 9), aim: ball.clone().lerp(anchor.spot(4, 0, 2), 0.45), fov: 56}),
      (s, anchor, ball) => ({eye: anchor.spot(-5, mix(10, 6, s), 2.4), aim: ball.clone(), fov: 58}),
      (s, anchor, ball) => ({eye: anchor.spot(mix(6, 10, s), -40, 16), aim: anchor.spot(14, 0, 7), fov: 52}),
      (s, anchor, ball) => ({eye: anchor.spot(mix(-19, -15, s), 24, 9), aim: ball.clone().lerp(anchor.spot(2, 4, 0), 0.3), fov: 50}),
    ],
    tide: [
      (s, anchor) => ({eye: anchor.spot(mix(-22, -16, s), -6, 11), aim: anchor.spot(22, 0, 5), fov: 62}),
      (s, anchor) => ({eye: anchor.spot(-6, mix(4, 1, s), 3.4), aim: anchor.spot(28, -8, 8), fov: 62}),
      (s, anchor) => ({eye: anchor.spot(mix(2, 8, s), -24, 18), aim: anchor.spot(28, 12, 3), fov: 56}),
      (s, anchor) => ({eye: anchor.spot(mix(-34, -28, s), 10, 26), aim: anchor.spot(14, 0, 0), fov: 52}),
    ],
    flower: [
      (s, anchor) => ({eye: anchor.spot(mix(-12, -9, s), 5, 6.5), aim: anchor.spot(14, 0, 1), fov: 54}),
      (s, anchor) => ({eye: anchor.spot(-3, mix(-6, -4, s), 2.6), aim: anchor.spot(9, 2, 1.8), fov: 56}),
      (s, anchor) => ({eye: anchor.spot(mix(-34, -28, s), 0, mix(34, 48, s)), aim: anchor.spot(16, 0, 0), fov: 56}),
      (s, anchor) => ({eye: anchor.spot(-28, mix(-12, -8, s), 12), aim: anchor.spot(30, 8, 11), fov: 60}),
    ],
  };

  const state = {view: "", eye: V(), index: 0};
  const color = new THREE.Color();

  return {
    draw(t, now) {
      const beat = Math.max(now.kick, now.snare * 0.7), bands = now.bands, mood = moodAt(t);
      const event = windows.find((one) => t >= one.from && t < one.to);
      const shot = shotAt(t), walker = walkerAt(steps, t, height);
      state.index = walker.index;
      for (const one of Object.values(events)) one.group.visible = false;
      let glow = 0, key, view;
      const share = clamp((t - shot.from) / (shot.to - shot.from));
      if (event) {
        const u = t - event.from, long = event.to - event.from;
        const anchor = anchorOf(steps, event.from, height);
        anchor.until = event.to;
        events[event.name].group.visible = true;
        glow = events[event.name].draw(u, long, {t, beat, bands, anchor, sunDirection}).glow;
        const k = Math.min(3, Math.floor((u / long) * 4));
        const ball = event.name === "marble" ? events.marble.place(u / long, anchor) : null;
        view = EVENT_VIEWS[event.name][k]((u / long) * 4 - k, anchor, ball);
        key = `${event.name}:${k}`;
      } else {
        view = (VIEWS[study] ?? VIEWS[shot.kind])(t, share, shot);
        key = shot.kind;
      }
      const eye = view.eye.clone(), aim = view.aim;
      let fov = view.fov;
      if (lens.isTall) {
        // the tall shape stands further off and looks further down its own length: ground below, sky above
        eye.sub(aim).multiplyScalar({macro: 1.12, name: 1.75, shoes: 1.45}[key] ?? 1.22).add(aim);
        fov += 14;
      }
      // the eye never sinks into the ground
      eye.y = Math.max(eye.y, height(eye.x, eye.z) + 1.6);
      eye.y += now.kick * 0.06;

      sky.uniforms.sunWay.value.copy(sunDirection);
      sky.set(t, mood, eye, beat);
      scene.environment = mirrors[clamp(Math.round(t / 30), 0, 6)];
      scene.environmentIntensity = 0.7;
      scene.fog.color.copy(mood.low).multiplyScalar(0.8);
      sun.color.copy(mood.sun);
      sun.intensity = 3.3 + glow * 0.4;
      const centre = event ? aim : walker.at;
      sun.position.copy(sunDirection).multiplyScalar(90).add(centre);
      sun.target.position.copy(centre);
      hemi.color.copy(mood.sky);
      hemi.groundColor.copy(mood.earth);
      hemi.intensity = 1.25;

      const bass = bands.slice(0, 8).reduce((sum, v) => sum + v, 0) / 8;
      const calm = along(t);
      ground.update(t, {beat, bands, walker: calm.at, bass});
      const high = size.y / Math.tan((fov * Math.PI) / 360) / 2;
      prints.update(t, {beat, tint: color.copy(mood.sky).lerp(new THREE.Color(0xffffff), 0.6).getHex(), high, eye});
      things.update(t, {bands, beat, guest: event ? null : shot.guest, walker: calm.at, way: walker.way, high});

      camera.position.copy(eye);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.up.copy(view.up ?? UP);
      camera.lookAt(aim);
      camera.updateMatrixWorld();
      state.view = key;
      state.eye.copy(eye);
      lens.render(t, {glow: 0.36});
    },
    facts() {
      return {seconds: song.seconds, steps: steps.length, events: windows.map(({name, from, to}) => ({name, from: +from.toFixed(2), to: +to.toFixed(2)})), views: shots.map((one) => `${one.from.toFixed(1)} ${one.kind}`)};
    },
    check(t) {
      this.draw(t, song.at(t));
      scene.updateMatrixWorld();
      const solid = [];
      for (const root of [things.group]) root.traverseVisible((one) => { if (one.isMesh && !one.isInstancedMesh && !one.material.transparent) solid.push(one); });
      const ray = new THREE.Raycaster();
      ray.camera = camera;
      let near = 99;
      for (const [x, y] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
        ray.setFromCamera(new THREE.Vector2(x, y), camera);
        const hit = ray.intersectObjects(solid, false)[0];
        if (hit) near = Math.min(near, hit.distance);
      }
      // the newest prints: how many are in the picture, and how long the largest of them is beside the picture's height
      let seen = 0, big = 0;
      for (let k = steps.length - 1; k >= 0; k -= 1) {
        const one = steps[k];
        if (one.t > t) continue;
        if (one.t < t - 9) break;
        const f = V(Math.sin(one.way), 0, -Math.cos(one.way)).multiplyScalar(LONG / 2);
        const mid = V(one.x, height(one.x, one.z), one.z);
        const a = mid.clone().add(f).project(camera), b = mid.clone().sub(f).project(camera), m = mid.project(camera);
        if (Math.abs(m.x) > 0.95 || Math.abs(m.y) > 0.95 || m.z > 1) continue;
        seen += 1;
        big = Math.max(big, Math.hypot((a.x - b.x) * camera.aspect, a.y - b.y) / 2);
      }
      if (t < steps[0].t + 0.05) { seen = 1; big = 1; }
      return {t, view: state.view, near, seen, big, under: state.eye.y - height(state.eye.x, state.eye.z)};
    },
  };
}
