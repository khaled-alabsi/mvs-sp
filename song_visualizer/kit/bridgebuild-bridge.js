// The bridge of `bridgebuild`: an iron arch over the gorge with its deck, 64 hangers on each side, lattice, rails with scrolls and lamps. Each piece waits
// beside its place, glows, and is struck home on a blow; where it stands and how hot it is follow from the time alone.
import * as THREE from "three";
import {GLSL_IRON} from "./bridgebuild-iron.js";
import {GLSL_LIGHT, GLSL_NOISE, V} from "./graffiti-light.js";

const {sin, cos, PI, abs, max, min, floor} = Math;
const solid = (mesh, more = {}) => { mesh.frustumCulled = false; mesh.layers.enable(1); return Object.assign(mesh, more); };
export const SIDE = 3.6, REACH = 32, HANGERS = 64;
/** The arch's height over the deck at a place along the bridge. */
export const archAt = (x) => -15 + 32 * (1 - (x / 46) ** 2);
export const hangerAt = (n) => -REACH + ((n + 0.5) * REACH * 2) / HANGERS;

/**
 * The time each piece is struck home. The deck grows from left to right over the song, always on a blow. The arch stands from both cliffs until `span`,
 * where its two halves shoot to the middle on the half beats and one blow closes them. `span`: {from, close, half} in seconds.
 */
export function buildPlan(blows, span, from, to) {
  const own = blows.filter((t) => t >= from && t <= to), onBlow = (s) => own[min(own.length - 1, max(0, Math.round(s * (own.length - 1))))];
  const deck = (x, late = 0) => onBlow(min(1, max(0, (x + 46) / 93)) * 0.94 + late * (x < -45 ? 0.008 : 0.06));   // the road on the ledge lies after the first two blows
  const early = own.filter((t) => t < span.from - 1), shoots = Math.floor((span.close - span.from - 2.2) / span.half);
  const arch = (x, late = 0) => {
    const off = abs(x);
    if (off < 1.2) return span.close;
    if (off > 24) return early[min(early.length - 1, max(0, Math.round(((46 - off) / 22) * 0.9 * early.length + late * 0.1 * early.length)))];
    return span.from + 1.1 + span.half * Math.round((1 - off / 24) * (shoots - 1)) + 0.25 * late;
  };
  // where the deck's front is after the last blow
  const front = (t) => { const n = own.findLastIndex((one) => one <= t + 1e-6); return min(47, -46 + (93 * max(0, n / (own.length - 1) - 0.03)) / 0.94); };
  return {deck, arch, front, hanger: (x) => max(deck(x, 0.75), abs(x) < 24 ? span.close + 0.35 + abs(x) * 0.03 : arch(x, 1) + 0.5)};
}

const PIECE_VERTEX = `
  uniform float uT, uBands[64], uRing, uWind; uniform vec3 uTorn; attribute vec3 aHome, aFrom, aTo, aUp; attribute vec4 aLook; attribute vec2 aSize; varying vec3 vAt, vNormal_, vHome; varying float vHeat, vKind, vBand, vSeed;
  float hash1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
  void main() {
    // aLook: the blow that strikes it home, its kind, its own number, its band
    float since = uT - aLook.x, seed = aLook.z; vSeed = seed; float before = clamp(-since / 1.6, 0.0, 1.0); vKind = aLook.y; vBand = -1.0;
    vec3 a = aFrom, b = aTo, mid = 0.5 * (a + b); vec3 x = b - a; float long_ = length(x); x /= long_; vec3 z = normalize(cross(x, aUp)), y = cross(z, x);
    vec3 p = position; p.x *= long_; p.yz *= aSize; if (aLook.y > 1.5 && aLook.y < 2.5) { float turn = (p.x / long_ + 0.5) * 9.0 * (1.0 - smoothstep(0.42, 0.5, abs(p.x / long_))); p.yz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.yz; }
    vec3 n = normal; vec3 at = mid + x * p.x + y * p.y + z * p.z, m = normalize(x * n.x + y * n.y + z * n.z);
    // it comes on a curve from outside and turns into its place; the last hand's breadth is the blow's
    float ease = before * before * (3.0 - 2.0 * before); vec3 out_ = vec3(3.0 * hash1(seed) - 0.5, 5.0 + 7.0 * hash1(seed + 1.0), (mid.z >= 0.0 ? 1.0 : -1.0) * (4.0 + 6.0 * hash1(seed + 2.0))); float spin = ease * (2.0 + 5.0 * hash1(seed + 3.0)); vec3 own = at - mid; float c = cos(spin), s = sin(spin); own.xy = mat2(c, s, -s, c) * own.xy; m.xy = mat2(c, s, -s, c) * m.xy;
    at = mid + own + out_ * ease + (since < 0.0 ? out_ * 0.045 : vec3(0.0));
    float shiver = exp(-max(since, 0.0) * 7.0) * step(0.0, since); at += normalize(out_) * 0.05 * shiver * sin(since * 70.0);
    if (aLook.w > -0.5) { float power = uBands[int(aLook.w + 0.5)] * step(0.0, since); vBand = power; float along = 1.0 - pow(abs(p.x / long_) * 2.0, 2.0); at.z += along * power * 0.34 * sin(uT * 21.0 + aLook.w * 1.7); at.x += along * power * 0.12 * sin(uT * 17.0 + aLook.w); }
    float eye = smoothstep(3.0, 26.0, distance(cameraPosition, at)); vHeat = since < 0.0 ? mix(0.62, 0.82, eye) : max(mix(0.7, 0.95, eye) * exp(-since * 0.5), 0.0); vHeat = max(vHeat, 0.55 * exp(-pow((abs(mid.x) - uRing) * 0.35, 2.0)) * step(0.0, uRing));
    vHome = vec3(p.x, p.y * 1.0, p.z) + seed; vAt = at; vNormal_ = m; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); if (before >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
const PIECE_FRAGMENT = `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_IRON} uniform vec3 uBandCol[2]; varying vec3 vAt, vNormal_, vHome; varying float vHeat, vKind, vBand, vSeed;
  void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; float worn = 0.16 + 0.25 * smoothstep(0.5, 0.8, noise(vHome * 3.0));
    // rivets in rows on the plates
    if (vKind < 0.5) { vec2 g = vec2(vHome.x * 3.0, (vHome.y - vSeed) / 0.27 + 0.5); vec2 q = vec2(fract(g.x) - 0.5, (g.y - 0.5 - sign(g.y - 0.5)) * 0.8); float head = smoothstep(0.2, 0.13, length(q)) * smoothstep(70.0, 25.0, length(cameraPosition - vAt)); n = normalize(n + 0.55 * head * vec3(q.x, q.y, 0.0)); worn += 0.3 * head; }
    vec3 c = ironAt(n, vAt, view, vHome * 1.4, vHeat, clamp(worn, 0.0, 1.0)); if (vBand > 0.0) c += mix(uBandCol[0], uBandCol[1], vBand) * pow(vBand, 1.6) * 1.9; gl_FragColor = vec4(hazed(c, vAt), 1.0); }`;

/** All straight pieces in one mesh. */
export function buildBridge(light, {deck, arch, hanger}) {
  const list = [], add = (from, to, wide, high, time, kind, band = -1, up = V(0, 1, 0)) => { list.push({from, to, wide, high, time, kind, band, up}); };
  const BAYS = 46, xOf = (n) => -46 + (92 * n) / BAYS;
  for (const side of [-1, 1]) {
    const z = side * SIDE;
    for (let n = 0; n < BAYS; n += 1) {
      const x0 = xOf(n), x1 = xOf(n + 1), late = ((n * 7) % 5) / 5, y0 = archAt(x0), y1 = archAt(x1);
      // two chords of the arch with a lattice between them
      const mid = (x0 + x1) / 2, own = arch(mid, late), soon = abs(mid) < 24 ? 0.05 : 0.5;
      add(V(x0, y0, z), V(x1, y1, z), 0.34, 0.62, own, 0); add(V(x0, y0 + 2.1, z), V(x1, y1 + 2.1, z), 0.3, 0.46, own + soon, 0);
      add(V(x0, y0, z), V(x0, y0 + 2.1, z), 0.2, 0.2, own + soon * 1.5, 1, -1, V(1, 0, 0)); add(V(x0, y0, z), V(x1, y1 + 2.1, z), 0.13, 0.16, own + soon * 2, 1); add(V(x0, y0 + 2.1, z), V(x1, y1, z), 0.13, 0.16, own + soon * 2.5, 1);
      // the deck's long beams, and the rail
      add(V(x0, -0.42, z), V(x1, -0.42, z), 0.3, 0.8, deck(x0, 0.2), 0); add(V(x0, 1.15, side * 3.05), V(x1, 1.15, side * 3.05), 0.1, 0.08, deck(x0, 0.95), 1); add(V(x0, 0.22, side * 3.05), V(x1, 0.22, side * 3.05), 0.07, 0.06, deck(x0, 0.9), 1);
      add(V(x0, 0, side * 3.05), V(x0, 1.28, side * 3.05), 0.11, 0.11, deck(x0, 0.85), 1, -1, V(1, 0, 0));
      // where the arch runs under the deck, posts carry it
      if (y0 + 2.1 < -1) add(V(x0, y0 + 2.1, z), V(x0, -0.8, z), 0.24, 0.24, max(deck(x0, 0.6), arch(x0, 1) + 0.6), 1, -1, V(1, 0, 0));
    }
    for (let n = 0; n < HANGERS; n += 1) { const x = hangerAt(n); if (archAt(x) > 0.6) add(V(x, -0.1, z), V(x, archAt(x), z), 0.095, 0.095, hanger(x), 2, n, V(1, 0, 0)); }
  }
  // the beams over the road lie high enough that the great hammer swings under them
  for (let n = 0; n <= BAYS; n += 1) { const x = xOf(n); add(V(x, -0.62, -SIDE), V(x, -0.62, SIDE), 0.22, 0.44, deck(x, 0.35), 0); if (archAt(x) > 12.8 && n % 3 === 0) { add(V(x, archAt(x) + 2.1, -SIDE), V(x, archAt(x) + 2.1, SIDE), 0.2, 0.26, arch(x, 1) + 0.2, 1); } if (archAt(x) < -4) add(V(x, archAt(x), -SIDE), V(x, archAt(x), SIDE), 0.2, 0.26, arch(x, 1) + 0.5, 1); }
  // the plates of the deck, which runs on to the ledges at both ends
  for (const end of [-1, 1]) for (const side of [-1, 1]) for (let n = 0; n < 7; n += 1) { const x0 = end * (46 + n * 2), x1 = x0 + end * 2; add(V(x0, -0.42, side * SIDE), V(x1, -0.42, side * SIDE), 0.3, 0.8, deck(end * 46, 0.2), 0); add(V(x0, 1.15, side * 3.05), V(x1, 1.15, side * 3.05), 0.1, 0.08, deck(end * 46, 0.95), 1); add(V(x1, 0, side * 3.05), V(x1, 1.28, side * 3.05), 0.11, 0.11, deck(end * 46, 0.85), 1, -1, V(1, 0, 0)); add(V(x0, -0.13, side * 1.7), V(x1, -0.13, side * 1.7), 3.38, 0.1, deck(end * 46, 0.5), 3); }
  for (let n = 0; n < BAYS * 2; n += 1) for (let k = 0; k < 4; k += 1) { const x0 = -46 + n, z = -2.55 + 1.7 * k; add(V(x0 + 0.02, -0.13, z), V(x0 + 0.98, -0.13, z), 1.66, 0.1, deck(x0, 0.4 + 0.1 * k), 3); }

  const box = new THREE.BoxGeometry(1, 1, 1, 14, 1, 1), geometry = new THREE.InstancedBufferGeometry(); for (const key of ["position", "normal"]) geometry.setAttribute(key, box.attributes[key]); geometry.setAttribute("aHome", box.attributes.position); geometry.setIndex(box.index);
  const put = (name, size, read) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(read)), size));
  put("aFrom", 3, (one) => one.from.toArray()); put("aTo", 3, (one) => one.to.toArray()); put("aUp", 3, (one) => one.up.toArray()); put("aSize", 2, (one) => [one.high, one.wide]); put("aLook", 4, (one, n) => [one.time, one.kind, (n * 7.31) % 97, one.band]); geometry.instanceCount = list.length;
  const uniforms = {...light, uBands: {value: new Array(64).fill(0)}, uRing: {value: -9}, uWind: {value: 0}, uTorn: {value: V()}, uBandCol: {value: [new THREE.Color(0xff5a1a), new THREE.Color(0xffd070)]}};
  return solid(new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: PIECE_VERTEX, fragmentShader: PIECE_FRAGMENT})), {uniforms, count: list.length});
}

/** The scrolls of the rail: each rolls itself up from a straight bar under the blow that sets it. */
export function buildScrolls(light, {deck}) {
  const strip = new THREE.PlaneGeometry(1, 1, 64, 5), place = [], look = [], geometry = new THREE.InstancedBufferGeometry(); geometry.setAttribute("position", strip.attributes.position); geometry.setIndex(strip.index);
  for (const side of [-1, 1]) for (let n = 0; n < 184; n += 1) { const x = -45.75 + n * 0.5; place.push(x, 0.68, side * 3.05, n % 2 ? 1 : -1); look.push(deck(x, 0.97) + 0.12 * (n % 4), (n * 3.7) % 41); }
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(place), 4)); geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(new Float32Array(look), 2)); geometry.instanceCount = look.length / 2;
  return solid(new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: light, side: THREE.DoubleSide, vertexShader: `uniform float uT; attribute vec4 aPlace; attribute vec2 aLook; varying vec3 vAt, vNormal_, vHome; varying float vHeat;
      vec2 roll(float s, float much) { float a = s * much * 7.6, r = 0.052 * s * 7.6 * 0.62 + 0.03; vec2 curled = vec2(cos(a), sin(a)) * r, plain = vec2(0.0, s * 0.9); return mix(plain, curled, much); }
      void main() { float since = uT - aLook.x, much = smoothstep(-0.5, 0.35, since), s = position.x + 0.5, turn = position.y * 6.28318, e = 0.004; vec2 q = roll(s, much), d = normalize(roll(s + e, much) - roll(s - e, much) + 1e-6), side = vec2(-d.y, d.x); float thick = 0.017 * (0.6 + 0.6 * s); vec3 p = vec3(q + side * cos(turn) * thick, sin(turn) * thick * 1.5); p.x *= aPlace.w; p.y = p.y * (mod(aLook.y, 2.0) < 1.0 ? 1.0 : -1.0); vNormal_ = vec3(side.x * cos(turn) * aPlace.w, side.y * cos(turn), sin(turn)); vAt = aPlace.xyz + p; vHeat = since < 0.0 ? 0.85 : 0.95 * exp(-since * 0.6); vHome = p * 3.0 + aLook.y; gl_Position = since < -0.6 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_IRON} varying vec3 vAt, vNormal_, vHome; varying float vHeat; void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; gl_FragColor = vec4(hazed(ironAt(n, vAt, view, vHome, vHeat, 0.35), vAt), 1.0); }`})));
}
