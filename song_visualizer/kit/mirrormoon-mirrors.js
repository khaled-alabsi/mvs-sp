// The mirrors: thousands of them, one shape of mirror per mesh. Each has a moulding of hammered silver, grey driftwood or worn
// old gold, a thick glass with a rainbow in its cut edge and spots where the silver is gone, and a back. A glass that faces the eye
// shows a world of its own, sky, dunes and its own moon, which slides as the eye moves; a glass turned away shows the true sand and
// sky beside it.
import * as THREE from "three";
import {COMMON_GLSL, MOST_NEAR, TAU} from "./mirrormoon-common.js";

export const SHAPES = {round: 0, tall: 1, shard: 2, scallop: 3};
export const FRAMES = {silver: 0, wood: 1, gold: 2, bare: 3};

// the outline of a shape: a point for a share of the way round, inside a box of -1 to 1
function outline(shape, share) {
  const angle = share * TAU;
  const c = Math.cos(angle), s = Math.sin(angle);
  if (shape === SHAPES.round) return [c, s];
  if (shape === SHAPES.scallop) {
    const r = 0.965 + 0.035 * Math.abs(Math.sin(angle * 6));
    return [c * r, s * r];
  }
  if (shape === SHAPES.tall) {
    const power = 0.36;
    return [Math.sign(c) * Math.pow(Math.abs(c), power), Math.sign(s) * Math.pow(Math.abs(s), power)];
  }
  const corner = [[0.15, 1], [-0.72, 0.62], [-0.98, -0.2], [-0.45, -0.95], [0.55, -0.85], [1, 0.05], [0.7, 0.7]];
  const at = share * corner.length;
  const n = Math.floor(at) % corner.length, part = at - Math.floor(at);
  const [a, b] = [corner[n], corner[(n + 1) % corner.length]];
  return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
}

const MOULD = 0.23;                                 // how wide a moulding is, in half widths
// the moulding's height across it, 0 at the glass and 1 outside: a bead, a groove, a full round, a groove, an outer lip
const mouldHeight = (u) => 0.035 + 0.085 * Math.pow(Math.sin(Math.PI * (0.06 + u * 0.9)), 0.7) - 0.045 * Math.exp(-(((u - 0.24) / 0.055) ** 2))
  - 0.035 * Math.exp(-(((u - 0.77) / 0.055) ** 2));

// one mirror: aPart says glass 0, frame 1, back 2; aLocal is the place on the face; aRing how far across the moulding
function buildMirrorGeometry(shape, round, steps) {
  const placeList = [], partList = [], localList = [], normalList = [], ringList = [], indexList = [];
  const push = (x, y, z, nx, ny, nz, part, lx, ly, u) => {
    placeList.push(x, y, z);
    normalList.push(nx, ny, nz);
    partList.push(part);
    localList.push(lx, ly);
    ringList.push(u);
    return partList.length - 1;
  };
  const strip = (first, second) => {
    for (let k = 0; k < round; k += 1) indexList.push(first[k], second[k], first[k + 1], first[k + 1], second[k], second[k + 1]);
  };
  const ring = (grow, z, part, normal, u = 0) => {
    const made = [];
    for (let k = 0; k <= round; k += 1) {
      const [x, y] = outline(shape, k / round);
      const long = Math.hypot(x, y) || 1;
      const [nx, ny, nz] = normal(x / long, y / long);
      made.push(push(x * grow, y * grow, z, nx, ny, nz, part, x, y, u));
    }
    return made;
  };
  // glass, its rim at z 0.035
  const middle = push(0, 0, 0.035, 0, 0, 1, 0, 0, 0, 0);
  const rim = ring(1, 0.035, 0, () => [0, 0, 1]);
  for (let k = 0; k < round; k += 1) indexList.push(middle, rim[k], rim[k + 1]);
  let before = null;
  for (let n = 0; n <= steps + 2; n += 1) {
    const back = n > steps;
    const u = back ? 1 : n / steps;
    const grow = back ? [0.98 + MOULD, 1.0][n - steps - 1] : 0.99 + u * MOULD;
    const z = back ? [-0.11, -0.085][n - steps - 1] : mouldHeight(u);
    const rise = back ? 0 : (mouldHeight(Math.min(1, u + 0.02)) - mouldHeight(Math.max(0, u - 0.02))) / (0.04 * MOULD);
    const long = Math.hypot(rise, 1);
    const made = ring(grow, z, 1, (x, y) => (back ? [x * 0.6, y * 0.6, -0.8] : [-x * rise / long, -y * rise / long, 1 / long]), back ? 2 : u);
    if (before) strip(before, made);
    before = made;
  }
  const backMiddle = push(0, 0, -0.085, 0, 0, -1, 2, 0, 0, 1);
  const backRim = ring(1.0, -0.085, 2, () => [0, 0, -1], 1);
  for (let k = 0; k < round; k += 1) indexList.push(backMiddle, backRim[k + 1], backRim[k]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normalList, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(partList, 1));
  geometry.setAttribute("aLocal", new THREE.Float32BufferAttribute(localList, 2));
  geometry.setAttribute("aRing", new THREE.Float32BufferAttribute(ringList, 1));
  geometry.setIndex(indexList);
  return geometry;
}

// the name, scratched with a needle: each stroke of each letter drawn by hand, thin, a little off, more than once
function paintName() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  let state = 5;
  const chance = () => ((state = (state * 16807) % 2147483647) / 2147483647);
  // strokes on a grid 4 wide and 6 high
  const LETTERS = {
    P: [[[0, 6], [0, 0]], [[0, 0], [2.6, 0], [3.8, 0.7], [3.8, 2.3], [2.6, 3.1], [0, 3.1]]],
    J: [[[1, 0], [4, 0]], [[3, 0], [3, 4.6], [2.2, 5.9], [0.9, 5.9], [0.1, 4.7]]],
    A: [[[0, 6], [2, 0], [4, 6]], [[0.8, 3.8], [3.2, 3.8]]],
    B: [[[0, 6], [0, 0]], [[0, 0], [2.6, 0], [3.5, 0.8], [3.4, 2.2], [2.5, 2.9], [0, 2.9]], [[2.5, 2.9], [3.9, 3.8], [3.9, 5.1], [2.8, 6], [0, 6]]],
    S: [[[3.8, 0.8], [2.7, 0], [1.1, 0], [0.1, 0.9], [0.2, 2.2], [1.4, 2.9], [2.8, 3.2], [3.9, 4], [3.9, 5.2], [2.8, 6], [1.1, 6], [0, 5.1]]],
    I: [[[2, 0], [2, 6]], [[1, 0], [3, 0]], [[1, 6], [3, 6]]],
  };
  const unit = 24;
  let left = 82;
  for (const letter of "PJ ABSI") {
    if (letter === " ") {
      left += unit * 3;
      continue;
    }
    const lean = (chance() - 0.5) * 0.1, drop = (chance() - 0.5) * 9;
    for (const stroke of LETTERS[letter]) {
      for (let pass = 0; pass < 3; pass += 1) {
        pen.strokeStyle = `rgba(255,255,255,${pass ? 0.45 : 0.95})`;
        pen.lineWidth = pass ? 3 : 8.5;
        pen.beginPath();
        stroke.forEach(([x, y], k) => {
          const px = left + x * unit - (y - 3) * unit * lean + (chance() - 0.5) * (pass ? 16 : 10);
          const py = 56 + y * unit + drop + (chance() - 0.5) * (pass ? 16 : 10);
          if (k) pen.lineTo(px, py);
          else pen.moveTo(px, py);
        });
        pen.stroke();
      }
    }
    left += unit * 5.6;
  }
  // the old scratches of a long life, fainter than the name
  for (let k = 0; k < 90; k += 1) {
    const x = chance() * 1024, y = chance() * 256, long = 6 + chance() * 46, angle = -0.7 + (chance() - 0.5) * 0.7;
    pen.strokeStyle = `rgba(255,255,255,${0.08 + chance() * 0.2})`;
    pen.lineWidth = 0.8 + chance();
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    pen.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

const VERTEX = `
  attribute float aPart, aRing; attribute vec2 aLocal;
  attribute vec4 aPlace, aTurn, aInfo;
  uniform float uBeats, uWave, uBurst;
  uniform vec2 uOrigin;
  varying vec3 vAt, vNormal_, vFace, vCentre, vSide, vHigh;
  varying vec2 vLocal, vHalf;
  varying float vPart, vGlint, vRing;
  varying vec4 vInfo;
  mat3 turnY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
  mat3 turnX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
  mat3 turnZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
  float bend(float a, float seed) { return sin(a * 3.0 + seed * 11.0) * 0.5 + sin(a * 7.0 + seed * 23.0) * 0.3 + sin(a * 17.0 + seed * 5.0) * 0.2; }
  void main() {
    float yaw = aTurn.x;
    // the wave: each beat a front of turning mirrors runs out over the field
    float free = step(0.5, aInfo.w) * step(aInfo.w, 1.5);
    float phase = uBeats * 0.5 - length(aPlace.xz - uOrigin) / 22.0;
    float odd = mod(floor(phase), 2.0);
    float go = smoothstep(0.0, 0.3, fract(phase));
    yaw += free * uWave * (mix(odd, 1.0 - odd, go) - 0.5);
    vGlint = free * exp(-fract(phase) * 7.0) * min(uWave * 2.0, 1.0);
    mat3 turn = turnY(yaw) * turnX(aTurn.y) * turnZ(aTurn.z);
    float wide = aPlace.w, high = aTurn.w;
    // splinters have taken the mirrors the burst has reached
    float there = 1.0 - step(length(aPlace.xz - uOrigin), uBurst) * free;
    float thick = min(wide, high);
    float kind = mod(aInfo.y, 4.0);
    vec3 local = position * vec3(wide, high, thick);
    vec3 shade = normal / vec3(wide, high, thick) * thick;
    if (aPart > 0.5) {
      // a moulding keeps its width round a long mirror; a piece without a frame has only its cut edge
      vec2 out_ = position.xy - aLocal;
      float z = local.z;
      if (kind > 2.5) { out_ *= 0.25; z *= 0.3; }
      else if (kind > 0.5 && kind < 1.5 && aPart < 1.5) {
        // driftwood is a flat weathered board, its outer edge broken and uneven
        float a = atan(aLocal.y, aLocal.x);
        out_ *= 1.0 + (bend(a, aInfo.z) * 0.25 + bend(a * 4.0, aInfo.z + 0.7) * 0.2) * aRing;
        if (aRing > 0.01 && aRing < 0.93 && z > 0.0) {
          z = thick * (0.09 + bend(a * 2.0, aInfo.z + 0.4) * 0.012 - aRing * aRing * 0.03);
          shade = vec3(0.0, 0.0, 1.0);
        }
      }
      local = vec3(aLocal * vec2(wide, high) + out_ * thick, z);
    }
    vec3 at = turn * (local * there) + aPlace.xyz;
    vAt = at;
    vNormal_ = turn * normalize(shade);
    vFace = turn * vec3(0.0, 0.0, 1.0);
    vSide = turn * vec3(1.0, 0.0, 0.0);
    vHigh = turn * vec3(0.0, 1.0, 0.0);
    vCentre = aPlace.xyz;
    vLocal = aLocal;
    vHalf = vec2(wide, high);
    vPart = aPart;
    vRing = aRing;
    vInfo = aInfo;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }`;

const FRAGMENT = `
  ${COMMON_GLSL}
  uniform vec3 uWTop[8], uWHor[8], uWSand[8], uWMoon[8];
  uniform float uWSize[8], uWKind[8];
  uniform vec3 uPortal;
  uniform vec4 uNear[${MOST_NEAR}], uNearWay[${MOST_NEAR}];
  uniform int uNears, uNext;
  uniform float uCrack, uDyed, uPale;
  uniform sampler2D uName;
  varying vec3 vAt, vNormal_, vFace, vCentre, vSide, vHigh;
  varying vec2 vLocal, vHalf;
  varying float vPart, vGlint, vRing;
  varying vec4 vInfo;

  float cellEdge(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    float first = 9.0, second = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 o = vec2(x, y);
      vec2 point = o + vec2(hash1(i + o), hash1(i + o + 19.7)) - f;
      float d = dot(point, point);
      if (d < first) { second = first; first = d; } else second = min(second, d);
    }
    return sqrt(second) - sqrt(first);
  }
  // the distance to the nearest of many points: dimples of a hammer, or the bosses of a carving
  float cellNear(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    float first = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 o = vec2(x, y);
      vec2 point = o + vec2(hash1(i + o), hash1(i + o + 19.7)) * 0.8 + 0.1 - f;
      first = min(first, dot(point, point));
    }
    return sqrt(first);
  }

  // the grain's lines, which bend round a knot here and there
  float grainAt(vec2 spot, vec2 around, float rnd) {
    float knot = smoothstep(0.55, 0.9, noise2(around * 2.0 + rnd * 4.0));
    float across = spot.y + noise2(spot * vec2(2.5, 3.0) + rnd * 9.0) * 0.045 + knot * 0.03 * sin(spot.x * 9.0);
    float line = noise2(vec2(across * 120.0, spot.x * 1.6)) * 0.6 + noise2(vec2(across * 260.0, spot.x * 5.0)) * 0.4;
    return smoothstep(0.25, 0.75, line);
  }
  float splitAt(vec2 spot, vec2 around, float rnd) {
    float across = spot.y + noise2(spot * vec2(2.5, 3.0) + rnd * 9.0) * 0.045;
    return smoothstep(0.09, 0.02, abs(noise2(vec2(across * 34.0 + 3.0, spot.x * 1.7)) - 0.5)) * smoothstep(0.45, 0.6, noise2(around * 2.7 + 5.0));
  }
  // how high a moulding stands at a spot: the hammer's dimples in silver, grain and splits in wood, leaves and beads in gold
  float relief(float kind, vec2 spot, vec2 around, float rnd) {
    if (kind < 0.5) {
      float dimple = cellNear(spot * 11.0 + rnd * 20.0);
      return dimple * dimple * 0.022;
    }
    if (kind < 1.5) {
      return grainAt(spot, around, rnd) * 0.004 - splitAt(spot, around, rnd) * 0.012;
    }
    if (kind < 2.5) {
      float u = spot.y / ${MOULD.toFixed(3)};
      float leaf = smoothstep(0.75, 0.15, cellNear(spot * vec2(8.0, 26.0))) * smoothstep(0.28, 0.42, u) * smoothstep(0.75, 0.62, u);
      float bead = sqrt(max(0.0, 1.0 - pow(length(vec2((fract(spot.x * 17.0) - 0.5) / 17.0, spot.y - 0.02)) / 0.027, 2.0)));
      return leaf * 0.03 + bead * 0.025;
    }
    return 0.0;
  }

  // a glass turned away shows what truly stands beside it: the sand with its dunes, and the sky
  vec3 trueSight(vec3 from, vec3 way) {
    Night n = hereNight();
    if (way.y < 0.14) {
      float far = 0.4;
      for (int i = 0; i < 20; i++) {
        vec3 p = from + way * far;
        float gap = p.y - duneH(p.xz, n.shift);
        if (gap < 0.0) return mix(sandAt(p, n, far) * (1.0 + 0.5 * sin(p.x * 0.7 + sin(p.z * 0.4) * 2.0)), uHor * 1.4, 1.0 - exp(-far * 0.014));
        far += max(gap * 1.2, 0.25 + far * 0.13);
        if (far > 180.0) break;
      }
    }
    float cloud = fbm3(way * vec3(5.0, 14.0, 5.0) + uTime * 0.03);
    return skyOf(way, n) * 1.3 + uHor * exp(-abs(way.y) * 9.0) * 0.9 + uKey * smoothstep(0.5, 0.8, cloud) * 0.22;
  }

  // the other near mirrors, where the ray meets one
  vec4 mirrorsSeen(vec3 from, vec3 way) {
    float best = 1e4;
    vec3 found = vec3(0.0);
    for (int k = 0; k < ${MOST_NEAR}; k++) {
      if (k >= uNears) break;
      vec3 centre = uNear[k].xyz, face = uNearWay[k].xyz;
      if (distance(centre, vCentre) < 0.2) continue;
      float toward = dot(way, face);
      if (abs(toward) < 0.02) continue;
      float far = dot(centre - from, face) / toward;
      if (far < 0.05 || far > best) continue;
      vec3 hit = from + way * far - centre;
      vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), face) + 1e-5), high = cross(face, side);
      vec2 q = vec2(dot(hit, side) / uNear[k].w, dot(hit, high) / uNearWay[k].w);
      float r = length(q);
      if (r > 1.14) continue;
      best = far;
      found = r > 0.98 ? envNight(normalize(face + side * q.x * 0.8 + high * q.y * 0.8)) * 0.7
                       : (toward < 0.0 ? mix(uTop * 1.5, uHor * 1.2, smoothstep(0.7, -0.4, q.y)) * (q.y + 0.12 * sin(q.x * 4.0) > -0.3 ? 1.0 : 0.45) : uHor * 0.3 + uKey * 0.08);
    }
    return vec4(found, step(best, 9e3));
  }

  // the world that lives in a glass. \`p\`: the place on the glass, its shorter side -1 to 1; \`slide\`: how far the eye stands off.
  // \`variant\`: 0 full, 1 a thin blade, 2 red, 3 behind clouds, 4 so near that only craters fill it, 5 blue, 6 over a sea, 7 a flock
  vec3 glassWorld(vec2 p, vec2 slide, int variant, float strange, float seed) {
    vec2 sky = p * 0.9 + slide;
    float horizon = -0.28;
    float up = clamp((sky.y - horizon) / 1.7, 0.0, 1.0);
    vec3 top = vec3(0.004, 0.009, 0.045) + uTop * 0.6;
    vec3 low = mix(vec3(0.11, 0.19, 0.42), uWarm * 0.62, strange);
    vec3 colour = mix(low, top, pow(up, 0.55));
    vec3 moon = variant == 2 ? vec3(1.0, 0.16, 0.07) : variant == 5 ? vec3(0.3, 0.55, 1.0) : vec3(0.93, 0.95, 1.0);
    float radius = variant == 6 ? 0.24 : variant == 1 ? 0.4 : 0.34;
    vec2 centre = vec2((fract(seed * 5.7) - 0.5) * 0.7, 0.3 + (fract(seed * 3.1) - 0.5) * 0.2);
    vec2 m = (p * 0.9 + slide * 1.25 - centre) / radius;
    if (variant == 4) {
      vec2 q = p * 0.34 + slide * 0.3 + vec2(fract(seed * 7.0) - 0.5, fract(seed * 9.0) - 0.5) * 0.5;
      vec3 face = texture2D(uMoonMap, clamp(q * 0.55 + 0.5, 0.02, 0.98)).rgb;
      return (face * 0.9 + face * face * 0.9) * mix(vec3(0.95, 0.97, 1.0), uWarm * 1.3, strange * 0.3) * (1.05 - 0.4 * clamp(dot(p, vec2(0.6, -0.5)), 0.0, 1.0));
    }
    float away = length(m);
    vec2 cell = sky * 16.0 + seed * 31.0;
    colour += vec3(0.6, 0.7, 1.0) * step(0.965, hash1(floor(cell))) * smoothstep(0.35, 0.05, length(fract(cell) - 0.5)) * up * (0.7 + uHit);
    float cloud = fbm3(vec3(sky.x * 1.6, sky.y * 4.5, seed * 9.0 + uTime * 0.04));
    colour = mix(colour, low * 1.5 + moon * 0.28 * exp(-away * 0.7), smoothstep(0.45, 0.8, cloud) * 0.7 * smoothstep(horizon, horizon + 0.3, sky.y));
    colour += moon * (exp(-max(away - 1.0, 0.0) * 2.2) * 0.22 + exp(-max(away - 1.0, 0.0) * 0.6) * 0.09);
    if (away < 1.0) {
      vec3 face = moonFace(m, variant == 1 ? 1.0 : 2.0, moon);
      if (variant == 1) face += colour * 0.5;
      colour = mix(colour, face, smoothstep(1.0, 0.95, away));
    }
    if (variant == 3) {
      float bank = fbm3(vec3(sky.x * 2.4 + uTime * 0.12, sky.y * 7.0, seed * 3.0));
      colour = mix(colour, low * 0.55 + moon * 0.3 * exp(-away * 0.6), smoothstep(0.42, 0.62, bank) * smoothstep(3.0, 0.9, away) * 0.95);
    }
    if (variant == 7) {
      float dark = 0.0;
      for (int k = 0; k < 7; k++) {
        float f = float(k);
        vec2 where_ = centre + vec2(mod(uTime * 0.09 + f * 0.29, 2.0) - 1.0, 0.24 * sin(f * 2.3));
        vec2 v = (p * 0.9 + slide * 1.25 - where_) / (0.09 + 0.025 * sin(f * 5.0));
        float wing = abs(v.y - abs(v.x) * sin(uTime * 7.0 + f * 1.7) * 0.55 + v.x * v.x * 0.22) - 0.17 * (1.0 - abs(v.x));
        dark = max(dark, max(smoothstep(0.08, -0.02, wing) * step(abs(v.x), 1.0), smoothstep(0.1, -0.02, length((v - vec2(0.12, 0.0)) * vec2(1.6, 3.2)) - 0.45)));
      }
      colour = mix(colour, top * 0.4, dark);
    }
    if (variant == 6) {
      float line = horizon + slide.y * 0.2;
      if (sky.y < line) {
        float depth = line - sky.y;
        float wave = noise2(vec2((sky.x - slide.x * 0.4) * 6.0 / (0.3 + depth), 2.5 / (depth + 0.09)) + vec2(uTime * 0.4, uTime * 0.9));
        colour = top * 0.7 + low * 0.3 * wave;
        colour += moon * smoothstep(0.42, 0.0, abs(sky.x - centre.x + slide.x * 0.25) - depth * 0.12) * smoothstep(0.55, 0.85, wave) * 1.1;
        colour += low * exp(-depth * 40.0) * 0.6;
      }
      return colour;
    }
    // three lines of dunes, the near ones sliding more
    for (int k = 0; k < 3; k++) {
      float f = float(k);
      float x = p.x * 0.9 + slide.x * (0.4 + f * 0.35) + seed * 13.0 + f * 4.3;
      float a = x * (2.6 - f * 0.5), b = x * (5.3 - f) + 1.7;
      float line = horizon - f * 0.24 + slide.y * (0.2 + f * 0.25) + 0.11 * sin(a) + 0.04 * sin(b);
      float depth = line - (p.y * 0.9);
      if (depth > 0.0) {
        float lit = smoothstep(-0.3, 0.5, cos(a) + 0.4 * cos(b) - depth * 1.6);
        vec3 sand = mix(vec3(0.018, 0.028, 0.085), vec3(0.2, 0.27, 0.46), lit * (0.55 + f * 0.2));
        sand = mix(sand, low * 0.8, 0.45 - f * 0.22);
        sand += uWarm * strange * lit * 0.16 * f;
        colour = mix(colour, sand + moon * exp(-depth * 38.0) * 0.2, smoothstep(0.0, 0.015, depth));
      }
    }
    return colour;
  }

  void main() {
    int world = int(vInfo.x + 0.5);
    float kind = vInfo.y;
    float empty = step(3.5, kind);                       // only its frame
    kind = mod(kind, 4.0);
    vec3 eye = cameraPosition;
    float dist = distance(eye, vAt);
    vec3 view = (vAt - eye) / max(dist, 0.001);
    vec3 face = normalize(vFace);
    vec3 moonLight = normalize(vec3(-0.6, 0.6, 0.45));
    vec3 colour;
    float rnd = vInfo.z;
    float name = step(vInfo.w, -0.5);
    float window = step(1.5, vInfo.w) * step(vInfo.w, 2.5);
    float scale_ = step(2.5, vInfo.w);
    // an open frame has no back, nor has a window, which the eye goes through
    if ((empty > 0.5 || window > 0.5) && vPart > 1.5) discard;
    if (vPart < 0.5) {
      if (empty > 0.5) discard;
      float side = dot(view, face) < 0.0 ? 1.0 : -1.0;
      vec2 q = vLocal;
      vec3 way = reflect(view, face * side);
      // old glass is never quite flat
      way = normalize(way + (vSide * (noise2(q * 3.0 + rnd * 9.0) - 0.5) + vHigh * (noise2(q * 3.0 + rnd * 4.0) - 0.5)) * 0.03);
      if (window > 0.5) {
        // a way into another world: seen from where the eye will stand once it is through
        Night n = Night(uWTop[world], uWHor[world], uWSand[world], uWMoon[world], uMoonDir, uWSize[world], uWKind[world], 1.0, float(world) * 37.0);
        vec3 from = eye + uPortal;
        colour = skyOf(view, n);
        if (view.y < 0.12) {
          float far = 0.3;
          for (int i = 0; i < 22; i++) {
            vec3 p = from + view * far;
            float gap = p.y - duneH(p.xz, n.shift);
            if (gap < 0.0) { colour = mix(sandAt(p, n, far), n.hor, 1.0 - exp(-far * 0.012)); break; }
            far += max(gap * 1.2, 0.25 + far * 0.13);
            if (far > 160.0) break;
          }
        }
        for (int k = 0; k < ${MOST_NEAR}; k++) {
          if (k >= uNears) break;
          vec3 centre = uNear[k].xyz, other = uNearWay[k].xyz;
          float toward = dot(view, other);
          if (toward > -0.02) continue;
          vec3 hit = from + view * (dot(centre - from, other) / toward) - centre;
          vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), other) + 1e-5), tall = cross(other, across);
          vec2 m = vec2(dot(hit, across) / uNear[k].w, dot(hit, tall) / uNearWay[k].w);
          float r = length(m);
          int w = k == 0 && uNext >= 0 ? uNext : int(hash1(centre.xz + 0.7) * 7.99);
          if (r < 0.98) colour = glassWorld(m, vec2(0.0), w, 0.0, hash1(centre.xz));
          else if (r < 1.14) colour = envNight(normalize(other + across * m.x * 0.8 + tall * m.y * 0.8)) * 0.8;
        }
      } else if (scale_ > 0.5) {
        // a scale of the ball: its bit of dune, sky and light, each facet tipped a little its own way
        // it bulges, so a whole piece of the night lies in each: sky above, the moonlight, a line of dunes below
        vec3 tipped = normalize(face + (vSide * (hash1(vec2(rnd, 1.0)) - 0.5) + vHigh * (hash1(vec2(rnd, 2.0)) - 0.5)) * 0.24
          + (vSide * q.x + vHigh * q.y) * 0.34);
        vec3 r = reflect(view, tipped);
        colour = envNight(r) * 1.3 + uKey * 0.05;
        float level = -0.3 + (hash1(vec2(rnd, 5.0)) - 0.5) * 0.5 + 0.16 * sin(q.x * 3.0 + rnd * 30.0) - r.y * 0.3;
        colour = mix(colour, uSand * (uHor * 0.3 + uKey * 0.3 * smoothstep(-0.4, 0.4, cos(q.x * 3.0 + rnd * 30.0))), smoothstep(0.04, -0.04, q.y - level) * 0.9);
        colour += uKey * step(0.94, hash1(vec2(rnd * 7.0, floor(uBeats)))) * (0.8 + uHit * 2.0);
        colour += uWarm * step(0.9, hash1(vec2(rnd * 3.0, 4.0))) * 0.3 * (0.5 + uHit);
      } else {
        vec2 p = q * vHalf / max(min(vHalf.x, vHalf.y), 0.001);
        vec3 home = reflect(view, face);
        // how far the eye stands off the glass's own line, bent so the moon never quite leaves
        vec2 off = vec2(dot(view, vSide), dot(view, vHigh));
        vec2 slide = off / (1.0 + abs(off) * 1.3) * vec2(1.5, 0.9);
        float facing = abs(dot(view, face));
        float turned = smoothstep(0.7, 0.5, facing);
        float strange = step(0.68, fract(rnd * 17.3));
        float keeps = step(abs(vInfo.w - 0.1), 0.02);
        if (keeps > 0.5) { slide *= 0.25; strange = 0.0; turned = 0.0; }
        colour = turned < 0.999 ? glassWorld(p, slide, world, strange, rnd) : vec3(0.0);
        if (turned > 0.001) colour = mix(colour, trueSight(vAt + face * side * 0.02, way), turned);
        if (dist < 40.0) {
          vec4 seen = mirrorsSeen(vAt + face * side * 0.02, way);
          colour = mix(colour, seen.rgb, seen.a);
        }
        float pale = smoothstep(rnd - 0.02, rnd + 0.02, uPale * 1.05) * step(-0.5, vInfo.w) * step(vInfo.w, 1.5) * (1.0 - keeps);
        if (pale > 0.0) {
          vec3 sky = mix(uHor * 1.2, uTop * 1.6 + 0.05, smoothstep(-0.9, 1.0, q.y + slide.y));
          sky += 0.06 * smoothstep(0.45, 0.75, noise2(vec2(p.x * 1.5 + slide.x, p.y * 4.0) + rnd * 9.0));
          colour = mix(colour, sky, pale);
        }
      }
      if (window < 0.5) {
        // where the silver is gone, mostly at the rim; blind and grey in old age
        float rot = noise2(q * vHalf * 6.0 + rnd * 40.0) * 0.5 + noise2(q * vHalf * 19.0 + rnd * 11.0) * 0.5;
        float gone = smoothstep(0.7, 0.82, rot + pow(clamp(max(abs(q.x), abs(q.y)), 0.0, 1.0), 6.0) * 0.3 - 0.1) * (1.0 - scale_);
        colour = mix(colour, uHor * 0.16 + vec3(0.035, 0.03, 0.028) * (0.5 + rot), gone * 0.85);
        // sand on the lower rim
        float drift = smoothstep(-0.78, -1.02, q.y + noise2(q * 7.0 + rnd) * 0.2) * step(0.5, vInfo.w) * step(vInfo.w, 1.5);
        colour = mix(colour, uSand * (uTop * 2.0 + uHor * 0.4 + uKey * 0.35), drift);
        // a soft shine over the glass, which wanders as the eye does
        float sheen = pow(clamp(1.0 - abs(fract((q.x + q.y * 0.6) * 0.32 + dot(way, vec3(0.7, 0.3, 0.2)) * 1.6) - 0.5) * 2.0, 0.0, 1.0), 6.0);
        colour += (uKey * 0.7 + 0.3) * sheen * 0.055 * (1.0 - scale_);
        // a few are cracked
        if (step(0.93, fract(rnd * 13.7)) * step(0.5, vInfo.w) * (1.0 - scale_) > 0.5) {
          float line = 1.0 - smoothstep(0.0, 0.03, cellEdge(q * 2.2 + rnd * 30.0));
          colour += uKey * line * 0.2 * smoothstep(1.0, 0.2, length(q - vec2(0.3, 0.2)));
        }
      }
      if (uCrack > 0.0 && vInfo.w > 0.5) {
        float reached = smoothstep(0.0, 3.0, uCrack - length(vAt.xz - vec2(0.0, -6.0)) * 1.0);
        float line = 1.0 - smoothstep(0.0, 0.05 + dist * 0.001, cellEdge(q * vec2(vHalf.x, vHalf.y) * 2.4 + rnd * 30.0));
        colour += vec3(0.85, 0.92, 1.0) * line * reached * 1.3;
      }
      // the cut edge of the glass, and its rainbow
      float rim = max(length(q), max(abs(q.x), abs(q.y)));
      float edge = smoothstep(0.94, 0.975, rim);
      colour *= 1.0 - smoothstep(0.9, 0.95, rim) * (1.0 - edge) * 0.35;
      colour += (rainbow(atan(q.y, q.x) * 0.5 + dot(view, vSide) * 1.5 + rnd) * 0.7 + 0.3) * edge * (0.14 + uHit * 0.12);
    } else {
      vec3 n = normalize(vNormal_);
      if (dot(n, view) > 0.0) n = -n;
      float u = vRing;
      // round the moulding and across it, without a seam
      float angle = atan(vLocal.y * vHalf.y, vLocal.x * vHalf.x);
      vec2 around = vec2(cos(angle), sin(angle)) * max(vHalf.x, vHalf.y);
      float thick = min(vHalf.x, vHalf.y);
      // the detail of a moulding fades where it would only sparkle
      float fine = exp(-max(dist - 9.0, 0.0) * 0.09);
      if (vPart < 1.5 && vRing > 1.02) {
        // behind the moulding: plain dull metal or wood
        vec3 base = kind > 0.5 && kind < 1.5 ? vec3(0.22, 0.2, 0.17) : kind < 0.5 ? vec3(0.34, 0.34, 0.36) : vec3(0.34, 0.24, 0.1);
        // the true place on the back: the moulding's own coordinates do not change across it
        vec2 patch_ = vec2(dot(vAt - vCentre, vSide), dot(vAt - vCentre, vHigh));
        float mark = cellNear(patch_ * 9.0 / max(thick, 0.3) + rnd * 8.0);
        base *= 0.7 + 0.25 * noise2(patch_ * 3.0 + rnd * 5.0) + 0.5 * mark * exp(-max(dist - 9.0, 0.0) * 0.09);
        colour = base * (uKey * max(dot(n, moonLight), 0.0) * 0.8 + uHor * 1.2 + uTop + 0.1);
      } else if (vPart < 1.5) {
        float groove = exp(-pow((u - 0.24) / 0.06, 2.0)) + exp(-pow((u - 0.77) / 0.06, 2.0));
        // how far round and how far across, in the measure of the moulding itself
        float unit = max(thick, 0.12);
        vec2 spot = vec2(angle * max(vHalf.x, vHalf.y), u * ${MOULD.toFixed(3)} * thick) / unit;
        float bump = relief(kind, spot, around, rnd);
        float round_ = relief(kind, spot + vec2(0.012, 0.0), around, rnd), across = relief(kind, spot + vec2(0.0, 0.012), around, rnd);
        // the hammer's marks, the carving and the grain tip the surface
        vec3 along = normalize(vSide * -sin(angle) + vHigh * cos(angle));
        vec3 outward = vSide * cos(angle) + vHigh * sin(angle);
        vec3 down = normalize(outward - n * dot(outward, n) + 1e-5);
        n = normalize(n - (along * (round_ - bump) + down * (across - bump)) / 0.012 * fine);
        vec3 r = reflect(view, n);
        float diffuse = max(dot(n, moonLight), 0.0);
        vec3 lit = uKey * (diffuse * 0.9 + 0.25 * max(dot(n, -view), 0.0)) + uHor * (0.7 + 0.5 * n.y) + uTop + uWarm * max(dot(n, normalize(vec3(0.8, -0.1, 0.5))), 0.0) * 0.35;
        vec3 mirrored = envNight(r);
        float shine = pow(max(dot(r, moonLight), 0.0), 24.0) + 0.5 * pow(max(dot(r, normalize(vec3(0.5, 0.35, 0.8))), 0.0), 12.0);
        vec3 base;
        if (kind < 0.5) {
          // hammered silver, black with age in its grooves
          float tarnish = smoothstep(0.5, 0.85, noise2(around * 2.6 + u * 3.0 + rnd * 17.0));
          base = mix(vec3(0.86, 0.87, 0.9), vec3(0.45, 0.38, 0.28), tarnish * 0.55);
          base *= 1.0 - clamp(groove, 0.0, 1.0) * 0.9;
          colour = base * (mix(mirrored, vec3(dot(mirrored, vec3(0.3, 0.55, 0.15))), 0.55) * 1.3 + dot(lit, vec3(0.3, 0.55, 0.15)) * 0.16) + base * uKey * shine * 1.3;
        } else if (kind < 1.5) {
          // driftwood: silvered grey, its grain running round, split along it, knotted and pitted
          float grain = grainAt(spot, around, rnd);
          float split = splitAt(spot, around, rnd);
          float pits = smoothstep(0.62, 0.85, noise2(spot * vec2(45.0, 90.0) + 7.0));
          base = mix(vec3(0.07, 0.062, 0.052), vec3(0.62, 0.58, 0.5), mix(0.5, grain, fine)) * (1.0 - split * 0.95) * (1.0 - pits * 0.5 * fine);
          base *= 0.75 + 0.5 * noise2(around * 4.0 + spot.y * 6.0 + 3.0);
          // grey under any light, as old wood is
          colour = base * dot(lit, vec3(0.3, 0.55, 0.15)) * vec3(1.5, 1.45, 1.4);
        } else if (kind < 2.5) {
          // old gold: on the raised parts it is rubbed through to its red ground
          float raised = clamp(bump / 0.04, 0.0, 1.0);
          float worn = smoothstep(0.52, 0.72, noise2(spot * 9.0 + rnd * 3.0) * 0.55 + raised * 0.45);
          base = mix(vec3(1.0, 0.7, 0.26), vec3(0.45, 0.09, 0.05), worn);
          base *= 1.0 - clamp(groove + (1.0 - raised) * 0.2, 0.0, 1.0) * 0.72;
          colour = base * (mirrored * 0.9 + lit * 0.55 + vec3(0.12, 0.08, 0.04)) + vec3(1.0, 0.82, 0.5) * shine * (1.0 - worn) * 1.1;
        } else {
          base = vec3(0.55, 0.75, 0.78);
          colour = mirrored * base;
        }
        if (kind > 2.5) colour = mirrored * base + rainbow(angle * 0.5 + dot(view, vSide) + rnd) * 0.1;
        // sand lies where the moulding looks up, on the lower edge
        float sandy = smoothstep(0.45, 0.85, n.y + noise2(around * 40.0) * 0.35 - 0.15) * smoothstep(-0.55, -0.85, vLocal.y);
        colour = mix(colour, uSand * (uHor * 0.5 + uKey * 0.5), sandy);
        colour += mix(uWarm, rainbow(rnd), uDyed) * (uDyed * 0.16 + vGlint * 0.12) * (0.4 + uHit) * step(0.55, u);
      } else {
        // the back: dull old silver on glass
        vec2 q = vLocal;
        float cloudy = fbm3(vec3(q * 2.3, rnd * 7.0));
        float diffuse = max(dot(n, moonLight), 0.0);
        vec3 around_ = envNight(reflect(view, n)) * 0.6 + uHor * 0.5 + uKey * diffuse * 0.5;
        colour = mix(vec3(0.28, 0.29, 0.31), vec3(0.42, 0.44, 0.47), smoothstep(0.3, 0.7, cloudy)) * dot(around_, vec3(0.3, 0.55, 0.15)) * 1.35;
        colour *= 0.88 + 0.24 * noise2(q * vHalf * 26.0);
        colour *= 0.93 + 0.14 * noise2(vec2(q.x * 4.0 + q.y * 2.0, q.y * 90.0));
        if (name > 0.5) {
          colour *= 0.8;
          vec2 uv = vec2(-q.x * 0.8, q.y * vHalf.y / vHalf.x * 3.2) + 0.5;
          if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
            float ink = texture2D(uName, uv).a;
            // where the needle went, the bright metal shows, unevenly
            float cut = 0.55 + 0.6 * noise2(vec2((q.x + q.y) * 60.0, (q.x - q.y) * 11.0));
            colour = mix(colour, (uKey * 0.75 + 0.4) * cut * (1.0 + uHit * 0.2), min(ink * 1.15, 1.0));
          }
        }
      }
    }
    colour += uWarm * vGlint * 0.16 * step(vPart, 0.5);
    colour = mix(colour, uHor * 0.9, 1.0 - exp(-max(dist - 14.0, 0.0) * uHaze));
    // the equalizer's mirrors glow with their band
    if (vInfo.w > 0.2 && vInfo.w < 0.4) colour += rainbow(rnd * 0.8 + 0.52) * (vPart < 0.5 ? smoothstep(0.72, 1.0, max(abs(vLocal.x), abs(vLocal.y))) * 1.1 + 0.07 : 0.6) * (0.7 + uKick * 0.5);
    gl_FragColor = vec4(colour, 1.0);
  }`;

export function buildMirrorMaterial(shared) {
  return new THREE.ShaderMaterial({uniforms: {...shared, uName: {value: paintName()}}, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide,
    extensions: {derivatives: true}});
}

// A set of mirrors. `set(i, {...})` places one, `finish(count)` hands them to the card. Each shape is its own mesh.
// `free`: 1 takes part in the wave and the burst, 0 stands by itself, -1 carries the name, 2 is a window into its world,
// 3 is a scale of the ball, 0.3 is a mirror of the equalizer, 0.1 keeps its moon to the end
export function buildMirrorSet(material, most, {round = 40, steps = 18, shapes = 4} = {}) {
  const group = new THREE.Group();
  const meshList = [];
  for (let shape = 0; shape < shapes; shape += 1) {
    const base = buildMirrorGeometry(shape, round, steps);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index;
    for (const [name, attribute] of Object.entries(base.attributes)) geometry.setAttribute(name, attribute);
    const listDict = {aPlace: new Float32Array(most * 4), aTurn: new Float32Array(most * 4), aInfo: new Float32Array(most * 4)};
    for (const [name, list] of Object.entries(listDict)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(list, 4));
    const made = new THREE.Mesh(geometry, material);
    made.frustumCulled = false;
    group.add(made);
    meshList.push({made, geometry, listDict, count: 0});
  }
  group.clear_ = () => { for (const one of meshList) one.count = 0; };
  group.add_ = ({x, y, z, wide = 1, high = wide, yaw = 0, tilt = 0, roll = 0, shape = 0, frame = 0, world = 0, rnd = 0.5, free = 0, empty = false}) => {
    const one = meshList[shape];
    if (!one || one.count >= most) return;
    const at = one.count * 4;
    one.listDict.aPlace.set([x, y, z, wide], at);
    one.listDict.aTurn.set([yaw, tilt, roll, high], at);
    one.listDict.aInfo.set([world, frame + (empty ? 4 : 0), rnd, free], at);
    one.count += 1;
  };
  group.finish = () => {
    for (const one of meshList) {
      one.geometry.instanceCount = one.count;
      one.made.visible = one.count > 0;
      for (const name of Object.keys(one.listDict)) one.geometry.attributes[name].needsUpdate = true;
    }
  };
  return group;
}
