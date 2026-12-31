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

// A round stone, broken open: a rough dark rind, bands of agate round the break, and crystals that point into the hollow
const HOLLOW = `
float hollowEdge(vec2 v) { float a = atan(v.y, v.x); return 0.50 + 0.045 * sin(a * 3.0 + 0.7) + 0.030 * sin(a * 5.0 + 2.1); }
float portHole(vec2 v) { return length(v) - hollowEdge(v); }
// The crystals stand round the hollow in two rows; \`which\` is the number of the nearest one
float crystalsOf(vec3 v, float row, out float which) {
  float many = row < 0.5 ? 19.0 : 27.0, turn = atan(v.y, v.x) / 6.28318 * many + row * 0.4, name = floor(turn);
  which = name + row * 40.0;
  float a = (name + 0.5 - row * 0.4) / many * 6.28318, tall = 0.09 + 0.24 * pow(chance2(vec2(name, 3.0 + row)), 1.6), edge = hollowEdge(vec2(cos(a), sin(a))) + 0.035 + row * 0.075;
  vec2 out_ = vec2(cos(a), sin(a)), aside = vec2(-out_.y, out_.x);
  vec3 q = vec3(dot(v.xy, aside), dot(v.xy, out_) - edge, v.z + 0.02);
  // it leans over the opening
  float lean = 0.28 + 0.30 * chance2(vec2(name, 7.0 + row)); q.yz = vec2(q.y * cos(lean) + q.z * sin(lean), -q.y * sin(lean) + q.z * cos(lean));
  float wide = (0.026 + 0.026 * chance2(vec2(name, 11.0 + row))) * clamp((tall - q.z) / (0.62 * tall), 0.0, 1.0);          // a long point, or they look like teeth
  vec2 six = abs(q.xy);
  return max(max(six.x * 0.866 + six.y * 0.5, six.y) - wide, max(q.z - tall, -q.z - 0.1)) * 0.6;
}
float portBody(vec3 v) {
  float hole = portHole(v.xy), rough = 0.055 * soft(v * 4.0) + 0.018 * soft(v * 13.0);
  // The stone is a flattened ball, cut by a face that rises a little towards its rind
  vec3 w = v + vec3(0.0, 0.0, 0.42); float ball = (length(w / vec3(1.02, 0.96, 0.80)) - 1.0) * 0.78 + rough;
  float cut_ = v.z - 0.02 - 0.06 * smoothstep(0.0, 0.38, hole) - 0.012 * soft(vec3(v.xy * 9.0, 4.0));
  float d = max(max(ball, cut_), -max(hole, -(v.z + 0.03))), one, two;
  if (length(v.xy) < 0.95 && v.z > -0.12 && v.z < 0.3) d = min(d, min(crystalsOf(v, 0.0, one), crystalsOf(v, 1.0, two)));
  return d;
}
vec3 portMatter(Spot s) {
  vec3 v = own, n = portTurn * s.n;
  float moon = 0.24 + 0.85 * s.key + 0.35 * s.open_, hole = portHole(v.xy), one, two, a = crystalsOf(v, 0.0, one), b = crystalsOf(v, 1.0, two), grain = soft(v * 14.0) * 0.6 + soft(v * 40.0) * 0.4;
  vec3 colour;
  if (min(a, b) < 0.006 && v.z > -0.02) {
    // Crystal: clear and pale, each lit by a note of its own, with a hard gleam on its faces
    float name = a < b ? one : two, note = bands[int(mod(name * 5.0 + 63.0, 63.0))];
    // each face takes its own colour, dark at the root, so that one sees into it
    vec3 clear_ = mix(mix(tints[2], tints[3], chance2(vec2(name, 9.0))), vec3(0.92, 0.95, 1.0), 0.18 + 0.30 * smoothstep(0.02, 0.22, v.z));
    float face = 0.35 + 0.65 * pow(0.5 + 0.5 * dot(s.n, normalize(vec3(0.4, 0.7, 0.6))), 1.6);
    colour = tints[0] * 0.8 + clear_ * (0.06 + 0.34 * moon) * face * (0.35 + 0.65 * smoothstep(-0.02, 0.14, v.z)) + tints[3] * (0.10 + 0.9 * note + 0.2 * beat) * smoothstep(0.0, 0.18, v.z) + clear_ * 0.8 * pow(max(dot(reflect(s.rd, s.n), normalize(vec3(0.3, 0.8, 0.5))), 0.0), 24.0);
  } else if (n.z > 0.45 && length(v.xy) < 0.93 && v.z > -0.02) {
    // Agate: narrow bands that follow the hollow's edge, pale and dark in turn, wider towards the rind
    float at = hole + 0.030 * soft(vec3(v.xy * 5.0, 1.0)), ring = pow(max(at, 0.0) * 4.2, 0.75) * 11.0, line_ = 0.5 + 0.5 * sin(ring * 6.28318 * 0.5), name = floor(ring);
    vec3 band = mix(mix(tints[1], tints[2], chance2(vec2(name, 1.0))), vec3(0.93, 0.88, 0.80), 0.55 * chance2(vec2(name, 5.0)));
    colour = tints[0] * 0.9 + band * (0.12 + 0.42 * line_) * moon * (0.8 + 0.3 * grain) + tints[3] * 0.35 * bands[int(mod(name * 4.0, 63.0))] * line_;
  } else {
    // The rind: rough, dark, with pale dust where it looks up
    colour = tints[0] * 1.3 + mix(tints[1], vec3(0.50, 0.42, 0.36), 0.6) * 0.16 * moon * (0.35 + 0.9 * grain);
  }
  // The light of the world behind the opening
  colour += portTint * 10.0 * (0.02 + 0.34 * exp(-max(hole, 0.0) * 9.0)) * step(-0.05, v.z) * (0.55 + 0.45 * grain);
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}
`;

// A large calm eye that looks up out of the ground: thick lids of scaly skin, an iris of fine rays, and the next world in its pupil
const EYE = `
float portHole(vec2 v) { return length(v) - 0.31; }
float slitOf(vec2 v) { return length(vec2(v.x, abs(v.y) + 0.356)) - 0.996; }          // two circles that cross in the corners: a true distance, or the lids tear there
float portBody(vec3 v) {
  float hole = portHole(v.xy);
  // The mound of the lids, and in it a flat ball, or the eye that flies to the pupil sees past its edge; the iris is a little sunken towards the pupil
  vec3 w = v + vec3(0.0, 0.0, 0.35), size_ = vec3(1.30, 1.04, 0.56); float k = length(w / size_), mound = k * (k - 1.0) / max(length(w / size_ / size_), 0.01);
  float ball = max(length(v + vec3(0.0, 0.0, 3.17)) - 3.2, mound) + 0.030 * smoothstep(0.30, 0.0, hole) + 0.0022 * sin(atan(v.y, v.x) * 90.0) * smoothstep(0.32, 0.26, hole);
  float d = max(ball, -max(hole, -(v.z + 0.10)));
  // The lids lie over it in folds, and end in a thick edge
  float slit = slitOf(v.xy), fold = 0.020 * sin(slit * 30.0) * smoothstep(0.02, 0.10, slit) + 0.030 * soft(v * 7.0) + 0.010 * soft(v * 24.0);
  float lids = max(mound + fold, -slit), edge = length(vec2(max(slit, -0.5) - 0.02, mound + 0.01)) - 0.050;
  return min(d, min(lids, edge)) * 0.85;
}
vec3 portMatter(Spot s) {
  vec3 v = own, n = portTurn * s.n;
  float moon = 0.24 + 0.85 * s.key + 0.35 * s.open_, hole = portHole(v.xy), grain = soft(v * 12.0) * 0.6 + soft(v * 34.0) * 0.4;
  vec3 colour;
  if (length(v + vec3(0.0, 0.0, 3.17)) < 3.212 && slitOf(v.xy) < 0.02) {
    float a = atan(v.y, v.x), ray = soft(vec3(cos(a) * 14.0, sin(a) * 14.0, hole * 5.0)) * 0.55 + soft(vec3(cos(a) * 38.0, sin(a) * 38.0, hole * 9.0)) * 0.45, note = bands[int(mod(floor((a + 3.14159) / 6.28318 * 64.0), 64.0))];
    float inIris = smoothstep(0.335, 0.320, hole);
    vec3 iris = mix(tints[3], tints[1], smoothstep(0.03, 0.28, hole)) * (0.18 + 0.85 * ray * ray) * (0.7 + 1.1 * note + 0.25 * beat);
    iris *= smoothstep(0.0, 0.035, hole) * (1.0 - 0.75 * smoothstep(0.25, 0.32, hole));
    vec3 white_ = tints[0] * 0.8 + mix(tints[2], vec3(0.86, 0.84, 0.78), 0.62) * (0.17 + 0.40 * moon) * (0.9 + 0.2 * grain) * (0.25 + 0.75 * smoothstep(0.0, 0.22, -slitOf(v.xy)));
    white_ *= 0.86 + 0.20 * soft(vec3(v.xy * 3.0, 9.0));       // a soft uneven light, no veins
    colour = mix(white_, tints[0] * 0.6 + iris, inIris);
    // The gleam of clear glass over it
    colour += vec3(0.9, 0.95, 1.0) * (0.55 * pow(max(dot(reflect(s.rd, s.n), normalize(vec3(0.3, 0.8, 0.4))), 0.0), 60.0) + 0.05 * pow(1.0 - s.seen, 3.0));
  } else {
    // Skin of small dry scales, warmer in the folds
    float slit = slitOf(v.xy); vec2 cell = vec2((atan(v.y, v.x) / 6.28318 + 0.5) * 132.0, slit * 27.0); cell.x += 0.5 * mod(floor(cell.y), 2.0);
    float scale_ = smoothstep(0.50, 0.30, length((fract(cell) - 0.5) * vec2(0.95, 1.0)));
    colour = tints[0] * 1.1 + mix(tints[1], tints[2], 0.4 + 0.4 * chance2(floor(cell))) * (0.10 + 0.30 * moon) * (0.35 + 0.75 * scale_) * (0.6 + 0.6 * grain) + tints[3] * 0.10 * (1.0 - scale_) * (0.4 + bands[int(mod(floor(cell.y) * 9.0, 63.0))]);
    // The edge of the lids is smooth and a little wet, with fine creases across it
    float crease = 0.5 + 0.5 * sin(atan(v.y, v.x) * 210.0 + 5.0 * soft(v * 9.0));
    vec3 rim = tints[0] * 0.9 + mix(tints[1], tints[2], 0.3) * (0.06 + 0.24 * moon) * (0.72 + 0.28 * crease) * (0.7 + 0.5 * grain) + vec3(0.9, 0.95, 1.0) * 0.35 * pow(max(dot(reflect(s.rd, s.n), normalize(vec3(0.3, 0.8, 0.4))), 0.0), 30.0);
    colour = mix(rim, colour, smoothstep(0.045, 0.085, slit));
  }
  colour += portTint * 10.0 * (0.015 + 0.30 * exp(-max(hole, 0.0) * 10.0)) * step(-0.35, v.z) * (0.6 + 0.4 * grain);
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}
`;

export const THINGS = {
  window: {glsl: HOUSE, half: [0.30, 0.42], high: 1.05, share: 0.085, stands: true},
  hollow: {glsl: HOLLOW, half: [0.29, 0.29], high: 0.62, share: 0.10, stands: false},
  eye: {glsl: EYE, half: [0.21, 0.21], high: 0.46, share: 0.11, stands: false},
};
