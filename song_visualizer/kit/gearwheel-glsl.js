// How the rooms and wheels of the effect `gearwheel` are marched and lit. A look runs along a straight line of the curved space: eye * cosh(t) + look * sinh(t).
// The wheels are black metal grown like bone, with an oil film that differs from wheel to wheel; 64 lamps on each outer rim play the 64 bands of the song, light
// runs round the inner rims, and each kick goes out from the eye as a shell of light through all rooms ahead. Far away lies coloured mist.
import {FORMS} from "./gearwheel-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec4 eye, right_, above_, ahead_; // the eye's place and its three directions, each of four numbers
uniform vec4 sunAt, endAt;                // two places at the very end of the space, where light comes from: the strong light, the end of the way
uniform float lens, wake, blaze, streak, waveAt, waveOn, hue;
uniform vec3 tints[4];                    // the night, the light at the end, the strong light, the lamps
uniform sampler2D named;

const float FAR = 5.6;                    // behind it the mist is closed

float times(vec4 a, vec4 b) { return dot(a.xyz, b.xyz) - a.w * b.w; }

vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.31, 0.64) + thickness + hue));
  return film * film * 1.1 + 0.02;
}

vec3 mistAt(vec3 look) {
  float slow = time * 0.05, bank = soft(look * 2.3 + slow) * 0.6 + soft(look * 5.9 + vec3(slow * 1.7, 0.0, 4.0)) * 0.4;
  return tints[0] * (0.15 + 2.0 * bank * bank) + filmOf(0.8 * bank) * tints[3] * pow(bank, 4.0) * 0.4;
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 look = normalize(vec3(at * lens, 1.0));
  vec4 go = right_ * look.x + above_ * look.y + ahead_ * look.z;
  vec3 mist = mistAt(look), colour = mist;

  // 1. Along the look; in this space things shrink with sinh(t)
  float t = 0.02, d = 1.0;
  bool found = false;
  for (int i = 0; i < 150; i++) {
    float wide = sinh(t);
    d = map(eye * cosh(t) + go * wide, look * t);
    if (d < wide * pixel * 0.45) { found = true; break; }
    t += d;
    if (t > FAR) break;
  }

  if (found) {
    float wide = sinh(t), e = max(wide * pixel * 0.8, 4e-4);
    vec4 p = eye * cosh(t) + go * wide, on = eye * wide + go * cosh(t);
    map(p, look * t);
    float thing = met, number = wheel;
    vec3 is = own;
    // Two directions across the look stay the same all along it
    vec3 side = normalize(cross(look, vec3(0.13, 1.0, 0.07))), high_ = cross(side, look);
    vec4 b1 = right_ * side.x + above_ * side.y + ahead_ * side.z, b2 = right_ * high_.x + above_ * high_.y + ahead_ * high_.z;
    vec2 k = vec2(1.0, -1.0) * e;
    #define TAP(s) map(p + on * (s).x + b1 * (s).y + b2 * (s).z, look * (t + (s).x) + side * (s).y + high_ * (s).z)
    vec3 n = normalize(k.xyy * TAP(k.xyy) + k.yyx * TAP(k.yyx) + k.yxy * TAP(k.yxy) + k.xxx * TAP(k.xxx) + 1e-12);
    vec4 out_ = on * n.x + b1 * n.y + b2 * n.z;
    float facing = clamp(-n.x, 0.0, 1.0);

    if (thing > 4.5) {
      vec2 place = vec2(is.x / 1.6 + 0.5, is.y / 0.4 + 0.5);
      float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
      colour = filmOf(0.5 * facing + is.x * 0.2) * (0.06 + 0.5 * pow(1.0 - facing, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
    } else {
      // 2. The two lights, from the end of the space
      vec4 sun4 = sunAt / -times(sunAt, p) - p, end4 = endAt / -times(endAt, p) - p;
      vec3 sun = normalize(vec3(times(sun4, on), times(sun4, b1), times(sun4, b2))), end_ = normalize(vec3(times(end4, on), times(end4, b1), times(end4, b2)));
      float open_ = 0.0, lit = 1.0, key = max(dot(n, sun), 0.0);
      for (int i = 1; i <= 3; i++) { float h = 0.022 * exp2(float(i)); open_ += clamp(map(p * cosh(h) + out_ * sinh(h), vec3(9.0)) / (h * 0.75), 0.0, 1.0) / 3.0; }
      if (key > 0.03) {
        vec4 from = p + out_ * 0.012, to = on * sun.x + b1 * sun.y + b2 * sun.z;
        float way = 0.03;
        for (int i = 0; i < 12; i++) {
          float free = map(from * cosh(way) + to * sinh(way), vec3(9.0));
          lit = min(lit, 11.0 * free / way);
          if (lit < 0.03 || way > 1.6) break;
          way += clamp(free, 0.03, 0.3);
        }
      }
      lit = smoothstep(0.0, 1.0, max(lit, 0.0));
      vec3 halfway = normalize(sun - vec3(1.0, 0.0, 0.0));

      // 3. The metal: grown, scratched round the wheel, an oil film of its own for each wheel
      float isWheel = step(thing, 2.5), fine = clamp(0.012 / e - 0.4, 0.0, 1.0);
      float grain = soft(vec3(is.x * 30.0, is.y * 3.0, number * 5.0 + thing)), stain = soft(vec3(is.x * 2.0, is.y * 0.8 + time * 0.1, number * 3.0));
      vec3 film = filmOf(0.45 * (1.0 - facing) + 0.083 * number + 0.35 * stain + 0.2 * thing);
      // Each part of the song keeps to its own three colours, the film only plays between them
      film = mix((tints[1] * film.r + tints[3] * film.g + tints[2] * film.b * 0.6) * 0.75, film, 0.28);
      float dull = mix(1.0, 0.5 + grain, fine * isWheel);
      vec3 skin = mix(vec3(0.05), film * 0.55, 0.35 + 0.65 * pow(1.0 - facing, 1.5)) * dull;
      colour = skin * tints[2] * key * lit * 2.3;
      colour += (film * 0.7 + 0.3) * tints[2] * pow(max(dot(n, halfway), 0.0), 45.0) * lit * 0.9 * dull;
      colour += film * tints[1] * pow(max(dot(n, end_), 0.0), 1.5) * open_ * 0.5 + film * pow(1.0 - facing, 3.0) * open_ * (tints[1] * 0.35 + tints[0]);
      colour += skin * tints[0] * 3.0 * open_;

      // 4. Its light: 64 lamps on the outer rim, light that runs round the inner one, edges of the vanes
      // Close to the eye it would wash the whole picture white on every kick
      float shell = waveOn * 0.55 * exp(-pow((t - waveAt) * 2.8, 2.0)) * smoothstep(0.7, 1.8, t);
      vec3 glow = mix(tints[3], tints[1], 0.5 + 0.5 * sin(number * 2.1));
      if (thing < 1.5) {
        float lane = is.x / TURN * 64.0, play = bands[int(mod(floor(lane), 64.0))];
        vec2 bead = vec2((fract(lane) - 0.5) * 0.9, sin(is.y * 0.5 + 0.8) * 1.4);
        float lamp = mix(0.12, smoothstep(0.34, 0.08, length(bead)), fine), long_ = smoothstep(0.5, 0.1, abs(bead.y)) * 0.4;
        colour += glow * mix(lamp, long_, streak) * (0.15 + 3.4 * play * play + 1.8 * shell + 1.1 * streak);
      } else if (thing < 2.5) {
        float run = pow(0.5 + 0.5 * cos(is.x * 2.0), 8.0);
        colour += glow.brg * smoothstep(0.55, 0.1, abs(sin(is.y * 0.5))) * (0.05 + 0.9 * run * (0.4 + mid) + 1.2 * shell + 0.6 * streak);
      } else if (thing < 3.5) {
        float brink = smoothstep(0.35, 0.0, abs(is.y - blade));
        colour = colour * 0.6 + film * tints[1] * pow(max(dot(vec3(1.0, 0.0, 0.0), end_), 0.0), 2.0) * 0.12 + glow * brink * (0.12 + 0.8 * high + 0.9 * shell);
      } else {
        float bead = pow(0.5 + 0.5 * sin(is.y * 40.0 - time * 1.2), 6.0);
        colour += glow * bead * (0.03 + 0.35 * bass + 0.9 * shell) * mix(0.3, 1.0, fine);
      }
    }
    colour *= mix(0.12, 1.0, thing > 4.5 ? 1.0 : smoothstep(0.08, 0.4, t));
    // The mist lets light through from the end of the way, so far rooms stand dark before it
    colour *= colour / (colour + 0.11) * 1.45;        // what is dim goes dark, the lamps stay
    colour /= 1.0 + max(max(colour.r, max(colour.g, colour.b)) - 0.8, 0.0) * 0.7;        // and never burn out
    vec3 deep = mist * 0.9 + tints[1] * 0.05 * pow(max(dot(look, vec3(0.0, 0.0, 1.0)), 0.0), 2.0);
    colour = mix(colour, deep, 1.0 - exp(-pow(t * 0.42, 2.2)));
  }

  // 5. The light at the end of the way, and motes that come from it
  vec3 to = normalize(vec3(times(endAt, right_), times(endAt, above_), times(endAt, ahead_)));
  float miss = length(look - to * dot(look, to)) + (dot(look, to) < 0.0 ? 9.0 : 0.0);
  colour += tints[1] * (0.006 / (miss + 0.03) + 0.1 * exp(-miss * 5.0)) * (0.6 + 0.7 * beat) * (found && t < 2.5 ? 0.3 : 1.0);
  for (int i = 0; i < 3; i++) {
    float layer = float(i), run = fract(time * 0.16 + layer / 3.0), near = mix(7.0, 0.5, run);
    vec2 cell = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.16 + layer / 3.0) * 5.0, id = floor(cell), in_ = fract(cell) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.82, one) * tints[3] * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.15 + high) * 0.0006 / (dot(in_, in_) + 0.0009);
  }
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.05), 0.0) * (1.0 + 0.3 * blaze);
  gl_FragColor = vec4(colour * wake, 1.0);
}`;
