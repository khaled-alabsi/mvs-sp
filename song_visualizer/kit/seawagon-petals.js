// Petals of Slow Train Across the Water: they come off the roof gardens and sail over the stage towards the eye, turning as they sink.
import * as THREE from "three";
import {AIR, NOISE} from "./seawagon-sea.js";

// `set({second, much})`: `much` from 0 (none) to 1 (all of them)
export function buildPetals(air, count) {
  const sheet = new THREE.PlaneGeometry(1, 1, 4, 4), geometry = new THREE.InstancedBufferGeometry(), much = {value: 0};
  geometry.setAttribute("position", sheet.attributes.position);
  geometry.setIndex(sheet.index);
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({length: count * 4}, (_, number) => { const value = Math.sin(number * 12.9898 + 4.1) * 43758.5453; return value - Math.floor(value); })), 4));
  geometry.instanceCount = count;
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, much, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform float flip, time, much; attribute vec4 aOwn; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vTone;
        mat3 turnBy(vec3 a, float w) { float c = cos(w), s = sin(w), d = 1.0 - c; return mat3(d * a.x * a.x + c, d * a.x * a.y + s * a.z, d * a.x * a.z - s * a.y, d * a.x * a.y - s * a.z, d * a.y * a.y + c, d * a.y * a.z + s * a.x, d * a.x * a.z + s * a.y, d * a.y * a.z - s * a.x, d * a.z * a.z + c); }
        void main() {
          float age = fract(time * (0.050 + 0.030 * aOwn.z) + aOwn.y), here = smoothstep(0.0, 0.06, age) * smoothstep(1.0, 0.93, age) * step(aOwn.w, much), size = 0.20 + 0.14 * aOwn.z;
          vec3 p = vec3(position.x * 0.8, position.y, 0.32 * position.x * position.x + 0.22 * position.y * position.y), n = normalize(vec3(-0.6 * position.x, -0.4 * position.y, 1.0)); mat3 turn = turnBy(normalize(aOwn.xyz - 0.5 + 0.01), time * (1.2 + 1.8 * aOwn.w) + aOwn.x * 40.0); p = turn * p * size * here; n = turn * n;
          vec3 way = vec3((aOwn.x - 0.5) * 62.0 + 5.0 * age + 1.3 * sin(age * 9.0 + aOwn.z * 20.0), 14.6 + 1.6 * sin(age * 3.0) - 14.4 * pow(age, 1.35) + 0.5 * sin(age * 21.0 + aOwn.x * 30.0), -19.0 + 37.0 * age);
          vWorld = (p + way) * vec3(1.0, flip, 1.0); vNormal_ = n; vAt = position.xy; vTone = aOwn.w * 0.5 + aOwn.y * 0.5; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vTone;
        void main() {
          float r = length(vAt * vec2(1.0, 1.0 - 0.25 * vAt.y)) * 2.0; if (r > 0.96 || vWorld.y * flip < 0.02) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at); if (dot(n, view) < 0.0) n = -n;
          vec3 own = mix(vec3(0.46, 0.58, 1.0), vec3(1.0, 0.62, 0.82), smoothstep(0.25, 0.75, vTone)); own = mix(own * 1.15 + 0.10, own, smoothstep(0.0, 0.8, r)); gl_FragColor = vec4(intoAir(lightIt(own, n, at) + throughIt(own, n, at) * 0.7 + own * 0.10 * lamps, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, set(now) { much.value = now.much; for (const mesh of meshList) mesh.visible = now.much > 0.001; }};
}
