// The desert of `deadroad`, marched: one dead straight road at night, a white line that is the only lamp, and a truck whose sides are walls of loudspeakers.
// Everything is described in the road's own measure `q`: x across, y over the ground, z along the road from the eye on. `bend` rolls that measure up, so the
// same road stands up ahead and closes to a wheel overhead. `none` is always 0: added to the start of a loop, it keeps Windows' shader compiler from unrolling it.

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `precision highp float;
uniform vec3 eye, truck, hot, high_, lineColour, moon; uniform mat3 turn; uniform vec2 size; uniform vec2 kicks[4]; uniform float bands[64];
uniform float lens, time, way, bend, fall, truckSize, truckWay, line, kick, shake, dust, cover, runner, nameAt, sky_, moonlight; uniform int none; uniform sampler2D named;

const float ROAD = 5.4, POST = 24.0, DASH = 12.0, DEEP = -46.0;
vec3 halo; float bent_;

float hash1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(0.12334, 0.34545)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.1370)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm2(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.1 + 7.0) * 0.3 + noise2(p * 4.3 + 3.0) * 0.15; }
float band(float share) { return bands[int(clamp(share, 0.0, 0.999) * 64.0)]; }

// ---- the road's measure, and back ----
vec3 toRoad(vec3 p) { if (bend < 0.00025) { bent_ = 0.0; return vec3(p.xy, -p.z); } float r = 1.0 / bend; vec2 v = vec2(-p.z, r - p.y); bent_ = atan(v.x, v.y); return vec3(p.x, r - length(v), bent_ * r); }
vec3 turnIn(vec3 d, float a) { float c = cos(a), s = sin(a), f = -d.z; return vec3(d.x, d.y * c - f * s, f * c + d.y * s); }
vec3 turnOut(vec3 d, float a) { float c = cos(a), s = sin(a); return vec3(d.x, d.y * c + d.z * s, -(d.z * c - d.y * s)); }

// ---- the desert ----
float hole(vec2 g) { if (fall < 0.001) return 0.0; float edge = noise2(g * 0.055 + 11.0) * 0.72 + noise2(g * 0.23) * 0.28; return smoothstep(0.0, 0.05, fall * 1.28 - 0.28 * smoothstep(60.0, 0.0, abs(g.x)) * (1.0 - fall) - edge); }
float land(vec3 q) {
  vec2 g = vec2(q.x, q.z + way); float ax = abs(q.x), flat_ = bend > 0.00025 ? 1.0 - smoothstep(2.35, 2.95, abs(q.z * bend)) : 1.0, h = 0.0;
  if (ax > 6.0) {
    h = (noise2(g * vec2(0.05, 0.03)) * 4.6 + noise2(g * 0.16) * 0.7) * smoothstep(6.0, 40.0, ax);
    if (ax > 40.0) { float m = noise2(g * vec2(0.0125, 0.0085) + 3.7); h += (smoothstep(0.55, 0.61, m) * 0.62 + smoothstep(0.66, 0.7, m) * 0.38) * 36.0 * smoothstep(42.0, 74.0, ax); }
    h += shake * 0.5 * sin(ax * 0.85 - time * 21.0) * smoothstep(6.0, 9.0, ax) * exp(-ax * 0.045);
  }
  return mix(h * flat_ - 0.04, DEEP, hole(g));
}

// ---- the white line's pieces: a wave of them jumps on every kick and runs away to the horizon ----
float hop(float far) { float up = 0.0; for (int k = none; k < 4; k++) { float w = (kicks[k].x * 150.0 - abs(far)) / 10.0; up += kicks[k].y * exp(-w * w) * (0.35 + 0.65 * smoothstep(0.0, 14.0, abs(far))); } return min(up, 1.3) * 1.15; }
float box(vec3 p, vec3 b, float r) { vec3 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0) - r; }

// ---- the truck, in its own measure: front at +z, the ground at 0 ----
float inset(vec2 c, float r, float push) { float l = length(c); if (l > r) return 0.0; float bowl = 0.42 * r * (1.0 - l / r), dome = l < 0.32 * r ? 0.42 * r - sqrt(max(0.1156 * r * r - l * l, 0.0)) * 0.95 : bowl; return min(smoothstep(r, r * 0.93, l) * 0.03 + min(bowl, dome) - push * r * 0.22 * smoothstep(r, r * 0.6, l), 0.5 * r); }
vec2 cone(vec3 p, out float cell) { vec2 u = vec2(p.z + 9.0, p.y - 1.27) / 1.36; vec2 id = clamp(floor(u), vec2(0.0), vec2(8.0, 1.0)); cell = id.x + id.y * 9.0; return (u - id - 0.5) * 1.36; }
vec2 pick(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
vec2 truckAt(vec3 p) {
  float shell = box(p - vec3(0.0, 2.2, 0.1), vec3(1.55, 2.4, 9.9), 0.0); if (shell > 1.2) return vec2(shell, 1.0);
  vec3 m = vec3(abs(p.x), p.yz);
  float b = box(p - vec3(0.0, 2.65, -3.0), vec3(1.3, 1.5, 6.35), 0.06), cell; vec2 c = cone(p, cell);
  if (p.z < -9.0) b += inset(p.xy - vec2(0.0, 2.65), 1.12, band(0.03)); else if (m.x > 0.9 && p.z < 3.25) b += inset(c, 0.61, band(cell / 18.0));
  vec2 d = vec2(b * 0.62, 4.0);
  float body = box(p - vec3(0.0, 1.62, 7.75), vec3(0.82 - 0.05 * (p.z - 7.75), 0.62, 1.62), 0.16);
  body = min(body, box(p - vec3(0.0, 2.15, 5.55), vec3(1.14, 1.25, 0.95), 0.16)); body = min(body, box(p - vec3(0.0, 2.55, 4.25), vec3(1.2, 1.6, 0.6), 0.2));
  body = min(body, box(m - vec3(1.06, 1.02, 7.85), vec3(0.27, 0.3, 0.98), 0.24)); d = pick(d, vec2(body, 1.0));
  float chrome = box(p - vec3(0.0, 0.62, 9.5), vec3(1.3, 0.24, 0.14), 0.1); chrome = min(chrome, max(length(m.xz - vec2(1.36, 3.5)) - 0.1, abs(p.y - 2.7) - 1.95));
  chrome = min(chrome, max(length(m.xy - vec2(1.05, 0.86)) - 0.3, abs(p.z - 5.75) - 0.42)); d = pick(d, vec2(chrome, 2.0));
  float grille = box(p - vec3(0.0, 1.58, 9.38), vec3(0.68, 0.6, 0.07), 0.03); d = pick(d, vec2(grille, 7.0));
  float lamp = min(length(m - vec3(1.05, 1.3, 9.0)) - 0.2, length(m - vec3(1.05, 0.98, 8.95)) - 0.16); d = pick(d, vec2(lamp, 5.0));
  float roof = length(vec3(m.x - 0.35 * clamp(floor(m.x / 0.35 + 0.5), 0.0, 3.0), p.y - 3.5, p.z - 6.2)) - 0.055; d = pick(d, vec2(roof, 8.0));
  float tail = box(m - vec3(1.05, 1.02, -9.38), vec3(0.2, 0.08, 0.05), 0.03); d = pick(d, vec2(tail, 9.0));
  float wheel = 9.0; for (int k = none; k < 5; k++) { float z = k == 0 ? 7.85 : k == 1 ? 4.7 : k == 2 ? 3.45 : k == 3 ? -6.4 : -7.65; vec2 w = vec2(length(p.yz - vec2(0.53, z)) - 0.52, abs(m.x - 1.02) - 0.24); wheel = min(wheel, length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - 0.02); }
  d = pick(d, vec2(wheel, 3.0));
  return pick(d, vec2(box(p - vec3(0.0, 1.0, -0.5), vec3(0.45, 0.13, 8.8), 0.02), 3.0));
}
vec3 toTruck(vec3 q) { vec3 p = q - truck; p.z *= truckWay; p.x *= truckWay; return p / truckSize; }

// ---- all things: distance and what it is. 1 to 9 the truck, 10 sand, 11 road, 12 the line, 13 post, 14 its glass ----
vec2 world(vec3 p, bool isShine) {
  vec3 q = toRoad(p); float s = q.z + way;
  vec2 d = vec2((q.y - land(q)) * (fall > 0.001 && fall < 0.999 ? 0.22 : abs(q.x) > 38.0 ? 0.42 : 0.7), 10.0);
  d = pick(d, vec2(box(q - vec3(0.0, -0.6, q.z), vec3(ROAD, 0.6, 1.0), 0.05), 11.0));
  if (line > 0.001) {
    float n = floor(s / DASH), mid = (n + 0.5) * DASH - way, up = hop(mid); vec3 r = q - vec3(0.0, 0.03 + up, mid); float l = box(r, vec3(0.085 + 0.03 * up, 0.03 + 0.05 * up, 2.3), 0.03);
    d = pick(d, vec2(min(l, DASH - 2.3 - abs(r.z)), 12.0)); if (isShine) halo += lineColour * line * (0.4 + 1.2 * up) * 0.0028 / (l * l + 0.02) * min(d.x + 0.02, 1.2);
  }
  float z = s - POST * floor(s / POST + 0.5); vec3 o = vec3(abs(q.x) - 5.05, q.y, z); float post = box(o - vec3(0.0, 0.45, 0.0), vec3(0.06, 0.5, 0.025), 0.02); d = pick(d, vec2(min(post, POST * 0.5 - abs(z) + 0.4), 13.0));
  float glass = box(o - vec3(0.0, 0.8, 0.0), vec3(0.045, 0.08, 0.04), 0.01); d = pick(d, vec2(glass, 14.0));
  if (truckSize > 0.01) { vec2 k = truckAt(toTruck(q)); d = pick(d, vec2(k.x * truckSize, k.y)); }
  return d;
}

// ---- the sky: stars, the milk of them, and the horizon that sits there: its glow is the equalizer ----
vec3 sky(vec3 rd) {
  float el = rd.y, az = atan(rd.x, -rd.z), fold = abs(az) > 1.5708 ? 3.14159 - abs(az) : abs(az); vec3 c = mix(high_ * 0.05, high_ * 0.012, smoothstep(0.0, 0.6, el));
  vec3 a = rd * 95.0, i = floor(a); float star = hash3(i); vec3 f = fract(a) - 0.5; c += vec3(0.75, 0.85, 1.0) * smoothstep(0.985, 1.0, star) * smoothstep(0.32, 0.02, length(f + 0.25 * (hash3(i + 7.0) - 0.5))) * (0.5 + 2.0 * hash3(i + 3.0)) * smoothstep(-0.02, 0.18, abs(el));
  float side = dot(rd, normalize(vec3(0.72, -0.45, 0.35))) * 4.2, milk = exp(-side * side); c += mix(high_, vec3(0.6, 0.55, 0.7), 0.5) * milk * (0.02 + 0.16 * pow(noise3(rd * 5.0) * 0.6 + noise3(rd * 13.0) * 0.4, 2.2));
  float n = fold / 0.042, k = floor(n), level = band(k / 37.0), tall = 0.012 + 0.36 * level * level + 0.05 * level, in_ = smoothstep(0.03, 0.16, fract(n)) * smoothstep(0.97, 0.84, fract(n)), up = max(el, 0.0) / tall;
  float bar = in_ * smoothstep(1.0, 0.86, up) * (0.45 + 0.55 * smoothstep(0.25, 0.5, abs(fract(el * 62.0) - 0.5) * 2.0)); vec3 tint = mix(hot, high_ * 1.4, smoothstep(0.0, 0.26, el));
  c += tint * bar * (0.55 + 1.3 * level) * sky_; c += hot * (0.16 + 0.3 * band(0.04)) * exp(-abs(el) * 15.0) * sky_;
  float m = dot(rd, vec3(moon.xy, -moon.z)); c += vec3(0.8, 0.88, 1.0) * (smoothstep(0.99955, 0.9997, m) * 3.2 * (0.7 + 0.3 * noise3(rd * 60.0)) + 0.05 * exp((m - 1.0) * 90.0));
  return c;
}

// ---- light ----
vec3 lampPlace() { return truck + vec3(0.0, 1.2, 9.6 * truckWay) * truckSize; }
float lampOn(vec3 q) { if (truckSize < 0.01) return 0.0; vec3 v = q - lampPlace(); float r = length(v); vec3 n = v / r; float ahead = dot(n, normalize(vec3(0.0, -0.045, truckWay))); return smoothstep(0.8, 0.985, ahead) * 90.0 * truckSize * truckSize / (r * r + 9.0 * truckSize * truckSize); }
vec3 lineOn(vec3 q, vec3 n) { float up = 0.45 + 1.1 * hop(q.z); vec2 l = vec2(-q.x, up - q.y); float r2 = dot(l, l); return lineColour * line * max(dot(n.xy, l / sqrt(r2)) * 0.8 + 0.2, 0.0) * (0.55 + up * 1.1) / (r2 * 0.3 + 0.9); }
float truckShade(vec3 q, vec3 l) { if (truckSize < 0.01) return 1.0; float t = 0.15 * truckSize, s = 1.0; for (int k = none; k < 14; k++) { float d = truckAt(toTruck(q + l * t)).x * truckSize; s = min(s, 7.0 * d / t); if (s < 0.02 || t > 26.0 * truckSize) break; t += clamp(d, 0.1 * truckSize, 3.0 * truckSize); } return clamp(s, 0.0, 1.0); }

// a runner's prints in the sand over the road: they come towards the eye, and nobody makes them
float prints(vec2 g) {
  if (runner < -1e4) return 0.0; float k = floor(g.y / 1.18), foot = mod(k, 2.0); if ((k + 0.5) * 1.18 < runner) return 0.0;
  vec2 p = vec2(g.x - 0.95 - (foot - 0.5) * 0.36, -(g.y - (k + 0.5) * 1.18)); p /= 1.35; p.x += (foot - 0.5) * p.y * 0.18; float sole = length(p / vec2(0.062 + 0.012 * p.y, 0.1) - vec2(0.0, 0.62)) - 1.0, heel = length(p / vec2(0.047, 0.062) + vec2(0.0, 1.35)) - 1.0, arch = length(p / vec2(0.036, 0.1)) - 1.0;
  float d = min(min(sole, heel), arch); return smoothstep(0.12, -0.12, d) - 0.45 * smoothstep(0.55, 0.12, d) * step(0.0, d) + 0.16 * smoothstep(0.0, -0.1, d) * sin(p.y * 210.0);
}
float grainHeight(vec2 g) { return 0.05 * sin(g.y * 5.2 + g.x * 1.7 + 5.0 * noise2(g * 0.5)) * smoothstep(0.3, 0.7, noise2(g * 0.21)) + 0.06 * noise2(g * 3.1); }

// What a surface asks for besides its own light: its colour under the white line (lineBase, on the side lineSide), and what it mirrors. Both are worked out
// once at the end for every kind of surface, since a shader that holds the sky and the line's light many times over is too long for the graphics card's compiler
vec3 lineBase, lineSide, mirrorWay, mirrorTint;

vec3 shadeGround(vec3 q, vec3 rd, float a, float t, float what) {
  vec2 g = vec2(q.x, q.z + way), e = vec2(0.03 + 0.004 * t, 0.0); float ax = abs(q.x), near_ = exp(-t * 0.035); vec3 n = vec3(0, 1, 0), base, glowing = vec3(0.0); float gloss = 0.0;
  if (what > 10.5) {
    if (q.y < -0.06) { n = vec3(sign(q.x), 0.0, 0.0); base = vec3(0.09, 0.07, 0.06) * (0.5 + noise2(vec2(q.y * 9.0, g.y * 0.8))); }
    else {
      float drift = smoothstep(0.42, 0.62, fbm2(g * vec2(0.55, 0.13)) + 0.34 * smoothstep(3.2, 5.4, ax) - 0.12) * (0.55 + 0.45 * smoothstep(3.0, 5.0, ax)); drift = max(drift, cover * smoothstep(0.1, 0.42, fbm2(g * 0.8) + cover * 0.4));
      float worn = noise2(g * vec2(1.3, 0.24)), stone = noise2(g * 26.0), crack = smoothstep(0.03, 0.0, abs(noise2(g * vec2(0.42, 0.3) + 0.35 * noise2(g * 2.3)) - 0.5)) * near_; base = vec3(0.036, 0.036, 0.04) * (0.65 + 0.5 * worn + 0.5 * stone * near_) * (1.0 - 0.75 * crack);
      float edge = smoothstep(0.075 + 0.0012 * t, 0.045, abs(ax - 4.72)) * (0.35 + 0.65 * smoothstep(0.25, 0.5, noise2(g * vec2(7.0, 1.4)))); base = mix(base, vec3(0.5), edge * 0.8);
      vec2 w = vec2((q.x - 0.0) / 6.4 + 0.5, (g.y - nameAt) / 7.0); if (w.x > 0.0 && w.x < 1.0 && w.y > 0.0 && w.y < 1.0) base = mix(base, vec3(0.62), texture2D(named, w).r * (0.55 + 0.45 * smoothstep(0.2, 0.45, noise2(g * 6.0))));
      base = mix(base, vec3(0.27, 0.19, 0.125) * (0.75 + 0.4 * noise2(g * 9.0)), drift); gloss = (1.0 - drift) * (1.0 - 0.5 * stone * near_);
      float h0 = 0.05 * stone * (1.0 - drift) + drift * grainHeight(g) - 0.045 * prints(g) * cover, hx = 0.05 * noise2((g + e.xy) * 26.0) * (1.0 - drift) + drift * grainHeight(g + e.xy) - 0.045 * prints(g + vec2(0.012, 0.0)) * cover, hz = 0.05 * noise2((g + e.yx) * 26.0) * (1.0 - drift) + drift * grainHeight(g + e.yx) - 0.045 * prints(g + vec2(0.0, 0.012)) * cover;
      n = normalize(vec3((h0 - hx) / (cover > 0.3 ? 0.03 : e.x) * 0.5 * near_, 1.0, (h0 - hz) / (cover > 0.3 ? 0.03 : e.x) * 0.5 * near_)); base *= 1.0 - 0.6 * max(prints(g), 0.0) * cover;
    }
  } else {
    float w = 0.05 + 0.006 * t; vec3 high3 = vec3(0.0); for (int k = none; k < 3; k++) high3[k] = land(q + vec3(k == 1 ? w : 0.0, 0.0, k == 2 ? w : 0.0)); n = normalize(vec3(high3.x - high3.y, w, high3.x - high3.z)); float b0 = grainHeight(g); n = normalize(n + vec3(b0 - grainHeight(g + e.xy), 0.0, b0 - grainHeight(g + e.yx)) / e.x * 0.5 * near_);
    float cliff = smoothstep(0.75, 0.45, n.y), layer = noise2(vec2(q.y * 0.9 + 2.0 * noise2(g * 0.05), 3.0)); base = mix(vec3(0.29, 0.205, 0.135) * (0.7 + 0.5 * fbm2(g * 0.35)), mix(vec3(0.17, 0.085, 0.055), vec3(0.3, 0.17, 0.1), layer) * (0.6 + 0.6 * noise2(vec2(q.y * 2.3, g.y * 0.4 + g.x * 0.4))), cliff);
    // far below: the other dead straight roads, each lit by a sound of its own
    if (q.y < DEEP + 6.0) { float id = floor(q.x / 13.0 + 0.5), x = q.x - id * 13.0, level = band(min(abs(id) / 15.0, 1.0)), soft = 0.16 + 0.0022 * t, dash = smoothstep(0.32, 0.24, abs(fract(g.y / 24.0 + hash1(id)) - 0.5)); vec3 tint = mix(lineColour, mix(hot, high_, fract(id * 0.37)), 0.75);
      vec3 deep = vec3(0.004, 0.005, 0.008) + tint * level * (1.5 * smoothstep(soft, soft * 0.5, abs(x)) * mix(dash, 0.55, smoothstep(120.0, 320.0, t)) + 0.05 * exp(-abs(x) * 0.7)) * (0.6 + 1.6 * level) * 2.0; return deep * exp(-t * 0.003); }
    // steps in the cliffs glow with the deep sounds
    // on the rolled up road the sounds lie as ribs of light across the sand, from the road's edge out, and race round with it
    if (bend > 0.0003) { float rib = g.y - 12.0 * floor(g.y / 12.0 + 0.5), k = mod(floor(g.y / 12.0 + 0.5), 32.0), level = band(abs(k - 16.0) / 17.0), far = 6.0 + 58.0 * level * level + 8.0 * level, soft = 0.12 + 0.0016 * t; vec3 tint = mix(hot, high_ * 1.5, smoothstep(6.0, 40.0, ax));
      glowing = tint * smoothstep(far, far - 1.5, ax) * smoothstep(5.8, 6.4, ax) * (2.6 * smoothstep(soft, soft * 0.4, abs(rib)) + 0.32 * exp(-abs(rib) * 0.7)) * (0.5 + 1.1 * level) * min(bend * 61.0, 1.0); }
    base *= 1.0 + 0.7 * cliff * band(0.05);
  }
  float lamp = lampOn(q), shade = truckShade(q + n * 0.05, moon); vec3 l = truckSize > 0.01 ? normalize(lampPlace() - q) : vec3(0, 1, 0);
  lamp = min(lamp, truckSize > 2.0 ? 0.5 : 0.75);
  vec3 c = glowing + base * (vec3(0.36, 0.5, 0.86) * max(dot(n, moon), 0.0) * 0.95 * moonlight * shade + high_ * (0.13 + 0.45 * min(bend * 61.0, 1.0)) + hot * 0.3 * min(bend * 61.0, 1.0) * exp(-ax * 0.05) + hot * 0.07 * (0.4 + band(0.04)) * sky_ + vec3(1.0, 0.86, 0.66) * lamp * (0.12 + max(dot(n, l), 0.0))); lineBase = base; lineSide = n;
  if (truckSize > 0.01) { vec3 k = toTruck(q); c += base * vec3(1.6, 0.06, 0.03) * 0.7 / (dot(k - vec3(0, 0.3, -10.2), k - vec3(0, 0.3, -10.2)) + 0.6); }
  if (gloss > 0.01) { vec3 r = reflect(rd, normalize(mix(vec3(0, 1, 0), n, 0.25))); float f = pow(1.0 - clamp(-rd.y, 0.0, 1.0), 13.0) * gloss; mirrorWay = turnOut(r, a); mirrorTint = vec3(f * 0.75 * (bend > 0.004 ? 0.25 : 1.0)); }
  return c;
}

vec3 shadeTruck(vec3 q, vec3 rd, float what, float a) {
  vec3 p = toTruck(q); vec2 e = vec2(0.004, -0.004); vec3 n = vec3(0.0); for (int k = none; k < 4; k++) { vec3 w = k == 0 ? e.xyy : k == 1 ? e.yyx : k == 2 ? e.yxy : e.xxx; n += w * truckAt(p + w).x; } n = normalize(n + 1e-9); vec3 m = n; m.z *= truckWay; m.x *= truckWay;
  if (what > 4.5 && what < 5.5) return vec3(1.0, 0.9, 0.74) * (truckSize > 2.0 ? 2.2 : 3.0 + 9.0 * pow(max(n.z, 0.0), 2.0)) * (0.8 + 0.5 * kick);
  if (what > 7.5 && what < 8.5) return vec3(1.0, 0.45, 0.08) * 3.5;
  if (what > 8.5) return vec3(1.0, 0.05, 0.02) * (3.0 + 3.0 * kick);
  float ao = mix(0.45, 1.0, smoothstep(0.5, 1.5, p.y)), rough = 0.1, metal = 0.0; vec3 base = vec3(0.16, 0.012, 0.016), glow = vec3(0.0); if (what > 0.5 && what < 1.5) { float stripe = smoothstep(0.02, 0.0, abs(p.y - 1.62) - 0.05) * step(0.6, abs(n.x)); base = mix(base, vec3(0.7), stripe); metal = 0.12; if (p.z > 6.1 && p.z < 6.7 && p.y > 2.3 && n.z > 0.4 || abs(n.x) > 0.7 && p.y > 2.35 && p.y < 3.1 && p.z > 5.0 && p.z < 6.2) { base = vec3(0.01); metal = 0.35; } base *= 0.8 + 0.4 * noise3(p * 6.0); }
  else if (what < 2.5) { base = vec3(0.32); metal = 0.85; } else if (what < 3.5) { base = vec3(0.022) * (0.7 + 0.6 * noise3(p * 22.0)); rough = 0.8; float hub = length(p.yz - vec2(0.53, p.z > 6.0 ? 7.85 : p.z > 4.07 ? 4.7 : p.z > 0.0 ? 3.45 : p.z > -7.02 ? -6.4 : -7.65)); if (hub < 0.3 && abs(p.x) > 1.2) { base = vec3(0.3); metal = 0.7; } }
  else if (what < 4.5) {
    float cell; vec2 c = cone(p, cell); float r = 0.61, level; if (p.z < -9.0) { c = p.xy - vec2(0.0, 2.65); r = 1.12; level = band(0.03); } else level = band(cell / 18.0); bool isFace = abs(p.x) > 0.7 || p.z < -9.0; float l = length(c) / r;
    base = vec3(0.035, 0.033, 0.036) * (0.8 + 0.4 * noise3(p * 40.0)); rough = 0.6;
    if (isFace && l < 1.12) { float ring = smoothstep(0.045, 0.02, abs(l - 1.0)), ribs = 0.5 + 0.5 * sin(l * 46.0); base = mix(vec3(0.05, 0.045, 0.045) * (0.6 + 0.5 * ribs), vec3(0.42), ring * 0.6); if (l < 0.34) { base = vec3(0.12); metal = 0.35; } vec3 tint = mix(hot, high_ * 1.2, fract(cell * 0.21)); glow = tint * level * level * (2.6 * smoothstep(0.05, 0.0, abs(l - 0.93)) + 0.9 * smoothstep(0.95, 0.3, l) * smoothstep(0.28, 0.4, l)); }
  } else if (what < 7.5) { float n1 = floor((p.x + 0.68) / 0.085), in_ = smoothstep(0.1, 0.25, fract((p.x + 0.68) / 0.085)) * smoothstep(0.95, 0.8, fract((p.x + 0.68) / 0.085)), level = band(abs(n1 - 7.5) / 8.0), up = (p.y - 0.98) / 1.2; base = vec3(0.3) * in_; metal = 0.7; glow = mix(hot, vec3(1.0, 0.9, 0.7), up * 0.5) * in_ * smoothstep(level * 1.05 + 0.04, level * 1.05 - 0.02, up) * (0.8 + 2.4 * level); }
  vec3 r = reflect(rd, m); float f = metal + (1.0 - metal) * 0.05 + (1.0 - metal) * 0.4 * pow(1.0 - max(dot(-rd, m), 0.0), 5.0); f *= 1.0 - rough;
  mirrorWay = turnOut(r, a); mirrorTint = f * ao * mix(vec3(1.0), base * 2.4, metal); vec3 seen = vec3(0.0); if (r.y < 0.0) { float under = smoothstep(0.0, -0.08, r.y); seen = vec3(0.03, 0.025, 0.02) * under; mirrorTint *= 1.0 - under; float w = -q.y / min(r.y, -0.02), x = q.x + r.x * w; seen += lineColour * line * 1.4 * exp(-x * x * 5.0); }
  lineBase = base * (1.0 - metal * 0.6) * ao * 1.4; lineSide = m;
  return base * (1.0 - metal * 0.6) * (vec3(0.36, 0.5, 0.86) * max(dot(m, moon), 0.0) * 0.9 + high_ * 0.07 + hot * 0.12 * (0.5 + 0.5 * m.z) * sky_ + (truckSize > 2.0 ? vec3(0.9, 0.75, 0.6) * (0.12 + 0.5 * max(-m.z, 0.0)) + high_ * max(abs(m.x), m.y) * 0.8 : vec3(0.0))) * ao + seen * f * ao * mix(vec3(1.0), base * 2.4, metal) + glow;
}

void main() {
  vec2 at = (gl_FragCoord.xy * 2.0 - size) / size.y; vec3 rd = normalize(turn * vec3(at * lens, -1.0)); halo = vec3(0.0);
  float t = 0.05, what = 0.0, most = bend > 0.00025 ? 260.0 : 430.0; vec2 d = vec2(0.0);
  for (int k = none; k < 190; k++) { d = world(eye + rd * t, true); if (d.x < 0.0006 * t + 0.0008) { what = d.y + float(none); break; } t += min(d.x, 14.0); if (t > most) break; }
  if (what < 0.5 && t <= most) what = d.y;      // a look that only skims the sand ends on it, or the horizon would shine through under the hills
  vec3 p = eye + rd * t, c = vec3(0.0); lineBase = vec3(0.0); lineSide = vec3(0, 1, 0); mirrorWay = rd; mirrorTint = vec3(0.0);
  if (what < 0.5) { mirrorTint = vec3(1.0); t = most; }
  else {
    vec3 q = toRoad(p); float a = bent_; vec3 l = turnIn(rd, a);
    if (what < 9.5) c = shadeTruck(q, l, what, a);
    else if (what < 11.5) c = shadeGround(q, l, a, t, what);
    else if (what < 12.5) c = lineColour * (0.6 + 2.6 * line * (0.55 + 0.6 * hop(q.z)));
    else if (what < 13.5) { c = vec3(0.03); lineBase = vec3(0.35); lineSide = vec3(-sign(q.x), 0, 0); } else c = vec3(1.0, 0.5, 0.1) * (0.7 + 2.0 * line + 3.0 * kick * smoothstep(30.0, 0.0, abs(q.z)));
    float haze = 1.0 - exp(-pow(t / (bend > 0.00025 ? 420.0 : 250.0), 2.0) * 2.2); if (bend > 0.002) haze *= 0.35; c += lineBase * lineOn(q, lineSide); c = mix(c, hot * 0.1 * sky_ + high_ * 0.03, haze * smoothstep(DEEP, 0.0, q.y));
  }
  if (mirrorTint.x + mirrorTint.y + mirrorTint.z > 0.003) c += sky(mirrorWay) * mirrorTint;
  c += halo;

  // sand that blows over the road, the light of the lamps in it
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), reach = min(t, 46.0), step_ = reach / 14.0; vec3 air = vec3(0.0);
  for (int k = none; k < 14; k++) { vec3 q = toRoad(eye + rd * step_ * (float(k) + jitter)); float low = exp(-max(q.y, 0.0) * 1.3) * step(-0.4, q.y) * (1.0 - 0.7 * fall), thick = dust * low * smoothstep(0.42, 0.8, noise3(vec3(q.x * 0.55 - time * 2.6, q.y * 1.4, (q.z + way) * 0.16)));
    if (runner > -1e4) { vec3 v = q - vec3(0.95, 0.12, runner - way); thick += 0.5 * exp(-dot(v, v) * 5.0); }
    air += thick * step_ * (lineOn(q, vec3(0, 1, 0)) * 0.6 + vec3(0.07, 0.09, 0.14) + vec3(1.0, 0.86, 0.66) * min(lampOn(q), truckSize > 2.0 ? 0.25 : 1.2) * 0.5 + hot * 0.05); }
  c += air * 0.12;
  if (truckSize > 0.01) {   // the glare round each lamp that looks at the eye
    for (int k = none; k < 2; k++) { vec3 w = truck + vec3(k == 0 ? -1.05 : 1.05, 1.25, 9.2 * truckWay) * truckSize; if (bend > 0.00025) { float r = 1.0 / bend, a = w.z * bend; w = vec3(w.x, r - (r - w.y) * cos(a), (r - w.y) * sin(a)); } vec3 v = vec3(w.xy, -w.z) - eye; float r = length(v), b = dot(rd, v), off = length(v - rd * b) / truckSize, facing = smoothstep(0.1, 0.9, -v.z * -truckWay / r); if (b > 0.0 && t > r - 1.5 * truckSize) c += vec3(1.0, 0.84, 0.6) * facing * (truckSize > 2.0 ? 0.012 / (off * off + 0.012) + 0.03 * exp(-off * 1.6) : 0.05 / (off * off + 0.035) + 0.1 * exp(-off * 0.5)) * (0.8 + 0.6 * kick); }
  }
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;
