// The shapes of the effect `kaleidohall`: a hall whose walls are planes of true mirrors, in its middle a flower of glass blades that carry
// smaller blades without end, and in the heart of the flower a jewel that is the same hall again, HALL_SCALE times smaller.
export const HALL_SCALE = 4.6;
export const HALL_HIGH = 1.3;             // from the middle to the mirror above, where the way to the nearest wall is 1
export const HALL_TWIST = 0.52;           // how far each hall is turned against the one round it
export const MOST_WALLS = 12;
export const FINS = 64;

export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform vec4 walls[${MOST_WALLS}];        // of each wall its direction (length 1) and how far off it stands
uniform int wallCount;
uniform float bands[${FINS}];
uniform float fold, curl, grow, tiltOut, tiltIn, bladeWide;

#define K_ ${HALL_SCALE.toFixed(4)}
#define H_ ${HALL_HIGH.toFixed(4)}
#define TWIST_ ${HALL_TWIST.toFixed(6)}

float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y);
}
vec2 spun(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// What the last call of \`flower\` came nearest to: the kind of blade, the place on it (along, across), its step in the fractal, how near its edge
float kindOf, along, across, stepOf, rimOf;

// One blade from 0 to 1 along x, thick along its spine and sharp at its edges
float blade(vec3 p, out float rim) {
  float w = bladeWide;
  float r = (0.25 + w * w) / (2.0 * w);
  float flat_ = length(vec2(p.x - 0.5, abs(p.y) + r - w)) - r;
  rim = -flat_ / w;
  return max(flat_, abs(p.z) + min(flat_, 0.0) * 0.3 - 0.006) * 0.8;
}

// A blade that carries two smaller ones, each of which carries two again
float fern(vec3 p, float kind, float pixel, inout float d) {
  float s = 1.0, rim;
  p.z += 0.34 * p.x * p.x;
  for (int i = 0; i < 5; i++) {
    p.y = abs(p.y);
    float one = blade(p, rim) / s;
    if (one < d) { d = one; kindOf = kind; along = p.x; across = p.y; stepOf = float(i); rimOf = rim; }
    if (0.3 / s < pixel) break;
    p -= vec3(0.36, 0.02, 0.0);
    p.xy = spun(p.xy, -fold);
    p.xz = spun(p.xz, curl);
    p *= 1.78; s *= 1.78;
  }
  return d;
}

// The flower round the jewel, in the measure of its hall
float flower(vec3 p, float turned, float pixel) {
  float d = 1e3;
  kindOf = 0.0;
  p /= grow;
  vec3 q = p;
  q.xy = spun(q.xy, turned);
  float r = length(q.xy), a = atan(q.y, q.x);

  // Seven great blades that lie wide, and seven smaller ones between them that stand up
  float sector = 6.2831853 / 7.0;
  float b = mod(a + sector * 0.5, sector) - sector * 0.5;
  vec3 v = vec3(r * cos(b) - 0.25, r * sin(b), q.z + 0.03);
  v.xz = spun(v.xz, -tiltOut);
  float one = 1e3;
  fern(v / 0.46, 0.0, pixel / 0.46, one);
  d = one * 0.46;
  vec4 kept = vec4(along, across, stepOf, rimOf);
  b = mod(a, sector) - sector * 0.5;
  v = vec3(r * cos(b) - 0.24, r * sin(b), q.z - 0.02);
  v.xz = spun(v.xz, -tiltIn);
  one = 1e3;
  fern(v / 0.3, 1.0, pixel / 0.3, one);
  if (one * 0.3 < d) d = one * 0.3; else { kindOf = 0.0; along = kept.x; across = kept.y; stepOf = kept.z; rimOf = kept.w; }

  // The 64 fins of the equalizer, in a ring below
  float ring = max(abs(q.z + 0.13) - 0.035, max(0.25 - r, r - 0.93));
  if (ring > 0.03) d = min(d, ring);
  else {
    float wide = 6.2831853 / ${FINS}.0;
    float number = floor((a + 3.1415927) / wide);
    float off = (fract((a + 3.1415927) / wide) - 0.5) * wide * r;
    float tall = 0.05 + 0.58 * bands[int(clamp(number, 0.0, ${FINS - 1}.0))];
    vec3 w = vec3(abs(r - 0.27 - tall * 0.5) - tall * 0.5, abs(off) - 0.0055, abs(q.z + 0.13) - 0.028);
    float fin = length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.002;
    if (fin < d) { d = fin; kindOf = 2.0; along = (r - 0.27) / 0.45; across = number; stepOf = 0.0; rimOf = clamp((tall + 0.27 - r) * 9.0, 0.0, 1.0); }
    d = min(d, wide * r * 0.5 - abs(off) + 0.008);
  }
  return d * grow;
}
`;
