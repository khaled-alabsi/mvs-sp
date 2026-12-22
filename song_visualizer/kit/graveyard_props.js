// What lies and burns in the near ground of the graveyard: candles that stand as high as their frequencies, light from open graves, hands
// that break out of the earth, broken stones and roots, the open grave one can look out of, and the dragon's breath.
import * as THREE from "three";
import {GLSL_NOISE, dent, join, noise3, roughen, tube} from "./bones.js";
import {buildFlames, buildSlab, heightAt, stoneMaterial} from "./graveyard_world.js";
import {mix} from "./song.js";

const place = new THREE.Object3D();

// `spotList` of [x, z]. `show(t, readHigh)`: `readHigh(number)` is how high a candle stands
export function buildCandles(spotList, random) {
  const wax = [new THREE.CylinderGeometry(0.085, 0.1, 1, 14, 6).translate(0, 0.5, 0)];
  for (let drip = 0; drip < 9; drip += 1) {
    const turn = drip * 2.4;
    wax.push(tube([[Math.cos(turn) * 0.085, 1.0, Math.sin(turn) * 0.085], [Math.cos(turn) * 0.102, 0.86 - (drip % 3) * 0.14, Math.sin(turn) * 0.102]], (s) => 0.016 + 0.012 * s * s, 6, 5));
  }
  const material = roughen(new THREE.MeshStandardMaterial({color: 0xbdb08c, roughness: 0.45, emissive: 0x2a1604}), {freq: 9, bump: 0.01, crack: 0.2, much: 0.6});
  const sticks = new THREE.InstancedMesh(dent(join(wax), 0.008, 14), material, spotList.length);
  sticks.castShadow = true;
  sticks.receiveShadow = true;
  sticks.frustumCulled = false;
  const widths = spotList.map(() => 0.8 + random() * 0.7);
  const flames = buildFlames(spotList.map(([x, z]) => ({x, y: heightAt(x, z) + 0.5, z, size: 0.2})), random);
  const group = new THREE.Group();
  group.add(sticks, flames);
  group.show = (t, readHigh, power = 1) => {
    spotList.forEach(([x, z], number) => {
      const high = readHigh(number);
      const foot = heightAt(x, z) - 0.03;
      place.position.set(x, foot, z);
      place.rotation.set(0, number, 0);
      place.scale.set(widths[number], high, widths[number]);
      place.updateMatrix();
      sticks.setMatrixAt(number, place.matrix);
      flames.raise(number, foot + high + 0.03);
    });
    sticks.instanceMatrix.needsUpdate = true;
    flames.show(t, power);
  };

  return group;
}

// Ghost light standing in open graves. `spotList` of [x, z]. `show(t, read)`: `read(number)` is its height, 0 for none
export function buildGraveLights(spotList) {
  const tone = {value: new THREE.Color(0.12, 0.95, 0.45)};
  const shape = new THREE.CylinderGeometry(0.55, 0.4, 1, 26, 1, true).translate(0, 0.5, 0);
  const group = new THREE.Group();
  const shafts = spotList.map(([x, z]) => {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {now: {value: 0}, tone},
      vertexShader: "varying vec3 at, side, look; void main() { at = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
      fragmentShader: `${GLSL_NOISE} uniform float now; uniform vec3 tone; varying vec3 at, side, look;
        void main() {
          float face = abs(dot(normalize(side + vec3(1e-5)), normalize(look)));
          float turn = atan(at.z, at.x);
          float run = nFbm(vec3(turn * 3.0, at.y * 2.2 - now * 1.7, 4.0));
          float rung = 0.55 + 0.45 * smoothstep(0.1, 0.35, abs(fract(at.y * 6.0) - 0.5));
          float body = pow(face, 2.0) * smoothstep(1.0, 0.45, at.y + (run - 0.5) * 0.7) * smoothstep(0.42, 0.72, run + (1.0 - at.y) * 0.18);
          gl_FragColor = vec4(tone * body * rung * 0.34, 1.0);
        }`,
    });
    const shaft = new THREE.Mesh(shape, material);
    shaft.position.set(x, heightAt(x, z), z);
    shaft.renderOrder = 3;
    group.add(shaft);
    return shaft;
  });
  group.show = (t, read, colour) => {
    tone.value.copy(colour);
    shafts.forEach((shaft, number) => {
      const high = read(number);
      shaft.visible = high > 0;
      shaft.scale.set(1, Math.max(0.01, high), 1);
      shaft.material.uniforms.now.value = t + number * 3.1;
    });
  };

  return group;
}

// Hands and forearms of the dead that reach out of the ground and grab at the air on the beat. `hand`: the forearm of a skeleton
export function buildHands(hand, material, spotList, random) {       // `spotList`: [x, z, size]
  const mesh = new THREE.InstancedMesh(hand, material, spotList.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const clods = new THREE.InstancedMesh(dent(new THREE.IcosahedronGeometry(0.12, 1), 0.05, 12),
                                        roughen(new THREE.MeshStandardMaterial({color: 0x2a2418, roughness: 0.9, flatShading: true}), {freq: 8, bump: 0.03}), spotList.length * 7);
  clods.receiveShadow = true;
  clods.frustumCulled = false;
  const looks = spotList.map(([x, z, size], number) => {
    for (let clod = 0; clod < 7; clod += 1) {
      const turn = clod * 0.9 + random();
      const out = (0.1 + random() * 0.2) * size * 0.6;
      place.position.set(x + Math.cos(turn) * out, heightAt(x, z) + 0.02, z + Math.sin(turn) * out);
      place.rotation.set(random() * 6, random() * 6, random() * 6);
      place.scale.setScalar(size * (0.2 + random() * 0.35));
      place.updateMatrix();
      clods.setMatrixAt(number * 7 + clod, place.matrix);
    }
    return {turn: random() * 6.3, leanX: (random() - 0.5) * 0.9, leanZ: (random() - 0.5) * 0.9, own: random()};
  });
  const group = new THREE.Group();
  group.add(mesh, clods);
  group.show = (t, bang) => {
    spotList.forEach(([x, z, size], number) => {
      const {turn, leanX, leanZ, own} = looks[number];
      const grab = Math.sin(t * 2.4 + own * 30);
      place.position.set(x, heightAt(x, z) - 0.1 * size + (bang * 0.09 + grab * 0.025) * size, z);
      place.rotation.set(Math.PI + leanX + grab * 0.1, turn, leanZ + bang * 0.25 * (own - 0.5), "YXZ");      // the forearm hangs down in its own measure, so turned over
      place.scale.setScalar(size);
      place.updateMatrix();
      mesh.setMatrixAt(number, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  group.show(0, 0);

  return group;
}

// Broken stones that lie about, and roots that crawl over the earth
export function buildRubble(spotList, random) {       // [x, z]
  const group = new THREE.Group();
  const stone = stoneMaterial();
  const shapes = [buildSlab("broken", 0.9, 1.1), buildSlab("round", 0.8, 0.9), buildSlab("shoulder", 0.9, 1.0)];
  const bark = roughen(new THREE.MeshStandardMaterial({color: 0x241c12, roughness: 0.55}), {freq: 6, bump: 0.05, crack: 0.7, much: 0.6});
  spotList.forEach(([x, z], number) => {
    const slab = new THREE.Mesh(shapes[number % 3], stone);
    const lies = number % 2 === 0;
    slab.position.set(x, heightAt(x, z) + (lies ? 0.06 : -0.32), z);
    slab.rotation.set(lies ? -Math.PI / 2 + (random() - 0.5) * 0.3 : (random() - 0.5) * 0.9, random() * 6.3, (random() - 0.5) * 0.5, "YXZ");
    slab.scale.setScalar(0.45 + random() * 0.45);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    for (let root = 0; root < 2; root += 1) {
      const turn = random() * 6.3;
      const points = [0, 1, 2, 3].map((step) => {
        const [px, pz] = [x + Math.cos(turn) * step * 0.6 + (random() - 0.5) * 0.45 + 0.5, z + Math.sin(turn) * step * 0.6 + (random() - 0.5) * 0.45];
        return [px, heightAt(px, pz) + (step % 2 ? 0.09 : -0.02), pz];
      });
      const vine = new THREE.Mesh(tube(points, (s) => 0.085 * (1 - s * 0.85) * (1 + 0.2 * Math.sin(s * 40)), 7, 30), bark);
      vine.castShadow = true;
      vine.receiveShadow = true;
      group.add(vine);
    }
  });

  return group;
}

// The walls and floor of one open grave; the ground has to be left open over it
export function buildPit(x, z, halfWide, halfLong, deep) {
  const group = new THREE.Group();
  const earth = roughen(new THREE.MeshStandardMaterial({color: 0x3a2a18, roughness: 0.85, side: THREE.DoubleSide}), {freq: 2.6, bump: 0.11, crack: 0.55, stain: 0x1c140a, much: 0.85});
  const top = heightAt(x, z) + 0.12;
  const wall = (long, high) => dent(new THREE.PlaneGeometry(long, high, Math.ceil(long * 14), Math.ceil(high * 14)), 0.09, 3.2);
  for (const [dx, dz, turn, long] of [[0, -halfLong, 0, halfWide * 2], [0, halfLong, Math.PI, halfWide * 2], [-halfWide, 0, Math.PI / 2, halfLong * 2], [halfWide, 0, -Math.PI / 2, halfLong * 2]]) {
    const side = new THREE.Mesh(wall(long + 0.1, deep + 0.3), earth);
    side.position.set(x + dx, top - deep / 2 - 0.15, z + dz);
    side.rotation.y = turn;
    side.receiveShadow = true;
    group.add(side);
  }
  const floor = new THREE.Mesh(wall(halfWide * 2, halfLong * 2).rotateX(-Math.PI / 2), earth);
  floor.position.set(x, top - deep, z);
  group.add(floor);
  const lip = [];
  for (let number = 0; number < 90; number += 1) {
    const share = number / 90 * 4;
    const [px, pz] = share < 1 ? [mix(-halfWide, halfWide, share), -halfLong] : share < 2 ? [halfWide, mix(-halfLong, halfLong, share - 1)]
      : share < 3 ? [mix(halfWide, -halfWide, share - 2), halfLong] : [-halfWide, mix(halfLong, -halfLong, share - 3)];
    const size = 0.08 + noise3(number, 4, 2) * 0.2;
    lip.push(dent(new THREE.IcosahedronGeometry(size, 1), size * 0.4, 12).translate(x + px * 1.04, top - 0.08, z + pz * 1.04));
  }
  const heap = new THREE.Mesh(join(lip.map((part) => part)), earth);
  heap.castShadow = true;
  heap.receiveShadow = true;
  group.add(heap);
  group.lip = heap;
  for (let root = 0; root < 12; root += 1) {
    const half = root % 2 ? 1 : -1;
    const along = z + (noise3(root, 1, 7) - 0.5) * halfLong * 1.9;
    group.add(new THREE.Mesh(tube([[x + half * (halfWide + 0.02), top - 0.1, along], [x + half * (halfWide - 0.12), top - 0.45 - noise3(root, 2, 2) * 0.5, along + 0.2],
                                   [x + half * (halfWide - 0.05), top - 0.9 - noise3(root, 3, 3) * 0.6, along + 0.05]], (s) => 0.035 * (1 - s * 0.85), 6, 14), earth));
  }

  return group;
}

// The dragon's breath: a torn jet of ghost fire with a dark heart. `show(t, from, way, power)`
export function buildBreath() {
  const layer = (start, end, core) => {
    const shape = new THREE.CylinderGeometry(end, start, 1, 72, 60, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    return new THREE.Mesh(shape, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {now: {value: 0}, power: {value: 0}},
      vertexShader: `${GLSL_NOISE} uniform float now; varying vec3 side, look; varying float along, turn;
        void main() {
          along = position.z; turn = atan(position.y, position.x);
          float wild = nFbm(vec3(cos(turn) * 2.4, sin(turn) * 2.4, along * 6.0 - now * 8.0)) - 0.5;
          vec3 at = position; at.xy *= 1.0 + wild * 2.2 * smoothstep(0.02, 0.5, along);
          vec4 seen = modelViewMatrix * vec4(at, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `${GLSL_NOISE} uniform float now, power; varying vec3 side, look; varying float along, turn;
        void main() {
          float face = abs(dot(normalize(side + vec3(1e-5)), normalize(look)));
          vec3 p = vec3(cos(turn) * 5.0, sin(turn) * 5.0, along * 7.0 - now * 10.0);
          float run = nFbm(p) * 0.6 + nSoft(p * 2.6) * 0.4;
          float tongue = smoothstep(0.52, 0.6, run + (1.0 - along) * 0.2 - smoothstep(0.5, 1.0, along) * 0.2);
          vec3 colour = mix(vec3(0.0, 0.045, 0.035), vec3(0.04, 0.6, 0.24), smoothstep(0.56, 0.68, run));
          colour = mix(colour, vec3(0.75, 1.15, 0.8), smoothstep(0.68, 0.76, run) * (1.0 - along * 0.6));
          ${core ? "colour *= 0.16;" : ""}
          gl_FragColor = vec4(colour, tongue * power * smoothstep(0.0, 0.07, along) * (${core ? "0.92 * smoothstep(0.85, 0.3, along)" : "smoothstep(1.0, 0.75, along) * (0.35 + 0.65 * (1.0 - face * face * 0.7))"}));
        }`,
    }));
  };
  const parts = [layer(0.3, 2.7, false), layer(0.22, 1.7, true), layer(0.14, 1.2, false)];
  const group = new THREE.Group();
  parts.forEach((part, number) => {
    part.renderOrder = 4 + number;
    part.frustumCulled = false;
    group.add(part);
  });
  const ahead = new THREE.Vector3();
  group.show = (t, from, way, power) => {
    group.visible = power > 0.01;
    if (!group.visible) return;
    group.position.copy(from);
    group.lookAt(ahead.copy(from).add(way));
    parts.forEach((part, number) => {
      part.scale.set(1, 1, 20 * (number ? 0.85 : 1) * Math.min(1, power * 1.6));
      part.material.uniforms.now.value = t + number * 1.7;
      part.material.uniforms.power.value = Math.min(1, power);
    });
  };

  return group;
}
