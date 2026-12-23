// The event `dragon`: the burning tracks rise from the asphalt, join into a dragon of fire as long as a district that chases the race, grips
// the house fronts with its claws and tears pieces out, bites the road away behind it, and at last takes the riders on its neck into the sky.
// Its body is glowing coal with cracks; flames stream back from every edge of it.
import * as THREE from "three";
import {NOISE, buildSmoke, glowing} from "./burnout-fire.js";
import {buildLimb, buildLoft, buildTube} from "./burnout-shapes.js";
import {clamp, mix, smooth} from "./song.js";

const LENGTH = 105;
const RINGS = 170;
const ROUND = 36;
const TONGUES = 1500;
const MANE = 260;                    // of them round the head and as its whiskers
const WISPS = 110;
const TAIL = 14;                     // flames of one rising streak
const CHUNKS = 260;
const BRICKS = 26;                   // torn out by one claw
const GRIP = 15;                     // of road between two holds of a claw
const WALL = 13.4;                   // from the middle of the road to the house fronts
const LEGS = [{d: 9, side: -1, phase: 0.1}, {d: 12, side: 1, phase: 0.6}, {d: 44, side: -1, phase: 0.55}, {d: 48, side: 1, phase: 0.05}];

const MOOD = {sky: 0x0a0308, low: 0x6a1c10, fog: 0x1c0c14, thick: 0.0058, key: 0x9ab4ff, keyPower: 1.5, rim: 0xff8a30, tint: 0xff4a10, other: 0x3060ff, lamp: 0xff9a40, stone: 0x1a0f12};

// Coal with cracks: black lumps, fire in the seams between them, hotter at the belly and where it breathes
const coalMaterial = (uniforms, isFlat) => new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader: `varying vec3 vSide, vLook; varying vec2 vUv; varying vec3 vAt;
    void main() {
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      vSide = normalize(normalMatrix * normal); vLook = -seen.xyz; vAt = position; vUv = uv;
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: `uniform float now, beat; varying vec3 vSide, vLook, vAt; varying vec2 vUv;
    ${NOISE}
    void main() {
      vec2 at = ${isFlat ? "vec2(vAt.z * 1.7 + vAt.x * 1.1, vAt.y * 2.0 + vAt.x * 0.6)" : "vec2(abs(vUv.x - 0.75) * 15.0, vUv.y * 62.0)"};
      at += (vec2(soft2(at * 1.3), soft2(at * 1.3 + 5.0)) - 0.5) * 0.9;
      // The nearest of scattered points and the second: their border is a crack
      vec2 cell = floor(at), in_ = fract(at);
      float first = 8.0, second = 8.0, own = 0.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
        vec2 step_ = vec2(x, y);
        vec2 spot = step_ + vec2(chance2(cell + step_), chance2(cell + step_ + 31.7)) - in_;
        float far = dot(spot, spot);
        if (far < first) { second = first; first = far; own = chance2(cell + step_ + 7.0); } else if (far < second) second = far;
      }
      float crack = 1.0 - smoothstep(0.015, 0.15, sqrt(second) - sqrt(first));
      float breathe = soft2(at * 0.23 + vec2(now * 0.9, now * 1.7));
      float belly = ${isFlat ? "0.25" : "smoothstep(0.55, 0.0, abs(vUv.x - 0.25)) "};
      float face = abs(dot(normalize(vSide), normalize(vLook)));
      // Each lump of coal is a solid thing: lit from above on one side, dark below, grey with ash on top
      vec3 sideWay = normalize(vSide) * (gl_FrontFacing ? 1.0 : -1.0);
      float above = max(0.0, dot(sideWay, normalize(vec3(-0.35, 0.8, 0.45))));
      float bulge = smoothstep(0.0, 0.45, sqrt(second) - sqrt(first));
      vec3 coal = vec3(0.075, 0.035, 0.032) * (0.5 + own) * (0.25 + above * 1.5) * (0.45 + bulge * 0.75) + vec3(0.11, 0.085, 0.09) * smoothstep(0.55, 0.85, torn(at * 3.0)) * above;
      float heat = crack * clamp(breathe * 1.6 - 0.5 + belly * 0.6 + beat * 0.2, 0.0, 1.0);
      vec3 colour = coal + fireColour(heat) * heat * 0.8 + vec3(0.25, 0.015, 0.0) * crack;
      colour += fireColour(belly * breathe) * belly * smoothstep(0.4, 0.8, breathe) * (1.0 - bulge * 0.5) * 0.4;
      colour += vec3(0.85, 0.13, 0.01) * pow(1.0 - face, 3.0) * (0.55 + beat * 0.5);
      gl_FragColor = vec4(colour, 1.0);
    }`,
});

// Tongues of fire, each from a root to a tip, turned to the lens
function buildTongues(count, uniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const root = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const tip = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const form = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  geometry.setAttribute("aRoot", root);
  geometry.setAttribute("aTip", tip);
  geometry.setAttribute("aForm", form);
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, glowing({
    uniforms,
    vertexShader: `attribute vec3 aRoot, aTip; attribute vec2 aForm; varying vec2 vUv; varying float vSeed, vShine;
      void main() {
        vec4 from = modelViewMatrix * vec4(aRoot, 1.0), to = modelViewMatrix * vec4(aTip, 1.0);
        vec3 along = to.xyz - from.xyz;
        vec3 across = normalize(cross(along, from.xyz) + vec3(1e-5));
        vec3 place = from.xyz + along * position.y + across * position.x * aForm.x;
        vUv = vec2(position.x + 0.5, position.y); vSeed = aForm.y; vShine = smoothstep(3.0, 16.0, -place.z) * 0.88 + smoothstep(1.0, 5.0, -place.z) * 0.12;
        gl_Position = projectionMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: `uniform float now, beat; varying vec2 vUv; varying float vSeed, vShine;
      ${NOISE}
      void main() {
        float wave = torn(vec2(vUv.x * 2.2 + vSeed * 17.0, vUv.y * 2.6 - now * 4.5));
        float x = (vUv.x - 0.5) * 2.0 + (wave - 0.5) * 1.5 * vUv.y;
        float body = 1.0 - smoothstep(0.05, max(0.1, 0.85 * (1.0 - vUv.y)), abs(x));
        float heat = body * clamp((torn(vec2(vUv.x * 4.0 + vSeed * 31.0, vUv.y * 3.6 - now * 6.0)) * 2.2 - vUv.y * 1.3 - 0.15) * 1.3, 0.0, 1.0) * smoothstep(0.0, 0.14, vUv.y);
        gl_FragColor = vec4(fireColour(heat * 0.85) * heat * vShine * (0.32 + beat * 0.18), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.put = (index, from, to, wide, seed) => {
    root.setXYZ(index, from.x, from.y, from.z);
    tip.setXYZ(index, to.x, to.y, to.z);
    form.setXY(index, wide, seed);
  };
  mesh.done = () => { root.needsUpdate = tip.needsUpdate = form.needsUpdate = true; };

  return mesh;
}

function buildHead(uniforms, random) {
  const skin = coalMaterial(uniforms, true);
  // A tooth of coal: black in its middle, glowing along its edges and where it grows out of the jaw
  const fang = new THREE.ShaderMaterial({
    vertexShader: "varying vec3 vSide, vLook; varying vec2 vUv; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vSide = normalize(normalMatrix * normal); vLook = -seen.xyz; vUv = uv; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `varying vec3 vSide, vLook; varying vec2 vUv;
      void main() {
        float face = abs(dot(normalize(vSide), normalize(vLook)));
        float edge = fract(vUv.x * 5.0);                                   // the five edges of the tooth
        edge = 1.0 - smoothstep(0.01, 0.08, min(edge, 1.0 - edge));
        float pit = fract(sin(dot(floor(vUv * vec2(20.0, 7.0)), vec2(12.9898, 78.233))) * 43758.5453);   // coal is not smooth
        vec3 colour = vec3(0.02, 0.011, 0.01) * (0.25 + face * face * 1.5) * (0.6 + pit * 0.8) + vec3(0.55, 0.1, 0.005) * edge * (1.0 - vUv.y * 0.75) + vec3(0.9, 0.15, 0.005) * smoothstep(0.13, 0.0, vUv.y);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const dark = new THREE.MeshStandardMaterial({color: 0x140a0a, roughness: 0.4, metalness: 0.5, emissive: 0x3a0a02});
  const nose = new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 0.9, 0.12)});
  // An eye: yellow round a slit that stands upright, seen from the side and from before
  const eyeSkin = new THREE.ShaderMaterial({
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 at;
      void main() {
        float tall = sqrt(max(0.0, 1.0 - pow(at.y / 0.23, 2.0)));
        float slit = max(1.0 - smoothstep(0.028 * tall, 0.045 * tall, abs(at.z)), (1.0 - smoothstep(0.028 * tall, 0.045 * tall, abs(at.x))) * step(0.0, at.z));
        vec3 iris = mix(vec3(2.6, 1.9, 0.3), vec3(1.8, 0.35, 0.02), smoothstep(0.08, 0.22, length(at.yz)));
        gl_FragColor = vec4(mix(iris, vec3(0.01, 0.0, 0.0), slit), 1.0);
      }`,
  });
  // The throat: fire that rolls up out of the dark
  const gullet = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, beat; varying vec3 at; ${NOISE}
      void main() {
        float flame = torn(vec2(at.x * 4.0 + at.y * 2.0, at.z * 2.5 - now * 4.0)) * 0.7 + torn(at.xy * 9.0 + now * 2.0) * 0.3;
        float heat = clamp((flame - 0.34) * 2.4 + beat * 0.25, 0.0, 1.0);
        gl_FragColor = vec4(vec3(0.09, 0.008, 0.004) + fireColour(heat) * heat * 1.8, 1.0);
      }`,
  });
  const group = new THREE.Group();
  // Skull and upper jaw: brow ridges, a long snout with a hooked nose
  group.add(new THREE.Mesh(buildLoft([[-1.8, 0.2, 1.3, 1.15, 2, 2], [-0.4, 0.6, 1.65, 1.2, 2.6, 1.8], [0.7, 0.68, 1.3, 0.9, 2.2, 2.4], [1.7, 0.35, 0.8, 0.55, 2.4, 3], [2.9, 0.25, 0.66, 0.42, 2.6, 3.5],
                                      [3.8, 0.36, 0.62, 0.52, 2, 3], [4.45, 0.16, 0.26, 0.3, 2, 2]], {round: 48, dent: (v, turn) => 0.07 * Math.sin(v * 40) * Math.max(0, Math.sin(turn))}), skin));
  const jaw = new THREE.Group();
  jaw.add(new THREE.Mesh(buildLoft([[-0.3, -0.1, 0.9, 0.35, 2, 2], [0.9, -0.24, 0.85, 0.34, 3, 2], [2.3, -0.2, 0.55, 0.23, 3, 2], [3.5, -0.1, 0.38, 0.2, 2.4, 2], [3.95, 0.02, 0.12, 0.1, 2, 2]], {round: 40}), skin));
  jaw.position.set(0, -0.35, -0.3);
  group.add(jaw);
  const tooth = (parent, x, y, z, high, down) => {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(high * (0.34 + random() * 0.12), high, 5).translate(0, high / 2, 0), fang);
    mesh.position.set(x, y, z);
    // Crooked: each leans its own way
    mesh.rotation.set((down ? Math.PI - 0.2 : -0.2) + (random() - 0.5) * 0.45, random() * 2, (random() - 0.5) * 0.4);
    parent.add(mesh);
  };
  for (let number = 0; number < 9; number += 1) {
    const z = 1.0 + number * 0.37;
    const wide = 0.74 - number * 0.055;
    for (const side of [-1, 1]) {
      const high = number === 7 ? 0.62 : 0.19 + random() * random() * 0.34;
      tooth(group, side * wide, -0.02, z + (random() - 0.5) * 0.12, high, true);
      tooth(jaw, side * wide * 0.82, 0.05, z + 0.3, 0.17 + random() * random() * 0.3, false);
    }
  }
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.72, 32, 24), gullet);
  throat.scale.set(1.15, 0.8, 2.1);
  throat.position.set(0, -0.3, 0.35);
  group.add(throat);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 16), eyeSkin);
    eye.scale.set(0.6, 0.5, 1.25);
    eye.position.set(side * 1.14, 0.84, 0.95);
    eye.rotation.y = side * 0.42;
    group.add(eye);
    group.add(buildTube([[side * 0.75, 1.1, 1.8], [side * 1.3, 1.32, 0.85], [side * 1.55, 1.3, -0.2]], 0.26, skin, {steps: 16, taper: (u) => 0.3 + Math.sin(u * Math.PI) * 0.8}));
    group.add(buildTube([[side * 0.9, 1.3, 0.0], [side * 1.6, 2.35, -1.3], [side * 1.9, 2.7, -3.4], [side * 1.55, 3.8, -5.0]], 0.34, dark, {steps: 36, taper: (u) => (1 - u * 0.95) * (1 + 0.12 * Math.sin(u * 44))}));
    group.add(buildTube([[side * 1.7, 2.45, -1.9], [side * 2.5, 2.7, -2.7], [side * 2.9, 3.4, -3.4]], 0.17, dark, {steps: 20, taper: (u) => 1 - u * 0.95}));
    for (let spike = 0; spike < 4; spike += 1) group.add(buildTube([[side * (1.3 - spike * 0.1), -0.1 - spike * 0.22, 0.1 - spike * 0.2], [side * (2.0 - spike * 0.1), -0.3 - spike * 0.35, -1.0 - spike * 0.2]], 0.15, skin, {steps: 8, taper: (u) => 1 - u * 0.95}));
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), nose);
    nostril.position.set(side * 0.3, 0.7, 4.05);
    group.add(nostril);
  }
  group.scale.setScalar(1.35);
  group.traverse((part) => { part.frustumCulled = false; });

  return {group, jaw};
}

export function buildDragonEvent({random, pulseList, beatPower, course, wayAt, isTall}, {from, to}) {
  const group = new THREE.Group();
  const long = to - from;
  const uniforms = {now: {value: 0}, beat: {value: 0}};
  const shareOf = (t) => (t - from) / long;

  // How far the head is behind the race; less than nothing once it has passed under them. It takes shape close behind them
  const gapAt = (t) => {
    const u = shareOf(t);
    const chase = mix(17, 30, smooth(0.16, 0.3, u)) - 11 * smooth(0.34, 0.5, u) + Math.sin(t * 1.7) * 3 - beatPower(t) * 5 * smooth(0.15, 0.3, u);
    return mix(chase, -10, smooth(0.63, 0.8, u));
  };
  const headAt = (t) => wayAt(t) - gapAt(t);
  const climbAt = (t) => smooth(0.72, 1, shareOf(t)) * 30;

  const frame = course.frame(0);
  // A point of the spine, `d` behind the head
  const spine = (d, t, into) => {
    course.frame(headAt(t) - d, frame);
    const free = smooth(3, 30, d);
    const rise = climbAt(t) * (1 - smooth(8, 95, d) * 0.8);
    return into.copy(frame.spot).addScaledVector(frame.up, 4.6 + rise + Math.sin(d * 0.13 - t * 4.2) * 2.6 * free - smooth(70, 105, d) * 3)
      .addScaledVector(frame.right, Math.sin(d * 0.082 - t * 2.9) * 4.6 * free);
  };
  // A thick neck into heavy shoulders, a waist, the hips, and a long thin tail
  const radiusAt = (d) => (1.35 + 1.6 * Math.exp(-(((d - 11) / 7) ** 2)) + 0.9 * Math.exp(-(((d - 46) / 9) ** 2)) - 0.35 * smooth(18, 30, d)) * (1 - smooth(48, LENGTH, d) * 0.93);

  // 1. The body
  const spots = new Float32Array(RINGS * (ROUND + 1) * 3);
  const uvList = [];
  const indexList = [];
  for (let ring = 0; ring < RINGS; ring += 1) for (let step = 0; step <= ROUND; step += 1) {
    uvList.push(step / ROUND, ring / RINGS);
    if (ring < RINGS - 1 && step < ROUND) {
      const at = ring * (ROUND + 1) + step;
      indexList.push(at, at + ROUND + 1, at + 1, at + 1, at + ROUND + 1, at + ROUND + 2);
    }
  }
  const bodyShape = new THREE.BufferGeometry();
  bodyShape.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  bodyShape.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
  bodyShape.setIndex(indexList);
  const body = new THREE.Mesh(bodyShape, coalMaterial(uniforms, false));
  body.frustumCulled = false;
  const head = buildHead(uniforms, random);
  const tongues = buildTongues(TONGUES, uniforms);
  const tongueList = Array.from({length: TONGUES - MANE}, (_, index) => {
    // Most along the back and the sides, more where the body is thick
    const d = index % 3 === 0 ? 3 + random() ** 1.6 * 24 : 3 + random() * (LENGTH - 8);
    return {d, turn: Math.PI / 2 + (random() - 0.5) * (random() < 0.7 ? 3 : 6.2), long: 0.7 + random() ** 2 * 1.5, seed: random()};
  });
  const maneList = Array.from({length: MANE}, () => ({x: (random() - 0.5) * 3, y: -0.6 + random() * 2.4, z: -0.4 - random() * 1.6, long: 2 + random() * 4, seed: random()}));
  group.add(body, tongues, head.group);

  // Its light on the street and the fronts
  const lights = [3, 24, 52].map((d) => {
    const light = new THREE.PointLight(0xff6a1a, 0, 55, 1.5);
    group.add(light);
    return {light, d};
  });

  // 2. Four legs that grip the house fronts, and the bricks they tear out
  const hide = coalMaterial(uniforms, true);
  const horn = new THREE.MeshStandardMaterial({color: 0x1a0c08, roughness: 0.3, metalness: 0.6, emissive: 0x5a1400});
  const brickShape = new THREE.BoxGeometry(0.7, 0.36, 0.45);
  const bricks = new THREE.InstancedMesh(brickShape, new THREE.MeshStandardMaterial({color: 0x8a3420, roughness: 0.8, emissive: 0x4a1202}), LEGS.length * BRICKS);
  bricks.frustumCulled = false;
  group.add(bricks);
  const legList = LEGS.map(({d, side, phase}) => {
    const upper = buildLimb([1.7, 1.85, 1.25, 1.0, 1.15, 0.8, 0.65], hide, {round: 18, steps: 30, soft: 0.2, crease: 0.08});
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), hide);
    palm.scale.set(0.55, 0.9, 1.0);
    hand.add(palm);
    // Four hooked talons that bite into the wall (it lies towards +x of the hand)
    for (const [y, z] of [[0.55, 0.85], [0.75, 0.0], [0.45, -0.85], [-0.75, 0.2]]) {
      hand.add(buildTube([[0, y * 0.4, z * 0.4], [0.35, y * 1.5, z * 1.3], [0.95, y * 1.65, z * 1.45], [1.45, y * 1.05, z * 1.2]], 0.24, horn, {steps: 18, round: 8, taper: (u) => 1 - u * 0.93}));
    }
    hand.scale.setScalar(1.45);
    hand.traverse((part) => { part.frustumCulled = false; });
    group.add(upper, hand);
    const debris = Array.from({length: BRICKS}, () => ({out: 4 + random() * 9, up: -1 + random() * 7, along: (random() - 0.5) * 9, spin: random() * 9, size: 0.4 + random() ** 2 * 1.3}));
    return {d, side, phase, upper, hand, debris};
  });

  // 3. Streaks of fire that rise from the tracks and become the body
  const wisps = buildTongues(WISPS * TAIL, uniforms);
  group.add(wisps);
  const wispList = Array.from({length: WISPS}, (_, index) => ({start: from - 0.5 + (index / WISPS) * 3, across: (index % 3 - 1) * 3.3, behind: random() * 40 - 6, d: random() * 60, turn: random() * 6.3}));

  // 4. The road it bites off: blocks that fall where the bite passes
  const chunkShape = new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.45, 1);
  const chunks = new THREE.InstancedMesh(chunkShape, new THREE.MeshStandardMaterial({color: 0x2a2126, roughness: 0.6, metalness: 0.3, emissive: 0x7a1c02, emissiveIntensity: 0.55, flatShading: true}), CHUNKS);
  chunks.frustumCulled = false;
  group.add(chunks);
  const goneAt = (t) => headAt(t) + 1.5;
  const chunkList = [];
  const [first, last] = [goneAt(from + long * 0.3), goneAt(from + long * 0.66)];
  for (let index = 0; index < CHUNKS; index += 1) {
    const s = first + ((last - first) * index) / CHUNKS;
    let when = from + long * 0.3;
    while (when < to && goneAt(when) < s) when += 1 / 30;
    chunkList.push({s, t: when, across: (random() - 0.5) * 13, size: 0.6 + random() * 1.2, spin: random() * 6, throw_: random()});
  }
  const holder = new THREE.Object3D();
  const smoke = buildSmoke(90, 0x3a1c18);
  group.add(smoke);

  const [one, two, three, side, over, root, tip, joint] = Array.from({length: 8}, () => new THREE.Vector3());
  const basis = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  const readSection = (d, t) => {
    spine(d, t, one);
    spine(d + 1, t, two);
    three.subVectors(one, two).normalize();                        // towards the head
    side.crossVectors(three, UP).normalize();
    over.crossVectors(side, three);
  };

  function shapeBody(t, grown) {
    for (let ring = 0; ring < RINGS; ring += 1) {
      const d = (ring / (RINGS - 1)) * LENGTH;
      readSection(d, t);
      const radius = radiusAt(d) * clamp(grown * 1.6 - (d / LENGTH) * 0.6) + 0.001;
      for (let step = 0; step <= ROUND; step += 1) {
        const turn = (step / ROUND) * Math.PI * 2;
        const [cos, sin] = [Math.cos(turn - Math.PI), Math.sin(turn - Math.PI)];
        const at = (ring * (ROUND + 1) + step) * 3;
        const lumps = 1 + 0.07 * Math.sin(d * 2.3 + turn * 3) * Math.sin(turn * 5 - d * 1.1) + (sin > 0.85 ? 0.16 * Math.abs(Math.sin(d * 1.5)) : 0);
        const reach = radius * lumps * (sin < -0.3 ? 0.84 : 1);
        spots[at] = one.x + (side.x * cos + over.x * sin) * reach;
        spots[at + 1] = one.y + (side.y * cos + over.y * sin) * reach;
        spots[at + 2] = one.z + (side.z * cos + over.z * sin) * reach;
      }
    }
    bodyShape.attributes.position.needsUpdate = true;
    bodyShape.computeVertexNormals();
  }

  // The flames stand on the skin and stream back towards the tail; the mane and the whiskers come off the head
  function shapeTongues(t, grown) {
    tongueList.forEach((tongue, index) => {
      readSection(tongue.d, t);
      const radius = radiusAt(tongue.d);
      const flicker = 0.75 + 0.35 * Math.sin(t * 13 + tongue.seed * 40);
      root.copy(one).addScaledVector(side, Math.cos(tongue.turn) * radius * 0.92).addScaledVector(over, Math.sin(tongue.turn) * radius * 0.92);
      // The riders' seat on its neck stays clear
      const isSeat = tongue.d > 6 && tongue.d < 19 && Math.sin(tongue.turn) > 0.6;
      const length = tongue.long * (0.7 + radius * 0.8) * flicker * clamp(grown * 1.6 - (tongue.d / LENGTH) * 0.6) * (isSeat ? 0.15 : 1);
      tip.copy(root).addScaledVector(three, -length * 1.25).addScaledVector(side, Math.cos(tongue.turn) * length * 0.55).addScaledVector(over, Math.sin(tongue.turn) * length * 0.55 + length * 0.2);
      tongues.put(index, root, tip, length * 0.55, tongue.seed);
    });
    head.group.updateMatrixWorld();
    const size = head.group.scale.x;
    maneList.forEach((tongue, number) => {
      const index = TONGUES - MANE + number;
      const isWhisker = number < 60;
      if (isWhisker) {
        // Two long whiskers from the snout, each a chain of flames that waves
        const half = number % 2 ? 1 : -1;
        const along = Math.floor(number / 2) / 30;
        const place = (u, into) => into.set(half * (0.55 + Math.sin(u * 2.6) * 2.6 + Math.sin(u * 9 - t * 9) * u * 0.6), 0.35 + Math.sin(u * 7 - t * 7 + half) * u * 1.1, 3.9 - u * 7.5);
        place(along, root).applyMatrix4(head.group.matrixWorld);
        place(along + 0.09, tip).applyMatrix4(head.group.matrixWorld);
        tongues.put(index, root, tip, (0.42 - along * 0.3) * size, tongue.seed);
        return;
      }
      const sway = Math.sin(t * 11 + tongue.seed * 50) * 0.35;
      root.set(tongue.x, tongue.y, tongue.z).applyMatrix4(head.group.matrixWorld);
      tip.set(tongue.x * (1.5 + sway * 0.4), tongue.y + (tongue.y - 0.3) * 0.5 + 0.6 + sway, tongue.z - tongue.long * (0.8 + beatPower(t) * 0.4)).applyMatrix4(head.group.matrixWorld);
      tongues.put(index, root, tip, (0.8 + tongue.seed * 0.7) * size * clamp(grown * 2 - 0.6), tongue.seed);
    });
    tongues.done();
  }

  // A claw holds its place on the wall while the body runs past, then snatches the next one and tears bricks out
  function shapeLegs(t, grown) {
    const speed = Math.max(12, (headAt(t + 0.1) - headAt(t - 0.1)) / 0.2);
    legList.forEach((leg, number) => {
      const run = (headAt(t) - leg.d) / GRIP + leg.phase;
      const hold = Math.floor(run);
      const reach = smooth(0.68, 1, run - hold);
      const gripAt = (hold - leg.phase + 0.5 + reach) * GRIP;
      const shown = grown > 0.75 && climbAt(t) < 6;
      leg.upper.visible = leg.hand.visible = shown;
      const age = (run - hold) * GRIP / speed;
      const holdS = (hold - leg.phase + 0.5) * GRIP;
      leg.debris.forEach((brick, index) => {
        const slot = number * BRICKS + index;
        if (!shown || age > 1.4) holder.scale.setScalar(0);
        else {
          course.place(holdS + brick.along * age, leg.side * (WALL - brick.out * age), 6.5 + brick.up * age - 9 * age * age, holder.position);
          holder.scale.setScalar(brick.size);
          holder.rotation.set(age * brick.spin, age * 5, brick.spin);
        }
        holder.updateMatrix();
        bricks.setMatrixAt(slot, holder.matrix);
      });
      if (!shown) return;
      readSection(leg.d, t);
      // `side` points to the body's left of its travel; a leg starts on the flank that faces its wall
      course.frame(headAt(t) - leg.d, frame);
      root.copy(one).addScaledVector(frame.right, leg.side * radiusAt(leg.d) * 0.8).addScaledVector(over, -radiusAt(leg.d) * 0.25);
      course.place(gripAt, leg.side * (WALL - 0.9 - Math.sin(reach * Math.PI) * 4), 6.5 + Math.sin(reach * Math.PI) * 2.5, tip);
      joint.lerpVectors(root, tip, 0.48).addScaledVector(frame.up, 3.2).addScaledVector(frame.ahead, -2.2);
      leg.upper.set(root, joint, tip);
      course.frame(gripAt, frame);
      one.copy(frame.right).multiplyScalar(leg.side);
      two.crossVectors(one, frame.up);
      leg.hand.position.copy(tip);
      leg.hand.quaternion.setFromRotationMatrix(basis.makeBasis(one, frame.up, two));
    });
    bricks.instanceMatrix.needsUpdate = true;
  }

  const pose = (number, t, state) => {
    const u = shareOf(t);
    const carried = smooth(0.66, 0.8, u);
    if (carried <= 0) return;
    const d = 9 + [3.6, 0, 7][number];
    spine(d, t, one);
    spine(d - 1.5, t, two);
    three.subVectors(two, one).normalize();
    side.crossVectors(UP, three).normalize();
    over.crossVectors(three, side);
    one.addScaledVector(over, radiusAt(d) * 1.04).addScaledVector(side, (number - 1) * 0.5);
    state.spot.lerp(one, carried);
    state.spot.y += Math.sin(carried * Math.PI) * 5;
    const onBack = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(side, over, three));
    state.quaternion.slerp(onBack, carried);
    state.power = 1;
    state.pose = {...state.pose, shift: state.pose.shift * (1 - carried), kneeOut: 0, tuck: mix(state.pose.tuck, 0.3, carried), stand: 0.6 * Math.sin(carried * Math.PI), back: 0};
  };

  const beats = pulseList.filter((pulse) => pulse.t >= from && pulse.t < to).map((pulse) => pulse.t);
  const snap = (share) => beats.reduce((best, beat) => (Math.abs(beat - (from + long * share)) < Math.abs(best - (from + long * share)) ? beat : best), from + long * share);
  const cuts = [[from, "rise"], [snap(0.22), "back"], [snap(0.35), "maw"], [snap(0.47), "claw"], [snap(0.58), "above"], [snap(0.68), "take"], [snap(0.82), "crown"], [snap(0.92), "sky"]];
  const look_ = course.frame(0);

  const camera = (t, {eye, look, up, middle}) => {
    const [start, name] = cuts.findLast(([at]) => at <= t) ?? cuts[0];
    const since = t - start;
    course.frame(wayAt(t), look_);
    const {ahead, right} = look_;
    const set = (target, base, high, forward, across) => target.copy(base).addScaledVector(UP, high).addScaledVector(ahead, forward).addScaledVector(right, across);
    up.set(0, 1, 0);
    let fov = 58;
    let roll = 0;
    if (name === "rise") {
      // Low over the tracks, close before the place where they leave the road and become a head
      spine(0, t, one);
      set(eye, one, -3.4 + since * 0.5, 11 - since * 0.8, isTall ? 2.5 : 4.5);
      set(look, one, -1.8 + since * 0.45, -2, 0);
      fov = isTall ? 70 : 66;
      roll = 0.09;
    } else if (name === "back") {
      set(eye, middle, 1.0 + since * 0.3, 8.5 - since * 0.6, isTall ? 1.6 : 2.8);
      set(look, middle, 3.6, -10, 0);
      fov = isTall ? 58 : 54;
      roll = 0.07;
    } else if (name === "maw") {
      spine(0, t, one);
      set(eye, one, -1.2 + since * 0.3, 11.5 - since * 1.2, -4.6);
      set(look, one, 0.5, 0, 0);
      fov = 55;
      roll = -0.14;
    } else if (name === "claw") {
      // Close by a claw as it takes hold of a front, the shoulder behind it
      const leg = legList[1];
      const holdS = (Math.floor((headAt(start) - leg.d) / GRIP + leg.phase) + 1.5 - leg.phase) * GRIP;
      course.place(Math.max(holdS, headAt(t) - leg.d - 4) + 9, leg.side * 4.5, 4 + since * 0.4, eye);
      course.place(headAt(t) - leg.d + 2, leg.side * 10, 6.2, look);
      fov = isTall ? 78 : 70;
      roll = 0.12;
    } else if (name === "above") {
      spine(22, t, one);
      set(eye, one, 27 + since * 3, -14, 8);
      set(look, one, -3, 10, 0);
      fov = 62;
    } else if (name === "take") {
      set(eye, middle, 4 - since, -11, -8);
      set(look, middle, 0.8, 4, 0);
      fov = 60;
    } else if (name === "crown") {
      spine(10, t, one);
      set(eye, one, 9 - since * 0.6, 7.5 - since * 2, isTall ? 12 : 10);
      set(look, one, 2, 0, 0);
      fov = 58;
      roll = -0.1;
    } else {
      spine(13, t, one);
      set(eye, one, 6.5 + since * 3, -8 - since * 3, -6.5);
      set(look, one, 0.5, 4, 0);
      fov = 60;
    }
    return {fov, roll};
  };

  return {
    group, mood: MOOD, pose, camera,
    showsRoad: true,
    gone: (t) => (shareOf(t) > 0.3 ? Math.min(goneAt(t), goneAt(from + long * 0.66)) : -1e6),
    shake: (t) => beatPower(t) * 0.11 * smooth(0.2, 0.3, shareOf(t)) * smooth(0.75, 0.65, shareOf(t)),
    flash: (t) => 0.12 * Math.exp(-Math.abs(t - from - long * 0.19) * 5),
    draw(t, now, {beat, camera: lens}) {
      const u = shareOf(t);
      const grown = smooth(0.02, 0.24, u);
      uniforms.now.value = t;
      uniforms.beat.value = beat;
      body.visible = tongues.visible = grown > 0.02;

      // The head, looking along the spine, its jaws wide open on the beat
      spine(0, t, one);
      spine(5, t, two);
      head.group.visible = u > 0.06;
      head.group.position.copy(one);
      head.group.lookAt(three.copy(one).multiplyScalar(2).sub(two));
      head.group.scale.setScalar(1.55 * smooth(0.05, 0.22, u));
      head.jaw.rotation.x = 0.2 + beat * 0.8 + smooth(0.9, 0.96, u) * 0.3;
      if (body.visible) {
        shapeBody(t, grown);
        shapeTongues(t, grown);
      }
      shapeLegs(t, grown);
      for (const {light, d} of lights) {
        spine(d, t, light.position);
        light.position.y += 1;
        light.intensity = grown * (55 + beat * 60);
      }

      // Each streak is a chain of flames along the way it has come
      const readWisp = (wisp, then, into) => {
        const share = clamp((then - wisp.start) / 1.6);
        course.place(wayAt(wisp.start + 0.8) - wisp.behind, wisp.across, 0.2, into);
        spine(wisp.d, then, two);
        into.lerp(two, share * share);
        const swirl = Math.sin(share * Math.PI) * 3;
        into.x += Math.cos(wisp.turn + share * 9) * swirl;
        into.y += Math.sin(share * Math.PI) * 3 + Math.sin(wisp.turn + share * 9) * swirl * 0.4;
        return share;
      };
      wisps.visible = t < from + 4;
      if (wisps.visible) {
        wispList.forEach((wisp, index) => {
          let share = readWisp(wisp, t, root);
          for (let step = 0; step < TAIL; step += 1) {
            const then = t - (step + 1) * 0.03;
            const next = readWisp(wisp, then, tip);
            const wide = share > 0 && share < 1 ? 1.1 * (1 - step / TAIL) * Math.sin(share * Math.PI) ** 0.4 : 0;
            one.lerpVectors(root, tip, 1.5);
            wisps.put(index * TAIL + step, root, one, wide, (index * 0.37 + step * 0.11) % 1);
            root.copy(tip);
            share = next;
          }
        });
        wisps.done();
      }

      chunkList.forEach((chunk, index) => {
        const age = t - chunk.t;
        if (age < 0 || age > 2.4) { holder.scale.setScalar(0); }
        else {
          course.place(chunk.s, chunk.across * (1 + age * 0.35 * chunk.throw_), -0.4 - age * age * 7 + age * (3 + chunk.throw_ * 7), holder.position);
          holder.scale.setScalar(chunk.size);
          holder.rotation.set(age * chunk.spin, age * 2, chunk.spin);
        }
        holder.updateMatrix();
        chunks.setMatrixAt(index, holder.matrix);
      });
      chunks.instanceMatrix.needsUpdate = true;

      const puffList = [];
      if (u > 0.3 && u < 0.68) for (let index = 0; index < 90; index += 1) {
        const age = (t * 1.3 + index * 0.137) % 1.6;
        course.place(headAt(t - age) + 1 + Math.sin(index * 5) * 3, Math.sin(index * 2.7) * 8, age * 3 - 1, one);
        if (one.distanceTo(lens.position) > 7) puffList.push({x: one.x, y: one.y, z: one.z, size: 1.2 + age * 3, alpha: 0.3 * (1 - age / 1.6), seed: (index * 0.31) % 1});
      }
      smoke.show(puffList);
    },
  };
}
