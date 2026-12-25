// One dive without a cut through a night of black fur, for any song that hunts. Nothing is lit but by one ball of living light that flies ahead of the eye: where it passes,
// the fur shines, spots come out of the black, and eyes open that throw its light back. In the loudest stretches, in an order picked by chance: the light bursts into many,
// it goes out and only the eyes are left, or it races round everything with a tail of fire. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the living light, the shine of the fur, the eyes
const HOURS = [
  [[0.002, 0.008, 0.020], [1, 0.62, 0.18], [0.10, 0.34, 0.95], [0.55, 1, 0.12]],
  [[0.002, 0.016, 0.012], [0.45, 1, 0.70], [0.55, 0.16, 0.90], [1, 0.72, 0.08]],
  [[0.014, 0.003, 0.022], [0.45, 0.85, 1], [0.04, 0.58, 0.22], [1, 0.55, 0.05]],
  [[0.012, 0.007, 0.002], [1, 0.45, 0.75], [0.02, 0.62, 0.60], [1, 0.90, 0.15]],
  [[0.003, 0.012, 0.018], [0.68, 0.58, 1], [0.34, 0.05, 0.85], [0.70, 1, 0.20]],
];

const HUNT = `
// Where the light flies: round the way ahead, now near, now far, in loops that never come the same way again
vec3 lampAt(float number) {
  vec3 far_ = normalize(-eye), side = normalize(cross(far_, vec3(0.13, 1.0, 0.07))), up_ = cross(side, far_);
  float fast = time * (0.75 + 0.25 * number) + number * 2.4, a = fast * 1.1 + 0.9 * sin(time * 0.43 + number) + racing * 5.0 * sin(time * 0.9);
  float ahead = 0.44 + 0.16 * sin(time * 0.37 + number * 1.7) - 0.10 * beat, wide = (0.20 + 0.10 * sin(time * 0.61 + number * 3.0) + 0.14 * racing) * (0.6 + ahead);
  return eye + far_ * ahead + (side * cos(a) + up_ * sin(a) * 0.8) * wide;
}
vec2 placeAt(vec3 on) { return vec2(atan(on.y, on.x) / TURN + 0.5, atan(on.z, length(on.xy) - 1.3) / TURN + 0.5); }
// The lie of the fur: hairs along the body that bend in whirls. x: a hair (1 at its middle), y: how far to its tip
vec2 hairAt(vec3 on, vec2 p, float name) {
  float bend = soft(on * 2.4 + name) * 5.0 + 1.2 * sin(p.x * TURN * 3.0 + time * 0.5 + name);
  // Strands of three widths, each a noise drawn out long; p.y comes round again, so both sides of its seam are taken from the place itself
  vec3 lie = vec3(on.z * 3.2, (length(on.xy) - 1.3) * 3.2, p.x * 9.0);
  float tuft = soft(vec3(lie.xy * 4.0 + bend * 0.5, lie.z + name)), strand = soft(vec3(lie.xy * 17.0 + bend * 1.2, lie.z * 2.2 + name)), thin = soft(vec3(lie.xy * 46.0 + bend * 2.0, lie.z * 4.0));
  float hair = clamp((strand * 0.55 + thin * 0.45 - 0.25) * 1.9, 0.0, 1.0);
  return vec2(hair, 1.0 - tuft);
}
// A pair of eyes in some of the cells. x: 1 in an eye, y: its slit, z: the cell's name, 0 where none is
vec3 eyesAt(vec2 p, float name) {
  vec2 q = vec2(p.x * 16.0, p.y * 5.0), cell = floor(q), in_ = fract(q) - 0.5;
  float who = chance2(cell + name * 3.1);
  if (who < 0.74 - 0.55 * dark_) return vec3(0.0);
  float lid = 0.5 + 0.5 * sin(time * (0.5 + who) + who * 40.0), shut = smoothstep(0.03, 0.14, lid);
  in_.x += (who - 0.85) * 0.5;
  vec2 e = vec2(abs(in_.y) - 0.19, in_.x * 1.25);              // the pair stands across the body
  e.y += e.x * 0.35;
  float almond = 1.0 - (e.x * e.x / 0.0121 + pow(abs(e.y) / (0.135 * shut + 0.001), 1.4));
  float slit = smoothstep(0.35, 0.10, abs(e.x) / (0.030 + 0.045 * (1.0 - bass)) * 0.35 + e.y * e.y * 18.0);
  return vec3(smoothstep(0.0, 0.25, almond), slit, who);
}

float relief(vec3 on, float number) {
  float name = floor(number + 0.5) * 3.3;
  vec2 p = placeAt(on), hair = hairAt(on, p, name);
  float eye_ = eyesAt(p, name).x, muscle = 0.020 * (0.5 + 0.5 * sin(on.x * 5.0 + on.y * 4.0 + name + 1.2 * sin(time * 1.6 + name)));
  // An eye lies as deep as the fur round it, or it stands out as a box when one looks along the body
  return clamp(0.012 + muscle + mix(0.013 * (1.0 - hair.x) + 0.022 * hair.y, 0.019, eye_), 0.001, 0.055);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.6 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.30 + 4.2 * bank * bank) + tints[1] * 0.012 * pow(bank, 2.0) * (1.0 - dark_);
}

// What one light gives a place: how strong, with a short look whether something stands between
float lightFrom(vec3 lamp, vec3 p, vec3 n, float reach, out vec3 to_) {
  vec3 way = lamp - p;
  float far = length(way), lit = 1.0, go = 0.05 * reach + 0.01;
  to_ = way / far;
  for (int i = 0; i < 9; i++) {
    if (go > far) break;
    float d = map(p + n * 0.03 * reach + to_ * go, 0.004 + go * 0.004);
    lit = min(lit, 7.0 * d / go + 0.06);
    go += clamp(d, 0.03, 0.25);
  }
  return clamp(lit, 0.0, 1.0) / (1.0 + 26.0 * far * far);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, name = floor(number + 0.5) * 3.3, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.55, smoothstep(0.4, 1.8, reach));
  vec2 p = placeAt(on), hair = hairAt(on, p, name);
  vec3 eyes = eyesAt(p, name), along = normalize(vec3(-on.y, on.x, 0.0) + 0.35 * (vec3(soft(on * 6.0 + name), soft(on * 6.0 + 9.0), soft(on * 6.0 + 21.0)) - 0.5) + 1e-5);

  // Spots as on a great cat, rings that are open somewhere: one only sees them where light falls
  vec2 q = vec2(p.x * 34.0, p.y * 10.0), c = floor(q);
  q.x += 0.5 * mod(c.y, 2.0);
  c = floor(q);
  float who = chance2(c + name), far = length((fract(q) - 0.5) + (vec2(who, chance(who * 91.0)) - 0.5) * 0.22) + 0.10 * (soft(on * 13.0 + name) - 0.5);
  float spot = smoothstep(0.06, 0.0, abs(far - 0.27) - 0.055) * smoothstep(0.25, 0.42, soft(vec3(q * 2.2, name))), inner_ = smoothstep(0.22, 0.12, far);
  float strand = mix(0.70, 0.12 + 1.25 * hair.x * (1.15 - 0.7 * hair.y), s.fine);
  vec3 coat = mix(mix(tints[2] * 0.42, tints[1] * 0.30, 0.35 + 0.5 * inner_), vec3(0.006), spot * 0.92);

  vec3 colour = tints[0] * 0.25 * s.open_ + tints[2] * 0.020 * pow(away, 2.0) * s.open_;
  for (int i = 0; i < 4; i++) {
    float part = i == 0 ? 1.0 - 0.45 * split_ : split_ * 0.75;
    if (part < 0.02) continue;
    vec3 to_;
    float got = i == 0 ? lightFrom(lampAt(0.0), s.p, s.n, reach, to_) : 0.0;
    if (i > 0) { vec3 way = lampAt(float(i) * 1.9) - s.p; float d = length(way); to_ = way / d; got = 1.0 / (1.0 + 40.0 * d * d); }
    float skim = max(dot(s.n, to_) * 0.75 + 0.25, 0.0);
    vec3 halfway = normalize(to_ - s.rd);
    float gleam = sqrt(max(1.0 - pow(dot(along, halfway), 2.0), 0.0));
    vec3 lamp = (i == 0 ? tints[1] : mix(tints[1], filmOf(float(i) * 0.31), 0.6)) * got * part * (1.0 - 0.97 * dark_) * (6.5 + 4.0 * beat);
    colour += lamp * (coat * skim * strand * 1.7 + tints[2] * 0.30 * pow(gleam, 14.0) * strand * skim + 0.22 * pow(gleam, 60.0) * hair.x * skim * calm);
  }

  // Eyes give the light back; each answers its own note, and in the dark they are all there is
  float d = length(lampAt(0.0) - s.p), note = bands[int(mod(eyes.z * 977.0, 62.0))];
  vec3 iris = mix(tints[3], tints[1], 0.35 * smoothstep(0.3, 0.9, soft(vec3(p * 90.0, name))));
  float shine = (0.10 + 1.5 * exp(-d * 4.5) * (1.0 - dark_) + 1.3 * note * note + dark_ * (0.45 + 0.8 * beat) + 0.5 * s.wave) * calm;
  colour = mix(colour, iris * shine * (1.0 - 0.96 * eyes.y) + tints[1] * 0.4 * pow(max(dot(reflect(s.rd, s.n), normalize(lampAt(0.0) - s.p)), 0.0), 60.0), eyes.x * mix(0.3, 1.0, s.fine) * mix(0.25, 1.0, smoothstep(2.6, 1.0, reach)));
  // In the dark the spots keep a breath of glow that runs through them with the kick
  colour += tints[3] * spot * (0.05 * s.wave + dark_ * (0.05 + 0.22 * beat * s.wave + 0.10 * bass)) * strand * calm;

  vec3 far_ = tints[0] * 0.9 + tints[2] * 0.035 * s.open_ + tints[1] * 0.30 * exp(-d * 5.0) * (1.0 - dark_) * s.open_;
  colour = mix(far_, colour, mix(0.15, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour *= 1.5;
  return colour / (1.0 + 0.40 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  // The lights themselves: a small white heart, a soft halo, sparks that fall behind
  for (int i = 0; i < 4; i++) {
    float part = i == 0 ? 1.0 : split_;
    if (part < 0.02) continue;
    vec3 way = lampAt(float(i) * 1.9) - eye;
    float ahead = dot(way, rd), miss = length(way - rd * ahead), seen = t < 0.0 || t > ahead ? 1.0 : smoothstep(0.10, 0.0, ahead - t) * 0.6;
    if (ahead < 0.0) continue;
    float flick = 0.85 + 0.15 * sin(time * 31.0 + float(i) * 5.0);
    colour += (tints[1] * 0.0016 / (miss * miss + 0.0006) * 0.16 + tints[1] * 0.10 * exp(-miss * 13.0) + smoothstep(0.012, 0.004, miss) * 1.2) * seen * part * flick * (1.0 - 0.98 * dark_) * (0.7 + 0.6 * beat);
  }
  if (racing > 0.01) {
    // The tail of the racing light: where it was a moment ago
    vec3 far_ = normalize(-eye), side = normalize(cross(far_, vec3(0.13, 1.0, 0.07))), up_ = cross(side, far_);
    vec3 now = lampAt(0.0) - eye, on_ = rd * dot(now, now) / max(dot(now, rd), 0.05);
    float a = atan(dot(on_, up_), dot(on_, side)), lampA = atan(dot(now, up_), dot(now, side)), r = length(vec2(dot(on_, side), dot(on_, up_))), lampR = length(vec2(dot(now, side), dot(now, up_)));
    float behind = fract((lampA - a) / TURN * sign(cos(time * 0.9) + 0.01)), line = exp(-pow((r - lampR * (1.0 + 0.10 * soft(vec3(a * 4.0, time * 3.0, 0.0)))) * 42.0, 2.0));
    colour += mix(tints[1], tints[2], behind) * line * exp(-behind * 3.4) * racing * 0.55 * (t < 0.0 || t > length(now) ? 1.0 : 0.15);
  }
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.5) * (0.0016 / (miss + 0.03) + 0.025 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildLanternhunt(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c13"], hours: HOURS, numbers: ["split_", "dark_", "racing"], glsl: HUNT,
    steer: ({over}) => ({split_: over[0], dark_: over[1], racing: over[2]}),
  });
}
