// The guests of the calm views, one at a time: a lantern that sinks on a chain, steam ghosts, iron moths round a lamp, one drop of molten metal
// in slow time and a small robot smith asleep on a beam. Each is a group about its own origin with `show(t, beat)`.
import * as THREE from "three";
import {NOISE_GLSL, box, buildChainGeometry, buildGlow, buildIron, drum, rivetRow, weld} from "./forge-common.js";

// A round glow that always faces the camera
function buildHalo(colour, size, power = 1) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {colour: {value: new THREE.Color(colour).multiplyScalar(power)}, size: {value: size}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "uniform float size; varying vec2 at; void main() { at = position.xy; vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); seen.xy += position.xy * size; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform vec3 colour; varying vec2 at; void main() { float far_ = length(at); gl_FragColor = vec4(colour * pow(max(0.0, 1.0 - far_), 2.4), 1.0); }",
  }));
  mesh.frustumCulled = false;

  return mesh;
}

function buildLantern() {
  const group = new THREE.Group();
  const iron = buildIron(0x5a4a38, {rust: 0x9a5a20, much: 0.55, grain: 2.6, metalness: 0.7, roughness: 0.45});
  const cage = [drum(0.35, 1.25, 0.7, 8, 0, 1.75, 0), drum(1.25, 1.35, 0.25, 8, 0, 1.35, 0), drum(1.35, 1.1, 0.3, 8, 0, -1.45, 0), drum(0.7, 0.3, 0.7, 8, 0, -1.9, 0),
                new THREE.TorusGeometry(0.45, 0.1, 6, 14).translate(0, 2.55, 0), new THREE.TorusGeometry(1.14, 0.07, 6, 8).rotateX(Math.PI / 2).translate(0, 0, 0),
                ...Array.from({length: 8}, (_, number) => {
                  const turn = ((number + 0.5) / 8) * Math.PI * 2;
                  return drum(0.09, 0.09, 2.7, 5, Math.sin(turn) * 1.14, 0, Math.cos(turn) * 1.14);
                })];
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10).scale(0.8, 1.6, 0.8), buildGlow(0xffb050, 3));
  const chain = new THREE.Mesh(buildChainGeometry(40, 1.1), iron);
  chain.position.y = 43;
  const halo = buildHalo(0xff9a40, 7, 0.55);
  group.add(new THREE.Mesh(weld(cage), iron), flame, chain, halo);
  group.scale.setScalar(1.15);
  group.show = (t) => {
    group.rotation.z = Math.sin(t * 1.4) * 0.07;
    flame.scale.set(1, 1 + Math.sin(t * 17) * 0.12 + Math.sin(t * 29) * 0.08, 1);
  };

  return group;
}

// Two soft figures of steam that rise and turn, each a sheet with a hooded shape and two hollows
function buildGhosts() {
  const group = new THREE.Group();
  const list = [0, 1].map((number) => {
    const material = new THREE.ShaderMaterial({
      uniforms: {now: {value: 0}, seed: {value: number * 7.3}},
      transparent: true, depthWrite: false,
      vertexShader: `varying vec2 at; void main() { at = position.xy; vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); seen.xy += position.xy * vec2(3.2, 5.0); gl_Position = projectionMatrix * seen; }`,
      fragmentShader: `uniform float now, seed; varying vec2 at; ${NOISE_GLSL}
        void main() {
          vec2 p = at;
          p.x += (fNoise(vec3(at.y * 2.5 - now * 1.2, seed, 0.0)) - 0.5) * 0.55 * smoothstep(0.5, -1.0, at.y);
          p.x += (fNoise(vec3(at.y * 4.0 - now * 2.0, seed + 3.0, at.x * 2.0)) - 0.5) * 0.3;
          float head = 1.0 - smoothstep(0.12, 0.4, length((p - vec2(0.05, 0.5)) * vec2(1.15, 0.8)));
          float shoulders = 1.0 - smoothstep(0.2, 0.68, length((p - vec2(0.0, 0.05)) * vec2(0.9, 1.35)));
          float tail = (1.0 - smoothstep(0.02, 0.45, abs(p.x))) * smoothstep(-1.0, -0.3, p.y) * smoothstep(0.1, -0.2, p.y);
          float cloud = fCloud(vec3(at * vec2(4.0, 2.4) - vec2(0.0, now * 1.6), seed + now * 0.3));
          float fine = fCloud(vec3(at * vec2(10.0, 5.0) - vec2(0.0, now * 3.0), seed));
          float body = max(max(head, shoulders * 0.8), tail * 0.7) * smoothstep(0.3, 0.68, cloud * 0.65 + fine * 0.35);
          // Long dim hollows where a face would be
          float hollows = (1.0 - smoothstep(0.02, 0.1, length((p - vec2(0.13, 0.52)) * vec2(1.3, 0.6)))) + (1.0 - smoothstep(0.02, 0.1, length((p - vec2(-0.06, 0.55)) * vec2(1.3, 0.6))));
          vec3 colour = mix(vec3(0.5, 0.68, 0.88), vec3(0.95, 0.97, 1.0), cloud) * (1.0 - hollows * 0.6);
          gl_FragColor = vec4(colour * 0.75, clamp(body * 0.85, 0.0, 0.55));
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    group.add(mesh);
    return mesh;
  });
  group.show = (t) => {
    list.forEach((mesh, number) => {
      mesh.material.uniforms.now.value = t;
      mesh.position.set((number ? 1 : -1) * 3.4 + Math.sin(t * 0.9 + number * 2) * 1.4, Math.sin(t * 1.3 + number * 3) * 0.9 + (number ? -1.4 : 0.4), Math.cos(t * 0.7 + number) * 1.5);
    });
  };

  return group;
}

// Moths of thin copper with glowing veins, round a caged lamp
function buildMoths(random) {
  const group = new THREE.Group();
  const iron = buildIron(0xa8713a, {rust: 0x3f8a74, much: 0.55, grain: 3, metalness: 0.75, roughness: 0.4});
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 12), buildGlow(0xfff0b0, 2.6));
  const holder = new THREE.Mesh(weld([new THREE.TorusGeometry(1.1, 0.12, 6, 20), new THREE.TorusGeometry(1.1, 0.12, 6, 20).rotateY(Math.PI / 2), drum(0.14, 0.14, 26, 6, 0, 14, 0), drum(0.8, 1.2, 0.5, 10, 0, 1.3, 0)]), iron);
  group.add(lamp, holder, buildHalo(0xffd070, 6, 0.5));
  const outline = new THREE.Shape([[0, 0.1], [0.5, 0.85], [1.35, 1.05], [1.7, 0.6], [1.15, 0.05], [1.3, -0.55], [0.75, -0.85], [0.15, -0.35]].map(([x, y]) => new THREE.Vector2(x, y)));
  const wing = new THREE.ShapeGeometry(outline);
  const wingSkin = new THREE.MeshStandardMaterial({color: 0xb87c40, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide, emissive: 0x6a3008});
  const vein = new THREE.LineBasicMaterial({color: new THREE.Color(2.2, 1.2, 0.35)});
  const veinShape = new THREE.BufferGeometry().setFromPoints([[0, 0], [1.5, 0.75], [0, 0], [0.7, 0.85], [0, 0], [1.1, -0.45], [0, 0], [0.6, -0.65]].map(([x, y]) => new THREE.Vector3(x, y, 0.02)));
  const edge = new THREE.BufferGeometry().setFromPoints(outline.getPoints().map((point) => new THREE.Vector3(point.x, point.y, 0.02)));
  const list = Array.from({length: 6}, (_, number) => {
    const moth = new THREE.Group();
    const bodyShape = weld([new THREE.SphereGeometry(0.2, 8, 6).scale(1, 2.4, 1), new THREE.SphereGeometry(0.2, 8, 6).translate(0, 0.66, 0),
                            drum(0.025, 0.025, 0.8, 4, 0, 0, 0).rotateZ(0.5).translate(-0.3, 1, 0), drum(0.025, 0.025, 0.8, 4, 0, 0, 0).rotateZ(-0.5).translate(0.3, 1, 0)]);
    moth.add(new THREE.Mesh(bodyShape, iron));
    const wingList = [-1, 1].map((half) => {
      const pivot = new THREE.Group();
      pivot.scale.x = half;
      pivot.add(new THREE.Mesh(wing, wingSkin), new THREE.LineSegments(veinShape, vein), new THREE.LineLoop(edge, vein));
      moth.add(pivot);
      return pivot;
    });
    group.add(moth);
    return {moth, wingList, far: 2.6 + random() * 3, high: (random() - 0.5) * 4, speed: (number % 2 ? -1 : 1) * (0.7 + random() * 0.8), phase: random() * 7, size: 0.7 + random() * 0.45};
  });
  group.show = (t, beat) => {
    for (const {moth, wingList, far, high, speed, phase, size} of list) {
      const turn = t * speed + phase;
      moth.position.set(Math.cos(turn) * far, high + Math.sin(t * 2.3 + phase) * 0.8, Math.sin(turn) * far * 0.6);
      moth.rotation.set(-0.7, -turn - (speed > 0 ? 0 : Math.PI), Math.sin(t * 1.7 + phase) * 0.3, "YXZ");
      moth.scale.setScalar(size);
      for (const pivot of wingList) pivot.rotation.y = -pivot.scale.x * (0.25 + 0.8 * Math.abs(Math.sin(t * 9 + phase)) + beat * 0.2);
    }
  };

  return group;
}

// One drop of molten metal, falling in slow time beside the camera
function buildDrop() {
  const group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    uniforms: {now: {value: 0}},
    vertexShader: `uniform float now; varying vec3 spot, turned, seen_; ${NOISE_GLSL}
      void main() {
        spot = position;
        vec3 p = position * (1.0 + (fNoise(position * 1.6 + vec3(0.0, now * 1.4, 0.0)) - 0.5) * 0.14);
        vec4 seen = modelViewMatrix * vec4(p, 1.0); seen_ = seen.xyz; turned = normalize(normalMatrix * normal); gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now; varying vec3 spot, turned, seen_; ${NOISE_GLSL}
      void main() {
        float rim = abs(dot(normalize(turned), normalize(-seen_)));
        float swirl = fCloud(spot * 1.3 + vec3(fNoise(spot * 1.7 + now * 0.4) * 1.6, -now * 0.5, 0.0));
        vec3 colour = mix(vec3(1.0, 0.14, 0.0), vec3(2.2, 0.9, 0.08), smoothstep(0.3, 0.65, swirl));
        colour = mix(colour, vec3(2.8, 2.2, 1.1), smoothstep(0.62, 0.8, swirl) * rim);
        colour = mix(vec3(0.5, 0.05, 0.01), colour, smoothstep(0.0, 0.55, rim));
        float crust = smoothstep(0.34, 0.26, fNoise(spot * 2.6 - vec3(0.0, now * 0.7, 0.0)));
        gl_FragColor = vec4(mix(colour, vec3(0.09, 0.02, 0.015), crust * 0.85), 1.0);
      }`,
  });
  const profile = Array.from({length: 33}, (_, number) => {
    const share = number / 32;
    const turn = share * Math.PI;
    return new THREE.Vector2(Math.sin(turn) * 1.3 * (1 - 0.55 * share ** 2.2) + 0.001, -Math.cos(turn) * 1.3 + Math.max(0, share - 0.55) ** 2 * 6.5);
  });
  const drop = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), material);
  const beadList = [0.55, 0.32, 0.2].map((size, number) => {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), material);
    bead.position.set(Math.sin(number * 4) * 0.3, 4.6 + number * 1.8, 0);
    group.add(bead);
    return bead;
  });
  group.add(drop, buildHalo(0xff7a18, 6.5, 0.5));
  group.show = (t) => {
    material.uniforms.now.value = t;
    drop.scale.set(1 + Math.sin(t * 2.6) * 0.06, 1 - Math.sin(t * 2.6) * 0.08, 1);
    beadList.forEach((bead, number) => { bead.position.y = 4.6 + number * 1.8 + Math.sin(t * 2 + number) * 0.25; });
    group.rotation.y = t * 0.4;
  };

  return group;
}

// A small round robot with a leather cap and a smith's hammer across its knees, asleep on an iron beam
function buildSmith() {
  const group = new THREE.Group();
  const brass = buildIron(0xc08a48, {rust: 0x7a3a14, much: 0.45, grain: 2.4, metalness: 0.7, roughness: 0.45});
  const steel = buildIron(0x6a7488, {rust: 0x7a3a18, much: 0.35, grain: 2.4, metalness: 0.7, roughness: 0.4});
  const leather = new THREE.MeshStandardMaterial({color: 0x4a2a1a, roughness: 0.9});
  const add = (shape, material, parent = group) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  add(weld([box(12, 0.7, 2.6, 0, -2.4, -0.4, 0.2), box(12, 1.2, 0.5, 0, -3, -0.4), ...rivetRow([-5.5, -2.9, -0.1], [5.5, -2.9, -0.1], 12, 0.14)]), steel);
  const body = add(weld([new THREE.SphereGeometry(1.5, 24, 18).scale(1, 1.1, 0.9).translate(0, -0.5, 0), new THREE.TorusGeometry(1.45, 0.13, 6, 32).rotateX(Math.PI / 2).scale(1, 1, 0.9).translate(0, -0.8, 0),
                         ...rivetRow([-1, 0.2, 1.15], [1, 0.2, 1.15], 4, 0.11), drum(0.45, 0.55, 0.45, 14, 0, 1.15, 0)]), brass);
  add(new THREE.CircleGeometry(0.4, 20).translate(0, -0.3, 1.37), buildGlow(0xff9030, 2.2), body);
  const head = new THREE.Group();
  head.position.set(0, 2.1, 0.1);
  group.add(head);
  add(weld([new THREE.SphereGeometry(1.05, 24, 18).scale(1.15, 0.95, 1), drum(0.3, 0.3, 0.5, 12, 0, 0, 0).rotateZ(Math.PI / 2).translate(-1.3, 0, 0),
            drum(0.3, 0.3, 0.5, 12, 0, 0, 0).rotateZ(Math.PI / 2).translate(1.3, 0, 0), box(1.5, 0.3, 0.2, 0, -0.45, 0.95, 0.08)]), steel, head);
  add(new THREE.SphereGeometry(1.1, 24, 10, 0, Math.PI * 2, 0, 1.2).scale(1.18, 1, 1.02), leather, head).position.y = 0.08;
  for (const half of [-1, 1]) {
    add(new THREE.TorusGeometry(0.3, 0.07, 6, 16), brass, head).position.set(half * 0.45, 0.02, 1.02);
    add(box(0.42, 0.08, 0.05), buildGlow(0x6adcff, 1.8), head).position.set(half * 0.45, -0.02, 1.04);      // closed eyes
    add(weld([drum(0.28, 0.24, 1.7, 10, half * 1.75, -0.7, 0.3), new THREE.SphereGeometry(0.4, 12, 10).translate(half * 1.75, 0.25, 0.2),
              new THREE.SphereGeometry(0.45, 12, 10).translate(half * 1.6, -1.6, 0.85)]), brass);
    add(weld([drum(0.35, 0.3, 1.5, 10, 0, 0, 0).rotateX(Math.PI / 2).translate(half * 0.8, -1.8, 0.8), drum(0.3, 0.3, 1.6, 10, half * 0.8, -2.7, 1.55),
              box(0.95, 0.5, 1.4, half * 0.8, -3.55, 1.8, 0.2)]), steel);
  }
  add(weld([drum(0.14, 0.14, 4.6, 8, 0, 0, 0).rotateZ(Math.PI / 2), box(0.9, 1.3, 0.9, 2.3, 0, 0, 0.15)]), steel).position.set(-0.2, -1.55, 1.35);
  const halo = buildHalo(0xff9a40, 3.4, 0.22);
  halo.position.set(0, -0.4, 1.6);
  group.add(halo);
  const dreams = [0, 1, 2].map(() => {
    const puff = buildHalo(0x9ac8ff, 0.5, 0.9);
    group.add(puff);
    return puff;
  });
  group.scale.setScalar(1.25);
  group.show = (t) => {
    head.rotation.set(0.28 + Math.sin(t * 1.3) * 0.07, 0, 0.16);
    head.position.y = 2.1 + Math.sin(t * 1.3) * 0.08;
    dreams.forEach((puff, number) => {
      const share = (t * 0.45 + number / 3) % 1;
      puff.position.set(1.4 + share * 2.2, 3 + share * 3, 0.5);
      puff.material.uniforms.size.value = Math.sin(share * Math.PI) * (0.3 + share * 0.6);
    });
  };

  return group;
}

export const buildGuests = (random) => ({lantern: buildLantern(), ghosts: buildGhosts(), moths: buildMoths(random), drop: buildDrop(), smith: buildSmith()});
