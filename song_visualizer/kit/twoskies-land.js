// The two lands of `twoskies`, one under the other: their shapes, what covers them, the water that mirrors the other land,
// the sky between them, its clouds and the sixty-four towers of rock that grow from both toward each other.
import * as THREE from "three";
import {GLSL_NOISE} from "./twoskies-noise.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

export const BIOME = {desert: 0, grass: 1, sea: 2, snow: 3, wood: 4, city: 5};
export const MOST_SHADES = 48;
export const RIDGE_X = 150;    // the crest the herd leaps from
const TAU = Math.PI * 2;

const lattice = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const u = (x - i) * (x - i) * (3 - 2 * (x - i)), v = (y - j) * (y - j) * (3 - 2 * (y - j));
  return mix(mix(lattice(i, j), lattice(i + 1, j), u), mix(lattice(i, j + 1), lattice(i + 1, j + 1), u), v);
}
export const fbm2 = (x, y) => noise2(x, y) * 0.57 + noise2(x * 2.17 + 3, y * 2.17) * 0.29 + noise2(x * 4.6, y * 4.6 + 9) * 0.14;

// each land's height over its own ground level, along its own up
export function lowHeight(x, z) {
  const side = smooth(22, 130, Math.abs(z)), far = smooth(260, 900, Math.hypot(x, z));
  // the crest of the leap; far off to the side it sinks away
  const ridge = 7 * Math.exp(-(((x - RIDGE_X - 1) / (x < RIDGE_X + 1 ? 24 : 9)) ** 2)) * (1 - side * 0.6);
  return (fbm2(x * 0.011, z * 0.011) - 0.42) * 26 * side + (fbm2(x * 0.0028 + 7, z * 0.0028) - 0.35) * 120 * far + (fbm2(x * 0.06, z * 0.06) - 0.5) * 0.5 + ridge;
}

export const riverOf = (x) => -62 + Math.sin(x * 0.011) * 45 + Math.sin(x * 0.029 + 1) * 14;
export function upHeight(x, z) {
  // the track's edge winds, so it never shows as a ruled line
  const side = smooth(16, 90, Math.abs(z) + (fbm2(x * 0.045, z * 0.045) - 0.5) * 34), far = smooth(200, 800, Math.hypot(x, z));
  // the river keeps off the herd's track
  const river = Math.max(Math.exp(-(((z - riverOf(x)) / 23) ** 4)) * smooth(17, 34, Math.abs(z)), Math.exp(-(((z - 120 - Math.sin(x * 0.017) * 40) / 12) ** 4)));
  const ridge = (1 - Math.abs(noise2(x * 0.012 + 3, z * 0.012) - 0.5) * 2) ** 3;
  const hills = ((fbm2(x * 0.009 + 31, z * 0.009) - 0.42) * 80 + ridge * 26) * side + (fbm2(x * 0.0032, z * 0.0032 + 5) - 0.35) * 130 * far;
  return hills * (1 - river * 0.9) - river * 9 + (fbm2(x * 0.05 + 3, z * 0.05) - 0.5) * 0.7;
}

export function buildShared() {
  const colour = (value) => ({value: new THREE.Color(value)});
  return {uTime: {value: 0}, uKick: {value: 0}, uSunDir: {value: new THREE.Vector3(-0.6, 0.16, 0.5).normalize()},
    uSunCol: colour(0xffc890), uSkyCol: colour(0x6f8494), uLandCol: colour(0x5a3020), uUpCol: colour(0x39452c), uHazeCol: colour(0xc89c7c), uGlowCol: colour(0xffb070),
    uCloudCol: colour(0xb8a49c), uHaze: {value: 0.0007}, uH: {value: 240}, uLowBiome: {value: new THREE.Vector3(0, 0, 0)}, uUpBiome: {value: new THREE.Vector3(1, 1, 0)},
    uShade: {value: Array.from({length: MOST_SHADES}, () => new THREE.Vector4(0, 0, 1e4, 0))}, uShadeSide: {value: new Float32Array(MOST_SHADES)}, uShades: {value: 0},
    uRing: {value: new THREE.Vector4(0, 0, 45, 0)}, uRingSide: {value: new THREE.Vector2(0, 0)}, uShadow: {value: new THREE.Vector2(0, 0)},
    uPlain: {value: 0}};    // 1 where the land must stay without boulders and other single shapes, behind a picture of the herds
  // uRing: how far bent, how far a ball, radius, middle along x; uRingSide: which land is bent (1, -1 or none) and its middle along z
}

export const SKY_GLSL = `
  uniform vec3 uSunDir, uSunCol, uSkyCol, uLandCol, uUpCol, uHazeCol, uGlowCol, uCloudCol;
  uniform float uHaze, uTime, uKick, uH;
  vec3 skyOf(vec3 d) {
    vec3 sun = normalize(uSunDir);
    float toward = max(dot(d, sun), 0.0);
    float band = exp(-abs(d.y - 0.02) * 9.0);
    vec3 colour = mix(uSkyCol, uHazeCol, band);
    colour = mix(colour, uGlowCol, band * pow(max(dot(normalize(d.xz + 1e-5), normalize(sun.xz)), 0.0), 4.0) * 0.75);
    float cloud = smoothstep(0.42, 0.75, fbm(vec3(atan(d.z, d.x) * 3.0 + uTime * 0.008, d.y * 26.0, d.x * 2.0)));
    colour = mix(colour, mix(uCloudCol, uGlowCol, pow(toward, 3.0)), cloud * band * 0.55);
    colour += uGlowCol * pow(toward, 80.0) * 0.45 + uSunCol * pow(toward, 1400.0) * 1.6 + uSunCol * smoothstep(0.99955, 0.99975, dot(d, sun)) * 2.0;
    return colour;
  }
  vec3 hazed(vec3 colour, vec3 at) {
    vec3 way = at - cameraPosition; float d = length(way);
    vec3 haze = mix(uHazeCol, uGlowCol, pow(max(dot(way / max(d, 0.01), normalize(uSunDir)), 0.0), 5.0) * 0.6);
    return mix(colour, haze, 1.0 - exp(-max(d - 60.0, 0.0) * uHaze));
  }`;

// the ground of each biome, seen at `p` (its own frame: y up from its own ground)
export const GROUND_GLSL = `
  vec3 groundOf(int b, vec3 p, float steep, float dist) {
    float big = fbm(p * 0.018), mid = fbm(p * 0.11 + 5.0), fine = noise(p * 2.3), near_ = 1.0 - smoothstep(25.0, 90.0, dist);
    float strata = noise(vec3(p.y * 0.55 + mid * 2.0, 3.0, 1.0)) * 0.65 + noise(vec3(p.y * 2.4 + big * 3.0, 7.0, 2.0)) * 0.35;
    vec3 c;
    if (b == 0) {          // red desert: sand, hardpan, banded rock on the slopes
      c = mix(vec3(0.33, 0.135, 0.062), vec3(0.45, 0.235, 0.11), smoothstep(0.3, 0.7, big));
      c = mix(c, vec3(0.21, 0.08, 0.045), smoothstep(0.55, 0.75, mid) * 0.7);
      // far off: patches of dark scrub, so the land overhead reads as a land
      c = mix(c, vec3(0.09, 0.07, 0.035), smoothstep(0.6, 0.7, fbm(p * 0.07 + 4.0)) * (1.0 - near_) * 0.8);
      c *= 1.0 + (fine - 0.5) * 0.4 * near_ + (noise(p * 17.0) - 0.5) * 0.35 * near_;
      // rock shows its bands only where it is truly steep; on gentle ground they swirl like marbled cloth
      c = mix(c, mix(vec3(0.19, 0.06, 0.038), vec3(0.45, 0.21, 0.12), strata), smoothstep(0.3, 0.55, steep));
    } else if (b == 1) {   // a sea of grass: olive and sage in long waves of wind
      float wind = noise(vec3(p.x * 0.05 - uTime * 0.6, p.z * 0.09, 0.0));
      c = mix(vec3(0.022, 0.058, 0.026), vec3(0.15, 0.19, 0.08), smoothstep(0.36, 0.66, big));
      c = mix(c, vec3(0.3, 0.25, 0.12), smoothstep(0.56, 0.7, mid) * 0.75);
      c = mix(c, vec3(0.02, 0.045, 0.03), smoothstep(0.58, 0.68, fbm(p * 0.035 + 11.0)) * (1.0 - near_));
      c *= 0.82 + wind * 0.4 + (fine - 0.5) * 0.5 * near_ + (noise(vec3(p.x * 14.0, p.y, p.z * 14.0)) - 0.5) * 0.5 * near_;
      c = mix(c, mix(vec3(0.08, 0.075, 0.062), vec3(0.2, 0.185, 0.15), strata), smoothstep(0.22, 0.45, steep));
    } else if (b == 3) {   // snow, blown into ripples, dark rock where it is steep
      c = mix(vec3(0.24, 0.31, 0.45), vec3(0.46, 0.47, 0.52), smoothstep(0.35, 0.65, mid));
      c *= 0.82 + 0.36 * smoothstep(0.3, 0.7, big);
      c *= 0.94 + noise(vec3(p.x * 0.5, p.y, p.z * 2.2)) * 0.12 * near_ + (noise(p * 24.0) - 0.5) * 0.14 * near_;
      c = mix(c, mix(vec3(0.05, 0.06, 0.08), vec3(0.14, 0.15, 0.18), strata), smoothstep(0.16, 0.4, steep + (fine - 0.5) * 0.15));
    } else if (b == 4) {   // the floor of an autumn wood: fallen leaves over earth and moss
      c = mix(vec3(0.09, 0.055, 0.028), vec3(0.2, 0.11, 0.035), smoothstep(0.35, 0.7, big));
      // drifts of fallen leaves, small and unlike each other
      float leaf = smoothstep(0.52, 0.72, noise(p * 13.0 + noise(p * 3.0) * 4.0)) * smoothstep(0.35, 0.65, noise(p * 0.45));
      c = mix(c, mix(vec3(0.26, 0.09, 0.03), vec3(0.34, 0.21, 0.05), noise(p * 2.7)), leaf * 0.6 * (1.0 - smoothstep(10.0, 30.0, dist)));
      c = mix(c, vec3(0.1, 0.1, 0.04), smoothstep(0.55, 0.75, mid));
      c *= 0.85 + fine * 0.3 + (noise(p * 31.0) - 0.5) * 0.4 * near_;
    } else if (b == 5) {   // the ground between the roofs: dark paving and gardens
      c = mix(vec3(0.075, 0.07, 0.085), vec3(0.16, 0.135, 0.14), noise(p * 1.7));
      c = mix(c, vec3(0.085, 0.1, 0.06), smoothstep(0.55, 0.7, mid));
    } else c = vec3(0.02, 0.07, 0.085);
    return c;
  }`;

// the land's mesh: rings about a middle that grow wider outward
const DISC = {rings: 300, round: 420, reach: 3200, middle: 40, spread: 5.2};
const ringFar = (r) => (Math.exp((r / DISC.rings) * DISC.spread) - 1) / (Math.exp(DISC.spread) - 1) * DISC.reach;
const corner = (r, k) => [DISC.middle + Math.cos((k / DISC.round) * TAU) * ringFar(r), Math.sin((k / DISC.round) * TAU) * ringFar(r)];

// the height of the drawn surface at (x, z): the flat triangle of the mesh that covers the spot, not the smooth height it was
// made from, so that what stands on a land stands on what is seen
export function surfaceAt(height, x, z) {
  const far = Math.hypot(x - DISC.middle, z);
  const r = Math.floor(Math.log(far / DISC.reach * (Math.exp(DISC.spread) - 1) + 1) / DISC.spread * DISC.rings);
  const k = Math.floor(((Math.atan2(z, x - DISC.middle) + TAU) % TAU) / TAU * DISC.round);
  const a = corner(r, k), b = corner(r, k + 1), c = corner(r + 1, k), d = corner(r + 1, k + 1);
  for (const [one, two, three] of [[a, b, c], [c, b, d]]) {
    const det = (two[1] - three[1]) * (one[0] - three[0]) + (three[0] - two[0]) * (one[1] - three[1]);
    const u = ((two[1] - three[1]) * (x - three[0]) + (three[0] - two[0]) * (z - three[1])) / det;
    const v = ((three[1] - one[1]) * (x - three[0]) + (one[0] - three[0]) * (z - three[1])) / det;
    if (det !== 0 && u >= -0.02 && v >= -0.02 && u + v <= 1.02) return u * height(...one) + v * height(...two) + (1 - u - v) * height(...three);
  }
  return height(x, z);
}

// things one can name on a land seen from far off, each with its shadow on the side away from the sun: boulders, tree tops,
// the crests of dunes and dry river beds. Edges are as sharp as a pixel allows
const SHAPES_GLSL = `
  vec3 dotted(vec3 c, vec2 p, float cell, float odds, vec3 tone, vec2 away) {
    vec2 i = floor(p / cell), f = p / cell - i - 0.5;
    float one = hash(vec3(i, 7.0));
    if (one > odds) return c;
    f -= (vec2(hash(vec3(i, 1.0)), hash(vec3(i, 2.0))) - 0.5) * 0.34;
    float r = 0.14 + hash(vec3(i, 3.0)) * 0.16;
    float edge = fwidth(p.x / cell) + fwidth(p.y / cell) + 0.01;
    float lumpy = (noise(vec3(p * 9.0 / cell, 1.0)) - 0.5) * 0.09;
    float shadow = 1.0 - smoothstep(-edge, edge, length((f - away * r * 0.9) * vec2(1.0, 1.0)) - r * 1.05 + lumpy);
    float body = 1.0 - smoothstep(-edge, edge, length(f) - r + lumpy);
    float lit = clamp(0.75 - dot(f, away) / r * 0.65, 0.2, 1.4);
    c = mix(c, c * 0.3, shadow);
    return mix(c, tone * lit * (0.8 + noise(vec3(p * 22.0 / cell, 2.0)) * 0.4), body);
  }
  vec3 shaped(vec3 c, int b, vec3 p, vec2 away, float far) {
    vec2 q = p.xz;
    vec3 was = c;
    if (b == 0) {
      // dune crests: a long lit back, then a sharp fall into shade
      float phase = q.x * 0.085 + sin(q.y * 0.05) * 1.3 + fbm(vec3(q * 0.045, 0.0)) * 5.0;
      float f = fract(phase), w = fwidth(phase) * 1.2;
      float sands = smoothstep(0.48, 0.62, noise(vec3(q * 0.022, 5.0)));
      c *= 1.0 + sands * (f * 0.45 - 0.14 - smoothstep(0.74 - w, 0.74 + w, f) * 0.55) * (0.6 + noise(vec3(q * 0.11, 2.0)) * 0.8);
      // dry river beds: a pale floor between two dark banks
      float bed = abs(fbm(vec3(q * 0.0065, 21.0)) - 0.5) * 2.0 + (1.0 - smoothstep(0.34, 0.46, noise(vec3(q * 0.008, 33.0)))), bw = fwidth(bed) + 0.004;
      c = mix(c, c * 0.6, 1.0 - smoothstep(0.065 - bw, 0.065 + bw, bed));
      c = mix(c, vec3(0.46, 0.27, 0.14) * (0.8 + noise(vec3(q * 0.7, 4.0)) * 0.4), (1.0 - smoothstep(0.036 - bw, 0.036 + bw, bed)) * 0.65);
      c = dotted(c, q, 7.0, 0.16 * (1.0 - sands * 0.7), vec3(0.3, 0.12, 0.07), away);
      c = dotted(c, q + 31.0, 3.5, 0.3 * smoothstep(0.55, 0.7, noise(vec3(q * 0.05, 9.0))), vec3(0.09, 0.085, 0.035), away);
    } else if (b == 1) {
      float grove = smoothstep(0.5, 0.56, fbm(vec3(q * 0.022, 3.0)));
      c = dotted(c, q, 4.2, grove * 0.95, vec3(0.05, 0.12, 0.03), away);
      c = dotted(c, q + 2.1, 4.2, grove * 0.8, vec3(0.09, 0.16, 0.04), away);
      c = dotted(c, q + 17.0, 7.0, 0.16, vec3(0.26, 0.24, 0.19), away);
    } else if (b == 3) c = dotted(c, q, 9.0, 0.11, vec3(0.12, 0.13, 0.17), away);
    else if (b == 4) c = dotted(c, q, 4.5, smoothstep(0.45, 0.55, noise(vec3(q * 0.03, 8.0))) * 0.9, vec3(0.34, 0.12, 0.025), away);
    return mix(was, c, far);
  }`;

function buildDisc(height) {
  const {rings, round} = DISC;
  const placeList = [], indexList = [];
  for (let r = 0; r <= rings; r += 1) {
    for (let k = 0; k <= round; k += 1) {
      const [x, z] = corner(r, k);
      placeList.push(x, height(x, z), z);
    }
  }
  for (let r = 0; r < rings; r += 1) {
    for (let k = 0; k < round; k += 1) {
      const a = r * (round + 1) + k, b = a + round + 1;
      indexList.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setIndex(indexList);
  // the normals come from the height itself, so neither the seam nor the middle of the disc shows
  const normalList = [], way = new THREE.Vector3();
  for (let k = 0; k < placeList.length; k += 3) {
    const x = placeList[k], z = placeList[k + 2];
    way.set(height(x - 0.8, z) - height(x + 0.8, z), 1.6, height(x, z - 0.8) - height(x, z + 0.8)).normalize();
    normalList.push(way.x, way.y, way.z);
  }
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normalList, 3));
  return geometry;
}

// one land; `up` is 1 for the one below and -1 for the one that hangs overhead
export function buildLand(shared, up) {
  const geometry = buildDisc(up > 0 ? lowHeight : upHeight);
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, uUp: {value: up}, uMine: up > 0 ? shared.uLowBiome : shared.uUpBiome, uOther: up > 0 ? shared.uUpBiome : shared.uLowBiome},
    side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uMine; uniform float uTime, uUp; uniform vec4 uRing; uniform vec2 uRingSide;
      varying vec3 vAt, vOwn, vNormal_; varying float vSea, vClip;
      void main() {
        float sea = mix(float(int(uMine.x) == 2), float(int(uMine.y) == 2), uMine.z);
        vec3 p = position;
        float swell = sin(p.x * 0.09 + uTime * 1.3) * 0.5 + sin(p.z * 0.14 - uTime * 1.7 + p.x * 0.04) * 0.35;
        p.y = mix(p.y, -1.2 + swell, sea);
        vSea = sea; vOwn = p;
        vec3 up = normalize(mix(normal, vec3(0.0, 1.0, 0.0), sea));
        vClip = 0.0;
        if (uRingSide.x * uUp > 0.5 && uRing.x > 0.001) {
          // the flat land bends to a ring, then closes to a ball; what would lap over itself is left away
          float k = uRing.x / uRing.z, a = (p.x - uRing.w) * k, r = 1.0 / k - p.y;
          float width = mix(900.0, mix(42.0, 44.0, uRing.y), smoothstep(0.02, 0.45, uRing.x));
          vClip = max(abs(a) - 3.19,(abs(p.z - uRingSide.y) - width) * 0.1);
          a = clamp(a, -3.16, 3.16);
          // both edges lie flat where they meet, and the hills sink toward the ball's two poles
          p.y *= 1.0 - smoothstep(2.4, 3.14, abs(a)) * smoothstep(0.7, 1.0, uRing.x);
          p.y *= 1.0 - smoothstep(0.9, 1.3, abs(p.z - uRingSide.y) / uRing.z) * uRing.y;
          r = 1.0 / k - p.y;
          vec3 ring =vec3(uRing.w + r * sin(a), 1.0 / k - r * cos(a), p.z);
          float lat = clamp((p.z - uRingSide.y) / uRing.z, -1.55, 1.55), lon = clamp((p.x - uRing.w) / uRing.z, -3.16, 3.16), far = uRing.z - p.y;
          vec3 ball = vec3(uRing.w + far * cos(lat) * sin(lon), uRing.z - far * cos(lat) * cos(lon), uRingSide.y + far * sin(lat));
          vec3 to = mix(ring, ball, uRing.y);
          vec3 inward = normalize(mix(vec3(-sin(a), cos(a), 0.0), vec3(uRing.w, uRing.z, uRingSide.y) - to, uRing.y));
          up = normalize(mix(up, inward, min(uRing.x * 3.0, 1.0) * 0.85));
          p = to;
        }
        vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz;
        vNormal_ = up;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} ${GROUND_GLSL} ${SHAPES_GLSL}
      uniform float uUp; uniform vec3 uMine, uOther; uniform vec4 uRing; uniform vec2 uShadow; uniform float uPlain; varying float vClip;
      uniform vec4 uShade[${MOST_SHADES}]; uniform float uShadeSide[${MOST_SHADES}]; uniform int uShades;
      varying vec3 vAt, vOwn, vNormal_; varying float vSea;
      vec3 water(vec3 own, float dist, float depth) {
        // the water mirrors what stands over it: the sky and the other land
        float t = uTime;
        vec2 p = own.xz;
        vec2 slope = vec2(noise(vec3(p * 0.45 + vec2(t * 0.9, 0.0), t * 0.3)) - 0.5, noise(vec3(p * 0.45 + 7.0 - vec2(0.0, t * 0.8), t * 0.3)) - 0.5) * 0.19;
        slope += vec2(noise(vec3(p * 1.9 - t * 1.4, 2.0)) - 0.5, noise(vec3(p * 1.9 + 4.0 + t * 1.2, 2.0)) - 0.5) * 0.12;
        slope *= 1.0 / (1.0 + dist * 0.006);
        vec3 n = normalize(vec3(slope.x, uUp, slope.y));
        vec3 view = (vAt - cameraPosition) / max(dist, 0.001);
        vec3 ray = reflect(view, n);
        ray.y = abs(ray.y) * uUp;
        vec3 seen = skyOf(ray);
        float rise = abs(ray.y);
        if (rise > 0.02) {
          float far = (uH - own.y) / rise;
          vec3 hit = vAt + ray * far;
          int b = int(mix(uOther.x, uOther.y, step(0.5, uOther.z)));
          vec3 land = groundOf(b, vec3(hit.x, 0.0, hit.z), 0.0, 300.0) * (uSunCol * 0.5 + uSkyCol * 0.8);
          seen = mix(seen, mix(land, uHazeCol, 1.0 - exp(-far * uHaze)), smoothstep(0.03, 0.2, rise));
        }
        float fresnel = 0.06 + 0.94 * pow(1.0 - clamp(dot(-view, n), 0.0, 1.0), 4.0);
        vec3 deep = mix(vec3(0.008, 0.055, 0.065), vec3(0.03, 0.13, 0.13), smoothstep(-0.4, 0.6, own.y + 1.2)) * (uSkyCol * 1.4 + 0.25);
        vec3 c = mix(deep, seen, clamp(fresnel + 0.14, 0.0, 1.0));
        vec3 sun = normalize(vec3(uSunDir.x, uSunDir.y * uUp, uSunDir.z));
        c += uSunCol * pow(max(dot(ray, sun), 0.0), 220.0) * 2.4;
        float foam = smoothstep(0.66, 0.82, fbm(vec3(p * 0.3 + vec2(t * 0.5, 0.0), t * 0.2))) * smoothstep(-0.9, -0.4, own.y) * depth;
        return mix(c, vec3(0.75, 0.77, 0.78) * (uSunCol * 0.4 + uSkyCol * 0.8), foam * 0.6);
      }
      void main() {
        if (vClip > 0.0) discard;
        float dist = distance(cameraPosition, vAt);
        vec3 n = normalize(vNormal_);
        vec3 p = vOwn;
        float steep = 1.0 - abs(n.y);
        n.y *= uUp;
        steep = mix(steep, 0.0, smoothstep(0.0, 0.25, uRing.x));
        int a = int(uMine.x), b = int(uMine.y);
        // a new cover spreads over the old one in patches
        float share = smoothstep(-0.12, 0.12, uMine.z * 1.3 - 0.15 - (fbm(p * 0.03) - 0.5) * 1.6 - 0.5) ;
        share = uMine.z <= 0.0 ? 0.0 : uMine.z >= 1.0 ? 1.0 : share;
        vec3 albedo = mix(groundOf(a, p, steep, dist), groundOf(b, p, steep, dist), share);
        int here = share < 0.5 ? a : b;
        // on the bent land the colours are read on the ring and the ball themselves, so they close without a seam or a pole
        float closed = smoothstep(0.05, 0.35, uRing.x);
        if (closed > 0.0) {
          float lon = p.x / uRing.z, lat = clamp(p.z / uRing.z, -1.55, 1.55);
          vec3 round_ = vec3(uRing.z * sin(lon), uRing.z * cos(lon), p.z);
          vec3 ball = uRing.z * vec3(cos(lat) * sin(lon), cos(lat) * cos(lon), sin(lat));
          vec3 q = mix(round_, ball, uRing.y);
          vec3 turf = groundOf(b, q, 0.0, dist);
          if (b == 1) {   // sand patches and flowers, read from the place in space like the grass
            turf = mix(turf, vec3(0.3, 0.21, 0.1) * (0.75 + noise(q * 2.6) * 0.5), smoothstep(0.62, 0.71, fbm(q * 0.075 + 31.0)) * 0.9);
            float bloom = smoothstep(0.75, 0.82, noise(q * 1.5)) * smoothstep(0.55, 0.7, noise(q * 0.13 + 5.0));
            float kind = noise(q * 0.21 + 17.0);
            vec3 petal = kind < 0.45 ? vec3(0.75, 0.72, 0.62) : kind < 0.58 ? vec3(0.72, 0.16, 0.14) : vec3(0.85, 0.55, 0.05);
            turf = mix(turf, petal, bloom);
          }
          albedo = mix(albedo, turf, closed);
          p = mix(p, q, step(0.5, closed));
        }
        // shapes on the land that hangs overhead, and on the other one far off
        {
          // seen from the other land, the whole of this one is far enough to carry them
          float across = uUp < 0.0 ? 1.0 - step(uH * 0.5, cameraPosition.y) : step(uH * 0.5, cameraPosition.y);
          float far = max(smoothstep(40.0, 80.0, distance(cameraPosition, vAt)), across) * (1.0 - closed) * (1.0 - uPlain);
          vec2 away = -normalize(uSunDir.xz + 1e-4);
          albedo = shaped(albedo, here, vOwn, away, far);
        }
        // ripples of sand, stones and tufts as relief near the eye
        float near_ = 1.0 - smoothstep(20.0, 110.0, dist);
        // taken for every pixel: a slope read from the neighbours is wrong where only some of them take this way
        {
          float h = here == 0 ?sin((p.x * 0.8 + p.z * 0.45) * 5.0 + fbm(p * 0.25) * 9.0) * 0.022 * smoothstep(0.4, 0.65, noise(p * 0.09)) + fbm(p * 1.4) * 0.16
                  : here == 3 ? fbm(p * vec3(0.4, 1.0, 1.1)) * 0.15 : fbm(p * 1.8) * 0.26;
          vec3 sx = dFdx(vAt), sy = dFdy(vAt);
          vec3 r1 = cross(sy, n), r2 = cross(n, sx);
          float det = dot(sx, r1);
          n = normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * near_);
        }
        vec3 sun = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.34) * uUp, uSunDir.z));
        // inside the ring the sun stands in its middle, over every part of the land
        float lit = mix(max(dot(n, sun), 0.0), 0.62, smoothstep(0.05, 0.6, uRing.x));
        float cloud = mix(0.45 + 0.55 * smoothstep(0.35, 0.6, fbm(vec3(p.xz * 0.006 + vec2(uTime * 0.03, uUp * 4.0), 1.0))), 0.85, smoothstep(0.0, 0.3, uRing.x));
        // a great cloud's shadow that runs across the land
        cloud *= 1.0 - 0.6 * uShadow.x * (1.0 - smoothstep(0.0, 45.0, abs(p.x + p.z * 0.6 - uShadow.y + (fbm(p * 0.02) - 0.5) * 60.0) - 40.0));
        // the shadows of the horses, thrown by the low sun
        float shade = 1.0;
        if (dist < 260.0) for (int k = 0; k < ${MOST_SHADES}; k++) {
          if (k >= uShades) break;
          if (uShadeSide[k] * uUp < 0.0) continue;
          vec4 h = uShade[k];
          vec2 flat_ = normalize(sun.xz);
          float slant = length(sun.xz) / max(abs(sun.y), 0.12);
          vec2 from = p.xz - h.xy;
          float along = dot(from, -flat_), across = dot(from, vec2(flat_.y, -flat_.x));
          float body = exp(-pow((along - (h.z + 0.9) * slant) / (0.55 * slant + 0.5), 4.0) - pow(across / (0.55 + h.z * 0.08), 2.0));
          vec2 lie = vec2(cos(h.w), sin(h.w));
          float u = dot(from, lie), v = dot(from, vec2(-lie.y, lie.x));
          float contact = exp(-pow(u / 1.0, 4.0) - pow(v / 0.42, 2.0));
          shade *= 1.0 - max(body * 0.62, contact * 0.55) / (1.0 + h.z * 0.25);
        }
        vec3 other = uUp > 0.0 ? uUpCol : uLandCol;
        float above = clamp(n.y * uUp, 0.0, 1.0);
        vec3 colour = albedo * (uSunCol * lit * 2.7 * cloud * shade + mix(other * 0.8, uSkyCol * 1.5 + other * 0.35, above) * (0.55 + 0.45 * shade));
        if (here == 3 && near_ > 0.0) colour += uSunCol * step(0.985, noise(p * 31.0)) * near_ * lit * 0.8;
        float wet = 0.0;
        // the river is read from the flat land's own height, and it dries as the land bends: a ring or a ball is land all round
        float dry = smoothstep(0.02, 0.3, uRing.x);
        if (here == 1 && uUp < 0.0) wet = (1.0 - smoothstep(-5.0, -4.2, vOwn.y)) * (1.0 - dry);
        // ice in the river's bed, with snow blown over it in long tongues
        float drift = smoothstep(0.42, 0.62, fbm(vec3(p.x * 0.07, p.z * 0.28, 4.0)));
        if (here == 3 && uUp < 0.0) colour = mix(colour, mix(vec3(0.16, 0.3, 0.37), vec3(0.5, 0.54, 0.62), drift) * (uSkyCol + uSunCol * 0.2) * (0.7 + noise(p * 0.2) * 0.6) + uSunCol * pow(max(dot(reflect((vAt - cameraPosition) / dist, vec3(0.0, uUp, 0.0)), sun), 0.0), 90.0) * 0.22,1.0 - smoothstep(-5.0, -4.2, p.y));
        if (wet > 0.0) colour = mix(colour, water(vec3(p.x, -1.2, p.z), dist, 0.0), wet);
        if (vSea > 0.0) colour = mix(colour, water(p, dist, 1.0), smoothstep(0.35, 0.65, vSea));
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  if (up < 0) mesh.scale.y = -1;
  return mesh;
}

export function buildSkyDome(shared) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 32), new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }",
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} varying vec3 vWay; void main() { gl_FragColor = vec4(skyOf(normalize(vWay)), 1.0); }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  return dome;
}

// ---- rock: towers and buttes with ledges, gullies and sharp crowns ----
export function rockGeometry(seed, {round = 64, high = 48, taper = 0.32} = {}) {
  const random = buildRandom(seed);
  const off = random() * 50;
  const geometry = new THREE.CylinderGeometry(1, 1, 1, round, high, false).translate(0, 0.5, 0);
  const place = geometry.attributes.position;
  for (let k = 0; k < place.count; k += 1) {
    const x = place.getX(k), y = place.getY(k), z = place.getZ(k);
    const angle = Math.atan2(z, x), r = Math.hypot(x, z);
    const ax = Math.cos(angle), az = Math.sin(angle);
    const big = fbm2(ax * 1.6 + off, az * 1.6 + y * 1.4) - 0.5;
    const gully = fbm2(ax * 6 + off, az * 6 + y * 0.6) - 0.5;
    const ledge = noise2(y * 9 + off + noise2(ax * 2, az * 2) * 1.5, off);
    const step = smooth(0.42, 0.58, ledge) * 0.17;
    const wide = (1 - taper * y) * (1 + big * 0.75 + gully * 0.38 + step) + Math.pow(1 - y, 5) * 0.5;
    const crown = y > 0.99 ? (fbm2(x * 3 + off, z * 3) - 0.5) * 0.16 : 0;
    place.setXYZ(k, ax * r * wide, y + crown * r, az * r * wide);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function rockMaterial(shared, up, {far = false} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared, uUp: {value: up}, uMine: up > 0 ? shared.uLowBiome : shared.uUpBiome, uLit: {value: 0}},
    side: THREE.DoubleSide,
    vertexShader: `attribute float aShine; varying vec3 vAt, vNormal_, vLocal; varying float vShine;
      void main() {
        vec4 p = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * (n / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
        #endif
        vec4 at = modelMatrix * p; vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * n); vLocal = position; vShine = aShine;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} ${GROUND_GLSL} uniform float uUp, uLit; uniform vec3 uMine; varying vec3 vAt, vNormal_, vLocal; varying float vShine;
      void main() {
        float dist = distance(cameraPosition, vAt);
        vec3 n = normalize(vNormal_);
        vec3 p = vec3(vAt.x, uUp > 0.0 ? vAt.y : uH - vAt.y, vAt.z);
        int b = int(mix(uMine.x, uMine.y, step(0.5, uMine.z)));
        float warp = fbm(p * 0.07) * 5.0;
        float strata = noise(vec3((p.y + warp) * 0.32, 1.0, 2.0)) * 0.55 + noise(vec3((p.y + warp) * 1.35, 5.0, 2.0)) * 0.45;
        vec3 deep = b == 3 ? vec3(0.07, 0.085, 0.12) : b == 1 ? vec3(0.085, 0.08, 0.06) : b == 0 ? vec3(0.2, 0.062, 0.036) : vec3(0.1, 0.08, 0.085);
        vec3 pale = b == 3 ? vec3(0.17, 0.18, 0.22) : b == 1 ? vec3(0.24, 0.215, 0.16) : b == 0 ? vec3(0.5, 0.24, 0.13) : vec3(0.3, 0.22, 0.19);
        vec3 albedo = mix(deep, pale, smoothstep(0.25, 0.75, strata));
        albedo *= 0.75 + noise(vec3(p.x * 0.9, p.y * 0.07, p.z * 0.9)) * 0.5;    // water's streaks down the face
        albedo *= 0.85 + fbm(p * 1.1) * 0.3;
        float crack = 1.0 - smoothstep(0.0, 0.045, abs(fbm(p * vec3(0.5, 0.11, 0.5)) - 0.5));
        // fine detail only near the eye, so no far face speckles when it moves
        float close_ = 1.0 - smoothstep(25.0, 110.0, dist);
        crack *= 0.35 + 0.65 * close_;
        albedo *= 1.0 - 0.4 * crack;
        {
          float h = fbm(p * 0.35) * 1.1 + (fbm(p * 1.6) * 0.22 - crack * 0.2) * close_;
          vec3 sx = dFdx(vAt), sy = dFdy(vAt);
          vec3 r1 = cross(sy, n), r2 = cross(n, sx);
          float det = dot(sx, r1);
          n = normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * (1.0 - 0.65 * smoothstep(60.0, 300.0, dist)));
        }
        float top = smoothstep(0.65, 0.85, n.y * uUp);
        if (b == 3) albedo = mix(albedo, vec3(0.4, 0.44, 0.54),max(top, smoothstep(0.62, 0.74, noise(p * vec3(0.2, 1.3, 0.2))) * 0.7));
        if (b == 1 || b == 4) albedo = mix(albedo, b == 1 ? vec3(0.09, 0.12, 0.04) : vec3(0.25, 0.12, 0.03), top);
        vec3 sun = normalize(vec3(uSunDir.x, uSunDir.y * uUp, uSunDir.z));
        float lit = max(dot(n, sun), 0.0);
        vec3 other = uUp > 0.0 ? uUpCol : uLandCol;
        float foot = 0.55 + 0.45 * smoothstep(0.0, 14.0, p.y);
        vec3 colour = albedo * (uSunCol * lit * 2.3 + mix(other * 0.9, uSkyCol * 1.3, n.y * uUp * 0.5 + 0.5)) * foot;
        // the band's light in the cracks of a tower of the equalizer
        colour += uGlowCol * vShine * (crack * 0.5 + smoothstep(0.93, 1.0, vLocal.y) * 0.35 + smoothstep(0.62, 0.66, strata) * (1.0 - smoothstep(0.66, 0.7, strata)) * 0.8) * uLit;
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
}

// ---- the first equalizer: 64 towers on the horizon from each land ----
export function buildTowers(shared, {centre = [60, 0], radius = 430} = {}) {
  const group = new THREE.Group();
  const random = buildRandom(17);
  const shapes = [0, 1, 2, 3].map((k) => rockGeometry(100 + k, {round: 40, high: 48, taper: [0.55, 0.35, 0.62, 0.42][k]}));
  const spots = Array.from({length: 64}, (_, k) => {
    const angle = -2.05 + (k / 63) * 4.1;    // an arc before the eye and to the way the herd runs
    const far = radius * (0.92 + random() * 0.18);
    return {x: centre[0] + Math.sin(angle) * far, z: centre[1] - Math.cos(angle) * far, wide: 7 + random() * 9, turn: random() * TAU, shape: k % 4};
  });
  const sides = [1, -1].map((up) => {
    const material = rockMaterial(shared, up);
    material.uniforms.uLit.value = 1;
    return shapes.map((shape, s) => {
      const own = spots.map((spot, k) => ({...spot, band: k})).filter((spot) => spot.shape === s);
      const geometry = shape.clone();
      const shine = new THREE.InstancedBufferAttribute(new Float32Array(own.length), 1);
      geometry.setAttribute("aShine", shine);
      const mesh = new THREE.InstancedMesh(geometry, material, own.length);
      mesh.frustumCulled = false;
      group.add(mesh);
      return {mesh, own, shine, up};
    });
  }).flat();
  const dummy = new THREE.Object3D();
  // `levels`: the 64 bands now; `gap`: how far the lands are apart
  group.show = (levels, gap, hit) => {
    for (const {mesh, own, shine, up} of sides) {
      own.forEach((spot, k) => {
        const level = clamp(levels[spot.band] ?? 0);
        const base = up > 0 ? lowHeight(spot.x, spot.z) : upHeight(spot.x, spot.z);
        const high = gap * (0.07 + 0.47 * Math.pow(level, 1.35)) * (1 + hit * 0.04);
        dummy.position.set(spot.x, up > 0 ? base - 6 : gap - base + 6, spot.z);
        dummy.scale.set(spot.wide, up > 0 ? high : -high, spot.wide);
        dummy.rotation.set(0, spot.turn + (up > 0 ? 0 : 1.7), 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
        shine.array[k] = 0.15 + level * level * 0.9 + hit * 0.35 * level;
      });
      mesh.instanceMatrix.needsUpdate = true;
      shine.needsUpdate = true;
    }
  };
  return group;
}

// buttes and boulders that stand about each land
export function buildButtes(shared, up, {seed = 7} = {}) {
  const random = buildRandom(seed);
  const group = new THREE.Group();
  const material = rockMaterial(shared, up);
  const height = up > 0 ? lowHeight : upHeight;
  const big = [0, 1, 2].map((k) => rockGeometry(seed * 3 + k));
  const small = rockGeometry(seed * 5, {round: 24, high: 14, taper: 0.55});
  const add = (geometry, x, z, wide, high, sink) => {
    const mesh = new THREE.Mesh(geometry, material);
    const y = height(x, z) - sink;
    mesh.position.set(x, up > 0 ? y : -y, z);
    mesh.scale.set(wide, up > 0 ? high : -high, wide);
    mesh.rotation.y = random() * TAU;
    group.add(mesh);
  };
  [[-30, -150, 16, 62], [95, -190, 22, 84], [210, -120, 13, 50], [-140, -110, 18, 46], [60, 130, 15, 55], [-60, 190, 24, 78], [260, 90, 17, 66], [330, -210, 30, 90], [10, -300, 34, 70], [190, -330, 26, 105]]
    .forEach(([x, z, wide, high], k) => add(big[k % 3], x + (up > 0 ? 0 : 45), z, wide, high * (up > 0 ? 1 : 0.8), 5));
  for (let k = 0; k < 140; k += 1) {
    const x = -130 + random() * 420, side = random() < 0.5 ? -1 : 1;
    const z = side * (19 + Math.pow(random(), 1.6) * 104);
    const size = 0.3 + Math.pow(random(), 3) * 3;
    add(small, x, z, size, size * (0.5 + random() * 0.7), size * 0.2);
  }
  return group;
}

// ---- soft clouds that hang between the two lands and belong to both ----
export function buildClouds(shared, count = 70) {
  const random = buildRandom(41);
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.attributes.position);
  geometry.setAttribute("uv", quad.attributes.uv);
  const spot = new Float32Array(count * 4), seed = new Float32Array(count);
  for (let k = 0; k < count; k += 1) {
    const angle = random() * TAU, far = 170 + Math.pow(random(), 0.7) * 1100;
    spot.set([Math.cos(angle) * far, 0.3 + random() * 0.4, Math.sin(angle) * far, 70 + random() * 150], k * 4);
    seed[k] = random() * 50;
  }
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, uCover: {value: 1}}, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aSpot; attribute float aSeed; uniform float uTime, uH; varying vec2 vUv; varying vec3 vAt; varying float vSeed;
      void main() {
        vec3 centre = vec3(aSpot.x + mod(uTime * 2.0 + aSeed * 40.0, 80.0) - 40.0, aSpot.y * uH, aSpot.z);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 at = centre + right * position.x * aSpot.w * 1.9 + vec3(0.0, position.y * aSpot.w * 0.62, 0.0);
        vUv = uv; vAt = at; vSeed = aSeed;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform float uCover; varying vec2 vUv; varying vec3 vAt; varying float vSeed;
      float puff(vec2 p) { return fbm(vec3(p * vec2(5.0, 3.2) + vSeed, uTime * 0.03)) + fbm(vec3(p * 13.0 + vSeed * 2.0, uTime * 0.05)) * 0.28; }
      void main() {
        vec2 p = vUv - 0.5;
        float edge = 1.0 - smoothstep(0.12, 0.5, length(p * vec2(1.0, 1.15)));
        float body = puff(p);
        float a = smoothstep(0.52, 0.92, body * 0.9 + edge * 0.55 - 0.12) * smoothstep(0.0, 0.22, edge);
        if (a < 0.004) discard;
        vec3 view = normalize(vAt - cameraPosition);
        float toward = pow(max(dot(view, normalize(uSunDir)), 0.0), 5.0);
        float lit = clamp((body - puff(p + vec2(-0.05, 0.035))) * 3.5 + 0.45, 0.0, 1.0);
        vec3 colour = mix(uCloudCol * 0.55 + uSkyCol * 0.25, uCloudCol + uSunCol * 0.22, lit);
        colour += uGlowCol * toward * (1.0 - a) * 1.2;
        float d = distance(cameraPosition, vAt);
        a *= smoothstep(30.0, 130.0, d) * uCover;
        gl_FragColor = vec4(hazed(colour, vAt), a * 0.88);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
