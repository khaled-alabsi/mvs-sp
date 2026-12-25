// One dive without a cut through a skin with two faces, for any song of someone who is two. It is laid of diamonds that turn over one by one: on one side enamel between gold
// wires, on the other black thorns with claw marks that glow and play the song. In the loudest stretches, in an order picked by chance: all of them turn over as a wave, each
// is cut into slats that show both sides at once, or the enamel melts and runs over the thorns. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the enamel, the glow of the night side
const HOURS = [
  [[0.010, 0.004, 0.026], [1, 0.95, 0.86], [0.02, 0.46, 0.50], [1, 0.30, 0.03]],
  [[0.002, 0.018, 0.016], [1, 0.90, 0.80], [0.52, 0.05, 0.10], [1, 0.22, 0.72]],
  [[0.020, 0.007, 0.002], [0.88, 0.94, 1], [0.05, 0.14, 0.60], [0.10, 0.85, 1]],
  [[0.004, 0.010, 0.026], [1, 0.96, 0.84], [0.62, 0.34, 0.02], [0.55, 0.24, 1]],
  [[0.018, 0.003, 0.022], [0.92, 1, 0.94], [0.03, 0.42, 0.16], [1, 0.80, 0.10]],
];

const COAT = `
float seedOf(float number) { return floor(number + 0.5) * 5.9; }
struct Tile { vec2 at; vec2 cell; float angle; float edge; float name; };
// The diamond a place lies in: 'at' from -0.5 to 0.5 along its two diagonals, 'edge' how far to its border, 'angle' how far it has turned over
Tile tileAt(vec3 on, float seed) {
  float ring = length(vec2(length(on.xy) - 1.3, on.z)), u = atan(on.y, on.x) / TURN;
  float v = ring < 0.55 ? atan(on.z, length(on.xy) - 1.3) / TURN : acos(clamp(normalize(on + 1e-4).z, -1.0, 1.0)) / TURN * 1.7;
  v += 0.012 * sin(u * TURN * 3.0 + seed) + melted * 0.030 * sin(u * TURN * 9.0 + time * 1.2 + 6.0 * soft(on * 2.0));
  vec2 lie = vec2(u * 17.0 + v * 5.0, u * 17.0 - v * 5.0), cell = floor(lie), in_ = lie - cell - 0.5;
  Tile tile;
  tile.cell = vec2(mod(cell.x + cell.y, 34.0), mod(cell.x - cell.y, 10.0));      // the same diamond after a whole way round
  tile.name = chance2(tile.cell * 1.7 + seed * 0.37 + 1.0);
  tile.at = vec2(in_.x + in_.y, in_.x - in_.y) * 0.5;
  tile.edge = 0.5 - max(abs(in_.x), abs(in_.y));
  // It rests on one side and then turns over, quickly; which side lies on top goes through the body in slow patches
  float turn_ = time * (0.10 + 0.12 * tile.name) + tile.name * 9.0, over_ = floor(turn_) + smoothstep(0.86, 1.0, fract(turn_));
  float way_ = u * 2.0 + v - time * 0.55 + seed * 0.1 + 40.0, wave_ = floor(way_) + smoothstep(0.55, 0.85, fract(way_) + 0.10 * (tile.name - 0.5));
  tile.angle = 0.5 * TURN * (over_ + flipped * wave_);
  return tile;
}
// The diamond while it turns: x where one is across it (under 1 on it), y its cosine (above 0 the day lies on top), z how it leans, w the slat
vec4 turnedAt(Tile tile) {
  float slat = floor((tile.at.x + 0.5) * 7.0), lean = tile.angle + striped * (mod(slat, 2.0) * 0.5 * TURN + 0.9 * sin(time * 1.6 + slat * 0.8 + tile.name * 6.0));
  float c = cos(lean), across = tile.at.y, half_ = max(0.5 - abs(tile.at.x), 0.02);
  if (striped > 0.01) {                                   // slats turn about their own middle
    float mid = (fract((tile.at.x + 0.5) * 7.0) - 0.5) / 7.0;
    return mix(vec4(abs(across) / (half_ * max(abs(c), 0.03)), c, sin(lean) * across, slat), vec4(abs(mid) * 14.0 / max(abs(c), 0.03), c, sin(lean) * mid * 3.0, slat), smoothstep(0.35, 0.65, striped));
  }
  return vec4(abs(across) / (half_ * max(abs(c), 0.03)), c, sin(lean) * across, 0.0);
}
float thornAt(vec2 at, float name) {
  vec2 p = at * vec2(9.0, 9.0) + name * 13.0, cell = floor(p), in_ = fract(p) - 0.5 - 0.22 * (vec2(chance2(cell + 3.0), chance2(cell + 9.0)) - 0.5);
  return pow(clamp(1.0 - length(in_ * vec2(1.0, 1.5)) * 2.3, 0.0, 1.0), 1.5) * (0.5 + 0.5 * chance2(cell + 17.0));
}

float relief(vec3 on, float number) {
  Tile tile = tileAt(on, seedOf(number));
  vec4 turned = turnedAt(tile);
  float hem = smoothstep(0.045, 0.012, tile.edge) * (1.0 - melted), on_ = smoothstep(1.02, 0.94, turned.x), night = smoothstep(0.1, -0.1, turned.y);
  float pillow = 0.010 * dot(tile.at, tile.at) * 4.0, thorn = 0.020 * thornAt(tile.at, tile.name) * night;
  float top = 0.022 + pillow - thorn - 0.045 * turned.z + 0.022 * hem - 0.006 * (1.0 - night) * melted * soft(on * 9.0 + vec3(0.0, time * 0.5, 0.0));
  return clamp(mix(0.058, top, on_), 0.001, 0.060);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.03) * 0.6 + soft(rd * 4.4 + vec3(time * 0.03, 3.0, 0.0)) * 0.4;
  return tints[0] * (0.35 + 4.8 * bank * bank) + tints[3] * 0.030 * pow(bank, 3.0) * (0.7 + 0.6 * bass);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), seed = seedOf(number);
  Tile tile = tileAt(on, seed);
  vec4 turned = turnedAt(tile);
  float name = tile.name, shine = max(dot(r, sun), 0.0), on_ = smoothstep(1.02, 0.94, turned.x), night = smoothstep(0.12, -0.12, turned.y), note = bands[int(mod(name * 977.0, 62.0))];
  float hem = smoothstep(0.055, 0.020, tile.edge) * (1.0 - melted), grain = soft(on * 34.0) * 0.5 + soft(on * 13.0 + seed) * 0.5;
  vec3 mirror = sky(r) * 6.0 + tints[1] * (0.7 * pow(shine, 10.0) + 2.4 * pow(shine, 80.0)) * s.key + tints[1] * 0.08 * pow(max(r.y * 0.5 + 0.5, 0.0), 3.0);

  // Day: enamel in fields between gold wires, a rosette grown from the middle of each diamond
  float round_ = atan(tile.at.y, tile.at.x), far = length(tile.at), petals = 4.0 + 2.0 * floor(name * 4.0), run = melted * 0.6;
  float field = far * 13.0 + 1.6 * cos(round_ * petals + name * 20.0) + 2.2 * soft(on * 3.0 + seed) + run * 6.0 * (soft(on * vec3(4.0, 1.2, 4.0) + vec3(0.0, time * 0.5, 0.0)) - 0.5);
  float in_ = fract(field), which = mod(floor(field), 4.0), wire = smoothstep(0.13, 0.05, min(in_, 1.0 - in_)) * mix(0.3, 1.0, s.fine);
  vec3 other = tints[2].brg, enamel = which < 0.5 ? tints[2] : which < 1.5 ? vec3(0.50, 0.48, 0.42) : which < 2.5 ? other * 0.8 : vec3(0.014, 0.016, 0.030);
  float craze = smoothstep(0.025, 0.0, abs(soft(on * 15.0 + name * 9.0) - 0.5)) * s.fine;
  vec3 day = enamel * (0.75 + 0.4 * grain) * (1.0 - 0.45 * craze) * tints[1] * (1.05 * s.key + 0.13 * s.open_) + mirror * (0.10 + 0.55 * away) * s.open_ * calm;
  vec3 gold = vec3(1.0, 0.70, 0.28);
  day = mix(day, gold * (0.16 * s.key + 0.04 * s.open_ + 1.1 * pow(shine, 5.0) * s.key) + mirror * gold * 0.5, max(wire, hem) * (1.0 - 0.5 * craze));

  // Night: black horn with thorns, light at the points, four crooked claw marks that glow with their note
  float thorn = thornAt(tile.at, name);
  vec3 dark = vec3(0.010, 0.010, 0.014) * (0.5 + grain) * (1.0 + 2.0 * s.key) + mirror * 0.20 * (0.2 + 0.8 * away) * s.open_ * calm + mix(tints[3], filmOf(0.5 * name + 0.5 * away), 0.6) * (0.30 * pow(away, 2.5) + 0.10 * thorn * s.key) * s.open_;
  float claw = 0.0;
  for (int i = 0; i < 4; i++) {
    float f = float(i) - 1.5, bend = tile.at.y - f * 0.075 + f * tile.at.x * 0.16 + 0.07 * sin(tile.at.x * 9.0 + name * 20.0 + f * 1.4), length_ = 0.31 - 0.05 * abs(f);
    float slim = 0.020 * sqrt(max(1.0 - pow(tile.at.x / length_, 2.0), 0.0)) * (0.7 + 0.7 * soft(vec3(tile.at.x * 30.0, name * 50.0, f * 9.0)));
    claw = max(claw, smoothstep(slim + 0.004, slim * 0.3, abs(bend)) * step(0.0015, slim));
  }
  float hot = min(0.10 + note * note * 1.5 + 0.35 * s.wave, 1.2) * calm * mix(0.4, 1.0, s.fine);
  dark += claw * (tints[3] * tints[3] * hot * 1.1 + mix(tints[3], vec3(1.0, 0.95, 0.85), 0.5) * pow(hot, 2.5) * 0.6) + tints[3] * exp(-max(abs(tile.at.y) - 0.10, 0.0) * 16.0) * smoothstep(0.42, 0.1, abs(tile.at.x)) * 0.06 * hot;

  // Below the diamonds lies what drives them: seen where one stands on its edge
  float deep = soft(on * 6.0 + vec3(time * 0.4, 0.0, seed));
  vec3 below = tints[3] * (0.05 + 0.55 * deep * deep) * (0.35 + 0.8 * beat) * calm + tints[0];
  vec3 colour = mix(below, mix(day, dark, night), on_);
  colour *= mix(1.0, 0.35, smoothstep(0.022, 0.0, tile.edge) * (1.0 - melted));

  // The enamel melts: colours run in ropes over the thorns and drip light
  float flow = soft(on * vec3(4.0, 1.1, 4.0) + vec3(0.0, time * 0.45, seed)) * 0.65 + soft(on * vec3(9.0, 3.0, 9.0) + vec3(0.0, time * 0.7, 0.0)) * 0.35, wet = melted * smoothstep(0.47, 0.51, flow), layer = fract(flow * 11.0 - time * 0.2);
  vec3 paint = mix(tints[2], other, smoothstep(0.35, 0.65, fract(flow * 5.0 + 0.3 * name))) * (0.4 + 0.7 * layer) * tints[1] * (1.1 * s.key + 0.16 * s.open_) + mirror * (0.18 + 0.7 * away) * s.open_ * calm;
  colour = mix(colour, paint, wet * 0.92);
  colour += melted * tints[3] * exp(-pow((flow - 0.47) * 40.0, 2.0)) * (0.25 + 0.6 * beat) * calm;
  colour += flipped * tints[3] * abs(sin(tile.angle)) * on_ * 0.25 * (0.4 + beat) * calm;

  vec3 far_ = (tints[0] * 1.4 + mix(tints[2], tints[3], night) * 0.06 * (0.25 + 0.75 * s.key) + tints[3] * 0.025 * beat) * (0.35 + 0.65 * s.open_);
  colour = mix(far_, colour, mix(0.12, 1.0, smoothstep(0.0, 0.8, s.fine)));
  colour += tints[3] * 0.05 * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.7 * beat) * s.open_ * calm;
  colour *= 1.7;
  return colour / (1.0 + 0.42 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + mix(tints[3], tints[1], 0.3) * (0.0038 / (miss + 0.03) + 0.08 * exp(-miss * 3.6)) * (0.5 + 0.9 * beat) * mix(0.25, 1.0, free_);
}
`;

export function buildTurncoat(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c1"], hours: HOURS, numbers: ["flipped", "striped", "melted"], glsl: COAT,
    steer: ({over}) => ({flipped: over[0], striped: over[1], melted: over[2]}),
  });
}
