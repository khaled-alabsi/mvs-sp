// The plaster of `graffiti`. Every white surface is cut into flakes with ragged edges that two neighbours share. A flake knows when the crack reaches
// each of its corners and when it lets go; from then on it peels off, falls and lies flat, all by a formula. Under it lies the same surface in paint.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE, GLSL_PAINT, V} from "./graffiti-light.js";

export const NEVER = 1e5;
const {sin, cos, min, max, floor, hypot, abs, PI} = Math;

const fract = (x) => x - floor(x), chance = (x, y, z) => fract(sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
function noise2(x, y, z) { const i = floor(x), j = floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (chance(i, j, z) * (1 - a) + chance(i + 1, j, z) * a) * (1 - b) + (chance(i, j + 1, z) * (1 - a) + chance(i + 1, j + 1, z) * a) * b; }

// The flakes of a rectangle: each {middle, points: [[u, v, neighbour]]}; `neighbour` is the flake across the edge that begins at the point, or -1
function cutFlakes([u0, u1], [v0, v1], cell, seed) {
  const cols = max(1, Math.round((u1 - u0) / cell)), rows = max(1, Math.round((v1 - v0) / cell)), wide = (u1 - u0) / cols, high = (v1 - v0) / rows, spot = [];
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) spot.push([u0 + (i + 0.5 + (chance(i, j, seed) - 0.5) * 0.86) * wide, v0 + (j + 0.5 + (chance(i, j, seed + 9) - 0.5) * 0.86) * high]);
  const bent = (u, v) => { const w = min(1, min(u - u0, u1 - u, v - v0, v1 - v) / (0.4 * cell)), k = 5 / cell, r = 0.3 * cell * max(0, w); return [u + (noise2(u * k, v * k, seed) - 0.5) * r + (noise2(u * k * 2.7, v * k * 2.7, seed + 2) - 0.5) * r * 0.5, v + (noise2(u * k, v * k, seed + 4) - 0.5) * r + (noise2(u * k * 2.7, v * k * 2.7, seed + 6) - 0.5) * r * 0.5]; };
  return spot.map((me, n) => {
    const i = n % cols, j = floor(n / cols); let shape = [[u0, v0, -1], [u1, v0, -1], [u1, v1, -1], [u0, v1, -1]];
    for (let dj = -2; dj <= 2; dj += 1) for (let di = -2; di <= 2; di += 1) {
      const a = i + di, b = j + dj; if ((!di && !dj) || a < 0 || b < 0 || a >= cols || b >= rows) continue;
      const other = spot[b * cols + a], nx = other[0] - me[0], ny = other[1] - me[1], far = (other[0] ** 2 + other[1] ** 2 - me[0] ** 2 - me[1] ** 2) / 2, next = [];
      for (let k = 0; k < shape.length; k += 1) { const p = shape[k], q = shape[(k + 1) % shape.length], dp = p[0] * nx + p[1] * ny - far, dq = q[0] * nx + q[1] * ny - far; if (dp <= 0) next.push(p); if (dp <= 0 !== dq <= 0) { const s = dp / (dp - dq), x = p[0] + (q[0] - p[0]) * s, y = p[1] + (q[1] - p[1]) * s; next.push([x, y, dp <= 0 ? b * cols + a : p[2]]); } }
      shape = next;
    }
    const points = [];
    for (let k = 0; k < shape.length; k += 1) { const p = shape[k], q = shape[(k + 1) % shape.length], parts = max(1, Math.ceil(hypot(q[0] - p[0], q[1] - p[1]) / (0.24 * cell))); if (hypot(q[0] - p[0], q[1] - p[1]) < 1e-4) continue; for (let m = 0; m < parts; m += 1) points.push([...bent(p[0] + ((q[0] - p[0]) * m) / parts, p[1] + ((q[1] - p[1]) * m) / parts), p[2]]); }
    const middle = bent(...me); let near = 1e9; for (const p of points) near = min(near, hypot(p[0] - middle[0], p[1] - middle[1]));
    return {middle, points, near};
  });
}

// What the stucco looks like: a height in metres. 0 smooth, 1 panels with frames, 2 flutes of a column, 3 roses, 4 a frieze of leaves, 5 marble floor
const GLSL_STUCCO = `
  float frameOf(vec2 p, vec2 half_, float r) { vec2 d = abs(p) - half_ + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
  float ridge(float d, float at, float wide) { float x = (d - at) / wide; return exp(-x * x); }
  float roseOf(vec2 p) { float r = length(p), a = atan(p.y, p.x), h = 0.0; for (int k = 5; k >= 0; k--) { float f = float(k), rk = 0.16 + 0.17 * f, off = f * 0.9, pet = r - rk * (0.86 + 0.14 * cos(5.0 * (a + off) + 0.8 * sin(3.0 * (a + off)))); h = mix(h, 0.95 - 0.13 * f - 0.3 * smoothstep(0.0, rk, rk - r) + 0.12 * cos(5.0 * (a + off)), smoothstep(0.012, -0.012, pet)); } return h * 0.16; }
  float stucco(vec2 p, int kind) {
    float h = 0.0016 * fbm(vec3(p * vec2(3.0, 9.0), 1.0)) + 0.0006 * noise(vec3(p * 60.0, 2.0));
    if (kind == 1) { vec2 q = vec2(mod(p.x + 1.75, 3.5) - 1.75, p.y - 4.2); float d = frameOf(q, vec2(1.4, 3.1), 0.25); h += 0.05 * ridge(d, 0.0, 0.05) + 0.03 * ridge(d, -0.14, 0.025) + 0.02 * smoothstep(0.0, -0.1, d); float bow = length(q - vec2(0.0, 3.1)); h += roseOf((q - vec2(0.0, 3.12)) / 0.42) * 0.42; float bead = ridge(d, -0.23, 0.02) * (0.5 + 0.5 * cos(p.x * 46.0) * cos(p.y * 46.0)); h += 0.014 * bead; h += 0.07 * smoothstep(0.62, 0.6, p.y) + 0.03 * ridge(p.y, 0.62, 0.03); }
    else if (kind == 2) { h += 0.045 * pow(0.5 + 0.5 * cos(p.x * 14.0), 0.5) * smoothstep(0.55, 0.75, p.y); h += 0.05 * ridge(p.y, 0.3, 0.08) + 0.04 * ridge(p.y, 0.55, 0.05); }
    else if (kind == 3) { vec2 q = mod(p + vec2(1.1), 2.2) - 1.1; float big = 0.92; h += roseOf(q / big) * big * 1.5; vec2 l = mod(p, 2.2) - 1.1; for (int k = 0; k < 4; k++) { float a = float(k) * 1.5708 + 0.785; vec2 m = mat2(cos(a), sin(a), -sin(a), cos(a)) * l; m.x -= 0.36; float leaf = length(vec2(m.x / 0.34, m.y / (0.13 * (1.0 - 0.4 * m.x / 0.34)))) - 1.0; h = max(h, 0.09 * smoothstep(0.1, -0.7, leaf) - 0.02 * smoothstep(0.02, 0.0, abs(m.y)) * step(leaf, 0.0)); } }
    else if (kind == 4) { float x = fract(p.x * 1.6) - 0.5, a = abs(x); h += 0.09 * smoothstep(0.03, -0.02, length(vec2(x * 1.9, (p.y - 0.42) * 1.2)) - 0.42) * (0.65 + 0.35 * cos(a * 40.0)); h += 0.05 * ridge(p.y, 0.05, 0.04) + 0.05 * ridge(p.y, 0.9, 0.05); }
    else if (kind == 5) { vec2 q = abs(fract(p / 1.6) - 0.5); h = -0.004 * smoothstep(0.494, 0.499, max(q.x, q.y)); }
    return h; }
  // the normal bent by that height
  vec3 bumped(vec3 n, vec3 at, vec2 p, int kind) { vec2 dx = dFdx(p), dy = dFdy(p); vec3 sx = dFdx(at), sy = dFdy(at); float h = stucco(p, kind), hx = stucco(p + dx, kind) - h, hy = stucco(p + dy, kind) - h; vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); return normalize(abs(det) * n - g); }`;

const FLAKE_VERTEX = `${GLSL_NOISE} uniform float uT, uMode; attribute vec4 aPlace, aPivot, aOut; attribute float aKind; varying vec3 vAt, vNormal_; varying vec4 vPlace; varying float vKind, vSince, vSeed;
  vec3 turned(vec3 v, vec3 axis, float a) { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a)); }
  void main() { float s = uT - aPivot.w; vec3 pivot = aPivot.xyz, out_ = aOut.xyz, p = position - pivot, n = normal, at = position; float seed = aOut.w; vSince = s;
    if (s > 0.0) {
      vec3 side = abs(out_.y) > 0.9 ? normalize(vec3(cos(seed * 40.0), 0.0, sin(seed * 40.0))) : normalize(cross(vec3(0.0, 1.0, 0.0), out_)); float wall = 1.0 - abs(out_.y);
      if (uMode < 0.5) {
        // it lets go at its top first, then falls with a slow turn and ends flat on the floor
        float g = 6.4, push = 0.5 + 1.5 * seed, up = out_.y > 0.5 ? 2.6 + 2.4 * seed : 0.15 + 0.5 * seed, rise = max(pivot.y - 0.03, 0.0), land = (up + sqrt(up * up + 2.0 * g * rise)) / g, u = min(s, land), share = u / land;
        float whole = (out_.y > 0.5 ? 6.28318 : out_.y < -0.5 ? 3.14159 : 1.5708) + 6.28318 * floor(seed * 2.6 * smoothstep(1.0, 5.0, rise)), a = whole * (share * share * (2.0 - share)), yaw = (seed - 0.5) * 5.0 * share;
        p = turned(p, side, a); n = turned(n, side, a); p = turned(p, vec3(0.0, 1.0, 0.0), yaw); n = turned(n, vec3(0.0, 1.0, 0.0), yaw);
        at = pivot + p + (out_ * vec3(1.0, 0.0, 1.0) * push + side * (fract(seed * 7.3) - 0.5) * 1.4) * u * (1.0 - 0.3 * share); at.y = pivot.y + p.y + up * u - 0.5 * g * u * u + 0.12 * sin(s * 5.0 + seed * 20.0) * share * (1.0 - share);
        at.y = max(at.y, 0.012 + 0.02 * seed);
      } else {
        // one endless peel: it goes off round the house, wider and higher, and keeps its place in the row
        float a = 0.5 * s + 0.06 * s * s, wide = 1.0 + 0.035 * s + 0.06 * s * s; float c = cos(a), d = sin(a); mat3 m = mat3(c, 0.0, -d, 0.0, 1.0, 0.0, d, 0.0, c); at = m * (pivot * vec3(wide, 1.0, wide)) + vec3(0.0, 0.55 * s * s, 0.0) + m * (p * (1.0 + 0.04 * s)); n = m * n;
      }
    }
    // a loose flake that comes too near to the eye grows small, so that it never covers the picture
    if (s > 0.0) { vec3 middle = at - p; at = middle + p * smoothstep(0.7, 3.2, distance(cameraPosition, middle)); }
    vAt = at; vNormal_ = n; vPlace = aPlace; vKind = aKind; vSeed = seed; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); }`;
const FLAKE_FRAGMENT = `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_PAINT} ${GLSL_STUCCO} uniform float uGlow; varying vec3 vAt, vNormal_; varying vec4 vPlace; varying float vKind, vSince, vSeed;
  void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); int kind = int(vKind + 0.5); vec2 p = vPlace.xy; float edge = vPlace.z, old = uT - vPlace.w; vec3 c;
    if (edge < -0.5) { if (dot(n, view) < 0.0) n = -n; float layer = noise(vec3(p * 14.0, 3.0)); vec3 tone = edge < -1.5 ? mix(mix(vec3(0.74, 0.69, 0.62), vec3(0.9, 0.87, 0.82), layer) * (0.85 + 0.2 * noise(vec3(p * 50.0, 1.0))), mix(vec3(0.015), tint(floor(vSeed * 17.0) + uPaintSeed), step(0.52, noise(vec3(p * 3.1, vSeed * 40.0)))), smoothstep(0.46, 0.5, noise(vec3(p * 3.1, vSeed * 40.0)))) : mix(vec3(0.72, 0.67, 0.6), vec3(0.95, 0.94, 0.92), layer); c = lit(tone, n, vAt, view, 0.95, 0.0); }
    else {
      bool isFloor = kind == 5; n = bumped(n, vAt, p, kind); float grain = noise(vec3(p * 90.0, 4.0)), broad = fbm(vec3(p * 0.7, 6.0)); vec3 tone = vec3(0.93, 0.925, 0.91) * (0.955 + 0.03 * grain + 0.04 * broad); float rough = 0.9, shine = 0.04;
      if (isFloor) { float vein = abs(fbm(vec3(p * 0.8, 3.0)) - 0.5); tone = mix(vec3(0.72, 0.72, 0.75), vec3(0.93, 0.92, 0.91), smoothstep(0.0, 0.05, vein)); rough = 0.12; shine = 0.55; vec2 q = abs(fract(p / 1.6) - 0.5); tone *= mix(0.62, 1.0, smoothstep(0.499, 0.494, max(q.x, q.y))); }
      // the crack: a dark line with the light of the paint in it, wider with time
      float ragged = 0.55 + 0.9 * noise(vec3(p * 23.0, 8.0)), wide = (0.003 + 0.009 * smoothstep(0.0, 2.2, old)) * ragged * smoothstep(-0.02, 0.05, old), near = smoothstep(wide, wide * 0.35, edge) * step(0.0, old); vec3 glow = tint(floor(fbm(vec3(p * 0.42, uPaintSeed)) * 13.0) + uPaintSeed);
      // hairs that branch off it into the flake
      float hair = abs(noise(vec3(p * 7.0, 12.0)) + 0.4 * noise(vec3(p * 19.0, 13.0)) - 0.7), branch = smoothstep(0.028, 0.006, hair) * smoothstep(0.17, 0.02, edge) * smoothstep(0.1, 0.7, old);
      tone *= (1.0 - 0.28 * smoothstep(0.05, 0.0, edge) * smoothstep(0.0, 0.8, old)) * (1.0 - 0.6 * branch); c = lit(tone, n, vAt, view, rough, shine); float fresh = exp(-max(old, 0.0) * 1.5) * step(0.0, old); c = mix(c, glow * (0.5 + 2.4 * fresh * uGlow + 0.5 * uKick * uGlow) * 0.9 + 0.02, near); c += glow * fresh * uGlow * exp(-max(edge, 0.0) * 26.0) * 0.55;
    }
    gl_FragColor = vec4(hazed(c, vAt), 1.0); }`;
const CORE_VERTEX = "attribute vec4 aPlace; attribute vec3 aTimes; varying vec3 vAt, vNormal_, vTimes; varying vec4 vPlace; void main() { vAt = position; vNormal_ = normal; vPlace = aPlace; vTimes = aTimes; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }";
const CORE_FRAGMENT = `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_PAINT} uniform sampler2D uName; uniform vec4 uNameAt; varying vec3 vAt, vNormal_, vTimes; varying vec4 vPlace;
  void main() { SHADOW_PASS vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); vec2 p = vPlace.xy; float edge = vPlace.z, since = uT - vTimes.x;
    vec2 q = p * vec2(3.6, 10.5); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = abs(fract(q) - 0.5); float gap = smoothstep(0.5, 0.45, f.x) * smoothstep(0.5, 0.41, f.y); vec3 old = mix(vec3(0.5, 0.46, 0.42), mix(vec3(0.5, 0.2, 0.14), vec3(0.72, 0.36, 0.24), hash(vec3(floor(q), 2.0))) * (0.7 + 0.5 * noise(vec3(p * 30.0, 1.0))), gap);
    vec4 paint = paintOf(p, 1.0); float brick = 1.0 - 0.32 * (1.0 - gap) * (0.4 + 0.6 * noise(vec3(p * 3.0, 9.0))); paint.rgb *= brick;
    // the paint wells up out of the crack once it is bare
    float come = smoothstep(0.0, 0.55, since - 0.5 * noise(vec3(p * 2.3, 5.0)) + 0.1), bare = smoothstep(0.6, 0.9, noise(vec3(p * 0.9, uPaintSeed + 40.0))) * 0.8; vec3 tone = mix(old, paint.rgb, come * (1.0 - bare));
    // black draws a frame where white still stands beside it
    float here = step(uT, vTimes.y) * step(0.0, since), rag = 0.5 + 1.0 * noise(vec3(p * 7.0, 3.0)); tone = mix(tone, vec3(0.012, 0.01, 0.016), here * smoothstep(0.09 * rag + 0.012, 0.09 * rag, edge) * smoothstep(0.05, 0.4, since));
    if (uNameAt.z > 0.0 && vTimes.z > 0.5) { vec2 uv = (p - uNameAt.xy) / uNameAt.zw + 0.5; if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) { vec2 ink = texture2D(uName, vec2(vTimes.z > 1.5 ? 1.0 - uv.x : uv.x, uv.y)).rg; tone = mix(tone, vec3(0.012, 0.01, 0.016), ink.g); tone = mix(tone, vec3(1.0, 0.86, 0.22) * (0.85 + 0.25 * noise(vec3(p * 30.0, 1.0))), ink.r); paint.a = 0.5; } }
    vec3 bump = vec3(noise(vec3(p * 26.0, 1.0)), noise(vec3(p * 26.0, 5.0)), noise(vec3(p * 26.0, 9.0))) - 0.5; n = normalize(n + bump * 0.22); vec3 c = lit(tone, n, vAt, view, 0.45, 0.22 * paint.a) + tone * come * (0.16 + 0.14 * uKick + 0.5 * exp(-max(since, 0.0) * 2.0)); gl_FragColor = vec4(hazed(c, vAt), 1.0); }`;

/** One room. `clock` says when the crack reaches a place in the world and when a flake lets go: `{arrive(P), fall(P, arrival, chance)}`. */
export function buildRoom(light, shared, clock, seed) {
  const flake = {place: [], normal: [], more: [], pivot: [], out: [], kind: [], index: []}, core = {place: [], normal: [], more: [], times: []}, puffs = []; let count = 0, patch = 0;
  const e = 0.004, a = V(), b = V(), c = V();
  // `map(u, v)` gives a surface's place in the world; `face(P)` a direction its front has to look to
  const skin = (map, us, vs, {cell = 0.6, kind = 0, thick = 0.045, face, named = 0, still = false, u = 0} = {}) => {
    patch += 1; const list = cutFlakes(us, vs, cell, seed * 7.3 + patch * 3.1), frameAt = (x, y) => { const P = map(x, y), du = a.subVectors(map(x + e, y), map(x - e, y)), dv = b.subVectors(map(x, y + e), map(x, y - e)), n = c.crossVectors(du, dv).normalize(); if (n.dot(face(P)) < 0) n.negate(); return {P, n: n.clone()}; };
    for (const one of list) { const {P, n} = frameAt(...one.middle); one.at = P; one.n = n; one.seed = chance(one.middle[0] * 3.1, one.middle[1] * 5.3, seed); one.arrive = clock.arrive(P); one.fall = still ? NEVER : clock.fall(P, one.arrive, one.seed); }
    for (const one of list) {
      const ring = one.points.map(([x, y, beside]) => { const at = frameAt(x, y); return {...at, x, y, beside, arrive: clock.arrive(at.P)}; }), first = count, size = ring.length, [mx, my] = one.middle;
      const push = (P, n, x, y, edge, when) => { flake.place.push(P.x, P.y, P.z); flake.normal.push(n.x, n.y, n.z); flake.more.push(x + u, y, edge, when); flake.pivot.push(one.at.x, one.at.y, one.at.z, one.fall); flake.out.push(one.n.x, one.n.y, one.n.z, one.seed); flake.kind.push(kind); count += 1; }, sunk = (p, n, x = mx, y = my) => { const rim = min(x - us[0], us[1] - x, y - vs[0], vs[1] - y) < 0.002, to = p.clone().addScaledVector(n, -thick); return rim ? to.addScaledVector(one.at.clone().sub(p).normalize(), thick * 0.9) : to; };
      push(one.at, one.n, mx, my, one.near, one.arrive); for (const p of ring) push(p.P, p.n, p.x, p.y, 0, p.arrive);
      for (const p of ring) { const out = p.P.clone().sub(one.at); out.addScaledVector(p.n, -out.dot(p.n)).normalize(); push(p.P, out, p.x, p.y, -1, 0); push(sunk(p.P, p.n, p.x, p.y), out, p.x, p.y, -1, 0); }
      const back = count, away = one.n.clone().negate(); push(sunk(one.at, one.n), away, mx, my, -2, 0); for (const p of ring) push(sunk(p.P, p.n, p.x, p.y), away, p.x, p.y, -2, 0);
      for (let k = 0; k < size; k += 1) {
        const m = (k + 1) % size, s = first + 1 + size + k * 2, r = first + 1 + size + m * 2; flake.index.push(first, first + 1 + k, first + 1 + m, s, s + 1, r, r, s + 1, r + 1, back, back + 1 + m, back + 1 + k);
        const beside = ring[k].beside, other = beside < 0 ? -NEVER : list[beside].fall;
        for (const [q, edge] of [[{P: one.at, n: one.n, x: mx, y: my}, one.near], [ring[k], 0], [ring[m], 0]]) { const P = sunk(q.P, q.n); core.place.push(P.x, P.y, P.z); core.normal.push(q.n.x, q.n.y, q.n.z); core.more.push(q.x + u, q.y, edge, 0); core.times.push(one.fall, other, named); }
      }
      if (one.fall < NEVER && one.seed > 0.55) puffs.push([one.at, one.fall, one.seed, one.n]);
    }
  };
  const finish = () => {
    const group = new THREE.Group(), put = (geometry, name, list, size) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    const front = new THREE.BufferGeometry(); put(front, "position", flake.place, 3); put(front, "normal", flake.normal, 3); put(front, "aPlace", flake.more, 4); put(front, "aPivot", flake.pivot, 4); put(front, "aOut", flake.out, 4); put(front, "aKind", flake.kind, 1); front.setIndex(flake.index);
    const under = new THREE.BufferGeometry(); put(under, "position", core.place, 3); put(under, "normal", core.normal, 3); put(under, "aPlace", core.more, 4); put(under, "aTimes", core.times, 3);
    for (const mesh of [new THREE.Mesh(front, shared.flakes), new THREE.Mesh(under, shared.core)]) { mesh.frustumCulled = false; mesh.layers.enable(1); group.add(mesh); }
    if (puffs.length) group.add(buildPuffs(light, puffs));
    group.count = count; return group;
  };
  return {skin, finish};
}
export function buildShared(light) {
  const uniforms = {...light, uMode: {value: 0}, uGlow: {value: 1}, uName: {value: paintName()}, uNameAt: {value: new THREE.Vector4(0, 0, 0, 0)}};
  return {uniforms, flakes: new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: FLAKE_VERTEX, fragmentShader: FLAKE_FRAGMENT}), core: new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: CORE_VERTEX, fragmentShader: CORE_FRAGMENT})};
}
function paintName() {
  const pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 320}).getContext("2d");
  pen.fillStyle = "#000"; pen.fillRect(0, 0, 1024, 320); pen.font = "900 210px 'Arial Black', Impact, sans-serif"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.lineJoin = "round"; pen.transform(1, -0.06, -0.12, 1, 30, 30);
  pen.strokeStyle = "#0f0"; pen.lineWidth = 46; pen.strokeText("PJ ABSI", 512, 165, 900); pen.globalCompositeOperation = "lighter"; pen.fillStyle = "#f00"; pen.fillText("PJ ABSI", 512, 165, 900);
  return new THREE.CanvasTexture(pen.canvas);
}
// Plaster dust: where a flake lets go, and where it strikes the floor
function buildPuffs(light, list) {
  const few = list.length > 420 ? list.filter((_, n) => n % Math.ceil(list.length / 420) === 0) : list, from = [], seed = [];
  for (const [at, when, chance_, n] of few) { const g = 6.4, up = n.y > 0.5 ? 2.6 + 2.4 * chance_ : 0.15 + 0.5 * chance_, land = (up + Math.sqrt(up * up + 2 * g * max(at.y - 0.03, 0))) / g, push = 0.5 + 1.5 * chance_; from.push(at.x, at.y, at.z, when); seed.push(chance_, 0, 0, 0); from.push(at.x + n.x * push * land * 0.7, 0.1, at.z + n.z * push * land * 0.7, when + land); seed.push(chance_, 1, 0, 0); }
  const geometry = new THREE.InstancedBufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.setAttribute("aFrom", new THREE.InstancedBufferAttribute(new Float32Array(from), 4)); geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(seed), 4)); geometry.instanceCount = from.length / 4;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: light, transparent: true, depthWrite: false,
    vertexShader: "uniform float uT; attribute vec4 aFrom, aSeed; varying vec2 vUv; varying float vAge, vSeed; varying vec3 vAt; void main() { float s = uT - aFrom.w; vAge = s < 0.0 ? 2.0 : s / (1.1 + 1.2 * aSeed.x); vSeed = fract(aSeed.x * 17.3 + aSeed.y * 0.4); float big = (0.1 + (0.5 + 0.7 * aSeed.y) * (1.0 - exp(-max(s, 0.0) * 2.4))) * (0.6 + aSeed.x * 0.7); vec3 at = aFrom.xyz; at.y = max(at.y + (aSeed.y > 0.5 ? 0.35 * s : -0.8 * s * s), big * 0.3); vUv = position.xy; vAt = at; vec4 seen = viewMatrix * vec4(at, 1.0); seen.xy += position.xy * big; gl_Position = vAge > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen; }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec2 vUv; varying float vAge, vSeed; varying vec3 vAt; void main() { float r = length(vUv) + (fbm(vec3(vUv * 1.8 + vSeed * 30.0, vAge * 1.4)) - 0.5) * 1.1, thick = smoothstep(1.0, 0.1, r) * (1.0 - vAge) * (1.0 - vAge) * smoothstep(0.4, 1.8, distance(cameraPosition, vAt)); vec3 n = normalize(vec3(0.0, 1.0, 0.0) + uSunWay * 0.5); gl_FragColor = vec4(hazed(vec3(0.95, 0.93, 0.9) * (airAt(n, vAt) + uSunCol * uSunPower * 0.35), vAt), thick * 0.34); }`}));
  mesh.frustumCulled = false; mesh.renderOrder = 8;
  return mesh;
}
export {PI, V, abs, cos, floor, hypot, max, min, sin};
