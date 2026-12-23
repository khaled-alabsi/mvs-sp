// The dancers of the effect `elevator`: living disco sculptures of hand-set mirror tiles, velvet and polished brass with smooth mirrored heads.
// A scene needs only `buildDancer`, `placeDancer` (draws one at a moment of the song) and `bakeCrowd` (still figures for far rooms), so these
// dancers can be replaced by others.
//
// Coordinates of one dancer: 1 unit is 1 m, the floor is y = 0, the face looks along +z, the left side is +x. A hand's target is given from its
// shoulder in the chest's frame, in lengths of the arm; a foot is [x, z, turn, lift, toe down] on the floor.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {addSpots} from "./elevator-light.js";
import {clamp, mix, smooth} from "./song.js";

const BONES = ["pelvis", "spine", "chest", "neck", "head", "armL", "foreL", "handL", "armR", "foreR", "handR", "thighL", "shinL", "footL", "thighR", "shinR", "footR", "hem"];
const BONE = Object.fromEntries(BONES.map((name, number) => [name, number]));
const UPPER = 0.3;                  // arm, shoulder to elbow
const FORE = 0.27;                  // elbow to wrist
const THIGH = 0.43;
const SHIN = 0.42;
const ANKLE = 0.085;                // above the floor
const DIP_M = 0.035;                // the knees give on every beat

const BODIES = {
  man: {pelvisY: 0.965, shoulder: 0.19, hip: 0.095, size: 1},
  woman: {pelvisY: 0.945, shoulder: 0.162, hip: 0.098, size: 0.958},
};

// 1. Materials

// A surface of small mirrors set by hand: uneven, each at its own slant, some missing so the velvet under them shows
function buildTileMaterial(mirrorColour, underColour, {tile = 0.03, missing = 0.045, slant = 0.62, rough = 0.1} = {}) {
  const material = new THREE.MeshStandardMaterial({color: mirrorColour, metalness: 1, roughness: rough, envMapIntensity: 1.02, side: THREE.DoubleSide});
  material.userData.key = `tiles ${tile} ${missing} ${slant}`;

  return addSpots(material, (shader) => {
    Object.assign(shader.uniforms, {tileSize: {value: tile}, tileMissing: {value: missing}, tileSlant: {value: slant}, tileUnder: {value: new THREE.Color(underColour)}});
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aTile; varying vec2 vTile;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTile = aTile;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float tileSize, tileMissing, tileSlant; uniform vec3 tileUnder; varying vec2 vTile;
        float tileChance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 23758.5453); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 tileAt = vTile / tileSize;
        float tileRow = floor(tileAt.y);
        tileAt.x += tileChance(vec2(tileRow, 3.0)) + 0.13 * sin(tileAt.y * 1.7);
        vec2 tileCell = vec2(floor(tileAt.x), tileRow);
        vec2 tileIn = fract(tileAt) - 0.5;
        float tileSharp = 1.0 - smoothstep(0.35, 0.9, max(fwidth(tileAt.x), fwidth(tileAt.y)));
        float tileEdge = smoothstep(0.5, 0.41, max(abs(tileIn.x) + 0.05 * tileChance(tileCell + 9.0), abs(tileIn.y)));
        float tileGone = step(tileChance(tileCell + 5.0), tileMissing) * tileSharp;
        float tileJoint = mix(1.0, tileEdge, tileSharp);
        diffuseColor.rgb *= mix(0.78 + 0.44 * tileChance(tileCell + 2.0), 1.0, 1.0 - tileSharp);
        diffuseColor.rgb = mix(tileUnder * 0.6, diffuseColor.rgb, tileJoint * (1.0 - tileGone));`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.75, mix(0.2, roughnessFactor, tileSharp), tileJoint * (1.0 - tileGone));`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.15, metalnessFactor, tileJoint * (1.0 - tileGone));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 tileTurn = vec3(tileChance(tileCell), tileChance(tileCell + 11.0), tileChance(tileCell + 23.0)) - 0.5;
        normal = normalize(normal + tileTurn * tileSlant * mix(0.25, 1.0, tileSharp));`);
  });
}

const buildVelvet = (colour, sheen) => addSpots(new THREE.MeshPhysicalMaterial({color: colour, roughness: 0.92, sheen: 1, sheenColor: new THREE.Color(sheen), sheenRoughness: 0.38,
                                                                                envMapIntensity: 0.5, side: THREE.DoubleSide}));
const buildMetalSkin = (colour, roughness) => addSpots(new THREE.MeshStandardMaterial({color: colour, metalness: 1, roughness, side: THREE.DoubleSide}));

// The clothes of one figure: `tiles` its mirrors, `velvet` its cloth, `brass`, and `mirror` the smooth head
export function buildDancerMaterials(kind, look = 0) {
  const palettes = {
    man: [{tiles: 0xdfe6f2, velvet: 0x1a2150, sheen: 0x5a78d8, brass: 0xd9a04e, hair: 0xb8742f},
          {tiles: 0xd9c9f0, velvet: 0x3a0f34, sheen: 0xc05aa8, brass: 0xe0b060, hair: 0x5c3a2a},
          {tiles: 0xc9ecec, velvet: 0x07332f, sheen: 0x45b8a0, brass: 0xd09448, hair: 0xc08038}],
    woman: [{tiles: 0xf6cf84, velvet: 0x4a0a1c, sheen: 0xe8506a, brass: 0xe6b56a, hair: 0x8a3f20},
            {tiles: 0xf2b0b8, velvet: 0x2a0f45, sheen: 0x9a70e0, brass: 0xe0b060, hair: 0xd09a50},
            {tiles: 0xbfe8d0, velvet: 0x500f18, sheen: 0xd86050, brass: 0xd9a04e, hair: 0x3a2418}],
  };
  const palette = palettes[kind][look % 3];

  return {tiles: buildTileMaterial(palette.tiles, palette.velvet, kind === "man" ? {tile: 0.031} : {tile: 0.027, missing: 0.035}),
          velvet: buildVelvet(palette.velvet, palette.sheen), brass: buildMetalSkin(palette.brass, 0.24), hair: buildMetalSkin(palette.hair, 0.36),
          mirror: buildMetalSkin(0xe8ecf4, 0.035)};
}

// 2. The shapes, all made in the rest pose: standing, arms and legs straight down

// A closed skin through rings. A ring: {y, rx, rz, x, z, w: [[bone, share]]}, rings from the bottom up
function loftRings(ringList, around, tileRadius) {
  const position = [];
  const tile = [];
  const index = [];
  const weight = [];
  const bone = [];
  ringList.forEach((ring, row) => {
    for (let step = 0; step <= around; step += 1) {
      const angle = (step / around) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      position.push((ring.x ?? 0) + Math.sign(cos) * Math.abs(cos) ** 0.9 * ring.rx, ring.y + (ring.wave ?? 0) * Math.sin(angle * 9), (ring.z ?? 0) + Math.sign(sin) * Math.abs(sin) ** 0.9 * ring.rz);
      tile.push(angle * tileRadius, ring.y);
      const list = [...ring.w, [0, 0], [0, 0], [0, 0]].slice(0, 4);
      bone.push(...list.map(([name]) => name));
      weight.push(...list.map(([, share]) => share));
    }
    if (!row) return;
    for (let step = 0; step < around; step += 1) {
      const low = (row - 1) * (around + 1) + step;
      const high = row * (around + 1) + step;
      index.push(low, high, low + 1, high, high + 1, low + 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aTile", new THREE.Float32BufferAttribute(tile, 2));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(bone, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weight, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  for (let row = 0; row < ringList.length; row += 1) {       // the seam takes one normal
    const first = row * (around + 1);
    const last = first + around;
    const sum = new THREE.Vector3().fromBufferAttribute(normal, first).add(new THREE.Vector3().fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, sum.x, sum.y, sum.z);
    normal.setXYZ(last, sum.x, sum.y, sum.z);
  }

  return geometry;
}

// Rings between given heights, smooth through [y, rx, rz, z] rows
function ringsThrough(rowList, steps, weighAt, x = 0) {
  const curve = (column) => new THREE.SplineCurve(rowList.map((row, number) => new THREE.Vector2(number, row[column] ?? 0)));
  const curveList = [0, 1, 2, 3].map(curve);

  return Array.from({length: steps + 1}, (_, number) => {
    const share = number / steps;
    const [y, rx, rz, z] = curveList.map((one) => one.getPoint(share).y);
    return {y, x, z, rx: Math.max(0.002, rx), rz: Math.max(0.002, rz), w: weighAt(y)};
  });
}

// Gives a shape made by three.js to one bone
function ride(geometry, bone, tileScale = 0.4) {
  const made = geometry.index ? geometry : mergeGeometries([geometry]);
  const count = made.attributes.position.count;
  const uv = made.attributes.uv;
  const tile = new Float32Array(count * 2);
  for (let index = 0; index < count; index += 1) tile.set([(uv?.getX(index) ?? 0) * tileScale, (uv?.getY(index) ?? 0) * tileScale * 0.6], index * 2);
  made.deleteAttribute("uv");
  made.setAttribute("aTile", new THREE.BufferAttribute(tile, 2));
  made.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(Array.from({length: count}, () => [bone, 0, 0, 0]).flat(), 4));
  made.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({length: count}, () => [1, 0, 0, 0]).flat(), 4));
  if (!made.index) made.setIndex(Array.from({length: count}, (_, number) => number));

  return made;
}

const blend = (from, to, edge, y, wide) => {
  const share = smooth(edge - wide, edge + wide, y);
  return [[from, 1 - share], [to, share]];
};

function shapeFigure(kind, detail) {
  const body = BODIES[kind];
  const around = Math.max(8, Math.round(36 * detail));
  const rows = (count) => Math.max(5, Math.round(count * detail));
  const part = {tiles: [], velvet: [], brass: [], hair: [], mirror: []};
  const py = body.pelvisY;
  const waist = py + 0.1;
  const chest = py + 0.27;
  const neck = chest + 0.26;
  const shoulderY = chest + 0.2;
  const isMan = kind === "man";

  // The trunk
  const weighTrunk = (y) => (y < waist + 0.03 ? blend(BONE.pelvis, BONE.spine, waist - 0.02, y, 0.05) : y < neck - 0.06 ? blend(BONE.spine, BONE.chest, chest - 0.01, y, 0.06) : blend(BONE.chest, BONE.neck, neck - 0.005, y, 0.03));
  if (isMan) {
    part.velvet.push(loftRings(ringsThrough([[py - 0.13, 0.02, 0.02, 0], [py - 0.1, 0.1, 0.07, 0], [py - 0.04, 0.155, 0.11, -0.004], [py + 0.02, 0.152, 0.105, 0], [py + 0.1, 0.128, 0.093, 0]], rows(10), weighTrunk), around, 0.14));
    part.tiles.push(loftRings(ringsThrough([[py + 0.055, 0.143, 0.105, 0], [py + 0.1, 0.137, 0.1, 0], [py + 0.2, 0.158, 0.11, 0], [py + 0.34, 0.187, 0.126, 0.005], [py + 0.43, 0.2, 0.115, -0.004],
                                            [py + 0.485, 0.17, 0.092, -0.008], [py + 0.52, 0.09, 0.07, -0.004], [py + 0.55, 0.052, 0.052, 0.004]], rows(34), weighTrunk), around, 0.15));
    part.brass.push(loftRings(ringsThrough([[py + 0.05, 0.141, 0.103, 0], [py + 0.058, 0.147, 0.11, 0], [py + 0.078, 0.145, 0.108, 0], [py + 0.086, 0.136, 0.1, 0]], 6, weighTrunk), around, 0.14));
    // The lapels of velvet over the mirrors, a V from the waist to the neck
    for (const side of [-1, 1]) {
      const spine = [[0.008, 0.2, 0.114], [0.04, 0.29, 0.129], [0.078, 0.38, 0.132], [0.08, 0.45, 0.107], [0.042, 0.53, 0.062]];
      const curve = new THREE.CatmullRomCurve3(spine.map(([x, y, z]) => new THREE.Vector3(side * x, py + y, z)));
      const widthList = [0.01, 0.034, 0.05, 0.036, 0.014];
      const flat = new THREE.TubeGeometry(curve, rows(20), 1, 8, false);
      const spot = flat.attributes.position;
      const centre = new THREE.Vector3();
      for (let row = 0; row <= rows(20); row += 1) {
        curve.getPointAt(row / rows(20), centre);
        const wide = widthList[Math.min(4, Math.round((row / rows(20)) * 4))];
        for (let step = 0; step <= 8; step += 1) {
          const at = row * 9 + step;
          spot.setXYZ(at, centre.x + (spot.getX(at) - centre.x) * wide, centre.y + (spot.getY(at) - centre.y) * wide, centre.z + (spot.getZ(at) - centre.z) * 0.009);
        }
      }
      flat.computeVertexNormals();
      part.velvet.push(ride(flat, BONE.chest));
    }
  } else {
    part.tiles.push(loftRings(ringsThrough([[py + 0.04, 0.128, 0.098, 0], [py + 0.1, 0.104, 0.082, 0], [py + 0.19, 0.122, 0.098, 0.004], [py + 0.31, 0.15, 0.13, 0.018], [py + 0.37, 0.155, 0.11, 0.006],
                                            [py + 0.45, 0.163, 0.092, -0.006], [py + 0.5, 0.11, 0.07, -0.006], [py + 0.535, 0.05, 0.048, 0]], rows(34), weighTrunk), around, 0.12));
    part.brass.push(loftRings(ringsThrough([[py + 0.055, 0.12, 0.094, 0], [py + 0.07, 0.126, 0.1, 0], [py + 0.105, 0.11, 0.088, 0], [py + 0.115, 0.1, 0.08, 0]], 6, weighTrunk), around, 0.12));
  }
  part.velvet.push(loftRings(ringsThrough([[neck - 0.025, 0.062, 0.058, 0], [neck + 0.02, 0.045, 0.046, 0.002], [neck + 0.1, 0.043, 0.045, 0.008]], rows(8), (y) => blend(BONE.neck, BONE.head, neck + 0.09, y, 0.02)), around, 0.05));

  // The arms
  for (const [side, upper, fore, hand] of [[1, BONE.armL, BONE.foreL, BONE.handL], [-1, BONE.armR, BONE.foreR, BONE.handR]]) {
    const x = side * body.shoulder;
    const elbow = shoulderY - UPPER;
    const wrist = elbow - FORE;
    const thick = isMan ? 1 : 0.84;
    const weighArm = (y) => (y > shoulderY - 0.035 ? blend(upper, BONE.chest, shoulderY + 0.028, y, 0.05) : blend(fore, upper, elbow, y, 0.045));
    const rowList = [[wrist + 0.004, 0.026, 0.022], [wrist + 0.07, 0.033, 0.031], [elbow - 0.07, 0.044, 0.042], [elbow, 0.037, 0.038], [elbow + 0.1, 0.046, 0.048], [shoulderY - 0.09, 0.052, 0.054], [shoulderY - 0.01, 0.06, 0.062],
                     [shoulderY + 0.04, 0.046, 0.05], [shoulderY + 0.062, 0.008, 0.01]].map(([y, rx, rz]) => [y, rx * thick, rz * thick, 0]);
    part.tiles.push(loftRings(ringsThrough(rowList, rows(34), weighArm, x), Math.max(8, Math.round(22 * detail)), 0.047));
    part.velvet.push(loftRings(ringsThrough([[wrist - 0.008, 0.04 * thick, 0.035 * thick, 0], [wrist + 0.012, 0.035 * thick, 0.032 * thick, 0], [wrist + 0.04, 0.034 * thick, 0.032 * thick, 0]], 4, () => [[fore, 1]], x), 16, 0.035));
    // A hand: a flat palm, four fingers a little curled and a thumb
    const palm = new THREE.SphereGeometry(1, 14, 10).scale(0.018 * thick, 0.048 * thick, 0.036 * thick).translate(x, wrist - 0.042, 0.002);
    part.brass.push(ride(palm, hand));
    if (detail > 0.6) {
      for (let finger = 0; finger < 4; finger += 1) {
        const z = (finger - 1.5) * 0.0165 * thick;
        const long = [0.075, 0.09, 0.085, 0.064][finger] * thick;
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, wrist - 0.075, z), new THREE.Vector3(x, wrist - 0.075 - long * 0.62, z * 1.15), new THREE.Vector3(x - side * long * 0.36, wrist - 0.072 - long * 0.95, z * 1.3));
        part.brass.push(ride(new THREE.TubeGeometry(curve, 8, 0.0082 * thick, 7, false), hand), ride(new THREE.SphereGeometry(0.0082 * thick, 7, 6).translate(curve.v2.x, curve.v2.y, curve.v2.z), hand));
      }
      const thumb = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, wrist - 0.028, 0.022), new THREE.Vector3(x - side * 0.006, wrist - 0.06, 0.058), new THREE.Vector3(x - side * 0.022, wrist - 0.09, 0.056));
      part.brass.push(ride(new THREE.TubeGeometry(thumb, 8, 0.0098 * thick, 7, false), hand), ride(new THREE.SphereGeometry(0.0098 * thick, 7, 6).translate(thumb.v2.x, thumb.v2.y, thumb.v2.z), hand));
    }
  }

  // The legs
  const hipY = py - 0.04;
  const knee = hipY - THIGH;
  const sole = hipY - THIGH - SHIN - ANKLE;
  for (const [side, thigh, shin, foot] of [[1, BONE.thighL, BONE.shinL, BONE.footL], [-1, BONE.thighR, BONE.shinR, BONE.footR]]) {
    const x = side * body.hip;
    const weighLeg = (y) => (y > hipY - 0.1 ? blend(thigh, BONE.pelvis, hipY + 0.015, y, 0.075) : blend(shin, thigh, knee, y, 0.055));
    const rowList = isMan
      ? [[sole + 0.035, 0.1, 0.11, 0.014], [sole + 0.13, 0.078, 0.082, 0.006], [knee - 0.14, 0.058, 0.063, -0.006], [knee, 0.056, 0.061, 0], [knee + 0.14, 0.069, 0.074, 0], [hipY - 0.1, 0.084, 0.092, -0.004], [hipY + 0.01, 0.082, 0.096, -0.01], [hipY + 0.06, 0.04, 0.05, -0.01]]
      : [[sole + 0.085, 0.031, 0.032, 0], [knee - 0.16, 0.047, 0.051, -0.008], [knee, 0.043, 0.046, 0.002], [knee + 0.16, 0.053, 0.056, 0], [hipY - 0.08, 0.062, 0.066, -0.004], [hipY + 0.01, 0.062, 0.07, -0.008], [hipY + 0.05, 0.035, 0.045, -0.008]];
    part.velvet.push(loftRings(ringsThrough(rowList, rows(40), weighLeg, x), Math.max(8, Math.round(26 * detail)), 0.07));
    if (isMan) {                                               // a brass stripe down the outer side
      const stripe = rowList.slice(0, 7).map(([y, rx, , z]) => new THREE.Vector3(x + side * (rx + 0.001), y, z));
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripe), rows(40), 0.007, 6, false);
      const made = ride(tube, thigh);
      const spot = made.attributes.position;
      for (let index = 0; index < spot.count; index += 1) {
        const list = weighLeg(spot.getY(index));
        made.attributes.skinIndex.setXYZW(index, list[0][0], list[1][0], 0, 0);
        made.attributes.skinWeight.setXYZW(index, list[0][1], list[1][1], 0, 0);
      }
      part.brass.push(made);
    }
    // The shoe: along z, round at the toe, and the woman's on a heel
    const shoeRows = isMan ? [[-0.075, 0.012, 0.012, 0.05], [-0.06, 0.042, 0.038, 0.046], [-0.01, 0.047, 0.05, 0.05], [0.055, 0.05, 0.038, 0.04], [0.13, 0.047, 0.027, 0.029], [0.182, 0.026, 0.017, 0.022], [0.192, 0.004, 0.004, 0.022]]
      : [[-0.064, 0.008, 0.008, 0.075], [-0.05, 0.031, 0.022, 0.072], [-0.01, 0.035, 0.038, 0.066], [0.05, 0.038, 0.026, 0.037], [0.11, 0.035, 0.018, 0.019], [0.15, 0.015, 0.011, 0.014], [0.158, 0.003, 0.003, 0.014]];
    const shoe = loftRings(shoeRows.map(([z, rx, ry, high]) => ({y: z, rx, rz: ry, z: -high, w: [[foot, 1]]})), Math.max(8, Math.round(18 * detail)), 0.04);
    shoe.rotateX(Math.PI / 2).translate(x, sole, 0);
    part.brass.push(shoe);
    if (!isMan) part.brass.push(ride(new THREE.CylinderGeometry(0.014, 0.008, 0.075, 8).translate(x, sole + 0.037, -0.046), foot));
    else part.velvet.push(ride(new THREE.BoxGeometry(0.085, 0.022, 0.21).translate(x, sole + 0.012, 0.045), foot));
  }

  // The skirt of the gown: mirrors in gores that flare and swing, carried by the pelvis above and by the thighs and the hem's own bone below
  if (!isMan) {
    const top = py + 0.065;
    const low = knee - 0.09;
    const skirtRing = (down, out = 0) => {
      const wide = 0.128 + Math.sin(Math.min(1, down * 2.6) * Math.PI / 2) * 0.078 + smooth(0.35, 1, down) ** 1.4 * 0.13 + out;
      return {y: mix(top, low, down), rx: wide, rz: wide * mix(0.82, 0.95, down), w: [[BONE.pelvis, 1]], down};
    };
    const round = Math.max(12, Math.round(72 * detail));
    // Folds in gores, and each point carried by the pelvis above, lower down by the thigh on its side
    const hang = (ringList) => {
      const made = loftRings(ringList, round, 0.19);
      const spot = made.attributes.position;
      for (let index = 0; index < spot.count; index += 1) {
        const down = ringList[Math.floor(index / (round + 1))].down;
        const angle = ((index % (round + 1)) / round) * Math.PI * 2;
        const fold = 1 + Math.sin(angle * 11) * 0.075 * smooth(0.25, 1, down);
        spot.setX(index, spot.getX(index) * fold);
        spot.setZ(index, spot.getZ(index) * fold);
        const loose = smooth(0.05, 0.62, down);
        const left = smooth(-0.6, 0.6, Math.cos(angle));
        made.attributes.skinIndex.setXYZW(index, BONE.pelvis, BONE.hem, BONE.thighL, BONE.thighR);
        made.attributes.skinWeight.setXYZW(index, 1 - loose * 0.96, loose * 0.16, loose * 0.8 * left, loose * 0.8 * (1 - left));
      }
      made.computeVertexNormals();
      return made;
    };
    const count = rows(30);
    part.tiles.push(hang(Array.from({length: count + 1}, (_, number) => skirtRing(1 - number / count))));
    part.brass.push(hang([skirtRing(1, -0.002), skirtRing(0.985, 0.008), skirtRing(0.965, 0.001)]));
  }

  // The head: a smooth mirror without a face, and hair worked in metal
  const headY = neck + 0.195;
  const egg = new THREE.SphereGeometry(1, Math.round(44 * Math.max(0.4, detail)), Math.round(34 * Math.max(0.4, detail)));
  const eggSpot = egg.attributes.position;
  for (let index = 0; index < eggSpot.count; index += 1) {
    const [x, y, z] = [eggSpot.getX(index), eggSpot.getY(index), eggSpot.getZ(index)];
    const narrow = 1 - smooth(0.1, -1, y) * 0.34;
    eggSpot.setXYZ(index, x * 0.09 * narrow * (isMan ? 1 : 0.94), headY + y * (isMan ? 0.122 : 0.115), (z * 0.105 * (z > 0 ? narrow ** 0.4 : narrow)) + 0.012);
  }
  egg.computeVertexNormals();
  part.mirror.push(ride(egg, BONE.head));
  const hairShell = (rx, ry, rz, up, back, curl) => {
    const shell = new THREE.SphereGeometry(1, Math.round(56 * Math.max(0.4, detail)), Math.round(34 * Math.max(0.4, detail)));
    const spot = shell.attributes.position;
    for (let index = 0; index < spot.count; index += 1) {
      const [x, y, z] = [spot.getX(index), spot.getY(index), spot.getZ(index)];
      const groove = 1 + Math.sin(Math.atan2(x, z) * 19 + y * 5) * 0.028 * curl;
      const open = z > 0.25 ? smooth(0.25, 0.8, z) * smooth(0.62, 0.2, y) : 0;           // the face stays clear
      const quiff = isMan ? smooth(0.2, 1, z) * smooth(0.3, 1, y) * 0.3 : 0;
      spot.setXYZ(index, x * rx * groove, headY + up + y * ry * groove * (1 + quiff) + open * 0.075, back + z * rz * groove * (1 + quiff * 0.5) - open * 0.065);
    }
    shell.computeVertexNormals();
    return ride(shell, BONE.head);
  };
  if (isMan) part.hair.push(hairShell(0.102, 0.087, 0.113, 0.058, -0.004, 1));
  else {
    part.hair.push(hairShell(0.128, 0.126, 0.125, 0.026, -0.022, 1.3));
    for (const side of [-1, 1]) part.hair.push(ride(new THREE.TorusGeometry(0.048, 0.02, 10, 28, Math.PI * 1.55).rotateY(Math.PI / 2 - side * 0.35).translate(side * 0.092, headY - 0.085, -0.01), BONE.head));
    part.brass.push(ride(new THREE.TorusGeometry(0.02, 0.0045, 8, 24).rotateY(Math.PI / 2).translate(0.094, headY - 0.05, 0.035), BONE.head),
                    ride(new THREE.TorusGeometry(0.02, 0.0045, 8, 24).rotateY(Math.PI / 2).translate(-0.094, headY - 0.05, 0.035), BONE.head));
  }

  return part;
}

// 3. The skeleton in a pose

const vector = () => new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const BACK = new THREE.Vector3(0, 0, -1);
const FRONT = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

// The frame of a limb's bone: from its joint along `way`, turned so that `pole` shows where the middle joint points
function limbFrame(into, origin, way, pole) {
  const y = way.clone().negate().normalize();
  const z = pole.clone().addScaledVector(y, -pole.dot(y));
  if (z.lengthSq() < 1e-6) z.set(1, 0, 0).addScaledVector(y, -y.x);
  z.normalize();

  return into.makeBasis(vector().crossVectors(y, z), y, z).setPosition(origin);
}

// Two bones from `root` to `goal`: where the middle joint and the end lie
function reach(root, goal, first, second, pole) {
  const way = goal.clone().sub(root);
  const far = clamp(way.length(), Math.abs(first - second) + 0.01, (first + second) * 0.999);
  way.normalize();
  const along = (first * first - second * second + far * far) / (2 * far);
  const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize();
  const middle = root.clone().addScaledVector(way, along).addScaledVector(side, Math.sqrt(Math.max(0, first * first - along * along)));

  return [middle, root.clone().addScaledVector(way, far)];
}

const turnOf = (pitch, yaw, roll) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ"));
const frameOf = (into, origin, turn) => into.compose(origin, turn, new THREE.Vector3(1, 1, 1));

// The joint frames of a pose, for a figure of this kind
function solvePose(kind, pose, frameList) {
  const body = BODIES[kind];
  const turn = turnOf(0, pose.turn, 0);
  const pelvisTurn = turnOf(pose.pr[0], pose.pr[1] + pose.turn, pose.pr[2]);
  const chestTurn = turnOf(pose.cr[0], pose.cr[1] + pose.turn, pose.cr[2]);
  const headTurn = turnOf(pose.hr[0], pose.hr[1] + pose.turn, pose.hr[2]);
  const pelvis = new THREE.Vector3(pose.p[0], 0, pose.p[2]).applyQuaternion(turn);
  pelvis.y = body.pelvisY + pose.p[1];

  // 1. The feet stay where the pose puts them; the pelvis comes down as far as the legs need
  const feet = [[pose.fl, 1], [pose.fr, -1]].map(([foot, side]) => {
    const spot = new THREE.Vector3(foot[0], 0, foot[1]).applyQuaternion(turn);
    spot.y = ANKLE + foot[3];
    return {side, spot, yaw: foot[2] + pose.turn, down: foot[4] ?? 0};
  });
  const hipFrom = (side) => new THREE.Vector3(side * body.hip, -0.04, 0).applyQuaternion(pelvisTurn).add(pelvis);
  for (const {side, spot} of feet) {
    const hip = hipFrom(side);
    const flat = Math.hypot(hip.x - spot.x, hip.z - spot.z);
    const most = spot.y + Math.sqrt(Math.max(0.04, ((THIGH + SHIN) * 0.997) ** 2 - flat * flat));
    if (hip.y > most) pelvis.y -= hip.y - most;
  }

  // 2. The trunk and the head
  const spineTurn = pelvisTurn.clone().slerp(chestTurn, 0.5);
  const waist = new THREE.Vector3(0, 0.1, 0).applyQuaternion(pelvisTurn).add(pelvis);
  const chest = new THREE.Vector3(0, 0.17, 0).applyQuaternion(spineTurn).add(waist);
  const neck = new THREE.Vector3(0, 0.26, 0).applyQuaternion(chestTurn).add(chest);
  const neckTurn = chestTurn.clone().slerp(headTurn, 0.5);
  const headSpot = new THREE.Vector3(0, 0.09, 0).applyQuaternion(neckTurn).add(neck);
  frameOf(frameList[BONE.pelvis], pelvis, pelvisTurn);
  frameOf(frameList[BONE.spine], waist, spineTurn);
  frameOf(frameList[BONE.chest], chest, chestTurn);
  frameOf(frameList[BONE.neck], neck, neckTurn);
  frameOf(frameList[BONE.head], headSpot, headTurn);

  // 3. The arms
  for (const [side, hand, pole, upper, fore, wrist] of [[1, pose.l, pose.le, BONE.armL, BONE.foreL, BONE.handL], [-1, pose.r, pose.re, BONE.armR, BONE.foreR, BONE.handR]]) {
    const shoulder = new THREE.Vector3(side * body.shoulder, 0.2, 0).applyQuaternion(chestTurn).add(chest);
    const goal = new THREE.Vector3(...hand).multiplyScalar(UPPER + FORE).applyQuaternion(chestTurn).add(shoulder);
    const out = new THREE.Vector3(...pole).normalize().applyQuaternion(chestTurn);
    const [elbow, end] = reach(shoulder, goal, UPPER, FORE, out);
    limbFrame(frameList[upper], shoulder, elbow.clone().sub(shoulder), out);
    limbFrame(frameList[fore], elbow, end.clone().sub(elbow), out);
    limbFrame(frameList[wrist], end, end.clone().sub(elbow), out);
  }

  // 4. The legs and the shoes
  for (const {side, spot, yaw, down} of feet) {
    const hip = hipFrom(side);
    const ahead = new THREE.Vector3(Math.sin(yaw) + side * 0.12 * Math.cos(yaw), 0, Math.cos(yaw) - side * 0.12 * Math.sin(yaw));
    const [knee, ankle] = reach(hip, spot, THIGH, SHIN, ahead);
    const [thigh, shin, foot] = side > 0 ? [BONE.thighL, BONE.shinL, BONE.footL] : [BONE.thighR, BONE.shinR, BONE.footR];
    limbFrame(frameList[thigh], hip, knee.clone().sub(hip), ahead);
    limbFrame(frameList[shin], knee, ankle.clone().sub(knee), ahead);
    frameOf(frameList[foot], ankle, turnOf(down, yaw, 0));
  }

  // 5. The hem of the gown: swings behind the hips and flares when the figure turns
  const flare = 1 + (pose.flare ?? 0);
  frameList[BONE.hem].compose(new THREE.Vector3(pelvis.x - (pose.sway?.[0] ?? 0), pelvis.y + (pose.flare ?? 0) * 0.12, pelvis.z - (pose.sway?.[1] ?? 0)),
                              turnOf(pose.pr[0] * 0.3, pose.pr[1] * 0.4 + pose.turn, pose.pr[2] * 0.3), new THREE.Vector3(flare, 1, flare));
}

// The rest pose, from which the shapes were made
function restFrames(kind) {
  const body = BODIES[kind];
  const py = body.pelvisY;
  const shoulderY = py + 0.47;
  const hipY = py - 0.04;
  const list = BONES.map(() => new THREE.Matrix4());
  const at = (x, y) => new THREE.Vector3(x, y, 0);
  for (const [name, y] of [["pelvis", py], ["spine", py + 0.1], ["chest", py + 0.27], ["neck", py + 0.53], ["head", py + 0.62], ["hem", py]]) list[BONE[name]].setPosition(0, y, 0);
  for (const [side, upper, fore, hand, thigh, shin, foot] of [[1, "armL", "foreL", "handL", "thighL", "shinL", "footL"], [-1, "armR", "foreR", "handR", "thighR", "shinR", "footR"]]) {
    limbFrame(list[BONE[upper]], at(side * body.shoulder, shoulderY), DOWN, BACK);
    limbFrame(list[BONE[fore]], at(side * body.shoulder, shoulderY - UPPER), DOWN, BACK);
    limbFrame(list[BONE[hand]], at(side * body.shoulder, shoulderY - UPPER - FORE), DOWN, BACK);
    limbFrame(list[BONE[thigh]], at(side * body.hip, hipY), DOWN, FRONT);
    limbFrame(list[BONE[shin]], at(side * body.hip, hipY - THIGH), DOWN, FRONT);
    list[BONE[foot]].setPosition(side * body.hip, hipY - THIGH - SHIN, 0);
  }

  return list;
}

// One figure. `detail` 1 for the ones near the lens, lower for those in far rooms
export function buildDancer(kind, {look = 0, detail = 1, materials = buildDancerMaterials(kind, look)} = {}) {
  const group = new THREE.Group();
  const boneList = BONES.map(() => {
    const bone = new THREE.Bone();
    bone.matrixAutoUpdate = false;
    group.add(bone);
    return bone;
  });
  const skeleton = new THREE.Skeleton(boneList, restFrames(kind).map((frame) => frame.clone().invert()));
  const meshList = Object.entries(shapeFigure(kind, detail)).map(([name, list]) => {
    const mesh = new THREE.SkinnedMesh(mergeGeometries(list), materials[name]);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  });
  const frameList = BONES.map(() => new THREE.Matrix4());
  group.scale.setScalar(BODIES[kind].size);

  return {kind, group, materials, meshList, skeleton,
    pose(pose) {
      solvePose(kind, pose, frameList);
      boneList.forEach((bone, number) => {
        bone.matrix.copy(frameList[number]);
        bone.matrixWorldNeedsUpdate = true;
      });
    }};
}

// 4. The moves. Each key is the pose on one beat; a move is danced in blocks of eight beats

const STAND = {p: [0, -0.015, 0], pr: [0, 0, 0], cr: [0, 0, 0], hr: [0, 0, 0], turn: 0, l: [0.16, -0.95, 0.06], le: [0.5, 0, -1], r: [-0.16, -0.95, 0.06], re: [-0.5, 0, -1],
               fl: [0.14, 0.01, 0.2, 0, 0], fr: [-0.14, 0.01, -0.2, 0, 0], flare: 0};
const key = (changes) => ({...STAND, ...changes});
const flip = ([x, y, z]) => [-x, y, z];
const flipFoot = ([x, z, turn, lift, down = 0]) => [-x, z, -turn, lift, down];
const flipTurn = ([pitch, yaw, roll]) => [pitch, -yaw, -roll];
// The same key, left and right changed over
const mirrored = (one) => ({...one, p: flip(one.p), pr: flipTurn(one.pr), cr: flipTurn(one.cr), hr: flipTurn(one.hr), turn: -one.turn, l: flip(one.r), le: flip(one.re), r: flip(one.l), re: flip(one.le),
                            fl: flipFoot(one.fr), fr: flipFoot(one.fl)});
const HIP_HAND = {l: [0.04, -0.62, 0.08], le: [1, 0.1, -0.25]};
const WIDE = {fl: [0.24, 0, 0.3, 0, 0], fr: [-0.24, 0, -0.3, 0, 0]};

function buildMoves() {
  const pointUp = key({...WIDE, ...HIP_HAND, p: [0.085, -0.04, 0], pr: [0, -0.12, 0.13], cr: [-0.08, -0.22, -0.13], hr: [-0.22, -0.5, -0.05], r: [-0.62, 0.74, 0.22], re: [-1, -0.3, -0.2]});
  const pointDown = key({...WIDE, ...HIP_HAND, p: [-0.085, -0.075, 0.01], pr: [0.05, 0.22, -0.11], cr: [0.14, 0.34, 0.12], hr: [0.22, 0.35, 0.08], r: [0.62, -0.62, 0.46], re: [-1, 0, 0.2]});
  const rollA = key({p: [0.09, -0.07, 0], pr: [0, 0.1, 0.12], cr: [0.12, -0.2, -0.1], hr: [0.05, 0.15, 0.12], l: [-0.3, -0.18, 0.6], le: [1, -0.2, 0], r: [0.3, -0.42, 0.52], re: [-1, -0.2, 0], fl: [0.16, 0, 0.25, 0, 0], fr: [-0.2, 0.05, -0.3, 0.035, 0.45]});
  const rollB = key({p: [-0.09, -0.07, 0], pr: [0, -0.1, -0.12], cr: [0.1, 0.2, 0.1], hr: [0.05, -0.15, -0.12], l: [-0.3, -0.42, 0.52], le: [1, -0.2, 0], r: [0.3, -0.18, 0.6], re: [-1, -0.2, 0], fl: [0.2, 0.05, 0.3, 0.035, 0.45], fr: [-0.16, 0, -0.25, 0, 0]});
  const hustleA = key({p: [0.02, -0.06, 0.09], pr: [0.05, -0.25, 0.08], cr: [0.02, 0.22, -0.07], hr: [0, 0.1, 0], fl: [0.11, 0.3, 0.1, 0, 0], fr: [-0.14, -0.08, -0.4, 0, 0], l: [0.35, -0.5, -0.35], le: [0.6, 0, -1], r: [-0.2, -0.25, 0.7], re: [-1, -0.6, 0]});
  const hustleB = key({p: [0, -0.03, 0], pr: [0, 0, -0.06], cr: [0, 0, 0.05], l: [0.55, -0.35, 0.4], le: [1, -0.5, -0.5], r: [-0.55, -0.35, 0.4], re: [-1, -0.5, -0.5]});
  const hustleC = key({p: [-0.02, -0.06, -0.09], pr: [-0.02, 0.25, -0.08], cr: [0.08, -0.22, 0.07], hr: [0, -0.1, 0], fl: [0.14, 0.08, 0.4, 0, 0], fr: [-0.11, -0.3, -0.1, 0, 0.5], l: [0.2, -0.25, 0.7], le: [1, -0.6, 0], r: [-0.35, -0.5, -0.35], re: [-0.6, 0, -1]});
  const pivot = {fr: [-0.02, 0, -0.1, 0, 0.25], fl: [0.14, -0.04, 0.3, 0.09, 0.5], p: [-0.02, 0.0, 0]};
  const open = key({p: [0.07, -0.1, 0], pr: [0, -0.3, 0.1], cr: [0.06, -0.35, -0.08], hr: [0, 0.3, 0], l: [0.95, 0.05, 0.25], le: [0.3, -1, -0.3], r: [-0.95, 0.05, 0.25], re: [-0.3, -1, -0.3], ...WIDE});
  const twirl = (turn) => key({...pivot, turn, flare: 0.3, l: [0.02, -0.28, 0.42], le: [1, -0.3, -0.2], r: [-0.12, 0.93, 0.05], re: [-1, 0, 0.2], cr: [-0.05, 0, -0.04]});
  const finish = key({p: [-0.1, -0.09, 0], pr: [0, 0.25, -0.13], cr: [-0.1, -0.15, 0.1], hr: [-0.2, -0.35, 0], l: [0.9, 0.42, 0.1], le: [0, -1, -0.3], r: [-0.6, -0.55, 0.15], re: [-1, 0, -0.5], fl: [0.36, 0.08, 0.7, 0, 0.35], fr: [-0.12, -0.02, -0.25, 0, 0], flare: 0.12});
  const bumpA = key({p: [0.13, -0.07, 0], pr: [0, 0.15, 0.2], cr: [0, -0.12, -0.16], hr: [0, 0, 0.12], l: [0.6, 0.3, 0.1], le: [1, -1, 0.1], r: [-0.28, 0.5, 0.18], re: [-1, -0.4, 0.1], ...WIDE});
  const bumpB = key({p: [0, -0.02, 0.085], pr: [-0.14, -0.1, 0], cr: [0.12, 0.1, 0], hr: [-0.12, 0, 0], l: [0.45, 0.55, 0.2], le: [1, -0.6, 0], r: [-0.45, 0.55, 0.2], re: [-1, -0.6, 0], ...WIDE});
  const bumpD = key({p: [0, -0.15, -0.09], pr: [0.22, 0, 0], cr: [0.05, 0, 0], hr: [0.14, 0, 0], l: [0.5, -0.45, 0.45], le: [1, 0, -0.6], r: [-0.5, -0.45, 0.45], re: [-1, 0, -0.6], ...WIDE});
  const slideA = key({p: [0.2, -0.12, 0], pr: [0, 0.2, -0.04], cr: [0.05, -0.1, -0.14], hr: [0, 0.45, 0], fl: [0.46, 0.02, 0.55, 0, 0], fr: [-0.16, -0.02, -0.1, 0, 0.4], l: [0.92, 0.12, 0.3], le: [0.2, -1, -0.3], r: [0.3, -0.15, 0.62], re: [-1, -0.3, 0]});
  const slideB = key({p: [0.27, -0.04, 0], pr: [0, 0.05, 0.08], cr: [-0.06, 0.05, -0.06], hr: [-0.1, 0.2, 0], fl: [0.46, 0.02, 0.4, 0, 0], fr: [0.2, -0.04, -0.1, 0, 0.55], l: [0.7, 0.6, 0.2], le: [0.4, -1, -0.3], r: [-0.45, -0.7, 0.2], re: [-1, 0, -0.6]});
  const kickSet = key({p: [0.09, -0.12, 0], pr: [0.08, -0.15, 0.08], cr: [0.16, 0.2, -0.05], l: [0.3, -0.45, 0.6], le: [1, -0.3, -0.3], r: [-0.3, -0.45, 0.6], re: [-1, -0.3, -0.3], fr: [-0.12, -0.14, -0.1, 0.06, 0.6]});
  const kick = key({p: [0.11, -0.03, -0.05], pr: [-0.12, -0.3, 0.1], cr: [-0.16, 0.15, -0.05], hr: [0.12, 0, 0], l: [0.9, 0.28, 0.2], le: [0.2, -1, -0.3], r: [-0.9, 0.28, 0.2], re: [-0.2, -1, -0.3], fr: [-0.02, 0.62, 0.05, 0.52, 0.6]});
  const clapHigh = key({p: [-0.09, -0.04, 0], pr: [0, 0.1, -0.13], cr: [-0.1, 0.25, 0.14], hr: [-0.2, 0.4, 0], l: [0.2, 0.74, 0.4], le: [1, -0.2, -0.2], r: [-0.84, 0.72, 0.4], re: [-1, -0.2, -0.2], fl: [0.3, 0.02, 0.4, 0, 0.35], fr: [-0.14, 0, -0.15, 0, 0]});
  // the two hands of the high clap must meet, so the right one reaches across to the left
  clapHigh.r = [0.83, 0.73, 0.4];
  const clapLow = key({p: [0, -0.1, 0], pr: [0.08, 0, 0], cr: [0.18, 0, 0], hr: [0.15, 0, 0], l: [0.55, -0.55, 0.3], le: [1, 0, -0.5], r: [-0.55, -0.55, 0.3], re: [-1, 0, -0.5]});
  const low = {fl: [0.44, 0.02, 0.7, 0, 0], fr: [-0.44, -0.02, -0.7, 0, 0]};
  const sweepA = key({...low, p: [-0.16, -0.24, 0], pr: [0.1, -0.3, 0.06], cr: [0.3, -0.5, 0.05], hr: [0.1, -0.3, 0], l: [0.55, 0.35, -0.55], le: [1, 0, -0.3], r: [-0.35, -0.82, 0.4], re: [-1, 0, -0.3]});
  const sweepB = key({...low, p: [0.14, -0.14, 0], pr: [0, 0.25, -0.08], cr: [-0.12, 0.45, -0.14], hr: [-0.25, 0.3, 0], l: [0.45, -0.7, -0.35], le: [0.4, 0, -1], r: [-0.55, 0.82, 0.1], re: [-1, -0.4, 0]});
  const stepOut = key({p: [0.02, -0.08, 0.13], pr: [0.1, 0.18, 0.05], cr: [0.16, -0.25, -0.1], hr: [0, 0.2, -0.1], fl: [0.14, 0.34, 0.2, 0, 0], fr: [-0.16, -0.08, -0.35, 0, 0], l: [0.42, -0.4, -0.3], le: [0.7, 0, -1], r: [-0.28, -0.35, 0.55], re: [-0.9, -0.3, -0.6]});
  const stepBack = key({p: [-0.02, -0.07, -0.12], pr: [-0.06, -0.18, -0.05], cr: [-0.04, 0.25, 0.1], hr: [0, -0.2, 0.1], fl: [0.16, 0.06, 0.35, 0, 0.3], fr: [-0.14, -0.34, -0.2, 0, 0], l: [0.28, -0.35, 0.55], le: [0.9, -0.3, -0.6], r: [-0.42, -0.4, -0.3], re: [-0.7, 0, -1]});
  const swimA = key({...WIDE, p: [0.09, -0.08, 0], pr: [0.05, 0.1, 0.11], cr: [0.2, -0.35, -0.1], hr: [-0.1, 0.1, 0], l: [0.25, 0.42, 0.85], le: [1, -0.5, 0], r: [-0.45, -0.3, -0.55], re: [-0.6, 0.3, -1]});
  const swimB = mirrored(swimA);
  const shimmy = (share) => key({p: [share * 0.05, -0.16, 0], pr: [0.06, share * 0.2, share * 0.05], cr: [0.22, -share * 0.38, -share * 0.12], hr: [-0.1, share * 0.1, share * 0.1], l: [0.62, -0.2, 0.45 + share * 0.25], le: [0.8, -1, -0.2],
                                 r: [-0.62, -0.2, 0.45 - share * 0.25], re: [-0.8, -1, -0.2], fl: [0.24, 0.16, 0.35, 0, 0], fr: [-0.24, -0.16, -0.45, 0, 0]});

  return [
    {name: "point", keys: [pointUp, pointDown]},
    {name: "roll", keys: [rollA, rollB]},
    {name: "hustle", keys: [hustleA, hustleB, hustleC, hustleB]},
    {name: "spin", keys: [open, twirl(2.09), twirl(4.19), twirl(0), finish, finish, open, key({...WIDE, p: [0, -0.1, 0]})]},
    {name: "bump", keys: [bumpA, bumpB, mirrored(bumpA), bumpD]},
    {name: "slide", keys: [slideA, slideB, mirrored(slideA), mirrored(slideB)]},
    {name: "kick", keys: [kickSet, kick, kickSet, key({p: [0, -0.06, 0]}), mirrored(kickSet), mirrored(kick), mirrored(kickSet), key({p: [0, -0.06, 0]})]},
    {name: "clap", keys: [clapHigh, clapLow, mirrored(clapHigh), clapLow]},
    {name: "sweep", keys: [sweepA, sweepB, mirrored(sweepA), mirrored(sweepB)]},
    {name: "busstop", keys: [stepOut, key({p: [0, -0.03, 0], l: [0.45, -0.3, 0.45], r: [-0.45, -0.3, 0.45], le: [0.6, -0.6, -0.6], re: [-0.6, -0.6, -0.6]}), stepBack, key({p: [0, -0.03, 0]})]},
    {name: "swim", keys: [swimA, swimB]},
    {name: "shimmy", keys: [shimmy(1), shimmy(-1)]},
  ];
}

export const MOVES = buildMoves();

// Close and slow, the two facing each other 0.42 m apart: his hands at her waist, hers on his shoulders
function slowKey(kind, side) {
  const isMan = kind === "man";
  return key({p: [side * 0.055, -0.04, 0], pr: [0, side * 0.07, side * 0.07], cr: [0.02, -side * 0.04, -side * 0.035], hr: [isMan ? 0.12 : -0.1, isMan ? 0.3 : -0.25, isMan ? 0.08 : -0.12 + side * 0.03],
              l: isMan ? [-0.02, -0.52, 0.66] : [-0.03, 0.02, 0.62], le: [1, -0.8, 0], r: isMan ? [0.02, -0.52, 0.66] : [0.03, 0.02, 0.62], re: [-1, -0.8, 0],
              fl: [0.11, side > 0 ? 0.04 : -0.02, 0.15, 0, 0], fr: [-0.11, side > 0 ? -0.02 : 0.04, -0.15, 0, 0]});
}

// The man dips the woman: he lunges and bends over her, she lies back on his arm
function dipKey(kind) {
  if (kind === "man") return key({p: [0, -0.2, 0.06], pr: [0.18, 0, 0], cr: [0.45, 0, 0.06], hr: [0.3, 0, 0], l: [0.0, -0.45, 0.85], le: [1, -0.5, 0], r: [-0.75, 0.6, -0.1], re: [-1, -0.5, -0.3],
                                  fl: [0.16, 0.38, 0.2, 0, 0], fr: [-0.2, -0.36, -0.5, 0, 0]});
  return key({p: [0, -0.14, -0.04], pr: [-0.3, 0, 0], cr: [-0.85, 0, -0.1], hr: [-0.45, 0.2, 0], l: [0.0, 0.55, 0.45], le: [1, -0.3, 0], r: [-0.55, 0.75, -0.3], re: [-1, -0.3, -0.3],
              fl: [0.13, 0.02, 0.15, 0, 0], fr: [-0.12, 0.34, -0.1, 0.12, 0.6]});
}

const hash = (one, two = 0) => {
  const value = Math.sin(one * 127.1 + two * 311.7 + 17.3) * 43758.5453;
  return value - Math.floor(value);
};

// Which move a dancer does in a block of eight beats. Two partners (ids 2n and 2n + 1) never do the same one
export function moveOf(block, id) {
  const pair = Math.floor(id / 2);
  const first = Math.floor(hash(block, pair * 2 + 1) * MOVES.length);
  if (id % 2 === 0) return first;
  return (first + 1 + Math.floor(hash(block, pair + 40) * (MOVES.length - 1))) % MOVES.length;
}

function danceKey(beat, id, move) {
  const block = Math.floor(beat / 8);
  const chosen = MOVES[move ?? moveOf(block, id)];
  return chosen.keys[((beat % chosen.keys.length) + chosen.keys.length) % chosen.keys.length];
}

const mixList = (one, two, share) => one.map((value, place) => mix(value, two[place] ?? value, share));
const mixAngle = (one, two, share) => one + (((two - one + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * share;

// Between two keys. A foot that changes its place is lifted on the way; one that stays does not move at all
function between(one, two, share) {
  const foot = (from, to) => {
    const made = mixList(from, to, share);
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    made[3] += Math.min(0.1, far * 0.45 + Math.abs(to[2] - from[2]) * 0.03) * Math.sin(Math.PI * share);
    return made;
  };
  return {p: mixList(one.p, two.p, share), pr: mixList(one.pr, two.pr, share), cr: mixList(one.cr, two.cr, share), hr: mixList(one.hr, two.hr, share), turn: mixAngle(one.turn, two.turn, share),
          l: mixList(one.l, two.l, share), le: mixList(one.le, two.le, share), r: mixList(one.r, two.r, share), re: mixList(one.re, two.re, share), fl: foot(one.fl, two.fl), fr: foot(one.fr, two.fr),
          flare: mix(one.flare, two.flare, share)};
}

// The pose at a moment. `beat` is the beat's number with the share of it that has passed; the body arrives on each beat
export function readPose(kind, beat, {id = 0, mood = "dance", move, dip = 0, still = STAND} = {}) {
  if (mood === "stand") return still;
  if (mood === "slow") {
    const half = beat / 2;
    const number = Math.floor(half);
    const share = smooth(0, 1, half - number);
    const made = between(slowKey(kind, number % 2 ? 1 : -1), slowKey(kind, number % 2 ? -1 : 1), share);
    return dip > 0 ? between(made, dipKey(kind), dip) : made;
  }
  const number = Math.floor(beat);
  const share = beat - number;
  const eased = smooth(0.12, 1, share);
  const made = between(danceKey(number, id, move), danceKey(number + 1, id, move), eased);
  // The weight goes into the floor on each beat; hips and shoulders work against each other, and the gown lags behind the hips
  made.p[1] -= DIP_M * Math.cos(Math.PI * share) ** 2;
  const groove = Math.cos(Math.PI * beat);
  made.pr[2] += groove * 0.035;
  made.cr[2] -= groove * 0.05;
  made.hr[0] += Math.cos(Math.PI * 2 * beat) * 0.05;
  const before = between(danceKey(number - 1, id, move), danceKey(number, id, move), smooth(0.12, 1, clamp(share + 0.65)));
  made.sway = [(made.p[0] - before.p[0]) * 0.5 + groove * 0.02, (made.p[2] - before.p[2]) * 0.5];
  made.flare += Math.abs(Math.sin(Math.PI * eased)) * 0.035;

  return dip > 0 ? between(made, dipKey(kind), dip) : made;
}

// Places a dancer and draws them at a moment
export function placeDancer(figure, beat, {x = 0, y = 0, z = 0, yaw = 0, upside = false, ...how} = {}) {
  figure.group.position.set(x, y, z);
  figure.group.rotation.set(0, yaw, upside ? Math.PI : 0);
  figure.pose(readPose(figure.kind, beat, how));
}

// 5. Still figures for the far rooms: each a fixed pose with few faces, to be drawn many times over
export function bakeCrowd(count, detail = 0.28) {
  const materials = {man: buildDancerMaterials("man", 0), woman: buildDancerMaterials("woman", 0)};

  return Array.from({length: count}, (_, number) => {
    const kind = number % 2 ? "woman" : "man";
    const figure = buildDancer(kind, {detail, materials: materials[kind]});
    const move = MOVES[(number * 5 + 1) % MOVES.length];
    figure.pose(move.keys[number % move.keys.length]);
    figure.group.updateMatrixWorld(true);
    figure.skeleton.update();
    const materialList = [];
    const geometryList = figure.meshList.map((mesh) => {
      const geometry = mesh.geometry.clone();
      const spot = geometry.attributes.position;
      const point = vector();
      for (let index = 0; index < spot.count; index += 1) {
        point.fromBufferAttribute(spot, index);
        mesh.applyBoneTransform(index, point);
        spot.setXYZ(index, point.x, point.y, point.z);
      }
      geometry.deleteAttribute("skinIndex");
      geometry.deleteAttribute("skinWeight");
      geometry.computeVertexNormals();
      materialList.push(mesh.material);
      return geometry;
    });
    const geometry = mergeGeometries(geometryList, true);
    geometry.scale(figure.group.scale.x, figure.group.scale.y, figure.group.scale.z);

    return {kind, geometry, materials: materialList};
  });
}
