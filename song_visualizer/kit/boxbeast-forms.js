// The shapes of the effect `boxbeast`: a Mandelbox folded into mirrored cells, so that it is a city without end on every side, and a way
// through it on which the eye flies. `posture` holds the numbers of the folds; they move with the song, and the city moves like a body.
export const RIBS = 64;
export const RIB_STEP = 0.55;             // from one rib of the spine to the next, along the way

export const FORMS = `
uniform vec2 size;
uniform float time, bass, mid, high, beat;
uniform float bands[${RIBS}];
uniform vec4 posture;                     // the scale of the folds, their wall, the inner ball, the lift
uniform vec3 cell;                        // half the size of a mirrored cell
uniform vec3 shift;                       // where in the box the cell is cut out
uniform float wide;                       // of the way
uniform float ribsOn, shut, eyeZ, hall, hallZ, nameZ;
uniform vec2 wayFrom;                     // the way's place in the cells, and how far it leaves the straight line
uniform float wander;
uniform vec3 lantern;
uniform float lanternWide;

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

// The middle of the way at a depth
vec2 wayAt(float z) { return wayFrom + vec2(sin(z * 0.31) + 0.6 * sin(z * 0.13), cos(z * 0.23) + 0.6 * sin(z * 0.17 + 1.0)) * wander; }

// What the last call of \`map\` met: 0 the city, 1 a rib, 2 the lantern, 3 the heart, 4 a jaw, 5 the name plate; and what the folds went past on their way
float met, ribNumber, ribRound;
vec4 trap;

vec3 mirrored(vec3 p) { return abs(mod(p, 4.0 * cell) - 2.0 * cell) - cell; }

float city(vec3 p, float pixel) {
  vec3 c = mirrored(p) + shift, z = c;
  float s = 1.0, r2 = 0.0;
  trap = vec4(1e3);
  for (int i = 0; i < 7; i++) {
    z = clamp(z, -posture.y, posture.y) * 2.0 - z;
    r2 = dot(z, z);
    trap = min(trap, vec4(abs(z), r2));
    float k = clamp(1.0 / max(r2, 1e-6), 1.0, 1.0 / posture.z);
    z *= k; s *= k;
    z = z * posture.x + c;
    z.z += posture.w;
    s = s * abs(posture.x) + 1.0;
    if (s * pixel > 2.0) break;
  }
  return (length(z) - 1.2) / s;
}

float heart(vec3 p) {
  // Two shells cut out of the city itself, one turning in the other, and in them a core of light; they swell on the beat and open on the bass
  float swell = 0.62 * (1.0 + 0.1 * beat);
  p /= swell;
  float r = length(p);
  vec3 q = p, w = p;
  q.xy = spun(q.xy, time * 0.23); q.xz = spun(q.xz, time * 0.31);
  w.yz = spun(w.yz, time * 0.27 + 1.0); w.xy = spun(w.xy, -time * 0.35);
  float outer = max(city(q * 1.9 + vec3(1.2, 0.9, 1.7), 0.004) / 1.9, abs(r - 0.93 - 0.1 * bass) - 0.07);
  vec4 kept = trap;
  float inner = max(city(w * 1.9 + vec3(1.2, 2.6, 0.6), 0.004) / 1.9, abs(r - 0.66) - 0.05);
  if (outer < inner) trap = kept;
  float core = r - 0.36 - 0.05 * beat - 0.02 * sin(p.x * 21.0 + time * 3.0) * sin(p.y * 19.0) * sin(p.z * 23.0 - time * 2.0);
  return min(min(outer, inner), core) * swell * 0.9;
}

float map(vec3 p, float pixel) {
  vec2 off = p.xy - wayAt(p.z);
  float r = length(off);
  met = 0.0;
  float room = wide + hall * smoothstep(2.6, 0.4, abs(p.z - hallZ));
  float d = max(city(p, pixel), (room - r) * 0.85);
  if (shut > 0.0) {
    // Jaws: toothed plates across the way, nearly shut ahead, that chew on the beat and tear open one after the other right before the eye
    float number = floor(p.z / ${RIB_STEP.toFixed(3)} + 0.5), dz = p.z - number * ${RIB_STEP.toFixed(3)};
    float about = atan(off.y, off.x) + number * 0.45;
    float chewed = 0.3 + 0.3 * beat * mod(number, 2.0);
    float open_ = room * mix(1.15, chewed, shut * smoothstep(0.45, 1.5, number * ${RIB_STEP.toFixed(3)} - eyeZ));
    float tooth = abs(fract(about * 1.7507) - 0.5) * 2.0;                 // eleven teeth
    float plate = max(open_ + 0.16 * tooth * (1.0 - tooth * 0.3) - r, abs(dz + 0.12 * (r - open_)) - 0.018 - 0.03 * clamp(r - open_, 0.0, 1.0)) * 0.55;
    plate = max(plate, r - 1.5);
    plate = min(plate, 0.5 * ${RIB_STEP.toFixed(3)} - abs(dz) + 0.04);
    if (plate < d) { d = plate; met = 4.0; ribNumber = number; ribRound = r - open_; }
  }
  if (nameZ > 0.0) {
    vec3 v = p - vec3(wayAt(nameZ), nameZ);
    vec3 w = abs(v) - vec3(0.3, 0.085, 0.012);
    float plate = length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0) - 0.008;
    if (plate < d) { d = plate; met = 5.0; }
  }
  if (ribsOn > 0.0) {
    float number = floor(p.z / ${RIB_STEP.toFixed(3)} + 0.5);
    float level = bands[int(mod(number, 64.0))];
    float dz = p.z - number * ${RIB_STEP.toFixed(3)};
    off.y = -off.y;                                                      // the backbone runs along the ceiling, the ribs hang from it
    float round_ = atan(off.x, -off.y);
    float open_ = 0.86 + 0.3 * level;
    // A rib grows from the backbone down both sides and ends in a point below
    float thick = 0.036 * smoothstep(2.75, 1.2, abs(round_)) + 0.005;
    float bend = dz - 0.1 * round_ * round_ * 0.4;
    float ring = length(vec2(r - room * open_ * (1.0 - 0.1 * cos(round_)), bend * 0.8)) - thick * ribsOn;
    ring = max(ring, abs(round_) - 2.75) * 0.7;
    float bone = length(vec3(off.x * 1.1, off.y + room * open_ * 0.9 + 0.02, dz * 0.75)) - 0.15 * ribsOn;
    float thorn = off.y + room * open_ * 0.9;                            // sharp thorns that point down into the way
    bone = min(bone, max(length(vec2(off.x * 2.2, dz * 1.3 - thorn * 0.25)) - 0.12 * ribsOn * clamp(1.0 - thorn / 0.24, 0.0, 1.0), max(-thorn - 0.02, thorn - 0.23)) * 0.4);
    float one = min(ring, bone);
    one = min(one, 0.5 * ${RIB_STEP.toFixed(3)} - abs(dz) + 0.05);
    if (one < d) { d = one; met = 1.0; ribNumber = number; ribRound = round_; }
  }
  if (hall > 0.02) {
    // It grows with its hall
    float full = clamp(hall / 1.3, 0.05, 1.0);
    vec3 v = (p - vec3(wayAt(hallZ), hallZ)) / full;
    float far = length(v) - 1.0;
    float one = (far > 0.3 ? far : heart(v)) * full;
    if (one < d) { d = one; met = 3.0; }
  }
  if (lanternWide > 0.0) {
    vec3 v = (p - lantern) / lanternWide;
    float body = length(v * vec3(1.0, 0.86, 1.0)) - 1.0 + 0.03 * cos(v.y * 22.0);
    body = min(max(body, abs(v.y) - 1.0), max(length(v.xz) - 0.42, abs(abs(v.y) - 1.05) - 0.08));
    body *= lanternWide * 0.8;
    if (body < d) { d = body; met = 2.0; }
  }
  return d;
}
`;
