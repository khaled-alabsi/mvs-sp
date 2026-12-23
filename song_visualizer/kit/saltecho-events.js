// The cathedral that grows out of the pattern, sounds once like a bell and falls as warm salt rain.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";
import {NOISE_GLSL, buildDust} from "./saltecho-grains.js";
import {ECHO_HUES, buildSaltMaterial} from "./saltecho-world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => (((Math.sin(number * 127.1) * 43758.5453) % 1) + 1) % 1;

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
  columns.boundingSphere = new THREE.Sphere(V(0, 20, 0), 70);                // fixed, so the drawing order is the same in any order of frames
  group.add(columns);
  // ribs: arches between neighbours, and great ones that meet over the middle
  const ribList = [];
  const carved = buildSaltMaterial(0xe6d6d2, {flatShading: true, emissive: 0x2a3a48, roughness: 0.45});
  const rib = (from, to, rise, thick, order) => {
    const middle = from.clone().add(to).multiplyScalar(0.5);
    middle.y = Math.max(from.y, to.y) + rise;
    const curve = new THREE.QuadraticBezierCurve3(from, middle, to);
    const wide = thick * 3.2;
    const tube = new THREE.TubeGeometry(curve, 30, wide, 12);
    // carved salt: flutes that run along the arch and swelling beads that run round it
    const points = tube.attributes.position;
    const at = V();
    for (let step = 0; step <= 30; step += 1) {
      const heart = curve.getPointAt(step / 30);
      for (let around = 0; around <= 12; around += 1) {
        const index = step * 13 + around;
        const swell = 0.72 + (around % 2) * 0.3 + Math.max(0, Math.sin(step * 1.25)) ** 4 * 0.45 + hash(step * 31 + around % 12) * 0.12;
        at.fromBufferAttribute(points, index).sub(heart).multiplyScalar(swell).add(heart);
        points.setXYZ(index, at.x, at.y, at.z);
      }
    }
    tube.computeVertexNormals();
    const mesh = new THREE.Mesh(tube, carved);
    mesh.frustumCulled = false;
    group.add(mesh);
    ribList.push({mesh, order, total: tube.index.count});
  };
  tops.forEach((list, ring) => list.forEach((top, number) => rib(top, list[(number + 1) % list.length], 5 + ring * 2, 0.4, ring * 0.25)));
  tops[1].forEach((top, number) => { if (number % 2 === 0) rib(top, tops[1][(number + 6) % 16], 18, 0.5, 0.6); });
  tops[0].forEach((top, number) => rib(top, tops[1][Math.round(number * 1.6) % 16], 6, 0.3, 0.5));
  tops[2].forEach((top, number) => { if (number % 2 === 0) rib(top, tops[1][Math.floor(number * 16 / 22)], 9, 0.3, 0.7); });
  const RAIN = 9000;
  const rain = buildDust(RAIN, {size: 0.42});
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
      mesh.geometry.setDrawRange(0, Math.floor(30 * share) * (total / 30));
      mesh.visible = share > 0;
    }
    stone.emissiveIntensity = 0.28 + beat * 0.2 + (age > BELL ? Math.exp(-(age - BELL) * 1.3) * 1.6 : 0);
    for (let number = 0; number < RAIN; number += 1) {
      // one grain in four falls over the middle, round whoever stands there
      const item = number % 4 ? columnList[number % columnList.length] : {x: (hash(number * 8.3) - 0.5) * 24, z: (hash(number * 6.7) - 0.5) * 24, high: 34};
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
