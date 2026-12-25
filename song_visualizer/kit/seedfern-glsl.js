// How the pods in spirals of the effect `seedfern` are marched and lit. The light sits in the middle, where the spirals end, and in the pods themselves:
// each glows from inside with one band of the song, through a dark wet skin in the sliding colours of a beetle's wing. A strong light from one side gives
// them their shadows, and mist hides what is still to come.
import {FORMS} from "./seedfern-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 eye, sun;
uniform mat3 turn;
uniform float lens, wake, blaze, lantern, waveAt, waveOn, hue;
uniform vec3 tints[4];                    // the night, the light in the middle, the strong light, the light in the pods
uniform sampler2D named;

const float FAR = 6.0;

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}

// The colours of a beetle's wing: they change with the angle one looks at it, and wander
vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.02, 0.3, 0.66) + thickness + hue));
  return film * film * 1.15 + 0.02;
}

float march(vec3 ro, vec3 rd, float pixel, inout vec3 halo) {
  float t = 0.01;
  for (int i = 0; i < 170; i++) {
    vec3 p = ro + rd * t;
    float d = map(p, t * pixel);
    if (d < t * pixel * 0.7) return t;
    // The tips shine into the air round them
    if (met < 1.5) halo += tints[3] * bands[int(mod(own.x, ${64}.0))] * exp(-own.y * 9.0) * min(d, 0.05) * 0.4;
    t += min(d, 0.35);
    if (t > FAR) return -1.0;
  }
  return t;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e) {
  map(p, e);
  float thing = met, r = length(p);
  vec3 at = own;
  vec4 on = skin;
  float facing = clamp(dot(n, -rd), 0.0, 1.0);
  if (thing > 1.5) {
    vec2 place = vec2(at.x / 1.6 + 0.5, at.y / 0.4 + 0.5);
    float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
    return filmOf(0.5 * facing + at.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
  }
  float open_ = 0.0;
  for (int i = 1; i <= 4; i++) { float h = r * 0.006 * exp2(float(i) * 1.2); open_ += clamp(map(p + n * h, e) / (h * 0.45), 0.0, 1.0) / 4.0; }
  float key = max(dot(n, sun), 0.0), lit = 1.0, go = 0.01 * r;
  if (key > 0.01) for (int i = 0; i < 14; i++) {
    float d = map(p + n * 0.006 * r + sun * go, e);
    lit = min(lit, 9.0 * d / go);
    if (lit < 0.03 || go > r) break;
    go += clamp(d, 0.025 * r, 0.1 * r);
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  vec3 inward = -p / r, halfway = normalize(sun - rd);
  float level = bands[int(mod(at.x, 64.0))], own_ = chance(at.x), close_ = smoothstep(0.06, 0.015, e / max(on.w, 1e-4));

  // The ground between the pods: almost black and wet, with rings of light that run away from each foot when a kick lands
  if (on.z < -0.5) {
    vec3 place = vec3(p.xy / r * 1.7, (log(r) - fallen) * 1.3);
    float moss = soft(place * 7.0) * 0.6 + soft(place * 17.0) * 0.4, ring = pow(0.5 + 0.5 * cos(at.z * 75.0 + time * 1.6), 10.0) * close_;
    float run = waveOn * exp(-pow((log(r) - waveAt) * 1.6, 2.0));
    vec3 sheen = filmOf(0.6 * (1.0 - facing) + 0.7 * soft(place * 1.4));
    vec3 ground = sheen * (tints[2] * key * lit * 0.22 + tints[0] * 0.9 + tints[1] * max(dot(n, inward), 0.0) * 0.2) * (0.25 + moss) * open_;
    ground += mix(tints[3], tints[1], moss) * ring * smoothstep(0.35, 0.75, moss) * (0.04 + 0.2 * mid + 1.4 * run) * (0.2 + 0.8 * open_);
    return ground * (1.0 + 0.4 * blaze);
  }

  // The skin: rows of fine folds that run to the tip, cells, and banks of deep shadow over all of it
  float fold = 0.5 + 0.5 * sin(on.x * 9.0 + on.y * 5.0), cell = mix(0.5, soft(vec3(cos(on.x) * 1.6, on.y * 5.0, sin(on.x) * 1.6 + mod(on.z, 61.0) * 3.0)), close_);
  float veil = smoothstep(0.3, 0.68, soft(vec3(p.xy / r * 2.2, (log(r) - fallen) * 1.1 - time * 0.1)));
  vec3 film = filmOf(0.5 * (1.0 - facing) + 0.3 * own_ + 0.22 * min(at.y, 1.6) + (0.25 * cell + 0.12 * chance(on.z)) * close_);
  film *= mix(1.0, (0.45 + 0.6 * fold) * (0.5 + 0.8 * cell), close_) * mix(0.06, 1.0, veil);
  vec3 colour = film * tints[2] * key * lit * 0.85 * open_;
  colour += (film * 0.6 + 0.2) * tints[2] * pow(max(dot(n, halfway), 0.0), 50.0) * lit * (0.25 + 0.75 * veil) * close_;
  colour += film * tints[1] * max(dot(n, inward), 0.0) * open_ * 0.6;
  colour += film * pow(1.0 - facing, 3.0) * (tints[2] * 0.3 + tints[1] * 0.35) * open_;
  colour += film * (tints[0] * 1.2 + 0.008) * open_ * open_;

  // The light in the pod comes through where it is thin: at its tip and between the smaller pods on it. In an event it runs along the spirals
  float row = 0.5 + 0.5 * sin(at.x * 6.2831853 / 13.0 - time * 5.0), wave = waveOn * exp(-pow((log(r) - waveAt) * 2.4, 2.0));
  float burn = level * 1.1 + 0.08 + 0.9 * lantern * smoothstep(0.55, 1.0, row) + 1.2 * wave, tip = exp(-at.y * 3.2);
  vec3 inside = mix(tints[3], tints[1], clamp(tip * 0.8 + 0.3 * own_, 0.0, 1.0));
  colour += inside * burn * (tip * (0.35 + 0.8 * facing) + 0.9 * (1.0 - open_) * (1.0 - open_));
  // Threads of light wind over the skin, and dots in rows open and close
  float thread = smoothstep(0.985, 1.0, sin(on.x * 3.0 - on.y * 6.0 + at.x)) * close_, dot_ = smoothstep(0.86, 1.0, sin(on.x * 5.0 + on.y * 3.0) * sin(on.y * 9.0 - on.x * 2.0)) * close_;
  colour += inside * (thread * (0.1 + 0.7 * mid + 1.6 * wave) + dot_ * (0.2 + 1.5 * high * (0.5 + 0.5 * sin(time * 2.0 + at.x)))) * (0.3 + 0.7 * open_);
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.45), 0.0);
  return colour * (1.0 + 0.3 * blaze);
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), halo = vec3(0.0);
  float t = march(eye, rd, pixel, halo), closest = max(-dot(eye, rd), 0.0), miss = length(eye + rd * closest);
  vec3 mist = tints[0] * (0.6 + 0.7 * soft(rd * 3.0 + time * 0.06)), colour = mist;
  if (t > 0.0) {
    vec3 p = eye + rd * t;
    careful = false;
    colour = shade(p, rd, normalAt(p, max(t * pixel * 1.3, 1e-4), t * pixel), t * pixel);
    float bank = soft(vec3(rd.xy * 3.5 + 5.0, time * 0.13)) * 0.6 + soft(vec3(rd.xy * 8.0, time * 0.21)) * 0.4;
    colour = mix(colour, mist + tints[1] * 0.05 * bank, 1.0 - exp(-pow(t * (0.55 + 0.5 * bank), 2.0) * 0.9));
  }
  colour += halo;
  // The light in the middle, that everything runs into
  colour += tints[1] * (0.012 / (miss + 0.025) + 0.05 * exp(-miss * 5.0)) * (0.8 + 0.5 * beat) * smoothstep(0.0, 0.3, dot(rd, -normalize(eye)));
  // Spores that come up from it
  for (int i = 0; i < 3; i++) {
    float layer = float(i), run = fract(time * 0.13 + layer / 3.0), near = mix(7.0, 0.5, run);
    vec2 cell = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.13 + layer / 3.0) * 5.0, id = floor(cell), in_ = fract(cell) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.76, one) * tints[3] * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.2 + high) * 0.0009 / (dot(in_, in_) + 0.0009);
  }
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
