// The shapes of the effect `fractal`, as distance estimates in GLSL: the Mandelbulb planet with its door, five kinds of endless shaft, the
// great teeth, the lids, the ring of ribs and the hall of vaults. Every shape of the shaft repeats after one step of its scale.
export const BANDS = 64;
export const CELLS = 4;                 // of the folding round the shaft
export const WALL = 0.46;               // the half angle of the shaft
export const PERIOD = 2 / (CELLS / (Math.PI * Math.sin(WALL)));       // one step of the shaft's scale, in the logarithm of the distance
export const TEETH_STEP = Math.LN10;    // from one ring of great teeth to the next: ten times smaller

export const COMMON = `
precision highp float;
uniform vec2 size;
uniform float zoom, time, bass, mid, high, beat, lamp, kickAge, kickPower, lace, power, flow, spiral;
uniform float bands[${BANDS}];
uniform int kindA, kindB;
uniform float kindMix, open, bite, biteZoom, gap, lidAt, lidWide, pierced;
uniform vec3 doorAt, doorX, doorY, doorN;
uniform float doorWide;
uniform vec3 portalAt, portalN;
uniform float portalWide;
uniform mat3 portalInto;
uniform sampler2D carved;

const float WALL = ${WALL.toFixed(5)};
const float K = ${CELLS.toFixed(1)} / (3.14159265 * ${Math.sin(WALL).toFixed(7)});
const float PI = 3.14159265;

int body;              // what is marched now: 0 the planet, 1 the shaft, 2 the hall
vec3 eyeNow;
float ribDistance, biteDistance, lidDistance, frameDistance, mouthDistance;

float chance(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// Noise that repeats after \`wrap\` in each direction, so a step of the shaft's scale cannot be seen
float soft(vec3 p, vec3 wrap) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec3 a = mod(i, wrap), b = mod(i + 1.0, wrap);
  return mix(mix(mix(chance(vec3(a.x, a.y, a.z)), chance(vec3(b.x, a.y, a.z)), f.x), mix(chance(vec3(a.x, b.y, a.z)), chance(vec3(b.x, b.y, a.z)), f.x), f.y),
             mix(mix(chance(vec3(a.x, a.y, b.z)), chance(vec3(b.x, a.y, b.z)), f.x), mix(chance(vec3(a.x, b.y, b.z)), chance(vec3(b.x, b.y, b.z)), f.x), f.y), f.z);
}
float melt(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// Holes carved hole in hole, every level three times finer. trap: the level, 0 in the middle of its hole to 1 at its rim, a number of its own
void carve(inout float d, inout vec4 trap, vec3 w, int from, int to, float wideFirst, float fineCell) {
  float s = pow(3.0, float(from));
  float room = (lace - 1.17) * 0.7;
  for (int i = from; i < to; i++) {
    if (i > from && s * fineCell > 0.55) break;
    vec3 moved = w * s + vec3(1.0, 0.55, 1.0) + vec3(0.0, 0.67, 0.0) * float(i);
    vec3 a = mod(moved, 2.0) - 1.0;
    float far = length(a);
    float wide = (i == from ? wideFirst : i == from + 1 ? 1.02 : 0.94) + room;
    float hole = (wide - far) / s;
    if (hole > d) {
      d = hole;
      vec3 cell = mod(floor(moved * 0.5), vec3(s, 64.0, s));
      trap = vec4(float(i), far / wide, chance(cell + float(i) * 7.0), 0.0);
    }
    s *= 3.0;
  }
}

// A thing that juts out of the wall takes the place of what was there
void build(inout float d, inout vec4 trap, float thing, float level, float inner, float own) {
  if (thing < d) { d = thing; trap = vec4(level, inner, own, 0.0); }
}

// The five kinds of shaft. w: along, into the rock, round. 0 teeth, 1 lace, 2 ribbed vaults, 3 bubbles of stone, 4 roots
float formAt(int kind, vec3 w, float fineCell, out vec4 trap) {
  float h = w.y;
  trap = vec4(-1.0, 1.0, 0.5, 0.0);
  float d;
  if (kind == 0) {
    d = -h;
    carve(d, trap, w, 0, 6, 1.1, fineCell);
    float ring = length(vec2(fract(w.x) - 0.5, h + 0.02)) - 0.105 - 0.012 * sin(w.z * 12.0 * PI);
    float spine = length(vec2(fract(w.z + 0.5) - 0.5, h - 0.03)) - 0.075 - 0.012 * sin(w.x * 10.0 * PI);
    vec2 cell = fract(w.xz * 2.0) - 0.5;
    float tooth = max(length(cell) * 0.5 - 0.08 * clamp((h + 0.42) * 2.3, 0.0, 1.0), max(-h - 0.42, h)) * 0.8;
    float built = min(min(ring, spine), tooth);
    if (7.0 * fineCell < 0.55) built = max(built, (0.62 - length(mod(w * 7.0, 2.0) - 1.0)) / 7.0);
    build(d, trap, built, 9.0, clamp(built * 8.0 + 0.5, 0.0, 1.0), 0.7);
  } else if (kind == 1) {
    // Two thin walls of bone, one behind the other, and nothing but light behind them
    float inner = max(-h - 0.02, h - 0.07);
    carve(inner, trap, w, 0, 4, 1.3, fineCell);
    vec4 other = vec4(-1.0, 1.0, 0.5, 0.0);
    float outer = max(0.42 - h, h - 0.5);
    carve(outer, other, w + vec3(0.6, 0.3, 0.45), 0, 4, 1.24, fineCell);
    d = inner;
    if (outer < inner) { d = outer; trap = other; }
  } else if (kind == 2) {
    d = 0.3 - h;
    carve(d, trap, w, 1, 5, 1.05, fineCell);
    vec2 ring = vec2((fract(w.x * 2.0) - 0.5) * 0.5, h - 0.05 - 0.14 * abs(sin(w.z * 2.0 * PI)));
    float rib = length(ring) - 0.065 - 0.016 * abs(sin(atan(ring.y, ring.x) * 5.0));
    vec2 post = vec2((fract(w.z * 2.0) - 0.5) * 0.5, h - 0.2);
    float column = length(post) - 0.07 - 0.015 * abs(sin(atan(post.y, post.x) * 6.0 + w.x * 4.0 * PI));
    float built = melt(rib, column, 0.06);
    if (9.0 * fineCell < 0.55) built = max(built, (0.55 - length(mod(w * 9.0, 2.0) - 1.0)) / 9.0);
    build(d, trap, built, 9.0, clamp(built * 9.0 + 0.5, 0.0, 1.0), 0.25);
  } else if (kind == 3) {
    d = 0.45 - h;
    float s = 1.0;
    for (int i = 0; i < 4; i++) {
      if (i > 0 && s * fineCell > 0.3) break;
      vec3 moved = w * s * 2.0 + vec3(0.37, 0.0, 0.61) * float(i);
      vec3 a = mod(moved, 2.0) - 1.0;
      vec3 cell = mod(floor(moved * 0.5), vec3(s * 2.0, 64.0, s * 2.0));
      float own = chance(cell + float(i) * 13.0);
      a.y = (h - 0.14 + float(i) * 0.14 - 0.08 * sin((w.x + w.z) * PI)) * s * 2.0;
      float ball = (length(a) - (0.5 + own * 0.4 + (lace - 1.17))) / (s * 2.0);
      // Each bubble is a shell with round windows into it
      ball = max(ball, (0.52 - length(mod(a * 2.5 + own, 2.0) - 1.0)) / (s * 5.0));
      build(d, trap, ball, float(i), clamp(length(a) * 0.8, 0.0, 1.0), own);
      s *= 3.0;
    }
  } else {
    d = 0.55 - h;
    carve(d, trap, w, 2, 5, 1.0, fineCell);
    float roots = 10.0;
    float s = 1.0;
    for (int i = 0; i < 4; i++) {
      float n = float(i);
      vec2 p = vec2(w.z * s + 0.38 * sin(w.x * PI * (1.0 + n)) + 0.37 * n, (h - 0.02 - 0.11 * n - 0.1 * sin(w.x * 2.0 * PI + w.z * PI * s + n)) * s);
      vec2 q = vec2(w.x * s + 0.4 * sin(w.z * PI * (1.0 + n)) + 0.19 * n, (h - 0.12 - 0.09 * n - 0.1 * cos(w.z * 3.0 * PI + n)) * s);
      float bark = 1.0 + 0.16 * sin(atan(p.y, fract(p.x) - 0.5) * 7.0 + w.x * 8.0 * PI) * sin(w.z * 14.0 * PI);
      roots = melt(roots, (length(vec2(fract(p.x) - 0.5, p.y)) - (0.13 - 0.012 * n) * bark) / s, 0.07 / s);
      roots = melt(roots, (length(vec2(fract(q.x) - 0.5, q.y)) - (0.085 - 0.008 * n) * bark) / s, 0.06 / s);
      s *= 2.0;
    }
    build(d, trap, roots, 9.0, clamp(roots * 10.0 + 0.5, 0.0, 1.0), 0.5);
  }
  return d;
}

// Where a place of the shaft lies in the folding: x along it, y away from its axis, z round it
vec3 unrolled(vec3 p, out float r, out float theta, out float phi) {
  r = length(p);
  theta = acos(clamp(p.z / r, -1.0, 1.0));
  phi = atan(p.y, p.x);
  return vec3((log(r) - zoom) * K, (theta - WALL - open) * K, phi * K * ${Math.sin(WALL).toFixed(7)});
}

int bandOf(float slot) { return int(mod(slot < ${BANDS / 2}.0 ? slot * 2.0 : (${BANDS - 1}.0 - slot) * 2.0 + 1.0, ${BANDS}.0)); }

float shaft(vec3 p, float fine, out vec4 trap) {
  float r, theta, phi;
  vec3 q = unrolled(p, r, theta, phi);
  float wave = kickPower * exp(-pow(log(r) - (-3.6 + kickAge * 7.0), 2.0) * 5.0);      // a kick's wave runs out from the depth
  float bulge = 0.07 * sin(q.x * PI + 1.0) * sin(q.z * 2.0 * PI) + 0.04 * sin(q.z * 3.0 * PI + q.x * PI) + bass * 0.022 + wave * 0.035 + 0.008 * sin(time * 1.1);
  float h = q.y + bulge * K;
  // Bent cells, so no row of holes runs straight; every bend repeats with the cells
  vec3 w = vec3(q.x, h, q.z);
  w.x += 0.09 * sin(q.z * PI + h * 2.0);
  // The walls turn in a slow spiral: a whole turn of the cells for each step, so the step still repeats
  w.z += q.x * spiral + 0.09 * sin(q.x * PI - h * 1.6) + 0.22 * sin(q.x * PI + time * 0.23);
  float fineCell = fine / r * K;
  float d = formAt(kindA, w, fineCell, trap);
  if (kindMix > 0.0) {             // one kind grows into the next
    vec4 other;
    float next = formAt(kindB, w, fineCell, other);
    d = mix(d, next, kindMix);
    if (kindMix > 0.5) trap = other;
  }
  float angle = d / (K * (1.25 + 0.45 * abs(spiral)));

  // The ring of ribs, once in every step of the scale: each band of sound grows its rib of stone inwards, bent and knotted
  float wall = WALL + open;
  float along = (fract(q.x * 0.5) - 0.5) * 2.0 / K;
  float turns = (phi / (2.0 * PI) + 0.5) * ${BANDS}.0;
  float slot = floor(turns);
  int band = bandOf(slot);
  float own = chance(vec3(slot, 3.0, 1.0));
  float inner = wall - 0.035 - own * 0.02 - bands[band] * 0.17;
  float reach = clamp((theta - inner) / (wall - inner), 0.0, 1.0);
  float side = (turns - slot - 0.5) * (2.0 * PI / ${BANDS}.0) * sin(theta) + 0.009 * sin(theta * 55.0 + own * 20.0) * (1.0 - reach * 0.5);
  float ahead = along + 0.014 * sin(theta * 37.0 + own * 40.0);
  float knot = 0.75 + 0.35 * sin(theta * 120.0 + own * 9.0) * sin(theta * 43.0 + own * 31.0);
  float thick = (0.0035 + 0.013 * reach * reach) * knot;
  float rib = max(length(vec2(side, ahead * 0.8)) - thick, max(inner - theta, theta - wall - 0.12));
  ribDistance = rib * r;
  angle = min(angle, rib * 0.8);

  // Far out the rock is whole, so no ray runs through to nothing; the lace and an opening shaft let it through
  if (open == 0.0 && kindA != 1 && kindB != 1) angle = min(angle, WALL + 0.66 - theta);

  // The great teeth: ring after ring, each ten times smaller than the one before, each tooth covered with teeth
  biteDistance = 1e5;
  if (bite > 0.0) {
    float u = (fract((log(r) - biteZoom) / ${TEETH_STEP.toFixed(7)} + 0.5) - 0.5) * ${TEETH_STEP.toFixed(7)};
    float ringNumber = floor((log(r) - biteZoom) / ${TEETH_STEP.toFixed(7)} + 0.5);
    float sector = (fract(phi / (2.0 * PI) * 9.0 + ringNumber * 0.5) - 0.5) * (2.0 * PI / 9.0);
    float tip = mix(wall + 0.1, gap, bite);
    float grown = clamp((theta - tip) / (wall - tip), 0.0, 1.0);
    vec2 across = vec2(sector * sin(theta), u * 0.55);
    float tooth = length(across) - 0.115 * pow(grown, 1.15) - 0.002;          // thin and pointed, dark gaps between
    vec2 skin = vec2(atan(across.y, across.x) * 3.0, grown * 9.0);
    float little = pow(max(0.0, 1.0 - length(fract(skin) - 0.5) * 2.2), 0.6);
    vec2 finer = fract(skin * 4.0) - 0.5;
    tooth -= (little * 0.026 + max(0.0, 1.0 - length(finer) * 2.2) * 0.006) * grown;
    tooth = max(tooth, max(tip - theta, abs(u) - 0.5)) * 0.55;
    biteDistance = tooth * r;
    angle = min(angle, tooth);
  }

  // A lid across the shaft, with an opening that closes as the eye comes near
  lidDistance = 1e5;
  if (lidWide > 0.0) {
    float u = log(r) - lidAt;
    float lash = 0.028 * abs(sin(phi * 9.0)) + 0.012 * abs(sin(phi * 27.0 + 1.0));
    float edge = lidWide + lash;
    float lid = max(abs(u + 0.25 * (theta - edge) * (theta - edge)) - 0.012 - 0.03 * clamp((theta - edge) * 6.0, 0.0, 1.0) * (0.6 + 0.4 * sin(phi * 18.0 + theta * 30.0)), edge - theta) * 0.7;
    lidDistance = lid * r;
    angle = min(angle, lid);
  }
  float open_ = angle * r;

  // The mouth in the wall, the way to it kept free, a lip of beads round it
  mouthDistance = 1e5;
  if (portalWide > 0.0) {
    vec3 v = p - portalAt, way = vec3(0.0, 0.0, 1.0) - portalAt;
    float near = clamp(dot(v, way) / dot(way, way), 0.0, 1.0);
    open_ = max(open_, portalWide * (2.1 + near) - length(v - way * near));
    float off = dot(v, portalN);
    // Not a smooth hoop: a wreath of knots, a smaller knot on each, and thorns that lean into the mouth
    vec3 m = portalInto * v;
    float ang = atan(m.y, m.x);
    float knot = 0.55 + 0.45 * abs(cos(ang * 12.0)) + 0.2 * abs(cos(ang * 48.0));
    float out_ = length(v - portalN * off) - portalWide * (1.15 - 0.07 * pow(abs(cos(ang * 24.0)), 8.0));
    float ring = (length(vec2(out_, off - portalWide * 0.05 * sin(ang * 36.0))) - portalWide * 0.13 * knot) * 0.7;
    mouthDistance = ring;
    open_ = min(open_, ring);
  }
  return open_;
}

float bulb(vec3 p, out vec4 trap) {
  vec3 z = p;
  float dr = 1.0, r = length(z), deep = r * r, ring = 10.0;
  trap = vec4(r * r);
  frameDistance = 1e5;
  float d = r - 1.3;
  if (r < 1.6) {
    for (int i = 0; i < 8; i++) {
      r = length(z);
      if (r > 2.0) break;
      float theta = acos(clamp(z.z / r, -1.0, 1.0)) * power + flow * 0.25;
      float phi = atan(z.y, z.x) * power;
      float grown = pow(r, power - 1.0);
      dr = grown * power * dr + 1.0;
      z = grown * r * vec3(sin(theta) * cos(phi), sin(theta) * sin(phi), cos(theta)) + p;
      deep = min(deep, dot(z, z));
      ring = min(ring, abs(length(z) - 0.78));
    }
    d = 0.5 * log(max(r, 1e-6)) * r / dr;
  }
  trap = vec4(deep, ring, 0.0, 0.0);
  // The body pierced all over, its heart behind the holes
  if (pierced > 0.0) {
    float hole = length(mod(p * 4.5 + 1.0, 2.0) - 1.0) / 4.5 - 0.15 * pierced;
    d = max(d, -max(hole, 0.5 - length(p)));
    float heart = length(p) - 0.46 - 0.05 * beat;
    if (heart < d) { d = heart; trap = vec4(0.0, 0.0, 1.0, 0.0); }
  }
  // The door: a shaft mouth let into the body, in a frame of cast concrete
  if (doorWide > 0.0) {
    vec3 v = p - doorAt;
    float out_ = dot(v, doorN);
    float off = length(v - doorN * out_);
    d = max(d, -max(off - doorWide * 1.45, -out_ - 0.5));
    float frame = length(max(vec2(abs(off - doorWide * 1.55) - doorWide * 0.52, abs(out_ + 0.02) - 0.03), 0.0)) - 0.008;
    frameDistance = frame;
    d = min(d, frame);
  }
  return d;
}

// The hall: the same kind of folding seen from within, on and on
float hall(vec3 p, float fine, out vec4 trap) {
  vec3 q = p * 0.42;
  float scale = 1.0;
  vec4 least = vec4(10.0);
  for (int i = 0; i < 9; i++) {
    q = -1.0 + 2.0 * fract(0.5 * q + 0.5);
    float r2 = dot(q, q);
    least = min(least, vec4(abs(q), r2));
    float k = lace / r2;
    q *= k;
    scale *= k;
    if (scale * fine * 0.42 > 0.6) break;
  }
  trap = least;
  float d = 0.25 * abs(q.y) / scale / 0.42;
  return max(d, 0.55 - length((p - eyeNow) * vec3(1.0, 1.0, 0.75)));
}

float map(vec3 p, float fine, out vec4 trap) {
  if (body == 0) return bulb(p, trap);
  if (body == 1) return shaft(p, fine, trap);
  return hall(p, fine, trap);
}`;
