// The shapes of the effect `gearwheel`, in a space that is curved the other way than a ball (hyperbolic space): it holds more and more room the farther one looks, so
// rooms with twelve sides fill it without a gap, four round each edge. A wheel turns in each side; behind each wheel lies a room with eleven more. A place is four
// numbers p, with x*x + y*y + z*z - w*w = -1. Mirroring in the sides of one room brings each place back into it, so one room is all that is drawn.
export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform float bands[64];
uniform vec2 ring;                        // how wide the outer and the inner wheel are
uniform vec2 thick;                       // how thick their rims are
uniform float spin, lobes, wavy, strut, blade, split;  // how far the wheels have turned, how knotted the rims are, how they wave, the edges, how wide the vanes are, the echoes of a rim
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

const float TURN = 6.2831853;
// The six lines through the middles of two opposite sides
const vec3 LINES[6] = vec3[6](vec3(0.0, 0.525731, 0.850651), vec3(0.0, -0.525731, 0.850651), vec3(0.525731, 0.850651, 0.0),
                              vec3(-0.525731, 0.850651, 0.0), vec3(0.850651, 0.0, 0.525731), vec3(0.850651, 0.0, -0.525731));
// A side stands 0.8085 from the middle of the room: only then do four rooms close round each edge
const float FAR_C = 1.344997, FAR_S = 0.899454;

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

float asinh_(float x) { return sign(x) * log(abs(x) + sqrt(x * x + 1.0)); }
float join_(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

// What the last call met: 1 the outer wheel, 2 the inner wheel, 3 a vane, 4 an edge of the room, 5 the tag
// own: round the wheel (as it turns), round its rim, how far from its middle; wheel: which of the six lines it stands on, and which side of the room
float met, wheel;
vec3 own;

// x: the same place as the eye measures it, for the tag close to it
float map(vec4 p, vec3 x) {
  vec3 most;                              // how far the place is over the three nearest sides, under 0 inside the room
  int side = 0;
  float to = 1.0;
  for (int turn = 0; turn < 14; turn++) {
    most = vec3(-1e6);
    for (int i = 0; i < 6; i++) {
      float along = dot(LINES[i], p.xyz), over = FAR_C * abs(along) - FAR_S * p.w;
      if (over > most.x) { most = vec3(over, most.xy); side = i; to = along < 0.0 ? -1.0 : 1.0; }
      else if (over > most.y) most = vec3(most.x, over, most.y);
      else if (over > most.z) most.z = over;
    }
    if (most.x <= 1e-5) break;
    p -= 2.0 * most.x * vec4(LINES[side] * to * FAR_C, FAR_S);
  }
  vec3 line = LINES[side], u = normalize(cross(line, vec3(0.31, 0.17, 0.93))), v = cross(line, u), flat_ = p.xyz - line * dot(line, p.xyz);
  float number = float(side), high_ = asinh_(most.x), away = asinh_(length(flat_) / sqrt(1.0 + most.x * most.x)), angle = atan(dot(flat_, v), dot(flat_, u));
  float way = mod(number, 2.0) < 0.5 ? 1.0 : -1.0, turned = angle - way * spin * (1.0 + 0.25 * number) - number, back = angle + way * spin * 1.7 + number * 2.0;
  wheel = number + (to < 0.0 ? 6.0 : 0.0);

  // The outer rim: knotted, waving, and in its loud moments parted into echoes
  float wave = wavy * sin(turned * 5.0 + time * 0.9), off = away - ring.x;
  float apart = split * clamp(round(off / 0.055), -1.0, 1.0) * 0.055;
  float rim = length(vec2(off - apart, high_ - wave)) - thick.x * (1.0 + 0.32 * lobes * cos(turned * 15.0)) * (1.0 - 0.55 * split);
  // The inner one turns against it
  float inner = length(vec2(away - ring.y - 0.25 * wavy * sin(back * 3.0), high_ + 0.8 * wave)) - thick.y * (1.0 + 0.4 * lobes * cos(back * 10.0));
  // Vanes between the two, bent like those of a shell
  float bent = sin(back * 7.0 + (away - ring.y) * 16.0 * way);
  float vane = max(max(abs(high_ - 0.05 * bent - wave * 0.5) - 0.008, (bent - blade) * 0.035), max(away - ring.x, ring.y - away)) * 0.8;
  // The edges of the room, and the knots in its corners
  float edge = asinh_(length(most.xy)) - strut * (1.0 + 0.2 * sin(away * 40.0 - time * 1.2)), knot = asinh_(length(most)) - strut * 2.1;
  float frame = join_(edge, knot, 0.09);

  met = 1.0;
  float d = rim;
  if (inner < d) { d = inner; met = 2.0; }
  if (vane < d) { d = vane; met = 3.0; }
  if (frame < d) { d = frame; met = 4.0; }
  own = met < 1.5 ? vec3(turned, atan(high_ - wave, off - apart), away) : met < 2.5 ? vec3(back, atan(high_, away - ring.y), away) : met < 3.5 ? vec3(back, bent, away) : vec3(angle, away, length(most));
  d = join_(join_(rim, frame, 0.11), join_(inner, vane, 0.02), 0.03) * 0.78;
  if (tagWide > 0.0) {
    vec3 w = tagTurn * (x - tagAt) / tagWide, o = abs(w) - vec3(1.0, 0.27, 0.015);
    o.x += 0.25 * w.y * w.y;
    float plate = (length(max(o, 0.0)) + min(max(o.x, max(o.y, o.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 5.0; own = w; }
  }
  return d;
}
`;
