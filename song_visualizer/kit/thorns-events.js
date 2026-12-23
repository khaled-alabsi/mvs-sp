// What happens in the extreme parts and in the air: flames, steam, the shock of a clash, flying ice, and the forest of thorns.
import * as THREE from "three";
import {NOISE_GLSL, buildGather} from "./thorns-body.js";
import {RED, buildPetalMaterial, buildRoseShape} from "./thorns-flora.js";
import {clamp, mix, smooth} from "./song.js";

const BILLBOARD = `attribute vec4 aSpot; attribute vec2 aLife; varying vec2 vUv; varying float vShare, vSeed;
  vec3 corner(vec3 middle, float size) { vec4 seen = viewMatrix * vec4(middle, 1.0); seen.xy += position.xy * size; return seen.xyz; }`;

// Soft quads that face the lens, for flames and steam. `write(number, x, y, z, size, share, seed)` sets one, `finish(count)` sends them
function buildPuffs(count, fragment, blending) {
  const geometry = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(2, 2);
  geometry.setIndex(plane.index);
  geometry.setAttribute("position", plane.attributes.position);
  geometry.setAttribute("uv", plane.attributes.uv);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const life = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  geometry.setAttribute("aSpot", spot);
  geometry.setAttribute("aLife", life);
  const uniforms = {uTime: {value: 0}, uTint: {value: new THREE.Color(1, 1, 1)}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending,
    vertexShader: `${BILLBOARD}
      void main() { vUv = uv * 2.0 - 1.0; vShare = aLife.x; vSeed = aLife.y; gl_Position = projectionMatrix * vec4(corner(aSpot.xyz, aSpot.w), 1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uTint; varying vec2 vUv; varying float vShare, vSeed;${NOISE_GLSL}
      ${fragment}`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  let used = 0;
  const write = (x, y, z, size, share, seed) => {
    if (used >= count) return;
    spot.setXYZW(used, x, y, z, size);
    life.setXY(used, share, seed);
    used += 1;
  };
  const finish = (t) => {
    geometry.instanceCount = used;
    uniforms.uTime.value = t;
    spot.needsUpdate = true;
    life.needsUpdate = true;
    used = 0;
  };

  return {mesh, write, finish, uniforms};
}

export const buildFlames = (count) => buildPuffs(count, `
  void main() {
    vec2 p = vUv;
    p.x += (fbm3(vec3(p * 1.6 + vSeed * 7.0, uTime * 2.4)) - 0.5) * 1.3 * (p.y + 1.0);
    // thin tongues that climb and tear apart, not patches
    float tongue = fbm3(vec3(p.x * 4.5 + vSeed * 31.0, p.y * 1.5 - uTime * 4.0, vShare * 2.0));
    float body = 1.0 - length(vec2(p.x * (1.2 + max(p.y, 0.0) * 1.3), p.y * 0.85));
    float shape = smoothstep(0.0, 0.85, body + (tongue - 0.52) * 1.5) * smoothstep(0.0, 0.25, body + 0.12);
    if (shape <= 0.001) discard;
    float heat = clamp(shape * shape * (1.1 - vShare) + max(body, 0.0) * 0.45 - p.y * 0.2, 0.0, 1.0);
    vec3 colour = mix(vec3(0.35, 0.0, 0.02), vec3(1.0, 0.17, 0.01), smoothstep(0.08, 0.55, heat));
    colour = mix(colour, vec3(1.0, 0.7, 0.25), smoothstep(0.6, 1.0, heat));
    gl_FragColor = vec4(colour * uTint * shape * shape * (1.0 - vShare) * 0.75, 1.0);
  }`, THREE.AdditiveBlending);

export const buildSteam = (count) => buildPuffs(count, `
  void main() {
    float body = 1.0 - length(vUv);
    float grain = fbm3(vec3(vUv * 2.2 + vSeed * 19.0, uTime * 0.7 + vShare * 1.5));
    float shape = smoothstep(0.0, 0.7, body + (grain - 0.5) * 1.2);
    gl_FragColor = vec4(uTint * (0.7 + grain * 0.6 + vUv.y * 0.18), shape * (1.0 - vShare) * smoothstep(0.0, 0.12, vShare) * 0.28);
  }`, THREE.NormalBlending);

// Thin ragged banks of mist, drifting at the height of the stags' chests
export const buildMist = (count) => buildPuffs(count, `
  void main() {
    vec2 p = vUv * vec2(1.0, 2.6);
    float grain = fbm3(vec3(vUv * vec2(1.6, 3.4) + vSeed * 23.0, uTime * 0.09));
    float shape = smoothstep(0.0, 0.8, 1.0 - length(p) + (grain - 0.55) * 1.7) * smoothstep(1.0, 0.6, length(vUv));
    gl_FragColor = vec4(uTint * (0.8 + grain * 0.5), shape * (1.0 - vShare) * 0.3);
  }`, THREE.NormalBlending);

// Small dark birds that wheel round the antlers: seen as dots, they give the stags their size
export function buildBirds(random, count = 90) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([0.34, 0, 0, -0.22, 0, 0.1, -0.22, 0, -0.1, 0.1, 0, 0.06, -0.2, 0.28, 0.75, -0.14, 0, 0.06, 0.1, 0, -0.06, -0.14, 0, -0.06, -0.2, 0.28, -0.75], 3));
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({color: 0x05050a, side: THREE.DoubleSide, fog: false}), count);
  mesh.frustumCulled = false;
  const list = Array.from({length: count}, (_, number) => ({home: number % 2, round: 3.2 + random() * 6, high: (random() - 0.35) * 8, speed: (0.25 + random() * 0.45) * (number % 2 ? 1 : -1), start: random() * 6.3, flap: 7 + random() * 5, size: 0.45 + random() * 0.35}));
  const place = new THREE.Object3D();
  // `middleList`: the middle of each pair of antlers
  const show = (t, middleList) => {
    list.forEach((bird, number) => {
      const turn = bird.start + t * bird.speed;
      place.position.copy(middleList[bird.home]);
      place.position.x += Math.cos(turn) * bird.round;
      place.position.y += bird.high + Math.sin(turn * 2.3 + bird.start) * 0.9;
      place.position.z += Math.sin(turn) * bird.round;
      place.rotation.set(Math.sin(turn * 3) * 0.3, -turn - Math.sign(bird.speed) * Math.PI / 2, 0);
      place.scale.set(bird.size, bird.size * Math.sin(t * bird.flap + bird.start), bird.size);
      place.updateMatrix();
      mesh.setMatrixAt(number, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {mesh, show};
}

// The moment of a blow: one soft light behind the locked antlers, and a ring that opens round them, both turned to the lens
export function buildHalo() {
  const uniforms = {uShine: {value: 0}, uRing: {value: 0}, uRadius: {value: 0.5}, uTint: {value: new THREE.Color()}};
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uShine, uRing, uRadius; uniform vec3 uTint; varying vec2 vUv;
      void main() {
        float far = length(vUv);
        float away = (far - uRadius) * 55.0;
        float soft = max(1.0 - far * 1.5, 0.0);
        gl_FragColor = vec4(uTint * soft * soft * uShine + vec3(1.0, 0.82, 0.7) * exp(-away * away) * uRing, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  // `middle`: where the antlers meet; `eye`: the lens; `shine`: the light behind; `age`: since the blow, for the ring
  const show = (middle, eye, shine, age, tint) => {
    const ring = age >= 0 && age < 1.6;
    mesh.visible = shine > 0.01 || ring;
    if (!mesh.visible) return;
    mesh.position.copy(middle).sub(eye).normalize().multiplyScalar(4.5).add(middle);
    mesh.lookAt(eye);
    mesh.scale.setScalar(19);
    uniforms.uShine.value = shine;
    uniforms.uTint.value.copy(tint);
    uniforms.uRadius.value = ring ? 0.14 + 0.82 * (1 - Math.exp(-age * 2.1)) : 0.5;
    uniforms.uRing.value = ring ? Math.exp(-age * 2.2) * 1.1 : 0;
  };

  return {mesh, show};
}

// A ring of light that runs out over the ground
export function buildShock() {
  const group = new THREE.Group();
  const uniforms = {uShine: {value: 0}};
  const material = (fragment) => new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uShine; varying vec2 vUv;${NOISE_GLSL} void main() { ${fragment} }`,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 128).rotateX(-Math.PI / 2), material(`
    vec2 p = (vUv - 0.5) * 2.0;
    float far = length(p);
    float edge = smoothstep(0.72, 0.97, far) * smoothstep(1.0, 0.97, far);
    gl_FragColor = vec4(vec3(1.0, 0.55, 0.4) * edge * uShine * (0.5 + noise3(vec3(p * 24.0, 0.0))), 1.0);`));
  group.add(ring);
  const show = (age) => {
    group.visible = age >= 0 && age < 2;
    if (!group.visible) return;
    const radius = 2 + 46 * (1 - Math.exp(-age * 1.7));
    ring.scale.set(radius, 1, radius);
    ring.position.y = 0.4;
    uniforms.uShine.value = Math.exp(-age * 2.4) * 1.3;
  };

  return {group, show};
}

// Slabs of the lake's ice that tilt up and are thrown when the stags charge over it
export function buildSlabs(random, count = 110) {
  // a ragged plate: a ring of uneven corners, thick in the middle and sharp at the rim
  const shape = new THREE.CylinderGeometry(1, 0.82, 0.3, 11, 2).toNonIndexed();
  const corner = shape.attributes.position;
  for (let number = 0; number < corner.count; number += 1) {
    const [x, y, z] = [corner.getX(number), corner.getY(number), corner.getZ(number)];
    const turn = Math.atan2(z, x);
    const jag = 1 + 0.34 * Math.sin(turn * 3 + 1) + 0.22 * Math.sin(turn * 5 + y * 9);
    corner.setXYZ(number, x * jag, y + Math.sin(turn * 4 + x * 7) * 0.07, z * jag);
  }
  shape.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshPhysicalMaterial({color: 0x233448, roughness: 0.32, metalness: 0.15, clearcoat: 0.6, flatShading: true}), count);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const list = Array.from({length: count}, (_, number) => {
    const along = (random() - 0.5) * 30;
    const thrown = number % 3 === 0;
    return {x: along, z: (random() - 0.5) * (thrown ? 8 : 16), size: 0.35 + random() * (thrown ? 0.55 : 1.2), late: random() * 0.5, tilt: [random() - 0.5, random() * 6, random() - 0.5], thrown,
            way: [(random() - 0.5) * 16, 8 + random() * 13, (random() - 0.5) * 16]};
  });
  const place = new THREE.Object3D();
  // `run`: since the charge began; `hit`: since they struck
  const show = (run, hit) => {
    mesh.visible = run >= 0 && hit < 2.6;
    if (!mesh.visible) return;
    list.forEach((slab, number) => {
      const reached = smooth(0, 0.7, run - Math.abs(slab.x) * -0.02 - slab.late - (14 - Math.abs(slab.x)) * 0.07);
      const flown = slab.thrown && hit > 0 ? hit : 0;
      const sink = smooth(1.6, 2.6, hit);
      place.position.set(slab.x + slab.way[0] * flown, -0.4 + reached * (0.5 + slab.size * 0.35) + slab.way[1] * flown - 9 * flown * flown - sink * 1.4, slab.z + slab.way[2] * flown);
      place.rotation.set(slab.tilt[0] * reached * 1.6 + flown * 4, slab.tilt[1], slab.tilt[2] * reached * 1.6 + flown * 3);
      place.scale.set(slab.size, slab.size * (slab.thrown ? 1 : 1.3), slab.size * 0.8);
      place.updateMatrix();
      mesh.setMatrixAt(number, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {mesh, show};
}

// One trunk of thorns as big as a tower: it rises from y = 0 and leans over towards +x
function buildTrunk(random) {
  const gather = buildGather();
  const dark = () => [0.19, 0.19, 0.26];
  for (let strand = 0; strand < 3; strand += 1) {
    const phase = (strand / 3) * Math.PI * 2 + random();
    const pointList = Array.from({length: 40}, (_, place) => {
      const share = place / 39;
      const wind = (1 - share) * 0.95 + 0.2;
      return [share ** 2.3 * 9 + Math.cos(share * 9 + phase) * wind, Math.sin(share * 2) * 24 - 1.5, Math.sin(share * 9 + phase) * wind];
    });
    gather.tube(pointList, (share) => (strand ? 0.55 : 0.85) * (1 - share * 0.86), 7, dark);
    for (let place = 1; place < 39; place += 1) {
      const share = place / 39;
      gather.thorn(pointList[place], [random() - 0.5, random() - 0.6, random() - 0.5], [0, -1, 0], (1.6 + random() * 2.2) * (1 - share * 0.55), 0.34 * (1 - share * 0.6), (tip) => (tip ? [0.85, 0.8, 0.95] : dark()));
    }
  }

  return gather.finish();
}

// The forest of thorns: trunks arch in pairs over the way of the camera, others stand wild round the lake, and giant roses open among them.
// `way(s)` gives the camera's way through it, 0 to 1
export function buildBriar(random) {
  const group = new THREE.Group();
  const way = new THREE.CatmullRomCurve3([[20, 5, 52], [4, 6, 48], [-8, 8, 41], [1, 11, 34], [15, 18, 31], [27, 30, 29], [26, 38, 20]].map((point) => new THREE.Vector3(...point)));
  const shapeList = [0, 1, 2, 3].map(() => buildTrunk(random));
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.34, metalness: 0.85, emissive: 0x070308});
  const trunkList = [];
  const addTrunk = (x, z, faceX, faceZ, size, late, wild = false) => {
    const mesh = new THREE.Mesh(shapeList[trunkList.length % 4], material);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = Math.atan2(-faceZ, faceX);
    mesh.castShadow = false;
    group.add(mesh);
    trunkList.push({mesh, size, late, wild, turn: mesh.rotation.y, lean: (random() - 0.5) * 0.24});
  };
  const rideList = Array.from({length: 90}, (_, step) => way.getPoint((step / 89) * 0.68));
  // Whether a trunk that stands at x, z and leans towards (faceX, faceZ) leaves the lens room
  const isClear = (x, z, faceX, faceZ, size) => Array.from({length: 24}, (_, step) => step / 23).every((share) => {
    const out = share ** 2.3 * 9 * size;
    const spot = new THREE.Vector3(x + faceX * out, (Math.sin(share * 2) * 24 - 1.5) * size, z + faceZ * out);
    return rideList.every((place) => place.distanceTo(spot) > 3.6);
  });
  for (let number = 0; number < 9; number += 1) {
    const share = number / 14;
    const spot = way.getPoint(share);
    const along = way.getTangent(share);
    for (const s of [-1, 1]) {
      const far = Math.hypot(along.x, along.z);
      const [sx, sz] = [(-along.z * s) / far, (along.x * s) / far];
      const size = 0.75 + random() * 0.3 + Math.max(0, spot.y - 8) * 0.03;
      let away = 10.5;
      while (away < 24 && !isClear(spot.x + sx * away, spot.z + sz * away, -sx, -sz, size)) away += 1;
      addTrunk(spot.x + sx * away, spot.z + sz * away, -sx, -sz, size, number * 0.13);
    }
  }
  for (let number = 0; number < 44; number += 1) {
    const turn = (number / 44) * Math.PI * 2 + random() * 0.12;
    const far = 23 + (number % 3) * 8 + random() * 5;
    const [x, z] = [Math.sin(turn) * far, Math.cos(turn) * far];
    const onWay = rideList.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 14);
    if (onWay) continue;
    addTrunk(x, z, -x / far, -z / far, 0.55 + random() * 0.75, 0.3 + random() * 1.4, true);
  }
  // Giant roses that open as the lens comes to them
  const roseShape = buildRoseShape(46, 9, 9);
  const roseList = Array.from({length: 15}, (_, number) => {
    const share = 0.06 + number * 0.05;
    const spot = way.getPoint(share);
    const along = way.getTangent(share);
    const s = number % 2 ? 1 : -1;
    const mesh = new THREE.Mesh(roseShape, buildPetalMaterial(RED, {value: 0.2}));       // white ones this large look like paper
    mesh.position.set(spot.x - along.z * s * (5.6 + random() * 2), spot.y + (random() - 0.35) * 5, spot.z + along.x * s * (5.6 + random() * 2));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.getPoint(Math.max(0, share - 0.09)).sub(mesh.position).normalize());
    mesh.rotateX(0.5 + random() * 0.5);
    mesh.rotateY(random() * 6);
    group.add(mesh);
    return {mesh, share, size: 0.8 + random() * 0.8};
  });
  // `age`: since the forest broke out, `ride` 0 to 1 how far the lens has come, `gone` 0 to 1 sinking again, `burst` since the stags broke through
  const show = (age, ride, gone, burst, eye) => {
    group.visible = age >= 0 && gone < 1;
    if (!group.visible) return;
    for (const trunk of trunkList) {
      const rise = clamp((age - trunk.late) / 0.9);
      const eased = 1 - (1 - rise) ** 3 + Math.sin(Math.PI * rise) * 0.08;
      trunk.mesh.visible = rise > 0;
      trunk.mesh.scale.set(trunk.size, trunk.size * eased * (1 - gone), trunk.size);
      const broken = trunk.wild && burst > 0 ? smooth(0, 1.4, burst - (trunk.late * 0.3)) : 0;
      trunk.mesh.rotation.set(0, trunk.turn + Math.sin(age * 0.7 + trunk.late * 9) * 0.05, trunk.lean + broken * 0.75, "YXZ");
    }
    for (const rose of roseList) {
      const open = smooth(rose.share - 0.3, rose.share - 0.06, ride);
      rose.mesh.visible = age > 0.5 && rose.mesh.position.distanceTo(eye) > rose.size * 3;
      rose.mesh.scale.set(rose.size * (0.45 + open * 0.55), rose.size * (1.5 - open * 0.5), rose.size * (0.45 + open * 0.55)).multiplyScalar(smooth(0.3, 1.2, age) * (1 - gone));
    }
  };

  return {group, show, way};
}
