// What happens round the houses: chimney flames, steam and dust, falling bricks, the lines and bridges that join them,
// the two voice lamps, the cinema's letters, and the guests.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildCollector} from "./runtown-house.js";
import {clamp, mix, smooth} from "./song.js";

const {PI, sin, cos, exp, abs, floor, max, min, sqrt} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// A pool of copies filled anew for every picture
function buildPool(geometry, material, most, {hasColour = false} = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const colour = new THREE.Color();
  if (hasColour) mesh.setColorAt(0, colour);
  mesh.count = 0;
  return {
    mesh,
    clear() { mesh.count = 0; },
    add(position, {scale = [1, 1, 1], turn, quaternion, tint} = {}) {
      if (mesh.count >= most) return;
      dummy.position.copy(position);
      dummy.scale.set(...scale);
      if (quaternion) dummy.quaternion.copy(quaternion);
      else dummy.rotation.set(...(turn ?? [0, 0, 0]));
      dummy.updateMatrix();
      if (tint !== undefined) mesh.setColorAt(mesh.count, colour.set(tint));
      mesh.setMatrixAt(mesh.count++, dummy.matrix);
    },
    finish() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

// A flame of light: torn at its edges, white at its root. Its height is its band
export function buildFlames(shared) {
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: {now: shared.now}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float now; varying vec2 vUv; varying float vSeed;
      void main() {
        vUv = uv;
        vec3 foot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        vSeed = fract(float(gl_InstanceID) * 0.618);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 world = foot + right * position.x * size.x + vec3(0.0, position.y * size.y, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: `uniform float now; varying vec2 vUv; varying float vSeed;
      float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = vec2(vUv.x - 0.5, vUv.y);
        float wave = grain(vec2(p.x * 4.0 + vSeed * 20.0, p.y * 3.0 - now * 5.0));
        p.x += (wave - 0.5) * 0.55 * p.y + sin(p.y * 7.0 - now * 9.0 + vSeed * 30.0) * 0.09 * p.y;
        float body = 1.0 - smoothstep(0.0, 0.47 * (1.0 - p.y * 0.7) * smoothstep(-0.02, 0.2, p.y) + 0.001, abs(p.x));
        // the upper part breaks into separate tongues and scraps with sky between them
        float eaten = grain(vec2(p.x * 9.0 + vSeed * 9.0, p.y * 6.0 - now * 9.0)) * 0.65 + grain(vec2(p.x * 22.0, p.y * 15.0 - now * 16.0)) * 0.35;
        float torn = smoothstep(0.02, 0.16, body * (1.3 - p.y) - eaten * (0.25 + p.y * 1.25) + 0.12);
        vec3 colour = mix(vec3(0.72, 0.1, 0.01), vec3(1.0, 0.46, 0.05), smoothstep(0.0, 0.6, body * (1.0 - p.y * 0.7)));
        colour = mix(colour, vec3(1.0, 0.82, 0.45), smoothstep(0.55, 0.9, body * (1.0 - p.y)));
        gl_FragColor = vec4(colour * torn * (1.05 - p.y * 0.45), 1.0);
      }`,
  });
  return buildPool(geometry, material, 160);
}

// Soft lit puffs: steam, smoke and dust. Seen as round bodies with a light side, never as flat discs
export function buildPuffs(shared, most) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute("aFade", new THREE.InstancedBufferAttribute(new Float32Array(most), 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {lit: shared.puffLit, dark: shared.puffDark}, transparent: true, depthWrite: false,
    vertexShader: `attribute float aFade; varying vec2 vUv; varying float vFade, vSeed;
      void main() {
        vUv = uv; vFade = aFade; vSeed = float(gl_InstanceID);
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        seen.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 lit, dark; varying vec2 vUv; varying float vFade, vSeed;
      float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = vUv - 0.5;
        float lumpy = grain(vUv * 4.0 + vSeed * 7.3) * 0.65 + grain(vUv * 9.0 + vSeed) * 0.35;
        float shape = smoothstep(0.5, 0.12, length(p) + (lumpy - 0.5) * 0.3);
        vec3 colour = mix(dark, lit, clamp(0.5 + p.y * 1.2 - p.x * 0.7 + (lumpy - 0.5) * 0.9, 0.0, 1.0));
        gl_FragColor = vec4(colour, shape * vFade);
      }`,
  });
  const pool = buildPool(geometry, material, most);
  const fadeList = geometry.attributes.aFade;
  const plainAdd = pool.add;
  pool.addPuff = (position, size, fade) => {
    if (pool.mesh.count >= most || fade <= 0.01) return;
    fadeList.array[pool.mesh.count] = fade;
    plainAdd(position, {scale: [size, size, size]});
  };
  const plainFinish = pool.finish;
  pool.finish = () => { plainFinish(); fadeList.needsUpdate = true; };
  return pool;
}

export function buildBricks() {
  return buildPool(new THREE.BoxGeometry(0.5, 0.24, 0.26), new THREE.MeshStandardMaterial({roughness: 0.95}), 900, {hasColour: true});
}

// Bricks or slates thrown from `from` at second `start`: they fly, land on the earth and stay there
export function throwBricks(pool, t, start, from, count, seed, ground, {speed = 3, up = 2, tint = 0x8e4a35, size = 1} = {}) {
  const age = t - start;
  if (age < 0) return;
  for (let index = 0; index < count; index += 1) {
    const [a, b, c] = [0.618, 0.414, 0.732].map((step) => ((index + 1) * step + seed * 0.317) % 1);
    const way = a * PI * 2;
    const out = speed * (0.3 + b);
    const rise = up * (0.3 + c);
    const earth = ground(from.x, from.z) + 0.14;
    const landing = (rise + sqrt(rise * rise + 2 * 14 * max(0, from.y + b - earth))) / 14;
    const flown = min(age, landing);
    const x = from.x + cos(way) * out * flown + (a - 0.5) * 2;
    const z = from.z + sin(way) * out * flown + (c - 0.5) * 2;
    const y = age < landing ? from.y + b + rise * flown - 7 * flown * flown : ground(x, z) + 0.13;
    pool.add(V(x, y, z), {scale: [size, size, size], turn: age < landing ? [age * (3 + b * 6), way, age * (2 + c * 5)] : [0, way * 3, 0], tint});
  }
}

// Washing lines, gutters and plank bridges between two houses that have hooked into each other
export function buildLinks(materialDict) {
  const rod = new THREE.CylinderGeometry(0.5, 0.5, 1, 6).rotateX(PI / 2);
  const rope = buildPool(rod, new THREE.MeshStandardMaterial({color: 0x2c2420, roughness: 1}), 1400);
  const gutter = buildPool(rod.clone(), materialDict.copper, 500);
  const plank = buildPool(new THREE.BoxGeometry(1, 1, 1), materialDict.timber, 700);
  const clothGeometry = new THREE.PlaneGeometry(1, 1, 6, 5).translate(0, -0.5, 0);
  const cloth = buildPool(clothGeometry, new THREE.MeshStandardMaterial({roughness: 1, side: THREE.DoubleSide}), 260, {hasColour: true});
  cloth.mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = cloth.wind;
    shader.vertexShader = `uniform float wind;\n${shader.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>
       float hang = -position.y;
       transformed.z += sin(position.x * 7.0 + wind * 5.0 + float(gl_InstanceID)) * 0.16 * hang + sin(position.x * 13.0) * 0.05;`)}`;
  };
  cloth.wind = {value: 0};
  const group = new THREE.Group();
  group.add(rope.mesh, gutter.mesh, plank.mesh, cloth.mesh);
  const dummy = new THREE.Object3D();
  const stretch = (pool, from, to, wide, tall = wide) => {
    dummy.position.copy(from).lerp(to, 0.5);
    dummy.lookAt(to);
    pool.add(dummy.position.clone(), {scale: [wide, tall, from.distanceTo(to) + 0.02], quaternion: dummy.quaternion});
  };
  const hang = (from, to, sag, share) => from.clone().lerp(to, share).add(V(0, -sag * 4 * share * (1 - share), 0));
  const tints = [0xd9d4c8, 0x9c3b34, 0x3b5c8c, 0xbf8f3a, 0xe7e0d0, 0x4f7a58];

  return {
    group,
    clear() { [rope, gutter, plank, cloth].forEach((pool) => pool.clear()); },
    finish(t) {
      [rope, gutter, plank, cloth].forEach((pool) => pool.finish());
      cloth.wind.value = t;
    },
    // a sagging washing line with clothes on it; `seed` says which colours
    washing(from, to, seed, sway) {
      const sag = 0.5 + from.distanceTo(to) * 0.04;
      for (let step = 0; step < 8; step += 1) stretch(rope, hang(from, to, sag, step / 8), hang(from, to, sag, (step + 1) / 8), 0.035);
      for (let piece = 0; piece < 3; piece += 1) {
        const at = hang(from, to, sag, 0.22 + piece * 0.28);
        const way = to.clone().sub(from);
        cloth.add(at, {scale: [0.55 + ((seed + piece) % 3) * 0.14, 0.6 + ((seed * 3 + piece) % 4) * 0.16, 1],
                       turn: [sway * 0.5, Math.atan2(-way.z, way.x), 0], tint: tints[(seed + piece * 2) % tints.length]});
      }
    },
    bridge(from, to) {
      const sag = 0.25 + from.distanceTo(to) * 0.03;
      const side = V(to.z - from.z, 0, from.x - to.x).normalize().multiplyScalar(0.5);
      for (let step = 0; step < 9; step += 1) {
        const [one, two] = [hang(from, to, sag, step / 9), hang(from, to, sag, (step + 0.86) / 9)];
        stretch(plank, one, two, 1.1, 0.12);
        for (const way of [-1, 1]) {
          const rail = side.clone().multiplyScalar(way);
          stretch(rope, one.clone().add(rail).add(V(0, 0.8, 0)), two.clone().add(rail).add(V(0, 0.8, 0)), 0.06);
          if (step % 2 === 0) stretch(rope, one.clone().add(rail), one.clone().add(rail).add(V(0, 0.8, 0)), 0.07);
        }
      }
    },
    pipe(from, to) {
      const middle = from.clone().lerp(to, 0.5).add(V(0, -0.35, 0));
      stretch(gutter, from, middle, 0.3);
      stretch(gutter, middle, to, 0.3);
      stretch(gutter, middle.clone().add(V(-0.12, 0, 0)), middle.clone().add(V(0.12, 0, 0)), 0.46);
    },
  };
}

// A soft round shine, for lamps
export function buildGlows(most) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying vec3 vColour;
      void main() {
        vUv = uv; vColour = instanceColor;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        seen.xy += position.xy * length(instanceMatrix[0].xyz);
        seen.z += 0.8;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vColour;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        gl_FragColor = vec4(vColour * (exp(-r * r * 26.0) * 1.6 + pow(max(0.0, 1.0 - r), 3.0) * 0.35), 1.0);
      }`,
  });
  return buildPool(new THREE.PlaneGeometry(1, 1), material, most, {hasColour: true});
}

// The cinema's lit letters, on a board with a row of bulbs round it
export function buildCinemaSign(materialDict) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const paint = canvas.getContext("2d");
  paint.fillStyle = "#160d10";
  paint.fillRect(0, 0, 1024, 256);
  paint.font = "bold 176px Georgia";
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.lineWidth = 14;
  paint.strokeStyle = "#7a2410";
  paint.strokeText("PJ ABSI", 512, 136);
  paint.fillStyle = "#ffd596";
  paint.fillText("PJ ABSI", 512, 136);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshBasicMaterial({map: texture}));
  face.position.z = 0.09;
  const parts = buildCollector(materialDict);
  parts.box("timber", 4.9, 1.45, 0.14, 0, 0, 0);
  for (const x of [-1.7, 1.7]) parts.box("iron", 0.1, 1.2, 0.1, x, -1.1, 0);
  group.add(parts.finish(), face);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 5), new THREE.MeshBasicMaterial({color: 0xffffff}), 36);
  const dummy = new THREE.Object3D();
  const colour = new THREE.Color();
  for (let index = 0; index < 36; index += 1) {
    const along = index < 15 ? [index / 14 * 4.7 - 2.35, 0.67] : index < 18 ? [2.4, 0.67 - (index - 14) * 0.335] : index < 33 ? [2.35 - (index - 18) / 14 * 4.7, -0.67] : [-2.4, -0.67 + (index - 32) * 0.335];
    dummy.position.set(along[0], along[1], 0.12);
    dummy.updateMatrix();
    bulbs.setMatrixAt(index, dummy.matrix);
    bulbs.setColorAt(index, colour.set(0xffcc77));
  }
  group.add(bulbs);
  group.userData.run = (beat) => {
    for (let index = 0; index < 36; index += 1) bulbs.setColorAt(index, colour.set((index + floor(beat * 2)) % 3 ? 0x6a3a18 : 0xffe0a0));
    bulbs.instanceColor.needsUpdate = true;
  };
  return group;
}

// Crows, each on its own way: wings of single feathers that bend at the wrist, a fanned tail, beats and glides
export function buildCrows() {
  const material = new THREE.MeshStandardMaterial({color: 0x10121c, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide});
  const sheen = new THREE.MeshStandardMaterial({color: 0x222a44, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide});
  // one feather: from its root it points back and out by `turn`, rounded at the tip
  const feather = (x, z, long, wide, turn, lift = 0) => new THREE.CircleGeometry(0.5, 9).scale(long, wide, 1).translate(long / 2, 0, 0)
    .rotateX(-PI / 2).rotateY(PI - turn).translate(x, lift, z);
  const inner = mergeGeometries(Array.from({length: 9}, (_, index) => feather(0.02, 0.05 + index * 0.092, 0.56 + index * 0.012, 0.15, index * 0.03, -index * 0.001)));
  const coverts = mergeGeometries(Array.from({length: 8}, (_, index) => feather(0.13, 0.07 + index * 0.096, 0.34, 0.15, 0.1 + index * 0.03, 0.022)));
  const primaries = mergeGeometries(Array.from({length: 8}, (_, index) => feather(0.12 - index * 0.025, 0.02 + index * 0.03, 0.62 + sin((index / 7) * PI * 0.8) * 0.4,
                                                                                  0.085, 1.45 - index * 0.19, -index * 0.002)));
  const tail = mergeGeometries(Array.from({length: 7}, (_, index) => feather(-0.3, (index - 3) * 0.025, 0.62 - abs(index - 3) * 0.04, 0.12, (index - 3) * 0.13, -0.01)));
  const body = mergeGeometries([new THREE.SphereGeometry(0.19, 14, 10).scale(2.2, 0.9, 0.95), new THREE.SphereGeometry(0.135, 12, 9).translate(0.45, 0.08, 0),
                                new THREE.ConeGeometry(0.055, 0.28, 8).rotateZ(-PI / 2 - 0.12).translate(0.68, 0.06, 0)]);
  const group = new THREE.Group();
  const birdList = Array.from({length: 5}, () => {
    const bird = new THREE.Group();
    bird.add(new THREE.Mesh(body, sheen), new THREE.Mesh(tail, material));
    const wingList = [1, -1].map((side) => {
      const shoulder = new THREE.Group();
      const wrist = new THREE.Group();
      shoulder.scale.z = side;
      shoulder.position.set(0.08, 0.05, side * 0.12);
      wrist.position.z = 0.82;
      wrist.add(new THREE.Mesh(primaries, material));
      shoulder.add(new THREE.Mesh(inner, material), new THREE.Mesh(coverts, sheen), wrist);
      bird.add(shoulder);
      return [shoulder, wrist, side];
    });
    group.add(bird);
    return {bird, wingList};
  });
  // they are driven up from `from` at second `start`, each another way
  const show = (t, start, from, size = 1) => {
    group.visible = t >= start && t < start + 9;
    if (!group.visible) return;
    const age = t - start;
    birdList.forEach(({bird, wingList}, index) => {
      const [a, b] = [(index * 0.618) % 1, (index * 0.414) % 1];
      const way = index * 1.3 + 0.4;
      const speed = 3 + a * 2.5;
      const [vx, vz] = [cos(way) * speed, sin(way) * speed * 0.6];
      bird.position.set(from.x + (index - 2) * 4.5 + vx * age, from.y + (index % 3) * 2.2 + age * (0.7 + b * 1.2) - exp(-age * 2) * 2, from.z + (b - 0.5) * 8 + vz * age);
      // the head leads the way the bird moves
      bird.rotation.set(0, Math.atan2(-vz, vx), 0.16);
      bird.scale.setScalar(size * (1 + b * 0.35));
      const glide = smooth(0.2, 0.7, sin(age * (1.3 + a) + index * 2));
      const phase = age * (8 + a * 3) + index * 1.9;
      for (const [shoulder, wrist, side] of wingList) {
        shoulder.rotation.x = -side * mix(sin(phase) * 0.8, 0.22, glide);
        wrist.rotation.x = -mix(sin(phase - 1.2) * 0.75, 0.05, glide);
      }
    });
  };
  return {group, show};
}

// A bicycle that hangs from a line, and a piano that floats beside the town in its leap
export function buildOddments(materialDict) {
  const bike = buildCollector(materialDict);
  for (const x of [-0.75, 0.75]) {
    bike.add("iron", new THREE.TorusGeometry(0.55, 0.055, 6, 24), {at: [x, 0, 0]});
    for (let spoke = 0; spoke < 7; spoke += 1) bike.box("iron", 0.015, 1.08, 0.015, x, 0, 0, [0, 0, spoke * PI / 7]);
  }
  for (const [x, y, long, turn] of [[-0.38, 0.22, 0.9, -1.05], [0.05, 0.28, 0.85, 0.55], [0.1, 0.56, 0.85, 1.5], [-0.38, 0, 0.75, PI / 2], [0.64, 0.3, 0.75, 0.33]]) {
    bike.add("copper", new THREE.CylinderGeometry(0.045, 0.045, long, 6), {at: [x, y, 0], turn: [0, 0, turn]});
  }
  bike.box("timber", 0.34, 0.09, 0.14, -0.36, 0.66, 0);
  bike.add("iron", new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), {at: [0.5, 0.74, 0], turn: [PI / 2, 0, 0]});

  const piano = buildCollector(materialDict);
  piano.box("brickDark", 2.6, 1.5, 0.8, 0, 0.9, 0);
  piano.box("timber", 2.75, 0.12, 0.95, 0, 1.72, 0);
  piano.box("timber", 2.6, 0.16, 0.5, 0, 0.8, 0.55);
  for (let key = 0; key < 22; key += 1) piano.box("clothWhite", 0.1, 0.05, 0.34, -1.16 + key * 0.11, 0.91, 0.6);
  for (let key = 0; key < 21; key += 1) if (![2, 6].includes(key % 7)) piano.box("iron", 0.06, 0.07, 0.2, -1.105 + key * 0.11, 0.95, 0.53);
  for (const x of [-1.2, 1.2]) piano.box("timber", 0.16, 0.8, 0.16, x, 0.4, 0.68);
  piano.box("clothWhite", 0.7, 0.5, 0.03, 0.2, 1.5, 0.43, [-0.2, 0, 0.1]);

  return {bike: bike.finish(), piano: piano.finish()};
}

// A cat in outline, walking along a ridge: high tail, bent legs
export function buildCat() {
  const material = new THREE.MeshStandardMaterial({color: 0x17131a, roughness: 0.8});
  const group = new THREE.Group();
  const blob = (x, y, z, sx, sy, sz) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    group.add(mesh);
    return mesh;
  };
  blob(-0.34, 0.62, 0, 0.34, 0.27, 0.22);
  blob(0.1, 0.63, 0, 0.45, 0.22, 0.19);
  blob(0.44, 0.67, 0, 0.26, 0.24, 0.18);
  blob(0.74, 0.9, 0, 0.21, 0.19, 0.19);
  blob(0.89, 0.85, 0, 0.1, 0.08, 0.1);
  for (const z of [-0.1, 0.1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.19, 4), material);
    ear.position.set(0.72, 1.11, z);
    group.add(ear);
  }
  const legList = [[0.45, 0.11], [0.45, -0.11], [-0.38, 0.13], [-0.38, -0.13]].map(([x, z]) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.55, z);
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.045, 0.34, 6).translate(0, -0.17, 0), material);
    const low = new THREE.Group();
    low.position.y = -0.32;
    low.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.26, 6).translate(0, -0.13, 0), material),
            new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6).scale(1.4, 0.8, 1).translate(0.03, -0.24, 0), material));
    hip.add(bone, low);
    group.add(hip);
    return [hip, low];
  });
  const tail = new THREE.Group();
  tail.position.set(-0.6, 0.72, 0);
  const tailList = [];
  let parent = tail;
  for (let part = 0; part < 7; part += 1) {
    const link = new THREE.Group();
    link.position.y = part ? 0.15 : 0;
    link.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05 - part * 0.004, 0.055 - part * 0.004, 0.18, 6).translate(0, 0.08, 0), material));
    parent.add(link);
    parent = link;
    tailList.push(link);
  }
  group.add(tail);
  group.userData.walk = (t) => {
    legList.forEach(([hip, low], index) => {
      const phase = t * 5 + [0, PI, PI * 1.5, PI * 0.5][index];
      hip.rotation.z = sin(phase) * 0.4;
      low.rotation.z = -max(0, cos(phase)) * 0.8;
    });
    tailList.forEach((link, index) => { link.rotation.z = index ? -0.16 + sin(t * 2.2 - index * 0.5) * 0.14 : 0.75; });
  };
  return group;
}
