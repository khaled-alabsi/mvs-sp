// The air of Two Lighthouses: a wide sky over a sea of clouds one looks down on, and the turning beams of two lamps, a gold one and a silver one. A beam lights every cloud,
// stone, leaf and petal it passes. The clouds can carry the artist's name, rise as a bridge, shine from inside, and lie as the petals of one flower when one looks from above.
import * as THREE from "three";
import {buildRandom} from "./song.js";
import {NOISE as FLAT_NOISE} from "./windowmeadow-land.js";

const TILE = 64;                                        // the block of noise has so many points along each side, and joins itself without a seam
export const NAME = {x: -64, z: 0, wide: 74, deep: 70}; // where the artist's name lies on the clouds, beside the rock, which would cover it
export const NOISE = FLAT_NOISE;

// x: soft noise, y: round heaps like the heads of cauliflower, both 0 to 1
function buildHeapNoise(seed) {
  const random = buildRandom(seed), data = new Uint8Array(TILE ** 3 * 2), wrap = (value, count) => ((value % count) + count) % count;
  const softList = [4, 8, 16].map((count) => ({count, own: Float32Array.from({length: count ** 3}, random)}));
  const heapList = [4, 8, 16].map((count) => ({count, own: Float32Array.from({length: count ** 3 * 3}, random)}));
  const softAt = ({count, own}, x, y, z) => {
    const px = x * count, py = y * count, pz = z * count, ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz), ease = (value) => value * value * (3 - 2 * value), fx = ease(px - ix), fy = ease(py - iy), fz = ease(pz - iz);
    const read = (a, b, c) => own[wrap(ix + a, count) + count * (wrap(iy + b, count) + count * wrap(iz + c, count))], lay = (one, two, share) => one + (two - one) * share;
    return lay(lay(lay(read(0, 0, 0), read(1, 0, 0), fx), lay(read(0, 1, 0), read(1, 1, 0), fx), fy), lay(lay(read(0, 0, 1), read(1, 0, 1), fx), lay(read(0, 1, 1), read(1, 1, 1), fx), fy), fz);
  };
  const heapAt = ({count, own}, x, y, z) => {
    const px = x * count, py = y * count, pz = z * count, ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
    let least = 9;
    for (let c = -1; c <= 1; c += 1) for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) {
      const at = 3 * (wrap(ix + a, count) + count * (wrap(iy + b, count) + count * wrap(iz + c, count))), dx = ix + a + own[at] - px, dy = iy + b + own[at + 1] - py, dz = iz + c + own[at + 2] - pz, far = dx * dx + dy * dy + dz * dz;
      if (far < least) least = far;
    }
    return 1 - Math.min(1, Math.sqrt(least));
  };
  for (let z = 0, at = 0; z < TILE; z += 1) for (let y = 0; y < TILE; y += 1) for (let x = 0; x < TILE; x += 1, at += 2) {
    const u = x / TILE, v = y / TILE, w = z / TILE;
    data[at] = 255 * (0.55 * softAt(softList[0], u, v, w) + 0.29 * softAt(softList[1], u, v, w) + 0.16 * softAt(softList[2], u, v, w));
    data[at + 1] = 255 * Math.min(1, 0.62 * heapAt(heapList[0], u, v, w) + 0.32 * heapAt(heapList[1], u, v, w) + 0.18 * heapAt(heapList[2], u, v, w));
  }
  const texture = new THREE.Data3DTexture(data, TILE, TILE, TILE);
  Object.assign(texture, {format: THREE.RGFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true});

  return texture;
}

// `airAt`: the sky in a direction; `heapAt`: how deep a place lies in the clouds, below 0 outside of them; `cloudAt`: the colour of a cloud there; `fanAt`: how much of a lamp's two
// beams reaches a place; `lightIt` lights a surface, `throughIt` gives the light that comes through a thin leaf, `intoAir` lays haze and clouds over it
export const AIR = `
  precision highp sampler3D;
  uniform vec3 skyTop, skyLow, cloudLit, cloudDark, sunColour, sunWay, lampA, lampB; uniform vec2 aimA, aimB; uniform float powerA, powerB, time, beat, murk, stars, glow, bridge, named, bloomed, wind; uniform sampler2D letters; uniform sampler3D heaps;
  const vec3 GOLD = vec3(1.0, 0.62, 0.22), SILVER = vec3(0.56, 0.78, 1.0);
  vec3 sideTint(float x) { return mix(GOLD, SILVER, smoothstep(-16.0, 16.0, x)); }
  float fanAt(vec3 p, vec3 lamp, vec2 aim, float power) {
    if (power < 0.002) return 0.0; vec2 d = p.xz - lamp.xz; float far = length(d); vec2 w = d / max(far, 0.001); float off = abs(w.x * aim.y - w.y * aim.x), wide = 0.045 + 0.30 / (far + 5.0), drop = (p.y - lamp.y) / (far + 7.0) + 0.16;
    return power * exp(-off * off / (wide * wide)) * exp(-drop * drop / 0.16) / (1.0 + far * 0.0065);
  }
  vec3 beamsAt(vec3 p) { return GOLD * fanAt(p, lampA, aimA, powerA) + SILVER * fanAt(p, lampB, aimB, powerB); }

  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z), toSun = max(dot(w, sunWay), 0.0); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.62, pow(h, 0.72)));
    colour += sunColour * (0.30 * pow(toSun, 9.0) + 0.42 * pow(toSun, 90.0)) * smoothstep(-0.05, 0.10, w.y + 0.06);
    if (stars > 0.0) { float up_ = asin(clamp(w.y, 0.0, 1.0)); vec2 at = vec2(round_ * 40.0, up_ * 40.0), cell = floor(at); float own = hash2(cell); vec2 off = fract(at) - 0.5 - 0.6 * (vec2(fract(own * 31.0), fract(own * 57.0)) - 0.5); colour += vec3(0.88, 0.93, 1.0) * stars * smoothstep(0.03 + 0.09 * pow(fract(own * 73.0), 3.0), 0.0, length(off * vec2(cos(up_), 1.0))) * step(0.72, own) * (0.35 + 0.65 * fract(own * 41.0)) * (0.7 + 0.3 * sin(time * 2.0 + own * 90.0)) * smoothstep(0.05, 0.3, h); }
    // thin veils high up, and a far bank of heaped clouds on the horizon
    float veil = smoothstep(0.50, 0.80, fbm2(vec2(round_ * 2.2 + time * 0.004, h * 7.0) * vec2(1.0, 2.2) + 5.0)) * smoothstep(0.10, 0.30, h) * smoothstep(0.9, 0.4, h); colour = mix(colour, mix(cloudLit, skyLow, 0.35), veil * 0.30 * fine);
    float edge = 0.018 + 0.060 * fbm2(vec2(round_ * 3.2, 2.0)) + 0.016 * noise2(vec2(round_ * 21.0, 6.0)) + 0.006 * noise2(vec2(round_ * 60.0, 1.0)), puff = noise2(vec2(round_ * 24.0, h * 90.0)) * 0.6 + noise2(vec2(round_ * 55.0, h * 200.0)) * 0.4; colour = mix(colour, mix(mix(cloudDark, skyLow, 0.55), mix(cloudLit, skyLow, 0.30), smoothstep(0.1, 0.9, puff * 0.6 + 0.5 * w.y / edge)), smoothstep(edge + 0.004, edge - 0.006, w.y) * 0.75);
    return colour;
  }

  // Clouds lie below the height -2. Round the rock in the middle they are lower; along the bridge they rise to it
  float topAt(vec2 p) {
    vec2 run = p + vec2(time * 0.55, time * 0.22); float r = length(p), low = -13.0 + 9.0 * (texture(heaps, vec3(run / 210.0, 0.30)).x - 0.5) + 6.0 * (texture(heaps, vec3(run / 74.0, 0.62)).y - 0.45);
    low = mix(min(low, -12.0), low, smoothstep(18.0, 46.0, r)); if (bridge > 0.0) low = mix(low, -1.6 - 1.6 * pow(abs(p.y) / 6.0, 2.0), bridge * smoothstep(9.0, 4.5, abs(p.y)) * smoothstep(13.0, 19.0, abs(p.x)) * smoothstep(150.0, 90.0, abs(p.x)));
    if (named > 0.0) low = mix(low, -14.0, named * smoothstep(58.0, 40.0, length(p - vec2(${NAME.x.toFixed(1)}, ${NAME.z.toFixed(1)})))); return low;
  }
  float heapAt(vec3 p, float fine) {
    vec3 run = p + vec3(time * 0.55, -time * 0.10, time * 0.22); float heap = (topAt(p.xz) - p.y) / 5.5 + (texture(heaps, run / 46.0).y - 0.48) * 1.9; if (fine > 0.0) heap += ((texture(heaps, run / 14.0 + 0.3).y - 0.48) * 0.62 + (texture(heaps, run / 4.6 + 0.7).y - 0.48) * 0.20) * fine; return heap;
  }
  // the light that the clouds hold themselves: the name, the lit inside, the flower
  vec3 innerAt(vec3 p) {
    vec3 light = vec3(0.0); vec2 q = p.xz;
    if (glow > 0.0) { float seat = texture(heaps, vec3((q + vec2(time * 0.55, time * 0.22)) / 120.0, 0.15 + time * 0.004)).y, r = length(q); light += sideTint(q.x + 14.0 * sin(q.y * 0.05)) * glow * (0.10 + 1.5 * smoothstep(0.42, 0.72, seat)) * (0.8 + 0.35 * beat) * smoothstep(620.0, 160.0, r); }
    if (bridge > 0.0) light += sideTint(q.x) * bridge * exp(-q.y * q.y / 30.0) * smoothstep(150.0, 70.0, abs(q.x)) * (0.65 + 0.35 * sin(abs(q.x) * 0.35 - time * 2.4)) * 0.9;
    if (bloomed > 0.0) {
      float r = length(q), turn = atan(q.x, -q.y) + 0.10 * sin(r * 0.10 - time * 0.3) + 0.003 * r, petal = cos(turn * 6.0), edge = 58.0 + 12.0 * abs(petal), vein = pow(1.0 - abs(2.0 * fract(turn * 6.0 / 3.14159 * 2.5 + 0.008 * r) - 1.0), 6.0), body = smoothstep(0.12, 0.50, abs(petal)) * smoothstep(17.0, 24.0, r) * smoothstep(edge + 3.0, edge - 3.0, r), second = smoothstep(0.25, 0.05, abs(petal)) * smoothstep(50.0, 58.0, r) * smoothstep(92.0, 80.0, r);
      light += sideTint(q.x) * bloomed * (body * (0.35 + 0.9 * smoothstep(20.0, 64.0, r) * smoothstep(0.1, 1.0, abs(petal)) + 0.5 * vein) + second * 0.45) * (0.85 + 0.3 * beat);
    }
    return light;
  }
  float nameAt(vec2 q) { vec2 at = vec2((q.x - ${NAME.x.toFixed(1)}) / ${NAME.wide.toFixed(1)} + 0.5, 0.5 - (q.y - ${NAME.z.toFixed(1)}) / ${NAME.deep.toFixed(1)}) + 0.006 * vec2(sin(q.y * 0.3 + time * 0.6), cos(q.x * 0.3 + time * 0.5)); return at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 ? 0.0 : texture2D(letters, at).a; }
  // \`deep\`: how far inside of the cloud the place lies
  vec3 cloudAt(vec3 p, float deep, float fine) {
    float ahead = heapAt(p + sunWay * 3.2, fine), sun = exp(-max(ahead + 0.15, 0.0) * 1.7), up_ = smoothstep(-24.0, -4.0, p.y); vec3 colour = mix(cloudDark, mix(cloudDark, cloudLit, 0.55), up_) + cloudLit * sunColour * sun * 0.62;
    vec3 beams = beamsAt(p); colour += beams * (0.55 + 0.75 * exp(-max(deep, 0.0) * 1.2)) * 1.25; colour += innerAt(p) * (0.30 + 0.70 * smoothstep(0.0, 0.8, deep)) * (1.0 - 0.35 * sun);
    if (named > 0.0) { float in_ = nameAt(p.xz) * named; colour = mix(colour * (1.0 - 0.30 * named * smoothstep(60.0, 40.0, length(p.xz))), GOLD * 1.35 + 0.22 + 0.25 * sun, in_ * 0.92); }
    return colour;
  }
  vec3 hazeAt(vec3 to) { return mix(skyLow, skyTop, 0.10) + sunColour * 0.22 * pow(max(dot(normalize(to), sunWay), 0.0), 9.0); }

  vec3 upLight(vec3 world) { return sideTint(world.x) * (glow * 0.55 + bridge * 0.25 + bloomed * 0.3) * exp(-max(world.y, 0.0) * 0.05); }
  vec3 lampLight(vec3 n, vec3 world, float round_) {
    vec3 toA = normalize(lampA - world), toB = normalize(lampB - world); return GOLD * fanAt(world, lampA, aimA, powerA) * (round_ + (1.0 - round_) * max(dot(n, toA), 0.0)) + SILVER * fanAt(world, lampB, aimB, powerB) * (round_ + (1.0 - round_) * max(dot(n, toB), 0.0));
  }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) { return own * (mix(skyLow, skyTop, 0.45 + 0.35 * n.y) * (0.62 + 0.22 * n.y) + vec3(0.035, 0.040, 0.055) + sunColour * (0.06 + 1.10 * max(dot(n, sunWay), 0.0)) + lampLight(n, world, 0.35) * 1.9 + upLight(world) * (0.75 - 0.45 * n.y)); }
  vec3 throughIt(vec3 own, vec3 n, vec3 world) { return own * (sunColour * (0.08 + 0.80 * max(-dot(n, sunWay), 0.0)) + lampLight(-n, world, 0.5) * 1.5 + upLight(world) * 0.45 * max(n.y, 0.0)); }
  vec3 intoAir(vec3 colour, vec3 world) {
    vec3 to = world - cameraPosition; float far = length(to); if (world.y < 1.0 && world.y > -40.0) { float deep = heapAt(world, 0.7); colour = mix(colour, cloudAt(world, deep, 0.7), smoothstep(-0.55, 0.45, deep)); }
    return clamp(mix(hazeAt(to), colour, exp(-far * murk)), 0.0, 4.0);
  }`;

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value}), pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024}).getContext("2d");
  pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "700 330px Arial, sans-serif"; pen.letterSpacing = "30px"; pen.scale(1, 1.42);
  pen.fillText("PJ", 527, 192, 990);
  pen.fillText("ABSI", 527, 545, 990);

  return {letters: {value: new THREE.CanvasTexture(pen.canvas)}, heaps: {value: buildHeapNoise(31)}, time: number(0), beat: number(0), murk: number(0.0024), stars: number(0), glow: number(0), bridge: number(0), named: number(0), bloomed: number(0), wind: number(1),
    skyTop: colour(0x6f7f96), skyLow: colour(0xc9ccd6), cloudLit: colour(0xf4f2f4), cloudDark: colour(0x7c879c), sunColour: colour(0xfff0dc), sunWay: {value: new THREE.Vector3(-0.4, 0.35, -0.8).normalize()},
    lampA: {value: new THREE.Vector3(-24, 34, -58)}, lampB: {value: new THREE.Vector3(110, 34, -240)}, aimA: {value: new THREE.Vector2(1, 0)}, aimB: {value: new THREE.Vector2(1, 0)}, powerA: number(0), powerB: number(0)};
}

// `cloudsBefore`: the clouds between the eye and a place `end` far away in the direction `w`: their light, how much is still `left` of what lies behind them, and how far one came. `veiled`:
// the colour of a stone that stands in the clouds: they thicken before it, so that its lower end is never seen
export const CLOUDS = `
  const float ROOF = -1.0, CELLAR = -34.0;
  vec3 cloudsBefore(vec3 w, float end, out float left, out float t) {
    vec3 sum = vec3(0.0); left = 1.0; t = max((ROOF - cameraPosition.y) / w.y, 0.0); t += hash2(gl_FragCoord.xy * 0.37) * (0.3 + t * 0.010);
    for (int i = 0; i < 72; i++) {
      if (t > end || left < 0.02) break; vec3 p = cameraPosition + w * t; float fine = smoothstep(420.0, 120.0, t), deep = heapAt(p, fine), least = 0.35 + t * 0.011;
      if (deep > 0.0) { float thick = 1.0 - exp(-min(deep * 2.4, 2.2) * least * 1.25 / (1.0 + t * 0.012)); vec3 own = cloudAt(p, deep, fine); own = mix(hazeAt(w), own, exp(-t * murk)); sum += left * thick * own; left *= 1.0 - thick; t += least; }
      else t += max(least, min(-deep * 3.2, 14.0 + t * 0.12));
    }
    return sum;
  }
  vec3 veiled(vec3 colour, vec3 world) {
    vec3 to = world - cameraPosition; float far = length(to), left = 1.0, t; vec3 w = to / far, hazy = mix(hazeAt(to), colour, exp(-far * murk)); if (w.y > -0.0015 || world.y > ROOF) return clamp(hazy, 0.0, 4.0);
    vec3 sum = cloudsBefore(w, far, left, t); return clamp(sum + left * hazy, 0.0, 4.0);
  }`;

// The sky, and in it the sea of clouds: each ray that goes down is followed through the heaps until they are too thick to see through
export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    uniforms: air, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} ${CLOUDS} varying vec3 way;
      void main() {
        vec3 w = normalize(way), colour = airAt(w, 1.0);
        if (w.y < -0.0015) {
          float end = min((CELLAR - cameraPosition.y) / w.y, 1400.0), left, t; vec3 sum = cloudsBefore(w, end, left, t);
          // below the heaps, and where they end in the distance
          vec3 floor_ = mix(hazeAt(w), cloudDark * 0.85, exp(-min(t, end) * murk)); colour = mix(colour, sum + left * floor_, smoothstep(-0.0015, -0.010, w.y));
        }
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

// The beams as one sees them in the air: long soft bands that always face the eye, two for each lamp. `set(eye)` turns them and strengthens a lamp that shines into the eye
export function buildBeams(air) {
  const spot = [], list = [];
  for (const number of [0, 1, 2, 3]) { const start = spot.length / 3; for (let row = 0; row <= 40; row += 1) for (const side of [-1, 1]) spot.push((row / 40) ** 1.6, side, number); for (let row = 0; row < 40; row += 1) { const at = start + row * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); } }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  const bands = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: air, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform vec3 lampA, lampB; uniform vec2 aimA, aimB; varying vec2 vAt; varying float vNumber; varying vec3 vWorld;
      void main() { float number = position.z; bool isA = number < 1.5; vec3 lamp = isA ? lampA : lampB; vec2 aim = (isA ? aimA : aimB) * (mod(number, 2.0) < 0.5 ? 1.0 : -1.0); float far = 1.4 + position.x * 330.0; vec3 way = normalize(vec3(aim.x, -0.045, aim.y)), at = lamp + way * far, side = cross(way, cameraPosition - at); side = length(side) > 1e-4 ? normalize(side) : vec3(0.0, 1.0, 0.0); vWorld = at + side * position.y * (0.9 + far * 0.048); vAt = vec2(far, position.y); vNumber = number; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `${NOISE} ${AIR} varying vec2 vAt; varying float vNumber; varying vec3 vWorld;
      void main() { bool isA = vNumber < 1.5; float across = exp(-vAt.y * vAt.y * 5.5) - 0.004, core = exp(-vAt.y * vAt.y * 40.0), dust = 0.70 + 0.60 * noise2(vec2(vAt.x * 0.07 - time * 0.4, vAt.y * 2.0 + vNumber * 9.0)), far = length(vWorld - cameraPosition), long_ = exp(-vAt.x * 0.0105) * smoothstep(0.0, 3.0, vAt.x); gl_FragColor = vec4((isA ? GOLD : SILVER) * (isA ? powerA : powerB) * (across * 0.34 + core * 0.22 * exp(-vAt.x * 0.02)) * dust * long_ * smoothstep(3.0, 18.0, far) * exp(-far * murk * 0.6), 1.0); }`}));
  bands.renderOrder = 6;
  const flare = [["lampA", "aimA", "powerA"], ["lampB", "aimB", "powerB"]].map(([lamp, aim, power], number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {...air, own: air[lamp], strong: {value: 0}, size: {value: 1}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "uniform vec3 own; uniform float size; varying vec2 vAt; void main() { vAt = position.xy; vec4 eye = viewMatrix * vec4(own, 1.0); eye.xy += position.xy * size; eye.z += 2.6; gl_Position = projectionMatrix * eye; }",
      fragmentShader: `uniform float strong; varying vec2 vAt; void main() { float r = length(vAt), ray = pow(max(1.0 - abs(vAt.y) * 9.0, 0.0), 2.0) * exp(-abs(vAt.x) * 4.5); gl_FragColor = vec4(${number ? "vec3(0.70, 0.86, 1.0)" : "vec3(1.0, 0.74, 0.38)"} * strong * smoothstep(1.0, 0.0, r) * (1.3 * exp(-r * r * 90.0) + 0.40 * exp(-r * 5.5) + 0.35 * ray), 1.0); }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = 6.1;

    return {mesh, lamp, aim, power};
  });
  bands.frustumCulled = false;

  return {meshList: [bands, ...flare.map(({mesh}) => mesh)], set(eye) {
    for (const {mesh, lamp, aim, power} of flare) {
      const at = air[lamp].value, x = eye.x - at.x, z = eye.z - at.z, far = Math.max(0.01, Math.hypot(x, z)), along = Math.abs((x * air[aim].value.x + z * air[aim].value.y) / far), into = Math.max(0, (along - 0.955) / 0.045) ** 2;
      mesh.material.uniforms.strong.value = air[power].value * (0.55 + 1.5 * into);
      mesh.material.uniforms.size.value = (4.5 + 0.055 * far) * (1 + 1.1 * into);
      mesh.visible = air[power].value > 0.003;
    }
  }};
}
