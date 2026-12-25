// The shapes of the effect `velvetrose`: a rose without an end. Its rings of petals sit on a cone and each ring is the one before it made smaller, so
// the logarithm of the distance to its heart turns the whole rose into one endless row of equal rings. Flying in is only a shift along that row.
export const RAYS = 64;
export const RING = 0.27;                 // from one ring of petals to the next, in the logarithm of the distance
export const PETALS = 7;                  // in one ring
export const GOLD_EVERY = 6;              // every so many rings there is a ring of 64 golden threads instead of petals

export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform float bands[${RAYS}];
uniform float flow, spin, cone, lift, curl, ruffle, looseOn;
uniform vec3 bottleAt;
uniform mat3 bottleTurn;                  // from the world to the bottle's own directions
uniform float bottleWide, squeeze;

float chance(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
float chance2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = i.xy + i.z * vec2(37.0, 17.0);
  float low = mix(mix(chance2(e), chance2(e + vec2(1, 0)), f.x), mix(chance2(e + vec2(0, 1)), chance2(e + vec2(1, 1)), f.x), f.y);
  e += vec2(37.0, 17.0);
  return mix(low, mix(mix(chance2(e), chance2(e + vec2(1, 0)), f.x), mix(chance2(e + vec2(0, 1)), chance2(e + vec2(1, 1)), f.x), f.y), f.z);
}
vec2 spun(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// What the last call met: 1 a petal, 2 a golden thread, 3 the ground under the petals, 4 brass of the bottle, 5 its enamel, 6 its velvet ball.
// own: for a petal the place across, the place from root to tip, and how far inside the edge; ring: its number; side: which face
bool withoutBottle = false;               // the shade of the petals leaves the bottle out, which hangs right before the eye and would darken half of them
float met, ring, side;
vec3 own;

// A petal of the size one, its root in the zero point, y from root to tip, n across the sheet
float petal(float x, float y, float n, float one, float bend, out vec3 at, out float face) {
  float tall = 0.74 + 0.2 * one, v = y / tall, wide = (0.3 + 0.24 * clamp(v, 0.0, 1.0)) * (0.92 + 0.25 * fract(one * 7.3));
  float h = 0.85 * x * x * (1.0 - 0.75 * v) - bend * v * v * v * (0.75 + 0.5 * one) + 0.03 * sin(v * 5.0 + one * 9.0);
  h += ruffle * v * v * (0.03 * sin(x * 15.0 + one * 40.0 + time * 1.3) + 0.016 * sin(x * 31.0 + one * 17.0));
  // The tip has a soft notch and one side is a little longer than the other
  float top = (v - 0.5 - 0.07 * sin(x * 3.0 + one * 20.0)) / 0.5;
  float inside = (1.0 - length(vec2(x / wide, top))) * 0.3;
  float sheet = abs(n - h) - 0.005 - 0.011 * (1.0 - clamp(v, 0.0, 1.0));
  vec2 out_ = vec2(sheet, -inside);
  at = vec3(x / wide, v, inside);
  face = n > h ? 1.0 : -1.0;
  return (length(max(out_, 0.0)) + min(max(out_.x, out_.y), 0.0)) * 0.58;
}

float capsule(vec3 p, vec3 a, vec3 b, float r) { vec3 v = p - a, w = b - a; return length(v - w * clamp(dot(v, w) / dot(w, w), 0.0, 1.0)) - r; }

float bottle(vec3 p) {
  // A flat round flask of enamel on a brass foot, a brass neck with a nozzle, and a hose to a ball of velvet that a breath squeezes
  float d = 1e3;
  float a = atan(p.y, p.x), r = length(p.xy);
  float body = length(vec2(max(r - 0.3, 0.0), p.z)) - 0.17 + 0.012 * abs(sin(a * 8.0)) * smoothstep(0.1, 0.4, r);
  if (body < d) { d = body * 0.9; met = 5.0; }
  float rim = length(vec2(r - 0.475, p.z)) - 0.028;
  float label = max(max(abs(p.x) - 0.33, abs(p.y) - 0.095), abs(p.z - 0.17) - 0.014) - 0.008;
  float foot = max(length(p.xz * vec2(1.0, 1.5)) - 0.24 - 0.5 * max(-0.44 - p.y, 0.0), abs(p.y + 0.52) - 0.04);
  float neck = max(length(p.xz) - 0.075 + 0.012 * sin(p.y * 90.0), abs(p.y - 0.53) - 0.08);
  float cap = length((p - vec3(0.0, 0.66, 0.0)) * vec3(1.0, 1.25, 1.0)) - 0.095;
  float nozzle = capsule(p, vec3(0.0, 0.66, 0.0), vec3(-0.26, 0.68, 0.0), 0.03);
  float ring_ = length(vec2(length(p.yz - vec2(0.68, 0.0)) - 0.035, p.x + 0.26)) - 0.014;
  float brass = min(min(min(rim, label), min(foot, neck)), min(min(cap, nozzle), ring_));
  if (brass < d) { d = brass * 0.9; met = 4.0; }
  vec3 ball = vec3(0.62, 0.42 + 0.02 * sin(time * 1.7), 0.05);
  float hose = min(capsule(p, vec3(0.0, 0.66, 0.0), vec3(0.3, 0.7, 0.02), 0.022), capsule(p, vec3(0.3, 0.7, 0.02), ball + vec3(-0.04, 0.12, 0.0), 0.022));
  vec3 q = p - ball;
  float soft_ = length(q * vec3(1.0 + 0.45 * squeeze, 1.0, 1.0 + 0.45 * squeeze)) - 0.165 + 0.02 * squeeze;
  if (hose < d) { d = hose * 0.85; met = 4.0; }
  if (soft_ < d) { d = soft_ * 0.72; met = 6.0; }
  own = p;
  return d;
}

float map(vec3 p) {
  float far = max(length(p), 1e-5), u = (log(far) - flow) / ${RING}, row = floor(u), a = atan(p.y, p.x);
  float s = sin(cone), c = cos(cone);
  // The ground under the petals closes every gap
  float under = cone + 0.13 - acos(clamp(p.z / far, -1.0, 1.0));
  float d = far * (under > 1.5708 ? 1.0 : sin(under)) * 0.95;
  met = 3.0; ring = row; own = vec3(0.0); side = 1.0;
  float across = length(p.xy);
  for (int i = -3; i < 2; i++) {
    float number = row + float(i), root = exp(number * ${RING} + flow);
    float turned = a - number * 2.39996 - spin;
    vec2 flat_ = vec2(across, p.z) / root;
    if (mod(number, ${GOLD_EVERY.toFixed(1)}) < 0.5) {
      // 64 threads of gold with a bead at the tip: each plays one band of the song
      float part = 6.2831853 / ${RAYS.toFixed(1)}, which = floor(turned / part), b = turned - (which + 0.5) * part;
      vec2 at = vec2(flat_.x * cos(b), flat_.x * sin(b));
      float along = at.x * s + flat_.y * c - 1.0, over = -at.x * c + flat_.y * s;
      float level = bands[int(mod(which + 64.0, 64.0))], tall = 0.16 + 0.85 * level;
      vec2 up = vec2(cos(lift * 0.5 + 0.55), sin(lift * 0.5 + 0.55));
      float t = clamp(dot(vec2(along, over), up), 0.0, tall);
      vec3 v = vec3(vec2(along, over) - up * t, at.y);
      float thread = min(length(v) - 0.007, length(vec3(vec2(along, over) - up * tall, at.y)) - 0.021 - 0.012 * level);
      // The next thread stands behind the wall of this wedge, and none is nearer than the bowl they all stand in, so no step goes past one
      vec2 bowl = vec2(flat_.x * s + flat_.y * c - 1.0, -flat_.x * c + flat_.y * s);
      bowl -= up * clamp(dot(bowl, up), 0.0, 1.02);
      thread = min(thread, max(length(bowl) - 0.035, max(flat_.x * part * 0.5 - abs(at.y) + 0.025, 0.02))) * root * 0.8;
      if (thread < d) { d = thread; met = 2.0; ring = number; own = vec3(t / tall, level, which); side = 1.0; }
      continue;
    }
    float part = 6.2831853 / ${PETALS.toFixed(1)}, which = floor(turned / part);
    float beside = turned - (which + 0.5) * part;
    for (int k = 0; k < 2; k++) {
      float shift = k == 0 ? 0.0 : beside > 0.0 ? 1.0 : -1.0, name = mod(which + shift + 7.0, 7.0);
      float one = chance(number * 7.0 + name), b = beside - shift * part + (one - 0.5) * 0.22;
      if (abs(b) > 1.5) continue;
      vec2 at = vec2(flat_.x * cos(b), flat_.x * sin(b));
      float along = at.x * s + flat_.y * c - 1.0, over = -at.x * c + flat_.y * s;
      // Every petal breathes a little later than the ring outside it
      float up = lift * (0.86 + 0.28 * fract(one * 5.7)) + 0.07 * sin(time * 1.9 + number * 0.6);
      vec2 q = vec2(along * cos(up) + over * sin(up), -along * sin(up) + over * cos(up));
      vec3 here; float face;
      float leaf = petal(at.y, q.x, q.y, one, curl, here, face) * root;
      if (leaf < d) { d = leaf; met = 1.0; ring = number + one * 0.5; own = here; side = face; }
    }
  }
  // Rings farther along the row were not asked, so no step is longer than one ring
  d = min(d, far * 0.24);
  if (looseOn > 0.0) {
    // Loose petals that whirl up out of the heart
    float cell = 0.5,w = (log(far) - flow * 1.35) / cell, number = floor(w), part = 6.2831853 / 5.0;
    float turned = a - number * 1.7 - spin * 2.2 - time * 0.35, which = floor(turned / part), b = turned - (which + 0.5) * part;
    float one = chance(number * 5.0 + mod(which + 5.0, 5.0) + 0.37), root = exp((number + 0.5) * cell + flow * 1.35);
    float open_ = cone * (0.3 + 0.34 * one);
    vec3 v = vec3(across * cos(b), across * sin(b), p.z) / root - vec3(sin(open_), 0.0, cos(open_));
    float room = 0.3 * looseOn;
    float gap = max(0.42 - length(v) * 0.5, 0.05);
    if (length(v) < 0.34) {
      v.xy = spun(v.xy, time * (1.1 + one) + one * 20.0);
      v.yz = spun(v.yz, time * (0.8 + fract(one * 3.0)) + one * 9.0);
      vec3 here; float face;
      gap = petal(v.x / room, v.y / room + 0.4, v.z / room, one, 0.35, here, face) * room;
      if (gap * root < d) { d = gap * root; met = 1.0; ring = number * 3.0 + one * 0.5; own = here; side = face; }
    } else gap = max(length(v) - 0.31, 0.03);
    d = min(d, gap * root);
  }
  if (bottleWide > 0.0 && !withoutBottle) {
    vec3 q = bottleTurn * (p - bottleAt) / bottleWide;
    float near = length(q) - 1.0;
    if (near > 0.3) d = min(d, near * bottleWide);
    else {
      float keptMet = met; vec3 keptOwn = own;
      float one = bottle(q) * bottleWide;
      if (one < d) d = one; else { met = keptMet; own = keptOwn; }
    }
  }
  return d;
}
`;
