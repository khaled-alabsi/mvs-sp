// How the four dimensional stars of the effect `juliastar` are marched and lit: dead ones of grey pumice with cracks, living ones like silk with
// light in them, clouds of coloured gas with dust in front, shells of light as thin as lace, and a brass lens that makes what is behind it larger.
import {FORMS} from "./juliastar-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
export const SHELLS = 5;

export const FRAGMENT = `${FORMS}
uniform vec3 eye;
uniform mat3 turn;
uniform float lens, wake, blaze, alive, lastLit, novaOn, haze;
uniform vec3 sun;
uniform vec3 tints[7];                    // two gases, the dust, three fires of the stars, the strong light
uniform vec3 shellAt;
uniform float shells[${SHELLS}];
uniform sampler2D named;

float clouds(vec3 p) { return soft(p) * 0.5 + soft(p * 2.1 + 3.0) * 0.27 + soft(p * 4.3 + 7.0) * 0.15 + soft(p * 9.0) * 0.08; }

vec3 skyAt(vec3 rd, bool isRough) {
  vec3 at = rd * 1.7 + vec3(0.0, 0.0, eye.z * 0.012);
  float bent = clouds(at * 0.8 + 11.0);
  float one = clouds(at + bent * 1.4), two = clouds(at * 1.3 + vec3(7.0, 2.0, 5.0) - bent);
  // Mostly night, with one large cloud here and there, so that the stars in front of it stand out
  vec3 colour = tints[0] * (0.03 + 0.5 * smoothstep(0.46, 0.8, one)) + tints[1] * 0.45 * smoothstep(0.5, 0.8, two);
  colour += mix(tints[0], tints[1], two) * pow(smoothstep(0.58, 0.85, one * 0.6 + two * 0.5), 2.0) * (0.4 + 0.4 * mid);
  // Lanes of dust
  float lane = clouds(at * 1.4 + vec3(3.0, 9.0, 1.0) + bent);
  colour = mix(colour, tints[2] * 0.06, 0.8 * smoothstep(0.5, 0.68, lane));
  colour += tints[6] * (0.12 * pow(max(dot(rd, sun), 0.0), 12.0) + 0.6 * pow(max(dot(rd, sun), 0.0), 260.0));
  if (!isRough) {
    vec3 v = rd * 70.0, cellAt = floor(v), in_ = fract(v) - 0.5;
    float chosen = chance(cellAt.xy + cellAt.z * 13.0);
    colour += step(0.93, chosen) * smoothstep(0.16 + 0.1 * fract(chosen * 77.0), 0.02, length(in_)) * mix(tints[6], vec3(1.0), 0.5) * (0.6 + 0.5 * high);
  }
  return colour;
}

vec3 normalAt(vec3 p, float e) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, e) + k.yyx * map(p + k.yyx * e, e) + k.yxy * map(p + k.yxy * e, e) + k.xxx * map(p + k.xxx * e, e) + 1e-9);
}

vec3 fireOf(float number) {
  float which = fract(number * 0.381966 + 0.13);
  return which < 0.4 ? tints[3] : which < 0.72 ? tints[4] : tints[5];
}

// How much a star burns: the one the beat just reached burns most, the others sink back
float burning(float number) {
  float since = lastLit - number;
  float lit = since >= 0.0 && since < 1.0 ? 1.0 - since * 0.4 : 0.6 * exp(-abs(since) * 0.4);
  float hop = 0.5 + 0.5 * sin(number * 2.4 + time * 1.9);
  if (soloOn > 0.0 && fract(number) > 0.4) return 0.55 + 0.6 * beat + 0.8 * novaOn;
  return clamp(max(lit * (0.5 + 0.8 * beat), alive * (0.35 + 0.35 * hop + 0.5 * beat * hop)), 0.0, 1.5);
}

float march(vec3 ro, vec3 rd, float from, float pixel, int most, float far, inout vec3 halo) {
  float t = from;
  for (int i = 0; i < 140; i++) {
    if (i >= most || t > far) break;
    float e = t * pixel, d = map(ro + rd * t, e);
    if (d < e * 0.7) return t;
    float go = d * 0.85;
    halo += fireOf(starNumber) * go * exp(-starFar * 3.2) * burning(starNumber) * 0.045 * exp(-t * 0.05);
    t += go;
  }
  return -1.0;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e, bool isFirst) {
  map(p, e);
  float thing = met, number = starNumber;
  vec3 at = own;
  vec4 went = trap;
  float side = dot(n, sun), facing = clamp(dot(n, -rd), 0.0, 1.0), rim = pow(1.0 - facing, 3.0);
  if (thing > 1.5 && thing < 2.5) return mix(tints[3], tints[4], at.x) * (0.45 + 1.3 * at.y) + vec3(0.1) * (1.0 - at.x);
  float open_ = 0.0;
  for (int i = 1; i <= 3; i++) { float h = 0.06 * float(i * i); open_ += clamp(map(p + n * h, h * 0.3) / h, 0.0, 1.0) / 3.0; }
  float lit = 1.0;
  if (isFirst) {
    float go = 0.04 + e * 2.0;
    for (int i = 0; i < 18; i++) {
      map(p + n * 0.01 + sun * go, go * 0.03);
      lit = min(lit, 14.0 * starFar / go);
      if (lit < 0.02 || go > 5.0) break;
      go += clamp(starFar, 0.03, 0.5);
    }
    lit = smoothstep(0.0, 1.0, lit);
  }
  vec3 around = skyAt(n, true), mirrored = skyAt(reflect(rd, n), true);
  vec3 halfway = normalize(sun - rd);
  if (thing > 2.5) {
    // Old brass with fine cuts, and the name on the plate
    float cut = thing < 3.5 ? smoothstep(0.75, 1.0, sin(at.z * 90.0)) * step(1.07, at.x) : 0.0;
    vec3 brass = mix(vec3(0.95, 0.6, 0.22), vec3(0.4, 0.2, 0.07), 0.6 * soft(p * 40.0) + 0.4 * cut);
    vec3 colour = brass * (mirrored * 1.1 + around * 0.4 + tints[6] * (0.5 * max(side, 0.0) * lit + 2.0 * pow(max(dot(n, halfway), 0.0), 50.0)) + 0.08);
    if (thing > 3.5) {
      vec2 on = vec2(0.5 - at.x / 1.1, at.y / 0.275 + 0.5);
      float letter = at.z < 0.0 && on.x > 0.0 && on.x < 1.0 && on.y > 0.0 && on.y < 1.0 ? texture2D(named, on).r : 0.0;
      colour = mix(colour, vec3(1.0, 0.92, 0.75) * 1.1, letter);
    }
    return colour;
  }
  vec3 fire = fireOf(number), second = fireOf(number + 1.0);
  float burn_ = burning(number), sharp = smoothstep(0.03, 0.004, e);
  float one = clamp(sqrt(went.w) * 1.25, 0.0, 1.0), two = clamp(went.y * 2.6, 0.0, 1.0), three = clamp(went.z * 2.6, 0.0, 1.0);
  // Dead: grey pumice, pitted. Alive: silk in two colours that runs along the folds
  float pits = smoothstep(0.42, 0.62, soft(at * 26.0)) * 0.5 + 0.5 * soft(at * 60.0);
  vec3 dead = mix(vec3(0.34, 0.33, 0.36), vec3(0.62, 0.58, 0.56), one) * (0.55 + 0.6 * mix(0.5, pits, sharp));
  vec3 silk = mix(fire, second, smoothstep(0.15, 0.85, two)) * (0.5 + 0.6 * one);
  silk = mix(silk, vec3(1.0, 0.95, 0.9), 0.4 * smoothstep(0.75, 0.2, three) * one);
  float much = clamp(burn_ * 1.1, 0.0, 1.0);
  vec3 base = mix(dead, silk, 0.25 + 0.75 * much);
  // One strong light from the side, and folds that sink into the dark
  float deep = open_ * open_;
  vec3 colour = base * tints[6] * max(side, 0.0) * lit * 1.55 * (0.35 + 0.65 * deep);
  colour += base * (around * 1.3 + tints[0] * 0.07 + 0.015) * deep;
  colour += mirrored * (0.05 + 0.9 * rim) * (0.3 + 0.7 * much) * deep;
  colour += tints[6] * pow(max(dot(n, halfway), 0.0), 60.0) * (0.2 + 0.9 * much) * lit;
  // Light in it: cracks, folds that glow, and an edge that lets it through
  float crack = smoothstep(0.07, 0.0, abs(soft(at * 5.0 + soft(at * 11.0) * 0.6) - 0.5)) * mix(0.5, 1.0, sharp);
  float fold = smoothstep(0.16, 0.0, went.x) * 0.8 + smoothstep(0.25, 0.02, sqrt(went.w)) * 1.4;
  colour += fire * (crack * (0.12 + 0.75 * burn_) + (1.0 - deep) * fold * burn_ * 1.3) * (1.0 - 0.4 * rim);
  colour += mix(fire, second, 0.5) * rim * burn_ * 0.55;
  return colour * (1.0 + 0.3 * blaze);
}

vec3 lookAlong(vec3 ro, vec3 rd, float from, float pixel, inout vec3 halo, out float t) {
  t = march(ro, rd, from, pixel, 140, 60.0, halo);
  vec3 sky = skyAt(rd, false);
  if (t < 0.0) { t = 60.0; return sky; }
  vec3 p = ro + rd * t, n = normalAt(p, max(t * pixel * 0.7, 3e-4));
  return mix(skyAt(rd, true), shade(p, rd, n, t * pixel, true), exp(-t * haze - t * t * 0.0009));
}

void main() {
  // Each of the moments that are laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5;
  vec2 at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y, t, glass = 0.0, edge = 0.0;
  vec3 ro = eye, rd = normalize(turn * vec3(at * lens, 1.0)), halo = vec3(0.0);
  float from = 0.01;
  if (lensWide > 0.0) {
    // Through the lens the ray is bent towards its middle, so what lies behind stands there larger
    float away = dot(lensAt - eye, lensFace) / dot(rd, lensFace);
    vec3 v = eye + rd * away - lensAt;
    float r = length(v) / lensWide;
    if (away > 0.0 && r < 0.97) {
      glass = 1.0;
      edge = smoothstep(0.6, 0.97, r);
      ro = eye + rd * away + lensFace * 0.12 * lensWide;
      rd = normalize(rd - v / lensWide * (0.16 + 0.12 * r * r) * 1.35);
      pixel *= 0.7;
    }
  }
  vec3 colour = lookAlong(ro, rd, from, pixel, halo, t);
  colour += halo;
  // Shells of light round the star that burst: a net as fine as lace, thickest where the eye looks along it
  if (novaOn > 0.0) for (int i = 0; i < ${SHELLS}; i++) {
    float wide = shells[i];
    if (wide <= 0.0) continue;
    vec3 v = ro - shellAt;
    float b = dot(v, rd), h = b * b - dot(v, v) + wide * wide;
    if (h < 0.0) continue;
    h = sqrt(h);
    for (int k = 0; k < 2; k++) {
      float away = k == 0 ? -b - h : -b + h;
      if (away < 0.02 || away > t) continue;
      vec3 n = (v + rd * away) / wide;
      float net = clouds(n * 5.0 + float(i) * 3.0), thread = smoothstep(0.05, 0.0, abs(net - 0.5)) + 0.6 * smoothstep(0.03, 0.0, abs(soft(n * 16.0 + float(i)) - 0.5));
      float along = 1.0 / max(abs(dot(n, rd)), 0.22);
      vec3 fire = i == 0 || i == 3 ? tints[3] : i == 1 || i == 4 ? tints[4] : tints[5];
      colour += fire * (thread * 0.42 + 0.045) * along * novaOn * exp(-wide * 0.09) * smoothstep(0.02, 0.7, away);
    }
  }
  colour = mix(colour, colour * vec3(1.05, 0.98, 0.86) + tints[6] * 0.05, glass);
  colour += edge * edge * mix(tints[0], tints[1], 0.5 + 0.5 * at.y) * 0.5;
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
