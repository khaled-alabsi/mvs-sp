// The three extreme events of "Devour": a whole city block in his jaws and the way down his throat, the breath that pulls everything in, and
// the bite out of the moon.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildTowers, buildTreeShape} from "./maw-city.js";
import {buildRange} from "./maw-land.js";
import {addRod, box, buildForm, buildGear, buildPile, buildPlate, buildTooth} from "./maw-parts.js";
import {buildCar} from "./maw-props.js";
import {buildGlow} from "./maw-places.js";
import {clamp, mix, smooth} from "./song.js";

const q = Math.PI / 2;
const lit = (hex, power) => new THREE.MeshBasicMaterial({color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide});

const NOISE = `
float wh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float wn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wh(i), wh(i + vec3(1, 0, 0)), f.x), mix(wh(i + vec3(0, 1, 0)), wh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(wh(i + vec3(0, 0, 1)), wh(i + vec3(1, 0, 1)), f.x), mix(wh(i + vec3(0, 1, 1)), wh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float wf(vec3 p) { return wn(p) * 0.53 + wn(p * 2.07) * 0.27 + wn(p * 4.3) * 0.13 + wn(p * 8.9) * 0.07; }`;

// ---- 1. the block he bites out of the ground ----
export function buildBlock(material, random) {
  const group = new THREE.Group();
  const pile = buildPile();
  // the slab of earth under the street, ragged below
  pile.add(box(19, 1.2, 14, 0.3), "dark", {at: [0, -0.6, 0]});
  for (let i = 0; i < 70; i += 1) {
    const x = (random() - 0.5) * 17, z = (random() - 0.5) * 12;
    const deep = 1 + random() * 4 * (1 - Math.abs(x) / 12);
    pile.add(new THREE.ConeGeometry(0.8 + random() * 1.4, deep, 5), random() < 0.3 ? "iron" : "rust", {at: [x, -1.1 - deep / 2, z], turn: [Math.PI, random() * 6, (random() - 0.5) * 0.4], shade: 0.5});
  }
  for (let i = 0; i < 14; i += 1) addRod(pile, [(random() - 0.5) * 17, -1.2, (random() - 0.5) * 12], [(random() - 0.5) * 20, -4 - random() * 4, (random() - 0.5) * 14], 0.14, i % 2 ? "blue" : "steel");
  // street lamps with one arm
  for (let x = -8; x <= 8; x += 4) {
    addRod(pile, [x, 0, 0.9], [x, 4, 0.9], 0.11, "steel");
    addRod(pile, [x, 4, 0.9], [x, 4.3, 0.1], 0.08, "steel");
  }
  const mesh = pile.finish(material);
  group.add(mesh);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), lit(0xffc060, 4), 5);
  const dummy = new THREE.Object3D();
  [-8, -4, 0, 4, 8].forEach((x, i) => { dummy.position.set(x, 4.2, 0.1); dummy.updateMatrix(); bulbs.setMatrixAt(i, dummy.matrix); });
  group.add(bulbs);
  // the houses of the block, their windows lit
  const canvas = Object.assign(document.createElement("canvas"), {width: 64, height: 128});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 124; y += 12) for (let x = 4; x < 60; x += 12) if (random() < 0.55) { pen.fillStyle = random() < 0.7 ? "#ffd48a" : "#a8d4ff"; pen.fillRect(x, y, 7, 7); }
  const windows = new THREE.CanvasTexture(canvas);
  windows.colorSpace = THREE.SRGBColorSpace;
  const tints = [0x6a4038, 0x39465c, 0x6a5c40, 0x41504a, 0x50404f];
  for (let i = 0; i < 16; i += 1) {
    const wide = 1.8 + random() * 1.2, high = 2 + random() * 5, deep = 2 + random() * 1.6;
    const house = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep), new THREE.MeshStandardMaterial({color: tints[i % 5], roughness: 0.85, emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: 1.3}));
    house.position.set(-8 + (i % 8) * 2.3, high / 2, i < 8 ? -3.6 - random() : 3.8 + random());
    house.castShadow = true;
    group.add(house);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(wide * 1.05, 0.25, deep * 1.05), new THREE.MeshStandardMaterial({color: 0x20222a, roughness: 0.6}));
    roof.position.set(house.position.x, high + 0.1, house.position.z);
    group.add(roof);
  }
  for (let i = 0; i < 3; i += 1) {
    const car = buildCar(material, ["red", "yellow", "blue"][i]);
    car.scale.setScalar(0.28);
    car.position.set(-5 + i * 5, 0, -1);
    car.rotation.y = q;
    group.add(car);
  }
  // the hole it leaves: a ragged pit, hot at the bottom
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(30, 24).rotateX(-q), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {t: {value: 0}, open: {value: 0}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, open; varying vec2 vUv; ${NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * vec2(30.0, 24.0);
        float edge = max(abs(p.x) / 9.6, abs(p.y) / 7.2) + (wf(vec3(p * 0.55, 1.0)) - 0.5) * 0.45;
        if (edge > 1.25 * open + 0.01) discard;
        float inside = smoothstep(1.02, 0.92, edge / max(open, 0.01));
        float magma = smoothstep(0.52, 0.75, wf(vec3(p * 0.4, t * 0.6))) * smoothstep(0.9, 0.2, edge);
        vec3 colour = mix(vec3(0.015, 0.008, 0.006), vec3(3.2, 0.9, 0.12), magma);
        float cracks = smoothstep(0.035, 0.0, abs(wf(vec3(p * 0.33, 4.0)) - 0.5)) * smoothstep(1.3, 0.95, edge);
        gl_FragColor = vec4(mix(vec3(1.6, 0.42, 0.05) * cracks, colour, inside), max(inside, cracks));
      }`}));
  pit.position.y = 0.12;
  pit.renderOrder = 2;
  return {group, pit};
}

// ---- the way down his throat ----
export function buildGullet(material, random) {
  const group = new THREE.Group();
  const LONG = 200;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, LONG + 40, 48, 1, true).rotateX(q), new THREE.ShaderMaterial({side: THREE.BackSide, uniforms: {t: {value: 0}, beat: {value: 0}},
    vertexShader: "varying vec3 spot; void main() { spot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, beat; varying vec3 spot; ${NOISE}
      void main() {
        float turn = atan(spot.y, spot.x);
        vec2 cell = vec2(turn * 16.0 / 6.28318, spot.z / 7.0); cell.x += mod(floor(cell.y), 2.0) * 0.5;
        vec2 f = abs(fract(cell) - 0.5);
        float gap = smoothstep(0.43, 0.49, max(f.x, f.y));
        float metal = wf(spot * 0.7) * 0.7 + wh(vec3(floor(cell), 3.0)) * 0.5;
        float fire = smoothstep(-100.0, 100.0, spot.z);
        vec3 colour = vec3(0.05, 0.04, 0.045) * (0.4 + metal) + vec3(0.6, 0.14, 0.02) * fire * fire * (0.35 + metal * 0.7);
        colour += vec3(2.4, 0.55, 0.06) * gap * (0.2 + fire * 0.8) * (0.45 + beat * 0.9) * (0.5 + wn(spot * 0.4 + vec3(0.0, 0.0, t * 5.0)));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  wall.position.z = LONG / 2;
  group.add(wall);
  // rows of turning teeth
  const rings = Array.from({length: 13}, (_, k) => {
    const pile = buildPile();
    pile.add(new THREE.TorusGeometry(10, 0.9, 8, 48), k % 3 === 1 ? "rust" : "iron");
    const count = 14 + (k % 3) * 2;
    for (let i = 0; i < count; i += 1) {
      const turn = (i / count) * Math.PI * 2;
      const long = 2.6 + (i % 2) * 1.7;
      pile.add(buildTooth(long, 0.75, {hook: 0.25, flat: 0.55}), "bright", {at: [Math.cos(turn) * 9.6, Math.sin(turn) * 9.6, 0], turn: [0.35, 0, turn + q]});
      pile.add(box(1.5, 0.9, 1.3, 0.25), "steel", {at: [Math.cos(turn) * 9.7, Math.sin(turn) * 9.7, 0], turn: [0, 0, turn]});
    }
    const ring = pile.finish(material, {shadow: false});
    ring.position.z = 12 + k * 12;
    group.add(ring);
    return ring;
  });
  // gears beside the way
  const wheels = Array.from({length: 16}, (_, k) => {
    const pile = buildPile();
    pile.add(buildGear(3 + random() * 2, 0.8, 16), k % 2 ? "brass" : "iron");
    const wheel = pile.finish(material, {shadow: false});
    const turn = random() * 6.28;
    wheel.position.set(Math.cos(turn) * 10, Math.sin(turn) * 10, 18 + k * 10.5);
    wheel.rotation.set(0, Math.cos(turn) * q * 0.8, 0);
    group.add(wheel);
    return wheel;
  });
  // the furnace at the end, and the flames round it, one for each band
  const fire = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {t: {value: 0}, beat: {value: 0}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, beat; varying vec2 vUv; ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); float turn = atan(p.y, p.x) + r * 3.0 - t * 1.6;
        float f = wf(vec3(cos(turn) * 3.0, sin(turn) * 3.0, r * 6.0 - t * 4.0));
        vec3 colour = mix(vec3(3.0, 2.0, 0.7), vec3(0.9, 0.08, 0.01), clamp(r * 1.5 + (0.5 - f) * 1.3 - beat * 0.2, 0.0, 1.0));
        gl_FragColor = vec4(colour * (0.55 + f * 0.8), 1.0);
      }`}));
  fire.position.z = LONG;
  group.add(fire);
  const COUNT = 36;
  const flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.6, 1, 8, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false}), COUNT * 3);
  flames.frustumCulled = false;
  group.add(flames);
  const light = new THREE.PointLight(0xff6a18, 0, 130, 1.0);
  light.position.z = LONG - 14;
  const near = new THREE.PointLight(0xffd8b0, 0, 40, 1.0);
  group.add(light, near);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  const show = (t, {beat, level, eye}) => {
    wall.material.uniforms.t.value = fire.material.uniforms.t.value = t;
    wall.material.uniforms.beat.value = fire.material.uniforms.beat.value = beat;
    rings.forEach((ring, k) => { ring.rotation.z = t * (k % 2 ? -1.3 : 1.1) + k; ring.scale.setScalar(1 - beat * 0.09); });
    wheels.forEach((wheel, k) => { wheel.rotation.z = t * (k % 2 ? 2 : -1.7); });
    for (let i = 0; i < COUNT * 3; i += 1) {
      const turn = ((i % COUNT) / COUNT) * Math.PI * 2;
      const value = level(Math.abs(((i % COUNT) / COUNT) * 2 - 1));
      const layer = Math.floor(i / COUNT);
      dummy.position.set(Math.cos(turn) * 10.4, Math.sin(turn) * 10.4, LONG - 3 - layer * 3);
      dummy.rotation.set(0, 0, turn + q);
      dummy.scale.set(1.2, 0.5 + value * (8 - layer * 2) * (0.85 + 0.15 * Math.sin(t * 23 + i)), 1);
      dummy.updateMatrix();
      flames.setMatrixAt(i, dummy.matrix);
      flames.setColorAt(i, colour.setRGB(1.5, 0.25 + value * 0.7 - layer * 0.05, 0.03));
    }
    flames.instanceMatrix.needsUpdate = flames.instanceColor.needsUpdate = true;
    light.intensity = 500 + beat * 500;
    near.position.copy(eye).z += 6;
    near.intensity = 40 + beat * 60;
  };
  return {group, show, LONG};
}

// ---- 2. the breath ----
export function buildStorm(material, random) {
  const group = new THREE.Group();
  // things torn loose: each kind one shape drawn many times
  const shapeOf = (fill) => { const pile = buildPile(); fill(pile); return pile.finish(material, {shadow: false}).geometry; };
  const car = (tone) => shapeOf((pile) => {
    pile.add(box(2.2, 0.8, 4.4, 0.35), tone, {at: [0, 0, 0]});
    pile.add(box(1.9, 0.7, 2.3, 0.3), "dark", {at: [0, 0.65, -0.3]});
    pile.add(box(1.8, 0.14, 2.0, 0.05), tone, {at: [0, 1.05, -0.3]});
    for (const x of [-1.1, 1.1]) for (const z of [-1.4, 1.4]) pile.add(new THREE.CylinderGeometry(0.48, 0.48, 0.35, 12), "rubber", {at: [x, -0.4, z], turn: [0, 0, q]});
  });
  // a house torn off: brick walls with a gabled roof and a chimney
  const house = shapeOf((pile) => {
    pile.add(box(3.6, 2.0, 3.0, 0.06), "cream", {at: [0, -0.6, 0]});
    const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-2.2, 0), new THREE.Vector2(2.2, 0), new THREE.Vector2(0, 1.9)]), {depth: 3.4, bevelEnabled: false}).translate(0, 0, -1.7);
    gable.deleteAttribute("uv");
    pile.add(gable, "red", {at: [0, 0.4, 0]});
    pile.add(box(0.5, 1.4, 0.5, 0.03), "rust", {at: [1.2, 1.7, 0.7]});
    pile.add(box(0.8, 1.2, 0.1, 0.02), "dark", {at: [-0.6, -1.0, 1.52]});
  });
  const roof = shapeOf((pile) => {
    for (const side of [-1, 1]) for (let row = 0; row < 6; row += 1) pile.add(box(0.5, 0.16, 4.2, 0.05), row % 2 ? "red" : "rust", {at: [side * (2.2 - row * 0.38), row * 0.3, 0], turn: [0, 0, -side * 0.66]});
    addRod(pile, [0, 1.75, -2.1], [0, 1.75, 2.1], 0.14, "iron");
    for (let z = -1.8; z <= 1.8; z += 1.2) for (const side of [-1, 1]) addRod(pile, [side * 2.3, -0.1, z], [0, 1.65, z], 0.08, "iron");
  });
  const container = (tone) => shapeOf((pile) => {
    pile.add(box(2.2, 2.3, 6, 0.05), tone);
    for (let z = -2.7; z <= 2.7; z += 0.45) for (const x of [-1.14, 1.14]) pile.add(box(0.1, 2.1, 0.18, 0.02), tone, {at: [x, 0, z]});
    for (const x of [-1.05, 1.05]) for (const y of [-1.12, 1.12]) pile.add(box(0.18, 0.18, 6.1, 0.02), "steel", {at: [x, y, 0]});
    for (const x of [-0.5, 0.5]) addRod(pile, [x, -1.1, 3.05], [x, 1.1, 3.05], 0.05, "bright");
  });
  // a tree torn out: its limbs full of leaves, its roots trailing
  const tree = shapeOf((pile) => {
    const {limbs, leaves} = buildTreeShape(random);
    for (const [from, to, thick] of limbs) addRod(pile, [from[0], from[1] - 2, from[2]], [to[0], to[1] - 2, to[2]], thick, "rust");
    pile.add(leaves, "green", {at: [0, -2, 0]});
    for (const [x, z] of [[0.8, 0.2], [-0.7, -0.4], [0, 0.8], [-0.3, -0.9]]) addRod(pile, [0, -1.95, 0], [x, -2.7 - random() * 0.5, z], 0.06, "rust");
  });
  const tram = shapeOf((pile) => {
    pile.add(box(2.4, 2.6, 8.4, 0.6), "yellow");
    pile.add(box(2.45, 0.5, 8.45, 0.1), "cream", {at: [0, -0.55, 0]});
    pile.add(box(1.8, 0.4, 6.4, 0.15), "iron", {at: [0, 1.45, 0]});
    for (const z of [-2.8, 2.8]) for (const x of [-0.9, 0.9]) pile.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12), "steel", {at: [x, -1.45, z], turn: [0, 0, q]});
    for (const z of [-0.6, 0.6]) addRod(pile, [0, 1.6, z], [0, 2.7, 0], 0.05, "bright");
  });
  const tramWindows = mergeGeometries([-1, 1].flatMap((side) => [-3.2, -1.9, -0.6, 0.7, 2.0, 3.3].map((z) => new THREE.PlaneGeometry(0.95, 0.85).rotateY(side * q).translate(side * 1.22, 0.35, z))));
  const boat = shapeOf((pile) => {
    const hull = buildForm([{z: -3.6, w: 1.0, y: 0, top: 0.3, bot: 0.8}, {z: -1, w: 1.6, y: 0, top: 0.2, bot: 1.2}, {z: 2, w: 1.3, y: 0.1, top: 0.3, bot: 1.0}, {z: 4, w: 0.08, y: 0.5, top: 0.3, bot: 0.3}], 0.5);
    pile.add(buildPlate(hull.surface, -3.6, 4, 0, Math.PI * 2, {thick: 0.1, nu: 14, nv: 14}), "blue");
    pile.add(box(1.7, 1.2, 2.2, 0.2), "cream", {at: [0, 0.8, -1.4]});
    pile.add(box(2.1, 0.18, 6.6, 0.05), "cream", {at: [0, 0.25, -0.2]});
    addRod(pile, [0, 0.3, 0.8], [0, 3.6, 0.8], 0.09, "steel");
  });
  const boatWindows = mergeGeometries([-1, 1].flatMap((side) => [-2, -1.4, -0.8].map((z) => new THREE.PlaneGeometry(0.42, 0.42).rotateY(side * q).translate(side * 0.87, 0.95, z))));
  const houseWindows = mergeGeometries([-1, 1].flatMap((side) => [-1.0, 0.7].map((x) => new THREE.PlaneGeometry(0.62, 0.62).rotateY(side > 0 ? 0 : Math.PI).translate(x + 0.3, -0.45, side * 1.54))));
  const kinds = [[car("red"), 34], [car("yellow"), 30], [car("blue"), 30], [car("cream"), 30], [house, 22, houseWindows], [roof, 26], [container("orange"), 18], [container("blue"), 16], [tree, 46], [tram, 16, tramWindows], [boat, 20, boatWindows]];
  const swarms = kinds.map(([shape, count, windows]) => {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    let glass = null;
    if (windows) {
      glass = new THREE.InstancedMesh(windows, lit(0xffc870, 1.8), count);
      glass.frustumCulled = false;
      group.add(glass);
    }
    // three arms of one spiral
    return {mesh, glass, list: Array.from({length: count}, () => ({phase: random(), turn: Math.floor(random() * 3) * 2.094 + random() * 0.8, far: 0.6 + random() * 0.4, speed: 0.75 + random() * 0.5,
      spin: [random() * 2.4 - 1.2, random() * 2.4 - 1.2, random() * 2.4 - 1.2], size: 0.7 + random() * 0.75, around: random() * 6.28, spread: random()}))};
  });
  // the ground breaks into slabs that rise
  const slabs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0x2c2838, roughness: 0.95, flatShading: true}), 260);
  slabs.frustumCulled = false;
  group.add(slabs);
  const slabList = Array.from({length: 260}, () => ({turn: random() * 6.28, far: 38 + random() ** 0.8 * 80, size: 0.4 + random() ** 2 * 2.2, high: 2 + random() * 22, late: random(), spin: random() * 6}));
  // the funnel itself: turning bands of dust and light round everything that is drawn in
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 40, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {t: {value: 0}, power: {value: 0}, way: {value: 1}, mouth: {value: new THREE.Vector3()}, axis: {value: new THREE.Vector3()}, side_: {value: new THREE.Vector3()}, up_: {value: new THREE.Vector3()}},
    vertexShader: `uniform float t; uniform vec3 mouth, axis, side_, up_; varying float vAlong, vRound, vNear;
      void main() {
        float along = position.y, turn = atan(position.z, position.x);
        float far = along * 110.0, r = 1.2 + far * 0.3 + sin(turn * 3.0 + far * 0.11 - t * 4.0) * far * 0.035;
        float spin = turn + (1.0 - along) * (1.0 - along) * 11.0 + t * 1.4;
        vec3 p = mouth + axis * far + side_ * cos(spin) * r + up_ * sin(spin) * r;
        p.y = max(p.y, 0.3);
        vAlong = along; vRound = turn; vNear = length(cameraPosition - p);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float t, power, way; varying float vAlong, vRound, vNear; ${NOISE}
      void main() {
        vec2 round_ = vec2(cos(vRound), sin(vRound));
        float streak = wf(vec3(round_ * 3.2, vAlong * 9.0 + t * 2.6 * way));
        float arm = 0.5 + 0.5 * sin(vRound * 3.0 + vAlong * 7.0 - t * 3.0 + streak * 4.0);
        float much = smoothstep(0.36, 0.72, streak) * (0.2 + arm * arm) * smoothstep(1.0, 0.55, vAlong) * smoothstep(0.0, 0.05, vAlong) * smoothstep(6.0, 30.0, vNear);
        gl_FragColor = vec4(mix(vec3(0.42, 0.2, 0.95), vec3(0.8, 0.75, 1.0), arm) * much * power * 0.6, 1.0);
      }`}));
  funnel.frustumCulled = false;
  group.add(funnel);
  // what the wind carries: clouds of dust, rain, and broken bits no larger than a brick; and lightning
  const DUST = 260, RAIN = 1400, GRIT = 700;
  const dustFade = new THREE.InstancedBufferAttribute(new Float32Array(DUST), 1);
  const puff = new THREE.PlaneGeometry(2, 2);
  puff.setAttribute("aFade", dustFade);
  const dust = new THREE.InstancedMesh(puff, new THREE.ShaderMaterial({transparent: true, depthWrite: false,
    vertexShader: `attribute float aFade; varying vec2 vUv; varying float vFade, vSeed;
      void main() { vUv = uv; vFade = aFade; vSeed = float(gl_InstanceID) * 1.7;
        vec4 mid = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * (mid + vec4(position.xy * length(instanceMatrix[0].xyz), 0.0, 0.0)); }`,
    fragmentShader: `varying vec2 vUv; varying float vFade, vSeed; ${NOISE}
      void main() { vec2 p = vUv * 2.0 - 1.0; float n = wf(vec3(p * 2.6, vSeed));
        float soft = smoothstep(1.0, 0.05, length(p) + (n - 0.5) * 1.3);
        vec3 colour = mix(vec3(0.07, 0.045, 0.11), vec3(0.42, 0.33, 0.52), smoothstep(0.25, 0.75, n + p.y * 0.25));   // lit from above
        gl_FragColor = vec4(colour, soft * vFade); }`}), DUST);
  const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 1), new THREE.MeshBasicMaterial({color: 0xc4bcf0, transparent: true, opacity: 0.6, depthWrite: false}), RAIN);
  const grit = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0x6a5c6c, roughness: 0.9, flatShading: true}), GRIT);
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), lit(0xcfc4ff, 5), 90);
  for (const mesh of [dust, rain, grit, bolts]) mesh.frustumCulled = false;
  dust.renderOrder = 4;
  group.add(dust, rain, grit, bolts);
  const carried = Array.from({length: RAIN}, () => ({phase: random(), turn: random() * 6.28, wide: random(), size: random(), speed: 0.7 + random() * 0.6}));
  const dummy = new THREE.Object3D(), side = new THREE.Vector3(), up = new THREE.Vector3(), axis = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), way = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  // show(t, {age, long, pull 0..1, out 0..1, mouth, beat, number, way of the mouth})
  const show = (t, {age, pull, out, mouth, facing, beat, number, outAge, lens}) => {
    // what would fill the lens is left out
    const clear = (spot, size) => smooth(9 + size * 3, 22 + size * 5, spot.distanceTo(lens));
    axis.copy(facing).normalize();
    side.crossVectors(axis, Y).normalize();
    up.crossVectors(side, axis);
    const spot = (s, turn, wide, into) => {            // s: 0 far away, 1 in the mouth; a funnel that widens away from him
      const far = (1 - s) ** 1.15 * 110;
      const r = 1.0 + far * 0.27 * wide;
      const spin = turn + s * s * 11 + t * 1.4;
      into.copy(mouth).addScaledVector(axis, far).addScaledVector(side, Math.cos(spin) * r).addScaledVector(up, Math.sin(spin) * r);
      into.y = Math.max(into.y, 0.6);
      return into;
    };
    const flow = out > 0 ? -1 : 1;
    // the roar throws it at the lens
    const toLens = lens.clone().sub(mouth);
    const reach = toLens.length();
    toLens.normalize();
    // the sight from the lens to him stays open: what would come into that cone is pushed out to its edge
    const sight = new THREE.Vector3(0, 9, 3).sub(lens);
    const length = sight.length();
    sight.divideScalar(length);
    const aside = new THREE.Vector3();
    const open = (spot, size) => {
      aside.copy(spot).sub(lens);
      const along = aside.dot(sight);
      if (along <= 0 || along > length + 6) return spot;
      aside.addScaledVector(sight, -along);
      const need = (along * 17) / length + size * 1.6, off = aside.length();
      if (off < need) spot.addScaledVector(off > 0.01 ? aside.divideScalar(off) : aside.set(0, 1, 0), need - off);
      return spot;
    };
    const across = new THREE.Vector3().crossVectors(toLens, Y).normalize(), over = new THREE.Vector3().crossVectors(across, toLens);
    swarms.forEach(({mesh, glass, list}) => {
      list.forEach((item, i) => {
        let size;
        if (out > 0) {
          const d = 3 + (outAge * (34 + item.speed * 26) - item.spread * 90);
          const wide = 3 + Math.max(0, d) * (0.18 + item.spread * 0.55);
          dummy.position.copy(mouth).addScaledVector(toLens, Math.max(0, d)).addScaledVector(across, Math.cos(item.around + outAge) * wide).addScaledVector(over, Math.sin(item.around + outAge) * wide * 0.7);
          dummy.position.y = Math.max(dummy.position.y, 0.8);
          open(dummy.position, item.size * 2);
          size =d > 0 && d < reach * 2.2 ? item.size * out * smooth(8, 20 + item.size * 6, dummy.position.distanceTo(lens)) : 0;
          dummy.rotation.set(t * item.spin[0] * 4, t * item.spin[1] * 4, t * item.spin[2] * 4);
        } else {
          const s = (item.phase + age * 0.17 * item.speed + age * age * 0.008) % 1;
          spot(s, item.turn, item.far, dummy.position);
          size = item.size * 1.05 * clamp(pull * 1.8 - item.phase * 0.5) * mix(1, 0.15, smooth(0.8, 1, s)) * smooth(0, 0.08, s);
          size *= clear(dummy.position, size);
          dummy.rotation.set(Math.sin(t * item.spin[0] + item.around) * 0.9, t * item.spin[1] + item.around, Math.sin(t * item.spin[2] + item.around) * 0.9);
        }
        dummy.scale.setScalar(Math.max(0.0001, size));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        glass?.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (glass) glass.instanceMatrix.needsUpdate = true;
    });
    slabList.forEach((slab, i) => {
      const rise = smooth(slab.late * 4, slab.late * 4 + 3, age) * (1 - out);
      const turn = slab.turn + rise * slab.late * 0.7 + t * 0.05;
      dummy.position.set(Math.sin(turn) * slab.far, rise * slab.high - 1.2 + Math.sin(t * 2 + i) * 0.5 * rise, Math.cos(turn) * slab.far);
      dummy.rotation.set(slab.spin + t * 0.5 * rise, slab.spin * 2 + t * 0.3, rise);
      dummy.scale.set(slab.size, slab.size * 0.5, slab.size * 0.8).multiplyScalar(Math.max(0.001, clear(dummy.position, slab.size)));
      dummy.updateMatrix();
      slabs.setMatrixAt(i, dummy.matrix);
    });
    slabs.instanceMatrix.needsUpdate = true;
    const u = funnel.material.uniforms;
    u.t.value = t;
    u.way.value = flow;
    u.power.value = clamp(pull * 1.5) * (1 - out) * (1 + beat * 0.5) * 0.6;
    u.mouth.value.copy(mouth);
    u.axis.value.copy(out > 0 ? toLens : axis);
    u.side_.value.copy(out > 0 ? across : side);
    u.up_.value.copy(out > 0 ? over : up);
    funnel.visible = u.power.value > 0.02;
    // dust, rain and grit: drawn in along the funnel, then blown out round him by the roar
    const strength = Math.max(pull, out);
    const place = (item, s, into) => {
      if (out <= 0) return spot(s, item.turn, 0.3 + item.wide * 1.3, into);
      const d = (item.phase * 56 + outAge * 30 * item.speed) % 56;     // it keeps coming out for as long as he roars
      const wide = 2 + d * (0.12 + item.wide * 0.62);
      into.copy(mouth).addScaledVector(toLens, d).addScaledVector(across, Math.cos(item.turn + outAge) * wide).addScaledVector(over, Math.sin(item.turn + outAge) * wide * 0.7);
      into.y = Math.max(0.6, into.y);
      return open(into, 0.5);
    };
    for (let i = 0; i < RAIN; i += 1) {
      const item = carried[i];
      const s = (((item.phase + t * 0.55 * item.speed * flow) % 1) + 1) % 1;
      place(item, s, a);
      if (out > 0) way.copy(toLens);
      else spot(Math.min(1, s + 0.02), item.turn, 0.3 + item.wide * 1.3, way).sub(a).normalize();
      way.y -= 0.5;                                          // and it falls
      dummy.position.copy(a);
      dummy.lookAt(b.copy(a).add(way));
      dummy.scale.set(1, 1, Math.max(0.001, (0.7 + item.size * 1.4) * strength * smooth(6, 16, a.distanceTo(lens))));
      dummy.updateMatrix();
      rain.setMatrixAt(i, dummy.matrix);
      if (i < GRIT) {
        dummy.rotation.set(t * item.speed * 5 + i, t * 3 + i, i);
        dummy.scale.setScalar(Math.max(0.001, (0.08 + item.size ** 3 * 0.42) * strength * smooth(6, 16, a.distanceTo(lens))));
        dummy.updateMatrix();
        grit.setMatrixAt(i, dummy.matrix);
      }
      if (i < DUST) {
        const big = 1.4 + item.size * 3.6;
        if (out > 0) open(a, big * 0.6);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(big * (out > 0 ? 1.2 : 0.4 + (1 - s)));
        dummy.updateMatrix();
        dust.setMatrixAt(i, dummy.matrix);
        dustFade.array[i] = 0.55 * strength * smooth(8, 24, a.distanceTo(lens)) * (out > 0 ? 0.75 : smooth(0, 0.1, s) * smooth(1, 0.8, s));
      }
    }
    rain.instanceMatrix.needsUpdate = grit.instanceMatrix.needsUpdate = dust.instanceMatrix.needsUpdate = true;
    dustFade.needsUpdate = true;
    // three bolts into his mouth, new on every beat
    let used = 0;
    const chance = (k) => ((Math.sin((number * 17.31 + k * 91.7) % 1000) * 43758.5453) % 1 + 1) % 1;
    for (let n = 0; n < 3 && beat > 0.2 && pull > 0.3; n += 1) {
      a.set((chance(n) - 0.5) * 160, 90, 40 + chance(n + 7) * 60);
      for (let i = 1; i <= 24; i += 1) {
        b.copy(mouth).sub(a).multiplyScalar(1 / (25 - i)).add(a);
        if (i < 24) b.add(way.set(chance(i * 3 + n) - 0.5, chance(i * 5 + n) - 0.5, chance(i * 7 + n) - 0.5).multiplyScalar(7));
        way.subVectors(b, a);
        const long = way.length();
        dummy.position.copy(a).addScaledVector(way, 0.5);
        dummy.quaternion.setFromUnitVectors(Y, way.normalize());
        dummy.scale.set(0.22 * beat, long, 0.22 * beat);
        dummy.updateMatrix();
        if (used < 90) bolts.setMatrixAt(used++, dummy.matrix);
        a.copy(b);
      }
    }
    bolts.count = used;
    bolts.instanceMatrix.needsUpdate = true;
  };
  return {group, show};
}

// ---- 3. the moon ----
export function buildMoon(random) {
  const group = new THREE.Group();
  const R = 26;
  const uniforms = {t: {value: 0}, crack: {value: 0}, bite: {value: new THREE.Vector4(0, 0, 0, 0)}};
  const moon = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: "varying vec3 spot, n; void main() { spot = position; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, crack; uniform vec4 bite; varying vec3 spot, n; ${NOISE}
      float craters(vec3 p, float size) { vec3 i = floor(p / size); float best = 1.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
          vec3 c = i + vec3(x, y, z); vec3 at = (c + vec3(wh(c), wh(c + 7.0), wh(c + 13.0))) * size; float r = size * (0.2 + wh(c + 3.0) * 0.4);
          float d = length(p - at) / r; if (d < 1.3) best = min(best, d); }
        return best; }
      void main() {
        float eaten = bite.w > 0.0 ? length(spot - bite.xyz) / bite.w + (wf(spot * 0.33) - 0.5) * 0.7 + (wn(spot * 1.3) - 0.5) * 0.12 : 9.0;
        if (eaten < 1.0) discard;
        vec3 light = normalize(vec3(0.72, 0.42, -0.3));          // from the side the lens is on
        vec3 fine = spot * 0.62;
        float one = craters(fine, 6.0), two = craters(fine, 2.4);
        float high = wf(fine * 0.45) - smoothstep(1.0, 0.1, one) * 0.75 + smoothstep(0.28, 0.0, abs(one - 1.02)) * 0.55 - smoothstep(1.0, 0.2, two) * 0.4 + smoothstep(0.3, 0.0, abs(two - 1.02)) * 0.3 + (wf(fine * 1.7) - 0.5) * 0.5 + (wn(spot * 3.0) - 0.5) * 0.25;
        float seas = smoothstep(0.45, 0.6, wf(fine * 0.16 + 4.0));
        vec3 colour = vec3(0.44, 0.45, 0.52) * max(0.05, 0.4 + high * 0.9) * (1.0 - seas * 0.5);
        float shade = 0.14 + 0.74 * clamp(dot(normalize(n), light) + 0.3, 0.0, 1.0);
        colour *= shade;
        vec3 warp = spot + vec3(wf(spot * 0.5), wf(spot * 0.5 + 5.0), wf(spot * 0.5 + 9.0)) * 3.0;
        float vein = abs(wn(warp * 0.42) - 0.5);
        float near = bite.w > 0.0 ? smoothstep(3.2, 1.0, eaten) : 0.0;
        float lines = smoothstep(0.05 * crack + 0.001, 0.0, vein) * step(0.01, crack) * smoothstep(1.0 - crack * 2.2, 1.2 - crack * 2.2, wf(spot * 0.11) + near);
        lines = max(lines, smoothstep(0.03 * crack + 0.001, 0.0, abs(wn(warp * 1.15 + 7.0) - 0.5)) * smoothstep(3.0, 1.1, eaten) * step(0.01, crack));
        float wide = bite.w > 0.0 ? atan(spot.y - bite.y, spot.x - bite.x) : 0.0;          // long splits that run out of the bite
        lines = max(lines, smoothstep(0.09 * crack, 0.0, abs(sin(wide * 3.5 + wf(spot * 0.35) * 6.0))) * smoothstep(1.2 + crack * 2.4, 1.0, eaten) * step(0.01, crack));
        // the splits run out from the hole as dark clefts, and the broken edge stands pale against them
        colour *= 1.0 - 0.85 * lines * smoothstep(2.4, 1.1, eaten);
        colour *= 1.0 - 0.45 * smoothstep(1.45, 1.1, eaten) * step(0.01, crack);
        if (eaten < 1.07) colour = vec3(0.5, 0.48, 0.5) * (0.35 + wn(spot * 1.6)) * shade;
        if (!gl_FrontFacing) colour = vec3(0.02, 0.014, 0.016);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  moon.frustumCulled = false;
  const halo = buildGlow(0x9fb8ff, 46, 0.25);
  // the halo lies behind the moon along each sight line: a flat card through its middle would show inside the hole
  halo.material.vertexShader = `varying vec2 vUv; void main() { vUv = uv; vec4 mid = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float back = 1.0 + ${(R * 1.1).toFixed(1)} / length(mid.xyz);
    float size = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * vec4((mid.xyz + vec3(position.xy * size, 0.0)) * back, 1.0); }`;
  group.add(halo, moon);
  // the inside of the hole: beds of rock of unequal thickness, broken off in steps, each with its lit top and its shadow
  const BEDS = `float beds(vec3 at) { float r = length(at) + (wf(at * 0.4) - 0.5) * 4.2 + (wn(at * 1.5) - 0.5) * 1.1;
      return r * 0.44 + wn(vec3(r * 0.27, 1.0, 2.0)) * 1.5 + wn(vec3(r * 0.71, 4.0, 2.0)) * 0.45; }`;
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(1, 180, 140), new THREE.ShaderMaterial({uniforms, side: THREE.BackSide,
    vertexShader: `uniform vec4 bite; varying vec3 spot; ${NOISE} ${BEDS}
      void main() { vec3 p = normalize(position);
        float lump = 1.06 + (wf(p * 2.6) - 0.5) * 0.3 + (wn(p * 9.0) - 0.5) * 0.08;
        float bed = beds(bite.xyz + p * bite.w * lump);
        lump += (smoothstep(0.0, 0.8, fract(bed)) - 0.5) * (0.05 + wn(vec3(floor(bed), 7.0, 1.0)) * 0.09);    // every bed juts out by its own measure
        spot = bite.xyz + p * bite.w * lump; gl_Position = projectionMatrix * modelViewMatrix * vec4(spot, 1.0); }`,
    fragmentShader: `uniform float t; uniform vec4 bite; varying vec3 spot; ${NOISE} ${BEDS}
      void main() {
        if (length(spot) > ${R.toFixed(1)} - 0.15) discard;
        float deep = clamp((${R.toFixed(1)} - length(spot)) / 19.0, 0.0, 1.0);      // how far under the skin of the moon
        float crag = wf(spot * 0.8), bed = beds(spot), id = floor(bed), in_ = fract(bed);
        float tone = wh(vec3(id, 3.0, 1.0));
        float reach = 0.25 + 1.3 * wn(spot * 0.55 + id);                          // how broad its lit top is here
        float top = smoothstep(0.2, 1.6, beds(spot + vec3(0.0, reach, 0.0)) - bed) * step(id + 0.5, floor(beds(spot + vec3(0.0, reach, 0.0))));
        float under = step(floor(beds(spot - vec3(0.0, reach * 1.3, 0.0))) + 0.5, id);    // the shadow below the bed above
        vec3 face = normalize(cross(dFdx(spot), dFdy(spot)));
        if (dot(face, bite.xyz - spot) < 0.0) face = -face;
        vec3 sun = normalize(vec3(0.72, 0.42, -0.3));
        float wall = smoothstep(-0.35, 0.75, dot(normalize(bite.xyz - spot), sun));    // one wall stands in the sun, the other in shadow
        vec3 rock = mix(vec3(0.075, 0.07, 0.072), vec3(0.37, 0.34, 0.32), tone) * (0.35 + 1.2 * crag) * (0.55 + 0.9 * wn(spot * 2.3));
        rock *= 0.35 + 0.65 * smoothstep(0.02, 0.09, abs(wn(spot * 0.75 + id * 5.0) - 0.5));      // cracks through the bed
        float lit = (0.12 + wall * (0.4 + 1.0 * max(0.0, dot(face, sun)))) * (1.0 + top * 1.5) * (1.0 - under * 0.72);
        vec3 colour = rock * lit * (0.75 + 0.5 * in_) * mix(1.0, 0.07, smoothstep(0.12, 0.7, deep));   // less light reaches down
        vec3 floor_ = bite.xyz - normalize(bite.xyz) * bite.w;                    // the deepest point, where the core shows
        float core = length(spot - floor_) / bite.w + (crag - 0.5) * 0.7 + (tone - 0.5) * 0.2;
        float glow = smoothstep(1.35, 0.3, core);                                  // its light falls on the faces turned to it
        colour += vec3(1.25, 0.3, 0.02) * glow * glow * (0.25 + 2.2 * rock) * (0.15 + max(0.0, dot(face, normalize(floor_ - spot)))) * (1.0 - top * 0.6) * (1.0 + under * 0.8);
        float molten = smoothstep(0.5, 0.18, core + (wn(spot * 1.6) - 0.5) * 0.35);
        colour = mix(colour, vec3(2.3, 0.8, 0.09) * (0.15 + wf(spot * 0.9 - t * 0.5) * wf(spot * 0.9 - t * 0.5) * 3.2), molten);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  cavity.frustumCulled = false;
  moon.add(cavity);
  // the pieces that rain down, glowing
  const COUNT = 420;
  // dark rock with glowing seams, jagged: no two of the same length in each direction
  // every piece is a piece of the moon: grey and cratered outside, and on one side the flat break, still glowing
  const BROKEN = 0.3;                              // two of its sides are broken off flat, so one of them is nearly always seen
  const chip = (detail, deep) => {
    const one = new THREE.IcosahedronGeometry(1, detail);
    const corners = one.attributes.position;
    for (let i = 0; i < corners.count; i += 1) {
      const x = corners.getX(i), y = corners.getY(i), z = corners.getZ(i);
      const lump = 1 + deep * Math.sin(x * 4 + y * 3) * Math.sin(z * 5 - x * 2) + deep * 0.5 * Math.sin(x * 11 + z * 7) * Math.sin(y * 13);
      corners.setXYZ(i, Math.min(BROKEN + 0.1 * Math.sin(y * 9) * Math.sin(z * 8), x * lump), y * lump * 0.85,
        Math.min(BROKEN + 0.1 * Math.sin(x * 8) * Math.sin(y * 10), z * lump));
    }
    one.computeVertexNormals();
    return one;
  };
  const broken = () => {
    const material = new THREE.MeshStandardMaterial({color: 0x9c988f, roughness: 0.92, flatShading: true});
    material.onBeforeCompile = (shader) => {
      // whatever colour the night lamps have, its rock stays as grey as the moon it came from
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `{ vec3 lit_ = max(outgoingLight - totalEmissiveRadiance, 0.0);
        outgoingLight = mix(lit_, vec3(dot(lit_, vec3(0.3, 0.59, 0.11))) * vec3(1.05, 1.0, 0.94), 0.92) * 1.5 + totalEmissiveRadiance; }
        #include <opaque_fragment>`);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRock, vOwn;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOwn = position; vRock = position + float(gl_InstanceID) * 1.93;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRock, vOwn; ${NOISE}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float alongX = smoothstep(${(BROKEN - 0.14).toFixed(2)}, ${(BROKEN - 0.07).toFixed(2)}, vOwn.x);
          float open_ = max(alongX, smoothstep(${(BROKEN - 0.14).toFixed(2)}, ${(BROKEN - 0.07).toFixed(2)}, vOwn.z));
          vec2 face_ = alongX > 0.5 ? vOwn.yz : vOwn.xy;
          float pit = smoothstep(0.34, 0.12, abs(wn(vRock * 3.2) - 0.75));
          diffuseColor.rgb *= (0.45 + wf(vRock * 3.0)) * (1.0 - pit * 0.45);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.035, 0.03) * (0.5 + wn(vRock * 6.0)), open_);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          float band_ = wn(vec3(length(face_) * 7.0 + wf(vRock * 2.0) * 3.0, 1.0, 2.0));
          float heat = smoothstep(1.05, 0.1, length(face_) + (wf(vRock * 4.0) - 0.5) * 0.7);
          totalEmissiveRadiance += open_ * (vec3(3.2, 0.95, 0.07) * heat * (0.45 + band_) + vec3(1.3, 0.3, 0.01) * smoothstep(0.55, 0.8, band_));`);
    };
    return material;
  };
  const rock = chip(1, 0.3);
  const shardMaterial = broken();
  const shards = new THREE.InstancedMesh(rock, shardMaterial, COUNT);
  const trails = new THREE.InstancedMesh(new THREE.ConeGeometry(0.6, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({color: 0xff8a30, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false}), COUNT);
  shards.frustumCulled = trails.frustumCulled = false;
  group.add(shards, trails);
  // pieces as large as cities: they break out of the hole, turn slowly, fall and strike the world
  const BIG = 14;
  const boulders = new THREE.InstancedMesh(chip(4, 0.3), shardMaterial, BIG);
  // where one strikes: a broken ring of dust clouds, near and far, and chips of its own rock thrown up
  const PUFFS = 34, CHIPS = 14;
  const puffFade = new THREE.InstancedBufferAttribute(new Float32Array(BIG * PUFFS), 1);
  const puff = new THREE.PlaneGeometry(2, 2);
  puff.setAttribute("aFade", puffFade);
  const clouds = new THREE.InstancedMesh(puff, new THREE.ShaderMaterial({transparent: true, depthWrite: false,
    vertexShader: `attribute float aFade; varying vec2 vUv; varying float vFade, vSeed;
      void main() { vUv = uv; vFade = aFade; vSeed = float(gl_InstanceID) * 1.7;
        vec4 mid = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * (mid + vec4(position.xy * length(instanceMatrix[0].xyz), 0.0, 0.0)); }`,
    fragmentShader: `varying vec2 vUv; varying float vFade, vSeed; ${NOISE}
      void main() { vec2 p = vUv * 2.0 - 1.0; float n = wf(vec3(p * 2.8, vSeed));
        float soft = smoothstep(1.0, 0.1, length(p) + (n - 0.5) * 1.5);
        vec3 colour = mix(vec3(0.085, 0.062, 0.055), vec3(0.3, 0.27, 0.26), smoothstep(0.25, 0.75, n + p.y * 0.3));
        gl_FragColor = vec4(colour, soft * vFade); }`}), BIG * PUFFS);
  const thrown = new THREE.InstancedMesh(chip(0, 0.3), shardMaterial, BIG * CHIPS);
  const grain = (i) => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
  boulders.frustumCulled = clouds.frustumCulled = thrown.frustumCulled = false;
  clouds.renderOrder = 4;
  group.add(boulders, clouds, thrown);
  const bigList = Array.from({length: BIG}, (_, i) => {
    const side = i % 2 ? 1 : -1;
    // all of them fly to the side away from the lens, so none comes between it and him
    return {size: 2.0 + random() * 3.0, late: i * 0.16 + random() * 0.2, way: new THREE.Vector3(-(4 + random() * 19) * (side > 0 ? 0.5 : 1), 3 + random() * 8, -12 + random() * 32), spin: random() * 1.4 - 0.7, turn: random() * 6};
  });
  const GRAVITY = 8;
  const list = Array.from({length: COUNT}, (_, i) => ({
    way: new THREE.Vector3(0.25 - random() * 1.5, random() * 1.1 - 0.35, random() * 1.5 - 0.5).normalize(),speed: 8 + random() * 34, size: 0.2 + random() ** 3 * 1.6,
    late: i < 220 ? random() * 0.15 : 0.3 + random() * 3.6, x: (random() - 0.5) * 130, z: (random() - 0.5) * 110, fall: 24 + random() * 22, spin: random() * 9,
  }));
  const dummy = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0), was = new THREE.Vector3();
  const show = (t, {since, at, beat}) => {
    uniforms.t.value = t;
    shards.visible = trails.visible = boulders.visible = clouds.visible = thrown.visible = since > 0;
    cavity.visible = uniforms.bite.value.w > 0;
    halo.material.uniforms.power.value = 0.2 + beat * 0.15;
    if (since <= 0) return;
    bigList.forEach((item, i) => {
      const age = Math.max(0, since - item.late);
      // when it meets the ground
      const hit = (item.way.y + Math.sqrt(item.way.y ** 2 + 2 * GRAVITY * at.y)) / GRAVITY;
      const own = Math.min(age, hit);
      dummy.position.copy(at).addScaledVector(item.way, own);
      // they break out of the moon beyond the hole, not out of his mouth
      dummy.position.x -= 11;
      dummy.position.z += 6;
      dummy.position.y = at.y + item.way.y * own - GRAVITY * own * own / 2;
      dummy.rotation.set(item.turn + own * item.spin, item.turn * 2 + own * item.spin * 0.6, item.turn);
      const down = Math.max(0, age - hit);
      dummy.scale.setScalar(Math.max(0.0001, since < item.late ? 0 : item.size * clamp(own * 3) * (1 - smooth(0, 0.3, down))));
      dummy.updateMatrix();
      boulders.setMatrixAt(i, dummy.matrix);
      // the strike: dust that runs outward in clumps with gaps between them, and chips on their own arcs
      const x = dummy.position.x, z = dummy.position.z, live = down > 0 && down < 1.8;
      const ground = (px, pz) => -(px * px + pz * pz) / 260;       // the world curves away from under him
      dummy.rotation.set(0, 0, 0);
      for (let k = 0; k < PUFFS; k += 1) {
        const n = i * PUFFS + k, a = grain(n), b = grain(n + 500), c = grain(n + 900);
        const turn = ((k + a) / PUFFS) * Math.PI * 2;
        const far = item.size * (0.6 + down * 3.4) * (0.55 + b * 0.8);
        dummy.position.set(x + Math.cos(turn) * far, 0, z + Math.sin(turn) * far);
        dummy.position.y = ground(dummy.position.x, dummy.position.z) + c * item.size * (0.3 + down * 1.3);
        const there = live && Math.sin(turn * 3 + i) + Math.sin(turn * 5 + i * 2.3) > -0.55;    // whole arcs are missing
        dummy.scale.setScalar(there ? item.size * (0.25 + c * c * 0.9) * (0.6 + down * 0.8) : 0.0001);
        dummy.updateMatrix();
        clouds.setMatrixAt(n, dummy.matrix);
        puffFade.array[n] = there ? 0.75 * smooth(0, 0.15, down) * (1 - down / 1.8) * (0.5 + a) : 0;
      }
      for (let k = 0; k < CHIPS; k += 1) {
        const n = i * CHIPS + k, a = grain(n + 40), b = grain(n + 77), c = grain(n + 123);
        const turn = a * Math.PI * 2, far = down * item.size * (1.5 + b * 4);
        dummy.position.set(x + Math.cos(turn) * far, 0, z + Math.sin(turn) * far);
        dummy.position.y = ground(dummy.position.x, dummy.position.z) + down * (6 + c * 9) - down * down * GRAVITY / 2;
        dummy.rotation.set(t * 3 + n, t * 2 + n * 2, n);
        dummy.scale.setScalar(live && dummy.position.y > ground(x, z) ? item.size * (0.08 + c * c * 0.22) : 0.0001);
        dummy.updateMatrix();
        thrown.setMatrixAt(n, dummy.matrix);
      }
    });
    boulders.instanceMatrix.needsUpdate = clouds.instanceMatrix.needsUpdate = thrown.instanceMatrix.needsUpdate = puffFade.needsUpdate = true;
    const spotOf = (item, i, age, into) => {
      if (i < 220) return into.copy(at).addScaledVector(item.way, item.speed * (1 - Math.exp(-age * 1.6)) / 1.6).setY(Math.max(0.5, at.y + item.way.y * item.speed * (1 - Math.exp(-age * 1.6)) / 1.6 - age * age * 2.2));
      return into.set(item.x + age * 6, Math.max(0.5, 75 - age * item.fall), item.z + age * 3);
    };
    list.forEach((item, i) => {
      const age = since - item.late;
      const size = age < 0 ? 0 : item.size * (i < 220 ? 0.85 : 0.9);
      spotOf(item, i, Math.max(0, age), dummy.position);
      dummy.rotation.set(t * item.spin, t * item.spin * 0.7, item.spin);
      // what has reached the ground sinks away
      dummy.scale.setScalar(Math.max(0.0001, size * smooth(0.6, 7, dummy.position.y)));
      dummy.updateMatrix();
      shards.setMatrixAt(i, dummy.matrix);
      spotOf(item, i, Math.max(0, age - 0.12), was).sub(dummy.position);
      const long = was.length();
      dummy.quaternion.setFromUnitVectors(Y, was.normalize());
      dummy.scale.set(size * 0.4, Math.min(3.5, long * 1.2), size * 0.4);    // a short glow behind each piece, never a bar across the picture
      if (age < 0 || dummy.position.y < 0.8) dummy.scale.setScalar(0.0001);
      dummy.updateMatrix();
      trails.setMatrixAt(i, dummy.matrix);
    });
    shards.instanceMatrix.needsUpdate = trails.instanceMatrix.needsUpdate = true;
  };
  return {group, moon, halo, uniforms, show, R};
}

// the world seen from as high as he now is: its curve, its cities as points of light, a rim of air
export function buildPlanet(random) {
  const R = 130;
  const uniforms = {beat: {value: 0}, t: {value: 0}, dark: {value: 0}, shine: {value: new THREE.Color(1, 0.62, 0.22)}};
  const group = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 192, 128), new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec3 spot, n; void main() { spot = position; n = normalize(normalMatrix * normal); vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float beat, t, dark; uniform vec3 shine; varying vec3 spot, n; ${NOISE}
      void main() {
        float land = smoothstep(0.47, 0.52, wf(spot * 0.028));
        vec3 colour = mix(vec3(0.006, 0.02, 0.055), vec3(0.028, 0.042, 0.035) * (0.5 + wf(spot * 0.2)), land);
        float towns = smoothstep(0.48, 0.72, wf(spot * 0.085 + 3.0)) * land;
        vec2 cell = spot.xz * 1.1;
        float dots = step(0.55, wh(vec3(floor(cell), 1.0))) * smoothstep(0.5, 0.2, length(fract(cell) - 0.5));
        float roads = smoothstep(0.012, 0.0, abs(wn(spot * 0.16) - 0.5)) * land;
        colour += shine * (dots * towns * 1.7 + roads * 0.22) * (0.75 + beat * 0.6) * (1.0 - dark);
        float cloud = smoothstep(0.55, 0.75, wf(spot * 0.05 + vec3(t * 0.03, 0.0, 0.0)));
        colour = mix(colour, vec3(0.08, 0.1, 0.18), cloud * 0.6);
        float rim = pow(1.0 - clamp(abs(n.z), 0.0, 1.0), 14.0);
        colour += vec3(0.1, 0.32, 0.9) * rim * 0.7;
        gl_FragColor = vec4(colour * (1.0 - dark), 1.0);
      }`}));
  ball.position.y = -R - 0.2;
  group.add(ball);
  // what he towers over: mountain ranges no higher than his knees, and cities whose towers are smaller than his claws
  const range = buildRange(random, {turns: 360, steps: 46});
  range.scale.set(0.15, 0.085, 0.15);
  range.position.y = -2.4;
  group.add(range);
  const COUNT = 1400;
  const towns = buildTowers(COUNT);
  const centres = Array.from({length: 24}, () => [random() * Math.PI * 2, 34 + random() * 40]);
  for (let i = 0; i < COUNT; i += 1) {
    const [turn, far] = centres[i % centres.length];
    const x = Math.sin(turn) * far + (random() - 0.5) * 11, z = Math.cos(turn) * far + (random() - 0.5) * 11;
    const wide = 0.35 + random() * 0.55;
    towns.set(i, x, Math.sqrt(R * R - x * x - z * z) - R - 0.3, z, wide, 0.5 + random() ** 3 * 2.8, wide, {tilt: Math.asin(z / R), roll: -Math.asin(x / R), seed: random() * 20});
    towns.light(i, random(), 0);
  }
  towns.moved();
  towns.lit();
  towns.tone({bars: [0xffa040, 0xffc870, 0xd8ecff], fog: new THREE.Color(0x050a18), sky: 0x0a1840, key: 0xdce8ff, rim: 0x6090ff, near: 120, far: 500, beat: 0});
  group.add(towns);
  return {group, uniforms};
}

// light that breaks out of every seam of him
export function buildBeams(random) {
  const COUNT = 46;
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {power: {value: 0}},
    vertexShader: `varying float along; varying vec3 n, look; void main() { along = position.y; n = normalMatrix * mat3(instanceMatrix) * normal;
      vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); look = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float power; varying float along; varying vec3 n, look;
      void main() { float face = abs(dot(normalize(n + vec3(1e-5)), normalize(look))); gl_FragColor = vec4(vec3(1.0, 0.72, 0.34) * pow(face, 2.0) * pow(clamp(1.0 - along, 0.0, 1.0), 1.5) * power, 1.0); }`});
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 0.06, 1, 10, 1, true).translate(0, 0.5, 0), material, COUNT);
  mesh.frustumCulled = false;
  const list = Array.from({length: COUNT}, () => ({z: -5 + random() * 11, turn: random() * 6.28, tilt: random() - 0.5, long: 16 + random() * 30, wide: 0.5 + random() * 1.8, late: random()}));
  const dummy = new THREE.Object3D(), way = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  mesh.show = (t, power, beat) => {
    mesh.visible = power > 0.01;
    material.uniforms.power.value = power * (0.3 + beat * 0.25);
    list.forEach((beam, i) => {
      way.set(Math.cos(beam.turn), Math.sin(beam.turn), beam.tilt + Math.sin(t * 0.7 + i) * 0.25).normalize();
      dummy.position.set(way.x * 1.6, 7.2 + way.y * 1.8, beam.z);
      dummy.quaternion.setFromUnitVectors(Y, way);
      const grown = clamp(power * 1.6 - beam.late * 0.6);
      dummy.scale.set(beam.wide, Math.max(0.001, beam.long * grown), beam.wide);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}
