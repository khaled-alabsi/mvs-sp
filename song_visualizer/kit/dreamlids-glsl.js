// How the body and the lids of the effect `dreamlids` are marched and lit. Dark living silk in sliding oil colours; the lids are thin, so the light the eye
// falls to shines through them from behind. Fine lines run on both like threads or nerves, each plays one band of the song, and a kick runs inwards along
// them. Coloured mist hides what is still to come.
import {FORMS} from "./dreamlids-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 sun;
uniform mat3 turn;
uniform float lens, wake, blaze, glow_, waveAt, waveOn, hue;
uniform vec4 thread;                      // how many lines there are in a step, how thin they are, how strongly they shine, how much the silk is creased
uniform vec3 tints[4];                    // the night, the light at the end, the strong light, the light in the threads
uniform sampler2D named;

const float FAR = 3.2;                    // behind it the mist is closed

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}

vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.31, 0.64) + thickness + hue));
  return film * film * 1.1 + 0.02;
}

vec3 mistAt(vec3 rd) {
  float slow = time * 0.05, bank = soft(rd * 2.1 + slow) * 0.6 + soft(rd * 5.3 + vec3(slow * 1.7, 0.0, 4.0)) * 0.4;
  return tints[0] * (0.1 + 1.5 * bank * bank) + filmOf(0.8 * bank) * tints[3] * pow(bank, 4.0) * 0.4;
}

float march(vec3 ro, vec3 rd, float pixel) {
  float t = 0.01;
  for (int i = 0; i < 110; i++) {
    vec3 p = ro + rd * t;
    float d = map(p, t * pixel);
    // Nearer to 0 all is smaller, and what is under a pixel ends the way
    if (d < t * pixel * 0.5) return t;
    t += d * 0.85;
    if (t > FAR) return -1.0;
  }
  return t;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e) {
  map(p, e);
  float thing = met, facing = clamp(dot(n, -rd), 0.0, 1.0), away = length(p);
  vec4 on = road;
  if (thing > 2.5) {
    vec2 place = vec2(own.x / 1.6 + 0.5, own.y / 0.4 + 0.5);
    float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
    return filmOf(0.5 * facing + own.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
  }
  float isLid = step(1.5, thing), open_ = 0.0, key = max(dot(n, sun), 0.0), lit = 1.0;
  for (int i = 1; i <= 4; i++) { float h = 0.012 * away * exp2(float(i)); open_ += clamp(map(p + n * h, e) / (h * 0.7), 0.0, 1.0) / 4.0; }
  if (key > 0.03) {
    float go = 0.03 * away;
    for (int i = 0; i < 10; i++) {
      float d = map(p + n * 0.008 * away + sun * go, e);
      lit = min(lit, 10.0 * d / go);
      if (lit < 0.03 || go > 2.5 * away) break;
      go += clamp(d, 0.05 * away, 0.5 * away);
    }
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  vec3 inward = normalize(-p), halfway = normalize(sun - rd);
  // tight: how much of a line's width lies in one pixel; where the lines crowd they are left out
  // The distance taken off, so that a line does not depend on how deep in the thin lid a look ends
  float at = on.x + log2(max(on.w, 1e-6)) + 4.0 + whole, tight = min(fwidth(at) * thread.x, 1.0);

  // The silk: threads across it, creases, and banks of deep shadow
  float weave = mix(0.5, 0.5 + 0.5 * sin(at * 90.0 + 3.0 * on.y), 0.6 * smoothstep(0.1, 0.02, tight)), slide = soft(-inward * 1.7 + vec3(0.0, time * 0.05, 3.0)), veil = smoothstep(0.35, 0.68, soft(-inward * 2.6 + vec3(time * 0.07, 0.0, 9.0)) * 0.7 + 0.3 * slide);
  vec3 film = filmOf(0.45 * (1.0 - facing) + 0.05 * at + 0.25 * min(on.z, 1.5) + 0.3 * isLid + 0.7 * slide);
  film = mix(film, vec3(dot(film, vec3(0.35, 0.4, 0.25))), 0.22);
  vec3 colour = film * (0.35 + 0.6 * weave) * tints[2] * key * lit * mix(0.03, 0.85, veil);
  colour += (film * 0.6 + 0.35) * tints[2] * pow(max(dot(n, halfway), 0.0), 50.0) * lit * (0.15 + 0.9 * veil);
  colour += film * pow(1.0 - facing, 3.0) * (tints[2] * 0.3 + tints[1] * 0.4) * open_ * mix(0.25, 1.1, veil);
  colour += film * tints[1] * max(dot(n, inward), 0.0) * open_ * 0.4 + film * (tints[0] * 1.7 + 0.004) * open_;
  // What light comes through a lid from behind
  colour += isLid * film * film * tints[1] * pow(max(dot(rd, inward), 0.0), 2.0) * (0.25 + 0.75 * abs(dot(n, inward))) * (0.3 + 0.5 * beat) * (0.3 + 0.7 * veil);

  // The threads: lines of one road, each with its own band; a kick runs along them
  float lane = at * thread.x, name = floor(lane), off = abs(fract(lane) - 0.5), play = bands[int(mod(name * 7.0, 64.0))];
  float line = smoothstep(thread.y + 0.03 + tight, thread.y * 0.3, off) * smoothstep(0.35, 0.1, tight), wave = waveOn * exp(-pow((at - waveAt) * 1.8, 2.0));
  float run = pow(0.5 + 0.5 * sin(on.y * 3.0 + name * 2.4 - time * 2.0), 3.0);
  vec3 inside = mix(tints[3], tints[1], fract(name * 0.37));
  colour += inside * line * thread.z * mix(0.4, 1.0, isLid) * (0.05 + 1.5 * play * play * (0.35 + 0.65 * run) + 1.6 * wave + 1.8 * glow_ * run) * (0.3 + 0.7 * open_);
  colour += inside * wave * 0.12 * open_;
  // The torn edge of a lid glows
  float edge = smoothstep(0.07, 0.0, abs(on.z - gape)) * isLid;
  colour += mix(film, tints[3], 0.6) * edge * (0.12 + 0.7 * mid + 0.8 * wave);
  float near = length(p - eye);
  return colour * mix(0.16, 1.0, smoothstep(0.15, 0.85, near));
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), haze = mistAt(rd), colour = haze;
  float t = march(eye, rd, pixel);
  if (t > 0.0) {
    vec3 p = eye + rd * t;
    colour = shade(p, rd, normalAt(p, max(t * pixel * 0.8, 2e-4), t * pixel), t * pixel);
    colour = mix(colour, haze, 1.0 - exp(-pow(t * 0.62, 2.0)));
  }
  // The light everything runs into
  float miss = length(eye - rd * dot(eye, rd)) * step(0.0, -dot(eye, rd)) + step(0.0, dot(eye, rd)) * 9.0, reach = t < 0.0 || t > 0.93 ? 1.0 : 0.25;
  colour += tints[1] * (0.005 / (miss + 0.02) + 0.05 * exp(-miss * 5.0)) * (0.7 + 0.5 * beat) * reach;
  // Motes that come up from it
  for (int i = 0; i < 3; i++) {
    float layer = float(i), run = fract(time * 0.13 + layer / 3.0), near = mix(7.0, 0.5, run);
    vec2 cell = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.13 + layer / 3.0) * 5.0, id = floor(cell), in_ = fract(cell) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.8, one) * tints[3] * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.2 + high) * 0.0007 / (dot(in_, in_) + 0.0009);
  }
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.05), 0.0) * (1.0 + 0.3 * blaze);
  gl_FragColor = vec4(colour * wake, 1.0);
}`;
