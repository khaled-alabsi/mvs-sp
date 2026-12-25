// The shapes of the effect `shellsea`: the inside of one shell whose tube winds round an axis and grows narrower with each turn, without end. Seen from the
// eye, that shrinks with it, the shell always looks the same; only what grows on its wall comes nearer and goes by. A river runs down the tube. Ribs
// stand in it, each with 16 lamps. Between them its wall is grown over with ammonites whose chambers hold smaller ammonites, and where one is open in its
// middle one sees the next, smaller turns of the shell.
export const RIBS = 12;                  // in one turn
export const LAMPS = 16;                 // on each rib

export const FORMS = `
uniform vec2 size;
uniform vec3 eye;                         // the tip of the shell lies at 0, the eye one away from its axis
uniform float time, bass, mid, high, beat;
uniform float bands[64];
uniform float tight, wide, steep;         // tight: how fast the tube narrows on its way, wide: how wide it is, steep: how much it falls
uniform float cellAt, cellOff;            // how many ribs the eye has passed, whole and the rest
uniform float window_, relief, level, tide;  // how wide the windows stand, how high the spirals are, where the water stands, how high its waves go
uniform vec3 tagAt;
uniform mat3 tagTurn;
uniform float tagWide;

const float TURN = 6.2831853, CELL = ${((2 * Math.PI) / RIBS).toFixed(7)};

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

// What the last call met: 1 the wall, 2 a lamp, 3 the water, 4 the tag
// wall: the way along the tube from the eye on, the angle round the tube, how much larger the tube is here than at the eye, the number of the rib
// grown: how near a rib is, how far out of its groove the place lies, a number of its own for each chamber; lamp: the band a lamp plays, own: the place on it or on the tag
// deep: how far the place is from the middle of its ammonite, as a logarithm
float met, lamp, deep;
vec4 wall;
vec3 grown, own;

// An ammonite on the wall: one tube coiled without end, nine chambers to a turn, and in each chamber a smaller ammonite, coiled the other way, three times over.
// Seen in the logarithm of the place all chambers are squares of one size, which is why nothing is torn where a turn closes
const vec2 COIL = vec2(0.6896170, 0.0766242);
const float COIL_SQUARE = 0.4814410, COIL_SIDE = 0.6938595;
float ammonite(vec2 at, float turnedBy, float hand, float pixel) {
  float high_ = 0.0, much = 1.0, weight = 1.0, out_ = 1.0;
  grown.z = 0.5;
  for (int i = 0; i < 3; i++) {
    float far = max(length(at), 1e-4), side = far * COIL_SIDE, seen = smoothstep(1.5, 7.0, much * side / pixel);
    if (seen <= 0.0) break;
    vec2 z = vec2(log(far), atan(at.y, at.x) * hand + turnedBy), g = vec2(dot(z, COIL), dot(z, vec2(-COIL.y, COIL.x))) / COIL_SQUARE, name = floor(g), f = g - name - 0.5;
    float tube = 1.0 - 4.0 * f.x * f.x, chamber = 1.0 - 0.55 * smoothstep(0.34, 0.5, abs(f.y)), one = tube * chamber;
    if (i == 0) deep = z.x;
    if (i < 2) grown.z = mix(grown.z, chance2(name + float(i) * 7.0), 0.6 * seen * weight);
    out_ *= mix(1.0, 0.25 + 0.75 * one, seen * weight);
    high_ += much * side * 0.2 * one * seen * weight;
    weight *= seen * smoothstep(0.5, 0.33, length(f));
    much *= side;
    at = f;
    hand = -hand;
    turnedBy = turnedBy * 0.7 + chance2(name) * 3.0;
  }
  grown.y = out_;
  return high_;
}

float map(vec3 p, float pixel) {
  float r = max(length(p.xy), 1e-4), turned = atan(p.y, p.x), along = max((r + steep * p.z) / (1.0 + steep * steep), 1e-3);
  // Which turn of the tube is nearest, and which one lies on its other side
  float turns = (log(along) / tight - turned) / TURN, one = floor(turns + 0.5), two = one + (turns > one ? 1.0 : -1.0);
  float wayOne = turned + TURN * one, wayTwo = turned + TURN * two, sizeOne = exp(tight * wayOne), sizeTwo = exp(tight * wayTwo);
  vec2 inOne = vec2(r - sizeOne, p.z - steep * sizeOne), inTwo = vec2(r - sizeTwo, p.z - steep * sizeTwo);
  float farOne = length(inOne) - wide * sizeOne, farTwo = length(inTwo) - wide * sizeTwo;
  bool first = farOne < farTwo;
  float way = first ? wayOne : wayTwo, much = first ? sizeOne : sizeTwo, other = first ? farTwo / sizeTwo : farOne / sizeOne;
  vec2 in_ = (first ? inOne : inTwo) / much;
  // The angle round the tube is counted from its lowest line, where the water hides that the count begins anew
  float l = length(in_), round_ = mod(atan(in_.y, in_.x) + 1.5707963, TURN) - 1.5707963, fine = pixel / much;

  // The ribs, and between them three ammonites: one overhead, one on each side
  float cell = way / CELL - cellOff, name = floor(cell + 0.5), off = (cell - name) * CELL, middle = (fract(cell) - 0.5) * CELL, panel = floor(cell) + cellAt;
  float rib = exp(-pow(off * 15.0, 2.0)), side = clamp(floor((round_ - 1.5707963) / 1.27 + 0.5), -1.0, 1.0), high_ = 0.0, luck = chance(panel * 3.1 + side * 1.7);
  vec2 at = vec2(middle, (round_ - 1.5707963 - side * 1.27) * wide);
  bool near_ = l > wide - 0.13;
  grown = vec3(rib, 1.0, 0.5);
  deep = -2.0;
  if (near_) {
    float hand = luck > 0.5 ? 1.0 : -1.0;
    high_ = ammonite(at, luck * TURN + 0.12 * time + relief * 1.2 * sin(time * 0.6), hand, fine) * (1.0 + 0.9 * relief) * (1.0 - rib) * (side == 0.0 ? smoothstep(0.635, 0.5, abs(at.y / wide)) : smoothstep(0.635, 0.5, -at.y * side / wide));
  }
  float inner = near_ ? wide - 0.045 * rib - high_ : wide - 0.1;
  float d = max(l - wide - 0.022, inner - l);
  met = 1.0;
  wall = vec4(way, round_, much, name + cellAt);
  // Windows: an ammonite whose middle is open, out of the shell or into its next turn. Not every one is
  float open_ = window_ * (side == 0.0 ? 0.75 : 1.0) * smoothstep(0.25, 0.75, chance(panel * 1.7 + side * 5.0)) * 1.25;
  d = max(d, open_ - length(at));
  // The other turn of the tube: only its bark
  d = min(d, max(abs(other) - 0.012 + 0.006 * cos((first ? wayTwo : wayOne) * 48.0), 0.004));

  // The lamps on the rib: 16 each, so four ribs together play the 64 bands
  if (l > wide - 0.14 && l < wide) {
    float part = TURN / ${LAMPS.toFixed(1)}, place = floor(round_ / part), b = (round_ - (place + 0.5) * part) * l;
    float play = bands[int(mod(place + ${(LAMPS / 2).toFixed(1)}, ${LAMPS.toFixed(1)}) + ${LAMPS.toFixed(1)} * mod(name + cellAt, 4.0))];
    float ball = length(vec3(off, b * 0.7, l - wide + 0.05)) - 0.005 - 0.011 * play;
    if (ball < d) { d = ball; met = 2.0; lamp = play; own = vec3(off, b * 0.7, l - wide + 0.05); }
  }

  // The river, only inside the tube
  float swell = 0.012 * sin(way * 9.0 - time * 1.6 + in_.x * 6.0) + 0.008 * sin(way * 17.0 + time * 2.3 - in_.x * 15.0) + 0.02 * (soft(vec3(way * 7.0 + time * 0.8, in_.x * 9.0, time * 0.5)) - 0.5);
  swell += tide * 0.07 * sin(way * 6.0 + time * 3.2) * cos(in_.x * 9.0 + sin(way * 3.0));
  swell += 0.005 * smoothstep(0.01, 0.001, fine) * (soft(vec3(way * 34.0 + time * 1.9, in_.x * 40.0, time * 1.3)) - 0.5);
  float water = max(in_.y - level - swell, l - wide);
  if (water < d) { d = water; met = 3.0; }
  d *= much * (near_ ? 0.62 : 0.85);
  if (tagWide > 0.0) {
    vec3 v = tagTurn * (p - tagAt) / tagWide, w = abs(v) - vec3(1.0, 0.27, 0.015);
    w.x += 0.25 * v.y * v.y;
    float plate = (length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.02) * tagWide * 0.8;
    if (plate < d) { d = plate; met = 4.0; own = v; }
  }
  return d;
}
`;
