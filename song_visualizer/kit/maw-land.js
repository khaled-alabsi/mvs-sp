// The wide land of "Devour": mountains with rock faces, ridges and snow, water and a wet road that mirror what stands on them, the cars of the
// motorway, its signs, and the haze that lies between his feet and his head.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {box, buildPile} from "./maw-parts.js";

const q = Math.PI / 2;
const lit = (hex, power) => new THREE.MeshBasicMaterial({color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide});
const wrap = (value, long) => ((((value + long / 2) % long) + long) % long) - long / 2;

const NOISE = `
float wh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
float wf(vec2 p) { return wn(p) * 0.53 + wn(p * 2.07) * 0.27 + wn(p * 4.3) * 0.13 + wn(p * 8.9) * 0.07; }`;

// ---- mountains: a ring of heights, sharp ridges from folded noise, snow where it is high and not too steep ----
export function buildRange(random, {inner = 105, outer = 250, high = 62, turns = 520, steps = 70} = {}) {
  const table = Array.from({length: 512}, () => random());
  const hash = (i, j) => table[((i * 73 + j * 179) % 512 + 512) % 512];
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
  const ridged = (x, y) => {
    let sum = 0, part = 0.55, weight = 1;
    for (let o = 0; o < 5; o += 1) {
      let value = 1 - Math.abs(noise(x, y) * 2 - 1);
      value = value * value * weight;
      weight = Math.min(1, value * 1.8);
      sum += value * part;
      x = x * 2.13 + 11.7; y = y * 2.13 + 5.3; part *= 0.5;
    }
    return sum;
  };
  const heightAt = (x, z) => {
    const r = Math.hypot(x, z);
    const share = (r - inner) / (outer - inner);
    if (share <= 0 || share >= 1) return -1;
    const envelope = Math.sin(Math.PI * Math.min(1, share * 1.15)) ** 1.1 * (share > 0.87 ? (1 - share) / 0.13 : 1);
    const big = 0.35 + 1.3 * noise(x * 0.018 + 40, z * 0.018 + 40) ** 1.5;
    return envelope * big * high * (ridged(x * 0.03, z * 0.03) * 1.15) - 1;
  };
  const position = [], index = [];
  for (let j = 0; j <= steps; j += 1) {
    const r = inner + (outer - inner) * (j / steps);
    for (let i = 0; i <= turns; i += 1) {
      const turn = (i / turns) * Math.PI * 2;
      const x = Math.sin(turn) * r, z = Math.cos(turn) * r;
      position.push(x, heightAt(x, z), z);
    }
  }
  for (let j = 0; j < steps; j += 1) for (let i = 0; i < turns; i += 1) {
    const a = j * (turns + 1) + i, b = a + turns + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, buildRockMaterial(high));
  mesh.frustumCulled = false;
  return mesh;
}

// rock with strata and crags, snow where it is high and not too steep. `grown`: how much larger the pattern takes the shape to be than it is
export function buildRockMaterial(high, {grown = 1, lift = 0} = {}) {
  const material = new THREE.MeshStandardMaterial({roughness: 0.92, side: THREE.DoubleSide});
  material.customProgramCacheKey = () => `maw-rock-${high}-${grown}-${lift}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLand; varying float vUp;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvLand = position * ${grown.toFixed(2)}; vUp = normal.y;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vLand; varying float vUp; ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 p = vLand.xz;
        float strata = wn(vec2(vLand.y * 0.55 + wf(p * 0.05) * 4.0, 3.0));
        float crag = wf(vec2(p.x + vLand.y, p.y - vLand.y) * 0.35);
        vec3 rock = mix(vec3(0.028, 0.026, 0.038), vec3(0.135, 0.11, 0.12), strata * 0.7 + crag * 0.4) * (0.55 + wn(p * 0.9 + vLand.y) * 0.8);
        float snow = smoothstep(${(high * 0.36).toFixed(1)}, ${(high * 0.6).toFixed(1)}, vLand.y + wf(p * 0.11) * 16.0 - 8.0) * smoothstep(0.34, 0.62, vUp + wf(p * 0.4) * 0.35 - 0.12);
        float streak = smoothstep(0.62, 0.74, wn(vec2(atan(p.x, p.y) * ${grown > 1 ? "22.0" : "190.0"},vLand.y * 0.09))) * smoothstep(${(high * 0.28).toFixed(1)}, ${(high * 0.55).toFixed(1)}, vLand.y);
        diffuseColor.rgb = mix(rock, vec3(0.62, 0.67, 0.82), max(snow, streak * ${grown > 1 ? "0.0" : "0.85"}));`)      // no snow gullies on a peak seen this close`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float rough = wf(vec2(vLand.x + vLand.y * 0.7, vLand.z - vLand.y * 0.7) * 0.6) * 1.8;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 one = cross(sy, normal), two = cross(normal, sx); float det = dot(sx, one);
          rough /= ${grown.toFixed(2)};
          vec3 bent = abs(det) * normal - sign(det) * (dFdx(rough) * one + dFdy(rough) * two);
          if (dot(bent, bent) > 1e-12) normal = normalize(bent); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${lift.toFixed(2)};`);
  };
  return material;
}

// one mountain a unit wide and a good unit and a half high, with arms of rock running down from its summits
export function buildPeak(random, material) {
  const RINGS = 40, TURNS = 72;
  const shift = [random() * 9, random() * 9];
  const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
  const position = [], index = [];
  for (let j = 0; j <= RINGS; j += 1) {
    const r = j / RINGS;
    for (let i = 0; i <= TURNS; i += 1) {
      const turn = (i / TURNS) * Math.PI * 2;
      const spread = r * (1 + 0.22 * (noise((i % TURNS) * 0.17 + shift[0], 3) - 0.5));
      const x = Math.sin(turn) * spread, z = Math.cos(turn) * spread;
      let sum = 0, part = 0.55, px = x * 2.6 + shift[0], pz = z * 2.6 + shift[1];
      for (let o = 0; o < 5; o += 1) {
        sum += (1 - Math.abs(noise(px, pz) * 2 - 1)) ** 2 * part;
        px = px * 2.13 + 11.7; pz = pz * 2.13 + 5.3; part *= 0.55;
      }
      position.push(x, Math.max(0, 1 - r) ** 1.15 * (0.75 + sum * 1.15) + (sum - 0.6) * 0.22 * Math.sin(Math.PI * r), z);
    }
  }
  for (let j = 0; j < RINGS; j += 1) for (let i = 0; i < TURNS; i += 1) {
    const a = j * (TURNS + 1) + i, b = a + TURNS + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

// ---- water and wet road: the ground as a mirror ----
const MIRROR = {
  name: "MawMirror",
  uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, kind: {value: 0}, time: {value: 0}, scroll: {value: 0},
             scale: {value: 1}, sky: {value: new THREE.Color()}, fog: {value: new THREE.Color()}, lamp: {value: new THREE.Color()}, beat: {value: 0},
             rings: {value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]}},
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vSpot;
    void main() { vUv = textureMatrix * vec4(position, 1.0); vSpot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float kind, time, scroll, scale, beat; uniform vec3 sky, fog, lamp; uniform vec4 rings[4];
    varying vec4 vUv; varying vec3 vSpot; ${NOISE}
    void main() {
      vec2 p = vSpot.xz / scale + vec2(0.0, scroll);
      vec3 look = normalize(cameraPosition - vSpot);
      float away = length(cameraPosition - vSpot);
      vec2 ripple; float wet, mirrorShare; vec3 base, paint = vec3(0.0);
      if (kind < 0.5) {                                                         // the sea of the harbour: swell and small waves
        vec2 a = p * 0.16 + vec2(time * 0.22, -time * 0.16), b = p * 0.62 - vec2(time * 0.5, time * 0.34);
        ripple = vec2(wn(a) - wn(a + 3.1), wn(a + 7.7) - wn(a + 1.9)) * 0.7 + vec2(wn(b) - wn(b + 3.1), wn(b + 7.7) - wn(b + 1.9)) * 0.45;
        wet = 1.0;
        base = vec3(0.004, 0.012, 0.022) + sky * 0.05;
        mirrorShare = 0.34 + 0.62 * pow(1.0 - clamp(look.y, 0.0, 1.0), 3.0);
      } else {                                                                  // asphalt after rain
        float x = abs(vSpot.x / scale);
        float grit = wn(p * 5.0);
        float pool = smoothstep(0.42, 0.62, wf(p * vec2(0.09, 0.025)));
        ripple = vec2(wn(p * 3.0) - 0.5, wn(p * 3.0 + 9.0) - 0.5) * (1.0 - pool) * 0.35 + vec2(wn(p * 0.7 + time) - 0.5, wn(p * 0.7 - time) - 0.5) * pool * 0.08;
        base = vec3(0.012, 0.012, 0.016) * (0.6 + grit * 1.1);
        float lane = smoothstep(0.3, 0.2, abs(x - 8.0)) * step(0.5, fract(p.y / 11.0)) + smoothstep(0.3, 0.2, abs(x - 19.0)) * step(0.5, fract(p.y / 11.0)) + smoothstep(0.35, 0.25, abs(x - 2.0)) + smoothstep(0.35, 0.25, abs(x - 30.0));
        paint = vec3(0.42, 0.4, 0.33) * lane * (0.6 + wn(p * 2.0) * 0.6);
        float beside = smoothstep(32.0, 33.0, x);
        base = mix(base, vec3(0.012, 0.016, 0.01) * (0.4 + wf(p * 0.8)), beside);
        wet = (0.18 + pool * 0.72) * (1.0 - beside);
        mirrorShare = 0.25 + 0.6 * pow(1.0 - clamp(look.y, 0.0, 1.0), 2.0);
      }
      vec4 at = vUv;
      at.xy += ripple * at.w * (kind < 0.5 ? 0.055 : 0.02);
      vec3 seen = texture2DProj(tDiffuse, at).rgb;
      // lamps drawn long in the wet
      if (kind > 0.5) for (int i = 1; i <= 3; i++) { vec4 more = at; more.y += at.w * 0.008 * float(i); seen = max(seen, texture2DProj(tDiffuse, more).rgb * (1.0 - 0.22 * float(i))); }
      vec3 colour = base + paint * 0.5 + seen * mirrorShare * wet * (1.0 - paint.r);
      for (int i = 0; i < 4; i++) {
        if (rings[i].w <= 0.0) continue;
        float ring = smoothstep(2.0, 0.0, abs(distance(vSpot.xz, rings[i].xy) - rings[i].z)) * rings[i].w;
        colour += mix(lamp, vec3(0.55, 0.62, 0.75), 0.7) * ring * wn(vSpot.xz * 1.4) * 0.5;
      }
      colour = mix(colour, fog, smoothstep(140.0, 650.0, away));
      gl_FragColor = vec4(colour, 1.0);
    }`,
};

export function buildMirror(size) {
  const shrink = 0.5;
  const mirror = new Reflector(new THREE.CircleGeometry(900, 96), {textureWidth: Math.round(size.x * shrink), textureHeight: Math.round(size.y * shrink), shader: MIRROR, multisample: 0, clipBias: 0.002});
  mirror.rotation.x = -q;
  mirror.frustumCulled = false;
  return mirror;
}

// ---- the haze between his feet and his head ----
export function buildHaze() {
  const uniforms = {colour: {value: new THREE.Color()}, time: {value: 0}, scroll: {value: 0}, opacity: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vSpot; void main() { vSpot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); }",
    fragmentShader: `uniform vec3 colour; uniform float time, scroll, opacity; varying vec3 vSpot; ${NOISE}
      void main() {
        vec2 p = vSpot.xz * 0.055 + vec2(time * 0.04, scroll * 0.055);
        float much = smoothstep(0.42, 0.8, wf(p + wf(p * 2.0) * 0.6));
        float soft = smoothstep(2.0, 14.0, length(cameraPosition - vSpot) * 0.3) * smoothstep(300.0, 120.0, length(vSpot.xz)) * smoothstep(0.02, 0.12, abs(normalize(cameraPosition - vSpot).y));
        gl_FragColor = vec4(colour, much * soft * opacity);
      }`});
  const group = new THREE.Group();
  for (let k = 0; k < 3; k += 1) {
    const sheet = new THREE.Mesh(new THREE.CircleGeometry(320, 64).rotateX(-q), material);
    sheet.position.y = k * 0.9;
    sheet.renderOrder = 3;
    group.add(sheet);
  }
  group.uniforms = uniforms;
  return group;
}

// ---- the dust his feet throw up: a ring of soft clouds that runs out from each foot as it lands ----
export function buildDust(random) {
  const EACH = 22;
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {colour: {value: new THREE.Color()}},
    vertexShader: `attribute float aFade; varying vec2 vUv; varying float vFade;
      void main() { vUv = uv; vFade = aFade; vec4 mid = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float size = length(instanceMatrix[0].xyz); vFade *= smoothstep(6.0, 22.0, -mid.z); gl_Position = projectionMatrix * (mid + vec4(position.xy * size, 0.0, 0.0)); }`,
    fragmentShader: `uniform vec3 colour; varying vec2 vUv; varying float vFade; ${NOISE}
      void main() { vec2 p = vUv * 2.0 - 1.0; float soft = smoothstep(1.0, 0.1, length(p) + (wn(p * 3.0 + vFade * 7.0) - 0.5) * 0.8);
        gl_FragColor = vec4(colour * (0.7 + wn(p * 2.5) * 0.6), soft * vFade * 0.6); }`});
  const geometry = new THREE.PlaneGeometry(2, 2);
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(EACH * 4), 1);
  geometry.setAttribute("aFade", fade);
  const mesh = new THREE.InstancedMesh(geometry, material, EACH * 4);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  const seeds = Array.from({length: EACH * 4}, () => [random(), random(), random()]);
  const place = new THREE.Object3D();
  // ages: seconds since each foot came down
  mesh.show = (feet, ages, size) => {
    for (let n = 0; n < 4; n += 1) for (let i = 0; i < EACH; i += 1) {
      const k = n * EACH + i;
      const [a, b, c] = seeds[k];
      const age = ages[n];
      const turn = ((i + a) / EACH) * Math.PI * 2;
      const out = (1.6 + (1 - Math.exp(-age * 3)) * (3 + b * 4)) * (0.5 + size * 0.5);
      const grow = size * (0.7 + c) * (0.4 + age * 1.3);
      place.position.set(feet[n].x + Math.cos(turn) * out, 0.3 + grow * 0.35 + age * b * 2, feet[n].z + Math.sin(turn) * out);
      place.scale.setScalar(Math.max(0.001, grow));
      place.updateMatrix();
      mesh.setMatrixAt(k, place.matrix);
      fade.array[k] = age < 1.4 ? Math.min(1, age * 12) * (1 - age / 1.4) : 0;
    }
    mesh.instanceMatrix.needsUpdate = true;
    fade.needsUpdate = true;
  };
  return mesh;
}

// ---- the motorway's many cars: those beside him going his way, far ones coming the other way ----
export function buildTraffic(material, random) {
  const group = new THREE.Group();
  const shape = (tone, long) => {
    const pile = buildPile();
    pile.add(box(3.4, 1.0, 7.2 * long, 0.45), tone, {at: [0, 1.15, 0]});
    pile.add(box(3.0, 1.0, 3.8 * long, 0.4), "dark", {at: [0, 2.05, -0.5]});
    pile.add(box(2.85, 0.16, 3.2 * long, 0.08), tone, {at: [0, 2.6, -0.55]});
    for (const x of [-1.65, 1.65]) for (const z of [-2.3 * long, 2.3 * long]) {
      pile.add(new THREE.CylinderGeometry(0.72, 0.72, 0.55, 14), "rubber", {at: [x, 0.72, z], turn: [0, 0, q]});
      pile.add(new THREE.CylinderGeometry(0.36, 0.36, 0.6, 8), "bright", {at: [x, 0.72, z], turn: [0, 0, q]});
    }
    return pile.finish(material).geometry;
  };
  const truck = () => {
    const pile = buildPile();
    pile.add(box(3.8, 3.6, 10, 0.2), "cream", {at: [0, 3.2, -2]});
    pile.add(box(3.6, 3.0, 3.2, 0.7), "blue", {at: [0, 2.6, 5]});
    pile.add(box(3.2, 1.1, 0.2), "dark", {at: [0, 3.3, 6.6]});
    for (const x of [-1.8, 1.8]) for (const z of [-5.5, -3.6, 1.5, 5.2]) pile.add(new THREE.CylinderGeometry(0.9, 0.9, 0.7, 14), "rubber", {at: [x, 0.9, z], turn: [0, 0, q]});
    return pile.finish(material).geometry;
  };
  const kinds = [shape("red", 1), shape("yellow", 1), shape("blue", 0.9), shape("cream", 1.1), shape("iron", 1), truck()];
  const EACH = 16;
  const list = [];
  const meshes = kinds.map((geometry, k) => {
    const mesh = new THREE.InstancedMesh(geometry, material, EACH);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    for (let i = 0; i < EACH; i += 1) {
      const lane = [-25, -13.5, 13.5, 25, -44, -52, 44, 52][(i + k * 3) % 8];
      list.push({mesh, i, lane, start: ((i * 6 + k) / (EACH * 6)) * 720 + random() * 6, speed: Math.abs(lane) > 35 ? 55 + random() * 30 : 12 + random() * 18, back: k === 5 ? -7.2 : -3.8, front: k === 5 ? 6.8 : 3.8});
    }
    return mesh;
  });
  const tails = new THREE.InstancedMesh(box(0.7, 0.3, 0.14), lit(0xff1808, 3.2), list.length * 2);
  const heads = new THREE.InstancedMesh(box(0.65, 0.34, 0.14), lit(0xfff0c8, 3.4), list.length * 2);
  const beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-q), new THREE.MeshBasicMaterial({color: 0x5a4a28, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}), list.length);
  tails.frustumCulled = heads.frustumCulled = beams.frustumCulled = false;
  group.add(tails, heads, beams);
  const dummy = new THREE.Object3D();
  let shownAge = 0;
  const gone = new THREE.Vector3(0, -50, 0);
  // hidden: says of a place whether it stands between the lens and him
  group.show = (age, hidden = () => false) => {
    shownAge = age;
    list.forEach((car, n) => {
      const coming = Math.abs(car.lane) > 35;
      const z = wrap(car.start - age * car.speed, 720);
      const x = car.lane + (coming ? 0 : Math.sin(age * 2.1 + car.start) * 0.9);
      dummy.rotation.set(0, coming ? Math.PI : Math.cos(age * 2.1 + car.start) * 0.08, 0);
      const away = hidden(x, z);
      dummy.scale.setScalar(away ? 0 : 1);
      dummy.position.set(x, 0, z);
      if (away) dummy.position.copy(gone);
      dummy.updateMatrix();
      car.mesh.setMatrixAt(car.i, dummy.matrix);
      const way = coming ? -1 : 1;
      dummy.scale.setScalar(1);
      // a car taken away takes its lamps with it
      const lampZ = away ? 1e5 : z;
      for (let k = 0; k < 2; k += 1) {
        const side = k ? 1.2 : -1.2;
        dummy.position.set(x + side, 1.4, lampZ + car.back * way);
        dummy.updateMatrix();
        tails.setMatrixAt(n * 2 + k, dummy.matrix);
        dummy.position.set(x + side, 1.2, lampZ + car.front * way);
        dummy.updateMatrix();
        heads.setMatrixAt(n * 2 + k, dummy.matrix);
      }
      dummy.position.set(x, 0.08, lampZ + (car.front + 5) * way);
      dummy.scale.set(2.6, 1, 8);
      dummy.updateMatrix();
      beams.setMatrixAt(n, dummy.matrix);
    });
    for (const mesh of [...meshes, tails, heads, beams]) mesh.instanceMatrix.needsUpdate = true;
  };
  group.clear = (hidden) => group.show(shownAge, hidden);
  return group;
}

// a road sign: white letters and an arrow on a board
export function buildSign(text, back = "#0d5a36") {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 192});
  const pen = canvas.getContext("2d");
  pen.fillStyle = back;
  pen.fillRect(0, 0, 512, 192);
  pen.strokeStyle = "#e8eee8";
  pen.lineWidth = 8;
  pen.strokeRect(12, 12, 488, 168);
  pen.fillStyle = "#f2f6f2";
  pen.font = "bold 66px Arial, sans-serif";
  pen.textBaseline = "middle";
  pen.fillText(text, 40, 68, 430);
  pen.font = "bold 58px Arial, sans-serif";
  pen.fillText("↑", 60, 136);
  pen.fillText("↗", 380, 136);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const board = new THREE.PlaneGeometry(22, 8.25);
  const sign = new THREE.Mesh(board, new THREE.MeshBasicMaterial({map: texture}));
  // from behind it is a plain plate, so no letters are ever read mirrored
  const plate = new THREE.Mesh(board, new THREE.MeshStandardMaterial({color: 0x4a5058, metalness: 0.6, roughness: 0.5}));
  plate.rotation.y = Math.PI;
  sign.add(plate);
  return sign;
}
