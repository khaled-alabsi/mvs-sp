// The giant heart of dark red glass in its cage of thorns: ventricles and atria, the great vessels, lit veins, and its shards when it bursts.
import * as THREE from "three";
import {NOISE_GLSL, buildField, buildGather, buildSkinShape, walkSkin} from "./thorns-body.js";
import {clamp, mix} from "./song.js";

const VESSELS = [
  {points: [[0.05, 0.9, -0.1], [0.15, 2.3, 0], [-0.25, 3.15, -0.1], [-1.15, 3.2, -0.4], [-1.75, 2.5, -0.65], [-1.75, 1.2, -0.85], [-1.55, -0.2, -0.9]], wide: 0.56},
  {points: [[0.05, 3.05, -0.05], [0.25, 3.8, 0.05], [0.35, 4.35, 0.1]], wide: 0.24},
  {points: [[-0.55, 3.35, -0.2], [-0.6, 4.05, -0.2], [-0.75, 4.55, -0.15]], wide: 0.2},
  {points: [[-1.15, 3.25, -0.4], [-1.45, 3.9, -0.45], [-1.85, 4.3, -0.45]], wide: 0.19},
  {points: [[0.35, 0.7, 0.75], [0.25, 1.75, 0.95], [-0.45, 2.45, 0.7], [-1.2, 2.55, 0.2]], wide: 0.5},
  {points: [[-0.45, 2.45, 0.7], [-0.35, 2.75, -0.2], [0.25, 2.8, -0.8]], wide: 0.3},
  {points: [[1.45, 1.3, -0.2], [1.6, 2.4, -0.3], [1.7, 3.4, -0.35]], wide: 0.44},
  {points: [[1.45, 0.8, -0.55], [1.6, -0.2, -0.85], [1.75, -1.1, -0.95]], wide: 0.4},
  {points: [[-1.2, 1.4, -0.55], [-2.2, 1.6, -0.7], [-2.75, 1.45, -0.8]], wide: 0.24},
];

const PARTS = [
  {a: [0.15, 0.25, 0], b: [-0.95, -2.35, 0.25], ra: 1.75, rb: 0.3},
  {a: [-0.55, 0.45, -0.1], b: [-1.05, -1.6, 0.15], ra: 1.35, rb: 0.55},
  {a: [0.75, 0.15, 0.4], b: [-0.35, -1.65, 0.6], ra: 1.15, rb: 0.38},
  {a: [-1.05, 1.25, -0.25], b: [-1.45, 1, 0.15], ra: 0.8, rb: 0.45},
  {a: [1.25, 1.15, 0], b: [1.15, 0.6, 0.35], ra: 0.92, rb: 0.7},
  {a: [1.25, 1.1, 0.35], b: [0.55, 1.35, 1], ra: 0.5, rb: 0.2},
  {a: [-0.1, 0.9, 0.1], b: [0.3, 0.5, 0.3], ra: 1.2, rb: 1},
];

// Glass that glows from inside: light that moves behind the surface, a bright rim, and fire when the song wants it
function buildGlass(uniforms) {
  const material = new THREE.MeshPhysicalMaterial({color: 0x46020c, roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.16});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest, vEyeWay;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position; vEyeWay = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRest, vEyeWay; uniform float uTime, uBeat, uBlaze;${NOISE_GLSL}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec3 into = -normalize(vEyeWay);
        float inner = 0.0;
        for (int step = 1; step <= 3; step += 1) {
          vec3 p = vRest + into * float(step) * 0.42;
          float web = 1.0 - abs(noise3(p * 1.5 + vec3(0.0, -uTime * (0.35 + uBlaze * 2.0), 0.0)) * 2.0 - 1.0);
          inner += pow(web, 7.0) / float(step);
        }
        float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.6);
        vec3 hot = mix(vec3(1.0, 0.05, 0.08), vec3(1.0, 0.45, 0.07), uBlaze);
        totalEmissiveRadiance += hot * (inner * (0.16 + uBeat * 0.75 + uBlaze * 1.0) + rim * (0.16 + uBeat * 0.4) + 0.008 + uBeat * 0.015);`);
  };
  material.customProgramCacheKey = () => "heart";

  return material;
}

export function buildHeart(random) {
  const group = new THREE.Group();
  const beating = new THREE.Group();
  const uniforms = {uTime: {value: 0}, uBeat: {value: 0}, uBlaze: {value: 0}};
  const field = buildField(PARTS.map((part) => ({...part, blend: 0.42})));
  const shape = buildSkinShape(field, [-3, -3, -2.4], [3, 2.6, 2.6], 0.09);
  const glass = buildGlass(uniforms);
  const flesh = new THREE.Mesh(shape, glass);
  flesh.castShadow = true;
  beating.add(flesh);

  // 1. The great vessels, open at their ends
  const rimMaterial = new THREE.MeshPhysicalMaterial({color: 0x6a0614, roughness: 0.12, clearcoat: 1, emissive: 0x500208});
  const holeMaterial = new THREE.MeshBasicMaterial({color: 0x120003, side: THREE.DoubleSide});
  for (const {points, wide} of VESSELS) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, "centripetal");
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, wide, 22), glass);
    tube.castShadow = true;
    beating.add(tube);
    const end = curve.getPoint(1);
    const way = curve.getTangent(1);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(wide * 0.9, wide * 0.2, 10, 26), rimMaterial);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(wide * 0.85, 26), holeMaterial);
    for (const part of [lip, hole]) {
      part.position.copy(end);
      part.lookAt(end.clone().add(way));
      beating.add(part);
    }
  }

  // 2. The veins that run down over it, lit from within, with pulses that travel along them
  const gather = buildGather();
  const veinStarts = [[0.2, 1.6, 1.4], [-1, 0.9, 1.4], [1.3, 0.3, 1.4], [-2, 0.6, 0.2], [0.2, 1.3, -1.6], [-1.2, 0.5, -1.7], [1.4, 0.2, -1.1], [0.6, 0.7, 1.7], [-0.4, 0.3, 1.9]];
  for (const start of veinStarts) {
    for (let branch = 0; branch < 3; branch += 1) {
      const from = start.map((value) => value + (random() - 0.5) * (branch ? 0.9 : 0));
      const {pointList} = walkSkin(field, from, random, {steps: branch ? 12 : 22, step: 0.19, lift: 0.025, wind: 0.35});
      const down = pointList[0][1] < pointList.at(-1)[1] ? [...pointList].reverse() : pointList;
      gather.tube(down, (share) => (branch ? 0.028 : 0.055) * (1 - share * 0.8), 8, () => [1, 1, 1]);
    }
  }
  const veins = new THREE.Mesh(gather.finish(), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "attribute float aAlong; varying float vAlong; varying vec3 vN; void main() { vAlong = aAlong; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime, uBeat, uBlaze; varying float vAlong; varying vec3 vN;
      void main() {
        float run = pow(0.5 + 0.5 * sin(vAlong * 11.0 - uTime * 9.0), 6.0);
        vec3 colour = mix(vec3(0.34, 0.004, 0.03), vec3(1.0, 0.45, 0.08), smoothstep(0.25, 1.0, uBlaze));
        float side = 0.25 + 0.75 * abs(vN.z) * abs(vN.z);
        gl_FragColor = vec4(colour * side * (0.45 + run * (0.5 + uBeat * 2.4) + uBeat * 0.6 + uBlaze), 1.0);
      }`,
  }));
  beating.add(veins);

  // 3. The cage: thorn vines wound round it, rooted in the ice
  const cageGather = buildGather();
  const steel = () => [0.11, 0.115, 0.15];
  for (let number = 0; number < 7; number += 1) {
    const turn = (number / 7) * Math.PI * 2;
    const sway = (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.7);
    const pointList = Array.from({length: 46}, (_, place) => {
      const share = place / 45;
      const high = -4.5 + share * 10.2;
      const round = turn + sway * share * 2.2;
      const radius = Math.sin(Math.PI * clamp(share * 0.86 + 0.08)) * 4.3 + Math.sin(share * 23 + number) * 0.16;
      return [Math.cos(round) * radius, high, Math.sin(round) * radius];
    });
    cageGather.tube(pointList, (share) => mix(0.15, 0.04, share), 6, steel);
    for (let place = 1; place < 45; place += 2) {
      const p = pointList[place];
      cageGather.thorn(p, [p[0] + (random() - 0.5) * 3, random() - 0.4, p[2] + (random() - 0.5) * 3], [0, -1, 0], 0.35 + random() * 0.5, 0.08, (share) => (share ? [0.55, 0.3, 0.36] : steel()));
    }
  }
  const cage = new THREE.Mesh(cageGather.finish(), new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.3, metalness: 0.9}));
  cage.castShadow = true;

  // 4. The shards of a burst: they fly out and come back together
  const shardShape = new THREE.IcosahedronGeometry(0.34, 0);
  shardShape.scale(1.3, 0.3, 0.75);
  const shards = new THREE.InstancedMesh(shardShape, new THREE.MeshPhysicalMaterial({color: 0x4a020a, roughness: 0.06, metalness: 0.2, clearcoat: 1, emissive: 0x5a0604, emissiveIntensity: 0.8}), 260);
  const spots = shape.attributes.position;
  const shardList = Array.from({length: 260}, () => {
    const at = Math.floor(random() * spots.count);
    const from = new THREE.Vector3(spots.getX(at), spots.getY(at), spots.getZ(at));
    const way = from.clone().normalize().add(new THREE.Vector3(random() - 0.5, random() - 0.3, random() - 0.5)).normalize();
    return {from, way, far: 3 + random() * 9, size: 0.5 + random() * 1.1, spin: [random() * 6, random() * 6]};
  });
  shards.frustumCulled = false;
  shards.visible = false;
  group.add(beating, cage, shards);

  const place = new THREE.Object3D();
  // `squeeze` 1 at the moment of the beat, `burst` 0 whole and 1 flown apart
  const show = (t, {beat, squeeze, blaze, burst}) => {
    uniforms.uTime.value = t;
    uniforms.uBeat.value = beat;
    uniforms.uBlaze.value = blaze;
    beating.visible = burst < 0.04;
    beating.scale.set(1 - squeeze * 0.11, 1 - squeeze * 0.07 + blaze * 0.03, 1 - squeeze * 0.11);
    beating.scale.multiplyScalar(1.12 + blaze * 0.08);
    shards.visible = !beating.visible;
    if (!shards.visible) return;
    shardList.forEach((shard, number) => {
      place.position.copy(shard.from).addScaledVector(shard.way, shard.far * burst);
      place.rotation.set(shard.spin[0] + t * 3 * burst, shard.spin[1] + t * 2, 0);
      place.scale.setScalar(shard.size);
      place.updateMatrix();
      shards.setMatrixAt(number, place.matrix);
    });
    shards.instanceMatrix.needsUpdate = true;
  };

  return {group, show};
}
