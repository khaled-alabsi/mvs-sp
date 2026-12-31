// The folded world of the kit `foldworld` in GLSL, and what every effect that uses it shares: noise, the oil film, the way along a look, shadow and the light in
// corners. An effect adds three pieces of its own: `relief` (what is worked into the forms), `matter` (how they are lit) and `sky` (what lies behind them).
export const FOLD_FORMS = `
uniform vec2 size;
uniform vec3 eye, sun;                    // the eye looks from here to the goal, which is 0
uniform mat3 turn;
uniform float time, bass, mid, high, beat, lens, wake, blaze, hue;
uniform float bands[64];
uniform float grow, box_, inner, outer, flat_, big;       // the numbers of a step, as in foldworld-math.js
uniform vec3 move_, goal;
uniform mat3 turned_, back;               // the turn of a step; what turns and shrinks the eye's place to where it is within the present step
uniform float small, whole, onward;       // the size of the eye's world in the whole, how many steps the eye has gone, how far it is within the present one
uniform int kind;
uniform vec3 events;                      // how far each of the three events is on, 0 to 1
uniform float waveAt, waveOn;             // where the wave of the last kick is, counted in steps, and how strong
uniform vec3 tints[4];
uniform vec4 gate;                        // a round way into another world, see foldworld-gates.js; its last number is 0 where there is none
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;
uniform sampler2D named;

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
float join_(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
vec3 filmOf(float thickness) {
  vec3 film = 0.5 + 0.5 * cos(TURN * (vec3(0.0, 0.31, 0.64) + thickness + hue));
  return film * film * 1.1 + 0.02;
}

// What the last call met: thing 1 the world, 2 the tag; own: the place on the form, told in the form's own size; level: the step it belongs to, counted over the
// whole fall; thick: how large the form is for the eye
float thing, level, thick;
vec3 own;

float relief(vec3 on, float number);
#ifdef VISITS
// A thing that holds the next world, see foldworld-visits.js. Its own measure: the opening lies in the plane z 0 round the middle and looks along +z, y is up
uniform vec3 portAt, portTint;
uniform mat3 portTurn;
uniform float portWide, portKind;         // half the size of the thing for the eye, 0 where there is none; which thing of the list it is
uniform vec4 portOwn;                     // the ground it stands on, for a look that keeps it free: the place on the form, as \`own\` tells it, and the form's \`level\`; level -1: none
uniform float nearBy;                    // how close the eye has come to the thing: 1 where the dive began, near 0 before the opening
uniform vec4 crop;                        // the part of the picture that is drawn: its middle and radius in the measure of \`at\`; radius 0: all of it
float portBody(vec3 v);
float portHole(vec2 v);
#endif

float map(vec3 x, float pixel) {
  vec3 z = goal + back * x;
  float unit_ = 1.0 / small, d = 9.0;     // unit_: how large the world's measure at this step is for the eye
  thing = 1.0;
  for (int i = 0; i < 26; i++) {
    vec3 a = abs(z);
    float one = kind == 0 ? length(z) - big : kind == 1 ? length(a.xy) - big * 0.55 : kind == 2 ? max(a.x, max(a.y, a.z)) - big * 0.8
              : kind == 3 ? length(vec2(length(a.xy) - big * 1.3, a.z)) - big * 0.32 : max(a.z - big * 0.16, length(a.xy) - big * 2.4);
    // In a world that grows slowly the last form is still large enough to be seen: it grows out of nothing while the eye goes one step, or it would pop up at each hand-over
    if (i == 25) one += big * 1.4 * (1.0 - onward);
    float number = float(i) + whole;
    // The relief ends where it would be smaller than a pixel
    if (one * unit_ < 0.3 * big * unit_ + d) one += big * relief(z / big, number) * clamp(0.15 * big * unit_ / pixel - 0.5, 0.0, 1.0);
    one *= unit_;
    if (one < d) { own = z / big; level = number; thick = big * unit_; }
    d = join_(d, one, 0.05 * big * unit_);
    if (0.3 * unit_ < pixel) break;
    // The next step: folded at the box, turned inside out in the ball, turned, grown, moved
    vec3 p = clamp(z, -box_, box_) * 2.0 - z;
    if (flat_ > 0.5) p.z = z.z;
    float two = dot(p, p), k = two < inner ? outer / inner : two < outer ? outer / two : 1.0;
    z = turned_ * p * k * grow + move_;
    unit_ /= k * abs(grow);
    if (dot(z, z) > 1e4) break;
  }
  d *= 0.75;
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (x - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; thing = 2.0; own = v; }
  }
#ifdef VISITS
  if (portWide > 0.0) {
    vec3 v = portTurn * (x - portAt) / portWide;
    float body = (length(v) < 6.0 ? portBody(v) : length(v) - 5.0) * portWide * 0.85;
    if (body < d) { d = body; thing = 3.0; own = v; }
  }
#endif
  return d;
}

vec3 normalAt(vec3 p, float e, float pixel) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, pixel) + k.yyx * map(p + k.yyx * e, pixel) + k.yxy * map(p + k.yxy * e, pixel) + k.xxx * map(p + k.xxx * e, pixel) + 1e-9);
}
float march(vec3 ro, vec3 rd, float pixel, float from, float far) {
  float t = from;
  for (int i = 0; i < 130; i++) {
    float d = map(ro + rd * t, t * pixel);
    if (d < t * pixel * 0.5) return t;
    t += d;
    if (t > far) return -1.0;
  }
  return t;
}
#ifdef WHOLE_BODIES
// The folds tear thin scraps off the bodies: they have a surface and nothing behind it. A look that meets one goes on to what lies behind
bool isScrap(vec3 p, float e) {
  map(p, e);
  if (thing > 1.5) return false;
  float reach = thick, found = 0.0;
  // The way into the smooth body, told without its relief: the slanting side of a thread or a step points past the body, and a hole would be cut there
  vec3 n = normalAt(p, max(e * 0.8, 0.03 * reach), max(e, 0.3 * reach));
  vec3 side = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), up = cross(n, side), under = p - n * 0.22 * reach;
  for (int i = 0; i < 4; i++) found += map(under + (i == 0 ? side : i == 1 ? -side : i == 2 ? up : -up) * 0.2 * reach, 0.02 * reach) < 0.0 ? 0.25 : 0.0;
  thick = reach;
  return found < 0.6;
}
float marchWhole(vec3 ro, vec3 rd, float pixel, float from, float far) {
  float t = march(ro, rd, pixel, from, far);
  for (int i = 0; i < 6; i++) {
    if (t < 0.0 || !isScrap(ro + rd * t, t * pixel)) return t;
    t = march(ro, rd, pixel, t + max(0.12 * thick, 6.0 * t * pixel), far);
  }
  return -1.0;
}
#endif
float shadowAt(vec3 p, vec3 n, float reach, float e) {
  float go = 0.05 * reach, lit = 1.0;
  for (int i = 0; i < 12; i++) {
    float d = map(p + n * 0.02 * reach + sun * go, e);
    lit = min(lit, 10.0 * d / go);
    if (lit < 0.03 || go > 2.0) break;
    go += clamp(d, 0.05 * reach, 0.5);
  }
  return smoothstep(0.0, 1.0, max(lit, 0.0));
}
float openAt(vec3 p, vec3 n, float reach, float e) {
  float open_ = 0.0;
  for (int i = 1; i <= 3; i++) { float h = 0.03 * reach * exp2(float(i)); open_ += clamp(map(p + n * h, e) / (h * 0.75), 0.0, 1.0) / 3.0; }
  return open_;
}
`;

// What matter() is told of a place: seen: how squarely it faces the eye; key: how squarely the strong light, shadow taken off; open_: how open the place is; fine: 1
// where its small things can be seen, 0 where they are under a pixel; inward: the way to the goal; wave: the wave of the last kick
export const FOLD_MAIN = `
struct Spot { vec3 p, n, rd, inward; float seen, key, open_, fine, wave; };
vec3 matter(Spot s);
#ifdef VISITS
vec3 portMatter(Spot s);
#endif
vec3 sky(vec3 rd);
#ifdef WALL_BEHIND
vec3 mistOf(vec3 rd);
#endif
vec3 over(vec3 colour, vec3 rd, vec2 at, float t);

// Forms smaller than a point of the picture (s.fine 0) melt into dull grain. There light runs in glowing veins over dark ground, and swells along them: heat their colour,
// bright their hearts, many how fine the net is, about 9
vec3 veined(Spot s, vec3 colour, vec3 heat, vec3 bright, float many) {
  float dust = 1.0 - s.fine;
  if (dust < 0.01) return colour;
  float bend = soft(s.rd * many * 0.55 + vec3(0.0, -time * 0.05, 0.0)), ridge = 1.0 - abs(2.0 * soft(s.rd * many + 1.6 * bend + vec3(time * 0.03, 0.0, 0.0)) - 1.0);
  float vein = pow(ridge, 7.0), swell = 0.5 + 0.5 * sin(bend * 20.0 - time * 1.7);
  vec3 light = heat * (0.05 * bend + vein * (0.25 + 0.75 * swell + 0.7 * s.wave + 0.4 * beat)) + bright * pow(vein, 3.0) * 0.45 * swell;
  return mix(colour, colour * 0.18 + light * (0.45 + 0.55 * s.open_), dust);
}

void main() {
  // Each of the moments laid over each other for one picture looks through another part of the pixel, which softens the edges
  vec2 off = fract(time * vec2(1331.7, 977.3)) - 0.5, at = (2.0 * (gl_FragCoord.xy + off * 0.9) - size) / size.y;
  if (gate.w > 0.5 && (length(at - gate.xy) < gate.z) != (gate.w > 1.5)) discard;
#ifdef VISITS
  if (crop.z > 0.0 && length(at - crop.xy) > crop.z) discard;
#endif
  float pixel = 2.0 * lens / size.y, close = 1.0;
#ifdef VISITS
  close = nearBy;
#endif
  vec3 rd = normalize(turn * vec3(at * lens, 1.0)), behind = sky(rd), colour = behind;
#ifdef WHOLE_BODIES
  float t = marchWhole(eye, rd, pixel, 0.01 * close, 4.0);
#else
  float t = march(eye, rd, pixel, 0.01 * close, 4.0);
#endif
#ifdef VISITS
  // Through the opening one sees the next world, which is in the picture already: nothing is drawn there unless something stands before it
  if (portWide > 0.0) {
    vec3 from = portTurn * (eye - portAt) / portWide, way = portTurn * rd;
    float to = -from.z / min(way.z, -1e-5);
    if (way.z < 0.0 && to > 0.0 && portHole((from + way * to).xy) < 0.0 && (t < 0.0 || t > to * portWide * 0.995)) discard;
  }
#endif
  if (t > 0.0) {
    Spot s;
    float e = t * pixel;
    s.p = eye + rd * t;
    s.rd = rd;
    s.n = normalAt(s.p, max(e * 0.8, 3e-4), e);
    map(s.p, e);
    float it = thing, number = level, reach = thick;
    vec3 on = own;
    s.seen = clamp(-dot(s.n, rd), 0.0, 1.0);
#ifdef VISITS
    if (it > 2.5) {
      s.inward = normalize(-s.p);
      s.open_ = openAt(s.p, s.n, portWide, e);
      s.key = max(dot(s.n, sun), 0.0);
      if (s.key > 0.03) s.key *= shadowAt(s.p, s.n, portWide, e);
      s.fine = clamp(0.05 * portWide / e, 0.0, 1.0);
      s.wave = 0.0;
      own = on;
      colour = portMatter(s);
    } else
#endif
    if (it > 1.5) {
      vec2 place = vec2(on.x / 1.6 + 0.5, on.y / 0.4 + 0.5);
      float letter = place.x > 0.0 && place.x < 1.0 && place.y > 0.0 && place.y < 1.0 ? texture2D(named, place).r : 0.0;
      colour = filmOf(0.5 * s.seen + on.x * 0.2) * (0.06 + 0.5 * pow(1.0 - s.seen, 2.0)) + (tints[1] * 0.7 + 0.3) * letter * 1.1;
    } else {
      s.inward = normalize(-s.p);
      s.open_ = openAt(s.p, s.n, reach, e);
      s.key = max(dot(s.n, sun), 0.0);
      if (s.key > 0.03) s.key *= shadowAt(s.p, s.n, reach, e);
      s.fine = clamp(0.05 * reach / e - 0.5, 0.0, 1.0);
      s.wave = waveOn * exp(-pow((number - waveAt) * 0.9, 2.0));
      own = on; level = number; thick = reach;
      colour = matter(s) * mix(0.15, 1.0, smoothstep(0.08 * close, 0.45 * close, t));
#ifdef VISITS
      // The light of the next world falls out of the opening onto what lies before it
      if (portWide > 0.0) {
        vec3 to = (portAt - s.p) / portWide;
        float far_ = length(to);
        colour += portTint * (0.15 + 0.85 * max(dot(s.n, to / far_), 0.0)) * smoothstep(-0.3, 0.6, dot(-to / far_, vec3(portTurn[0].z, portTurn[1].z, portTurn[2].z))) * 1.6 / (1.0 + far_ * far_ * 0.6);
      }
#endif
    }
#ifdef WALL_BEHIND
    behind = mistOf(rd);
#endif
    colour = mix(colour, behind, 1.0 - exp(-pow(t * 0.5, 2.0)));
  }
  colour = over(colour, rd, at, t);
  colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.05), 0.0) * (1.0 + 0.3 * blaze);
  gl_FragColor = vec4(colour * wake, 1.0);
}`;
