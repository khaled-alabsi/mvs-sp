// The shapes of the effect `coralwell`: a reef that grows out of itself. One step of growth is a limb with an open tube on it; the next step is the same, smaller and
// turned, and at each step the whole is mirrored in the planes of a tetrahedron, so everything branches to all sides. One place, the goal, stays where it is in each
// step: round it the reef is the same again after each step, and the eye can sink towards it without end.
export const STEPS_IN = 7;                // so many steps of growth lie between the whole reef and the eye's world

export const FORMS = `
uniform vec2 size;
uniform vec3 eye;                         // it looks from here to the goal, which is 0
uniform float time, bass, mid, high, beat;
uniform float bands[64];
uniform vec3 goal, next, root, way, side; // the goal in the reef's measure; one step of growth: the way to the next, where the tube stands, where it points, a side of it
uniform mat3 grown, back;                 // what a step does to all; what turns and shrinks the eye's place to where it is within the present step
uniform float grow, small, whole;         // how much a step grows, the size of the eye's world in the reef's measure, how many steps the eye has sunk
uniform float wide_, long_, flare;        // the tube: how wide, how long, how far its mouth opens
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

const float TURN = 6.2831853;

float chance(float n) { return fract(sin(n * 12.9898) * 43758.547); }
float chance2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = i.xy + i.z * vec2(37.0, 17.0);
  float low = mix(mix(chance2(e), chance2(e + vec2(1, 0)), f.x), mix(chance2(e + vec2(0, 1)), chance2(e + vec2(1, 1)), f.x), f.y);
  e += vec2(37.0, 17.0);
  return mix(low, mix(mix(chance2(e), chance2(e + vec2(1, 0)), f.x), mix(chance2(e + vec2(0, 1)), chance2(e + vec2(1, 1)), f.x), f.y), f.z);
}

// What the last call met: 1 a limb, 2 a tube, 3 the tag
// own: round the tube, along it (0 its foot, 1 its mouth), and under 0 inside it; level: which step of growth it belongs to, counted over the whole fall
float met, level, thick;
vec3 own;

float join_(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

float map(vec3 x, float pixel) {
  vec3 p = goal + back * x;
  float unit = 1.0 / small, d = 9.0, nearest = 1e6;  // unit: how large the reef's measure at this step is in the eye's
  met = 1.0;
  for (int i = 0; i < 18; i++) {
    if (p.x + p.y < 0.0) p.xy = -p.yx;
    if (p.x + p.z < 0.0) p.xz = -p.zx;
    if (p.y + p.z < 0.0) p.yz = -p.zy;
    float number = float(i) + whole;
    // A limb from here to the next step
    float h = clamp(dot(p, next) / dot(next, next), 0.0, 1.0);
    float limb = length(p - next * h) - wide_ * (0.5 + 0.05 * sin(h * 30.0 + number));
    // The tube on it sways in the water; its lip is uneven
    vec3 q = p - root, to = normalize(way + 0.1 * vec3(sin(time * 0.6 + number * 1.7), sin(time * 0.47 + number * 2.3), sin(time * 0.53 + number)));
    float y = dot(q, to), rise = clamp(y / long_, 0.0, 1.0);
    vec3 out_ = q - to * y;
    float away = length(out_), angle = atan(dot(cross(to, side), q), dot(side, q));
    float wall = away - wide_ * (0.55 + flare * rise * rise + 0.04 * sin(rise * 26.0 - time * 1.5) * rise);
    float tube = max(abs(wall) - 0.1 * wide_ * (1.3 - 0.8 * rise), max(-y, y - long_ - 0.09 * wide_ * sin(angle * 9.0)));
    float foot = length(q) - 0.57 * wide_;
    float one = join_(join_(limb, foot, 0.12), tube, 0.05) * unit;
    if (one < nearest) {
      nearest = one;
      level = number;
      met = tube < min(limb, foot) + 0.02 ? 2.0 : 1.0;
      own = vec3(angle, met > 1.5 ? y / long_ : h, wall);
      thick = unit;
    }
    d = join_(d, one, 0.07 * unit);
    // Smaller than a pixel nothing more is seen
    if (0.6 * unit < pixel) break;
    p = grown * (p - next);
    unit /= grow;
  }
  d *= 0.8;
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (x - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 3.0; own = v; }
  }
  return d;
}
`;
