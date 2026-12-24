// What every part of `graffiti` shares: the light of the white palace, the wild paint under its plaster, and a lens that darkens the corners.
import * as THREE from "three";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {FullScreenQuad} from "three/addons/postprocessing/Pass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {GLSL_NOISE} from "./ram-light.js";
import {REPAIR} from "./stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), colour = (hex) => new THREE.Color(hex);

// Five colours of paint for a room, the glow in its cracks, the sun and the sky of its hour
export const HOURS = [
  {paint: [0xff2e7e, 0x12c8d8, 0xffc21a, 0x5a2ad8, 0xff6a1a], sun: 0xffe8cc, top: 0xdfe8f4, low: 0xb8aca4, sky: 0x8fb8e8, band: 0xf4ece4},
  {paint: [0x18d08a, 0xff3a3a, 0xffe03a, 0x1a5af0, 0xf0f0ff], sun: 0xffd9a8, top: 0xe4e0ec, low: 0xc0a898, sky: 0x7aa4e0, band: 0xffe4c8},
  {paint: [0xffa01a, 0xd81a8a, 0x2ae0c0, 0x3a1a9a, 0xfff04a], sun: 0xffc890, top: 0xd8d4ec, low: 0xc09a90, sky: 0x8a8ad8, band: 0xffc8a0},
  {paint: [0x3a8aff, 0xff5a9a, 0xb8f02a, 0x8a2ae0, 0xffb01a], sun: 0xf4f0ff, top: 0xd4e4f8, low: 0xa8a8b4, sky: 0x5a90e0, band: 0xe0ecfa},
  {paint: [0xff4a1a, 0x1ae0f0, 0xf02a9a, 0xffd83a, 0x2a2ab0], sun: 0xffd0b0, top: 0xe8d8e4, low: 0xb89c94, sky: 0xb08ad0, band: 0xffd0b8},
  {paint: [0x9a3aff, 0x2af08a, 0xff2a5a, 0xffc83a, 0x1a9af0], sun: 0xfff0dc, top: 0xdce8ee, low: 0xb4aca4, sky: 0x78b4d8, band: 0xf4f0e0},
];

export const buildLight = () => ({uT: {value: 0}, uPass: {value: 0}, uSunWay: {value: V(0.5, 0.6, 0.5).normalize()}, uSunCol: {value: colour(0xffe8cc)}, uSunPower: {value: 1.0}, uAirTop: {value: colour(0xffffff)},
  uAirLow: {value: colour(0xffffff)}, uSkyTop: {value: colour(0x8fb8e8)}, uSkyBand: {value: colour(0xffffff)}, uFill: {value: V()}, uFillAt: {value: V()}, uHaze: {value: 0.006}, uKick: {value: 0}, uPaint: {value: [0, 1, 2, 3, 4].map(() => colour(0xffffff))},
  uPaintSeed: {value: 0}, uShadow: {value: null}, uShadowAt: {value: new THREE.Matrix4()}});
export function setHour(light, number, seed) {
  const hour = HOURS[number % HOURS.length];
  hour.paint.forEach((hex, n) => light.uPaint.value[n].set(hex)); light.uSunCol.value.set(hour.sun);
  // the shade is richer in colour than the hour's own tones
  for (const [to, hex, strong] of [[light.uAirTop.value, hour.top, 1.3], [light.uAirLow.value, hour.low, 1.9]]) { to.set(hex); to.multiply(colour(hex)).multiplyScalar(strong).lerp(colour(hour.sky), 0.28); }
 light.uSkyTop.value.set(hour.sky); light.uSkyBand.value.set(hour.band); light.uPaintSeed.value = seed;
}

export const GLSL_LIGHT = `
  uniform float uT, uPass, uSunPower, uHaze, uKick; uniform vec3 uSunWay, uSunCol, uAirTop, uAirLow, uSkyTop, uSkyBand, uFill, uFillAt; uniform sampler2D uShadow; uniform mat4 uShadowAt;
  #define SHADOW_PASS if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; }
  vec3 skyIn(vec3 d) { float up = clamp(d.y, 0.0, 1.0); return mix(uSkyBand, uSkyTop, pow(up, 0.6)) + uSunCol * pow(max(dot(d, uSunWay), 0.0), 8.0) * 0.25; }
  float sunAt(vec3 at, vec3 n) {
    vec4 p = uShadowAt * vec4(at + n * 0.04, 1.0); vec3 q = p.xyz * 0.5 + 0.5; if (q.x < 0.01 || q.y < 0.01 || q.x > 0.99 || q.y > 0.99 || q.z > 1.0) return 1.0;
    vec2 cell = 1.0 / vec2(textureSize(uShadow, 0)); float sum = 0.0, turn = hash(vec3(gl_FragCoord.xy, 1.0)) * 6.28318; mat2 m = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
    for (int k = 0; k < 10; k++) { float f = float(k); vec2 off = m * (vec2(cos(f * 2.4), sin(f * 2.4)) * sqrt((f + 0.5) / 10.0)) * 2.4 * cell; sum += step(q.z - 0.0009, texture2D(uShadow, q.xy + off).r); }
    return sum / 10.0;
  }
  // the paint that is already bare throws its colour back into the room: \`uFill\` from \`uFillAt\`
  vec3 airAt(vec3 n, vec3 at) { vec3 way = uFillAt - at; float far = length(way); return mix(uAirLow * 0.7, uAirTop, n.y * 0.5 + 0.5) * 0.56 + uFill * (0.55 + 0.45 * dot(n, way / max(far, 0.01))) / (1.0 + 0.012 * far * far); }
  vec3 lit(vec3 albedo, vec3 n, vec3 at, vec3 view, float rough, float shine) {
    float sun = max(dot(n, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(at, n); vec3 half_ = normalize(uSunWay + view);
    return albedo * (airAt(n, at) + uSunCol * uSunPower * sun) + uSunCol * uSunPower * sun * shine * pow(max(dot(n, half_), 0.0), mix(160.0, 8.0, rough)) + skyIn(reflect(-view, n)) * shine * (1.0 - rough) * (0.05 + 0.6 * pow(1.0 - max(dot(n, view), 0.0), 4.0));
  }
  vec3 hazed(vec3 c, vec3 at) { vec3 d = at - cameraPosition; float far = length(d); return mix(c, skyIn(vec3(d.x, max(d.y, 0.05 * far), d.z) / far), 1.0 - exp(-max(far - 12.0, 0.0) * uHaze)); }`;

// The paint: bands that wind like letters nobody can read, stars, drops, rings, rows of dots, runs and splashes; black round each colour
export const GLSL_PAINT = `
  uniform vec3 uPaint[5]; uniform float uPaintSeed;
  vec3 tint(float n) { int k = int(mod(floor(n + 0.5), 5.0) + 0.5); return uPaint[k]; }
  float starOf(vec2 p, float points, float deep) { float a = atan(p.x, p.y), k = 3.14159 / points; a = abs(mod(a + k, 2.0 * k) - k); return length(p) * cos(a) + length(p) * sin(a) * deep - 1.0; }
  // rgb, and in w how wet it still looks
  vec4 paintOf(vec2 p, float grow) {
    float seed = uPaintSeed; vec3 s = vec3(p, seed); vec2 w = p + 1.5 * vec2(noise(s * 0.45), noise(s * 0.45 + 9.0)) - 0.75;
    vec3 c = mix(tint(seed), tint(seed + 1.0), smoothstep(0.35, 0.65, noise(vec3(p * 0.28, seed + 3.0)))); c = mix(c, tint(seed + 2.0), 0.6 * smoothstep(0.5, 0.75, noise(vec3(p * 0.4, seed + 7.0)))); c *= 0.8 + 0.35 * noise(vec3(p * 38.0, 1.0));
    float wet = 0.35;
    // rows of dots
    vec2 grid = mat2(0.8, 0.6, -0.6, 0.8) * p * 5.5, dot_ = fract(grid) - 0.5; float many = smoothstep(0.52, 0.7, noise(vec3(p * 0.5, seed + 21.0))); c = mix(c, tint(seed + 4.0), smoothstep(0.42 * many + 0.03, 0.42 * many - 0.03, length(dot_)) * step(0.01, many));
    // the bands
    float f = w.x * 0.75 + 1.25 * sin(w.y * 1.05 + seed * 2.0) + 0.5 * sin(w.x * 1.9 + w.y * 0.7), id = floor(f), g = fract(f), side = min(g, 1.0 - g), body = smoothstep(0.44, 0.47, noise(vec3(w * 0.55, seed + 11.0)));
    vec3 band = mix(tint(id + seed), tint(id + seed + 1.0), smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(w.y * 1.7 + id * 2.0))); band *= 0.82 + 0.3 * g; band = mix(band, vec3(1.0), smoothstep(0.035, 0.015, abs(g - 0.26)) * smoothstep(0.4, 0.6, noise(vec3(w * 1.2, id)))); band = mix(vec3(0.015, 0.012, 0.02), band, smoothstep(0.055, 0.085, side));
    float rim = noise(vec3(w * 0.55, seed + 11.0)); c = mix(c, vec3(0.015, 0.012, 0.02), smoothstep(0.405, 0.42, rim)); c = mix(c, band, body);
    // single signs
    for (int layer = 0; layer < 2; layer++) { float l = float(layer), size = 3.1 - 0.9 * l; vec2 q = p / size + l * 3.7 + seed * 1.3, cell = floor(q); vec4 r = vec4(hash(vec3(cell, seed + l)), hash(vec3(cell, seed + l + 5.0)), hash(vec3(cell, seed + l + 9.0)), hash(vec3(cell, seed + l + 13.0))); if (r.w < 0.42) continue; vec2 o = (fract(q) - 0.5 - (r.xy - 0.5) * 0.3) * size; float turn = (r.z - 0.5) * 1.2, big = 0.55 + 0.35 * r.x; vec2 z = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * o / big; float d;
      if (r.y < 0.3) d = starOf(z, 5.0, 0.55); else if (r.y < 0.5) d = abs(length(z) - 0.72) - 0.2; else if (r.y < 0.7) { vec2 y = z * vec2(1.0, 0.8); d = length(vec2(y.x * (1.0 + 0.9 * smoothstep(-0.2, 1.0, y.y)), y.y)) - 0.72; } else if (r.y < 0.85) { float e = abs(z.x - 0.34 * sign(fract(z.y * 1.2) - 0.5) * (1.0 - 2.0 * abs(fract(z.y * 2.4) - 0.5))) - 0.2; d = max(e, abs(z.y) - 0.95); } else { float a = atan(z.y, z.x), rr = length(z); d = max(abs(fract(rr * 2.4 - a / 6.28318) - 0.5) - 0.24, rr - 0.95) ; }
      d *= big; vec3 in_ = mix(tint(r.x * 5.0 + seed), tint(r.x * 5.0 + seed + 1.0), smoothstep(-0.6, 0.6, z.y)); float run = 0.0; { float x = o.x * 9.0, col = floor(x), long_ = hash(vec3(col, cell)) * 1.1; run = step(0.62, hash(vec3(col, cell + 3.0))) * smoothstep(0.42, 0.2, abs(fract(x) - 0.5)) * step(o.y, -0.1) * step(-big * 0.6 - long_, o.y) * step(abs(o.x), big * 0.7); }
      c = mix(c, vec3(0.97), smoothstep(0.13, 0.11, d)); c = mix(c, vec3(0.015, 0.012, 0.02), max(smoothstep(0.075, 0.06, d), run * 0.95)); c = mix(c, in_, smoothstep(0.0, -0.015, d)); c = mix(c, vec3(1.0), smoothstep(0.05, 0.03, length(o / big - vec2(-0.25, 0.3)) - 0.03) * step(d, -0.02)); wet = mix(wet, 0.7, step(d, 0.0)); }
    // splashes
    vec2 h = p * 6.0, hc = floor(h); float drop = hash(vec3(hc, seed + 31.0)); c = mix(c, tint(drop * 40.0), step(0.93, drop) * smoothstep(0.32, 0.27, length(fract(h) - 0.5) * (1.0 + 0.6 * drop)));
    return vec4(c, wet);
  }`;

const QUAD = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
/** A stage whose corners and folds are darkened by what stands near them, read from the picture's own depth. */
export function buildLens(renderer, {fov = 45, tallWider = 1.35} = {}) {
  const size = renderer.getSize(new THREE.Vector2()), isTall = size.y > size.x, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, size.x / size.y, 0.06, 420);
  const picture = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType)}), shade = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType});
  const measure = new THREE.ShaderMaterial({uniforms: {tDepth: {value: picture.depthTexture}, uBack: {value: new THREE.Matrix4()}, uTo: {value: new THREE.Matrix4()}, uReach: {value: 0.9}}, vertexShader: QUAD, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tDepth; uniform mat4 uBack, uTo; uniform float uReach; varying vec2 vUv; vec3 placeAt(vec2 uv) { vec4 p = uBack * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      void main() { vec3 p = placeAt(vUv); if (p.z < -200.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return; } vec2 px = 1.0 / vec2(textureSize(tDepth, 0)); vec3 l = p - placeAt(vUv - vec2(px.x, 0.0)), r = placeAt(vUv + vec2(px.x, 0.0)) - p, d = p - placeAt(vUv - vec2(0.0, px.y)), u = placeAt(vUv + vec2(0.0, px.y)) - p; vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
        float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318, sum = 0.0, reach = uReach * clamp(-p.z * 0.16, 0.25, 1.6);
        for (int k = 0; k < 18; k++) { float f = (float(k) + 0.5) / 18.0, a = turn + float(k) * 2.39996, z = 1.0 - f; vec3 v = vec3(cos(a) * sqrt(1.0 - z * z), sin(a) * sqrt(1.0 - z * z), z), t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), b = cross(n, t); vec3 q = p + n * 0.02 + (t * v.x + b * v.y + n * v.z) * reach * (0.12 + 0.88 * fract(f * 7.0 + turn)); vec4 on = uTo * vec4(q, 1.0); float seen = placeAt(on.xy / on.w * 0.5 + 0.5).z, gap = seen - q.z; sum += step(0.01, gap) * smoothstep(reach * 2.2, reach * 0.6, gap); }
        gl_FragColor = vec4(1.0 - sum / 18.0, -p.z, 0.0, 1.0); }`});
  const join = new ShaderPass({uniforms: {tDiffuse: {value: null}, tPicture: {value: picture.texture}, tShade: {value: shade.texture}}, vertexShader: QUAD,
    fragmentShader: `uniform sampler2D tPicture, tShade; varying vec2 vUv; void main() { vec2 px = 1.0 / vec2(textureSize(tShade, 0)); vec2 mid = texture2D(tShade, vUv).rg; float sum = 0.0, all = 0.0; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 one = texture2D(tShade, vUv + vec2(x, y) * px).rg; float w = exp(-abs(one.g - mid.g) * 6.0 / (0.3 + 0.1 * mid.g)); sum += one.r * w; all += w; } float open_ = sum / all; vec3 c = texture2D(tPicture, vUv).rgb; float shine = smoothstep(0.9, 1.5, max(c.r, max(c.g, c.b))); gl_FragColor = vec4(c * mix(mix(vec3(0.2, 0.19, 0.24), vec3(1.0), pow(open_, 1.35)), vec3(1.0), shine), 1.0); }`});
  const film = new ShaderPass({uniforms: {tDiffuse: {value: null}, split: {value: 0}, seed: {value: 0}}, vertexShader: QUAD, fragmentShader: "uniform sampler2D tDiffuse; uniform float split, seed; varying vec2 vUv; void main() { vec2 away = vUv - 0.5, shift = away * split * 0.012; vec3 c = vec3(texture2D(tDiffuse, vUv + shift).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - shift).b), deep = clamp(c, 0.0, 1.0); deep = deep * deep * (3.0 - 2.0 * deep); c = mix(c, deep, 0.3); c *= 1.0 - 0.6 * dot(away, away); gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.016, 1.0); }"});
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType})), bloom = new UnrealBloomPass(size, 0.3, 0.6, 1.0), quad = new FullScreenQuad(measure);
  // a pass copies its uniforms and drops a render target's texture, so both are set on the copy
  join.uniforms.tPicture.value = picture.texture; join.uniforms.tShade.value = shade.texture;
  composer.addPass(join);
  // the glow reads its neighbours, so bad pixels are mended before it
  composer.addPass(new ShaderPass(REPAIR));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(film);
  const row = new Uint16Array(size.x * size.y * 4);
  // the share of the last picture that is nearer to the eye than `far` metres
  const shareNearer = (far) => { renderer.readRenderTargetPixels(shade, 0, 0, size.x, size.y, row); let count = 0, all = 0; for (let k = 1; k < row.length; k += 52) { all += 1; if (THREE.DataUtils.fromHalfFloat(row[k]) < far) count += 1; } return count / all; };
  return {scene, camera, isTall, shareNearer, render(t, split = 0) {
    const plain = camera.fov; if (isTall) camera.fov = Math.min(92, plain * tallWider); camera.updateProjectionMatrix();
    renderer.setRenderTarget(picture); renderer.clear(); renderer.render(scene, camera);
    measure.uniforms.uTo.value.copy(camera.projectionMatrix); measure.uniforms.uBack.value.copy(camera.projectionMatrixInverse); renderer.setRenderTarget(shade); quad.render(renderer); renderer.setRenderTarget(null);
    film.uniforms.split.value = split; film.uniforms.seed.value = (t * 60) % 97; composer.render(); camera.fov = plain;
  }};
}
export {GLSL_NOISE, V};
