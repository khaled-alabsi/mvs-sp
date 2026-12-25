// The shapes of the effect `icefern`: snow crystals whose every branch carries smaller branches at sixty degrees, each a whole branch again. They
// stand as a wood on a frozen lake and hang above it, and one branch can be fallen into without end.
export const NEEDLES = 64;
export const WOOD = 4;                    // the width of a cell of the wood
export const FERN = {step: 0.16, ratio: 0.4, most: 5};   // from one side branch to the next, how long the first one is, how many there are

export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform float bands[${NEEDLES}];
uniform float twist, front, eyeZ;         // how far each branch turns out of its parent's plane; how far ahead the wood is grown
uniform float dive;                       // 1 while the eye falls into one branch
uniform vec3 diveAt;
uniform mat3 diveTurn;
uniform float diveScale;
uniform float ringOn, ringZ, clearing, giant, giantHigh, giantTurn;
uniform vec3 bird;
uniform mat3 birdTurn;
uniform float birdWide, flap;
uniform float bendOn;

float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = i.xy + i.z * vec2(37.0, 17.0);
  float low = mix(mix(chance(e), chance(e + vec2(1, 0)), f.x), mix(chance(e + vec2(0, 1)), chance(e + vec2(1, 1)), f.x), f.y);
  e += vec2(37.0, 17.0);
  return mix(low, mix(mix(chance(e), chance(e + vec2(1, 0)), f.x), mix(chance(e + vec2(0, 1)), chance(e + vec2(1, 1)), f.x), f.y), f.z);
}
vec2 spun(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// The lake is bent along the way, so the eye always flies between the crystals. Near a ring or a giant crystal it runs straight, or the bend would
// pull them out of shape
float wayX(float z) { return bendOn * smoothstep(9.0, 19.0, abs(z - ringZ)) * (sin(z * 0.16) * 1.5 + sin(z * 0.071 + 1.0) * 1.8); }

// What the last call met: 1 a crystal, 2 a needle of the ring, 3 the bird, 4 frost on the lake
float met, kind, iceFar;                 // and how far the next crystal of the wood is
float solid;                              // how far the next thing is that throws a shadow; the borders of the cells throw none
vec3 own;                                 // the place in the branch that was met, in that branch's own measure
float ownScale;

// One branch: it starts at zero, runs along x and is one long
float fern(vec3 p, float grown, float pixel) {
  float d = 1e3, s = 1.0;
  for (int i = 0; i < 8; i++) {
    p.y = abs(p.y);
    float x = clamp(p.x, 0.0, grown);
    // A stem with six flat sides that ends in a point, and thin plates of ice in the corners where branches leave it
    float thick = 0.034 * (1.0 - 0.6 * x / max(grown, 0.05)) * smoothstep(1.02, 0.86, x / max(grown, 0.05)) + 0.001;
    float side = max(p.y * 0.5 + abs(p.z) * 0.866, p.y);
    float stem = max(side - thick, max(p.x - grown, -p.x - 0.02));
    float cut = (fract(p.x / ${FERN.step.toFixed(3)}) - 0.0) * ${FERN.step.toFixed(3)};
    float web = max(max(abs(p.z) - 0.007, p.y - 0.085 * (1.0 - x) - 0.35 * (${FERN.step.toFixed(3)} - cut) * (1.0 - x) + 0.03), max(p.x - grown * 0.9, -p.x));
    stem = min(stem, web * 0.8);
    if (stem * s < d) { d = stem * s; own = p; ownScale = s; }
    float number = clamp(floor((p.x - p.y * 0.577) / ${FERN.step.toFixed(3)} + 0.5), 1.0, ${FERN.most.toFixed(1)});
    float base = number * ${FERN.step.toFixed(3)};
    float reach = ${FERN.ratio.toFixed(3)} * (1.06 - base) * smoothstep(0.0, 0.3, grown * 1.25 - base);
    if (reach < 0.01 || s * reach < pixel * 1.5) break;
    p.x -= base;
    p.xy = vec2(0.5 * p.x + 0.8660254 * p.y, -0.8660254 * p.x + 0.5 * p.y);
    p.yz = spun(p.yz, twist);
    p /= reach;
    s *= reach;
  }
  return d;
}

float crystal(vec3 p, float grown, float pixel) {
  float r = length(p);
  if (r > 1.35) return r - 1.1;
  float a = atan(p.y, p.x), part = 1.0471975;
  a = mod(a + 0.5 * part, part) - 0.5 * part;
  p.xy = length(p.xy) * vec2(cos(a), sin(a));
  float d = fern(p, grown, pixel);
  // The heart of it: a six sided plate with a smaller one on it
  float six = p.x * 0.985 + abs(p.y) * 0.17;
  float plate = max(six - 0.17 * grown, abs(p.z) - 0.02);
  plate = min(plate, max(six - 0.1 * grown, abs(p.z) - 0.036));
  if (plate < d) { d = plate; own = p; ownScale = 1.0; }
  return d;
}

float wood(vec3 p, float pixel) {
  vec3 id = vec3(floor(p.x / ${WOOD.toFixed(1)}), floor(p.y / ${WOOD.toFixed(1)}), floor(p.z / ${WOOD.toFixed(1)}));
  vec3 middle = (id + 0.5) * ${WOOD.toFixed(1)};
  vec3 off = p - middle;
  vec3 wall = 0.5 * ${WOOD.toFixed(1)} - abs(off);
  float border = min(wall.x, min(wall.y, wall.z)) + 0.25;
  iceFar = 1e3;
  if (id.y > 2.0) return p.y - 11.0;
  float one = chance(id.xz + id.y * 17.0 + 3.0), two = chance(id.zx * 1.7 + id.y * 5.0 + 11.0);
  if (id.y > 0.5 && one > 0.45) return border;
  if (abs(middle.z - ringZ) < clearing && abs(middle.x) < clearing) return border;
  float wide = mix(1.25, 1.85, two);
  vec3 q = off;
  if (id.y < 0.5) q.y = p.y - wide * 0.42;
  q.xz = spun(q.xz, (one - 0.5) * 1.9 + (id.y > 0.5 ? time * 0.12 * (two - 0.5) : 0.0));
  q.yz = spun(q.yz, (two - 0.5) * 0.7);
  q.xy = spun(q.xy, one * 6.0 + (id.y > 0.5 ? time * 0.2 * (one - 0.3) : 0.0));
  float grown = smoothstep(front + 2.0 * one, front - 6.0 + 2.0 * one, middle.z - eyeZ);
  if (grown < 0.02) return border;
  wide *= 1.0 + 0.03 * beat;
  float d = crystal(q / wide, max(grown, 0.03), pixel / wide) * wide;
  ownScale *= wide;
  iceFar = d;
  kind = one * 7.0 + two;
  return min(d, border);
}

float frost(vec3 p, float pixel) {
  if (p.y > 0.6) return p.y - 0.4;
  vec2 id = floor(p.xz / 0.9), off = p.xz - (id + 0.5) * 0.9;
  float one = chance(id + 41.0), border = 0.45 - max(abs(off.x), abs(off.y)) + 0.06;
  if (one > 0.6 || abs((id.x + 0.5) * 0.9) < 0.5) return border;
  float wide = 0.2 + 0.36 * one, part = 1.2566371;
  float a = atan(off.y, off.x) + one * 20.0;
  a = mod(a, part) - 0.5 * part;
  vec3 q = vec3(length(off) * cos(a), p.y, length(off) * sin(a)) / wide;
  // Five leaves that rise and lean outward
  q.xy = spun(q.xy, -0.95 - 0.12 * bass);
  float d = fern(q.xzy, 0.98, pixel / wide) * wide;
  solid = min(solid, d);
  ownScale *= wide;
  kind = one * 9.0;
  return min(d, border);
}

float map(vec3 p, float pixel) {
  float d = 1e3;
  met = 0.0;
  if (dive > 0.5) {
    vec3 q = diveAt + diveTurn * (p - diveAt) * diveScale;
    d = fern(q, 1.0, pixel * diveScale) / diveScale;
    ownScale /= diveScale;
    iceFar = d;
    met = 1.0;
    kind = 2.0;
  } else {
    vec3 b = p;
    b.x -= wayX(p.z);
    d = wood(b, pixel);
    solid = iceFar;
    met = 1.0;
    vec3 keptOwn = own;
    float keptScale = ownScale, keptKind = kind;
    float low = frost(b, pixel);
    if (low < d) { d = low; met = 4.0; } else { own = keptOwn; ownScale = keptScale; kind = keptKind; }
    if (giant > 0.0) {
      keptOwn = own; keptScale = ownScale;
      vec3 q = b - vec3(0.0, giantHigh, ringZ);
      q.xz = spun(q.xz, giantTurn);
      q.xy = spun(q.xy, time * 0.1);
      float one = crystal(q / giant, 1.0, pixel / giant) * giant;
      solid = min(solid, one);
      if (one < d) { d = one; met = 1.0; kind = 3.3; ownScale *= giant; iceFar = one; } else { own = keptOwn; ownScale = keptScale; }
    }
    if (ringOn > 0.0) {
      vec2 v = b.xz - vec2(0.0, ringZ);
      float part = 6.2831853 / ${NEEDLES.toFixed(1)}, a = atan(v.y, v.x), number = floor(a / part);
      a -= (number + 0.5) * part;
      float r = length(v), level = bands[int(mod(number + 64.0, 64.0))];
      float tall = 0.08 + 1.5 * level * ringOn;
      vec3 q = vec3(r * cos(a) - 2.5 - p.y * 0.3, p.y, r * sin(a));
      float thick = 0.075 * (1.0 - clamp(p.y / tall, 0.0, 1.0));
      float one = max(max(abs(q.x) * 0.866 + abs(q.z) * 0.5, abs(q.z)) - thick, p.y - tall) * 0.7;
      solid = min(solid, one);
      // A border between two needles ends where the tallest needle does, or the air above the ring takes all the steps of a far eye
      one = min(one, max(max(r * part * 0.5 - abs(q.z) + 0.03, 0.02), (p.y - 1.7) * 0.7));
      if (abs(r - 2.8) > 0.9) one = max(one, abs(r - 2.8) - 0.8);
      if (one < d) { d = one; met = 2.0; kind = number; own = vec3(clamp(p.y / tall, 0.0, 1.0) * ringOn, level, 0.0); ownScale = 1.0; }
    }
  }
  if (birdWide > 0.0) {
    vec3 v = birdTurn * (p - bird) / birdWide;
    float far = length(v) - 1.4, one = far;
    if (far < 0.4) {
      vec3 w = vec3(abs(v.x), v.y, v.z);
      // Folded paper: two wings, a keel, a neck and a tail
      float wing = max(abs(w.y - flap * w.x + 0.25 * w.x * w.x) - 0.018, max(w.z - 0.38 + 0.42 * w.x, max(-w.z - 0.32 + 0.12 * w.x, w.x - 1.15)));
      float keel = max(w.x - 0.03 - 0.1 * clamp(-w.y, 0.0, 0.3), max(-w.y - 0.32 + 0.45 * abs(w.z), w.y - 0.02));
      float neck = max(w.x - 0.025, max(abs(v.y - 0.55 * (v.z - 0.3)) - 0.09 * (1.15 - v.z), max(v.z - 1.1, 0.2 - v.z)));
      float tail = max(w.x - 0.025, max(abs(v.y - 0.5 * (-v.z - 0.25)) - 0.1 * (1.1 + v.z), max(-v.z - 1.0, v.z + 0.15)));
      one = min(min(wing, keel), min(neck, tail)) * 0.6;
    }
    one *= birdWide;
    solid = min(solid, one);
    if (one < d) { d = one; met = 3.0; own = v; }
  }
  return d;
}
`;
