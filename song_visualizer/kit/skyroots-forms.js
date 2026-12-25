// The shapes of the effect `skyroots`: a root that splits into five, each of them again into five, and so on. A place is folded from fork to fork into
// the one root that stands nearest, so a forest without end costs a dozen steps. The eye falls towards the point in which one line of forks ends, and
// the drawing starts a few forks behind it, always at another one.
export const BEHIND = 6;                 // forks behind the eye that are still drawn
export const DEEP = 12;                  // forks that are looked at, from there on; the last one grows in while the eye comes nearer, so sky stays between them
export const ARMS = 5;
export const FORESTS = 2;                 // that wind into each other round the eye's way

export const FORMS = `
uniform vec2 size;
uniform vec3 eye, goal;                   // goal: the point it falls to
uniform float swirl, middle;              // how the forest winds round the way there, and on which side of it it stands
uniform float time, bass, mid, high, beat;
uniform float bands[64];
uniform mat3 upTurn;                      // the way from the eye's own fork back to the first one that is drawn
uniform vec3 upShift;
uniform float upScale, first, fading, growing;  // first: the number of that fork since the start, fading: how far its root is gone, growing: how far the last fork is there
uniform float shrink, tilt, thick;        // of each root against the one it grows from: its size, its angle, its thickness
uniform float sway, swayAt, buds, unit;   // unit: how far the eye is from the point it falls to, the measure of everything near it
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

// What the last call met: 1 a root, 2 the tag
// skin: the angle round the root, how many forks and parts of one lie behind the place, the root's number, its thickness there
// bead: how near the place is to a joint, 1 in the middle of a fork
float met, bead;
vec4 skin;
vec3 own;
bool careful = true;                      // light and shadow look past the borders, or each border would throw a shadow
const float SHARE = ${((2 * Math.PI) / FORESTS).toFixed(7)};

float map(vec3 p, float pixel) {
  // The same forest stands round the eye's way more than once. The borders between them wind as the forest itself does, so they are the same at each fork
  vec3 away = p - goal;
  float far = max(length(away.xz), 1e-5), side = (atan(away.x, away.z) - swirl * log(far) - middle) / SHARE, copy = floor(side + 0.5);
  float border = (0.5 - abs(side - copy)) * SHARE * far, back = -copy * SHARE;
  away.xz = vec2(cos(back) * away.x + sin(back) * away.z, cos(back) * away.z - sin(back) * away.x);
  copy = mod(copy, ${FORESTS.toFixed(1)});
  vec3 q = upTurn * (goal + away) * upScale + upShift;
  float part = 1.0 / upScale, d = 1e3, number = 0.0, nearest = 1e3, c = cos(tilt), s = sin(tilt);
  met = 1.0;
  bead = 0.0;
  skin = vec4(0.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < ${DEEP}; i++) {
    // The last root grows out of the one before it, it never stands there at once
    float forks = first + float(i), h = clamp(q.z, 0.0, i == ${DEEP - 1} ? growing : 1.0), melt = 0.075 * part;
    if ((length(vec3(q.xy, q.z - h)) - thick * (1.4 + 1.5 * buds) - sway) * part < d + melt) {
      // It bends to its own plane only, so that both sides of it are the same and the five fit together
      float bow = sin(3.14159265 * h);
      vec2 at = vec2(q.x - sway * bow * bow * sin(forks * 2.1 + h * 3.0 - swayAt), abs(q.y));
      float angle = atan(at.y, at.x), joint = exp(-pow((1.0 - h) * 7.0, 2.0)) + exp(-pow(h * 9.0, 2.0)) * 0.35;
      float wide = thick * mix(1.0, shrink, h) * (i == 0 ? 1.0 - fading : i == ${DEEP - 1} ? growing : 1.0);
      wide *= (1.0 + 0.13 * cos(h * 37.699) + (0.22 + 1.0 * buds) * joint) * (1.0 + 0.09 * cos(angle * 6.0) * (1.0 - min(joint, 1.0)));
      float root = (length(vec3(at, q.z - h)) - wide) * part;
      if (root < nearest) { nearest = root; skin = vec4(angle, forks + h, number, wide * part); bead = joint; }
      // Where a root grows out of another one the two flow into each other
      float share = clamp(0.5 + 0.5 * (d - root) / melt, 0.0, 1.0);
      d = mix(d, root, share) - melt * share * (1.0 - share);
    }
    q.z -= 1.0;
    // What grows from here is thinner than a pixel, or too far to matter
    if (thick * part < pixel * 0.35 || (length(q) - 1.95) * part > d) break;
    // Three mirrors lay the five arms onto the first one. The two of a pair get the same number, or their colours would change at each new fork
    q.y = abs(q.y);
    float outer = max(dot(q.xy, vec2(-0.9510565, -0.3090170)), 0.0);
    q.xy -= 2.0 * outer * vec2(-0.9510565, -0.3090170);
    float inner = max(dot(q.xy, vec2(-0.5877853, 0.8090170)), 0.0);
    q.xy -= 2.0 * inner * vec2(-0.5877853, 0.8090170);
    number = (outer > 0.0 ? 3.0 : inner > 0.0 ? 2.0 : 1.0) + 5.0 * mod(forks, 11.0);
    q.xz = vec2(c * q.x - s * q.z, s * q.x + c * q.z) / shrink;
    q.y /= shrink;
    part *= shrink;
  }
  skin.z += 23.0 * copy;
  // Room for the eye. A ray stops at the border to the next forest, and steps over it by more than a pixel, or the border itself is met
  d = max(d, 0.075 * unit - length(p - eye)) * 0.72;
  if (careful) d = min(d, border * 0.85 + 0.06 * far + 2.0 * pixel);
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (p - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 2.0; own = v; }
  }
  return d;
}
`;
