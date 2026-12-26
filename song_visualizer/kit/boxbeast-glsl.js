// How the folded city of the effect `boxbeast` is marched and lit: bone, copper and green stone, a strong light from one side with shadows, warm
// light that burns inside its folds and runs through them on the kicks, a paper lantern, and haze that carries the colour of the hour.
import {FORMS} from "./boxbeast-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${FORMS}
uniform vec3 eye;
uniform mat3 turn;
uniform float lens, wake, blaze, glowing, waveFrom, waveAt, waveOn, lanternLight, lampLight;
uniform vec3 lampAt;
uniform vec3 tints[7];                    // bone, copper, deep stone, the burning folds, the haze, the strong light, the light from the other side
uniform sampler2D named;

vec3 normalAt(vec3 p, float e) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, e) + k.yyx * map(p + k.yyx * e, e) + k.yxy * map(p + k.yxy * e, e) + k.xxx * map(p + k.xxx * e, e) + 1e-9);
}

float march(vec3 ro, vec3 rd, float from, float pixel, int most, float far, out float steps) {
  float t = from;
  steps = 0.0;
  for (int i = 0; i < 150; i++) {
    if (i >= most || t > far) break;
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.6) return t;
    t += d * 0.92;
    steps += 1.0;
  }
  return t > far ? -1.0 : t;
}

vec3 shade(vec3 p, vec3 rd, vec3 n, float t, float pixel, float steps, bool isFirst) {
  float e = t * pixel;
  map(p, e);
  float thing = met, number = ribNumber, about = ribRound;
  vec4 went = trap;
  float sharp = smoothstep(0.03, 0.004, e);
  float grain = mix(0.5, soft(p * 38.0) * 0.6 + soft(p * 95.0) * 0.4, sharp), large = soft(p * 2.3) * 0.6 + soft(p * 6.0) * 0.4;
  vec3 base, glow = vec3(0.0);
  float metal = 0.0, rough = 0.6;

  // The light that runs along the way with the kicks
  float wave = waveOn * exp(-pow((abs(p.z - waveFrom) - waveAt) * 1.3, 2.0));
  if (thing < 0.5) {
    // The folds round the point take part in its colour, so stone finer than the picture's points gets one calm tone
    vec3 u = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))) * e * 6.0, v = cross(n, u);
    for (int i = 0; i < 6; i++) { float turned = float(i) * 1.0472; city(p + u * cos(turned) + v * sin(turned), e); went += trap; }
    went /= 7.0;
    float one =clamp(went.x * 1.1, 0.0, 1.0), two = clamp(sqrt(went.w) * 1.05, 0.0, 1.0), three = clamp(went.z * 1.3, 0.0, 1.0);
    base = mix(tints[2], tints[0], smoothstep(0.18, 0.62, two));
    base = mix(base, tints[1], smoothstep(0.45, 0.08, one) * 0.85);
    base = mix(base, tints[2] * 1.6, smoothstep(0.3, 0.05, three) * 0.6);
    metal = smoothstep(0.45, 0.08, one) * 0.8;
    rough = mix(0.65, 0.28, metal);
    base *= 0.62 + 0.55 * grain * (0.6 + 0.8 * large);
    // The deepest folds burn
    float seam = smoothstep(0.02, 0.0, went.y) * smoothstep(0.35, 0.75, soft(p * 1.1 + 7.0)) + 1.4 * smoothstep(0.1, 0.02, sqrt(went.w));
    glow = tints[3] * seam * (glowing * (0.35 + 1.1 * bass + 0.5 * beat) + 3.0 * wave);
  } else if (thing < 1.5) {
    float level = bands[int(mod(number, 64.0))];
    float groove = smoothstep(0.3, 0.0, abs(sin(about * 9.0 + soft(p * 5.0) * 2.0))) * sharp;
    base = mix(tints[0], tints[0] * vec3(0.55, 0.42, 0.3), clamp(large * 0.8 + groove * 0.35 - 0.1, 0.0, 1.0)) * (0.75 + 0.4 * grain);
    float tip = smoothstep(1.6, 2.7, abs(about));
    glow = tints[3] * (tip * level * level * 3.2 + wave * 0.35) * glowing;
    base *= 0.72;
    rough = 0.42;
  } else if (thing < 2.5) {
    vec3 v = (p - lantern) / lanternWide;
    float paper = step(abs(v.y), 0.98);
    float cane = smoothstep(0.35, 0.8, cos(v.y * 22.0)) * 0.35 + smoothstep(0.9, 1.0, cos(atan(v.z, v.x) * 8.0)) * 0.3;
    base = mix(vec3(0.12, 0.05, 0.02), vec3(1.0, 0.55, 0.2), paper);
    glow = paper * vec3(1.0, 0.5, 0.17) * (1.15 - cane) * (0.7 + 0.45 * smoothstep(1.0, 0.0, abs(v.y + 0.2))) * lanternLight;
  } else if (thing > 4.5) {
    vec3 v = p - vec3(wayAt(nameZ), nameZ);
    vec2 on = vec2(0.5 - v.x / 0.56, v.y / 0.15 + 0.5);
    float letter = n.z < -0.4 && on.x > 0.0 && on.x < 1.0 && on.y > 0.0 && on.y < 1.0 ? texture2D(named, on).r : 0.0;
    base = mix(tints[1], tints[1] * 0.35, grain * 0.6);
    base = mix(base, vec3(1.0, 0.86, 0.62), letter);
    glow = vec3(1.0, 0.6, 0.25) * letter * 0.35;
    metal = 0.7 * (1.0 - letter); rough = 0.35;
  } else if (thing > 3.5) {
    float ring = smoothstep(0.35, 0.0, abs(fract(about * 9.0) - 0.5)) * sharp;
    base = mix(tints[0], tints[1], smoothstep(0.03, 0.3, about + 0.1 * large)) * (0.7 + 0.45 * grain) * (1.0 - 0.4 * ring);
    glow = tints[3] * smoothstep(0.05, 0.0, about) * (0.35 + 1.6 * beat);
    metal = smoothstep(0.03, 0.3, about) * 0.7; rough = 0.35;
  } else {
    // Dark iron and copper outside, and the nearer to its middle, the hotter
    vec3 v = (p - vec3(wayAt(hallZ), hallZ)) / 0.62;
    float r = length(v), hot = smoothstep(0.52, 0.42, r);
    base = mix(vec3(0.12, 0.07, 0.05), mix(tints[1], vec3(0.95, 0.62, 0.3), 0.4), smoothstep(0.1, 0.7, sqrt(went.w))) * (0.55 + 0.6 * grain);
    // The core lights the shells from within
    glow = base * vec3(1.0, 0.45, 0.14) * max(dot(n, -v / r), 0.0) * (1.6 + 3.0 * beat) * (1.0 - hot);
    glow += hot * mix(vec3(1.0, 0.2, 0.04), vec3(1.0, 0.72, 0.32), soft(v * 9.0 + time)) * (1.7 + 1.6 * beat + 0.3 * blaze);
    glow += vec3(1.0, 0.4, 0.1) * smoothstep(0.03, 0.0, went.y) * (0.2 + beat) * (1.0 - hot);
    metal = 0.7 * (1.0 - hot); rough = 0.28;
  }

  // How closed the place is, and the shadow of the strong light
  float open_ = 0.0;
  for (int i = 1; i <= 4; i++) { float h = 0.035 * float(i * i); open_ += clamp(map(p + n * h, h * 0.3) / h, 0.0, 1.0) / 4.0; }
  open_ = mix(open_ * open_, 1.0, 0.08);
  // The strong lamp hangs ahead in the way, out of the middle, so every form has a bright and a dark side
  vec3 toLamp = lampAt - p;
  float lampFar = length(toLamp);
  vec3 keyWay = toLamp / lampFar;
  float strength = lampLight * 3.7 / (2.4 + lampFar * lampFar * 0.6);
  float lit = 1.0, side = dot(n, keyWay);
  if (side > 0.0) {
    float go = 0.02 + e * 2.0;
    int most = isFirst ? 30 : 10;
    for (int i = 0; i < 30; i++) {
      if (i >= most) break;
      float h = map(p + n * (0.004 + e) + keyWay * go, go * 0.02);
      lit = min(lit, 11.0 * h / go);
      if (lit < 0.02 || go > lampFar) break;
      go += clamp(h, 0.02, 0.5);
    }
    lit = smoothstep(0.0, 1.0, lit);
  }
  vec3 halfway = normalize(keyWay - rd);
  float power_ = mix(220.0, 14.0, rough), facing = clamp(dot(n, -rd), 0.0, 1.0), rim = pow(1.0 - facing, 4.0);
  vec3 shine = mix(vec3(0.045), base, metal);
  vec3 colour = base * tints[5] * max(side, 0.0) * lit * strength * (1.0 - 0.6 * metal);
  colour += shine * tints[5] * pow(max(dot(n, halfway), 0.0), power_) * (power_ + 8.0) / 60.0 * lit * strength;
  colour += base * tints[6] * (0.32 + 0.68 * max(dot(n, normalize(vec3(-keyWay.x, 0.25, -keyWay.z * 0.4))), 0.0)) * open_ * 2.3;
  colour += base * tints[4] * (0.7 + 0.3 * n.y) * open_ * 0.8;
  colour += (tints[6] * 0.7 + tints[4]) * shine * rim * open_ * 2.0;
  // The lantern lights what is near it
  vec3 l = lantern - p;
  float far = dot(l, l);
  if (abs(thing - 2.0) > 0.5) colour += (base * max(dot(n, l) / sqrt(far + 1e-5), 0.0) + shine * 0.2) * vec3(1.0, 0.52, 0.2) * lanternLight * 0.34 / (0.06 + far) * (0.4 + 0.6 * open_);
  // And the heart what is round it
  if (hall > 0.02 && thing < 1.5) {
    vec3 h = vec3(wayAt(hallZ), hallZ) - p;
    float away = dot(h, h);
    colour += base * tints[3] * max(dot(n, h) / sqrt(away + 1e-5), 0.0) * hall * (0.9 + 2.2 * beat + blaze) / (0.35 + away * 0.5) * (0.3 + 0.7 * open_);
  }
  return colour + glow * (0.35 + 0.65 * open_) * (1.0 + blaze * 0.5);
}

void main() {
  // Each of the moments that are laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5;
  vec2 at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y, steps, spare;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0));
  float t = march(eye, rd, 0.01, pixel, 150, 26.0, steps);
  vec3 toLantern = lantern - eye;
  vec3 toLight = lampAt - eye;
  vec3 sky = tints[4] * (0.9 + 0.5 * rd.y) + tints[5] * 0.4 * pow(max(dot(rd, normalize(toLight)), 0.0), 9.0);
  vec3 colour = sky;
  if (t > 0.0) {
    vec3 p = eye + rd * t, n = normalAt(p, max(t * pixel * 6.0, 1e-4));  // over six points of the picture: a fold smaller than that would only speckle
    colour = shade(p, rd, n, t, pixel, steps, true);
    colour = mix(sky, colour, exp(-t * 0.14 - t * t * 0.008));
  } else t = 26.0;
  // The glow of the lantern and of the heart in the haze
  float b = dot(toLantern, rd), h = sqrt(max(dot(toLantern, toLantern) - b * b, 0.0)) + 0.05;
  if (lanternWide > 0.0) colour += vec3(1.0, 0.5, 0.18) * lanternLight * 0.011 * (atan((t - b) / h) + atan(b / h)) / h;
  b = dot(toLight, rd); h = sqrt(max(dot(toLight, toLight) - b * b, 0.0)) + 0.12;
  colour += tints[5] * (0.003 + 0.004 * beat) * (atan((t - b) / h) + atan(b / h)) / h;
  if (hall > 0.02) {
    vec3 v = vec3(wayAt(hallZ), hallZ) - eye;
    b = dot(v, rd); h = sqrt(max(dot(v, v) - b * b, 0.0)) + 0.35;
    colour += tints[3] * hall * (0.05 + 0.1 * beat + 0.05 * blaze) * (atan((t - b) / h) + atan(b / h)) / h;
  }
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
