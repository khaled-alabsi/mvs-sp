// The black sea, one fine round net of points round a centre the view chooses. It is iron liquid: swellings of a thick glossy mass, drawn up by
// magnets that travel, meet and join, and out of each swelling grow many close needles, the tallest in the middle, leaning outwards, that melt
// back into one skin before the next beat. The beam of the lamp beats them down and leaves a bare lane. In a storm the sea heaves in hills.
// Seen from above it draws a star, a honeycomb, a whirl or the bars of the music.
import * as THREE from "three";
import {BANDS, LIQUID, SKY} from "./lighthouse-glsl.js";

const ROUND = 680;
const OUT = 440;
const FAR = 760;
const STRETCH = 4.7;

export const MAGNETS = 16;
export const THROAT = {inner: 34, outer: 150, deep: 165};
export const EYE = {x: 0, z: 27, size: 11};
export const PATTERNS = {none: 0, star: 1, honey: 2, whirl: 3, bars: 4};
export const POOL_AWAY = 31;            // where the tilted beam strikes the water

// How deep the whirl is at a distance from the rock, 0 at its rim. The camera and the drowned town ask the same as the shader
export function throatHeight(away, share) {
  const inside = Math.min(1, Math.max(0, (away - THROAT.inner) / (THROAT.outer - THROAT.inner)));

  return -THROAT.deep * share * Math.pow(1 - inside, 2.1);
}

const HEIGHT = `
  uniform vec2 uCentre, uEyeFlat;
  uniform vec4 uMag[${MAGNETS}];
  uniform float uIron, uNeedle, uSize, uSea, uHills, uThroat, uSpin, uKick, uEyeLow, uRipple, uStill, uBeatAge, uLast, uPatternHigh;
  uniform int uPattern;
  uniform float uBands[${BANDS}];
  // Two black hills that stand by the lens, each: place, the turn of its long way, and height
  uniform vec4 uHump[2];
  float ridge = 0.0;          // 1 along the sharp top of a hill, left by the last call of surface()

  // The nearest point of the lattice of six neighbours: its place, how far this place is from it in shares of half a step, and the share to the edge
  vec4 lattice(vec2 p, float step_) {
    vec2 span = vec2(1.0, 1.7320508) * step_;
    vec2 one = mod(p, span) - span * 0.5;
    vec2 two = mod(p - span * 0.5, span) - span * 0.5;
    vec2 away = dot(one, one) < dot(two, two) ? one : two;
    vec2 q = abs(away) / (step_ * 0.5);
    float edge = max(q.x, q.x * 0.5 + q.y * 0.8660254);
    return vec4(p - away, length(away) / (step_ * 0.5), edge);
  }

  float bandAt(float share) {
    float place = clamp(share, 0.0, 1.0) * ${(BANDS - 1).toFixed(1)};
    int low = int(floor(place));
    return mix(uBands[low], uBands[min(low + 1, ${BANDS - 1})], fract(place));
  }

  // 1 where the beam strikes and in the lane it has just swept, which closes behind it
  float beamBare(vec2 p) {
    float behind = uBeamTurn - atan(p.y, p.x);
    behind = atan(sin(behind), cos(behind));
    float away = length(p);
    float lane = behind > 0.0 ? smoothstep(1.5, 0.15, behind) : exp(-behind * behind * 45.0);
    return lane * smoothstep(12.0, 18.0, away) * smoothstep(85.0, 52.0, away) * min(uBeam, 1.0);
  }

  float poolShare(vec2 p) {
    vec2 way = vec2(cos(uBeamTurn), sin(uBeamTurn));
    vec2 from = p - way * ${POOL_AWAY.toFixed(1)};
    return length(vec2(dot(from, way) / 13.0, dot(from, vec2(-way.y, way.x)) / 6.5));
  }

  float swell(vec2 p) {
    float t = uNow;
    float one = sin(dot(p, vec2(0.11, 0.07)) + t * 1.3) * 0.55 + sin(dot(p, vec2(-0.06, 0.15)) + t * 1.05) * 0.4;
    float two = sin(dot(p, vec2(0.31, -0.19)) + t * 2.1 + one * 2.0) * 0.14 + sin(dot(p, vec2(0.17, 0.39)) - t * 1.7 + one) * 0.1;
    return (one + two) * uSea;
  }

  // Black hills of the storm that roll toward the rock, their crests sharp
  float hills(vec2 p) {
    float t = uNow;
    float bend = sin(dot(p, vec2(0.031, -0.043)) + t * 0.7) * 2.2;
    float one = pow(0.5 + 0.5 * sin(dot(p, vec2(0.115, 0.082)) + t * 2.1 + bend), 2.2);
    float two = pow(0.5 + 0.5 * sin(dot(p, vec2(-0.098, 0.151)) + t * 2.6 - bend), 2.6);
    float three = pow(0.5 + 0.5 * sin(dot(p, vec2(0.21, -0.12)) + t * 3.3 + bend * 1.6), 2.0);
    ridge = max(pow(one, 5.0), pow(two, 4.0) * 0.8);
    return (one * 4.2 + two * 3.0 + three * 1.1) * (0.75 + 0.25 * sin(length(p) * 0.09 - t * 2.4));
  }

  // The point of the surface above p, moved sideways too, since needles lean out of their swelling
  vec3 surface(vec2 p) {
    float away = length(p);
    float turn = uThroat * (uSpin + 90.0 / (away + 40.0));
    float c = cos(turn), s = sin(turn);
    vec2 flow = mat2(c, s, -s, c) * p;
    float rock = smoothstep(10.0, 16.0, away);
    float clearEye = 1.0 - uEyeLow * smoothstep(9.0, 3.5, length(p - uEyeFlat));
    float farFromEye = mix(1.0, smoothstep(5.0, 22.0, length(p - uEyeFlat)), uEyeLow);
    float high = swell(flow) * mix(0.35, 1.0, rock) * (1.0 - uStill * 0.93);
    float storm = uHills * smoothstep(12.0, 30.0, away) * farFromEye * smoothstep(330.0, 120.0, away);
    high += storm * hills(p);
    ridge *= min(storm, 1.0);
    for (int number = 0; number < 2; number++) {
      vec4 one = uHump[number];
      if (one.w <= 0.0) continue;
      vec2 from = p - one.xy;
      vec2 long_ = vec2(cos(one.z), sin(one.z));
      vec2 local = vec2(dot(from, long_) / 17.0, dot(from, vec2(-long_.y, long_.x)) / 9.0);
      float rise = max(1.0 - length(local), 0.0);
      // A steep flank up to a sharp crest that rolls
      float crest = one.w * pow(rise, 1.25) * (0.86 + 0.14 * sin(local.x * 6.0 + uNow * 3.0 + float(number) * 2.0));
      high += crest + rise * ((noise3(vec3(p * 0.5, uNow * 1.8)) - 0.5) * 4.2 + (noise3(vec3(p * 1.4, uNow * 2.6)) - 0.5) * 1.3);
      ridge = max(ridge, smoothstep(0.62, 0.95, rise));
    }

    // The magnets: a field and its slope
    float field = 0.0;
    vec2 slope_ = vec2(0.0);
    for (int number = 0; number < ${MAGNETS}; number++) {
      vec4 one = uMag[number];
      vec2 from = flow - one.xy;
      float power = one.w * exp(-dot(from, from) / (one.z * one.z));
      field += power;
      slope_ -= from * (2.0 * power / (one.z * one.z));
    }
    float bare = beamBare(p);
    // The thick mass: a steep rounded rim, then a dome
    float mass = smoothstep(0.16, 0.62, field);
    float body = uIron * (mass * 1.35 + min(field, 2.2) * 1.35 * mass * mass) * rock * (1.0 - 0.72 * bare) * clearEye;
    high += body;

    // The pattern of a view from above
    float drawn = 0.0;
    float round_ = atan(flow.y, flow.x);
    float reach = smoothstep(12.0, 17.0, away) * smoothstep(70.0, 45.0, away);
    if (uPattern == ${PATTERNS.star}) {
      float arm = pow(0.5 + 0.5 * cos(round_ * 7.0 + sin(away * 0.13 - uNow * 1.6) * 1.1), 5.0);
      drawn = arm * smoothstep(72.0, 16.0, away) * (0.5 + bandAt(fract(away * 0.019))) * smoothstep(11.0, 16.0, away);
    } else if (uPattern == ${PATTERNS.honey}) {
      vec2 warp = vec2(noise3(vec3(flow * 0.09, uNow * 0.35)), noise3(vec3(flow * 0.09 + 31.0, uNow * 0.35))) - 0.5;
      vec4 comb = lattice(flow + warp * 9.0, 8.5);
      drawn = pow(smoothstep(0.66, 1.0, comb.w), 2.0) * (0.25 + bandAt(hash1(floor(comb.xy))) * 1.3) * reach * 0.8;
    } else if (uPattern == ${PATTERNS.whirl}) {
      float arm = pow(0.5 + 0.5 * cos(round_ * 4.0 + away * 0.24 - uNow * 5.0), 4.0);
      drawn = arm * reach * (0.45 + bandAt(fract(away * 0.017)) * 1.1);
    } else if (uPattern == ${PATTERNS.bars}) {
      float sector = (round_ / 6.2831853 + 0.5) * 36.0;
      float level = bandAt(abs(fract(sector / 36.0) - 0.5) * 2.0);
      float long_ = 17.0 + level * 38.0;
      drawn = smoothstep(0.5, 0.24, abs(fract(sector) - 0.5)) * smoothstep(12.0, 16.0, away) * smoothstep(long_, long_ - 3.0, away) * 1.1;
    }
    high += drawn * uPatternHigh * (0.75 + uKick * 0.5) * clearEye;

    // Needles out of the swelling, on a lattice that is bent so no row is straight
    vec2 bend = vec2(noise3(vec3(flow * 0.41, 1.3)), noise3(vec3(flow * 0.41, 8.1))) - 0.5;
    vec4 cell = lattice(flow + bend * uSize * 2.3 + slope_ * 1.2, uSize);
    // Two lattices turned against each other, each needle moved off its place and with its own foot and height, so no row is left
    vec2 warped = flow + bend * uSize * 2.3 + slope_ * 1.2;
    float own = hash1(floor(cell.xy * 3.7));
    vec2 shifted = warped - cell.xy - (vec2(hash1(cell.xy * 1.7), hash1(cell.xy * 2.9)) - 0.5) * uSize * 0.34;
    float cone = max(1.0 - length(shifted) / (uSize * 0.5 * (0.66 + own * 0.5)), 0.0);
    mat2 askew = mat2(0.906, 0.423, -0.423, 0.906);
    vec2 other = askew * (flow - bend * uSize * 1.6 + slope_ * 1.2) + vec2(3.1, 1.7);
    vec4 cellB = lattice(other, uSize * 1.47);
    float ownB = hash1(floor(cellB.xy * 3.7) + 7.0);
    vec2 shiftedB = other - cellB.xy - (vec2(hash1(cellB.xy * 2.3), hash1(cellB.xy * 1.3)) - 0.5) * uSize * 0.5;
    float coneB = max(1.0 - length(shiftedB) / (uSize * 0.73 * (0.6 + ownB * 0.55)), 0.0);
    float shape = max((pow(cone, 2.6) + 0.45 * cone * cone) * (0.3 + own * 0.95), (pow(coneB, 2.6) + 0.45 * coneB * coneB) * step(0.35, ownB) * (0.2 + ownB * 1.1));
    // Only the heart of a swelling breaks into needles; its wide foot stays one smooth glossy skin
    float grown = max(smoothstep(0.65, 1.45, field) * uIron, min(drawn, 1.0) * 0.55);
    float middle = min(field, 1.6);
    float needle = uNeedle * grown * (0.22 + middle * middle * 0.5) * uSize * 1.15 * shape * rock * (1.0 - bare) * clearEye;
    high += needle;
    float steep = length(slope_);
    // They lean out of their swelling, most where its flank falls
    vec2 aside = -slope_ / max(steep, 1e-4) * needle * needle * 0.24 * min(steep * 6.0, 1.0);          // by the square of the height, so each tip bends out in a curve

    // Where the beam strikes, the liquid boils and throws a wave off both edges of its lane
    float pool = poolShare(p);
    float alive = min(uBeam, 1.0) * (1.0 - uThroat) * (1.0 - uStill);
    // Smooth in the middle with fine rings running outward, boiling at the edge, and round it needles that lean away from the light
    high += (exp(-pow((pool - 1.0) * 4.0, 2.0)) * (noise3(vec3(p * 1.5, uNow * 9.0)) - 0.3) * 1.5 + sin(pool * 22.0 - uNow * 14.0) * 0.13 * smoothstep(1.0, 0.2, pool)) * alive * clearEye;
    float around = exp(-pow((pool - 1.34) * 4.2, 2.0)) * alive * rock * clearEye;
    float leaning = around * shape * 1.9;
    high += leaning;
    aside = mat2(c, -s, s, c) * aside + normalize(p - vec2(cos(uBeamTurn), sin(uBeamTurn)) * ${POOL_AWAY.toFixed(1)} + 1e-3) * leaning * 0.85;
    float side = uBeamTurn - atan(p.y, p.x);
    side = atan(sin(side), cos(side));
    high += exp(-pow((abs(side) - 0.24) * 13.0, 2.0)) * smoothstep(14.0, 22.0, away) * smoothstep(75.0, 40.0, away) * 1.5 * alive * (0.6 + uKick * 0.8) * clearEye;

    // A ring leaves the rock on each beat
    float front = away - 11.0 - uBeatAge * 42.0;
    high += uRipple * uBeat * exp(-front * front * 0.22) * 1.2 * rock * clearEye;

    // The one small spike of the end
    float last = length(p - vec2(13.5, 19.0));
    high += uLast * pow(max(1.0 - last / 2.3, 0.0), 2.4) * 7.0;

    // The whirl itself, with ridges that wind down into it
    float inside = clamp((away - ${THROAT.inner.toFixed(1)}) / ${(THROAT.outer - THROAT.inner).toFixed(1)}, 0.0, 1.0);
    high -= ${THROAT.deep.toFixed(1)} * uThroat * pow(1.0 - inside, 2.1);
    float wind = atan(p.y, p.x) * 7.0 + away * 0.16 + uSpin * 5.0;
    high += uThroat * sin(wind) * 3.2 * sin(inside * 3.14159) * (0.7 + 0.5 * uKick);

    return vec3(p.x + aside.x, high, p.y + aside.y);
  }
`;

export function buildSea(shared) {
  const spots = new Float32Array((ROUND + 1) * (OUT + 1) * 3);
  for (let out = 0; out <= OUT; out += 1) {
    const away = FAR * (Math.exp(STRETCH * (out / OUT)) - 1) / (Math.exp(STRETCH) - 1);
    for (let round = 0; round <= ROUND; round += 1) {
      const turn = (round / ROUND) * Math.PI * 2;
      spots.set([Math.cos(turn) * away, 0, Math.sin(turn) * away], (out * (ROUND + 1) + round) * 3);
    }
  }
  const order = new Uint32Array(ROUND * OUT * 6);
  let place = 0;
  for (let out = 0; out < OUT; out += 1) {
    for (let round = 0; round < ROUND; round += 1) {
      const here = out * (ROUND + 1) + round;
      const next = here + ROUND + 1;
      order.set([here, here + 1, next, here + 1, next + 1, next], place);
      place += 6;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  geometry.setIndex(new THREE.BufferAttribute(order, 1));

  const number = (value = 0) => ({value});
  const own = {uCentre: {value: new THREE.Vector2()}, uEyeFlat: {value: new THREE.Vector2(999, 999)},
               uMag: {value: Array.from({length: MAGNETS}, () => new THREE.Vector4(0, 0, 1, 0))}, uIron: number(), uNeedle: number(), uSize: number(1.5), uSea: number(0.5),
               uHills: number(), uThroat: number(), uSpin: number(), uKick: number(), uEyeLow: number(), uRipple: number(), uStill: number(), uLast: number(),
               uPattern: number(), uPatternHigh: number(), uAcid: number(), uWindow: number(), uClear: number(), uEye: number(),
               uHump: {value: [new THREE.Vector4(), new THREE.Vector4()]}};
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, ...own},
    transparent: true,
    vertexShader: `${SKY}
      ${HEIGHT}
      varying vec3 vSpot, vNormal_; varying float vRidge;
      void main() {
        vec2 p = position.xz + uCentre;
        float away = length(position.xz);
        float fine = max(0.06, (away + 5.0) * 0.011);
        vec3 here = surface(p);
        vRidge = ridge;
        vec3 east = surface(p + vec2(fine, 0.0));
        vec3 north = surface(p + vec2(0.0, fine));
        vec3 way = cross(north - here, east - here);
        vNormal_ = way * inversesqrt(max(dot(way, way), 1e-10));
        vSpot = here;
        gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0);
      }`,
    fragmentShader: `${SKY}
      ${LIQUID}
      uniform float uAcid, uWindow, uClear, uEye, uCrack, uCrackFront, uThroat, uSpin, uStill, uHills;
      varying vec3 vSpot, vNormal_; varying float vRidge;
      void main() {
        vec3 eye = cameraPosition;
        float far_ = length(eye - vSpot);
        vec3 normal_ = normalize(vNormal_);
        // Small shivers of the skin, gone far away
        float fade = smoothstep(120.0, 10.0, far_) * (1.0 - uStill * 0.8);
        vec3 shiver = vec3(noise3(vec3(vSpot.xz * 1.9, uNow * 1.7)) - 0.5, 0.0, noise3(vec3(vSpot.zx * 1.9 + 31.0, uNow * 1.5)) - 0.5);
        normal_ = normalize(normal_ + shiver * (0.035 + uHills * 0.012) * fade);
        float away = length(vSpot.xz);
        // On the hills of the storm the sky runs softly over black, with no torn patches; only the ridges are bright
        tornShare = 1.0 - clamp(max(uHills, vRidge), 0.0, 1.0) * 0.93;
        vec3 colour = liquidColour(vSpot, normal_, eye, max(smoothstep(60.0, 260.0, far_), min(uHills, 1.0) * 0.7));
        colour += (uKey * 0.34 + uOther * 0.22 + uGlow * 0.2 + 0.03) * pow(vRidge, 3.0) * (0.55 + 0.45 * noise3(vec3(vSpot.xz * 0.35, uNow * 1.3))) * (1.0 + uFlash);
        // Lightning lights the whole water
        colour += vec3(0.3, 0.36, 0.6) * uFlash * (0.05 + pow(1.0 - clamp(normal_.y, 0.0, 1.0), 0.8) * 0.3);

        // The pool of the beam: a hard bright ground where it strikes, white at the boil
        float behind = uBeamTurn - atan(vSpot.z, vSpot.x);
        behind = atan(sin(behind), cos(behind));
        vec2 way = vec2(cos(uBeamTurn), sin(uBeamTurn));
        vec2 from = vSpot.xz - way * ${POOL_AWAY.toFixed(1)};
        float pool = length(vec2(dot(from, way) / 13.0, dot(from, vec2(-way.y, way.x)) / 6.5));
        float lit = smoothstep(1.3, 0.8, pool) * min(uBeam, 1.2) * (1.0 - uThroat) * (1.0 - uStill);
        float steep = pow(1.0 - clamp(normal_.y, 0.0, 1.0), 0.9);
        // The lamp's warm light on the liquid, which stays liquid in it: it shines on every flank and ring and boils white at the edge
        float glint = pow(max(dot(reflect(normalize(vSpot - eye), normal_), normalize(uLamp - vSpot)), 0.0), 20.0);
        float boil = exp(-pow((pool - 1.0) * 5.0, 2.0)) * smoothstep(0.55, 0.85, noise3(vec3(vSpot.xz * 2.4, uNow * 8.0)));
        colour *= 1.0 + lit * 0.8;
        colour += (vec3(1.0, 0.52, 0.14) * (0.035 + steep * 0.55 + glint * 1.5 + exp(-pool * pool * 2.2) * 0.34) + vec3(1.0, 0.78, 0.46) * boil * 0.7) * lit * uLampPower;
        float glow_ = exp(-pool * pool * 0.45) * uBeam * (1.0 - uThroat) * (1.0 - uStill);
        colour += vec3(1.0, 0.72, 0.42) * glow_ * (0.012 + steep * 0.2) * uLampPower;

        // The synth of the intro draws slow lines of light through the liquid
        if (uAcid > 0.0) {
          vec2 p = vSpot.xz * 0.04;
          float flow = noise3(vec3(p, uNow * 0.09)) * 3.0 + noise3(vec3(p * 2.3, uNow * 0.13 + 4.0));
          float line = exp(-pow((fract(flow * 1.6) - 0.5) * 26.0, 2.0));
          float run = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(away * 0.25 - uNow * 4.0 + flow * 6.0), 3.0);
          vec3 tone = mix(vec3(0.05, 1.0, 0.72), vec3(0.62, 0.2, 1.0), smoothstep(0.35, 0.65, noise3(vec3(p * 0.7, 9.0))));
          colour += tone * line * run * uAcid * smoothstep(110.0, 30.0, away) * smoothstep(10.0, 16.0, away);
        }

        // Cracks of light through all the water, as through ice
        if (uCrack > 0.0) {
          vec2 bent = vSpot.xz + vec2(noise3(vec3(vSpot.xz * 0.12, 1.0)), noise3(vec3(vSpot.xz * 0.12, 8.0))) * 5.0;
          float wide = exp(-crackLine(bent * 0.055) * 17.0);
          float thin = exp(-crackLine(bent * 0.21) * 16.0) * smoothstep(240.0, 40.0, far_);
          float reached = smoothstep(uCrackFront + 8.0, uCrackFront - 8.0, away);
          float head = exp(-pow((away - uCrackFront) * 0.09, 2.0));
          float deep = 0.5 + 0.5 * noise3(vec3(vSpot.xz * 0.07, uNow * 1.4));
          float level_ = smoothstep(4.0, 0.5, vSpot.y) * 0.85 + 0.15;
          colour += (vec3(1.0, 0.58, 0.2) * (wide * wide * 1.3 + thin * 0.35) + vec3(0.9, 0.3, 0.08) * deep * 0.035) * uCrack * reached * level_ * (0.6 + uBeat * 0.8);
          colour += vec3(1.0, 0.8, 0.5) * head * wide * uCrack * 1.4;
        }

        // At the floor of the whirl one great wet eye looks up, and its pupil finds the lens
        if (uEye > 0.0) {
          vec2 p = (vSpot.xz - vec2(${EYE.x.toFixed(1)}, ${EYE.z.toFixed(1)})) / ${EYE.size.toFixed(1)};
          float out_ = length(p * vec2(0.82, 1.0));
          if (out_ < 1.7) {
            vec2 look = eye.xz - vec2(${EYE.x.toFixed(1)}, ${EYE.z.toFixed(1)});
            vec2 gaze = look / max(length(look), 1.0) * min(length(look) / 90.0, 0.42);
            vec2 q = p - gaze * 0.6;
            float round_ = atan(q.y, q.x);
            float fibre = noise3(vec3(cos(round_) * 22.0, sin(round_) * 22.0, length(q) * 5.0 - uNow * 0.5));
            vec3 ball = vec3(0.32, 0.42, 0.45) * (0.35 + 0.5 * noise3(vec3(p * 5.0, 3.0))) * smoothstep(1.3, 0.5, out_);
            float iris = smoothstep(0.66, 0.6, length(q));
            vec3 fire = mix(vec3(2.4, 1.3, 0.3), vec3(0.05, 0.75, 0.95), smoothstep(0.2, 0.6, length(q)));
            ball = mix(ball, fire * (0.15 + pow(fibre, 2.0) * 2.4) * (0.8 + uBeat * 0.5), iris);
            ball *= 1.0 - smoothstep(0.6, 0.66, length(q)) * smoothstep(0.73, 0.66, length(q)) * 0.85;
            ball = mix(ball, vec3(0.002), smoothstep(0.02, -0.02, length(q * vec2(1.5 - uBeat * 0.3, 1.0)) - 0.3));
            // Wet: two hard highlights and a rim of the sky
            ball += vec3(3.5) * smoothstep(0.13, 0.07, length((p - vec2(-0.34, -0.3)) * vec2(1.0, 1.5)));
            ball += vec3(1.6) * smoothstep(0.07, 0.03, length(p - vec2(0.36, 0.27)));
            float lid = smoothstep(1.28, 1.08, out_);
            colour = mix(colour, ball, lid * uEye);
            colour += vec3(0.25, 0.8, 0.95) * exp(-pow((out_ - 1.36) * 11.0, 2.0)) * uEye * 0.9;
          }
        }

        // Deep in the whirl water streams down the wall, and its rim is torn
        if (uThroat > 0.0) {
          float low = smoothstep(-5.0, -150.0, vSpot.y);
          float round_ = atan(vSpot.z, vSpot.x);
          float stream = smoothstep(0.55, 0.85, noise3(vec3(cos(round_) * 46.0, sin(round_) * 46.0, away * 0.07 + uNow * 3.2)));
          colour += mix(vec3(0.2, 0.55, 0.7), vec3(0.1, 0.75, 0.55), low) * stream * uThroat * smoothstep(2.0, -20.0, vSpot.y) * (0.22 + uBeat * 0.25);
          colour += vec3(0.07, 0.2, 0.3) * low * uThroat * pow(1.0 - clamp(dot(normal_, normalize(eye - vSpot)), 0.0, 1.0), 2.0);
          float torn = fbm3(vec3(cos(round_) * 30.0 - uNow * 2.0, sin(round_) * 30.0, away * 0.09 - uNow * 1.6));
          float brim = exp(-pow((away - 141.0 + (torn - 0.5) * 30.0) * 0.12, 2.0)) * smoothstep(0.35, 0.7, torn);
          colour += vec3(0.6, 0.8, 1.0) * brim * 0.7 * uThroat;
        }

        // Where the liquid meets the rock it is torn into pale foam
        float shore = smoothstep(16.0, 10.5, away) * smoothstep(0.45, 0.75, noise3(vec3(vSpot.xz * 0.8, uNow * 2.0)));
        colour += (uKey * 0.14 + 0.03) * shore * (0.5 + uBeat) * (1.0 - uThroat);

        // The window of the beam, and the clear water of the end: what lies under it is seen
        float turn = atan(vSpot.z, vSpot.x) - uBeamTurn;
        turn = atan(sin(turn), cos(turn));
        float window_ = uWindow * exp(-pow(turn * 1.5, 4.0)) * smoothstep(12.0, 17.0, away) * smoothstep(100.0, 60.0, away);
        float clear = max(window_, uClear * smoothstep(150.0, 60.0, away) * smoothstep(8.0, 14.0, away));
        float facing = clamp(dot(normal_, normalize(eye - vSpot)), 0.0, 1.0);
        // What stands up out of the water stays solid
        float solid = smoothstep(0.7, 1.8, vSpot.y) * (1.0 - window_);
        float alpha = 1.0 - clear * (1.0 - solid) * mix(0.72 + 0.22 * facing, 0.16 + 0.34 * facing, uClear);
        colour *= 1.0 - window_ * 0.6;
        colour = mix(colour, colour * 0.6 + vec3(0.01, 0.17, 0.22), clear * uClear * (1.0 - solid) * (0.35 + 0.5 * facing)) + vec3(0.02, 0.12, 0.15) * window_;

        gl_FragColor = vec4(mist(colour, vSpot, eye), alpha);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.own = own;

  return mesh;
}
