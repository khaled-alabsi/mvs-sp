// The shapes of the effect `cloudfalls`: floors of rock that hang one under the other without end, each cut out of another place of one folded body, each
// torn open where the eye falls through. Round each hole hang 64 pipes of stone. Down is the way the numbers of a place's third side grow.
export const STEP = 2.3;                  // from one floor to the next
export const SKIES = 6;                   // of the nine, that are in one picture
export const PIPES = 64;

export const FORMS = `
uniform vec2 size;
uniform vec3 eye;
uniform float time, bass, mid, high, beat;
uniform float bands[${PIPES}];
uniform vec4 fold;                        // the folded body: how much it grows with each fold, its wall, its inner ball, how fine it is
uniform float open_, deep, wander;        // how wide the holes stand open, how thick the floors are, how far the way leaves the straight line
uniform float base;                       // the number of the first sky in the picture
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

const float STEP = ${STEP.toFixed(3)};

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
vec2 spun(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
// The middle of the way at a depth, the same as in the scene
vec2 wayAt(float z) { return vec2(sin(z * 0.31) + 0.6 * sin(z * 0.13), cos(z * 0.23) + 0.6 * sin(z * 0.17 + 1.0)) * wander; }
// How wide the hole of a floor is in a direction
float holeAt(vec2 off, float number) {
  vec2 way = off / max(length(off), 1e-4);
  return open_ * (0.72 + 0.62 * soft(vec3(way * 1.4 + 9.0, number * 3.7)) + 0.16 * soft(vec3(way * 5.0, number * 1.9)));
}

// What the last call met: 1 the rock, 2 a pipe, 3 the tag
// own: for the rock what its folds went past, and the floor's number; for a pipe the place along it, its loudness, its number
float met;
vec4 own;

// The rock: space folded into a box and turned inside out at a ball, again and again
float rock(vec3 p, float pixel, out vec3 trap) {
  // The body is laid mirrored beside itself without end, so that no floor has a border
  vec3 c = p * fold.w;
  c.xy = 2.1 - abs(mod(c.xy + 2.1, 8.4) - 4.2);
  vec3 z = c;
  float grown = 1.0;
  trap = vec3(1e3);
  for (int i = 0; i < 6; i++) {
    z = clamp(z, -fold.y, fold.y) * 2.0 - z;
    float r2 = dot(z, z);
    // Only the large folds give the colours, or they would change from pixel to pixel
    if (i < 3) trap = min(trap, vec3(abs(z.xy), r2));
    float k = clamp(1.0 / max(r2, 1e-6), 1.0, 1.0 / fold.z);
    z = z * k * fold.x + c;
    grown = grown * k * abs(fold.x) + 1.0;
    if (grown * fold.w * pixel > 0.16) break;
  }
  return (length(z) - 1.6) / (grown * fold.w);
}

float map(vec3 p, float pixel) {
  float number = floor(p.z / STEP + 0.5), down = p.z - number * STEP;
  vec2 off = p.xy - wayAt(number * STEP);
  float r = length(off), hole = holeAt(off, number);
  met = 1.0;
  own = vec4(1.0, 1.0, 1.0, number);
  // The floor is thin at the hole and thick far from it, like the lip of a funnel
  float thick = (0.13 + deep * smoothstep(-0.1, 1.7, r - hole)) * (0.75 + 0.5 * soft(vec3(p.xy * 1.3, number)));
  float bound = max(abs(down) - thick, (hole - r) * 0.8), d = bound;
  if (bound < 0.25) {
    vec3 trap, at = vec3(spun(off, number * 2.4), down) + vec3(1.7 * sin(number * 1.7), 1.7 * cos(number * 2.3), 0.35 * sin(number * 3.1));
    // Round where the floor ends them: a flat cut shines like scattered paper
    float body = rock(at, pixel, trap), blend = max(0.16 - abs(bound - body), 0.0) / 0.16;
    d = max(bound, body) + blend * blend * 0.04;
    // Solid ground runs through the floor in low steps, and the growths of the folded body stand out of it on both sides
    float ground = max(abs(down) - thick * (0.42 + 0.4 * smoothstep(0.25, 0.75, soft(at * 2.3))) - 0.035 * abs(sin(r * 15.0 + 7.0 * soft(at * 1.7))), (hole + 0.03 - r) * 0.8) * 0.7;
    own.xyz = trap;
    if (ground < d) { d = ground; own.y = 1.0; }
  }
  // The next floor is never nearer than this
  d = min(d, STEP - abs(down) - 1.25 * (0.13 + deep));

  // The pipes hang from the lip, each as long as its band is loud
  float near = max(abs(r - hole - 0.03) - 0.09, max(-down - 0.08, down - 0.75));
  if (near < 0.12) {
    float part = 6.2831853 / ${PIPES.toFixed(1)}, a = atan(off.y, off.x), name = floor(a / part), b = a - (name + 0.5) * part;
    // The bands run up one half of the ring and down the other, so the lowest never stands beside the highest
    float turned = mod(name + 64.0 + number * 7.0, 64.0), level = bands[int(turned < 32.0 ? turned * 2.0 : 127.0 - turned * 2.0)],middle = (name + 0.5) * part, edge = holeAt(vec2(cos(middle), sin(middle)), number) + 0.03, tall = 0.05 + 0.6 * level;
    vec3 v = vec3(r * cos(b) - edge, r * sin(b), down);
    float along = clamp(v.z, 0.0, tall), wide = min(0.42 * part * edge, 0.05);
    float pipe = length(vec3(v.xy, v.z - along)) - wide * (1.0 - 0.45 * along / tall);
    // No ray may step over the border to the next pipe
    float limit = min(pipe, max(r * part * 0.5 - abs(v.y) + 0.012, 0.012));
    if (limit < d) { if (pipe < d) { met = 2.0; own = vec4(along / tall, level, name, number); } d = limit; }
  } else d = min(d, near);

  // Room for the eye
  d = max(d, 0.13 - length(p - eye)) * 0.8;
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (p - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 3.0; own.xyz = v; }
  }
  return d;
}
`;
