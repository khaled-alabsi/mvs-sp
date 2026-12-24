// What only some seconds show: the wall of water that runs up the great canal, the whirl in the round basin, the falling drop
// and its rings, the boat with the name, and the guests, one a view at most.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildStone, colourIn, mapByPlace, tiledRoof} from "./glassfish-city.js";
import {LIGHT_GLSL, lightUp} from "./glassfish-light.js";
import {BASIN, whirlDepth} from "./glassfish-route.js";

const {PI, sin, abs, max, exp} = Math;
const NOISE = `
  float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }`;

// The wave: a long back, a crest, and a lip that curls forward and down. `x` 0 is under the crest; it runs towards +x
export function buildWave(shared) {
  const uniforms = {now: shared.now, kick: shared.kick, glowAt: shared.glowAt, glowHue: shared.glowHue, ringAt: shared.ringAt, ringList: shared.ringList, high: {value: 1}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float now, high; varying vec3 vAt; varying vec2 vUv;
      ${NOISE}
      vec3 shape(vec2 at) {
        float u = at.x, z = (at.y - 0.5) * 120.0;
        float tall = high * (1.0 + 0.16 * sin(z * 0.13 + now * 1.7) + 0.1 * sin(z * 0.31 - now * 2.3)) * (1.0 - smoothstep(34.0, 60.0, abs(z)) * 0.75);
        float x, y;
        if (u < 0.55) {
          float s = u / 0.55;
          x = -(1.0 - s) * tall * 2.2; y = tall * pow(s, 2.4);
        } else {
          float angle = (u - 0.55) / 0.45 * 3.7;
          float round_ = tall * 0.34 * (1.0 - (u - 0.55) * 0.55);
          x = sin(angle) * round_; y = tall - round_ * (1.0 - cos(angle));
        }
        x += (grain(vec2(z * 0.17, u * 7.0 - now * 1.8)) - 0.5) * 2.4 + sin(z * 0.07 + now) * 2.0;
        y += (grain(vec2(z * 0.5, u * 13.0 - now * 3.0)) - 0.5) * 1.2 * smoothstep(0.5, 0.9, u);
        return vec3(x, y - 0.2, z);
      }
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(shape(uv), 1.0);
        vAt = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float now, kick; varying vec3 vAt; varying vec2 vUv;
      ${NOISE}
      ${LIGHT_GLSL}
      void main() {
        vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)) + vec3(1e-5));
        vec3 view = normalize(cameraPosition - vAt);
        float facing = clamp(abs(dot(n, view)), 0.0, 1.0);
        float rim = pow(1.0 - facing, 2.0);
        float z = vAt.z;
        float streak = pow(grain(vec2(z * 1.7, vUv.x * 9.0 - now * 2.6)) * 0.6 + grain(vec2(z * 5.0, vUv.x * 30.0 - now * 7.0)) * 0.4, 3.0);
        float lip = smoothstep(0.88, 1.0, vUv.x + (grain(vec2(z * 0.9, now * 3.0)) - 0.5) * 0.14) + smoothstep(0.5, 0.56, vUv.x) * smoothstep(0.66, 0.57, vUv.x) * 0.45;
        float torn = smoothstep(0.45, 0.75, grain(vec2(z * 2.4 + now, vUv.x * 40.0 - now * 9.0)));
        vec3 light = shoalLight(vAt, n);
        vec3 colour = mix(vec3(0.004, 0.05, 0.075), vec3(0.03, 0.22, 0.28), smoothstep(0.1, 0.62, vUv.x)) + vec3(0.12, 0.3, 0.45) * rim
                    + vec3(0.3, 0.55, 0.7) * streak * 0.9 + light * (0.7 + streak * 2.0) + vec3(0.55, 0.75, 0.85) * lip * (0.35 + torn);
        float cover = clamp(0.3 + rim * 0.45 + streak * 0.4 + lip * torn * 0.7, 0.0, 0.92) * smoothstep(0.0, 0.14, vUv.x);
        gl_FragColor = vec4(colour * (0.82 + kick * 0.18), cover);
      }`});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 130, 150), material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {mesh, uniforms};
}

// The whirl: the basin's face drawn down as deep as a tower, with arms of foam that run into it
export function buildWhirl(shared) {
  const uniforms = {now: shared.now, kick: shared.kick, glowAt: shared.glowAt, glowHue: shared.glowHue, ringAt: shared.ringAt, ringList: shared.ringList,
                    violet: shared.violet, deep: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, side: THREE.DoubleSide,
    vertexShader: `uniform float deep, now; varying vec3 vAt; varying vec2 vFlat;
      void main() {
        float r = length(position.xz);
        float share = clamp(1.0 - r / ${BASIN}.0, 0.0, 1.0);
        float angle = atan(position.z, position.x);
        // ridges of water run down the walls, and the rim heaves before it goes over
        float ripple = (sin(r * 1.3 + angle * 3.0 - now * 7.0) * 0.55 + sin(r * 0.55 - angle * 7.0 + now * 9.0) * 0.3) * smoothstep(0.0, 0.3, share) * step(0.001, deep);
        float rim = exp(-pow((r - ${BASIN - 3}.0) / 1.7, 2.0)) * (0.45 + 0.25 * sin(angle * 11.0 - now * 5.0) + 0.18 * sin(angle * 29.0 + now * 8.0));
        vec3 place = vec3(position.x, -deep * pow(share, 1.7) * 1.25 + ripple + rim * min(1.0, deep * 0.2), position.z);
        vFlat = position.xz;
        vec4 world = modelMatrix * vec4(place, 1.0);
        vAt = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float now, kick, violet, deep; varying vec3 vAt; varying vec2 vFlat;
      ${NOISE}
      ${LIGHT_GLSL}
      void main() {
        // worked out per pixel: handed over from the corners, the angle jumps a whole turn along one line and draws a seam
        float r = length(vFlat), angle = atan(vFlat.y, vFlat.x);
        float swirl = angle + log(r + 1.0) * 3.2 - now * 4.5;
        float arm = pow(0.5 + 0.5 * sin(swirl * 5.0), 3.0);
        float fine = grain(vec2(cos(swirl), sin(swirl)) * 7.0 + r * 0.9);
        float foam = smoothstep(0.45, 0.85, arm * 0.55 + fine * 0.6) * smoothstep(1.0, 4.0, r);
        vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)) + vec3(1e-5));
        vec3 view = normalize(cameraPosition - vAt);
        float rim = pow(1.0 - clamp(abs(dot(n, view)), 0.0, 1.0), 3.0);
        vec3 light = shoalLight(vAt, vec3(0.0, 1.0, 0.0));
        float inward = smoothstep(${BASIN}.0, 2.0, r);
        vec3 hue = mix(mix(vec3(1.0, 0.1, 0.18), vec3(0.12, 0.36, 1.0), smoothstep(-0.3, 0.3, sin(swirl * 2.0))), vec3(0.55, 0.18, 1.0), violet);
        vec3 colour = vec3(0.003, 0.03, 0.045) + vec3(0.06, 0.16, 0.26) * rim + light * (0.05 + foam * 0.2) + vec3(0.25, 0.45, 0.55) * foam * 0.5
                    + hue * arm * inward * inward * (0.26 + kick * 0.5) * min(1.0, deep * 0.12);
        colour += ringLight(vAt) * 0.35;
        // the walls go dark as they go down, so the funnel has its depth; steps of water catch the light on their backs
        float down = clamp(-vAt.y / 20.0, 0.0, 1.0);
        float step_ = pow(0.5 + 0.5 * sin(vAt.y * 2.2 + angle * 2.0 + now * 6.0), 5.0);
        colour = colour * (1.0 - down * 0.62) + vec3(0.1, 0.3, 0.42) * step_ * down * 0.5;
        // at the bottom the light gathers
        colour += mix(vec3(0.5, 0.2, 1.0), vec3(1.0), 0.25) * exp(-r * r * 0.14) * (0.45 + kick) * min(1.0, deep * 0.1);
        // broken water on the rim, thinning into the basin's face
        float froth = grain(vec2(angle * 46.0 - now * 18.0 + grain(vec2(angle * 9.0, r)) * 3.0, r * 3.1)) * 0.55 + grain(vec2(angle * 120.0 - now * 30.0, r * 8.0)) * 0.45;
        float rimFoam = exp(-pow((r - ${BASIN - 3}.0) / 1.5, 2.0)) * smoothstep(0.45, 0.8, froth);
        colour = mix(colour, vec3(0.45, 0.66, 0.75), rimFoam * 0.65);
        gl_FragColor = vec4(colour, 0.96 * (1.0 - smoothstep(${BASIN - 2.5}, ${BASIN}.0, r)));
      }`});
  const geometry = new THREE.RingGeometry(0.05, BASIN, 180, 90).rotateX(-PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.visible = false;
  // the rings are spread closer to the middle, where the face is steep
  const place = geometry.attributes.position;
  for (let index = 0; index < place.count; index += 1) {
    const r = Math.hypot(place.getX(index), place.getZ(index));
    const eased = BASIN * Math.pow(r / BASIN, 1.5);
    place.setXYZ(index, (place.getX(index) / r) * eased, 0, (place.getZ(index) / r) * eased);
  }
  return {mesh, uniforms, depthAt: whirlDepth};
}

// A drop on its way down; the rings it leaves are waves in the water itself. `show(age)` is the seconds since it was let go
export function buildDrop(shared) {
  const group = new THREE.Group();
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12).scale(1, 2.2, 1), new THREE.MeshBasicMaterial({color: 0x9ac4e8, transparent: true, opacity: 0.9}));
  group.add(drop);
  const show = (age) => {
    drop.visible = age < 0.55;
    drop.position.y = max(0, 3.2 - 10.5 * age * age);
  };
  return {group, show};
}

// The gate that the flood breaks: two tall doors of timber and iron between stone posts. `show(age, half)` is the seconds since
// the water struck them
export function buildGate(shared, random) {
  const group = new THREE.Group();
  const wood = lightUp(new THREE.MeshStandardMaterial({color: 0x6a4630, roughness: 0.7, emissive: 0x100806}), shared);
  const iron = lightUp(new THREE.MeshStandardMaterial({color: 0x59606c, roughness: 0.45, metalness: 0.5}), shared);
  const stone = lightUp(new THREE.MeshStandardMaterial({color: 0xb0a89a, roughness: 0.9, emissive: 0x0a0c14}), shared);
  const doors = [-1, 1].map((side) => {
    const door = new THREE.Group();
    const planks = Array.from({length: 9}, (_, index) => new THREE.BoxGeometry(0.5 - (index % 2) * 0.2, 8.4 + sin((index / 8) * PI * 0.5) * 2, 0.96).translate(0, 3.4, -side * (0.62 + index * 1.2)));
    const bands = [0.8, 3.6, 6.4].map((y) => new THREE.BoxGeometry(0.72, 0.34, 10.9).translate(0, y, -side * 5.45));
    door.add(new THREE.Mesh(mergeGeometries(planks), wood), new THREE.Mesh(mergeGeometries(bands), iron));
    door.position.z = side * 11;
    const pillar = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(2.2, 17, 2.2).translate(0, 1.5, side * 12.2), new THREE.BoxGeometry(2.8, 0.7, 2.8).translate(0, 10.2, side * 12.2)]), stone);
    group.add(door, pillar);
    return door;
  });
  const flying = Array.from({length: 34}, () => {
    // broad short boards: long thin ones lie over one another like crosses
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1 + random(), 1 + random() * 0.6), wood);
    plank.userData = {from: [0, random() * 9, (random() - 0.5) * 18], way: [6 + random() * 26, 4 + random() * 18, (random() - 0.5) * 22], turn: [random() * 9, random() * 9, random() * 9]};
    group.add(plank);
    return plank;
  });
  const show = (age) => {
    const open = max(0, age);
    doors.forEach((door, index) => {
      door.rotation.y = (index ? 1 : -1) * Math.min(1.75, open * open * 9 + 0.05 * sin(age * 40) * (age < 0 ? 1 : 0));
      door.rotation.z = -Math.min(0.55, open * 0.5);
    });
    for (const plank of flying) {
      const {from, way, turn} = plank.userData;
      plank.visible = age > 0 && age < 3;
      plank.position.set(from[0] + way[0] * open, from[1] + way[1] * open - 7 * open * open, from[2] + way[2] * open);
      plank.rotation.set(turn[0] * open, turn[1] * open, turn[2] * open);
    }
  };
  return {group, show};
}

// What the wave has taken with it, tumbling inside: houses with lit windows, bells and boats. `show(t, high)`
export function buildWreck(shared, random) {
  const group = new THREE.Group();
  const lit = () => lightUp(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.7, emissive: 0x1c2030}), shared);
  const windows = new THREE.MeshBasicMaterial({color: 0xffb850});
  const houseShape = mergeGeometries([painted(new THREE.BoxGeometry(3.2, 3.4, 2.8), 0xd0b8a0),
    painted(new THREE.ConeGeometry(2.6, 2, 4).rotateY(PI / 4).translate(0, 2.7, 0), 0xb0523c), painted(new THREE.BoxGeometry(0.5, 1.4, 0.5).translate(0.9, 2.8, 0), 0xa89888)]);
  const paneShape = mergeGeometries([-0.8, 0.8].flatMap((x) => [-0.7, 0.8].map((y) => new THREE.BoxGeometry(0.6, 0.8, 2.86).translate(x, y, 0))));
  const bellProfile = [[1.15, 0], [0.95, 0.25], [0.78, 0.8], [0.68, 1.5], [0.45, 1.95], [0.05, 2.1]].map(([r, y]) => new THREE.Vector2(r, y));
  const bellShape = painted(new THREE.LatheGeometry(bellProfile, 20).translate(0, -1, 0), 0xd8a848);
  const boatShape = mergeGeometries([painted(new THREE.SphereGeometry(1, 20, 10, 0, PI * 2, PI / 2, PI / 2).scale(2.6, 0.95, 1), 0x9a6440),
    painted(new THREE.CylinderGeometry(1, 1, 0.14, 20).scale(2.55, 1, 0.97), 0x86603e), painted(new THREE.CylinderGeometry(0.07, 0.1, 3, 6).translate(0.5, 1.5, 0), 0x7a5236)]);
  const items = Array.from({length: 18}, (_, index) => {
    const kind = index % 3;
    const item = new THREE.Mesh([houseShape, bellShape, boatShape][kind], lit());
    if (kind === 0) item.add(new THREE.Mesh(paneShape, windows));
    item.userData = {z: -30 + index * 3.5 + random() * 2, at: random(), spin: [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1], pace: 0.25 + random() * 0.3};
    item.scale.setScalar(kind === 1 ? 1.2 : 1);
    group.add(item);
    return item;
  });
  // they ride up the face of the wave and over
  const show = (t, high) => {
    for (const item of items) {
      const {z, at, spin, pace} = item.userData;
      const ride = (at + t * pace) % 1;
      item.position.set(-(1 - ride) * high * 0.9 - 0.4, high * Math.pow(ride, 1.6) * 0.9 + 1, z);
      item.rotation.set(t * spin[0] * 2 + at * 6, t * spin[1], t * spin[2] * 2);
    }
  };
  return {group, show};
}

// A house front with one tall window standing open, which the flying shoal goes through, and the lens after it
export function buildWindow(shared, random) {
  const group = new THREE.Group();
  const plaster = buildStone(random, {block: 190, course: 128, base: 206, spread: 12, joint: 190, spots: 260, strength: 0.08});
  const stone = lightUp(new THREE.MeshStandardMaterial({color: 0xc0a39a, map: plaster, roughness: 0.9, emissive: 0x0c0e1a}), shared);
  const trim =lightUp(new THREE.MeshStandardMaterial({color: 0xe0d6c4, roughness: 0.8, emissive: 0x1a1a26}), shared);
  const green = lightUp(new THREE.MeshStandardMaterial({color: 0x3a7070, roughness: 0.7, emissive: 0x081416}), shared);
  const slab = (material, wide, tall, deep, x, y) => {
    const geometry = new THREE.BoxGeometry(wide, tall, deep).translate(x, y, 0);
    const mesh = new THREE.Mesh(material === stone ? mapByPlace(geometry) : geometry, material);
    group.add(mesh);
    return mesh;
  };
  // the wall round a hole 8 wide and 9 high, its middle at the origin
  for (const side of [-1, 1]) {
    slab(stone, 5, 24, 1.2, side * 6.5, -3);
    slab(trim, 0.7, 9.6, 1.6, side * 4.3, 0);
    slab(trim, 10, 0.5, 1.5, side * 4, side * 7.2);
    const shutter = new THREE.Group();
    for (let lath = 0; lath < 16; lath += 1) shutter.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.14).translate(-side * 1.75, -4.1 + lath * 0.55, 0), green));
    shutter.position.set(side * 4.6, 0, 0.9);
    shutter.rotation.y = side * 2.2;
    group.add(shutter);
  }
  slab(stone, 8, 7.5, 1.2, 0, 8.25);
  slab(stone, 8, 10.5, 1.2, 0, -9.75);
  slab(trim, 9.6, 0.6, 2, 0, -4.8);
  slab(trim, 9.6, 0.6, 1.8, 0, 4.8);
  // the windows of the house round the open one, some lit and some dark, each with its frame, sill and shutters
  const warm = new THREE.MeshBasicMaterial({color: 0xc88a44});
  const dark = new THREE.MeshBasicMaterial({color: 0x141c30});
  [[-6.5, -10, 1], [6.5, -10, 0], [-2.4, -10, 0], [2.4, -10, 1], [-6.6, -0.8, 0], [6.6, -0.8, 1], [-6.5, 9.4, 0], [-2.2, 9.4, 1], [2.2, 9.4, 0], [6.5, 9.4, 1]]
    .forEach(([x, y, lit]) => {
      slab(trim, 1.9, 2.7, 1.3, x, y);
      slab(lit ? warm : dark, 1.4, 2.2, 1.4, x, y);
      slab(trim, 1.4, 0.1, 1.46, x, y + 0.35);
      slab(trim, 2.3, 0.24, 1.8, x, y - 1.45);
      for (const side of [-1, 1]) slab(green, 0.62, 2.3, 1.42, x + side * 1.28, y);
    });
  // cornices between the floors and under the roof, a plinth, corner stones, the tiled roof and its chimneys
  slab(trim, 18.4, 0.4, 1.7, 0, -7.4);
  slab(trim, 18.4, 0.35, 1.6, 0, 7.6);
  slab(trim, 19, 0.6, 2.2, 0, 11.8);
  for (let x = -8.6; x <= 8.7; x += 0.8) slab(trim, 0.3, 0.3, 1.9, x, 11.35);
  slab(trim, 18.6, 1, 1.7, 0, -14.6);
  for (const side of [-1, 1]) for (let y = -13.6; y < 11; y += 1.3) slab(trim, floorMod(y, 2.6) < 1.3 ? 1 : 0.7, 0.8, 1.4, side * 8.8, y);
  const roofList = [];
  tiledRoof(roofList, 18, 3.4, 12, 3.2, 0, 0x9a4e3c, 8);
  for (const x of [-6, 5]) roofList.push(colourIn(new THREE.BoxGeometry(1, 3, 0.9).translate(x, 14.6, -0.3), 0x9a8078),
                                         colourIn(new THREE.BoxGeometry(1.3, 0.3, 1.2).translate(x, 16.1, -0.3), 0x6a6258));
  const tiles = lightUp(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.8, emissive: 0x0a0c16}), shared);
  group.add(new THREE.Mesh(mergeGeometries(roofList), tiles));
  return group;
}
const floorMod = (value, step) => ((value % step) + step) % step;

// Boats that the whirl has caught, going round and down its walls. `show(t, u)`
export function buildCaught(shared) {
  const group = new THREE.Group();
  const shape = mergeGeometries([painted(new THREE.SphereGeometry(1, 20, 10, 0, PI * 2, PI / 2, PI / 2).scale(2.4, 0.9, 0.95), 0xa86c44),
    painted(new THREE.CylinderGeometry(1, 1, 0.14, 20).scale(2.34, 1, 0.92), 0x7a5438),
    painted(new THREE.TorusGeometry(1, 0.06, 6, 28).rotateX(PI / 2).scale(2.4, 1.6, 0.95).translate(0, 0.08, 0), 0xc8a060),
    painted(new THREE.BoxGeometry(0.3, 0.12, 1.7).translate(-0.8, 0.16, 0), 0xb08858), painted(new THREE.BoxGeometry(0.3, 0.12, 1.6).translate(0.9, 0.16, 0), 0xb08858), painted(new THREE.CylinderGeometry(0.07, 0.1, 2.6, 6).rotateZ(0.5).translate(0.2, 1.1, 0), 0x7a5236)]);
  const skin = lightUp(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.7, emissive: 0x10141e}), shared);
  const boats = Array.from({length: 5}, () => new THREE.Mesh(shape, skin));
  group.add(...boats);
  const show = (t, u) => {
    boats.forEach((boat, index) => {
      const radius = 19 - ((u * 1.3 + index / 5) % 1) * 11;
      const angle = t * (26 / radius) + index * 1.9;
      const slope = (whirlDepth(radius + 1, u) - whirlDepth(radius - 1, u)) / 2;
      boat.position.set(Math.cos(angle) * radius, whirlDepth(radius, u) + 0.9, sin(angle) * radius);
      boat.rotation.set(0, -angle - PI / 2, 0);
      boat.rotateX(-Math.atan(slope) * 0.8);
      boat.rotateZ(sin(t * 3 + index) * 0.15);
    });
  };
  return {group, show};
}

function painted(geometry, value) {
  const colour = new THREE.Color(value);
  const list = new Float32Array(geometry.attributes.position.count * 3);
  for (let index = 0; index < list.length; index += 3) list.set([colour.r, colour.g, colour.b], index);
  geometry.setAttribute("color", new THREE.BufferAttribute(list, 3));
  geometry.deleteAttribute("uv");
  return geometry.index ? geometry.toNonIndexed() : geometry;
}
const ball = (rx, ry, rz, x, y, z, colour, turnZ = 0) => painted(new THREE.SphereGeometry(1, 18, 14).scale(rx, ry, rz).rotateZ(turnZ).translate(x, y, z), colour);
const tube = (points, radius, colour, segments = 24) => painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, 8), colour);

// An old boat with a tall bow, the name on it in worn paint
export function buildNameBoat(shared, random) {
  const group = new THREE.Group();
  const hull = new THREE.SphereGeometry(1, 60, 24, 0, PI * 2, PI / 2, PI / 2);
  const place = hull.attributes.position;
  for (let index = 0; index < place.count; index += 1) {
    const [x, y, z] = [place.getX(index), place.getY(index), place.getZ(index)];
    const fine = 1 - 0.55 * Math.pow(abs(x), 3);
    place.setXYZ(index, x * 7, y * 2.3 + Math.pow(abs(x), 3) * (x > 0 ? 2 : 1.1), z * 2.1 * fine);
  }
  hull.computeVertexNormals();
  const wood = lightUp(new THREE.MeshStandardMaterial({color: 0x4a3226, roughness: 0.65, side: THREE.DoubleSide}), shared);
  group.add(new THREE.Mesh(hull, wood));
  const trim = lightUp(new THREE.MeshStandardMaterial({color: 0xb0905a, roughness: 0.4, metalness: 0.4}), shared);
  for (const side of [-1, 1]) {
    const rail = new THREE.CatmullRomCurve3(Array.from({length: 13}, (_, index) => {
      const x = index / 6 - 1;
      return new THREE.Vector3(x * 7, Math.pow(abs(x), 3) * (x > 0 ? 2 : 1.1) + 0.03, side * 2.1 * (1 - 0.55 * Math.pow(abs(x), 3)) * Math.sqrt(max(0, 1 - x * x)));
    }));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 60, 0.11, 8), trim));
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const paint = canvas.getContext("2d");
  paint.font = "bold 170px Arial, Helvetica, sans-serif";                 // no serifs: a serif I reads as a J on the curved bow
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillStyle = "#e8dcc0";
  paint.fillText("PJ ABSI", 512, 134);
  paint.globalCompositeOperation = "destination-out";
  for (let flake = 0; flake < 2600; flake += 1) {
    paint.globalAlpha = random() * 0.8;
    paint.fillRect(random() * 1024, random() * 256, 1 + random() * random() * 14, 1 + random() * 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const lettering = new THREE.MeshStandardMaterial({map: texture, transparent: true, depthWrite: false, roughness: 0.8, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.28});
  for (const side of [-1, 1]) {
    // the board of letters follows the curve of the hull near the bow
    const board = new THREE.PlaneGeometry(4.4, 1.1, 30, 4);
    const at = board.attributes.position;
    for (let index = 0; index < at.count; index += 1) {
      const x = side * at.getX(index) + 3.1;
      const y = at.getY(index) - 0.55;
      const u = x / 7;
      const top = Math.pow(abs(u), 3) * 2;
      const deep = Math.min(0.999, max(0, (top - y) / 2.3));
      const z = 2.1 * (1 - 0.55 * Math.pow(abs(u), 3)) * Math.sqrt(max(0, 1 - u * u - deep * deep));
      at.setXYZ(index, x, y + (top - 0.35) * 0.5, side * (z + 0.07));
    }
    board.computeVertexNormals();
    group.add(new THREE.Mesh(board, lettering));
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 7, 8).translate(0, 3.2, 0), wood);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({color: 0xffb860}));
  lamp.position.set(6.9, 2.45, 0);
  group.add(mast, lamp);
  return group;
}

// A tube that goes from `from` thick at its first point to `to` thick at its last, or as thick as `radius(share)` says along it
function taper(points, from, to, colour, segments = 36, radius = null) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geometry = new THREE.TubeGeometry(curve, segments, from, 8);
  const place = geometry.attributes.position;
  const point = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring += 1) {
    const middle = curve.getPointAt(ring / segments);
    const share = radius ? radius(ring / segments) / from : 1 + (to / from - 1) * (ring / segments);
    for (let around = 0; around <= 8; around += 1) {
      const index = ring * 9 + around;
      point.fromBufferAttribute(place, index).sub(middle).multiplyScalar(share).add(middle);
      place.setXYZ(index, point.x, point.y, point.z);
    }
  }
  return painted(geometry, colour);
}

// A heron on a post, a cat on a wall that turns its head after the fish, a paper lantern, a swan on the water
export function buildGuests(shared) {
  // each animal stands in lamp light: its own colour lifted, and a warm line along its edge
  const skin = () => {
    const material = lightUp(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.8}), shared);
    const lit = material.onBeforeCompile;
    material.onBeforeCompile = (shader) => {
      lit(shader);
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        float edgeG = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.8);
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.82, 0.6) * 0.3 + vec3(1.0, 0.58, 0.22) * edgeG * 0.7;
        #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => "glassfish-guest";
    return material;
  };
  const heron = new THREE.Group();
  const feathers = Array.from({length: 26}, (_, index) => {
    const side = index % 2 ? 1 : -1;
    const along = (index >> 1) / 12;
    return ball(0.55 - along * 0.2, 0.05, 0.12, -0.15 - along * 0.75, 1.62 - along * 0.42, side * (0.2 - along * 0.11), index % 4 < 2 ? 0x6a7890 : 0x8a98ac, 0.45 + along * 0.3);
  });
  heron.add(new THREE.Mesh(mergeGeometries([
    ball(0.55, 0.3, 0.24, 0, 1.55, 0, 0x8592a8, 0.38), ...feathers,
    tube([[0.38, 1.72, 0], [0.62, 2.02, 0], [0.45, 2.28, 0], [0.56, 2.52, 0], [0.74, 2.58, 0]], 0.065, 0xc2c8d4),
    ball(0.15, 0.1, 0.09, 0.78, 2.6, 0, 0xd8dce4), ball(0.16, 0.025, 0.095, 0.76, 2.66, 0, 0x1a1e2c),
    painted(new THREE.ConeGeometry(0.05, 0.52, 7).rotateZ(-PI / 2 - 0.12).translate(1.14, 2.56, 0), 0xd0a040),
    ball(0.028, 0.028, 0.1, 0.83, 2.62, 0, 0x100c08),
    tube([[0.02, 1.35, 0.09], [0.16, 0.95, 0.09], [0.04, 0.02, 0.09]], 0.025, 0xb08a40, 12), tube([[-0.05, 1.35, -0.09], [0.1, 0.92, -0.09], [-0.1, 0.02, -0.09]], 0.025, 0xb08a40, 12),
    painted(new THREE.CylinderGeometry(0.2, 0.24, 2.6, 10).translate(0, -1.3, 0), 0x4a3828)]), skin()));

  // A black cat, a dark shape before the lit windows: one flat near black on every part, so no part shows against another,
  // and a thin line of warm light where a copy of the back, set a little higher, looks out from behind it
  const black = new THREE.MeshBasicMaterial({color: 0x05040a});
  const rim = new THREE.MeshBasicMaterial({color: 0xffc888, side: THREE.BackSide});
  const rimmed = (group, geometry, x, y) => {
    const line = new THREE.Mesh(geometry, rim);
    line.position.set(x, y, 0);
    group.add(new THREE.Mesh(geometry, black), line);
  };
  const shape = (partList) => mergeGeometries(partList);
  const cat = new THREE.Group();
  // shoulders, waist and hips are one tube that swells and narrows
  const girth = [[0, 0.11], [0.18, 0.2], [0.45, 0.135], [0.66, 0.165], [0.84, 0.115], [1, 0.1]];
  const radius = (share) => {
    const next = girth.findIndex(([at]) => at >= share);
    if (next <= 0) return girth[0][1];
    const [[a, low], [b, high]] = [girth[next - 1], girth[next]];
    return low + (high - low) * (share - a) / (b - a);
  };
  rimmed(cat, shape([taper([[-0.46, 0.18, 0], [-0.33, 0.24, 0], [-0.12, 0.36, 0], [0.08, 0.49, 0], [0.18, 0.65, 0], [0.23, 0.82, 0]], 0.1, 0.1, 0x000000, 36, radius),
                    ball(0.115, 0.115, 0.11, -0.46, 0.18, 0, 0x000000)]), -0.012, 0.022);
  cat.add(new THREE.Mesh(shape([
    ...[-1, 1].flatMap((side) => [
      ball(0.17, 0.15, 0.1, -0.31, 0.19, side * 0.09, 0x000000), ball(0.13, 0.04, 0.055, -0.15, 0.035, side * 0.14, 0x000000),
      tube([[0.16, 0.5, side * 0.075], [0.22, 0.24, side * 0.085], [0.25, 0.04, side * 0.085]], 0.052, 0x000000, 10),
      ball(0.085, 0.042, 0.058, 0.28, 0.037, side * 0.085, 0x000000)])]), black));
  // the tail hangs from the rump over the edge of the wall and swings about its root
  const tail = new THREE.Group();
  tail.position.set(-0.52, 0.14, 0);
  rimmed(tail, taper([[0, 0, 0], [-0.14, -0.01, 0.08], [-0.21, -0.1, 0.16], [-0.22, -0.24, 0.18], [-0.19, -0.4, 0.18], [-0.11, -0.5, 0.18]], 0.034, 0.018, 0x000000), -0.012, 0.004);
  const head = new THREE.Group();
  head.position.set(0.24, 0.86, 0);
  rimmed(head, shape([ball(0.17, 0.155, 0.17, 0, 0, 0, 0x000000),
    ...[-1, 1].map((side) => painted(new THREE.ConeGeometry(0.072, 0.2, 4).rotateX(side * 0.3).translate(-0.01, 0.19, side * 0.098), 0x000000))]), -0.008, 0.012);
  const glint = new THREE.MeshBasicMaterial({color: 0xbcff38});
  const nose = new THREE.MeshBasicMaterial({color: 0x3a2630});
  const whisker = new THREE.MeshBasicMaterial({color: 0x8a7868});
  for (const side of [-1, 1]) {
    // narrow eyes, a little higher at their outer ends
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10).scale(0.014, 0.017, 0.044).rotateX(-side * 0.32), glint);
    eye.position.set(0.16, 0.022, side * 0.068);
    head.add(eye);
    for (const [lift, drop] of [[0.012, 0.015], [-0.008, -0.022], [-0.028, -0.06]]) {
      head.add(new THREE.Mesh(tube([[0.165, -0.055 + lift * 0.4, side * 0.03], [0.18, -0.06 + lift, side * 0.16], [0.16, -0.06 + drop, side * 0.3]], 0.0032, 0xffffff, 8), whisker));
    }
  }
  const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.012, 0.016, 0.027), nose);
  tip.position.set(0.168, -0.05, 0);
  head.add(tip);
  cat.add(head, tail);

  const lantern = new THREE.Group();
  const paperShape = Array.from({length: 17}, (_, index) => {
    const u = index / 16;
    return new THREE.Vector2(0.22 + sin(u * PI) * 0.42 + (index % 2) * 0.018, u * 1.15);
  });
  // lit from inside: brightest at its belly, and darker in every fold, so it reads as paper on hoops from any side
  const paperGeometry = new THREE.LatheGeometry(paperShape, 40);
  const paperAt = paperGeometry.attributes.position;
  const paperTone = new Float32Array(paperAt.count * 3);
  for (let index = 0; index < paperAt.count; index += 1) {
    const u = paperAt.getY(index) / 1.15;
    const rib = Math.atan2(paperAt.getZ(index), paperAt.getX(index));
    const light = (0.35 + 0.65 * sin(Math.min(1, u * 1.2) * PI)) * (Math.round(u * 16) % 2 ? 0.66 : 1) * (0.72 + 0.28 * abs(sin(rib * 5)));
    paperTone.set([light, light * (0.55 + 0.25 * light), light * 0.3], index * 3);
  }
  paperGeometry.setAttribute("color", new THREE.BufferAttribute(paperTone, 3));
  const paper = new THREE.Mesh(paperGeometry, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: 0.88, side: THREE.DoubleSide}));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({color: 0xfff0b0}));
  flame.position.y = 0.45;
  const hoop = lightUp(new THREE.MeshStandardMaterial({color: 0x3a2418}), shared);
  lantern.add(paper, flame, ...[0, 1.15].map((y) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.035, 8, 30).rotateX(PI / 2), hoop);
    ring.position.y = y;
    return ring;
  }));

  // a white swan gliding: its wings lightly raised behind a long curved neck, an orange bill with a black base
  const swan = new THREE.Group();
  const white = 0xbcc0ce;
  swan.add(new THREE.Mesh(mergeGeometries([
    ball(0.68, 0.27, 0.34, -0.05, 0.2, 0, white), ball(0.3, 0.3, 0.27, 0.42, 0.26, 0, white), ball(0.34, 0.09, 0.14, -0.76, 0.34, 0, white, -0.45),
    // each wing is a fan of long feathers that rise towards the tail
    ...[-1, 1].flatMap((side) => Array.from({length: 7}, (_, index) => ball(0.52 - index * 0.035, 0.05, 0.085, -0.12 - index * 0.055, 0.4 + index * 0.052,
                                                                            side * (0.3 + index * 0.014), index % 2 ? 0x9ca2b6 : white, -0.24 - index * 0.045))),
    taper([[0.55, 0.34, 0], [0.84, 0.6, 0], [0.76, 0.95, 0], [0.64, 1.26, 0], [0.74, 1.48, 0], [0.88, 1.5, 0]], 0.13, 0.072, white),
    ball(0.13, 0.095, 0.09, 0.9, 1.49, 0, white), ball(0.075, 0.055, 0.07, 1.0, 1.47, 0, 0x0c0a0c),
    painted(new THREE.ConeGeometry(0.052, 0.27, 8).rotateZ(-PI / 2 - 0.3).translate(1.14, 1.43, 0), 0xe87014),
    ...[-1, 1].map((side) => ball(0.018, 0.018, 0.012, 0.96, 1.52, side * 0.082, 0x08080a))]), skin()));

  return {heron, cat, catHead: head, catTail: tail, lantern, swan};
}
