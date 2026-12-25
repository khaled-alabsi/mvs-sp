// How the wood and the water of `woodriver` are marched and lit: one solid piece of wood whose year rings show wherever it is cut, varnish, a clear river that lies on
// the grain, small warm lights on it. A ray and its mirror image go through one loop, so that the driver has to build the way of a ray only once.
// \`none\` is always 0: added to the number of the thing a ray met, it keeps Windows' shader compiler from working that number out in advance, on which it breaks off.
import {FORMS} from "./woodriver-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const buildFragment = (place) => `#define PLACE ${place}
${FORMS}
uniform vec3 sun, sunCol, zenith, horizon, airCol, moonWay, deepCol; uniform mat3 turn; uniform float lens, clouds, lamps, flowing, nameOn, nameWide; uniform int passes; uniform vec3 nameAt; uniform sampler2D named;
const float FAR = 230.0;
vec3 key, keyCol;

vec3 plainSky(vec3 rd) { float s = max(dot(rd, sun), 0.0), m = max(dot(rd, moonWay), 0.0); return mix(horizon, zenith, pow(max(rd.y, 0.0), 0.55)) + sunCol * (pow(s, 5.0) * 0.09 + pow(s, 50.0) * 0.4) * (1.0 - 0.7 * night) + night * vec3(0.5, 0.6, 0.85) * pow(m, 20.0) * 0.14; }
vec3 skyAt(vec3 rd) {
  float s = max(dot(rd, sun), 0.0); vec3 c = plainSky(rd) + sunCol * smoothstep(0.9988, 0.9994, s) * 5.0 * (1.0 - night);
  if (night > 0.01) { vec3 g = rd * 140.0, cell = floor(g); float h = hash3(cell); c += night * smoothstep(0.984, 1.0, h) * smoothstep(0.42, 0.05, length(fract(g) - 0.5)) * (0.7 + 0.3 * sin(time * 3.0 + h * 90.0)) * smoothstep(0.0, 0.12, rd.y) * 1.7;
    float m = dot(rd, moonWay); vec3 way = rd - moonWay * m; c = mix(c, vec3(1.25, 1.18, 1.0) * (0.72 + 0.5 * noise2(way.xy * 130.0 + way.z * 40.0)), smoothstep(0.9991, 0.9993, m) * night); }
  // clouds that lie in lines, as the grain of a plank does
  vec2 p = rd.xz / (max(rd.y, 0.0) + 0.16); float bend = 1.6 * noise2(p * 0.35 + 3.0), v = p.x * 0.9 + bend * 2.0 + 0.25 * sin(p.y * 0.6), line = noise2(vec2(v * 2.2, p.y * 0.22 + time * 0.01)), fine = noise2(vec2(v * 9.0, p.y * 0.5)), thick = smoothstep(0.45, 0.85, line * 0.8 + fine * 0.28) * smoothstep(0.0, 0.16, rd.y) * clouds;
  vec3 cloud = mix(horizon, zenith, 0.2) * 0.85 + (sunCol * (1.0 - night) + vec3(0.2, 0.25, 0.38) * night) * (0.18 + 0.4 * fine) * (0.5 + s); return mix(c, cloud, thick * 0.8);
}

// the wood at a place: its year rings run along the river and bend round the knots. w: how dark the line of the ring is there
vec4 woodAt(vec3 p, float moving) {
  float cell = floor(p.z / 15.0), knot = 0.0, turn_ = 0.0; for (int k = none; k < 2; k++) { float c = cell + float(k) + (fract(p.z / 15.0) < 0.5 ? -1.0 : 0.0); vec2 at = vec2((hash1(c + 0.3) - 0.5) * 22.0, (c + 0.5) * 15.0); vec2 v = (p.xz - at) * vec2(1.0, 0.55); float r = dot(v, v); knot += 3.4 * exp(-r * 0.22); turn_ += exp(-r * 1.8); }
  float R = length(vec2(p.x * 0.6 - 2.5 * sin(p.z * 0.021), p.y * 1.25 + 13.0 + 1.3 * sin(p.z * 0.06))) + knot + 0.35 * noise2(p.xz * vec2(0.5, 0.11));
  R += moving * 0.55 * (noise2(vec2(p.x * 1.1, p.z * 0.22 - time * 0.75)) + 0.5 * noise2(vec2(p.x * 2.3 + 4.0, p.z * 0.5 - time * 1.3)) - 0.75);
  float s = R * 2.6, id = floor(s), f = s - id, late = smoothstep(0.25, 0.9, f) * smoothstep(1.0, 0.94, f), tone = hash1(id * 0.37 + 2.0);
  float along = p.z * 1.3 - moving * time * 1.5, fibre = noise2(vec2((p.x + p.y * 0.7) * 26.0, along)) - 0.5, pore = smoothstep(0.80, 0.93, noise2(vec2((p.x + p.y * 0.7) * 60.0, along * 1.8 + 9.0)));
  vec3 c = mix(mix(vec3(0.80, 0.50, 0.25), vec3(0.86, 0.60, 0.33), tone), mix(vec3(0.40, 0.16, 0.06), vec3(0.50, 0.24, 0.09), tone), late * (0.55 + 0.35 * tone)); c *= 1.0 + 0.32 * fibre; c *= 1.0 - 0.4 * pore; c = mix(c, vec3(0.20, 0.08, 0.035), clamp(turn_ * 0.85, 0.0, 0.8)); return vec4(c, late);
}

// the small lights on the water near a place
vec3 lampLight(vec3 p) {
  vec3 sum = vec3(0.0);
#if PLACE == 0
  if (boatsOn > 0.5) { float k0 = floor((p.z - drift) / 5.4); for (int k = none; k < 3; k++) { vec3 v = boatAt(k0 + float(k) - 1.0) + vec3(0.0, 0.55, 0.0) - p; float c = k0 + float(k) - 1.0; sum += (mod(c * 3.0 + 80.0, 8.0) < 1.0 ? vec3(0.62, 0.95, 0.25) : vec3(1.0, 0.55, 0.2)) / (0.35 + dot(v, v)); } sum *= lamps * (0.75 + 0.4 * kick); }
#endif
#if PLACE == 3
  vec2 c0 = floor(p.xz / 4.4 - 0.5); for (int k = none; k < 4; k++) { vec2 c = c0 + vec2(float(k % 2), float(k / 2)), l = p.xz - (c + 0.5) * 4.4 - 2.0 * (vec2(hash2(c * 7.0 + 1.0), hash2(c * 7.0 + 5.0)) - 0.5); float h = hash2(c * 9.0 + 2.0), r = dot(l, l); if (h > 0.18 && abs((c.x + 0.5) * 4.4) < gap - 2.0) sum += mix(vec3(1.0, 0.5, 0.16), vec3(1.0, 0.75, 0.35), hash2(c + 8.0)) * lamps * (0.8 + 0.6 * bands[int(h * 63.0)]) * 0.9 / (0.25 + r + max(p.y - water - 4.0, 0.0)) * smoothstep(11.5, 3.0, r); }
#endif
#if PLACE == 1
  vec3 v = p - vec3(0.0, seedBig, 0.0); sum += vec3(1.0, 0.55, 0.2) * (0.6 + 0.7 * kick) * (0.012 + seedBig * 0.6) / (0.004 + dot(v, v) * 1.4);
#endif
#if PLACE == 2
  vec3 v = p - guitarAt - vec3(0.0, 9.0, -7.0), w = p - guitarAt - vec3(-9.0, 2.0, -9.0); sum += vec3(0.35, 0.8, 0.95) * 40.0 * (0.6 + 0.8 * loud) / (30.0 + dot(v, v)) + vec3(1.0, 0.55, 0.22) * 150.0 * (0.6 + 0.5 * kick) / (50.0 + dot(w, w));
#endif
  return sum;
}
float net(vec2 p) { return pow(1.0 - abs(noise2(p * 2.0 + vec2(0.0, -time * 0.8)) + noise2(p * 2.2 + vec2(3.0, -time * 0.55)) - 1.0), 6.0); }

vec3 look(vec3 ro, vec3 rd) {
  vec3 sum = vec3(0.0), weight = vec3(1.0); float gone = 0.0;
  for (int bounce = none; bounce < 2; bounce++) {
    bool first = bounce == 0; float steps = first ? 180.0 : 60.0, far = first ? FAR : 60.0, wide = first ? pixel : pixel * 3.0, solid = -1.0, wave = -1.0, haze = 0.0;
    // on a steep step of the land a ray can go through the skin of the wood: then it goes back by halves to where it went in
    float t = 0.01, go_ = 0.0; bool inside = false; for (int i = none; i < 180; i++) { if (float(i) >= steps || t > far) break; vec3 p = ro + rd * t; float d = map(p), thin = max(0.0006, t * wide * 0.6);
      if (inside) { go_ *= 0.5; if (abs(d) < thin || go_ < thin) { solid = t; break; } t += d < 0.0 ? -go_ : go_; continue; } if (d < -thin && go_ > thin * 2.0) { inside = true; go_ *= 0.5; t -= go_; continue; } if (d < thin) { solid = t; break; }
      if (met > 9.5 && met < 11.5) haze += 0.006 * exp(-d * 1.6);
      go_ = min(d * 0.95, min(reach, 9.0)); t += go_; if (i > 168 && d < t * wide * 1.8) { solid = t; break; } }
#if PLACE != 1
    float top = water + 0.25 + (PLACE == 3 ? swell * 2.7 + 0.2 : 0.0); if (first && water > -5.0 && (rd.y < 0.0 || ro.y < top)) {
      float old = ro.y > top ? (top - ro.y) / min(rd.y, -1e-4) : 0.0, now = old, most = solid > 0.0 ? solid : FAR * 2.0, step_ = 0.0; bool below = false;
      for (int i = none; i < 70; i++) { vec3 p = ro + rd * now; float h = p.y - waterAt(p.xz); if (!below) { if (h < 0.0) { below = true; step_ = (now - old) * 0.5; now -= step_; } else { old = now; now += max(h * 0.75 / max(-rd.y, 0.12), 0.015 + now * 0.005); if (now > most) break; } } else { step_ *= 0.5; now += h < 0.0 ? -step_ : step_; if (step_ < 0.0005 * now) break; } }
      if (below && now < most) wave = now; }
#endif
    if (wave < 0.0 && solid < 0.0) { sum += weight * (skyAt(rd) + haze * vec3(0.3, 0.75, 0.9)); break; }
    vec3 c = vec3(0.0), n = vec3(0.0, 1.0, 0.0), p; float mirror_ = 0.0, hit = wave > 0.0 ? wave : solid; p = ro + rd * hit;

    if (wave > 0.0) {
#if PLACE != 1
      vec2 q = p.xz; float e = 0.03 + wave * 0.004, h[3]; for (int i = none; i < 3; i++) h[i] = waterAt(q + (i == 1 ? vec2(e, 0.0) : i == 2 ? vec2(0.0, e) : vec2(0.0))); n = normalize(vec3(h[0] - h[1], e, h[0] - h[2])); float small = 1.0 / (1.0 + wave * 0.05);
      vec2 r1 = q * vec2(2.2, 1.0) - vec2(0.0, time * 1.3), r2 = q * vec2(4.6, 2.4) - vec2(0.0, time * 2.1); n = normalize(n + vec3(noise2(r1) - 0.5 + 0.5 * (noise2(r2) - 0.5), 0.0, noise2(r1 + 9.0) - 0.5 + 0.5 * (noise2(r2 + 9.0) - 0.5)) * 0.2 * small); mirror_ = 0.03 + 0.97 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0); vec3 glow_ = lampLight(p);
#if PLACE == 3
      c = deepCol * (0.10 + 0.25 * keyCol * max(key.y, 0.2)) + deepCol * vec3(0.8, 1.3, 1.2) * smoothstep(0.0, 1.0, (h[0] - water) / (swell * 2.6 + 0.1)) * 0.22; c += glow_ * vec3(0.55, 0.42, 0.3) * 0.75; // each light also as a point, however far it is
      vec2 cc = floor(q / 4.4), l = q - (cc + 0.5) * 4.4 - 2.0 * (vec2(hash2(cc * 7.0 + 1.0), hash2(cc * 7.0 + 5.0)) - 0.5); float one = step(0.18, hash2(cc * 9.0 + 2.0)) * step(abs((cc.x + 0.5) * 4.4), gap - 2.0), r = max(0.05, wave * pixel * 1.6); c += one * vec3(1.0, 0.6, 0.24) * 5.0 * lamps * exp(-dot(l, l) * vec2(1.0, 0.25).x / (r * r * 3.0)) * smoothstep(35.0, 60.0, wave);
#else
      float dep = max(h[0] - ground(q), 0.0); vec3 bend = refract(rd, n, 0.75); vec2 on = q + bend.xz / max(-bend.y, 0.2) * min(dep, 2.0); vec4 bed = woodAt(vec3(on.x, -dep, on.y), 1.0); vec3 light = keyCol * (0.55 * max(key.y, 0.15) + 0.7 * net(on) * smoothstep(0.05, 0.5, dep)) + mix(horizon, zenith, 0.6) * 0.55 + glow_ * 0.8;
      c = bed.rgb * light * exp(-dep * vec3(0.75, 0.22, 0.26)) + deepCol * (1.0 - exp(-dep * 0.7)) * (0.3 + 0.6 * keyCol * max(key.y, 0.2)); // the rings of a beat carry light
      c += vec3(1.0, 0.72, 0.4) * max(tapped(q), 0.0) * 0.35 * (0.4 + night); float edge = smoothstep(0.09, 0.0, dep) * (0.3 + 0.7 * noise2(q * vec2(6.0, 2.0) - vec2(0.0, time * 2.0))); c = mix(c, vec3(0.9) * (keyCol * 0.5 + mix(horizon, zenith, 0.5) * 0.6), edge * 0.5);
#endif
      c = c * (1.0 - mirror_) + keyCol * pow(max(dot(reflect(rd, n), key), 0.0), 200.0) * 3.0 * (0.4 + 0.6 * small);
#endif
    } else {
      float e = max(0.0008 * hit + 0.0015, hit * wide), thing, coat = 0.0, through = 0.0; vec4 at; vec3 base = vec3(0.5), glow = vec3(0.0); n = vec3(0.0); for (int i = none; i < 5; i++) { vec3 k = i == 0 ? vec3(1.0, -1.0, -1.0) : i == 1 ? vec3(-1.0, -1.0, 1.0) : i == 2 ? vec3(-1.0, 1.0, -1.0) : i == 3 ? vec3(1.0) : vec3(0.0); float d = map(p + k * e); if (i < 4) n += k * d; else { thing = met + float(none); at = own; } } n = normalize(n + 1e-9); vec3 flat_ = n;
      vec4 grain = vec4(0.0); bool land = thing < 0.5, tree = thing > 0.5 && thing < 1.5; vec3 inWood = p; float moving = 0.0;
#if PLACE == 1
      if (land) { float a = at.z; inWood = vec3(at.x * 4.0 + at.y * 4.0, 0.0, abs(a) * 7.0 + at.y * 31.0); }
#else
      if (land) { float d = abs(p.x - middleOf(p.z)); moving = flowing * smoothstep(8.0, 1.5, d - wideOf(p.z)); }
#endif
      if (tree) inWood = vec3(at.x + 7.0 * at.w, at.y * 0.3, at.z * 0.6 + at.y * 1.1 + at.w * 90.0) ; else if (thing > 1.5 && thing < 2.5) inWood = at.xyz * 1.6 + at.w * 7.0; else if (thing > 8.5 && thing < 9.5) inWood = at.xzy * vec3(3.0, 4.0, 3.4); else if (thing > 6.5 && thing < 7.5) inWood = at.xyz * vec3(1.0, 2.4, 1.0) + 40.0; else if (thing > 11.5) inWood = at.xyz;
      grain = woodAt(inWood, moving); base = grain.rgb; coat = 0.55;
      if (land) { n = normalize(n - vec3(1.0, 0.0, 0.0) * (grain.w - 0.4) * 0.10 / (1.0 + hit * 0.05));
#if PLACE == 1
        float season = mod(at.y + 400.0, 4.0), wet = smoothstep(0.72, 0.8, at.x), a = at.z; vec3 tint = season < 0.5 ? vec3(1.05, 0.72, 0.72) : season < 1.5 ? vec3(0.62, 0.85, 0.42) : season < 2.5 ? vec3(1.15, 0.6, 0.32) : vec3(0.85, 0.98, 1.2); base = mix(base, base * tint * 1.25, 0.75 * (1.0 - wet)); if (season > 2.5) base = mix(base, vec3(0.86, 0.9, 1.0), 0.6 * (1.0 - wet));
        // small falls from ring to ring
        float where = noise2(vec2(cos(a), sin(a)) * 3.2 + at.y * 7.3), fall_ = smoothstep(0.80, 0.83, where), streak = noise2(vec2(abs(a) * 130.0, at.x * 9.0 + time * 5.0)); vec3 water_ = mix(vec3(0.05, 0.26, 0.34), vec3(0.62, 0.9, 0.95), streak * streak); base = mix(base, water_, fall_ * (0.55 + 0.4 * streak)); glow += water_ * fall_ * 0.22 * (0.4 + loud); coat += fall_;
#else
        // light runs through the wood with each beat, as under skin
        float run = max(tapped(p.xz), 0.0); glow += vec3(1.0, 0.42, 0.12) * run * (0.12 + 1.1 * grain.w) * 1.2; coat = 0.7;
        if (nameOn > 0.5) { vec2 q = (p.xz - nameAt.xz) / (nameWide * vec2(-1.0, -0.25)); if (abs(q.x) < 0.5 && abs(q.y) < 0.5) { float ink = textureLod(named, vec2(q.x + 0.5, 0.5 - q.y), 0.0).r; base *= 1.0 - 0.9 * smoothstep(0.35, 0.6, ink); base = mix(base, base * vec3(0.5, 0.36, 0.28), smoothstep(0.02, 0.35, ink) * (1.0 - smoothstep(0.35, 0.6, ink))); coat *= 1.0 - ink; glow *= 1.0 - 0.92 * smoothstep(0.1, 0.5, ink); } }
#endif
      }
      else if (tree) { float h = PLACE == 1 ? hash1(at.w + floor(p.x * 0.0)) : hash1(floor(at.w * 91.0)); vec3 stain = vec3(1.0);
#if PLACE == 1
        float season = mod(at.w + 400.0, 4.0); stain = season < 0.5 ? vec3(1.35, 0.72, 0.85) : season < 1.5 ? vec3(0.42, 0.85, 0.28) : season < 2.5 ? vec3(1.4, 0.5, 0.16) : vec3(1.1, 1.3, 1.6);
#else
        stain = h < 0.3 ? vec3(0.48, 0.72, 0.30) : h < 0.5 ? vec3(1.15, 0.55, 0.32) : h < 0.7 ? vec3(0.34, 0.60, 0.46) : h < 0.85 ? vec3(1.15, 0.95, 0.6) : vec3(0.62, 0.42, 0.36);
#endif
        if (at.y > 0.72) base = mix(base * stain * 1.15, dot(base, vec3(0.4)) * stain, 0.4); base *= 0.93 + 0.12 * sin(at.y * 26.0); }
      else if (thing < 2.5) { float kind = PLACE == 3 ? floor(at.w / 60.0 * 97.0) - 8.0 * floor(floor(at.w / 60.0 * 97.0) / 8.0) : mod(at.w * 3.0 + 80.0, 8.0); coat = 1.0;
        if (kind < 1.0) { base = mix(vec3(0.26, 0.5, 0.12), vec3(0.45, 0.66, 0.2), noise2(at.xz * vec2(8.0, 2.0))); through = 0.8; } else if (kind < 2.0) { base = vec3(0.9, 0.88, 0.82); float band = smoothstep(0.03, 0.02, abs(at.y - 0.36)); base = mix(base, vec3(0.12, 0.25, 0.55), max(band, step(0.62, noise2(vec2(atan(at.z, at.x) * 4.0, at.y * 9.0))) * step(abs(at.y - 0.2), 0.12))); }
        else if (kind < 3.0) { base = vec3(0.92, 0.86, 0.72) * (0.92 + 0.1 * noise2(at.yz * 20.0)); base *= 1.0 - 0.45 * step(0.6, noise2(vec2(at.z * 24.0, floor(at.y * 16.0)))) * step(0.5, fract(at.y * 16.0)); through = 0.9; coat = 0.1; } else if (kind < 5.0) base *= kind < 4.0 ? vec3(0.62, 0.42, 0.32) : vec3(0.75, 0.42, 0.34); else if (kind < 6.0) { base = vec3(0.86, 0.84, 0.82); coat = 2.0; } else if (kind < 7.0) { base = at.y > 0.05 ? vec3(0.85, 0.6, 0.2) : base; coat = 1.6; } else { float vein = noise3(at.xyz * vec3(9.0, 5.0, 6.0) + 2.0 * noise3(at.xyz * 4.0)); base = mix(vec3(0.24, 0.13, 0.06), vec3(0.50, 0.32, 0.16), vein) * (1.0 - 0.5 * smoothstep(0.12, 0.0, abs(vein - 0.45))); coat = 0.4; } }
      else if (thing < 3.5) { base = vec3(0.0); glow = mix(vec3(1.0, 0.34, 0.06), vec3(1.0, 0.86, 0.5), smoothstep(0.52, 0.36, at.y)) * (3.0 + 2.0 * kick); }
      else if (thing < 4.5) { base = vec3(0.86, 0.66, 0.36); coat = 2.0; float hot = at.z * at.z; glow = mix(vec3(1.0, 0.45, 0.12), vec3(0.35, 0.85, 1.0), at.x / 63.0) * hot * 2.6; }
      else if (thing < 5.5) { base *= vec3(0.62, 0.44, 0.36); }
      else if (thing < 6.5) { base = mix(vec3(0.30, 0.56, 0.12), vec3(0.46, 0.7, 0.2), noise3(at.xyz * 5.0)); coat = 1.0; through = 0.5; glow = bowlOn > 0.5 ? vec3(0.0) : vec3(0.55, 0.9, 0.18) * (0.5 + 0.9 * kick) * (0.35 + 0.65 * lamps); }
      else if (thing < 7.5) { base *= vec3(0.75, 0.52, 0.42); coat = 1.0; }
      else if (thing < 8.5) { float vein = pow(1.0 - abs(noise3(at.xyz * 3.0) * 2.0 - 1.0), 5.0); base = vec3(0.7, 0.32, 0.12); glow = vec3(1.0, 0.5, 0.16) * (0.35 + 1.6 * kick) * (0.35 + 1.2 * vein); }
      else if (thing < 9.5) { float r = length(at.xy - vec2(0.0, 0.82)), rose = smoothstep(0.012, 0.0, abs(r - 0.36) - 0.02) + smoothstep(0.008, 0.0, abs(r - 0.42) - 0.006), rim = smoothstep(0.02, 0.0, abs(at.w + 0.05) - 0.018); base = mix(base, vec3(0.16, 0.07, 0.04), clamp(rose + rim, 0.0, 0.9)); if (at.y > 1.72 && abs(at.x) < 0.3) { base = vec3(0.13, 0.07, 0.05); float fret = smoothstep(0.012, 0.004, abs(fract(at.y * 5.0) - 0.5) / 5.0); base = mix(base, vec3(0.9, 0.8, 0.5), fret * step(at.y, 4.3)); } coat = 1.4; if (r < 0.3) { base *= 0.35; glow += vec3(1.0, 0.6, 0.25) * (0.25 + 0.9 * kick); } }
      else if (thing < 11.5) { coat = 1.5; }

      float open_ = first ? 0.0 : 1.0, lit = 1.0, face = max(dot(n, key), 0.0), go = 0.06; bool dark = face <= 0.0 && through <= 0.0; if (dark) lit = 0.0; float unit = PLACE == 1 ? max(length(p.xz), 0.002) * 0.18 : 1.0; go *= unit;
      for (int i = none; i < 28; i++) { if (!first) break; bool near = i < 4; float h = 0.09 * exp2(float(i)) * (1.0 + 0.03 * hit) * unit; if (!near && (dark || lit < 0.02 || go > 26.0 * unit)) break; float d = map(near ? p + flat_ * h : p + flat_ * 0.03 * unit + key * go); if (near) open_ += clamp(d / (h * (PLACE == 1 ? 0.3 : 0.55)), 0.0, 1.0) * 0.25; else { lit = min(lit, 11.0 * d / go); go += clamp(min(d * 1.3, reach + 0.1), 0.05 * unit + go * 0.13, 3.0 * unit + go * 0.13); } } lit = clamp(lit, 0.0, 1.0);
      vec3 air = mix(airCol * 0.5, mix(horizon, zenith, 0.6), n.y * 0.5 + 0.5), near_ = lampLight(p + n * 0.1); c = base * (keyCol * (face * lit * 1.35 + through * 0.5 * lit * max(-dot(n, key), 0.0)) + air * (0.25 + 0.75 * open_) * 0.75 + near_ * (0.35 + 0.65 * open_) + keyCol * vec3(1.0, 0.7, 0.42) * 0.10 * open_);
      float gloss = pow(1.0 - max(dot(n, -rd), 0.0), 4.0), back = max(dot(reflect(rd, n), key), 0.0); c += coat * (keyCol * lit * (0.10 * pow(back, 18.0) + 0.35 * pow(back, 90.0)) + plainSky(normalize(reflect(rd, n) + vec3(0.0, 0.05, 0.0))) * (0.03 + 0.35 * gloss) * open_ * 0.6) + glow;
      if (thing > 9.5 && thing < 11.5) { // water that stands in the air
        float f = 0.05 + 0.95 * pow(1.0 - max(dot(flat_, -rd), 0.0), 4.0), vein = pow(1.0 - abs(noise3(thing > 10.5 ? at.xyz * 7.0 + vec3(0.0, time * 6.0, 0.0) : vec3(flat_.y * 4.5 + 0.8 * sin(at.w * 2.0), at.w * 1.1 - time * 1.6, 3.0)) * 2.0 - 1.0), 4.0); vec3 bend = refract(rd, flat_, 0.75); c = plainSky(normalize(vec3(bend.x, abs(bend.y) + 0.02, bend.z))) * vec3(0.35, 0.6, 0.62) + deepCol * vec3(0.8, 1.4, 1.4) * 0.6 + vein * vec3(0.4, 0.85, 0.95) * 0.7; c = mix(c, plainSky(reflect(rd, flat_)), f) + keyCol * pow(max(dot(reflect(rd, flat_), key), 0.0), 80.0) * 2.0; if (thing > 10.5) c += vec3(0.35, 0.85, 1.0) * (0.15 + 1.9 * at.w); }
#if PLACE == 0
      // varnished wood is a dim mirror where the grain flows or a table lies bare
      if (first && land && hit < 40.0) { n = normalize(mix(flat_, vec3(0.0, 1.0, 0.0), 0.7)); mirror_ = (0.03 + 0.6 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0)) * mix(0.8, moving, grow) * (1.0 - nameOn * 0.4); c *= 1.0 - mirror_; }
#endif
    }
    c += haze * vec3(0.3, 0.75, 0.9) * (0.5 + loud);
    gone += hit; float much = PLACE == 1 ? 0.0 : 1.0 - exp(-max(gone - 10.0, 0.0) * (PLACE == 3 ? 0.007 : 0.0068)); sum += weight * mix(c, plainSky(normalize(vec3(rd.x, max(rd.y, 0.02), rd.z))), much); weight *= mirror_ * (1.0 - much); if (weight.x < 0.012) break;
    rd = reflect(rd, n); rd.y = abs(rd.y) + 0.01; rd = normalize(rd); ro = p + vec3(0.0, 0.03, 0.0) + n * 0.03;
  }
  return sum;
}

void main() {
  key = night > 0.5 ? moonWay : sun; keyCol = night > 0.5 ? vec3(0.42, 0.52, 0.85) * 0.75 : sunCol; vec3 sum = vec3(0.0);
  for (int k = none; k < passes; k++) { vec2 off = passes == 1 ? vec2(0.0) : k == 0 ? vec2(0.25, 0.25) : vec2(-0.25, -0.25), at = (2.0 * (gl_FragCoord.xy + off) - size) / size.y; vec3 c = look(eye, normalize(turn * vec3(at * lens, -1.0))); sum += min(c, vec3(12.0)); }
  gl_FragColor = vec4(max(sum / float(passes), 0.0), 1.0);
}`;
