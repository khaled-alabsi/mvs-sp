// The king of stone: a giant of broken rock and machine. His head is a furnace: a heavy brow of iron over two deep sockets with a small glow far
// inside, and for a jaw a barred furnace door that drops open on the fire behind it. His crown is what is left of the works above him: broken
// girders and smoking chimneys. Very broad shoulders, piston arms, thick segmented fingers and a hammer as big as a tower.
// Origin at his feet, his front looks along +z, about 45 units tall.
import * as THREE from "three";
import {BUMP_GLSL, NOISE_GLSL, box, buildIron, drum, rivetRow, weld} from "./forge-common.js";

// Rock with few seams of fire that open wider with `heat`
function buildKingRock(colour, uniforms) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: 0.9, metalness: 0.08, flatShading: true});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 rockSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nrockSpot = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 rockSpot; uniform float heat, beat, now; float rockHigh, rockVein;\n${NOISE_GLSL}\n${BUMP_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float crag = fCloud(rockSpot * 0.8);
        float strata = fNoise(vec3(rockSpot.x * 0.3, rockSpot.y * 2.2 + crag * 2.0, rockSpot.z * 0.3));
        rockHigh = crag * 0.6 + strata * 0.12;
        diffuseColor.rgb *= 0.35 + crag * 0.9 + strata * 0.5;
        float crack = abs(fNoise(rockSpot * 0.45) - 0.5) + abs(fNoise(rockSpot * 1.7) - 0.5) * 0.3;
        rockVein = (1.0 - smoothstep(0.006, 0.018 + heat * 0.016, crack)) * smoothstep(0.5, 0.68, fNoise(rockSpot * 0.3 + 4.0));
        rockHigh -= rockVein * 0.25;`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = fBump(-vViewPosition, normal, rockHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.24, 0.02) * rockVein * heat * (0.7 + beat * 1.6);`);
  };
  material.customProgramCacheKey = () => "king rock";

  return material;
}

// A quarried block: a box with its edges knocked off and every face broken into facets
function buildSlab(random, wide, high, deep, broken = 0.14) {
  const shape = new THREE.BoxGeometry(wide, high, deep, 5, 5, 5);
  const spot = shape.attributes.position;
  const seed = random() * 20;
  const at = new THREE.Vector3();
  for (let index = 0; index < spot.count; index += 1) {
    at.fromBufferAttribute(spot, index);
    const [x, y, z] = [at.x / wide * 2, at.y / high * 2, at.z / deep * 2];
    const corner = Math.max(0, Math.abs(x) + Math.abs(y) + Math.abs(z) - 1.9);
    const knock = 1 - corner * 0.17 + broken * (Math.sin(x * 4.3 + y * 2.9 + seed) * Math.sin(z * 3.7 + x * 2.1 + seed * 2) + 0.5 * Math.sin(y * 7.1 - z * 5.3 + seed * 3));
    spot.setXYZ(index, at.x * knock, at.y * knock, at.z * knock);
  }
  shape.computeVertexNormals();

  return shape;
}

// A thick iron casing with rounded edges, a raised border and rivets on its front
function buildCasing(wide, high, deep) {
  const border = [box(wide * 0.94, 0.55, 0.4, 0, high / 2 - 0.5, deep / 2 + 0.1, 0.12), box(wide * 0.94, 0.55, 0.4, 0, -high / 2 + 0.5, deep / 2 + 0.1, 0.12),
                  box(0.55, high * 0.82, 0.4, wide / 2 - 0.5, 0, deep / 2 + 0.1, 0.12), box(0.55, high * 0.82, 0.4, -wide / 2 + 0.5, 0, deep / 2 + 0.1, 0.12)];
  const rivets = [-1, 1].flatMap((half) => [...rivetRow([-wide / 2 + 0.8, half * (high / 2 - 0.5), deep / 2 + 0.35], [wide / 2 - 0.8, half * (high / 2 - 0.5), deep / 2 + 0.35], Math.max(3, Math.round(wide)), 0.22),
                                          ...rivetRow([half * (wide / 2 - 0.5), -high / 2 + 1.4, deep / 2 + 0.35], [half * (wide / 2 - 0.5), high / 2 - 1.4, deep / 2 + 0.35], Math.max(2, Math.round(high * 0.8)), 0.22)]);

  return weld([box(wide, high, deep, 0, 0, 0, Math.min(wide, high, deep) * 0.16), ...border, ...rivets]);
}

// A broken girder of the old works, `long` upwards from its foot
function buildGirder(random, long, thick = 0.9) {
  const torn = [0, 1, 2].map((number) => box(thick * 0.3, 0.6 + random() * 2.2, thick * 0.25, (number - 1) * thick * 0.55, long + 0.4, (number % 2) * 0.4 - 0.2).rotateZ((random() - 0.5) * 0.12));

  return weld([box(thick * 1.6, long, thick * 0.22, 0, long / 2, thick * 0.5), box(thick * 1.6, long, thick * 0.22, 0, long / 2, -thick * 0.5), box(thick * 0.22, long, thick, 0, long / 2, 0), ...torn,
               ...rivetRow([-thick * 0.5, 1, thick * 0.65], [-thick * 0.5, long - 1, thick * 0.65], Math.round(long), 0.14), ...rivetRow([thick * 0.5, 1, thick * 0.65], [thick * 0.5, long - 1, thick * 0.65], Math.round(long), 0.14)]);
}

const buildChimney = (long, wide) => weld([drum(wide * 0.8, wide, long, 14, 0, long / 2, 0), drum(wide * 1.08, wide * 1.08, 0.5, 14, 0, long, 0), drum(wide * 1.02, wide * 1.02, 0.4, 14, 0, long * 0.55, 0),
                                           drum(wide * 1.2, wide * 1.2, 0.6, 14, 0, 0.3, 0)]);

export function buildKing(random) {
  const uniforms = {heat: {value: 0}, beat: {value: 0}, now: {value: 0}};
  const rock = buildKingRock(0x4c4a4e, uniforms);
  const darkRock = buildKingRock(0x2c2a30, uniforms);
  const iron = buildIron(0x55565e, {rust: 0x6a3418, much: 0.4, roughness: 0.48, metalness: 0.7, grain: 0.7});
  const black = buildIron(0x25252b, {rust: 0x3a2014, much: 0.3, roughness: 0.55, metalness: 0.7, grain: 0.8});
  const rust = buildIron(0x4c3a32, {rust: 0x74361a, much: 0.6, roughness: 0.6, metalness: 0.6, grain: 0.55});
  const steel = buildIron(0x9a9aa4, {rust: 0x6a3a20, much: 0.15, roughness: 0.3, metalness: 0.85, grain: 1.2});
  const ember = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 1.2, 0.15)});
  const hollow = new THREE.MeshBasicMaterial({color: 0x050202});
  const group = new THREE.Group();

  const node = (parent, x = 0, y = 0, z = 0) => {
    const made = new THREE.Group();
    made.position.set(x, y, z);
    parent.add(made);
    return made;
  };
  const put = (parent, shape, material, x = 0, y = 0, z = 0, turnX = 0, turnY = 0, turnZ = 0) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(turnX, turnY, turnZ);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const slab = (parent, size, place, turn = [0, 0, 0], material = rock) => put(parent, buildSlab(random, ...size), material, ...place, ...turn);
  const casing = (parent, size, place, turn = [0, 0, 0], material = iron) => put(parent, buildCasing(...size), material, ...place, ...turn);
  // A piston from one place to another: a black sleeve with a bright rod in it
  const piston = (parent, from, to, wide = 0.6) => {
    const [one, two] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const long = one.distanceTo(two);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), two.clone().sub(one).normalize());
    put(parent, drum(wide, wide, long * 0.6, 10, 0, long * 0.3, 0), black, ...from).quaternion.copy(turn);
    put(parent, weld([drum(wide * 0.55, wide * 0.55, long * 0.6, 10, 0, long * 0.68, 0), new THREE.SphereGeometry(wide * 0.9, 10, 8), new THREE.SphereGeometry(wide * 0.9, 10, 8).translate(0, long, 0)]), steel, ...from)
      .quaternion.copy(turn);
  };
  const fireMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 spot; void main() { spot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float heat, beat, now; varying vec3 spot; ${NOISE_GLSL}
      void main() {
        vec3 p = vec3(spot.x * 0.9, spot.y * 0.55 - now * 3.0, now * 0.8);
        float flame = fCloud(p + fNoise(p * 1.8) * 1.4);
        float hot = clamp((flame - 0.42) * 2.8 + (0.3 - spot.y * 0.3), 0.0, 1.0);
        vec3 colour = mix(vec3(0.05, 0.004, 0.0), vec3(1.1, 0.2, 0.01), smoothstep(0.05, 0.55, hot));
        colour = mix(colour, vec3(2.4, 1.25, 0.3), smoothstep(0.6, 1.0, hot));
        gl_FragColor = vec4(colour * (0.1 + heat * 0.9) * (0.85 + beat * 0.8), 1.0);
      }`,
  });

  // 1. Hips and legs: two piers of rock bound in iron
  const body = node(group, 0, 17, 0);
  slab(body, [9, 4.6, 6.4], [0, 0, 0], [0, 0, 0], darkRock);
  casing(body, [7, 2.4, 1.2], [0, 0.4, 3.4]);
  casing(body, [3.4, 5, 0.8], [0, -2.8, 3.6], [-0.12, 0, 0], rust);
  const legList = [-1, 1].map((half) => {
    const hip = node(body, half * 4.6, -0.6, 0);
    slab(hip, [5.2, 8.4, 5.4], [half * 0.6, -3.8, 0]);
    casing(hip, [3.8, 5, 1], [half * 0.9, -3.6, 2.9], [-0.04, half * 0.18, half * -0.06]);
    piston(hip, [half * 3.4, 0, -1], [half * 2.4, -7.6, -0.6], 0.55);
    const knee = node(hip, half * 0.8, -8, 0);
    put(knee, drum(2, 2, 6.6, 18).rotateZ(Math.PI / 2), black);
    casing(knee, [4.2, 3.6, 2.4], [0, 0.2, 2.2], [-0.1, 0, 0], rust);
    slab(knee, [5.8, 8.2, 5.8], [0, -4.4, 0], [0, half * 0.2, 0], darkRock);
    for (const y of [-2.6, -6.4]) put(knee, box(6.5, 0.8, 6.5, 0, 0, 0, 0.25), iron, 0, y, 0, 0, half * 0.2, 0);
    piston(knee, [half * -0.6, 0, -3.2], [half * -0.6, -7.4, -3.4], 0.6);
    const foot = node(knee, 0, -8.2, 0);
    casing(foot, [7, 2.6, 8], [0, 0.4, 1]);
    for (const x of [-2.3, 0, 2.3]) put(foot, weld([box(1.9, 1.7, 3.4, 0, 0, 0, 0.35), box(1.7, 1.1, 1.6, 0, -0.35, 2.2, 0.35)]), black, x, -0.1, 5.8);
    return {half, hip, knee, foot};
  });

  // 2. A narrow waist: a spine of iron, pistons and the glow between them
  const waist = node(body, 0, 2.2, 0);
  put(waist, weld(Array.from({length: 4}, (_, number) => drum(1.7, 1.9, 1, 14, 0, number * 1.35, -0.8))), black);
  for (const half of [-1, 1]) {
    piston(waist, [half * 3.6, -0.6, 1.2], [half * 4.6, 5.6, 1], 0.75);
    piston(waist, [half * 1.9, -0.6, 2.2], [half * 2.4, 5.6, 2], 0.45);
  }
  put(waist, new THREE.SphereGeometry(1.2, 14, 10), ember, 0, 2.2, 0.4);

  // 3. The chest, far wider than the hips
  const chest = node(waist, 0, 4.8, 0);
  slab(chest, [10, 5, 6.6], [0, 1.6, -0.4], [0, 0, 0], darkRock);
  slab(chest, [17, 6.4, 8], [0, 6.4, -0.8], [0.06, 0, 0]);
  for (const half of [-1, 1]) {
    casing(chest, [6.6, 5.4, 1.4], [half * 4.6, 6.4, 3.5], [-0.12, half * 0.22, half * 0.1]);
    slab(chest, [6, 4.6, 5], [half * 4.8, 9.4, -2.6], [0.2, half * 0.3, half * -0.2], darkRock);
    put(chest, buildChimney(8, 1.1), rust, half * 4.6, 9.4, -3.8, -0.3, 0, half * -0.2);
    put(chest, new THREE.CircleGeometry(0.75, 16).rotateX(-Math.PI / 2), ember, half * 6.17, 16.9, -6.2, -0.3, 0, half * -0.2);
  }
  put(chest, box(5.6, 6.4, 1, 0, 0, 0, 0.2), hollow, 0, 3.6, 3);
  put(chest, new THREE.PlaneGeometry(4.4, 5.2), fireMaterial, 0, 3.6, 3.56);
  put(chest, weld([box(6.6, 1, 2, 0, 3.1, 0, 0.3), box(6.6, 1, 2, 0, -3.1, 0, 0.3), box(1, 6, 2, -3, 0, 0, 0.3), box(1, 6, 2, 3, 0, 0, 0.3),
                   ...[-1.5, 0, 1.5].map((x) => box(0.42, 5.4, 0.42, x, 0, 0.3, 0.1)), ...rivetRow([-2.6, 3.1, 1.15], [2.6, 3.1, 1.15], 7, 0.24), ...rivetRow([-2.6, -3.1, 1.15], [2.6, -3.1, 1.15], 7, 0.24)]),
      black, 0, 3.6, 3.7);

  // 4. The head: low between the shoulders and pushed forward
  const neck = node(chest, 0, 11.4, 2.2);
  put(neck, drum(2.2, 2.8, 2.4, 14), black, 0, 0.6, -0.4);
  for (const half of [-1, 1]) piston(neck, [half * 3.4, -0.6, 0], [half * 2.2, 3.4, 0.6], 0.45);
  const head = node(neck, 0, 1.6, 1.4);
  head.scale.setScalar(1.45);
  slab(head, [6.8, 3.4, 5.4], [0, 5, -0.8], [0.08, 0, 0], darkRock);                   // skull
  casing(head, [7.6, 1.7, 2.6], [0, 4.55, 1.9], [0.28, 0, 0], black);                  // the brow, hanging over the eyes
  for (const half of [-1, 1]) {
    put(head, box(1.9, 2, 1.6, 0, 0, 0, 0.3), iron, half * 3.35, 3, 1.6, 0, half * 0.25, 0);       // cheeks, the sockets stand deep between them
    put(head, box(2.2, 1.7, 0.4), hollow, half * 1.4, 3.05, 0.9);
    put(head, new THREE.SphereGeometry(0.3, 12, 8).scale(1.5, 0.6, 0.6), ember, half * 1.35, 3, 1.25, 0, 0, half * 0.18);
    put(head, drum(1.15, 1.15, 0.9, 18).rotateZ(Math.PI / 2), black, half * 3.7, 1.7, 0);
    put(head, drum(0.55, 0.55, 1.2, 12).rotateZ(Math.PI / 2), steel, half * 3.8, 1.7, 0);
  }
  put(head, box(1, 2.4, 1.2, 0, 0, 0, 0.2), iron, 0, 3, 2, -0.15, 0, 0);                // the ridge between them
  put(head, box(5.4, 2.6, 2.6), hollow, 0, 0.9, 0.3);                                   // the throat of the furnace
  put(head, new THREE.PlaneGeometry(5, 2.3), fireMaterial, 0, 0.9, 1.65);
  casing(head, [6.6, 0.7, 2.2], [0, 2.05, 1.9], [0, 0, 0]);
  const jaw = node(head, 0, 1.7, 0.2);                                                  // a barred furnace door on hinges at its sides
  put(jaw, weld([box(6.8, 0.9, 1.1, 0, -0.4, 2.6, 0.25), box(7.2, 1.5, 1.8, 0, -3, 2.3, 0.35), box(0.9, 3.2, 1.1, -3, -1.7, 2.6, 0.25), box(0.9, 3.2, 1.1, 3, -1.7, 2.6, 0.25),
                 ...[-1.8, -0.6, 0.6, 1.8].map((x) => box(0.45, 2.4, 0.45, x, -1.6, 2.75, 0.12)), ...rivetRow([-2.9, -3, 3.3], [2.9, -3, 3.3], 9, 0.24),
                 box(0.8, 0.8, 3, -3.4, -0.6, 1.2, 0.2), box(0.8, 0.8, 3, 3.4, -0.6, 1.2, 0.2)]), iron);
  slab(jaw, [6, 1.6, 3], [0, -4.3, 1.2], [0, 0, 0], rock);
  // The crown: girders torn out of the works above, and two chimneys that still burn
  for (const [x, z, long, lean, back] of [[-3.3, 0, 5.4, 0.62, -0.1], [-2, -1.6, 7.4, 0.24, -0.42], [0.9, -2.2, 4.6, -0.1, -0.55], [2.7, -0.6, 6.4, -0.46, -0.22], [3.6, 0.6, 3.4, -0.95, 0]]) {
    put(head, buildGirder(random, long, 0.7), rust, x, 5.8, z, back, 0, lean);
  }
  for (const [x, z, long, wide, lean] of [[-0.6, -1.4, 4.8, 0.85, 0.1], [1.7, -1.8, 3.2, 0.62, -0.14]]) {
    put(head, buildChimney(long, wide), black, x, 6.2, z, -0.14, 0, lean);
    put(head, new THREE.CircleGeometry(wide * 0.62, 14).rotateX(-Math.PI / 2), ember, x - Math.sin(lean) * (long + 0.3), 6.2 + Math.cos(lean) * (long + 0.3), z - Math.sin(0.14) * long, -0.14, 0, lean);
  }
  casing(head, [7.2, 0.8, 1], [0, 6.1, 1.4], [0.1, 0, 0.04], rust);

  // 5. Arms: thin at the upper arm, huge at the forearm, with hands whose fingers can be counted
  const hammer = new THREE.Group();
  const armList = [-1, 1].map((half) => {
    const shoulder = node(chest, half * 10.6, 7.2, -0.6);
    slab(shoulder, [8.4, 5.6, 7.4], [half * 1.6, 1.6, 0], [0, 0, half * -0.18]);
    casing(shoulder, [7.6, 1.4, 8], [half * 1.8, 4.5, 0], [0, 0, half * -0.18], black);
    for (let spike = 0; spike < 2; spike += 1) put(shoulder, buildGirder(random, 3 - spike, 0.45), rust, half * (3 + spike * 1.7), 4.6 - spike * 0.35, -2.4, -0.45, 0, -half * (0.6 + spike * 0.25));
    put(shoulder, new THREE.SphereGeometry(2.3, 18, 14), black);
    slab(shoulder, [3.6, 6.6, 3.8], [half * 1, -4.2, 0], [0, 0, half * 0.1], darkRock);
    piston(shoulder, [half * 3.2, -0.8, -1.4], [half * 2.4, -8, -1.2], 0.6);
    const elbow = node(shoulder, half * 1.4, -8.4, 0);
    put(elbow, drum(1.9, 1.9, 5, 18).rotateZ(Math.PI / 2), black);
    slab(elbow, [5.8, 7.4, 6], [0, -4.6, 0], [0, half * 0.15, 0]);
    for (const [y, wide] of [[-2.4, 6.7], [-7.4, 6]]) put(elbow, box(wide, 1.1, wide, 0, 0, 0, 0.35), iron, 0, y, 0, 0, half * 0.15, 0);
    casing(elbow, [3, 4.4, 0.9], [half * 3, -4.8, 0], [0, half * Math.PI / 2, 0], rust);
    piston(elbow, [half * -1.4, -0.4, 3], [half * -1.4, -7, 3.2], 0.5);
    const hand = node(elbow, 0, -9.4, 0);
    put(hand, drum(1.7, 2.1, 1.4, 14), black, 0, 1.1, 0);
    const fist = node(hand, 0, -0.2, 0);
    casing(fist, [3.2, 4.4, 2.2], [0, -0.4, -1.5]);
    for (let finger = 0; finger < 4; finger += 1) {
      const y = -2.1 + finger * 1.14;
      for (const [size, x, z, turn] of [[[1.3, 0.94, 2.1], -2.05, -0.2, -0.3], [[2.1, 0.9, 1.15], -1.2, 1.65, 0.3], [[1.8, 0.84, 1], 0.75, 1.7, -0.35]]) {
        put(fist, box(...size, 0, 0, 0, 0.26), size[0] > 1.9 ? iron : black, x, y, z, 0, turn, 0);
      }
      put(fist, drum(0.4, 0.4, 0.96, 10), steel, -2.15, y, 1.15);
      put(fist, drum(0.34, 0.34, 0.9, 10), steel, -0.1, y, 1.95);
    }
    for (const [x, y, z, turn] of [[2, 0.6, -0.4, 0.3], [2.25, 0.2, 1.4, -0.2]]) put(fist, box(1.1, 1.3, 2.1, 0, 0, 0, 0.3), iron, x, y, z, 0, turn, 0);
    fist.scale.setScalar(1.2);
    if (half > 0) {
      fist.scale.x = -1.2;
      hand.add(hammer);
    }
    return {half, shoulder, elbow, hand};
  });

  // 6. The hammer: its haft runs along +z of the holding hand, its head at the far end
  put(hammer, drum(0.8, 0.95, 26, 14).rotateX(Math.PI / 2), black, 0, -0.2, 8);
  for (const z of [-4.8, -2.6, 3, 13]) put(hammer, new THREE.TorusGeometry(1.05, 0.36, 8, 18), steel, 0, -0.2, z);
  const hammerHead = node(hammer, 0, -0.2, 21);
  put(hammerHead, weld([box(8, 11, 7.6, 0, 0, 0, 0.8), box(9.4, 2.2, 9, 0, 6, 0, 0.5), box(9.4, 2.2, 9, 0, -6, 0, 0.5), box(8.8, 1, 8.4, 0, 2, 0, 0.25), box(8.8, 1, 8.4, 0, -2, 0, 0.25),
                        ...[-6, 6].flatMap((y) => rivetRow([-3.8, y, 4.6], [3.8, y, 4.6], 7, 0.4))]), iron);
  put(hammerHead, weld([-7.2, 7.2].flatMap((y) => [-2.4, -0.8, 0.8, 2.4].map((x) => box(0.7, 0.4, 6.6, x, y, 0, 0.12)))), new THREE.MeshBasicMaterial({color: new THREE.Color(1.8, 0.4, 0.03)}));   // glowing grooves in its faces
  casing(hammerHead, [4.6, 3, 0.8], [0, 0, 4], [0, 0, 0], black);

  return {
    group, hammerHead, head, chest, uniforms,
    hands: armList.map(({hand}) => hand),
    // `swing`: 0 the hammer raised, 1 struck down in front. `rise`: 0 folded down asleep, 1 standing. `kneel` at the end.
    pose(t, {swing = 0.3, rise = 1, kneel = 0, beat = 0, heat = 1, roar = 0, turn = 0} = {}) {
      uniforms.now.value = t;
      uniforms.beat.value = beat;
      uniforms.heat.value = heat;
      ember.color.setRGB(3.4, 1.2, 0.15).multiplyScalar(0.06 + heat * (0.8 + beat * 0.7));
      const sag = 1 - rise;
      const breath = Math.sin(t * 1.9) * 0.02;
      body.position.y = 17 - sag * 7 - kneel * 4.6 - beat * 0.5;
      body.rotation.set(sag * 0.25 + kneel * 0.08, turn * 0.3, 0);
      for (const {half, hip, knee, foot} of legList) {
        const down = half > 0 ? kneel : 0;
        const bend = sag * 1.1 + beat * 0.05;
        hip.rotation.set(-bend - (half < 0 ? kneel * 1.3 : -kneel * 0.1), 0, half * (0.09 + sag * 0.12));
        knee.rotation.set(bend * 1.8 + (half < 0 ? kneel * 1.35 : down * 1.4), 0, -half * 0.06);
        foot.rotation.x = -bend * 0.8 - down * 0.4;
      }
      waist.rotation.set(sag * 0.3 + swing * 0.34 - (1 - swing) * 0.08 + kneel * 0.06 + breath, turn * 0.4, 0);
      chest.rotation.set(sag * 0.3 + swing * 0.22 - roar * 0.16, turn * 0.3, (1 - swing) * 0.04);
      neck.rotation.set(sag * 0.7 + kneel * 0.1 - roar * 0.3 - swing * 0.5, -turn * 0.5 + Math.sin(t * 0.7) * 0.07 * (1 - roar), 0);
      jaw.rotation.x = 0.03 + roar * 0.5 + beat * 0.1 * rise;
      const [left, right] = armList;
      // The hammer arm: up and back, then down in front
      right.shoulder.rotation.set(THREE.MathUtils.lerp(-2.45, -0.68, swing) * rise * (1 - kneel) - kneel * 0.7, 0, 0.36 - swing * 0.2 + sag * 0.1);
      right.elbow.rotation.set(THREE.MathUtils.lerp(-1.3, -0.62, swing) * rise * (1 - kneel) - kneel * 0.55, 0, -0.08);
      right.hand.rotation.set(THREE.MathUtils.lerp(-0.25, 0.75, swing) * (1 - kneel) + kneel * 2.4, -0.1, 0);
      left.shoulder.rotation.set(-0.42 * rise - roar * 0.55 - kneel * 0.4 + Math.sin(t * 1.2) * 0.05, 0, -0.34 - roar * 0.5 - sag * 0.15);
      left.elbow.rotation.set(-1.05 * rise - (1 - swing) * 0.3 * (1 - kneel), 0, 0.1);
      left.hand.rotation.set(-0.3, 0.5, 0);
      group.updateMatrixWorld();
    },
  };
}
