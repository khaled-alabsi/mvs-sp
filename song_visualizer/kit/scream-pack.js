// The rocks and the pack of `scream`: the broad crag the great wolf stands on, a ring of smaller crags round the plain, and on each a
// wolf with the great wolf's own head and coat, standing, sitting or lying, who throws up his head and howls in his own time.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {HINGE, RINGS_OF_FUR, buildWolf} from "./scream-wolf.js";
import {buildRock} from "./scream-world.js";
import {clamp, smooth} from "./song.js";

const PANES = [new THREE.Color(0x8d9cc4), new THREE.Color(0x2c3252), new THREE.Color(0xc9d2ee)];    // clear, smoky, bright glass
const EYE = new THREE.Color(0xffb020);
const POSES = ["stand", "sit", "lie"];

// A broken pillar of rock with a flat top at y = `high`
function pillar(random, radiusX, radiusZ, high) {
  const geometry = new THREE.CylinderGeometry(1, 1.3, high + 3, 13, 5);
  const p = geometry.attributes.position, found = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(1)},${p.getZ(i).toFixed(2)}`;
    const isTop = p.getY(i) > (high + 3) / 2 - 0.01;
    if (!found.has(key)) found.set(key, [0.8 + random() * 0.45, isTop ? 0 : (random() - 0.5) * high * 0.14]);
    const [out, up] = found.get(key);
    p.setXYZ(i, p.getX(i) * radiusX * out, p.getY(i) + (high - 3) / 2 + up, p.getZ(i) * radiusZ * out);
  }
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

export function buildCrag(random, uniforms, high) {
  const group = new THREE.Group();
  const material = buildRock(uniforms, {colour: 0x565666, roughness: 0.7, glow: 0.8, key: "crag"});
  const add = (x, z, rx, rz, tall, tilt = 0) => {
    const mesh = new THREE.Mesh(pillar(random, rx, rz, tall), material);
    mesh.position.set(x, 0, z);
    mesh.rotation.set((random() - 0.5) * tilt, random() * tilt * 6, (random() - 0.5) * tilt);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(0, -10, 20, 36, high);
  for (let i = 0; i < 26; i += 1) {                  // steps and fallen blocks round its foot
    const turn = (i / 26) * Math.PI * 2 + random() * 0.2;
    add(Math.sin(turn) * (20 + random() * 6), -10 + Math.cos(turn) * (35 + random() * 8), 3 + random() * 5, 3 + random() * 5, 1 + random() * random() * (high - 2), 0.25);
  }
  return group;
}

// the small wolf laid down or sat on his haunches
function settle(wolf, pose) {
  wolf.show({t: 0, howl: 0, lie: pose === "lie" ? 1 : 0, jaw: 0.001, yaw: 0, step: 0, stride: 0, shake: 0,
             raise: new Array(RINGS_OF_FUR).fill(0), glow: 0, bass: 0, wake: 1, cracks: [-9, -9, -9, -9, -9], burst: -9});
  wolf.body.rotation.x = 0;
  wolf.body.position.z = 0;
  if (pose === "sit") {
    const hips = new THREE.Vector3(0, 29.5, -18);
    wolf.body.rotation.x = -0.6;
    wolf.body.position.set(0, 14, -18).sub(hips.applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.6));
    for (const {shoulder, elbow, wrist} of wolf.joints.front) { shoulder.rotation.x = 0.6; elbow.rotation.x = 0; wrist.rotation.x = 0; }
    for (const {hip, knee, hock, foot} of wolf.joints.hind) { hip.rotation.x = -0.25; knee.rotation.x = 1.45; hock.rotation.x = -1.55; foot.rotation.x = 0.95; }
    wolf.joints.neckLow.rotation.x = 0.45;
    wolf.joints.tail[0].rotation.x = 0.3;
  }
  wolf.group.updateMatrixWorld(true);
}

// every surface of the wolf as he sits now, in three parts: the body, the neck with the head, the lower jaw
function bake(wolf) {
  const parts = {body: [], neck: [], jaw: []};
  const without = new Set(wolf.unbaked);
  const matrix = new THREE.Matrix4(), own = new THREE.Matrix4();
  const walk = (object, part) => {
    if (without.has(object) || object.userData.skip) return;
    const inside = object === wolf.joints.jaw ? "jaw" : object === wolf.joints.neckLow ? "neck" : part;
    if (object.isMesh) {
      const source = object.geometry, material = object.material;
      if (!source.boundingSphere) source.computeBoundingSphere();
      const isEye = material.isShaderMaterial;
      // the small teeth and lumps of gum are not seen from as far as the pack stands
      if (object.isInstancedMesh || isEye || source.boundingSphere.radius > 1.5) {
        const flat = source.index ? source.toNonIndexed() : source.clone();
        const bare = new THREE.BufferGeometry();
        bare.setAttribute("position", flat.attributes.position.clone());
        bare.setAttribute("normal", flat.attributes.normal.clone());
        const count = bare.attributes.position.count;
        for (let i = 0; i < (object.isInstancedMesh ? object.count : 1); i += 1) {
          matrix.copy(object.matrixWorld);
          let colour = isEye ? EYE : material.color, shine = isEye ? 3 : 0;
          if (object.isInstancedMesh) {
            object.getMatrixAt(i, own);
            matrix.multiply(own);
            const kind = source.attributes.aFur.getY(i);
            colour = PANES[kind < 0.5 ? 0 : kind < 0.8 ? 1 : 2];
            shine = 0.07;
          } else if (!isEye && material.vertexColors) colour = new THREE.Color(0xd8d0c0);
          const one = bare.clone().applyMatrix4(matrix);
          one.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({length: count * 3}, (_, k) => [colour.r, colour.g, colour.b][k % 3]), 3));
          one.setAttribute("aShine", new THREE.Float32BufferAttribute(new Array(count).fill(shine), 1));
          parts[inside].push(one);
        }
      }
    }
    for (const child of object.children) walk(child, inside);
  };
  walk(wolf.group, "body");
  const inBody = (object, x, y, z) => object.localToWorld(new THREE.Vector3(x, y, z));
  return {
    body: mergeGeometries(parts.body), neck: mergeGeometries(parts.neck), jaw: mergeGeometries(parts.jaw),
    neckAt: inBody(wolf.joints.neckLow, 0, 0, 0), hingeAt: inBody(wolf.head, HINGE.x, HINGE.y, HINGE.z), headAt: inBody(wolf.head, 0, 0, 8),
  };
}

export function buildPack(random, live, uniforms, count = 16) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.16, metalness: 0.5, flatShading: true, envMapIntensity: 1.2, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aShine; varying float vShine;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShine = aShine;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float beat, loud, flash; uniform vec3 toneA, toneB; varying float vShine;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
          vec3 cold = mix(vec3(0.45, 0.62, 1.0), toneA, 0.4);
          totalEmissiveRadiance += cold * rim * (0.22 + 0.5 * beat * loud + 1.2 * flash) + diffuseColor.rgb * vShine;
        }`);
  };
  material.customProgramCacheKey = () => "scream pack";
  const small = buildWolf(random, live, {thin: 0.15, swell: 2.3});
  const shapes = POSES.map((pose) => { settle(small, pose); return bake(small); });
  const stone = buildRock(uniforms, {colour: 0x484858, roughness: 0.75, glow: 0.7, key: "lookout"});
  // none straight ahead, where the close views look from
  const list = Array.from({length: count}, (_, i) => {
    const side = i % 2 ? 1 : -1;
    // in the back half of the plain: behind him in the views from ahead, and never right before a lens
    const turn = side * (1.62 + (Math.floor(i / 2) / (count / 2 - 1)) * 1.38 + (random() - 0.5) * 0.1);
    const far = 162 + ((i * 5) % 3) * 24 + random() * 12, high = 14 + random() * 20;
    const x = Math.sin(turn) * far, z = Math.cos(turn) * far;
    const size = [0.82, 0.55, 0.68, 0.92, 0.46][i % 5] + random() * 0.05;
    const rock = new THREE.Mesh(pillar(random, size * 15, size * 24, high), stone);
    rock.rotation.y = Math.atan2(-x, -z);
    rock.castShadow = rock.receiveShadow = true;
    group.add(rock);
    const pose = (i + Math.floor(i / 3)) % 3;
    return {x, z, high, rock, pose, head: shapes[pose].headAt.y, yaw: Math.atan2(-x, -z) + (random() - 0.5) * 1.5, size, late: random(), phase: random() * 6};
  });
  const meshes = shapes.map((shape, pose) => ["body", "neck", "jaw"].map((part) => {
    const mesh = new THREE.InstancedMesh(shape[part], material, list.filter((one) => one.pose === pose).length);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    group.add(mesh);
    return mesh;
  }));
  const place = new THREE.Object3D(), matrix = new THREE.Matrix4(), turned = new THREE.Matrix4(), step = new THREE.Matrix4();
  // a turn about the point `at`
  const about = (into, at, x, y) => into.makeTranslation(at.x, at.y, at.z).multiply(step.makeRotationY(y)).multiply(step.makeRotationX(x)).multiply(step.makeTranslation(-at.x, -at.y, -at.z));
  return {group, list,
    // `howl` 0 to 1 is how much of a howling part this is, `number` and `share` the beat
    show(t, {howl, number, share, lift, shake}) {
      const used = POSES.map(() => 0);
      for (const [i, one] of list.entries()) {
        const ground = lift(one.x, one.z), shape = shapes[one.pose], k = used[one.pose]++;
        one.rock.position.set(one.x, ground, one.z);
        // every one has his own eight beats: up for five of them, then down to draw breath; in the calm only one in four answers
        const beat = (((number + share + one.late * 8) % 8) + 8) % 8;
        const answers = one.late > 0.75 ? Math.max(howl, 0.7) : howl;
        const up = answers * smooth(0, 0.9, beat) * smooth(6.2, 5.0, beat);
        place.position.set(one.x, one.high + ground, one.z);
        place.rotation.set(0, one.yaw, Math.sin(t * 31 + i) * 0.03 * shake);
        place.scale.setScalar(one.size);
        place.updateMatrix();
        meshes[one.pose][0].setMatrixAt(k, place.matrix);
        about(turned, shape.neckAt, -up * 0.82 + (1 - up) * Math.sin(t * 1.3 + one.phase) * 0.07, Math.sin(t * 0.6 + one.phase) * 0.45 * (1 - up));
        matrix.multiplyMatrices(place.matrix, turned);
        meshes[one.pose][1].setMatrixAt(k, matrix);
        about(turned, shape.hingeAt, clamp(up * (0.8 + 0.2 * Math.sin(t * 13 + one.phase))) * 0.55, 0);
        matrix.multiply(turned);
        meshes[one.pose][2].setMatrixAt(k, matrix);
      }
      for (const three of meshes) for (const mesh of three) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
