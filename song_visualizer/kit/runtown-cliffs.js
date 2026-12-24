// The gorge the town leaps: cliffs of layered rock with ledges that jut out, roots that hang from the rim, a waterfall,
// and the slab of the near rim that breaks away under the last house.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix} from "./song.js";

const {PI, sin, cos, abs, floor, max, min} = Math;
const LONG = 260;
const DEEP = 52;
// The ragged line of the rim, the same as the one cut into the earth
export const rimAt = (z) => sin(z * 0.31) * 3 + sin(z * 1.13) * 1.2;

// One cliff: layer under layer, each jutting out a little further or less, with a flat ledge on top. `way` +1 faces to +x
function buildWall(random, way, share) {
  const positionList = [];
  const colourList = [];
  const colour = new THREE.Color();
  const columns = 170;
  const layerList = [0];
  while (layerList.at(-1) < DEEP) layerList.push(layerList.at(-1) + 1.4 + random() * 4.2);
  const zList = Array.from({length: columns + 1}, (_, column) => -LONG / 2 + (column / columns) * LONG + (column && column < columns ? (random() - 0.5) * 1.1 : 0));
  // each layer's face is three rows of broken rock points; buttresses run down through all of them, the layers dip and rise
  const depthAt = (layer, z) => (layer ? layerList[layer] + sin(z * 0.047 + layer * 1.7) * 0.9 + sin(z * 0.19 + layer) * 0.35 : 0);
  const faceList = layerList.slice(1).map((_, layer) => [0, 0.5, 1].map((down) => zList.map((z, column) => {
    const buttress = sin(z * 0.13) * 2 + sin(z * 0.37 + 1.3) * 1.2;
    const out = layer || down ? layer * 0.3 + buttress * min(1, (layer + down) * 0.5) + (down - (layer % 3 === 1 ? 0 : 0.7)) * 0.7 + (random() - 0.5) * 1.5 : 0;
    const y = -mix(depthAt(layer, z), depthAt(layer + 1, z), down) + (down === 0.5 ? (random() - 0.5) * 0.8 : 0);
    return [rimAt(z) * share + way * out, column % 2 || !down || down === 1 ? y : y + 0.3, z];
  })));
  const quad = (a, b, c, d, shade) => {
    for (const point of [a, b, c, a, c, d]) {
      positionList.push(...point);
      colourList.push(shade.r, shade.g, shade.b);
    }
  };
  const toneList = [0x7a5038, 0x563a30, 0x8e6446, 0x4a322c, 0x7e5840, 0x674430];
  faceList.forEach((rowList, layer) => {
    const tone = toneList[(layer * 5) % toneList.length];
    const fade = max(0.1, 1 - layerList[layer] / DEEP);
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < 2; row += 1) {
        colour.set(tone).offsetHSL(0, 0, (random() - 0.5) * 0.07).multiplyScalar(fade * (1 + sin(column * 0.23 + layer) * 0.2));
        quad(rowList[row][column], rowList[row][column + 1], rowList[row + 1][column + 1], rowList[row + 1][column], colour);
      }
      if (layer) {      // the ledge: lighter, with green on the higher ones
        const above = faceList[layer - 1][2];
        colour.set(layer < 5 && sin(column * 0.31 + layer * 2) > 0.3 ? 0x55603a : 0xa88a6a).multiplyScalar(fade);
        quad(above[column], above[column + 1], rowList[0][column + 1], rowList[0][column], colour);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colourList, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function buildRoots(random, way, share) {
  const list = [];
  for (let root = 0; root < 70; root += 1) {
    const z = (random() - 0.5) * 110;
    const x = rimAt(z) * share;
    const long = 2 + random() ** 2 * 9;
    const pointList = [new THREE.Vector3(x - way * 0.6, -0.15, z), new THREE.Vector3(x + way * (0.5 + random() * 0.5), -0.8, z + (random() - 0.5))];
    for (let step = 1; step <= 3; step += 1) pointList.push(new THREE.Vector3(x + way * (0.5 + random() * 1.6), -0.8 - (long * step) / 3, z + (random() - 0.5) * 2.4));
    const curve = new THREE.CatmullRomCurve3(pointList);
    list.push(new THREE.TubeGeometry(curve, 16, 0.05 + random() * 0.12, 4));
  }
  return mergeGeometries(list);
}

export function buildCliffs(random, shared) {
  const rock = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide});
  const bark = new THREE.MeshStandardMaterial({color: 0x4a3424, roughness: 1});
  const sideList = [[1, 1], [-1, 0.6]].map(([way, share]) => {
    const group = new THREE.Group();
    const wall = new THREE.Mesh(buildWall(random, way, share), rock);
    wall.receiveShadow = true;
    group.add(wall, new THREE.Mesh(buildRoots(random, way, share), bark));
    return group;
  });
  // the gorge bends away: a third wall closes the view along it
  const end = new THREE.Mesh(buildWall(random, 1, 0.3), rock);
  end.rotation.y = -PI / 2;
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(160, 900).rotateX(-PI / 2), new THREE.MeshBasicMaterial({color: 0x060a16, fog: false}));
  // the river far below, a thin line with the moon on it
  const river = new THREE.Mesh(new THREE.PlaneGeometry(9, 700, 4, 120).rotateX(-PI / 2), new THREE.MeshBasicMaterial({color: 0x35587e, fog: false}));
  const flow = river.geometry.attributes.position;
  for (let index = 0; index < flow.count; index += 1) flow.setX(index, flow.getX(index) + sin(flow.getZ(index) * 0.045) * 9 + sin(flow.getZ(index) * 0.13) * 3);

  // the waterfall: streaks of falling water that glow a little in the moon
  const fallMaterial = new THREE.ShaderMaterial({uniforms: {now: shared.now}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; vec3 place = position; place.x *= 1.0 + (1.0 - uv.y) * 0.9;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0); }`,
    fragmentShader: `uniform float now; varying vec2 vUv;
      float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float streak = grain(vec2(vUv.x * 26.0, vUv.y * 5.0 + now * 3.2)) * 0.65 + grain(vec2(vUv.x * 60.0, vUv.y * 14.0 + now * 7.0)) * 0.35;
        float side = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        float much = side * smoothstep(0.28, 0.75, streak + (vUv.y - 0.6) * 0.25) * smoothstep(0.0, 0.3, vUv.y);
        gl_FragColor = vec4(mix(vec3(0.3, 0.45, 0.7), vec3(0.85, 0.92, 1.0), smoothstep(0.45, 0.85, streak)), much * 0.92);
      }`});
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(7, 40, 1, 20).translate(0, -20, 0).rotateY(-PI / 2), fallMaterial);

  const group = new THREE.Group();
  group.add(...sideList, end, bottom, fall, river);
  const show = (span) => {
    group.visible = Boolean(span);
    if (!span) return;
    sideList[0].position.x = span[0];
    sideList[1].position.x = span[1];
    bottom.position.set((span[0] + span[1]) / 2, -DEEP + 1, 0);
    end.position.set((span[0] + span[1]) / 2, 0, -122);
    river.position.set((span[0] + span[1]) / 2, -DEEP + 2, 0);
    fall.position.set(span[1] + rimAt(-17) * 0.6 - 2.6, -0.1, -17);
  };

  // the slab that breaks off the near rim: blocks that sit as one until `age` 0, then each falls its own way
  const slab = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0x7a5640, roughness: 1, flatShading: true}), 150);
  slab.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const breakOff = (span, age, bite) => {
    slab.visible = Boolean(span) && age > 0 && age < 6;
    if (!slab.visible) return;
    for (let index = 0; index < slab.count; index += 1) {
      const [a, b, c] = [0.618, 0.414, 0.732].map((step) => ((index + 1) * step) % 1);
      const z = (a - 0.5) * 26;
      const fallen = max(0, age - abs(z) * 0.03 - b * 0.5);
      const size = 0.6 + c * 1.5;
      dummy.position.set(span[0] + rimAt(z) - b * bite + fallen * (1 + a * 2.5), -0.6 - size * 0.4 - 6 * fallen * fallen - c * 1.2, z);
      dummy.rotation.set(fallen * (a - 0.5) * 6 + a, b * 6, fallen * (c - 0.3) * 5);
      dummy.scale.set(size * 1.2, size * 0.8, size);
      dummy.updateMatrix();
      slab.setMatrixAt(index, dummy.matrix);
    }
    slab.instanceMatrix.needsUpdate = true;
  };
  const all = new THREE.Group();
  all.add(group, slab);
  return {group: all, show, breakOff};
}
