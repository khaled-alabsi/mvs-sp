// The third extreme event of "War Inside" (scenes/twins.js): the world breaks apart. The floor is torn out in great slabs that rise and hang in the
// air, the sky turns into a violet night full of light, and a moon as wide as the picture splits in two, one half of ice and one of embers.
// Everything is a function of how far the event has come (0 to 1) and of the time.
import * as THREE from "three";
import {clamp, smooth} from "./song.js";

const ISLANDS = 70;

// a rough rock: its corners pushed in and out, a flat top
function buildRock(random) {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const spotList = geometry.attributes.position;
  const pushList = new Map();
  const corner = new THREE.Vector3();
  for (let number = 0; number < spotList.count; number += 1) {
    corner.fromBufferAttribute(spotList, number);
    const name = corner.toArray().map((value) => value.toFixed(3)).join();
    if (!pushList.has(name)) pushList.set(name, 0.65 + random() * 0.7);
    corner.multiplyScalar(pushList.get(name));
    corner.y = corner.y > 0.25 ? 0.25 + (corner.y - 0.25) * 0.15 : corner.y * 1.7;
    spotList.setXYZ(number, corner.x, corner.y, corner.z);
  }
  geometry.computeVertexNormals();

  return geometry;
}

const rockMaterial = (glow) => new THREE.ShaderMaterial({
  uniforms: {uGlow: {value: new THREE.Color(...glow)}, uBeat: {value: 0}, uStone: {value: new THREE.Color(1, 1, 1)}},
  vertexShader: `varying vec3 vAt, vLocal; void main() { vLocal = position; vec4 world = modelMatrix * vec4(position, 1.0); vAt = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }`,
  fragmentShader: `uniform vec3 uGlow, uStone; uniform float uBeat; varying vec3 vAt, vLocal;
    void main() {
      vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
      float top = clamp(n.y, 0.0, 1.0), under = clamp(-n.y, 0.0, 1.0), lit = clamp(dot(n, normalize(vec3(-0.3, 0.7, 0.6))), 0.0, 1.0);
      vec3 stone = vec3(0.045, 0.035, 0.075) + vec3(0.2, 0.17, 0.3) * lit + vec3(0.1, 0.09, 0.18) * top;
      vec3 q = vLocal * 3.1 + sin(vLocal.yzx * 5.3) * 0.9;
      float grain = sin(q.x) * sin(q.y) * sin(q.z);
      float seam = (1.0 - smoothstep(0.0, 0.035, abs(grain - 0.12))) * under;
      stone *= 0.75 + 0.5 * sin(q.x * 2.3 + q.z) * sin(q.y * 3.1) * 0.6 + 0.2;
      vec3 light = uGlow * (seam * (0.4 + uBeat * 0.9) + under * under * (0.3 + uBeat * 0.4));
      gl_FragColor = vec4(stone * uStone + light, 1.0);
    }`,
});

// one half of the moon: craters, and along its broken face the light that comes out of it
function buildHalf(side, glow) {
  const material = new THREE.ShaderMaterial({
    uniforms: {uGlow: {value: new THREE.Color(...glow)}, uBeat: {value: 0}, uShow: {value: 0}},
    side: THREE.DoubleSide,
    transparent: true,
    // both halves broke along the same jagged face, so it is a function of the place on it
    vertexShader: `varying vec3 vSpot, vNormal_;
      float ridge(vec2 p) { return abs(sin(p.x * 0.16 + sin(p.y * 0.11) * 2.0)) + 0.6 * abs(sin(p.y * 0.27 - p.x * 0.09)) + 0.3 * abs(sin(p.x * 0.61 + p.y * 0.47)) - 0.95; }
      void main() {
        vSpot = position; vNormal_ = normalize(mat3(modelMatrix) * normal);
        vec3 spot = position;
        spot.x += ridge(position.yz) * 9.0 * (1.0 - smoothstep(0.0, 12.0, abs(position.x)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(spot, 1.0);
      }`,
    fragmentShader: `uniform vec3 uGlow; uniform float uBeat, uShow; varying vec3 vSpot, vNormal_;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.5, 63.7))) * 43758.5453); }
      float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 p = vSpot / 14.0;
        float rough = noise(p) * 0.55 + noise(p * 2.7) * 0.3 + noise(p * 7.0) * 0.15;
        float crack = 1.0 - smoothstep(0.0, 0.035, abs(noise(p * 1.8 + 4.0) - 0.5));
        float lit = clamp(dot(vNormal_, normalize(vec3(-0.4, 0.5, 0.75))), 0.0, 1.0);
        float broken = 1.0 - smoothstep(0.0, 3.0, abs(vSpot.x));
        float pit = smoothstep(0.56, 0.7, noise(p * 3.6 + 11.0)), rim = smoothstep(0.5, 0.56, noise(p * 3.6 + 11.0)) * (1.0 - pit);
        vec3 colour = mix(vec3(0.05, 0.04, 0.1), vec3(0.5, 0.42, 0.6), smoothstep(0.32, 0.72, rough)) * (0.2 + lit * 1.1) * (1.0 - pit * 0.6 + rim * 0.7);
        colour += uGlow * (crack * (0.5 + uBeat) + broken * (0.7 + uBeat * 0.6));
        float deep = length(vSpot) / 62.0;
        if (deep < 0.985) {                                   // the broken face: dark crust, a mantle with glowing veins, a bright core
          float wave = deep + (rough - 0.5) * 0.2;
          float vein = 1.0 - smoothstep(0.0, 0.09, abs(noise(p * 3.1 + 7.0) - 0.5));
          float layer = 0.5 + 0.5 * sin(wave * 46.0);
          vec3 crust = vec3(0.07, 0.05, 0.1) * (0.5 + rough) * (0.6 + 0.8 * layer) + uGlow * vein * 0.25;
          vec3 mantle = uGlow * (0.1 + 0.16 * layer + vein * (0.5 + uBeat * 0.5));
          vec3 core = uGlow * (0.9 + rough * 0.7 + uBeat * 0.6) + vec3(0.35);
          colour = mix(core, mix(mantle, crust, smoothstep(0.66, 0.8, wave)), smoothstep(0.2, 0.42, wave));
        }
        gl_FragColor = vec4(colour, uShow);
      }`,
  });
  // half a ball and the flat face where it broke off the other
  const half = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(62, 96, 96, side > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), material);
  const face = new THREE.Mesh(new THREE.RingGeometry(0.01, 62, 192, 28).rotateY(-side * Math.PI / 2), material);
  half.add(shell, face);
  half.userData.material = material;

  return half;
}

export function buildBreak(random) {
  const group = new THREE.Group();
  const cold = [0.15, 0.55, 1.4];
  const hot = [1.6, 0.45, 0.06];
  const materialList = [rockMaterial(cold), rockMaterial(hot)];
  const rockList = Array.from({length: 6}, () => buildRock(random));
  const islandList = Array.from({length: ISLANDS}, (_, number) => {
    const side = number % 2 ? 1 : -1;
    // round the two, never between them and the eye
    const x = side * (24 + random() * 95);
    const z = 22 - random() * 150;
    const size = 2.5 + random() ** 2 * 11 * clamp((Math.abs(x) - 16) / 50 + Math.max(0, -z - 30) / 60, 0.35, 1);
    const mesh = new THREE.Mesh(rockList[number % rockList.length], materialList[side > 0 ? 1 : 0]);
    mesh.frustumCulled = false;
    group.add(mesh);

    return {mesh, side, x, z, size, high: 3 + random() * 58, late: random() * 0.35, spin: random() * 6.28, turn: (random() - 0.5) * 0.5};
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(560, 48, 24), new THREE.ShaderMaterial({
    uniforms: {uShow: {value: 0}, uTime: {value: 0}, uBeat: {value: 0}, uDeep: {value: new THREE.Color()}, uMid: {value: new THREE.Color()}, uLow: {value: new THREE.Color()},
               uBand: {value: new THREE.Color()}},
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uShow, uTime, uBeat; uniform vec3 uDeep, uMid, uLow, uBand; varying vec3 way;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(way);
        vec2 p = vec2(atan(d.x, -d.z) * 3.0, d.y * 5.0);
        float swirl = noise(p + vec2(uTime * 0.12, 0.0)) * 0.6 + noise(p * 2.6 - vec2(0.0, uTime * 0.2)) * 0.4;
        float band = 1.0 - smoothstep(0.0, 0.06, abs(noise(p * vec2(0.7, 1.6) + swirl * 2.0 + uTime * 0.08) - 0.5));
        float deep = noise(p * 6.0 + swirl * 3.0);
        vec3 colour = mix(uDeep, uMid, smoothstep(0.35, 0.85, swirl) * (0.7 + 0.6 * deep));
        colour = mix(colour, uLow, smoothstep(0.25, -0.05, d.y));
        colour += uBand * band * smoothstep(0.35, 0.75, deep) * (0.1 + uBeat * 0.35) * smoothstep(0.0, 0.2, d.y);
        colour += vec3(1.0, 0.9, 1.2) * step(0.9965, hash(floor(p * 38.0))) * smoothstep(0.05, 0.3, d.y);
        gl_FragColor = vec4(colour, uShow);
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  const moonList = [buildHalf(-1, cold), buildHalf(1, hot)];
  group.add(sky, ...moonList);

  // the sky of each great event: its deep, its clouds, its rim and the light in it
  const SKIES = {break: [0x07030f, 0x4c0d6b, 0x80174d, 0x804dff], crowned: [0x4a2003, 0xe8981c, 0xffcf66, 0xfff4d0], flood: [0x02100f, 0x0f5a50, 0x2f8f6a, 0xc8ffe8]};

  // `mood`: "break" the floor torn up and the split moon, "crowned" slabs that circle the one giant, "flood" the storm over the wave
  group.show = (amount, since, t, beat, mood = "break", centre = null) => {
    group.visible = amount > 0.001;
    if (!group.visible) return;
    const uniforms = sky.material.uniforms;
    [uniforms.uDeep, uniforms.uMid, uniforms.uLow, uniforms.uBand].forEach((uniform, number) => uniform.value.setHex(SKIES[mood][number], THREE.LinearSRGBColorSpace));
    sky.material.uniforms.uShow.value = smooth(0, 0.35, amount);
    sky.material.uniforms.uTime.value = t;
    sky.material.uniforms.uBeat.value = beat;
    for (const material of materialList) {
      material.uniforms.uBeat.value = beat;
      material.uniforms.uStone.value.setRGB(...(mood === "crowned" ? [1.7, 1.05, 0.35] : [1, 1, 1]));
    }
    for (const island of islandList) {
      const up = smooth(island.late, island.late + 0.55, amount);
      island.mesh.visible = up > 0 && mood !== "flood";
      const high = -island.size + (island.high + island.size) * up + Math.sin(t * 0.8 + island.spin) * 1.2 * up;
      if (mood === "crowned" && centre) {                    // round and round the one giant
        const round = island.spin + t * (0.25 + island.late * 0.5);
        const far = 65 + Math.abs(island.x) * 0.8;          // wide round him and behind him, so that none ever hides him
        island.mesh.position.set(centre.x + Math.cos(round) * far, high * 1.3, centre.z - 45 - Math.abs(Math.sin(round)) * far * 0.6);
      } else island.mesh.position.set(island.x, high, island.z);
      island.mesh.rotation.set(Math.sin(island.spin) * 0.3 * up, island.spin + t * island.turn * 0.3, Math.cos(island.spin) * 0.25 * up);
      island.mesh.scale.setScalar(island.size * (mood === "crowned" ? 0.75 : 1));
    }
    const apart = 4 + smooth(0, 6, since) * 30;
    moonList.forEach((half, number) => {
      const side = number ? 1 : -1;
      half.position.set(side * apart, 78 - (1 - smooth(0, 0.8, amount)) * 60 - side * smooth(0, 7, since) * 7, -235);
      half.rotation.set(0, side * 0.22, side * -0.2 * smooth(0, 7, since));
      half.visible = mood === "break";
      half.scale.setScalar(1.15);
      half.userData.material.uniforms.uShow.value = smooth(0.1, 0.5, amount);
      half.userData.material.uniforms.uBeat.value = beat;
    });
  };

  return group;
}
