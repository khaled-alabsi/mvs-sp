// The great moments of `ram` and his small company: a thousand walls in a row that keep his shape as a hole, the breath from his nose, the bird that
// rides on his horn, the snail that watches from the wall.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./ram-light.js";
import {GLSL_WALL, WALLS} from "./ram-walls.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), {sin, cos} = Math;
export const GAP = 4.4, CARDS = 90;
const KINDS = ["stone", "tiles", "brick", "ice", "gingerbread", "books", "hedge", "clocks", "glass", "tin", "hay"];

/** A row of thin walls, `GAP` metres apart. `set(front, from, speed)`: how far his horns are, the first card that is drawn, how fast he runs. */
export function buildRow(light, own) {
  const group = new THREE.Group(), numbers = new THREE.InstancedBufferAttribute(new Float32Array(CARDS).map((_, n) => n), 1), sizes = KINDS.map((name) => V(...WALLS[name].size)), kinds = KINDS.map((name) => WALLS[name].kind);
  const uniforms = {...light, ...own, uFront: {value: 0}, uFrom: {value: 0}, uSpeed: {value: 10}, uSizes: {value: sizes}, uKinds: {value: kinds}, uDusts: {value: KINDS.map((name) => new THREE.Color(WALLS[name].dust))}};
  const card = new THREE.InstancedBufferGeometry(), plain = new THREE.BoxGeometry(13, 5.4, 0.34).translate(0, 2.7, 0);
  card.index = plain.index; card.setAttribute("position", plain.attributes.position); card.setAttribute("normal", plain.attributes.normal); card.setAttribute("aCard", numbers); card.instanceCount = CARDS;
  const GLSL_CARD = `uniform float uFront, uFrom, uSpeed; float cardZ(float n) { return (floor(uFrom / ${GAP.toFixed(1)}) + n) * ${GAP.toFixed(1)}; }`;
  const cards = new THREE.Mesh(card, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_CARD} attribute float aCard; varying vec3 vAt, vNormal_; varying float vNumber, vAge; void main() { float z = cardZ(aCard); vNumber = floor(uFrom / ${GAP.toFixed(1)}) + aCard; vAge = (uFront - z) / uSpeed; vAt = position + vec3(0.0, 0.0, z); vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uEven, uFront, uBands[64]; uniform vec3 uSizes[${KINDS.length}]; uniform float uKinds[${KINDS.length}]; ${GLSL_WALL} varying vec3 vAt, vNormal_; varying float vNumber, vAge;
      // his shape from the front: body, neck and head, the two curled horns, four legs
      float shapeOf(vec2 p) { p.x = abs(p.x); float body = length((p - vec2(0.0, 1.0)) * vec2(1.0, 0.8)) - 0.42, head = length((p - vec2(0.0, 1.35)) * vec2(1.0, 0.75)) - 0.27, horn = length(p - vec2(0.33, 1.42)) - 0.3, leg = max(abs(p.x - 0.2) - 0.12, abs(p.y - 0.35) - 0.4); return min(min(body, head), min(horn, leg)); }
      // the number arrives a hair beside a whole one: rounded, or two kinds of wall flicker in one card
      void main() { float number = floor(vNumber + 0.5); int k = int(mod(number, ${KINDS.length.toFixed(1)}) + 0.5); vec3 cell = uSizes[k], half_ = cell * 0.5; vec2 p = vAt.xy; float row = floor(p.y / cell.y); p.x += mod(row, 2.0) * cell.x * 0.5; vec2 at = floor(p / cell.xy); vec3 q = vec3(p - (at + 0.5) * cell.xy, -half_.z); vec4 seed = vec4(hash(vec3(at, number)), hash(vec3(at, number + 7.0)), hash(vec3(at, number + 13.0)), 0.5);
        float jag = 0.16 * (seed.x - 0.4) + 0.07 * noise(vec3(vAt.xy * 7.0, number)), hole = shapeOf(vAt.xy) - 0.1 - jag * smoothstep(0.0, 0.05, vAge) - max((uFront - vAt.z) - 1.5, 0.0) * 0.62 * (0.7 + 0.6 * seed.y); if (vAge > 0.0 && hole < 0.0) discard;
        // when the eye runs before him, a wall builds itself stone by stone once the eye has passed it
        if (cameraPosition.z > uFront && seed.z > smoothstep(0.5, 2.3, cameraPosition.z - vAt.z) + step(cameraPosition.z + 0.1, vAt.z)) discard;
        SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt), tone, own_; if (dot(n, view) < 0.0) n = -n; vec3 keep = n; if (abs(n.z) > 0.5) n = vec3(0.0, 0.0, -1.0); float rough, shine; wallOf(int(uKinds[k] + 0.5), q, half_, seed, vAt, n, tone, rough, shine, own_, true); if (keep.z > 0.5) n.z = -n.z;
        vec2 edge = half_.xy - abs(q.xy); tone *= 0.45 + 0.55 * smoothstep(0.0, 0.025, min(edge.x, edge.y)); if (vAge > 0.0) tone *= 0.5 + 0.5 * smoothstep(0.0, 0.16, hole);
        // the row answers the song: each wall lights up with a band of its own
        float band = uBands[int(mod(number * 3.0, 64.0) + 0.5)]; vec3 c = lit(tone, n, vAt, view, rough, shine) + own_ + tone * band * 0.35; gl_FragColor = vec4(hazed(c, vAt), 1.0); }`}));
  // what flies from the last eight walls
  const COUNT = 1400, shards = new THREE.InstancedBufferGeometry(), piece = new THREE.BoxGeometry(1, 0.7, 0.5, 1, 1, 1), seed = new Float32Array(COUNT * 4), more = new Float32Array(COUNT * 4); let next = 7; const random = () => { next = (next * 16807) % 2147483647; return next / 2147483647; };
  for (let n = 0; n < COUNT * 4; n += 1) { seed[n] = random(); more[n] = random(); }
  shards.index = piece.index; shards.setAttribute("position", piece.attributes.position); shards.setAttribute("normal", piece.attributes.normal); shards.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4)); shards.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 4)); shards.instanceCount = COUNT;
  const flying = new THREE.Mesh(shards, new THREE.ShaderMaterial({uniforms,
    vertexShader: `${GLSL_CARD} uniform vec3 uDusts[${KINDS.length}]; attribute vec4 aSeed, aMore; varying vec3 vAt, vNormal_, vTone; void main() { float last = floor(uFront / ${GAP.toFixed(1)}), back = floor(aSeed.x * 8.0), number = last - back, z = number * ${GAP.toFixed(1)}, t = max((uFront - z) / uSpeed - 0.01 * aSeed.y, 0.0); float a = aSeed.z * 6.28318, r = sqrt(aSeed.w); vec3 at = vec3(cos(a) * r * 0.75, 1.05 + sin(a) * r * 0.95, z), v = vec3(cos(a) * (1.5 + 5.0 * aMore.x), 1.6 + sin(a) * 3.0 + 3.0 * aMore.y, uSpeed * (0.25 + 0.75 * aMore.z)); at += v * t + vec3(0.0, -4.9 * t * t, 0.0); at.y = max(at.y, 0.06); float s = (8.0 + 20.0 * aMore.w) * t, c = cos(s), d = sin(s); vec3 p = position * (0.07 + 0.22 * aMore.w * aMore.x), n = normal; p.xy = mat2(c, d, -d, c) * p.xy; p.yz = mat2(c, d, -d, c) * p.yz; n.xy = mat2(c, d, -d, c) * n.xy; n.yz = mat2(c, d, -d, c) * n.yz; vAt = at + p * step(0.001, t) * step(0.0, number); vNormal_ = n; vTone = uDusts[int(mod(number, ${KINDS.length.toFixed(1)}))] * (0.35 + 0.6 * aSeed.y); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_, vTone; void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); gl_FragColor = vec4(hazed(lit(vTone, n, vAt, view, 0.6, 0.2), vAt), 1.0); }`}));
  for (const mesh of [cards, flying]) { mesh.frustumCulled = false; mesh.layers.enable(1); group.add(mesh); }
  return Object.assign(group, {set(front, from, speed) { uniforms.uFront.value = front; uniforms.uFrom.value = from; uniforms.uSpeed.value = speed; }});
}

// The breath from his nose: soft balls that leave it on the beat, grow and fade
export function buildBreath(light) {
  const COUNT = 46, geometry = new THREE.InstancedBufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.setAttribute("aNumber", new THREE.InstancedBufferAttribute(new Float32Array(COUNT).map((_, n) => n / COUNT), 1)); geometry.instanceCount = COUNT;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, uNose: {value: V()}, uWay: {value: V(0, -0.2, 1)}, uAge: {value: 0}, uFull: {value: 0}}, transparent: true, depthWrite: false,
    vertexShader: `uniform vec3 uNose, uWay; uniform float uAge; attribute float aNumber; varying vec2 vUv; varying float vAge, vSeed; void main() { float t = max(uAge - aNumber * 0.5, 0.0), a = aNumber * 77.0; vAge = t / 1.5; vSeed = fract(aNumber * 13.7); float go = (1.0 - exp(-t * 3.0)) / 3.0; vec3 at = uNose + (uWay * (1.6 + 0.8 * vSeed) + vec3(sin(a), 0.4 * cos(a * 1.7), cos(a)) * 0.45) * go + vec3(0.0, 0.16 * t, 0.0); vec4 seen = viewMatrix * vec4(at, 1.0); vUv = position.xy; seen.xy += position.xy * (0.05 + 0.34 * go + 0.1 * t) * step(0.0001, t); gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `${GLSL_NOISE} uniform float uFull; uniform vec3 uSunCol; varying vec2 vUv; varying float vAge, vSeed; void main() { if (vAge >= 1.0) discard; float r = length(vUv) + (fbm(vec3(vUv * 1.6 + vSeed * 20.0, vAge * 2.0)) - 0.5) * 0.9; gl_FragColor = vec4(mix(vec3(0.8), uSunCol, 0.4) * 0.8, smoothstep(1.0, 0.0, r) * (1.0 - vAge) * (1.0 - vAge) * 0.075 * uFull); }`}));
  mesh.frustumCulled = false; mesh.renderOrder = 9;
  return Object.assign(mesh, {set(nose, way, age, full) { const {uniforms} = mesh.material; uniforms.uNose.value.copy(nose); uniforms.uWay.value.copy(way); uniforms.uAge.value = age; uniforms.uFull.value = full; mesh.visible = full > 0.01; }});
}

// Small company: each a merged shape in colours of its own
function merge(list) {
  const place = [], normal = [], tint = [];
  for (const [geometry, colour, at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0]] of list) { const flat = (geometry.index ? geometry.toNonIndexed() : geometry).applyMatrix4(new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(...size))), c = new THREE.Color(colour); place.push(...flat.attributes.position.array); normal.push(...flat.attributes.normal.array); for (let n = 0; n < flat.attributes.position.count; n += 1) tint.push(c.r, c.g, c.b); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); geometry.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
  return geometry;
}
const ball = () => new THREE.SphereGeometry(1, 20, 14);
export function buildGuests(light) {
  const material = new THREE.ShaderMaterial({uniforms: light, vertexShader: "attribute vec3 aTint; varying vec3 vAt, vNormal_, vTint, vHome; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; vTint = aTint; vHome = position; gl_Position = projectionMatrix * viewMatrix * at; }", fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_, vTint, vHome; void main() { SHADOW_PASS if (isHidden(vAt)) discard; vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); n = normalize(n + (vec3(noise(vHome * 90.0), noise(vHome * 90.0 + 5.0), noise(vHome * 90.0 + 9.0)) - 0.5) * 0.3); gl_FragColor = vec4(hazed(lit(vTint * (0.75 + 0.4 * noise(vHome * 60.0)), n, vAt, view, 0.5, 0.25), vAt), 1.0); }`});
  const bird = new THREE.Mesh(merge([[ball(), 0x3a6ab0, [0, 0.055, 0], [0.042, 0.045, 0.062]], [ball(), 0xf0a050, [0, 0.045, 0.02], [0.036, 0.036, 0.05]], [ball(), 0x3a6ab0, [0, 0.115, 0.04], [0.033, 0.031, 0.034]], [new THREE.ConeGeometry(0.009, 0.034, 8).rotateX(Math.PI / 2), 0x2a2018, [0, 0.112, 0.086]], [new THREE.BoxGeometry(0.028, 0.006, 0.08), 0x2a4a80, [0, 0.055, -0.085], [1, 1, 1], [0.25, 0, 0]], ...[-1, 1].flatMap((side) => [[ball(), 0x0a0a0a, [side * 0.026, 0.121, 0.056], [0.006, 0.006, 0.006]], [ball(), 0x2a4a80, [side * 0.038, 0.06, -0.012], [0.012, 0.03, 0.055], [0.15, 0, 0]], [new THREE.CylinderGeometry(0.003, 0.003, 0.03, 5), 0x6a4a30, [side * 0.014, 0.008, 0.008]]])]), material);
  const spiral = Array.from({length: 26}, (_, n) => { const a = n * 0.42, r = 0.052 * (1 - n / 30); return [ball(), n % 2 ? 0xa86a34 : 0xd89a54, [0, 0.075 + sin(a) * r * 0.62, -0.005 + cos(a) * r * 0.62], [0.02 + 0.012 * (1 - n / 26) + n * 0.0004, 0.024 * (1 - n / 40), 0.024 * (1 - n / 40)]]; });
  const snail = new THREE.Mesh(merge([[ball(), 0xc8a878, [0, 0.016, 0.01], [0.022, 0.016, 0.09]], [ball(), 0xc8a878, [0, 0.036, 0.082], [0.018, 0.028, 0.022]], ...spiral, ...[-1, 1].flatMap((side) => [[new THREE.CylinderGeometry(0.003, 0.004, 0.05, 6), 0xc8a878, [side * 0.013, 0.078, 0.092], [1, 1, 1], [0.2, 0, side * -0.25]], [ball(), 0x141010, [side * 0.02, 0.102, 0.098], [0.006, 0.006, 0.006]]])]), material);
  for (const mesh of [bird, snail]) { mesh.layers.enable(1); mesh.visible = false; mesh.frustumCulled = false; }
  return {bird, snail};
}
