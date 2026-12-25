// How the town of `candy` is marched and lit: a low warm light under a storm sky of pink clouds, sugar that shines and lets light through, a street of caramel that mirrors.
// `none` is always 0: added to the number of the thing a ray met, it keeps Windows' shader compiler from working that number out in advance, on which it breaks off.
import {FORMS} from "./candy-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform mat3 turn; uniform int passes; uniform float lens, bolt, boltAt, boltSeed, wind, nameOn;
uniform vec3 key, keyCol, zenith, horizon, cloudCol, airCol; uniform sampler2D named;
const float FAR = 170.0;

vec3 candyOf(float n) { n = fract(n) * 7.0; return n < 1.0 ? vec3(0.95, 0.24, 0.42) : n < 2.0 ? vec3(0.30, 0.82, 0.62) : n < 3.0 ? vec3(0.98, 0.70, 0.14) : n < 4.0 ? vec3(0.56, 0.34, 0.92) : n < 5.0 ? vec3(0.22, 0.58, 0.95) : n < 6.0 ? vec3(0.98, 0.42, 0.14) : vec3(0.96, 0.50, 0.72); }
vec3 creamOf(float n) { n = fract(n) * 5.0; return n < 1.0 ? vec3(0.97, 0.88, 0.76) : n < 2.0 ? vec3(0.96, 0.62, 0.70) : n < 3.0 ? vec3(0.62, 0.86, 0.80) : n < 4.0 ? vec3(0.80, 0.68, 0.94) : vec3(0.98, 0.84, 0.50); }
float torn(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.1 + 5.0) * 0.27 + noise2(p * 4.3 + 11.0) * 0.13 + noise2(p * 8.9 + 17.0) * 0.06; }

vec3 plainSky(vec3 rd) { float m = max(dot(rd, key), 0.0); return mix(horizon * 0.8, zenith, pow(max(rd.y, 0.0), 0.42)) + keyCol * (0.07 * pow(m, 5.0) + 0.20 * pow(m, 40.0)); }
vec3 skyAt(vec3 rd) {
  vec3 c = plainSky(rd); vec2 p = rd.xz / (max(rd.y, 0.0) + 0.24); vec2 warp = vec2(noise2(p * 0.6 + time * 0.05), noise2(p * 0.6 + 7.0 - time * 0.04)); if (wind > 0.0) { vec3 to = normalize(flossAt - eye); vec2 v = vec2(rd.x - to.x, rd.y - to.y); float r = length(v); p = mix(p, (rot(spin * 0.7 - 1.7 * log(r + 0.08)) * v) * vec2(1.6, 4.2), wind); warp *= 1.0 - 0.6 * wind; }
  float n = torn(p * 0.75 + warp * 1.6 + vec2(time * 0.05, 0.0)), deep = torn(p * 0.75 + warp * 1.6 + vec2(time * 0.05, 0.0) + key.xz * 0.35), thick = smoothstep(0.34, 0.70, n) * smoothstep(-0.02, 0.14, rd.y); float lit = clamp(0.55 + (n - deep) * 3.2, 0.0, 1.0);
  vec3 cloud = mix(zenith * 0.55 + cloudCol * 0.22, cloudCol * 1.15 + keyCol * 0.18, lit); cloud = mix(cloud, mix(vec3(0.98, 0.46, 0.68), vec3(0.42, 0.72, 0.98), smoothstep(0.35, 0.65, noise2(p * vec2(0.8, 1.7) + 3.0))) * (0.45 + 0.6 * lit), wind * 0.8); c = mix(c, cloud, thick * 0.93);
  // lightning of sugar: one bent line from the clouds down, with two arms
  if (bolt > 0.0) { float az = atan(rd.x, rd.z) - boltAt; if (abs(az) < 0.9 && rd.y > -0.05) { float y = rd.y, glow = 0.0; for (int k = none; k < 3; k++) { float f = float(k), from = k == 0 ? 0.75 : 0.42 - 0.16 * (f - 1.0), lean = k == 0 ? 0.0 : (k == 1 ? 0.9 : -0.8) * max(from - y, 0.0); if (y > from) continue; float x = az - lean, z = y * 9.0 + boltSeed * 7.0 + (k == 0 ? 0.0 : 30.0 * f * step(y, from)); x += 0.16 * (noise2(vec2(y * 9.0 + boltSeed * 7.0, 1.0)) - 0.5) + 0.07 * (noise2(vec2(y * 27.0 + boltSeed * 3.0, 4.0)) - 0.5) + (k == 0 ? 0.0 : 0.09 * (noise2(vec2(z * 2.0, 9.0)) - 0.5)); glow += (k == 0 ? 1.0 : 0.55) * (0.0026 / (abs(x) + 0.0012) + smoothstep(0.007, 0.003, abs(x)) * 2.0); } c += bolt * vec3(1.0, 0.90, 0.55) * glow; } c += bolt * vec3(1.0, 0.72, 0.62) * thick * 0.55 * exp(-abs(az) * 1.6) * (0.4 + lit); }
  return c;
}

vec3 lampLight(vec3 p) { vec3 sum = vec3(0.0); float k0 = floor(p.z / 7.0), x = p.x - bendOf(p.z); for (int i = none; i < 6; i++) { float k = k0 + float(i / 2) - 1.0, side = i % 2 == 0 ? -1.0 : 1.0; if (mod(k + (side > 0.0 ? 1.0 : 0.0), 2.0) < 0.5) continue; vec3 v = vec3(side * 3.65 - x, 2.65 + hillOf(p.z) - p.y, (k + 0.5) * 7.0 + 2.75 - p.z); sum += 1.0 / (0.5 + dot(v, v)); } return vec3(1.0, 0.62, 0.30) * sum * (0.9 + 1.2 * kick); }

vec3 look(vec3 ro, vec3 rd) {
  vec3 sum = vec3(0.0), weight = vec3(1.0); float gone = 0.0;
  for (int bounce = none; bounce < 2; bounce++) {
    bool first = bounce == 0; float steps = first ? 200.0 : 70.0, far = first ? FAR : 60.0, wide = first ? pixel : pixel * 3.0, hit = -1.0;
    float t = 0.02; for (int i = none; i < 200; i++) { if (float(i) >= steps || t > far) break; float d = map(ro + rd * t); if (d < max(0.0012, t * wide * 0.6)) { hit = t; break; } t += min(d, min(reach, 9.0)); if (i > 186 && d < t * wide * 3.0) { hit = t; break; } }
    vec3 c = vec3(0.0), n = vec3(0.0, 1.0, 0.0), p = ro + rd * max(hit, 0.0); float mirror_ = 0.0;
    if (hit < 0.0) c = skyAt(rd); else {
      float e = max(0.002, hit * wide), thing; vec4 at; n = vec3(0.0); for (int i = none; i < 5; i++) { vec3 k = i == 0 ? vec3(1.0, -1.0, -1.0) : i == 1 ? vec3(-1.0, -1.0, 1.0) : i == 2 ? vec3(-1.0, 1.0, -1.0) : i == 3 ? vec3(1.0) : vec3(0.0); float d = map(p + k * e); if (i < 4) n += k * d; else { thing = met + float(none); at = own; } } n = normalize(n + 1e-9);
      vec3 flat_ = n, base = vec3(0.8), glow = vec3(0.0); float fine = clamp(0.02 / max(hit * pixel, 1e-4) - 0.2, 0.0, 1.0), gloss = 0.5, sharp = 60.0, soft = 0.0, grain = 0.0; float x = p.x - bendOf(p.z);
      if (thing < 0.5) { // caramel, with darker streams in it; chocolate while it melts
        float stream = torn(vec2(x * 1.4 + sin(p.z * 0.3), p.z * 0.35)); base = mix(vec3(0.66, 0.29, 0.06), vec3(0.90, 0.52, 0.16), stream); n = normalize(n + 0.10 * fine * (vec3(noise2(p.xz * 3.0), 0.5, noise2(p.xz * 3.0 + 9.0)) - 0.5)); gloss = 0.9; sharp = 120.0; soft = 0.35; mirror_ = 0.55; }
      else if (thing < 1.5) { // bars of chocolate
        vec2 s = vec2(x * 1.05, p.z * 0.8), f = abs(fract(s) - 0.5); float tile = max(f.x, f.y); base = vec3(0.23, 0.105, 0.055) * (0.8 + 0.4 * hash2(floor(s) + 30.0)); vec2 d = fract(s) - 0.5; if (tile > 0.36) n = normalize(n + 0.8 * fine * (f.x > f.y ? vec3(sign(d.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(d.y)))); base *= 1.0 - 0.6 * smoothstep(0.46, 0.5, tile); gloss = 0.5; sharp = 40.0; mirror_ = 0.12; }
      else if (thing < 2.5) { // cake or biscuit, with layers of cream
        float layer = abs(fract(at.y * 0.62 + 0.2) - 0.5), type = fract(at.z * 9.0); base = type < 0.4 ? creamOf(at.z * 5.0) : type < 0.7 ? vec3(0.80, 0.50, 0.24) : vec3(0.42, 0.20, 0.11); float crumb = noise3(p * 14.0) * 0.6 + noise3(p * 31.0) * 0.4; base *= 0.72 + 0.5 * crumb; if (type > 0.4) { base = mix(base, creamOf(at.w * 7.0), smoothstep(0.10, 0.07, layer)); n = normalize(n + 0.35 * fine * (vec3(noise3(p * 14.0), noise3(p * 14.0 + 9.0), noise3(p * 14.0 + 19.0)) - 0.5)); } else { float stripe = step(0.5, fract(at.x * 0.8)); base = mix(base, base * vec3(1.05, 0.72, 0.78), stripe); } gloss = 0.15; sharp = 20.0; soft = 0.25; }
      else if (thing < 3.5) { base = creamOf(at.z * 3.0 + 0.23) * 1.02; gloss = 0.8; sharp = 90.0; soft = 0.45; vec2 s = vec2(at.x, at.y) * 3.2; vec2 i = floor(s), f = fract(s) - 0.5; float m = hash2(i + 60.0); if (m > 0.62 && fine > 0.0) { f *= rot(m * 40.0); if (length(vec2(max(abs(f.x) - 0.2, 0.0), f.y)) < 0.085) base = candyOf(m * 31.0); } }
      else if (thing < 4.5) { base = candyOf(at.z * 5.0); grain = 1.0; soft = 0.9; gloss = 0.35; sharp = 30.0; }
      else if (thing < 5.5) { base = mix(vec3(0.99, 0.93, 0.86), creamOf(at.z * 11.0), 0.45); soft = 0.55; gloss = 0.35; sharp = 26.0; }
      else if (thing < 6.5) { base = at.x > 0.5 ? vec3(0.98, 0.92, 0.84) : candyOf(at.z * 13.0) * 0.55 + 0.42; if (at.x < 0.5) base *= 0.85 + 0.25 * noise3(p * 9.0); soft = 0.3; gloss = 0.22; }
      else if (thing < 7.5) { vec2 s = vec2(at.x * 5.0 + at.y * 1.8, at.x * 5.0 - at.y * 1.8); vec2 f = abs(fract(s) - 0.5); float line = smoothstep(0.36, 0.46, max(f.x, f.y)); base = mix(vec3(0.74, 0.44, 0.17), vec3(0.93, 0.66, 0.30), line) * (0.8 + 0.35 * noise3(p * 7.0)); gloss = 0.12; }
      else if (thing < 8.5) { base = vec3(0.80, 0.02, 0.06); gloss = 1.0; sharp = 160.0; soft = 0.5; }
      else if (thing < 9.5) { float on = 0.5 + 0.5 * step(0.35, at.w); base = candyOf(at.w * 9.0); glow = mix(base, vec3(1.0, 0.75, 0.35), 0.5) * on * (0.55 + 1.1 * kick * step(0.5, fract(at.w * 5.0))) * (0.6 + 0.7 * smoothstep(0.45, 0.0, length(at.yz))); gloss = 1.0; sharp = 140.0; }
      else if (thing < 10.5) { float turn_ = fract((at.w > 0.5 ? at.y * 1.6 : at.y * 1.5) + atan(at.z, at.x) / TAU); base = at.w > 0.5 ? vec3(0.96, 0.93, 0.88) : turn_ < 0.5 ? vec3(0.96, 0.95, 0.93) : vec3(0.88, 0.05, 0.12); gloss = 0.9; sharp = 110.0; soft = 0.3; }
      else if (thing < 11.5) { float r = length(at.xy), a = atan(at.y, at.x); float s = fract(a / TAU * 3.0 + r * 1.9 - spin); base = s < 0.34 ? candyOf(at.w * 3.0) : s < 0.67 ? vec3(0.98, 0.95, 0.90) : candyOf(at.w * 3.0 + 0.45); gloss = 1.0; sharp = 150.0; soft = 0.8; }
      else if (thing < 12.5) { base = vec3(0.98, 0.70, 0.30); glow = vec3(1.0, 0.66, 0.30) * (1.1 + 2.2 * kick); }
      else if (thing < 13.5) { base = candyOf(at.w * 17.0); grain = 1.0; soft = 0.9; gloss = 0.35; sharp = 30.0; }
      else if (thing < 14.5) { base = candyOf(hash1(at.x + 5.0) * 3.0 + at.y * 0.13); gloss = 0.8; sharp = 90.0; soft = 0.5; glow = base * base * 0.35 * smoothstep(0.3, 2.5, at.z - hillOf(p.z)); }
      else if (thing < 15.5) { base = candyOf(at.w * 37.0); gloss = 1.0; sharp = 120.0; soft = 0.8; glow = base * 0.25 * kick; }
      else if (thing < 16.5) { // threads wound round the stick, soft as wool, bright at the rim where the light comes through
        vec3 f = at.xyz; f.xz *= rot(spin * 1.5 + f.y * 0.10); float s = noise3(f * 0.22 + 3.0), thread = noise3(vec3(f.xz * 1.6, f.y * 7.0 + 2.0 * noise3(f * 0.7))) * 0.6 + noise3(vec3(f.xz * 4.0, f.y * 19.0)) * 0.4; base = mix(vec3(1.0, 0.50, 0.72), vec3(0.50, 0.78, 1.0), smoothstep(0.40, 0.60, s)) * (0.74 + 0.5 * thread); n = normalize(mix(n, normalize(at.xyz), 0.45)); soft = 2.4; gloss = 0.0; glow = base * (0.16 + 0.42 * pow(1.0 - max(dot(n, -rd), 0.0), 2.0)); }
      else { // the last sweet, with the name pressed into it
        float r = length(at.xy); float wind_ = fract(atan(at.y, at.x) / TAU * 14.0 + r * 1.6 - spin * 0.5); base = mix(vec3(0.98, 0.93, 0.88), wind_ < 0.5 ? vec3(0.96, 0.28, 0.48) : vec3(0.99, 0.96, 0.92), smoothstep(1.27, 1.30, r)); base = mix(base, vec3(0.30, 0.82, 0.70), smoothstep(0.05, 0.035, abs(r - 1.27))); vec2 z = vec2(-at.x, at.y) / vec2(2.5, 0.625); if (abs(z.x) < 0.5 && abs(z.y) < 0.5 && flat_.z < -0.5) base = mix(base, vec3(0.84, 0.08, 0.22), nameOn * smoothstep(0.35, 0.6, textureLod(named, z + 0.5, 0.0).r)); gloss = 0.5; sharp = 50.0; soft = 0.4; }
      if (melt > 0.0 && thing < 1.5) { float stream = torn(vec2(x * 0.8 + 0.4 * sin(p.z * 0.5 + time), p.z * 0.3 - time * 1.3)); base = mix(base, mix(vec3(0.085, 0.052, 0.034), vec3(0.23, 0.150, 0.098), smoothstep(0.35, 0.7, stream)), melt); n = normalize(mix(n, flat_, melt)); gloss = mix(gloss, 0.45, melt); sharp = 140.0; soft *= 1.0 - melt; mirror_ = mix(mirror_, 0.24, melt); }
      if (grain > 0.0 && fine > 0.0) { vec3 i = floor(p * 26.0); vec3 m = vec3(hash3(i), hash3(i + 31.0), hash3(i + 57.0)) - 0.5; n = normalize(n + 0.85 * m * fine); base = mix(base, vec3(1.0), 0.22 * fine * step(0.55, m.x + 0.5)); }

      float open_ = first ? 0.0 : 1.0, lit = 1.0, face = dot(n, key), go = 0.08; bool wool = thing > 15.5 && thing < 16.5, dark = wool || dot(flat_, key) <= 0.0; if (dark && !wool) lit = 0.0;
      for (int i = none; i < 58; i++) { bool near = i < 4; if (near && !first) continue; float h = 0.12 * exp2(float(i)); if (!near && (dark || lit < 0.02 || go > 45.0)) break; float d = map(near ? p + flat_ * h : p + flat_ * 0.05 + key * go); if (near) open_ += clamp(d / (h * 0.75), 0.0, 1.0) * 0.25; else { lit = min(lit, 14.0 * d / go); go += clamp(min(d, reach + 0.1), 0.06 + go * 0.03, 5.0); } } lit = clamp(lit, 0.0, 1.0);
      vec3 sun = keyCol * (max(face, 0.0) * lit * 1.75 + soft * 0.24 * smoothstep(-0.8, 0.7, face) * (0.35 + 0.65 * lit)), air = mix(airCol, mix(horizon, zenith, 0.4) * 1.1, n.y * 0.5 + 0.5) * 0.72 * (0.15 + 0.85 * open_), flash = bolt * vec3(1.0, 0.86, 0.62) * 0.55 * max(dot(n, normalize(vec3(sin(boltAt), 0.7, cos(boltAt)))), 0.0);
      c = base * (sun + air + flash + lampLight(p + n * 0.05) * (0.3 + 0.7 * open_)) + glow; vec3 back = reflect(rd, n); float edge = pow(1.0 - max(dot(n, -rd), 0.0), 5.0); c += gloss * (keyCol * lit * 1.5 * pow(max(dot(back, key), 0.0), sharp) + (0.045 + 0.5 * edge) * mix(horizon, zenith, clamp(back.y, 0.0, 1.0)) * open_);
      if (first && mirror_ > 0.0 && hit < 80.0) { n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.55)); mirror_ *= 0.07 + 0.93 * pow(1.0 - max(dot(n, -rd), 0.0), 3.0); c *= 1.0 - mirror_ * 0.6; } else mirror_ = 0.0;
    }
    float way = hit < 0.0 ? 400.0 : hit; gone += way; float much = hit < 0.0 ? 0.0 : 1.0 - exp(-max(gone - 22.0, 0.0) * 0.0085); c = mix(c, mix(horizon, zenith, 0.35) * 0.75 + keyCol * 0.10 * pow(max(dot(rd, key), 0.0), 4.0), much);
    sum += weight * c; weight *= mirror_ * (1.0 - much); if (hit < 0.0 || weight.x < 0.012) break;
    rd = reflect(rd, n); rd.y = abs(rd.y) + 0.01; rd = normalize(rd); ro = p + vec3(0.0, 0.04, 0.0);
  }
  return sum;
}

void main() {
  vec3 sum = vec3(0.0);
  for (int k = none; k < passes; k++) { vec2 off = passes == 1 ? vec2(0.0) : k == 0 ? vec2(0.25, 0.25) : vec2(-0.25, -0.25), at = (2.0 * (gl_FragCoord.xy + off) - size) / size.y; vec3 c = look(eye, normalize(turn * vec3(at * lens, -1.0))); sum += min(c, vec3(10.0)); }
  gl_FragColor = vec4(max(sum / float(passes), 0.0), 1.0);
}`;
