// What the chess board and its pieces are made of: rust, old paint that chips down to rust, polished marble and its rough
// break, oiled wood and salt. Every picture is painted here from its own numbers, so a seed gives the same surfaces.
import * as THREE from "three";

export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = (s) => s * s * (3 - 2 * s);
// every corner's number is worked out once and kept: the pictures ask for the same corners millions of times
const corners = new Float64Array(4096 * (57 + 131)).fill(-1);
const corner = (n) => (corners[n] < 0 ? (corners[n] = hash(n)) : corners[n]);
// soft noise on a plane that repeats every `period` cells (at most 4096), so a picture wraps without a seam
export const noise = (x, y, period = 4096) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = ease(x - xi), fy = ease(y - yi);
  const at = (i, j) => corner((((i % period) + period) % period) * 57 + (((j % period) + period) % period) * 131);
  const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx, bottom = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
  return top + (bottom - top) * fy;
};
export const fbm = (x, y, period, turns = 4) => {
  let sum = 0, most = 0, high = 1;
  for (let turn = 0; turn < turns; turn += 1) { sum += noise(x * high, y * high, period * high) / high; most += 1 / high; high *= 2; }
  return sum / most;
};

// `paint(u, v)` gives [r, g, b] 0..255 for a place 0..1 of the picture
const painted = (size, paint, colour = true) => {
  const picture = Object.assign(document.createElement("canvas"), {width: size, height: size});
  const pen = picture.getContext("2d"), data = pen.createImageData(size, size);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) data.data.set([...paint(x / size, y / size), 255], (y * size + x) * 4);
  pen.putImageData(data, 0, 0);
  const map = new THREE.CanvasTexture(picture);
  if (colour) map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
};
const blend = (one, two, share) => one.map((value, n) => value + (two[n] - value) * Math.max(0, Math.min(1, share)));

const rustAt = (u, v, seed) => {
  const big = fbm(u * 5 + seed, v * 5, 5), small = fbm(u * 40 + seed, v * 40, 40, 3), run = fbm(u * 30 + seed, v * 3, 30, 3);
  let colour = blend([74, 40, 26], [156, 78, 34], (big - 0.35) * 3);
  colour = blend(colour, [196, 112, 46], (small - 0.6) * 4);
  colour = blend(colour, [42, 30, 28], (0.42 - small) * 4);
  return blend(colour, [32, 22, 18], (run - 0.62) * 3);                        // oil that ran down
};
export const rustMap = (seed = 0) => painted(512, (u, v) => rustAt(u, v, seed));

// a sheet painted long ago: the paint holds in the middle, chips down to rust in patches and at the edges
export const paintMap = (tone, seed = 0) => painted(512, (u, v) => {
  const chip = fbm(u * 9 + seed * 3, v * 9 + seed, 9, 5), edge = Math.min(u, 1 - u, v, 1 - v);
  const bare = chip + Math.max(0, 0.09 - edge) * 3.2;
  const faded = blend(tone, [214, 200, 176], (fbm(u * 3 + seed, v * 3, 3) - 0.45) * 1.6);
  const dirty = blend(faded, [70, 46, 32], (fbm(u * 34, v * 2.5 + seed, 34, 3) - 0.56) * 3.5);
  if (bare > 0.66) return rustAt(u, v, seed);
  return bare > 0.63 ? [208, 190, 160] : dirty;                                 // a bright lip where the paint broke
});

// white stone with grey veins that wander
export const marbleMap = (seed = 0) => painted(768, (u, v) => {
  const warp = fbm(u * 4 + seed, v * 4, 4, 5), more = fbm(u * 9 + seed, v * 9, 9, 4);
  const vein = 1 - Math.abs(Math.sin((u * 2 + v * 3 + warp * 3.2) * Math.PI)), thin = 1 - Math.abs(Math.sin((u * 5 - v * 2 + more * 4) * Math.PI));
  let colour = blend([222, 214, 200], [198, 192, 186], (warp - 0.4) * 2.4);
  colour = blend(colour, [112, 112, 122], Math.max(0, vein - 0.86) * 6);
  colour = blend(colour, [150, 140, 132], Math.max(0, thin - 0.93) * 8);
  return colour;
});

// black squares: planks of oiled wood with coal pressed into their seams
export const woodMap = () => painted(640, (u, v) => {
  const plank = Math.floor(v * 5), along = fbm(u * 3 + plank * 7, v * 40, 3, 4), rings = Math.abs(Math.sin((v * 38 + along * 9) * Math.PI));
  let colour = blend([54, 32, 20], [104, 64, 36], (along - 0.35) * 2.2);
  colour = blend(colour, [30, 19, 14], (rings - 0.7) * 2);
  if (Math.abs(v * 5 - plank - 0.5) > 0.485) colour = [20, 14, 12];
  return blend(colour, [24, 20, 20], (fbm(u * 6, v * 6 + 3, 6) - 0.62) * 5);
});

// white squares: flags of marble with drifts of salt
export const saltMap = () => painted(640, (u, v) => {
  const big = fbm(u * 3 + 11, v * 3, 3, 5), vein = 1 - Math.abs(Math.sin((u * 2 - v + big * 3) * Math.PI));
  let colour = blend([186, 172, 154], [208, 196, 178], (big - 0.4) * 3);
  colour = blend(colour, [128, 118, 114], Math.max(0, vein - 0.9) * 7);
  return blend(colour, [222, 212, 196], (fbm(u * 8, v * 8, 8) - 0.62) * 4);
});

// the plain round the board, light grey so the mood's colour stays: wind drifts, stones and dry cracks
export const groundMap = () => painted(512, (u, v) => {
  const drift = fbm(u * 6, v * 14, 2, 4), coarse = fbm(u * 28, v * 28, 28, 3), crack = Math.abs(fbm(u * 8 + 5, v * 8, 8, 3) - 0.5);
  const tone = 206 + (drift - 0.5) * 120 + (coarse > 0.66 ? -46 : 0) - Math.max(0, 0.014 - crack) * 5200;
  return [tone, tone, tone].map((value) => Math.max(40, Math.min(255, value)));
});

// a soft round shade: black that fades out toward its edge
export const shadeMap = () => {
  const picture = Object.assign(document.createElement("canvas"), {width: 128, height: 128}), pen = picture.getContext("2d");
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, dark] of [[0, 1], [0.45, 0.8], [0.75, 0.28], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${dark})`);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(picture);
};

// the inside of the stone: one light tone with a fine even grain of crystals, and no veins that could read as layers
const grainMap = () => painted(512, (u, v) => {
  const clump = fbm(u * 24, v * 24, 24, 3), fleck = noise(u * 190, v * 190, 190);
  const tone = 214 + (clump - 0.5) * 46 + (fleck > 0.72 ? 24 : fleck < 0.22 ? -34 : 0);
  return [tone, tone - 5, tone - 14];
});

export const buildMaterials = () => {
  const rustMaps = [rustMap(1), rustMap(9)];
  const metal = (map, rough, shine = 0.55, more = {}) => new THREE.MeshStandardMaterial({map, bumpMap: map, bumpScale: 1.6, metalness: shine, roughness: rough, ...more});
  const paints = [[40, 168, 170], [224, 70, 36], [246, 178, 40], [240, 228, 196], [52, 112, 190], [128, 160, 52]].map((tone, n) => metal(paintMap(tone, n + 1), 0.42, 0.28, {side: THREE.DoubleSide, envMapIntensity: 1.5}));
  const marble = marbleMap(3), broken = grainMap();
  return {
    rust: metal(rustMaps[0], 0.62),
    iron: metal(rustMaps[1], 0.45, 0.8, {color: 0x9a918c}),
    paints,
    steel: new THREE.MeshStandardMaterial({color: 0xb9b4ac, metalness: 0.95, roughness: 0.28}),
    brass: new THREE.MeshStandardMaterial({color: 0xc89a4a, metalness: 0.95, roughness: 0.3}),
    rubber: new THREE.MeshStandardMaterial({color: 0x2a2624, metalness: 0.1, roughness: 0.75, bumpMap: rustMaps[1], bumpScale: 1}),
    china: new THREE.MeshPhysicalMaterial({color: 0xd9d2c2, roughness: 0.15, clearcoat: 1}),
    red: new THREE.MeshStandardMaterial({color: 0x9a2a1c, roughness: 0.4, metalness: 0.3}),
    cableList: [0x1c1a1c, 0x8a2416, 0x1e4a6a, 0x9a7418].map((color) => new THREE.MeshPhysicalMaterial({color, roughness: 0.35, clearcoat: 0.8})),
    marble: new THREE.MeshPhysicalMaterial({map: marble, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.18, envMapIntensity: 0.9}),
    broken: new THREE.MeshStandardMaterial({map: broken, bumpMap: broken, bumpScale: 2.2, roughness: 0.97, envMapIntensity: 0.4, side: THREE.DoubleSide, flatShading: true}),
    gold: new THREE.MeshStandardMaterial({color: 0xd6a444, metalness: 1, roughness: 0.22}),
  };
};
