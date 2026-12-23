// The set pieces of the locomotive's extreme events: the wall of rock and the hall of crystals inside it, and the two cliffs of the leap.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {NOISE_GLSL, buildStone} from "./locomotive-world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (value, span) => ((value % span) + span) % span;

// The mountain: `show(wall, burst)` stands its face at z = wall; `burst` seconds after the engine struck it, its middle flies apart
export function buildMountain(random) {
  const group = new THREE.Group();
  const rock = buildRock(0x8a4a32);
  const stone = buildStone(random, 4);
  // Behind the stones stands the body of the mountain, so no sky shows between them; its middle gives way with them
  const body = [[-78, 40, 132, 130], [78, 40, 132, 130], [0, 70, 26, 80]].map(([x, y, wide, high]) => {
    const block = new THREE.Mesh(new THREE.BoxGeometry(wide, high, 5), rock);
    block.position.set(x, y, 6);
    group.add(block);
    return block;
  });
  const heart = new THREE.Mesh(new THREE.BoxGeometry(26, 34, 5), rock);
  group.add(heart);
  const list = [];
  for (let row = 0; row < 15; row += 1) {
    for (let column = -12; column <= 12; column += 1) {
      const x = column * 9 + (row % 2) * 4.5 + (random() - 0.5) * 5;
      const y = row * 7.4 - 4 + (random() - 0.5) * 4;
      const far = Math.hypot(x * 1.1, y - 7);
      list.push({x, y, z: (random() - 0.5) * 6 + Math.max(0, y - 55) * 0.5, far, size: [7.5 + random() * 4, 6 + random() * 3, 5 + random() * 4], turn: [random() * 6, random() * 6, random() * 6], spin: V(random() - 0.5, random() - 0.5, random() - 0.5)});
    }
  }
  const face = new THREE.InstancedMesh(stone, rock, list.length);
  face.frustumCulled = false;
  face.castShadow = face.receiveShadow = true;
  group.add(face);
  const spot = new THREE.Object3D();
  function show(wall, burst, deep = 1) {
    list.forEach((item, index) => {
      spot.position.set(item.x, item.y, wall + item.z * deep);
      spot.rotation.set(...item.turn);
      spot.scale.set(...item.size);
      // The stones the engine went through fly out from the blow, forward and up, and stay where they fall
      if (burst > 0 && item.far < 26) {
        const push = 26 * (1.15 - item.far / 30);
        const age = Math.min(burst, 3.2);
        const flat = Math.max(1, item.far);
        spot.position.x += (item.x / flat) * push * age * 0.9 + item.spin.x * age * 14;
        spot.position.y = Math.max(-1, item.y + ((item.y - 5) / flat) * push * age * 0.8 + 10 * age - 9 * age * age);
        spot.position.z += age * (18 + item.spin.z * 30) * deep;
        spot.rotation.x += age * item.spin.y * 8;
        spot.rotation.z += age * item.spin.x * 8;
        spot.scale.multiplyScalar(0.55);
        if (Math.abs(spot.position.x) < 9 && spot.position.y < 16) spot.position.x = (item.x < 0 ? -1 : 1) * (10 + Math.abs(item.spin.x) * 14);
      }
      spot.updateMatrix();
      face.setMatrixAt(index, spot.matrix);
    });
    face.instanceMatrix.needsUpdate = true;
    for (const block of body) block.position.z = wall + 6 * deep;
    heart.position.set(0, 12, wall + 4 * deep);
    heart.visible = burst <= 0;
  }
  return {group, show};
}

// Layered rock: bands by height, grain and cracks from the point's own place
export function buildRock(colour) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: 0.95});
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRock;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 rockAt = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          rockAt = instanceMatrix * rockAt;
        #endif
        vRock = rockAt.xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRock; ${NOISE_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float band = grain(vec2(vRock.y * 0.34 + fbm(vRock.xz * 0.07) * 2.2, 4.0));
        vec2 face = vec2(vRock.x + vRock.z, vRock.y);
        float level = fract(vRock.y * 0.27 + fbm(vRock.xz * 0.05) * 1.3);       // strata: a dark seam, a pale lip above it
        diffuseColor.rgb *= (0.5 + band * 0.95) * (0.7 + fbm(face * 0.55) * 0.65) * (1.0 - smoothstep(0.035, 0.0, abs(grain(face * vec2(0.45, 0.16)) - 0.5)) * 0.55);
        diffuseColor.rgb *= 1.0 - smoothstep(0.11, 0.0, level) * 0.55 + smoothstep(0.14, 0.2, level) * smoothstep(0.34, 0.2, level) * 0.45;
        float split = cracked(vRock.xz * 0.16 + vRock.y * 0.02);
        diffuseColor.rgb *= 1.0 - smoothstep(0.07, 0.0, split) * 0.5;
        diffuseColor.rgb *= 1.0 + (step(0.8, grain(vRock.xz * 2.3)) * 0.35 - step(0.82, grain(vRock.xz * 1.7 + 9.0)) * 0.35);`);
  };
  return material;
}

// A hall as large as a city: crystals of many heights grow from its floor, hang from its roof and lean from its walls
export function buildHall(random) {
  const group = new THREE.Group();
  const shaft = (() => {
    const parts = new THREE.CylinderGeometry(0.55, 1, 7, 6, 1).translate(0, 3.5, 0).toNonIndexed();
    const tip = new THREE.ConeGeometry(0.55, 1.8, 6).translate(0, 7.9, 0).toNonIndexed();
    const geometry = new THREE.BufferGeometry();
    for (const name of ["position", "normal"]) geometry.setAttribute(name, new THREE.Float32BufferAttribute([...parts.attributes[name].array, ...tip.attributes[name].array], 3));
    return geometry;
  })();
  // The six ridges of the shaft and its tip, and the ring between them, as thin rods: the edges that catch the engine's lamp
  const ridges = (() => {
    const list = [];
    const rod = (from, to) => {
      const way = to.clone().sub(from);
      const piece = new THREE.CylinderGeometry(0.022, 0.022, way.length(), 3, 1, true);
      piece.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.normalize()));
      const middle = from.clone().add(to).multiplyScalar(0.5);
      list.push(piece.translate(middle.x, middle.y, middle.z).toNonIndexed());
    };
    const around = (number, radius, y) => V(Math.sin(number / 6 * Math.PI * 2) * radius, y, Math.cos(number / 6 * Math.PI * 2) * radius);
    for (let number = 0; number < 6; number += 1) {
      rod(around(number, 1.01, 0), around(number, 0.56, 7));
      rod(around(number, 0.56, 7), V(0, 8.82, 0));
      rod(around(number, 0.56, 7), around(number + 1, 0.56, 7));
    }
    const geometry = new THREE.BufferGeometry();
    for (const name of ["position"]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list.flatMap((part) => [...part.attributes[name].array]), 3));
    return geometry;
  })();
  const beatShine = {value: 0};
  const hues = [0x35e0d8, 0x8a5cff, 0xff62c8, 0xffc050];
  const meshList = hues.map((hue) => {
    const material = new THREE.MeshStandardMaterial({color: new THREE.Color(hue).multiplyScalar(0.3), roughness: 0.3, metalness: 0.5, emissive: hue, emissiveIntensity: 0.1, flatShading: true});
    material.onBeforeCompile = (shader) => {          // light stored inside: a core that wavers in the depth of the stone
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vIn;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvIn = position;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vIn; ${NOISE_GLSL}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          float up = vIn.y / 8.8;
          float facing = abs(dot(normalize(vViewPosition), normal));
          float veil = fbm(vec2((vIn.x + vIn.z) * 2.6, vIn.y * 0.9)) * 1.6 - 0.25;
          float core = pow(facing, 3.0) * clamp(veil, 0.0, 1.0);
          totalEmissiveRadiance *= 0.12 + core * 4.2 + pow(1.0 - up, 3.0) * 2.0 + smoothstep(0.8, 1.0, up) * 1.4;
          totalEmissiveRadiance += vec3(1.0) * core * core * core * emissive.g * 0.35;`);
    };
    const edgeMaterial = new THREE.ShaderMaterial({
      uniforms: {hue: {value: new THREE.Color(hue)}, beat: beatShine}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vWorld; varying float vFar;
        void main() { vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0); vWorld = world.xyz; vec4 seen = viewMatrix * world; vFar = -seen.z; gl_Position = projectionMatrix * seen; }`,
      fragmentShader: `uniform vec3 hue; uniform float beat; varying vec3 vWorld; varying float vFar;
        void main() {
          vec3 from = vWorld - vec3(0.0, 12.9, 17.6);                  // the great lamp and the way it shines
          float lamp = smoothstep(0.35, 0.9, normalize(from).z) * smoothstep(190.0, 20.0, length(from));
          float near = smoothstep(75.0, 8.0, length(vWorld - vec3(0.0, 8.0, clamp(vWorld.z, -55.0, 20.0))));
          vec3 colour = hue * (0.28 + beat * 0.25) + vec3(1.0, 0.82, 0.55) * (lamp * 1.5 + near * 0.7);
          gl_FragColor = vec4(colour * smoothstep(330.0, 60.0, vFar), 1.0);
        }`,
    });
    const LARGE = 180;
    const SMALL = 720;
    const COLUMNS = 7;
    const mesh = new THREE.InstancedMesh(shaft, material, LARGE + SMALL + COLUMNS);
    const edges = new THREE.InstancedMesh(ridges, edgeMaterial, LARGE + SMALL + COLUMNS);
    mesh.frustumCulled = edges.frustumCulled = false;
    group.add(mesh, edges);
    const list = Array.from({length: LARGE}, () => {
      const where = random();
      const side = random() < 0.5 ? -1 : 1;
      const item = {along: random(), wide: 1.4 + random() ** 2 * 5.5, tall: 1 + random() ** 3 * 8, turn: random() * 6};
      if (where < 0.4) return {...item, spot: [side * (58 + random() * 70), -3, 0], lean: [(random() - 0.5) * 0.7, side * (random() * 0.6)]};
      if (where < 0.7) return {...item, spot: [(random() - 0.5) * 220, 108 + random() * 30, 0], lean: [Math.PI + (random() - 0.5) * 0.7, (random() - 0.5) * 0.7]};
      return {...item, spot: [side * (120 + random() * 25), random() * 95, 0], lean: [(random() - 0.5) * 0.8, side * (1.2 + random() * 0.6)]};
    });
    // Little ones crowd the feet of the large, and line the way along the floor
    for (let number = 0; number < SMALL; number += 1) {
      const size = {wide: 0.35 + random() ** 2 * 1.1, tall: 0.15 + random() ** 2 * 0.75, turn: random() * 6};
      if (number % 3 === 0) {
        const side = random() < 0.5 ? -1 : 1;
        list.push({...size, along: random(), spot: [side * (13 + random() * 30), -2.4, 0], lean: [(random() - 0.5) * 1.1, side * random() * 0.9]});
        continue;
      }
      const host = list[number % LARGE];
      const [x, y] = [host.spot[0] + (random() - 0.5) * host.wide * 4, host.spot[1] + (random() - 0.5) * 2];
      list.push({...size, along: host.along + (random() - 0.5) * host.wide * 4 / 420, spot: [Math.abs(x) < 13 ? Math.sign(x) * 13 : x, y, 0], lean: [host.lean[0] + (random() - 0.5) * 1.2, host.lean[1] + (random() - 0.5) * 1.2]});
    }
    // Pillars from the floor to the roof, one behind the other into the deep
    for (let number = 0; number < COLUMNS; number += 1) {
      const side = (number + hues.indexOf(hue)) % 2 ? 1 : -1;
      list.push({along: (number + random() * 0.6) / COLUMNS, wide: 3.5 + random() * 3, tall: 15 + random() * 3, turn: random() * 6, spot: [side * (62 + random() * 45), -6, 0], lean: [(random() - 0.5) * 0.18, (random() - 0.5) * 0.18]});
    }
    return {mesh, edges, list, material};
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(330, 600, 30, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x181230, roughness: 0.42, metalness: 0.5, flatShading: true}));
  const spots = floor.geometry.attributes.position;
  for (let index = 0; index < spots.count; index += 1) spots.setY(index, -2.4 + (Math.abs(spots.getX(index)) > 12 ? random() * 3 : 0));
  floor.geometry.computeVertexNormals();
  group.add(floor);
  // The cave round it all: a rough tube of dark rock along the line
  const shell = new THREE.CylinderGeometry(152, 152, 900, 64, 90, true).rotateX(Math.PI / 2);
  const points = shell.attributes.position;
  for (let index = 0; index < points.count; index += 1) {
    const [x, y, z] = [points.getX(index), points.getY(index), points.getZ(index)];
    const swell = 1 + Math.sin(x * 0.11 + z * 0.07) * 0.08 + Math.sin(y * 0.19 + z * 0.13) * 0.06 + (random() - 0.5) * 0.05;
    points.setXYZ(index, x * swell, y * swell * 1.02, z);
  }
  shell.computeVertexNormals();
  const cave = buildRock(0x3a2a62);
  cave.side = THREE.DoubleSide;
  cave.flatShading = true;
  group.add(new THREE.Mesh(shell, cave));
  const spot = new THREE.Object3D();
  function show(way, beat) {
    beatShine.value = beat;
    meshList.forEach(({mesh, edges, list, material}, hue) => {
      material.emissiveIntensity = 0.09 + beat * (hue % 2 ? 0.08 : 0.18);
      list.forEach((item, index) => {
        spot.position.set(item.spot[0], item.spot[1], wrap(item.along * 420 - way, 420) - 190);
        spot.rotation.set(item.lean[0], item.turn, item.lean[1]);
        spot.scale.set(item.wide, item.tall, item.wide);
        spot.updateMatrix();
        mesh.setMatrixAt(index, spot.matrix);
        edges.setMatrixAt(index, spot.matrix);
      });
      mesh.instanceMatrix.needsUpdate = edges.instanceMatrix.needsUpdate = true;
    });
  }
  return {group, show};
}

// A cliff of layered rock with its face at z = 0 and its top at y = -0.7; it goes back towards `way` (+1 or -1)
export function buildCliff(random, way) {
  const geometry = new THREE.BoxGeometry(240, 120, 150, 120, 60, 50).translate(0, -60.7, way * 75);
  const spots = geometry.attributes.position;
  const lumps = (x, y, z) => Math.sin(x * 0.17 + Math.sin(y * 0.11) * 3) + Math.sin(z * 0.23 + x * 0.07) + Math.sin(y * 0.41 + z * 0.13) * 0.6;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const layer = Math.sin(y * 0.33 + Math.sin(x * 0.05) * 2);
    const rough = lumps(x, y, z) * 2.2 + (random() - 0.5) * 0.7;
    const isTop = y > -1.5;
    spots.setXYZ(index, x + (isTop ? 0 : rough), y + (isTop && Math.abs(x) > 12 ? (lumps(x * 0.6, 3, z * 0.6) + 2) * 0.8 : 0), z - way * (isTop ? 0 : Math.max(0, rough + layer * 2.6) * (y > -8 ? 0.2 : 1)));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, buildRock(0x80503c));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}
