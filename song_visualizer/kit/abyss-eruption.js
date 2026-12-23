// The eruption: the floor breaks into slabs, and a column of lava and steam as wide as a street of houses goes up with a boiling head,
// with shock waves, rocks that fly past the lens and streaks of speed round the diver.
import * as THREE from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {fbm, noise} from "./abyss-common.js";
import {clamp, smooth} from "./song.js";

const NOISE3 = `float chance3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float soft3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance3(i), chance3(i + vec3(1, 0, 0)), f.x), mix(chance3(i + vec3(0, 1, 0)), chance3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(chance3(i + vec3(0, 0, 1)), chance3(i + vec3(1, 0, 1)), f.x), mix(chance3(i + vec3(0, 1, 1)), chance3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

// Black crust torn by cracks that glow from orange to white, with `heat` 0 to 1
const LAVA_GLSL = `vec3 molten(vec3 p, float heat, float facing) {
    float warp = soft3(p * 0.9);
    float one = 1.0 - abs(soft3(p + warp * 1.6) - 0.5) * 2.0;
    float two = 1.0 - abs(soft3(p * 2.7 - warp) - 0.5) * 2.0;
    float crack = max(smoothstep(0.82 - heat * 0.16, 1.0, one), smoothstep(0.9 - heat * 0.08, 1.0, two) * 0.7);
    float grain = soft3(p * 7.0);
    vec3 crust = vec3(0.04, 0.015, 0.016) * (0.3 + grain * 1.7) + vec3(0.16, 0.05, 0.02) * pow(1.0 - facing, 2.0) * heat;
    vec3 fire = mix(vec3(0.75, 0.05, 0.002), vec3(1.7, 0.7, 0.08), smoothstep(0.6, 1.0, crack) * heat);
    return crust + fire * crack * (0.3 + heat * 0.65);
  }`;

function lumps(seed, detail, much) {
  const shape = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute("normal").deleteAttribute("uv"), 1e-4);
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const far = 1 + (fbm(x * 2 + seed, y * 2, z * 2) - 0.5) * much - Math.abs(noise(x * 5, y * 5 + seed, z * 5) - 0.5) * much * 0.35;
    spots.setXYZ(index, x * far, y * far, z * far);
  }
  shape.computeVertexNormals();
  return shape;
}

export function buildEruption(random, floor) {
  const group = new THREE.Group();
  const uniforms = {now: {value: 0}, top: {value: floor}, wide: {value: 10}, heat: {value: 1}, base: {value: floor}, murk: {value: new THREE.Color()}, thick: {value: 0.006}};
  const fade = "vec3 sunk(vec3 colour, float far) { return mix(murk, colour, exp(-pow(far * thick, 2.0))); }";

  // The column: rings from the floor to the head, billowing as they climb
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 140, 220, true), new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float now, top, wide, base; varying vec3 vSpot, vSeen, vN; varying float vHigh, vBulge; ${NOISE3}
      vec3 place(float v, float angle) {
        float y = mix(base - 2.0, top, v);
        float under = top - y;
        float head = sqrt(clamp(1.0 - pow(clamp(1.0 - under / 24.0, 0.0, 1.0), 2.0), 0.0, 1.0));
        float far = wide * (0.62 + 0.75 * exp(-(y - base) * 0.07) + 0.3 * exp(-pow((under - 17.0) / 12.0, 2.0))) * head;
        vec3 q = vec3(cos(angle) * 2.6, sin(angle) * 2.6, y * 0.11 - now * 2.2);
        float billow = soft3(q) * 0.6 + soft3(q * 2.3 + 7.0) * 0.28 + soft3(q * 5.1) * 0.12;
        far *= 0.55 + billow * 0.95;
        float knots = soft3(vec3(cos(angle) * 7.0, sin(angle) * 7.0, y * 0.32 - now * 4.5));
        far *= 0.87 + knots * 0.26;
        return vec3(cos(angle) * far, y, sin(angle) * far);
      }
      void main() {
        float v = position.y + 0.5, angle = atan(position.z, position.x);
        vec3 p = place(v, angle);
        vec3 along = place(min(v + 0.004, 1.0), angle) - p, round_ = place(v, angle + 0.04) - p;
        vN = normalize(normalMatrix * cross(along, round_));
        vSpot = p; vHigh = top - p.y;
        vBulge = length(p.xz) / max(wide, 1.0);
        vec4 seen = viewMatrix * vec4(p, 1.0);
        vSeen = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, heat, thick; uniform vec3 murk; varying vec3 vSpot, vSeen, vN; varying float vHigh, vBulge; ${NOISE3} ${LAVA_GLSL} ${fade}
      void main() {
        float facing = abs(dot(normalize(vN), normalize(-vSeen)));
        vec3 p = vec3(vSpot.x, vSpot.y - now * 24.0, vSpot.z);
        vec3 colour = molten(p * 0.2, heat * (0.55 + 0.45 * exp(-vHigh * 0.02) + 0.3 * smoothstep(0.9, 0.3, vBulge)), facing);
        colour += vec3(1.4, 0.42, 0.05) * pow(soft3(p * 0.09), 5.0) * 2.0 * heat;
        float near = smoothstep(2.0, 12.0, length(vSeen));
        gl_FragColor = vec4(sunk(colour * near, length(vSeen)), 1.0);
      }`}));
  column.frustumCulled = false;

  // Boiling blocks that ride up on its skin, and the ones that break away from its head
  const RIDERS = 240;
  const riders = new THREE.InstancedMesh(lumps(2, 8, 0.9), new THREE.ShaderMaterial({uniforms,
    vertexShader: `varying vec3 vSpot, vSeen, vN, vLocal; void main() { vLocal = position; vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0); vSpot = world.xyz;
      vec4 seen = viewMatrix * world; vSeen = seen.xyz; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float now, heat, thick; uniform vec3 murk; varying vec3 vSpot, vSeen, vN, vLocal; ${NOISE3} ${LAVA_GLSL} ${fade}
      void main() {
        float facing = abs(dot(normalize(vN), normalize(-vSeen)));
        vec3 colour = molten(vLocal * 2.1 + vec3(0.0, -now * 0.5, 0.0), heat * 0.75, facing);
        gl_FragColor = vec4(sunk(colour, length(vSeen)), 1.0);
      }`}), RIDERS);
  riders.frustumCulled = false;
  const riderList = Array.from({length: RIDERS}, () => ({turn: random() * 6.28, at: random(), out: 0.75 + random() * 0.55, size: 0.6 + random() ** 2 * 2.6, speed: 0.35 + random() * 0.5, spin: (random() - 0.5) * 3}));
  group.add(column, riders);

  // The floor's plates, broken and thrown up round the throat
  const slabStone = new THREE.MeshStandardMaterial({color: 0x3a2c30, roughness: 0.85, flatShading: true, emissive: 0x3a0c02});
  const slabs = Array.from({length: 46}, (_, number) => {
    const round = number / 46 * 6.28 + random() * 0.3;
    const far = 13 + random() * 24;
    const mesh = new THREE.Mesh(lumps(number, 3, 0.7), slabStone);
    mesh.scale.set(3 + random() * 5, 0.7 + random() * 1.1, 2.5 + random() * 4);
    group.add(mesh);
    return {mesh, round, far, lift: 3 + random() * 14 * (1 - far / 45), tilt: 0.5 + random() * 0.9, late: random() * 0.35};
  });

  // Rocks and glowing pieces that overtake the lens
  const FLYING = 150;
  const flying = new THREE.InstancedMesh(lumps(9, 3, 1.1), new THREE.MeshStandardMaterial({color: 0x2a2024, roughness: 0.7, emissive: 0x140402}), FLYING);
  const embers = new THREE.InstancedMesh(lumps(4, 2, 0.9), new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.0, 0.14)}), FLYING);
  flying.frustumCulled = embers.frustumCulled = false;
  const flyList = Array.from({length: FLYING * 2}, () => ({x: (random() - 0.5) * 34, z: (random() - 0.5) * 34, at: random() * 44, speed: 17 + random() * 30, size: 0.08 + random() ** 3 * 0.8, spin: (random() - 0.5) * 8}));
  group.add(flying, embers);

  // Streaks of speed
  const STREAKS = 420;
  const spots = new Float32Array(STREAKS * 6);
  const ends = new Float32Array(STREAKS * 2);
  for (let index = 0; index < STREAKS; index += 1) {
    const [round, far] = [random() * 6.28, 3 + random() ** 0.8 * 17];
    const one = [Math.cos(round) * far, random() * 50, Math.sin(round) * far];
    spots.set([...one, ...one], index * 6);
    ends.set([0, 1], index * 2);
  }
  const streakShape = new THREE.BufferGeometry();
  streakShape.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  streakShape.setAttribute("aEnd", new THREE.BufferAttribute(ends, 1));
  const streakUniforms = {now: {value: 0}, shine: {value: 0}};
  const streaks = new THREE.LineSegments(streakShape, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: streakUniforms,
    vertexShader: `attribute float aEnd; uniform float now; varying float vShine;
      void main() {
        vec3 p = position;
        p.y = mod(position.y - now * (48.0 + fract(position.x) * 25.0), 50.0) - 25.0 + aEnd * (7.0 + fract(position.z) * 10.0);
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        vShine = (1.0 - aEnd) * smoothstep(25.0, 14.0, abs(p.y)) * smoothstep(2.5, 8.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "uniform float shine; varying float vShine; void main() { gl_FragColor = vec4(vec3(1.0, 0.55, 0.24) * vShine * shine, 1.0); }"}));
  streaks.frustumCulled = false;
  group.add(streaks);

  // Shock waves: thin shells that race out
  const shells = Array.from({length: 3}, () => {
    const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {shine: {value: 0}},
      vertexShader: "varying vec3 vN, vSeen; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * seen; }",
      fragmentShader: "uniform float shine; varying vec3 vN, vSeen; void main() { float edge = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(-vSeen))), 0.0, 1.0), 5.0); gl_FragColor = vec4(vec3(1.0, 0.72, 0.45) * edge * shine * smoothstep(2.0, 10.0, length(vSeen)), 1.0); }"});
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });

  const stand = new THREE.Object3D();
  const along = new THREE.Vector3();
  const off = new THREE.Vector3();
  const hides = (spot, size, eye, keep) => {
    along.copy(keep).sub(eye);
    const share = clamp(off.copy(spot).sub(eye).dot(along) / along.lengthSq(), 0, 1.02);
    return off.copy(eye).addScaledVector(along, share).distanceTo(spot) < size + 1.2 + share * 1.8;
  };

  return {group,
    // `from`: when it breaks open; `head`: the height of the column's head; `wide`: its width; `blasts`: [{t, y}] of the shock waves
    show(t, {from, head, wide, heat, eye, keep, blasts, murk, thick, climbing}) {
      group.visible = t >= from - 0.02 && heat > 0.01;
      if (!group.visible) return;
      const top = Math.max(floor + 1 + smooth(from, from + 1.2, t) * 16, head);
      uniforms.now.value = t;
      uniforms.top.value = top;
      uniforms.wide.value = wide * smooth(from - 0.05, from + 0.9, t);
      uniforms.heat.value = heat;
      uniforms.murk.value.copy(murk);
      uniforms.thick.value = thick;
      riderList.forEach((one, index) => {
        const at = (one.at + t * one.speed * 0.16) % 1;
        const y = top - (1 - at) ** 1.6 * Math.min(90, top - floor);
        const under = top - y;
        const swell = 0.75 + 0.75 * Math.exp(-(y - floor) * 0.07) + 0.6 * Math.exp(-(((under - 12) / 9) ** 2));
        const far = uniforms.wide.value * swell * one.out * clamp(0.3 + under / 12);
        stand.position.set(Math.cos(one.turn + t * 0.1) * far, y + (under < 3 ? Math.sin(t * 3 + one.turn) * 2 : 0), Math.sin(one.turn + t * 0.1) * far);
        stand.rotation.set(t * one.spin * 0.5, t * one.spin * 0.3, one.turn);
        const size = one.size * heat;
        stand.scale.setScalar(hides(stand.position, size, eye, keep) || stand.position.distanceTo(eye) < size * 2 + 4 ? 0 : size);
        stand.updateMatrix();
        riders.setMatrixAt(index, stand.matrix);
      });
      riders.instanceMatrix.needsUpdate = true;
      for (const slab of slabs) {
        const open = smooth(from + slab.late, from + 1.8 + slab.late, t);
        const far = slab.far * (1 + open * 0.3);
        slab.mesh.position.set(Math.cos(slab.round) * far, floor - 0.8 + open * slab.lift + Math.sin(t * 2 + slab.round * 5) * 0.4 * open, Math.sin(slab.round) * far);
        slab.mesh.rotation.set(Math.sin(slab.round) * slab.tilt * open, slab.round, -Math.cos(slab.round) * slab.tilt * open, "XZY");
        slab.mesh.visible = slab.mesh.position.distanceTo(eye) > 9 && !hides(slab.mesh.position, 3, eye, keep);
      }
      flyList.forEach((one, index) => {
        const mesh = index < FLYING ? flying : embers;
        stand.position.set(eye.x * 0.5 + keep.x * 0.5 + one.x, keep.y - 22 + ((one.at + t * one.speed) % 44), eye.z * 0.5 + keep.z * 0.5 + one.z);
        const size = one.size * (index < FLYING ? 1.3 : 0.45) * smooth(from, from + 0.6, t) * heat;
        stand.rotation.set(t * one.spin, t * one.spin * 0.7, one.at);
        const away = stand.position.distanceTo(eye);
        stand.scale.set(size, size * (index < FLYING ? 1.2 : 3), size);
        if (away < 3 || hides(stand.position, size, eye, keep) || stand.position.y < floor) stand.scale.setScalar(0);
        stand.updateMatrix();
        mesh.setMatrixAt(index % FLYING, stand.matrix);
      });
      flying.instanceMatrix.needsUpdate = embers.instanceMatrix.needsUpdate = true;
      streaks.position.copy(keep);
      streakUniforms.now.value = t;
      streakUniforms.shine.value = climbing * 0.42;
      shells.forEach((shell, number) => {
        const blast = blasts.filter((one) => t >= one.t && t < one.t + 1.7).slice(-shells.length)[number];
        shell.visible = Boolean(blast);
        if (!blast) return;
        const share = (t - blast.t) / 1.7;
        shell.position.set(0, blast.y, 0);
        shell.scale.setScalar(4 + 130 * (1 - (1 - share) ** 2));
        shell.material.uniforms.shine.value = (1 - share) ** 2 * 1.1;
      });
    },
  };
}
