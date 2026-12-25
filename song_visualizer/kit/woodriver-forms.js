// The forms of `woodriver`, as distances. PLACE picks what is built into a program: 0 the valley cut from a plank with its river, boats and strings, 1 the fall through
// the rings of a tree, 2 the valley with the great guitar, 3 the night sea under the wood. Four small programs build many times faster than one large one.
// The driver copies each function into every place that calls it, so each form is called from one place only, in loops that begin at `none`, which is always 0.
export const FORMS = `
#define TAU 6.2831853
uniform vec2 size;
uniform int none;
uniform float time, grow, water, swell, drift, boatsOn, night, kick, loud, pixel, share, fall, seedBig, gap, bowlOn, closeUp;
uniform float bands[64];
uniform vec4 taps[4];          // where a beat touched the wood: x, z, how long ago, how strong
uniform vec3 eye, guitarAt, bowlAt, peaAt;

float hash1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(0.12334, 0.34545)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y); }
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0); return mix(mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y), mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float boxAt(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float bandOf(float k) { return bands[int(clamp(k, 0.0, 63.0))]; }

// what the last look met: 0 the wood of the land, 1 a tree, 2 a boat, 3 a flame, 4 a string, 5 the rail of the strings, 6 a pea, 7 the bowl, 8 the seed, 9 the guitar,
// 10 water that stands in the air, 11 a string of falling water, 12 the plank that splits
float met; vec4 own;
float reach;                   // how far a ray may step at most: something not looked at may stand that near

float middleOf(float z) { return 5.0 * sin(z * 0.05) + 2.2 * sin(z * 0.117 + 1.0); }
float wideOf(float z) { return 2.7 + 0.6 * sin(z * 0.09); }
// the rings a beat sends through the wood and the water
float tapped(vec2 p) { float h = 0.0; for (int k = none; k < 4; k++) { float w = length(p - taps[k].xy) - taps[k].z * 7.0; h += taps[k].w * exp(-taps[k].z * 1.1) * exp(-w * w * 1.6) * cos(w * 4.0); } return h; }

float ground(vec2 p) {
  float d = abs(p.x - middleOf(p.y)), w = wideOf(p.y), h = mix(-1.25, 0.35, smoothstep(w - 1.5, w + 1.0, d)), far = max(d - w - 2.2, 0.0), hill = noise2(p * 0.07) * 0.65 + noise2(p * 0.17 + 9.0) * 0.35;
  h += hill * hill * min(far * 0.8, 17.0) * 1.7;
  // cut in steps, as a carver takes one layer of the plank after the other
  float q = h / 0.9, f = fract(q); h = mix(h, (floor(q) + smoothstep(0.45, 1.0, f)) * 0.9, 0.6 * smoothstep(0.6, 1.4, h));
  return h * grow;
}

// a tree turned on a lathe, three units high
float treeForm(vec3 q, float h) {
  float r = length(q.xz), u = clamp((q.y - 0.7) / 2.5, 0.0, 1.0), wide = h < 0.36 ? 1.9 * sqrt(max(u * (1.0 - u), 0.0)) : h < 0.7 ? (1.0 - u) * 1.15 * (0.62 + 0.38 * (1.0 - fract(u * 3.0 - 0.001))) : 0.85 * sin(3.1416 * pow(u, 0.6));
  float crown = max((r - wide - 0.02 * sin(q.y * 26.0)) * 0.55, abs(q.y - 1.95) - 1.27), stem = max(r - 0.13 - 0.1 * exp(-max(q.y, 0.0) * 5.0), q.y - 1.3); return min(crown, stem);
}

// the things that carry a light, each about one unit long, the water at y = 0
float boatForm(vec3 q, float kind) {
  float d, r = length(q.xz), flame = length((q - vec3(0.0, 0.42, 0.0)) * vec3(1.0, 0.55, 1.0)) - 0.055; met = 2.0;
  if (kind < 1.0) { // a pea pod with three lit peas
    vec3 b = q - vec3(0.0, 0.16 + 0.22 * q.z * q.z, 0.0); float w = 0.33 * sqrt(max(0.0, 1.0 - b.z * b.z / 1.5)) + 0.01; float hull = length(b.xy) - w; d = max(abs(hull) - 0.022, b.y - 0.06) * 0.7; d = max(d, abs(b.z) - 1.2);
    float n = clamp(floor(q.z / 0.42 + 0.5), -1.0, 1.0), pea = length(q - vec3(0.0, 0.19 + 0.02 * n * n, n * 0.42)) - 0.2; if (pea < d) { d = pea; met = 6.0; } return d; }
  if (kind < 2.0) { // a cup
    float wall = 0.3 + 0.16 * smoothstep(-0.1, 0.5, q.y); d = max(abs(r - wall) - 0.02, abs(q.y - 0.2) - 0.3); d = min(d, max(r - wall, abs(q.y - 0.02) - 0.03)); vec3 k = q - vec3(0.52, 0.2, 0.0); d = min(d, length(vec2(length(k.xy) - 0.14, k.z)) - 0.03); d *= 0.85; }
  else if (kind < 3.0) { // a letter, folded to a boat
    float lift = 0.22 * abs(q.z) * abs(q.z), side = abs(q.x) - 0.12 - 0.42 * clamp(q.y + 0.1, 0.0, 0.5) * (1.0 - 0.55 * q.z * q.z); d = max(max(abs(side) - 0.012, q.y - 0.3 - lift), -q.y - 0.12); d = max(d, abs(q.z) - 1.0) * 0.75; float sail = max(abs(q.x) - 0.07 * (1.0 - q.y), max(abs(q.z) * 0.9 + q.y - 0.72, -q.y)) * 0.7; d = min(d, sail); flame = length((q - vec3(0.0, 0.42, 0.55)) * vec3(1.0, 0.55, 1.0)) - 0.055; }
  else if (kind < 4.0) { // a wooden spoon
    vec3 b = q - vec3(0.0, 0.1, 0.35); float shell = length(b * vec3(1.0, 1.5, 0.72)) - 0.38; d = max(abs(shell) - 0.025, b.y - 0.04) * 0.7; vec3 h = q - vec3(0.0, 0.14, -0.05); h.yz = rot(0.22) * h.yz; h.z -= clamp(h.z, -1.5, 0.0); d = min(d, length(h * vec3(0.7, 1.0, 1.0)) - 0.05); flame = length((q - vec3(0.0, 0.32, 0.35)) * vec3(1.0, 0.55, 1.0)) - 0.055; }
  else if (kind < 5.0) { // a music box with its lid up
    vec3 b = q - vec3(0.0, 0.14, 0.0); d = max(boxAt(b, vec3(0.34, 0.2, 0.5)) - 0.02, -boxAt(b - vec3(0.0, 0.08, 0.0), vec3(0.29, 0.2, 0.45))); vec3 l = q - vec3(-0.36, 0.36, 0.0); l.xy = rot(1.15) * l.xy; d = min(d, boxAt(l - vec3(0.32, 0.0, 0.0), vec3(0.34, 0.025, 0.5)) - 0.012); vec3 c = b - vec3(0.02, 0.1, 0.0); d = min(d, max(length(c.xy) - 0.11 + 0.012 * step(0.8, sin(c.z * 60.0) * sin(atan(c.y, c.x) * 9.0 + time * 3.0)), abs(c.z) - 0.36)); }
  else if (kind < 6.0) { // a thimble
    float wall = 0.36 - 0.14 * clamp(0.5 - q.y, 0.0, 0.7); d = max(abs(r - wall) - 0.022 + 0.008 * sin(q.y * 42.0) * sin(atan(q.z, q.x) * 22.0), abs(q.y - 0.14) - 0.34); d = min(d, max(r - wall, abs(q.y + 0.16) - 0.04)) * 0.8; d = min(d, length(vec2(r - 0.37, q.y - 0.46)) - 0.035); }
  else if (kind < 7.0) { // a pair of glasses
    vec3 b = q - vec3(0.0, 0.3, 0.0); b.x = abs(b.x); d = length(vec2(length(b.xy - vec2(0.38, 0.0)) - 0.29, b.z)) - 0.03; vec3 h = b - vec3(0.0, 0.05, 0.0); h.x -= clamp(h.x, 0.0, 0.1); d = min(d, length(h) - 0.028); vec3 g = b - vec3(0.67, 0.06, 0.0); g.z -= clamp(g.z, 0.0, 1.0); g.y += 0.12 * smoothstep(0.7, 1.0, b.z); d = min(d, length(g) - 0.024); float raft = max(length((q - vec3(0.0, -0.08, 0.3)) * vec3(0.75, 1.0, 1.0)) - 0.72, abs(q.y + 0.07) - 0.07); d = min(d, raft); flame = length((q - vec3(0.0, 0.2, 0.45)) * vec3(1.0, 0.55, 1.0)) - 0.055; }
  else { // half a walnut
    vec3 b = q - vec3(0.0, 0.2, 0.0); float shell = length(b * vec3(1.0, 1.05, 0.76)) - 0.44 - 0.02 * noise3(q * 9.0); d = max(abs(shell) - 0.03, b.y) * 0.7; }
  if (flame < d) { d = flame * 0.55; met = 3.0; } return d;
}
vec3 boatAt(float c) { float z = (c + 0.5) * 5.4 + drift + 1.2 * (hash1(c + 0.7) - 0.5), a = c * 2.4; return vec3(middleOf(z) + (0.55 * wideOf(z) - 0.35) * sin(a + time * 0.21), water + 0.05 * sin(time * 1.7 + a) + 0.14, z); }

#if PLACE == 2
// a guitar as high as a hill, half of wood and half of water, whose strings are falls
float guitarForm(vec3 p) {
  vec3 q = (p - guitarAt) / 5.6; float far = length(q - vec3(0.0, 2.0, 0.0)) - 4.0; if (far > 0.6) return far * 5.6; q.xy = rot(0.16 + 0.03 * sin(time * 0.6)) * q.xy; q.xz = rot(0.25 * sin(time * 0.37)) * q.xz;
  float low = length(q.xy * vec2(1.0, 1.08)) - 1.02, high = length(q.xy - vec2(0.0, 1.36)) - 0.72, flat_ = smin(low, high, 0.42); vec2 e = vec2(flat_, abs(q.z) - 0.27 - 0.03 * smoothstep(0.0, -1.0, flat_)); float body = min(max(e.x, e.y), 0.0) + length(max(e, 0.0)) - 0.05;
  float hole = max(length(q.xy - vec2(0.0, 0.82)) - 0.3, -q.z - 0.6); hole = max(hole, q.z - 0.12); body = max(body, -hole); float d = body; vec4 mine = vec4(q, flat_); met = 9.0;
  float neck = boxAt(q - vec3(0.0, 3.0, -0.3), vec3(0.2, 1.35, 0.05)) - 0.02, head = boxAt(q - vec3(0.0, 4.72, -0.26), vec3(0.24 + 0.05 * (q.y - 4.72), 0.38, 0.045)) - 0.02, saddle = boxAt(q - vec3(0.0, -0.42, -0.36), vec3(0.46, 0.06, 0.05)) - 0.015; vec3 pegs = q - vec3(0.0, clamp(floor((q.y - 4.72) / 0.24 + 0.5), -1.0, 1.0) * 0.24 + 4.72, -0.26); pegs.x = abs(pegs.x) - 0.38; float peg = length(pegs * vec3(0.6, 1.0, 1.2)) - 0.06;
  d = min(d, min(min(neck, head), min(saddle, peg)));
  // six strings of falling water
  float n = clamp(floor(q.x / 0.074 + 0.5 + 0.5), -2.0, 3.0) - 0.5, band = bands[int(clamp((n + 2.5) * 11.0 + 3.0, 0.0, 63.0))], u = clamp((q.y + 0.42) / 4.8, 0.0, 1.0); vec3 s = q - vec3(n * 0.074 + 0.03 * band * sin(u * 3.1416) * sin(time * (21.0 + 3.0 * n)), 0.0, -0.43); float string_ = max(length(s.xz) - 0.0085 - 0.008 * band, abs(q.y - 1.98) - 2.4); if (string_ < d) { d = string_; met = 11.0; mine = vec4(q, band); }
  // the river that winds itself up around it
  float y = q.y + 0.6, a = y * 1.5 - time * 0.5, rise = smoothstep(0.0, 0.7, share); vec3 h = q - vec3(cos(a) * (1.55 - 0.18 * y), q.y, sin(a) * (1.0 - 0.1 * y)); float ribbon = max((length(h.xz) - 0.24 * (1.0 - 0.13 * y) * smoothstep(0.0, 1.8, 5.6 * rise - y) * smoothstep(-0.9, 0.8, y) - 0.02 * sin(y * 5.0 - time * 5.0)) * 0.3, y - 5.6 * rise); if (ribbon < d) { d = ribbon; met = 10.0; mine = vec4(q, y); }
  own = mine; return d * 0.8 * 5.6;
}
#endif

#if PLACE == 0 || PLACE == 2
float map(vec3 p) {
  float g = ground(p.xz), d = (p.y - g - 0.10 * tapped(p.xz)) * 0.58, best = 0.0, side = abs(p.x - middleOf(p.z)), w = wideOf(p.z); vec4 bestOwn = vec4(0.0); reach = 40.0;
  // trees, one in a cell, on the banks
  vec2 c = floor(p.xz / 6.0), l = p.xz - (c + 0.5) * 6.0, at = (c + 0.5) * 6.0; float h = hash2(c * 7.0 + 3.0), off = abs(at.x - middleOf(at.y));
  if (grow > 0.2 && h > 0.25 && off > 6.2) { float s = (0.75 + 0.8 * hash2(c * 3.0 + 1.0)) * smoothstep(0.2 + 0.5 * hash2(c + 2.0), 0.5 + 0.5 * hash2(c + 2.0), grow) + 0.01; l -= 1.8 * (vec2(hash2(c * 5.0), hash2(c * 5.0 + 11.0)) - 0.5); at = p.xz - l; s *= 0.02 + 0.98 * smoothstep(3.5, 7.0, length(at - eye.xz)); // none stands right before the eye
 vec3 q = vec3(l.x, p.y - ground(at) + 0.1, l.y) / s; float t = treeForm(q, hash2(c * 9.0 + 5.0)) * s; if (t < d) { d = t; best = 1.0; bestOwn = vec4(q, h); } }
  if (grow > 0.2) reach = min(reach, max(3.0 - max(abs(l.x), abs(l.y)), 0.0) + 0.9 + max(p.y - 22.0, 0.0));
#if PLACE == 0
  // the strings over the river, in fields of 64, between two rails
  float zone = mod(p.z, 96.0); if (grow > 0.9) { if (zone < 57.6) { float n = floor(zone / 0.9), z = (n + 0.5) * 0.9, u = clamp((p.x - middleOf(p.z)) / 4.3, -1.0, 1.0), b = bands[int(n)], y = 1.5 + b * (1.0 - u * u) * (1.0 + 0.16 * sin(time * (17.0 + 0.23 * n) + n)), s = max(length(vec2(zone - z, p.y - y)) - max(0.02 + 0.02 * b, length(p - eye) * pixel * 0.6), side - 4.3) * 0.85; if (s < d) { d = s; best = 4.0; bestOwn = vec4(n, u, b, 0.0); } reach = min(reach, max(p.y - 2.7, 0.0) + 0.45 + max(side - 4.5, 0.0)); }
    float ends = max(zone - 58.2, -0.6 - zone) , r = max(max(abs(side - 4.4) - 0.17 + 0.06 * (p.y - 1.0), p.y - 1.62), ends) * 0.8; if (r < d) { d = r; best = 5.0; bestOwn = vec4(p, zone); } }
  // the boats
  if (boatsOn > 0.5) { float over = max(max(side - 2.6, p.y - water - 1.1), 0.0); if (over > 0.8) reach = min(reach, over); else { float k = floor((p.z - drift) / 5.4); vec3 b = boatAt(k), q = p - b; q.xz = rot(0.5 * sin(time * 0.17 + k * 1.9)) * q.xz; q.xy = rot(0.05 * sin(time * 1.3 + k)) * q.xy; float s = max(smoothstep(2.4, 4.2, length(b - eye)), closeUp) * 0.98 + 0.02, t = boatForm(q / s, mod(k * 3.0 + 80.0, 8.0)) * 0.9 * s; q /= s; if (t < d) { d = t; best = met; bestOwn = vec4(q, k); } reach = min(reach, 1.5 + abs(q.z)); } }
  // the bowl on the table
  if (bowlOn > 0.5) { vec3 q = p - bowlAt; float r = length(q.xz), in_ = length(q - vec3(0.0, 1.15, 0.0)), bowl = max(max(abs(in_ - 1.2) - 0.05, q.y - 1.0), -q.y - 0.02); bowl = min(bowl, max(abs(r - 0.42) - 0.08, abs(q.y - 0.05) - 0.07)) * 0.9; if (bowl < d) { d = bowl; best = 7.0; bestOwn = vec4(q, 0.0); }
    vec3 g2 = q - vec3(0.0, 0.72, 0.0); vec2 id = clamp(floor(g2.xz / 0.3 + 0.5), -3.0, 3.0); if (length(id) < 3.1) { g2.xz -= id * 0.3 + 0.05 * vec2(sin(id.y * 5.0), cos(id.x * 4.0)); g2.y -= 0.16 * hash2(id * 7.0 + 30.0) - 0.05 * dot(id, id) * 0.12; } float pea = min(length(g2) - 0.15, length(p - peaAt) - 0.15) * 0.85; if (pea < d) { d = pea; best = 6.0; bestOwn = vec4(q, 0.0); } }
#else
  float t = guitarForm(p); if (t < d) { d = t; best = met; bestOwn = own; }
#endif
  met = best; own = bestOwn; return d;
}
float waterAt(vec2 p) { float far = length(p - eye.xz); return water + 0.16 * tapped(p) + 0.03 * swell * (sin(p.y * 1.9 - time * 2.6 + 1.3 * sin(p.x * 1.1)) + sin(p.y * 3.1 - time * 3.7 + p.x * 1.7)) / (1.0 + far * 0.04); }
#endif

#if PLACE == 1
// the inside of a tree, open like a funnel, that is the same again at every size: ring under ring, each a land of its own season
const float RING = 0.34, STEEP = 0.95;
float map(vec3 p) {
  float r = max(length(p.xz), 1e-5), L = log(r) / RING - fall, n = floor(L), f = L - n, r0 = exp((n + fall) * RING), h = STEEP * r0 * mix(1.0, exp(RING), smoothstep(0.7, 0.98, f)) - 0.03 * r0 * smoothstep(0.1, 0.0, f), d = (p.y - h) * 0.26, best = 0.0; vec4 bestOwn = vec4(f, n, atan(p.z, p.x), r0); reach = 0.3 * r + 0.3 * abs(p.y - h);
  float a = atan(p.z, p.x) / TAU, many = 22.0, turn_ = hash1(n) , k = floor((a + turn_) * many), g = (fract((a + turn_) * many) - 0.5) / many * TAU * r, big = hash2(vec2(mod(k, many), n + 60.0)), c0 = r0 * exp(RING * (0.36 + 0.1 * (hash1(k + n * 3.0) - 0.5))), s = r0 * (0.045 + 0.035 * big);
  if (big > 0.2) { vec3 q = vec3(r - c0, p.y - STEEP * r0 + 0.01 * r0, g) / s; float t = treeForm(q, hash1(k + n * 7.0)) * s; if (t < d) { d = t; best = 1.0; bestOwn = vec4(q, n); } }
  reach = min(reach, 0.16 * r + 0.3 * abs(p.y - h));
  float seed_ = (length(p * vec3(1.0, 0.75, 1.0) - vec3(0.0, seedBig * 0.7, 0.0)) - seedBig * (1.0 + 0.10 * kick)) * 0.7; if (seed_ < d) { d = seed_; best = 8.0; bestOwn = vec4(p / max(seedBig, 1e-4), 0.0); } reach = max(reach, 0.0008);
  met = best; own = bestOwn; return d;
}
float waterAt(vec2 p) { return -99.0; }
#endif

#if PLACE == 3
float waterAt(vec2 p) { float a = sin(p.y * 0.16 + time * 0.75 + 1.4 * sin(p.x * 0.05)), b = sin(p.x * 0.11 - time * 0.5 + p.y * 0.05); return water + swell * (1.5 * a + 1.1 * b) + 0.10 * sin(p.y * 1.3 + time * 1.9 + p.x * 0.4) + 0.2 * tapped(p); }
float map(vec3 p) {
  float d = 1e3, best = 2.0, top = waterAt(p.xz), y = p.y - top; vec4 bestOwn = vec4(0.0); reach = 30.0;
  if (y > 1.3) reach = min(reach, max((y - 1.1) * 0.55, 0.3)); else { vec2 c = floor(p.xz / 4.4), l = p.xz - (c + 0.5) * 4.4 - 2.0 * (vec2(hash2(c * 7.0 + 1.0), hash2(c * 7.0 + 5.0)) - 0.5); float h = hash2(c * 9.0 + 2.0); if (h > 0.18 && abs((c.x + 0.5) * 4.4) < gap - 2.0) { vec2 at = p.xz - l; vec3 q = vec3(l.x, p.y - waterAt(at) - 0.12, l.y); q.xz = rot(h * 30.0 + 0.3 * sin(time * 0.3 + h * 9.0)) * q.xz; float t = boatForm(q, floor(h * 97.0) - 8.0 * floor(floor(h * 97.0) / 8.0)) * 0.8; d = t; best = met; bestOwn = vec4(q, h * 60.0); } reach = min(reach, max(2.2 - max(abs(l.x), abs(l.y)), 0.0) + 0.35); }
  if (gap < 90.0) { float edge = 1.6 * noise2(vec2(p.z * 0.13, sign(p.x) * 4.0)) + 0.5 * noise2(vec2(p.z * 0.8, sign(p.x) * 7.0)) + 0.12 * noise2(vec2(p.z * 5.0, p.y)), s = max(gap - 1.2 + edge - abs(p.x), abs(p.y - 1.6) - 1.5) * 0.6; if (s < d) { d = s; best = 12.0; bestOwn = vec4(p.x - sign(p.x) * gap, p.yz, 0.0); } }
  met = best; own = bestOwn; return d;
}
#endif
`;
