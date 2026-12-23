// Every flame of `burnout` is light: thin torn tongues that the background shows through. Standing flames for kerbs, bowls and fountains,
// rings round the wheels, and the glow of hot smoke.
import * as THREE from "three";

export const NOISE = `
  float chance2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance2(i), chance2(i + vec2(1, 0)), f.x), mix(chance2(i + vec2(0, 1)), chance2(i + vec2(1, 1)), f.x), f.y); }
  float torn(vec2 p) { return soft2(p) * 0.55 + soft2(p * 2.3 + 7.0) * 0.3 + soft2(p * 5.1 + 3.0) * 0.15; }
  // heat 0 to 1 to the colour of fire
  vec3 fireColour(float heat) {
    return mix(mix(vec3(0.5, 0.02, 0.0), vec3(1.6, 0.34, 0.02), smoothstep(0.0, 0.5, heat)), vec3(2.2, 1.5, 0.55), smoothstep(0.6, 1.0, heat));
  }`;

export const glowing = (more) => new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...more});

// Flames that stand on a place and always face the camera. Each: {x, y, z, wide, high, band, from, phase}. `band` 0..1 makes its height follow
// that part of the sound (-1: it does not), `from` is the second it is lit.
export function buildFlames(flameList, {bands = 24} = {}) {
  const count = Math.max(1, flameList.length);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const foot = new Float32Array(count * 3);
  const form = new Float32Array(count * 4);
  const phase = new Float32Array(count);
  flameList.forEach(({x, y, z, wide, high, band = -1, from = -1}, index) => {
    foot.set([x, y, z], index * 3);
    form.set([wide, high, band, from], index * 4);
    phase[index] = (index * 0.618034) % 1;
  });
  geometry.setAttribute("aFoot", new THREE.InstancedBufferAttribute(foot, 3));
  geometry.setAttribute("aForm", new THREE.InstancedBufferAttribute(form, 4));
  geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));
  geometry.instanceCount = flameList.length;
  const material = glowing({
    uniforms: {now: {value: 0}, level: {value: new Float32Array(bands)}, beat: {value: 0}, power: {value: 1}, far: {value: 240}},
    vertexShader: `attribute vec3 aFoot; attribute vec4 aForm; attribute float aPhase; uniform float now, beat, far, level[${bands}]; varying vec2 vUv; varying float vPhase, vShine;
      void main() {
        float high = aForm.y * (1.0 + beat * 0.25);
        if (aForm.z >= 0.0) high = aForm.y * (0.12 + 1.25 * pow(level[int(aForm.z * ${bands - 1}.0 + 0.5)], 1.6) + beat * 0.12);
        float lit = step(aForm.w, now);
        high *= lit * (1.0 + 0.8 * exp(-max(0.0, now - aForm.w) * 3.0) * step(0.0, aForm.w));
        vec4 middle = modelMatrix * vec4(aFoot, 1.0);
        vec3 side = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-4, 0.0, 0.0));
        vec3 place = middle.xyz + side * position.x * aForm.x * lit + vec3(0.0, position.y * high, 0.0);
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vUv = vec2(position.x + 0.5, position.y); vPhase = aPhase; vShine = smoothstep(far, far * 0.5, -seen.z) * smoothstep(1.5, 6.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, power; varying vec2 vUv; varying float vPhase, vShine;
      ${NOISE}
      void main() {
        float wave = torn(vec2(vUv.x * 3.0 + vPhase * 17.0, vUv.y * 2.2 - now * 3.2));
        float x = (vUv.x - 0.5) * 2.0 + (wave - 0.5) * 1.1 * vUv.y;
        float body = 1.0 - smoothstep(0.1, 0.9 * (1.0 - vUv.y * 0.75), abs(x));
        float tongue = torn(vec2(vUv.x * 5.0 + vPhase * 31.0, vUv.y * 3.4 - now * 5.0));
        float heat = body * clamp((tongue * 1.8 - vUv.y * 1.25 - 0.1) * 1.6, 0.0, 1.0) * smoothstep(0.0, 0.08, vUv.y);
        gl_FragColor = vec4(fireColour(heat) * heat * power * vShine * 1.1, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.show = (t, beat, level) => {
    material.uniforms.now.value = t;
    material.uniforms.beat.value = beat;
    if (level) material.uniforms.level.value.set(level);
  };

  return mesh;
}

// The burning rings round both wheels and the jets of the exhausts: they are children of a machine, its forward is +z
export function buildWheelFire(wheelList, mouthList) {
  const group = new THREE.Group();
  const shared = {now: {value: 0}, power: {value: 1}, sweep: {value: 1}};
  const ring = new THREE.RingGeometry(0.3, 0.7, 72, 8).rotateY(Math.PI / 2);
  const material = glowing({
    uniforms: shared,
    vertexShader: `uniform float now, sweep; varying vec2 vAt; varying float vOut, vSide;
      void main() {
        vec3 place = position;
        float far = length(position.yz), out_ = clamp((far - 0.3) / 0.4, 0.0, 1.0);
        place.z -= out_ * out_ * sweep * (0.75 + 0.35 * sin(atan(position.y, position.z) * 3.0 + now * 11.0));
        place.y *= 1.0 - out_ * 0.15 * sweep;
        vAt = position.yz; vOut = out_; vSide = 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: `uniform float now, power; varying vec2 vAt; varying float vOut;
      ${NOISE}
      void main() {
        float turn = atan(vAt.x, vAt.y), far = length(vAt);
        vec2 round_ = vec2(cos(turn + now * 7.0), sin(turn + now * 7.0));
        float wave = torn(round_ * 4.0 + vec2(far * 9.0 - now * 8.0));
        float tongue = torn(round_ * 8.0 + 11.0 + vec2(far * 6.0 - now * 6.0));
        float heat = clamp((wave * 1.2 + tongue - 0.75 - vOut * 1.0) * 1.5, 0.0, 1.0) * smoothstep(0.0, 0.18, vOut);
        float hoop = exp(-pow((far - 0.372) * 60.0, 2.0)) * (0.5 + 0.7 * tongue);
        gl_FragColor = vec4((fireColour(heat) * heat * 0.95 + vec3(1.8, 0.55, 0.06) * hoop) * power, 1.0);
      }`,
  });
  for (const [y, z] of wheelList) for (const x of [-0.11, 0.11]) {
    const mesh = new THREE.Mesh(ring, material);
    mesh.position.set(x * (z > 0 ? 0.72 : 1), y, z);
    group.add(mesh);
  }
  const cone = new THREE.CylinderGeometry(0.0, 0.07, 1, 20, 12, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
  const jet = glowing({
    uniforms: shared,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, power; varying vec3 at;
      ${NOISE}
      void main() {
        float along = -at.z, wave = torn(vec2(atan(at.y, at.x) * 3.0, along * 7.0 - now * 22.0));
        float heat = clamp((wave * 1.7 - along * 1.1) , 0.0, 1.0);
        gl_FragColor = vec4(mix(fireColour(heat), vec3(0.3, 0.6, 2.2), smoothstep(0.25, 0.0, along)) * heat * power, 1.0);
      }`,
  });
  const jetList = mouthList.map((mouth) => {
    const mesh = new THREE.Mesh(cone, jet);
    mesh.position.copy(mouth);
    mesh.rotation.x = 0.32;
    group.add(mesh);
    return mesh;
  });
  group.traverse((part) => { part.frustumCulled = false; });
  group.show = (t, {power = 1, sweep = 1, long = 0.5} = {}) => {
    shared.now.value = t;
    shared.power.value = power;
    shared.sweep.value = sweep;
    for (const mesh of jetList) mesh.scale.set(1, 1, long);
  };

  return group;
}

// Soft round puffs that hang in the air and grow: tyre smoke, or dust. `show` takes up to `most` of them as {x, y, z, size, alpha, seed}
export function buildSmoke(most, colour = 0x8a7f88) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2);
  geometry.setAttribute("aSpot", spot);
  geometry.setAttribute("aLook", look);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {colour: {value: new THREE.Color(colour)}},
    vertexShader: `attribute vec4 aSpot; attribute vec2 aLook; varying vec2 vAt, vLook;
      void main() {
        vec4 seen = modelViewMatrix * vec4(aSpot.xyz, 1.0);
        seen.xy += position.xy * aSpot.w;
        vAt = position.xy; vLook = vec2(aLook.x * smoothstep(0.6, 3.0, -seen.z), aLook.y);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 colour; varying vec2 vAt, vLook;
      ${NOISE}
      void main() {
        float puff = torn(vAt * 2.4 + vLook.y * 19.0);
        float alpha = vLook.x * smoothstep(1.0, 0.15, length(vAt) + (0.5 - puff) * 0.9);
        gl_FragColor = vec4(colour * (0.55 + puff * 0.8 + vAt.y * 0.2), alpha);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.show = (puffList) => {
    const number = Math.min(most, puffList.length);
    for (let index = 0; index < number; index += 1) {
      const {x, y, z, size, alpha, seed} = puffList[index];
      spot.setXYZW(index, x, y, z, size);
      look.setXY(index, alpha, seed);
    }
    geometry.instanceCount = number;
    spot.needsUpdate = look.needsUpdate = true;
  };

  return mesh;
}
