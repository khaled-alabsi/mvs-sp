// The shapes of the effect `goldcoast`: a map of coasts in relief, and a second one that hangs over it. A place w of the plane goes to lead * w + w * w again and
// again; the coast is the border of all that never leaves. Round the place 0 one step does nothing but turn and grow the plane, so the coast there is the same
// again after each step, for ever: bays in bays. Everything is as high as it is far from 0, so land, water and roof run together in that one point.
export const ARMS = 3;                    // so many arms of land wind round 0; as many small steps make one step of the fall
export const STEPS_IN = 14;               // so many steps of the fall lie between the whole coast and the eye's world

export const FORMS = `
uniform vec2 size;
uniform vec3 eye;                         // it looks from here to 0
uniform float time, bass, mid, high, beat;
uniform float bands[64];
uniform vec4 lead, back;                  // the coast's own number; back: what turns and shrinks the eye's place to where it is within the present step
uniform float small, whole;               // the length of back, and how many small steps the eye has gone
uniform float shore, tall, hang, sea;     // how wide the slope of a coast is, how high the land rises, how low the other map hangs, how high the water stands
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

const float TURN = 6.2831853;
const float BED = -0.34, ROOF = 0.56;     // where the ground lies and the other map hangs, as a share of the way to 0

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

// What the last call met: 1 land, 2 water, 3 the other map, 4 the tag
// road: how many steps the place takes to leave (smooth), the side it leaves to, how far it left, how much the side changes over a length here
// coast: how far the coast is, against the way to 0; rise: how high the land stands here, 0 to 1
// field: a number of its own for each field between two height lines and two roads, 0 to 1
float met, coast, rise, field;
vec4 road;
vec3 own;

vec2 turned(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }

// How far the coast is from a place on the map
float survey(vec2 at) {
  vec2 w = turned(back.xy, at);
  float slope = small, two = dot(w, w), count = 0.0;
  field = 0.0;
  for (int i = 0; i < 90; i++) {
    if (two > 1e8) break;
    slope *= length(lead.xy + 2.0 * w);
    w = turned(lead.xy + w, w);
    two = dot(w, w);
    count += 1.0;
    // The sides of the last steps, the newest first, are the address of the field
    field = field * 0.5 + (w.y > 0.0 ? 0.5 : 0.0);
  }
  field = floor(field * 32.0) / 32.0;
  float far = log(max(two, 1.01)) * 0.5, change = slope / sqrt(two);
  road = vec4(count - log2(far / 9.2103), atan(w.y, w.x), far, change);
  return two > 1e8 ? 0.5 * far / change : 0.0;
}

float map(vec3 p, float pixel) {
  float away = max(length(p), 1e-4), gap = survey(p.xz);
  // Under the size of a pixel the coast has no more bays
  coast = sqrt(gap * gap + pixel * pixel * 0.5) / away;
  float slope = max(exp(-coast / shore) - 0.16, 0.0) / 0.84, step_ = slope * 5.0, part = fract(step_);
  // The slope goes up in terraces
  rise = mix(slope, (floor(step_) + smoothstep(0.35, 0.95, part)) / 5.0, 0.7);
  float land = p.y - (BED + tall * rise) * away, water = p.y - (BED + sea) * away, other = (ROOF - hang * rise * (0.75 + 0.25 * slope)) * away - p.y;
  float d = min(land * 0.42, water * 0.9);
  met = land <= water ? 1.0 : 2.0;
  if (other * 0.42 < d) { d = other * 0.42; met = 3.0; }
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (p - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 4.0; own = v; }
  }
  return d;
}
`;
