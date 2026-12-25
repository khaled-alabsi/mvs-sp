// One dive without a cut between two liquid metals, one warm and one cold, that nearly touch and never do, for any song. Rings of both hang in each other to the smallest;
// two rows of light run over them against each other and play the song, and a heartbeat goes out from the place where they would meet. In the loudest stretches, in
// an order picked by chance: the metals melt and run, warm and cold change places in waves, or they glow from inside. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light between them, the warm metal, the cold one
const HOURS = [
  [[0.01, 0.004, 0.03], [1, 0.55, 0.75], [1, 0.16, 0.3], [0.12, 0.4, 1]],
  [[0.012, 0.006, 0.02], [1, 0.8, 0.5], [1, 0.42, 0.06], [0.35, 0.12, 1]],
  [[0.002, 0.012, 0.02], [0.75, 1, 0.85], [1, 0.62, 0.15], [0.02, 0.6, 0.62]],
  [[0.016, 0.003, 0.02], [1, 0.5, 1], [1, 0.08, 0.5], [0.05, 0.75, 0.75]],
  [[0.004, 0.004, 0.028], [0.8, 0.75, 1], [0.95, 0.2, 0.08], [0.25, 0.3, 0.95]],
];

const METAL = `
float relief(vec3 on, float number) {
  float ripple = 0.006 * sin(9.0 * length(on.xy) - time * 2.0 + number * 2.0);
  if (melt > 0.01) ripple += melt * (0.26 * (soft(on * vec3(2.2, 2.2, 1.4) + vec3(0.0, time * 0.7, number * 5.0)) - 0.55) + 0.05 * sin(on.x * 6.0 + time * 1.7 + 3.0 * sin(on.y * 3.0)));
  return ripple;
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.8 + time * 0.03) * 0.6 + soft(rd * 4.6 + vec3(time * 0.04, 0.0, 7.0)) * 0.4;
  return tints[0] * (0.25 + 2.0 * bank * bank) + mix(tints[2], tints[3], smoothstep(-0.4, 0.4, rd.x)) * 0.05 * pow(bank, 3.0);
}

// What the metal mirrors: a dark room with soft lamps, long and narrow, warm on one side and cold on the other
vec3 roomAt(vec3 r) {
  float high_ = smoothstep(0.35, 0.5, r.y) * smoothstep(0.8, 0.62, r.y), low = smoothstep(-0.3, -0.38, r.y) * smoothstep(-0.52, -0.44, r.y), side = r.x * 0.5 + 0.5;
  vec3 warm = mix(tints[2], vec3(1.0, 0.9, 0.8), 0.45), cold = mix(tints[3], vec3(0.8, 0.9, 1.0), 0.45);
  return tints[0] * 2.0 + mix(cold, warm, side) * (1.5 * high_ + 0.7 * low) + tints[1] * 0.5 * pow(max(dot(r, sun), 0.0), 24.0);
}

float warmth(float number, vec3 on) {
  float turned = 0.5 + 0.5 * sin(number * 0.9 - time * 2.4 + on.z * 1.5), warm = mod(number + 0.5, 2.0) < 1.0 ? 1.0 : 0.0;
  return mix(warm, 1.0 - warm, swap * smoothstep(0.3, 0.7, turned));
}

// What stands in the mirror: the other forms, found by a short look along the mirrored way, else the room
vec3 mirrorAt(vec3 p, vec3 r, float e, float reach) {
  float go = 0.04 * reach, pixel = e * 2.0 + 1e-4;
  for (int i = 0; i < 34; i++) {
    float d = map(p + r * go, pixel);
    if (d < 0.004 * reach + 0.002 * go) {
      vec3 on = own, at = p + r * go, n = normalAt(at, max(0.01 * go, 1e-3), pixel), tone = mix(tints[3], tints[2], warmth(level, on));
      return (tone * (0.05 + 0.8 * max(dot(n, sun), 0.0) + 0.35 * max(dot(n, normalize(-at)), 0.0) * tints[1]) + 0.55 * tone * roomAt(reflect(r, n))) * exp(-go * 0.5);
    }
    go += max(d, 0.004 * reach);
    if (go > 2.5) break;
  }
  return roomAt(r);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, away = 1.0 - s.seen, reach = thick;
  // Every second size is of the other metal; in the second event a wave turns one into the other
  float warm = warmth(number, on), calm = mix(1.0, 0.45, smoothstep(0.5, 1.8, reach));
  vec3 metal = mix(tints[3], tints[2], warm), other = mix(tints[2], tints[3], warm), r = reflect(s.rd, s.n), seen_ = mirrorAt(s.p + s.n * 0.01 * reach, r, length(s.p - eye) * 2.0 * lens / size.y, reach);
  vec3 colour = metal * seen_ * (0.45 + 0.55 * s.open_) * 0.9 + seen_ * pow(away, 4.0) * 0.6 * s.open_;
  colour += metal * (0.12 * s.key + 0.015 * s.open_) + vec3(1.0, 0.95, 0.9) * pow(max(dot(r, sun), 0.0), 60.0) * smoothstep(0.0, 0.3, s.key) * 0.9;
  // The other metal's shine on this one, from the side where it hangs, and the light between them on each heartbeat
  colour += metal * (other * 0.3 + tints[1] * (0.12 + 0.7 * beat)) * max(dot(s.n, s.inward), 0.0) * s.open_ * 0.6;

  // Two rows of light that run against each other round the ring
  float round_ = atan(on.y, on.x) / TURN, one = fract(round_ * 3.0 + on.z * 0.9 - time * 0.16 + number * 0.37), two = fract(round_ * 3.0 - on.z * 0.9 + time * 0.23 + number * 0.61);
  float playA = bands[int(mod(floor(round_ * 24.0) * 3.0 + number * 7.0 + 640.0, 40.0)) + 8], playB = bands[int(mod(floor(round_ * 24.0) * 5.0 + number * 11.0 + 640.0, 40.0)) + 20];
  float thin = mix(0.05, 0.022, s.fine), lineA = smoothstep(thin, 0.0, abs(one - 0.5)) , lineB = smoothstep(thin, 0.0, abs(two - 0.5));
  colour += (mix(tints[2], vec3(1.0, 0.8, 0.6), 0.35) * lineA * (0.12 + 1.9 * playA * playA) + mix(tints[3], vec3(0.6, 0.85, 1.0), 0.35) * lineB * (0.12 + 1.9 * playB * playB)) * calm;
  // The heartbeat runs over both, and in the third event they glow like iron
  colour += tints[1] * s.wave * 0.6 * pow(away, 1.5) * calm;
  float vein = soft(on * 5.0 + vec3(number, time * 0.3, 0.0));
  colour += glow * metal * (0.1 + 2.2 * pow(vein, 4.0)) * (0.6 + 0.6 * beat) * (0.4 + 0.6 * s.seen) * calm;
  return colour;
}

// The light where the two would touch, and rings that go out from it on each beat
vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  float gone = 1.0 - beat, ring = exp(-pow((log2(miss + 0.002) + 6.0 - gone * 6.0) * 2.2, 2.0)) * beat;
  colour += tints[1] * (0.004 / (miss + 0.03) + 0.07 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
  return colour + tints[1] * ring * 0.16 * mix(0.35, 1.0, free_);
}
`;

export function buildTwometals(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[7], hours: HOURS, numbers: ["melt", "swap", "glow"], glsl: METAL,
    steer: ({over}) => ({melt: over[0], swap: over[1], glow: over[2]}),
  });
}
