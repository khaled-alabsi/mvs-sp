// How the beach of `sandcastle` is marched and lit: grains, wet sand that mirrors, thin sheets of water with a lace of foam, the hours of a day and a night.
// A ray and its mirror image go through one loop, so that the driver has to build the way of a ray only once.
import {FORMS} from "./sandcastle-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 eye, sun, sunCol, zenith, horizon, airCol, moonWay, deepCol; uniform mat3 turn; uniform float lens, night, wetLine, kick, loud, lamps, clouds, ribbons, nameWide; uniform int passes; uniform vec3 nameAt; uniform sampler2D named;
const float FAR = 260.0;
vec3 key, keyCol;

vec3 plainSky(vec3 rd) { float s = max(dot(rd, sun), 0.0), m = max(dot(rd, moonWay), 0.0); return mix(horizon, zenith, pow(max(rd.y, 0.0), 0.52)) + sunCol * (pow(s, 6.0) * 0.12 + pow(s, 60.0) * 0.35) * (1.0 - 0.6 * night) + night * vec3(0.5, 0.6, 0.85) * pow(m, 24.0) * 0.14; }
vec3 skyAt(vec3 rd) {
  float up = max(rd.y, 0.0), s = max(dot(rd, sun), 0.0); vec3 c = plainSky(rd) + sunCol * smoothstep(0.9993, 0.9997, s) * 7.0 * (1.0 - night);
  if (night > 0.01) { vec3 g = rd * 150.0, cell = floor(g); float h = hash3(cell); c += night * smoothstep(0.986, 1.0, h) * smoothstep(0.42, 0.05, length(fract(g) - 0.5)) * (0.7 + 0.3 * sin(time * 3.0 + h * 90.0)) * smoothstep(0.0, 0.15, rd.y) * 1.6;
    float m = dot(rd, moonWay); vec3 way = rd - moonWay * m; if (shellOn < 0.5) c = mix(c, vec3(1.25, 1.2, 1.05) * (0.72 + 0.5 * noise2(way.xy * 130.0 + way.z * 40.0)), smoothstep(0.99925, 0.99945, m) * night); c += night * vec3(0.5, 0.6, 0.85) * pow(max(m, 0.0), 900.0) * 0.5; }
  vec2 p = rd.xz / (up + 0.13); float a = fbm2(p * 0.8 + time * 0.012), b = fbm2(p * 0.8 + time * 0.012 + sun.xz * 0.25), veil = noise2(vec2(p.x * 0.5, p.y * 2.4) + 7.0), thick = smoothstep(0.42, 0.75, a * 0.75 + veil * 0.32) * smoothstep(0.0, 0.14, rd.y) * clouds;
  vec3 cloud = mix(horizon, zenith, 0.25) * (0.9 - 0.35 * night) + (sunCol * (1.0 - night) + vec3(0.3, 0.36, 0.5) * night) * clamp(0.22 + (a - b) * 2.6, 0.0, 0.9); c = mix(c, cloud, thick * 0.85);
  // two headlands far off
  float way_ = atan(rd.x, rd.z), high = 0.055 * smoothstep(0.55, 1.5, abs(way_)) * (0.55 + 0.9 * noise2(vec2(way_ * 5.0, 1.0)) + 0.25 * noise2(vec2(way_ * 21.0, 4.0))); c = mix(c, mix(horizon, zenith, 0.45) * mix(vec3(0.55, 0.55, 0.62), vec3(0.4), night), smoothstep(high + 0.002, high - 0.002, rd.y) * step(0.0005, high) * 0.8);
  if (ribbons > 0.01) { // sand on the wind, drawn into the winding of the great shell
    vec3 at = shellAt - eye; float t = dot(at, at) / max(dot(rd, at), 1e-3); vec2 q = (eye + rd * t - shellAt).xy / shellBig; float r = length(q), way2 = atan(q.y, q.x) - log(max(r, 1e-3)) / 0.152 * 0.36 + time * 0.8; vec2 on = vec2(cos(way2), sin(way2)); float grain = noise3(vec3(on * 2.6, r * 9.0 - time * 1.2)) * (0.4 + 0.45 * noise3(vec3(on * 11.0, r * 60.0 - time * 4.0)) + 0.4 * noise3(vec3(on * 40.0, r * 150.0 - time * 9.0))); c += ribbons * mix(sunCol, vec3(0.9, 0.8, 0.62), night) * vec3(1.0, 0.82, 0.6) * smoothstep(0.22, 0.8, grain) * smoothstep(4.2, 0.9, r) * smoothstep(0.05, 0.6, r) * 0.7 * step(0.0, dot(rd, at)); }
  return c;
}

float lace(vec2 p) { p += 0.7 * vec2(noise2(p * 1.3), noise2(p * 1.3 + 7.0)); vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int k = none; k < 9; k++) { vec2 g = vec2(float(k % 3) - 1.0, float(k / 3) - 1.0), o = 0.5 + 0.4 * sin(time * 0.7 + TAU * vec2(hash2(i + g), hash2(i + g + 17.0))); float d = length(g + o - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return smoothstep(0.2, 0.0, b - a) * smoothstep(0.25, 0.6, noise2(p * 0.9 + 3.0)); }

vec3 look(vec3 ro, vec3 rd, float pixel) {
  vec3 sum = vec3(0.0), weight = vec3(1.0); float gone = 0.0;
  for (int bounce = none; bounce < 2; bounce++) {
    bool first = bounce == 0; float steps = first ? 170.0 : 60.0, far = first ? FAR : 70.0, wide = first ? pixel : pixel * 3.0, solid = -1.0, wave = -1.0;
    // the way of the ray to the sand
    float t = 0.02; for (int i = none; i < 170; i++) { if (float(i) >= steps || t > far) break; float d = map(ro + rd * t); if (d < max(0.0015, t * wide * 0.6)) { solid = t; break; } t += min(d * 0.95, min(reach, 9.0)); if (i > 160 && d < t * wide * 1.6) { solid = t; break; } }
    // where it goes through the skin of the sea: steps along it, then halves
    float top = sea + swell * 1.1 + waveHigh + 0.15; if (first && (rd.y < 0.0 || ro.y < top)) {
      float old = ro.y > top ? (top - ro.y) / min(rd.y, -1e-4) : 0.0, now = old, most = solid > 0.0 ? solid : FAR * 3.0, step_ = 0.0; bool below = false;
      for (int i = none; i < 78; i++) { vec3 p = ro + rd * now; float h = p.y - seaAt(p.xz); if (!below) { if (h < 0.0) { below = true; step_ = (now - old) * 0.5; now -= step_; } else { old = now; float go = max(h * 0.75 / max(-rd.y, 0.12), 0.015 + now * 0.004); if (waveHigh > 0.5) go = min(go, 0.7 + 0.45 * abs(p.z - waveZ)); now += go; if (now > most) break; } } else { step_ *= 0.5; now += h < 0.0 ? -step_ : step_; if (step_ < 0.0005 * now) break; } }
      if (below && now < most) wave = now; }

    if (wave < 0.0 && solid < 0.0) { sum += weight * skyAt(rd); break; }
    vec3 c = vec3(0.0), n = vec3(0.0, 1.0, 0.0), p; float mirror_ = 0.0, hit = wave > 0.0 ? wave : solid; p = ro + rd * hit;

    if (wave > 0.0) {
      vec2 q = p.xz; float e = 0.03 + wave * 0.004, h[3]; for (int i = none; i < 3; i++) h[i] = seaAt(q + (i == 1 ? vec2(e, 0.0) : i == 2 ? vec2(0.0, e) : vec2(0.0))); n = normalize(vec3(h[0] - h[1], e, h[0] - h[2])); float small = 1.0 / (1.0 + wave * 0.05), dep = max(h[0] - ground(q), 0.0);
      vec2 r1 = q * 1.7 + vec2(time * 0.35, time * 0.55); n = normalize(n + vec3(fbm2(r1) - 0.5, 0.0, fbm2(r1 + 9.0) - 0.5) * (0.09 + 0.26 * smoothstep(0.0, 0.6, dep)) * small); mirror_ = 0.025 + 0.975 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
      // through the sheet to the sand, bent and lit by the net of light
      vec3 bend = refract(rd, n, 0.75); vec2 on = q + bend.xz / max(-bend.y, 0.2) * min(dep, 3.0); float net = pow(1.0 - abs(noise2(on * 2.1 + time * 0.5) + noise2(on * 2.3 - time * 0.45) - 1.0), 6.0) * smoothstep(0.05, 0.5, dep);
      vec3 under = mix(vec3(0.72, 0.52, 0.32), vec3(0.9, 0.73, 0.5), noise2(on * 0.7)) * 0.5 * (keyCol * (0.55 * max(key.y, 0.1) + 0.5 * net) + mix(horizon, zenith, 0.6) * 0.5); c = under * exp(-dep * vec3(0.95, 0.24, 0.2)) + deepCol * (1.0 - exp(-dep * 0.42)) * (0.35 + 0.65 * keyCol * max(key.y, 0.15));
      // light comes through the thin top of a wave
      float crest = clamp((h[0] - sea) / max(swell + waveHigh, 0.2), 0.0, 1.0); c += deepCol * vec3(1.1, 1.5, 1.2) * keyCol * crest * crest * 0.55 * pow(1.0 - abs(rd.y), 3.0);
      float big = lace(q * 2.6 + vec2(0.0, time * 0.15)), rough = smoothstep(0.45, 0.7, noise2(q * 7.0 + time * 0.3)), edge = smoothstep(0.1, 0.0, dep), rim = smoothstep(0.02, 0.0, abs(dep - 0.018) - 0.006), foam = max(max(edge * (0.35 + 0.65 * max(big, rough)), rim), smoothstep(0.3, 0.03, dep) * big * noise2(q * 0.5 + 4.0) * 0.7); foam = clamp(max(foam, smoothstep(0.82, 1.0, crest) * step(0.25, swell + waveHigh) * (0.3 + 0.7 * max(big, rough)) * smoothstep(120.0, 20.0, wave)), 0.0, 1.0) * 0.92;
      c = c * (1.0 - mirror_) + keyCol * pow(max(dot(reflect(rd, n), key), 0.0), 220.0) * 3.0 * (0.4 + 0.6 * small); c = mix(c, vec3(0.95) * (keyCol * 0.62 + mix(horizon, zenith, 0.4) * 0.55), foam); mirror_ *= 1.0 - foam;
    } else {
      float e = max(0.004, hit * wide), thing, wet = 0.0, shine = 0.0, through = 0.0; vec4 at; vec3 base, glow = vec3(0.0); n = vec3(0.0); for (int i = none; i < 5; i++) { vec3 k = i == 0 ? vec3(1.0, -1.0, -1.0) : i == 1 ? vec3(-1.0, -1.0, 1.0) : i == 2 ? vec3(-1.0, 1.0, -1.0) : i == 3 ? vec3(1.0) : vec3(0.0); float d = map(p + k * e); if (i < 4) n += k * d; else { thing = met; at = own; } } n = normalize(n + 1e-9); vec3 flat_ = n;
      float grainy = first ? clamp(0.02 / max(hit * pixel, 1e-4) - 0.3, 0.0, 1.0) : 0.0; bool sandy = thing < 1.5 || (thing > 9.5 && thing < 11.5);
      if (sandy) {
        float layer = noise2(vec2(p.y * 7.0 + 0.5 * sin(p.x * 1.3) + 0.4 * sin(p.z * 1.1), 3.0)); base = mix(vec3(0.72, 0.52, 0.32), vec3(0.9, 0.73, 0.5), fbm2(p.xz * 0.7 + p.y * 0.9)) * (0.88 + 0.2 * layer * step(0.5, thing));
        if (thing < 1.5) { wet = smoothstep(wetLine + 0.35, wetLine - 0.05, p.y + 0.25 * (noise2(p.xz * 0.8) - 0.4)); }
        if (grainy > 0.0) { vec3 g = p * 95.0; float s0 = noise3(g), s1 = hash3(floor(p * 230.0)); n = normalize(n + (vec3(s0, noise3(g + 7.0), noise3(g + 17.0)) - 0.5) * 0.5 * grainy * (1.0 - 0.5 * wet) + (vec3(noise3(p * 14.0), noise3(p * 14.0 + 9.0), noise3(p * 14.0 + 19.0)) - 0.5) * 0.28); base *= 1.0 + grainy * ((s0 - 0.5) * 0.5 + (s1 - 0.5) * 0.35); base = mix(base, vec3(0.25, 0.16, 0.1), grainy * step(0.965, s1) * 0.7); shine = grainy * step(0.985, hash3(floor(p * 160.0) + 4.0)) * 1.4; }
        base = mix(base, base * vec3(0.46, 0.4, 0.36), wet);
        if (thing > 0.5 && thing < 1.5 && at.z > -0.5) { // small arched windows round a tower, each lit by its band when it is dark
          float isBig = step(20.5, at.z) + step(at.z, 4.5), many = isBig > 0.5 ? 6.0 : 4.0, crisp = smoothstep(0.93, 1.0, at.w); vec2 g = vec2(at.x / TAU * many, at.y / 1.25); vec2 w = vec2((fract(g.x + 0.5 * mod(floor(g.y), 2.0)) - 0.5) * (isBig > 0.5 ? 2.0 : 1.6), (fract(g.y) - 0.5) * 3.0 - 0.1); float arch = w.y > 0.0 ? length(w) - 0.2 : max(abs(w.x) - 0.2, -w.y - 0.42), on = crisp * step(0.7, g.y) * step(abs(flat_.y), 0.42), hole = smoothstep(0.03, -0.03, arch) * on, rim = smoothstep(0.02, 0.05, arch) * smoothstep(0.13, 0.09, arch) * on;
          base = mix(base, vec3(0.95, 0.87, 0.76), rim * 0.75); base *= 1.0 - 0.84 * hole; glow += vec3(1.0, 0.56, 0.2) * hole * lamps * (0.25 + 1.9 * bands[int(clamp(at.z, 0.0, 63.0))]); }
        if (thing > 10.5) { base = mix(base, vec3(0.98, 0.86, 0.74), 0.45) * (0.8 + 0.3 * smoothstep(-0.6, 0.6, sin(at.w * 17.0))); through = 0.35;
          // the moon in its mouth and the light of the beach lie on it
          glow += base * (vec3(0.5, 0.42, 0.36) * (0.3 + 0.7 * max(-n.z, 0.0)) + vec3(0.9, 0.7, 0.45) * 0.55 * smoothstep(1.3, 0.2, length(at.xy)) * smoothstep(-0.2, 0.9, n.y)) * (0.8 + 0.4 * kick); }
        // the name, pressed into the wet sand with small shells
        if (nameOn > 0.5 && thing < 0.5) { vec2 q = (p.xz - nameAt.xz) / (nameWide * vec2(1.0, 0.25)); if (abs(q.x) < 0.5 && abs(q.y) < 0.5) { float many = 96.0 / nameWide; vec2 g = p.xz * many, id = floor(g), u = ((id + 0.5) / many - nameAt.xz) / (nameWide * vec2(1.0, 0.25)), f = fract(g) - 0.5; float ink = textureLod(named, vec2(u.x + 0.5, 0.5 - u.y), 0.0).r, r = length(f), a = atan(f.y, f.x), is = step(0.4, ink) * smoothstep(0.47, 0.42, r + 0.03 * cos(a * 9.0)); base = mix(base, mix(vec3(1.0, 0.94, 0.84), vec3(0.95, 0.6, 0.4), hash2(id)) * (0.75 + 0.5 * (1.0 - r * 1.7) + 0.16 * cos(a * 9.0 + hash2(id) * 6.0)), is); wet *= 1.0 - is; n = normalize(n + is * vec3(f.x, 0.0, f.y) * 1.4); } }
      }
      else if (thing < 2.5) { base = (at.w > 8.5 ? vec3(0.82, 0.16, 0.1) : mod(at.w, 3.0) < 0.5 ? vec3(0.1, 0.34, 0.2) : mod(at.w, 3.0) < 1.5 ? vec3(0.6, 0.12, 0.2) : vec3(0.12, 0.3, 0.42)) * (0.75 + 0.5 * noise2(at.xy * vec2(5.0, 26.0))); if (length(at.xz) < 0.03) base = vec3(0.4, 0.27, 0.16); through = 0.5; }
      else if (thing < 4.5) { base = mix(vec3(0.97, 0.9, 0.8), mix(vec3(0.86, 0.45, 0.24), vec3(0.5, 0.32, 0.6), step(0.7, at.w)), 0.45 + 0.45 * sin(length(at.xz) * 16.0)) * (0.8 + 0.25 * cos(atan(at.z, at.x) * 14.0)); wet = 0.5; }
      else if (thing < 5.5) { base = mix(vec3(0.24, 0.27, 0.3), vec3(0.55, 0.52, 0.47), noise3(at.xyz * 3.0)); wet = 0.7; }
      else if (thing < 6.5) { base = (at.w < 0.1 ? vec3(0.85, 0.2, 0.16) : at.w < 0.2 ? vec3(0.9, 0.48, 0.12) : at.w < 0.3 ? vec3(0.52, 0.22, 0.6) : at.w < 0.4 ? vec3(0.9, 0.66, 0.2) : vec3(0.2, 0.56, 0.5)) * (0.6 + 0.6 * noise3(at.xyz * 12.0)); wet = 0.6; glow += base * (0.12 + 0.5 * kick) * night; }
      else if (thing < 7.5) { base = mix(vec3(0.85, 0.33, 0.12), vec3(0.98, 0.72, 0.36), smoothstep(0.35, 0.65, noise2(at.xz * 14.0))); wet = 0.5; }
      else if (thing < 8.5) { base = mix(vec3(0.1, 0.24, 0.06), vec3(0.45, 0.42, 0.1), noise2(at.xy * 3.0)); through = 0.7; wet = 0.5; }
      else if (thing < 9.5) { base = mix(mix(vec3(0.16, 0.1, 0.07), vec3(0.42, 0.3, 0.2), noise3(at.xyz * vec3(3.0, 3.0, 9.0))), vec3(0.14, 0.3, 0.14), smoothstep(0.5, 0.7, noise3(at.xyz * 1.4))); wet = 0.6; }
      else { base = vec3(0.0); glow = vec3(1.05, 0.98, 0.8) * (0.45 + 0.75 * noise3(at.xyz * 9.0) * (0.6 + 0.6 * noise3(at.xyz * 27.0))); }

      // how open the place is, and whether the light reaches it: one loop for both
      float open_ = first ? 0.0 : 1.0, lit = 1.0, face = max(dot(n, key), 0.0), go = 0.06; bool dark = face <= 0.0 && through <= 0.0; if (dark) lit = 0.0;
      for (int i = none; i < 30; i++) { if (!first) break; bool near = i < 4; float h = 0.09 * exp2(float(i)) * (1.0 + 0.03 * hit); if (!near && (dark || lit < 0.02 || go > 30.0)) break; float d = map(near ? p + flat_ * h : p + flat_ * 0.03 + key * go); if (near) open_ += clamp(d / (h * 0.75), 0.0, 1.0) * 0.25; else { lit = min(lit, 11.0 * d / go); go += clamp(min(d, reach + 0.1), 0.06, 2.5); } } lit = clamp(lit, 0.0, 1.0);
      vec3 air = mix(airCol * 0.55, mix(horizon, zenith, 0.6), n.y * 0.5 + 0.5); c = base * (keyCol * (face * lit * 1.35 + through * 0.5 * lit * max(-dot(n, key), 0.0)) + air * (0.25 + 0.75 * open_) * 0.75 + keyCol * vec3(1.0, 0.72, 0.45) * 0.1 * open_ * max(-n.y + 0.4, 0.0));
      float back = max(dot(reflect(rd, n), key), 0.0); c += keyCol * lit * (shine * back * back * back + wet * 0.35 * pow(back, 40.0)) + glow;
      // light of the lamps lies on what is near them
      if (sandy && lamps > 0.0) c += base * vec3(1.0, 0.5, 0.18) * lamps * (0.1 + 0.5 * loud) * exp(-max(length(p.xz) - 6.0, 0.0) * 0.22) * exp(-max(p.y, 0.0) * 0.3) * open_ * 0.6;
      float watery = thing > 9.5 && thing < 10.5 ? twinGlass : thing > 0.5 && thing < 1.5 ? glass : 0.0;
      if (watery > 0.0) { // a castle of standing water: the light goes through it, fish go round in it
        float f = 0.04 + 0.96 * pow(1.0 - max(dot(flat_, -rd), 0.0), 4.0), vein = pow(1.0 - abs(noise3(p * 1.6 + vec3(0.0, -time * 1.1, 0.0)) * 2.0 - 1.0), 7.0) + 0.6 * pow(1.0 - abs(noise3(p * 3.7 + vec3(0.0, -time * 1.9, 5.0)) * 2.0 - 1.0), 8.0); vec3 bend = refract(rd, flat_, 0.75);
        vec2 g = vec2(at.x / TAU * 3.0 + time * (0.09 + 0.05 * hash1(at.z)) + hash1(at.z + 3.0), at.y / 1.7 + hash1(at.z)), id = floor(g), q = (fract(g) - 0.5) * vec2(2.2, 1.7); q.y += 0.08 * sin(time * 3.0 + id.x * 5.0); float fish = min(length(q * vec2(1.0, 2.3)) - 0.2, max(abs(q.y) - (-(q.x + 0.18)) * 0.9, max(-(q.x + 0.42), q.x + 0.16))), is = smoothstep(0.03, -0.02, fish) * step(0.45, hash2(id + at.z));
        vec3 w = plainSky(normalize(vec3(bend.x, abs(bend.y) + 0.02, bend.z))) * vec3(0.2, 0.42, 0.42) + deepCol * vec3(0.9, 1.5, 1.4) * (0.55 + 0.5 * max(dot(rd, key), 0.0)) + vein * (keyCol + 0.4) * vec3(0.35, 0.75, 0.7) * 0.3; w = mix(w, plainSky(reflect(rd, flat_)), f) + keyCol * pow(max(dot(reflect(rd, flat_), key), 0.0), 90.0) * 2.5; c = mix(c, mix(w, mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.85, 0.3), hash2(id + 4.0)) * (0.8 + 0.8 * bands[int(clamp(at.z, 0.0, 63.0))]), is * 0.9), watery); }
      // wet, flat sand is a mirror
      if (first && thing < 0.5 && hit < 70.0 && wet > 0.02) { n = normalize(mix(flat_, vec3(0.0, 1.0, 0.0), 0.82)); mirror_ = (0.05 + 0.95 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0)) * wet * 0.8; c *= 1.0 - mirror_; }
    }
    // the haze between the eye and what it sees
    gone += hit; float much = 1.0 - exp(-max(gone - 8.0, 0.0) * 0.0062); sum += weight * mix(c, plainSky(normalize(vec3(rd.x, max(rd.y, 0.02), rd.z))), much); weight *= mirror_ * (1.0 - much); if (weight.x < 0.012) break;
    rd = reflect(rd, n); rd.y = abs(rd.y) + 0.01; rd = normalize(rd); ro = p + vec3(0.0, 0.03, 0.0) + n * 0.03;
  }
  return sum;
}

void main() {
  key = night > 0.5 ? moonWay : sun; keyCol = night > 0.5 ? vec3(0.5, 0.62, 0.95) * mix(1.0, 0.75, night) : sunCol;
  float pixel = 2.0 * lens / size.y; vec3 sum = vec3(0.0);
  for (int k = none; k < passes; k++) { vec2 off = passes == 1 ? vec2(0.0) : k == 0 ? vec2(0.25, 0.25) : vec2(-0.25, -0.25), at = (2.0 * (gl_FragCoord.xy + off) - size) / size.y; vec3 c = look(eye, normalize(turn * vec3(at * lens, -1.0)), pixel); sum += min(c, vec3(12.0)); }
  gl_FragColor = vec4(max(sum / float(passes), 0.0), 1.0);
}`;
