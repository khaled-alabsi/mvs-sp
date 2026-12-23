// The three extreme events of "Devour": a whole city block in his jaws and the way down his throat, the breath that pulls everything in, and
// the bite out of the moon.
import * as THREE from "three";
import {addRod, box, buildGear, buildPile, buildTooth} from "./maw-parts.js";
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
  const kinds = [car("red"), car("yellow"), car("blue"), car("cream"),
    shapeOf((pile) => { pile.add(box(3.4, 2.0, 3.0), "cream"); pile.add(new THREE.ConeGeometry(2.7, 1.8, 4), "red", {at: [0, 1.9, 0], turn: [0, Math.PI / 4, 0]}); }),
    shapeOf((pile) => { pile.add(new THREE.CylinderGeometry(0.25, 0.4, 2, 8), "rust", {at: [0, -1, 0]}); for (let i = 0; i < 3; i += 1) pile.add(new THREE.ConeGeometry(1.7 - i * 0.35, 1.8, 9), "green", {at: [0, i * 1.0, 0]}); }),
    shapeOf((pile) => pile.add(new THREE.IcosahedronGeometry(1.6, 0), "iron")),
    shapeOf((pile) => pile.add(box(2, 1.8, 5, 0.1), "orange")),
    shapeOf((pile) => pile.add(box(3.6, 0.2, 2.4, 0.05), "steel"))];
  const EACH = 46;
  const swarms = kinds.map((shape) => {
    const mesh = new THREE.InstancedMesh(shape, material, EACH);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, list: Array.from({length: EACH}, () => ({phase: random(), turn: random() * 6.28, far: 0.35 + random() * 0.65, speed: 0.75 + random() * 0.5, spin: [random() * 6 - 3, random() * 6 - 3, random() * 6 - 3], size: 0.5 + random() * 0.9, wide: random()}))};
  });
  // the ground breaks into slabs that rise
  const slabs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0x2c2838, roughness: 0.95, flatShading: true}), 260);
  slabs.frustumCulled = false;
  group.add(slabs);
  const slabList = Array.from({length: 260}, () => ({turn: random() * 6.28, far: 16 + random() ** 0.8 * 90, size: 0.6 + random() ** 2 * 4.5, high: 2 + random() * 26, late: random(), spin: random() * 6}));
  // the sea, drawn up as ropes of water
  const water = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {t: {value: 0}, power: {value: 1}, way: {value: 1}},
    vertexShader: "uniform float t; varying vec2 vUv; varying vec3 n, look; void main() { vUv = uv; vec3 p = position + normal * sin(uv.x * 40.0 - t * 14.0 + uv.y * 12.0) * 0.35; n = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(p, 1.0); look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float t, power, way; varying vec2 vUv; varying vec3 n, look; ${NOISE}
      void main() { float rim = 1.0 - abs(dot(normalize(n), normalize(look)));
        float flow = wf(vec3(vUv.x * 30.0 - t * 9.0 * way, vUv.y * 10.0, 0.0));
        vec3 colour = mix(vec3(0.03, 0.22, 0.34), vec3(0.75, 0.95, 1.0), smoothstep(0.45, 0.8, flow) * 0.8 + rim * 0.5);
        gl_FragColor = vec4(colour * 1.15, (0.55 + rim * 0.35 + flow * 0.3) * power); }`});
  const ropes = [new THREE.Mesh(new THREE.BufferGeometry(), water), new THREE.Mesh(new THREE.BufferGeometry(), water)];
  for (const rope of ropes) { rope.frustumCulled = false; group.add(rope); }
  // streaks of the air drawn in, and lightning
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 1), new THREE.MeshBasicMaterial({color: 0xbfa8ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false}), 340);
  streaks.frustumCulled = false;
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), lit(0xcfc4ff, 5), 90);
  bolts.frustumCulled = false;
  group.add(streaks, bolts);
  const streakList = Array.from({length: 340}, () => ({phase: random(), turn: random() * 6.28, wide: random()}));
  const waves = [0, 1, 2, 3].map(() => {
    const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 80), new THREE.MeshBasicMaterial({color: 0xe0d0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
    group.add(wave);
    return wave;
  });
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
      const far = (1 - s) ** 1.25 * 120;
      const r = 1.2 + far * 0.34 * wide + Math.max(0, far - 40) * 0.1;
      const spin = turn + s * s * 9 + t * 0.6;
      into.copy(mouth).addScaledVector(axis, far).addScaledVector(side, Math.cos(spin) * r).addScaledVector(up, Math.sin(spin) * r);
      into.y = Math.max(into.y, 0.6);
      return into;
    };
    const flow = out > 0 ? -1 : 1;
    swarms.forEach(({mesh, list}) => {
      list.forEach((item, i) => {
        const phase = out > 0 ? (item.phase * 0.42 + outAge * 0.17 * item.speed) : (item.phase + age * 0.2 * item.speed + age * age * 0.012) % 1;
        const s = out > 0 ? clamp(1 - phase) : phase;
        const gone = out > 0 ? phase > 1 : false;
        spot(s, item.turn, item.far, dummy.position);
        dummy.rotation.set(t * item.spin[0], t * item.spin[1], t * item.spin[2]);
        const size = gone ? 0 : item.size * 1.5 * clamp(Math.max(pull, out) * 1.6 - item.phase * 0.5) * mix(1, 0.15, smooth(0.86, 1, s)) * smooth(0, 0.08, s);
        dummy.scale.setScalar(Math.max(0.0001, size * clear(dummy.position, size)));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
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
    water.uniforms.t.value = t;
    water.uniforms.way.value = flow;
    water.uniforms.power.value = clamp(pull * 1.5) * (1 - out * 0.7);
    ropes.forEach((rope, k) => {
      const half = k ? 1 : -1;
      const reach = smooth(0.8 + k * 0.6, 3.2 + k * 0.6, age);
      // both come from the far side of the lens
      const far = lens.x > 0 ? -1 : 1;
      const start = new THREE.Vector3(far * (34 + k * 30), 0, 40 + half * 24);
      const points = [start, new THREE.Vector3(far * (28 + k * 18), 24 + Math.sin(t * 2.2 + k) * 4, 40 + half * 12), new THREE.Vector3(far * 5 + Math.sin(t * 3 + k * 2) * 6, mouth.y + 9 + Math.cos(t * 2.6) * 3, mouth.z + 20), mouth.clone()];
      const curve = new THREE.CatmullRomCurve3(points);
      const shown = [];
      for (let i = 0; i <= 24; i += 1) shown.push(curve.getPoint((i / 24) * Math.max(0.02, reach)));
      rope.geometry.dispose();
      rope.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shown), 64, 1.5 - k * 0.3 + beat * 0.6, 9);
      rope.visible = reach > 0.03;
    });
    streakList.forEach((item, i) => {
      const s = (((item.phase + t * 0.8 * flow) % 1) + 1) % 1;
      spot(s, item.turn, item.wide * 1.3, a);
      spot(Math.min(1, s + 0.035), item.turn, item.wide * 1.3, b);
      way.subVectors(b, a);
      dummy.position.copy(a).addScaledVector(way, 0.5);
      dummy.lookAt(b);
      dummy.scale.set(0.4 + beat, 0.4 + beat, Math.max(0.001, way.length() * 0.75 * Math.max(pull, out) * clear(dummy.position, 1)));
      dummy.updateMatrix();
      streaks.setMatrixAt(i, dummy.matrix);
    });
    streaks.instanceMatrix.needsUpdate = true;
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
    waves.forEach((wave, i) => {
      const own = outAge - i * 0.32;
      wave.visible = out > 0 && own > 0 && own < 1.3;
      if (!wave.visible) return;
      wave.position.copy(mouth).addScaledVector(axis, own * 55);
      wave.lookAt(mouth);
      wave.scale.setScalar(4 + own * 42);
      wave.material.opacity = 0.45 * (1 - own / 1.3) * smooth(12, 30, wave.position.distanceTo(lens));
    });
  };
  return {group, show};
}

// ---- 3. the moon ----
export function buildMoon(random) {
  const group = new THREE.Group();
  const R = 11;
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
        float eaten = bite.w > 0.0 ? length(spot - bite.xyz) / bite.w + (wf(spot * 0.7) - 0.5) * 0.45 : 9.0;
        if (eaten < 1.0) discard;
        vec3 light = normalize(vec3(0.72, 0.42, -0.3));          // from the side the lens is on
        float one = craters(spot, 6.0), two = craters(spot, 2.4);
        float high = wf(spot * 0.45) - smoothstep(1.0, 0.1, one) * 0.75 + smoothstep(0.28, 0.0, abs(one - 1.02)) * 0.55 - smoothstep(1.0, 0.2, two) * 0.4 + smoothstep(0.3, 0.0, abs(two - 1.02)) * 0.3 + (wf(spot * 1.7) - 0.5) * 0.5;
        float seas = smoothstep(0.45, 0.6, wf(spot * 0.16 + 4.0));
        vec3 colour = vec3(0.44, 0.45, 0.52) * max(0.05, 0.4 + high * 0.9) * (1.0 - seas * 0.5);
        float shade = 0.2 + 1.0 * clamp(dot(normalize(n), light) + 0.3, 0.0, 1.0);
        colour *= shade;
        vec3 warp = spot + vec3(wf(spot * 0.5), wf(spot * 0.5 + 5.0), wf(spot * 0.5 + 9.0)) * 3.0;
        float vein = abs(wn(warp * 0.42) - 0.5);
        float near = bite.w > 0.0 ? smoothstep(3.2, 1.0, eaten) : 0.0;
        float lines = smoothstep(0.05 * crack + 0.001, 0.0, vein) * step(0.01, crack) * smoothstep(1.0 - crack * 2.2, 1.2 - crack * 2.2, wf(spot * 0.11) + near);
        lines = max(lines, smoothstep(0.03 * crack + 0.001, 0.0, abs(wn(warp * 1.15 + 7.0) - 0.5)) * smoothstep(3.0, 1.1, eaten) * step(0.01, crack));
        float wide = bite.w > 0.0 ? atan(spot.y - bite.y, spot.x - bite.x) : 0.0;          // long splits that run out of the bite
        lines = max(lines, smoothstep(0.09 * crack, 0.0, abs(sin(wide * 3.5 + wf(spot * 0.35) * 6.0))) * smoothstep(1.2 + crack * 2.4, 1.0, eaten) * step(0.01, crack));
        colour = colour * (1.0 - 0.3 * step(0.01, crack)) + vec3(1.9, 0.75, 0.12) * lines;
        // the bitten edge burns; inside, dark broken rock with a few hot veins
        if (!gl_FrontFacing) colour = vec3(0.05, 0.022, 0.018) * (0.4 + wf(spot * 1.4) * 1.6) + vec3(1.7, 0.45, 0.04) * smoothstep(0.07, 0.0, abs(wn(spot * 0.75 + t * 0.15) - 0.5));
        if (eaten < 1.13) colour = vec3(2.0, 0.8, 0.14) * (0.5 + wn(spot * 2.0));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  moon.frustumCulled = false;
  const halo = buildGlow(0x9fb8ff, 20, 0.25);
  group.add(halo, moon);
  // the pieces that rain down, glowing
  const COUNT = 420;
  // dark rock with glowing seams, jagged: no two of the same length in each direction
  const rock = new THREE.IcosahedronGeometry(1, 1);
  const corners = rock.attributes.position;
  for (let i = 0; i < corners.count; i += 1) {
    const x = corners.getX(i), y = corners.getY(i), z = corners.getZ(i);
    const lump = 1 + 0.45 * Math.sin(x * 9 + y * 4) * Math.sin(z * 7 + x * 3);
    corners.setXYZ(i, x * lump * 1.3, y * lump * 0.65, z * lump * 0.85);
  }
  rock.computeVertexNormals();
  const shardMaterial = new THREE.MeshStandardMaterial({color: 0x6c7288, roughness: 0.85, flatShading: true});
  shardMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRock;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRock = position + float(gl_InstanceID) * 0.37;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRock; ${NOISE}`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat seam = smoothstep(0.09, 0.0, abs(wn(vRock * 2.6) - 0.5)); totalEmissiveRadiance += vec3(2.2, 0.7, 0.1) * seam;");
  };
  const shards = new THREE.InstancedMesh(rock, shardMaterial, COUNT);
  const trails = new THREE.InstancedMesh(new THREE.ConeGeometry(0.6, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({color: 0xff8a30, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false}), COUNT);
  shards.frustumCulled = trails.frustumCulled = false;
  group.add(shards, trails);
  const list = Array.from({length: COUNT}, (_, i) => ({
    way: new THREE.Vector3((random() - 0.5) * 2, random() * 1.1 - 0.35, random() * 1.5 - 0.5).normalize(), speed: 8 + random() * 34, size: 0.2 + random() ** 3 * 1.6,
    late: i < 220 ? random() * 0.15 : 0.3 + random() * 3.6, x: (random() - 0.5) * 130, z: (random() - 0.5) * 110, fall: 24 + random() * 22, spin: random() * 9,
  }));
  const dummy = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0), was = new THREE.Vector3();
  const show = (t, {since, at, beat}) => {
    uniforms.t.value = t;
    shards.visible = trails.visible = since > 0;
    halo.material.uniforms.power.value = 0.2 + beat * 0.15;
    if (since <= 0) return;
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
      dummy.scale.set(size * 0.75, Math.min(9, long * 2.2), size * 0.75);
      if (age < 0 || dummy.position.y < 0.8) dummy.scale.setScalar(0.0001);
      dummy.updateMatrix();
      trails.setMatrixAt(i, dummy.matrix);
    });
    shards.instanceMatrix.needsUpdate = trails.instanceMatrix.needsUpdate = true;
  };
  return {group, moon, halo, uniforms, show, R};
}

// the world seen from as high as he now is: its curve, its cities as points of light, a rim of air
export function buildPlanet() {
  const R = 190;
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
