// What the layers of a sport film share: how a point of the frame finds its place in a picture. Every layer is a sheet over the whole frame, and a near
// layer moves further than a far one when the eye moves, so a flat picture opens like a room.
import * as THREE from "three";

export const PICTURE_SHAPE = 1344 / 768;       // every picture of a sport film is drawn in this shape

export const SHEET_VERTEX = "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }";

// `rest`: the middle of the view in the picture and how much is seen of it (1 = all of its height); `drift`: how far the eye has moved from there and pushed in
export const VIEW_GLSL = `uniform vec3 rest, drift; uniform float roll, frameShape;
  const float SHAPE = ${PICTURE_SHAPE.toFixed(5)};
  vec2 findPlace(vec2 at, float near) {
    vec2 from = vec2(at.x * frameShape, at.y) * 0.5;
    from = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * from;
    float seen = min(1.0, SHAPE / frameShape) / (rest.z * (1.0 + drift.z * near));
    return rest.xy + drift.xy * near + from * vec2(1.0 / SHAPE, 1.0) * seen;
  }
  float chance(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), f.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + vec2(1.0, 1.0)), f.x), f.y); }
  float billow(vec2 p) { float sum = 0.0, much = 0.5; for (int i = 0; i < 4; i++) { sum += grain(p) * much; p = p * 2.03 + 17.1; much *= 0.5; } return sum; }`;

// The view's uniforms are one set, shared by all layers, so one change moves them all
export function buildViewUniforms(frameShape) {
  return {rest: {value: new THREE.Vector3(0.5, 0.5, 1)}, drift: {value: new THREE.Vector3()}, roll: {value: 0}, frameShape: {value: frameShape}};
}

// A sheet whose colour is already multiplied by its cover, so light and cloud can lie in one layer
export function buildSheet(uniforms, fragmentShader, order) {
  const material = new THREE.ShaderMaterial({uniforms, vertexShader: SHEET_VERTEX, fragmentShader, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor});
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  sheet.frustumCulled = false;
  sheet.renderOrder = order;

  return sheet;
}
