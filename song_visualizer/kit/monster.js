// A giant monster, 64 units high, looks to +z. Its body is one skin over a skeleton: soft round shapes melt into each other, and the surface round
// them becomes the mesh. The plates on its back are an equalizer, and the cracks in its skin glow.
import * as THREE from "three";
import {buildArmour} from "./metal.js";
import {clamp, mix, smooth} from "./song.js";

const SIDES = [-1, 1];
const GRID = 0.62;           // how fine the skin is
const LOW = [-28, -1.5, -77];
const HIGH = [28, 66, 24];
const TAIL = [[26, -5], [21.5, -14], [16, -23], [11, -32], [7.4, -41], [5, -50], [3.6, -58.5], [2.8, -66], [2.4, -73]];    // [y, z]
const TAIL_WIDE = [9.5, 8.3, 7, 5.8, 4.7, 3.7, 2.8, 1.9, 1];
const GLOW = 0x59ff5e;

// Each bone: the one it hangs on, and where it starts while the monster stands still
const BONES = {
  hips: [null, 0, 27, -1], spine: ["hips", 0, 34, 0], chest: ["spine", 0, 42, 1], neck: ["chest", 0, 50, 3], head: ["neck", 0, 57, 7], jaw: ["head", 0, 55, 8],
  ...Object.fromEntries(SIDES.flatMap((side) => [
    [`arm${side}`, ["chest", side * 9.5, 47, 2]], [`fore${side}`, [`arm${side}`, side * 19.5, 40.5, 3.5]], [`hand${side}`, [`fore${side}`, side * 21.5, 33.5, 9.5]],    // away from the chest, so they do not melt into it
    [`thigh${side}`, ["hips", side * 6.5, 28, -1]], [`shin${side}`, [`thigh${side}`, side * 9, 17.5, 4]], [`foot${side}`, [`shin${side}`, side * 9.5, 6.5, -1.5]]])),
  ...Object.fromEntries(TAIL.slice(0, -1).map(([y, z], place) => [`tail${place}`, [place ? `tail${place - 1}` : "hips", 0, y, z]])),
};

// The round shapes of the body: [bone, from, to, how thick at both ends, how softly it melts into the rest]
const SHAPES = [
  ["hips", [0, 27, -1], [0, 34, 0], 10, 10.5], ["spine", [0, 34, 0], [0, 43, 1], 10.5, 10.8], ["chest", [0, 43, 1], [0, 48, 2], 10.8, 8.6],
  ["spine", [0, 30, 3], [0, 37, 4], 8.4, 8.2], ["neck", [0, 48, 2], [0, 56, 6], 7.6, 5.6],
  ["head", [0, 58, 7], [0, 59, 10], 5.2, 4.6], ["head", [0, 58.4, 11], [0, 57.4, 19.4], 3.6, 2.6],
  ["jaw", [0, 52.3, 9], [0, 51.5, 18.4], 1.9, 1.5, 0.5],
  ...SIDES.flatMap((side) => [
    ["chest", [side * 3.6, 43, 6.5], [side * 6.8, 45, 5], 5, 4.6], ["chest", [side * 2, 52, 2], [side * 9, 47.5, 1.5], 4, 3.6],
    ["head", [side * 2.3, 60.2, 9.5], [side * 1.5, 59, 18.6], 1.5, 0.9, 1.2], ["head", [side * 1.8, 61.8, 13], [side * 4.4, 62.8, 8], 0.9, 1.3, 0.9],
    ["head", [side * 3.5, 57, 9], [side * 2.3, 56.5, 16], 1.9, 1.1, 1.5], ["jaw", [side * 2.7, 53.3, 8.5], [side * 1.4, 52, 18], 1.6, 1.1, 0.5],
    [`arm${side}`, [side * 9.5, 47, 2], [side * 19.5, 40.5, 3.5], 5, 3.9], [`arm${side}`, [side * 11, 47.6, 2], [side * 15.5, 44.4, 2.4], 5.3, 4.3],
    [`fore${side}`, [side * 19.5, 40.5, 3.5], [side * 21.5, 33.5, 9.5], 4, 2.8], [`fore${side}`, [side * 20.6, 38.6, 4.6], [side * 21.3, 35.8, 7.3], 3.9, 3.2],
    [`hand${side}`, [side * 21.5, 33.5, 9.5], [side * 21.2, 31.2, 12.4], 2.9, 2.6, 2],
    ...[-1.9, -0.65, 0.65, 1.9].map((off) => [`hand${side}`, [side * 21.2 + off, 30.8, 12.6], [side * 21.2 + off * 1.5, 28.2, 16], 1.1, 0.75, 0.9]),
    [`thigh${side}`, [side * 6.5, 28, -1], [side * 9, 17.5, 4], 8.6, 6], [`shin${side}`, [side * 9, 17.5, 4], [side * 9.5, 8, -1.5], 5.8, 3.9],
    [`shin${side}`, [side * 9.2, 15, 0], [side * 9.4, 11, -2], 4.7, 3.6], [`foot${side}`, [side * 9.5, 5, -1.5], [side * 10, 2.8, 6], 4.3, 3],
    ...[-1, 0, 1].map((off) => [`foot${side}`, [side * 10 + off * 1.8, 2.4, 6], [side * 10 + off * 3.6, 1.6, 11.5], 2.1, 1.4, 1.2])]),
  ...TAIL.slice(0, -1).map(([y, z], place) => [`tail${place}`, [0, y, z], [0, ...TAIL[place + 1]], TAIL_WIDE[place], TAIL_WIDE[place + 1]]),
].map(([bone, from, to, wideFrom, wideTo, melt = 3.2]) => {
  const way = to.map((value, axis) => value - from[axis]);
  return {bone, from, way, long: way.reduce((sum, value) => sum + value * value, 0), wideFrom, wideTo, melt};
});

function readShape({from, way, long, wideFrom, wideTo}, x, y, z) {
  const px = x - from[0], py = y - from[1], pz = z - from[2];
  const share = Math.min(1, Math.max(0, (px * way[0] + py * way[1] + pz * way[2]) / long));
  return Math.sqrt((px - way[0] * share) ** 2 + (py - way[1] * share) ** 2 + (pz - way[2] * share) ** 2) - (wideFrom + (wideTo - wideFrom) * share);
}

// How far a spot is from the skin, below 0 inside
function readBody(x, y, z) {
  let far = 1e3;
  for (const shape of SHAPES) {
    const one = readShape(shape, x, y, z);
    if (one > far + shape.melt) continue;
    const near = Math.max(shape.melt - Math.abs(far - one), 0) / shape.melt;
    far = Math.min(far, one) - near * near * shape.melt * 0.25;
  }
  return far > 3 ? far : far - 0.34 * Math.sin(x * 0.9 + Math.sin(y * 0.7) * 1.3) * Math.sin(y * 0.8 + z * 0.5) * Math.sin(z * 0.75 + x * 0.3);
}

// The skin: one corner in each small cube the surface passes through, joined over every edge it crosses
function buildSkin() {
  const [wide, high, deep] = LOW.map((low, axis) => Math.ceil((HIGH[axis] - low) / GRID));
  const farList = new Float32Array(wide * high * deep);
  const at = (i, j, k) => i + wide * (j + high * k);
  for (let k = 0; k < deep; k += 1) for (let j = 0; j < high; j += 1) for (let i = 0; i < wide; i += 1) farList[at(i, j, k)] = readBody(LOW[0] + i * GRID, LOW[1] + j * GRID, LOW[2] + k * GRID);
  const cornerList = new Int32Array(farList.length).fill(-1);
  const spotList = [];
  const faceList = [];
  const edgeList = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < deep - 1; k += 1) for (let j = 0; j < high - 1; j += 1) for (let i = 0; i < wide - 1; i += 1) {
    const valueList = [0, 1, 2, 3, 4, 5, 6, 7].map((corner) => farList[at(i + (corner & 1), j + ((corner >> 1) & 1), k + (corner >> 2))]);
    const inside = valueList.filter((value) => value < 0).length;
    if (inside === 0 || inside === 8) continue;
    const middle = [0, 0, 0];
    let crossed = 0;
    for (const [one, two] of edgeList) {
      if (valueList[one] < 0 === valueList[two] < 0) continue;
      const share = valueList[one] / (valueList[one] - valueList[two]);
      for (let axis = 0; axis < 3; axis += 1) middle[axis] += mix((one >> axis) & 1, (two >> axis) & 1, share);
      crossed += 1;
    }
    cornerList[at(i, j, k)] = spotList.length / 3;
    spotList.push(...[i, j, k].map((start, axis) => LOW[axis] + (start + middle[axis] / crossed) * GRID));
  }
  for (let k = 1; k < deep - 1; k += 1) for (let j = 1; j < high - 1; j += 1) for (let i = 1; i < wide - 1; i += 1) {
    const isIn = farList[at(i, j, k)] < 0;
    const joinedList = [[at(i + 1, j, k), [0, 1, 0], [0, 0, 1]], [at(i, j + 1, k), [0, 0, 1], [1, 0, 0]], [at(i, j, k + 1), [1, 0, 0], [0, 1, 0]]];
    for (const [next, u, v] of joinedList) {
      if (farList[next] < 0 === isIn) continue;
      const four = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([one, two]) => cornerList[at(i - u[0] * one - v[0] * two, j - u[1] * one - v[1] * two, k - u[2] * one - v[2] * two)]);
      if (four.includes(-1)) continue;
      faceList.push(...(isIn ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((place) => four[place]));
    }
  }

  // Which way each corner looks, and the bones that move it
  const count = spotList.length / 3;
  const lookList = new Float32Array(count * 3);
  const boneList = new Uint16Array(count * 4);
  const shareList = new Float32Array(count * 4);
  const nameList = Object.keys(BONES);
  for (let corner = 0; corner < count; corner += 1) {
    const [x, y, z] = spotList.slice(corner * 3, corner * 3 + 3);
    const slope = [readBody(x + 0.2, y, z) - readBody(x - 0.2, y, z), readBody(x, y + 0.2, z) - readBody(x, y - 0.2, z), readBody(x, y, z + 0.2) - readBody(x, y, z - 0.2)];
    const long = Math.hypot(...slope) || 1;
    lookList.set(slope.map((value) => value / long), corner * 3);
    const nearDict = {};
    for (const shape of SHAPES) nearDict[shape.bone] = Math.min(nearDict[shape.bone] ?? Infinity, readShape(shape, x, y, z));
    const nearest = Math.min(...Object.values(nearDict));
    const four = Object.entries(nearDict).map(([bone, far]) => [nameList.indexOf(bone), Math.exp((nearest - far) / 0.75)]).sort((one, two) => two[1] - one[1]).slice(0, 4);
    const sum = four.reduce((total, [, share]) => total + share, 0);
    four.forEach(([bone, share], place) => { boneList[corner * 4 + place] = bone; shareList[corner * 4 + place] = share / sum; });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(spotList), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(lookList, 3));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(boneList, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(shareList, 4));
  geometry.setIndex(faceList);

  return geometry;
}

const HIDE = `
  varying vec3 vSpot, vSide; uniform float glow; uniform vec3 glowColour; float crackAt, scaleAt, bellyAt;
  vec2 chance2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance2(i).x, chance2(i + vec2(1, 0)).x, f.x), mix(chance2(i + vec2(0, 1)).x, chance2(i + vec2(1, 1)).x, f.x), f.y); }
  float scales(vec2 p) {    // 0 between two scales, 1 on the middle of one
    vec2 cell = floor(p), in_ = fract(p); float one = 9.0, two = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 side = vec2(x, y); float away = length(side + chance2(cell + side) * 0.8 - in_);
      if (away < one) { two = one; one = away; } else if (away < two) two = away;
    }
    return smoothstep(0.0, 0.42, two - one);
  }
  vec3 bumpBy(vec3 spot, vec3 side, float high) {
    vec3 dx = dFdx(spot), dy = dFdy(spot); vec3 r1 = cross(dy, side), r2 = cross(side, dx); float det = dot(dx, r1);
    vec3 bent = abs(det) * side - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
    float long_ = length(bent);
    return long_ > 1e-7 ? bent / long_ : side;    // at a grazing edge it is 0, and a broken value would spread through the glow as a black area
  }
  void readHide() {
    vec3 share = pow(abs(vSide) + 0.001, vec3(5.0)); share /= share.x + share.y + share.z;
    float big = scales(vSpot.zy * 0.42) * share.x + scales(vSpot.xz * 0.42) * share.y + scales(vSpot.xy * 0.42) * share.z;
    float small_ = scales(vSpot.zy * 1.25 + 7.0) * share.x + scales(vSpot.xz * 1.25 + 7.0) * share.y + scales(vSpot.xy * 1.25 + 7.0) * share.z;
    bellyAt = smoothstep(0.35, 0.75, vSide.z) * smoothstep(8.5, 5.5, abs(vSpot.x)) * smoothstep(18.0, 24.0, vSpot.y) * smoothstep(54.0, 49.0, vSpot.y);
    float fold = 1.0 - pow(abs(sin(vSpot.y * 1.35 + soft2(vSpot.xy * 0.4) * 1.2)), 7.0);
    scaleAt = mix(big * 0.6 + small_ * 0.4, fold * 0.75 + small_ * 0.25, bellyAt);
    vec2 at = vSpot.xy * share.z + vSpot.zy * share.x + vSpot.xz * share.y;
    float vein = 1.0 - abs(soft2(at * 0.33 + soft2(at * 0.9) * 0.8) * 2.0 - 1.0);
    crackAt = smoothstep(0.93, 0.995, vein) * smoothstep(0.42, 0.7, soft2(at * 0.12 + 3.0)) + smoothstep(0.25, 0.0, big) * smoothstep(0.62, 0.8, soft2(at * 0.16 + 11.0)) * 0.7;
  }`;

function buildHide(glow) {
  const material = new THREE.MeshStandardMaterial({color: 0x46504a, roughness: 0.55, metalness: 0.08});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.glow = glow;
    shader.uniforms.glowColour = {value: new THREE.Color(GLOW)};
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot, vSide;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position; vSide = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${HIDE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        readHide();
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.27, 0.19), bellyAt * 0.7);
        diffuseColor.rgb *= (0.22 + scaleAt * 0.95) * (0.6 + soft2(vSpot.xy * 0.18 + vSpot.z * 0.11) * 0.8);
        diffuseColor.rgb *= 1.0 - crackAt * 0.8;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.85, 0.4, scaleAt);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bumpBy(-vViewPosition, normal, scaleAt * 0.42 - crackAt * 0.3);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += glowColour * crackAt * glow;");
  };
  material.customProgramCacheKey = () => "monster hide";

  return material;
}

// A plate of the back, one unit high, that fills with light up to `level`
function buildPlateMaterial(level) {
  const material = new THREE.MeshStandardMaterial({color: 0x3a423c, roughness: 0.42, metalness: 0.15});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.level = level;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlate;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlate = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlate; uniform float level;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float line = smoothstep(0.16, 0.3, abs(fract(vPlate.y * 11.0) - 0.5) + 0.06);
        float filled = smoothstep(level + 0.03, level - 0.03, vPlate.y);
        vec3 paint = mix(vec3(0.08, 0.95, 0.22), vec3(0.95, 1.0, 0.25), clamp(vPlate.y * 1.1, 0.0, 1.0));
        totalEmissiveRadiance += paint * filled * (0.35 + line * 1.15) * (0.7 + 0.6 * smoothstep(0.0, 0.5, abs(vPlate.x)));`);
  };
  material.customProgramCacheKey = () => "monster plate";

  return material;
}

export function buildMonster() {
  const model = new THREE.Group();
  const nameList = Object.keys(BONES);
  const boneDict = Object.fromEntries(nameList.map((name) => [name, new THREE.Bone()]));
  for (const [name, [parent, ...spot]] of Object.entries(BONES)) {
    const start = parent ? BONES[parent].slice(1) : [0, 0, 0];
    boneDict[name].position.set(...spot.map((value, axis) => value - start[axis]));
    if (parent) boneDict[parent].add(boneDict[name]);
  }
  const glow = {value: 0.6};
  const skin = new THREE.SkinnedMesh(buildSkin(), buildHide(glow));
  skin.add(boneDict.hips);
  skin.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(Object.values(boneDict)));
  skin.frustumCulled = false;
  skin.castShadow = true;
  skin.receiveShadow = true;
  model.add(skin);

  // Hard parts hang on a bone; their place is given as if the monster stood still
  const hang = (bone, geometry, material, [x, y, z], turn = [0, 0, 0]) => {
    const [startX, startY, startZ] = BONES[bone].slice(1);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x - startX, y - startY, z - startZ);
    mesh.rotation.set(...turn);
    mesh.castShadow = true;
    boneDict[bone].add(mesh);
    return mesh;
  };
  const horn = new THREE.MeshStandardMaterial({color: 0xb8ad8e, roughness: 0.35, metalness: 0.05});
  const claw = new THREE.MeshStandardMaterial({color: 0x24231f, roughness: 0.25, metalness: 0.2});
  const fire = new THREE.MeshBasicMaterial({color: new THREE.Color(GLOW)});
  const spike = (wide, long) => new THREE.ConeGeometry(wide, long, 9).translate(0, long / 2, 0);
  for (const side of SIDES) {
    hang("head", new THREE.SphereGeometry(1.75, 20, 14).scale(0.7, 0.72, 1.05), claw, [side * 3.0, 60.5, 13], [0, side * 0.35, side * -0.3]).castShadow = false;
    hang("head", new THREE.SphereGeometry(1.15, 18, 12).scale(0.7, 0.62, 1), fire, [side * 3.65, 60.6, 13.7], [0, side * 0.35, side * -0.3]).castShadow = false;
    for (const [y, z, long, back] of [[63, 8, 5.6, -0.95], [61, 6, 4.2, -1.2], [58, 5.5, 3.4, -1.45]]) hang("head", spike(0.85, long), horn, [side * 4.2, y, z], [back, 0, -side * 0.55]);
    for (let tooth = 0; tooth < 8; tooth += 1) {
      const share = tooth / 7;
      const x = side * mix(3.5, 1.3, share ** 1.4);
      hang("head", spike(0.42, tooth % 3 === 1 ? 2.5 : 1.7), horn, [x, mix(55.9, 55.4, share), mix(11, 20.6, share)], [Math.PI, 0, side * 0.12]);
      hang("jaw", spike(0.38, tooth % 3 === 2 ? 2.2 : 1.4), horn, [side * mix(3.3, 1.1, share ** 1.4), mix(53.9, 52.6, share), mix(10.6, 19, share)], [0.1, 0, -side * 0.12]);
    }
    for (const off of [-1.9, -0.65, 0.65, 1.9]) hang(`hand${side}`, spike(0.72, 4), claw, [side * 21.2 + off * 1.5, 28.4, 15.8], [2.35, 0, 0]);
    for (const off of [-1, 0, 1]) hang(`foot${side}`, spike(1.2, 4), claw, [side * 10 + off * 3.6, 1.7, 11.6], [1.75, 0, -off * 0.2]);
    for (const [x, y] of [[14.5, 48.6], [18.5, 44.8]]) hang(`arm${side}`, spike(0.9, 3.4), horn, [side * x, y, 0.5], [-0.6, 0, -side * 0.6]);
  }
  const throat = hang("head", new THREE.SphereGeometry(2, 16, 12), fire.clone(), [0, 55, 9.5]);
  throat.castShadow = false;

  // The plates: along the back and down the tail, the middle row the largest
  const line = new THREE.CatmullRomCurve3([[58, 5], [50, 2.5], [43, 1], [34, 0], [27, -2], ...TAIL.slice(1)].map(([y, z]) => new THREE.Vector3(0, y, z)));
  const outline = [[-0.42, -0.12], [-0.5, 0.2], [-0.32, 0.3], [-0.44, 0.52], [-0.2, 0.6], [-0.2, 0.84], [0.06, 1], [0.12, 0.8], [0.34, 0.68], [0.28, 0.46], [0.5, 0.3], [0.42, -0.12]];
  const plateShape = buildArmour(outline, 0.05, {bevel: 0.035});
  const plateList = [];
  const basis = new THREE.Matrix4();
  for (const [row, count] of [[0, 21], [-1, 17], [1, 17]]) {
    for (let number = 0; number < count; number += 1) {
      const share = 0.02 + ((number + (row ? 0.5 : 0)) / count) * 0.95;
      const root = line.getPointAt(share);
      const along = line.getTangentAt(share);
      const out = new THREE.Vector3(0, -along.z, along.y).applyAxisAngle(along, row * 0.52);
      let far = 1;
      while (far < 16 && readBody(root.x + out.x * far, root.y + out.y * far, root.z + out.z * far) < 0) far += 0.2;
      const high = (2.2 + 12.5 * Math.exp(-(((share - 0.27) / 0.15) ** 2)) + 3.4 * Math.exp(-(((share - 0.55) / 0.2) ** 2))) * (row ? 0.5 : 1) * (1 - share * 0.35);
      const spot = root.clone().addScaledVector(out, far - 0.4);
      const bone = Object.keys(BONES).filter((name) => /hips|spine|chest|neck|head|tail/.test(name))
        .map((name) => [spot.distanceTo(new THREE.Vector3(...BONES[name].slice(1))), name]).sort(([one], [two]) => one - two)[0][1];
      const level = {value: 0};
      const mesh = hang(bone, plateShape, buildPlateMaterial(level), spot.toArray());
      mesh.quaternion.setFromRotationMatrix(basis.makeBasis(along, out, new THREE.Vector3().crossVectors(along, out)));
      mesh.scale.set(high * 0.95, high, Math.max(high * 0.7, 3));
      plateList.push({level, share, row});
    }
  }

  const spot = new THREE.Vector3();
  const readBone = (name, off, to) => boneDict[name].localToWorld(to.set(...off));

  return {
    model,
    // Where the fire leaves its mouth, and a spot on its body, in the world the model stands in; call them after `pose`
    readMouth: (to) => readBone("head", [0, -2.4, 13.5], to),
    readBone,
    // `aim`: the spot it looks at. `roar`, `swipe`, `hurt`, `crouch`: 0 to 1. `fall`: how far it has tipped over to the front, in radians
    pose({t, place, yaw, aim, steps = 0, stride = 0, roar = 0, swipe = {}, hurt = 0, crouch = 0, fall = 0, shine = 0.6, readBand}) {
      model.position.copy(place);
      model.rotation.set(0, yaw, 0, "YXZ");
      model.rotation.x = fall;
      model.updateMatrixWorld(true);
      const {hips, spine, chest, neck, head, jaw} = boneDict;
      const breath = Math.sin(t * 2.1) * 0.02;
      const swing = Math.sin(steps * Math.PI);
      hips.position.set(Math.sin(steps * Math.PI) * stride * 1.4, BONES.hips[2] - crouch * 9 - Math.abs(Math.cos(steps * Math.PI)) * stride * 1.2, BONES.hips[3]);
      hips.rotation.set(crouch * 0.35, swing * stride * 0.14, swing * stride * 0.05);
      spine.rotation.set(0.1 + breath - roar * 0.2 + crouch * 0.2 - hurt * 0.22, 0, Math.sin(t * 0.9) * 0.03);
      const reach = ((swipe[1] ?? 0) - (swipe[-1] ?? 0)) * 0.55;
      chest.rotation.set(0.06 - roar * 0.18 - hurt * 0.18 + breath, reach * -1, hurt * 0.12);

      // The head follows what it looks at, as far as the neck lets it
      let turn = 0;
      let lift = 0;
      if (aim && fall < 0.1) {
        spot.copy(aim).sub(place);
        turn = clamp(((Math.atan2(spot.x, spot.z) - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -1.25, 1.25);
        lift = clamp(Math.atan2(spot.y - 55, Math.hypot(spot.x, spot.z) - 10), -0.7, 0.7);
      }
      neck.rotation.set(-lift * 0.45 - 0.05 - roar * 0.15, turn * 0.45, 0);
      head.rotation.set(-lift * 0.55 + 0.08 - roar * 0.12 + hurt * 0.2, turn * 0.5, Math.sin(t * 1.3) * 0.04);
      jaw.rotation.x = 0.1 + roar * 0.62 + Math.max(0, Math.sin(t * 1.7)) * 0.06;
      throat.scale.setScalar(0.5 + roar * 0.7);
      throat.material.color.setHex(GLOW).multiplyScalar(0.3 + roar * 1.2);

      for (const side of SIDES) {
        const hit = swipe[side] ?? 0;
        const wide = swipe.wide ?? 0;
        const free = Math.sin(t * 1.4 + side) * 0.08 + swing * stride * side * 0.25;
        boneDict[`arm${side}`].rotation.set(-0.25 + free - hit * 1.5 - roar * 0.35 + fall * 0.5, side * hit * -0.5, side * (-0.34 + wide * 0.5 + roar * 0.14 + hurt * 0.2));
        boneDict[`fore${side}`].rotation.set(-0.35 - wide * 0.6 + hit * 0.25 - roar * 0.25, 0, -side * hit * 0.35);
        boneDict[`hand${side}`].rotation.set(0.25 - hit * 0.7 + Math.sin(t * 3 + side) * 0.08, 0, 0);
        const step = swing * stride * side;
        const lifted = Math.max(0, Math.cos(steps * Math.PI) * side) * stride;
        boneDict[`thigh${side}`].rotation.set(-step * 0.5 - crouch * 0.75 - lifted * 0.45, 0, side * crouch * 0.12);
        boneDict[`shin${side}`].rotation.x = crouch * 1.15 + lifted * 0.75;
        boneDict[`foot${side}`].rotation.x = step * 0.4 - crouch * 0.75 - lifted * 0.3;
      }
      for (let place_ = 0; place_ < TAIL.length - 1; place_ += 1) {
        const wave = Math.sin(t * 1.9 - place_ * 0.55) * (0.05 + place_ * 0.014) * (1 - clamp(fall));
        boneDict[`tail${place_}`].rotation.set(-fall * 0.15 + Math.sin(t * 1.1 - place_ * 0.7) * 0.02, wave * 1.7 + turn * 0.05, 0);
      }
      glow.value = shine;
      for (const {level, share, row} of plateList) level.value = readBand ? clamp(readBand(share) * (row ? 0.85 : 1)) : 0;
      model.updateMatrixWorld(true);
    },
  };
}

// How a swipe of its claws goes: slowly back, fast through, 1 at the moment of the hit
export const readSwipe = (age) => (age < -0.5 || age > 0.6 ? 0 : age < 0 ? smooth(-0.5, 0, age) ** 2 : 1 - smooth(0, 0.6, age));
