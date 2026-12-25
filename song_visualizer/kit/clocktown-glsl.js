// How the night of `clocktown` is marched and lit: moonlight from one side, small warm lanterns, wet stones that mirror. The runners have no bodies: each point asks
// whether a flat shape in the empty air stands between it and the moon, so their shadows bend over edges, sills and steps as real ones do.
// `none` is always 0: added to the number of the thing a ray met, it keeps Windows' shader compiler from working that number out in advance, on which it breaks off.
import {FORMS} from "./clocktown-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform mat3 turn; uniform int passes; uniform float lens, moonSize, moonPack, packNear, packRun, packWay, eqOn, sitOn, sitUp, shadows, formOn, formUp, howl, lampsOn, lampsFrom, hands, nameOn, spin;
uniform vec3 key, keyCol, zenith, horizon, airCol, moonCol, formAt; uniform sampler2D named;
const float FAR = 210.0;

vec3 plainSky(vec3 rd) { float m = max(dot(rd, key), 0.0); return mix(horizon, zenith, pow(max(rd.y, 0.0), 0.5)) + moonCol * (pow(m, 6.0) * 0.10 + pow(m, 40.0) * 0.20); }
vec3 skyAt(vec3 rd) {
  vec3 c = plainSky(rd); float m = dot(rd, key); vec3 g = rd * 150.0, cell = floor(g); float h = hash3(cell); c += smoothstep(0.985, 1.0, h) * smoothstep(0.42, 0.05, length(fract(g) - 0.5)) * (0.7 + 0.3 * sin(time * 4.0 + h * 90.0)) * smoothstep(0.0, 0.2, rd.y) * 1.3;
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), key)), up = cross(key, side); vec2 q = vec2(dot(rd, side), dot(rd, up)) / moonSize; float r = length(q);
  if (m > 0.0 && r < 1.0) { // the moon: seas and craters, and the pack that runs round on it
    float big = noise2(q * 2.1 + 3.0) * 0.6 + noise2(q * 5.0 + 9.0) * 0.3 + noise2(q * 14.0) * 0.12, pit = 0.0; for (int k = none; k < 2; k++) { vec2 s = q * (k == 0 ? 5.0 : 11.0), i = floor(s), f = fract(s) - 0.5; float w = hash2(i + 40.0 + float(k) * 9.0), e = length(f - 0.4 * (vec2(w, fract(w * 7.0)) - 0.5)) - 0.12 - 0.14 * fract(w * 13.0); pit += (smoothstep(0.05, 0.0, abs(e)) * 0.16 - smoothstep(0.0, -0.08, e) * 0.10) * step(0.45, w); }
    vec3 face = moonCol * mix(1.1, 0.80, smoothstep(0.1, 0.3, moonSize)) * (1.0 - 0.6 * smoothstep(0.42, 0.72, big) + pit) * (1.0 - 0.25 * r * r);
    if (moonPack > 0.0) { float ring = floor(r * 7.0), rm = (ring + 0.12) / 7.0, dir = mod(ring, 2.0) < 0.5 ? 1.0 : -1.0, a = atan(q.y, q.x), many = floor(rm * 7.0 * 3.4 + 2.0), s = (a * dir / TAU + 1.0) * many - time * (0.5 + 0.12 * hash1(ring)) , id = floor(s); vec2 v = vec2((fract(s) - 0.5) * TAU * max(rm, 0.08) / many, r - rm) * 7.0 * 1.75; float seed = hash2(vec2(mod(id, many) + 3.0, ring * 5.0 + 1.0)); if (ring > 0.5 && seed < moonPack) face *= mix(1.0, 0.03, smoothstep(0.03, -0.02, runner(v, time * 2.3 + seed * 9.0))); }
    c = mix(c, face, smoothstep(1.0, 0.985, r)); }
  c += moonCol * 0.32 * exp(-max(r - 1.0, 0.0) * 5.0) * step(1.0, r) * step(0.0, m);
  // torn clouds that hurry
  vec2 p = rd.xz / (max(rd.y, 0.0) + 0.22); float n = noise2(p * 0.8 + vec2(time * 0.10, 0.0)) * 0.6 + noise2(p * 2.1 + vec2(time * 0.16, 3.0)) * 0.3 + noise2(p * 5.5 + vec2(time * 0.2, 7.0)) * 0.15, thick = smoothstep(0.52, 0.82, n) * smoothstep(0.02, 0.2, rd.y) * (1.0 - 0.8 * smoothstep(1.3, 0.8, r) * step(0.0, m)); return mix(c, mix(horizon, zenith, 0.3) * 0.6 + moonCol * (0.05 + 0.30 * pow(max(m, 0.0), 5.0)), thick * 0.75);
}

// how much of the moon's light the shapes in the air leave at a place
float leftBy(vec3 p) {
  float left = 1.0; p.x -= bendOf(p.z); bool square = p.z > -1.0; float plane = square ? -6.0 : 0.6; if (key.x < 0.05) return 1.0; float t = (plane - p.x) / key.x; if (t < 0.0) return 1.0; vec2 q = vec2(p.z + key.z * t, p.y + key.y * t); float base = square ? 9.0 * key.y / key.x : 4.9 * key.y / key.x, soft = 0.008 + 0.0025 * t;
  if (packNear > 0.0) { // rows of runners: the full one along the ledge over the stones, thinner ones at the foot of the walls and under the roofs
    float high = 2.75, y = q.y - base - 0.05, row = clamp(floor(y / high), -4.0, 4.0), s = q.x - packWay * (0.92 + 0.16 * hash1(row + 2.0)) + row * 2.7, wide = 5.2, id = floor(s / wide), seed = hash2(vec2(id * 3.0 + 500.0, row * 7.0 + 30.0)); vec2 v = vec2(s - (id + 0.5) * wide, y - row * high) / (1.28 + 0.16 * seed); if (seed < packNear * (row == 1.0 ? 1.3 : 0.5)) left *= smoothstep(-soft, soft, runner(v, packRun + seed * 7.0)); }
  if (eqOn > 0.0 && square) { float s = (q.x - 14.0) / 0.61; if (s > 0.0 && s < 64.0) { float k = floor(s), f = abs(fract(s) - 0.5), tall = base + (0.7 + 9.0 * bands[int(k)]) * eqOn, roof = tall + (0.5 - f) * 0.9; float e = max(q.y - roof, (f - 0.41) * 0.66); left *= smoothstep(-soft, soft, e); } }
  if (sitOn > 0.0) { vec2 v = vec2(q.x - (square ? 26.0 : eye.z + 9.0), q.y - base - 0.1) / 3.9; left *= mix(1.0, smoothstep(-soft, soft, sitter(vec2(-v.x, v.y), sitUp)), sitOn); }
  return left;
}

vec3 lampLight(vec3 p) { // the lanterns of the nearest houses, on both sides
  vec3 sum = vec3(0.0); float k0 = floor(p.z / 7.0), x = p.x - bendOf(p.z); for (int i = none; i < 6; i++) { float k = k0 + float(i / 2) - 1.0, side = i % 2 == 0 ? -1.0 : 1.0; if (mod(k + (side > 0.0 ? 1.0 : 0.0), 2.0) > 0.5) continue; vec3 v = vec3(side * (halfOf(k) - 1.15) - x, 4.0 - p.y, (k + 0.5) * 7.0 + 2.9 - p.z); sum += (0.75 + 0.25 * sin(time * 9.0 + k * 5.0) * hash1(k)) * step(lampsFrom, k * 7.0 + 60.0) / (0.5 + dot(v, v)); } return vec3(1.0, 0.50, 0.17) * sum * lampsOn * (1.3 + 1.1 * kick);
}

vec3 look(vec3 ro, vec3 rd) {
  vec3 sum = vec3(0.0), weight = vec3(1.0); float gone = 0.0;
  for (int bounce = none; bounce < 2; bounce++) {
    bool first = bounce == 0; float steps = first ? 190.0 : 70.0, far = first ? FAR : 80.0, wide = first ? pixel : pixel * 3.0, hit = -1.0;
    float t = 0.02; for (int i = none; i < 190; i++) { if (float(i) >= steps || t > far) break; float d = map(ro + rd * t); if (d < max(0.0012, t * wide * 0.6)) { hit = t; break; } t += min(d * 0.95, min(reach, 9.0)); if (i > 178 && d < t * wide * 2.0) { hit = t; break; } }
    vec3 c = vec3(0.0), n = vec3(0.0, 1.0, 0.0), p = ro + rd * max(hit, 0.0); float mirror_ = 0.0;
    if (hit < 0.0) c = skyAt(rd); else {
      float e = max(0.002, hit * wide), thing, wet = 0.0; vec4 at; vec3 base, glow = vec3(0.0); n = vec3(0.0); for (int i = none; i < 5; i++) { vec3 k = i == 0 ? vec3(1.0, -1.0, -1.0) : i == 1 ? vec3(-1.0, -1.0, 1.0) : i == 2 ? vec3(-1.0, 1.0, -1.0) : i == 3 ? vec3(1.0) : vec3(0.0); float d = map(p + k * e); if (i < 4) n += k * d; else { thing = met + float(none); at = own; } } n = normalize(n + 1e-9); vec3 flat_ = n; float fine = clamp(0.02 / max(hit * pixel, 1e-4) - 0.2, 0.0, 1.0);
      if (thing < 0.5) { // round stones, wet
        vec2 s = vec2(p.x - bendOf(p.z), p.z) * 2.6; s.x += 0.5 * mod(floor(s.y), 2.0); vec2 i = floor(s), f = fract(s) - 0.5; float h = hash2(i + 70.0), r = length(f * vec2(1.0, 1.08)), up = smoothstep(0.52, 0.30, r); base = mix(vec3(0.035), mix(vec3(0.17, 0.18, 0.21), vec3(0.26, 0.25, 0.25), h), up) * (0.8 + 0.35 * noise2(p.xz * 9.0)); n = normalize(n + vec3(f.x, 0.0, f.y) * 0.75 * smoothstep(0.1, 0.5, r) * fine + 0.10 * (vec3(h, 0.5, fract(h * 7.0)) - 0.5) * fine); wet = 0.55 + 0.45 * smoothstep(0.45, 0.6, noise2(p.xz * 0.45 + 3.0)); }
      else if (thing < 1.5) { // plaster between dark beams, stone below
        float id = fract(at.z), type = floor(at.z), u = at.x, y = at.y, front = step(0.5, abs(flat_.x)); vec3 paint = type < 12.0 ? vec3(0.62, 0.58, 0.50) : type < 24.0 ? vec3(0.44, 0.50, 0.52) : type < 36.0 ? vec3(0.58, 0.42, 0.33) : vec3(0.50, 0.52, 0.42); float old = noise3(p * 0.9) * 0.6 + noise3(p * 3.7) * 0.4; base = paint * (0.62 + 0.6 * old);
        float level = y < 2.9 ? 0.0 : y < 5.3 ? 1.0 : 2.0, in_ = y < 2.9 ? y / 2.9 : y < 5.3 ? (y - 2.9) / 2.4 : (y - 5.3) / 2.4, beam = 0.0; beam = max(beam, smoothstep(0.13, 0.10, abs(y - 2.92))); beam = max(beam, smoothstep(0.12, 0.09, abs(y - 5.32))); beam = max(beam, smoothstep(0.12, 0.09, abs(y - 7.9))); if (y > 2.9) { float cell = abs(fract(u / 2.2 + 0.5) - 0.5) * 2.2; beam = max(beam, smoothstep(0.10, 0.07, 1.1 - cell)); float slant = abs(abs(u) - 2.2 - 0.9 * (in_ - 0.1)); beam = max(beam, smoothstep(0.10, 0.07, slant) * step(abs(u), 3.3)); } beam *= step(0.80, id) * front;
        if (y < 2.85) { vec2 s = vec2(front > 0.5 ? u : p.x, y) * vec2(1.4, 2.3); s.x += 0.5 * mod(floor(s.y), 2.0); vec2 f = abs(fract(s) - 0.5); float gap = smoothstep(0.43, 0.49, max(f.x, f.y)); base = mix(vec3(0.26, 0.26, 0.27) * (0.7 + 0.6 * hash2(floor(s) + 9.0)), vec3(0.09), gap * 0.8); n = normalize(n + 0.18 * (vec3(noise3(p * 5.0), noise3(p * 5.0 + 9.0), noise3(p * 5.0 + 19.0)) - 0.5)); }
        base = mix(base, vec3(0.085, 0.06, 0.05) * (0.7 + 0.6 * noise2(vec2(u * 20.0, y * 2.0))), beam);
        if (front > 0.5) { // windows with leaded panes, shutters beside them
          float col = floor(u / 2.2 + 0.5), low = y < 2.9 ? 1.65 : y < 5.3 ? 4.15 : y < 7.9 ? 6.65 : 9.0; vec2 w = vec2(u - col * 2.2, y - low); float seed = hash2(vec2(col + 5.0, low * 3.0 + type + id * 40.0)); bool is = abs(col) < 1.5 && (y > 2.9 || col != 0.0) && seed > (level == 1.0 ? 0.80 : 0.35); float // the first floor stays nearly bare: there the pack runs
 pane = max(abs(w.x) - 0.36, abs(w.y) - 0.58), frame = max(abs(w.x) - 0.45, abs(w.y) - 0.68), shut = max(abs(abs(w.x) - 0.74) - 0.24, abs(w.y) - 0.64);
          if (is && shut < 0.0 && fract(seed * 17.0) > 0.6) { base = (type < 25.0 ? vec3(0.08, 0.17, 0.17) : vec3(0.21, 0.08, 0.07)) * (0.75 + 0.5 * step(0.35, fract(w.y * 9.0))); n = normalize(n + vec3(0.0, 0.5, 0.0) * (fract(w.y * 9.0) - 0.5) * fine); }
          if (is && frame < 0.0) { base = vec3(0.10, 0.075, 0.06); wet = 0.2; if (pane < 0.0) { vec2 z = vec2(w.x + w.y, w.x - w.y) * 3.4; float lead = smoothstep(0.40, 0.46, max(abs(fract(z.x) - 0.5), abs(fract(z.y) - 0.5))), on = step(0.86, seed) * lampsOn * step(lampsFrom, p.z + 60.0); base = vec3(0.02, 0.025, 0.035); glow = on * vec3(1.0, 0.52, 0.16) * (1.0 - lead * 0.85) * (0.8 + 0.5 * noise2(w * 3.0 + seed * 40.0)) * (0.8 + 0.5 * kick); wet = 0.8 * (1.0 - lead); n = normalize(n + 0.10 * (vec3(hash2(floor(z) + 3.0), hash2(floor(z) + 7.0), hash2(floor(z) + 11.0)) - 0.5)); } }
          float arch = max(abs(u) - 0.55, y - 1.55); arch = y > 1.55 ? length(vec2(u, y - 1.55)) - 0.55 : arch; if (arch < 0.12 && y < 2.4) base = arch < 0.0 ? vec3(0.09, 0.055, 0.04) * (0.6 + 0.6 * step(0.12, fract(u * 4.0))) : vec3(0.2); } }
      else if (thing < 2.5) { vec2 s = vec2(at.y * 3.0, at.x * 4.2); s.x += 0.5 * mod(floor(s.y), 2.0); float h = hash2(floor(s) + at.z * 90.0), lap = fract(s.y * sign(at.x) ); base = mix(vec3(0.11, 0.12, 0.15), vec3(0.20, 0.17, 0.18), h) * (0.6 + 0.6 * lap); n = normalize(n + 0.16 * (vec3(h, fract(h * 5.0), fract(h * 9.0)) - 0.5) * fine); wet = 0.45 * fine; }
      else if (thing < 3.5) { vec2 s = vec2(at.x + at.z, at.y) * vec2(4.0, 7.0); s.x += 0.5 * mod(floor(s.y), 2.0); base = vec3(0.24, 0.13, 0.10) * (0.6 + 0.6 * hash2(floor(s) + 5.0)); }
      else if (thing < 4.5) { base = vec3(0.03); wet = 0.6; }
      else if (thing < 5.5) { base = vec3(0.0); glow = vec3(1.0, 0.62, 0.26) * (0.05 + lampsOn * step(lampsFrom, at.w * 7.0 + 60.0) * (3.0 + 2.0 * kick)); }
      else if (thing < 6.5) { vec2 s = vec2(abs(flat_.x) > 0.5 ? at.z : at.x, at.y) * vec2(1.0, 1.5); s.x += 0.5 * mod(floor(s.y), 2.0); vec2 f = abs(fract(s) - 0.5); base = mix(vec3(0.30, 0.31, 0.34) * (0.65 + 0.6 * hash2(floor(s) + 20.0)), vec3(0.10), smoothstep(0.44, 0.49, max(f.x, f.y)) * 0.8) * (0.7 + 0.5 * noise3(p * 0.8));
        // the dial, lit from behind
        vec2 v = at.xy - vec2(0.0, 18.9); v.x = -v.x; float r = length(v); if (flat_.z < -0.5 && r < 2.75) { float a = atan(v.x, v.y), hour = abs(fract(a / TAU * 12.0 + 0.5) - 0.5) * TAU / 12.0 * r, minute = abs(fract(a / TAU * 60.0 + 0.5) - 0.5) * TAU / 60.0 * r, ink = 0.0; ink = max(ink, smoothstep(0.09, 0.06, hour) * step(1.85, r) * step(r, 2.35)); ink = max(ink, smoothstep(0.035, 0.015, minute) * step(2.42, r) * step(r, 2.55)); ink = max(ink, smoothstep(0.05, 0.02, abs(r - 2.62) - 0.05));
          float shake = 0.02 * kick * sin(time * 60.0); for (int k = none; k < 2; k++) { float to = k == 0 ? TAU * (0.25 + hands / 720.0) + shake : TAU * hands / 60.0 + shake * 1.5, len = k == 0 ? 1.35 : 2.2, thick = k == 0 ? 0.12 : 0.075; vec2 e = vec2(sin(to), cos(to)); float al = dot(v, e), off = abs(dot(v, vec2(e.y, -e.x))); ink = max(ink, smoothstep(0.02, 0.0, max(off - thick * (1.0 - 0.6 * al / len), max(-al - 0.35, al - len)))); } ink = max(ink, smoothstep(0.24, 0.22, r));
          if (nameOn > 0.0) { vec2 z = (v + vec2(0.0, 0.95)) / vec2(1.7, 0.425); if (abs(z.x) < 0.5 && abs(z.y) < 0.5) ink = max(ink, nameOn * smoothstep(0.35, 0.6, textureLod(named, vec2(z.x + 0.5, z.y + 0.5), 0.0).r)); }
          // the wheels behind the glass
          float wheel = 0.0; for (int k = none; k < 3; k++) { vec2 m = v - (k == 0 ? vec2(-0.7, 0.5) : k == 1 ? vec2(0.75, 0.75) : vec2(0.1, -1.05)); float R = k == 0 ? 0.85 : k == 1 ? 0.55 : 0.65, b = atan(m.y, m.x) + spin * (k == 1 ? -1.55 : 1.0) / R, q = length(m); wheel = max(wheel, smoothstep(0.03, 0.0, abs(q - R + 0.04 * sign(sin(b * 18.0 * R / 0.6))) - 0.07)); wheel = max(wheel, smoothstep(0.03, 0.0, abs(sin(b * 2.5)) * q - 0.05) * step(q, R)); }
          base = vec3(0.05); glow = mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.84, 0.56), smoothstep(2.6, 0.0, r)) * (0.75 + 0.45 * kick) * (1.0 - 0.55 * wheel) * (1.0 - ink * 0.97) * (0.25 + 0.75 * lampsOn); if (r > 2.68) glow = vec3(0.0); wet = 0.5; } }
      else if (thing < 7.5) { base = mix(vec3(0.10, 0.22, 0.20), vec3(0.16, 0.30, 0.26), noise3(p * vec3(1.2, 6.0, 1.2))); wet = 0.5; }
      else { base = vec3(0.30, 0.31, 0.32) * (0.6 + 0.6 * noise3(p * 4.0)); if (at.w > 0.5 && flat_.y > 0.7) { base = vec3(0.015, 0.03, 0.04); wet = 1.0; n = normalize(n + 0.12 * (vec3(noise2(p.xz * 6.0 + time), 0.5, noise2(p.xz * 6.0 - time + 5.0)) - 0.5)); } }

      float open_ = first ? 0.0 : 1.0, lit = 1.0, face = max(dot(n, key), 0.0), go = 0.08; bool dark = max(dot(flat_, key), 0.0) <= 0.0; if (dark) lit = 0.0;
      for (int i = none; i < 76; i++) { bool near = i < 4; if (near && !first) continue; float h = 0.11 * exp2(float(i)) * (1.0 + 0.02 * hit); if (!near && (dark || lit < 0.02 || go > 60.0 || shadows < 0.5)) break; float d = map(near ? p + flat_ * h : p + flat_ * 0.04 + key * go); if (near) open_ += clamp(d / (h * 0.8), 0.0, 1.0) * 0.25; else { lit = min(lit, 26.0 * d / go); go += clamp(min(d, reach + 0.1), 0.06 + go * 0.03, 5.0); } } lit = clamp(lit, 0.0, 1.0); if (!dark && lit > 0.01) lit *= leftBy(p);
      vec3 air = mix(airCol * 0.6, mix(horizon, zenith, 0.5), n.y * 0.5 + 0.5), lamp = lampLight(p + n * 0.05); c = base * (keyCol * face * lit * 2.9 + air * 1.6 * (0.2 + 0.8 * open_) + lamp * (0.3 + 0.7 * open_)) + glow;
      float back = max(dot(reflect(rd, n), key), 0.0); c += wet * lit * keyCol * (0.10 * pow(back, 12.0) + 0.45 * pow(back, 90.0));
      if (first && thing < 0.5 && hit < 90.0) { n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.86)); mirror_ = (0.05 + 0.9 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0)) * wet * 0.85; c *= 1.0 - mirror_ * 0.6; }
    }
    float way = hit < 0.0 ? 400.0 : hit; gone += way; float much = hit < 0.0 ? 0.0 : 1.0 - exp(-max(gone - 14.0, 0.0) * 0.0085); c = mix(c, plainSky(normalize(vec3(rd.x, max(rd.y, 0.03), rd.z))) * 0.8, much);
    // the one great shape, that stands in the air of the square
    if (formOn > 0.0 && rd.z > 0.01) { float tz = (formAt.z - ro.z) / rd.z; vec2 v = (ro + rd * tz - formAt).xy / 15.5; v.x = -v.x; v += 0.012 * vec2(noise2(v * 9.0 + time * 1.5), noise2(v * 9.0 - time * 1.7 + 4.0)) - 0.006; if (tz > 0.0 && tz < way) { float d = sitter(v, formUp) , is = smoothstep(0.012, -0.012, d + 0.05 * noise2(v * 5.0 + vec2(0.0, -time * 1.6)) * smoothstep(0.7, 0.0, v.y)); c = mix(c, vec3(0.004, 0.005, 0.009), is * formOn); c += moonCol * 0.35 * exp(-max(d, 0.0) * 16.0) * (1.0 - is) * formOn; vec2 mouth = v - vec2(0.50, 1.98); float r = length(mouth); c += moonCol * howl * pow(0.5 + 0.5 * sin(r * 26.0 - time * 17.0), 9.0) * exp(-r * 0.85) * 0.75 * smoothstep(0.02, 0.2, r) * (1.0 - is); } }
    sum += weight * c; weight *= mirror_ * (1.0 - much); if (hit < 0.0 || weight.x < 0.012) break;
    rd = reflect(rd, n); rd.y = abs(rd.y) + 0.01; rd = normalize(rd); ro = p + vec3(0.0, 0.04, 0.0);
  }
  return sum;
}

void main() {
  vec3 sum = vec3(0.0);
  for (int k = none; k < passes; k++) { vec2 off = passes == 1 ? vec2(0.0) : k == 0 ? vec2(0.25, 0.25) : vec2(-0.25, -0.25), at = (2.0 * (gl_FragCoord.xy + off) - size) / size.y; vec3 c = look(eye, normalize(turn * vec3(at * lens, -1.0))); sum += min(c, vec3(12.0)); }
  gl_FragColor = vec4(max(sum / float(passes), 0.0), 1.0);
}`;
