// The dancer's body: skins of torn wind inside each other, each turning at its own speed, threads of rain and dust that wind round her,
// and the skirt of dust round her foot. All of it follows one line (tornado-dance.js).
import * as THREE from "three";
import {SAMPLES, buildLine} from "./tornado-dance.js";
import {GLSL_LIGHT, GLSL_NOISE} from "./tornado-light.js";


export const GLSL_LINE = `
  uniform vec4 uLine[${SAMPLES}]; uniform vec3 uSide[${SAMPLES}];
  // her place, her width and two directions across her at the share s of her height
  void lineAt(float s, out vec3 at, out float wide, out vec3 across, out vec3 other) {
    float f = clamp(s, 0.0, 1.0) * ${(SAMPLES - 1).toFixed(1)}; int n = int(min(floor(f), ${(SAMPLES - 2).toFixed(1)})); float k = f - float(n);
    vec4 a = uLine[max(n - 1, 0)], b = uLine[n], c = uLine[n + 1], d = uLine[min(n + 2, ${SAMPLES - 1})];
    vec4 p = b + 0.5 * k * (c - a + k * (2.0 * a - 5.0 * b + 4.0 * c - d + k * (3.0 * (b - c) + d - a)));
    vec3 along = normalize(c.xyz - b.xyz + 1e-4);
    at = p.xyz; wide = max(p.w, 0.01);
    across = mix(uSide[n], uSide[n + 1], k); across = normalize(across - along * dot(across, along)); other = cross(along, across);
  }`;

function buildSkin(SKINS, ROUND, UP) {
  const place = [], index = [];
  for (let b = 0; b <= UP; b += 1) for (let a = 0; a <= ROUND; a += 1) {
    place.push(a / ROUND, b / UP, 0);
    if (a < ROUND && b < UP) { const n = b * (ROUND + 1) + a; index.push(n, n + 1, n + ROUND + 1, n + 1, n + ROUND + 2, n + ROUND + 1); }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  geometry.instanceCount = SKINS;
  return geometry;
}

/** One storm. `own` holds what differs from storm to storm: its colours, how clear it is (`uClear` 0 dust to 1 water), how much of it there is. */
export function buildWind(light, random, {threads = 420, puffs = 230, grains = 5200, skins: SKINS = 9, round = 88, up = 150} = {}) {
  const line = buildLine(), group = new THREE.Group();
  const own = {uLine: {value: line.line}, uSide: {value: line.side}, uTurn: {value: 0}, uAmount: {value: 1}, uClear: {value: 0}, uSkirt: {value: 1}, uSize: {value: 1080}, uLow: {value: new THREE.Color()}, uHigh: {value: new THREE.Color()},
    uBeat: {value: new THREE.Vector4()}, uEye: {value: 0}, uScale: {value: 1}};
  const uniforms = {...light, ...own};
  const add = (mesh, order) => { mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh); return mesh; };

  // 1. the skins: their far sides from outside in, then their near sides from inside out, so the light lies right through them
  const skin = buildSkin(SKINS, round, up);
  const makeSkin = (isBack) => new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: isBack ? THREE.BackSide : THREE.FrontSide, defines: isBack ? {BACK: 1} : {},
    vertexShader: `${GLSL_NOISE} ${GLSL_LINE} uniform float uTurn; varying vec3 vAt, vNormal_; varying vec2 vRound; varying float vS, vSkin, vWide, vLean;
      void main() {
        #ifdef BACK
        float skin = 1.0 - float(gl_InstanceID) / ${(SKINS - 1).toFixed(1)};
        #else
        float skin = float(gl_InstanceID) / ${(SKINS - 1).toFixed(1)};
        #endif
        vS = position.y; vSkin = skin; float a = position.x * 6.28318;
        vec3 at, across, other; float wide; lineAt(vS, at, wide, across, other);
        // inner skins turn faster, and all of them faster where she is slender
        vLean = a - uTurn * (2.3 - skin * 1.15) * (0.55 + 5.0 / (wide + 4.0));
        vec2 round_ = vec2(cos(vLean), sin(vLean)); vRound = round_;
        float lump = noise(vec3(round_ * 1.5, vS * 15.0 - uTurn * 0.35 + skin * 5.0)) - 0.5, fine = noise(vec3(round_ * 3.0, vS * 34.0 + skin * 9.0)) - 0.5;
        float r = wide * (0.32 + 0.78 * skin) * (1.0 + lump * (0.34 + 0.5 * skin) + fine * 0.2 * skin);
        vec3 out_ = across * cos(a) + other * sin(a);
        vAt = at + out_ * r; vNormal_ = normalize(out_ - vec3(0.0, 1.0, 0.0) * smoothstep(0.7, 1.0, vS) * 0.8); vWide = wide;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uTurn, uAmount, uClear, uEye; uniform vec3 uLow, uHigh; uniform vec4 uBeat; varying vec3 vAt, vNormal_; varying vec2 vRound; varying float vS, vSkin, vWide, vLean;
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt);
        #ifdef BACK
        n = -n;
        #endif
        // long torn bands that climb as they go round
        float climb = vS * 46.0 + vRound.x * 0.9 + vRound.y * 0.55 - uTurn * 0.5;
        float broad = fbm(vec3(vRound * 1.15, climb * 0.17 + vSkin * 7.0)), band = noise(vec3(vRound * 1.7 + 4.0, climb * 0.62 + vSkin * 3.0)), hair = noise(vec3(vRound * 2.4 + 9.0, climb * 2.7 + vSkin * 11.0));
        float torn = broad * 0.62 + band * 0.3 + hair * 0.2;
        float thick = smoothstep(0.4 + vSkin * 0.2, 0.72 + vSkin * 0.12, torn);
        float facing = abs(dot(n, view)), rim = pow(max(1.0 - facing, 0.0), 2.0);
        float edge = smoothstep(0.02, mix(0.3, 0.62, vSkin), facing);                                        // seen along itself a skin has no end, it thins away
        float alpha = thick * edge * mix(0.78, 0.42, vSkin) * min(uAmount, 1.0);
        alpha *= smoothstep(1.0, 0.86, vS) * smoothstep(0.0, 0.03, vS);
        float dusty = smoothstep(0.55, 0.02, vS + (broad - 0.5) * 0.35);
        vec3 body = mix(uHigh, uLow, dusty) * (0.35 + band * 0.55 + hair * 0.35);
        float key = clamp(dot(n, uKeyDir) * 0.75 + 0.32 + (band - 0.5) * 0.9, 0.0, 1.6), through = pow(max(dot(-view, uKeyDir), 0.0), 3.0);
        vec3 colour = body * (uKeyCol * (key * 1.05 + through * 0.9 * (1.0 - thick * 0.5)) + uAbove * 0.7 + uStrip * 0.16);
        // the light she carries: it wanders up in her on the beat, and lightning fills her from inside
        float inner = pow(1.0 - vSkin, 1.5), heart = exp(-pow((vS - uBeat.x) * 7.0, 2.0)) * uBeat.y + exp(-pow((vS - uBeat.z) * 7.0, 2.0)) * uBeat.w;
        colour += uGlow * (heart * (0.02 + 0.42 * inner) * (0.1 + hair * hair * 1.8) + uFlash * (0.2 + inner * 1.5) * (0.25 + torn) * exp(-pow(distance(vAt.y, uFlashAt.y) / 34.0, 2.0)));
        // as water she is glass: only her edges and her stripes of light are seen
        if (uClear > 0.0) {
          float stripe = smoothstep(0.62, 0.86, hair * 0.6 + band * 0.5);
          vec3 glass = mix(mix(uAbove * 0.5, uGlow * 0.16, broad), uKeyCol * 0.85, stripe * 0.75) + uGlow * (rim * 0.22 + heart * 0.25 * hair + uFlash * 0.45 * inner) + uStrip * pow(rim, 4.0) * 0.45;
          colour = mix(colour, glass, uClear); alpha = mix(alpha, clamp((0.03 + rim * 0.2 + stripe * 0.3 + smoothstep(0.55, 0.8, broad) * 0.12) * uAmount * smoothstep(1.0, 0.9, vS), 0.0, 0.6), uClear);
        }
        // seen from within: torn walls with the night between them, violet and gold light that runs round in them
        if (uEye > 0.0) {
          float gap = smoothstep(0.52, 0.76, torn) * smoothstep(0.55, 0.7, vSkin), run = pow(0.5 + 0.5 * sin(atan(vRound.y, vRound.x) * 1.0 + vS * 26.0 - uTurn * 1.6), 6.0);
          vec3 wall = body * (uKeyCol * (0.1 + 0.75 * pow(hair * 0.5 + band * 0.6, 2.2)) + uAbove * 0.35) + (mix(uGlow, vec3(0.75, 0.42, 1.0), 0.55) * run * (0.2 + 2.2 * hair * band) + vec3(1.0, 0.55, 0.2) * smoothstep(0.5, 0.05, vS) * (0.12 + 1.1 * band * hair)) + uGlow * uFlash * (0.3 + hair);
          colour = mix(colour, wall, uEye); alpha = mix(alpha, gap * edge * 0.8 * smoothstep(1.0, 0.9, vS), uEye);
        }
        alpha *= smoothstep(1.5, 9.0, distance(cameraPosition, vAt));
        // where her line has no length a sum has no number: such a point is left out
        if (!(alpha >= 0.004) || !(dot(colour, vec3(1.0)) < 1000.0)) discard;
        gl_FragColor = vec4(hazed(colour, vAt), alpha);
      }`});
  add(new THREE.Mesh(skin, makeSkin(true)), 10);

  // 2. threads: silver cords of rain above, dust and leaves below, each a piece of a spiral that climbs
  const LONG = 26, strip = new THREE.InstancedBufferGeometry(), place = [], index = [], seed = new Float32Array(threads * 4);
  for (let n = 0; n <= LONG; n += 1) { place.push(n / LONG, -1, 0, n / LONG, 1, 0); if (n < LONG) index.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2); }
  strip.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  strip.setIndex(index);
  for (let n = 0; n < seed.length; n += 1) seed[n] = random();
  strip.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  strip.instanceCount = threads;
  const threadLook = {uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} ${GLSL_LINE} attribute vec4 aSeed; uniform float uTurn; varying float vShare, vAcross, vS, vFront; varying vec4 vSeed; varying vec3 vAt;
      vec3 placeOf(float s, float turn, float far) { vec3 at, across, other; float wide; lineAt(s, at, wide, across, other); return at + (across * cos(turn) + other * sin(turn)) * wide * far; }
      void main() {
        vShare = position.x; vAcross = position.y; vSeed = aSeed;
        float life = fract(uTurn * (0.05 + aSeed.x * 0.07) + aSeed.y), low = aSeed.z * 1.05 - 0.1, s = low + life * 0.22 + vShare * (0.03 + aSeed.w * 0.13);
        // no two run the same way: some lie flat, some climb steeply, and each leaves her body a little at its end
        float far = 0.55 + aSeed.w * 0.55 + vShare * vShare * aSeed.x * 0.3 + (noise(vec3(vShare * 3.0, aSeed.y * 30.0, uTurn * 0.2)) - 0.5) * 0.3, turn = aSeed.y * 40.0 + uTurn * (1.7 - aSeed.w * 0.5) + vShare * (0.7 + aSeed.x * 1.5);
        s = clamp(s, 0.004, 0.985); vS = s;
        vec3 at = placeOf(s, turn, far), next = placeOf(min(s + 0.003, 0.99), turn + 0.06, far);
        vec3 toEye = cameraPosition - at, across = normalize(cross(next - at + 1e-4, toEye));
        vec3 mid, one, two; float wide; lineAt(s, mid, wide, one, two);
        vFront = dot(normalize(at - mid), normalize(toEye));
        float thin = (0.06 + 0.4 * aSeed.x * aSeed.x * aSeed.x) * sin(vShare * 3.1416) + length(toEye) * 0.0003;
        vAt = at + across * vAcross * thin;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uAmount, uClear; uniform vec3 uLow, uHigh; varying float vShare, vAcross, vS, vFront; varying vec4 vSeed; varying vec3 vAt;
      void main() {
        #ifdef BACK
        if (vFront > 0.0) discard;
        #else
        if (vFront <= 0.0) discard;
        #endif
        float dusty = smoothstep(0.62, 0.1, vS + (vSeed.x - 0.5) * 0.3);
        vec3 colour = mix(mix(vec3(0.62, 0.72, 0.85), uGlow, 0.35), uLow * 1.1, dusty * (1.0 - uClear)) * (uKeyCol * 0.8 + uAbove * 0.5 + uStrip * 0.3) + uGlow * uFlash * 0.7;
        // at a strip's edge vAcross can pass 1 by a hair, and a power of a number below zero has no value: black pixels
        float alpha = max(sin(vShare * 3.1416), 0.0) * pow(max(1.0 - abs(vAcross), 0.0), 1.5) * (0.05 + 0.2 * vSeed.y * vSeed.y) * uAmount * smoothstep(0.98, 0.8, vS) * smoothstep(2.0, 12.0, distance(cameraPosition, vAt));
        if (!(alpha > 0.001)) discard;
        gl_FragColor = vec4(hazed(colour, vAt), alpha);
      }`};
  add(new THREE.Mesh(strip, new THREE.ShaderMaterial({...threadLook, defines: {BACK: 1}})), 10.5);
  add(new THREE.Mesh(skin, makeSkin(false)), 11);
  add(new THREE.Mesh(strip, new THREE.ShaderMaterial(threadLook)), 11.5);

  // 3. the skirt: billows of dust that go round the foot, wide and low, lit from the side
  const card = new THREE.InstancedBufferGeometry();
  card.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  card.setIndex([0, 1, 2, 0, 2, 3]);
  const cardSeed = new Float32Array(puffs * 4);
  for (let n = 0; n < cardSeed.length; n += 1) cardSeed[n] = random();
  card.setAttribute("aSeed", new THREE.InstancedBufferAttribute(cardSeed, 4));
  card.instanceCount = puffs;
  add(new THREE.Mesh(card, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false,
    vertexShader: `${GLSL_LINE} attribute vec4 aSeed; uniform float uTurn, uSkirt, uScale; varying vec2 vUv; varying float vLife, vSeed; varying vec3 vAt, vOut;
      void main() {
        float life = fract(uTurn * (0.035 + aSeed.x * 0.045) + aSeed.y); vLife = life; vSeed = aSeed.z * 40.0; vUv = position.xy;
        vec3 foot = uLine[0].xyz; float base = uLine[0].w;
        float far = base * 0.5 + (3.0 + 19.0 * aSeed.w * sqrt(life)) * uSkirt * uScale, turn = aSeed.z * 6.283 + uTurn * (0.5 + 3.5 / (far * 0.25 + 1.0));
        float size = (1.2 + 6.5 * sqrt(life) * (0.35 + aSeed.x * aSeed.y * 1.8)) * (0.5 + 0.5 * uSkirt) * uScale;
        // most of it stays low and runs out over the ground, a few billows are pulled up beside her
        vec3 middle = foot + vec3(cos(turn) * far, size * 0.3 + (1.0 + 22.0 * pow(aSeed.x, 4.0)) * life * uSkirt * uScale, sin(turn) * far); vOut = vec3(cos(turn), 0.0, sin(turn));
        vec3 toEye = normalize(cameraPosition - middle), across = normalize(vec3(toEye.z, 0.0, -toEye.x) + 1e-5), up = cross(toEye, across);
        vAt = middle + (across * position.x * 1.3 + up * position.y) * size; vAt.y = max(vAt.y, 0.02);
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uAmount, uClear, uSkirt, uScale; uniform vec3 uLow, uHigh; varying vec2 vUv; varying float vLife, vSeed; varying vec3 vAt, vOut;
      void main() {
        float r = length(vUv); if (r > 1.0) discard;
        vec3 p = vec3(vUv * 1.3 - vec2(uTime * 0.5, uTime * 0.15), vSeed);
        float puff = fbm(p * 1.7 + fbm(p * 2.3)), lit_ = fbm(p * 1.7 + vec3(uKeyDir.xy * 0.22, 0.0) + fbm(p * 2.3)) - puff;
        float thick = smoothstep(0.95, 0.1, r + (puff - 0.42) * 1.9);
        vec3 body = mix(uLow, uHigh, uClear * 0.8 + 0.15) * (0.4 + puff * 0.75);
        vec3 colour = body * (uKeyCol * clamp(0.5 + dot(vOut, uKeyDir) * 0.4 - lit_ * 3.6, 0.05, 1.5) + uAbove * 0.6 + uStrip * 0.12) + uGlow * uFlash * 0.35 * puff;
        float alpha = thick * smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.3, 1.0, vLife)) * 0.36 * uAmount * smoothstep(0.0, 0.5, uSkirt) * smoothstep(3.0, 16.0, distance(cameraPosition, vAt)) * smoothstep(0.0, 1.4, vAt.y);
        if (!(alpha > 0.002) || !(dot(colour, vec3(1.0)) < 1000.0)) discard;
        gl_FragColor = vec4(hazed(colour, vAt), alpha);
      }`})), 12);

  // 4. grains: earth, leaves and straw that fly round her, dark against the light
  const list = new Float32Array(grains * 3), more = new Float32Array(grains * 4);
  for (let n = 0; n < grains; n += 1) { list.set([random(), random(), random()], n * 3); more.set([random(), random(), random(), random()], n * 4); }
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute("position", new THREE.BufferAttribute(list, 3));
  cloud.setAttribute("aSeed", new THREE.BufferAttribute(more, 4));
  add(new THREE.Points(cloud, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false,
    vertexShader: `${GLSL_LINE} attribute vec4 aSeed; uniform float uTurn, uSkirt, uSize, uAmount, uScale; varying float vShow, vSeed; varying vec3 vAt;
      void main() {
        float life = fract(uTurn * (0.03 + aSeed.x * 0.06) + aSeed.y), s = life * life * (0.12 + 0.75 * aSeed.z * aSeed.z);
        vec3 at, across, other; float wide; lineAt(s, at, wide, across, other);
        float far = wide * (0.9 + position.x * 0.8) + 14.0 * uSkirt * uScale * position.x * exp(-s * 16.0), turn = position.y * 6.283 + uTurn * (0.7 + 4.0 / (far * 0.3 + 1.0));
        vAt = at + (across * cos(turn) + other * sin(turn)) * far + vec3(0.0, (position.z * 2.0 + 0.2) * uScale, 0.0); vAt.y = max(vAt.y, 0.08);
        vec4 seen = viewMatrix * vec4(vAt, 1.0); vSeed = aSeed.w;
        vShow = smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.8, life) * smoothstep(2.0, 8.0, -seen.z) * uAmount;
        gl_Position = projectionMatrix * seen; gl_PointSize = clamp((0.09 + aSeed.w * aSeed.w * 0.3) * uScale * uSize / -seen.z, 1.0, uSize * 0.012);
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform vec3 uLow; uniform float uClear; varying float vShow, vSeed; varying vec3 vAt;
      void main() { vec2 p = gl_PointCoord - 0.5; float a = uTime * (4.0 + vSeed * 9.0) + vSeed * 40.0; p = vec2(p.x * cos(a) - p.y * sin(a), (p.x * sin(a) + p.y * cos(a)) * 2.2);
        if (length(p) > 0.5 || !(vShow > 0.004)) discard;
        vec3 earth = mix(mix(vec3(0.05, 0.035, 0.025), uLow * 0.5, vSeed), vec3(0.6, 0.8, 1.0), uClear);
        gl_FragColor = vec4(hazed(earth * (uKeyCol * 0.9 + uAbove * 0.5) + uGlow * uFlash * 0.2, vAt), vShow * 0.85); }`})), 12.5);

  return Object.assign(group, {own, line});
}
