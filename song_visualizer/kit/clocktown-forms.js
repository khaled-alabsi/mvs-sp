// The forms of `clocktown`: an old town of crooked gables along a lane that opens into a square with a clock tower, and the flat shapes that exist only as shadows.
// The lane runs along z and ends at z = 0; the square lies from 0 to 42, the tower stands behind it.
// The driver copies each function into every place that calls it, so each form is called from one place only, in loops that begin at `none`, which is always 0.
export const FORMS = `
#define TAU 6.2831853
uniform vec2 size;
uniform int none;
uniform float time, kick, loud, pixel;
uniform float bands[64];
uniform vec3 eye;

float hash1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(0.12334, 0.34545)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y); }
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0); return mix(mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y), mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float boxAt(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }

// what the last look met: 0 the ground, 1 a wall, 2 a roof, 3 a chimney, 4 a lantern's iron, 5 its light, 6 the tower, 7 the tower's roof, 8 the fountain
float met; vec4 own;
float reach;                   // how far a ray may step at most: something not looked at may stand that near

float bendOf(float z) { return 4.0 * sin(z * 0.045) * smoothstep(0.0, -30.0, z); }
float halfOf(float k) { return k > -0.5 && k < 5.5 ? 15.0 : 4.3; }                // how far the house fronts stand from the middle
float groundOf(vec2 p) { float k = floor(p.y / 7.0); return 0.10 * max(abs(p.x) - 19.0, 0.0); }

float map(vec3 p) {
  p.x -= bendOf(p.z); float k = floor(p.z / 7.0), side = p.x < 0.0 ? -1.0 : 1.0, W = halfOf(k), ax = abs(p.x) - W, g = 0.10 * max(abs(p.x) - 19.0, 0.0), d = p.y - g, best = 0.0; vec4 mine = vec4(0.0); reach = 30.0;
  // the houses, in rows behind each other
  float j = clamp(floor(ax / 11.0), 0.0, 5.0), id = hash2(vec2(k * 3.0 + side * 17.0 + 200.0, j * 5.0 + 3.0)), id2 = hash2(vec2(k * 7.0 + side * 29.0 + 300.0, j * 11.0 + 1.0)), lz = p.z - (k + 0.5) * 7.0; bool ends = (k > 5.5 && k < 6.5) || (k > -1.5 && k < -0.5); // the rows whose sides face the square stand upright and well inside their field
  float deep = ends ? 4.9 : 4.4, tall = 5.6 + 4.6 * id + 0.8 * j, y = p.y - 1.1 * j, lean = ends ? 0.0 : (id2 - 0.5) * 0.10, u = lz - lean * y, wide = ends ? 3.05 : 3.32, out_ = 0.34 * smoothstep(2.75, 2.95, y) + 0.24 * smoothstep(5.2, 5.4, y), xx = ax - j * 11.0 - deep - (j > 0.5 ? 0.95 : 0.0); // the rows behind stand back, so that their jutting fronts stay in their own field
  vec3 q = vec3(xx, y, u); float body = max(max(-(xx + deep) - out_, xx - deep), abs(u) - wide), steep = 1.25 + 0.5 * id2, peak = tall + (wide - abs(u)) * steep, wall = max(body, (y - peak) / sqrt(1.0 + steep * steep)) * 0.86;
  // roof: two slabs that stand out over the wall, sagging a little
  float over = (y - peak - 0.10 + 0.05 * sin(xx * 0.9 + id * 9.0)) / sqrt(1.0 + steep * steep), roof = max(max(abs(over) - 0.11, abs(xx) - deep - 0.75), abs(u) - wide - (ends ? 0.24 : 0.4)) * 0.86;
  vec3 c = q - vec3(-deep * 0.25 + 2.0 * id2, tall + 2.6 + id, (id2 > 0.5 ? 1.0 : -1.0) * 1.5); float stack = max(boxAt(c, vec3(0.42, 2.4, 0.42)), -boxAt(c - vec3(0.0, 2.4, 0.0), vec3(0.28, 0.6, 0.28))); stack = min(stack, boxAt(c - vec3(0.0, 2.1, 0.0), vec3(0.52, 0.12, 0.52)));
  if (wall < d) { d = wall; best = 1.0; mine = vec4(u, y, id + floor(id2 * 50.0), -(xx + deep) - out_); } if (roof < d) { d = roof; best = 2.0; mine = vec4(u, xx, id, over); } if (stack < d) { d = stack; best = 3.0; mine = vec4(c, id); }
  // the next house stands behind the border of the field, but never nearer to the middle of the lane than the fronts
  float border = min(3.5 - abs(lz), ax < 0.0 ? 99.0 : min(ax - j * 11.0, (j + 1.0) * 11.0 - ax)); float open_ = min(W, min(halfOf(k - 1.0), halfOf(k + 1.0))) - abs(p.x) - 1.2; reach = min(reach, max(max(border, 0.0) + 0.18, max(open_, p.y - 24.0)));
  // a lantern on an iron arm at every second house of the lane
  if (j < 0.5 && ax < 0.5 && mod(k + (side > 0.0 ? 1.0 : 0.0), 2.0) < 0.5) { vec3 l = vec3(ax + 1.15, p.y - 4.0, lz - 2.9); float arm = max(length(l.yz - vec2(0.62 + 0.10 * sin(l.x * 2.6), 0.0)) - 0.035, abs(l.x - 0.55) - 0.62), r = length(l.xz), cage = max(abs(max(abs(l.x), abs(l.z)) - 0.19 - 0.05 * l.y) - 0.022, abs(l.y) - 0.3), gaps = min(abs(l.x), abs(l.z)) - 0.13 - 0.04 * l.y; cage = max(cage, -max(gaps * -1.0, abs(l.y) - 0.24)); float cap = max(r * 0.8 + (l.y - 0.55) * 0.9, 0.27 - l.y) * 0.7; float iron = min(min(arm, cage), cap), glow = length(l * vec3(1.0, 0.75, 1.0)) - 0.11; if (iron < d) { d = iron; best = 4.0; mine = vec4(l, k); } if (glow < d) { d = glow; best = 5.0; mine = vec4(l, k); } }
  // the tower and the fountain
  vec3 t = p - vec3(0.0, 0.0, 47.5); if (p.z > 28.0) { float a = max(abs(t.x), abs(t.z)), shaft = max(a - 3.5 + 0.3 * smoothstep(9.0, 9.3, t.y) + 0.3 * smoothstep(15.0, 15.3, t.y) - 0.35 * smoothstep(22.6, 22.8, t.y), t.y - 23.4), arch = max(max(abs(abs(t.x) - 1.3) - 0.7, t.y - 25.8), -t.y + 23.4); float bell = max(max(a - 3.1, t.y - 26.6), -t.y + 23.0); bell = max(bell, -max(max(abs(abs(t.x) - 1.35) - 0.8, abs(t.y - 24.7) - 1.2), 0.0 * t.z)); shaft = min(shaft, bell);
      vec3 r = t - vec3(0.0, 26.4, 0.0); float cone = max((a - 3.9 + 0.36 * r.y + 0.6 * smoothstep(0.0, 2.6, r.y)) * 0.86, -r.y); cone = min(cone, max(length(r.xz) - 0.05, abs(r.y - 10.5) - 1.6)); if (shaft < d) { d = shaft; best = 6.0; mine = vec4(t, 0.0); } if (cone < d) { d = cone; best = 7.0; mine = vec4(t, 0.0); } }
  vec3 f = p - vec3(3.5, 0.0, 20.0); float fr = length(f.xz); if (fr < 6.0) { float a = atan(f.z, f.x), rim = max(abs(fr - 2.5 + 0.12 * cos(a * 8.0)) - 0.2, f.y - 0.85), foot = max(fr - 0.32 - 0.25 * exp(-f.y * 2.0) - 0.08 * sin(f.y * 5.0), f.y - 2.1), dish = max(abs(length(f - vec3(0.0, 3.1, 0.0)) - 1.2) - 0.06, f.y - 2.35), pool = max(fr - 2.4, f.y - 0.62); float stone = min(min(rim, foot), min(dish, pool)) * 0.85; if (stone < d) { d = stone; best = 8.0; mine = vec4(f, pool < stone * 1.18 ? 1.0 : 0.0); } } else reach = min(reach, max(fr - 2.6, p.y - 3.0));
  met = best; own = mine; return d;
}

// ---- the shapes that are only ever shadows, flat, about 2.7 long and 1.4 high, their feet at y = 0 ----
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 v = b - a, w = p - a; float h = clamp(dot(w, v) / dot(v, v), 0.0, 1.0); return length(w - v * h) - mix(ra, rb, h); }
float runner(vec2 p, float at) {
  float w = at * TAU, flex = sin(w + 0.6); p.y -= 0.09 * sin(w + 2.0) + 0.03; vec2 hip = vec2(-0.60 + 0.07 * flex, 0.86 - 0.03 * flex), chest = vec2(0.46 - 0.04 * flex, 0.86 + 0.04 * flex), mid = vec2(-0.05, 0.94 + 0.07 * flex);
  float d = min(limb(p, hip, mid, 0.19, 0.17), limb(p, mid, chest, 0.17, 0.25)); vec2 nape = vec2(0.90, 1.12 + 0.03 * flex); d = min(d, limb(p, chest + vec2(0.02, 0.08), nape, 0.21, 0.13));
  d = min(d, limb(p, nape, nape + vec2(0.16, -0.01), 0.135, 0.105)); d = min(d, limb(p, nape + vec2(0.14, -0.03), nape + vec2(0.42, -0.10), 0.085, 0.042)); d = min(d, limb(p, nape + vec2(-0.03, 0.08), nape + vec2(-0.14, 0.27), 0.06, 0.008));
  vec2 t0 = hip + vec2(-0.14, 0.06), t1 = t0 + vec2(-0.40, 0.02 + 0.08 * sin(w + 3.0)); d = min(d, min(limb(p, t0, t1, 0.06, 0.10), limb(p, t1, t1 + vec2(-0.36, -0.07 + 0.10 * sin(w + 2.0)), 0.10, 0.012)));
  for (int k = none; k < 4; k++) { bool front = k < 2; float ph = w + (front ? 0.0 : 2.5) + (k % 2 == 0 ? 0.0 : 0.55), th = (front ? 0.82 : 0.80) * sin(ph) + (front ? 0.12 : -0.05), lift = 0.34 * max(cos(ph), 0.0); vec2 top = front ? chest + vec2(0.02, -0.10) : hip + vec2(-0.02, -0.05), foot = top + vec2(sin(th) * 0.86, -cos(th) * 0.76 + lift), knee = (top + foot) * 0.5 + (front ? vec2(-0.03 - 0.22 * lift, 0.03) : vec2(0.13 + 0.15 * lift, 0.06));
    if (!front) { vec2 hock = mix(knee, foot, 0.52) + vec2(-0.13, 0.05); d = min(d, limb(p, top, knee, 0.17, 0.085)); d = min(d, limb(p, knee, hock, 0.08, 0.048)); d = min(d, limb(p, hock, foot, 0.048, 0.036)); } else { d = min(d, limb(p, top, knee, 0.115, 0.062)); d = min(d, limb(p, knee, foot, 0.062, 0.036)); } d = min(d, limb(p, foot, foot + vec2(0.08, -0.015), 0.036, 0.026)); }
  return d;
}
// one that sits, 2 high; \`up\` 0 looks ahead, 1 has its head thrown back
float sitter(vec2 p, float up) {
  float d = min(limb(p, vec2(-0.42, 0.30), vec2(-0.20, 0.70), 0.30, 0.27), limb(p, vec2(-0.20, 0.70), vec2(0.14, 1.12), 0.28, 0.23)); vec2 nape = mix(vec2(0.32, 1.50), vec2(0.27, 1.50), up); d = min(d, limb(p, vec2(0.12, 1.08), nape, 0.23, 0.15));
  float a = mix(-0.28, 1.12, up); vec2 e = vec2(cos(a), sin(a)), s = vec2(-e.y, e.x); d = min(d, limb(p, nape, nape + e * 0.16, 0.155, 0.12)); d = min(d, limb(p, nape + e * 0.14 + s * 0.02, nape + e * 0.50, 0.075, 0.035)); d = min(d, limb(p, nape + e * 0.14 - s * 0.06, nape + e * 0.40 - s * mix(0.05, 0.11, up), 0.06, 0.025));
  d = min(d, limb(p, nape - e * 0.02 + s * 0.09, nape - e * 0.13 + s * 0.31, 0.06, 0.006)); d = min(d, limb(p, nape + e * 0.05 + s * 0.09, nape - e * 0.02 + s * 0.32, 0.055, 0.006));
  d = min(d, limb(p, vec2(0.22, 1.00), vec2(0.27, 0.42), 0.14, 0.075)); d = min(d, limb(p, vec2(0.27, 0.42), vec2(0.27, 0.05), 0.07, 0.055)); d = min(d, limb(p, vec2(0.27, 0.05), vec2(0.40, 0.04), 0.055, 0.04)); d = min(d, limb(p, vec2(-0.32, 0.13), vec2(0.06, 0.05), 0.13, 0.05));
  vec2 t1 = vec2(-0.98, 0.10 + 0.05 * sin(time * 1.7)); return min(d, min(limb(p, vec2(-0.60, 0.14), t1, 0.08, 0.12), limb(p, t1, vec2(-1.38, 0.20 + 0.10 * sin(time * 1.7 - 0.6)), 0.12, 0.012)));
}
`;
