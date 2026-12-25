// How the wood of snow crystals of the effect `icefern` is marched and lit: clear ice with bubbles and seams that bends what is behind it, blue and
// orange flames that climb inside the branches, a frozen lake that mirrors all of it, a low sun and northern lights.
import {FORMS} from "./icefern-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 eye;
uniform mat3 turn;
uniform float lens, wake, blaze, fire, burn, waveAt, waveOn, nameZ, lights, snow;
uniform vec3 sun;
uniform vec3 tints[7];                    // the sky low, the sky high, the ice, the cold flame, the warm flame, the sun, the northern lights
uniform sampler2D named;

vec3 skyAt(vec3 rd, bool isRough) {
  float up = clamp(rd.y, 0.0, 1.0), toSun = max(dot(rd, sun), 0.0);
  vec3 colour = mix(tints[0] * 0.62, tints[1] * 0.7, smoothstep(0.0, 0.42, up));
  colour += tints[5] * (0.16 * pow(toSun, 7.0) + 0.4 * pow(toSun, 90.0) + (isRough ? 0.0 : 5.0 * smoothstep(0.9985, 0.9991, toSun)));
  if (rd.y > 0.03) {
    // Curtains of light, folded, with fine threads that hang from them
    vec2 at = rd.xz / (rd.y + 0.22);
    float fold = soft(vec3(at * 0.9, time * 0.09)) * 2.4 + soft(vec3(at * 2.1, time * 0.13 + 5.0)) * 0.8;
    float curtain = exp(-pow((fract(at.x * 0.24 + fold * 0.42 + time * 0.012) - 0.5) * 5.5, 2.0));
    float thread = 0.55 + 0.45 * soft(vec3(at.x * 9.0 + fold * 5.0, at.y * 0.6, time * 0.7));
    colour += tints[6] * curtain * thread * smoothstep(0.03, 0.3, rd.y) * smoothstep(1.0, 0.35, rd.y) * lights;
  }
  if (dive > 0.5) {
    // Inside a branch there is no ground: light in folds on every side
    float one = soft(rd * 2.6 + vec3(0.0, time * 0.1, 0.0)), two = soft(rd * 6.0 + vec3(time * 0.16, one * 3.0, 0.0));
    colour = mix(tints[1] * 0.4, tints[0] * 0.42, smoothstep(0.1, 1.0, one * 0.6 + two * 0.2 + 0.2 * rd.x));
    colour += tints[6] * (0.12 + 0.2 * lights) * one * two;
    // Far branches out of focus: soft lights in three sizes
    for (int i = 0; i < 3; i++) {
      vec3 v = rd * (5.0 + 4.0 * float(i)) + float(i) * 3.7;
      vec3 near = floor(v), at = fract(v) - 0.5;
      float chosen = chance(near.xy + near.z * 7.0);
      colour += (chosen > 0.85 ? tints[4] : tints[3]) * step(0.7, chosen) * smoothstep(0.4, 0.3, length(at)) * (0.1 + 0.16 * beat);
    }
  } else {
    // Hills far away
    float a = atan(rd.x, rd.z), ridge = 0.05 + 0.1 * soft(vec3(a * 3.0, 1.0, 2.0)) + 0.035 * soft(vec3(a * 11.0, 4.0, 2.0));
    float near = ridge - rd.y;
    colour = mix(colour, mix(tints[0], tints[1], 0.55) * (0.5 + 0.6 * smoothstep(0.02, 0.0, near)), smoothstep(-0.001, 0.002, near) * 0.8);
  }
  return colour;
}

vec3 normalAt(vec3 p, float e) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, e) + k.yyx * map(p + k.yyx * e, e) + k.yxy * map(p + k.yxy * e, e) + k.xxx * map(p + k.xxx * e, e) + 1e-9);
}

vec3 flameOf(float which) { return mix(tints[3], tints[4], clamp(step(0.5, fract(which * 0.37)) + burn, 0.0, 1.0)); }

// Marches a ray, and gathers on its way the light of the burning branches it passes
float march(vec3 ro, vec3 rd, float pixel, int most, float far, inout vec3 halo) {
  float t = 0.01;
  for (int i = 0; i < 150; i++) {
    if (i >= most || t > far) break;
    float e = t * pixel, d = map(ro + rd * t, e);
    if (d < e * 0.7) return t;
    float go = d * 0.8;
    halo += flameOf(kind) * go * exp(-iceFar * 14.0) * (0.05 * fire + 0.03 * burn) * (0.4 + beat) * exp(-t * 0.1);
    t += go;
  }
  // A ray that ran out of steps between two crystals met nothing
  return -1.0;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e, bool isFirst) {
  map(p, e);
  float thing = met, which = kind;
  vec3 at = own;
  float part = ownScale;
  float side = dot(n, sun), facing = clamp(dot(n, -rd), 0.0, 1.0), rim = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
  float lit = 1.0;
  if (isFirst && dive < 0.5) {
    float go = 0.05;
    for (int i = 0; i < 14; i++) {
      float h = map(p + n * 0.02 + sun * go, go * 0.02);
      lit = min(lit, 24.0 * solid / go);
      if (lit < 0.02 || go > 6.0) break;
      go += clamp(h, 0.05, 0.6);
    }
    lit = 0.25 + 0.75 * smoothstep(0.0, 1.0, lit);
  }
  vec3 light = tints[5] * lit;
  if (thing > 2.5 && thing < 3.5) {
    // Orange paper with folds
    float fold = 0.8 + 0.2 * step(0.0, sin(abs(at.x) * 9.0 + at.z * 4.0));
    vec3 paper = vec3(1.0, 0.36, 0.06) * fold;
    return paper * (light * (0.55 + 0.45 * abs(side)) * 1.1 + mix(tints[0], tints[1], 0.5) * 0.8 + 0.22);
  }
  if (thing > 1.5 && thing < 2.5) {
    vec3 hot = mix(tints[3], tints[4], smoothstep(0.2, 0.9, at.x * (0.5 + at.y)));
    vec3 ice = skyAt(reflect(rd, n), true) * (rim + 0.12) + tints[2] * (0.25 + 0.3 * max(side, 0.0)) * light;
    return ice + hot * (0.25 + 2.6 * at.y) * smoothstep(-0.1, 1.0, at.x);
  }
  // Ice: what is behind it, bent and dyed, what it mirrors, light that spreads in it, bubbles, and seams where it grew
  float sharp = smoothstep(0.05, 0.008, e / part);
  float bubble = smoothstep(0.72, 0.85, soft(at * vec3(190.0, 230.0, 190.0))) * sharp;
  if (dive > 0.5) light *= 0.55;
  float seam = smoothstep(0.012, 0.0, abs(at.y - 0.006)) * sharp;
  float rings = 0.5 + 0.5 * sin(at.x * 160.0) * sharp;
  vec3 behind = skyAt(refract(rd, n, 0.78), true);
  vec3 colour = mix(behind, behind * tints[2] * 1.5, 0.75) * 0.62;
  colour += tints[2] * light * (0.16 + 0.4 * max(side, 0.0) + 0.34 * pow(max(dot(rd, sun), 0.0), 3.0));
  colour += skyAt(reflect(rd, n), true) * rim * 1.1;
  colour += tints[5] * pow(max(dot(n, normalize(sun - rd)), 0.0), 90.0) * 2.6 * lit;
  colour += (bubble * 0.35 + seam * 0.3 + rings * 0.05) * mix(tints[2], vec3(1.0), 0.6) * light;
  if (thing > 3.5) colour = mix(colour, mix(tints[2], vec3(1.0), 0.5) * (0.35 + 0.5 * max(side, 0.0)) * light, 0.45);
  // The flame inside: tongues that climb from the root of each branch to its tip, and a front that runs out with every kick
  float tongue = soft(vec3(at.x * 7.0 - time * 2.6, at.y * 24.0, at.z * 24.0 + which * 3.0));
  float climb = smoothstep(0.85, 0.2, at.x + 0.6 * tongue - 0.35 * bass - 0.5 * burn);
  float body = exp(-pow(at.y * 26.0, 2.0)) * 0.75 + 0.25;
  float run = waveOn * exp(-pow((at.x - waveAt) * 5.0, 2.0));
  vec3 flame = dive > 0.5 ? mix(tints[3], tints[4], smoothstep(0.12, 0.6, at.x)) : flameOf(which);
  float strong = body * (climb * (0.3 + 1.1 * tongue) * fire * (0.35 + 1.0 * mid + 0.5 * beat) + 2.4 * run * fire + burn * (0.15 + 1.5 * tongue * tongue) * (0.6 + 0.6 * beat));
  if (thing > 3.5) strong *= 0.35;
  colour *= 1.0 - 0.6 * burn;
  colour += flame * strong * 0.85 + vec3(1.0, 0.85, 0.6) * strong * strong * 0.05;
  return colour * (1.0 + 0.25 * blaze);
}

// The lake: dark clear ice with cracks at two depths, snow blown over it, and all that stands on it in its mirror
float crackAt(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float one = 8.0, two = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), h = i + g;
    vec2 v = g + vec2(chance(h), chance(h + 57.0)) - f;
    float d = dot(v, v);
    if (d < one) { two = one; one = d; } else two = min(two, d);
  }
  return sqrt(two) - sqrt(one);
}

vec3 lakeAt(vec3 p, vec3 rd, float t, float pixel, inout vec3 halo) {
  float e = t * pixel / max(-rd.y, 0.05);
  vec3 b = p;
  b.x -= wayX(p.z);
  float drift = smoothstep(0.52, 0.72, soft(vec3(p.xz * vec2(0.55, 0.3), 3.0)) * 0.7 + soft(vec3(p.xz * vec2(2.2, 0.9), 8.0)) * 0.3);
  float fine = smoothstep(0.03, 0.004, e);
  vec3 n = normalize(vec3((soft(vec3(p.xz * 3.0, 1.0)) - 0.5) * 0.035, 1.0, (soft(vec3(p.xz * 3.0, 9.0)) - 0.5) * 0.035));
  vec3 r = reflect(rd, n);
  float rim = 0.12 + 0.88 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 4.0);
  vec3 lost = vec3(0.0), mirrored = skyAt(r, false);
  float far = march(p + vec3(0.0, 0.012, 0.0), r, pixel * 2.5, 80, 16.0, lost);
  if (far > 0.0) {
    vec3 q = p + r * far;
    float g = max((t + far) * pixel * 1.5, 1e-3);
    mirrored = mix(mirrored, shade(q, r, normalAt(q, g), g, false), exp(-far * 0.05));
  }
  mirrored += lost;
  vec2 below = p.xz + rd.xz / max(-rd.y, 0.12) * 0.12, deeper = p.xz + rd.xz / max(-rd.y, 0.12) * 0.4;
  float crack = smoothstep(0.03 + e, 0.0, crackAt(below * 0.8)) * fine, old = smoothstep(0.06 + e, 0.0, crackAt(deeper * 0.45 + 7.0)) * fine;
  vec3 ice = mix(tints[1] * 0.35, tints[2] * 0.3, 0.35 + 0.4 * soft(vec3(deeper * 0.8, 2.0)));
  ice += tints[2] * (0.4 * crack + 0.2 * old);
  // Fire under the ice, along the cracks, when a kick runs through
  float ring = length(b.xz - vec2(0.0, eyeZ + 1.0));
  ice += flameOf(floor(p.z * 0.25)) * crack * (0.4 * bass * fire + 3.0 * waveOn * exp(-pow((ring - waveAt * 7.0) * 0.6, 2.0)) + 1.8 * burn);
  if (nameZ > 0.0) {
    vec2 on = (vec2(b.x, p.z - nameZ) + rd.xz / max(-rd.y, 0.12) * 0.05) / vec2(1.7, 0.425) + 0.5;
    on.x = 1.0 - on.x;
    if (on.x > 0.0 && on.x < 1.0 && on.y > 0.0 && on.y < 1.0) ice += mix(tints[2], vec3(1.0), 0.5) * texture2D(named, on).r * 1.1;
  }
  vec3 colour = mix(ice, mirrored, rim * 0.92);
  float lit = 1.0, go = 0.06;
  for (int i = 0; i < 12; i++) {
    float h = map(p + vec3(0.0, 0.02, 0.0) + sun * go, go * 0.03);
    lit = min(lit, 24.0 * solid / go);
    if (lit < 0.03 || go > 7.0) break;
    go += clamp(h, 0.06, 0.9);
  }
  lit = 0.35 + 0.65 * smoothstep(0.0, 1.0, lit);
  float grain = mix(0.5, soft(p * vec3(70.0, 1.0, 45.0)), smoothstep(0.012, 0.002, e));
  vec3 powder = mix(tints[2], vec3(1.0), 0.45) * (tints[5] * lit * 0.55 + mix(tints[0], tints[1], 0.4) * 0.55) * (0.8 + 0.35 * grain);
  return mix(colour, powder, drift * 0.85 * (nameZ > 0.0 ? smoothstep(0.9, 1.6, abs(p.z - nameZ)) : 1.0));
}

void main() {
  // Each of the moments that are laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5;
  vec2 at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), halo = vec3(0.0);
  float most = dive > 0.5 ? 9.0 : 34.0;
  float lake = rd.y < -0.0005 && dive < 0.5 ? -eye.y / rd.y : 1e3;
  float t = march(eye, rd, pixel, 150, min(most, lake), halo);
  vec3 sky = skyAt(rd, false), haze = skyAt(normalize(vec3(rd.x, 0.24 * length(rd.xz), rd.z)), true) * 0.8;   // above the hills, or their outline would stand in it
  if (dive > 0.5) haze = sky;
  vec3 colour = sky;
  if (t > 0.0) {
    vec3 p = eye + rd * t, n = normalAt(p, max(t * pixel * 0.6, 2e-4));
    colour = mix(haze, shade(p, rd, n, t * pixel, true), exp(-t * (dive > 0.5 ? 0.16 : 0.045) - (dive > 0.5 ? 0.0 : t * t * 0.0012)));
  } else if (lake < 90.0) {
    colour = mix(haze, lakeAt(eye + rd * lake, rd, lake, pixel, halo), exp(-lake * 0.045 - lake * lake * 0.0012));
    t = lake;
  } else t = 40.0;
  colour += halo * 1.4;
  // Snow in the air: flakes in five depths, each depth a net of cells that sinks
  if (snow > 0.0) for (int i = 0; i < 5; i++) {
    float deep = 0.7 + 0.75 * float(i);
    if (deep > t) break;
    vec3 q = eye + rd * deep / max(dot(rd, turn * vec3(0.0, 0.0, 1.0)), 0.3);
    vec2 v = vec2(dot(q, turn * vec3(1.0, 0.0, 0.0)), q.y + time * (0.35 + 0.1 * float(i))) * 2.6 + float(i) * 7.3;
    vec2 cellAt = floor(v), inside = fract(v) - 0.5;
    float one = chance(cellAt + 3.0 * float(i));
    vec2 sway = vec2(sin(time * 0.8 + one * 40.0), one - 0.5) * 0.28;
    float wide = 0.018 + 0.02 * fract(one * 17.0);
    colour += step(0.72, one) * smoothstep(wide, wide * 0.35, length(inside - sway)) * snow * mix(tints[5], vec3(1.0), 0.4) * 0.55;
  }
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
