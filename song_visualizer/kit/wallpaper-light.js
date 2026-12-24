// The light of the house: what the gilt mirrors, the moon's beam through the window, the dust in it and the flames of the candles.
import * as THREE from "three";
import {buildRandom} from "./song.js";

// What polished things see round them: a blue dark, a tall bright window on one side, warm lamps on the other
export function buildAir(renderer) {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), new THREE.ShaderMaterial({side: THREE.BackSide,
    vertexShader: "varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWay; void main() {
      vec3 colour = mix(vec3(0.10, 0.055, 0.035), vec3(0.07, 0.10, 0.2), smoothstep(-0.3, 0.7, vWay.y));
      colour += vec3(0.16, 0.09, 0.04) * pow(max(dot(vWay, normalize(vec3(0.8, 0.0, 0.6))), 0.0), 3.0);
      gl_FragColor = vec4(colour, 1.0); }`}));
  scene.add(dome);
  const glow = (colour, power, wide, high, x, y, z) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide}));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  };
  glow(0x9ab8ff, 5, 4, 9, -13, 5, 4);
  glow(0xffb060, 7, 2.5, 2.5, 11, 3, 8);
  glow(0xffd090, 4, 1.2, 1.2, 3, 9, 9);
  glow(0xffa048, 3, 6, 1, 0, -2, 14);
  const maker = new THREE.PMREMGenerator(renderer);
  const texture = maker.fromScene(scene, 0.02).texture;
  maker.dispose();
  return texture;
}

// A shaft of moonlight: soft sheets from the window down to the floor, only light
export function buildBeam() {
  const group = new THREE.Group();
  const uniforms = {power: {value: 1}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float power; varying vec2 vUv;
      void main() {
        float soft = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        float rays = 0.65 + 0.35 * sin(vUv.x * 23.0 + sin(vUv.x * 7.0) * 3.0);
        gl_FragColor = vec4(vec3(0.3, 0.42, 0.75) * soft * rays * 0.085 * power, 1.0);
      }`});
  for (let k = 0; k < 4; k += 1) {
    const geometry = new THREE.BufferGeometry();
    const shift = (k - 1.5) * 0.36;
    // corners: far left, far right, near left, near right (near = at the window)
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([2.6, 0.0, shift - 0.5, 4.6, 0.0, shift + 0.7, 0, 3.6, shift - 0.3, 0.3, 3.9, shift + 0.5], 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    group.add(new THREE.Mesh(geometry, material));
  }
  group.power = (value) => { uniforms.power.value = value; };
  return group;
}

// Motes of dust that drift in a box. `set` moves them by the time alone
export function buildDust(count, seed, {wide = 8, high = 4.6, deep = 7, colour = 0xaec4ff, size = 1} = {}) {
  const random = buildRandom(seed);
  const place = new Float32Array(count * 3);
  for (let k = 0; k < count; k += 1) place.set([(random() - 0.5) * wide, random() * high, random() * deep], k * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(place, 3));
  const uniforms = {now: {value: 0}, size: {value: size}, high: {value: high}, colour: {value: new THREE.Color(colour)}, power: {value: 1}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float now, size, high; varying float vShine;
      void main() {
        vec3 p = position;
        p.x += sin(now * 0.21 + position.y * 4.0 + position.z) * 0.24;
        p.y = mod(position.y - now * (0.025 + fract(position.x * 9.1) * 0.05), high);
        p.z += cos(now * 0.17 + position.x * 3.0) * 0.2;
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        vShine = (0.3 + 0.7 * pow(0.5 + 0.5 * sin(now * 1.3 + position.x * 31.0), 4.0)) * smoothstep(0.3, 1.2, -seen.z);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(size * 15.0 / -seen.z, 1.0, 6.0);
      }`,
    fragmentShader: `uniform vec3 colour; uniform float power; varying float vShine;
      void main() { float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(colour * soft * vShine * 0.55 * power, 1.0); }`}));
  points.frustumCulled = false;
  points.set = (t, power = 1) => { uniforms.now.value = t; uniforms.power.value = power; };
  return points;
}

// Candle flames out of light: two crossed tongues that glow from the wick, torn at the edge. `set(t, lean, strength)`; `lean` is [x, z]
export function buildFlames(spots, height = 0.16) {
  const group = new THREE.Group();
  const uniforms = {now: {value: 0}, lean: {value: new THREE.Vector2()}, strength: {value: new Float32Array(16).fill(1)}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute float aOne; uniform float now; uniform vec2 lean; uniform float strength[16]; varying vec2 vUv; varying float vOne, vPower;
      void main() {
        vUv = uv; vOne = aOne; vPower = strength[int(aOne)];
        vec3 p = position;
        float up = uv.y * uv.y;
        p.x += (lean.x + sin(now * 9.0 + aOne * 2.0) * 0.12) * up * ${height.toFixed(3)};
        p.z += (lean.y + cos(now * 7.0 + aOne) * 0.08) * up * ${height.toFixed(3)};
        p.y -= (1.0 - vPower) * uv.y * ${height.toFixed(3)} * 0.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float now; varying vec2 vUv; varying float vOne, vPower;
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        x += sin(vUv.y * 9.0 - now * 13.0 + vOne * 4.0) * 0.14 * vUv.y;
        float half_ = sin(pow(clamp(vUv.y * 0.9 + 0.07, 0.0, 1.0), 0.6) * 3.14159265) * (1.0 - vUv.y * 0.55);
        float body = smoothstep(half_, half_ * 0.25, abs(x));
        vec3 colour = mix(vec3(1.0, 0.33, 0.05), vec3(1.0, 0.85, 0.5), smoothstep(0.75, 0.15, vUv.y) * smoothstep(0.7, 0.0, abs(x)));
        colour = mix(colour, vec3(0.15, 0.25, 0.9), smoothstep(0.2, 0.02, vUv.y));
        gl_FragColor = vec4(colour * body * 0.9 * vPower, 1.0);
      }`});
  spots.forEach(([x, y, z], number) => {
    for (const turn of [0, Math.PI / 2]) {
      const geometry = new THREE.PlaneGeometry(height * 0.46, height, 6, 10).translate(0, height / 2, 0).rotateY(turn).translate(x, y, z);
      geometry.setAttribute("aOne", new THREE.Float32BufferAttribute(new Array(geometry.attributes.position.count).fill(number), 1));
      const flame = new THREE.Mesh(geometry, material);
      flame.frustumCulled = false;
      group.add(flame);
    }
  });
  group.set = (t, leanX = 0, leanZ = 0, strengthOf = null) => {
    uniforms.now.value = t;
    uniforms.lean.value.set(leanX, leanZ);
    for (let k = 0; k < 16; k += 1) uniforms.strength.value[k] = strengthOf ? strengthOf(k) : 1;
  };
  return group;
}
