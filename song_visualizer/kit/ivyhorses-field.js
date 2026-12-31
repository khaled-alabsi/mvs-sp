// The place of Old Carousel, Slow Stars: a meadow by the sea in which the carousel was forgotten, the wet round floor she dances on, and far away in the sky a plain of red dust.
import * as THREE from "three";
import {AIR, FLOOR, HIDE, NOISE, TURNED} from "./ivyhorses-air.js";
import {buildRandom} from "./song.js";

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value)), mix = (a, b, share) => a + (b - a) * share;
const soft = (low, high, value) => { const share = clamp((value - low) / (high - low)); return share * share * (3 - 2 * share); };
const hash = (x, z) => { const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return value - Math.floor(value); };
const noise = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz); return mix(mix(hash(ix, iz), hash(ix + 1, iz), fx), mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz); };

const SEA = -4.6;
// The meadow lies a little below the floor, rises to low hills on both sides and falls to the sea behind the carousel
export function heightAt(x, z) {
  const far = Math.hypot(x, z), side = soft(70, 230, Math.abs(x + 12)), shore = -118 + 16 * Math.sin(x * 0.021 + 1) + 7 * Math.sin(x * 0.06), hills = 15 * side * (0.55 + 0.75 * noise(x * 0.013 + 3, z * 0.013)) + 5 * soft(60, 200, z), low = -1.7 + 1.5 * (noise(x * 0.045, z * 0.045 + 5) - 0.5) * soft(35, 60, far) + 0.35 * (noise(x * 0.2, z * 0.2) - 0.5);

  return mix(low + hills, SEA - 3, soft(shore + 26 + 40 * side, shore - 8 - 60 * side, z));
}

const flatShader = (air, more, vertexShader, fragmentShader) => new THREE.ShaderMaterial({uniforms: {...air, ...more}, side: THREE.DoubleSide, vertexShader, fragmentShader});
const buildPolar = (around, out, farAt, findHeight, middle = [0, 0]) => {
  const spot = [], list = [];
  for (let ring = 0; ring <= out; ring += 1) for (let one = 0; one <= around; one += 1) { const way = one / around * Math.PI * 2, far = farAt(ring / out), x = middle[0] + Math.sin(way) * far, z = middle[1] + Math.cos(way) * far; spot.push(x, findHeight(x, z), z); }
  for (let ring = 0; ring < out; ring += 1) for (let one = 0; one < around; one += 1) { const at = ring * (around + 1) + one; list.push(at, at + around + 1, at + around + 2, at, at + around + 2, at + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.computeVertexNormals();

  return geometry;
};

export function buildField(air) {
  const meadow = new THREE.Mesh(buildPolar(360, 190, (share) => FLOOR - 1.5 + share ** 1.7 * 420, heightAt), flatShader(air, {flip: {value: 1}}, "varying vec3 vWorld, vNormal_; void main() { vWorld = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld, vNormal_;
      void main() {
        ${HIDE} vec2 p = vWorld.xz; float away = length(cameraPosition - vWorld), near_ = smoothstep(60.0, 8.0, away), large = fbm2(p * 0.045), small = fbm2(p * 0.6), blade = noise2(p * vec2(9.0, 5.0)); vec3 n = normalize(vNormal_ + 0.35 * vec3(noise2(p * 0.9) - 0.5, 0.0, noise2(p * 0.9 + 7.0) - 0.5));
        vec3 own = mix(vec3(0.13, 0.20, 0.075), vec3(0.42, 0.42, 0.19), 0.55 * large + 0.30 * small); own *= 0.74 + 0.42 * mix(0.5, blade, near_); own = mix(own, vec3(0.70, 0.66, 0.56), step(0.985, hash2(floor(p * 1.6))) * smoothstep(170.0, 40.0, away) * 0.6);
        float beach = smoothstep(${(SEA + 1.5).toFixed(1)}, ${(SEA + 0.2).toFixed(1)}, vWorld.y); own = mix(own, vec3(0.58, 0.52, 0.42) * (0.85 + 0.3 * small), beach); own *= 1.0 - 0.45 * smoothstep(${(FLOOR + 5).toFixed(1)}, ${FLOOR.toFixed(1)}, length(p));
        gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld), vWorld), 1.0);
      }`));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1500, 620, 1, 1).rotateX(-Math.PI / 2).translate(0, SEA, -80 - 310), flatShader(air, {flip: {value: 1}}, "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld;
      float swell(vec2 p) { return fbm2(p * vec2(0.05, 0.16) + vec2(time * 0.05, time * 0.10)) * 0.9 + 0.22 * noise2(p * vec2(0.4, 1.1) - time * 0.3); }
      void main() { ${HIDE} vec2 p = vWorld.xz; float here = swell(p), e = 0.4; vec3 n = normalize(vec3(-(swell(p + vec2(e, 0.0)) - here) / e, 1.0, -(swell(p + vec2(0.0, e)) - here) / e)), look = normalize(vWorld - cameraPosition), back = reflect(look, n); back.y = abs(back.y); float glance = 0.10 + 0.90 * pow(1.0 - max(dot(-look, n), 0.0), 3.0); vec3 colour = mix(mix(skyTop, skyLow, 0.3) * vec3(0.16, 0.30, 0.34), airAt(normalize(back), 0.0), glance); colour += sunColour * pow(max(dot(normalize(back), sunWay), 0.0), 90.0) * 0.9; gl_FragColor = vec4(intoAir(colour, vWorld), 1.0); }`));
  [meadow, water].forEach((mesh) => { mesh.frustumCulled = false; });

  return [meadow, water];
}

// Tall grass round the carousel, with dry stalks between it. `keepOut(x, z)`: true where none shall stand
export function buildGrass(air, keepOut = () => false, count = 15000) {
  const random = buildRandom(31), BLADES = 8, spot = [], list = [], placeList = [];
  for (let blade = 0; blade < BLADES; blade += 1) { const start = spot.length / 3; for (let row = 0; row <= 5; row += 1) for (const v of [-1, 1]) spot.push(row / 5, v, blade); for (let row = 0; row < 5; row += 1) { const at = start + row * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); } }
  for (let step = 0; step < count; step += 1) { const way = random() * Math.PI * 2, far = FLOOR + 0.7 + 74 * random() ** 1.7, x = Math.sin(way) * far, z = Math.cos(way) * far, y = heightAt(x, z); if (y < SEA + 1.6 || keepOut(x, z)) continue; placeList.push(x, y - 0.08, z, (0.8 + 1.5 * random()) * (0.55 + 0.9 * noise(x * 0.12, z * 0.12))); }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(placeList), 4));
  geometry.setIndex(list);
  geometry.instanceCount = placeList.length / 4;
  const mesh = new THREE.Mesh(geometry, flatShader(air, {flip: {value: 1}}, `${NOISE} uniform float wind, time; attribute vec4 aPlace; varying vec3 vWorld, vNormal_; varying vec2 vUp;
    void main() { float seed = hash2(aPlace.xz), blade = position.z, turn = blade * 2.4 + seed * 40.0, own = fract(seed * 17.0 + blade * 0.618), high = aPlace.w * (0.6 + 0.6 * own), u = position.x; high *= smoothstep(1.4, 4.0, length(aPlace.xz - cameraPosition.xz)); vec3 out_ = vec3(cos(turn), 0.0, sin(turn)); float gust = wind * (0.3 + 0.7 * noise2(aPlace.xz * 0.10 + vec2(-time * 0.6, 0.0)));
      vec3 p = aPlace.xyz + out_ * (0.55 * own + 0.34 * high * u * u * (0.3 + own)) + vec3(0.0, high * u * (1.0 - 0.12 * u), 0.0) + vec3(0.42, 0.0, 0.10) * gust * high * u * u; vec3 to = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p)); p += to * position.y * 0.030 * (1.0 + 0.022 * length(cameraPosition - p)) * (1.0 - u * 0.85); vWorld = p; vNormal_ = normalize(cameraPosition - p + out_ * 2.0 + vec3(0.0, 2.0, 0.0)); vUp = vec2(u, own); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vUp;
      void main() { ${HIDE} vec3 n = normalize(vNormal_), own = mix(vec3(0.075, 0.125, 0.045), mix(vec3(0.27, 0.38, 0.13), vec3(0.62, 0.52, 0.30), step(0.72, vUp.y)), vUp.x) * (0.7 + 0.5 * vUp.y); gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld) + throughIt(own, normalize(cameraPosition - vWorld), vWorld) * vUp.x, vWorld), 1.0); }`));
  mesh.frustumCulled = false;

  return mesh;
}

// ---------- the floor ----------
export const ISLAND = 18.5;                                   // inside it the floor stands still; the ring outside it turns with the horses
// The mirrored sky first, then the mirror images, then a skin of old painted boards under rain water: the wetter, the more of the mirror one sees
export function buildFloor(air) {
  const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", shape = new THREE.CircleGeometry(FLOOR, 160).rotateX(-Math.PI / 2), own = {wet: {value: 1}};
  const SLOPE = "vec2 slopeAt(vec2 p) { vec2 q = p * 1.1 + vec2(time * 0.10, time * 0.07); return vec2(noise2(q) - noise2(q + vec2(0.3, 0.0)), noise2(q + 5.0) - noise2(q + vec2(5.0, 5.3))) * 0.035 * (0.4 + wind) * smoothstep(60.0, 8.0, length(p - cameraPosition.xz)); }";
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...air, ...own}, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${SLOPE} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(normalize(vec3(back.x, abs(back.y), back.z)), 0.0), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...air, ...own}, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${TURNED} ${SLOPE} uniform float wet; varying vec3 vWorld;
    // a rose of painted petals: rings of rounded leaves, each ring turned by half a leaf
    float roseAt(vec2 p, out float leaf) { float r = length(p), a = atan(p.y, p.x), line = 0.0; leaf = 0.0; for (int ring = 0; ring < 5; ring++) { float k = float(ring), count = 5.0 + k * 2.0, cell = (a / 6.28318 + 0.5 * mod(k, 2.0) / count + k * 0.07) * count, side = abs(fract(cell) - 0.5) * 2.0, edge = 2.1 + k * 2.55 - 0.95 * side * side; float in_ = step(r, edge) * step(k < 0.5 ? 0.0 : 2.1 + (k - 1.0) * 2.55, r + 0.95); if (r < edge && leaf == 0.0) { leaf = 0.2 + 0.16 * k + 0.10 * hash2(vec2(floor(cell), k)); line = smoothstep(0.24, 0.05, edge - r); } } return line; }
    void main() {
      vec2 p = vWorld.xz; float r = length(p); bool isTurning = r > ${ISLAND.toFixed(1)}; if (isTurning) { float c = cos(spin), s = sin(spin); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
      float a = atan(p.y, p.x), away = length(cameraPosition - vWorld), near_ = smoothstep(46.0, 6.0, away);
      // boards: in the middle straight planks, in the ring wedges that point at the middle
      vec2 on = isTurning ? vec2(r, a * 27.0) : vec2(p.x, p.y); float board = on.y / 1.15, cell = floor(board), across = abs(fract(board) - 0.5), seam = smoothstep(0.44, 0.49, across), joint = smoothstep(0.045, 0.0, abs(fract(on.x / 7.0 + hash2(vec2(cell, 3.0))) - 0.5) * 7.0) * float(!isTurning), grain = noise2(vec2(on.x * 0.9 + cell * 7.0, on.y * 11.0)) * 0.6 + noise2(vec2(on.x * 3.5, on.y * 31.0 + cell)) * 0.4, own_ = hash2(vec2(cell, 9.0));
      vec3 wood = mix(vec3(0.17, 0.105, 0.065), vec3(0.47, 0.33, 0.215), 0.62 * grain + 0.38 * own_), paint; float leaf, line = roseAt(p, leaf);
      if (isTurning) { float wedge = step(0.5, fract(a / 6.28318 * 24.0)), band = smoothstep(0.12, 0.05, abs(r - 21.0)) + smoothstep(0.12, 0.05, abs(r - 31.6)); paint = mix(vec3(0.42, 0.115, 0.095), vec3(0.74, 0.66, 0.50), wedge); paint = mix(paint, vec3(0.80, 0.56, 0.22), clamp(band, 0.0, 1.0)); }
      else { paint = mix(vec3(0.12, 0.235, 0.20), mix(vec3(0.46, 0.10, 0.12), vec3(0.88, 0.50, 0.42), leaf), step(0.01, leaf)); paint = mix(paint, vec3(0.82, 0.60, 0.26), line * 0.8 + smoothstep(0.14, 0.06, abs(r - 16.2))); }
      float worn = smoothstep(0.40, 0.66, 0.55 * fbm2(p * 0.42 + 3.0) + 0.45 * grain + 0.16 * smoothstep(0.30, 0.46, across)); vec3 own = mix(paint * (0.75 + 0.35 * grain), wood, worn * 0.88) * (1.0 - 0.78 * max(seam, joint));
      float moss = smoothstep(0.60, 0.78, fbm2(p * 0.30 + 11.0) + 0.12 * seam) * smoothstep(12.0, 26.0, r); own = mix(own, vec3(0.16, 0.24, 0.07) * (0.7 + 0.6 * noise2(p * 7.0)), moss * 0.85);
      // where the water stands, and the damp boards between
      float pool = smoothstep(0.42, 0.58, fbm2(p * 0.17 + 2.0) + 0.05 * (1.0 - seam)) * wet; vec2 slope = slopeAt(vWorld.xz); vec3 look = normalize(vWorld - cameraPosition), n = normalize(vec3(-slope.x + 0.05 * (grain - 0.5) * (1.0 - pool), 1.0, -slope.y)); float glance = pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 2.0), mirror = mix(0.10 + 0.30 * glance, 0.30 + 0.52 * glance, pool); own *= mix(1.35, 0.95, pool);
      vec3 colour = lightIt(own, vec3(0.0, 1.0, 0.0), vWorld); colour *= isTurning ? 1.0 - 0.55 * smoothstep(0.35, 0.0, r - ${ISLAND.toFixed(1)}) : 1.0 - 0.30 * smoothstep(0.35, 0.0, ${ISLAND.toFixed(1)} - r); colour += sunColour * pow(max(dot(reflect(look, n), sunWay), 0.0), 60.0) * 0.35; if (cameraPosition.y < 0.0) discard;
      gl_FragColor = vec4(intoAir(colour, vWorld), clamp(1.0 - mirror, 0.05, 1.0));
    }`}));
  skin.renderOrder = -3.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return {meshList: [under, wipe, skin], ...own};
}

// ---------- the red dust ----------
// A plain as on Mars, far from the carousel: long low dunes, old round craters and stones
export const DUST = {x: 2000, z: 0};
const CRATERS = [[-46, -70, 24], [58, -112, 34], [22, -40, 9], [-92, -30, 17], [-18, -150, 40], [110, -50, 20]];
export function dustAt(x, z) {
  const px = x - DUST.x, pz = z - DUST.z; let high = 5 * noise(px * 0.018 + 2, pz * 0.03) + 1.1 * noise(px * 0.09, pz * 0.15 + 4) + 38 * soft(130, 420, Math.hypot(px, pz)) * noise(px * 0.012 + 7, pz * 0.012);
  for (const [cx, cz, r] of CRATERS) { const far = Math.hypot(px - cx, pz - cz) / r; high += r * 0.16 * (Math.exp(-(((far - 1) / 0.22) ** 2)) - 1.25 * soft(1.0, 0.45, far)); }

  return high;
}
export function buildDust(air) {
  const mesh = new THREE.Mesh(buildPolar(300, 200, (share) => share ** 1.7 * 520, dustAt, [DUST.x, DUST.z]), flatShader(air, {}, "varying vec3 vWorld, vNormal_; void main() { vWorld = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    `${NOISE} ${AIR} varying vec3 vWorld, vNormal_;
      void main() {
        vec2 p = vWorld.xz - vec2(${DUST.x.toFixed(1)}, 0.0); float away = length(cameraPosition - vWorld), near_ = smoothstep(70.0, 6.0, away), line = p.y * 1.4 + p.x * 0.4 + 2.2 * noise2(p * 0.22), wave = sin(line * 2.6), grit = noise2(p * 13.0), large = fbm2(p * 0.035); vec3 n = normalize(vNormal_ + vec3(0.28, 0.0, 1.0) * 0.16 * cos(line * 2.6) * smoothstep(120.0, 20.0, away) + 0.25 * near_ * vec3(noise2(p * 5.0) - 0.5, 0.0, noise2(p * 5.0 + 9.0) - 0.5));
        // stones: small dark ones that lie in the sand, each with its own shadow
        vec2 q = p * 0.55, cell = floor(q); float seed = hash2(cell); vec2 off = fract(q) - 0.5 - 0.5 * (vec2(fract(seed * 31.0), fract(seed * 57.0)) - 0.5); float big = 0.05 + 0.16 * pow(fract(seed * 73.0), 3.0), stone = step(0.62, seed) * smoothstep(big, big * 0.7, length(off * vec2(1.0, 1.3)) + 0.03 * noise2(p * 6.0)); float sand = hash2(floor(p * 28.0)) * 0.6 + hash2(floor(p * 11.0)) * 0.4; vec3 own = mix(vec3(0.33, 0.150, 0.110), vec3(0.66, 0.40, 0.30), 0.6 * large + 0.16 * wave + 0.20 * grit) * (1.0 + 0.40 * near_ * (sand - 0.5)); vec2 q2 = p * 1.9, cell2 = floor(q2); float seed2 = hash2(cell2 + 40.0), pebble = step(0.70, seed2) * smoothstep(0.16, 0.10, length(fract(q2) - 0.5 - 0.5 * (vec2(fract(seed2 * 31.0), fract(seed2 * 57.0)) - 0.5))) * near_; own = mix(own, vec3(0.20, 0.11, 0.09) + 0.25 * fract(seed2 * 91.0), pebble); own = mix(own, vec3(0.26, 0.13, 0.10) * (0.7 + 0.6 * grit), stone); n = normalize(n + stone * vec3(off.x, 0.0, off.y) * 5.0);
        gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld), vWorld), 1.0);
      }`));
  mesh.frustumCulled = false;

  return mesh;
}
