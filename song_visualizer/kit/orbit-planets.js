// The small planets of `orbit`, each a real place with its own ground and things. A planet is a group whose origin is its middle. Its
// things stand off the great circle she rides (the plane of y and z), so she passes between them, and each can be lifted when gravity
// goes off: `planet.things` holds {object, out, rest, turn}.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeVertices, toCreasedNormals} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

export const PAINT_SPOTS = 8;                // splashes of paint a planet can hold
const UP = new THREE.Vector3(0, 1, 0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Value noise in three directions, the same everywhere for the same place
const hash = (x, y, z) => {
  let mixed = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1103515245);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
};
export const noise = (x, y, z) => {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const ease = (part) => part * part * (3 - 2 * part);
  const [a, b, c] = [ease(x - i), ease(y - j), ease(z - k)];
  const row = (dy, dz) => mix(hash(i, j + dy, k + dz), hash(i + 1, j + dy, k + dz), a);
  return mix(mix(row(0, 0), row(1, 0), b), mix(row(0, 1), row(1, 1), b), c);
};
export const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.4, y * 4.4, z * 4.4) * 0.15;

export const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const one = new THREE.Mesh(geometry, material);
  one.position.set(x, y, z);
  one.castShadow = one.receiveShadow = true;
  return one;
};
export const box = (wide, high, deep, round = 0.05) => new RoundedBoxGeometry(wide, high, deep, 2, Math.min(round, wide / 2.1, high / 2.1, deep / 2.1));
export const matte = (color, extra = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.75, ...extra});
const shine = (r, g, b) => new THREE.MeshBasicMaterial({color: new THREE.Color(r, g, b)});
const tube = (spots, radius, material, parts = 24) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spots.map((spot) => V(...spot))), parts, radius, 8), material);

// A broken stone: a lump with slices knocked off it, its edges hard where it broke, with white points for the ground's material
export function crag(radius, seed, random) {
  const geometry = lump(radius, seed, 0.5, 3);
  const spots = geometry.attributes.position;
  const cuts = Array.from({length: 9}, () => ({way: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), far: radius * (0.55 + random() * 0.3)}));
  const spot = V();
  for (let index = 0; index < spots.count; index += 1) {
    spot.fromBufferAttribute(spots, index);
    for (const cut of cuts) {
      const over = spot.dot(cut.way) - cut.far;
      if (over > 0) spot.addScaledVector(cut.way, -over);
    }
    const chip = 1 + (noise(spot.x * 9 + seed, spot.y * 9, spot.z * 9) - 0.5) * 0.16;
    spots.setXYZ(index, spot.x * chip, spot.y * chip, spot.z * chip);
  }
  const broken = toCreasedNormals(geometry, 0.55);
  broken.setAttribute("color", new THREE.BufferAttribute(new Float32Array(broken.attributes.position.count * 3).fill(1), 3));
  return broken;
}

// A lump of rock or leaves: a ball pushed in and out, no two alike
export function lump(radius, seed, much = 0.35, detail = 2) {
  const geometry = mergeVertices(new THREE.IcosahedronGeometry(radius, detail).deleteAttribute("uv").deleteAttribute("normal"));
  const spots = geometry.attributes.position;
  const spot = V();
  for (let index = 0; index < spots.count; index += 1) {
    spot.fromBufferAttribute(spots, index).normalize();
    const far = radius * (1 + (fbm(spot.x * 1.7 + seed, spot.y * 1.7, spot.z * 1.7) - 0.5) * much * 2.4);
    spots.setXYZ(index, spot.x * far, spot.y * far, spot.z * far);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Where the big planet's clouds are, as a share from none to thick, for the direction `d` after they have turned by `turn`. The shell
// that shows them and the ground under them ask the same function, so each cloud lies over its own shadow.
export const CLOUD_GLSL = `
  float puffHash(vec3 p) { return fract(sin(dot(p, vec3(269.5, 183.3, 246.1))) * 43758.5453); }
  float puff(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(puffHash(i), puffHash(i + vec3(1, 0, 0)), f.x), mix(puffHash(i + vec3(0, 1, 0)), puffHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(puffHash(i + vec3(0, 0, 1)), puffHash(i + vec3(1, 0, 1)), f.x), mix(puffHash(i + vec3(0, 1, 1)), puffHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float cloudAt(vec3 d, float turn) {
    float c = cos(turn), s = sin(turn);
    d.xz = mat2(c, s, -s, c) * d.xz;
    vec3 p = d * vec3(3.6, 7.5, 3.6);
    float body = puff(p + puff(p * 1.7) * 1.4) * 0.55 + puff(p * 2.9) * 0.27 + puff(p * 7.0) * 0.12 + puff(p * 17.0) * 0.06;
    body += (puff(p * 46.0) - 0.5) * 0.09;            // wisps, so a cloud seen close is no smooth blot
    return smoothstep(0.59, 0.67, body);             // few clouds with ragged edges, so the relief stays seen between them
  }`;

// The ground's material: its own colours at the points, a fine grain, small bumps, the dent of a landing and the paint of the solo
// `dust` lays pale dust on what looks up, `spread` sizes the paint splashes, `clouds` casts the shadow of `CLOUD_GLSL`'s clouds
export function buildGround({roughness = 0.85, grain = 0.22, bump = 0.05, scale = 1.6, strata = 0, dust = 0, spread = 1, clouds = false, rock = false} = {}) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness});
  const uniforms = {dent: {value: new THREE.Vector4(0, 1, 0, 0)}, ring: {value: 0}, now: {value: 0}, splash: {value: Array.from({length: PAINT_SPOTS}, () => new THREE.Vector4(0, 1, 0, 1e9))},
    hue: {value: Array.from({length: PAINT_SPOTS}, () => new THREE.Color())}, turn: {value: 0}};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec4 dent; uniform float ring; varying vec3 vSpot;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float far = length(position);
        float away = acos(clamp(dot(position / far, dent.xyz), -1.0, 1.0)) * far;
        transformed *= 1.0 - dent.w * (exp(-away * away / 1.6) - 0.45 * exp(-(away - ring) * (away - ring) / 0.6)) / far;
        vSpot = position;
        #ifdef USE_INSTANCING
          vSpot += instanceMatrix[3].xyz * 1.7;             // no two copies with the same marks
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float now; uniform vec4 splash[${PAINT_SPOTS}]; uniform vec3 hue[${PAINT_SPOTS}]; varying vec3 vSpot;
        float mark(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float soft(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(mark(i), mark(i + vec3(1, 0, 0)), f.x), mix(mark(i + vec3(0, 1, 0)), mark(i + vec3(1, 1, 0)), f.x), f.y),
                     mix(mix(mark(i + vec3(0, 0, 1)), mark(i + vec3(1, 0, 1)), f.x), mix(mark(i + vec3(0, 1, 1)), mark(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
        float grit(vec3 p) { return soft(p) * 0.6 + soft(p * 3.1) * 0.4; }
        ${clouds ? "uniform float turn;" + CLOUD_GLSL : ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float fade = clamp(1.6 - length(vViewPosition) / 45.0, 0.15, 1.0);
        float rough = grit(vSpot * ${scale.toFixed(2)});
        diffuseColor.rgb *= 1.0 + (rough - 0.5) * ${(grain * 2).toFixed(3)} * fade + (soft(vSpot * 0.35) - 0.5) * 0.22;
        if (${strata.toFixed(2)} > 0.0) diffuseColor.rgb *= 1.0 + (soft(vec3(length(vSpot) * 3.3, 2.0, 7.0)) - 0.5) * ${strata.toFixed(2)};
        if (${dust.toFixed(2)} > 0.0) {
          vec3 upward = (vec4(normalize(vNormal), 0.0) * viewMatrix).xyz;
          float lies = smoothstep(0.35, 0.95, upward.y) * smoothstep(0.38, 0.62, grit(vSpot * 2.4)) * ${dust.toFixed(2)};
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.6, 0.5), lies);
          diffuseColor.rgb *= 1.0 - smoothstep(0.62, 0.8, soft(vSpot * 7.0)) * 0.45 * fade;         // small dents
        }
        ${clouds ? "diffuseColor.rgb *= 1.0 - cloudAt(normalize(vSpot), turn) * 0.42;" : ""}
        ${rock ? `float crack = abs(soft(vSpot * 1.9 + grit(vSpot * 1.3) * 1.6 + grit(vSpot * 5.0) * 0.5) - 0.5);
        diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.0, 0.03, crack)) * 0.3 * smoothstep(0.35, 0.65, soft(vSpot * 0.9)) * fade;
        diffuseColor.rgb *= 1.0 + (grit(vSpot * 6.5) - 0.5) * 0.7 * fade;
        diffuseColor.rgb *= 1.0 - smoothstep(0.66, 0.8, soft(vSpot * 11.0)) * 0.4 * fade;` : ""}
        float wet = 0.0;
        for (int i = 0; i < ${PAINT_SPOTS}; i++) {
          float age = now - splash[i].w;
          if (age < 0.0) continue;
          float grow = 1.0 - exp(-age * 5.0);
          float off = acos(clamp(dot(normalize(vSpot), splash[i].xyz), -1.0, 1.0)) + (soft(vSpot * 0.8 + float(i)) - 0.5) * 0.45 + (soft(vSpot * 2.6) - 0.5) * 0.18;
          float mask = smoothstep(${(0.52 * spread).toFixed(3)} * grow, ${(0.47 * spread).toFixed(3)} * grow, off);
          diffuseColor.rgb = mix(diffuseColor.rgb, hue[i] * (0.8 + rough * 0.4), mask * 0.92);
          wet = max(wet, mask);
        }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, wet);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float tall = grit(vSpot * ${(scale * 1.3).toFixed(2)}) * ${bump.toFixed(3)} * clamp(1.4 - length(vViewPosition) / 30.0, 0.0, 1.0);
          ${rock ? "tall += (grit(vSpot * 5.0) * 0.09 - (1.0 - smoothstep(0.0, 0.06, abs(soft(vSpot * 1.9 + grit(vSpot * 1.3) * 1.6) - 0.5))) * 0.07) * clamp(1.4 - length(vViewPosition) / 30.0, 0.0, 1.0);" : ""}
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(tall) * r1 + dFdy(tall) * r2) + normal * 1e-6);
        }`);
  };
  material.customProgramCacheKey = () => `orbit-ground-${grain}-${bump}-${scale}-${strata}-${dust}-${spread}-${clouds}-${rock}`;
  material.uniforms = uniforms;
  return material;
}

// The ball of ground: `height(dir)` above the radius and `paint(dir, height, colour)`
export function buildGlobe(radius, height, paint, material, detail = 44) {
  const geometry = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute("uv").deleteAttribute("normal"));
  const spots = geometry.attributes.position;
  const colours = new Float32Array(spots.count * 3);
  const spot = V();
  const colour = new THREE.Color();
  for (let index = 0; index < spots.count; index += 1) {
    spot.fromBufferAttribute(spots, index).normalize();
    const high = height(spot);
    paint(spot, high, colour);
    colours.set([colour.r, colour.g, colour.b], index * 3);
    spot.multiplyScalar(radius + high);
    spots.setXYZ(index, spot.x, spot.y, spot.z);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return mesh(geometry, material);
}

// How far a direction is from the circle she rides, in radians
const offRoute = (spot) => Math.abs(Math.asin(clamp(spot.x, -1, 1)));
// The direction at `along` radians round her circle from the top, `aside` radians off it
export const spotAt = (along, aside = 0, into = V()) => into.set(Math.sin(aside), Math.cos(aside) * Math.cos(along), Math.cos(aside) * Math.sin(along));

function buildPlanet(radius, heightAt, groundMesh, kind, dust) {
  const group = new THREE.Group();
  if (groundMesh) group.add(groundMesh);
  const planet = {group, radius, kind, dust: new THREE.Color(dust), things: [], material: groundMesh?.material, surface: (spot) => radius + heightAt(spot), updates: []};
  // Stands a thing on the ground at (along, aside), turned by `turn` round its own up
  planet.place = (object, along, aside, turn = 0, {sink = 0.08, lift = 0, loose = true} = {}) => {
    const out = spotAt(along, aside);
    const rest = out.clone().multiplyScalar(planet.surface(out) - sink + lift);
    object.position.copy(rest);
    object.quaternion.setFromUnitVectors(UP, out).multiply(new THREE.Quaternion().setFromAxisAngle(UP, turn));
    group.add(object);
    if (loose) planet.things.push({object, out, rest, turn: object.quaternion.clone()});
    return object;
  };
  return planet;
}

// Many small things of one shape strewn over the ground, off her circle
function strew(planet, geometry, material, count, random, {near = 0.11, far = 1.5, size = 1, tints = null, sink = 0} = {}) {
  const list = new THREE.InstancedMesh(geometry, material, count);
  const place = new THREE.Object3D();
  const out = V();
  const colour = new THREE.Color();
  for (let number = 0; number < count; number += 1) {
    do {
      out.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
    } while (offRoute(out) < near || offRoute(out) > far);
    place.position.copy(out).multiplyScalar(planet.surface(out) - sink);
    place.quaternion.setFromUnitVectors(UP, out);
    place.rotateY(random() * Math.PI * 2);
    place.scale.setScalar(size * (0.5 + random()));
    place.updateMatrix();
    list.setMatrixAt(number, place.matrix);
    if (tints) list.setColorAt(number, colour.set(tints[Math.floor(random() * tints.length)]));
  }
  list.receiveShadow = true;
  planet.group.add(list);
  return list;
}

function buildTree(random, leafList, trunk) {
  const tree = new THREE.Group();
  const lean = (random() - 0.5) * 0.9;
  tree.add(tube([[0, -0.2, 0], [lean * 0.2, 1, 0.1], [lean * 0.7, 2, -0.1], [lean * 0.8, 2.8, 0]], 0.16, trunk, 14));
  tree.add(tube([[lean * 0.5, 1.6, 0], [lean * 0.5 - 0.7, 2.2, 0.3], [lean * 0.5 - 1, 2.7, 0.4]], 0.07, trunk, 8));
  // A crown of leaf clumps: a soft core in each, and hundreds of single leaves over it
  const leaf = new THREE.CircleGeometry(0.13, 7).scale(0.62, 1, 1);
  const tip = leaf.attributes.position;
  for (let index = 0; index < tip.count; index += 1) tip.setZ(index, tip.getY(index) ** 2 * 1.6);        // each leaf is cupped
  leaf.computeVertexNormals();
  const crowns = [[lean * 0.8, 3.2, 0, 1.0], [lean * 0.8 + 0.7, 2.8, 0.3, 0.62], [lean * 0.5 - 1, 2.9, 0.4, 0.58], [lean * 0.8 - 0.2, 3.7, -0.3, 0.7], [lean * 0.8, 2.9, -0.8, 0.6]];
  const hue = leafList[Math.floor(random() * leafList.length)].color;
  const leaves = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide}), 1100);
  const core = new THREE.MeshStandardMaterial({color: hue.clone().multiplyScalar(0.55), roughness: 0.9});
  const place = new THREE.Object3D();
  const out = V(), tint = new THREE.Color();
  let number = 0;
  for (const [x, y, z, size] of crowns) {
    tree.add(mesh(lump(size * 0.78, random() * 40, 0.16, 5), core, x, y, z));
    for (let one = 0; one < Math.round(size * size * 500) && number < leaves.count; one += 1, number += 1) {
      out.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
      place.position.copy(out).multiplyScalar(size * (0.78 + random() ** 2 * 0.34)).add(V(x, y, z));
      place.quaternion.setFromUnitVectors(V(0, 0, 1), out.add(V(random() - 0.5, random() - 0.2, random() - 0.5)).normalize());
      place.rotateZ(random() * 6.28);
      place.scale.setScalar(0.7 + random() * 0.8);
      place.updateMatrix();
      leaves.setMatrixAt(number, place.matrix);
      leaves.setColorAt(number, tint.copy(hue).offsetHSL((random() - 0.5) * 0.06, 0, (random() - 0.4) * 0.16));
    }
  }
  leaves.count = number;
  leaves.castShadow = leaves.receiveShadow = true;
  tree.add(leaves);
  return tree;
}

// A crooked little house with a gabled roof, lit windows and a chimney
function buildHouse(random) {
  const house = new THREE.Group();
  const plaster = matte(0xf3dcb4, {roughness: 0.9});
  const roof = matte(0xd9533f, {roughness: 0.6});
  const wood = matte(0x6b432e);
  const glass = shine(1.5, 0.95, 0.42);
  const gable = (wide, high) => new THREE.Shape([V(-wide, 0), V(wide, 0), V(wide * 1.07, high * 0.62), V(0.12, high), V(-wide * 1.02, high * 0.66)].map((spot) => new THREE.Vector2(spot.x, spot.y)));
  // Walls with soft, hand-laid corners
  house.add(mesh(new THREE.ExtrudeGeometry(gable(1.2, 2.62), {depth: 1.8, curveSegments: 8, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.13, bevelSegments: 5}).translate(0, 0, -0.9), plaster));
  // The roof is single round-ended tiles, row over row, no two quite alike
  const tile = new THREE.CylinderGeometry(0.155, 0.155, 0.05, 16, 1).scale(1.45, 1, 0.9);
  const tiles = new THREE.InstancedMesh(tile, matte(0xffffff, {roughness: 0.55}), 200);
  const place = new THREE.Object3D();
  const tint = new THREE.Color();
  let number = 0;
  for (const [from, to] of [[[-1.62, 1.58], [0.14, 2.86]], [[1.7, 1.48], [0.1, 2.86]]]) {
    const turn = Math.atan2(to[1] - from[1], to[0] - from[0]);
    for (let row = 0; row < 8; row += 1) for (let column = 0; column < 11; column += 1, number += 1) {
      const share = (row + 0.4) / 8;
      place.position.set(mix(from[0], to[0], share), mix(from[1], to[1], share) + 0.07 + row * 0.002, -1.18 + column * 0.232 + (row % 2) * 0.116);
      place.rotation.set(0, 0, turn > Math.PI / 2 ? turn - Math.PI + 0.16 : turn - 0.16);
      place.rotateY((random() - 0.5) * 0.12);
      place.updateMatrix();
      tiles.setMatrixAt(number, place.matrix);
      tiles.setColorAt(number, tint.copy(roof.color).offsetHSL((random() - 0.5) * 0.04, 0, (random() - 0.5) * 0.14));
    }
  }
  tiles.count = number;
  tiles.castShadow = tiles.receiveShadow = true;
  house.add(tiles, mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.55, 12).rotateX(Math.PI / 2), roof, 0.12, 2.94, 0.02));
  const chimney = mesh(box(0.36, 1.1, 0.36), matte(0x9b5a48), 0.75, 2.65, -0.4);
  chimney.rotation.z = -0.12;
  house.add(chimney, mesh(box(0.5, 1.02, 0.1, 0.04), wood, -0.35, 0.55, 1.05), mesh(new THREE.SphereGeometry(0.05, 10, 8), matte(0xe2b44a, {metalness: 0.8, roughness: 0.3}), -0.2, 0.55, 1.12),
            mesh(box(0.9, 0.12, 0.45), wood, -0.35, 0.05, 1.25));
  for (const [x, y] of [[0.62, 0.85], [-0.45, 1.75], [0.5, 1.7]]) {
    house.add(mesh(box(0.56, 0.6, 0.06, 0.02), wood, x, y, 1.04), mesh(box(0.44, 0.48, 0.06, 0.01), glass, x, y, 1.055), mesh(box(0.04, 0.5, 0.07, 0.01), wood, x, y, 1.065),
              mesh(box(0.66, 0.07, 0.14, 0.02), wood, x, y - 0.33, 1.1));
  }
  house.rotation.order = "YXZ";
  return house;
}

// Two leaning poles, a sagging line and clothes that fly in the wind
function buildWashing(random, planet) {
  const line = new THREE.Group();
  const wood = matte(0x7a5238);
  line.add(tube([[-2.2, -0.2, 0], [-2.35, 2.1, 0]], 0.07, wood), tube([[2.2, -0.2, 0], [2.4, 2.0, 0]], 0.07, wood), tube([[-2.33, 2.02, 0], [0, 1.66, 0], [2.37, 1.94, 0]], 0.015, matte(0xece4d4), 30));
  const colours = [0xf4f0e6, 0xff6a50, 0x39b5c4, 0xffc247, 0xf4f0e6];
  colours.forEach((colour, number) => {
    const x = -1.65 + number * 0.82;
    const shirt = number % 2 === 0;
    const shape = shirt ? new THREE.Shape([[-0.18, 0], [0.18, 0], [0.38, -0.2], [0.27, -0.32], [0.19, -0.23], [0.2, -0.72], [-0.2, -0.72], [-0.19, -0.23], [-0.27, -0.32], [-0.38, -0.2]].map(([a, b]) => new THREE.Vector2(a, b)))
      : new THREE.Shape([[-0.27, 0], [0.27, 0], [0.25, -0.9], [-0.29, -0.86]].map(([a, b]) => new THREE.Vector2(a, b)));
    const cloth = mesh(new THREE.ShapeGeometry(shape), matte(colour, {side: THREE.DoubleSide, roughness: 0.95}), x, 1.72 + (Math.abs(x) / 2.3) ** 2 * 0.3);
    line.add(cloth);
    planet.updates.push(({t, beat}) => { cloth.rotation.x = 0.28 + Math.sin(t * 3.1 + number * 1.7) * 0.22 + beat * 0.45; });
  });
  return line;
}

function buildGrass(random) {
  const radius = 12;
  const height = (spot) => (fbm(spot.x * 2.3, spot.y * 2.3, spot.z * 2.3) - 0.5) * 1.6 * smooth(0.05, 0.3, offRoute(spot));
  const paint = (spot, high, colour) => {
    const patch = fbm(spot.x * 4 + 9, spot.y * 4, spot.z * 4);
    colour.set(0x4f9a34).lerp(new THREE.Color(0x9cc23f), smooth(0.4, 0.62, patch)).lerp(new THREE.Color(0x2f7a48), smooth(0.55, 0.3, patch) * 0.7);
    const path = smooth(0.09, 0.05, offRoute(spot) + (noise(spot.x * 12, spot.y * 12, spot.z * 12) - 0.5) * 0.04);
    colour.lerp(new THREE.Color(0xc79a62), path);
  };
  const planet = buildPlanet(radius, height, buildGlobe(radius, height, paint, buildGround({grain: 0.3, bump: 0.09, scale: 2.6})), "grass", 0x8fd04a);
  const trunk = matte(0x6f4a32);
  const leaves = [matte(0x3f8f3c), matte(0x6cab34), matte(0x2f7d52), matte(0xe58a3a)];
  const house = buildHouse(random);
  planet.place(house, 0.34, -0.36, 1.1, {sink: 0.15});
  house.rotateZ(0.07);
  planet.place(buildWashing(random, planet), -0.12, 0.34, -1.35);
  for (const [along, aside] of [[0.75, 0.3], [-0.55, -0.34], [1.15, -0.45], [-1.2, 0.4], [1.9, 0.35], [-2.2, -0.3], [2.7, -0.5], [0.05, -0.75], [0.5, 0.85]]) planet.place(buildTree(random, leaves, trunk), along, aside, random() * 6);
  for (let number = 0; number < 16; number += 1) {
    const post = new THREE.Group();
    post.add(mesh(box(0.09, 0.75, 0.09, 0.02), trunk, 0, 0.35, 0), mesh(box(0.06, 0.1, 0.62, 0.02), trunk, 0, 0.52, 0.3), mesh(box(0.06, 0.08, 0.62, 0.02), trunk, 0, 0.28, 0.3));
    planet.place(post, -0.45 + number * 0.052, -0.16, 0);
  }
  const blade = new THREE.ConeGeometry(0.035, 0.34, 3).translate(0, 0.14, 0);
  strew(planet, blade, matte(0xffffff), 5200, random, {near: 0.075, size: 1, tints: [0x5aa83a, 0x86c043, 0x3d8a3a, 0xb6cf52]});
  strew(planet, new THREE.IcosahedronGeometry(0.075, 0).translate(0, 0.2, 0), matte(0xffffff, {roughness: 0.6}), 700, random, {near: 0.085, tints: [0xffffff, 0xffd23f, 0xff6f91, 0xff8a4c]});
  strew(planet, lump(0.24, 3, 0.5, 1), matte(0x9a8d80), 60, random, {near: 0.12});
  return planet;
}

function buildBowls(random) {
  const radius = 11;
  const bowls = [[0.62, 0.36, 3.4], [-0.5, -0.38, 3.1], [1.55, -0.34, 2.8], [-1.55, 0.36, 2.8], [2.7, 0.3, 3], [0.1, -0.8, 2.6]].map(([along, aside, wide]) => ({spot: spotAt(along, aside), wide, along, aside}));
  const height = (spot) => bowls.reduce((sum, bowl) => {
    const away = spot.distanceTo(bowl.spot) * radius;
    return sum - (away < bowl.wide ? (1 - (away / bowl.wide) ** 2) * 1.25 : 0);
  }, 0);
  const paint = (spot, high, colour) => {
    colour.set(0xaaa196).lerp(new THREE.Color(0x8d8791), fbm(spot.x * 3, spot.y * 3, spot.z * 3));
    if (high < -0.12) colour.lerp(new THREE.Color(0x5f8f9c), 0.65);
    for (const [hue, seed] of [[0xe8604a, 3], [0x2fb3b0, 17], [0xf2b63f, 31]]) if (fbm(spot.x * 3.2 + seed, spot.y * 3.2, spot.z * 3.2) > 0.66) colour.lerp(new THREE.Color(hue), 0.8);
    if (Math.abs(offRoute(spot) - 0.11) < 0.008) colour.set(0xf2ead8);
  };
  const planet = buildPlanet(radius, height, buildGlobe(radius, height, paint, buildGround({roughness: 0.6, grain: 0.14, bump: 0.02, scale: 3}), 52), "bowls", 0xd8cfc0);
  const steel = matte(0xd3d8e2, {metalness: 0.9, roughness: 0.28});
  for (const bowl of bowls) {
    const coping = mesh(new THREE.TorusGeometry(bowl.wide, 0.09, 10, 70).rotateX(Math.PI / 2), steel);
    const out = bowl.spot;
    const inward = Math.sqrt(Math.max(0, radius * radius - bowl.wide * bowl.wide));
    coping.position.copy(out).multiplyScalar(inward + 0.03);
    coping.quaternion.setFromUnitVectors(UP, out);
    planet.group.add(coping);
    planet.things.push({object: coping, out, rest: coping.position.clone(), turn: coping.quaternion.clone()});
  }
  const paintList = [matte(0xe8604a), matte(0x2fb3b0), matte(0xf2b63f), matte(0x4d5a8a)];
  for (const [along, aside, turn] of [[0.15, 0.3, 0.4], [-1.0, -0.28, 2.6], [1.1, 0.33, -0.6], [2.1, -0.3, 1.2], [-2.3, -0.4, 0]]) {
    const ramp = new THREE.Group();
    const side = new THREE.Shape();
    side.moveTo(-1, 0);
    side.quadraticCurveTo(0.5, 0.05, 1, 1.3);
    side.lineTo(1.25, 1.3);
    side.lineTo(1.25, 0);
    ramp.add(mesh(new THREE.ExtrudeGeometry(side, {depth: 1.8, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04}).translate(0, 0, -0.9), paintList[Math.floor(random() * 4)]),
             mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 10).rotateX(Math.PI / 2), steel, 1.02, 1.32, 0));
    planet.place(ramp, along, aside, turn);
  }
  for (const [along, aside] of [[-0.15, -0.3], [0.9, -0.55], [-0.85, 0.3], [1.7, 0.45], [-1.9, -0.5]]) {
    const lamp = new THREE.Group();
    lamp.add(tube([[0, 0, 0], [0, 2.4, 0], [0.25, 3, 0], [0.8, 3.05, 0]], 0.07, matte(0x3c4260, {metalness: 0.6})), mesh(box(0.5, 0.14, 0.26), matte(0x3c4260), 0.85, 3.02), mesh(box(0.38, 0.05, 0.18), shine(2, 1.5, 0.8), 0.85, 2.93));
    planet.place(lamp, along, aside, random() * 6);
  }
  strew(planet, new THREE.ConeGeometry(0.16, 0.45, 12).translate(0, 0.2, 0), matte(0xff6a2a), 46, random, {near: 0.12, far: 0.6, size: 0.9});
  strew(planet, box(0.9, 0.32, 0.4), matte(0xffffff), 60, random, {near: 0.3, tints: [0x6a6f8c, 0xc9bfae, 0xe8604a]});
  return planet;
}

function buildDesert(random) {
  const radius = 12.5;
  const height = (spot) => ((Math.sin((spot.z + spot.x * 0.6) * 17 + fbm(spot.x * 3, spot.y * 3, spot.z * 3) * 7) * 0.22 + (fbm(spot.x * 2, spot.y * 2, spot.z * 2) - 0.5) * 1.7)) * smooth(0.08, 0.35, offRoute(spot));
  const paint = (spot, high, colour) => {
    colour.set(0xd98a45).lerp(new THREE.Color(0xf0c073), smooth(-0.4, 0.55, high)).lerp(new THREE.Color(0xb05a38), smooth(0.5, 0.72, fbm(spot.x * 2.4 + 5, spot.y * 2.4, spot.z * 2.4)));
    if (offRoute(spot) < 0.1) colour.set(0x3f3b45);
    if (offRoute(spot) < 0.0075 && Math.sin(Math.atan2(spot.z, spot.y) * 34) > 0.2) colour.set(0xf2d35a);
    if (Math.abs(offRoute(spot) - 0.086) < 0.006) colour.set(0xe8e0cf);
  };
  const planet = buildPlanet(radius, height, buildGlobe(radius, height, paint, buildGround({grain: 0.2, bump: 0.05, scale: 3.4})), "desert", 0xf0b060);
  const white = matte(0xf1e8da, {roughness: 0.5});
  const red = matte(0xd4483a, {roughness: 0.45});
  const steel = matte(0xc6ccd8, {metalness: 0.85, roughness: 0.3});
  const station = new THREE.Group();
  station.add(mesh(box(4.6, 0.3, 3, 0.12), white, 0, 3, 0), mesh(box(4.7, 0.12, 3.1, 0.05), red, 0, 2.92, 0), mesh(box(4.3, 0.06, 2.7), shine(1.3, 1.15, 0.85), 0, 2.84, 0));
  for (const x of [-1.7, 1.7]) station.add(tube([[x, 0, 0], [x, 2.9, 0]], 0.13, steel), mesh(box(0.55, 1.25, 0.42, 0.12), red, x * 0.65, 0.66, 0), mesh(box(0.38, 0.34, 0.45, 0.04), shine(0.6, 1.5, 1.5), x * 0.65, 0.95, 0),
                                          mesh(new THREE.SphereGeometry(0.2, 18, 14), shine(1.7, 1.4, 0.8), x * 0.65, 1.5, 0), tube([[x * 0.65 + 0.28, 1, 0], [x * 0.65 + 0.55, 0.45, 0.1], [x * 0.65 + 0.3, 0.75, 0.3]], 0.04, matte(0x23222a)));
  station.add(mesh(box(3, 1.9, 1.6, 0.1), matte(0xe7c9a0), 0, 0.95, -2.6), mesh(box(3.3, 0.22, 1.9, 0.08), matte(0x35798a), 0, 2.0, -2.6), mesh(box(1.5, 0.85, 0.08), shine(1.3, 0.9, 0.45), -0.45, 1.05, -1.78), mesh(box(0.6, 1.4, 0.08), matte(0x35798a), 0.85, 0.7, -1.78));
  planet.place(station, 0.3, -0.42, 1.4, {sink: 0.15});
  const sign = new THREE.Group();
  sign.add(tube([[0, 0, 0], [0.15, 5, 0]], 0.14, steel), mesh(new THREE.CylinderGeometry(1, 1, 0.24, 40).rotateX(Math.PI / 2), red, 0.15, 5.6), mesh(new THREE.TorusGeometry(0.82, 0.07, 10, 40), shine(2, 1.6, 0.9), 0.15, 5.6, 0.14),
           mesh(new THREE.SphereGeometry(0.36, 20, 14).scale(1, 1.35, 0.4), shine(0.5, 1.7, 1.8), 0.15, 5.55, 0.14));
  planet.place(sign, -0.18, 0.3, 1.7);
  const car = new THREE.Group();
  const paintwork = new THREE.MeshPhysicalMaterial({color: 0x2fa6a8, roughness: 0.3, clearcoat: 1});
  car.add(mesh(box(2.5, 0.55, 1.25, 0.26), paintwork, 0, 0.62, 0), mesh(box(1.25, 0.55, 1.12, 0.26), paintwork, -0.2, 1.08, 0), mesh(box(1.05, 0.34, 1.15, 0.12), matte(0x223048, {metalness: 0.7, roughness: 0.15}), -0.2, 1.14, 0),
          mesh(box(0.12, 0.2, 1.3, 0.05), steel, 1.27, 0.52, 0), mesh(box(0.12, 0.2, 1.3, 0.05), steel, -1.27, 0.52, 0), mesh(box(0.06, 0.16, 0.26), shine(2, 1.7, 1), 1.29, 0.72, 0.4), mesh(box(0.06, 0.16, 0.26), shine(2, 1.7, 1), 1.29, 0.72, -0.4));
  for (const x of [-0.82, 0.82]) for (const z of [-0.6, 0.6]) car.add(mesh(new THREE.TorusGeometry(0.29, 0.13, 12, 26), matte(0x1d1c24), x, 0.38, z), mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 18).rotateX(Math.PI / 2), steel, x, 0.38, z));
  planet.place(car, -0.45, -0.24, 1.9);
  const green = matte(0x3f8a62);
  for (const [along, aside] of [[0.85, 0.28], [-0.8, 0.4], [1.3, -0.3], [-1.3, -0.45], [2.1, 0.4], [0.05, 0.7], [-2.4, 0.3]]) {
    const cactus = new THREE.Group();
    const tall = 1.8 + random() * 1.6;
    cactus.add(mesh(new THREE.CapsuleGeometry(0.28, tall, 8, 18), green, 0, tall / 2, 0), tube([[0.2, tall * 0.45, 0], [0.75, tall * 0.5, 0], [0.78, tall * 0.86, 0]], 0.17, green, 16),
               mesh(new THREE.SphereGeometry(0.17, 12, 10), green, 0.78, tall * 0.86, 0), mesh(new THREE.SphereGeometry(0.12, 10, 8), matte(0xff6f91), 0, tall + 0.29, 0));
    planet.place(cactus, along, aside, random() * 6);
  }
  strew(planet, lump(0.4, 8, 0.55, 1), matte(0xb5694a), 140, random, {near: 0.14});
  strew(planet, new THREE.ConeGeometry(0.04, 0.3, 3).translate(0, 0.12, 0), matte(0xc9a14e), 900, random, {near: 0.11});
  return planet;
}

// A round drop of glassy water: the background shows through its middle, its rim mirrors the sky
export function buildWater(radius) {
  const uniforms = {t: {value: 0}, wobble: {value: 0.12}, sun: {value: V(0.55, 0.52, -0.42).normalize()}, opaque: {value: 0}};
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms,
    vertexShader: `uniform float t, wobble; varying vec3 vNormal_, vView, vSpot, vOut;
      void main() {
        vec3 out_ = normalize(position);
        float wave = sin(out_.x * 5.0 + t * 2.1) * sin(out_.y * 6.0 - t * 1.7) + 0.6 * sin(out_.z * 9.0 + t * 3.2) * sin(out_.x * 8.0 - t * 2.4);
        vec3 place = position * (1.0 + wave * wobble * 0.14);
        vec3 slope = vec3(cos(out_.x * 5.0 + t * 2.1) * sin(out_.y * 6.0 - t * 1.7), sin(out_.x * 5.0 + t * 2.1) * cos(out_.y * 6.0 - t * 1.7), 0.7 * cos(out_.z * 9.0 + t * 3.2));
        vNormal_ = normalize(mat3(modelMatrix) * (out_ - slope * wobble * 0.6));
        vSpot = out_;
        vec4 world = modelMatrix * vec4(place, 1.0);
        vView = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float t, opaque; uniform vec3 sun; varying vec3 vNormal_, vView, vSpot, vOut;
      void main() {
        vec3 n = normalize(vNormal_), v = normalize(vView);
        float facing = abs(dot(n, v));
        float rim = pow(1.0 - clamp(facing, 0.0, 1.0), 2.2);
        vec3 back = reflect(-v, n);
        vec3 mirrored = mix(vec3(0.95, 0.6, 0.5), vec3(0.1, 0.5, 0.75), smoothstep(-0.3, 0.45, back.y));
        float glint = pow(max(dot(back, sun), 0.0), 140.0) * 3.0 + pow(max(dot(back, normalize(vec3(-0.6, 0.3, 0.5))), 0.0), 40.0) * 0.6;
        float caustic = pow(max(0.0, 1.0 - abs(sin(vSpot.x * 9.0 + sin(vSpot.z * 7.0 + t) * 2.0) + sin(vSpot.y * 8.0 + sin(vSpot.x * 6.0 - t * 1.3) * 2.0))), 5.0);
        vec3 colour = mix(vec3(0.02, 0.33, 0.47), mirrored, rim) + vec3(0.35, 0.9, 0.85) * caustic * 0.22 + vec3(1.0, 0.92, 0.8) * glint;
        gl_FragColor = vec4(colour, clamp(0.3 + rim * 0.65 + glint + caustic * 0.12 + opaque, 0.0, 1.0));
      }`});
  const water = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), material);
  water.renderOrder = 3;
  water.uniforms = uniforms;
  return water;
}

function buildSeaPlanet(random) {
  const radius = 10;
  const planet = buildPlanet(radius, () => 0, null, "sea", 0x9fe8ff);
  const sand = buildGround({grain: 0.25, bump: 0.06, scale: 2});
  planet.material = sand;
  const core = buildGlobe(radius * 0.42, (spot) => (fbm(spot.x * 3, spot.y * 3, spot.z * 3) - 0.5) * 1.8, (spot, high, colour) => colour.set(0xe8c79a).lerp(new THREE.Color(0x3f9a8a), smooth(0, 0.5, high)), sand, 20);
  planet.group.add(core);
  const corals = [matte(0xff6f61, {emissive: 0x55150f}), matte(0xffb347, {emissive: 0x4a2a05}), matte(0xb46ad8, {emissive: 0x2a0d40})];
  for (let number = 0; number < 70; number += 1) {
    const out = V(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const branch = tube([[0, 0, 0], [random() * 0.5 - 0.25, 0.6, random() * 0.5 - 0.25], [random() - 0.5, 1 + random(), random() - 0.5]], 0.09, corals[number % 3], 8);
    branch.position.copy(out).multiplyScalar(radius * 0.42);
    branch.quaternion.setFromUnitVectors(UP, out);
    planet.group.add(branch);
  }
  const water = buildWater(radius);
  planet.group.add(water);
  planet.water = water;
  // A school of glass fish that swim round inside, each on a ring of its own
  const body = new THREE.SphereGeometry(0.3, 16, 12).scale(0.42, 0.72, 1.5);
  const tail = new THREE.ConeGeometry(0.28, 0.4, 3).scale(0.16, 1, 1).rotateX(Math.PI / 2).translate(0, 0, -0.6);
  const glass = new THREE.MeshPhysicalMaterial({color: 0xbff4ff, roughness: 0.1, metalness: 0.4, clearcoat: 1, emissive: 0x1d6f8a, emissiveIntensity: 0.8});
  const fishList = [body, tail].map((geometry) => {
    const list = new THREE.InstancedMesh(geometry, glass, 90);
    list.frustumCulled = false;
    planet.group.add(list);
    return list;
  });
  const rings = Array.from({length: 90}, (_, number) => ({far: radius * (0.62 + random() * 0.27), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler((number % 3) * 0.5 - 0.5 + random() * 0.2, random() * 0.3, (number % 2) * 0.7 - 0.3)),
    start: (number % 3) * 2.1 + random() * 0.9, speed: 0.34 + (number % 3) * 0.08}));
  const place = new THREE.Object3D();
  planet.updates.push(({t, beatWay}) => {
    water.uniforms.t.value = t;
    rings.forEach((ring, number) => {
      const angle = ring.start + beatWay * ring.speed * 0.3;
      place.position.set(Math.cos(angle) * ring.far, Math.sin(angle * 3 + number) * 0.7, Math.sin(angle) * ring.far).applyQuaternion(ring.turn);
      place.quaternion.copy(ring.turn).multiply(new THREE.Quaternion().setFromAxisAngle(UP, -angle + Math.sin(t * 9 + number) * 0.14));
      place.scale.setScalar(0.9 + (number % 5) * 0.12);
      place.updateMatrix();
      for (const list of fishList) list.setMatrixAt(number, place.matrix);
    });
    for (const list of fishList) list.instanceMatrix.needsUpdate = true;
  });
  return planet;
}

function buildFir(random, green, snow) {
  const fir = new THREE.Group();
  const tall = 2.4 + random() * 1.8;
  fir.add(mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.7, 10), matte(0x5a3d30), 0, 0.3, 0));
  for (let floor = 0; floor < 5; floor += 1) {
    const share = floor / 5;
    const wide = (1 - share * 0.75) * tall * 0.33;
    const cone = new THREE.ConeGeometry(wide, tall * 0.3, 18, 3, true);
    const spots = cone.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const out = 1 + (noise(spots.getX(index) * 6 + floor, spots.getY(index) * 6, spots.getZ(index) * 6) - 0.5) * 0.55;
      spots.setXYZ(index, spots.getX(index) * out, spots.getY(index) + (out - 1) * 0.3, spots.getZ(index) * out);
    }
    cone.computeVertexNormals();
    const high = 0.75 + share * tall * 0.82;
    fir.add(mesh(cone, green, 0, high, 0), mesh(new THREE.ConeGeometry(wide * 0.62, tall * 0.15, 18, 1, true), snow, 0, high + tall * 0.085, 0));
  }
  return fir;
}

function buildSnow(random) {
  const radius = 10;
  const height = (spot) => (fbm(spot.x * 2.6, spot.y * 2.6, spot.z * 2.6) - 0.5) * 1.5 * smooth(0.06, 0.3, offRoute(spot));
  const paint = (spot, high, colour) => {
    colour.set(0xb9cbe8).lerp(new THREE.Color(0xf2f4f8), smooth(-0.3, 0.3, high));
    if (offRoute(spot) < 0.08) colour.lerp(new THREE.Color(0x8fc3dc), smooth(0.08, 0.04, offRoute(spot)));
  };
  const planet = buildPlanet(radius, height, buildGlobe(radius, height, paint, buildGround({roughness: 0.55, grain: 0.08, bump: 0.05, scale: 2.2})), "snow", 0xffffff);
  const green = matte(0x1f5f55, {side: THREE.DoubleSide});
  const snow = matte(0xf4f7ff, {side: THREE.DoubleSide, roughness: 0.6});
  for (const [along, aside] of [[0.28, 0.27], [0.5, 0.45], [-0.3, -0.26], [-0.55, -0.48], [-0.2, 0.5], [0.95, -0.3], [1.1, 0.35], [-1.1, 0.3], [-1.4, -0.32], [1.8, -0.42], [2.3, 0.3], [-2.2, 0.45], [0.05, -0.62], [2.9, -0.3], [0.7, -0.8]]) {
    planet.place(buildFir(random, green, snow), along, aside, random() * 6);
  }
  const cabin = buildHouse(random);
  cabin.scale.setScalar(0.8);
  planet.place(cabin, 0.68, -0.42, 1.3, {sink: 0.2});
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius + 8.5, 64, 40), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 n, v; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `varying vec3 n, v; void main() { float face = abs(dot(normalize(n), normalize(v))); float rim = pow(clamp(1.0 - face, 0.0, 1.0), 4.0);
      vec3 mirrored = normalize(reflect(-normalize(v), normalize(n)));
      float glint = pow(max(dot(mirrored, normalize(vec3(0.4, 0.75, 0.5))), 0.0), 60.0);
      gl_FragColor = vec4(mix(vec3(0.6, 0.85, 1.0), vec3(1.0, 0.8, 0.75), rim) + glint, rim * 0.45 + glint * 0.5); }`}));
  globe.renderOrder = 4;
  planet.group.add(globe);
  planet.globe = globe;
  const flakes = strew(planet, new THREE.IcosahedronGeometry(0.05, 0), shine(1.2, 1.25, 1.35), 900, random, {near: 0, far: 1.6});
  const starts = Array.from({length: flakes.count}, () => ({spot: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), high: random(), speed: 0.04 + random() * 0.05}));
  const matrix = new THREE.Matrix4();
  planet.updates.push(({t, beat}) => {
    starts.forEach(({spot, high, speed}, number) => {
      const far = radius + 0.8 + ((((high - t * speed) % 1) + 1) % 1) * 7 + beat * 0.3;
      flakes.setMatrixAt(number, matrix.makeTranslation(spot.x * far + Math.sin(t + number) * 0.15, spot.y * far, spot.z * far));
    });
    flakes.instanceMatrix.needsUpdate = true;
  });
  return planet;
}

function buildFair(random) {
  const radius = 12;
  const height = (spot) => (fbm(spot.x * 2, spot.y * 2, spot.z * 2) - 0.5) * 0.9 * smooth(0.08, 0.35, offRoute(spot));
  const paint = (spot, high, colour) => {
    const slice = Math.floor((Math.atan2(spot.z, spot.y) + Math.PI) * 7 + noise(spot.x * 3, spot.y * 3, spot.z * 3)) % 2;
    colour.set(0x6a4a8c).lerp(new THREE.Color(0x89619e), slice);
    if (offRoute(spot) > 0.7) colour.set(0x3f7f6a).lerp(new THREE.Color(0x68a05a), fbm(spot.x * 4, spot.y * 4, spot.z * 4));
    if (offRoute(spot) < 0.11) colour.set(0xd98f62).lerp(new THREE.Color(0xc2714f), slice);
  };
  const planet = buildPlanet(radius, height, buildGlobe(radius, height, paint, buildGround({grain: 0.2, bump: 0.04, scale: 3})), "fair", 0xffc06a);
  const white = matte(0xf4ece0, {roughness: 0.5});
  const steel = matte(0xd8dde8, {metalness: 0.8, roughness: 0.3});
  const hues = [0xe8503f, 0xf5b53c, 0x2fb3b0, 0xd96aa8, 0x5a6fd8];
  const wheel = new THREE.Group();
  const turning = new THREE.Group();
  turning.position.y = 5.2;
  for (const z of [-0.45, 0.45]) {
    turning.add(mesh(new THREE.TorusGeometry(4.2, 0.09, 8, 90), steel, 0, 0, z), mesh(new THREE.TorusGeometry(2.4, 0.06, 8, 60), steel, 0, 0, z));
    for (let number = 0; number < 14; number += 1) turning.add(tube([[0, 0, z], [Math.cos((number / 14) * Math.PI * 2) * 4.2, Math.sin((number / 14) * Math.PI * 2) * 4.2, z]], 0.04, steel, 2));
    wheel.add(tube([[-2.2, 0, z * 3], [0, 5.2, z * 1.5]], 0.14, white), tube([[2.2, 0, z * 3], [0, 5.2, z * 1.5]], 0.14, white));
  }
  const cabins = Array.from({length: 14}, (_, number) => {
    const cabin = new THREE.Group();
    cabin.add(mesh(box(0.66, 0.5, 0.7, 0.2), matte(hues[number % 5], {roughness: 0.4}), 0, -0.45, 0), mesh(new THREE.ConeGeometry(0.5, 0.26, 14), white, 0, -0.06, 0), mesh(box(0.4, 0.14, 0.72, 0.04), shine(1.6, 1.2, 0.6), 0, -0.36, 0));
    turning.add(cabin);
    return cabin;
  });
  for (let number = 0; number < 42; number += 1) turning.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), shine(2, 1.5, 0.7), Math.cos((number / 42) * Math.PI * 2) * 4.35, Math.sin((number / 42) * Math.PI * 2) * 4.35, 0.5));
  wheel.add(turning);
  planet.updates.push(({beatWay}) => {
    turning.rotation.z = beatWay * 0.11;
    cabins.forEach((cabin, number) => {
      const angle = (number / 14) * Math.PI * 2;
      cabin.position.set(Math.cos(angle) * 4.2, Math.sin(angle) * 4.2, 0);
      cabin.rotation.z = -turning.rotation.z;
    });
  });
  planet.place(wheel, 0.4, -0.5, 1.45, {sink: 0.15});
  const carousel = new THREE.Group();
  const rides = new THREE.Group();
  carousel.add(mesh(new THREE.CylinderGeometry(2, 2.15, 0.34, 40), matte(0x2fb3b0), 0, 0.17, 0), tube([[0, 0, 0], [0, 3, 0]], 0.16, white), rides);
  for (let number = 0; number < 16; number += 1) {
    carousel.add(mesh(new THREE.ConeGeometry(2.3, 1, 2, 1, true, (number / 16) * Math.PI * 2, Math.PI / 8), matte(number % 2 ? 0xe8503f : 0xf4ece0, {side: THREE.DoubleSide}), 0, 3.45, 0),
                 mesh(new THREE.SphereGeometry(0.09, 8, 6), shine(2, 1.4, 0.6), Math.cos((number / 16) * Math.PI * 2) * 2.2, 2.93, Math.sin((number / 16) * Math.PI * 2) * 2.2));
  }
  for (let number = 0; number < 8; number += 1) {
    const seat = new THREE.Group();
    seat.add(tube([[0, 0.4, 0], [0, 2.9, 0]], 0.03, steel, 2), mesh(new THREE.SphereGeometry(0.28, 18, 14).scale(0.6, 0.85, 1.4), matte(hues[number % 5], {roughness: 0.35}), 0, 1.1, 0),
             mesh(new THREE.SphereGeometry(0.17, 14, 10).scale(0.8, 1, 1.1), white, 0, 1.45, 0.36));
    const angle = (number / 8) * Math.PI * 2;
    seat.position.set(Math.cos(angle) * 1.5, 0, Math.sin(angle) * 1.5);
    seat.rotation.y = -angle;
    rides.add(seat);
    planet.updates.push(({beatWay}) => { seat.position.y = Math.abs(Math.sin(beatWay * Math.PI * 0.5 + number)) * 0.4; });
  }
  planet.updates.push(({beatWay}) => { rides.rotation.y = beatWay * 0.22; });
  planet.place(carousel, -0.16, 0.42, 0, {sink: 0.1});
  for (const [along, aside, colour] of [[-0.55, -0.28, 0xe8503f], [0.95, 0.3, 0x2fb3b0], [-1.05, 0.34, 0xf5b53c], [1.5, -0.32, 0xd96aa8], [-1.8, -0.4, 0x5a6fd8], [2.4, 0.36, 0xe8503f]]) {
    const tent = new THREE.Group();
    for (let number = 0; number < 12; number += 1) {
      const paintwork = matte(number % 2 ? colour : 0xf4ece0, {side: THREE.DoubleSide});
      tent.add(mesh(new THREE.CylinderGeometry(1.05, 1.1, 1, 2, 1, true, (number / 12) * Math.PI * 2, Math.PI / 6), paintwork, 0, 0.5, 0), mesh(new THREE.ConeGeometry(1.25, 1.2, 2, 1, true, (number / 12) * Math.PI * 2, Math.PI / 6), paintwork, 0, 1.6, 0));
    }
    tent.add(mesh(new THREE.SphereGeometry(0.11, 10, 8), shine(2, 1.5, 0.7), 0, 2.28, 0));
    planet.place(tent, along, aside, random() * 6);
  }
  for (const aside of [-0.17, 0.17]) for (let number = 0; number < 9; number += 1) {
    const pole = new THREE.Group();
    pole.add(tube([[0, 0, 0], [0, 2.3, 0]], 0.04, steel, 2), tube([[0, 2.25, 0], [0, 1.9, 0.9], [0, 2.25, 1.85]], 0.012, matte(0x2a2638), 14));
    for (let bulb = 1; bulb < 6; bulb += 1) pole.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(hues[(number + bulb) % 5]).multiplyScalar(2.4)}), 0, 2.2 - Math.sin((bulb / 6) * Math.PI) * 0.36, (bulb / 6) * 1.85));
    planet.place(pole, -0.7 + number * 0.155, aside, 0);
  }
  strew(planet, new THREE.SphereGeometry(0.2, 12, 10).scale(1, 1.2, 1).translate(0, 1.5, 0), matte(0xffffff, {roughness: 0.3}), 60, random, {near: 0.25, far: 0.9, tints: hues});
  strew(planet, new THREE.CylinderGeometry(0.006, 0.006, 1.3, 4).translate(0, 0.65, 0), matte(0xf4ece0), 0, random);
  strew(planet, lump(0.4, 12, 0.35, 1), matte(0x3f8a58), 130, random, {near: 0.45});
  return planet;
}

// An amplifier: a rounded cabinet with cones that pump on the bass
function buildCabinet(wide, high, hue, planet, random) {
  const cabinet = new THREE.Group();
  const skin = matte(hue, {roughness: 0.55});
  const dark = matte(0x14141c, {roughness: 0.85});
  const metal = matte(0xd9b26a, {metalness: 0.9, roughness: 0.3});
  const deep = 0.9;
  cabinet.add(mesh(box(wide, high, deep, 0.11), skin, 0, high / 2, 0), mesh(box(wide - 0.18, high - 0.18, 0.05, 0.02), dark, 0, high / 2, deep / 2));
  for (const x of [-1, 1]) for (const y of [0.06, high - 0.06]) cabinet.add(mesh(box(0.2, 0.2, 0.2, 0.05), metal, x * (wide / 2 - 0.06), y, deep / 2 - 0.07));
  const across = wide > 1.8 ? 2 : 1;
  const size = Math.min((wide - 0.4) / across, high - 0.4) * 0.5;
  for (let number = 0; number < across; number += 1) {
    const speaker = new THREE.Group();
    const cone = new THREE.LatheGeometry([[0.001, 0.02], [0.3, 0.02], [0.34, 0.07], [0.78, 0.005], [0.9, 0.09], [1, 0.02]].map(([r, z]) => new THREE.Vector2(r * size, z * size * 1.6)), 34).rotateX(Math.PI / 2);
    const inner = mesh(cone, matte(0x2b2b38, {metalness: 0.4, roughness: 0.45, side: THREE.DoubleSide}));
    speaker.add(inner, mesh(new THREE.TorusGeometry(size, size * 0.07, 10, 40), metal, 0, 0, 0.02), mesh(new THREE.TorusGeometry(size * 0.55, size * 0.02, 6, 36), new THREE.MeshBasicMaterial({color: new THREE.Color(0x3fd8d0).multiplyScalar(1.6)}), 0, 0, 0.05));
    speaker.position.set((number - (across - 1) / 2) * size * 2.2, high / 2, deep / 2 + 0.05);
    cabinet.add(speaker);
    const phase = random();
    planet.updates.push(({bass, kick}) => { inner.position.z = kick * 0.16 + bass * 0.05 * (0.6 + phase); inner.scale.setScalar(1 + kick * 0.09); });
  }
  return cabinet;
}

function buildSpeakersPlanet(random) {
  const radius = 11;
  const height = (spot) => (fbm(spot.x * 3, spot.y * 3, spot.z * 3) - 0.5) * 0.5 * smooth(0.08, 0.3, offRoute(spot));
  const paint = (spot, high, colour) => {
    const plate = noise(spot.x * 7, spot.y * 7, spot.z * 7);
    colour.set(0x3a3456).lerp(new THREE.Color(0x57466e), plate > 0.55 ? 1 : 0);
    if (fbm(spot.x * 4 + 8, spot.y * 4, spot.z * 4) > 0.63) colour.set(0xb45a52);
  };
  const planet = buildPlanet(radius, height, buildGlobe(radius, height, paint, buildGround({roughness: 0.5, grain: 0.16, bump: 0.03, scale: 3})), "speakers", 0xc59aff);
  const hues = [0x272436, 0xd9533f, 0x2a8f94, 0xe8dcc4, 0x5a3f7a];
  for (let number = 0; number < 54; number += 1) {
    const along = -3 + number * 0.21 + random() * 0.15;
    const aside = (number % 2 ? 1 : -1) * (0.24 + random() * 0.6);
    const stack = new THREE.Group();
    let high = 0;
    for (let floor = 0; floor < 1 + Math.floor(random() * 2.6); floor += 1) {
      const wide = 1.2 + (random() < 0.5 ? 0.9 : 0) - floor * 0.1;
      const tall = 0.9 + random() * 0.7;
      const cabinet = buildCabinet(wide, tall, hues[Math.floor(random() * 5)], planet, random);
      cabinet.position.set((random() - 0.5) * 0.3, high, 0);
      cabinet.rotation.y = (random() - 0.5) * 0.3;
      stack.add(cabinet);
      high += tall;
    }
    planet.place(stack, along, aside, -Math.sign(aside) * Math.PI / 2 + (random() - 0.5) * 0.7);
  }
  for (let number = 0; number < 10; number += 1) {
    const along = -2.6 + number * 0.55;
    const aside = (number % 2 ? 1 : -1) * 0.5;
    const spots = [0, 0.25, 0.5, 0.75, 1].map((share) => spotAt(along + share * 0.8, aside * (1 - share * 1.6)).multiplyScalar(radius + 0.06 + Math.sin(share * 9) * 0.03).toArray());
    planet.group.add(tube(spots, 0.07, matte([0x17151f, 0xd9533f, 0x2a8f94][number % 3]), 30));
  }
  return planet;
}

// The big planet the ring belongs to: terraces of coloured rock with spires of crystal
function buildRingWorld(random) {
  const radius = 19;
  const craters = Array.from({length: 22}, () => ({way: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), wide: 0.06 + random() ** 2 * 0.2}));
  // Terraces, sharp ridges and craters; at most 1.9 m over the radius, clear of the road
  const height = (spot) => {
    const terrace = Math.floor(fbm(spot.x * 2.6, spot.y * 2.6, spot.z * 2.6) * 11) * 0.22 - 1.9;
    const ridge = (1 - Math.abs(fbm(spot.x * 4.2 + 7, spot.y * 4.2, spot.z * 4.2) * 2 - 1)) ** 5 * 1.7;
    const hollow = craters.reduce((sum, crater) => {
      const away = spot.distanceTo(crater.way) / crater.wide;
      return away > 1.35 ? sum : sum + (away < 1 ? -(1 - away * away) * crater.wide * 7 : 0) + Math.exp(-(((away - 1) / 0.14) ** 2)) * crater.wide * 2.6;
    }, 0);
    return clamp(terrace + ridge + hollow + (fbm(spot.x * 14, spot.y * 14, spot.z * 14) - 0.5) * 0.5, -2.8, 1.9);
  };
  // The colour follows the height, so the relief is read from far off: dark flats, coral slopes, pale crests
  const levels = [[-2.8, 0x123f5a], [-1.5, 0x1f7f86], [-0.9, 0x3fa896], [-0.45, 0xd9b98a], [0.05, 0xc0664c], [0.6, 0x7a4470], [1.2, 0xe8d5c0], [2, 0xfff2e0]].map(([at, hue]) => [at, new THREE.Color(hue)]);
  const paint = (spot, high, colour) => {
    const value = high + (fbm(spot.x * 7, spot.y * 7, spot.z * 7) - 0.5) * 0.5;
    const above = Math.max(1, levels.findIndex(([at]) => at >= value));
    const [from, to] = [levels[above - 1], levels[above] ?? levels.at(-1)];
    colour.copy(from[1]).lerp(to[1], clamp((value - from[0]) / (to[0] - from[0])));
  };
  const ground = buildGround({roughness: 0.9, grain: 0.3, bump: 0.2, scale: 1.7, strata: 0.55, spread: 0.45, clouds: true, rock: true});
  const planet = buildPlanet(radius, height, buildGlobe(radius, height, paint, ground, 96), "ring", 0x8fe0d0);
  // Clouds over the ground, turning; the ground darkens under each of them
  const sunWay = V(0.55, 0.52, -0.42).normalize();
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(radius + 2.05, 128, 96), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {turn: ground.uniforms.turn, sun: {value: sunWay}},
    vertexShader: "varying vec3 vSpot, vWay, vView; void main() { vSpot = position; vec4 world = modelMatrix * vec4(position, 1.0); vWay = normalize(mat3(modelMatrix) * position); vView = cameraPosition - world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float turn; uniform vec3 sun; varying vec3 vSpot, vWay, vView; ${CLOUD_GLSL}
      void main() {
        vec3 d = normalize(vSpot);
        float thick = cloudAt(d, turn);
        float shaded = cloudAt(normalize(d + sun * 0.05), turn);
        float lit = clamp(0.55 + dot(normalize(vWay), sun) * 0.6 - (shaded - thick) * 0.9, 0.0, 1.0);
        vec3 colour = mix(vec3(0.36, 0.3, 0.58), vec3(1.05, 0.92, 0.84), lit);
        float edge = smoothstep(0.02, 0.25, abs(dot(normalize(vWay), normalize(vView))));
        float far = length(vView);                     // none right before the lens, thin while the ground is close
        gl_FragColor = vec4(colour, thick * 0.88 * edge * smoothstep(3.0, 9.0, far) * mix(0.28, 1.0, smoothstep(12.0, 38.0, far)));
      }`}));
  cloud.renderOrder = 2;
  // The air: a thin bright skin at the rim, and a glow that fades outward past it
  const air = (size, side, body) => {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(size, 96, 64), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec3 vWay, vView; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vWay = normalize(mat3(modelMatrix) * position); vView = cameraPosition - world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
      fragmentShader: `varying vec3 vWay, vView; void main() { float face = abs(dot(normalize(vWay), normalize(vView))); ${body} }`}));
    shell.renderOrder = 3;
    return shell;
  };
  planet.group.add(cloud, air(radius + 2.15, THREE.FrontSide, "gl_FragColor = vec4(vec3(0.3, 0.72, 1.0) * pow(clamp(1.0 - face, 0.0, 1.0), 5.0) * 0.2 * smoothstep(3.0, 14.0, length(vView)), 1.0);"),
    air(radius + 3.0, THREE.BackSide, "gl_FragColor = vec4(vec3(0.4, 0.7, 1.0) * pow(smoothstep(0.0, 0.5, face), 3.0) * 0.24, 1.0);"));
  planet.air = radius + 3.15;              // the lens stays outside of it, or the whole picture turns milky
  planet.updates.push(({t}) => { ground.uniforms.turn.value = t * 0.045; });
  const crystal = new THREE.MeshPhysicalMaterial({color: 0x9fe8e0, roughness: 0.12, metalness: 0.35, clearcoat: 1, emissive: 0x145a62, flatShading: true});
  for (let number = 0; number < 46; number += 1) {
    const cluster = new THREE.Group();
    for (let spike = 0; spike < 4; spike += 1) {
      const tall = 0.3 + random() * 0.8;
      const one = mesh(new THREE.CylinderGeometry(0, 0.1 + random() * 0.14, tall, 7), crystal, (random() - 0.5) * 0.9, tall / 2 - 0.2, (random() - 0.5) * 0.9);
      one.rotation.set((random() - 0.5) * 0.7, random() * 3, (random() - 0.5) * 0.7);
      cluster.add(one);
    }
    planet.place(cluster, random() * 6.28, (random() - 0.5) * 2.4, random() * 6, {sink: 0.3});
  }
  return planet;
}

export const PLANET_BUILDERS = {grass: buildGrass, bowls: buildBowls, desert: buildDesert, sea: buildSeaPlanet, snow: buildSnow, fair: buildFair, speakers: buildSpeakersPlanet, ring: buildRingWorld};
