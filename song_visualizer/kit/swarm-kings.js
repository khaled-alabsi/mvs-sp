// The stone kings: colossal seated statues of cracked marble that can stand up, strike and fall. A king looks along +z, his throne's foot at y = 0;
// seated he is about 26 high. Gold light burns in the cracks when `fire` rises.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {ball, loft} from "./swarm-rat.js";
import {clamp, mix} from "./song.js";

export const NOISE = `
  float rockChance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float rock(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(rockChance(i), rockChance(i + vec3(1,0,0)), f.x), mix(rockChance(i + vec3(0,1,0)), rockChance(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(rockChance(i + vec3(0,0,1)), rockChance(i + vec3(1,0,1)), f.x), mix(rockChance(i + vec3(0,1,1)), rockChance(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

// Stone with veins, grime and pits; with `crack`, thin cracks that burn gold by `fire`. Also the stone of walls (kit/swarm-tower.js).
export function buildStone(colour, {vein = 0.35, grain = 1, rough = 0.62, metalness = 0, fire = null, grime = 0.6, blocks = 0} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: rough, metalness, envMapIntensity: 0.6});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fire = fire ?? {value: 0};
    shader.uniforms.stoneSet = {value: new THREE.Vector4(vein, grain, grime, blocks)};
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRock;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vRock = (instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vRock = position;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float fire; uniform vec4 stoneSet; varying vec3 vRock; ${NOISE}
        float stoneHeight;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vRock * stoneSet.y;
        float broad = rock(p * 0.23), mid = rock(p * 0.9 + 7.0), fine = rock(p * 4.3);
        float veinLine = 1.0 - smoothstep(0.0, 0.085, abs(rock(p * 0.55 + broad * 2.6) - 0.5));
        float stain = smoothstep(0.42, 0.78, rock(p * vec3(1.3, 0.16, 1.3) + 3.0));
        diffuseColor.rgb *= (0.7 + broad * 0.5 + (fine - 0.5) * 0.45) * (1.0 - veinLine * stoneSet.x) * (1.0 - stain * stoneSet.z * 0.55);
        stoneHeight = mid * 0.55 + fine * 0.25;
        if (stoneSet.w > 0.0) {
          float around = atan(vRock.x, vRock.z) * length(vRock.xz);
          float course = vRock.y * stoneSet.w;
          vec2 cell = vec2(around * stoneSet.w * 0.5 + 0.5 * floor(course), course);
          vec2 inside = abs(fract(cell) - 0.5);
          float wide = clamp(fwidth(course), 0.0, 0.4);
          float joint = smoothstep(0.44 - wide, 0.49, max(inside.y, inside.x * 2.0 - 0.5));
          diffuseColor.rgb *= (0.72 + 0.55 * rockChance(vec3(floor(cell), 1.0))) * (1.0 - joint * 0.75);
          stoneHeight -= joint * 0.8;
        }
        float cracks = 1.0 - smoothstep(0.016, 0.045, abs(rock(p * 0.34 + vec3(11.0) + mid * 0.8) - 0.5));
        cracks *= smoothstep(0.3, 0.55, rock(p * 0.12 + 5.0));
        diffuseColor.rgb *= 1.0 - cracks * 0.6;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float dhx = dFdx(stoneHeight), dhy = dFdy(stoneHeight);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          normal = normalize(abs(det) * normal - grad * 0.16 + vec3(0.0, 0.0, 1e-9));
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(2.6, 1.15, 0.16) * cracks * fire;`);
  };
  material.customProgramCacheKey = () => "swarm-stone";
  return material;
}

const solid = (geometry) => { geometry.deleteAttribute("uv"); return geometry; };
const shape = (stationList, sides = 16, steps = 4) => loft(stationList, {sides, steps});

// Folds round a tube, so that a robe hangs like cloth and not like a barrel
function fold(geometry, count, deep, fromY = 0, toY = 1) {
  const spots = geometry.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const turn = Math.atan2(x, z);
    const much = 1 + Math.sin(turn * count + Math.sin(y * 0.6) * 1.3) * deep * clamp((toY - y) / (toY - fromY), 0.15, 1);
    spots.setXYZ(index, x * much, y, z * much);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The head: a long worn skull of a face with a heavy brow, hollow eyes, a broken nose and a beard of stone
function buildHead(stone, gold, dark, random) {
  const head = new THREE.Group();
  const pieceList = [
    shape([[0, -0.3, 0.2, 0.5, 0.5], [0, 0.6, 0.45, 1.25, 1.3], [0, 1.7, 0.15, 1.6, 1.65], [0, 2.9, 0, 1.75, 1.8], [0, 4, -0.15, 1.5, 1.55], [0, 4.6, -0.2, 0.5, 0.5]], 28, 5),
    shape([[-1.55, 2.75, 1.0, 0.2, 0.2], [-0.8, 2.98, 1.68, 0.36, 0.3], [0, 2.82, 1.78, 0.3, 0.26], [0.8, 2.98, 1.68, 0.36, 0.3], [1.55, 2.75, 1.0, 0.2, 0.2]], 12),
    shape([[0, 2.75, 1.65, 0.17, 0.2], [0, 2.2, 1.98, 0.22, 0.25], [0, 1.75, 2.12, 0.36, 0.22], [0, 1.6, 1.75, 0.1, 0.1]], 10),
    ...[-1, 1].map((half) => shape([[half * 0.3, 2.0, 1.6, 0.2, 0.2], [half * 1.0, 1.95, 1.5, 0.45, 0.33], [half * 1.6, 2.35, 0.7, 0.22, 0.22]], 10)),
    ...[-1, 1].map((half) => shape([[half * 0.1, 1.42, 1.85, 0.2, 0.16], [half * 0.9, 1.2, 1.75, 0.34, 0.22], [half * 1.55, 0.2, 1.35, 0.22, 0.18], [half * 1.75, -1.1, 1.1, 0.04, 0.04]], 10)),
  ];
  // The beard: long locks that hang from cheek and chin, each its own wave
  for (let number = 0; number < 17; number += 1) {
    const across = (number - 8) / 8;
    const long = 5.2 - Math.abs(across) * 2.6 + random() * 1.1;
    const wave = random() * 6;
    const front = 1.55 - across * across * 0.9 + (number % 2) * 0.22;
    pieceList.push(shape(Array.from({length: 6}, (_, step) => {
      const share = step / 5;
      return [across * (1.55 - share * 0.4) + Math.sin(share * 9 + wave) * 0.16, 1.15 - share * long + across * across * 0.6, front + Math.sin(share * 3.1) * 0.55 + Math.cos(share * 8 + wave) * 0.1,
              0.34 * (1 - share * 0.85), 0.3 * (1 - share * 0.85)];
    }), 8, 3));
    if (number % 2 === 0) pieceList.push(shape([[across * 1.7, 3.3 - across * across, -0.8, 0.4, 0.4], [across * 2.05, 1.4, -1.15 - (1 - Math.abs(across)) * 0.5, 0.45, 0.4], [across * 2.15, -0.8 - random(), -1.1, 0.08, 0.08]], 8));
  }
  head.add(new THREE.Mesh(mergeGeometries(pieceList.map(solid)), stone));
  for (const half of [-1, 1]) {
    const hole = new THREE.Mesh(ball(1, 0, 0, 0, 16, 12).scale(0.48, 0.3, 0.2), dark);
    hole.position.set(half * 0.68, 2.45, 1.6);
    hole.rotation.y = half * 0.3;
    head.add(hole);
  }
  // The crown: a broad band with uneven blades, some broken
  const crown = [new THREE.CylinderGeometry(1.88, 1.74, 0.85, 40, 1, true).translate(0, 4.1, -0.1),
                 ...[3.7, 4.52].map((y, place) => new THREE.TorusGeometry(place ? 1.89 : 1.78, 0.14, 8, 40).rotateX(Math.PI / 2).translate(0, y, -0.1))];
  for (let number = 0; number < 11; number += 1) {
    const turn = (number / 11) * Math.PI * 2;
    const high = number % 4 === 2 ? 0.45 : 1.15 + (number % 3) * 0.38;
    crown.push(new THREE.ConeGeometry(0.4, high, 4).scale(1, 1, 0.35).translate(0, 4.5 + high / 2, 1.84).rotateY(turn).translate(0, 0, -0.1));
    crown.push(new THREE.OctahedronGeometry(0.2).translate(0, 4.1, 1.88).rotateY(turn + 0.28).translate(0, 0, -0.1));
  }
  const crownMesh = new THREE.Mesh(mergeGeometries(crown.map((piece) => solid(piece.index ? piece : mergeIndexed(piece)))), gold);
  head.add(crownMesh);
  head.userData.crown = crownMesh;
  return head;
}

const mergeIndexed = (geometry) => {
  geometry.setIndex(Array.from({length: geometry.attributes.position.count}, (_, index) => index));
  return geometry;
};

// A hand that lies over the arm of the throne or closes round a sword
function buildHand(half, stone, isFist) {
  const pieceList = [shape([[0, 0, 0, 0.7, 0.55], [0, -0.1, 0.9, 0.95, 0.5], [0, -0.15, 1.6, 0.85, 0.4]], 12)];
  for (let number = 0; number < 4; number += 1) {
    const x = (number - 1.5) * 0.46;
    pieceList.push(shape(isFist ? [[x, -0.1, 1.5, 0.24, 0.24], [x, -0.55, 2.0, 0.23, 0.23], [x, -1.05, 1.55, 0.2, 0.2], [x, -0.85, 0.95, 0.15, 0.15]]
                                : [[x, -0.1, 1.5, 0.23, 0.23], [x, -0.2, 2.3, 0.2, 0.2], [x, -0.65, 2.75, 0.17, 0.17], [x, -1.15, 2.85, 0.12, 0.12]], 8));
  }
  pieceList.push(shape([[-half * 0.6, -0.1, 0.3, 0.3, 0.3], [-half * 1.15, -0.4, 1.0, 0.26, 0.26], [-half * 0.9, -0.85, 1.55, 0.15, 0.15]], 8));
  return new THREE.Mesh(mergeGeometries(pieceList.map(solid)), stone);
}

// A broad blade with a swelling back, a disc for a guard and a ring at the end of its grip
function buildSword(steel, gold) {
  const sword = new THREE.Group();
  const outline = new THREE.Shape();
  outline.moveTo(-0.7, 0.8);
  outline.bezierCurveTo(-0.8, 5, -0.6, 9, -1.3, 12);
  outline.quadraticCurveTo(-1.0, 14.6, 1.0, 16);
  outline.quadraticCurveTo(1.7, 12, 0.9, 8);
  outline.bezierCurveTo(0.65, 5, 0.8, 3, 0.7, 0.8);
  const blade = new THREE.ExtrudeGeometry(outline, {depth: 0.12, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.14, bevelSegments: 2, curveSegments: 16}).translate(0, 0, -0.06);
  sword.add(new THREE.Mesh(blade, steel));
  const hilt = [new THREE.CylinderGeometry(1.05, 0.75, 0.5, 24).translate(0, 0.75, 0), new THREE.CylinderGeometry(0.36, 0.4, 2.6, 12).translate(0, -0.6, 0), new THREE.TorusGeometry(0.6, 0.2, 10, 24).translate(0, -2.45, 0)];
  sword.add(new THREE.Mesh(mergeGeometries(hilt), gold));
  return sword;
}

// {stone, gold, cloth}: the materials; `variant` changes the set of the head and who holds a sword
export function buildKing(materials, random, variant) {
  const {stone, gold, cloth, dark, steel, eye} = materials;
  const king = new THREE.Group();
  const add = (parent, geometry, material = stone) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const joint = (parent, x, y, z) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  };

  const hips = joint(king, 0, 8.2, 0);
  const waist = joint(hips, 0, 0.4, -0.3);
  add(waist, fold(shape([[0, -0.9, 0.2, 2.9, 2.0], [0, 1.2, 0, 2.35, 1.7], [0, 3.2, 0.1, 2.9, 1.95], [0, 5.4, 0.1, 3.9, 2.2], [0, 6.8, -0.1, 4.0, 1.85], [0, 7.7, -0.1, 2.0, 1.2], [0, 8.4, 0, 1.0, 0.9]], 36, 4), 13, 0.035, -1, 8));
  add(waist, new THREE.TorusGeometry(2.5, 0.34, 10, 48).rotateX(Math.PI / 2).scale(1, 1, 0.73).translate(0, 1.2, 0), gold);
  add(waist, new THREE.TorusGeometry(2.6, 0.22, 8, 48).rotateX(1.95).translate(0, 7.0, 0.55), gold);
  add(waist, ball(0.75, 0, 1.2, 1.85, 16, 12), gold);
  // A mantle over the shoulders and a cape down the back
  add(waist, fold(shape([[0, 8.2, -0.3, 1.2, 1.0], [0, 7.3, -0.45, 4.5, 2.1], [0, 6.2, -0.8, 5.2, 1.9], [0, 5.2, -1.3, 4.6, 1.3]], 40, 4), 17, 0.045, 5, 8.4), cloth);
  add(waist, fold(shape([[0, 7.2, -1.6, 3.6, 0.7], [0, 3.5, -2.3, 3.9, 0.8], [0, -1, -2.6, 4.3, 0.9], [0, -5.5, -2.9, 5.0, 1.0]], 48, 5), 15, 0.08, -6, 8), cloth);
  const neck = joint(waist, 0, 8.0, 0.15);
  add(neck, shape([[0, -0.6, 0, 1.15, 1.1], [0, 0.6, 0.1, 0.95, 0.95], [0, 1.4, 0.2, 1.0, 1.0]], 16));
  const head = buildHead(stone, gold, dark, random);
  head.position.set(0, 0.6, 0.1);
  head.scale.setScalar(1.02);
  head.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
  neck.add(head);
  for (const half of [-1, 1]) {
    const glow = new THREE.Mesh(ball(0.14, 0, 0, 0, 10, 8), eye);
    glow.position.set(half * 0.68, 2.45, 1.82);
    head.add(glow);
  }

  const armList = [-1, 1].map((half) => {
    const shoulder = joint(waist, half * 4.1, 6.3, 0);
    add(shoulder, shape([[half * -0.6, 0.3, 0, 1.0, 1.0], [half * 0.2, 0.1, 0, 1.55, 1.5], [half * 0.5, -1.6, 0, 1.2, 1.15], [half * 0.6, -3.4, 0, 0.95, 0.95], [half * 0.6, -4.7, 0, 0.8, 0.8]], 18));
    add(shoulder, fold(shape([[half * -0.3, 1.5, 0, 0.6, 0.6], [half * 0.5, 0.9, 0, 1.95, 1.8], [half * 0.7, -0.5, 0, 2.0, 1.85], [half * 0.7, -1.2, 0, 1.6, 1.5]], 28), 9, 0.06, -1.2, 1.5), gold);
    const elbow = joint(shoulder, half * 0.6, -4.7, 0);
    add(elbow, shape([[0, 0.3, 0, 0.8, 0.8], [0, -1.2, 0, 0.98, 0.98], [0, -3.2, 0, 0.66, 0.66], [0, -4.3, 0, 0.56, 0.56]], 16));
    add(elbow, fold(shape([[0, -1.9, 0, 0.95, 0.95], [0, -3.9, 0, 0.82, 0.82]], 24, 3), 8, 0.05, -4, -2), gold);
    add(elbow, ball(0.9, 0, 0, 0, 14, 10));
    const wrist = joint(elbow, 0, -4.4, 0);
    const holds = half === (variant % 2 ? -1 : 1);
    const hand = buildHand(half, stone, holds);
    hand.castShadow = true;
    hand.rotation.x = Math.PI / 2;
    wrist.add(hand);
    let sword = null;
    if (holds) {
      sword = buildSword(steel, gold);
      sword.position.set(0, -1.2, 0.3);
      sword.rotation.set(Math.PI / 2, 0, 0);
      sword.traverse((part) => { part.castShadow = true; });
      wrist.add(sword);
    }
    return {shoulder, elbow, wrist, sword, half, holds};
  });

  const legList = [-1, 1].map((half) => {
    const thigh = joint(hips, half * 1.7, 0.2, 0);
    add(thigh, shape([[0, 0, -0.4, 1.3, 1.3], [half * 0.1, -0.1, 1.4, 1.55, 1.45], [half * 0.2, -0.1, 3.6, 1.1, 1.1], [half * 0.2, 0, 5.0, 1.05, 1.05]], 18));
    add(thigh, fold(shape([[half * -0.3, 0.3, -0.5, 1.9, 1.5], [0, 0.1, 2.0, 2.0, 1.65], [half * 0.2, 0, 4.4, 1.55, 1.4], [half * 0.25, -0.3, 5.5, 1.3, 1.2]], 32), 11, 0.07, -5, 8), cloth);
    const knee = joint(thigh, half * 0.2, 0, 5.0);
    add(knee, ball(1.1, 0, 0, 0, 14, 10));
    add(knee, shape([[0, 0.3, 0, 1.05, 1.05], [0, -2.2, -0.2, 1.1, 1.15], [0, -5.6, 0, 0.66, 0.7], [0, -7.4, 0.1, 0.62, 0.65]], 16));
    add(knee, fold(shape([[0, 0.8, 0.1, 1.35, 1.35], [0, -2.5, 0.1, 1.75, 1.6], [0, -5.0, 0.2, 2.1, 1.85], [half * 0.1, -7.2, 0.3, 2.35, 2.1]], 36, 5), 10, 0.13, -7.4, 1), cloth);
    add(knee, shape([[0, -7.5, -0.5, 0.8, 0.55], [0, -7.75, 0.9, 1.0, 0.55], [0, -7.95, 2.1, 0.8, 0.35], [0, -8.05, 2.7, 0.2, 0.15]], 14), gold);
    return {thigh, knee, half};
  });
  // The robe's front between the knees
  const apron = joint(hips, 0, 0.6, 1.3);
  add(apron, fold(shape([[0, 0.4, 0, 1.6, 0.5], [0, -2.5, 0.2, 1.7, 0.7], [0, -7.8, 0.5, 2.6, 0.9]], 32, 6), 7, 0.16, -8, 1), cloth);

  // 0 seated, 1 standing. `raise` lifts the sword arm, `strike` brings it down, `sway` makes him reel
  const pose = ({stand = 0, raise = 0, strike = 0, sway = 0, grip = 0, look = 0, nod = 0}) => {
    hips.position.set(0, mix(8.2, 13.1, stand), stand * 1.8);
    waist.rotation.set(mix(-0.03, 0.04, stand) + strike * 0.38 - raise * 0.1, sway * 0.3, sway * 0.1);
    neck.rotation.set(nod + strike * 0.12 - stand * 0.04, look, sway * -0.08);
    for (const {thigh, knee, half} of legList) {
      thigh.rotation.set(mix(0, Math.PI / 2 - 0.06, stand), half * 0.12 * (1 - stand), -half * 0.02);
      thigh.position.x = half * mix(1.7, 2.1, stand);
      knee.rotation.set(-mix(0, Math.PI / 2 - 0.1, stand), 0, 0);
    }
    apron.rotation.x = -0.02 - stand * 0.04;
    for (const {shoulder, elbow, wrist, sword, half, holds} of armList) {
      const lift = holds ? raise : grip;
      const down = holds ? strike : 0;
      shoulder.rotation.set(mix(-0.2, 0.05, stand) - lift * 2.5 - down * 1.25, 0, half * (mix(0.1, 0.24, stand) + lift * 0.22));
      elbow.rotation.set(mix(-1.35, -0.5, stand) + lift * 0.1 + down * 0.15, 0, -half * 0.06);
      wrist.rotation.set(mix(0, -0.1, stand) + down * 0.5, 0, 0);
      if (sword) sword.rotation.x = mix(1.9, Math.PI / 2 + 0.25, Math.max(stand, raise));
    }
  };
  pose({});
  return {group: king, pose, head, neck, armList};
}

// A high-backed throne of blocks and columns, with no cross anywhere in it
export function buildThrone(materials) {
  const {throne, gold} = materials;
  const group = new THREE.Group();
  const block = (w, h, d, x, y, z, material = throne) => {
    const shape_ = new THREE.BoxGeometry(w, h, d, 2, 2, 2).translate(x, y, z);
    const mesh = new THREE.Mesh(shape_, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  block(13, 1.2, 10, 0, 0.6, -0.2);
  block(10, 6.4, 6, 0, 4.2, -1.4);
  block(10.6, 0.7, 6.6, 0, 7.6, -1.4, gold);
  block(11, 14, 1.6, 0, 14.6, -4.8);
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 1.6, 40, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 21.6, -4.8), throne);
  arch.castShadow = true;
  group.add(arch);
  group.add(new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.3, 10, 48, Math.PI).translate(0, 21.6, -3.9), gold));
  for (const half of [-1, 1]) {
    block(1.8, 0.8, 6.6, half * 5.9, 12.2, -1.2, gold);
    for (const z of [-3.6, 1.4]) block(1.4, 4.6, 1.2, half * 5.9, 9.5, z);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 22, 16).translate(half * 6.2, 11.6, -4.6), throne);
    column.castShadow = true;
    group.add(column, new THREE.Mesh(ball(1.15, half * 6.2, 23.5, -4.6, 20, 14), gold), new THREE.Mesh(new THREE.ConeGeometry(0.45, 2, 16).translate(half * 6.2, 25.3, -4.6), gold));
  }
  return group;
}
