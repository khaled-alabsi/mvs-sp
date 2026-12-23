// The black sea: one fine round net of points round a centre the view chooses. Its height plays the song: spikes on a lattice of six
// neighbours, rows, rings and honeycombs, the great whirl of `throat`, ripples from the rock on each beat. The beam presses the spikes down.
import * as THREE from "three";
import {BANDS, LIQUID, SKY} from "./lighthouse-glsl.js";

const ROUND = 640;
const OUT = 440;
const FAR = 760;

export const THROAT = {inner: 34, outer: 150, deep: 165};

// How deep the whirl is at a distance from the rock, 0 at its rim. The camera and the drowned town ask the same as the shader
export function throatHeight(away, share) {
  const inside = Math.min(1, Math.max(0, (away - THROAT.inner) / (THROAT.outer - THROAT.inner)));

  return -THROAT.deep * share * Math.pow(1 - inside, 2.1);
}

const HEIGHT = `
  uniform vec2 uCentre, uEyeFlat;
  uniform float uSpike, uRows, uRings, uHoney, uSize, uSea, uThroat, uSpin, uKick, uEyeLow, uRipple, uStill, uRise, uBeatAge, uBeatNumber;
  uniform float uBands[${BANDS}];
  uniform float uLast;

  // The nearest point of the lattice of six neighbours: its place, and how far this place is from it in shares of half a step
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

  float beamNear(vec2 p) {
    float turn = atan(p.y, p.x) - uBeamTurn;
    turn = atan(sin(turn), cos(turn));
    float away = length(p);
    return exp(-turn * turn * 14.0) * smoothstep(13.0, 22.0, away) * smoothstep(80.0, 48.0, away) * min(uBeam, 1.0);
  }

  float swell(vec2 p) {
    float t = uNow;
    float one = sin(dot(p, vec2(0.11, 0.07)) + t * 1.3) * 0.55 + sin(dot(p, vec2(-0.06, 0.15)) + t * 1.05) * 0.4;
    float two = sin(dot(p, vec2(0.31, -0.19)) + t * 2.1 + one * 2.0) * 0.16 + sin(dot(p, vec2(0.17, 0.39)) - t * 1.7 + one) * 0.12;
    float big = sin(dot(p, vec2(0.024, 0.031)) + t * 0.6) * 1.5;
    return (one + two) * uSea + big * uSea * smoothstep(30.0, 120.0, length(p));
  }

  // The point of the surface above p: moved sideways too, since the spikes of a mound stand out from it on all sides
  vec3 surface(vec2 p) {
    float away = length(p);
    vec2 aside = vec2(0.0);
    // The whirl turns the whole pattern, faster near the middle
    float turn = uThroat * (uSpin + 90.0 / (away + 40.0));
    float c = cos(turn), s = sin(turn);
    vec2 flow = mat2(c, s, -s, c) * p + vec2(0.0, uNow * 0.35);
    float rock = smoothstep(10.0, 17.0, away);
    float near_ = smoothstep(150.0, 55.0, length(p - uCentre));
    float high = swell(flow) * mix(0.35, 1.0, rock) * (1.0 - uStill * 0.93);

    // Where the magnet of the song is, the liquid swells into a mound that bristles: each mound has its own frequency
    vec4 mound = lattice(flow, uSize * 7.0);
    vec2 heart = mat2(c, -s, s, c) * (mound.xy - vec2(0.0, uNow * 0.35));
    float own = hash1(floor(mound.xy * 1.7));
    float voice = bandAt(fract(own * 3.7));
    float awake = smoothstep(0.36, 0.6, noise3(vec3(mound.xy * 0.11, uNow * 0.21)));
    // Round, and gone before the edge of its cell, with calm black liquid round it
    float body = pow(max(1.0 - mound.z * mound.z * 1.25, 0.0), 1.6) * awake;
    float power = (0.35 + voice * 1.25) * (0.72 + uKick * 0.5);
    float free = (1.0 - 0.92 * beamNear(p)) * (1.0 - uEyeLow * smoothstep(13.0, 6.0, length(p - uEyeFlat)));
    float swelling = uSpike * body * power * uSize * 1.3 * rock * near_ * free * (1.0 - uRows * 0.6);
    high += swelling;

    vec4 cell = lattice(flow, uSize);
    vec2 foot = mat2(c, -s, s, c) * (cell.xy - vec2(0.0, uNow * 0.35));
    float one = hash1(floor(cell.xy * 3.1));
    float level = bandAt(fract(one * 0.35 + own * 3.7));
    float grow = (0.015 + min(body * 1.6, 1.0) * power * 1.45) * (0.7 + level * 0.6) * (0.7 + uKick * 0.6) * (0.8 + one * 0.4);
    grow *= 1.0 - 0.9 * beamNear(foot);
    // No spike stands up into a low lens
    grow *= 1.0 - uEyeLow * smoothstep(9.0, 3.0, length(foot - uEyeFlat));
    float row = smoothstep(0.1, 0.8, sin(dot(cell.xy, vec2(0.62, 0.34)) * 1.9 / uSize * 2.6 - uNow * 3.0));
    grow = mix(grow, row * (0.25 + level * 0.9) * (0.7 + uKick * 0.6), uRows);
    float cone = max(1.0 - cell.z * 0.94, 0.0);
    float spike = uSpike * grow * (pow(cone, 3.3) * 1.25 + 0.14 * cone * cone) * uSize * 0.95 * rock * near_;
    high += spike;
    aside = (p - heart) / (uSize * 3.5) * spike * 0.95 * min(body * 2.0, 1.0) * (1.0 - uRows);

    // Rings that run outward, sharp on their crests
    // Never true circles: the rings bulge and break as the liquid answers
    float bulge = noise3(vec3(p * 0.075, uNow * 0.3));
    float wave = 0.5 + 0.5 * cos((away + bulge * 9.0 + sin(atan(p.y, p.x) * 6.0 + uNow * 2.0) * uKick * 1.6 - uRise * 7.0) * 0.95);
    float broken = 0.15 + 1.7 * smoothstep(0.28, 0.7, noise3(vec3(p * 0.045 + 7.0, uNow * 0.45)));
    float clearEye = 1.0 - uEyeLow * smoothstep(9.0, 4.0, length(p - uEyeFlat));
    high += uRings * broken * pow(wave, 5.0) * (0.5 + bandAt(fract(away * 0.021)) * 1.6) * (0.6 + uKick * 0.7) * 1.5 * rock * smoothstep(110.0, 30.0, away) * (1.0 - 0.8 * beamNear(p)) * clearEye;

    // Honeycombs: thin walls on the edges of the cells
    vec2 warp = vec2(noise3(vec3(flow * 0.11, uNow * 0.35)), noise3(vec3(flow * 0.11 + 31.0, uNow * 0.35))) - 0.5;
    vec4 comb = lattice(flow + warp * uSize * 2.2, uSize * 1.6);
    float wall = pow(smoothstep(0.62, 1.0, comb.w), 2.0) * (0.08 + 1.8 * smoothstep(0.32, 0.68, noise3(vec3(flow * 0.05 + 3.0, uNow * 0.3))));
    high += uHoney * wall * (0.35 + bandAt(hash1(floor(comb.xy * 2.3))) * 1.5) * (0.6 + uKick * 0.8) * uSize * 0.75 * rock * near_
            * (1.0 - 0.8 * beamNear(p)) * (1.0 - uEyeLow * smoothstep(10.0, 4.0, length(p - uEyeFlat)));

    // A ring leaves the rock on each beat
    float front = away - 11.0 - uBeatAge * 42.0;
    high += uRipple * uBeat * exp(-front * front * 0.22) * 1.3 * rock * clearEye;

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
  const stretch = 3.1;
  for (let out = 0; out <= OUT; out += 1) {
    const away = FAR * (Math.exp(stretch * (out / OUT)) - 1) / (Math.exp(stretch) - 1);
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
  const own = {uCentre: {value: new THREE.Vector2()}, uEyeFlat: {value: new THREE.Vector2(999, 999)}, uSpike: number(), uRows: number(), uRings: number(), uHoney: number(),
               uSize: number(3.2), uSea: number(0.5), uThroat: number(), uSpin: number(), uKick: number(), uEyeLow: number(), uRipple: number(), uStill: number(), uRise: number(),
               uLast: number(), uBeatNumber: number(), uAcid: number(), uWindow: number(), uClear: number(), uEye: number()};
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, ...own},
    transparent: true,
    vertexShader: `${SKY}
      ${HEIGHT}
      varying vec3 vSpot, vNormal_;
      void main() {
        vec2 p = position.xz + uCentre;
        float away = length(position.xz);
        float fine = max(0.07, away * 0.009);
        vec3 here = surface(p);
        vec3 east = surface(p + vec2(fine, 0.0));
        vec3 north = surface(p + vec2(0.0, fine));
        vec3 way = cross(north - here, east - here);
        vNormal_ = way * inversesqrt(max(dot(way, way), 1e-8));
        vSpot = here;
        gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0);
      }`,
    fragmentShader: `${SKY}
      ${LIQUID}
      uniform float uAcid, uWindow, uClear, uEye, uCrack, uCrackFront, uThroat, uSpin, uStill;
      varying vec3 vSpot, vNormal_;
      void main() {
        vec3 eye = cameraPosition;
        float far_ = length(eye - vSpot);
        vec3 normal_ = normalize(vNormal_);
        // Small shivers of the skin, gone far away
        float fade = smoothstep(120.0, 10.0, far_) * (1.0 - uStill * 0.8);
        vec3 shiver = vec3(noise3(vec3(vSpot.xz * 1.9, uNow * 1.7)) - 0.5, 0.0, noise3(vec3(vSpot.zx * 1.9 + 31.0, uNow * 1.5)) - 0.5);
        normal_ = normalize(normal_ + shiver * 0.075 * fade);
        float away = length(vSpot.xz);
        vec3 colour = liquidColour(vSpot, normal_, eye, smoothstep(60.0, 260.0, far_));

        float turn = atan(vSpot.z, vSpot.x) - uBeamTurn;
        turn = atan(sin(turn), cos(turn));
        float spot_ = exp(-pow(turn * 5.0, 2.0)) * smoothstep(11.0, 22.0, away) * smoothstep(80.0, 36.0, away) * uBeam * (1.0 - uThroat);
        colour += vec3(1.0, 0.66, 0.28) * spot_ * (0.17 + 1.0 * pow(1.0 - clamp(normal_.y, 0.0, 1.0), 1.4)) * uLampPower;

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

        // At the floor of the whirl an eye of light looks up
        if (uEye > 0.0 && away < 60.0) {
          vec2 p = vSpot.xz / 44.0;
          float out_ = length(p);
          float round_ = atan(p.y, p.x);
          float fibre = noise3(vec3(cos(round_) * 26.0, sin(round_) * 26.0, out_ * 4.0 - uNow * 0.7));
          float slit = smoothstep(0.02, -0.02, length(vec2(p.x * (1.9 - uBeat * 0.4), p.y)) - 0.62);
          float iris = smoothstep(1.0, 0.9, out_) * (1.0 - slit);
          vec3 fire = mix(vec3(2.6, 1.6, 0.5), vec3(0.1, 0.9, 1.1), smoothstep(0.25, 0.95, out_));
          float lid = exp(-pow((out_ - 1.05) * 14.0, 2.0)) + exp(-pow((out_ - 1.22) * 22.0, 2.0)) * 0.5;
          colour = mix(colour, fire * (0.18 + pow(fibre, 2.0) * 2.2) * (0.75 + uBeat * 0.6), iris * uEye);
          colour = mix(colour, vec3(0.005), slit * uEye);
          colour += vec3(0.3, 0.9, 1.0) * lid * uEye * 1.4;
        }

        // Deep in the whirl the wall catches the light of the floor, and veins of light wind down it
        if (uThroat > 0.0) {
          float low = smoothstep(-5.0, -150.0, vSpot.y);
          float round_ = atan(vSpot.z, vSpot.x);
          float vein = exp(-pow((fract((round_ * 9.0 + away * 0.11 + uSpin * 7.0) / 6.2832 + noise3(vSpot * 0.04) * 0.5) - 0.5) * 17.0, 2.0));
          colour += mix(vec3(0.1, 0.5, 0.9), vec3(0.1, 1.0, 0.7), low) * vein * uThroat * smoothstep(2.0, -30.0, vSpot.y) * (0.14 + uBeat * 0.35);
          colour += vec3(0.05, 0.22, 0.3) * low * uThroat * pow(1.0 - clamp(dot(normal_, normalize(eye - vSpot)), 0.0, 1.0), 2.0);
          // Foam on the rim and in long streaks winding down, so the shape of the whirl is seen at once
          float spiral = round_ * 5.0 + away * 0.075 + uSpin * 4.0 + noise3(vSpot * 0.07) * 3.0;
          float streak = pow(0.5 + 0.5 * sin(spiral), 6.0) * smoothstep(0.35, 0.75, noise3(vec3(round_ * 9.0, away * 0.35 - uNow * 3.0, 2.0)));
          float inside = clamp((away - 34.0) / 116.0, 0.0, 1.0);
          float torn = fbm3(vec3(cos(round_) * 30.0 - uNow * 2.0, sin(round_) * 30.0, away * 0.09 - uNow * 1.6));
          float brim = exp(-pow((away - 141.0 + (torn - 0.5) * 30.0) * 0.12, 2.0)) * smoothstep(0.35, 0.7, torn);
          colour += (vec3(0.55, 0.9, 0.95) * streak * 0.32 * sin(inside * 3.14159) + vec3(0.6, 0.8, 1.0) * brim * 0.55) * uThroat;
        }

        // Where the liquid meets the rock it is torn into pale foam
        float shore = smoothstep(16.0, 10.5, away) * smoothstep(0.45, 0.75, noise3(vec3(vSpot.xz * 0.8, uNow * 2.0)));
        colour += (uKey * 0.14 + 0.03) * shore * (0.5 + uBeat) * (1.0 - uThroat);

        // The window of the beam, and the clear water of the end: what lies under it is seen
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
