// The places of "Devour", each made in the beast's own measure: a scrap yard, a motorway, villages by a railway, a power station, a harbour.
// Each is drawn at the size the world has at the moment; what lies on the ground goes back under his feet as far as he has walked.
import * as THREE from "three";
import {buildVillage} from "./maw-city.js";
import {buildSign, buildTraffic} from "./maw-land.js";
import {addRod, box, buildGear, buildPile} from "./maw-parts.js";
import {buildCarriage, buildShip} from "./maw-props.js";

const q = Math.PI / 2;
const lit = (hex, power) => new THREE.MeshBasicMaterial({color: new THREE.Color(hex).multiplyScalar(power)});
const wrap = (value, long) => ((((value + long / 2) % long) + long) % long) - long / 2;

// whether something at (x, z) of the world stands between the lens and him, or right before the lens
export function isBefore(x, z, lens, scale, room = 14) {
  const far = Math.hypot(lens.x, lens.z) || 1;
  const along = (x * lens.x + z * lens.z) * scale / far;
  const aside = Math.abs(x * lens.z - z * lens.x) * scale / far;
  return along > 9 && along < far + 14 && aside < room + along * 0.12;
}

// a soft round glow that always faces the viewer
export function buildGlow(hex, size, power = 1) {
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {colour: {value: new THREE.Color(hex)}, power: {value: power}},
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; vec4 mid = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float size = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * (mid + vec4(position.xy * size, 0.0, 0.0)); }`,
    fragmentShader: `uniform vec3 colour; uniform float power; varying vec2 vUv;
      void main() { float r = length(vUv * 2.0 - 1.0); gl_FragColor = vec4(colour * pow(max(0.0, 1.0 - r), 2.2) * power, 1.0); }`});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.scale.setScalar(size);
  mesh.frustumCulled = false;
  return mesh;
}

// clouds of soft smoke or steam: each puff {x, y, z, size}; `rise` lifts and grows them as time goes
export function buildSteam(spots, random, {colour = 0x8a93a8, rise = 14, speed = 0.18, opacity = 0.35} = {}) {
  const EACH = 16;
  const count = spots.length * EACH;
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {colour: {value: new THREE.Color(colour)}, opacity: {value: opacity}},
    vertexShader: `attribute float aFade; varying vec2 vUv; varying float vFade;
      void main() { vUv = uv; vFade = aFade; vec4 mid = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float size = length((modelMatrix * instanceMatrix)[0].xyz); vFade *= smoothstep(8.0, 30.0, -mid.z); gl_Position = projectionMatrix * (mid + vec4(position.xy * size, 0.0, 0.0)); }`,
    fragmentShader: `uniform vec3 colour; uniform float opacity; varying vec2 vUv; varying float vFade;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vUv * 2.0 - 1.0; float soft = smoothstep(1.0, 0.1, length(p) + (n(p * 3.0 + vFade * 9.0) - 0.5) * 0.7);
        gl_FragColor = vec4(colour * (0.7 + n(p * 2.0 + 3.0) * 0.6), soft * opacity * vFade); }`});
  const geometry = new THREE.PlaneGeometry(2, 2);
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute("aFade", fade);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const seeds = Array.from({length: count}, () => [random() - 0.5, random() - 0.5, random()]);
  const place = new THREE.Object3D();
  mesh.show = (t) => {
    for (let i = 0; i < count; i += 1) {
      const spot = spots[Math.floor(i / EACH)];
      const [a, b, c] = seeds[i];
      const age = (t * speed + (i % EACH) / EACH + c * 0.04) % 1;
      place.position.set(spot.x + a * spot.size * (1 + age) + age * spot.size * 0.9, spot.y + age * rise + b * spot.size * 0.4, spot.z + b * spot.size);
      place.scale.setScalar(spot.size * (0.55 + age * 1.2));
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
      fade.array[i] = Math.sin(Math.PI * Math.min(1, age * 1.05)) ** 0.8;
    }
    mesh.instanceMatrix.needsUpdate = true;
    fade.needsUpdate = true;
  };
  return mesh;
}

// ---- the yard ----
export function buildYard(material, random) {
  const group = new THREE.Group();
  const tones = ["iron", "rust", "rust", "red", "blue", "steel", "dark", "yellow", "green", "cream"];
  const heaps = Array.from({length: 4}, () => {
    const pile = buildPile();
    for (let i = 0; i < 90; i += 1) {
      const out = random() ** 0.7 * 9, turn = random() * 6.28;
      const x = Math.cos(turn) * out, z = Math.sin(turn) * out;
      const y = Math.max(0, (9 - out) * 0.9 * random()) + 0.3;
      const rot = [random() * 6, random() * 6, random() * 6];
      const tone = tones[Math.floor(random() * tones.length)];
      const kind = Math.floor(random() * 7);
      if (kind === 0) pile.add(new THREE.TorusGeometry(1.6, 0.7, 8, 18), "rubber", {at: [x, y, z], turn: rot});
      else if (kind === 1) pile.add(buildGear(0.8 + random() * 1.4, 0.4, 12), tone, {at: [x, y, z], turn: rot});
      else if (kind === 2) addRod(pile, [x, y, z], [x + random() * 6 - 3, y + random() * 4 - 1, z + random() * 6 - 3], 0.22 + random() * 0.25, tone);
      else if (kind === 3) pile.add(box(2 + random() * 4, 0.18, 1.5 + random() * 3, 0.06), tone, {at: [x, y, z], turn: rot});
      else if (kind === 4) pile.add(new THREE.CylinderGeometry(0.9, 0.9, 2.4, 12), tone, {at: [x, y, z], turn: rot});
      else if (kind === 5) pile.add(box(1 + random() * 2.5, 1 + random() * 1.8, 1 + random() * 3, 0.4), tone, {at: [x, y, z], turn: rot});
      else pile.add(new THREE.TorusGeometry(1.2, 0.12, 6, 20, 4.4), tone, {at: [x, y, z], turn: rot});
    }
    return pile.finish(material);
  });
  const LONG = 300;
  const moving = [];
  for (let i = 0; i < 46; i += 1) {
    const heap = heaps[i % 4].clone();
    const side = i % 2 ? 1 : -1;
    const x = side * (19 + random() ** 1.4 * 70);
    const z = (i / 46) * LONG - LONG / 2 + random() * 6;
    heap.position.set(x, -0.3, z);
    heap.rotation.y = random() * 6.28;
    heap.scale.setScalar(0.65 + random() * 0.75);
    group.add(heap);
    moving.push({object: heap, x, z});
  }
  // a fence of corrugated sheets
  const fence = buildPile();
  for (let k = 0; k < 56; k += 1) fence.add(box(5.8, 13 + random() * 3, 0.3, 0.1), k % 7 === 3 ? "rust" : k % 3 ? "iron" : "green", {at: [k * 6 - 168, 6.5, 0], turn: [0, 0, (random() - 0.5) * 0.04], shade: 0.7 + random() * 0.3});
  const fenceMesh = fence.finish(material);
  const sides = [[-96, 0, q], [96, 0, q], [0, -150, 0], [0, 160, 0]].map(([x, z, turn]) => {
    const side = fenceMesh.clone();
    side.position.set(x, 0, z);
    side.rotation.y = turn;
    group.add(side);
    return {object: side, x, z};
  });
  // lamps: a post with one arm and a green hood
  const lamps = [[-17, 14], [17, -12], [-19, -38], [19, 40]].map(([x, z]) => {
    const post = buildPile();
    addRod(post, [0, 0, 0], [0, 19, 0], 0.35, "iron");
    addRod(post, [0, 19, 0], [-Math.sign(x) * 3, 20, 0], 0.25, "iron");
    post.add(new THREE.ConeGeometry(1.5, 1.3, 16, 1, true), "green", {at: [-Math.sign(x) * 3.4, 19.8, 0]});
    const lamp = new THREE.Group();
    lamp.add(post.finish(material));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), lit(0xb8ffb0, 4));
    bulb.position.set(-Math.sign(x) * 3.4, 19.2, 0);
    const glow = buildGlow(0x3cff6a, 3.4, 0.35);
    glow.position.copy(bulb.position);
    lamp.add(bulb, glow);
    lamp.position.set(x, 0, z);
    group.add(lamp);
    moving.push({object: lamp, x, z});
    return {glow};
  });
  const show = (t, {scroll, beat}) => {
    for (const {object, z} of moving) object.position.z = wrap(z - scroll, LONG);
    lamps.forEach(({glow}, i) => { glow.material.uniforms.power.value = 0.18 + beat * 0.45 * ((i + Math.floor(t * 2)) % 2 ? 1 : 0.6); });
  };
  const clear = (lens, scale) => {
    // a heap is as wide as the world is large, so its clear zone grows with it
    for (const {object, x} of [...moving, ...sides]) object.visible = !isBefore(x, object.position.z, lens, scale, 10 + 11 * scale);
  };
  return {group, show, clear};
}

// ---- the motorway: lamps, rails, signs on gantries, many cars ----
export function buildMotorway(material, random) {
  const group = new THREE.Group();
  const LONG = 600;
  const post = buildPile();
  addRod(post, [0, 0, 0], [0, 24, 0], 0.4, "steel");
  addRod(post, [0, 24, 0], [-6, 25.6, 0], 0.3, "steel");
  post.add(box(2.8, 0.6, 1.2), "iron", {at: [-7, 25.6, 0]});
  const postMesh = post.finish(material);
  const posts = [];
  for (let i = 0; i < 20; i += 1) {
    const side = i % 2 ? 1 : -1;
    const lamp = new THREE.Group();
    lamp.add(postMesh.clone());
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 0.9), lit(0xffa63c, 4));
    bulb.position.set(-7, 25.2, 0);
    const glow = buildGlow(0xff8a1c, 5, 0.6);
    glow.position.set(-7, 25, 0);
    lamp.add(bulb, glow);
    lamp.position.set(side * 38, 0, 0);
    lamp.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(lamp);
    posts.push({object: lamp, x: side * 38, z: Math.floor(i / 2) * 60 + (i % 2) * 30 - LONG / 2});
  }
  // the middle and the edges: rails with their posts going by
  for (const x of [-37, -32, 32, 37]) {
    const rail = new THREE.Mesh(box(0.35, 0.8, 1400), new THREE.MeshStandardMaterial({color: 0x9aa2ac, metalness: 0.8, roughness: 0.3}));
    rail.position.set(x, 1.7, 0);
    group.add(rail);
  }
  const reflectors = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.5, 0.8), lit(0xffb040, 2.5), 320);
  reflectors.frustumCulled = false;
  group.add(reflectors);
  // gantries with their signs, far apart
  const frame = buildPile();
  for (const x of [-40, 40]) addRod(frame, [x, 0, 0], [x, 33, 0], 0.7, "steel");
  for (const y of [29, 33]) addRod(frame, [-40, y, 0], [40, y, 0], 0.4, "steel");
  for (let x = -36; x < 40; x += 8) addRod(frame, [x, 29, 0], [x + 4, 33, 0], 0.18, "steel");
  const frameMesh = frame.finish(material);
  const gantries = [["HARBOUR  12", "CITY CENTRE"], ["POWER STATION  3", "EXIT 41"], ["NORTH  RING", "FERRY  8"]].map(([one, two], i) => {
    const gantry = new THREE.Group();
    gantry.add(frameMesh.clone());
    for (const [text, x, back] of [[one, -16, "#0d5a36"], [two, 15, "#12437a"]]) {
      const sign = buildSign(text, back);
      sign.position.set(x, 31, 0.6);
      gantry.add(sign);
    }
    group.add(gantry);
    return {gantry, z: i * 200 + 70};
  });
  const traffic = buildTraffic(material, random);
  group.add(traffic);
  const place = new THREE.Object3D();
  const show = (t, {scroll, age}) => {
    for (const {object, z} of posts) object.position.z = wrap(z - scroll, LONG);
    for (let i = 0; i < 320; i += 1) {
      place.position.set([-37, -32, 32, 37][i % 4], 2.2, wrap(Math.floor(i / 4) * 8 - scroll, 640));
      place.updateMatrix();
      reflectors.setMatrixAt(i, place.matrix);
    }
    reflectors.instanceMatrix.needsUpdate = true;
    for (const {gantry, z} of gantries) gantry.position.z = wrap(z - scroll, LONG);
    traffic.show(age);
  };
  // nothing tall passes between the lens and him
  const clear = (lens, scale) => {
    traffic.clear((x, z) => isBefore(x, z, lens, scale, 12));
    for (const {object, x} of posts) object.visible = !isBefore(x, object.position.z, lens, scale, 16);
    for (const {gantry} of gantries) gantry.visible = !(isBefore(0, gantry.position.z, lens, scale, 55) || Math.abs(gantry.position.z * scale - lens.z * 0.5) < Math.abs(lens.z) * 0.7 + 10 && Math.abs(lens.x) > 15);
  };
  return {group, show, clear};
}

// ---- villages by the railway ----
export function buildRailway(material, random) {
  const group = new THREE.Group();
  const village = buildVillage(random, 300, (i) => {
    const side = i % 2 ? 1 : -1;
    if (i < 24) return [side * (15 + random() * 5), Math.floor(i / 2) * 13 - 70 + random() * 3];
    let z = (random() - 0.5) * 620;
    if (Math.abs(z) < 90 && Math.abs(z % 30) < 8) z += 14;
    return [side * (26 + random() ** 0.9 * 230), z];
  });
  group.add(village);
  // the train he steps over: it runs on its own line under his belly
  const line = buildPile();
  for (let k = -160; k <= 160; k += 1) line.add(box(1.3, 0.35, 7, 0.1), "rust", {at: [k * 3, 0.15, 0], shade: 0.55 + random() * 0.3});
  for (const z of [-1.9, 1.9]) line.add(box(960, 0.45, 0.35, 0.05), "bright", {at: [0, 0.55, z]});
  const low = new THREE.Group();
  const lineMesh = line.finish(material, {shadow: false});
  lineMesh.receiveShadow = true;
  low.add(lineMesh);
  const cars = Array.from({length: 7}, (_, i) => {
    const car = buildCarriage(material, i === 6 ? "blue" : "yellow", {engine: i === 6});
    low.add(car);
    return car;
  });
  group.add(low);
  const show = (t, {scroll, scale, age, long}) => {
    village.position.z = -scroll;
    low.position.z = -1.6 / scale;
    // it comes in the last third of the part and passes under him
    cars.forEach((car, i) => { car.position.set((age - long * 0.8) * 30 / Math.max(0.4, scale) + (i - 3) * 18.6, 0.2, 0); });
    low.visible = age > long * 0.5;
  };
  return {group, show, clear: village.clear, TRACK: 15};
}

// ---- the power station ----
export function buildPower(material, random) {
  const group = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({color: 0x6c7080, roughness: 0.9, side: THREE.DoubleSide});
  const profile = [[9, 0], [7.2, 6], [5.6, 13], [5.0, 19], [5.4, 24], [6.0, 27]].map(([r, y]) => new THREE.Vector2(r, y));
  const tower = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(24), 36);
  const spots = [[-95, 0, 120], [-140, 0, 40], [-50, 0, 165], [-130, 0, -90]];
  const towers = spots.map(([x, , z]) => {
    const one = new THREE.Group();
    const mesh = new THREE.Mesh(tower, concrete);
    mesh.scale.setScalar(1.65);
    one.add(mesh);
    for (const [high, wide, hex] of [[44.6, 9.9, 0x3050ff], [31, 8.4, 0xff3020], [11.5, 11.65, 0xff3020]]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(wide, 0.4, 6, 40).rotateX(q), lit(hex, 1.7));
      band.position.y = high;
      one.add(band);
    }
    one.position.set(x, 0, z);
    group.add(one);
    return {one, x, z};
  });
  const steam = buildSteam(spots.map(([x, , z]) => ({x, y: 47, z, size: 11})), random, {colour: 0x55648c, rise: 55, speed: 0.11, opacity: 0.4});
  group.add(steam);
  // the transformers where the light is drawn from
  const yard = buildPile();
  for (let i = 0; i < 4; i += 1) {
    const x = 16 + i * 4.6, z = 24;
    yard.add(box(3.2, 3.4, 2.8, 0.3), "green", {at: [x, 1.7, z]});
    for (let k = -1; k <= 1; k += 1) {
      addRod(yard, [x + k, 3.4, z], [x + k, 6, z], 0.18, "brass");
      for (let d = 0; d < 4; d += 1) yard.add(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 10), "cream", {at: [x + k, 4 + d * 0.45, z]});
    }
  }
  const hall = yard.finish(material);
  group.add(hall);
  const source = new THREE.Vector3(22, 6, 24);
  const show = (t, {isEvent}) => {
    hall.visible = !isEvent;                  // in the swallowing nothing stands before him
    steam.show(t);
  };
  const clear = (lens, scale) => {
    for (const {one, x, z} of towers) one.visible = !isBefore(x, z, lens, scale, 22);
    if (isBefore(source.x, source.z, lens, scale, 6)) hall.visible = false;
  };
  return {group, show, clear, source};
}

// ---- the harbour ----
export function buildHarbour(material, random) {
  const group = new THREE.Group();
  const tones = ["blue", "yellow", "green", "orange", "cream", "red", "rust"];
  const quays = [[-66, -20], [66, 30], [-90, 110], [80, -130], [10, 140]].map(([cx, cz], n) => {
    const quay = buildPile();
    quay.add(box(40, 1.6, 90, 0.2), "iron", {at: [0, 0, 0], shade: 0.5});
    for (let i = 0; i < 130; i += 1) {
      const x = -15 + Math.floor(random() * 8) * 4.4, z = -40 + Math.floor(random() * 24) * 3.3;
      quay.add(box(3.6, 1.5, 2.9, 0.08), tones[Math.floor(random() * 7)], {at: [x, 1.6 + Math.floor(random() * 3) * 1.55, z]});
    }
    // warehouses along its back
    for (let k = -1; k <= 1; k += 1) {
      quay.add(box(10, 6, 20, 0.2), n % 2 ? "cream" : "rust", {at: [(cx < 0 ? -1 : 1) * 24, 3, k * 28]});
      quay.add(new THREE.CylinderGeometry(5.6, 5.6, 20, 3), "iron", {at: [(cx < 0 ? -1 : 1) * 24, 7.4, k * 28], turn: [q, 0, 0], size: [1, 1, 0.5]});
    }
    const mesh = quay.finish(material);
    const own = new THREE.Group();
    own.add(mesh);
    const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 6, 4), lit(0xffc070, 3.5), 24);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 24; i += 1) {
      dummy.position.set((i % 2 ? 1 : -1) * 19, 3.2, -44 + Math.floor(i / 2) * 8);
      dummy.updateMatrix();
      lamps.setMatrixAt(i, dummy.matrix);
    }
    own.add(lamps);
    own.position.set(cx, 0, cz);
    group.add(own);
    return {own, x: cx, z: cz};
  });
  const cranes = [[-44, 10], [-44, 40], [-44, -24], [44, 2], [44, 34], [44, -40]].map(([x, z]) => {
    const pile = buildPile();
    const side = Math.sign(x);
    for (const dz of [-3, 3]) for (const dx of [-2.4, 2.4]) addRod(pile, [dx * 1.4, 0, dz], [dx, 15, dz], 0.45, "orange");
    for (const dz of [-3, 3]) addRod(pile, [-2.4, 15, dz], [2.4, 15, dz], 0.4, "orange");
    pile.add(box(5.4, 2.6, 6.6, 0.3), "cream", {at: [0, 16.4, 0]});
    for (const dz of [-1, 1]) {
      addRod(pile, [0, 17, dz], [-side * 17, 17.4, dz], 0.35, "orange");
      addRod(pile, [0, 24, 0], [-side * 16, 17.5, dz], 0.12, "bright");
    }
    addRod(pile, [0, 17, 0], [0, 24, 0], 0.45, "orange");
    addRod(pile, [-side * 11, 17, 0], [-side * 11, 9, 0], 0.08, "dark");
    pile.add(box(3, 1.6, 6, 0.1), "blue", {at: [-side * 11, 8.4, 0]});
    const crane = new THREE.Group();
    crane.add(pile.finish(material));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), lit(0xff2818, 2.5));
    lamp.position.set(0, 24.6, 0);
    const glow = buildGlow(0xff2818, 1.2, 0.4);
    glow.position.copy(lamp.position);
    crane.add(lamp, glow);
    crane.position.set(x, 0.8, z);
    group.add(crane);
    return {glow, crane, x, z};
  });
  const ships = [[-22, 36, 0.5, 1], [24, 46, -0.7, 1], [-27, -26, 2.9, 0.85], [30, -16, 3.5, 0.9], [3, 70, 1.57, 1.2], [-4, -66, -1.4, 1], [-40, 75, 0.2, 1.1], [48, 90, 2.2, 1]].map(([x, z, turn, size], i) => {
    const ship = buildShip(material, {random});
    ship.position.set(x, -0.6, z);
    ship.rotation.y = turn;
    ship.scale.setScalar(size * 0.75);
    group.add(ship);
    return {ship, z, x, i};
  });
  const show = (t, {beat}) => {
    cranes.forEach(({glow}, i) => { glow.material.uniforms.power.value = 0.25 + ((i + Math.floor(t * 2.15)) % 2) * 0.5 + beat * 0.4; });
    for (const {ship, x, z, i} of ships) ship.position.set(x + Math.sin(t * 0.21 + i) * 2, -0.6 + Math.sin(t * 1.4 + i * 2) * 0.18, z + Math.cos(t * 0.17 + i) * 2);
  };
  const clear = (lens, scale) => {
    for (const {crane, x, z} of cranes) crane.visible = !isBefore(x, z, lens, scale, 12);
    for (const {own, x, z} of quays) own.visible = !isBefore(x, z, lens, scale, 34);
  };
  return {group, show, clear};
}
