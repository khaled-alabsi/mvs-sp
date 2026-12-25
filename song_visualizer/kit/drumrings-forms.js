// The shapes of the effect `drumrings`: a ring on which eight smaller rings are strung, on each of them eight again, and so on. A place is turned into the
// one of the eight parts of a ring that it stands in and then looked at from the small ring there, so rings without end cost eight steps. The eye falls
// towards the point in which one line of rings ends, and the drawing starts a few rings behind it, always at another one.
export const BEHIND = 3;                 // rings behind the eye that are still drawn
export const DEEP = 9;                   // rings one in the other that are looked at, from there on
export const STRUNG = 8;                // smaller rings on each ring
export const LAMPS = 24;                 // on each ring

export const FORMS = `
uniform vec2 size;
uniform vec3 eye, goal;                   // goal: the point it falls to
uniform float time, bass, mid, high, beat;
uniform float bands[64];
uniform mat3 upTurn;                      // the way from the eye's own ring back to the first one that is drawn
uniform vec3 upShift;
uniform float upScale, first, fading, growing;  // first: the number of that ring since the start, fading: how far it is gone, growing: how far the last one is there
uniform float shrink, thick;              // the size of each ring against the one it hangs on, its thickness
uniform float split, wobble, unit;        // split: how far each ring parts into three, wobble: how it swings like struck metal, unit: how far the eye is from its goal
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

const float SECTOR = ${((2 * Math.PI) / STRUNG).toFixed(7)}, LIGHT = ${((2 * Math.PI) / LAMPS).toFixed(7)};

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

// What the last call met: 1 a ring, 2 the tag
// skin: the angle round the metal, how many rings and parts of one lie behind the place, the ring's number, its thickness there
// bead: how near the place is to one of the lamps of the ring, lamp: the band that lamp plays
float met, bead, lamp;
vec4 skin;
vec3 own;

// One set of rings, against what was met before at the distance d
float ringsAt(vec3 p, float away, float pixel, float set, float d) {
  vec3 q = upTurn * p * upScale + upShift;
  float part = 1.0 / upScale, number = 2.0 + 13.0 * mod(first - 1.0, 11.0);
  for (int i = 0; i < ${DEEP}; i++) {
    float rings = first + float(i), r = length(q.xy), a = atan(q.y, q.x), name = floor(a / SECTOR + 0.5), light_ = floor(a / LIGHT + 0.5), off = a - light_ * LIGHT;
    // The order round a ring is counted from its side, the same in both directions, so that two neighbours are mirror images and no ray meets a border
    float side = abs(mod(name + 2.0, 8.0) - 4.0), place = abs(mod(light_ + 6.0, 24.0) - 12.0), there = i == 0 ? 1.0 - fading : i == ${DEEP - 1} ? growing : 1.0;
    // A ring that is small to the eye is not there yet: it grows while the eye comes nearer. So one sees single rings, never a moss of them
    float seen = smoothstep(0.075, 0.2, part / away);
    if (seen < 0.01) break;
    there *= seen;
    vec2 v = vec2(r - 1.0 - wobble * cos(4.0 * a) * sin(time * 7.0 + rings * 1.3), q.z);
    if ((length(v) - 0.34 * split - thick * 3.0 - abs(wobble)) * part < d) {
      // The great rings part less, or one of their echoes would run through the eye
      float gap = min(0.32, 0.15 * unit / part) * split;
      vec2 w = v, echo = vec2(v.x + 0.37 * gap, abs(v.y) - gap);
      float play = bands[int(mod(place * 3.0 + rings * 13.0, 64.0))], ball = exp(-pow(off * 22.0, 2.0));
      float wide = thick * there * (1.0 + (0.25 + 0.75 * play) * ball), thin = wide * (1.0 - 0.4 * split);
      if (length(echo) - thin < length(w) - wide) { w = echo; wide = thin; }
      float ring = (length(w) - wide) * part;
      if (ring < d) { d = ring; skin = vec4(atan(w.y, w.x), rings + 1.0 - abs(a) / 3.14159265, number + set, max(wide * part, 1e-6)); bead = ball; lamp = play; }
    }
    // What hangs on this ring is thinner than a pixel, or too far to matter
    if (thick * part < pixel * 0.35 || (length(vec2(r - 1.0, q.z)) - 0.8) * part > d) break;
    number = side + 13.0 * mod(rings, 11.0);
    float c = cos(name * SECTOR), s = sin(name * SECTOR);
    // The small ring stands across the large one
    q = vec3(q.z, c * q.x + s * q.y - 1.0, c * q.y - s * q.x) / shrink;
    part *= shrink;
  }
  return d;
}

float map(vec3 p, float pixel) {
  met = 1.0;
  bead = lamp = 0.0;
  skin = vec4(0.0, 0.0, 0.0, 1.0);
  // The same rings stand there twice, the second time half turned round the way of the eye, so that they hang in each other and fill the picture
  vec3 off = p - goal, half_ = goal + 0.6666667 * (off.x + off.y + off.z) - off;
  float away = length(p - eye) + 0.1 * unit, d = ringsAt(half_, away, pixel, 143.0, ringsAt(p, away, pixel, 0.0, 1e3));
  // Room for the eye
  d = max(d, 0.09 * unit - length(p - eye)) * 0.92;
  if (tagWide > 0.0) {
    // And a free view of the plate
    vec3 there = tagAt - eye;
    float along = clamp(dot(p - eye, there) / dot(there, there), 0.0, 1.2);
    d = max(d, 1.25 * tagWide * along - length(p - eye - there * along));
    vec3 v = tagTurn * (p - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 2.0; own = v; }
  }
  return d;
}
`;
