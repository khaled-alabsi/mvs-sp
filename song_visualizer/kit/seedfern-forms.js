// The shapes of the effect `seedfern`: pods that stand in the spirals in which seeds stand in a flower's head, on the wall of a wide funnel. Each pod is a
// cone whose own wall is grown over with pods in the same spirals, and so on. Towards the middle they grow smaller without end; the world is
// measured in the logarithm of the distance from there, so the eye may fall for ever and nothing begins again.
export const DEEP = 4;                    // pods on pods on pods that are looked at
export const TURN = 2.3999632;            // from one seed to the next: the golden angle
export const RAYS = 64;

export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform float bands[${RAYS}];
uniform float fallen;                     // how far the eye has come, in the logarithm of the distance
uniform float wide, slim;                 // how far the funnel stands open, and how slim the pods are, as angles
uniform float tall, lean, twist, curl;    // how high the pods stand, how far they lean inward, how much their rows wind on the funnel and on each pod
uniform vec4 rows[2], places[2];         // the two shortest steps from seed to seed, on the funnel and on a pod, and the way back from a place to its steps
uniform vec2 steps[2];                    // how many seeds each of these steps passes over
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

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

// What the last call met: 1 a pod, 2 the tag
// own: the number of the pod on the funnel, how far from its tip the place is, and how deep in the seam between two pods it lies
// skin: the angle and the distance from the tip on the pod that was met, its number on the pod before it, and how large it is
float met;
vec3 own;
vec4 skin;
bool careful = true;                      // a ray stops at each border between two pods; light and shadow look past it, or every border would throw a shadow

float map(vec3 p, float pixel) {
  float r = max(length(p), 1e-5), theta = acos(clamp(-p.z / r, -1.0, 1.0)), s = r;
  // Along the way in, round the funnel, away from its wall
  vec3 q = vec3(log(r) - fallen, 0.0, wide - theta);
  float flat_ = sin(wide);
  q.y = (atan(p.y, p.x) + twist * log(r)) * flat_;
  float squeeze = clamp(sin(theta) / flat_, 0.25, 1.0), d = q.z * s;
  own = vec3(0.0, 1.0, 0.0);
  skin = vec4(q.y / flat_, q.x, -1.0, s);  // the ground between the pods
  met = 1.0;
  float room = 1.0;                       // how large the next pods may grow: none reaches over the border of the pod it stands on
  for (int i = 0; i < ${DEEP}; i++) {
    int which = i == 0 ? 0 : 1;
    // Which pod stands nearest, and how far the border to the next one is
    vec4 row = rows[which], place = places[which];
    vec2 c = floor(place.xy * q.x + place.zw * q.y), near = vec2(0.0), at = vec2(0.0), other = vec2(0.0);
    float first = 1e3, second = 1e3;
    for (int k = 0; k < 4; k++) {
      vec2 cell = c + vec2(float(k & 1), float(k >> 1)), away = q.xy - row.xy * cell.x - row.zw * cell.y;
      float far = dot(away, away);
      if (far < first) { second = first; other = at; first = far; at = away; near = cell; }
      else if (far < second) { second = far; other = away; }
    }
    float border = (second - first) / (2.0 * max(length(at - other), 1e-3)), number = dot(near, steps[which]);
    // A pod too small to be seen lies down, so nothing flickers far away
    room *= smoothstep(9.0, 34.0, s / pixel);
    if (room < 0.02) break;
    float level = bands[int(mod(number, ${RAYS.toFixed(1)}))];
    float high_ = tall * room * (i == 0 ? 0.78 + 0.22 * level : 0.85 + 0.15 * bass) * (0.86 + 0.14 * chance(number + float(i) * 7.0));
    vec3 v = vec3(at.x + lean * q.z, at.y, q.z - high_);
    float rho = max(length(v), 1e-5), angle = acos(clamp(-v.z / rho, -1.0, 1.0)), out_ = angle - slim;
    if (i == 0) { own = vec3(number, rho / high_, border); }
    // Its wall, a little round at the tip
    float wall = rho * sin(clamp(out_, -1.0, 1.4)) - 0.012 * room;
    if (wall * s < d) { d = wall * s; skin = vec4(atan(v.y, v.x), log(rho), number, s * rho); }
    // No ray may step over the border, behind which another pod stands. The step past it is always wider than a pixel, or the border itself is met
    if (careful) d = min(d, border * s + 0.03 * s + 4.0 * pixel);
    if (out_ > 0.75) { if (careful) d = min(d, rho * s * 0.35 + 3.0 * pixel); break; }
    room *= smoothstep(0.0, 0.14, border) * min(1.0, 0.48 / tall);
    s *= rho;
    q = vec3(log(rho), (atan(v.y, v.x) + curl * log(rho)) * sin(slim), out_);
  }
  d *= 0.55 * squeeze;
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (p - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 2.0; own = v; }
  }
  return d;
}
`;
