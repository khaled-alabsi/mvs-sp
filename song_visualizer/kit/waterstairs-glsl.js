// What the shaders of the effect `waterstairs` share: noise, the light of a hall, and its sky. A hall's light is one set of uniforms, so the
// water, the pool, the stone and the sky agree about where the sun stands.
import * as THREE from "three";

export const NOISE = `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float hash31(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.23, 0.37)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm3(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise3(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
  // the net of light under moving water: thin bright lines that cross and part
  float caustic(vec2 p, float t) {
    vec2 q = p;
    q += 0.32 * vec2(sin(p.y * 2.1 + t * 1.3) + sin(p.x * 1.3 - t * 0.9), cos(p.x * 1.9 - t * 1.1) + cos(p.y * 1.7 + t * 0.7));
    float a = abs(sin(q.x * 3.1 + sin(q.y * 1.7 + t))), b = abs(sin((q.x * 0.5 + q.y * 0.87) * 3.3 - t * 0.8)), c = abs(sin((q.x * 0.5 - q.y * 0.87) * 2.9 + t * 0.6));
    return pow(1.0 - min(a, min(b, c)), 7.0);
  }
`;

export const SKY = `
  uniform vec3 uZenith, uHorizon, uBelow, uSun, uSecond, uSunDir, uFog; uniform float uFogFar, uOil, uCloud, uNight, uTime, uBass, uDisc;    // uDisc 0: a mirror or a slab shows no second sun
  uniform float uReach, uLampOn, uArcade;          // how far water is seen in a crowded hall; the cistern's lamps; the morning's low sun
  float reachAt(vec3 world, vec3 eye) { return 1.0 - smoothstep(uReach * 0.68, uReach * 1.12, length(world - eye)); }
  vec3 oilColour(float x) { return 0.5 + 0.48 * cos(6.2832 * (x + vec3(0.0, 0.33, 0.62))); }
  vec3 skyColour(vec3 d) {
    float up = d.y;
    vec3 colour = up > 0.0 ? mix(uHorizon, uZenith, pow(up, 0.55)) : mix(uHorizon, uBelow, pow(-up, 0.4));
    float near = max(dot(d, uSunDir), 0.0);
    colour += uSun * ((pow(near, 900.0) * 6.0 + pow(near, 24.0) * 0.35) * uDisc + pow(near, 4.0) * 0.12);
    colour += uSecond * pow(max(dot(d, normalize(vec3(-uSunDir.x, 0.15, -uSunDir.z))), 0.0), 3.0) * 0.35;
    float cloud = fbm3(vec3(d.x * 2.2, d.y * 6.5, d.z * 2.2) + vec3(uTime * 0.02, 0.0, 0.0));
    colour = mix(colour, mix(uHorizon, uSun, 0.45) * 1.05, uCloud * smoothstep(0.45, 0.72, cloud) * smoothstep(-0.02, 0.25, up));
    if (uNight > 0.0) {
      vec3 cell = floor(d * 140.0);
      colour += vec3(0.8, 0.9, 1.0) * step(0.9965, hash31(cell)) * smoothstep(0.0, 0.2, up) * uNight * smoothstep(0.5, 0.1, length(fract(d * 140.0) - 0.5));
    }
    if (uOil > 0.0) {
      vec3 w = d * 2.4; w += 0.9 * vec3(fbm3(w + uTime * 0.11), fbm3(w + 4.0 - uTime * 0.09), fbm3(w + 8.0));
      float band = fbm3(w * 1.6);
      vec3 oil = oilColour(band * 2.6 + uTime * 0.05) * (0.45 + 0.55 * fbm3(w * 3.0)) * (0.8 + uBass * 0.5);
      // below a half the oil is only threads of colour on the dark
      float whole = smoothstep(0.45, 0.9, uOil);
      colour = mix(colour + oil * uOil * smoothstep(0.5, 0.75, band) * 0.6 * (1.0 - whole), mix(colour, oil, uOil * 0.85), whole);
    }
    return colour;
  }
  vec3 applyFog(vec3 colour, vec3 world, vec3 eye) {
    float away = length(world - eye);
    return mix(colour, uFog, 1.0 - exp(-pow(away / uFogFar, 1.6)));
  }
`;

const colour = () => ({value: new THREE.Color()});

export function buildLightUniforms() {
  return {uZenith: colour(), uHorizon: colour(), uBelow: colour(), uSun: colour(), uSecond: colour(), uSunDir: {value: new THREE.Vector3(0, 1, 0)}, uFog: colour(),
          uFogFar: {value: 60}, uOil: {value: 0}, uCloud: {value: 0}, uNight: {value: 0}, uTime: {value: 0}, uBass: {value: 0}, uDisc: {value: 1},
          uReach: {value: 1e4}, uLampOn: {value: 0}, uArcade: {value: 0}};
}

export function buildSkyDome(light) {
  const material = new THREE.ShaderMaterial({uniforms: light, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: `varying vec3 vDir; ${NOISE} ${SKY} void main() { gl_FragColor = vec4(skyColour(normalize(vDir)), 1.0); }`});
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  dome.onBeforeRender = (renderer, scene, camera) => { dome.position.setFromMatrixPosition(camera.matrixWorld); dome.updateMatrixWorld(); };
  return dome;
}
