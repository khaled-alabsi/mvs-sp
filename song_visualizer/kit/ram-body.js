// The mountain ram of `ram`: body, thick neck, long head and four legs as surfaces of rounded forms, two ringed horns that curl once round the ear,
// and a coat of thousands of locks. Every point belongs to one bone; the bones of all rams lie in one picture, so one call draws a whole herd.
// He looks along +z, y is up; in his own measure his back is at 0.95, `size` makes him as large as he is.
import * as THREE from "three";
import {buildBag, buildEar, buildLimb, buildSurface, cone, ellipsoid, findSkin, join, normalOf} from "./sheep-body.js";
import {buildRandom} from "./song.js";
import {GLSL_LIGHT, GLSL_NOISE} from "./ram-light.js";

export const BONE = {body: 0, neck: 1, head: 2, earL: 3, earR: 4, tail: 5, jaw: 6, legs: 7}, BONE_COUNT = 19;
const PART = {skin: 0, face: 1, shin: 2, hoof: 3, eye: 4, ear: 5, horn: 6, nose: 7};
export const REST = {
  body: 0.7, hips: [[0.125, -0.06, 0.24], [-0.125, -0.06, 0.24], [0.125, -0.04, -0.25], [-0.125, -0.04, -0.25]], half: [0.272, 0.272, 0.285, 0.285], ahead: [0.02, 0.02, -0.06, -0.06], foot: 0.09,
  neck: [0, 0.09, 0.32], neckLong: 0.26, neckPitch: -0.68, headPitch: 0.5, ears: [[0.092, 0.03, -0.055], [-0.092, 0.03, -0.055]], tail: [0, 0.1, -0.42], jaw: [0, -0.055, 0.05],
};

const bodyForm = (p) => {
  let d = ellipsoid(p, [0, 0, 0], [0.2, 0.205, 0.37]);
  d = join(d, ellipsoid(p, [0, 0.075, 0.2], [0.15, 0.2, 0.19]), 0.07);
  d = join(d, ellipsoid(p, [0, -0.05, 0.25], [0.185, 0.2, 0.19]), 0.07);
  d = join(d, ellipsoid(p, [0, 0.03, -0.25], [0.19, 0.19, 0.18]), 0.06);
  for (const side of [-1, 1]) { d = join(d, ellipsoid(p, [side * 0.13, -0.04, 0.24], [0.1, 0.19, 0.13]), 0.04); d = join(d, ellipsoid(p, [side * 0.125, -0.03, -0.26], [0.105, 0.18, 0.15]), 0.04); }
  return d;
};
const neckForm = (p) => join(cone(p, [0, -0.02, -0.07], [0, 0.0, 0.24], 0.17, 0.105), ellipsoid(p, [0, -0.07, 0.06], [0.11, 0.13, 0.16]), 0.07);
const tailForm = (p) => cone(p, [0, 0, 0.02], [0, -0.09, -0.05], 0.045, 0.025);
const headForm = (p) => {
  let d = ellipsoid(p, [0, 0.0, -0.01], [0.094, 0.1, 0.11]);
  d = join(d, cone(p, [0, -0.02, 0.05], [0, -0.055, 0.235], 0.075, 0.046), 0.04);
  // the arched bridge of his nose
  d = join(d, ellipsoid(p, [0, 0.02, 0.115], [0.044, 0.05, 0.13]), 0.035);
  d = join(d, ellipsoid(p, [0, 0.07, 0.03], [0.066, 0.05, 0.06]), 0.03);
  for (const side of [-1, 1]) {
    d = join(d, ellipsoid(p, [side * 0.062, 0.032, 0.062], [0.036, 0.03, 0.045]), 0.02);
    d = join(d, ellipsoid(p, [side * 0.021, -0.044, 0.25], [0.029, 0.027, 0.028]), 0.014);
    d = join(d, ellipsoid(p, [side * 0.045, -0.045, 0.07], [0.04, 0.05, 0.07]), 0.03);
    d = -join(-d, ellipsoid(p, [side * 0.026, -0.036, 0.279], [0.009, 0.007, 0.012]), 0.008);
    d = -join(-d, cone(p, [side * 0.095, 0.02, 0.085], [side * 0.13, 0.02, 0.11], 0.02, 0.033), 0.012);
  }
  return d;
};

// The horn's middle line: from the forehead up, back, down behind the ear, forward beside the cheek and up again, winding outward
export function hornAt(u, side, out) {
  const turn = 1.2 + u * 6.35, far = 0.142 + 0.022 * u;
  return out.set(side * (0.047 + 0.03 * u + 0.125 * u * u), -0.05 + far * Math.sin(turn), -0.062 + far * Math.cos(turn) * 1.06);
}
function buildHorn(side, rings, around) {
  const position = [], flat = [], index = [], at = new THREE.Vector3(), next = new THREE.Vector3(), way = new THREE.Vector3(), out = new THREE.Vector3(), wide = new THREE.Vector3();
  for (let n = 0; n <= rings; n += 1) {
    const u = n / rings; hornAt(u, side, at); hornAt(u + 0.004, side, next); way.subVectors(next, at).normalize();
    out.set(at.x, at.y + 0.05, at.z + 0.062).addScaledVector(way, -out.dot(way)); wide.set(side, 0, 0).addScaledVector(way, -way.x * side).normalize(); out.crossVectors(way, wide).normalize();
    // the rings stand up from it like the rings of a shell, and wear away to the tip
    const ridge = Math.abs(((u * 30) % 1) * 2 - 1), thick = (0.066 * (1 - u) ** 0.62 + 0.005) * (1 + 0.11 * (1 - ridge) * (1 - u)) * (n === 0 ? 0.8 : 1);
    for (let k = 0; k <= around; k += 1) { const a = (k / around) * Math.PI * 2, keel = 1 + 0.16 * Math.cos(a * 3) * 0.5 + 0.1 * Math.max(0, Math.cos(a)), spot = at.clone().addScaledVector(wide, Math.cos(a) * thick * keel * 0.92).addScaledVector(out, Math.sin(a) * thick * keel * 1.12); position.push(spot.x, spot.y, spot.z); flat.push(u, k / around); }
    if (n < rings) for (let k = 0; k < around; k += 1) { const p = n * (around + 1) + k; if (side > 0) index.push(p, p + around + 1, p + 1, p + 1, p + around + 1, p + around + 2); else index.push(p, p + 1, p + around + 1, p + 1, p + around + 2, p + around + 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(flat, 2)); geometry.setIndex(index); geometry.computeVertexNormals();
  return geometry;
}

export function buildRamShape(detail = 1) {
  const bag = buildBag(), fine = (count) => Math.max(8, Math.round(count * detail));
  const add = (form, middle, count, bone, part, more = {}) => { const {geometry, shade} = buildSurface(form, middle, fine(count), more); bag.add(geometry, bone, part, {shade}); };
  add(bodyForm, [0, 0, 0], 110, BONE.body, PART.skin, {stretch: [1, 1, 1.5]});
  add(neckForm, [0, -0.02, 0.08], 64, BONE.neck, PART.skin, {stretch: [1, 1, 1.4]});
  add(tailForm, [0, -0.04, -0.015], 24, BONE.tail, PART.skin);
  add(headForm, [0, -0.015, 0.07], 150, BONE.head, PART.face, {stretch: [1, 1, 1.7]});
  bag.add(new THREE.SphereGeometry(1, fine(30), fine(18)).scale(0.034, 0.02, 0.085).translate(0, -0.022, 0.095), BONE.jaw, PART.face);
  for (const side of [-1, 1]) {
    bag.add(buildHorn(side, fine(170), fine(22)), BONE.head, PART.horn, {uv: true});
    const look = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(side, 0.02, 0.5).normalize());
    bag.add(new THREE.SphereGeometry(0.0225, fine(32), fine(24)), BONE.head, PART.eye, {uv: true, matrix: new THREE.Matrix4().compose(new THREE.Vector3(side * 0.077, 0.02, 0.078), look, new THREE.Vector3(1, 1, 1))});
    // a heavy upper lid that gives him his stubborn look, and a lower one
    bag.add(new THREE.SphereGeometry(0.0254, fine(26), fine(12), 0, Math.PI * 2, 0, 0.98), BONE.head, PART.face, {shade: 0.7, matrix: new THREE.Matrix4().compose(new THREE.Vector3(side * 0.0775, 0.021, 0.0785), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0, side * -0.1)), new THREE.Vector3(1, 1, 1))});
    bag.add(new THREE.SphereGeometry(0.0248, fine(26), fine(10), 0, Math.PI * 2, 0, 0.62), BONE.head, PART.face, {shade: 0.8, matrix: new THREE.Matrix4().compose(new THREE.Vector3(side * 0.077, 0.018, 0.0775), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, side * 0.2)), new THREE.Vector3(1, 1, 1))});
    for (const inner of [false, true]) bag.add(buildEar(side, inner), side > 0 ? BONE.earL : BONE.earR, PART.ear, {uv: true, shade: inner ? 0.45 : 1});
  }
  const sides = fine(16);
  for (let leg = 0; leg < 4; leg += 1) {
    const first = BONE.legs + leg * 3, isHind = leg > 1;
    bag.add(buildLimb(isHind ? [[-0.05, 0.05, 0.07], [0.02, 0.078, 0.12], [0.1, 0.06, 0.092], [0.18, 0.038, 0.056], [0.25, 0.031, 0.045], [0.272, 0.015, 0.02]] : [[-0.05, 0.04, 0.05], [0.02, 0.066, 0.08], [0.1, 0.05, 0.062], [0.2, 0.034, 0.04], [0.25, 0.033, 0.038], [0.272, 0.014, 0.018]], sides), first, PART.shin, {shade: 0.75});
    bag.add(buildLimb([[-0.018, 0.014, 0.018], [0, 0.033, 0.039], [0.03, 0.027, 0.032], [0.09, 0.021, 0.025], [0.18, 0.021, 0.026], [0.225, 0.027, 0.033], [0.25, 0.025, 0.032], [0.266, 0.01, 0.012]], sides), first + 1, PART.shin);
    bag.add(buildLimb([[-0.012, 0.01, 0.012], [0, 0.025, 0.031, -0.002], [0.02, 0.021, 0.026, 0.003], [0.045, 0.028, 0.033, 0.01]], sides), first + 2, PART.shin);
    // the cloven hoof, and the two small claws behind it
    for (const claw of [-1, 1]) { bag.add(buildLimb([[0.04, 0.015, 0.024, 0.01], [0.055, 0.021, 0.036, 0.015], [0.075, 0.024, 0.044, 0.024], [0.089, 0.025, 0.049, 0.029], [0.09, 0.001, 0.002, 0.029]], sides).translate(claw * 0.023, 0, 0), first + 2, PART.hoof); bag.add(new THREE.SphereGeometry(0.009, 8, 6).scale(1, 1.6, 1).translate(claw * 0.014, -0.012, -0.034), first + 2, PART.hoof); }
  }
  return bag.build();
}

// The coat: each lock a narrow ribbon that leaves the skin, is combed back and hangs down. Long under the neck, at the chest and the belly, short on the back
export function buildLocks(count, {seed = 5, segments = 5, wide = 1} = {}) {
  const random = buildRandom(seed), root = [], out = [], look = [], along = [], index = [], way = new THREE.Vector3(), normal = new THREE.Vector3(), comb = new THREE.Vector3();
  const addOne = (bone, at, dir, long, width, tone) => { const first = root.length / 3, phase = random(); for (let k = 0; k <= segments; k += 1) for (const side of [-1, 1]) { root.push(...at); out.push(dir.x, dir.y, dir.z, long); look.push(bone, tone, phase, width); along.push(k / segments, side); } for (let k = 0; k < segments; k += 1) { const a = first + k * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } };
  const places = [
    {form: bodyForm, middle: [0, 0, 0], bone: BONE.body, share: 0.6, stretch: [1, 1, 1.5], comb: [0, -0.35, -0.75], long: ([, y, z]) => 0.036 + 0.075 * Math.max(0, Math.min(1, (0.04 - y) / 0.24)) + 0.03 * Math.max(0, z - 0.15) / 0.25, tone: ([, y, z]) => 0.5 + y * 1.9 - z * 0.25},
    {form: neckForm, middle: [0, -0.02, 0.08], bone: BONE.neck, share: 0.25, stretch: [1, 1, 1.4], comb: [0, -0.55, -0.6], long: ([, y, z]) => (0.04 + 0.13 * Math.max(0, Math.min(1, (0.0 - y) / 0.17))) * (z > 0.16 ? 0.5 : 1), tone: ([, y]) => 0.26 + y * 2.2},
    {form: tailForm, middle: [0, -0.04, -0.015], bone: BONE.tail, share: 0.02, stretch: [1, 1, 1], comb: [0, -1, -0.2], long: () => 0.06, tone: () => 0.2},
    {form: headForm, middle: [0, -0.015, 0.07], bone: BONE.head, share: 0.05, stretch: [1, 1, 1.6], comb: [0, -0.1, -0.9], long: ([, y, z]) => (y < -0.05 ? 0.06 : 0.026) * (z > 0.12 ? 0.6 : 1), tone: ([, y]) => (y < -0.04 ? 0.05 : 0.6)},
  ];
  for (const place of places) for (let made = 0, tries = 0; made < Math.round(count * place.share) && tries < count * 9; tries += 1) {
    way.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1); if (way.lengthSq() > 1 || way.lengthSq() < 0.05) continue;
    way.set(way.x * place.stretch[0], way.y * place.stretch[1], way.z * place.stretch[2]).normalize();
    const far = findSkin(place.form, place.middle, way), at = place.middle.map((one, k) => one + way.getComponent(k) * far);
    // his face is short-haired: locks only on the crown and as a beard
    if (place.bone === BONE.head && !((at[1] > 0.07 && at[2] < 0.05) || (at[1] < -0.062 && at[2] > 0.02 && at[2] < 0.16))) continue;
    normalOf(place.form, at, normal); comb.set(...place.comb).addScaledVector(normal, -comb.dot(normal) * 0.7); normal.multiplyScalar(0.62).add(comb.multiplyScalar(0.6)); normal.x += (random() - 0.5) * 0.35; normal.y += (random() - 0.5) * 0.3; normal.z += (random() - 0.5) * 0.35; normal.normalize();
    const long = place.long(at) * (0.7 + random() * 0.6); addOne(place.bone, at, normal, long, (0.0075 + 0.03 * long) * wide * (0.7 + random() * 0.6), Math.max(0, Math.min(1, place.tone(at) + (random() - 0.5) * 0.35))); made += 1;
  }
  // trousers on the upper legs, feathers down the back of the lower ones
  for (let n = 0; n < count * 0.08; n += 1) { const leg = Math.floor(random() * 4), a = random() * 6.283, down = random() * 0.2, r = 0.066 - down * 0.14; normal.set(Math.cos(a), -0.5, Math.sin(a) * 1.1).normalize(); addOne(BONE.legs + leg * 3, [Math.cos(a) * r, -down, Math.sin(a) * r * 1.35], normal, 0.05 + random() * 0.05, 0.008 * wide, 0.55 + random() * 0.4); if (random() < 0.4) { normal.set((random() - 0.5) * 0.6, -0.7, -0.7).normalize(); addOne(BONE.legs + leg * 3 + 1, [(random() - 0.5) * 0.02, -random() * 0.22, -0.022], normal, 0.03 + random() * 0.035, 0.006 * wide, 0.7 + random() * 0.3); } }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(root, 3)); geometry.setAttribute("aOut", new THREE.Float32BufferAttribute(out, 4)); geometry.setAttribute("aLook", new THREE.Float32BufferAttribute(look, 4)); geometry.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 2)); geometry.setIndex(index);
  return geometry;
}

const WIDE = (BONE_COUNT + 1) * 3;
const GLSL_BONE = `uniform sampler2D uBones; attribute float aWho; vec4 texel(int x) { return texelFetch(uBones, ivec2(x, int(aWho + 0.5)), 0); }
  mat4 boneOf(float n) { int k = int(n + 0.5) * 3; vec4 a = texel(k), b = texel(k + 1), c = texel(k + 2); return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0); }`;
// one ram's own tone, so that a herd is of many; the first is the hero: cream and rust
const GLSL_COAT = `vec3 coatOf(float tone, float who) { float own = who < 0.5 ? 0.5 : fract(who * 0.618); vec3 cream = mix(vec3(0.86, 0.74, 0.54), vec3(0.7, 0.62, 0.52), own), rust = mix(vec3(0.5, 0.2, 0.07), mix(vec3(0.3, 0.16, 0.09), vec3(0.62, 0.36, 0.16), fract(who * 0.37)), who < 0.5 ? 0.0 : 0.8); return mix(cream, rust, smoothstep(0.2, 0.75, tone)); }`;

/** `most` rams at once. `set(n, bones, {drag, dust, crack})` writes one; `count` says how many are drawn. */
export function buildRams(light, most, {detail = 1, locks = 9000, wide = 1, segments = 5} = {}) {
  const data = new Float32Array(WIDE * 4 * most), bones = new THREE.DataTexture(data, WIDE, most, THREE.RGBAFormat, THREE.FloatType), group = new THREE.Group(), who = new THREE.InstancedBufferAttribute(new Float32Array(most).map((_, n) => n), 1), uniforms = {...light, uBones: {value: bones}, uWhoFrom: {value: 0}};
  const shape = new THREE.InstancedBufferGeometry(), made = buildRamShape(detail), coat = buildLocks(locks, {wide, segments});
  shape.index = made.index; for (const [name, one] of Object.entries(made.attributes)) shape.setAttribute(name, one);
  shape.setAttribute("aWho", who); coat.setAttribute("aWho", who);
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_BONE} attribute float aBone, aPart, aShade; attribute vec2 aFlat; varying vec3 vAt, vNormal_, vHome; varying vec2 vFlat; varying float vPart, vShade, vWho; varying vec4 vOwn; void main() { mat4 m = boneOf(aBone); vec4 at = m * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(m) * normal; vHome = position; vFlat = aFlat; vPart = aPart; vShade = aShade; vWho = aWho; vOwn = texel(${BONE_COUNT * 3 + 1}); gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_COAT} varying vec3 vAt, vNormal_, vHome; varying vec2 vFlat; varying float vPart, vShade, vWho; varying vec4 vOwn; void main() { SHADOW_PASS if (isHidden(vAt)) discard; vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt), tone; if (dot(n, view) < 0.0) n = -n; float part = floor(vPart + 0.5), rough = 0.85, shine = 0.1; vec3 q = vHome;
      if (part == 0.0) tone = coatOf(0.45 + q.y * 1.6, vWho) * 0.42;
      else if (part == 1.0) { float hair = noise(q * vec3(420.0, 420.0, 70.0)); tone = mix(coatOf(0.62, vWho) * 0.8, coatOf(0.0, vWho) * 1.05, smoothstep(0.13, 0.2, q.z + 0.25 * max(-q.y, 0.0))); tone *= (0.72 + 0.45 * hair) * (0.55 + 0.5 * vShade); float muzzle = smoothstep(0.272, 0.285, q.z + 0.02 * noise(q * 90.0)); tone = mix(tone, vec3(0.13, 0.08, 0.075), max(muzzle, smoothstep(0.004, 0.0, abs(q.y + 0.07 - 0.12 * (0.29 - q.z))) * step(0.2, q.z) * 0.8)); rough = mix(0.8, 0.35, muzzle); shine = mix(0.1, 0.5, muzzle); n = normalize(n + (vec3(noise(q * 300.0), noise(q * 300.0 + 4.0), noise(q * 300.0 + 8.0)) - 0.5) * 0.3); tone *= mix(1.0, 0.35, smoothstep(0.034, 0.024, length(vec3(abs(q.x), q.y, q.z) - vec3(0.085, 0.02, 0.085)))); }
      else if (part == 2.0) { float hair = noise(vec3(q.x * 300.0, q.y * 50.0, q.z * 300.0)); tone = mix(coatOf(0.85, vWho) * 0.7, coatOf(0.1, vWho), smoothstep(0.018, -0.014, q.z) * 0.6) * (0.65 + 0.5 * hair); }
      else if (part == 3.0) { tone = vec3(0.1, 0.075, 0.06) * (0.7 + 0.8 * noise(vec3(q.xz * 60.0, q.y * 260.0))); rough = 0.4; shine = 0.5; }
      else if (part == 4.0) { vec2 p = (vFlat - vec2(0.75, 0.5)) * vec2(6.2832, 3.1416); float r = length(p * vec2(0.9, 1.0)), slit = smoothstep(0.17, 0.1, abs(p.y) + 0.12 * p.x * p.x) * smoothstep(0.52, 0.44, abs(p.x)); tone = mix(vec3(0.95, 0.58, 0.12) * (0.55 + 0.6 * noise(vec3(atan(p.y, p.x) * 9.0, r * 6.0, 1.0))), vec3(0.01), max(slit, smoothstep(0.68, 0.78, r))); rough = 0.06; shine = 1.6; }
      else if (part == 5.0) tone = mix(vec3(0.6, 0.35, 0.28), coatOf(0.7, vWho), vShade) * (0.7 + 0.5 * noise(q * 160.0));
      else { float u = vFlat.x, ring = abs(fract(u * 30.0) * 2.0 - 1.0), fine_ = noise(vec3(u * 700.0, vFlat.y * 14.0, 2.0)); tone = mix(vec3(0.42, 0.27, 0.13), vec3(0.13, 0.075, 0.045), smoothstep(0.45, 1.0, ring) * 0.85 * (1.0 - u * 0.6)); tone = mix(tone, vec3(0.16, 0.1, 0.065), smoothstep(0.7, 1.0, u) * 0.7); tone *= 0.68 + 0.5 * fine_ + 0.25 * noise(vec3(u * 40.0, vFlat.y * 5.0, 7.0));
        // chips and scars of the many walls
        float chip = smoothstep(0.7, 0.78, fbm(q * 34.0 + vWho * 5.0)); tone = mix(tone, vec3(0.62, 0.48, 0.32), chip * 0.7); n = normalize(n + (vec3(noise(q * 120.0), noise(q * 120.0 + 5.0), noise(q * 120.0 + 9.0)) - 0.5) * (0.35 + 0.8 * chip)); rough = 0.38; shine = 0.5; }
      if (part != 4.0) tone = mix(tone, vec3(0.72, 0.62, 0.5), vOwn.x * smoothstep(0.35, 0.75, noise(q * 28.0) * 0.6 + n.y * 0.5));
      gl_FragColor = vec4(hazed(lit(tone, n, vAt, view, rough, shine), vAt), 1.0); }`}));
  const hair = new THREE.Mesh(coat, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} ${GLSL_BONE} attribute vec4 aOut, aLook; attribute vec2 aAlong; uniform float uTime, uPass; uniform vec3 uSunWay; varying vec3 vAt, vWay, vOut; varying vec2 vAlong; varying float vTone, vWho; varying vec4 vOwn; void main() { mat4 m = boneOf(aLook.x); vec4 drag = texel(${BONE_COUNT * 3}); vOwn = texel(${BONE_COUNT * 3 + 1}); float big = length(m[1].xyz), k = aAlong.x, long_ = aOut.w * big; vec3 at = (m * vec4(position, 1.0)).xyz, away = normalize(mat3(m) * aOut.xyz);
      // it hangs, trails behind his run and stands out when he shakes
      vec3 pull = vec3(0.0, -0.75, 0.0) + drag.xyz * (0.7 + 0.6 * aLook.z) + vec3(sin(uTime * 2.1 + at.x * 3.0 + aLook.z * 6.0), 0.3 * sin(uTime * 2.7 + at.z * 4.0), cos(uTime * 1.7 + at.z * 3.0)) * 0.13 + drag.w * vec3(sin(uTime * 41.0 + aLook.z * 6.28), cos(uTime * 37.0 + aLook.z * 9.0), sin(uTime * 45.0 + aLook.z * 4.0)) * 0.9;
      vec3 bend = pull * k * k, p = at + away * long_ * k + bend * long_ * 0.72, way = normalize(away + 2.0 * pull * k * 0.72); p += vec3(sin(k * 9.0 + aLook.z * 6.28), 0.0, cos(k * 8.0 + aLook.z * 6.28)) * long_ * 0.05 * k; p.y = max(p.y, 0.02);
      vec3 eye = uPass > 0.5 ? uSunWay : normalize(cameraPosition - p), across = normalize(cross(way, eye)); p += across * aAlong.y * aLook.w * big * (1.0 - k * k * 0.92); vAt = p; vWay = way; vOut = normalize(mat3(m) * aOut.xyz); vAlong = aAlong; vTone = aLook.y; vWho = aWho; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_COAT} varying vec3 vAt, vWay, vOut; varying vec2 vAlong; varying float vTone, vWho; varying vec4 vOwn; void main() { SHADOW_PASS if (isHidden(vAt)) discard; vec3 way = normalize(vWay), view = normalize(cameraPosition - vAt), n = normalize(vOut + vec3(0.0, 0.25, 0.0) + cross(way, view) * vAlong.y * 0.55); int k = sideOf(vAt.z); float strand = 0.72 + 0.5 * noise(vec3(vAlong.y * 7.0, vTone * 50.0, vAlong.x * 1.5)), sun = sunAt(vAt, n);
      vec3 tone = coatOf(vTone, vWho) * strand * mix(0.42, 1.12, vAlong.x); tone = mix(tone, vec3(0.74, 0.64, 0.5), vOwn.x * 0.55 * smoothstep(0.2, 0.9, vAlong.x));
      float across = dot(way, uSunWay), gleam = pow(sqrt(max(1.0 - pow(dot(way, normalize(uSunWay + view)), 2.0), 0.0)), 60.0), wrap = clamp(dot(n, uSunWay) * 0.75 + 0.25, 0.0, 1.0), through = pow(max(dot(-view, uSunWay), 0.0), 3.0) * vAlong.x;
      vec3 c = tone * (airOf(k, n) * 0.72 + uSunCol * uSunPower * sun * wrap * sqrt(max(1.0 - across * across, 0.0))) + uSunCol * uSunPower * sun * (gleam * 0.07 * vAlong.x + tone * through * 0.7); gl_FragColor = vec4(hazed(c, vAt), 1.0); }`}));
  for (const mesh of [skin, hair]) { mesh.frustumCulled = false; mesh.layers.enable(1); group.add(mesh); }
  return Object.assign(group, {
    set(n, list, {drag = null, shake = 0, dust = 0} = {}) { const from = n * WIDE * 4; list.forEach((one, k) => { const e = one.elements; for (let row = 0; row < 3; row += 1) for (let c = 0; c < 4; c += 1) data[from + (k * 3 + row) * 4 + c] = e[c * 4 + row]; }); const own = from + BONE_COUNT * 12; data.set([drag?.x ?? 0, drag?.y ?? 0, drag?.z ?? 0, shake, dust, 0, 0, 0], own); bones.needsUpdate = true; },
    show(count) { group.visible = count > 0; shape.instanceCount = coat.instanceCount = count; },
  });
}
