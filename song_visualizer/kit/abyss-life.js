// What lives and floats in the abyss: the glowing jellyfish and tube worms that are the equalizers, the shoal of silver fish, the calm guests
// (turtle, ray, whale, octopus, lantern fish, a great bubble), and the diver's breath.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildGlow, loft, readKeys, softDot} from "./abyss-common.js";
import {clamp, mix, smooth} from "./song.js";

const FOG_GLSL = `uniform vec3 fogColour; uniform float fogThick;
  vec3 sunk(vec3 colour, float far) { return mix(fogColour, colour, exp(-pow(far * fogThick, 2.0))); }`;

// Dark shapes with a rim of light, for what is far away
export function buildRimMaterial(body = 0x050b12, rim = 0x4ab8d0, strength = 1) {
  return new THREE.ShaderMaterial({side: THREE.DoubleSide,
    uniforms: {body: {value: new THREE.Color(body)}, rim: {value: new THREE.Color(rim)}, strength: {value: strength}, fogColour: {value: new THREE.Color()}, fogThick: {value: 0.012}},
    vertexShader: `varying vec3 vN, vSeen, vLocal;
      void main() { vLocal = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 body, rim; uniform float strength; varying vec3 vN, vSeen, vLocal; ${FOG_GLSL}
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        float edge = pow(clamp(1.0 - abs(dot(n, normalize(-vSeen))), 0.0, 1.0), 2.4);
        float above = clamp((viewMatrixUp(n)) * 0.5 + 0.5, 0.0, 1.0);
        float spots = smoothstep(0.55, 0.95, sin(vLocal.x * 3.1 + sin(vLocal.z * 1.7) * 2.0) * sin(vLocal.z * 2.3 + vLocal.y));
        vec3 colour = body * (0.6 + above * 1.2 + spots * 0.7) + rim * (edge * (0.25 + above) + above * above * 0.1) * strength;
        gl_FragColor = vec4(sunk(colour, length(vSeen)), 1.0);
      }`.replace("void main", "float viewMatrixUp(vec3 n) { return dot(n, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)); }\n      void main")});
}

// A patterned hide with a rim of light: a dark back with rings and spots that shine, a pale belly, and, for an octopus, colour that
// runs over it with the beat
function buildSkinMaterial({back, belly, spot, rim, grain = 1}) {
  return new THREE.ShaderMaterial({side: THREE.DoubleSide,
    uniforms: {back: {value: new THREE.Color(back)}, belly: {value: new THREE.Color(belly)}, spot: {value: new THREE.Color(spot)}, rim: {value: new THREE.Color(rim)},
               grain: {value: grain}, beat: {value: 0}, now: {value: 0}, fogColour: {value: new THREE.Color()}, fogThick: {value: 0.012}},
    vertexShader: `varying vec3 vN, vSeen, vLocal, vUp;
      void main() { vLocal = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; vN = normalize(normalMatrix * normal);
        vUp = normalize(mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0)); gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 back, belly, spot, rim; uniform float grain, beat, now; varying vec3 vN, vSeen, vLocal, vUp; ${FOG_GLSL}
      float chance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(chance(i), chance(i + vec3(1, 0, 0)), f.x), mix(chance(i + vec3(0, 1, 0)), chance(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(chance(i + vec3(0, 0, 1)), chance(i + vec3(1, 0, 1)), f.x), mix(chance(i + vec3(0, 1, 1)), chance(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 p = vLocal * grain;
        float marble = soft(p * 1.4) * 0.6 + soft(p * 4.0) * 0.3 + soft(p * 11.0) * 0.1;
        float blot = soft(p * 2.2 + 11.0);
        float ring = smoothstep(0.075, 0.02, abs(blot - 0.66));
        float dot_ = smoothstep(0.74, 0.82, soft(p * 6.5 + 3.0));
        float top = dot(n, vUp) * 0.5 + 0.5;
        float under = smoothstep(0.05, -0.45, dot(vN, vUp));
        vec3 colour = mix(back * (0.45 + marble * 1.3), belly * (0.6 + marble * 0.7), under);
        float run = 0.5 + 0.5 * sin(p.y * 3.0 + p.x * 2.0 + p.z * 2.5 - now * 3.0);
        colour = mix(colour, spot, clamp(ring * 0.9 + dot_ * 0.6, 0.0, 1.0) * (1.0 - under * 0.6) * (0.55 + beat * run * 0.9));
        float facing = clamp(abs(dot(n, normalize(-vSeen))), 0.0, 1.0);
        colour *= 0.35 + facing * 0.45 + top * 0.7;
        colour += rim * pow(1.0 - facing, 2.2) * (0.6 + top) + vec3(pow(facing, 30.0) * 0.06) + spot * dot_ * beat * 0.5;
        gl_FragColor = vec4(sunk(colour, length(vSeen)), 1.0);
      }`});
}

// The equalizer of jellyfish: a ring of bells round the diver. Each listens to a band; its bell rises with it and its threads hang down to the same depth,
// so the ring reads as bars of living light
export function buildJellies(count, random) {
  const bellShape = loft((v, angle) => {
    const lip = v * 1.75;
    const scallop = 1 + Math.cos(angle * 12) * 0.07 * v ** 4;
    const radius = Math.sin(Math.min(lip, 1.62)) * scallop * (1 - smooth(0.86, 1, v) * 0.16);
    return [Math.cos(angle) * radius, Math.cos(lip) * 0.82, -Math.sin(angle) * radius];
  }, 20, 48);
  const threadGeometry = new THREE.BufferGeometry();
  const spots = [];
  const along = [];
  const index = [];
  const THREADS = 11;
  for (let thread = 0; thread < THREADS + 3; thread += 1) {
    const isArm = thread >= THREADS;                 // three thick frilled arms in the middle
    const round = thread / (isArm ? 3 : THREADS) * Math.PI * 2;
    const [far, wide] = isArm ? [0.18, 0.15] : [0.85, 0.035];
    const base = spots.length / 3;
    for (let row = 0; row <= 24; row += 1) {
      const v = row / 24;
      for (const half of [-1, 1]) {
        spots.push(Math.cos(round) * far - Math.sin(round) * half * wide * (1 - v * 0.7), 0, Math.sin(round) * far + Math.cos(round) * half * wide * (1 - v * 0.7));
        along.push(isArm ? v * 0.55 : v * (0.75 + (thread % 3) * 0.12), half, thread + (isArm ? 100 : 0));
      }
      if (row < 24) { const a = base + row * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  threadGeometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  threadGeometry.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 3));
  threadGeometry.setIndex(index);

  const attributes = {aColour: new Float32Array(count * 3), aLive: new Float32Array(count * 4)};        // shine, long of the threads, phase, fade
  for (const shape of [bellShape, threadGeometry]) {
    shape.setAttribute("aColour", new THREE.InstancedBufferAttribute(attributes.aColour, 3));
    shape.setAttribute("aLive", new THREE.InstancedBufferAttribute(attributes.aLive, 4));
  }
  const uniforms = {now: {value: 0}, fogColour: {value: new THREE.Color()}, fogThick: {value: 0.012}};
  const bellMaterial = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aColour; attribute vec4 aLive; uniform float now; varying vec3 vN, vSeen, vColour, vLocal; varying vec4 vLive;
      void main() {
        vec3 p = position;
        float squeeze = sin(now * 2.1 + aLive.z) * 0.1;
        p.xz *= 1.0 + squeeze * (1.0 - p.y);
        p.y *= 1.0 - squeeze * 0.7;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        vSeen = seen.xyz; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vColour = aColour; vLive = aLive; vLocal = position;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `varying vec3 vN, vSeen, vColour, vLocal; varying vec4 vLive; uniform float now; ${FOG_GLSL}
      void main() {
        float edge = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(-vSeen))), 0.0, 1.0), 1.7);
        float round_ = atan(vLocal.z, vLocal.x);
        float veins = pow(abs(cos(round_ * 8.0 + sin(vLocal.y * 9.0) * 0.6)), 24.0) * smoothstep(0.85, 0.0, vLocal.y);
        float lips = smoothstep(0.14, -0.12, vLocal.y);
        float organs = smoothstep(0.55, 0.78, vLocal.y) * pow(abs(sin(round_ * 2.0)), 3.0);
        vec3 colour = vColour * (0.09 + edge * 0.85 + veins * 0.45 + lips * 0.8) + mix(vColour, vec3(1.0), 0.6) * organs * 0.7;
        float far = length(vSeen);
        gl_FragColor = vec4(colour * vLive.x * vLive.w * exp(-pow(far * fogThick * 0.8, 2.0)), 1.0);
      }`});
  const threadMaterial = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aColour, aAlong; attribute vec4 aLive; uniform float now; varying vec3 vColour; varying float vShine, vFar;
      void main() {
        float v = aAlong.x, own = aAlong.z + aLive.z;
        float wide = length(instanceMatrix[0].xyz);
        vec3 p = position * wide;
        float wavy = aAlong.z >= 100.0 ? 0.22 : 0.3;
        p.x += sin(v * 9.0 - now * 2.4 + own * 1.7) * wavy * v * wide + position.x * wide * (-v * 0.45);
        p.z += cos(v * 7.0 - now * 2.0 + own) * wavy * v * wide + position.z * wide * (-v * 0.45);
        if (aAlong.z >= 100.0) p.x += sin(v * 60.0 + own) * 0.08 * wide * aAlong.y;
        p.y -= v * aLive.y;
        vec4 seen = viewMatrix * vec4(p + instanceMatrix[3].xyz, 1.0);
        float beads = 0.6 + 0.4 * smoothstep(0.55, 1.0, sin(v * aLive.y * 5.0 - now * 6.0 + own));
        vShine = (1.0 - v * 0.75) * beads * aLive.x * aLive.w * (aAlong.z >= 100.0 ? 0.42 : 0.75);
        vColour = aColour; vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `varying vec3 vColour; varying float vShine, vFar; ${FOG_GLSL}
      void main() { gl_FragColor = vec4(vColour * vShine * exp(-pow(vFar * fogThick * 0.8, 2.0)), 1.0); }`});
  const bells = new THREE.InstancedMesh(bellShape, bellMaterial, count);
  const threads = new THREE.InstancedMesh(threadGeometry, threadMaterial, count);
  const group = new THREE.Group();
  group.add(bells, threads);
  bells.frustumCulled = threads.frustumCulled = false;
  const stand = new THREE.Object3D();
  const phaseList = Array.from({length: count}, () => random() * 6.28);

  return {group, uniforms, phaseList,
    set(number, spot, {size, shine, long, colour, fade = 1, lean = 0}) {
      stand.position.copy(spot);
      stand.scale.setScalar(size);
      stand.rotation.set(lean, 0, lean * 0.6);
      stand.updateMatrix();
      bells.setMatrixAt(number, stand.matrix);
      threads.setMatrixAt(number, stand.matrix);
      attributes.aColour.set([colour.r, colour.g, colour.b], number * 3);
      attributes.aLive.set([shine, long, phaseList[number], fade], number * 4);
    },
    finish(t) {
      uniforms.now.value = t;
      bells.instanceMatrix.needsUpdate = threads.instanceMatrix.needsUpdate = true;
      for (const shape of [bellShape, threadGeometry]) for (const name of ["aColour", "aLive"]) shape.attributes[name].needsUpdate = true;
    },
  };
}

// Tube worms of glass in clumps on the floor: each clump listens to a band, grows and shines with it
export function buildReef(count, random) {
  const TUBES = 7;
  const shape = loft((v, angle) => {
    const radius = 0.34 + Math.sin(v * 38) * 0.035 + smooth(0.9, 1, v) * 0.22;
    return [Math.cos(angle) * radius + Math.sin(v * 2.6) * 0.35, v, -Math.sin(angle) * radius];
  }, 30, 14);
  const colours = new Float32Array(count * TUBES * 3);
  const live = new Float32Array(count * TUBES);
  shape.setAttribute("aColour", new THREE.InstancedBufferAttribute(colours, 3));
  shape.setAttribute("aLive", new THREE.InstancedBufferAttribute(live, 1));
  const uniforms = {fogColour: {value: new THREE.Color()}, fogThick: {value: 0.012}};
  const material = new THREE.ShaderMaterial({uniforms,
    vertexShader: `attribute vec3 aColour; attribute float aLive; varying vec3 vN, vSeen, vColour; varying float vV, vLive;
      void main() { vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vSeen = seen.xyz; vV = position.y; vColour = aColour; vLive = aLive;
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `varying vec3 vN, vSeen, vColour; varying float vV, vLive; ${FOG_GLSL}
      void main() {
        float edge = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(-vSeen))), 0.0, 1.0), 1.6);
        float rings = smoothstep(0.7, 1.0, sin(vV * 38.0));
        vec3 colour = vColour * (0.05 + edge * 0.5 + pow(vV, 3.0) * 1.2 * vLive + rings * 0.35 * vLive) + vec3(0.02, 0.01, 0.02);
        colour += mix(vColour, vec3(1.0), 0.5) * smoothstep(0.93, 1.0, vV) * vLive * 1.2;
        gl_FragColor = vec4(sunk(colour, length(vSeen)), 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(shape, material, count * TUBES);
  mesh.frustumCulled = false;
  // Out of each tube's opening grows a crown of feathers that sways
  const feathers = [];
  const along = [];
  for (let number = 0; number < 18; number += 1) {
    const round = number / 18 * Math.PI * 2 + (number % 3) * 0.2;
    const [spread, long] = [0.7 + (number % 3) * 0.35, 2.1 + (number % 2) * 0.7];
    const plume = new THREE.PlaneGeometry(0.34, 1, 6, 14).translate(0, 0.5, 0).toNonIndexed();
    const spots = plume.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const [across, v] = [spots.getX(index), spots.getY(index)];
      const barb = 0.35 + 0.65 * Math.abs(Math.sin(v * 38 + Math.abs(across) * 22));       // barbs along the shaft
      const out = Math.sin(spread * v * 1.25) * long * v + 0.12;
      const up = Math.cos(spread * v) * long * v * 0.9;
      const side = across * barb * (1 - v * v * 0.6) * 1.9;
      spots.setXYZ(index, Math.cos(round) * out - Math.sin(round) * side, up, Math.sin(round) * out + Math.cos(round) * side);
      along.push(v, Math.abs(across) * 6);
    }
    feathers.push(plume);
  }
  const plumeShape = mergeGeometries(feathers);
  plumeShape.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 2));
  plumeShape.setAttribute("aColour", new THREE.InstancedBufferAttribute(colours, 3));
  plumeShape.setAttribute("aLive", new THREE.InstancedBufferAttribute(live, 1));
  uniforms.now = {value: 0};
  const plumes = new THREE.InstancedMesh(plumeShape, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aColour; attribute vec2 aAlong; attribute float aLive; uniform float now; varying vec3 vColour; varying vec2 vAlong; varying float vLive, vFar;
      void main() {
        vec3 p = position;
        float own = instanceMatrix[3].x * 3.0 + instanceMatrix[3].z;
        p.x += sin(now * 1.8 + own + p.y * 2.0) * 0.28 * aAlong.x * aAlong.x;
        p.z += cos(now * 1.4 + own + p.y * 2.5) * 0.28 * aAlong.x * aAlong.x;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        vColour = aColour; vAlong = aAlong; vLive = aLive; vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `varying vec3 vColour; varying vec2 vAlong; varying float vLive, vFar; uniform vec3 fogColour; uniform float fogThick;
      void main() {
        float shaft = smoothstep(0.35, 0.0, vAlong.y);
        vec3 colour = mix(vColour, vec3(1.0, 0.85, 0.75), shaft * 0.5 + pow(vAlong.x, 3.0) * 0.5) * (0.05 + vLive * 0.17) * (0.35 + shaft * 0.65);
        gl_FragColor = vec4(colour * exp(-pow(vFar * fogThick, 2.0)), 1.0);
      }`}), count * TUBES);
  plumes.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh, plumes);
  const tip = new THREE.Vector3();
  const own =Array.from({length: count * TUBES}, (_, number) => ({
    x: (random() - 0.5) * 2.2, z: (random() - 0.5) * 2.2, high: number % TUBES === 0 ? 1 : 0.35 + random() * 0.5, wide: 0.55 + random() * 0.55, lean: (random() - 0.5) * 0.35}));
  const stand = new THREE.Object3D();

  return {group, uniforms,
    set(clump, x, y, z, high, shine, colour) {
      for (let tube = 0; tube < TUBES; tube += 1) {
        const index = clump * TUBES + tube;
        const one = own[index];
        stand.position.set(x + one.x, y, z + one.z);
        stand.rotation.set(one.lean, 0, one.lean * (tube % 2 ? 1 : -1));
        stand.scale.set(one.wide, high * one.high, one.wide);
        stand.updateMatrix();
        mesh.setMatrixAt(index, stand.matrix);
        tip.set(0.18, 0.99, 0).applyMatrix4(stand.matrix);
        stand.position.copy(tip);
        stand.scale.setScalar(one.wide * 0.55 * Math.min(1, high * one.high));
        stand.updateMatrix();
        plumes.setMatrixAt(index, stand.matrix);
        colours.set([colour.r, colour.g, colour.b], index * 3);
        live[index] = shine;
      }
    },
    finish(t) {
      uniforms.now.value = t;
      mesh.instanceMatrix.needsUpdate = plumes.instanceMatrix.needsUpdate = true;
      for (const one of [shape, plumeShape]) one.attributes.aColour.needsUpdate = one.attributes.aLive.needsUpdate = true;
    },
  };
}

// The second equalizer of the open water: a ring of long living chains, bead on bead. Each listens to a band and lights and grows with it
export function buildChains(count) {
  const BEADS = 18;
  // A bead is a clear skin with a bright heart, never a flat disc
  const shape = new THREE.IcosahedronGeometry(0.34, 3);
  const tints = new THREE.InstancedBufferAttribute(new Float32Array(count * BEADS * 3), 3);
  shape.setAttribute("aTint", tints);
  const beads = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aTint; varying vec3 vTint, vN, vSeen; void main() { vTint = aTint; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vSeen = seen.xyz; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `varying vec3 vTint, vN, vSeen; void main() {
      float facing = clamp(abs(dot(normalize(vN), normalize(-vSeen))), 0.0, 1.0);
      vec3 colour = vTint * (pow(facing, 6.0) * 1.3 + pow(1.0 - facing, 2.0) * 0.6 + 0.08) + vec3(1.0) * pow(facing, 30.0) * dot(vTint, vec3(0.25));
      gl_FragColor = vec4(colour * smoothstep(2.0, 6.0, length(vSeen)), 1.0); }`}), count * BEADS);
  beads.frustumCulled = false;
  const stand = new THREE.Object3D();
  const colour = new THREE.Color();

  return {group: beads,
    // `place(number)`: {x, y, z, level, hue, fade} of a chain's foot
    show(t, beat, place) {
      for (let number = 0; number < count; number += 1) {
        const {x, y, z, level, hue, fade} = place(number);
        for (let bead = 0; bead < BEADS; bead += 1) {
          const v = bead / (BEADS - 1);
          const lit = smooth(v - 0.1, v + 0.02, level);
          stand.position.set(x + Math.sin(t * 1.7 + bead * 0.5 + number) * 0.25 * v, y + bead * 0.62, z + Math.cos(t * 1.4 + bead * 0.45 + number) * 0.25 * v);
          stand.rotation.set(t + bead, t * 0.7 + number, 0);
          stand.scale.set(0.45 + lit * 0.55, (0.45 + lit * 0.55) * (bead % 2 ? 0.7 : 1.2), 0.45 + lit * 0.55).multiplyScalar(fade > 0.01 ? 1 : 0);
          stand.updateMatrix();
          beads.setMatrixAt(number * BEADS + bead, stand.matrix);
          colour.setHSL((hue + v * 0.14) % 1, 0.92, 0.56).multiplyScalar((0.1 + lit * (0.9 + beat * 0.6)) * fade);
          tints.setXYZ(number * BEADS + bead, colour.r, colour.g, colour.b);
        }
      }
      beads.instanceMatrix.needsUpdate = tints.needsUpdate = true;
    },
  };
}

// The body of a fish, its tail at -z
function fishShape() {
  const body = loft((v, angle) => {
    const radius = readKeys([[0, 0.02], [0.12, 0.05], [0.4, 0.17], [0.68, 0.2], [0.88, 0.13], [1, 0.01]], v);
    return [Math.cos(angle) * radius * 0.45, Math.sin(angle) * radius, v - 0.5];
  }, 14, 10);
  const spots = [...body.attributes.position.array];
  const index = [...body.index.array];
  const base = spots.length / 3;
  spots.push(0, 0, -0.45, 0, 0.19, -0.72, 0, 0.02, -0.6, 0, -0.19, -0.72, 0, 0.18, 0.08, 0, 0.3, -0.12, 0, 0.14, -0.22);
  index.push(base, base + 1, base + 2, base, base + 2, base + 3, base + 4, base + 5, base + 6);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A huge shoal that turns round a middle and opens where the diver is
export function buildShoal(count, random) {
  const material = new THREE.MeshStandardMaterial({color: 0xcfe4f0, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide, emissive: 0x10303a, envMapIntensity: 1.6});
  const mesh = new THREE.InstancedMesh(fishShape(), material, count);
  mesh.frustumCulled = false;
  const own = Array.from({length: count}, () => ({turn: random() * 6.28, far: random(), high: random() + random() - 1, speed: 0.8 + random() * 0.45, size: 0.55 + random() * 0.6, phase: random() * 6.28}));
  const stand = new THREE.Object3D();
  const ahead = new THREE.Vector3();
  const sight = new THREE.Line3();
  const near = new THREE.Vector3();

  return {group: mesh,
    // `middle`: where it turns round; `inner`: how far it keeps from the middle; `burst` 0 to 1 scatters it on a hit; no fish swims between `eye` and `keep`
    show(t, {middle, inner = 5, wide = 10, high = 7, burst = 0, way = 1, scale = 1, eye, keep}) {
      sight.set(eye, keep);
      own.forEach((fish, index) => {
        const place = (time, into) => {
          const turn = fish.turn + time * fish.speed * 0.42 * way;
          const wave = Math.sin(turn * 3 + time * 0.6 + fish.high * 2);
          const far = inner + fish.far * wide + wave * 1.3 + burst * 3.5 * (1 - fish.far);
          return into.set(middle.x + Math.cos(turn) * far, middle.y + fish.high * high + Math.sin(turn * 2 + time * 0.5) * 2 + Math.sin(time * 3 + fish.phase) * 0.15, middle.z + Math.sin(turn) * far);
        };
        place(t, stand.position);
        place(t + 0.12, ahead);
        stand.lookAt(ahead);
        stand.rotateY(Math.sin(t * 11 * fish.speed + fish.phase) * 0.14);
        sight.closestPointToPoint(stand.position, true, near);
        const open = smooth(1.1, 2.6, near.distanceTo(stand.position)) * smooth(3.5, 7, stand.position.distanceTo(eye));
        stand.scale.setScalar(fish.size * scale * open);
        stand.updateMatrix();
        mesh.setMatrixAt(index, stand.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// A flat limb or fin: from a line of [out, front, back] stations
function finShape(stationList, thick = 0.1) {
  return loft((v, angle) => {
    const at = v * (stationList.length - 1);
    const low = Math.min(stationList.length - 2, Math.floor(at));
    const [out, front, back] = [0, 1, 2].map((column) => mix(stationList[low][column], stationList[low + 1][column], at - low));
    const share = (Math.cos(angle) + 1) / 2;
    return [out, Math.sin(angle) * thick * (1 - v * 0.8), mix(back, front, share)];
  }, 24, 20);
}

function buildWhale(material) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(loft((v, angle) => {
    const z = mix(-12, 11, v);
    const radius = readKeys([[0, 0.25], [0.12, 0.55], [0.35, 1.7], [0.6, 2.7], [0.82, 2.4], [0.93, 1.7], [1, 0.3]], v);
    const belly = Math.sin(angle) < 0 ? 1 + smooth(0.55, 0.85, v) * 0.18 : 1;
    return [Math.cos(angle) * radius * 0.9, Math.sin(angle) * radius * belly - smooth(0.85, 1, v) * 0.6, z];
  }, 80, 40), material);
  const tail = new THREE.Group();
  tail.position.z = -11.6;
  group.add(body, tail);
  const flukes = [];
  for (const half of [-1, 1]) {
    const fluke = new THREE.Mesh(finShape([[0, 1, -0.6], [1.6, 0.4, -1.4], [3.2, -0.8, -2.2], [4.6, -2.3, -2.5]], 0.22), material);
    fluke.scale.x = half;
    tail.add(fluke);
    const flipper = new THREE.Mesh(finShape([[0, 1, -0.9], [2, 0.6, -0.8], [4.4, -0.7, -1.6], [6, -2.2, -2.4]], 0.25), material);
    const holder = new THREE.Group();
    holder.position.set(half * 2, -1.2, 4);
    flipper.scale.x = half;
    holder.add(flipper);
    group.add(holder);
    flukes.push(holder);
  }
  const fin = new THREE.Mesh(finShape([[0, 0.9, -1.2], [0.6, 0, -1.1], [1.2, -0.9, -1.2]], 0.14).rotateZ(Math.PI / 2), material);
  fin.position.set(0, 2.1, -4.5);
  group.add(fin);
  return {group, animate(t) {
    tail.rotation.x = Math.sin(t * 1.3) * 0.3;
    flukes.forEach((holder, number) => holder.rotation.z = (number ? 1 : -1) * (-0.4 + Math.sin(t * 0.9) * 0.2));
  }};
}

function buildTurtle(material) {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(loft((v, angle) => {
    const u = v * Math.PI;
    const round = Math.sin(u);
    const z = -Math.cos(u) * 1.5;
    const up = Math.sin(angle) > 0 ? 0.62 : 0.3;
    return [Math.cos(angle) * round * (1.15 - z * 0.08), Math.sin(angle) * round * up, z];
  }, 24, 32), material);
  const head = new THREE.Mesh(loft((v, angle) => {
    const radius = readKeys([[0, 0.3], [0.45, 0.22], [0.75, 0.36], [1, 0.05]], v);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius * 0.8, 1.25 + v * 1.2];
  }, 14, 14), material);
  group.add(shell, head);
  const fins = [];
  for (const [x, z, long, turn] of [[0.9, 0.8, 1, 0.35], [-0.9, 0.8, 1, 0.35], [0.7, -1.1, 0.5, 0.9], [-0.7, -1.1, 0.5, 0.9]]) {
    const holder = new THREE.Group();
    holder.position.set(x, -0.1, z);
    const fin = new THREE.Mesh(finShape([[0, 0.45, -0.35], [1, 0.35, -0.45], [2, -0.2, -0.75], [2.7, -0.9, -1]], 0.12), material);
    fin.scale.set(Math.sign(x) * long, long, long);
    holder.rotation.y = Math.sign(x) * turn * (z < 0 ? 1.2 : 0.6);
    holder.add(fin);
    group.add(holder);
    fins.push({holder, side: Math.sign(x), front: z > 0});
  }
  return {group, animate(t) {
    for (const {holder, side, front} of fins) holder.rotation.z = side * Math.sin(t * 2 + (front ? 0 : 1.6)) * (front ? 0.55 : 0.25);
  }};
}

// A ray: one broad wing on each side that beats in a wave
function buildRay(material) {
  const [ROWS, AROUND] = [60, 40];
  const at = (v, angle, t) => {
    const x = (v * 2 - 1) * 4;
    const out = Math.abs(x) / 4;
    const front = 2.1 - 3.3 * out ** 1.25;                                                   // swept back to thin tips
    const back = mix(-1.9, -1.45, out) + 1.05 * Math.sin(Math.PI * out) ** 1.3 * (1 - out * 0.25);      // hollow behind each wing
    const z = mix(back, front, (Math.cos(angle) + 1) / 2);
    const thick = Math.sin(angle) * (0.85 * Math.exp(-(x * x) * 0.75) + 0.16 * (1 - out));             // a full body in the middle
    return [x, thick + Math.sin(t * 2.4 - out * 2.4 + z * 0.5) * out ** 1.4 * 1.7, z];
  };
  const body = new THREE.Mesh(loft((v, angle) => at(v, angle, 0), ROWS, AROUND), material);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.13, 4.5, 8).rotateX(Math.PI / 2).translate(0, 0, -3.6), material);
  const group = new THREE.Group();
  group.add(body, tail);
  body.frustumCulled = false;
  for (const half of [-1, 1]) {                                                             // the two fins at its mouth
    const horn = new THREE.Mesh(finShape([[0, 0.45, -0.1], [0.55, 0.3, -0.05], [1.2, 0.05, -0.1]], 0.1).rotateY(-Math.PI / 2 + half * 0.16), material);
    horn.position.set(half * 0.55, 0, 1.9);
    group.add(horn);
  }
  return {group, animate(t) {
    const spots = body.geometry.attributes.position;
    for (let row = 0; row <= ROWS; row += 1) {
      for (let step = 0; step <= AROUND; step += 1) spots.setXYZ(row * (AROUND + 1) + step, ...at(row / ROWS, (step % AROUND) / AROUND * Math.PI * 2, t));
    }
    spots.needsUpdate = true;
    body.geometry.computeVertexNormals();
  }};
}

// An octopus: a soft head and eight arms that curl, drawn anew as they move
function buildOctopus(material) {
  const group = new THREE.Group();
  const head = new THREE.Mesh(loft((v, angle) => {
    const radius = readKeys([[0, 0.05], [0.15, 0.85], [0.4, 1.15], [0.65, 0.85], [0.8, 0.75], [1, 0.95]], v);
    return [Math.cos(angle) * radius, 3 - v * 2.6, -Math.sin(angle) * radius - (1 - v) ** 2 * 1.3];
  }, 30, 30), material);
  group.add(head);
  const [ROWS, AROUND] = [40, 9];
  const armList = Array.from({length: 8}, (_, number) => {
    const mesh = new THREE.Mesh(loft(() => [0, 0, 0], ROWS, AROUND), material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, round: number / 8 * Math.PI * 2 + 0.3};
  });
  return {group, animate(t) {
    for (const {mesh, round} of armList) {
      const spots = mesh.geometry.attributes.position;
      let [out, y] = [0.4, 0.5];
      let turn = -0.5 + Math.sin(t * 0.8 + round * 2) * 0.3;
      for (let row = 0; row <= ROWS; row += 1) {
        const v = row / ROWS;
        const radius = 0.38 * (1 - v) + 0.03;
        const side = Math.sin(v * 5 + t * 1.2 + round) * v * 0.9;
        for (let step = 0; step <= AROUND; step += 1) {
          const a = step / AROUND * Math.PI * 2;
          const x = out + Math.cos(a) * radius * Math.sin(turn);
          const cross = side + Math.sin(a) * radius;
          spots.setXYZ(row * (AROUND + 1) + step, Math.cos(round) * x - Math.sin(round) * cross, y - Math.cos(a) * radius * Math.cos(turn), Math.sin(round) * x + Math.cos(round) * cross);
        }
        turn += (0.035 + v * v * 0.28) * (1 + 0.5 * Math.sin(t * 0.9 + round));
        out += Math.cos(turn) * 0.14;
        y += Math.sin(turn) * 0.14;
      }
      spots.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  }};
}

// A lantern fish of our own: a deep head, a wide tail and a row of lights
function buildLantern(material, dot) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const trunk = loft((v, angle) => {                     // deep in the head, narrow at the tail
    const z = v * 3.6 - 1.6;
    const radius = readKeys([[0, 0.07], [0.18, 0.16], [0.45, 0.6], [0.68, 0.86], [0.85, 0.72], [0.96, 0.4], [1, 0.02]], v);
    return [Math.cos(angle) * radius * 0.58, Math.sin(angle) * radius + smooth(0.7, 1, v) * 0.06, z];
  }, 50, 36);
  body.add(new THREE.Mesh(trunk, material));
  const fin = (spots) => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    shape.computeVertexNormals();
    body.add(new THREE.Mesh(shape, material));
  };
  fin([0, 0, -1.45, 0, 0.72, -2.35, 0, 0.06, -1.95, 0, 0, -1.45, 0, 0.06, -1.95, 0, -0.72, -2.35]);
  fin([0, 0.6, 0.6, 0, 1.3, -0.35, 0, 0.45, -0.3]);
  fin([0, -0.55, 0.3, 0, -1.05, -0.45, 0, -0.35, -0.55]);
  for (const half of [-1, 1]) {
    fin([half * 0.45, -0.3, 0.9, half * 1.1, -0.75, 0.15, half * 0.45, -0.45, 0.35]);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 1.3, 0.4)}));
    eye.position.set(half * 0.36, 0.22, 1.45);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({color: 0x04060a}));
    pupil.position.set(half * 0.49, 0.22, 1.5);
    body.add(eye, pupil);
  }
  group.add(body);
  for (let number = 0; number < 8; number += 1) {
    const light = buildGlow(dot, 0x8af0ff, 0.16, 0.9);
    light.position.set(0.33, -0.3 - Math.sin(number / 7 * 3) * 0.14, 1.1 - number * 0.3);
    const other = light.clone();
    other.position.x = -0.33;
    group.add(light, other);
  }
  const lamp = buildGlow(dot, 0xffd27a, 0.8, 1);
  lamp.position.set(0, 0.25, 1.85);
  group.add(lamp);
  return {group, animate(t) { body.rotation.y = Math.sin(t * 5) * 0.08; }};
}

export const GUESTS = ["whale", "turtle", "ray", "octopus", "lantern", "bubble"];

export function buildGuests(random) {
  const material = buildRimMaterial();
  const dot = softDot();
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), buildBubbleMaterial());
  const skins = {ray: buildSkinMaterial({back: 0x1c3a52, belly: 0xa8c0c4, spot: 0x8ff0e0, rim: 0x58c8ff}),
                 lantern: buildSkinMaterial({back: 0x39305c, belly: 0xc09a80, spot: 0xffc860, rim: 0x70e0ff, grain: 2.4}),
                 octopus: buildSkinMaterial({back: 0x7a2038, belly: 0xd88a80, spot: 0xffb060, rim: 0x70b8ff})};
  const guestDict = {whale: buildWhale(material), turtle: buildTurtle(material), ray: buildRay(skins.ray), octopus: buildOctopus(skins.octopus), lantern: buildLantern(skins.lantern, dot),
                     bubble: {group: bubble, animate(t) { bubble.material.uniforms.now.value = t; }}};
  const group = new THREE.Group();
  for (const guest of Object.values(guestDict)) group.add(guest.group);
  const colour = new THREE.Color();

  return {group, material, guestDict,
    // The patterned ones: the beat lights their spots, and the octopus turns its colour with every beat
    show(t, {beat, number, fogColour, fogThick}) {
      for (const skin of Object.values(skins)) {
        skin.uniforms.now.value = t;
        skin.uniforms.beat.value = beat;
        skin.uniforms.fogColour.value.copy(fogColour);
        skin.uniforms.fogThick.value = fogThick * 0.7;
      }
      const hue = [0.96, 0.08, 0.78, 0.52][((number >> 1) % 4 + 4) % 4];
      skins.octopus.uniforms.back.value.setHSL(hue, 0.7, 0.2 + beat * 0.12);
      skins.octopus.uniforms.spot.value.copy(colour.setHSL((hue + 0.45) % 1, 0.9, 0.62));
    },
  };
}

// A bubble of air: clear in the middle, silver at the rim, with the light above and the diver's lamp mirrored in it
function buildBubbleMaterial() {
  return new THREE.ShaderMaterial({transparent: true, depthWrite: false,
    uniforms: {now: {value: 0}, sky: {value: new THREE.Color(0x9fe8ff)}, warm: {value: new THREE.Color(0xffa850)}},
    vertexShader: `uniform float now; varying vec3 vN, vSeen;
      void main() {
        mat4 own = modelMatrix;
        #ifdef USE_INSTANCING
          own = modelMatrix * instanceMatrix;
        #endif
        float phase = own[3].x * 3.0 + own[3].z * 5.0;
        vec3 p = position;
        float wobble = sin(p.y * 4.0 + now * 9.0 + phase) * 0.07 + sin(p.x * 5.0 - now * 7.0 + phase) * 0.06;
        p *= 1.0 + wobble;
        p.y *= 0.82 + sin(now * 6.0 + phase) * 0.06;
        vec4 seen = viewMatrix * own * vec4(p, 1.0);
        vSeen = seen.xyz;
        vN = normalize(mat3(viewMatrix) * mat3(own) * normal);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 sky, warm; varying vec3 vN, vSeen;
      void main() {
        vec3 n = normalize(vN), eye = normalize(-vSeen);
        float facing = clamp(dot(n, eye), 0.0, 1.0);
        float rim = pow(1.0 - facing, 2.6);
        vec3 mirrored = reflect(-eye, n);
        vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
        float high = dot(mirrored, up);
        float light = pow(clamp(dot(mirrored, normalize(up * 0.8 + vec3(-0.5, 0.0, 0.6))), 0.0, 1.0), 30.0);
        float lamp = pow(clamp(dot(mirrored, normalize(-up * 0.6 + vec3(0.55, 0.0, 0.55))), 0.0, 1.0), 18.0);
        vec3 colour = sky * (rim * (0.8 + 1.0 * smoothstep(-0.5, 0.9, high)) + smoothstep(0.0, 0.9, high) * rim * 0.9) + vec3(1.0) * light * 2.0 + warm * (lamp * 1.1 + rim * smoothstep(0.1, -0.8, high) * 0.9);
        gl_FragColor = vec4(colour, clamp(rim * 1.1 + light + lamp + 0.04, 0.0, 0.95));
      }`});
}

// The diver's breath and other bubbles, each by a formula from its moment on
export function buildBubbles(eventList, {most = 700} = {}) {
  const material = buildBubbleMaterial();
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), material, most);
  mesh.frustumCulled = false;
  const list = [...eventList].sort((one, two) => one.t - two.t);
  const LONGEST = list.reduce((most_, event) => Math.max(most_, event.life), 0);
  const stand = new THREE.Object3D();
  const findFirst = (t) => {
    let [low, high] = [0, list.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (list[middle].t < t) low = middle + 1; else high = middle;
    }
    return low;
  };

  return {group: mesh, show(t, eye) {
    material.uniforms.now.value = t;
    let count = 0;
    for (let index = findFirst(t) - 1; index >= 0 && count < most; index -= 1) {
      const event = list[index];
      if (t - event.t > LONGEST) break;
      const age = t - event.t;
      if (age > event.life) continue;
      const wander = Math.min(age, 1);
      stand.position.set(event.x + event.vx * (1 - Math.exp(-age * 2)) / 2 + Math.sin(age * 5 + event.seed * 9) * 0.18 * wander,
                         event.y + event.rise * age + age * age * 0.25,
                         event.z + event.vz * (1 - Math.exp(-age * 2)) / 2 + Math.cos(age * 4 + event.seed * 7) * 0.18 * wander);
      if (stand.position.y > -0.3 || (eye && stand.position.distanceToSquared(eye) < 5)) continue;
      stand.scale.setScalar(event.size * smooth(0, 0.12, age) * smooth(event.life, event.life * 0.8, age) * (1 + age * 0.12));
      stand.updateMatrix();
      mesh.setMatrixAt(count, stand.matrix);
      count += 1;
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  }};
}
