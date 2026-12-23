// What the card and the program must agree on: how high the land and the paper over it stand, and how far the fire has come.
// Heights are made of waves only, so the program can stand the camera and the compass exactly on what the card draws.
export const SIZE = 260;                       // of the sheet, a square round the middle
export const LANDS = ["hills", "sea", "city", "desert", "blank"];
export const HOLES = 12;                       // holes that burst open beside the great fire

const sin = Math.sin;
const step = (low, high, value) => { const v = Math.min(1, Math.max(0, (value - low) / (high - low))); return v * v * (3 - 2 * v); };

export function landHeight(land, x, z) {
  if (land === 0) {
    return sin(x * 0.047 + sin(z * 0.031)) * sin(z * 0.053 + 1.0) * 6.5 + sin(x * 0.11 + z * 0.07) * sin(z * 0.13) * 2.2 + sin(x * 0.29) * sin(z * 0.31) * 0.5 - 1;
  }
  if (land === 1) return -3 + sin(x * 0.02) * sin(z * 0.023) * 1.5;            // the bed; the water lies over it
  if (land === 2) return sin(x * 0.028 + 2) * sin(z * 0.024) * 2.4 + sin(x * 0.09) * sin(z * 0.11 + x * 0.03) * 0.5 - 1;
  if (land === 3) {
    const ridge = (value) => 1 - Math.abs(sin(value));
    return ridge(x * 0.045 + sin(z * 0.03) * 1.6) ** 2 * 5.5 + ridge(x * 0.12 + z * 0.09) * 0.7 - 3;
  }
  return sin(x * 0.02) * sin(z * 0.017) * 2;
}

// What the real land has and the map only drew: mountains, a river in its valley, and steps of rock the river falls over
export function relief(land, x, z) {
  const hill = Math.max(0, sin(x * 0.055 + 1.3) * sin(z * 0.047 + 0.4)) ** 1.5 * 17 + sin(x * 0.17) * sin(z * 0.19) * 1.2;
  if (land === 1) return Math.max(0, hill - 6) * 1.6;                          // islands in the sea
  const u = Math.abs(sin((x + sin(z * 0.07) * 9 + sin(z * 0.19) * 2.5) * 0.058));
  const valley = step(0.6, 0.08, u);
  const bed = step(0.2, 0.09, u);
  const cliff = step(-0.07, 0.07, sin(z * 0.075 + sin(x * 0.045) * 1.6 + 0.8)) * 7;
  return hill * (1 - valley) - valley * 3 - bed * 1.2 - cliff;
}

// The paper lies over the land as a cloth over furniture: smoother, a little higher, with the valleys of its old folds
export function paperHeight(land, x, z) {
  const crease = (value) => Math.max(0, 1 - Math.abs(sin(value)) * 9);
  const smooth = land === 1 ? 0.3 : landHeight(land, x, z) * 0.55 + landHeight(land, x + 7, z + 5) * 0.2;
  return smooth + 2.1 - (crease((x + 13) * 0.0725) + crease((z - 7) * 0.0725)) * 0.5 + sin(x * 0.21) * sin(z * 0.17) * 0.22;
}

export const FIELD_GLSL = `
  uniform float land, reach, now, island, lift; uniform vec2 source, second, third; uniform vec3 holes[${HOLES}];
  // without a sine, whose far values the card rounds off into square blocks
  float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float sum = 0.0, much = 0.5; for (int i = 0; i < 4; i++) { sum += grain(p) * much; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; much *= 0.5; } return sum; }
  float ridge_(float v) { return 1.0 - abs(sin(v)); }
  float landHeight(vec2 p) {
    float x = p.x, z = p.y;
    if (land < 0.5) return sin(x * 0.047 + sin(z * 0.031)) * sin(z * 0.053 + 1.0) * 6.5 + sin(x * 0.11 + z * 0.07) * sin(z * 0.13) * 2.2 + sin(x * 0.29) * sin(z * 0.31) * 0.5 - 1.0;
    if (land < 1.5) return -3.0 + sin(x * 0.02) * sin(z * 0.023) * 1.5;
    if (land < 2.5) return sin(x * 0.028 + 2.0) * sin(z * 0.024) * 2.4 + sin(x * 0.09) * sin(z * 0.11 + x * 0.03) * 0.5 - 1.0;
    if (land < 3.5) { float r = ridge_(x * 0.045 + sin(z * 0.03) * 1.6); return r * r * 5.5 + ridge_(x * 0.12 + z * 0.09) * 0.7 - 3.0; }
    return sin(x * 0.02) * sin(z * 0.017) * 2.0;
  }
  float riverAway(vec2 p) { return abs(sin((p.x + sin(p.y * 0.07) * 9.0 + sin(p.y * 0.19) * 2.5) * 0.058)); }
  float cliffStep(vec2 p) { return smoothstep(-0.07, 0.07, sin(p.y * 0.075 + sin(p.x * 0.045) * 1.6 + 0.8)); }
  float relief(vec2 p) {
    float hill = pow(max(0.0, sin(p.x * 0.055 + 1.3) * sin(p.y * 0.047 + 0.4)), 1.5) * 17.0 + sin(p.x * 0.17) * sin(p.y * 0.19) * 1.2;
    if (land > 0.5 && land < 1.5) return max(0.0, hill - 6.0) * 1.6;
    float u = riverAway(p);
    float valley = smoothstep(0.6, 0.08, u), bed = smoothstep(0.2, 0.09, u);
    return hill * (1.0 - valley) - valley * 3.0 - bed * 1.2 - cliffStep(p) * 7.0;
  }
  float paperHeight(vec2 p) {
    float crease = max(0.0, 1.0 - abs(sin((p.x + 13.0) * 0.0725)) * 9.0) + max(0.0, 1.0 - abs(sin((p.y - 7.0) * 0.0725)) * 9.0);
    float soft = (land > 0.5 && land < 1.5) ? 0.3 : landHeight(p) * 0.55 + landHeight(p + vec2(7.0, 5.0)) * 0.2;
    return soft + 2.1 - crease * 0.5 + sin(p.x * 0.21) * sin(p.y * 0.17) * 0.22 + lift;
  }
  // how far past a place the fire is: above 0 it has burnt, below 0 the paper still lies there
  float burnt(vec2 p) {
    float ragged = (fbm(p * 0.075) - 0.47) * 13.0 + (grain(p * 0.5) - 0.5) * 1.0;     // nothing finer: the net could not follow it
    if (island > 0.0) return length(p - source) + ragged * 0.4 - island;     // the last piece: it burns from outside in
    float away = min(length(p - source), min(length(p - second) + reach * 0.45 + 9.0, length(p - third) + reach * 0.6 + 14.0));
    float most = reach - away - ragged;
    for (int i = 0; i < ${HOLES}; i++) if (holes[i].z > 0.0) most = max(most, holes[i].z - length(p - holes[i].xy) - ragged * 0.34);
    return most;
  }`;

// The two great folds and the flower: what happens to every part of the sheet during the event `fold`
export const FOLD_GLSL = `
  uniform float fold, bloom;
  vec3 folded(vec3 at) {
    if (fold > 0.0) {                                                    // two halves rise like the covers of a book
      float side = sign(at.x); float past = abs(at.x) - 34.0;
      if (past > 0.0) {
        float turn = fold * 1.9;
        float round_ = min(past / 16.0, 1.0);
        float a = turn * round_;
        float straight = max(past - 16.0, 0.0);
        float radius = 16.0 / max(turn, 0.001);
        at.x = side * (34.0 + radius * sin(a) + straight * cos(turn));
        at.y += radius * (1.0 - cos(a)) + straight * sin(turn);
      }
    }
    if (bloom > 0.0) {                                                   // the sheet parts into petals that open and lie back
      float r = length(at.xz); float angle = atan(at.z, at.x);
      float petal = abs(fract(angle / 6.2832 * 8.0 + 0.5) - 0.5) * 2.0;
      float past = max(r - 26.0, 0.0);
      float up = sin(bloom * 3.14159) * (1.0 - petal * petal * 0.75);
      float a = up * min(past / 34.0, 1.6);
      float shrink = past > 0.0 ? (26.0 + 34.0 * sin(min(a, 1.57)) / max(a, 0.001) * min(past / 34.0, 1.0) * a) / r : 1.0;
      at.xz *= mix(1.0, clamp(shrink, 0.2, 1.0), up);
      at.y += past * sin(min(a, 1.3)) * 0.75;
    }
    return at;
  }`;
