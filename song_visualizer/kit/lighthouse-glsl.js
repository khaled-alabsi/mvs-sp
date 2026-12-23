// What every surface of the lighthouse effect shares: noise, the sky (seen itself and mirrored in the black liquid) and the liquid's own
// look. All materials take the same uniform objects, so one mood change reaches every surface.
import * as THREE from "three";

export const BANDS = 32;

export function buildShared() {
  const colour = () => ({value: new THREE.Color()});
  const number = (value = 0) => ({value});

  return {uZenith: colour(), uHorizon: colour(), uGlow: colour(), uKey: colour(), uOther: colour(), uFog: colour(), uMoonColour: colour(), uAuroraColour: colour(),
          uAurora: number(), uCloud: number(), uStars: number(), uMoon: number(), uDawn: number(), uFlash: number(), uThick: number(0.003),
          uNow: number(), uBeat: number(), uBeatAge: number(9), uBeamTurn: number(), uBeam: number(1), uLamp: {value: new THREE.Vector3(0, 33, 0)}, uLampPower: number(1),
          uKeyWay: {value: new THREE.Vector3(-0.7, 0.45, 0.5).normalize()}, uOtherWay: {value: new THREE.Vector3(0.75, 0.25, -0.4).normalize()},
          uMoonWay: {value: new THREE.Vector3(0.25, 0.3, -0.92).normalize()}, uCrack: number(), uCrackFront: number(), uSeen: number(1), uSkyMap: {value: null}, uOil: number(1), uBlack: number(),
          uBands: {value: new Array(BANDS).fill(0)}};
}

export const NOISE = `
  float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float hash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm3(vec3 p) { return noise3(p) * 0.55 + noise3(p * 2.13 + 7.1) * 0.3 + noise3(p * 4.7 + 3.3) * 0.15; }
  // Lines where cells of broken ice meet: 0 on the line
  float crackLine(vec2 p) {
    vec2 cell = floor(p), part = fract(p); float one = 8.0, two = 8.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 beside = vec2(float(x), float(y));
      vec2 spot = beside + vec2(hash1(cell + beside), hash1(cell + beside + 19.7)) - part;
      float away = dot(spot, spot);
      if (away < one) { two = one; one = away; } else if (away < two) two = away;
    }
    return sqrt(two) - sqrt(one);
  }
`;

export const SKY = `
  uniform vec3 uZenith, uHorizon, uGlow, uKey, uOther, uFog, uMoonColour, uAuroraColour, uMoonWay, uKeyWay, uOtherWay, uLamp;
  uniform float uAurora, uCloud, uStars, uMoon, uDawn, uFlash, uThick, uNow, uBeat, uLampPower, uSeen, uBeamTurn, uBeam;
  ${NOISE}
  #ifdef SKY_MAP
    const float uSharp = 0.0;
  #else
    const float uSharp = 1.0;
  #endif
  float billow(vec2 p) {
    float sum = 0.0, part = 0.52;
    vec3 q = vec3(p, uNow * 0.014);
    for (int octave = 0; octave < 5; octave++) {
      sum += part * noise3(q);
      q = q * 2.07 + vec3(3.1, 1.7, 0.0);
      part *= 0.5;
    }
    return sum;
  }
  vec3 skyColour(vec3 way) {
    float up = max(way.y, 0.0);
    vec3 colour = mix(uHorizon, uZenith, pow(up, 0.5));
    colour += uGlow * exp(-abs(way.y) * 11.0) * (0.35 + 0.9 * noise3(vec3(way.xz * 3.0, uNow * 0.02)));
    if (uStars > 0.0) {
      vec3 spot = way * 260.0; vec3 cell = floor(spot);
      float one = hash3(cell);
      float shape = smoothstep(0.55, 0.05, length(fract(spot) - 0.5));
      colour += vec3(0.8, 0.88, 1.0) * step(0.985, one) * shape * (0.3 + 3.5 * pow(fract(one * 91.7), 3.0)) * uStars * smoothstep(0.02, 0.12, way.y) * uSharp;
    }
    if (uAurora > 0.0 && way.y > 0.0) {
      // Curtains of light: a wavy lower hem, thin upright rays fading upward
      vec2 round_ = normalize(way.xz + 1e-5);
      for (int number = 0; number < 2; number++) {
        float late = float(number);
        float hem = 0.09 + late * 0.17 + 0.2 * noise3(vec3(round_ * 1.7 + late * 3.0, uNow * 0.05));
        float high = way.y - hem;
        float ray = 0.25 + 1.3 * pow(noise3(vec3(round_ * 38.0 + noise3(vec3(round_ * 6.0, uNow * 0.11)) * 2.5, uNow * 0.16 + late)), 2.0);
        float shape = high < 0.0 ? exp(high * 70.0) : exp(-high * 6.5);
        float patch_ = smoothstep(0.32, 0.72, noise3(vec3(round_ * 2.6 - late * 5.0, uNow * 0.04)));
        colour += mix(uAuroraColour, vec3(0.45, 0.12, 0.8), smoothstep(0.0, 0.25, high)) * shape * ray * patch_ * uAurora * (0.8 + uBeat * 0.35);
      }
    }
    float near_ = dot(way, uMoonWay);
    if (uMoon > 0.0) {
      float disc = smoothstep(0.99805, 0.99835, near_);
      float face = 0.15 + 1.3 * pow(fbm3(way * 75.0), 1.4);
      colour = mix(colour, uMoonColour * face * 1.25, disc * uMoon);
      colour += uMoonColour * (pow(max(near_, 0.0), 120.0) * 0.22 + pow(max(near_, 0.0), 8.0) * 0.07) * uMoon;
    }
    if (uDawn > 0.0) {
      float sun = max(dot(way, uKeyWay), 0.0);
      colour += vec3(1.0, 0.62, 0.34) * (pow(sun, 14.0) * 0.5 + pow(sun, 700.0) * 6.0) * uDawn;
    }
    if (uCloud > 0.0 && way.y > -0.02) {
      // Heaps of storm cloud over a flat deck: soft billows, dark bellies above, their undersides catching the light from below
      vec2 over = way.xz / (max(way.y, 0.0) + 0.22) * 1.25 + vec2(uNow * 0.022, uNow * 0.008);
      float body = billow(over);
      // The clouds hang together as one broken deck, none stands alone and pale
      float cover = smoothstep(0.30, 0.64, body) * smoothstep(-0.02, 0.09, way.y) * uCloud;
      if (cover > 0.0) {
        // How much cloud lies just toward the zenith: where little, the edge is lit; where much, this is a dark heart
        float above = billow(over * 0.86);
        float under = clamp(0.5 + (body - above) * 3.2, 0.0, 1.0);
        float thick = smoothstep(0.5, 0.82, body);
        vec3 cloud = mix(uZenith * 0.55 + uFog * 0.15, uHorizon * 0.55 + uGlow * 0.18, under * (1.0 - thick * 0.6));
        // The lamp lights the clouds near it from below
        float lampNear = exp(-max(way.y - 0.08, 0.0) * 5.0);
        cloud += vec3(1.0, 0.55, 0.22) * lampNear * under * 0.045 * uLampPower;
        cloud += uKey * under * (1.0 - thick) * pow(max(dot(way, uKeyWay), 0.0), 3.0) * 0.1;
        cloud += uOther * pow(max(dot(way, uOtherWay), 0.0), 7.0) * (1.0 - thick) * 0.18;
        // Lightning burns inside the heaps
        float inner = smoothstep(0.25, 0.95, noise3(vec3(over * 0.7, floor(uNow * 5.0) * 3.7)));
        cloud += vec3(0.78, 0.7, 1.0) * uFlash * inner * (0.3 + thick) * 1.25;
        colour = mix(colour, cloud, cover);
      }
    }
    colour += uKey * pow(max(dot(way, uKeyWay), 0.0), 26.0) * 0.55 + uOther * pow(max(dot(way, uOtherWay), 0.0), 18.0) * 0.4;

    return colour;
  }
  vec3 mist(vec3 colour, vec3 spot, vec3 eye) {
    vec3 way = spot - eye; float far_ = length(way);
    float share = 1.0 - exp(-far_ * uThick);
    vec3 haze = uFog + uGlow * 0.25 * exp(-abs(way.y / max(far_, 1e-3)) * 6.0);
    return mix(colour, haze, clamp(share, 0.0, 1.0));
  }
`;

// The black oil: nearly no colour of its own, a hard mirror of all that is bright, and a skin of oil colours where it turns away from the eye
export const LIQUID = `
  uniform sampler2D uSkyMap;
  uniform float uOil, uBlack;
  float tornShare = 1.0;          // how much of the torn bright openings and streaks a surface takes
  // The sky as the liquid mirrors it: read from the picture of the sky drawn for this moment, with the stars added sharp
  vec3 mirrorSky(vec3 ray) {
    vec2 at = vec2(atan(ray.z, ray.x) / 6.2831853 + 0.5, sqrt(clamp(ray.y, 0.0, 1.0)));
    vec3 colour = textureLod(uSkyMap, at, 0.0).rgb;
    if (uStars > 0.0) {
      vec3 spot = ray * 130.0; vec3 cell = floor(spot);
      float one = hash3(cell);
      colour += vec3(0.8, 0.88, 1.0) * step(0.982, one) * smoothstep(0.55, 0.1, length(fract(spot) - 0.5)) * (0.5 + 4.0 * fract(one * 91.7)) * uStars * tornShare;
    }
    return colour;
  }

  // The tower mirrored as a pale upright shape, so the liquid under it answers it
  vec3 towerMirror(vec3 colour, vec3 spot, vec3 ray) {
    float flat2 = dot(ray.xz, ray.xz);
    if (flat2 < 1e-4) return colour;
    float along = -dot(spot.xz, ray.xz) / flat2;
    if (along <= 0.0) return colour;
    float beside = length(spot.xz + ray.xz * along);
    float high = spot.y + ray.y * along;
    float wide = mix(4.0, 2.4, clamp((high - 6.0) / 24.0, 0.0, 1.0));
    float body = smoothstep(wide + 0.6, wide - 0.6, beside) * step(5.0, high) * step(high, 31.0);
    float rock = smoothstep(11.0, 8.0, beside) * step(-1.0, high) * step(high, 6.0);
    colour = mix(colour, uFog * 0.3, rock * uSeen);
    return mix(colour, uKey * 0.28 + uOther * 0.12 + 0.03, body * uSeen);
  }

  vec3 liquidColour(vec3 spot, vec3 normal_, vec3 eye, float soft) {
    float far_ = length(eye - spot);
    vec3 view = (eye - spot) / far_;
    float facing = clamp(dot(normal_, view), 0.0, 1.0);
    vec3 ray = reflect(-view, normal_);
    if (ray.y < 0.0) ray.y = -ray.y * 0.55;
    ray = normalize(ray + vec3(0.0, 0.004, 0.0));
    vec3 mirrored = towerMirror(mirrorSky(ray), spot, ray);
    // Sharp glints of the two lights and of the sky's brightest side
    float glintOne = pow(max(dot(ray, uKeyWay), 0.0), mix(160.0, 30.0, soft));
    float glintTwo = pow(max(dot(ray, uOtherWay), 0.0), mix(90.0, 20.0, soft));
    mirrored += uKey * glintOne * 3.0 + uOther * glintTwo * 2.0;
    vec3 toLamp = normalize(uLamp - spot);
    float lamp = max(dot(ray, toLamp), 0.0);
    mirrored += vec3(1.0, 0.66, 0.3) * (pow(lamp, mix(500.0, 90.0, soft)) * 7.0 + pow(lamp, 24.0) * 0.16) * uLampPower;
    // Black: little of what is seen straight on, much of what grazes
    float weight = mix(0.07 + 0.72 * pow(1.0 - facing, 3.6), 0.035 + 0.62 * pow(1.0 - facing, 3.4), uBlack);
    // Iron liquid keeps only what is bright: middle tones of the sky sink into black, so no broad tinted floor remains. A whole bright sky
    // is held down too, or the liquid would turn to silver under it
    float bright = dot(mirrored, vec3(0.3, 0.55, 0.15));
    mirrored *= mix(1.0, (smoothstep(0.0, 0.55, bright) * 1.35 + 0.06) / (1.0 + bright * 0.9), uBlack);
    vec3 colour = mirrored * weight * 1.2 + vec3(0.0012, 0.0014, 0.0025);
    // Two long soft lamps of light that every bulge of the liquid draws as a wet streak
    float streak = pow(max(1.0 - abs(ray.y - 0.32) * 3.2, 0.0), 6.0) * smoothstep(0.25, 0.9, dot(ray.xz, vec2(-0.8, 0.6)));
    streak += pow(max(1.0 - abs(ray.y - 0.6) * 4.0, 0.0), 6.0) * smoothstep(0.35, 0.95, dot(ray.xz, vec2(0.7, -0.5))) * 0.7;
    colour += (uOther * 0.6 + uKey * 0.5) * streak * uBlack * tornShare * (1.0 - smoothstep(0.985, 1.0, normal_.y)) * 0.75;
    // High up, torn openings in the sky shine down: what the liquid mirrors when it is seen from above
    float high = smoothstep(0.45, 0.85, ray.y);
    if (high > 0.0) {
      float torn = noise3(ray * 3.2 + noise3(ray * 6.0 + uNow * 0.07) * 1.6);
      colour += mix(uGlow, uOther, noise3(ray * 2.0 + 5.0)) * high * (smoothstep(0.46, 0.76, torn) * 0.7 * tornShare + 0.05) * (1.0 + uBeat * 0.8);
    }
    // The oil colours sit on the edges of what stands up, near the eye, never on the flat sea
    float depth = facing * 2.1 + noise3(spot * 0.16 + uNow * 0.05) * 1.6 + spot.y * 0.09;
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (depth * vec3(1.0, 1.2, 1.45) + vec3(0.0, 0.1, 0.22)));
    float slope = smoothstep(0.03, 0.4, 1.0 - clamp(normal_.y, 0.0, 1.0));
    float rim = smoothstep(0.66, 0.12, facing) * smoothstep(0.0, 0.1, facing) * slope * smoothstep(150.0, 35.0, far_);
    float lit = dot(uHorizon + uGlow + uKey * 0.35 + uOther * 0.2, vec3(0.33));
    colour += film * film * film * rim * (0.05 + lit * 0.3) * (1.0 + uBeat * 0.7) * uOil * (0.3 + 0.7 * tornShare);
    // And lies in a few slow swirls on the near flat liquid
    float swirl = noise3(vec3(spot.xz * 0.07 + noise3(vec3(spot.xz * 0.11, uNow * 0.09)) * 2.4, uNow * 0.05));
    colour += film * film * smoothstep(0.62, 0.72, swirl) * smoothstep(0.84, 0.72, swirl) * smoothstep(75.0, 15.0, far_) * (1.0 - slope) * (0.012 + lit * 0.05);

    return colour;
  }
`;
