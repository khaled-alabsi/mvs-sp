// The iron of `bridgebuild`: how it glows and cools, the hammer that swings by itself, the anvil, the bar on it, and the sparks of a blow.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE, V} from "./graffiti-light.js";

const {sin, cos, PI, abs, max, min, pow} = Math, TAU = PI * 2;
const solid = (mesh, more = {}) => { mesh.frustumCulled = false; mesh.layers.enable(1); return Object.assign(mesh, more); };

/** Hot iron. `heat` 1 is white, 0.7 orange, 0.4 cherry red, 0.2 the blue and violet of cooling, 0 blue black. */
export const GLSL_IRON = `
  vec3 glowOf(float heat) { float h = clamp(heat, 0.0, 1.0); return vec3(1.0, 0.16, 0.02) * smoothstep(0.24, 0.55, h) * 1.3 + vec3(1.0, 0.5, 0.08) * smoothstep(0.5, 0.8, h) * 2.2 + vec3(1.0, 0.85, 0.5) * smoothstep(0.76, 1.0, h) * 3.6; }
  vec3 temperOf(float x) { return x < 0.33 ? mix(vec3(0.05, 0.055, 0.075), vec3(0.08, 0.16, 0.46), x / 0.33) : x < 0.66 ? mix(vec3(0.08, 0.16, 0.46), vec3(0.4, 0.12, 0.42), (x - 0.33) / 0.33) : mix(vec3(0.4, 0.12, 0.42), vec3(0.72, 0.46, 0.14), (x - 0.66) / 0.34); }
  // the normal bent by a height \`h\` of which the screen's own steps are known
  vec3 bent(vec3 n, vec3 at, float h) { vec3 sx = dFdx(at), sy = dFdy(at), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }
  vec3 ironAt(vec3 n, vec3 at, vec3 view, vec3 home, float heat, float worn) {
    float scale_ = fbm(home * 9.0), fine = noise(home * 46.0), h = clamp(heat + (scale_ - 0.5) * 0.12, 0.0, 1.0); vec3 base = mix(vec3(0.045, 0.05, 0.065), vec3(0.13, 0.13, 0.15), scale_); base = mix(base, temperOf(clamp((h - 0.03) / 0.22, 0.0, 1.0)), smoothstep(0.03, 0.1, h) * (1.0 - smoothstep(0.25, 0.36, h)) * 0.85);
    base = mix(base, vec3(0.3, 0.31, 0.34), worn); vec3 r = reflect(-view, n); vec3 c = lit(base, n, at, view, mix(0.45, 0.16, worn), mix(0.35, 0.9, worn)) + skyIn(vec3(r.x, abs(r.y), r.z)) * mix(0.05, 0.42, worn) * (0.5 + 0.5 * fine);
    // scale breaks off the glowing iron in dark flakes
    float crust = smoothstep(0.56, 0.62, scale_) * (1.0 - smoothstep(0.7, 0.95, h)); return c * (1.0 - 0.6 * smoothstep(0.3, 0.7, h)) + glowOf(h) * (1.0 - 0.72 * crust) * (0.72 + 0.28 * max(dot(n, view), 0.0)); }`;

const VERTEX = "attribute vec3 aHome; attribute float aPart; varying vec3 vAt, vNormal_, vHome; varying float vPart; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; vHome = aHome; vPart = aPart; gl_Position = projectionMatrix * viewMatrix * at; }";

// A body round an axis: `at(s, a)` gives its place; the normals come from its neighbours
function buildSkin(at, along, round, part) {
  const place = [], normal = [], home = [], parts = [], index = [], e = 1e-3;
  for (let n = 0; n <= along; n += 1) for (let k = 0; k <= round; k += 1) { const s = n / along, a = (k / round) * TAU, P = at(s, a), du = at(min(s + e, 1), a).sub(at(max(s - e, 0), a)), dv = at(s, a + e).sub(at(s, a - e)), N = dv.cross(du).normalize(); if (!(N.length() > 0.5)) N.copy(s < 0.5 ? V(0, -1, 0) : V(0, 1, 0)); place.push(P.x, P.y, P.z); normal.push(N.x, N.y, N.z); home.push(P.x, P.y, P.z); parts.push(part); if (n < along && k < round) { const p = n * (round + 1) + k; index.push(p, p + 1, p + round + 1, p + 1, p + round + 2, p + round + 1); } }
  return {place, normal, home, parts, index};
}
function join(list) {
  const all = {place: [], normal: [], home: [], parts: [], index: []}; for (const one of list) { const from = all.place.length / 3; for (const key of ["place", "normal", "home", "parts"]) for (const value of one[key]) all[key].push(value); for (const value of one.index) all.index.push(value + from); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(all.place, 3)); geometry.setAttribute("normal", new THREE.Float32BufferAttribute(all.normal, 3)); geometry.setAttribute("aHome", new THREE.Float32BufferAttribute(all.home, 3)); geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(all.parts, 1)); geometry.setIndex(all.index); return geometry;
}
const through = (list, s) => { let n = 1; while (n < list.length - 1 && list[n][0] < s) n += 1; const [s0, v0] = list[n - 1], [s1, v1] = list[n], u = min(1, max(0, (s - s0) / (s1 - s0))); return v0 + (v1 - v0) * u * u * (3 - 2 * u); };

/** The sledge, 2 m long: its shaft lies along x from 0 (the hand's end, where it turns) to 1.86, its head stands upright at x = 1.86, the lower face at y = -0.2. */
export function buildHammer(light) {
  const HEAD = [[0, 0.0], [0.004, 0.078], [0.022, 0.092], [0.09, 0.09], [0.13, 0.082], [0.34, 0.079], [0.37, 0.088], [0.63, 0.088], [0.66, 0.079], [0.87, 0.082], [0.91, 0.09], [0.978, 0.092], [0.996, 0.078], [1, 0.0]];
  const head = buildSkin((s, a) => { const r = through(HEAD, s), k = PI / 4, w = ((a % k) + k) % k - k / 2, flat = Math.cos(k / 2) / cos(w), round = pow(abs(s - 0.5) * 2, 6), side = 1 + (flat - 1) * (1 - round) * 1.0; return V(1.86 + cos(a) * r * side, -0.2 + 0.42 * s, sin(a) * r * side); }, 90, 96, 1);
  const shaft = buildSkin((s, a) => { const x = 0.02 + 1.9 * s, swell = 0.021 + 0.007 * pow(1 - s, 6) + 0.003 * sin(s * 5) + 0.006 * pow(s, 9), end = s < 0.012 ? pow(s / 0.012, 0.5) : s > 0.995 ? pow((1 - s) / 0.005, 0.5) : 1; return V(x, sin(a) * swell * 1.35 * end + 0.012 * sin(s * 3.1), cos(a) * swell * end); }, 120, 28, 0);
  const band = buildSkin((s, a) => { const x = 0.12 + 0.34 * s, r = 0.0265 + 0.0035 * abs(sin(s * 48 + a)) , end = s < 0.02 || s > 0.98 ? 0.9 : 1; return V(x, sin(a) * r * 1.35 * end + 0.012 * sin((x / 1.9) * 3.1), cos(a) * r * end); }, 160, 32, 2);
  const uniforms = {...light, uFaceHeat: {value: 0}};
  return solid(new THREE.Mesh(join([head, shaft, band]), new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_IRON} uniform float uFaceHeat; varying vec3 vAt, vNormal_, vHome; varying float vPart;
    void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec3 p = vHome, c;
      if (vPart > 0.5 && vPart < 1.5) {
        vec3 q = p - vec3(1.86, 0.01, 0.0); float dents = 0.0; for (int k = 0; k < 3; k++) { vec3 g = q * (22.0 + 13.0 * float(k)) + float(k) * 5.0, cell = floor(g); float r = hash(cell); dents += smoothstep(0.42, 0.1, length(fract(g) - 0.5)) * step(0.62, r) / (1.0 + float(k)); }
        // a heart stamped into its cheek
        vec2 hh = vec2(q.x, q.y - 0.002) / 0.034; hh.y -= 0.28 * abs(hh.x) - 0.12; float heart = smoothstep(1.0, 0.82, length(hh)) * step(0.02, abs(q.z));
        n = bent(n, vAt, -0.0007 * dents - 0.004 * heart + 0.0002 * fbm(p * 60.0)); float face = smoothstep(0.196, 0.206, abs(q.y)), edge = smoothstep(0.45, 0.75, noise(p * 30.0)) * smoothstep(0.17, 0.2, abs(q.y)); float scratch = smoothstep(0.7, 0.8, noise(vec3(p.x * 420.0, p.y * 60.0 + p.x * 90.0, p.z * 160.0))) * 0.12;
        c = ironAt(n, vAt, view, p * 4.0, uFaceHeat * smoothstep(-0.12, -0.2, q.y) * 0.5, clamp(max(face, 0.55 * edge) + scratch - 0.8 * heart, 0.0, 1.0)); }
      else if (vPart < 0.5) { float ring = fbm(vec3(p.x * 2.2, p.y * 46.0, p.z * 46.0)), dark = smoothstep(0.35, 0.7, noise(vec3(p.x * 6.0, p.y * 30.0, p.z * 30.0))) * smoothstep(1.2, 0.2, p.x); n = bent(n, vAt, 0.0006 * ring); vec3 ash = mix(vec3(0.34, 0.19, 0.08), vec3(0.76, 0.55, 0.32), ring); ash *= 1.0 - 0.45 * dark; ash = mix(ash, vec3(0.1, 0.07, 0.05), smoothstep(1.62, 1.78, p.x) * 0.7); c = lit(ash, n, vAt, view, 0.35, 0.3); }
      else { float wrap = sin(p.x * 141.0 + atan(p.y, p.z)); vec3 skin = mix(vec3(0.16, 0.06, 0.03), vec3(0.36, 0.16, 0.07), noise(p * 40.0)) * (0.65 + 0.35 * smoothstep(-0.9, -0.2, wrap)); c = lit(skin, n, vAt, view, 0.5, 0.25); }
      gl_FragColor = vec4(hazed(c, vAt), 1.0); }`})), {uniforms});
}

/** Where the hammer is between two blows: `p` 0 at a blow, 1 at the next. Gives the angle its shaft is raised. */
export function swingOf(p, high = 1.25) {
  if (p < 0.09) return 0.085 * sin((p / 0.09) * PI);
  if (p < 0.2) return 0.012 * sin(((p - 0.09) / 0.11) * PI);
  if (p < 0.63) { const s = (p - 0.2) / 0.43; return high * s * s * s * (10 - 15 * s + 6 * s * s); }
  if (p < 0.8) return high + 0.045 * sin(((p - 0.63) / 0.17) * PI);
  const s = (p - 0.8) / 0.2; return high * (1 - s * s * (0.35 + 0.65 * s));
}

/** The anvil, its table at y = 0, its horn towards -z. */
export function buildAnvil(light) {
  const uniforms = {...light}, form = [[-0.42, 0.15, 0.17], [-0.36, 0.15, 0.17], [-0.33, 0.12, 0.15], [-0.24, 0.075, 0.1], [-0.17, 0.075, 0.1], [-0.12, 0.1, 0.17], [-0.09, 0.105, 0.25], [-0.005, 0.105, 0.25], [0, 0.1, 0.245]];
  const parts = [], quad = (list) => list, wide = (y, k) => { let n = 1; while (n < form.length - 1 && form[n][0] < y) n += 1; const a = form[n - 1], b = form[n], u = min(1, max(0, (y - a[0]) / (b[0] - a[0]))); return a[k] + (b[k] - a[k]) * u; };
  const square = (a, x, z) => { const m = 9, c = cos(a), s = sin(a), r = 1 / pow(pow(abs(c) / x, m) + pow(abs(s) / z, m), 1 / m); return [c * r, s * r]; };
  parts.push(buildSkin((s, a) => { const y = s < 0.94 ? -0.42 + 0.42 * (s / 0.94) : 0, k = s < 0.94 ? 1 : 1 - (s - 0.94) / 0.06, [x, z] = square(a, wide(y, 1), wide(y, 2)); return V(x * k, y, z * k + 0.02); }, 120, 96, 0));
  parts.push(buildSkin((s, a) => { const r = 0.082 * pow(1 - s, 0.62) * (1 - 0.05 * s) + 0.001; return V(cos(a) * r, -0.075 + sin(a) * r * 0.86 + 0.02 * s, -0.22 - 0.36 * s); }, 50, 40, 0));
  const block = buildSkin((s, a) => { const y = -0.42 - 0.55 * (1 - s), k = s > 0.97 ? (1 - s) / 0.03 : 1, r = (0.31 + 0.02 * sin(a * 3 + 1) + 0.03 * (1 - s)) * max(k, 0.001); return V(cos(a) * r, y, sin(a) * r); }, 40, 60, 1); parts.push(quad(block));
  return solid(new THREE.Mesh(join(parts), new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_IRON} varying vec3 vAt, vNormal_, vHome; varying float vPart;
    void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec3 p = vHome, c;
      if (vPart > 0.5) { float a = atan(p.z, p.x), r = length(p.xz), ring = n.y > 0.7 ? sin(r * 190.0 + 3.0 * noise(p * 9.0)) : 0.0, bark = n.y > 0.7 ? 0.0 : fbm(vec3(a * 5.0, p.y * 3.0, 1.0)); n = bent(n, vAt, 0.02 * bark); c = lit(mix(vec3(0.17, 0.09, 0.045), vec3(0.5, 0.33, 0.18), n.y > 0.7 ? 0.6 + 0.2 * ring : bark), n, vAt, view, 0.8, 0.08); }
      else { float table = smoothstep(-0.012, -0.002, p.y), pits = smoothstep(0.55, 0.8, noise(p * 34.0)); n = bent(n, vAt, 0.0012 * fbm(p * 50.0) - 0.0012 * pits); float edge = smoothstep(0.08, 0.1, abs(p.x)) * smoothstep(-0.03, 0.0, p.y); c = ironAt(n, vAt, view, p * 3.0, 0.0, clamp(table * (0.4 + 0.3 * noise(vec3(p.x * 90.0, 1.0, p.z * 14.0))) + 0.5 * edge, 0.0, 1.0)); }
      gl_FragColor = vec4(hazed(c, vAt), 1.0); }`})));
}

/** The bar on the anvil: `uHeat` how hot, `uFlat` how far the blows have beaten its middle wide. It lies along x. */
export function buildBar(light) {
  const uniforms = {...light, uHeat: {value: 1}, uFlat: {value: 0}}, geometry = join([buildSkin((s, a) => { const x = -0.62 + 1.1 * s, k = s < 0.01 ? s / 0.01 : s > 0.99 ? (1 - s) / 0.01 : 1, m = 6, c = cos(a), z = sin(a), r = 0.021 / pow(pow(abs(c), m) + pow(abs(z), m), 1 / m); return V(x, 0.021 + z * r * max(k, 0.01), c * r * max(k, 0.01)); }, 220, 40, 0)]);
  return solid(new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: "uniform float uFlat; attribute vec3 aHome; varying vec3 vAt, vNormal_, vHome; void main() { vec3 p = position; float w = exp(-p.x * p.x * 60.0) * uFlat; float ripple = 1.0 + 0.12 * uFlat * sin(p.x * 95.0) * exp(-p.x * p.x * 40.0); p.y *= mix(1.0, 0.34, w) * ripple; p.z *= mix(1.0, 2.6, w) / ripple; vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * (normal * vec3(1.0, 1.0 + 2.0 * w, 1.0 - 0.5 * w))); vHome = aHome; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_IRON} uniform float uHeat; varying vec3 vAt, vNormal_, vHome; void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; float heat = uHeat * mix(1.0, 0.12, smoothstep(0.12, 0.6, abs(vHome.x + 0.02))); gl_FragColor = vec4(hazed(ironAt(n, vAt, view, vHome * 5.0, heat, 0.0), vAt), 1.0); }`})), {uniforms});
}

/** Sparks of the last blows: `uSince` the seconds since each of four blows, `uPlace` where each was, `uStrong` how hard. Every spark is a streak on its own curve. */
export function buildSparks(light, count = 900) {
  const uniforms = {...light, uSince: {value: [9, 9, 9, 9]}, uPlace: {value: [V(), V(), V(), V()]}, uStrong: {value: [1, 1, 1, 1]}, uBig: {value: 1}, uGround: {value: -50}}, geometry = new THREE.InstancedBufferGeometry(), seed = new Float32Array(count * 4);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); for (let n = 0; n < count * 4; n += 1) { const x = sin(n * 91.345 + 7.7) * 47453.5453; seed[n] = x - Math.floor(x); } geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4)); geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float uSince[4], uStrong[4], uBig, uGround; uniform vec3 uPlace[4]; attribute vec4 aSeed; varying float vLife, vEnd; varying vec2 vUv;
      vec3 flight(float s, vec3 way, float drag) { float d = (1.0 - exp(-drag * s)) / drag; return way * d + vec3(0.0, -4.9 * s * s * 0.75, 0.0); }
      void main() { int k = int(mod(float(gl_InstanceID), 4.0) + 0.5); float s = uSince[k], long_ = 0.25 + 0.85 * aSeed.x * aSeed.x; vLife = s / long_; float a = aSeed.y * 6.28318, up = pow(aSeed.z, 1.6) * 1.1, fast = (2.2 + 6.5 * aSeed.w * aSeed.w) * uStrong[k]; vec3 way = vec3(cos(a) * cos(up), sin(up) + 0.12, sin(a) * cos(up)) * fast; float drag = 1.6 + 2.0 * aSeed.x;
        vec3 now = flight(s, way, drag), then = flight(max(s - 0.028, 0.0), way, drag); vec3 p0 = uPlace[k] + then * uBig, p1 = uPlace[k] + now * uBig; if (p1.y < uGround) { float over = uGround - p1.y; p1.y = uGround + 0.25 * over; p0.y = max(p0.y, uGround); } vec4 a0 = viewMatrix * vec4(p0, 1.0), a1 = viewMatrix * vec4(p1, 1.0); vec2 along = a1.xy - a0.xy; along = length(along) > 1e-5 ? normalize(along) : vec2(1.0, 0.0); vec4 at = mix(a0, a1, position.x); float wide = 0.0012 * uBig * (0.4 + aSeed.w) + 0.0005 * -at.z; at.xy += vec2(-along.y, along.x) * position.y * wide; at.xy += along * (position.x - 0.5) * wide; vUv = position.xy; vEnd = aSeed.z; gl_Position = s < 0.0 || vLife > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * at; }`,
    fragmentShader: `varying float vLife, vEnd; varying vec2 vUv; void main() { float soft = 1.0 - vUv.y * vUv.y, old = vLife; vec3 c = mix(vec3(1.0, 0.7, 0.28) * 3.0, vec3(1.0, 0.24, 0.03) * 1.8, smoothstep(0.03, 0.5, old)); float flick = 0.7 + 0.3 * sin(old * 60.0 + vEnd * 30.0); gl_FragColor = vec4(c * soft * flick * (1.0 - old * old) * (0.35 + 0.65 * vUv.x), 1.0); }`}));
  mesh.frustumCulled = false; mesh.renderOrder = 9; return Object.assign(mesh, {uniforms});
}
