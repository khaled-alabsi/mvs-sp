// How the hall of mirrors of the effect `kaleidohall` is seen: each ray runs from mirror to mirror, loses a little light at each, passes into
// the jewel in the flower's heart, where the same hall stands again, and ends on glass, on brass or in coloured haze.
import {FORMS} from "./kaleidohall-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

const FRAME = 0.034;                      // how wide the brass between two mirrors is

export const FRAGMENT = `${FORMS}
uniform vec3 eye;
uniform mat3 turn;
uniform float lens, hall0, spin, spinCopy, own, blaze, wake;
uniform float broken, brokenRow, plain, copyShift;
uniform float season, seasonShare;
uniform vec3 colours[30];                 // five seasons of six: haze, lamp, great blades dark and light, small blades dark and light
uniform vec3 mothAt;
uniform mat3 mothIn;
uniform float mothHall, mothWide, flap;
uniform sampler2D wing, named;

uniform vec2 lidUp;                       // which way is up on the lid of the jewel
uniform float nameOn;

// A colour of the season \`number\` seasons on; between two seasons it is a mix of both
vec3 pick(float number, int part) {
  float at = season + seasonShare + number + 100.0, whole = floor(at + 1e-4);
  int one = int(mod(whole, 5.0) + 0.5), two = int(mod(whole + 1.0, 5.0) + 0.5);
  return mix(colours[one * 6 + part], colours[two * 6 + part], clamp(at - whole, 0.0, 1.0));
}

const vec3 LAMP = vec3(0.5, 0.26, 1.12);

// How far a place on wall \`met\` is from the brass at its edge. met: a wall's number, or -1 for the mirrors above and below
float edgeAt(vec3 q, int met) {
  float near = met < 0 ? 9.0 : H_ - abs(q.z);
  for (int i = 0; i < wallCount; i++) if (i != met) near = min(near, walls[i].w - dot(q, walls[i].xyz));
  return near;
}

// What a smooth thing mirrors when no ray is sent after it: the lamp, a bright band, the haze
vec3 around(vec3 r, float number) {
  vec3 l = normalize(LAMP);
  float band = smoothstep(0.1, 0.0, abs(r.z - 0.35)) + 0.6 * smoothstep(0.05, 0.0, abs(r.z + 0.4));
  return pick(number, 1) * (pow(max(dot(r, l), 0.0), 40.0) * 3.0 + band * 0.55 + 0.1) + pick(number, 0) * (0.7 + 0.5 * r.z);
}

vec3 brass(vec3 q, vec3 d, vec3 n, float edge, float number, int met, float sharp) {
  // Turned rods: the light runs along them, thin grooves, and in their middle a line of light that plays the song
  float across_ = edge / ${FRAME};
  vec3 bent = normalize(n + vec3(0.0, 0.0, 0.55) * (across_ - 0.5) + 0.35 * normalize(vec3(-q.y, q.x, 0.001)) * (across_ - 0.5));
  float worn = mix(0.5, soft(q.xy * 60.0 + q.z * 41.0), sharp);
  float groove = mix(1.0, smoothstep(0.03, 0.09, abs(across_ - 0.62)) * smoothstep(0.02, 0.08, abs(across_ - 0.3)), sharp);
  vec3 base = mix(vec3(0.95, 0.62, 0.26), vec3(0.42, 0.22, 0.09), worn * 0.6) * (0.35 + 0.65 * groove);
  vec3 l = LAMP - q;
  float far = length(l);
  vec3 colour = base * pick(number, 1) * (0.25 + max(dot(bent, l / far), 0.0) * 1.5) / (0.4 + far * far * 0.6);
  colour += base * around(reflect(d, bent), number) * 0.8;
  float place = met < 0 ? atan(q.y, q.x) * 5.0929 : (q.z / H_ * 0.5 + 0.5) * 16.0;
  float cell = floor(place + 32.0), lit = bands[int(mod(cell * 3.0, 64.0))];
  float line = smoothstep(0.17, 0.05, across_) * smoothstep(0.0, 0.06, across_);
  colour += mix(pick(number, 1), pick(number, 5), 0.5) * line * (0.1 + 2.6 * lit * lit + beat * 0.5) * wake;
  return colour;
}

// The moth: two pairs of wings on thin planes and a body of fur. Gives its distance, or 1e3
float moth(vec3 p, vec3 d, float number, out vec3 colour) {
  colour = vec3(0.0);
  vec3 v = mothIn * (p - mothAt) / mothWide, w = mothIn * d / mothWide;
  float b = dot(v, w), a = dot(w, w), c = dot(v, v) - 1.45;
  if (b * b < a * c || (c > 0.0 && b > 0.0)) return 1e3;
  float best = 1e3;
  vec3 l = mothIn * normalize(LAMP - mothAt);
  for (int side = 0; side < 2; side++) {
    float half_ = side == 0 ? 1.0 : -1.0;
    vec3 o = vec3(v.x, v.y * half_, v.z), r = vec3(w.x, w.y * half_, w.z);
    vec2 yz = spun(o.yz, -flap), dy = spun(r.yz, -flap);
    float t = -yz.y / (abs(dy.y) < 1e-5 ? 1e-5 : dy.y);
    if (t < 1e-4 || t > best) continue;
    vec2 at = vec2(yz.x + dy.x * t, o.x + r.x * t);
    if (at.x < 0.0 || at.x > 1.0 || abs(at.y) > 0.62) continue;
    vec4 cloth = texture2D(wing, vec2(at.x, at.y / 1.24 + 0.5));
    if (cloth.a < 0.5) continue;
    vec3 n = vec3(0.0, spun(vec2(0.0, 1.0), flap));
    n.y *= half_;
    float facing = dot(n, l);
    best = t;
    colour = cloth.rgb * (mix(vec3(1.0), pick(number, 1), 0.45) * (0.55 + 0.75 * abs(facing) * (facing * dot(n, w) < 0.0 ? 1.0 : 0.6)) + pick(number, 0) * 0.5 + 0.12);
  }
  for (int part = 0; part < 3; part++) {
    vec3 mid_ = part == 0 ? vec3(0.13, 0.0, 0.02) : part == 1 ? vec3(-0.16, 0.0, 0.0) : vec3(0.3, 0.0, 0.03);
    vec3 wide = part == 0 ? vec3(0.17, 0.1, 0.1) : part == 1 ? vec3(0.27, 0.075, 0.075) : vec3(0.075);
    vec3 o = (v - mid_) / wide, r = w / wide;
    float bb = dot(o, r), aa = dot(r, r), cc = dot(o, o) - 1.0, h = bb * bb - aa * cc;
    if (h < 0.0) continue;
    float t = (-bb - sqrt(h)) / aa;
    if (t < 1e-4 || t > best) continue;
    vec3 n = normalize((o + r * t) / wide), at = v + w * t;
    float fur = soft(vec2(at.x * 60.0, atan(at.z, at.y) * 9.0));
    best = t;
    colour = vec3(0.95, 0.9, 0.82) * (0.55 + 0.45 * fur) * (part == 1 ? 0.75 + 0.25 * sin(at.x * 70.0) : 1.0) * (pick(number, 1) * (0.2 + 0.8 * max(dot(n, l), 0.0)) + pick(number, 0) * 0.5 + 0.1);
  }
  return best;
}

vec3 glass(vec3 p, vec3 d, float turned, float number, float pixel, bool isNear) {
  vec2 k = vec2(1.0, -1.0);
  float e = max(pixel * 0.7, 1e-4);
  vec3 n = normalize(k.xyy * flower(p + k.xyy * e, turned, pixel) + k.yyx * flower(p + k.yyx * e, turned, pixel) + k.yxy * flower(p + k.yxy * e, turned, pixel) + k.xxx * flower(p + k.xxx * e, turned, pixel) + 1e-9);
  flower(p, turned, pixel);
  float kind = kindOf, x = clamp(along, 0.0, 1.0), y = across, deep = stepOf, rim = clamp(rimOf, 0.0, 1.0);
  vec3 dark = pick(number, kind < 0.5 ? 2 : 4), light = pick(number, kind < 0.5 ? 3 : 5);
  vec3 l = LAMP - p;
  float far = length(l);
  l /= far;
  float lit = 1.0;
  if (isNear) {
    float go = 0.035;
    for (int i = 0; i < 14; i++) {
      float h = flower(p + n * 0.012 + l * go, turned, 0.004);
      lit = min(lit, 0.12 + 7.0 * h / go);
      if (lit < 0.15 || go > 0.8) break;
      go += clamp(h, 0.012, 0.12);
    }
    lit = clamp(lit, 0.0, 1.0);
  }
  float sharp = smoothstep(0.02, 0.004, pixel);
  float vein = kind > 1.5 ? 0.0 : smoothstep(0.12, 0.0, abs(fract(x * 9.0 - y * 14.0) - 0.5)) * sharp * smoothstep(0.0, 0.5, rim);
  float shade = clamp(0.25 + 0.3 * deep * 0.5 + 0.55 * x, 0.0, 1.0);
  vec3 body = mix(dark, light, kind > 1.5 ? rim * 0.5 + 0.4 : shade);
  body *= 0.8 + 0.35 * vein;
  vec3 lamp = pick(number, 1) / (0.35 + far * far * 0.75) * (1.0 + beat * 0.5 + blaze);
  float side = dot(n, l), back = max(-side * sign(dot(n, -d)), 0.0);
  // Glass lets the light through: the far side of a blade glows in its own colour, its edge gathers all light
  vec3 colour = body * lamp * (max(side, 0.0) * lit * 1.5 + 0.55 * abs(side) * (0.35 + 0.65 * lit));
  colour += body * body * lamp * back * 0.9;
  colour += body * pick(number, 0) * 0.9;
  float facing = abs(dot(n, d)), fresnel = 0.05 + 0.95 * pow(1.0 - facing, 5.0);
  colour += around(reflect(d, n), number) * fresnel * 0.9;
  vec3 halfway = normalize(l - d);
  colour += pick(number, 1) * pow(max(dot(n, halfway), 0.0), 160.0) * 1.8 * lit;
  float edge = smoothstep(0.22, 0.0, rim);
  colour += light * edge * (0.3 + 0.9 * (kind < 0.5 ? bass : high) + beat * 0.35) * wake;
  if (kind > 1.5) {
    float level = bands[int(clamp(y, 0.0, 63.0))];
    colour = body * (0.12 + 0.25 * lamp) + mix(pick(number, 5), pick(number, 3), clamp(x * 1.3, 0.0, 1.0)) * (0.25 + 2.0 * level * smoothstep(0.35, 0.0, rim) + 0.7 * level) * wake;
  }
  return colour;
}

// The nearest two seeds of the broken plates at a place of a mirror: the plate's own number, and how far its edge is
vec3 plateAt(vec2 at) {
  vec2 cell = floor(at), best = vec2(0.0);
  float one = 9.0, two = 9.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 other = cell + vec2(float(i), float(j));
    vec2 seed = other + 0.15 + 0.7 * vec2(chance(other + 7.0), chance(other + 19.0));
    float far = length(seed - at);
    if (far < one) { two = one; one = far; best = other; } else if (far < two) two = far;
  }
  return vec3(best, two - one);
}

void main() {
  // Each of the moments that are laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5;
  vec2 at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 d = normalize(turn * vec3(at * lens, 1.0)), p = eye, gain = vec3(1.0), colour = vec3(0.0);
  float number = hall0, foot = 1e-4, extra = 0.0, level = 0.0;
  int bounced = 0, steps = 0, last = -2;

  for (int run = 0; run < 18; run++) {
    // 1. The mirror this ray reaches
    float t = 1e3;
    int met = -1;
    vec3 n = vec3(0.0, 0.0, 1.0);
    if (abs(d.z) > 1e-6) t = (H_ * sign(d.z) - p.z) / d.z;
    n.z = -sign(d.z);
    for (int i = 0; i < wallCount; i++) {
      float towards = dot(d, walls[i].xyz);
      if (towards < 1e-6) continue;
      float far = (walls[i].w - dot(p, walls[i].xyz)) / towards;
      if (far < t) { t = far; met = i; n = -walls[i].xyz; }
    }
    t = max(t, 0.0);

    // 2. The jewel: the same walls, HALL_SCALE times smaller, met from outside
    float from = -1e3, to = 1e3;
    int side = -1;
    vec3 a = p * K_;
    vec3 round_ = vec3(0.0, 0.0, 1.0);
    if (abs(d.z) > 1e-6) { from = (-H_ * sign(d.z) - a.z) / d.z; to = (H_ * sign(d.z) - a.z) / d.z; round_.z = -sign(d.z); }
    else if (abs(a.z) > H_) from = 2e3;
    // The jewel is turned against its hall, so the ray is turned instead
    vec3 ja = vec3(spun(a.xy, TWIST_), a.z), jd = vec3(spun(d.xy, TWIST_), d.z);
    for (int i = 0; i < wallCount; i++) {
      float towards = dot(jd, walls[i].xyz), rest = walls[i].w - dot(ja, walls[i].xyz);
      if (abs(towards) < 1e-6) { if (rest < 0.0) from = 2e3; continue; }
      float far = rest / towards;
      if (towards < 0.0) { if (far > from) { from = far; side = i; } } else to = min(to, far);
    }
    bool inJewel = from > 1e-5 && from < to && from / K_ < t;
    float end = inJewel ? from / K_ : t;

    // 3. The moth
    vec3 skin = vec3(0.0);
    float seen = 1e3;
    if (abs(level - mothHall) < 0.5 && mothWide > 0.0) seen = moth(p, d, number + extra, skin);
    if (bounced > 0 && plain > 0.5) seen = 1e3;

    // 4. The flower: marched only where the ray is near it
    float turned = bounced == 0 ? spin : spinCopy;
    float wide = (bounced == 0 ? own : 1.0);
    float hit = 1e3;
    if (wide > 0.02) {
      float reach = 1.0;
      float b = dot(p, d), c = dot(p, p) - reach * reach, h = b * b - c;
      if (h > 0.0) {
        float go = max(-b - sqrt(h), 0.0), stop = min(min(-b + sqrt(h), end), seen);
        for (int i = 0; i < 64; i++) {
          if (go > stop || steps > 230) break;
          steps++;
          float small = foot + go * pixel;
          float near = flower((p + d * go) / wide, turned, small) * wide;
          if (near < small * 0.6) { hit = go; break; }
          go += max(near * 0.92, small * 0.5);
        }
      }
    }
    float gone = min(min(end, hit), seen);

    // 5. The haze between
    vec3 haze = pick(number + extra, 0);
    float clear = exp(-gone * (0.1 + 0.03 * float(min(bounced, 4)) + 0.04 * bass));
    colour += gain * haze * (1.0 - clear) * (1.0 + 0.6 * blaze + 0.3 * beat);
    gain *= clear;
    foot += gone * pixel;
    // What is smaller than a pixel goes over into one calm colour, so nothing far off speckles
    float calm = smoothstep(0.02, 0.1, foot);
    colour += gain * calm * mix(mix(pick(number + extra, 2), pick(number + extra, 3), 0.45), pick(number + extra, 4), 0.35) * 0.55;
    gain *= 1.0 - calm;

    if (seen <= hit && seen <= end) { colour += gain * skin; gain = vec3(0.0); break; }
    if (hit < end) {
      colour += gain * glass(p + d * hit, d, turned, number + extra, foot, run < 2);
      gain = vec3(0.0);
      break;
    }
    p += d * end;

    if (inJewel) {
      // 6. Into the jewel: clear from outside, a mirror from within
      vec3 q = vec3(spun(p.xy, TWIST_), p.z) * K_;
      vec3 face = side < 0 ? round_ : walls[side].xyz;
      d = vec3(spun(d.xy, TWIST_), d.z);
      foot *= K_; pixel *= 1.0;
      float edge = edgeAt(q, side);
      if (edge < ${FRAME}) { colour += gain * brass(q, d, face, edge, number + 1.0 + extra, side, smoothstep(0.02, 0.004, foot)); gain = vec3(0.0); break; }
      float glint = 0.04 + 0.5 * pow(1.0 - abs(dot(face, d)), 5.0);
      colour += gain * glint * around(reflect(d, face), number + extra) * 0.8;
      gain *= 1.0 - glint;
      // At the end the lid of the first jewel closes to dark brushed metal, and the name stands on it
      if (nameOn > 0.0 && side < 0 && q.z > 0.0 && level < 0.5 && bounced == 0) {
        vec2 lid = vec2(dot(q.xy, vec2(lidUp.y, -lidUp.x)), dot(q.xy, lidUp));
        float ring = 0.5 + 0.5 * soft(vec2(length(q.xy) * 70.0, 3.0)), closed = 0.82 * nameOn;
        colour += gain * closed * (pick(number + extra, 2) * 0.35 + pick(number + extra, 0) * 0.5) * (0.6 + 0.5 * ring);
        gain *= 1.0 - closed;
        vec2 letters = lid / vec2(1.0, 0.1667) + vec2(0.5, 0.95);
        if (letters.x > 0.0 && letters.x < 1.0 && letters.y > 0.0 && letters.y < 1.0) {
          float ink = texture2D(named, letters).r * nameOn;
          colour = mix(colour, vec3(1.0, 0.82, 0.5) * 0.95, ink);
          gain *= 1.0 - ink;
        }
      }
      p = q + d * 1e-4;
      number += 1.0; level += 1.0;
      continue;
    }

    // 7. A mirror, or the brass at its edge
    float edge = edgeAt(p, met);
    if (edge < ${FRAME}) { colour += gain * brass(p, d, n, edge, number + extra, met, smoothstep(0.02, 0.004, foot)); gain = vec3(0.0); break; }
    vec2 wallAt = met < 0 ? p.xy : vec2(dot(p.xy, vec2(-walls[met].y, walls[met].x)), p.z);
    vec3 r = n;
    // The cut edge of a mirror stands a little askew
    float bevel = smoothstep(${(FRAME + 0.055).toFixed(3)}, ${(FRAME + 0.045).toFixed(3)}, edge);
    if (met >= 0) r = normalize(r + vec3(-n.y, n.x, 0.0) * bevel * 0.07 * sign(wallAt.x) + vec3(0.0, 0.0, bevel * 0.04 * sign(p.z)));
    if (broken > 0.0) {
      vec3 plate = plateAt(wallAt * 3.4 + float(met) * 13.0);
      float own_ = chance(plate.xy + 3.0), due = (met < 0 ? 0.5 : p.z / H_ * 0.5 + 0.5) * 0.75 + own_ * 0.25;
      float loose = smoothstep(due - 0.06, due + 0.02, brokenRow) * broken;
      float line = smoothstep(max(foot * 5.0, 0.03), 0.0, plate.z) * loose;
      vec2 lean = (vec2(chance(plate.xy + 11.0), chance(plate.xy + 23.0)) - 0.5) * loose;
      vec3 beside = met < 0 ? vec3(1.0, 0.0, 0.0) : vec3(-n.y, n.x, 0.0), above = met < 0 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
      r = normalize(r + (beside * lean.x + above * lean.y) * (0.75 + 0.35 * sin(time * 2.1 + own_ * 20.0) + 0.4 * beat));
      if (own_ > 0.35 && extra < 0.01) extra += loose * (1.0 + floor(own_ * 3.0));
      colour += gain * line * (pick(number + extra, 1) * 0.9 + 0.15);
      gain *= 1.0 - line;
    }
    if (dot(d, r) > -0.02) r = n;
    // Thin scratches and dust show that it is a surface
    float dust = soft(wallAt * 9.0) * soft(wallAt * 31.0 + 5.0);
    colour += gain * dust * 0.035 * pick(number + extra, 1);
    if (plain > 0.0) {
      // At the end the mirrors go blind: grey silver that holds no picture
      float blind = clamp(plain * 1.5 - (bounced == 0 ? 0.5 : 0.0), 0.0, 1.0);
      float sweep = wallAt.x + wallAt.y * 0.6 + 0.62 - 0.05 * time * 0.4 + 2.6;
      float sheen = 0.16 + 0.75 * exp(-pow((fract(sweep * 0.5) - 0.5) * 3.4, 2.0)) + 0.1 * exp(-pow((fract(sweep * 0.5 + 0.23) - 0.5) * 22.0, 2.0));
      float hair = smoothstep(0.985, 1.0, soft(vec2(wallAt.x * 260.0 + wallAt.y * 90.0, wallAt.y * 7.0 - wallAt.x * 5.0)) * 0.5 + 0.5);
      colour += gain * blind * (mix(mix(pick(number, 2), pick(number, 4), clamp(wallAt.x * 1.6 + 0.5, 0.0, 1.0)) * 0.8, vec3(0.8, 0.9, 1.0), sheen * 0.55) * (0.25 + 0.7 * sheen) + hair * 0.1);
      gain *= 1.0 - blind;
    }
    gain *= vec3(0.9, 0.915, 0.905);
    d = reflect(d, r);
    p += n * 1e-4;
    if (bounced == 0) extra += copyShift;
    bounced++;
    if (max(gain.r, max(gain.g, gain.b)) < 0.025) break;
  }
  colour += gain * pick(number + extra, 0) * 1.1;
  gl_FragColor = vec4(max(colour, 0.0) * wake, 1.0);
}`;
