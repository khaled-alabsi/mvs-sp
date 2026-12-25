// One dive without a cut through rings of thick glass with a glowing thread in each, for any song. One sees through every ring to the next ones, bent as glass bends
// them; the threads are strings of beads that play the song, and each kick lights ring after ring down to the smallest. In the loudest stretches, in an order picked
// by chance: the glass rings and shivers, frost grows over it, or all threads burn at once. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the glass, the threads
const HOURS = [
  [[0.004, 0.008, 0.03], [0.6, 0.85, 1], [0.35, 0.7, 1], [1, 0.45, 0.12]],
  [[0.016, 0.003, 0.022], [1, 0.6, 0.9], [0.8, 0.4, 1], [0.3, 1, 0.75]],
  [[0.002, 0.014, 0.014], [0.8, 1, 0.8], [0.3, 1, 0.75], [1, 0.25, 0.6]],
  [[0.014, 0.006, 0.004], [1, 0.8, 0.5], [1, 0.6, 0.35], [0.25, 0.6, 1]],
  [[0.006, 0.004, 0.028], [0.75, 0.7, 1], [0.45, 0.45, 1], [1, 0.8, 0.2]],
];

const GLASS = `
float relief(vec3 on, float number) {
  float round_ = atan(on.y, on.x), wave = 0.0;
  if (ringing > 0.01) wave += ringing * (0.035 * sin(round_ * 9.0 + time * 9.0 + number) * sin(time * 5.0 + number * 2.0) + 0.012 * sin(round_ * 31.0 - time * 12.0));
  if (frost > 0.01) wave -= frost * 0.05 * pow(soft(on * 9.0 + number * 3.0), 2.0);
  return wave + 0.012 * (soft(on * 2.0 + number * 5.0) - 0.5);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.7 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.2 * bank * bank) + (tints[2] * 0.10 + tints[3] * 0.05) * pow(bank, 3.0);
}

vec3 toneOf(float number) { return mix(tints[3], mix(tints[2], tints[1], 0.3), 0.5 + 0.5 * sin(number * 1.7)); }

// The thread in the middle of a ring, a string of beads that play the song; core: how close the look passes to the middle of the tube
vec3 threadAt(vec3 on, float number, float core, float fine) {
  float lane = atan(on.y, on.x) / TURN * 32.0 + time * 0.25, bead = floor(lane), play = bands[int(mod(bead * 5.0 + number * 13.0 + 640.0, 64.0))];
  float dot_ = mix(0.5, smoothstep(0.5, 0.2, abs(fract(lane) - 0.5)), fine), wave = waveOn * exp(-pow((number - waveAt) * 0.9, 2.0));
  float strong = min(0.22 + 1.9 * play * play + 1.5 * wave, 2.0) + 1.3 * burning, off = sqrt(max(1.0 - core * core, 0.0)), wide = 0.07 * burning;
  return toneOf(number) * (dot_ * smoothstep(0.24 + wide, 0.13 + wide, off) * strong * 1.5 + exp(-off * 4.5) * (0.24 + 0.2 * burning) * strong)
    + vec3(1.0, 0.95, 0.9) * dot_ * smoothstep(0.13, 0.05, off) * strong * 0.6;
}

// What one sees through the glass: the look goes on behind it to the next form
vec3 throughAt(vec3 p, vec3 rd, float from, float e, float reach) {
  float go = from, pixel = e * 1.6 + 1e-4, outside = 0.0;
  for (int i = 0; i < 40; i++) {
    float d = map(p + rd * go, pixel);
    if (d > 0.015 * reach) outside = 1.0;       // the ring itself, that the look still leaves, is not what stands behind it
    if (outside > 0.5 && d < 0.003 + 0.002 * go) {
      vec3 at = p + rd * go, on = own;
      float number = level;
      vec3 n = normalAt(at, max(0.006 * go, 8e-4), pixel);
      float seen = clamp(-dot(n, rd), 0.0, 1.0);
      return mix(sky(rd), threadAt(on, number, seen, 0.5) + toneOf(number + 1.0) * (0.03 + 0.55 * pow(1.0 - seen, 3.0)), exp(-go * 0.6));
    }
    go += max(abs(d), 0.012 * reach);
    if (go > 3.0) break;
  }
  return sky(rd);
}

vec3 matter(Spot s) {
  vec3 on = own, tone = toneOf(level);
  float number = level, reach = thick, away = 1.0 - s.seen, e = length(s.p - eye) * 2.0 * lens / size.y, calm = mix(1.0, 0.5, smoothstep(0.6, 2.0, reach));
  vec3 bent = normalize(refract(s.rd, s.n, 0.72)), r = reflect(s.rd, s.n);
  float rim = 0.04 + 0.96 * pow(away, 4.0);
  vec3 clear = throughAt(s.p, bent, 0.66 * reach * s.seen + 0.02 * reach, e, reach) * mix(vec3(1.0), tone, 0.3 + 0.4 * away);
  vec3 colour = clear * (1.0 - rim) * 0.85 * (1.0 - 0.75 * frost);
  colour += threadAt(on, number, s.seen, s.fine) * calm * (1.0 - 0.4 * frost);
  // The skin of the glass: it mirrors the lamp and the light at the end, and breaks the light into colours at its rim
  float lamp = smoothstep(0.55, 0.7, r.y) * smoothstep(0.98, 0.86, r.y) * smoothstep(0.6, 0.4, abs(r.x));
  colour += (sky(r) * 2.0 + mix(tints[2], vec3(1.0), 0.5) * lamp * 0.8) * (rim + 0.05) * (0.4 + 0.6 * s.open_);
  colour += vec3(1.0) * pow(max(dot(r, sun), 0.0), 250.0) * smoothstep(0.0, 0.2, s.key) * 1.8 * calm;
  colour += filmOf(0.7 * s.seen + 0.17 * number) * pow(away, 2.2) * 0.7 * s.open_;
  colour += tints[1] * (0.05 + rim) * max(dot(s.n, s.inward), 0.0) * (0.25 + 0.5 * beat) * s.open_ + tone * s.wave * pow(away, 1.5) * 0.8 * calm;
  if (frost > 0.01) {
    float grain = soft(on * 9.0 + number * 3.0), spark = pow(soft(on * 60.0), 6.0) * s.fine;
    colour += frost * mix(tints[2], vec3(0.9, 0.95, 1.0), 0.5) * (0.28 * grain * (s.key + 0.35 * s.open_) + 1.2 * spark * s.key);
  }
  return colour;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0035 / (miss + 0.03) + 0.07 * exp(-miss * 4.0)) * (0.55 + 0.8 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildGlassrings(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[29], hours: HOURS, numbers: ["ringing", "frost", "burning"], glsl: GLASS,
    steer: ({over, beat, woken}) => ({ringing: over[0] * (0.6 + 0.4 * beat) + 0.12 * beat * woken, frost: over[1], burning: over[2] * (0.6 + 0.4 * beat)}),
  });
}
