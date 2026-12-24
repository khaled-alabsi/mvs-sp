// The three things that happen only in the loud parts: the moon is spooned out of the sky, the sky breaks like a sugar shell,
// and the whole table is twirled up on a fork and taken in one bite. Each is its own place with its own sky, light and views.
// An event: {name, long, sky, cloth, light, group, moment(local) -> {gone, flash, shake}, update(t, local, now, beat), view(local)}
import * as THREE from "three";
import {buildBites, buildFood, buildGlow, buildTableware, NOISE} from "./feast-look.js";
import {buildPlate, buildFork, buildSpoon} from "./feast-table.js";
import {buildPantry, buildSauce, buildHouse, buildLamp, buildFalling, buildCrumbGeometry} from "./feast-food.js";
import {buildTower, addSideDishes} from "./feast-courses.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TURN = Math.PI * 2;
const ease = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

function add(group, geometry, material, x = 0, y = 0, z = 0, {turnY = 0, turnX = 0, turnZ = 0, scale = null} = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(turnX, turnY, turnZ);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// Between the named views of an event the eye travels: `list` holds [second, look, eye, fov]; `cut` marks a view the eye jumps to
function travel(list, local, isTall, tallFar) {
  let number = list.findLastIndex((one) => one.at <= local);
  number = Math.max(0, number);
  const from = list[number];
  const to = list[number + 1] && !list[number + 1].cut ? list[number + 1] : from;
  const share = to === from ? 0 : ease(local, from.at, to.at);
  const look = V(...from.look).lerp(V(...to.look), share);
  const eye = V(...from.eye).lerp(V(...to.eye), share);
  if (to === from) eye.lerp(look, (local - from.at) * 0.008);
  if (isTall) eye.sub(look).multiplyScalar(from.tall ?? tallFar).add(look);
  return {eye, look, fov: mix(from.fov, to.fov, share)};
}

// The town that stands on a plate, with streets between, for the moon to pour over
function buildPlateTown(pantry, random, radius) {
  const group = new THREE.Group();
  for (let ring = 0; ring < 3; ring += 1) {
    const count = [7, 13, 19][ring];
    for (let number = 0; number < count; number += 1) {
      const turn = number / count * TURN + ring * 0.3;
      const out = radius * [0.26, 0.5, 0.74][ring];
      const house = buildHouse(pantry, random, {width: 1.6 + random() * 0.6, depth: 1.6 + random() * 0.5, height: 1.4 + random() * (4.5 - ring)});
      house.position.set(Math.cos(turn) * out, 0.25, Math.sin(turn) * out);
      house.rotation.y = -turn;
      group.add(house);
    }
    const lamp = buildLamp(pantry, 2);
    lamp.position.set(Math.cos(ring * 2 + 1) * radius * 0.88, 0.5, Math.sin(ring * 2 + 1) * radius * 0.88);
    group.add(lamp);
  }
  return group;
}

export function buildMoonEvent(kit) {
  const {random, isTall} = kit;
  const bites = buildBites();
  const lamp = {value: 0.5};
  const pantry = buildPantry(bites, lamp);
  const tableware = buildTableware(bites);
  const group = new THREE.Group();
  group.add(buildPlate(22, tableware, {rim: "gold", glaze: "cobalt"}));
  group.add(buildPlateTown(pantry, random, 20));
  const spoonPivot = new THREE.Group();
  const spoon = buildSpoon(tableware.silver);
  spoon.position.set(0, -0.25, 11.9);
  spoonPivot.add(spoon);
  spoonPivot.scale.set(5.6, 9.5, 5.6);
  group.add(spoonPivot);
  // The moon: a great sugar ball of two halves, gold inside
  const shell = buildFood(bites, "cheese", {colour: 0xfff0c8, rough: 0.3, coat: 0.8, inside: 0xffc040, emissive: 0x2c1c08, lamp});
  const yolk = new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 0.8, 0.04)});
  const moon = new THREE.Group();
  const halfList = [1, -1].map((side) => {
    const half = new THREE.Group();
    add(half, new THREE.SphereGeometry(8, 56, 28, 0, TURN, side > 0 ? 0 : Math.PI / 2, Math.PI / 2), shell);
    add(half, new THREE.CircleGeometry(7.6, 56), yolk, 0, side * 0.02, 0, {turnX: -side * Math.PI / 2});
    moon.add(half);
    return {half, side};
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: kit.soft, color: 0xffd890, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  halo.scale.setScalar(34);
  moon.add(halo);
  moon.scale.setScalar(1.25);
  group.add(moon);
  const home = V(isTall ? -2 : -4, 24, -24);
  // Threads of light that hold the moon to the sky. As it is lifted they tear, one on each beat
  const snapFrom = 3.4;
  const threadList = [2.6, 0.5, 3.7, 1.4, 4.6, -0.3, 5.6, 2.0, 1.0].map((turn, number) => {
    const mesh = add(group, new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), buildGlow(0xffd890, {opacity: 0.95}));
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({map: kit.soft, color: 0xfff0c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    group.add(spark);
    const way = V(Math.cos(turn), Math.sin(turn), 0);
    return {mesh, spark, number, from: way.clone().multiplyScalar(22).add(home).add(V(0, 0, -5)), at: way.clone().multiplyScalar(8.6).add(V(0, 0, 4))};
  });
  // Liquid gold: the stream from the broken shell, the pool that spreads over the table and fills the streets
  const uniforms = {time: {value: 0}, reach: {value: 0}};
  const goldMaterial = new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec3 vPlace, vView; varying vec3 vSide; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz; vSide = normalize(mat3(modelMatrix) * normal); vView = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float time, reach; varying vec3 vPlace, vView, vSide;
      ${NOISE}
      void main() {
        float far = length(vPlace.xz);
        float edge = reach + (noise3(vec3(vPlace.xz * 0.22, 1.0)) - 0.5) * 11.0 + (noise3(vec3(vPlace.xz * 0.8, 4.0)) - 0.5) * 3.0;
        if (vPlace.y < 1.2 && far > edge) discard;
        float flow = noise3(vec3(vPlace.x * 0.6, vPlace.y * 0.25 + time * 3.0, vPlace.z * 0.6)) * 0.6 + noise3(vec3(vPlace.xz * 1.7 - time * 1.4, 0.0)) * 0.4;
        float glint = pow(flow, 7.0) * 3.0;
        float front = vPlace.y < 1.2 ? (1.0 - smoothstep(0.0, 2.5, edge - far)) : 0.0;
        // Dark in its folds and bright on its ripples, so that it reads as a thick liquid and not as a white light
        float ripple = smoothstep(0.32, 0.68, flow);
        vec3 colour = mix(vec3(0.3, 0.07, 0.0), vec3(1.05, 0.5, 0.015), ripple) + vec3(1.0, 0.8, 0.35) * (glint + front * 0.55);
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const stream = add(group, new THREE.CylinderGeometry(1, 1.6, 1, 32, 24, true).translate(0, -0.5, 0), goldMaterial);
  const pool = add(group, new THREE.CircleGeometry(48, 96).rotateX(-Math.PI / 2), goldMaterial, 0, 0.62, 0);
  const tapAt = 6.3;
  const drops = buildFalling(new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, 0.72, 0.03)}), [{t: tapAt, x: 0, y: 19, z: 0, r: 7}], random, {each: 160, speed: 13, size: 0.9, floor: 0.7});
  group.add(drops);
  const views = [
    // Low behind the city, the moon great over it; close as the spoon comes up before it; from the side as the threads tear
    {at: 0, look: [home.x, 16, -24], eye: [2, 11, 19], fov: 46, tall: 0.8},
    {at: 2.0, cut: true, look: [home.x, 23, -24], eye: [home.x + 12, 21, 9], fov: 40, tall: 0.95},
    {at: 3.5, cut: true, look: [home.x, 27, -24], eye: [-27, 17, 6], fov: 46, tall: 0.95},
    {at: 5.2, look: [-2, 24, -12], eye: [-22, 20, 34], fov: 48, tall: 1.1},
    {at: 6.2, cut: true, look: [0, 17, 0], eye: [-9, 20, 30], fov: 46, tall: 1.3},
    {at: 7.6, look: [0, 10, 0], eye: [6, 24, 36], fov: 48, tall: 1.3},
    {at: 9, cut: true, look: [0, 2, 0], eye: [-26, 11, 20], fov: 46, tall: 1.3},
    {at: 12, look: [0, 1, 0], eye: [-8, 40, 44], fov: 46, tall: 1.35},
  ];

  // `home`: where the moon hung; its bite in the sky is as wide as the moon was
  return {name: "moon", long: 11.6, group, home, tapAt, reach: 10,
          sky: {top: 0x040a2c, mid: 0x0c2460, low: 0x4860a8, cloud: 0x34488c, stars: 1.8},
          cloth: 0x50689c, light: {key: 0xfff0c0, keyPower: 1.6, fill: 0x3060ff, sky: 0x3858b0, ground: 0x604000, warm: 0xffb030, accent: 0xffa000, accentAt: [0, 6, 6]},
          // The city below is lit gold by what hangs over it
          moment: (local) => ({gone: local > 3.6, flash: local > tapAt ? Math.exp(-(local - tapAt) * 7) * 0.2 : 0, shake: local > tapAt ? Math.exp(-(local - tapAt) * 3) : 0,
                               glowAt: [moon.position.x, 9, moon.position.z + 17], glow: 420 * (1 - ease(local, tapAt, tapAt + 2) * 0.8)}),
          view: (local) => travel(views, local, isTall, 1.1),
          update(t, local) {
            bites.show(t);
            lamp.value = 1.3;
            uniforms.time.value = t;
            const from = t - local;
            const snapList = threadList.map((one) => kit.beatNear(from + snapFrom + one.number * 0.34) - from);
            const torn = snapList.reduce((sum, second) => sum + ease(local, second, second + 0.14), 0) / snapList.length;
            // The spoon rises huge in front of the moon, slides under it, strains as the threads tear, carries it over the town and taps it
            const rise = ease(local, 0.2, 2.2);
            const under = ease(local, 2.1, 3.3);
            const carry = ease(local, 5.4, 6.1);
            const over = V(0, 22, 0);
            const bowl = V(home.x + 26, -18, home.z + 14).lerp(V(home.x + 7, home.y - 13, home.z + 11), rise).lerp(V(home.x, home.y - 11.5, home.z), under);
            bowl.y += torn * 8;
            bowl.lerp(over.clone().add(V(0, -11, 0)), carry);
            spoonPivot.position.copy(bowl);
            spoonPivot.rotation.set(0, mix(1.25, 1.35, carry), mix(-0.1, 0.22, under) - torn * 0.12, "YXZ");
            const isHeld = local > snapFrom - 0.1;
            moon.position.copy(isHeld ? bowl.clone().add(V(0, 11.5, 0)) : home);
            const broken = ease(local, tapAt, tapAt + 0.9);
            // A sharp dip onto the moon before it breaks
            moon.position.y -= Math.max(0, Math.sin(Math.PI * clampShare(local, tapAt - 0.35, tapAt))) * 1.6;
            for (const {half, side} of halfList) {
              half.position.set(side * broken * 7, side > 0 ? broken * 4 : -broken * 1.5, 0);
              half.rotation.set(0, 0, -side * broken * (side > 0 ? 1.1 : 0.5));
            }
            halo.material.opacity = 0.07 * (1 - broken * 0.7);
            threadList.forEach((thread, number) => {
              const end = moon.position.clone().add(thread.at);
              const way = end.clone().sub(thread.from);
              // Torn, its end flies back to the sky it hung from
              const age = local - snapList[number];
              const left = 1 - clampShare(age, 0, 0.4);
              thread.mesh.position.copy(thread.from);
              thread.mesh.quaternion.setFromUnitVectors(V(0, 1, 0), way.clone().normalize());
              const thin = local > 2.6 && left > 0 ? 0.34 * ease(local, 2.6, 3.1) * (age < 0 ? 1 - ease(local, 3.4, snapList[number]) * 0.55 : left) : 0;
              thread.mesh.scale.set(thin, way.length() * (age < 0 ? 1 : left * 0.6), thin);
              thread.mesh.visible = thin > 0;
              thread.spark.visible = age > 0 && age < 0.4;
              thread.spark.position.copy(end);
              thread.spark.scale.setScalar(2.5 + age * 14);
              thread.spark.material.opacity = Math.max(0, 0.8 - age * 2.2);
            });
            const pour = ease(local, tapAt, tapAt + 0.7);
            stream.visible = local > tapAt;
            stream.position.set(0, moon.position.y - 1, 0);
            stream.scale.set(2.6 * (1 - ease(local, 9.5, 11.6) * 0.6), Math.max(0.01, pour * (moon.position.y - 1.2)), 2.6 * (1 - ease(local, 9.5, 11.6) * 0.6));
            pool.visible = local > tapAt + 0.55;
            uniforms.reach.value = ease(local, tapAt + 0.5, tapAt + 4.6) * 40;
            drops.lay(local);
          }};
}

const clampShare = (value, from, to) => Math.min(1, Math.max(0, (value - from) / (to - from)));

export function buildSugarEvent(kit) {
  const {random, isTall} = kit;
  const bites = buildBites();
  const lamp = {value: 0.5};
  const pantry = buildPantry(bites, lamp);
  const tableware = buildTableware(bites);
  const group = new THREE.Group();
  group.add(buildPlate(18, tableware, {rim: "gold", glaze: "cobalt"}));
  for (let number = 0; number < 9; number += 1) {
    const turn = number / 9 * TURN + 0.2;
    const tower = buildTower(pantry, random, {radius: 1.6 + random() * 1.4, tiers: 1 + number % 3, high: 2.2 + random()});
    tower.position.set(Math.cos(turn) * (number % 2 ? 12 : 8), 0.25, Math.sin(turn) * (number % 2 ? 11 : 7));
    group.add(tower);
  }
  group.userData = {pantry, tableware};
  addSideDishes(kit, group, 24);
  const radius = 78;
  const hitAt = 3.0;
  const impact = V(0.06, 0.55, -0.83).normalize();
  const seedList = [impact.clone()];
  for (let number = 0; number < 6; number += 1) seedList.push(impact.clone().add(V(Math.cos(number) * 0.22, Math.sin(number) * 0.22, 0)).normalize());
  while (seedList.length < 56) {
    const turn = random() * TURN;
    const up = random() * 1.05 - 0.05;
    seedList.push(V(Math.cos(turn) * Math.sqrt(Math.max(0, 1 - up * up)), up, Math.sin(turn) * Math.sqrt(Math.max(0, 1 - up * up))));
  }
  // The dome of burnt sugar, broken into plates along the same lines the cracks are drawn on
  const whole = new THREE.IcosahedronGeometry(radius, 26);
  const all = whole.attributes.position.array;
  const partList = seedList.map(() => []);
  const middle = V(0, 0, 0);
  for (let face = 0; face < all.length; face += 9) {
    middle.set(all[face] + all[face + 3] + all[face + 6], all[face + 1] + all[face + 4] + all[face + 7], all[face + 2] + all[face + 5] + all[face + 8]).normalize();
    if (middle.y < -0.08) continue;
    let best = 0;
    let near = -2;
    seedList.forEach((seed, number) => {
      const dot = seed.dot(middle);
      if (dot > near) { near = dot; best = number; }
    });
    for (let i = 0; i < 9; i += 1) partList[best].push(all[face + i]);
  }
  const shared = {time: {value: 0}, crack: {value: 0}, seeds: {value: seedList}, impact: {value: impact}, glow: {value: 0}};
  const sugar = new THREE.ShaderMaterial({uniforms: shared, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vWay, vSeen; void main() { vWay = position; vec4 w = modelMatrix * vec4(position, 1.0); vSeen = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float time, crack, glow; uniform vec3 seeds[56], impact; varying vec3 vWay, vSeen;
      ${NOISE}
      void main() {
        vec3 way = normalize(vWay);
        float one = -2.0, two = -2.0;
        for (int i = 0; i < 56; i++) { float d = dot(way, seeds[i]); if (d > one) { two = one; one = d; } else if (d > two) two = d; }
        float edge = (one - two) * 40.0 + (noise3(way * 22.0) - 0.5) * 0.5;
        float burnt = noise3(way * 5.0 + vec3(time * 0.03)) * 0.65 + noise3(way * 13.0) * 0.35;
        vec3 colour = mix(vec3(1.35, 0.62, 0.05), vec3(0.3, 0.055, 0.0), smoothstep(0.36, 0.68, burnt));
        vec3 cell = way * 17.0; vec3 id = floor(cell);
        float size = 0.18 + hash3(id) * 0.3;
        float inBubble = length(fract(cell) - 0.5) / size;
        float bubble = step(0.55, hash3(id.zxy)) * (1.0 - smoothstep(0.85, 1.0, inBubble));
        colour = mix(colour, colour * 0.55 + vec3(1.3, 0.8, 0.2) * smoothstep(0.5, 1.0, inBubble), bubble);
        float spot = step(0.55, hash3(id.zxy)) * smoothstep(0.3, 0.0, length(fract(cell) - vec3(0.35, 0.65, 0.4)) / size);
        colour += vec3(2.0, 1.6, 0.9) * spot + vec3(0.4, 0.2, 0.02) * pow(noise3(way * 40.0), 4.0);
        float run = acos(clamp(dot(way, impact), -1.0, 1.0));
        float open = 1.0 - smoothstep(crack - 0.12, crack, run + (noise3(way * 9.0) - 0.5) * 0.25);
        float line = (1.0 - smoothstep(0.06, 0.2, edge)) * open;
        float spoke = (1.0 - smoothstep(0.0, 0.05, abs(noise3(way * 7.0) - 0.5))) * open * (1.0 - smoothstep(0.1, 0.9, run));
        colour = mix(colour, vec3(1.5, 0.95, 1.8), max(line, spoke * 0.8));
        colour *= 0.85 + glow * 0.4;
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const plateList = partList.map((list, number) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    geometry.computeBoundingBox();
    const centre = geometry.boundingBox.getCenter(V(0, 0, 0));
    geometry.translate(-centre.x, -centre.y, -centre.z);
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: shared, side: THREE.DoubleSide, fragmentShader: sugar.fragmentShader,
      vertexShader: "uniform vec3 home; varying vec3 vWay, vSeen; void main() { vWay = position + home; vec4 w = modelMatrix * vec4(position, 1.0); vSeen = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }"}));
    mesh.material.uniforms = {...shared, home: {value: centre.clone()}};
    mesh.frustumCulled = false;
    group.add(mesh);
    const run = seedList[number].angleTo(impact);
    // The plates near the blow fall first and come down on the table's far side; the rest follow outward
    // The whole dome comes down, the plates by the blow first and the last ones near the end
    const falls = true;
    const flat = Math.hypot(centre.x, centre.z) || 1;
    // A plate from the eye's side of the dome falls far out, past where the eye stands
    const landing = centre.z > -12 ? 70 + random() * 14 : 30 + random() * 24;
    return {mesh, centre, falls, at: hitAt + 0.3 + Math.pow(run / Math.PI, 0.75) * 6 + random() * 0.6,landX: centre.x / flat * landing, landZ: centre.z / flat * landing,
            spin: V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(2.4)};
  });
  // What the plates shatter into
  const shardEach = 14;
  // A shard is the same burnt sugar: mottled, full of bubbles, bright where it is thin
  const shardMaterial = new THREE.ShaderMaterial({side: THREE.DoubleSide,
    vertexShader: "varying vec3 vLocal, vWorld; varying vec3 vSide; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vLocal = position * 2.0 + vec3(float(gl_InstanceID) * 1.7); vWorld = w.xyz; vSide = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vLocal, vWorld, vSide;
      ${NOISE}
      void main() {
        float burnt = noise3(vLocal * 1.3) * 0.65 + noise3(vLocal * 3.7) * 0.35;
        vec3 colour = mix(vec3(1.0, 0.48, 0.04), vec3(0.22, 0.045, 0.0), smoothstep(0.38, 0.66, burnt));
        vec3 cell = vLocal * 2.6; float ball = length(fract(cell) - 0.5) / (0.18 + hash3(floor(cell)) * 0.3);
        colour += vec3(0.9, 0.55, 0.15) * step(0.5, hash3(floor(cell).zxy)) * smoothstep(0.6, 1.0, ball) * (1.0 - smoothstep(1.0, 1.1, ball));
        vec3 v = normalize(cameraPosition - vWorld);
        vec3 n = normalize(vSide) * (gl_FrontFacing ? 1.0 : -1.0);
        colour *= 0.45 + abs(dot(n, normalize(vec3(-0.5, 0.8, 0.3)))) * 0.75;
        colour += vec3(1.4, 1.0, 0.7) * pow(max(dot(reflect(-v, n), normalize(vec3(-0.4, 0.6, -0.6))), 0.0), 12.0);
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const falling = plateList.filter((plate) => plate.falls);
  const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1).scale(1.5, 0.35, 1), shardMaterial, falling.length * shardEach);
  shards.frustumCulled = false;
  group.add(shards);
  const shardList = falling.flatMap((plate) => Array.from({length: shardEach}, () => {
    const turn = random() * TURN;
    return {plate, turn, speed: 3 + random() * 11, up: 4 + random() * 12, size: 0.35 + Math.pow(random(), 2) * 1.9, spin: random() * 7};
  }));
  const fallTime = 2.1;
  const spoonPivot = new THREE.Group();
  const spoon = buildSpoon(tableware.silver);
  spoon.position.set(0, -0.25, 11.9);
  spoonPivot.add(spoon);
  spoonPivot.scale.setScalar(4.6);
  group.add(spoonPivot);
  const burst = new THREE.Sprite(new THREE.SpriteMaterial({map: kit.soft, color: 0xffe8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  burst.position.copy(impact).multiplyScalar(radius - 3);
  group.add(burst);
  // Grains of sugar that drift down and flash, from the blow to the end
  const grainCount = 700;
  const grains = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.6, 0.9)}), grainCount);
  grains.frustumCulled = false;
  group.add(grains);
  const grainList = Array.from({length: grainCount}, () => ({x: (random() - 0.5) * 90, z: (random() - 0.6) * 80, phase: random(), speed: 0.06 + random() * 0.09, size: 0.07 + Math.pow(random(), 3) * 0.3}));
  const towerList = group.children.filter((one) => one.userData.top !== undefined);
  const spot = new THREE.Object3D();
  // One plate of the sky that the eye flies with: it falls among the cakes and shatters there
  const [dropFrom, dropTo] = [4.5, 9.2];
  const hero = new THREE.Group();
  const cap = new THREE.SphereGeometry(16, 64, 20, 0, TURN, 0, 0.5).translate(0, -15, 0);
  const rimList = cap.attributes.position;
  for (let i = 0; i < rimList.count; i += 1) {
    const [x, z] = [rimList.getX(i), rimList.getZ(i)];
    const around = Math.atan2(z, x);
    const ragged = 1 + (Math.sin(around * 5) * 0.14 + Math.sin(around * 13 + 1) * 0.08) * Math.pow(Math.hypot(x, z) / 7.7, 3);
    rimList.setXYZ(i, x * ragged, rimList.getY(i), z * ragged);
  }
  const skin = new THREE.ShaderMaterial({side: THREE.DoubleSide, fragmentShader: sugar.fragmentShader,
    vertexShader: "uniform vec3 home; varying vec3 vWay, vSeen; void main() { vWay = position * 2.6 + home; vec4 w = modelMatrix * vec4(position, 1.0); vSeen = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }"});
  skin.uniforms = {...shared, crack: {value: 0}, glow: {value: 0}, home: {value: V(-30, 45, -50)}};
  add(hero, cap, skin);
  const rimGlow = add(hero, new THREE.TorusGeometry(7.7, 0.11, 8, 120), new THREE.MeshBasicMaterial({color: new THREE.Color(1.15, 0.7, 0.45)}), 0, -0.96, 0, {turnX: Math.PI / 2});
  rimGlow.castShadow = false;
  const bubbleMaterial = new THREE.MeshPhysicalMaterial({color: 0xffa018, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.75, emissive: 0x803400});
  const ball = new THREE.SphereGeometry(1, 20, 14);
  for (let number = 0; number < 90; number += 1) {
    const turn = random() * TURN;
    const out = Math.sqrt(random()) * 7;
    const size = 0.14 + Math.pow(random(), 3) * 0.85;
    add(hero, ball, bubbleMaterial, Math.cos(turn) * out, Math.sqrt(256 - out * out) - 15 - size * 0.55, Math.sin(turn) * out, {scale: [size, size * 0.85, size]});
  }
  group.add(hero);
  const heroAt = (local) => {
    const share = Math.min(1, Math.max(0, (local - dropFrom) / (dropTo - dropFrom)));
    return V(mix(-6, 0, share), mix(52, 5.5, Math.pow(share, 1.5)), mix(-12, 4, share));
  };
  const burstCount = 170;
  const bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1).scale(1.5, 0.4, 1), shardMaterial, burstCount);
  bits.frustumCulled = false;
  group.add(bits);
  const bitList = Array.from({length: burstCount}, () => ({turn: random() * TURN, out: Math.sqrt(random()) * 7.5, speed: 3 + random() * 9, up: 3 + random() * 12,
                                                          size: 0.2 + Math.pow(random(), 2) * 0.95, spin: random() * 7}));
  const views = [
    {at: 0, look: [0, 17, -30], eye: [6, 9, 45], fov: 52, tall: 1.15},
    {at: 2.2, cut: true, look: [1, 31, -52], eye: [-22, 24, 4], fov: 52, tall: 1.2},
    {at: 3.8, cut: true, look: [0, 26, -36], eye: [0, 11, 40], fov: 56, tall: 1.15},
  ];
  // The flight: under the falling plate, past its bubbles, down with it to the cakes, and up into the violet sky
  const fly = (local) => {
    const plate = heroAt(local);
    const along = ease(local, 5.2, 7.6);
    const eye = plate.clone().add(V(-16, -9, 14).lerp(V(7, -7, 11), along));
    const look = plate.clone().add(V(0, -0.5, 0).lerp(V(-1, -0.5, -2), along));
    const down = ease(local, 7.4, 9.1);
    eye.lerp(V(17, 10, 22), down);
    look.lerp(V(0, 3.5, 3), ease(local, 8.3, 9.2));
    const rise = ease(local, 10, 11.6);
    eye.lerp(V(9, 12, 30), rise);
    look.lerp(V(-4, 34, -40), rise);
    if (isTall) eye.sub(look).multiplyScalar(1.2).add(look);
    return {eye, look, fov: 54};
  };

  return {name: "sugar", long: 11.6, group, hitAt,
          sky: {top: 0x14003c, mid: 0x6a10c0, low: 0xff50b0, cloud: 0x9040f0, stars: 2},
          cloth: 0x8070b8, light: {key: 0xffc070, keyPower: 2.0, fill: 0xa040ff, sky: 0xc07030, ground: 0x300850, warm: 0xff9020, accent: 0xd060ff, accentAt: [0, 10, -12]},
          // Behind the shell stands the next sky: its sun, huge and warm, with its own small bite
          moment: (local) => ({gone: false, sun: 0.14 * ease(local, hitAt, hitAt + 6), flash: local > hitAt ? Math.exp(-(local - hitAt) * 6) * 0.25 : 0,
                               shake: local > hitAt ? Math.exp(-(local - hitAt) * 0.45) : 0}),
          view: (local) => (local < 5.1 ? travel(views, local, isTall, 1.2) : fly(local)),
          update(t, local) {
            bites.show(t);
            lamp.value = 0.5;
            shared.time.value = t;
            const share = Math.min(1, Math.max(0, (local - dropFrom) / (dropTo - dropFrom)));
            hero.visible = local > dropFrom && local < dropTo;
            hero.position.copy(heroAt(local));
            hero.rotation.set(Math.sin(share * Math.PI) * 0.42, share * 1.1, Math.sin(share * Math.PI) * -0.3);
            bitList.forEach((one, number) => {
              let age = local - dropTo;
              if (age <= 0) spot.scale.setScalar(0);
              else {
                const high = 5 + Math.sin(one.turn * 3) * 1.2;
                const lands = (one.up + Math.sqrt(one.up * one.up + 48 * (high - 0.5))) / 24;
                age = Math.min(age, lands);
                const reach = one.out + one.speed * age;
                spot.position.set(Math.cos(one.turn) * reach, high + one.up * age - 12 * age * age, 4 + Math.sin(one.turn) * reach);
                spot.rotation.set(age < lands ? one.spin * age * 3 : 0, one.spin, age < lands ? one.spin * age * 2 : 0.1);
                spot.scale.setScalar(one.size);
              }
              spot.updateMatrix();
              bits.setMatrixAt(number, spot.matrix);
            });
            bits.instanceMatrix.needsUpdate = true;
            shared.crack.value = local < hitAt ? 0 : 0.14 + ease(local, hitAt, hitAt + 3.2) * 3.2;
            shared.glow.value = local > hitAt ? Math.exp(-(local - hitAt) * 2) : 0;
            // The spoon draws far back, strikes with its back and springs off
            const back = ease(local, 0.2, 2.3);
            const strike = ease(local, hitAt - 0.3, hitAt);
            const off = ease(local, hitAt + 0.5, hitAt + 2.6);
            const touch = impact.clone().multiplyScalar(radius - 4);
            const far = V(-6, 16, -16);
            const bowl = V(20, -4, -30).lerp(far, back).lerp(touch, strike).lerp(V(46, 6, -40), off);
            spoonPivot.position.copy(bowl);
            spoonPivot.rotation.set(mix(-0.2, 0.55, back) - strike * 0.3, 0.55, Math.PI * 0.92, "YXZ");
            burst.scale.setScalar(local > hitAt ? 8 + (local - hitAt) * 45 : 0.01);
            burst.material.opacity = local > hitAt ? Math.max(0, 0.65 - (local - hitAt) * 1.6) : 0;
            burst.visible = burst.material.opacity > 0;
            for (const plate of plateList) {
              const age = local - plate.at;
              const {mesh, centre} = plate;
              if (!plate.falls || age <= 0) {
                mesh.visible = true;
                mesh.position.copy(centre);
                mesh.rotation.set(0, 0, 0);
              } else {
                // Slow at first, as if the time were thick
                const share = Math.min(1, age / fallTime);
                const gone = Math.pow(share, 1.7);
                mesh.visible = share < 1;
                mesh.position.set(mix(centre.x, plate.landX, share), mix(centre.y, 1.5, gone), mix(centre.z, plate.landZ, share));
                mesh.rotation.set(plate.spin.x * gone, plate.spin.y * gone, plate.spin.z * gone);
                mesh.scale.setScalar(1 - gone * 0.35);
              }
            }
            shardList.forEach((one, number) => {
              let age = local - one.plate.at - fallTime;
              if (age <= 0) spot.scale.setScalar(0);
              else {
                const lands = (one.up + Math.sqrt(one.up * one.up + 48)) / 24;
                age = Math.min(age, lands);
                spot.position.set(one.plate.landX + Math.cos(one.turn) * one.speed * age, 1.5 + one.up * age - 12 * age * age, one.plate.landZ + Math.sin(one.turn) * one.speed * age);
                spot.rotation.set(age < lands ? one.spin * age * 3 : 0, one.spin, age < lands ? one.spin * age * 2 : 0.1);
                spot.scale.setScalar(one.size);
              }
              spot.updateMatrix();
              shards.setMatrixAt(number, spot.matrix);
            });
            shards.instanceMatrix.needsUpdate = true;
            const fallen = ease(local, hitAt, hitAt + 2);
            grainList.forEach((one, number) => {
              const age = (one.phase + local * one.speed) % 1;
              spot.position.set(one.x + Math.sin(local + number) * 0.8, 44 * (1 - age), one.z);
              spot.rotation.set(local * 3 + number, local * 2, 0);
              spot.scale.setScalar(one.size * fallen * (0.3 + Math.abs(Math.sin(local * 5 + number * 1.7))));
              spot.updateMatrix();
              grains.setMatrixAt(number, spot.matrix);
            });
            grains.instanceMatrix.needsUpdate = true;
            // The towers on the table hop when a part of the sky comes down
            towerList.forEach((tower, number) => { tower.position.y = 0.25 + Math.abs(Math.sin((local - hitAt) * 5.5 + number)) * 1.3 * fallen * (0.4 + 0.6 * Math.abs(Math.sin(local * 1.4 + number * 2))); });
          }};
}

export function buildWhirlEvent(kit) {
  const {random, isTall} = kit;
  const bites = buildBites();
  const lamp = {value: 0.5};
  const pantry = buildPantry(bites, lamp);
  const tableware = buildTableware(bites);
  const group = new THREE.Group();
  // The last bite comes down through the whirl from its top to the cloth in `sweep` seconds
  const lastAt = 9.3;
  const sweep = 0.55;
  const edgeAt = (local) => mix(96, 19, ease(local, lastAt, lastAt + sweep));
  // Everything on the table: each thing has a place where it stood, and from there it is drawn round and up
  const thingList = [];
  const take = (object, out, turn, size = 1) => {
    object.scale.multiplyScalar(size);
    group.add(object);
    thingList.push({object, out, turn, size: object.scale.x, phase: random() * 7, spin: (random() - 0.5) * 3, late: clampShare(out, 4, 38) * 2.6 + random() * 0.8});
  };
  const bridge = () => {
    const one = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(Array.from({length: 9}, (_, i) => V(-5 + i * 1.25, 3 - ((i - 4) / 4) ** 2 * 3, 0)));
    for (const z of [-0.8, 0.8]) add(one, new THREE.TubeGeometry(curve, 40, 0.28, 10), pantry.crust, 0, 0, z);
    for (let i = 0; i < 8; i += 1) add(one, new THREE.BoxGeometry(1.2, 0.2, 2), pantry.crumb, -4.4 + i * 1.25, 3 - ((i - 3.5) / 4) ** 2 * 3, 0);
    return one;
  };
  const cloud = () => {
    const one = new THREE.Group();
    const puff = new THREE.SphereGeometry(1, 18, 12);
    for (let number = 0; number < 6; number += 1) add(one, puff, pantry.cream, (number - 2.5) * 0.9, Math.sin(number * 2) * 0.5, Math.cos(number * 3) * 0.6, {scale: [1.3, 1, 1.1]});
    return one;
  };
  for (let number = 0; number < 84; number += 1) {
    const kind = number % 7;
    const out = 5 + Math.pow(random(), 0.8) * 32;
    const turn = number * 2.39996;
    if (kind === 0) take(buildTower(pantry, random, {radius: 1.4 + random(), tiers: 1 + Math.floor(random() * 3), high: 2}), out, turn);
    else if (kind === 1 || kind === 2) take(buildHouse(pantry, random, {width: 1.8, depth: 1.8, height: 2 + random() * 2.5}), out, turn);
    else if (kind === 3) take(buildPlate(2 + random() * 1.1, tableware, {rim: "gold"}), out, turn);
    else if (kind === 4) take(number % 14 === 4 ? buildFork(tableware.silver) : buildSpoon(tableware.gold), out, turn, 0.8);
    else if (kind === 5) take(bridge(), out, turn, 0.8);
    else take(cloud(), out, turn, 0.55);
  }
  // Noodles of light wound up by the fork
  const noodleList = [["pink", 0], ["amber", 1.05], ["green", 2.1], ["pink", 3.15], ["amber", 4.2], ["green", 5.25]].map(([colour, phase], number) => {
    const curve = new THREE.CatmullRomCurve3(Array.from({length: 130}, (_, i) => {
      const share = i / 129;
      const turn = phase + share * 17 + number * 0.1;
      const out = 3 + (1 - share) * (1 - share) * 22 + share * 6 * Math.abs(Math.sin(share * 9 + number));
      return V(Math.cos(turn) * out, 1 + share * 34 + Math.sin(share * 23 + number) * 1.2, Math.sin(turn) * out);
    }));
    const mesh = add(group, new THREE.TubeGeometry(curve, 600, 0.42, 8), pantry.sauce[colour]);
    return {mesh, count: mesh.geometry.index.count};
  });
  const fork = new THREE.Group();
  // The great fork is warm gold that shines of itself, so that it never stands black against the night
  const tool = buildFork(buildFood(bites, "plain", {colour: 0xffd070, rough: 0.22, coat: 0.6, metal: 0.8, inside: 0x8a6a20, emissive: 0x7a4a10}));
  tool.scale.setScalar(3.4);
  tool.rotation.x = -Math.PI / 2;
  tool.position.y = 0;
  fork.add(tool);
  group.add(fork);
  const sparkCount = 420;
  const sparks = new THREE.InstancedMesh(buildCrumbGeometry(random), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.5, 0.6)}), sparkCount);
  sparks.frustumCulled = false;
  group.add(sparks);
  const sparkList = Array.from({length: sparkCount}, () => ({out: 3 + random() * 30, turn: random() * TURN, up: random(), size: 0.1 + Math.pow(random(), 3) * 0.4}));
  bites.list.push({t: 0, x: 0, y: 19, z: 0, r: 46});
  // The bite's edge: a scalloped arc of light that runs down with it, turned to the eye
  const arc = new THREE.CatmullRomCurve3(Array.from({length: 180}, (_, i) => {
    const turn = -Math.PI / 2 + (i / 179 - 0.5) * 1.55;
    const reach = 46 * (0.93 + Math.abs(Math.sin(turn * 8)) * 0.05);
    return V(Math.cos(turn) * reach, Math.sin(turn) * reach, 0);
  }));
  const blade = new THREE.Group();
  for (const [thick, colour, opacity] of [[0.3, 0xfff4d0, 1], [1.0, 0xffa830, 0.25], [2.2, 0xff6020, 0.08]]) add(blade, new THREE.TubeGeometry(arc, 360, thick, 10), buildGlow(colour, {opacity}));
  blade.rotation.y = 0.12;
  group.add(blade);
  const burstList = Array.from({length: 14}, (_, number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: kit.soft, color: 0xffd080, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending}));
    group.add(sprite);
    return {sprite, x: (number / 13 - 0.5) * 34, size: 6 + random() * 8};
  });
  // Crumbs of everything that was eaten rain down on the cloth
  const loose = buildBites();
  const rain = buildFalling(buildFood(loose, "sponge", {colour: 0xe8a048, rough: 0.8, coat: 0, emissive: 0x6a3008}),
    Array.from({length: 26}, (_, number) => ({t: lastAt + 0.08 + (1 - (number % 9) / 9) * sweep * 0.7, x: (random() - 0.5) * 30, y: 3 + (number % 9) * 3.6, z: (random() - 0.5) * 20, r: 4})),
    random, {each: 36, speed: 7, size: 1.0, floor: 0.2});
  group.add(rain);
  const spot = new THREE.Object3D();
  const views = [
    {at: 0, look: [0, 6, 0], eye: [0, 40, 58], fov: 48, tall: 1.3},
    {at: 3, look: [0, 12, 0], eye: [34, 24, 40], fov: 50, tall: 1.3},
    {at: 5.2, cut: true, look: [0, 20, 0], eye: [-28, 4, 40], fov: 56, tall: 1.3},
    {at: 7.8, look: [0, 22, 0], eye: [6, 14, 42], fov: 56, tall: 1.3},
    {at: 8.6, cut: true, look: [0, 16, 0], eye: [0, 26, 66], fov: 50, tall: 1.3},
    {at: 12, look: [0, 10, 0], eye: [8, 26, 60], fov: 48, tall: 1.3},
  ];
  // How far the whole table has turned by the second `local`: faster and faster
  const wound = (local) => 0.14 * local * local + 0.4 * local;

  return {name: "whirl", long: 11.6, group, lastAt, bites,
          sky: {top: 0x02022a, mid: 0x1c1080, low: 0x00b8c8, cloud: 0x4038c0, stars: 2.2},
          cloth: 0x4850a0, light: {key: 0xfff0ff, keyPower: 2.2, fill: 0x00e0ff, sky: 0x5060e0, ground: 0x501040, warm: 0xff60c0, accent: 0xff40a0, accentAt: [0, 14, 8]},
          moment: (local) => ({gone: false, flash: local > lastAt ? Math.exp(-(local - lastAt) * 8) * 0.3 : 0,
                               shake: local > lastAt ? Math.exp(-(local - lastAt) * 3) * 1.5 : ease(local, 3, 10) * 0.35}),
          view: (local) => travel(views, local, isTall, 1.3),
          // `biteAt`: the song's second at which the last bite falls
          update(t, local) {
            bites.list[0].t = t - local + lastAt;
            bites.list[0].y = edgeAt(local);
            bites.show(t);
            const isBiting = local > lastAt && local < lastAt + sweep + 0.5;
            blade.visible = isBiting;
            blade.position.y = edgeAt(local);
            for (const part of blade.children) part.material.opacity = [1, 0.25, 0.08][blade.children.indexOf(part)] * (1 - ease(local, lastAt + sweep, lastAt + sweep + 0.5));
            for (const {sprite, x, size} of burstList) {
              sprite.visible = isBiting;
              sprite.position.set(x, Math.max(1, edgeAt(local) - Math.sqrt(46 * 46 - x * x) * 0.96), 2);
              sprite.scale.setScalar(size);
              sprite.material.opacity = 0.35 * (1 - ease(local, lastAt + 0.3, lastAt + sweep + 0.5));
            }
            rain.lay(local);
            lamp.value = 0.8;
            const grow = ease(local, 1.2, 9);
            for (const {object, out, turn, size, phase, spin, late} of thingList) {
              const drawn = ease(local, late, late + 6);
              const angle = turn + wound(local) * (0.35 + drawn * 0.65) * (1 + 6 / (out + 4));
              const reach = mix(out, 4 + (out * 0.33) + Math.sin(phase) * 3, drawn);
              const high = 0.3 + drawn * (3 + clampShare(38 - out, 0, 34) * 22 + Math.sin(phase * 3) * 5) + Math.sin(local * 2 + phase) * drawn;
              object.position.set(Math.cos(angle) * reach, high, Math.sin(angle) * reach);
              object.rotation.set(spin * drawn * local * 0.5, -angle, spin * drawn * local * 0.3 + drawn * 0.5);
              object.scale.setScalar(size * (1 - drawn * 0.25));
              // Eaten: it goes altogether, its shadow too
              object.visible = local < lastAt + sweep;
            }
            for (const {mesh, count} of noodleList) {
              mesh.visible = local > 1.2 && local < lastAt + sweep;
              mesh.geometry.setDrawRange(0, Math.floor(count / 48 * grow) * 48);
              mesh.rotation.y = -wound(local) * 0.8;
              mesh.scale.set(1 - grow * 0.18, 1, 1 - grow * 0.18);
            }
            const comes = ease(local, 0.2, 2.2);
            const lifts = ease(local, 7, lastAt);
            fork.position.set(0, mix(62, 6, comes) + lifts * 8, 0);
            fork.rotation.y = -wound(local) * 1.1;
            fork.visible = local < lastAt + sweep;
            sparkList.forEach((one, number) => {
              const angle = one.turn + wound(local) * (1.2 + 8 / (one.out + 3));
              const flown = local > lastAt ? (local - lastAt) * 26 : 0;
              const reach = one.out * (1 - ease(local, 2, 10) * 0.55) + flown * (0.3 + one.up);
              spot.position.set(Math.cos(angle) * reach, 0.5 + one.up * 36 * grow + (local > lastAt ? (one.up - 0.5) * flown : 0), Math.sin(angle) * reach);
              spot.rotation.set(angle * 3, angle, number);
              spot.scale.setScalar(one.size * ease(local, 0.5, 2) * (1 - ease(local, lastAt + 0.3, 11.8)));
              spot.updateMatrix();
              sparks.setMatrixAt(number, spot.matrix);
            });
            sparks.instanceMatrix.needsUpdate = true;
          }};
}
