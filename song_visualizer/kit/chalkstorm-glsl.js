// The white desert of `chalkstorm`, marched: dunes of chalk under a thunder sky with one burning slit of light at its edge, and two hands of chalk as large as hills that
// lift a bar of iron. Both hands are one, mirrored at x = 0. `none` is always 0: added to the start of a loop, it keeps Windows' shader compiler from unrolling it.

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `precision highp float;
uniform vec3 eye, sun, fire, storm; uniform mat3 turn; uniform vec2 size; uniform vec4 bolts[3]; uniform vec3 slams[3]; uniform float bands[64];
uniform float lens, time, lift, bend, bars, handX, handY, face, curl, wheels, roll, kick, flash, dust, white, spin, isNamed; uniform int none; uniform sampler2D named;

const float S = 4.0, BAR = 2.5, PLATE = 15.0, HOLD = 25.0, GRIP = 5.0;      // a hand's size, the bar's radius, a plate's radius, where on the bar the hands hold, how far the bar lies before the palms

float hash2(vec2 p) { p = fract(p * vec2(0.12334, 0.34545)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.1370)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.1 + 7.0) * 0.27 + noise2(p * 4.3 + 3.0) * 0.14 + noise2(p * 8.9 + 5.0) * 0.07; }
float band(float share) { return bands[int(clamp(share, 0.0, 0.999) * 48.0)]; }
float melt(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float limb(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 v = p - a, w = b - a; float h = clamp(dot(v, w) / dot(w, w), 0.0, 1.0); return length(v - w * h) - mix(ra, rb, h); }
float box(vec3 p, vec3 b, float r) { vec3 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0) - r; }

// ---- the ground: dunes, and the rings a slam sends through them ----
float land(vec2 g) {
  float far = length(g * vec2(0.6, 1.0)), h = (noise2(g * 0.013 + 4.0) * 15.0 + noise2(g * 0.045) * 3.0) * smoothstep(48.0, 170.0, far) + noise2(g * 0.09 + 2.0) * 1.1 + 0.35 * sin(g.y * 0.55 + 3.0 * noise2(g * 0.05)) * smoothstep(0.2, 0.8, noise2(g * 0.03 + 9.0));
  for (int k = none; k < 3; k++) { float r = length(vec2(abs(g.x) - slams[k].z, g.y)), w = (r - 12.0 - slams[k].x * 95.0) / 7.0; h += slams[k].y * 5.5 * exp(-w * w) * exp(-slams[k].x * 1.6); }
  // the arms push the chalk up where they come out of it
  float r = length(vec2(abs(g.x) - handX, g.y)); h += 5.0 * exp(-r * r / 210.0) * (1.0 - wheels);
  return h;
}

// ---- a hand, palm to +z, fingers up, in its own measure ----
float hand(vec3 p) {
  float d = box(p - vec3(0.0, 0.0, 0.05), vec3(2.1, 2.2, 0.82), 0.7);
  d = melt(d, limb(p, vec3(0.0, -1.7, -0.1), vec3(0.1, -4.6, -0.2), 1.25, 1.32), 0.8); d = min(d, limb(p, vec3(0.1, -4.6, -0.2), vec3(0.3, -16.0, -0.6), 1.32, 2.5));
  d = melt(d, length((p - vec3(-1.35, -1.0, 0.55)) * vec3(0.9, 0.62, 1.0)) - 0.85, 0.5);                                                                 // the ball of the thumb
  for (int k = none; k < 4; k++) {
    float f = float(k), x = 1.62 - f * 1.07, tall = k == 0 ? 0.78 : k == 1 ? 0.96 : k == 2 ? 1.04 : 0.94, r = k == 0 ? 0.43 : 0.5, fan = (1.0 - curl) * (1.5 - f) * 0.09;
    vec3 a = vec3(x, 1.85 - 0.16 * abs(f - 1.8), 0.0); float t1 = mix(0.08, 0.62, curl), t2 = t1 + mix(0.12, 1.5, curl), t3 = t2 + mix(0.1, 1.02, curl);
    vec3 b = a + vec3(fan, cos(t1), sin(t1)) * 2.1 * tall, c = b + vec3(fan, cos(t2), sin(t2)) * 1.35 * tall, e = c + vec3(fan, cos(t3), sin(t3)) * 0.95 * tall;
    float one = melt(limb(p, a, b, r * 1.08, r), melt(limb(p, b, c, r * 1.02, r * 0.92), limb(p, c, e, r * 0.92, r * 0.76), 0.1), 0.1); d = melt(d, one, 0.24);
  }
  vec3 a = vec3(-1.75, -0.7, 0.45), b = mix(vec3(-2.95, 0.7, 0.75), vec3(-1.9, 0.75, 1.75), curl), c = mix(vec3(-3.35, 2.0, 0.8), vec3(-0.55, 1.35, 2.55), curl);
  return melt(d, melt(limb(p, a, b, 0.72, 0.56), limb(p, b, c, 0.56, 0.44), 0.15), 0.35);
}
vec3 toHand(vec3 p) { vec3 q = vec3(abs(p.x) - handX, p.y - handY, p.z) / S; float c = cos(face), s = sin(face); return vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c); }
float handAt(vec3 p) {
  vec3 q = toHand(p); float shell = box(q - vec3(-0.3, -4.0, 0.7), vec3(3.8, 10.2, 3.2), 0.0); if (shell > 1.2) return shell * S;
  float rough = noise3(q * 1.7) * 0.16 + noise3(q * 5.3) * 0.06, crack = smoothstep(0.05, 0.0, abs(noise3(q * vec3(1.1, 0.75, 1.1) + 5.0) - 0.5)) * 0.07;
  return (hand(q) + rough - 0.1 + crack) * S * 0.72;
}

// ---- iron: the bar with two plates on each end, and the plates that roll alone ----
float plateAt(vec2 c, float r) { float l = r - PLATE, w = abs(c.x) - 1.7; float d = length(max(vec2(l, w), 0.0)) + min(max(l, w), 0.0) - 0.25; float dish = smoothstep(PLATE * 0.9, PLATE * 0.85, r) * smoothstep(PLATE * 0.28, PLATE * 0.33, r); return d + dish * 0.8 * step(l, 0.0); }
vec2 ironAt(vec3 p) {
  vec2 d = vec2(1e4, 0.0);
  if (bars > 0.5) {
    vec3 q = vec3(abs(p.x), p.y - lift + bend * (pow(abs(p.x) / 46.0, 2.0) - 0.25), p.z - GRIP); float r = length(q.yz);
    float rod = max(r - BAR * (q.x > 41.0 ? 1.22 : 0.94), q.x - 66.0), collar = max(r - 4.4, abs(q.x - 41.5) - 1.0); d = vec2(min(rod, collar), 3.0);
    float one = plateAt(vec2(q.x - 45.2, 0.0), r), two = plateAt(vec2(q.x - 50.0, 0.0), r); if (one < d.x) d = vec2(one, 4.0); if (two < d.x) d = vec2(two, 5.0);
  }
  if (wheels > 0.01) {
    float lane = floor(p.x / 44.0 + 0.5), side = hash2(vec2(lane, 3.0)); vec3 q = vec3(p.x - lane * 44.0, 0.0, p.z - roll * (0.8 + 0.5 * side) - side * 130.0); float n = floor(q.z / 130.0 + 0.5); q.z -= n * 130.0;
    float up = PLATE - 1.0 - 34.0 * (1.0 - wheels) + 2.5 * abs(sin(roll * 0.05 + side * 9.0 + n)); q.y = p.y - up; float r = length(q.yz), one = abs(lane) < 0.5 ? 1e4 : plateAt(vec2(q.x, 0.0), r);
    one = min(one, max(9.0, 22.0 - abs(q.x) - 1.7)); if (one < d.x) d = vec2(one, 6.0);
  }
  return d;
}

// 1 chalk hand, 2 ground, 3 and more iron
vec2 world(vec3 p) {
  vec2 d = vec2((p.y - land(p.xz)) * 0.72, 2.0); if (wheels < 0.99) { float h = handAt(p + vec3(0.0, wheels * 90.0, 0.0)); float m = melt(d.x, h, 2.2); if (h < d.x) d.y = 1.0; d.x = m; }
  vec2 i = ironAt(p); if (i.x * 0.8 < d.x) d = vec2(i.x * 0.8, i.y); return d;
}

// ---- the sky: a lid of cloud lit from inside as the equalizer, and the burning slit under it ----
vec3 sky(vec3 rd) {
  float el = rd.y, az = atan(rd.x, -rd.z), fold = abs(az) > 1.5708 ? 3.14159 - abs(az) : abs(az); vec2 at = rd.xz / (abs(el) + 0.14);
  float puff = fbm2(at * 0.55 + vec2(time * 0.012, 0.0)), deep = fbm2(at * 1.25 + puff * 1.6 - vec2(0.0, time * 0.02)); vec3 c = mix(vec3(0.012, 0.014, 0.022), vec3(0.10, 0.115, 0.15), pow(clamp(deep * 1.25 - 0.18, 0.0, 1.0), 1.6));
  // the bands melt into each other and waver with the cloud, or they stand in the sky like cut paper
  float place = clamp(fold / 1.5708 + (puff - 0.5) * 0.09, 0.0, 0.97) * 48.0, one = floor(place), share = smoothstep(0.15, 0.85, place - one), level = mix(band((one + 0.5) / 48.0), band((one + 1.5) / 48.0), share), tall = 0.05 + 0.75 * level * level, sheet = smoothstep(tall, tall * 0.35, el) * level * smoothstep(0.25, 0.75, deep); c += storm * sheet * (0.7 + 1.9 * level);
  c += storm * flash * pow(deep, 2.0) * 1.7 * exp(-abs(fold - 0.5) * 0.8);
  float under = smoothstep(0.13, 0.015, el + 0.05 * (puff - 0.5)), toward = 0.25 + 0.75 * pow(max(dot(normalize(rd.xz + 1e-4), normalize(sun.xz)), 0.0), 3.0); c = mix(c, fire * (0.55 + 1.6 * toward), under * (0.35 + 0.65 * toward));
  c += fire * 6.0 * smoothstep(0.9990, 0.9996, dot(rd, sun));
  return c;
}
vec3 mirrorWay, mirrorTint;

vec3 shade(vec3 p, vec3 rd, float t, float what) {
  vec2 e = vec2(1.0, -1.0) * (0.02 + 0.0007 * t); vec3 n = vec3(0.0); for (int k = none; k < 4; k++) { vec3 w = k == 0 ? e.xyy : k == 1 ? e.yyx : k == 2 ? e.yxy : e.xxx; n += w * world(p + w).x; } n = normalize(n + 1e-9);
  // the light of the slit is low and warm, so every hand and dune throws a long shadow
  float lit = 1.0, far = 1.2; for (int k = none; k < 34; k++) { float d = world(p + n * 0.3 + sun * far).x; lit = min(lit, 9.0 * d / far); if (lit < 0.01 || far > 170.0) break; far += clamp(d, 0.7, 14.0); } lit = clamp(lit, 0.0, 1.0);
  float near_ = exp(-t * 0.012), sunny = max(dot(n, sun), 0.0) * lit; vec3 base, glow = vec3(0.0); float metal = 0.0, rough = 1.0;
  if (what < 2.5) {
    vec3 q = what < 1.5 ? p * 0.6 : vec3(p.xz * 0.5, 0.0).xzy; float powder = noise3(q * 3.1) * 0.5 + noise3(q * 11.0) * 0.5 * near_; base = vec3(0.78, 0.77, 0.75) * (0.72 + 0.36 * powder);
    if (what < 1.5) { vec3 h = toHand(p); float line = smoothstep(0.045, 0.0, abs(noise3(h * vec3(1.1, 0.75, 1.1) + 5.0) - 0.5)); base *= 1.0 - 0.72 * line; glow = storm * line * (0.25 + 2.4 * kick) * band(h.y * 0.09 + 0.55); }
  } else {
    vec3 q; float r, a, edge; if (what > 5.5) { float lane = floor(p.x / 44.0 + 0.5), side = hash2(vec2(lane, 3.0)); q = vec3(p.x - lane * 44.0, 0.0, p.z - roll * (0.8 + 0.5 * side) - side * 130.0); float k = floor(q.z / 130.0 + 0.5); q.z -= k * 130.0; q.y = p.y - (PLATE - 1.0 - 34.0 * (1.0 - wheels) + 2.5 * abs(sin(roll * 0.05 + side * 9.0 + k))); a = atan(q.y, q.z) + roll * 0.06; }
    else { q = vec3(abs(p.x), p.y - lift + bend * (pow(abs(p.x) / 46.0, 2.0) - 0.25), p.z - GRIP); a = atan(q.y, q.z) + spin; }
    r = length(q.yz); float grit = noise3(p * 1.9) * 0.6 + noise3(p * 7.0) * 0.4; base = vec3(0.11, 0.112, 0.12) * (0.6 + 0.8 * grit); metal = 0.55; rough = 0.35 + 0.3 * grit;
    if (what < 3.5) { base = vec3(0.4, 0.41, 0.43) * (0.7 + 0.5 * grit); if (q.x < 40.0) { float cut = smoothstep(0.2, 0.6, abs(sin(p.x * 3.0 + a * 9.0) * sin(p.x * 3.0 - a * 9.0))); base *= mix(1.0, 0.5 + 0.5 * cut, near_); } base = mix(base, vec3(0.75), 0.6 * smoothstep(9.0, 3.0, abs(q.x - HOLD)) * smoothstep(0.35, 0.65, grit)); }
    else {
      // the plate's face: ribs of lightning round it, one for each sound, and the name cast between them
      float n1 = floor((a / 6.2831853 + 0.5) * 48.0), in_ = abs(fract((a / 6.2831853 + 0.5) * 48.0) - 0.5) * 2.0, level = band(abs(n1 - 24.0) / 25.0) * (1.0 - 0.8 * isNamed), reach = mix(0.36, 0.84, level), at = r / PLATE;
      glow = mix(storm, vec3(0.9, 0.95, 1.0), 0.3) * smoothstep(0.62, 0.25, in_) * smoothstep(0.34, 0.37, at) * smoothstep(reach + 0.02, reach - 0.04, at) * (0.35 + 2.3 * level);
      glow += storm * (0.4 + 2.6 * kick) * (smoothstep(0.022, 0.0, abs(at - 0.95)) + smoothstep(0.014, 0.0, abs(at - 0.31)) * 0.7);
      vec2 w = vec2(-q.z * sign(p.x) / (PLATE * 2.0) + 0.5, q.y / (PLATE * 2.0) + 0.5); float name = texture2D(named, w).r * isNamed; base = mix(base, vec3(0.75), name * 0.9); glow += storm * name * 0.7; base = mix(base, vec3(0.72), 0.55 * smoothstep(0.55, 0.8, noise3(p * 0.35)));
    }
  }
  vec3 cold = storm * 0.16 + vec3(0.05, 0.06, 0.085); float up = 0.5 + 0.5 * n.y; vec3 c = base * (1.0 - metal * 0.5) * (fire * 2.3 * sunny + cold * up * (0.8 + 0.9 * band(0.3)) + fire * 0.07 * (1.0 - up));
  for (int k = none; k < 3; k++) { vec3 l = vec3(bolts[k].x, bolts[k].y * 0.5 + 30.0, bolts[k].z) - p; float r2 = dot(l, l); c += base * storm * bolts[k].w * max(dot(n, l / sqrt(r2)), 0.0) * 5200.0 / (r2 + 900.0); }
  if (metal > 0.0) { mirrorWay = reflect(rd, n); mirrorTint = base * 3.0 * metal * (1.0 - rough) * (0.4 + 0.6 * lit); float g = pow(max(dot(mirrorWay, sun), 0.0), 26.0) * lit; c += fire * g * 1.2; }
  return c + glow;
}

void main() {
  vec2 at = (gl_FragCoord.xy * 2.0 - size) / size.y; vec3 rd = normalize(turn * vec3(at * lens, -1.0)); float t = 0.4, what = 0.0; const float MOST = 620.0; vec2 d = vec2(0.0);
  for (int k = none; k < 170; k++) { vec3 p = eye + rd * t; d = world(p); if (d.x < 0.0008 * t + 0.004) { what = d.y + float(none); break; } t += min(d.x, 30.0); if (t > MOST || (p.y > 110.0 && rd.y > 0.0)) { t = MOST + 1.0; break; } }
  if (what < 0.5 && t <= MOST) what = d.y;
  vec3 c = vec3(0.0); mirrorWay = rd; mirrorTint = vec3(0.0);
  if (what < 0.5) { mirrorTint = vec3(1.0); t = MOST; } else c = shade(eye + rd * t, rd, t, what);
  if (mirrorTint.x > 0.003) { vec3 way = mirrorWay; way.y = abs(way.y) * 0.9 + 0.02; c += sky(what < 0.5 ? rd : way) * mirrorTint; }
  float toward = pow(max(dot(rd, sun), 0.0), 5.0); if (what > 0.5) c = mix(c, vec3(0.05, 0.055, 0.075) + storm * 0.05 + fire * 0.5 * toward, 1.0 - exp(-pow(t / 330.0, 2.0)));

  // the lightning, a thread of light in the air
  for (int k = none; k < 3; k++) { if (bolts[k].w < 0.01) continue; float far = (bolts[k].z - eye.z) / (abs(rd.z) < 1e-3 ? 1e-3 : rd.z); if (far < 0.0 || far > t + 3.0) continue; vec3 p = eye + rd * far; if (p.y < bolts[k].y) continue;
    float seed = floor(time * 18.0) + float(k) * 31.0, y = p.y, wild = (noise2(vec2(y * 0.045, seed)) - 0.5) * 34.0 + (noise2(vec2(y * 0.16, seed + 5.0)) - 0.5) * 11.0 + (noise2(vec2(y * 0.6, seed + 9.0)) - 0.5) * 3.0, tie = smoothstep(0.0, 26.0, y - bolts[k].y);
    float off = abs(p.x - bolts[k].x - wild * tie), w = 0.16 + far * 0.0012; float branch = abs(p.x - bolts[k].x - wild * tie - (noise2(vec2(y * 0.07, seed + 20.0)) - 0.2) * max(y - bolts[k].y - 22.0, 0.0) * 0.9); c += mix(storm, vec3(1.0), 0.55) * bolts[k].w * (w * 9.0 / (off + w * 0.5) * exp(-off * 0.35) + 0.35 * w * 5.0 / (branch + w) * exp(-branch * 0.6) * step(22.0, y - bolts[k].y)); }

  // chalk in the air
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), reach = min(t, 190.0), step_ = reach / 16.0; vec4 air = vec4(0.0, 0.0, 0.0, 1.0);
  for (int k = none; k < 16; k++) { vec3 p = eye + rd * step_ * (float(k) + jitter); float low = exp(-max(p.y, 0.0) * 0.075), thick = dust * low * smoothstep(0.42, 0.85, noise3(p * vec3(0.045, 0.07, 0.045) + vec3(-time * 0.5, 0.0, time * 0.25)));
    for (int j = 0; j < 3; j++) { float r = length(vec2(abs(p.x) - slams[j].z, p.z)), w = (r - 10.0 - slams[j].x * 80.0) / (9.0 + 20.0 * slams[j].x); thick += slams[j].y * 1.7 * exp(-w * w) * exp(-p.y * (0.1 / (0.35 + slams[j].x))) * exp(-slams[j].x * 1.5) * (0.35 + noise3(p * 0.16 + slams[j].x)); }
    thick += white * smoothstep(0.35, 0.8, noise3(p * vec3(0.07, 0.022, 0.07) + vec3(0.0, time * 0.9, 0.0))) * 0.5;
    float hide = 1.0 - exp(-thick * step_ * 0.022); vec3 light = vec3(0.11, 0.12, 0.15) + storm * (0.1 + 0.5 * flash) + fire * (0.2 + 1.1 * toward); light = mix(light, vec3(0.62, 0.64, 0.68) + storm * 0.12 + fire * 0.3 * toward, white * 0.85); air.rgb += air.a * hide * light; air.a *= 1.0 - hide; }
  c = c * air.a + air.rgb;
  // the powder that falls out of the sky: four curtains of grains, the near ones larger and faster
  if (white > 0.01) for (int k = none; k < 4; k++) {
    float near_ = 1.0 - float(k) * 0.22, many = 9.0 + float(k) * 9.0; vec2 q = at * many; q.x += float(k) * 3.7 + 0.35 * sin(time * 0.9 + q.y * 0.4); q.y += time * (15.0 + 9.0 * float(k)) * near_;
    vec2 cell = floor(q), in_ = fract(q) - 0.5; float luck = hash2(cell + float(k) * 17.0); in_ -= (vec2(hash2(cell + 3.0), hash2(cell + 8.0)) - 0.5) * 0.6;
    c = mix(c, vec3(0.95, 0.96, 1.0), white * step(0.62, luck) * smoothstep(0.17, 0.03, length(in_ * vec2(1.0, 0.5))) * (0.3 + 0.5 * near_));
  }
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;
