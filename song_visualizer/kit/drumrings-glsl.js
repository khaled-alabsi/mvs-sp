// How the rings on rings of the effect `drumrings` are marched and lit. Each is dark struck metal in sliding oil colours, with a line of light in it and a crown
// of lamps, each of which plays one band of the song. A kick runs as a flash from the great rings into the small ones, an echo that never ends. Coloured
// mist hides what is still to come.
import {FORMS} from "./drumrings-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 sun;
uniform mat3 turn;
uniform float lens, wake, blaze, storm, waveAt, waveOn, hue;
uniform vec3 tints[4];                    // the night, the light at the end, the strong light, the light in the rings
uniform sampler2D named;

const float FAR = 5.5;                    // behind it the haze is closed

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}

// The colours of oil on dark metal: they change with the angle one looks at it, and wander
vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.02, 0.3, 0.66) + thickness + hue));
  return film * film * 1.1 + 0.02;
}

// The mist behind everything, seen from the eye: banks that slide over each other, lit from behind in a storm
vec3 skyAt(vec3 look) {
  vec2 at = look.xy / max(look.z, 0.2);
  float slow = time * 0.05, bank = soft(vec3(at * 1.5, slow)) * 0.6 + soft(vec3(at * 3.4 + 7.0, slow * 1.7)) * 0.28 + soft(vec3(at * 7.5, slow * 2.3)) * 0.12;
  float other = soft(vec3(at * 1.1 + 20.0, slow * 0.8));
  vec3 sky = tints[0] * (0.12 + 1.2 * bank * bank) + filmOf(0.5 * other + 0.6 * bank) * tints[3] * pow(bank, 4.0) * 0.35;
  float lit = soft(vec3(at * 1.6 - 9.0, time * 1.1)) * 0.6 + soft(vec3(at.yx * 3.7, time * 1.7)) * 0.4;
  return sky + (tints[1] * 0.3 + 0.02) * storm * smoothstep(0.42, 0.85, lit) * bank;
}

float march(vec3 ro, vec3 rd, float pixel, inout vec3 halo) {
  float t = 0.02 * unit;
  for (int i = 0; i < 110; i++) {
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.6) return t;
    // The lamps shine into the air round them
    if (met < 1.5) halo += mix(tints[3], tints[1], fract(lamp * 1.7 + skin.z * 0.37)) * bead * lamp * lamp * exp(-d / skin.w * 0.9) * min(d / unit, 0.06) * 2.2 * exp(-t / unit * 0.5) * smoothstep(0.2, 1.0, t / unit);
    t += d;
    if (t > FAR * unit) return -1.0;
  }
  return t;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, vec3 look, float e) {
  map(p, e);
  float facing = clamp(dot(n, -rd), 0.0, 1.0);
  if (met > 1.5) {
    vec2 place = vec2(own.x / 1.6 + 0.5, own.y / 0.4 + 0.5);
    float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
    return filmOf(0.5 * facing + own.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
  }
  vec4 on = skin;
  float ball = bead, play = lamp, wide = on.w, open_ = 0.0;
  for (int i = 1; i <= 4; i++) { float h = wide * 0.35 * exp2(float(i)); open_ += clamp(map(p + n * h, e) / (h * 0.7), 0.0, 1.0) / 4.0; }
  float key = max(dot(n, sun), 0.0), lit = 1.0, go = 0.03 * unit;
  if (key > 0.04) for (int i = 0; i < 8; i++) {
    float d = map(p + n * 0.01 * unit + sun * go, e);
    lit = min(lit, 11.0 * d / go);
    if (lit < 0.03 || go > 2.0 * unit) break;
    go += clamp(d, 0.08 * unit, 0.5 * unit);
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  vec3 halfway = normalize(sun - rd), inward = normalize(goal - p);
  float close_ = smoothstep(0.4, 0.08, e / wide), number = chance(on.z);

  // The metal: fine grain across it, as if turned and struck, and banks of deep shadow
  float grain = mix(0.5, soft(vec3(cos(on.x) * 2.5, on.y * 60.0, sin(on.x) * 2.5 + on.z)) * 0.6 + soft(vec3(on.x * 9.0, on.y * 14.0, on.z)) * 0.4, close_);
  float veil = smoothstep(0.25, 0.62, soft(vec3(on.z * 1.7, on.y * 3.0 - time * 0.16, 3.0)));
  vec3 film = filmOf(0.5 * (1.0 - facing) + 0.3 * number + 0.25 * on.y + 0.16 * grain);
  vec3 colour = film * (0.4 + 0.8 * grain) * tints[2] * key * lit * mix(0.14, 0.95, veil);
  colour += (film * 0.7 + 0.25) * tints[2] * pow(max(dot(n, halfway), 0.0), 60.0) * lit * (0.3 + 0.9 * veil) * 1.5;
  colour += film * pow(1.0 - facing, 2.5) * (tints[2] * 0.3 + tints[1] * 0.45 + 0.03) * open_ * mix(0.35, 1.2, veil);
  colour += film * tints[1] * max(dot(n, inward), 0.0) * open_ * 0.5 + film * (tints[0] * 1.6 + 0.008) * open_;
  colour += skyAt(reflect(look, vec3(0.0, 0.0, -1.0)) + n * 0.4) * film * 0.7 * open_;

  // The line of light along the ring, and the flash of a kick, that goes on into each smaller ring
  float wave = waveOn * exp(-pow((on.y - waveAt) * 1.6, 2.0)), line = pow(abs(cos(on.x * 1.5)), 260.0) * close_;
  float run = storm * smoothstep(0.55, 0.9, soft(vec3(on.y * 5.0 - time * 9.0, on.z * 3.1, 0.0)));
  vec3 inside = mix(tints[3], tints[1], clamp(0.8 * number + 0.4 * wave, 0.0, 1.0));
  colour += inside * line * (0.12 + 0.7 * mid + 3.0 * wave + 2.0 * run) + inside * (0.35 * wave + 0.25 * run) * (0.4 + 0.6 * grain) * facing;
  // The lamps: dark cages with a fire in them
  float cage = smoothstep(0.1, 0.5, abs(sin(on.x * 4.0) * cos(on.y * 144.0))), fire = 0.04 + 1.5 * play * play + 0.8 * wave;
  colour = mix(colour, colour * 0.35, ball * (1.0 - cage) * close_);
  colour += mix(tints[3], tints[1], fract(play * 1.7 + on.z * 0.37)) * ball * ball * mix(0.7, cage, close_) * fire * (0.25 + 0.75 * facing);
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.45), 0.0);
  // What passes close by the eye stays a dark shape with a bright edge
  float near = length(p - eye) / unit;
  colour *= mix(0.25, 1.0, smoothstep(0.1, 0.8, near));
  return colour * (0.9 + 0.3 * blaze);
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 look = normalize(vec3(at * lens, 1.0)), rd = normalize(turn * look), halo = vec3(0.0);
  float t = march(eye, rd, pixel, halo);
  vec3 toGoal = goal - eye;
  float miss = length(toGoal - rd * max(dot(toGoal, rd), 0.0)) / unit, ahead = smoothstep(0.0, 0.4, dot(rd, normalize(toGoal)));
  float bank = soft(vec3(look.xy * 3.5 + 5.0, time * 0.13)) * 0.6 + soft(vec3(look.xy * 8.0, time * 0.21)) * 0.4;
  vec3 haze = skyAt(look) + tints[1] * 0.04 * bank, colour = haze;
  if (t > 0.0) {
    vec3 p = eye + rd * t;
    colour = shade(p, rd, normalAt(p, max(t * pixel * 0.8, 2e-4 * unit), t * pixel), look, t * pixel);
    colour = mix(colour, haze, 1.0 - exp(-pow(t / unit * (0.2 + 0.3 * bank), 2.0) * 1.6));
  }
  colour += halo;
  // The light everything runs into
  colour += tints[1] * (0.007 / (miss + 0.03) + 0.05 * exp(-miss * 5.0)) * (0.8 + 0.5 * beat) * ahead;
  // Sparks that come up from it
  for (int i = 0; i < 3; i++) {
    float layer = float(i), run = fract(time * 0.13 + layer / 3.0), near = mix(7.0, 0.5, run);
    vec2 cell = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.13 + layer / 3.0) * 5.0, id = floor(cell), in_ = fract(cell) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.78, one) * tints[3] * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.2 + high) * 0.0009 / (dot(in_, in_) + 0.0009);
  }
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
