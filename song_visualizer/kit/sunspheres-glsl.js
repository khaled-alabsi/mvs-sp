// How the packed balls of the effect `sunspheres` are marched and lit: each hall by the sun in it, brass, amber glass, black iron with
// burning seams, ice and red lacquer, with true reflections of the balls in each other, and haze that carries the light.
import {COMMON} from "./sunspheres-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${COMMON}
uniform vec3 eye;
uniform mat3 turn;
uniform float lens, blaze, shipLamp, keep, keepOn, nameOn;
uniform vec3 stones[10];             // of each kind of ball its two colours, dark and light
uniform sampler2D named;
uniform vec3 sunDay, sunNight, hazeDay, hazeNight;

// How far the night has come at a hall: 0 day, 1 night. It comes from behind
float nightOf(float number) { return smoothstep(0.6, -0.6, number - nightAt); }
// Each hall's sun has a hue of its own: gold, rose, white, lilac. At the end one sun is kept (its hall's number is \`keep\`)
vec3 lightOf(float number) {
  float turn_ = mod(number + 400.0, 4.0);
  vec3 own = turn_ < 0.5 ? vec3(1.15, 0.72, 0.36) : turn_ < 1.5 ? vec3(1.2, 0.5, 0.42) : turn_ < 2.5 ? vec3(0.92, 0.95, 1.05) : vec3(0.95, 0.6, 1.1);
  vec3 light = mix(own * sunDay * 1.25, sunNight, nightOf(number));
  return mix(light * (1.0 - 0.75 * keepOn), vec3(2.2, 1.15, 0.42) * keepOn, keepOn * step(abs(number - keep), 0.5));
}

vec3 normalAt(vec3 p, float e) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, e) + k.yyx * map(p + k.yyx * e, e) + k.yxy * map(p + k.yxy * e, e) + k.xxx * map(p + k.xxx * e, e));
}

// The light that hangs in the air of the halls along the ray, from the suns nearest to it
vec3 airlight(vec3 ro, vec3 rd, float t) {
  vec3 sum = vec3(0.0);
  vec3 z = intoHall(ro);
  float number = hallOf, scale = grow;
  float a = -number * TURN_, c = cos(a), s = sin(a);
  vec3 dir = vec3(c * rd.x - s * rd.y, s * rd.x + c * rd.y, rd.z * sincosFree(number));
  float far = t * scale;
  for (int j = 0; j < 5; j++) {
    vec3 v = z - SC[j];
    float b = dot(v, dir), h = sqrt(max(dot(v, v) - b * b, 0.0)) + 0.05 * CR[j];
    float share = (atan((far + b) / h) - atan(b / h)) / h * CR[j];
    float inside = smoothstep(1.9, 0.9, length(z - CC[j]) / CR[j]);            // only suns of this hall and through its necks
    sum += lightOf(number + hall0 + CN[j]) * share * mix(0.12, 1.0, inside);
  }
  return sum * 0.0085 * (1.0 + beat * 0.7);
}

struct Skin { vec3 base; vec3 glow; float metal; float rough; };

// What a ball is made of. u: the place in its stone, in its own measure
Skin skinOf(float kind, vec3 u, float number, float sharp) {
  float cold = nightOf(number);
  Skin s;
  float big = soft(u * 3.0 + kind * 7.0), small = mix(0.5, soft(u * 22.0 + kind * 3.0), sharp);
  s.glow = vec3(0.0);
  s.rough = 0.35; s.metal = 0.0;
  if (kind < 0.5) {                       // brass, turned on a lathe
    float ring = pow(0.5 + 0.5 * cos(u.z * 60.0), 12.0) * sharp;
    s.base = mix(stones[1], stones[0], ring * 0.7 + small * 0.25);
    s.metal = 0.85; s.rough = 0.18 + 0.25 * small;
  } else if (kind < 1.5) {                // amber glass with a light of its own in it
    s.base = mix(stones[2], stones[3], big);
    s.glow = mix(stones[2], stones[3], small) * (0.18 + 0.55 * mid) * (0.4 + big);
    s.metal = 0.25; s.rough = 0.08;
  } else if (kind < 2.5) {                // black iron, its seams still burn
    float seam = abs(soft(u * 4.5 + 3.0) + 0.35 * soft(u * 11.0) - 0.68);
    float line = smoothstep(0.035, 0.0, seam);
    s.base = vec3(0.045, 0.04, 0.045) * (0.6 + small * 0.9);
    s.glow = mix(stones[4], stones[5], line) * (line * 1.9 + smoothstep(0.12, 0.0, seam) * 0.14) * (0.25 + bass * 1.1 + beat * 0.6);
    s.metal = 0.4; s.rough = 0.4;
  } else if (kind < 3.5) {                // ice with bubbles and white cracks
    float crack = smoothstep(0.03, 0.0, abs(soft(u * 6.0 + 9.0) - 0.5)) * sharp;
    s.base = mix(stones[6], stones[7], big * big) + crack * 0.35;
    s.glow = stones[6] * 0.33 * (0.5 + high * 1.6);
    s.metal = 0.3; s.rough = 0.1;
  } else {                                // red lacquer with fine gold rings
    float ring = smoothstep(0.05, 0.0, abs(fract((u.x + 0.4 * soft(u * 1.5)) * 3.0) - 0.5) - 0.03) * sharp;
    s.base = mix(stones[8], stones[9], ring);
    s.metal = 0.15 + 0.6 * ring; s.rough = 0.15;
  }
  // The night: all of it freezes to dark blue glass, the seams go cold
  // Each kind keeps a shade of its own in it, from nearly black over violet to a pale ice
  vec3 deep = kind < 0.5 ? vec3(0.1, 0.2, 0.36) : kind < 1.5 ? vec3(0.03, 0.2, 0.34) : kind < 2.5 ? vec3(0.01, 0.014, 0.05) : kind < 3.5 ? vec3(0.3, 0.55, 0.7) : vec3(0.13, 0.07, 0.36);
  vec3 frozen = deep * (0.5 + 1.3 * big * big + 0.5 * small);
  float rime = smoothstep(0.55, 0.8, soft(u * 8.0) * 0.6 + small * 0.5);
  s.base = mix(s.base, mix(frozen, vec3(0.7, 0.85, 1.0), rime * 0.6), cold * 0.88);
  s.glow = mix(s.glow, s.glow.bgr * vec3(0.4, 0.7, 0.9) * 0.6, cold);
  s.metal = mix(s.metal, 0.3, cold);
  return s;
}

// The body of a sun: grains that boil, and where it is bitten, shell in shell
vec3 sunSkin(vec3 p, vec3 rd, vec3 n) {
  int j = int(hallNear);
  vec3 v = (here - SC[j]) / CR[j];
  float number = hallOf + hall0 + CN[j], far = length(v) / SUN_;
  float boil = soft(v * 34.0 + vec3(0.0, 0.0, time * 0.7)) * 0.6 + soft(v * 75.0 - vec3(time * 0.9, 0.0, 0.0)) * 0.4;
  vec3 light = lightOf(number);
  float limb = 0.45 + 0.55 * pow(max(dot(n, -rd), 0.0), 0.6);
  vec3 face = light * mix(vec3(1.0, 0.45, 0.25), vec3(1.0), boil) * (0.35 + 1.5 * boil * boil) * limb * (1.15 + beat * 0.8 + blaze);
  if (far < 0.985) {
    float shell = fract(far * 7.0);
    vec3 inner = mix(vec3(0.03, 0.015, 0.02), light * vec3(1.0, 0.5, 0.3), smoothstep(0.75, 1.0, shell) * 1.4 + 0.12);
    inner += light * 1.6 * smoothstep(0.42, 0.1, far);
    face = inner * (0.7 + 0.5 * boil);
  }
  return mix(face, light * 0.12 + vec3(0.3, 0.6, 1.0) * pow(1.0 - abs(dot(n, rd)), 3.0) * 1.2, nightOf(number) * 0.85 * (1.0 - keepOn * step(abs(number - keep), 0.5)));
}

// Marches one ray. Gives the distance, or -1 where nothing was met
float march(vec3 ro, vec3 rd, float from, float pixel, int most) {
  float t = from;
  for (int i = 0; i < 130; i++) {
    if (i >= most) break;
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.7) return t;
    t += d * 0.86;
    if (t > 22.0) return -1.0;
  }
  return t;
}

vec3 shade(vec3 ro, vec3 rd, float t, float pixel, bool isFirst, out vec3 n, out vec3 mirror) {
  vec3 p = ro + rd * t;
  float e = max(t * pixel * 0.6, 2e-5);
  n = normalAt(p, e);
  map(p, e);
  int met = thing;
  float kind = kindOf, k = curve, number = hallOf + hall0, scale = grow;
  vec3 at = here;
  int j = int(hallNear);
  float own = number + CN[j];
  mirror = vec3(0.0);
  if (met == 1) return sunSkin(p, rd, n);
  if (met == 2) return lightOf(own) * (1.2 + beat * 1.5) + vec3(0.25);

  // The sun of the hall this place looks into, in the measure of the hall
  float a = -hallOf * TURN_, c = cos(a), s = sin(a);
  vec3 nn = vec3(c * n.x - s * n.y, s * n.x + c * n.y, n.z * sincosFree(hallOf));
  vec3 dir = vec3(c * rd.x - s * rd.y, s * rd.x + c * rd.y, rd.z * sincosFree(hallOf));
  vec3 toSun = (SC[j] - at) / CR[j];
  float away = length(toSun);
  vec3 l = toSun / away;
  float sharp = 1.0 - smoothstep(0.004, 0.05, t * pixel * scale * k);
  Skin skin = skinOf(kind, at * k * 0.8, own, sharp);        // the stone goes through and through, so a cut shows its grain

  if (met == 4) {
    vec3 v = shipPlace;
    float worn = soft(v * 9.0) * 0.6 + soft(v * 26.0) * 0.4;
    skin.glow = vec3(0.0);
    if (shipPart > 1.5) { skin.base = vec3(0.2, 0.16, 0.1); skin.glow = vec3(1.0, 0.72, 0.36) * (1.1 + 1.2 * shipLamp); skin.metal = 0.1; skin.rough = 0.05; }
    else if (shipPart > 0.5) { skin.base = mix(vec3(1.0, 0.68, 0.28), vec3(0.4, 0.22, 0.08), worn * 0.5); skin.metal = 0.9; skin.rough = 0.2; }
    else {
      // Red lead below, teal enamel above, worn to the copper at places, the name in cream on both sides
      skin.base = mix(vec3(0.55, 0.07, 0.03), vec3(0.03, 0.27, 0.3), smoothstep(-0.13, -0.11, v.y));
      skin.base = mix(skin.base, vec3(0.75, 0.38, 0.18), smoothstep(0.62, 0.72, worn));
      vec2 at_ = vec2((v.z > 0.0 ? v.x : -v.x) / 1.02 + 0.5, (v.y + 0.25) / 0.255 + 0.5);
      if (abs(v.z) > 0.2 && at_.x > 0.0 && at_.x < 1.0 && at_.y > 0.0 && at_.y < 1.0) skin.base = mix(skin.base, vec3(1.0, 0.9, 0.66), texture2D(named, at_).r * nameOn);
      skin.metal = 0.25; skin.rough = 0.25;
    }
  }

  // How closed the place is, and the shadow of the balls between it and the sun
  float unit_ = CR[j] / scale;
  float open_ = 0.0;
  for (int i = 1; i <= 3; i++) { float h = unit_ * 0.045 * float(i * i); open_ += clamp(map(p + n * h, h * 0.2) / h, 0.0, 1.0) / 3.0; }
  open_ = 0.12 + 0.88 * open_ * open_;
  float lit = 1.0;
  if (isFirst && dot(nn, l) > 0.0) {
    vec3 way = vec3(c * l.x + s * l.y, -s * l.x + c * l.y, l.z * sincosFree(number - hall0));
    float go = unit_ * 0.02, last = unit_ * (away - SUN_ - 0.32);
    for (int i = 0; i < 12; i++) {
      if (go > last) break;
      float h = map(p + n * unit_ * 0.004 + way * go, go * 0.05);
      lit = min(lit, 9.0 * h / go);
      if (lit < 0.03) break;
      go += clamp(h, unit_ * 0.02, unit_ * 0.25);
    }
    lit = clamp(lit, 0.0, 1.0);
  }
  vec3 light = lightOf(own) * (1.0 + beat * 0.8 + blaze) / (0.18 + away * away * 1.6);
  float facing = clamp(dot(nn, -dir), 0.0, 1.0), rim = pow(1.0 - facing, 5.0);
  vec3 halfway = normalize(l - dir);
  float power_ = mix(260.0, 18.0, skin.rough);
  float gleam = pow(max(dot(nn, halfway), 0.0), power_) * (power_ + 8.0) / 30.0;
  vec3 shine = mix(vec3(0.05), skin.base, skin.metal);
  // From the dark side comes the cold light of the night behind
  vec3 back = mix(hazeNight, hazeDay, 0.25 + 0.5 * nightOf(own));
  vec3 colour = skin.base * (1.0 - skin.metal * 0.8) * light * max(dot(nn, l), 0.0) * lit;
  colour += skin.base * light * 0.1 * open_ * (0.5 + 0.5 * dot(nn, l));
  colour += skin.base * back * (0.35 + 0.65 * max(dot(nn, -l), 0.0)) * open_ * 0.9;
  colour += shine * light * gleam * lit;
  colour += skin.glow * (0.4 + 0.6 * open_);
  if (met == 4) colour += skin.base * vec3(0.9, 0.8, 0.7) * (0.12 + 0.5 * max(dot(n, -rd), 0.0));      // the light of the halls all round
  // The ship's lamp throws a cone ahead of it
  if (shipLamp > 0.0 && met != 4) {
    vec3 v = p - shipAt, w = shipIn * v;
    float far = length(v) / unit_, cone = smoothstep(0.8, 0.97, w.x / length(w));
    colour += (skin.base * max(dot(n, -normalize(v)), 0.0) + shine * 0.3) * vec3(1.0, 0.8, 0.5) * cone * shipLamp * 1.6 / (0.12 + far * far * 2.0);
  }
  colour += back * rim * open_ * 0.5;
  mirror = (shine + (1.0 - shine) * rim) * mix(1.0, 0.3, skin.rough) * (0.35 + 0.65 * open_);
  return colour * (0.35 + 0.65 * open_);
}

// Outside of all halls: a deep sky of coloured dust with stars. It stands still while the measure of the halls turns from one to the next
vec3 sky(vec3 rd) {
  float a = hall0 * TURN_, c = cos(a), s = sin(a);
  vec3 r = vec3(c * rd.x - s * rd.y, s * rd.x + c * rd.y, rd.z * sincosFree(hall0));
  vec3 w = r * 1.7 + 0.6 * vec3(soft(r * 2.0 + 4.0), soft(r * 2.0 + 9.0), soft(r * 2.0 + 1.0));
  float dust = soft(w * 2.0) * 0.55 + soft(w * 4.5) * 0.28 + soft(w * 11.0) * 0.17;
  float lane = soft(w * 3.0 + 20.0) * 0.6 + soft(w * 8.0 + 5.0) * 0.4;
  float cold = nightOf(1.0 + hall0);
  vec3 warm = mix(vec3(0.05, 0.012, 0.07), mix(vec3(0.75, 0.16, 0.2), vec3(1.0, 0.6, 0.25), smoothstep(0.55, 0.8, dust)), smoothstep(0.38, 0.78, dust));
  vec3 blue = mix(vec3(0.008, 0.014, 0.06), mix(vec3(0.06, 0.2, 0.6), vec3(0.3, 0.75, 0.9), smoothstep(0.55, 0.8, dust)), smoothstep(0.38, 0.78, dust));
  vec3 colour = mix(warm, blue, cold) * (0.35 + 0.65 * smoothstep(0.25, 0.6, lane)) * (0.55 + 0.35 * bass);
  for (int i = 0; i < 2; i++) {
    vec3 g = r * (i == 0 ? 70.0 : 150.0), cell = floor(g);
    float own = chance(cell + 3.0);
    vec3 off = fract(g) - 0.5 - (vec3(own, chance(cell + 9.0), chance(cell + 17.0)) - 0.5) * 0.5;
    colour += mix(vec3(1.0, 0.75, 0.5), vec3(0.6, 0.8, 1.0), chance(cell + 31.0)) * step(0.965, own) * smoothstep(0.16, 0.0, length(off)) * (0.7 + 0.9 * high) * (i == 0 ? 1.6 : 0.9);
  }
  return colour;
}

// Far off all sinks into the haze of its hour
vec3 veil(vec3 colour, vec3 ro, vec3 rd, float t) {
  map(ro + rd * t, 1.0);
  vec3 haze = mix(hazeDay, hazeNight, nightOf(hallOf + hall0));
  return mix(haze * 0.5, colour, exp(-t * 0.075)) + airlight(ro, rd, t);
}

void main() {
  // Each of the moments that are laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5;
  vec2 at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0));
  float t = march(eye, rd, 0.002, pixel, 130);
  vec3 colour;
  if (t < 0.0) colour = sky(rd) + airlight(eye, rd, 22.0);
  else {
    vec3 n, mirror, spare, none;
    colour = shade(eye, rd, t, pixel, true, n, mirror);
    if (dot(mirror, vec3(1.0)) > 0.06) {
      vec3 p = eye + rd * t, r = reflect(rd, n);
      float start = max(t * pixel * 3.0, 1e-4);
      float far = march(p + n * start, r, start, pixel * 5.0, 38);
      vec3 seen = far < 0.0 ? sky(r) : shade(p + n * start, r, far, pixel * 5.0, false, spare, none) + airlight(p, r, far);
      colour += min(seen, vec3(9.0)) * mirror;
    }
    colour = veil(colour, eye, rd, t);
  }
  gl_FragColor = vec4(max(colour, 0.0), 1.0);
}`;
