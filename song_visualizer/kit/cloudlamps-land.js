// The land of Two Lighthouses: a flat round rock on which rainwater lies, two cliffs that stand out of the clouds, and on each a lighthouse with 64 panes round its lamp. Hers is
// round, white and gold, his is of dark cut stone with eight sides and shines silver. The cliffs can stand behind the rock, far away, or both side by side.
import * as THREE from "three";
import {AIR, CLOUDS, NOISE} from "./cloudlamps-air.js";
import {buildRandom} from "./song.js";

const soft = (low, high, value) => { const share = Math.min(1, Math.max(0, (value - low) / (high - low))); return share * share * (3 - 2 * share); };
const hash2 = (x, y) => { const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return value - Math.floor(value); };
const noise2 = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), lay = (one, two, share) => one + (two - one) * share; return lay(lay(hash2(ix, iy), hash2(ix + 1, iy), u), lay(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), u), v); };

// ---------- the rock and the cliffs ----------
export const ROCK = 17, TOWER = {x: -25, z: -56, high: 25};      // the rock's half width; where a lighthouse stands on her cliff, and how high its lamp is over its foot
export const poolAt = (x, z) => { const round = Math.atan2(z, x); return Math.hypot(x, z) - 14.2 - 0.55 * Math.sin(round * 3 + 1) - 0.35 * Math.sin(round * 7) - 0.18 * Math.sin(round * 13 + 2); };
const rimAt = (round) => ROCK + 0.7 * Math.sin(round * 5 + 2) + 0.5 * Math.sin(round * 11);

// The height of her cliff at a place, seen from the middle of the rock; his is the same turned round (-x), with rougher steps. Below -20 it is lost in the clouds
export function cliffAt(x, z) {
  const round = Math.atan2(z + 46, x + 22), edge = Math.hypot((x + 22) / 37, (z + 46) / 42) + 0.05 * Math.sin(round * 4 + 1) + 0.035 * Math.sin(round * 9) + 0.05 * (noise2(x * 0.18, z * 0.18) - 0.5) + 0.22 * (noise2(x * 0.085 + 40, z * 0.085) - 0.5) + 0.10 * (Math.abs(noise2(x * 0.16 + 70, z * 0.16) - 0.5) * 2 - 0.4) + 0.05 * (Math.abs(noise2(x * 0.42 + 90, z * 0.42) - 0.5) * 2 - 0.4), inside = 1 - soft(0.94, 1.10, edge);
  const top = 1.0 + 6.5 * soft(-14, -50, z) + 7.0 * (noise2(x * 0.05 + 7, z * 0.05 + 2) - 0.5) * soft(-24, -44, z) - 5.0 * soft(0.62, 1.02, edge) * noise2(x * 0.08, z * 0.08 + 60) * soft(-22, -40, z) + 2.4 * (noise2(x * 0.055 + 3, z * 0.055) - 0.5) + 0.5 * (noise2(x * 0.35, z * 0.35) - 0.5), wall = 3.0 * noise2(x * 0.22 + 9, z * 0.22) + 1.2 * noise2(x * 0.7, z * 0.7);
  // the wall falls straight, with ledges on which stones have broken off: one soft curve down looks like a cloth laid over a table
  const LEDGES = 5, fall = Math.min(1, Math.max(0, (edge - 0.98 + 0.03 * (noise2(x * 0.12, z * 0.12 + 30) - 0.5)) / 0.26)) * LEDGES, ledge = Math.floor(fall), high = top * inside + (1 - inside) * (-34 * (0.40 * fall + 0.60 * (ledge + soft(0.45, 0.95, fall - ledge))) / LEDGES - wall);

  // the rock lies free: close to it the land stays under its rim
  return Math.min(high, -2.5 + (high + 2.5) * soft(ROCK - 3.5, ROCK + 2.5, Math.hypot(x, z)));
}

export const THROUGH_FLOOR = `
  float poolAt(vec2 p) { float round_ = atan(p.y, p.x); return length(p) - 14.2 - 0.55 * sin(round_ * 3.0 + 1.0) - 0.35 * sin(round_ * 7.0) - 0.18 * sin(round_ * 13.0 + 2.0); }
  bool isInFloor(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return poolAt(on) < 0.05; }`;

const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }";

// The rock with its rainwater: the mirrored sky, then the mirror images over it, then a skin of water over the stone, and the dry rim with its wall
export function buildRock(air) {
  const disc = new THREE.CircleGeometry(15.6, 128).rotateX(-Math.PI / 2);
  const SLOPE = "vec2 slopeAt(vec2 p) { float at = 0.12; vec2 run = vec2(-time * 0.10, time * 0.16); float here = fbm2(p * 1.1 + run); return vec2(fbm2((p + vec2(at, 0.0)) * 1.1 + run) - here, fbm2((p + vec2(0.0, at)) * 1.1 + run) - here) / at * 0.030; }";
  const STONE = "vec3 stoneAt(vec2 p) { float grain = fbm2(p * 1.7), fleck = noise2(p * 14.0), vein = smoothstep(0.045, 0.012, abs(noise2(p * vec2(0.30, 0.42) + 0.3 * noise2(p * 1.4)) - 0.5)); vec3 own = mix(vec3(0.20, 0.19, 0.22), vec3(0.42, 0.39, 0.40), grain) * (0.86 + 0.28 * fleck); return mix(own, vec3(0.70, 0.66, 0.62), vein * 0.55); }";
  const under = new THREE.Mesh(disc, new THREE.ShaderMaterial({uniforms: air, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} ${SLOPE} varying vec3 vWorld;
    void main() { if (poolAt(vWorld.xz) > 0.05) discard; vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(vec3(back.x, abs(back.y), back.z), 0.75), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(disc, new THREE.ShaderMaterial({uniforms: air, depthWrite: true, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} ${SLOPE} ${STONE} varying vec3 vWorld;
    void main() {
      vec2 p = vWorld.xz; float shore = poolAt(p); if (shore > 0.0) discard; vec3 look = normalize(vWorld - cameraPosition); vec2 slope = slopeAt(p); vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)); float glance = 0.10 + 0.90 * pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 2.0);
      float web = pow(1.0 - abs(noise2(p * 0.9 + 0.7 * vec2(noise2(p * 0.7 + time * 0.1), noise2(p * 0.7 + 8.0 - time * 0.1))) * 2.0 - 1.0), 4.0); vec3 bed = stoneAt(p + slope * 1.5) * mix(vec3(0.62, 0.70, 0.76), vec3(1.0), smoothstep(-3.0, 0.0, shore)); vec3 colour = lightIt(bed, vec3(0.0, 1.0, 0.0), vWorld) * (0.74 + 0.7 * web);
      // light that the beams and the bridge leave in the water
      colour += (beamsAt(vWorld) * 0.30 + sideTint(p.x) * (bridge * 0.10 + bloomed * 0.08)) * (0.4 + 1.2 * web); vec3 back = reflect(look, n); colour += sunColour * pow(max(dot(back, sunWay), 0.0), 240.0) * 1.2;
      gl_FragColor = vec4(intoAir(colour, vWorld), clamp(1.0 - glance * 0.95, 0.05, 1.0));
    }`}));
  skin.renderOrder = -3.5;
  // the rim: from the water's edge over a worn lip down the wall
  const ROWS = 34, COLS = 240, spot = [], list = [];
  for (let row = 0; row <= ROWS; row += 1) for (let col = 0; col <= COLS; col += 1) {
    const round = col / COLS * Math.PI * 2, share = row / ROWS, c = Math.cos(round), s = Math.sin(round), inner = 13.0, outer = rimAt(round), down = Math.max(0, share - 0.45) / 0.55, flat = Math.min(1, share / 0.45), far = inner + (outer - inner) * flat + 1.6 * down ** 1.4 + 2.2 * (noise2(c * 5 + s * 3 + 20, down * 9) - 0.35) * soft(0, 0.3, down);
    const wet = poolAt(c * far, s * far), y = down > 0 ? 0.30 * (1 - down) - 24 * down ** 1.5 : -0.10 + 0.42 * soft(-0.2, 1.6, wet) + 0.16 * (noise2(c * far * 0.9, s * far * 0.9) - 0.5) * soft(0.1, 1, wet);
    spot.push(c * far, y, s * far);
  }
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) { const at = row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  shape.setIndex(list);
  shape.computeVertexNormals();
  const rim = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vWorld, vNormal_; void main() { vWorld = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} ${CLOUDS} ${THROUGH_FLOOR} ${STONE} varying vec3 vWorld, vNormal_;
      void main() {
        float wet = poolAt(vWorld.xz); if (wet < -0.02 && vWorld.y > -0.5) discard; vec3 n = normalize(vNormal_); if (n.y < -0.2) n = -n; float wall = smoothstep(0.75, 0.35, n.y); vec2 side = vec2(atan(vWorld.z, vWorld.x) * 17.0, vWorld.y);
        vec3 own = mix(stoneAt(vWorld.xz), stoneAt(side * vec2(0.8, 0.5)) * (0.80 + 0.35 * smoothstep(0.3, 0.7, noise2(side * vec2(1.6, 0.25)))), wall); own = mix(own, mix(vec3(0.20, 0.27, 0.12), vec3(0.46, 0.44, 0.20), noise2(vWorld.xz * 2.0)), 0.75 * smoothstep(0.52, 0.66, fbm2(vWorld.xz * 0.8 + 4.0)) * (1.0 - wall)); own *= mix(0.55, 1.0, smoothstep(0.0, 0.9, wet));
        n = normalize(n + 0.45 * vec3(noise2(side * 1.7 + vWorld.xz) - 0.5, 0.0, noise2(side * 1.7 + vWorld.zx + 9.0) - 0.5)); gl_FragColor = vec4(veiled(lightIt(own, n, vWorld), vWorld), 1.0);
      }`}));
  for (const mesh of [under, wipe, skin, rim]) mesh.frustumCulled = false;

  return [under, wipe, skin, rim];
}

// One cliff. `isHis`: turned round and dark. `place` {x, z}: how far it is moved away from behind the rock; it may change
export function buildCliff(air, isHis, place) {
  const spot = [], list = [], SIDE = 210, uniforms = {...air, shift: {value: place}, turned: {value: isHis ? -1 : 1}};
  for (let row = 0; row <= SIDE; row += 1) for (let col = 0; col <= SIDE; col += 1) { const x = -22 + (col / SIDE - 0.5) * 112, z = -46 + (row / SIDE - 0.5) * 124; spot.push(x, cliffAt(x, z), z); }
  for (let row = 0; row < SIDE; row += 1) for (let col = 0; col < SIDE; col += 1) { const at = row * (SIDE + 1) + col; if (Math.max(...[at, at + 1, at + SIDE + 1, at + SIDE + 2].map((one) => spot[one * 3 + 1])) > -30) list.push(at, at + SIDE + 1, at + 1, at + 1, at + SIDE + 1, at + SIDE + 2); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.computeVertexNormals();

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...uniforms, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: "uniform vec2 shift; uniform float turned, flip; varying vec3 vWorld, vNormal_, vOwn; void main() { vOwn = position; vWorld = vec3(position.x * turned + shift.x, position.y * flip, position.z + shift.y); vNormal_ = normal * vec3(turned, 1.0, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${CLOUDS} ${THROUGH_FLOOR} uniform float turned, flip; varying vec3 vWorld, vNormal_, vOwn;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_);
          if (n.y < 0.0) n = -n; vec2 p = vOwn.xz; float wall = smoothstep(0.80, 0.52, n.y), away = length(vWorld - cameraPosition), fine = mix(noise2(p * 2.4), 0.5, smoothstep(40.0, 130.0, away));
          // layers of stone in the wall, a turf of heather and grass on top
          vec3 s = vOwn; float block = texture(heaps, s * vec3(1.0, 0.30, 1.0) / 13.0).y - 0.48, rough = texture(heaps, s * vec3(1.0, 0.55, 1.0) / 4.4 + 0.3).y - 0.48, grit = (texture(heaps, s / 1.5 + 0.6).y - 0.48) * smoothstep(150.0, 40.0, away), bed = s.y * 0.55 + 1.5 * block + 0.5 * noise2(p * 0.10), seam = smoothstep(0.10, 0.0, abs(fract(bed) - 0.5) - 0.03 * step(0.4, hash2(vec2(floor(bed), 3.0)))) * smoothstep(-0.12, 0.10, rough);
          float cleft = smoothstep(-0.02, -0.16, block + 0.35 * rough), band = noise2(vec2(floor(bed) * 7.3, 0.4 * s.y)); vec3 pale = mix(vec3(0.40, 0.36, 0.34), vec3(0.72, 0.67, 0.60), clamp(0.35 + 0.35 * band + 1.3 * rough + 1.2 * grit, 0.0, 1.0)), dark = mix(vec3(0.15, 0.16, 0.20), vec3(0.38, 0.39, 0.45), clamp(0.30 + 0.35 * band + 1.3 * rough + 1.2 * grit, 0.0, 1.0)), stone = mix(dark, pale, step(0.0, turned)) * (1.0 - 0.55 * cleft) * (1.0 - 0.45 * seam);
          // moss on every ledge that looks up
          stone = mix(stone, vec3(0.24, 0.30, 0.14), 0.7 * smoothstep(0.55, 0.80, n.y + 0.8 * rough));
          vec3 turf = mix(mix(vec3(0.20, 0.28, 0.13), vec3(0.46, 0.46, 0.20), fine), mix(vec3(0.22, 0.23, 0.15), vec3(0.42, 0.37, 0.27), fine), smoothstep(0.42, 0.62, fbm2(p * 0.10 + 5.0 * turned))); turf = mix(turf, stone, smoothstep(0.62, 0.70, fbm2(p * 0.16 + 20.0)) * 0.8);
          vec3 own = mix(turf, stone, wall); n = normalize(n + 0.40 * vec3(fine - 0.5, 0.0, noise2(p * 2.4 + 7.0) - 0.5) * (1.0 - wall));
          float high = wall * (1.9 * block + 0.75 * rough + 0.22 * grit - 0.16 * seam); vec3 stepX = dFdx(vWorld), stepY = dFdy(vWorld), sideX = cross(stepY, n), sideY = cross(n, stepX); float area = dot(stepX, sideX); n = normalize(abs(area) * n - sign(area) * (dFdx(high) * sideX + dFdy(high) * sideY));
          vec3 lit_ = lightIt(own, n, at); gl_FragColor = vec4(flip < 0.0 ? intoAir(lit_, vWorld) : veiled(lit_, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -6 : 0;

    return mesh;
  });
}

// Tufts of long wind-combed grass over a cliff and round the rock's back
export function buildGrass(air, isHis, place, seed, count = 15000) {
  const random = buildRandom(seed), BLADES = 7, spot = [], list = [], placeList = [], side = isHis ? -1 : 1;
  for (let blade = 0; blade < BLADES; blade += 1) { const start = spot.length / 3; for (let row = 0; row <= 5; row += 1) for (const v of [-1, 1]) spot.push(row / 5, v, blade); for (let row = 0; row < 5; row += 1) { const at = start + row * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); } }
  for (let number = 0; number < count * 3 && placeList.length < count * 4; number += 1) {
    const x = -22 + (random() - 0.5) * 80, z = 2 - 92 * random() ** 1.4, y = cliffAt(x, z);
    if (y < 0.25 || Math.hypot(x, z) < ROCK + 0.6 || Math.hypot(x - TOWER.x, z - TOWER.z) < 4.6 || noise2(x * 0.16 + 20, z * 0.16) > 0.72) continue;
    placeList.push(x * side, y - 0.05, z, 0.7 + 1.3 * random() * (0.4 + 0.6 * noise2(x * 0.1, z * 0.1 + 30)));
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(placeList), 4));
  geometry.setIndex(list);
  geometry.instanceCount = placeList.length / 4;

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, shift: {value: place}, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} uniform vec2 shift; uniform float flip, wind, time; attribute vec4 aPlace; varying vec3 vWorld, vNormal_; varying float vUp, vSeed;
        void main() {
          float seed = hash2(aPlace.xz), blade = position.z, turn = blade * 2.4 + seed * 40.0, own = fract(seed * 17.0 + blade * 0.618), high = aPlace.w * (0.6 + 0.6 * own), u = position.x; vec3 foot = aPlace.xyz + vec3(shift.x, 0.0, shift.y), out_ = vec3(cos(turn), 0.0, sin(turn)); float gust = wind * (0.35 + 0.65 * noise2(foot.xz * 0.08 + vec2(-time * 0.8, 0.0))); high *= mix(smoothstep(2.0, 5.0, length(foot.xz - cameraPosition.xz)), 1.0, smoothstep(8.0, 12.0, cameraPosition.y - foot.y));
          vec3 p = foot + out_ * (0.10 * own + 0.45 * high * u * u * (0.4 + own)) + vec3(0.0, high * u * (1.0 - 0.20 * u), 0.0) + vec3(0.42, 0.0, 0.14) * gust * high * u * u * (1.0 + 0.3 * sin(time * 2.4 + seed * 30.0)); vec3 to = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p)); p += to * position.y * 0.028 * (1.0 + 0.02 * length(cameraPosition - p)) * (1.0 - u * 0.9);
          vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = normalize(cameraPosition - p + out_ * 2.0 + vec3(0.0, 3.0, 0.0)); vUp = u; vSeed = own; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_; varying float vUp, vSeed;
        void main() { if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), own = mix(vec3(0.15, 0.22, 0.10), ${isHis ? "vec3(0.56, 0.58, 0.40)" : "vec3(0.70, 0.64, 0.36)"}, vUp) * (0.75 + 0.5 * vSeed) * mix(0.45, 1.0, vUp); gl_FragColor = vec4(intoAir(lightIt(own, n, at) + throughIt(own, normalize(cameraPosition - at), at) * 0.8 * vUp, vWorld), 1.0); }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
}

// ---------- the lighthouses ----------
// A tower, a gallery with a rail, and a lamp room of 64 panes (16 round, 4 high) under a small roof. `setLevels(list)`: how loud each pitch is; `place` may change
export function buildLighthouse(air, isHis, place) {
  const {high} = TOWER, SIDES = isHis ? 8 : 64, x0 = isHis ? -TOWER.x : TOWER.x, levels = {value: new Float32Array(64)}, room = {foot: high - 2.3, top: high + 2.5, half: 1.85};
  // parts: 0 the tower, 1 iron of the gallery and the roof, 2 the panes, 3 the lens
  const spot = [], part = [], list = [];
  const addTurned = (kind, profile, sides, isFlat = false) => {
    const start = spot.length / 3, wide = sides + 1;
    profile.forEach(([radius, y], row) => { for (let side = 0; side <= sides; side += 1) { const round = side / sides * Math.PI * 2 + (isFlat ? Math.PI / sides : 0); spot.push(Math.cos(round) * radius, y, Math.sin(round) * radius); part.push(kind, side / sides, row / (profile.length - 1)); } });
    for (let row = 0; row < profile.length - 1; row += 1) for (let side = 0; side < sides; side += 1) { const at = start + row * wide + side; list.push(at, at + wide, at + 1, at + 1, at + wide, at + wide + 1); }
  };
  const tower = Array.from({length: 41}, (_, row) => { const share = row / 40, y = share * (high - 3.6); return [3.9 - 1.75 * share ** 0.72 + 1.1 * (1 - share) ** 9, y]; });
  addTurned(0, [...tower, [2.35, high - 3.45], [2.95, high - 3.0], [3.15, high - 2.55], [3.15, high - 2.3], [0.1, high - 2.3]], SIDES, isHis);
  for (const y of [high - 1.75, high - 1.25]) addTurned(1, [[3.02, y - 0.045], [3.10, y], [3.02, y + 0.045], [2.94, y], [3.02, y - 0.045]], 48);
  for (let number = 0; number < 24; number += 1) { const round = number / 24 * Math.PI * 2, start = spot.length / 3; for (let row = 0; row < 2; row += 1) for (let side = 0; side <= 5; side += 1) { const turn = side / 5 * Math.PI * 2; spot.push(Math.cos(round) * 3.02 + Math.cos(turn) * 0.035, high - 2.3 + row * 1.05, Math.sin(round) * 3.02 + Math.sin(turn) * 0.035); part.push(1, side / 5, row); } for (let side = 0; side < 5; side += 1) { const at = start + side; list.push(at, at + 6, at + 1, at + 1, at + 6, at + 7); } }
  addTurned(2, [[room.half, room.foot], [room.half, room.foot + (room.top - room.foot) / 3], [room.half, room.foot + (room.top - room.foot) * 2 / 3], [room.half, room.top]], 64);
  addTurned(1, [[2.25, room.top - 0.10], [2.32, room.top + 0.08], [1.95, room.top + 0.62], [1.30, room.top + 1.25], [0.55, room.top + 1.65], [0.22, room.top + 1.78], [0.30, room.top + 1.98], [0.28, room.top + 2.2], [0.06, room.top + 2.35], [0.04, room.top + 3.6], [0.0, room.top + 3.62]], 48);
  addTurned(3, Array.from({length: 27}, (_, row) => { const share = row / 26, up = share * 2 - 1; return [0.98 * Math.sqrt(Math.max(0, 1 - up * up * 0.86)) * (1 + 0.055 * (row % 2 ? 1 : -1)) + 0.02, room.foot + 0.55 + share * (room.top - room.foot - 1.0)]; }), 40);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 3));
  geometry.setIndex(list);
  geometry.computeVertexNormals();
  const flat = isHis ? "n = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (dot(n, cameraPosition - vWorld) < 0.0) n = -n; n.y *= flip;" : "";
  const parts = [1, -1].flatMap((flip) => [false, true].map((isGlass) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, shift: {value: place}, foot: {value: new THREE.Vector3(x0, cliffAt(TOWER.x, TOWER.z) - 0.4, TOWER.z)}, flip: {value: flip}, levels}, side: THREE.DoubleSide, transparent: isGlass, depthWrite: !isGlass, blending: isGlass ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "uniform vec2 shift; uniform vec3 foot; uniform float flip; attribute vec3 aPart; varying vec3 vWorld, vNormal_, vPart, vOwn; void main() { vOwn = position; vPart = aPart; vWorld = position + foot + vec3(shift.x, 0.0, shift.y); vWorld.y *= flip; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip, levels[64]; varying vec3 vWorld, vNormal_, vPart, vOwn;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; bool isGlass = vPart.x > 1.5 && vPart.x < 2.5; if (isGlass != ${isGlass}) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), view = normalize(cameraPosition - at * vec3(1.0, 1.0, 1.0)); if (dot(n, view) < 0.0) n = -n; float power = ${isHis ? "powerB" : "powerA"}; vec3 light = ${isHis ? "SILVER" : "GOLD"};
          if (isGlass) {
            // 64 panes in thin iron; each shines with its own pitch, and all hold the light of the lamp
            vec2 cell = vec2(vPart.y * 16.0, vPart.z * 4.0), in_ = fract(cell); int number = int(mod(floor(cell.x), 16.0) + 16.0 * min(floor(cell.y), 3.0)); float level = levels[number], edge = pow(1.0 - abs(dot(n, view)), 3.0), bent = noise2(cell * 3.0); gl_FragColor = vec4(light * (power * (0.16 + 0.05 * bent) + level * (0.45 + 0.35 * smoothstep(0.7, 0.0, length(in_ - 0.5)))) + airAt(reflect(-view, n) * vec3(1.0, 1.0, 1.0), 0.5) * (0.06 + 0.5 * edge), 1.0) * exp(-length(vWorld - cameraPosition) * murk); return;
          }
          vec3 own, shine = vec3(0.0); float gloss = 0.0;
          if (vPart.x < 0.5) {
            ${flat} float round_ = vPart.y, y = vOwn.y, weather = fbm2(vec2(round_ * 24.0, y * 0.35)), run = smoothstep(0.45, 0.75, noise2(vec2(round_ * 60.0, y * 0.10)));
            ${isHis
    ? "vec2 brick = vec2(round_ * 40.0 + 0.5 * mod(floor(y * 1.25), 2.0), y * 1.25), in_ = fract(brick); float gap = min(min(in_.x, 1.0 - in_.x) * 0.55, min(in_.y, 1.0 - in_.y)), own_ = hash2(floor(brick)); own = mix(vec3(0.13, 0.14, 0.18), vec3(0.30, 0.31, 0.37), 0.6 * own_ + 0.4 * weather) * smoothstep(0.0, 0.07, gap + 0.02); own = mix(own, vec3(0.66, 0.68, 0.72) * (0.8 + 0.3 * weather), smoothstep(0.02, 0.0, abs(y - 13.0) - 1.6)); gloss = 0.15;"
    : "own = mix(vec3(0.74, 0.72, 0.68), vec3(0.95, 0.94, 0.90), weather) * (0.90 + 0.10 * smoothstep(0.02, 0.08, abs(fract(y * 0.8) - 0.5))); own = mix(own, vec3(0.62, 0.50, 0.36), 0.35 * run * smoothstep(21.0, 6.0, y)); own = mix(own, vec3(0.80, 0.34, 0.22) * (0.8 + 0.35 * weather), smoothstep(0.02, 0.0, abs(y - 13.0) - 1.6) * smoothstep(0.30, 0.38, weather + 0.12));"}
            // small windows that go up round the tower
            float seat = floor(y / 5.0), turn = abs(fract(round_ - seat * 0.23 + 0.5 - ${isHis ? "0.24" : "0.18"}) - 0.5) * 17.0, up_ = mod(y, 5.0) - 2.4, frame = max(turn / 0.55, abs(up_) / 0.85), arch = length(vec2(turn / 0.55, max(up_ - 0.3, 0.0) / 0.55)); float open_ = smoothstep(1.02, 0.98, max(frame, arch)) * step(5.0, y) * step(y, 20.0); own = mix(own, own * 0.55, smoothstep(1.45, 1.40, max(frame, arch * 0.92)) * step(5.0, y) * step(y, 20.0)); own = mix(own, vec3(0.03), open_); shine = light * open_ * (0.10 + 0.75 * power);
            own *= 0.72 + 0.28 * smoothstep(0.0, 4.0, y); shine += light * power * 0.35 * smoothstep(17.0, 23.0, y) * max(n.y, 0.0);
          }
          else if (vPart.x < 1.5) { own = ${isHis ? "vec3(0.16, 0.20, 0.24)" : "vec3(0.24, 0.17, 0.13)"} * (0.8 + 0.4 * noise2(vec2(vPart.y * 30.0, vOwn.y * 3.0))); gloss = 0.6; shine = light * power * 0.22 * smoothstep(${(high + 5).toFixed(1)}, ${(high + 1).toFixed(1)}, vOwn.y); }
          else {
            // the lens: rings of cut glass that carry the light even in the day
            float ring = abs(fract(vPart.z * 13.0) - 0.5) * 2.0; own = vec3(0.60, 0.68, 0.70) * (0.5 + 0.5 * ring); gloss = 1.0; shine = light * power * (1.1 + 0.9 * ring) + vec3(1.0, 0.96, 0.88) * power * 0.7 * exp(-pow((vPart.z - 0.5) * 4.0, 2.0)) + airAt(reflect(-view, n), 0.5) * 0.25;
          }
          vec3 colour = lightIt(own, n, at) + shine + gloss * sunColour * pow(max(dot(n, normalize(view + sunWay)), 0.0), 40.0) * 0.5; gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? (isGlass ? -4.6 : -5) : (isGlass ? 2.5 : 0);

    return mesh;
  }));

  return {meshList: parts, lampOf: () => new THREE.Vector3(x0 + place.x, cliffAt(TOWER.x, TOWER.z) - 0.4 + high + 0.1, TOWER.z + place.y), setLevels(list) { levels.value.set(list); }};
}

// Two braided strands of light, a gold and a silver one, that lie as a ring round the rock. `set({risen, turn, y, wide})`: how much of the ring is woven (0 to 1), its turn, height, half width
export function buildRing(air) {
  const ROWS = 420, COLS = 10, spot = [], list = [];
  for (const number of [0, 1, 2, 3]) { const start = spot.length / 3; for (let row = 0; row <= ROWS; row += 1) for (let col = 0; col <= COLS; col += 1) spot.push(row / ROWS, col / COLS * Math.PI * 2, number); for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) { const at = start + row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); } }
  const geometry = new THREE.BufferGeometry(), own = {risen: {value: 0}, turn: {value: 0}, lift: {value: 4}, wide: {value: 11}};
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...own, flip: {value: flip}}, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float flip, risen, turn, lift, wide, time; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vNumber;
        vec3 lineAt(float u, float number) { float way = u * 6.28318 + turn + (mod(number, 2.0) < 0.5 ? 0.0 : 3.14159), braid = u * 6.28318 * 9.0 + number * 1.5708 + time * 0.7, far = wide + 0.85 * cos(braid); return vec3(cos(way) * far, lift + 0.85 * sin(braid) + 0.5 * sin(way * 3.0 + time * 0.8), sin(way) * far); }
        void main() { float u = position.x, a = position.y, number = position.z; vec3 one = lineAt(u, number), ahead = normalize(lineAt(u + 0.002, number) - one), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up_ = cross(side, ahead), out_ = side * cos(a) + up_ * sin(a); float thick = 0.13 * smoothstep(risen, risen - 0.06, u) * smoothstep(-0.01, 0.02, u); vWorld = (one + out_ * thick * 3.2) * vec3(1.0, flip, 1.0); if (u > risen) vWorld = vec3(0.0, -900.0, 0.0); vNormal_ = out_ * vec3(1.0, flip, 1.0); vAt = vec2(u, a); vNumber = number; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vNumber;
        void main() { if (vWorld.y * flip < 0.0 || (flip < 0.0 && !isInFloor(vWorld))) discard; float face = abs(dot(normalize(vNormal_), normalize(cameraPosition - vWorld))), core = pow(face, 14.0), halo = pow(face, 3.0), run = 0.65 + 0.35 * sin(vAt.x * 130.0 - time * 5.0 + vNumber * 1.6); gl_FragColor = vec4((mod(vNumber, 2.0) < 0.5 ? GOLD : SILVER) * (core * 0.95 + halo * 0.20) * run * (flip < 0.0 ? 0.55 : 0.8) * (0.25 + 0.75 * smoothstep(6.0, 22.0, length(cameraPosition - vWorld))), 1.0); }`}));      // the near side of the ring stays thin before the dancers
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -4.5 : 4;

    return mesh;
  });

  return {meshList, set({risen, turn = 0, y = 4, wide = 11}) { own.risen.value = risen; own.turn.value = turn % (Math.PI * 2); own.lift.value = y; own.wide.value = wide; for (const mesh of meshList) mesh.visible = risen > 0.001; }};
}
