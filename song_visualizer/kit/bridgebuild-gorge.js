// The gorge of `bridgebuild`: two walls of rock in layers, 90 m apart, waterfalls that turn to mist, a sea of mist below, pines on the ledges, and
// five hours that follow each other. The bridge lies along x at y = 0, the gorge runs along z.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE, V} from "./graffiti-light.js";

const {sin, cos, PI, abs, max, min, pow, floor} = Math;
export const HALF = 45;
const solid = (mesh, throws = true) => { mesh.frustumCulled = false; if (throws) mesh.layers.enable(1); return mesh; };
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
const noise = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 9) * 0.15;

// time, way of the sun, its colour, the light from above and below, the sky, its band at the horizon, the haze, the strength of the sun
const HOURS = [
  [0, [-0.75, 0.3, -0.5], 0x9fb8ff, 0x6a8ad0, 0x40406c, 0x1a3a7c, 0x6a86c4, 0.0032, 0.9],
  [24, [-0.7, 0.34, -0.5], 0xffa070, 0x7c98dc, 0x584868, 0x2c5cb0, 0xf0a898, 0.0028, 1.3],
  [50, [-0.6, 0.5, 0.5], 0xffd4a0, 0x90b4ec, 0x70645c, 0x2f78d0, 0xf8dcb8, 0.0022, 1.45],
  [78, [0.3, 0.85, 0.3], 0xfff0d4, 0xa8c8f4, 0x807260, 0x2470d4, 0xcce4f8, 0.002, 1.5],
  [104, [0.5, 0.55, 0.45], 0xd0d4ff, 0x8090c8, 0x504c70, 0x34488c, 0x98a4d0, 0.0034, 0.95],
  [128, [0.65, 0.5, 0.35], 0xffd898, 0x8ca4e0, 0x68585c, 0x2c62bc, 0xf4cc9c, 0.0024, 1.4],
  [156, [0.75, 0.36, -0.4], 0xffb050, 0x8494dc, 0x645068, 0x3458b0, 0xf8b880, 0.0025, 1.6],
  [180, [0.8, 0.26, -0.45], 0xff8c48, 0x7488d4, 0x5c4870, 0x26429c, 0xf09a80, 0.0028, 1.45],
];
const c0 = new THREE.Color(), c1 = new THREE.Color();
/** Gives the light the hour of the song's second `t`. */
export function setGorgeHour(light, t) {
  let n = 1; while (n < HOURS.length - 1 && HOURS[n][0] < t) n += 1;
  const a = HOURS[n - 1], b = HOURS[n], s = min(1, max(0, (t - a[0]) / (b[0] - a[0]))), u = s * s * (3 - 2 * s), blend = (to, k) => to.copy(c0.set(a[k]).lerp(c1.set(b[k]), u));
  light.uSunWay.value.set(...a[1].map((one, k) => one + (b[1][k] - one) * u)).normalize(); blend(light.uSunCol.value, 2); blend(light.uAirTop.value, 3); blend(light.uAirLow.value, 4); blend(light.uSkyTop.value, 5); blend(light.uSkyBand.value, 6);
  light.uHaze.value = a[7] + (b[7] - a[7]) * u; light.uSunPower.value = a[8] + (b[8] - a[8]) * u;
}

/** How far a wall stands back from x = 45 at a height and a place along the gorge: steps of hard and soft layers, buttresses, and a ledge at the bridge. */
export function backOf(y, z, side) {
  const own = side * 37, step = y / 7 + 0.9 * fbm(z * 0.02, own), layer = floor(step), in_ = step - layer, hard = hash(layer, own);
  let back = 5 * hard + 1.6 * pow(in_, 3) + 12 * (fbm(z * 0.03 + own, y * 0.012) - 0.4) + 2.2 * fbm(z * 0.16, y * 0.3 + own) - 0.17 * min(0, y + 6) * 0.2 + max(0, y) * 0.42;
  const near = Math.exp(-z * z / 160), foot = 1 / (1 + Math.exp(-(y + 0.6) * 5)); back = back * (1 - near) + near * (foot > 0.5 ? 13 + 3 * hard : 0.4 + 0.8 * hard);
  return back;
}

/** The gorge winds: far up and far down it turns aside, so that each look along it ends on a wall. */
export const bendOf = (z) => Math.sign(z) * pow(max(0, abs(z) - 90) / 100, 2) * 34;

function buildWall(light, side) {
  const along = 380, up = 150, place = [], index = [];
  for (let j = 0; j <= up; j += 1) for (let i = 0; i <= along; i += 1) { const w = (i / along) * 2 - 1, z = 380 * w * (0.18 + 0.82 * w * w), y = -85 + 140 * (j / up); place.push(side * (HALF + backOf(y, z, side)) + bendOf(z), y, z); if (i < along && j < up) { const p = j * (along + 1) + i; if (side > 0) index.push(p, p + 1, p + along + 1, p + 1, p + along + 2, p + along + 1); else index.push(p, p + along + 1, p + 1, p + 1, p + along + 1, p + along + 2); } }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); geometry.setIndex(index); geometry.computeVertexNormals();
  return solid(new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: light, side: THREE.DoubleSide, vertexShader: "varying vec3 vAt, vNormal_; void main() { vAt = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_;
      void main() { SHADOW_PASS vec3 p = vAt, n = normalize(vNormal_), view = normalize(cameraPosition - p); if (dot(n, view) < 0.0) n = -n;
        float bend = 3.0 * fbm(p * 0.045), band = (p.y + bend) * 0.62, id = floor(band), in_ = fract(band), r = hash(vec3(id, 3.0, 1.0)), fine = fbm(vec3(p.x * 0.5, p.y * 3.2, p.z * 0.5));
        vec3 red = vec3(0.46, 0.15, 0.09), ochre = vec3(0.72, 0.42, 0.17), violet = vec3(0.3, 0.16, 0.3), rose = vec3(0.66, 0.33, 0.27); vec3 c = r < 0.3 ? red : r < 0.55 ? ochre : r < 0.78 ? violet : rose; float r2 = hash(vec3(id + 1.0, 3.0, 1.0)); vec3 next = r2 < 0.3 ? red : r2 < 0.55 ? ochre : r2 < 0.78 ? violet : rose; c = mix(c, next, smoothstep(0.8, 1.0, in_));
        float crack = smoothstep(0.1, 0.0, abs(noise(vec3(p.z * 0.55, p.y * 0.1, p.x * 0.55)) - 0.5)) * 0.6, seam = smoothstep(0.1, 0.0, in_) * 0.55; c *= 0.62 + 0.75 * fine; c *= 1.0 - max(crack, seam);
        float h = 0.5 * fine - 0.5 * crack - 0.4 * seam; vec3 sx = dFdx(p), sy = dFdy(p), a = cross(sy, n), b = cross(n, sx); float det = dot(sx, a); n = normalize(abs(det) * n - 0.55 * sign(det) * (dFdx(h) * a + dFdy(h) * b) * smoothstep(160.0, 20.0, length(cameraPosition - p)));
        // grass and moss lie on what is flat, water has blackened the rock in long runs
        float flat_ = smoothstep(0.45, 0.75, normalize(vNormal_).y * sign(dot(vNormal_, vec3(0.0, 1.0, 0.0)))); vec3 grass = mix(vec3(0.1, 0.2, 0.06), vec3(0.38, 0.4, 0.12), noise(p * 2.6)); c = mix(c, grass * (0.7 + 0.6 * noise(p * 9.0)), flat_ * smoothstep(0.3, 0.55, noise(p * 0.3 + 4.0) + 0.2)); c *= 1.0 - 0.45 * smoothstep(0.62, 0.75, noise(vec3(p.z * 0.35, p.y * 0.02, 7.0))) * (1.0 - flat_);
        gl_FragColor = vec4(hazed(lit(c, n, p, view, 0.85, 0.06), p), 1.0); }`})));
}

const FALLS = [[1, -30, 24, 3.2], [-1, 34, 20, 2.6], [1, 62, 34, 4.5], [-1, -58, 30, 4], [-1, -118, 38, 6], [1, -140, 36, 7]];
function buildFalls(light) {
  const place = [], uv = [], index = [], own = [];
  FALLS.forEach(([side, z, top, wide], n) => { const from = place.length / 3, rows = 60, most = backOf(top, z, side); let least = most;
    // it falls clear of every step below its lip, in one curve
    for (let j = 0; j <= rows; j += 1) least = min(least, backOf(top - (top + 80) * (j / rows), z, side));
    for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= 8; i += 1) { const s = j / rows, y = top - (top + 80) * s, w = (i / 8 - 0.5) * wide * (1 + 1.6 * s), out = 0.6 + 3 * pow(s, 0.6), back = least + (most - least) * pow(max(0, 1 - s * 6), 2); place.push(side * (HALF + back - out) + bendOf(z), y, z + w); uv.push(i / 8, s); own.push(n * 7.3); if (i < 8 && j < rows) { const p = from + j * 9 + i; index.push(p, p + 1, p + 9, p + 1, p + 10, p + 9); } } });
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geometry.setAttribute("aOwn", new THREE.Float32BufferAttribute(own, 1)); geometry.setIndex(index);
  const mesh = solid(new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: light, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: "attribute float aOwn; varying vec3 vAt; varying vec2 vUv; varying float vOwn; void main() { vAt = position; vUv = uv; vOwn = aOwn; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt; varying vec2 vUv; varying float vOwn; void main() { float fall = vUv.y * 26.0 - uT * (1.6 + 1.2 * vUv.y), strands = noise(vec3(vUv.x * 13.0 + vOwn, fall * 0.35, vOwn)), veil = fbm(vec3(vUv.x * 5.0, fall * 0.16, vOwn + 4.0)), side = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
      float a = side * smoothstep(0.25, 0.7, strands * 0.6 + veil * 0.7) * (1.0 - smoothstep(0.55, 1.0, vUv.y)) * mix(0.95, 0.5, vUv.y); vec3 c = mix(uAirTop * 0.9, vec3(1.0), 0.25) * (0.55 + 0.4 * strands) + uSunCol * uSunPower * 0.28 * strands; gl_FragColor = vec4(hazed(c, vAt), a); }`})), false);
  mesh.renderOrder = 2; return mesh;
}

// The sea of mist: sheets one over the other, each thinner than the one below, that drift; the lowest is closed
function buildMist(light) {
  const count = 9, geometry = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(260, 560, 1, 1).rotateX(-PI / 2); geometry.setAttribute("position", plane.attributes.position); geometry.setIndex(plane.index);
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({length: count}, (_, n) => n / (count - 1))), 1)); geometry.instanceCount = count;
  const uniforms = {...light, uRise: {value: 0}, uGlow: {value: V()}, uGlowAt: {value: V()}}, mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "attribute float aLevel; uniform float uRise; varying vec3 vAt; varying float vLevel; void main() { vLevel = aLevel; vAt = vec3(position.x, -64.0 + 26.0 * aLevel + uRise, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform vec3 uGlow, uGlowAt; varying vec3 vAt; varying float vLevel;
      void main() { vec2 q = vAt.xz * 0.022 + vec2(uT * 0.012 * (1.0 + vLevel), uT * 0.03); float a = fbm(vec3(q, vLevel * 3.0 + uT * 0.02)), b = fbm(vec3(q + normalize(uSunWay.xz) * 0.12, vLevel * 3.0 + uT * 0.02)); float thick = smoothstep(0.3 + 0.36 * vLevel, 0.62 + 0.3 * vLevel, a); thick = vLevel < 0.01 ? 1.0 : thick * 0.75;
        float facing = smoothstep(0.0, 0.12, abs(normalize(cameraPosition - vAt).y)); vec3 c = mix(uAirTop * 0.62, uSkyBand, 0.35 + 0.3 * vLevel) + uSunCol * uSunPower * clamp(0.16 + (a - b) * 2.4, 0.0, 0.6); vec3 way = vAt - uGlowAt; c += uGlow * exp(-dot(way, way) * 0.0016); gl_FragColor = vec4(hazed(c, vAt), thick * facing); }`}));
  mesh.frustumCulled = false; mesh.renderOrder = 1; return Object.assign(mesh, {uniforms});
}

// Pines: a trunk and seven skirts of needles, each tree its own height, on the ledges and the rims
function buildPines(light, random) {
  const place = [], kind = [], index = [], ring = (y, r, k, m = 14) => { for (let i = 0; i <= m; i += 1) { const a = (i / m) * PI * 2, spike = 1 + (k > 0.5 ? 0.22 * (i % 2 ? 1 : -1) : 0); place.push(cos(a) * r * spike, y - (k > 0.5 ? 0.02 * (i % 2) : 0), sin(a) * r * spike); kind.push(k); } }, tie = (m = 14) => { const p = place.length / 3 - 2 * (m + 1); for (let i = 0; i < m; i += 1) index.push(p + i, p + i + m + 1, p + i + 1, p + i + 1, p + i + m + 1, p + i + m + 2); };
  ring(0, 0.022, 0); ring(0.9, 0.006, 0); tie(); for (let n = 0; n < 7; n += 1) { const y = 0.12 + n * 0.122, r = 0.2 * (1 - n / 7.6); ring(y, r, 1); ring(y + 0.19, r * 0.12, 1); tie(); }
  const geometry = new THREE.InstancedBufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1)); geometry.setIndex(index);
  const spots = [], turns = []; let tries = 0;
  while (spots.length < 520 * 4 && tries < 60000) { tries += 1; const side = random() < 0.5 ? -1 : 1, w = random() * 2 - 1, z = 200 * w * (0.2 + 0.8 * abs(w)), y = -45 + 98 * random(), here = backOf(y, z, side), over = backOf(y + 0.9, z, side); if (over - here < 1.1 || (abs(z) < 16 && y > -5 && y < 12)) continue; spots.push(side * (HALF + here + 0.5 * (over - here)) + bendOf(z), y + 0.25, z, 3 + 6 * random()); turns.push(random() * 6.28, random()); }
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spots), 4)); geometry.setAttribute("aTurn", new THREE.InstancedBufferAttribute(new Float32Array(turns), 2)); geometry.instanceCount = turns.length / 2;
  return solid(new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: light, side: THREE.DoubleSide, vertexShader: "uniform float uT; attribute float aKind; attribute vec4 aSpot; attribute vec2 aTurn; varying vec3 vAt, vOwn, vOut; varying float vKind, vTone; void main() { float c = cos(aTurn.x), s = sin(aTurn.x); vec3 p = position; p.xz = mat2(c, s, -s, c) * p.xz; vOwn = p; vOut = vec3(p.x, 0.12, p.z); p.x += 0.035 * p.y * p.y * sin(uT * 1.3 + aSpot.z * 0.2 + aTurn.x); vAt = aSpot.xyz + p * aSpot.w; vKind = aKind; vTone = aTurn.y; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vOwn, vOut; varying float vKind, vTone; void main() { if (vKind > 0.5 && noise(vec3(atan(vOwn.z, vOwn.x) * 16.0, vOwn.y * 60.0, vTone * 9.0)) < 0.3) discard; SHADOW_PASS vec3 n = normalize(vOut), view = normalize(cameraPosition - vAt), c = vKind < 0.5 ? vec3(0.2, 0.11, 0.07) : mix(vec3(0.05, 0.15, 0.09), vec3(0.2, 0.3, 0.1), vTone * 0.6 + 0.4 * noise(vOwn * 30.0)); c *= 0.5 + 2.2 * length(vOwn.xz); gl_FragColor = vec4(hazed(lit(c, n, vAt, view, 0.8, 0.05), vAt), 1.0); }`})));
}

function buildSky(light) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(390, 48, 32), new THREE.ShaderMaterial({uniforms: light, side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vWay; void main() { vec3 d = normalize(vWay), c = skyIn(d); float sun = max(dot(d, uSunWay), 0.0); c += uSunCol * uSunPower * (pow(sun, 1400.0) * 5.0 + pow(sun, 40.0) * 0.22); vec2 p = d.xz / (abs(d.y) + 0.22); float a = fbm(vec3(p * 1.3 + uT * 0.01, 2.0)) , b = fbm(vec3(p * 1.3 + uT * 0.01 + uSunWay.xz * 0.2, 2.0)), long_ = fbm(vec3(p.x * 0.7, p.y * 3.4, 8.0));
      vec3 cloud = mix(uAirTop * 0.75, uSkyBand, 0.45) + uSunCol * uSunPower * clamp(0.1 + (a - b) * 2.6, 0.0, 0.7); c = mix(c, cloud, smoothstep(0.46, 0.7, a * 0.7 + long_ * 0.35) * smoothstep(-0.02, 0.16, d.y) * 0.9); gl_FragColor = vec4(c, 1.0); }`}));
  mesh.frustumCulled = false; mesh.renderOrder = -5; return mesh;
}

/** The whole gorge; `mist` can rise and take a glow from below. */
export function buildGorge(light, random) {
  const group = new THREE.Group(), mist = buildMist(light); group.add(buildSky(light), buildWall(light, -1), buildWall(light, 1), buildFalls(light), buildPines(light, random), mist);
  return Object.assign(group, {mist: mist.uniforms});
}
