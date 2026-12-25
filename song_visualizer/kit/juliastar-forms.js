// The shapes of the effect `juliastar`: stars that are cuts through a four dimensional Julia set. When a star turns in the fourth direction its
// cut moves, so it flows through itself: rings, knots, two that were one. They hang along the way, far off on every side, or in a spiral.
export const RAYS = 64;
export const ROW = 7.5;                   // from one star of the row to the next
export const FIELD = 11;                  // the width of a cell of the far stars
export const CHOIR = 1.5;                 // from one row of the spiral to the next

export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform float bands[${RAYS}];
uniform float choirOn, soloOn, soloZ, soloWide, soloPhase, soloTurn, soloCut, clearing, rowOn;
uniform vec3 soloAt;                      // off the way, for the last small star
uniform float raysOn;
uniform vec3 lensAt, lensFace, armFrom;   // the brass lens: its middle, where it looks, and where its arm comes from
uniform float lensWide, nameZ;

float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = i.xy + i.z * vec2(37.0, 17.0);
  float low = mix(mix(chance(e), chance(e + vec2(1, 0)), f.x), mix(chance(e + vec2(0, 1)), chance(e + vec2(1, 1)), f.x), f.y);
  e += vec2(37.0, 17.0);
  return mix(low, mix(mix(chance(e), chance(e + vec2(1, 0)), f.x), mix(chance(e + vec2(0, 1)), chance(e + vec2(1, 1)), f.x), f.y), f.z);
}
vec2 spun(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// What the last call met: 1 a star, 2 a ray, 3 brass, 4 the plate with the name; its number, the place in the star's own measure, and what the numbers went past
float met, starNumber, starFar;
vec3 own;
vec4 trap;
vec4 keptTrap;

float julia(vec3 p, float phase, float fourth, float slice, float pixel) {
  float far = length(p);
  if (far > 1.75) return far - 1.5;
  vec4 c = 0.45 * cos(vec4(0.5, 3.9, 1.4, 1.1) + phase * vec4(1.2, 1.7, 1.3, 2.5)) - vec4(0.3, 0.0, 0.0, 0.0);
  // The body is turned out of our three directions into the fourth, which keeps every distance
  float a = cos(fourth), b = sin(fourth);
  vec4 z = vec4(p.x * a - slice * b, p.y, p.z, p.x * b + slice * a);
  float grown = 1.0, m = dot(z, z);
  trap = vec4(abs(z.xyz), m);
  for (int i = 0; i < 11; i++) {
    grown *= 4.0 * m;
    z = vec4(z.x * z.x - dot(z.yzw, z.yzw), 2.0 * z.x * z.yzw) + c;
    m = dot(z, z);
    trap = min(trap, vec4(abs(z.xyz), m));
    if (m > 40.0) break;
  }
  return max(0.25 * log(max(m, 1.0001)) * sqrt(m / max(grown, 1e-8)), 0.0) - 0.0008;
}

float star(vec3 p, float number, float wide, float pixel) {
  float one = fract(number * 0.618);
  vec3 q = p / wide;
  q.xz = spun(q.xz, time * (0.16 + 0.12 * one) + number);
  q.xy = spun(q.xy, number * 1.3 + time * 0.07);
  float d = julia(q, number * 1.73 + time * 0.11 + 0.05 * bass, number * 0.9 + time * 0.23, 0.25 * sin(time * 0.31 + number), pixel / wide) * wide;
  own = q;
  return d;
}

float capsule(vec3 p, vec3 a, vec3 b, float r) { vec3 v = p - a, w = b - a; return length(v - w * clamp(dot(v, w) / dot(w, w), 0.0, 1.0)) - r; }

float map(vec3 p, float pixel) {
  float d = 1e3;
  met = 0.0;
  starFar = 1e3;
  bool isOut = soloOn > 0.0;
  vec3 kept = vec3(0.0);
  // The row along the way
  if (rowOn > 0.02) {
    float number = floor(p.z / ${ROW.toFixed(1)}), middle = (number + 0.5) * ${ROW.toFixed(1)};
    float border = 0.5 * ${ROW.toFixed(1)} - abs(p.z - middle) + 0.35;
    // Near a star that stands alone the row gets smaller until it is gone
    float left_ = rowOn * (isOut ? smoothstep(clearing - 4.0, clearing + 1.0, abs(middle - soloZ)) : 1.0);
    if (left_ > 0.05) {
      float a = number * 2.4, wide = (1.55 + 0.4 * chance(vec2(number, 5.0))) * left_;
      vec3 q = p - vec3(vec2(cos(a), sin(a)) * vec2(3.2, 2.9), middle);
      float one = star(q, number, wide, pixel);
      starFar = one; keptTrap = trap; kept = own; starNumber = number;
      d = one; met = 1.0;
    }
    d = min(d, border);
  }
  // A hundred small ones in three winding rows
  if (choirOn > 0.0) {
    float number = floor(p.z / ${CHOIR.toFixed(1)}), middle = (number + 0.5) * ${CHOIR.toFixed(1)};
    float border = 0.5 * ${CHOIR.toFixed(1)} - abs(p.z - middle) + 0.12;
    float part = 6.2831853 / 3.0, a = atan(p.y, p.x) - number * 0.42, arm = floor(a / part + 0.5);
    float at = arm * part + number * 0.42;
    vec3 q = p - vec3(vec2(cos(at), sin(at)) * 2.3, middle);
    float one = star(q, number * 3.0 + mod(arm, 3.0), 0.52 * choirOn, pixel);
    if (one < starFar) starFar = one;
    if (one < d) { d = one; met = 1.0; starNumber = number * 3.0 + mod(arm, 3.0); keptTrap = trap; kept = own; }
    d = min(d, border);
  }
  // Far ones on every side
  {
    vec3 id = floor(p / ${FIELD.toFixed(1)}), middle = (id + 0.5) * ${FIELD.toFixed(1)}, off = p - middle;
    vec3 wall = 0.5 * ${FIELD.toFixed(1)} - abs(off);
    float border = min(wall.x, min(wall.y, wall.z)) + 0.5;
    float chosen = chance(id.xy * 3.1 + id.z * 7.0 + 2.0);
    if (length(middle.xy) > 6.5 && chosen < 0.8 && !(isOut && length(middle - vec3(0.0, 0.0, soloZ)) < clearing + 2.0)) {
      float one = star(off - (vec3(chance(id.yz), chance(id.zx + 9.0), chance(id.xy + 4.0)) - 0.5) * 4.0, chosen * 57.0 + id.z, 1.0 + 1.5 * chosen, pixel);
      if (one < starFar) starFar = one;
      if (one < d) { d = one; met = 1.0; starNumber = floor(chosen * 57.0) + id.z; keptTrap = trap; kept = own; }
    }
    d = min(d, border);
  }
  if (isOut) {
    vec3 q = (p - vec3(0.0, 0.0, soloZ) - soloAt) / soloWide;
    vec3 v = q;
    q.xz = spun(q.xz, time * 0.22);
    q.xy = spun(q.xy, 0.4 + time * 0.09);
    float one = julia(q, soloPhase, soloTurn, soloCut, pixel / soloWide) * soloWide;
    if (one < starFar) starFar = one;
    if (one < d) { d = one; met = 1.0; starNumber = floor(soloPhase * 3.0) + 0.5; keptTrap = trap; kept = q; }
    if (raysOn > 0.0) {
      // 64 tongues of light round it, in a plane that leans
      v.yz = spun(v.yz, 0.42);
      float part = 6.2831853 / ${RAYS.toFixed(1)}, a = atan(v.y, v.x), number = floor(a / part);
      a -= (number + 0.5) * part;
      float r = length(v.xy), level = bands[int(mod(number + 64.0, 64.0))], tall = 0.05 + 1.1 * level * raysOn;
      vec3 w = vec3(r * cos(a) - 1.62, r * sin(a), v.z);
      float along = clamp(w.x / tall, 0.0, 1.0);
      float ray = max(length(vec2(w.y, w.z)) - 0.05 * (1.0 - along) - 0.004, max(w.x - tall, -w.x)) * 0.7;
      // A border between two rays ends where the ring of them does, or the empty space beside it takes all the steps of the eye
      float beside = max(abs(v.z) - 0.1, abs(r - 2.2) - 0.75);
      ray = min(ray, max(max(r * part * 0.5 - abs(w.y) + 0.03, 0.03), beside)) * soloWide;
      if (ray < d) { d = ray; met = 2.0; starNumber = number; kept = vec3(along, level, 0.0); }
    }
  }
  if (lensWide > 0.0) {
    vec3 v = p - lensAt;
    float high_ = dot(v, lensFace), r = length(v - lensFace * high_);
    float ring = length(vec2(r - lensWide, high_)) - lensWide * 0.075;
    ring = min(ring, max(abs(r - lensWide * 1.13) - lensWide * 0.05, abs(high_) - lensWide * 0.03));
    vec3 root = lensAt + normalize(armFrom - lensAt) * lensWide * 1.12, knee = mix(root, armFrom, 0.45) + vec3(0.0, -0.05, 0.0);
    float arm = min(capsule(p, root, knee, 0.011), capsule(p, knee, armFrom, 0.015));
    arm = min(arm, min(length(p - knee) - 0.027, length(p - root) - 0.022));
    ring = min(ring, arm) * 0.9;
    if (ring < d) { d = ring; met = 3.0; kept = vec3(r / lensWide, high_, atan(v.y, v.x)); }
  }
  if (nameZ > 0.0) {
    vec3 v = p - vec3(0.0, -0.55, nameZ);
    v.yz = spun(v.yz, 0.35);
    vec3 w = abs(v) - vec3(0.62, 0.16, 0.012);
    float plate = length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.012;
    if (plate < d) { d = plate; met = 4.0; kept = v; }
  }
  own = kept;
  trap = keptTrap;
  return d;
}
`;
