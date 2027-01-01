// What grows in Warm Hands, White Winter: flowers of clear ice that open and glow from their hearts, a row of icicles that sound, and feathers of frost that wind round her.
import * as THREE from "three";
import {AIR, NOISE} from "./icebloom-winter.js";

const TAU = Math.PI * 2;

// Upright and upside down below the ice, from one geometry
export function buildBoth(air, geometry, {vertexShader, fragmentShader, uniforms = {}, ...more}) {
  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...uniforms, flip: {value: flip}}, side: THREE.DoubleSide, vertexShader: `uniform float flip, time; ${vertexShader}`,
      fragmentShader: `${NOISE} ${AIR} uniform float flip; ${fragmentShader.replace("void main() {", "void main() { if (flip < 0.0 && vWorld.y > 0.0) discard;")}`, ...more}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -1 : 0;

    return mesh;
  });
}

const addInstances = (geometry, name, size, values) => { const attribute = new THREE.InstancedBufferAttribute(values instanceof Float32Array ? values : new Float32Array(values), size); geometry.setAttribute(name, attribute); return attribute; };

// ---------- flowers of ice ----------
// `flowerList`: [{x, y, z, size, turn, seed}]. `set(stateOf)` takes {open, warm} from 0 to 1 for each flower
export function buildFlowers(air, flowerList) {
  const spot = [], list = [], UP = 10, ACROSS = 6, PETALS = 9, STEM = 8;
  // a petal: `u` from its foot to its tip, `v` across; the third number is the petal, and -1 the stem
  for (let petal = 0; petal < PETALS; petal += 1) {
    const first = spot.length / 3;
    for (let up = 0; up <= UP; up += 1) for (let across = 0; across <= ACROSS; across += 1) spot.push(up / UP, across / ACROSS * 2 - 1, petal);
    for (let up = 0; up < UP; up += 1) for (let across = 0; across < ACROSS; across += 1) { const at = first + up * (ACROSS + 1) + across; list.push(at, at + 1, at + ACROSS + 2, at, at + ACROSS + 2, at + ACROSS + 1); }
  }
  const first = spot.length / 3;
  for (let up = 0; up <= STEM; up += 1) for (let around = 0; around <= 6; around += 1) spot.push(up / STEM, around / 6, -1);
  for (let up = 0; up < STEM; up += 1) for (let around = 0; around < 6; around += 1) { const at = first + up * 7 + around; list.push(at, at + 1, at + 8, at, at + 8, at + 7); }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  addInstances(geometry, "aPlace", 4, flowerList.flatMap(({x, y, z, size}) => [x, y, z, size]));
  addInstances(geometry, "aOwn", 2, flowerList.flatMap(({turn, seed}) => [turn, seed]));
  const state = addInstances(geometry, "aState", 2, new Float32Array(flowerList.length * 2)).setUsage(THREE.DynamicDrawUsage);
  geometry.instanceCount = flowerList.length;
  const meshList = buildBoth(air, geometry, {
    vertexShader: `attribute vec4 aPlace; attribute vec2 aOwn, aState; varying vec3 vWorld, vNormal_; varying vec4 vAt; varying float vWarm, vSeed, vFoot;
      vec3 on(float u, float v, float petal) {
        float inner = step(4.5, petal), way = petal * ${(TAU / 4.5).toFixed(5)} + inner * 0.6 + aOwn.x, open = aState.x * mix(1.0, 0.72, inner);
        // the petal bends outward along its way, more the more it is open
        float turn = mix(0.02, 0.50, open) + u * mix(-0.42, 1.05, open) * mix(1.0, 0.8, inner), out_ = 0.10 + (sin(mix(0.35, 0.55, open)) * 0.35 + sin(turn) * 0.75) * u, up = 1.0 + (cos(turn) * 0.92) * u * mix(1.0, 0.9, inner);
        float wide = 0.34 * sin(3.14159 * pow(clamp(u, 0.0, 1.0) * 0.97 + 0.02, 0.62)) * (1.0 - 0.25 * inner), cup = v * v * wide * mix(0.55, 0.30, open);
        vec2 dir = vec2(sin(way), cos(way)), side = vec2(dir.y, -dir.x); return vec3(dir.x * (out_ - cup) + side.x * v * wide, up + 0.05 * abs(v) * u, dir.y * (out_ - cup) + side.y * v * wide);
      }
      void main() {
        float high = 0.35 + 0.65 * smoothstep(0.0, 0.25, aState.x); vec3 p, n;
        if (position.z < -0.5) { float way = position.y * 6.28318, wide = mix(0.075, 0.045, position.x) + 0.07 * smoothstep(0.86, 1.0, position.x); p = vec3(sin(way) * wide + 0.06 * sin(position.x * 3.0 + aOwn.y * 9.0), position.x, cos(way) * wide); n = vec3(sin(way), 0.0, cos(way)); vAt = vec4(position.x, position.y, 0.0, 1.0); }
        else { p = on(position.x, position.y, position.z); n = normalize(cross(on(position.x, position.y + 0.05, position.z) - p, on(position.x + 0.05, position.y, position.z) - p)); vAt = vec4(position.x, position.y, position.z, 0.0); }
        p.y *= high; vFoot = p.y * aPlace.w; vWorld = aPlace.xyz + p * aPlace.w * smoothstep(0.0, 0.05, aState.x); vWorld.y *= flip; vNormal_ = n * vec3(1.0, flip, 1.0); vWarm = aState.y; vSeed = aOwn.y; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vNormal_; varying vec4 vAt; varying float vWarm, vSeed, vFoot;
      void main() {
        vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; float u = vAt.x, v = vAt.y, edge = pow(1.0 - max(dot(n, view), 0.0), 2.2);
        // veins of frost from the foot to the rim, a white rim, small bubbles
        float vein = smoothstep(0.80, 0.97, 1.0 - abs(noise2(vec2(v * 7.0 + vAt.z * 5.0, u * 2.6 + abs(v) * 2.0)) * 2.0 - 1.0)), rim = smoothstep(0.78, 0.98, abs(v)) + smoothstep(0.90, 1.0, u), bubble = smoothstep(0.86, 0.95, noise2(vec2(v * 11.0, u * 15.0) + vSeed * 40.0)); if (vAt.w > 0.5) { rim = 0.0; vein *= 0.5; }
        vec3 own = mix(vec3(0.24, 0.46, 0.62), vec3(0.90, 0.96, 1.0), clamp(0.25 + 0.55 * vein + 0.75 * rim + 0.6 * bubble, 0.0, 1.0)), back = reflect(-view, n);
        vec3 colour = lightIt(own, n, vWorld) + airAt(back, 0.0) * (0.12 + 0.80 * edge) + (skyLow + sunColour * sun) * pow(max(dot(back, normalize(vec3(0.3, 0.7, 0.5))), 0.0), 50.0);
        // the warm heart shines through the petals, most at their foot
        float heart = vAt.w > 0.5 ? smoothstep(0.55, 1.0, u) * 0.6 : exp(-u * 2.3) * 1.35 + 0.22 * vein + 0.25 * rim * (1.0 - u); colour += mix(warmColour, vec3(1.0, 0.88, 0.60), 0.35 * exp(-u * 4.0)) * heart * vWarm * (1.0 + beat * 0.35);
        // fresh snow lies round the foot of the stem
        colour = mix(colour, lightIt(vec3(0.88, 0.93, 1.0), normalize(vec3(0.35 * n.x, 1.0, 0.35 * n.z)), vWorld) + vec3(0.10, 0.20, 0.34) * skyLow * 0.8, step(0.5, vAt.w) * smoothstep(0.46, 0.08, vFoot + 0.22 * (noise2(vWorld.xz * 6.0) - 0.5)));
        gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
      }`});

  return {meshList, set(stateOf) { for (let number = 0; number < flowerList.length; number += 1) { const {open, warm} = stateOf(flowerList[number], number); state.array[number * 2] = open; state.array[number * 2 + 1] = warm; } state.needsUpdate = true; }};
}

// ---------- the arch of ice ----------
// A bridge of old ice with snow on its back, from which the icicles hang. Returns {meshList, hangAt(share, side, deep)}: a place `deep` under its skin, `share` 0 left foot to 1 right foot, `side` 0 right under it, above 0 towards the front, in radians
export function buildArch(air) {
  const WIDE = 1.35, curve = new THREE.CatmullRomCurve3([[-26, -1, -11], [-23.5, 8, -14.5], [-15, 14.6, -18.5], [0, 17.2, -20.5], [15, 14.9, -18.5], [23.5, 8.4, -14.5], [26, -1, -11]].map((one) => new THREE.Vector3(...one)));
  const meshList = buildBoth(air, new THREE.TubeGeometry(curve, 260, WIDE, 40, false), {
    vertexShader: `varying vec3 vWorld, vNormal_; varying vec2 vAt;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float lump(vec3 p) { return sin(p.x * 0.31 + p.y * 0.2) * 0.42 + sin(p.x * 0.77 + p.z * 1.3 + 2.0) * 0.17 + sin(p.x * 1.9 - p.z * 1.7) * 0.07 + sin(p.y * 3.1 + p.x * 0.7) * 0.06; }
      // under it the ice has run down and frozen in lobes, on its back the snow lies in drifts
      float drops(vec3 p) { float one = 0.5 + 0.5 * sin(p.x * 1.7 + 1.3 * sin(p.x * 0.6)), two = 0.5 + 0.5 * sin(p.x * 4.3 + p.z * 3.0 + 2.0 * sin(p.x * 0.9)); return 0.75 * one * one + 0.35 * two * two; }
      float drifts(vec3 p) { return 0.55 + 0.45 * sin(p.x * 0.55 + 1.0) + 0.20 * sin(p.x * 1.6 + p.z * 0.8); }
      void main() { float thick = lump(position) + drops(position) * max(-normal.y, 0.0) * smoothstep(3.0, 9.0, position.y) + drifts(position) * max(normal.y, 0.0) + 0.55 * exp(-max(position.y, 0.0) * 0.35); vWorld = position + normal * thick; vWorld.y *= flip; vNormal_ = normal * vec3(1.0, flip, 1.0); vAt = uv * vec2(62.0, 8.5); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `varying vec3 vWorld, vNormal_; varying vec2 vAt;
      void main() {
        vec3 view = normalize(cameraPosition - vWorld); float run = fbm2(vWorld.xy * vec2(1.1, 0.35)), fine = fbm2(vWorld.xy * vec2(4.0, 1.1) + vWorld.z); vec3 n = lean(normalize(vNormal_), vWorld, run * 0.30 + fine * 0.12), back = reflect(-view, n); float snow = smoothstep(0.30, 0.55, n.y * flip + (run - 0.5) * 0.5), edge = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        vec3 ice = lightIt(mix(vec3(0.18, 0.40, 0.56), vec3(0.80, 0.90, 0.97), 0.25 + 0.6 * smoothstep(0.5, 0.8, fine)), n, vWorld) + airAt(back, 0.0) * (0.10 + 0.7 * edge) + warmColour * glow * 0.10 * (1.0 - run);
        gl_FragColor = vec4(intoAir(mix(ice, lightIt(vec3(0.88, 0.93, 1.0), n, vWorld), snow), vWorld), 1.0);
      }`});

  // The same swelling as in the vertex shader above, so that an icicle grows out of the ice itself and not out of the air before it
  const lumpAt = (p) => Math.sin(p.x * 0.31 + p.y * 0.2) * 0.42 + Math.sin(p.x * 0.77 + p.z * 1.3 + 2.0) * 0.17 + Math.sin(p.x * 1.9 - p.z * 1.7) * 0.07 + Math.sin(p.y * 3.1 + p.x * 0.7) * 0.06;
  const dropsAt = (p) => { const one = 0.5 + 0.5 * Math.sin(p.x * 1.7 + 1.3 * Math.sin(p.x * 0.6)), two = 0.5 + 0.5 * Math.sin(p.x * 4.3 + p.z * 3.0 + 2.0 * Math.sin(p.x * 0.9)); return 0.75 * one * one + 0.35 * two * two; };
  const hangAt = (share, side, deep) => {
    const ahead = curve.getTangentAt(share), front = new THREE.Vector3().crossVectors(ahead, new THREE.Vector3(0, 1, 0)).normalize(), below = new THREE.Vector3().crossVectors(ahead, front).normalize();
    if (below.y > 0) below.negate();
    if (front.z < 0) front.negate();
    const normal = below.multiplyScalar(Math.cos(side)).addScaledVector(front, Math.sin(side)), spot = curve.getPointAt(share).addScaledVector(normal, WIDE), high = THREE.MathUtils.smoothstep(spot.y, 3, 9);
    return spot.clone().addScaledVector(normal, lumpAt(spot) + dropsAt(spot) * Math.max(-normal.y, 0) * high + 0.55 * Math.exp(-Math.max(spot.y, 0) * 0.35) - deep);
  };

  return {meshList, hangAt};
}

// ---------- icicles ----------
// One for each pitch, hanging from a ledge of ice. `icicleList`: [{x, y, z, long, wide, seed}]; `set(levelOf)`
export function buildIcicles(air, icicleList) {
  const AROUND = 12, DOWN = 26, spot = [], list = [], geometry = new THREE.InstancedBufferGeometry();
  for (let down = 0; down <= DOWN; down += 1) for (let around = 0; around <= AROUND; around += 1) spot.push(around / AROUND * TAU, down / DOWN, 0);
  for (let down = 0; down < DOWN; down += 1) for (let around = 0; around < AROUND; around += 1) { const at = down * (AROUND + 1) + around; list.push(at, at + 1, at + AROUND + 2, at, at + AROUND + 2, at + AROUND + 1); }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  addInstances(geometry, "aPlace", 4, icicleList.flatMap(({x, y, z, long}) => [x, y, z, long]));
  addInstances(geometry, "aOwn", 2, icicleList.flatMap(({wide, seed}) => [wide, seed]));
  const level = addInstances(geometry, "aLevel", 1, new Float32Array(icicleList.length)).setUsage(THREE.DynamicDrawUsage);
  geometry.instanceCount = icicleList.length;
  const meshList = buildBoth(air, geometry, {
    vertexShader: `attribute vec4 aPlace; attribute vec2 aOwn; attribute float aLevel; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vLevel, vSeed;
      void main() {
        float way = position.x, u = position.y, long_ = aPlace.w * (0.72 + 0.55 * aLevel), wide = aOwn.x * pow(max(1.0 - u, 0.0), 0.72) * (1.0 + 0.06 * sin(u * long_ * 7.0 + aOwn.y * 9.0) + 0.04 * sin(u * long_ * 17.0 + aOwn.y * 40.0)) * (1.0 + 0.9 * exp(-u * long_ * 1.6)) * smoothstep(0.0, 0.012, u) + 0.02 * step(u, 0.99) * step(0.001, u);
        vWorld = aPlace.xyz + vec3(sin(way) * wide, -u * long_, cos(way) * wide * 0.85); vWorld.y *= flip; vNormal_ = normalize(vec3(sin(way), (-0.12 + 0.18 * cos(u * long_ * 7.0 + aOwn.y * 9.0)) * flip, cos(way))); vAt = vec2(way, u * long_); vLevel = aLevel; vSeed = aOwn.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vLevel, vSeed;
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vWorld), back = reflect(-view, n); float face = max(dot(n, view), 0.0), bubble = smoothstep(0.78, 0.94, noise2(vec2(vAt.x * 2.0, vAt.y * 5.0) + vSeed * 30.0));
        // clear ice: the air behind it shines through its middle, milky threads run down in it, and only its edges are bright
        float thread = smoothstep(0.55, 0.95, noise2(vec2(vAt.x * 5.0, vAt.y * 0.8) + vSeed * 50.0)), rim = pow(1.0 - face, 2.5);
        vec3 colour = lightIt(mix(vec3(0.10, 0.26, 0.42), vec3(0.72, 0.86, 0.96), clamp(0.08 + 0.35 * bubble + 0.30 * thread + 0.35 * rim + 0.45 * exp(-vAt.y * 2.2), 0.0, 1.0)), n, vWorld) * 0.75 + airAt(refract(-view, n, 0.76), 0.0) * 0.45 * face + airAt(back, 0.0) * (0.15 + 0.95 * rim) + (skyLow + sunColour * sun) * pow(max(dot(back, normalize(vec3(0.3, 0.6, 0.6))), 0.0), 40.0);
        // it glows from inside while its pitch sounds
        colour += mix(warmColour, vec3(1.0, 0.72, 0.34), vLevel) * vLevel * vLevel * (0.04 + 1.3 * face * face * face) * (0.7 + 0.6 * bubble) * (0.35 + 0.65 * smoothstep(0.3, 2.2, vAt.y)) * glow;
        gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
      }`});

  return {meshList, set(levelOf) { for (let number = 0; number < icicleList.length; number += 1) level.array[number] = levelOf(number); level.needsUpdate = true; }};
}

// ---------- feathers of frost that wind round her ----------
// Two thin vines of ice rise in a spiral, and from each single feathers unroll like ferns, no two alike. `grow` 0 to 1 lets them rise from the ice to over
// her head, `gone` 0 to 1 lets them fall to dust
export function buildQuills(air, {wide = 4.0, high = 12.0, turns = 1.7} = {}) {
  const FEATHERS = 17, BARBS = 30, QUILL_PARTS = 10, VINE_PARTS = 110, spot = [], list = [], own = [], more = [], grow = {value: 0}, gone = {value: 0}, STEPS = 6;
  const seedOf = (number) => { const value = Math.sin(number * 78.233 + 3.1) * 43758.5453; return value - Math.floor(value); };
  for (let step = 0; step <= STEPS; step += 1) spot.push(-1, step / STEPS, 0, 1, step / STEPS, 0);
  for (let step = 0; step < STEPS; step += 1) { const at = step * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); }
  // `aOwn`: the place on the vine, the place on the feather, and the part (-1 and 1 a barb of either side, 0 the feather's quill, 2 the vine). `aMore`: the vine and the feather's seed
  for (const vine of [0, 1]) {
    for (let part = 0; part < VINE_PARTS; part += 1) { own.push(part / VINE_PARTS, 0, 2); more.push(vine, 0.5); }
    for (let feather = 0; feather < FEATHERS; feather += 1) {
      const seed = seedOf(vine * 50 + feather), at = (feather + 0.35 + 0.6 * seedOf(vine * 70 + feather + 9)) / (FEATHERS + 0.6);
      for (let part = 0; part < QUILL_PARTS; part += 1) { own.push(at, part / QUILL_PARTS, 0); more.push(vine, seed); }
      for (let barb = 0; barb < BARBS; barb += 1) for (const side of [-1, 1]) { own.push(at, (barb + 0.6 + 0.25 * side) / BARBS, side); more.push(vine, seed); }
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  addInstances(geometry, "aOwn", 3, own);
  addInstances(geometry, "aMore", 2, more);
  geometry.instanceCount = own.length / 3;
  const meshList = buildBoth(air, geometry, {uniforms: {grow, gone}, transparent: true, depthWrite: false,
    vertexShader: `uniform float grow, gone; attribute vec3 aOwn; attribute vec2 aMore; varying vec3 vWorld; varying float vAcross, vUp, vFresh, vWay;
      vec3 on(float s) { float way = s * ${(turns * TAU).toFixed(4)} + aMore.x * 3.14159 + 0.5 * sin(s * 7.0 + aMore.x * 2.0) + time * 0.12, far = ${wide.toFixed(2)} * (1.0 - 0.34 * s + 0.13 * sin(s * 11.0 + aMore.x * 2.6)); return vec3(sin(way) * far, 0.05 + s * ${high.toFixed(2)}, cos(way) * far); }
      void main() {
        float s = aOwn.x, w = position.y, seed = aMore.y, seed2 = fract(seed * 7.31), ripe = smoothstep(0.0, 0.22, grow * 1.25 - s), wide_; vec3 at = on(s), tangent = normalize(on(s + 0.01) - at), out_ = normalize(vec3(at.x, 0.0, at.z)), up = vec3(0.0, 1.0, 0.0), dir, p;
        if (aOwn.z > 1.5) { p = on(s + w * ${(1.04 / VINE_PARTS).toFixed(6)}); dir = tangent; wide_ = 0.050 * (1.0 - 0.75 * s) * ripe; vUp = 0.0; }
        else {
          // the feather is rolled up at first and opens as it ripens: its way turns by the same angle at each step
          float long_ = (1.5 + 1.7 * seed) * (1.0 - 0.42 * s) * (0.25 + 0.75 * ripe) * step(0.001, ripe), curl = mix(12.0, 1.2 + 2.2 * seed2, ripe) + 0.12 * sin(time * 0.8 + seed * 30.0), from = -0.55 + 0.95 * seed2, u = aOwn.y + (abs(aOwn.z) < 0.5 ? w * 0.102 : 0.0), turn = from + curl * u;
          vec3 spine = out_ * (sin(turn) - sin(from)) / curl + up * (cos(from) - cos(turn)) / curl + tangent * (seed - 0.5) * 0.7 * u, over = up * cos(turn) - out_ * sin(turn); dir = normalize(out_ * cos(turn) + up * sin(turn) + tangent * (seed - 0.5) * 0.7); p = at + spine * long_;
          if (abs(aOwn.z) < 0.5) { wide_ = 0.034 * (1.0 - 0.8 * u) * ripe; vUp = 0.0; }
          else {
            float barb = long_ * 0.36 * pow(max(sin(3.14159 * (u * 0.86 + 0.10)), 0.0), 0.9) * (0.72 + 0.42 * fract(u * 61.7 + seed * 13.0)) * ripe; vec3 away = normalize(dir * 0.85 + aOwn.z * normalize(mix(over, tangent, 0.38)));
            p += away * barb * w + dir * barb * 0.30 * w * w; dir = away; wide_ = 0.021 * (1.0 - 0.85 * w) * ripe; vUp = w;
          }
        }
        vec3 eye = normalize(cameraPosition - p); p += normalize(cross(dir, eye)) * position.x * wide_; p.y -= gone * gone * 3.0 * fract(s * 91.0 + aOwn.y * 37.0); p += out_ * gone * 1.5 * fract(s * 57.0 + aOwn.y * 23.0);
        vWorld = p * vec3(1.0, flip, 1.0); vAcross = position.x; vFresh = exp(-max(grow * 1.25 - s, 0.0) * 9.0); vWay = s; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `uniform float grow, gone; varying vec3 vWorld; varying float vAcross, vUp, vFresh, vWay;
      void main() {
        if (grow * 1.25 < vWay) discard;
        vec3 white = lightIt(vec3(0.88, 0.95, 1.0), vec3(0.0, 1.0, 0.0), vWorld) * 1.15 + warmColour * glow * (0.22 + 0.25 * beat) * (1.0 - vUp) + warmColour * vFresh * step(grow, 0.99) * 0.8;
        // what passes in front of her is almost clear, so her face and her body stay free
        vec2 toEye = normalize(cameraPosition.xz); float before = smoothstep(-0.6, 0.8, dot(vWorld.xz, toEye)), aside = abs(dot(vWorld.xz, vec2(toEye.y, -toEye.x))), hides = before * smoothstep(3.4, 1.9, aside) * smoothstep(0.7, 1.8, vWorld.y) * smoothstep(9.4, 8.2, vWorld.y);
        gl_FragColor = vec4(intoAir(white, vWorld), (0.92 - 0.35 * vUp) * (1.0 - gone) * (1.0 - 0.95 * hides));
      }`});

  return {meshList, grow, gone};
}
