// The plain `tornado` dances over: fields, a road, a lake that mirrors her, corn that bows to her and rises band by band, poplars, a farm, a
// village and a wind mill. All of it stands on its own spot; only what grows or hangs moves in her wind.
import * as THREE from "three";
import {Builder, makeBuiltMaterial} from "./tornado-build.js";
import {GLSL_LIGHT, GLSL_NOISE} from "./tornado-light.js";
import {GLSL_LINE} from "./tornado-wind.js";

// What stands where in each place she comes to. `lake`: its middle and its two half widths; `corn`: the field's near corner and its depth
export const PLACES = {
  field: {corn: {x: 0, z: 34, deep: 74}, lake: null, trees: "far", built: "farmFar"},
  farm: {corn: null, lake: null, trees: "farm", built: "farm"},
  village: {corn: null, lake: null, trees: "village", built: "village"},
  lake: {corn: null, lake: [0, -10, 105, 62], trees: "shore", built: "boats"},
  mill: {corn: {x: 0, z: 30, deep: 60}, lake: null, trees: "road", built: "mill"},
  open: {corn: null, lake: [130, -170, 80, 44], trees: "far", built: "farmFar"},
  road: {corn: null, lake: [-150, -190, 90, 40], trees: "road", built: "roadside"},
};
const SWATHES = 64, WIDE = 2.35;

// how the wind of the dancer bends what stands at `at`: round her and towards her, and outwards where the ring of a stamp runs through
const GLSL_BLOW = `
  uniform vec4 uStamps[4]; uniform vec3 uBlowFoot; uniform float uBlow, uAirTime;
  vec2 blowAt(vec2 at) {
    vec2 d = at - uBlowFoot.xz; float far = length(d) + 0.01; vec2 out_ = d / far;
    vec2 sum = (vec2(-out_.y, out_.x) * 1.0 - out_ * 0.45) * uBlow * 26.0 / (26.0 + far);
    float gust = noise(vec3(at * 0.055 - vec2(uAirTime * 0.9, uAirTime * 0.35), 1.0)) - 0.3; sum += vec2(0.55, 0.2) * gust * uBlow;
    for (int n = 0; n < 4; n++) { float age = uStamps[n].z; if (age < 0.0 || age > 2.4) continue; float r = distance(at, uStamps[n].xy), ring = exp(-pow((r - age * 62.0) / 6.5, 2.0)); sum += (at - uStamps[n].xy) / (r + 0.01) * ring * 1.7 * uStamps[n].w * (1.0 - age / 2.4); }
    return sum;
  }`;

function buildGround(uniforms) {
  const place = [], index = [], RINGS = 90, ROUND = 96;
  for (let b = 0; b <= RINGS; b += 1) for (let a = 0; a <= ROUND; a += 1) { const r = 1.5 + 1100 * (b / RINGS) ** 2.6, w = (a / ROUND) * Math.PI * 2; place.push(Math.cos(w) * r, 0, Math.sin(w) * r); if (a < ROUND && b < RINGS) { const n = b * (ROUND + 1) + a; index.push(n, n + 1, n + ROUND + 1, n + 1, n + ROUND + 2, n + ROUND + 1); } }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} varying vec3 vAt; varying float vHill; void main() { vAt = position + vec3(cameraPosition.x, 0.0, cameraPosition.z); float far = length(vAt.xz);
      vHill = smoothstep(210.0, 620.0, far) * (12.0 + 62.0 * fbm(vec3(vAt.xz * 0.0042, 3.0))); vAt.y = vHill; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_BLOW} ${GLSL_LINE} uniform vec4 uLake; uniform vec3 uRoad; uniform float uFlower, uWet; uniform vec4 uCorn; varying vec3 vAt; varying float vHill;
      float lakeAt(vec2 p) { return uLake.z <= 0.0 ? -9.0 : 1.0 - length((p - uLake.xy) / uLake.zw) + (noise(vec3(p * 0.045, 4.0)) - 0.5) * 0.4 + (noise(vec3(p * 0.2, 6.0)) - 0.5) * 0.05; }
      void main() {
        vec2 p = vAt.xz; float far = distance(cameraPosition, vAt), near = smoothstep(130.0, 20.0, far);
        // fields: long strips that lie at their own angles, each with its own crop, hedges between them
        vec2 bent = p + vec2(noise(vec3(p * 0.012, 1.0)), noise(vec3(p * 0.012, 8.0))) * 26.0; mat2 way = mat2(0.94, 0.34, -0.34, 0.94); vec2 q = way * bent / vec2(86.0, 47.0); q.x += floor(q.y) * 0.37;
        vec2 cell = floor(q), f = fract(q); float kind = hash(vec3(cell, 1.0)), angle = kind * 3.1, crop = hash(vec3(cell, 9.0));
        vec2 rowWay = vec2(cos(angle), sin(angle)); float row = dot(p, rowWay) * 1.35, rows = smoothstep(0.2, 0.8, abs(fract(row) - 0.5) * 2.0), seen = smoothstep(95.0, 18.0, far);
        vec3 wheat = vec3(0.42, 0.31, 0.12), grass = vec3(0.13, 0.2, 0.07), earth = vec3(0.16, 0.105, 0.07), clover = vec3(0.2, 0.25, 0.09);
        vec3 albedo = crop < 0.36 ? wheat : crop < 0.62 ? grass : crop < 0.8 ? earth : clover;
        float broad = fbm(vec3(p * 0.035, 2.0)), fine = noise(vec3(p * 1.9, 3.0));
        albedo *= (0.6 + broad * 0.75) * mix(1.0, 0.72 + rows * 0.42, seen) * mix(1.0, 0.75 + fine * 0.5, near);
        // the wind runs through all that grows: where it lies down it shows its lighter side
        vec2 blow = blowAt(p); float lies = length(blow); albedo *= 1.0 + clamp(dot(blow, normalize(vec2(0.8, 0.5))) * 0.35, -0.3, 0.45) * step(crop, 0.62);
        float hedge = smoothstep(0.018, 0.006, min(min(f.x, 1.0 - f.x) * 1.8, min(f.y, 1.0 - f.y))); albedo = mix(albedo, vec3(0.045, 0.07, 0.03) * (0.6 + fine), hedge * 0.9);
        if (vHill > 0.5) { float wood = smoothstep(0.48, 0.56, broad); albedo = mix(albedo, vec3(0.05, 0.075, 0.035) * (0.5 + noise(vec3(p * 0.3, 1.0))), wood * 0.85); }
        // the road, two worn tracks with grass between
        if (uRoad.z > 0.0) { float off = abs(p.x * uRoad.x + p.y * uRoad.y - 24.0 + (noise(vec3(p * 0.013, 5.0)) - 0.5) * 22.0); float road = smoothstep(3.4, 2.7, off); albedo = mix(albedo, mix(vec3(0.24, 0.185, 0.13), vec3(0.12, 0.13, 0.06), smoothstep(0.75, 0.4, off)) * (0.65 + fine * 0.6), road); }
        // the great flower her dance leaves in the corn
        float lift = 0.0;
        if (uFlower > 0.0) {
          vec2 w = p; float r = length(w), a = atan(w.y, w.x), ring = 0.0;
          for (int n = 0; n < 12; n++) { float t = float(n) * 0.5236; vec2 c = vec2(cos(t), sin(t)) * 27.0; float far2 = distance(w, c); ring = max(ring, smoothstep(1.5, 0.9, abs(far2 - 27.0))); }
          ring = max(ring, smoothstep(1.8, 1.2, abs(r - 56.0))); ring = max(ring, smoothstep(5.4, 4.6, r)); ring = max(ring, smoothstep(1.2, 0.7, abs(r - 61.0)));
          for (int n = 0; n < 24; n++) { float t = float(n) * 0.2618; ring = max(ring, smoothstep(2.4, 1.9, distance(w, vec2(cos(t), sin(t)) * 67.0))); }
          float field = smoothstep(82.0, 78.0, r); vec3 stand = vec3(0.21, 0.145, 0.04) * (0.55 + fine * 0.6 + broad * 0.3), laid = vec3(0.6, 0.47, 0.2) * (0.72 + 0.28 * sin((a * 30.0 + r * 1.6)));
          albedo = mix(albedo, mix(stand, laid, ring), field * uFlower); lift = ring * field * uFlower;
        }
        // earth is dark where the corn stands and under her
        if (uCorn.w > 0.0 && abs(p.x - uCorn.x) < ${(SWATHES * WIDE / 2 + 1).toFixed(1)} && p.y < uCorn.y && p.y > uCorn.y - uCorn.z) albedo = vec3(0.1, 0.075, 0.035) * (0.6 + fine * 0.6);
        float under = length(p - uBlowFoot.xz); albedo *= 1.0 - 0.5 * smoothstep(20.0, 2.0, under) * uBlow;
        vec3 n = normalize(vec3((noise(vec3(p * 0.9, 1.0)) - 0.5) * 0.5 * near, 1.0, (noise(vec3(p * 0.9, 5.0)) - 0.5) * 0.5 * near));
        if (vHill > 0.5) n = normalize(vec3(fbm(vec3((p - vec2(4.0, 0.0)) * 0.0042, 3.0)) - fbm(vec3((p + vec2(4.0, 0.0)) * 0.0042, 3.0)), 0.13, fbm(vec3((p - vec2(0.0, 4.0)) * 0.0042, 3.0)) - fbm(vec3((p + vec2(0.0, 4.0)) * 0.0042, 3.0))));
        // clouds overhead leave moving lights on the plain
        float gap = smoothstep(0.42, 0.7, fbm(vec3(p * 0.008 + uTime * 0.02, 7.0)));
        vec3 colour = lit(albedo, n, vAt, 0.35 + gap * 1.1);
        // shine of the wet ground
        vec3 view = normalize(vAt - cameraPosition); if (uWet > 0.0) { float pool = smoothstep(0.62, 0.72, fbm(vec3(p * 0.13, 9.0))) * near; colour = mix(colour, airOf(reflect(view, vec3(0.0, 1.0, 0.0))) * 0.7, pool * uWet * (1.0 - uFlower) * (0.25 + 0.75 * pow(1.0 - abs(view.y), 4.0))); }
        // lightning that struck glows on in the ground, as a tree of thin light
        for (int k = 0; k < 4; k++) { float age = uStamps[k].z; if (age < 0.0 || age > 3.0) continue; vec2 w = p - uStamps[k].xy; float r = length(w); if (r > 34.0) continue;
          float a = atan(w.y, w.x), branch = abs(noise(vec3(cos(a) * 3.0 + float(k) * 5.0, sin(a) * 3.0, r * 0.13)) - 0.5) + abs(noise(vec3(w * 0.42, float(k) * 7.0)) - 0.5) * 0.55;
          float vein = smoothstep(0.05 * (1.0 - r / 40.0) + 0.012, 0.0, branch) * smoothstep(34.0, 12.0, r) * smoothstep(0.0, 0.05, age - r * 0.004); colour += uGlow * vein * exp(-age * 1.5) * 2.6 * uStamps[k].w; }
        // the lake: a mirror of the bright horizon and of her
        float lake = lakeAt(p);
        if (lake > -0.06) {
          float water = smoothstep(0.0, 0.015, lake), shore = smoothstep(-0.06, 0.0, lake); colour = mix(colour, colour * vec3(0.5, 0.47, 0.44), shore);
          vec2 g = vec2(noise(vec3(p * 0.7 + uTime * 0.6, uTime * 0.7)) - noise(vec3(p * 0.7 + vec2(0.2, 0.0) + uTime * 0.6, uTime * 0.7)), noise(vec3(p * 0.7 + uTime * 0.6, uTime * 0.7)) - noise(vec3(p * 0.7 + vec2(0.0, 0.2) + uTime * 0.6, uTime * 0.7)));
          float ringN = sin(under * 0.9 - uTime * 9.0) * exp(-under * 0.03) * uBlow; vec3 wn = normalize(vec3(g.x * 0.9 + ringN * 0.12 * (p.x - uBlowFoot.x) / (under + 1.0), 1.0 + far * 0.006, g.y * 0.9 + ringN * 0.12 * (p.y - uBlowFoot.z) / (under + 1.0)));
          vec3 m = reflect(view, wn); m.y = abs(m.y) + 0.01; float glance = 0.06 + 0.94 * pow(1.0 - max(dot(-view, wn), 0.0), 4.0);
          vec3 mirror = mix(airOf(m), mix(uCloud, uAbove, 0.5), smoothstep(0.02, 0.3, m.y)) * 0.95;
          // she stands upside down in it: where the mirrored look passes her line
          vec2 toHer = uBlowFoot.xz - p, flat_ = normalize(m.xz); float along = dot(toHer, flat_), up = along / max(length(m.xz), 0.01) * m.y; vec3 c, a1, a2; float w;
          if (along > 0.0) { lineAt(clamp(up / 100.0, 0.0, 1.0), c, w, a1, a2); toHer = c.xz - p; along = dot(toHer, flat_); up = along / max(length(m.xz), 0.01) * m.y; lineAt(clamp(up / 100.0, 0.0, 1.0), c, w, a1, a2); toHer = c.xz - p;
            float side = abs(toHer.x * flat_.y - toHer.y * flat_.x); mirror = mix(mirror, (uMist * 0.55 + uGlow * (0.15 + uFlash * 0.6)) * (0.5 + 0.7 * noise(vec3(up * 0.35, side * 0.3, uTime * 3.0))), smoothstep(w * 1.15, w * 0.5, side) * smoothstep(100.0, 80.0, up) * 0.85); }
          vec3 deep = mix(vec3(0.01, 0.022, 0.03), uAbove * 0.12, 0.4); vec3 wet = mix(deep, mirror, clamp(glance * 1.1 + 0.1, 0.0, 1.0)) + uKeyCol * pow(max(dot(m, uKeyDir), 0.0), 90.0) * 1.2 + uGlow * uFlash * 0.12;
          wet += vec3(0.7, 0.8, 0.85) * smoothstep(0.55, 0.8, noise(vec3(p * 1.3, uTime * 2.0))) * smoothstep(16.0, 4.0, under) * uBlow * 0.5; colour = mix(colour, wet, water);
        }
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`}));
  mesh.frustumCulled = false;
  return mesh;
}

// Corn: tufts of leaves and ears, in 64 swathes from left to right, each as high as its band of the song
function buildCorn(uniforms, random) {
  const place = [], uv = [], index = [], LEAVES = 6, LONG = 4;
  for (let leaf = 0; leaf < LEAVES; leaf += 1) {
    const turn = (leaf / LEAVES) * Math.PI * 2 + random() * 0.7, bend = leaf < 2 ? 0.04 : 0.2 + random() * 0.32, up = leaf < 2 ? 1 : 0.5 + random() * 0.35, first = place.length / 3, base = leaf < 2 ? 0 : random() * 0.3;
    for (let n = 0; n <= LONG; n += 1) {
      const s = n / LONG, wide = leaf < 2 ? [0.014, 0.014, 0.03, 0.04, 0][n] : 0.042 * Math.sin(Math.min(1, s * 0.85 + 0.15) * Math.PI);
      for (const side of [-1, 1]) { place.push(Math.cos(turn) * bend * s * s - Math.sin(turn) * wide * side, base + up * s - bend * s * s * 0.7 * (leaf < 2 ? 0 : 1), Math.sin(turn) * bend * s * s + Math.cos(turn) * wide * side); uv.push(leaf < 2 ? 1 : 0, s); }
      if (n < LONG) { const k = first + n * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const ROWS = 230, count = SWATHES * ROWS, at = new Float32Array(count * 4), geometry = new THREE.InstancedBufferGeometry();
  for (let swathe = 0; swathe < SWATHES; swathe += 1) for (let row = 0; row < ROWS; row += 1) at.set([(swathe - SWATHES / 2 + 0.16 + random() * 0.68) * WIDE, (row + random()) / ROWS, swathe, random()], (swathe * ROWS + row) * 4);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("aUv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4));
  geometry.setIndex(index);
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} ${GLSL_BLOW} attribute vec2 aUv; attribute vec4 aAt; uniform vec4 uCorn; uniform float uBands[64], uKick; varying vec3 vAt; varying vec2 vUv; varying float vSeed, vLevel, vLies;
      void main() {
        float level = uBands[int(aAt.z)]; vLevel = level; vSeed = aAt.w; vUv = aUv;
        vec2 foot = vec2(uCorn.x + aAt.x, uCorn.y - aAt.y * uCorn.z);
        float high = (2.1 + level * 9.5) * (0.82 + 0.36 * aAt.w), a = aAt.w * 6.28; vec2 blow = blowAt(foot); float lies = min(length(blow) * 0.62, 1.25); vLies = lies;
        vec3 p = vec3(position.x * cos(a) - position.z * sin(a), position.y, position.x * sin(a) + position.z * cos(a)); p.xz *= 2.0 + level * 1.6;
        float s = p.y; vec2 way = blow / (length(blow) + 0.001); float bend = lies * s;
        vAt = vec3(foot.x, 0.0, foot.y) + vec3(p.x, 0.0, p.z) + vec3(way.x * sin(bend) * s * high * 0.75, s * high * cos(bend * 0.9), way.y * sin(bend) * s * high * 0.75);
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt; varying vec2 vUv; varying float vSeed, vLevel, vLies;
      void main() {
        vec3 leaf = mix(vec3(0.17, 0.2, 0.06), vec3(0.46, 0.35, 0.12), clamp(vUv.y * 0.55 + vSeed * 0.55, 0.0, 1.0)), ear = mix(vec3(0.42, 0.3, 0.1), vec3(0.78, 0.6, 0.26), smoothstep(0.6, 0.95, vUv.y));
        vec3 albedo = mix(leaf, ear, vUv.x) * (0.18 + 0.72 * smoothstep(0.0, 0.85, vUv.y)) * (0.45 + vSeed * 0.55);
        vec3 n = normalize(vec3(sin(vSeed * 40.0) * 0.6, 0.8, cos(vSeed * 40.0) * 0.6)), view = normalize(vAt - cameraPosition);
        float through = pow(max(dot(view, uKeyDir), 0.0), 3.0) * vUv.y;
        vec3 colour = lit(albedo, n, vAt, 0.9) + albedo * uKeyCol * (through * 1.1 + 0.12 * vUv.y) + mix(uGlow, uStrip, 0.45) * vLevel * vLevel * smoothstep(0.7, 1.0, vUv.y) * (0.08 + 0.3 * vUv.x);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`}));
  mesh.frustumCulled = false;
  return mesh;
}

// Poplars, slender and full of leaves, that bow like a row of listeners
function buildTrees(uniforms, random) {
  const base = new THREE.IcosahedronGeometry(1, 0), leaves = [], from = [], LUMPS = 420;
  const corner = base.toNonIndexed().attributes.position;
  for (let n = 0; n < LUMPS; n += 1) {
    const s = 0.1 + 0.9 * random() ** 0.85, wide = 0.115 * Math.sin(Math.min(1, s * 0.93 + 0.1) * Math.PI) ** 0.7, turn = random() * 6.283, far = wide * Math.sqrt(random()), size = 0.013 + random() * 0.016;
    for (let k = 0; k < 9; k += 1) { const c = Math.floor(random() * corner.count); leaves.push(Math.cos(turn) * far + corner.getX(c) * size, s + corner.getY(c) * size * 1.7, Math.sin(turn) * far + corner.getZ(c) * size); from.push(Math.cos(turn), far / 0.115, Math.sin(turn)); }
  }
  const trunk = new THREE.CylinderGeometry(0.006, 0.017, 0.75, 6, 3).translate(0, 0.375, 0).toNonIndexed().attributes;
  for (let n = 0; n < trunk.position.count; n += 1) { leaves.push(trunk.position.getX(n), trunk.position.getY(n), trunk.position.getZ(n)); from.push(trunk.normal.getX(n), -1, trunk.normal.getZ(n)); }
  const geometry = new THREE.InstancedBufferGeometry(), at = new Float32Array(90 * 4);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(leaves, 3));
  geometry.setAttribute("aFrom", new THREE.Float32BufferAttribute(from, 3));
  geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} ${GLSL_BLOW} attribute vec3 aFrom; attribute vec4 aAt; varying vec3 vAt, vNormal_; varying float vDeep, vS, vSeed;
      void main() { float high = aAt.w; vS = position.y; vDeep = aFrom.y; vSeed = aAt.z; vec2 blow = blowAt(aAt.xy); float lies = min(length(blow) * 0.55, 0.95) * vS; vec2 way = blow / (length(blow) + 0.001);
        vec3 p = position * high; p.xz *= 0.85 + 0.4 * fract(aAt.z * 7.0); p += (vec3(noise(position * 31.0 + uAirTime * 5.0), noise(position * 31.0 + 9.0 + uAirTime * 5.0), noise(position * 31.0 + 17.0)) - 0.5) * 0.35 * uBlow * step(0.0, aFrom.y);
        vAt = vec3(aAt.x, 0.0, aAt.y) + vec3(p.x + way.x * sin(lies) * p.y * 0.8, p.y * cos(lies * 0.8), p.z + way.y * sin(lies) * p.y * 0.8); vNormal_ = normalize(vec3(aFrom.x, 0.35, aFrom.z)); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_; varying float vDeep, vS, vSeed;
      void main() { vec3 albedo = vDeep < 0.0 ? vec3(0.13, 0.1, 0.075) : mix(vec3(0.025, 0.04, 0.015), mix(vec3(0.13, 0.19, 0.06), vec3(0.24, 0.23, 0.09), fract(vSeed * 3.7)), smoothstep(0.1, 1.0, vDeep)) * (0.65 + 0.7 * noise(vAt * 1.7));
        vec3 view = normalize(vAt - cameraPosition); vec3 colour = lit(albedo, normalize(vNormal_), vAt, 1.0) + albedo * uKeyCol * pow(max(dot(view, uKeyDir), 0.0), 3.0) * 0.8; gl_FragColor = vec4(hazed(colour, vAt), 1.0); }`}));
  mesh.frustumCulled = false;
  return Object.assign(mesh, {put(list) { list.forEach((one, n) => at.set(one, n * 4)); geometry.instanceCount = list.length; geometry.attributes.aAt.needsUpdate = true; mesh.visible = list.length > 0; }});
}

const turned = (x, z, angle) => new THREE.Matrix4().makeRotationY(angle).setPosition(x, 0, z);

function addHouse(builder, x, z, angle, {long = 11, deep = 8, high = 5, up = 4, wall = 0xd8cbb4, tiles = 0x7a3a2a, number = 0, shutters = true} = {}) {
  const frame = turned(x, z, angle), look = (more) => ({...more, frame});
  builder.box([0, high / 2, 0], [long, high, deep], look({colour: wall}));
  builder.box([0, 0.35, 0], [long + 0.3, 0.7, deep + 0.3], look({colour: 0x77706a, made: "stone"}));
  builder.roof([0, high, 0], [long + 1.1, up, deep + 1.3], look({colour: tiles, made: "tiles"}));
  builder.gable([long / 2, high, 0], [up, deep], look({colour: wall}), 1).gable([-long / 2, high, 0], [up, deep], look({colour: wall}), -1);
  builder.box([long * 0.28, high + up * 0.85, 0.6], [0.9, 2.2, 0.9], look({colour: 0x6b4a3c, made: "stone"}));
  let n = number;
  for (const side of [-1, 1]) for (let k = 0; k < Math.floor(long / 3); k += 1) {
    const at = (k - (Math.floor(long / 3) - 1) / 2) * 3, front = (deep / 2 + 0.03) * side;
    builder.box([at, high * 0.56, front], [1.15, 1.6, 0.06], look({colour: 0x222222, made: "window", turn: [0, 0, 0, n]}));
    for (const [px, py, sx, sy] of [[0, 0.86, 1.4, 0.13], [0, -0.86, 1.5, 0.16], [0.64, 0, 0.12, 1.7], [-0.64, 0, 0.12, 1.7], [0, 0, 0.07, 1.6]]) builder.box([at + px, high * 0.56 + py, front + 0.05 * side], [sx, sy, 0.1], look({colour: 0xe8e0d0, made: "wood"}));
    if (shutters) for (const leaf of [-1, 1]) builder.box([at + leaf * 1.28, high * 0.56, front + 0.1 * side], [0.62, 1.7, 0.07], look({colour: 0x355a4a, made: "wood", turn: [at + leaf * 0.68, front + 0.12 * side, leaf * side, n], item: [x, z, angle, 1]}));
    n += 1;
  }
  return n;
}

function buildSites(uniforms, random) {
  const head = `${GLSL_BLOW} uniform float uShutters, uVane, uMill;`;
  // shutters turn about their hinge one after the other, a vane about its post, the mill's sails about their axle
  const moves = `
    if (aItem.w == 1.0) { float shut = clamp(uShutters - aTurn.w * 0.5, 0.0, 1.0); shut = 1.0 - (1.0 - shut) * (1.0 - shut); shut += sin(shut * 9.0) * 0.12 * (1.0 - shut) + (1.0 - shut) * (noise(vec3(aTurn.w * 3.0, uAirTime * 7.0, 1.0)) - 0.5) * 0.7 * uBlow;
      float a = shut * 3.05 * aTurn.z, c0 = cos(aItem.z), s0 = sin(aItem.z); vec2 q = p.xz - aItem.xy; q = vec2(c0 * q.x - s0 * q.y, s0 * q.x + c0 * q.y) - aTurn.xy; q = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y) + aTurn.xy; p.xz = vec2(c0 * q.x + s0 * q.y, -s0 * q.x + c0 * q.y) + aItem.xy; }
    if (aItem.w == 2.0) { float a = uVane; vec2 q = p.xz - aItem.xy; p.xz = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y) + aItem.xy; }
    if (aItem.w == 3.0) { float a = uMill; vec2 q = p.xy - aItem.xy; p.xy = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y) + aItem.xy; q = n.xy; n.xy = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y); }`;
  const material = makeBuiltMaterial(uniforms, moves, head), sites = {};
  const site = (name, fill) => { const builder = new Builder(); fill(builder); const mesh = new THREE.Mesh(builder.finish(), material); mesh.frustumCulled = false; mesh.visible = false; sites[name] = mesh; };
  const fence = (builder, x, z, angle, count) => { for (let n = 0; n < count; n += 1) { const at = turned(x, z, angle); builder.box([n * 2.6, 0.75, 0], [0.16, 1.5 + random() * 0.2, 0.16], {colour: 0x8a7a66, made: "wood", frame: at}); for (const y of [0.55, 1.15]) builder.box([n * 2.6 + 1.3, y, 0], [2.6, 0.13, 0.07], {colour: 0x9b8b74, made: "wood", frame: at, rotate: [0, 0, (random() - 0.5) * 0.06]}); } };
  const vane = (builder, x, y, z) => {
    builder.box([x, y + 1.0, z], [0.08, 2.0, 0.08], {colour: 0x2b2b2b, made: "metal"});
    const item = [x, z, 0, 2], fish = [[0, 0, 1.5, 0.1], [0.55, 0.28, 0.75, 0.42], [-0.75, 0.2, 0.35, 0.6]];
    for (const [px, py, sx, sy] of fish) builder.box([x + px, y + 2 + py, z], [sx, sy, 0.05], {colour: 0xa8843e, made: "metal", item});
  };
  const barn = (builder, x, z, angle) => {
    const frame = turned(x, z, angle), wood = (more = {}) => ({colour: 0x7c2f22, made: "wood", frame, ...more});
    builder.box([0, 4.2, 0], [20, 8.4, 13], wood()).roof([0, 8.4, 0], [21.6, 6.2, 15], {colour: 0x4b4a4e, made: "tiles", frame}).gable([10, 8.4, 0], [6.2, 13], wood(), 1).gable([-10, 8.4, 0], [6.2, 13], wood(), -1);
    for (const px of [-10, -3.4, 3.4, 10]) builder.box([px, 4.2, 6.55], [0.35, 8.4, 0.18], wood({colour: 0xe5dccb}));
    builder.box([0, 8.3, 6.56], [20.2, 0.35, 0.2], wood({colour: 0xe5dccb}));
  };
  const farm = (builder, x, z) => { addHouse(builder, x, z, 0.12, {long: 15, deep: 9, high: 6, up: 5, number: 0}); barn(builder, x + 30, z - 5, -0.16); addHouse(builder, x - 24, z - 9, 0.5, {long: 9, deep: 6.5, high: 3.6, up: 3, wall: 0xb9a78c, number: 12}); vane(builder, x + 30, 14.4, z - 5); fence(builder, x - 20, z + 16, 0.03, 24); };
  site("farm", (builder) => farm(builder, -14, 14));
  site("farmFar", (builder) => farm(builder, -78, -92));
  site("village", (builder) => {
    let number = 0; const walls = [0xd8cbb4, 0xc9b79a, 0xe2d8c6, 0xb99f85, 0xcfc3b8], roofs = [0x7a3a2a, 0x8a4a30, 0x5b3a34, 0x6d5140];
    for (let n = 0; n < 30; n += 1) { const row = n % 3, x = (Math.floor(n / 3) - 4.5) * 15.5 + (random() - 0.5) * 5, z = 30 - row * 25 + (random() - 0.5) * 6 - (row === 1 ? 0 : 0); if (row === 1 && Math.abs(x) < 16) continue; number = addHouse(builder, x, z, (random() - 0.5) * 0.7 + (n % 4 === 0 ? 1.57 : 0), {long: 9 + random() * 4, deep: 7 + random() * 1.5, high: 4 + random() * 2, up: 3.2 + random() * 1.6, wall: walls[n % 5], tiles: roofs[n % 4], number, shutters: row === 0}); }
    builder.box([0, 8, -20], [7, 16, 7], {colour: 0xbfae93, made: "stone"}).add(new THREE.ConeGeometry(6.2, 11, 4, 1).rotateY(Math.PI / 4), {at: [0, 21.5, -20], colour: 0x4b4650, made: "tiles"});
    for (const [px, pz, sx, sz] of [[0, 3.55, 1.6, 0.1], [3.55, 0, 0.1, 1.6], [-3.55, 0, 0.1, 1.6]]) builder.box([px, 12.6, -20 + pz], [sx, 2.6, sz], {colour: 0x222222, made: "window", turn: [0, 0, 0, 3]});
    vane(builder, 0, 26.8, -20);
  });
  site("mill", (builder) => {
    const x = -46, z = -22; builder.add(new THREE.CylinderGeometry(3.6, 5.6, 17, 12, 1), {at: [x, 8.5, z], colour: 0xd9cfbd}).add(new THREE.ConeGeometry(4.4, 5, 12, 1), {at: [x, 19.4, z], colour: 0x4e3b35, made: "tiles"});
    builder.box([x, 3.6, z + 5.0], [1.3, 1.8, 0.4], {colour: 0x222222, made: "window", turn: [0, 0, 0, 2]}).box([x, 11, z + 4.3], [1.1, 1.5, 0.5], {colour: 0x222222, made: "window", turn: [0, 0, 0, 5]});
    builder.box([x, 17.2, z + 4.6], [0.5, 0.5, 3], {colour: 0x4a3a2c, made: "wood"});
    // five sails, so it never reads as a cross
    for (let n = 0; n < 5; n += 1) { const a = (n / 5) * Math.PI * 2 + 0.3, frame = new THREE.Matrix4().makeRotationZ(a).setPosition(x, 17.2, z + 6), item = [x, 17.2, 0, 3];
      builder.box([0, 6.4, 0], [0.26, 12.8, 0.26], {colour: 0x4a3a2c, made: "wood", frame, item}); builder.box([1.05, 7.4, 0.05], [1.9, 9.6, 0.05], {colour: 0xe6dcc6, made: "cloth", frame, item, rotate: [0, 0.22, 0]});
      for (let k = 0; k < 6; k += 1) builder.box([1.0, 3 + k * 1.85, 0.12], [2.1, 0.12, 0.1], {colour: 0x6a5642, made: "wood", frame, item}); }
    fence(builder, x + 10, z + 9, 0.1, 14); addHouse(builder, x - 16, z - 4, 0.35, {long: 10, deep: 7, high: 4, up: 3.4, number: 6});
  });
  site("roadside", (builder) => { addHouse(builder, 58, -30, -0.5, {long: 12, deep: 8, high: 5, up: 4.2, number: 0}); fence(builder, -44, 8, -0.05, 14); fence(builder, 20, -12, 0.2, 10); for (let n = 0; n < 14; n += 1) builder.add(new THREE.CylinderGeometry(1.25, 1.25, 2.1, 14), {at: [-60 + random() * 40, 1.25, -20 - random() * 60], rotate: [Math.PI / 2, 0, random() * 3], colour: 0xc9a85e, made: "straw"}); });
  site("boats", (builder) => {
    for (let k = 0; k < 9; k += 1) builder.box([-64 + k * 2.4, 0.75, 38], [2.2, 0.16, 2.6], {colour: 0x8d7a62, made: "wood", rotate: [0, 0, (random() - 0.5) * 0.05]}); for (let k = 0; k < 5; k += 1) for (const s of [-1, 1]) builder.box([-63 + k * 4.6, 0.3, 38 + s * 1.2], [0.24, 1.8, 0.24], {colour: 0x5f5140, made: "wood"});
    addHouse(builder, -112, 30, 0.9, {long: 9, deep: 6, high: 3.4, up: 3, wall: 0x7d6a55, number: 1});
  });
  return sites;
}

export function buildLand(light, line, random) {
  const own = {uStamps: {value: Array.from({length: 4}, () => new THREE.Vector4(0, 0, -1, 0))}, uBlowFoot: light.uFoot, uBlow: {value: 1}, uAirTime: light.uTime, uLake: {value: new THREE.Vector4()}, uRoad: {value: new THREE.Vector3(0.25, 0.97, 1)}, uFlower: {value: 0}, uWet: {value: 0},
    uCorn: {value: new THREE.Vector4()}, uBands: {value: new Float32Array(64)}, uLamps: {value: 0.7}, uShut: {value: 0}, uShutters: {value: 0}, uVane: {value: 0}, uMill: {value: 0}, uLine: line.uLine, uSide: line.uSide};
  const uniforms = {...light, ...own}, group = new THREE.Group(), ground = buildGround(uniforms), corn = buildCorn(uniforms, random), trees = buildTrees(uniforms, random), sites = buildSites(uniforms, random);
  group.add(ground, corn, trees, ...Object.values(sites));
  const row = (count, at) => Array.from({length: count}, (_, n) => { const [x, z] = at(n); return [x, z, random() * 10, 15 + random() * 8]; });
  const woods = {
    far: row(34, (n) => [-150 + n * 9 + random() * 4, -120 - random() * 26]), farm: [...row(9, (n) => [-52 - random() * 3, 44 - n * 9]), ...row(16, (n) => [-70 + n * 10, -72 - random() * 12])],
    village: row(30, (n) => [(n - 15) * 11 + random() * 6, n % 2 ? -78 - random() * 20 : 54 + random() * 5].map((v, k) => (k && v > 0 && Math.abs((n - 15) * 11) < 60 ? -95 : v))),
    shore: row(38, (n) => { const a = (n / 38) * Math.PI * 1.25 + Math.PI * 0.88; return [Math.cos(a) * 128 + random() * 8, -10 + Math.sin(a) * 84 + random() * 8]; }), road: row(28, (n) => { const x = (n - 14) * 11; return [x + random() * 2, (24 - x * 0.25) / 0.97 + (n % 2 ? 9 : -9)]; }),
  };
  // the barn carries the name in old white paint, worn off where the boards meet
  const pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 320}).getContext("2d");
  pen.font = "700 235px Georgia, serif"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillStyle = "#fff"; pen.fillText("PJ ABSI", 512, 170, 960);
  const paint = new THREE.CanvasTexture(pen.canvas), sign = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 1.97), new THREE.ShaderMaterial({uniforms: {...uniforms, uPaint: {value: paint}}, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: "varying vec3 vAt, vNormal_; varying vec2 vUv; void main() { vUv = uv; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform sampler2D uPaint; varying vec3 vAt, vNormal_; varying vec2 vUv;
      void main() { float ink = texture2D(uPaint, vUv).a, board = fract(vUv.x * 16.4), worn = smoothstep(0.24, 0.5, fbm(vec3(vUv * vec2(26.0, 5.0), 3.0))) * smoothstep(0.0, 0.07, board) * smoothstep(1.0, 0.93, board);
        gl_FragColor = vec4(hazed(lit(vec3(0.72, 0.69, 0.6), normalize(vNormal_), vAt, 1.0), vAt), ink * worn * 0.92); }`}));
  sign.applyMatrix4(turned(-14 + 30, 14 - 5, -0.16).multiply(new THREE.Matrix4().makeTranslation(0, 5.4, 6.56)));
  sign.renderOrder = 1;
  sites.farm.add(sign);
  let shown = "";
  return Object.assign(group, {own, set(name) {
    if (shown === name) return;
    shown = name;
    const place = PLACES[name];
    own.uLake.value.set(...(place.lake ?? [0, 0, 0, 0]));
    corn.visible = Boolean(place.corn);
    own.uCorn.value.set(place.corn?.x ?? 0, place.corn?.z ?? 0, place.corn?.deep ?? 0, place.corn ? 1 : 0);
    own.uRoad.value.z = name === "road" || name === "mill" ? 1 : 0;
    trees.put(woods[place.trees]);
    for (const [key, mesh] of Object.entries(sites)) mesh.visible = key === place.built;
  }, corn, trees, sites});
}
