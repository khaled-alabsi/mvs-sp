// What every part of `ram` shares: soft noise, the sun with its true shadows, and the two lands a wall parts. The wall stands at z = 0; the land
// before it (z < 0) and the one behind it have their own ground, sky and light, and the one behind is seen only through what is broken.
import * as THREE from "three";

export const GLSL_NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.13 + 3.1) * 0.3 + noise(p * 4.41 + 7.7) * 0.15; }`;

// `top`, `band`: the sky; `low`, `high`: the ground's two colours; `air`: the light from all round; `kind`: the ground's pattern (see `GLSL_GROUND`);
// `hills`: how high the land rises beside the way; `haze`: how soon the far fades
export const LANDS = {
  meadow: {top: 0x3f8fd8, band: 0xffe6bc, low: 0x4a5a2c, high: 0x98964e, air: 0xa9c4dc, kind: 0, hills: 1.0, haze: 0.9},
  snow: {top: 0x2468c4, band: 0xa8cff4, low: 0x8eacd4, high: 0xc8d8ea, air: 0x98b8e4, kind: 1, hills: 1.3, haze: 0.45},
  sunflower: {top: 0x2a8ce0, band: 0xfff0b0, low: 0x6a4a22, high: 0xa67a38, air: 0xb8c8d0, kind: 2, hills: 0.5, haze: 0.7},
  library: {top: 0x6a2f3c, band: 0xf0a85c, low: 0x6e3a1c, high: 0xb06a34, air: 0xdcb8a0, kind: 3, hills: 0, haze: 0.8},
  harbour: {top: 0x182a6a, band: 0xf07a5a, low: 0x39404f, high: 0x6a7080, air: 0x7a86c0, kind: 4, hills: 0, haze: 0.9},
  sea: {top: 0x0a5a9a, band: 0x4fe0d0, low: 0xb09a6a, high: 0xf0e0a8, air: 0x5ab4c8, kind: 5, hills: 0.8, haze: 1.5},
  stage: {top: 0x3a1266, band: 0xff4f8a, low: 0x3c2050, high: 0x7a3a78, air: 0x9a70c8, kind: 6, hills: 0, haze: 0.9},
  desert: {top: 0x2f7fc0, band: 0xffc98a, low: 0xc0702c, high: 0xf4b060, air: 0xc8b0a0, kind: 7, hills: 1.4, haze: 0.8},
  autumn: {top: 0x5a8ab8, band: 0xffd49a, low: 0x8a3a10, high: 0xe08a24, air: 0xc0a890, kind: 8, hills: 0.8, haze: 0.9},
  candy: {top: 0xf070b4, band: 0xffd2c4, low: 0xe094b4, high: 0xe8c8d8, air: 0xd8a8cc, kind: 9, hills: 1.1, haze: 0.6},
  plain: {top: 0x5a7ac8, band: 0xffb27a, low: 0x8a7a34, high: 0xd8b860, air: 0xb8a8b8, kind: 0, hills: 0.12, haze: 0.6},
};

// the sun's own colour in each land
export const SUNS = {meadow: 0xffe2b0, snow: 0xfff0dc, sunflower: 0xffe0a0, library: 0xffc890, harbour: 0xffa878, sea: 0xc8fff0, stage: 0xffb8e0, desert: 0xffd8a0, autumn: 0xffd090, candy: 0xffe4d8, plain: 0xffb880};

const two = () => ({value: [new THREE.Color(), new THREE.Color()]}), pair = () => ({value: [0, 0]});
export const buildLight = () => ({uTime: {value: 0}, uPass: {value: 0}, uSunWay: {value: new THREE.Vector3(0.55, 0.55, -0.62).normalize()}, uSunCol: {value: new THREE.Color(0xffe2b8)}, uSunPower: {value: 1.5},
  uTop: two(), uBand: two(), uLow: two(), uHigh: two(), uAir: two(), uKind: pair(), uHills: pair(), uHazeOf: pair(),
  // how high the wall stands: over it the land behind is not seen; far below nothing when no wall parts the lands
  uWallTop: {value: 1e4}, uParted: {value: 1}, uValley: {value: 0}, uEyes: {value: [new THREE.Vector3(), new THREE.Vector3()]}, uStars: {value: [new THREE.Vector3(), new THREE.Vector3()]}, uShadow: {value: null}, uShadowAt: {value: new THREE.Matrix4()}});

export function setLands(light, before, behind) {
  [LANDS[before], LANDS[behind]].forEach((land, n) => {
    for (const [name, key] of [["uTop", "top"], ["uBand", "band"], ["uLow", "low"], ["uHigh", "high"], ["uAir", "air"]]) light[name].value[n].set(land[key]);
    light.uKind.value[n] = land.kind; light.uHills.value[n] = land.hills; light.uHazeOf.value[n] = land.haze;
  });
}

export const GLSL_LIGHT = `
  uniform float uTime, uPass, uSunPower, uWallTop, uParted, uValley, uKind[2], uHills[2], uHazeOf[2]; uniform vec3 uSunWay, uSunCol, uTop[2], uBand[2], uLow[2], uHigh[2], uAir[2]; uniform sampler2D uShadow; uniform mat4 uShadowAt;
  int sideOf(float z) { return uParted > 0.5 && z > 0.0 ? 1 : 0; }
  // which land the eye sees when it looks from its place along d
  int landSeen(vec3 d) { int mine = sideOf(cameraPosition.z); if (uParted < 0.5 || d.z * cameraPosition.z >= 0.0) return mine; float y = cameraPosition.y - d.y * cameraPosition.z / d.z; return y < uWallTop ? 1 - mine : mine; }
  // what stands behind the wall and would show over its top is not there
  bool isHidden(vec3 at) { if (uParted < 0.5 || at.z * cameraPosition.z >= 0.0) return false; float u = -cameraPosition.z / (at.z - cameraPosition.z); return cameraPosition.y + (at.y - cameraPosition.y) * u > uWallTop && abs(at.z) > 0.02; }
  vec3 skyIn(int k, vec3 d, float sharp) {
    float up = clamp(d.y, 0.0, 1.0), sun = max(dot(d, uSunWay), 0.0); vec3 c = mix(uBand[k], uTop[k], pow(up, 0.55)); c += uSunCol * (pow(sun, 6.0) * 0.16 + (sharp > 0.5 ? pow(sun, 900.0) * 6.0 : 0.0));
    if (sharp > 0.5 && d.y > 0.0) {
      vec2 p = d.xz / (up + 0.18);
      if (uKind[k] < 4.5 || uKind[k] > 6.5) { float puff = fbm(vec3(p * 1.1 + uTime * 0.012, 2.0)), lit_ = fbm(vec3(p * 1.1 + uTime * 0.012 + uSunWay.xz * 0.25, 2.0)); c = mix(c, mix(uAir[k] * 0.85, vec3(1.0, 0.97, 0.92), clamp(0.75 + (puff - lit_) * 3.0, 0.0, 1.0)), smoothstep(0.52, 0.72, puff) * smoothstep(0.02, 0.2, d.y) * 0.85); }
      else if (uKind[k] < 5.5) { float ray = noise(vec3(p * 1.6, uTime * 0.3)) * noise(vec3(p * 4.0 + 5.0, uTime * 0.4)); c += vec3(0.5, 1.0, 0.9) * ray * 0.5 * up; }
      else { float beam = 0.0; for (int n = 0; n < 7; n++) { float a = float(n) * 0.9 - 2.7 + 0.5 * sin(uTime * 0.7 + float(n) * 2.0), x = atan(d.x, abs(d.z)) - a * 0.4 - (0.7 - d.y) * 0.5 * sin(float(n) * 3.0); beam += exp(-x * x * 160.0) * smoothstep(0.0, 0.07, d.y); } c += vec3(1.0, 0.75, 0.6) * beam * 0.6; }
    }
    return c;
  }
  vec3 skyOf(vec3 d) { return skyIn(landSeen(d), d, 1.0); }
  float sunAt(vec3 at, vec3 n) {
    vec4 p = uShadowAt * vec4(at + n * 0.03, 1.0); vec3 q = p.xyz * 0.5 + 0.5; if (q.x < 0.01 || q.y < 0.01 || q.x > 0.99 || q.y > 0.99 || q.z > 1.0) return 1.0;
    vec2 cell = 1.0 / vec2(textureSize(uShadow, 0)); float sum = 0.0, turn = hash(vec3(gl_FragCoord.xy, 1.0)) * 6.28318; vec2 a = vec2(cos(turn), sin(turn)); mat2 m = mat2(a.x, a.y, -a.y, a.x);
    for (int k = 0; k < 8; k++) { float f = float(k); vec2 off = m * (vec2(cos(f * 2.4), sin(f * 2.4)) * sqrt((f + 0.5) / 8.0)) * 1.9 * cell; sum += step(q.z - 0.0012, texture2D(uShadow, q.xy + off).r); }
    return sum / 8.0;
  }
  vec3 airOf(int k, vec3 n) { return mix(uLow[k] * 0.55, uAir[k], n.y * 0.5 + 0.5); }
  vec3 lit(vec3 albedo, vec3 n, vec3 at, vec3 view, float rough, float shine) {
    int k = sideOf(at.z); float sun = max(dot(n, uSunWay), 0.0) * sunAt(at, n); vec3 half_ = normalize(uSunWay + view);
    return albedo * (airOf(k, n) * 0.72 + uSunCol * uSunPower * sun) + uSunCol * uSunPower * sun * shine * pow(max(dot(n, half_), 0.0), mix(180.0, 7.0, rough)) + skyIn(k, reflect(-view, n), 0.0) * shine * (1.0 - rough) * (0.06 + 0.5 * pow(1.0 - max(dot(n, view), 0.0), 4.0));
  }
  vec3 hazed(vec3 c, vec3 at) { vec3 d = at - cameraPosition; float far = length(d); int k = sideOf(at.z); return mix(c, skyIn(k, normalize(vec3(d.x, max(d.y, 0.02 * far), d.z)), 0.0), (1.0 - exp(-pow(max(far - 8.0, 0.0) * 0.0085 * uHazeOf[k], 1.15))) * 0.9); }
  #define SHADOW_PASS if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; }
`;

/** The sun's own picture of all that throws a shadow (layer 1), drawn before the scene; `reach` is half of what it covers, round `middle`. */
export function buildShadows(renderer, light, size = 2048) {
  const target = new THREE.WebGLRenderTarget(size, size), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400), at = new THREE.Matrix4();
  target.depthTexture = new THREE.DepthTexture(size, size, THREE.FloatType);
  target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.NearestFilter;
  light.uShadow.value = target.depthTexture;
  camera.layers.set(1);
  return (scene, middle, reach) => {
    const cell = (reach * 2) / size;
    camera.left = camera.bottom = -reach; camera.right = camera.top = reach; camera.far = 160 + reach * 3; camera.updateProjectionMatrix();
    // moved in whole cells, so that the shadows' edges do not swim
    const spot = middle.clone(); for (const key of ["x", "y", "z"]) spot[key] = Math.round(spot[key] / cell) * cell;
    camera.position.copy(spot).addScaledVector(light.uSunWay.value, 80 + reach); camera.lookAt(spot); camera.updateMatrixWorld();
    light.uShadowAt.value.copy(at.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    light.uPass.value = 1; light.uShadow.value = null;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
    light.uPass.value = 0; light.uShadow.value = target.depthTexture;
  };
}
