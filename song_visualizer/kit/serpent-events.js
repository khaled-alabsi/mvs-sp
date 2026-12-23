// The parts only the extreme events of `serpent` need: the inside of a vein with its cells and the dark heart, the splinters of the burst
// glass skin, the mountain that breaks, and splashes.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {buildMarble, NOISE, venom} from "./serpent-glsl.js";

export const VEIN_LONG = 620;            // units from the fang to the heart
export const VEIN_AT = new THREE.Vector3(0, -2000, 0);          // far below the garden, where nothing else is

// The way through the vein: it swerves hard at each fork, left or right
export function veinSpot(d, into = new THREE.Vector3()) {
  let x = Math.sin(d * 0.031) * 7 + Math.sin(d * 0.011) * 9;
  for (let fork = 1; fork <= 6; fork += 1) x += (fork % 2 ? 1 : -1) * (fork % 3 === 0 ? -1 : 1) * 17 * smooth(fork * 82 - 8, fork * 82 + 34, d);
  const y = Math.sin(d * 0.023 + 1) * 8 + Math.sin(d * 0.052) * 3;

  return into.set(x, y, -d).add(VEIN_AT);
}

// A soft living tube along `pointAt(share)`, ribbed and lumpy, seen from inside
function buildVessel(pointAt, long, radius, rings, sides, material) {
  const position = [], coord = [], index = [];
  const here = new THREE.Vector3(), ahead = new THREE.Vector3(), across = new THREE.Vector3(), up = new THREE.Vector3();
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = ring / rings;
    pointAt(share, here);
    pointAt(share + 0.004, ahead);
    ahead.sub(here).normalize();
    across.crossVectors(ahead, up.set(0, 1, 0)).normalize();
    up.crossVectors(across, ahead);
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const d = share * long;
      const lump = 1 + 0.2 * Math.sin(angle * 3 + d * 0.21) * Math.sin(d * 0.13 + angle) + 0.12 * Math.sin(angle * 5 - d * 0.37) - 0.3 * Math.max(0, Math.sin(d * 0.36 + Math.sin(angle * 2) * 1.4)) ** 6;
      const wide = radius * lump * (long === VEIN_LONG ? 1 + 1.7 * smooth(VEIN_LONG - 75, VEIN_LONG - 5, d) : 1);          // the way opens into the heart's chamber
      position.push(here.x + (across.x * Math.cos(angle) + up.x * Math.sin(angle)) * wide, here.y + (across.y * Math.cos(angle) + up.y * Math.sin(angle)) * wide,
                    here.z + (across.z * Math.cos(angle) + up.z * Math.sin(angle)) * wide);
      coord.push(d, side / sides);
      if (ring < rings && side < sides) {
        const one = ring * (sides + 1) + side;
        index.push(one, one + sides + 1, one + 1, one + 1, one + sides + 1, one + sides + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aCoord", new THREE.Float32BufferAttribute(coord, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return mesh;
}

export function buildVeinWorld(random) {
  const group = new THREE.Group();
  const flesh = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, beats: venom.beats, here: {value: 0}, light: {value: 0}},
    side: THREE.DoubleSide,
    vertexShader: "attribute vec2 aCoord; varying vec2 vCoord; varying vec3 vN, vV; void main() { vCoord = aCoord; vN = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); vV = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform vec3 one, two; uniform float beats, here, light; varying vec2 vCoord; varying vec3 vN, vV;
      ${NOISE}
      void main() {
        float d = vCoord.x;
        float a = vCoord.y * 6.2832;
        vec3 at = vec3(d * 0.16, cos(a) * 2.6, sin(a) * 2.6);
        vec3 warp = at + vec3(noise3(at * 1.3), noise3(at * 1.3 + 7.0), noise3(at * 1.3 + 13.0)) * 1.4;
        float web = 1.0 - smoothstep(0.0, 0.045, abs(noise3(warp * 1.5) - 0.5));
        float fine = 1.0 - smoothstep(0.0, 0.05, abs(noise3(warp * 3.8) - 0.5));
        // the folds of the wall, dark in their grooves, and the fine muscle rings across it
        float fold = pow(max(0.0, sin(d * 0.36 + sin(a * 2.0) * 1.4)), 4.0);
        float ringed = 0.5 + 0.5 * sin(d * 2.3 + noise3(at * 2.0) * 4.0);
        float cloud = fbm3(warp * 1.1);
        // lit from the lens, so every fold has a light and a dark side
        vec3 n = normalize(vN);
        n *= sign(dot(n, vV) + 1e-4);
        float facing = abs(dot(n, normalize(vV)));
        float ring = exp(-6.0 * fract(d / 46.0 - beats));
        float far = length(vV);
        vec3 tint = mix(one, two, smoothstep(0.3, 0.7, noise3(vec3(d * 0.02, 1.0, 2.0))));
        float wet = pow(max(dot(n, normalize(normalize(vV) + vec3(0.4, 0.5, 0.3))), 0.0), 30.0) + pow(max(dot(n, normalize(vec3(-0.5, -0.3, 0.8))), 0.0), 50.0);
        vec3 colour = vec3(0.1, 0.02, 0.16) * (0.3 + cloud * 1.5) * pow(facing, 1.6) * 2.2;
        colour += tint * (web * 0.75 + fine * 0.2) * (0.25 + ring * 2.6) * (0.3 + facing);
        colour += vec3(0.0, 0.3, 0.42) * pow(1.0 - facing, 2.0) * (0.3 + ring);
        colour += vec3(0.7, 0.85, 1.0) * wet * (0.1 + cloud * 0.4) * ringed;
        colour *= (0.55 + 0.6 * ringed) * (1.0 - fold * 0.75);
        colour += tint * fold * (1.0 - smoothstep(0.0, 0.25, abs(fold - 0.45))) * (0.2 + ring);
        // where the way forks, the other vein's round mouth opens in the wall: dark, ringed with light, its own rings running away
        for (int k = 1; k <= 6; k++) {
          float fork = float(k);
          float swerve = (mod(fork, 2.0) > 0.5 ? 1.0 : -1.0) * (mod(fork, 3.0) < 0.5 ? -1.0 : 1.0);
          float side = swerve > 0.0 ? 0.5 : 0.0;
          float turn = abs(fract(vCoord.y - side + 0.5) - 0.5);
          float mouth = length(vec2((d - fork * 82.0 - 4.0) / 17.0, turn / 0.17));
          if (mouth < 1.5) {
            vec3 within = tint * (pow(max(0.0, sin(mouth * 17.0 - beats * 6.2832)), 6.0) * 0.55 * mouth) + vec3(0.01, 0.0, 0.03);
            colour = mix(within, colour, smoothstep(0.86, 1.02, mouth));
            colour += tint * exp(-pow((mouth - 1.04) * 9.0, 2.0)) * 0.55;
          }
        }
        colour *= 1.0 / (1.0 + far * far * 0.00022);
        colour += mix(vec3(0.02, 0.0, 0.05), tint * 0.18, ring) * (1.0 - 1.0 / (1.0 + far * far * 0.0001));
        colour += vec3(0.5, 0.36, 0.2) * light * smoothstep(${(VEIN_LONG - 150).toFixed(1)}, ${VEIN_LONG.toFixed(1)}, d);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  group.add(buildVessel((share, into) => veinSpot(share * VEIN_LONG, into), VEIN_LONG, 9.5, 420, 56, flesh));
  const start = new THREE.Vector3();
  // cells of light that drift in the stream: soft lumps, a clear skin with a burning grain inside
  const cellShape = new THREE.IcosahedronGeometry(0.85, 4);
  const cellMaterial = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, beats: venom.beats},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float beats; varying vec3 vN, vV, vAt; varying float vPick;
      void main() {
        vPick = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5);
        vec3 at = position * (1.0 + 0.22 * sin(position.x * 4.0 + beats * 3.0 + vPick * 20.0) * sin(position.y * 5.0 + beats * 2.0) + 0.12 * sin(position.z * 7.0 - beats * 4.0));
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(at, 1.0); vV = -seen.xyz; vN = normalMatrix * mat3(instanceMatrix) * normal; vAt = position;
        gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 one, two; uniform float beats; varying vec3 vN, vV, vAt; varying float vPick;
      ${NOISE}
      void main() {
        float facing = abs(dot(normalize(vN), normalize(vV)));
        vec3 tint = vPick < 0.4 ? vec3(0.05, 0.75, 0.9) : vPick < 0.75 ? one : two;
        float grain = smoothstep(0.55, 0.85, noise3(vAt * 3.5 + vPick * 30.0 + beats * 0.4));
        float core = pow(facing, 5.0);
        vec3 colour = tint * (pow(1.0 - facing, 2.5) * 1.1 + grain * facing * 0.9 + core * 0.35) + vec3(1.0) * core * core * 0.35;
        gl_FragColor = vec4(colour * (1.0 + exp(-5.0 * fract(beats)) * 0.7) / (1.0 + dot(vV, vV) * 0.0002), 1.0);
      }`,
  });
  const CELLS = 900;
  const cells = new THREE.InstancedMesh(cellShape, cellMaterial, CELLS);
  cells.frustumCulled = false;
  const cellList = Array.from({length: CELLS}, () => {
    const angle = random() * Math.PI * 2;
    return {d: random() * VEIN_LONG, angle, out: 2.6 + random() * 5.6, size: 0.4 + random() ** 2 * 1.4, spin: random() * 6, drift: 4 + random() * 22};
  });
  group.add(cells);
  // the heart: a great dark knot of muscle with burning seams and vessels that leave it
  const heart = new THREE.Group();
  const heartShape = new THREE.IcosahedronGeometry(13, 40);
  const heartMaterial = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, light: flesh.uniforms.light, pump: {value: 0}},
    vertexShader: `uniform float pump; varying vec3 vAt, vN, vV;
      ${NOISE}
      void main() {
        vec3 n = normalize(position);
        float lobes = 0.22 * sin(n.x * 2.4 + 1.0) * sin(n.y * 2.9) + 0.18 * max(0.0, n.y) - 0.35 * exp(-pow((n.x - n.y * 0.35) * 4.0, 2.0)) * step(0.0, n.z);
        float ridge = 0.12 * (1.0 - abs(noise3(n * 3.5) * 2.0 - 1.0));
        vec3 at = position * (1.0 + lobes + ridge - smoothstep(-0.2, -1.0, n.y) * 0.25 + pump * 0.14);
        at.x *= 1.0 - smoothstep(0.1, -1.0, n.y) * 0.5;
        vAt = n; vN = normalMatrix * normal;
        vec4 seen = modelViewMatrix * vec4(at, 1.0); vV = -seen.xyz; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 one, two; uniform float light, pump; varying vec3 vAt, vN, vV;
      ${NOISE}
      void main() {
        vec3 warp = vAt * 3.0 + vec3(noise3(vAt * 5.0), noise3(vAt * 5.0 + 4.0), noise3(vAt * 5.0 + 9.0));
        float seam = 1.0 - smoothstep(0.0, 0.05 + light * 0.1, abs(noise3(warp * 1.6) - 0.5));
        float fibre = noise3(vAt * vec3(22.0, 5.0, 22.0));
        float facing = abs(dot(normalize(vN), normalize(vV)));
        vec3 colour = vec3(0.03, 0.0, 0.035) * (0.4 + fibre * 1.6) + vec3(0.15, 0.6, 0.9) * pow(1.0 - facing, 2.6);
        colour += mix(one, two, smoothstep(-0.3, 0.3, vAt.y)) * seam * (0.6 + pump * 2.4);
        // it turns to light from its seams outward; the muscle between them stays dark, so it keeps its shape
        vec3 lit = vec3(1.0, 0.66, 0.26) * (seam * (0.5 + 0.7 * facing) + pow(1.0 - facing, 2.4) * 0.9) + vec3(0.3, 0.03, 0.12) * (0.2 + fibre * fibre * 1.5) * (0.3 + facing);
        colour = mix(colour, lit, light);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  heart.add(new THREE.Mesh(heartShape, heartMaterial));
  for (let number = 0; number < 9; number += 1) {
    const angle = number * 0.75 + random() * 0.4;
    const from = new THREE.Vector3(Math.cos(angle) * 7, 7 * Math.sin(angle * 1.7) + 3, Math.sin(angle) * 7 - 3);
    const way = from.clone().normalize();
    heart.add(buildVessel((share, into) => into.copy(from).addScaledVector(way, share * 40).add(start.set(0, Math.sin(share * 4 + number) * 5, -share * share * 14)), 46, 1.3 + random() * 1.6, 40, 16, flesh));
  }
  veinSpot(VEIN_LONG + 18, heart.position);
  group.add(heart);
  // the chamber round it: far walls of dim cloud with veins of light, never a black hole
  const chamber = new THREE.Mesh(new THREE.SphereGeometry(75, 48, 32), new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, beats: venom.beats},
    side: THREE.BackSide,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 one, two; uniform float beats; varying vec3 vAt;
      ${NOISE}
      void main() {
        vec3 at = normalize(vAt) * 4.0;
        float cloud = fbm3(at + fbm3(at * 1.7) * 1.5);
        float web = 1.0 - smoothstep(0.0, 0.05, abs(noise3(at * 2.0 + cloud * 2.0) - 0.5));
        float ring = exp(-4.0 * fract(beats - cloud * 2.0));
        vec3 colour = mix(vec3(0.02, 0.01, 0.09), vec3(0.16, 0.03, 0.24), cloud) + mix(one, two, smoothstep(0.35, 0.65, cloud)) * web * (0.1 + ring * 0.4);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  chamber.position.copy(heart.position);
  group.add(chamber);

  const part = new THREE.Object3D();
  const middle = new THREE.Vector3();
  group.show = (t, {light = 0, pump = 0, reached = 0} = {}) => {
    flesh.uniforms.light.value = light;
    heartMaterial.uniforms.pump.value = pump;
    heart.scale.setScalar(1 + light * 0.3);
    cellList.forEach((cell, number) => {
      const d = (cell.d + t * cell.drift) % VEIN_LONG;
      veinSpot(d, middle);
      part.position.set(middle.x + Math.cos(cell.angle + t * 0.4) * cell.out, middle.y + Math.sin(cell.angle + t * 0.4) * cell.out, middle.z);
      part.rotation.set(cell.spin + t * 1.3, cell.spin * 2 + t, 0);
      // the lens never goes into a cell: those close to its way are kept small
      // and the heart's chamber is left clear
      part.scale.setScalar(cell.size * smooth(3, 14, Math.abs(d - reached) + Math.max(0, cell.out - 3.6) * 6) * smooth(VEIN_LONG - 25, VEIN_LONG - 90, d));
      part.scale.z *= 1.5;
      part.updateMatrix();
      cells.setMatrixAt(number, part.matrix);
    });
    cells.instanceMatrix.needsUpdate = true;
  };

  return group;
}

// Splinters of the burst skin. Each leaves its place on the body as the wave of light passes it, and flies, turns and falls by a formula.
// `place(list)` sets where they start: [{spot, out, at}]; `show(t)`
export function buildShards(random, count = 2600) {
  const shape = new THREE.TetrahedronGeometry(0.62).scale(0.55, 1.35, 0.12);
  const glass = new THREE.MeshPhysicalMaterial({color: 0x18222c, metalness: 0.8, roughness: 0.06, clearcoat: 1, flatShading: true, emissive: 0x120a24, side: THREE.DoubleSide});
  const mesh = new THREE.InstancedMesh(shape, glass, count);
  mesh.frustumCulled = false;
  // their broken edges catch the light under them
  const rim = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({color: new THREE.Color(0.7, 0.9, 1.6), wireframe: true, transparent: true, opacity: 0.7}), count);
  rim.frustumCulled = false;
  rim.instanceMatrix = mesh.instanceMatrix;
  mesh.add(rim);
  const seedList = Array.from({length: count}, () => [random(), random(), random(), random()]);
  let startList = [];
  const part = new THREE.Object3D();
  mesh.place = (list) => { startList = list; };
  mesh.count_ = count;
  mesh.show = (t) => {
    for (let number = 0; number < count; number += 1) {
      const start = startList[number];
      const age = start ? t - start.at : -1;
      if (age < 0 || age > 5) {
        part.scale.setScalar(0);
      } else {
        const [a, b, c, d] = seedList[number];
        const speed = 10 + a * 26;
        const gone = (1 - Math.exp(-age * 1.3)) / 1.3;
        part.position.copy(start.spot).addScaledVector(start.out, speed * gone);
        part.position.x += (b - 0.5) * 14 * gone;
        part.position.y += (c * 12) * gone - age * age * 2.4;
        part.position.z += (d - 0.5) * 14 * gone;
        part.rotation.set(age * (b - 0.5) * 9 + c * 6, age * (c - 0.5) * 9 + d * 6, age * (d - 0.5) * 7);
        part.scale.setScalar((0.35 + d ** 2 * 1.5) * smooth(5, 3.4, age) * smooth(0, 0.08, age));
      }
      part.updateMatrix();
      mesh.setMatrixAt(number, part.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}

export const MOUNTAIN_HIGH = 66;
// How wide the mountain is at the height `y`
export const mountainWide = (y) => 4.5 + 17 * clamp(1 - y / MOUNTAIN_HIGH) ** 1.25;

// A rough rock peak made of many stones that lie so close that they are one; `show(t, broken)` throws them apart `broken` seconds after it broke
export function buildMountain(random) {
  const count = 230;
  const stone = new THREE.IcosahedronGeometry(1, 2);
  const spots = stone.attributes.position;
  const at = new THREE.Vector3();
  for (let number = 0; number < spots.count; number += 1) {
    at.fromBufferAttribute(spots, number);
    const rough = 1 + 0.28 * Math.sin(at.x * 4.1 + at.y * 2.3) * Math.sin(at.z * 3.7 + at.x) + 0.16 * Math.sin(at.y * 7.3 + at.z * 5.1);
    at.multiplyScalar(rough);
    spots.setXYZ(number, at.x, at.y, at.z);
  }
  stone.computeVertexNormals();
  const rock = buildMarble({colour: 0x7a7280, roughness: 0.85, lines: 0.3});          // mostly bare rock, in every part of the song
  const mesh = new THREE.InstancedMesh(stone, rock, count);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const stoneList = Array.from({length: count}, (_, number) => {
    const core = number < 40;
    const y = core ? (number / 40) * (MOUNTAIN_HIGH - 4) : ((number - 40) / (count - 40)) ** 1.15 * MOUNTAIN_HIGH;
    const angle = number * 2.399;
    const wide = mountainWide(y);
    const size = core ? wide * 0.72 : Math.max(1.6, wide * (0.24 + random() * 0.16));
    const out = core ? 0 : wide - size * 0.75;
    return {spot: new THREE.Vector3(Math.cos(angle) * out, y, Math.sin(angle) * out), angle, size, tall: 0.8 + random() * 0.9, turn: [random() * 6, random() * 6, random() * 6],
            speed: 12 + random() * 34, up: random() * 30, spin: random() - 0.5};
  });
  const part = new THREE.Object3D();
  mesh.show = (broken) => {
    stoneList.forEach((one, number) => {
      part.position.copy(one.spot);
      const age = Math.max(0, broken - (1 - one.spot.y / MOUNTAIN_HIGH) * 0.25);
      const gone = (1 - Math.exp(-age * 0.9)) / 0.9;
      part.position.x += Math.cos(one.angle) * one.speed * gone;
      part.position.z += Math.sin(one.angle) * one.speed * gone;
      part.position.y += one.up * gone - age * age * 4;
      part.rotation.set(one.turn[0] + age * one.spin * 4, one.turn[1] + age * one.spin * 3, one.turn[2]);
      part.scale.set(one.size, one.size * one.tall, one.size).multiplyScalar(1 - smooth(0.2, 2.5, age) * 0.35);
      part.updateMatrix();
      mesh.setMatrixAt(number, part.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}
