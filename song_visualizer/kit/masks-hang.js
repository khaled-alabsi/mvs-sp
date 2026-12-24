// Many masks at once on their wires, the way each one turns, the iron of the stage machine, and the two equalizers: a wall
// of small masks that turn from their dark side to their white one, and the gaps of light under the curtain.
import * as THREE from "three";
import {buildMaskGeometry, FORMS, hangPoint, hash} from "./masks-shape.js";
import {clamp, smooth} from "./song.js";

// the pairs of form and material that hang in the house
export const PAIRS = [["oval", "lacquer"], ["long", "wood"], ["moon", "porcelain"], ["beak", "copper"], ["horns", "glass"], ["planes", "gold"], ["five", "felt"],
  ["oval", "paper"], ["long", "lacquer"], ["moon", "gold"], ["beak", "wood"], ["five", "porcelain"], ["planes", "copper"], ["oval", "wood"]];
export const NOTCH = Math.PI / 8;

const cache = new Map();
export function maskGeometry(form, grade) {
  const key = `${form}:${grade}`;
  if (!cache.has(key)) cache.set(key, buildMaskGeometry(form, grade));
  return cache.get(key);
}
export const buildMask = (looks, form, look, grade = "mid") => {
  const mesh = new THREE.Mesh(maskGeometry(form, grade), looks.materials[look]);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.rotation.order = "YXZ";
  return mesh;
};

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
// how a mask at a place is turned now: all by the same notch, and in a silence all to the eye
export function facing(ctx, x, y, z, own = 0) {
  let yaw = ctx.angle + own, pitch = 0;
  if (ctx.still > 0) {
    const want = Math.atan2(ctx.eye.x - x, ctx.eye.z - z);
    yaw += wrap(want - yaw) * ctx.still;
    pitch = -Math.atan2(ctx.eye.y - y, Math.hypot(ctx.eye.x - x, ctx.eye.z - z)) * ctx.still;
  }
  return [yaw, pitch];
}
// a mask that does not turn with the others, except to stare
export const held = (ctx, x, y, z, yaw) => facing(ctx, x, y, z, yaw - ctx.angle);

const spot = new THREE.Object3D();
spot.rotation.order = "YXZ";

// a flock: `begin`, then `put` for every mask of this moment, then `end`
export function buildFlock(looks, most, {grade = "low", pairs = PAIRS, wires = 0, shadows = false} = {}) {
  const group = new THREE.Group();
  const meshes = pairs.map(([form, look]) => {
    const mesh = new THREE.InstancedMesh(maskGeometry(form, grade), looks.materials[look], Math.ceil(most));
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = shadows;
    group.add(mesh);
    return mesh;
  });
  const tops = pairs.map(([form]) => [hangPoint(FORMS[form]), FORMS[form].high(0, hangPoint(FORMS[form]) - 0.04) - 0.05]);
  const threads = wires ? new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0),
    new THREE.MeshStandardMaterial({color: 0x9a96a0, metalness: 0.8, roughness: 0.35}), wires) : null;
  if (threads) { threads.frustumCulled = false; group.add(threads); }
  const counts = new Array(pairs.length).fill(0);
  let wired = 0, nearest = 99;
  return {
    group,
    begin() { counts.fill(0); wired = 0; nearest = 99; },
    put(kind, x, y, z, yaw, pitch, roll, size, {wire = 0, eye = null} = {}) {
      const k = kind % pairs.length;
      if (counts[k] >= meshes[k].instanceMatrix.count) return;
      spot.position.set(x, y, z);
      spot.rotation.set(pitch, yaw, roll);
      spot.scale.setScalar(size);
      spot.updateMatrix();
      meshes[k].setMatrixAt(counts[k]++, spot.matrix);
      if (eye) nearest = Math.min(nearest, Math.hypot(eye.x - x, eye.y - y, eye.z - z) / size);
      if (wire && threads && wired < wires) {
        const [high, deep] = tops[k];
        spot.position.set(x + Math.sin(yaw) * deep * size, y + high * size, z + Math.cos(yaw) * deep * size);
        spot.rotation.set(0, 0, 0);
        spot.scale.set(0.006 * size + 0.004, wire, 0.006 * size + 0.004);
        spot.updateMatrix();
        threads.setMatrixAt(wired++, spot.matrix);
      }
    },
    end() {
      meshes.forEach((mesh, k) => { mesh.count = counts[k]; mesh.instanceMatrix.needsUpdate = true; });
      if (threads) { threads.count = wired; threads.instanceMatrix.needsUpdate = true; }
    },
    nearest: () => nearest,
  };
}

export const iron = () => new THREE.MeshStandardMaterial({color: 0x4a4650, metalness: 0.75, roughness: 0.42});

// a wheel of black iron with seven bent spokes, so no four of them ever make a cross
export function buildWheel(radius, material) {
  const group = new THREE.Group(), turns = new THREE.Group();
  const add = (geometry) => { const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; turns.add(mesh); return mesh; };
  add(new THREE.TorusGeometry(radius, radius * 0.07, 12, 90));
  add(new THREE.TorusGeometry(radius * 0.9, radius * 0.022, 8, 90));
  add(new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, radius * 0.22, 24).rotateX(Math.PI / 2));
  add(new THREE.TorusGeometry(radius * 0.22, radius * 0.035, 8, 32)).position.z = radius * 0.09;
  for (let n = 0; n < 7; n += 1) {
    const a = n / 7 * Math.PI * 2;
    const points = [0.14, 0.42, 0.7, 0.97].map((r, k) => { const bend = a + [0, 0.3, 0.36, 0.2][k]; return new THREE.Vector3(Math.cos(bend) * r * radius, Math.sin(bend) * r * radius, 0); });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 18, radius * 0.038, 8));
  }
  for (let n = 0; n < 42; n += 1) {
    const a = n / 42 * Math.PI * 2;
    add(new THREE.BoxGeometry(radius * 0.09, radius * 0.05, radius * 0.09)).position.set(Math.cos(a) * radius * 1.09, Math.sin(a) * radius * 1.09, 0);
    turns.children.at(-1).rotation.z = a;
  }
  group.add(turns);
  group.userData.turns = turns;
  return group;
}

// a counterweight: cast iron discs on a rope
export function buildWeight(material, rope) {
  const group = new THREE.Group();
  for (let n = 0; n < 6; n += 1) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62 - (n % 2) * 0.05, 0.62, 0.24, 24), material);
    disc.position.y = n * 0.27;
    disc.castShadow = true;
    group.add(disc);
  }
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 40, 6), rope);
  cord.position.y = 21.4;
  group.add(cord);
  return group;
}

// a curtain of red velvet: deep soft folds; its lower hem stands at y = 0 of its own frame
export function curtainGeometry(wide, high, folds, phase = 0) {
  const geometry = new THREE.PlaneGeometry(wide, high, Math.max(8, Math.round(folds * 10)), 10).translate(0, high / 2, 0);
  const spot = geometry.attributes.position;
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n) / wide + 0.5, y = spot.getY(n) / high;
    spot.setZ(n, Math.sin(x * folds * Math.PI * 2 + phase) * 0.16 * (1.2 - y * 0.4) + Math.sin(x * folds * Math.PI * 5 + phase * 2 + y * 3) * 0.035);
  }
  geometry.computeVertexNormals();
  return geometry;
}
export const velvet = () => new THREE.MeshPhysicalMaterial({color: 0x6e0a18, roughness: 0.82, sheen: 1, sheenColor: new THREE.Color(0xff3a50), sheenRoughness: 0.4, side: THREE.DoubleSide});

const COLUMNS = 64, ROWS = 13, GAPS = 32, STEP_X = 0.52, STEP_Y = 0.66;

// the backdrop of every room: the gaps of light under the curtain below, the wall of 64 columns of masks above
export function buildBackdrop(looks, song) {
  const group = new THREE.Group();
  const wide = COLUMNS * STEP_X;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(wide + 1.6, ROWS * STEP_Y + 0.8), new THREE.MeshStandardMaterial({color: 0x34202a, roughness: 0.8, map: looks.woodInner.map}));
  back.position.set(0, 5.6 + ROWS * STEP_Y / 2, -0.45);
  group.add(back);
  const wall = buildFlock(looks, COLUMNS * ROWS, {grade: "far", pairs: [["oval", "lacquer"], ["oval", "porcelain"]]});
  group.add(wall.group);

  const cloth = velvet();
  const sections = Array.from({length: GAPS}, (_, k) => {
    const mesh = new THREE.Mesh(curtainGeometry(wide / GAPS + 0.04, 4.4, 1, k * 1.9), cloth);
    mesh.position.set((k + 0.5) * (wide / GAPS) - wide / 2, 0.3, 0);
    group.add(mesh);
    return mesh;
  });
  const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({color: 0xffffff}), GAPS);
  lights.frustumCulled = false;
  group.add(lights);
  // a rail of brass along the top of the curtain and under the wall
  const brass = new THREE.MeshStandardMaterial({color: 0xb8893c, metalness: 0.9, roughness: 0.3});
  for (const y of [5.25, 5.75 + ROWS * STEP_Y]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, wide + 2, 12).rotateZ(Math.PI / 2), brass);
    bar.position.set(0, y, 0.2);
    group.add(bar);
  }
  const object = new THREE.Object3D(), colour = new THREE.Color();
  const cold = new THREE.Color(0x3affb0), violet = new THREE.Color(0x9a5aff), white = new THREE.Color(0xfff0d8);

  group.userData.update = (ctx) => {
    const {t} = ctx;
    wall.begin();
    const origin = group.position;
    for (let col = 0; col < COLUMNS; col += 1) {
      const share = col / (COLUMNS - 1);
      const level = clamp((song.bandAt(t, share) * 2 + song.bandAt(Math.max(0, t - 0.06), share) + song.bandAt(Math.max(0, t - 0.12), share)) / 4) ** 1.25 * (ROWS + 0.5) * (1 + ctx.beat * 0.12);
      for (let row = 0; row < ROWS; row += 1) {
        const x = (col + 0.5) * STEP_X - wide / 2, y = 6 + row * STEP_Y;
        // the back of a mask is dark wood; it turns about to its white face up to its band's height
        const lit = smooth(row - 0.3, row + 0.5, level);
        let yaw = Math.PI * (1 - lit), pitch = 0;
        if (ctx.still > 0) {
          [yaw, pitch] = [yaw * (1 - ctx.still) + Math.atan2(ctx.eye.x - origin.x - x, ctx.eye.z - origin.z) * ctx.still,
            -Math.atan2(ctx.eye.y - origin.y - y, Math.abs(ctx.eye.z - origin.z)) * ctx.still];
        }
        wall.put((col + row) % 7 === 0 ? 1 : 0, x, y, lit * 0.12, yaw, pitch, 0, 0.3);
      }
    }
    wall.end();
    for (let k = 0; k < GAPS; k += 1) {
      const level = clamp((song.bandAt(t, k / (GAPS - 1)) + song.bandAt(Math.max(0, t - 0.07), k / (GAPS - 1))) / 2);
      const gap = 0.12 + level ** 1.3 * 2.5 * (1 + ctx.beat * 0.15);
      sections[k].position.y = gap;
      sections[k].scale.y = (5.2 - gap) / 4.4;
      object.position.set((k + 0.5) * (wide / GAPS) - wide / 2, 0.02, -0.25);
      object.scale.set(wide / GAPS - 0.08, gap + 0.15, 1);
      object.updateMatrix();
      lights.setMatrixAt(k, object.matrix);
      const tint = k < GAPS / 2 ? colour.copy(cold).lerp(white, k / GAPS * 2) : colour.copy(white).lerp(violet, (k - GAPS / 2) / GAPS * 2);
      lights.setColorAt(k, tint.multiplyScalar(0.4 + level * 0.85));
    }
    lights.instanceMatrix.needsUpdate = true;
    lights.instanceColor.needsUpdate = true;
  };
  return group;
}

// shafts of light with dust in them
export function buildShafts(list) {
  const group = new THREE.Group();
  const time = {value: 0};
  for (const {at, to, wide, colour, shine = 0.3} of list) {
    const from = new THREE.Vector3(...at), end = new THREE.Vector3(...to), long = from.distanceTo(end);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(wide * 0.16, wide, long, 40, 1, true).translate(0, -long / 2, 0), new THREE.ShaderMaterial({
      uniforms: {time, colour: {value: new THREE.Color(colour)}, shine: {value: shine}, reach: {value: long}},
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: "varying vec3 vAt, vSide, vLook; void main() { vAt = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSide = normalMatrix * normal; vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }",
      fragmentShader: `uniform float time, shine, reach; uniform vec3 colour; varying vec3 vAt, vSide, vLook;
        float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float face = pow(clamp(abs(dot(normalize(vSide + 1e-5), normalize(vLook + 1e-5))), 0.0, 1.0), 2.4);
          float down = clamp(-vAt.y / reach, 0.0, 1.0);
          float streak = 0.55 + 0.45 * soft(vec2(atan(vAt.z, vAt.x + 1e-5) * 7.0, down * 3.0 - time * 0.12));
          gl_FragColor = vec4(colour * face * streak * shine * smoothstep(0.0, 0.12, down) * (1.0 - smoothstep(0.55, 1.0, down)), 1.0);
        }`,
    }));
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), end.clone().sub(from).normalize());
    mesh.renderOrder = 4;
    group.add(mesh);
  }
  group.userData.update = (t) => { time.value = t; };
  return group;
}

// motes of dust (or flakes of snow) that drift through a box; where one is follows from the time alone
export function buildMotes(count, box, {size = 0.03, colour = 0xfff0d0, fall = 0.15, shine = 0.6} = {}) {
  const list = new Float32Array(count * 3);
  for (let n = 0; n < count * 3; n += 1) list[n] = hash(n + 5.5);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {time: {value: 0}, box: {value: new THREE.Vector3(...box)}, size: {value: size}, fall: {value: fall}, shine: {value: shine}, colour: {value: new THREE.Color(colour)}, high: {value: 900}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time, size, fall, high; uniform vec3 box; varying float vShine;
      void main() {
        vec3 p = position;
        p.y = fract(p.y - time * fall / box.y);
        p.x = fract(p.x + sin(time * 0.21 + position.z * 30.0) * 0.012);
        vec3 at = (p - vec3(0.5, 0.0, 0.5)) * box;
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        vShine = 0.3 + 0.7 * fract(position.x * 17.3);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(size * high / max(0.5, -seen.z), 1.0, 14.0);
      }`,
    fragmentShader: `uniform vec3 colour; uniform float shine; varying float vShine;
      void main() { float soft = smoothstep(1.0, 0.1, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(colour * vShine * soft * shine, 1.0); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.userData.update = (t) => { material.uniforms.time.value = t; };
  return points;
}
