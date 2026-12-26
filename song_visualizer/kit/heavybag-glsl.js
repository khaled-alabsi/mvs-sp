// The room of `heavybag`, marched: a brick cellar, one bare bulb on a cable, a leather bag on chains. A man who is not there stands in the plane z = 0
// between the bulb and the wall, so his shadow falls on brick, floor and dust as a real one would, and follows the bulb when it swings.
// `none` is always 0: added to the start of a loop, it keeps Windows' shader compiler from unrolling it in advance.

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `precision highp float;
uniform vec3 eye, bulb, bulbHome; uniform mat3 turn; uniform vec2 size; uniform vec2 J[13]; uniform vec3 dents[3]; uniform float bands[64];
uniform float lens, time, power, angle, sway, twist, heat, kick, cold, smoke, torn, taped, manOn, dust, burst, blue; uniform int none; uniform sampler2D named;

const vec3 LOW = vec3(-4.2, 0.0, -2.2), HIGH = vec3(5.8, 4.3, 6.4);   // the cellar's walls
const vec2 BRICK = vec2(0.262, 0.088);
const vec3 REST = vec3(0.6, 1.36, 0.0); const float HANG = 3.95, RADIUS = 0.24, HALF_ = 0.6;

float hash1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(0.12334, 0.34545)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.1370)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm2(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.1 + 7.0) * 0.3 + noise2(p * 4.3 + 3.0) * 0.15; }
float fbm3(vec3 p) { return noise3(p) * 0.55 + noise3(p * 2.1 + 7.0) * 0.3 + noise3(p * 4.3 + 3.0) * 0.15; }
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// ---- the man, flat in his plane ----
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 v = p - a, w = b - a; float h = clamp(dot(v, w) / max(dot(w, w), 1e-5), 0.0, 1.0); return length(v - w * h) - mix(ra, rb, h); }
float melt(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float man(vec2 p) {
  if (manOn < 0.5) return 9.0;
  vec2 head = J[0], neck = J[1], hip = J[2];
  float d = melt(limb(p, neck + vec2(-0.01, -0.12), mix(neck, hip, 0.62), 0.165, 0.125), limb(p, mix(neck, hip, 0.6), hip, 0.125, 0.14), 0.05);
  d = melt(d, limb(p, neck, head, 0.066, 0.06), 0.05);
  vec2 h = (p - head) * spin(0.18); float skull = length(h * vec2(1.12, 0.92)) - 0.108; skull = min(skull, length((h - vec2(0.045, -0.075)) * vec2(1.0, 1.1)) - 0.056);   // skull and jaw
  skull = min(skull, limb(h, vec2(0.085, 0.0), vec2(0.115, -0.02), 0.02, 0.012));                                                                                            // nose
  d = melt(d, skull, 0.022);
  for (int k = none; k < 2; k++) {
    vec2 s = J[3 + 3 * k], e = J[4 + 3 * k], w = J[5 + 3 * k], fore = normalize(w - e + 1e-5);
    float arm = melt(limb(p, s, mix(s, e, 0.45), 0.078, 0.066), limb(p, mix(s, e, 0.45), e, 0.066, 0.045), 0.03);
    arm = melt(arm, melt(limb(p, e, mix(e, w, 0.3), 0.048, 0.057), limb(p, mix(e, w, 0.3), w, 0.057, 0.036), 0.03), 0.02);
    float glove = min(limb(p, w, w + fore * 0.045, 0.074, 0.084), length(p - w - fore * 0.02 - vec2(0.0, 0.066)) - 0.034); glove = min(glove, limb(p, w - fore * 0.085, w - fore * 0.05, 0.052, 0.054));
    d = melt(d, min(arm, glove), 0.016);
    vec2 knee = J[9 + 2 * k], ankle = J[10 + 2 * k], top = hip + vec2(k == 0 ? 0.05 : -0.05, -0.04);
    float leg = melt(limb(p, top, knee, 0.108, 0.062), melt(limb(p, knee, mix(knee, ankle, 0.35), 0.06, 0.063), limb(p, mix(knee, ankle, 0.35), ankle, 0.063, 0.037), 0.03), 0.03);
    leg = min(leg, limb(p, ankle + vec2(-0.03, -0.012), ankle + vec2(0.15, -0.03), 0.042, 0.028));
    leg = melt(leg, limb(p, top, mix(top, knee, 0.72), 0.112, 0.104), 0.02);                                                                                                  // wide shorts
    d = melt(d, leg, 0.03);
  }
  return d;
}

// ---- the bag, in its own measure: 0 in the middle of the leather, y up its chain ----
vec3 toBag(vec3 p, out vec3 still) { vec3 q = p - vec3(REST.x, HANG, 0.0); q.xy = q.xy * spin(-angle); q.zy = q.zy * spin(-sway); q.y += HANG - REST.y; still = q; q.xz = q.xz * spin(twist); return q; }
float link(vec3 p) { vec3 q = vec3(p.x, max(abs(p.y) - 0.015, 0.0), p.z); return length(vec2(length(q.xy) - 0.0135, q.z)) - 0.0046; }
float chain(vec3 p, vec3 a, vec3 b) {
  vec3 w = b - a; float far = length(w); w /= far; float y = dot(p - a, w); vec3 off = p - a - w * clamp(y, 0.0, far); float d = length(off); if (d > 0.07) return d - 0.04;
  vec3 side = normalize(abs(w.y) > 0.9 ? cross(w, vec3(0, 0, 1)) : cross(w, vec3(0, 1, 0))), out_ = cross(side, w); vec3 q = vec3(dot(off, side), 0.0, dot(off, out_)); const float STEP = 0.078;
  float one = mod(y, STEP) - STEP * 0.5, two = mod(y + STEP * 0.5, STEP) - STEP * 0.5; float found = min(link(vec3(q.x, one, q.z)), link(vec3(q.z, two, q.x))); return max(found, max(-y, y - far) - 0.02);
}
float leather(vec3 q, vec3 still) {
  float dent = 0.0, swell = 0.0;
  for (int k = none; k < 3; k++) { vec3 v = still - vec3(-RADIUS, dents[k].x - REST.y, 0.0); float soft = exp(-dents[k].y * 5.5) * dents[k].z, far = dot(v, v); dent += 0.1 * soft * exp(-far * 42.0) + 0.012 * soft * sin(length(v) * 70.0) * exp(-far * 14.0); swell += 0.02 * soft * exp(-far * 5.0); }
  float r = length(q.xz) - RADIUS - 0.012 * smoothstep(0.3, -0.6, q.y) + 0.018 * burst * smoothstep(-0.1, 0.5, q.y); vec2 w = vec2(r, abs(q.y) - HALF_) + 0.05;
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.05 + dent - swell;
}

float capsule(vec3 p, vec3 a, vec3 b, float r) { vec3 v = p - a, w = b - a; return length(v - w * clamp(dot(v, w) / dot(w, w), 0.0, 1.0)) - r; }
float drum(vec3 p, float r, float h) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float brick(vec3 p, vec3 b, float r) { vec3 d = abs(p) - b + r; return min(max(d.x, max(d.y, d.z)), 0.0) + length(max(d, 0.0)) - r; }

// what stands in the room: x how far, y what it is: 1 leather, 2 iron, 3 bulb, 4 rubber, 5 wood, 6 zinc
vec2 best(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
vec2 things(vec3 p) {
  vec3 still, q = toBag(p, still); vec2 d = vec2(9.0, 0.0); float near = length(vec2(length(q.xz), max(abs(q.y - 0.9) - 1.75, 0.0))) - 0.32;
  if (near > 0.12) d = vec2(near, 1.0);
  else {
    d = vec2(leather(q, still) * 0.8, 1.0); vec3 ring = vec3(0.0, 1.02, 0.0), m = vec3(abs(q.x), q.y, abs(q.z));
    float iron = chain(m, vec3(0.155, 0.6, 0.155), ring); iron = min(iron, chain(q, ring, vec3(0.0, HANG - REST.y, 0.0))); vec3 r = q - ring; iron = min(iron, length(vec2(length(r.xy) - 0.032, r.z)) - 0.008);
    vec3 g = m - vec3(0.155, 0.585, 0.155); iron = min(iron, length(vec2(length(g.xy) - 0.024, g.z)) - 0.006); d = best(d, vec2(iron, 2.0));
  }
  vec3 l = p - bulb; float glass = length(l * vec3(1.0, 0.86, 1.0)) - 0.045; d = best(d, vec2(glass, 3.0)); d = best(d, vec2(drum(l - vec3(0.0, 0.075, 0.0), 0.021, 0.034), 4.0)); d = best(d, vec2(capsule(p, bulb + vec3(0.0, 0.1, 0.0), bulbHome, 0.006), 4.0));
  // the beam, pipes under the roof, a stool with a bucket, two plates against the wall
  d = best(d, vec2(brick(p - vec3(0.8, 4.04, 0.0), vec3(6.0, 0.02, 0.09), 0.006), 2.0)); d = best(d, vec2(brick(p - vec3(0.8, 4.18, 0.0), vec3(6.0, 0.14, 0.014), 0.004), 2.0));
  float pipe = length(p.yz - vec2(3.5, -2.06)) - 0.055; pipe = min(pipe, length(p.yz - vec2(3.34, -2.1)) - 0.03); pipe = min(pipe, length(p.xz - vec2(4.75, -2.06)) - 0.055); float collar = max(length(p.yz - vec2(3.5, -2.06)) - 0.074, abs(mod(p.x, 1.9) - 0.95) - 0.035); d = best(d, vec2(min(pipe, collar), 6.0));
  vec3 s = p - vec3(3.35, 0.0, -1.35); float stool = length(s - vec3(0.0, 0.4, 0.0)) - 0.62;
  if (stool > 0.1) d = best(d, vec2(stool, 5.0));
  else { float seat = drum(s - vec3(0.0, 0.52, 0.0), 0.185, 0.018) - 0.006; for (int k = none; k < 3; k++) { float a = 0.5 + 2.094 * float(k); vec3 c = vec3(cos(a), 0.0, sin(a)); seat = min(seat, capsule(s, c * 0.13 + vec3(0, 0.51, 0), c * 0.22, 0.016)); } d = best(d, vec2(seat, 5.0));
    vec3 b = s - vec3(0.0, 0.65, 0.0); float wide = 0.1 + b.y * 0.16; d = best(d, vec2(max(abs(length(b.xz) - wide) - 0.004, abs(b.y) - 0.105) * 0.9, 6.0)); }
  for (int k = none; k < 2; k++) { vec3 w = p - vec3(-1.95 - 0.55 * float(k), 0.3 - 0.06 * float(k), -2.02); w.yz = w.yz * spin(0.24); float R = 0.3 - 0.06 * float(k); vec2 at = vec2(length(w.xy), w.z); float plate = max(at.x - R, abs(at.y) - 0.03 + 0.014 * smoothstep(0.07, 0.1, at.x) * smoothstep(R - 0.03, R - 0.05, at.x)); plate = max(plate, 0.027 - at.x); d = best(d, vec2(plate * 0.8, 4.0)); }
  return d;
}

// ---- light ----
// how near the way from a to b comes to the segment c to d, and where on a to b
vec2 nearOf(vec3 a, vec3 b, vec3 c, vec3 d) { vec3 u = b - a, v = d - c, w = a - c; float A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), N = max(A * C - B * B, 1e-6); float s = clamp((B * E - C * D) / N, 0.0, 1.0), h = clamp((B * s + E) / C, 0.0, 1.0); s = clamp((B * h - D) / A, 0.0, 1.0); return vec2(length(w + u * s - v * h), s); }
vec3 bagPoint(float y) { vec3 q = vec3(0.0, y - (HANG - REST.y), 0.0); q.zy = q.zy * spin(sway); q.xy = q.xy * spin(angle); return q + vec3(REST.x, HANG, 0.0); }
float manShade(vec3 p) { if (manOn < 0.5 || p.z * bulb.z >= 0.0) return 1.0; float s = p.z / (p.z - bulb.z); vec2 q = mix(p, bulb, s).xy; float soft = 0.004 + 0.024 * s; return smoothstep(-soft, soft, man(q)); }
vec3 low_, high_, tip_;
float bagShade(vec3 p) {
  // the bag has flat ends, so its shadow has them too: how far the ray passes from the endless axis, and how far beyond an end
  vec3 axis = normalize(high_ - low_), mid = (high_ + low_) * 0.5, u = bulb - p, w = p - mid; float b = dot(u, axis), a = dot(u, u) - b * b, s = clamp(-(dot(u, w) - b * dot(w, axis)) / max(a, 1e-5), 0.0, 1.0); vec3 at = w + u * s; float up = dot(at, axis);
  vec2 off = vec2(length(at - axis * up) - RADIUS, abs(up) - HALF_) + 0.05; float soft = 0.006 + 0.07 * s; float shade = smoothstep(-soft, soft, min(max(off.x, off.y), 0.0) + length(max(off, 0.0)) - 0.05); vec2 c = nearOf(p, bulb, high_, tip_); return shade * (1.0 - 0.75 * (1.0 - smoothstep(0.004, 0.016 + 0.03 * s, c.x))); }
const vec3 AMBER = vec3(1.0, 0.62, 0.3);
vec3 lit(vec3 p, vec3 n, vec3 rd, vec3 colour, float rough, float shine, float shade) {
  vec3 l = bulb - p; float d2 = dot(l, l); l /= sqrt(d2); float face = max(dot(n, l), 0.0); vec3 h = normalize(l - rd); float gloss = pow(max(dot(n, h), 0.0), mix(180.0, 6.0, rough)) * mix(2.6, 0.12, rough) * shine;
  vec3 sum = AMBER * power / (d2 + 0.12) * (colour * face + gloss * step(0.0, dot(n, l))) * shade;
  // the moon through a window behind the eye, and the glow of the hot bricks
  vec3 m = normalize(vec3(4.6, 3.7, 4.4) - p); vec3 hm = normalize(m - rd); sum += vec3(0.16, 0.3, 0.6) * cold * (colour * (max(dot(n, m), 0.0) * 0.75 + 0.1 + 0.08 * n.y) + shine * 0.3 * pow(max(dot(n, hm), 0.0), mix(70.0, 5.0, rough)));
  float back = max(-n.z * 0.5 + 0.35, 0.0); sum += mix(vec3(1.0, 0.2, 0.05), vec3(0.06, 0.32, 1.0), blue) * heat * colour * back * 1.3 / (1.0 + 0.35 * (p.z + 2.2) * (p.z + 2.2)); return sum;
}

// ---- brick ----
vec4 cellOf(vec2 p) { float row = floor(p.y / BRICK.y); vec2 q = vec2(p.x / BRICK.x + 0.5 * mod(row, 2.0) + 0.06 * hash1(row), p.y / BRICK.y); vec2 id = floor(q); return vec4(id, fract(q)); }
float brickHeight(vec2 p) { p += 0.006 * (vec2(noise2(p * 21.0), noise2(p * 21.0 + 40.0)) - 0.5); vec4 c = cellOf(p); vec2 e = min(c.zw, 1.0 - c.zw) * BRICK; float edge = min(e.x, e.y); float up = smoothstep(0.004, 0.0135, edge + 0.004 * (noise2(p * 60.0) - 0.5)); float gone = step(0.955, hash2(c.xy + 3.0)); return up * (0.7 + 0.5 * hash2(c.xy)) * (1.0 - 0.8 * gone) + 0.16 * noise2(p * 45.0) + 0.1 * noise2(p * 120.0); }
vec3 brickColour(vec2 p, out float up) { vec4 c = cellOf(p + 0.006 * (vec2(noise2(p * 21.0), noise2(p * 21.0 + 40.0)) - 0.5)); vec2 e = min(c.zw, 1.0 - c.zw) * BRICK; up = smoothstep(0.004, 0.012, min(e.x, e.y)); float a = hash2(c.xy), b = hash2(c.xy + 9.0);
  vec3 stone = mix(vec3(0.36, 0.13, 0.075), vec3(0.24, 0.095, 0.07), a); stone = mix(stone, vec3(0.42, 0.22, 0.13), step(0.8, b) * 0.6); stone = mix(stone, vec3(0.09, 0.06, 0.055), step(0.9, a) * 0.7); stone *= 0.65 + 0.6 * fbm2(p * 28.0);
  vec3 c_ = mix(vec3(0.3, 0.265, 0.23) * (0.6 + 0.5 * noise2(p * 70.0)), stone, up); float paint = smoothstep(0.56, 0.66, fbm2(p * vec2(0.8, 1.1) + 11.0) + 0.12 * (noise2(p * 26.0) - 0.5)); c_ = mix(c_, vec3(0.44, 0.4, 0.34) * (0.7 + 0.4 * noise2(p * 9.0)), paint * 0.55 * up); c_ *= 0.55 + 0.6 * smoothstep(0.2, 0.7, fbm2(p * 0.7 + 4.0)); return c_ * mix(0.45, 1.0, smoothstep(0.0, 0.7, p.y)); }
// the hot bricks: 34 columns, each as high as its own sound is loud
vec3 hotBricks(vec2 p, float up) { vec4 c = cellOf(p); float place = (c.x + 0.5 - 0.5 * mod(c.y, 2.0)) * BRICK.x, share = clamp((place + 3.4) / 8.6, 0.0, 0.999), y = (c.y + 0.5) * BRICK.y; float level = bands[int(share * 63.0)] * 3.5 * mix(0.75, 1.15, hash1(c.x + 0.5)) ; float on = smoothstep(-0.02, 0.16, level - y) * step(0.02, level), top = exp(-max(level - y, 0.0) * 2.1);
  float grain = 0.55 + 0.7 * fbm2(p * 24.0 + time * 0.05), rim = smoothstep(0.0, 0.2, min(c.z, 1.0 - c.z)) * smoothstep(0.0, 0.3, min(c.w, 1.0 - c.w)); vec3 glow = mix(vec3(0.62, 0.045, 0.012), vec3(1.5, 0.42, 0.07), top * grain); glow = mix(glow, mix(vec3(0.02, 0.07, 0.75), vec3(0.16, 0.85, 1.7), top * grain), blue); return glow * on * (up * mix(0.7, 1.0, rim) * grain + 0.12) * (0.75 + 0.5 * hash2(c.xy + 21.0)); }

vec3 bump(vec3 n, vec3 a, vec3 b, float x, float y, float amount) { return normalize(n - (a * x + b * y) * amount); }

vec3 shadeRoom(vec3 p, vec3 n, vec3 rd, float far) {
  float shade = manShade(p) * bagShade(p); float fine = clamp(1.2 - far * lens * 0.16, 0.25, 1.0);
  if (abs(n.y) > 0.5) {
    if (n.y < 0.0) { float plank = p.z / 0.21, id = floor(plank), gap = smoothstep(0.0, 0.05, min(fract(plank), 1.0 - fract(plank))); vec3 c = vec3(0.105, 0.07, 0.045) * (0.6 + 0.7 * hash1(id)) * (0.6 + 0.7 * noise2(vec2(p.x * 1.6, p.z * 28.0))) * gap; return lit(p, n, rd, c, 0.9, 0.1, shade); }
    vec2 u = p.xz; float worn = fbm2(u * 1.3), fleck = noise2(u * 34.0), crack = smoothstep(0.012, 0.0, abs(fbm2(u * 0.8 + 5.0) - 0.47)) ; vec3 c = vec3(0.17, 0.155, 0.14) * (0.55 + 0.75 * worn) * (0.86 + 0.22 * fleck) * (1.0 - 0.7 * crack); float wet = smoothstep(0.5, 0.62, fbm2(u * 1.1 + 2.0) + 0.35 * exp(-dot(u - vec2(0.75, 0.1), u - vec2(0.75, 0.1)) * 1.1)); float h = 0.002;
    vec3 m = bump(n, vec3(1, 0, 0), vec3(0, 0, 1), noise2((u + vec2(h, 0)) * 26.0) - noise2(u * 26.0), noise2((u + vec2(0, h)) * 26.0) - noise2(u * 26.0), 2.2 * fine * (1.0 - wet)); float under = 1.0 - 0.45 * exp(-dot(u - bagPoint(0.0).xz, u - bagPoint(0.0).xz) * 6.0); return lit(p, m, rd, c * mix(1.0, 0.55, wet) * under, mix(0.8, 0.16, wet), mix(0.2, 0.7, wet), shade);
  }
  bool side = abs(n.x) > 0.5; vec2 u = side ? vec2(p.z + 20.0, p.y) : p.xy; vec3 a = side ? vec3(0, 0, 1) : vec3(1, 0, 0); float h = 0.0018, up, at = brickHeight(u); vec3 m = bump(n, a, vec3(0, 1, 0), brickHeight(u + vec2(h, 0)) - at, brickHeight(u + vec2(0, h)) - at, 1.15 * fine);
  vec3 c = brickColour(u, up); vec3 sum = lit(p, m, rd, c, 0.85, 0.16, shade); if (abs(n.z) > 0.5) sum += hotBricks(u, up) * mix(0.03, 1.0, manShade(p) * mix(0.35, 1.0, bagShade(p))) * (0.5 + 0.6 * kick);
  return sum;
}

vec3 shadeThing(vec3 p, vec3 rd, float what) {
  vec2 e = vec2(0.0006, -0.0006); vec3 n = vec3(0.0); for (int k = none; k < 4; k++) { vec3 s = vec3(float(((k + 3) >> 1) & 1), float((k >> 1) & 1), float(k & 1)) * 2.0 - 1.0; n += s * things(p + s * 0.0007).x; } n = normalize(n + 1e-7);
  float man_ = manShade(p);
  if (what < 1.5) {
    vec3 still, q = toBag(p, still); float a = atan(q.x, q.z), y = q.y; vec2 u = vec2(a * RADIUS, y); float grain = noise2(u * 210.0) * 0.6 + noise2(u * 95.0) * 0.4, crease = fbm2(u * vec2(14.0, 26.0)); float ends = smoothstep(0.43, 0.436, abs(y));
    vec3 hide = mix(vec3(0.2, 0.036, 0.024), vec3(0.13, 0.024, 0.02), fbm2(u * 5.0)); float worn = smoothstep(0.42, 0.75, fbm2(u * vec2(7.0, 5.0) + 3.0) + 0.42 * exp(-pow((y - 0.05) / 0.24, 2.0)) - 0.18); hide = mix(hide, vec3(0.34, 0.16, 0.09), worn * 0.62 * (0.6 + 0.6 * crease)); hide = mix(hide, vec3(0.03, 0.026, 0.026), ends);
    // seams, their thread, straps
    float sa = abs(abs(a) - 1.35) * RADIUS, seam = smoothstep(0.006, 0.001, sa), thread = smoothstep(0.0032, 0.0016, abs(sa - 0.013)) * smoothstep(0.1, 0.25, fract(y * 62.0)) ; float band = min(abs(abs(y) - 0.433), 1.0), sew = smoothstep(0.0026, 0.0012, abs(band - 0.012)) * smoothstep(0.15, 0.3, fract(a * 15.0)); hide *= 1.0 - 0.75 * max(seam, smoothstep(0.004, 0.001, band)); hide = mix(hide, vec3(0.42, 0.34, 0.24), max(thread, sew) * 0.75);
    vec2 stamp = vec2(a * RADIUS / 0.3 + 0.5, (y + 0.02) / 0.075 + 0.5); if (all(greaterThan(stamp, vec2(0.0))) && all(lessThan(stamp, vec2(1.0)))) hide = mix(hide, vec3(0.62, 0.54, 0.42), texture2D(named, stamp).r * (0.45 + 0.5 * crease) * (1.0 - 0.4 * worn));
    float rough = mix(0.42, 0.72, worn), gloss = 0.75; vec3 t = normalize(cross(vec3(0, 1, 0), n)); float h = 0.0016; float g0 = grain * 0.5 + crease, gx = noise2((u + vec2(h, 0)) * 210.0) * 0.3 + noise2((u + vec2(h, 0)) * 95.0) * 0.2 + fbm2((u + vec2(h, 0)) * vec2(14.0, 26.0)), gy = noise2((u + vec2(0, h)) * 210.0) * 0.3 + noise2((u + vec2(0, h)) * 95.0) * 0.2 + fbm2((u + vec2(0, h)) * vec2(14.0, 26.0));
    // the bag once it has burst: a ragged rent, and later the grey tape that holds it
    float jag = 0.05 * (noise2(vec2(y * 9.0, 2.0)) - 0.5) + 0.03 * (noise2(vec2(y * 40.0, 5.0)) - 0.5), rent = abs(a * RADIUS - 0.04 - jag) - 0.05 * smoothstep(0.42, 0.1, abs(y - 0.05)), hole = torn * smoothstep(0.003, -0.003, rent) * step(abs(y - 0.05), 0.42);
    hide = mix(hide, vec3(0.3, 0.19, 0.12), torn * smoothstep(0.02, 0.0, abs(rent)) * step(abs(y - 0.05), 0.42)); float wrap = fract((y + 0.03 * a) * 11.0), tape = taped * smoothstep(0.33, 0.325, abs(y - 0.02 - 0.03 * sin(a * 2.0))); hide = mix(hide, vec3(0.105, 0.11, 0.12) * (0.75 + 0.35 * noise2(u * vec2(18.0, 90.0))) * (0.62 + 0.38 * smoothstep(0.0, 0.07, wrap)), tape); rough = mix(rough, 0.38, tape);
    n = normalize(n - (t * (gx - g0) + vec3(0, 1, 0) * (gy - g0)) * 0.55 * (1.0 - 0.6 * tape)); vec3 c = lit(p, n, rd, hide, rough, gloss, 1.0); c = mix(c, vec3(0.11, 0.07, 0.035) * power * 0.12 * (0.5 + noise2(u * 180.0)), hole * (1.0 - taped)); float foot = 0.55 + 0.45 * smoothstep(-0.6, -0.35, y); return c * foot;
  }
  if (what < 2.5) return lit(p, n, rd, vec3(0.12, 0.115, 0.11) * (0.5 + 0.7 * noise3(p * 38.0)), 0.34, 1.0, man_ * mix(1.0, bagShade(p), step(3.9, p.y)));
  if (what < 3.5) return AMBER * vec3(1.0, 1.05, 1.0) * (2.5 + 5.0 * power * 0.14) * (0.35 + 0.65 * pow(max(dot(n, -rd), 0.0), 0.6)) * smoothstep(0.0, 0.5, power);
  float shade = man_ * bagShade(p);
  if (what < 4.5) return lit(p, n, rd, vec3(0.028, 0.027, 0.028) * (0.7 + 0.6 * noise3(p * 30.0)), 0.55, 0.5, shade);
  if (what < 5.5) return lit(p, n, rd, vec3(0.27, 0.16, 0.085) * (0.55 + 0.7 * noise3(p * vec3(30.0, 8.0, 90.0))), 0.6, 0.35, shade);
  return lit(p, n, rd, mix(vec3(0.24, 0.25, 0.25), vec3(0.2, 0.09, 0.045), smoothstep(0.5, 0.7, fbm3(p * 7.0))) * (0.7 + 0.5 * noise3(p * 40.0)), 0.42, 0.7, shade);
}

float wallAt(vec3 ro, vec3 rd, out vec3 n) { vec3 inv = 1.0 / (rd + vec3(equal(rd, vec3(0.0))) * 1e-6), t = max((LOW - ro) * inv, (HIGH - ro) * inv); float m = min(t.x, min(t.y, t.z)); n = m == t.x ? vec3(-sign(rd.x), 0.0, 0.0) : m == t.y ? vec3(0.0, -sign(rd.y), 0.0) : vec3(0.0, 0.0, -sign(rd.z)); return m; }

void main() {
  vec2 at = (gl_FragCoord.xy * 2.0 - size) / size.y; vec3 ro = eye, rd = normalize(turn * vec3(at * lens, -1.0)); vec3 sum = vec3(0.0), keep = vec3(1.0); float first = 0.0;
  low_ = bagPoint(-HALF_ + 0.12); high_ = bagPoint(HALF_ - 0.12); tip_ = bagPoint(HANG - REST.y);
  for (int turn_ = none; turn_ < 2; turn_++) {
    vec3 n; float wall = wallAt(ro, rd, n), t = 0.01, what = 0.0; int most = turn_ == 0 ? 130 : 46;
    for (int k = none; k < most; k++) { vec2 d = things(ro + rd * t); if (d.x < 0.00035 + 0.00025 * t) { what = d.y + float(none); break; } t += d.x; if (t > wall) break; }
    if (what < 0.5) t = wall; if (turn_ == 0) first = t; vec3 p = ro + rd * t;
    vec3 c = what > 0.5 ? shadeThing(p, rd, what) : shadeRoom(p, n, rd, t); sum += keep * c;
    if (what > 0.5 || n.y < 0.5) break;
    float wet = smoothstep(0.5, 0.62, fbm2(p.xz * 1.1 + 2.0) + 0.35 * exp(-dot(p.xz - vec2(0.75, 0.1), p.xz - vec2(0.75, 0.1)) * 1.1)), mirror = wet * (0.05 + 0.75 * pow(1.0 + rd.y, 4.0)); if (mirror < 0.012) break;
    keep *= mirror; vec2 ripple = vec2(noise2(p.xz * 17.0), noise2(p.xz * 17.0 + 50.0)) - 0.5; ro = p + vec3(0, 0.002, 0); rd = normalize(vec3(rd.x, -rd.y, rd.z) + vec3(ripple.x, 0.0, ripple.y) * 0.035);
  }

  // the dust in the light: the man and the bag cut their dark shapes out of it
  rd = normalize(turn * vec3(at * lens, -1.0)); float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), reach = min(first, 9.0), step_ = reach / 20.0; vec3 air = vec3(0.0);
  for (int k = none; k < 20; k++) { vec3 p = eye + rd * step_ * (float(k) + jitter); vec3 l = bulb - p; float smoky = 0.55 + 0.9 * noise3(p * 1.7 + vec3(time * 0.09, -time * 0.05, 0.0)); air += AMBER * power / (dot(l, l) + 0.09) * manShade(p) * bagShade(p) * smoky * step_; }
  sum += air * dust;

  // the shadow come off the wall: a body of black smoke with embers in its skin
  if (smoke > 0.01 && abs(rd.z) > 1e-3) {
    float a = (0.34 - eye.z) / rd.z, b = (-0.34 - eye.z) / rd.z, from = max(min(a, b), 0.0), to = min(max(a, b), first);
    if (to > from) { float s = (to - from) / 34.0, clear = 1.0; vec3 body = vec3(0.0);
      for (int k = none; k < 34; k++) { vec3 p = eye + rd * (from + s * (float(k) + jitter)); vec3 w = p * 5.0 + vec3(0.0, -time * 0.9, 0.0); vec2 push = vec2(noise3(w) - 0.5, noise3(w + 30.0) - 0.62) * 0.11 + (vec2(noise3(w * 3.1), noise3(w * 3.1 + 9.0)) - vec2(0.5, 0.62)) * 0.055; float d = man(p.xy + push), thick = sqrt(max(-d, 0.0) * 0.3 + 0.0001), dense = smoothstep(0.03, -0.02, abs(p.z) - thick) * smoothstep(0.012, -0.03, d) * smoke;
        float wisp = smoothstep(0.62, 0.9, noise3(p * vec3(7.0, 3.6, 7.0) + vec3(0.0, -time * 1.5, 4.0))) * exp(-max(d, 0.0) * 8.0) * smoothstep(0.24, 0.05, abs(p.z)) * 0.6 * smoke; float all_ = dense * 30.0 + wisp * 9.0; if (all_ < 0.01) continue; float cut = exp(-all_ * s);
        float skin = exp(-abs(d) * 60.0) * smoothstep(0.42, 0.75, noise3(p * vec3(6.0, 4.0, 6.0) + vec3(0.0, -time * 1.1, 9.0))), ember = smoothstep(0.7, 0.86, noise3(p * vec3(58.0, 34.0, 58.0) + vec3(0.0, -time * 2.6, 0.0))) * smoothstep(0.5, 0.7, noise3(p * 5.0 + vec3(0.0, -time * 0.5, 3.0))); vec3 l = bulb - p; vec3 glow = vec3(1.9, 0.38, 0.05) * (skin * 0.75 + ember * dense * 1.6) * (0.35 + 1.3 * kick) + AMBER * power / (dot(l, l) + 0.1) * 0.02 * (wisp * 4.0 + dense); body += clear * (1.0 - cut) * glow; clear *= cut; }
      sum = sum * clear + body; }
  }
  gl_FragColor = vec4(max(sum, 0.0), 1.0);
}`;
