// One dive without a cut through a dark hall of stone arches without end, for any song. The arches are full of pointed windows of coloured glass, lit from inside, each
// with its own band of the song; gold runs in the carved seams between them. In the loudest stretches, in an order picked by chance: a long wave of light bends
// through all windows like a held note, the stones come apart and light stands in the gaps, or all the stone turns to glass. At the end one small plate.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the stone, the gold
const HOURS = [
  [[0.014, 0.006, 0.003], [1, 0.8, 0.45], [0.42, 0.27, 0.16], [1, 0.62, 0.18]],
  [[0.004, 0.006, 0.018], [0.75, 0.85, 1], [0.20, 0.22, 0.38], [1, 0.72, 0.35]],
  [[0.014, 0.003, 0.009], [1, 0.7, 0.6], [0.38, 0.16, 0.22], [1, 0.50, 0.30]],
  [[0.003, 0.011, 0.010], [0.9, 1, 0.75], [0.14, 0.32, 0.28], [0.95, 0.85, 0.30]],
  [[0.009, 0.004, 0.017], [1, 0.8, 0.95], [0.30, 0.20, 0.42], [1, 0.60, 0.25]],
];

const HALL = `
const float ROUND = 20.0, OVER = 4.0;      // how many windows stand round a ring, and how many over it

// The window a place belongs to: xy from its middle, its way up is y; zw: its place in the net
vec4 windowAt(vec3 on) {
  vec2 net = vec2(atan(on.y, on.x) / TURN * ROUND, atan(on.z, length(on.xy) - 1.3) / TURN * OVER);
  net.x += 0.5 * mod(floor(net.y), 2.0);
  vec2 cell = floor(net);
  return vec4(fract(net) - 0.5, mod(cell.x, ROUND), mod(cell.y, OVER));
}
// How far a place is from the edge of a pointed arch, under 0 inside
float archAt(vec2 q) {
  float side = abs(q.x), low = max(side - 0.27, -0.36 - q.y), high_ = length(vec2(side + 0.23, max(q.y - 0.02, 0.0) * 1.05)) - 0.50;
  return max(q.y < 0.02 ? low : high_, -0.36 - q.y);
}
// The pieces of glass: x how far from the lead between two, y the name of the piece
vec2 pieceAt(vec2 p, float seed_) {
  vec2 cell = floor(p), in_ = fract(p);
  float near = 9.0, next = 9.0, name = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), c = cell + g;
    float n = chance2(c + seed_);
    vec2 at = g + 0.5 + 0.36 * vec2(sin(n * 43.0), cos(n * 77.0)) - in_;
    float d = dot(at, at);
    if (d < near) { next = near; near = d; name = n; } else if (d < next) next = d;
  }
  return vec2(sqrt(next) - sqrt(near), name);
}

// Only dug in, so that no form ever reaches the eye: windows lie deep, stones have seams that open
float relief(vec3 on, float number) {
  vec4 w = windowAt(on);
  float arch = archAt(w.xy), edge = max(abs(w.x), abs(w.y)), stone = soft(on * 9.0 + number * 3.0);
  float steps_ = smoothstep(0.07, 0.05, arch) * 0.35 + smoothstep(0.035, 0.015, arch) * 0.30 + smoothstep(0.008, -0.008, arch) * 0.35;
  return 0.034 * steps_ + 0.006 * stone + (0.012 + 0.030 * parted) * smoothstep(0.455 - 0.05 * parted, 0.49, edge);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.02) * 0.6 + soft(rd * 4.0 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  return tints[0] * (0.3 + 4.2 * bank * bank) + (tints[2] * 0.08 + tints[3] * 0.03) * pow(bank, 3.0);
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.5, smoothstep(0.5, 2.0, reach));
  vec4 w = windowAt(on);
  float arch = archAt(w.xy), edge = max(abs(w.x), abs(w.y)), name = chance2(w.zw + number * 5.3), play = bands[int(floor(name * 63.0))];
  float inside = smoothstep(0.006, -0.006, arch), grain = soft(on * 24.0 + number * 7.0), stain = soft(on * 2.4 + number * 3.0);

  // The stone, worn at its edges, with carved lines that hold gold
  vec3 stone = tints[2] * (0.45 + 0.75 * stain) * (0.6 + 0.55 * grain);
  vec3 colour = stone * (1.35 * s.key + 0.24 * s.open_) + stone * pow(away, 2.0) * 0.4 * s.open_;
  float carved = exp(-pow((arch - 0.058) * 90.0, 2.0)) + 0.8 * exp(-pow((edge - 0.44) * 80.0, 2.0)) + 0.6 * smoothstep(0.55, 0.9, cos(atan(w.y - 0.02, w.x) * 14.0 + number)) * smoothstep(0.075, 0.10, arch) * smoothstep(0.17, 0.13, arch);
  colour += tints[3] * tints[3] * carved * (0.08 + 0.45 * s.key + 0.7 * s.wave + 0.25 * beat + 0.6 * play * play) * mix(0.35, 1.0, s.fine) * calm;
  colour += parted * tints[3] * tints[3] * smoothstep(0.455, 0.50, edge) * (0.55 + 0.65 * beat) * calm * calm;

  // The glass, lit from inside: pieces in lead, a rose under the point of the arch
  float rose = length(w.xy - vec2(0.0, 0.10)), petal = abs(fract(atan(w.x, w.y - 0.10) / TURN * 8.0) - 0.5);
  vec2 piece = pieceAt(w.xy * vec2(9.0, 7.0) + w.zw * 13.0, number);
  float in_rose = smoothstep(0.150, 0.146, rose), lead = mix(piece.x, min(petal * rose * 9.0, abs(rose - 0.075) * 9.0), in_rose);
  lead = min(lead, abs(rose - 0.150) * 9.0);
  float clear_ = mix(0.75, smoothstep(0.03, 0.09, lead), s.fine), tone_ = mix(piece.y, floor(atan(w.x, w.y - 0.10) / TURN * 8.0) * 0.29 + step(rose, 0.075) * 0.4, in_rose);
  // A held note: the light bends slowly from window to window
  float held_ = pow(0.5 + 0.5 * sin(number * 1.3 + w.z / ROUND * TURN - time * 1.9 + 0.8 * sin(time * 0.7)), 3.0);
  float lamp = min(0.18 + 1.5 * play * play + 0.6 * s.wave + 0.35 * mid + 0.9 * held * held_, 1.5), flame = 0.75 + 0.35 * soft(vec3(w.xy * 5.0, time * 1.4 + name * 9.0));
  vec3 glass = mix(filmOf(tone_ * 0.26 + name * 0.45 + 0.13 * number), tints[3], 0.15 + 0.6 * step(0.86, fract(tone_ * 7.3))) * (0.45 + 0.85 * fract(tone_ * 3.7)) * clear_ * lamp * flame * (0.55 + 0.75 * exp(-dot(w.xy, w.xy) * 7.0));
  colour = mix(colour, glass * 1.15 * calm + vec3(0.6) * pow(away, 4.0) * 0.10, inside);
  // Coloured light that falls out of a window onto its stone
  colour += filmOf(name * 0.35 + 0.1 * number + 0.2) * exp(-max(arch, 0.0) * 16.0) * (1.0 - inside) * lamp * 0.16 * calm * grain;

  // All the stone turns to glass
  if (molten > 0.01) {
    vec2 slab = pieceAt(vec2(atan(on.y, on.x) / TURN * ROUND * 5.0, atan(on.z, length(on.xy) - 1.3) / TURN * OVER * 5.0), number + 3.0);
    vec3 body = filmOf(slab.y * 0.20 + 0.15 * number - time * 0.07 + 0.35 * soft(on * 1.3)) * (0.5 + 0.8 * fract(slab.y * 3.7)) * mix(0.7, smoothstep(0.02, 0.10, slab.x), s.fine) * (0.22 + 0.55 * soft(on * 2.0 - vec3(0.0, time * 0.5, number)) + 0.5 * beat) + tints[1] * pow(away, 3.0) * 0.5;
    colour = mix(colour, body * calm, molten * (1.0 - inside) * 0.92);
  }
  colour += tints[1] * (0.04 + 0.45 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_;

  // Where the arches are smaller than a point of the picture they would melt into dull grain: there stands one far wall of coloured glass, each piece lit by its own band
  float dust = 1.0 - s.fine;
  if (dust > 0.01) {
    vec2 far_ = pieceAt(vec2(s.rd.x + 0.6 * s.rd.z, s.rd.y - 0.5 * s.rd.z) * 13.0 + vec2(0.0, time * 0.03), 5.0);
    float call = bands[int(floor(far_.y * 63.0))], lit = 0.16 + 0.9 * call * call + 0.5 * s.wave + 0.35 * held * (0.5 + 0.5 * sin(far_.y * 40.0 - time * 1.9));
    vec3 wall = mix(filmOf(far_.y * 0.55 + 0.08 * time * 0.2), tints[3], 0.35 * step(0.8, fract(far_.y * 7.3))) * (0.4 + 0.8 * fract(far_.y * 3.7)) * smoothstep(0.03, 0.12, far_.x) * lit;
    colour = mix(colour, colour * 0.16 + wall * (0.45 + 0.55 * s.open_) * calm, dust);
  }
  return colour;
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0045 / (miss + 0.03) + 0.10 * exp(-miss * 3.6)) * (0.5 + 0.8 * beat) * mix(0.3, 1.0, free_);
}
`;

export function buildGlasshall(parts) {
  return buildFoldScene(parts, {
    worlds: CIRCLES[22], hours: HOURS, numbers: ["held", "parted", "molten"], glsl: HALL,
    steer: ({over}) => ({held: over[0], parted: over[1], molten: over[2]}),
  });
}
