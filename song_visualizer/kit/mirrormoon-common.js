// What every part of the effect `mirrormoon` shares: the nights (the sky, sand and moon of each place and of each world inside a
// mirror), the dunes, the painted moon, the one set of shader values all materials read, and the lens.
import * as THREE from "three";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {REPAIR} from "./stage.js";
import {buildRandom, clamp, smooth} from "./song.js";

export const TAU = Math.PI * 2;
export const MOST_NEAR = 12;

// The worlds inside the mirrors: sky above and at the horizon, sand, moon, the moon's size, how it looks
// kind: 0 full, 1 thin blade, 2 plain, 3 behind clouds, 4 over a sea, 5 with a flock before it
export const WORLDS = [
  {top: 0x0b1c55, hor: 0x6888c8, sand: 0x8fa4d0, moon: 0xf4f6ff, size: 0.105, kind: 0},      // silver
  {top: 0x140c44, hor: 0x7058a8, sand: 0x9a80c0, moon: 0xfff0d8, size: 0.14, kind: 1},       // the blade, violet
  {top: 0x2c0a26, hor: 0xc8586e, sand: 0xc08890, moon: 0xff9478, size: 0.13, kind: 0},       // rose red
  {top: 0x042a38, hor: 0x389c92, sand: 0x70a8a0, moon: 0xc0f4ff, size: 0.11, kind: 3},       // jade, behind clouds
  {top: 0x2c1408, hor: 0xc8843c, sand: 0xc89460, moon: 0xffe4b0, size: 0.25, kind: 2},       // amber, near enough to touch
  {top: 0x041440, hor: 0x2c62b8, sand: 0x5878b8, moon: 0x90c0ff, size: 0.13, kind: 0},       // blue
  {top: 0x061e34, hor: 0x407c94, sand: 0x608898, moon: 0xfff2d8, size: 0.095, kind: 4},      // a sea that is not here
  {top: 0x301440, hor: 0xd8946c, sand: 0xc89078, moon: 0xffdcb8, size: 0.16, kind: 5},       // a flock before it
];

// The places of the song. `dune`: how high the dunes are; `lake`: the ground is wet salt; `warm`: the second light
export const PLACES = {
  // every part is moon silver and blue shade; \`warm\` is the one strange colour that comes from inside the mirrors
  dunes: {top: 0x030a24, hor: 0x274078, sand: 0x6a78a4, moon: 0xeef2ff, key: 0xc8d8ff, warm: 0xff9a40, dune: 1, lake: 0, haze: 0.0032, stars: 1},
  salt: {top: 0x050a26, hor: 0x34467e, sand: 0x9aa4c4, moon: 0xf4f4ff, key: 0xd0d8ff, warm: 0xff4890, dune: 0, lake: 1, haze: 0.0025, stars: 1},
  wood: {top: 0x030c1a, hor: 0x26466a, sand: 0x6c7e9a, moon: 0xe8f6ff, key: 0xc0dcf4, warm: 0x20e098, dune: 0.55, lake: 0, haze: 0.008, stars: 0.8},
  canyon: {top: 0x060920, hor: 0x2e3866, sand: 0x72769a, moon: 0xf4f0ff, key: 0xccd0f4, warm: 0xff4430, dune: 0.25, lake: 0, haze: 0.005, stars: 1},
  storm: {top: 0x0a0c1e, hor: 0x44486a, sand: 0x80809c, moon: 0xf4eee4, key: 0xd4d4ec, warm: 0xffa028, dune: 1.15, lake: 0, haze: 0.011, stars: 0.25},
  clear: {top: 0x040e30, hor: 0x324a88, sand: 0x7c8ab4, moon: 0xf6f6ff, key: 0xd0dcff, warm: 0x8c58ff, dune: 1, lake: 0, haze: 0.0026, stars: 1},
  dawn: {top: 0x10245a, hor: 0xb08890, sand: 0x8c8cae, moon: 0xfff0e8, key: 0xf4ccc0, warm: 0xffc060, dune: 1, lake: 0, haze: 0.0045, stars: 0.2},
};

// the height of the sand, the same here and in the shaders
export function duneAt(x, z, amp = 1, shift = 0) {
  const px = x + shift;
  const a = Math.sin(px * 0.075 + Math.sin(z * 0.056) * 1.6 + z * 0.024);
  const b = Math.sin(z * 0.118 - px * 0.043 + Math.sin(px * 0.067) * 1.3);
  // low round the middle, where the near mirrors stand, and high towards the horizon
  const far = (0.22 + 0.78 * smooth(7, 42, Math.hypot(x, z))) * (1 + smooth(55, 210, Math.hypot(x, z)) * 3.2);
  return (Math.pow(0.5 + 0.5 * a, 2.6) * 4.1 + Math.pow(0.5 + 0.5 * b, 2) * 1.5 - 1.5) * far * amp;
}

// ---- the moon: its ground as heights and greys, lit by a low sun, so every crater has a bright side and a shaded one ----
function paintMoon() {
  const size = 1024;
  const random = buildRandom(97);
  const height = new Float32Array(size * size), albedo = new Float32Array(size * size);
  // smooth noise for the seas and the mottled highlands
  const lattice = Float32Array.from({length: 4096}, () => random());
  const at = (x, y) => lattice[((y & 63) << 6) | (x & 63)];
  const noise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = (x - ix) * (x - ix) * (3 - 2 * (x - ix)), fy = (y - iy) * (y - iy) * (3 - 2 * (y - iy));
    return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
  };
  const rough = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 11, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 7) * 0.15 + noise(x * 9.1, y * 9.1) * 0.08;
  const SEAS = [[360, 330, 165], [575, 285, 115], [645, 455, 135], [335, 560, 105], [500, 420, 110], [765, 385, 62], [425, 700, 85], [250, 420, 90]];
  const seaAt = (x, y) => {
    let inside = 0;
    const bend = (rough(x * 0.018, y * 0.018) - 0.5) * 190;
    for (const [sx, sy, r] of SEAS) inside = Math.max(inside, smooth(1.12, 0.72, (Math.hypot(x - sx, y - sy) + bend) / r));
    return inside;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const sea = seaAt(x, y);
      albedo[y * size + x] = (0.6 + (rough(x * 0.035, y * 0.035) - 0.5) * 0.42) * (1 - sea) + (0.26 + (rough(x * 0.022 + 30, y * 0.022) - 0.5) * 0.2) * sea;
      height[y * size + x] = (rough(x * 0.06, y * 0.06) - 0.5) * 2.2 * (1 - sea * 0.7);
    }
  }
  // from very many small craters to a few large ones: a bowl and a raised rim
  for (const [count, least, most] of [[11000, 1.6, 3.5], [2400, 3.5, 8], [420, 8, 18], [70, 18, 36], [11, 36, 70]]) {
    for (let k = 0; k < count; k += 1) {
      const cx = random() * size, cy = random() * size, r = least + random() * (most - least);
      const sea = seaAt(cx, cy);
      if (sea > 0.5 && random() < 0.65) continue;
      const deep = Math.pow(r, 0.8) * (0.35 + random() * 0.45) * (1 - sea * 0.55);
      const reach = Math.ceil(r * 1.7);
      for (let dy = -reach; dy <= reach; dy += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          const x = Math.floor(cx) + dx, y = Math.floor(cy) + dy;
          if (x < 0 || y < 0 || x >= size || y >= size) continue;
          const far = Math.hypot(dx, dy) / r;
          if (far > 1.7) continue;
          const bowl = far < 1 ? (far * far - 1) * (r > 20 ? Math.min(1, (1 - far) * 2.5 + 0.35) : 1) : 0;
          height[y * size + x] += deep * (bowl + 0.42 * Math.exp(-(((far - 1) / 0.24) ** 2)));
        }
      }
    }
  }
  // the bright streaks that fly from three young craters
  for (const [cx, cy, reach, seed] of [[470, 800, 520, 3], [300, 385, 210, 17], [705, 600, 190, 29]]) {
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const far = Math.hypot(x - cx, y - cy);
        if (far > reach) continue;
        const angle = Math.atan2(y - cy, x - cx);
        // soft and broken, as thrown dust is, never a star of straight lines
        const bent = angle + (noise(x * 0.02 + seed, y * 0.02) - 0.5) * 0.5;
        const ray = Math.pow(noise(Math.cos(bent) * 13 + seed, Math.sin(bent) * 13 + seed), 3) * rough(x * 0.07, y * 0.07) * 2.6;
        albedo[y * size + x] += ray * (1 - far / reach) ** 2 * 0.3 * smooth(14, 60, far) + Math.exp(-((far / 17) ** 2)) * 0.2;
      }
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const here = y * size + x;
      const slope = height[Math.min(size - 1, y + 1) * size + Math.min(size - 1, x + 1)] - height[Math.max(0, y - 1) * size + Math.max(0, x - 1)];
      const light = clamp(1 + slope * 0.2, 0.42, 1.6);
      const grey = clamp(albedo[here] * light * 1.2) * 255;
      image.data.set([grey, grey * 0.985, grey * 0.95, 255], here * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

// ---- the values every material reads ----
export function buildShared() {
  const one = (value) => ({value});
  const colour = () => ({value: new THREE.Color()});
  const worldColours = (key) => ({value: WORLDS.map((world) => new THREE.Color(world[key]))});
  return {
    uTime: one(0), uBeats: one(0), uHit: one(0), uKick: one(0),
    uTop: colour(), uHor: colour(), uSand: colour(), uMoon: colour(), uKey: colour(), uWarm: colour(),
    uMoonDir: {value: new THREE.Vector3(0, 0.3, -1).normalize()}, uMoonSize: one(0.06), uMoonKind: one(2), uStars: one(1),
    uDune: one(1), uShift: one(0), uLake: one(0), uHaze: one(0.003), uMoonMap: one(paintMoon()),
    uWTop: worldColours("top"), uWHor: worldColours("hor"), uWSand: worldColours("sand"), uWMoon: worldColours("moon"),
    uWSize: {value: WORLDS.map((world) => world.size)}, uWKind: {value: WORLDS.map((world) => world.kind)},
    uPortal: {value: new THREE.Vector3()}, uAnchor: {value: new THREE.Vector3(0, 3, 12)}, uWave: one(0.5), uOrigin: {value: new THREE.Vector2()},
    uNear: {value: Array.from({length: MOST_NEAR}, () => new THREE.Vector4())},
    uNearWay: {value: Array.from({length: MOST_NEAR}, () => new THREE.Vector4(0, 0, 1, 1))},
    uNears: one(0), uNext: one(-1),
    uHalo: one(0), uFacet: one(0), uCrack: one(0), uBurst: one(0), uDyed: one(0), uPale: one(0), uCaustic: one(0), uSpots: one(0), uColumn: {value: new THREE.Vector4(0, 0, 0, 0)},
  };
}

export const COMMON_GLSL = `
  uniform float uTime, uBeats, uHit, uKick, uMoonSize, uMoonKind, uStars, uDune, uShift, uLake, uHaze, uHalo, uFacet;
  uniform vec3 uTop, uHor, uSand, uMoon, uKey, uWarm, uMoonDir;
  uniform sampler2D uMoonMap;
  float hash1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y);
  }
  float noise3(vec3 p) {
    float z = floor(p.z), f = fract(p.z);
    f = f * f * (3.0 - 2.0 * f);
    return mix(noise2(p.xy + z * 17.3), noise2(p.xy + (z + 1.0) * 17.3), f);
  }
  float fbm3(vec3 p) { return noise3(p) * 0.55 + noise3(p * 2.1 + 3.7) * 0.3 + noise3(p * 4.3 + 9.1) * 0.15; }
  vec3 rainbow(float share) { return 0.5 + 0.5 * cos(6.2831853 * (share + vec3(0.0, 0.33, 0.67))); }

  float duneH(vec2 p, float shift) {
    float px = p.x + shift;
    float a = sin(px * 0.075 + sin(p.y * 0.056) * 1.6 + p.y * 0.024);
    float b = sin(p.y * 0.118 - px * 0.043 + sin(px * 0.067) * 1.3);
    float far = (0.22 + 0.78 * smoothstep(7.0, 42.0, length(p))) * (1.0 + smoothstep(55.0, 210.0, length(p)) * 3.2);
    return (pow(clamp(0.5 + 0.5 * a, 0.0, 1.0), 2.6) * 4.1 + pow(clamp(0.5 + 0.5 * b, 0.0, 1.0), 2.0) * 1.5 - 1.5) * far * uDune;
  }

  // a night: what one sky, its sand and its moon look like
  struct Night { vec3 top, hor, sand, moon, way; float size, kind, stars, shift; };
  Night hereNight() { return Night(uTop, uHor, uSand, uMoon, uMoonDir, uMoonSize, uMoonKind, uStars, uShift); }

  vec3 moonFace(vec2 q, float kind, vec3 tint) {
    float r2 = dot(q, q);
    vec3 n = vec3(q, sqrt(max(1.0 - r2, 0.0)));
    vec2 uv = q * (0.43 + 0.07 * r2) + 0.5;
    vec3 face = texture2D(uMoonMap, uv).rgb;
    float lit = 0.62 + 0.38 * pow(max(n.z, 0.0), 0.6);
    if (kind > 0.5 && kind < 1.5) lit = smoothstep(-0.04, 0.22, dot(n, normalize(vec3(0.92, 0.25, -0.34)))) * 1.1 + 0.07;
    return (face * 0.95 + face * face * 0.95) * tint * lit;
  }

  // the sky of a night in the direction d; \`fine\` adds what only a near eye sees
  vec3 skyOf(vec3 d, Night n) {
    float up = clamp(d.y, 0.0, 1.0);
    vec3 colour = mix(n.hor, n.top, pow(up, 0.55));
    colour = mix(colour, n.hor * 0.45, smoothstep(0.0, -0.25, d.y));
    float near_ = max(dot(d, n.way), 0.0);
    float cloud = fbm3(d * vec3(3.0, 9.0, 3.0) + vec3(uTime * 0.02, 0.0, n.shift));
    float veil = smoothstep(0.42, 0.85, cloud) * smoothstep(-0.02, 0.12, d.y) * smoothstep(0.75, 0.1, d.y);
    colour = mix(colour, n.hor * 1.25 + n.moon * 0.3 * pow(near_, 8.0), veil * 0.6);
    if (n.stars > 0.0 && d.y > 0.0) {
      vec3 cell = d * 140.0;
      vec3 i = floor(cell);
      float one = hash1(i.xy + i.z * 31.7);
      float star = step(0.985, one) * smoothstep(0.45, 0.1, length(fract(cell) - 0.5));
      colour += vec3(0.8, 0.86, 1.0) * star * n.stars * (0.6 + 1.2 * fract(one * 91.0) + uHit * step(0.993, one)) * (1.0 - veil);
      float way = fbm3(d * 5.0 + 11.0) * smoothstep(0.55, 0.0, abs(dot(d, normalize(vec3(0.6, 0.45, 0.5)))));
      colour += mix(n.hor, vec3(0.5, 0.4, 0.8), 0.5) * smoothstep(0.3, 0.75, way) * 0.3 * n.stars;
    }
    float cosine = dot(d, n.way);
    float away = acos(clamp(cosine, -1.0, 1.0)) / max(n.size, 0.001);
    colour += n.moon * (exp(-max(away - 1.0, 0.0) * 2.4) * 0.3 + exp(-max(away - 1.0, 0.0) * 0.55) * 0.12);
    if (uHalo > 0.0 && away < 3.2) {
      // left by the moon that came down: two rings of small mirrors that turn about it
      vec3 a1 = normalize(cross(n.way, vec3(0.0, 1.0, 0.0)) + 1e-5), a2 = cross(a1, n.way);
      // the ring lies tilted about the moon, and each of its mirrors turns its own way
      vec2 flat_ = vec2(dot(d, a1), dot(d, a2)) / max(n.size, 0.001);
      flat_ = mat2(0.94, -0.34, 0.34, 0.94) * flat_;
      flat_.y *= 3.4;
      float ringFar = length(flat_), at = atan(flat_.y, flat_.x);
      for (int k = 0; k < 2; k++) {
        float f = float(k), ringAt = 1.75 + f * 0.65, count = 44.0 + f * 18.0;
        float turned = (at / 6.2831853 + uBeats * (0.006 - f * 0.011)) * count;
        float one = hash1(vec2(floor(mod(turned, count)), f));
        vec2 q = vec2((fract(turned) - 0.5) * 6.2831853 * ringAt / count / (0.3 + 0.7 * abs(sin(uBeats * 0.3 + one * 9.0))), (ringFar - ringAt) / 1.7) / 0.085;
        float disc = smoothstep(1.0, 0.7, length(q)) * step(0.1, abs(at - 1.5708) + max(away - 1.0, 0.0));
        float glint = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(one * 40.0 + uBeats * 1.6), 4.0);
        vec3 shard = mix(n.moon, rainbow(one + q.y * 0.2), 0.45) * glint + smoothstep(0.55, 1.0, length(q)) * 0.3;
        colour = mix(colour, shard, disc * uHalo * step(0.0, max(-sin(at), away - 1.02)));
      }
    }
    if (n.kind > 3.5 && n.kind < 4.5 && d.y < n.way.y - n.size * 1.25) {
      // a sea under it, with the moon's road on the water
      float depth = n.way.y - n.size * 1.25 - d.y;
      vec2 water = vec2(atan(d.x, -d.z) * 9.0, 1.0 / (depth + 0.03) * 1.6);
      float wave = noise2(water * vec2(3.0, 1.4) + vec2(uTime * 0.5, uTime * 0.9));
      vec3 sea = n.top * 0.6 + n.hor * 0.18 * wave;
      vec2 flat_ = normalize(d.xz + 1e-4), moonFlat = normalize(n.way.xz + 1e-4);
      float road = smoothstep(0.985 - depth * 0.05, 1.0, dot(flat_, moonFlat));
      return sea + n.moon * road * smoothstep(0.55, 0.9, wave) * 1.6;
    }
    if (away < 1.0 && cosine > 0.0) {
      vec3 side = normalize(cross(n.way, vec3(0.0, 1.0, 0.0)) + 1e-5), high = cross(side, n.way);
      vec2 q = vec2(dot(d, side), dot(d, high)) / sin(max(n.size, 0.001));
      float edge = smoothstep(1.0, 0.975, length(q));
      vec3 face = moonFace(q / max(1.0, length(q)), n.kind, n.moon);
      if (n.kind > 0.5 && n.kind < 1.5) face += colour * 0.6;
      // after the splinters, the moon of the sky is made of facets
      if (uFacet > 0.0 && n.kind > 1.5 && n.kind < 2.5) {
        vec2 bent = vec2(q.x, q.y) / (0.55 + 0.45 * sqrt(max(1.0 - dot(q, q), 0.0)));
        vec2 cell = floor(vec2(bent.x + bent.y * 0.5, bent.y) * 11.0);
        float one = hash1(cell);
        face *= mix(1.0, 0.65 + 0.7 * one, uFacet);
        face += n.moon * step(0.93, fract(one * 7.0 + floor(uBeats) * 0.37)) * uFacet * (0.35 + uHit);
      }
      colour = mix(colour, face, edge);
    }
    if (n.kind > 2.5 && n.kind < 3.5) {
      float bank = fbm3(d * vec3(7.0, 20.0, 7.0) + vec3(uTime * 0.12, 0.0, 0.0));
      colour = mix(colour, n.hor * 0.55 + n.moon * 0.4 * exp(-away * 0.8), smoothstep(0.45, 0.68, bank) * smoothstep(3.0, 0.8, away) * 0.92);
    }
    if (n.kind > 4.5) {
      vec3 side = normalize(cross(n.way, vec3(0.0, 1.0, 0.0)) + 1e-5), high = cross(side, n.way);
      vec2 q = vec2(dot(d, side), dot(d, high)) / n.size;
      if (cosine > 0.0 && dot(q, q) < 6.0) {
        float dark = 0.0;
        for (int k = 0; k < 9; k++) {
          float f = float(k);
          vec2 at = vec2(mod(uTime * 0.22 + f * 0.37, 3.6) - 1.8, 0.55 * sin(f * 2.3) + 0.06 * sin(uTime * 2.0 + f));
          vec2 v = (q - at) / (0.16 + 0.05 * sin(f * 5.0));
          float flap = sin(uTime * 7.0 + f * 1.7) * 0.55;
          float wing = abs(v.y - abs(v.x) * flap + v.x * v.x * 0.22) - 0.17 * (1.0 - abs(v.x));
          float body = length((v - vec2(0.12, 0.0)) * vec2(1.6, 3.2)) - 0.45;
          dark = max(dark, max(smoothstep(0.07, -0.02, wing) * step(abs(v.x), 1.0), smoothstep(0.08, -0.02, body)));
        }
        colour = mix(colour, n.top * 0.3, dark);
      }
    }
    return colour;
  }

  // the night as a polished thing mirrors it: the sky, a bright seam at the horizon, the dunes under it, the moon and a warm light
  vec3 envNight(vec3 d) {
    float round_ = atan(d.x, d.z);
    float line = 0.05 * sin(round_ * 5.0 + d.x * 3.0) + 0.03 * sin(round_ * 11.0);
    vec3 sky = mix(uHor * 1.7 + 0.04, uTop * 2.2, pow(clamp((d.y - line) * 1.6, 0.0, 1.0), 0.5));
    float cloud = noise3(d * vec3(3.0, 8.0, 3.0));
    sky += uKey * smoothstep(0.55, 0.85, cloud) * 0.16;
    float ripple = 0.5 + 0.5 * sin(d.x * 9.0 / (0.12 - min(d.y - line, 0.0)) + sin(round_ * 3.0) * 4.0);
    vec3 land = uSand * (uHor * 0.45 + uKey * (0.06 + 0.22 * ripple * smoothstep(-0.6, -0.05, d.y))) * smoothstep(-0.9, -0.0, d.y - line + 0.25);
    vec3 colour = d.y > line ? sky : land + uTop * 0.7;
    float near_ = max(dot(d, normalize(vec3(-0.6, 0.55, 0.45))), 0.0);
    colour += uKey * (pow(near_, 90.0) * 3.0 + pow(near_, 8.0) * 0.35);
    // a broad bright part of the sky behind the eye, so polished things facing it are not black
    colour += (uHor * 1.6 + uKey * 0.3) * smoothstep(0.2, 0.95, d.z) * smoothstep(0.75, 0.0, abs(d.y - 0.3 - 0.12 * sin(d.x * 7.0)));
    colour += uKey * pow(max(dot(d, normalize(vec3(0.75, 0.2, -0.6))), 0.0), 30.0) * 0.9;
    colour += uWarm * pow(max(dot(d, normalize(vec3(0.7, -0.1, 0.7))), 0.0), 7.0) * 0.45;
    return colour;
  }

  // the sand's colour at a point: moonlight on one side of each dune, the blue of the sky on the other, ripples near by
  vec3 sandAt(vec3 p, Night n, float dist) {
    float e = 0.5;
    float h = duneH(p.xz, n.shift);
    vec3 normal = normalize(vec3(h - duneH(p.xz + vec2(e, 0.0), n.shift), e, h - duneH(p.xz + vec2(0.0, e), n.shift)));
    float fade = exp(-dist * 0.045);
    float bend = noise2(p.xz * 0.23) * 5.0;
    float ripple = cos((p.x * 0.55 + p.z * 1.0) * 5.2 + bend * 2.2);
    normal = normalize(normal + vec3(0.55, 0.0, 1.0) * ripple * 0.2 * fade);
    vec3 light = normalize(vec3(-0.75, 0.38, -0.3));
    float sun = max(dot(normal, light), 0.0);
    vec3 base = n.sand * (0.9 + 0.2 * noise2(p.xz * 0.11)) * (1.0 + (noise2(p.xz * 23.0) - 0.5) * 0.3 * exp(-dist * 0.12));
    // the steep shaded face of a dune is deep blue, the face the moon sees is pale
    float lee = smoothstep(0.02, 0.42, sun);
    vec3 colour = base * (n.top * 2.0 + n.hor * 0.2 + uKey * (lee * 0.55 + sun * 0.75));
    colour += uWarm * base * max(dot(normal, normalize(vec3(0.8, 0.25, 0.4))), 0.0) * 0.12;
    vec2 cell = floor(p.xz * 9.0);
    colour += n.moon * step(0.993, hash1(cell)) * step(0.6, fract(hash1(cell + 7.0) + uBeats * 0.25)) * fade * 0.8;
    return colour;
  }
`;

// ---- the lens ----
const LENS = {
  uniforms: {tDiffuse: {value: null}, uTime: {value: 0}, uSplit: {value: 0}, uDim: {value: 0}, uSwirl: {value: 0}},
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uSplit, uDim, uSwirl; varying vec2 vUv;
    float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 away = vUv - 0.5;
      float round_ = uSwirl * exp(-dot(away, away) * 6.0);
      vec2 uv = 0.5 + mat2(cos(round_), sin(round_), -sin(round_), cos(round_)) * away;
      vec2 shift = away * min(uSplit, 1.0) * 0.012;
      vec3 colour = vec3(texture2D(tDiffuse, uv + shift).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - shift).b);
      vec3 deep = clamp(colour, 0.0, 1.0);
      deep = deep * deep * (3.0 - 2.0 * deep);
      colour = mix(colour, deep, 0.18);
      colour = mix(vec3(dot(colour, vec3(0.3, 0.59, 0.11))), colour, 1.12);
      colour *= 1.0 - 0.4 * dot(away, away);
      colour += (chance(gl_FragCoord.xy + fract(uTime * 13.0) * 91.0) - 0.5) * 0.016;
      gl_FragColor = vec4(colour * (1.0 - uDim), 1.0);
    }`,
};

export function buildPipeline(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(size, 0.36, 0.5, 0.9);
  const lens = new ShaderPass(LENS);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(REPAIR));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(lens);

  return {bloom, render(t, {split = 0, dim = 0, swirl = 0} = {}) {
    lens.uniforms.uTime.value = t;
    lens.uniforms.uSplit.value = split;
    lens.uniforms.uDim.value = clamp(dim);
    lens.uniforms.uSwirl.value = swirl;
    composer.render();
  }};
}
