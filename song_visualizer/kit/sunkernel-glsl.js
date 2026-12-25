// How the suns in suns of the effect `sunkernel` are marched and lit. There is one lamp, the light in the middle of all shells: what the eye sees of a
// sun ahead is its dark side with light breaking through the lace, and the shell round the eye carries the shadow of that lace. Mist makes the light's
// ways visible. The glass is dark, its skin has the sliding colours of oil, and thin veins in its folds glow with the song.
import {FORMS} from "./sunkernel-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 eye;
uniform mat3 turn;
uniform float lens, wake, blaze, flare, far_, waveAt, waveOn, hue;
uniform vec3 tints[4];                    // the night, the light in the middle, the veins, the second light
uniform sampler2D named;

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}

// The colours of a skin as thin as oil on water: they change with the angle one looks at it, and wander
vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.29, 0.61) + thickness + hue));
  return film * film * 1.2 + 0.02;
}

float march(vec3 ro, vec3 rd, float pixel) {
  float t = 0.01;
  for (int i = 0; i < 150; i++) {
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.75) return t;
    t += min(d, 0.12 * far_);
    if (t > far_) return -1.0;
  }
  return t;
}

// A wave of light that runs out from the middle on each kick, over everything in its way
float waveOf(float r) { return waveOn * exp(-pow((log(max(r, 1e-4)) - waveAt) * 3.2, 2.0)); }

vec3 shade(vec3 p, vec3 rd, vec3 n, float e) {
  map(p, e);
  float thing = met, r = length(p);
  vec3 at = own, inward = -p / max(r, 1e-5);
  float facing = clamp(dot(n, -rd), 0.0, 1.0), wave = waveOf(r);
  if (thing > 3.5) {
    vec2 on = vec2(at.x / 1.6 + 0.5, at.y / 0.4 + 0.5);
    float letter = on.x > 0.0 && on.x < 1.0 && on.y > 0.0 && on.y < 1.0 ? texture2D(named, on).r : 0.0;
    return filmOf(0.5 * facing + at.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
  }
  if (thing > 2.5) {
    float boil = soft(p / r * 5.0 + time * 0.5) * 0.6 + soft(p / r * 13.0 - time * 0.8) * 0.4;
    return tints[1] * (1.5 + 2.2 * boil + 0.8 * beat) + vec3(0.7, 0.65, 0.6) * boil * boil;
  }
  if (thing > 1.5) return filmOf(at.x * 0.6) * 0.15 + mix(tints[2], tints[1], at.x) * (0.25 + 2.4 * at.y * at.x) + tints[1] * 0.25 * pow(1.0 - facing, 3.0);

  float mine = wideOf(int(at.z + 0.5)), open_ = 0.0;
  for (int i = 1; i <= 4; i++) { float h = mine * 0.008 * exp2(float(i) * 1.1); open_ += clamp(map(p + n * h, e) / (h * 0.6), 0.0, 1.0) / 4.0; }
  // The lamp stands in the middle: it reaches what looks inward, through the holes of the shells before it
  float key = max(dot(n, inward), 0.0), lit = key > 0.01 ? lightAt(p) : 0.0;
  vec3 sheen = reflect(rd, n);
  float deep = sqrt(clamp(at.x, 0.0, 1.0)), glint = pow(max(dot(sheen, inward), 0.0), 40.0);
  vec3 film = filmOf(0.8 * (1.0 - facing) + 0.7 * deep + 0.35 * soft(p / mine * 3.0 + time * 0.1) + (at.z + first) * 0.13);
  // Its wide plates are no smooth paint: fine rings and cells lie in them, and banks of deep shadow wander over all of it
  vec3 cell = p / mine;
  float grain = soft(cell * 9.0) * 0.5 + soft(cell * 23.0) * 0.3 + soft(cell * 57.0) * 0.2 * smoothstep(0.02, 0.004, e / mine);
  float rings = 0.5 + 0.5 * sin(46.0 * (deep + 0.35 * grain)), close_ = smoothstep(0.012, 0.003, e / mine);
  float veil = smoothstep(0.32, 0.68, soft(cell * 1.7 + vec3(0.0, 0.0, first + at.z) - time * 0.09));
  film *= mix(1.0, 0.35 + 0.9 * grain, 0.8) * mix(1.0, 0.45 + 0.75 * rings, close_ * smoothstep(0.1, 0.4, deep)) * mix(0.16, 1.1, veil);
  film = mix(film, film * (0.35 + tints[1] + tints[3] * 0.6), 0.45);
  n = normalize(n + 0.5 * (grain - 0.5) * vec3(sin(cell.y * 40.0), sin(cell.z * 40.0), sin(cell.x * 40.0)) * close_);
  vec3 colour = film * (0.2 + 0.4 * deep) * tints[1] * key * lit * 3.4 * open_;
  colour += (film * 0.6 + 0.4) * tints[1] * glint * lit * 1.8;
  // Seen from outside it is dark glass: the lamp shines through where it is thin, at its edge the oil shows its colours
  float through = pow(max(dot(rd, inward), 0.0), 3.0) * (1.0 - key);
  colour += film * mix(tints[1], tints[3], 0.35) * through * (0.05 + 0.3 * (1.0 - deep)) * (0.4 + 0.6 * open_);
  colour += film * pow(1.0 - facing, 3.0) * (tints[3] * 0.6 + tints[0] * 1.5 + 0.04) * open_;
  colour += film * (tints[3] * 0.05 + tints[0] * 0.5 + 0.015) * open_ * open_;
  // Near the eye a small second light, so the way through a shell is felt as a place
  float near = length(p - eye) / length(eye);
  colour += film * tints[3] * facing * open_ * 0.35 / (0.35 + near * near * 5.0);
  // The veins run where a fold is folded again; a kick's wave lights all of them on its way out
  float vein = smoothstep(0.09, 0.0, at.y) * smoothstep(0.02, 0.3, at.x), pore = smoothstep(0.1, 0.02, at.x);
  // The small lights boil too, dark skin tears over them
  float boil = soft(cell * 34.0 + time * 0.7) * 0.6 + soft(cell * 80.0 - time * 1.1) * 0.4;
  pore *= mix(0.55, 0.08 + 1.5 * smoothstep(0.35, 0.75, boil), close_);
  vec3 glow = mix(tints[2], tints[1], 0.5 + 0.5 * sin(6.0 * r / mine + time * 0.5));
  colour += glow * vein * (0.12 + 0.7 * mid + 2.6 * wave) + tints[2] * pore * (0.12 + 0.9 * high + 1.6 * wave);
  colour += glow * (1.0 - open_) * (1.0 - open_) * (0.06 + 0.6 * bass * bass + 1.3 * wave);
  return colour * (1.0 + 0.4 * blaze);
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y, r0 = length(eye);
  vec3 rd = normalize(turn * vec3(at * lens, 1.0));
  float t = march(eye, rd, pixel), end = t > 0.0 ? t : far_;
  vec3 mist = tints[0] * (0.7 + 0.5 * soft(rd * 3.0 + time * 0.06)), colour = mist;
  if (t > 0.0) {
    vec3 p = eye + rd * t;
    colour = shade(p, rd, normalAt(p, max(t * pixel * 0.6, 1e-4), t * pixel), t * pixel);
    colour = mix(colour, mist, 1.0 - exp(-pow(t / r0 / 3.6, 2.0)));
  }
  // The light's ways through the mist. The steps lie close where the ray passes the middle, for there the light is strong
  float shift = chance2(gl_FragCoord.xy + fract(time * 7.3) * 91.0), closest = -dot(eye, rd), off2 = max(length(eye + rd * closest), 0.012 * r0);
  float from = atan(-closest / off2), to = atan((min(end, closest + 3.0 * r0) - closest) / off2);
  vec3 ways = vec3(0.0);
  for (int i = 0; i < 14; i++) {
    float a = mix(from, to, (float(i) + shift) / 14.0), go = closest + off2 * tan(a);
    if (go < 0.0 || go > end) continue;
    vec3 p = eye + rd * go;
    float r = length(p), bank = soft(p / max(r, 1e-4) * 4.0 + vec3(0.0, 0.0, log(max(r, 1e-4)) * 2.0 + time * 0.25));
    ways += mix(tints[1], tints[3], smoothstep(0.1, 0.9, r / r0)) * lightAt(p) * (0.35 + 0.9 * bank) * (1.0 + 3.0 * waveOf(r) + 1.6 * flare);
  }
  // Even over all sizes: the light falls with the distance as fast as the way in the mist grows
  colour += ways / 14.0 * max(to - from, 0.0) * 0.11 * (0.8 + 0.5 * beat) * min(r0 / off2, 5.0) * 0.45;
  // The flare: tongues of fire that stand out from the sun ahead and run past the eye
  if (flare > 0.0) {
    float ring = off2 / (0.4714 * r0), a = dot(normalize(eye + rd * closest), vec3(7.0, 5.0, 3.0));
    float tongue = soft(vec3(a * 1.6, log(ring) * 2.5 - time * 3.2, time * 0.4)) * 0.6 + soft(vec3(a * 4.0, log(ring) * 6.0 - time * 6.0, time)) * 0.4;
    float isOpen = closest > 0.0 && closest < end + 0.3 * r0 ? 1.0 : 0.0;
    colour += mix(tints[2], tints[1], tongue) * smoothstep(0.42, 0.8, tongue) * flare * isOpen * smoothstep(0.7, 1.1, ring) * exp(-max(ring - 1.0, 0.0) * 0.9) * 0.62;
  }
  // Sparks that come up from the light
  for (int i = 0; i < 3; i++) {
    float layer = float(i), run = fract(time * 0.13 + layer / 3.0), near = mix(7.0, 0.5, run);
    vec2 cell = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.13 + layer / 3.0) * 5.0, id = floor(cell), in_ = fract(cell) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.76, one) * tints[1] * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.2 + high) * 0.0009 / (dot(in_, in_) + 0.0009);
  }
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
