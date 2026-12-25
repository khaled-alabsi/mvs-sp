// The shapes of the effect `sunspheres`: balls packed into balls without end. A chain of balls, each 1.8832 times smaller than the one before
// and touching the four before it, runs in a spiral towards one point. Every gap is filled with smaller balls down to dust, by turning
// space inside out at five spheres. The balls of the chain themselves are empty: round halls, one in the next, each with a sun in it.
// One step along the chain (smaller, turned, mirrored) lays the whole world exactly on itself, so a fall through it never ends.
export const BANDS = 64;
export const STEP = 1.8832035059135257;            // how much smaller the next hall is
export const TURN = 1.77941301748;                 // how far it is turned round the axis
const OFF = 0.94435471;                            // of the first hall from the axis
const HIGH = 0.65465367;                           // and above the middle plane; the next one lies below it
const WIDER = 1.035;                               // the halls are a little wider than their balls, so they open into each other
export const SUN_WIDE = 0.17;                      // of a sun, as a share of its hall

const add = (a, b, k = 1) => a.map((value, i) => value + b[i] * k);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((value) => value / Math.hypot(...a));

// The step along the chain, `n` times: for a place, and for a direction, which only turns
export function stepOn(p, n, isPlace = true) {
  const [c, s, k] = [Math.cos(n * TURN), Math.sin(n * TURN), isPlace ? STEP ** -n : 1];
  return [k * (p[0] * c - p[1] * s), k * (p[0] * s + p[1] * c), k * p[2] * (n % 2 ? -1 : 1)];
}
const FIRST = [OFF, 0, HIGH];
export const hallAt = (n) => stepOn(FIRST, n);
export const hallWide = (n) => STEP ** -n;
// Where one hall opens into the next: the place at which the two balls touch
const NECK_AT = add(FIRST, add(hallAt(1), FIRST, -1), 1 / (1 + 1 / STEP));
export const neckAt = (n) => stepOn(NECK_AT, n);
// The sun of a hall stands beside the way through it
const PREVIOUS = neckAt(-1);
const WAY = unit(add(NECK_AT, PREVIOUS, -1));
const ASIDE = unit(cross(WAY, add(FIRST, PREVIOUS, -1)));
const SUN_OFF = add(ASIDE.map((value) => value * 0.5), unit(cross(ASIDE, WAY)), 0.12);
export const sunAt = (n) => stepOn(add(FIRST, SUN_OFF), n);
export const sunAxis = (n) => stepOn(WAY, n, false);

// The sphere at which ball `skip` is turned into the next one of the packing: it stands upright on the four others
function mirrorOf(skip) {
  const list = [0, 1, 2, 3, 4].filter((i) => i !== skip).map((i) => ({c: hallAt(i - 2), r: hallWide(i - 2)}));
  const [first, ...rest] = list;
  const rows = rest.map(({c}) => add(first.c, c, -1).map((value) => value * 2));
  const right = rest.map(({c, r}) => dot(first.c, first.c) - first.r ** 2 - dot(c, c) + r ** 2);
  const whole = dot(rows[0], cross(rows[1], rows[2]));
  const middle = [0, 1, 2].map((axis) => {
    const m = rows.map((row, i) => row.map((value, j) => (j === axis ? right[i] : value)));
    return dot(m[0], cross(m[1], m[2])) / whole;
  });
  const wide = dot(add(middle, first.c, -1), add(middle, first.c, -1)) - first.r ** 2;
  const away = add(hallAt(skip - 2), middle, -1);
  return {middle, wide, side: dot(away, away) < wide ? 1 : -1};
}

const mirrors = [0, 1, 2, 3, 4].map(mirrorOf);
const near = [-2, -1, 0, 1, 2, -3, -4];     // the halls round a place; the first five are also the five balls the packing grows from
const num = (value) => value.toFixed(9);
const vecs = (list) => `vec3[${list.length}](${list.map((v) => `vec3(${v.map(num).join(", ")})`).join(", ")})`;
const nums = (list) => `float[${list.length}](${list.map(num).join(", ")})`;

export const COMMON = `
precision highp float;
uniform vec2 size;
uniform float time, bass, mid, high, beat, apart, hall0, bitten, bandsOn, nightAt;
uniform float bands[${BANDS}];
uniform float gone[5];               // of each kind of ball: 0 whole, 1 eaten
uniform vec3 shipAt;
uniform mat3 shipIn;
uniform float shipWide, screw;

const float PI = 3.14159265;
const float LOGSTEP = ${num(Math.log(STEP))};
const vec3 CC[7] = ${vecs(near.map(hallAt))};
const float CN[7] = ${nums(near)};
const float CR[7] = ${nums(near.map(hallWide))};
const vec3 MC[5] = ${vecs(mirrors.map(({middle}) => middle))};
const float MW[5] = ${nums(mirrors.map(({wide}) => wide))};
const float MS[5] = ${nums(mirrors.map(({side}) => side))};
const vec3 SC[7] = ${vecs(near.map(sunAt))};
const vec3 SA[7] = ${vecs(near.map(sunAxis))};

// What the last look met: 0 a ball, 1 a sun, 2 a bead of a sun's ring, 3 the cut face of a ball
int thing;
float kindOf, curve, hallOf;         // the kind of ball 0 to 4, 1 / its radius against the hall's, the hall's number
float hallNear;                      // the empty hall nearest by, of the five
vec3 here;                           // the place in the measure of its hall
float grow;                          // how much smaller than the first hall that measure is

float chance(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float soft(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(chance(i), chance(i + vec3(1, 0, 0)), f.x), mix(chance(i + vec3(0, 1, 0)), chance(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(chance(i + vec3(0, 0, 1)), chance(i + vec3(1, 0, 1)), f.x), mix(chance(i + vec3(0, 1, 1)), chance(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float sincosFree(float n) { return mod(n, 2.0) < 0.5 ? 1.0 : -1.0; }

// Into the measure of the hall that lies about as far from the end of the chain as the place does
vec3 intoHall(vec3 p) {
  hallOf = -floor(log(length(p) / 1.1490696) / LOGSTEP + 0.5);
  grow = exp(LOGSTEP * hallOf);
  float a = -hallOf * ${num(TURN)}, c = cos(a), s = sin(a);
  return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z * sincosFree(hallOf)) * grow;
}

// The distance to the packed balls, exact for the five balls round the place where the turning ends
float packed(vec3 p, float fine) {
  vec3 z = p, q = vec3(0.0);
  float dr = 1.0, rho = 1.0;
  bool isMoved = false;
  for (int i = 0; i < 9; i++) {
    bool isAny = false;
    for (int j = 0; j < 5; j++) {
      vec3 v = z - MC[j];
      float d2 = max(dot(v, v), 1e-9);
      if (MS[j] * (MW[j] - d2) < -1e-5) {
        float k = MW[j] / d2;
        z = MC[j] + v * k;
        dr *= k;
        if (isMoved) { vec3 w = q - MC[j]; float m = MW[j] / max(dot(w, w), 1e-9); q = MC[j] + w * m; rho *= m; }
        else { q = MC[j]; rho = MW[j]; isMoved = true; }
        isAny = true;
      }
    }
    if (!isAny || dr * fine > 1.2) break;
  }
  float d = 1e5;
  for (int j = 0; j < 5; j++) {
    vec3 v = z - CC[j], w = q - CC[j];
    float f = (dot(v, v) / CR[j] - CR[j]) * 0.5 / dr;
    float k = max(isMoved ? (dot(w, w) / CR[j] - CR[j]) / rho : 1.0 / CR[j], 0.02);
    float kind = mod(float(j) + hallOf + hall0 + 1000.0, 5.0);
    int number = int(kind + 0.5);
    float one = 2.0 * f / (1.0 + sqrt(max(1.0 + 2.0 * f * k, 0.0))) + (apart + gone[number] * 1.02) / k;
    if (one < d) { d = one; kindOf = float(number); curve = k; }
  }
  return d;
}

// A sun with the bites that are gone from it, and its ring of 64 beads, each as long as its band of sound is loud
float sunForm(vec3 p, int j) {
  vec3 v = (p - SC[j]) / CR[j];
  float far = length(v);
  if (far > 0.75) return (far - 0.6) * CR[j];
  float d = far - ${num(SUN_WIDE)};
  vec3 axis = SA[j], side = normalize(cross(axis, vec3(0.31, 0.2, 0.93))), top = cross(axis, side);
  vec3 at = vec3(dot(v, side), dot(v, top), dot(v, axis));
  for (int i = 0; i < 4; i++) {
    float eaten = clamp(bitten - float(i), 0.0, 1.0);
    if (eaten <= 0.0) break;
    float a = float(i) * 2.4 + 0.6;
    vec3 from = vec3(cos(a), sin(a), 0.5 * sin(a * 3.0)) * ${num(SUN_WIDE)};
    d = max(d, 0.13 * eaten - length(at - from));
  }
  thing = 1;
  if (bandsOn > 0.0) {
    float turns = (atan(at.y, at.x) / (2.0 * PI) + 0.5) * ${BANDS}.0;
    float slot = floor(turns);
    int band = int(slot < ${BANDS / 2}.0 ? slot * 2.0 : (${BANDS - 1}.0 - slot) * 2.0 + 1.0);
    float r = length(at.xy), tall = 0.02 + bands[band] * 0.2;
    vec2 off = vec2((turns - slot - 0.5) * 2.0 * PI / ${BANDS}.0 * r, at.z);
    float out_ = max(${num(SUN_WIDE + 0.07)} - r, r - ${num(SUN_WIDE + 0.07)} - tall);
    float bead = length(vec3(off, max(out_, 0.0))) - 0.0075 * bandsOn;
    if (bead < d) { d = bead; thing = 2; }
  }
  return d * CR[j];
}

// The small brass diving ship, a measure for the size of all: hull, ribs, dome, round windows, fins, a screw and a lamp. x: ahead, y: up
vec3 shipPlace;                      // the place on it, in its own measure
float shipPart;                      // 0 hull, 1 bright brass, 2 lit glass
float shipForm(vec3 v) {
  shipPlace = v;
  float slim = 0.5 - 0.22 * smoothstep(-0.3, -1.3, v.x) - 0.1 * smoothstep(0.6, 1.2, v.x);
  float hull = (length(vec3(max(abs(v.x + 0.05) - 0.75, 0.0), v.yz)) - slim) * 0.8;
  float rib = 1e5;
  for (int i = 0; i < 4; i++) {
    float x = i == 0 ? -0.98 : i == 1 ? -0.7 : i == 2 ? 0.62 : 0.86;           // none across the name
    rib = min(rib, length(vec2(v.x - x, length(v.yz) - (0.5 - 0.22 * smoothstep(-0.3, -1.3, x) - 0.1 * smoothstep(0.6, 1.2, x)))) - 0.028);
  }
  float dome = length(v - vec3(0.12, 0.5, 0.0)) - 0.27;
  rib = min(rib, length(vec2(length(v.xz - vec2(0.12, 0.0)) - 0.27, v.y - 0.52)) - 0.035);
  float glass = dome;
  for (int i = 0; i < 3; i++) {
    vec3 w = vec3(v.x - (-0.48 + 0.48 * float(i)), v.y - 0.12, abs(v.z) - 0.47);
    rib = min(rib, length(vec2(length(w.xy) - 0.12, w.z)) - 0.03);
    glass = min(glass, max(length(w.xy) - 0.11, abs(w.z) - 0.02));
  }
  float a = atan(v.z, v.y), third = mod(a + PI / 4.0, PI / 2.0) - PI / 4.0, r = length(v.yz);
  vec2 fin = vec2(r * cos(third), r * sin(third));
  float fins = max(max(abs(fin.y) - 0.018, abs(v.x + 1.0 + 0.25 * fin.x) - 0.17), abs(fin.x - 0.38) - 0.2);
  float b = a + screw, blade = mod(b, 2.0 * PI / 3.0) - PI / 3.0;
  float blades = max(max(abs(v.x + 1.42 + blade * r * 0.55) - 0.016, r * abs(blade) - 0.045 - 0.22 * r), r - 0.34) * 0.6;
  blades = min(blades, max(r - 0.055, abs(v.x + 1.36) - 0.13));
  float lampBall = length(v - vec3(1.1, -0.05, 0.0)) - 0.17;
  glass = min(glass, lampBall);
  float d = min(min(hull, fins), min(min(rib, blades), glass));
  shipPart = d == glass ? 2.0 : (d == rib || d == blades) ? 1.0 : 0.0;
  return d;
}

float map(vec3 p, float fine) {
  vec3 z = intoHall(p);
  here = z;
  float d = packed(z, fine * grow);
  int met = 0;
  float hollow = 1e5;
  for (int j = 0; j < 7; j++) {
    float one = length(z - CC[j]) - CR[j] * ${num(WIDER)};
    if (one < hollow) { hollow = one; hallNear = float(j); }
  }
  // The hall cuts the balls round it, and every cut has a rounded edge, like a polished pebble
  float round_ = 0.055 * CR[int(hallNear)], share = clamp(0.5 - 0.5 * (-hollow - d) / round_, 0.0, 1.0);
  d = mix(-hollow, d, share) + round_ * share * (1.0 - share);
  thing = met;
  float lit = sunForm(z, int(hallNear));
  if (lit < d) d = lit; else thing = met;
  d /= grow;
  if (shipWide > 0.0) {
    vec3 v = shipIn * (p - shipAt) / shipWide;
    float far = length(v) - 1.75;
    float one = far > 0.3 ? far : shipForm(v);
    if (one * shipWide < d) { d = one * shipWide; thing = 4; }
  }
  return d;
}`;
