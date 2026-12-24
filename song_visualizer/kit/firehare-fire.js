// The fire that runs after the hare: flames on the boards, embers that rise, the wall of smoke, the prints of its paws. Everything stands on
// fixed spots of the world and lives by how long ago the fire passed them, so any moment can be drawn alone.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./firehare-coat.js";

// quads that face the eye, `count` of them, their numbers in `aSeed`
function buildCards(count, attributes, random) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const seed = new Float32Array(count * 4);
  for (let n = 0; n < seed.length; n += 1) seed[n] = random();
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  for (const [name, size] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * size), size));
  geometry.instanceCount = count;
  return geometry;
}
const addMesh = (group, geometry, material, order) => {
  const mesh = geometry.isPoints ? geometry : new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  group.add(mesh);
  return mesh;
};

const FLAMES = 300, FLAME_STEP = 0.115, SMOKES = 54, SMOKE_STEP = 1.7, EMBERS = 5200;

export function buildFire(light, shared, random) {
  const group = new THREE.Group();
  const own = {uHeight: {value: 1}, uSmoke: {value: 1}, uEmbers: {value: 1}, uWide: {value: 1.1}, uFire: {value: 1}, uSize: {value: 1080}, uDeck: {value: 0}, uGrow: {value: 1}};
  const uniforms = {...light, ...shared, ...own};

  // 1. flames: each a tongue of its own on its own spot, as high as its band of the song
  const flames = addMesh(group, buildCards(FLAMES, {aSpot: 1}, random), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aSeed; attribute float aSpot; uniform float uFront, uPace, uHeight, uWide, uDeck, uTime, uKick, uGrow; uniform float uBands[64];
      varying vec2 vUv; varying float vLife, vSeed, vFar; varying vec3 vAt;
      void main() {
        float age = (uFront - aSpot) / uPace + aSeed.y * 0.25;
        vLife = smoothstep(0.0, 0.5, age) * (1.0 - smoothstep(1.4 + aSeed.z * 2.6, 3.4 + aSeed.z * 2.6, age));
        int band = int(mod(floor(aSpot * 1.7), 64.0));
        float high = (0.35 + 0.95 * aSeed.x * aSeed.x + uBands[band] * 1.5) * uHeight * vLife * (0.85 + 0.3 * uKick), wide = (0.42 + 0.5 * aSeed.w) * (0.55 + 0.45 * uHeight) * uGrow;
        float side = (aSeed.z * 2.0 - 1.0) * uWide;
        vec3 foot = vec3(aSpot, uDeck - 0.12 - max(0.0, age - 1.8) * 0.9, side);
        vec3 toEye = cameraPosition - foot; vec3 across = normalize(vec3(toEye.z, 0.0, -toEye.x) + 1e-5);
        vUv = vec2(position.x * 2.0, position.y); vSeed = aSeed.x * 31.0 + aSeed.w * 17.0;
        vAt = foot + across * position.x * wide * 1.9 + vec3(0.0, position.y * high * 1.35 * uGrow, 0.0);
        vAt.x -= position.y * position.y * high * 0.35;                       // the hare's wind draws it along
        vFar = distance(cameraPosition, foot);
        gl_Position = vLife < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} uniform float uTime, uFire; varying vec2 vUv; varying float vLife, vSeed, vFar; varying vec3 vAt;
      void main() {
        float y = vUv.y, t = uTime * 1.9 + vSeed;
        float bend = (noise(vec3(vSeed, y * 2.1 - t * 1.3, 0.0)) - 0.5) * 1.15 * y + (noise(vec3(vSeed + 7.0, y * 5.5 - t * 2.4, 1.0)) - 0.5) * 0.5 * y;
        float x = vUv.x + bend;
        float wide = 0.62 * pow(max(1.0 - y, 0.0), 0.75) * (0.45 + 1.1 * sqrt(max(y, 0.0)) * (1.0 - y)) * 1.5;
        float body = 1.0 - smoothstep(0.0, 1.0, abs(x) / max(wide, 0.001));
        float torn = fbm(vec3(x * 3.2 + vSeed, y * 3.4 - t * 2.1, t * 0.4));
        float flame = clamp(body * 1.5 - torn * (0.55 + y * 1.5) + 0.12, 0.0, 1.0);
        float lick = smoothstep(0.03, 0.4, flame), core = smoothstep(0.42, 0.95, flame);
        vec3 colour = vec3(1.0, 0.13, 0.015) * lick * 0.55 + vec3(1.0, 0.42, 0.06) * smoothstep(0.2, 0.62, flame) * 0.75 + vec3(1.0, 0.78, 0.4) * core * 0.55;
        // blue where the gas leaves the wood, before it glows
        float foot = smoothstep(0.2, 0.0, y) * smoothstep(0.0, 0.05, y) * body;
        colour = mix(colour, vec3(0.08, 0.2, 1.0) * body * 0.7, foot * 0.75);
        colour *= smoothstep(0.0, 0.06, y) * smoothstep(1.0, 0.82, abs(vUv.x)) * smoothstep(0.25, 1.4, vFar);
        gl_FragColor = vec4(colour * vLife * uFire * exp(-vFar * 0.006), 1.0);
      }`}), 6);

  // 2. smoke: large soft bodies lit from below by the fire, one behind the other to a wall
  const smoke = addMesh(group, buildCards(SMOKES, {aSpot: 1}, random), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aSeed; attribute float aSpot; uniform float uFront, uPace, uTime, uDeck, uSmoke, uGrow; varying vec2 vUv; varying float vAge, vSeed, vShow; varying vec3 vAt, vAcross;
      void main() {
        vAge = (uFront - aSpot) / uPace - 0.5 - aSeed.x * 0.5;
        float size = (1.6 + sqrt(max(vAge, 0.0)) * 3.6 * (0.7 + aSeed.y * 0.6)) * uGrow;
        vec3 middle = vec3(aSpot - vAge * 0.3, uDeck + 0.4 + vAge * (1.3 + aSeed.z * 1.1) * uGrow, (aSeed.w * 2.0 - 1.0) * (0.7 + vAge * 0.75));
        vec3 toEye = normalize(cameraPosition - middle); vec3 across = normalize(vec3(toEye.z, 0.0, -toEye.x) + 1e-5), up = cross(toEye, across);
        vUv = vec2(position.x * 2.0, position.y * 2.0 - 1.0); vSeed = aSeed.x * 19.0;
        vAt = middle + across * position.x * size * 1.25 + up * (position.y - 0.5) * size; vAcross = across;
        vShow = smoothstep(0.0, 0.7, vAge) * (1.0 - smoothstep(5.0, 8.5, vAge)) * uSmoke * smoothstep(1.2, 5.0, distance(cameraPosition, middle) - size * 0.35);
        gl_Position = vShow < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec2 vUv; varying float vAge, vSeed, vShow; varying vec3 vAt, vAcross;
      void main() {
        float r = length(vUv);
        vec3 p = vec3(vUv * 1.25, vSeed) + vec3(0.0, -uTime * 0.18, uTime * 0.07);
        float puff = fbm(p * 1.6 + fbm(p * 2.2) * 0.9);
        float thick = smoothstep(1.0, 0.25, r + (puff - 0.5) * 1.05);
        float side = fbm(p * 1.6 + vec3(0.17, 0.2, 0.0) + fbm(p * 2.2) * 0.9) - puff;               // which way each billow faces
        vec3 grey = mix(vec3(0.05, 0.045, 0.05), vec3(0.19, 0.18, 0.2), puff);
        vec3 colour = grey * (uSkyCol * 1.6 + uKeyCol * (0.35 + max(side * 4.0, -0.3)));
        float low = smoothstep(0.7, -0.9, vUv.y) * exp(-vAge * 0.32);
        colour += uFireCol * vec3(1.0, 0.75, 0.6) * low * (0.16 + max(-side * 3.2, 0.0) * 0.8) * (0.8 + 0.4 * uKick);
        gl_FragColor = vec4(hazed(colour, vAt), thick * vShow * 0.62);
      }`}), 5);

  // 3. embers that leave the boards and climb
  const list = new Float32Array(EMBERS * 3), more = new Float32Array(EMBERS * 4);
  for (let n = 0; n < EMBERS; n += 1) { list.set([random(), random(), random()], n * 3); more.set([random(), random(), random(), random()], n * 4); }
  const points = new THREE.BufferGeometry();
  points.setAttribute("position", new THREE.BufferAttribute(list, 3));
  points.setAttribute("aSeed", new THREE.BufferAttribute(more, 4));
  const embers = new THREE.Points(points, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aSeed; uniform float uFront, uPace, uTime, uDeck, uWide, uEmbers, uSize, uKick, uGrow; varying vec3 vColour;
      void main() {
        float reach = 46.0, spot = uFront - mod(uFront - position.x * reach, reach);        // a fixed spot of the world, used again once it lies far behind
        float age = (uFront - spot) / uPace, life = 1.1 + aSeed.x * 2.4, wait = aSeed.y * 2.0, now = age - wait;
        float share = now / life;
        vec3 at = vec3(spot, uDeck, (position.y * 2.0 - 1.0) * uWide);
        float turn = aSeed.z * 6.28 + now * (2.0 + aSeed.w * 4.0);
        at += vec3(cos(turn) * 0.22 * now - now * 0.5, (1.4 + aSeed.w * 2.6) * now * uGrow, sin(turn) * 0.26 * now + (position.y - 0.5) * now * 1.3);
        vec4 seen = viewMatrix * vec4(at, 1.0);
        bool alive = now > 0.0 && share < 1.0 && position.z < uEmbers && -seen.z > 0.35;
        float shine = alive ? pow(1.0 - share, 1.3) * (0.5 + 0.5 * sin(uTime * (9.0 + aSeed.x * 14.0) + aSeed.y * 40.0)) : 0.0;
        vColour = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.22), 1.0 - share) * shine * (1.3 + uKick);
        gl_Position = alive ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = clamp((0.012 + aSeed.w * 0.022) * uGrow * uSize / -seen.z, 1.2, uSize * 0.012);
      }`,
    fragmentShader: `varying vec3 vColour; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vColour * (smoothstep(1.0, 0.0, r) + smoothstep(0.45, 0.0, r) * 1.6), 1.0); }`}));
  addMesh(group, Object.assign(embers, {}), null, 7);
  // `addMesh` made a mesh of the points' holder: points are already a thing to draw
  group.remove(group.children.at(-1));
  embers.frustumCulled = false;
  embers.renderOrder = 7;
  group.add(embers);

  return Object.assign(group, {own, flames, smoke, embers, put(front) {
    const flameSpot = flames.geometry.attributes.aSpot, first = Math.floor(front / FLAME_STEP) - FLAMES + 1;
    // each spot keeps its own card, whatever moment is drawn
    for (let n = 0; n < FLAMES; n += 1) { const spot = first + n; flameSpot.array[((spot % FLAMES) + FLAMES) % FLAMES] = spot * FLAME_STEP; }
    flameSpot.needsUpdate = true;
    const smokeSpot = smoke.geometry.attributes.aSpot, last = Math.floor(front / SMOKE_STEP) - SMOKES + 1;
    for (let n = 0; n < SMOKES; n += 1) { const spot = last + n; smokeSpot.array[((spot % SMOKES) + SMOKES) % SMOKES] = spot * SMOKE_STEP; }
    smokeSpot.needsUpdate = true;
  }});
}

// The glow each paw leaves, and the sparks it strikes: `stepList` holds {t, x, z, fore, force} of the whole song
export function buildPrints(light, shared, stepList, random) {
  const group = new THREE.Group(), count = stepList.length;
  const geometry = buildCards(count, {aStep: 4}, random);
  stepList.forEach((step, n) => geometry.attributes.aStep.array.set([step.t, step.x, step.z, step.fore ? 1 : 0], n * 4));
  const uniforms = {...light, ...shared, uDeck: {value: 0}, uPrints: {value: 1}, uSize: {value: 1080}};
  const prints = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: `attribute vec4 aSeed, aStep; uniform float uTime, uDeck; varying vec2 vUv; varying float vAge, vFore, vSeed;
      void main() {
        vAge = uTime - aStep.x; vFore = aStep.w; vSeed = aSeed.x * 40.0;
        float size = mix(0.34, 0.2, aStep.w);
        vUv = vec2(position.x * 2.0, position.y * 2.0 - 1.0);
        vec3 at = vec3(aStep.y + vUv.x * size, uDeck + 0.045, aStep.z + vUv.y * size * 0.62);
        gl_Position = vAge < 0.0 || vAge > 5.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} uniform float uPrints; varying vec2 vUv; varying float vAge, vFore, vSeed;
      float pad(vec2 p, vec2 at, vec2 size) { return smoothstep(1.0, 0.45, length((p - at) / size)); }
      void main() {
        vec2 p = vUv;                                                     // four toes and a sole, the hind ones long
        float shape = pad(p, vec2(mix(-0.2, -0.05, vFore), 0.0), vec2(mix(0.42, 0.2, vFore), 0.24));
        for (int k = 0; k < 4; k++) shape = max(shape, pad(p, vec2(0.34 + (k == 1 || k == 2 ? 0.12 : 0.0), (float(k) - 1.5) * 0.24), vec2(0.17, 0.11)));
        float eaten = noise(vec3(p * 5.0, vSeed));
        float spread = smoothstep(0.15 + vAge * 0.6, 0.0, abs(length(p) - vAge * 0.55 - eaten * 0.22)) * smoothstep(0.1, 0.5, vAge) * (1.0 - smoothstep(0.7, 1.0, length(p)));
        float hot = exp(-vAge * 1.1) + 0.35;
        vec3 colour = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.3), exp(-vAge * 2.0)) * shape * hot * 2.6 + vec3(1.0, 0.35, 0.06) * spread * 1.2;
        gl_FragColor = vec4(colour * uPrints * smoothstep(5.0, 2.5, vAge), 1.0);
      }`}));
  prints.frustumCulled = false;
  prints.renderOrder = 4;

  const each = 26, spots = new Float32Array(count * each * 3), fly = new Float32Array(count * each * 4);
  stepList.forEach((step, n) => {
    for (let k = 0; k < each; k += 1) {
      const at = n * each + k, turn = random() * Math.PI * 2, out = random();
      spots.set([step.x, step.t, step.z], at * 3);
      fly.set([-1.2 - random() * 4.5 * step.force, 0.8 + random() * 3.2 * step.force, Math.sin(turn) * (0.3 + out * 1.5), 0.25 + random() * 0.6], at * 4);
    }
  });
  const points = new THREE.BufferGeometry();
  points.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  points.setAttribute("aFly", new THREE.BufferAttribute(fly, 4));
  const sparks = new THREE.Points(points, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aFly; uniform float uTime, uDeck, uSize, uPrints; varying vec3 vColour;
      void main() {
        float age = uTime - position.y - 0.02, share = age / aFly.w;
        vec3 at = vec3(position.x, uDeck + 0.03, position.z) + aFly.xyz * (1.0 - exp(-age * 2.4)) / 2.4 - vec3(0.0, 3.4 * age * age, 0.0);
        at.y = max(at.y, uDeck + 0.02);
        vec4 seen = viewMatrix * vec4(at, 1.0);
        bool alive = age > 0.0 && share < 1.0 && -seen.z > 0.3;
        vColour = mix(vec3(1.0, 0.25, 0.03), vec3(1.0, 0.8, 0.45), 1.0 - share) * (1.0 - share) * 2.4 * uPrints;
        gl_Position = alive ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = clamp(0.021 * uSize / -seen.z, 1.2, uSize * 0.01);
      }`,
    fragmentShader: `varying vec3 vColour; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vColour * (smoothstep(1.0, 0.0, r) * 0.7 + smoothstep(0.5, 0.0, r) * 1.4), 1.0); }`}));
  sparks.frustumCulled = false;
  sparks.renderOrder = 7;
  group.add(prints, sparks);
  return Object.assign(group, {uniforms});
}
