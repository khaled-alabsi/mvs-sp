// Light that is no lamp: sparks that leave a trail and flames out of pipes.
import * as THREE from "three";
import {hash} from "./scrapyard-metal.js";

// Sparks are small hard streaks: each runs from where it is to where it was a moment ago
export function buildSparkLines(count) {
  // each streak is a thin pointed bar, so it has a width that grows as it comes near
  const lines = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}), count);
  lines.frustumCulled = false;
  lines.setColorAt(0, new THREE.Color());
  const dummy = new THREE.Object3D(), along = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  let used = 0;
  const clear = () => { used = 0; };
  // a shower from `at`, born at time `born`, seen at time `t`; `lift` pushes it upward
  const shower = (at, born, t, {many = 40, speed = 9, life = 0.7, lift = 0.4, seed = 1, warm = [3.4, 1.9, 0.6]} = {}) => {
    const age = t - born;
    if (age < 0 || age > life * 1.4) return;
    for (let n = 0; n < many && used < count; n += 1) {
      const a = hash(seed * 17.3 + n * 91.7), b = hash(seed * 41.9 + n * 12.9), c = hash(seed * 7.7 + n * 53.1);
      const last = life * (0.4 + c);
      if (age > last) continue;
      const turn = a * 6.283, up = lift + (b - 0.5) * 1.3, out = Math.sqrt(Math.max(0, 1 - Math.min(up * up, 0.9)));
      const fast = speed * (0.35 + c * 0.9);
      const way = [Math.cos(turn) * out * fast, up * fast, Math.sin(turn) * out * fast];
      const place = (time) => {
        let y = at.y + way[1] * time - 14 * time * time;
        if (y < 0.05) y = 0.05 + Math.abs(y - 0.05) * 0.3;
        return [at.x + way[0] * time, y, at.z + way[2] * time];
      };
      const head = place(age), tail = place(Math.max(0, age - 0.035));
      const bright = 1 - age / last;
      along.set(head[0] - tail[0], head[1] - tail[1], head[2] - tail[2]);
      const long = along.length();
      dummy.position.set((head[0] + tail[0]) / 2, (head[1] + tail[1]) / 2, (head[2] + tail[2]) / 2);
      dummy.quaternion.setFromUnitVectors(UP, long > 1e-4 ? along.divideScalar(long) : UP);
      const thick = 0.045 + 0.055 * bright;
      dummy.scale.set(thick, Math.max(thick, long * 1.7), thick);
      dummy.updateMatrix();
      lines.setMatrixAt(used, dummy.matrix);
      lines.setColorAt(used, tint.setRGB(warm[0] * bright * 1.6, warm[1] * bright * bright * 1.6, warm[2] * bright ** 3 * 1.6));
      used += 1;
    }
  };
  const finish = () => {
    lines.count = used;
    lines.instanceMatrix.needsUpdate = true;
    lines.instanceColor.needsUpdate = true;
  };
  return {lines, clear, shower, finish};
}

// Flames: ragged tongues of fire that turn to the eye, blue at the root, orange and torn into scraps at the tip
export function buildFlames(count, shared) {
  const geometry = new THREE.PlaneGeometry(1, 1, 1, 12).translate(0, 0.5, 0);
  const power = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute("power", power);
  const material = new THREE.ShaderMaterial({
    uniforms: {time: shared.time}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time; attribute float power; varying vec2 vUv; varying float vPower, vOwn;
      void main() {
        vUv = uv; vPower = power; vOwn = float(gl_InstanceID);
        vec3 foot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 axis = (modelMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
        float wide = length((instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vec3 side = normalize(cross(axis, cameraPosition - foot) + vec3(1e-4, 0.0, 0.0));
        vec3 at = foot + axis * position.y + side * position.x * wide * 2.4;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform float time; varying vec2 vUv; varying float vPower, vOwn;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float h = vUv.y, x = vUv.x - 0.5;
        float slow = soft(vec2(h * 4.0 - time * 8.0, vOwn * 7.3)), quick = soft(vec2(h * 11.0 - time * 17.0 + x * 5.0, vOwn * 3.1));
        x += ((slow - 0.5) * 0.45 + (quick - 0.5) * 0.3) * h;                                   // the tongue whips
        float teeth = soft(vec2(x * 14.0 + vOwn, h * 13.0 - time * 19.0)) * 0.6 + soft(vec2(x * 31.0, h * 29.0 - time * 31.0)) * 0.4;
        float wide = 0.34 * pow(max(sin(min(h * 0.85 + 0.12, 1.0) * 3.14159), 0.0), 0.7) * (0.3 + teeth * 1.35) * (1.0 - h * 0.35);
        float body = 1.0 - smoothstep(wide * 0.55, wide, abs(x));
        float torn = soft(vec2(x * 8.0 + vOwn * 5.0, h * 6.0 - time * 10.0)) * 0.65 + teeth * 0.35;
        body *= smoothstep(h * 0.85 - 0.12, h * 0.85 + 0.02, torn) * (1.0 - smoothstep(0.82, 1.0, h));       // holes and loose scraps
        float heart = 1.0 - smoothstep(0.0, wide * 0.6 + 0.001, abs(x));
        vec3 blue = vec3(0.03, 0.16, 1.1), gold = vec3(1.6, 0.55, 0.04), red = vec3(0.75, 0.07, 0.0);
        vec3 c = mix(blue, mix(red, gold, heart), smoothstep(0.1, 0.34, h));
        c = mix(c, red, smoothstep(0.55, 0.85, h));
        c += vec3(0.5, 0.35, 0.12) * heart * heart * smoothstep(0.2, 0.3, h) * (1.0 - smoothstep(0.35, 0.6, h));
        gl_FragColor = vec4(c, body * min(vPower * 2.5, 0.95));
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), straight = new THREE.Vector3();
  const set = (index, at, way, long, wide, strength) => {
    dummy.position.copy(at);
    dummy.quaternion.setFromUnitVectors(up, straight.copy(way).normalize());
    const on = strength > 0.02 ? 1 : 0;
    dummy.scale.set(wide * on, long * on, wide * on);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    power.array[index] = strength;
  };
  const finish = () => { mesh.instanceMatrix.needsUpdate = true; power.needsUpdate = true; };
  return {mesh, set, finish};
}
