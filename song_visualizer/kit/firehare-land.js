// Where the bridges of `firehare` stand: a sky that is night behind the hare and morning before it, hills on both sides of the way, and a
// river below that holds the light of the fire.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./firehare-coat.js";

const GRID = 230, REACH = 300;

// The colours and the shape of each land. `wide`: how far the hills stand from the bridge, `high`: how high they rise, `water`: how deep the river lies
export const LANDS = {
  heath: {wide: 34, high: 30, water: -11, low: 0x55602e, top: 0x8a5f6c, rock: 0x57504a, ahead: 0x9fb6c4, behind: 0x3c2030, zenith: 0x35506e, night: 0x0d0a17, sun: 0xffdcae, key: 1.0, rough: 1, snow: 0},
  gorge: {wide: 27, high: 84, water: -46, low: 0x4a5a38, top: 0x6d7358, rock: 0x74787e, ahead: 0xc9c4c4, behind: 0x3c1820, zenith: 0x4a74a0, night: 0x0c1024, sun: 0xffc98a, key: 1.15, rough: 1.7, snow: 0},
  works: {wide: 52, high: 26, water: -17, low: 0x4a5442, top: 0x6c6c5c, rock: 0x4a4640, ahead: 0x8fa3ad, behind: 0x3a1410, zenith: 0x3a4a58, night: 0x090a12, sun: 0xf2e6d0, key: 0.85, rough: 0.7, snow: 0},
  town: {wide: 42, high: 28, water: -10, low: 0x55652f, top: 0x7c7a40, rock: 0x5b5144, ahead: 0xb9a9b4, behind: 0x4a2430, zenith: 0x4b5277, night: 0x100b1c, sun: 0xffcfa8, key: 0.9, rough: 0.9, snow: 0},
  ice: {wide: 38, high: 74, water: -20, low: 0x5c6d78, top: 0xc8d6e2, rock: 0x4b5561, ahead: 0xc3dbe8, behind: 0x3a1a1c, zenith: 0x3d6c94, night: 0x0a0e1e, sun: 0xfff0dc, key: 1.1, rough: 1.5, snow: 1},
  coast: {wide: 90, high: 16, water: -9, low: 0x50642d, top: 0x6f7f3a, rock: 0x8a7f6c, ahead: 0xc6dbe2, behind: 0x4f1f12, zenith: 0x4f87ad, night: 0x0f0f20, sun: 0xffe6bd, key: 1.2, rough: 0.8, snow: 0},
  green: {wide: 26, high: 24, water: -5, low: 0x4c6130, top: 0x74834a, rock: 0x646a55, ahead: 0xd5e6da, behind: 0x56453a, zenith: 0x5f9cc0, night: 0x1c2438, sun: 0xfff0c4, key: 1.3, rough: 0.6, snow: 0},
};

const GLSL_SKY = `
  uniform vec3 uAhead, uBehind, uZenith, uNight, uSunCol; uniform vec3 uSunDir; uniform float uStars, uCloud;
  vec3 skyOf(vec3 d, float detail) {
    float morning = smoothstep(-0.75, 0.55, d.x + d.y * 0.12), up = clamp(d.y, 0.0, 1.0);
    vec3 low = mix(uBehind, uAhead, morning), high = mix(uNight, uZenith, morning);
    vec3 colour = mix(low, high, 1.0 - pow(1.0 - up, mix(6.5, 3.2, morning)));
    float s = max(dot(d, uSunDir), 0.0);
    colour += uSunCol * (pow(s, 900.0) * 6.0 + pow(s, 40.0) * 0.45 + pow(s, 6.0) * 0.22) * smoothstep(-0.05, 0.1, d.y + 0.05);
    if (detail > 0.0) {
      vec2 q = d.xz / (0.16 + max(d.y, 0.0)) * 0.9 + vec2(uTime * 0.012, 0.0);
      float base = fbm(vec3(q * 0.9, 3.0)), cloud = fbm(vec3(q * vec2(1.5, 2.6) + base * 1.8, 1.0 + uTime * 0.01));
      float thick = smoothstep(0.62 - uCloud * 0.25, 0.86 - uCloud * 0.2, cloud) * smoothstep(0.0, 0.16, d.y);
      float edge = smoothstep(0.4, 0.75, fbm(vec3(q * vec2(1.5, 2.6) + base * 1.8 + uSunDir.xz * 0.16, 1.0 + uTime * 0.01)));
      vec3 body = mix(mix(uBehind * 1.5, uNight * 2.0, up), mix(uSunCol * 0.95, uAhead * 0.62, edge), morning);
      colour = mix(colour, body, thick * 0.8);
      vec3 cell = floor(d * 190.0); float star = hash(cell);
      colour += vec3(0.8, 0.86, 1.0) * step(0.9972, star) * (1.0 - morning) * smoothstep(0.1, 0.5, d.y) * (1.0 - thick) * uStars * 0.8;
    }
    return colour;
  }`;

export function buildLand(light) {
  const colour = (value) => ({value: new THREE.Color(value)});
  const own = {uAhead: colour(0), uBehind: colour(0), uZenith: colour(0), uNight: colour(0), uSunCol: colour(0), uSunDir: light.uKeyDir, uStars: {value: 1}, uCloud: {value: 0.5},
    uLow: colour(0), uTop: colour(0), uRock: colour(0), uWide: {value: 16}, uHigh: {value: 26}, uWater: {value: -7}, uRough: {value: 1}, uSnow: {value: 0}, uPlace: {value: new THREE.Vector2()},
    uFront: {value: -1e5}, uBurning: {value: 0}, uGreen: {value: -1e5}, uFireAt: {value: 1}, uMeadow: {value: 1e5}, uRain: {value: 0}, uSeed: {value: 0}};
  const uniforms = {...light, ...own};
  const group = new THREE.Group();

  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; vec4 at = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = vec4(at.xy, at.w * 0.99999, at.w); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_SKY} varying vec3 vWay; void main() { gl_FragColor = vec4(skyOf(normalize(vWay), 1.0), 1.0); }`}));
  sky.renderOrder = -10;
  sky.frustumCulled = false;                           // it goes with the eye, its own place stays at the start of the way

  // the hills, finer near the way than far off
  const place = [], index = [];
  const spread = (n) => { const s = (n / GRID) * 2 - 1; return Math.sign(s) * (Math.abs(s) * 0.22 + Math.abs(s) ** 3 * 0.78) * REACH; };
  for (let b = 0; b <= GRID; b += 1) for (let a = 0; a <= GRID; a += 1) place.push(spread(a), 0, spread(b));
  for (let b = 0; b < GRID; b += 1) for (let a = 0; a < GRID; a += 1) { const n = b * (GRID + 1) + a; index.push(n, n + GRID + 1, n + 1, n + 1, n + GRID + 1, n + GRID + 2); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  const HEIGHT = `
    uniform float uWide, uHigh, uWater, uRough, uMeadow, uSeed;
    float heightOf(vec2 p) {
      float bend = (noise(vec3(p.x * 0.021, 2.0, uSeed)) - 0.5) * 9.0;
      float away = abs(p.y + bend * smoothstep(5.0, 22.0, abs(p.y)));
      float shore = away - uWide * (0.75 + 0.6 * noise(vec3(p * 0.05, uSeed)));
      float rise = smoothstep(-3.0, uWide * 0.7 + 18.0, shore);
      float hills = fbm(vec3(p * 0.012, uSeed + 1.0)) * 1.5 - 0.15;
      float ridge = 1.0 - abs(noise(vec3(p * 0.03, uSeed + 4.0)) * 2.0 - 1.0);
      float h = uWater - 2.5 + rise * (uHigh * hills + uHigh * 0.45 * ridge * uRough * 0.7 - uWater * 0.55) + smoothstep(0.0, 8.0, shore) * noise(vec3(p * 0.16, 3.0)) * 1.4 * uRough;
      // the meadow it comes to at the end lies at the height of the bridge
      float land = smoothstep(uMeadow - 1.0, uMeadow + 2.5, p.x);
      float gentle = -0.02 + (noise(vec3(p * 0.09, 8.0)) - 0.5) * 0.5 * smoothstep(1.2, 8.0, abs(p.y)) + smoothstep(9.0, 90.0, abs(p.y)) * 15.0 * hills;
      return mix(h, gentle, land);
    }`;
  const hills = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} ${HEIGHT} uniform vec2 uPlace; varying vec3 vAt;
      void main() { vAt = vec3(position.x + uPlace.x, 0.0, position.z + uPlace.y); vAt.y = heightOf(vAt.xz); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${HEIGHT} uniform vec3 uLow, uTop, uRock, uSunCol; uniform float uSnow, uFront, uGreen, uFireAt; varying vec3 vAt;
      void main() {
        float dist = distance(cameraPosition, vAt), e = 0.25 + dist * 0.012;
        float h = heightOf(vAt.xz);
        vec3 n = normalize(vec3(h - heightOf(vAt.xz + vec2(e, 0.0)), e, h - heightOf(vAt.xz + vec2(0.0, e))));
        float near = 1.0 - smoothstep(12.0, 70.0, dist), steep = smoothstep(0.86, 0.6, n.y);
        float patch_ = fbm(vec3(vAt.xz * 0.055, 5.0)), fine = mix(0.5, noise(vec3(vAt.xz * 3.1, vAt.y)), near);
        float share = clamp((vAt.y - uWater) / max(uHigh - uWater, 1.0), 0.0, 1.0);
        vec3 grass = mix(uLow, uTop, smoothstep(0.2, 0.8, share * 0.6 + patch_ * 0.7)) * (0.55 + fine * 0.6);
        // woods on the soft slopes: dark crowns with light on their tops
        float wood = smoothstep(0.5, 0.58, patch_) * (1.0 - steep) * (1.0 - uSnow * 0.5), crown = noise(vec3(vAt.xz * 0.62, 2.0));
        grass = mix(grass, uLow * vec3(0.36, 0.42, 0.34) * (0.5 + crown * 1.2), wood);
        // rock: faint beds that dip one way, broken by upright cracks and dark wet streaks
        float bed = noise(vec3(vAt.x * 0.04, (vAt.y + vAt.x * 0.12) * 0.55 + noise(vAt * 0.2) * 0.9, vAt.z * 0.04)), rough_ = fbm(vAt * 0.42);
        float cleft = smoothstep(0.07, 0.0, abs(noise(vec3(vAt.x * 0.34, vAt.y * 0.055, vAt.z * 0.34)) - 0.5)) * smoothstep(0.35, 0.65, rough_);
        float wet = smoothstep(0.55, 0.8, noise(vec3(vAt.x * 0.22, vAt.y * 0.02, vAt.z * 0.22 + 6.0)));
        vec3 rock = uRock * (0.38 + bed * 0.3 + rough_ * 0.75) * (1.0 - cleft * 0.6) * (1.0 - wet * 0.4) * (0.75 + fine * 0.5);
        vec3 albedo = mix(grass, rock, steep);
        albedo = mix(albedo, vec3(0.4, 0.46, 0.54), uSnow * smoothstep(0.5, 0.8, n.y + patch_ * 0.3) * smoothstep(0.1, 0.35, share));
        // rain has passed: the land behind its edge is green
        float green = smoothstep(0.0, 14.0, uGreen - vAt.x + (patch_ - 0.5) * 16.0);
        albedo = mix(albedo, mix(vec3(0.07, 0.2, 0.035), vec3(0.2, 0.36, 0.07), patch_) * (0.6 + fine * 0.7), green * (1.0 - steep * 0.65));
        float key = max(dot(normalize(n + (crown - 0.5) * wood * 0.7), uKeyDir), 0.0);
        vec3 toFire = vec3(uFront - 5.0, 2.0, 0.0) - vAt; float fireFar = dot(toFire, toFire);
        vec3 light = uKeyCol * key * 1.7 + mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5) * 1.4 + uFireCol * uFireAt * max(dot(n, normalize(toFire)) * 0.6 + 0.4, 0.0) * 60.0 / (160.0 + fireFar);
        gl_FragColor = vec4(hazed(albedo * light, vAt), 1.0);
      }`}));
  hills.frustumCulled = false;

  const river = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2, REACH * 2, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms,
    vertexShader: `uniform float uWater; uniform vec2 uPlace; varying vec3 vAt; void main() { vAt = vec3(position.x + uPlace.x, uWater, position.z + uPlace.y); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_SKY} uniform float uFront, uBurning, uFireAt, uWater, uRain; varying vec3 vAt;
      void main() {
        vec3 view = normalize(vAt - cameraPosition); float dist = distance(cameraPosition, vAt), calm = 1.0 / (1.0 + dist * 0.045);
        vec2 p = vAt.xz; float e = 0.12;
        vec2 flow = vec2(uTime * 0.7, uTime * 0.12);
        float a = fbm(vec3(p * 0.55 + flow, uTime * 0.35)), b = fbm(vec3((p + vec2(e, 0.0)) * 0.55 + flow, uTime * 0.35)), c = fbm(vec3((p + vec2(0.0, e)) * 0.55 + flow, uTime * 0.35));
        vec3 n = normalize(vec3((a - b) / e * 0.55 * calm, 1.0, (a - c) / e * 0.55 * calm));
        vec3 mirror = reflect(view, n); mirror.y = abs(mirror.y);
        float glance = 0.05 + 0.95 * pow(1.0 - max(dot(-view, n), 0.0), 5.0);
        vec3 deep = mix(vec3(0.008, 0.016, 0.02), uAhead * 0.07, smoothstep(-0.6, 0.6, view.x));
        vec3 colour = mix(deep, skyOf(mirror, 0.0) * 0.85, clamp(glance * 1.15 + 0.12, 0.0, 1.0));
        // the burning bridge stands upside down in the water: where the mirrored ray crosses its plane
        float reach = (0.0 - vAt.z) / (abs(mirror.z) < 0.02 ? 0.02 * sign(mirror.z + 1e-4) : mirror.z);
        vec3 hit = vAt + mirror * reach;
        float over = hit.y, along = uFront - hit.x;
        float seen = step(0.0, reach) * smoothstep(-1.0, 1.5, along) * smoothstep(30.0, 8.0, along) * smoothstep(-0.5, 0.6, over) * smoothstep(3.4 + 2.0 * noise(vec3(hit.x * 1.3, uTime * 3.0, 0.0)), 0.6, over);
        colour += vec3(1.0, 0.36, 0.06) * seen * (1.3 + a) * uFireAt * (0.8 + 0.4 * uKick);
        // light that falls straight down from the fire
        vec2 under = vec2(max(abs(along + (vAt.x - hit.x) - 9.0) - 9.0, 0.0), vAt.z);
        float drop = exp(-dot(under, under) / (18.0 + uWater * uWater * 0.6));
        colour += uFireCol * drop * (0.05 + 0.5 * pow(max(n.x * 0.5 + n.z + 0.5, 0.0), 3.0)) * uFireAt * 0.6;
        // the river itself burns: gold sheets of flame with dark water between them
        if (uBurning > 0.0) {
          float reachX = smoothstep(0.0, 20.0, uBurning * 260.0 - abs(vAt.x - uFront) - noise(vec3(p * 0.09, 1.0)) * 24.0);
          vec2 q = p * 0.16; float t = uTime * 0.55;
          float sheet = fbm(vec3(q * vec2(1.0, 1.9) + vec2(t, 0.0) + fbm(vec3(q * 1.7, t)) * 1.7, t * 1.4));
          float tongue = smoothstep(0.42, 0.74, sheet), hot = smoothstep(0.62, 0.85, sheet);
          vec3 gold = vec3(1.0, 0.24, 0.025) * tongue * 0.95 + vec3(1.0, 0.68, 0.2) * hot * 1.2 + vec3(0.32, 0.07, 0.01) * smoothstep(0.25, 0.5, sheet);
          colour = mix(colour, gold * (0.85 + 0.45 * uKick) + colour * 0.25, reachX);
        }
        if (uRain > 0.0) { vec2 cell = floor(p * 2.2); vec2 f = fract(p * 2.2) - 0.5; float born = hash(vec3(cell, 3.0)), s = fract(uTime * 1.6 + born * 7.0);
          colour += uSkyCol * uRain * smoothstep(0.05, 0.0, abs(length(f) - s * 0.45)) * (1.0 - s) * calm * 1.4; }
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`}));
  river.frustumCulled = false;

  group.add(sky, hills, river);
  const from = new THREE.Color(), to = new THREE.Color();
  return Object.assign(group, {own, sky, hills, river, set(name, {x, front, seed = 0, dawn = 0}) {          // `dawn` 0 to 1: the morning takes the whole sky
    const land = LANDS[name];
    for (const [key, value] of [["uAhead", land.ahead], ["uBehind", land.behind], ["uZenith", land.zenith], ["uNight", land.night], ["uSunCol", land.sun], ["uLow", land.low], ["uTop", land.top], ["uRock", land.rock]]) own[key].value.set(value);
    own.uWide.value = land.wide; own.uHigh.value = land.high; own.uWater.value = land.water; own.uRough.value = land.rough; own.uSnow.value = land.snow;
    own.uSeed.value = seed;
    own.uFront.value = front;
    // the hills are measured on a grid that follows the hare in whole steps, so no edge of it is ever seen to move
    own.uPlace.value.set(Math.round(x / 8) * 8, 0);
    light.uHazeAhead.value.set(land.ahead);
    own.uNight.value.lerp(own.uZenith.value, dawn * 0.9);
    own.uBehind.value.lerp(from.set(0xe6b9a0), dawn * 0.85);
    own.uStars.value = 1 - dawn;
    light.uHazeBehind.value.copy(own.uBehind.value);
    light.uKeyCol.value.set(land.sun).multiplyScalar(land.key);
    light.uSkyCol.value.copy(from.set(land.zenith)).lerp(to.set(land.ahead), 0.45).multiplyScalar(0.62);
    light.uLandCol.value.set(land.low).multiplyScalar(0.45);
  }});
}
