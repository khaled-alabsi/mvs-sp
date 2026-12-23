// What the edge throws off: a wall of torn flames that stand on it, smoke, sparks, and flakes of burnt paper with letters on them
// that fly up as a black flock. The card finds the edge itself, along a way from the great fire's source or from a burst hole.
import * as THREE from "three";
import {FIELD_GLSL, FOLD_GLSL, HOLES} from "./burningmap-field.js";

// a place on the edge: a third of all pieces on the burst holes, the rest round the great fire. `deep` counts from the line into the burnt
const EDGE_GLSL = `
  vec3 edgeAt(float a, float pick, float deep) {
    vec2 way = vec2(cos(a), sin(a));
    vec2 from = source; float r = island > 0.0 ? island : reach;
    int hole = int(fract(pick * 17.0) * ${HOLES}.0);
    if (island <= 0.0 && fract(pick * 7.0) < 0.36 && holes[hole].z > 0.0) { from = holes[hole].xy; r = holes[hole].z; }
    for (int i = 0; i < 5; i++) r += burnt(from + way * r) * (island > 0.0 ? -0.7 : 0.7);
    vec2 p = from + way * max(r - deep * (island > 0.0 ? -1.0 : 1.0), 0.0);
    return vec3(p.x, paperHeight(p) + 0.2, p.y);
  }`;

const NOISE_GLSL = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }`;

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

const buildSheetOfLight = (mesh) => {
  mesh.frustumCulled = false;
  return mesh;
};
// colour laid over what is behind it by its own strength, so that flames keep their orange before a bright sky too
const OVER = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor};

export function buildFlames(shared, random) {
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, rage: {value: 0}}, side: THREE.DoubleSide, ...OVER,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EDGE_GLSL} attribute vec4 aSeed; uniform float rage, blaze; varying vec2 vUv; varying vec4 vSeed; varying float vNear;
      void main() {
        vUv = uv; vSeed = aSeed;
        // on the lip of the rolled edge, which lies back from the line of the fire
        vec3 foot = edgeAt(aSeed.x * 6.2832, aSeed.w, -1.2 + aSeed.z * 2.6);
        foot.y += 0.4;
        float flick = 0.6 + 0.4 * sin(now * (7.0 + aSeed.z * 6.0) + aSeed.w * 40.0);
        float tongue = step(0.9, fract(aSeed.y * 13.0));                      // a few great tongues leap out of the wall
        float tall = (1.0 + aSeed.y * aSeed.y * 2.2) * (0.6 + rage * 0.55) * flick * (1.0 + blaze * blaze * (3.8 + tongue * 2.6));
        float wide = (0.55 + aSeed.z * 0.85) * (1.0 + blaze * 0.45);
        vec3 centre = folded(foot);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - centre));
        vec3 at = centre + side * position.x * wide + vec3(0.0, position.y * max(tall, 0.0), 0.0);
        at += side * (sin(now * 6.0 + aSeed.w * 20.0 + position.y * 5.0) * 0.45 + 0.5 * position.y) * position.y * (0.5 + blaze);
        vNear = smoothstep(4.0, 11.0, length(cameraPosition - centre));
        gl_Position = max(abs(foot.x), abs(foot.z)) < 125.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float now; varying vec2 vUv; varying vec4 vSeed; varying float vNear; ${NOISE_GLSL}
      void main() {
        float rise = vUv.y;
        float torn = grain(vec2(vUv.x * 4.0 + vSeed.x * 30.0, rise * 3.5 - now * 6.0)) * 0.65 + grain(vec2(vUv.x * 11.0, rise * 8.0 - now * 11.0 + vSeed.y * 9.0)) * 0.35;
        float width = (1.0 - rise) * (0.55 + 0.45 * sin(rise * 3.0)) * 0.95;
        float shape = smoothstep(width, width * 0.35, abs(vUv.x - 0.5 + (torn - 0.5) * 0.65 * rise)) * smoothstep(0.24, 0.5, torn + 0.55 - rise * 0.8);
        float core = smoothstep(width * 0.55, 0.0, abs(vUv.x - 0.5)) * smoothstep(0.7, 0.05, rise + (torn - 0.5) * 0.5);
        vec3 colour = mix(vec3(0.95, 0.24, 0.008), vec3(0.36, 0.018, 0.004), smoothstep(0.08, 0.75, rise));
        colour = mix(colour, vec3(1.15, 0.6, 0.05), core * 0.9);
        float much = shape * smoothstep(0.0, 0.16, rise) * vNear * (0.85 - 0.3 * rise);
        gl_FragColor = vec4(colour * much, much * 0.97);
      }`,
  });
  return buildSheetOfLight(new THREE.Mesh(buildInstanced(new THREE.PlaneGeometry(1, 1, 2, 8).translate(0, 0.5, 0), 1900, random), material));
}

// Smoke rolls up from the wall of fire: brown low down where the flames light it, grey above
export function buildSmoke(shared, random) {
  const material = new THREE.ShaderMaterial({
    uniforms: shared, ...OVER,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EDGE_GLSL} attribute vec4 aSeed; uniform float blaze; varying vec2 vUv; varying vec4 vSeed; varying float vLife, vMuch;
      void main() {
        float life = fract(aSeed.y + now * (0.09 + aSeed.z * 0.07));
        vUv = uv; vSeed = aSeed; vLife = life;
        vec3 centre = folded(edgeAt(aSeed.x * 6.2832, aSeed.w, 1.0));
        centre.y += 4.0 + life * (20.0 + aSeed.w * 14.0);
        centre.x += life * 13.0 + sin(life * 6.0 + aSeed.w * 20.0) * 2.0;
        float size = 2.5 + life * 9.0;
        vec4 seen = viewMatrix * vec4(centre, 1.0);
        float turn = aSeed.z * 6.0 + now * (aSeed.w - 0.5);
        seen.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size;
        vMuch = blaze * smoothstep(0.0, 0.15, life) * (1.0 - life) * smoothstep(10.0, 26.0, -seen.z);
        gl_Position = vMuch > 0.01 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float now; varying vec2 vUv; varying vec4 vSeed; varying float vLife, vMuch; ${NOISE_GLSL}
      void main() {
        vec2 c = vUv - 0.5;
        float billow = grain(c * 5.0 + vSeed.x * 40.0 + vec2(0.0, -now * 0.8)) * 0.65 + grain(c * 12.0 + vSeed.y * 30.0 - now) * 0.35;
        float much = smoothstep(0.5, 0.12, length(c) + (billow - 0.5) * 0.45) * vMuch * 0.42;
        vec3 colour = mix(vec3(0.3, 0.07, 0.015), vec3(0.055, 0.045, 0.05), smoothstep(0.0, 0.4, vLife)) * (0.6 + billow * 0.9);
        gl_FragColor = vec4(colour * much, much);
      }`,
  });
  return buildSheetOfLight(new THREE.Mesh(buildInstanced(new THREE.PlaneGeometry(1, 1), 380, random), material));
}

export function buildSparkRain(shared, random) {
  const COUNT = 15000;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  const seeds = new Float32Array(COUNT * 4);
  for (let index = 0; index < seeds.length; index += 1) seeds[index] = random();
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, burst: {value: 0}, tall: {value: 1080}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EDGE_GLSL} attribute vec4 aSeed; uniform float burst, tall, blaze; varying float vShine;
      void main() {
        float life = fract(aSeed.y + now * (0.35 + aSeed.z * 0.5));
        vec3 at = folded(edgeAt(aSeed.x * 6.2832, aSeed.w, 0.0));
        at.y += life * (3.0 + aSeed.w * aSeed.w * 14.0 * (0.4 + burst + blaze));
        at.x += life * (2.0 + 3.0 * sin(aSeed.w * 30.0)) + sin(life * 9.0 + aSeed.w * 20.0) * (0.6 + blaze);
        at.z += life * 2.6 * cos(aSeed.z * 30.0) + cos(life * 8.0 + aSeed.x * 20.0) * (0.6 + blaze);
        vec4 seen = viewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * seen;
        vShine = (1.0 - life) * (aSeed.w < 0.22 + burst * 0.5 + blaze * 0.5 ? 1.0 : 0.0);
        gl_PointSize = clamp((0.05 + aSeed.z * 0.11) * projectionMatrix[1][1] * tall * 0.5 / -seen.z, 1.0, 14.0) * step(0.01, vShine);
      }`,
    fragmentShader: `varying float vShine;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.6, 0.6, 0.07) * vShine * smoothstep(1.0, 0.0, d), 1.0); }`,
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
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, scraps: {value: scraps}}, side: THREE.DoubleSide,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EDGE_GLSL} attribute vec4 aSeed; varying vec2 vUv; varying float vHot;
      vec3 turned(vec3 v, vec3 axis, float a) { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a)); }
      void main() {
        float life = fract(aSeed.y + now * (0.09 + aSeed.z * 0.11));
        vUv = (uv + floor(vec2(aSeed.w * 4.0, fract(aSeed.w * 37.0) * 4.0))) / 4.0;
        vec3 at = folded(edgeAt(aSeed.x * 6.2832 + life * 0.25, aSeed.w, 0.3));
        // up and away in a flock that turns as one
        at.y += life * (7.0 + aSeed.z * 22.0) + sin(life * 11.0 + aSeed.x * 5.0) * 0.8;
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
        gl_FragColor = vec4(scrap.rgb * (gl_FrontFacing ? 0.85 : 0.5) + vec3(1.1, 0.28, 0.01) * vHot * 0.9, 1.0);
      }`,
  });
  return buildSheetOfLight(new THREE.Mesh(buildInstanced(shape, 2000, random), material));
}
