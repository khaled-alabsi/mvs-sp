// A black sun over a black sea. Its corona is an equalizer, every ray its own band. The sky in any direction is one function, so the water and
// the stones mirror the very same sun. The sea has rings from splashes, waves of light that run out of the sun on each beat, the mirror of
// walls of fire, foam round what stands in it, one great shock wave, and a chasm it can split into.
import * as THREE from "three";

export const RAYS = 48;                // of the equalizer on each side of the sun, the lowest sound at its top
export const WALL_COUNT = 6;           // walls of fire the water mirrors at once
export const FOOT_COUNT = 24;          // stones with foam round them at once
const RINGS = 10;                      // of splashes on the water at once
const RING_SPEED = 28;
// Of the big waves: the way they run (x, z), how close they stand, how fast they run, how high they are
const WAVES = [[0.18, 0.98, 0.092, 0.85, 0.85], [-0.7, 0.71, 0.15, 1.2, 0.5], [0.9, 0.43, 0.23, 1.55, 0.27], [-0.15, -0.99, 0.38, 2.2, 0.13]];
// Of the small ones, only in the light: the way they run, how close, how fast, how steep
const RIPPLES = [[0.6, 0.8, 0.71, 2.1, 0.07], [-0.91, 0.41, 0.93, 2.5, 0.06], [0.99, -0.12, 1.31, 3.0, 0.05], [-0.33, -0.94, 1.77, 3.4, 0.045],
                 [0.19, 0.98, 2.37, 3.9, 0.035], [-0.77, -0.64, 3.1, 4.6, 0.028], [0.83, 0.56, 4.3, 5.3, 0.021], [-0.52, 0.85, 5.9, 6.1, 0.015]];

export const NOISE = `
  float chance(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance(i), chance(i + vec3(1,0,0)), f.x), mix(chance(i + vec3(0,1,0)), chance(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(chance(i + vec3(0,0,1)), chance(i + vec3(1,0,1)), f.x), mix(chance(i + vec3(0,1,1)), chance(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float heap(vec3 p) { return soft(p) * 0.5 + soft(p * 2.07 + 5.0) * 0.26 + soft(p * 4.3 + 9.0) * 0.15 + soft(p * 8.9) * 0.09; }
  // the colour of the sun's fire, from the hottest at 0 to the coolest at 1
  vec3 fireRamp(float x) {
    x = clamp(x, 0.0, 1.0);
    vec3 colour = mix(vec3(1.7, 1.3, 0.8), vec3(1.55, 0.62, 0.09), smoothstep(0.0, 0.22, x));
    colour = mix(colour, vec3(1.05, 0.13, 0.025), smoothstep(0.2, 0.52, x));
    return mix(colour, vec3(0.42, 0.02, 0.22), smoothstep(0.55, 1.0, x));
  }`;

// The flames of a wall of fire: `run` along it, `up` 0 at its foot and 1 at its usual top. Needs NOISE
export const WALLS = `float bendOf(float run) { return sin(run * 0.055) * 4.0 + sin(run * 0.17 + 2.0) * 1.3; }
  #ifndef NO_FLAME
  vec3 flameAt(float run, float up, float t) {
    float swirl = heap(vec3(run * 0.42, up * 2.3 - t * 3.1, t * 0.55));
    float bent = run + (soft(vec3(run * 0.3, up * 2.0 - t * 2.4, 3.0)) - 0.5) * 3.0 * up;
    float tall = 0.22 + 0.95 * pow(soft(vec3(bent * 0.23, t * 1.5, 7.0)), 1.6) + 0.22 * soft(vec3(bent * 1.1, t * 3.0, 1.0));
    float body = smoothstep(tall, tall * 0.25, up + (0.55 - swirl) * 0.75) * smoothstep(0.0, 0.06, up);
    float torn = smoothstep(0.24, 0.62, swirl + (1.0 - up) * 0.35);
    float heat = clamp(body * (1.25 - up) * (0.35 + swirl * 1.2), 0.0, 1.0);
    return fireRamp(1.02 - heat * 0.82) * body * torn * 0.95 + vec3(1.3, 0.55, 0.08) * exp(-abs(up - 0.05) * 22.0) * (0.3 + swirl);
  }
  #endif`;

export const SKY = `${NOISE}
  uniform float now, sunR, power, lit, beat, bolt, opened, flash, shock, rage, reach, storm, stormSide;
  uniform vec3 sunDir;
  uniform float bandList[${RAYS}], peakList[${RAYS}];
  float rough_ = 0.0;          // set where the sun is seen in moving water, whose ripples spread its sharp edge

  // the sun and all its light in a direction; gives back what lies over the sky, and how much of the sky the black disk hides
  vec3 sunAt(vec3 way, out float hidden, out vec3 disk) {
    hidden = 0.0; disk = vec3(0.0);
    float toward = dot(way, sunDir);
    if (toward < 0.2) return vec3(0.0);
    vec3 right = normalize(cross(sunDir, vec3(0.0, 1.0, 0.0))), up = cross(right, sunDir);
    vec2 p = vec2(dot(way, right), dot(way, up)) / (toward * sunR);
    float r = length(p);
    if (r > 16.0) return vec3(0.0);
    vec2 unit = p / max(r, 0.0001);
    float angle = atan(p.x, p.y + 0.00001);
    float outer = max(r - 1.0, 0.0);
    // the streamers die away softly towards the horizon, so the far sea never cuts them off in a straight line
    float low = mix(1.0, smoothstep(-0.015, 0.125, way.y), smoothstep(0.02, 0.4, outer));
    // a large sun has a corona shorter beside itself, so that it stays a sun and not a wheel
    float size =clamp(pow(0.115 / sunR, 0.55), 0.55, 1.0);
    float flow = soft(vec3(unit * 5.0, r * 1.5 - now * 0.8));
    float fine = soft(vec3(unit * 19.0 + flow, r * 2.6 - now * 1.5));
    float hair = pow(soft(vec3(unit * 46.0, r * 0.7 - now * 0.45)), 2.0);
    // 1. the living corona: a hot inner skin and long torn streamers
    float out_ = outer / (size * mix(1.0, reach, 0.6));
    vec3 sum = vec3(0.8, 0.3, 0.07) * exp(-out_ * 8.0) * (0.35 + flow * 1.1);
    sum += vec3(0.62, 0.075, 0.035) * exp(-out_ * 1.55) * (0.1 + 2.4 * flow * flow * fine + hair * 0.9) * 0.62;
    sum += vec3(0.16, 0.012, 0.05) * exp(-out_ * 0.45) * (0.5 + flow) * 0.55 * size;
    // 2. the equalizer: one ray for each band, mirrored left and right
    float along = abs(angle) / 3.14159265 * ${RAYS.toFixed(1)};
    int one = int(clamp(along, 0.0, ${(RAYS - 1).toFixed(1)}));
    float across = fract(along) - 0.5 + ((fine - 0.5) * 0.5 + sin(outer * 5.5 - now * 6.0 + float(one) * 2.4) * 0.16) * min(outer * 1.3, 1.0);
    float level = bandList[one];
    float long_ = (0.1 + level * 1.95) * size * reach;
    float share = outer / long_;
    float wide = mix(0.4, 0.07, clamp(share, 0.0, 1.0));
    float ignited = smoothstep(float(one), float(one) + 1.0, lit * ${RAYS.toFixed(1)});
    float ray = smoothstep(wide + 0.08, wide * 0.3, abs(across)) * smoothstep(1.08, 0.5, share) * smoothstep(0.015, 0.07, outer);
    float core = smoothstep(wide * 0.45, 0.0, abs(across)) * smoothstep(1.0, 0.3, share) * smoothstep(0.02, 0.1, outer);
    sum += (fireRamp(0.16 + share * 0.8) * ray * (0.4 + fine * 0.7) * (0.55 + level * 0.55) + vec3(0.8, 0.4, 0.12) * core * level * 0.55) * ignited;
    float tip = 1.18 + peakList[one] * 1.95 * size * reach;
    vec2 bead = vec2((fract(along) - 0.5) * r * ${(Math.PI / RAYS).toFixed(5)}, r - tip);
    sum += vec3(1.2, 0.5, 0.18) * exp(-dot(bead, bead) * 1400.0 / size) * ignited * (0.2 + peakList[one] * 0.9);
    sum *= low;
    // 3. the rim, and loops of fire that stand on it
    float thin = mix(1.0, 0.16, rough_);
    sum += vec3(1.3, 0.72, 0.36) * exp(-abs(r - 1.0) * 75.0 * thin / max(size, 0.6)) * (0.55 + fine) * (1.0 - rough_ * 0.55);
    for (int number = 0; number < 4; number++) {
      float at = 0.9 + float(number) * 1.63;
      vec2 foot = vec2(sin(at), cos(at));
      float wide_ = (0.13 + 0.06 * sin(float(number) * 2.7 + now * 0.7) + beat * 0.035) * size;
      float loop_ = abs(length(p - foot * 1.03) - wide_ + (soft(vec3(p * 9.0, now * 1.3)) - 0.5) * 0.09);
      sum += vec3(1.3, 0.24, 0.05) * exp(-loop_ * 42.0 / max(size, 0.6)) * step(1.0, r) * 0.9;
    }
    sum *= power;
    // 4. the diamond that flashes when the sun closes, and the wave that leaves it
    vec2 q = p - vec2(0.766, 0.643);
    sum += vec3(1.5, 1.1, 0.85) * flash * (exp(-length(q) * 8.0) * 2.2 + exp(-abs(q.y) * 45.0 - abs(q.x) * 1.3) + exp(-abs(q.x) * 45.0 - abs(q.y) * 2.2) * 0.7);
    float front = (r - 1.0 - shock * 7.0) * (2.0 - min(shock, 1.0));
    sum += vec3(1.0, 0.36, 0.12) * exp(-front * front * 3.0) * exp(-shock * 2.2) * step(1.0, r) * (0.4 + flow);
    // 5. the black disk: a dead crust with veins that glow on the beat. Opened, it shows the deep furnace; its plates are real (kit/crust.js)
    float edge = mix(0.008, 0.11, rough_);
    if (r < 1.0 + edge) {
      hidden = smoothstep(1.0 + edge, 1.0 - edge, r);
      float deep = sqrt(max(1.0 - r * r, 0.0));
      vec3 face = vec3(p, deep);
      vec3 warp = face + (heap(face * 5.0) - 0.5) * 0.55;
      float vein = pow(clamp(1.0 - abs(heap(warp * 6.5 + now * 0.04) - heap(warp * 7.1 + 7.0)) * 3.4, 0.0, 1.0), 22.0);
      float crust = heap(face * 9.0);
      disk = vec3(0.0035, 0.001, 0.003) + vec3(0.007, 0.0018, 0.003) * crust * crust * deep;
      disk += vec3(0.6, 0.045, 0.008) * vein * smoothstep(0.35, 0.75, soft(face * 3.0 + 2.0)) * (0.08 + beat * 0.6 + rage * 0.25) * power;
      disk += vec3(0.3, 0.035, 0.015) * pow(1.0 - deep, 5.0) * (0.45 + beat * 0.55) * power;
      if (opened > 0.015) {
        float c = cos(now * 0.6 + r * 3.5), s = sin(now * 0.6 + r * 3.5);
        vec2 turned = mat2(c, -s, s, c) * p;
        float boil = heap(vec3(turned * 3.6, now * 0.9 - r * 2.0));
        float arms = heap(vec3(turned * 9.0 + boil * 3.0, now * 1.6));
        float hot = pow(clamp(boil * 0.9 + arms * 0.75 - 0.36, 0.0, 1.0), 2.2);
        vec3 furnace = fireRamp(0.98 - hot * 0.95 + r * 0.14) * (0.04 + hot * 0.45) * (1.0 + beat * 0.4);
        if (rough_ > 0.5) furnace *= smoothstep(0.34, 0.62, heap(vec3(p * 3.2, 5.0)) + opened * 0.16);      // the water mirrors the plates as dark patches
        disk = mix(disk, furnace, smoothstep(0.015, 0.12, opened));
      }
      sum *= 1.0 - hidden * (1.0 - smoothstep(0.962 - edge, 1.0 + edge, r));      // no ray shows through the disk, only its rim
    }
    return sum;
  }

  // the air far over the sea: the sun's glow without its rays, so that no ray is laid over the water
  vec3 hazeAt(vec3 look) {
    vec3 way = normalize(vec3(look.x, 0.01, look.z));
    float toSun = max(dot(way, sunDir), 0.0);
    return mix(vec3(0.105, 0.016, 0.028), vec3(0.2, 0.02, 0.008), rage) + (vec3(0.42, 0.07, 0.02) * pow(toSun, 10.0) * 0.42 + vec3(0.3, 0.05, 0.012) * pow(toSun, 90.0)) * power + vec3(0.05, 0.05, 0.12) * bolt;
  }

  vec3 skyAt(vec3 way, float detail) {
    float high = clamp(way.y, 0.0, 1.0);
    float toSun = max(dot(way, sunDir), 0.0);
    vec3 horizon = mix(vec3(0.105, 0.016, 0.028), vec3(0.2, 0.02, 0.008), rage);
    vec3 colour = mix(horizon, vec3(0.028, 0.012, 0.055), smoothstep(0.0, 0.3, high));
    colour = mix(colour, vec3(0.008, 0.006, 0.025), smoothstep(0.25, 0.9, high));
    colour += vec3(0.42, 0.07, 0.02) * pow(toSun, 10.0) * 0.42 * power;
    float hidden; vec3 disk;
    vec3 sun = sunAt(way, hidden, disk);
    if (detail > 0.5) {
      vec2 field = way.xz / (high + 0.25) * 140.0;
      vec2 star = floor(field);
      float lot = chance(vec3(star, 3.0));
      colour += vec3(0.85, 0.7, 0.75) * step(0.985, lot) * smoothstep(0.22, 0.02, length(fract(field) - 0.5)) * smoothstep(0.06, 0.3, high) * (0.35 + 0.5 * sin(now * 2.0 + lot * 900.0) * 0.5);
    }
    colour = mix(colour + sun, disk + sun, hidden);
    // banks of smoke low over the sea, their edges lit by the sun behind them
    vec3 place = vec3(way.x / (high + 0.12) * 0.75, way.z / (high + 0.12) * 0.75, now * 0.035);
    float cloud = heap(place * vec3(0.8, 1.9, 1.0) + vec3(now * 0.012, 0.0, 0.0));
    float band = smoothstep(0.004, 0.03, way.y) * smoothstep(0.24, 0.05, way.y);
    float cover = smoothstep(0.44, 0.72, cloud) * band;
    float thin = smoothstep(0.36, 0.5, cloud) * (1.0 - smoothstep(0.5, 0.68, cloud)) * band;
    colour = mix(colour, vec3(0.022, 0.006, 0.016) + horizon * 0.12, cover * 0.88 * (1.0 - hidden * 0.7));
    colour += vec3(0.9, 0.18, 0.045) * thin * pow(toSun, 14.0) * 0.65 * power * (1.0 - hidden) * detail;
    colour += vec3(0.32, 0.3, 0.65) * bolt * (cover * cloud * 0.8 + 0.02) * (1.0 - hidden);
    // a storm far off to one side: a tower of cloud that lightning lights from within
    if (storm > 0.001 && way.z < 0.0) {
      float turn = atan(way.x, -way.z) - stormSide * 0.6;
      float billow = heap(vec3(way.x * 9.0, way.y * 13.0 - now * 0.12, way.z * 9.0));
      float tower = smoothstep(0.16, 0.0, way.y - (0.34 - turn * turn * 2.6) - (billow - 0.55) * 0.3) * smoothstep(0.55, 0.3, abs(turn)) * storm;
      float inner = heap(vec3(way.x * 17.0, way.y * 21.0, floor(now * 7.0)));
      vec3 mass = vec3(0.012, 0.006, 0.022) + vec3(0.09, 0.03, 0.06) * smoothstep(0.45, 0.75, billow) + vec3(0.9, 0.75, 1.7) * bolt * pow(inner, 3.0) * 2.4;
      colour = mix(colour, mass, tower * (1.0 - hidden));
      float rain = soft(vec3(turn * 160.0 + way.y * 40.0, way.y * 6.0 + now * 5.0, 0.0));
      colour *= 1.0 - smoothstep(0.3, 0.12, abs(turn)) * smoothstep(0.14, 0.02, way.y) * smoothstep(0.4, 0.8, rain) * 0.55 * storm;
    }
    return colour;
  }`;

// The sea's height, shared by the water, by the walls of fire that stand on it and, in code, by the camera
export const HEIGHT = `uniform float swell, rift, seaTime, surge, surgeHigh; uniform vec4 ringList[${RINGS}];
  float riftLine(float z) { return sin(z * 0.055 + 1.0) * 4.0 + sin(z * 0.17) * 1.4; }
  float highAt(vec2 p) {
    float sum = 0.0;
    ${WAVES.map(([x, z, close, fast, high]) => `sum += (exp(1.4 * (sin(dot(p, vec2(${x.toFixed(3)}, ${z.toFixed(3)})) * ${close.toFixed(3)} + seaTime * ${fast.toFixed(3)}) - 1.0)) * 2.0 - 0.7) * ${high.toFixed(3)};`).join("\n    ")}
    sum *= swell;
    if (surgeHigh > 0.01) {      // the shock wave: one ridge across the whole sea, steep in front
      float from_ = p.y - surge - sin(p.x * 0.045) * 5.0 - sin(p.x * 0.13) * 1.6;
      float torn = 0.76 + 0.3 * sin(p.x * 0.071 + 2.0 + sin(p.x * 0.023) * 3.0) * sin(p.x * 0.19 + seaTime) + 0.14 * sin(p.x * 0.47 + sin(p.x * 0.17 + seaTime * 3.0) * 5.0 + p.y * 0.6) + 0.07 * sin(p.x * 1.7 + sin(p.x * 0.61) * 4.0 - seaTime * 9.0);
      sum += surgeHigh * exp(-pow(from_ / (from_ > 0.0 ? 3.0 : 13.0), 2.0)) * torn;
    }
    if (rift > 0.001) {
      float away = abs(p.x - riftLine(p.y)), wide = 1.0 + rift * 8.0, ahead = smoothstep(2.0, -30.0, p.y);
      float ragged = 0.62 + 0.3 * sin(p.y * 0.23 + seaTime * 2.6 + sin(p.y * 0.11) * 3.0) * sin(p.y * 0.57 - seaTime * 4.0) + 0.2 * sin(p.y * 1.05 + p.x * 0.8 + sin(p.y * 0.39 + seaTime) * 4.0 + seaTime * 6.0) * sin(p.y * 0.71 - seaTime * 3.0);
      float wall = (away - wide * 1.4) / (away < wide * 1.4 ? 0.9 : 3.4);
      sum += rift * ahead * (exp(-abs(wall) * 1.3) * 4.2 * ragged - smoothstep(wide * 1.35, wide * 0.4, away) * 7.0);
      // the walls are broken water: lumps and tongues of every size run up them
      float lumps = sin(p.x * 1.9 + sin(p.y * 0.83) * 3.0 + seaTime * 7.0) * sin(p.y * 1.57 + sin(p.x * 0.71) * 2.0 - seaTime * 8.0) * 0.62
                  + sin(p.x * 3.7 + p.y * 2.9 + sin(p.y * 1.3) * 2.0 + seaTime * 11.0) * 0.24 + sin(p.y * 6.1 - p.x * 2.3 + seaTime * 13.0) * 0.1;
      sum += rift * ahead * exp(-abs(wall) * 1.1) * lumps * 1.25;
    }
    for (int number = 0; number < ${RINGS}; number++) {
      vec4 ring = ringList[number];
      if (ring.w <= 0.0) continue;
      float front = (distance(p, ring.xy) - ring.z * ${RING_SPEED.toFixed(1)}) / 2.4;
      sum += ring.w * exp(-front * front) * exp(-ring.z * 1.8) * cos(front * 1.6);
    }
    return sum;
  }`;

export function buildEclipse() {
  const light = {now: {value: 0}, sunR: {value: 0.115}, sunDir: {value: new THREE.Vector3(0, 0.22, -1).normalize()}, power: {value: 1}, lit: {value: 1}, beat: {value: 0}, bolt: {value: 0},
                 opened: {value: 0}, flash: {value: 0}, shock: {value: 9}, rage: {value: 0}, reach: {value: 1}, storm: {value: 0}, stormSide: {value: 1},
                 bandList: {value: new Array(RAYS).fill(0)}, peakList: {value: new Array(RAYS).fill(0)}};
  const water = {swell: {value: 1}, rift: {value: 0}, seaTime: {value: 0}, surge: {value: -500}, surgeHigh: {value: 0}, ringList: {value: Array.from({length: RINGS}, () => new THREE.Vector4())}};
  const extra = {beatAge: {value: 9}, beatPower: {value: 0}, pulseRing: {value: new THREE.Vector4()},wallList: {value: Array.from({length: WALL_COUNT}, () => new THREE.Vector4())},
                 footList: {value: Array.from({length: FOOT_COUNT}, () => new THREE.Vector3())}};

  const dome = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), new THREE.ShaderMaterial({
    uniforms: light, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${SKY} varying vec3 vWay; void main() { gl_FragColor = vec4(skyAt(normalize(vWay), 1.0), 1.0); }`}));
  dome.frustumCulled = false;
  dome.renderOrder = -10;

  // The grid is fine near the camera and coarse far away
  const grid = new THREE.PlaneGeometry(2, 2, 520, 520).rotateX(-Math.PI / 2);
  const spotList = grid.attributes.position;
  for (let index = 0; index < spotList.count; index += 1) {
    const [x, z] = [spotList.getX(index), spotList.getZ(index)];
    spotList.setXYZ(index, Math.sign(x) * (Math.abs(x) * 85 + Math.abs(x) ** 4 * 640), 0, Math.sign(z) * (Math.abs(z) * 120 + Math.abs(z) ** 3 * 620) - 50);
  }
  const surface = new THREE.Mesh(grid, new THREE.ShaderMaterial({
    uniforms: {...light, ...water, ...extra},
    vertexShader: `${HEIGHT} varying vec3 vPlace; varying float vHigh;
      void main() { vec3 place = position; vHigh = highAt(place.xz); place.y += vHigh; vPlace = place; gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0); }`,
    fragmentShader: `${SKY} ${HEIGHT} ${WALLS}
      uniform float beatAge, beatPower; uniform vec4 pulseRing; uniform vec4 wallList[${WALL_COUNT}]; uniform vec3 footList[${FOOT_COUNT}]; varying vec3 vPlace; varying float vHigh;
      void main() {
        vec2 p = vPlace.xz;
        float far = length(vPlace - cameraPosition);
        float calm = 1.0 / (1.0 + far * 0.013);
        float here = highAt(p);
        vec2 slope = vec2(highAt(p + vec2(0.3, 0.0)) - here, highAt(p + vec2(0.0, 0.3)) - here) / 0.3;
        // small waves: many smooth trains that cross, each fading out before it is finer than a pixel
        vec2 bent = p + vec2(soft(vec3(p * 0.21, seaTime * 0.2)), soft(vec3(p * 0.23 + 9.0, seaTime * 0.2))) * 2.6;
        ${RIPPLES.map(([x, z, close, fast, steep]) => `slope += vec2(${x.toFixed(3)}, ${z.toFixed(3)}) * cos(dot(bent, vec2(${x.toFixed(3)}, ${z.toFixed(3)})) * ${close.toFixed(3)} + seaTime * ${fast.toFixed(3)}) * ${steep.toFixed(3)} * (0.45 + soft(vec3(p * ${(close * 0.16).toFixed(3)}, ${(fast * 0.7).toFixed(3)}))) * smoothstep(${(260 / close).toFixed(1)}, ${(60 / close).toFixed(1)}, far);`).join("\n        ")}
        vec3 r2 = vec3(p * 2.9 - seaTime * vec2(0.7, 0.25), seaTime * 0.8);
        float base2 = soft(r2);
        slope += vec2(soft(r2 + vec3(0.12, 0.0, 0.0)) - base2, soft(r2 + vec3(0.0, 0.12, 0.0)) - base2) / 0.12 * 0.032 * calm * calm;
        vec3 side = normalize(vec3(-slope.x, 1.0, -slope.y));
        vec3 look = normalize(vPlace - cameraPosition);
        float skin = 0.03 + 0.97 * pow(1.0 - clamp(-dot(look, side), 0.0, 1.0), 4.0);
        vec3 mirror = reflect(look, side); mirror.y = abs(mirror.y);
        mirror = normalize(mirror);
        rough_ = 1.0;
        vec3 colour = mix(vec3(0.007, 0.002, 0.008), min(skyAt(mirror, 0.0), vec3(1.1, 0.6, 0.4)), clamp(skin, 0.0, 1.0));
        colour += vec3(0.1, 0.007, 0.011) * smoothstep(0.2, 2.6, vHigh) * (0.3 + pow(max(dot(look, sunDir), 0.0), 3.0)) * power;
        // the broken road of light under the sun
        float road = pow(max(dot(mirror, sunDir), 0.0), 45.0);
        float glint = pow(soft(vec3(p * 2.4 + slope * 2.0, seaTime * 2.0)), 5.0);
        colour += vec3(1.5, 0.4, 0.07) * road * glint * 1.7 * power * (0.5 + beat);
        // every beat a wave of light runs out of the sun over the water
        float net = pow(clamp(1.0 - abs(soft(vec3(p * 0.33 + slope, seaTime * 0.3)) - soft(vec3(p * 0.37 - slope, 9.0 - seaTime * 0.25))) * 1.7, 0.0, 1.0), 10.0);
        float front = (p.y + 330.0 - beatAge * 640.0) / (7.0 + far * 0.05);
        colour += vec3(1.25, 0.2, 0.045) * exp(-front * front) * max(0.0, 1.0 - beatAge * 1.6) * beatPower * (0.05 + net * 0.8 + max(slope.y, 0.0) * 0.6) * lit;
        // in the calm parts every beat drops a bright ring on the water before the eye: {x, z, its age, how strong}
        if (pulseRing.w > 0.001) {
          float reach_ = distance(p, pulseRing.xy) + (soft(vec3(p * 0.7, seaTime)) - 0.5) * 2.6 + (soft(vec3(p * 0.16, 5.0)) - 0.5) * 4.0;
          float one = reach_ - 1.0 - pulseRing.z * 30.0, two = reach_ - pulseRing.z * 19.0 + 1.5;
          float ring = exp(-one * one * 0.9) + exp(-two * two * 1.6) * 0.5 * step(0.08, pulseRing.z);
          colour += vec3(1.5, 0.45, 0.1) * ring * pulseRing.w * exp(-pulseRing.z * 3.2) * (0.55 + max(slope.y, 0.0) * 2.0 + skin);
        }
        // the light that shafts out of the torn sun lies on the water in long bands towards the eye
        if (opened > 0.015) {
          vec2 from_ = p - cameraPosition.xz;
          float turn = atan(from_.x, -from_.y);
          float bands = pow(clamp(soft(vec3(turn * 9.0 + slope.x * 0.6, now * 0.45, 2.0)) * 1.7 - 0.6, 0.0, 1.0), 2.0) * smoothstep(12.0, 45.0, far);
          colour += vec3(0.75, 0.17, 0.025) * bands * opened * (0.12 + skin * 0.6 + max(slope.y, 0.0)) * (0.7 + beat * 0.6);
        }
        // walls of fire: their mirror image, found where the reflected look meets their upright plane, and their glow on the water
        for (int number = 0; number < ${WALL_COUNT}; number++) {
          vec4 wall = wallList[number];
          if (wall.y <= 0.15) continue;
          float gap = wall.x + bendOf(p.x) - p.y;
          colour += vec3(0.62, 0.1, 0.008) * exp(-abs(gap) * 0.22) * smoothstep(wall.w, wall.w * 0.7, abs(p.x - wall.z)) * min(wall.y / 5.0, 1.0) * (0.14 + skin * 0.5 + max(slope.y * sign(gap), 0.0));
          if (gap > 0.0 || mirror.z > -0.02) continue;
          float steps = (wall.x + bendOf(p.x) - p.y) / mirror.z;
          float run = p.x + mirror.x * steps;
          steps = (wall.x + bendOf(run) - p.y) / mirror.z;
          run = p.x + mirror.x * steps;
          float upright = vHigh + mirror.y * steps;
          if (steps < 0.0 || upright > wall.y * 1.4 || abs(run - wall.z) > wall.w) continue;
          colour += flameAt(run + float(number) * 17.3, max(upright, 0.0) / wall.y, now) * (0.22 + skin * 0.75) * smoothstep(wall.w, wall.w * 0.7, abs(run - wall.z));
        }
        float froth = heap(vec3(p * 1.6 + slope, seaTime * 0.8));
        // the shock wave: a white-hot lip and red foam behind it
        if (surgeHigh > 0.01) {
          float from_ = p.y - surge - sin(p.x * 0.045) * 5.0 - sin(p.x * 0.13) * 1.6;
          float lip = exp(-pow((from_ + 0.6) / 1.8, 2.0)) * surgeHigh / 7.0;
          colour += fireRamp(0.5 - lip * 0.4 - froth * 0.25) * lip * smoothstep(0.3, 0.75, froth) * 2.4;
          colour = mix(colour, vec3(0.4, 0.1, 0.07), smoothstep(-22.0, -3.0, from_) * step(from_, 0.0) * smoothstep(0.42, 0.66, froth) * min(surgeHigh / 5.0, 1.0));
        }
        // the chasm: walls of dark water round a river of fire
        if (rift > 0.001) {
          float away = abs(p.x - riftLine(p.y)), wide = 1.0 + rift * 8.0, ahead = smoothstep(2.0, -30.0, p.y);
          float inside = smoothstep(wide * 1.3, wide * 0.55, away) * ahead;
          float lava = heap(vec3(p.x * 0.35, p.y * 0.12 + seaTime * 1.6, seaTime * 0.5));
          float walled = smoothstep(0.3, 2.6, vHigh) * exp(-abs(away - wide * 1.4) * 0.16) * ahead * min(rift * 1.5, 1.0);
          if (walled > 0.001) {
            // water pouring down: dark, thin and red at its crest, with a few falling threads of foam
            float fall = soft(vec3(p.x * 2.6, p.y * 1.5, vHigh * 0.8 + seaTime * 6.0));
            float thread = pow(clamp(soft(vec3(p.x * 5.0, p.y * 3.3, vHigh * 0.5 + seaTime * 9.0)) * 1.6 - 0.55, 0.0, 1.0), 2.0);
            float chop = heap(vec3(p.x * 4.0, p.y * 3.0, vHigh * 2.0 + seaTime * 7.0));
            vec3 sheet = vec3(0.006, 0.0015, 0.008) + min(skyAt(mirror, 0.0), vec3(0.45, 0.12, 0.1)) * skin * 0.1 * smoothstep(0.35, 0.65, chop);
            sheet += vec3(0.2, 0.016, 0.005) * smoothstep(1.8, 4.6, vHigh) * fall * chop * 1.6 + vec3(0.55, 0.09, 0.012) * pow(fall, 4.0) * smoothstep(3.0, 0.0, vHigh) * 1.6;
            sheet += vec3(0.42, 0.16, 0.09) * thread * 0.55;
            // foam on the crest, thick and torn, and running down from it in clots
            float speck = soft(vec3(p * 9.0, seaTime * 6.0));
            float crest = smoothstep(2.2, 4.0, vHigh + (chop - 0.5) * 3.2) * smoothstep(0.36, 0.62, speck * 0.55 + chop * 0.55);
            float clot = smoothstep(0.62, 0.75, fall * 0.6 + speck * 0.45) * smoothstep(0.8, 2.6, vHigh);
            sheet = mix(sheet, vec3(0.6, 0.27, 0.2) * (0.55 + speck * 0.8) * (0.8 + beat * 0.4), clamp(crest + clot * 0.6, 0.0, 0.92));
            colour = mix(colour, sheet, walled);
          }
          // the heaped water further out and close to the eye is as broken: dark, mottled, with torn foam where it stands highest
          float heaped = smoothstep(0.5, 2.0, vHigh) * (1.0 - walled) * min(rift * 1.5, 1.0);
          if (heaped > 0.001) {
            float lump = heap(vec3(p.x * 1.6, p.y * 1.3, seaTime * 3.0)), bits = soft(vec3(p * 6.5, seaTime * 5.0));
            vec3 broken = min(colour, vec3(0.5, 0.17, 0.1)) * (0.12 + 0.85 * smoothstep(0.3, 0.75, lump)) * vec3(1.0, 0.62, 0.5) + vec3(0.07, 0.006, 0.004) * bits;
            broken = mix(broken, vec3(0.55, 0.24, 0.17) * (0.5 + bits * 0.9), smoothstep(0.58, 0.72, lump * 0.55 + bits * 0.5) * smoothstep(1.4, 3.2, vHigh) * 0.85);
            colour = mix(colour, broken, heaped);
          }
          float hot = pow(clamp(lava * 1.35 - 0.12 + (soft(vec3(p * 1.3, seaTime * 2.4)) - 0.5) * 0.5, 0.0, 1.0), 3.0);
          vec3 river = fireRamp(0.92 - hot * 1.15) * (0.18 + hot * 1.35) * (0.85 + beat * 0.6);
          colour = mix(colour, river, inside * min(rift * 1.5, 1.0));
        }
        // foam thrown by what strikes the water, and round the foot of every stone
        float foam = 0.0;
        for (int number = 0; number < ${RINGS}; number++) {
          vec4 ring = ringList[number];
          float inner = distance(p, ring.xy);
          foam += step(0.01, ring.w) * smoothstep(ring.z * ${RING_SPEED.toFixed(1)} + 1.5, ring.z * ${RING_SPEED.toFixed(1)} - 4.0, inner) * exp(-ring.z * 2.2 - inner * 0.06) * smoothstep(0.42, 0.66, froth) * min(ring.w, 2.0);
        }
        for (int number = 0; number < ${FOOT_COUNT}; number++) {
          vec3 foot = footList[number];
          if (foot.z <= 0.0) continue;
          float gap = distance(p, foot.xy) - foot.z;
          if (gap > 7.0) continue;
          float lap = froth + 0.28 * sin(gap * 2.3 - seaTime * 4.0) * exp(-max(gap, 0.0) * 0.35);
          foam += smoothstep(4.5, 0.0, gap + (0.55 - froth) * 5.0) * smoothstep(0.42, 0.7, lap) * (0.8 + beat);
        }
        foam += smoothstep(1.3, 2.5, vHigh / max(swell, 0.1) * 0.6 + froth * 1.6) * smoothstep(0.55, 0.75, froth) * 0.3 * swell * calm * step(rift, 0.001);
        colour = mix(colour, vec3(0.3, 0.07, 0.048) * power + vec3(0.14, 0.15, 0.34) * bolt, clamp(foam * 0.75 * smoothstep(0.3, 0.75, soft(vec3(p * 5.0, seaTime * 2.0))) * 1.5, 0.0, 0.7));
        colour += vec3(0.08, 0.09, 0.2) * bolt * (0.1 + clamp(slope.x, 0.0, 0.5)) * (1.0 - 0.8 * min(rift, 1.0));      // the chasm's steep walls would turn blue all over
        colour = mix(colour, hazeAt(look), smoothstep(140.0, 520.0, far));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  surface.frustumCulled = false;

  const group = new THREE.Group();
  group.add(dome, surface);
  let ringNow = [];

  return {group, dome, light, water, extra,
          // The same sum as the shader's, without the chasm, for what stands in the water
          highAt(x, z) {
            let sum = 0;
            for (const [toX, toZ, close, fast, high] of WAVES) sum += (Math.exp(1.4 * (Math.sin((x * toX + z * toZ) * close + water.seaTime.value * fast) - 1)) * 2 - 0.7) * high;
            sum *= water.swell.value;
            const from = z - water.surge.value - Math.sin(x * 0.045) * 5 - Math.sin(x * 0.13) * 1.6;
            sum += water.surgeHigh.value * Math.exp(-((from / (from > 0 ? 3 : 13)) ** 2));
            for (const ring of ringNow) {
              const front = (Math.hypot(x - ring.x, z - ring.z) - ring.age * RING_SPEED) / 2.4;
              sum += ring.power * Math.exp(-front * front) * Math.exp(-ring.age * 1.8) * Math.cos(front * 1.6);
            }
            return sum;
          },
          // `ringEvents`: every splash of the song, {t, x, z, power}
          splash(t, ringEvents) {
            ringNow = ringEvents.filter((ring) => t >= ring.t && t < ring.t + 2.2).map((ring) => ({...ring, age: t - ring.t}))
              .sort((one, two) => two.power * Math.exp(-two.age * 1.8) - one.power * Math.exp(-one.age * 1.8)).slice(0, RINGS);
            water.ringList.value.forEach((place, number) => {
              const ring = ringNow[number];
              if (ring) place.set(ring.x, ring.z, ring.age, ring.power);
              else place.set(0, 0, 9, 0);
            });
          }};
}
