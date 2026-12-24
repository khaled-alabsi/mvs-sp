// The land under the bell of `bell`. Seven lands take turns; in each the rings of sound run over the ground, lift water, sand and snow, and bow the
// trees. Two rocks carry the bell, 64 small bells hang on them, and six strings are drawn over it from rock to rock.
import * as THREE from "three";
import {buildFrameMaterial, joinParts} from "./bell-form.js";
import {GLSL_LIGHT, GLSL_NOISE} from "./bell-light.js";

export const FLOOR = -34, ROCK_AT = 33, STRING_HIGH = 31;
// what each land is for the shader, how many trees stand there, whether they are firs, and what lies on the rocks (0 bare, 1 snow, 2 moss, 3 sand)
export const LANDS = {gorge: {kind: 0, trees: 260, fir: 1, cover: 2}, lake: {kind: 1, trees: 220, fir: 0, cover: 2}, snow: {kind: 2, trees: 420, fir: 1, cover: 1}, desert: {kind: 3, trees: 0, fir: 0, cover: 3},
  wood: {kind: 4, trees: 900, fir: 0, cover: 2}, ice: {kind: 5, trees: 0, fir: 0, cover: 1}, meadow: {kind: 6, trees: 300, fir: 0, cover: 2}};

const GLSL_LAND = `
  uniform int uLand; uniform float uBands[64], uDance, uSandLift; uniform vec2 uLean;
  float bandAt(float r) { float f = clamp((r - 14.0) / 2.1, 0.0, 62.99); int n = int(f); return mix(uBands[n], uBands[n + 1], fract(f)); }
  float riverAt(vec2 p) { return abs(p.x - 26.0 * sin(p.y * 0.012) - 8.0 * sin(p.y * 0.031 + 1.0)) / (17.0 + 6.0 * sin(p.y * 0.02 + 2.0)); }
  // how deep under water a place lies, 0 and more is water
  float waterAt(vec2 p) {
    float r = length(p), rag = (noise(vec3(p * 0.03, 3.0)) - 0.5) * 34.0 + (noise(vec3(p * 0.16, 5.0)) - 0.5) * 5.0;
    if (uLand == 0) return 1.0 - riverAt(p) + rag * 0.012; if (uLand == 1) return (150.0 - r + rag) / 40.0; if (uLand == 5) return 1.0; if (uLand == 6) return (62.0 - length(p - vec2(18.0, -30.0)) * 0.9 + rag * 0.8) / 40.0; return -1.0;
  }
  float hillAt(vec2 p) {
    float r = length(p), far, h;
    if (uLand == 0) { float side = abs(p.x - 20.0 * sin(p.y * 0.012)); far = smoothstep(34.0, 190.0, side); h = far * (55.0 + 90.0 * fbm(vec3(p * 0.008, 1.0))) + smoothstep(0.9, 1.6, riverAt(p)) * 3.0 * noise(vec3(p * 0.06, 2.0)); }
    else if (uLand == 1) { far = smoothstep(150.0, 480.0, r); h = far * (30.0 + 150.0 * fbm(vec3(p * 0.0048, 2.0))); }
    else if (uLand == 2) { far = smoothstep(60.0, 420.0, r); float ridge = 1.0 - abs(noise(vec3(p * 0.0075, 4.0)) * 2.0 - 1.0); h = far * (40.0 + 230.0 * ridge * fbm(vec3(p * 0.006, 5.0))) + 5.0 * noise(vec3(p * 0.025, 6.0)); }
    else if (uLand == 3) { float w = p.x * 0.035 + p.y * 0.012 + noise(vec3(p * 0.011, 8.0)) * 3.2, dune = pow(0.5 + 0.5 * sin(w), 1.7); h = dune * (3.0 + 20.0 * smoothstep(45.0, 300.0, r)) + smoothstep(300.0, 700.0, r) * 50.0 * noise(vec3(p * 0.006, 3.0)); }
    else if (uLand == 4) { far = smoothstep(90.0, 420.0, r); h = far * (24.0 + 95.0 * fbm(vec3(p * 0.007, 9.0))) + 4.0 * noise(vec3(p * 0.03, 1.0)); }
    else if (uLand == 5) h = smoothstep(420.0, 700.0, r) * 70.0 * pow(noise(vec3(p * 0.012, 2.0)), 2.0);
    else { far = smoothstep(80.0, 460.0, r); h = far * (20.0 + 110.0 * fbm(vec3(p * 0.0055, 7.0))) + 2.0 * noise(vec3(p * 0.04, 1.0)); }
    float wet = waterAt(p); if (uLand != 5) h = mix(h, min(h, 0.0) - 0.6, smoothstep(-0.06, 0.05, wet)); return h;
  }
  // what the sound does to the ground: the running rings, and standing rings as high as the bands of the song
  float soundAt(vec2 p) {
    float r = length(p), wet = smoothstep(-0.05, 0.1, waterAt(p)), soft = max(wet, uLand == 3 ? 0.45 : uLand == 2 ? 0.4 : 0.22); if (uLand == 3) r += 5.0 * cos(atan(p.y, p.x) * 8.0) * smoothstep(20.0, 70.0, r);   // the sand lies in figures, not in plain rings
    float stand = bandAt(r) * pow(0.5 + 0.5 * cos((r - 14.0) / 2.1 * 6.2832 * 0.5), 3.0) * smoothstep(12.0, 18.0, r) * smoothstep(150.0, 100.0, r) * 3.4 * uSandLift;
    return (ringLift(p) * 1.5 + stand) * soft + uDance * (ringLift(p) * 6.0 * smoothstep(8.0, 60.0, r) + 5.0 * sin(r * 0.11 - uTime * 7.0) * smoothstep(15.0, 60.0, r) * smoothstep(420.0, 160.0, r) * (0.5 + 0.5 * cos(atan(p.y, p.x) * 12.0 + r * 0.02)));
  }`;

function buildGround(uniforms) {
  const place = [], index = [], RINGS = 250, ROUND = 380;
  for (let b = 0; b <= RINGS; b += 1) for (let a = 0; a <= ROUND; a += 1) { const s = b / RINGS, r = 170 * s + 730 * s ** 4, w = (a / ROUND) * Math.PI * 2; place.push(Math.cos(w) * r, 0, Math.sin(w) * r); if (a < ROUND && b < RINGS) { const n = b * (ROUND + 1) + a; index.push(n, n + 1, n + ROUND + 1, n + 1, n + ROUND + 2, n + ROUND + 1); } }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_LAND} varying vec3 vAt; varying float vHill, vSound; void main() { vec2 p = position.xz; vHill = hillAt(p); vSound = soundAt(p); vAt = vec3(p.x, ${FLOOR.toFixed(1)} + vHill + vSound, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_LAND} varying vec3 vAt; varying float vHill, vSound;
      // the bell stands upside down in the water: a few steps along the mirrored look
      float bellIn(vec3 from, vec3 way) { float hit = 0.0; for (int k = 0; k < 18; k++) { float y = -1.0 + float(k) * 1.5, go = (y - from.y) / max(way.y, 0.03); vec3 q = from + way * go; float s = clamp(y / 21.0, 0.0, 1.0), wide = y < 0.0 ? 0.0 : mix(13.0, 7.2, pow(s, 0.45)) * step(y, 21.0); hit = max(hit, smoothstep(wide + 0.4, wide - 0.4, length(q.xz - uLean * (1.0 - y / 25.0))) * step(0.1, wide)); if (abs(q.x) > 24.0 && abs(q.x) < 44.0 && abs(q.z) < 12.0) hit = max(hit, 0.8); } return hit; }
      void main() {
        vec2 p = vAt.xz; float r = length(p), far = distance(cameraPosition, vAt), near = smoothstep(140.0, 15.0, far), wet = waterAt(p); vec3 view = normalize(vAt - cameraPosition);
        float e = 0.8 + far * 0.004; float h0 = hillAt(p) + soundAt(p); vec3 n = normalize(vec3(h0 - hillAt(p + vec2(e, 0.0)) - soundAt(p + vec2(e, 0.0)), e, h0 - hillAt(p + vec2(0.0, e)) - soundAt(p + vec2(0.0, e))));
        float broad = fbm(vec3(p * 0.04, 2.0)), fine = noise(vec3(p * 1.7, 3.0)), steep = 1.0 - n.y; vec3 albedo, rock = mix(vec3(0.2, 0.18, 0.17), vec3(0.36, 0.32, 0.28), fbm(vec3(p * 0.09, vAt.y * 0.16)));
        if (uLand == 0) albedo = mix(mix(vec3(0.12, 0.17, 0.07), vec3(0.24, 0.24, 0.1), broad), rock, smoothstep(0.12, 0.35, steep + (broad - 0.5) * 0.2));
        else if (uLand == 1) albedo = mix(mix(vec3(0.15, 0.22, 0.07), vec3(0.36, 0.33, 0.12), broad), rock, smoothstep(0.2, 0.45, steep));
        else if (uLand == 2) albedo = mix(vec3(0.46, 0.51, 0.59), rock * 0.8, smoothstep(0.3, 0.5, steep + (broad - 0.5) * 0.25));
        else if (uLand == 3) { float ripple = sin(p.x * 2.1 + p.y * 0.8 + noise(vec3(p * 0.25, 1.0)) * 5.0); albedo = mix(vec3(0.62, 0.38, 0.2), vec3(0.8, 0.56, 0.33), broad) * (0.94 + 0.08 * ripple * near); albedo *= 0.75 + 0.5 * clamp(vSound * 0.35 + 0.4, 0.0, 1.0); }
        else if (uLand == 4) albedo = mix(vec3(0.3, 0.14, 0.05), vec3(0.52, 0.29, 0.08), broad) * (0.6 + 0.7 * fine);
        else if (uLand == 5) {                                                         // floes: plates of ice with dark water between them
          vec2 q = p * 0.052, cell = floor(q); float one = 9.0, two = 9.0; vec2 id = vec2(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 c = cell + vec2(x, y), at = c + vec2(hash(vec3(c, 1.0)), hash(vec3(c, 2.0))) * 0.85; float d = distance(q, at); if (d < one) { two = one; one = d; id = c; } else two = min(two, d); }
          float plate = smoothstep(0.1, 0.16, two - one + (fine - 0.5) * 0.05) * step(0.22, hash(vec3(id, 5.0))); albedo = vec3(0.72, 0.82, 0.9) * (0.82 + 0.2 * broad); wet = mix(1.0, -1.0, plate); n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.4)); if (vHill > 1.0) { wet = -1.0; albedo = vec3(0.6, 0.76, 0.86); } }
        else albedo = mix(vec3(0.08, 0.15, 0.06), vec3(0.2, 0.26, 0.1), broad);
        albedo *= mix(1.0, 0.78 + fine * 0.44, near);
        vec3 bump = vec3(noise(vec3(p * 0.7, 1.0)) - 0.5, 0.0, noise(vec3(p * 0.7, 5.0)) - 0.5) * 0.45 * near * (uLand == 2 || uLand == 3 ? 0.35 : 1.0);
        // the bell and its rocks throw a long soft shadow; hollows of the rings are darker
        vec2 toSun = uFrom.xz / max(uFrom.y, 0.12); vec2 under = p - uLean + toSun * ${FLOOR.toFixed(1)} * -1.0 * -1.0; float shade = smoothstep(9.0, 17.0, length(p + toSun * ${(-FLOOR + 9).toFixed(1)})) * 0.75 + 0.25;
        vec3 c = lit(albedo, normalize(n + bump), vAt, shade); c += uRing * max(ringLift(p), 0.0) * (0.1 + 0.25 * uDance) * albedo * 2.0;
        if (wet > -0.05) {
          vec2 g = vec2(noise(vec3(p * 0.45 + uTime * 0.35, uTime * 0.5)) - noise(vec3(p * 0.45 + vec2(0.25, 0.0) + uTime * 0.35, uTime * 0.5)), noise(vec3(p * 0.45 + uTime * 0.35, uTime * 0.5)) - noise(vec3(p * 0.45 + vec2(0.0, 0.25) + uTime * 0.35, uTime * 0.5)));
          vec3 wn = normalize(vec3(n.x * 1.1 + g.x * 0.35, n.y + far * 0.004, n.z * 1.1 + g.y * 0.35)), m = reflect(view, wn); m.y = abs(m.y) + 0.015; float glance = 0.05 + 0.95 * pow(1.0 - max(dot(-view, wn), 0.0), 4.0);
          vec3 mirror = aroundOf(normalize(m), 0.12); mirror = mix(mirror, mirror * 0.22 + uKey * 0.05, bellIn(vAt, normalize(m)) * 0.9);
          vec3 deep = mix(vec3(0.012, 0.045, 0.05), uTop * 0.18, 0.5), water = mix(deep, mirror, clamp(glance + 0.08, 0.0, 1.0)) + uKey * pow(max(dot(normalize(m), uFrom), 0.0), 240.0) * 2.5;
          water += uRing * max(ringLift(p), 0.0) * 0.22 + mix(uRing, uBand, 0.4) * smoothstep(1.0, 3.2, vSound) * 0.28;
          c = mix(c * mix(1.0, 0.55, smoothstep(-0.05, 0.0, wet)), water, smoothstep(0.0, 0.03, wet));
        }
        gl_FragColor = vec4(hazed(c, vAt), 1.0);
      }`}));
  mesh.frustumCulled = false;
  return mesh;
}

// Trees: a round crown of many leaves, or a fir in layers. They bow outwards where a ring runs through and swing back.
function buildTrees(uniforms, random) {
  const corner = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position, leaves = [], other = [], from = [], LUMPS = 330;
  for (let n = 0; n < LUMPS; n += 1) {
    const turn = random() * 6.283, a = random(), up = random() ** 0.8, far = Math.sqrt(random());
    const s = 0.34 + 0.66 * a, wide = 0.27 * Math.sqrt(Math.max(0, 1 - ((a - 0.45) / 0.56) ** 2)), size = 0.022 + random() * 0.026, layer = Math.floor(up * 8) / 8, slope = up * 8 - Math.floor(up * 8), cone = 0.24 * (1 - layer) * (1 - slope * 0.55) + 0.012;
    for (let k = 0; k < 9; k += 1) {
      const c = Math.floor(random() * corner.count), x = corner.getX(c) * size, y = corner.getY(c) * size, z = corner.getZ(c) * size;
      leaves.push(Math.cos(turn) * wide * far + x, s + y, Math.sin(turn) * wide * far + z);
      other.push(Math.cos(turn) * cone * (0.55 + 0.45 * far) + x * 0.9, 0.12 + 0.88 * (layer + slope * 0.125) - far * 0.035 + y * 0.6, Math.sin(turn) * cone * (0.55 + 0.45 * far) + z * 0.9);
      from.push(Math.cos(turn), far, Math.sin(turn));
    }
  }
  const trunk = new THREE.CylinderGeometry(0.01, 0.024, 0.7, 6, 2).translate(0, 0.33, 0).toNonIndexed().attributes;
  for (let n = 0; n < trunk.position.count; n += 1) for (const list of [leaves, other]) list.push(trunk.position.getX(n), trunk.position.getY(n), trunk.position.getZ(n));
  for (let n = 0; n < trunk.position.count; n += 1) from.push(trunk.normal.getX(n), -1, trunk.normal.getZ(n));
  const MOST = 900, at = new Float32Array(MOST * 4), geometry = new THREE.InstancedBufferGeometry();
  for (let n = 0; n < MOST; n += 1) { const turn = random() * 6.283, r = 52 + 240 * random() ** 1.5; at.set([Math.cos(turn) * r, Math.sin(turn) * r, random(), 9 + random() * 9], n * 4); }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(leaves, 3));
  geometry.setAttribute("aFir", new THREE.Float32BufferAttribute(other, 3));
  geometry.setAttribute("aFrom", new THREE.Float32BufferAttribute(from, 3));
  geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4));
  const own = {uFir: {value: 0}, uSnowy: {value: 0}}, mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...uniforms, ...own}, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_LAND} attribute vec3 aFir, aFrom; attribute vec4 aAt; uniform float uFir; varying vec3 vAt, vNormal_; varying float vDeep, vSeed, vUp;
      void main() { vec2 p = aAt.xy; vDeep = aFrom.y; vSeed = aAt.z; vec3 q = mix(position, aFir, uFir); vUp = q.y;
        vec2 out_ = normalize(p); float push = ringLift(p) * 0.55 + uDance * 0.25 * sin(length(p) * 0.11 - uTime * 7.0) + (noise(vec3(p * 0.05 + uTime * 0.5, 1.0)) - 0.5) * 0.12, bend = push * q.y;
        q.xz += vec2(noise(position * 40.0 + uTime * 3.0), noise(position * 40.0 + 9.0 + uTime * 3.0)) * 0.012 * step(0.0, aFrom.y);
        vec3 grown = vec3(q.x, q.y * cos(bend), q.z) * aAt.w; grown.xz += out_ * sin(bend) * q.y * aAt.w; float dry = step(waterAt(p), -0.12) * step(24.0, abs(abs(p.x) - ${ROCK_AT.toFixed(1)}) + abs(p.y)) * smoothstep(20.0, 34.0, distance(p, cameraPosition.xz));   // none stands right before the lens
        vAt = vec3(p.x, ${FLOOR.toFixed(1)} + hillAt(p) + soundAt(p) - 0.3, p.y) + grown * dry; vNormal_ = normalize(vec3(aFrom.x, 0.45, aFrom.z)); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uFir, uSnowy; uniform int uLand; varying vec3 vAt, vNormal_; varying float vDeep, vSeed, vUp;
      void main() { vec3 leaf = uLand == 4 ? mix(mix(vec3(0.62, 0.16, 0.04), vec3(0.86, 0.46, 0.06), fract(vSeed * 5.3)), vec3(0.8, 0.62, 0.14), step(0.72, fract(vSeed * 9.1))) : mix(vec3(0.1, 0.17, 0.05), vec3(0.24, 0.27, 0.08), fract(vSeed * 3.7)); leaf = mix(leaf, vec3(0.045, 0.1, 0.06) * (0.8 + 0.6 * vSeed), uFir);
        vec3 albedo = vDeep < 0.0 ? vec3(0.14, 0.1, 0.075) : leaf * mix(0.3, 1.0, smoothstep(0.2, 1.0, vDeep)) * (0.7 + 0.6 * noise(vAt * 1.5)); vec3 n = normalize(vNormal_);
        if (vDeep >= 0.0) albedo = mix(albedo, vec3(0.8, 0.85, 0.92), uSnowy * smoothstep(0.45, 0.62, noise(vAt * 0.9) * 0.6 + vDeep * 0.35)); vec3 view = normalize(vAt - cameraPosition);
        gl_FragColor = vec4(hazed(lit(albedo, n, vAt, 1.0) + albedo * uKey * pow(max(dot(view, uFrom), 0.0), 3.0) * 0.5, vAt), 1.0); }`}));
  mesh.frustumCulled = false;
  return Object.assign(mesh, {own});
}

// The two rocks: towers of layered stone, wide at the foot, with a flat head where the axle and the strings lie
function buildRocks(uniforms) {
  const list = [];
  for (const side of [-1, 1]) {
    const geometry = new THREE.CylinderGeometry(1, 1, 1, 120, 110, true), at = geometry.attributes.position, HEAD = 25.2, FOOT = FLOOR - 8;
    for (let n = 0; n < at.count; n += 1) { const s = at.getY(n) + 0.5, turn = Math.atan2(at.getZ(n), at.getX(n)), r = (11 + 15 * (1 - s) ** 2.4) * (s > 0.995 ? 0.0 : 1); at.setXYZ(n, side * ROCK_AT + Math.cos(turn) * r, FOOT + (HEAD - FOOT) * Math.min(1, s * 1.004), Math.sin(turn) * r * 0.92); }
    list.push(geometry.toNonIndexed());
  }
  const place = list.flatMap((one) => Array.from(one.attributes.position.array)), geometry = new THREE.BufferGeometry(), own = {uCover: {value: 2}};
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...uniforms, ...own}, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} uniform int uLand; varying vec3 vAt, vRest; void main() { vec3 p = position; vRest = p; float side = sign(p.x); vec3 mid = vec3(side * ${ROCK_AT.toFixed(1)}, p.y, 0.0), out_ = p - mid; float edge = smoothstep(25.0, 23.0, p.y);
        // blocks and ledges: whole layers stand out or lie back
        // each land has rocks of its own: layers, tall columns, or smooth bellies the wind has cut
        float own_ = float(uLand) * 7.3, layer = p.y * (uLand == 3 ? 0.34 : 0.17) + noise(p * 0.06 + own_) * 1.6, ledge = (hash(vec3(floor(layer), side, own_)) - 0.5) * (uLand == 3 ? 2.0 : 3.6) * smoothstep(0.0, 0.18, fract(layer)) * smoothstep(1.0, 0.82, fract(layer)), block = (fbm(vec3(p.x * 0.16, floor(layer) * 3.0 + own_, p.z * 0.16)) - 0.5) * 7.0;
        if (uLand == 0 || uLand == 5) { float a = atan(out_.z, out_.x * side) * 7.0 + (noise(vec3(p.y * 0.07, side, own_)) - 0.5) * 2.4 + (hash(vec3(floor(p.y * 0.11), side, own_)) - 0.5) * 0.9, col = floor(a), f = abs(fract(a) - 0.5); ledge = (hash(vec3(col, side, own_)) - 0.5) * 2.4 + smoothstep(0.38, 0.5, f) * -0.8; block = (hash(vec3(col, floor(p.y * 0.09 + hash(vec3(col, side, 3.0)) * 4.0), own_)) - 0.5) * 3.0; }
        p += normalize(out_ + 1e-4) * (ledge + block + (fbm(p * 0.45) - 0.5) * 2.6 + (fbm(p * 0.12 + own_) - 0.5) * 9.0 * smoothstep(22.0, 6.0, p.y)) * edge; vAt = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uCover; uniform int uLand; varying vec3 vAt, vRest;
      void main() { vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec3 q = vAt * 1.9; vec3 soft = vec3(fbm(q), fbm(q + 5.0), fbm(q + 9.0)) - 0.5; n = normalize(n + soft * 0.9);
        float own_ = float(uLand) * 7.3, layer = vAt.y * 0.34 + noise(vRest * 0.06 + own_) * 1.6 + (fbm(vAt * 0.6) - 0.5) * 0.5, tone = mix(hash(vec3(floor(layer), sign(vAt.x), 2.0)), hash(vec3(floor(layer) + 1.0, sign(vAt.x), 2.0)), smoothstep(0.7, 1.0, fract(layer)));
        vec3 dark = uLand == 0 ? vec3(0.13, 0.13, 0.14) : uLand == 3 ? vec3(0.42, 0.18, 0.09) : uLand == 5 ? vec3(0.12, 0.15, 0.18) : uLand == 4 ? vec3(0.2, 0.15, 0.11) : vec3(0.19, 0.18, 0.18), bright = uLand == 0 ? vec3(0.3, 0.3, 0.29) : uLand == 3 ? vec3(0.72, 0.4, 0.2) : uLand == 5 ? vec3(0.3, 0.36, 0.4) : uLand == 4 ? vec3(0.42, 0.33, 0.23) : vec3(0.4, 0.38, 0.35);
        float crack = smoothstep(0.035, 0.0, abs(fbm(vAt * vec3(0.3, 0.13, 0.3) + own_) - 0.5)); vec3 albedo = mix(dark, bright, tone * 0.45 + 0.55 * smoothstep(0.25, 0.75, fbm(vAt * 0.45 + 3.0))) * (1.0 - 0.4 * crack);
        float lies = smoothstep(0.35, 0.7, n.y + (noise(vAt * 0.4) - 0.5) * 0.5); vec3 cover = uCover < 1.5 ? vec3(0.52, 0.57, 0.64) : uCover < 2.5 ? vec3(0.13, 0.17, 0.06) : vec3(0.7, 0.46, 0.26); albedo = mix(albedo, cover, lies * step(0.5, uCover));
        float shade = 0.55 + 0.45 * smoothstep(-0.5, 0.4, soft.x + soft.y + 0.25); gl_FragColor = vec4(hazed(lit(albedo, n, vAt, shade), vAt), 1.0); }`}));
  mesh.frustumCulled = false;
  return Object.assign(mesh, {own});
}

// 64 small bells on iron arms, in four rows round the front of the rocks; each swings and lights up with its band
function buildSmallBells(uniforms) {
  const profile = [[0.0, 1.16], [0.1, 1.16], [0.12, 1.02], [0.24, 0.97], [0.34, 0.86], [0.38, 0.68], [0.42, 0.42], [0.5, 0.2], [0.64, 0.04], [0.66, 0.0], [0.6, 0.02], [0.46, 0.2], [0.37, 0.45], [0.32, 0.7], [0.0, 0.84]].map(([r, y]) => new THREE.Vector2(r, y - 1.15)), bell = new THREE.LatheGeometry(profile, 28).toNonIndexed(), tongue = new THREE.SphereGeometry(0.16, 10, 8).translate(0, -1.16, 0).toNonIndexed();
  const place = [...bell.attributes.position.array, ...tongue.attributes.position.array], normal = [...bell.attributes.normal.array, ...tongue.attributes.normal.array], geometry = new THREE.InstancedBufferGeometry(), at = [], arms = [];
  for (let n = 0; n < 64; n += 1) { const side = n < 32 ? -1 : 1, k = n % 32, row = Math.floor(k / 8), one = (k % 8) / 7, turn = side < 0 ? mix(2.5, 0.35, one) : mix(2.79, 0.64, one), high = 17.5 - row * 5.2, r = 15.4 + row * 0.35, x = side * ROCK_AT + Math.cos(turn) * r, z = Math.sin(turn) * r;
    at.push(x, high, z, n); arms.push([new THREE.CylinderGeometry(0.12, 0.16, 6.5, 8), {at: [side * ROCK_AT + Math.cos(turn) * (r - 3), high + 0.1, Math.sin(turn) * (r - 3)], rotate: [Math.PI / 2, 0, Math.PI / 2 - turn].map((v, i) => (i === 2 ? v - 0 : v))}]); }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  geometry.instanceCount = 64;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float uBands[64], uTime; attribute vec4 aAt; varying vec3 vAt, vNormal_; varying float vLevel, vLow; void main() { float level = uBands[int(aAt.w)]; vLevel = level; vLow = -position.y; float a = sin(uTime * 11.0 + aAt.w * 0.7) * level * 0.75, c = cos(a), s = sin(a); vec3 p = position * (1.75 + 0.35 * level), n = normal; p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); vAt = aAt.xyz + p; vNormal_ = n; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_; varying float vLevel, vLow; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); bool back = dot(n, view) < 0.0; if (back) n = -n; vec3 base = vec3(0.86, 0.62, 0.3), c = base * (aroundOf(reflect(-view, n), 0.3) + uKey * pow(max(dot(n, normalize(uFrom + view)), 0.0), 60.0) * 1.2);
        c *= 0.75; c += mix(vec3(1.0, 0.55, 0.16), uRing, 0.2) * vLevel * vLevel * (back ? 1.3 : 0.32 * smoothstep(0.55, 1.15, vLow)); gl_FragColor = vec4(hazed(c, vAt), 1.0); }`}));
  mesh.frustumCulled = false;
  const iron = new THREE.Mesh(joinParts(arms.map(([one, look], n) => { const [x, y, z] = look.at, side = n < 32 ? -1 : 1, turn = Math.atan2(z, x - side * ROCK_AT); return [one.clone().rotateZ(Math.PI / 2).rotateY(-turn).translate(x, y, z), {}]; })), buildFrameMaterial(uniforms));
  return [mesh, iron];
}
const mix = (from, to, share) => from + (to - from) * share;

// Six strings from rock to rock over the bell. Each swings in one to four bows, as wide as its share of the guitar's bands
export const STRINGS = 6;
function buildStrings(uniforms) {
  const LONG = 220, ROUND = 10, place = [], index = [];
  for (let n = 0; n < STRINGS; n += 1) for (let a = 0; a <= LONG; a += 1) for (let b = 0; b <= ROUND; b += 1) { place.push(a / LONG, b / ROUND, n); if (a < LONG && b < ROUND) { const p = (n * (LONG + 1) + a) * (ROUND + 1) + b; index.push(p, p + ROUND + 1, p + 1, p + 1, p + ROUND + 1, p + ROUND + 2); } }
  const geometry = new THREE.BufferGeometry(), own = {uPluck: {value: new Float32Array(STRINGS)}};
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...uniforms, ...own}, side: THREE.DoubleSide,
    vertexShader: `uniform float uPluck[${STRINGS}], uTime; varying vec3 vAt, vNormal_; varying vec2 vWound; varying float vLoud, vThick; void main() { int n = int(position.z + 0.5); float s = position.x, loud = uPluck[n], bows = 1.0 + float(n) * 0.5, thick = mix(0.34, 0.12, float(n) / 5.0), a = position.y * 6.28318; vLoud = loud; vThick = float(n);
        float w = loud * (sin(s * 3.14159 * ceil(bows)) * sin(uTime * (52.0 + float(n) * 9.0)) + 0.4 * sin(s * 3.14159 * (ceil(bows) + 2.0)) * sin(uTime * 97.0)); vec3 mid = vec3(mix(-30.0, 30.0, s), ${STRING_HIGH.toFixed(1)} + w * 1.1 - 0.6 * sin(s * 3.14159), (float(n) - 2.5) * 1.5 + w * 0.35);
        vNormal_ = vec3(0.0, cos(a), sin(a)); vAt = mid + vNormal_ * thick; vWound = vec2(s * 60.0, a); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_; varying vec2 vWound; varying float vLoud, vThick; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; float turn = sin(vWound.x * 16.0 + vWound.y) * step(vThick, 3.5); n = normalize(n + vec3(turn * 0.55, 0.0, 0.0));
        vec3 base = vThick < 3.5 ? vec3(0.86, 0.6, 0.34) : vec3(0.72, 0.74, 0.78); vec3 c = base * (aroundOf(reflect(-view, n), 0.22) * (0.8 + 0.25 * turn) + uKey * pow(max(dot(n, normalize(uFrom + view)), 0.0), 50.0) * 1.6); c += uRing * vLoud * (0.25 + 0.5 * pow(1.0 - abs(dot(n, view)), 2.0)); gl_FragColor = vec4(hazed(c, vAt), 1.0); }`}));
  mesh.frustumCulled = false;
  // the pegs that hold them, on both rocks
  const pegs = [];
  for (const side of [-1, 1]) { pegs.push([new THREE.BoxGeometry(1.6, 6.6, 11), {at: [side * 30.6, 28.0, 0], made: 1}], [new THREE.BoxGeometry(1.75, 0.5, 11.3), {at: [side * 30.6, 29.6, 0]}]); for (let n = 0; n < STRINGS; n += 1) pegs.push([new THREE.CylinderGeometry(0.42, 0.42, 2.6, 14), {at: [side * 30.6, 31, (n - 2.5) * 1.5], rotate: [0, 0, Math.PI / 2]}]); }
  pegs.push([new THREE.BoxGeometry(5, 2.6, 5), {at: [-24.6, 24.0, 0], made: 1}], [new THREE.BoxGeometry(5, 2.6, 5), {at: [24.6, 24.0, 0], made: 1}], [new THREE.CylinderGeometry(0.72, 0.72, 54, 18), {at: [0, 25, 0], rotate: [0, 0, Math.PI / 2]}]);
  return [Object.assign(mesh, {own}), new THREE.Mesh(joinParts(pegs), buildFrameMaterial(uniforms))];
}

export function buildLand(light, random) {
  const own = {uLand: {value: 0}, uBands: {value: new Float32Array(64)}, uDance: {value: 0}, uSandLift: {value: 1}, uLean: {value: new THREE.Vector2()}}, uniforms = {...light, ...own};
  const group = new THREE.Group(), ground = buildGround(uniforms), trees = buildTrees(uniforms, random), rocks = buildRocks(uniforms), [small, arms] = buildSmallBells(uniforms), [strings, pegs] = buildStrings(uniforms);
  group.add(ground, trees, rocks, small, arms, strings, pegs);
  return Object.assign(group, {own, ground, trees, rocks, strings, set(name) {
    const one = LANDS[name];
    own.uLand.value = one.kind;
    trees.geometry.instanceCount = one.trees;
    trees.visible = one.trees > 0;
    trees.own.uFir.value = one.fir;
    trees.own.uSnowy.value = name === "snow" ? 1 : 0;
    rocks.own.uCover.value = one.cover;
  }});
}
