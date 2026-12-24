// The lands the flock crosses, one behind each fence, with the light of their night. Everything here stands still but the
// windows of the houses, which light up with the bands as a second equalizer.
import * as THREE from "three";
import {SURFACE, buildBlock, buildLump, buildPost} from "./sheep-props.js";
import {GROUND, buildClouds} from "./sheep-world.js";
import {buildRandom, clamp} from "./song.js";

// sky top, middle, low, cloud; key and rim light with their strength; light from above and from the ground; mist
const NIGHT = {sky: [[0.012, 0.028, 0.09], [0.04, 0.1, 0.24], [0.1, 0.2, 0.34], [0.07, 0.11, 0.22]], key: [[0.75, 0.85, 1.05], 1.5], rim: [[0.6, 0.78, 1.0], 3],
  above: [0.16, 0.25, 0.5], under: [0.04, 0.08, 0.09], fog: [0.05, 0.1, 0.2], fogMuch: 0.02, stars: 1, sun: 0, moon: 0.075};
const look = (more) => ({...NIGHT, ...more});

export const LANDS = {
  meadow: look({ground: GROUND.meadow, one: [0.04, 0.12, 0.09], two: [0.1, 0.21, 0.12], grass: [0.09, 0.22, 0.13], mist: 0.55}),
  gardens: look({ground: GROUND.lawn, one: [0.05, 0.13, 0.07], two: [0.1, 0.2, 0.08], grass: [0.1, 0.22, 0.09], mist: 0.2,
    sky: [[0.02, 0.02, 0.09], [0.09, 0.07, 0.25], [0.24, 0.15, 0.34], [0.14, 0.09, 0.25]], above: [0.22, 0.18, 0.45], fog: [0.1, 0.08, 0.2],
    key: [[0.95, 0.85, 1.0], 1.35]}),
  roofs: look({ground: GROUND.tiles, one: [0.2, 0.08, 0.06], two: [0.3, 0.13, 0.08], grass: null, mist: 0.12,
    sky: [[0.01, 0.02, 0.07], [0.03, 0.09, 0.2], [0.09, 0.22, 0.3], [0.05, 0.12, 0.2]], above: [0.14, 0.26, 0.46]}),
  rails: look({ground: GROUND.gravel, one: [0.09, 0.08, 0.09], two: [0.17, 0.14, 0.13], grass: null, mist: 0.35,
    sky: [[0.015, 0.03, 0.06], [0.05, 0.13, 0.17], [0.24, 0.27, 0.24], [0.09, 0.15, 0.17]], above: [0.15, 0.3, 0.36], fog: [0.09, 0.15, 0.16], rim: [[0.6, 0.95, 0.9], 2.8]}),
  vines: look({ground: GROUND.earth, one: [0.14, 0.08, 0.05], two: [0.09, 0.15, 0.06], grass: [0.11, 0.2, 0.08], mist: 0.45,
    sky: [[0.03, 0.02, 0.09], [0.14, 0.08, 0.23], [0.5, 0.24, 0.24], [0.26, 0.13, 0.25]], above: [0.3, 0.2, 0.44], fog: [0.17, 0.1, 0.18],
    key: [[1.1, 0.85, 0.75], 1.5], rim: [[1.0, 0.72, 0.6], 3], moon: 0.11}),
  coast: look({ground: GROUND.sand, one: [0.24, 0.19, 0.13], two: [0.34, 0.28, 0.19], grass: [0.15, 0.22, 0.14], mist: 0.15,
    sky: [[0.008, 0.035, 0.09], [0.02, 0.15, 0.26], [0.16, 0.38, 0.42], [0.08, 0.2, 0.28]], above: [0.13, 0.33, 0.48], fog: [0.07, 0.19, 0.24], moon: 0.1}),
  clouds: look({ground: null, one: [0, 0, 0], two: [0, 0, 0], grass: null, mist: 0,
    sky: [[0.01, 0.015, 0.07], [0.04, 0.08, 0.26], [0.2, 0.22, 0.45], [0.2, 0.2, 0.4]], above: [0.24, 0.3, 0.62], under: [0.12, 0.1, 0.22], fog: [0.12, 0.14, 0.3],
    key: [[0.9, 0.92, 1.1], 1.5], moon: 0.12}),
  dawn: look({ground: GROUND.meadow, one: [0.1, 0.16, 0.06], two: [0.24, 0.26, 0.08], grass: [0.26, 0.33, 0.09], mist: 0.6,
    sky: [[0.12, 0.2, 0.45], [0.55, 0.42, 0.55], [1.0, 0.55, 0.28], [0.95, 0.5, 0.42]], key: [[1.3, 0.82, 0.48], 1.9], rim: [[1.3, 0.75, 0.35], 2.6],
    above: [0.4, 0.42, 0.66], under: [0.2, 0.13, 0.08], fog: [0.55, 0.34, 0.3], fogMuch: 0.014, stars: 0.12, sun: 1, moon: 0.09}),
};

export function buildLands(props, song, light) {
  const random = buildRandom(313);
  const group = new THREE.Group();
  const lands = {};
  const windowList = [], lampList = {};
  const spread = (from, to) => from + random() * (to - from);

  const rowOf = (land, shape, surface, list) => {
    const row = props.row(shape, surface, Math.max(1, list.length));
    list.forEach((one, n) => row.put(n, ...one));
    row.count = list.length;
    row.show();
    land.add(row);
    return row;
  };
  // hills and trees round the back of a land
  const hills = (land, hex, high = 1, far = 46) => {
    const list = [];
    for (let n = 0; n < 34; n += 1) {
      const turn = n / 34 * Math.PI * 2 + random() * 0.2, away = far + random() * 26;
      list.push([[Math.cos(turn) * away, -1.5, Math.sin(turn) * away], [spread(9, 18), spread(3, 8.5) * high, spread(8, 14)], [0, random() * 6, 0], hex]);
    }
    rowOf(land, buildLump(21, 0.22, 4), SURFACE.leaf, list);
  };
  const trees = (land, count, hex, place) => {
    const crown = [], trunk = [];
    for (let n = 0; n < count; n += 1) {
      const [x, z] = place(n);
      const high = spread(1.6, 3.2);
      trunk.push([[x, 0, z], [0.18, high, 0.18], [0, random() * 6, (random() - 0.5) * 0.12], 0x3a2a1e]);
      for (let k = 0; k < 9; k += 1) {
        crown.push([[x + spread(-0.7, 0.7), high + spread(-0.2, 1.1), z + spread(-0.6, 0.6)], [spread(0.35, 0.75), spread(0.3, 0.62), spread(0.35, 0.75)], [random() * 6, random() * 6, 0], hex]);
      }
    }
    rowOf(land, buildPost(), SURFACE.wood, trunk);
    rowOf(land, buildLump(31, 0.6, 3), SURFACE.leaf, crown);
  };
  // a house with a pitched roof; its windows join the equalizer
  const houses = (land, list) => {
    const walls = [], roofs = [], chimneys = [], frames = [];
    for (const {x, y = 0, z, wide, high, deep, turn = 0, column} of list) {
      walls.push([[x, y + high / 2, z], [wide, high, deep], [0, turn, 0], [0x6b6a72, 0x7d6a5c, 0x5a6470, 0x75656c][walls.length % 4]]);
      for (const side of [-1, 1]) {
        roofs.push([[x + Math.sin(turn) * side * deep * 0.26, y + high + deep * 0.2, z + Math.cos(turn) * side * deep * 0.26], [wide * 1.08, 0.1, deep * 0.68], [side * 0.68, turn, 0], 0x6a2f24]);
      }
      chimneys.push([[x + Math.cos(turn) * wide * 0.28, y + high + deep * 0.36, z - Math.sin(turn) * wide * 0.28], [0.24, 0.6, 0.24], [0, turn, 0], 0x5a3a30]);
      const across = Math.max(1, Math.floor(wide / 0.75)), up = Math.max(1, Math.floor(high / 0.8));
      for (let i = 0; i < across; i += 1) for (let k = 0; k < up; k += 1) {
        const off = (i - (across - 1) / 2) * 0.68;
        const at = [x + Math.cos(turn) * off + Math.sin(turn) * (deep / 2 + 0.01), y + 0.48 + k * 0.74, z - Math.sin(turn) * off + Math.cos(turn) * (deep / 2 + 0.01)];
        frames.push([at, [0.42, 0.52, 0.04], [0, turn, 0], 0x2a2226]);
        windowList.push({land, at: [at[0] + Math.sin(turn) * 0.03, at[1], at[2] + Math.cos(turn) * 0.03], turn, column: column ?? i, floor: k, floors: up, one: random()});
      }
    }
    rowOf(land, buildBlock(), SURFACE.stone, walls);
    rowOf(land, buildBlock(), SURFACE.tile, roofs);
    rowOf(land, buildBlock(), SURFACE.stone, chimneys);
    rowOf(land, buildBlock(), SURFACE.wood, frames);
  };
  const village = (land, {z = -17, count = 12, y = 0, high = [1.6, 3.4]} = {}) => houses(land, Array.from({length: count}, (_, n) => ({
    x: (n - (count - 1) / 2) * 2.9 + spread(-0.4, 0.4), y, z: z - random() * 5, wide: spread(1.9, 2.6), high: spread(...high), deep: spread(1.6, 2.2), turn: spread(-0.25, 0.25), column: n})));
  const lanterns = (land, spots) => {
    const posts = [], glass = [], caps = [];
    for (const [x, z, high = 1.3] of spots) {
      posts.push([[x, 0, z], [0.07, high, 0.07], [0, 0, 0], 0x22242a]);
      glass.push([[x, high + 0.11, z], [0.09, 0.11, 0.09], [0, 0.7, 0], 0xffb050, 2.4]);
      caps.push([[x, high + 0.25, z], [0.14, 0.04, 0.14], [0, 0.7, 0], 0x1a1c22]);
    }
    rowOf(land, buildPost(), SURFACE.metal, posts);
    rowOf(land, buildLump(2, 0.05, 2), SURFACE.paint, glass);
    rowOf(land, buildLump(4, 0.05, 2), SURFACE.metal, caps);
    return spots.map(([x, z, high = 1.3]) => [x, high + 0.1, z]);
  };
  const make = (name) => {
    const land = new THREE.Group();
    lands[name] = land;
    lampList[name] = [];
    group.add(land);
    return land;
  };

  // ---------- meadow ----------
  let land = make("meadow");
  hills(land, 0x102a2c);
  trees(land, 26, 0x14382c, (n) => [(n - 13) * 2.3 + spread(-1, 1), -20 - random() * 12]);
  trees(land, 14, 0x14382c, (n) => [(n % 2 ? 1 : -1) * spread(20, 31), spread(-10, 22)]);

  // ---------- gardens with an empty pool ----------
  land = make("gardens");
  village(land, {z: -13.5, count: 13});
  village(land, {z: -24, count: 11, high: [3, 4.6]});
  trees(land, 18, 0x17301f, (n) => [(n - 9) * 2.6 + spread(-1, 1), -10.5 - random() * 2]);
  // the town goes all round: houses that look in at the lawn, trees before them, lanterns in the street
  houses(land, Array.from({length: 46}, (_, n) => {
    const turn = 0.25 + n / 46 * (Math.PI * 2 - 0.5), away = 17 + (n % 3) * 3.4 + random();
    const x = Math.sin(turn) * away * 1.15, z = -Math.cos(turn) * away;
    return {x, z, wide: spread(2.3, 3.1), high: spread(2, 4.4), deep: spread(1.7, 2.3), turn: Math.atan2(-x, -z), column: n};
  }).filter((house) => house.z > -12));
  trees(land, 26, 0x1d3a24, (n) => {
    const turn = 0.55 + n / 26 * (Math.PI * 2 - 1.1);
    return [Math.sin(turn) * 14.5 + spread(-1, 1), -Math.cos(turn) * 13 + spread(-1, 1)];
  });
  lampList.gardens = lanterns(land, [[-3.9, -3.4], [4.1, -4.2], [-8.8, 3.5], [8, 2.2], [0.8, -8.5], [-12, 8], [11, 9.5], [-6, 12.5], [4, 13.5], [-13, -2], [13, -3]]);
  // the pool: a rim of pale slabs round a dark hollow, a ladder
  rowOf(land, buildBlock(), SURFACE.paint, [
    ...Array.from({length: 30}, (_, n) => {
      const along = n / 30 * 14, side = along < 4.5 ? [-7.8 + along * 0.94, -8] : along < 7 ? [-3.6, -8 + (along - 4.5) * 1.6] : along < 11.5 ? [-3.6 - (along - 7) * 0.94, -4] : [-7.8, -4 - (along - 11.5) * 1.6];
      return [[side[0], 0.05, side[1]], [0.46, 0.1, 0.46], [0, 0, 0], 0x9fb8c0];
    }),
    [[-5.7, 0.012, -6], [4, 0.014, 3.8], [0, 0, 0], 0x1c4a5a],
  ]);
  rowOf(land, buildPost(), SURFACE.metal, [[[-4.1, 0, -4.6], [0.05, 0.5, 0.05], [0, 0, 0], 0xb0c4d0], [[-4.1, 0, -5.1], [0.05, 0.5, 0.05], [0, 0, 0], 0xb0c4d0]]);

  // ---------- on the roofs of the sleeping town ----------
  land = make("roofs");
  houses(land, Array.from({length: 45}, (_, n) => ({x: (n % 15 - 7) * 3.3 + spread(-0.6, 0.6), y: -4, z: -16.5 - Math.floor(n / 15) * 7 - random() * 3,
    wide: spread(2.2, 3), high: spread(2.6, 5.2), deep: spread(1.8, 2.4), turn: spread(-0.4, 0.4), column: n % 15})));
  houses(land, Array.from({length: 16}, (_, n) => ({x: (n % 2 ? 1 : -1) * spread(17.5, 26), y: -4, z: spread(-8, 18), wide: spread(2.2, 3), high: spread(2.6, 4.6),
    deep: spread(1.8, 2.4), turn: spread(-0.6, 0.6), column: n})));
  // the walls of the house we are on, and the dark of the streets
  rowOf(land, buildBlock(), SURFACE.stone, [[[0, -2.05, -1], [31, 4, 23.6], [0, 0, 0], 0x40343a], [[0, -4.2, 0], [600, 0.2, 600], [0, 0, 0], 0x161a24]]);
  rowOf(land, buildBlock(), SURFACE.tile, [[[0, -0.04, 10.9], [31.4, 0.16, 0.3], [0, 0, 0], 0x5a2a20], [[0, -0.04, -12.9], [31.4, 0.16, 0.3], [0, 0, 0], 0x5a2a20]]);
  const stacks = [[-6.6, -3.4], [6.4, -4.2], [8.6, 2.2], [-8.8, 3.6], [1.9, -7.6], [-3.2, -9.4], [11, -8], [-11.5, -7]];
  rowOf(land, buildBlock(), SURFACE.stone, stacks.flatMap(([x, z], n) => [
    [[x, 0.5 + (n % 3) * 0.12, z], [0.62, 1.0 + (n % 3) * 0.24, 0.5], [0, 0.2, 0], 0x8a5244], [[x, 1.04 + (n % 3) * 0.24, z], [0.76, 0.1, 0.62], [0, 0.2, 0], 0x5a4844],
    [[x - 0.14, 1.22 + (n % 3) * 0.24, z], [0.16, 0.28, 0.16], [0, 0.2, 0], 0x9a5e48], [[x + 0.16, 1.18 + (n % 3) * 0.24, z], [0.16, 0.2, 0.16], [0, 0.2, 0], 0x9a5e48]]));
  // dormers with a lit window each, along both sides of the flock's way
  const dormers = [[-7.4, -0.8, 0.9], [7.6, -0.6, -0.9], [-7.8, -6.4, 0.7], [7.2, 6, -1.1], [-6.6, 7.4, 1.2], [4.6, -10.2, -0.3]];
  rowOf(land, buildBlock(), SURFACE.stone, dormers.map(([x, z, turn]) => [[x, 0.38, z], [1.1, 0.76, 0.9], [0, turn, 0], 0x9a8c84]));
  rowOf(land, buildBlock(), SURFACE.tile, dormers.flatMap(([x, z, turn]) => [-1, 1].map((side) => [
    [x + Math.cos(turn) * side * 0.31, 0.92, z - Math.sin(turn) * side * 0.31], [0.74, 0.09, 1.06], [0, turn, -side * 0.62], 0x7a2e22])));
  rowOf(land, buildBlock(), SURFACE.paint, dormers.map(([x, z, turn]) => [[x + Math.sin(turn) * 0.47, 0.4, z + Math.cos(turn) * 0.47], [0.42, 0.42, 0.03], [0, turn, 0], 0xffb048, 0.8]));
  // washing lines, with shirts and cloths that lift in the wind
  const lines = [[-5.6, -5.6, 3.6, 0.35], [5.4, -6.4, 3.4, -0.3], [-9, 0.6, 3.0, 1.35], [9.2, 5.2, 3.0, -1.4]];
  rowOf(land, buildPost(), SURFACE.wood, lines.flatMap(([x, z, long, turn]) => [-1, 1].map((side) => [[x + Math.cos(turn) * side * long / 2, 0, z - Math.sin(turn) * side * long / 2], [0.08, 1.45, 0.08], [0, 0, 0], 0x6a503a])));
  rowOf(land, buildBlock(), SURFACE.paint, lines.map(([x, z, long, turn]) => [[x, 1.38, z], [long, 0.018, 0.018], [0, turn, 0], 0xc0c8d0]));
  const washing = lines.flatMap(([x, z, long, turn]) => Array.from({length: 5}, (_, n) => ({x: x + Math.cos(turn) * (n - 2) * long / 6, z: z - Math.sin(turn) * (n - 2) * long / 6, turn,
    wide: 0.24 + random() * 0.2, drop: 0.3 + random() * 0.34, hex: [0xd8d4c8, 0xb83a30, 0x3a6a9a, 0xd0a040, 0xe8e8e8][Math.floor(random() * 5)]})));
  const cloths = props.row(buildBlock(), SURFACE.paint, washing.length);
  const smoke = props.row(buildLump(91, 0.5, 2), SURFACE.cloud, stacks.length * 12);
  // the weathercock on the tallest stack
  const cock = new THREE.Group();
  cock.position.set(6.4, 1.55, -4.2);
  rowOf(cock, buildBlock(), SURFACE.metal, [[[0, 0.3, 0], [0.035, 0.6, 0.035], [0, 0, 0], 0x50545c], [[0, 0.52, 0], [0.8, 0.028, 0.028], [0, 0, 0], 0xb89040],
    [[-0.4, 0.52, 0], [0.16, 0.16, 0.02], [0, 0, 0.78], 0xb89040]]);
  rowOf(cock, buildLump(3, 0.05, 2), SURFACE.metal, [[[0, 0.72, 0], [0.2, 0.12, 0.03], [0, 0, 0], 0xc89c48], [[0.19, 0.86, 0], [0.07, 0.07, 0.025], [0, 0, 0], 0xc89c48],
    [[-0.22, 0.83, 0], [0.09, 0.19, 0.02], [0, 0, 0.7], 0xc89c48], [[0.2, 0.95, 0], [0.035, 0.05, 0.018], [0, 0, 0], 0xb83a20], [[0.29, 0.85, 0], [0.05, 0.022, 0.016], [0, 0, -0.3], 0xd8a030]]);
  land.add(cloths, smoke, cock);
  const stir = (t, kick) => {
    washing.forEach((one, n) => {
      const lift = 0.25 + Math.sin(t * 2.6 + n * 1.3) * 0.2 + kick * 0.25;
      cloths.put(n, [one.x + Math.sin(one.turn) * Math.sin(lift) * one.drop / 2, 1.38 - Math.cos(lift) * one.drop / 2, one.z + Math.cos(one.turn) * Math.sin(lift) * one.drop / 2],
        [one.wide, one.drop, 0.015], [-lift, one.turn, 0], one.hex);
    });
    stacks.forEach(([x, z], n) => {
      for (let k = 0; k < 12; k += 1) {
        const age = (t * 0.42 + k / 12 + n * 0.29) % 1, size = (0.07 + age * 0.3) * (1 - age ** 3);
        smoke.put(n * 12 + k, [x + age * age * 1.6 + Math.sin(k + t) * 0.06, 1.4 + (n % 3) * 0.24 + age * 1.9, z], [size, size * 0.8, size], [age * 3, k, age], 0x8a8890);
      }
    });
    cloths.show();
    smoke.show();
    cock.rotation.y = Math.sin(t * 0.7) * 0.8 + kick * 0.3;
  };

  // ---------- the railway yard ----------
  land = make("rails");
  hills(land, 0x141f24, 0.6);
  const irons = [], sleepers = [], cars = [], wheels = [];
  for (const z of [-3.6, -6.4, -9.4, 3.4]) {
    for (const off of [-0.36, 0.36]) irons.push([[0, 0.09, z + off], [90, 0.07, 0.05], [0, 0, 0], 0x8fa0ac]);
    for (let n = -55; n < 55; n += 1) sleepers.push([[n * 0.55, 0.035, z], [0.2, 0.06, 1.15], [0, spread(-0.04, 0.04), 0], 0x3c2c22]);
  }
  for (let n = 0; n < 9; n += 1) {
    const x = (n - 4) * 4.4, hex = [0x6a2c22, 0x2c4a48, 0x54462c, 0x39404e][n % 4];
    cars.push([[x, 1.15, -9.4], [3.9, 1.6, 1.1], [0, 0, 0], hex], [[x, 2.03, -9.4], [4.0, 0.16, 1.2], [0, 0, 0], 0x2a2a30]);
    for (let k = -4; k <= 4; k += 1) cars.push([[x + k * 0.43, 1.15, -8.83], [0.07, 1.56, 0.05], [0, 0, 0], hex]);
    for (const off of [-1.4, -0.8, 0.8, 1.4]) wheels.push([[x + off, 0.36, -9.4 + 0.45], [0.26, 0.26, 0.1], [0, 0, 0], 0x25262c]);
  }
  rowOf(land, buildBlock(), SURFACE.metal, irons);
  rowOf(land, buildBlock(), SURFACE.wood, sleepers);
  rowOf(land, buildBlock(), SURFACE.wood, cars);
  rowOf(land, new THREE.CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2), SURFACE.metal, wheels);
  lampList.rails = lanterns(land, [[-8.5, -2, 2.4], [6, -4.9, 2.4], [-10, 4.6, 2.4], [1.5, -7.8, 2.4]]);
  village(land, {z: -19, count: 12, high: [2.5, 5]});

  // ---------- the vineyard ----------
  land = make("vines");
  hills(land, 0x2a1c30, 1.25, 40);
  const vines = [], sticks = [];
  for (let row = 0; row < 9; row += 1) for (let n = -16; n <= 16; n += 1) {
    const x = n * 0.85 + spread(-0.1, 0.1), z = -8 - row * 2, y = row * row * 0.055;
    sticks.push([[x, y - 0.1, z], [0.06, 0.95, 0.06], [0, 0, spread(-0.1, 0.1)], 0x4a3424]);
    for (let k = 0; k < 4; k += 1) vines.push([[x + spread(-0.35, 0.35), y + spread(0.35, 0.75), z + spread(-0.15, 0.15)], [spread(0.16, 0.3), spread(0.14, 0.24), 0.18], [random() * 6, random() * 6, 0], k ? 0x2c4a22 : 0x6a4a1c]);
    if (n % 3 === 0) vines.push([[x, y - 0.55, z], [1.9, 0.5, 1.4], [0, 0, 0], 0x241a16]);
  }
  rowOf(land, buildPost(), SURFACE.wood, sticks);
  rowOf(land, buildLump(41, 0.55, 2), SURFACE.leaf, vines);
  houses(land, [{x: -9, y: 2.2, z: -19, wide: 3.4, high: 2.4, deep: 2.2, column: 2}, {x: 11, y: 3, z: -22, wide: 2.6, high: 2.2, deep: 2, column: 7}]);

  // ---------- the coast ----------
  land = make("coast");
  rowOf(land, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), SURFACE.water, [[[0, 0.02, -160], [600, 1, 300], [0, 0, 0], 0x1a5a68]]);
  const rocks = [], foam = [];
  for (let n = 0; n < 70; n += 1) rocks.push([[spread(-22, 22), 0.02, -9.6 - random() * 1.6], [spread(0.2, 0.8), spread(0.12, 0.5), spread(0.2, 0.6)], [0, random() * 6, 0], 0x4a4c52]);
  for (let n = 0; n < 160; n += 1) foam.push([[spread(-30, 30), 0.03, -10.6 - random() ** 2 * 2.6], [spread(0.3, 1.1), 0.025, spread(0.07, 0.2)], [0, spread(-0.2, 0.2), 0], 0xa8d0d8]);
  rowOf(land, buildLump(51, 0.5, 3), SURFACE.stone, rocks);
  rowOf(land, buildLump(52, 0.6, 2), SURFACE.cloud, foam);
  rowOf(land, buildPost(), SURFACE.paint, [[[17, 0, -30], [1.5, 7.5, 1.5], [0, 0, 0], 0xc8ccd0], [[17, 7.5, -30], [1.05, 0.9, 1.05], [0, 0, 0], 0x8a2a22]]);
  rowOf(land, buildLump(53, 0.45, 3), SURFACE.stone, [[[17, -0.6, -30], [4.5, 1.8, 3.5], [0, 0, 0], 0x33363e], [[17, 8.75, -30], [0.45, 0.4, 0.45], [0, 0, 0], 0xffd890, 3]]);

  // ---------- above the clouds ----------
  land = make("clouds");
  land.add(buildClouds(light, [
    ...Array.from({length: 1500}, () => [spread(-16, 16), -0.55 - random() * 0.25, spread(-15, 11), spread(0.6, 1.25)]),
    ...Array.from({length: 700}, () => {const turn = random() * 6.283, away = spread(15, 70); return [Math.cos(turn) * away, spread(-2.4, 0.1), Math.sin(turn) * away, spread(2, 5)];}),
  ]));

  // ---------- morning ----------
  land = make("dawn");
  hills(land, 0x3a4a26, 0.9);
  trees(land, 24, 0x39561e, (n) => [(n - 12) * 2.6 + spread(-1, 1), -20 - random() * 12]);
  trees(land, 8, 0x39561e, (n) => [(n % 2 ? 1 : -1) * spread(12, 20), spread(-8, 14)]);

  // the panes of all houses, one row for each land
  const panes = {};
  for (const [name, one] of Object.entries(lands)) {
    const mine = windowList.filter((window) => window.land === one);
    if (!mine.length) continue;
    const row = props.row(buildBlock(), SURFACE.paint, mine.length);
    one.add(row);
    panes[name] = {row, mine};
  }
  const size = new THREE.Vector3(0.34, 0.44, 0.02), matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  /** Shows the land `name` and lights its windows; gives the places of its lanterns */
  group.show = (name, t, kick) => {
    for (const [other, one] of Object.entries(lands)) one.visible = other === name;
    if (name === "roofs") stir(t, kick);
    const set = panes[name];
    if (set) {
      set.mine.forEach((pane, n) => {
        const level = clamp(song.bandAt(t, (pane.column % 16) / 15) * 1.3);
        const lit = level * (pane.floors + 0.6) > pane.floor + 0.35;
        turn.setFromAxisAngle(up, pane.turn);
        set.row.matrixOf(n, matrix.compose(at.set(...pane.at), turn, size), lit ? (pane.one < 0.2 ? 0xffd890 : 0xffa640) : 0x141c2c, lit ? 0.75 + kick * 0.5 : 0);
      });
      set.row.show();
    }
    return lampList[name];
  };
  return group;
}
