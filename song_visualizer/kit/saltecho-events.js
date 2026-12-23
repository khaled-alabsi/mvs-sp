// The three great happenings: the standing wave and its seven echoes, the cathedral that grows out of the pattern, and the
// night when up is down and the stars pour through the moon.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";
import {NOISE_GLSL, buildDust} from "./saltecho-grains.js";
import {ECHO_HUES} from "./saltecho-world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => (((Math.sin(number * 127.1) * 43758.5453) % 1) + 1) % 1;

export const WAVE_GAP = 78;
const LONG = 56;
const AXIS = 27;
const RADIUS = 43;

// A wave as a tube: it rises out of the water on one side, goes over and hangs its lip on the other. `u` runs up the curl
const curl = (u) => {
  const angle = -Math.PI * 0.5 + u * Math.PI * 1.72;
  const radius = RADIUS * (1 - smooth(0.55, 1, u) * 0.3);
  const foot = Math.max(0, 1 - u / 0.2) ** 2;
  return [Math.cos(angle) * radius + foot * 48,AXIS + Math.sin(angle) * radius + (1 - smooth(0, 0.14, u)) * -3];
};

export function buildWave() {
  const group = new THREE.Group();
  const [ACROSS, ALONG] = [130, 80];
  const spots = [];
  const places = [];
  const faces = [];
  for (let row = 0; row <= ALONG; row += 1) {
    for (let column = 0; column <= ACROSS; column += 1) {
      const u = column / ACROSS;
      const v = row / ALONG;
      const [x, y] = curl(u);
      const swell = 1 + Math.sin(v * 17 + u * 9) * 0.035 + Math.sin(v * 41 - u * 23) * 0.014 + Math.sin(u * 57 + v * 7) * 0.008;
      const ragged = u > 0.9 ? Math.sin(v * 63) * (u - 0.9) * 22 : 0;
      spots.push(x * swell, AXIS + (y - AXIS) * swell + ragged, (v - 0.5) * LONG + Math.sin(u * 6 + v * 3) * 1.6);
      places.push(u, v);
      if (row < ALONG && column < ACROSS) {
        const one = row * (ACROSS + 1) + column;
        faces.push(one, one + 1, one + ACROSS + 1, one + 1, one + ACROSS + 2, one + ACROSS + 1);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(places, 2));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  const walls = Array.from({length: 8}, (_, number) => {
    const uniforms = {now: {value: 0}, tone: {value: new THREE.Color(number ? ECHO_HUES[1 + (number - 1) % 6] : 0x2fd08a)}, much: {value: 1 - number * 0.07},
                      light: {value: new THREE.Color(0xfff0c8)}, lightWay: {value: V(0.5, 0.35, -0.8).normalize()}};
    const material = new THREE.ShaderMaterial({
      uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: true,
      vertexShader: `varying vec2 vPlace; varying vec3 vWorld, vNormal_;
        void main() { vPlace = uv; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * world; }`,
      fragmentShader: `uniform float now, much; uniform vec3 tone, light, lightWay; varying vec2 vPlace; varying vec3 vWorld, vNormal_; ${NOISE_GLSL}
        void main() {
          vec2 flow = vec2(vPlace.x * 7.0 - now * 1.6, vPlace.y * 30.0);
          float streak = fbm(flow * vec2(0.7, 1.0) + fbm(flow * 0.5) * 2.0);
          vec3 normal = normalize(vNormal_ + (vec3(grain(flow * 2.0), grain(flow * 2.0 + 7.0), grain(flow * 2.0 + 13.0)) - 0.5) * 0.5);
          vec3 view = normalize(cameraPosition - vWorld);
          float rim = pow(1.0 - abs(dot(normal, view)), 2.5);
          float through = pow(abs(dot(normal, lightWay)), 2.0);              // the light behind shines through the water
          float thin = smoothstep(0.35, 0.95, vPlace.x);
          vec3 colour = tone * (0.12 + through * 0.45 + thin * 0.45 + streak * streak * 0.7);
          colour += light * (through * thin * 0.3 + pow(max(dot(reflect(-view, normal), lightWay), 0.0), 30.0) * 0.9) + tone * rim * 0.6;
          float foam = smoothstep(0.86, 0.99, vPlace.x + (fbm(flow * 2.4) - 0.5) * 0.22) + smoothstep(0.62, 0.8, fbm(flow * vec2(2.5, 1.3))) * thin * 0.45;
          foam += smoothstep(0.07, 0.0, vPlace.x + (fbm(flow * 3.0) - 0.5) * 0.08);
          colour = mix(colour, mix(vec3(0.82, 0.92, 0.92), tone, 0.22), clamp(foam, 0.0, 1.0));
          float ends = smoothstep(0.0, 0.09, vPlace.y + (streak - 0.5) * 0.1) * smoothstep(1.0, 0.91, vPlace.y + (streak - 0.5) * 0.1);
          colour = mix(colour * vec3(0.5, 0.62, 0.7), colour, smoothstep(0.02, 0.45, vPlace.x));      // dark and deep at the foot
          float solid = clamp(0.82 + rim * 0.2 + foam * 0.4 + streak * 0.1, 0.0, 1.0);
          gl_FragColor = vec4(colour * mix(0.75, 1.0, much), solid * ends * mix(0.6, 1.0, much));
        }`,
    });
    const wall = new THREE.Mesh(shape, material);
    wall.frustumCulled = false;
    wall.renderOrder = 2;
    group.add(wall);
    return {wall, uniforms};
  });
  const SPRAY = 900;
  const spray = buildDust(SPRAY * walls.length, {size: 0.34, glow: false});
  group.add(spray);
  const white = new THREE.Color();
  // `rise` 0 to 1 the first wave comes up; `count` how many stand by now
  function show(t, age, echo) {
    walls.forEach(({wall, uniforms}, number) => {
      const own = age - number * echo * 0.7;
      const rise = smooth(0, 1.7, own);
      wall.visible = own > 0;
      wall.position.set(0, (rise - 1) * 70, -number * WAVE_GAP);
      wall.scale.setScalar((1 - number * 0.028) * (0.55 + rise * 0.45));
      uniforms.now.value = t - number * echo;
      const [x, y] = curl(1);
      for (let grain = 0; grain < SPRAY; grain += 1) {
        const life = (hash(grain + number) + (t - number * echo) * 0.7) % 1;
        const u = 0.95 + hash(grain * 1.3) * 0.08;
        const [px, py] = curl(Math.min(1, u));
        const s = wall.scale.x;
        spray.put(number * SPRAY + grain, (px - life * 5 * hash(grain * 2.1)) * s, wall.position.y + (py - life * life * 20) * s, wall.position.z + (hash(grain * 3.7) - 0.5) * LONG * 0.9 * s,
                  own > 0.6 ? (1 - life) * (0.4 + hash(grain * 5.3)) : 0, white.set(ECHO_HUES[number % ECHO_HUES.length]).lerp(new THREE.Color(0xffffff), 0.5));
      }
    });
    spray.finish();
  }
  return {group, show};
}

// The pattern grows upward: columns of crystal on its rings, ribs that meet overhead as stars; then it sounds once and rains away
export function buildCathedral(random) {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({color: 0xbfe0e4, roughness: 0.12, metalness: 0.45, flatShading: true, transparent: true, opacity: 0.9, emissive: 0x3a9aa8, emissiveIntensity: 0.3});
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvec4 at_ = vec4(position, 1.0);\n#ifdef USE_INSTANCING\nat_ = instanceMatrix * at_;\n#endif\nvAt = at_.xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt; ${NOISE_GLSL}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float flaw = fbm(vec2((vAt.x + vAt.z) * 0.8, vAt.y * 0.23));
        float band = smoothstep(0.04, 0.0, abs(fract(vAt.y * 0.13) - 0.5));
        totalEmissiveRadiance *= 0.2 + pow(flaw, 3.0) * 4.0 + band * 1.6 + pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0) * 1.6;
        totalEmissiveRadiance = mix(totalEmissiveRadiance, totalEmissiveRadiance.bgr, smoothstep(8.0, 40.0, vAt.y));`);
  };
  const shaft = mergeGeometries([new THREE.CylinderGeometry(0.75, 1, 0.9, 6).translate(0, 0.45, 0).toNonIndexed(), new THREE.ConeGeometry(0.75, 0.1, 6).translate(0, 0.95, 0).toNonIndexed()]);
  const rings = [[19, 10, 24, 1.5], [33, 16, 40, 1.8], [50, 22, 30, 1.6]];
  const tops = rings.map(([radius, count, high]) => Array.from({length: count}, (_, number) => {
    const angle = (number + 0.5) / count * Math.PI * 2;
    return V(Math.sin(angle) * radius, high, Math.cos(angle) * radius);
  }));
  const columnList = [];
  rings.forEach(([, , , thick], ring) => tops[ring].forEach((top, number) => {
    columnList.push({ring, x: top.x, z: top.z, high: top.y * (number % 2 ? 1 : 1.12), thick, turn: random() * 6});
    for (let small = 0; small < 4; small += 1) columnList.push({ring, x: top.x + (random() - 0.5) * 5, z: top.z + (random() - 0.5) * 5, high: top.y * (0.12 + random() * 0.4), thick: thick * (0.3 + random() * 0.35), turn: random() * 6});
  }));
  const columns = new THREE.InstancedMesh(shaft, stone, columnList.length);
  columns.frustumCulled = false;
  group.add(columns);
  // ribs: arches between neighbours, and great ones that meet over the middle
  const ribList = [];
  const rib = (from, to, rise, thick, order) => {
    const middle = from.clone().add(to).multiplyScalar(0.5);
    middle.y = Math.max(from.y, to.y) + rise;
    const tube = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, middle, to), 30, thick, 6);
    const mesh = new THREE.Mesh(tube, stone);
    mesh.frustumCulled = false;
    group.add(mesh);
    ribList.push({mesh, order, total: tube.index.count});
  };
  tops.forEach((list, ring) => list.forEach((top, number) => rib(top, list[(number + 1) % list.length], 5 + ring * 2, 0.4, ring * 0.25)));
  tops[1].forEach((top, number) => { if (number % 2 === 0) rib(top, tops[1][(number + 6) % 16], 18, 0.5, 0.6); });
  tops[0].forEach((top, number) => rib(top, tops[1][Math.round(number * 1.6) % 16], 6, 0.3, 0.5));
  tops[2].forEach((top, number) => { if (number % 2 === 0) rib(top, tops[1][Math.floor(number * 16 / 22)], 9, 0.3, 0.7); });
  const RAIN = 9000;
  const rain = buildDust(RAIN, {size: 0.85});
  group.add(rain);
  const spot = new THREE.Object3D();
  const colour = new THREE.Color();
  const BELL = 5.6;
  const FALL = 7.4;
  // `age`: seconds since the event began
  function show(age, beat) {
    const fall = smooth(FALL, FALL + 2.4, age);
    columnList.forEach((item, index) => {
      const grown = smooth(item.ring * 0.7, item.ring * 0.7 + 2.6, age) * (1 - smooth(FALL + (2 - item.ring) * 0.35, FALL + 1.8 + (2 - item.ring) * 0.35, age));
      spot.position.set(item.x, 0, item.z);
      spot.rotation.set(0, item.turn, 0);
      spot.scale.set(item.thick * (grown > 0.01 ? 1 : 0), Math.max(0.01, item.high * grown), item.thick * (grown > 0.01 ? 1 : 0));
      spot.updateMatrix();
      columns.setMatrixAt(index, spot.matrix);
    });
    columns.instanceMatrix.needsUpdate = true;
    for (const {mesh, order, total} of ribList) {
      const share = smooth(2.3 + order * 1.6, 3.7 + order * 1.6, age) * (1 - smooth(FALL - 0.2 + (1 - order) * 0.6, FALL + 0.8 + (1 - order) * 0.6, age));
      mesh.geometry.setDrawRange(0, Math.floor(total / 36 * share) * 36);
      mesh.visible = share > 0;
    }
    stone.emissiveIntensity = 0.28 + beat * 0.2 + (age > BELL ? Math.exp(-(age - BELL) * 1.3) * 1.6 : 0);
    for (let number = 0; number < RAIN; number += 1) {
      const item = columnList[number % columnList.length];
      const high = item.high * hash(number * 1.7);
      const gone = age - FALL - hash(number * 2.3) * 1.6 - (1 - high / 60) * 0.3;
      const y = Math.max(0.1, high - (gone > 0 ? 2.4 * gone * gone + gone * 2.5 : 0));
      colour.set(ECHO_HUES[number % 3 ? 0 : 1 + number % 6]).lerp(new THREE.Color(0xffc4a0), 0.45);
      rain.put(number, item.x + (hash(number * 3.1) - 0.5) * (4 + Math.max(0, gone) * 3), y, item.z + (hash(number * 4.9) - 0.5) * (4 + Math.max(0, gone) * 3),
               gone > -0.15 && age < FALL + 5.5 ? (y > 0.11 ? 1 : 0.6 * clamp(1 - (age - FALL - 3) / 2.5)) : 0, colour, 0.9);
    }
    rain.finish();
    return {bell: age > BELL ? age - BELL : -1, fall};
  }
  return {group, show, BELL};
}
