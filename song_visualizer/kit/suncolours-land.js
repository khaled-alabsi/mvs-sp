// The land of Two Suns, One River: a wide shallow river over flat stone between a bank of red clay and a bank of golden grass. A red sun stands over the left one and a golden sun
// over the right one, and each lights the world from its own side. Their colours run into the water, meet in its middle, and at night the water shines by itself.
import * as THREE from "three";
import {buildRandom} from "./song.js";
import {NOISE} from "./windowmeadow-land.js";

export {NOISE};
const NAME = {x: 0, z: -14, wide: 25, deep: 26};        // where the artist's name lies in the water, drawn by the golden colour
const soft = (low, high, value) => { const share = Math.min(1, Math.max(0, (value - low) / (high - low))); return share * share * (3 - 2 * share); };

// ---------- the river ----------
// Its middle and its half width at a place along it. The water lies at the height 0
export const riverMid = (z) => 9 * Math.sin(z * 0.016) * soft(0, -60, z);
export const riverHalf = (z) => 19 + 5 * Math.exp(-((z / 34) ** 2)) + 0.9 * Math.sin(z * 0.21) + 0.45 * Math.sin(z * 0.57 + 1);
export const shoreAt = (x, z) => Math.abs(x - riverMid(z)) - riverHalf(z);
export function bankAt(x, z) {
  const away = Math.max(0, shoreAt(x, z)), roll = 0.5 + 0.5 * Math.sin(x * 0.045 + 2) * Math.cos(z * 0.031);
  // steps of clay on the left, round hills on the right
  const high = 2.2 * soft(1.5, 14, away) + 9 * soft(12, 90, away) * (0.4 + roll) + 10 * soft(80, 420, away), step = 2.6, stair = (Math.floor(high / step) + soft(0.62, 1, (high / step) % 1)) * step;

  return -0.06 + 0.30 * soft(0, 1.4, away) + (x < riverMid(z) ? high * 0.35 + stair * 0.65 : high);
}

export const THROUGH_FLOOR = `
  float riverMid(float z) { float s = clamp(-z / 60.0, 0.0, 1.0); return 9.0 * sin(z * 0.016) * s * s * (3.0 - 2.0 * s); }
  float riverHalf(float z) { return 19.0 + 5.0 * exp(-pow(z / 34.0, 2.0)) + 0.9 * sin(z * 0.21) + 0.45 * sin(z * 0.57 + 1.0); }
  float shoreAt(vec2 p) { return abs(p.x - riverMid(p.y)) - riverHalf(p.y); }
  bool isInFloor(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return shoreAt(on) < 0.05; }`;

// ---------- the light ----------
// `airAt`: the sky in a direction; `dyeAt`: how much of the red (x) and of the golden colour (y) the water holds at a place; `dyeColour`: how that looks; `lightIt` lights a
// surface from both suns, from the sky and from the shining river below; `throughIt`: the light that comes through a thin leaf; `intoAir` lays the haze of the distance over it
export const AIR = `
  uniform vec3 skyTop, lowA, lowB, colA, colB, wayA, wayB, cloudColour, bodyA, bodyB; uniform float time, beat, murk, clouds, stars, glow, tide, bloomed, named, wind; uniform sampler2D letters;
  vec3 lowAt(vec3 w) { return mix(lowA, lowB, smoothstep(-0.55, 0.55, w.x / max(length(w.xz), 0.001))); }
  vec3 discAt(vec3 w, vec3 way, vec3 body, vec3 light, float size) {
    float off = length(w - way), up_ = (w.y - way.y) / size, disc = smoothstep(size + 0.0015, size - 0.0015, off);
    // the disc is darker below, where thin bands of haze lie before it
    float band = smoothstep(0.35, 0.75, noise2(vec2(w.x * 6.0 + time * 0.01, w.y * 90.0))) * smoothstep(0.3, -0.9, up_); return body * disc * (0.78 + 0.22 * up_) * (1.0 - 0.45 * band) + light * (1.0 - 0.95 * disc) * (0.34 * exp(-max(off - size, 0.0) * 13.0) + 0.15 * exp(-max(off - size, 0.0) * 4.0));
  }
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z); vec3 low = lowAt(w), colour = mix(low, skyTop, smoothstep(0.0, 0.72, pow(h, 0.74)));
    if (stars > 0.0) { vec2 at = vec2(round_ * 40.0, asin(clamp(w.y, 0.0, 1.0)) * 40.0), cell = floor(at); float own = hash2(cell); vec2 off = fract(at) - 0.5 - 0.6 * (vec2(fract(own * 31.0), fract(own * 57.0)) - 0.5); colour += vec3(1.0, 0.92, 0.86) * stars * smoothstep(0.03 + 0.09 * pow(fract(own * 73.0), 3.0), 0.0, length(off * vec2(cos(asin(clamp(w.y, 0.0, 1.0))), 1.0))) * step(0.74, own) * (0.35 + 0.65 * fract(own * 41.0)) * (0.7 + 0.3 * sin(time * 2.0 + own * 90.0)) * smoothstep(0.05, 0.3, h); }
    colour *= 1.0 - max(smoothstep(0.0835, 0.0805, length(w - wayA)) * step(0.01, bodyA.r), smoothstep(0.0675, 0.0645, length(w - wayB)) * step(0.01, bodyB.r)); colour += (discAt(w, wayA, bodyA, colA, 0.082) + discAt(w, wayB, bodyB * 1.7, colB, 0.066)) * fine;
    // long flat clouds, whose lower edges burn in the colour of the nearer sun
    vec2 q = vec2(round_ * 1.5 + time * 0.0025, h * 9.0); float heap = fbm2(q * vec2(1.6, 1.4) + 4.0) * 0.72 + fbm2(q * vec2(5.0, 4.0) + 9.0) * 0.28, cover = smoothstep(0.50, 0.66, heap + 0.12 * clouds) * smoothstep(0.03, 0.12, h) * smoothstep(0.80, 0.35, h), under = clamp(0.5 + 5.0 * (heap - (fbm2((q + vec2(0.0, 0.16)) * vec2(1.6, 1.4) + 4.0) * 0.72 + fbm2((q + vec2(0.0, 0.10)) * vec2(5.0, 4.0) + 9.0) * 0.28)), 0.0, 1.0);
    vec3 burn = colA * smoothstep(0.75, -0.55, w.x) + colB * smoothstep(-0.75, 0.55, w.x); colour = mix(colour, mix(cloudColour, cloudColour * 0.55 + burn * 0.55 + low * 0.25, under), cover * (0.35 + 0.55 * clouds));
    // far land: table mountains on the left, round hills on the right
    for (int row = 0; row < 3; row++) {
      float r = float(2 - row), bumpy = fbm2(vec2(round_ * (2.6 - r * 0.4) + r * 17.0, r * 5.0)), rise = noise2(vec2(round_ * 5.2 + r * 7.0, r * 3.0)) + 0.035 * (noise2(vec2(round_ * 60.0, r)) - 0.5), table_ = (0.45 * smoothstep(0.30, 0.50, rise) + 0.55 * smoothstep(0.455, 0.485, rise)) * (0.62 + 0.40 * noise2(vec2(round_ * 3.1 + 4.0, r))) + 0.05 * noise2(vec2(round_ * 42.0, r + 5.0)) * smoothstep(0.45, 0.5, rise), isLeft = smoothstep(0.10, -0.12, round_), ridge = 0.010 + 0.012 * r + mix((0.030 + 0.010 * r) * bumpy, (0.026 + 0.014 * r) * table_ + 0.006 * bumpy, isLeft);
      vec3 land = mix(vec3(0.36, 0.30, 0.12), vec3(0.40, 0.15, 0.09) * (0.8 + 0.4 * step(0.5, fract(w.y * 160.0))), isLeft) * (low * 0.45 + 0.25 * (colA + colB)); colour = mix(colour, mix(land, low, 0.30 + r * 0.22), smoothstep(ridge + 0.0014, ridge - 0.0014, w.y));
    }
    return colour;
  }
  // the colours in the water. Each comes from its own bank and runs out in folds and threads, as ink runs in water; \`tide\` 0: they keep to the banks, 1: they have met
  vec2 dyeAt(vec2 p, float mid, float half_) {
    vec2 run = p + vec2(0.0, -time * 0.85); vec2 fold = vec2(fbm2(run * 0.060 + 3.0), fbm2(run * 0.060 + 21.0)) - 0.5; vec2 q = run + fold * 17.0; float curl = fbm2(q * vec2(0.17, 0.10) + 7.0) - 0.5, thread = pow(1.0 - abs(2.0 * noise2(q * vec2(0.55, 0.16)) - 1.0), 3.0), s = (p.x - mid) / half_ + curl * 0.95 + (thread - 0.3) * 0.20, reach = mix(-0.75, 0.16, tide);
    vec2 own = vec2(smoothstep(0.16, -0.16, s - reach), smoothstep(-0.16, 0.16, s + reach)) * clamp(smoothstep(0.30, 0.58, fbm2(q * vec2(0.13, 0.07) + 40.0) + 0.10 * thread) * 1.05 + 0.12 * thread, 0.0, 1.15);
    if (bloomed > 0.0) {
      // seen from above they lie round the middle as the petals of one flower
      float r = length(p), turn = atan(p.x, -p.y) + 0.16 * sin(r * 0.22 - time * 0.35) + 0.010 * r + time * 0.045, petal = cos(turn * 6.0), edge = 21.0 + 3.5 * abs(cos(turn * 6.0)) + 2.0 * curl, vein = pow(1.0 - abs(2.0 * fract(turn * 6.0 / 3.14159 * 2.5 + 0.02 * r) - 1.0), 6.0), inner = smoothstep(2.0, 6.5, r), ring = smoothstep(0.10, 0.45, abs(petal)) * inner * smoothstep(edge + 1.2, edge - 1.2, r) * (0.62 + 0.30 * smoothstep(0.0, 20.0, r) + 0.26 * vein);
      own = mix(own, vec2(smoothstep(-0.05, 0.05, petal), smoothstep(0.05, -0.05, petal)) * ring, bloomed);
    }
    if (named > 0.0) { vec2 at = vec2((p.x - ${NAME.x.toFixed(1)}) / ${NAME.wide.toFixed(1)} + 0.5, 0.5 - (p.y - ${NAME.z.toFixed(1)}) / ${NAME.deep.toFixed(1)}) + 0.010 * vec2(sin(p.y * 0.8 + time * 0.8), cos(p.x * 0.7 + time * 0.6)); float in_ = at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 ? 0.0 : texture2D(letters, at).a, field = smoothstep(18.0, 13.0, length((p - vec2(${NAME.x.toFixed(1)}, ${NAME.z.toFixed(1)})) * vec2(1.0, 0.95))); own = mix(own, mix(vec2(0.70 + 0.25 * thread, 0.0), vec2(0.0, 1.15), in_), named * field); }
    return clamp(own, 0.0, 1.3);
  }
  vec3 dyeColour(vec2 dye) { float all_ = dye.x + dye.y; vec3 red = mix(vec3(0.62, 0.17, 0.07), vec3(1.0, 0.33, 0.12), smoothstep(0.4, 1.1, dye.x)), gold = mix(vec3(0.76, 0.36, 0.05), vec3(1.0, 0.50, 0.08), smoothstep(0.4, 1.1, dye.y)); return (red * dye.x + gold * dye.y + vec3(1.0, 0.44, 0.20) * dye.x * dye.y * 0.9) / max(all_, 0.001); }
  vec3 upLight(vec3 world) { float s = smoothstep(-6.0, 6.0, world.x + 5.0 * sin(world.z * 0.13 + time * 0.2)); return mix(vec3(1.0, 0.34, 0.14), vec3(1.0, 0.52, 0.16), s) * glow * exp(-max(world.y, 0.0) * 0.11) * smoothstep(26.0, 14.0, abs(world.x)); }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) { return own * (mix(lowAt(n + vec3(0.0, 0.0, 0.001)), skyTop, 0.5 + 0.3 * n.y) * (0.34 + 0.14 * n.y) + vec3(0.030, 0.024, 0.036) + colA * (0.10 + 1.45 * max(dot(n, wayA), 0.0)) + colB * (0.10 + 1.45 * max(dot(n, wayB), 0.0)) + upLight(world) * (0.62 - 0.42 * n.y)); }
  vec3 throughIt(vec3 own, vec3 n, vec3 world) { return own * (colA * (0.10 + 0.85 * max(-dot(n, wayA), 0.0)) + colB * (0.10 + 0.85 * max(-dot(n, wayB), 0.0)) + upLight(world) * 0.35 * max(n.y, 0.0)); }
  vec3 intoAir(vec3 colour, vec3 world) { vec3 to = world - cameraPosition; return clamp(mix(lowAt(to) * 0.92, colour, exp(-length(to) * murk)), 0.0, 4.0); }`;

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value}), pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024}).getContext("2d");
  pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "700 330px Arial, sans-serif"; pen.letterSpacing = "30px"; pen.scale(1, 1.42);
  pen.fillText("PJ", 527, 192, 990);
  pen.fillText("ABSI", 527, 545, 990);

  return {letters: {value: new THREE.CanvasTexture(pen.canvas)}, time: number(0), beat: number(0), murk: number(0.0020), clouds: number(0.4), stars: number(0), glow: number(0), tide: number(0), bloomed: number(0), named: number(0), wind: number(1),
    skyTop: colour(0x5a2a3a), lowA: colour(0xe86a3c), lowB: colour(0xf0a050), colA: colour(0xff5a28), colB: colour(0xffc050), bodyA: colour(0xff6a34), bodyB: colour(0xffe08a), cloudColour: colour(0x7a4050),
    wayA: {value: new THREE.Vector3(-0.4, 0.2, -0.9).normalize()}, wayB: {value: new THREE.Vector3(0.4, 0.2, -0.9).normalize()}};
}

const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }";

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    uniforms: air, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} varying vec3 way; void main() { gl_FragColor = vec4(airAt(normalize(way), 1.0), 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

// The water: the mirrored sky, then the mirror images over it, then a skin with the flat stones below it and the colours in it
export function buildRiver(air) {
  const spot = [], list = [], ROWS = 300, COLS = 12;
  for (let row = 0; row <= ROWS; row += 1) for (let col = 0; col <= COLS; col += 1) { const share = row / ROWS, z = 78 - 120 * share - 520 * share ** 3; spot.push(riverMid(z) + (col / COLS * 2 - 1) * (riverHalf(z) + 0.8), 0, z); }
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) { const at = row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  shape.setIndex(list);
  const SLOPE = "vec2 slopeAt(vec2 p) { float at = 0.12; vec2 run = vec2(time * 0.06, -time * 0.55); float here = fbm2(p * vec2(0.9, 0.55) + run); return vec2(fbm2((p + vec2(at, 0.0)) * vec2(0.9, 0.55) + run) - here, fbm2((p + vec2(0.0, at)) * vec2(0.9, 0.55) + run) - here) / at * 0.050; }";
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${SLOPE} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(vec3(back.x, abs(back.y), back.z), 0.75), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} ${SLOPE} varying vec3 vWorld;
    // flat plates of stone with sand between them: the distance to the nearest edge, and the plate's own number
    vec2 plateAt(vec2 p) { vec2 cell = floor(p), in_ = fract(p); float one = 9.0, two = 9.0, own = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 go = vec2(float(x), float(y)), at = go + 0.5 + 0.38 * (vec2(hash2(cell + go), hash2(cell + go + 19.0)) * 2.0 - 1.0) - in_; float d = dot(at, at); if (d < one) { two = one; one = d; own = hash2(cell + go + 5.0); } else if (d < two) two = d; } return vec2(sqrt(two) - sqrt(one), own); }
    void main() {
      vec2 p = vWorld.xz; float shore = shoreAt(p); if (shore > 0.0) discard;
      vec3 look = normalize(vWorld - cameraPosition); vec2 slope = slopeAt(p); vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)); float glance = 0.09 + 0.91 * pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 2.1), away = length(vWorld - cameraPosition);
      vec2 plate = plateAt(p * 0.34 + 0.25 * vec2(noise2(p * 0.7), noise2(p * 0.7 + 9.0)) + slope * 1.6); float gap = smoothstep(0.10, 0.02, plate.x) * smoothstep(90.0, 30.0, away); vec3 bed = mix(vec3(0.17, 0.12, 0.11), vec3(0.33, 0.25, 0.21), 0.55 * plate.y + 0.45 * fbm2(p * 1.4)); bed = mix(bed, vec3(0.42, 0.31, 0.20), gap * 0.7);
      float web = pow(1.0 - abs(noise2(p * 0.8 + 0.7 * vec2(noise2(p * 0.6 + time * 0.1), noise2(p * 0.6 + 8.0 - time * 0.1)) + vec2(0.0, -time * 0.4)) * 2.0 - 1.0), 4.0) * smoothstep(60.0, 15.0, away); vec3 colour = lightIt(bed, vec3(0.0, 1.0, 0.0), vWorld) * (0.70 + 1.1 * web);
      // clear water: the deeper it is, the more it is turquoise
      colour = mix(colour, vec3(0.10, 0.42, 0.42) * (0.22 * (lowA + lowB) + 0.30 * (colA.ggg + colB.ggg) + skyTop * 0.9) * (0.8 + 0.5 * web), 0.62 * smoothstep(0.0, -7.0, shore));
      vec2 dye = dyeAt(p, riverMid(p.y), riverHalf(p.y)); float much = clamp(dye.x + dye.y, 0.0, 1.0); vec3 ink = dyeColour(dye), day = ink * (lowAt(look) * 0.40 + skyTop * 0.22 + 0.44 * (colA + colB)) * (0.76 + 0.28 * web);
      colour = mix(colour, day, much * 0.88); colour += pow(ink, vec3(1.0 + 0.55 * glow)) * much * much * glow * (0.46 + 0.24 * web + 0.14 * beat);
      // the clear water shines turquoise at night: black between two glowing colours reads as lava
      colour += vec3(0.02, 0.26, 0.30) * glow * (1.0 - much) * (0.55 + 0.9 * web + 0.10 * beat);
      vec3 back = reflect(look, n); colour += (colA * pow(max(dot(back, wayA), 0.0), 260.0) + colB * pow(max(dot(back, wayB), 0.0), 260.0)) * 1.3;
      gl_FragColor = vec4(intoAir(colour, vWorld), clamp(1.0 - glance * mix(0.96 - 0.20 * glow, 0.62 - 0.06 * glow, much), 0.05, 1.0));
    }`}));
  skin.renderOrder = -3.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return [under, wipe, skin];
}

export function buildBanks(air) {
  const spot = [], more = [], list = [], ROWS = 260, COLS = 90;
  for (const side of [-1, 1]) {
    const start = spot.length / 3;
    for (let row = 0; row <= ROWS; row += 1) for (let col = 0; col <= COLS; col += 1) { const share = row / ROWS, z = 80 - 130 * share - 560 * share ** 3, away = -0.8 + (col / COLS) ** 2.6 * 520 + col / COLS * 7, x = riverMid(z) + side * (riverHalf(z) + away); spot.push(x, bankAt(x, z), z); more.push(side); }
    for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) { const at = start + row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aSide", new THREE.Float32BufferAttribute(more, 1));
  geometry.setIndex(list);
  geometry.computeVertexNormals();

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip; attribute float aSide; varying vec3 vWorld, vNormal_; varying float vSide; void main() { vWorld = position * vec3(1.0, flip, 1.0); vNormal_ = normal.y < 0.0 ? -normal : normal; vSide = aSide; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_; varying float vSide;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0); if (flip > 0.0 && shoreAt(at.xz) < -0.2) discard; vec2 p = at.xz; float away = length(vWorld - cameraPosition), wet = smoothstep(1.6, 0.0, shoreAt(p) + 0.6 * noise2(p * 0.8)), fine = mix(noise2(p * 2.6), 0.5, smoothstep(30.0, 110.0, away)), wide = fbm2(p * 0.09);
          // layers of clay on the left, and grass that grows in tufts on the right
          float layer = fract(at.y * 0.62 + 0.35 * noise2(p * 0.12)); vec3 clay = mix(vec3(0.48, 0.17, 0.08), vec3(0.72, 0.32, 0.16), smoothstep(0.2, 0.7, wide + 0.25 * (fine - 0.5))); clay = mix(clay, vec3(0.80, 0.50, 0.32), 0.45 * smoothstep(0.78, 0.86, layer) * (1.0 - vNormal_.y * 0.4));
          vec3 grass = mix(vec3(0.42, 0.32, 0.09), vec3(0.78, 0.58, 0.20), smoothstep(0.25, 0.75, 0.6 * wide + 0.4 * fine));
          // near the eye the ground between the tufts is dark: old stalks and earth in the shade of the grass
          float close = smoothstep(46.0, 14.0, away), short_ = noise2(p * vec2(46.0, 17.0) + 3.0 * noise2(p * 5.0)) * 0.55 + noise2(p * vec2(19.0, 52.0)) * 0.45; grass = mix(grass, mix(vec3(0.10, 0.08, 0.03), vec3(0.40, 0.33, 0.11), smoothstep(0.25, 0.75, short_)), 0.86 * close); clay = mix(clay, clay * mix(0.35, 0.95, smoothstep(0.25, 0.75, short_)), 0.7 * close * smoothstep(0.4, 1.6, shoreAt(p)));
          vec3 own = mix(clay, grass, smoothstep(-0.2, 0.2, vSide)); own *= mix(1.0, 0.48, wet);
          vec3 n = normalize(vNormal_ + 0.35 * vec3(fine - 0.5, 0.0, noise2(p * 2.6 + 7.0) - 0.5)); gl_FragColor = vec4(intoAir(lightIt(own, n * vec3(1.0, flip, 1.0) * vec3(1.0, flip, 1.0), at), vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -6 : 0;

    return mesh;
  });
}

// Tufts of long grass along both banks: `count` of them, red gold on the left and gold on the right
export function buildGrass(air, seed, count = 40000) {
  const random = buildRandom(seed), BLADES = 9, spot = [], list = [], place = [];
  for (let blade = 0; blade < BLADES; blade += 1) { const start = spot.length / 3; for (let row = 0; row <= 5; row += 1) for (const v of [-1, 1]) spot.push(row / 5, v, blade); for (let row = 0; row < 5; row += 1) { const at = start + row * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); } }
  for (let number = 0; number < count; number += 1) {
    const z = 40 - 170 * random() ** 1.25, side = random() < 0.42 ? -1 : 1, away = 0.15 + 60 * random() ** (side < 0 ? 3.4 : 2.2), x = riverMid(z) + side * (riverHalf(z) + away);
    place.push(x, bankAt(x, z), z, (0.8 + 1.5 * random()) * (side < 0 ? 0.75 : 1) * (0.5 + 0.5 * soft(0, 2, away)));
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  geometry.setIndex(list);
  geometry.instanceCount = count;

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} ${AIR} uniform float flip; attribute vec4 aPlace; varying vec3 vWorld, vNormal_; varying float vUp, vSeed, vLeft;
        void main() {
          float seed = hash2(aPlace.xz), blade = position.z, turn = blade * 2.4 + seed * 40.0, own = fract(seed * 17.0 + blade * 0.618), high = aPlace.w * (0.6 + 0.6 * own), u = position.x; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)); float gust = wind * (0.35 + 0.65 * noise2(aPlace.xz * 0.08 + vec2(-time * 0.7, 0.0)));
          high *= mix(smoothstep(2.0, 5.0, length(aPlace.xz - cameraPosition.xz)), 1.0, smoothstep(6.0, 9.0, cameraPosition.y));
          vec3 p = aPlace.xyz + out_ * (0.26 * own + 0.45 * high * u * u * (0.4 + own)) + vec3(0.0, high * u * (1.0 - 0.20 * u) - (0.06 + 0.14 * own) * step(u, 0.01), 0.0) + vec3(0.30, 0.0, 0.12) * gust * high * u * u * (1.0 + 0.3 * sin(time * 2.4 + seed * 30.0)); vec3 to = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p)); p += to * position.y * 0.028 * (1.0 + 0.02 * length(cameraPosition - p)) * (1.0 - u * 0.9);
          vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = normalize(cameraPosition - p + out_ * 2.0 + vec3(0.0, 3.0, 0.0)); vUp = u; vSeed = own; vLeft = step(aPlace.x, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_; varying float vUp, vSeed, vLeft;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), own = mix(mix(vec3(0.16, 0.27, 0.08), vec3(0.80, 0.76, 0.34), vUp), mix(vec3(0.20, 0.22, 0.12), vec3(0.74, 0.54, 0.38), vUp), vLeft) * (0.75 + 0.5 * vSeed) * mix(0.45, 1.0, vUp);
          gl_FragColor = vec4(intoAir(lightIt(own, n, at) + throughIt(own, normalize(at - cameraPosition) * -1.0, at) * 0.9 * vUp, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
}

// The flat round stones that look out of the river, one for each pitch. `setLevels(list)`: how loud each pitch is; the water round a stone and its veins light up with it
export function buildStones(air, spotList) {
  const ball = new THREE.SphereGeometry(1, 40, 24), geometry = new THREE.InstancedBufferGeometry(), levels = new Float32Array(spotList.length);
  geometry.index = ball.index;
  geometry.setAttribute("position", ball.attributes.position);
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spotList.flatMap(({x, z, size, seed}) => [x, z, size, seed])), 4));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = spotList.length;
  const stoneList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} uniform float flip; attribute vec4 aSpot; attribute float aLevel; varying vec3 vWorld, vNormal_, vOwn; varying float vSeed, vLevel;
        vec3 shapeAt(vec3 d) { float bump = 0.86 + 0.24 * noise2(d.xz * 1.3 + aSpot.w * 50.0) + 0.05 * noise2(d.xz * 5.0 + d.y * 3.0 + aSpot.w * 90.0); return vec3(d.x, sign(d.y) * pow(abs(d.y), 0.75) * 0.40, d.z * (0.62 + 0.30 * fract(aSpot.w * 7.0))) * bump; }
        void main() { vec3 d = normalize(position), side = normalize(cross(d, abs(d.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), up_ = cross(side, d); vec3 p = shapeAt(d), n = normalize(cross(shapeAt(normalize(d + side * 0.03)) - p, shapeAt(normalize(d + up_ * 0.03)) - p)); if (dot(n, d) < 0.0) n = -n; float c = cos(aSpot.w * 40.0), s = sin(aSpot.w * 40.0); mat2 spin = mat2(c, s, -s, c); vOwn = p; p.xz = spin * p.xz; n.xz = spin * n.xz; vWorld = vec3(aSpot.x, 0.06 * aSpot.z, aSpot.y) + p * aSpot.z; vWorld.y *= flip; vNormal_ = n; vSeed = aSpot.w; vLevel = aLevel; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_, vOwn; varying float vSeed, vLevel;
        void main() {
          vec3 at = vWorld * vec3(1.0, flip, 1.0); if (at.y < 0.0 || (flip < 0.0 && !isInFloor(vWorld))) discard; vec3 n = normalize(vNormal_); float grain = fbm2(vOwn.xz * 7.0 + vSeed * 30.0), line = abs(vOwn.x * 0.8 + vOwn.z * 0.5 + 0.22 * sin(vOwn.z * 5.0 + vSeed * 20.0) - 0.3 * (vSeed - 0.5)), vein = smoothstep(0.050, 0.014, line) + 0.6 * smoothstep(0.03, 0.008, abs(line - 0.17)), wet = smoothstep(0.16, 0.02, at.y);
          vec3 own = mix(mix(vec3(0.17, 0.14, 0.15), vec3(0.40, 0.33, 0.31), grain), vec3(0.72, 0.60, 0.50), vein * 0.8) * mix(1.0, 0.5, wet), tint = mix(vec3(1.0, 0.36, 0.12), vec3(1.0, 0.78, 0.26), step(0.0, at.x)); vec3 colour = lightIt(own, n, at) + tint * vLevel * (vein * 2.4 + 0.10 + 0.9 * wet);
          gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  // rings of light that lie on the water round a stone while its pitch sounds
  const flat = new THREE.InstancedBufferGeometry(), sheet = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  flat.index = sheet.index;
  flat.setAttribute("position", sheet.attributes.position);
  flat.setAttribute("aSpot", geometry.attributes.aSpot);
  flat.setAttribute("aLevel", geometry.attributes.aLevel);
  flat.instanceCount = spotList.length;
  const shine = new THREE.Mesh(flat, new THREE.ShaderMaterial({uniforms: air, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec4 aSpot; attribute float aLevel; varying vec2 vAt; varying float vLevel, vLeft; void main() { vAt = position.xz; vLevel = aLevel; vLeft = step(aSpot.x, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(aSpot.x + position.x * aSpot.z * 3.6, 0.03, aSpot.y + position.z * aSpot.z * 3.6, 1.0); }",
    fragmentShader: "uniform float time; varying vec2 vAt; varying float vLevel, vLeft; void main() { float r = length(vAt), wave = 0.5 + 0.5 * sin(r * 26.0 - time * 5.0); gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.24), vec3(1.0, 0.34, 0.12), vLeft) * vLevel * smoothstep(1.0, 0.25, r) * (0.10 + 0.55 * wave * smoothstep(0.24, 0.34, r)), 1.0); }"}));
  shine.frustumCulled = false;
  shine.renderOrder = 1.6;

  return {meshList: [...stoneList, shine], setLevels(list) { levels.set(list); geometry.attributes.aLevel.needsUpdate = true; }};
}

// Two ribbons of coloured water that rise out of the river side by side and wind round the middle. `set({risen, towards, wide})`: how much of them has come out, from 0 to 1, the
// angle at which the camera stands, their distance. Seen from there they pass before the middle only near the water and over the heads, and behind it at the height of the faces
export function buildRibbons(air) {
  const ROWS = 260, COLS = 18, spot = [], list = [];
  for (const number of [0, 1]) { const start = spot.length / 3; for (let row = 0; row <= ROWS; row += 1) for (let col = 0; col <= COLS; col += 1) spot.push(row / ROWS, col / COLS * 2 - 1, number); for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) { const at = start + row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); } }
  const geometry = new THREE.BufferGeometry(), own = {risen: {value: 0}, turn: {value: 0}, wide: {value: 5}};
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...own, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} uniform float flip, risen, turn, wide, time; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vNumber;
        vec3 lineAt(float u, float number) { float way = number * 0.9 + u * 8.2 + turn, far = wide * (1.25 - 0.55 * u + 0.12 * sin(u * 9.0 + time)); return vec3(cos(way) * far, -0.3 + 11.5 * u - 0.6 * sin(u * 12.0 - time * 1.2) * u, -sin(way) * far); }
        vec3 placeAt(float u, float a, float number) { vec3 one = lineAt(u, number), ahead = normalize(lineAt(u + 0.004, number) - one), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up_ = cross(side, ahead); float end = (1.0 - smoothstep(risen - 0.34, risen, u)) * smoothstep(-0.01, 0.03, u), thick = (0.27 + 0.06 * sin(u * 31.0 - time * 2.6 + number * 2.0) + 0.03 * sin(u * 67.0 - time * 4.1)) * end; return one + (side * cos(a) * 0.55 + up_ * sin(a)) * thick * (1.0 + 0.10 * sin(a * 5.0 + u * 60.0 - time * 3.0)); }
        void main() { float u = min(position.x, risen), a = position.y * 3.14159, number = position.z; vec3 p = placeAt(u, a, number), n = cross(placeAt(u, a + 0.05, number) - p, placeAt(u + 0.002, a, number) - p); n = length(n) > 1e-9 ? normalize(n) : vec3(0.0, 1.0, 0.0); vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = n * vec3(1.0, flip, 1.0); vAt = vec2(u, a); vNumber = number; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vNumber;
        void main() {
          if (vWorld.y * flip < 0.0 || (flip < 0.0 && !isInFloor(vWorld))) discard; vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; float edge = pow(1.0 - max(dot(n, view), 0.0), 2.2), stream = pow(1.0 - abs(2.0 * noise2(vec2(vAt.y * 3.0, vAt.x * 16.0 - time * 1.4)) - 1.0), 3.0);
          // clear water of one colour: the world bent in it, a bright rim, and light of its own that runs up it
          vec3 ink = mix(vec3(1.0, 0.36, 0.12), vec3(1.0, 0.78, 0.26), vNumber), bent = refract(-view, n, 0.80), back = reflect(-view, n), colour = airAt(vec3(bent.x, abs(bent.y) + 0.05, bent.z), 0.5) * ink * 0.75 + ink * (0.16 + 0.55 * stream) * (0.35 + 0.9 * glow) + airAt(vec3(back.x, abs(back.y), back.z), 0.8) * edge * 0.8;
          colour += (colA * pow(max(dot(back, wayA), 0.0), 90.0) + colB * pow(max(dot(back, wayB), 0.0), 90.0)) * 1.6; gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, set({risen, towards = 0, wide = 5}) { own.risen.value = risen; own.turn.value = towards - Math.PI / 2 - 1.64; own.wide.value = wide; for (const mesh of meshList) mesh.visible = risen > 0.001; }};
}
