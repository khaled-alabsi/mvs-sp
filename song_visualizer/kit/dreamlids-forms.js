// The shapes of the effect `dreamlids`: a body in four dimensions of which the eye sees the cut that lies in its own three. A place q of four numbers goes to
// lead * q + q * bend * q again and again; the body is all that never leaves. Round the place 0 one step of it does nothing but turn and grow everything, so the
// body there is the same again after each step, for ever, and the eye can fall towards 0 without end. Each step also turns the cut in the fourth
// dimension: the folds open and close while one falls. Round the body lie thin skins, lids, one in the other, torn open.
export const SMALL = 0.002;               // how small the eye's world is against the whole body
export const STEPS_IN = 8;                // so many steps later it is still so near 0 that a step only turns and grows: from there the changes of the body are counted

export const FORMS = `
uniform vec2 size;
uniform vec3 eye;                         // it looks from here to 0
uniform float time, bass, mid, high, beat;
uniform float bands[64];
uniform vec4 lead, bend, back;            // the body's own numbers; back: what turns the eye's place to where it is within the present step
uniform vec4 cutX, cutY, cutZ;            // where the eye's three directions lie in the four
uniform float small, whole;               // the size of the eye's world in the body's measure, and how many steps it has gone
uniform float veil_, gape, ripple;        // how far the lids stand off the body, how wide they are torn, how strongly their edges wave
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

vec4 times(vec4 p, vec4 q) { return vec4(p.x * q.x - dot(p.yzw, q.yzw), p.x * q.yzw + q.x * p.yzw + cross(p.yzw, q.yzw)); }

// What the last call met: 1 the body, 2 a lid, 3 the tag
// road: how many steps the place takes to leave (smooth), the side it leaves to, how near it came to the middle on its way, how far it is from the body
float met;
vec4 road;
vec3 own;

float map(vec3 p, float pixel) {
  vec4 q = times(back, cutX * p.x + cutY * p.y + cutZ * p.z);
  float slope = small, two = dot(q, q), near = 9.0, count = 0.0;
  for (int i = 0; i < 40; i++) {
    // Only so far out does the count of steps run on without a jump from one place to the next
    if (two > 1e8) break;
    vec4 bent = times(bend, q);
    slope *= length(lead + 2.0 * bent);
    q = times(lead, q) + times(q, bent);
    two = dot(q, q);
    // Measured most where the road passes the middle distance, so that it never jumps from one place to the next
    float out_ = sqrt(two);
    near = min(near, abs(dot(q, vec4(0.5, -0.5, 0.5, 0.5))) / out_ + 0.5 * abs(log(max(out_, 1e-5))));
    count += 1.0;
  }
  float far = sqrt(two), body = two > 1e8 ? 0.5 * far * log(far) / slope : 0.0, away = max(length(p), 1e-4);
  road = vec4(count - log2(max(log(max(far, 1.001)) / 9.2103, 1e-3)), atan(q.y, q.x), near, body / away);
  met = 1.0;
  float d = body;

  // A lid: a thin skin that stands off the body, torn open along the roads that pass near the middle
  float skin = abs(body - veil_ * away) - 0.0025 * away, open_ = (gape + ripple * 0.06 * sin(road.x * 5.0 + time * 1.3) - near) * away * 0.3;
  float lid = max(skin, open_);
  if (lid < d) { d = lid; met = 2.0; }
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (p - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 3.0; own = v; }
  }
  return d;
}
`;
