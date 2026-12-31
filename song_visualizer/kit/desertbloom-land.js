// The desert of Rain Remembers Me: dunes with a dry stream bed between them, the thin sheet of rain water she dances on, the sky with its rain clouds, and the rain.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

export const POOL = {x: 0, z: 0, wide: 21, deep: 17};     // the water, its height is 0
export const WIND = [0.82, 0.57];                         // where the dunes walk to
const REACH = 430, GRID = 300;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// The middle of the stream bed at a depth of the picture. It runs through the pool and away to both sides of the land
export const streamAt = (z) => 15 * Math.sin(z * 0.022) + 7 * Math.sin(z * 0.047) * smooth(0, 60, Math.abs(z));
export const poolShare = (x, z) => Math.hypot((x - POOL.x) / POOL.wide, (z - POOL.z) / POOL.deep);

// A dune climbs slowly on the side of the wind and falls steeply behind its crest
function dune(x, z, long, bendA, bendB) {
  const along = (x * WIND[0] + z * WIND[1]) / long, across = (-x * WIND[1] + z * WIND[0]) / long;
  const place = along + bendA * Math.sin(across * 1.7 + 0.6) + bendB * Math.sin(across * 3.9 + along * 0.8), share = place - Math.floor(place);
  const crest = 0.72 + 0.28 * Math.sin(across * 1.1 + Math.floor(place) * 2.3);

  return crest * (share < 0.7 ? smooth(0, 1, share / 0.7) * 0.5 + (share / 0.7) ** 2 * 0.5 : ((1 - share) / 0.3) ** 1.25);
}

export function landAt(x, z) {
  const away = Math.abs(x - streamAt(z)), far = Math.hypot(x, z);
  const open = Math.max(smooth(1.0, 2.4, poolShare(x, z)), 0) * smooth(7, 34, away);
  const high = dune(x, z, 78, 0.34, 0.11) * (5 + 9 * smooth(40, 170, far)) + dune(x + 31, z - 12, 27, 0.4, 0.16) * 1.6 + smooth(150, 380, far) * (16 + 10 * Math.sin(x * 0.017 + 1) * Math.cos(z * 0.013));
  // small banks along the stream, and the bed a little under the water
  const bank = 0.9 * Math.exp(-(((away - 11) / 5) ** 2)) * smooth(1.05, 1.4, poolShare(x, z));

  return mix(-0.42 + 0.30 * smooth(0.75, 1.25, poolShare(x, z)) + 0.25 * smooth(2, 7, away) * smooth(1, 1.5, poolShare(x, z)), high + 0.2, open) + bank;
}

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// The colour of the sky in a direction. The water asks the same function, so it mirrors the very sky above it
const SKY = `
  uniform vec3 skyTop, skyMiddle, skyLow, sunSky, cloudDark, cloudLight, sunWay; uniform float cloudy, stars, rainVeil, sunDisc, time;
  vec3 skyAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), near_ = max(dot(w, sunWay), 0.0);
    vec3 colour = mix(skyLow, skyMiddle, smoothstep(0.0, 0.24, h));
    colour = mix(colour, skyTop, smoothstep(0.16, 0.8, h));
    colour += sunSky * (pow(near_, 9.0) * 0.28 + pow(near_, 70.0) * 0.45 + smoothstep(0.99905, 0.9994, near_) * 2.4 * sunDisc * fine);
    // clouds hang on a flat ceiling, so they grow small towards the edge of the land; their undersides are dark and the side to the sun is lit
    vec2 flat_ = w.xz / (h + 0.16);
    vec2 p = flat_ * 0.62 + vec2(time * 0.006, time * 0.003);
    float body = fbm2(p + fbm2(p * 1.8 + 5.0) * 0.55), toSun = fbm2(p + sunWay.xz * 0.16 + fbm2(p * 1.8 + 5.0 + sunWay.xz * 0.2) * 0.55);
    float cover_ = smoothstep(0.80 - cloudy * 0.55, 1.02 - cloudy * 0.42, body), lit = clamp(0.42 + (body - toSun) * 4.2, 0.0, 1.0);
    vec3 cloud = mix(cloudDark, cloudLight, lit * (0.35 + 0.65 * (1.0 - smoothstep(0.55, 0.9, body)))) + sunSky * pow(near_, 5.0) * 0.45 * (1.0 - smoothstep(0.5, 0.85, body));
    colour = mix(colour, cloud, cover_ * smoothstep(0.015, 0.14, h) * 0.94);
    // veils of rain that hang under the clouds far away
    float round_ = atan(w.x, -w.z), veil = smoothstep(0.45, 0.8, noise2(vec2(round_ * 2.6 + 3.0, time * 0.01))) * (0.75 + 0.25 * noise2(vec2(round_ * 60.0 + h * 26.0, h * 3.0)));
    colour = mix(colour, mix(cloudDark, skyLow, 0.35), veil * rainVeil * smoothstep(0.34, 0.05, h) * 0.75);
    vec2 cell = vec2(atan(w.x, w.z) * 120.0, asin(clamp(w.y, -1.0, 1.0)) * 120.0); float one = hash2(floor(cell));
    colour += vec3(0.85, 0.88, 1.0) * step(0.972, one) * smoothstep(0.30, 0.04, length(fract(cell) - 0.5)) * stars * (1.0 - cover_) * smoothstep(0.05, 0.25, h) * (0.55 + 0.45 * sin(time * 1.7 + one * 90.0)) * fine;
    return colour;
  }`;

export function buildSkyLight() {
  const colour = () => ({value: new THREE.Color()});
  return {skyTop: colour(), skyMiddle: colour(), skyLow: colour(), sunSky: colour(), cloudDark: colour(), cloudLight: colour(), cloudy: {value: 0.6}, stars: {value: 0}, rainVeil: {value: 0}, sunDisc: {value: 1}, time: {value: 0}};
}

export function buildSky(sky, light) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), new THREE.ShaderMaterial({
    uniforms: {...sky, sunWay: light.sunWay}, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${NOISE} ${SKY} varying vec3 way; void main() { gl_FragColor = vec4(skyAt(normalize(way), 1.0), 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

// `grown`: {from, speed}: the wave of blossom that colours the far dunes, where single flowers would be smaller than a point
export function buildGround(light, more) {
  const side = [];
  for (let step = 0; step <= GRID; step += 1) { const share = step / GRID * 2 - 1; side.push(Math.sign(share) * (Math.abs(share) * 60 + Math.abs(share) ** 3 * (REACH - 60))); }
  const count = (GRID + 1) ** 2, spot = new Float32Array(count * 3), normal = new Float32Array(count * 3), shade = new Float32Array(count), list = [];
  const n = V(), sunFlat = more.sunFlat;
  side.forEach((z, row) => side.forEach((x, col) => {
    const at = row * (GRID + 1) + col, y = landAt(x, z), step = 0.35 + Math.hypot(x, z) * 0.006;
    spot.set([x, y, z], at * 3);
    n.set(landAt(x - step, z) - landAt(x + step, z), step * 2, landAt(x, z - step) - landAt(x, z + step)).normalize();
    normal.set([n.x, n.y, n.z], at * 3);
    // how steep one must look up towards the sun to see over the dunes: below that slope this place lies in their shadow
    let steepest = 0;
    for (let far = 1.5; far < 120; far *= 1.22) steepest = Math.max(steepest, (landAt(x + sunFlat[0] * far, z + sunFlat[1] * far) - y) / far);
    shade[at] = steepest;
  }));
  for (let row = 0; row < GRID; row += 1) for (let col = 0; col < GRID; col += 1) { const at = row * (GRID + 1) + col; list.push(at, at + GRID + 1, at + 1, at + 1, at + GRID + 1, at + GRID + 2); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spot, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("shade", new THREE.BufferAttribute(shade, 1));
  geometry.setIndex(list);
  const uniforms = {...light, sand: {value: new THREE.Color(0xc98a52)}, violet: {value: new THREE.Color(0x7a3cc4)}, gold: {value: new THREE.Color(0xf2ac22)}, green: {value: new THREE.Color(0x55703a)},
                    wave: {value: 0}, coat: {value: 0}, dry: {value: 1}, rain: {value: 0}, dropList: {value: Array.from({length: 16}, () => new THREE.Vector4(0, 0, -99, 0))}, lampList: {value: Array.from({length: 4}, () => new THREE.Vector4(0, 0, 0, 0))}, level: {value: 0}, lamp: {value: new THREE.Color(1, 0.7, 0.3)}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "attribute float shade; varying vec3 vWorld, vNormal_; varying float vShade; void main() { vWorld = position; vNormal_ = normal; vShade = shade; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE}
      uniform float now, wet, wave, coat, dry, rain, fogNear, fogFar, glow, level; uniform vec3 sunWay, sunColour, skyColour, groundColour, fog, sand, violet, gold, green, lamp; uniform vec4 dropList[16], lampList[4];
      varying vec3 vWorld, vNormal_; varying float vShade;
      float stream(float z) { return 15.0 * sin(z * 0.022) + 7.0 * sin(z * 0.047) * smoothstep(0.0, 60.0, abs(z)); }
      // the cracks of dry clay: how far a place is from the edge between two plates, and the plate's own number
      vec2 plates(vec2 p) {
        vec2 i = floor(p), f = fract(p); float first = 9.0, second = 9.0, id = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 c = vec2(float(x), float(y)), o = vec2(hash2(i + c), hash2(i + c + 17.3)) * 0.86 + 0.07; float d = length(c + o - f);
          if (d < first) { second = first; first = d; id = hash2(i + c + 5.1); } else if (d < second) second = d;
        }
        return vec2(second - first, id);
      }
      // small flowers on the dunes: round spots of violet and gold in drifts, too far away to be a flower of their own
      vec4 carpet(vec2 p, float size, float far) {
        // bent before it is divided, so that no rows show, and each spot stays inside of its own cell
        vec2 q = p / size + 1.7 * vec2(noise2(p * 0.31 / size), noise2(p * 0.31 / size + 50.0)), i = floor(q), f = fract(q) - 0.5; float one = hash2(i + 3.3), two = hash2(i + 8.9);
        float drift = fbm2(p * 0.045 + 2.0), here = step(1.0 - smoothstep(0.34, 0.62, drift) * 0.92, one), big = 0.13 + 0.15 * hash2(i + 6.1);
        vec2 own_ = f - (vec2(two, hash2(i + 1.7)) - 0.5) * (0.96 - 2.0 * big);
        float spot_ = smoothstep(big, big * 0.55, length(own_) * (1.0 + 0.16 * sin(atan(own_.y, own_.x) * 5.0 + one * 9.0)));
        vec3 colour = mix(violet, gold, smoothstep(0.47, 0.59, fbm2(p * 0.03 + 21.0) + (one - 0.5) * 0.18)) * (0.7 + 0.6 * two);
        return vec4(colour, here * mix(spot_, 0.42, far));
      }
      void main() {
        vec2 p = vWorld.xz; vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_); float away = length(cameraPosition - vWorld), bed = abs(p.x - stream(p.y));
        float pool = length(p / vec2(${POOL.wide}.0, ${POOL.deep}.0));
        // under the water the land is open, and buildBed lies there: so the flowers that stand mirrored below the water are not hidden by the ground
        if (pool + (fbm2(p * 0.16) - 0.5) * 0.42 + (noise2(p * 1.3) - 0.5) * 0.04 < level - 0.04) discard;
        float inBed = smoothstep(10.0, 5.0, bed) * smoothstep(0.9, 1.15, pool) + smoothstep(1.25, 0.95, pool); inBed = min(inBed, 1.0);
        // ripples the wind drew: lines across it that split and join, gone where they would be finer than a point
        float along = dot(p, vec2(${WIND[0]}, ${WIND[1]})), bend = fbm2(p * 0.22) * 3.6 + fbm2(p * 0.05) * 7.0, ripple = sin(along * 5.2 + bend * 2.2), fine = 1.0 - smoothstep(10.0, 46.0, away);
        float sharp = pow(0.5 + 0.5 * ripple, 1.6), here_ = (1.0 - inBed) * (0.45 + 0.55 * noise2(p * 0.13)) * fine;
        n = normalize(n + vec3(${WIND[0]}, 0.0, ${WIND[1]}) * cos(along * 5.2 + bend * 2.2) * 0.24 * here_ + (vec3(noise2(p * 7.0), 0.5, noise2(p * 7.0 + 9.0)) - 0.5) * 0.22 * fine);
        vec3 own = sand * (0.80 + 0.34 * fbm2(p * 0.4 + 7.0)) * mix(1.0, 0.86 + 0.22 * sharp, here_);
        own = mix(own, own * vec3(1.10, 0.92, 0.80), smoothstep(0.35, 0.75, fbm2(p * 0.02)));
        // the bed: clay in plates, pale and cracked while it is dry
        vec2 plate = plates(p * 0.62 + fbm2(p * 0.5) * 0.5), small = plates(p * 2.3); float crack = smoothstep(0.10, 0.015, plate.x) + 0.45 * smoothstep(0.10, 0.02, small.x) * (1.0 - smoothstep(6.0, 26.0, away));
        vec3 clay = sand * vec3(0.92, 0.94, 0.98) * (0.86 + 0.30 * plate.y) * (0.9 + 0.2 * noise2(p * 6.0));
        clay *= 1.0 - 0.80 * min(crack, 1.0) * dry; own = mix(own, clay, inBed * (0.35 + 0.65 * dry));
        n = normalize(mix(n, vec3(0.0, 1.0, 0.0), inBed * 0.4));
        // wet ground is darker and mirrors the sky; the first drops leave single dark spots
        float damp = wet * (0.55 + 0.45 * inBed);
        for (int i = 0; i < 16; i++) { float age = now - dropList[i].z; if (age < 0.0 || dropList[i].w <= 0.0) continue; float r = length(p - dropList[i].xy) + (noise2(p * 3.0) - 0.5) * 0.35; damp = max(damp, smoothstep(0.08, -0.12, r - dropList[i].w * (1.0 - exp(-age * 2.6)))); }
        own *= mix(vec3(1.0), vec3(0.52, 0.50, 0.55), damp);
        float day = dot(n, sunWay), slope = sunWay.y / max(length(sunWay.xz), 0.05), seen = smoothstep(vShade - 0.05, vShade + 0.05, slope);
        vec3 light = skyColour * (0.55 + 0.45 * n.y) + sunColour * max(day, 0.0) * seen;
        vec3 colour = own * light;
        colour += sunColour * seen * step(0.985, hash2(floor(p * 60.0))) * pow(max(dot(normalize(sunWay + view), normalize(n + (vec3(hash2(floor(p * 60.0) + 1.0), 1.0, hash2(floor(p * 60.0) + 2.0)) - 0.5) * 0.9)), 0.0), 40.0) * fine * 0.8 * (1.0 - damp);
        float glance = pow(1.0 - max(dot(n, view), 0.0), 4.0);
        colour = mix(colour, skyColour * 0.9 + sunColour * 0.25 * pow(max(dot(reflect(-view, n), sunWay), 0.0), 12.0), glance * damp * 0.55);
        // the coat of flowers, behind the wave that runs outward from the pool; young green runs ahead of it
        float far = length(p), front = wave - far - (fbm2(p * 0.06) - 0.5) * 26.0, onLand = smoothstep(1.02, 1.3, pool) * smoothstep(3.0, 9.0, bed) * coat;
        if (onLand > 0.0) {
          float drift = fbm2(p * 0.045 + 2.0);
          colour = mix(colour, green * (0.7 + 0.6 * noise2(p * 2.4)) * light, smoothstep(-16.0, 2.0, front) * onLand * smoothstep(0.30, 0.58, drift) * 0.62);
          vec4 one = carpet(p, 0.62, smoothstep(26.0, 80.0, away)), two = carpet(p + 40.0, 1.15, smoothstep(60.0, 150.0, away)); float in_ = smoothstep(0.0, 14.0, front) * onLand * smoothstep(12.0, 26.0, away);   // close by they are only flat spots
          vec3 bloomLight = light * 1.25 + sunColour * 0.35 * seen * pow(max(dot(-view, sunWay), 0.0), 2.0);
          colour = mix(colour, two.rgb * bloomLight, two.a * in_ * 0.9); colour = mix(colour, one.rgb * bloomLight, one.a * in_ * (0.95 - 0.35 * smoothstep(50.0, 140.0, away)));
          colour += mix(violet, gold, 0.6) * exp(-front * front * 0.012) * onLand * step(-30.0, front) * 0.35 * (0.6 + glow);
        }
        for (int i = 0; i < 4; i++) if (lampList[i].w > 0.002) { vec3 to = lampList[i].xyz - vWorld; colour += own * lamp * lampList[i].w * (0.3 + 0.7 * max(dot(n, normalize(to)), 0.0)) / (1.0 + dot(to, to) * 0.05); }
        colour = mix(colour, fog, smoothstep(fogNear, fogFar, away));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return {mesh, uniforms};
}

// The rippled sand one sees through the water, only where the water has come (`level`). It leaves no trace in the depth of the picture, so all that is mirrored
// under the water is drawn over it
export function buildBed(light, {sand, level}) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1.35, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {...light, sand, level}, depthWrite: false,
    vertexShader: "varying vec3 vWorld; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `${NOISE} uniform vec3 sand, sunColour, skyColour, sunWay; uniform float now, level; varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        // seen aslant, the bed reaches a little under the bank
        if (length(p / vec2(${POOL.wide}.0, ${POOL.deep}.0)) + (fbm2(p * 0.16) - 0.5) * 0.42 + (noise2(p * 1.3) - 0.5) * 0.04 > level + 0.03) discard;
        float bend = fbm2(p * 0.3) * 5.0, ripple = sin(p.x * 2.1 + p.y * 3.4 + bend * 2.0);
        // light that the moving water gathers into thin nets on the sand
        vec2 q = p * 0.9 + vec2(noise2(p * 0.8 + now * 0.22), noise2(p * 0.8 - now * 0.19 + 9.0)) * 1.6; float net = pow(1.0 - abs(noise2(q) * 2.0 - 1.0), 7.0);
        vec3 colour = sand * vec3(0.50, 0.49, 0.54) * (0.78 + 0.18 * ripple + 0.3 * noise2(p * 3.0)) * (skyColour * 0.9 + sunColour * (0.45 * sunWay.y + net * 0.35));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.scale.set(POOL.wide, 1, POOL.deep);
  mesh.position.set(POOL.x, -0.42, POOL.z);
  mesh.renderOrder = 0.5;
  mesh.frustumCulled = false;

  return mesh;
}

// The thin sheet of rain on the sand. It lets the bed and what stands mirrored under it show through, and carries the rings of the falling rain
export function buildWater(sky, light) {
  const uniforms = {...sky, sunWay: light.sunWay, sunColour: light.sunColour, now: light.now, fog: light.fog, level: {value: 0}, rain: {value: 0}, deep: {value: new THREE.Color(0x26303a)}};
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1.35, 120).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vWorld; varying vec2 vDisc; void main() { vDisc = position.xz; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `${NOISE} ${SKY} uniform float now, level, rain; uniform vec3 deep, sunColour, fog; varying vec3 vWorld; varying vec2 vDisc;
      // rings of single drops: each cell of the water gets a drop at a time of its own. Returns the slope of the water
      vec2 dropRings(vec2 p, float size, float pace, out float crest) {
        vec2 q = p / size, slope = vec2(0.0); crest = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 i = floor(q) + vec2(float(x), float(y)); float one = hash2(i + 2.7), clock = now * pace + one * 9.0, turn = floor(clock), age = fract(clock);
          vec2 at = i + 0.5 + 0.7 * (vec2(hash2(i + turn), hash2(i + turn + 7.7)) - 0.5), away = q - at; float r = length(away), off = r - age * 1.05;
          float here = step(1.0 - rain, hash2(i + turn * 1.3 + 4.4)) * (1.0 - age) * (1.0 - age), w = exp(-off * off * 260.0) * here;
          slope += away / max(r, 0.01) * w * sign(off); crest += w;
        }
        return slope;
      }
      void main() {
        vec2 p = vWorld.xz; vec3 look = normalize(vWorld - cameraPosition); float away = length(vWorld - cameraPosition), crestA, crestB;
        vec2 slope = dropRings(p, 2.4, 0.55, crestA) * 0.5 + dropRings(p + 31.0, 1.1, 0.9, crestB) * 0.35 * (1.0 - smoothstep(16.0, 40.0, away));
        slope += (vec2(noise2(p * 0.9 + now * 0.35), noise2(p * 0.9 + 40.0 - now * 0.3)) - 0.5) * 0.035;
        vec3 n = normalize(vec3(-slope.x * 0.5, 1.0, -slope.y * 0.5)), back = reflect(look, n); back.y = abs(back.y) + 0.004;
        float glance = 0.10 + 0.90 * pow(1.0 - clamp(-look.y, 0.0, 1.0), 3.2);
        vec3 mirrored = skyAt(normalize(back), 0.6);
        vec3 colour = mirrored + sunColour * (crestA + crestB * 0.6) * 0.16;
        // the edge creeps over the sand as the water rises
        float edge = length(vDisc) + (fbm2(p * 0.16) - 0.5) * 0.42 + (noise2(p * 1.3) - 0.5) * 0.04, in_ = smoothstep(level, level - 0.05, edge), rim = smoothstep(0.05, 0.0, abs(edge - level + 0.03)) * in_;
        colour += (sunColour * 0.18 + mirrored * 0.25) * rim;
        gl_FragColor = vec4(mix(deep, colour, 0.35 + 0.65 * glance), in_ * clamp(0.34 + glance * 0.52 + (crestA + crestB) * 0.25, 0.0, 0.93));
      }`,
  }));
  mesh.scale.set(POOL.wide, 1, POOL.deep);
  mesh.position.set(POOL.x, 0, POOL.z);
  mesh.renderOrder = 1.5;
  mesh.frustumCulled = false;

  return {mesh, uniforms};
}

// Falling rain as thin lines round the camera. `strong` 0 to 1 says how many of them fall
export function buildRain(most, light) {
  const spot = new Float32Array(most * 4 * 3), own = new Float32Array(most * 4 * 4), list = [];
  for (let number = 0; number < most; number += 1) {
    const chance = [0, 1, 2, 3].map((salt) => { const value = Math.sin((number + 1) * 12.9898 + salt * 78.233) * 43758.5453; return value - Math.floor(value); });
    for (let corner = 0; corner < 4; corner += 1) { spot.set([corner % 2 * 2 - 1, corner > 1 ? 1 : 0, 0], (number * 4 + corner) * 3); own.set(chance, (number * 4 + corner) * 4); }
    const at = number * 4;
    list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spot, 3));
  geometry.setAttribute("own", new THREE.BufferAttribute(own, 4));
  geometry.setIndex(list);
  const uniforms = {now: light.now, sunColour: light.sunColour, skyColour: light.skyColour, strong: {value: 0}, slow: {value: 1}, box: {value: 34}, tint: {value: new THREE.Color(1, 1, 1)}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float now, strong, slow, box; attribute vec4 own; varying vec2 vAt; varying float vShine;
      void main() {
        float speed = (15.0 + 6.0 * own.w) * slow, high = 30.0;
        vec3 at = vec3(own.x, own.y, own.z) * vec3(box, high, box); at.y -= now * speed; at.x += now * 1.2;
        vec3 low = vec3(cameraPosition.x - box * 0.5, -1.0, cameraPosition.z - box * 0.5);
        at = low + mod(at - low, vec3(box, high, box));
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - at)); float away = length(cameraPosition - at);
        float long_ = 0.9 * (0.6 + 0.6 * own.w) * (0.35 + 0.65 * slow);
        vec3 place = at + side * position.x * max(0.008, away * 0.00075) + vec3(-0.06, 1.0, 0.0) * position.y * long_;
        vAt = position.xy; vShine = step(own.w, strong) * smoothstep(1.5, 5.0, away) * smoothstep(box * 0.5, box * 0.3, away) * (0.4 + 0.6 * own.x);
        gl_Position = vShine > 0.0 ? projectionMatrix * viewMatrix * vec4(place, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: "uniform vec3 sunColour, skyColour, tint; varying vec2 vAt; varying float vShine; void main() { gl_FragColor = vec4((skyColour * 0.30 + sunColour * 0.22) * tint * vShine * (1.0 - abs(vAt.x)) * smoothstep(0.0, 0.15, vAt.y) * (1.0 - vAt.y * 0.75), 1.0); }",
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;

  return {mesh, uniforms};
}

// A colour of the air at a moment: `moodDict` holds the rows, `timeList` [[second, row], ...]. Colours and numbers flow from one row to the next
export function readMood(moodDict, timeList, t) {
  let at = 0;
  while (at < timeList.length - 2 && timeList[at + 1][0] <= t) at += 1;
  const from = moodDict[timeList[at][1]], to = moodDict[timeList[at + 1][1]], share = smooth(0, 1, clamp((t - timeList[at][0]) / Math.max(0.01, timeList[at + 1][0] - timeList[at][0]))), found = {};
  for (const [name, value] of Object.entries(from)) {
    found[name] = Array.isArray(value) ? new THREE.Color(value[0]).multiplyScalar(value[1] ?? 1).lerp(new THREE.Color(to[name][0]).multiplyScalar(to[name][1] ?? 1), share) : mix(value, to[name], share);
  }

  return found;
}
