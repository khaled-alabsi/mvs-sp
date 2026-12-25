// How the endless rose of the effect `velvetrose` is marched and lit: velvet that is dark where one looks straight at it and shines along its folds,
// a thread of gold round each petal, warm light from the heart, petals that turn to gold, and mist from a perfume bottle.
import {FORMS} from "./velvetrose-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 eye;
uniform mat3 turn;
uniform float lens, wake, blaze, gilded, heart, puff, puffAge;
uniform vec3 sun, against;
uniform vec3 tints[7];                    // the inner face, the outer face, the edge, the light of the heart, the strong light, the second light, the night
uniform sampler2D named;

// Lamps far out of focus in a dark warm room: what one sees past the petals, and what the gold mirrors
vec3 roomAt(vec3 rd, bool isRough) {
  vec3 colour = tints[6] * (0.5 + 0.5 * rd.y) + tints[5] * 0.05 * smoothstep(-0.4, 1.0, rd.x);
  colour += tints[4] * (0.16 * pow(max(dot(rd, sun), 0.0), 5.0) + 0.8 * pow(max(dot(rd, sun), 0.0), 60.0));
  colour += tints[5] * 0.5 * pow(max(dot(rd, against), 0.0), 24.0);
  if (!isRough) {
    for (int layer = 0; layer < 2; layer++) {
      float much = layer == 0 ? 5.0 : 9.0;
      vec2 at = vec2(atan(rd.y, rd.x) * much / 3.14159, rd.z * much * 0.33 + time * 0.03), id = floor(at), in_ = fract(at) - 0.5;
      id.x = mod(id.x + 2.0 * much, 2.0 * much);
      float one = chance2(id + float(layer) * 31.0);
      in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.5;
      float wide = 0.1 + 0.14 * fract(one * 7.0), disc = smoothstep(wide, wide * 0.8, length(in_)) * (0.6 + 0.4 * smoothstep(wide * 0.6, wide, length(in_)));
      colour += step(0.45, one) * disc * mix(tints[3], one > 0.75 ? tints[5] : tints[4], 0.6) * (0.1 + 0.14 * beat * step(0.7, fract(one * 9.0)));
    }
  }
  return colour;
}

vec3 normalAt(vec3 p, float e) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e) + 1e-9);
}

// Gold dust in the air of the rose; it moves outwards with the rings
vec3 dustAt(vec3 p, float go) {
  float far = max(length(p), 1e-4);
  vec3 at = vec3((log(far) - flow * 1.15) * 5.0, (atan(p.y, p.x) - spin * 1.3) * 5.09296, acos(clamp(p.z / far, -1.0, 1.0)) * 7.0), id = floor(at);
  float one = chance2(id.xy + id.z * 13.0);
  if (one < 0.8) return vec3(0.0);
  vec3 in_ = (fract(at) - 0.5 - 0.3 * sin(vec3(one * 40.0, one * 70.0, one * 90.0) + time)) * 0.2;
  float shine = 0.5 + 0.5 * sin(time * (3.0 + 5.0 * fract(one * 50.0)) + one * 100.0);
  return tints[3] * shine * min(go, 0.12 * far) / far * 0.00055 / (dot(in_, in_) + 0.00012);
}

float march(vec3 ro, vec3 rd, float pixel, inout vec3 halo) {
  float t = 0.02;
  for (int i = 0; i < 130; i++) {
    vec3 p = ro + rd * t;
    float d = map(p);
    if (d < t * pixel * 0.6) return t;
    if (dot(p, p) > 90.0) return -1.0;
    if (met > 1.5 && met < 2.5) halo += mix(tints[3], tints[4], own.x) * own.y * own.y * own.x * min(d, 0.03) * exp(-d * 60.0 / max(length(p), 0.05)) * 0.3;
    halo += dustAt(p, d) * (0.35 + 1.0 * high) * smoothstep(0.5, 1.0, t / length(ro));
    t += d;
  }
  // Out of steps: far down in the heart that is a petal too small to see, elsewhere the edge of one
  return length(ro + rd * t) < 0.12 ? t : -1.0;
}

vec3 metal(vec3 base, vec3 n, vec3 rd, float open_, float lit, float rough) {
  vec3 mirrored = roomAt(reflect(rd, n), rough > 0.5), halfway = normalize(sun - rd);
  float facing = clamp(dot(n, -rd), 0.0, 1.0);
  vec3 colour = base * (mirrored * 2.2 + tints[4] * (0.55 * max(dot(n, sun), 0.0) * lit + 1.6 * lit * pow(max(dot(n, halfway), 0.0), mix(90.0, 14.0, rough))) + tints[5] * 0.5 * max(dot(n, against), 0.0) + 0.05);
  return colour * (0.35 + 0.65 * open_) + base * tints[4] * pow(1.0 - facing, 4.0) * 0.6 * open_;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e) {
  map(p);
  float thing = met, number = ring, face = side, far = length(p);
  vec3 at = own;
  float measure = thing > 3.5 ? bottleWide * 0.5 : far;
  withoutBottle = thing < 3.5;
  // Which face of a thin petal it is, asked a little before the petal, since a point inside it may lie nearer to the other face
  if (thing < 1.5) { map(p + n * 0.014 * far); if (met < 1.5) face = side; }
  float open_ = 0.0;
  for (int i = 1; i <= 3; i++) { float h = 0.035 * float(i * i) * measure; open_ += clamp(map(p + n * h) / h, 0.0, 1.0) / 3.0; }
  open_ = clamp(open_ * 1.45, 0.0, 1.0);
  // Each pixel and moment starts at another place, so the steps of the shadow leave no rings
  float lit = 1.0, go = (0.02 + 0.05 * chance2(gl_FragCoord.xy + fract(time * 7.3) * 91.0)) * measure;
  for (int i = 0; i < 16; i++) {
    float d = map(p + n * 0.012 * measure + sun * go);
    lit = min(lit, 9.0 * d / go);
    if (lit < 0.03 || go > 1.6 * measure) break;
    go += clamp(d, 0.03 * measure, 0.3 * measure);
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  float facing = clamp(dot(n, -rd), 0.0, 1.0), key = max(dot(n, sun), 0.0), second = max(dot(n, against), 0.0);
  vec3 halfway = normalize(sun - rd);
  float isGold = smoothstep(0.06, -0.06, log(max(far, 1e-4)) - gilded);
  vec3 gold = vec3(1.0, 0.62, 0.2);

  if (thing > 1.5 && thing < 2.5) return metal(gold, n, rd, open_, lit, 0.2) + mix(tints[3], gold, 0.4) * (0.05 + 0.75 * at.y * at.x * at.x * at.x);
  if (thing > 2.5 && thing < 3.5) return mix(tints[1] * 0.07, gold * 0.12, isGold) * (0.2 + key * lit) * open_ + tints[3] * tints[1] * heart * 0.1;
  if (thing > 3.5 && thing < 4.5) {
    float letter = 0.0;
    vec2 on = vec2(at.x / 0.62 + 0.5, at.y / 0.155 + 0.5);
    if (at.z > 0.15 && on.x > 0.0 && on.x < 1.0 && on.y > 0.0 && on.y < 1.0) letter = texture2D(named, on).r;
    vec3 brass = mix(gold * vec3(0.95, 1.0, 1.1), vec3(0.45, 0.24, 0.09), 0.5 * soft(at * 30.0));
    return mix(metal(brass, n, rd, open_, lit, 0.3), vec3(0.05, 0.02, 0.03), letter);
  }
  if (thing > 4.5 && thing < 5.5) {
    // Enamel in two colours with thin gold rays, under a clear coat
    float a = atan(at.y, at.x), r = length(at.xy), ray = smoothstep(0.1, 0.02, abs(fract(a * 16.0 / 6.2831853) - 0.5) * r * 2.4) * smoothstep(0.12, 0.2, r);
    vec3 base = mix(tints[1] * 0.8, tints[0], smoothstep(0.1, 0.45, r)) * (0.8 + 0.4 * soft(at * 14.0));
    vec3 colour = base * (tints[4] * key * lit * 1.3 + tints[5] * second * 0.8 + 0.18) * (0.4 + 0.6 * open_);
    colour = mix(colour, metal(gold, n, rd, open_, lit, 0.3), ray);
    return colour + roomAt(reflect(rd, n), false) * (0.12 + 0.9 * pow(1.0 - facing, 4.0)) + tints[4] * lit * pow(max(dot(n, halfway), 0.0), 120.0) * 1.4;
  }

  // Velvet. Short hairs stand on it: from the front one looks between them into the dark, along the fold their tips shine
  vec3 grain = thing > 5.5 ? at * 60.0 : vec3(at.x * 26.0, at.y * 40.0, number * 3.0);
  float close_ = smoothstep(0.02, 0.003, e / measure), hairs = mix(0.5, soft(grain) * 0.6 + soft(grain * 2.7) * 0.4, close_);
  float crushed = thing > 5.5 ? 0.5 : soft(vec3(at.x * 2.6, at.y * 3.4, number * 5.0));
  float one = fract(number * 2.0);
  vec3 inner = mix(tints[0], tints[1], 0.35 * one), outer = mix(tints[1], tints[0], 0.25 * fract(one * 5.0));
  vec3 base = (thing > 5.5 ? tints[1] : face > 0.0 ? inner : outer) * (0.62 + 0.55 * hairs) * (0.72 + 0.5 * crushed);
  // Veins that branch from the root to the edge
  float vein = thing > 5.5 ? 0.0 : smoothstep(0.1, 0.0, abs(sin(at.x * (9.0 - 4.0 * at.y) + 0.5 * sin(at.y * 9.0)))) * smoothstep(0.9, 0.2, at.y) * close_;
  base *= 1.0 - 0.35 * vein;
  float edge = pow(1.0 - facing, 2.4), sheen = edge * (0.55 + 0.9 * hairs) + 0.22 * pow(max(1.0 - abs(dot(n, halfway)), 0.0), 3.0) * crushed;
  float root = thing > 5.5 ? 1.0 : smoothstep(0.0, 0.55, at.y);
  float deep = open_ * open_;
  vec3 colour = base * (tints[4] * key * lit * 1.15 * (0.25 + 0.75 * key) + tints[5] * second * 0.8 * open_ + (tints[6] * 0.9 + 0.02) * deep) * mix(0.18, 1.0, root * open_);
  colour += sheen * (tints[4] * (0.12 + 0.88 * lit) * 0.7 + tints[5] * second * 0.9) * mix(base * 2.6, vec3(0.5), 0.12) * (0.1 + 0.9 * deep);
  if (thing < 1.5) {
    // Light from the heart comes up between the petals and through the thin part of each
    float through = max(dot(-n, normalize(-p)) * 0.5 + 0.5, 0.0);
    colour += tints[3] * base * heart * (1.0 - root) * 1.9 + tints[3] * base * heart * through * smoothstep(0.9, 0.3, at.y) * 0.45;
    float rim = smoothstep(0.0095, 0.004, at.z), glint = 0.5 + 0.5 * sin(at.x * 7.0 + number * 9.0 + time * 1.4);
    colour = mix(colour, metal(mix(gold, tints[2], 0.3) * 0.85, n, rd, open_, lit, 0.3) * (0.45 + 0.8 * glint) + tints[2] * glint * glint * (0.5 * high + 0.35 * beat) * open_, rim);
    if (isGold > 0.0) {
      vec3 hammered = normalize(n + 0.16 * (vec3(soft(grain * 0.35), soft(grain * 0.35 + 7.0), soft(grain * 0.35 + 13.0)) - 0.5));
      vec3 poured = metal(mix(gold, vec3(1.0, 0.8, 0.5), 0.4 * crushed), hammered, rd, open_, lit, 0.25) * mix(0.3, 1.0, deep) + gold * tints[3] * heart * (1.0 - root) * 0.45;
      poured += tints[3] * 2.2 * smoothstep(0.16, 0.0, abs(log(max(far, 1e-4)) - gilded));
      colour = mix(colour, poured, isGold);
    }
  }
  return colour * mix(1.55, 1.0, isGold) * (1.0 + 0.35 * blaze);
}

// Mist blown out of the bottle's nozzle: a cone of fine drops that spreads, curls and thins
vec3 mistAlong(vec3 ro, vec3 rd, float t) {
  vec3 from = bottleTurn * (ro - bottleAt) / bottleWide, way = bottleTurn * rd / bottleWide;
  float middle = max(dot(vec3(-1.4, 0.8, 0.0) - from, way) / dot(way, way), 0.0), half_ = 2.0 * bottleWide, sum = 0.0;
  for (int i = 0; i < 18; i++) {
    float s = middle + (float(i) + 0.5 - 9.0) / 9.0 * half_;
    if (s < 0.02 || s > t) continue;
    vec3 q = from + way * s - vec3(-0.28, 0.68, 0.0);
    float along = -q.x, reach = 3.2 * (1.0 - exp(-puffAge * 2.6));
    if (along < 0.0 || along > reach) continue;
    float wide = 0.03 + 0.3 * along + 0.1 * along * puffAge, r = length(q.yz - vec2(0.09 * along * along, 0.0)) / wide;
    float curls = soft(vec3(q.x * 3.0 + puffAge * 3.5, q.yz * 3.0 + puffAge * 0.6)) * 0.65 + soft(vec3(q.x * 7.0 + puffAge * 5.0, q.yz * 7.0)) * 0.35;
    sum += exp(-r * r * 1.6) * smoothstep(0.28, 0.72, curls) * smoothstep(reach, reach * 0.55, along) / (0.35 + along * 1.4);
  }
  return mix(tints[3], tints[4], 0.45) * sum * puff * 0.5;
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), halo = vec3(0.0), colour;
  float t = march(eye, rd, pixel, halo);
  if (t < 0.0) { colour = roomAt(rd, false); t = 30.0; }
  else {
    vec3 p = eye + rd * t;
    colour = shade(p, rd, normalAt(p, max(t * pixel * 0.6, 2e-4)), t * pixel);
    // Far down, where the petals become too small, only the light of the heart is left
    float deep = smoothstep(0.13, 0.012, length(p));
    colour = mix(colour, tints[3] * (0.25 + 0.7 * heart), deep);
  }
  float toHeart = length(cross(rd, -eye)) / length(eye), before = step(0.0, dot(rd, -eye));
  colour += tints[3] * before * heart * (0.16 * exp(-toHeart * 8.0) + 0.03 * exp(-toHeart * 2.6));
  colour += halo;
  if (bottleWide > 0.0 && puff > 0.0) colour += mistAlong(eye, rd, t);
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
