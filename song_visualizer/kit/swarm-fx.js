// The air of the swarm: shafts of light with drifting haze, rain at the gate, black smoke, white lightning, and the river of eyes that shows the
// flood from far away. All of it is worked out from the time alone.
import * as THREE from "three";
import {NOISE} from "./swarm-kings.js";

// Broad soft beams that fall slantwise, with dust drifting in them. `place(list)` sets them: {x, y, z, wide, high, lean}
export function buildShafts(count) {
  const uniforms = {now: {value: 0}, colour: {value: new THREE.Color()}, power: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${NOISE} uniform float now, power; uniform vec3 colour; varying vec2 vUv; varying vec3 vAt;
      void main() {
        float across = exp(-pow((vUv.x - 0.5) * 4.2, 2.0));
        float along = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
        float streak = 0.5 + rock(vec3(vUv.x * 14.0, vUv.y * 1.3 - now * 0.12, 2.0)) * 0.9;
        float dust = 0.65 + 0.7 * rock(vAt * 0.33 + vec3(0.0, -now * 0.7, now * 0.2));
        gl_FragColor = vec4(colour * across * along * streak * dust * power, 1.0);
      }`,
  });
  const group = new THREE.Group();
  const meshList = Array.from({length: count}, () => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    group.add(mesh);
    return mesh;
  });
  return {group, show(t, camera, colourValue, power, list) {
    uniforms.now.value = t;
    uniforms.colour.value.set(colourValue);
    uniforms.power.value = power;
    meshList.forEach((mesh, number) => {
      const item = list[number];
      mesh.visible = Boolean(item) && power > 0;
      if (!item) return;
      mesh.position.set(item.x, item.y, item.z);
      mesh.scale.set(item.wide, item.high, 1);
      mesh.rotation.set(0, Math.atan2(camera.position.x - item.x, camera.position.z - item.z), item.lean, "YXZ");
    });
  }};
}

// Thin streaks of rain in a box that goes with the camera
export function buildRain(random, count = 2600) {
  const spotList = new Float32Array(count * 6);
  const endList = new Float32Array(count * 2);
  for (let number = 0; number < count; number += 1) {
    const spot = [random() * 60 - 30, random() * 40, random() * 60 - 30];
    spotList.set([...spot, ...spot], number * 6);
    endList.set([0, 1], number * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spotList, 3));
  geometry.setAttribute("aEnd", new THREE.BufferAttribute(endList, 1));
  const uniforms = {now: {value: 0}, middle: {value: new THREE.Vector3()}};
  const mesh = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aEnd; uniform float now; uniform vec3 middle; varying float vShine;
      void main() {
        vec3 at = position;
        at.y = mod(position.y - now * 34.0, 40.0);
        at = mod(at - middle + vec3(30.0, 20.0, 30.0), vec3(60.0, 40.0, 60.0)) - vec3(30.0, 20.0, 30.0) + middle;
        at += vec3(0.12, 0.9, 0.0) * aEnd;
        vec4 seen = viewMatrix * vec4(at, 1.0);
        vShine = (1.0 - aEnd) * smoothstep(3.0, 8.0, -seen.z) * smoothstep(45.0, 20.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "varying float vShine; void main() { gl_FragColor = vec4(vec3(0.45, 0.62, 0.95) * vShine * 0.75, 1.0); }",
  }));
  mesh.frustumCulled = false;
  return {mesh, show(t, spot) {
    uniforms.now.value = t;
    uniforms.middle.value.copy(spot);
  }};
}

// Billows of black smoke that rise behind what is seen, lit orange from below
export function buildSmoke(random, count = 90) {
  const seedList = new Float32Array(count * 4);
  for (let index = 0; index < count * 4; index += 1) seedList[index] = random();
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seedList, 4));
  geometry.instanceCount = count;
  const uniforms = {now: {value: 0}, middle: {value: new THREE.Vector3()}, side: {value: new THREE.Vector3(1, 0, 0)}, amount: {value: 0}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aSeed; uniform float now, amount; uniform vec3 middle, side; varying vec2 vAt; varying float vSeed, vAge;
      void main() {
        float age = fract(aSeed.y + now * (0.035 + aSeed.w * 0.02));
        float column = floor(aSeed.x * 5.0);
        vec3 at = middle + side * ((column - 2.0) * 62.0 + (aSeed.z - 0.5) * 34.0 + sin(age * 5.0 + column) * 16.0);
        at.y += -80.0 + age * 200.0;
        vec4 seen = viewMatrix * vec4(at, 1.0);
        float size = (12.0 + age * 40.0) * (0.7 + aSeed.w * 0.6);
        seen.xy += position.xy * size;
        vAt = position.xy; vSeed = aSeed.z; vAge = age;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${NOISE} uniform float now, amount; varying vec2 vAt; varying float vSeed, vAge;
      void main() {
        vec3 p = vec3(vAt * 2.3, vSeed * 37.0 + now * 0.12);
        float cloud = rock(p) * 0.5 + rock(p * 2.4) * 0.3 + rock(p * 6.0) * 0.2;
        float body = smoothstep(1.0, 0.3, length(vAt) + (cloud - 0.5) * 1.6);
        float below = smoothstep(0.35, -0.7, vAt.y + (cloud - 0.5) * 1.5) * smoothstep(0.65, 0.0, vAge);
        vec3 colour = vec3(0.008, 0.006, 0.009) + vec3(1.1, 0.3, 0.02) * below * below * 0.75;
        gl_FragColor = vec4(colour, body * amount * smoothstep(0.0, 0.1, vAge) * smoothstep(1.0, 0.65, vAge));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return {mesh, show(t, amount, middle, side) {
    mesh.visible = amount > 0;
    uniforms.now.value = t;
    uniforms.amount.value = amount;
    uniforms.middle.value.copy(middle);
    uniforms.side.value.copy(side);
  }};
}

// Forked white lightning, made before the first picture; `strike(spot, high, turn, power, number)` shows one of its shapes
export function buildBolts(random, count = 6) {
  const material = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 3.8, 5), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending});
  const group = new THREE.Group();
  const boltList = Array.from({length: count}, () => {
    const bolt = new THREE.Group();
    const branch = (from, to, thick, forks) => {
      const path = new THREE.CurvePath();
      let last = from.clone();
      for (let step = 1; step <= 9; step += 1) {
        const next = from.clone().lerp(to, step / 9);
        if (step < 9) next.add(new THREE.Vector3((random() - 0.5) * 0.11, (random() - 0.5) * 0.05, (random() - 0.5) * 0.04).multiplyScalar(from.distanceTo(to)));
        path.add(new THREE.LineCurve3(last, next));
        if (forks > 0 && step % 3 === 1) branch(next, next.clone().add(new THREE.Vector3((random() - 0.5) * 0.5, -0.25 * random() - 0.08, 0)), thick * 0.45, forks - 1);
        last = next;
      }
      bolt.add(new THREE.Mesh(new THREE.TubeGeometry(path, 63, thick, 4), material));
    };
    branch(new THREE.Vector3(0, 1, 0), new THREE.Vector3((random() - 0.5) * 0.3, 0, 0), 0.0045, 1);
    bolt.visible = false;
    group.add(bolt);
    return bolt;
  });
  return {group, hide() {
    for (const bolt of boltList) bolt.visible = false;
  }, strike(number, spot, high, turn, power) {
    const bolt = boltList[number % count];
    bolt.visible = power > 0.05;
    bolt.position.copy(spot);
    bolt.scale.setScalar(high);
    bolt.rotation.y = turn;
    material.opacity = power;
  }};
}

// The flood from far away: a pair of glowing eyes and a warm glint at the place of every rabbit
export function buildEyeRiver(most = 9000) {
  const spotList = new THREE.BufferAttribute(new Float32Array(most * 3), 3);
  const seedList = new THREE.BufferAttribute(new Float32Array(most), 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", spotList);
  geometry.setAttribute("aSeed", seedList);
  const uniforms = {colour: {value: new THREE.Color()}, size: {value: 4}, flash: {value: 0}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float size, flash; varying float vShine;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vShine = 0.45 + 0.9 * step(0.55, fract(aSeed * 13.7 + flash));
        gl_Position = projectionMatrix * seen;
        gl_PointSize = size * (0.7 + aSeed * 0.7);
      }`,
    fragmentShader: `uniform vec3 colour; varying float vShine;
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        float pair = smoothstep(0.24, 0.06, length(vec2(abs(at.x) - 0.24, at.y * 1.2)));
        float glint = smoothstep(0.5, 0.0, length(at)) * 0.16;
        gl_FragColor = vec4(colour * (pair * 1.7 + glint) * vShine, 1.0);
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 4;
  let used = 0;
  points.begin = () => { used = 0; };
  points.add = (x, y, z, seed) => {
    if (used >= most) return;
    spotList.array[used * 3] = x;
    spotList.array[used * 3 + 1] = y;
    spotList.array[used * 3 + 2] = z;
    seedList.array[used] = seed;
    used += 1;
  };
  points.end = (colourValue, size, flash) => {
    geometry.setDrawRange(0, used);
    spotList.needsUpdate = true;
    seedList.needsUpdate = true;
    uniforms.colour.value.setRGB(...colourValue);
    uniforms.size.value = size;
    uniforms.flash.value = flash;
  };
  return points;
}
