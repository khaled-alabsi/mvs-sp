// What flies and flashes in `scream`: the picture's lens that bends the air round each wave of sound, the rings of the scream, lightning,
// rain, embers from the mouth, the blade of her voice, and the quiet guests.
import * as THREE from "three";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildPunk, buildPunkMaterial} from "./scream-gang.js";
import {NOISE} from "./scream-glsl.js";
import {clamp, mix, smooth} from "./song.js";

const SCREEN = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const BENDS = 5;
const UP = new THREE.Vector3(0, 1, 0);

export function buildFilm(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4}));
  const bend = new ShaderPass({
    uniforms: {tDiffuse: {value: null}, ring: {value: Array.from({length: BENDS}, () => new THREE.Vector4())}, aspect: {value: size.x / size.y}},
    vertexShader: SCREEN,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec4 ring[${BENDS}]; uniform float aspect; varying vec2 vUv;
      void main() {
        vec2 shift = vec2(0.0); float shine = 0.0;
        for (int i = 0; i < ${BENDS}; i++) {
          if (ring[i].w <= 0.0) continue;
          vec2 away = (vUv - ring[i].xy) * vec2(aspect, 1.0);
          float far = length(away), d = (far - ring[i].z) / (0.018 + ring[i].z * 0.07);
          float wave = exp(-d * d);
          shift += away / max(far, 1e-4) * wave * d * ring[i].w * 0.045 / vec2(aspect, 1.0);
          shine += wave * ring[i].w;
        }
        vec3 colour = vec3(texture2D(tDiffuse, vUv - shift * 1.12).r, texture2D(tDiffuse, vUv - shift).g, texture2D(tDiffuse, vUv - shift * 0.88).b);
        // a tiny glint on polished stone or steel can be a hundred times white; held down, so it stays a glint in the glow
        gl_FragColor = vec4(clamp(colour * (1.0 + shine * 0.22), 0.0, 2.6), 1.0);
      }`,
  });
  const bloom = new UnrealBloomPass(size, 0.4, 0.5, 0.88);
  const lens = new ShaderPass({
    uniforms: {tDiffuse: {value: null}, split: {value: 0}, seed: {value: 0}, lift: {value: 0}},
    vertexShader: SCREEN,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float split, seed, lift; varying vec2 vUv;
      void main() {
        vec2 away = vUv - 0.5;
        vec2 shift = away * min(split, 1.0) * 0.012;
        vec3 colour = vec3(texture2D(tDiffuse, vUv + shift).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - shift).b);
        vec3 deep = clamp(colour, 0.0, 1.0);
        deep = deep * deep * (3.0 - 2.0 * deep);
        colour = mix(colour, deep, 0.22);
        colour = mix(vec3(dot(colour, vec3(0.3, 0.59, 0.11))), colour, 1.08);
        colour = colour * (1.0 + lift) + vec3(0.006, 0.007, 0.012);
        colour *= 1.0 - 0.55 * dot(away, away);
        float grain = fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        gl_FragColor = vec4(colour + grain * 0.02, 1.0);
      }`,
  });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bend);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(lens);
  return {bloom, bend: bend.uniforms.ring.value, render(t, split, lift) {
    lens.uniforms.split.value = split;
    lens.uniforms.lift.value = lift;
    lens.uniforms.seed.value = (t * 60) % 97;
    composer.render();
  }};
}

const additive = (uniforms, fragmentShader, vertexShader = "varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }") =>
  new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide});

// The scream as it can be seen: walls of sound that leave the mouth and grow as they go
export function buildRings(count = 7) {
  const geometry = new THREE.RingGeometry(0.62, 1.12, 96, 6);
  const group = new THREE.Group();
  const list = Array.from({length: count}, (_, i) => {
    const uniforms = {power: {value: 0}, seed: {value: i * 7.3}, age: {value: 0}, tint: {value: new THREE.Color()}};
    const mesh = new THREE.Mesh(geometry, additive(uniforms, `uniform float power, seed, age; uniform vec3 tint; varying vec3 vAt; ${NOISE}
      void main() {
        float r = length(vAt.xy), turn = atan(vAt.y, vAt.x);
        vec3 p = vec3(cos(turn) * 5.0, sin(turn) * 5.0, seed + age * 3.0);
        float ragged = noise3(p * 1.4) * 0.09;
        float front = exp(-pow((r - 0.99 + ragged * 0.5) / 0.012, 2.0));
        float second = exp(-pow((r - 0.88 + ragged) / 0.02, 2.0)) * 0.4;
        float body = smoothstep(0.64, 0.99, r) * step(r, 1.0) * pow(noise3(vec3(turn * 22.0, r * 2.0 - age * 4.0, seed)), 3.0) * 0.55;
        gl_FragColor = vec4((tint * (second + body) + mix(tint, vec3(1.0), 0.65) * front) * power, 1.0);
      }`));
    mesh.renderOrder = 6;
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, uniforms};
  });
  return {group, show(waves, from, way) {
    // `waves`: [{age, power, colour}], the youngest first
    list.forEach(({mesh, uniforms}, i) => {
      const wave = waves[i];
      mesh.visible = Boolean(wave);
      if (!wave) return;
      const far = 3 + wave.age * 105;
      mesh.position.copy(from).addScaledVector(way, far);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), way);
      mesh.scale.setScalar(5.5 + far * 0.5);
      uniforms.power.value = wave.power * Math.exp(-wave.age * 3.2) * smooth(0, 0.05, wave.age) * 1.25;
      uniforms.age.value = wave.age;
      uniforms.tint.value.set(wave.colour);
    });
  }};
}

// A branched bolt from (0, 0, 0) up to the clouds
function boltShape(random, wide) {
  const parts = [];
  const run = (from, to, thick, depth) => {
    let points = [from, to];
    for (let round = 0; round < 6 - depth; round += 1) {
      const next = [points[0]];
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1], b = points[i], far = a.distanceTo(b);
        next.push(a.clone().lerp(b, 0.5).add(new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.4, random() - 0.5).multiplyScalar(far * 0.36)), b);
      }
      points = next;
    }
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1], b = points[i], way = b.clone().sub(a);
      const own = thick * (1 - (i / points.length) * (depth ? 0.85 : 0.3)) * wide;
      const geometry = new THREE.CylinderGeometry(own, own, way.length() * 1.05, 4, 1, true);
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()));
      geometry.translate(...a.clone().lerp(b, 0.5).toArray());
      parts.push(geometry);
      if (!depth && i % 11 === 5 && random() < 0.8) run(a, a.clone().add(new THREE.Vector3((random() - 0.5) * 80, -25 - random() * 40, (random() - 0.5) * 80)), thick * 0.45, 2);
    }
  };
  run(new THREE.Vector3((random() - 0.5) * 80, 250, (random() - 0.5) * 80), new THREE.Vector3(0, 0, 0), 0.55, 0);
  return mergeGeometries(parts);
}

export function buildBolts(random, variants = 7) {
  const group = new THREE.Group();
  const core = new THREE.MeshBasicMaterial({color: new THREE.Color(5, 5.4, 7)});
  const halo = new THREE.MeshBasicMaterial({color: 0x6a58ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false});
  const list = Array.from({length: variants}, () => {
    const one = new THREE.Group();
    const seed = Math.floor(random() * 1e6);
    const again = () => { let s = seed; return () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }; };
    one.add(new THREE.Mesh(boltShape(again(), 1), core), new THREE.Mesh(boltShape(again(), 4.5), halo));
    one.visible = false;
    group.add(one);
    return one;
  });
  return {group, show(strikes) {
    // `strikes`: [{age, at, variant}]
    for (const one of list) one.visible = false;
    for (const {age, at, variant} of strikes) {
      const one = list[variant % variants];
      one.visible = age >= 0 && age < 0.26 && !(age > 0.08 && age < 0.12);
      one.position.copy(at);
    }
  }};
}

// Rain as short streaks in a box that goes with the camera. `rise` turns it upwards
export function buildRain(random, count = 2600) {
  const position = [], seed = [];
  for (let i = 0; i < count; i += 1) {
    const spot = [random(), random(), random()];
    for (const end of [0, 1]) { position.push(...spot); seed.push(end, random()); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aEnd", new THREE.Float32BufferAttribute(seed, 2));
  const uniforms = {way: {value: 0}, length_: {value: 3}, power: {value: 1}, tint: {value: new THREE.Color(0x9fb4e0)}, upward: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 aEnd; uniform float way, length_, upward; varying float vShine;
      void main() {
        vec3 box = vec3(130.0, 90.0, 130.0);
        vec3 place = position * box;
        float fall = way * (0.8 + aEnd.y * 0.4) * (upward > 0.5 ? 0.22 : -1.0);
        vec3 ahead = normalize(vec3(viewMatrix[0][2], 0.0, viewMatrix[2][2])) * -55.0;
        vec3 middle = cameraPosition + ahead;
        place = mod(place + vec3(0.0, fall, 0.0) - middle + box * 0.5, box) - box * 0.5 + middle;
        place += vec3(0.16, 1.0, 0.05) * aEnd.x * length_ * (upward > 0.5 ? 0.25 : 1.0);
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vShine = smoothstep(3.0, 14.0, -seen.z) * smoothstep(110.0, 40.0, -seen.z) * (upward > 0.5 ? 1.0 : (aEnd.x * 0.8 + 0.2)) * step(0.0, place.y);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "uniform float power; uniform vec3 tint; varying float vShine; void main() { gl_FragColor = vec4(tint * vShine * power, 1.0); }",
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  return {lines, uniforms};
}

// Glowing drops that rise from the plain in the quiet parts
export function buildBeads(random, count = 700) {
  const position = [], seed = [];
  for (let i = 0; i < count; i += 1) {
    const turn = random() * Math.PI * 2, far = 20 + random() * 110;
    position.push(Math.sin(turn) * far, random(), Math.cos(turn) * far);
    seed.push(random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
  const uniforms = {now: {value: 0}, power: {value: 0}, high: {value: 1}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float now, high; varying float vShine; varying vec3 vTint;
      void main() {
        float share = fract(position.y + now * (0.05 + aSeed * 0.07));
        vec3 place = vec3(position.x + sin(now + aSeed * 30.0), share * 75.0, position.z);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        vShine = smoothstep(0.0, 0.1, share) * (1.0 - share);
        vTint = aSeed < 0.5 ? vec3(1.0, 0.25, 0.6) : aSeed < 0.8 ? vec3(1.0, 0.75, 0.15) : vec3(0.7, 0.8, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(high * (0.35 + aSeed * 0.8) / -seen.z, 1.5, 22.0);
      }`,
    fragmentShader: `uniform float power; varying float vShine; varying vec3 vTint;
      void main() { float soft = smoothstep(1.0, 0.0, length((gl_PointCoord - 0.5) * vec2(2.6, 2.0))); gl_FragColor = vec4(vTint * soft * vShine * power * 2.8, 1.0); }`,
  }));
  points.frustumCulled = false;
  return {points, uniforms};
}

// Embers and splinters that stream out of the mouth while she screams
export function buildBreath(random, count = 1500) {
  const position = [], seed = [];
  for (let i = 0; i < count; i += 1) { position.push(random(), Math.sqrt(random()), random()); seed.push(random()); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
  const uniforms = {now: {value: 0}, power: {value: 0}, high: {value: 1}, from: {value: new THREE.Vector3()}, way: {value: new THREE.Vector3(0, 0, 1)}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float now, high; uniform vec3 from, way; varying float vShine; varying vec3 vTint;
      void main() {
        float share = fract(position.x + now * (0.55 + aSeed * 0.5));
        float turn = position.z * 6.283 + share * 2.0;
        vec3 side = normalize(cross(way, vec3(0.0, 1.0, 0.0))), up = cross(side, way);
        float wide = 2.0 + share * 46.0 * position.y;
        vec3 place = from + way * share * 130.0 + (side * cos(turn) + up * sin(turn) * 0.75) * wide;
        place.y -= share * share * 16.0;
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vShine = smoothstep(0.0, 0.08, share) * pow(1.0 - share, 1.4) * smoothstep(3.0, 20.0, -seen.z);
        vTint = aSeed < 0.55 ? vec3(1.0, 0.12, 0.5) : aSeed < 0.88 ? vec3(1.0, 0.68, 0.08) : vec3(0.85, 0.9, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(high * (0.15 + aSeed * aSeed * 0.6) / -seen.z, 1.0, 16.0);
      }`,
    fragmentShader: `uniform float power; varying float vShine; varying vec3 vTint;
      void main() { float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(vTint * soft * vShine * power * 2.4, 1.0); }`,
  }));
  points.frustumCulled = false;
  return {points, uniforms};
}

// The blade of her voice: a long tall leaf of light
export function buildBlade() {
  const uniforms = {now: {value: 0}, power: {value: 0}};
  const fragment = `uniform float now, power; varying vec2 vUv; varying vec3 vAt; ${NOISE}
    void main() {
      float along = vUv.x, across = abs(vUv.y - 0.5) * 2.0;
      float run = noise3(vec3(along * 40.0 - now * 22.0, vUv.y * 7.0, now * 2.0));
      float core = exp(-across * across * 60.0);
      float leaf = pow(max(0.0, 1.0 - across), 2.0) * (0.35 + run);
      vec3 colour = vec3(1.0, 0.96, 0.9) * core * 1.9 + mix(vec3(1.0, 0.05, 0.45), vec3(1.0, 0.7, 0.05), smoothstep(0.35, 0.7, run)) * leaf * 1.3;
      gl_FragColor = vec4(colour * power * smoothstep(1.0, 0.75, along) * smoothstep(0.0, 0.015, along), 1.0);
    }`;
  const material = additive(uniforms, fragment);
  const group = new THREE.Group();
  const flat = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
  for (const [turn, high] of [[0, 13], [Math.PI / 2, 4.5]]) {
    const leaf = new THREE.Mesh(flat, material);
    leaf.rotation.x = turn;
    leaf.scale.set(520, high, 1);
    leaf.frustumCulled = false;
    leaf.renderOrder = 7;
    group.add(leaf);
  }
  group.visible = false;
  return {group, uniforms};
}

// One guest at a time in the quiet parts: a microphone alone in the storm, crows, a torn poster on the wind, a small one who looks up
export function buildGuests(random, live) {
  const group = new THREE.Group();

  const mic = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({color: 0xc9cad6, metalness: 1, roughness: 0.24});
  const black = new THREE.MeshStandardMaterial({color: 0x14121a, metalness: 0.6, roughness: 0.4});
  const rod = (from, to, radius, material) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), way = b.clone().sub(a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, way.length(), 12), material);
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, way.normalize());
    mic.add(mesh);
    return mesh;
  };
  for (let k = 0; k < 3; k += 1) rod([0, 0.7, 0], [Math.sin(k * 2.1) * 1.3, 0, Math.cos(k * 2.1) * 1.3], 0.07, black);
  rod([0, 0.6, 0], [0, 4.6, 0], 0.09, steel);
  rod([0, 4.4, 0], [0, 5.9, 0], 0.06, steel);
  // an old singer's microphone: a tall grille with ribs in a fork of steel, light inside
  const head = new THREE.Group();
  head.position.set(0, 6.9, 0);
  const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.75, 8, 20), new THREE.MeshBasicMaterial({color: new THREE.Color(1.4, 0.2, 0.7)}));
  head.add(core);
  const ribs = new THREE.CapsuleGeometry(0.52, 0.8, 10, 32);
  head.add(new THREE.Mesh(ribs, new THREE.MeshStandardMaterial({color: 0x9a9ca8, metalness: 1, roughness: 0.28, wireframe: true})));
  for (let k = 0; k < 8; k += 1) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 8, 40, Math.PI), steel);
    rib.rotation.set(0, (k / 8) * Math.PI * 2, Math.PI / 2);
    rib.scale.set(1.62, 1, 1);
    head.add(rib);
  }
  for (const y of [-0.42, 0, 0.42]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.57, y ? 0.045 : 0.085, 10, 40).rotateX(Math.PI / 2), steel);
    band.position.y = y;
    head.add(band);
  }
  const fork = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.09, 10, 40, Math.PI), black);
  fork.rotation.z = Math.PI;
  head.add(fork);
  for (const side of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 16).rotateZ(Math.PI / 2), steel);
    knob.position.x = side * 0.8;
    head.add(knob);
  }
  mic.add(head);
  const lamp = new THREE.PointLight(0xff4aa0, 0, 60, 1.4);
  lamp.position.set(0, 6.4, 0);
  mic.add(lamp);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 4.9, 0.1], [0.5, 2.5, 0.5], [0.3, 0.2, 1.4], [2.6, 0.12, 2.2], [4, 0.12, -0.5], [9, 0.12, -2]].map((p) => new THREE.Vector3(...p))), 60, 0.055, 6), black);
  mic.add(cord);
  group.add(mic);

  // crows: a body and two wings that hinge
  const crows = new THREE.Group();
  const feather = new THREE.MeshStandardMaterial({color: 0x030306, roughness: 0.85, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.25});
  const wingShape = new THREE.Shape([[0, 0.35], [0.9, 0.55], [1.9, 0.35], [2.5, 0.0], [1.9, -0.05], [2.2, -0.35], [1.55, -0.25], [1.6, -0.6], [1.0, -0.42], [0.85, -0.75], [0, -0.45]].map(([x, z]) => new THREE.Vector2(x, z)));
  const wing = new THREE.ShapeGeometry(wingShape).rotateX(Math.PI / 2);
  const bodyShape = mergeGeometries([new THREE.SphereGeometry(0.34, 12, 8).scale(0.8, 0.75, 2.1), new THREE.SphereGeometry(0.24, 10, 8).translate(0, 0.14, 0.72),
                                     new THREE.ConeGeometry(0.09, 0.45, 6).rotateX(Math.PI / 2).translate(0, 0.12, 1.12), new THREE.ConeGeometry(0.34, 0.9, 4).scale(1, 0.15, 1).rotateX(-Math.PI / 2).translate(0, 0, -1.0)]);
  const flock = Array.from({length: 17}, () => {
    const bird = new THREE.Group();
    bird.add(new THREE.Mesh(bodyShape, feather));
    const wings = [-1, 1].map((side) => {
      const hinge = new THREE.Group();
      const mesh = new THREE.Mesh(wing, feather);
      mesh.scale.x = side;
      hinge.add(mesh);
      hinge.position.x = side * 0.2;
      bird.add(hinge);
      return {hinge, side};
    });
    crows.add(bird);
    return {bird, wings, off: [random() - 0.5, random() - 0.5, random() - 0.5], phase: random() * 6};
  });
  group.add(crows);

  // a poster that tumbles past on the wind
  const paper = Object.assign(document.createElement("canvas"), {width: 512, height: 700});
  {
    const pen = paper.getContext("2d");
    pen.fillStyle = "#f2c200";
    pen.fillRect(0, 0, 512, 700);
    pen.fillStyle = "#e0145c";
    for (let y = 0; y < 700; y += 16) for (let x = 0; x < 512; x += 16) { pen.beginPath(); pen.arc(x + (y % 32) / 2, y, clamp((y - 250) / 60, 0, 7), 0, 7); pen.fill(); }
    pen.fillStyle = "#141016";
    pen.textAlign = "center";
    pen.font = "900 150px 'Arial Black', Impact, sans-serif";
    pen.fillText("LET", 256, 190, 440);
    pen.fillText("IT", 256, 340, 440);
    pen.fillText("OUT", 256, 490, 440);
    pen.fillRect(40, 560, 432, 70);
    pen.fillStyle = "#f2c200";
    pen.font = "900 44px 'Arial Black', Impact, sans-serif";
    pen.fillText("OPEN YOUR MOUTH", 256, 610, 400);
    pen.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 70; i += 1) { const side = i % 4, at = random(); pen.beginPath(); pen.arc(side < 2 ? at * 512 : side === 2 ? 0 : 512, side < 2 ? (side ? 700 : 0) : at * 700, 6 + random() * 26, 0, 7); pen.fill(); }
  }
  const paperTexture = new THREE.CanvasTexture(paper);
  paperTexture.colorSpace = THREE.SRGBColorSpace;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(5, 6.8, 20, 28), new THREE.MeshStandardMaterial({map: paperTexture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: paperTexture, emissiveIntensity: 0.3}));
  const flatSheet = sheet.geometry.attributes.position.array.slice();
  sheet.frustumCulled = false;
  group.add(sheet);

  // a small one who looks up at her, on a rock
  const small = new THREE.Group();
  const coat = buildPunkMaterial(live);
  const watcher = new THREE.Mesh(buildPunk(random, 2), coat);
  watcher.scale.setScalar(2.3);
  watcher.position.y = 1.6;
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0).scale(1.4, 0.65, 1.1), new THREE.MeshStandardMaterial({color: 0x20202b, roughness: 0.75, flatShading: true}));
  small.add(watcher, rock);
  group.add(small);

  const parts = {mic, crows, poster: sheet, watcher: small};
  const HOME = {mic: new THREE.Vector3(11, 0, 93), watcher: new THREE.Vector3(-9, 0, 92)};
  mic.position.copy(HOME.mic);
  mic.scale.setScalar(1.7);
  small.position.copy(HOME.watcher);
  small.rotation.y = Math.PI + 0.12;
  return {group, home: HOME, show(t, {guest, since, beat, level}) {
    for (const [name, part] of Object.entries(parts)) part.visible = name === guest;
    if (guest === "mic") {
      head.scale.setScalar(1 + beat * 0.1);
      core.material.color.set(0xff2a8a).multiplyScalar(0.6 + beat * 2.4 + level * 0.6);
      lamp.intensity = 90 + beat * 200;
    }
    if (guest === "crows") {
      flock.forEach(({bird, wings, off, phase}, i) => {
        const turn = t * 0.42 + off[0] * 1.6 + 0.2;
        const far = 34 + off[1] * 20;
        bird.position.set(Math.sin(turn) * far, 70 + off[2] * 22 + Math.sin(t * 2 + phase) * 2, Math.cos(turn) * far + 14);
        bird.rotation.set(0, turn + Math.PI / 2, -0.25);
        bird.scale.setScalar(1.25 + off[1] * 0.4);
        const flap = Math.sin(t * 9 + phase + i) * 0.75 + beat * 0.3;
        for (const {hinge, side} of wings) hinge.rotation.z = side * flap;
      });
    }
    if (guest === "poster") {
      const share = since / 7;
      sheet.position.set(34 - share * 62, 30 + Math.sin(since * 1.3) * 7 - since * 0.6, 66 + Math.sin(since * 0.8) * 6);
      sheet.rotation.set(Math.sin(since * 1.7) * 0.45, Math.sin(since * 1.1) * 0.8, Math.sin(since * 1.4) * 0.6 + beat * 0.2);
      const p = sheet.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const x = flatSheet[i * 3], y = flatSheet[i * 3 + 1];
        p.setXYZ(i, x, y, Math.sin(x * 1.3 + t * 8) * 0.35 + Math.sin(y * 0.9 + t * 6) * 0.3 + x * y * 0.03);
      }
      p.needsUpdate = true;
      sheet.geometry.computeVertexNormals();
    }
  }};
}
