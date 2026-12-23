// The land round the two hands: the sky, the frozen plain, the lake at the wrists whose rings are an equalizer, the range of mountains behind
// the valley whose ridges are the other one, and the thousands of lamps a whole people holds on the slopes.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {buildMassif, buildWood} from "./thunder-scale.js";

export const PEAKS = 56;
export const ARC_MIDDLE = new THREE.Vector3(0, 0, 40);

const NOISE_GLSL = `
  float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.11) * 0.29 + noise2(p * 4.37) * 0.16; }`;

// The light every part of the land takes. One object, so the scene sets it once
export function buildLandLight() {
  const colour = () => ({value: new THREE.Color()});
  return {keyWay: {value: new THREE.Vector3(-0.6, 0.6, 0.5).normalize()}, keyColour: colour(), rimWay: {value: new THREE.Vector3(0.3, 0.25, -0.9).normalize()}, rimColour: colour(),
          skyColour: colour(), fogColour: colour(), fogFar: {value: 700}, flash: colour(), gold: {value: 0}};
}
const LIT_GLSL = `uniform vec3 keyWay, keyColour, rimWay, rimColour, skyColour, fogColour, flash; uniform float fogFar, gold;
  vec3 haze(vec3 colour, vec3 world) {
    float far = length(world - cameraPosition);
    float thick = 1.0 - exp(-pow(far / fogFar, 1.6));
    float low = exp(-max(world.y, 0.0) / 14.0) * smoothstep(60.0, 260.0, far) * 0.5;
    return mix(colour, fogColour, clamp(thick + low, 0.0, 0.96));
  }`;

// The sky: a gradient, stars, the whole Milky Way, the moon or sun, slow cloud banks, and the rift the hands tear open
export function buildSky() {
  const colour = () => ({value: new THREE.Color()});
  const uniforms = {top: colour(), middle: colour(), horizon: colour(), orbColour: colour(), orbWay: {value: new THREE.Vector3(-0.5, 0.4, -0.75).normalize()}, orbSize: {value: 0.028},
                    stars: {value: 0.4}, milky: {value: 0}, cloud: {value: 0.6}, cloudColour: colour(), time: {value: 0}, rift: {value: 0}, riftWay: {value: new THREE.Vector3(0, 0.2, -1).normalize()},
                    flash: colour(), flashWay: {value: new THREE.Vector3(0, 0.3, -1).normalize()}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1600, 48, 32), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `uniform vec3 top, middle, horizon, orbColour, orbWay, cloudColour, flash, flashWay, riftWay; uniform float orbSize, stars, milky, cloud, time, rift;
      varying vec3 vWay; ${NOISE_GLSL}
      float starLayer(vec3 w, float scale, float rare) {
        vec2 p = vec2(atan(w.x, -w.z) * scale, asin(clamp(w.y, -1.0, 1.0)) * scale);
        vec2 i = floor(p), f = fract(p) - 0.5;
        float one = hash2(i);
        if (one < rare) return 0.0;
        vec2 off = vec2(hash2(i + 3.1), hash2(i + 7.7)) - 0.5;
        return smoothstep(0.16, 0.0, length(f - off * 0.6)) * (one - rare) / (1.0 - rare) * (0.75 + 0.25 * sin(time * 3.0 + one * 90.0));
      }
      void main() {
        vec3 w = normalize(vWay);
        float h = clamp(w.y, 0.0, 1.0);
        vec3 colour = mix(horizon, middle, smoothstep(0.0, 0.22, h));
        colour = mix(colour, top, smoothstep(0.18, 0.75, h));
        float dusty = 0.0;
        if (milky > 0.01) {
          // the band runs slantwise across the sky over the hands
          vec3 axis = normalize(vec3(0.62, -0.7, -0.35));
          float off = dot(w, axis);
          vec2 p = vec2(atan(w.x, -w.z) * 3.0, w.y * 6.0);
          float cloudy = fbm2(p * 1.4 + 4.0), lanes = smoothstep(0.42, 0.72, fbm2(p * 2.7 + cloudy));
          float band = exp(-off * off * 16.0);
          dusty = band * (0.35 + cloudy * 1.1) * (1.0 - lanes * 0.7 * exp(-off * off * 120.0));
          colour = mix(colour, colour * 0.35, milky);
          colour += milky * dusty * mix(vec3(0.24, 0.3, 0.62), vec3(1.15, 0.8, 0.7), exp(-off * off * 70.0) * cloudy);
        }
        float night = smoothstep(0.02, 0.2, h);
        colour += vec3(0.8, 0.86, 1.0) * night * (starLayer(w, 90.0, 0.86) * stars + (starLayer(w, 190.0, 0.7 - dusty * 0.2) + starLayer(w, 60.0, 0.93)) * milky * 1.1);
        float away = distance(w, orbWay);
        colour += orbColour * (smoothstep(orbSize, orbSize * 0.9, away) * (0.75 + 0.45 * fbm2(w.xy * 120.0)) + exp(-away * 9.0) * 0.22 + exp(-away * 2.2) * 0.1);
        // banks of cloud that lie over the horizon
        vec2 sky = w.xz / (abs(w.y) + 0.16);
        float bank = smoothstep(0.45, 0.85, fbm2(sky * 1.3 + vec2(time * 0.015, 0.0)) + fbm2(sky * 4.0 - time * 0.02) * 0.3 - 0.1);
        float edge = smoothstep(0.02, 0.1, h) * (1.0 - smoothstep(0.35, 0.8, h));
        vec3 lit = cloudColour * (0.5 + 0.9 * fbm2(sky * 2.6 + 2.0)) + orbColour * exp(-away * 3.0) * 0.35;
        lit += flash * pow(max(dot(w, flashWay), 0.0), 12.0) * 2.0;
        colour = mix(colour, lit, bank * edge * cloud);
        colour += flash * pow(max(dot(w, flashWay), 0.0), 6.0) * 0.14;
        if (rift > 0.001) {
          vec3 right = normalize(cross(riftWay, vec3(0.0, 1.0, 0.0))), up = cross(right, riftWay);
          float front = dot(w, riftWay);
          vec2 p = vec2(dot(w, right), dot(w, up)) / max(front, 0.2);
          // a crooked, leaning tear that runs out of the picture, its two sides unlike: never the outline of a dome or a spire
          float lean = p.x - p.y * 0.22 - (fbm2(vec2(p.y * 2.3, 7.0)) - 0.5) * 0.42;
          float side = step(0.0, lean) * 13.0;
          float torn = fbm2(vec2(p.y * 6.0 + side, time * 0.4)) * 0.3 + fbm2(vec2(p.y * 21.0, 3.0 + side)) * 0.09 - 0.19;
          float wide = rift * 0.62 * (1.0 - smoothstep(0.9, 2.2, abs(p.y))) + 0.0001;
          float inside = (1.0 - smoothstep(wide - 0.015, wide + 0.015, abs(lean) + torn)) * step(0.0, front) * step(0.01, rift);
          float lip = exp(-abs(abs(lean) + torn - wide) * 30.0) * step(0.0, front) * smoothstep(0.0, 0.08, rift);
          // an ocean of light: a low horizon, long waves of gold below it, a sun that pours rays
          float below = -p.y - 0.06;
          vec3 sea = mix(vec3(1.0, 0.56, 0.16), vec3(0.36, 0.12, 0.03), clamp(p.y * 1.8, 0.0, 1.0));
          if (below > 0.0) {
            float deep = 0.14 / (below + 0.02);
            float wave = fbm2(vec2(p.x * deep * 9.0, deep * 7.0 - time * 1.6));
            sea = mix(vec3(0.55, 0.2, 0.03), vec3(1.25, 0.8, 0.3), smoothstep(0.42, 0.72, wave)) + vec3(0.9, 0.7, 0.35) * exp(-abs(p.x) * 14.0) * smoothstep(0.35, 0.8, wave);
          }
          vec2 from = vec2(p.x, p.y - 0.02);
          float turn = atan(from.y, from.x);
          float rays = pow(noise2(vec2(turn * 11.0, time * 0.7)), 2.0) + pow(noise2(vec2(turn * 27.0, -time)), 3.0);
          sea += vec3(1.0, 0.72, 0.3) * (rays * exp(-length(from) * 3.2) * 0.6 + exp(-length(from) * 14.0) * 0.5);
          sea += vec3(0.35, 0.2, 0.09) * smoothstep(0.55, 0.85, fbm2(vec2(p.x * 4.0 + time * 0.1, p.y * 13.0))) * step(below, 0.0);
          colour = mix(colour, sea * 0.78, inside);
          colour += vec3(1.1, 0.72, 0.3) * lip * 0.4 + vec3(0.16, 0.08, 0.02) * rift * exp(-max(abs(lean) - wide, 0.0) * 3.0) * (1.0 - inside) * step(0.0, front);
        }
        if (w.y < 0.0) colour = mix(horizon, horizon * 0.4, clamp(-w.y * 4.0, 0.0, 1.0));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return {mesh, uniforms};
}

// How high the ground stands: flat round the lake and in front, slopes at the sides and behind
export function groundAt(x, z) {
  const side = smooth(75, 215, Math.abs(x + Math.sin(z * 0.03) * 12));
  const back = smooth(45, 190, -z + Math.sin(x * 0.04) * 10);
  const rough = Math.sin(x * 0.071 + z * 0.043) * Math.sin(z * 0.089 - x * 0.031) * 3.5 + Math.sin(x * 0.19 + 2) * Math.sin(z * 0.17) * 1.1;
  return side * 24 + back * 13 - side * back * 7 + rough * Math.max(side, back);
}

export function buildGround(light) {
  const geometry = new THREE.PlaneGeometry(1400, 1400, 420, 420).rotateX(-Math.PI / 2);
  const spot = geometry.attributes.position;
  for (let index = 0; index < spot.count; index += 1) spot.setY(index, groundAt(spot.getX(index), spot.getZ(index)));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {...light},
    vertexShader: "varying vec3 vWorld; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `${LIT_GLSL} varying vec3 vWorld; ${NOISE_GLSL}
      void main() {
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        float drift = fbm2(vWorld.xz * 0.028);
        float fine = fbm2(vWorld.xz * 0.22);
        n = normalize(n + vec3(noise2(vWorld.xz * 0.13) - 0.5, 0.0, noise2(vWorld.xz * 0.13 + 9.0) - 0.5) * 0.5);
        // frozen earth with tongues of snow over it
        vec3 base = mix(vec3(0.075, 0.075, 0.1), vec3(0.42, 0.47, 0.6), smoothstep(0.42, 0.68, drift + (fine - 0.5) * 0.35));
        vec3 colour = base * (skyColour * 0.9 + keyColour * max(dot(n, keyWay), 0.0) * 0.45 + rimColour * pow(max(dot(n, rimWay), 0.0), 2.0) * 0.5 + flash * 0.5);
        colour += gold * vec3(0.3, 0.17, 0.05) * base * 2.0;
        gl_FragColor = vec4(haze(colour, vWorld), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}

// The lake the arms stand in. Rings run out from each wrist, one for each band of sound
export function buildLake(light) {
  const uniforms = {...light, time: {value: 0}, bands: {value: new Float32Array(24)}, feet: {value: [new THREE.Vector2(-47, -3), new THREE.Vector2(47, -3)]}, lamps: {value: 0.4},
                    frozen: {value: 0}, jolt: {value: 0}, joltAge: {value: 9}, burst: {value: [new THREE.Vector4(), new THREE.Vector4()]}, mirror: {value: 0}, strung: {value: 0},
                    horizon: {value: new THREE.Color()}, top: {value: new THREE.Color()}, ringColour: {value: new THREE.Color()}};
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(92, 96).rotateX(-Math.PI / 2).scale(1.15, 1, 0.8), new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: "varying vec3 vWorld; varying vec2 vDisc; void main() { vDisc = position.xz / vec2(105.8, 73.6); vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `${LIT_GLSL} uniform float time, lamps, frozen, jolt, joltAge, mirror, strung, bands[24]; uniform vec2 feet[2]; uniform vec4 burst[2]; uniform vec3 horizon, top, ringColour; varying vec3 vWorld; varying vec2 vDisc; ${NOISE_GLSL}
      void main() {
        vec2 p = vWorld.xz;
        float rings = 0.0, slope = 0.0; vec2 lean = vec2(0.0);
        for (int foot = 0; foot < 2; foot++) {
          vec2 off = p - feet[foot];
          // the rings are bent and broken by the swell
          float far = length(off) + (fbm2(off * 0.085 + time * 0.22) - 0.5) * 4.0;
          float place = (far - 9.0) / 2.5;
          if (place > -1.0 && place < 23.0) {
            int band = int(clamp(floor(place), 0.0, 23.0));
            float level = bands[band];
            float line = smoothstep(0.2, 0.04, abs(fract(place) - 0.5)) * smoothstep(-0.5, 0.5, place);
            rings += line * level * level * (1.0 - place / 30.0);
            lean += off / max(far, 0.1) * cos(place * 6.283) * level * 0.05;
          }
        }
        lean += (vec2(noise2(p * 0.19 + time * 0.3), noise2(p * 0.19 + 7.0 - time * 0.27)) - 0.5) * 0.19;
        lean += (vec2(noise2(p * 0.055 - time * 0.4), noise2(p * 0.055 + 3.0 + time * 0.33)) - 0.5) * 0.06;
        // floes of ice that ride on it, and cracks between them; at the start the whole lake is one sheet
        vec2 cell = p * 0.13 + vec2(fbm2(p * 0.06), fbm2(p * 0.06 + 5.0)) * 1.6;
        vec2 base = floor(cell);
        float first = 9.0, second = 9.0, own = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 at = base + vec2(x, y);
          float away = length(cell - at - vec2(hash2(at), hash2(at + 7.0)));
          if (away < first) { second = first; first = away; own = hash2(at + 3.0); } else second = min(second, away);
        }
        float seam = smoothstep(0.09, 0.02, second - first);
        float floe = max(frozen, step(0.66, own) * smoothstep(0.04, 0.1, second - first));
        rings *= (1.0 - floe) * smoothstep(0.38, 0.72, fbm2(p * 0.07 - time * 0.15) + 0.12);
        rings *= 1.0 + jolt * 2.5;
        rings += jolt * exp(-pow((min(length(p - feet[0]), length(p - feet[1])) - joltAge * 70.0) / 3.0, 2.0)) * 0.9;
        lean *= 1.0 - floe * 0.9;
        vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
        vec3 look = normalize(vWorld - cameraPosition);
        vec3 back = reflect(look, n);
        float high = clamp(back.y, 0.0, 1.0);
        vec3 colour = mix(horizon, top, smoothstep(0.0, 0.6, high)) * (0.35 + 0.55 * pow(1.0 - max(-look.y, 0.0), 3.0));
        colour += keyColour * pow(max(dot(back, keyWay), 0.0), 90.0) * 0.6 + rimColour * pow(max(dot(back, rimWay), 0.0), 40.0) * 0.5 + flash * 0.12;
        colour += ringColour * rings * (0.1 + 0.7 * smoothstep(0.3, 0.8, noise2(p * 0.11 - time * 0.5)));
        // the lamps of the far shore, drawn long in the water
        vec2 row = vec2(p.x * 0.75 + lean.x * 9.0, p.y * 0.12 + lean.y * 2.0);
        float one = hash2(floor(row));
        float glint = step(0.93, one) * smoothstep(0.4, 0.0, abs(fract(row.x) - 0.5)) * smoothstep(0.45, 0.8, noise2(vec2(p.x * 0.6, p.y * 1.3 + time * 2.0)));
        colour += vec3(1.0, 0.55, 0.17) * glint * lamps * 0.7 * smoothstep(0.45, 0.85, length(vDisc));
        float shore = 1.0 - smoothstep(0.86, 1.0, length(vDisc) + (fbm2(p * 0.08) - 0.5) * 0.3);
        float ice = max(floe, smoothstep(0.55, 0.75, fbm2(p * 0.05 + 4.0)) * smoothstep(0.35, 0.8, length(vDisc)));
        vec3 iceColour = vec3(0.3, 0.36, 0.5) * (skyColour + keyColour * 0.2) * (0.55 + 0.75 * fbm2(p * 0.21 + own * 9.0));
        colour = mix(colour, iceColour, ice * 0.75);
        colour += rimColour * seam * (0.05 + jolt * 0.55) * (0.3 + floe);
        // jagged cracks lit from below, spreading from where a hand comes up (x, z, strength, reach)
        for (int number = 0; number < 2; number++) {
          if (burst[number].z < 0.001) continue;
          vec2 off = p - burst[number].xy;
          float away = length(off), reach = burst[number].w * (0.35 + 0.65 * burst[number].z);
          float turn = atan(off.y, off.x) * 1.43 + (fbm2(off * 0.2) - 0.5) * 2.4;
          float ray = smoothstep(0.6, 0.08, abs(fract(turn) - 0.5) * away * 0.7);
          float glow = (ray + seam * 0.9) * smoothstep(reach, reach * 0.4, away) + exp(-away * away / (reach * reach * 0.1)) * 0.55;
          colour += vec3(0.4, 0.75, 1.0) * glow * burst[number].z * 1.3;
        }
        // in a tall picture, the bronze and the strings lie mirrored in the near water
        if (mirror > 0.001) {
          // thin ripples, coarser ones over them
          float broken = 0.12 + smoothstep(0.4, 0.72, noise2(vec2(p.x * 0.16, p.y * 1.25 + time * 1.3))) * (0.5 + 0.9 * noise2(vec2(p.x * 0.7, p.y * 0.3 - time * 0.6)));
          float wave = (noise2(vec2(p.y * 0.3 - time, 3.0)) - 0.5) * 5.0;
          for (int foot = 0; foot < 2; foot++) {
            float along = p.y - feet[foot].y;
            // on the water it runs from the wrist towards the eye, so in the picture it hangs under the hand
            float share = clamp(along / max(cameraPosition.z - feet[foot].y, 1.0), 0.0, 0.85);
            float across = abs(p.x - mix(feet[foot].x, cameraPosition.x, share) + wave * (1.0 - share));
            colour = mix(colour, vec3(0.72, 0.36, 0.1), clamp(smoothstep(8.0, 3.0, across / (1.0 - share * 0.7)) * step(2.0, along) * exp(-along / 130.0) * broken * mirror * 0.72, 0.0, 0.8));
          }
          float string = exp(-abs(p.y - 46.0 + wave * 1.4) * 0.22) + exp(-abs(p.y - 62.0 - wave) * 0.3) * 0.6;
          float between = smoothstep(2.0, -6.0, abs(p.x - (feet[0].x + feet[1].x) * 0.5) - abs(feet[1].x - feet[0].x) * 0.5);
          colour += vec3(0.45, 0.65, 1.0) * string * between * broken * mirror * strung * 0.45;
        }
        gl_FragColor = vec4(haze(colour, vWorld), shore);
      }`,
  }));
  mesh.position.y = 0.35;
  mesh.renderOrder = 1;

  return {mesh, uniforms};
}

// The rock and snow of every mountain. `far` how much of it the haze takes, `fill` a light of its own for one that hangs in the air
export function buildPeakMaterial(light, far = 0, fill = 0) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {...light, far: {value: far}, lit: {value: 0}, fill: {value: fill}},
    vertexShader: `varying vec3 vWorld; varying float vHigh; varying vec3 vOwn;
      void main() { vHigh = position.y; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; vOwn = position * vec3(26.0, 44.0, 26.0); gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `${LIT_GLSL} uniform float far, lit, fill; varying vec3 vWorld, vOwn; varying float vHigh; ${NOISE_GLSL}
      void main() {
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        float grain = fbm2(vOwn.xy * 0.3 + vOwn.z * 0.17);
        n = normalize(n + (vec3(noise2(vOwn.yz * 0.45), noise2(vOwn.zx * 0.45 + 5.0), noise2(vOwn.xy * 0.45 + 9.0)) - 0.5) * 0.7);
        float streak = fbm2(vec2((vOwn.x + vOwn.z) * 0.5, vOwn.y * 0.09));
        // snow lies in wide fields where the slope is gentle and in the gullies; the steep faces stay rock
        float snow = smoothstep(0.46, 0.6, vHigh * 0.45 + abs(n.y) * 0.75 + (streak - 0.5) * 0.9 + (grain - 0.5) * 0.3 - 0.08) * step(0.03, vHigh);
        float strata = noise2(vec2(vOwn.y * 0.55 + noise2(vOwn.xz * 0.2) * 3.0, 3.0));
        vec3 base = mix(vec3(0.05, 0.045, 0.062) * (0.45 + grain + strata * 0.6), vec3(0.5, 0.58, 0.75), snow);
        float key = max(dot(n, keyWay), 0.0);
        vec3 colour = base * (skyColour * (0.55 + 0.45 * n.y) + keyColour * key * 0.6 + flash * 0.55 + fill * (0.5 + keyColour * 0.5));
        float rim = pow(1.0 - abs(dot(n, normalize(cameraPosition - vWorld))), 3.0);
        colour += rimColour * rim * (0.12 + 0.3 * snow) * smoothstep(0.3, 1.0, vHigh);
        // the ridge that sounds is lit from behind at its top
        colour += rimColour * lit * smoothstep(0.62, 1.0, vHigh) * (0.25 + rim);
        colour += gold * vec3(0.35, 0.19, 0.05) * (0.15 + snow * 0.5) * (0.4 + rim * 2.0);
        colour = mix(haze(colour, vWorld), fogColour, far);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
}

// The range in three depths: PEAKS massifs that sound, the even ones near and the odd ones behind them, and a great still range far in the haze
export function buildRange(light, random) {
  const shapes = Array.from({length: 11}, () => buildMassif(random));
  const group = new THREE.Group();
  const peakList = Array.from({length: PEAKS}, (_, number) => {
    const share = number / (PEAKS - 1);
    const isNear = number % 2 === 0;
    const turn = mix(-86, 86, share) * Math.PI / 180 + (random() - 0.5) * 0.07;
    const far = isNear ? 224 + random() * 30 : 312 + random() * 36;
    const mesh = new THREE.Mesh(shapes[number % shapes.length], buildPeakMaterial(light, isNear ? 0 : 0.2));
    const home = new THREE.Vector3(ARC_MIDDLE.x + Math.sin(turn) * far, 2, ARC_MIDDLE.z - Math.cos(turn) * far);
    const wide = isNear ? 13 + random() * 13 : 20 + random() * 17;
    const high = isNear ? 17 + random() ** 2 * 30 : 30 + random() ** 2 * 44;
    const face = -turn + (random() - 0.5) * 0.7 + (random() < 0.5 ? Math.PI : 0);
    mesh.position.copy(home);
    mesh.scale.set(wide, high, wide);
    mesh.rotation.y = face;
    mesh.frustumCulled = false;
    group.add(mesh);
    const corners = mesh.geometry.attributes.position;
    const forest = buildWood(isNear ? 260 : 90, () => {
      for (;;) {
        const index = Math.floor(random() * corners.count);
        const y = corners.getY(index);
        if (y > 0.015 && y < 0.34) {
          const size = 1.1 + random() * 1.3;
          return {x: corners.getX(index), y: y - 0.008, z: corners.getZ(index), size};
        }
      }
    });
    // the trees keep their own shape on a mountain that is stretched
    const matrix = new THREE.Matrix4(), place = new THREE.Vector3(), turned = new THREE.Quaternion(), size = new THREE.Vector3();
    for (let tree = 0; tree < forest.count; tree += 1) {
      forest.getMatrixAt(tree, matrix);
      matrix.decompose(place, turned, size);
      forest.setMatrixAt(tree, matrix.compose(place, turned, size.set(size.x / wide, size.y / high, size.z / wide)));
    }
    mesh.add(forest);
    return {mesh, share, home, wide, high, face, spin: [random() - 0.5, random() - 0.5, random() - 0.5]};
  });
  for (let number = 0; number < 17; number += 1) {
    const turn = mix(-104, 104, (number + random() * 0.8) / 17) * Math.PI / 180;
    const far = 455 + random() * 110;
    const mesh = new THREE.Mesh(shapes[(number * 3 + 1) % shapes.length], buildPeakMaterial(light, 0.46 + random() * 0.14));
    mesh.position.set(ARC_MIDDLE.x + Math.sin(turn) * far, 0, ARC_MIDDLE.z - Math.cos(turn) * far);
    const wide = 50 + random() * 45;
    mesh.scale.set(wide, 40 + random() ** 2 * 95, wide);
    mesh.rotation.y = -turn + (random() - 0.5);
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  return {group, peakList};
}

// The people's lamps: points of light, in villages and along paths on the slopes
export function buildLamps(random, count = 7600) {
  const positions = [], seeds = [];
  const towns = Array.from({length: 60}, () => {
    for (;;) {
      const x = (random() - 0.5) * 420, z = random() * -230 + 100 - 40 * random();
      const off = Math.hypot(x / 112, (z + 3) / 76);
      if (off > 1.02 && Math.hypot(x, z - 40) < 225) return [x, z, 5 + random() * 17];
    }
  });
  while (positions.length < count * 3) {
    const [cx, cz, spread] = towns[Math.floor(random() * towns.length)];
    const far = Math.sqrt(-2 * Math.log(random() + 1e-6)) * spread * 0.55, turn = random() * 6.283;
    const x = cx + Math.cos(turn) * far * 1.6, z = cz + Math.sin(turn) * far * 0.8;
    if (Math.hypot(x / 108, (z + 3) / 74) < 1 || z > 120) continue;
    positions.push(x, groundAt(x, z) + 1.2, z);
    seeds.push(random(), random(), random());
  }
  // and two chains of bearers that come down to the shore in front
  for (let number = 0; number < 520; number += 1) {
    const side = number % 2 ? 1 : -1;
    const share = random();
    const x = side * (mix(34, 130, share) + Math.sin(share * 14) * 9 + (random() - 0.5) * 7), z = mix(76, 40, share) + Math.sin(share * 9 + side) * 8 + (random() - 0.5) * 7;
    positions.push(x, groundAt(x, z) + 1.0, z);
    seeds.push(random(), random(), random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new THREE.Float32BufferAttribute(seeds, 3));
  const uniforms = {time: {value: 0}, beat: {value: 0}, sway: {value: 0}, lift: {value: 0}, shine: {value: 1}, pixels: {value: 600}, wave: {value: -100}, push: {value: 0}, hit: {value: 9}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 seed; uniform float time, beat, sway, lift, shine, pixels, wave, push, hit; varying vec3 vColour; varying float vStem;
      void main() {
        vec3 place = position;
        float swing = sin(beat * 3.14159 + position.x * 0.025 + seed.x * 0.7);
        place.x += swing * sway * 1.3;
        place.y += abs(swing) * sway * 0.35;
        // lifted all at once, each a moment after its neighbour
        float up = clamp(lift * 1.5 - seed.y * 0.5, 0.0, 1.0);
        place.y += up * up * (3.0 - 2.0 * up) * (2.6 + seed.z * 2.2);
        float reached = exp(-pow((length(position.xz) - wave) / 14.0, 2.0));
        place.xz += normalize(position.xz + 0.001) * reached * push * 3.0;
        vec4 seen = viewMatrix * vec4(place, 1.0);
        gl_Position = projectionMatrix * seen;
        float flicker = 0.82 + 0.18 * sin(time * (7.0 + seed.x * 9.0) + seed.y * 30.0);
        vColour = mix(vec3(1.0, 0.36, 0.06), vec3(1.0, 0.72, 0.3), seed.z) * flicker * shine * (0.65 + seed.x * 0.5) * (1.0 + up * 0.7);
        if (seed.x > 0.965) vColour = vec3(0.45, 0.75, 1.0) * shine;
        // a strong blow: a wave runs out from the hands, puts the lamps out, and they come back flaring
        float since = hit - length(position.xz) / 420.0;
        if (since > 0.0 && since < 0.75) vColour *= since < 0.26 ? 0.04 : 1.0 + 1.6 * exp(-(since - 0.26) * 9.0);
        float big = (1.0 + seed.z * 0.9) * (1.0 + up * 0.25) * pixels / -seen.z;
        vStem = up;
        gl_PointSize = clamp(big, 1.3, 13.0);
        vColour *= clamp(big / 1.3, 0.4, 1.0);
      }`,
    fragmentShader: `varying vec3 vColour; varying float vStem;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float away = length(p);
        gl_FragColor = vec4(vColour * (smoothstep(0.5, 0.1, away) * 1.7 + pow(max(1.0 - away, 0.0), 2.0) * 0.55), 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;

  return {points, uniforms};
}

// Soft banks of cloud that hang round the wrists
export function buildPuffs(random, count = 26) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 128});
  const pen = canvas.getContext("2d");
  for (let number = 0; number < 130; number += 1) {
    const turn = random() * 6.283, far = Math.sqrt(random());
    const x = 128 + Math.cos(turn) * far * 80, y = 66 + Math.sin(turn) * far * 24, r = 10 + random() * 30 * (1 - far * 0.6);
    const fill = pen.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, "rgba(255,255,255,0.16)");
    fill.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = fill;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  const group = new THREE.Group();
  const list = Array.from({length: count}, (_, number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map, transparent: true, depthWrite: false, opacity: 0.6}));
    sprite.renderOrder = 3;
    group.add(sprite);
    return {sprite, side: number % 2 ? 1 : -1, turn: random() * 6.283, far: 5 + random() * 11, high: random(), size: 14 + random() * 18, speed: (random() - 0.5) * 0.12};
  });

  return {group, show(t, feet, colour, amount, level = 14, push = 0) {
    for (const {sprite, side, turn, far, high, size, speed} of list) {
      const foot = feet[side < 0 ? 0 : 1];
      const at = turn + t * speed;
      sprite.position.set(foot.x + Math.cos(at) * (far + push * 60), level + high * 9 - 4, foot.z + Math.sin(at) * (far + push * 60) * 0.8);
      sprite.scale.set(size * (1 + push), size * 0.45, 1);
      sprite.material.color.copy(colour);
      sprite.material.opacity = 0.5 * amount;
    }
  }};
}

// The guests, one a view at most: cranes, a small balloon with its flame, a train of lit windows on a long bridge
export function buildGuests(random) {
  const group = new THREE.Group();
  // cranes: a long neck forward (+z), legs behind, two wings that beat
  const craneShape = () => {
    const positions = [], wing = [];
    const tri = (a, b, c, w) => { positions.push(...a, ...b, ...c); wing.push(...w); };
    for (const side of [-1, 1]) {
      tri([0, 0, 0.45], [side * 1.2, 0, 0.3], [0, 0, -0.4], [0, 0.5, 0]);
      tri([side * 1.2, 0, 0.3], [side * 1.25, 0, -0.3], [0, 0, -0.4], [0.5, 0.5, 0]);
      tri([side * 1.2, 0, 0.3], [side * 2.7, 0, -0.45], [side * 1.25, 0, -0.3], [0.5, 1, 0.5]);
      tri([0, 0, 0.8], [side * 0.13, 0, 0.1], [0, 0.16, -0.5], [0, 0, 0]);
      tri([0, 0, -0.5], [side * 0.14, 0, -0.95], [0, 0, -0.7], [0, 0, 0]);
    }
    tri([0, 0.04, 0.6], [0.04, 0.1, 1.5], [-0.04, 0.1, 1.5], [0, 0, 0]);
    tri([0, 0.14, 1.45], [0, 0.08, 1.9], [0, 0, 1.5], [0, 0, 0]);
    tri([0.02, 0, -0.8], [0, 0, -1.8], [-0.02, 0, -0.8], [0, 0, 0]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("wing", new THREE.Float32BufferAttribute(wing, 1));
    return geometry;
  };
  const shape = craneShape();
  const craneColour = {value: new THREE.Color(0xdfe8ff)};
  const cranes = Array.from({length: 11}, (_, number) => {
    const flap = {value: 0};
    const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      uniforms: {flap, colour: craneColour}, side: THREE.DoubleSide,
      vertexShader: `attribute float wing; uniform float flap; varying float vWing;
        void main() { vec3 p = position; p.y += wing * flap * (0.55 + wing * 0.8) - wing * wing * max(-flap, 0.0) * 0.3; vWing = wing; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: "uniform vec3 colour; varying float vWing; void main() { gl_FragColor = vec4(mix(colour, colour * 0.2, smoothstep(0.55, 0.9, vWing)), 1.0); }",
    }));
    mesh.frustumCulled = false;
    mesh.userData = {flap, row: Math.ceil(number / 2), side: number % 2 ? 1 : -1, phase: random() * 6.283};
    group.add(mesh);
    return mesh;
  });
  // the balloon
  const balloon = new THREE.Group();
  const outline = [[0.05, 0], [1.1, 0.7], [2.7, 2.6], [3.5, 4.8], [3.2, 6.6], [2, 7.9], [0.02, 8.4]].map(([x, y]) => new THREE.Vector2(x, y));
  const envelope = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(outline).getPoints(40), 32), new THREE.ShaderMaterial({
    uniforms: {burn: {value: 0.5}},
    vertexShader: "varying vec3 vOwn, vNormal_; void main() { vOwn = position; vNormal_ = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float burn; varying vec3 vOwn, vNormal_;
      void main() {
        float turn = atan(vOwn.z, vOwn.x);
        vec3 cloth = mod(floor(turn * 2.546), 2.0) < 0.5 ? vec3(0.62, 0.12, 0.06) : vec3(0.82, 0.6, 0.24);
        float light = 0.22 + 0.45 * max(dot(vNormal_, normalize(vec3(-0.6, 0.5, 0.6))), 0.0);
        vec3 inner = vec3(1.0, 0.45, 0.1) * burn * smoothstep(7.5, 0.0, vOwn.y) * 0.8;
        gl_FragColor = vec4(cloth * (light + inner), 1.0);
      }`}));
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.8, 10), new THREE.MeshBasicMaterial({color: 0x21140c}));
  basket.position.y = -1.6;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 10), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 1.5, 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
  flame.position.y = -0.45;
  const ropes = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([-0.5, 0.5].flatMap((x) => [new THREE.Vector3(x, -1.2, 0), new THREE.Vector3(x * 2, 0.6, 0)])), new THREE.LineBasicMaterial({color: 0x140c08}));
  balloon.add(envelope, basket, flame, ropes);
  group.add(balloon);
  // the bridge and the train
  const bridge = new THREE.Group();
  const stone = new THREE.MeshBasicMaterial({color: 0x0b0f1a});
  const arch = new THREE.Shape();
  arch.moveTo(-6, 0).lineTo(-4.6, 0).lineTo(-4.6, 6).absarc(0, 6, 4.6, Math.PI, 0, true).lineTo(4.6, 0).lineTo(6, 0).lineTo(6, 13).lineTo(-6, 13).closePath();
  const archShape = new THREE.ExtrudeGeometry(arch, {depth: 2, bevelEnabled: false});
  for (let number = -14; number <= 14; number += 1) {
    const piece = new THREE.Mesh(archShape, stone);
    piece.position.set(number * 12, -1, -93);
    bridge.add(piece);
  }
  group.add(bridge);
  const carWindows = [];
  const glass = new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 1.35, 0.55)});
  const body = new THREE.MeshBasicMaterial({color: 0x141c30});
  const carShape = new THREE.CapsuleGeometry(1.0, 6.2, 4, 10).rotateZ(Math.PI / 2);
  for (let number = 0; number < 11; number += 1) {
    const car = new THREE.Group();
    car.add(new THREE.Mesh(carShape, body));
    for (let pane = 0; pane < 6; pane += 1) {
      const window_ = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.6), glass);
      window_.position.set(-2.8 + pane * 1.12, 0.2, 1.03);
      car.add(window_);
    }
    carWindows.push(car);
    group.add(car);
  }

  return {group,
    // `who` is the guest of this view and `since` how long the view has run; `eye` and `look` place the flyers in it
    show({t, who, since, beat, spot, way}) {
      for (const crane of cranes) {
        crane.visible = who === "cranes";
        if (!crane.visible) continue;
        const {flap, row, side, phase} = crane.userData;
        const along = since * 7 - 22 - row * 4.2;
        crane.position.set(spot.x + way * (along), spot.y + Math.sin(t * 1.3 + phase) * 0.6 + row * 0.35, spot.z + side * row * 3.1 + Math.sin(along * 0.05) * 4);
        crane.rotation.set(0, way * Math.PI / 2, 0);
        crane.scale.setScalar(1.35);
        flap.value = Math.sin(beat * Math.PI + row * 0.7) * 0.9;
      }
      balloon.visible = who === "balloon";
      balloon.position.set(spot.x + way * since * 0.8, spot.y + since * 0.5 + Math.sin(t * 0.7), spot.z);
      balloon.scale.setScalar(1.5);
      flame.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(beat * Math.PI)));
      envelope.material.uniforms.burn.value = 0.4 + 0.6 * Math.abs(Math.sin(beat * Math.PI));
      bridge.visible = who === "train";
      carWindows.forEach((car, number) => {
        car.visible = who === "train";
        car.position.set(way * (since * 17 - 52 - number * 8.6), 13.3, -92);
      });
    },
    tint(colour) { craneColour.value.copy(colour); },
  };
}
