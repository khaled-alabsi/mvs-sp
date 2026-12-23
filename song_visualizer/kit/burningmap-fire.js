// What the edge throws off: torn tongues of flame that stand on it, sparks, and flakes of burnt paper with letters on them that
// fly up as a black flock. The card finds the edge itself, along a way from the fire's source.
import * as THREE from "three";
import {FIELD_GLSL, FOLD_GLSL} from "./burningmap-field.js";

// the place on the edge along the way at angle `a` from the source
const EDGE_GLSL = `
  vec3 edgeAt(float a) {
    vec2 way = vec2(cos(a), sin(a));
    float r = island > 0.0 ? island : reach;
    for (int i = 0; i < 5; i++) r += burnt(source + way * r) * (island > 0.0 ? -0.7 : 0.7);
    vec2 p = source + way * max(r, 0.0);
    return vec3(p.x, paperHeight(p) + 0.2, p.y);
  }`;

function buildInstanced(shape, count, random) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = shape.index;
  for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
  const seeds = new Float32Array(count * 4);
  for (let index = 0; index < seeds.length; index += 1) seeds[index] = random();
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  return geometry;
}

export function buildFlames(shared, random) {
  const geometry = buildInstanced(new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0), 1100, random);
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, rage: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EDGE_GLSL} attribute vec4 aSeed; uniform float rage; varying vec2 vUv; varying vec4 vSeed;
      void main() {
        vUv = uv; vSeed = aSeed;
        vec3 foot = edgeAt(aSeed.x * 6.2832);
        // on the lip of the rolled edge, which lies back from the line of the fire
        vec2 out_ = normalize(foot.xz - source) * (island > 0.0 ? -1.0 : 1.0);
        foot.xz += out_ * 3.0;
        foot.y += 1.4;
        float tall = (0.9 + aSeed.y * aSeed.y * 3.6) * (0.7 + rage) * (0.55 + 0.45 * sin(now * (7.0 + aSeed.z * 6.0) + aSeed.w * 40.0));
        float wide = 0.6 + aSeed.z * 1.1;
        vec3 centre = folded(foot);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - centre));
        vec3 at = centre + side * position.x * wide + vec3(0.0, position.y * max(tall, 0.0), 0.0);
        at.x += sin(now * 5.0 + aSeed.w * 20.0 + position.y * 4.0) * 0.25 * position.y;
        gl_Position = max(abs(foot.x), abs(foot.z)) < 125.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float now; varying vec2 vUv; varying vec4 vSeed;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float rise = vUv.y;
        float torn = grain(vec2(vUv.x * 5.0 + vSeed.x * 30.0, rise * 4.0 - now * 6.0)) * 0.7 + grain(vec2(vUv.x * 13.0, rise * 9.0 - now * 11.0 + vSeed.y * 9.0)) * 0.3;
        float width = (1.0 - rise) * (0.55 + 0.45 * sin(rise * 3.0));
        float shape = smoothstep(width, width * 0.2, abs(vUv.x - 0.5 + (torn - 0.5) * 0.55 * rise)) * smoothstep(0.2, 0.55, torn + 0.5 - rise * 0.75);
        vec3 colour = mix(vec3(1.0, 0.5, 0.06), vec3(0.75, 0.07, 0.01), smoothstep(0.05, 0.75, rise));
        gl_FragColor = vec4(colour * shape * 0.42 * smoothstep(0.0, 0.3, rise), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

export function buildSparkRain(shared, random) {
  const COUNT = 9000;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  const seeds = new Float32Array(COUNT * 4);
  for (let index = 0; index < seeds.length; index += 1) seeds[index] = random();
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, burst: {value: 0}, tall: {value: 1080}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EDGE_GLSL} attribute vec4 aSeed; uniform float burst, tall; varying float vShine;
      void main() {
        float life = fract(aSeed.y + now * (0.35 + aSeed.z * 0.5));
        vec3 at = folded(edgeAt(aSeed.x * 6.2832));
        at.y += life * (3.0 + aSeed.w * aSeed.w * 14.0 * (0.4 + burst));
        at.x += life * (2.0 + 3.0 * sin(aSeed.w * 30.0)) + sin(life * 9.0 + aSeed.w * 20.0) * 0.6;
        at.z += life * 2.6 * cos(aSeed.z * 30.0) + cos(life * 8.0 + aSeed.x * 20.0) * 0.6;
        vec4 seen = viewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * seen;
        vShine = (1.0 - life) * (aSeed.w < 0.35 + burst * 0.65 ? 1.0 : 0.0);
        gl_PointSize = clamp((0.05 + aSeed.z * 0.1) * projectionMatrix[1][1] * tall * 0.5 / -seen.z, 1.0, 14.0) * step(0.01, vShine);
      }`,
    fragmentShader: `varying float vShine;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.4, 0.55, 0.08) * vShine * smoothstep(1.0, 0.0, d), 1.0); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    material.uniforms.tall.value = renderer.getRenderTarget()?.height ?? renderer.getSize(size).y;
    material.uniformsNeedUpdate = true;
  };
  return points;
}

export function buildFlakes(shared, random, scraps) {
  const shape = new THREE.PlaneGeometry(1, 1, 3, 3);
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) spots.setZ(index, Math.sin(spots.getX(index) * 7) * 0.12 + Math.sin(spots.getY(index) * 5 + 1) * 0.16);
  const geometry = buildInstanced(shape, 1400, random);
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, scraps: {value: scraps}}, side: THREE.DoubleSide,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EDGE_GLSL} attribute vec4 aSeed; varying vec2 vUv; varying float vHot;
      vec3 turned(vec3 v, vec3 axis, float a) { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a)); }
      void main() {
        float life = fract(aSeed.y + now * (0.07 + aSeed.z * 0.09));
        vUv = (uv + floor(vec2(aSeed.w * 4.0, fract(aSeed.w * 37.0) * 4.0))) / 4.0;
        vec3 at = folded(edgeAt(aSeed.x * 6.2832 + life * 0.25));
        // up and away in a flock that turns as one
        at.y += life * (6.0 + aSeed.z * 20.0) + sin(life * 11.0 + aSeed.x * 5.0) * 0.8;
        at.x += life * life * 22.0 + sin(now * 0.9 + life * 7.0 + floor(aSeed.x * 9.0)) * 3.5 * life;
        at.z += sin(now * 0.7 + life * 5.0 + floor(aSeed.x * 9.0) * 2.0) * 4.5 * life;
        float size = (0.14 + aSeed.w * aSeed.w * aSeed.w * 0.75) * smoothstep(0.0, 0.07, life) * (1.0 - smoothstep(0.8, 1.0, life));
        vec3 axis = normalize(vec3(sin(aSeed.x * 40.0), cos(aSeed.y * 30.0), sin(aSeed.z * 50.0)));
        at += turned(position * size, axis, now * (2.0 + aSeed.z * 5.0) + aSeed.x * 20.0);
        vHot = 1.0 - smoothstep(0.0, 0.3, life);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform sampler2D scraps; varying vec2 vUv; varying float vHot;
      void main() {
        vec4 scrap = texture2D(scraps, vUv);
        if (scrap.a < 0.5) discard;
        gl_FragColor = vec4(scrap.rgb * (gl_FrontFacing ? 0.85 : 0.5) + vec3(0.9, 0.24, 0.01) * vHot * 0.7, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}
