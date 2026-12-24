// The walls of `ram`: thousands of blocks that stand in courses, show the song's 64 bands, crack, and fly, fall and stay where they fall. Every block
// knows by itself where it is at any second after the blow, so nothing is worked out step by step.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./ram-light.js";
import {clamp, mix} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

// Each kind: a block's width, height, depth; how crooked it is; its number in the shader; what flies from it
export const WALLS = {
  stone: {size: [0.56, 0.38, 0.62], crooked: 0.3, kind: 0, dust: 0xc8b89a}, brick: {size: [0.52, 0.22, 0.42], crooked: 0.05, kind: 1, dust: 0xd08a68}, hedge: {size: [0.5, 0.4, 0.8], crooked: 0.5, kind: 2, dust: 0x9ab860},
  ice: {size: [0.62, 0.46, 0.55], crooked: 0.12, kind: 3, dust: 0xe0f4ff}, books: {size: [0.16, 0.56, 0.44], crooked: 0.03, kind: 4, dust: 0xf0e2c0}, glass: {size: [0.42, 0.42, 0.24], crooked: 0.0, kind: 5, dust: 0xd8f4ff},
  gingerbread: {size: [0.58, 0.42, 0.4], crooked: 0.06, kind: 6, dust: 0xf0d0a0}, clocks: {size: [0.6, 0.6, 0.3], crooked: 0.0, kind: 7, dust: 0xe0c890}, tin: {size: [0.44, 0.6, 0.44], crooked: 0.0, kind: 8, dust: 0xc8d0d8},
  tiles: {size: [0.46, 0.46, 0.3], crooked: 0.02, kind: 9, dust: 0xe8f0f8}, hay: {size: [0.95, 0.5, 0.6], crooked: 0.12, kind: 10, dust: 0xf0d080}, coral: {size: [0.5, 0.42, 0.6], crooked: 0.45, kind: 11, dust: 0xffc8b0},
};
const MOST = 2600;

// where a block is `uSince` seconds after the blow at uBlow; `aHome` its middle, `aSize` its size, `aSeed` four numbers of its own
const GLSL_FLY = `uniform float uSince, uMode, uBig, uPush, uHoleWide, uBands[64], uEven; uniform vec3 uBlow;
  vec2 bounce(float up, float fall, float g) { return vec2((up + sqrt(max(up * up + 2.0 * g * fall, 0.0))) / g, 0.0); }
  // xyz: how far it went, w: how far it turned
  vec4 flightOf(vec3 home, float half_, vec4 seed, out float loose) {
    vec2 off = home.xy - uBlow.xy; float d = length(off * vec2(1.0, 0.82)), hole = uHoleWide * (0.88 + 0.24 * seed.x), t, g = 9.8, after = 0.0; vec3 v; loose = 0.0;
    if (uMode < 0.5) {
      if (d < hole) { t = uSince - d * 0.035; vec2 way = off / max(d, 0.05); v = vec3(way.x * (1.0 + 3.2 * seed.y) + (seed.z - 0.5) * 1.4, 1.2 + way.y * 1.6 + 3.4 * seed.y * seed.y, (4.0 + 7.5 * seed.w) * (1.25 - 0.5 * d / hole)); loose = 1.0; }
      else if (abs(off.x) < hole * 0.92 && off.y > 0.0) { t = uSince - 0.16 - (d - hole) * 0.22 - seed.x * 0.16; v = vec3((seed.z - 0.5) * 1.1, 0.1, 0.4 + 1.3 * seed.w); loose = 1.0; }
      else { float near = exp(-(d - hole) * 1.9); float k = 1.0 - exp(-max(uSince - d * 0.03, 0.0) * 14.0); return vec4((off / max(d, 0.1)).x * 0.05 * near * k, 0.0, near * k * (0.05 + 0.24 * seed.x), near * k * (seed.y - 0.5) * 0.5); }
    } else if (uMode > 1.5) {
      // a herd's blow: all along, the lower courses fly, the upper ones come down after them
      float up_ = max(home.y - 1.7, 0.0); t = uSince - 0.012 * abs(home.x) - 0.3 * seed.x * seed.x - up_ * 0.1; v = vec3((seed.z - 0.5) * 3.0, up_ > 0.0 ? 0.3 : 1.0 + 4.5 * seed.y, (up_ > 0.0 ? 1.0 : 3.0) + 6.0 * seed.w); loose = 1.0;
    } else {
      // the giant wall: it leans, then comes down from the crack to both sides and from the top
      float rise = home.y / 90.0; t = uSince - 0.25 - abs(off.x) * 0.018 - (1.0 - rise) * 2.1 - seed.x * 0.7; v = vec3((seed.z - 0.5) * 7.0 + sign(off.x) * 2.0, -0.5 + 3.0 * seed.y, 7.0 + 12.0 * seed.w + rise * 11.0); g = 13.0; loose = 1.0;
    }
    if (t <= 0.0) return vec4(0.0);
    float fall = max(home.y - half_, 0.0), land = (v.y + sqrt(v.y * v.y + 2.0 * g * fall)) / g, u = min(t, land); vec3 go = vec3(v.x * u, v.y * u - 0.5 * g * u * u, v.z * u); float spin = (2.0 + 9.0 * seed.y) * u / sqrt(uBig);
    if (t > land) { float s = t - land, hit = abs(v.y - g * land) * (0.2 + 0.16 * seed.x), air = 2.0 * hit / g, slide = (1.0 - exp(-s * 3.4)) / 3.4 * 0.62; go.xz += v.xz * slide; go.y += s < air ? hit * s - 0.5 * g * s * s : 0.0; spin += (2.0 + 9.0 * seed.y) * slide * 0.5 / sqrt(uBig); }
    return vec4(go, spin);
  }
  mat3 turnBy(vec3 axis, float a) { float s = sin(a), c = cos(a), o = 1.0 - c; return mat3(o * axis.x * axis.x + c, o * axis.x * axis.y + axis.z * s, o * axis.z * axis.x - axis.y * s, o * axis.x * axis.y - axis.z * s, o * axis.y * axis.y + c, o * axis.y * axis.z + axis.x * s, o * axis.z * axis.x + axis.y * s, o * axis.y * axis.z - axis.x * s, o * axis.z * axis.z + c); }`;

// The look of each kind. `q` is the place on the block in metres from its middle, `half_` half its size, `f` which side: the front is worked out in full
const GLSL_WALL = `
  float gapOf(vec2 q, vec2 half_, float r) { vec2 d = abs(q) - half_ + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
  void wallOf(int kind, vec3 q, vec3 half_, vec4 seed, vec3 at, inout vec3 n, out vec3 tone, out float rough, out float shine, out vec3 own, bool isFront) {
    rough = 0.85; shine = 0.08; own = vec3(0.0); vec3 s = q + seed.xyz * 37.0; float near = smoothstep(40.0, 6.0, distance(cameraPosition, at)); vec3 bump = vec3(noise(s * 22.0), noise(s * 22.0 + 5.0), noise(s * 22.0 + 9.0)) - 0.5; vec2 p = isFront ? q.xy : (abs(n.y) > 0.6 ? q.xz : q.zy);
    if (kind == 0) { tone = mix(vec3(0.42, 0.37, 0.31), vec3(0.66, 0.58, 0.46), seed.x) * (0.62 + 0.62 * fbm(s * 5.0)); tone = mix(tone, vec3(0.3, 0.38, 0.14), smoothstep(0.56, 0.68, fbm(at * 1.7 + 3.0)) * 0.75); tone = mix(tone, vec3(0.78, 0.7, 0.42), smoothstep(0.7, 0.74, noise(s * 9.0)) * 0.6); n = normalize(n + bump * 0.75 * near); }
    else if (kind == 1) { tone = mix(vec3(0.56, 0.2, 0.12), vec3(0.76, 0.36, 0.2), seed.x) * (0.7 + 0.5 * fbm(s * 8.0)); tone = mix(tone, vec3(0.22, 0.12, 0.1), step(0.86, seed.y) * 0.7); float edge = min(half_.x - abs(q.x), half_.y - abs(q.y)); tone = mix(vec3(0.7, 0.64, 0.54) * (0.7 + 0.5 * noise(s * 30.0)), tone, smoothstep(0.008, 0.02, edge + 0.012 * noise(s * 14.0))); n = normalize(n + bump * 0.4 * near); }
    else if (kind == 2) { float leaf = noise(s * 13.0), fine_ = noise(s * 34.0); tone = mix(vec3(0.07, 0.17, 0.035), vec3(0.3, 0.46, 0.1), leaf * 0.7 + fine_ * 0.4) * (0.55 + 0.8 * fine_); tone = mix(tone, vec3(0.9, 0.3, 0.45), step(0.965, noise(s * 7.0 + 40.0)) ); n = normalize(n + (vec3(noise(s * 16.0), noise(s * 16.0 + 5.0), noise(s * 16.0 + 9.0)) - 0.5) * 2.0); own = tone * uSunCol * 0.12; }
    else if (kind == 3) { float crack = smoothstep(0.035, 0.0, abs(noise(s * 4.0) - 0.5)); tone = mix(vec3(0.16, 0.42, 0.66), vec3(0.42, 0.66, 0.8), fbm(s * 3.0)); tone = mix(tone, vec3(0.8, 0.9, 0.95), crack * 0.6 + smoothstep(0.6, 0.8, noise(s * 11.0)) * 0.3); rough = 0.12; shine = 0.9; own = vec3(0.02, 0.12, 0.22) * (0.5 + fbm(s * 2.0)) + uSunCol * pow(max(dot(normalize(at - cameraPosition), uSunWay), 0.0), 3.0) * vec3(0.3, 0.6, 0.75) * 0.5; n = normalize(n + bump * 0.22); }
    else if (kind == 4) { float pick = seed.x * 6.0; tone = pick < 1.0 ? vec3(0.45, 0.09, 0.07) : pick < 2.0 ? vec3(0.09, 0.19, 0.34) : pick < 3.0 ? vec3(0.13, 0.27, 0.16) : pick < 4.0 ? vec3(0.5, 0.34, 0.1) : pick < 5.0 ? vec3(0.28, 0.12, 0.26) : vec3(0.62, 0.5, 0.34); tone *= 0.7 + 0.5 * noise(s * vec3(40.0, 12.0, 40.0)); if (n.z < -0.4 || !isFront && abs(n.x) > 0.6) { float y = q.y / half_.y; float band = smoothstep(0.03, 0.0, abs(abs(y) - 0.72) - 0.03) + smoothstep(0.02, 0.0, abs(abs(y) - 0.55) - 0.008); float letters = step(0.5, noise(vec3(q.x * 90.0, q.y * 34.0, seed.y * 9.0))) * step(abs(y), 0.32) * step(abs(q.x), half_.x * 0.45); tone = mix(tone, vec3(0.92, 0.7, 0.3), clamp(band + letters * 0.85, 0.0, 1.0)); shine = 0.3; rough = 0.45; n.x += q.x / half_.x * 0.5; n = normalize(n); } else tone = vec3(0.86, 0.78, 0.6) * (0.62 + 0.45 * noise(vec3(q.x * 220.0, q.y * 6.0, 1.0))); }
    else if (kind == 5) { float edge = min(half_.x - abs(q.x), half_.y - abs(q.y)), rib = sin(q.x * 90.0) * 0.5; vec3 hue = 0.55 + 0.45 * cos(6.2832 * (seed.x + vec3(0.0, 0.33, 0.67))); tone = mix(vec3(0.9), hue, 0.65) * 0.55; own = hue * (0.22 + 0.3 * pow(max(dot(normalize(at - cameraPosition), uSunWay), 0.0), 2.0)) * smoothstep(0.0, 0.05, edge); n = normalize(n + vec3(rib * 0.35, sin(q.y * 14.0) * 0.12, 0.0)); rough = 0.06; shine = 1.2; tone = mix(vec3(0.85, 0.85, 0.8), tone, smoothstep(0.004, 0.016, edge)); }
    else if (kind == 6) { tone = mix(vec3(0.5, 0.25, 0.09), vec3(0.68, 0.38, 0.15), fbm(s * 6.0)) * (0.8 + 0.3 * noise(s * 60.0)); float edge = gapOf(q.xy, half_.xy, 0.05) + 0.012 * sin(q.x * 40.0) + 0.012 * sin(q.y * 44.0); if (n.z < -0.4) { float ice = smoothstep(-0.062, -0.05, edge) * smoothstep(0.0, -0.012, edge); tone = mix(tone, vec3(1.0, 0.97, 0.95), ice); float r = length(q.xy); vec3 sweet = seed.y < 0.33 ? vec3(0.95, 0.12, 0.2) : seed.y < 0.66 ? vec3(0.2, 0.7, 0.35) : vec3(1.0, 0.75, 0.1); float star = r * (1.0 + 0.25 * sin(atan(q.y, q.x) * 5.0)); if (seed.z > 0.35) { tone = mix(tone, vec3(1.0, 0.97, 0.95), smoothstep(0.115, 0.1, star)); tone = mix(tone, sweet, smoothstep(0.075, 0.066, r)); if (r < 0.07) { shine = 0.8; rough = 0.15; n = normalize(n + vec3(q.xy * 9.0, 0.0)); } } } n = normalize(n + bump * 0.4 * near); }
    else if (kind == 7) { tone = mix(vec3(0.34, 0.18, 0.08), vec3(0.5, 0.3, 0.14), seed.x) * (0.7 + 0.5 * noise(vec3(q.x * 8.0, q.y * 60.0, seed.x * 9.0))); if (n.z < -0.4) { float r = length(q.xy) / half_.x, a = atan(q.x, q.y); if (r < 0.86) { vec3 face = mix(vec3(0.95, 0.9, 0.76), vec3(0.88, 0.8, 0.6), r); float tick = step(0.7, r) * step(r, 0.8) * smoothstep(0.1, 0.06, abs(fract(a / 0.5236 + 0.5) - 0.5)), beat = floor(uEven) + smoothstep(0.0, 0.25, fract(uEven)), big = beat * 0.5236 + seed.y * 6.28, small = big / 12.0 + seed.z * 6.28; vec2 w = vec2(sin(big), cos(big)), v = vec2(sin(small), cos(small)), z = q.xy / half_.x; float hand = max(step(abs(z.x * w.y - z.y * w.x), 0.035) * step(0.0, dot(z, w)) * step(r, 0.66), step(abs(z.x * v.y - z.y * v.x), 0.055) * step(0.0, dot(z, v)) * step(r, 0.42)); tone = mix(face, vec3(0.07, 0.05, 0.05), max(tick, max(hand, step(r, 0.07)))); rough = 0.2; shine = 0.5; } else if (r < 0.96) { tone = vec3(0.9, 0.62, 0.22); shine = 1.0; rough = 0.2; n = normalize(n + vec3(q.xy / half_.x * (r - 0.91) * 14.0, 0.0)); } } }
    else if (kind == 8) { vec3 paint = seed.x < 0.25 ? vec3(0.75, 0.16, 0.1) : seed.x < 0.5 ? vec3(0.1, 0.42, 0.55) : seed.x < 0.75 ? vec3(0.85, 0.62, 0.12) : vec3(0.62, 0.66, 0.7); float rust = smoothstep(0.52, 0.64, fbm(s * 4.0)); tone = mix(paint * (0.8 + 0.3 * noise(s * 20.0)), vec3(0.34, 0.15, 0.06), rust * 0.85); float band = sin(q.y * 34.0); n = normalize(n + vec3(0.0, band * 0.35, 0.0) + vec3(q.x / half_.x * 0.7, 0.0, 0.0) * step(n.z, -0.4)); shine = mix(0.9, 0.1, rust); rough = mix(0.22, 0.9, rust); }
    else if (kind == 9) { vec2 z = q.xy / half_.xy; float r = length(z), a = atan(z.y, z.x), leaf = 0.55 + 0.3 * cos(a * 4.0), ring = smoothstep(0.05, 0.02, abs(r - leaf)) + smoothstep(0.05, 0.02, abs(length(abs(z) - 1.0) - 0.42)) + smoothstep(0.17, 0.13, r); tone = vec3(0.68, 0.7, 0.68); if (n.z < -0.4) { vec3 ink = seed.x < 0.7 ? vec3(0.06, 0.2, 0.55) : vec3(0.85, 0.5, 0.08); tone = mix(tone, ink, clamp(ring, 0.0, 1.0)); tone *= smoothstep(0.0, 0.03, 1.0 - max(abs(z.x), abs(z.y))) * 0.6 + 0.4; rough = 0.12; shine = 0.7; n = normalize(n + bump * 0.05); } else tone = vec3(0.7, 0.45, 0.3) * (0.7 + 0.5 * noise(s * 30.0)); }
    else if (kind == 10) { float straw = noise(vec3(q.x * 9.0, q.y * 120.0 + 9.0 * noise(s * 5.0), q.z * 9.0)); tone = mix(vec3(0.55, 0.36, 0.1), vec3(0.96, 0.78, 0.34), straw) * (0.75 + 0.4 * noise(s * 50.0)); float cord = smoothstep(0.014, 0.008, abs(abs(q.x) - half_.x * 0.5)); tone = mix(tone, vec3(0.7, 0.16, 0.1), cord); n = normalize(n + bump * 1.1); }
    else { float pore = noise(s * 26.0); tone = mix(vec3(0.95, 0.4, 0.32), vec3(0.98, 0.72, 0.4), seed.x); tone = mix(tone, vec3(0.6, 0.3, 0.75), step(0.7, seed.y) * 0.8) * (0.5 + 0.75 * pore); n = normalize(n + bump * 1.3); }
  }`;

/** One wall of `most` blocks. `lay(kind)` builds it anew; `set` says how long ago the blow fell. */
export function buildWall(light, own, random) {
  const geometry = new THREE.InstancedBufferGeometry(), home = new Float32Array(MOST * 3), size = new Float32Array(MOST * 3), seed = new Float32Array(MOST * 4), one = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
  geometry.index = one.index; geometry.setAttribute("position", one.attributes.position); geometry.setAttribute("normal", one.attributes.normal);
  const homes = new THREE.InstancedBufferAttribute(home, 3), sizes = new THREE.InstancedBufferAttribute(size, 3), seeds = new THREE.InstancedBufferAttribute(seed, 4);
  geometry.setAttribute("aHome", homes); geometry.setAttribute("aSize", sizes); geometry.setAttribute("aSeed", seeds);
  const uniforms = {...light, ...own, uSince: {value: -1}, uMode: {value: 0}, uBig: {value: 1}, uPush: {value: 0.3}, uHoleWide: {value: 1.15}, uBlow: {value: V(0, 0.95, 0)}, uWall: {value: 0}, uCrooked: {value: 0.3}, uCrack: {value: 0}, uCrackGlow: {value: 1}, uAtZ: {value: 0}, uName: {value: paintName()}, uNameOn: {value: 0}, uCols: {value: 64}, uHigh_: {value: 3.2}};
  const wall = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms,
    vertexShader: `${GLSL_NOISE} ${GLSL_FLY} attribute vec3 aHome, aSize; attribute vec4 aSeed; uniform float uCrooked, uHigh_, uAtZ; varying vec3 vAt, vNormal_, vPlace, vHalf, vHome; varying vec4 vSeed; varying float vLoose; void main() {
      vec3 half_ = aSize * 0.5, corner = sign(position) * step(0.3, abs(position)); vec3 p = position;
      // rounded edges, and for crooked stones each corner pushed to its own place
      vec3 round_ = normalize(position) * 0.62; p = mix(p, round_, 0.12 + 0.25 * uCrooked); p += (vec3(noise(corner * 3.0 + aSeed.xyz * 50.0), noise(corner * 3.0 + aSeed.yzx * 50.0 + 7.0), noise(corner * 3.0 + aSeed.zxy * 50.0 + 3.0)) - 0.5) * uCrooked * 0.55; p *= aSize * (uCrooked > 0.2 ? 1.06 : 0.985);
      vPlace = p; vec3 n = normalize(mix(normal, normalize(position), 0.2 + 0.5 * uCrooked)); vec3 home = aHome;
      // the song's bands: each column pushes its courses out as high as its band is loud
      float col = floor(home.x / (0.55 * uBig) + 32.0), band = col >= 0.0 && col < 64.0 ? uBands[int(col)] : 0.0, high = home.y / uHigh_; home.z -= uPush * uBig * smoothstep(0.0, 0.12, band * 1.35 - high * 0.9 - 0.05) * (0.7 + 0.5 * band);
      float loose; vec4 go = flightOf(home, half_.y * 0.9, aSeed, loose); mat3 m = turnBy(normalize(aSeed.xyz - 0.5 + vec3(0.01, 0.02, 0.03)), go.w);
      // a block that flies at the lens grows small before it covers it
      if (loose > 0.5 && uSince > 0.0) p *= smoothstep(0.5, 2.0, distance(home + go.xyz + vec3(0.0, 0.0, uAtZ), cameraPosition) / uBig);
      vAt = m * p + home + go.xyz; vAt.z += uAtZ; vNormal_ = m * n; vHalf = half_; vSeed = aSeed; vHome = home; vLoose = loose * step(0.0, uSince); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uEven, uWall, uCrack, uCrackGlow, uNameOn, uSince, uBig; uniform vec3 uBlow; uniform sampler2D uName; ${GLSL_WALL} varying vec3 vAt, vNormal_, vPlace, vHalf, vHome; varying vec4 vSeed; varying float vLoose; void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt), tone, own; float rough, shine; vec3 turned = n; bool isFront = abs(vPlace.z) > vHalf.z * 0.8; wallOf(int(uWall + 0.5), vPlace, vHalf, vSeed, vAt, n, tone, rough, shine, own, isFront);
      // his name, chiselled into the great stone in the middle
      if (uNameOn > 0.5 && vSeed.w > 1.5 && vPlace.z < -vHalf.z * 0.6) { vec2 uv = vec2(-vPlace.x / vHalf.x, vPlace.y / vHalf.y) * 0.5 + 0.5; float ink = texture2D(uName, uv).r, lift = texture2D(uName, uv + vec2(0.006, -0.014)).r; tone *= mix(1.0, 0.24, ink); tone *= 1.0 + 0.8 * clamp(lift - ink, 0.0, 1.0); }
      vec3 c = lit(tone, n, vAt, view, rough, shine) + own;
      // the crack that runs ahead of the blow: branches from the ground, the light of the other land in them
      if (uCrack > 0.001 && vLoose < 0.5) { vec2 p = (vHome.xy + vPlace.xy - vec2(uBlow.x, 0.0)) / max(1.0, uBig * 2.2); float far = length(p * vec2(0.9, 0.8)), a = atan(p.x, p.y + 0.2), line = 0.0; for (int k = 0; k < 7; k++) { float f = float(k), way = (f - 3.0) * 0.42 + 0.3 * sin(f * 5.0), bend = way + 0.4 * (noise(vec3(far * 1.7, f * 7.0, 1.0)) - 0.5) + 0.14 * (noise(vec3(far * 6.0, f * 7.0, 5.0)) - 0.5), long_ = uCrack * (2.2 + 1.6 * fract(f * 0.62)); line = max(line, smoothstep((0.045 * (1.0 - far / max(long_, 0.01)) + 0.012) * (uBig > 2.0 ? 0.3 : 1.0), 0.0, abs(a - bend) * far) * step(far, long_)); } c = mix(c, mix(vec3(0.03, 0.025, 0.02), uBand[1] * 2.6 + uSunCol * 0.6, uCrackGlow), line * mix(0.4, 1.0, uCrackGlow)); }
      gl_FragColor = vec4(hazed(c, vAt), 1.0); }`}));
  wall.frustumCulled = false; wall.layers.enable(1);

  const cloud = buildCloud(light, uniforms, random), chips = buildChips(light, uniforms, random), group = new THREE.Group();
  group.add(wall, chips, cloud);
  let laid = "";
  // courses with a break in every other one, as a mason lays them; the last blocks at both ends run on to the horizon
  const lay = (name, seedOf, {high = 3.2, big = 1, isNamed = false, most = 1e4} = {}) => {
    const key = `${name} ${seedOf} ${high}`; if (key === laid) return; laid = key;
    const {size: [w, h, d], crooked, kind, dust} = WALLS[name], rows = Math.max(1, Math.round(high / (h * big))), cols = Math.min(most, Math.floor((MOST - 4) / rows)), own_ = (n) => { const s = Math.sin(n * 91.7 + seedOf * 13.3) * 43758.5453; return s - Math.floor(s); };
    let n = 0;
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
      const x = (col - (cols - 1) / 2 + (row % 2 && name !== "clocks" && name !== "tiles" && name !== "glass" && name !== "tin" ? 0.5 : 0)) * w * big, y = (row + 0.5) * h * big, isGone = isNamed && Math.abs(x) < 1.12 && y > 1.72 && y < 2.86;
      home.set([x, isGone ? -50 : y, 0], n * 3); size.set([w * big * (1 + (own_(n) - 0.5) * crooked * 0.5), h * big * (name === "books" ? 0.8 + 0.2 * own_(n + 5) : 1), d * big * (1 + (own_(n + 3) - 0.5) * crooked * 0.6)], n * 3); if (name === "books") home[n * 3 + 1] -= (h * big - size[n * 3 + 1]) / 2;
      seed.set([own_(n + 11), own_(n + 23), own_(n + 37), own_(n + 53)], n * 4); n += 1;
    }
    if (isNamed) { home.set([0, 2.29, -0.03], n * 3); size.set([2.3, 1.12, 0.66], n * 3); seed.set([0.42, 0.62, 0.55, 1.9], n * 4); n += 1; }
    geometry.instanceCount = n; homes.needsUpdate = sizes.needsUpdate = seeds.needsUpdate = true;
    group.top = rows * h * big - 0.06; group.deep = d * big;
    Object.assign(uniforms.uWall, {value: kind}); uniforms.uCrooked.value = crooked; uniforms.uHigh_.value = high; uniforms.uBig.value = big; uniforms.uNameOn.value = isNamed ? 1 : 0; cloud.material.uniforms.uDust.value.set(dust); chips.material.uniforms.uDust.value.set(dust);
  };
  return Object.assign(group, {lay, uniforms, wall, cloud, chips});
}

function paintName() {
  const pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 512}).getContext("2d");
  pen.fillStyle = "#000"; pen.fillRect(0, 0, 1024, 512); pen.fillStyle = "#fff"; pen.font = "700 210px Georgia, serif"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText("PJ ABSI", 512, 266, 900);
  return new THREE.CanvasTexture(pen.canvas);
}

// The dust of the blow: soft balls that burst out, roll on and thin away, lit by the sun
function buildCloud(light, uniforms, random) {
  const COUNT = 210, geometry = new THREE.InstancedBufferGeometry(), seed = new Float32Array(COUNT * 4).map(() => random());
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4)); geometry.instanceCount = COUNT;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...uniforms, uDust: {value: new THREE.Color()}, uThick: {value: 1}}, transparent: true, depthWrite: false,
    vertexShader: `uniform float uSince, uBig, uMode, uAtZ; uniform vec3 uBlow; attribute vec4 aSeed; varying vec2 vUv; varying float vAge, vSeed; varying vec3 vAt; void main() { float s = max(uSince - aSeed.x * (uMode > 0.5 ? 4.5 : 0.16), 0.0), life = (uMode > 0.5 ? 7.0 : 1.5 + 2.6 * aSeed.y), stop_ = (1.0 - exp(-s * 2.6)) / 2.6; vAge = uSince < 0.0 ? 2.0 : s / life; vSeed = aSeed.w; float a = aSeed.z * 6.28318, r = sqrt(aSeed.y); vec3 v = vec3(cos(a) * r * 6.0, sin(a) * r * 3.0 + 1.6, mix(-2.0, 11.0, aSeed.w)); vec3 at = uBlow + vec3(cos(a) * r, sin(a) * r * 0.8, 0.0) * 0.7; if (uMode > 1.5) { at = vec3((aSeed.z - 0.5) * 56.0, 0.6 + 2.4 * aSeed.w, 0.0); v = vec3((aSeed.w - 0.5) * 3.0, 1.2 + 3.0 * aSeed.y, 1.0 + 6.0 * aSeed.w); } else if (uMode > 0.5) { at = vec3((aSeed.z - 0.5) * 170.0, 2.0 + 10.0 * aSeed.w, 14.0 * aSeed.y - 2.0); v = vec3((aSeed.w - 0.5) * 14.0, 4.0 + 12.0 * aSeed.y, 10.0 - 22.0 * aSeed.w); } at += v * stop_ + vec3(0.0, s * 0.25, 0.0) * (uMode > 0.5 ? 7.0 : 1.0); float size = (0.35 + 1.5 * (1.0 - exp(-s * 1.7)) + 0.3 * aSeed.x) * (uMode > 1.5 ? 1.9 : uMode > 0.5 ? 9.0 : 1.0); at.z += uAtZ; at.y = max(at.y, size * 0.35); vUv = position.xy; vAt = at; vec4 seen = viewMatrix * vec4(at, 1.0); seen.xy += position.xy * size; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform vec3 uDust; uniform float uThick; varying vec2 vUv; varying float vAge, vSeed; varying vec3 vAt; void main() { if (vAge >= 1.0 || isHidden(vAt)) discard; float r = length(vUv), puff = fbm(vec3(vUv * 1.7 + vSeed * 30.0, vAge * 1.6)); float thick = smoothstep(1.0, 0.15, r + (puff - 0.5) * 1.1) * (1.0 - vAge) * (1.0 - vAge) * smoothstep(0.0, 0.03, vAge) * smoothstep(0.7, 2.4, distance(cameraPosition, vAt)); vec3 n = normalize(vec3(vUv + (puff - 0.5), 0.8)), eye = normalize(cameraPosition - vAt), side = normalize(cross(vec3(0.0, 1.0, 0.0), eye)), out_ = side * n.x + cross(eye, side) * n.y + eye * n.z; int k = sideOf(vAt.z); float sun = clamp(dot(out_, uSunWay) * 0.6 + 0.4, 0.0, 1.0), through = pow(max(dot(-eye, uSunWay), 0.0), 4.0); vec3 c = uDust * (uAir[k] * 0.6 + uSunCol * uSunPower * (0.42 * sun + 0.5 * through * (1.0 - thick))); gl_FragColor = vec4(hazed(c, vAt), thick * 0.36 * uThick); }`}));
  mesh.frustumCulled = false; mesh.renderOrder = 8;
  return mesh;
}

// Splinters: small, sharp, fast, in the wall's own colour
function buildChips(light, uniforms, random) {
  const COUNT = 900, geometry = new THREE.InstancedBufferGeometry(), seed = new Float32Array(COUNT * 4).map(() => random()), more = new Float32Array(COUNT * 4).map(() => random()), one = new THREE.TetrahedronGeometry(1, 0);
  geometry.setAttribute("position", one.attributes.position); geometry.setAttribute("normal", one.attributes.normal); geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4)); geometry.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 4)); geometry.instanceCount = COUNT;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...uniforms, uDust: {value: new THREE.Color()}}, side: THREE.DoubleSide,
    vertexShader: `${GLSL_FLY} uniform float uAtZ; attribute vec4 aSeed, aMore; varying vec3 vAt, vNormal_; varying float vSeed; void main() { float t = uSince - aSeed.x * 0.05, a = aSeed.y * 6.28318, r = sqrt(aSeed.z) * 0.9, g = 9.8, size = (0.012 + 0.05 * aMore.x * aMore.x) * uBig; vec3 at = uBlow + vec3(cos(a) * r, sin(a) * r * 0.8, (aMore.w - 0.5) * 0.4), v = vec3(cos(a) * (2.0 + 6.0 * aMore.y), 1.0 + sin(a) * 3.0 + 5.0 * aMore.z, mix(-3.5, 15.0, aSeed.w)); float land = (v.y + sqrt(v.y * v.y + 2.0 * g * max(at.y, 0.01))) / g, u = clamp(t, 0.0, land), s = max(t - land, 0.0); at += vec3(v.x * u, v.y * u - 0.5 * g * u * u, v.z * u); at.xz += v.xz * (1.0 - exp(-s * 5.0)) / 5.0 * 0.5; mat3 m = turnBy(normalize(aMore.xyz - 0.5 + 0.01), u * (6.0 + 22.0 * aMore.w)); vec3 p = position * vec3(1.0, 0.45, 1.7) * size * step(0.0, t) * step(uMode, 0.5); vAt = at + m * p; vAt.z += uAtZ; vNormal_ = m * normal; vSeed = aSeed.w; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform vec3 uDust; uniform float uWall; varying vec3 vAt, vNormal_; varying float vSeed; void main() { SHADOW_PASS if (isHidden(vAt)) discard; vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; float glassy = step(2.5, uWall) * step(uWall, 3.5) + step(4.5, uWall) * step(uWall, 5.5); gl_FragColor = vec4(hazed(lit(uDust * (0.45 + 0.6 * vSeed), n, vAt, view, mix(0.8, 0.1, glassy), mix(0.1, 1.4, glassy)), vAt), 1.0); }`}));
  mesh.frustumCulled = false; mesh.layers.enable(1);
  return mesh;
}
export {GLSL_WALL, clamp, mix, TAU};
