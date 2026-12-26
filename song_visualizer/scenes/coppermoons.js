// One dive without a cut between moons of dark copper without end, for any song that pulls. Craters lie in craters down to dust, every moon has a day and a night that walk
// round it, and in the night side the crater floors glow and play the song. In the loudest stretches, in an order picked by chance: a round shadow with a burning edge
// runs over all moons, quicksilver rises in the craters, or the ground opens in glowing cracks. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the metal by day, the glow of the night side
const HOURS = [
  [[0.002, 0.016, 0.014], [1, 0.72, 0.45], [0.62, 0.24, 0.07], [0.05, 0.85, 0.55]],
  [[0.010, 0.006, 0.028], [0.85, 0.9, 1], [0.42, 0.36, 0.30], [0.45, 0.25, 1]],
  [[0.003, 0.010, 0.026], [1, 0.8, 0.5], [0.55, 0.34, 0.06], [0.05, 0.55, 1]],
  [[0.012, 0.010, 0.004], [0.7, 1, 0.9], [0.16, 0.42, 0.34], [1, 0.42, 0.04]],
  [[0.004, 0.006, 0.024], [1, 0.66, 0.4], [0.60, 0.17, 0.05], [0.10, 0.75, 1]],
];

const MOONS = `
// Craters of one size: each cell holds one ball, and where the ground passes through it lies a bowl. x: how deep, y: how far from the middle (1 at the rim), z: its name
vec3 cratersAt(vec3 on, float many, float seed) {
  vec3 p = on * many + seed, cell = floor(p), in_ = p - cell;
  float a = chance2(cell.xy + cell.z * 17.3), b = chance2(cell.yz + cell.x * 11.7 + 5.0), c = chance2(cell.zx + cell.y * 13.1 + 9.0);
  float far = length(in_ - 0.5 - (vec3(a, b, c) - 0.5) * 0.22) / (0.27 + 0.11 * b);
  if (far > 1.0) return vec3(0.0, 1.0, a);
  return vec3(smoothstep(0.80, 0.30, far) - 0.45 * exp(-pow((far - 0.87) * 11.0, 2.0)) * smoothstep(1.0, 0.94, far), far, a);
}
float groundAt(vec3 on, float number) {
  float seed = floor(number + 0.5) * 3.7;
  return 0.016 + 0.034 * cratersAt(on, 2.1, seed).x + 0.017 * cratersAt(on, 4.7, seed + 2.0).x + 0.007 * cratersAt(on, 11.0, seed + 5.0).x + 0.006 * (soft(on * 9.0 + seed) - 0.5);
}
float levelOf() { return mix(0.075, 0.013, tide); }            // how deep the quicksilver stands
float relief(vec3 on, float number) {
  return clamp(min(groundAt(on, number), levelOf() + 0.0012 * sin(on.x * 40.0 + time * 7.0) * sin(on.y * 37.0 - time * 6.0) * tide), 0.001, 0.075);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.3 + vec3(time * 0.04, 1.0, 0.0)) * 0.4;
  return tints[0] * (0.4 + 5.0 * bank * bank) + (tints[3] * 0.05 + tints[2] * 0.05) * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

float night_(float day) { return 1.0 - day; }

vec3 matter(Spot s) {
  vec3 on = normalize(own), r = reflect(s.rd, s.n);
  float number = level, name = floor(number + 0.5), reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.6, reach));
  float deep = groundAt(own, number), filled = smoothstep(0.0, 0.004, deep - levelOf());
  vec3 great = cratersAt(own, 2.1, name * 3.7), middle = cratersAt(own, 4.7, name * 3.7 + 2.0);

  // Day and night walk round each moon
  float a = time * 0.16 + name * 2.4;
  vec3 noon = normalize(vec3(cos(a), 0.35 * sin(a * 0.7), sin(a)));
  float day = smoothstep(-0.05, 0.45, dot(on, noon));

  // Old copper: bare on the rims, dark with green crusts in the bowls
  float grain = soft(own * 26.0 + name) * 0.6 + soft(own * 61.0) * 0.4, crust = smoothstep(0.45, 0.75, soft(own * 3.4 + name * 5.0) * 0.6 + grain * 0.45) * smoothstep(0.010, 0.034, deep);
  vec3 metal = mix(tints[2] * (0.45 + 0.9 * grain), tints[3] * 0.10 + vec3(0.03, 0.05, 0.045), crust * 0.8);
  float bare = smoothstep(0.017, 0.004, deep);
  vec3 colour = metal * (2.1 * s.key + 0.07 * s.open_) * mix(0.03, 1.0, day) + tints[3] * 0.035 * night_(day) * (0.4 + grain) * s.open_;
  colour += mix(tints[2], tints[1], 0.5) * (0.55 * pow(max(dot(r, sun), 0.0), 14.0) + 0.9 * bare * pow(max(dot(r, sun), 0.0), 40.0)) * day * s.open_ * calm;

  // The night side: crater floors that glow, each with its band
  float night = night_(day);
  float playA = bands[int(mod(great.z * 611.0, 62.0))], playB = bands[int(mod(middle.z * 733.0, 62.0))];
  float floorA = smoothstep(0.62, 0.10, great.y), floorB = smoothstep(0.62, 0.10, middle.y);
  colour += tints[3] * (floorA * (0.10 + 1.7 * playA * playA) + floorB * (0.08 + 1.5 * playB * playB)) * (0.10 + 0.90 * night) * calm * (0.6 + 0.6 * grain);
  // The last kick lights the rims
  float rim = exp(-pow((great.y - 0.87) * 9.0, 2.0)) + 0.6 * exp(-pow((middle.y - 0.87) * 8.0, 2.0));
  colour += mix(tints[3], tints[1], 0.4) * rim * (0.05 + 0.8 * s.wave + 0.22 * beat) * calm * mix(0.4, 1.0, s.fine);

  // Quicksilver in the bowls: a mirror for the banks of the sky
  vec3 mirror_ = sky(r) * 5.0 + tints[1] * (1.2 * pow(max(dot(r, sun), 0.0), 60.0) + 0.35 * pow(max(dot(r, s.inward), 0.0), 5.0)) + mix(tints[3], tints[2], 0.5 + 0.5 * r.y) * 0.22 * pow(max(r.y * 0.5 + 0.5, 0.0), 2.0);
  colour = mix(colour, mirror_ * mix(0.5, 1.0, s.open_) * calm, filled * tide);

  // Cracks run open and show the heat below
  if (opened > 0.01) {
    float net = min(abs(soft(own * 4.0 + name) - 0.5), abs(soft(own * 9.0 + name * 3.0) - 0.5) * 1.4), wide = 0.05 * opened * (0.6 + 0.6 * beat);
    float hot = smoothstep(wide, 0.0, net), glow = exp(-net * 16.0);
    colour = mix(colour, mix(tints[3], tints[1], hot * 0.6) * (0.6 + 0.7 * beat), hot * opened * 0.9) + tints[3] * glow * 0.28 * opened * calm;
  }

  // The round shadow with its burning edge
  if (umbra > 0.01) {
    float along = dot(s.p, normalize(vec3(0.7, 0.5, -0.4))), edge = along - 0.55 * sin(time * 0.9), torn = 0.05 * soft(s.p * 14.0 + vec3(0.0, time * 1.4, 0.0)), far = abs(edge) - 0.25 - torn;
    float dark = smoothstep(0.03, -0.02, far), fire = exp(-pow(far * 70.0, 2.0)) + 0.30 * exp(-abs(far) * 22.0);
    colour = mix(colour, colour * 0.12 + tints[3] * 0.05 * away, dark * umbra) + mix(tints[2] * 1.6, tints[1], 0.35) * fire * umbra * (0.55 + 0.6 * beat) * calm;
  }
  colour += mix(tints[3], tints[1], 0.4) * pow(away, 3.0) * (0.14 + 0.25 * beat) * s.open_ * calm;
  colour += tints[1] * 0.07 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm * calm;
  // Each moon has a day and a night of its own, so moons smaller than a point of the picture would lie there as gold and black gravel: they share one tone of dark
  // copper, and the night's glow runs through it in veins
  colour = mix(tints[2] * 0.16 + tints[0], colour, smoothstep(0.15, 0.95, s.fine));
  colour = veined(s, colour, tints[3] * 1.2 * calm, mix(tints[2], tints[1], 0.5) * calm, 8.0);
  return colour * 1.25 / (1.0 + 0.35 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[1], tints[2], 0.3) * (0.0040 / (miss + 0.03) + 0.08 * exp(-miss * 3.4)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildCoppermoons(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c23"], hours: HOURS, numbers: ["umbra", "tide", "opened"], glsl: MOONS,
    steer: ({over}) => ({umbra: over[0], tide: over[1], opened: over[2]}),
  });
}
