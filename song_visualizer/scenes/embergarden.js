// Slow Fire Garden: a night garden whose plants grow out of embers on the slow beat. One tree in the middle from a seed to above the clouds,
// 64 reeds round a dark pond as the equalizer, smoke that draws, and three large gentle events at the song's strongest places.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {PLANTS, Shapes, buildTreeShape, drawTree, hash} from "../kit/embergarden-plants.js";
import {POND, buildFlameMaterial, buildFleshMaterial, buildGround, buildMotes, buildPond, buildSky, buildVeinMaterial, groundAt, pondShare} from "../kit/embergarden-light.js";
import {buildDawn, drawClimber, drawSpringLeaves} from "../kit/embergarden-grow.js";
import {GUESTS, buildGlassHouse, buildLabel, buildReeds, buildRiver, buildWall, drawSmoke} from "../kit/embergarden-world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const KINDS = ["lily", "poppy", "thistle", "bells", "fern", "vine", "mushroom"];
const VARIANTS = 3;
const HERO = {x: 5, z: 60};

// the colours of the air, one row for each mood: sky top, sky middle, horizon, light of the moon or sun, its way up
const MOODS = {
  night: {top: 0x081436, middle: 0x17386a, horizon: 0x236a62, orb: 0x9ab4d8, key: 0x8fb0ff, soil: 0x1c2430, moss: 0x1e4434, fog: 0x1b4a52, stars: 1, mist: 0.5},
  glass: {top: 0x061c30, middle: 0x10485a, horizon: 0x2a7a66, orb: 0x9fd8d0, key: 0x90e0e0, soil: 0x162a2c, moss: 0x1c4a3a, fog: 0x1c5452, stars: 0.6, mist: 0.6},
  terrace: {top: 0x0c1444, middle: 0x2c3478, horizon: 0x76527e, orb: 0xd8c0e0, key: 0xb8a8ff, soil: 0x231f38, moss: 0x24443c, fog: 0x4a4272, stars: 0.8, mist: 0.8},
  breath: {top: 0x061030, middle: 0x0e2458, horizon: 0x1c427a, orb: 0x8aa8e0, key: 0x7898ff, soil: 0x161e34, moss: 0x182e40, fog: 0x17345e, stars: 1, mist: 0.3},
  river: {top: 0x0a1238, middle: 0x1a3470, horizon: 0x2a6c80, orb: 0xa8c8f0, key: 0x90b8ff, soil: 0x182438, moss: 0x1a403c, fog: 0x1d4a66, stars: 1, mist: 0.7},
  violet: {top: 0x190c40, middle: 0x3c2270, horizon: 0x8a3e6a, orb: 0xe0b0d8, key: 0xc098ff, soil: 0x261a34, moss: 0x243c38, fog: 0x523062, stars: 1, mist: 0.6},
  morning: {top: 0x2a62b4, middle: 0x74a4d8, horizon: 0xf0a050, orb: 0xffc870, key: 0xffbc68, soil: 0x3c2c2a, moss: 0x3c6c2a, fog: 0xc89478, stars: 0, mist: 0.7},
};
const MOOD_TIMES = [[0, "night"], [35.4, "night"], [37.4, "glass"], [69, "glass"], [71, "terrace"], [89.5, "terrace"], [91.3, "breath"], [94.6, "breath"], [96, "river"], [126, "river"],
                    [129, "violet"], [161, "violet"], [167, "morning"], [180, "morning"]];

const keyed = (list, t) => {
  let at = 0;
  while (at < list.length - 2 && list[at + 1][0] <= t) at += 1;
  return mix(list[at][1], list[at + 1][1], clamp((t - list[at][0]) / (list[at + 1][0] - list[at][0])));
};

// `dance`: another scene that uses the garden as its stage (emberdance.js). It gives its own `views` and camera, draws into the garden at every moment, and no event takes place
export function buildEmbergarden({renderer, song, random, dance = null}) {
  const stage = buildStage(renderer, {fov: 45, glow: 0.45, glowRadius: 0.55, glowFrom: 0.85, tallWider: 1.45, contrast: 0.12});
  const {scene, camera, isTall} = stage;
  const size = renderer.getSize(new THREE.Vector2());
  const shared = {time: {value: 0}, ember: {value: 1}, swell: {value: 1}, shift: {value: 0}, beat: {value: 0}, key: {value: new THREE.Color()}, bands: {value: new Array(32).fill(0)},
                  dawn: {value: 0}, sunWay: {value: new THREE.Vector3(0, 1, 0)}, sunSeen: {value: new THREE.Vector3(0, 1, 0)}};

  // ---------- the slow beat: every second beat of the song ----------
  const pulse = song.buildPulse().filter((_, place) => place % 2 === 0);
  const lastBeat = (t) => { let low = 0, high = pulse.length - 1; while (low < high) { const mid = (low + high + 1) >> 1; if (pulse[mid].t <= t) low = mid; else high = mid - 1; } return low; };
  // a clock that leans forward with each beat and never goes back
  const lean = (t) => {
    const place = lastBeat(t), from = pulse[place].t, to = pulse[place + 1]?.t ?? from + 0.67;
    if (t < from) return t;
    return mix(t, from + (to - from) * smooth(0, 0.55, (t - from) / (to - from)), 0.6);
  };
  const beatAt = (t) => { const hit = pulse[lastBeat(t)]; return t < hit.t ? 0 : hit.s * Math.exp(-(t - hit.t) * 4.5); };

  // ---------- the events: at the three strongest places, in an order of their own ----------
  const levelAt = (t) => [...song.parts].reverse().find((part) => part.t <= t + 0.01)?.level ?? 0;
  const peaks = [];
  for (const span of [...song.findExtremeSpans(0.9)].sort((one, two) => levelAt(two.from) - levelAt(one.from))) {
    if (peaks.length < 3 && span.from < song.seconds - 25 && peaks.every((other) => Math.abs(other - span.from) > 22)) peaks.push(span.from);
  }
  peaks.sort((one, two) => one - two);
  const order = ["bloom", "river", "sky"];
  for (let place = order.length - 1; place > 0; place -= 1) { const other = Math.floor(random() * (place + 1)); [order[place], order[other]] = [order[other], order[place]]; }
  const events = peaks.map((peak, place) => ({name: order[place], from: peak - 1.2, to: peak + 10.6}));
  if (dance) events.length = 0;
  const eventAt = (t) => events.find((event) => t >= event.from && t < event.to);

  // ---------- light ----------
  const hemi = new THREE.HemisphereLight(0x6890c8, 0x40281c, 1.4);
  const keyLight = new THREE.DirectionalLight(0x8fb0ff, 1.7);
  keyLight.position.set(-30, 50, 20);
  const rim = new THREE.DirectionalLight(0xff8a3a, 1.1);
  rim.position.set(20, 12, -40);
  const warm = new THREE.PointLight(0xff7a20, 60, 45, 1.6);
  const warmTree = new THREE.PointLight(0xff6a18, 120, 70, 1.5);
  warmTree.position.set(0, 6, 6);
  scene.add(hemi, keyLight, rim, warm, warmTree);

  // ---------- the world ----------
  const sky = buildSky();
  const ground = buildGround(shared);
  const pond = buildPond(shared);
  const wall = buildWall(random);
  const glass = buildGlassHouse(shared);
  const river = buildRiver(shared);
  const label = buildLabel();
  const motes = buildMotes(60000);
  motes.points.renderOrder = 6;
  scene.add(sky.mesh, ground.mesh, pond.mesh, wall, glass, river.mesh, label, motes.points);

  const flesh = buildFleshMaterial(shared), flame = buildFlameMaterial(shared), vein = buildVeinMaterial(shared);
  const meshOf = (shapes, material) => { const mesh = new THREE.Mesh(shapes.geometry, material); mesh.frustumCulled = false; scene.add(mesh); return mesh; };
  const mirrorOf = (mesh) => { const copy = new THREE.Mesh(mesh.geometry, mesh.material); copy.frustumCulled = false; copy.scale.y = -1; copy.position.y = -1; scene.add(copy); return copy; };

  // the tree
  const treeShape = buildTreeShape(random);
  const treeShapes = new Shapes(34000), treeFlame = new Shapes(9000);
  const tree = meshOf(treeShapes, vein), treeMirror = mirrorOf(tree);
  const foliage = meshOf(treeFlame, flame);

  // the reeds
  const reeds = buildReeds(null, motes);
  const reedShapes = new Shapes(12000);
  const reedMesh = meshOf(reedShapes, flesh), reedMirror = mirrorOf(reedMesh);

  // the flower at the front, the flower the camera goes into, and what passes
  const own = () => { const solid = new Shapes(11000), fire = new Shapes(5000); return {solid, fire, meshes: [meshOf(solid, flesh), meshOf(fire, flame)]}; };
  const hero = own(), giant = own(), guest = own(), shelter = own();
  const drawOwn = (one, kind, grow, t, seed) => {
    one.solid.clear(); one.fire.clear();
    const head = PLANTS[kind](one.solid, one.fire, grow, t, seed);
    one.solid.finish(); one.fire.finish();
    return head;
  };

  // ---------- the plants: a few of each kind, copied across the garden ----------
  const layoutOf = (count, {near = 8, far = 56, clearPond = 1.14} = {}) => {
    const list = [];
    while (list.length < count) {
      const x = (random() - 0.5) * far * 2, z = -48 + random() * 132;
      if (Math.hypot(x, z) < near || pondShare(x, z) < clearPond || Math.hypot(x - HERO.x, z - HERO.z) < 6.5) continue;
      list.push({x, z, kind: Math.floor(random() * KINDS.length), variant: Math.floor(random() * VARIANTS), size: 0.6 + random() * 0.65, turn: random() * 6.28,
                 birth: random() < 0.55 ? -40 : -10 + random() * 130, seed: random()});
    }
    return list;
  };
  const garden = layoutOf(230);
  // a near bed in front, so the lower edge of every picture has leaves in it
  for (let number = 0; number < 46; number += 1) {
    const x = (random() - 0.5) * 66, z = 50 + random() * 34;
    if (Math.hypot(x - HERO.x, z - HERO.z) < 6.5) continue;
    garden.push({x, z, kind: [4, 6, 1, 6, 4][number % 5], variant: number % VARIANTS, size: 0.35 + random() * 0.4, turn: random() * 6.28, birth: -40, seed: random()});
  }
  const inner = [0, 1, 2, 3].map(() => layoutOf(150, {near: 9, far: 34, clearPond: 0}));
  // a new shoot pushes out of the embers with every beat of the first verses, where the front views look
  for (let number = 0; number < 90; number += 1) {
    const x = -24 + random() * 42, z = 50 + random() * 20;
    if (Math.hypot(x - HERO.x, z - HERO.z) < 3.5 || Math.hypot(x + 5.5, z - 63.5) < 4) continue;
    garden.push({x, z, kind: [0, 1, 4, 6, 3, 2][number % 6], variant: number % VARIANTS, size: 0.3 + random() * 0.3, turn: random() * 6.28, birth: number * 0.5 - 3, sprout: true, seed: random()});
  }
  // the label stands in a bed of its own flowers, which keep their places however near the camera comes
  for (let number = 0; number < 64; number += 1) {
    const dx = (random() - 0.5) * 17, dz = -8 + random() * 10.5;
    if (Math.abs(dx) < 2.1 && dz > -1.2) continue;
    garden.push({x: -27 + dx, z: 63 + dz, kind: [1, 0, 6, 1, 3, 4][number % 6], variant: number % VARIANTS, size: (dz > 0 ? 0.2 : 0.3) + random() * 0.22, turn: random() * 6.28, birth: -99, keep: true, seed: random()});
  }
  // flowers as high as houses, leaving a way through the middle
  const giants = layoutOf(150, {far: 90}).filter((one) => Math.abs(one.x) > 17).map((one) => ({...one, size: one.size * 3.1, birth: -40}));
  const MOST = 90;
  const protos = KINDS.flatMap((kind, kindPlace) => Array.from({length: VARIANTS}, (_, variant) => {
    const solid = new Shapes(10000), fire = new Shapes(4000);
    const meshes = [new THREE.InstancedMesh(solid.geometry, flesh, MOST), new THREE.InstancedMesh(fire.geometry, flame, MOST)];
    for (const mesh of meshes) { mesh.frustumCulled = false; scene.add(mesh); }
    return {kind, kindPlace, variant, solid, fire, meshes, head: V(), count: 0};
  }));
  const protoOf = (kind, variant) => protos[kind * VARIANTS + variant];

  // ---------- the clouds round the great tree ----------
  const clouds = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 16, 96, 1, true), new THREE.ShaderMaterial({
    uniforms: {time: shared.time, shine: {value: 0}, tint: {value: new THREE.Color()}}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, shine; uniform vec3 tint; varying vec2 vUv;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = vec2(vUv.x * 22.0 + time * 0.08, vUv.y * 3.0);
        float c = n(p) * 0.55 + n(p * 2.3) * 0.3 + n(p * 5.1) * 0.15;
        float a = smoothstep(0.42, 0.8, c) * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
        gl_FragColor = vec4(tint, a * shine * 0.6);
      }`,
  }));
  clouds.position.y = 30;
  scene.add(clouds);

  // a soft veil of the flower's own light, over the whole picture, while the camera passes into the next garden
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {strength: {value: 0}, tint: {value: new THREE.Color()}}, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform float strength; uniform vec3 tint; varying vec2 vUv;
      void main() { float away = length(vUv - 0.5) * 1.4; gl_FragColor = vec4(mix(tint * 1.15, tint * 0.35, smoothstep(0.0, 0.8, away)), strength * (1.0 - away * 0.25)); }`,
  }));
  veil.frustumCulled = false;
  veil.renderOrder = 20;
  scene.add(veil);

  // ---------- the large thing that grows close by, one in every calm view, faster while the bass is strong ----------
  const climbed = [0];
  for (let frame = 0; frame < song.bands.length; frame += 1) {
    let bass = 0;
    for (let band = 0; band < 12; band += 1) bass += song.bands[frame][band] / 12;
    climbed.push(climbed[frame] + 0.3 + bass * bass * 2.2 + song.pulse(song.kicks, frame / song.fps) * 1.2);
  }
  const CLIMBERS = {
    hero:    ["stem", [[-0.98, -1.2], [-0.62, -0.25], [-0.74, 0.74]], 8.5],
    ground:  ["stem",[[-0.72, -1.2], [-0.98, -0.1], [-0.46, 0.62]], 9],
    smoke:   ["stem", [[-0.9, -1.2], [-0.5, -0.4], [-0.7, 0.66]], 11],
    water:   ["stem", [[0.92, -1.2], [0.56, -0.15], [0.74, 0.74]], 9],
    house:   ["frond", [[-0.7, -1.2], [-0.94, 0], [-0.45, 0.6]], 12],
    stem:    ["frond", [[0.8, -1.2], [0.98, -0.1], [0.55, 0.62]], 9],
    petal:   ["stem", [[-0.92, -1.2], [-0.56, -0.3], [-0.72, 0.68]], 9],
    valley:  ["stem", [[0.84, -1.2], [0.5, -0.3], [0.68, 0.66]], 11],
    reeds:   ["frond", [[-0.76, -1.2], [-0.98, 0], [-0.5, 0.64]], 10],
    bud:     ["frond", [[0.86, -1.2], [0.96, -0.3], [0.56, 0.38]], 9],
    between: ["stem", [[-0.9, -1.2], [-0.52, -0.2], [-0.72, 0.72]], 10],
    upward:  ["bough", [[1.2, 0.0], [0.72, 0.5], [0.06, 0.66]], 12],
    trunk:   ["bough", [[-1.2, -0.05], [-0.72, 0.62], [-0.08, 0.68]], 12],
    petal2:  ["stem", [[0.92, -1.2], [0.56, -0.3], [0.72, 0.68]], 9],
    crown:   ["bough", [[1.2, -0.55], [0.6, 0.1], [0.12, 0.1]], 14],
    mirror:  ["stem", [[-0.9, -1.2], [-0.52, -0.3], [-0.7, 0.68]], 10],
    whole:   ["bough", [[-1.2, 0.3], [-0.74, 0.74], [-0.16, 0.66]], 14],
    label:   ["stem", [[-0.94, -1.2], [-0.62, -0.3], [-0.76, 0.62]], 7.5],
    last:    ["frond", [[0.82, -1.2], [1.0, -0.1], [0.56, 0.48]], 9],
  };
  const climber = own();
  // the shoot is laid out as the camera stands now, leaning half way back to where it stood in the middle of the view
  function growClimber(t, from, to, name) {
    const shot = VIEWS[name];
    let a = from, b = to;
    for (const event of events) {
      if (event.from > from && event.from < b) b = event.from;
      if (event.to > a && event.to < to && event.from < to) a = event.to;
    }
    const clock = (second) => song.read(climbed, second);
    const grow = mix(0.14, 1, clamp((clock(t) - clock(a)) / Math.max(1, clock(b) - clock(a))));
    const [kind, laid, depth] = CLIMBERS[name];
    const now = clamp((t - from) / (to - from));
    setView(shot[0], shot[1], shot[2], shot[3], mix((a + b) / 2 - from, now * (to - from), 0.6) / (to - from), shot[4], shot[5]);
    camera.updateMatrixWorld();
    const right = V().setFromMatrixColumn(camera.matrixWorld, 0), up = V().setFromMatrixColumn(camera.matrixWorld, 1), ahead = camera.getWorldDirection(V());
    const tall = Math.tan((isTall ? Math.min(95, camera.fov * 1.45) : camera.fov) * Math.PI / 360) * depth, across = tall * size.x / size.y;
    const base = camera.position.clone().addScaledVector(ahead, depth);
    // a tall picture is narrow: the shoot is smaller there and keeps to the very edge, clear of what stands in the middle
    const unit = Math.min(tall, across * 1.05);
    // only where something small and dear stands in the middle does it go right out to the edge
    const edge = (x) => (isTall && kind !== "bough" ? Math.sign(x) * ((["label", "ground", "mirror"].includes(name) ? 0.93 : 0.7) + Math.abs(x) * 0.08) : x);
    setView(shot[0], shot[1], shot[2], shot[3], now, shot[4], shot[5]);
    // a shoot stands on the earth where the picture shows it: nothing of its way is lost under the ground
    let path = laid;
    if (kind !== "bough") {
      const foot = base.clone().addScaledVector(right, edge(laid[0][0]) * across);
      const shown = clamp((groundAt(foot.x, foot.z) - foot.y) / Math.max(0.3, up.y) / tall, laid[0][1], -0.3);
      // its whole way goes from there to past the top of the picture
      path = [[edge(laid[0][0]), shown - 0.04], [edge(laid[1][0]), (shown + 1.1) / 2], [edge(laid[2][0]), 1.1]];
    }
    climber.solid.clear(); climber.fire.clear();
    drawClimber(climber.solid, climber.fire, motes, (x, y) => base.clone().addScaledVector(right, x * across).addScaledVector(up, y * tall), unit, {kind, path}, grow, t, beatAt(t));
    climber.solid.finish(); climber.fire.finish();
    for (const mesh of climber.meshes) mesh.visible = true;
  }

  // ---------- the flowers beside the front one at the start, flowers on the water, and the sunrise ----------
  const beside = [own(), own()], floating = own();
  const dawn = buildDawn(garden);
  scene.add(dawn.group);
  const leafy = new Shapes(29000);
  const spring = meshOf(leafy, flesh);
  const lawn = new Shapes(34000);
  for (let number = 0; number < 3600; number += 1) {
    const x = -50 + hash(number + 301) * 82, z = 40 + hash(number + 302) * 46;
    if (pondShare(x, z) < 1.04) continue;
    const y = groundAt(x, z), long = 0.35 + hash(number + 303) * 0.75, turn = hash(number + 304) * 6.28;
    lawn.sheet(3, 1, (u, v, p) => p.set(x + Math.cos(turn) * u * u * long * 0.6 + v * 0.06 * (1 - u), y + u * long, z + Math.sin(turn) * u * u * long * 0.6),
               new THREE.Color(number % 3 ? 0x4a8a30 : 0x86a838), (u) => u * u * 0.12);
  }
  lawn.finish();
  const grass = meshOf(lawn, flesh);
  const behind = new THREE.WebGLRenderTarget(size.x >> 1, size.y >> 1, {type: THREE.HalfFloatType});
  river.uniforms.behind.value = behind.texture;
  river.uniforms.screen.value.copy(size);

  // ---------- the calm views ----------
  const guestsInAir = random() < 0.5 ? ["moth", "hummingbird"] : ["hummingbird", "moth"];
  const heroY = groundAt(HERO.x, HERO.z);
  // each: [from, to, name]; the events lie over them
  const views = dance?.views ?? [[0, 9.3, "hero"], [9.3, 20.6, "ground"], [20.6, 29, "smoke"], [29, 36.4, "water"], [36.4, 44, "house"], [44, 62, "stem"], [62, 70, "petal"],
                 [70, 80.5, "valley"], [80.5, 90.8, "reeds"], [90.8, 95.1, "bud"], [95.1, 105, "between"], [105, 121, "upward"], [121, 128, "trunk"], [128, 140, "petal2"],
                 [140, 148.5, "crown"], [148.5, 157.5, "mirror"], [157.5, 165, "whole"], [165, 173.3, "label"], [173.3, 180.01, "last"]];
  // over a dancer the drawings of the smoke would seem to grow out of her head
  const smokeSpans = dance ? [] : [[12.5, 20.6, V(-3, 16.5, 40), 4.2], [21, 29, V(14, 23, 26), 7.5], [29, 36.4, isTall ? V(-2, 14.5, 9) : V(-5.5, 11.6, 9),isTall ? 3.6 : 3.0], [71, 90, isTall ? V(-5, 25, 2) : V(-17, 18, 6), isTall ? 5.5 : 6.5], [157.5, 172, V(17, 23, 34), 7.5]];

  // [camera from, camera to, look from, look to, fov, how much farther in a tall picture]
  const VIEWS = {
    hero:    [[3.4, 9.7, 70.6], [6.2, 10.0, 71.2], [4.9, 9.2, 60], [5, 9.3, 60], 45, 1],
    ground:  [[-14, 2.0, 76], [-6, 2.6, 68], [-2, 4.0, 52], [6, 5.0, 46], 50, 1.0],
    smoke:   [[14, 6, 70], [4, 7, 66], [2, 19, 26], [0, 21, 26], 50, 1.1],
    water:   [[-13, 2.4, 27], [-3, 2.8, 25.5], [-5, 6.3, 10], [3, 6.8, 9], 52, 1.0],
    house:   [[-20, 16, 92], [8, 19, 88], [0, 14, 0], [0, 15, 0], 50, 1.0],
    stem:    [[13, 3, 73], [11, 12.5, 71], [5, 4, 60], [6, 11, 60], 45, 1.05],
    petal:   [[14.5, 13.5, 68], [9, 14.5, 70], [6.4, 11.2, 60.5], [5.6, 11.6, 60.5], 38, 1.15],
    valley:  [[15, 13.5, 49], [6, 11, 40], [-1, 10.5, 0], [0, 11.5, 0], 50, 1.0],
    reeds:   [[26, 5.5, 47], [2, 6.5, 45], [14, 6, 14], [-8, 6.5, 12], 48, 1.0],
    bud:     [[9.5, 11, 76], [8, 11.6, 73], [6, 9.6, 60], [6, 9.8, 60], 40, 1.05],
    between: [[2, 3.0, 84], [-2, 4.5, 56], [0, 12, 10], [0, 16, 0], 58, 1.0],
    upward:  [[-6, 2.0, 44], [4, 3.0, 36], [-14, 22, 0], [8, 26, -4], 60, 1.0],
    trunk:   [[17, 7, 34], [11, 8, 31], [3, 5.5, 8], [2, 9, 4], 50, 1.05],
    petal2:  [[-4, 13.5, 67], [2, 13, 69], [4.6, 11.4, 60], [5.6, 11.6, 60], 40, 1.15],
    crown:   [[10, 66, 34], [-14, 56, 44], [0, 16, 6], [0, 8, 14], 55, 1.0],
    mirror:  [[24, 7, 80], [-4, 9, 76], [0, 9, 14], [0, 12, 8], 50, 1.05],
    whole:   [[-10, 14, 112], [6, 19, 122], [0, 26, 0], [0, 30, 0], 52, 1.0],
    label:   [[-29.4, 4.2, 72.4], [-27.8, 3.4, 70.6], [-27, 2.5, 63], [-27, 2.3, 63], 45, 1.0],
    last:    [[1, 9, 86], [-1, 12, 92], [0.5, 3.5, 64], [0, 8, 50], 48, 1.0],
  };
  // a tall picture holds less to its sides, so these two views stand elsewhere in it
  if (isTall) {
    VIEWS.ground = [[-10, 2.0, 76], [-4, 2.4, 71], [0, 7.5, 58], [3, 8.0, 55], 50, 1.0];
    VIEWS.water = [[-7, 2.2, 27], [-2, 2.6, 25.5], [-2, 8.6, 6], [0, 9.4, 5], 52, 1.0];
  }
  label.position.set(-27,groundAt(-27, 63), 63);
  label.rotation.y = -0.22;
  label.scale.setScalar(0.62);

  const eye = V(), aim = V();
  const setView = (from, to, look, lookTo, share, fov, back) => {
    const soft = mix(share, smooth(0, 1, share), 0.5);
    eye.set(...from).lerp(V(...to), soft);
    aim.set(...look).lerp(V(...lookTo), soft);
    if (isTall && back !== 1) eye.sub(aim).multiplyScalar(back).add(aim);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.up.set(0, 1, 0);
    camera.lookAt(aim);
  };

  const colour = new THREE.Color(), other = new THREE.Color();
  const paint = (target, name, t) => {
    let at = 0;
    while (at < MOOD_TIMES.length - 2 && MOOD_TIMES[at + 1][0] <= t) at += 1;
    const [from, one] = MOOD_TIMES[at], [to, two] = MOOD_TIMES[at + 1];
    return target.set(MOODS[one][name]).lerp(other.set(MOODS[two][name]), clamp((t - from) / (to - from)));
  };
  const moodNumber = (name, t) => keyed(MOOD_TIMES.map(([time, mood]) => [time, MOODS[mood][name]]), t);

  const dummy = new THREE.Object3D();
  let leafSpots = [];
  let nowFacts = {};
  dance?.join({scene, camera, isTall, motes, flame, hero, shared, rings: ground.uniforms.rings.value, beatAt, lean, pulse, lastBeat});

  function plantGarden(list, {t, grow, steps, extra = [], clear = true}) {
    for (const proto of protos) {
      proto.solid.clear(); proto.fire.clear();
      proto.head = PLANTS[proto.kind](proto.solid, proto.fire, clamp(grow * 1.14 - proto.variant * 0.09, 0.07, 1), t, proto.variant * 2.3 + proto.kindPlace);
      proto.solid.finish(); proto.fire.finish();
      proto.count = 0;
    }
    const clock = lean(t), beat = beatAt(t);
    const along = V().subVectors(aim, camera.position), far = along.length();
    along.divideScalar(far);
    const toOne = V();
    for (const one of [...list, ...extra]) {
      const born = smooth(one.birth, one.birth + (one.sprout ? 7 : 34), clock);
      let big = one.size * (one.sprout ? born : 0.45 + 0.55 * born);
      // the earth glows where a shoot is pushing out
      if (one.sprout && born > 0 && born < 1) motes.add(one.x, groundAt(one.x, one.z, steps) + 0.5, one.z, -0.2, 1.0, 0.6, 0.15, 1 - born);
      // nothing stands in the camera's way
      if (clear && !one.keep) {
        toOne.set(one.x - camera.position.x, 0, one.z - camera.position.z);
        const ahead = clamp((toOne.x * along.x + toOne.z * along.z) / Math.max(0.2, along.x * along.x + along.z * along.z), 0, far * 0.8);
        const off = Math.hypot(toOne.x - along.x * ahead, toOne.z - along.z * ahead);
        big *= smooth(2.5 + one.size * 1.2, 5 + one.size * 2.2, off);
      }
      const proto = protoOf(one.kind, one.variant);
      if (big < 0.04 || proto.count >= MOST) continue;
      const band = song.bandAt(t, one.seed);
      dummy.position.set(one.x, groundAt(one.x, one.z, steps) - 0.1, one.z);
      dummy.rotation.set(Math.sin(t * 0.5 + one.turn * 3) * 0.025 + beat * 0.03 * (one.seed - 0.5), one.turn, Math.sin(t * 0.62 + one.turn) * 0.03 + beat * 0.035 * Math.sin(one.turn * 5));
      dummy.scale.set(big, big * (0.93 + band * 0.16 + beat * 0.05), big);
      dummy.updateMatrix();
      for (const mesh of proto.meshes) mesh.setMatrixAt(proto.count, dummy.matrix);
      proto.count += 1;
      // the embers it grows out of, and the light at its head
      const glow = shared.ember.value;
      for (let spark = 0; spark < 3; spark += 1) {
        const age = (hash(one.turn + spark) + t * 0.13) % 1;
        motes.add(one.x + (hash(one.seed + spark) - 0.5) * 2.4, dummy.position.y + 0.25 + age * age * 3, one.z + (hash(one.turn + spark * 3) - 0.5) * 2.4,
                  -(0.07 + band * 0.09 + beat * 0.03), 1.0, 0.5, 0.08, (0.35 + band * 0.65) * (1 - age) * Math.min(1, glow));
      }
      const head = V().copy(proto.head).applyMatrix4(dummy.matrix);
      // far heads stand close together in the picture, so each gives less light, or they run into one pale bar
      motes.add(head.x, head.y, head.z, (0.8 + band * 1.6) * big, 1.0, 0.55, 0.18, (0.03 + band * 0.18) * glow * (1 - 0.8 * shared.dawn.value) * mix(1, 0.3,smooth(30, 75, head.distanceTo(camera.position))));
    }
    for (const proto of protos) for (const mesh of proto.meshes) { mesh.count = proto.count; mesh.instanceMatrix.needsUpdate = true; }
  }

  // fireflies and pollen in the whole air, brighter as their band sounds
  function fillAir(t, steps) {
    for (let number = 0; number < 1300; number += 1) {
      const x = (hash(number) - 0.5) * 120 + Math.sin(t * 0.21 + number) * 2.5;
      const z = -40 + hash(number + 0.3) * 140 + Math.cos(t * 0.17 + number * 1.7) * 2.5;
      const rise = (hash(number + 0.6) + t * 0.012 * (0.5 + hash(number + 0.9))) % 1;
      const y = groundAt(x, z, steps) + 0.6 + rise * rise * 44;
      const band = song.bandAt(t, hash(number + 1.3));
      const gold = hash(number + 1.7);
      motes.add(x, y, z, rise < 0.32 ? -(0.06 + band * 0.1) : 0.12 + band * 0.42, mix(1.0, 0.5, gold * gold),mix(0.5, 0.85, gold * gold), mix(0.12, 0.9, gold * gold), (0.12 + band * 0.75) * smooth(0, 0.08, rise) * (1 - smooth(0.85, 1, rise)));
    }
  }

  function growTree(t, grow, scale) {
    treeShapes.clear();
    drawTree(treeShapes, treeFlame, treeShape, grow, t, 0);
    treeShapes.finish();
    tree.scale.setScalar(scale);
    treeMirror.scale.set(scale, -scale, scale);
    leafSpots = [];
    for (const branch of treeShape.branches) {
      const out = smooth(branch.start, branch.start + 0.3, grow);
      if (branch.depth < 1 || out < 0.35) continue;
      const share = out;
      leafSpots.push(V().copy(branch.from).multiplyScalar((1 - share) ** 2).addScaledVector(branch.middle, 2 * share * (1 - share)).addScaledVector(branch.to, share * share).multiplyScalar(scale));
    }
    const young = 1 - smooth(0.07, 0.2, grow);
    const beat = beatAt(t);
    // leaves of flame on the outer twigs, so the tree is in leaf against the morning too
    treeFlame.clear();
    for (let number = 0; number < 740 && leafSpots.length; number += 1) {
      const spot = leafSpots[(number * 7 + 3) % leafSpots.length];
      const at = V(spot.x + (hash(number + 91) - 0.5) * 3, spot.y + (hash(number + 92) - 0.5) * 2.4, spot.z + (hash(number + 93) - 0.5) * 3).divideScalar(scale);
      const turn = hash(number + 94) * 6.28 + Math.sin(t * 0.9 + number) * 0.25;
      const long = (0.7 + 0.8 * hash(number + 95)) * smooth(0.1, 0.4, grow) * (1 + beat * 0.14 + smooth(162, 172, t) * 0.6);
      treeFlame.sheet(3, 2, (u, v, p) => p.set(at.x + Math.cos(turn) * u * long - Math.sin(turn) * v * long * 0.38 * Math.sin(3.0 * u + 0.1),
                                               at.y + u * long * 0.7, at.z + Math.sin(turn) * u * long + Math.cos(turn) * v * long * 0.38 * Math.sin(3.0 * u + 0.1)),
                      {r: hash(number + 96) * 0.12, g: hash(number + 97), b: 0});
    }
    treeFlame.finish();
    foliage.scale.setScalar(scale);
    // the seed, while the tree is still in it
    if (young > 0) {
      motes.add(0, 3.2, 2.5, 5.5 + beat * 2, 1.0, 0.6, 0.16, 0.9 * young);
      motes.add(0, 3.2, 2.5, 17 + beat * 5, 1.0, 0.4, 0.06, 0.4 * young);
      // and the sparks that climb out of it
      for (let number = 0; number < 90; number += 1) {
        const age = (hash(number + 71) + t * 0.11) % 1;
        motes.add(Math.sin(number * 2.4 + t * 0.4) * age * 4, 3.2 + age * 15, 2.5 + Math.cos(number * 1.7) * age * 2, 0.5 + (1 - age) * 0.5, 1.0, 0.6, 0.18, (1 - age) * young * 0.9);
      }
    }
    // its leaves are embers that fall upwards
    const leaves = Math.round(mix(70, 1500, smooth(0.08, 1.1, grow)));
    for (let number = 0; number < leaves && leafSpots.length; number += 1) {
      const spot = leafSpots[(number * 13) % leafSpots.length];
      const age = (hash(number + 2.1) + t * (0.035 + 0.03 * hash(number + 2.7))) % 1;
      const rising = hash(number + 3.3) < 0.3;
      const band = song.bandAt(t, hash(number + 3.9));
      const x = spot.x + (hash(number + 4.2) - 0.5) * 3 + Math.sin(t * 0.6 + number) * (rising ? 1.4 * age : 0.3);
      const y = spot.y + (hash(number + 4.8) - 0.5) * 2.4 + (rising ? age * 16 : Math.sin(t * 0.8 + number) * 0.2);
      const z = spot.z + (hash(number + 5.4) - 0.5) * 3;
      motes.add(x, y, z, (0.3 + band * 0.65 + beat * 0.18) * (0.6 + 0.4 * scale), 1.0, 0.34 + 0.4 * band, 0.06 + 0.12 * band, (0.22 + band * 0.4) * (rising ? 1 - age : 0.85));
    }
  }

  // ---------- the three events ----------
  const landings = [[-16, 4], [15, 2], [-27, -14], [27, -10], [-9, -18], [10, 14]].map(([x, z]) => ({x, z}));

  function drawBloom(t, event) {
    const depth = clamp(Math.floor((t - event.from) / (event.to - event.from) * 4), 0, 3);
    const u = (t - event.from) / (event.to - event.from) * 4 - depth;
    const kind = ["lily", "poppy", "thistle", "lily"][depth];
    const head = drawOwn(giant, kind, mix(0.74, 1, smooth(0, 0.75, u)) , t, [0.4, 2.0, 4.1, 5.3][depth]);
    const scale = 3.0;
    for (const mesh of giant.meshes) { mesh.position.set(0, -0.3, 0); mesh.scale.setScalar(scale); mesh.visible = true; }
    const heart = head.clone().multiplyScalar(scale).add(V(0, -0.3, 0));
    // each depth is entered from a side of its own: from above, level with the flower, round it and over, and from low in front
    const [way, wayTo, far, near] = [[V(0.1, 0.95, 0.55), V(0.2, 0.75, 0.65), 34, 10], [V(1, 0.02, 0.35), V(0.5, 0.45, 0.8), 27, 11],
                                     [V(-0.9, 0.3, 0.5), V(-0.1, 1, 0.2), 25, 8], [V(0.15, -0.12, 1), V(0, 0.3, 1), 26, 11]][depth];
    const soft = smooth(0, 1, u);
    const at = heart.clone().addScaledVector(way.lerp(wayTo, soft).normalize(), mix(far, near, soft));
    // so close to the flame, its light is turned down, or the petals go pale
    shared.swell.value *= mix(0.95, 0.66, smooth(0.35, 0.8, u));
    const look = heart.clone();
    look.y -= (1 - u) * 3;
    let target = at.clone(), where = look;
    if (depth === 3) {
      // the last one opens onto the sky: from inside it the look turns up
      const up = smooth(0.45, 0.95, u);
      target = at.lerp(heart.clone().add(V(0, 5, 17)), up);
      where = look.lerp(heart.clone().add(V(0, 15, -20)), up);
    }
    setView(target.toArray(), target.toArray(), where.toArray(), where.toArray(), 0, 52, 1.12);
    shared.shift.value = [0, 0.42, 0.72, 0.18][depth];
    veil.material.uniforms.tint.value.set([0xd8481c, 0x8a3ad0, 0xe07a20, 0xd86028][depth]);
    veil.material.uniforms.strength.value = Math.max(depth < 3 ? smooth(0.82, 1, u) * 0.92 : 0, depth > 0 ? (1 - smooth(0, 0.2, u)) * 0.92 : 0);
    nowFacts.view = `bloom ${depth + 1}`;
    plantGarden(inner[depth], {t, grow: clamp(0.72 + u * 0.3), steps: 0, clear: false});
    // the flower's own dust of light round its heart
    for (let number = 0; number < 240; number += 1) {
      const age = (hash(number) + t * 0.12) % 1, turn = hash(number + 1) * 6.28 + t * 0.3;
      const wide = 1 + age * 7;
      motes.add(heart.x + Math.cos(turn) * wide, heart.y + age * 9 - 1, heart.z + Math.sin(turn) * wide, 0.2 + song.bandAt(t, hash(number + 2)) * 0.6, 1.0, 0.6, 0.2, (1 - age) * 0.8);
    }
  }

  function drawRiver(t, event) {
    const u = (t - event.from) / (event.to - event.from);
    const out = smooth(0.0, 0.55, u);
    river.mesh.visible = true;
    river.uniforms.risen.value = out;
    const rain = smooth(0.62, 0.74, u);
    const beat = beatAt(t);
    let view;
    if (u < 0.3) {
      view = "river rises";
      setView([34, 9, 90], [12, 14, 86], [6, 8, 26], [0, 22, 0], u / 0.3, 55, 1.0);
    } else if (u < 0.55) {
      view = "with the river";
      const s = clamp(mix(0.12, 0.62, (u - 0.3) / 0.25));
      const at = river.curve.getPointAt(s), ahead = river.curve.getPointAt(Math.min(1, s + 0.1)), way = river.curve.getTangentAt(s);
      const beside = V(-way.z, 0, way.x).normalize();
      if (beside.dot(V(at.x, 0, at.z)) < 0) beside.negate();
      const eyeAt = at.clone().addScaledVector(way, -13).addScaledVector(beside, 8).add(V(0, 7, 0));
      setView(eyeAt.toArray(), eyeAt.toArray(), ahead.toArray(), ahead.toArray(), 0, 55, 1.0);
    } else if (u < 0.78) {
      view = "under the river";
      setView([-22, 3, 46], [-12, 4, 42], [2, 30, -6], [6, 28, -6], (u - 0.55) / 0.23, 60, 1.0);
    } else {
      view = "rain";
      setView([20, 8, 74], [6, 11, 82], [0, 13, 10], [0, 16, 6], (u - 0.78) / 0.22, 52, 1.0);
    }
    nowFacts.view = view;
    // lilies and lanterns ride on it
    guest.solid.clear(); guest.fire.clear();
    for (let number = 0; number < 16; number += 1) {
      const s = (number / 16 + t * 0.035) % 1;
      if (s > out - 0.05) continue;
      const at = river.curve.getPointAt(s).add(V(Math.sin(number * 5) * 1.6, 3.0 + Math.sin(t + number) * 0.3, Math.cos(number * 3) * 1.6));
      if (number % 2 === 0) {
        for (let petal = 0; petal < 8; petal += 1) {
          const turn = petal / 8 * 6.28 + number;
          const open = 0.8 + beat * 0.25;
          guest.fire.sheet(8, 4, (a, b, p) => p.set(Math.cos(turn) * a * 2.1 * open - Math.sin(turn) * b * Math.sin(Math.PI * a * 0.9 + 0.1) * 0.65, a * a * 1.3 - 0.5,
                                                  Math.sin(turn) * a * 2.1 * open + Math.cos(turn) * b * Math.sin(Math.PI * a * 0.9 + 0.1) * 0.65).add(at), {r: number % 4 ? 0.3 : 0.65, g: hash(petal + number), b: 0});
        }
        motes.add(at.x, at.y + 0.3, at.z, 1.4 + beat, 1.0, 0.7, 0.3, 0.8);
      } else {
        guest.solid.sheet(8, 12, (a, b, p) => p.set(Math.sin(a * 2.7 + 0.25) * Math.cos(b * 3.1416) * 0.9, a * 2.2 - 1.1, Math.sin(a * 2.7 + 0.25) * Math.sin(b * 3.1416) * 0.9).add(at),
                          new THREE.Color(0xd8702a), (a, b) => (Math.abs((b * 6) % 1) < 0.15 ? 0.15 : 0.75 + beat * 0.4));
        motes.add(at.x, at.y, at.z, 4.2 + beat * 2, 1.0, 0.55, 0.15, 0.4);
      }
    }
    guest.solid.finish(); guest.fire.finish();
    for (const mesh of guest.meshes) mesh.visible = true;
    // the water it carries, spray along it
    for (let number = 0; number < 2600; number += 1) {
      const s = (hash(number) + t * 0.05) % 1;
      if (s > out) continue;
      const at = river.curve.getPointAt(s);
      const turn = hash(number + 1) * 6.28 + t, wide = 2.4 + hash(number + 2) * 2.4 + beat;
      motes.add(at.x + Math.cos(turn) * wide, at.y + Math.sin(turn) * wide, at.z + Math.sin(turn * 1.7) * wide, -(0.06 + hash(number + 3) * 0.16), 0.65, 0.92, 1.0, 0.7);
    }
    // and falls back as rain
    if (rain > 0) {
      for (let number = 0; number < 1700; number += 1) {
        const at = river.curve.getPointAt(hash(number + 7));
        const fall = (hash(number + 8) + t * (0.3 + hash(number + 9) * 0.15)) % 1;
        const x = at.x + (hash(number + 10) - 0.5) * 14, z = at.z + (hash(number + 11) - 0.5) * 14 + 6;
        const y = mix(at.y, 0, fall);
        const gold = hash(number + 12) < 0.3;
        for (let drop = 0; drop < 3; drop += 1) motes.add(x, y + drop * 0.45, z, 0.3 - drop * 0.05, gold ? 1.0 : 0.55, gold ? 0.75 : 0.85, gold ? 0.3 : 1.0, rain * (0.85 - drop * 0.25));
      }
      // each leaf it touches lights up
      for (let number = 0; number < leafSpots.length; number += 3) {
        const spot = leafSpots[number];
        const wake = (t * 1.1 + hash(number)) % 1;
        motes.add(spot.x, spot.y, spot.z, 2.2 * (1 - wake) + 0.6, 0.75, 0.95, 1.0, rain * (1 - wake) * 0.75);
      }
    }
  }

  function drawSky(t, event, extra) {
    const u = (t - event.from) / (event.to - event.from);
    const beat = beatAt(t);
    let view;
    if (u < 0.26) {
      view = "into the crown";
      setView([15, 3, 40], [9, 5, 36], [0, 22, 0], [0, 40, 0], u / 0.26, 62, 1.0);
    } else if (u < 0.5) {
      view = "star fruit";
      setView([-20, 30, 44], [-8, 32, 40], [-6, 34, 6], [2, 32, 6], (u - 0.26) / 0.24, 50, 1.05);
    } else if (u < 0.76) {
      view = "down on the rings";
      setView([4, 62, 46], [-8, 54, 52], [0, 2, -2], [0, 0, 2], (u - 0.5) / 0.26, 55, 1.05);
    } else {
      view = "rings and gardens";
      setView([-34, 14, 62], [-18, 18, 74], [2, 16, -4], [0, 18, -4], (u - 0.76) / 0.24, 55, 1.05);
    }
    nowFacts.view = view;
    let slot = 0;
    const rings = ground.uniforms.rings.value;
    // fruit that stays on the crown
    for (let number = 0; number < 46; number += 1) {
      if (!leafSpots.length) break;
      const spot = leafSpots[(number * 29 + 5) % leafSpots.length];
      const ripe = smooth(number * 0.006, 0.3 + number * 0.006, u);
      const gold = hash(number) < 0.6;
      motes.add(spot.x, spot.y - 1, spot.z, (1.0 + hash(number + 1) * 1.2) * ripe + beat * 0.6, 1.0, gold ? 0.7 : 0.5, gold ? 0.3 : 0.75, 0.95 * ripe);
      motes.add(spot.x, spot.y - 1, spot.z, 5 * ripe + beat * 2, 1.0, gold ? 0.55 : 0.4, gold ? 0.15 : 0.8, 0.22 * ripe);
    }
    // six that drop, one after another, and open a garden where they land
    guest.solid.clear(); guest.fire.clear();
    landings.forEach((land, number) => {
      const start = 0.24 + number * 0.075, down = start + 0.2;
      const swell = smooth(0.08 + number * 0.02, start, u), fall = clamp((u - start) / (down - start));
      const top = V(land.x * 0.75, 36 + (number % 3) * 3, land.z * 0.75 + 4);
      if (u < down) {
        const at = V(mix(top.x, land.x, fall), mix(top.y, 1.4, fall * fall * (3 - 2 * fall)), mix(top.z, land.z, fall));
        at.x += Math.sin(fall * 7 + number) * 1.5 * Math.sin(Math.PI * fall);
        const big = (0.4 + swell * 1.4) * (1 + beat * 0.08);
        guest.solid.sheet(10, 14, (a, b, p) => p.set(Math.sin(a * 3.1416) * Math.cos(b * 3.1416) * big, -Math.cos(a * 3.1416) * big * 1.15, Math.sin(a * 3.1416) * Math.sin(b * 3.1416) * big).add(at),
                          new THREE.Color(number % 2 ? 0xffb040 : 0xd860a0), (a, b) => 0.7 + 0.5 * hash(Math.floor(a * 6) + Math.floor(b * 8) * 7) + beat * 0.4);
        motes.add(at.x, at.y, at.z, big * 5.5, 1.0, 0.6, 0.2, 0.45);
        for (let trail = 1; trail < 14 && fall > 0; trail += 1) motes.add(at.x, at.y + trail * 0.9, at.z, big * (1 - trail / 14) * 1.3, 1.0, 0.7, 0.35, 0.6 * (1 - trail / 14));
      } else {
        const age = (u - down) * (event.to - event.from);
        rings[slot].set(land.x, land.z, 2 + age * 3.4, clamp(1.4 - age * 0.2));
        slot += 1;
        const rise = smooth(0, 2.2, age);
        for (let flower = 0; flower < 7; flower += 1) {
          const turn = flower * 0.9 + number, away = flower ? 3.5 + hash(flower + number) * 3 : 0;
          extra.push({x: land.x + Math.cos(turn) * away, z: land.z + Math.sin(turn) * away, kind: [0, 1, 2, 3, 6, 1, 0][flower], variant: 0, size: (flower ? 0.7 : 1.25) * rise, turn, birth: -99, seed: hash(flower + number * 7)});
        }
        for (let spark = 0; spark < 90; spark += 1) {
          const turn = spark / 90 * 6.28, away = Math.min(14, age * (3 + hash(spark) * 3));
          motes.add(land.x + Math.cos(turn) * away, 0.5 + age * (1 + hash(spark + 1) * 3), land.z + Math.sin(turn) * away, 0.5, 1.0, 0.7, 0.25, clamp(1 - age * 0.28));
        }
      }
    });
    guest.solid.finish(); guest.fire.finish();
    for (const mesh of guest.meshes) mesh.visible = true;
  }

  // ---------- any moment of the song ----------
  function draw(t) {
    const now = song.at(t);
    const event = eventAt(t);
    const view = views.find(([from, to]) => t >= from && t < to) ?? views.at(-1);
    const [from, to, name] = view;
    const share = clamp((t - from) / (to - from));
    const beat = beatAt(t);
    const clock = lean(t);
    const breath = smooth(89.6, 91.2, t) * (1 - smooth(94.4, 95.3, t));
    const morning = smooth(161, 167, t);
    shared.dawn.value = morning;
    nowFacts ={t, view: event ? event.name : name};

    motes.clear();
    shared.time.value = t;
    shared.ember.value = mix(0.6 + now.loud * 0.4 + beat * 0.3 + (event ? 0.08 : 0), 0.34, breath) * mix(1, 0.8, morning);
    // against a bright sky the flames give less of their own light, or every flower turns pale
    shared.swell.value = (0.8 + now.loud * 0.28 + beat * 0.24) * mix(1, 0.68, morning);
    stage.bloom.strength = mix(event ? 0.3 : 0.42, 0.2, morning);
    shared.beat.value = beat;
    shared.shift.value = keyed([[0, 0], [36, 0], [38, 0.12], [69, 0.12], [71, 0.3], [95, 0.3], [96, 0.02], [126, 0.02], [130, 0.34], [162, 0.34], [170, 0], [180, 0]], t);
    for (let band = 0; band < 32; band += 1) shared.bands.value[band] = song.bandAt(t, band / 31);

    paint(shared.key.value, "key", t);
    paint(sky.uniforms.top.value, "top", t);
    paint(sky.uniforms.middle.value, "middle", t);
    paint(sky.uniforms.horizon.value, "horizon", t);
    paint(sky.uniforms.orb.value, "orb", t);
    sky.uniforms.stars.value = moodNumber("stars", t);
    sky.uniforms.mist.value = moodNumber("mist", t);
    sky.uniforms.time.value = t;
    sky.uniforms.orbWay.value.set(mix(-0.45, 0.13, morning), mix(0.42, 0.15, morning), mix(-0.8, -1, morning)).normalize();
    shared.sunWay.value.copy(sky.uniforms.orbWay.value);
    paint(ground.uniforms.soil.value, "soil", t);
    paint(ground.uniforms.moss.value, "moss", t);
    paint(ground.uniforms.fog.value, "fog", t);
    for (const ring of ground.uniforms.rings.value) ring.set(0, 0, 0, 0);
    keyLight.color.copy(shared.key.value);
    keyLight.intensity = mix(1.7, 3.4, morning);
    // the morning's light comes low from behind the garden
    keyLight.position.set(mix(-30, 12, morning), mix(50, 13, morning), mix(20, -70, morning));
    rim.intensity = mix(1.1, 2.4, morning);
    hemi.color.copy(paint(colour, "middle", t)).multiplyScalar(mix(2.2, 1.6, morning));
    hemi.intensity = mix(1.6, 1.5, morning);
    warm.intensity = (50 + beat * 90 + now.loud * 40) * (1 - morning * 0.6);
    warmTree.intensity = (90 + beat * 160) * (1 - morning * 0.5);
    paint(pond.uniforms.deep.value, "top", t).multiplyScalar(0.8);
    const lightRiver = !event && t >= 95.1 && t < 127;
    paint(pond.uniforms.shine.value, "horizon", t).multiplyScalar(1.5);
    if (lightRiver) pond.uniforms.shine.value.set(0xd8a850);
    pond.uniforms.shine.value.lerp(colour.set(0xf0a040), morning);
    pond.uniforms.deep.value.lerp(colour.set(0x1c3a70), morning);

    // the worlds
    const house = t >= 36.4 && t < 70;
    const valley = t >= 70 && t < 90.8;
    const tall = !event && t >= 95.1 && t < 121;
    const steps = valley ? 1 : 0;
    ground.uniforms.stepped.value = steps;
    wall.visible = !house && !valley && !tall && !(t >= 90.8 && t < 95.1) && !event;
    glass.visible = house && !event;
    river.mesh.visible = false;
    veil.material.uniforms.strength.value = 0;
    for (const mesh of [...giant.meshes, ...guest.meshes]) mesh.visible = false;

    const bloom = event?.name === "bloom";
    for (const part of [tree, treeMirror, foliage, reedMesh, reedMirror, pond.mesh, label, ...hero.meshes]) part.visible = !bloom;
    for (const mesh of [shelter, climber, floating, ...beside].flatMap((one) => one.meshes)) mesh.visible = false;
    spring.visible = grass.visible = !bloom && morning > 0.01;
    grass.scale.y = 1;
    dawn.update(bloom ? 0 : morning, t);

    let treeGrow = keyed([[0, 0.04], [9, 0.07], [20, 0.12], [36, 0.26], [46, 0.37], [62, 0.46], [70, 0.52], [95, 0.7], [127, 0.94], [155, 1.18], [180, 1.2]], clock);
    let treeScale = 1 + smooth(130, 158, clock) * 0.3;
    if (event?.name === "sky") {
      const full = smooth(event.from - 0.5, event.from + 2.5, t);
      treeGrow = mix(treeGrow, 1.2, full);
      treeScale = mix(treeScale, 1.2, full);
    }
    // the garden pushes up with the beat, is whole at the first chorus, and folds back into buds in the morning
    const grow = keyed([[0, 0.4], [9, 0.54], [20, 0.68], [36, 0.82], [52, 0.94], [62, 1], [165, 1], [177, 0.62], [180, 0.6]], clock);
    const extra = [];

    if (bloom) {
      drawBloom(t, event);
    } else {
      if (event?.name === "river") {
        growTree(t, treeGrow, treeScale);
        drawRiver(t, event);
      } else if (event?.name === "sky") {
        growTree(t, treeGrow, treeScale);
        drawSky(t, event, extra);
      } else {
        if (dance) {
          const {eye: at, aim: to_, fov} = dance.findCamera(t);
          setView(at, at, to_, to_, 0, fov, 1);
        } else {
          growClimber(t, from, to, name);
        }
        growTree(t, treeGrow, treeScale);
      }
      if (morning > 0.01) {
        drawSpringLeaves(leafy, leafSpots, treeScale, morning, t);
        spring.scale.setScalar(treeScale);
        // dew on the grass and on the flowers, each drop flashing as the low light finds it
        for (let number = 0; number < 1600; number += 1) {
          const x = -48 + hash(number + 401) * 76, z = 42 + hash(number + 402) * 42;
          if (pondShare(x, z) < 1.04) continue;
          const flash = (0.5 + 0.5 * Math.sin(t * 2.6 + number * 2.1)) ** 6;
          const gold = hash(number + 404) < 0.5;
          motes.add(x, groundAt(x, z) + 0.3 + hash(number + 403) ** 3 * 2.6, z, -(0.05 + flash * 0.09), 1.0, gold ? 0.86 : 0.97, gold ? 0.55 : 1.0, (0.25 + flash * 0.75) * morning);
        }
      }
      if (!event && name === "hero") {
        // two more flowers open beside the first, a little behind it
        beside.forEach((one, number) => {
          drawOwn(one, "lily", keyed([[0, 0.68 + number * 0.03], [5 + number * 3, 0.9], [14, 1]], clock), t, number ? 4.4 : 0.6);
          const x = HERO.x + (number ? 3.9 : -3.5), z = HERO.z - (number ? 1.6 : 2.6);
          for (const mesh of one.meshes) { mesh.position.set(x, groundAt(x, z) - 0.2, z); mesh.scale.setScalar(number ? 0.7 : 0.8); mesh.visible = true; }
        });
      }
      if (!event && name === "water") {
        // flowers that lie open on the water
        floating.solid.clear(); floating.fire.clear();
        [[-13, 17, 1.5], [-6, 19.5, 1.1], [1.5, 16, 1.7], [5, 20, 1.0], [-1.5, 13, 1.3], [-10, 13.5, 1.2]].forEach(([x, z, wide], number) => {
          const at = V(x + Math.sin(t * 0.3 + number) * 0.5, -0.25, z);
          const open = smooth(29 + number * 0.6, 35 + number * 0.3, t) * 0.75 + 0.25;
          for (let petal = 0; petal < 9; petal += 1) {
            const turn = petal / 9 * 6.28 + number + t * 0.05, lift = 1.25 - open * (petal % 2 ? 0.95 : 0.7);
            floating.fire.sheet(9, 5, (u, v, p) => {
              const out = u * wide * 1.7 * Math.cos(lift), half = v * wide * 0.45 * Math.sin(Math.PI * Math.min(0.96, u * 0.86 + 0.07));
              return p.set(Math.cos(turn) * out - Math.sin(turn) * half, u * wide * 1.7 * Math.sin(lift) + u * u * wide * 0.3, Math.sin(turn) * out + Math.cos(turn) * half).add(at);
            }, {r: number % 3 === 1 ? 0.6 : 0.05, g: hash(petal + number * 9), b: 0});
          }
          motes.add(at.x, at.y + 0.5, at.z, wide * (1.3 + beat * 0.6), 1.0, 0.7, 0.3, 0.6);
        });
        floating.solid.finish(); floating.fire.finish();
        for (const mesh of floating.meshes) mesh.visible = true;
      }
      // the front flower: whole from the first second, opening; a single closed bud at the breath; closing in the morning
      let heroGrow = keyed([[0, 0.75], [6, 0.87], [15, 1], [165, 1], [176, 0.66], [180, 0.64]], clock);
      if (t >= 90.8 && t < 95.1) heroGrow = 0.6 + (lean(t) - 90.8) * 0.012;
      const head = drawOwn(hero, "lily", heroGrow, t, 1.9);
      for (const mesh of hero.meshes) { mesh.position.set(HERO.x, heroY - 0.2, HERO.z); mesh.scale.setScalar(1); }
      const top = V(HERO.x, heroY, HERO.z).add(head);
      warm.position.copy(top).add(V(0, 1.2, 2.5));
      motes.add(top.x, top.y + 0.6, top.z, 2.2 + beat * 1.4, 1.0, 0.6, 0.18, 0.35 * shared.ember.value);
      motes.add(top.x, top.y + 0.6, top.z, (7 + beat * 3) * (1 - morning),1.0, 0.45, 0.1, 0.1 * shared.ember.value);
      for (let number = 0; number < 70; number += 1) {
        const age = (hash(number + 31) + t * (0.09 + 0.05 * hash(number + 32))) % 1;
        const band = song.bandAt(t, hash(number + 33));
        motes.add(HERO.x + (hash(number + 34) - 0.5) * (2 + age * 5) + Math.sin(t + number) * age, heroY + 0.3 + age * 16, HERO.z + (hash(number + 35) - 0.5) * (2 + age * 4),
                  -(0.05 + band * 0.1), 1.0, 0.55, 0.14,(1 - age) * (0.3 + band * 0.7) * shared.ember.value);
      }

      const rings = ground.uniforms.rings.value;
      // on every strong slow beat a ring of light runs out from the tree's foot
      if (!event) {
        const place = lastBeat(t) - (lastBeat(t) % 4), born = pulse[Math.max(0, place)];
        if (t >= born.t) rings[5].set(0, 0, 3 + (t - born.t) * 9, born.s * Math.exp(-(t - born.t) * 1.2) * 0.55 * (1 - breath));
      }

      const list = tall ? giants : garden;
      if (name !== "bud" || event) plantGarden(list, {t, grow, steps, extra});
      else plantGarden([], {t, grow, steps});

      reeds.draw(reedShapes, t, (place) => song.bandAt(t, place), shared.ember.value);
      reedMesh.visible = reedMirror.visible = !valley;

      // the guests, one a view at most
      if (!event) {
        guest.solid.clear(); guest.fire.clear();
        if (name === "ground") GUESTS.snail(guest.solid, guest.fire, motes, V(isTall ? -4.6 : -6.5, groundAt(-4, 63) + 0.1, 63.5), t - 9.3, 2.6);
        if (name === "water") GUESTS[guestsInAir[0]](guest.solid, guest.fire, motes, V(-8, 6.5, 36), t, 3.0);
        if (name === "petal") GUESTS.moth(guest.solid, guest.fire, motes, V(9.4, 12.6, 61), t, 1.15);
        if (name === "upward") GUESTS[guestsInAir[1]](guest.solid, guest.fire, motes, V(-5, 13, 24), t, guestsInAir[1] === "moth" ? 2.4 : 4.0);
        if (name === "trunk") {
          drawOwn(shelter, "fern", 1, t, 2.2);
          for (const mesh of shelter.meshes) { mesh.position.set(4.5, groundAt(4.5, 10.5), 10.5); mesh.visible = true; }
          GUESTS.fox(guest.solid, guest.fire, motes, V(6.5, groundAt(6.5, 13) + 0.1, 13), t, 4.2);
        }
        if (name === "bud") {
          // one drop of dew leaves the bud and falls
          const fall = clamp((t - 92.2) / 1.9);
          const tip = V(top.x + 0.7, top.y + 1.7 - fall * fall * 9, top.z + 1.2);
          const big = 0.3 * smooth(91.1, 92.2, t);
          if (big > 0.02) guest.solid.sheet(8, 10, (a, b, p) => p.set(Math.sin(a * 3.1416) * Math.cos(b * 3.1416) * big, -Math.cos(a * 3.1416) * big * 1.3, Math.sin(a * 3.1416) * Math.sin(b * 3.1416) * big).add(tip),
                                            new THREE.Color(0xbfe4ff), () => 1.1);
          motes.add(tip.x, tip.y, tip.z, 1.6, 0.6, 0.85, 1.0, 0.7 * smooth(91.1, 92.2, t));
          motes.add(top.x, top.y + 1, top.z, 9 + beat * 4, 0.3, 0.5, 1.0, 0.16);
        }
        guest.solid.finish(); guest.fire.finish();
        for (const mesh of guest.meshes) mesh.visible = true;
      }

      // the smoke draws in the air
      for (const [start, end, centre, wide] of smokeSpans) {
        if (event || t < start || t >= end) continue;
        const along = V().setFromMatrixColumn(camera.matrixWorld, 0), up = V().setFromMatrixColumn(camera.matrixWorld, 1);
        camera.updateMatrixWorld();
        along.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        const count = (t - start) / 5.4 + start / 31;
        const fade = smooth(start, start + 1.2, t) * (1 - smooth(end - 1.2, end, t));
        drawSmoke(motes, count, centre, wide * (isTall ? 0.72 : 1) * (1 + beat * 0.03), along, up, t, fade * (0.75 + beat * 0.35), colour.set(morning > 0.5 ? 0xe8e0d0 : 0xa8c8ff));
      }

      // the last ember closes into the earth
      if (name === "last") {
        const gone = smooth(174.5, 179.3, t);
        const at = V(0.8, groundAt(0.8, 66) + 1.0 - gone * 0.9, 66);
        motes.add(at.x, at.y, at.z, (2.6 + beat) * (1 - gone * 0.75), 1.0, 0.5, 0.1, 1 - gone * 0.6);
        motes.add(at.x, at.y, at.z, (9 + beat * 3) * (1 - gone * 0.8), 1.0, 0.36, 0.05, 0.4 * (1 - gone * 0.7));
        rings[4].set(at.x, at.z, 4.5 * (1 - gone) + 0.2, 0.45 * (1 - gone * 0.6));
        for (let number = 0; number < 60; number += 1) {
          const age = (hash(number + 51) + t * 0.14) % 1;
          motes.add(at.x + Math.sin(number + t) * age * 1.6, at.y + age * 9, at.z + Math.cos(number * 3) * age, 0.2 + age * 0.3, 0.95, 0.85, 0.65, (1 - age) * 0.45);
        }
      }
      fillAir(t, steps);
    }

    clouds.visible = !bloom && treeGrow > 0.9 && t > 135;
    clouds.material.uniforms.shine.value = smooth(135, 150, t);
    paint(clouds.material.uniforms.tint.value, "horizon", t).multiplyScalar(1.6);

    camera.updateMatrixWorld();
    dance?.draw(t);
    const fov = isTall ? Math.min(95, camera.fov * 1.45) : camera.fov;
    motes.finish(size.y / (2 * Math.tan(fov * Math.PI / 360)));
    shared.sunSeen.value.copy(shared.sunWay.value).transformDirection(camera.matrixWorldInverse);
    if (river.mesh.visible) {
      // the garden without the water, for the water to bend
      river.update(t);
      river.mesh.visible = false;
      const own = camera.fov;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      renderer.setRenderTarget(behind);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      camera.fov = own;
      river.mesh.visible = true;
    }
    stage.render(t, now.snare * 0.12);
  }

  return {
    draw,
    facts() {
      return {events: events.map((event) => ({name: event.name, from: Number(event.from.toFixed(2)), to: Number(event.to.toFixed(2))}))};
    },
    // how high the camera stands over the earth, for the checks
    check(t) {
      draw(t);
      return {view: nowFacts.view, clear: camera.position.y - groundAt(camera.position.x, camera.position.z, ground.uniforms.stepped.value)};
    },
  };
}
