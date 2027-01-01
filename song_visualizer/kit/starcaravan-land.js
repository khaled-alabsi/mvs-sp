// The oasis of Caravan of Stars: a round pool between dunes, whose water is the stage, an old stone well on its left bank, rushes, and behind it a long dune with a sharp crest on which the
// caravan walks.
import * as THREE from "three";
import {AIR, NOISE} from "./starcaravan-air.js";
import {buildRandom} from "./song.js";

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value)), mix = (a, b, share) => a + (b - a) * share;
const soft = (low, high, value) => { const share = clamp((value - low) / (high - low)); return share * share * (3 - 2 * share); };
const hash = (x, z) => { const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return value - Math.floor(value); };
const noise = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz); return mix(mix(hash(ix, iz), hash(ix + 1, iz), fx), mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz); };
const joined = (a, b, k) => { const h = clamp(0.5 + 0.5 * (a - b) / k); return mix(b, a, h) + k * h * (1 - h); };

const LAKE = 13.2, FIELD = {x: -280, z: -300, wide: 560, deep: 420, columns: 1120, rows: 840};
export const WELL = {x: -18.6, z: -11.5};

// ---------- the dunes ----------
// Each dune: where its crest runs for an x, how high it is there, and how steep its two sides are. The side towards the pool is the steep one, down which the sand slides
const DUNES = [
  {crest: (x) => -88 - 13 * Math.sin(x * 0.021 + 0.8) - 5 * Math.sin(x * 0.055), high: (x) => (27 + 13 * Math.sin(x * 0.016 - 0.5) + 3 * Math.sin(x * 0.047 + 1)) * soft(250, 130, Math.abs(x)), front: 0.60, back: 0.20},
  {crest: (x) => -48 - 0.0035 * (x + 66) ** 2 - 4 * Math.sin(x * 0.06), high: (x) => 13.5 * Math.exp(-(((x + 66) / 38) ** 2)), front: 0.56, back: 0.24},
  {crest: (x) => -40 - 0.0040 * (x - 62) ** 2 + 3 * Math.sin(x * 0.07 + 2), high: (x) => 10.5 * Math.exp(-(((x - 62) / 34) ** 2)), front: 0.56, back: 0.24},
  {crest: (x) => -205 + 16 * Math.sin(x * 0.014 + 2.2), high: (x) => 30 + 9 * Math.sin(x * 0.012 + 2.8), front: 0.50, back: 0.2},
  {crest: (x) => 92 + 9 * Math.sin(x * 0.03), high: () => 13, front: 0.22, back: 0.4}];
const lakeAt = (x, z) => { const way = Math.atan2(z, x); return Math.hypot(x, z) * (1 + 0.05 * Math.sin(way * 2 + 0.6) + 0.032 * Math.sin(way * 5 + 1)); };

function shapeAt(x, z) {
  let high = 0.9 + 1.6 * soft(18, 60, Math.hypot(x, z)) + 1.8 * (noise(x * 0.028 + 4, z * 0.028) - 0.5) * soft(16, 44, Math.hypot(x, z));
  for (const {crest, high: top, front, back} of DUNES) { const off = z - crest(x), tall = top(x); if (tall > 0.3) high = joined(high, off > 0 ? tall - front * off * (1 - 0.25 * soft(0, tall * 2.2, off)) : tall + back * off, 1.6); }
  const off = lakeAt(x, z);

  return mix(high + 0.25 * (noise(x * 0.25, z * 0.25) - 0.5), -1.5, 1 - soft(LAKE - 4.2, LAKE + 3.4, off));
}

let kept = null;
function findField() {
  if (kept) return kept;
  const {columns, rows} = FIELD, stepX = FIELD.wide / (columns - 1), stepZ = FIELD.deep / (rows - 1), high = new Float32Array(columns * rows * 4);
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) high[(row * columns + column) * 4] = shapeAt(FIELD.x + column * stepX, FIELD.z + row * stepZ);
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) { const at = (row * columns + column) * 4; high[at + 1] = (high[(row * columns + Math.min(columns - 1, column + 1)) * 4] - high[(row * columns + Math.max(0, column - 1)) * 4]) / stepX / 2; high[at + 2] = (high[(Math.min(rows - 1, row + 1) * columns + column) * 4] - high[(Math.max(0, row - 1) * columns + column) * 4]) / stepZ / 2; }
  const landHigh = new THREE.DataTexture(high, columns, rows, THREE.RGBAFormat, THREE.FloatType);
  Object.assign(landHigh, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true});
  kept = {high, landHigh};

  return kept;
}

export function heightAt(x, z) {
  const {high} = findField(), {columns, rows} = FIELD, a = clamp((x - FIELD.x) / FIELD.wide) * (columns - 1), b = clamp((z - FIELD.z) / FIELD.deep) * (rows - 1), i = Math.min(columns - 2, Math.floor(a)), j = Math.min(rows - 2, Math.floor(b)), one = (column, row) => high[(row * columns + column) * 4];

  return mix(mix(one(i, j), one(i + 1, j), a - i), mix(one(i, j + 1), one(i + 1, j + 1), a - i), b - j);
}
// The crest on which the caravan walks: the place over an x
export const crestAt = (x) => { const z = DUNES[0].crest(x) - 0.6; return {x, y: heightAt(x, z), z}; };

const FIND = `vec2 fieldAt(vec2 p) { return (vec2((p.x - ${FIELD.x.toFixed(1)}) / ${FIELD.wide.toFixed(1)}, (p.y - ${FIELD.z.toFixed(1)}) / ${FIELD.deep.toFixed(1)}) * vec2(${(FIELD.columns - 1).toFixed(1)}, ${(FIELD.rows - 1).toFixed(1)}) + 0.5) / vec2(${FIELD.columns.toFixed(1)}, ${FIELD.rows.toFixed(1)}); }`;
// A mirror image shows only where the eye looks through the pool
export const THROUGH_LAKE = `uniform sampler2D landHigh; ${FIND}
  bool isInLake(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return length(on) < 17.0 && texture2D(landHigh, fieldAt(on)).x < 0.08; }`;

export function buildLand(air) {
  air.landHigh.value = findField().landHigh;
  const AROUND = 440, OUT = 260, spot = [], list = [];
  for (let out = 0; out <= OUT; out += 1) for (let around = 0; around <= AROUND; around += 1) { const way = around / AROUND * Math.PI * 2, far = 7 + (out / OUT) ** 1.6 * 480; spot.push(Math.sin(way) * far, 0, Math.cos(way) * far); }
  for (let out = 0; out < OUT; out += 1) for (let around = 0; around < AROUND; around += 1) { const at = out * (AROUND + 1) + around; list.push(at, at + AROUND + 1, at + AROUND + 2, at, at + AROUND + 2, at + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform sampler2D landHigh; ${FIND} uniform float flip; varying vec3 vWorld; void main() { vWorld = vec3(position.x, texture2D(landHigh, fieldAt(position.xz)).x * flip, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip; varying vec3 vWorld;
        void main() {
          vec3 at = vWorld * vec3(1.0, flip, 1.0); if (flip < 0.0 ? !isInLake(vWorld) || at.y < 0.0 : (at.y < 0.0 && length(at.xz) < 20.0)) discard;
          vec2 p = at.xz; vec4 land = texture2D(landHigh, fieldAt(p)); vec3 n = normalize(vec3(-land.y, 1.0, -land.z)), eye = cameraPosition * vec3(1.0, flip, 1.0); float away = length(eye - at), near_ = smoothstep(46.0, 6.0, away), middle = smoothstep(210.0, 40.0, away), steep = 1.0 - n.y;
          // ripples that the wind has drawn: long crooked lines across it, finer near the eye; none on the steep side, where the sand slides
          vec2 q = p + 2.6 * vec2(noise2(p * 0.12), noise2(p * 0.12 + 7.0)); float line = q.y * 1.9 + q.x * 0.55 + 1.6 * noise2(p * 0.35), wave = sin(line * 3.6), fine = sin(line * 11.0 + 2.0 * noise2(p * 0.9)), calm = smoothstep(0.30, 0.12, steep) * smoothstep(0.9, 1.8, at.y); n = normalize(n + vec3(0.29, 0.0, 1.0) * calm * (0.20 * cos(line * 3.6) * middle + 0.12 * cos(line * 11.0) * near_));
          float grain = hash2(floor(p * 42.0)), large = fbm2(p * 0.05), slide = noise2(vec2(p.x * 1.4, p.y * 0.12)) * smoothstep(0.10, 0.22, steep); vec3 own = mix(vec3(0.60, 0.46, 0.34), vec3(0.86, 0.72, 0.56), 0.55 * large + 0.25 * slide + 0.10 * wave * calm + 0.05 * fine * near_); own *= 0.95 + 0.12 * grain * near_;
          float shore = smoothstep(1.05, 0.10, at.y + 0.35 * (noise2(p * 0.8) - 0.5)) * step(length(p), 24.0); own = mix(own, own * vec3(0.52, 0.50, 0.52), shore); float moss = smoothstep(0.52, 0.70, fbm2(p * 0.35 + 5.0)) * smoothstep(1.8, 0.4, at.y) * step(length(p), 26.0); own = mix(own, vec3(0.20, 0.30, 0.12), moss * 0.75);
          vec3 colour = lightIt(own, n, at); colour += (sunColour + 0.6 * starLight * vec3(0.5, 0.65, 1.0)) * step(0.992, hash2(floor(p * 16.0))) * near_ * pow(max(sin(time * 1.1 + grain * 40.0 + away * 2.0), 0.0), 6.0) * 0.8; gl_FragColor = vec4(intoAir(colour, at), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -6 : 0;

    return mesh;
  });
}

// ---------- the pool ----------
// The mirrored sky, the mirror images over it, then a skin of dark clear water over sand. `ripple`: rings from things that fall in; `drop`: seconds since the one star fell into the middle
export function buildPool(air) {
  const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", shape = new THREE.CircleGeometry(18.5, 120).rotateX(-Math.PI / 2), own = {ripple: {value: 0}, drop: {value: -1}};
  const SLOPE = `uniform float ripple, drop; float swellAt(vec2 p) { vec2 run = vec2(time * 0.06, time * 0.045); float far = length(p - vec2(0.0, -2.0)), ring = drop < 0.0 ? 0.0 : sin((far - drop * 3.2) * 3.4) * exp(-pow((far - drop * 3.2) * 0.42, 2.0)) * exp(-drop * 0.45); return fbm2(p * vec2(0.55, 0.75) + run) * 0.024 * (0.4 + wind) + ring * 0.050; }
    vec2 slopeAt(vec2 p) { float at = 0.08, here = swellAt(p); return vec2(swellAt(p + vec2(at, 0.0)) - here, swellAt(p + vec2(0.0, at)) - here) / at * mix(1.0, 0.25, smoothstep(12.0, 45.0, length(p - cameraPosition.xz))); }`;
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...air, ...own}, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${SLOPE} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(normalize(vec3(back.x, abs(back.y), back.z)), 0.8), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...air, ...own}, side: THREE.DoubleSide, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} uniform sampler2D landHigh; ${FIND} ${SLOPE} varying vec3 vWorld;
    void main() {
      vec2 p = vWorld.xz, slope = slopeAt(p); vec3 look = normalize(vWorld - cameraPosition), n = normalize(vec3(-slope.x, 1.0, -slope.y)); float glance = 0.06 + 0.34 * stars + (0.94 - 0.34 * stars) * pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 2.3), deep = clamp(-texture2D(landHigh, fieldAt(p)).x / 1.5, 0.0, 1.0);
      vec2 q = p + slope * 1.6; float wave = sin(q.y * 5.0 + q.x * 1.6 + 3.0 * noise2(q * 0.5)); vec3 bed = mix(vec3(0.44, 0.34, 0.24), vec3(0.66, 0.54, 0.40), 0.5 + 0.25 * wave + 0.4 * (fbm2(q * 0.5) - 0.5)); float web = pow(1.0 - abs(noise2(q * 0.9 + 0.8 * vec2(noise2(q * 0.6 + time * 0.1), noise2(q * 0.6 + 8.0 - time * 0.1))) * 2.0 - 1.0), 4.0);
      vec3 colour = lightIt(bed, vec3(0.0, 1.0, 0.0), vWorld) * (0.70 + 0.45 * web), water = vec3(0.10, 0.34, 0.40) * (mix(skyLow, skyTop, 0.5) * 0.8 + sunColour * 0.25 + starLight * 0.18); colour = mix(colour, water, mix(0.15, 0.72, deep)); vec3 back = reflect(look, n); colour += sunColour * pow(max(dot(back, sunWay), 0.0), 300.0) * 1.2;
      if (drop >= 0.0) { float far = length(p - vec2(0.0, -2.0)); colour += vec3(0.62, 0.78, 1.0) * exp(-pow((far - drop * 3.2) * 0.75, 2.0)) * exp(-drop * 0.42) * 0.85; }
      gl_FragColor = vec4(intoAir(colour, vWorld), clamp(1.0 - glance * 0.95, 0.05, 1.0));
    }`}));
  skin.renderOrder = -3.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return {meshList: [under, wipe, skin], ...own};
}

// ---------- the well ----------
// A ring of worn stones, two posts with a beam, a rope and a leather bucket, and the oil lamp on the rim
export function buildWell(air) {
  const random = buildRandom(8), spot = [], tone = [], normal = [], list = [], foot = heightAt(WELL.x, WELL.z) - 0.25;
  const add = (geometry, matrix, kind, own) => { const start = spot.length / 3, one = geometry.clone().applyMatrix4(matrix); one.computeVertexNormals(); spot.push(...one.attributes.position.array); normal.push(...one.attributes.normal.array); for (let number = 0; number < one.attributes.position.count; number += 1) tone.push(kind, own); for (const at of one.index.array) list.push(start + at); };
  const put = (x, y, z, turn = 0, lean = 0, tip = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, lean)), new THREE.Vector3(sx, sy, sz));
  const stone = new THREE.SphereGeometry(1, 14, 10);
  { const at = stone.attributes.position; for (let number = 0; number < at.count; number += 1) { const cube = (value) => Math.sign(value) * Math.abs(value) ** 0.45; at.setXYZ(number, cube(at.getX(number)), cube(at.getY(number)), cube(at.getZ(number))); } }
  for (let row = 0; row < 5; row += 1) for (let one = 0; one < 15; one += 1) { const way = (one + (row % 2) * 0.5 + 0.12 * (random() - 0.5)) / 15 * Math.PI * 2, far = 2.55 + 0.10 * (random() - 0.5) + (row === 4 ? 0.10 : 0); add(stone, put(Math.sin(way) * far, 0.32 + row * 0.60, Math.cos(way) * far, way, 0.05 * (random() - 0.5), 0, 0.50 + 0.05 * random(), 0.29, row === 4 ? 0.52 : 0.42), 0, random()); }
  const post = new THREE.CylinderGeometry(0.17, 0.22, 1, 12, 8), rope = new THREE.CylinderGeometry(0.045, 0.045, 1, 8, 12);
  for (const side of [-1, 1]) add(post, put(side * 2.5, 3.4, 0, 0, side * 0.05, 0, 1, 6.6, 1), 1, 0.3 + 0.3 * side);
  add(post, put(0, 6.35, 0, 0, Math.PI / 2, 0, 0.9, 6.2, 0.9), 1, 0.8);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 18), put(0, 6.35, 0, 0, Math.PI / 2, 0), 1, 0.5);
  add(rope, put(0.1, 5.1, 0.40, 0, 0, 0, 1, 2.3, 1), 2, 0.5);
  add(new THREE.CylinderGeometry(0.52, 0.36, 0.95, 20, 4, true), put(0.1, 3.5, 0.40), 3, 0.5);
  // the lamp: a little foot, a belly with a spout, and the flame
  const lampY = 3.25;
  add(new THREE.SphereGeometry(0.34, 18, 12), put(1.55, lampY, 2.0, 0, 0, 0, 1.25, 0.62, 1), 4, 0.5);
  add(new THREE.CylinderGeometry(0.16, 0.26, 0.16, 14), put(1.55, lampY - 0.22, 2.0), 4, 0.5);
  add(new THREE.ConeGeometry(0.12, 0.42, 10), put(1.98, lampY + 0.10, 2.0, 0, -1.15), 4, 0.5);
  add(new THREE.SphereGeometry(0.15, 12, 10), put(2.18, lampY + 0.42, 2.0, 0, 0, 0, 0.8, 1.9, 0.8), 5, 0.5);
  air.lampAt.value.set(WELL.x + 2.18, foot + lampY + 0.7, WELL.z + 2.0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aTone", new THREE.Float32BufferAttribute(tone, 2));
  geometry.setIndex(list);

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, stand: {value: new THREE.Vector3(WELL.x, foot, WELL.z)}, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: "uniform vec3 stand; uniform float flip, time; attribute vec2 aTone; varying vec3 vWorld, vOwn, vNormal_; varying vec2 vTone; void main() { vec3 p = position; if (aTone.x > 4.5) { p.x += 0.05 * sin(time * 7.0) * (p.y - 3.4); p.y += 0.04 * sin(time * 9.0); } vOwn = position; vNormal_ = normal; vTone = aTone; vWorld = (p + stand) * vec3(1.0, flip, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip; varying vec3 vWorld, vOwn, vNormal_; varying vec2 vTone;
        void main() {
          if (flip < 0.0 && !isInLake(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - there); if (dot(n, view) < 0.0) n = -n; float grain = noise2(vOwn.xz * 7.0 + vOwn.y * 5.0), fine = noise2(vOwn.xy * 26.0 + vOwn.z * 19.0); vec3 own;
          if (vTone.x < 0.5) { own = mix(vec3(0.42, 0.33, 0.25), vec3(0.68, 0.57, 0.44), 0.5 * vTone.y + 0.3 * grain + 0.2 * fine); own *= 1.0 - 0.45 * smoothstep(0.55, 0.75, noise2(vOwn.xz * 2.2 + vOwn.y * 3.1)); n = normalize(n + 0.30 * (vec3(noise2(vOwn.yz * 9.0), noise2(vOwn.xz * 9.0), noise2(vOwn.xy * 9.0)) - 0.5)); }
          else if (vTone.x < 1.5) { float grow = noise2(vec2(atan(vOwn.z, fract(vOwn.x * 0.4)) * 6.0, (vOwn.y + vOwn.x) * 0.9)); own = mix(vec3(0.20, 0.12, 0.07), vec3(0.48, 0.32, 0.19), 0.6 * grow + 0.4 * fine); }
          else if (vTone.x < 2.5) own = vec3(0.58, 0.46, 0.30) * (0.65 + 0.45 * step(0.5, fract(vOwn.y * 7.0 + atan(vOwn.z - 0.4, vOwn.x) * 0.5)));
          else if (vTone.x < 3.5) own = mix(vec3(0.24, 0.13, 0.07), vec3(0.42, 0.25, 0.14), grain); else own = mix(vec3(0.50, 0.32, 0.12), vec3(0.86, 0.62, 0.28), 0.5 + 0.5 * n.y);
          vec3 colour = lightIt(own, n, there); if (vTone.x > 3.5) colour += own * pow(max(dot(reflect(-view, n), sunWay), 0.0), 18.0) * sunColour; if (vTone.x > 4.5) colour = mix(own * 0.3, mix(vec3(2.2, 1.0, 0.28), vec3(2.4, 2.0, 1.2), smoothstep(3.9, 3.5, vOwn.y)), lamp); gl_FragColor = vec4(intoAir(colour, there), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
}

// ---------- the rushes ----------
// Clumps of tall thin rushes at the water, and short dry grass farther up. `keepOut(x, z)`: true where none shall stand
export function buildRushes(air, keepOut = () => false, count = 5200) {
  const random = buildRandom(31), BLADES = 9, spot = [], list = [], placeList = [];
  for (let blade = 0; blade < BLADES; blade += 1) { const start = spot.length / 3; for (let row = 0; row <= 6; row += 1) for (const v of [-1, 1]) spot.push(row / 6, v, blade); for (let row = 0; row < 6; row += 1) { const at = start + row * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); } }
  for (let step = 0; step < count * 12 && placeList.length < count * 4; step += 1) { const way = random() * Math.PI * 2, far = 12.4 + 12 * random() ** 2, x = Math.sin(way) * far, z = Math.cos(way) * far, y = heightAt(x, z), clump = noise(x * 0.33 + 3, z * 0.33); if (y < 0.05 || y > 2.6 || clump < 0.52 || keepOut(x, z)) continue; const tall = z < -4 ? soft(1.5, 0.3, y) : 0.25; placeList.push(x, y - 0.05, z, (0.45 + 2.3 * tall * random()) * soft(0.50, 0.68, clump) + 0.2); }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(placeList), 4));
  geometry.setIndex(list);
  geometry.instanceCount = placeList.length / 4;

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} uniform float flip, wind, time; attribute vec4 aPlace; varying vec3 vWorld, vNormal_; varying vec2 vUp; varying float vClear;
        void main() { float seed = hash2(aPlace.xz), blade = position.z, turn = blade * 2.4 + seed * 40.0, own = fract(seed * 17.0 + blade * 0.618), high = aPlace.w * (0.6 + 0.6 * own), u = position.x; high *= smoothstep(1.2, 3.4, length(aPlace.xz - cameraPosition.xz)); vec3 out_ = vec3(cos(turn), 0.0, sin(turn)); float gust = wind * (0.3 + 0.7 * noise2(aPlace.xz * 0.12 + vec2(-time * 0.6, 0.0)));
          vec3 p = aPlace.xyz + out_ * (0.14 * own + 0.28 * high * u * u * (0.3 + own)) + vec3(0.0, high * u * (1.0 - 0.10 * u) - (0.10 + 0.14 * own) * step(u, 0.01), 0.0) + vec3(0.30, 0.0, 0.10) * gust * high * u * u; vec3 to = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p)); p += to * position.y * 0.026 * mix(0.40, 1.0, smoothstep(0.4, 1.4, high)) * (1.0 + 0.020 * length(cameraPosition - p)) * (1.0 - u * 0.85); vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = normalize(cameraPosition - p + out_ * 2.0 + vec3(0.0, 2.0, 0.0)); vUp = vec2(u, own); vClear = p.y - aPlace.y - 0.05; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vUp; varying float vClear;
        void main() { if (flip < 0.0 && !isInLake(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), own = mix(vec3(0.12, 0.18, 0.07), mix(vec3(0.36, 0.46, 0.18), vec3(0.72, 0.58, 0.32), step(0.6, vUp.y)), vUp.x) * (0.7 + 0.5 * vUp.y);
          // a dry sheath in the colour of the sand at the foot: a dark blade that the sand covers ends in a hard step
          // At the water the sand is wet and dark, and so is the foot; in the mirror it stays dark too
          float bare = smoothstep(0.16 + 0.10 * vUp.y, 0.0, vClear), dry = flip > 0.0 ? smoothstep(0.15, 0.95, at.y) : 0.0; own = mix(own, vec3(0.62, 0.49, 0.36) * mix(0.30, 1.0, dry), bare); n = normalize(mix(n, vec3(0.0, 1.0, 0.0), bare * dry)); gl_FragColor = vec4(intoAir(lightIt(own, n, at) + throughIt(own, normalize(cameraPosition - at), at) * vUp.x, at), 1.0); }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
}
