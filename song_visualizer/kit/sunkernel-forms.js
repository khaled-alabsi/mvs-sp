// The shapes of the effect `sunkernel`: suns in suns without end. Each sun is a hollow shell of folded glass round one point, and in its middle hangs the
// next one, 4.5 times smaller. All of them stand round the same point, so the way in never ends and never shows a seam. Four shells are looked at in
// one picture: the one the eye has just come through, the one ahead, the one in that, and one that grows round the light in the middle.
export const TIMES = 4.5;                 // so much smaller is each next sun
export const SHELLS = 4;
export const RAYS = 64;

export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform float bands[${RAYS}];
uniform float dive;                       // 0 halfway between two shells, 0.5 in the opening of one, 1 halfway to the next
uniform float first;                      // which sun of the whole way the first shell is
uniform vec3 holes[${SHELLS}];            // where each shell stands open
uniform vec4 folds[${SHELLS}];            // how its glass is folded: the three sides of the fold, and how fine it is
uniform float thick, melt;                // how thick the shells are, how far their glass runs
uniform mat3 ringTurns[2];                // the rings of 64 rays round the sun ahead and round the one in it
uniform float ringOn[2];
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

const float TIMES = ${TIMES.toFixed(4)};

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
float wideOf(int shell) { return pow(TIMES, 1.0 - float(shell)); }

// What the last call met: 1 the glass of a shell, 2 a ray of a ring, 3 the light in the middle, 4 the tag
// own: for glass how deep its folds are, how near a fold's edge is, and which shell; for a ray the place along it, its loudness, its number
float met;
vec3 own;

// The glass: space folded into a box and turned inside out at a ball, again and again
float glass(vec3 p, vec4 fold, float pixel, out vec2 trap) {
  float grown = 1.0;
  vec3 q = p * fold.w;
  q.xz = spun(q.xz, 0.6);
  q.yz = spun(q.yz, 0.35);
  trap = vec2(4.0);
  for (int i = 0; i < 9; i++) {
    q = 2.0 * clamp(q, -fold.xyz, fold.xyz) - q;
    float r2 = max(dot(q, q), 1e-4);
    trap = min(trap, vec2(r2, abs(q.x)));
    float k = max(1.0 / r2, 1.0);
    q *= k;
    grown *= k;
    if (1.0 / (grown * fold.w) < pixel) break;
  }
  return 0.5 * abs(q.z) / (grown * fold.w);
}

// One shell in its own measure, so that its middle is one away
float shell(vec3 q, int number, float pixel, out vec2 trap) {
  trap = vec2(1.0);
  float r = length(q), most = abs(r - 1.0) - 1.25 * thick;
  if (most > 0.2) return most;
  float wide = thick * (0.75 + 0.5 * soft(q * 2.6 + float(number) + first));
  // The last shell grows round the light while the eye comes nearer
  if (number == ${SHELLS - 1}) wide *= smoothstep(0.0, 0.7, dive);
  float bound = abs(r - 1.0) - wide;
  if (wide < 0.004) return max(bound, 0.02);
  vec3 bent = q + melt * 0.12 * vec3(sin(q.y * 5.0 + time), sin(q.z * 5.0 + time * 1.2), sin(q.x * 5.0 - time * 0.9));
  float d = glass(bent, folds[number], pixel, trap) - 0.004 - 0.012 * melt;
  d = max(d, bound);
  // It stands torn open where the eye goes in
  vec3 way = holes[number];
  float ahead = dot(q, way);
  if (ahead > 0.0) d = max(d, 0.2 + 0.16 * (soft(q * 4.0 + 5.0) - 0.5) + 0.07 * (soft(q * 13.0) - 0.5) - length(q - way * ahead));
  return d;
}

// 64 rays of glass round a sun: they stand out from it and play the song
float rays(vec3 q, mat3 turned, float on, out vec3 at) {
  vec3 v = turned * q;
  float far = length(v.xy), part = 6.2831853 / ${RAYS.toFixed(1)}, a = atan(v.y, v.x), name = floor(a / part), b = a - (name + 0.5) * part;
  float level = bands[int(mod(name + 64.0, 64.0))], from = 1.42, tall = (0.04 + 0.62 * level) * on;
  vec3 w = vec3(far * cos(b) - from, far * sin(b), v.z);
  float along = clamp(w.x / tall, 0.0, 1.0);
  at = vec3(along, level, name);
  float d = length(vec3(w.x - along * tall, w.yz)) - (0.017 * (1.0 - 0.75 * along) + 0.002) * on;
  // A ray of light may not step over the border to the next one
  return min(d, max(far * part * 0.5 - abs(w.y) + 0.015, max(abs(w.z) - 0.03, max(from - far - 0.03, far - from - 0.7))));
}

float map(vec3 p, float pixel) {
  float d = 1e3;
  vec2 trap;
  met = 0.0;
  for (int i = 0; i < ${SHELLS}; i++) {
    float wide = wideOf(i), one = shell(p / wide, i, pixel / wide, trap) * wide * 0.8;
    if (one < d) { d = one; met = 1.0; own = vec3(trap, float(i)); }
  }
  for (int i = 0; i < 2; i++) {
    if (ringOn[i] < 0.01) continue;
    vec3 at;
    float wide = wideOf(i + 1), one = rays(p / wide, ringTurns[i], ringOn[i], at) * wide * 0.8;
    if (one < d) { d = one; met = 2.0; own = at; }
  }
  // The light: while the last shell grows round it, it draws back into that shell's middle
  float light = length(p) - 0.8 * pow(TIMES, -2.0 - dive);
  if (light < d) { d = light; met = 3.0; }
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (p - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.09 * v.y / 0.27;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 4.0; own = v; }
  }
  return d;
}

// How much of the light in the middle comes through the shells that lie between it and a place
float lightAt(vec3 p) {
  float r = length(p), open_ = 1.0;
  vec3 way = p / max(r, 1e-5);
  vec2 trap;
  for (int i = 0; i < ${SHELLS}; i++) {
    float wide = wideOf(i);
    // A shell throws no shadow on its own glass, or the light would change where it becomes the shell before
    if (wide * 1.38 > r) continue;
    // Looked at where its glass is thickest and a little on either side of it
    float one = min(shell(way * 0.93, i, 0.012, trap), min(shell(way, i, 0.012, trap), shell(way * 1.07, i, 0.012, trap)));
    open_ *= smoothstep(0.0, 0.035, one);
    break;
  }
  return open_;
}
`;
