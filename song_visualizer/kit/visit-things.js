// The things of a world that hold the next world in their opening, for the camera of kit/foldworld-visits.js. A thing has a measure of its own: the opening lies in the plane
// z 0 round the middle and looks along +z, y is up. Its GLSL gives portBody (how far a place is from it), portHole (below 0 inside the opening) and portMatter (its light).
//   half: half the width and height of a rectangle that lies wholly in the opening; high: how high the opening's middle is above the ground;
//   share: how large the thing is against the body it stands on; stands: true for a thing that stands upright on the ground, false for one that lies on it and opens upward.
export const NO_THING = `
float portBody(vec3 v) { return 9.0; }
float portHole(vec2 v) { return 1.0; }
vec3 portMatter(Spot s) { return vec3(0.0); }
`;

// A narrow old house at night with a gable roof. Its upper window stands open, both wings turned out against the wall; the windows below it are lit
const HOUSE = `
float blockOf(vec3 v, vec3 half_) { vec3 w = abs(v) - half_; return length(max(w, 0.0)) + min(max(w.x, max(w.y, w.z)), 0.0); }
float portHole(vec2 v) { vec2 w = abs(v) - vec2(0.30, 0.42); return max(w.x, w.y); }
float roofOf(vec3 v) { return max(max(abs(v.x) * 0.711 + (v.y - 1.56) * 0.703, 0.70 - v.y), abs(v.z + 0.92) - 1.10); }
float portBody(vec3 v) {
  float walls = blockOf(v - vec3(0.0, -0.65, -0.95), vec3(0.74, 1.42, 1.0)), hole = portHole(v.xy);
  float d = min(walls, roofOf(v));
  d = max(d, -max(hole, -(v.z + 0.02)));
  d = min(d, blockOf(v - vec3(0.42, 1.36, -1.25), vec3(0.11, 0.42, 0.14)));
  // The frame round the opening, its sill, and the two wings of the window
  d = min(d, max(max(hole - 0.045, -hole), abs(v.z - 0.065) - 0.035));
  d = min(d, blockOf(v - vec3(0.0, -0.485, 0.12), vec3(0.42, 0.025, 0.085)) - 0.006);
  vec3 wing = vec3(abs(v.x) - 0.345, v.y, v.z - 0.09);
  wing.xz = vec2(wing.x * 0.940 + wing.z * 0.342, -wing.x * 0.342 + wing.z * 0.940);
  return min(d, blockOf(wing - vec3(0.145, 0.0, 0.0), vec3(0.140, 0.42, 0.012)));
}
vec3 portMatter(Spot s) {
  vec3 v = own, n = portTurn * s.n;
  float moon = 0.22 + 0.85 * s.key + 0.35 * s.open_, hole = portHole(v.xy);
  vec3 cold = mix(tints[2], tints[1], 0.62), colour;
  float grain = soft(v * 9.0) * 0.6 + soft(v * 31.0) * 0.4;
  // Plaster, with stains that run down from the roof and stone at the foot
  float stain = soft(vec3(v.x * 7.0 + v.z * 7.0, v.y * 0.9, 3.0)) * smoothstep(-1.6, 0.9, v.y);
  colour = tints[0] * 1.4 + mix(tints[1], vec3(0.95, 0.84, 0.72), 0.5) * 0.20 * moon * (0.55 + 0.55 * grain) * (1.0 - 0.45 * stain);
  // The windows below: panes with bars, a curtain at each side, and their light on the wall round them
  bool isFront = n.z > 0.6;
  float along = isFront ? v.x : v.z + 0.95;
  vec2 cell = vec2(abs(along) - (isFront ? 0.36 : 0.45), v.y + 1.12), pane = abs(cell) - vec2(0.17, 0.27);
  float in_ = max(pane.x, pane.y), name = (along > 0.0 ? 5.0 : 9.0) + (isFront ? 0.0 : 3.0), note = bands[int(mod(name * 7.0, 63.0))];
  float bars = smoothstep(0.008, 0.020, min(abs(cell.x), abs(cell.y - 0.06))), curtain = smoothstep(0.05, 0.13, abs(cell.x)) * (0.55 + 0.45 * sin(cell.x * 160.0));
  vec3 fire = tints[3] * (0.45 + 0.9 * note + 0.25 * beat);
  if (abs(n.y) < 0.5) {
    colour += fire * 0.16 * exp(-max(in_, 0.0) * 6.0);
    colour = mix(colour, tints[0] * 0.8 + fire * bars * (1.0 - 0.65 * curtain), smoothstep(0.012, -0.004, in_));
    colour *= 1.0 - 0.6 * smoothstep(0.03, 0.015, abs(in_ - 0.022));
  }
  // Slate in rows on the roof
  if (roofOf(v) < 0.02 && v.y > 0.69 && abs(n.y) > 0.4) {
    vec2 tile = vec2(v.z * 11.0 + 0.5 * mod(floor(v.y * 10.0), 2.0), v.y * 10.0);
    colour = (tints[0] * 1.6 + cold * 0.30 * moon) * (0.45 + 0.6 * chance2(floor(tile))) * smoothstep(0.0, 0.16, fract(tile.y)) * smoothstep(0.0, 0.06, 0.5 - abs(fract(tile.x) - 0.5));
  }
  // Painted wood: the frame, the sill and the wings, whose panes mirror the sky
  if (v.z > 0.055 && v.y < 0.6 && v.y > -0.6 && abs(v.x) < 0.70) {
    float isWing = step(0.36, abs(v.x)) * step(abs(v.y), 0.425);
    vec2 glass = vec2(abs(abs(v.x) - 0.482) - 0.095, abs(abs(v.y) - 0.20) - 0.165);
    vec3 wood = tints[0] * 1.2 + mix(vec3(0.90, 0.86, 0.78), tints[1], 0.4) * 0.34 * moon * (0.7 + 0.4 * soft(vec3(v.x * 40.0, v.y * 5.0, 1.0)));
    colour = mix(wood, tints[0] * 1.5 + cold * 0.30 * pow(1.0 - s.seen, 2.0) + tints[1] * 0.10 * smoothstep(0.45, 0.7, soft(vec3(v.xy * 5.0, 2.0))), isWing * smoothstep(0.006, -0.004, max(glass.x, glass.y)));
  }
  // The light of the world behind the opening lies on everything round it, strongest on the inner edge
  float beside = n.z > 0.5 || v.z > 0.0 ? 1.0 : 0.0;
  colour += portTint * 10.0 * beside * (0.02 + 0.30 * exp(-max(hole, 0.0) * 14.0)) * (hole < 0.0 ? 0.9 : 0.7) * (0.35 + 0.65 * soft(vec3(v.x * 60.0, v.y * 7.0 + v.x * 9.0, v.z * 40.0))) * (0.6 + 0.4 * grain);
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}
`;

export const THINGS = {
  window: {glsl: HOUSE, half: [0.30, 0.42], high: 1.05, share: 0.085, stands: true},
};
