// The forms of `sandcastle`, as distances: the beach and the bare floor of the sea, a castle of sand whose every tower has its own growth (0 is flat sand,
// about 0.4 a soft hill, 1 a tower with its battlements), the sea with its swell, and a great shell wound of sand. The sea lies towards +z.
// The driver copies each function into every place that calls it, so each form is called from one place only, in loops that begin at `none`, which is always 0.
export const FORMS = `
#define TAU 6.2831853
uniform vec2 size;
uniform int none;
uniform float time, sea, swell, city, core, bay, glass, twin, twinGlass, waveZ, waveHigh, shellOn, shellWound, shellGone, nameOn;
uniform float ringA[8], ringB[5], wall[64], bands[64], terrace[2];
uniform vec3 twinAt; uniform vec3 shellAt; uniform float shellBig;

float hash1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y); }
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0); return mix(mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y), mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z); }
float fbm2(vec2 p) { return noise2(p) * 0.6 + noise2(p * 2.3 + 5.0) * 0.4; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float bandAt(float s) { float x = clamp(s, 0.0, 1.0) * 63.0; int k = int(x); return mix(bands[k], bands[min(k + 1, 63)], fract(x)); }

// what the last look at the forms met: 0 ground, 1 castle, 2 flag, 4 shell, 5 stone, 6 coral, 7 starfish, 8 weed, 9 old wood, 10 castle of water, 11 the great shell, 12 the moon in it
float met; vec4 own;
// how far a ray may step at most from there: something not looked at may stand that near. It is no distance to a form, so no light is taken away by it
float reach;

float ground(vec2 p) {
  float h = max(-0.052 * max(p.y - 10.5, 0.0), -7.5), back = max(-15.0 - p.y, 0.0), ribs = smoothstep(11.0, 15.0, p.y), r = length(p), rough = noise2(p * mix(0.23, 0.09, smoothstep(20.0, 34.0, abs(p.y)))) - 0.5;
  h += 0.10 * back * smoothstep(0.0, 14.0, back) + rough * (0.12 + 2.4 * smoothstep(6.0, 40.0, back) + 1.6 * smoothstep(24.0, 45.0, p.y));
  // the ribs the sea leaves behind, and the ditch round the castle
  return h + 0.03 * ribs * sin(p.y * 6.0 + 1.6 * sin(p.x * 0.6 + 1.0) + 1.1 * sin(p.x * 1.7) + p.x * 0.4) - 0.3 * exp(-(r - 11.2) * (r - 11.2) * 1.4) * smoothstep(0.3, 1.0, wall[16]);
}

// a tower that stands at the origin
float tower(vec3 p, float h, float r, float g, float seed, float roof) {
  float q = length(p.xz), crisp = smoothstep(0.42, 0.98, g), H = max(h * mix(0.36 * smoothstep(0.0, 0.45, g), 1.0, crisp), 0.001), w = r * 1.75, a = atan(p.z, p.x);
  float hill = max((p.y - H * 0.85 * exp(-q * q / (w * w))) * 0.5, (q - w * 2.1) * 0.7), up = clamp(p.y / H, 0.0, 1.0), R = r * (1.14 - 0.24 * up) + 0.02 * r * sin(p.y * 11.0 / r + seed * 9.0) * step(p.y, H); vec2 d = vec2(q - R, p.y - H); float body = (min(max(d.x, d.y), 0.0) + length(max(d, 0.0))) * 0.92 - 0.015;
  float y = p.y - H, tall = r * 2.5, cone = max(max((q - r * 1.2 * (1.0 - clamp(y / tall, 0.0, 1.0)) - 0.03 * r * sin(y * 13.0 / r + a)) * 0.88, -y - 0.12 * r), y - tall);
  float many = r > 0.5 ? 9.0 : 6.0, ring = max(abs(q - r) - r * 0.17, abs(y - r * 0.08) - r * 0.36), gap = (abs(fract(a / TAU * many) - 0.5) - 0.24) * TAU / many * max(q, 0.1), crown = max(ring, -max(-gap, r * 0.05 - y)) * 0.9;
  return mix(hill, min(body, roof > 0.5 ? cone : crown), crisp);
}
float flag(vec3 p, float seed) {
  float pole = max(length(p.xz) - 0.022, abs(p.y - 0.75) - 0.8), s = clamp(p.x, 0.0, 1.0); vec3 c = p - vec3(0.5, 1.22, 0.0); c.z += 0.17 * s * sin(p.x * 5.5 - time * 6.0 + seed * 5.0); c.y += 0.12 * s * s + 0.05 * s * sin(p.x * 4.0 - time * 5.0);
  vec3 b = abs(c) - vec3(0.5, 0.26 * (1.0 - 0.45 * s), 0.006); return min(pole, (length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0)) * 0.6);
}

// the castle in its own measure, and the towers of the city that stand behind and beside it
float built(vec3 p, bool withCity) {
  float q = length(p.xz), a = atan(p.z, p.x) / TAU, d = 1e3, y = p.y, lift = 0.0; bool near = q < 14.0; vec4 mine = vec4(a * q * TAU, y, -1.0, 1.0);
  if (near) { // two terraces, and the walls between the towers
    if (terrace[0] > 0.01) d = max(q - 8.2 + 0.45 * y, y - 0.8 * terrace[0]) * 0.85; if (terrace[1] > 0.01) d = smin(d, max(q - 4.7 + 0.35 * y, y - 1.9 * terrace[1]) * 0.85, 0.15);
    bool outer = q > 7.8; int k0 = int(mod(floor(a * (outer ? 64.0 : 8.0) + 0.5) + 64.0, outer ? 64.0 : 8.0)); float g = outer ? wall[k0] : ringA[k0], R = outer ? 9.4 : 6.2, high = (outer ? 0.85 : 1.9) * smoothstep(0.5, 1.0, g), thick = outer ? 0.17 : 0.24, many = outer ? 128.0 : 80.0, y0 = outer ? y : y - 0.7 * terrace[0];
    if (high > 0.02) { float w = max(abs(q - R) - thick * (1.1 - 0.2 * y0 / high), y0 - high), m = max(max(abs(q - R) - thick * 1.15, abs(y0 - high - 0.1) - 0.17), (abs(fract(a * many) - 0.5) - 0.28) * q * TAU / many); w = min(w, m) * 0.88; if (w < d) mine.z = 20.0; d = smin(d, w, 0.09); }
  } else reach = min(reach, length(vec2(q - 11.5, max(y - 14.0, 0.0))));
  // the city's cell
  vec2 c = floor(p.xz / 6.4 + 0.5), lc = p.xz - c * 6.4; float h = hash2(c + 3.7), grown = 0.0, base = 0.0, tall = 2.6 + 4.6 * h * h; bool lives = withCity && city > 0.01 && length(c * 6.4) > 13.5 && h > 0.22 && c.y < 0.5 && abs(c.x) < 9.5 && c.y > -9.5 && p.z < 8.0;
  if (withCity && city > 0.01) { if (lives) { base = ground(c * 6.4); grown = smoothstep(0.0, 1.0, city * 1.7 - 0.7 * hash2(c + 9.1)); lc -= 0.8 * (vec2(hash2(c), hash2(c + 5.0)) - 0.5); } vec3 off = max(abs(p - vec3(0.0, 6.0, -28.5)) - vec3(64.0, 9.0, 34.0), 0.0); reach = min(reach, max(max(3.2 - max(abs(lc.x), abs(lc.y)), 0.0) + 0.6, length(off))); }
  vec3 pole = vec3(0.0, 99.0, 0.0); float which = 0.0;
  for (int i = none; i < 7; i++) {
    vec3 l = p; float tallOf = 1.0, r = 0.3, g = 0.0, seed = 0.0, roof = 0.0, band = 0.0, blend = 0.15;
    if (i < 3) { if (!near) continue; float many = i == 0 ? 64.0 : i == 1 ? 8.0 : 5.0, R = i == 0 ? 9.4 : i == 1 ? 6.2 : 3.1; float most = i == 0 ? 3.9 : i == 1 ? 7.4 : 10.0, wide = i == 0 ? 0.46 : i == 1 ? 1.0 : 0.72;
      // a ray that passes a ring, or the next tower of it, never steps further than to where that may stand
      float over = max(y - most, 0.0), n = floor(a * many + 0.5), side = (0.5 - abs(a * many - n)) * TAU / many * q; if (abs(q - R) > 2.6) { reach = min(reach, length(vec2(abs(q - R) - wide, over))); continue; } reach = min(reach, length(vec2(max(side + TAU / many * 0.5 * q - wide, 0.04), over)) + max(abs(q - R) - wide, 0.0) * 0.5); int k = int(mod(n + many, many)); seed = float(k); l.xz = rot(n / many * TAU) * l.xz; l.x -= R;
      if (i == 0) { g = wall[k]; float big = mod(seed, 8.0) < 0.5 ? 1.25 : 1.0; tallOf = (1.15 + 1.75 * bands[k] * smoothstep(0.7, 1.0, g)) * big; r = 0.33 * big; roof = step(mod(seed, 4.0), 0.5); band = seed; blend = 0.1; }
      else if (i == 1) { g = ringA[k]; l.y -= 0.7 * terrace[0]; tallOf = 3.3 + 0.9 * hash1(seed + 2.0); r = 0.72; roof = step(0.5, hash1(seed + 7.0)); band = seed * 5.0 + 4.0; if (g > 0.95 && roof < 0.5) { pole = l - vec3(0.0, tallOf, 0.0); which = seed; } }
      else { g = ringB[k]; l.y -= 1.8 * terrace[1]; tallOf = 4.6 + 1.5 * hash1(seed + 4.0); r = 0.5; roof = 1.0; band = seed * 7.0 + 12.0; } }
    else if (i == 3) { if (q > 4.6) { if (near) reach = min(reach, length(vec2(q - 2.2, max(y - 12.0, 0.0)))); continue; } g = core; l.y -= 1.8 * terrace[1]; tallOf = 8.4; r = 1.05; band = 2.0; blend = 0.2; if (core > 0.95) { pole = l - vec3(0.0, 8.4, 0.0); which = 9.0; } }
    else { if (grown < 0.01) break; g = grown; l = vec3(lc.x, p.y - base, lc.y); band = floor(h * 63.0); if (i == 4) { tallOf = tall; r = 0.7 + 0.35 * h; roof = step(0.5, hash2(c + 1.3)); seed = h * 9.0; } else if (i == 5) { l -= vec3(1.35, 0.0, 0.5); tallOf = tall * 0.55; r = 0.45; roof = step(0.4, h); } else { l -= vec3(-1.0, 0.0, -1.1); tallOf = tall * 0.4; r = 0.4; } }
    if (g < 0.01) continue; float t = tower(l, tallOf, r, g, seed, roof); if (t < d) mine = vec4(atan(l.z, l.x), l.y, band, g); d = smin(d, t, blend);
  }
  // the ramp that winds round the keep
  if (q < 4.6 && core > 0.85) { float l = y - 1.8 * terrace[1], turn = l / 1.7 - a, ramp = max(max(q - 1.62 + 0.03 * l, 0.6 - q), abs(turn - floor(turn + 0.5)) * 1.7 - 0.13) * 0.7; d = smin(d, max(ramp, l - 7.5) + 0.4 * (1.0 - smoothstep(0.85, 1.0, core)), 0.1); }
  met = 1.0; own = mine; if (pole.y < 50.0) { float f = flag(pole, which); if (f < d) { met = 2.0; own = vec4(pole, which); d = f; } }
  return d;
}

// what lies on the wet sand: ribbed shells, round stones, starfish
float lyingAt(vec3 p, float floor_) {
  vec2 c = floor(p.xz / 2.3), l = p.xz - (c + 0.5) * 2.3; float h = hash2(c + 11.0); if (h < 0.62 || p.y - floor_ > 0.8 || (nameOn > 0.5 && abs(p.x) < 3.5 && abs(p.z - 16.6) < 1.9)) return max(p.y - floor_, 0.3); l -= 0.9 * (vec2(hash2(c + 2.0), hash2(c + 6.0)) - 0.5); l = rot(h * 40.0) * l; vec3 q = vec3(l.x, p.y - floor_, l.y); float big = 0.12 + 0.14 * hash2(c + 8.0), a = atan(q.z, q.x), r = length(q.xz), d; own = vec4(q / big, h);
  if (h < 0.8) { met = 4.0; float R = big * (1.0 + 0.05 * cos(a * 14.0)) * (1.0 - 0.35 * smoothstep(0.4, 1.0, abs(a) / 3.1416)); d = max((q.y - big * 0.5 * sqrt(max(0.0, 1.0 - r * r / (R * R))) * (1.0 + 0.09 * cos(a * 14.0) * smoothstep(0.0, big, r))) * 0.55, r - R); }
  else if (h < 0.92) { met = 5.0; d = (length(q * vec3(1.0, 1.6, 1.0)) - big * (1.05 + 0.1 * sin(q.x * 9.0 + h * 40.0) * cos(q.z * 11.0))) * 0.6; }
  else { met = 7.0; float R = big * 1.6 * (0.36 + 0.64 * pow(cos(a * 5.0) * 0.5 + 0.5, 1.7)); d = max((q.y - 0.27 * big * max(0.0, 1.0 - r / R)) * 0.5, (r - R) * 0.5); }
  return d;
}

// the floor of the open sea: corals, weed that sways in no water, the ribs of a ship
float bayAt(vec3 p, float floor_) {
  if (p.z < 15.0) return 15.5 - p.z; vec2 c = floor(p.xz / 5.0), l = p.xz - (c + 0.5) * 5.0; float h = hash2(c + 21.0), many = smoothstep(18.0, 26.0, p.z); vec3 q = vec3(l.x, p.y - floor_ + 0.1, l.y); float d = 1.0 + max(q.y - 4.0, 0.0); own = vec4(q, h);
  if (h < 0.3 * many) { vec3 b = q; float s = 1.0, r = 0.26; d = 1e3; for (int k = none; k < 5; k++) { float u = clamp(b.y, 0.0, 0.95); d = min(d, (length(b - vec3(0.0, u, 0.0)) - r * (1.0 - 0.25 * u)) / s); b.y -= 0.85; b.x = abs(b.x); b.xy = rot(-0.62 - 0.4 * h) * b.xy; b.xz = rot(1.2 + h * 3.0) * b.xz; b *= 1.32; s *= 1.32; } met = 6.0; d *= 0.75; }
  else if (h < 0.48 * many) { vec3 b = q; b.y -= 0.2; d = (length(b * vec3(1.0, 1.25, 1.0)) - 0.7 - h - 0.05 * sin(b.x * 14.0 + 3.0 * sin(b.z * 9.0)) * sin(b.z * 13.0 + 3.0 * sin(b.y * 8.0))) * 0.6; met = 6.0; }
  else if (h < 0.75 * many) { d = 1e3; for (int k = none; k < 4; k++) { float f = float(k), s = hash1(f + h * 50.0), tall = 3.0 + 3.0 * s; vec3 b = q - vec3(1.3 * cos(f * 1.7 + h * 9.0), 0.0, 1.3 * sin(f * 1.7 + h * 9.0)); b.x += 0.09 * b.y * sin(time * 1.3 + b.y * 0.9 + f * 2.0); b.z += 0.07 * b.y * cos(time * 1.1 + b.y * 0.8 + f); b.xz = rot(b.y * 1.4 + f) * b.xz; vec3 e = abs(b - vec3(0.0, tall * 0.5, 0.0)) - vec3(0.2 * (1.0 - 0.7 * b.y / tall) + 0.025 * sin(b.y * 7.0), tall * 0.5, 0.012); d = min(d, (length(max(e, 0.0)) + min(max(e.x, max(e.y, e.z)), 0.0)) * 0.5); } met = 8.0; }
  // the ship: ribs along its keel
  vec3 s = p - vec3(-14.0, -2.6, 50.0); s.xz = rot(0.5) * s.xz; s.xy = rot(0.16) * s.xy; if (length(s) < 20.0) { float n = clamp(floor(s.z / 1.7 + 0.5), -7.0, 7.0), w = 4.6 * sqrt(max(0.05, 1.0 - n * n / 66.0)); vec3 b = s; b.z -= n * 1.7; b.y -= w * 0.95; float rib = max(length(vec2(length(b.xy) - w, b.z)) - 0.2 + 0.03 * sin(b.y * 7.0 + n), b.y - w * (0.45 + 0.4 * hash1(n + 9.0))); vec3 e = abs(s - vec3(0.0, 0.1, 0.0)) - vec3(0.28, 0.35, 13.5); rib = min(rib, length(max(e, 0.0)) + min(max(e.x, max(e.y, e.z)), 0.0)) * 0.8; if (rib < d) { d = rib; met = 9.0; own = vec4(s, n); } }
  return d;
}

// a shell wound of sand: whorl on whorl, each as much larger as the one before; it winds itself up as \`shellWound\` goes from 0 to 1
float shellForm(vec3 p) {
  vec3 q = (p - shellAt) / shellBig; float far = length(q) - 1.6; if (far > 0.5) return far * shellBig; q.xy = rot(-0.9 + 0.35 * sin(time * 0.22)) * q.xy; float r = length(q.xy); const float B = 0.152; float a = atan(q.y, q.x), last = mix(-26.0, 0.0, shellWound), n = floor((log(max(r, 1e-4)) / B - a) / TAU + 0.5), d = 1e3, tag = 0.0;
  for (int k = none; k < 3; k++) { float way0 = a + TAU * (n + float(k) - 1.0); if (way0 > last + 1.2) continue; float way = min(way0, last), rc = exp(B * way), tube = rc * 0.43 * (1.0 + 0.045 * sin(way * 17.0) * smoothstep(-16.0, -4.0, way)), one = length(vec3(q.xy - rc * vec2(cos(way), sin(way)), q.z * 0.86)) - tube;
    // the mouth is open towards the beach: hollow behind its lip
    if (way0 > last - 1.0) { float open_ = smoothstep(last - 1.0, last - 0.15, way); one = max(one, -(length(vec3(q.xy - rc * 1.02 * vec2(cos(way + 0.08), sin(way + 0.08)), q.z * 0.86 + tube * 0.42 * open_)) - tube * 0.84 * open_)); } if (one < d) { d = one; tag = way; } }
  d += shellGone * (0.05 + 0.55 * noise3(q * 9.0 + vec3(0.0, time * 0.6, 0.0))); met = 11.0; own = vec4(q, tag); float rc = exp(B * last), moon = length(q - vec3(rc * 1.02 * vec2(cos(last + 0.1), sin(last + 0.1)), -0.2 * rc)) - rc * 0.24; if (moon < d) { d = moon; met = 12.0; } return d * 0.62 * shellBig;
}

float map(vec3 p) {
  float g = ground(p.xz), d = (p.y - g) * 0.8, one, best = 0.0; vec4 bestOwn = vec4(0.0);
  // the castle of water stands far enough out that one look serves both castles
  bool other = twin > 0.5 && p.z > 20.0; float s = other ? 1.5 : 1.0; reach = 60.0; one = built(other ? (p - twinAt) / 1.5 : p, !other) * s; if (one < d) { best = met > 1.5 ? 2.0 : other ? 10.0 : 1.0; bestOwn = own; } d = met > 1.5 || other ? min(d, one) : smin(d, one, 0.2); reach *= s; if (twin > 0.5) reach = min(reach, abs(p.z - 20.0) + 0.4);
  if (p.z > 9.0 && p.z < 70.0) { one = bay > 0.5 && p.z > 24.0 ? bayAt(p, g) : lyingAt(p, g); if (one < d) { d = one; best = met; bestOwn = own; } }
  if (shellOn > 0.5) { one = shellForm(p); if (one < d) { d = one; best = met; bestOwn = own; } }
  met = best; own = bestOwn; return d;
}

// ---- the sea ----
float seaAt(vec2 p) {
  float h = sea, out_ = smoothstep(16.0, 60.0, p.y), slow = noise2(p * 0.045);
  // the edge follows the song: low notes in the middle, high ones to the sides
  h += 0.075 * bandAt(abs(p.x) / 26.0) * (1.0 - smoothstep(14.0, 24.0, p.y));
  float crest = 0.5 + 0.5 * sin(p.y * 0.33 + time * 0.9 + 1.5 * slow); h += swell * out_ * (0.75 * crest * crest * crest + 0.25 * sin(p.y * 0.8 + p.x * 0.3 + time * 1.7)) + 0.05 * swell * sin(p.y * 0.9 + time * 1.4 + p.x * 0.2) * smoothstep(12.0, 20.0, p.y);
  float z = p.y - waveZ - 1.5 * sin(p.x * 0.05) - 2.0 * slow, w = z < 0.0 ? 3.2 : 15.0; return h + waveHigh * exp(-z * z / (w * w));
}
`;
