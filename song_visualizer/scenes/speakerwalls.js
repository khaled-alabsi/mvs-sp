// One dive without a cut between balls of loudspeakers without end in a dark cellar, for any song that is played too loud. Each ball carries twelve speakers; every cone
// pumps on the kick, a ring of small lamps round each one plays the song, and splashes of acid paint on the black paper glow. In the loudest stretches, in an order picked
// by chance: the cones hit so hard that rings of light run out, fans of laser light turn through the cellar, or all paint burns under black light. No flash ever fills
// the picture. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the first paint, the second
const HOURS = [
  [[0.014, 0.005, 0.024], [0.95, 1, 0.7], [0.62, 1, 0.04], [1, 0.12, 0.45]],
  [[0.003, 0.012, 0.020], [1, 0.8, 0.5], [1, 0.36, 0.02], [0.05, 0.75, 1]],
  [[0.022, 0.004, 0.010], [0.7, 0.95, 1], [0.04, 0.85, 1], [0.85, 1, 0.08]],
  [[0.004, 0.012, 0.012], [1, 0.7, 0.95], [0.95, 0.15, 0.75], [0.15, 1, 0.45]],
  [[0.012, 0.004, 0.026], [0.8, 1, 0.8], [0.10, 1, 0.35], [1, 0.62, 0.04]],
];

const SPEAKER = `
const float RIM = 0.535;                                       // half the angle from one speaker to the next, nearly: they stand close
// The speaker a place belongs to: x how far from its middle (1 at its rim), y the way round it (0 to 1), z which of the twelve
vec3 speakerAt(vec3 on) {
  vec3 r = normalize(on), p = abs(r), a = vec3(0.0, 0.52573, 0.85065), b = vec3(0.52573, 0.85065, 0.0), c = vec3(0.85065, 0.0, 0.52573);
  float da = dot(p, a), db = dot(p, b), dc = dot(p, c), most = max(da, max(db, dc));
  vec3 turn_ = vec3(r.x < 0.0 ? -1.0 : 1.0, r.y < 0.0 ? -1.0 : 1.0, r.z < 0.0 ? -1.0 : 1.0), way = (most == da ? a : most == db ? b : c) * turn_;
  float name = most == da ? 0.0 + step(0.0, r.y) + 2.0 * step(0.0, r.z) : most == db ? 4.0 + step(0.0, r.x) + 2.0 * step(0.0, r.y) : 8.0 + step(0.0, r.x) + 2.0 * step(0.0, r.z);
  vec3 side = normalize(cross(way, vec3(0.31, 0.74, 0.59))), up_ = cross(side, way);
  return vec3(acos(clamp(most, -1.0, 1.0)) / RIM, atan(dot(r, up_), dot(r, side)) / TURN + 0.5, name);
}
float boltAt(vec3 at) { return length(vec2((fract(at.y * 8.0) - 0.5) * TURN * at.x * RIM / 8.0, (at.x - 0.945) * RIM)); }

// A loudspeaker from its middle to its rim: cap, cone, roll of rubber, steel frame. How deep it lies
float relief(vec3 on, float number) {
  vec3 at = speakerAt(on);
  float far = at.x, roll = (far - 0.80) / 0.075, hit = (0.007 + 0.010 * thumping) * (beat - 0.3) * (1.0 - smoothstep(0.70, 0.88, far));
  if (far > 1.0) return 0.020;                                 // the shell between them
  if (far > 0.89) return 0.006 - 0.005 * smoothstep(0.020, 0.014, boltAt(at));
  float deep = far < 0.25 ? 0.060 - 0.034 * sqrt(max(1.0 - far * far / 0.0625, 0.0)) : mix(0.066, 0.022, smoothstep(0.22, 0.76, far));
  if (far > 0.725) deep = 0.024 - 0.020 * sqrt(max(1.0 - roll * roll, 0.0));
  return max(deep - hit, 0.001);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.6 + time * 0.03) * 0.6 + soft(rd * 4.2 + vec3(time * 0.05, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.4 * bank * bank) + (tints[2] * 0.03 + tints[3] * 0.03) * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

// Paint thrown on the paper: drops of every size, and threads that ran outward
float paintAt(vec3 on, vec3 at, float number) {
  float blot = soft(on * 5.0 + number * 3.0), drops = soft(on * 17.0 + number * 5.0), fine_ = soft(on * 41.0 + number), a = at.y * TURN;
  float run_ = soft(vec3(cos(a) * 8.0, sin(a) * 8.0, at.x * 1.3 + number + at.z * 5.0));
  return max(max(smoothstep(0.63, 0.66, blot * 0.62 + drops * 0.40), smoothstep(0.73, 0.76, drops * 0.55 + fine_ * 0.47)), smoothstep(0.70, 0.73, run_));
}

vec3 matter(Spot s) {
  vec3 on = own, at = speakerAt(on), r = reflect(s.rd, s.n);
  float number = level, reach = thick, far = at.x, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.6, reach)), key = s.key, open_ = s.open_, shine = max(dot(r, sun), 0.0);
  float odd = mod(at.z + floor(number + 0.5), 2.0);
  vec3 first = mix(tints[2], tints[3], odd), second = mix(tints[3], tints[2], odd), colour;

  // Black paper with fibres and pressed rings, a cap of polished metal, a roll of rubber, a brushed frame, a shell of dark hammered steel
  float fibre = soft(on * 60.0 + number) * 0.6 + soft(on * 130.0) * 0.4, room = pow(max(r.y * 0.5 + 0.5, 0.0), 3.0);
  if (far < 0.25) colour = vec3(0.20, 0.21, 0.24) * (0.5 * key + 0.25 * open_) + (tints[1] * 0.8 + 0.3) * (0.9 * pow(shine, 40.0) + 0.25 * pow(shine, 5.0)) * open_ + first * 0.25 * room * open_;
  else if (far < 0.725) colour = vec3(0.045, 0.045, 0.054) * (0.5 + fibre) * (2.4 * key + 0.9 * open_) * (0.85 + 0.25 * cos(far * TURN * 26.0) * s.fine) + 0.09 * pow(shine, 8.0) * open_;
  else if (far < 0.89) colour = vec3(0.020) * (1.8 * key + open_) + 0.34 * pow(shine, 14.0) * open_ + second * 0.05 * room * open_;
  else if (far < 1.0) {
    float brushed = 0.55 + 0.6 * soft(vec3(at.y * 300.0, far * 40.0, at.z)), bolt = smoothstep(0.020, 0.014, boltAt(at));
    colour = vec3(0.21, 0.22, 0.25) * mix(brushed, 1.2, bolt) * (1.0 * key + 0.34 * open_) + (0.45 * pow(shine, 22.0) + 0.10 * pow(shine, 4.0)) * brushed * open_;
  } else colour = vec3(0.055, 0.058, 0.070) * (0.6 + 0.8 * soft(on * 26.0)) * (1.3 * key + 0.5 * open_) + 0.25 * pow(shine, 16.0) * open_;

  // Acid paint on the cone: dull by lamp light, burning by black light
  float paint = far > 0.25 && far < 0.725 ? paintAt(on, at, number) * mix(0.45, 1.0, s.fine) : 0.0, uv = 0.20 + 0.35 * beat * bass + 0.45 * s.wave + 1.0 * blacklight * (0.5 + 0.5 * beat);
  vec3 acid = mix(first, second, smoothstep(0.46, 0.54, soft(on * 3.0 + number * 7.0)));
  colour = mix(colour, acid * (0.40 * key + 0.12 * open_ + uv * 0.80 * calm), paint);
  float rings = pow(0.5 + 0.5 * cos(far * TURN * 13.0 - time * 7.0), 8.0) * step(0.25, far) * step(far, 0.725);
  colour += blacklight * (second * rings * 0.55 + first * step(far, 0.25) * 0.40 * (0.4 + 0.6 * beat)) * (1.0 - paint) * calm;

  // The ring of lamps in the frame: 32, each with its band; and a thin line of light in the fold where the roll meets the paper
  float lane = at.y * 32.0, lamp = length(vec2((fract(lane) - 0.5) * TURN * far * RIM / 32.0, (far - 0.905) * RIM)), play = bands[int(mod(floor(lane) * 5.0 + at.z * 9.0 + number * 7.0 + 640.0, 62.0))];
  float on_ = min(0.07 + 1.9 * play * play + 0.4 * s.wave, 1.7);
  colour += mix(first, vec3(1.0), 0.25 * smoothstep(0.7, 1.4, on_)) * on_ * (smoothstep(0.024, 0.012, lamp) * 1.4 + 0.20 * exp(-lamp * 40.0)) * calm * mix(0.5, 1.0, s.fine);
  colour += second * smoothstep(0.018, 0.0, abs(far - 0.725)) * (0.22 + 1.0 * beat) * calm;

  // The kick throws a ring of light out over the cone
  float hit = exp(-pow((far - 1.10 * (1.0 - beat)) * 9.0, 2.0)) * beat;
  colour += acid * hit * (0.12 + 0.85 * thumping) * calm * step(far, 0.89);
  colour += mix(first, tints[1], 0.5) * pow(away, 3.0) * (0.10 + 0.28 * beat) * open_ * calm;
  colour = colour * 1.3 + tints[1] * 0.10 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * open_;

  // Speakers smaller than a point of the picture would stand there as grey dust: the sound itself runs over them, rings out of the far light in patches of both paints
  float dust = 1.0 - s.fine;
  if (dust > 0.01) {
    float from = acos(clamp(dot(s.rd, normalize(-eye)), -1.0, 1.0)), patch_ = soft(s.rd * 4.0 + 3.0), ring = pow(0.5 + 0.5 * cos(from * 58.0 + 5.0 * patch_ - time * 6.0), 5.0);
    float loud = bands[int(clamp(from * 70.0, 0.0, 62.0))];
    vec3 sound = mix(tints[2], tints[3], smoothstep(0.47, 0.53, soft(s.rd * 6.0 + 0.8 * patch_))) * (0.05 + ring * (0.22 + 0.9 * loud * loud + 0.5 * beat + 0.5 * s.wave + 0.4 * blacklight));
    colour = mix(colour, colour * 0.12 + sound * (0.45 + 0.55 * open_) * calm, dust);
  }
  return colour;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  colour += tints[1] * (0.0040 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
  if (lasers > 0.01) {
    // Two fans of thin beams from the far light, that turn against each other, seen in the smoke
    vec3 far_ = normalize(-eye), side = normalize(cross(far_, vec3(0.13, 1.0, 0.07))), up_ = cross(side, far_);
    float a = atan(dot(rd, up_), dot(rd, side)) / TURN, from = acos(clamp(dot(rd, far_), -1.0, 1.0)), smoke = 0.35 + 0.9 * soft(rd * 5.0 + vec3(time * 0.25, 0.0, 0.0));
    float one = abs(fract(a * 14.0 + time * 0.22) - 0.5), two = abs(fract(a * 9.0 - time * 0.31) - 0.5);
    float beamA = smoothstep(0.488 - 0.006 / (from + 0.05), 0.5, one), beamB = smoothstep(0.490 - 0.004 / (from + 0.05), 0.5, two);
    colour += lasers * smoke * smoothstep(0.02, 0.10, from) * (tints[2] * beamA * 0.65 + tints[3] * beamB * 0.55) * (0.55 + 0.45 * beat);
  }
  return colour;
}
`;

export function buildSpeakerwalls(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "b9"], hours: HOURS, numbers: ["thumping", "lasers", "blacklight"], glsl: SPEAKER,
    steer: ({over}) => ({thumping: over[0], lasers: over[1], blacklight: over[2]}),
  });
}
