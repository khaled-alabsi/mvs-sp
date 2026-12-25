// How the two maps of the effect `goldcoast` are marched and lit. Dark lacquer in sliding oil colours on the slopes, black water that mirrors the map above, the
// lines of a map drawn in light: height lines, each with one band of the song, and roads that split in two at each of them. Small lamps lie where they cross. One red
// light stands in the point all runs into; each kick sends a ring out of it over both maps, as a signal does.
import {FORMS} from "./goldcoast-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 sun;
uniform mat3 turn;
uniform float lens, wake, blaze, glow_, waveAt, waveOn, hue, signal;
uniform vec3 tints[4];                    // the night, the light behind the end, the strong light, the light in the lines
uniform sampler2D named;

const float FAR = 5.0;                    // behind it the mist is closed
const vec3 RED = vec3(1.0, 0.05, 0.03);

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
  return tints[0] * (0.1 + 2.2 * bank * bank) + filmOf(0.8 * bank) * tints[3] * pow(bank, 3.5) * 0.7;
}

float march(vec3 ro, vec3 rd, float t, int most, float pixel) {
  for (int i = 0; i < most; i++) {
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.35) return t;
    t += d;
    if (t > FAR) return -1.0;
  }
  return t;
}

// What is drawn on both maps: height lines, roads, lamps and the ring of the signal. It reads what the last call of map left behind
vec3 inkAt(vec3 p, float e) {
  float away = length(p), at = road.x + whole, gap = coast * away;
  float lane = at * 2.0, number = floor(lane), play = bands[int(mod(number * 7.0, 64.0))];
  // Where the lines crowd they are left out
  float spacing = gap * 0.69, tight = smoothstep(3.0, 9.0, spacing / e), thin = max(0.0035 * away, 1.1 * e);
  float height = smoothstep(thin, thin * 0.3, abs(fract(lane) - 0.5) * spacing) * tight;
  float path = smoothstep(thin, thin * 0.3, abs(sin(road.y)) / road.w) * smoothstep(2.0, 8.0, 1.6 / (road.w * e));
  // One lamp in the middle of each field, where a road and a height line would cross
  float lamp = length(vec2(abs(road.y) - 1.5708, road.z - 13.0)) / road.w, big = 0.007 * away;
  float ring = waveOn * exp(-pow((log2(away) - waveAt) * (4.0 - 2.0 * signal), 2.0));
  float twinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(number * 2.4 + road.y + time * 2.2), 2.0);
  vec3 one = mix(tints[3], tints[1], fract(number * 0.37));
  // Every second height line is only a hint of one, and a road shines where a pulse runs along it
  float pulse = pow(0.5 + 0.5 * sin(at * 0.9 + time * 2.6), 3.0);
  vec3 ink = one * height * mix(0.25, 1.0, mod(number, 2.0)) * (0.02 + 1.1 * play * play + 0.9 * glow_) + tints[3].brg * path * (0.008 + 0.2 * mid * pulse + 0.3 * glow_ * pulse);
  float lit_ = step(0.72, chance(field * 57.0 + floor(at) * 3.7)) * smoothstep(7.0, 16.0, spacing / big);
  ink += one * (big * big / (lamp * lamp + big * big * 0.25)) * smoothstep(6.0 * big, 0.0, lamp) * lit_ * twinkle * (0.2 + 1.1 * high);
  return ink + RED * ring * (0.1 + 1.6 * height + 0.8 * path) * (1.0 + 1.5 * signal);
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e) {
  map(p, e);
  float thing = met, facing = clamp(dot(n, -rd), 0.0, 1.0), away = length(p), high_ = rise, near_ = coast;
  if (thing > 3.5) {
    vec2 place = vec2(own.x / 1.6 + 0.5, own.y / 0.4 + 0.5);
    float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
    return filmOf(0.5 * facing + own.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
  }
  vec3 ink = inkAt(p, e), inward = normalize(-p);
  // Where the fields are smaller than a pixel their colour is one
  float level = 4.0 * sin((road.x + whole) * 0.9) * smoothstep(3.0, 25.0, coast * away / e), slide = soft(vec3(p.xz / away * 1.6, log2(away) * 0.7) + vec3(0.0, time * 0.05, 3.0));
  float veil = smoothstep(0.32, 0.7, soft(vec3(p.xz / away * 2.4, log2(away)) + vec3(time * 0.07, 0.0, 9.0)) * 0.7 + 0.3 * slide);
  vec3 film = filmOf(0.4 * (1.0 - facing) + 0.06 * level + 0.35 * high_ + 0.7 * slide + (thing > 2.5 ? 0.45 : 0.0));
  film = mix(film, vec3(dot(film, vec3(0.35, 0.4, 0.25))), 0.2);

  if (thing > 1.5 && thing < 2.5) {
    // Black water: it mirrors the other map, and light stands in it where the coast is near
    vec3 rough = normalize(vec3(0.0, 1.0, 0.0) + 0.05 * (vec3(soft(p / away * 34.0 + time * 0.6), 0.0, soft(p / away * 31.0 - time * 0.5)) - vec3(0.5, 0.0, 0.5)));
    vec3 up = reflect(rd, rough), mirrored = mistAt(up);
    float go = march(p + vec3(0.0, 0.004 * away, 0.0), up, 0.02 * away, 34, 0.004);
    if (go > 0.0) {
      vec3 q = p + up * go;
      map(q, go * 0.004);
      vec3 skin = filmOf(0.35 * rise + 0.45 + 0.7 * slide);
      mirrored = mix(skin * (tints[0] * 1.5 + tints[2] * 0.1 * rise) + inkAt(q, max(e, go * 0.004)), mirrored, 1.0 - exp(-pow(go * 0.45, 2.0)));
    }
    float bent = 0.12 + 0.88 * pow(1.0 - clamp(dot(rough, -rd), 0.0, 1.0), 3.0), deep = exp(-near_ * 9.0);
    return mirrored * bent + film * tints[3] * deep * (0.05 + 0.25 * bass) + ink * 0.55 + RED * 0.05 * exp(-away * 3.0);
  }

  float open_ = 0.0, key = max(dot(n, sun), 0.0), lit = 1.0;
  for (int i = 1; i <= 3; i++) { float h = 0.018 * away * exp2(float(i)); open_ += clamp(map(p + n * h, e) / (h * 0.38), 0.0, 1.0) / 3.0; }
  if (key > 0.03) {
    float go = 0.03 * away;
    for (int i = 0; i < 14; i++) {
      float d = map(p + n * 0.01 * away + sun * go, e);
      lit = min(lit, 14.0 * d / go);
      if (lit < 0.03 || go > 2.0 * away) break;
      go += clamp(d * 1.6, 0.03 * away, 0.4 * away);
    }
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  vec3 halfway = normalize(sun - rd);
  vec3 colour = film * tints[2] * key * lit * mix(0.06, 0.8, veil);
  colour += (film * 0.6 + 0.35) * tints[2] * pow(max(dot(n, halfway), 0.0), 60.0) * lit * (0.2 + 0.9 * veil);
  colour += film * pow(1.0 - facing, 3.0) * (tints[2] * 0.25 + tints[1] * 0.35) * open_ * mix(0.25, 1.0, veil);
  colour += film * tints[1] * max(dot(n, inward), 0.0) * open_ * 0.45 + film * (tints[0] * 1.8 + 0.004) * open_;
  colour += RED * max(dot(n, inward), 0.0) * open_ * 0.02 / (away * away * 0.5 + 0.03) * (0.4 + beat);
  // The rim of each terrace is laid in brass
  float slope = max(exp(-near_ / shore) - 0.16, 0.0) / 0.84, edge = fract(slope * 5.0), rim = smoothstep(0.88, 0.98, edge) * smoothstep(2.0, 6.0, shore * away / e) * smoothstep(0.1, 0.3, slope);
  colour += vec3(1.0, 0.66, 0.3) * rim * (0.05 + 0.7 * lit * key + 0.35 * pow(1.0 - facing, 2.0)) * open_;
  return colour * 1.5 + ink * (0.3 + 0.7 * open_) * mix(0.25, 1.0, veil);
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), haze = mistAt(rd), colour = haze;
  float t = march(eye, rd, 0.01, 130, pixel);
  if (t > 0.0) {
    vec3 p = eye + rd * t;
    colour = shade(p, rd, normalAt(p, max(t * pixel * 0.8, 3e-4), t * pixel), t * pixel);
    colour = mix(colour, haze, 1.0 - exp(-pow(t * 0.38, 2.0)));
  }
  // The red light, and a glow round it
  float ahead = -dot(eye, rd), miss = ahead > 0.0 ? length(eye + rd * ahead) : 9.0, reach = t < 0.0 || t > 0.9 ? 1.0 : 0.3;
  colour += RED * (0.0006 / (miss * miss + 0.0002) + 0.012 / (miss + 0.04) + 0.06 * signal * exp(-miss * 6.0)) * (0.55 + 0.8 * beat) * reach;
  // Motes that come up from it
  for (int i = 0; i < 3; i++) {
    float layer = float(i), run = fract(time * 0.13 + layer / 3.0), near = mix(7.0, 0.5, run);
    vec2 cell = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.13 + layer / 3.0) * 5.0, id = floor(cell), in_ = fract(cell) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.86, one) * tints[3] * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.15 + high) * 0.0005 / (dot(in_, in_) + 0.0008);
  }
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.05), 0.0) * (1.0 + 0.3 * blaze);
  gl_FragColor = vec4(colour * wake, 1.0);
}`;
