// Space over the city: the Earth with its thin air, a striped planet whose ring is an equalizer, stars, a sun, stones that drift, and the big rock.
import * as THREE from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {buildStone} from "./metal.js";
import {smooth} from "./song.js";
import {buildBars, buildLight, buildStars} from "./stage.js";

const SUN = new THREE.Vector3(-0.62, 0.42, 0.35).normalize();
const RING_BARS = 150;
const STONES = 110;
export const ROCK_WIDE = 4.4;                // from its middle to its side

const NOISE = `
  float chance(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance(i), chance(i + vec3(1,0,0)), f.x), mix(chance(i + vec3(0,1,0)), chance(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(chance(i + vec3(0,0,1)), chance(i + vec3(1,0,1)), f.x), mix(chance(i + vec3(0,1,1)), chance(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float cloud(vec3 p) { return soft(p) * 0.5 + soft(p * 2.03 + 5.0) * 0.25 + soft(p * 4.1 + 9.0) * 0.13 + soft(p * 8.3) * 0.07 + soft(p * 16.7) * 0.05; }`;
const BALL_VERTEX = "varying vec3 at, side, eye; void main() { at = normalize(position); vec4 place = modelMatrix * vec4(position, 1.0); side = normalize(mat3(modelMatrix) * normal); eye = normalize(cameraPosition - place.xyz); gl_Position = projectionMatrix * viewMatrix * place; }";

function buildEarth(wide) {
  const uniforms = {t: {value: 0}, sun: {value: SUN}};
  const ball = new THREE.Mesh(new THREE.SphereGeometry(wide, 128, 96), new THREE.ShaderMaterial({uniforms, vertexShader: BALL_VERTEX, fragmentShader: `${NOISE} uniform float t; uniform vec3 sun; varying vec3 at, side, eye;
    void main() {
      vec3 n = normalize(side); float day = dot(n, sun), lit = smoothstep(-0.12, 0.35, day);
      float land = smoothstep(0.5, 0.53, cloud(at * 3.1 + 2.0)), high = cloud(at * 13.0);
      vec3 ground = mix(vec3(0.05, 0.16, 0.05), vec3(0.34, 0.26, 0.14), smoothstep(0.42, 0.6, high)); ground = mix(ground, vec3(0.8), smoothstep(0.8, 0.9, abs(at.y) + high * 0.12));
      vec3 water = vec3(0.008, 0.05, 0.15) + vec3(1.0, 0.85, 0.6) * pow(max(dot(reflect(-sun, n), eye), 0.0), 40.0) * 0.7;
      float veil = smoothstep(0.48, 0.72, cloud(at * vec3(5.0, 9.0, 5.0) + cloud(at * 7.0) * 1.3 + t * 0.01));
      vec3 colour = mix(mix(water, ground, land), vec3(0.95), veil * 0.92) * (lit * 1.25 + 0.012);
      colour += vec3(1.0, 0.62, 0.22) * land * (1.0 - veil) * smoothstep(0.05, -0.18, day) * smoothstep(0.6, 0.85, soft(at * 260.0)) * smoothstep(0.45, 0.6, soft(at * 14.0)) * 1.3;    // towns at night
      float rim = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.0);
      gl_FragColor = vec4(colour + vec3(0.16, 0.45, 1.0) * rim * (lit * 1.3 + 0.05), 1.0);
    }`}));
  const air = new THREE.Mesh(new THREE.SphereGeometry(wide * 1.035, 96, 64), new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, vertexShader: BALL_VERTEX,
    fragmentShader: "uniform vec3 sun; varying vec3 at, side, eye; void main() { vec3 n = normalize(side); float rim = pow(clamp(-dot(n, eye) * 3.4, 0.0, 1.0), 2.4); gl_FragColor = vec4(vec3(0.2, 0.52, 1.0) * rim * (smoothstep(-0.25, 0.5, dot(n, sun)) * 1.4 + 0.06), 1.0); }"}));
  const group = new THREE.Group();
  group.add(ball, air);

  return {group, uniforms};
}

function buildGiant(wide) {
  const uniforms = {t: {value: 0}, sun: {value: SUN}, beat: {value: 0}};
  const ball = new THREE.Mesh(new THREE.SphereGeometry(wide, 96, 64), new THREE.ShaderMaterial({uniforms, vertexShader: BALL_VERTEX, fragmentShader: `${NOISE} uniform float t, beat; uniform vec3 sun; varying vec3 at, side, eye;
    void main() {
      vec3 n = normalize(side); float lit = smoothstep(-0.15, 0.6, dot(n, sun));
      float wave = cloud(vec3(at.x * 3.0, at.y * 9.0, at.z * 3.0) + t * 0.03);
      float band = soft(vec3(0.0, at.y * 12.0 + wave * 1.7, 3.0)), fine = soft(vec3(at.x * 5.0 + t * 0.2, at.y * 46.0 + wave * 5.0, at.z * 5.0));
      vec3 colour = mix(vec3(0.3, 0.05, 0.42), vec3(1.0, 0.42, 0.22), smoothstep(0.25, 0.7, band)); colour = mix(colour, vec3(1.0, 0.8, 0.55), smoothstep(0.62, 0.9, band) * 0.8) * (0.7 + fine * 0.6);
      float storm = smoothstep(0.24, 0.0, length((at - normalize(vec3(-0.75, -0.25, 0.6))) * vec3(1.0, 1.9, 1.0)));
      colour = mix(colour, vec3(1.0, 0.92, 0.8), storm * (0.5 + 0.5 * sin(storm * 22.0 - t * 2.0)) * 0.7);
      float rim = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.0);
      gl_FragColor = vec4(colour * (lit * 1.2 + 0.03) + vec3(1.0, 0.4, 0.6) * rim * (lit * 0.9 + 0.06 + beat * 0.25), 1.0);
    }`}));
  const ring = new THREE.Mesh(new THREE.RingGeometry(wide * 1.4, wide * 2.35, 160, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: {wide: {value: wide}}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} uniform float wide; varying vec3 at; void main() { float far_ = length(at.xz) / wide; float much = soft(vec3(far_ * 34.0, 2.0, 1.0)) * 0.6 + soft(vec3(far_ * 90.0, 7.0, 4.0)) * 0.4;
      gl_FragColor = vec4(mix(vec3(0.7, 0.45, 0.5), vec3(1.0, 0.85, 0.7), much), smoothstep(0.3, 0.75, much) * 0.75 * smoothstep(1.4, 1.45, far_) * smoothstep(2.35, 2.3, far_)); }`}));
  const bars = buildBars(RING_BARS, {lowColour: 0xff3a5a, midColour: 0xffa03a, highColour: 0xfff0b0, step: wide * 0.035, fullHeight: wide * 0.6, gap: 0.24});
  const group = new THREE.Group();
  group.add(ball, ring, bars);
  group.rotation.set(0.32, 0, -0.3);

  return {group, uniforms, bars, wide};
}

// A lump of stone with hollows
function buildLump(wide, detail, random) {
  const plain = new THREE.IcosahedronGeometry(1, detail);
  for (const name of ["uv", "normal"]) plain.deleteAttribute(name);
  const shape = mergeVertices(plain, 1e-5);                        // its triangles share their corners, so the stone is smooth
  const spots = shape.attributes.position;
  const spot = new THREE.Vector3();
  const holeList = Array.from({length: 13}, () => ({at: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), size: 0.18 + random() * 0.4}));
  const [one, two, three] = [random() * 6, random() * 6, random() * 6];
  for (let index = 0; index < spots.count; index += 1) {
    spot.fromBufferAttribute(spots, index).normalize();
    let far = 1 + 0.13 * Math.sin(spot.x * 3.1 + one) * Math.sin(spot.y * 2.7 + two) + 0.07 * Math.sin(spot.z * 7 + three + spot.x * 4) + 0.02 * Math.sin(spot.y * 11 + one) * Math.sin(spot.x * 13 + two) * Math.sin(spot.z * 9 + three);
    for (const {at, size} of holeList) {
      const near = spot.distanceTo(at) / size;
      if (near < 1.25) far -= size * 0.3 * (near < 1 ? 1 - near ** 2.2 : 0) - size * 0.07 * Math.exp(-((near - 1.05) ** 2) * 40);
    }
    spots.setXYZ(index, spot.x * far * wide * 1.1, spot.y * far * wide * 0.92, spot.z * far * wide);
  }
  shape.computeVertexNormals();

  return shape;
}

export function buildRock(random) {
  const rock = new THREE.Mesh(buildLump(1, 40, random), buildStone(0x8a7c74));
  rock.scale.setScalar(ROCK_WIDE);
  rock.castShadow = true;
  // The fire of the air round it; `heat` 0 to 1
  const fire = new THREE.Mesh(new THREE.SphereGeometry(ROCK_WIDE * 1.22, 48, 32), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {t: {value: 0}, heat: {value: 0}, way: {value: new THREE.Vector3(0, -1, 0)}},
    vertexShader: "varying vec3 at, side, eye; void main() { at = normalize(position); vec4 place = modelMatrix * vec4(position, 1.0); side = normalize(mat3(modelMatrix) * normal); eye = normalize(cameraPosition - place.xyz); gl_Position = projectionMatrix * viewMatrix * place; }",
    fragmentShader: `${NOISE} uniform float t, heat; uniform vec3 way; varying vec3 at, side, eye;
      void main() { vec3 n = normalize(side); float face = clamp(dot(n, eye), 0.0, 1.0), front = smoothstep(-0.5, 0.9, dot(n, way)); float run = cloud(at * 3.5 - way * t * 7.0);
        float much = (0.25 + front) * smoothstep(0.25, 0.75, run) * (0.35 + pow(1.0 - face, 1.6)) * smoothstep(0.0, 0.25, face); gl_FragColor = vec4(mix(vec3(1.0, 0.2, 0.03), vec3(1.6, 1.1, 0.6), front * run) * much * heat * 2.2, 1.0); }`}));
  fire.renderOrder = 4;
  const group = new THREE.Group();
  group.add(rock, fire);

  return {group, show(t, heat, way) {
    rock.rotation.set(t * 0.35, t * 0.22, 0);
    fire.visible = heat > 0.01;
    fire.material.uniforms.t.value = t;
    fire.material.uniforms.heat.value = heat;
    fire.material.uniforms.way.value.copy(way);
  }};
}

// `giantAt` is where the striped planet stands, `stoneLine` how far the stones reach along -z
export function buildSpace(random, {giantAt, earthAt, stoneLine}) {
  const group = new THREE.Group();
  const earth = buildEarth(330);
  earth.group.position.set(...earthAt);
  earth.group.rotation.set(0.4, 2.2, 0.2);
  const giant = buildGiant(46);
  giant.group.position.set(...giantAt);
  const stars = buildStars(3600, random, {spread: 620, depth: 840, size: 2.6, colour: 0xdfe8ff});
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 at; void main() { float far_ = length(at); vec2 ray = abs(at); gl_FragColor = vec4(vec3(1.0, 0.86, 0.66) * (smoothstep(0.075, 0.06, far_) * 5.0 + exp(-far_ * 9.0) * 0.9 + exp(-ray.y * 90.0 - ray.x * 4.0) * 0.4 + exp(-ray.x * 90.0 - ray.y * 7.0) * 0.25) * smoothstep(1.0, 0.7, far_), 1.0); }"}));
  sun.position.copy(SUN).multiplyScalar(640);
  const light = new THREE.DirectionalLight(0xfff0dc, 4.2);
  light.position.copy(SUN).multiplyScalar(50);
  const fill = new THREE.HemisphereLight(0x3a5a9a, 0x102040, 0.8);
  const stones = new THREE.InstancedMesh(buildLump(1, 7, random), buildStone(0x7a6e66), STONES);
  stones.frustumCulled = false;
  const stoneList = Array.from({length: STONES}, () => {
    const turn = random() * Math.PI * 2;
    const far = 10 + random() ** 1.6 * 90;
    return {x: Math.cos(turn) * far, y: Math.sin(turn) * far * 0.6, z: 30 - random() * (stoneLine + 60), size: 0.35 + random() ** 4 * (far > 26 ? 7 : 1.5), spin: [random() * 2 - 1, random() * 2 - 1]};
  });
  group.add(earth.group, giant.group, stars, sun, light, light.target, fill, stones);
  const place = new THREE.Object3D();

  return {group, show(t, {camera, beat, readBand, home}) {
    for (const {uniforms} of [earth, giant]) uniforms.t.value = t;
    giant.uniforms.beat.value = beat;
    stars.position.copy(camera.position).setZ(camera.position.z + 420).sub(home);
    stars.move(0, 1);
    sun.quaternion.copy(camera.quaternion);
    for (let bar = 0; bar < RING_BARS; bar += 1) {
      const turn = (bar / RING_BARS) * Math.PI * 2;
      const far = giant.wide * 1.36;
      giant.bars.set(bar, Math.sin(turn) * far, 0, Math.cos(turn) * far, giant.wide * 0.042, giant.wide * (0.03 + readBand(Math.abs((bar / RING_BARS) * 2 - 1)) ** 1.2 * 0.62), giant.wide * 0.03, {turnY: turn, shine: 1});
    }
    giant.bars.finish();
    stoneList.forEach(({x, y, z, size, spin}, number) => {
      place.position.set(x, y, z);
      place.rotation.set(spin[0] * t, spin[1] * t, 0);
      place.scale.setScalar(size);
      place.updateMatrix();
      stones.setMatrixAt(number, place.matrix);
    });
    stones.instanceMatrix.needsUpdate = true;
  }};
}

// Beams of searchlights over the roofs, each as long and bright as one frequency is loud
export function buildSearchlights(count, long) {
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.012, 1, 20, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "attribute float aShine; varying float high, shine; varying vec3 side, look; void main() { high = position.y; shine = aShine; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); side = normalMatrix * mat3(instanceMatrix) * vec3(normal.x, 0.0, normal.z); look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying float high, shine; varying vec3 side, look; void main() { float face = abs(dot(normalize(side), normalize(look))); gl_FragColor = vec4(mix(vec3(1.0, 0.78, 0.4), vec3(0.5, 0.7, 1.0), high) * face * face * pow(clamp(1.0 - high, 0.0, 1.0), 1.6) * shine, 1.0); }"}), count);
  mesh.geometry.setAttribute("aShine", new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const place = new THREE.Object3D();

  return {mesh, set(index, [x, y, z], [turnX, turnZ], much) {
    place.position.set(x, y, z);
    place.rotation.set(turnX, 0, turnZ);
    place.scale.setScalar(long * (0.35 + much * 0.65));
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
    mesh.geometry.attributes.aShine.setX(index, much);
  }, finish() {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.geometry.attributes.aShine.needsUpdate = true;
  }};
}

// The rings of air that burst when he breaks the wall of sound. `ringList` holds {t, at, way, size} in the order of time
export function buildBooms(ringList, most = 6) {
  const shape = new THREE.TorusGeometry(1, 0.016, 8, 72);
  const spot = new THREE.Vector3();
  const group = new THREE.Group();
  for (let number = 0; number < most; number += 1) group.add(new THREE.Mesh(shape, buildLight(0xbfe2ff)));
  const front = new THREE.Vector3(0, 0, 1);

  return {group, show(t, camera) {
    const seenList = ringList.filter((ring) => t >= ring.t && t < ring.t + 0.55).slice(-most);
    group.children.forEach((mesh, number) => {
      const ring = seenList[number];
      mesh.visible = Boolean(ring);
      if (!ring) return;
      const share = (t - ring.t) / 0.55;
      mesh.position.copy(ring.at);
      mesh.quaternion.setFromUnitVectors(front, ring.way);
      mesh.scale.setScalar(0.6 + ring.size * (1 - (1 - share) ** 3));
      const far = mesh.getWorldPosition(spot).distanceTo(camera.position) - mesh.scale.x;
      mesh.material.opacity = (1 - share) ** 1.8 * 0.6 * smooth(1, 7, far);        // a ring at the lens would lie over the whole picture
    });
  }};
}
