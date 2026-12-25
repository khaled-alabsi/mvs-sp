// One dive without a cut between bodies as black as ink, each before a sun of its own, for any song of darkness. One sees no surface, only the crown of light at every edge:
// silver threads as fine as hair, prominences of fire that rise with their notes, beads of sun in the valleys of the rim. In the loudest stretches, in an order picked by
// chance: rings of fire burn round all bodies, the threads lash out over the sky, or the first point of sun breaks out. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the crown, the fire at its foot, the glow in the ground
const HOURS = [
  [[0.004, 0.012, 0.030], [0.80, 0.92, 1], [1, 0.34, 0.03], [0.05, 0.35, 1]],
  [[0.018, 0.005, 0.026], [1, 0.90, 0.72], [1, 0.12, 0.38], [0.55, 0.12, 1]],
  [[0.002, 0.018, 0.018], [0.85, 1, 0.92], [0.98, 0.62, 0.04], [0.02, 0.75, 0.55]],
  [[0.016, 0.009, 0.003], [1, 0.94, 0.80], [0.10, 0.55, 1], [1, 0.40, 0.03]],
  [[0.008, 0.006, 0.030], [0.92, 0.86, 1], [0.15, 1, 0.55], [0.35, 0.20, 1]],
];

const CROWNS = `
// Cells of the ground, as on the sun: rolling grains with dark lanes between them
float grainAt(vec3 on, float name) {
  vec3 bent = vec3(soft(on * 4.0 + name + time * 0.10), soft(on * 4.0 + name + 9.0), soft(on * 4.0 + name + 17.0 - time * 0.08)) - 0.5;
  return soft(on * 8.0 + bent * 2.6 + name) * 0.62 + soft(on * 19.0 + bent * 4.0 - name) * 0.38;
}
float relief(vec3 on, float number) {
  float name = floor(number + 0.5) * 3.9;
  // The rim is no smooth line: valleys and hills through which the sun looks
  return 0.006 + 0.030 * soft(on * 5.0 + name) * soft(on * 11.0 - name) + 0.006 * soft(on * 19.0);
}

vec3 sky(vec3 rd) {
  // Streams of light that all come from the depth, dust between them
  vec3 far_ = normalize(-eye), side = normalize(cross(far_, vec3(0.13, 1.0, 0.07))), up_ = cross(side, far_);
  float a = atan(dot(rd, up_), dot(rd, side)), from = acos(clamp(dot(rd, far_), -1.0, 1.0));
  vec3 round_ = vec3(cos(a), sin(a), 0.0);
  float ray = soft(round_ * 5.0 + vec3(0.0, 0.0, time * 0.10)) * 0.6 + soft(round_ * 17.0 + vec3(0.0, 0.0, from * 1.2 - time * 0.22)) * 0.4;
  float bank = soft(rd * 1.7 + time * 0.03) * 0.6 + soft(rd * 4.6 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  vec3 colour = tints[0] * (0.4 + 4.6 * bank * bank);
  colour += mix(tints[1], tints[2], smoothstep(0.1, 1.2, from)) * pow(ray, 4.0) * exp(-from * 1.5) * (0.55 + 0.8 * bass + 1.6 * lashing * (0.5 + 0.5 * beat));
  return colour;
}

vec3 matter(Spot s) {
  vec3 on = own;
  float number = level, name = floor(number + 0.5) * 3.9, reach = thick, calm = mix(1.0, 0.45, smoothstep(0.4, 1.8, reach)), away = 1.0 - s.seen;
  float grain = grainAt(on, name), lane = smoothstep(0.50, 0.38, grain);

  // The dark face: ink with a sleeping glow in its lanes, each region with its band
  float region = clamp(soft(on * 1.7 + name), 0.0, 1.0) * 60.0, play = mix(bands[int(region)], bands[int(region) + 1], fract(region));
  float thread = smoothstep(0.045, 0.0, abs(grain - 0.47));     // only the seams between the grains glow
  vec3 colour = tints[3] * (lane * 0.10 + thread) * (0.03 + 0.75 * play * play + 0.35 * s.wave) * calm * mix(0.4, 1.0, s.fine);
  colour += vec3(0.010) * s.key;

  // Threads that leave the rim along the turn of the body: they are drawn on the last degrees before the edge
  vec3 across = normalize(cross(s.rd, s.n) + 1e-5);
  float lane_ = dot(across, normalize(vec3(0.3, 0.8, 0.5))) * 3.0 + soft(on * 3.0 + name) * 1.5;
  float hair = pow(soft(vec3(lane_ * 14.0, away * 2.5 - time * 0.5, name)) * 0.55 + soft(vec3(lane_ * 41.0, away * 5.0 - time * 0.9, name + 3.0)) * 0.45, 2.0) * 2.6;
  float note = bands[int(mod(floor((lane_ + 9.0) * 5.0) + number * 11.0 + 620.0, 62.0))];
  float reachOf = 3.4 - 1.2 * note - 0.9 * lashing * (0.6 + 0.4 * beat) - 0.4 * beat;
  float crown = pow(away, max(reachOf, 0.8)) * hair, rim = pow(away, 9.0), edge = pow(away, 26.0);
  // The rims of small far bodies would crackle all over the picture: the smaller one is for the eye, the fainter its crown
  float sized = smoothstep(0.02, 0.13, reach / length(s.p - eye));
  colour += tints[1] * (crown * (0.42 + 0.9 * note) + rim * 0.35 + edge * 1.5) * s.open_ * calm * mix(0.06, 1.0, sized);

  // Fire at the foot of the crown: arches that rise with their notes
  float flame = soft(vec3(lane_ * 5.0, away * 7.0 - time * 1.1, name + 7.0)) * 0.6 + soft(on * 9.0 - vec3(0.0, time * 0.7, 0.0)) * 0.4;
  float fire = smoothstep(0.55, 0.80, flame + 0.35 * note + 0.12 * beat) * smoothstep(0.35, 0.75, away) * smoothstep(1.0, 0.90, away);
  colour += tints[2] * fire * (0.55 + 1.3 * note) * s.open_ * calm;

  // Rings of fire round all bodies: the edge itself burns, wide and torn
  if (ringing > 0.01) {
    float torn = away + 0.16 * (flame - 0.5), ring = smoothstep(0.66, 0.80, torn) * smoothstep(1.06, 0.92, torn);
    colour += (mix(tints[2], tints[1], smoothstep(0.76, 0.90, torn)) * ring * (0.85 + 0.9 * beat) + tints[2] * 0.14 * smoothstep(0.3, 0.8, away)) * ringing * calm * mix(0.10, 1.0, sized);
  }
  // The first point of sun: day breaks over the ground from one side, in one front of light that runs down into the small
  if (breaking > 0.01) {
    float front = dot(normalize(on), vec3(0.62, 0.55, 0.56)) + 0.25 * (grain - 0.5) - 0.45 * sin(time * 0.8 + number), day = smoothstep(-0.05, 0.25, front), burst = exp(-pow(front * 9.0, 2.0));
    float cells = soft(on * 34.0 + name) * 0.5 + grain * 0.5;
    vec3 ground = mix(tints[2], tints[1], smoothstep(0.35, 0.80, cells) * 0.7) * (0.30 + 0.60 * smoothstep(0.25, 0.70, cells)) * (0.15 + 0.85 * s.open_) * (0.35 + 0.65 * s.seen);
    colour += breaking * (ground * day * (0.50 + 0.35 * beat) + tints[1] * burst * 0.75) * calm;
  }

  vec3 far_ = tints[0] * 1.6 + mix(tints[2], tints[1], 0.5) * 0.08 * (0.5 + 0.5 * beat) * s.open_;
  colour = mix(far_, colour, mix(0.15, 1.0, smoothstep(0.0, 0.8, s.fine)));
  // Rings smaller than a point of the picture: threads of sun fire over the dark
  colour = veined(s, colour, tints[2] * calm, tints[1] * calm, 11.0);
  colour *= 1.3;
  return colour / (1.0 + 0.38 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  // The far sun, with one bead that flares on its rim
  float flare = 0.0045 / (miss + 0.03) + 0.10 * exp(-miss * 3.2);
  return colour + mix(tints[1], tints[2], 0.25) * flare * (0.6 + 1.0 * beat + 1.2 * breaking) * mix(0.25, 1.0, free_);
}
`;

export function buildCoronarings(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c38"], hours: HOURS, numbers: ["ringing", "lashing", "breaking"], glsl: CROWNS,
    steer: ({over}) => ({ringing: over[0], lashing: over[1], breaking: over[2]}),
  });
}
