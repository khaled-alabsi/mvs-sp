// The houses, trees and small things of the effect `downhill`, each a few instanced meshes: tall tiled houses with shutters, an arcaded house
// with a balcony, a tower house, a mountain chalet, a coast house with awnings, a night house with lit windows; cypresses, olives, pines,
// vine rows, wheat, rocks, market stalls, street lamps. No plain block among them: every house has a roof with eaves and something that juts out.
import * as THREE from "three";
import {ball, bar, box, buildBin, can, lamp, lathe, matte, ring, tube} from "./pinball-shapes.js";
import {foliage, plaster, tiles} from "./downhill-skins.js";

// the paints of a house: its wall takes a colour for each copy
function paints() {
  const skin = plaster([0.24, 0.24]);
  const tile = tiles([1.3, 1.6]);
  return {wall: matte(0xffffff, {roughness: 0.92, map: skin.map, normalMap: skin.normalMap}), roof: matte(0xd4542e, {roughness: 0.68, map: tile.map, normalMap: tile.normalMap}),
          trim: matte(0xf3ead6, {roughness: 0.7}), wood: matte(0x6a3f26, {roughness: 0.7}),
          shutter: matte(0x2f7d72, {roughness: 0.6}), glass: new THREE.MeshStandardMaterial({color: 0x5a7490, roughness: 0.04, metalness: 0.92, envMapIntensity: 1.8, emissive: 0xffc870, emissiveIntensity: 0}),
          cloth: matte(0xd8432f, {roughness: 0.8, side: THREE.DoubleSide}), green: matte(0x3f7a3a, {roughness: 0.8}), flower: matte(0xe8436a, {roughness: 0.6})};
}

// a wall seen from above with rounded corners, pulled up: not a box
function walls(add, paint, wide, deep, high, {taper = 0.96, y = 0} = {}) {
  const shape = new THREE.Shape();
  const [w, d, r] = [wide / 2, deep / 2, 0.28];
  shape.moveTo(-w + r, -d); shape.lineTo(w - r, -d); shape.quadraticCurveTo(w, -d, w, -d + r); shape.lineTo(w, d - r); shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d); shape.quadraticCurveTo(-w, d, -w, d - r); shape.lineTo(-w, -d + r); shape.quadraticCurveTo(-w, -d, -w + r, -d);
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: high, bevelEnabled: false, curveSegments: 5, steps: 4}).rotateX(-Math.PI / 2);
  const spots = geometry.attributes.position;
  for (let number = 0; number < spots.count; number += 1) {
    const share = spots.getY(number) / high;
    const lean = 1 - (1 - taper) * share + Math.sin(share * 3.1) * 0.012;
    spots.setXYZ(number, spots.getX(number) * lean, spots.getY(number), spots.getZ(number) * lean);
  }
  geometry.computeVertexNormals();
  add(geometry, paint, {y});
}

// a gable roof with eaves and rows of tiles; the gable ends are filled with wall
function gable(add, p, wide, deep, y, rise) {
  const end = new THREE.Shape([new THREE.Vector2(-wide / 2, 0), new THREE.Vector2(wide / 2, 0), new THREE.Vector2(0, rise)]);
  add(new THREE.ExtrudeGeometry(end, {depth: deep - 0.1, bevelEnabled: false}), p.wall, {y, z: -(deep - 0.1) / 2});
  const slant = Math.hypot(wide / 2 + 0.45, rise * 1.18);
  const angle = Math.atan2(rise, wide / 2);
  for (const half of [-1, 1]) {
    add(box(slant, 0.14, deep + 0.7, 0.05), p.roof, {x: half * (wide / 4 + 0.12), y: y + rise / 2 + 0.03, rz: -half * angle});
    for (let number = 1; number < 7; number += 1) {
      const u = number / 7;
      add(can(0.06, 0.06, deep + 0.75, 8), p.roof, {x: half * (wide / 2 + 0.3) * (1 - u), y: y + rise * u + 0.05, rx: Math.PI / 2});
    }
  }
  add(can(0.13, 0.13, deep + 0.8, 12), p.roof, {y: y + rise + 0.1, rx: Math.PI / 2});
  add(box(0.45, 1.2, 0.45, 0.06), p.wall, {x: wide * 0.24, y: y + rise * 0.8, z: -deep * 0.22});
  add(box(0.62, 0.14, 0.62, 0.04), p.roof, {x: wide * 0.24, y: y + rise * 0.8 + 0.66, z: -deep * 0.22});
}

function window_(add, p, x, y, z, {wide = 0.7, high = 1.05, hasShutter = true, isRound = false} = {}) {
  if (isRound) {
    add(new THREE.CircleGeometry(wide / 2, 24), p.glass, {x, y, z: z + 0.04});
    add(ring(wide / 2, 0.07, 28, 8), p.trim, {x, y, z: z + 0.05});
    return;
  }
  add(box(wide, high, 0.08, 0.02), p.glass, {x, y, z});
  add(box(wide + 0.22, 0.12, 0.24, 0.04), p.trim, {x, y: y - high / 2 - 0.05, z: z + 0.06});
  add(box(wide + 0.16, 0.1, 0.14, 0.03), p.trim, {x, y: y + high / 2 + 0.04, z: z + 0.02});
  add(box(0.05, high, 0.11), p.trim, {x, y, z});
  add(box(wide, 0.05, 0.11), p.trim, {x, y: y + 0.1, z});
  if (hasShutter) for (const half of [-1, 1]) {
    add(box(wide * 0.48, high, 0.07, 0.02), p.shutter, {x: x + half * (wide * 0.78), y, z: z + 0.07, ry: half * 0.22});
    for (let slat = -3; slat <= 3; slat += 1) add(box(wide * 0.4, 0.035, 0.03), p.trim, {x: x + half * (wide * 0.78), y: y + slat * high * 0.12, z: z + 0.115, ry: half * 0.22});
  }
}

function door(add, p, x, z) {
  add(box(1.0, 1.7, 0.12, 0.03), p.wood, {x, y: 0.85, z});
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 24, 1, false, -Math.PI / 2, Math.PI), p.wood, {x, y: 1.7, z, rx: -Math.PI / 2});
  add(ring(0.56, 0.09, 28, 8, Math.PI), p.trim, {x, y: 1.7, z: z + 0.05});
  for (const half of [-1, 1]) add(box(0.14, 1.72, 0.18, 0.04), p.trim, {x: x + half * 0.56, y: 0.86, z: z + 0.03});
  add(ball(0.05, 8, 6), p.trim, {x: x + 0.28, y: 0.95, z: z + 0.09});
  add(box(1.5, 0.18, 0.5, 0.05), p.trim, {x, y: 0.05, z: z + 0.2});
}

function balcony(add, p, x, y, z, wide) {
  add(box(wide, 0.14, 0.8, 0.04), p.trim, {x, y, z: z + 0.35});
  for (let at = -wide / 2 + 0.1; at <= wide / 2 - 0.08; at += 0.24) add(can(0.03, 0.03, 0.7, 6), p.wood, {x: x + at, y: y + 0.4, z: z + 0.7});
  add(box(wide, 0.07, 0.1, 0.02), p.wood, {x, y: y + 0.77, z: z + 0.7});
  for (let at = -wide / 2 + 0.3; at < wide / 2 - 0.2; at += 0.55) {
    add(can(0.14, 0.1, 0.2, 10), p.roof, {x: x + at, y: y + 0.16, z: z + 0.5});
    add(ball(0.17, 10, 8), p.green, {x: x + at, y: y + 0.34, z: z + 0.5});
    add(ball(0.07, 8, 6), p.flower, {x: x + at + 0.08, y: y + 0.45, z: z + 0.6});
  }
}

function awning(add, p, x, y, z, wide) {
  for (let number = 0; number < 8; number += 1) add(box(wide / 8, 0.05, 1.0, 0.015), number % 2 ? p.cloth : p.trim, {x: x - wide / 2 + wide / 16 + number * wide / 8, y, z: z + 0.45, rx: 0.42});
}

// the six kinds, each built facing +z on the ground
const HOUSES = {
  narrow(add, p) {
    walls(add, p.wall, 3.6, 4.2, 6.6);
    gable(add, p, 3.55, 4.1, 6.6, 1.7);
    door(add, p, -0.7, 2.06);
    window_(add, p, 0.85, 1.4, 2.08, {hasShutter: false});
    for (const y of [3.5, 5.4]) for (const x of [-0.8, 0.8]) window_(add, p, x, y, 2.04, {wide: 0.62, high: 1.0});
    balcony(add, p, 0, 2.75, 1.95, 2.9);
  },
  arcade(add, p) {
    walls(add, p.wall, 6.2, 4.4, 4.6);
    gable(add, p, 6.15, 4.3, 4.6, 1.5);
    for (const x of [-2, 0, 2]) door(add, p, x, 2.18);
    for (const x of [-2.2, -0.7, 0.8, 2.3]) window_(add, p, x, 3.4, 2.17);
    awning(add, p, 0, 2.55, 2.2, 5.6);
  },
  tower(add, p) {
    walls(add, p.wall, 3.4, 3.4, 9.4, {taper: 0.9});
    add(lathe([[2.55, 0], [2.45, 0.25], [0.3, 2.1], [0.001, 2.2]], 8), p.roof, {y: 9.4, ry: Math.PI / 8});
    add(ball(0.18, 12, 8), p.trim, {y: 11.7});
    door(add, p, 0, 1.68);
    for (const y of [3.4, 5.4]) window_(add, p, 0, y, 1.62, {wide: 0.75});
    for (const x of [-0.65, 0.65]) window_(add, p, x, 7.9, 1.55, {wide: 0.7, isRound: true});
    add(box(3.6, 0.2, 3.6, 0.06), p.trim, {y: 6.8});
    balcony(add, p, 0, 6.9, 1.35, 2.6);
  },
  chalet(add, p) {
    walls(add, p.wall, 5.4, 4.6, 1.8, {taper: 1});
    for (let y = 1.95; y < 4; y += 0.34) for (const z of [2.2, -2.2]) add(can(0.17, 0.17, 5.6, 8), p.wood, {y, z, rz: Math.PI / 2});
    walls(add, p.wood, 5.2, 4.2, 2.3, {y: 1.8, taper: 1});
    gable(add, p, 6.0, 4.9, 4.1, 1.9);
    for (const half of [-1, 1]) for (let u = 0.1; u < 0.95; u += 0.2) add(ball(0.42, 10, 8), p.trim, {x: half * 3.0 * (1 - u), y: 4.25 + 1.9 * u, z: 2.2 - u, sy: 0.35, sz: 1.6});
    door(add, p, -1.4, 2.3);
    for (const x of [0.4, 1.8]) window_(add, p, x, 1.1, 2.32, {wide: 0.8, high: 0.85});
    for (const x of [-1.4, 0, 1.4]) window_(add, p, x, 3.1, 2.34, {wide: 0.6, high: 0.8});
    balcony(add, p, 0, 2.2, 2.1, 5.2);
  },
  coast(add, p) {
    walls(add, p.wall, 4.8, 4.2, 4.2, {taper: 0.94});
    walls(add, p.wall, 3.0, 2.8, 2.4, {y: 4.2, taper: 0.94});
    add(ring(1.9, 0.14, 4, 8), p.roof, {y: 6.65, rx: Math.PI / 2, ry: 0, rz: Math.PI / 4});
    add(lathe([[2.1, 0], [1.9, 0.14], [0.001, 0.75]], 4), p.roof, {y: 6.6, ry: Math.PI / 4});
    add(box(4.9, 0.22, 4.3, 0.08), p.trim, {y: 4.25});
    for (let x = -2.1; x <= 2.1; x += 0.35) add(can(0.04, 0.04, 0.55, 6), p.trim, {x, y: 4.6, z: 2.0});
    add(box(4.6, 0.08, 0.12, 0.02), p.trim, {y: 4.9, z: 2.0});
    door(add, p, 1.1, 2.04);
    window_(add, p, -1.0, 1.5, 2.04, {wide: 1.3, high: 1.2, hasShutter: false});
    awning(add, p, -1.0, 2.35, 2.05, 2.1);
    for (const x of [-1.2, 1.2]) window_(add, p, x, 3.2, 2.0, {wide: 0.6, high: 0.85});
    window_(add, p, 0, 5.5, 1.36, {wide: 0.9, isRound: true});
  },
  night(add, p) {
    walls(add, p.wall, 4.6, 4.2, 8.8, {taper: 0.97});
    add(box(4.9, 0.3, 4.5, 0.1), p.trim, {y: 8.85});
    gable(add, p, 3.4, 3.2, 9, 1.1);
    for (const y of [3.4, 5.3, 7.2]) for (const x of [-1.35, 0, 1.35]) window_(add, p, x, y, 2.07, {wide: 0.66, high: 1.05, hasShutter: (y + x) % 2 > 1});
    for (const y of [2.6, 6.2]) balcony(add, p, y > 4 ? -0.7 : 0.7, y, 1.9, 2.4);
    awning(add, p, -0.8, 2.3, 2.1, 2.4);
    door(add, p, 1.3, 2.12);
    window_(add, p, -0.9, 1.2, 2.14, {wide: 1.7, high: 1.4, hasShutter: false});
    for (const y of [4.3, 6.3]) add(tube([[-2.2, y, 2.2], [0, y - 0.5, 2.5], [2.2, y, 2.2]], 0.015, {sides: 5}), p.wood);
    for (let number = 0; number < 9; number += 1) add(ball(0.09, 8, 6), p.flower, {x: -1.8 + number * 0.45, y: 4.3 - Math.sin(number / 8 * Math.PI) * 0.33, z: 2.33 + Math.sin(number / 8 * Math.PI) * 0.2});
  },
};

export const HOUSE_KINDS = Object.keys(HOUSES);

// the small things, each [geometry, material] pairs
const THINGS = {
  cypress: (add) => {
    add(can(0.14, 0.2, 1, 8), matte(0x5a3a22), {y: 0.5});
    // hundreds of small sprays of leaves, close round the trunk and thinning to the tip
    const leaves = foliage("leaf");
    leaves.color.set(0x8ab89a);
    for (let number = 0; number < 300; number += 1) {
      const u = (number + 0.5) / 300;
      const y = 0.7 + u * 5.9;
      const r = 0.72 * Math.sin(Math.PI * (0.12 + 0.84 * u)) ** 0.8 * (0.45 + ((number * 7) % 11) / 18);
      const a = number * 2.39996;
      add(new THREE.PlaneGeometry(0.62, 0.62), leaves, {x: Math.cos(a) * r, y, z: Math.sin(a) * r, ry: -a + 1.57 + (number % 5 - 2) * 0.3, rx: -0.35 + (number % 3) * 0.2});
    }
  },
  olive: (add) => {
    const bark = matte(0x6d5038);
    add(tube([[0, 0, 0], [0.15, 0.8, 0], [-0.2, 1.5, 0.1], [0, 2.2, 0]], 0.2, {sides: 8}), bark);
    for (const x of [-0.7, 0.8]) add(bar([0, 1.3, 0], [x, 2.3, x * 0.3], 0.09), bark);
    const leaf = foliage("olive");
    for (let number = 0; number < 240; number += 1) {
      const a = number * 2.39996;
      const v = 1 - 2 * (number + 0.5) / 240;
      const r = Math.sqrt(1 - v * v) * (0.55 + ((number * 5) % 9) / 14);
      add(new THREE.PlaneGeometry(0.66, 0.66), leaf, {x: Math.cos(a) * r * 1.35, y: 2.65 + v * 0.75, z: Math.sin(a) * r * 1.35, rx: (number % 7 - 3) * 0.35, ry: a, rz: number});
    }
    for (let number = 0; number < 5; number += 1) add(bar([0, 1.9, 0], [Math.cos(number * 1.3) * 1.0, 2.5 + (number % 3) * 0.3, Math.sin(number * 1.3) * 1.0], 0.03, 5), bark);
  },
  pine: (add) => {
    add(can(0.05, 0.26, 5.6, 8), matte(0x50331f), {y: 2.8});
    const needle = foliage("needle");
    const snowy = needle.clone();
    snowy.color.set(0xffffff);
    snowy.emissive.set(0x8aa0c0);
    for (let number = 0; number < 150; number += 1) {
      const u = (number + 0.5) / 150;
      const y = 0.9 + u * 4.7;
      const long = (2.1 - u * 1.75) * (0.8 + ((number * 7) % 9) / 22);
      const a = number * 2.39996;
      // a bough of needles leaves the trunk and droops; one in three carries snow
      const bough = new THREE.PlaneGeometry(long, long * 0.62).translate(long / 2, 0, 0).rotateX(-Math.PI / 2);
      add(bough, number % 3 ? needle : snowy, {y: number % 3 ? y : y + 0.07, ry: a, rz: -0.3, order: "YXZ"});
    }
  },
  vine: (add) => {
    const wood = matte(0x6a4a30);
    const leaf = matte(0x5d8a2e, {roughness: 0.85});
    for (const x of [-1.6, 0, 1.6]) add(can(0.06, 0.07, 1.2, 6), wood, {x, y: 0.6});
    add(bar([-1.7, 1.05, 0], [1.7, 1.05, 0], 0.02), wood);
    for (let number = 0; number < 20; number += 1) add(new THREE.IcosahedronGeometry(0.22, 0), leaf, {x: -1.6 + number * 0.17, y: 0.95 + Math.sin(number * 2.1) * 0.18, z: Math.cos(number * 3.3) * 0.12, ry: number});
    const grape = matte(0x5a2a6a);
    for (let number = 0; number < 7; number += 1) add(ball(0.09, 8, 6), grape, {x: -1.3 + number * 0.43, y: 0.72, z: 0.08, sy: 1.4});
  },
  wheat: (add) => {
    const straw = matte(0xe8b83c, {roughness: 0.8});
    for (let number = 0; number < 26; number += 1) {
      const [a, r] = [number * 2.4, Math.sqrt(number / 26) * 0.9];
      const [x, z, lean] = [Math.cos(a) * r, Math.sin(a) * r, Math.sin(number * 1.7) * 0.16];
      add(bar([x, 0, z], [x + lean, 0.8 + (number % 4) * 0.08, z + lean * 0.5], 0.015, 4), straw);
      add(ball(0.05, 6, 5), straw, {x: x + lean, y: 0.9 + (number % 4) * 0.08, z: z + lean * 0.5, sy: 2.4});
    }
  },
  rock: (add) => {
    const stone = matte(0x9a8a78, {roughness: 0.95, flatShading: true});
    add(new THREE.DodecahedronGeometry(1, 0), stone, {y: 0.4, sy: 0.7, ry: 0.5});
    add(new THREE.DodecahedronGeometry(0.55, 0), stone, {x: 0.9, y: 0.2, z: 0.4, rx: 0.8});
  },
  stall: (add, p) => {
    for (const x of [-1.2, 1.2]) for (const z of [-0.7, 0.7]) add(can(0.05, 0.05, 2.2, 6), p.wood, {x, y: 1.1, z});
    awning(add, p, 0, 2.35, -0.55, 2.8);
    add(box(2.5, 0.12, 1.3, 0.04), p.wood, {y: 0.9});
    const fruit = [matte(0xff8a1a), matte(0xd8202a), matte(0x6ab82a), matte(0xf2d21a)];
    for (let number = 0; number < 44; number += 1) add(ball(0.13, 8, 6), fruit[Math.floor(number / 11)], {x: -1.0 + (number % 11) * 0.2 + (number % 2) * 0.03, y: 1.05 + (number % 3 === 0 ? 0.14 : 0), z: -0.45 + Math.floor(number / 11) * 0.28});
  },
  lamppost: (add) => {
    const iron = matte(0x2a3448, {roughness: 0.5, metalness: 0.6});
    add(lathe([[0.26, 0], [0.16, 0.3], [0.09, 0.5], [0.06, 3.6], [0.12, 3.7], [0.001, 3.75]], 10), iron);
    add(tube([[0, 3.5, 0], [0, 3.95, 0.1], [0, 3.9, 0.55]], 0.035, {sides: 6}), iron);
    add(lathe([[0.001, 3.62], [0.2, 3.66], [0.26, 3.9], [0.001, 4.0]], 12), lamp(0xffd68a, 2.4), {z: 0.55});
  },
};

export const THING_KINDS = Object.keys(THINGS);

// Instanced meshes for every kind: `put(kind, {x, y, z, turn, size, colour})`, then `finish()`
// Every copy is filed under its `key` (a piece of the road), so that pieces far from the car are not drawn
export function buildStock() {
  const group = new THREE.Group();
  const p = paints();
  const shapes = new Map();
  const shapeOf = (kind) => {
    if (!shapes.has(kind)) {
      const bin = buildBin();
      (HOUSES[kind] ?? THINGS[kind])((geometry, material, spot) => bin.add(geometry, material, spot), p);
      shapes.set(kind, bin.finish(new THREE.Group()).children.map(({geometry, material}) => ({geometry, material})));
    }
    return shapes.get(kind);
  };
  const filed = new Map();
  const holder = new THREE.Object3D();
  group.put = (kind, {key, x, y, z, turn = 0, size = 1, colour = null}) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.scale.setScalar(size);
    holder.updateMatrix();
    if (!filed.has(key)) filed.set(key, new Map());
    if (!filed.get(key).has(kind)) filed.get(key).set(kind, []);
    filed.get(key).get(kind).push({matrix: holder.matrix.clone(), colour: new THREE.Color(colour ?? 0xffffff)});
  };
  group.finish = () => {
    for (const [key, kinds] of filed) {
      const piece = new THREE.Group();
      piece.userData.key = key;
      for (const [kind, list] of kinds) for (const {geometry, material} of shapeOf(kind)) {
        // how far the whole thing reaches from its foot, and how high: all its parts share one measure, so they give way together
        const bounds = shapeOf(kind).map((part) => { part.geometry.computeBoundingBox(); return part.geometry.boundingBox; });
        const reach = Math.max(...bounds.map(({min, max}) => Math.max(-min.x, max.x, -min.z, max.z)));
        const top = Math.max(...bounds.map(({max}) => max.y));
        const mesh = new THREE.InstancedMesh(geometry, material, list.length);
        Object.assign(mesh.userData, {reach, top, homes: list.map(({matrix}) => matrix)});
        mesh.castShadow = mesh.receiveShadow = !material.isMeshBasicMaterial;
        list.forEach(({matrix, colour}, number) => {
          mesh.setMatrixAt(number, matrix);
          if (material === p.wall) mesh.setColorAt(number, colour);
        });
        mesh.computeBoundingSphere();
        piece.add(mesh);
      }
      group.add(piece);
    }
    return group;
  };
  group.paints = p;
  return group;
}
