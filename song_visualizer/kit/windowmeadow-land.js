// The land of Glass Butterflies: a summer meadow under high white clouds, a round floor of old tiles with a skin of rain on it, and old coloured windows that stand alone in the grass.
// The sun stands behind them. `sunAt` follows its light from any point back through the windows, so that grass, tiles, flowers and wings all wear the colours of the panes.
import * as THREE from "three";
import {buildRandom} from "./song.js";

export const FLOOR = 13.0;                  // how far the tiles run from the middle; the height of the water on them is 0
const FRAME = 0.46, CELL = [512, 1024];     // the stone round the glass in metres, and the size of one window's picture

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// ---------- the windows ----------
// `x`, `z`: where one stands, `turn`: the way its face looks, `wide`, `high`: the glass in metres, `sill`: the height at which it begins, `shape`: "arch", "point" or "wheel"
export const WINDOW_LIST = [
  {x: -17.5, z: -8.5, turn: 0.72, wide: 4.6, high: 9.4, sill: 1.5, shape: "arch", colours: [0xe8a21c, 0xf2c84a, 0xd8562a, 0x2f8f8a, 0xf6e3a2]},
  {x: -9.6, z: -15.6, turn: 0.36, wide: 4.4, high: 11.2, sill: 1.5, shape: "point", colours: [0x1f4fc4, 0x3f8ae0, 0x17a3a8, 0x8ed4e6, 0xf0c95a]},
  {x: 0.4, z: -18.6, turn: 0, wide: 9.2, high: 9.2, sill: 2.2, shape: "wheel", colours: [0xc92f56, 0xe86a3a, 0xf4bd3c, 0x2a62c8, 0x2ea37a, 0x8a4fc4]},
  {x: 10.4, z: -15.2, turn: -0.38, wide: 4.4, high: 11.2, sill: 1.5, shape: "point", colours: [0x23955a, 0x7cc24a, 0xe8d54a, 0x1c8f9c, 0xd8f0a8]},
  {x: 18.0, z: -8.0, turn: -0.74, wide: 4.6, high: 9.4, sill: 1.5, shape: "arch", colours: [0x7a3fc0, 0xc05cc8, 0xe87aa0, 0x3c5ad0, 0xf6c9a0]},
];
const COUNT = WINDOW_LIST.length, REACH = [11.0, 13.6];          // the metres one picture spans: across, and up from the ground

// How far a point of the window's plane lies inside its outline, in metres. `x` from the middle, `y` from the sill
function insideOf({wide, high, shape}, x, y) {
  const half = wide / 2;
  if (shape === "wheel") return half - Math.hypot(x, y - high / 2);
  if (shape === "arch") return y < high - half ? Math.min(half - Math.abs(x), y) : half - Math.hypot(x, y - high + half);
  const bow = wide * 1.12, foot = high - Math.sqrt(bow * bow - (bow - half) ** 2);

  return y < foot ? Math.min(half - Math.abs(x), y) : bow - Math.hypot(Math.abs(x) + bow - half, y - foot);
}

// The middle points of the panes. A wheel has rings of petals, a tall window a rose at its top and rows of leaves that climb below it
function listSeeds({wide, high, shape}, random) {
  const seedList = [], half = wide / 2, ringRound = (x, y, ringList) => { for (const [far, count, shift] of ringList) for (let number = 0; number < count; number += 1) { const way = (number + shift) / count * Math.PI * 2; seedList.push([x + Math.sin(way) * far, y + Math.cos(way) * far, far]); } };
  if (shape === "wheel") { ringRound(0, high / 2, [[0, 1, 0], [0.95, 8, 0], [1.85, 8, 0.5], [2.75, 16, 0], [3.55, 16, 0.5], [4.30, 32, 0]]); return seedList; }
  const heart = high - half * (shape === "arch" ? 1 : 1.55);
  ringRound(0, heart, [[0, 1, 0], [0.80, 7, 0], [1.62, 12, 0.5]]);
  for (let y = 0.25, row = 0; y < heart - 1.9; row += 1, y += 0.74) for (let col = 0; col < 5; col += 1) {
    const x = (col - 2 + (row % 2 ? 0.5 : 0)) * wide / 4.6; if (Math.abs(x) < half) seedList.push([x + 0.10 * (random() - 0.5), y + 0.34 * Math.cos(x * 1.9) + 0.10 * (random() - 0.5), 0]);
  }
  for (const side of [-1, 1]) for (let number = 0; number < 5; number += 1) seedList.push([side * (half - 0.25), heart - 1.2 + number * 0.95, 0]);

  return seedList.filter(([x, y]) => insideOf({wide, high, shape}, x, y) > 0.08);
}

// Draws all windows into two pictures: what light each point lets through (stone and lead none, open air all), and at which share of `gone` its pane has flown (1: never).
// Returns {glass, order, paneList: [{x, y, z, window, turn, colour, size, order}]}
function drawWindows() {
  const [WIDE, HIGH] = CELL, random = buildRandom(41), glass = new Uint8Array(WIDE * COUNT * HIGH * 4), order = new Uint8Array(WIDE * COUNT * HIGH * 4), paneList = [];
  WINDOW_LIST.forEach((window_, place) => {
    const seedList = listSeeds(window_, random), {sill, colours, turn} = window_, toneList = seedList.map(([x, y, far], number) => {
      const tone = new THREE.Color(colours[(window_.shape === "wheel" ? Math.round(far * 1.15) + (number % 2) * 2 : Math.floor(random() * colours.length)) % colours.length]);
      return tone.offsetHSL((random() - 0.5) * 0.025, 0, (random() - 0.5) * 0.09);
    }), ranks = seedList.map((_, number) => [random(), number]).sort((one, two) => one[0] - two[0]).map(([, number]) => number), rankOf = new Map(ranks.map((number, rank) => [number, (rank + 1) / (seedList.length + 1)]));
    const areas = seedList.map(() => 0);
    for (let row = 0; row < HIGH; row += 1) for (let col = 0; col < WIDE; col += 1) {
      const x = ((col + 0.5) / WIDE - 0.5) * REACH[0], up = (row + 0.5) / HIGH * REACH[1], y = up - sill, inside = insideOf(window_, x, y), at = (row * WIDE * COUNT + place * WIDE + col) * 4;
      let colour = [255, 255, 255], when = 255;
      if (inside < 0) { const isStone = inside > -FRAME || (up < sill && Math.abs(x) < (window_.shape === "wheel" ? 2.3 : window_.wide / 2 + 0.7)); if (isStone) colour = [0, 0, 0]; }
      else {
        let first = 1e9, second = 1e9, nearest = 0;
        for (let number = 0; number < seedList.length; number += 1) { const far = Math.hypot(seedList[number][0] - x, seedList[number][1] - y); if (far < first) { second = first; first = far; nearest = number; } else if (far < second) second = far; }
        areas[nearest] += 1;
        if (second - first < 0.085 || inside < 0.05) colour = [0, 0, 0];
        else { const tone = toneList[nearest], streak = 0.90 + 0.16 * Math.sin(x * 5 + Math.sin(y * 3 + nearest) * 1.4 + nearest); colour = [tone.r, tone.g, tone.b].map((one) => Math.min(255, 255 * Math.pow(one, 1 / 2.2) * streak)); when = Math.round(rankOf.get(nearest) * 250); }
      }
      glass.set([...colour, 255], at);
      order.set([when, when, inside < 0 ? 0 : 255, 255], at);
    }
    seedList.forEach(([x, y], number) => paneList.push({x: window_.x + Math.cos(turn) * x, y: sill + y, z: window_.z - Math.sin(turn) * x, window: place, turn, colour: toneList[number], order: rankOf.get(number), size: Math.sqrt(areas[number] * REACH[0] * REACH[1] / WIDE / HIGH / Math.PI)}));
  });
  const [glassSheet, orderSheet] = [glass, order].map((data) => new THREE.DataTexture(data, WIDE * COUNT, HIGH));
  Object.assign(glassSheet, {minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true});
  Object.assign(orderSheet, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true});

  return {glassSheet, orderSheet, glass, order, paneList};
}

// `airAt`: the sky in a direction; `glassAt`: what a window lets through; `sunAt`: the sunlight that arrives at a point; `lightIt` lights a surface; `intoAir` lays the haze of the distance over it
export const AIR = `
  uniform vec3 skyTop, skyLow, mistColour, sunColour, cloudColour, sunWay; uniform float time, beat, murk, clouds, thrown; uniform sampler2D glassSheet, orderSheet; uniform vec4 windows[${COUNT}]; uniform float gone[${COUNT}];
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.62, h)); float toSun = max(dot(w, sunWay), 0.0);
    // high white clouds, lit from behind, grey underneath
    vec2 on = w.xz / (h + 0.16) * 0.55 + vec2(time * 0.010, 0.0); float heap = fbm2(on * 1.3 + 4.0) * 0.72 + fbm2(on * 4.1 + 1.0) * 0.28, cloud = smoothstep(0.62 - 0.34 * clouds, 0.80 - 0.26 * clouds, heap) * smoothstep(0.015, 0.14, h), deep = smoothstep(0.0, 0.10, fbm2(on * 1.3 + 4.0 + sunWay.xz * 0.10) - heap * 0.80 + 0.03);
    colour += sunColour * (0.55 * pow(toSun, 900.0) * 6.0 + 0.30 * pow(toSun, 60.0) + 0.16 * pow(toSun, 8.0)) * (1.0 - 0.8 * clouds) * fine;
    colour = mix(colour, mix(cloudColour * 0.70, cloudColour + sunColour * 0.25 * pow(toSun, 6.0), deep), cloud * 0.88);
    // rows of wooded hills, each paler than the one before it
    for (int row = 0; row < 4; row++) {
      float r = float(3 - row), ridge = 0.026 * r - 0.004 + (0.030 + 0.010 * r) * fbm2(vec2(round_ * (3.2 - r * 0.4) + r * 13.0, r * 7.0)) + (0.0045 - 0.001 * r) * noise2(vec2(round_ * (90.0 - r * 12.0), r * 3.0));
      vec3 wood = mix(vec3(0.10, 0.20, 0.10), vec3(0.24, 0.36, 0.16), fbm2(vec2(round_ * 22.0, w.y * 70.0 + r))) * (skyLow * 0.55 + sunColour * 0.45 * (1.0 - 0.7 * clouds));
      colour = mix(colour, mix(wood, mistColour, 0.12 + r * 0.20), smoothstep(ridge + 0.0014, ridge - 0.0014, w.y));
    }
    return mix(colour, vec3(0.30, 0.42, 0.18) * (skyLow * 0.5 + sunColour * 0.4 * (1.0 - 0.7 * clouds)), smoothstep(0.004, -0.02, w.y) * 0.9);
  }
  // the light that a window lets through at a point of its own plane: \`at\` across and up, both in metres
  vec3 glassAt(int number, vec2 at) {
    vec2 uv = vec2(at.x / ${REACH[0].toFixed(1)} + 0.5, at.y / ${REACH[1].toFixed(1)}); if (uv.x < 0.004 || uv.x > 0.996 || uv.y < 0.0 || uv.y > 0.996) return vec3(1.0);
    uv.x = (uv.x + float(number)) / ${COUNT.toFixed(1)}; vec3 through = texture2D(glassSheet, uv).rgb; float when = texture2D(orderSheet, uv).r; if (through.r + through.g + through.b < 2.99) through = max(min(pow(through, vec3(1.7)) * 1.55, vec3(0.98)), 0.0); return when < 0.99 && when * 1.02 < gone[number] ? vec3(1.0) : through;
  }
  // over zero inside the glass of a window, under zero on its stone: the blue part of the order sheet
  float isOpen(int number, vec2 at) { vec2 uv = vec2((at.x / ${REACH[0].toFixed(1)} + 0.5 + float(number)) / ${COUNT.toFixed(1)}, at.y / ${REACH[1].toFixed(1)}); return texture2D(orderSheet, uv).b - 0.5; }
  vec3 sunAt(vec3 world) {
    vec3 light = vec3(1.0);
    for (int number = 0; number < ${COUNT}; number++) {
      vec4 one = windows[number]; vec3 face = vec3(sin(one.z), 0.0, cos(one.z)); float away = dot(vec3(one.x, 0.0, one.y) - world, face) / dot(sunWay, face); if (away < 0.02) continue;
      vec3 hit = world + sunWay * away; vec2 at = vec2(dot(hit - vec3(one.x, 0.0, one.y), vec3(cos(one.z), 0.0, -sin(one.z))), hit.y);
      // where most panes have flown, the thin lead alone throws only a faint shadow: a dark net would look like cracks on a petal
      if (abs(at.x) > 5.4 || at.y < 0.0 || at.y > 13.5) continue;
      // the sun is no point: the farther a window stands from what it lights, the softer the edges of its shadow. Without this the shadow shows the squares of the sheet
      float wide = 0.012 + 0.0055 * away, faint = 0.72 * smoothstep(0.3, 0.8, gone[number]); vec3 through = vec3(0.0);
      for (int tap = 0; tap < 6; tap++) { float turn = float(tap) * 2.399 + 0.4; vec2 there = at + vec2(cos(turn), sin(turn)) * wide * sqrt((float(tap) + 0.5) / 6.0); through += max(glassAt(number, there), vec3(faint * smoothstep(-0.3, 0.3, isOpen(number, there)))); }
      light *= through / 6.0;
    }
    return sunColour * mix(vec3(0.35), light, thrown) * (1.0 - 0.80 * clouds);
  }
  vec3 lightIt(vec3 own, vec3 n, vec3 sun) { return own * (mix(skyLow, skyTop, 0.25) * (0.30 + 0.16 * n.y) + vec3(0.10, 0.09, 0.05) * (1.0 - clouds) + sun * (0.30 + 1.75 * max(dot(n, sunWay), 0.0))); }
  vec3 intoAir(vec3 colour, vec3 world) { float away = length(world - cameraPosition); return clamp(mix(mix(skyLow, mistColour, 0.7), colour, exp(-away * murk)), 0.0, 4.0); }`;

// A mirror image shows only where the eye looks through the wet floor, whose edge is broken
export const THROUGH_FLOOR = `
  float edgeAt(float way) { return ${FLOOR.toFixed(1)} + 0.55 * sin(way * 3.0 + 1.0) + 0.40 * sin(way * 7.0 + 0.4) + 0.22 * sin(way * 17.0); }
  bool isInFloor(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return length(on) < edgeAt(atan(on.x, on.y)) + 0.05; }`;
const edgeOf = (way) => FLOOR + 0.55 * Math.sin(way * 3 + 1) + 0.40 * Math.sin(way * 7 + 0.4) + 0.22 * Math.sin(way * 17);
const soft = (low, high, value) => { const share = Math.min(1, Math.max(0, (value - low) / (high - low))); return share * share * (3 - 2 * share); };
export function meadowAt(x, z) {
  const far = Math.hypot(x, z), edge = edgeOf(Math.atan2(x, z));

  return 0.10 * soft(edge - 0.1, edge + 0.8, far) + soft(edge, edge + 14, far) * (0.45 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) + 0.35) + soft(30, 160, far) * 3.5 * (1 + Math.sin(x * 0.021 + 2) * Math.cos(z * 0.017));
}

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value}), {glassSheet, orderSheet, glass, order, paneList} = drawWindows(), gone = Array(COUNT).fill(0);
  const air = {time: number(0), beat: number(0), murk: number(0.0022), clouds: number(0.2), thrown: number(1), rose: number(0), rain: number(0), skyTop: colour(0x2f78c8), skyLow: colour(0xa9d0ea), mistColour: colour(0xc6dcea), sunColour: colour(0xfff0cf), cloudColour: colour(0xffffff),
    sunWay: {value: new THREE.Vector3(0.16, 0.42, -0.89).normalize()}, glassSheet: {value: glassSheet}, orderSheet: {value: orderSheet}, windows: {value: WINDOW_LIST.map(({x, z, turn}) => new THREE.Vector4(x, z, turn, 0))}, gone: {value: gone}};
  // The same light for the numbers of the program: what arrives round the point (x, y, z), as [red, green, blue], the mean of a few points beside it
  function castOn(x, y, z, wide = 1.1) {
    const sum = [0, 0, 0], way = air.sunWay.value, MOST = 14;
    for (let one = 0; one < MOST; one += 1) {
      const p = [x + Math.sin(one * 2.4) * wide * Math.sqrt(one / MOST), y + (one / MOST - 0.5) * wide * 2.6, z], light = [1, 1, 1];
      WINDOW_LIST.forEach((window_, place) => {
        const s = Math.sin(window_.turn), c = Math.cos(window_.turn), away = ((window_.x - p[0]) * s + (window_.z - p[2]) * c) / (way.x * s + way.z * c); if (away < 0.02) return;
        const hx = p[0] + way.x * away - window_.x, hy = p[1] + way.y * away, hz = p[2] + way.z * away - window_.z, u = (hx * c - hz * s) / REACH[0] + 0.5, v = hy / REACH[1]; if (u < 0 || u >= 1 || v < 0 || v >= 1) return;
        const at = (Math.floor(v * CELL[1]) * CELL[0] * COUNT + place * CELL[0] + Math.floor(u * CELL[0])) * 4, when = order[at] / 255; if (when < 0.99 && when * 1.02 < gone[place]) return;
        for (let part = 0; part < 3; part += 1) light[part] *= Math.min(1, (glass[at + part] / 255) ** 1.7 * 1.55);
      });
      for (let part = 0; part < 3; part += 1) sum[part] += light[part] / MOST;
    }

    return sum;
  }

  return {uniforms: air, paneList, castOn};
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

// The wet floor: the mirrored sky, the mirror images over it, and then the tiles with their skin of rain. `rose` turns the tiles into one great round window, seen from above
export function buildFloor(air) {
  const shape = new THREE.CircleGeometry(FLOOR + 2.0, 160).rotateX(-Math.PI / 2);
  const RIPPLE = `float swell(vec2 p) { return fbm2(p * 0.9 + vec2(time * 0.05, time * 0.04)) * 0.5; }
    // rings of falling drops, where it rains
    float drops(vec2 p) { float sum = 0.0; for (int one = 0; one < 3; one++) { vec2 q = p * (1.1 + 0.5 * float(one)) + float(one) * 7.3, cell = floor(q); float own = hash2(cell), age = fract(time * 0.8 + own * 9.0), far = length(fract(q) - 0.5 - 0.22 * (vec2(own, fract(own * 57.0)) - 0.5)); sum += sin((far - age * 0.5) * 60.0) * exp(-pow((far - age * 0.45) * 16.0, 2.0)) * (1.0 - age); } return sum * rain; }
    vec2 slopeAt(vec2 p) { float here = swell(p) + drops(p) * 0.05; return vec2(swell(p + vec2(0.05, 0.0)) + drops(p + vec2(0.05, 0.0)) * 0.05 - here, swell(p + vec2(0.0, 0.05)) + drops(p + vec2(0.0, 0.05)) * 0.05 - here) / 0.05 * 0.05; }`;
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} uniform float rain; ${RIPPLE} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(vec3(back.x, abs(back.y), back.z), 0.6), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float rain, rose; ${RIPPLE} varying vec3 vWorld;
    // old tiles: squares set on their corner, a small dark one at each crossing, worn and stained
    vec4 tileAt(vec2 p) {
      vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p / 0.92, cell = floor(q), in_ = abs(fract(q) - 0.5); float own = hash2(cell), corner = step(0.80, in_.x + in_.y), joint = smoothstep(0.468, 0.488, max(in_.x, in_.y)) * (1.0 - corner);
      float flower = smoothstep(0.03, 0.0, abs(length(in_) - 0.24 - 0.07 * cos(atan(in_.y, in_.x) * 4.0))); vec3 cream = mix(vec3(0.62, 0.55, 0.44), vec3(0.74, 0.69, 0.58), own), tone = mix(cream, vec3(0.36, 0.46, 0.50), 0.55 * flower * step(0.45, fract(own * 7.0)));
      tone = mix(tone, vec3(0.20, 0.26, 0.30), corner); tone *= 0.80 + 0.30 * fbm2(p * 2.3); tone = mix(tone, vec3(0.16, 0.18, 0.11), joint * 0.85); return vec4(tone, joint);
    }
    // one great round window on the ground, ring by ring
    vec4 roseAt(vec2 p) {
      float far = length(p) / 11.6, way = atan(p.x, -p.y) / 6.28318; if (far > 1.0) return vec4(0.0);
      float ring = floor(far * 6.0), in_ = fract(far * 6.0), count = ring < 1.0 ? 8.0 : ring < 2.0 ? 8.0 : ring < 4.0 ? 16.0 : 32.0, turn = way * count + 0.5 * mod(ring, 2.0), one = floor(turn), across = abs(fract(turn) - 0.5) * 2.0, bow = 1.0 - 0.55 * pow(across, 2.2);
      float lead = max(smoothstep(0.90, 0.97, across), max(smoothstep(0.93, 0.98, in_), smoothstep(0.05, 0.02, abs(in_ - bow)))), own = hash2(vec2(ring, mod(one, count) * 1.0)); vec3 colour = ring < 1.0 ? vec3(1.0, 0.72, 0.16) : mod(ring, 3.0) < 1.0 ? vec3(0.10, 0.30, 0.95) : mod(ring, 3.0) < 2.0 ? vec3(0.92, 0.12, 0.26) : vec3(0.06, 0.62, 0.46);
      if (in_ > bow) colour = mix(vec3(0.98, 0.66, 0.12), vec3(0.52, 0.22, 0.86), step(0.5, own)); colour = mix(colour, colour.brg, 0.16 * (own - 0.3)); return vec4(colour * (0.80 + 0.35 * noise2(p * 3.0)), lead);
    }
    void main() {
      vec2 p = vWorld.xz; float shore = length(p) - edgeAt(atan(p.x, p.y)); if (shore > 0.0) discard;
      vec3 look = normalize(vWorld - cameraPosition); vec4 tile = tileAt(p); vec2 slope = slopeAt(p); vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)); float glance = 0.05 + 0.95 * pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 3.4);
      vec3 sun = sunAt(vWorld + vec3(slope.x, 0.0, slope.y) * 0.6), colour = lightIt(tile.rgb * 0.92, vec3(0.0, 1.0, 0.0), sun) + sun * 0.10;
      vec4 pane = roseAt(p); float here = rose * step(length(p) / 11.6, 1.0) * smoothstep(0.0, 0.25, rose * 1.25 - length(p) / 11.6); colour = mix(colour, pane.a > 0.5 ? vec3(0.05) : pane.rgb * (1.25 + 0.45 * beat), here);
      // the sun itself in the water
      vec3 back = reflect(look, n); colour += sunColour * pow(max(dot(back, sunWay), 0.0), 500.0) * 1.6 * (1.0 - clouds) * dot(sun, vec3(0.33));
      gl_FragColor = vec4(intoAir(colour, vWorld), clamp(1.0 - glance * 0.92 * (1.0 - 0.6 * here), 0.10, 1.0));
    }`}));
  skin.renderOrder = -3.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return [under, wipe, skin];
}

// The ground under the grass, from the edge of the tiles to the hills
export function buildMeadow(air) {
  const AROUND = 240, OUT = 90, spot = [], list = [];
  for (let out = 0; out <= OUT; out += 1) for (let around = 0; around <= AROUND; around += 1) { const way = around / AROUND * Math.PI * 2, far = 11.4 + (out / OUT) ** 2.2 * 520; spot.push(Math.sin(way) * far, meadowAt(Math.sin(way) * far, Math.cos(way) * far), Math.cos(way) * far); }
  for (let out = 0; out < OUT; out += 1) for (let around = 0; around < AROUND; around += 1) { const at = out * (AROUND + 1) + around; list.push(at, at + AROUND + 1, at + AROUND + 2, at, at + AROUND + 2, at + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vWorld, vNormal_; void main() { vWorld = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} varying vec3 vWorld, vNormal_;
      void main() {
        vec2 p = vWorld.xz; float far = length(p), shore = far - edgeAt(atan(p.x, p.y)); if (shore < 0.0) discard;
        float wind = noise2(p * 0.12 + vec2(time * 0.25, 0.0)), stroke = noise2(vec2(p.x * 9.0 + wind * 2.0, p.y * 2.4)) * 0.6 + 0.4 * noise2(p * 14.0), patch_ = fbm2(p * 0.10), gust = smoothstep(0.35, 0.8, noise2(p * vec2(0.05, 0.02) + vec2(time * 0.10, 0.0)));
        vec3 grass = mix(vec3(0.07, 0.13, 0.04), vec3(0.32, 0.46, 0.14), stroke * (0.5 + 0.5 * patch_)) + vec3(0.05, 0.06, 0.02) * gust;
        // small white, yellow and blue flowers far away are only specks of colour
        float speck = step(0.90, hash2(floor(p * 5.0))) * smoothstep(0.30, 0.16, length(fract(p * 5.0) - 0.5)) * smoothstep(0.5, 0.75, fbm2(p * 0.16 + 5.0)) * smoothstep(16.0, 26.0, far) * smoothstep(9.0, 22.0, length(vWorld - cameraPosition)); float which = hash2(floor(p * 5.0) + 3.0); grass = mix(grass, which < 0.4 ? vec3(0.95, 0.94, 0.86) : which < 0.75 ? vec3(0.95, 0.78, 0.18) : vec3(0.42, 0.50, 0.92), speck * 0.75);
        gl_FragColor = vec4(intoAir(lightIt(grass, normalize(vNormal_ * sign(vNormal_.y + 0.0001)), sunAt(vWorld)), vWorld), 1.0);
      }`}));
  mesh.frustumCulled = false;

  return mesh;
}

// Blades of grass near the floor, each with the light that falls on its place. `bladeList`: [{x, z, high, seed}]
export function buildGrass(air, bladeList) {
  const STEPS = 4, spot = [], list = [], geometry = new THREE.InstancedBufferGeometry();
  for (let step = 0; step <= STEPS; step += 1) spot.push(-1, step / STEPS, 0, 1, step / STEPS, 0);
  for (let step = 0; step < STEPS; step += 1) { const at = step * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(bladeList.flatMap(({x, z}) => [x, meadowAt(x, z) - 0.05, z])), 3));
  geometry.setAttribute("aMore", new THREE.InstancedBufferAttribute(new Float32Array(bladeList.flatMap(({high, seed}) => [high, seed])), 2));
  geometry.instanceCount = bladeList.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide,
    vertexShader: `${NOISE} ${AIR} attribute vec3 aPlace; attribute vec2 aMore; varying vec3 vWorld, vSun; varying float vUp, vSeed;
      void main() {
        float seed = aMore.y, high = aMore.x, u = position.y, way = seed * 43.98, wind = noise2(aPlace.xz * 0.12 + vec2(time * 0.25, 0.0)) - 0.35 + 0.12 * sin(time * 1.7 + seed * 40.0); vec2 lean = vec2(sin(way), cos(way)) * 0.35 * high + vec2(1.0, 0.25) * wind * high * 0.8;
        vWorld = aPlace + vec3(lean.x * u * u, high * u * (1.0 - 0.18 * u), lean.y * u * u) + vec3(cos(way), 0.0, -sin(way)) * position.x * 0.034 * (1.0 - u * 0.92); vUp = u; vSeed = seed; vSun = sunAt(vWorld);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `${NOISE} ${AIR} varying vec3 vWorld, vSun; varying float vUp, vSeed;
      void main() { vec3 own = mix(vec3(0.05, 0.10, 0.03), mix(vec3(0.30, 0.47, 0.13), vec3(0.46, 0.52, 0.20), vSeed), vUp); gl_FragColor = vec4(intoAir(lightIt(own, vec3(0.0, 1.0, 0.0), vSun) + own * vSun * 0.55 * vUp, vWorld), 1.0); }`}));
  mesh.frustumCulled = false;

  return mesh;
}

// Small wild flowers over the grass, each a head of petals that looks half to the sky and half to us. `flowerList`: [{x, z, high, size, seed, colour}], `colour` a THREE.Color
export function buildWildFlowers(air, flowerList) {
  const geometry = new THREE.InstancedBufferGeometry(), add = (name, size, values) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), size));
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  add("aPlace", 3, flowerList.flatMap(({x, z, high}) => [x, meadowAt(x, z) + high, z]));
  add("aMore", 2, flowerList.flatMap(({size, seed}) => [size, seed]));
  add("aColour", 3, flowerList.flatMap(({colour}) => [colour.r, colour.g, colour.b]));
  geometry.instanceCount = flowerList.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide,
    vertexShader: `${NOISE} ${AIR} attribute vec3 aPlace, aColour; attribute vec2 aMore; varying vec3 vWorld, vSun, vColour; varying vec2 vAt; varying float vSeed;
      void main() {
        float seed = aMore.y, wind = noise2(aPlace.xz * 0.12 + vec2(time * 0.25, 0.0)) - 0.35 + 0.12 * sin(time * 1.7 + seed * 40.0); vec3 middle = aPlace + vec3(wind * 0.45, -0.05 * abs(wind), wind * 0.12), toEye = normalize(cameraPosition - middle);
        vec3 face = normalize(toEye * 0.55 + vec3(1.5 * (fract(seed * 97.0) - 0.5), 0.80, 1.5 * (fract(seed * 173.0) - 0.5))), side = normalize(cross(vec3(0.0, 1.0, 0.0), face)), up = cross(face, side); vWorld = middle + (side * position.x + up * position.y) * aMore.x;
        vAt = position.xy; vSeed = seed; vColour = aColour; vSun = sunAt(middle); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `${NOISE} ${AIR} varying vec3 vWorld, vSun, vColour; varying vec2 vAt; varying float vSeed;
      void main() {
        float a = atan(vAt.x, vAt.y) + vSeed * 6.28318, far = length(vAt), count = vSeed < 0.35 ? 4.0 : vSeed < 0.7 ? 6.0 : 13.0, petal = pow(abs(cos(a * count * 0.5)), 0.45), edge = 0.52 + 0.46 * petal; if (far > edge) discard;
        float heart = smoothstep(0.30, 0.22, far), fold = 0.62 + 0.38 * petal; vec3 own = vColour * mix(0.45, 1.20, smoothstep(0.1, 0.95, far)) * fold * (0.80 + 0.35 * (vAt.y * 0.5 + 0.5)) * (0.88 + 0.24 * noise2(vec2(a * 9.0, far * 2.0))); own = mix(own, count > 12.0 ? vec3(0.95, 0.66, 0.10) : vColour * 0.18 + vec3(0.05, 0.04, 0.02), heart);
        gl_FragColor = vec4(intoAir(lightIt(own, vec3(0.0, 1.0, 0.0), vSun) + own * vSun * 0.45, vWorld), 1.0);
      }`}));
  mesh.frustumCulled = false;

  return mesh;
}

// ---------- stone and glass ----------
// The line round a window's glass, from the left foot over the top to the right foot (a wheel: once round), as [x, y] from the sill
function outlineOf(window_) {
  const {wide, high, shape} = window_, half = wide / 2, line = [], STEPS = 72;
  if (shape === "wheel") { for (let step = 0; step <= STEPS; step += 1) { const way = step / STEPS * Math.PI * 2 + Math.PI; line.push([Math.sin(way) * half, high / 2 + Math.cos(way) * half]); } return line; }
  const top = shape === "arch" ? high - half : high - Math.sqrt((wide * 1.12) ** 2 - (wide * 1.12 - half) ** 2);
  for (let step = 0; step <= 12; step += 1) line.push([-half, top * step / 12]);
  for (let step = 1; step < STEPS; step += 1) {
    const share = step / STEPS, x = -half * Math.cos(share * Math.PI); let low = top, up = high; for (let turn = 0; turn < 22; turn += 1) { const mid = (low + up) / 2; if (insideOf(window_, x, mid) > 0) low = mid; else up = mid; }
    line.push([x, low]);
  }
  for (let step = 12; step >= 0; step -= 1) line.push([half, top * step / 12]);

  return line;
}

export function buildWindows(air) {
  const spot = [], normal = [], more = [], list = [];
  const addWorld = ({x, z, turn}, [ax, ay, az], [nx, ny, nz], kind) => { const c = Math.cos(turn), s = Math.sin(turn); spot.push(x + ax * c + az * s, ay, z - ax * s + az * c); normal.push(nx * c + nz * s, ny, -nx * s + nz * c); more.push(ax, ay, kind); return spot.length / 3 - 1; };
  const addBox = (window_, [x0, x1], [y0, y1], [z0, z1], kind) => {
    for (const [n, corners] of [[[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]], [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]], [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]], [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]]]) {
      const [a, b, c, d] = corners.map((corner) => addWorld(window_, corner, n, kind)); list.push(a, b, c, a, c, d);
    }
  };
  // the stone's cut from the glass outward: a step, a round, a flat face, seen from both sides
  const CUT = [[0, 0.10], [0.06, 0.20], [0.15, 0.24], [0.17, 0.33], [FRAME - 0.05, 0.33], [FRAME, 0.27], [FRAME, -0.27], [FRAME - 0.05, -0.33], [0.17, -0.33], [0.15, -0.24], [0.06, -0.20], [0, -0.10], [0, 0.10]];
  for (const window_ of WINDOW_LIST) {
    const line = outlineOf(window_), {sill, wide, shape} = window_, sideList = line.map(([x, y], place) => {
      const isWheel = shape === "wheel", before = line[place - 1] ?? (isWheel ? line.at(-2) : line[place]), after = line[place + 1] ?? (isWheel ? line[1] : line[place]), dx = after[0] - before[0], dy = after[1] - before[1], long = Math.hypot(dx, dy) || 1;
      return [-dy / long, dx / long];
    });
    for (let edge = 0; edge < CUT.length - 1; edge += 1) {
      const [o0, d0] = CUT[edge], [o1, d1] = CUT[edge + 1], long = Math.hypot(o1 - o0, d1 - d0), no = (d1 - d0) / long, nd = (o0 - o1) / long, start = spot.length / 3;
      line.forEach(([x, y], place) => { const [sx, sy] = sideList[place]; for (const [o, d] of [[o0, d0], [o1, d1]]) addWorld(window_, [x + sx * o, sill + y + sy * o, d], [sx * no, sy * no, nd], 0); });
      for (let place = 0; place < line.length - 1; place += 1) { const at = start + place * 2; list.push(at, at + 1, at + 3, at, at + 3, at + 2); }
    }
    // the sill, and under it a low wall of blocks
    if (shape === "wheel") { addBox(window_, [-2.6, 2.6], [1.62, 1.90], [-0.75, 0.75], 0); addBox(window_, [-2.3, 2.3], [-0.6, 1.62], [-0.58, 0.58], 1); addBox(window_, [-1.5, 1.5], [1.90, 2.35], [-0.45, 0.45], 0); }
    else { addBox(window_, [-wide / 2 - 0.85, wide / 2 + 0.85], [sill - 0.26, sill], [-0.55, 0.55], 0); addBox(window_, [-wide / 2 - 0.65, wide / 2 + 0.65], [-0.6, sill - 0.26], [-0.44, 0.44], 1); }
  }
  const stone = new THREE.BufferGeometry();
  for (const [name, values] of [["position", spot], ["normal", normal], ["aMore", more]]) stone.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  stone.setIndex(list);
  const meshList = [];
  for (const flip of [1, -1]) {
    const HIDE = flip < 0 ? "if (!isInFloor(vWorld)) discard;" : "";
    const stoneMesh = new THREE.Mesh(stone, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip; attribute vec3 aMore; varying vec3 vWorld, vNormal_, vMore; void main() { vWorld = position * vec3(1.0, flip, 1.0); vNormal_ = normal; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_, vMore;
        void main() {
          ${HIDE} vec3 at = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n;
          vec2 p = vMore.xy; float grain = noise2(p * 26.0) * 0.4 + fbm2(p * 5.0) * 0.6, joint = 0.0;
          if (vMore.z > 0.5) { vec2 q = p / vec2(1.05, 0.44); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 in_ = abs(fract(q) - 0.5); joint = smoothstep(0.455, 0.49, max(in_.x, in_.y * 0.97)); grain += 0.25 * (hash2(floor(q)) - 0.5); }
          vec3 own = mix(vec3(0.42, 0.38, 0.31), vec3(0.74, 0.69, 0.58), grain) * (1.0 - 0.55 * joint), moss = vec3(0.20, 0.28, 0.09); own = mix(own, moss * (0.6 + 0.7 * grain), smoothstep(0.52, 0.70, fbm2(p * 2.1 + 3.0) + 0.22 * smoothstep(1.4, 0.0, at.y) + 0.10 * n.y));
          gl_FragColor = vec4(intoAir(lightIt(own, n, sunAt(at + n * 0.05)) + own * skyLow * 0.10, vWorld), 1.0);
        }`}));
    // the glass: one sheet in each window. The sky and the sun shine through it, the lead is dark, and a pane that has flown leaves a hole
    const glassSpot = [], glassMore = [], glassList = [];
    WINDOW_LIST.forEach(({x, z, turn, wide, high, sill}, place) => { const start = glassSpot.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const across = u * wide / 2; glassSpot.push(x + across * Math.cos(turn), sill + v * high, z - across * Math.sin(turn)); glassMore.push(across, sill + v * high, place); } glassList.push(start, start + 1, start + 2, start, start + 2, start + 3); });
    const glass = new THREE.BufferGeometry(); glass.setAttribute("position", new THREE.Float32BufferAttribute(glassSpot, 3)); glass.setAttribute("aMore", new THREE.Float32BufferAttribute(glassMore, 3)); glass.setIndex(glassList);
    const glassMesh = new THREE.Mesh(glass, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip; attribute vec3 aMore; varying vec3 vWorld, vMore; void main() { vWorld = position * vec3(1.0, flip, 1.0); vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vMore;
        void main() {
          ${HIDE} int number = int(vMore.z + 0.5); vec2 at = vMore.xy; vec3 through = glassAt(number, at); if (through.r + through.g + through.b > 2.97) discard;
          vec4 one = windows[number]; vec3 face = vec3(sin(one.z), 0.0, cos(one.z)), side = vec3(cos(one.z), 0.0, -sin(one.z)), look = normalize(vWorld * vec3(1.0, flip, 1.0) - cameraPosition * vec3(1.0, flip, 1.0));
          // hand-made glass: a slow wave and small bubbles bend what one sees through it
          vec2 wave = vec2(fbm2(at * 2.3) - 0.5, fbm2(at * 2.3 + 9.0) - 0.5); float bubble = smoothstep(0.10, 0.03, length(fract(at * 6.0) - 0.5 - 0.3 * (vec2(hash2(floor(at * 6.0)), hash2(floor(at * 6.0) + 5.0)) - 0.5))) * step(0.86, hash2(floor(at * 6.0) + 2.0));
          vec3 bent = normalize(look + (side * wave.x + vec3(0.0, wave.y, 0.0)) * 0.35), behind = airAt(vec3(bent.x, abs(bent.y) * 0.8 + 0.10, bent.z), 0.0); float toSun = max(dot(bent, sunWay), 0.0), lead = 1.0 - smoothstep(0.012, 0.05, max(through.r, max(through.g, through.b)));
          vec3 colour = min(through, vec3(1.0)) * (behind * 0.72 + sunColour * (0.30 + 0.42 * pow(toSun, 6.0)) * (1.0 - 0.75 * clouds)) * (1.0 + 0.22 * bubble + 0.14 * beat);
          vec3 n = normalize(face * sign(-dot(face, look)) + side * wave.x * 0.25 + vec3(0.0, wave.y * 0.25, 0.0)), back = reflect(look, n); colour += airAt(vec3(back.x, abs(back.y), back.z), 0.0) * 0.07;
          colour = mix(colour, vec3(0.050, 0.052, 0.058) + skyLow * 0.10 * noise2(at * 30.0), lead); gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    stoneMesh.frustumCulled = glassMesh.frustumCulled = false;
    stoneMesh.renderOrder = glassMesh.renderOrder = flip < 0 ? -6 : -1;
    meshList.push(stoneMesh, glassMesh);
  }
  // the artist's name, cut into the low wall under the round window and laid out in old gold
  const pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 256}).getContext("2d");
  pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "600 150px Georgia, serif"; pen.letterSpacing = "26px";
  pen.fillText("PJ ABSI", 525, 134);
  const letters = new THREE.CanvasTexture(pen.canvas), {x, z, turn} = WINDOW_LIST[2];
  letters.anisotropy = 8;
  const name = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.ShaderMaterial({uniforms: {...air, letters: {value: letters}}, vertexShader: "varying vec2 vAt; varying vec3 vWorld; void main() { vAt = uv; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} uniform sampler2D letters; varying vec2 vAt; varying vec3 vWorld;
      void main() { float here = texture2D(letters, vAt).a, above = texture2D(letters, vAt + vec2(0.0025, 0.010)).a; if (here < 0.35) discard; vec3 own = mix(vec3(0.70, 0.50, 0.18), vec3(0.95, 0.78, 0.38), noise2(vAt * vec2(90.0, 26.0))) * mix(1.0, 0.45, step(above, 0.35)); gl_FragColor = vec4(intoAir(own * (skyLow * 0.55 + 0.25), vWorld), 1.0); }`}));
  name.position.set(x + Math.sin(turn) * 0.595, 0.86, z + Math.cos(turn) * 0.595);
  name.rotation.y = turn;
  meshList.push(name);

  return meshList;
}
