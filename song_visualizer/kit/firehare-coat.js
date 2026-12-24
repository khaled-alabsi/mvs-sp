// The hare's coat: the skin drawn again and again a little farther out, each layer holding fewer hairs, dark ash at the tips and embers
// at the roots, so the glow shows where the coat opens over a muscle that works.
import * as THREE from "three";
import {buildHareGeometry} from "./firehare-body.js";
import {buildBones, setBones} from "./firehare-moves.js";

const LAYERS = 26;

export const GLSL_NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.13 + 3.1) * 0.3 + noise(p * 4.41 + 7.7) * 0.15; }`;

// The light every part of the effect reads: a cool morning from ahead (+x), the fire from behind (-x)
export const buildLight = () => ({
  uKeyDir: {value: new THREE.Vector3(0.7, 0.45, 0.4).normalize()}, uKeyCol: {value: new THREE.Color(0.85, 0.95, 1.1)},
  uFireDir: {value: new THREE.Vector3(-0.92, 0.25, 0.2).normalize()}, uFireCol: {value: new THREE.Color(2.2, 0.85, 0.25)},
  uSkyCol: {value: new THREE.Color(0.2, 0.26, 0.36)}, uLandCol: {value: new THREE.Color(0.1, 0.08, 0.07)},
  uHazeAhead: {value: new THREE.Color(0.55, 0.66, 0.75)}, uHazeBehind: {value: new THREE.Color(0.28, 0.1, 0.05)}, uHaze: {value: 0.0035},
  uTime: {value: 0}, uKick: {value: 0},
});

export const GLSL_LIGHT = `
  uniform vec3 uKeyDir, uKeyCol, uFireDir, uFireCol, uSkyCol, uLandCol, uHazeAhead, uHazeBehind;
  uniform float uHaze, uTime, uKick;
  vec3 hazed(vec3 colour, vec3 at) {
    vec3 way = at - cameraPosition; float d = length(way);
    return mix(colour, mix(uHazeBehind, uHazeAhead, smoothstep(-0.7, 0.7, way.x / max(d, 0.001))), 1.0 - exp(-max(d - 14.0, 0.0) * uHaze));
  }`;

let sharedGeometry;
export const readHareGeometry = () => { sharedGeometry ??= buildHareGeometry(); return sharedGeometry; };

/**
 * One hare. `show(pose, matrix)` places it. `own` holds what may differ from hare to hare: `uGlow` how hot its embers are,
 * `uLife` 0 to 1 how far the living brown coat has risen from the paws, `uWet`.
 */
export function buildHare(light, {layers = LAYERS} = {}) {
  readHareGeometry();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = sharedGeometry.index;
  for (const [name, attribute] of Object.entries(sharedGeometry.attributes)) geometry.setAttribute(name, attribute);
  geometry.instanceCount = layers;
  const bones = buildBones();
  const own = {uBones: {value: bones}, uGlow: {value: 1}, uLife: {value: 0}, uWet: {value: 0}, uWork: {value: new THREE.Vector3(1, 1, 1)}, uWind: {value: 0}, uLayers: {value: layers}};
  const material = new THREE.ShaderMaterial({
    uniforms: {...light, ...own},
    vertexShader: `attribute vec4 aBones, aWeights; attribute vec3 aCoat; uniform mat4 uBones[22]; uniform float uLayers, uWind, uTime;
      varying vec3 vAt, vNormal_, vRest, vFlow, vCoat; varying float vHigh;
      void main() {
        mat4 m = uBones[int(aBones.x + 0.5)] * aWeights.x + uBones[int(aBones.y + 0.5)] * aWeights.y + uBones[int(aBones.z + 0.5)] * aWeights.z + uBones[int(aBones.w + 0.5)] * aWeights.w;
        float high = float(gl_InstanceID) / (uLayers - 1.0);
        // the coat lies from the nose to the tail and down the legs
        vec3 flow = position.y < 0.42 ? vec3(-0.35, -1.0, 0.0) : position.y > 0.93 ? vec3(-0.2, 1.0, 0.0) : normalize(vec3(-1.0, -0.4, 0.0));
        flow = normalize(flow - normal * dot(flow, normal) * 0.999 + 1e-4);
        float ripple = sin(uTime * 21.0 + position.x * 17.0 + position.y * 11.0) * 0.5 + 0.5;
        vec3 off = normal * high * (1.0 - high * (0.2 + 0.2 * uWind)) + flow * high * high * (0.75 + uWind * (0.35 + 0.35 * ripple));
        vec4 at = modelMatrix * m * vec4(position + off * aCoat.z * step(0.001, aCoat.z), 1.0);
        vAt = at.xyz; vNormal_ = mat3(modelMatrix) * mat3(m) * normal; vFlow = mat3(modelMatrix) * mat3(m) * flow;
        vRest = position; vCoat = aCoat; vHigh = high;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uGlow, uLife, uWet; uniform vec3 uWork;
      varying vec3 vAt, vNormal_, vRest, vFlow, vCoat; varying float vHigh;
      void main() {
        vec3 r = vRest; float part = vCoat.x, high = vHigh;
        vec3 toEye = (r - vec3(0.659, 0.84, sign(r.z) * 0.0555)) / vec3(0.024, 0.022, 0.0155);
        float isEye = step(length(toEye), 1.1) * step(0.0585, abs(r.z)), isNose = step(1.6, part) * step(part, 2.4), isEar = step(2.5, part) * step(part, 3.5);
        // hairs: fine cells of the resting skin, gathered in tufts
        float fine = fwidth(r.x) + fwidth(r.y) + fwidth(r.z);
        // from far away the eye sees tufts of hair where it sees single hairs up close: the cells stay about two dots of the picture wide
        float step_ = max(0.0, log2(max(fine * 540.0 * 0.75, 1e-4))), low_ = floor(step_);
        float hair = mix(noise(r * 540.0 * exp2(-low_)), noise(r * 270.0 * exp2(-low_)), step_ - low_);
        hair = mix(hair, 0.5, smoothstep(3.0, 4.5, step_));
        float tuft = mix(noise(r * vec3(70.0, 105.0, 105.0) + 4.0), 0.5, clamp(fine * 55.0 - 0.35, 0.0, 1.0));
        float grown = hair * 0.78 + tuft * 0.26 + 0.02;
        if (high > 0.0 && (grown < high * 0.8 + 0.1 || vCoat.z < 0.002)) discard;
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt), t = normalize(vFlow + n * 0.35);

        // ash: nearly black at the root, a pale band under a dark tip, as a wild coat has it; white below, black on the ears' tips
        float broad = fbm(r * 7.0), belly = smoothstep(0.5, 0.42, r.y - r.x * 0.03) * smoothstep(0.3, 0.42, r.y) * smoothstep(0.12, 0.02, abs(r.z));
        float tick = smoothstep(0.4, 0.62, high) * (1.0 - smoothstep(0.74, 0.95, high));
        vec3 ash = mix(vec3(0.012, 0.0115, 0.013), vec3(0.082, 0.074, 0.072), tick * (0.25 + broad)) * (0.75 + tuft * 0.5);
        vec3 brown = mix(vec3(0.035, 0.022, 0.014), vec3(0.2, 0.125, 0.07), 0.15 + tick * 0.85) * (0.6 + broad * 0.8) * (0.8 + tuft * 0.4);
        brown = mix(brown, vec3(0.3, 0.27, 0.23), belly);
        ash = mix(ash, vec3(0.13, 0.12, 0.116), belly * 0.6);
        float rising = smoothstep(-0.08, 0.08, uLife * 1.62 - 0.06 - r.y + (broad - 0.5) * 0.16);
        vec3 albedo = mix(ash, brown, rising);
        float black = isEar * smoothstep(1.2, 1.27, r.y + (broad - 0.5) * 0.08);
        float inside = isEar * smoothstep(0.2, 0.7, dot(normalize(vec3(r.x - 0.53, 0.0, 0.0) + 1e-5), vec3(1.0, 0.0, 0.0))) * smoothstep(1.25, 1.1, r.y);
        albedo = mix(albedo, vec3(0.16, 0.075, 0.06), inside * 0.7);
        albedo = mix(albedo, vec3(0.012, 0.011, 0.012), black);
        float tail = smoothstep(-0.63, -0.68, r.x) * smoothstep(0.55, 0.62, r.y);
        albedo = mix(albedo, vec3(0.5, 0.48, 0.46), tail * smoothstep(0.71, 0.64, r.y) * 0.8);
        float ring = smoothstep(0.052, 0.034, length((r - vec3(0.659, 0.84, 0.0)).xy)) * step(0.045, abs(r.z));
        albedo = mix(albedo, vec3(0.16, 0.14, 0.13), ring * (1.0 - isEye) * 0.45);

        float open = mix(0.3, 1.0, high) * (0.35 + 0.65 * vCoat.y);
        float key = dot(n, uKeyDir), fire = dot(n, uFireDir);
        vec3 lit = uKeyCol * smoothstep(-0.25, 1.0, key) * 2.7 + uFireCol * smoothstep(-0.3, 1.0, fire) * 0.9 + mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5) * 1.1;
        vec3 colour = albedo * lit * open;
        float hk = dot(t, normalize(uKeyDir + view)), hf = dot(t, normalize(uFireDir + view));
        float gloss = mix(12.0, 60.0, uWet);
        colour += uKeyCol * (albedo * 1.4 + 0.012 + uWet * 0.03) * pow(max(1.0 - hk * hk, 0.0), gloss) * smoothstep(-0.2, 0.4, key) * open * 0.8;
        colour += uFireCol * (albedo * 1.2 + 0.012) * pow(max(1.0 - hf * hf, 0.0), gloss) * smoothstep(-0.2, 0.4, fire) * open * 0.7;
        // light that comes through the tips of the hairs at the edge of the body
        float rim = pow(1.0 - clamp(abs(dot(n, view)), 0.0, 1.0), 2.5) * high;
        colour += (uKeyCol * smoothstep(-0.3, 0.6, key + 0.2) * 0.32 + uFireCol * smoothstep(-0.3, 0.6, fire + 0.2) * 0.3) * rim * (0.35 + albedo * 3.0);

        // embers at the roots: hottest over the shoulder, the haunch and along the spine, each as hard as it works
        float shoulder = exp(-dot((r - vec3(0.29, 0.56, sign(r.z) * 0.1)) / vec3(0.12, 0.17, 0.08), (r - vec3(0.29, 0.56, sign(r.z) * 0.1)) / vec3(0.12, 0.17, 0.08)));
        float haunch = exp(-dot((r - vec3(-0.36, 0.55, sign(r.z) * 0.11)) / vec3(0.17, 0.18, 0.09), (r - vec3(-0.36, 0.55, sign(r.z) * 0.11)) / vec3(0.17, 0.18, 0.09)));
        float spine = smoothstep(0.075, 0.0, abs(r.z)) * smoothstep(0.64, 0.74, r.y) * smoothstep(-0.62, -0.4, r.x) * smoothstep(0.5, 0.2, r.x);
        float limb = smoothstep(0.2, 0.02, r.y) * 0.5;
        float work = shoulder * uWork.x + haunch * uWork.y + spine * uWork.z + limb * uWork.y;
        // the bed of coals under the coat: long seams that breathe, with dark ash between them
        float coal = fbm(vec3(r.x * 9.0 + r.y * 7.0, r.y * 19.0 - r.x * 11.0, r.z * 14.0) + vec3(uTime * 0.35, -uTime * 0.2, 0.0));
        float veins = smoothstep(0.055, 0.0, abs(coal - 0.5)) * 0.8 + smoothstep(0.58, 0.74, coal);
        float heat = work * veins * (0.75 + 0.5 * uKick) * uGlow * (1.0 - rising) * (1.0 - isEar * 0.8) * (1.0 - isEye);
        float root = pow(1.0 - high, 1.6);
        vec3 ember = mix(vec3(1.0, 0.11, 0.012), vec3(1.0, 0.5, 0.1), clamp(heat * 1.2 - 0.25, 0.0, 1.0));
        colour += ember * heat * (root * 4.0 + 0.1 * smoothstep(0.4, 1.0, heat));
        // single hairs burn at their tips
        colour += vec3(1.0, 0.36, 0.06) * smoothstep(0.86, 0.95, noise(r * 120.0 + floor(uTime * 3.0) * 0.37)) * smoothstep(0.5, 0.9, high) * work * uGlow * 2.5 * (1.0 - rising);

        if (isEye > 0.5) {
          vec2 e = vec2(r.x - 0.665, r.y - 0.84) / 0.021;
          float iris = length(e * vec2(1.0, 0.95));
          vec3 amber = mix(vec3(0.85, 0.36, 0.05), vec3(0.16, 0.05, 0.01), smoothstep(0.35, 0.95, iris)) * (0.7 + 0.5 * noise(vec3(atan(e.y, e.x) * 7.0, iris * 2.0, 1.0)));
          colour = mix(vec3(0.004), amber * (0.35 + 0.4 * smoothstep(-0.2, 1.0, key) + 0.25 * uGlow * (1.0 - uLife)), smoothstep(0.42, 0.52, iris));
          vec3 mirror = reflect(-view, n);
          colour += uKeyCol * smoothstep(0.965, 0.985, dot(mirror, normalize(uKeyDir + vec3(0.0, 0.35, 0.0)))) * 1.6 + mix(uLandCol, uSkyCol, mirror.y * 0.5 + 0.5) * 0.12;
          colour += uFireCol * smoothstep(0.93, 0.97, dot(mirror, uFireDir)) * 0.35;
        }
        if (isNose > 0.5) colour = vec3(0.03, 0.022, 0.022) * lit + uKeyCol * pow(max(dot(reflect(-view, n), uKeyDir), 0.0), 24.0) * 0.25;
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
  const body = new THREE.Mesh(geometry, material);
  body.frustumCulled = false;
  body.matrixAutoUpdate = false;
  const group = new THREE.Group();
  group.add(body, buildWhiskers(light, own, body));
  return Object.assign(group, {own, bones, body, show(pose, matrix) {
    setBones(pose, bones);
    body.matrix.copy(matrix);
    body.matrixWorldNeedsUpdate = true;
  }});
}

// long pale hairs at the lip and over the eye
function buildWhiskers(light, own, body) {
  const spotList = [];
  for (const side of [-1, 1]) for (let n = 0; n < 11; n += 1) {
    const row = n % 3, start = [0.775 - (n % 4) * 0.012, 0.768 - row * 0.009, side * 0.034];
    const end = [start[0] - 0.03 - 0.012 * n, start[1] + 0.05 - row * 0.05 - 0.002 * n, side * (0.17 + 0.012 * (n % 5))];
    let last = start;
    for (let k = 1; k <= 7; k += 1) {
      const s = k / 7;
      const next = [start[0] + (end[0] - start[0]) * s * s, start[1] + (end[1] - start[1]) * s - 0.035 * s * s, start[2] + (end[2] - start[2]) * s];
      spotList.push(...last, ...next);
      last = next;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({
    uniforms: {...light, uBones: own.uBones}, transparent: true,
    vertexShader: `uniform mat4 uBones[22]; void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * uBones[4] * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uKeyCol, uFireCol; void main() { gl_FragColor = vec4(uKeyCol * 0.5 + uFireCol * 0.15, 0.55); }`}));
  lines.frustumCulled = false;
  lines.matrixAutoUpdate = false;
  lines.matrix = body.matrix;
  return lines;
}
