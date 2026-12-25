// One dive without a cut between great drums without end, for any song. Their skins are covered with painted hands, each lights up when its own note is played, and
// fine sand on the skins jumps into the patterns of a standing wave that change with the bars. In the loudest stretches, in an order picked by chance: all hands
// clap in two crossing rhythms, the sand burns, or the skins glow from inside and the hands stand black before the light. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the skin, the paint
const HOURS = [
  [[0.016, 0.005, 0.002], [1, 0.75, 0.4], [0.42, 0.13, 0.04], [0.15, 0.85, 1]],
  [[0.003, 0.006, 0.020], [0.7, 0.85, 1], [0.07, 0.12, 0.42], [1, 0.50, 0.08]],
  [[0.014, 0.002, 0.012], [1, 0.7, 0.9], [0.40, 0.04, 0.24], [0.65, 1, 0.20]],
  [[0.002, 0.012, 0.008], [0.8, 1, 0.75], [0.03, 0.30, 0.20], [1, 0.25, 0.45]],
  [[0.009, 0.003, 0.018], [0.95, 0.85, 1], [0.24, 0.08, 0.42], [1, 0.80, 0.15]],
];

const DRUMS = `
const float RADIUS = 2.4;

// How far a place is from a painted hand, in a cell from -0.5 to 0.5
float stroke(vec2 p, vec2 a, vec2 b, float wide) { vec2 q = p - a, l = b - a; return length(q - l * clamp(dot(q, l) / dot(l, l), 0.0, 1.0)) - wide; }
float handAt(vec2 p) {
  float d = min(stroke(p, vec2(-0.035, -0.17), vec2(0.04, -0.17), 0.105), stroke(p, vec2(0.0, -0.28), vec2(0.0, -0.44), 0.062));
  d = join_(d, stroke(p, vec2(-0.095, -0.10), vec2(-0.215, 0.17), 0.024), 0.05);
  d = join_(d, stroke(p, vec2(-0.04, -0.08), vec2(-0.09, 0.32), 0.026), 0.05);
  d = join_(d, stroke(p, vec2(0.025, -0.08), vec2(0.04, 0.37), 0.027), 0.05);
  d = join_(d, stroke(p, vec2(0.085, -0.10), vec2(0.165, 0.29), 0.025), 0.05);
  return join_(d, stroke(p, vec2(0.10, -0.20), vec2(0.29, 0.03), 0.029), 0.06);
}

// Round grains, that stay equally small for the eye however near a skin is: one size gives way to the next
float roundGrain(vec2 p) { vec2 cell = floor(p); float n = chance2(cell); return smoothstep(0.50, 0.25, length(fract(p) - 0.5 - 0.22 * vec2(sin(n * 40.0), cos(n * 71.0)))) * smoothstep(0.25, 0.75, n); }
float grainAt(vec2 p, float reach) {
  float size_ = log2(max(reach, 0.01)), now = floor(size_), wide = 170.0 * exp2(now);
  return mix(roundGrain(p * wide), roundGrain(p * wide * 2.0), smoothstep(0.0, 1.0, size_ - now));
}

// The standing wave on a skin: whole numbers of knots round it and out to its rim, another one after some bars
float modeAt(float wide, float round_, float name) {
  float knots = 2.0 + floor(7.0 * chance(name)), rings = 2.0 + floor(4.0 * chance(name + 3.3));
  return cos(round_ * knots + name) * sin(rings * 3.14159 * wide + 0.6) + 0.55 * cos(round_ * (knots + 3.0) - name) * cos((rings + 1.0) * 3.14159 * wide);
}
float waveOf(vec3 on, float number) {
  float wide = length(on.xy) / RADIUS, round_ = atan(on.y, on.x), step_ = time / 3.7 + chance(number) * 1.0, now = floor(step_);
  return mix(modeAt(wide, round_, now + number * 9.0), modeAt(wide, round_, now + 1.0 + number * 9.0), smoothstep(0.82, 1.0, step_ - now));
}

// Only dug in, so that no form ever reaches the eye: the skin swings with the bass
float relief(vec3 on, float number) {
  float flat_side = smoothstep(0.99, 0.96, length(on.xy) / RADIUS);
  return flat_side * (0.012 + (0.010 + 0.012 * bass + 0.014 * burning) * waveOf(on, number) * 0.6) + 0.010 * (1.0 - flat_side) * (0.5 + 0.5 * cos(atan(on.y, on.x) * 48.0));
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.04, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.4 * bank * bank) + (tints[2] * 0.12 + tints[3] * 0.03) * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.5, 2.0, reach));
  float wide = length(on.xy) / RADIUS, round_ = atan(on.y, on.x) / TURN, top = smoothstep(0.985, 0.965, wide), under = on.z > 0.0 ? 0.0 : 31.0;
  float grain = soft(on * 30.0 + number * 7.0), stain = soft(on * 2.2 + number * 3.0), vein = soft(on * vec3(7.0, 7.0, 3.0) + number);

  // The hide: worn, darker to its rim, thin where light stands behind it
  vec3 hide = tints[2] * (0.35 + 0.8 * stain) * (0.7 + 0.5 * grain) * (1.0 - 0.45 * smoothstep(0.6, 1.0, wide));
  vec3 colour = hide * (1.45 * s.key + 0.28 * s.open_) + hide * pow(away, 2.0) * 0.5 * s.open_;

  // The hands, one in each cell, turned and mirrored by chance, each with a note of its own
  vec2 at = on.xy * 2.05 + under, cell = floor(at), in_ = fract(at) - 0.5;
  float name = chance2(cell + number * 5.3), about = name * TURN * 3.0, room = smoothstep(1.0, 0.86, length((cell + 0.5 - under) / 2.05) / RADIUS + 0.12);
  in_ = mat2(cos(about), -sin(about), sin(about), cos(about)) * in_ * 1.12;
  if (fract(name * 7.0) > 0.5) in_.x = -in_.x;
  // Every second hand is a sprayed one: the paint lies round it and the hand itself stays bare. In each palm winds a spiral
  vec2 palm = in_ - vec2(0.0, -0.17);
  float d = handAt(in_), inner_ = smoothstep(0.008, -0.008, d), sprayed = step(0.5, fract(name * 31.0)), seam = smoothstep(0.5, 0.40, max(abs(fract(at.x) - 0.5), abs(fract(at.y) - 0.5)));
  float spray = exp(-max(d, 0.0) * 15.0) * (1.0 - inner_) * seam * mix(0.5, 1.4 * grainAt(on.xy + 3.0, reach), s.fine);
  float coil = smoothstep(0.25, 0.75, 0.5 + 0.5 * cos(atan(palm.y, palm.x) + length(palm) * 170.0 - time * 1.5)) * smoothstep(0.095, 0.080, length(palm));
  float paint = mix(inner_ * (1.0 - 0.9 * coil), max(spray, coil), sprayed) * room * top, edge = smoothstep(0.014, 0.0, abs(d)) * room * top;
  float play = bands[int(floor(name * 63.0))], crossed = fract(name * 13.0) > 0.5 ? beat : pow(0.5 + 0.5 * sin(time * TURN * 130.0 / 60.0 * 1.5), 4.0);
  float strong = 0.10 + 2.1 * play * play + 1.0 * s.wave + 1.5 * clapping * crossed, worn = 0.45 + 0.55 * smoothstep(0.3, 0.6, vein);
  vec3 tone = mix(tints[3], filmOf(name * 0.5 + 0.08 * number), 0.45);
  colour = mix(colour, tone * (0.16 + 0.5 * s.key) * worn, paint * 0.75 * (1.0 - lit_));
  colour += tone * (paint * worn * 0.55 + edge * 0.9) * strong * calm * mix(0.5, 1.0, s.fine) * (1.0 - 0.7 * lit_);

  // The sand lies where the skin stands still, and jumps with the kick
  float swing = abs(waveOf(on, number)), jump = 0.07 + 0.07 * beat, line = smoothstep(jump + 0.06, 0.0, swing) * top * smoothstep(0.99, 0.94, wide);
  float dust = mix(0.5, 1.5 * grainAt(on.xy, reach), s.fine);
  colour += mix(tints[1], vec3(1.0), 0.2) * line * dust * (0.22 + 0.9 * s.key + 0.5 * s.wave + 0.4 * beat * bass);
  colour += filmOf(swing * 1.2 + wide - time * 0.35) * burning * (line * 1.0 + 0.16 * smoothstep(0.5, 0.0, swing) * top) * (0.40 + 0.60 * beat) * calm;

  // Light inside the drum: the skin glows, the hands stand black before it
  float lamp = exp(-wide * wide * 2.2) * (0.5 + 0.7 * beat) + 0.18;
  colour += lit_ * top * mix(tints[2] * 2.2, tints[1], 0.35 * lamp) * lamp * (0.6 + 0.6 * vein) * (1.0 - 0.93 * paint) * 1.1 * calm;

  // The painted rim: teeth of light all the way round, one band of the song beside another
  float teeth = round_ * 64.0, tooth = abs(fract(teeth) - 0.5) * 2.0, high_ = clamp((on.z + 0.16) / 0.32, 0.0, 1.0), ring = bands[int(mod(floor(teeth) + 64.0, 64.0))];
  float zig = smoothstep(0.10, -0.02, abs(high_ - tooth) - 0.10);
  colour += (1.0 - top) * tone * zig * (0.12 + 1.6 * ring * ring + 0.6 * s.wave) * mix(0.35, 1.0, s.fine);
  return colour + tints[1] * (0.04 + 0.5 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0040 / (miss + 0.03) + 0.09 * exp(-miss * 3.8)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildHanddrums(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES.b7, hours: HOURS, numbers: ["clapping", "burning", "lit_"], glsl: DRUMS,
    steer: ({over}) => ({clapping: over[0], burning: over[1], lit_: over[2]}),
  });
}
