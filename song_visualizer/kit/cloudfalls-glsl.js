// How the hanging floors of the effect `cloudfalls` are marched and lit. Between two floors lies one of nine skies, each with its own dark and its own glow; the
// light of the next sky comes up through each hole and shines on the lip from below. Clouds lie on the floors, and lightning runs through them.
import {FORMS, SKIES} from "./cloudfalls-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 sun;
uniform mat3 turn;
uniform float lens, wake, blaze, thunder, waveAt, waveOn, hue;
uniform vec3 nights[${SKIES}], glows[${SKIES}], sparks[${SKIES}];   // of each sky in the picture: its dark, its glow, the colour of the lights in it
uniform sampler2D named;

const float FAR = 10.5;

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}

// Which sky a depth lies in. Within a floor the one above goes over into the one below
void skyAt(float z, out vec3 night, out vec3 glow, out vec3 spark) {
  float at = clamp(z / STEP - base, 0.001, ${(SKIES - 1).toFixed(1)} - 0.001), share = smoothstep(0.42, 0.58, fract(at + 0.5));
  int one = int(floor(at + 0.5)) - 1, two = one + 1;
  one = clamp(one, 0, ${SKIES - 1}); two = clamp(two, 0, ${SKIES - 1});
  night = mix(nights[one], nights[two], share);
  glow = mix(glows[one], glows[two], share);
  spark = mix(sparks[one], sparks[two], share);
}

// The colours of oil on wet stone: they change with the angle one looks at it, and wander
vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.62) + thickness + hue));
  return film * film * 1.1 + 0.02;
}

float march(vec3 ro, vec3 rd, float pixel, inout vec3 halo) {
  float t = 0.02;
  for (int i = 0; i < 130; i++) {
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.6) return t;
    if (met > 1.5 && met < 2.5) {
      vec3 night, glow, spark;
      skyAt(ro.z + rd.z * t, night, glow, spark);
      halo += spark * own.y * own.x * exp(-d * 26.0) * min(d, 0.06) * 2.6 * exp(-t * 0.3) * smoothstep(0.5, 2.6, t);
    }
    t += d;
    if (t > FAR) return -1.0;
  }
  return t;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e) {
  map(p, e);
  float thing = met, facing = clamp(dot(n, -rd), 0.0, 1.0);
  vec4 on = own;
  vec3 night, glow, spark, below, belowGlow, belowSpark;
  skyAt(p.z, night, glow, spark);
  if (thing > 2.5) {
    vec2 place = vec2(on.x / 1.6 + 0.5, on.y / 0.4 + 0.5);
    float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
    return filmOf(0.5 * facing + on.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (glow * 0.7 + 0.3) * letter * 1.1;
  }
  float number = floor(p.z / STEP + 0.5), clear_ = 0.0;
  skyAt((number + 0.5) * STEP, below, belowGlow, belowSpark);
  for (int i = 1; i <= 4; i++) { float h = 0.012 * exp2(float(i) * 1.2); clear_ += clamp(map(p + n * h, e) / (h * 0.6), 0.0, 1.0) / 4.0; }
  float key = max(dot(n, sun), 0.0), lit = 1.0, go = 0.03;
  if (key > 0.01) for (int i = 0; i < 12; i++) {
    float d = map(p + n * 0.01 + sun * go, e);
    lit = min(lit, 10.0 * d / go);
    if (lit < 0.03 || go > 1.6) break;
    go += clamp(d, 0.03, 0.3);
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  vec3 halfway = normalize(sun - rd);
  vec2 off = p.xy - wayAt(number * STEP);
  // Light comes up out of the next sky and touches the lip of the hole
  float lip = exp(-max(length(off) - holeAt(off, number), 0.0) * 2.2), up = max(n.z, 0.0) + 0.35 * max(-dot(n.xy, normalize(off + 1e-4)), 0.0);
  if (thing > 1.5) {
    float level = on.y, hot = on.x * on.x;
    vec3 film = filmOf(0.6 * (1.0 - facing) + 0.35 * on.x + 0.1 * on.w + on.z * 0.02);
    vec3 colour = film * (glow * key * lit * 0.6 + belowGlow * up * 0.7 + night) + (film * 0.5 + 0.4) * glow * pow(max(dot(n, halfway), 0.0), 50.0) * lit;
    return colour * (0.4 + 0.6 * clear_) + belowSpark * hot * (0.15 + 2.2 * level) * (0.4 + 0.6 * facing) + film * pow(1.0 - facing, 3.0) * glow * 0.5;
  }

  // The rock: terraces in bands of colour, dark and wet, with banks of deep shadow over it
  float close_ = smoothstep(0.05, 0.008, e), ledge = sqrt(on.z), grain = mix(0.5, soft(p * 34.0), close_);
  float veil = smoothstep(0.3, 0.66, soft(p * vec3(0.9, 0.9, 1.4) + vec3(0.0, 0.0, time * 0.05)));
  vec3 film = filmOf(0.3 * (1.0 - facing) + 0.14 * ledge + 0.7 * soft(p * 0.8 + 3.0) + 0.17 * number);
  vec3 stone = mix(film, vec3(dot(film, vec3(0.33))) * (0.4 + 1.2 * glow), 0.45) * (0.55 + 0.65 * grain);
  vec3 colour = stone * glow * key * lit * mix(0.12, 0.85, veil);
  colour += stone * belowGlow * up * (0.12 + 1.5 * lip) * clear_ * 0.8;
  colour += (film * 0.6 + 0.2) * glow * pow(max(dot(n, halfway), 0.0), 60.0) * lit * (0.2 + 0.8 * veil) * close_;
  colour += film * pow(1.0 - facing, 3.0) * (glow * 0.3 + belowGlow * 0.35 * lip) * clear_;
  colour += film * night * 1.4 * clear_;
  // Veins of light in the deep folds, that a kick runs through from floor to floor, and small lights on the ledges like windows of nobody's town
  float seam = smoothstep(0.13, 0.0, on.y) * close_, run = waveOn * exp(-pow((p.z - waveAt) * 0.9, 2.0));
  colour += spark * seam * (0.05 + 0.5 * mid + 2.2 * run) * (0.3 + 0.7 * clear_);
  vec3 cell = floor(p * 17.0), in_ = fract(p * 17.0) - 0.5;
  float one = chance2(cell.xy + cell.z * vec2(37.0, 17.0));
  in_ -= (vec3(fract(one * 17.0), fract(one * 31.0), fract(one * 53.0)) - 0.5) * 0.6;
  float window_ = step(0.72, one) * smoothstep(0.16, 0.05, length(in_)) * smoothstep(0.4, 0.65, soft(p * 3.1 + 7.0)) * close_;
  colour += spark * window_ * (0.12 + 1.6 * high * (0.5 + 0.5 * sin(time * 2.0 + one * 40.0)));
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.4), 0.0);
  return colour * (1.0 + 0.3 * blaze);
}

// The clouds that lie on the floors and hang in the holes, seen along the ray up to what it met
vec4 cloudsOn(vec3 ro, vec3 rd, float to) {
  vec4 all = vec4(0.0);
  float shift = chance2(gl_FragCoord.xy + fract(time * 7.3) * 91.0), last = min(to, 8.0);
  for (int i = 0; i < 13; i++) {
    float share = (float(i) + shift) / 13.0, t = last * share * (0.35 + 0.65 * share);
    vec3 p = ro + rd * t;
    float number = floor(p.z / STEP + 0.72), above = number * STEP - p.z, lies = smoothstep(0.02, 0.25, above) * smoothstep(0.95, 0.35, above);
    if (lies < 0.01) continue;
    vec2 off = p.xy - wayAt(number * STEP);
    float r = length(off);
    float puff = soft(p * vec3(1.5, 1.5, 2.2) + vec3(time * 0.11, number * 5.0, 0.0)) * 0.62 + soft(p * vec3(4.1, 4.1, 5.0) - vec3(0.0, time * 0.17, number)) * 0.38;
    float thick = smoothstep(0.44, 0.78, puff + 0.12 * smoothstep(0.3, 1.5, r)) * lies * smoothstep(0.15, 0.9, r) * smoothstep(0.1, 0.8, t);
    vec3 night, glow, spark;
    skyAt(p.z, night, glow, spark);
    // Lightning wakes one bank after the other
    float flash = thunder * smoothstep(0.6, 0.85, soft(vec3(p.xy * 0.7, number * 3.0 + time * 2.3)));
    vec3 colour = night * 1.6 + glow * (0.07 + 0.2 * puff * puff + 0.9 * flash) + spark * 0.05 * bass;
    float solid = thick * 0.42 * (1.0 - all.a);
    all += vec4(colour * solid, solid);
  }
  return all;
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 at = (2.0 * (gl_FragCoord.xy + (fract(time * vec2(1331.7, 977.3)) - 0.5) * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), halo = vec3(0.0), night, glow, spark;
  float t = march(eye, rd, pixel, halo), far = t > 0.0 ? t : FAR;
  skyAt(eye.z + rd.z * far, night, glow, spark);
  // What is far away lies in the haze of its own sky
  vec3 haze = night * 1.1 + glow * 0.05, colour = haze;
  if (t > 0.0) {
    vec3 p = eye + rd * t;
    colour = mix(shade(p, rd, normalAt(p, max(t * pixel * 2.2, 6e-4), t * pixel), t * pixel), haze, 1.0 - exp(-pow(t * 0.17, 2.0) * 1.7));
  }
  vec4 cloud = cloudsOn(eye, rd, far);
  colour = colour * (1.0 - cloud.a) + cloud.rgb + halo;
  // The glow of the skies still to come, far down the way
  vec3 deepest = eye + vec3(0.0, 0.0, 9.0);
  deepest.xy = wayAt(deepest.z);
  float miss = length(cross(deepest - eye, rd)) / 9.0;
  vec3 lastNight, lastGlow, lastSpark, nearSpark;
  skyAt(deepest.z, lastNight, lastGlow, lastSpark);
  skyAt(eye.z + 1.5, night, glow, nearSpark);
  colour += lastGlow * (0.004 / (miss + 0.012) + 0.05 * exp(-miss * 9.0)) * (0.8 + 0.5 * beat) * smoothstep(4.0, FAR, far);
  // Drops of light that fall with the eye
  for (int i = 0; i < 3; i++) {
    float layer = float(i), run = fract(time * 0.13 + layer / 3.0), near = mix(7.0, 0.5, run);
    vec2 cell = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.13 + layer / 3.0) * 5.0, id = floor(cell), in_ = fract(cell) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.8, one) * nearSpark * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.2 + high) * 0.0009 / (dot(in_, in_) + 0.0009);
  }
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
