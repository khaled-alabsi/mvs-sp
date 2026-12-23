// What the loud parts throw into the sea: glowing pillows of lava, clouds of steam, shock waves, and the maelstrom's whirl of wreckage.
import * as THREE from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {fbm, loft, noise, paintGrime, paintTexture} from "./abyss-common.js";
import {clamp, smooth} from "./song.js";

const NOISE3 = `float chance3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float soft3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance3(i), chance3(i + vec3(1, 0, 0)), f.x), mix(chance3(i + vec3(0, 1, 0)), chance3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(chance3(i + vec3(0, 0, 1)), chance3(i + vec3(1, 0, 1)), f.x), mix(chance3(i + vec3(0, 1, 1)), chance3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

// The events alive at `t`, newest first, at most `most`
function liveList(list, t, most) {
  const found = [];
  for (let index = list.length - 1; index >= 0 && found.length < most; index -= 1) {
    const age = t - list[index].t;
    if (age >= 0 && age < list[index].life) found.push(list[index]);
  }
  return found;
}

// Whether a ball of this size at `spot` stands before what the camera looks at, or close beside it
const along = new THREE.Vector3();
const off = new THREE.Vector3();
function hides(spot, size, eye, keep) {
  along.copy(keep).sub(eye);
  const share = clamp(off.copy(spot).sub(eye).dot(along) / along.lengthSq(), 0, 1.05);
  return off.copy(eye).addScaledVector(along, share).distanceTo(spot) < size + 2.6 * share;
}

// Where a thrown thing is at its age: it starts fast, is braked by the water, and rises with its heat
const flyTo = (event, age, into, drag = 1.2) => {
  const push = (1 - Math.exp(-age * drag)) / drag;
  return into.set(event.x + event.vx * push, event.y + event.vy * push + (event.rise ?? 0) * age, event.z + event.vz * push);
};

export function buildPillows(eventList, {most = 170} = {}) {
  const shape = mergeVertices(new THREE.IcosahedronGeometry(1, 12).deleteAttribute("normal").deleteAttribute("uv"), 1e-4);
  const spots = shape.attributes.position;
  const spot = new THREE.Vector3();
  for (let index = 0; index < spots.count; index += 1) {
    spot.fromBufferAttribute(spots, index);
    const lump = 0.7 + fbm(spot.x * 2.2 + 3, spot.y * 2.2, spot.z * 2.2) * 0.7 - Math.abs(noise(spot.x * 5, spot.y * 5, spot.z * 5) - 0.5) * 0.16;
    spot.multiplyScalar(lump);
    spots.setXYZ(index, spot.x, spot.y, spot.z);
  }
  shape.computeVertexNormals();
  const live = new Float32Array(most * 2);
  shape.setAttribute("aLive", new THREE.InstancedBufferAttribute(live, 2));
  const material = new THREE.ShaderMaterial({
    uniforms: {now: {value: 0}, fogColour: {value: new THREE.Color()}, fogThick: {value: 0.012}, beat: {value: 0}},
    vertexShader: `attribute vec2 aLive; varying vec3 vLocal, vN, vSeen; varying vec2 vLive;
      void main() { vLocal = position; vLive = aLive; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vSeen = seen.xyz;
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float now, fogThick, beat; uniform vec3 fogColour; varying vec3 vLocal, vN, vSeen; varying vec2 vLive; ${NOISE3}
      void main() {
        float heat = vLive.x;
        vec3 p = vLocal * 2.4 + vLive.y * 17.0;
        float warp = soft3(p * 1.3);
        float line = 1.0 - abs(soft3(p + warp * 1.3 + vec3(0.0, -now * 0.25, 0.0)) - 0.5) * 2.0;
        float crack = smoothstep(0.86 - heat * 0.2, 1.0, line);
        float grain = soft3(p * 6.0);
        vec3 n = normalize(vN);
        float edge = pow(clamp(1.0 - abs(dot(n, normalize(-vSeen))), 0.0, 1.0), 2.0);
        vec3 crust = vec3(0.028, 0.014, 0.018) * (0.4 + grain * 1.6) + vec3(0.11, 0.03, 0.015) * max(dot(n, vec3(0.3, 0.8, 0.5)), 0.0) * grain;
        vec3 lava = mix(vec3(1.1, 0.11, 0.006), vec3(1.8, 0.85, 0.14), smoothstep(0.93, 1.0, line) * heat);
        vec3 colour = crust + lava * crack * (0.25 + heat * 1.0 + beat * 0.45) + vec3(0.6, 0.1, 0.012) * edge * heat * 0.5;
        float far = length(vSeen);
        gl_FragColor = vec4(mix(fogColour, colour, exp(-pow(far * fogThick * 0.7, 2.0))), 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(shape, material, most);
  mesh.frustumCulled = false;
  const list = [...eventList].sort((one, two) => one.t - two.t);
  const stand = new THREE.Object3D();

  return {group: mesh, uniforms: material.uniforms,
    // `keep`: what nothing may stand before
    show(t, beat, eye, keep) {
      material.uniforms.now.value = t;
      material.uniforms.beat.value = beat;
      let count = 0;
      for (const event of liveList(list, t, most)) {
        const age = t - event.t;
        flyTo(event, age, stand.position);
        const size = event.size * smooth(0, 0.35, age) * smooth(event.life, event.life * 0.65, age) * (1 + age * 0.08);
        if (eye && (stand.position.distanceTo(eye) < size * 3 + 5 || hides(stand.position, size * 1.2, eye, keep))) continue;
        stand.rotation.set(age * event.spin, age * event.spin * 0.7 + event.seed * 6, event.seed * 3);
        stand.scale.set(size, size * (1 + 0.5 * Math.exp(-age * 2)), size);
        stand.updateMatrix();
        mesh.setMatrixAt(count, stand.matrix);
        live[count * 2] = clamp(1.15 - age / event.life);
        live[count * 2 + 1] = event.seed;
        count += 1;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      shape.attributes.aLive.needsUpdate = true;
    },
  };
}

// Clouds: steam, silt and black smoke, drawn as soft billows lit by the fire under them
export function buildPuffs(eventList, {most = 120} = {}) {
  const shape = new THREE.PlaneGeometry(2, 2);
  const live = new Float32Array(most * 4);
  const tints = new Float32Array(most * 3);
  shape.setAttribute("aLive", new THREE.InstancedBufferAttribute(live, 4));
  shape.setAttribute("aTint", new THREE.InstancedBufferAttribute(tints, 3));
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {now: {value: 0}},
    vertexShader: `attribute vec4 aLive; attribute vec3 aTint; varying vec2 vUv; varying vec4 vLive; varying vec3 vTint;
      void main() { vUv = uv; vLive = aLive; vTint = aTint; vec4 seen = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0); seen.xy += position.xy * aLive.x; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float now; varying vec2 vUv; varying vec4 vLive; varying vec3 vTint; ${NOISE3}
      void main() {
        vec2 p = vUv - 0.5;
        vec3 q = vec3(vUv * 3.6 + vLive.w * 31.0, now * 0.35 + vLive.w * 7.0);
        float cloud = soft3(q) * 0.55 + soft3(q * 2.3) * 0.3 + soft3(q * 5.1) * 0.15;
        float body = smoothstep(0.5, 0.12, length(p) + (cloud - 0.5) * 0.7);
        vec3 colour = vTint * (0.35 + cloud * 1.1) * (1.25 - vUv.y * 0.75);
        gl_FragColor = vec4(colour, clamp(body * vLive.y, 0.0, 1.0));
      }`});
  const mesh = new THREE.InstancedMesh(shape, material, most);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const list = [...eventList].sort((one, two) => one.t - two.t);
  const stand = new THREE.Object3D();

  return {group: mesh,
    show(t, eye, keep) {
      material.uniforms.now.value = t;
      const found = liveList(list, t, most);
      found.forEach((event) => flyTo(event, t - event.t, event.spot ??= new THREE.Vector3(), 1.4));
      found.sort((one, two) => two.spot.distanceToSquared(eye) - one.spot.distanceToSquared(eye));
      found.forEach((event, count) => {
        const age = t - event.t;
        stand.position.copy(event.spot);
        stand.updateMatrix();
        mesh.setMatrixAt(count, stand.matrix);
        const size = event.size * (0.45 + Math.sqrt(age / event.life) * 1.1);
        const thin = !event.clear && hides(event.spot, size * 0.8, eye, keep) &&event.spot.distanceToSquared(eye) < keep.distanceToSquared(eye) ? 0.25 : 1;
        live.set([size, thin * event.alpha * smooth(0, 0.25, age) * (1 - age / event.life) * smooth(size * 0.7, size * 2.2, event.spot.distanceTo(eye)), 0, event.seed], count * 4);
        tints.set(event.tint, count * 3);
      });
      mesh.count = found.length;
      mesh.instanceMatrix.needsUpdate = true;
      shape.attributes.aLive.needsUpdate = shape.attributes.aTint.needsUpdate = true;
    },
  };
}

// Rings of pressure that run out through the water
export function buildShocks(eventList, {most = 6} = {}) {
  const group = new THREE.Group();
  const shape = new THREE.TorusGeometry(1, 0.075, 14, 90).rotateX(Math.PI / 2);
  const rings = Array.from({length: most}, () => {
    const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {colour: {value: new THREE.Color()}, shine: {value: 0}},
      vertexShader: "varying vec3 vN, vSeen; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * seen; }",
      fragmentShader: "uniform vec3 colour; uniform float shine; varying vec3 vN, vSeen; void main() { float soft = pow(abs(dot(normalize(vN), normalize(-vSeen))), 1.6); gl_FragColor = vec4(colour * shine * soft * smoothstep(3.0, 14.0, length(vSeen)), 1.0); }"});
    const mesh = new THREE.Mesh(shape, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const list = [...eventList].sort((one, two) => one.t - two.t);

  return {group, show(t) {
    const found = liveList(list, t, most);
    rings.forEach((ring, number) => {
      const event = found[number];
      ring.visible = Boolean(event);
      if (!event) return;
      const share = (t - event.t) / event.life;
      ring.position.set(event.x, event.y, event.z);
      ring.rotation.set(event.tilt ?? 0, 0, (event.tilt ?? 0) * 0.7);
      const size = 1 + event.size * (1 - (1 - share) ** 2);
      ring.scale.set(size, size, size);
      ring.material.uniforms.colour.value.set(event.colour);
      ring.material.uniforms.shine.value = (1 - share) ** 2 * event.power;
    });
  }};
}

// The maelstrom: a funnel of turning water, narrow below him and wide above. Broken planks, hooped barrels and rocks go round in its wall,
// with curved streaks of foam and bubbles
const FUNNEL_GLSL = "float funnel(float y) { return 6.0 + 19.0 * pow(clamp((y + 11.0) / 28.0, 0.0, 1.0), 1.6); }";
const funnelAt = (y) => 6 + 19 * clamp((y + 11) / 28) ** 1.6;

export function buildMaelstrom(random) {
  const group = new THREE.Group();
  const grain = paintTexture(256, 512, (pen, w, h) => {
    paintGrime(pen, w, h, "#86643e", [["#2a1a0a", 130, 9, 0.55], ["#3f6a52", 60, 16, 0.4], ["#c8a870", 90, 5, 0.45]], random);
    for (let line = 0; line < 130; line += 1) { pen.fillStyle = "rgba(20,10,3,0.55)"; pen.fillRect(random() * w, random() * h, 2, 40 + random() * 160); }
  });
  const stone = paintTexture(256, 256, (pen, w, h) => paintGrime(pen, w, h, "#6a6a70", [["#202024", 220, 9, 0.5], ["#b0a898", 120, 5, 0.4], ["#3a5a48", 40, 14, 0.4]], random));
  // The water lights their edges, so they are not flat blots in the dark
  const lit = (material) => {
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.12, 0.42, 0.55) * pow(clamp(1.0 - abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5) * 0.9;`);
    };
    return material;
  };
  const wood = lit(new THREE.MeshStandardMaterial({map: grain, bumpMap: grain, bumpScale: 5, roughness: 0.7}));
  const rockSkin = lit(new THREE.MeshStandardMaterial({map: stone, bumpMap: stone, bumpScale: 8, roughness: 0.85}));
  const iron = lit(new THREE.MeshStandardMaterial({color: 0x4a3c34, roughness: 0.45, metalness: 0.8}));
  // A plank broken at both ends: its ends are split into splinters
  const plank = loft((v, angle) => {
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    const end = v < 0.5 ? -1 : 1;
    const splinter = Math.abs(v - 0.5) > 0.43 ? Math.sin(angle * 5 + end) * 0.3 + Math.sin(angle * 11) * 0.15 : 0;
    const thin = v === 0 || v === 1 ? 0.05 : 1;
    return [Math.sign(x) * Math.abs(x) ** 0.4 * 0.28 * thin, Math.sign(y) * Math.abs(y) ** 0.4 * 0.11 * thin, (v - 0.5) * 3.8 + splinter];
  }, 24, 28);
  const barrel = new THREE.LatheGeometry([[0, -0.86], [0.55, -0.9], [0.68, -0.5], [0.74, 0], [0.68, 0.5], [0.55, 0.9], [0, 0.86]].map(([x, y]) => new THREE.Vector2(x, y)), 26);
  const hoops = [-0.62, -0.2, 0.2, 0.62].map((y) => new THREE.TorusGeometry(0.74 - y * y * 0.27, 0.045, 6, 30).rotateX(Math.PI / 2).translate(0, y, 0));
  const rock = mergeVertices(new THREE.IcosahedronGeometry(0.8, 8).deleteAttribute("normal"), 1e-4);
  const spots_ = rock.attributes.position;
  for (let index = 0; index < spots_.count; index += 1) {
    const [x, y, z] = [spots_.getX(index), spots_.getY(index), spots_.getZ(index)];
    const lump = 0.6 + fbm(x * 2.4 + 9, y * 2.4, z * 2.4) * 0.9 - Math.abs(noise(x * 6, y * 6, z * 6) - 0.5) * 0.3;
    spots_.setXYZ(index, x * lump, y * lump, z * lump);
  }
  rock.computeVertexNormals();
  // Each group of shapes moves as one thing
  const meshList = [[[[plank, wood]], 110], [[[barrel, wood], ...hoops.map((hoop) => [hoop, iron])], 24], [[[rock, rockSkin]], 44]].map(([shapes, count]) => {
    const meshes = shapes.map(([shape, material]) => {
      const mesh = new THREE.InstancedMesh(shape, material, count);
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    });
    const own = Array.from({length: count}, () => ({turn: random() * 6.28, out: 0.9 + random() ** 2 * 0.55, y: -10 + random() * 25, spin: (random() - 0.5) * 2.2, size: 0.45 + random() ** 2 * 1.1, tilt: random() * 6}));
    return {meshes, own};
  });
  // Streaks bent along their circles
  const [STREAKS, PIECES] = [620, 10];
  const spots = new Float32Array(STREAKS * PIECES * 2 * 3);
  const along = new Float32Array(STREAKS * PIECES * 2);
  for (let streak = 0; streak < STREAKS; streak += 1) {
    const one = [random() * 6.28, -11 + random() * 27, 0.82 + random() * 0.3];
    for (let piece = 0; piece < PIECES; piece += 1) {
      const index = (streak * PIECES + piece) * 2;
      spots.set([...one, ...one], index * 3);
      along.set([piece / PIECES, (piece + 1) / PIECES], index);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute("aAlong", new THREE.BufferAttribute(along, 1));
  const uniforms = {now: {value: 0}, shine: {value: 0}};
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `attribute float aAlong; uniform float now; varying float vShine; ${FUNNEL_GLSL}
      void main() {
        float y = position.y + sin(position.x * 3.0 + now) * 0.6;
        float far = funnel(y) * position.z;
        float turn = position.x + now * (24.0 / (far + 3.0)) - aAlong * (7.0 / far);
        vec4 seen = modelViewMatrix * vec4(cos(turn) * far, y - aAlong * 1.1, sin(turn) * far, 1.0);
        vShine = sin(aAlong * 3.14159) * (1.0 - aAlong * 0.6) * smoothstep(3.0, 14.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float shine; varying float vShine; void main() { gl_FragColor = vec4(vec3(0.35, 0.82, 0.95) * vShine * shine * 0.6, 1.0); }`});
  const foam = new THREE.LineSegments(geometry, material);
  // The wall of water itself, in soft spiral bands
  const wall = new THREE.Mesh(loft((v, angle) => {
    const y = -12 + v * 29;
    const far = funnelAt(y) * 1.12;
    return [Math.cos(angle) * far, y, -Math.sin(angle) * far];
  }, 40, 96), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms,
    vertexShader: "varying vec3 vSpot, vSeen, vN; void main() { vSpot = position; vN = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float now, shine; varying vec3 vSpot, vSeen, vN; ${NOISE3}
      void main() {
        float turn = atan(vSpot.z, vSpot.x) + now * 1.5 - vSpot.y * 0.16;
        vec3 q = vec3(cos(turn) * 3.0, sin(turn) * 3.0, vSpot.y * 0.55 - now * 0.7);
        float band = soft3(q) * 0.6 + soft3(q * 2.6) * 0.4;
        float crest = pow(clamp(1.0 - abs(band - 0.5) * 3.2, 0.0, 1.0), 3.0);
        float ends = smoothstep(-7.0, -1.0, vSpot.y) * smoothstep(17.0, 9.0, vSpot.y);          // it ends above the floor
        // Teal water high up, violet lower down, and the floor's red in its throat; where it is seen edge on it fades out
        float high = clamp((vSpot.y + 4.0 + sin(turn) * 5.0) / 17.0, 0.0, 1.0);
        vec3 tint = mix(mix(vec3(1.0, 0.24, 0.07), vec3(0.45, 0.14, 0.85), smoothstep(0.0, 0.45, high)), vec3(0.08, 0.6, 0.75), smoothstep(0.45, 1.0, high));
        vec3 colour = tint * (band * band * 0.34 + crest * 0.55);
        float facing = pow(abs(dot(normalize(vN), normalize(-vSeen))), 0.9);
        gl_FragColor = vec4(colour * facing * shine * ends * smoothstep(4.0, 16.0, length(vSeen)), 1.0);
      }`}));
  foam.frustumCulled = wall.frustumCulled = false;
  group.add(foam, wall);
  const stand = new THREE.Object3D();

  return {group,
    // `force` 0 to 1 how much of it there is
    show(t, {middle, force, eye}) {
      group.visible = force > 0.01;
      if (!group.visible) return;
      group.position.copy(middle);
      uniforms.now.value = t;
      uniforms.shine.value = force;
      for (const {meshes, own} of meshList) {
        own.forEach((thing, index) => {
          const far = funnelAt(thing.y) * thing.out * (1.6 - force * 0.6);
          const turn = thing.turn + t * (20 / (far + 3));
          stand.position.set(Math.cos(turn) * far, thing.y + Math.sin(turn * 2 + thing.tilt) * 1.1, Math.sin(turn) * far);
          // Each lies along its way round, rocking only a little, so no two planks stand across each other like a cross
          stand.rotation.set(Math.sin(t * thing.spin + thing.tilt) * 0.22, -turn, t * thing.spin * 0.8 + thing.tilt, "YXZ");
          const near = stand.position.x + middle.x - eye.x, nearY = stand.position.y + middle.y - eye.y, nearZ = stand.position.z + middle.z - eye.z;
          stand.scale.setScalar(thing.size * force * smooth(6, 12, Math.hypot(near, nearY, nearZ)));
          stand.updateMatrix();
          for (const mesh of meshes) mesh.setMatrixAt(index, stand.matrix);
        });
        for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
