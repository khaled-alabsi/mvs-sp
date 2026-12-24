// The city of `streetlamps`: the tram stop, a street of shops, the chip stand, a bridge, a park, a fair at rest, the roofs and the hill above it all.
// Every place is one mesh with one shader, so a cut shows another place at once. The house windows along the street are the song's 64 bands.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./streetlamps-light.js";
import {mix} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const PLACES = {stop: 0, shops: 1, chips: 2, bridge: 3, park: 4, fair: 5, roofs: 6, hill: 7, square: 2, air: 6};
// what a surface is made of
const K = {stone: 0, house: 1, tile: 2, iron: 3, wood: 4, lamp: 5, leaf: 6, cloth: 7, pane: 8, sign: 9};
const FLOOR_HIGH = 3.3, STEP = 2.2;

const box = new THREE.BoxGeometry(1, 1, 1), rod = (r0, r1, long, round = 12) => new THREE.CylinderGeometry(r0, r1, long, round), ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), ring = (r, thick, arc = TAU, round = 40) => new THREE.TorusGeometry(r, thick, 8, round, arc);
class Heap {
  constructor() { Object.assign(this, {place: [], normal: [], look: [], face: []}); }
  /** `tone`: its colour, `seed`: what makes it differ from the next one of its kind. */
  put(geometry, kind, tone, {at = [0, 0, 0], rotate = [0, 0, 0], size = [1, 1, 1], seed = 0} = {}) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry, spot = V(0, 0, 0), matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotate)).scale(V(...size)).setPosition(...at), upright = new THREE.Matrix3().getNormalMatrix(matrix), colour = new THREE.Color(tone);
    for (let n = 0; n < flat.attributes.position.count; n += 1) {
      spot.fromBufferAttribute(flat.attributes.position, n).applyMatrix4(matrix); this.place.push(spot.x, spot.y, spot.z);
      const from = [spot.x, spot.y, spot.z];
      spot.fromBufferAttribute(flat.attributes.normal, n).applyMatrix3(upright).normalize(); this.normal.push(spot.x, spot.y, spot.z);
      this.look.push(colour.r, colour.g, colour.b, kind);
      this.face.push(Math.abs(spot.z) > Math.abs(spot.x) ? from[0] - at[0] + size[0] / 2 : from[2] - at[2] + size[2] / 2, from[1], seed);
    }
    return this;
  }
  build(material) {
    const geometry = new THREE.BufferGeometry();
    for (const [name, list, size] of [["position", this.place, 3], ["normal", this.normal, 3], ["aLook", this.look, 4], ["aFace", this.face, 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }
}

const GLSL_HOUSE = `
  uniform float uBands[64], uWake, uAllLit;
  // a house front in its own metres: plaster or brick, sills, and windows that light from the ground up as loud as their band is
  vec3 houseOf(vec2 p, float seed, vec3 tone, vec3 n, vec3 at, vec3 view, out vec3 own, out float glassy) {
    own = vec3(0.0); glassy = 0.0; seed = floor(seed * 9.0 + 0.5); float near = smoothstep(70.0, 12.0, distance(cameraPosition, at)), isBrick = step(0.5, hash(vec3(seed, 1.0, 1.0)));
    vec2 b = vec2(p.x / 0.27, p.y / 0.09); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 inB = abs(fract(b) - 0.5); float seam = smoothstep(0.42, 0.48, max(inB.x, inB.y - 0.06)) * near * isBrick, one = hash(vec3(floor(b), seed));
    vec3 wall = tone * (0.78 + 0.35 * fbm(vec3(p * 0.7, seed))) * mix(1.0, mix(0.8 + 0.4 * one, 0.55, seam), isBrick * mix(0.5, 1.0, near)); wall *= 1.0 - 0.35 * smoothstep(0.4, 0.75, fbm(vec3(p.x * 2.4, p.y * 0.35, seed + 3.0))) - 0.25 * smoothstep(1.2, 0.0, p.y);
    float floor_ = floor(p.y / ${FLOOR_HIGH}), col = floor(p.x / ${STEP}), y = fract(p.y / ${FLOOR_HIGH}) * ${FLOOR_HIGH}, x = fract(p.x / ${STEP}) * ${STEP} - ${STEP / 2}; bool shop = floor_ < 0.5; vec2 mid = shop ? vec2(0.0, 1.45) : vec2(0.0, 1.65), half_ = shop ? vec2(0.92, 1.05) : vec2(0.52, 0.86); vec2 q = vec2(x, y) - mid;
    if (n.y > 0.3 || abs(n.y) > 0.5) return wall; float edge = max(abs(q.x) - half_.x, abs(q.y) - half_.y);
    if (edge < 0.0) {
      float number = hash(vec3(col, floor_, seed + 7.0)), band = uBands[int(clamp(floor(at.x / ${STEP}) + 32.0, 0.0, 63.0))], lit_ = max(smoothstep(0.0, 0.12, band * 1.5 - floor_ * 0.17 - 0.02) * uWake * step(0.08, number), step(0.86, number)); lit_ = max(lit_, uAllLit * step(0.25, number)); if (shop) lit_ = 0.35 + 0.5 * step(0.4, number);
      float bar = shop ? 0.0 : max(smoothstep(0.035, 0.02, abs(q.x)), smoothstep(0.035, 0.02, abs(q.y - 0.28))); float rim = smoothstep(-0.07, -0.05, edge);
      // a room behind the pane: the eye sees its back wall, its lamp, a curtain, a plant
      vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), n)); vec3 in_ = -view; float deep = max(-dot(in_, n), 0.12); vec2 back = q + vec2(dot(in_, across), in_.y) / deep * (shop ? 1.8 : 1.3); vec3 warm = mix(vec3(1.0, 0.62, 0.28), mix(vec3(1.0, 0.8, 0.52), vec3(0.62, 0.8, 1.0), step(0.86, fract(number * 7.7))), fract(number * 3.3));
      float room = 0.5 + 0.5 * exp(-dot(back - vec2(0.0, 0.5), back - vec2(0.0, 0.5)) * 0.9), things = smoothstep(0.55, 0.6, noise(vec3(back * vec2(2.2, 1.3) + number * 40.0, seed))) * step(back.y, 0.2 + number * 0.4); room *= 1.0 - 0.65 * things; float cloth = shop ? 0.0 : smoothstep(half_.x * (0.45 + 0.3 * number), half_.x * (0.5 + 0.3 * number), abs(q.x)); room = mix(room, 0.55 + 0.25 * sin(q.x * 42.0), cloth * 0.8);
      own = warm * room * lit_ * (shop ? 0.9 : 1.15) * (1.0 - bar) * (1.0 - rim); glassy = (1.0 - rim) * (1.0 - bar); return mix(vec3(0.02, 0.025, 0.035), vec3(0.55, 0.53, 0.48) * mix(vec3(1.0), tone, 0.4), max(rim, bar));
    }
    float sill = smoothstep(0.03, 0.0, abs(q.y + half_.y + 0.1) - 0.07) * step(abs(q.x), half_.x + 0.16), frame = smoothstep(0.13, 0.1, edge); wall = mix(wall, vec3(0.5, 0.47, 0.42) * mix(vec3(1.0), tone, 0.3), max(sill, frame * 0.8)); float ledge = smoothstep(0.1, 0.07, abs(y - 0.1)); wall = mix(wall, wall * 1.35, ledge); return wall;
  }`;

export function buildCityMaterial(light, own, instanced = false) {
  return new THREE.ShaderMaterial({uniforms: {...light, ...own}, side: THREE.DoubleSide, defines: instanced ? {MANY: 1} : {},
    vertexShader: `${GLSL_NOISE} attribute vec4 aLook; attribute vec3 aFace; varying vec3 vAt, vNormal_, vFace; varying vec4 vLook; uniform float uTime, uSink, uHole, uFloat;
      #ifdef MANY
      attribute vec4 aSpot, aSize;
      #endif
      void main() { vNormal_ = normal; vLook = aLook; vFace = aFace; vec3 p = position;
      #ifdef MANY
        float c = cos(aSpot.w + uFloat * (aSize.w * 6.0 + uTime * 0.12 * (aSize.w - 0.5))), s = sin(aSpot.w + uFloat * (aSize.w * 6.0 + uTime * 0.12 * (aSize.w - 0.5))); p *= aSize.xyz; vFace = vec3((abs(normal.z) > 0.5 ? position.x * aSize.x : position.z * aSize.z) + aSize.x * 0.5, p.y, aSize.w * 90.0); p.xz = mat2(c, s, -s, c) * p.xz; vNormal_.xz = mat2(c, s, -s, c) * normal.xz; if (uFloat > 0.0) { float tip = 0.35 * sin(aSize.w * 40.0 + uTime * 0.3), ct = cos(tip), st = sin(tip); p.xy = mat2(ct, st, -st, ct) * p.xy; vNormal_.xy = mat2(ct, st, -st, ct) * vNormal_.xy; p.y += uFloat * (fract(aSize.w * 37.0) - 0.5) * 170.0 + 3.0 * sin(uTime * 0.5 + aSize.w * 30.0); if (fract(aSize.w * 91.0) > 0.26) p *= 0.0; } p += vec3(aSpot.x, uSink, aSpot.z); vLook = vec4(mix(vec3(0.42, 0.3, 0.26), vec3(0.5, 0.46, 0.42), fract(aSize.w * 7.0)) * (0.6 + 0.5 * fract(aSize.w * 13.0)), normal.y > 0.5 ? 0.0 : 1.0); if (length(aSpot.xz) < uHole) p = vec3(0.0, -999.0, 0.0);
      #endif
        if (abs(aLook.w - 6.0) < 0.1) p.xz += (vec2(noise(p * 0.7 + uTime * 0.6), noise(p * 0.7 + 7.0 + uTime * 0.6)) - 0.5) * 0.24 + (vec2(noise(p * 6.0 + uTime * 2.0), noise(p * 6.0 + 9.0 + uTime * 2.0)) - 0.5) * 0.07;
        vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * vNormal_; gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_HOUSE} uniform sampler2D uSign; uniform float uFair; uniform vec3 uTouch; varying vec3 vAt, vNormal_, vFace; varying vec4 vLook;
      void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt), tone = vLook.rgb, own = vec3(0.0), c; if (dot(n, view) < 0.0) n = -n; float kind = floor(vLook.w + 0.5), rough = 0.8, shine = 0.12, glassy = 0.0; vec3 q = vAt * 6.0; vec3 bump = vec3(noise(q), noise(q + 5.0), noise(q + 9.0)) - 0.5;
        if (kind == 1.0) tone = houseOf(vFace.xy, vFace.z, tone, n, vAt, view, own, glassy);
        else if (kind == 0.0) { tone *= 0.7 + 0.55 * fbm(vAt * 1.6); n = normalize(n + bump * 0.35); }
        else if (kind == 2.0) { vec2 t = vec2(vAt.x * 3.2, (vAt.y + abs(vAt.z) * 0.6) * 3.4); t.x += 0.5 * mod(floor(t.y), 2.0); float wave_ = fract(t.y); tone *= (0.6 + 0.5 * wave_) * (0.75 + 0.45 * hash(vec3(floor(t), 1.0))); n = normalize(n + vec3((fract(t.x) - 0.5) * 0.7, 0.0, 0.0)); rough = 0.5; shine = 0.4; }
        else if (kind == 3.0) { float rust = smoothstep(0.58, 0.7, fbm(vAt * 3.0)); tone = mix(tone, vec3(0.3, 0.14, 0.06), rust * 0.7); rough = 0.35; shine = 0.8; n = normalize(n + bump * 0.15); }
        else if (kind == 4.0) { tone *= 0.6 + 0.7 * noise(vec3(vAt.x * 1.2, vAt.y * 16.0, vAt.z * 16.0)); n = normalize(n + bump * 0.3); rough = 0.6; }
        else if (kind == 6.0) { tone *= 0.55 + 0.9 * hash(floor(vAt * 3.0)); n = normalize(n + vec3(0.0, 0.5, 0.0)); }
        else if (kind == 7.0) tone = mix(tone, vec3(0.82, 0.78, 0.7), step(0.5, fract(vFace.x * 1.6))) * (0.85 + 0.3 * noise(vAt * 9.0));
        else if (kind == 9.0) { vec4 s = texture2D(uSign, vec2(vFace.x / 2.6, (vFace.y - vFace.z) / 0.9)); tone = mix(s.rgb, vec3(0.3, 0.14, 0.07), smoothstep(0.64, 0.7, fbm(vAt * 5.0))); if (vNormal_.z < 0.5) tone = vec3(0.12, 0.13, 0.14); rough = 0.2; shine = 1.0; }
        else if (kind == 10.0) { vec2 s = vAt.xz / vec2(0.26, 0.18); s.x += 0.5 * mod(floor(s.y), 2.0); vec2 f = abs(fract(s) - 0.5); float gap = smoothstep(0.36, 0.5, max(f.x, f.y)) * smoothstep(45.0, 8.0, distance(cameraPosition, vAt)); tone *= (0.65 + 0.6 * hash(vec3(floor(s), 1.0))) * (1.0 - 0.6 * gap); rough = 0.4; shine = 0.4; float shade = 1.0; for (int k = 0; k < 4; k++) shade *= 1.0 - 0.7 * smoothstep(uFeet[k].w * 1.5, uFeet[k].w * 0.5, length(vAt.xz - uFeet[k].xz)) * smoothstep(0.5, 0.0, abs(vAt.y - uFeet[k].y)); tone *= shade; own = smears(vAt, n, view, 0.35) * shade; }
        if (kind == 5.0) { float on = vFace.z > 0.5 ? uFair * (0.55 + 0.45 * sin(uTime * 9.0 + vFace.z * 2.4 + vAt.x * 0.6)) : 1.0; c = tone * (0.08 + 1.7 * on) * (0.55 + 0.45 * max(dot(n, view), 0.0)); }
        else { c = lit(tone, n, vAt, view, rough, shine) + own;
          if (kind == 8.0) glassy = 1.0; if (glassy > 0.0) { vec3 r = reflect(-view, n); float rim = pow(1.0 - max(dot(n, view), 0.0), 4.0); c += (skyOf(normalize(vec3(r.x, abs(r.y) + 0.02, r.z)), 1.0) * (0.1 + 0.9 * rim) + smears(vAt, n, view, 0.35)) * glassy; if (kind == 8.0) c += vLook.rgb * 0.9; } }
        gl_FragColor = vec4(hazed(c, vAt) + own * 0.4 * smoothstep(20.0, 120.0, distance(cameraPosition, vAt)), 1.0); }`});
}

function paintSign() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 354}), pen = canvas.getContext("2d");
  pen.fillStyle = "#e9dcb8"; pen.fillRect(0, 0, 1024, 354); pen.fillStyle = "#1f4a63"; pen.fillRect(18, 18, 988, 318); pen.strokeStyle = "#e9dcb8"; pen.lineWidth = 7; pen.strokeRect(36, 36, 952, 282);
  pen.fillStyle = "#f3e8c8"; pen.font = "700 190px Georgia, serif"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText("PJ ABSI", 512, 188);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8; texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const WALLS = [0x9c5a42, 0xb98a5e, 0x7d8a86, 0xa8745c, 0x8b6f8a, 0xc2a070, 0x6d7f93, 0xa05048, 0x8f9a72, 0xb87860];
/** A row of houses along x whose fronts look towards `facing` (1: towards +z). */
function putRow(heap, random, {from, to, z, facing, low = 3, high = 6, awnings = false}) {
  let x = from;
  while (x < to) {
    const wide = STEP * (3 + Math.floor(random() * 4)), floors = low + Math.floor(random() * (high - low + 1)), tall = floors * FLOOR_HIGH + 0.5, deep = 9, seed = random() * 90, mid = x + wide / 2, tone = WALLS[Math.floor(random() * WALLS.length)];
    heap.put(box, K.house, tone, {at: [mid, tall / 2, z - facing * deep / 2], size: [wide - 0.02, tall, deep], seed});
    heap.put(box, K.stone, 0x8c8578, {at: [mid, tall + 0.1, z - facing * (deep / 2 - 0.15)], size: [wide + 0.12, 0.35, deep + 0.4]}).put(box, K.stone, 0x8c8578, {at: [mid, FLOOR_HIGH - 0.02, z + facing * 0.08], size: [wide, 0.2, 0.2]});
    if (random() < 0.65) { const roof = new THREE.BufferGeometry(), h = 2.6 + random() * 1.6, w = wide / 2, d = deep / 2 + 0.3, a = [-w, 0, d], b = [w, 0, d], c = [w, h, 0], e = [-w, h, 0], f = [-w, 0, -d], g = [w, 0, -d]; roof.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, a, c, e, g, f, e, g, e, c, a, e, f, b, g, c].flat(), 3)); roof.computeVertexNormals(); heap.put(roof, K.tile, [0x8a3f2c, 0x5a4a52, 0x74503a][Math.floor(random() * 3)], {at: [mid, tall + 0.27, z - facing * deep / 2]}); heap.put(box, K.stone, 0x7a4a3a, {at: [mid + (random() - 0.5) * wide * 0.6, tall + h * 0.9, z - facing * (deep / 2 + 1)], size: [0.8, 2, 0.8]}); }
    if (awnings) for (let n = 0; n < wide / STEP - 0.5; n += 2) heap.put(box, K.cloth, [0xb2322c, 0x2f6b52, 0x2c4f86, 0xc27a24][Math.floor(random() * 4)], {at: [x + STEP * (n + 0.5) + 0.02, 2.95, z + facing * 0.62], size: [STEP * 0.95, 0.05, 1.3], rotate: [facing * 0.42, 0, 0]});
    x += wide + (random() < 0.12 ? 3 : 0);
  }
}
function putTree(heap, random, x, z, high = 8, y = 0) {
  heap.put(rod(0.12, 0.26, high * 0.5, 9), K.wood, 0x4a3a2e, {at: [x, y + high * 0.25, z]});
  for (let n = 0; n < 4; n += 1) { const a = random() * TAU; heap.put(rod(0.04, 0.1, high * 0.34, 6), K.wood, 0x4a3a2e, {at: [x + Math.cos(a) * high * 0.08, y + high * 0.55, z + Math.sin(a) * high * 0.08], rotate: [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55]}); }
  const leaf = new THREE.CircleGeometry(0.24, 5);
  for (let n = 0; n < 950; n += 1) { const a = random() * TAU, s = random(), up = 0.4 + 0.6 * s, r = high * 0.34 * Math.sin((s * 0.9 + 0.08) * Math.PI) ** 0.6 * (0.55 + 0.45 * Math.sqrt(random())); heap.put(leaf, K.leaf, random() < 0.5 ? 0x4f7a34 : 0x6d8f3c, {at: [x + Math.cos(a) * r, y + high * up, z + Math.sin(a) * r], rotate: [random() * 3, random() * 3, random() * 3]}); }
}
function putBench(heap, x, z, turn = 0) { for (const dy of [0.45, 0.72, 0.9]) heap.put(box, K.wood, 0x7a5232, {at: [x, dy, z - (dy > 0.5 ? 0.28 : 0)], size: [1.9, dy > 0.5 ? 0.12 : 0.06, dy > 0.5 ? 0.05 : 0.5], rotate: [0, turn, 0]}); for (const dx of [-0.8, 0.8]) heap.put(box, K.iron, 0x22302c, {at: [x + dx, 0.24, z - 0.1], size: [0.07, 0.48, 0.5]}); }
function putSignal(heap, x, z, facing) {
  heap.put(rod(0.06, 0.09, 3.6), K.iron, 0x2a3336, {at: [x, 1.8, z]}).put(box, K.iron, 0x1b2224, {at: [x, 3.3, z + facing * 0.12], size: [0.36, 1.0, 0.24]});
  [[0.32, 0x1a0503], [0, 0x1a1003], [-0.32, 0x2cff8a]].forEach(([dy, tone]) => heap.put(ball(0.115), dy < 0 ? K.lamp : K.pane, tone, {at: [x, 3.3 + dy, z + facing * 0.24]}).put(rod(0.15, 0.15, 0.16, 16), K.iron, 0x1b2224, {at: [x, 3.36 + dy, z + facing * 0.29], rotate: [Math.PI / 2, 0, 0], size: [1, 1, 0.6]}));
}
function putBird(heap, x, y, z, turn = 0, tone = 0x707684) { const c = Math.cos(turn), s = -Math.sin(turn); heap.put(ball(0.13), K.stone, tone, {at: [x, y + 0.13, z], size: [1.35, 0.95, 0.9], rotate: [0, turn, 0]}).put(ball(0.066), K.stone, tone, {at: [x + c * 0.13, y + 0.24, z + s * 0.13]}).put(new THREE.ConeGeometry(0.018, 0.06, 6), K.stone, 0xc09050, {at: [x + c * 0.21, y + 0.235, z + s * 0.21], rotate: [0, turn, -Math.PI / 2]}).put(box, K.stone, tone, {at: [x - c * 0.2, y + 0.12, z - s * 0.2], size: [0.18, 0.02, 0.1], rotate: [0, turn, 0]}); }
function putCat(heap, x, y, z, turn = 0) { const c = Math.cos(turn), s = -Math.sin(turn), tone = 0x2a2524; heap.put(ball(0.17), K.stone, tone, {at: [x, y + 0.2, z], size: [0.95, 1.25, 0.8]}).put(ball(0.11), K.stone, tone, {at: [x + c * 0.06, y + 0.47, z + s * 0.06]}); for (const k of [-1, 1]) heap.put(new THREE.ConeGeometry(0.045, 0.1, 5), K.stone, tone, {at: [x + c * 0.05 - s * 0.055 * k, y + 0.59, z + s * 0.05 + c * 0.055 * k]}).put(ball(0.016), K.lamp, 0xd8ff7a, {at: [x + c * 0.16 - s * 0.04 * k, y + 0.49, z + s * 0.16 + c * 0.04 * k]}); heap.put(ring(0.2, 0.03, Math.PI * 1.1, 16), K.stone, tone, {at: [x - c * 0.2, y + 0.08, z - s * 0.2], rotate: [Math.PI / 2, 0, 1]}); }
function putString(heap, a, b, count, sag = 1.2) { for (let n = 0; n <= count; n += 1) { const s = n / count, y = mix(a[1], b[1], s) - sag * 4 * s * (1 - s); heap.put(ball(0.075, 8, 6), K.lamp, [0xffb54a, 0xff6a4a, 0x7fd0ff, 0xffe08a][n % 4], {at: [mix(a[0], b[0], s), y, mix(a[2], b[2], s)], seed: 0}); if (n) { const p = (n - 1) / count, m = (s + p) / 2, dx = (b[0] - a[0]) / count, dz = (b[2] - a[2]) / count, y0 = mix(a[1], b[1], p) - sag * 4 * p * (1 - p), long = Math.hypot(dx, y - y0, dz), geometry = rod(0.012, 0.012, long, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(dx, y - y0, dz).normalize())); heap.put(geometry, K.iron, 0x16181c, {at: [mix(a[0], b[0], m), (y + y0) / 2 + 0.07, mix(a[2], b[2], m)]}); } } }

/** The tram: cream and red, warm windows, a red tail light. Its middle stands at x 0, its front looks to +x. */
export function buildTram(material) {
  const heap = new Heap(), long = 15;
  heap.put(box, K.stone, 0x9c2a22, {at: [0, 1.05, 0], size: [long, 1.1, 2.3]}).put(box, K.stone, 0xd8c49a, {at: [0, 1.68, 0], size: [long + 0.04, 0.16, 2.36]}).put(box, K.stone, 0xe2d2ac, {at: [0, 2.98, 0], size: [long, 0.34, 2.34]}).put(box, K.iron, 0x4a4e52, {at: [0, 3.25, 0], size: [long - 1, 0.22, 1.9]});
  for (const side of [-1, 1]) for (let n = 0; n < 8; n += 1) heap.put(box, K.lamp, 0xffc070, {at: [-6.4 + n * 1.83, 2.28, side * 1.12], size: [1.58, 0.98, 0.06]}).put(box, K.stone, 0xd8c49a, {at: [-7.32 + n * 1.83, 2.28, side * 1.13], size: [0.24, 1.1, 0.1]});
  for (const side of [-1, 1]) heap.put(box, K.lamp, 0xffc070, {at: [side * (long / 2 - 0.02), 2.3, 0], size: [0.08, 0.95, 1.9]});
  for (const z of [-0.8, 0.8]) heap.put(ball(0.13), K.lamp, 0xff2414, {at: [-long / 2 - 0.02, 1.0, z]}).put(ball(0.16), K.lamp, 0xfff0c4, {at: [long / 2 + 0.02, 1.0, z]});
  for (const x of [-4.6, 4.6]) for (const d of [-0.9, 0.9]) heap.put(rod(0.42, 0.42, 2.0, 20), K.iron, 0x202428, {at: [x + d, 0.44, 0], rotate: [Math.PI / 2, 0, 0]});
  for (const s of [-1, 1]) heap.put(rod(0.03, 0.03, 1.9, 6), K.iron, 0x303438, {at: [s * 0.45, 4.1, 0], rotate: [0, 0, s * 0.55]});
  heap.put(rod(0.03, 0.03, 1.8, 6), K.iron, 0x303438, {at: [0, 4.93, 0], rotate: [Math.PI / 2, 0, 0]});
  return heap.build(material);
}

// Every place as [what stands there, how the two walk through it]. The walk is always along +x; `ground` gives its height there
const BUILD = {
  stop(heap, random) {
    putRow(heap, random, {from: -78, to: 78, z: -11, facing: 1}); putRow(heap, random, {from: -78, to: 78, z: 19, facing: -1, low: 3, high: 5});
    // the shelter
    for (const x of [-7.6, -2.4]) for (const z of [-5.4, -3.6]) heap.put(rod(0.06, 0.06, 2.7), K.iron, 0x2a4a44, {at: [x, 1.35, z]});
    heap.put(box, K.iron, 0x2a4a44, {at: [-5, 2.75, -4.5], size: [5.9, 0.12, 2.5]}).put(box, K.pane, 0x0a1418, {at: [-5, 1.5, -5.4], size: [5.1, 2.0, 0.04]}); putBench(heap, -5, -4.9); heap.put(box, K.lamp, 0xcfe8ff, {at: [-5, 2.66, -4.5], size: [3.6, 0.05, 0.16]});
    // the kiosk with its enamel sign, and pigeons asleep on its roof
    heap.put(rod(1.6, 1.6, 2.7, 8), K.stone, 0x2f5a4e, {at: [6.5, 1.35, -6]}).put(new THREE.ConeGeometry(2.3, 1.1, 8), K.tile, 0x6a3a30, {at: [6.5, 3.25, -6]}).put(box, K.sign, 0xffffff, {at: [6.5, 1.75, -4.42], size: [2.6, 0.9, 0.05], seed: 1.3}); [0, 0.8, 1.5].forEach((d, n) => putBird(heap, 5.7 + d, 2.98 + (n === 1 ? 0.13 : 0), -4.75 + (n === 1 ? -0.2 : 0), -1.4 + n * 0.3));
    heap.put(rod(0.05, 0.07, 3.2), K.iron, 0x2a3336, {at: [1.2, 1.6, -3.2]}).put(rod(0.4, 0.4, 0.05, 28), K.stone, 0xd9b23a, {at: [1.2, 3.1, -3.16], rotate: [Math.PI / 2, 0, 0]});
    for (const x of [-30, 0, 30]) heap.put(rod(0.018, 0.018, 30, 5), K.iron, 0x15181c, {at: [x, 7.6, 4], rotate: [Math.PI / 2, 0, 0]}); heap.put(rod(0.02, 0.02, 156, 5), K.iron, 0x15181c, {at: [0, 7.2, 5.6], rotate: [0, 0, Math.PI / 2]}); putCat(heap, 12.2, 0, -5.6, -1.1);
  },
  shops(heap, random) {
    putRow(heap, random, {from: -78, to: 78, z: -8, facing: 1, awnings: true}); putRow(heap, random, {from: -78, to: 78, z: 17, facing: -1, awnings: true, high: 5});
    for (let n = 0; n < 12; n += 1) { if (n % 2) putSignal(heap, -66 + n * 12, 5.2, -1); putSignal(heap, -60 + n * 12, -4.6, 1); }
    for (const x of [-25, -7, 11, 29]) { heap.put(rod(0.34, 0.3, 0.8, 14), K.iron, 0x37413c, {at: [x, 0.4, -5.6]}); putBench(heap, x + 5, -6.4); } for (let n = 0; n < 4; n += 1) putString(heap, [-30 + n * 18, 8.2, -7.6], [-24 + n * 18, 8.6, 16.6], 26, 1.4);
    // a bicycle against the wall
    for (const d of [0, 1.1]) heap.put(ring(0.34, 0.025), K.iron, 0x1c2022, {at: [3 + d, 0.36, -7.2]}); [[3.3, 0.62, 0.6, 1.1], [3.62, 0.62, 0.6, -0.35], [3.5, 0.86, 0.62, 1.55], [4.05, 0.62, 0.6, 0.25]].forEach(([x, y, long, a]) => heap.put(rod(0.022, 0.022, long, 6), K.iron, 0xa03028, {at: [x, y, -7.2], rotate: [0, 0, a]}));
  },
  chips(heap, random) {
    putRow(heap, random, {from: -80, to: 80, z: -17, facing: 1, low: 4, high: 6}); putRow(heap, random, {from: -80, to: 80, z: 24, facing: -1});
    // the stand: a wooden box on wheels with a striped roof, warm inside
    heap.put(box, K.wood, 0xb84a30, {at: [0, 1.0, -7], size: [5.4, 1.3, 2.6]}).put(box, K.wood, 0xd8b878, {at: [0, 1.72, -5.5], size: [5.6, 0.1, 0.7]}).put(box, K.lamp, 0xffb050, {at: [0, 2.35, -7.9], size: [5.0, 1.15, 0.1]}).put(box, K.cloth, 0xc23a2c, {at: [0, 3.15, -6.1], size: [6.2, 0.09, 3.6], rotate: [0.16, 0, 0]}); for (const x of [-2.65, 2.65]) heap.put(box, K.wood, 0xb84a30, {at: [x, 2.4, -7], size: [0.12, 1.5, 2.5]}); for (const x of [-1.7, 1.7]) heap.put(rod(0.42, 0.42, 0.14, 24), K.iron, 0x262a2c, {at: [x, 0.42, -5.62], rotate: [Math.PI / 2, 0, 0]});
    for (const x of [-1.6, -0.9, 0.7, 1.9]) heap.put(rod(0.11, 0.08, 0.3, 12), K.stone, [0xd8c23a, 0xc0382a, 0xe8e2d0, 0x3a7a4a][Math.floor(random() * 4)], {at: [x, 1.92, -5.5]});
    // a great paper cone of chips as its sign
    heap.put(new THREE.ConeGeometry(0.62, 1.5, 24, 1, true), K.cloth, 0xc23a2c, {at: [2.2, 4.4, -5.6], rotate: [Math.PI, 0, 0.12]}); for (let n = 0; n < 16; n += 1) heap.put(box, K.lamp, 0xe09a28, {at: [2.1 + (random() - 0.5) * 0.8, 5.3 + random() * 0.3, -5.6 + (random() - 0.5) * 0.7], size: [0.1, 0.9, 0.1], rotate: [(random() - 0.5) * 0.7, random(), (random() - 0.5) * 0.7]});
    heap.put(box, K.stone, 0x8c7f6e, {at: [-14, 0.4, -3.6], size: [9, 0.8, 0.7]}); for (let n = 0; n < 3; n += 1) putString(heap, [-16 + n * 11, 7.4, -16.6], [-12 + n * 11, 6.8, 6], 22, 1.6); for (const x of [-21, 15, 27]) putTree(heap, random, x, -9, 8); putCat(heap, -11.5, 0.8, -3.6, -1.4);
  },
  // an open square with a fountain, for the great dance
  square(heap) { heap.put(rod(3.2, 3.4, 0.7, 40), K.stone, 0x9a8c78, {at: [0, 0.35, 0]}).put(rod(2.9, 2.9, 0.1, 40), K.pane, 0x06141c, {at: [0, 0.7, 0]}).put(rod(0.3, 0.5, 2.6, 16), K.stone, 0x9a8c78, {at: [0, 1.6, 0]}).put(rod(1.3, 0.5, 0.4, 28), K.stone, 0x9a8c78, {at: [0, 2.9, 0]}); },
  air() {},
  bridge(heap) {
    heap.put(box, 10, 0x6a6560, {at: [0, -0.3, 0.1], size: [150, 0.6, 9.4]});
    for (const z of [-4.2, 4.4]) { heap.put(box, K.stone, 0x9a8c78, {at: [0, 0.12, z], size: [150, 0.3, 0.7]}).put(box, K.stone, 0xa89a84, {at: [0, 1.08, z], size: [150, 0.2, 0.62]}); for (let n = -62; n < 62; n += 1) heap.put(rod(0.12, 0.16, 0.76, 9), K.stone, 0x9a8c78, {at: [n * 1.2, 0.62, z]}); for (let n = -7; n <= 7; n += 1) heap.put(box, K.stone, 0x8c7e6a, {at: [n * 10, 0.75, z], size: [1.0, 1.5, 0.95]}).put(ball(0.42), K.stone, 0x8c7e6a, {at: [n * 10, 1.8, z]}); }
    for (let n = -4; n <= 4; n += 1) heap.put(box, K.stone, 0x7c6f5e, {at: [n * 18, -4.6, 0.1], size: [3, 8.4, 10]}).put(ring(7.6, 0.9, Math.PI, 30), K.stone, 0x8a7c68, {at: [n * 18 + 9, -7.6, 4.7]}).put(ring(7.6, 0.9, Math.PI, 30), K.stone, 0x8a7c68, {at: [n * 18 + 9, -7.6, -4.5]});
  },
  park(heap, random) { for (let n = 0; n < 15; n += 1) { const x = -42 + n * 6 + (random() - 0.5) * 3; putTree(heap, random, x, -9 - random() * 9, 7 + random() * 4); } for (const x of [-30, -12, 24, 38]) putTree(heap, random, x, 21 + random() * 6, 8); for (const x of [-14, 3, 20]) putBench(heap, x, -3.6); for (let n = 0; n < 70; n += 1) { const x = -38 + random() * 76, z = -4 - random() * 4; heap.put(rod(0.008, 0.012, 0.4, 5), K.leaf, 0x4f7a34, {at: [x, 0.2, z]}).put(ball(0.055, 8, 6), K.stone, [0xd83a28, 0xe8c83a, 0xd86a9a][n % 3], {at: [x, 0.42, z]}); } putBird(heap, 3.5, 0.92, -3.86, -1.3); },
  fair(heap, random) {
    // the great wheel, the carousel under its tent, a row of stalls
    const cx = 9, cy = 13, cz = -22; for (const dz of [-0.9, 0.9]) { heap.put(ring(11, 0.16, TAU, 90), K.iron, 0xb0a894, {at: [cx, cy, cz + dz]}).put(ring(9.6, 0.09, TAU, 90), K.iron, 0xb0a894, {at: [cx, cy, cz + dz]}); for (let n = 0; n < 8; n += 1) heap.put(rod(0.07, 0.07, 22, 6), K.iron, 0xb0a894, {at: [cx, cy, cz + dz], rotate: [0, 0, (n / 8) * Math.PI]}); for (const s of [-1, 1]) heap.put(rod(0.2, 0.26, 14.6, 10), K.iron, 0x8a3028, {at: [cx + s * 3, cy - 6.6, cz + dz * 1.6], rotate: [0, 0, s * 0.44]}); }
    for (let n = 0; n < 16; n += 1) { const a = (n / 16) * TAU; heap.put(rod(0.8, 0.6, 0.9, 12), K.cloth, [0xc23a2c, 0x2f6b9a, 0xd8a030, 0x3a8a5a][n % 4], {at: [cx + Math.cos(a) * 11, cy + Math.sin(a) * 11 - 1.2, cz]}); } for (let n = 0; n < 96; n += 1) { const a = (n / 96) * TAU; heap.put(ball(0.13, 8, 6), K.lamp, [0xffc04a, 0xff5a4a, 0x5ac8ff][n % 3], {at: [cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, cz + 1.2], seed: 1 + (n % 12)}); }
    const kx = -12, kz = -13; heap.put(rod(4.4, 4.6, 0.5, 40), K.wood, 0x9a6a3c, {at: [kx, 0.25, kz]}).put(rod(0.7, 0.7, 5, 20), K.cloth, 0xc23a2c, {at: [kx, 2.7, kz]}).put(new THREE.ConeGeometry(5, 2.6, 28), K.cloth, 0xc23a2c, {at: [kx, 6.2, kz]}).put(ball(0.35), K.lamp, 0xffd070, {at: [kx, 7.6, kz]}); for (let n = 0; n < 12; n += 1) { const a = (n / 12) * TAU, x = kx + Math.cos(a) * 3.6, z = kz + Math.sin(a) * 3.6; heap.put(rod(0.04, 0.04, 4.4, 8), K.iron, 0xd8b060, {at: [x, 2.7, z]}).put(ball(0.42), K.stone, [0xe8dcc0, 0xc88a5a, 0x5a6a9a][n % 3], {at: [x, 1.7, z], size: [1.5, 0.9, 0.7], rotate: [0, -a - Math.PI / 2, 0]}).put(rod(0.1, 0.2, 0.7, 8), K.stone, [0xe8dcc0, 0xc88a5a, 0x5a6a9a][n % 3], {at: [x - Math.sin(a) * -0.55, 2.15, z - Math.cos(a) * 0.55], rotate: [0, -a, 0]}).put(ball(0.11, 8, 6), K.lamp, 0xffc04a, {at: [kx + Math.cos(a) * 4.9, 4.95, kz + Math.sin(a) * 4.9], seed: 2 + n % 5}); }
    for (let n = 0; n < 5; n += 1) { const x = -34 + n * 17 + (n > 1 ? 6 : 0); heap.put(box, K.wood, [0x3a6a8a, 0xb84a30, 0x5a8a4a, 0xc08a30, 0x7a4a8a][n], {at: [x, 1.4, 15], size: [5, 2.8, 3]}).put(box, K.cloth, 0xc23a2c, {at: [x, 3.2, 14], size: [5.8, 0.1, 4.2], rotate: [-0.2, 0, 0]}); } for (let n = 0; n < 4; n += 1) putString(heap, [-34 + n * 18, 6.4, -7], [-26 + n * 18, 6.8, 13], 24, 1.5);
    for (let n = 0; n < 6; n += 1) heap.put(rod(0.06, 0.08, 6.6), K.iron, 0x2a3336, {at: [-34 + n * 18, 3.3, -7]});
  },
  roofs(heap, random) {
    // one long flat ridge to walk on; beside it roofs that fall away, with chimneys and lit garrets
    for (let n = -6; n <= 6; n += 1) { const x = n * 12, tone = [0x8a3f2c, 0x6a4a42, 0x5a4a52][(n + 6) % 3]; for (const s of [-1, 1]) heap.put(box, K.tile, tone, {at: [x, -3.05, s * 6.4], size: [11.9, 0.3, 11.4], rotate: [s * 0.55, 0, 0]}); heap.put(box, K.house, WALLS[(n + 6) % WALLS.length], {at: [x, -14, 0], size: [11.9, 17, 21], seed: n * 3.3 + 30}); heap.put(box, K.stone, 0x7a4a3a, {at: [x + 3.4, 0.0, -3.4], size: [1.3, 4.6, 0.9]}).put(rod(0.16, 0.2, 0.6, 9), K.stone, 0x9a5a40, {at: [x + 3.1, 2.6, -3.4]}).put(rod(0.16, 0.2, 0.6, 9), K.stone, 0x9a5a40, {at: [x + 3.75, 2.6, -3.4]}); heap.put(box, K.wood, 0x8a7a66, {at: [x - 2.6, -2.0, 4.6], size: [1.9, 1.8, 2.4]}).put(box, K.lamp, 0xffb860, {at: [x - 2.6, -1.95, 5.82], size: [1.3, 1.1, 0.05]}).put(box, K.wood, 0xd8ccb0, {at: [x - 2.6, -1.95, 5.86], size: [0.07, 1.1, 0.05]}); } heap.put(box, K.stone, 0x8a5a48, {at: [0, -0.16, 0], size: [156, 0.32, 3.2]});
    for (const x of [-21, 9, 33]) { heap.put(rod(0.025, 0.03, 3.4, 6), K.iron, 0x9aa0a4, {at: [x, 1.7, -1.35]}); for (let k = 0; k < 4; k += 1) heap.put(rod(0.012, 0.012, 1.3 - k * 0.22, 5), K.iron, 0x9aa0a4, {at: [x, 3.2 - k * 0.3, -1.35], rotate: [0, 0, Math.PI / 2]}); } putCat(heap, 3.4, 2.3, -3.1, -1.5);
  },
  hill(heap, random) { putTree(heap, random, -9, -5, 9); putTree(heap, random, 17, -6.5, 7); putBench(heap, 2, -2.4); for (let n = 0; n < 60; n += 1) { const x = -24 + random() * 48, z = -7 + random() * 12; heap.put(rod(0.008, 0.012, 0.35, 5), K.leaf, 0x4f7a34, {at: [x, 0.17 + hillAt(x, z), z]}).put(ball(0.05, 8, 6), K.stone, [0xe8e2d0, 0xd83a28, 0xe8c83a][n % 3], {at: [x, 0.38 + hillAt(x, z), z]}); } },
};
export const hillAt = (x, z) => -0.0045 * (x * x * 0.5 + z * z) - 0.12 + 0.12 * Math.cos(x * 0.3);

function buildGround(light, own) {
  const place = [], index = [], RINGS = 150, ROUND = 160;
  for (let b = 0; b <= RINGS; b += 1) for (let a = 0; a <= ROUND; a += 1) { const s = b / RINGS, r = 60 * s + 640 * s ** 4, w = (a / ROUND) * TAU; place.push(Math.cos(w) * r, 0, Math.sin(w) * r); if (a < ROUND && b < RINGS) { const n = b * (ROUND + 1) + a; index.push(n, n + 1, n + ROUND + 1, n + 1, n + ROUND + 2, n + ROUND + 1); } }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, ...own}, side: THREE.DoubleSide,
    vertexShader: `uniform int uPlace; uniform float uLift, uTime; varying vec3 vAt; float hill(vec2 p) { return -0.0045 * (p.x * p.x * 0.5 + p.y * p.y) - 0.12 + 0.12 * cos(p.x * 0.3); } void main() { vec3 p = position; if (uPlace == 3) p.y = -7.6; if (uPlace == 6) p.y = -24.0; if (uPlace == 7) p.y = max(hill(p.xz), -58.0); if (uPlace == 1 && uLift > 0.0) { float x = max(p.x - 14.0, 0.0); p.y += 0.0; } p.y += modelMatrix[3][1]; vAt = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform int uPlace; varying vec3 vAt;
      // setts of stone laid in rows; gives the height and how each one's tone differs
      vec2 setts(vec2 p, vec2 size) { p /= size; p.x += 0.5 * mod(floor(p.y), 2.0); vec2 f = abs(fract(p) - 0.5); float d = max(f.x, f.y); return vec2(smoothstep(0.5, 0.36, d), hash(vec3(floor(p), 2.0))); }
      void main() { vec2 p = vAt.xz; vec3 view = normalize(cameraPosition - vAt), n = vec3(0.0, 1.0, 0.0), tone; float far = distance(cameraPosition, vAt), near = smoothstep(55.0, 8.0, far), wet = 0.0, rough = 0.7, puddle = smoothstep(0.55, 0.66, fbm(vec3(p * 0.22, 3.0))); bool isWater = (uPlace == 3) || (uPlace == 4 && p.y > 6.5 + 1.6 * sin(p.x * 0.13) + noise(vec3(p * 0.5, 1.0)));
        bool isRoad = (uPlace == 0 && p.y > 1.9 && p.y < 9.4) || (uPlace == 1 && p.y > 5.9 && p.y < 12.6);
        if (isWater) { vec2 w = p * 1.1 + vec2(0.0, uTime * 0.25); float e = 0.12; vec2 slope = vec2(fbm(vec3(w + vec2(e, 0.0), uTime * 0.35)) - fbm(vec3(w - vec2(e, 0.0), uTime * 0.35)), fbm(vec3(w + vec2(0.0, e), uTime * 0.35)) - fbm(vec3(w - vec2(0.0, e), uTime * 0.35))); n = normalize(vec3(-slope.x * 0.9, 1.0 + far * 0.01, -slope.y * 0.9)); vec3 r = reflect(-view, n); r.y = abs(r.y) + 0.01; r = normalize(r); float glance = 0.12 + 0.88 * pow(1.0 - max(dot(n, view), 0.0), 3.0); vec3 c = mix(vec3(0.01, 0.03, 0.05), skyOf(r, 1.0), glance);
          // the city's lights stand in the water as long wavering strokes
          float a = atan(r.z, r.x) * 60.0 + slope.x * 6.0, one = hash(vec3(floor(a), 4.0, 1.0)); c += mix(vec3(1.0, 0.62, 0.25), vec3(0.6, 0.8, 1.0), step(0.8, one)) * step(0.45, one) * smoothstep(0.5, 0.1, abs(fract(a) - 0.5)) * exp(-r.y * 7.0) * 0.55 * glance; vec3 calm = normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.3)), shine_ = smears(vAt, calm, view, 0.5); c += shine_ / (1.0 + 1.6 * max(shine_.r, max(shine_.g, shine_.b))); gl_FragColor = vec4(hazed(c, vAt), 1.0); return; }
        if (uPlace == 4 || uPlace == 7) { bool path = uPlace == 4 && abs(p.y - 0.4 * sin(p.x * 0.2)) < 2.7 + 0.25 * noise(vec3(p * 2.0, 1.0)); float blade = fbm(vec3(p * vec2(5.0, 5.0), 1.0)), broad = fbm(vec3(p * 0.3, 2.0)); tone = path ? mix(vec3(0.3, 0.24, 0.17), vec3(0.42, 0.34, 0.25), noise(vec3(p * 9.0, 1.0))) : mix(vec3(0.045, 0.1, 0.035), vec3(0.14, 0.22, 0.07), broad * 0.6 + blade * 0.5); vec3 q = vec3(p * 7.0, 1.0); n = normalize(vec3(noise(q) - 0.5, 1.6, noise(q + 5.0) - 0.5)); wet = path ? 0.12 : 0.0; if (uPlace == 7 && vAt.y < -40.0) tone = vec3(0.05, 0.055, 0.07); }
        else if (isRoad) { float grain = noise(vec3(p * 24.0, 1.0)); tone = vec3(0.075, 0.08, 0.09) * (0.75 + 0.5 * grain * near + 0.4 * fbm(vec3(p * 0.6, 1.0))); wet = 0.55 + 0.45 * puddle; rough = 0.45; n = normalize(vec3((noise(vec3(p * 5.0, 1.0)) - 0.5) * 0.12 * (1.0 - puddle), 1.0, (noise(vec3(p * 5.0, 7.0)) - 0.5) * 0.12 * (1.0 - puddle)));
          if (uPlace == 0) for (int k = 0; k < 2; k++) { float d = abs(p.y - (k == 0 ? 4.9 : 6.35)); if (d < 0.05) { tone = vec3(0.5, 0.52, 0.56); wet = 1.3; } else if (d < 0.09) tone *= 0.2; } else if (abs(p.y - 9.2) < 0.08 && fract(p.x / 4.0) < 0.55) tone = vec3(0.6); }
        else { bool plate = uPlace == 3; vec2 s = setts(uPlace == 1 ? p.yx : p, uPlace == 1 ? vec2(0.62, 0.62) : vec2(0.24, 0.17)); float e = 0.02; vec2 size = uPlace == 1 ? vec2(0.62) : vec2(0.24, 0.17); vec2 sx = setts((uPlace == 1 ? p.yx : p) + vec2(e, 0.0), size), sy = setts((uPlace == 1 ? p.yx : p) + vec2(0.0, e), size); vec2 slope = vec2(s.x - sx.x, s.x - sy.x) * near; if (uPlace == 1) slope = slope.yx; n = normalize(vec3(slope.x * 0.5 + (s.y - 0.5) * 0.1, 1.0, slope.y * 0.5 + (fract(s.y * 7.0) - 0.5) * 0.1)); tone = mix(vec3(0.15, 0.145, 0.15), vec3(0.32, 0.29, 0.27), mix(0.5, s.y, near)) * mix(1.0, 0.35 + 0.65 * s.x, near) * (0.7 + 0.5 * fbm(vec3(p * 0.4, 1.0))); wet = mix(0.3, 1.0, puddle); n = normalize(mix(n, vec3(0.0, 1.0, 0.0), puddle * 0.85)); rough = 0.5; }
        float curb = (uPlace == 0 ? smoothstep(0.16, 0.12, abs(p.y - 1.8)) : uPlace == 1 ? smoothstep(0.16, 0.12, abs(p.y - 5.8)) : 0.0); tone = mix(tone, vec3(0.42, 0.4, 0.37), curb);
        // the feet's own small shade
        float shade = 1.0; for (int k = 0; k < 4; k++) { vec3 d = vAt - uFeet[k].xyz; shade *= 1.0 - 0.7 * smoothstep(uFeet[k].w * 1.5, uFeet[k].w * 0.5, length(d.xz)) * smoothstep(0.5, 0.0, abs(d.y)); }
        vec3 c = lit(tone, n, vAt, view, rough, 0.35 * wet) * shade; vec3 r = reflect(-view, n); r.y = abs(r.y) + 0.02; float glance = 0.03 + 0.97 * pow(1.0 - max(dot(n, view), 0.0), 5.0);
        c += skyOf(normalize(r), 0.0) * glance * wet * 0.75 + smears(vAt, n, view, wet * (0.16 + 0.84 * glance) * 0.9) * shade; gl_FragColor = vec4(hazed(c, vAt), 1.0); }`}));
  mesh.frustumCulled = false;
  return mesh;
}

export function buildCity(light, random) {
  const own = {uBands: {value: new Float32Array(64)}, uWake: {value: 1}, uAllLit: {value: 0}, uSign: {value: paintSign()}, uFair: {value: 0}, uTouch: {value: V(0, 0, 0)}, uPlace: {value: 0}, uSink: {value: 0}, uHole: {value: 60}, uLift: {value: 0}, uFloat: {value: 0}};
  const group = new THREE.Group(), material = buildCityMaterial(light, own), ground = buildGround(light, own), places = {};
  for (const [name, build] of Object.entries(BUILD)) { const heap = new Heap(); build(heap, random); places[name] = heap.build(material); places[name].visible = false; group.add(places[name]); }

  // the rest of the city: some 1900 houses in crooked rows out to the haze
  const MOST = 1900, many = new THREE.InstancedBufferGeometry(), one = box.toNonIndexed().translate(0, 0.5, 0), spots = new Float32Array(MOST * 4), sizes = new Float32Array(MOST * 4), count = one.attributes.position.count;
  many.setAttribute("position", one.attributes.position); many.setAttribute("normal", one.attributes.normal); many.setAttribute("aLook", new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4)); many.setAttribute("aFace", new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  for (let n = 0; n < MOST; n += 1) { const a = random() * TAU, r = 34 + 330 * Math.sqrt(random()), x = Math.round((Math.cos(a) * r) / 15) * 15 + (random() - 0.5) * 2, z = Math.round((Math.sin(a) * r) / 19) * 19 + (random() - 0.5) * 2, tall = random() < 0.05 ? 34 + random() * 26 : 9 + random() * 14; spots.set([x, 0, z, (random() - 0.5) * 0.12], n * 4); sizes.set([10 + random() * 4, tall, 11 + random() * 4, random()], n * 4); }
  many.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spots, 4)); many.setAttribute("aSize", new THREE.InstancedBufferAttribute(sizes, 4)); many.instanceCount = MOST;
  const rest = new THREE.Mesh(many, buildCityMaterial(light, own, true));
  rest.frustumCulled = false;
  const tram = buildTram(material), sky = new THREE.Mesh(new THREE.SphereGeometry(800, 40, 28), new THREE.ShaderMaterial({uniforms: light, side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }", fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vWay; void main() { gl_FragColor = vec4(skyOf(normalize(vWay), 1.0), 1.0); }`}));
  sky.renderOrder = -10; sky.frustumCulled = false;
  group.add(ground, rest, tram, sky);
  // how low the rest of the city lies under each place, and how much of its middle is left out
  const REST = {stop: [0, 92], shops: [0, 92], chips: [0, 92], bridge: [-7.6, 74], park: [0, 62], fair: [0, 62], roofs: [-24, 34], hill: [-58, 40], square: [0, 64], air: [-38, 0]};
  return Object.assign(group, {own, places, rest, tram, ground, sky, spots, sizes, set(name) { for (const [other, mesh] of Object.entries(places)) mesh.visible = other === name; own.uPlace.value = PLACES[name]; [own.uSink.value, own.uHole.value] = REST[name]; ground.visible = true; own.uFloat.value = 0; ground.position.y = name === "air" ? -38 : 0; }});
}
