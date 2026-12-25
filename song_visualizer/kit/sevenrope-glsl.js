// How the endless rope of the effect `sevenrope` is marched and lit: the wet dark sinews of something nobody knows. Colours slide over their skin as over
// oil, nerves glow in it, on each kick a pulse of light runs down all of them, a cold fire can take them, and rings of bone stand in the hole.
import {FORMS} from "./sevenrope-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 eye;
uniform mat3 turn;
uniform float lens, wake, blaze, fireFrom, fireTo, far_, waveAt, waveOn;
uniform vec3 sun, against;
uniform vec3 tints[4];                    // the night, the light at the end, the strong light, the second light
uniform sampler2D named;

vec3 roomAt(vec3 rd, bool isRough) {
  float ahead = max(rd.z, 0.0);
  vec3 colour = tints[0] * (0.6 + 0.6 * rd.y) + tints[1] * (0.1 * pow(ahead, 3.0) + 0.55 * pow(ahead, 40.0));
  colour += tints[2] * (0.25 * pow(max(dot(rd, sun), 0.0), 5.0) + 1.1 * pow(max(dot(rd, sun), 0.0), 60.0)) + tints[3] * 0.5 * pow(max(dot(rd, against), 0.0), 8.0);
  if (!isRough) colour += tints[0] * 1.6 * smoothstep(0.45, 0.8, soft(rd * 2.2 + vec3(0.0, 0.0, time * 0.05)) * 0.7 + soft(rd * 5.0) * 0.3);
  return colour;
}

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}

// The colours of a skin as thin as oil on water: they change with the angle one looks at it, and wander
vec3 filmOf(float which, float thick) {
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.31, 0.64) + which / 7.0 + thick));
  return film * film * 1.15 + 0.02;
}
vec3 fireAt(float hot) { return mix(mix(tints[3] * 0.12, tints[1] * 0.8, smoothstep(0.3, 0.75, hot)), vec3(0.95, 1.0, 1.0), smoothstep(0.75, 1.0, hot) * 0.6); }
float burning(float z) { return smoothstep(fireFrom - 1.2, fireFrom + 1.2, z) * smoothstep(fireTo + 1.2, fireTo - 1.2, z); }

float march(vec3 ro, vec3 rd, float pixel, inout vec3 halo) {
  float t = 0.03;
  for (int i = 0; i < 150; i++) {
    vec3 p = ro + rd * t;
    float d = map(p, t * pixel);
    if (d < t * pixel * 0.7) return t;
    if (t > far_) return -1.0;
    float hot = fireTo > fireFrom ? burning(p.z) : 0.0;
    if (hot > 0.0) {
      float tongue = soft(vec3(p.xy * 2.6, p.z * 1.6 - time * 6.0)) * 0.65 + soft(vec3(p.xy * 6.0, p.z * 3.0 - time * 11.0)) * 0.35;
      halo += fireAt(tongue) * hot * min(d, 0.2) * exp(-d * 5.0) * smoothstep(0.5, 0.8, tongue) * (0.22 + 0.25 * beat);
    }
    if (met > 2.5 && met < 3.5) halo += tints[1] * own.y * own.y * own.x * min(d, 0.04) * exp(-d * 26.0) * 0.8;
    t += min(d, 0.7);
  }
  return t;
}

vec3 metal(vec3 base, vec3 n, vec3 rd, float open_, float lit, float rough) {
  vec3 mirrored = roomAt(reflect(rd, n), rough > 0.5), halfway = normalize(sun - rd);
  float facing = clamp(dot(n, -rd), 0.0, 1.0);
  vec3 colour = base * (mirrored * 1.9 + tints[2] * (0.6 * max(dot(n, sun), 0.0) * lit + 1.7 * lit * pow(max(dot(n, halfway), 0.0), mix(90.0, 14.0, rough))) + tints[3] * 0.5 * max(dot(n, against), 0.0) + 0.04);
  return colour * (0.25 + 0.75 * open_) + base * tints[2] * pow(1.0 - facing, 4.0) * 0.5 * open_;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float e, float pixel) {
  map(p, e);
  float thing = met;
  vec2 which = kinds;
  vec3 at = own;
  float open_ = 0.0;
  for (int i = 1; i <= 4; i++) { float h = 0.012 * exp2(float(i) * 1.15) ; open_ += clamp(map(p + n * h, e) / (h * 0.62), 0.0, 1.0) / 4.0; }
  float lit = 1.0, go = 0.02 + 0.03 * chance2(gl_FragCoord.xy + fract(time * 7.3) * 91.0);
  for (int i = 0; i < 16; i++) {
    float d = map(p + n * 0.01 + sun * go, e);
    lit = min(lit, 13.0 * d / go);
    if (lit < 0.03 || go > 2.5) break;
    go += clamp(d, 0.03, 0.35);
  }
  lit = smoothstep(0.0, 1.0, max(lit, 0.0));
  float facing = clamp(dot(n, -rd), 0.0, 1.0), key = max(dot(n, sun), 0.0), second = max(dot(n, against), 0.0), edge = pow(1.0 - facing, 3.0);
  vec3 halfway = normalize(sun - rd), bone = vec3(0.62, 0.56, 0.5);
  float glint = pow(max(dot(n, halfway), 0.0), 50.0) * lit;
  if (thing > 3.5) {
    vec2 on = vec2(at.x / 1.5 + 0.55, at.y / 0.375 + 0.5);
    float letter = on.x > 0.0 && on.x < 1.0 && on.y > 0.0 && on.y < 1.0 ? texture2D(named, on).r : 0.0;
    return metal(bone * mix(0.35, 0.8, soft(at * 16.0)), n, rd, open_, 1.0, 0.6) + (tints[1] + 0.25) * letter * 1.2;
  }
  if (thing > 2.5) return metal(bone, n, rd, open_, lit, 0.6) + tints[1] * (0.15 + 2.2 * at.y) * at.x * at.x;
  if (thing > 1.5) {
    float pore = 0.6 * smoothstep(0.6, 0.8, soft(vec3(at.x * 38.0, at.y * 90.0, at.z)));
    return metal(bone * (1.0 - 0.5 * pore) * (0.6 + 0.6 * soft(vec3(at.x * 4.0, at.y * 9.0, at.z))), n, rd, open_, lit, 0.7);
  }

  // A sinew. Seen from far its fibres and nerves melt into one sheen
  float close_ = smoothstep(0.2, 0.03, e / max(at.z, 1e-4));
  float fine = mix(0.5, 0.5 + 0.5 * sin(at.x * 26.0 - at.y * 15.0), close_);
  float warp = soft(vec3(p.xy * 1.7, p.z * 0.9 - time * 0.12)), film_ = 0.75 * (1.0 - facing) + 0.55 * warp + 0.05 * time + 0.06 * p.z;
  // The skin of the strand, and while the eye dives more and more that of the strand's own strand
  float over = smoothstep(0.25, 1.0, dive);
  float near = length(p - eye);
  // Close to the eye it is cold: a warm pale skin that near would look like a body of home
  vec3 film = mix(filmOf(which.x, film_), filmOf(which.y, film_), over), cold = mix(vec3(0.3, 1.0, 1.1), vec3(1.0), smoothstep(0.9, 2.6, near));
  film *= cold;
  float deep = open_ * open_;
  vec3 colour = film * (0.1 + 0.12 * fine) * (tints[2] * key * lit * 1.5 + tints[3] * second * 0.9 * open_ + tints[0] * 2.0 * deep);
  // It is wet: hard small lights, and at its edge the oil shines in all its colours
  colour += film * edge * (0.25 + tints[2] * 0.55 + tints[3] * 0.5) * deep * 1.3;
  colour += (film * 0.5 + 0.5) * tints[2] * glint * 1.5 + film * roomAt(reflect(rd, n), true) * (0.35 + 0.9 * edge) * deep;
  colour += film * (0.25 + 0.3 * fine) * tints[2] * (0.45 + 0.4 * beat) * facing * open_ / (0.4 + near * near * 0.6);
  colour += film * tints[2] * pow(facing, 60.0) * open_ / (0.5 + near * near) * 0.8;
  // Banks of deep shadow lie over it and wander: what is in them shows only its own light
  float veil = smoothstep(0.34, 0.66, soft(vec3(p.xy * 0.75 + 3.0, p.z * 0.5 - time * 0.22)));
  colour *= mix(0.14, 1.15, veil);
  // Lit spots in rows, each in a dark ring, as on the skin of an animal of the deep sea. They open and close one after the other
  float row = sin(at.x * 4.0 + at.y * 0.9) * sin(at.y * 3.2 - at.x), blink = 0.5 + 0.5 * sin(at.y * 1.3 - time * 2.1 + which.x * 1.7);
  float spot = smoothstep(0.9 - 0.16 * blink, 1.0, row) * close_, ring = smoothstep(0.45, 0.75, row) * close_;
  colour *= 1.0 - 0.75 * ring;
  colour += mix(tints[1], film, 0.35) * spot * (0.35 + 1.5 * blink * blink * (0.35 + high) + 0.7 * beat) * (0.4 + 0.6 * open_);
  // The nerves: thin glowing lines that wander over it, and knots of light where they cross. A pulse runs down them on each kick
  float bow = 1.2 * sin(at.y * 2.0 + at.x), one = abs(sin(at.x * 1.5 + at.y * 2.0 + bow)), two = abs(sin(at.x * 2.5 - at.y * 1.0 - bow * 0.7));
  float line = max(smoothstep(0.09, 0.0, one), 0.7 * smoothstep(0.1, 0.0, two)) * close_, knot = smoothstep(0.4, 0.0, one + two) * close_;
  float wave = waveOn * exp(-pow((p.z - waveAt) * 0.75, 2.0));
  vec3 nerve = mix(tints[1], tints[3], 0.5 + 0.5 * sin(p.z * 0.5 + time * 0.4 + which.x)) * cold + (1.0 - cold.r) * vec3(0.0, 0.3, 0.32);
  colour += nerve * (line * (0.1 + 0.55 * mid + 2.6 * wave) + knot * (0.25 + 1.6 * high + 2.0 * wave)) * (0.35 + 0.65 * open_);
  // Light comes from inside, out of the seams between them
  float seam = 1.0 - open_;
  colour += nerve * seam * seam * (0.16 + 0.8 * bass * bass + 0.45 * beat + 1.2 * wave);
  float hot = fireTo > fireFrom ? burning(p.z) : 0.0;
  if (hot > 0.0) {
    float tongue = soft(vec3(p.xy * 2.4, p.z * 1.1 - time * 5.0)) * 0.6 + soft(vec3(p.xy * 5.0, p.z * 2.6 - time * 9.0)) * 0.4;
    colour = mix(colour, fireAt(clamp(tongue * 1.25 + 0.25 * beat - 0.35 * (1.0 - open_), 0.0, 1.0)) * (0.1 + 1.6 * tongue * tongue), hot * 0.85);
  }
  return colour * (1.0 + 0.35 * blaze);
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), halo = vec3(0.0);
  float t = march(eye, rd, pixel, halo);
  vec3 sky = roomAt(rd, false), colour = sky;
  if (t > 0.0) {
    vec3 p = eye + rd * t;
    colour = shade(p, rd, normalAt(p, max(t * pixel * 0.6, 2e-4), t * pixel), t * pixel, pixel);
    // What lies ahead is half hidden: banks of coloured mist, and behind them the light all of it runs into
    float bank = soft(vec3(rd.xy * 3.0 + 7.0, time * 0.17)) * 0.6 + soft(vec3(rd.xy * 7.0, time * 0.29 + 3.0)) * 0.4;
    float hidden = 1.0 - exp(-max(t - 0.8, 0.0) * (0.09 + 0.22 * bank * bank));
    colour = mix(colour, roomAt(rd, true) * 0.75 + mix(tints[3], tints[1], bank) * 0.09, hidden);
  }
  colour += halo;
  // Sparks that come up from the light
  for (int i = 0; i < 3; i++) {
    float layer = float(i), run = fract(time * 0.13 + layer / 3.0), near = mix(7.0, 0.5, run);
    vec2 cell = at * lens * near * 1.6 + layer * 17.0 + floor(time * 0.13 + layer / 3.0) * 5.0, id = floor(cell), in_ = fract(cell) - 0.5;
    float one = chance2(id);
    in_ += (vec2(fract(one * 17.0), fract(one * 31.0)) - 0.5) * 0.7;
    colour += step(0.72, one) * tints[1] * smoothstep(0.0, 0.3, run) * smoothstep(1.0, 0.8, run) * (0.25 + high) * 0.0011 / (dot(in_, in_) + 0.0009);
  }
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
