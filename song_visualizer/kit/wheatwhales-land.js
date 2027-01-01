// The land of Whales Over the Wheat: a summer field that rises and falls like a sea, a flooded cart track that carries the sky, and the shadows of whales. Where a shadow lies,
// the wheat becomes water: it takes the blue, rolls in waves and wears foam. `sunAt` and `seaAt` tell every other thing of the scene where that is.
import * as THREE from "three";
import {buildRandom} from "./song.js";
import {NOISE} from "./windowmeadow-land.js";

export {NOISE};
const NAME = {x: -30, z: -25, wide: 27, deep: 36};    // the field in which the artist's name is sown with wheat that is still green
export const WHALES = 8, WHEAT = 3.6;           // how many shadows there can be, and how high the wheat stands. The height of the water on the track is 0

const soft = (low, high, value) => { const share = Math.min(1, Math.max(0, (value - low) / (high - low))); return share * share * (3 - 2 * share); };

// ---------- the cart track ----------
// Its middle and its half width at a place along it; it widens to a pool where she dances
export const trackMid = (z) => 5 * Math.sin(z * 0.022);
export const trackHalf = (z) => (3.4 + 8.6 * Math.exp(-((z / 17) ** 2)) + 0.32 * Math.sin(z * 0.7) + 0.18 * Math.sin(z * 1.9 + 1)) * soft(-150, -110, z) * (1 - soft(52, 72, z));
export const shoreAt = (x, z) => Math.abs(x - trackMid(z)) - trackHalf(z);
export function fieldAt(x, z) {
  const away = Math.max(0, shoreAt(x, z)), far = Math.hypot(x, z);

  return -0.05 + 0.32 * soft(0, 1.6, away) + soft(8, 70, away) * (1.7 * Math.sin(x * 0.035 + 1) * Math.cos(z * 0.028) + 0.5) + soft(90, 420, far) * 8 * (0.8 + Math.sin(x * 0.012 + 2) * Math.cos(z * 0.010));
}

export const THROUGH_FLOOR = `
  float shoreAt(vec2 p) { float z = p.y, half_ = (3.4 + 8.6 * exp(-pow(z / 17.0, 2.0)) + 0.32 * sin(z * 0.7) + 0.18 * sin(z * 1.9 + 1.0)) * smoothstep(-150.0, -110.0, z) * (1.0 - smoothstep(52.0, 72.0, z)); return abs(p.x - 5.0 * sin(z * 0.022)) - half_; }
  bool isInFloor(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return shoreAt(on) < 0.05; }`;

// ---------- the light ----------
// `airAt`: the sky in a direction; `shadeAt`: how deep a point lies in a whale's shadow; `seaAt`: how much of the wheat is water there; `sunAt`: the sunlight that arrives;
// `lightIt` lights a surface; `intoAir` lays the haze of the distance over it. One of `whales` is a shadow on the ground: its middle x and z, its heading (0 swims to +z), its length
export const AIR = `
  uniform vec3 skyTop, skyLow, mistColour, sunColour, cloudColour, sunWay, seaDeep, seaPale; uniform float time, beat, murk, clouds, stars, seaAll, wind, named; uniform vec4 whales[${WHALES}]; uniform float dark[${WHALES}]; uniform sampler2D letters;
  // where the artist's name is sown in green, 1 inside a letter
  float greenAt(vec2 p) { vec2 at = vec2((p.x - ${NAME.x.toFixed(1)}) / ${NAME.wide.toFixed(1)} + 0.5, 0.5 - (p.y - ${NAME.z.toFixed(1)}) / ${NAME.deep.toFixed(1)}); return at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 ? 0.0 : texture2D(letters, at).a * named; }
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.75, pow(h, 0.8))); float toSun = max(dot(w, sunWay), 0.0);
    if (stars > 0.0) { vec2 at = vec2(round_ * 40.0, asin(clamp(w.y, 0.0, 1.0)) * 40.0), cell = floor(at); float own = hash2(cell); vec2 off = fract(at) - 0.5 - 0.6 * (vec2(fract(own * 31.0), fract(own * 57.0)) - 0.5); colour += vec3(0.9, 0.95, 1.0) * stars * smoothstep(0.03 + 0.09 * pow(fract(own * 73.0), 3.0), 0.0, length(off * vec2(cos(asin(clamp(w.y, 0.0, 1.0))), 1.0))) * step(0.76, own) * (0.35 + 0.65 * fract(own * 41.0)) * (0.7 + 0.3 * sin(time * 2.0 + own * 90.0)) * smoothstep(0.05, 0.3, h); }
    // thin high streaks, and white towers that stand all round on the horizon
    vec2 on = w.xz / (h + 0.20) * 0.45 + vec2(time * 0.006, 0.0); float veil = smoothstep(0.45, 0.85, fbm2(on * vec2(0.7, 2.6) + 2.0)) * smoothstep(0.10, 0.45, h); colour = mix(colour, cloudColour, veil * 0.30 * (0.4 + clouds));
    colour += sunColour * (3.0 * pow(toSun, 900.0) + 0.28 * pow(toSun, 60.0) + 0.16 * pow(toSun, 7.0)) * (1.0 - 0.7 * clouds) * fine;
    vec2 q = vec2(round_ * 2.6 + time * 0.003, h * 4.6); float heap = fbm2(q * 1.5 + 7.0) * 0.75 + fbm2(q * 6.0) * 0.25, high = 0.16 + 0.42 * noise2(vec2(round_ * 1.7 + 3.0, 2.0)) * (0.5 + clouds), cover = smoothstep(0.40, 0.47, heap + 0.30 - 0.52 * h / high) * smoothstep(1.25, 0.95, h / high);
    vec2 toLight = normalize(vec2(sunWay.x, 0.7)) * 0.10; float lit = clamp(0.62 + 3.4 * (heap - (fbm2((q + toLight) * 1.5 + 7.0) * 0.75 + fbm2((q + toLight) * 6.0) * 0.25)), 0.0, 1.0); colour = mix(colour, mix(mix(skyLow, cloudColour, 0.42) * 0.92, cloudColour + sunColour * 0.14, lit), cover * (0.55 + 0.40 * clouds) * smoothstep(0.0, 0.05, h));
    // three rows of far land: fields in bands, with dark hedges between them
    for (int row = 0; row < 3; row++) {
      float r = float(2 - row), ridge = 0.020 * r + 0.004 + (0.022 + 0.006 * r) * fbm2(vec2(round_ * (2.4 - r * 0.4) + r * 17.0, r * 5.0)) + 0.0035 * step(0.45, noise2(vec2(round_ * 26.0 + r * 9.0, r))) * noise2(vec2(round_ * 190.0, r)), band = noise2(vec2(round_ * 7.0 + w.y * 40.0 + r * 5.0, w.y * 260.0));
      vec3 land = mix(vec3(0.62, 0.47, 0.17), vec3(0.24, 0.33, 0.12), smoothstep(0.42, 0.58, band)) * (skyLow * 0.45 + sunColour * 0.50 * (1.0 - 0.6 * clouds)); colour = mix(colour, mix(land, mistColour, 0.24 + r * 0.24), smoothstep(ridge + 0.0014, ridge - 0.0014, w.y));
    }
    return mix(colour, mix(vec3(0.62, 0.45, 0.15), seaDeep, seaAll) * (skyLow * 0.5 + sunColour * 0.4), smoothstep(0.004, -0.02, w.y) * 0.9);
  }
  // a whale seen from above, one long: x runs from its nose (0) to its tail (1), y across. Over 0 inside, blurred by \`blur\`
  float whaleAt(vec2 q, float blur) {
    float t = q.x, y = abs(q.y), wide = 0.128 * pow(max(sin(3.14159 * pow(clamp(t, 0.0, 1.0), 0.62)), 0.0), 0.75) * (1.0 - 0.35 * t) * mix(0.55, 1.0, smoothstep(0.0, 0.24, t)) + 0.012, body = smoothstep(blur, -blur, y - wide) * smoothstep(-blur, blur, t) * smoothstep(1.02 + blur, 1.02 - blur, t);
    vec2 arm = vec2(t - 0.29, y - 0.09), way = normalize(vec2(0.62, 0.78)); float along = dot(arm, way) / 0.27, off = abs(dot(arm, vec2(way.y, -way.x)) + 0.05 * along * along), fin = smoothstep(blur, -blur, off - 0.040 * pow(max(1.0 - along, 0.0), 0.5)) * smoothstep(-0.1, 0.1, along) * smoothstep(1.0 + blur, 1.0 - blur, along);
    float lobe = y / 0.19, front = 0.955 + 0.30 * y + 0.10 * y * lobe, back_ = 1.035 + 0.24 * y - 0.02 * lobe, tail = smoothstep(-blur, blur, t - front) * smoothstep(blur, -blur, t - back_) * smoothstep(1.0 + blur * 5.0, 1.0 - blur * 5.0, lobe);
    return max(body, max(fin, tail));
  }
  vec2 onWhale(vec2 p, vec4 one) { vec2 d = p - one.xy, ahead = vec2(sin(one.z), cos(one.z)); return vec2(0.5 - dot(d, ahead) / one.w, dot(d, vec2(ahead.y, -ahead.x)) / one.w); }
  vec2 onGround(vec3 world) { return world.xz - sunWay.xz / max(sunWay.y, 0.22) * max(world.y, 0.0); }
  float shadeAt(vec3 world) { vec2 p = onGround(world); float most = 0.0; for (int n = 0; n < ${WHALES}; n++) if (dark[n] > 0.0) most = max(most, dark[n] * whaleAt(onWhale(p, whales[n]), 0.022)); return most; }
  // the water follows the shadow and stays behind it for a while, as a wake that grows wider and shallower
  float seaAt(vec2 p) {
    float most = seaAll; for (int n = 0; n < ${WHALES}; n++) if (dark[n] > 0.0) { vec2 q = onWhale(p, whales[n]); float wake = smoothstep(0.45, 0.75, q.x) * smoothstep(2.3, 0.9, q.x) * smoothstep(0.10 + 0.10 * q.x, 0.02, abs(q.y) + 0.03 * sin(q.x * 14.0 - time)); most = max(most, dark[n] * max(whaleAt(q, 0.055), wake * 0.85)); }
    return most;
  }
  float swellAt(vec2 p) { p += 9.0 * (vec2(noise2(p * 0.045 + 3.0), noise2(p * 0.045 + 17.0)) - 0.5) + 3.0 * (vec2(noise2(p * 0.17 + 5.0), noise2(p * 0.17 + 29.0)) - 0.5); return 0.50 * sin(dot(p, vec2(0.23, 0.17)) + time * 1.2) + 0.32 * sin(dot(p, vec2(-0.14, 0.41)) + time * 1.7) + 0.18 * sin(dot(p, vec2(0.62, -0.21)) + time * 2.3); }
  // the wind as it runs over the field: 0 calm to 1, in long fronts
  float gustAt(vec2 p) { return wind * smoothstep(0.30, 0.78, noise2(p * vec2(0.035, 0.055) + vec2(-time * 0.42, time * 0.10)) * 0.75 + 0.25 * noise2(p * 0.16 + vec2(-time * 0.9, 0.0))); }
  vec3 seaColour(vec2 p, float up) { float swell = swellAt(p), foam = smoothstep(0.55, 0.95, swell + 0.60 * (fbm2(p * vec2(0.5, 1.1) + time * 0.25) - 0.42)) * smoothstep(0.35, 1.0, up); return mix(mix(seaDeep, seaPale, smoothstep(-0.7, 0.9, swell) * (0.35 + 0.65 * up)), vec3(0.86, 0.95, 0.93), foam * 0.80); }
  vec3 sunAt(vec3 world) { return sunColour * (1.0 - 0.88 * shadeAt(world)) * (1.0 - 0.70 * clouds); }
  vec3 lightIt(vec3 own, vec3 n, vec3 sun) { return own * (mix(skyLow, skyTop, 0.35) * (0.30 + 0.16 * n.y) + vec3(0.09, 0.07, 0.03) * (1.0 - clouds) + sun * (0.22 + 1.75 * max(dot(n, sunWay), 0.0))); }
  vec3 intoAir(vec3 colour, vec3 world) { float away = length(world - cameraPosition); return clamp(mix(mix(skyLow, mistColour, 0.7), colour, exp(-away * murk)), 0.0, 4.0); }`;

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value}), pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024}).getContext("2d");
  // two rows of tall letters, since the camera looks along the field and sees them flattened
  pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "700 330px Arial, sans-serif"; pen.letterSpacing = "34px"; pen.scale(1, 1.45);
  pen.fillText("PJ", 529, 190, 990);
  pen.fillText("ABSI", 529, 535, 990);
  const air = {letters: {value: new THREE.CanvasTexture(pen.canvas)},time: number(0), beat: number(0), murk: number(0.0016), clouds: number(0.15), stars: number(0), seaAll: number(0), wind: number(1), named: number(1),skyTop: colour(0x1c66c8), skyLow: colour(0xa6d2ee), mistColour: colour(0xdcdcc4), sunColour: colour(0xfff0c8), cloudColour: colour(0xffffff),
    seaDeep: colour(0x042a5c), seaPale: colour(0x1c86b4), sunWay: {value: new THREE.Vector3(0.30, 0.72, -0.62).normalize()}, whales: {value: Array.from({length: WHALES}, () => new THREE.Vector4(0, 0, 0, 40))}, dark: {value: Array(WHALES).fill(0)}};

  // Lays the shadow of a whale that swims at (x, y, z): it falls where the sun behind the whale points to
  function setShadow(place, {x, y, z, heading, long}, much) {
    const way = air.sunWay.value, far = y / Math.max(way.y, 0.22);
    air.whales.value[place].set(x - way.x * far, z - way.z * far, heading, long);
    air.dark.value[place] = much;
  }

  // How deep the point (x, y, z) lies in the shadow of a body, for the numbers of the program
  function shadeOn(x, y, z) {
    const way = air.sunWay.value, far = y / Math.max(way.y, 0.22), px = x - way.x * far, pz = z - way.z * far;

    return Math.max(...air.whales.value.map((one, place) => {
      const dx = px - one.x, dz = pz - one.y, along = (dx * Math.sin(one.z) + dz * Math.cos(one.z)) / one.w, across = (dx * Math.cos(one.z) - dz * Math.sin(one.z)) / one.w;
      return air.dark.value[place] * (1 - soft(0.85, 1.15, Math.hypot((along - 0.08) / 0.42, across / 0.125)));
    }));
  }

  return {uniforms: air, setShadow, shadeOn};
}

const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }";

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

// The water of the track: the mirrored sky, then the mirror images over it, then a skin that shows the clay under it where one looks down
export function buildTrack(air) {
  const spot = [], list = [], ROWS = 260, COLS = 10;
  for (let row = 0; row <= ROWS; row += 1) for (let col = 0; col <= COLS; col += 1) { const z = 72 - 222 * row / ROWS; spot.push(trackMid(z) + (col / COLS * 2 - 1) * (trackHalf(z) + 0.6), 0, z); }
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) { const at = row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  shape.setIndex(list);
  const SLOPE = `vec2 slopeAt(vec2 p) { float at = 0.10; vec2 run = vec2(-time * 0.10, time * 0.05); float here = fbm2(p * 0.9 + run), gusty = 0.018 + 0.05 * gustAt(p); return vec2(fbm2((p + vec2(at, 0.0)) * 0.9 + run) - here, fbm2((p + vec2(0.0, at)) * 0.9 + run) - here) / at * gusty; }`;
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${SLOPE} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(vec3(back.x, abs(back.y), back.z), 0.6), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} ${SLOPE} varying vec3 vWorld;
    void main() {
      vec2 p = vWorld.xz; float shore = shoreAt(p); if (shore > 0.0) discard;
      vec3 look = normalize(vWorld - cameraPosition); vec2 slope = slopeAt(p); vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)); float glance = 0.10 + 0.90 * pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 1.7), across = p.x - 5.0 * sin(p.y * 0.022);
      // two old ruts, pebbles and sunk straw under a hand of clear water
      float rut = smoothstep(0.9, 0.2, abs(abs(across) - 2.1)), clay = fbm2(p * 1.3), pebble = smoothstep(0.34, 0.20, length(fract(p * 2.2) - 0.5 - 0.3 * (vec2(hash2(floor(p * 2.2)), hash2(floor(p * 2.2) + 7.0)) - 0.5))) * step(0.90, hash2(floor(p * 2.2) + 3.0)); vec2 lay = mat2(0.8, -0.6, 0.6, 0.8) * p; float straw = step(0.988, hash2(floor(lay * vec2(1.1, 14.0)))) * step(0.25, fract(lay.y * 14.0));
      vec3 bed = mix(vec3(0.20, 0.145, 0.085), vec3(0.42, 0.32, 0.20), clay) * (1.0 - 0.35 * rut); bed = mix(bed, vec3(0.34, 0.29, 0.22) * (0.7 + 0.5 * hash2(floor(p * 2.2))), pebble * 0.8); bed = mix(bed, vec3(0.74, 0.58, 0.28), straw * 0.7);
      vec3 sun = sunAt(vWorld); float deep = smoothstep(0.0, -1.4, shore), light = pow(1.0 - abs(noise2(p * 1.6 + slope * 30.0 + time * 0.25) * 2.0 - 1.0), 5.0); vec3 colour = lightIt(bed, vec3(0.0, 1.0, 0.0), sun) * (0.80 + 0.9 * light * deep * dot(sun, vec3(0.33))); float sea = seaAt(p); colour = mix(colour, seaColour(p, 0.6) * (skyLow * 0.5 + sun * 0.5), sea * 0.75);
      vec3 back = reflect(look, n); colour += sunColour * pow(max(dot(back, sunWay), 0.0), 420.0) * 1.5 * (1.0 - clouds) * (1.0 - shadeAt(vWorld));
      // from high up one sees the mirrored sky in the middle of the water, and the clay only near the bank: else the track looks like mud
      float high = smoothstep(7.5, 16.0, cameraPosition.y) * smoothstep(0.0, -2.2, shore);
      gl_FragColor = vec4(intoAir(colour, vWorld), clamp(1.0 - glance * 0.96, 0.05, 1.0) * mix(1.0, 0.96, deep) * (1.0 - 0.72 * high));
    }`}));
  skin.renderOrder = -3.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return [under, wipe, skin];
}

// The field as one closed cover just under the ears: far away it is all one sees of the wheat, near by it is the shade between the stalks
export function buildField(air) {
  const spot = [], more = [], list = [], ROWS = 300, COLS = 90, rowList = Array.from({length: ROWS + 1}, (_, row) => { const share = row / ROWS * 2 - 1; return -30 + Math.sign(share) * Math.abs(share) ** 2 * 560 + share * 60; });
  for (const side of [-1, 1]) {
    const start = spot.length / 3;
    for (const z of rowList) for (let col = 0; col <= COLS; col += 1) {
      const away = -0.6 + (col / COLS) ** 3 * 620 + col / COLS * 9, x = trackMid(z) + side * (Math.max(0, trackHalf(z)) + away), cover = WHEAT * (0.56 + 0.26 * soft(10, 45, away)) * soft(0.5, 2.2, away);
      spot.push(x, fieldAt(x, z) + cover, z); more.push(cover / WHEAT);
    }
    for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) { const at = start + row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aCover", new THREE.Float32BufferAttribute(more, 1));
  geometry.setIndex(list);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide,
    vertexShader: `${NOISE} ${AIR} attribute float aCover; varying vec3 vWorld; varying float vCover, vSea; void main() { vWorld = position; vSea = seaAt(position.xz) * smoothstep(0.2, 0.7, aCover); vWorld.y += vSea * swellAt(position.xz) * 1.1 - 0.35 * gustAt(position.xz) * aCover * (1.0 - vSea); vCover = aCover; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} varying vec3 vWorld; varying float vCover, vSea;
      void main() {
        vec2 p = vWorld.xz; if (shoreAt(p) < 0.0) discard; float away = length(vWorld - cameraPosition), far = smoothstep(14.0, 60.0, away), gust = gustAt(p), sea = seaAt(p) * smoothstep(0.2, 0.7, vCover);
        // the grain of the ears, which grows finer and then fades with the distance, over wide patches that ripened sooner or later
        float grain = mix(noise2(p * vec2(7.0, 3.0)), 0.5, smoothstep(40.0, 140.0, away)) * 0.6 + 0.4 * mix(noise2(p * vec2(2.2, 0.9)), 0.5, smoothstep(120.0, 420.0, away)), patch_ = fbm2(p * 0.022);
        vec3 ripe = mix(vec3(0.50, 0.31, 0.07), vec3(0.84, 0.57, 0.18), grain); ripe = mix(ripe, vec3(0.60, 0.56, 0.22), 0.40 * smoothstep(0.45, 0.70, patch_)) * mix(1.0, 1.28, gust); vec3 shade = mix(vec3(0.10, 0.075, 0.03), vec3(0.30, 0.21, 0.08), grain), own = mix(shade, ripe, max(far, 0.0));
        // the bank is dark earth, wet beside the water, with crumbs, small stones and old straw
        float crumb = noise2(p * vec2(19.0, 17.0)) * 0.6 + 0.4 * noise2(p * 47.0), straw = smoothstep(0.80, 0.95, noise2(vec2(p.x * 5.0 + p.y * 9.0, p.y * 40.0 - p.x * 26.0))), damp = smoothstep(1.1, 0.0, shoreAt(p)); vec3 earth = mix(vec3(0.045, 0.030, 0.018), vec3(0.19, 0.135, 0.080), crumb * crumb) + vec3(0.16, 0.115, 0.045) * straw; earth = mix(earth, vec3(0.070, 0.105, 0.030), 0.6 * smoothstep(0.50, 0.72, noise2(p * 1.7 + 3.0))) * mix(1.0, 0.45, damp);
        own = mix(own, earth, smoothstep(0.45, 0.10, vCover)); own = mix(own, mix(vec3(0.05, 0.13, 0.03), vec3(0.16, 0.32, 0.07), grain), greenAt(p)); own = mix(own, seaColour(p, mix(0.30, 1.0, far)), sea);
        vec3 sun = sunAt(vWorld), n = normalize(vec3(0.25 * (grain - 0.5) + 0.3 * gust, 1.0, 0.25 * (noise2(p * 5.0 + 9.0) - 0.5))); vec3 colour = lightIt(own, n, sun);
        // ears against the light have bright rims
        vec3 look = normalize(vWorld - cameraPosition); colour += sun * mix(vec3(1.0, 0.80, 0.42), vec3(0.55, 0.95, 1.0), sea) * far * 0.30 * pow(max(dot(look, sunWay), 0.0), 3.0) * (0.35 + 0.65 * gust + 0.4 * grain);
        gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
      }`}));
  mesh.frustumCulled = false;

  return mesh;
}

// Low grass on the bank: it covers the feet of the stalks, which would seem to end in the air, and breaks the line between earth and water. Upright, and upside down in the water
export function buildBankGrass(air, count = 15000) {
  const random = buildRandom(77), spot = [], list = [], place = [], own = [], ROWS = 5;
  for (let row = 0; row <= ROWS; row += 1) spot.push(row / ROWS, -1, 0, row / ROWS, 1, 0);
  for (let row = 0; row < ROWS; row += 1) list.push(row * 2, row * 2 + 1, row * 2 + 2, row * 2 + 1, row * 2 + 3, row * 2 + 2);
  for (let tuft = 0; tuft < count / 12; tuft += 1) {
    const z = 34 - 78 * random(), side = random() < 0.5 ? -1 : 1, away = -0.10 + 1.5 * random() ** 1.4, long_ = 0.45 + 0.75 * random() ** 1.5, tone = random();
    for (let blade = 0; blade < 12; blade += 1) { const at = z + (random() - 0.5) * 0.45, x = trackMid(at) + side * (trackHalf(at) + away + (random() - 0.5) * 0.35); place.push(x, fieldAt(x, at) - 0.03, at, long_ * (0.55 + 0.6 * random())); own.push(random() * Math.PI * 2, tone, random()); }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(new Float32Array(own), 3));
  geometry.instanceCount = place.length / 4;

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} ${AIR} uniform float flip; attribute vec4 aPlace; attribute vec3 aOwn; varying vec3 vWorld, vNormal_, vSun; varying vec3 vMore;
        void main() {
          float u = position.x, bow = 0.35 + 0.75 * aOwn.z; vec3 go = vec3(sin(aOwn.x), 0.0, cos(aOwn.x)); float blow = 0.10 * sin(time * 1.7 + aPlace.x * 0.9 + aOwn.x) * u * u;
          vec3 p = aPlace.xyz + (vec3(0.0, u * (1.0 - 0.38 * bow * u), 0.0) + (go * bow * 0.75 + vec3(0.6, 0.0, 0.3) * blow) * u * u) * aPlace.w; vec3 to = normalize(cross(vec3(go.x * u, 1.0, go.z * u), cameraPosition - p)); p += to * position.y * 0.021 * pow(1.0 - u, 0.7);
          vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = normalize(vec3(-go.x * 0.6 * u, 1.0, -go.z * 0.6 * u) + to * position.y * 0.5); vMore = vec3(u, aOwn.yz); vSun = sunAt(p); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_, vSun; varying vec3 vMore;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 own = mix(mix(vec3(0.13, 0.21, 0.055), vec3(0.24, 0.33, 0.10), vMore.z), vec3(0.50, 0.40, 0.17), 0.75 * smoothstep(0.45, 1.0, vMore.y)) * mix(0.28, 1.15, smoothstep(0.0, 0.8, vMore.x));
          gl_FragColor = vec4(intoAir(lightIt(own, normalize(vNormal_), vSun) + own * vSun * 0.30 * vMore.x, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
}

// ---------- the wheat ----------
// Where the stalks stand. `edge`: beside the water, seen in it too; `near`: with every grain; `far`: simpler ones
export function sowWheat(seed, {near = 7000, far = 46000} = {}) {
  const random = buildRandom(seed), sow = (count, place) => Array.from({length: count}, () => { const {z, away} = place(), side = random() < 0.5 ? -1 : 1, x = trackMid(z) + side * (trackHalf(z) + away); return {x, y: fieldAt(x, z), z, high: WHEAT * (0.86 + 0.26 * random()) * (0.55 + 0.45 * soft(0, 1.3, away)), seed: random()}; });

  return {
    edge: sow(3200, () => ({z: 34 - 78 * random(), away: 0.05 + 1.6 * random() ** 1.5})),
    near: sow(near, () => ({z: 32 - 60 * random(), away: 0.4 + 9 * random() ** 1.3})),
    far: sow(far, () => { const z = 44 - 150 * random() ** 1.15, away = 0.8 + 74 * random() ** 1.7; return {z, away: z < 32 && z > -28 && away < 9 ? away + 8.6 : away}; }),
  };
}

// `stalkList`: [{x, y, z, high, seed}]. `hasMirror`: draws it in the water of the track too. Returns {meshList, setLevels}: a level over 0 lets the ear shine with its pitch
export function buildWheat(air, stalkList, {isFine = true, hasMirror = false} = {}) {
  const spot = [], part = [], list = [], addSheet = (kind, own, rows, cols) => {
    const start = spot.length / 3;
    for (let row = 0; row <= rows; row += 1) for (let col = 0; col <= cols; col += 1) { spot.push(row / rows, col / cols * 2 - 1, own); part.push(kind); }
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) { const at = start + row * (cols + 1) + col; list.push(at, at + 1, at + cols + 1, at + 1, at + cols + 2, at + cols + 1); }
  };
  addSheet(0, 0, 5, isFine ? 3 : 1);
  addSheet(1, 0, isFine ? 34 : 5, isFine ? 9 : 4);
  for (let awn = 0; awn < (isFine ? 16 : 5); awn += 1) addSheet(2, awn * (isFine ? 1 : 3.2), 2, 1);
  for (let leaf = 0; leaf < (isFine ? 2 : 1); leaf += 1) addSheet(3, leaf, 5, 1);
  const geometry = new THREE.InstancedBufferGeometry(), levels = new Float32Array(stalkList.length);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
  geometry.setIndex(list);
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(stalkList.flatMap(({x, y, z}) => [x, y, z])), 3));
  geometry.setAttribute("aMore", new THREE.InstancedBufferAttribute(new Float32Array(stalkList.flatMap(({high, seed}) => [high, seed])), 2));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = stalkList.length;
  const meshList = (hasMirror ? [1, -1] : [1]).map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} ${AIR} uniform float flip; attribute float aPart, aLevel; attribute vec3 aPlace; attribute vec2 aMore; varying vec3 vWorld, vNormal_, vSun; varying vec2 vAt; varying float vPart, vSeed, vSea, vLevel, vGrain, vGreen;
        void main() {
          float seed = aMore.y, high = aMore.x, u = position.x, v = position.y, number = position.z, turn = seed * 43.98, gust = gustAt(aPlace.xz), sea = seaAt(aPlace.xz), swell = swellAt(aPlace.xz);
          // the wind bends it in long fronts; under the shadow it rolls with the waves
          vec2 lean = vec2(sin(turn), cos(turn)) * 0.10 * high + vec2(0.95, 0.30) * (0.04 + 0.20 * gust + 0.035 * wind * sin(time * 2.3 + seed * 40.0 + aPlace.x * 0.4)) * high * (1.0 - 0.6 * sea) + vec2(0.7, 0.5) * sea * 0.16 * high * cos(dot(aPlace.xz, vec2(0.23, 0.17)) + time * 1.2); high *= 1.0 - 0.10 * gust; vGreen = greenAt(aPlace.xz);
          // an eye that stands low in the field parts the stalks round it
          high *= mix(smoothstep(2.6, 6.0, length(aPlace.xz - cameraPosition.xz)), 1.0, smoothstep(6.0, 9.0, cameraPosition.y));
          vec3 foot = aPlace, top = foot + vec3(lean.x, high, lean.y); top.y += sea * swell * 1.1; vec3 rise = normalize(vec3(lean.x * 1.6, high, lean.y * 1.6)), outward = normalize(vec3(lean.x + 0.3 * sin(turn), 0.0, lean.y + 0.3 * cos(turn))), axis = normalize(rise + outward * (0.35 + 0.5 * fract(seed * 7.0)) - vec3(0.0, 0.25, 0.0)); vec3 side = normalize(cross(axis, vec3(0.0, 1.0, 0.01))), over = cross(side, axis), n = over; vec3 p; float a = v * 3.14159, long_ = 0.74 + 0.22 * fract(seed * 13.0); vGrain = 0.0;
          if (aPart < 0.5) { p = mix(foot, top, u); p.xz -= lean * u * (1.0 - u); vec3 to = normalize(cross(rise, normalize(cameraPosition - p))); p += to * v * 0.020; n = normalize(cameraPosition - p) + to * v; }
          else if (aPart < 1.5) {
            // the ear: two rows of fat grains that sit across from each other
            float row = u * 10.0 + (cos(a) > 0.0 ? 0.0 : 0.5) - 0.45 * abs(sin(a)), in_ = fract(row), thick = (0.022 + 0.042 * pow(sin(3.14159 * pow(u, 0.75) * 0.94 + 0.06), 0.6)) * ${isFine ? "(0.55 + 0.85 * sin(3.14159 * pow(in_, 0.50)) * (0.45 + 0.55 * abs(cos(a))))" : "1.15"}; vec3 far = side * cos(a) * 1.25 + over * sin(a) * 0.80; p = top + axis * u * long_ + far * thick - vec3(0.0, 0.10, 0.0) * u * u; n = normalize(far + axis * (${isFine ? "0.8 * (in_ - 0.35)" : "0.0"})); vGrain = in_;
          } else if (aPart < 2.5) {
            // the long hairs behind the grains
            float at = (number + 0.5) / 16.5, way = mod(number, 2.0) < 0.5 ? 1.0 : -1.0; vec3 from = top + axis * at * long_ * 0.96 + side * way * 0.07, go = normalize(axis + side * way * (0.34 - 0.16 * at) + over * 0.24 * sin(number * 2.4)); p = from + go * u * (0.72 - 0.22 * at) - vec3(0.0, 0.08, 0.0) * u * u; vec3 to = normalize(cross(go, normalize(cameraPosition - p))); p += to * v * 0.0075 * (1.0 - 0.8 * u); n = over;
          } else {
            float at = 0.38 + 0.26 * number, way = turn + number * 2.6; vec3 from = mix(foot, top, at), go = vec3(sin(way), 0.0, cos(way)); from.xz -= lean * at * (1.0 - at); p = from + go * u * high * 0.26 + vec3(0.0, high * (0.20 * u - 0.36 * u * u), 0.0) + vec3(go.z, 0.0, -go.x) * v * 0.055 * pow(1.0 - u, 0.6) * smoothstep(-0.1, 0.2, u); n = normalize(vec3(-go.x * 0.4, 1.0, -go.z * 0.4));
          }
          vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = n; vAt = vec2(u, v); vPart = aPart; vSeed = seed; vSea = sea; vLevel = aLevel; vSun = sunAt(p); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_, vSun; varying vec2 vAt; varying float vPart, vSeed, vSea, vLevel, vGrain, vGreen;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; vec3 own; float up = 1.0, thin = 0.5;
          if (vPart < 0.5) { up = vAt.x; own = mix(vec3(0.34, 0.31, 0.11), vec3(0.82, 0.64, 0.28), smoothstep(0.1, 0.9, up + 0.2 * (vSeed - 0.5))) * mix(0.35, 1.0, smoothstep(0.0, 0.75, up)); }
          else if (vPart < 1.5) { own = mix(vec3(0.90, 0.62, 0.21), vec3(0.42, 0.24, 0.06), max(smoothstep(0.62, 1.0, vGrain), smoothstep(0.10, 0.0, vGrain))) * (0.86 + 0.28 * vSeed); own = mix(own, vec3(0.66, 0.62, 0.26), 0.35 * step(0.8, fract(vSeed * 17.0))); thin = 0.35; }
          else if (vPart < 2.5) { own = mix(vec3(0.86, 0.68, 0.32), vec3(0.98, 0.86, 0.56), vAt.x); thin = 0.9; }
          else { up = 0.55; own = mix(vec3(0.46, 0.43, 0.16), vec3(0.78, 0.62, 0.28), fract(vSeed * 5.0)) * 0.80; }
          own = mix(own, dot(own, vec3(0.40, 0.45, 0.15)) * vec3(0.32, 0.72, 0.16), vGreen);
          // deep among the stalks little sun arrives; an ear that stands against the sun glows
          float clear_ = mix(0.34, 1.0, smoothstep(${(WHEAT * 0.45).toFixed(2)}, ${(WHEAT * 1.02).toFixed(2)}, at.y + 0.4 * vSeed)); own = mix(own, seaColour(at.xz, up), vSea * 0.94) * mix(clear_, 1.0, 0.5 * vSea); vec3 colour = lightIt(own, n, vSun) + own * vSun * thin * (0.20 + 2.6 * pow(max(dot(-view, sunWay), 0.0), 2.0)) * smoothstep(0.2, 0.9, up);
          colour += mix(vec3(1.0, 0.72, 0.28), vec3(0.45, 0.95, 1.0), vSea) * vLevel * (vPart > 0.5 && vPart < 2.5 ? 1.5 : 0.25); gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, setLevels(levelList) { levels.set(levelList); geometry.attributes.aLevel.needsUpdate = true; }};
}
