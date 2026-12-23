// The candles that the finger snaps light, one for each snap, and the curtain of glass beads that is the song's equalizer.
import * as THREE from "three";
import {NOISE, ROOM} from "./silk-light.js";
import {buildSolid} from "./silk-things.js";

// Candles at `spotList` [x, y, z, size]; the n-th snap lights the n-th of them, and it stays lit. `show(now, count, bow)`
export function buildCandles(light, spotList, snapList, random, {wax = true, pool = 1} = {}) {
  const group = new THREE.Group();
  const count = spotList.length;
  const order = spotList.map((spot, place) => [random(), place]).sort((one, two) => one[0] - two[0]).map(([, place]) => place);
  const born = new Float32Array(count);
  const seed = new Float32Array(count);
  const spots = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  order.forEach((spot, turn) => {
    const [x, y, z, size] = spotList[spot];
    born[turn] = snapList[turn] ?? 1e6;
    seed[turn] = random();
    spots.set([x, y, z], turn * 3);
    sizes[turn] = size * 1.35;
  });
  const uniforms = {now: {value: 0}, bow: {value: 0}, shine: {value: 1}, poolShine: {value: pool}};
  const build = (vertex, fragment, lift) => {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.copy(new THREE.PlaneGeometry(2, 2));
    geometry.instanceCount = count;
    for (const [name, list, wide] of [["spot", spots, 3], ["born", born, 1], ["seed", seed, 1], ["size", sizes, 1]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(list, wide));
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 spot; attribute float born, seed, size; uniform float now, bow; varying vec2 vAt; varying float vLit, vSeed;
        void main() {
          float age = now - born;
          vLit = age < 0.0 ? 0.0 : smoothstep(0.0, 0.12, age) * (1.0 + 1.6 * exp(-age * 3.5));
          vAt = position.xy; vSeed = seed;
          ${vertex}
          if (age < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `uniform float now, shine, poolShine; varying vec2 vAt; varying float vLit, vSeed; ${NOISE} void main() { ${fragment} }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = lift;
    return mesh;
  };
  // The flame: a drop of light that leans and flickers
  group.add(build(`
    vec3 middle = (modelMatrix * vec4(spot, 1.0)).xyz;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    float high = size * (0.5 + 0.08 * sin(now * 11.0 + seed * 50.0)) * (1.0 - 0.3 * bow);
    float up = position.y * 0.5 + 0.5;
    float lean = (bow * (seed - 0.4) * 1.4 + 0.12 * sin(now * 5.0 + seed * 30.0)) * up * up;
    vec3 place = middle + right * (position.x * size * 0.22 + lean * high) + vec3(0.0, up * high * 1.5 * sign(modelMatrix[1][1]), 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);`, `
    float up = vAt.y * 0.5 + 0.5;
    float wide = 0.85 * pow(clamp(1.0 - up, 0.0, 1.0), 0.7) * smoothstep(0.0, 0.3, up) + 0.02;
    float body = smoothstep(1.0, 0.35, abs(vAt.x) / wide);
    float core = smoothstep(0.7, 0.0, abs(vAt.x) / wide) * smoothstep(0.55, 0.15, up);
    vec3 colour = mix(vec3(1.0, 0.36, 0.06), vec3(1.2, 0.8, 0.35), core) * body + vec3(0.2, 0.25, 1.0) * body * smoothstep(0.25, 0.05, up) * 0.4;
    gl_FragColor = vec4(colour * min(vLit, 1.6) * shine * 2.2, 1.0);`, 3));
  group.add(build(`
    vec4 seen = modelViewMatrix * vec4(spot + vec3(0.0, size * 0.45, 0.0), 1.0);
    seen.xy += position.xy * size * 1.7;
    gl_Position = projectionMatrix * seen;`, `
    float far = length(vAt);
    float soft = pow(max(1.0 - far, 0.0), 2.6);
    gl_FragColor = vec4(vec3(1.0, 0.45, 0.14) * soft * vLit * shine * 0.34, 1.0);`, 4));
  // The pool of light round its foot
  group.add(build(`
    vec3 place = spot + vec3(position.x, 0.0, position.y) * size * 3.6 + vec3(0.0, 0.03, 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);`, `
    float soft = pow(max(1.0 - length(vAt), 0.0), 2.0);
    gl_FragColor = vec4(vec3(1.0, 0.4, 0.1) * soft * min(vLit, 1.3) * shine * poolShine * 0.2, 1.0);`, 2));
  if (wax) {
    // A low candle that has burnt a while: a soft rim, a hollow top, a foot where the wax ran down
    const shape = new THREE.LatheGeometry([[0.01, -1], [0.44, -1], [0.34, -0.86], [0.27, -0.6], [0.26, -0.15], [0.3, -0.03], [0.26, 0.03], [0.17, -0.07], [0.01, -0.09]].map((spot) => new THREE.Vector2(...spot)), 18);
    const body = new THREE.InstancedMesh(shape, buildSolid(light, {colour: 0x8a5a3a, gloss: 0.2, glow: 0x3a1604}), count);
    const place = new THREE.Object3D();
    order.forEach((spot, turn) => {
      const [x, y, z, size] = spotList[spot];
      // Only the near ones have a body: far off a candle is its flame and its glow, or it reads as a peg
      const stands = Math.hypot(x, z) < 23 ? 1 : 0;
      place.position.set(x, y, z);
      place.scale.set(size * 1.2 * stands, size * (0.16 + seed[turn] * 0.24) * stands, size * 1.2 * stands);      // burnt low: wider than it is high
      place.updateMatrix();
      body.setMatrixAt(turn, place.matrix);
    });
    body.frustumCulled = false;
    group.add(body);
  }
  group.show = (now, bow, shine = 1) => {
    uniforms.now.value = now;
    uniforms.bow.value = bow;
    uniforms.shine.value = shine;
  };

  return group;
}

const ROWS = 56;
const BEADS = 30;
const BEAD_COLOURS = [[0xff7a1e, 0xffa62a], [0xff4a5e, 0xff8a7a], [0xc23ad8, 0x6a5aff], [0x2a8aff, 0x49e0c0]];

// A curtain of threads of glass beads, one thread for each band of sound. Its hem of light rises with its band.
// `show(now, song, {wide, high, floor, deep, bend, part})`: how wide and high it hangs, where its foot is, how far back, how it curves, how far it parts
export function buildBeads(light) {
  const group = new THREE.Group();
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const shines = new Float32Array(ROWS * BEADS);
  geometry.setAttribute("shine", new THREE.InstancedBufferAttribute(shines, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {...light},
    vertexShader: `attribute float shine; varying vec3 vPlace, vNormal_, vTint; varying float vShine;
      void main() {
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vPlace = world.xyz; vNormal_ = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vTint = instanceColor; vShine = shine;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `varying vec3 vPlace, vNormal_, vTint; varying float vShine;
      ${NOISE}
      ${ROOM}
      void main() {
        vec3 normal = normalize(vNormal_);
        vec3 look = normalize(cameraPosition - vPlace);
        float facing = clamp(dot(normal, look), 0.0, 1.0);
        vec3 colour = roomSeen(reflect(-look, normal), 0.6) * (0.12 + pow(1.0 - facing, 3.0));
        colour += roomSeen(refract(-look, normal, 0.7), 1.5) * vTint * 0.6;
        colour += vTint * vShine * (0.25 + 1.1 * pow(facing, 4.0));
        colour += vec3(1.0, 0.95, 0.9) * pow(max(dot(normal, normalize(look + vec3(-0.4, 0.6, 0.3))), 0.0), 90.0) * (0.5 + vShine);
        gl_FragColor = vec4(fogged(colour, distance(cameraPosition, vPlace)), 1.0);
      }`,
  });
  const beads = new THREE.InstancedMesh(geometry, material, ROWS * BEADS);
  beads.frustumCulled = false;
  const threadSpots = new THREE.BufferAttribute(new Float32Array(ROWS * 2 * 3), 3);
  const threadShape = new THREE.BufferGeometry();
  threadShape.setAttribute("position", threadSpots);
  const threads = new THREE.LineSegments(threadShape, new THREE.LineBasicMaterial({color: 0x8a6a50, transparent: true, opacity: 0.4}));
  threads.frustumCulled = false;
  group.add(beads, threads);

  const place = new THREE.Object3D();
  const tint = new THREE.Color();
  const other = new THREE.Color();
  group.show = (now, song, {wide = 30, high = 12, floor = -5, deep = -8, bend = 6, part = 0, shine = 1}) => {
    for (let row = 0; row < ROWS; row += 1) {
      const share = row / (ROWS - 1);
      const level = Math.min(1, (song.bandAt(now, share * 0.96) * 0.7 + song.bandAt(now - 0.07, share * 0.96) * 0.3) ** 1.5 * 1.25);
      const side = share * 2 - 1;
      const x = side * wide * 0.5 + Math.sign(side) * part * Math.max(0, 1 - Math.abs(side) * 1.8) * 3;
      const z = deep + side * side * bend + Math.sin(row * 2.4) * 0.3;
      const hem = floor + level * high * 0.95;
      const [from, to] = BEAD_COLOURS[Math.min(3, Math.floor(share * 4))];
      tint.set(from).lerp(other.set(to), (share * 4) % 1);
      const sway = Math.sin(now * 0.9 + row * 0.35) * 0.12;
      for (let number = 0; number < BEADS; number += 1) {
        const index = row * BEADS + number;
        const up = number / BEADS;
        const y = hem + number * 0.42 + (number < 2 ? 0 : 0.06);
        const isHem = number === 0;
        const lit = number < 5 ? [4, 2.2, 1.4, 0.8, 0.45][number] * (0.3 + level) : Math.max(0, 0.22 - up * 0.3) + 0.04 * Math.max(0, Math.sin(now * 2.3 + index * 12.7)) ** 12 * 8;
        place.position.set(x + sway * (1 - up), y, z);
        place.scale.setScalar(isHem ? 0.29 + level * 0.1 : number < 5 ? 0.2 - number * 0.015 : 0.11 + 0.035 * ((index * 7) % 3 === 0 ? 1 : 0));
        place.updateMatrix();
        beads.setMatrixAt(index, place.matrix);
        beads.setColorAt(index, tint);
        shines[index] = lit * shine;
      }
      threadSpots.setXYZ(row * 2, x + sway, hem, z);
      threadSpots.setXYZ(row * 2 + 1, x, hem + BEADS * 0.42, z);
    }
    beads.instanceMatrix.needsUpdate = true;
    beads.instanceColor.needsUpdate = true;
    geometry.attributes.shine.needsUpdate = true;
    threadSpots.needsUpdate = true;
  };

  return group;
}
