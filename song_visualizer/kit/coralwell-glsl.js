// How the reef of the effect `coralwell` is marched and lit. Deep water, blue under blue and black under blue; skin like that of a deep sea creature, dark and
// wet, a little light passing through its thin edges. The reef has lights of its own: rows of cells along each tube over which light runs, each row with one band
// of the song, a glowing lip, and a light at the foot of each tube, so that each is a well one looks into. A kick runs through all sizes as one wave.
import {FORMS} from "./coralwell-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 sun;
uniform mat3 turn;
uniform float lens, wake, blaze, sing, dark, waveAt, waveOn, hue;
uniform vec3 tints[4];                    // the water, the light at the end, the light from above, the reef's own light
uniform sampler2D named;

const float FAR = 4.0;                    // behind it the water is closed

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}

vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.31, 0.64) + thickness + hue));
  return film * film * 1.1 + 0.02;
}

vec3 waterAt(vec3 rd) {
  float slow = time * 0.04, bank = soft(rd * 1.9 + slow) * 0.6 + soft(rd * 4.7 + vec3(slow * 1.7, 0.0, 4.0)) * 0.4, up = dot(rd, sun) * 0.5 + 0.5;
  return tints[0] * (0.12 + 1.3 * bank * bank + 1.1 * up * up * up) * (1.0 - 0.75 * dark) + tints[3] * pow(bank, 5.0) * 0.25;
}

float march(vec3 ro, vec3 rd, float pixel) {
  float t = 0.01;
  for (int i = 0; i < 110; i++) {
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.5) return t;
    t += d;
    if (t > FAR) return -1.0;
  }
  return t;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e) {
  map(p, e);
  float thing = met, facing = clamp(dot(n, -rd), 0.0, 1.0), away = length(p), number = level, big = thick;
  vec3 on = own;
  if (thing > 2.5) {
    vec2 place = vec2(on.x / 1.6 + 0.5, on.y / 0.4 + 0.5);
    float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
    return filmOf(0.5 * facing + on.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
  }
  float isTube = step(1.5, thing), inside = isTube * smoothstep(0.0, -0.02, on.z), open_ = 0.0, key = max(dot(n, sun), 0.0), lit = 1.0;
  for (int i = 1; i <= 3; i++) { float h = 0.03 * big * exp2(float(i)); open_ += clamp(map(p + n * h, e) / (h * 0.8), 0.0, 1.0) / 3.0; }
  if (key > 0.03) {
    float go = 0.05 * big;
    for (int i = 0; i < 10; i++) {
      float d = map(p + n * 0.02 * big + sun * go, e);
      lit = min(lit, 9.0 * d / go);
      if (lit < 0.03 || go > 2.0) break;
      go += clamp(d, 0.05 * big, 0.5);
    }
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  vec3 inward = normalize(-p), halfway = normalize(sun - rd);
  float fine = clamp(0.06 * big / e - 0.6, 0.0, 1.0);

  // The skin: dark, wet, with cells and slow stains, the oil colours only where one looks along it
  float cell = soft(vec3(on.x * 5.0, on.y * 26.0, number * 3.0 + isTube * 9.0)), stain = soft(p / away * 2.3 + vec3(0.0, time * 0.05, log2(away)));
  vec3 film = filmOf(0.5 * (1.0 - facing) + 0.13 * number + 0.5 * stain), skin = mix(tints[0] * 5.0 + 0.02, film * 0.7, 0.2 + 0.4 * pow(1.0 - facing, 2.0)) * mix(1.0, 0.45 + 1.1 * cell, fine);
  vec3 colour = skin * tints[2] * key * lit * (0.75 + 0.5 * stain) * (1.0 - 0.85 * dark);
  colour += tints[2] * pow(max(dot(n, halfway), 0.0), 70.0) * lit * 0.55 * (1.0 - 0.8 * dark);
  colour += film * tints[2] * pow(1.0 - facing, 3.0) * open_ * 0.3 * (1.0 - 0.7 * dark);
  colour += skin * tints[1] * max(dot(n, inward), 0.0) * open_ * 0.55 + skin * tints[0] * 1.6 * open_ * (1.0 - 0.6 * dark);

  // Its own light: rows of cells along the tubes, light runs from the foot to the mouth
  float lane = on.x / TURN * 10.0, row = floor(lane), play = bands[int(mod(row * 5.0 + number * 9.0 + 640.0, 64.0))];
  float wave = waveOn * exp(-pow((number - waveAt) * 0.9, 2.0));
  float run = pow(0.5 + 0.5 * sin(on.y * 7.0 - time * 5.0 + number * 1.9 + row * 0.6), 4.0);
  vec2 bead = vec2((fract(lane) - 0.5) * 0.6, (fract(on.y * 22.0) - 0.5) * 0.45);
  float dots = mix(0.22, smoothstep(0.2, 0.05, length(bead)), fine);
  vec3 glow = mix(tints[3], tints[1], 0.5 + 0.5 * sin(number * 1.3));
  float strong = 0.05 + 1.7 * play * play * (0.3 + 0.7 * run) + 1.4 * wave + sing * (0.35 + 2.0 * run);
  colour += glow * dots * strong * mix(0.12, 1.0, isTube) * (1.0 - inside) * (1.0 + 0.7 * dark);
  // The lip, and the light at the foot that fills the well
  float lip = isTube * smoothstep(0.88, 1.0, on.y);
  colour += glow * lip * (0.25 + 0.9 * mid + 1.3 * wave + 0.8 * sing) * (0.6 + 0.6 * dark);
  colour += inside * mix(tints[1], glow, 0.4) * (0.06 + exp(-max(on.y, 0.0) * 3.2) * (0.9 + 1.6 * bass + 1.2 * wave)) * (0.7 + 0.5 * dark);
  // Thin edges let the light behind them through
  colour += glow * isTube * smoothstep(0.55, 1.0, on.y) * pow(max(dot(rd, inward), 0.0), 2.0) * 0.18;
  return colour * mix(0.2, 1.0, smoothstep(0.1, 0.5, length(p - eye)));
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), water = waterAt(rd), colour = water;
  float t = march(eye, rd, pixel);
  if (t > 0.0) {
    vec3 p = eye + rd * t;
    colour = shade(p, rd, normalAt(p, max(t * pixel * 0.8, 3e-4), t * pixel), t * pixel);
    colour = mix(colour, water, 1.0 - exp(-pow(t * 0.52, 2.0)));
  }
  // What the eye sinks to: a light that is never seen whole
  float ahead = -dot(eye, rd), miss = ahead > 0.0 ? length(eye + rd * ahead) : 9.0, reach = t < 0.0 || t > 0.9 ? 1.0 : 0.25;
  colour += tints[1] * (0.004 / (miss + 0.03) + 0.09 * exp(-miss * 4.0)) * (0.7 + 0.6 * beat) * reach;
  // Snow of the deep, that rises past the sinking eye
  for (int i = 0; i < 4; i++) {
    float layer = float(i), run = fract(time * 0.1 + layer / 4.0), near = mix(7.0, 0.6, run);
    vec2 place = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.1 + layer / 4.0) * 5.0, id = floor(place), in_ = fract(place) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.72, one) * mix(tints[2], tints[3], step(0.93, one)) * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.12 + 0.7 * high * step(0.93, one)) * 0.0004 / (dot(in_, in_) + 0.0008);
  }
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.05), 0.0) * (1.0 + 0.3 * blaze);
  gl_FragColor = vec4(colour * wake, 1.0);
}`;
