// How the inside of the shell of the effect `shellsea` is marched and lit. A light goes before the eye, always behind the next bend, and throws the shadows
// of the ribs along the wall. The wall is dark mother of pearl whose colours slide; the river mirrors it and glows where it is deep. A kick runs down
// the tube as a ring of light.
import {FORMS} from "./shellsea-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 sun;                         // where the light is
uniform mat3 turn;
uniform float lens, wake, blaze, glow_, waveAt, waveOn, hue;
uniform vec3 tints[4];                    // the night outside, the light ahead, the water, the lamps
uniform sampler2D named;

const float FAR = 4.5;

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}

// Mother of pearl: thin layers whose colour changes with the angle one looks at them, and wanders
vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.34, 0.63) + thickness + hue));
  return film * film * 1.05 + 0.03;
}

// The sea outside the shell: slow banks of light in deep water
vec3 seaAt(vec3 rd) {
  float bank = soft(rd * 2.3 + vec3(0.0, time * 0.05, 0.0)) * 0.6 + soft(rd * 5.7 + vec3(time * 0.07, 0.0, 3.0)) * 0.4;
  float star = pow(soft(rd * 90.0), 26.0) * 60.0;
  return tints[0] * (0.25 + 2.2 * bank * bank) + filmOf(bank + 0.2) * tints[2] * pow(bank, 4.0) * 0.8 + tints[3] * star * (0.15 + 0.7 * high);
}

float march(vec3 ro, vec3 rd, float pixel, int steps, inout vec3 halo) {
  float t = 0.01;
  for (int i = 0; i < 120; i++) {
    if (i >= steps) break;
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.6) return t;
    if (met > 1.5 && met < 2.5) halo += mix(tints[3], tints[1], lamp) * lamp * lamp * exp(-d / wall.z * 30.0) * min(d, 0.05) * 4.0 * smoothstep(0.15, 0.7, t);
    t += d;
    if (t > FAR) return -1.0;
  }
  return t;
}

// The wall and the lamps, without the water
vec3 shade(vec3 p, vec3 rd, vec3 n, float e, bool whole) {
  map(p, e);
  float thing = met, facing = clamp(dot(n, -rd), 0.0, 1.0), much = wall.z, play = lamp, deep_ = deep;
  vec4 on = wall;
  vec3 what = grown;
  if (thing > 3.5) {
    vec2 place = vec2(own.x / 1.6 + 0.5, own.y / 0.4 + 0.5);
    float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
    return filmOf(0.5 * facing + own.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
  }
  if (thing > 1.5 && thing < 2.5) {
    // A lamp: a drop of dark living glass, in its middle a fire that drifts in threads
    vec3 at = normalize(own);
    float thread = pow(1.0 - abs(2.0 * soft(at * 2.6 + vec3(0.0, on.w, time * 0.8)) - 1.0), 5.0), core = pow(facing, 3.0);
    return mix(tints[3] * tints[3], tints[1], 0.6 * play * core) * (0.02 + 1.9 * play * play) * (core + 0.9 * thread * facing) + filmOf(0.6 * facing + 0.2 * at.z) * (tints[2] * 0.06 + 0.3 * pow(1.0 - facing, 3.0));
  }
  // The river seen in the river
  if (thing > 2.5) return tints[0] * 1.6 + tints[2] * 0.06;
  vec3 toSun = sun - p;
  float far = length(toSun), open_ = 1.0, lit = 1.0;
  toSun /= far;
  float key = max(dot(n, toSun), 0.0);
  if (whole) {
    open_ = 0.0;
    for (int i = 1; i <= 4; i++) { float h = 0.006 * much * exp2(float(i)); open_ += clamp(map(p + n * h, e) / (h * 0.6), 0.0, 1.0) / 4.0; }
    if (key > 0.02) {
      float go = 0.03 * much;
      for (int i = 0; i < 14; i++) {
        float d = map(p + n * 0.006 * much + toSun * go, e);
        lit = min(lit, 12.0 * d / go);
        if (lit < 0.03 || go > far) break;
        go += clamp(d, 0.02 * much, 0.2 * much);
      }
    }
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  vec3 halfway = normalize(toSun - rd);
  float close_ = smoothstep(0.02, 0.003, e / much), grain = mix(0.5, soft(vec3((on.x - cellOff * CELL) * 60.0, on.y * 14.0, on.w)), close_);
  float bank = soft(vec3(on.x * 1.7 - (cellAt + cellOff) * CELL * 1.7, cos(on.y) * 1.3, sin(on.y) * 1.3 + 4.0)), veil = smoothstep(0.25, 0.7, bank);
  // Dark pearl: grey where one looks straight at it, coloured where it turns away, each chamber a little other than the next. Its grooves lie in the dark
  float cave = what.y * what.y;
  vec3 film = filmOf(0.45 * (1.0 - facing) + 0.3 * what.z + 0.3 * bank), pearl = mix(vec3(0.42, 0.45, 0.5) * (0.55 + 0.5 * what.z), film, 0.35 + 0.5 * (1.0 - facing));
  float fall = 0.16 / (0.1 + far * far);
  vec3 colour = pearl * (0.6 + 0.5 * grain) * tints[1] * key * lit * fall * mix(0.4, 1.7, veil) * mix(0.15, 1.15, cave);
  colour += (film * 0.6 + 0.4) * tints[1] * pow(max(dot(n, halfway), 0.0), 60.0) * lit * fall * 2.4 * cave;
  colour += pearl * (tints[2] * 0.09 + tints[0] * 1.1) * open_ * (0.2 + cave) + film * pow(1.0 - facing, 3.0) * (tints[2] * 0.4 + tints[1] * 0.12) * open_ * cave;
  // Light of the river plays on the wall over it
  float net = soft(vec3(on.x * 16.0 + time * 0.4, on.y * 7.0, time * 0.7)), nets = pow(1.0 - abs(2.0 * net - 1.0), 7.0);
  colour += tints[2] * nets * (0.06 + 0.35 * mid) * smoothstep(1.0, -0.9, on.y > 1.5707963 ? 3.1415927 - on.y : on.y) * open_ * close_;
  // The ammonites hold light in their grooves, that runs inwards, and the ring of a kick runs down the tube
  float ring = waveOn * exp(-pow((on.x - waveAt) * 5.0, 2.0)), inwards = pow(0.5 + 0.5 * cos(deep_ * 5.0 + time * 3.5 + what.z * 2.0), 5.0);
  colour += mix(tints[3], tints[2], what.z) * pow(1.0 - what.y, 3.0) * (0.04 + (0.7 * bass + 3.0 * glow_) * inwards + 1.4 * ring) * close_;
  colour += (tints[3] * 0.6 + film * 0.5) * ring * (0.03 + 0.7 * what.x) * (0.4 + 0.6 * grain) * cave;
  return colour;
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), halo = vec3(0.0), colour = seaAt(rd);
  float t = march(eye, rd, pixel, 120, halo);
  vec3 haze = tints[0] * 1.3 + tints[2] * 0.03;
  if (t > 0.0) {
    vec3 p = eye + rd * t, n = normalAt(p, max(t * pixel * 0.9, 3e-4), t * pixel);
    map(p, t * pixel);
    if (met > 2.5 && met < 3.5) {
      vec4 on = wall;
      float facing = clamp(dot(n, -rd), 0.0, 1.0), mirror = 0.12 + 0.88 * pow(1.0 - facing, 3.0);
      // What the river mirrors: a second, shorter look from its face
      vec3 back = reflect(rd, n), from = p + n * 0.004 * on.z, seen = seaAt(back) * 0.6;
      back.z = abs(back.z) + 0.02;
      back = normalize(back);
      float far = march(from, back, pixel * 3.0, 34, halo);
      if (far > 0.0) { vec3 q = from + back * far; seen = shade(q, back, normalAt(q, max(far * pixel * 3.0, 1e-3), far * pixel * 3.0), (t + far) * pixel * 1.3, false); }
      // What glows in it: veils that drift down with it, and the ring of a kick
      float drift = on.x * 5.0 - time * 0.5, veil = soft(vec3(drift, p.z * 3.0, time * 0.2)) * 0.6 + soft(vec3(drift * 3.1, dot(p.xy, vec2(9.0, 4.0)), time * 0.35)) * 0.4;
      float ring = waveOn * exp(-pow((on.x - waveAt) * 4.0, 2.0));
      // Under its face lie shells too, whose grooves shine up through it
      vec2 bed = vec2(fract(on.x / CELL - cellOff) - 0.5, (length(p.xy) / on.z - 1.0) * 2.2) * CELL;
      vec3 kept = grown;
      float mound = ammonite(bed, 0.12 * time + floor(on.x / CELL - cellOff) + cellAt, 1.0, t * pixel * 3.0 / on.z), groove = pow(1.0 - grown.y, 2.0) * smoothstep(0.26, 0.2, abs(bed.x)), run = pow(0.5 + 0.5 * cos(deep * 5.0 + time * 3.5), 3.0);
      grown = kept;
      vec3 below = tints[2] * (0.01 + 0.5 * pow(veil, 4.0) * (0.6 + 1.2 * bass) + 0.4 * tide * veil * veil) + mix(tints[2], tints[3], run) * groove * (0.05 + 0.35 * run * (0.4 + bass) + 0.5 * ring) + tints[3] * ring * veil * veil * 0.12;
      vec3 toSun = normalize(sun - p);
      colour = mix(below, seen * 1.25, mirror) + tints[1] * pow(max(dot(reflect(rd, n), toSun), 0.0), 90.0) * 1.6;
      // Small lives in it
      vec2 cell = vec2(on.x * 26.0 - (cellAt + cellOff) * CELL * 26.0, length(p.xy) / on.z * 40.0), id = floor(cell), in_ = fract(cell) - 0.5;
      float one = chance2(id);
      colour += step(0.86, one) * tints[3] * smoothstep(0.3, 0.05, length(in_)) * (0.1 + 1.3 * high) * (0.5 + 0.5 * sin(time * 3.0 + one * 50.0)) * facing;
    } else colour = shade(p, rd, n, t * pixel, true);
    // What passes close by stays dark, and the far bend lies in mist
    colour *= mix(0.4, 1.0, smoothstep(0.08, 0.4, t));
    colour = mix(colour, haze + tints[1] * 0.05, 1.0 - exp(-pow(t * 0.42, 2.0)));
  }
  colour += halo;
  // The light itself, half hidden behind the bend: its shine in the damp air
  vec3 toSun = sun - eye;
  float along = max(dot(toSun, rd), 0.0), miss = length(toSun - rd * along);
  colour += tints[1] * (0.0022 / (miss * miss + 0.012)) * (0.7 + 0.5 * beat) * (t < 0.0 || t > along ? 1.0 : 0.35);
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.2), 0.0) * (1.0 + 0.3 * blaze);
  gl_FragColor = vec4(colour * wake, 1.0);
}`;
