// What else is in the graveyard: ravens and bats, will-o'-the-wisps, a lantern that wanders, horses of bone, a dragon of bone, what the
// skeleton king wears and swings, a guitar, and the earth that flies when a grave bursts.
import * as THREE from "three";
import {GLSL_NOISE, dent, join, noise3, roughen, tube} from "./bones.js";
import {buildFlames} from "./graveyard_world.js";
import {buildHorseHead} from "./skulls.js";
import {clamp, mix} from "./song.js";

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const place = new THREE.Object3D();

function compose(mesh, index, x, y, z, rx, ry, rz, size, order = "YXZ") {
  place.position.set(x, y, z);
  place.rotation.set(rx, ry, rz, order);
  place.scale.setScalar(size);
  place.updateMatrix();
  mesh.setMatrixAt(index, place.matrix);
}

// ------------------------------------------------------------------------------------------------ ravens and bats
function wingShape(isBat) {
  const points = isBat
    ? [[0, 0.16], [0.45, 0.34], [1.05, 0.2], [0.86, 0.02], [0.82, -0.2], [0.62, -0.04], [0.5, -0.27], [0.34, -0.08], [0.2, -0.28], [0.08, -0.1], [0, -0.16]]
    : [[0, 0.2], [0.4, 0.3], [0.85, 0.22], [1.3, 0.08], [1.02, 0.02], [1.24, -0.1], [0.94, -0.1], [1.08, -0.24], [0.76, -0.2], [0.8, -0.34], [0.5, -0.26], [0.2, -0.3], [0, -0.18]];
  return new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(Math.PI / 2);
}

export function buildFlyers(count, {isBat = false} = {}) {
  const material = new THREE.MeshStandardMaterial({color: isBat ? 0x0a0f0d : 0x0d1116, roughness: isBat ? 0.9 : 0.45, metalness: isBat ? 0 : 0.4, side: THREE.DoubleSide});
  const body = join([new THREE.SphereGeometry(0.16, 10, 8).scale(0.8, 0.8, 2), new THREE.SphereGeometry(0.11, 10, 8).translate(0, 0.06, 0.34),
                     new THREE.ConeGeometry(0.045, isBat ? 0.06 : 0.2, 5).rotateX(Math.PI / 2).translate(0, 0.05, 0.5),
                     isBat ? new THREE.ConeGeometry(0.05, 0.18, 4).translate(0.07, 0.19, 0.34) : new THREE.BoxGeometry(0.2, 0.02, 0.36).translate(0, 0, -0.42),
                     isBat ? new THREE.ConeGeometry(0.05, 0.18, 4).translate(-0.07, 0.19, 0.34) : new THREE.BoxGeometry(0.11, 0.02, 0.5).translate(0, 0, -0.48)]);
  const bodies = new THREE.InstancedMesh(body, material, count);
  const wing = wingShape(isBat);
  const wings = new THREE.InstancedMesh(wing, material, count * 2);
  const group = new THREE.Group();
  group.add(bodies, wings);
  for (const mesh of [bodies, wings]) mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const mirror = new THREE.Matrix4().makeScale(-1, 1, 1);
  // `spot(number)` gives {x, y, z, yaw, pitch, roll, size, flap}; flap is the angle of the wings
  group.show = (spot) => {
    for (let number = 0; number < count; number += 1) {
      const one = spot?.(number);
      if (!one) {
        bodies.setMatrixAt(number, HIDDEN);
        for (let half = 0; half < 2; half += 1) wings.setMatrixAt(number * 2 + half, HIDDEN);
        continue;
      }
      compose(bodies, number, one.x, one.y, one.z, one.pitch ?? 0, one.yaw ?? 0, one.roll ?? 0, one.size);
      bodies.getMatrixAt(number, matrix);
      wings.setMatrixAt(number * 2, local.makeRotationZ(one.flap).premultiply(matrix));
      wings.setMatrixAt(number * 2 + 1, local.makeRotationZ(-one.flap).multiply(mirror).premultiply(matrix));
    }
    bodies.instanceMatrix.needsUpdate = true;
    wings.instanceMatrix.needsUpdate = true;
  };

  return group;
}

// ------------------------------------------------------------------------------------------------ lights that wander
export function buildGlows(count, {isSoft = false} = {}) {   // soft round lights, without a bright heart when `isSoft`: `show(number => {x, y, z, size, colour, power} or null)`
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.copy(new THREE.PlaneGeometry(2, 2));
  const spots = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const colours = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute("aSpot", spots);
  geometry.setAttribute("aColour", colours);
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec4 aSpot; attribute vec3 aColour; varying vec2 at; varying vec3 colour; void main() { at = position.xy; colour = aColour; vec4 seen = viewMatrix * vec4(aSpot.xyz, 1.0); seen.xy += position.xy * aSpot.w; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying vec2 at; varying vec3 colour; void main() { float far = length(at); float soft = max(0.0, 1.0 - far); gl_FragColor = vec4(colour * (soft * soft * 0.55 + smoothstep(0.22, 0.05, far) * " + (isSoft ? "0.0" : "1.4") + "), 1.0); }",
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const colour = new THREE.Color();
  mesh.show = (read) => {
    for (let number = 0; number < count; number += 1) {
      const one = read(number);
      spots.setXYZW(number, one?.x ?? 0, one?.y ?? -100, one?.z ?? 0, one?.size ?? 0);
      colour.set(one?.colour ?? 0x000000).multiplyScalar(one?.power ?? 1);
      colours.setXYZ(number, colour.r, colour.g, colour.b);
    }
    spots.needsUpdate = true;
    colours.needsUpdate = true;
  };

  return mesh;
}

export function buildLantern(random) {
  const group = new THREE.Group();
  const iron = roughen(new THREE.MeshStandardMaterial({color: 0x2a241c, roughness: 0.45, metalness: 0.8}), {freq: 20, bump: 0.008, rust: 0x4a200a});
  const parts = [new THREE.BoxGeometry(0.5, 0.06, 0.5).translate(0, -0.36, 0), new THREE.ConeGeometry(0.42, 0.3, 4).rotateY(Math.PI / 4).translate(0, 0.46, 0),
                 new THREE.TorusGeometry(0.13, 0.022, 6, 20).translate(0, 0.72, 0)];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) parts.push(new THREE.CylinderGeometry(0.022, 0.022, 0.7, 6).translate(x * 0.22, -0.01, z * 0.22));
  group.add(new THREE.Mesh(join(parts), iron));
  const flame = buildFlames([{x: 0, y: -0.3, z: 0, size: 0.38}], random);
  flame.matrixAutoUpdate = false;
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8).scale(1, 1.5, 1), new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.5, 0.3)}));
  inner.position.y = -0.14;
  const light = new THREE.PointLight(0xff8a2a, 30, 24, 1.6);
  group.add(inner, light);
  group.light = light;

  return group;
}

// ------------------------------------------------------------------------------------------------ horses of bone
function horseShapes() {
  const bit = (points, thick, thin, sides = 7, segments = 10) => tube(points, (share) => mix(thick, thin, share) * (1 + 0.6 * Math.exp(-(((Math.min(share, 1 - share) - 0.04) / 0.07) ** 2))), sides, segments);
  const body = [bit([[0, 1.42, -0.85], [0, 1.52, -0.3], [0, 1.45, 0.25], [0, 1.6, 0.75]], 0.07, 0.07, 8, 20)];
  for (let number = 0; number < 14; number += 1) {
    const z = -0.82 + number * 0.115;
    const y = 1.47 + Math.sin(number * 0.4) * 0.035;
    body.push(tube([[0, y, z], [0, y + 0.19 - Math.abs(number - 11) * 0.008, z - 0.045]], (share) => 0.035 * (1 - share * 0.6), 5, 3));
  }
  for (let number = 0; number < 8; number += 1) {
    const z = -0.3 + number * 0.135;
    const deep = 0.62 - Math.abs(number - 4) * 0.05;
    for (const half of [-1, 1]) body.push(tube([[0, 1.47, z], [half * 0.27, 1.34, z - 0.03], [half * 0.3, 1.47 - deep * 0.7, z - 0.07], [half * 0.07, 1.47 - deep, z - 0.04]], (share) => 0.032 - share * 0.012, 6, 12));
  }
  for (const half of [-1, 1]) {
    body.push(new THREE.SphereGeometry(1, 14, 10).scale(0.05, 0.2, 0.24).rotateX(-0.4).rotateZ(-half * 0.35).translate(half * 0.16, 1.45, -0.72));
    body.push(new THREE.SphereGeometry(1, 14, 10).scale(0.04, 0.3, 0.14).rotateX(0.45).rotateZ(-half * 0.1).translate(half * 0.2, 1.33, 0.66));
  }
  // neck and head, turned about the withers
  const neck = [];
  for (let number = 0; number < 8; number += 1) {
    const share = number / 7;
    const [y, z] = [share * 0.66, share * 0.52 - share * share * 0.08];
    neck.push(new THREE.CylinderGeometry(0.075 - share * 0.025, 0.085 - share * 0.025, 0.1, 9).rotateX(0.62).translate(0, y, z));
    neck.push(tube([[0, y + 0.03, z - 0.04], [0, y + 0.13, z - 0.12]], (s) => 0.028 * (1 - s), 4, 2));
    neck.push(tube([[-0.11, y - 0.03, z], [0, y, z], [0.11, y - 0.03, z]], () => 0.022, 4, 4));
  }
  const eyes = join([-1, 1].map((half) => new THREE.SphereGeometry(0.022, 10, 8).translate(half * 0.076, 0.708, 0.605)));
  const BONE = 0x8f8362;
  const upper = join([bit([[0, 0, 0], [0, -0.33, -0.05], [0, -0.64, 0]], 0.075, 0.05)], BONE);
  const lower = join([bit([[0, 0, 0], [0, -0.3, 0.01], [0, -0.6, 0]], 0.048, 0.035), new THREE.CylinderGeometry(0.055, 0.1, 0.13, 10).translate(0, -0.67, 0.02)], BONE);
  const tail = join([0, -1, 1].map((half) => tube([[0, 0, 0], [half * 0.05, -0.08, -0.35], [half * 0.12, -0.45, -0.6], [half * 0.2, -0.82, -0.66]], (s) => 0.026 * (1 - s * 0.85), 5, 12)), BONE);

  const head = buildHorseHead().translate(0, 0.72, 0.52);

  return {body: join(body, BONE), neck: join([join(neck, BONE), head]), eyes, upper, lower, tail};
}

export function buildHorses(count, material, eyeMaterial) {
  const shapes = horseShapes();
  const group = new THREE.Group();
  const meshes = {};
  for (const [name, shape] of Object.entries(shapes)) {
    const mesh = new THREE.InstancedMesh(shape, name === "eyes" ? eyeMaterial : material, count * (name === "upper" || name === "lower" ? 4 : 1));
    mesh.frustumCulled = false;
    mesh.castShadow = name !== "eyes";
    meshes[name] = mesh;
    group.add(mesh);
  }
  for (let number = 0; number < count; number += 1) meshes.eyes.setColorAt(number, new THREE.Color(4, 1.2, 0.1));
  const root = new THREE.Matrix4();
  const limb = new THREE.Matrix4();
  const part = new THREE.Matrix4();
  const low = new THREE.Matrix4();
  const at = (x, y, z, rx) => new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z);
  // `spot(number)`: {x, y, z, yaw, size, go} where `go` is the angle of the gallop
  group.show = (spot) => {
    for (let number = 0; number < count; number += 1) {
      const one = spot?.(number);
      if (!one) {
        for (const [name, mesh] of Object.entries(meshes)) {
          const each = name === "upper" || name === "lower" ? 4 : 1;
          for (let index = 0; index < each; index += 1) mesh.setMatrixAt(number * each + index, HIDDEN);
        }
        continue;
      }
      const bounce = Math.abs(Math.sin(one.go)) * 0.22;
      place.position.set(one.x, one.y + bounce, one.z);
      place.rotation.set(Math.sin(one.go * 2) * 0.09, one.yaw, 0, "YXZ");
      place.scale.setScalar(one.size);
      place.updateMatrix();
      root.copy(place.matrix);
      meshes.body.setMatrixAt(number, root);
      part.multiplyMatrices(root, at(0, 1.55, 0.72, 0.12 + Math.sin(one.go * 2 + 1) * 0.16));
      meshes.neck.setMatrixAt(number, part);
      meshes.eyes.setMatrixAt(number, part);
      meshes.tail.setMatrixAt(number, part.multiplyMatrices(root, at(0, 1.44, -0.86, -0.3 + Math.sin(one.go * 2) * 0.3)));
      for (const [index, x, z, late] of [[0, -0.22, 0.66, 0], [1, 0.22, 0.66, 0.7], [2, -0.2, -0.7, 2.4], [3, 0.2, -0.7, 3.1]]) {
        const go = one.go * 2 + late;
        limb.multiplyMatrices(root, at(x, 1.3, z, -Math.sin(go) * 0.85));
        meshes.upper.setMatrixAt(number * 4 + index, limb);
        const bend = Math.max(0, Math.cos(go)) * 1.6 * (z > 0 ? 1 : -0.8);
        meshes.lower.setMatrixAt(number * 4 + index, low.multiplyMatrices(limb, at(0, -0.63, 0, bend)));
      }
    }
    for (const mesh of Object.values(meshes)) mesh.instanceMatrix.needsUpdate = true;
  };
  group.meshes = meshes;

  return group;
}

// ------------------------------------------------------------------------------------------------ the dragon of bone
export function buildDragon(material, clothMaterial) {
  const group = new THREE.Group();
  const SPINE = 74;
  const vertebra = join([new THREE.CylinderGeometry(0.4, 0.48, 0.72, 10, 2).rotateX(Math.PI / 2), tube([[0, 0.3, 0], [0, 1.15, -0.45]], (s) => 0.2 * (1 - s), 6, 4),
                         tube([[-0.9, -0.1, -0.2], [0, 0.1, 0], [0.9, -0.1, -0.2]], (s) => 0.07 + 0.1 * Math.sin(s * Math.PI), 6, 8)]);
  const spine = new THREE.InstancedMesh(dent(vertebra, 0.05, 4), material, SPINE);
  const rib = join([-1, 1].map((half) => tube([[half * 0.2, 0, 0], [half * 1.7, -0.3, -0.1], [half * 2.0, -1.9, -0.4], [half * 0.45, -2.85, -0.2]], (s) => 0.19 - s * 0.11, 7, 18)));
  const RIBS = 14;
  const ribs = new THREE.InstancedMesh(rib, material, RIBS);
  for (const mesh of [spine, ribs]) { mesh.frustumCulled = false; group.add(mesh); }

  const headParts = [tube([[0, 0.25, -0.5], [0, 0.55, 0.5], [0, 0.3, 1.6], [0, 0.1, 2.7], [0, -0.1, 3.1]], (s) => mix(0.95, 0.24, s) * (1 + 0.14 * Math.sin(s * 14)), 16, 30)];
  for (const half of [-1, 1]) {
    headParts.push(tube([[half * 0.55, 0.75, 0.1], [half * 1.1, 1.5, -0.8], [half * 1.25, 1.75, -2.1], [half * 0.9, 1.5, -3.1]], (s) => 0.28 * (1 - s) + 0.015, 9, 18));
    headParts.push(tube([[half * 0.75, 0.2, 0], [half * 1.3, 0.2, -0.9], [half * 1.5, -0.1, -1.6]], (s) => 0.17 * (1 - s) + 0.01, 7, 10));
    headParts.push(new THREE.TorusGeometry(0.36, 0.15, 8, 18).rotateY(half * 1.25).translate(half * 0.62, 0.55, 0.85));
    for (let tooth = 0; tooth < 9; tooth += 1) headParts.push(new THREE.ConeGeometry(0.085, 0.42 + (tooth % 3 === 0 ? 0.25 : 0), 6).rotateX(Math.PI).translate(half * mix(0.55, 0.14, tooth / 8), -0.4, 1.0 + tooth * 0.24));
  }
  const head = new THREE.Group();
  head.add(new THREE.Mesh(dent(join(headParts), 0.06, 3), material));
  const jawParts = [];
  for (const half of [-1, 1]) {
    jawParts.push(tube([[half * 0.75, 0, 0], [half * 0.55, -0.45, 1.0], [half * 0.22, -0.45, 2.2], [0, -0.4, 2.8]], (s) => 0.24 - s * 0.1, 9, 18));
    for (let tooth = 0; tooth < 8; tooth += 1) jawParts.push(new THREE.ConeGeometry(0.075, 0.36, 6).translate(half * mix(0.52, 0.14, tooth / 7), -0.22, 0.9 + tooth * 0.24));
  }
  const jaw = new THREE.Mesh(join(jawParts), material);
  jaw.position.set(0, -0.2, 0.1);
  head.add(jaw);
  const eyes = new THREE.Mesh(join([-1, 1].map((half) => new THREE.SphereGeometry(0.25, 12, 10).translate(half * 0.62, 0.55, 0.85))), new THREE.MeshBasicMaterial({color: new THREE.Color(4.5, 1.3, 0.1), fog: false}));
  head.add(eyes);
  group.add(head);

  // wings: an arm in two halves, fingers, and the torn skin between them
  const skin = (cornerList, rows) => {          // a sail between the bone along the top and the ragged lower edge
    const spots = [];
    const indices = [];
    const columns = 78;
    const read = (list, share) => {
      const at = share * (list.length - 1);
      const low = Math.min(list.length - 2, Math.floor(at));
      return [0, 1, 2].map((axis) => mix(list[low][axis], list[low + 1][axis], at - low));
    };
    for (let row = 0; row <= rows; row += 1) for (let column = 0; column <= columns; column += 1) {
      const [u, v] = [column / columns, row / rows];
      const [top, foot] = [read(cornerList[0], u), read(cornerList[1], u)];
      const sag = Math.sin(u * 18.72) ** 2 * v * 1.3 + (row === rows ? noise3(u * 34, 2, 5) * 1.6 : 0);
      const fold_ = (Math.sin(u * 56 + v * 3) * 0.16 + Math.sin(u * 23 - v * 7) * 0.2) * Math.sin(v * Math.PI * 0.9);      // the skin hangs in folds
      spots.push(mix(top[0], foot[0], v), mix(top[1], foot[1], v) - Math.sin(v * Math.PI) * 0.5 + fold_, mix(top[2], foot[2], v) + sag);
    }
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
      const a = row * (columns + 1) + column;
      indices.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    // veins along the folds, darker skin between them and toward the torn edge
    const tints = [];
    for (let row = 0; row <= rows; row += 1) for (let column = 0; column <= columns; column += 1) {
      const u = column / columns;
      const vein = Math.max(Math.abs(Math.cos(u * 18.72)) ** 16, Math.abs(Math.cos(u * 47 + (row / rows) * 9 + noise3(u * 9, row, 1) * 2)) ** 30 * 0.6);
      const tint = (0.35 + noise3(u * 21, row * 1.7, 3) * 0.6 + vein * 1.9 + Math.sin(u * 56 + (row / rows) * 3) * 0.18) * (1.15 - (row / rows) * 0.5);
      tints.push(tint, tint, tint);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
    geometry.setAttribute("aTear", new THREE.Float32BufferAttribute(Array.from({length: (rows + 1) * (columns + 1)}, (_, number) => [(number % (columns + 1)) / columns * 2.2, Math.floor(number / (columns + 1)) / rows, 4]).flat(), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  };
  const membrane = clothMaterial.clone();
  membrane.onBeforeCompile = clothMaterial.onBeforeCompile;
  membrane.customProgramCacheKey = clothMaterial.customProgramCacheKey;
  membrane.color.set(0x2e5446);
  membrane.emissive.set(0x04100b);
  const wingList = [-1, 1].map((half) => {
    const inner = new THREE.Group();
    const outer = new THREE.Group();
    inner.add(new THREE.Mesh(tube([[0, 0, 0], [half * 3.2, 0.9, 0.8], [half * 6.2, 0.5, 1.3]], (s) => 0.38 - s * 0.14, 9, 18), material),
              new THREE.Mesh(skin([[[0, 0, 0], [half * 3.2, 0.9, 0.8], [half * 6.2, 0.5, 1.3]], [[0, -0.4, -5], [half * 3.4, -0.2, -5.4], [half * 6.4, 0, -5.2]]], 8), membrane));
    outer.position.set(half * 6.2, 0.5, 1.3);
    const top = [[0, 0, 0], [half * 3.6, 0.4, 0.3], [half * 7.2, 0, -0.9], [half * 10.4, -0.3, -3.6]];
    outer.add(new THREE.Mesh(tube(top, (s) => 0.26 - s * 0.2, 8, 24), material), new THREE.Mesh(skin([top, [[half * 0.2, -0.5, -6.5], [half * 3.4, -0.4, -7], [half * 6.8, -0.4, -6], [half * 10.4, -0.3, -3.7]]], 8), membrane));
    for (const [x, z] of [[1.6, -6.4], [4.6, -6.6], [7.6, -5.4]]) outer.add(new THREE.Mesh(tube([[0.1 * half, 0, 0], [half * x * 0.62, 0.1, z * 0.4], [half * x, -0.3, z]], (s) => 0.15 * (1 - s) + 0.015, 6, 14), material));
    inner.add(outer);
    group.add(inner);
    return {inner, outer, half};
  });

  const ahead = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const behind = new THREE.Vector3();
  // `path(time, into)` gives where its head is at a moment; the body follows the same way
  group.show = (t, path, {flap = 0, open = 0.2, size = 1} = {}) => {
    let ribCount = 0;
    for (let number = 0; number < SPINE; number += 1) {
      const back = 0.06 + number * 0.021;
      path(t - back, spot);
      path(t - back + 0.03, ahead);
      spot.y += Math.sin(t * 5 - number * 0.22) * 0.35 * size;
      place.position.copy(spot);
      place.up.set(0, 1, 0);
      place.lookAt(ahead);
      const wide = (number < 14 ? 0.62 + number * 0.03 : number < 30 ? 1.15 : mix(1.1, 0.2, (number - 30) / (SPINE - 30))) * size;
      place.scale.setScalar(wide);
      place.updateMatrix();
      spine.setMatrixAt(number, place.matrix);
      if (number >= 13 && number < 13 + RIBS * 1 && ribCount < RIBS) {
        place.scale.setScalar(size * (0.65 + Math.sin(((number - 13) / RIBS) * Math.PI) * 0.6));
        place.updateMatrix();
        ribs.setMatrixAt(ribCount++, place.matrix);
      }
      if (number === 16) {
        for (const {inner, outer, half} of wingList) {
          inner.position.copy(spot);
          inner.quaternion.copy(place.quaternion);
          inner.rotateZ(half * flap * 0.7);
          inner.scale.setScalar(size * 1.15);
          outer.rotation.z = half * Math.sin(Math.asin(clamp(flap, -1, 1)) - 0.9) * 0.6;
        }
      }
    }
    path(t, spot);
    path(t + 0.05, ahead);
    path(t - 0.05, behind);
    head.position.copy(spot);
    head.lookAt(ahead);
    head.scale.setScalar(size * 1.25);
    jaw.rotation.x = open * 0.85;
    spine.instanceMatrix.needsUpdate = true;
    ribs.instanceMatrix.needsUpdate = true;
  };
  group.head = head;

  return group;
}

// ------------------------------------------------------------------------------------------------ the king's things
// Made in the measure of a skeleton of size 1, to be laid on its head, back and hand
export function buildCrownOfKing(metal) {
  const parts = [new THREE.CylinderGeometry(0.122, 0.115, 0.055, 40, 2, true).translate(0, 0.195, 0.005), new THREE.TorusGeometry(0.122, 0.009, 8, 48).rotateX(Math.PI / 2).translate(0, 0.17, 0.005),
                 new THREE.TorusGeometry(0.124, 0.007, 8, 48).rotateX(Math.PI / 2).translate(0, 0.222, 0.005)];
  const gems = [];
  for (let spike = 0; spike < 11; spike += 1) {
    const turn = (spike / 11) * Math.PI * 2;
    const [x, z] = [Math.sin(turn) * 0.122, Math.cos(turn) * 0.122 + 0.005];
    const high = spike % 2 ? 0.09 : 0.17;
    parts.push(tube([[x, 0.215, z], [x * 1.12, 0.215 + high * 0.6, z * 1.12], [x * 1.32, 0.215 + high, z * 1.32]], (s) => 0.019 * (1 - s) + 0.001, 6, 6));
    gems.push(new THREE.OctahedronGeometry(0.014).translate(x * 1.03, 0.196, z * 1.03));
  }
  const group = new THREE.Group();
  const gold = metal.clone();
  gold.onBeforeCompile = metal.onBeforeCompile;
  gold.customProgramCacheKey = metal.customProgramCacheKey;
  gold.color.set(0xa9a878);
  group.add(new THREE.Mesh(join(parts), gold), new THREE.Mesh(join(gems), new THREE.MeshBasicMaterial({color: new THREE.Color(0.35, 2.6, 1.2), fog: false})));

  return group;
}

// A church bell on a chain, hanging from y 0 downwards
export function buildBell(metal) {
  const profile = [[0.001, 0], [0.07, -0.005], [0.115, -0.04], [0.13, -0.11], [0.145, -0.2], [0.18, -0.27], [0.235, -0.315], [0.24, -0.34], [0.205, -0.335], [0.15, -0.26], [0.11, -0.14], [0.08, -0.05], [0.001, -0.03]];
  const bell = dent(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 40), 0.004, 40).translate(0, -0.3, 0);
  const parts = [bell];
  for (const [y, wide] of [[-0.6, 0.212], [-0.43, 0.145], [-0.36, 0.122]]) parts.push(new THREE.TorusGeometry(wide, 0.008, 6, 40).rotateX(Math.PI / 2).translate(0, y, 0));
  for (let link = 0; link < 8; link += 1) parts.push(new THREE.TorusGeometry(0.028, 0.008, 6, 12).rotateY(link % 2 ? Math.PI / 2 : 0).translate(0, -0.02 - link * 0.038, 0));
  const bronze = metal.clone();
  bronze.onBeforeCompile = metal.onBeforeCompile;
  bronze.customProgramCacheKey = metal.customProgramCacheKey;
  bronze.color.set(0x6f7a50);
  const group = new THREE.Group();
  // the hollow: ribbed walls, black up in the crown and faintly lit toward the mouth
  const inner = new THREE.LatheGeometry([[0.001, -0.04], [0.07, -0.058], [0.1, -0.14], [0.14, -0.255], [0.195, -0.325], [0.203, -0.336]].map(([x, y]) => new THREE.Vector2(x, y)), 48).translate(0, -0.3, 0);
  const spots = inner.attributes.position;
  const tints = new Float32Array(spots.count * 3);
  for (let index = 0; index < spots.count; index += 1) {
    const depth = clamp((-spots.getY(index) - 0.34) / 0.3);
    const rib = 0.75 + 0.25 * Math.sin(spots.getY(index) * 190) + 0.2 * Math.sin(Math.atan2(spots.getZ(index), spots.getX(index)) * 24);
    tints.fill(depth ** 5 * 0.85 * rib + 0.006, index * 3, index * 3 + 3);
  }
  inner.setAttribute("color", new THREE.BufferAttribute(tints, 3));
  const inside = new THREE.Mesh(inner, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}));
  // the clapper, hung from the crown, its ball just below the mouth
  const clapper = new THREE.Group();
  clapper.position.y = -0.36;
  clapper.add(new THREE.Mesh(join([new THREE.CylinderGeometry(0.011, 0.017, 0.27, 8).translate(0, -0.135, 0), new THREE.SphereGeometry(0.052, 20, 14).translate(0, -0.3, 0),
                                   new THREE.CylinderGeometry(0.012, 0.02, 0.05, 8).translate(0, -0.365, 0)]), bronze));
  group.add(new THREE.Mesh(join(parts), bronze), inside, clapper);
  group.glow = inside.material;
  group.swing = (phase, power) => clapper.rotation.set(Math.sin(phase * Math.PI) * 0.16 * power, 0, Math.sin(phase * Math.PI + 0.5) * (0.2 + 0.25 * power));

  return group;
}

export function buildCape(material) {          // a long torn cloak from the shoulders to the ankles; `show(t, wind)`
  const [columns, rows] = [90, 80];
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const spots = geometry.attributes.position;
  const home = Array.from({length: spots.count}, (_, index) => [spots.getX(index) + 0.5, 0.5 - spots.getY(index)]);
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(spots.count * 3).fill(1), 3));
  geometry.setAttribute("aTear", new THREE.BufferAttribute(new Float32Array(home.flatMap(([u, v]) => [u * 2, v, 9])), 3));
  const own = material.clone();
  own.onBeforeCompile = material.onBeforeCompile;
  own.customProgramCacheKey = material.customProgramCacheKey;
  own.color.set(0x23493a);
  const mesh = new THREE.Mesh(geometry, own);
  mesh.frustumCulled = false;
  mesh.show = (t, wind = 1) => {
    home.forEach(([u, v], number) => {
      // deep folds that hang from the shoulders, and the wind that carries the lower half to one side
      const fold = Math.sin(u * 37 + Math.sin(v * 3 + t) * 1.5) * 0.045 + Math.sin(u * 17 - t * 1.3) * 0.035;
      const wave = Math.sin(u * 9 + t * 2.6 - v * 7) * 0.09 + Math.sin(t * 1.7 - v * 4.5 + u * 3) * 0.12;
      spots.setXYZ(number, (u - 0.5) * (0.74 + v * 0.95) + (v ** 2) * (0.42 + Math.sin(t * 1.2 - v * 3) * 0.2) * wind,
                   0.57 - v * 1.5 + v * v * v * 0.3 * wind + (u - 0.5) * (u - 0.5) * 0.1, -0.16 - v * v * 0.34 * wind + fold * (0.35 + v) + wave * v * v);
    });
    spots.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  mesh.show(0);

  return mesh;
}

// The king's broad armour on both shoulders: layered plates with long spikes, a collar, and chains across the chest. In the measure of
// his skeleton, to be laid on its back
export function buildMantle(metal, bone) {
  const plates = [];
  const spikes = [];
  for (const half of [-1, 1]) {
    for (let plate = 0; plate < 4; plate += 1) {
      const shell = new THREE.SphereGeometry(0.17 - plate * 0.012, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.4);
      dent(shell, 0.012, 24);
      plates.push(shell.scale(1.2, 0.8, 1.2).rotateZ(-half * (0.2 + plate * 0.27)).translate(half * (0.34 + plate * 0.043), 0.47 - plate * 0.05, -0.02));
      plates.push(new THREE.TorusGeometry(0.155 - plate * 0.012, 0.011, 6, 40).rotateX(Math.PI / 2).scale(1.2, 1, 1.2).rotateZ(-half * (0.2 + plate * 0.27))
        .translate(half * (0.355 + plate * 0.049), 0.513 - plate * 0.06, -0.02));
    }
    for (let number = 0; number < 4; number += 1) {
      const x = half * (0.29 + number * 0.065);
      const high = 0.25 - number * 0.028;
      spikes.push(tube([[x, 0.57 - number * 0.028, -0.03], [x + half * 0.05, 0.57 + high * 0.6, -0.05], [x + half * 0.11, 0.57 + high, -0.04]], (s) => 0.027 * (1 - s) + 0.002, 8, 10));
    }
    for (let link = 0; link < 15; link += 1) {
      const share = link / 14;
      plates.push(new THREE.TorusGeometry(0.02, 0.0055, 6, 10).rotateY(link % 2 ? 1.4 : 0.1).translate(half * mix(0.3, -0.04, share), mix(0.45, 0.08, share) - Math.sin(share * Math.PI) * 0.05, 0.185));
    }
  }
  plates.push(dent(new THREE.TorusGeometry(0.125, 0.038, 10, 40), 0.006, 40).rotateX(Math.PI / 2 + 0.2).translate(0, 0.575, -0.015));
  plates.push(new THREE.TorusGeometry(0.19, 0.03, 8, 48).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, 0.06, 0.0));
  for (const x of [-0.12, 0, 0.12]) plates.push(dent(new THREE.BoxGeometry(0.1, 0.24, 0.025, 6, 12, 2), 0.01, 30).translate(x, -0.08, 0.17 - Math.abs(x) * 0.3));
  const group = new THREE.Group();
  const claws = new THREE.Mesh(join(spikes, 0x8a7a54), bone);
  group.add(new THREE.Mesh(join(plates), metal), claws);
  group.traverse((part) => { part.castShadow = true; part.receiveShadow = true; });

  return group;
}

export function buildGuitar(metal) {
  const body = new THREE.Shape([[0, 0.02], [0.1, 0.08], [0.3, 0.24], [0.33, 0.2], [0.2, 0.02], [0.13, -0.01], [0.21, -0.1], [0.3, -0.22], [0.26, -0.25], [0.06, -0.13], [-0.03, -0.1], [-0.04, -0.03]].map(([x, y]) => new THREE.Vector2(x, y)));
  const red = roughen(new THREE.MeshStandardMaterial({color: 0x1f6a4c, roughness: 0.3, metalness: 0.4}), {freq: 22, bump: 0.004, crack: 0.6, much: 0.7});
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.ExtrudeGeometry(body, {depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2}), red),
            new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.045, 0.028).translate(-0.29, -0.035, 0.05), metal), new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, 0.03).rotateZ(-0.2).translate(-0.62, -0.025, 0.05), red),
            new THREE.Mesh(join([0.06, 0.15].map((x) => new THREE.BoxGeometry(0.045, 0.11, 0.02).translate(x, -0.02, 0.064))), metal));
  const strings = new THREE.Mesh(join(Array.from({length: 4}, (_, number) => new THREE.BoxGeometry(0.76, 0.0032, 0.003).translate(-0.19, -0.05 + number * 0.011, 0.082))), new THREE.MeshBasicMaterial({color: new THREE.Color(0.5, 2.2, 1.2)}));
  group.add(strings);
  group.strings = strings.material;

  return group;
}

// ------------------------------------------------------------------------------------------------ what a bursting grave throws
// `burstList`: {t, x, y, z, size}. Clods fly out and fall, a column of ghost light stands up, and a mound with a hole stays
export function buildBursts(burstList, random, earth) {
  const CLODS = 60;
  const LASTS = 1.7;
  const most = 14;
  const clod = dent(new THREE.IcosahedronGeometry(0.13, 1), 0.05, 11);
  const clods = new THREE.InstancedMesh(clod, earth, most * CLODS);
  clods.frustumCulled = false;
  clods.castShadow = true;
  const flight = burstList.map(() => Array.from({length: CLODS}, () => {
    const turn = random() * Math.PI * 2;
    const out = 0.6 + random() * 3.4;
    return {vx: Math.cos(turn) * out, vz: Math.sin(turn) * out, vy: 2.5 + random() ** 1.5 * 8, size: 0.35 + random() ** 2 * 1.5, spin: random() * 14 - 7};
  }));
  const shaftMaterial = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {now: {value: 0}, power: {value: 0}},
    vertexShader: "varying vec3 at, side, look; void main() { at = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `${GLSL_NOISE} uniform float now, power; varying vec3 at, side, look;
      void main() {
        float face = abs(dot(normalize(side + vec3(1e-5)), normalize(look)));
        float run = nFbm(vec3(atan(at.z, at.x) * 2.5, at.y * 3.0 - now * 6.0, now));
        float fade = pow(clamp(1.0 - at.y, 0.0, 1.0), 1.8);
        gl_FragColor = vec4(vec3(0.12, 0.95, 0.45) * pow(face, 1.6) * fade * smoothstep(0.3, 0.75, run) * power * 1.5, 1.0);
      }`,
  });
  const shaftShape = new THREE.CylinderGeometry(1.5, 0.55, 1, 28, 1, true).translate(0, 0.5, 0);
  const shafts = Array.from({length: most}, () => {
    const shaft = new THREE.Mesh(shaftShape, shaftMaterial());
    shaft.frustumCulled = false;
    shaft.renderOrder = 3;
    return shaft;
  });
  // the mound and the hole stay
  // broken clods thrown round the hole, never a smooth ring
  const ring = join(Array.from({length: 46}, (_, number) => {
    const turn = number / 46 * Math.PI * 2 + random() * 0.4;
    const out = 0.72 + random() * 0.5;
    const size = 0.05 + random() ** 2 * 0.17;
    return dent(new THREE.IcosahedronGeometry(size, 1), size * 0.55, 13).scale(1, 0.7, 1).translate(Math.cos(turn) * out, size * 0.25, Math.sin(turn) * out * 1.35);
  }));
  const mounds = new THREE.InstancedMesh(ring, earth, burstList.length);
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.68, 24).rotateX(-Math.PI / 2).scale(1, 1, 1.35), new THREE.MeshBasicMaterial({color: new THREE.Color(0.0015, 0.003, 0.002)}), burstList.length);
  mounds.receiveShadow = true;
  mounds.frustumCulled = false;
  holes.frustumCulled = false;
  const group = new THREE.Group();
  group.add(clods, mounds, holes, ...shafts);
  group.show = (t) => {
    burstList.forEach((burst, number) => {
      const isOpen = t >= burst.t && t < (burst.until ?? Infinity);
      compose(mounds, number, burst.x, burst.y + 0.02, burst.z, 0, number * 2.4, 0, isOpen ? burst.size : 0.0001);
      compose(holes, number, burst.x, burst.y + 0.09, burst.z, 0, number * 2.4, 0, isOpen ? burst.size : 0.0001);
    });
    mounds.instanceMatrix.needsUpdate = true;
    holes.instanceMatrix.needsUpdate = true;
    const liveList = [];
    for (let number = 0; number < burstList.length; number += 1) if (t >= burstList[number].t && t < burstList[number].t + LASTS) liveList.push(number);
    const shown = liveList.slice(-most);
    for (let slot = 0; slot < most; slot += 1) {
      const number = shown[slot];
      const burst = burstList[number];
      const age = burst ? t - burst.t : 0;
      shafts[slot].visible = Boolean(burst) && age < 0.9;
      if (burst) {
        shafts[slot].position.set(burst.x, burst.y, burst.z);
        shafts[slot].scale.set(burst.size * (0.7 + age * 0.6), burst.size * 7.5 * (0.4 + Math.min(1, age * 5) * 0.6), burst.size * (0.7 + age * 0.6));
        shafts[slot].material.uniforms.now.value = t;
        shafts[slot].material.uniforms.power.value = (1 - age / 0.9) ** 1.4;
      }
      for (let index = 0; index < CLODS; index += 1) {
        const at = slot * CLODS + index;
        if (!burst) { clods.setMatrixAt(at, HIDDEN); continue; }
        const one = flight[number][index];
        const high = one.vy * age - 9 * age * age;
        compose(clods, at, burst.x + one.vx * age * burst.size, burst.y + Math.max(0.05, high * burst.size), burst.z + one.vz * age * burst.size,
                high > 0 ? one.spin * age : 0, high > 0 ? one.spin * age * 0.7 : index, 0, one.size * burst.size * (burst.clod ?? 1) * (1 - (age / LASTS) ** 4));
      }
    }
    clods.instanceMatrix.needsUpdate = true;
  };

  return group;
}
