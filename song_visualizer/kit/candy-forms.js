// The forms of `candy`: an endless street of caramel between houses of cake and glaze, lollipop trees, sugar canes, sprinkles that stand along the kerb.
// Each house has a field of 7 along the street and 7.5 away from it. A form is called from one place only, in loops that begin at `none`, which is always 0,
// since the driver copies each function into every place that calls it.
export const FORMS = `
#define TAU 6.2831853
uniform vec2 size;
uniform int none;
uniform float time, kick, loud, pixel, swell, beatWay, hopA, hopB, melt, rain, fall, floss, signOn, spin;
uniform float bands[64];
uniform vec3 eye, flossAt, signAt;

float hash1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(0.12334, 0.34545)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y); }
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0); return mix(mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y), mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float roundBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float disc(vec3 p, float r, float h, float e) { vec2 q = vec2(length(p.xz) - r + e, abs(p.y) - h + e); return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - e; }

// what the last look met: 0 street, 1 the ground beside it, 2 a wall, 3 icing, 4 a gumdrop roof, 5 a roof of whipped cream, 6 a macaron, 7 a wafer cone, 8 a cherry,
// 9 a window, 10 a sugar stick, 11 a lollipop, 12 a lamp, 13 a gumdrop bush, 14 a sprinkle, 15 a falling sweet, 16 candy floss, 17 the last sweet
float met; vec4 own;
float reach;                   // how far a ray may step at most: something not looked at may stand that near

float bendOf(float z) { return 5.0 * sin(z * 0.035); }
float hillOf(float z) { return 0.7 * sin(z * 0.06); }
float rollOf(float z) { return hillOf(z) + swell * sin(z * 0.48 - beatWay * 3.14159); }

float map(vec3 p) {
  p.x -= bendOf(p.z); float k = floor(p.z / 7.0), side = p.x < 0.0 ? -1.0 : 1.0, ax = abs(p.x), lz = p.z - (k + 0.5) * 7.0, j = clamp(floor((ax - 3.6) / 7.5), 0.0, 4.0); reach = 30.0;
  vec4 h = vec4(hash2(vec2(k * 3.0 + side * 17.0 + 200.0, j * 5.0 + 3.0)), hash2(vec2(k * 7.0 + side * 29.0 + 300.0, j * 11.0 + 1.0)), hash2(vec2(k * 5.0 + side * 13.0 + 400.0, j * 7.0 + 2.0)), hash2(vec2(k * 11.0 + side * 7.0 + 500.0, j * 3.0 + 6.0)));
  float roll = rollOf(p.z), rise = 0.11 * max(ax - 8.0, 0.0), best = 0.0, d; vec4 mine = vec4(0.0);
  // the street, and the ground of chocolate bars; all of it is a river while it melts
  float shore = smoothstep(3.55, 3.75, ax), river = melt * (0.45 + 0.13 * sin(p.z * 0.9 + time * 2.6 + sin(p.x * 0.8)) + 0.08 * sin(p.x * 1.7 - time * 2.1 + p.z * 0.5)); d = p.y - roll - rise * (1.0 - 0.8 * melt) - max(0.16 * shore - 0.02 * ax * ax * (1.0 - shore) * 0.6, river); best = shore > 0.5 ? 1.0 : 0.0;
  // the house of this field; it bounces like jelly, and sails while the street is a river
  float base = rollOf((k + 0.5) * 7.0) + 0.11 * max(3.75 + 7.5 * j - 4.4, 0.0) * (1.0 - 0.8 * melt) + 0.1; vec3 q = vec3(ax - 7.35 - j * 7.5, p.y - base, lz);
  if (melt > 0.0) { q.y -= melt * (0.25 + 0.60 * sin(time * 1.5 + h.x * 9.0)); q.xy *= rot(melt * 0.15 * sin(time * 1.2 + h.y * 9.0)); q.zy *= rot(melt * 0.09 * sin(time * 1.35 + h.z * 9.0)); }
  float hop = 1.0 + (mod(k + (side > 0.0 ? 1.0 : 0.0) + j, 2.0) < 0.5 ? hopA : hopB), fat = 1.0 / sqrt(hop); q = vec3(q.x / fat, q.y / hop, q.z / fat); float shrink = min(fat, hop) * 0.9;
  float tall = 2.5 + 2.3 * h.x + 0.5 * min(j, 2.0), wide = 2.05 + 0.35 * h.y, r = length(q.xz), a = atan(q.z, q.x), y = q.y; bool round_ = h.z < 0.45; vec3 w = vec3(q.x, y - tall * 0.5, q.z);
  float wall = round_ ? disc(w, wide, tall * 0.5 + 0.2, 0.25) : roundBox(w, vec3(wide, tall * 0.5 + 0.2, wide * 0.93), 0.28), around = round_ ? a * wide : (abs(q.x) > abs(q.z) ? q.z : q.x) + 3.0; float drip = 0.5 + 0.5 * sin(around * 3.1 + h.w * 20.0) ; drip = drip * drip * (0.25 + 0.75 * noise2(vec2(floor(around * 0.5 + h.w * 3.2), h.x * 50.0)));
  float icing = max(wall - 0.13, (tall - 0.28 - 0.95 * drip - y) * 0.55) * 0.85; if (wall * shrink < d) { d = wall * shrink; best = 2.0; mine = vec4(around, y, h.w, h.y); } if (icing * shrink < d) { d = icing * shrink; best = 3.0; mine = vec4(around, y, h.w, h.x); }
  float up = y - tall - 0.12, roof, kind, tip; vec4 its = vec4(a, up, h.w, h.z);
  if (h.y < 0.27) { kind = 4.0; roof = max(length(vec3(q.x, up * 0.72, q.z)) - wide * 0.97, -up) * 0.8; tip = wide * 1.35; }
  else if (h.y < 0.55) { kind = 5.0; float R = wide * 1.02 * (1.0 - up / 3.7) + 0.15 * cos(up * 6.6 - a) * smoothstep(3.7, 2.6, up); roof = max(r - max(R, 0.0), max(-up - 0.1, up - 3.8)) * 0.62; tip = 3.6; }
  else if (h.y < 0.78) { kind = 6.0; roof = min(min(disc(vec3(q.x, up - 0.42, q.z), wide * 1.02, 0.36, 0.3), disc(vec3(q.x, up - 1.32, q.z), wide * 1.0, 0.38, 0.34)), min(disc(vec3(q.x, up - 1.95, q.z), wide * 0.66, 0.26, 0.22), disc(vec3(q.x, up - 2.62, q.z), wide * 0.64, 0.30, 0.26))); float cream = min(disc(vec3(q.x, up - 0.87, q.z), wide * 0.93, 0.16, 0.05), disc(vec3(q.x, up - 2.27, q.z), wide * 0.58, 0.14, 0.05)); its.x = cream < roof ? 1.0 : 0.0; roof = min(roof, cream); tip = 2.95; }
  else { kind = 7.0; roof = max(r - max(wide * 1.12 * (1.0 - up / 3.9), 0.02), max(-up - 0.05, up - 3.8)) * 0.8; tip = 3.7; }
  if (roof * shrink < d) { d = roof * shrink; best = kind; mine = its; } float cherry = (length(vec3(q.x, up - tip - 0.22, q.z)) - 0.36) * shrink; if (cherry < d) { d = cherry; best = 8.0; mine = vec4(q.x, up - tip, q.z, h.w); }
  vec3 g = vec3(q.x + (round_ ? sqrt(wide * wide - 0.72) : wide) + 0.02, y - tall * 0.46, abs(q.z) - 0.85); float pane = (length(g * vec3(1.7, 1.0, 1.0)) - 0.44) * 0.58 * shrink; if (pane < d) { d = pane; best = 9.0; mine = vec4(g, hash2(vec2(k * 2.0 + (q.z > 0.0 ? 1.0 : 0.0) + 90.0, side + j * 3.0 + 8.0))); }
  // the next field may hold something as near as its border; over the middle of the street there is only the street
  float border = min(3.5 - abs(lz), ax < 3.6 ? 99.0 : min(ax - 3.6 - j * 7.5, (j + 1.0) * 7.5 + 3.6 - ax)); reach = min(reach, max(max(border, 0.0) + 0.3, max(3.1 - ax, p.y - 12.0)));
  // at the kerb: a lollipop or a sugar cane with a lamp, and a gumdrop
  if (j < 0.5) { float foot = p.y - rollOf(p.z - lz + 2.75) - melt * 0.2; vec3 l = vec3(ax - 4.75, foot, lz - 2.75); bool pop = mod(k + (side > 0.0 ? 1.0 : 0.0), 2.0) < 0.5; l.xy *= rot(0.05 * sin(time * 2.0 + k) + 0.10 * kick * (pop ? 1.0 : -0.6) * (h.w - 0.5) + melt * 0.12 * sin(time * 1.4 + k));
    if (pop) { float high = 3.3 + 1.2 * h.w, stick = max(length(l.xz) - 0.085, abs(l.y - high * 0.5) - high * 0.5), R = 1.02 + 0.10 * kick; vec3 o = vec3(l.x, l.y - high - 0.8, l.z); float plate = disc(o.xzy, R, 0.17, 0.15); if (stick < d) { d = stick; best = 10.0; mine = vec4(l, 1.0); } if (plate < d) { d = plate; best = 11.0; mine = vec4(o, h.w); } }
    else { vec2 o = vec2(l.x + 0.55, l.y - 3.5); float arc = o.y > 0.0 ? length(vec2(length(o) - 0.55, l.z)) : min(length(vec2(o.x - 0.55, l.z)), length(vec3(o.x + 0.55, max(-o.y - 0.45, 0.0), l.z))), cane = max(arc - 0.13, -l.y); float lamp = length(vec3(o.x + 0.55, (o.y + 0.85) * 0.85, l.z)) - 0.27; if (cane < d) { d = cane; best = 10.0; mine = vec4(l.x, l.y + (o.y > 0.0 ? 0.6 * atan(o.y, o.x) : 0.0), l.z, 0.0); } if (lamp < d) { d = lamp; best = 12.0; mine = vec4(l, h.w); } }
    vec3 b = vec3(ax - 4.7, p.y - roll - 0.16 - melt * 0.25, lz + 2.4 - 0.7 * h.z); float bush = max(length(vec3(b.x, b.y * 0.8, b.z)) - 0.5 - 0.06 * kick, -b.y) * 0.85; if (bush < d) { d = bush; best = 13.0; mine = vec4(b, h.x); } }
  // the sprinkles along the kerb stand up as the equalizer
  float off = abs(ax - 3.78); if (off < 0.6 && p.y < roll + 3.6) { float s = floor(p.z / 0.5), sz = p.z - (s + 0.5) * 0.5, one = abs(mod(s, 126.0) - 63.0), high = 0.12 + 2.7 * bands[int(one)]; vec3 c = vec3(ax - 3.78, p.y - roll - 0.2 - melt * 0.3, sz); c.y -= clamp(c.y, 0.0, high); float stick = length(c) - 0.155; if (stick < d) { d = stick; best = 14.0; mine = vec4(s, side, p.y, 0.0); } reach = min(reach, 0.25 - abs(sz) + 0.1 + max(off - 0.16, 0.0)); } else reach = min(reach, max(off - 0.5, p.y - roll - 3.4));
  d *= 0.92;
  if (rain > 0.0) { vec3 f = p + vec3(0.0, fall, 0.0); vec3 i = floor(f / 4.0); float n = hash3(i + 50.0); f -= (i + 0.5) * 4.0; vec3 edge = 2.0 - abs(f); float near = min(edge.x, min(edge.y, edge.z));
    if (n < rain * smoothstep(34.0, 20.0, length(p.z - eye.z))) { float m = fract(n * 91.0); f -= (vec3(m, fract(m * 7.0), fract(m * 13.0)) - 0.5) * 1.8; f.xy *= rot(time * (2.0 + 3.0 * m) + m * 9.0); f.yz *= rot(time * 1.7 + m * 20.0); float sweet = m < 0.4 ? length(f) - 0.50 : m < 0.7 ? roundBox(f, vec3(0.46), 0.14) : length(vec2(length(f.xy) - 0.46, f.z)) - 0.21; sweet += 0.75 * smoothstep(6.5, 2.5, length((i + 0.5) * 4.0 - vec3(bendOf(eye.z), fall, 0.0) * vec3(-1.0, 1.0, 1.0) - eye)); // it melts away before it meets the eye
 if (sweet < d) { d = sweet; best = 15.0; mine = vec4(f, m); } } reach = min(reach, max(near, 0.0) + 0.12); }
  if (floss > 0.0) { vec3 f = p - flossAt; f.x += bendOf(p.z); float ball = length(f * vec3(1.0, 0.88, 1.0)) - floss; if (ball < 3.0) { vec3 s = f; s.xz *= rot(spin * 1.5 + f.y * 0.10); ball += 1.6 - 3.4 * noise3(s * 0.24) - 0.8 * noise3(s * 0.62 + 7.0) - 0.10 * noise3(s * 2.0); } else ball -= 2.6; ball *= 0.6; float stick = max(length(f.xz) - 0.35, f.y); if (ball < d) { d = ball; best = 16.0; mine = vec4(f, 0.0); } if (stick < d) { d = stick; best = 10.0; mine = vec4(f, 1.0); } }
  if (signOn > 0.0) { vec3 f = p - signAt; f.x += bendOf(p.z); f.xz *= rot(0.10 * sin(time * 1.1)); float sweet = disc(f.xzy, 1.75, 0.24, 0.2), stick = max(length(f.xz) - 0.11, f.y + 1.6); if (sweet < d) { d = sweet; best = 17.0; mine = vec4(f, 0.0); } if (stick < d) { d = stick; best = 10.0; mine = vec4(f, 1.0); } }
  met = best; own = mine; return d;
}
`;
