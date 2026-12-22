// The empty throne under the hanging crown: stepped, high, of dark stone and iron, with gilded edges. Dust jumps off it on the kick, cracks climb it,
// its gold turns to rust, and a falling crown breaks it apart.
import * as THREE from "three";
import {buildHallStone, NOISE} from "./throne.js";
import {clamp} from "./song.js";

const MIDDLE = -2;               // where along the nave it stands
const DUST = 1500;

export function buildThrone(random) {
  const uniforms = {split: {value: 0}, rust: {value: 0}, pulse: {value: 0}};
  // the hall's dressed stone, with glowing cracks that climb from the floor
  const stone = buildHallStone(0x4a4254, 0.72);
  const dressed = stone.onBeforeCompile;
  stone.onBeforeCompile = (shader) => {
    dressed(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vThrone;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvThrone = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float split, pulse; varying vec3 vThrone;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        if (split > 0.001) {
          // slanted through the stone, so that no face of a block shows them as stripes
          vec2 spot_ = vec2(vThrone.x + vThrone.y * 0.7, vThrone.z - vThrone.y * 0.8);
          float line = abs(thCloud(spot_ * 0.42 + thCloud(spot_ * 1.3) * 0.7) - 0.5);
          float branch = abs(thCloud(spot_ * 0.95 + 11.0) - 0.5);
          float reach = smoothstep(0.0, 2.0, split * 16.0 - vThrone.y - thCloud(spot_ * 0.6) * 4.0);
          float open = max(smoothstep(0.02, 0.005, line), smoothstep(0.012, 0.002, branch)) * reach;
          totalEmissiveRadiance += vec3(1.5, 0.34, 0.02) * open * (0.5 + pulse * 1.1);
        }`);
  };
  stone.customProgramCacheKey = () => "throne stone";
  const iron = new THREE.MeshStandardMaterial({color: 0x3a3230, metalness: 0.92, roughness: 0.4});
  const gold = new THREE.MeshStandardMaterial({color: 0xd9a548, metalness: 1, roughness: 0.3});
  gold.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vTrim;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTrim = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float rust; varying vec3 vTrim; float trimRust;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        trimRust = smoothstep(0.0, 0.15, thCloud(vTrim.xy * 0.9 + vTrim.z) - 0.85 + rust * 0.7) * step(0.01, rust);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.05, 0.015) * (0.5 + thSoft(vTrim.xy * 9.0)), trimRust);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, trimRust);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - trimRust * 0.6;");
  };

  const group = new THREE.Group();
  const pieceList = [];
  const add = (geometry, material, x, y, z, turn = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z + MIDDLE);
    mesh.rotation.set(...turn);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    pieceList.push({mesh, home: mesh.position.clone(), turn: mesh.rotation.clone(),
                    speed: new THREE.Vector3(x * (1.5 + random() * 2) + (random() - 0.5) * 16, 8 + random() * 22, z * 1.5 + (random() - 0.5) * 24),
                    spin: [random() * 8 - 4, random() * 6 - 3, random() * 8 - 4]});
    return mesh;
  };
  const box = (wide, high, deep) => new THREE.BoxGeometry(wide, high, deep);
  // 1. Three broad steps of single blocks, each step's edge gilded
  [[10.2, 0], [8.6, 1], [7, 2]].forEach(([far, level]) => {
    const count = 12 - level * 2;
    for (let number = 0; number < count; number += 1) {
      const angle = (number / count) * Math.PI * 2 + level * 0.3;
      const wide = 2 * far * Math.sin(Math.PI / count) - 0.08;
      const near = level === 2 ? 1.6 : far - 2.6;
      const shape = new THREE.Shape([[-wide / 2, far * Math.cos(Math.PI / count)], [wide / 2, far * Math.cos(Math.PI / count)], [wide / 2 * near / far, near], [-wide / 2 * near / far, near]]
        .map(([x, z]) => new THREE.Vector2(x, z)));
      const geometry = new THREE.ExtrudeGeometry(shape, {depth: 0.78, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2}).rotateX(Math.PI / 2).translate(0, 0.86, 0);
      add(geometry, stone, 0, level * 0.9, 0, [0, angle, 0]);
      add(box(wide * 0.96, 0.14, 0.14).translate(0, 0.9, far * Math.cos(Math.PI / count) + 0.06), gold, 0, level * 0.9, 0, [0, angle, 0]);
    }
  });
  // 2. The seat and its arms
  add(box(6.6, 2.4, 4.6), stone, 0, 3.9, -0.6);
  add(box(7, 0.4, 5), stone, 0, 5.3, -0.6);
  add(box(6.2, 0.16, 0.16), gold, 0, 5.3, 1.95);
  for (const side of [-1, 1]) {
    add(box(1.3, 2.3, 4.6), stone, side * 3.5, 6.5, -0.6);
    add(box(1.6, 0.45, 5.2), iron, side * 3.5, 7.85, -0.4);
    add(new THREE.SphereGeometry(0.62, 24, 16), gold, side * 3.5, 8.35, 2);
    for (const y of [5.9, 6.5, 7.1]) add(box(0.9, 0.16, 0.16), iron, side * 3.5, y, 1.78);
    for (let number = 0; number < 4; number += 1) add(new THREE.ConeGeometry(0.22, 0.5, 8).rotateX(Math.PI / 2), iron, side * (0.6 + number * 0.75), 3.9, 1.78);
  }
  // 3. The high back: a pointed stone slab in courses, its edge ribbed with gold and set with iron blades
  const half = 3.7;
  const widthAt = (y) => (y < 11 ? half : half * Math.max(0, 1 - ((y - 11) / 4.6) ** 1.7));
  for (let low = 2.7; low < 15.4; low += 1.55) {
    const high = Math.min(15.6, low + 1.48);
    const shape = new THREE.Shape([[-widthAt(low), low], [widthAt(low), low], [widthAt(high) + 0.02, high], [-widthAt(high) - 0.02, high]].map(([x, y]) => new THREE.Vector2(x, y - low)));
    add(new THREE.ExtrudeGeometry(shape, {depth: 1.1, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.09, bevelSegments: 2}), stone, 0, low, -4);
  }
  for (const side of [-1, 1]) {
    const edge = [2.9, 6, 9, 11, 12.4, 13.7, 14.8, 15.6].map((y) => new THREE.Vector3(side * widthAt(y), y - 9, 0));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 80, 0.17, 10), gold, 0, 9, -2.8);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge.map((point) => point.clone().multiply(new THREE.Vector3(0.66, 0.9, 1)))), 80, 0.09, 8), gold, 0, 9, -2.78);
    for (const [y, long] of [[7.5, 1.7], [9.4, 2.1], [11.3, 2.5], [13, 2]]) add(new THREE.ConeGeometry(0.3, long, 4).translate(0, long / 2, 0), iron, side * (widthAt(y) + 0.1), y, -3.4, [0, 0, -side * 0.75]);
    // two iron-capped posts beside the back
    add(new THREE.CylinderGeometry(0.5, 0.62, 8.4, 8), stone, side * 4.6, 6.9, -3.4);
    add(new THREE.ConeGeometry(0.72, 2.8, 8), iron, side * 4.6, 12.5, -3.4);
    add(new THREE.TorusGeometry(0.62, 0.14, 8, 24).rotateX(Math.PI / 2), gold, side * 4.6, 11.1, -3.4);
  }
  add(new THREE.ConeGeometry(0.34, 2.6, 4).translate(0, 1.3, 0), iron, 0, 15.3, -3.4);
  add(new THREE.TorusGeometry(1.25, 0.16, 12, 48), gold, 0, 11.2, -2.82);
  add(new THREE.OctahedronGeometry(0.6).scale(1, 1.6, 0.5), new THREE.MeshPhysicalMaterial({color: 0x8a0c22, metalness: 0.35, roughness: 0.05, clearcoat: 1, flatShading: true,
                                                                                           emissive: 0x5a0612}), 0, 11.2, -2.75);

  // 4. Dust that jumps off the steps and the seat on every beat
  const spots = new Float32Array(DUST * 3);
  for (let index = 0; index < DUST; index += 1) {
    const level = Math.floor(random() * 4);
    const far = level === 3 ? random() * 3.4 : [10, 8.4, 6.8][level] - random() * 1.4;
    const angle = random() * Math.PI * 2;
    spots.set([Math.sin(angle) * far, level === 3 ? 5.6 : 0.95 + level * 0.9, MIDDLE + Math.cos(angle) * far * (level === 3 ? 0.6 : 1)], index * 3);
  }
  const dustShape = new THREE.BufferGeometry();
  dustShape.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  const dustUniforms = {age: {value: 9}, power: {value: 0}};
  const dust = new THREE.Points(dustShape, new THREE.ShaderMaterial({
    uniforms: dustUniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float age, power; varying float shine;
      void main() {
        float one = fract(sin(dot(position.xz, vec2(12.9, 78.2))) * 43758.5), two = fract(one * 57.31);
        vec3 place = position;
        place.y += max(0.0, (1.5 + one * 5.0) * power * age - 9.0 * age * age) + two * 0.12;
        place.xz += normalize(position.xz + vec2(0.001, 0.0)) * age * (0.6 + two * 2.4) * power;
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        // seen only while it is in the air
        shine = power * exp(-age * 3.5) * smoothstep(0.03, 0.5, place.y - position.y - two * 0.12) * step(0.55, one);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((40.0 + two * 120.0) / -seen.z, 1.0, 8.0);
      }`,
    fragmentShader: "varying float shine; void main() { float soft = smoothstep(1.0, 0.1, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(0.55, 0.44, 0.34, soft * shine * 0.6); }"}));
  dust.frustumCulled = false;
  dust.renderOrder = 4;
  group.add(dust);

  return {group,
    // `split` 0 to 1: how far the cracks have climbed; `rust` of the gilding; `beatAge` and `power`: of the last kick;
    // `smashed`: seconds since the crown broke it, or below 0
    show({split, rust, beatAge, power, smashed}) {
      uniforms.split.value = split;
      uniforms.rust.value = rust;
      uniforms.pulse.value = power * Math.exp(-beatAge * 5);
      dustUniforms.age.value = beatAge;
      dustUniforms.power.value = smashed < 0 ? power : 0;
      for (const {mesh, home, turn, speed, spin} of pieceList) {
        const age = Math.max(0, smashed);
        mesh.position.copy(home).addScaledVector(speed, age);
        mesh.position.y -= 14 * age * age;
        mesh.rotation.set(turn.x + spin[0] * age, turn.y + spin[1] * age, turn.z + spin[2] * age);
        mesh.visible = age < 2.4;
        mesh.scale.setScalar(1 - clamp((age - 1.2) / 1.2));
      }
    },
  };
}
