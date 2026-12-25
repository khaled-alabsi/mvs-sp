// The shapes of the effect `sevenrope`: a rope of seven strands, each strand again a rope of seven, without end. The eye flies inside the rope, in the
// hole its strands leave. One strand opens like a cage, the eye slips in between two of its strands, the other six swing away, and that strand is the
// rope. For this without a seam the space is bent step by step: at the start of a dive the rope lies straight, at its end the strand does, which
// wound round the rope before.
export const STRANDS = 7;
export const SHARE = 0.3026;              // how thick a strand is in its rope, so that seven of them touch each other
export const RAYS = 64;
export const LEVELS = 4;                  // ropes in ropes that are looked at in one picture

export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform float bands[${RAYS}];
uniform float dive;                       // 0 at the rope, 1 at its strand
uniform float phases[${LEVELS + 1}];      // how far each rope is wound where the eye is, the first within half a turn, the others within one
uniform float along[2];                   // how far the eye is along the rope and along its strand
uniform float wound, spread, opened, apart;    // how steeply the strands wind, how wide their ring stands open and that of strand 0, how far the other ropes have gone
uniform vec2 bend[2];                     // the dance of the rope: how far it swings and how often
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

const float SHARE = ${SHARE};
const float PART = 6.2831853 / ${STRANDS.toFixed(1)};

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

// What the last call met: 1 a thread, 2 brass of a collar, 3 one of its 64 teeth, 4 the tag
// own: for a thread the angle round it, how far its strands are wound there and how thick it is; kinds: which of the seven its strand is, and
// which its strand's strand is. While the eye dives the colours go over from the first to the second
float met;
vec2 kinds;
vec3 own;

// One rope with the strands in it. number: which of the seven it is; wide, inner: how wide its ring stands open, and that of its strand 0; e: the
// width of a pixel here
float rope(vec2 q, float z, float number, float wide, float inner, float e, out vec3 at, out vec2 which) {
  float thick = 1.0, d = 0.0, ring = 1.0 - SHARE, edge = 1e3;
  bool isInner = false;
  at = vec3(0.0, 0.0, 1.0); which = vec2(number);
  for (int i = 0; i < ${LEVELS}; i++) {
    float far = length(q);
    if (i == 0 && far > 1.7 * wide) { d = far - 1.25 * wide; break; }
    float whole = (far - 0.97) * thick;
    vec3 before = vec3(atan(q.y, q.x), phases[i] + wound * z, thick);
    // Too thin to be told apart: a thread
    if (SHARE * thick < e * 1.6) { d = whole; at = before; break; }
    q = spun(q, -(phases[i] + wound * z));
    float k = floor(atan(q.y, q.x) / PART + 0.5);
    q = spun(q, -k * PART);
    // Where strands stand open, a ray may not step past the border to the next one
    if (i == 0 || isInner) edge = min(edge, (far * sin(max(0.5 * PART - abs(atan(q.y, q.x)), 0.0)) + 0.06) * thick);
    q.x -= ring * (i == 0 ? wide : isInner ? inner : 1.0);
    isInner = i == 0 && inner > 1.0 && abs(k) < 0.5;
    q /= SHARE;
    z /= SHARE;
    thick *= SHARE;
    if (i == 0) which = vec2(mod(number + k + 7.0, 7.0));
    if (i == 1) which.y = mod(which.y + k + 7.0, 7.0);
    d = (length(q) - 0.97) * thick;
    at = vec3(atan(q.y, q.x), phases[i + 1] + wound * z, thick);
    // The finest threads split into strands while the eye dives, so none of them comes at once
    if (i == ${LEVELS - 1}) { float split = smoothstep(0.1, 1.0, dive); d = mix(whole, d, split); if (split < 0.5) at = before; }
  }
  return min(d, edge);
}

// A collar of brass in the hole of a rope: 64 teeth stand on it, point inwards and play the song
float collar(vec2 q, float z, float gone, float open_, float much, out vec3 at, out float isTooth) {
  float gap = 4.4, cell = floor((gone + z) / gap), v = gone + z - (cell + 0.5) * gap;
  float far = length(q), a = atan(q.y, q.x) + cell * 0.6;
  isTooth = 0.0;
  at = vec3(a, v, cell);
  float wide = (1.0 - SHARE) * open_ - SHARE - 0.02;
  float body = length(max(abs(vec2(far - wide, v)) - vec2(0.012, 0.1), 0.0)) - 0.014;
  body = min(body, length(vec2(far - wide + 0.012, abs(v) - 0.11)) - 0.02);
  float part = 6.2831853 / ${RAYS.toFixed(1)}, name = floor(a / part), b = a - (name + 0.5) * part;
  float level = bands[int(mod(name + 64.0, 64.0))], tall = (0.03 + 0.3 * level) * much;
  vec3 p = vec3(wide - 0.015 - far * cos(b), far * sin(b), v);
  float tooth = length(vec3(p.x - clamp(p.x, 0.0, tall), p.y, p.z)) - 0.0075;
  tooth = min(tooth, length(vec3(p.x - tall, p.y, p.z)) - 0.013);
  tooth = min(tooth, max(far * part * 0.5 - abs(p.y) + 0.012, max(abs(v) - 0.02, max(far - wide, wide - far - 0.4))));
  if (tooth < body) { isTooth = 1.0; at = vec3(clamp(p.x / tall, 0.0, 1.0), level, name); }
  // The collar grows out of a hair when the eye is in the rope, and is a hair again before the eye leaves it
  return min(body, tooth) + (1.0 - much) * 0.036;
}

float map(vec3 p, float pixel) {
  float grown = pow(SHARE, -dive);        // how large the rope has become
  p.xy -= bend[0] * sin(p.z * 0.33 + time * 0.9) * smoothstep(0.0, 3.5, abs(p.z)) + bend[1] * sin(p.z * 0.61 - time * 1.3) * smoothstep(0.0, 3.5, abs(p.z));
  float z = p.z / grown, turned = phases[0] + wound * z, straight = smoothstep(0.0, 1.0, dive), ring = (1.0 - SHARE) * spread;
  // The rope the eye follows: first its own middle stands in the middle of the picture, then that of its strand 0
  vec2 q = spun(p.xy / grown, straight * turned) + straight * ring * vec2(cos(turned), sin(turned));
  float e = pixel / grown;
  vec3 at; vec2 which;
  float d = rope(q, z, 0.0, spread, opened, e, at, which) * grown;
  met = 1.0; kinds = which; own = at;

  // Its six neighbours in the greater rope. They go away while the eye dives
  if (apart < 9.0) {
    float reach = (1.0 - SHARE) / SHARE;
    vec2 middle = vec2(-reach, 0.0);
    float a = atan(q.y - middle.y, q.x - middle.x), k = floor(a / PART + 0.5);
    for (int i = -1; i < 2; i++) {
      float one = mod(k + float(i) + 7.0, 7.0);
      if (one < 0.5) continue;
      vec2 home = middle + reach * vec2(cos(one * PART), sin(one * PART));
      vec2 there = home * (1.0 + apart);
      vec3 at2; vec2 which2;
      float d2 = rope(spun(q - there, -one * PART), z, one, 1.0, 1.0, e, at2, which2) * grown;
      if (d2 < d) { d = d2; kinds = which2; own = at2; }
    }
  }
  d *= 0.62;

  // Collars: on the rope until the eye is in it, on its strand from then on
  vec3 at3; float tooth;
  float old = 1.0 - smoothstep(0.02, 0.3, dive), young = smoothstep(0.76, 1.0, dive);
  if (old > 0.0) {
    float c = collar(q, z, along[0], spread, old, at3, tooth) * grown * 0.8;
    if (c < d) { d = c; met = 2.0 + tooth; own = at3; }
  }
  if (young > 0.0) {
    vec2 s = (spun(q, -turned) - vec2(ring, 0.0)) / SHARE;
    float c = collar(s, z / SHARE, along[1], opened, young, at3, tooth) * grown * SHARE * 0.7;
    if (c < d) { d = c; met = 2.0 + tooth; own = at3; }
  }
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (p - tagAt) / tagWide;
    float hole = length(v.xy - vec2(-0.86, 0.0)) - 0.07;
    vec3 w = abs(v) - vec3(1.0, 0.27, 0.02);
    float plate = max(length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.03, -hole);
    float link = length(vec2(length(v.xz - vec2(-0.86, 0.0)) - 0.12, v.y)) - 0.02;
    plate = min(plate, link) * tagWide * 0.9;
    if (plate < d) { d = plate; met = 4.0; own = v; }
  }
  return d;
}
`;
