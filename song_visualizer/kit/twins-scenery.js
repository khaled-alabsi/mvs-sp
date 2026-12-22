// What stands on the ground and flies above it in the song "War Inside": the far mountains, the two rows of columns that are the equalizer, broken
// slabs and rocks, the stone with PJ ABSI on it, one flower and a flock of birds.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";
import {NOISE3} from "./colossus-armour.js";
import {NOISE, readEdge, SKY_COLOUR} from "./twins-world.js";

export const PILLARS = 20;                     // groups of columns in each of the two rows
const COLUMNS = 6;                             // in each group

// ---- Mountains ----

const value = (x, y) => {
  const at = (i, j) => {
    const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [(x - i) ** 2 * (3 - 2 * (x - i)), (y - j) ** 2 * (3 - 2 * (y - j))];
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
};
// sharp ridges with gullies between them, finer ones on the greater ones
const ridged = (x, y) => {
  let sum = 0;
  let part = 0.5;
  let weight = 1;
  for (let octave = 0; octave < 5; octave += 1) {
    const ridge = (1 - Math.abs(value(x, y) * 2 - 1)) ** 2 * weight;
    sum += ridge * part;
    weight = clamp(ridge * 2);
    [x, y] = [x * 2.07 + 11.3, y * 2.07 + 4.7];
    part *= 0.52;
  }
  return sum;
};

const CONE = {x: 150, z: -300, high: 80, wide: 125};
const readHeight = (x, z) => {
  const far = Math.hypot(x, z);
  const bend = value(x * 0.012, z * 0.012) * 40;
  const rise = smooth(205, 285, far + bend) * (1 - 0.45 * smooth(385, 450, far));
  const behind = mix(0.55, 1, smooth(10, 90, Math.abs(x)));                  // lower behind the tear, so that the sky is seen there
  let high = rise * behind * (x < 0 ? ridged(x * 0.017, z * 0.017) * 100 : ridged(x * 0.012 + 40, z * 0.012) * 78);
  const off = Math.hypot(x - CONE.x, z - CONE.z);
  if (off < CONE.wide) high = Math.max(high, CONE.high * (1 - off / CONE.wide) ** 1.5 * (0.88 + 0.24 * ridged(x * 0.04, z * 0.04)) - smooth(17, 8, off) * 14);
  return high;
};

// The far mountains: rock with snow and ice falls to the left, black volcanic ridges with streams of fire to the right and one cone that burns
export function buildMountains(uniforms) {
  const around = 720;
  const out = 80;
  const position = [];
  const hollow = [];
  const index = [];
  for (let j = 0; j <= out; j += 1) {
    const far = mix(195, 455, j / out);
    for (let i = 0; i <= around; i += 1) {
      const angle = (i / around) * Math.PI * 2;
      const [x, z] = [Math.sin(angle) * far, Math.cos(angle) * far];
      const high = readHeight(x, z);
      position.push(x, high - 4, z);
      hollow.push((readHeight(x + 7, z) + readHeight(x - 7, z) + readHeight(x, z + 7) + readHeight(x, z - 7)) / 4 - high);      // above 0 in a gully
      if (i < around && j < out) {
        const first = j * (around + 1) + i;
        index.push(first, first + around + 1, first + 1, first + 1, first + around + 1, first + around + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aHollow", new THREE.Float32BufferAttribute(hollow, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: "attribute float aHollow; varying vec3 spot, side; varying float gully; void main() { gully = aHollow; side = normal; spot = position; gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0); }",
    fragmentShader: `uniform float uTime, uBeat, uEdge, uFlash; varying vec3 spot, side; varying float gully; ${NOISE} ${SKY_COLOUR}
      float rock(vec3 p) { return fbm2(p.xy * 0.13 + p.z * 0.07) * 0.5 + fbm2(p.zy * 0.13 - p.x * 0.05) * 0.5; }
      void main() {
        vec3 face = normalize(side);
        if (face.y < 0.0) face = -face;
        // broken rock: ledges and ribs, finer than the shape itself
        float base = rock(spot);
        face = normalize(face + vec3(rock(spot + vec3(2.5, 0.0, 0.0)) - base, (rock(spot + vec3(0.0, 2.5, 0.0)) - base) * 0.6, rock(spot + vec3(0.0, 0.0, 2.5)) - base) * -4.5);
        float warm = step(0.0, spot.x - uEdge);
        float light = max(dot(face, normalize(vec3(warm > 0.5 ? -0.55 : 0.55, 0.5, 0.65))), 0.0);
        float grain = fbm2(vec2(spot.x + spot.z, spot.y * 2.4) * 0.16);
        float fall = fbm2(vec2((spot.x - spot.z) * 0.55, spot.y * 0.05));          // streaks that run down
        vec3 colour;
        if (warm < 0.5) {
          vec3 stone = mix(vec3(0.035, 0.065, 0.13), vec3(0.17, 0.24, 0.36), grain) * (0.45 + light * 1.4);
          float snow = smoothstep(0.55, 0.78, face.y + (fbm2(spot.xz * 0.09) - 0.5) * 0.7 + spot.y * 0.0022);
          float ice = smoothstep(0.6, 2.6, gully) * smoothstep(0.42, 0.62, fall);
          colour = mix(stone, mix(vec3(0.2, 0.4, 0.66), vec3(0.93, 0.96, 1.02), light), snow);
          colour = mix(colour, mix(vec3(0.12, 0.45, 0.72), vec3(0.62, 0.92, 1.05), fall * light + 0.2), ice * 0.9);
          colour += vec3(0.1, 0.4, 0.65) * ice * pow(smoothstep(0.55, 0.8, fbm2(spot.xy * 0.4)), 2.0) * (0.3 + uBeat * 0.4);
        } else {
          colour = mix(vec3(0.02, 0.012, 0.015), vec3(0.11, 0.055, 0.045), grain) * (0.5 + light * 1.6);
          colour = mix(colour, vec3(0.13, 0.085, 0.085) * (0.5 + light), smoothstep(0.75, 0.95, face.y) * 0.6);
          float stream = smoothstep(1.0, 2.8, gully) * smoothstep(0.45, 0.68, fbm2(vec2((spot.x - spot.z) * 0.3, spot.y * 0.12 + uTime * 0.25)));
          float cone = smoothstep(62.0, 12.0, length(spot.xz - vec2(${CONE.x.toFixed(1)}, ${CONE.z.toFixed(1)})));
          stream = max(stream * (0.35 + cone * 0.65), cone * (1.0 - smoothstep(0.0, 0.05, abs(fbm2(vec2(atan(spot.x - ${CONE.x.toFixed(1)}, spot.z - ${CONE.z.toFixed(1)}) * 7.0, spot.y * 0.03 - uTime * 0.05)) - 0.5))) * 1.3);
          colour += mix(vec3(1.3, 0.18, 0.01), vec3(2.6, 0.85, 0.08), fbm2(spot.xy * 0.3 + uTime * 0.2)) * stream * (0.55 + uBeat * 0.7);
        }
        vec3 way = normalize(spot - cameraPosition);
        vec3 haze = skyColour(normalize(vec3(way.x, 0.03, way.z)), uTime, uEdge, uBeat, uFlash);
        gl_FragColor = vec4(mix(colour, haze, clamp(0.46 - spot.y * 0.007, 0.08, 0.5)), 1.0);
      }`,
  });
  const group = new THREE.Group();
  const crater = new THREE.Mesh(new THREE.CircleGeometry(13, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 0.7, 0.06)}));
  crater.position.set(CONE.x, readHeight(CONE.x, CONE.z) - 2, CONE.z);
  group.add(new THREE.Mesh(geometry, material), crater);

  return group;
}

// ---- The equalizer ----

// A column with six sides and a flat head, of height 1
const buildBasaltShape = () => {
  const geometry = new THREE.CylinderGeometry(0.97, 1, 1, 6, 1, false).translate(0, 0.5, 0).toNonIndexed();
  geometry.computeVertexNormals();
  return geometry;
};
// A crystal with six sides and a long point, of height 1
const buildIceShape = () => {
  const geometry = mergeGeometries([new THREE.CylinderGeometry(0.86, 0.7, 0.74, 6, 1, true).translate(0, 0.37, 0), new THREE.ConeGeometry(0.86, 0.26, 6, 1, true).translate(0, 0.87, 0)]).toNonIndexed();
  geometry.computeVertexNormals();
  return geometry;
};

// Two rows along the tear, mirrored: black basalt columns with lava between them, and crystals of ice. Each group rises with its own frequency band,
// and the light inside it climbs as high as the band is loud
export function buildPillars(uniforms, random) {
  const group = new THREE.Group();
  const rowList = [buildIceShape(), buildBasaltShape()].map((shape, side) => {
    const count = PILLARS * COLUMNS;
    const level = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    const own = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    shape.setAttribute("aLevel", level);
    shape.setAttribute("aOwn", own);
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `attribute float aLevel, aOwn; varying vec3 spot, flat_; varying float up, level, own;
        void main() { level = aLevel; own = aOwn; up = position.y; flat_ = position; spot = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0); }`,
      fragmentShader: side ? `uniform float uTime, uBeat; varying vec3 spot, flat_; varying float up, level, own; ${NOISE}
        void main() {
          vec3 face = normalize(cross(dFdx(spot), dFdy(spot)));
          vec3 eye = normalize(cameraPosition - spot);
          if (dot(face, eye) < 0.0) face = -face;
          float grain = fbm2(vec2(spot.x + spot.z, spot.y * 1.4) * 2.1);
          float light = max(dot(face, normalize(vec3(-0.7, 0.35, 0.62))), 0.0);
          // columns break into drums at uneven heights
          float drum = spot.y * 0.42 + own * 7.0 + noise2(spot.xz * 1.7) * 0.5;
          float joint = 1.0 - smoothstep(0.02, 0.06 + fwidth(drum), abs(fract(drum) - 0.5));
          vec3 colour = vec3(0.035, 0.027, 0.03) * (0.5 + grain * 1.4) + vec3(0.22, 0.11, 0.075) * light * (0.4 + grain);
          colour *= 1.0 - joint * 0.6;
          // lava in the gaps: it glows from below and runs in the seams as high as the band is loud
          float seam = smoothstep(0.83, 0.99, abs(cos(atan(flat_.z, flat_.x) * 3.0)));
          float reached = 1.0 - smoothstep(level - 0.08, level + 0.08, up);
          colour += mix(vec3(1.6, 0.16, 0.005), vec3(2.6, 0.9, 0.07), level) * (seam * reached * (0.45 + uBeat * 0.5) * smoothstep(0.35, 0.65, noise2(vec2(spot.y * 1.6 - uTime * 2.0, own * 9.0)) + level * 0.4)
                    + exp(-spot.y * 0.75) * 0.9 + joint * reached * 0.28);
          if (abs(face.y) > 0.8) colour = vec3(0.07, 0.045, 0.04) * (0.6 + grain) + vec3(2.4, 0.7, 0.05) * smoothstep(0.25, 0.9, level) * (0.5 + uBeat * 0.6) * smoothstep(0.5, 0.92, length(flat_.xz));
          gl_FragColor = vec4(colour, 1.0);
        }` : `uniform float uTime, uBeat; varying vec3 spot, flat_; varying float up, level, own; ${NOISE}
        void main() {
          vec3 face = normalize(cross(dFdx(spot), dFdy(spot)));
          vec3 eye = normalize(cameraPosition - spot);
          if (dot(face, eye) < 0.0) face = -face;
          float facing = dot(face, eye);
          float inner = fbm2(vec2((spot.x + spot.z) * 1.3 + eye.x * 2.0, spot.y * 0.55 - uTime * 0.3 + own * 9.0));
          float light = max(dot(face, normalize(vec3(0.7, 0.35, 0.62))), 0.0);
          vec3 colour = mix(vec3(0.012, 0.06, 0.18), vec3(0.09, 0.34, 0.6), inner * 0.6 + light * 0.7);
          float reached = 1.0 - smoothstep(level - 0.12, level + 0.12, up);
          colour += mix(vec3(0.02, 0.35, 0.95), vec3(0.55, 1.15, 1.6), up) * reached * (0.3 + inner * 0.9) * (0.35 + level * 0.75 + uBeat * 0.3);
          colour += vec3(0.6, 0.85, 1.0) * (pow(1.0 - facing, 3.0) * 0.55 + pow(max(dot(reflect(-eye, face), normalize(vec3(0.3, 0.7, 0.5))), 0.0), 30.0) * 0.8);
          colour += vec3(0.5, 0.8, 1.0) * (1.0 - smoothstep(0.0, 0.03, abs(noise2(vec2(spot.x * 2.0 + spot.z, spot.y * 0.8 + own * 5.0)) - 0.5))) * 0.25;
          gl_FragColor = vec4(colour, 1.0);
        }`,
    });
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    // where each column of a group stands, how thick and how tall it is beside the others
    const planList = Array.from({length: count}, (_, number) => {
      const place = number % COLUMNS;
      const turn = (place / (COLUMNS - 1)) * Math.PI * 2 + random() * 0.5;
      const off = place === 0 ? 0 : side ? 1.3 : 0.9 + random() * 0.7;
      return {x: Math.sin(turn) * off, z: Math.cos(turn) * off, wide: side ? 0.72 + random() * 0.08 : place === 0 ? 0.95 : 0.3 + random() * 0.5,
              tall: place === 0 ? 1 : 0.3 + random() * 0.55, lean: side ? 0 : off * (0.12 + random() * 0.12), turn};
    });
    return {mesh, level, own, planList, side};
  });
  const place = new THREE.Object3D();

  // `readBand(number)` 0 to 1, `sink` 0 standing to 1 gone into the ground
  group.show = (t, edgeX, readBand, sink) => {
    for (const {mesh, level, own, planList, side} of rowList) {
      planList.forEach((plan, index) => {
        const number = Math.floor(index / COLUMNS);
        const z = -10 - number * 5.4;
        const loud = clamp(readBand(number));
        const high = (2 + loud ** 1.6 * 15) * plan.tall * (1 - sink) + 0.05;
        const x = readEdge(z, t, edgeX) + (side ? 1 : -1) * (7 + number * 0.6);
        place.position.set(x + plan.x, -0.3 - sink * 3, z + plan.z);
        place.rotation.set(Math.cos(plan.turn) * plan.lean, side ? 0.52 : plan.turn, -Math.sin(plan.turn) * plan.lean);
        place.scale.set(plan.wide, high, plan.wide);
        place.updateMatrix();
        mesh.setMatrixAt(index, place.matrix);
        level.setX(index, loud);
        own.setX(index, (index * 0.618) % 1);
      });
      mesh.instanceMatrix.needsUpdate = level.needsUpdate = own.needsUpdate = true;
    }
  };

  return group;
}

// ---- Rocks and slabs ----

// A great rock torn out of the ground: a broken flat top and a long ragged root below
function buildIslandShape(random) {
  const geometry = new THREE.IcosahedronGeometry(1, 5);
  const spotList = geometry.attributes.position;
  const seed = random() * 40;
  const spot = new THREE.Vector3();
  for (let index = 0; index < spotList.count; index += 1) {
    spot.fromBufferAttribute(spotList, index);
    const crag = 1 + 0.2 * Math.sin(spot.x * 4 + seed) * Math.sin(spot.z * 5 - seed) + 0.12 * Math.abs(Math.sin(spot.y * 9 + spot.x * 7 + seed)) + 0.07 * Math.sin(spot.z * 17 + spot.y * 13);
    const root = spot.y < 0 ? 1 + (-spot.y) ** 2 * (1.1 + 0.6 * Math.sin(spot.x * 6 + seed)) : 0.55;
    spotList.setXYZ(index, spot.x * crag * (1 - Math.max(0, -spot.y) * 0.35), spot.y * crag * root, spot.z * crag * (1 - Math.max(0, -spot.y) * 0.35));
  }
  geometry.computeVertexNormals();

  return geometry;
}

// A lumpy piece of stone with flat faces
function buildChunkShape(random) {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const spotList = geometry.attributes.position;
  const seed = random() * 40;
  const spot = new THREE.Vector3();
  for (let index = 0; index < spotList.count; index += 1) {
    spot.fromBufferAttribute(spotList, index);
    spot.multiplyScalar(1 + 0.3 * Math.sin(spot.x * 3.1 + seed) * Math.sin(spot.y * 4.3 + seed * 2) + 0.22 * Math.sin(spot.z * 6.7 + spot.x * 2 + seed));
    spotList.setXYZ(index, spot.x * 1.15, spot.y * 0.6, spot.z * 0.85);
  }
  geometry.computeVertexNormals();

  return geometry;
}

// A broken slab: a flag of the floor with ragged sides
function buildSlabShape(random) {
  const corners = 9;
  const shape = new THREE.Shape(Array.from({length: corners}, (_, number) => {
    const turn = (number / corners) * Math.PI * 2 + random() * 0.45;
    const far = 0.65 + random() * 0.55;
    return new THREE.Vector2(Math.cos(turn) * far, Math.sin(turn) * far);
  }));
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: 0.28, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1}).rotateX(-Math.PI / 2).translate(0, -0.14, 0);
  geometry.computeVertexNormals();

  return geometry;
}

const buildStoneSkin = () => [new THREE.MeshStandardMaterial({color: 0x66789c, roughness: 0.6, metalness: 0.2, flatShading: true, emissive: 0x081426}),
                              new THREE.MeshStandardMaterial({color: 0x4a332a, roughness: 0.75, metalness: 0.15, flatShading: true, emissive: 0x2a0801})].map(markStone);

// Rock is never one flat colour: beds of lighter and darker stone run through it, and seams shine in it, frost on the cold side, fire on the other
function markStone(material, side) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSpot;\n${NOISE3}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float bed = soft3(vSpot * vec3(1.5, 6.0, 1.5) + soft3(vSpot * 2.0) * 2.0);
        float seam = 1.0 - smoothstep(0.012, 0.06, abs(soft3(vSpot * 2.1 + soft3(vSpot * 4.0) * 0.7) - 0.5));
        diffuseColor.rgb *= 0.45 + bed * 0.9 + soft3(vSpot * 9.0) * 0.35;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += ${side ? "vec3(1.5, 0.36, 0.03)" : "vec3(0.16, 0.42, 0.85)"} * seam;`);
  };
  material.customProgramCacheKey = () => `twins-stone-${side}`;

  return material;
}

// Broken matter: slabs that lean along both lips of the tear, pieces that lift off it and turn, great rocks that float as a guest, and small ones
// that circle the merged giant and show how great it is
export function buildRubble(random) {
  const group = new THREE.Group();
  const chunk = buildChunkShape(random);
  const slab = buildSlabShape(random);
  const island = buildIslandShape(random);
  const skin = buildStoneSkin();
  const listOf = (shape, count, make) => skin.map((material, side) => {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, side, pieceList: Array.from({length: count}, make)};
  });
  const slabs = listOf(slab, 26, () => ({z: 24 - random() * 110, out: 1.6 + random() ** 1.5 * 4.5, size: 0.6 + random() * 1.3, lean: 0.12 + random() * 0.5, turn: random() * 6, up: random()}));
  const small = listOf(chunk, 80, () => ({z: 30 - random() * 170, out: random() ** 2 * 3.4 + 0.4, high: random(), size: 0.1 + random() ** 3 * 0.5, turn: random() * 6, speed: 0.1 + random() * 0.45}));
  const great = listOf(island, 7, () => ({x: 16 + random() * 34, y: 8 + random() * 22, z: -20 - random() * 60, size: 1.4 + random() * 2.6, turn: random() * 6}));
  const circling = listOf(chunk, 34, () => ({far: 23 + random() * 24, y: random() ** 1.6 * 34, size: 0.25 + random() ** 2 * 1.1, turn: random() * 6.3, speed: 0.05 + random() * 0.18}));
  const place = new THREE.Object3D();
  const put = (mesh, number, size) => {
    place.scale.setScalar(Math.max(0.0001, size));
    place.updateMatrix();
    mesh.setMatrixAt(number, place.matrix);
  };

  // `guest` 0 to 1 for the great rocks, `round` the spot of the merged giant or null, `eye` the camera: nothing small stands right before it
  group.show = (t, edgeX, lift, guest, {round = null, eye}) => {
    const clear = () => clamp((place.position.distanceTo(eye) - 9) / 6);
    for (const {mesh, side, pieceList} of slabs) {
      pieceList.forEach((piece, number) => {
        const half = side ? 1 : -1;
        place.position.set(readEdge(piece.z, t, edgeX) + half * piece.out, piece.lean * piece.size * 0.45 - 0.05 + Math.sin(t * 1.3 + piece.turn) * 0.06 * lift, piece.z);
        place.rotation.set(Math.sin(piece.turn) * 0.2, piece.turn, -half * piece.lean, "ZYX");
        put(mesh, number, piece.size * clear());
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const {mesh, side, pieceList} of small) {
      pieceList.forEach((piece, number) => {
        const up = (piece.high + t * piece.speed * 0.13) % 1;
        place.position.set(readEdge(piece.z, t, edgeX) + (side ? 1 : -1) * (piece.out + up * up * 3), up * (3 + lift * 16) + 0.15, piece.z);
        place.rotation.set(t * piece.speed * 2 + piece.turn, t * piece.speed + piece.turn * 2, piece.turn);
        put(mesh, number, piece.size * Math.sin(Math.PI * Math.min(1, up * 1.05)) ** 0.5 * (1 - up * 0.3) * clear());
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const {mesh, side, pieceList} of great) {
      mesh.visible = guest > 0.01;
      pieceList.forEach((piece, number) => {
        place.position.set(edgeX + (side ? 1 : -1) * piece.x, piece.y * guest + Math.sin(t * 0.7 + piece.turn) * 0.9 - 4 * (1 - guest), piece.z);
        place.rotation.set(Math.sin(t * 0.23 + piece.turn) * 0.16, t * 0.12 + piece.turn * 2, Math.sin(t * 0.31 + piece.turn * 3) * 0.14);        // upright: the root hangs down
        put(mesh, number, piece.size);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const {mesh, side, pieceList} of circling) {
      mesh.visible = Boolean(round);
      if (!round) continue;
      pieceList.forEach((piece, number) => {
        const angle = (side ? 0 : Math.PI) + (((piece.turn + t * piece.speed) % Math.PI) - Math.PI / 2);        // each colour stays on its own side
        place.position.set(round.x + (side ? 1 : -1) * Math.abs(Math.cos(angle)) * piece.far, piece.y + Math.sin(t + piece.turn) * 0.6 + 1, round.z + Math.sin(angle) * piece.far * 0.7);
        place.rotation.set(t * piece.speed * 3 + piece.turn, piece.turn * 2 + t * piece.speed, piece.turn);
        put(mesh, number, piece.size * clear());
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  return group;
}

// ---- The stone with the name ----

// A broken flag of marble that stands leaning at the lip of the tear, with PJ ABSI cut into it
export function buildNamedStone(random) {
  const paint = (kind) => {
    const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 512});
    const pen = canvas.getContext("2d");
    pen.fillStyle = kind === "colour" ? "#8b9dc0" : kind === "high" ? "#b0b0b0" : "#000";
    pen.fillRect(0, 0, 512, 512);
    if (kind !== "glow") {
      for (let number = 0; number < 5000; number += 1) {
        const tone = 90 + Math.floor(random() * 140);
        pen.fillStyle = `rgba(${tone},${tone + 8},${tone + 30},0.4)`;
        pen.fillRect(random() * 512, random() * 512, 1 + random() * 9, 1 + random() * 9);
      }
      pen.strokeStyle = kind === "colour" ? "rgba(30,48,90,0.7)" : "#666";
      for (let vein = 0; vein < 9; vein += 1) {
        let [x, y] = [random() * 512, random() * 512];
        pen.lineWidth = 1 + random() * 3;
        pen.beginPath();
        pen.moveTo(x, y);
        for (let step = 0; step < 14; step += 1) pen.lineTo(x += (random() - 0.35) * 46, y += (random() - 0.5) * 38);
        pen.stroke();
      }
    }
    pen.fillStyle = kind === "glow" ? "#fff" : kind === "high" ? "#101010" : "#16244a";
    pen.font = "bold 96px Georgia, serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText("PJ ABSI", 256, 262);
    const texture = new THREE.CanvasTexture(canvas);
    if (kind !== "high") texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const outline = [[-2.35, 0], [-2.55, 1.5], [-2.15, 2.9], [-1.15, 3.35], [-0.6, 2.95], [0.35, 3.65], [1.45, 3.45], [1.75, 2.75], [2.55, 2.35], [2.3, 0.9], [2.5, 0]];
  const slab = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), {depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1}).translate(0, 0, -0.25);
  const group = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({color: 0x7e90b4, roughness: 0.6, metalness: 0.1, flatShading: true, emissive: 0x060e1e});
  const face = new THREE.MeshStandardMaterial({roughness: 0.55, metalness: 0.1, map: paint("colour"), bumpMap: paint("high"), bumpScale: 4, emissiveMap: paint("glow"), emissive: new THREE.Color(1.1, 0.75, 0.4)});
  // the front of the slab itself carries the name, so it is broken where the slab is broken
  const front = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
  const uv = front.attributes.uv;
  for (let index = 0; index < uv.count; index += 1) uv.setXY(index, (uv.getX(index) + 2.6) / 5.2, (uv.getY(index) - 1.75 + 2.6) / 5.2);
  const plate = new THREE.Mesh(front, face);
  plate.position.z = 0.362;
  group.add(new THREE.Mesh(slab, marble), plate);
  const piece = buildSlabShape(random);
  for (const [x, z, size, lean] of [[-3.1, 0.7, 0.9, 0.3], [3.0, 0.5, 1.1, -0.45], [1.6, 1.6, 0.55, -0.1], [-1.4, 1.7, 0.4, 0.15]]) {
    const rock = new THREE.Mesh(piece, marble);
    rock.position.set(x, size * 0.25, z);
    rock.scale.setScalar(size);
    rock.rotation.set(lean * 0.6, x * 2, lean);
    group.add(rock);
  }
  group.traverse((part) => { part.castShadow = true; part.receiveShadow = true; });
  group.glow = (power) => { face.emissiveIntensity = power; };

  return group;
}

// ---- The flower ----

// A petal of thin glass: narrow at its foot, curved like an S, its tip turned outwards
function buildPetal(long, wide, open) {
  const geometry = new THREE.PlaneGeometry(1, 1, 10, 24);
  const spotList = geometry.attributes.position;
  for (let index = 0; index < spotList.count; index += 1) {
    const u = spotList.getX(index) * 2;
    const v = spotList.getY(index) + 0.5;
    const half = wide * 0.5 * Math.sin(Math.PI * clamp(v * 0.9 + 0.03)) ** 0.8 * (1 - v ** 2.2);        // runs out to a sharp point
    const bow = Math.sin(v * Math.PI * 0.85) * 0.2 - v ** 4 * 0.3;
    const lean = open + v ** 3 * 0.75;
    spotList.setXYZ(index, u * half, Math.cos(lean) * v * long - Math.sin(lean) * bow * long * 0.3, Math.sin(lean) * v * long + Math.cos(lean) * bow * long * 0.3 + u * u * half * 0.55);
  }
  geometry.computeVertexNormals();

  return geometry;
}

// One flower at the tear: the petals of one half are frozen clear, those of the other burn away at their edges
export function buildFlower(uniforms) {
  const group = new THREE.Group();
  const skin = [0, 1].map((isBurning) => new THREE.ShaderMaterial({
    uniforms, transparent: true, side: THREE.DoubleSide, defines: isBurning ? {BURNING: 1} : {},
    vertexShader: "varying vec2 on; varying vec3 side, look; void main() { on = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float uTime, uBeat; varying vec2 on; varying vec3 side, look; ${NOISE}
      void main() {
        vec3 face = normalize(side), eye = normalize(look);
        float facing = abs(dot(face, eye));
        float edge = max(abs(on.x - 0.5) * 2.0, smoothstep(0.6, 1.0, on.y));
        float vein = 1.0 - smoothstep(0.02, 0.1, abs(fract((on.x - 0.5) * (7.0 - on.y * 4.0) + sin(on.y * 3.0) * 0.2) - 0.5));
        float gloss = pow(max(dot(reflect(-eye, face * sign(dot(face, eye))), normalize(vec3(0.3, 0.7, 0.6))), 0.0), 24.0);
        #ifdef BURNING
          // deep red, a dark edge gnawed by fire, and one thin line of ember just inside it
          float gnawed = edge + (fbm2(on * vec2(8.0, 13.0) + vec2(0.0, -uTime * 0.9)) - 0.5) * 0.28;
          if (gnawed > 1.0) discard;
          vec3 colour = mix(vec3(0.1, 0.002, 0.008), vec3(0.42, 0.012, 0.02), on.y * 0.7 + vein * 0.35);
          colour = mix(colour, vec3(0.012, 0.002, 0.002), smoothstep(0.72, 0.8, gnawed));
          colour += vec3(1.5, 0.4, 0.02) * smoothstep(0.86, 0.9, gnawed) * smoothstep(0.98, 0.93, gnawed) * (0.8 + uBeat * 0.4);
        #else
          // clear blue ice with a white midrib, a bright frost line and a dark outline
          vec3 colour = mix(vec3(0.015, 0.09, 0.3), vec3(0.14, 0.42, 0.72), on.y * 0.8 + vein * 0.45);
          colour = mix(colour, vec3(0.75, 0.88, 1.0), (1.0 - smoothstep(0.015, 0.05, abs(on.x - 0.5))) * (1.0 - on.y));
          colour = mix(colour, vec3(0.85, 0.94, 1.05), smoothstep(0.64, 0.7, edge) * smoothstep(0.84, 0.78, edge));
          colour = mix(colour, vec3(0.004, 0.012, 0.06), smoothstep(0.82, 0.9, edge));
        #endif
        gl_FragColor = vec4(colour + gloss * 0.25, 0.97);
      }`,
  }));
  const head = new THREE.Group();
  head.position.set(0.05, 2.75, 0);
  head.rotation.x = 0.42;
  const petalList = [];
  // three rows of thin pointed petals, and between the frozen half and the burning half a clear gap
  [[4, 1.55, 0.42, 1.05], [3, 1.3, 0.36, 0.6], [2, 0.95, 0.28, 0.2]].forEach(([count, long, wide, open]) => {
    const shape = buildPetal(long, wide, open);
    for (const isBurning of [0, 1]) {
      for (let number = 0; number < count; number += 1) {
        const holder = new THREE.Group();
        holder.rotation.y = (isBurning ? 1 : -1) * (0.45 + (number / (count - 1)) * (Math.PI - 0.9));
        holder.position.x = isBurning ? 0.1 : -0.1;
        const mesh = new THREE.Mesh(shape, skin[isBurning]);
        holder.add(mesh);
        head.add(holder);
        petalList.push(mesh);
      }
    }
  });
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 2), new THREE.MeshBasicMaterial({color: new THREE.Color(1.3, 1.0, 0.5)}));
  heart.position.y = 0.16;
  head.add(heart);
  const green = new THREE.MeshStandardMaterial({color: 0x335a3c, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x0a1a10});
  const way = new THREE.CatmullRomCurve3([[0, -0.1, 0], [0.22, 0.75, 0.08], [-0.14, 1.75, -0.05], [0.05, 2.75, 0]].map((point) => new THREE.Vector3(...point)));
  group.add(head, new THREE.Mesh(new THREE.TubeGeometry(way, 40, 0.065, 8), green));
  for (const [share, turn] of [[0.3, 0.4], [0.55, 3.3]]) {          // two leaves, and thorns between them
    const leaf = new THREE.Mesh(buildPetal(1.05, 0.34, 0.9), green);
    leaf.position.copy(way.getPoint(share));
    leaf.rotation.y = turn;
    group.add(leaf);
  }
  for (let number = 0; number < 7; number += 1) {
    const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 6).translate(0, 0.1, 0), green);
    thorn.position.copy(way.getPoint(0.1 + number * 0.11));
    thorn.rotation.set(0, number * 2.4, 1.2);
    group.add(thorn);
  }
  group.bloom = (beat) => {
    for (const mesh of petalList) mesh.rotation.x = beat * 0.08;
    heart.scale.setScalar(1 + beat * 0.8);
  };

  return group;
}

// ---- Birds ----

// Birds that are white on the cold side and black over the embers, each beating its wings with the music
export function buildFlock(count, random) {
  const wing = new THREE.BufferGeometry();
  const outline = [[0, 0.22], [0.5, 0.34], [1.05, 0.22], [1.55, -0.12], [1.02, -0.04], [0.82, -0.22], [0.55, -0.1], [0.34, -0.3], [0, -0.18]];
  const position = [];
  for (let number = 1; number < outline.length - 1; number += 1) {
    for (const [x, z] of [outline[0], outline[number], outline[number + 1]]) position.push(x, 0, z);
  }
  wing.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  const body = new THREE.SphereGeometry(1, 8, 6).scale(0.11, 0.1, 0.52).toNonIndexed();
  body.deleteAttribute("normal");
  body.deleteAttribute("uv");
  const tail = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.3, -0.24, 0, -0.85, 0.24, 0, -0.85], 3));
  const material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
  const bodies = new THREE.InstancedMesh(mergeGeometries([body, tail]), material, count);
  const wings = [-1, 1].map(() => new THREE.InstancedMesh(wing, material, count));
  const meshList = [bodies, ...wings];
  const group = new THREE.Group();
  group.add(...meshList);
  for (const mesh of meshList) mesh.frustumCulled = false;
  const list = Array.from({length: count}, () => ({x: random() * 70, y: random() * 9, z: random() * 16, late: random() * 0.5, size: 0.7 + random() * 0.5}));
  const place = new THREE.Object3D();
  const half = new THREE.Object3D();
  const tint = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const flap = new THREE.Matrix4();

  // `way` -1 or 1: from which side to which they cross, `gone` how far they are on it, 0 to 1
  group.show = (t, {edgeX, gone, way, share, z, high}) => {
    list.forEach((bird, number) => {
      const x = way * (-58 + gone * 116 - bird.x * 0.6 + 21);
      place.position.set(edgeX + x, high + bird.y + Math.sin(t * 1.3 + number) * 0.6, z + bird.z);
      place.rotation.set(0, way * Math.PI / 2, 0);
      place.scale.setScalar(bird.size * 1.5);
      place.updateMatrix();
      bodies.setMatrixAt(number, place.matrix);
      const beat = Math.sin((share + bird.late) * Math.PI * 4) * 0.75;
      const over = clamp(x / 7 + 0.5);
      tint.setRGB(mix(1.25, 0.012, over), mix(1.3, 0.006, over), mix(1.45, 0.008, over));
      bodies.setColorAt(number, tint);
      wings.forEach((mesh, index) => {
        half.scale.set(index ? 1 : -1, 1, 1);
        half.updateMatrix();
        flap.makeRotationZ((index ? 1 : -1) * beat);
        matrix.copy(place.matrix).multiply(flap).multiply(half.matrix);
        mesh.setMatrixAt(number, matrix);
        mesh.setColorAt(number, tint);
      });
    });
    for (const mesh of meshList) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  };
  for (const mesh of meshList) for (let number = 0; number < count; number += 1) mesh.setColorAt(number, tint);

  return group;
}
