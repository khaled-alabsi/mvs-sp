// The stands of `emptyarena`: rows of folding seats round the platform, tens of thousands, each with a seat that folds down by itself and lights up from inside.
// Every seat and every step under it is described by its row, its angle round the arena and its own small measure; the shader puts it into the world, so the same
// stands can lie as a bowl, come apart to turning rings, or close to a sphere overhead.
import * as THREE from "three";

const {PI, cos, floor, max, sin} = Math;
export const ROWS = 72, FIRST = 15;                       // how many rows, and how far from the middle the first one stands
const DEEP = 0.92, WIDE = 0.6, AISLES = 24, RINGS = 8;    // a row's depth, a seat's width, the ways between the blocks, and how many turning rings the rows make

// Where a point of a row lies. `place` is its own measure: x along the row, y up, z away from the middle
const PLACE = `
uniform float time, ball, rings, turned; const float ROWS = ${ROWS}.0;
vec3 spinAbout(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void put(float row, float angle, vec3 place, vec3 way, out vec3 world, out vec3 side) {
  float share = row / ROWS, far = ${FIRST}.0 + row * ${DEEP}, high = 0.9 + row * 0.36 + row * row * 0.0052;
  float group = floor(share * ${RINGS}.0), dir = mod(group, 2.0) * 2.0 - 1.0;
  float a = angle + rings * dir * turned * (0.5 + 0.12 * group);
  // the bowl, and the sphere it closes to: the seats lean in until those of the last row hang overhead
  float up = -1.44 + share * 2.82, R = 42.0; vec2 bowl = vec2(far, high), round_ = vec2(cos(up) * R, 10.0 + sin(up) * R), at = mix(bowl, round_, ball); float lean = ball * (up + 0.12);
  float small = mix(1.0, clamp(round_.x / far * 1.5, 0.12, 1.75), ball); place *= small;
  vec2 zy = vec2(place.z * cos(lean) - place.y * sin(lean), place.z * sin(lean) + place.y * cos(lean)), wzy = vec2(way.z * cos(lean) - way.y * sin(lean), way.z * sin(lean) + way.y * cos(lean));
  vec3 p = vec3(place.x, at.y + zy.y, at.x + zy.x), n = vec3(way.x, wzy.y, wzy.x);
  float c = cos(a), s = sin(a); world = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); side = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
  if (rings > 0.001) { vec3 axis = normalize(vec3(cos(group * 2.4), 0.0, sin(group * 2.4))); float tip = rings * (0.16 + 0.075 * group) * sin(turned * 0.8 + group * 0.9); vec3 mid = vec3(0.0, 11.0, 0.0); world.y += rings * (4.0 + group * 1.4 - 6.0 * share); world = spinAbout(world - mid, axis, tip) + mid; side = spinAbout(side, axis, tip); }
}`;

// What a seat does: how far it is folded down, and how bright it is
const DO = `
uniform float bands[64]; uniform vec2 claps[4]; uniform vec3 hearts[3]; uniform float wave, waveAt, quiet, all_;
float bandOf(float angle) { float turn = abs(fract(angle / 6.28318530718 * 2.0) * 2.0 - 1.0); return bands[int(clamp(turn, 0.0, 0.999) * 46.0)]; }
vec2 act(float row, float angle, float own) {
  float share = (row + 0.5) / ROWS, level = bandOf(angle), top = level * 1.06 * (1.0 - quiet), on = smoothstep(top + 0.012, top - 0.03, share) * step(0.02, top);
  float open = on, shine = on * (0.35 + 0.9 * smoothstep(top - 0.16, top, share));
  for (int k = 0; k < 4; k++) { float age = claps[k].x - share * 0.34 - own * 0.03, hit = claps[k].y * exp(-age * 9.0) * step(0.0, age); open = max(open * (1.0 - hit), hit * 0.75 * (1.0 - on)); shine += hit * 0.55; }
  // the wave that runs round the stands, and the heart whose rings run out from the middle
  float run = abs(fract((angle - waveAt) / 6.28318530718 * 3.0) - 0.5) * 2.0, crest = wave * smoothstep(0.42, 0.9, run); open = mix(open * (1.0 - 0.6 * wave), 1.0, crest); shine = mix(shine * (1.0 - 0.65 * wave), 0.95, crest * 0.9);
  for (int k = 0; k < 3; k++) { float gap = (hearts[k].x * 0.62 - share) * 9.0; float ring = hearts[k].y * exp(-gap * gap); open = max(open, ring); shine += ring * 1.4; }
  return vec2(clamp(open, 0.0, 1.0), shine * (1.0 + all_));
}`;

const LIT = `
uniform vec3 low, high_, heart, cold; uniform float spot, quiet; varying vec3 vWorld, vSide; varying float vShine, vRow, vOwn, vDark; varying vec3 vTint;
vec3 light(vec3 base, float gloss) {
  vec3 n = normalize(vSide) * (gl_FrontFacing ? 1.0 : -1.0), l = vec3(0.0, 1.5, 0.0) - vWorld; float r2 = dot(l, l); l /= sqrt(r2); vec3 v = normalize(cameraPosition - vWorld);
  vec3 sum = vec3(1.0, 0.86, 0.7) * spot * (max(dot(n, l), 0.0) * 0.85 + 0.15) * 260.0 / (r2 + 220.0);
  vec3 roof = normalize(vec3(-vWorld.x * 0.3, 40.0, -vWorld.z * 0.3) - vWorld * vec3(0.0, 1.0, 0.0)); sum += cold * (max(dot(n, roof), 0.0) * 0.55 + 0.06);
  vec3 h = normalize(l + v), h2 = normalize(roof + v); float edge = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  return base * sum * vDark + gloss * (vec3(1.0, 0.86, 0.7) * spot * pow(max(dot(n, h), 0.0), 40.0) * 160.0 / (r2 + 220.0) + cold * (pow(max(dot(n, h2), 0.0), 30.0) * 0.8 + edge * 0.25)) * vDark;
}`;

// A soft panel: a rounded board, bent a little, with thickness. `bow` pushes its middle back
function buildPanel(width, height, thick, bow, stepsWide = 6, stepsHigh = 4) {
  const spot = [], index = [];
  const across = stepsWide + 2, up = stepsHigh + 2;
  for (const front of [1, -1]) {
    for (let j = 0; j <= up; j += 1) for (let i = 0; i <= across; i += 1) {
      const u = i === 0 ? -1 : i === across ? 1 : ((i - 1) / (across - 2)) * 1.84 - 0.92, v = j === 0 ? -1 : j === up ? 1 : ((j - 1) / (up - 2)) * 1.84 - 0.92;
      const isEdge = i === 0 || i === across || j === 0 || j === up, corner = Math.abs(u) > 0.9 && Math.abs(v) > 0.9 ? 0.93 : 1;
      spot.push(u * corner * width * 0.5, v * corner * height * 0.5, front * (isEdge ? 0.12 : 0.5) * thick + bow * (1 - u * u) - bow * 0.35 * v * v);
    }
  }
  const row = across + 1, half = (up + 1) * row;
  for (let side = 0; side < 2; side += 1) for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) {
    const a = side * half + j * row + i, b = a + 1, c = a + row, d = c + 1;
    if (side) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Joins parts into one: each knows which part it is (0 the back, 1 the seat that folds, 2 the iron)
function join(partList) {
  const spot = [], way = [], part = [], index = [];
  for (const [geometry, number] of partList) {
    const from = spot.length / 3, one = geometry.index ? geometry : geometry.toNonIndexed(), count = one.attributes.position.count;
    spot.push(...one.attributes.position.array);
    way.push(...one.attributes.normal.array);
    for (let n = 0; n < count; n += 1) part.push(number);
    if (one.index) index.push(...[...one.index.array].map((n) => n + from)); else for (let n = 0; n < count; n += 1) index.push(from + n);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(way, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
  geometry.setIndex(index);
  return geometry;
}

export function buildStands(random) {
  const colour = (r, g, b) => ({value: new THREE.Vector3(r, g, b)});
  const uniforms = {time: {value: 0}, ball: {value: 0}, rings: {value: 0}, turned: {value: 0}, bands: {value: new Float32Array(64)}, claps: {value: [0, 1, 2, 3].map(() => new THREE.Vector2(9, 0))},
                    hearts: {value: [0, 1, 2].map(() => new THREE.Vector3(9, 0, 0))}, wave: {value: 0}, waveAt: {value: 0}, quiet: {value: 0}, all_: {value: 0}, spot: {value: 1},
                    low: colour(1, 0.3, 0.05), high_: colour(0.2, 0.4, 1), heart: colour(1, 0.05, 0.06), cold: colour(0.1, 0.16, 0.3)};

  // 1. The seats
  const seat = join([
    [buildPanel(0.47, 0.5, 0.055, 0.035).rotateX(-0.14).translate(0, 0.68, 0.2), 0],
    [buildPanel(0.46, 0.42, 0.075, -0.02, 6, 3).translate(0, 0.21, 0), 1],                  // it hangs on its hinge at y 0, z 0 and stands up while folded
    [new THREE.BoxGeometry(0.035, 0.62, 0.09).translate(-0.275, 0.31, 0.16), 2], [new THREE.BoxGeometry(0.05, 0.035, 0.36).translate(-0.275, 0.62, 0.02), 2],
  ]);
  const at = [];
  for (let row = 0; row < ROWS; row += 1) {
    const far = FIRST + row * DEEP, count = floor((2 * PI * far) / WIDE), gap = 0.75 / far;
    for (let n = 0; n < count; n += 1) {
      const angle = (n / count) * 2 * PI, block = (2 * PI) / AISLES, off = ((angle + block / 2) % block) - block / 2;
      if (Math.abs(off) < gap) continue;
      at.push(row, angle, random());
    }
  }
  seat.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  seat.instanceCount = at.length / 3;
  const seats = new THREE.Mesh(seat, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute float aPart; attribute vec3 aAt; varying vec3 vWorld, vSide, vTint, vOwnAt; varying float vShine, vRow, vOwn, vDark, vPart, vOpen;
      ${PLACE} ${DO}
      void main() {
        vec2 did = act(aAt.x, aAt.y, aAt.z); vec3 p = position, n = normal; vPart = aPart; vOwnAt = position;
        if (aPart > 0.5 && aPart < 1.5) { float a = mix(0.12, -1.5, did.x) + 0.05 * (aAt.z - 0.5); float c = cos(a), s = sin(a); p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); n = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c); p += vec3(0.0, 0.42, 0.13); }
        // z of a seat runs away from the middle, and it looks to the middle
        vDark = 0.25 + 0.75 * smoothstep(0.05, 0.75, p.y); put(aAt.x, aAt.y, p, n, vWorld, vSide);
        vShine = did.y; vOpen = did.x; vRow = aAt.x / ROWS; vOwn = aAt.z; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `${LIT} varying vec3 vOwnAt; varying float vPart, vOpen;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        // cloth: its weave, the seams of three quilted strips, a rim of black piping and years of wear; all of it fades out with distance
        vec2 on = vec2(vOwnAt.x, vPart < 0.5 ? vOwnAt.y - 0.68 : vOwnAt.y - 0.21); float near_ = smoothstep(0.012, 0.003, fwidth(on.x) + fwidth(on.y)), fine = smoothstep(0.0025, 0.0008, fwidth(on.x));
        float weave = 1.0 + 0.35 * fine * (sin(on.x * 1900.0) * sin(on.y * 1900.0)), seam = min(abs(abs(on.x) - 0.075), 0.2), groove = 1.0 - 0.6 * near_ * smoothstep(0.007, 0.002, seam), quilt = 1.0 - 0.25 * near_ * smoothstep(0.03, 0.0, seam);
        vec2 rim = abs(on) - (vPart < 0.5 ? vec2(0.213, 0.225) : vec2(0.208, 0.188)); float piping = near_ * smoothstep(-0.006, 0.0, max(rim.x, rim.y)), rub = mix(1.0, 0.7 + 0.6 * grain(on * 21.0 + vOwn * 77.0), near_);
        float cloth = weave * groove * quilt * rub * (1.0 - 0.8 * piping);
        float worn = (0.8 + 0.35 * vOwn) * (vPart > 1.5 ? 1.0 : cloth); vec3 base = vPart > 1.5 ? vec3(0.05, 0.05, 0.055) : mix(vec3(0.2, 0.018, 0.024), vec3(0.13, 0.012, 0.02), vPart) * worn; vec3 c = light(base, vPart > 1.5 ? 0.5 : 0.16);
        vec3 tint = mix(low, high_, smoothstep(0.08, 0.9, vRow)); tint = mix(tint, heart, quiet);
        // the light sits in the back, behind the seat: one sees it once the seat has folded down
        if (vPart < 0.5) { float mid = smoothstep(0.24, 0.05, abs(vOwnAt.x)) * smoothstep(0.42, 0.55, vOwnAt.y) * smoothstep(0.93, 0.7, vOwnAt.y); c += tint * vShine * (mix(0.35, 0.1, near_) + 1.5 * mid) * (0.25 + 0.75 * vOpen) * cloth; }
        else if (vPart < 1.5) c += tint * vShine * vOpen * (mix(0.22, 0.4 * smoothstep(0.42, 0.0, vOwnAt.y), near_) + 1.3 * smoothstep(0.37, 0.42, vOwnAt.y) * (1.0 - near_)) * cloth;
        gl_FragColor = vec4(c, 1.0);
      }`}));
  seats.frustumCulled = false;

  // 2. The concrete steps the rows stand on
  const spot = [], way = [], where = [], index = [], TURN = 288;
  for (let row = 0; row < ROWS; row += 1) {
    const rise = 0.36 + 0.0052 * (2 * row + 1), profile = [[-0.42, -rise, 0, 0, -1], [-0.42, 0, 0, 0, -1], [-0.42, 0, 0, 1, 0], [0.5, 0, 0, 1, 0]];
    for (let n = 0; n <= TURN; n += 1) for (const [z, y, , up, back] of profile) { spot.push(0, y, z); way.push(0, up, back); where.push(row, (n / TURN) * 2 * PI); }
    const from = row * (TURN + 1) * 4;
    for (let n = 0; n < TURN; n += 1) for (const k of [0, 2]) { const a = from + n * 4 + k, b = a + 1, c = a + 4, d = c + 1; index.push(a, b, c, b, d, c); }
  }
  const steps = new THREE.BufferGeometry();
  steps.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  steps.setAttribute("normal", new THREE.Float32BufferAttribute(way, 3));
  steps.setAttribute("aAt", new THREE.Float32BufferAttribute(where, 2));
  steps.setIndex(index);
  const stairs = new THREE.Mesh(steps, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aAt; varying vec3 vWorld, vSide, vTint, vOwnAt; varying float vShine, vRow, vOwn, vDark; ${PLACE} ${DO}
      void main() { put(aAt.x, aAt.y, position, normal, vWorld, vSide); vShine = act(aAt.x, aAt.y, 0.5).y; vRow = aAt.x / ROWS; vOwn = 0.5; vDark = 1.0; vOwnAt = vec3(aAt.y * (${FIRST}.0 + aAt.x * ${DEEP}), position.yz); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `${LIT} varying vec3 vOwnAt;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() { float dirt = grain(vOwnAt.xz * vec2(1.3, 3.0) + vRow * 90.0) * 0.6 + grain(vOwnAt.xy * 5.0) * 0.4; vec3 tint = mix(mix(low, high_, smoothstep(0.08, 0.9, vRow)), heart, quiet);
        gl_FragColor = vec4(light(vec3(0.085, 0.08, 0.08) * (0.55 + 0.8 * dirt), 0.04) + tint * vShine * 0.05, 1.0); }`}));
  stairs.frustumCulled = false;

  return {parts: [seats, stairs], uniforms, count: at.length / 3};
}

// How high the stands are over a row, for the eye that sits among them
export const rowPlace = (row) => ({far: FIRST + row * DEEP, high: 0.9 + row * 0.36 + row * row * 0.0052});
export const roundPlace = (angle, far, high) => new THREE.Vector3(sin(angle) * far, max(high, 0), cos(angle) * far);
