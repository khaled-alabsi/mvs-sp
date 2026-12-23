// The places of "Devour", each made in the beast's own measure: a scrap yard, a motorway, a railway between villages, a power station with
// its city, a harbour with a stadium and mountains behind a dam. What lies on the ground goes back under his feet as far as he has walked.
import * as THREE from "three";
import {addRod, box, buildGear, buildPile, buildSaw} from "./maw-parts.js";
import {buildShip, buildStadium} from "./maw-props.js";
import {mix} from "./song.js";

const q = Math.PI / 2;
const lit = (hex, power) => new THREE.MeshBasicMaterial({color: new THREE.Color(hex).multiplyScalar(power)});
const wrap = (value, long) => ((((value + long / 2) % long) + long) % long) - long / 2;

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

// clouds of soft smoke or steam: each puff {x, y, z, size, phase}; `rise` lifts and grows them as time goes
export function buildSteam(spots, random, {colour = 0x8a93a8, rise = 14, speed = 0.18, opacity = 0.35} = {}) {
  const EACH = 16;
  const count = spots.length * EACH;
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {colour: {value: new THREE.Color(colour)}, opacity: {value: opacity}},
    vertexShader: `attribute float aFade; varying vec2 vUv; varying float vFade;
      void main() { vUv = uv; vFade = aFade; vec4 mid = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float size = length((modelMatrix * instanceMatrix)[0].xyz); gl_Position = projectionMatrix * (mid + vec4(position.xy * size, 0.0, 0.0)); }`,
    fragmentShader: `uniform vec3 colour; uniform float opacity; varying vec2 vUv; varying float vFade;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vUv * 2.0 - 1.0; float soft = smoothstep(1.0, 0.1, length(p) + (n(p * 3.0 + vFade * 9.0) - 0.5) * 0.5);
        gl_FragColor = vec4(colour * (0.7 + n(p * 2.0 + 3.0) * 0.6), soft * opacity * vFade); }`});
  const geometry = new THREE.PlaneGeometry(2, 2);
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute("aFade", fade);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const seeds = Array.from({length: count}, () => [random() - 0.5, random() - 0.5, random()]);
  const place = new THREE.Object3D();
  mesh.show = (t, shift = () => 0) => {
    for (let i = 0; i < count; i += 1) {
      const spot = spots[Math.floor(i / EACH)];
      const [a, b, c] = seeds[i];
      const age = (t * speed + (i % EACH) / EACH + c * 0.04) % 1;
      place.position.set(spot.x + a * spot.size * (1 + age) + age * spot.size * 0.9, spot.y + age * rise + b * spot.size * 0.4, shift(spot.z) + b * spot.size);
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
  const LONG = 240;
  const moving = [];
  for (let i = 0; i < 30; i += 1) {
    const heap = heaps[i % 4].clone();
    const side = i % 2 ? 1 : -1;
    const x = side * (19 + random() ** 1.4 * 46);
    const z = (i / 30) * LONG - LONG / 2 + random() * 6;
    heap.position.set(x, -0.3, z);
    heap.rotation.y = random() * 6.28;
    heap.scale.setScalar(0.65 + random() * 0.75);
    group.add(heap);
    moving.push({object: heap, z});
  }
  // a fence of corrugated sheets
  const fence = buildPile();
  for (let k = 0; k < 40; k += 1) fence.add(box(5.8, 13 + random() * 3, 0.3, 0.1), k % 7 === 3 ? "rust" : k % 3 ? "iron" : "green", {at: [k * 6 - 120, 6.5, 0], turn: [0, 0, (random() - 0.5) * 0.04], shade: 0.7 + random() * 0.3});
  const fenceMesh = fence.finish(material);
  for (const [x, z, turn] of [[-72, 0, q], [72, 0, q], [0, -105, 0], [0, 118, 0]]) {
    const side = fenceMesh.clone();
    side.position.set(x, 0, z);
    side.rotation.y = turn;
    group.add(side);
  }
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
    moving.push({object: lamp, z});
    return {glow};
  });
  const show = (t, {scroll, beat}) => {
    for (const {object, z} of moving) object.position.z = wrap(z - scroll, LONG);
    lamps.forEach(({glow}, i) => { glow.material.uniforms.power.value = 0.18 + beat * 0.45 * ((i + Math.floor(t * 2)) % 2 ? 1 : 0.6); });
  };
  return {group, show};
}

// ---- the motorway ----
export function buildMotorway(material, random) {
  const group = new THREE.Group();
  const LONG = 480;
  const post = buildPile();
  addRod(post, [0, 0, 0], [0, 26, 0], 0.4, "steel");
  addRod(post, [0, 26, 0], [-6, 27.6, 0], 0.3, "steel");
  post.add(box(2.8, 0.6, 1.2), "iron", {at: [-7, 27.6, 0]});
  const postMesh = post.finish(material);
  const posts = [];
  for (let i = 0; i < 16; i += 1) {
    const side = i % 2 ? 1 : -1;
    const lamp = new THREE.Group();
    lamp.add(postMesh.clone());
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 0.9), lit(0xffa63c, 4));
    bulb.position.set(-7, 27.2, 0);
    const glow = buildGlow(0xff8a1c, 6, 0.6);
    glow.position.set(-7, 27, 0);
    lamp.add(bulb, glow);
    lamp.position.set(side * 39, 0, 0);
    lamp.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(lamp);
    posts.push({object: lamp, z: Math.floor(i / 2) * 60 + (i % 2) * 30 - LONG / 2});
  }
  // guard rails, their posts going by
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(box(0.4, 1.1, 900), new THREE.MeshStandardMaterial({color: 0x9aa2ac, metalness: 0.8, roughness: 0.35}));
    rail.position.set(side * 37, 2.1, 0);
    group.add(rail);
  }
  const stubs = new THREE.InstancedMesh(box(0.5, 2.4, 0.5), new THREE.MeshStandardMaterial({color: 0x555a62, metalness: 0.7, roughness: 0.5}), 160);
  const reflectors = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.5, 0.8), lit(0xffb040, 2.5), 160);
  stubs.frustumCulled = reflectors.frustumCulled = false;
  group.add(stubs, reflectors);
  // a gantry with blank boards far ahead and behind
  const gantry = buildPile();
  for (const x of [-42, 42]) addRod(gantry, [x, 0, 0], [x, 34, 0], 0.8, "steel");
  for (const y of [31, 34]) addRod(gantry, [-42, y, 0], [42, y, 0], 0.45, "steel");
  for (const x of [-20, 16]) gantry.add(box(24, 8, 0.6), "blue", {at: [x, 33, 0.4]});
  const gantryMesh = gantry.finish(material);
  group.add(gantryMesh);
  const place = new THREE.Object3D();
  const show = (t, {scroll}) => {
    for (const {object, z} of posts) object.position.z = wrap(z - scroll, LONG);
    for (let i = 0; i < 160; i += 1) {
      const side = i % 2 ? 1 : -1;
      place.position.set(side * 37.4, 1.2, wrap(Math.floor(i / 2) * 7 - scroll, 560));
      place.updateMatrix();
      stubs.setMatrixAt(i, place.matrix);
      place.position.set(side * 36.7, 2.1, place.position.z);
      place.updateMatrix();
      reflectors.setMatrixAt(i, place.matrix);
    }
    stubs.instanceMatrix.needsUpdate = reflectors.instanceMatrix.needsUpdate = true;
    gantryMesh.position.z = wrap(170 - scroll, LONG);
  };
  // no post passes between the lens and him
  const clear = (lens, scale) => {
    for (const {object} of posts) object.visible = !(object.position.x * lens.x > 0 && Math.abs(lens.x) > 22 && Math.abs(object.position.z * scale - lens.z * 0.4) < 45);
    gantryMesh.visible = !(Math.abs(lens.x) > 22 && Math.abs(gantryMesh.position.z * scale - lens.z * 0.4) < 70);
  };
  return {group, show, clear};
}

// ---- houses and trees, for the villages ----
function buildVillage(random, count, place) {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  const walls = new THREE.InstancedMesh(box(1, 1, 1, 0.02), new THREE.MeshStandardMaterial({roughness: 0.9}), count);
  const roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.74, 0.55, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({roughness: 0.7}), count);
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide}), count * 6);
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2.6, 9, 3), new THREE.MeshStandardMaterial({color: 0x10261c, roughness: 0.95, flatShading: true}), count * 2);
  for (const mesh of [walls, roofs, panes, trees]) { mesh.frustumCulled = false; group.add(mesh); }
  walls.receiveShadow = true;
  for (let i = 0; i < count; i += 1) {
    const [x, z] = place(i);
    const wide = 4 + random() * 3, high = 3 + random() * 2.4, deep = 3.6 + random() * 2.5, turn = (random() - 0.5) * 0.6;
    dummy.rotation.set(0, turn, 0);
    dummy.position.set(x, high / 2, z);
    dummy.scale.set(wide, high, deep);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
    walls.setColorAt(i, colour.setHSL(0.05 + random() * 0.1, 0.25, 0.16 + random() * 0.18));
    dummy.position.y = high + high * 0.3;
    dummy.scale.set(wide * 1.05, high * 1.1, deep * 1.05);
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);
    roofs.setColorAt(i, colour.setHSL(random() < 0.7 ? 0.02 : 0.6, 0.45, 0.1 + random() * 0.12));
    for (let k = 0; k < 6; k += 1) {
      const front = k < 3 ? 1 : -1;
      const along = ((k % 3) - 1) * wide * 0.28;
      dummy.position.set(x + Math.cos(turn) * along + Math.sin(turn) * front * (deep / 2 + 0.03), high * 0.55, z - Math.sin(turn) * along + Math.cos(turn) * front * (deep / 2 + 0.03));
      dummy.scale.set(0.8, 1.0, 1);
      dummy.updateMatrix();
      panes.setMatrixAt(i * 6 + k, dummy.matrix);
      panes.setColorAt(i * 6 + k, random() < 0.55 ? colour.setRGB(2.2, 1.45, 0.55) : colour.setRGB(0.04, 0.06, 0.1));
    }
    for (let k = 0; k < 2; k += 1) {
      const size = 0.8 + random() * 1.3;
      dummy.rotation.set(0, random() * 3, 0);
      dummy.position.set(x + (random() - 0.5) * 16, size * 1.3, z + (random() - 0.5) * 16);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      trees.setMatrixAt(i * 2 + k, dummy.matrix);
    }
  }
  return group;
}

// ---- the railway ----
export function buildRailway(material, random) {
  const group = new THREE.Group();
  const TRACK = 15;
  const track = buildPile();
  for (let k = -90; k <= 90; k += 1) track.add(box(1.3, 0.35, 8, 0.1), "rust", {at: [k * 3, 0.15, 0], shade: 0.55 + random() * 0.3});
  for (const z of [-2.3, 2.3]) track.add(box(540, 0.45, 0.35, 0.05), "bright", {at: [0, 0.55, z]});
  const trackMesh = track.finish(material, {shadow: false});
  trackMesh.receiveShadow = true;
  trackMesh.position.z = TRACK;
  group.add(trackMesh);
  group.add(buildVillage(random, 110, (i) => {
    const side = i % 2 ? 1 : -1;
    return [side * (30 + random() ** 1.2 * 120), random() < 0.5 ? TRACK + 26 + random() * 110 : TRACK - 34 - random() * 110];
  }));
  // signal posts with their lamps
  const signals = [-46, -18, 22, 52].map((x) => {
    const post = buildPile();
    addRod(post, [0, 0, 0], [0, 9, 0], 0.25, "steel");
    post.add(box(1.1, 2.6, 0.9), "dark", {at: [0, 9.6, 0]});
    const mesh = post.finish(material);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), lit(0xff2a1a, 4));
    const glow = buildGlow(0xff2a1a, 2.4, 0.7);
    // beyond the track, so no post stands before him
    mesh.position.set(x, 0, TRACK + 7);
    lamp.position.set(x, 10.2, TRACK + 6.5);
    glow.position.copy(lamp.position);
    group.add(mesh, lamp, glow);
    return {lamp, glow};
  });
  const show = (t, {beatNumber}) => {
    signals.forEach(({lamp, glow}, i) => {
      const on = (beatNumber + i) % 2 === 0;
      lamp.visible = glow.visible = on;
    });
  };
  return {group, show, TRACK};
}

// ---- the power station and its city ----
export function buildPower(material, random) {
  const group = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({color: 0x6c7080, roughness: 0.9, side: THREE.DoubleSide});
  const profile = [[9, 0], [7.2, 6], [5.6, 13], [5.0, 19], [5.4, 24], [6.0, 27]].map(([r, y]) => new THREE.Vector2(r, y));
  const tower = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(24), 36);
  // far enough that no view goes through them
  const spots = [[-120, 0, 150], [-165, 0, 60], [-60, 0, 185], [-150, 0, -90]];
  for (const [x, y, z] of spots) {
    const mesh = new THREE.Mesh(tower, concrete);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(1.65);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(9.9, 0.55, 8, 36).rotateX(q), lit(0x3050ff, 1.6));
    lip.position.set(x, 44.6, z);
    group.add(mesh, lip);
    // two red rings of lamps that warn
    for (const [high, wide] of [[31, 8.4], [11.5, 11.65]]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(wide, 0.35, 6, 40).rotateX(q), lit(0xff3020, 1.7));
      band.position.set(x, high, z);
      group.add(band);
    }
  }
  const steam = buildSteam(spots.map(([x, , z]) => ({x, y: 47, z, size: 11})), random, {colour: 0x55648c, rise: 55, speed: 0.11, opacity: 0.4});
  group.add(steam);
  // the machine hall and its transformers, where the light is drawn from
  const yard = buildPile();
  // the machine hall is a mesh of its own: it is left out when the lens stands beside it
  const shed = buildPile();
  shed.add(box(20, 8, 11, 0.4), "green", {at: [28, 4, 38], shade: 0.6});
  shed.add(box(21, 1, 12), "rubber", {at: [28, 8.4, 38]});
  const house = shed.finish(material);
  group.add(house);
  for (let i = 0; i < 4; i += 1) {
    const x = 13 + i * 4.6, z = 24;
    yard.add(box(3.2, 3.4, 2.8, 0.3), "green", {at: [x, 1.7, z]});
    for (let k = -1; k <= 1; k += 1) {
      addRod(yard, [x + k, 3.4, z], [x + k, 6, z], 0.18, "brass");
      for (let d = 0; d < 4; d += 1) yard.add(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 10), "cream", {at: [x + k, 4 + d * 0.45, z]});
    }
  }
  const hall = yard.finish(material);
  group.add(hall);
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.4, 3), lit(0x9fd0ff, 2.6), 9);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 9; i += 1) {
    dummy.position.set(20 + i * 2, 4, 32.4);
    dummy.rotation.y = Math.PI;
    dummy.updateMatrix();
    panes.setMatrixAt(i, dummy.matrix);
  }
  group.add(panes);
  const show = (t, {isEvent}) => {
    hall.visible = panes.visible = !isEvent;      // in the swallowing nothing stands before him
    steam.show(t);
  };
  const clear = (lens, scale) => {
    if (Math.hypot(lens.x - 28 * scale, lens.z - 38 * scale) < 55 * scale) house.visible = panes.visible = false;
    else house.visible = panes.visible = hall.visible;
  };
  return {group, show, clear, source: new THREE.Vector3(19, 6, 24)};
}

// ---- mountains, a dam and clouds, behind the harbour and under the storm ----
export function buildMountains(random) {
  const group = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({color: 0x2a2632, roughness: 0.95, flatShading: true});
  const snow = new THREE.MeshStandardMaterial({color: 0xaab4d0, roughness: 0.8, flatShading: true});
  const peak = (size, height) => {
    const shape = new THREE.ConeGeometry(size, height, 11, 7, true);
    const spots = shape.attributes.position;
    const colours = [];
    for (let i = 0; i < spots.count; i += 1) {
      const x = spots.getX(i), y = spots.getY(i), z = spots.getZ(i);
      const share = y / height + 0.5;
      const bump = 1 + 0.28 * Math.sin((x / size) * 9 + share * 11) * Math.sin((z / size) * 8 + share * 5) + 0.14 * Math.sin(Math.atan2(z, x) * 7);
      spots.setXYZ(i, x * bump, y + (share < 0.95 ? Math.sin((x + z) / size * 13) * height * 0.035 : 0), z * bump);
      const white = share > 0.68 + Math.sin(Math.atan2(z, x) * 6) * 0.08;
      colours.push(...(white ? [0.45, 0.5, 0.66] : [0.022 + share * 0.02, 0.02 + share * 0.018, 0.03 + share * 0.02]));
    }
    shape.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    shape.computeVertexNormals();
    return shape;
  };
  const painted = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, flatShading: true});
  for (let i = 0; i < 26; i += 1) {
    const turn = (i / 26) * Math.PI * 2 + random() * 0.1;
    const far = 130 + random() * 55;
    if (Math.abs(Math.sin(turn)) < 0.22 && Math.cos(turn) > 0) continue;        // the dam stands there
    const height = 26 + random() * 34;
    const mesh = new THREE.Mesh(peak(height * (0.75 + random() * 0.3), height), painted);
    mesh.position.set(Math.sin(turn) * far, height / 2 - 2, Math.cos(turn) * far);
    mesh.rotation.y = random() * 6;
    group.add(mesh);
  }
  // the dam: a curved wall with its spillways shining, a lake behind it
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(150, 158, 24, 40, 1, true, -0.26, 0.52), new THREE.MeshStandardMaterial({color: 0x8c8c94, roughness: 0.85, side: THREE.DoubleSide}));
  wall.position.y = 12;
  group.add(wall);
  const falls = [];
  for (let k = -3; k <= 3; k += 1) {
    const turn = k * 0.06;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 20), lit(0x9fd8ff, 0.9));
    water.position.set(Math.sin(turn) * 148, 11, Math.cos(turn) * 148);
    water.rotation.y = turn + Math.PI;
    group.add(water);
    falls.push(water);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), lit(0xffe0a0, 3));
    lamp.position.set(Math.sin(turn + 0.03) * 150, 25, Math.cos(turn + 0.03) * 150);
    group.add(lamp);
  }
  const show = (t, {beat}) => { falls.forEach((water, i) => { water.scale.x = 0.7 + beat * 0.5 + Math.sin(t * 7 + i * 2) * 0.15; }); };
  return {group, show};
}

// ---- the harbour ----
export function buildHarbour(material, random) {
  const group = new THREE.Group();
  const quay = buildPile();
  for (const [x, z, wide, deep] of [[-62, -10, 44, 150], [62, 20, 44, 130]]) quay.add(box(wide, 1.6, deep, 0.2), "iron", {at: [x, 0, z], shade: 0.5});
  const tones = ["blue", "yellow", "green", "orange", "cream", "red", "rust"];
  for (let i = 0; i < 260; i += 1) {
    const side = i % 2 ? 1 : -1;
    const x = side * (48 + Math.floor(random() * 7) * 4.4), z = -70 + Math.floor(random() * 40) * 3.3;
    quay.add(box(3.6, 1.5, 2.9, 0.08), tones[Math.floor(random() * 7)], {at: [x, 1.6 + Math.floor(random() * 3) * 1.55, z]});
  }
  group.add(quay.finish(material));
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
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), lit(0xff2818, 4));
    lamp.position.set(0, 24.6, 0);
    const glow = buildGlow(0xff2818, 3, 0.6);
    glow.position.copy(lamp.position);
    crane.add(lamp, glow);
    crane.position.set(x, 0.8, z);
    group.add(crane);
    return {glow, crane};
  });
  const ships = [[-22, 36, 0.5, 1], [24, 46, -0.7, 1], [-27, -26, 2.9, 0.85], [30, -16, 3.5, 0.9], [3, 70, 1.57, 1.2], [-4, -66, -1.4, 1]].map(([x, z, turn, size], i) => {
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
  // no crane stands right before the lens
  const clear = (lens, scale) => {
    const far = Math.hypot(lens.x, lens.z) || 1;
    for (const {crane} of cranes) crane.visible = (crane.position.x * lens.x + crane.position.z * lens.z) * scale / far < 22;
  };
  return {group, show, clear};
}
