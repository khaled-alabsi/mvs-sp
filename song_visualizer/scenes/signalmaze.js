// One dive without a cut over bodies whose skin is a living labyrinth, for any song. Its walls shine like the wing of a beetle and slowly draw new ways; in the
// channels between them signals of light run, each part of the net at the height of its own sound. While the song is still, the net falls apart into grains, as a radio
// between two stations. In the loudest stretches, in an order picked by chance: the walls bend into rings and in the middle of them an eye opens; the skin turns to
// dark glass and one sees net under net; or light floods the channels until the walls stand in it as thin black lines. At the end one small plate with the name.
import * as THREE from "three";
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light at the end, the light in the channels, the second light
const HOURS = [
  [[0.010, 0.004, 0.022], [0.8, 1.0, 0.55], [0.55, 1.0, 0.10], [0.75, 0.10, 1.0]],
  [[0.003, 0.012, 0.018], [1.0, 0.75, 0.5], [1.0, 0.38, 0.05], [0.05, 0.75, 0.80]],
  [[0.018, 0.003, 0.012], [0.6, 0.95, 1.0], [0.10, 0.85, 1.0], [1.0, 0.10, 0.45]],
  [[0.004, 0.012, 0.008], [1.0, 0.65, 0.9], [1.0, 0.15, 0.70], [0.20, 1.0, 0.45]],
  [[0.006, 0.006, 0.024], [1.0, 0.9, 0.6], [1.0, 0.72, 0.12], [0.25, 0.30, 1.0]],
];

const MAZE = `
const float MANY = 34.0;                  // how fine the labyrinth is on one body
const vec3 POLE = vec3(0.57735);          // where the eye sits, in each of the eight corners of a body

// How far a place lies from the middle of the nearest eye, 0 to about 1
float eyeFar(vec3 on) { return acos(clamp(dot(normalize(abs(on) + 1e-4), POLE), 0.0, 0.99999)); }

// The labyrinth: over 0 is wall, under 0 channel. Near an eye its ways bend into rings that run outwards, like waves round a mast
float mazeAt(vec3 on, float number) {
  vec3 p = on * MANY + number * 1.7;
  p += 2.4 * sin(p.yzx * 0.23 + vec3(time * 0.13, 1.0, number)) + 1.1 * sin(p.zxy * 0.61 + vec3(2.0, time * 0.17, 0.0));
  float net = dot(sin(p), cos(p.yzx)) * 1.1;
  float far = eyeFar(on), ring = 1.25 * sin(far * 44.0 - time * 5.0), bent = tuned * smoothstep(0.62, 0.30, far);
  net = mix(net, ring, bent);
  if (lost > 0.01) net = mix(net, 3.2 * (soft(on * 26.0 + vec3(0.0, time * 1.4, number)) - 0.5), lost * 0.75);
  return net + 0.10 - 0.95 * flooded;
}

// Only dug in: the walls stand where the smooth body was, the channels lie deep. The lids round an eye swell
float relief(vec3 on, float number) {
  float wall = smoothstep(-0.32, 0.30, mazeAt(on, number)), far = eyeFar(on), ball = tuned * smoothstep(0.17, 0.12, far);
  return mix(0.030 * (1.0 - wall * (0.82 + 0.18 * wall)), 0.012, ball);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.4 + time * 0.03) * 0.6 + soft(rd * 3.7 + vec3(time * 0.04, 2.0, 0.0)) * 0.4;
  // Far off in the mist hangs the net of another shell, half seen: threads of light that swell with the bass and come and go with the banks
  vec3 q = rd * 7.0 + 1.3 * sin(rd.yzx * 5.0 + time * 0.06) + vec3(0.0, time * 0.05, 0.0), q2 = rd * 19.0 + 1.5 * sin(rd.zxy * 9.0 - time * 0.05);
  float thread = exp(-pow(dot(sin(q), cos(q.yzx)) * 9.0, 2.0)) + 0.45 * exp(-pow(dot(sin(q2), cos(q2.yzx)) * 5.0, 2.0)) * smoothstep(0.45, 0.7, bank);
  float bead = pow(0.5 + 0.5 * sin(dot(rd, vec3(23.0, -17.0, 19.0)) - time * 2.2), 8.0);
  return tints[0] * (0.4 + 4.6 * bank * bank) + mix(tints[2], tints[3], 0.7) * (0.10 * pow(bank, 3.0) + thread * smoothstep(0.30, 0.65, bank) * (0.05 + 0.10 * bass + 0.30 * bead * (0.4 + 0.6 * beat)));
}

// The signals: beads of light that follow each other along the ways. note: how loud the sound of this part of the net is
float signalAt(vec3 on, float number, out float note) {
  float place = abs(fract(atan(on.y, on.x) / TURN * 2.0 + on.z * 0.35 + number * 0.27) * 2.0 - 1.0);
  note = bands[int(min(floor(place * 63.0), 63.0))];
  float way = dot(on, vec3(5.1, -3.7, 4.3)) + 1.3 * sin(on.y * 4.0 + number) + 1.1 * sin(on.z * 5.0) + 2.6 * soft(on * 7.0 + number);
  return pow(0.5 + 0.5 * sin(way * 4.2 - time * 5.5 + number * 2.1), 10.0);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, away = 1.0 - s.seen, calm = mix(1.0, 0.5, smoothstep(0.5, 2.0, thick)), note;
  float net = mazeAt(on, number), wall = smoothstep(-0.10, 0.16, net), crest = smoothstep(0.2, 1.1, net), rim = exp(-pow((net - 0.02) * 9.0, 2.0));
  float bead = signalAt(on, number, note), loud = min(0.12 + 1.6 * note * note + 0.4 * s.wave, 1.4), shine = max(dot(r, sun), 0.0);
  vec3 signal = mix(tints[2], tints[3], smoothstep(0.40, 0.60, soft(on * 1.6 + number * 3.0)));

  // The walls: nearly black, with colours that slide over them as on the wing of a beetle
  vec3 film = filmOf(0.75 * s.seen + 0.22 * crest + 0.21 * number + 0.25 * soft(on * 2.0));
  vec3 skin = vec3(0.012, 0.011, 0.016) * (1.0 + 2.0 * s.key) + sky(r) * (1.2 + 2.0 * away);
  skin += film * (0.012 + 0.34 * pow(away, 2.6) + 0.26 * s.key * (0.15 + 0.85 * pow(shine, 5.0))) * (0.25 + 0.75 * s.open_);
  skin += tints[1] * (0.9 * pow(shine, 60.0)) * s.key;
  // Near the eye a wall carries the same labyrinth again, as fine as hair and faintly lit
  float near = smoothstep(0.35, 1.2, thick) * s.fine;
  if (near > 0.01) {
    float hair = mazeAt(on * 4.3 + 7.0, number + 3.0);
    skin = skin * mix(1.0, 0.55 + 0.45 * smoothstep(-0.3, 0.3, hair), near) + signal * exp(-pow(hair * 5.0, 2.0)) * (0.05 + 0.30 * loud) * near;
  }

  // The channels: a dim bed, and the beads that run in it
  vec3 bed = signal * (0.05 + 0.75 * loud) * (0.55 + 0.45 * beat) + mix(signal, vec3(1.0), 0.45) * bead * (0.14 + 2.3 * loud);
  bed += flooded * mix(signal, tints[1], 0.35) * (0.75 + 0.55 * beat);
  bed *= calm;

  // The skin as dark glass: the same net again below, twice, each deeper one smaller and in the other light
  if (glassy > 0.01) {
    vec3 under = vec3(0.0);
    for (int i = 1; i <= 2; i++) {
      float f = float(i), deep = mazeAt(on * (1.0 - 0.16 * f) + s.rd * 0.05 * f, number + 5.0 * f);
      under += mix(signal, i == 1 ? tints[3] : tints[2], 0.8) * exp(-pow((deep - 0.02) * 6.0, 2.0)) * (0.55 / f) * (0.35 + 0.9 * loud);
    }
    skin = mix(skin, sky(r) * 1.6 + film * 0.45 * pow(away, 2.2) + tints[1] * pow(shine, 60.0) * s.key + under * (0.25 + 0.75 * s.seen), glassy);
  }
  vec3 colour = mix(bed * (0.45 + 0.55 * s.open_), skin, wall) + signal * rim * (0.06 + 0.35 * loud + 0.5 * flooded) * calm;

  // The eye: a wet ball with a lit iris and a slit that opens on the beat
  if (tuned > 0.01) {
    float far = eyeFar(on), ball = tuned * smoothstep(0.155, 0.145, far);
    vec3 side = normalize(cross(POLE, vec3(0.0, 0.0, 1.0))), up = cross(side, POLE), q = normalize(abs(on));
    vec2 at = vec2(dot(q, side), dot(q, up)) / 0.145;
    float slit = smoothstep(0.03, -0.03, abs(at.x) - (0.10 + 0.13 * beat) * (1.0 - at.y * at.y * 1.4)), round_ = length(at), ray = soft(vec3(atan(at.y, at.x) * 7.0, round_ * 3.0, number));
    vec3 iris = mix(tints[2], tints[1], smoothstep(0.3, 0.9, round_) * 0.6) * (0.25 + 1.1 * ray * ray) * (0.7 + 0.8 * beat) * smoothstep(1.0, 0.78, round_);
    iris = iris * (1.0 - slit) + sky(r) * (0.8 + 1.5 * away) + tints[1] * pow(shine, 90.0) * 2.0;
    colour = mix(colour, iris * calm, ball);
  }

  vec3 far_ = signal * (0.03 + 0.10 * loud) * (0.4 + 0.6 * s.open_) + tints[0];
  colour = mix(far_, colour, smoothstep(0.0, 0.7, s.fine));
  colour = veined(s, colour, signal * 0.8, tints[1], 9.0);
  colour += tints[1] * (0.02 + 0.45 * away * away) * max(dot(s.n, s.inward), 0.0) * (0.3 + 0.6 * beat) * s.open_ * calm;
  return colour / (1.0 + 0.25 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  return colour + tints[1] * (0.0036 / (miss + 0.03) + 0.07 * exp(-miss * 4.0)) * (0.5 + 0.9 * beat) * mix(0.3, 1.0, free_);
}
`;

// The eye looks far up and to the left of the goal, into the shell, and comes close to it: with the goal in the middle half the picture is empty mist
const GAZE_LIST = [[-0.23, 0.18], [-0.28, 0.15], [-0.21, 0.21], [-0.26, 0.18], [-0.24, 0.15]];

export function buildSignalmaze(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const worlds = CIRCLES[parts.study ?? "b12"].map((world, place) => ({...world, sideways: GAZE_LIST[place][0], lift: GAZE_LIST[place][1] + (isTall ? 0.38 : 0.26), lens: isTall ? 0.74 : 0.60}));
  return buildFoldScene({...parts, study: null}, {
    worlds, hours: HOURS, pace: 2, hasWholeBodies: true, numbers: ["tuned", "glassy", "flooded", "lost"], glsl: MAZE,
    steer: ({over, woken}) => ({tuned: over[0], glassy: over[1], flooded: over[2], lost: 1 - woken}),
  });
}
