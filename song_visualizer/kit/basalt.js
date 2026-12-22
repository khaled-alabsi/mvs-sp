// Stones of wet black basalt: clusters of six-sided columns broken off at different heights, and torn lumps. They are lit by the black sun's ring
// of fire. Light stands in the joints and in a slit on the middle column of each cluster, as high as the stone's own sound is loud, and one
// column can carry a name, cut in and filled with that light.
import * as THREE from "three";
import {mergeGeometries, mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {SKY} from "./eclipse.js";

const SIDE = 0.36;                   // of a column in a cluster one unit round
const CLUSTERS = 4;                  // shapes of columns, taken in turn

// The same number for the same place, so faces that meet at a corner stay closed
const hash = (x, y, z) => { const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return value - Math.floor(value); };
const soft = (x, y, z) => {
  const [a, b, c] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [x - a, y - b, z - c].map((part) => part * part * (3 - 2 * part));
  const lerp = (one, two, share) => one + (two - one) * share;
  return lerp(lerp(lerp(hash(a, b, c), hash(a + 1, b, c), u), lerp(hash(a, b + 1, c), hash(a + 1, b + 1, c), u), v),
              lerp(lerp(hash(a, b, c + 1), hash(a + 1, b, c + 1), u), lerp(hash(a, b + 1, c + 1), hash(a + 1, b + 1, c + 1), u), v), w);
};

// One six-sided column with its foot at y = 0: six finely cut faces with rounded corners, joints where it once broke, and a broken top
function buildColumn({x, z, side, high, main}, random, {across, rows}) {
  const jointList = Array.from({length: 1 + Math.floor(high * 3 + random())}, () => 0.08 + random() * Math.max(high - 0.12, 0.05));
  const [leanX, leanZ] = [(random() - 0.5) * 0.9, (random() - 0.5) * 0.9];
  const readTop = (px, pz) => high + (px - x) * leanX + (pz - z) * leanZ + (soft(px * 9, 3, pz * 9) - 0.5) * 0.09;
  const readGroove = (y) => jointList.reduce((most, joint) => Math.max(most, Math.exp(-(((y - joint) / 0.0065) ** 2))), 0);
  const corner = (number) => [Math.cos((number * Math.PI) / 3), Math.sin((number * Math.PI) / 3)];
  // a spot on the side, before its top is broken off: `share` along face `face`, at height `y`
  const spot = (face, share, y) => {
    const [ax, az] = corner(face);
    const [bx, bz] = corner(face + 1);
    let [px, pz] = [ax + (bx - ax) * share, az + (bz - az) * share];
    const toCorner = Math.min(share, 1 - share);
    let far = side * (1 - 0.09 * Math.max(0, 1 - toCorner / 0.14) ** 2);
    const above = jointList.filter((joint) => y > joint).length;
    far *= 1 + (hash(x, above, z) - 0.5) * 0.09;                      // each piece of a broken column sits a little askew
    const at = [x + px * far, y, z + pz * far];
    far *= 1 + (soft(at[0] * 7, at[1] * 9, at[2] * 7) - 0.5) * 0.17 + (soft(at[0] * 23, at[1] * 30, at[2] * 23) - 0.5) * 0.06 - readGroove(y) * 0.11;
    return [x + px * far, pz * far + z];
  };
  const build = (positions, extra, indexList) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("aMark", new THREE.Float32BufferAttribute(extra, 2));        // in a joint, and on the middle column
    geometry.setIndex(indexList);
    geometry.computeVertexNormals();
    return geometry;
  };
  const partList = [];
  const rim = [];
  for (let face = 0; face < 6; face += 1) {
    const [positions, extra, indexList] = [[], [], []];
    for (let row = 0; row <= rows; row += 1) {
      for (let step = 0; step <= across; step += 1) {
        const share = step / across;
        const [roughX, roughZ] = spot(face, share, high * (row / rows));
        const y = -0.04 + (readTop(roughX, roughZ) + 0.04) * (row / rows);
        const [px, pz] = spot(face, share, y);
        positions.push(px, y, pz);
        extra.push(readGroove(y), main);
        if (row === rows && step < across) rim.push([px, y, pz]);
      }
    }
    for (let row = 0; row < rows; row += 1) for (let step = 0; step < across; step += 1) {
      const one = row * (across + 1) + step;
      indexList.push(one, one + across + 1, one + 1, one + 1, one + across + 1, one + across + 2);
    }
    partList.push(build(positions, extra, indexList));
  }
  // the broken top: rings from the rim to the middle
  const [positions, extra, indexList] = [[], [], []];
  const rings = 4;
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = 1 - ring / (rings + 0.4);
    for (const [px, py, pz] of rim) {
      const [qx, qz] = [x + (px - x) * share, z + (pz - z) * share];
      positions.push(qx, ring ? readTop(qx, qz) + (soft(qx * 17, 8, qz * 17) - 0.5) * 0.06 : py, qz);
      extra.push(0, main);
    }
  }
  positions.push(x, readTop(x, z), z);
  extra.push(0, main);
  for (let ring = 0; ring < rings; ring += 1) for (let number = 0; number < rim.length; number += 1) {
    const [one, two] = [ring * rim.length + number, ring * rim.length + ((number + 1) % rim.length)];
    indexList.push(one, one + rim.length, two, two, one + rim.length, two + rim.length);
  }
  for (let number = 0; number < rim.length; number += 1) indexList.push(rings * rim.length + number, positions.length / 3 - 1, rings * rim.length + ((number + 1) % rim.length));
  partList.push(build(positions, extra, indexList));

  return mergeGeometries(partList);
}

// Columns packed like a honeycomb, one unit round and one unit high: a tall one in the middle, a ring of lower ones, and stumps at the foot
function buildClusterShape(random, detail) {
  const step = SIDE * Math.sqrt(3) * 1.01;
  const columnList = [{x: 0, z: 0, side: SIDE, high: 1, main: 1}];
  for (let number = 0; number < 6; number += 1) {
    const turn = Math.PI / 6 + (number * Math.PI) / 3;
    const isFront = Math.sin(turn) > 0.9;                              // the one before the slit stays low
    columnList.push({x: Math.cos(turn) * step, z: Math.sin(turn) * step, side: SIDE, high: isFront ? 0.12 + random() * 0.1 : 0.28 + random() * 0.58, main: 0});
  }
  for (let number = 0; number < 12; number += 1) {
    if (random() < 0.45) continue;
    const turn = (number * Math.PI) / 6;
    const far = number % 2 ? step * Math.sqrt(3) : step * 2;
    columnList.push({x: Math.cos(turn + Math.PI / 6) * far * 0.92, z: Math.sin(turn + Math.PI / 6) * far * 0.92, side: SIDE * 0.96, high: 0.03 + random() * 0.17, main: 0});
  }

  return mergeGeometries(columnList.map((column) => buildColumn(column, random, {across: detail.across, rows: Math.round(6 + column.high * detail.rows)})));
}

// A torn lump, one unit round
function buildShardShape(random, detail) {
  const plain = new THREE.IcosahedronGeometry(1, detail);
  for (const name of ["uv", "normal"]) plain.deleteAttribute(name);
  const shape = mergeVertices(plain, 1e-4);
  const spots = shape.attributes.position;
  const marks = new Float32Array(spots.count * 2);
  const turn = random() * 40;
  const cutList = Array.from({length: 11}, () => ({way: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), far: 0.55 + random() * 0.4}));
  const at = new THREE.Vector3();
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    // broken stone has flat breaks that meet in sharp edges: whatever stands out past a plane is laid onto it
    at.set(x, y, z).multiplyScalar(0.85 + soft(x * 1.7 + turn, y * 1.7, z * 1.7) * 0.6);
    for (const {way, far} of cutList) at.addScaledVector(way, -Math.max(0, at.dot(way) - far));
    const rough = 0.86 + soft(x * 4.3, y * 4.3 + turn, z * 4.3) * 0.22 + soft(x * 11, y * 11, z * 11 + turn) * 0.09;
    spots.setXYZ(index, at.x * rough * 1.05, at.y * rough * 1.3, at.z * rough);
    marks[index * 2] = Math.max(0, 1 - Math.abs(soft(x * 2.6, y * 2.6 + turn, z * 2.6) - 0.5) * 22);
  }
  shape.setAttribute("aMark", new THREE.BufferAttribute(marks, 2));
  shape.computeVertexNormals();

  return shape;
}

const VERTEX = `attribute float aGlow, aSeed; attribute vec2 aMark; varying vec3 vPlace, vSpot, vSide; varying float vGlow, vSeed; varying vec2 vMark;
  void main() {
    vec4 place = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec3 size = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
    vSide = mat3(instanceMatrix) * (normal / max(size, vec3(0.000001)));
    vPlace = place.xyz; vSpot = position; vGlow = aGlow; vSeed = aSeed; vMark = aMark;
    gl_Position = projectionMatrix * viewMatrix * place;
  }`;

const FRAGMENT = `${SKY}
  uniform float slit, named, ignite; uniform sampler2D nameMap; varying vec3 vPlace, vSpot, vSide; varying float vGlow, vSeed; varying vec2 vMark;
  float relief(vec3 p) { return soft(p * 1.3) * 0.55 + soft(p * 3.7 + 3.0) * 0.3 + soft(p * 9.3 + 7.0) * 0.15; }
  void main() {
    vec3 look = normalize(vPlace - cameraPosition);
    float far = length(vPlace - cameraPosition);
    vec3 flat_ = normalize(vSide);
    vec3 grain = vPlace * 1.25 + vSeed;
    float base = relief(grain);
    vec3 rough = vec3(relief(grain + vec3(0.07, 0.0, 0.0)) - base, relief(grain + vec3(0.0, 0.07, 0.0)) - base, relief(grain + vec3(0.0, 0.0, 0.07)) - base) / 0.07;
    float near = clamp(1.0 - far / 190.0, 0.15, 1.0);
    vec3 side = normalize(flat_ - (rough - flat_ * dot(rough, flat_)) * 0.46 * near);
    float facing = clamp(-dot(look, side), 0.0, 1.0);
    vec3 mirror = reflect(look, side);
    vec3 up = vec3(mirror.x, abs(mirror.y), mirror.z);
    float wet = 0.035 + 0.75 * pow(1.0 - facing, 4.0);
    float damp = smoothstep(0.35, 0.7, soft(grain * 0.8));              // wetter in streaks and patches
    // 1. the black stone, lit warm from the ring of fire and cold from the night above
    vec3 colour = vec3(0.005, 0.0028, 0.0045) * (0.4 + base * 1.6);
    vec3 keyOne = normalize(sunDir + vec3(-1.25, 0.55, 1.0)), keyTwo = normalize(sunDir + vec3(1.35, 0.35, 0.75));
    colour += vec3(0.085, 0.017, 0.008) * max(dot(side, keyOne), 0.0) * power * (0.5 + base);
    colour += vec3(0.03, 0.006, 0.022) * max(dot(side, keyTwo), 0.0) + vec3(0.012, 0.012, 0.034) * max(side.y, 0.0);
    // 2. wet: the sky in it, and sharp highlights of the corona's ring
    colour += min(skyAt(normalize(up), 0.0), vec3(0.55, 0.2, 0.14)) * wet * (0.14 + damp * 0.3);
    float ringAt = acos(clamp(dot(mirror, sunDir), -1.0, 1.0)) - sunR * 1.15;
    colour += vec3(1.5, 0.55, 0.16) * exp(-ringAt * ringAt * 40.0) * (0.15 + damp) * power * (0.7 + beat * 0.6);
    colour += (vec3(1.0, 0.36, 0.12) * pow(max(dot(mirror, keyOne), 0.0), 42.0) * 0.9 + vec3(0.6, 0.2, 0.34) * pow(max(dot(mirror, keyTwo), 0.0), 60.0) * 0.7) * damp * power;
    colour += vec3(1.0, 0.2, 0.035) * pow(1.0 - facing, 3.2) * max(dot(side, sunDir) + 0.45, 0.0) * power * (0.45 + beat * 0.45);
    colour += vec3(0.4, 0.42, 0.9) * bolt * pow(max(dot(mirror, normalize(vec3(-0.6, 0.5, 0.4))), 0.0), 9.0) * 0.18;
    // 3. light in the joints and cracks, up to the height of the stone's own sound
    float filled = smoothstep(vGlow + 0.03, vGlow - 0.12, vSpot.y);
    float flicker = 0.45 + soft(vPlace * 1.7 + vec3(0.0, -now * 2.2, 0.0)) * 1.1;
    colour += fireRamp(0.5 - beat * 0.15) * smoothstep(0.35, 0.9, vMark.x) * (0.025 + filled * (0.3 + rage * 0.12) + ignite * 1.5) * flicker * lit;
    if (slit > 0.5 && vMark.y > 0.5 && flat_.z > 0.45) {      // a slit on the middle column, cut into steps
      float line = smoothstep(0.07, 0.035, abs(vSpot.x));
      float step_ = vSpot.y * 26.0;
      float cell = smoothstep(0.1, 0.25, fract(step_)) * smoothstep(0.92, 0.75, fract(step_));
      float high = (floor(step_) + 0.5) / 26.0;
      float level = mix(0.2 + vGlow * 0.72, 1.0, clamp(ignite * 1.4, 0.0, 1.0));
      float on = step(high, level) * step(0.18, high) * step(high, 0.9);
      colour = mix(colour, vec3(0.002), line * 0.85);
      colour += (fireRamp(0.62 - high * 0.55) * (0.85 + ignite) + vec3(0.8, 0.45, 0.2) * step(level - 0.05, high)) * on * line * cell * lit;
      colour += fireRamp(0.5) * exp(-abs(vSpot.x) * 14.0) * on * 0.06 * lit;
    }
    if (named > 0.5 && flat_.z > 0.45) {                   // the name, cut into the front face: a dark groove with fire in it
      vec2 at = vec2(vSpot.x / 0.82 + 0.5, (vSpot.y - 0.2) / 0.74);
      if (at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0) {
        float letter = texture2D(nameMap, at).r;
        float cut = texture2D(nameMap, at + vec2(0.012, -0.008)).r;
        colour *= 1.0 - smoothstep(0.02, 0.4, cut) * 0.8;
        colour = mix(colour, vec3(1.25, 0.5, 0.13) * (0.75 + flicker * 0.25 + beat * 0.35 + ignite), smoothstep(0.45, 0.75, letter) * max(lit, 0.25));
        colour += vec3(0.5, 0.09, 0.015) * smoothstep(0.0, 0.45, letter) * (1.0 - smoothstep(0.45, 0.75, letter));
      }
    }
    // 4. where the sea meets it: a wet dark band and foam that the red light catches
    float lap = vPlace.y - (relief(vec3(vPlace.x * 1.4, now * 1.1, vPlace.z * 1.4)) - 0.35) * 2.4;
    float foam = smoothstep(1.0, 0.35, lap) * smoothstep(0.38, 0.62, relief(vPlace * 2.6 + vec3(0.0, -now * 1.6, 0.0)));
    foam *= smoothstep(0.32, 0.7, soft(vPlace * 7.0 + vec3(0.0, -now * 3.0, 0.0)));
    colour = mix(colour, vec3(0.34, 0.09, 0.065) * power * (0.8 + beat * 0.7) + vec3(0.12, 0.13, 0.26) * bolt, foam * 0.75);
    colour = mix(colour, hazeAt(look), smoothstep(90.0, 520.0, far) * 0.85);
    gl_FragColor = vec4(colour, 1.0);
  }`;

// The name, cut as large as the stone allows, one letter under the other
function paintName(text) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 192, height: 1024});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "bold 118px Georgia, serif";
  const letterList = [...text];
  const step = canvas.height / letterList.length;
  pen.filter = "blur(1.6px)";
  letterList.forEach((letter, number) => pen.fillText(letter, canvas.width / 2, step * (number + 0.5)));
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;

  return texture;
}

// `light` is the eclipse's own: the stones are lit by it. `kind`: "column", "shard" or "name" (one tall column with `text` cut into it).
// `set` places one: {x, y, z, wide, high, turn..., glow}; `glow` 0 to 1 is how high its light stands
export function buildStones(count, light, random, {kind = "column", slit = false, rows = 46, across = 7, detail = 4, text = "", ignite = {value: 0}} = {}) {
  const shapeList = kind === "shard" ? [buildShardShape(random, detail), buildShardShape(random, detail), buildShardShape(random, detail)]
    : kind === "name" ? [buildColumn({x: 0, z: 0, side: 1, high: 1, main: 0}, random, {across: 16, rows: 90})]
      : Array.from({length: Math.min(CLUSTERS, count)}, () => buildClusterShape(random, {across, rows}));
  const material = new THREE.ShaderMaterial({uniforms: {...light, slit: {value: slit ? 1 : 0}, named: {value: kind === "name" ? 1 : 0}, ignite, nameMap: {value: kind === "name" ? paintName(text) : null}},
                                             vertexShader: VERTEX, fragmentShader: FRAGMENT});
  const group = new THREE.Group();
  const meshList = shapeList.map((shape, number) => {
    const inMesh = Math.ceil((count - number) / shapeList.length);
    shape.setAttribute("aGlow", new THREE.InstancedBufferAttribute(new Float32Array(inMesh), 1));
    shape.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from({length: inMesh}, () => random() * 40), 1));
    const mesh = new THREE.InstancedMesh(shape, material, inMesh);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const place = new THREE.Object3D();
  group.set = (index, {x, y, z, wide, high = wide, deep = wide, turnX = 0, turnY = 0, turnZ = 0, glow = 0}) => {
    const mesh = meshList[index % meshList.length];
    const slot = Math.floor(index / meshList.length);
    place.position.set(x, y, z);
    place.rotation.set(turnX, turnY, turnZ);
    place.scale.set(wide, high, deep);
    place.updateMatrix();
    mesh.setMatrixAt(slot, place.matrix);
    mesh.geometry.attributes.aGlow.array[slot] = glow;
  };
  group.hide = (index) => group.set(index, {x: 0, y: -80, z: 0, wide: 0});
  group.finish = () => {
    for (const mesh of meshList) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.attributes.aGlow.needsUpdate = true;
    }
  };

  return group;
}
