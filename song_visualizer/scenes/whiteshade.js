// One dive without a cut through a pale world of cracked plaster, for any song that hides something. Shadows that nothing throws live on its walls: they crawl on the beat,
// put out claws, run together and part. In the cracks a cold light plays the song. In the loudest stretches, in an order picked by chance: the shadows flood the white,
// black and white change places, or the shadows tear off the walls as smoke. At the end one small plate with the name.
import {CIRCLES} from "../kit/foldworld-circles.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";

// the depth, the light, the tone the plaster takes in its shade, the light in the cracks
const HOURS = [
  [[0.050, 0.060, 0.085], [1, 0.90, 0.76], [0.20, 0.32, 0.55], [1, 0.42, 0.04]],
  [[0.012, 0.030, 0.095], [1, 0.95, 0.82], [0.05, 0.16, 0.66], [1, 0.70, 0.05]],
  [[0.030, 0.065, 0.062], [1, 0.95, 0.80], [0.08, 0.42, 0.38], [1, 0.15, 0.55]],
  [[0.055, 0.040, 0.085], [1, 0.86, 0.70], [0.32, 0.20, 0.60], [0.55, 1, 0.10]],
  [[0.022, 0.060, 0.030], [0.95, 1, 0.90], [0.08, 0.44, 0.16], [0.62, 0.22, 1]],
];

const SHADE = `
// How deep in a shadow a place is: over 0 inside, under 0 outside. Slow bodies, and thin claws that reach out of them on the beat
float shadeAt(vec3 on, float number) {
  float name = floor(number + 0.5) * 5.3, crawl = time * 0.22;
  vec3 at = on * 1.55 + vec3(crawl, name, -crawl * 0.7);
  vec3 bent = vec3(soft(at * 1.7 + 3.0), soft(at * 1.7 + 11.0), soft(at * 1.7 + 23.0)) - 0.5;
  float body = soft(at + bent * 1.5) - 0.56 + 0.05 * bass;
  float claw = 1.0 - abs(soft(at * vec3(3.2, 3.2, 1.3) + bent * 4.5) - 0.5) * 2.0;
  return body + (0.10 + 0.13 * beat + 0.10 * s_wave(number)) * smoothstep(0.80, 0.99, claw) + 0.62 * flood * (0.85 + 0.15 * beat);
}
// The net of cracks in the plaster: 0 in a crack
float crackAt(vec3 on, float name) {
  vec3 bent = vec3(soft(on * 5.0 + name), soft(on * 5.0 + name + 9.0), 0.0) - 0.5;
  return min(abs(soft(on * 3.1 + bent * 0.9 + name) - 0.5), 1.8 * abs(soft(on * 7.3 + bent * 0.6 + name * 2.0) - 0.5));
}
float relief(vec3 on, float number) {
  float name = floor(number + 0.5) * 2.7, crack = crackAt(on, name), flake = smoothstep(0.50, 0.53, soft(on * 2.6 + name * 3.0));
  return 0.004 + 0.022 * smoothstep(0.020, 0.0, crack) + 0.009 * flake + 0.004 * soft(on * 30.0);
}

vec3 sky(vec3 rd) {
  float bank = soft(rd * 1.5 + time * 0.02) * 0.6 + soft(rd * 4.0 + vec3(time * 0.03, 2.0, 0.0)) * 0.4;
  vec3 mist = mix(tints[0], tints[2] * 0.35 + tints[1] * 0.10, bank * bank) * (0.35 + 1.9 * bank);
  return mix(mist, tints[0] * bank * 0.5, turned_over);
}

vec3 matter(Spot s) {
  vec3 on = own, r = reflect(s.rd, s.n);
  float number = level, name = floor(number + 0.5) * 2.7, reach = thick, away = 1.0 - s.seen, calm = mix(1.0, 0.5, smoothstep(0.4, 1.6, reach));
  float grain = soft(on * 34.0 + name) * 0.6 + soft(on * 80.0) * 0.4, flake = smoothstep(0.50, 0.53, soft(on * 2.6 + name * 3.0)), crack = crackAt(on, name);

  // White plaster, where a flake has gone the older coat below in the shade's tone
  vec3 coat = mix(vec3(0.60, 0.585, 0.56), mix(vec3(0.42), tints[2], 0.55), flake * 0.75) * (0.80 + 0.35 * grain);
  vec3 lit = coat * (tints[1] * 1.25 * s.key + (tints[2] * 0.50 + 0.05) * s.open_ + tints[1] * 0.16 * max(dot(s.n, s.inward), 0.0) * s.open_);

  // The shadow: as black as ink, a little of the shade's tone at its soft edge, an oily sheen when one looks along it
  float shade = shadeAt(on, number), dark = smoothstep(-0.012, 0.016, shade), rim = exp(-pow((shade - 0.004) * 34.0, 2.0));
  vec3 ink = vec3(0.006, 0.006, 0.010) + filmOf(0.4 * s.seen + number * 0.2 + shade) * 0.16 * pow(away, 2.0) * s.open_;
  vec3 colour = mix(lit, ink, dark);
  // Black and white change places: the walls sink into night, the shadows burn white
  vec3 night = vec3(0.012, 0.012, 0.018) + tints[2] * 0.09 * s.key + tints[2] * 0.12 * pow(away, 3.0);
  vec3 bright = (tints[1] * (0.42 + 0.5 * s.key + 0.3 * beat) + tints[3] * 0.25 * rim) * (0.7 + 0.4 * grain) * mix(0.6, 1.0, s.open_);
  colour = mix(colour, mix(night, bright, dark), turned_over);
  colour += tints[3] * rim * (0.05 + 0.75 * s.wave + 0.28 * beat * beat) * calm * mix(0.3, 1.0, s.fine);

  // The cracks play the song
  float band = bands[int(mod(floor(soft(on * 1.3 + name) * 40.0) + number * 7.0 + 620.0, 62.0))];
  colour += tints[3] * (smoothstep(0.018, 0.0, crack) * (0.12 + 2.0 * band * band) + exp(-crack * 26.0) * 0.28 * band) * calm * mix(0.25, 1.0, s.fine);
  // What is too far to be told apart sinks into the mist, or it stands there as grey dust
  vec3 far_ = (tints[2] * 0.42 + tints[0] * 0.8 + tints[3] * 0.10 * beat) * (0.35 + 0.65 * s.open_) * mix(1.0, 0.45, turned_over) * (0.6 + 0.8 * s.key);
  colour = mix(far_, colour, mix(0.10, 1.0, smoothstep(0.0, 0.8, s.fine)));
  return colour / (1.0 + 0.45 * max(colour.r, max(colour.g, colour.b)));
}

vec3 over(vec3 colour, vec3 rd, vec2 at, float t) {
  float ahead = -dot(eye, rd), miss = length(eye + rd * ahead), free_ = t < 0.0 ? 1.0 : smoothstep(0.55, 1.0, t);
  // What has torn off the walls: strands of black smoke between the eye and the depth
  if (smoke > 0.01) {
    float gone = 1.0;
    for (int i = 0; i < 4; i++) {
      float far = 0.22 + 0.24 * float(i);
      if (t > 0.0 && far > t) break;
      vec3 p = eye + rd * far, q = p * 3.4 + vec3(0.0, -time * 0.5, time * 0.3 + float(i) * 7.0);
      vec3 bent = vec3(soft(q * 1.6), soft(q * 1.6 + 7.0), soft(q * 1.6 + 15.0)) - 0.5;
      float strand = 1.0 - abs(soft(q + bent * 2.2) - 0.5) * 2.0;
      gone *= 1.0 - smoothstep(0.80, 0.98, strand) * 0.75 * smoke;
    }
    colour = mix(tints[2] * 0.02, colour, gone);
  }
  return colour + tints[1] * (0.0036 / (miss + 0.03) + 0.07 * exp(-miss * 3.4)) * (0.5 + 0.9 * beat) * mix(0.2, 1.0, free_);
}
`;
const WAVE = "\nfloat s_wave(float number) { return waveOn * exp(-pow((number - waveAt) * 0.9, 2.0)); }\n";

export function buildWhiteshade(parts) {
  return buildFoldScene({...parts, study: null}, {
    worlds: CIRCLES[parts.study ?? "c19"], hours: HOURS, numbers: ["flood", "turned_over", "smoke"], glsl: WAVE + SHADE,
    steer: ({over}) => ({flood: over[0], turned_over: over[1], smoke: over[2]}),
  });
}
