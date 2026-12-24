// What lives in the water palace: koi as calm shadows, water lilies on long stems, a drowned lamp that still burns, falling ink, a moon that
// is in no sky, the thin falls between the flights, and one guest at a time: a frog, a paper boat, a white peacock, a towel.
// Each thing has `show(t, at)` where it moves; its feet or its underside are at y 0.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {NOISE} from "./waterstairs-glsl.js";

const paint = (colour, extra = {}) => new THREE.MeshStandardMaterial({color: colour, roughness: 0.5, ...extra});
const tube = (points, radius, segments = 24, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, sides);

// A tube whose thickness changes along it: a neck, a leg
function taper(points, radii, segments = 32, sides = 14) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geometry = new THREE.TubeGeometry(curve, segments, 1, sides);
  const position = geometry.attributes.position;
  const centre = new THREE.Vector3(), point = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring += 1) {
    curve.getPointAt(ring / segments, centre);
    const place = (ring / segments) * (radii.length - 1), low = Math.min(Math.floor(place), radii.length - 2);
    const radius = THREE.MathUtils.lerp(radii[low], radii[low + 1], place - low);
    for (let k = 0; k <= sides; k += 1) {
      const index = ring * (sides + 1) + k;
      point.fromBufferAttribute(position, index).sub(centre).multiplyScalar(radius).add(centre);
      position.setXYZ(index, point.x, point.y, point.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const one = new THREE.Mesh(geometry, material);
  one.position.set(x, y, z);
  return one;
};

export function buildKoi(random) {
  const group = new THREE.Group();
  const uniforms = {uTime: {value: 0}, uPhase: {value: 0}};
  const body = new THREE.SphereGeometry(1, 36, 18);
  const position = body.attributes.position;
  const colours = new Float32Array(position.count * 3);
  const colour = new THREE.Color();
  for (let index = 0; index < position.count; index += 1) {
    let x = position.getX(index), y = position.getY(index), z = position.getZ(index);
    const share = (x + 1) / 2;                                   // 0 tail, 1 nose
    const girth = Math.pow(Math.sin(Math.PI * Math.min(0.97, share * 0.82 + 0.1)), 0.9) * (0.35 + 0.65 * share);
    const r = Math.hypot(y, z) || 1;
    y = (y / r) * girth * 0.1;
    z = (z / r) * girth * 0.14 * Math.min(1, r * 1.6);
    x *= 0.42;
    position.setXYZ(index, x, y, z);
    const spot = Math.sin(x * 19 + 2) * Math.sin(z * 31 + x * 7) + Math.sin(x * 9 - 1);
    colour.set(spot > 0.55 ? 0xd4561c : spot < -0.8 ? 0x14181a : 0x3f5250);
    colours.set([colour.r, colour.g, colour.b], index * 3);
  }
  body.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  body.computeVertexNormals();
  const fin = (points) => {
    const shape = new THREE.Shape();                      // soft edged: each side bellies out to the next tip
    shape.moveTo(...points[0]);
    for (let k = 1; k <= points.length; k += 1) {
      const [from, to] = [points[k - 1], points[k % points.length]];
      shape.quadraticCurveTo((from[0] + to[0]) / 2 - (to[1] - from[1]) * 0.22, (from[1] + to[1]) / 2 + (to[0] - from[0]) * 0.22, ...to);
    }
    const geometry = new THREE.ShapeGeometry(shape, 8).rotateX(Math.PI / 2);
    const tint = new Float32Array(geometry.attributes.position.count * 3).map((_, k) => [0.35, 0.22, 0.14][k % 3]);
    geometry.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    return geometry.toNonIndexed();
  };
  const all = mergeGeometries([body.toNonIndexed(), fin([[-0.38, 0], [-0.64, 0.17], [-0.56, 0.02], [-0.64, -0.17]]), fin([[0.13, 0.09], [0.0, 0.26], [-0.02, 0.1]]),
                               fin([[0.13, -0.09], [-0.02, -0.1], [0.0, -0.26]])]);
  const material = paint(0xffffff, {vertexColors: true, side: THREE.DoubleSide, roughness: 0.35});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime, uPhase;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.z += sin(uTime * 4.2 + uPhase + position.x * 7.0) * 0.07 * smoothstep(0.3, -0.6, position.x);");
  };
  material.customProgramCacheKey = () => "waterstairs-koi";
  group.add(new THREE.Mesh(all, material));
  uniforms.uPhase.value = random() * 6;
  group.show = (t) => { uniforms.uTime.value = t; };
  return group;
}

export function buildLily(random) {
  const group = new THREE.Group();
  const leaf = paint(0x2f7a4a, {roughness: 0.3, side: THREE.DoubleSide});
  const vein = paint(0x74a85c, {roughness: 0.4});
  for (const [x, z, size] of [[-0.55, 0.05, 0.3], [0.1, -0.12, 0.22], [0.62, 0.1, 0.26]]) {
    const pad = new THREE.CircleGeometry(size, 40, 0.35, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2);
    const position = pad.attributes.position;
    for (let k = 1; k < position.count; k += 1) position.setY(k, 0.025 * Math.sin(Math.atan2(position.getZ(k), position.getX(k)) * 5));
    pad.computeVertexNormals();
    const turn = random() * 6;
    const one = mesh(pad, leaf, x, 0.012, z);
    one.rotation.y = turn;
    group.add(one);
    for (let k = 0; k < 7; k += 1) {
      const angle = turn + 0.6 + k * 0.82;
      group.add(mesh(tube([[x, 0.018, z], [x + Math.cos(angle) * size * 0.9, 0.022, z - Math.sin(angle) * size * 0.9]], 0.005, 4, 4), vein));
    }
    group.add(mesh(tube([[x, 0, z], [x + 0.12, -0.5, z + 0.08], [x - 0.08, -1.1, z - 0.05], [x + 0.05, -1.7, z]], 0.012, 30, 6), vein));
  }
  const petal = new THREE.SphereGeometry(0.12, 16, 8).scale(0.42, 0.16, 1).translate(0, 0, 0.1);
  const white = paint(0xf4eef0, {emissive: 0x3a2a30, roughness: 0.35});
  for (const [count, tilt, size] of [[9, 0.25, 1], [7, 0.7, 0.78], [5, 1.1, 0.55]]) {
    for (let k = 0; k < count; k += 1) {
      const one = mesh(petal, white, -0.55, 0.06, 0.05);
      one.rotation.set(-tilt, (k / count) * 6.283 + tilt, 0, "YXZ");
      one.scale.setScalar(size);
      group.add(one);
    }
  }
  group.add(mesh(new THREE.SphereGeometry(0.035, 12, 8), paint(0xffc24a, {emissive: 0x7a5200}), -0.55, 0.1, 0.05));
  return group;
}

export function buildLamp() {
  const group = new THREE.Group();
  const brass = paint(0x9a7a3a, {metalness: 0.85, roughness: 0.32});
  const glass = new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.6, 0.45)});
  group.add(mesh(new THREE.LatheGeometry([[0.001, 0], [0.15, 0], [0.16, 0.035], [0.08, 0.06], [0.09, 0.09]].map((p) => new THREE.Vector2(...p)), 24), brass));
  group.add(mesh(new THREE.SphereGeometry(0.11, 24, 16).scale(0.85, 1.2, 0.85), glass, 0, 0.2, 0));
  group.add(mesh(new THREE.LatheGeometry([[0.1, 0.3], [0.13, 0.33], [0.06, 0.39], [0.02, 0.44], [0.001, 0.45]].map((p) => new THREE.Vector2(...p)), 24), brass));
  for (let k = 0; k < 6; k += 1) {
    const x = Math.cos(k * 1.047) * 0.11, z = Math.sin(k * 1.047) * 0.11;
    group.add(mesh(tube([[x * 0.7, 0.07, z * 0.7], [x, 0.2, z], [x * 0.75, 0.32, z * 0.75]], 0.008, 10, 5), brass));
  }
  group.add(mesh(new THREE.TorusGeometry(0.05, 0.01, 8, 20), brass, 0, 0.48, 0));
  return group;
}

// Ink let into the water: soft dark clouds that sink and curl
export function buildInk(random) {
  const count = 900;
  const seed = new Float32Array(count * 3);
  for (let k = 0; k < count * 3; k += 1) seed[k] = random();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seed, 3));
  const uniforms = {uTime: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; varying float vAlpha;
      void main() {
        float age = fract(position.x + uTime * 0.09);
        float arm = floor(position.y * 5.0);
        float curl = arm * 1.7 + age * 5.0 + position.z * 1.2;
        vec3 p = vec3(cos(curl) * age * 0.34 + (arm - 2.0) * 0.3, 0.09 - age * age * 1.3, sin(curl) * age * 0.18);
        p += (vec3(position.z, position.y, fract(position.y * 7.0)) - 0.5) * age * 0.16;
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        vAlpha = 0.34 * smoothstep(0.0, 0.08, age) * (1.0 - age);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((26.0 + age * 90.0) / -seen.z, 1.0, 60.0);
      }`,
    fragmentShader: `varying float vAlpha; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(0.04, 0.02, 0.14, vAlpha * smoothstep(1.0, 0.1, d)); }`});
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.show = (t) => { uniforms.uTime.value = t; };
  return points;
}

export function buildMoon() {
  const material = new THREE.ShaderMaterial({uniforms: {},
    vertexShader: "varying vec3 vP, vN; void main() { vP = position; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP, vN; ${NOISE}
      void main() { float sea = smoothstep(0.42, 0.62, fbm3(vP * 11.0)); float lit = 0.55 + 0.45 * max(dot(normalize(vN), normalize(vec3(-0.5, 0.4, 0.7))), 0.0);
        gl_FragColor = vec4(mix(vec3(0.95, 0.94, 0.84), vec3(0.42, 0.46, 0.55), sea) * lit, 1.0); }`});
  return mesh(new THREE.SphereGeometry(0.2, 40, 24).scale(1, 0.42, 1), material);
}

export function buildFrog() {
  const group = new THREE.Group();
  const skin = paint(0x4f9a35, {roughness: 0.28});
  const belly = paint(0xd9d794, {roughness: 0.35});
  const dark = paint(0x2c5a20, {roughness: 0.3});
  const body = new THREE.SphereGeometry(1, 48, 32);
  const p = body.attributes.position;
  for (let k = 0; k < p.count; k += 1) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const front = Math.max(0, x);
    p.setXYZ(k, x * 0.2, y * (y > 0 ? 0.11 - 0.025 * front : 0.075) + 0.012 * Math.max(0, y) * Math.sin(x * 9), z * 0.13 * (1 - 0.28 * front * front));
  }
  body.computeVertexNormals();
  const trunk = mesh(body, skin, 0, 0.14, 0);
  trunk.rotation.z = 0.3;
  group.add(trunk);
  group.add(mesh(new THREE.SphereGeometry(0.09, 24, 16).scale(1.2, 0.75, 1.15), belly, 0.09, 0.12, 0));
  const gold = paint(0xe8b21c, {roughness: 0.12, emissive: 0x3a2600});
  for (const side of [1, -1]) {
    group.add(mesh(new THREE.SphereGeometry(0.05, 20, 14), skin, 0.13, 0.245, side * 0.07));
    group.add(mesh(new THREE.SphereGeometry(0.035, 20, 14), gold, 0.15, 0.258, side * 0.088));
    group.add(mesh(new THREE.SphereGeometry(0.018, 12, 8).scale(1, 0.55, 1), paint(0x060604, {roughness: 0.05}), 0.168, 0.262, side * 0.108));
    group.add(mesh(taper([[-0.1, 0.11, side * 0.09], [0.06, 0.13, side * 0.2], [0.02, 0.09, side * 0.23]], [0.062, 0.05, 0.026]), skin));
    group.add(mesh(taper([[0.02, 0.09, side * 0.23], [-0.13, 0.03, side * 0.2], [0.02, 0.014, side * 0.24]], [0.027, 0.022, 0.012]), dark));
    group.add(mesh(taper([[0.09, 0.12, side * 0.09], [0.13, 0.06, side * 0.14], [0.17, 0.012, side * 0.13]], [0.035, 0.022, 0.015]), skin));
    for (let toe = -1; toe <= 1; toe += 1) {
      group.add(mesh(tube([[0.02, 0.014, side * 0.24], [0.11, 0.008, side * (0.26 + toe * 0.05)]], 0.008, 4, 5), skin));
      group.add(mesh(tube([[0.17, 0.012, side * 0.13], [0.22, 0.007, side * (0.13 + toe * 0.035)]], 0.007, 4, 5), skin));
      group.add(mesh(new THREE.SphereGeometry(0.012, 8, 6), skin, 0.22, 0.008, side * (0.13 + toe * 0.035)));
      group.add(mesh(new THREE.SphereGeometry(0.013, 8, 6), skin, 0.11, 0.01, side * (0.26 + toe * 0.05)));
    }
  }
  const throat = mesh(new THREE.SphereGeometry(0.055, 20, 14), belly, 0.16, 0.14, 0);
  group.add(throat);
  group.show = (t, at) => { throat.scale.setScalar(0.85 + 0.45 * at.kick); };
  return group;
}

export function buildBoat() {
  const group = new THREE.Group();
  const white = paint(0xf6f0e2, {roughness: 0.85, side: THREE.DoubleSide, flatShading: true, emissive: 0x2a2824});
  const face = (...points) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
    geometry.computeVertexNormals();
    group.add(mesh(geometry, white));
  };
  const nose = [0.42, 0.2, 0], tail = [-0.42, 0.2, 0], keelA = [0.2, 0.0, 0], keelB = [-0.2, 0.0, 0];
  for (const side of [1, -1]) {
    const rimA = [0.16, 0.14, side * 0.15], rimB = [-0.16, 0.14, side * 0.15];
    face(keelA, nose, rimA); face(keelA, rimA, rimB); face(keelA, rimB, keelB); face(keelB, rimB, tail);
    face([0.22, 0.13, side * 0.05], [-0.22, 0.13, side * 0.05], [0.0, 0.46, 0]);
  }
  return group;
}

export function buildPeacock(random) {
  const group = new THREE.Group();
  const white = paint(0xf4f2ea, {roughness: 0.55, emissive: 0x1d1f22});
  const vane = paint(0xfbfaf5, {roughness: 0.6, side: THREE.DoubleSide, emissive: 0x2a2c30});
  const horn = paint(0xc9b592, {roughness: 0.3});
  const body = mesh(taper([[-0.3, 0.44, 0], [-0.1, 0.42, 0], [0.12, 0.45, 0], [0.24, 0.54, 0]], [0.02, 0.15, 0.14, 0.06], 32, 24), white);
  group.add(body);
  group.add(mesh(taper([[0.16, 0.48, 0], [0.31, 0.62, 0], [0.27, 0.8, 0], [0.31, 0.93, 0]], [0.085, 0.045, 0.028, 0.03]), white));
  group.add(mesh(new THREE.SphereGeometry(0.048, 24, 16).scale(1.3, 0.95, 0.85), white, 0.335, 0.95, 0));
  group.add(mesh(taper([[0.38, 0.95, 0], [0.45, 0.925, 0]], [0.022, 0.001], 8, 8), horn));
  for (const side of [1, -1]) group.add(mesh(new THREE.SphereGeometry(0.009, 8, 6), paint(0x101014, {roughness: 0.1}), 0.36, 0.962, side * 0.038));
  for (let k = -3; k <= 3; k += 1) {
    group.add(mesh(tube([[0.32, 0.98, 0], [0.3 - Math.abs(k) * 0.006, 1.07 - Math.abs(k) * 0.006, k * 0.022]], 0.003, 4, 4), white));
    group.add(mesh(new THREE.SphereGeometry(0.011, 8, 6), white, 0.3 - Math.abs(k) * 0.006, 1.075 - Math.abs(k) * 0.006, k * 0.022));
  }
  // one feather: a pointed vane with a round eye of lace near its end
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.quadraticCurveTo(0.028, -0.55, 0.055, -0.82);
  outline.quadraticCurveTo(0.075, -0.98, 0, -1.04);
  outline.quadraticCurveTo(-0.075, -0.98, -0.055, -0.82);
  outline.quadraticCurveTo(-0.028, -0.55, 0, 0);
  const feather = new THREE.ShapeGeometry(outline, 10);
  const eye = new THREE.TorusGeometry(0.027, 0.006, 6, 20).translate(0, -0.89, 0.006);
  for (let k = 0; k < 46; k += 1) {
    const holder = new THREE.Group();
    const across = (random() - 0.5) * 2, long = 0.55 + random() * 0.5;
    holder.add(mesh(feather, vane), mesh(eye, white), mesh(tube([[0, 0, 0.004], [0, -0.95, 0.004]], 0.0035, 3, 4), white));
    holder.position.set(-0.24 - random() * 0.04, 0.47 - k * 0.0022, across * 0.06);
    holder.rotation.set(-across * 0.2, -1.571 + across * 0.45, 0, "YXZ");
    holder.rotateX(-0.42 + random() * 0.12);
    holder.scale.setScalar(long * 1.15);
    group.add(holder);
  }
  for (let k = 0; k < 40; k += 1) {                  // the folded wings and the small feathers of the back
    const side = k % 2 ? 1 : -1, row = Math.floor(k / 2);
    const one = mesh(feather, vane, 0.1 - (row % 7) * 0.045, 0.53 - Math.floor(row / 7) * 0.05, side * (0.125 + Math.floor(row / 7) * 0.008));
    one.rotation.set(0, 0, -1.25 - random() * 0.2);
    one.scale.set(0.75, 0.17 + random() * 0.08, 1);
    group.add(one);
  }
  for (const side of [1, -1]) {
    group.add(mesh(taper([[0.0, 0.34, side * 0.06], [0.04, 0.18, side * 0.065], [0.0, 0.02, side * 0.065]], [0.022, 0.012, 0.01], 12, 8), horn));
    for (const toe of [-1, 0, 1]) group.add(mesh(tube([[0, 0.02, side * 0.065], [0.08, 0.006, side * 0.065 + toe * 0.04]], 0.007, 4, 5), horn));
  }
  return group;
}

// A towel left on a step: cloth that lies on the tread and hangs over its front edge in folds
export function buildTowel() {
  const geometry = new THREE.PlaneGeometry(0.72, 1.3, 40, 60);
  const p = geometry.attributes.position;
  const colours = new Float32Array(p.count * 3);
  const colour = new THREE.Color();
  for (let k = 0; k < p.count; k += 1) {
    const u = p.getX(k), along = 0.65 - p.getY(k);
    const over = Math.max(0, along - 0.6);
    const bend = Math.min(1, over / 0.12);
    const fold = 0.052 * Math.sin(u * 17 + along * 3) * (0.3 + over * 1.4) + 0.024 * Math.sin(u * 7 - along * 11) + 0.012 * Math.sin(u * 41 + along * 23);
    const z = Math.min(along, 0.6) - 0.21 + 0.06 * bend;
    p.setXYZ(k, u * (1 - over * 0.12), 0.04 + Math.abs(fold) * (1 - bend) - Math.max(0, over - 0.05) * bend, z + fold * bend);
    const stripe = (along > 0.95 && along < 1.02) || (along > 1.08 && along < 1.12) || (along > 0.12 && along < 0.16);
    colour.set(stripe ? 0x1f6f78 : 0xe9a07c);
    colours.set([colour.r, colour.g, colour.b], k * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const material = paint(0xffffff, {vertexColors: true, roughness: 0.96, side: THREE.DoubleSide});
  const group = new THREE.Group();
  group.add(mesh(geometry, material));
  return group;
}

// Thin falls between the flights. Each hangs from a place and swells with a band of its own
export function buildFalls(capacity, shared) {
  const geometry = new THREE.CylinderGeometry(1, 1.25, 1, 20, 24, true).translate(0, -0.5, 0);
  const data = new Float32Array(capacity * 2);
  geometry.setAttribute("aData", new THREE.InstancedBufferAttribute(data, 2));
  const material = new THREE.ShaderMaterial({uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aData; uniform float uTime, uReach; varying vec2 vUv; varying float vBand, vSeed, vFacing, vNear;
      void main() {
        vUv = uv; vBand = aData.x; vSeed = aData.y;
        vec3 p = position;
        float fallen = -p.y;
        p.xz *= 1.0 + 0.45 * sin(fallen * 23.0 - uTime * 9.0 + aData.y * 30.0) * fallen;
        vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vFacing = abs(dot(normalize(mat3(modelMatrix * instanceMatrix) * vec3(normal.x, 0.0, normal.z)), normalize(cameraPosition - world.xyz)));
        vNear = 1.0 - smoothstep(uReach * 0.68, uReach * 1.12, length(world.xyz - cameraPosition));
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSun, uHorizon; varying vec2 vUv; varying float vBand, vSeed, vFacing, vNear; ${NOISE}
      void main() {
        float fallen = 1.0 - vUv.y;
        float thread = noise3(vec3(vUv.x * 26.0, fallen * 7.0 - uTime * 5.5, vSeed * 40.0));
        float bead = noise3(vec3(vUv.x * 14.0, fallen * 34.0 - uTime * 19.0, vSeed * 17.0));
        float light = smoothstep(0.45, 0.85, thread) * 0.55 + smoothstep(0.62, 0.9, bead) * 0.7 + 0.08 + 0.7 * pow(1.0 - vFacing, 3.0);
        float fade = smoothstep(0.0, 0.03, fallen) * smoothstep(1.0, 0.65, fallen);
        gl_FragColor = vec4(mix(uHorizon, uSun, 0.35) * light * fade * (0.07 + 0.36 * vBand * vBand) * vNear, 1.0);
      }`});
  const falls = new THREE.InstancedMesh(geometry, material, capacity);
  falls.frustumCulled = false;
  const dummy = new THREE.Object3D();
  let count = 0;
  falls.start = () => { count = 0; };
  falls.add = (x, y, z, radius, length, band, seed) => {
    if (count >= capacity) return;
    dummy.position.set(x, y, z);
    dummy.scale.set(radius, length, radius);
    dummy.updateMatrix();
    falls.setMatrixAt(count, dummy.matrix);
    data.set([band, seed], count * 2);
    count += 1;
  };
  falls.finish = () => {
    falls.count = count;
    falls.instanceMatrix.needsUpdate = true;
    geometry.attributes.aData.needsUpdate = true;
  };
  return falls;
}
