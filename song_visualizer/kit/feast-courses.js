// The courses of the night, one for each part of the song. Each is its own place: its food, its sky, its light and the views of it.
// A course: {from, sky, cloth, light, bites, views, group, update(t, now)}. A view: `look`, `way` from there to the eye, `far`, `fov`,
// `tall` (how much farther the eye stands in a tall picture), `turn` and `push` a second.
import * as THREE from "three";
import {buildBites, buildGlow, buildTableware, NOISE} from "./feast-look.js";
import {buildPlate, buildFork, buildSpoon, buildKnife, buildSteam} from "./feast-table.js";
import {buildPantry, buildSlice, buildSauce, buildCrumbs, buildFalling, buildHouse, buildLamp} from "./feast-food.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TURN = Math.PI * 2;

function add(group, geometry, material, x = 0, y = 0, z = 0, {turnY = 0, turnX = 0, turnZ = 0, scale = null, shadow = true} = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(turnX, turnY, turnZ);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
}

// `slide`: what the look moves a second; `back`: how much farther back a tall picture looks; `glass`: a great filled glass stands before the eye;
// `clouds`: the eye is far off and the table ends in cloud
const view = (from, look, way, far, {fov = 40, tall = 1.2, turn = 0.012, push = -0.2, slide = null, back = 0, up = 0, glass = false, clouds = false} = {}) =>
  ({from, look, way, far, fov, tall, turn, push, slide, back, up, glass, clouds});
const farView = (from, look = [0, 3, 0]) => view(from, look, [0.3, 0.55, 1], 108, {fov: 38, tall: 1.02, turn: 0.02, push: -1.2, clouds: true});

// What every course begins with: its own bites, so that each thing on its plate can be bitten, and its falling crumbs
function buildStart(kit) {
  const bites = buildBites();
  const lamp = {value: 0.5};
  const pantry = buildPantry(bites, lamp);
  const tableware = buildTableware(bites);
  const group = new THREE.Group();
  group.userData = {pantry, tableware};
  // `list` holds [second, x, y, z, radius]; each bite waits for the strong beat nearest its second
  const bite = (list, crumbs = pantry.crumb, options) => {
    bites.list.push(...list.map(([second, x, y, z, r]) => ({t: kit.beatNear(second), x, y, z, r})));
    const falling = buildFalling(crumbs, bites.list, kit.random, options);
    group.add(falling);
    // Light bursts out of each cut as the teeth meet
    flashList.push(...bites.list.map((one) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: kit.soft, color: 0xffb860, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending}));
      sprite.position.set(one.x, one.y, one.z);
      group.add(sprite);
      return {sprite, one};
    }));
    return falling;
  };
  const flashList = [];
  const flash = (t) => {
    for (const {sprite, one} of flashList) {
      const age = t - one.t;
      sprite.visible = age > 0 && age < 0.45;
      if (sprite.visible) {
        sprite.scale.setScalar(one.r * (1.6 + age * 9));
        sprite.material.opacity = 0.75 * Math.exp(-age * 9);
      }
    }
  };
  let falling = null;
  return {bites, lamp, pantry, tableware, group, bite(...args) { falling = bite(...args); },
          open(t, beat) { bites.show(t); lamp.value = 0.25 + beat * 0.75; falling?.lay(t); flash(t); }};
}

// Small dishes round the great one, so that no view looks over bare cloth: little cakes, houses, candied fruit, spilt sauce
export function addSideDishes(kit, group, radius) {
  const {pantry, tableware} = group.userData;
  const {random} = kit;
  const fruit = new THREE.SphereGeometry(1, 16, 12);
  [-1.12, -0.6, -0.2, 0.2, 0.62, 1.15, 1.75, -1.75].forEach((turn, number) => {
    const out = radius + (number % 2) * 3.5;
    const dish = new THREE.Group();
    dish.add(buildPlate(3.1, tableware, {rim: number % 2 ? "silver" : "gold", glaze: number % 3 ? "porcelain" : "cobalt"}));
    if (number % 4 === 0) {
      const tower = buildTower(pantry, random, {radius: 1.5, tiers: 2, high: 1.5});
      tower.position.y = 0.3;
      dish.add(tower);
    } else if (number % 4 === 2) {
      for (let house = 0; house < 3; house += 1) {
        const one = buildHouse(pantry, random, {width: 1.1, depth: 1.1, height: 1.2 + random() * 1.8});
        one.position.set((house - 1) * 1.35, 0.3, (house % 2) * 0.6 - 0.3);
        dish.add(one);
      }
    } else {
      for (let piece = 0; piece < 14; piece += 1) {
        const up = piece < 8 ? 0 : piece < 12 ? 1 : 2;
        const spread = [1.55, 0.85, 0.3][up];
        add(dish, fruit, [pantry.candy, pantry.cherry, pantry.mint, pantry.rose][(piece + number) % 4], Math.cos(piece * 2.4) * spread, 0.85 + up * 0.8, Math.sin(piece * 2.4) * spread,
          {scale: [0.55, 0.55, 0.55]});
      }
    }
    dish.position.set(Math.sin(turn) * out, -0.05, Math.cos(turn) * out);
    group.add(dish);
    const along = turn + 0.2;
    if (number % 2) {
      group.add(buildSauce(pantry.sauce[["pink", "green", "amber"][number % 3]],
        [[Math.sin(along - 0.08) * (out + 3), Math.cos(along - 0.08) * (out + 3)], [Math.sin(along) * (out + 5), Math.cos(along) * (out + 5)], [Math.sin(along + 0.1) * (out + 3.5), Math.cos(along + 0.1) * (out + 3.5)]],
        {width: 0.5, lift: 0.2}));
    }
  });
}

// 1. The starter, in the blue hour: the first slice of the city
export function buildStarter(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  group.add(buildPlate(15.5, tableware, {glaze: "cobalt"}));
  const slice = buildSlice(pantry, random, {radius: 12.5, angle: 1.3, high: 6.9});
  slice.position.set(0, 0.25, -0.5);
  group.add(slice);
  group.add(buildSauce(pantry.sauce.pink, [[-11.5, -3], [-10, 3.5], [-6.5, 7.5], [-1, 9.6], [4.5, 8.4], [6.5, 10.2], [3, 12]], {width: 0.85, lift: 0.45}));
  group.add(buildSauce(pantry.sauce.green, [[11.5, -4.5], [9.5, 0], [11, 3.8], [8.8, 7.2], [10, 9]], {width: 0.55, lift: 0.4}));
  group.add(buildCrumbs(pantry.crumb, Array.from({length: 46}, () => {
    const turn = random() * TURN;
    const far = 4 + random() * 9.5;
    return [Math.cos(turn) * far * 0.9, 0.2, Math.abs(Math.sin(turn)) * far * 0.85 + 2, 0.08 + Math.pow(random(), 3) * 0.42];
  }), random));
  const fork = buildFork(tableware.silver);
  group.add(fork);
  const spoon = buildSpoon(tableware.silver);
  spoon.position.set(-12.6, 1.35, 7.5);
  spoon.rotation.set(0, -0.62, 0);
  group.add(spoon);
  const knife = buildKnife(tableware.silver);
  knife.position.set(19.5, 0.1, 4);
  knife.rotation.set(0, 0.12, 0);
  group.add(knife);
  const steam = buildSteam([[-3.5, 8, -3], [3, 9, -4], [0, 9, 1]], kit.soft, random, {height: 9, size: 2.6, opacity: 0.12});
  group.add(steam);
  // The point of the slice goes first, then its sides: polite bites
  bite([[10.5, 2.5, 5.4, 2.7, 2.3],[14.6, -2.3, 7.4, 2.55, 2.2], [18.9, 2.9, 5.2, 1.35, 2.3], [21.5, -1.0, 2.6, 4.35, 2.6]]);

  return {from: 0, group, bites,
          sky: {top: 0x0a1250, mid: 0x2440a8, low: 0xc0688c, cloud: 0x8c80d0, stars: 1},
          cloth: 0x8d9ccc, light: {key: 0xffc98a, keyPower: 2.1, fill: 0x4c70ff, sky: 0x4a5cc0, ground: 0x2a1810, warm: 0xff9838, accent: 0xff2a90, accentAt: [-12, 5, 13]},
          views: [view(0, [0, 5.2, 0.5], [0.42, 0.42, 1], 34, {tall: 1.18, push: -0.35}),
                  // At a fork's tip, along the cut face, past its lit rooms
                  view(6.6, [2.1, 3.5, 3], [0.8, 0.07, 0.6], 9.5, {fov: 42, tall: 1.3, turn: 0, push: 0, slide: [0.36, 0, -0.48]}),
                  view(14, [0, 4.5, 2], [0.1, 0.72, 0.75], 34, {turn: -0.015, push: -0.25}),
                  view(19, [0, 4.2, 4], [0.8, 0.22, 0.6], 22, {fov: 44, tall: 1.3, turn: 0.008, push: 0, glass: true})],
          update(t, now, beat) {
            open(t, beat);
            steam.userData.rise(t, 0.7 + now.loud * 0.6);
            // The fork comes to the slice before a bite and jabs at it on the beat; else it waits on the plate
            const next = bites.list.find((one) => one.t > t - 0.9);
            // It keeps out of the close view along the cut face, which ends at the fourteenth second
            const toward = next && t > 14 ? THREE.MathUtils.smoothstep(t - next.t + 1.1, 0, 0.9) * (1 - THREE.MathUtils.smoothstep(t - next.t - 0.25, 0, 0.65)) : 0;
            fork.position.set(11.2, 1.0 + beat * 0.12, 11.3).lerp(V(8.5, 8.2, 11), toward);
            fork.rotation.set(-0.02 - toward * 0.42, 0.72, 0, "YXZ");
            fork.visible = t < 6.5 || t > 14;
          }};
}

// 2. Neon sauce on a concrete plate, a bridge for a rib
export function buildNeon(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  const concrete = pantry.glaze.clone();
  const slab = kit.food(bites, "concrete", {colour: 0x3a3d48, rough: 0.7, coat: 0.15, inside: 0x6a6a74});
  add(group, new THREE.CylinderGeometry(19, 17.5, 1.4, 8), slab, 0, -0.45, 0, {turnY: TURN / 16});
  concrete.dispose();
  // A river of sauce under the bridge and two more round it, with a bright stream running in each
  const riverList = [[pantry.sauce.pink, [[-17, 3], [-11, 1], [-5, 4.5], [1, 3], [6, 5.5], [12, 2.5], [17, 4]], 1.7],
                     [pantry.sauce.green, [[-15, -8], [-9, -4.5], [-3, -6.5], [4, -4], [9, -7.5], [15, -6]], 1.0],
                     [pantry.sauce.amber, [[-10, 13], [-5, 9], [1, 11.5], [7, 9.5], [11, 12]], 0.8]];
  for (const [material, pointList, width] of riverList) group.add(buildSauce(material, pointList, {width, high: 0.4, lift: 0.3}));
  // Candied fruit and crumbs of crust all over the slab, between the rivers
  group.add(buildCrumbs(pantry.crust, Array.from({length: 150}, () => {
    const [turn, out] = [random() * TURN, 6 + random() * 11.5];
    return [Math.cos(turn) * out, 0.22, Math.sin(turn) * out, 0.14 + Math.pow(random(), 2) * 0.45];
  }), random));
  const drop = new THREE.SphereGeometry(1, 14, 10);
  for (let number = 0; number < 56; number += 1) {
    const [turn, out, size] = [number * 2.39996, 9 + random() * 8.5, 0.22 + random() * 0.35];
    add(group, drop, [pantry.candy, pantry.cherry, pantry.mint, pantry.rose][number % 4], Math.cos(turn) * out, 0.25 + size * 0.8, Math.sin(turn) * out, {scale: [size, size, size]});
  }
  const bead = new THREE.SphereGeometry(1, 12, 8);
  const runnerList = riverList.flatMap(([, pointList, width]) => {
    const curve = new THREE.CatmullRomCurve3(pointList.map(([x, z]) => V(x, 0.3 + width * 0.42, z)));
    return Array.from({length: 14}, (_, number) => {
      const mesh = add(group, bead, buildGlow(0xffe0f0, {opacity: 0.85}), 0, 0, 0, {shadow: false});
      return {mesh, curve, phase: number / 14, size: 0.12 + random() * 0.16};
    });
  });
  // The bridge: two arched ribs of toffee, a deck of wafer and strings of sugar
  const bridge = new THREE.Group();
  const archHigh = (x) => 8.2 - x * x * 0.075;
  for (const z of [-1.5, 1.5]) {
    const rib = new THREE.CatmullRomCurve3(Array.from({length: 13}, (_, i) => V(-10.5 + i * 1.75, archHigh(-10.5 + i * 1.75), z)));
    add(bridge, new THREE.TubeGeometry(rib, 90, 0.48, 14), pantry.crust);
    for (let i = 1; i < 12; i += 1) {
      const x = -10.5 + i * 1.75;
      const high = archHigh(x) - 2.4;
      if (high > 0.3) add(bridge, new THREE.CylinderGeometry(0.07, 0.07, high, 6), pantry.icing, x, 2.4 + high / 2, z);
    }
  }
  for (let i = 0; i < 17; i += 1) add(bridge, new THREE.BoxGeometry(1.25, 0.36, 3.8), i % 2 ? pantry.crumb : pantry.crust, -11 + i * 1.37, 2.4 - Math.pow((i - 8) / 8, 2) * 1.2, 0);
  for (const x of [-10.5, 10.5]) add(bridge, new THREE.BoxGeometry(2.2, 2.2, 4.4), pantry.glaze, x, 1.1, 0);
  bridge.position.set(0, 0.2, 3.6);
  bridge.rotation.y = -0.22;
  group.add(bridge);
  for (let number = 0; number < 22; number += 1) {
    const x = -14 + (number % 11) * 2.8 + random();
    const z = number < 11 ? -11 - random() * 3 : -1.8 - random() * 1.6;
    const house = buildHouse(pantry, random, {height: number < 11 ? 3 + random() * 6 : 1 + random() * 1.6, width: 1.8 + random() * 0.6, depth: 1.8});
    house.position.set(x, 0.2, z - (number < 11 ? 0 : 1));
    house.rotation.y = (random() - 0.5) * 0.4;
    group.add(house);
  }
  for (let number = 0; number < 8; number += 1) {
    const lamp = buildLamp(pantry, 2.2);
    lamp.position.set(-14 + number * 4, 0.2, 7.5 + (number % 2));
    group.add(lamp);
  }
  const spoon = buildSpoon(tableware.silver);
  spoon.position.set(17, 0.9, 12);
  spoon.rotation.set(0, 0.7, 0);
  group.add(spoon);
  bite([[30.5, 0, 8.4, 4, 2.6], [34.5, -7, 6, 2.6, 2.4], [38.5, 6, 6.6, 2.4, 2.8], [42, -2.5, 2.6, 4.2, 2.6], [44.5, 9, 3.6, 3, 3]], pantry.crust);

  return {from: 24.149, group, bites,
          sky: {top: 0x10042c, mid: 0x4a0c70, low: 0xff3a80, cloud: 0x7030b0, stars: 0.6},
          cloth: 0x4a3c78, light: {key: 0xb8c8ff, keyPower: 1.5, fill: 0xff30c0, sky: 0x6040c0, ground: 0x102830, warm: 0xff40a0, accent: 0x20ff90, accentAt: [8, 4, -6]},
          views: [view(0, [0, 2, 1], [0.05, 1, 0.32], 50, {tall: 1.5, turn: 0.03, push: -0.5}),
                  view(6.5, [-2, 2.2, 5], [-0.9, 0.12, 0.5], 17, {fov: 46, tall: 1.35, turn: -0.025, push: 0}),
                  view(12, [-3, 4, 4], [-0.52, 0.2, 0.62], 27, {fov: 40, tall: 1.2, turn: 0.006, push: 0, glass: true}),
                  farView(18)],
          update(t, now, beat) {
            open(t, beat);
            for (const {mesh, curve, phase, size} of runnerList) {
              const share = (phase + t * 0.09) % 1;
              mesh.position.copy(curve.getPointAt(share));
              mesh.scale.set(size * (1 + beat), size * 0.5, size * (1 + beat));
            }
          }};
}

// 3. A lake for soup, with stars in it
export function buildSoup(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  const outline = [[0, 0], [11, 0], [13, 0.8], [17.5, 3.6], [20, 5.2], [21.2, 5.1], [20.6, 4.5], [18.5, 4.6], [16.5, 3.6], [12, 1.6], [0, 1.2]].map(([x, y]) => new THREE.Vector2(x, y));
  add(group, new THREE.LatheGeometry(outline.slice(0, 7), 96), tableware.porcelain);
  add(group, new THREE.LatheGeometry(outline.slice(6).concat(), 96), tableware.cobalt);
  for (const [radius, lift] of [[20.9, 5.22], [18.8, 4.66]]) add(group, new THREE.TorusGeometry(radius, 0.16, 10, 160), tableware.gold, 0, lift, 0, {turnX: Math.PI / 2});
  const uniforms = {time: {value: 0}, kick: {value: 0}, moon: {value: new THREE.Vector2(-5, -6)}};
  const water = new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec3 vPlace; varying vec3 vView; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz; vView = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float time, kick; uniform vec2 moon; varying vec3 vPlace, vView;
      ${NOISE}
      void main() {
        vec2 p = vPlace.xz; float far = length(p);
        float ring = sin(far * 2.2 - time * 5.0) * exp(-far * 0.08) * (0.2 + kick);
        vec2 wave = vec2(noise3(vec3(p * 0.5, time * 0.5)) - 0.5, noise3(vec3(p * 0.5 + 9.0, time * 0.5)) - 0.5) * 0.5 + p / max(far, 0.1) * ring * 0.18;
        vec3 n = normalize(vec3(wave.x, 1.0, wave.y)); vec3 v = normalize(vView);
        float grazing = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        vec3 colour = mix(vec3(0.004, 0.03, 0.07), vec3(0.05, 0.45, 0.5), grazing);
        float swirl = noise3(vec3(p * 0.16 + wave * 2.0, time * 0.12));
        colour += vec3(0.01, 0.16, 0.14) * smoothstep(0.55, 0.8, swirl);
        vec2 cell = (p + wave * 1.6) * 1.1; vec2 one = floor(cell);
        float star = step(0.93, hash3(vec3(one, 1.0))) * smoothstep(0.22, 0.02, length(fract(cell) - 0.5 - (vec2(hash3(vec3(one, 2.0)), hash3(vec3(one, 3.0))) - 0.5) * 0.5));
        colour += vec3(1.0, 0.95, 0.8) * star * (1.4 + sin(time * 4.0 + hash3(vec3(one, 4.0)) * 30.0));
        float shine = length((p + wave * 3.0 - moon) * vec2(1.0, 0.8));
        colour += vec3(1.3, 1.0, 0.55) * (1.0 - smoothstep(1.7, 2.1, shine)) + vec3(0.4, 0.3, 0.12) * exp(-max(shine - 2.0, 0.0) * 0.8);
        gl_FragColor = vec4(colour, 1.0);
      }`});
  add(group, new THREE.CircleGeometry(18.2, 96).rotateX(-Math.PI / 2), water, 0, 4, 0, {shadow: false});
  // Islands of bread with houses on them, and clouds of cream
  const floatList = [];
  const islandList = [[-8, 3, 4.2], [7, -3, 3.6], [3, 9, 2.6], [-4, -10, 3], [11, 7, 2.2], [-13, -4, 2.4]];
  for (const [x, z, size] of islandList) {
    const island = new THREE.Group();
    add(island, new THREE.SphereGeometry(size, 40, 16, 0, TURN, 0, Math.PI * 0.5), pantry.crust, 0, 0, 0, {scale: [1, 0.55, 0.85]});
    for (let number = 0; number < Math.round(size * 1.4); number += 1) {
      const turn = random() * TURN;
      const out = Math.sqrt(random()) * size * 0.62;
      const house = buildHouse(pantry, random, {width: 0.9 + random() * 0.4, depth: 0.9, height: 0.9 + random() * 1.8});
      house.position.set(Math.cos(turn) * out, size * 0.55 * Math.sqrt(1 - (out / size) ** 2) - 0.3, Math.sin(turn) * out * 0.8);
      island.add(house);
    }
    island.position.set(x, 3.9, z);
    group.add(island);
    floatList.push({part: island, base: 3.9, phase: random() * 7, share: random()});
  }
  const puff = new THREE.SphereGeometry(1, 24, 16);
  for (const [x, z, size] of [[-12, 9, 1.8], [13, -9, 2.2], [-2, -2, 1.1], [15, 2, 1.3], [-15, 3, 1.2]]) {
    const cloud = new THREE.Group();
    for (let number = 0; number < 7; number += 1) {
      const turn = number * 2.4;
      add(cloud, puff, pantry.cream, Math.cos(turn) * size * 0.8 * (number ? 1 : 0), number ? random() * 0.3 : size * 0.4, Math.sin(turn) * size * 0.8 * (number ? 1 : 0),
        {scale: [size * (0.55 + random() * 0.35), size * 0.5, size * (0.55 + random() * 0.35)]});
    }
    cloud.position.set(x, 4.1, z);
    group.add(cloud);
    floatList.push({part: cloud, base: 4.1, phase: random() * 7, share: random()});
  }
  // Toasted croutons and pearls of cream that float on the lake
  const crouton = new THREE.BoxGeometry(1, 0.7, 1, 2, 2, 2);
  const pearl = new THREE.SphereGeometry(0.5, 14, 10);
  for (let number = 0; number < 110; number += 1) {
    const turn = number * 2.39996;
    const out = Math.sqrt((number + 3) / 113) * 16.5;
    const [x, z] = [Math.cos(turn) * out, Math.sin(turn) * out];
    // Clear of the cat and of the eye that looks at it from the soup
    if (Math.hypot(x + 4.5, z - 11) < 4.6 || Math.hypot(x - 3.3, z - 2.8) < 2.5) continue;
    const size = 0.3 + random() * 0.5;
    add(group, number % 3 ? crouton : pearl, number % 3 ? pantry.crust : pantry.cream, x, 4.05, z, {turnY: random() * 6, turnZ: (random() - 0.5) * 0.3, scale: [size, size, size]});
  }
  const spoon = buildSpoon(tableware.silver);
  spoon.scale.setScalar(1.25);
  group.add(spoon);
  const steam = buildSteam([[-6, 4, -4], [6, 4, 4], [0, 4, -9], [-10, 4, 7], [9, 4, -7]], kit.soft, random, {height: 12, size: 4.5, colour: 0x80ffe8, opacity: 0.1});
  group.add(steam);
  bite([[52, -8, 6, 6.5, 2.2], [55.5, 7.5, 5.8, -0.5, 2.4], [58.5, -10.5, 5.6, 4, 2], [61, 8, 5.6, -5, 2.2]], pantry.crumb, {floor: 4.1, each: 30, speed: 4});

  return {from: 47.067, group, bites,
          sky: {top: 0x010818, mid: 0x04304a, low: 0x20a090, cloud: 0x1c6878, stars: 1.6},
          cloth: 0x1f5668, light: {key: 0xd0fff0, keyPower: 1.6, fill: 0x20d0c0, sky: 0x208090, ground: 0x301808, warm: 0xffb050, accent: 0x40ffd0, accentAt: [14, 9, -4]},
          views: [view(0, [0, 3.5, 0], [0.3, 0.62, 1], 50, {tall: 1.45, turn: 0.025, push: -0.4}),
                  // From the soup up: the cat, the lamps and the sky
                  view(5.5, [-4.5, 6.3, 11], [0.68, -0.13, -0.72], 11.5, {fov: 52, tall: 1.3, turn: 0.006, push: -0.1, up: 1.8}),
                  view(11, [-6, 5, 3], [-0.15, 0.4, 1], 22, {fov: 42, tall: 1.2, turn: 0.015})],
          update(t, now, beat) {
            open(t, beat);
            uniforms.time.value = t;
            uniforms.kick.value = now.kick;
            for (const {part, base, phase, share} of floatList) {
              part.position.y = base + Math.sin(t * 1.3 + phase) * 0.12 + kit.song.bandAt(t, share) * 0.55;
              part.rotation.z = Math.sin(t * 0.9 + phase) * 0.03;
            }
            // The spoon dips at the lake's near side, fills and lifts, once every four beats
            const turn = (kit.beats(t) / 4) % 1;
            const lift = Math.max(0, Math.sin(turn * Math.PI));
            spoon.position.set(-24 + lift * 2, 3.8 + Math.pow(lift, 1.5) * 6, -1);
            spoon.rotation.set(-0.15 - lift * 0.3, -1.3, 0, "YXZ");
            steam.userData.rise(t, 0.8 + now.loud * 0.5);
          }};
}

// 4. The great roast: a city on a hill of coals
export function buildRoast(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  group.add(buildPlate(21, tableware, {rim: "gold", glaze: "cobalt"}));
  // Coals: uneven lumps, black on top with fire in their cracks
  const uniforms = {time: {value: 0}, fire: {value: 1}};
  const coal = new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec3 vPlace; varying vec3 vSide; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vPlace = w.xyz; vSide = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float time, fire; varying vec3 vPlace, vSide;
      ${NOISE}
      void main() {
        float grain = noise3(vPlace * 1.4) * 0.6 + noise3(vPlace * 3.7) * 0.4;
        float crack = 1.0 - smoothstep(0.0, 0.11, abs(noise3(vPlace * 0.9) - 0.5));
        float breath = noise3(vPlace * 0.3 + vec3(0.0, -time * 0.7, time * 0.2));
        vec3 colour = vec3(0.05, 0.028, 0.03) * (0.4 + grain) * (1.0 + max(vSide.y, 0.0) * 2.0);
        colour += vec3(1.9, 0.42, 0.03) * crack * smoothstep(0.3, 0.75, breath) * fire * (1.2 - max(vSide.y, 0.0) * 0.6);
        colour += vec3(0.9, 0.14, 0.0) * max(-vSide.y, 0.0) * breath * fire;
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const lumps = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), coal, 190);
  const spot = new THREE.Object3D();
  for (let number = 0; number < 190; number += 1) {
    const turn = random() * TURN;
    const out = Math.sqrt(random()) * 15.5;
    spot.position.set(Math.cos(turn) * out, 0.4 + (1 - out / 15.5) * 3.4 * random() + (1 - out / 15.5) * 1.6, Math.sin(turn) * out * 0.72);
    spot.rotation.set(random() * 6, random() * 6, random() * 6);
    spot.scale.set(0.8 + random() * 1.1, 0.5 + random() * 0.7, 0.8 + random() * 1.0);
    spot.updateMatrix();
    lumps.setMatrixAt(number, spot.matrix);
  }
  group.add(lumps);
  // The roast: a long glazed loaf with its town, amber running down it
  const half = [13, 5.6, 7.2];
  const loaf = new THREE.SphereGeometry(1, 72, 48);
  const place = loaf.attributes.position;
  for (let i = 0; i < place.count; i += 1) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const lump = 1 + Math.sin(x * 9 + z * 4) * Math.sin(y * 7 + z * 8) * 0.045 + Math.sin(x * 17) * 0.012;
    place.setXYZ(i, x * half[0] * lump, Math.max(y, -0.45) * half[1] * lump, z * half[2] * lump);
  }
  loaf.computeVertexNormals();
  const meat = kit.food(bites, "crust", {colour: 0xb4520e, rough: 0.22, coat: 1, inside: 0xf0b868});
  add(group, loaf, meat, -1.5, 6.6, 0);
  // Under its skin it is layers and rooms, all the way in, so that a bite never looks into an empty shell
  for (const share of [0.9, 0.55]) add(group, loaf, pantry.filling, -1.5, 6.6, 0, {scale: [share, share, share]});
  const onTop = (x, z) => 6.6 + half[1] * Math.sqrt(Math.max(0, 1 - (x / half[0]) ** 2 - (z / half[2]) ** 2));
  for (let number = 0; number < 30; number += 1) {
    const x = -10 + (number % 10) * 2.1 + random() * 0.6;
    const z = -3 + Math.floor(number / 10) * 2.6 + random() * 0.6;
    const house = buildHouse(pantry, random, {width: 1.2 + random() * 0.5, depth: 1.2, height: 1 + random() * 1.7 + (number < 10 ? 1.2 : 0)});
    house.position.set(x - 1.5, onTop(x, z) - 0.35, z);
    group.add(house);
  }
  for (const side of [1, -1]) {
    for (let number = 0; number < 12; number += 1) {
      const x = -10 + number * 1.75;
      const z = side * half[2] * Math.sqrt(1 - (x / half[0]) ** 2) * 0.86;
      const long = 0.8 + random() * 2.4;
      add(group, new THREE.CapsuleGeometry(0.22 + random() * 0.16, long, 5, 10), pantry.sauce.amber, x - 1.5, onTop(x, z) - long / 2 - 0.1, z + side * 0.25);
    }
  }
  // The end of the roast falls away in slices under the knife
  const sliceList = [0, 1, 2].map((number) => {
    const piece = new THREE.Group();
    const size = 4.6 - number * 0.5;
    add(piece, new THREE.CylinderGeometry(size, size, 0.9, 40), pantry.cake);
    add(piece, new THREE.TorusGeometry(size, 0.45, 12, 56), meat, 0, 0, 0, {turnX: Math.PI / 2});
    group.add(piece);
    return {piece, at: kit.beatNear(68 + number * 6), number, size};
  });
  const knife = buildKnife(tableware.silver);
  knife.scale.setScalar(1.3);
  group.add(knife);
  const emberCount = 170;
  const embers = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 1.1, 0.2)}), emberCount);
  const emberList = Array.from({length: emberCount}, () => ({x: (random() - 0.5) * 34, z: (random() - 0.5) * 22, phase: random(), speed: 0.12 + random() * 0.2, size: 0.05 + random() * 0.13}));
  embers.frustumCulled = false;
  group.add(embers);
  bite([[66, -9, 9.8, 5.2, 4.2], [69.6, -3, 10.4, 6.4, 4.6], [72, 4.5, 9.6, 6.2, 4.2], [75.5, -12.5, 8, 2.5, 4.6], [77.3, 1, 12, 3, 4.6], [91, 6, 9, 5.8, 4]],
    pantry.crumb, {floor: 1.5, speed: 8, size: 0.7});

  return {from: 63.994, group, bites,
          sky: {top: 0x160818, mid: 0x581428, low: 0xff7a18, cloud: 0x8a3830, stars: 0.3},
          cloth: 0x6a3a3a, light: {key: 0xffd0a0, keyPower: 1.7, fill: 0x8040ff, sky: 0x603060, ground: 0xc04808, warm: 0xff6a10, accent: 0xff5000, accentAt: [0, 3, 14]},
          views: [view(0, [-1, 7, 0], [0.35, 0.34, 1], 46, {tall: 1.45, turn: 0.02, push: -0.35}),
                  view(4.5, [-3.5, 10, 5], [-0.15, 0.2, 1], 17, {fov: 42, tall: 1.35, turn: 0.006, push: 0}),
                  farView(9.5),
                  view(15, [6, 7, 2], [0.8, 0.45, 0.8], 34, {tall: 1.3, turn: 0.018}),
                  view(26.5, [6, 8, 4], [0.3, 0.2, 1], 18, {fov: 44, tall: 1.35})],
          update(t, now, beat) {
            open(t, beat);
            uniforms.time.value = t;
            uniforms.fire.value = 0.55 + now.bass * 1.1;
            for (const {piece, at, number, size} of sliceList) {
              // It stands as the end of the roast, then tips over and lies on the plate
              const fall = THREE.MathUtils.smoothstep(t - at, 0, 0.55);
              piece.position.set(11 + number * 1.1 + fall * (3 + number * 1.6), THREE.MathUtils.lerp(6.6, 1.0 + (2 - number) * 0.8, fall * fall), number * 1.4 * fall);
              piece.rotation.set(0, 0, THREE.MathUtils.lerp(Math.PI / 2, 0.08 - number * 0.04, fall));
              piece.visible = t > at - 9;
            }
            const next = sliceList.find((one) => one.at > t - 0.5) ?? sliceList[2];
            const saw = Math.sin(kit.beats(t) * Math.PI) * 2.2;
            const down = THREE.MathUtils.smoothstep(t - next.at + 0.9, 0, 0.9);
            knife.position.set(12.5 + next.number * 1.1, 15.5 - down * 8 + beat * 0.2, 9 + saw);
            knife.rotation.set(-0.12, 0, Math.PI / 2 * 0.95);
            emberList.forEach((one, number) => {
              const age = (one.phase + t * one.speed) % 1;
              spot.position.set(one.x + Math.sin(age * 9 + number) * 1.2, 1 + age * 22, one.z);
              spot.rotation.set(age * 20, number, age * 13);
              spot.scale.setScalar(one.size * (1 - age) * (0.6 + now.high * 2));
              spot.updateMatrix();
              embers.setMatrixAt(number, spot.matrix);
            });
            embers.instanceMatrix.needsUpdate = true;
          }};
}

// 5. A wood of herbs, with fog between the stems
export function buildWood(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  group.add(buildPlate(20, tableware, {rim: "gold", glaze: "cobalt"}));
  // A leaf: a cupped disc with a waved edge
  const leafShape = new THREE.SphereGeometry(1, 28, 10, 0, TURN, 0, Math.PI * 0.36);
  const spotList = leafShape.attributes.position;
  for (let i = 0; i < spotList.count; i += 1) {
    const [x, y, z] = [spotList.getX(i), spotList.getY(i), spotList.getZ(i)];
    const around = Math.atan2(z, x);
    const out = 1 + Math.sin(around * 9) * 0.13 * Math.hypot(x, z);
    spotList.setXYZ(i, x * out * 1.1, (y - 0.75) * 1.3, z * out * 0.8);
  }
  leafShape.computeVertexNormals();
  const swayList = [];
  const stemList = [[-13, -7, 11], [-8, -11, 14], [1, -13, 12], [9, -10, 15], [14, -4, 10], [-15, 2, 8], [15, 5, 7], [-5, -5, 9], [6, -3, 7.5], [-11, 9, 4.5], [12, 10, 4]];
  for (const [x, z, high] of stemList) {
    const stem = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V((random() - 0.5) * 1.5, high * 0.45, (random() - 0.5)), V((random() - 0.5) * 2.5, high, (random() - 0.5) * 2)]);
    add(stem, new THREE.TubeGeometry(curve, 24, high * 0.035, 10), pantry.leaf);
    for (let number = 0; number < 14; number += 1) {
      const share = 0.42 + number / 14 * 0.58;
      const root = curve.getPointAt(share);
      const turn = number * 2.4 + random();
      const size = high * (0.17 - share * 0.08) * (0.8 + random() * 0.5);
      add(stem, leafShape, pantry.leaf, root.x + Math.cos(turn) * size, root.y + 0.2, root.z + Math.sin(turn) * size,
        {turnY: -turn, turnZ: (random() - 0.3) * 0.7, turnX: (random() - 0.5) * 0.6, scale: [size * 1.3, size, size * 1.3]});
    }
    add(stem, leafShape, pantry.leaf, curve.points[2].x, high + 0.2, curve.points[2].z, {scale: [high * 0.12, high * 0.09, high * 0.12]});
    stem.position.set(x, 0.2, z);
    group.add(stem);
    swayList.push({stem, phase: random() * 7, share: (x + 16) / 32});
  }
  // Mushrooms with lit rooms under glazed caps
  const capList = [];
  for (const [x, z, size] of [[-6, 3, 2.6], [-2.5, 6.5, 1.6], [7, 2, 3.1], [3.5, 7, 1.3], [-10, -1, 1.9]]) {
    const one = new THREE.Group();
    add(one, new THREE.CylinderGeometry(size * 0.36, size * 0.5, size * 1.5, 20).translate(0, size * 0.75, 0), pantry.cream);
    add(one, new THREE.SphereGeometry(size, 40, 20, 0, TURN, 0, Math.PI * 0.55), pantry.toffee, 0, size * 1.25, 0, {scale: [1.1, 0.85, 1.1]});
    add(one, new THREE.SphereGeometry(size * 0.7, 32, 16, 0, TURN, 0, Math.PI * 0.55), pantry.filling, 0, size * 1.25, 0);
    for (let number = 0; number < 8; number += 1) {
      const turn = number * 2.4;
      const up = 0.3 + (number % 3) * 0.3;
      add(one, new THREE.SphereGeometry(size * 0.11, 12, 8), pantry.icing, Math.sin(up) * Math.cos(turn) * size * 1.1, size * 1.25 + Math.cos(up) * size * 0.85, Math.sin(up) * Math.sin(turn) * size * 1.1);
    }
    const window_ = add(one, new THREE.CircleGeometry(size * 0.17, 20), pantry.sauce.amber, 0, size * 0.75, size * 0.47);
    window_.castShadow = false;
    one.position.set(x, 0.2, z);
    group.add(one);
    capList.push(one);
  }
  group.add(buildCrumbs(pantry.crumb, Array.from({length: 90}, () => [(random() - 0.5) * 30, 0.25, (random() - 0.5) * 26, 0.15 + Math.pow(random(), 2) * 0.55]), random));
  const fog = buildSteam([[-12, 0, 4], [0, 0, 2], [11, 0, 6], [-4, 0, -8], [8, 0, -6], [3, 0, 12]], kit.soft, random, {height: 3.5, size: 7, colour: 0x80d8b0, opacity: 0.075, perSpot: 6});
  group.add(fog);
  const flyCount = 60;
  const flies = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 2.6, 0.7)}), flyCount);
  const flyList = Array.from({length: flyCount}, () => ({x: (random() - 0.5) * 32, y: 2 + random() * 12, z: (random() - 0.5) * 26, phase: random() * 9}));
  flies.frustumCulled = false;
  group.add(flies);
  const fork = buildFork(tableware.silver);
  group.add(fork);
  bite([[95.5, 7, 5.6, 4.8, 3.2], [98.4, -6, 5.2, 5, 3], [101, -2.5, 3.2, 8, 2.3], [104.5, 9, 9, -8, 5], [107, -8, 10, -9, 5]], pantry.leaf);
  const spot = new THREE.Object3D();

  return {from: 92.183, group, bites,
          sky: {top: 0x02120c, mid: 0x0c4a30, low: 0xa8d860, cloud: 0x40805a, stars: 0.8},
          cloth: 0x2c5a40, light: {key: 0xd8ffc0, keyPower: 2.0, fill: 0x2060ff, sky: 0x50a070, ground: 0x102808, warm: 0xc8ff60, accent: 0xffd040, accentAt: [-16, 11, 18]},
          views: [view(0, [0, 5, 0], [0.2, 0.3, 1], 42, {tall: 1.35, turn: 0.02, push: -0.35}),
                  view(5.5, [-1.5, 3.8, 5], [-0.22, 0.1, 1], 16, {fov: 46, tall: 1.35, turn: -0.02, push: 0}),
                  view(11, [3, 5, 1], [0.75, 0.55, 0.7], 32, {tall: 1.35, turn: 0.02})],
          update(t, now, beat) {
            open(t, beat);
            for (const {stem, phase, share} of swayList) {
              stem.rotation.z = Math.sin(t * 1.1 + phase) * 0.035 + kit.song.bandAt(t, share) * 0.05;
              stem.scale.y = 0.92 + kit.song.bandAt(t, share) * 0.16;
            }
            capList.forEach((one, number) => one.scale.set(1 + beat * 0.05, 1 - beat * 0.04 + kit.song.bandAt(t, number / 4) * 0.12, 1 + beat * 0.05));
            fog.userData.rise(t, 1);
            flyList.forEach((one, number) => {
              spot.position.set(one.x + Math.sin(t * 0.7 + one.phase) * 1.5, one.y + Math.sin(t * 1.3 + one.phase * 2), one.z + Math.cos(t * 0.5 + one.phase) * 1.5);
              spot.scale.setScalar(0.045 + now.high * 0.07 * (1 + Math.sin(one.phase * 5 + t * 8)));
              spot.updateMatrix();
              flies.setMatrixAt(number, spot.matrix);
            });
            flies.instanceMatrix.needsUpdate = true;
            const next = bites.list.find((one) => one.t > t - 0.7);
            const toward = next ? THREE.MathUtils.smoothstep(t - next.t + 1, 0, 0.8) * (1 - THREE.MathUtils.smoothstep(t - next.t - 0.2, 0, 0.5)) : 0;
            fork.position.set(14, 6, 16).lerp(V((next?.x ?? 0) + 5, (next?.y ?? 5) + 3, (next?.z ?? 0) + 9), toward);
            fork.rotation.set(-0.35, 0.5, 0, "YXZ");
          }};
}

// A round tiered cake as a tower of the town, standing on 0
export function buildTower(pantry, random, {radius = 3, tiers = 3, high = 3} = {}) {
  const group = new THREE.Group();
  const wallList = [pantry.glaze, pantry.plum, pantry.toffee];
  let y = 0;
  for (let tier = 0; tier < tiers; tier += 1) {
    const wide = radius * (1 - tier * 0.24);
    const tall = high * (1 - tier * 0.12);
    add(group, new THREE.CylinderGeometry(wide, wide * 1.02, tall, 40), wallList[(tier + Math.floor(random() * 3)) % 3], 0, y + tall / 2, 0);
    add(group, new THREE.TorusGeometry(wide, 0.24, 10, 48), tier % 2 ? pantry.icing : pantry.rose, 0, y + tall, 0, {turnX: Math.PI / 2});
    add(group, new THREE.CylinderGeometry(wide * 0.98, wide * 0.98, 0.2, 40), pantry.icing, 0, y + tall + 0.02, 0);
    for (let number = 0; number < 12; number += 1) {
      const turn = number / 12 * TURN + tier;
      const long = 0.3 + random() * 1.2;
      add(group, new THREE.CapsuleGeometry(0.17, long, 4, 8), tier % 2 ? pantry.icing : pantry.rose, Math.cos(turn) * wide * 1.02, y + tall - long / 2, Math.sin(turn) * wide * 1.02);
      if (number % 3 === 0) add(group, new THREE.SphereGeometry(0.34, 14, 10), pantry.cherry, Math.cos(turn) * wide * 0.82, y + tall + 0.4, Math.sin(turn) * wide * 0.82);
    }
    y += tall;
  }
  add(group, new THREE.SphereGeometry(radius * 0.2, 20, 14), pantry.candy, 0, y + radius * 0.3, 0);
  group.userData.top = y;
  return group;
}

// 6. "Eat the town": the laid table of towers, forks that fence
export function buildTown(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  group.add(buildPlate(23, tableware, {rim: "gold", glaze: "cobalt"}));
  const towerList = [[0, -7, 4.2, 4, 3.6], [-10, -5, 3.2, 3, 3.3], [10, -6, 3.4, 3, 3.8], [-15, 4, 2.6, 2, 3], [15, 3, 2.8, 2, 3.4], [-6, 3, 2.3, 2, 2.6], [6.5, 4, 2.2, 3, 2], [0, 9, 1.8, 2, 2], [-11, 12, 1.6, 1, 2.4], [11, 12, 1.7, 1, 2.8]]
    .map(([x, z, radius, tiers, high], number) => {
      const tower = buildTower(pantry, random, {radius, tiers, high});
      tower.position.set(x, 0.25, z);
      group.add(tower);
      return {tower, share: [0.45, 0.1, 0.85, 0.02, 0.95, 0.25, 0.7, 0.55, 0.18, 0.78][number]};
    });
  for (const [from, to] of [[[-20, 6], [-4, 15]], [[20, 8], [5, 15]], [[-3, 0], [3, 13]]]) group.add(buildSauce(pantry.sauce.pink, [from, [(from[0] + to[0]) / 2 + 2, (from[1] + to[1]) / 2], to], {width: 0.8, lift: 0.4}));
  const forkList = [-1, 1].map((side) => {
    const fork = buildFork(tableware.silver);
    fork.scale.setScalar(1.15);
    group.add(fork);
    return {fork, side};
  });
  const spoon = buildSpoon(tableware.gold);
  group.add(spoon);
  bite([[110.5, 1.6, 8, -3.4, 3.2],[113, -10, 9.5, -2.5, 3], [115.5, 10, 11, -3.5, 3.2], [117.5, -5, 5.4, 4.5, 2.6], [119.5, 3, 13, -5, 3.6], [121, 6.5, 6, 5.5, 2.4],
        [122.5, -15, 6, 5.5, 2.8], [124, 15, 7, 4.5, 3], [125.5, 0, 9, -3, 4], [127, -10, 6, -1.5, 3.4], [128.5, 10, 6.5, -2.5, 3.6]], pantry.crumb, {speed: 10, size: 0.7});

  return {from: 109.111, group, bites,
          sky: {top: 0x140a40, mid: 0x6030a0, low: 0xffb040, cloud: 0xb060b0, stars: 0.5},
          cloth: 0x7a6aa8, light: {key: 0xffd890, keyPower: 2.3, fill: 0x5060ff, sky: 0x7060c0, ground: 0x302010, warm: 0xffa030, accent: 0xff2a90, accentAt: [0, 6, 12]},
          // Between the towers at the height of a fork's tip, then high over them, then far off
          views: [view(0, [0, 6.5, -7], [0.14, -0.14, 1], 13, {fov: 58, tall: 1.15, turn: 0.004, push: -0.3}),
                  view(2.8, [0, 6, 0], [0.3, 0.42, 1], 52, {tall: 1.45, turn: 0.035, push: -0.6}),
                  farView(16.8, [0, 5, 0])],
          update(t, now, beat) {
            open(t, beat);
            for (const {tower, share} of towerList) {
              const level = kit.song.bandAt(t, share);
              tower.scale.set(1 + beat * 0.03, 0.9 + level * 0.22, 1 + beat * 0.03);
            }
            // The two forks meet tine to tine above the town on every second beat and spring apart
            const clash = Math.pow(Math.abs(Math.cos(kit.beats(t) * Math.PI / 2)), 6);
            for (const {fork, side} of forkList) {
              fork.position.set(side * (26 - clash * 8.5), 19 - clash * 2 + Math.sin(t * 2 + side) * 0.5, 2 + side * 0.4);
              fork.rotation.set(-0.25 + clash * 0.15, side * (Math.PI / 2 - 0.12), 0, "YXZ");
            }
            const spin = kit.beats(t) * Math.PI / 4;
            spoon.position.set(Math.cos(spin) * 18, 22 + Math.sin(spin * 2) * 2, Math.sin(spin) * 10 - 4);
            spoon.rotation.set(0.3, -spin, spin * 2);
          }};
}

// 7. A breath: one quiet plate where a tiny tram still runs
export function buildBreath(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  group.add(buildPlate(14, tableware, {rim: "gold"}));
  for (const radius of [8.4, 9.2]) add(group, new THREE.TorusGeometry(radius, 0.09, 8, 160), tableware.silver, 0, 0.42, 0, {turnX: Math.PI / 2});
  for (let number = 0; number < 80; number += 1) {
    const turn = number / 80 * TURN;
    add(group, new THREE.BoxGeometry(1.4, 0.12, 0.28), pantry.glaze, Math.cos(turn) * 8.8, 0.33, Math.sin(turn) * 8.8, {turnY: -turn});
  }
  // The pudding in the middle: a dome of custard with its caramel running
  add(group, new THREE.SphereGeometry(4.6, 56, 28, 0, TURN, 0, Math.PI * 0.5), pantry.cheese, 0, 0.3, 0, {scale: [1, 1.15, 1]});
  add(group, new THREE.SphereGeometry(4.66, 56, 16, 0, TURN, 0, Math.PI * 0.2), pantry.sauce.amber, 0, 0.3, 0, {scale: [1, 1.16, 1]});
  add(group, new THREE.SphereGeometry(4.6 * 0.84, 40, 20, 0, TURN, 0, Math.PI * 0.5), pantry.filling, 0, 0.3, 0, {scale: [1, 1.15, 1]});
  for (let number = 0; number < 16; number += 1) {
    const turn = number / 16 * TURN;
    const long = 0.4 + random() * 2;
    const lean = 0.62;
    const top = 0.3 + 4.6 * 1.16 * Math.cos(lean);
    add(group, new THREE.CapsuleGeometry(0.22, long, 4, 10), pantry.sauce.amber, Math.cos(turn) * (4.6 * Math.sin(lean) + long * 0.28), top - long * 0.42, Math.sin(turn) * (4.6 * Math.sin(lean) + long * 0.28),
      {turnZ: Math.cos(turn) * 0.6, turnX: -Math.sin(turn) * 0.6});
  }
  add(group, new THREE.SphereGeometry(0.8, 24, 16), pantry.cherry, 0, 6.3, 0);
  for (let number = 0; number < 7; number += 1) {
    const turn = number / 7 * TURN + 0.3;
    const house = buildHouse(pantry, random, {width: 1.1, depth: 1.1, height: 1 + random() * 1.3});
    house.position.set(Math.cos(turn) * 6.4, 0.3, Math.sin(turn) * 6.4);
    house.rotation.y = -turn;
    group.add(house);
    const lamp = buildLamp(pantry, 1.7);
    lamp.position.set(Math.cos(turn + 0.45) * 10.6, 0.5, Math.sin(turn + 0.45) * 10.6);
    group.add(lamp);
  }
  const steam = buildSteam([[0, 6.5, 0]], kit.soft, random, {height: 8, size: 2.2, opacity: 0.16});
  group.add(steam);
  bite([[131.5, 2.2, 4.4, 3.8, 3.4], [134.5, -2.8, 3.4, 3.4, 3.4]], pantry.cheese, {speed: 7, size: 0.7});

  return {from: 129.904, group, bites,
          sky: {top: 0x040a30, mid: 0x102a70, low: 0x5a70c8, cloud: 0x3a50a0, stars: 1.5},
          cloth: 0x45608c, light: {key: 0xa8c8ff, keyPower: 1.3, fill: 0xff9040, sky: 0x3050a0, ground: 0x281808, warm: 0xffb060, accent: 0xffc060, accentAt: [6, 5, 6]},
          views: [view(0, [0, 3.4, 2], [0.3, 0.2, 1], 14.5, {fov: 46, tall: 1.4, turn: 0.02, push: 0}),
                  view(3.6, [0, 2.5, 0], [-0.25, 0.6, 1], 33, {tall: 1.3, turn: -0.02, push: -0.4})],
          update(t, now, beat) {
            open(t, beat);
            steam.userData.rise(t, 1);
          }};
}

// 8. Sweets under a sky of sugar
export function buildSweets(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  group.add(buildPlate(18, tableware, {rim: "gold", deep: 0.2}));
  // Peaks of meringue far round the plate: snow hills that were piped
  const peak = (radius, high) => {
    const geometry = new THREE.LatheGeometry(Array.from({length: 24}, (_, i) => new THREE.Vector2(radius * Math.pow(1 - i / 23, 1.3) + 0.01, high * i / 23)), 56);
    const place = geometry.attributes.position;
    for (let i = 0; i < place.count; i += 1) {
      const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
      const share = y / high;
      const ridge = 1 + Math.sin(Math.atan2(z, x) * 9 + share * 7) * 0.16;
      place.setXYZ(i, x * ridge + share * share * radius * 0.35, y, z * ridge);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  for (const [x, z, radius, high, kind] of [[-30, -22, 9, 22, 0], [-16, -36, 11, 28, 1], [8, -40, 10, 24, 0], [28, -28, 12, 30, 1], [38, -4, 8, 17, 0], [-38, 2, 8, 18, 1], [-13, -9, 3, 8, 0], [13, -10, 2.6, 7, 1]]) {
    add(group, peak(radius, high), kind ? pantry.rose : pantry.cream, x, -0.5, z, {turnY: random() * 6});
  }
  const jellyList = [[-7, 1, 3.2, 0xff2a78], [6, -3, 3.8, 0x30e0a0], [1, 6, 2.2, 0xffa020], [10.5, 5, 2, 0x8040ff], [-11, 7, 1.8, 0x20a0ff]].map(([x, z, size, colour]) => {
    const jelly = kit.food(bites, "plain", {colour, rough: 0.05, coat: 1, inside: colour, emissive: new THREE.Color(colour).multiplyScalar(0.45), transparent: true, opacity: 0.82});
    const outline = [[0, 0], [1, 0], [0.98, 0.3], [0.86, 0.75], [0.6, 1.05], [0.3, 1.18], [0, 1.2]].map(([a, b]) => new THREE.Vector2(a * size, b * size));
    const geometry = new THREE.LatheGeometry(outline, 64);
    const place = geometry.attributes.position;
    for (let i = 0; i < place.count; i += 1) {
      const flute = 1 + Math.sin(Math.atan2(place.getZ(i), place.getX(i)) * 12) * 0.07;
      place.setXYZ(i, place.getX(i) * flute, place.getY(i), place.getZ(i) * flute);
    }
    geometry.computeVertexNormals();
    const mesh = add(group, geometry, jelly, x, 0.3, z);
    add(group, new THREE.SphereGeometry(size * 0.2, 16, 12), pantry.cherry, x, 0.3 + size * 1.3, z);
    return {mesh, share: (x + 12) / 24};
  });
  // Lollipops: a disc of two sugars wound round each other
  const lollyList = [[-12, -3, 7.5, 3], [12, -1, 9, 3.4], [-4, -10, 11, 3.8], [15, 9, 5, 2.2], [-22, 4, 4.5, 2]].map(([x, z, high, size]) => {
    const one = new THREE.Group();
    add(one, new THREE.CylinderGeometry(0.2, 0.2, high, 10).translate(0, high / 2, 0), pantry.icing);
    const disc = new THREE.Group();
    for (const [material, phase] of [[pantry.sauce.pink, 0], [pantry.icing, Math.PI * 2 / 3], [pantry.candy, Math.PI * 4 / 3]]) {
      const curve = new THREE.CatmullRomCurve3(Array.from({length: 60}, (_, i) => {
        const turn = i / 59 * TURN * 2 + phase;
        return V(Math.cos(turn) * size * i / 59, Math.sin(turn) * size * i / 59, 0);
      }));
      add(disc, new THREE.TubeGeometry(curve, 160, size * 0.085, 10), material);
    }
    disc.position.y = high + size * 0.6;
    one.add(disc);
    one.position.set(x, 0.3, z);
    group.add(one);
    return {disc, share: (x + 16) / 32};
  });
  for (let number = 0; number < 46; number += 1) {
    const turn = random() * TURN;
    const out = 4 + random() * 12;
    add(group, new THREE.SphereGeometry(0.3 + random() * 0.55, 18, 12), [pantry.candy, pantry.cherry, pantry.mint, pantry.rose][number % 4], Math.cos(turn) * out, 0.75, Math.sin(turn) * out * 0.8);
  }
  bite([[138.5, -7, 3.8, 3.5, 2.2], [141, 6, 4.4, 0.5, 2.6], [143.5, -12, 11, -3, 2.8], [146, 12, 13, -1, 3], [148.5, 1, 2.6, 8, 1.8], [151, -4, 14, -10, 3.2], [153, 6, 3, -1, 3]], pantry.candy, {speed: 8});

  return {from: 136.951, group, bites,
          sky: {top: 0x7a2a08, mid: 0xe87818, low: 0xffc050, cloud: 0xffa0b0, stars: 0},
          cloth: 0xd08898, light: {key: 0xfff0d0, keyPower: 1.9, fill: 0xff4090, sky: 0xffb060, ground: 0x702048, warm: 0xffa040, accent: 0x40ffd0, accentAt: [-6, 6, 10]},
          views: [view(0, [0, 6, 0], [0.25, 0.3, 1], 46, {tall: 1.4, turn: 0.03, push: -0.4}),
                  view(5.5, [-2, 5, 1], [-0.55, 0.12, 1], 19, {fov: 48, tall: 1.3, turn: -0.03, push: 0}),
                  farView(11)],
          update(t, now, beat) {
            open(t, beat);
            for (const {mesh, share} of jellyList) {
              const shake = beat * Math.sin(t * 28 + share * 9) * 0.09;
              mesh.scale.set(1 + shake, 0.88 + kit.song.bandAt(t, share) * 0.3, 1 - shake);
            }
            for (const {disc, share} of lollyList) disc.rotation.z = kit.beats(t) * 0.35 + kit.song.bandAt(t, share) * 1.2;
          }};
}

// 9. "Still hungry": one crumb on an empty white plate, and a fork that taps beside it. Each time the words come, a bite of the plate
export function buildHunger(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  group.add(buildPlate(14, tableware, {rim: "silver"}));
  group.add(buildCrumbs(pantry.crumb, [[0, 0.22, 1, 1.15], [1.9, 0.22, 1.7, 0.18], [-1.4, 0.22, 2.3, 0.11]], random));
  const fork = buildFork(tableware.silver);
  group.add(fork);
  bite([[156.2, -11.5, 0.8, 5, 4.2], [157.6, 11, 0.8, 6, 4.6], [159, 1, 0.8, -13, 5.6]], tableware.porcelain, {each: 26, speed: 5, size: 0.7, floor: 0.35});

  return {from: 154.204, group, bites,
          sky: {top: 0x000004, mid: 0x03061c, low: 0x0c1440, cloud: 0x101840, stars: 0.5},
          cloth: 0x141c3c, light: {key: 0xfff0d8, keyPower: 1.6, fill: 0x2040a0, sky: 0x182050, ground: 0x080408, warm: 0x503020, accent: 0x4060ff, accentAt: [8, 6, 8]},
          views: [view(0, [0, 1.5, 1.5], [0.15, 0.55, 1], 17, {fov: 40, tall: 1.35, turn: 0.012, push: -0.35, back: 4}),
                  view(1.9, [0, 0.5, 0], [0, 1, 0.45], 44, {tall: 1.45, turn: 0.02, push: -0.8, back: 5})],
          update(t, now, beat) {
            open(t, beat);
            const tap = Math.pow(Math.abs(Math.sin(kit.beats(t) * Math.PI)), 0.35);
            fork.position.set(9.6, 0.9 + tap * 2.4, 9);
            fork.rotation.set(-0.06 - tap * 0.2, 0.75, 0, "YXZ");
          }};
}

// 10. The fire bell and the last course: everything at once, and fast
export function buildBell(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, bite, open} = buildStart(kit);
  group.add(buildPlate(24, tableware, {rim: "gold", glaze: "cobalt"}));
  // The bell hangs from a curved arm of silver, like a shepherd's crook
  const arm = new THREE.CatmullRomCurve3([V(-15, 0, -8), V(-16, 14, -8), V(-13, 24, -6), V(-6, 27, -3), V(-1, 25.5, -2), V(0, 23.5, -2)]);
  add(group, new THREE.TubeGeometry(arm, 80, 0.55, 14), tableware.silver);
  add(group, new THREE.ConeGeometry(2.4, 1.6, 32), tableware.silver, -15, 0.9, -8);
  const bell = new THREE.Group();
  const outline = [[0, 0], [1.4, -0.1], [2.8, -1], [3.3, -2.8], [3.6, -5.6], [4.4, -7.4], [5.8, -8.6], [5.5, -9], [4.2, -8.2], [3.2, -6], [2.8, -3], [1.6, -1.2], [0, -0.9]].map(([x, y]) => new THREE.Vector2(x, y));
  add(bell, new THREE.LatheGeometry(outline.reverse(), 64), tableware.gold);
  add(bell, new THREE.SphereGeometry(1.25, 24, 16), pantry.cherry, 0, -9, 0);
  for (const [y, radius] of [[-7.4, 4.45], [-2.8, 3.34]]) add(bell, new THREE.TorusGeometry(radius, 0.22, 10, 72), pantry.icing, 0, y, 0, {turnX: Math.PI / 2});
  bell.position.set(0, 23.5, -2);
  group.add(bell);
  // Rings of sound that leave the bell on each stroke
  const ringList = [0, 1, 2, 3].map(() => add(group, new THREE.TorusGeometry(1, 0.012, 6, 120), buildGlow(0xffd060, {opacity: 0.8}), 0, 16, -2, {shadow: false}));
  const great = buildTower(pantry, random, {radius: 6, tiers: 3, high: 3.6});
  great.position.set(0, 0.25, -3);
  group.add(great);
  const towerList = [[-12, 4, 2.6, 3, 2.6], [12, 3, 3, 3, 2.8], [-7, 10, 1.9, 2, 2.2], [8, 11, 1.8, 2, 2.4], [17, -7, 2.4, 3, 2.6], [-19, 2, 2, 2, 3]].map(([x, z, radius, tiers, high]) => {
    const tower = buildTower(pantry, random, {radius, tiers, high});
    tower.position.set(x, 0.25, z);
    group.add(tower);
    return tower;
  });
  const slice = buildSlice(pantry, random, {radius: 9, angle: 1.2, high: 4.6});
  slice.position.set(0, 0.25, 11);
  group.add(slice);
  const toolList = [buildFork(tableware.silver), buildSpoon(tableware.silver), buildKnife(tableware.silver), buildFork(tableware.gold), buildSpoon(tableware.gold)];
  group.add(...toolList);
  const times = Array.from({length: 18}, (_, number) => 160.2 + number * 0.86);
  const places = [[0, 14, -3], [-12, 8, 4], [12, 9, 3], [0, 6, 15], [-6, 9, -3], [6, 6, -1], [8, 5.5, 11], [-7, 5, 10], [-19, 7, 2], [17, 8, -7],
                  [2, 12, 1], [-12, 4, 6], [3, 5, 14], [12, 5, 5], [-3, 13, -5], [-4, 4, 13], [6, 10, -6], [0, 9, 2]];
  bite(places.map(([x, y, z], number) => [times[number], x, y, z, 2.6 + random() * 2]), pantry.crumb, {speed: 11, size: 0.75, each: 40});

  return {from: 159.486, group, bites,
          sky: {top: 0x20041c, mid: 0x901040, low: 0xff8a10, cloud: 0xd04838, stars: 0.4},
          cloth: 0x8a3c50, light: {key: 0xffe0a0, keyPower: 2.5, fill: 0x6030ff, sky: 0xa04060, ground: 0x602000, warm: 0xff7a10, accent: 0xff2040, accentAt: [0, 4, 18]},
          views: [view(0, [0, 12, -2], [0.3, -0.15, 1], 30, {fov: 55, tall: 1.35, turn: 0.04, push: 0}),
                  view(5, [0, 17, -2], [-0.7, -0.05, 0.75], 30, {fov: 50, tall: 1.35, turn: -0.05}),
                  view(9, [0, 7, 3], [0.55, 0.65, 0.8], 46, {tall: 1.4, turn: 0.07}),
                  view(13, [0, 11, 0], [-0.25, 0.25, 1], 56, {tall: 1.35, turn: -0.07, push: -0.5}),
                  view(14.7, [2.3, 2.6, 12], [0.82, 0.12, 0.57], 10, {fov: 44, tall: 1.3, turn: 0, push: 0, slide: [0.4, 0, -0.55]})],
          update(t, now, beat) {
            open(t, beat);
            const swing = Math.sin(kit.beats(t) * Math.PI) * 0.38;
            bell.rotation.z = swing;
            ringList.forEach((ring, number) => {
              const age = (kit.beats(t) + number) % 4 / 4;
              ring.scale.setScalar(5 + age * 26);
              ring.material.opacity = (1 - age) * 0.5;
              ring.rotation.x = Math.PI / 2 - 0.2;
            });
            great.scale.y = 0.94 + now.bass * 0.12;
            towerList.forEach((tower, number) => { tower.scale.y = 0.85 + kit.song.bandAt(t, number / 5) * 0.3; });
            toolList.forEach((tool, number) => {
              const spin = kit.beats(t) * 0.7 + number * TURN / 5;
              tool.position.set(Math.cos(spin) * 24, 10 + number * 1.6 + beat * 1.5, Math.sin(spin) * 15 - 3);
              tool.rotation.set(0.5 + Math.sin(spin * 2) * 0.4, -spin + Math.PI, number);
            });
          }};
}

// 11. Morning: the cloth is empty but for crumbs and a sleeping spoon
export function buildMorning(kit) {
  const {random} = kit;
  const {bites, pantry, tableware, group, open} = buildStart(kit);
  group.add(buildCrumbs(pantry.crumb, Array.from({length: 150}, () => {
    const turn = random() * TURN;
    const out = Math.pow(random(), 0.7) * 22;
    return [Math.cos(turn) * out, -0.05, Math.sin(turn) * out * 0.7, 0.08 + Math.pow(random(), 3) * 0.7];
  }), random));
  for (const [x, z, size] of [[-12, -6, 0.6], [13, -2, 0.45]]) {
    const house = buildHouse(pantry, random, {width: 2 * size, depth: 2 * size, height: 4 * size, roof: 1});
    house.position.set(x, 0.1, z);
    house.rotation.z = 1.4;
    group.add(house);
  }
  // The only piece that carries the maker's letters, of a dull silver that throws no glare
  const spoon = buildSpoon(tableware.pewter, true);
  spoon.scale.setScalar(1.55);
  group.add(spoon);
  const stain = buildSauce(pantry.sauce.pink, [[-9, 6], [-6, 8.5], [-2, 8], [0, 9.5]], {width: 0.6, high: 0.15, lift: 0});
  group.add(stain);

  return {from: 176.75, group, bites,
          sky: {top: 0x102470, mid: 0x4860b0, low: 0xd8684c, cloud: 0x9068a0, stars: 0.4},
          cloth: 0x8a86b4, light: {key: 0xffb870, keyPower: 0.9, fill: 0x6080e0, sky: 0x8098e0, ground: 0x604030, warm: 0x201408, accent: 0x402830, accentAt: [-14, 12, -6]},
          // First close over the handle of the sleeping spoon, where its maker's letters are cut; then the sun comes up
          views: [view(0, [2.1, 1.5, 5], [0.41, 1.1, -0.91], 13, {fov: 30, tall: 1.3, turn: 0, push: -0.2}),
                  view(1.7, [-0.5, 4.5, -8], [0.03, 0.14, 1], 34, {fov: 44, tall: 1.3, turn: 0.004, push: 0.9, back: 3})],
          update(t, now, beat) {
            open(t, beat);
            // It lies and breathes
            spoon.position.set(5, 1.1 + Math.sin(t * 1.6) * 0.06, 6.5);
            spoon.rotation.set(Math.sin(t * 1.6) * 0.012, 1.15, 0, "YXZ");
          }};
}

export const COURSES = [buildStarter, buildNeon, buildSoup, buildRoast, buildWood, buildTown, buildBreath, buildSweets, buildHunger, buildBell, buildMorning];
