// The hill of Orchard of Paper Moons: grass that falls away on all sides, a small town in the valley, rows of hills under the night sky, and a round pool on the top that
// mirrors everything. The height of the water is 0. Mirror images are drawn first and only where the eye looks through the pool.
import * as THREE from "three";

export const POOL = 12.6;                   // how far the water runs from the middle
const VALLEY = -44, REACH = 64;             // the height of the valley, and how far the picture of the light on the grass runs

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

const edgeAt = (way) => POOL + 0.35 * Math.sin(way * 3 + 1) + 0.22 * Math.sin(way * 7 + 0.4);
const soft = (low, high, value) => { const share = Math.min(1, Math.max(0, (value - low) / (high - low))); return share * share * (3 - 2 * share); };
export function hillAt(x, z) {
  const far = Math.hypot(x, z), edge = edgeAt(Math.atan2(x, z)), down = Math.max(0, far - 17);
  return Math.max(VALLEY, 0.45 * soft(edge - 0.2, edge + 1.6, far) + 0.35 * soft(edge, edge + 6, far) * Math.sin(x * 0.23 + 1) * Math.cos(z * 0.19) - 0.0135 * down * down);
}

// `airAt` is the sky in a direction, `intoAir` lays the mist of the distance over a colour, `lightIt` lights a surface: blue from above, warm from the paper moons
export const AIR = `
  uniform vec3 skyTop, skyLow, mistColour, warmColour, cloudColour; uniform float time, beat, glow, murk, stars, dawn; uniform sampler2D lightSheet;
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.50, h));
    float cloud = smoothstep(0.44, 0.86, fbm2(w.xz / (h + 0.22) * 0.9 + vec2(time * 0.006, 0.0))) * smoothstep(0.02, 0.2, h);
    // the long pale band of far stars
    float band = exp(-pow((dot(w, normalize(vec3(0.62, 0.55, 0.40))) - 0.18) * 4.2, 2.0)) * (0.35 + 0.9 * fbm2(vec2(round_ * 4.0, h * 9.0)));
    colour += (skyLow * 0.8 + vec3(0.05, 0.05, 0.09)) * band * stars * 0.55;
    vec2 cell = vec2(round_ * 140.0, asin(clamp(w.y, -1.0, 1.0)) * 140.0); float one = hash2(floor(cell));
    colour += vec3(0.86, 0.90, 1.0) * step(0.975 - band * 0.05, one) * smoothstep(0.32, 0.03, length(fract(cell) - 0.5)) * stars * (1.0 - cloud) * smoothstep(0.02, 0.16, h) * (0.5 + 0.5 * sin(time * 1.5 + one * 90.0)) * fine;
    colour = mix(colour, cloudColour, cloud * 0.55);
    // hills behind the valley, each row paler than the one before it
    for (int row = 0; row < 4; row++) {
      float r = float(3 - row), ridge = 0.028 * r - 0.045 + (0.030 + 0.012 * r) * fbm2(vec2(round_ * (3.0 - r * 0.4) + r * 13.0, r * 7.0));
      colour = mix(colour, mix(mix(skyTop * 0.4, skyLow, 0.20 + r * 0.19), mistColour, 0.18 + 0.30 * smoothstep(ridge, ridge - 0.10, w.y)), smoothstep(ridge + 0.0016, ridge - 0.0016, w.y));
    }
    return mix(colour, mistColour, smoothstep(-0.05, -0.30, w.y) * 0.75);
  }
  vec3 lightOn(vec3 world) { vec2 at = world.xz / ${(REACH * 2).toFixed(1)} + 0.5; return warmColour * texture2D(lightSheet, vec2(at.x, 1.0 - at.y)).r * step(0.0, min(min(at.x, at.y), min(1.0 - at.x, 1.0 - at.y))) * glow * (1.0 + beat * 0.18); }
  vec3 lightIt(vec3 own, vec3 n, vec3 world, float warm) { return own * (mix(skyLow, skyTop, 0.3) * (0.55 + 0.75 * max(n.y, 0.0)) + skyLow * 0.25 + (lightOn(world) + warmColour * exp(-length(world.xz) * 0.10) * (0.10 + 0.22 * beat) * glow) * warm + vec3(1.0, 0.80, 0.55) * dawn * max(dot(n, normalize(vec3(0.5, 0.35, -0.8))), 0.0)); }
  vec3 intoAir(vec3 colour, vec3 world) { float away = length(world - cameraPosition); return clamp(mix(mix(skyLow, mistColour, 0.55), colour, exp(-away * murk)), 0.0, 4.0); }`;

// A mirror image shows only where the eye looks through the pool
export const THROUGH_POOL = `
  float edgeAt(float way) { return ${POOL.toFixed(1)} + 0.35 * sin(way * 3.0 + 1.0) + 0.22 * sin(way * 7.0 + 0.4); }
  bool isInPool(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return length(on) < edgeAt(atan(on.x, on.y)) + 0.05; }`;

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value});
  return {time: number(0), beat: number(0), glow: number(1), murk: number(0.006), stars: number(1), dawn: number(0), skyTop: colour(0x060a1e), skyLow: colour(0x24365e), mistColour: colour(0x2c3f66), warmColour: colour(0xffb45e), cloudColour: colour(0x2b3a62), lightSheet: {value: null}};
}

// The warm light that lies on the grass under every tree
export function layLight(air, treeList) {
  const SIZE = 512, sheet = Object.assign(document.createElement("canvas"), {width: SIZE, height: SIZE}), pen = sheet.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, SIZE, SIZE);
  pen.globalCompositeOperation = "lighter";
  for (const {x, z, size} of treeList) {
    const u = (x / (REACH * 2) + 0.5) * SIZE, v = (z / (REACH * 2) + 0.5) * SIZE, wide = 7.5 * size / (REACH * 2) * SIZE, light = pen.createRadialGradient(u, v, 0, u, v, wide);
    light.addColorStop(0, "rgba(190,190,190,1)");
    light.addColorStop(0.5, "rgba(80,80,80,1)");
    light.addColorStop(1, "rgba(0,0,0,1)");
    pen.fillStyle = light;
    pen.fillRect(u - wide, v - wide, wide * 2, wide * 2);
  }
  air.lightSheet.value = new THREE.CanvasTexture(sheet);
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    uniforms: air, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} varying vec3 way; void main() { gl_FragColor = vec4(airAt(normalize(way), 1.0), 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

// The pool in two sheets: the mirrored sky under the mirror images, and the skin of the water over them. Between them and the real world the depth is wiped
export function buildPool(air) {
  const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", shape = new THREE.CircleGeometry(POOL + 1.4, 128).rotateX(-Math.PI / 2);
  const SWELL = "float swell(vec2 p) { return fbm2(p * 0.7 + vec2(time * 0.07, time * 0.05)) + 0.5 * fbm2(p * 1.9 - vec2(time * 0.08, time * 0.11)); } vec2 slopeAt(vec2 p) { float here = swell(p); return vec2(swell(p + vec2(0.07, 0.0)) - here, swell(p + vec2(0.0, 0.07)) - here) / 0.07 * 0.045; }";
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${SWELL} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(vec3(back.x, abs(back.y), back.z), 0.6), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, transparent: true, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${SWELL} varying vec3 vWorld;
    void main() {
      vec3 look = normalize(vWorld - cameraPosition); float glance = 0.08 + 0.92 * pow(clamp(1.0 + look.y, 0.0, 1.0), 2.6); vec2 slope = slopeAt(vWorld.xz);
      vec3 back = reflect(look, normalize(vec3(-slope.x, 1.0, -slope.y))), shine = (airAt(vec3(back.x, abs(back.y), back.z), 0.0) - airAt(vec3(look.x, abs(look.y), look.z), 0.0)) * glance * 1.4;
      gl_FragColor = vec4(skyTop * 0.55 + shine, mix(0.72, 0.12, glance));
    }`}));
  skin.renderOrder = 1.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return [under, wipe, skin];
}

export function buildHill(air) {
  const AROUND = 220, OUT = 90, spot = [], list = [];
  for (let out = 0; out <= OUT; out += 1) for (let around = 0; around <= AROUND; around += 1) {
    const way = around / AROUND * Math.PI * 2, far = 11.6 + (out / OUT) ** 2.2 * 420;
    spot.push(Math.sin(way) * far, hillAt(Math.sin(way) * far, Math.cos(way) * far), Math.cos(way) * far);
  }
  for (let out = 0; out < OUT; out += 1) for (let around = 0; around < AROUND; around += 1) { const at = out * (AROUND + 1) + around; list.push(at, at + AROUND + 1, at + AROUND + 2, at, at + AROUND + 2, at + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: air, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vWorld, vNormal_; void main() { vWorld = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} ${THROUGH_POOL} varying vec3 vWorld, vNormal_;
      void main() {
        vec2 p = vWorld.xz; float far = length(p), shore = far - edgeAt(atan(p.x, p.y)); if (shore < 0.0 || isInPool(vWorld)) discard;        // the far side of the hill lies lower than the water and would show through it
        // grass seen from afar: strokes that lean with the wind, lighter where it bends
        float wind = noise2(p * 0.12 + vec2(time * 0.25, 0.0)), stroke = noise2(vec2(p.x * 9.0 + wind * 2.0, p.y * 2.4)) * 0.6 + 0.4 * noise2(p * 14.0), patch_ = fbm2(p * 0.18);
        vec3 grass = mix(vec3(0.050, 0.085, 0.050), vec3(0.27, 0.37, 0.18), stroke * (0.45 + 0.55 * patch_) + 0.18 * (wind - 0.5)), stone = vec3(0.20, 0.19, 0.18) * (0.6 + 0.6 * noise2(p * 7.0));
        // flat stones round the water
        float slab = smoothstep(0.75, 0.6, shore) * step(0.16, abs(fract(atan(p.x, p.y) * 9.0) - 0.5) + 0.12 * noise2(p * 3.0)); vec3 own = mix(grass, stone, slab), field = mix(grass, mix(vec3(0.10, 0.12, 0.07), vec3(0.17, 0.16, 0.09), hash2(floor(p / 26.0))), smoothstep(-30.0, -43.0, vWorld.y));
        gl_FragColor = vec4(intoAir(lightIt(mix(own, field, step(1.0, shore)), normalize(vNormal_ * sign(vNormal_.y + 0.0001)), vWorld, 1.0), vWorld), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}

// Blades of grass near the pool. `bladeList`: [{x, z, high, seed}]
export function buildGrass(air, bladeList) {
  const STEPS = 4, spot = [], list = [], geometry = new THREE.InstancedBufferGeometry();
  for (let step = 0; step <= STEPS; step += 1) spot.push(-1, step / STEPS, 0, 1, step / STEPS, 0);
  for (let step = 0; step < STEPS; step += 1) { const at = step * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(bladeList.flatMap(({x, z, high, seed}) => [x, hillAt(x, z) - 0.05, z, high + Math.floor(seed * 100) * 100])), 4));
  geometry.instanceCount = bladeList.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: air, side: THREE.DoubleSide,
    vertexShader: `${NOISE} uniform float time; attribute vec4 aPlace; varying vec3 vWorld; varying float vUp, vSeed;
      void main() {
        float seed = floor(aPlace.w / 100.0) / 100.0, high = mod(aPlace.w, 100.0), u = position.y, way = seed * 6.28318 * 7.0, wind = noise2(aPlace.xz * 0.12 + vec2(time * 0.25, 0.0)) - 0.35 + 0.12 * sin(time * 1.7 + seed * 40.0);
        vec2 lean = vec2(sin(way), cos(way)) * 0.35 * high + vec2(1.0, 0.25) * wind * high * 0.9;
        vWorld = aPlace.xyz + vec3(lean.x * u * u, high * u * (1.0 - 0.18 * u), lean.y * u * u) + vec3(cos(way), 0.0, -sin(way)) * position.x * 0.035 * (1.0 - u * 0.92); vUp = u; vSeed = seed;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `${NOISE} ${AIR} ${THROUGH_POOL} varying vec3 vWorld; varying float vUp, vSeed;
      void main() { if (isInPool(vWorld)) discard; vec3 own = mix(vec3(0.05, 0.085, 0.05), mix(vec3(0.27, 0.40, 0.18), vec3(0.38, 0.42, 0.22), vSeed), vUp); gl_FragColor = vec4(intoAir(lightIt(own, vec3(0.0, 1.0, 0.0), vWorld, 0.6 + 0.9 * vUp), vWorld), 1.0); }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}

// The town in the valley: steep roofs, a chimney on some, windows of which every third one is lit. `houseList`: [{x, z, wide, deep, high, roof, turn, seed}]
export function buildTown(air, houseList) {
  const spot = [], face = [], list = [];
  const addQuad = (kind, corners) => { const at = spot.length / 3; corners.forEach((corner, number) => { spot.push(...corner); face.push(kind, [0, 1, 1, 0][number], [0, 0, 1, 1][number]); }); list.push(at, at + 1, at + 2, at, at + 2, at + 3); };
  const h = 0.5, e = 0.57;
  addQuad(0, [[-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]]);
  addQuad(1, [[h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h]]);
  addQuad(0, [[h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h]]);
  addQuad(1, [[-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h]]);
  addQuad(2, [[-e, 0.96, e], [e, 0.96, e], [e, 2, 0], [-e, 2, 0]]);
  addQuad(2, [[e, 0.96, -e], [-e, 0.96, -e], [-e, 2, 0], [e, 2, 0]]);
  addQuad(3, [[h, 1, h], [h, 1, -h], [h, 2, 0], [h, 2, 0]]);
  addQuad(3, [[-h, 1, -h], [-h, 1, h], [-h, 2, 0], [-h, 2, 0]]);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aFace", new THREE.Float32BufferAttribute(face, 3));
  geometry.setIndex(list);
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(houseList.flatMap(({x, z, turn, seed}) => [x, z, turn, seed])), 4));
  geometry.setAttribute("aSize", new THREE.InstancedBufferAttribute(new Float32Array(houseList.flatMap(({wide, high, deep, roof}) => [wide, high, deep, roof])), 4));
  geometry.instanceCount = houseList.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: air, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aFace; attribute vec4 aPlace, aSize; varying vec3 vWorld, vFace; varying vec2 vMetres; varying float vSeed;
      void main() {
        vec3 at = vec3(position.x * aSize.x, min(position.y, 1.0) * aSize.y + max(position.y - 1.0, 0.0) * aSize.w, position.z * aSize.z); float c = cos(aPlace.z), s = sin(aPlace.z);
        vWorld = vec3(aPlace.x + at.x * c + at.z * s, ${VALLEY.toFixed(1)} + at.y, aPlace.y - at.x * s + at.z * c); vFace = aFace; vMetres = aFace.yz * vec2(aFace.x == 0.0 || aFace.x == 2.0 ? aSize.x : aSize.z, aFace.x < 2.0 ? aSize.y : aSize.w); vSeed = aPlace.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `${NOISE} ${AIR} ${THROUGH_POOL} varying vec3 vWorld, vFace; varying vec2 vMetres; varying float vSeed;
      void main() {
        if (isInPool(vWorld)) discard;
        vec3 flat_ = cross(dFdx(vWorld), dFdy(vWorld)), n = flat_ / max(length(flat_), 1e-9); if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
        vec3 own, shine = vec3(0.0);
        if (vFace.x > 1.5 && vFace.x < 2.5) own = mix(vec3(0.42, 0.24, 0.20), vec3(0.30, 0.33, 0.42), step(0.5, fract(vSeed * 7.0))) * (0.7 + 0.5 * noise2(vMetres * vec2(1.4, 2.6)));
        else {
          own = mix(vec3(0.30, 0.28, 0.26), vec3(0.36, 0.30, 0.24), fract(vSeed * 13.0)); vec2 cell = vMetres / vec2(2.6, 3.0), in_ = abs(fract(cell) - 0.5); float one = hash2(floor(cell) + vSeed * 57.0 + vFace.x), pane = step(in_.x, 0.17) * step(in_.y, 0.22) * step(0.35, cell.y) * step(vFace.x, 1.5);
          own = mix(own, vec3(0.03, 0.04, 0.07), pane); shine = warmColour * pane * step(0.45, one) * (0.9 + 0.2 * sin(time * 0.7 + one * 40.0)) * 3.2 * (1.0 - dawn) + own * warmColour * exp(-vMetres.y * 0.35) * 1.4 * step(vFace.x, 1.5) * (1.0 - dawn);
        }
        gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld, 0.0) + shine, vWorld), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}
