// The sleeping mountain: a giant of stone who lies on his side round a valley. His head is a wooded hill, his shoulder the highest peak, his hip and his knees the ridge to the right. One arm
// comes forward to the open hand, and the shallow lake in its palm is the stage. His shape is worked out twice, lying and rolled over, and the card goes from one to the other.
import * as THREE from "three";
import {AIR, NOISE} from "./stonesleeper-air.js";
import {buildRandom} from "./song.js";

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value)), mix = (a, b, share) => a + (b - a) * share;
const soft = (low, high, value) => { const share = clamp((value - low) / (high - low)); return share * share * (3 - 2 * share); };

// ---------- his shape ----------
const FLOOR = -8, LAKE = 13.4;                       // how deep the valley lies under the lake, and about how wide the lake is
const FIELD = {x: -300, z: -320, wide: 640, deep: 440, columns: 1280, rows: 880};

// Each part of him: from [x, z, height, half width] to [x, z, height, half width], how softly it joins the others, and how much it moves with his breath
const ARM = [[[-58, -56, 17, 12.5], [-24, -11, 3.2, 7.0], 3, 0.10]];
// The open hand, its palm up: four fingers to the right with tips that curl up a little, and the thumb in two parts to the back
const HAND = [[[15, -9.5, 2.3, 3.9], [41, -21, 3.0, 3.0], 0.9], [[17, -2, 2.6, 4.0], [48, -6, 3.4, 3.1], 0.9], [[17, 5.8, 2.5, 3.9], [45, 9.8, 3.2, 3.0], 0.9], [[14, 13, 2.1, 3.5], [36, 23.5, 2.7, 2.6], 0.9], [[-10, -16, 1.9, 6.0], [1, -28, 1.7, 4.6], 1.2], [[1, -28, 1.7, 4.6], [14, -35, 1.5, 3.5], 0.9]];
const LYING = [[[-14, -118, 75, 42], [-12, -122, 70, 46], 7, 1], [[-14, -118, 64, 40], [42, -126, 42, 33], 8, 0.85], [[42, -126, 42, 33], [90, -131, 59, 38], 8, 0.55], [[90, -131, 56, 35], [156, -104, 39, 20], 7, 0.25], [[156, -104, 38, 20], [212, -140, 17, 11], 5, 0.1], [[212, -140, 15, 9], [224, -126, 21, 8], 3, 0.05],
  [[96, -118, 27, 26], [170, -86, 21, 14], 5, 0.2], [[170, -86, 20, 14], [232, -112, 9, 9], 4, 0.05], [[-18, -118, 50, 30], [-64, -114, 31, 21], 7, 0.6], [[-84, -112, 45, 27], [-94, -118, 41, 27], 6, 0.35], [[-14, -112, 64, 25], [-58, -56, 17, 12.5], 5, 0.6]];
const ROLLED = [[[-8, -140, 40, 50], [2, -144, 39, 50], 8, 1], [[-8, -140, 38, 46], [44, -142, 34, 40], 8, 0.85], [[44, -142, 34, 40], [92, -142, 38, 42], 8, 0.55], [[92, -142, 36, 34], [148, -126, 49, 18], 6, 0.25], [[148, -126, 48, 17], [210, -146, 14, 12], 5, 0.1], [[210, -146, 12, 9], [224, -136, 24, 8], 3, 0.05],
  [[94, -122, 27, 24], [172, -98, 20, 14], 5, 0.2], [[172, -98, 19, 14], [232, -120, 9, 9], 4, 0.05], [[-14, -136, 34, 30], [-62, -124, 27, 21], 7, 0.6], [[-84, -120, 43, 28], [-94, -124, 40, 28], 6, 0.35], [[-20, -126, 36, 26], [-58, -56, 17, 12.5], 5, 0.6]];

const hash = (x, z) => { const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return value - Math.floor(value); };
const noise = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz); return mix(mix(hash(ix, iz), hash(ix + 1, iz), fx), mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz); };
const ridged = (x, z) => 1 - Math.abs(noise(x, z) * 2 - 1);
const joined = (a, b, k) => { const h = clamp(0.5 + 0.5 * (a - b) / k); return mix(b, a, h) + k * h * (1 - h); };

// How high one part of him stands over a place, and how near its middle line the place lies (0 on the line, 1 at its edge)
function partAt(x, z, [from, to, k]) {
  const dx = to[0] - from[0], dz = to[1] - from[1], share = clamp(((x - from[0]) * dx + (z - from[1]) * dz) / Math.max(dx * dx + dz * dz, 0.001)), off = Math.hypot(x - from[0] - dx * share, z - from[1] - dz * share) / mix(from[3], to[3], share);
  if (off > 2.4) return FLOOR - k;

  return FLOOR - k + (mix(from[2], to[2], share) - FLOOR + k) * (0.46 * Math.exp(-1.7 * off * off) + 0.54 * Math.max(0, 1 - off * off) ** 0.8);
}

// A finger: a flat round back with full sides, a round tip, and narrower at its joints
function fingerAt(x, z, [from, to, k]) {
  const dx = to[0] - from[0], dz = to[1] - from[1], share = clamp(((x - from[0]) * dx + (z - from[1]) * dz) / (dx * dx + dz * dz)), wide = mix(from[3], to[3], share) * (0.90 + 0.12 * Math.abs(Math.sin(share * Math.PI * 3)) ** 0.6) * (1 + 0.24 * (noise(x * 0.24 + 9, z * 0.24) - 0.5) + 0.10 * (noise(x * 0.8, z * 0.8 + 3) - 0.5)), off = Math.hypot(x - from[0] - dx * share, z - from[1] - dz * share) / wide;

  return mix(FLOOR - k, mix(from[2], to[2], share * share), (1 - soft(0.55, 1.45, off)) * (1 - 0.05 * off * off));
}

const lakeAt = (x, z) => { const way = Math.atan2(z, x); return Math.hypot(x, z) * (1 + 0.045 * Math.sin(way * 3 + 1) + 0.030 * Math.sin(way * 5 + 2)); };

function shapeAt(x, z, body) {
  const far = Math.hypot(x, z + 60), base = FLOOR + 3 * (noise(x * 0.03 + 5, z * 0.03) - 0.5) + soft(180, 330, far) * 26 * noise(x * 0.012 + 3, z * 0.012 + 8);
  let high = base;
  for (const part of body) high = joined(high, partAt(x, z, part), part[2]);
  // crags and gullies grow with the height; the woods on his head stay round
  const wild = soft(8, 46, high) * (1 - 0.6 * soft(-52, -76, x)), crag = ridged(x * 0.045 + 3, z * 0.045) ** 2 * 9 + ridged(x * 0.11, z * 0.11 + 5) * 3.6 + ridged(x * 0.27 + 9, z * 0.27) * 1.3;
  high += wild * (crag - 6.5) + soft(-2, 8, high) * (noise(x * 0.35, z * 0.35) - 0.5) * 0.8;
  // the arm and the hand lie the same in both shapes
  for (const part of ARM) high = joined(high, partAt(x, z, part) + 0.8 * (noise(x * 0.16, z * 0.16) - 0.5), part[2]);
  const off = lakeAt(x, z), palm = off < 19 ? 1.35 : mix(1.35, FLOOR - 2, soft(18.5, 33, off));
  high = joined(high, palm, 2);
  for (const part of HAND) high = joined(high, fingerAt(x, z, part) + 0.35 * (noise(x * 0.5, z * 0.5) - 0.5), part[2]);

  return mix(high + (off < 40 ? 0.35 * (noise(x * 0.22 + 7, z * 0.22) - 0.5) : 0), -1.5, 1 - soft(LAKE - 4.6, LAKE + 4.2, off));
}

// How far a place moves with his breath: his chest most, his hand not at all
const breathOf = (x, z) => { let most = 0; for (const part of LYING) { const [from, to, , , ] = part, dx = to[0] - from[0], dz = to[1] - from[1], share = clamp(((x - from[0]) * dx + (z - from[1]) * dz) / Math.max(dx * dx + dz * dz, 0.001)), off = Math.hypot(x - from[0] - dx * share, z - from[1] - dz * share) / mix(from[3], to[3], share); most = Math.max(most, part[3] * Math.exp(-0.9 * off * off)); } return most * soft(-24, -60, z); };
// Where the woods stand, his hair: on the head, down the neck, along the arm and in his lap
const woodOf = (x, z) => { const near = (px, pz, r) => Math.exp(-(((x - px) ** 2 + (z - pz) ** 2) / r / r)); return clamp(1.5 * near(-90, -114, 26) + 0.9 * near(-60, -104, 18) + 1.1 * near(-46, -62, 22) + 0.8 * near(-70, -44, 20) + 0.8 * near(60, -92, 26) + 0.7 * near(130, -78, 26) + 0.5 * near(10, -78, 24)); };

let kept = null;
function findField() {
  if (kept) return kept;
  const {columns, rows} = FIELD, stepX = FIELD.wide / (columns - 1), stepZ = FIELD.deep / (rows - 1), high = new Float32Array(columns * rows * 4), slope = new Float32Array(columns * rows * 4);
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) { const x = FIELD.x + column * stepX, z = FIELD.z + row * stepZ, at = (row * columns + column) * 4; high[at] = shapeAt(x, z, LYING); high[at + 1] = z > -14 || Math.hypot(x, z) < 36 ? high[at] : shapeAt(x, z, ROLLED); high[at + 2] = breathOf(x, z); high[at + 3] = woodOf(x, z); }
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
    const at = (row * columns + column) * 4, left = (row * columns + Math.max(0, column - 1)) * 4, right = (row * columns + Math.min(columns - 1, column + 1)) * 4, back = (Math.max(0, row - 1) * columns + column) * 4, front = (Math.min(rows - 1, row + 1) * columns + column) * 4;
    for (let shape = 0; shape < 2; shape += 1) { slope[at + shape * 2] = (high[right + shape] - high[left + shape]) / stepX / 2; slope[at + shape * 2 + 1] = (high[front + shape] - high[back + shape]) / stepZ / 2; }
  }
  const lay = (list) => { const sheet = new THREE.DataTexture(list, columns, rows, THREE.RGBAFormat, THREE.FloatType); Object.assign(sheet, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true}); return sheet; };
  kept = {high, landHigh: lay(high), landSlope: lay(slope)};

  return kept;
}

// The height of the ground while he lies on his side and holds his breath
export function heightAt(x, z) {
  const {high} = findField(), {columns, rows} = FIELD, a = clamp((x - FIELD.x) / FIELD.wide) * (columns - 1), b = clamp((z - FIELD.z) / FIELD.deep) * (rows - 1), i = Math.min(columns - 2, Math.floor(a)), j = Math.min(rows - 2, Math.floor(b)), one = (column, row) => high[(row * columns + column) * 4];

  return mix(mix(one(i, j), one(i + 1, j), a - i), mix(one(i, j + 1), one(i + 1, j + 1), a - i), b - j);
}
export const woodAt = woodOf;

// The same for the card. `landAt`: (height now, how much it breathes, wood, 0); `groundWay`: the way the ground looks
export const GROUND = `
  uniform sampler2D landHigh, landSlope; uniform float turned, breathing;
  vec2 fieldAt(vec2 p) { return (vec2((p.x - ${FIELD.x.toFixed(1)}) / ${FIELD.wide.toFixed(1)}, (p.y - ${FIELD.z.toFixed(1)}) / ${FIELD.deep.toFixed(1)}) * vec2(${(FIELD.columns - 1).toFixed(1)}, ${(FIELD.rows - 1).toFixed(1)}) + 0.5) / vec2(${FIELD.columns.toFixed(1)}, ${FIELD.rows.toFixed(1)}); }
  vec3 landAt(vec2 p) { vec4 one = texture2D(landHigh, fieldAt(p)); return vec3(mix(one.x, one.y, turned) + one.z * breathing, one.z, one.w); }
  vec3 groundWay(vec2 p) { vec4 one = texture2D(landSlope, fieldAt(p)); vec2 way = mix(one.xy, one.zw, turned); return normalize(vec3(-way.x, 1.0, -way.y)); }`;

// A mirror image shows only where the eye looks through the lake
export const THROUGH_LAKE = `
  uniform sampler2D landHigh; vec2 lakePlace(vec2 p) { return (vec2((p.x - ${FIELD.x.toFixed(1)}) / ${FIELD.wide.toFixed(1)}, (p.y - ${FIELD.z.toFixed(1)}) / ${FIELD.deep.toFixed(1)}) * vec2(${(FIELD.columns - 1).toFixed(1)}, ${(FIELD.rows - 1).toFixed(1)}) + 0.5) / vec2(${FIELD.columns.toFixed(1)}, ${FIELD.rows.toFixed(1)}); }
  bool isInLake(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return length(on) < 17.5 && texture2D(landHigh, lakePlace(on)).x < 0.10; }`;

// ---------- the ground ----------
// His name for this song in letters of snow on the hip: where their middle stands and how wide they are
export const NAME = {x: 92, y: 27, wide: 40};
function drawName() {
  const pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024}).getContext("2d");
  Object.assign(pen, {fillStyle: "#fff", textAlign: "center", textBaseline: "middle", font: "800 330px Helvetica, Arial, sans-serif", letterSpacing: "26px"});
  pen.fillText("PJ", 525, 330, 860);
  pen.fillText("ABSI", 525, 690, 860);
  const sheet = new THREE.CanvasTexture(pen.canvas);
  Object.assign(sheet, {anisotropy: 8, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});

  return sheet;
}

export function buildLand(air) {
  const {landHigh, landSlope} = findField(), AROUND = 460, OUT = 250, spot = [], list = [];
  air.landHigh.value = landHigh; air.landSlope.value = landSlope; air.letters.value = drawName();
  for (let out = 0; out <= OUT; out += 1) for (let around = 0; around <= AROUND; around += 1) { const way = around / AROUND * Math.PI * 2, far = 7 + (out / OUT) ** 1.55 * 560; spot.push(Math.sin(way) * far, 0, Math.cos(way) * far); }
  for (let out = 0; out < OUT; out += 1) for (let around = 0; around < AROUND; around += 1) { const at = out * (AROUND + 1) + around; list.push(at, at + AROUND + 1, at + AROUND + 2, at, at + AROUND + 2, at + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${GROUND} uniform float flip; varying vec3 vWorld; void main() { vWorld = vec3(position.x, landAt(position.xz).x * flip, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${GROUND} ${THROUGH_LAKE.replace("uniform sampler2D landHigh;", "")} uniform float flip, named; uniform sampler2D letters; varying vec3 vWorld;
        void main() {
          vec3 at = vWorld * vec3(1.0, flip, 1.0); if (flip < 0.0 ? !isInLake(vWorld) || at.y < 0.0 : (at.y < 0.0 && (length(at.xz) < 20.0 || isInLake(vWorld)))) discard;          // through the lake one would see the outside of his hand from behind
          vec2 p = at.xz; vec3 land = landAt(p), n = groundWay(p), eye = cameraPosition * vec3(1.0, flip, 1.0), view = normalize(eye - at); float away = length(eye - at), near_ = smoothstep(60.0, 12.0, away), middle = smoothstep(260.0, 60.0, away);
          // small folds that the shape itself does not have; on steep rock they run down with the water
          float e = 0.35, big = fbm2(p * 0.30 + at.y * 0.12); vec2 fold = vec2(fbm2((p + vec2(e, 0.0)) * 0.30 + at.y * 0.12) - big, fbm2((p + vec2(0.0, e)) * 0.30 + at.y * 0.12) - big) / e; n = normalize(n - vec3(fold.x, 0.0, fold.y) * 1.5 * middle * smoothstep(1.0, 14.0, at.y));
          // measured along the slope and up it, or everything on steep rock is drawn out into streaks
          // The slopes look at the eye, so height and depth are taken against each other: added up, they would cancel out on just these slopes
          vec2 q3 = vec2(p.x + p.y * 0.35, at.y * 1.15 - p.y * 0.6); float steep = 1.0 - n.y, large = noise2(p * 0.055 + 3.0), small = noise2(q3 * 0.9), fine = noise2(q3 * 7.0), pixel = length(fwidth(q3));
          // rough rock and tussocks: gullies, ledges and stones, each size only as long as the picture can show it
          float tall = smoothstep(2.0, 10.0, at.y), rough = 1.5 * (fbm2(q3 * vec2(0.34, 0.16) + 40.0) - 0.5) + 0.62 * (noise2(q3 * vec2(1.3, 0.8) + 11.0) - 0.5) * smoothstep(1.4, 0.3, pixel) + 0.30 * (noise2(q3 * 3.1 + 5.0) - 0.5) * smoothstep(0.5, 0.12, pixel) + 0.12 * (noise2(q3 * 8.0) - 0.5) * smoothstep(0.2, 0.05, pixel);
          { vec3 px = dFdx(at), py = dFdy(at), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1), high_ = rough * 1.5 * tall; if (abs(det) > 1e-9) n = normalize(abs(det) * n - sign(det) * (dFdx(high_) * r1 + dFdy(high_) * r2)); }
          // the alp: short grass in many greens, paler on dry backs, with specks of flowers far away
          float stroke = mix(0.5, noise2(vec2(p.x * 9.0 + small * 2.0, p.y * 3.0)), near_); vec3 alp = mix(vec3(0.12, 0.20, 0.07), vec3(0.42, 0.50, 0.20), stroke * 0.45 + 0.55 * large); alp = mix(alp, vec3(0.52, 0.47, 0.24), 0.45 * smoothstep(0.52, 0.72, fbm2(p * 0.10 + 9.0)));
          vec2 seat = floor(p * 2.6); float which = hash2(seat + 3.0), speck = step(0.90, hash2(seat)) * smoothstep(0.36, 0.20, length(fract(p * 2.6) - 0.5)) * smoothstep(0.50, 0.66, fbm2(p * 0.11 + 5.0)) * smoothstep(16.0, 28.0, away) * smoothstep(120.0, 60.0, away) * (1.0 - snow); alp = mix(alp, which < 0.45 ? vec3(0.24, 0.32, 0.92) : which < 0.8 ? vec3(0.95, 0.95, 0.90) : vec3(0.66, 0.42, 0.86), speck * 0.8);
          // the rock: beds that lie slanting, cracks across them, lichen on it
          float bed = at.y * 0.55 + p.x * 0.16 + 3.0 * noise2(p * 0.05), layer = noise2(vec2(bed * 1.3, large * 4.0)), crack = smoothstep(0.30, 0.0, abs(fract(bed * 0.45 + 0.8 * noise2(p * 0.12)) - 0.5) * 6.0) * smoothstep(0.35, 0.65, noise2(vec2(p.x * 0.14 + bed * 0.6, p.y * 0.14))) * middle; vec3 rock = mix(vec3(0.27, 0.27, 0.29), vec3(0.62, 0.59, 0.55), 0.55 * layer + 0.45 * small) * (0.82 + 0.30 * fine * near_ + 0.10); rock *= 1.0 - 0.42 * crack; rock = mix(rock, vec3(0.56, 0.44, 0.24), 0.40 * smoothstep(0.60, 0.80, noise2(p * 0.7 + 20.0)) * middle);
          float bare = smoothstep(0.26, 0.44, steep + 0.16 * (small - 0.5) + 0.12 * (large - 0.5) + 0.0045 * max(at.y - 26.0, 0.0)); bare *= smoothstep(34.0, 66.0, length(p) + 14.0 * (large - 0.5)); vec3 own = mix(alp * (1.0 - 0.45 * smoothstep(0.15, 0.55, steep)), rock, bare); own = mix(own, vec3(0.055, 0.095, 0.060) * (0.7 + 0.7 * small), smoothstep(0.18, 0.55, land.z) * 0.85);
          // the beds have colours of their own, blue slate and rose stone; grass sits on their ledges, and alpine roses drift over the slopes once the snow has gone
          float awake = 1.0 - snow, kind = smoothstep(0.34, 0.66, noise2(vec2(bed * 0.34, large * 2.0 + p.x * 0.012))), ledge = smoothstep(0.50, 0.64, noise2(vec2(bed * 0.85 + 4.0, p.x * 0.07 + p.y * 0.05))) * awake;
          float thin_ = noise2(vec2(bed * 5.0 + 0.8 * small, p.x * 0.10)); vec3 beds = mix(vec3(0.17, 0.20, 0.27), vec3(0.50, 0.37, 0.32), kind) * (0.45 + 0.65 * layer + 0.35 * thin_) * (1.0 - 0.45 * crack); own = mix(own, beds, bare * 0.55); own = mix(own, alp * 0.80, smoothstep(0.35, 0.65, ledge + 0.7 * (small - 0.5) + 0.5 * (fine - 0.5)) * bare * 0.85);
          // hollows are darker than backs
          own *= mix(1.0, clamp(0.92 + 0.85 * rough, 0.45, 1.35), tall);
          // the roses are many small round bushes, close together in the middle of a drift and single at its edge
          float drift = smoothstep(0.44, 0.66, fbm2(q3 * vec2(0.045, 0.10) + 31.0)) * smoothstep(30.0, 60.0, length(p)) * smoothstep(64.0, 40.0, at.y) * awake, bush = noise2(q3 * 1.5 + 7.0) * 0.65 + 0.35 * noise2(q3 * 4.3 + 2.0), heath = drift * smoothstep(0.78 - 0.42 * drift, 0.90 - 0.42 * drift, bush);
          own = mix(own, mix(vec3(0.10, 0.10, 0.07), vec3(0.62, 0.22, 0.52), smoothstep(0.35, 0.75, noise2(q3 * 5.1) * 0.6 + 0.4 * bush)), heath * 0.80);
          // stones and wet earth at the water
          float shore = smoothstep(0.42, 0.10, at.y + 0.25 * (small - 0.5)) * step(length(p), 24.0);
          if (shore > 0.01) {
            // round stones lie side by side, each with a grey of its own and shade in the gaps
            vec2 bed_ = p * 2.3, cell = floor(bed_); float first = 9.0, second = 9.0, tint = 0.0; vec2 off = vec2(0.0);
            for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 one = cell + vec2(float(i), float(j)), to = one + 0.5 + 0.38 * (vec2(hash2(one), hash2(one + 17.0)) * 2.0 - 1.0) - bed_; float far_ = length(to); if (far_ < first) { second = first; first = far_; tint = hash2(one + 5.0); off = to; } else second = min(second, far_); }
            float round_ = smoothstep(0.02, 0.26, second - first); vec3 stone = mix(vec3(0.24, 0.23, 0.22), vec3(0.62, 0.58, 0.52), tint) * (0.82 + 0.36 * fine) * mix(0.28, 1.0, round_); n = normalize(n - vec3(off.x, 0.0, off.y) * 1.1 * shore); own = mix(own, stone, shore * 0.95);
          } own *= 1.0 - 0.40 * smoothstep(0.28, 0.02, at.y) * step(length(p), 24.0);
          // snow lies where it is flat enough, and goes from below to above
          float level = mix(66.0, -16.0, snow), white = smoothstep(-7.0, 7.0, at.y - level + 20.0 * (fbm2(q3 * 0.12 + 2.0) - 0.5) + 7.0 * (small - 0.5) - 9.0 * rough * tall) * smoothstep(0.66, 0.40, steep + 0.14 * (small - 0.5) + tall * (0.34 * rough + 0.30 * (noise2(q3 * vec2(0.55, 0.34) + 23.0) - 0.5) + 0.16 * (noise2(q3 * 2.3 + 3.0) - 0.5))); vec3 fresh = vec3(0.88, 0.92, 0.98) * (0.94 + 0.08 * fine);
          // near the eye the snow lies in small drifts, with crumbs on them, and the turf looks out where it is thin
          float low_ = (1.0 - tall) * smoothstep(70.0, 25.0, away), thin2 = fbm2(p * 0.62 + 60.0) + 0.16 * (noise2(p * 5.0) - 0.5); white *= 1.0 - 0.88 * low_ * smoothstep(0.53, 0.64, thin2);
          if (low_ * white > 0.01) { float lay_ = 0.55 * fbm2(p * 1.2 + 8.0) + 0.10 * noise2(p * 5.3) + 0.035 * noise2(p * 15.0) * near_ - 0.5 * smoothstep(0.44, 0.60, thin2); vec3 px = dFdx(at), py = dFdy(at), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1); if (abs(det) > 1e-9) n = normalize(abs(det) * n - sign(det) * low_ * 0.8 * (dFdx(lay_) * r1 + dFdy(lay_) * r2)); fresh *= 0.72 + 0.50 * clamp(lay_ + 0.25, 0.0, 1.0); }
          // the letters: snow that has stayed in his name
          vec2 q = vec2(at.x - ${NAME.x.toFixed(1)}, at.y - land.y * breathing - ${NAME.y.toFixed(1)}) / ${NAME.wide.toFixed(1)} + 0.5; float letter = abs(q.x - 0.5) < 0.5 && abs(q.y - 0.5) < 0.5 && n.z > 0.0 ? texture2D(letters, q).a : 0.0; letter = smoothstep(0.42, 0.58, letter + 0.16 * (noise2(p * 1.6 + at.y) - 0.5)); own = mix(own, own * 0.72, named * smoothstep(0.62, 0.20, length(q - 0.5)) * 0.6); white = max(white * (1.0 - 0.7 * named * smoothstep(0.62, 0.40, length(q - 0.5))), letter * named);
          own = mix(own, fresh, white); n = normalize(mix(n, normalize(n + vec3(0.0, 0.8, 0.0)), white * 0.5)); vec3 colour = lightIt(own, n, at) + own * white * skyLow * 0.10; colour += white * near_ * sunColour * sunOn(at) * step(0.985, hash2(floor(p * 9.0))) * pow(max(sin(time * 1.4 + hash2(floor(p * 9.0) + 2.0) * 60.0 + away), 0.0), 8.0) * 1.5; colour += letter * named * (skyLow * 0.16 + sunColour * 0.16 + 0.06);
          gl_FragColor = vec4(intoAir(colour, at), 1.0);        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -6 : 0;

    return mesh;
  });
}

// ---------- the lake in his hand ----------
// The mirrored sky, then the mirror images over it, then a skin of clear water with the stones of the palm below it. `ripple`: small rings from things that fall in
export function buildLake(air) {
  const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", shape = new THREE.CircleGeometry(19, 120).rotateX(-Math.PI / 2), own = {ripple: {value: 0}};
  const SLOPE = `uniform float ripple; float swellAt(vec2 p) { vec2 run = vec2(time * 0.07, time * 0.05); float cell_ = 0.0; for (int one = 0; one < 2; one++) { vec2 q = p * (0.55 + 0.35 * float(one)) + float(one) * 7.3, cell = floor(q); float own_ = hash2(cell), age = fract(time * 0.45 + own_ * 9.0), far = length(fract(q) - 0.5 - 0.22 * (vec2(own_, fract(own_ * 57.0)) - 0.5)); cell_ += sin((far - age * 0.5) * 48.0) * exp(-pow((far - age * 0.45) * 14.0, 2.0)) * (1.0 - age); } return fbm2(p * vec2(0.6, 0.8) + run) * 0.026 * (0.4 + wind) + cell_ * ripple * 0.0035; }
    vec2 slopeAt(vec2 p) { float at = 0.08, here = swellAt(p); return vec2(swellAt(p + vec2(at, 0.0)) - here, swellAt(p + vec2(0.0, at)) - here) / at * mix(1.0, 0.25, smoothstep(12.0, 45.0, length(p - cameraPosition.xz))); }`;
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...air, ...own}, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${SLOPE} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(normalize(vec3(back.x, abs(back.y), back.z)), 0.85), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...air, ...own}, side: THREE.DoubleSide, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${GROUND} ${SLOPE} varying vec3 vWorld;
    vec2 stoneAt(vec2 p) { vec2 cell = floor(p); float near_ = 9.0, next = 9.0, own = 0.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 one = cell + vec2(x, y); float seed = hash2(one), off = length(one + 0.18 + 0.64 * vec2(seed, fract(seed * 57.0)) - p); if (off < near_) { next = near_; near_ = off; own = fract(seed * 13.0); } else next = min(next, off); } return vec2(own, smoothstep(0.02, 0.30, next - near_)); }
    void main() {
      vec2 p = vWorld.xz, slope = slopeAt(p); vec3 look = normalize(vWorld - cameraPosition), n = normalize(vec3(-slope.x, 1.0, -slope.y)); float glance = 0.05 + 0.95 * pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 2.5), deep = clamp(-landAt(p).x / 1.5, 0.0, 1.0);
      // round stones and pale silt; the lines of his palm run through them as darker water
      vec2 q = p + slope * 1.8 + look.xz / max(-look.y, 0.15) * 0.45 * deep, stone = stoneAt(q * 1.9), pebble = stoneAt(q * 5.0 + 9.0); float silt = smoothstep(0.45, 0.62, fbm2(q * 0.35 + 3.0)), line = 0.0;
      line = max(line, smoothstep(0.75, 0.0, abs(length(q - vec2(-11.0, -9.5)) - 11.5 - 0.7 * noise2(q * 0.5)))); line = max(line, smoothstep(0.65, 0.0, abs(q.y + 1.0 - 0.05 * q.x * q.x * 0.35 - 0.8 * noise2(q * 0.4 + 5.0))) * smoothstep(-11.0, -6.0, q.x)); line = max(line, smoothstep(0.60, 0.0, abs(q.y - 5.0 + 0.030 * (q.x - 4.0) * (q.x - 4.0) - 0.8 * noise2(q * 0.4 + 9.0))) * smoothstep(-10.0, -4.0, q.x));
      vec3 bed = mix(mix(vec3(0.34, 0.33, 0.31), vec3(0.70, 0.66, 0.58), stone.x) * (0.45 + 0.55 * stone.y), mix(vec3(0.62, 0.58, 0.48), vec3(0.80, 0.76, 0.66), pebble.x) * (0.72 + 0.28 * pebble.y), silt); bed *= 1.0 - 0.55 * line;
      float web = pow(1.0 - abs(noise2(q * 0.9 + 0.8 * vec2(noise2(q * 0.6 + time * 0.12), noise2(q * 0.6 + 8.0 - time * 0.12))) * 2.0 - 1.0), 4.0); vec3 colour = lightIt(bed, vec3(0.0, 1.0, 0.0), vWorld) * (0.72 + 0.55 * web), water = mix(vec3(0.28, 0.56, 0.58), vec3(0.08, 0.32, 0.42), deep) * (mix(skyLow, skyTop, 0.5) * 0.66 + sunColour * sunOn(vWorld) * 0.35); colour = mix(colour, water, mix(0.12, 0.62, deep));
      vec3 back = reflect(look, n); colour += sunColour * sunOn(vWorld + vec3(0.0, 4.0, 0.0)) * pow(max(dot(back, sunWay), 0.0), 380.0) * 1.4; gl_FragColor = vec4(intoAir(colour, vWorld), clamp(1.0 - glance * 0.95, 0.05, 1.0));
    }`}));
  skin.renderOrder = -3.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return {meshList: [under, wipe, skin], ripple: own.ripple};
}

// ---------- his hair and the grass ----------
// Conifers in layers: `placeList` [{x, z, size, seed}] stand on the ground as it moves. `kind`: "spruce" stays dark; "larch" turns golden in one wave (`gold`), and `setLevels` lets each
// shine with its pitch
export function buildWoods(air, placeList, kind = "spruce") {
  const TIERS = 14, SIDES = 9, spot = [], list = [], levels = new Float32Array(placeList.length);
  for (let tier = 0; tier < TIERS; tier += 1) { const start = spot.length / 3; for (let side = 0; side <= SIDES * 2; side += 1) spot.push(tier, side / SIDES / 2, 1, tier, side / SIDES / 2, 0); for (let side = 0; side < SIDES * 2; side += 1) { const at = start + side * 2; list.push(at, at + 2, at + 1); } }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(placeList.flatMap(({x, z, size, seed}) => [x, z, size, seed])), 4));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(list);
  geometry.instanceCount = placeList.length;
  const isLarch = kind === "larch", meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} ${GROUND} uniform float flip, time, wind, gold; attribute vec4 aPlace; attribute float aLevel; varying vec3 vWorld, vNormal_; varying vec4 vMore; varying float vLevel;
        void main() {
          float seed = aPlace.w, tier = position.x, share = tier / ${TIERS.toFixed(1)}, edge = position.z, round_ = position.y * 6.28318 + seed * 40.0 + tier * 1.3, point = mod(floor(position.y * ${(SIDES * 2).toFixed(1)} + 0.5), 2.0), own = fract(seed * 91.0 + tier * 0.618 + floor(position.y * ${SIDES.toFixed(1)}) * 0.37);
          float wide = ${isLarch ? "0.20" : "0.185"} * (1.0 - share) * (0.75 + 0.35 * fract(seed * 7.0)) + 0.012, r = edge * wide * mix(0.45, 1.12, point) * (0.62 + 0.76 * own), y = 0.08 + 0.92 * (share + (1.0 - edge) * ${isLarch ? "0.11" : "0.13"}) - edge * wide * ${isLarch ? "0.16" : "0.46"} * point * (0.6 + 0.8 * fract(own * 7.3)); vec3 p = vec3(cos(round_) * r, min(y, 1.02), sin(round_) * r), n = normalize(vec3(cos(round_), 0.55, sin(round_)));
          float sway = wind * 0.035 * sin(time * 1.1 + aPlace.x * 0.08 + aPlace.y * 0.05) * y * y; p.x += sway; vec3 foot = vec3(aPlace.x, landAt(aPlace.xy).x - 0.10 * aPlace.z * 0.5, aPlace.y); vWorld = foot + p * aPlace.z; vWorld.y *= flip; vNormal_ = n; vMore = vec4(edge, share, seed, point); vLevel = aLevel; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip, gold; varying vec3 vWorld, vNormal_; varying vec4 vMore; varying float vLevel;
        void main() {
          if (flip < 0.0 ? !isInLake(vWorld) : vWorld.y < 0.0 && isInLake(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_); float grain = noise2(vec2(vMore.x * 9.0, atan(n.x, n.z) * 12.0 + vMore.y * 40.0));
          // twigs, not a skirt of paper: towards its rim every layer falls apart into tufts of needles
          float twig = noise2(vec2(vMore.x * 5.0 + vMore.z * 30.0, atan(n.x, n.z) * 26.0 + vMore.y * 90.0)); if (twig < 1.05 * smoothstep(0.30, 1.05, vMore.x)) discard;
          vec3 own = ${isLarch ? "mix(vec3(0.10, 0.20, 0.08), vec3(0.26, 0.40, 0.16), vMore.x)" : "mix(vec3(0.035, 0.070, 0.045), vec3(0.13, 0.22, 0.12), vMore.x * 0.7 + 0.3 * grain)"} * (0.75 + 0.5 * vMore.z) * (0.75 + 0.45 * grain); vec3 shine = vec3(0.0);
          ${isLarch ? "float late = smoothstep(0.0, 2.6, gold - vMore.z * 1.2 - length(at.xz) * 0.070); own = mix(own, mix(vec3(0.78, 0.42, 0.06), vec3(1.0, 0.76, 0.20), vMore.x * 0.6 + 0.4 * grain) * (0.75 + 0.4 * vMore.z), late); shine = mix(vec3(0.35, 0.55, 0.20), vec3(1.0, 0.66, 0.16), late) * vLevel * (0.20 + 0.45 * vMore.x);" : ""}
          own = mix(own, vec3(0.88, 0.92, 0.98), smoothstep(0.35, 0.75, snow * 1.15 - 0.25 + 0.012 * at.y * snow + 0.35 * (grain - 0.5) + 0.25 * vMore.x - 0.12) * 0.85); own *= 0.55 + 0.45 * vMore.x; gl_FragColor = vec4(intoAir(lightIt(own, n, at) + throughIt(own, n, at) * ${isLarch ? "0.9" : "0.25"} + shine, at), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, setLevels(levelList) { levels.set(levelList); geometry.attributes.aLevel.needsUpdate = true; }};
}

// Short alp grass on the rim, the fingers and the wrist. `keepOut(x, z)`: true where none shall stand
export function buildGrass(air, keepOut = () => false, count = 26000) {
  const random = buildRandom(17), BLADES = 7, spot = [], list = [], placeList = [];
  for (let blade = 0; blade < BLADES; blade += 1) { const start = spot.length / 3; for (let row = 0; row <= 4; row += 1) for (const v of [-1, 1]) spot.push(row / 4, v, blade); for (let row = 0; row < 4; row += 1) { const at = start + row * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); } }
  for (let step = 0; step < count * 6 && placeList.length < count * 4; step += 1) { const way = random() * Math.PI * 2, far = 13 + 36 * random() ** 1.6, x = Math.sin(way) * far, z = Math.cos(way) * far, y = heightAt(x, z); if (y < 0.35 || keepOut(x, z)) continue; placeList.push(x, y - 0.04, z, (0.24 + 0.50 * random() ** 1.6) * soft(0.3, 0.9, y)); }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(placeList), 4));
  geometry.setIndex(list);
  geometry.instanceCount = placeList.length / 4;

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} uniform float flip, wind, time, snow; attribute vec4 aPlace; varying vec3 vWorld, vNormal_; varying vec2 vUp;
        void main() {
          float seed = hash2(aPlace.xz), blade = position.z, turn = blade * 2.4 + seed * 40.0, own = fract(seed * 17.0 + blade * 0.618), high = aPlace.w * (0.6 + 0.7 * own) * (1.0 - 0.45 * snow), u = position.x; vec3 foot = aPlace.xyz, out_ = vec3(cos(turn), 0.0, sin(turn)); float gust = wind * (0.3 + 0.7 * noise2(foot.xz * 0.10 + vec2(-time * 0.7, 0.0))); high *= mix(smoothstep(1.2, 3.4, length(foot.xz - cameraPosition.xz)), 1.0, smoothstep(7.0, 11.0, cameraPosition.y - foot.y));
          vec3 p = foot + out_ * (0.08 * own + 0.5 * high * u * u * (0.4 + own)) + vec3(0.0, high * u * (1.0 - 0.20 * u), 0.0) + vec3(0.35, 0.0, 0.12) * gust * high * u * u; vec3 to = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p)); p += to * position.y * 0.020 * (1.0 + 0.022 * length(cameraPosition - p)) * (1.0 - u * 0.9); vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = normalize(cameraPosition - p + out_ * 2.0 + vec3(0.0, 3.0, 0.0)); vUp = vec2(u, own); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vUp;
        void main() { if (flip < 0.0 && !isInLake(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), own = mix(vec3(0.12, 0.20, 0.07), mix(vec3(0.38, 0.54, 0.20), vec3(0.72, 0.64, 0.36), step(0.72, vUp.y)), vUp.x) * (0.75 + 0.5 * vUp.y) * mix(0.5, 1.0, vUp.x); own = mix(own, vec3(0.80, 0.86, 0.94), smoothstep(0.45, 0.9, snow + 0.4 * (vUp.y - 0.5)) * 0.75 * vUp.x); gl_FragColor = vec4(intoAir(lightIt(own, n, at) + throughIt(own, normalize(cameraPosition - at), at) * 1.1 * vUp.x, at), 1.0); }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
}

// ---------- the birds ----------
// A few mountain birds as dark open wings. `set(list)`: [{x, y, z, yaw, flap, size}]
export function buildBirds(air, count) {
  const spot = [], list = [], place = new Float32Array(count * 4), way = new Float32Array(count * 2);
  // a body like a spindle and two wings of three strips each
  for (let row = 0; row <= 6; row += 1) for (let side = 0; side <= 5; side += 1) spot.push(row / 6, side / 5, 0);
  for (let row = 0; row < 6; row += 1) for (let side = 0; side < 5; side += 1) { const at = row * 6 + side; list.push(at, at + 1, at + 6, at + 1, at + 7, at + 6); }
  for (const side of [-1, 1]) { const start = spot.length / 3; for (let out = 0; out <= 8; out += 1) for (let along = 0; along <= 3; along += 1) spot.push(out / 8, along / 3, side); for (let out = 0; out < 8; out += 1) for (let along = 0; along < 3; along += 1) { const at = start + out * 4 + along; list.push(at, at + 1, at + 4, at + 1, at + 5, at + 4); } }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(place, 4).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("aWay", new THREE.InstancedBufferAttribute(way, 2).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(list);
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aPlace; attribute vec2 aWay; varying vec3 vWorld; varying float vOut;
      void main() {
        vec3 p; if (position.z == 0.0) { float s = position.x, a = position.y * 6.28318, r = 0.075 * pow(max(sin(3.14159 * pow(s, 0.8)), 0.0), 0.7) + 0.02 * s * step(0.8, s); p = vec3(cos(a) * r, sin(a) * r, 0.42 - s * 0.95); vOut = 0.0; }
        else { float s = position.x, along = position.y, lift = sin(aWay.y) * (0.55 * s + 0.35 * s * s) + 0.10 * s, wide = mix(0.30, 0.10, s * s) * (1.0 + 0.25 * sin(s * 26.0) * step(0.85, s) * along); p = vec3(position.z * (0.04 + 0.95 * s * cos(0.5 * sin(aWay.y))), lift * 0.75, 0.16 - 0.10 * s - 0.20 * s * s - along * wide); vOut = s; }
        float c = cos(aWay.x), s_ = sin(aWay.x); p.xz = mat2(c, -s_, s_, c) * p.xz; vWorld = aPlace.xyz + p * aPlace.w; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `${NOISE} ${AIR} varying vec3 vWorld; varying float vOut; void main() { vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (dot(n, cameraPosition - vWorld) < 0.0) n = -n; vec3 own = mix(vec3(0.05, 0.055, 0.075), vec3(0.16, 0.15, 0.17), vOut); gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld) + sunColour * sunOn(vWorld) * 0.05, vWorld), 1.0); }`}));
  mesh.frustumCulled = false;

  return {mesh, set(birdList) { mesh.visible = birdList.length > 0; birdList.forEach(({x, y, z, yaw, flap, size}, number) => { place.set([x, y, z, size], number * 4); way.set([yaw, flap], number * 2); }); geometry.instanceCount = birdList.length; geometry.attributes.aPlace.needsUpdate = true; geometry.attributes.aWay.needsUpdate = true; }};
}
