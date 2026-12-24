// What the storm of `tornado` carries round with her: washing, straw bales, fences, boards, a boat, a piano, chairs. And the fish of light and
// the drops of the lake she draws up.
import * as THREE from "three";
import {Builder, makeBuiltMaterial} from "./tornado-build.js";
import {GLSL_LIGHT, GLSL_NOISE} from "./tornado-light.js";
import {GLSL_LINE} from "./tornado-wind.js";

const KINDS = {
  shirt: (b, look) => { b.box([0, 0, 0], [1.1, 1.3, 0.05], look({colour: 0xe9e4da, made: "cloth"})).box([-0.8, 0.42, 0], [0.7, 0.36, 0.05], look({colour: 0xe9e4da, made: "cloth", rotate: [0, 0, 0.5]})).box([0.8, 0.42, 0], [0.7, 0.36, 0.05], look({colour: 0xe9e4da, made: "cloth", rotate: [0, 0, -0.5]})); },
  sheet: (b, look) => { b.add(new THREE.PlaneGeometry(2.6, 1.9, 8, 5), look({colour: 0xd8e2ea, made: "cloth"})); },
  red: (b, look) => { b.add(new THREE.PlaneGeometry(1.3, 1.9, 5, 6), look({colour: 0xa8392c, made: "cloth"})); },
  bale: (b, look) => { b.add(new THREE.CylinderGeometry(1.2, 1.2, 2, 16), look({colour: 0xc9a85e, made: "straw", rotate: [Math.PI / 2, 0, 0]})); },
  fence: (b, look) => { for (const x of [-1.3, 0, 1.3]) b.box([x, 0, 0], [0.16, 1.6, 0.16], look({colour: 0x8a7a66, made: "wood"})); for (const y of [-0.2, 0.45]) b.box([0, y, 0.1], [3.4, 0.14, 0.07], look({colour: 0x9b8b74, made: "wood", rotate: [0, 0, 0.03]})); },
  boards: (b, look) => { b.box([0, 0, 0], [3.4, 0.24, 0.07], look({colour: 0x7c2f22, made: "wood"})).box([0.3, 0.7, 0.8], [2.8, 0.24, 0.07], look({colour: 0x7c2f22, made: "wood", rotate: [0.3, 0.4, 0.5]})); },
  boat: (b, look) => { for (let k = 0; k < 5; k += 1) for (const s of [-1, 1]) { const w = [0.35, 0.62, 0.78, 0.88, 0.94][k], y = k * 0.17 - 0.35; for (const [x, turn, long] of [[-1.35, 0.42, 1.4], [0, 0, 1.5], [1.35, -0.42, 1.4]]) b.box([x, y, s * (w - Math.abs(x) * 0.22)], [long, 0.2, 0.07], look({colour: k === 4 ? 0xe9e0cc : 0x3f6a78, made: "wood", rotate: [s * -0.25, s * turn * 0.75, 0]})); } b.box([0, -0.38, 0], [3.2, 0.09, 0.55], look({colour: 0x6d5a45, made: "wood"})); for (const x of [-0.8, 0.7]) b.box([x, 0.12, 0], [0.36, 0.07, 1.6], look({colour: 0x9b8768, made: "wood"})); },
  piano: (b, look) => { b.box([0, 0.35, 0], [2.6, 1.9, 0.75], look({colour: 0x2a1710, made: "wood"})).box([0, 0.1, 0.62], [2.6, 0.22, 0.6], look({colour: 0x2a1710, made: "wood"})).box([0, 0.24, 0.66], [2.36, 0.07, 0.42], look({colour: 0xefe9da})); for (let n = 0; n < 18; n += 1) if (![2, 6, 9, 13, 16].includes(n)) b.box([-1.1 + n * 0.13, 0.3, 0.58], [0.065, 0.06, 0.26], look({colour: 0x101010})); for (const x of [-1.15, 1.15]) b.box([x, -0.6, 0.75], [0.14, 1.3, 0.14], look({colour: 0x2a1710, made: "wood"})); },
  chair: (b, look) => { b.box([0, 0, 0], [0.8, 0.09, 0.8], look({colour: 0x9a6b3c, made: "wood"})).box([0, 0.65, -0.36], [0.8, 0.35, 0.07], look({colour: 0x9a6b3c, made: "wood"})); for (const x of [-0.34, 0.34]) for (const z of [-0.34, 0.34]) b.box([x, z < 0 ? 0.05 : -0.42, z], [0.08, z < 0 ? 1.7 : 0.85, 0.08], look({colour: 0x9a6b3c, made: "wood"})); },
};
const LIST = ["shirt", "sheet", "bale", "fence", "red", "boards", "boat", "shirt", "chair", "bale", "sheet", "piano", "fence", "red", "boards", "shirt", "bale", "chair", "sheet", "boards", "fence", "shirt", "red", "bale", "boat", "sheet", "chair", "boards"];

export function buildThings(light, line, random) {
  const own = {uLine: line.uLine, uSide: line.uSide, uTurn: line.uTurn, uShow: {value: 1}, uSlow: {value: 0}, uLamps: {value: 0}, uShut: {value: 0}, uAirTime: light.uTime};
  const builder = new Builder();
  LIST.forEach((name, n) => { const item = [(n + random() * 0.7) / LIST.length, random(), random(), name === "sheet" || name === "red" || name === "shirt" ? 1 : 0]; KINDS[name](builder, (more) => ({...more, item})); });
  const moves = `
    float seed = aItem.x, life = fract(uTurn * mix(0.022, 0.006, uSlow) * (0.7 + aItem.y * 0.6) + aItem.z), s = mix(0.03 + 0.62 * life, 0.1 + 0.75 * seed, uSlow);
    if (aItem.w > 0.5) { p.z += sin(p.x * 2.2 + uAirTime * 11.0 + seed * 30.0) * 0.28 + sin(p.y * 2.6 + uAirTime * 8.0) * 0.2; n = normalize(n + vec3(-cos(p.x * 2.2 + uAirTime * 11.0 + seed * 30.0) * 0.6, 0.0, 0.0)); }
    float speed = mix(1.0, 0.18, uSlow), a = uTurn * speed * (0.9 + aItem.y) + seed * 40.0, b = uTurn * speed * (0.5 + aItem.z * 0.8) + seed * 17.0;
    mat3 one = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a)), two = mat3(1.0, 0.0, 0.0, 0.0, cos(b), sin(b), 0.0, -sin(b), cos(b));
    float size = mix(smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.92, life), 1.0, uSlow) * uShow * mix(1.15, 2.3, uSlow);
    p = one * two * p * size; n = one * two * n;
    vec3 mid, across, other; float wide; lineAt(s, mid, wide, across, other);
    float far = mix(wide * 1.12 + 2.0 + 6.0 * aItem.y * (1.0 - life), wide * (0.4 + 0.24 * aItem.y), uSlow), turn = seed * 6.283 * 5.0 + uTurn * mix(0.75, 0.1, uSlow) * (0.8 + 0.4 * aItem.z);
    p += mid + (across * cos(turn) + other * sin(turn)) * far;`;
  const mesh = new THREE.Mesh(builder.finish(), makeBuiltMaterial({...light, ...own}, moves, `${GLSL_LINE} uniform float uTurn, uShow, uSlow, uAirTime;`));
  mesh.frustumCulled = false;
  return Object.assign(mesh, {own});
}

// Fish of light that climb in the spire of water, and the drops it lets go when it breaks
export function buildLakeLife(light, line, random) {
  const group = new THREE.Group(), own = {uLine: line.uLine, uSide: line.uSide, uTurn: line.uTurn, uShow: {value: 0}, uFall: {value: -1}, uSize: {value: 1080}}, uniforms = {...light, ...own};
  const COUNT = 46, card = new THREE.InstancedBufferGeometry(), seed = new Float32Array(COUNT * 4).map(() => random()), bend = [], index = [];
  for (let n = 0; n <= 8; n += 1) { bend.push(n / 4 - 1, -1, 0, n / 4 - 1, 1, 0); if (n < 8) index.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2); }
  card.setAttribute("position", new THREE.Float32BufferAttribute(bend, 3));
  card.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  card.setIndex(index);
  card.instanceCount = COUNT;
  const fish = new THREE.Mesh(card, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GLSL_LINE} attribute vec4 aSeed; uniform float uTurn, uShow, uTime; varying vec2 vUv; varying float vSeed, vS;
      vec3 placeOf(float s, float turn, float far) { vec3 at, across, other; float wide; lineAt(s, at, wide, across, other); return at + (across * cos(turn) + other * sin(turn)) * wide * far; }
      void main() { float s = fract(aSeed.x + uTurn * (0.02 + 0.02 * aSeed.y)), turn = aSeed.z * 6.283 + uTurn * (0.8 + 0.5 * aSeed.y), far = 0.35 + 0.6 * aSeed.w; vS = s; vSeed = aSeed.y; vUv = position.xy;
        vec3 at = placeOf(s, turn, far), ahead = normalize(placeOf(min(s + 0.01, 1.0), turn + 0.12, far) - at), toEye = normalize(cameraPosition - at), up = normalize(cross(toEye, ahead)); float size = 2.0 + 2.6 * aSeed.w * aSeed.w;
        at += ahead * position.x * size + up * (position.y * size * 0.62 + sin(position.x * 2.4 - uTime * 9.0 + aSeed.x * 40.0) * 0.11 * size * (1.0 - position.x));
        gl_Position = uShow < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0); }`,
    fragmentShader: `uniform vec3 uGlow; uniform float uShow, uKick; varying vec2 vUv; varying float vSeed, vS;
      void main() { float x = vUv.x, v = vUv.y, y = abs(v), inside = 0.5 * pow(max(0.0, 1.0 - pow((x - 0.2) / 0.76, 2.0)), 0.8) - y, body = smoothstep(-0.03, 0.03, inside);
        // a forked tail, a long fin on her back and a small one below, all with rays
        float fork = (-x - 0.42) * 1.5, tail = smoothstep(0.04, -0.04, y - fork) * smoothstep(-0.03, 0.03, y - (fork - 0.52)) * step(x, -0.42), back = smoothstep(0.04, -0.04, v - 0.86 + 0.75 * abs(x - 0.02)) * step(0.0, v) * smoothstep(-0.42, -0.3, x) * smoothstep(0.52, 0.4, x), below = smoothstep(0.04, -0.04, -v - 0.72 + 1.2 * abs(x + 0.02)) * step(v, 0.0);
        float fin = max(tail, max(back, below)) * (0.45 + 0.25 * sin((x * 14.0 + v * 30.0)) ), shape = max(body, fin);
        vec3 warm = mix(vec3(1.0, 0.36, 0.1), vec3(1.0, 0.74, 0.28), vSeed), colour = mix(warm, vec3(1.0, 0.95, 0.84), smoothstep(0.05, -0.35, v) * body);
        // scales, a pale band behind the head, a dark eye with a spark
        colour *= 0.78 + 0.3 * sin(x * 34.0 + sin(v * 30.0) * 1.6) * smoothstep(0.42, 0.2, x) * body; colour = mix(colour, vec3(1.0), smoothstep(0.05, 0.02, abs(x - 0.42 - v * v * 0.4)) * body * 0.7);
        float eye = smoothstep(0.1, 0.075, length(vec2(x - 0.68, (v - 0.09) * 0.8))), spark = smoothstep(0.035, 0.02, length(vec2(x - 0.71, (v - 0.13) * 0.8))); colour = mix(colour, vec3(0.02), eye) + spark;
        gl_FragColor = vec4(colour * (0.62 + 0.4 * smoothstep(0.0, 0.25, inside) + 0.3 * uKick) + uGlow * 0.06, shape * uShow * smoothstep(0.0, 0.08, vS) * smoothstep(1.0, 0.85, vS)); }`}));
  fish.frustumCulled = false;
  fish.renderOrder = 11.2;

  // the chandelier: drops that hang in rings under the clouds, then fall on the whole land
  const DROPS = 9000, list = new Float32Array(DROPS * 6), end = new Float32Array(DROPS * 2);
  for (let n = 0; n < DROPS; n += 1) { const one = [random(), random(), random()]; list.set([...one, ...one], n * 6); end[n * 2 + 1] = 1; }
  const drops = new THREE.BufferGeometry();
  drops.setAttribute("position", new THREE.BufferAttribute(list, 3));
  drops.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
  const falling = new THREE.LineSegments(drops, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${GLSL_NOISE} attribute float aEnd; uniform float uFall, uShow, uTime; uniform vec3 uTop; varying float vShine;
      void main() { float ring = floor(position.x * 7.0), far = 16.0 + ring * 13.0 + position.y * 3.0, turn = position.z * 6.283 + uTime * (0.35 - ring * 0.03), low = 6.0 + 12.0 * sin(position.z * 6.283 * (3.0 + ring)) * 0.4 + position.y * 9.0;
        float go = max(0.0, uFall - ring * 0.12 - position.y * 0.25), drop = 26.0 * go * go; vec3 at = vec3(uTop.x + cos(turn) * far, uTop.y - low - ring * 1.6 - drop, uTop.z + sin(turn) * far); at.y += aEnd * (0.5 + min(go * 7.0, 6.0));
        vShine = uShow * step(0.0, at.y) * (0.35 + 0.65 * hash(position * 91.0)) * (0.6 + 0.4 * sin(uTime * 7.0 + position.z * 90.0)); gl_Position = uShow < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0); }`,
    fragmentShader: "uniform vec3 uGlow, uKeyCol; varying float vShine; void main() { gl_FragColor = vec4((uGlow * 0.4 + uKeyCol * 0.25) * vShine, 1.0); }"}));
  falling.frustumCulled = false;
  falling.renderOrder = 13;
  group.add(fish, falling);
  return Object.assign(group, {own, fish, falling});
}

// The one drop that falls in the silence: a small lens of water that holds the whole sky upside down
export function buildDrop(light) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({uniforms: {...light},
    vertexShader: "varying vec3 vAt, vNormal_; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_;
      void main() { vec3 n = normalize(vNormal_), view = normalize(vAt - cameraPosition), through = refract(view, n, 0.75), back = reflect(view, n); through.y = -through.y; float rim = pow(1.0 - max(dot(-view, n), 0.0), 3.0);
        vec3 inside = mix(airOf(through) * 1.2, mix(uCloud, uAbove, 0.5 + 0.5 * fbm(through * 4.0)), smoothstep(0.02, 0.35, through.y)); if (through.y < 0.0) inside = vec3(0.09, 0.07, 0.035) * (0.6 + noise(through * 9.0));
        vec3 colour = mix(inside, airOf(back) * 1.3, rim * 0.7) + uKeyCol * pow(max(dot(back, uKeyDir), 0.0), 60.0) * 2.0 + uGlow * pow(max(dot(back, normalize(vec3(0.3, 1.0, 0.2))), 0.0), 40.0); gl_FragColor = vec4(colour, 1.0); }`}));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
