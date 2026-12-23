// The towers of "Devour": real fronts with floors, frames, ledges and dark glass, roofs with tanks and masts. The lit floors of a tower rise
// and fall with one band of the song. The same towers make the far skyline, the near ring round him and the city seen from above.
import * as THREE from "three";
import {addRod, box, buildPile} from "./maw-parts.js";
import {isBefore} from "./maw-places.js";

const q = Math.PI / 2;

export function buildTowers(count) {
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const sizes = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const data = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);      // lit share, seed, dark
  geometry.setAttribute("aSize", sizes);
  geometry.setAttribute("aData", data);
  const colour = () => ({value: new THREE.Color()});
  const uniforms = {low: colour(), mid: colour(), high: colour(), fog: colour(), sky: colour(), key: colour(), rim: colour(), near_: {value: 120}, far_: {value: 700}, beat: {value: 0},
                    eyeAt: {value: new THREE.Vector3()}, room: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms,
    vertexShader: `attribute vec3 aSize, aData; uniform vec3 eyeAt; uniform float room; varying vec3 vSpot, vSize, vData, vNormal_, vWorldNormal; varying float vFar;
      void main() {
        vSpot = position * aSize; vSize = aSize; vData = aData; vNormal_ = normal;
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (normal / max(aSize, vec3(0.001))));
        vec3 own = position;
        // what stands between the lens and him sinks to a low stub (the same test as isBefore)
        vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float away = max(length(eyeAt.xz), 1.0);
        float along = dot(foot.xz, eyeAt.xz) / away, aside = abs(foot.x * eyeAt.z - foot.z * eyeAt.x) / away;
        if (room > 0.0 && along > 9.0 && along < away + 14.0 && aside < room + along * 0.12) { own.y *= 0.04; vSpot.y *= 0.04; }
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(own, 1.0);
        vFar = -seen.z; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 low, mid, high, fog, sky, key, rim; uniform float near_, far_, beat;
      varying vec3 vSpot, vSize, vData, vNormal_, vWorldNormal; varying float vFar;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float band(float at, float from, float to, float soft) { return smoothstep(from - soft, from + soft, at) * (1.0 - smoothstep(to - soft, to + soft, at)); }
      void main() {
        float seed = vData.y, level = vData.x, dark = vData.z;
        vec3 n = normalize(vWorldNormal);
        float light = max(dot(n, normalize(vec3(0.5, 0.6, 0.62))), 0.0), back = max(dot(n, normalize(vec3(-0.7, 0.25, -0.65))), 0.0);
        vec3 lit = vec3(0.16) + sky * 0.9 + key * light * 0.55 + rim * back * 0.7;
        vec3 colour;
        if (vNormal_.y > 0.5) {                                      // the roof: gravel, a parapet round it
          vec2 edge = vSize.xz * 0.5 - abs(vSpot.xz);
          colour = vec3(0.045, 0.045, 0.055) * (0.7 + n2(vSpot.xz * 1.7 + seed) * 0.7);
          colour = mix(colour, vec3(0.16, 0.15, 0.16), 1.0 - smoothstep(0.25, 0.4, min(edge.x, edge.y)));
          colour *= lit * 1.3;
        } else {
          float across = abs(vNormal_.x) > 0.5 ? vSize.z : vSize.x;
          float u = (abs(vNormal_.x) > 0.5 ? vSpot.z : vSpot.x) + across * 0.5, v = vSpot.y;
          float bays = max(1.0, floor(across / 1.25)), bay = across / bays;
          vec2 cell = vec2(u / bay, v / 1.5), id = floor(cell), f = fract(cell);
          vec2 soft = fwidth(cell);
          float kind = fract(seed * 7.31);
          vec3 wall = kind < 0.35 ? vec3(0.2, 0.09, 0.065) : kind < 0.7 ? vec3(0.17, 0.165, 0.17) : vec3(0.05, 0.085, 0.13);
          wall *= 0.75 + n2(vec2(u, v) * 0.9 + seed * 3.0) * 0.4 - n2(vec2(u * 2.0, v * 0.15) + seed) * 0.18;      // stains that ran down
          float glassWide = kind < 0.7 ? 0.62 : 0.86;
          float window = band(f.x, 0.5 - glassWide * 0.5, 0.5 + glassWide * 0.5, soft.x) * band(f.y, 0.24, 0.84, soft.y);
          float ledge = 1.0 - band(f.y, 0.09, 1.0, soft.y);
          float pillar = 1.0 - band(fract(cell.x / 4.0), 0.03, 0.97, soft.x / 4.0);
          vec3 front = wall * lit * (1.0 + ledge * 0.9 + pillar * 0.5);
          front *= 1.0 - 0.35 * band(f.y, 0.84, 0.95, soft.y);       // the shadow under the ledge above
          // the dark glass mirrors the sky; lit floors are the band's height
          float chance = h(id + seed * 13.0);
          vec3 glass = vec3(0.008, 0.012, 0.022) + sky * (0.35 + 0.5 * n2(vec2(u * 0.3, v * 0.12) + seed * 5.0));
          float floorShare = (id.y + 0.5) * 1.5 / max(vSize.y, 1.0);
          float on = step(floorShare, level) * step(0.1, chance) * (1.0 - dark);
          vec3 tone = floorShare < 0.5 ? mix(low, mid, floorShare * 2.0) : mix(mid, high, floorShare * 2.0 - 1.0);
          glass = mix(glass, tone * (0.55 + chance * 0.75) * (0.8 + 0.35 * f.y + beat * 0.35), on);
          glass = mix(glass, vec3(1.0, 0.66, 0.28) * 0.7, (1.0 - on) * step(0.93, chance) * (1.0 - dark));
          float frame = 1.0 - band(abs(f.x - 0.5), -1.0, 0.018, soft.x);
          glass *= 1.0 - frame * 0.6;
          colour = mix(front, glass, window);
          // the top lit floor runs round the tower as a line of light
          colour += tone * band(v / max(vSize.y, 1.0), level - 0.35 / vSize.y, level + 0.35 / vSize.y, fwidth(v / vSize.y)) * 0.9 * (1.0 - dark);
          if (v < 2.2) colour = mix(colour, vec3(1.3, 0.75, 0.32) * (0.4 + 0.6 * step(0.4, h(vec2(id.x, seed)))) * (1.0 - dark), window * 0.8);
          float far = clamp(max(soft.x, soft.y) * 2.2 - 0.6, 0.0, 1.0);
          vec3 mean = mix(wall * lit, tone * 0.6 * step(floorShare, level) * (1.0 - dark), 0.4);
          colour = mix(colour, mean, far);
        }
        colour *= smoothstep(-0.5, 3.0, vSpot.y) * 0.55 + 0.45;
        gl_FragColor = vec4(mix(colour, fog, smoothstep(near_, far_, vFar) * 0.92), 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const place = new THREE.Object3D();
  mesh.set = (i, x, y, z, w, h, d, {turn = 0, seed = 0, roll = 0, tilt = 0} = {}) => {
    place.position.set(x, y, z);
    place.rotation.set(tilt, turn, roll);
    place.scale.set(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001));
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    sizes.setXYZ(i, w, h, d);
    data.setY(i, seed);
  };
  mesh.light = (i, level, dark = 0) => { data.setX(i, level); data.setZ(i, dark); };
  mesh.moved = () => { mesh.instanceMatrix.needsUpdate = true; sizes.needsUpdate = true; };
  mesh.lit = () => { data.needsUpdate = true; };
  mesh.clearFor = (lens, room = 10) => { uniforms.eyeAt.value.copy(lens); uniforms.room.value = room; };
  mesh.tone = ({bars, fog, sky, key, rim, near, far, beat}) => {
    uniforms.low.value.set(bars[0]);
    uniforms.mid.value.set(bars[1]);
    uniforms.high.value.set(bars[2]);
    uniforms.fog.value.copy(fog);
    uniforms.sky.value.set(sky);
    uniforms.key.value.set(key);
    uniforms.rim.value.set(rim);
    uniforms.near_.value = near;
    uniforms.far_.value = far;
    uniforms.beat.value = beat;
  };
  return mesh;
}

// What stands on a roof one unit wide: a water tank on legs, a machine box, a mast with a red lamp
export function buildRoofGear(material, count) {
  const pile = buildPile();
  for (const x of [-0.3, -0.08]) for (const z of [-0.3, -0.08]) addRod(pile, [x, 0, z], [x, 0.22, z], 0.018, "iron");
  pile.add(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 12), "rust", {at: [-0.19, 0.35, -0.19]});
  pile.add(new THREE.ConeGeometry(0.2, 0.11, 12), "iron", {at: [-0.19, 0.535, -0.19]});
  pile.add(box(0.26, 0.13, 0.3, 0.02), "steel", {at: [0.22, 0.065, 0.16]});
  pile.add(box(0.14, 0.09, 0.14, 0.02), "cream", {at: [-0.2, 0.045, 0.25]});
  addRod(pile, [0.22, 0, -0.22], [0.22, 0.85, -0.22], 0.014, "iron");
  addRod(pile, [0.22, 0.6, -0.22], [0.34, 0.6, -0.22], 0.008, "iron");
  const gear = new THREE.InstancedMesh(pile.finish(material).geometry, material, count);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(4, 0.25, 0.1)}), count);
  gear.frustumCulled = lamps.frustumCulled = false;
  gear.castShadow = false;
  const group = new THREE.Group();
  group.add(gear, lamps);
  const place = new THREE.Object3D();
  group.set = (i, x, y, z, wide, turn = 0) => {
    place.position.set(x, y, z);
    place.rotation.set(0, turn, 0);
    place.scale.setScalar(wide);
    place.updateMatrix();
    gear.setMatrixAt(i, place.matrix);
    place.position.set(x, y, z);
    place.translateX(0.22 * wide);
    place.translateZ(-0.22 * wide);
    place.position.y += 0.87 * wide;
    place.updateMatrix();
    lamps.setMatrixAt(i, place.matrix);
  };
  group.moved = () => { gear.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true; };
  return group;
}

export const BLOCK = 17;          // the measure of the city's grid: a block and its street
export const AVENUE = 15;         // half the width of the broad street he walks down
export const PERIOD = 8 * BLOCK;  // the city repeats along the way after so far

// The city round him: blocks along streets, every block two or four houses of different height
export function buildCityField(random, reach = 620) {
  const pattern = Array.from({length: 8 * 61}, () => Array.from({length: 4}, () => [random(), random(), random(), random()]));
  const list = [];
  const cells = Math.ceil(reach / BLOCK);
  for (let row = -cells - 4; row < cells + 4; row += 1) {
    for (let column = -cells; column < cells; column += 1) {
      const x = (column + 0.5) * BLOCK, z = (row + 0.5) * BLOCK;
      if (Math.abs(x) < AVENUE + 4 || Math.hypot(x, z) > reach) continue;
      const own = pattern[(((row % 8) + 8) % 8) * 61 + ((column + 30) % 61 + 61) % 61];
      const parts = Math.hypot(x, z) < 240 ? 4 : 2;
      for (let k = 0; k < parts; k += 1) {
        const [a, b, c, d] = own[k];
        const wide = parts === 4 ? 5.6 : 12;
        const depth = parts === 4 ? 5.6 : 5.6;
        const high = 3 + a ** 2.4 * 22 + (d > 0.94 ? 14 : 0);
        list.push({x: x + (parts === 4 ? (k % 2 ? 3.1 : -3.1) : 0), z: z + (parts === 4 ? (k < 2 ? -3.1 : 3.1) : k ? 3.1 : -3.1),
                   w: wide * (0.82 + b * 0.18), h: high, d: depth * (0.82 + c * 0.18), seed: a * 13 + b * 7, band: Math.abs((((column * 5 + row * 3 + k) % 24) + 24) % 24 / 12 - 1)});
      }
    }
  }
  const mesh = buildTowers(list.length);
  list.forEach((one, i) => mesh.set(i, one.x, 0, one.z, one.w, one.h, one.d, {seed: one.seed}));
  mesh.moved();
  const levels = new Float32Array(32);
  // eaten: how far from `source` the lights have gone out
  mesh.show = (level, scroll, {eaten = 0, source} = {}) => {
    mesh.position.z = -(((scroll % PERIOD) + PERIOD) % PERIOD);
    for (let k = 0; k < 32; k += 1) levels[k] = level(k / 31);
    list.forEach((one, i) => {
      const gone = eaten > 0 && Math.hypot(one.x - source.x, one.z + mesh.position.z - source.z) < eaten ? 0.92 : 0;
      mesh.light(i, 0.06 + levels[Math.round(one.band * 31)] * (0.7 + (one.seed % 1) * 0.35), gone);
    });
    mesh.lit();
  };
  return mesh;
}

// ---- a tree: a trunk, limbs, and at their ends clumps of many single leaves ----
export function buildTreeShape(random) {
  const limbs = [[[0, 0, 0], [0.05, 1.5, 0], 0.17]];
  const clumps = [{at: [0, 3.5, 0], size: 0.75}];
  const forks = 5 + Math.floor(random() * 3);
  for (let i = 0; i < forks; i += 1) {
    const turn = (i / forks) * Math.PI * 2 + random(), out = 0.7 + random() * 0.8, high = 2.1 + random() * 1.3;
    const fork = [0.02, 0.9 + random() * 0.7, 0], end = [Math.cos(turn) * out, high, Math.sin(turn) * out];
    limbs.push([fork, end, 0.08]);
    limbs.push([[(fork[0] + end[0]) / 2, (fork[1] + end[1]) / 2, (fork[2] + end[2]) / 2], [end[0] * 1.35, end[1] - 0.1 + random() * 0.7, end[2] * 1.35 + random() * 0.4 - 0.2], 0.04]);
    clumps.push({at: end, size: 0.55 + random() * 0.35}, {at: [end[0] * 1.35, end[1] + 0.3, end[2] * 1.35], size: 0.36 + random() * 0.2});
  }
  limbs.push([[0.05, 1.5, 0], [0, 3.4, 0], 0.09]);
  const position = [], normal = [];
  const one = new THREE.Vector3(), two = new THREE.Vector3(), flat = new THREE.Vector3(), middle = new THREE.Vector3(), out = new THREE.Vector3();
  for (const clump of clumps) {
    const count = Math.round(130 * clump.size);
    for (let i = 0; i < count; i += 1) {
      out.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
      middle.set(...clump.at).addScaledVector(out, clump.size * (0.35 + random() * 0.75));
      one.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(0.15);
      two.set(random() - 0.5, random() - 0.5, random() - 0.5).cross(one).normalize().multiplyScalar(0.075);
      flat.crossVectors(one, two).normalize();
      if (flat.dot(out) < 0) flat.negate();
      flat.lerp(out, 0.5).normalize();                      // lit as a round crown, with every leaf a little its own
      const tip = middle.clone().add(one), foot = middle.clone().sub(one), left = middle.clone().add(two), right = middle.clone().sub(two);
      for (const p of [foot, right, tip, foot, tip, left]) { position.push(p.x, p.y, p.z); normal.push(flat.x, flat.y, flat.z); }
    }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  leaves.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  return {limbs, leaves};
}

// the light inside a window: a curtain drawn to each side, a lamp, the bars of the frame
function paintWindow() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = canvas.getContext("2d");
  const wall = pen.createRadialGradient(76, 52, 4, 64, 64, 96);
  wall.addColorStop(0, "#fff0c0");
  wall.addColorStop(0.45, "#d8984a");
  wall.addColorStop(1, "#4a2c18");
  pen.fillStyle = wall;
  pen.fillRect(0, 0, 128, 128);
  pen.fillStyle = "#2a1a14";
  pen.fillRect(34, 92, 60, 36);                                       // a table, a chair back
  pen.fillRect(50, 70, 14, 26);
  for (const [from, way] of [[0, 1], [128, -1]]) {
    for (let fold = 0; fold < 5; fold += 1) {
      pen.fillStyle = fold % 2 ? "#8a3428" : "#b4503a";
      pen.beginPath();
      pen.moveTo(from + way * fold * 8, 0);
      pen.lineTo(from + way * (fold * 8 + 9), 0);
      pen.quadraticCurveTo(from + way * (fold * 7 + 14), 64, from + way * (fold * 4 + 5), 128);
      pen.lineTo(from + way * fold * 4, 128);
      pen.fill();
    }
  }
  pen.fillStyle = "#e8e0d0";
  pen.fillRect(61, 0, 6, 128);
  pen.fillRect(0, 58, 128, 6);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const GRAIN = `
float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`;

// a painted instanced material whose surface is drawn from the place on the house, in the world's own measure
function surfaceOf(options, code) {
  const material = new THREE.MeshStandardMaterial(options);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOwn; varying float vHouse;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOwn = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vHouse = float(gl_InstanceID);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vOwn; varying float vHouse; ${GRAIN}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${code}`);
  };
  material.customProgramCacheKey = () => code;
  return material;
}

const WALL = `
float along = vOwn.x + vOwn.z + vHouse * 3.7, up = vOwn.y;
float shade = 1.0;
if (mod(vHouse, 2.0) < 1.0) {                          // bricks and their mortar
  float row = floor(up / 0.24); vec2 cell = vec2(along / 0.52 + mod(row, 2.0) * 0.5, up / 0.24);
  float mortar = max(step(fract(cell.x), 0.07), step(fract(cell.y), 0.16));
  shade = mix(0.72 + gh(floor(cell)) * 0.55, 1.45, mortar);
} else {                                               // boards, each casting its line of shadow
  float board = fract(up / 0.3);
  shade = (0.72 + board * 0.45) * (0.85 + gh(vec2(floor(up / 0.3), floor(along / 2.3))) * 0.3) * (1.0 - step(board, 0.08) * 0.55);
}
float damp = smoothstep(1.3, 0.0, up) * 0.45 + smoothstep(0.55, 0.85, gn(vec2(along * 2.0, up * 0.35))) * 0.35;      // splashed and streaked
diffuseColor.rgb *= shade * (1.0 - damp) * (0.85 + gn(vec2(along, up) * 3.0) * 0.3);`;

const ROOF = `
float row = vOwn.y / 0.3, column = (vOwn.z + vOwn.x * 0.001) / 0.34 + mod(floor(row), 2.0) * 0.5;
vec2 tile = floor(vec2(column, row));
diffuseColor.rgb *= (0.6 + 0.5 * smoothstep(0.0, 0.55, fract(row)) - 0.3 * step(0.9, fract(column))) * (0.65 + gh(tile + vHouse) * 0.7);
diffuseColor.rgb *= 1.0 - step(0.955, gh(tile * 1.7 + vHouse)) * 0.75;                                       // tiles that are gone
float moss = smoothstep(0.6, 0.82, gn(vec2(vOwn.z, vOwn.y) * 1.3 + vHouse));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.06, 0.025) * (0.6 + gn(vOwn.zy * 9.0)), moss * 0.8);`;

// ---- houses with roofs, chimneys, doors, porches, gutters, lit windows and fenced yards ----
export function buildVillage(random, count, place) {
  const group = new THREE.Group();
  const paint = (geometry, hex) => {
    const one = geometry.index ? geometry.toNonIndexed() : geometry;
    const colour = new THREE.Color(hex);
    const list = new Float32Array(one.attributes.position.count * 3);
    for (let i = 0; i < list.length; i += 3) list.set([colour.r, colour.g, colour.b], i);
    one.setAttribute("color", new THREE.BufferAttribute(list, 3));
    return one;
  };
  const gable = () => {                  // a roof: two slopes and two gable ends, one unit wide, high and deep
    const shape = new THREE.Shape([new THREE.Vector2(-0.56, 0), new THREE.Vector2(0.56, 0), new THREE.Vector2(0, 0.62)]);
    return new THREE.ExtrudeGeometry(shape, {depth: 1.12, bevelEnabled: false}).translate(0, 0, -0.56);
  };
  const standard = () => new THREE.MeshStandardMaterial({roughness: 0.85});
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), surfaceOf({roughness: 0.9}, WALL), count);
  const roofs = new THREE.InstancedMesh(gable(), surfaceOf({roughness: 0.6, metalness: 0.12}, ROOF), count);
  const chimneys = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), surfaceOf({roughness: 0.9}, WALL), count);
  const doors = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.08).translate(0, 0.5, 0), surfaceOf({roughness: 0.7}, "diffuseColor.rgb *= 0.75 + 0.4 * step(0.12, fract(vOwn.x / 0.3)) - 0.3 * step(0.7, abs(vOwn.y - 1.0));"), count);
  const frames = new THREE.InstancedMesh(new THREE.BoxGeometry(1.22, 1.22, 0.1), standard(), count * 8);
  const sills = new THREE.InstancedMesh(new THREE.BoxGeometry(1.45, 0.14, 0.34), standard(), count * 8);
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: paintWindow(), side: THREE.DoubleSide}), count * 8);
  const trim = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), standard(), count * 8);        // gutters, pipes, the porch and its step
  const trees = [0, 1, 2].map(() => {
    const {limbs, leaves} = buildTreeShape(random);
    const pile = buildPile();
    for (const [from, to, thick] of limbs) addRod(pile, from, to, thick, "iron");
    const wood = pile.finish(new THREE.MeshStandardMaterial()).geometry;
    return [new THREE.InstancedMesh(wood, new THREE.MeshStandardMaterial({color: 0x2a1c14, roughness: 0.95}), count),
      new THREE.InstancedMesh(leaves, new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide}), count)];
  });
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.16).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0xb9bcc4, roughness: 0.8}), count * 36);
  const lawns = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 1), standard(), count);
  for (const mesh of [walls, roofs, chimneys, doors, frames, sills, panes, trim, posts, lawns, ...trees.flat()]) {
    mesh.frustumCulled = false;
    mesh.receiveShadow = mesh !== panes;
    group.add(mesh);
  }
  walls.castShadow = roofs.castShadow = true;
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  const dummy = new THREE.Object3D(), colour = new THREE.Color(), base = new THREE.Object3D();
  const put = (mesh, i, x, y, z, sx, sy, sz, turn = 0) => {
    dummy.position.set(x, y, z);
    base.localToWorld(dummy.position);
    dummy.rotation.set(0, base.rotation.y + turn, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  const homes = [];
  for (let i = 0; i < count; i += 1) {
    const [x, z] = place(i);
    homes.push([x, z]);
    base.position.set(x, 0, z);
    base.rotation.y = (random() < 0.5 ? 0 : q) + (random() - 0.5) * 0.3;
    base.updateMatrixWorld();
    const w = 4.5 + random() * 2.5, h = 3 + random() * 1.8, d = 4 + random() * 2;
    put(walls, i, 0, 0, 0, w, h, d);
    // brick houses in the reds and browns of brick, boarded ones in weathered white, slate, green and ochre
    const paints = i % 2 ? [0x8a8578, 0x44525c, 0x4c5844, 0x8a6a34] : [0x5c2c20, 0x6a3a26, 0x4a2a22, 0x6c5038];
    walls.setColorAt(i, colour.set(paints[Math.floor(random() * 4)]).multiplyScalar(0.85 + random() * 0.3));
    put(roofs, i, 0, h, 0, w, h * 0.85, d);
    roofs.setColorAt(i, colour.set([0x6a2c1c, 0x4a2418, 0x2c323c, 0x3a3430][Math.floor(random() * 4)]).multiplyScalar(0.85 + random() * 0.3));
    // gutters along both eaves, a pipe down the front corner, a porch roof on two posts over the door, its step
    const parts = [[w * 0.56 + 0.06, h, 0, 0.18, 0.16, d * 1.14], [-w * 0.56 - 0.06, h, 0, 0.18, 0.16, d * 1.14], [w / 2 + 0.06, h / 2, d / 2 + 0.06, 0.12, h, 0.12],
      [-w * 0.24, 2.15, d / 2 + 0.6, 1.9, 0.14, 1.25], [-w * 0.24 - 0.85, 1.05, d / 2 + 1.15, 0.12, 2.1, 0.12], [-w * 0.24 + 0.85, 1.05, d / 2 + 1.15, 0.12, 2.1, 0.12],
      [-w * 0.24, 0.1, d / 2 + 0.6, 1.7, 0.2, 1.1], [0, h + h * 0.527, 0, 0.2, 0.14, d * 1.16]];
    parts.forEach(([px, py, pz, sx, sy, sz], k) => {
      put(trim, i * 8 + k, px, py, pz, sx, sy, sz);
      trim.setColorAt(i * 8 + k, colour.set(k === 3 || k === 7 ? 0x3a2a24 : k === 6 ? 0x55555c : 0x8d9096));
    });
    put(chimneys, i, w * 0.26, h + h * 0.15, d * 0.2, 0.6, h * 0.55, 0.6);
    chimneys.setColorAt(i, colour.set(0x6a3428));
    put(doors, i, -w * 0.24, 0, d / 2 + 0.03, 0.9, 1.7, 1);
    doors.setColorAt(i, colour.setHSL(random(), 0.45, 0.14));
    const windows = [[w * 0.2, h * 0.5, d / 2], [-w * 0.24, h * 0.8, d / 2], [w * 0.2, h * 0.84, d / 2], [w * 0.2, h * 0.5, -d / 2], [-w * 0.2, h * 0.5, -d / 2], [w / 2, h * 0.5, 0], [-w / 2, h * 0.5, 0], [0, h * 1.18, d * 0.56]];
    windows.forEach(([wx, wy, wz], k) => {
      const side = k === 5 || k === 6;
      put(frames, i * 8 + k, wx + (side ? Math.sign(wx) * 0.02 : 0), wy, wz + (side ? 0 : Math.sign(wz) * 0.02), 0.82, 0.88, 1, side ? q : 0);
      frames.setColorAt(i * 8 + k, colour.set(0xb4b0a6));
      put(sills, i * 8 + k, wx + (side ? Math.sign(wx) * 0.12 : 0), wy - 0.58, wz + (side ? 0 : Math.sign(wz) * 0.12), 0.82, 1, 1, side ? q : 0);
      sills.setColorAt(i * 8 + k, colour.set(0x77736c));
      put(panes, i * 8 + k, wx + (side ? Math.sign(wx) * 0.09 : 0), wy, wz + (side ? 0 : Math.sign(wz) * 0.09), 0.82, 0.9, 1, side ? q : 0);
      panes.setColorAt(i * 8 + k, random() < 0.6 ? colour.setRGB(1.5, 1.3, 1.05) : colour.setRGB(0.05, 0.09, 0.17));
    });
    // the yard and its fence
    const yw = w + 4, yd = d + 4.4;
    put(lawns, i, 0, 0.04, 0, yw, 1, yd);
    lawns.setColorAt(i, colour.setHSL(0.3, 0.4, 0.07 + random() * 0.05));
    for (let k = 0; k < 36; k += 1) {
      const along = (k % 9) / 8 - 0.5, side = Math.floor(k / 9);
      const fx = side < 2 ? along * yw : (side === 2 ? -0.5 : 0.5) * yw, fz = side < 2 ? (side ? 0.5 : -0.5) * yd : along * yd;
      put(posts, i * 36 + k, fx, 0, fz, 1, 0.9, 1);
    }
    for (const [wood, leaves] of trees) { wood.setMatrixAt(i, none); leaves.setMatrixAt(i, none); }
    for (let k = 0; k < 2; k += 1) {
      const [wood, leaves] = trees[(i + k) % 3];
      const tx = (k ? 1 : -1) * (w / 2 + 1.3), tz = (random() - 0.5) * yd * 0.8, size = 0.75 + random() * 0.55, turn = random() * 6;
      put(wood, i, tx, 0, tz, size, size * 1.15, size, turn);
      put(leaves, i, tx, 0, tz, size, size * 1.15, size, turn);
      leaves.setColorAt(i, colour.setHSL(0.24 + random() * 0.16, 0.45, 0.09 + random() * 0.08));
    }
  }
  // the houses between the lens and him are taken away for that picture
  const wholes = group.children.map((mesh) => Float32Array.from(mesh.instanceMatrix.array));
  group.clear = (lens, scale) => {
    const hidden = homes.map(([x, z]) => isBefore(x, z + group.position.z, lens, scale, 9));
    group.children.forEach((mesh, n) => {
      const array = mesh.instanceMatrix.array;
      const each = array.length / count;
      array.set(wholes[n]);
      hidden.forEach((gone, i) => { if (gone) array.fill(0, i * each, (i + 1) * each); });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };
  return group;
}
